#!/usr/bin/env python3
"""Universal Multi-Mode 1080x1920 @ 30fps Video Engine.

Supports ANY style of vertical Short/Reel:
  - motion_cards:    Dark Neon / Light Blueprint kinetic cards (render_short.py)
  - ai_story_cinema: AI 9:16 images (Gemini Image / CF AI / Pollinations Flux) + smooth Ken Burns
                     motion + mood grading + vignette + emotional TTS + pop captions
  - chat_whatsapp:   Animated WhatsApp/chat story conversation bubbles synced to narration
  - stock_broll:     Pexels/Pixabay portrait HD clips (auto-fallback to ai_story_cinema)
  - ai_video_api:    Fal.ai motion video clips (auto-fallback to ai_story_cinema)
  - threejs_3d:      True 3D perspective/lit polygon & point-cloud engine (engine_3d.py)
  - claude_skills:   Multi-repo video skill packs (8 repos via skills_bridge) when installed
"""
from __future__ import annotations

import math
import subprocess
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

from agents import image_video_gen
from renderer import engine_3d, real_video_composer, render_short, skills_bridge, webgl_3d

W, H, FPS = 1080, 1920, 30
SAFE_SIDE = 96

MOOD_GRADES = {
    "horror_dark": {"tint": (18, 8, 28), "accent": (239, 68, 68), "sat": 0.65, "contrast": 1.25},
    "cinematic_dark": {"tint": (10, 16, 28), "accent": (212, 255, 0), "sat": 1.08, "contrast": 1.15},
    "cinematic_gold": {"tint": (28, 18, 6), "accent": (250, 204, 21), "sat": 1.15, "contrast": 1.12},
    "neon_cyber": {"tint": (8, 12, 34), "accent": (34, 211, 238), "sat": 1.28, "contrast": 1.18},
    "warm_story": {"tint": (26, 16, 14), "accent": (255, 130, 82), "sat": 1.05, "contrast": 1.08},
}


def _prep_backdrop(img_path: Path | None, mood: str, idx: int) -> Image.Image:
    grade = MOOD_GRADES.get(mood, MOOD_GRADES["cinematic_dark"])
    if img_path and img_path.is_file():
        im = Image.open(img_path).convert("RGB")
        # Crop bottom 7% cleanly to strip any tiny generator corner badge & enforce 9:16 fill
        iw, ih = im.size
        im = im.crop((0, 0, iw, int(ih * 0.925)))
        iw, ih = im.size
        scale = max((W * 1.12) / iw, (H * 1.12) / ih)
        im = im.resize((int(iw * scale), int(ih * scale)), Image.Resampling.LANCZOS)
        im = ImageEnhance.Color(im).enhance(grade["sat"])
        im = ImageEnhance.Contrast(im).enhance(grade["contrast"])
        return im

    # Guaranteed rich procedural gradient backdrop if no image API reachable
    base = Image.new("RGB", (int(W * 1.12), int(H * 1.12)), grade["tint"])
    dr = ImageDraw.Draw(base)
    cx = int(base.width * (0.35 + 0.3 * (idx % 2)))
    cy = int(base.height * 0.35)
    for r in (620, 440, 280, 160):
        col = tuple(min(255, c + int((680 - r) * 0.08)) for c in grade["tint"])
        dr.ellipse((cx - r, cy - r, cx + r, cy + r), fill=col)
    return base.filter(ImageFilter.GaussianBlur(12))


def _crop_ken_burns(bg: Image.Image, p: float, mode: int) -> Image.Image:
    bw, bh = bg.size
    zoom = 1.0 + 0.08 * (p if mode % 2 == 0 else (1.0 - p))
    cw = min(bw, int(W / zoom + (bw - W) * 0.45))
    ch = int(cw * H / W)
    if ch > bh:
        ch = bh
        cw = int(ch * W / H)
    drift_x = int((bw - cw) * (0.2 + 0.6 * (p if mode % 3 == 0 else (1.0 - p))))
    drift_y = int((bh - ch) * (0.25 + 0.45 * p))
    crop = bg.crop((drift_x, drift_y, drift_x + cw, drift_y + ch))
    return crop.resize((W, H), Image.Resampling.BILINEAR)


def _apply_cinematic_scrim(img: Image.Image, accent: tuple[int, int, int], eyebrow: str, headline: str, fonts: dict) -> None:
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)
    # Soft top & bottom gradient scrims for razor-sharp readable text
    for y in range(0, 340):
        alpha = int(170 * (1.0 - y / 340.0))
        od.line([(0, y), (W, y)], fill=(6, 7, 12, alpha))
    for y in range(1120, H):
        alpha = int(215 * ((y - 1120) / (H - 1120)))
        od.line([(0, y), (W, y)], fill=(6, 7, 12, alpha))
    img.paste(Image.alpha_composite(img.convert("RGBA"), overlay).convert("RGB"))

    dr = ImageDraw.Draw(img)
    if eyebrow:
        dr.text((SAFE_SIDE, 140), eyebrow.upper()[:28], font=fonts["mono_sm"], fill=accent)
    if headline:
        lines = render_short._wrap_text(dr, headline.upper(), fonts["big"], W - 2 * SAFE_SIDE)
        y = 210
        for ln in lines[:2]:
            dr.text((SAFE_SIDE + 3, y + 3), ln, font=fonts["big"], fill=(0, 0, 0))
            dr.text((SAFE_SIDE, y), ln, font=fonts["big"], fill=(255, 255, 255))
            y += 88


def _render_ai_cinema(
    job: dict[str, Any],
    voice_wav: Path,
    timed_words: list[dict[str, Any]],
    duration: float,
    out_mp4: Path,
    poster_jpg: Path,
    sheet_jpg: Path,
    work_dir: Path,
) -> dict[str, Any]:
    mood = str(job.get("mood") or "cinematic_dark")
    grade = MOOD_GRADES.get(mood, MOOD_GRADES["cinematic_dark"])
    scenes = list(job.get("scenes") or [{"headline": job.get("title", "AI STORY"), "visual_prompt": job.get("title", "")}])
    n_scenes = len(scenes)
    scene_dur = duration / n_scenes
    scene_starts = [i * scene_dur for i in range(n_scenes)]

    # Fetch real AI vertical scene images (with guaranteed zero-fail fallback)
    sources: list[str] = []
    backdrops: list[Image.Image] = []
    for i, sc in enumerate(scenes):
        prompt = sc.get("visual_prompt") or f"{sc.get('headline', '')} {sc.get('sub', '')} {job.get('title', '')}"
        img_file = work_dir / f"scene_{i}.jpg"
        ok, src = image_video_gen.generate_scene_image(prompt, img_file, seed=100 + i * 17)
        sources.append(src)
        backdrops.append(_prep_backdrop(img_file if ok else None, mood, i))

    total_frames = max(30, int(math.ceil(duration * FPS)))
    env = render_short._compute_voice_envelope(voice_wav, total_frames)
    mixed_m4a = out_mp4.with_suffix(".mixed.m4a")
    render_short._generate_bg_audio(
        voice_wav, mixed_m4a, duration, scene_starts,
        music_style=str(job.get("music_style") or "cinematic_epic"),
        music_url=str(job.get("music_url") or ""),
    )

    fonts = {
        "big": render_short._font(render_short.FONT_BLACK, 72),
        "cap": render_short._font(render_short.FONT_BLACK, 56),
        "mono_sm": render_short._font(render_short.FONT_MONO, 28),
    }
    pal = {
        "ink": (245, 247, 252),
        "cap_bg": grade["accent"],
        "cap_fg": (10, 12, 16) if sum(grade["accent"]) > 400 else (255, 255, 255),
        "cap_hi": (10, 12, 16) if sum(grade["accent"]) > 400 else (255, 255, 255),
        "lime": grade["accent"],
        "accent": grade["accent"],
    }

    cmd = [
        "ffmpeg", "-y",
        "-f", "rawvideo", "-vcodec", "rawvideo",
        "-s", f"{W}x{H}", "-pix_fmt", "rgb24", "-r", str(FPS),
        "-i", "-",
        "-i", str(mixed_m4a),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p",
        "-c:a", "copy", "-movflags", "+faststart",
        str(out_mp4),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    snap_indices = {int(total_frames * ((i + 0.45) / min(6, n_scenes))): i for i in range(min(6, n_scenes))}
    poster_idx = min(total_frames - 1, int(total_frames * 0.12))
    snaps: list[Image.Image] = []

    try:
        assert proc.stdin is not None
        for fidx in range(total_frames):
            gt = fidx / FPS
            sidx = min(n_scenes - 1, int(gt / scene_dur))
            lt = gt - scene_starts[sidx]
            p = max(0.0, min(1.0, lt / max(0.1, scene_dur)))
            img = _crop_ken_burns(backdrops[sidx], p, sidx)
            sc = scenes[sidx]
            _apply_cinematic_scrim(img, grade["accent"], str(sc.get("eyebrow") or f"SCENE 0{sidx + 1}"), str(sc.get("headline") or sc.get("title") or ""), fonts)

            dr = ImageDraw.Draw(img)
            # Progress bar
            dr.rounded_rectangle((SAFE_SIDE, 74, W - SAFE_SIDE, 82), radius=4, fill=(45, 50, 62))
            fw = max(12, int((W - 2 * SAFE_SIDE) * (fidx / max(1, total_frames - 1))))
            dr.rounded_rectangle((SAFE_SIDE, 74, SAFE_SIDE + fw, 82), radius=4, fill=grade["accent"])

            # Dynamic auto-shrinking pop captions
            render_short._draw_captions(dr, timed_words, gt, pal, "dark_neon", fonts["cap"])
            render_short._draw_mascot(dr, W - 138, 1348, float(env[fidx]), gt, pal, "dark_neon")

            if fidx == poster_idx:
                img.save(poster_jpg, "JPEG", quality=90)
            if fidx in snap_indices and len(snaps) < 6:
                thumb = img.resize((360, 640), Image.Resampling.LANCZOS)
                ImageDraw.Draw(thumb).rectangle((32, 73, 328, 500), outline=(255, 60, 60), width=2)
                snaps.append(thumb)

            try:
                proc.stdin.write(img.tobytes())
            except BrokenPipeError:
                break
        try:
            proc.stdin.close()
        except BrokenPipeError:
            pass
        stderr = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
        rc = proc.wait()
        if rc != 0:
            raise RuntimeError(f"FFmpeg cinema encode failed (rc={rc}): {stderr[-360:]}")
    finally:
        mixed_m4a.unlink(missing_ok=True)

    if snaps:
        sheet = Image.new("RGB", (3 * 360, 2 * 640), (10, 10, 14))
        for i, im in enumerate(snaps[:6]):
            sheet.paste(im, ((i % 3) * 360, (i // 3) * 640))
        sheet.save(sheet_jpg, "JPEG", quality=88)

    return {
        "mode": "ai_story_cinema",
        "mood": mood,
        "image_sources": sources,
        "video_path": str(out_mp4),
        "poster_path": str(poster_jpg),
        "sheet_path": str(sheet_jpg),
        "frames": total_frames,
        "duration": round(duration, 2),
        "resolution": f"{W}x{H}",
        "fps": FPS,
        "size_mb": round(out_mp4.stat().st_size / (1024 * 1024), 2),
    }


def _render_chat_whatsapp(
    job: dict[str, Any],
    voice_wav: Path,
    timed_words: list[dict[str, Any]],
    duration: float,
    out_mp4: Path,
    poster_jpg: Path,
    sheet_jpg: Path,
) -> dict[str, Any]:
    """Render viral animated WhatsApp-style chat conversation synced to voiceover."""
    messages = []
    for i, sc in enumerate(job.get("scenes") or []):
        txt = str(sc.get("headline") or sc.get("sub") or "").strip()
        if txt:
            messages.append({"side": "in" if i % 2 == 0 else "out", "text": txt})
    if not messages:
        messages = [{"side": "in", "text": job.get("title", "Wait what?!")}]

    total_frames = max(30, int(math.ceil(duration * FPS)))
    step_dur = duration / len(messages)
    mixed_m4a = out_mp4.with_suffix(".mixed.m4a")
    render_short._generate_bg_audio(
        voice_wav, mixed_m4a, duration, [i * step_dur for i in range(len(messages))],
        music_style=str(job.get("music_style") or "lofi_pulse"),
        music_url=str(job.get("music_url") or ""),
    )

    f_title = render_short._font(render_short.FONT_BLACK, 44)
    f_msg = render_short._font(render_short.FONT_BOLD, 42)
    f_mono = render_short._font(render_short.FONT_MONO, 26)
    f_cap = render_short._font(render_short.FONT_BLACK, 52)
    pal = {"ink": (245, 247, 252), "cap_bg": (37, 211, 102), "cap_fg": (10, 12, 16), "cap_hi": (10, 12, 16), "lime": (37, 211, 102), "accent": (37, 211, 102)}

    cmd = [
        "ffmpeg", "-y", "-f", "rawvideo", "-vcodec", "rawvideo",
        "-s", f"{W}x{H}", "-pix_fmt", "rgb24", "-r", str(FPS),
        "-i", "-", "-i", str(mixed_m4a),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p",
        "-c:a", "copy", "-movflags", "+faststart", str(out_mp4),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    snaps: list[Image.Image] = []
    snap_set = {int(total_frames * f) for f in (0.15, 0.32, 0.5, 0.68, 0.84, 0.96)}
    try:
        assert proc.stdin is not None
        for fidx in range(total_frames):
            gt = fidx / FPS
            visible = max(1, min(len(messages), int(gt / step_dur) + 1))
            img = Image.new("RGB", (W, H), (11, 20, 26))
            dr = ImageDraw.Draw(img)
            # Header bar
            dr.rectangle((0, 0, W, 220), fill=(32, 44, 51))
            dr.ellipse((80, 118, 152, 190), fill=(37, 211, 102))
            dr.text((178, 122), str(job.get("candidate", {}).get("name") or "AutoShorts Chat")[:22], font=f_title, fill=(240, 245, 248))
            dr.text((178, 174), "online", font=f_mono, fill=(37, 211, 102))

            y = 290
            for m in messages[:visible][-5:]:
                lines = render_short._wrap_text(dr, m["text"], f_msg, 640)
                bh = 50 + len(lines) * 56
                bw = min(740, max(220, int(max(dr.textlength(ln, font=f_msg) for ln in lines)) + 68))
                if m["side"] == "in":
                    x0 = 76
                    bg = (32, 44, 51)
                else:
                    x0 = W - 76 - bw
                    bg = (0, 92, 75)
                dr.rounded_rectangle((x0, y, x0 + bw, y + bh), radius=28, fill=bg)
                ty = y + 26
                for ln in lines:
                    dr.text((x0 + 34, ty), ln, font=f_msg, fill=(242, 247, 250))
                    ty += 56
                y += bh + 32

            render_short._draw_captions(dr, timed_words, gt, pal, "dark_neon", f_cap)
            if fidx == int(total_frames * 0.4):
                img.save(poster_jpg, "JPEG", quality=90)
            if fidx in snap_set and len(snaps) < 6:
                snaps.append(img.resize((360, 640), Image.Resampling.LANCZOS))
            try:
                proc.stdin.write(img.tobytes())
            except BrokenPipeError:
                break
        try:
            proc.stdin.close()
        except BrokenPipeError:
            pass
        proc.wait()
    finally:
        mixed_m4a.unlink(missing_ok=True)

    if snaps:
        sheet = Image.new("RGB", (3 * 360, 2 * 640), (10, 10, 14))
        for i, im in enumerate(snaps[:6]):
            sheet.paste(im, ((i % 3) * 360, (i // 3) * 640))
        sheet.save(sheet_jpg, "JPEG", quality=88)

    return {
        "mode": "chat_whatsapp",
        "video_path": str(out_mp4),
        "poster_path": str(poster_jpg),
        "sheet_path": str(sheet_jpg),
        "frames": total_frames,
        "duration": round(duration, 2),
        "resolution": f"{W}x{H}",
        "fps": FPS,
        "size_mb": round(out_mp4.stat().st_size / (1024 * 1024), 2),
    }


def _render_kinetic_typo(
    job: dict[str, Any],
    voice_wav: Path,
    timed_words: list[dict[str, Any]],
    duration: float,
    out_mp4: Path,
    poster_jpg: Path,
    sheet_jpg: Path,
) -> dict[str, Any]:
    """Render bold full-screen Kinetic Typography Reel synced word-by-word to emotional narration."""
    mood = str(job.get("mood") or "cinematic_dark")
    grade = MOOD_GRADES.get(mood, MOOD_GRADES["cinematic_dark"])
    accent = grade["accent"]
    total_frames = max(30, int(math.ceil(duration * FPS)))
    env = render_short._compute_voice_envelope(voice_wav, total_frames)
    mixed_m4a = out_mp4.with_suffix(".mixed.m4a")
    render_short._generate_bg_audio(
        voice_wav, mixed_m4a, duration, [0.0, duration * 0.33, duration * 0.66],
        music_style=str(job.get("music_style") or "upbeat_synth"),
        music_url=str(job.get("music_url") or ""),
    )

    f_eyebrow = render_short._font(render_short.FONT_MONO, 30)
    f_hero = render_short._font(render_short.FONT_BLACK, 118)
    f_sub = render_short._font(render_short.FONT_BOLD, 48)
    eyebrow = str(job.get("title") or "AUTOSHORTS REEL").split("#")[0].strip().upper()[:30]

    # Group timed words into punchy 2-3 word kinetic beats
    chunks: list[dict[str, Any]] = []
    i = 0
    while i < len(timed_words):
        grp = timed_words[i:i + 3]
        chunks.append({
            "words": grp,
            "start": float(grp[0]["start"]),
            "end": float(grp[-1]["end"]),
            "text": " ".join(str(w["word"]).upper() for w in grp),
        })
        i += 3
    if not chunks:
        chunks = [{"words": [], "start": 0.0, "end": duration, "text": eyebrow or "WATCH THIS"}]

    cmd = [
        "ffmpeg", "-y", "-f", "rawvideo", "-vcodec", "rawvideo",
        "-s", f"{W}x{H}", "-pix_fmt", "rgb24", "-r", str(FPS),
        "-i", "-", "-i", str(mixed_m4a),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
        "-c:a", "copy", "-movflags", "+faststart", str(out_mp4),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    snaps: list[Image.Image] = []
    snap_set = {int(total_frames * f) for f in (0.12, 0.28, 0.45, 0.62, 0.78, 0.92)}
    poster_idx = min(total_frames - 1, int(total_frames * 0.22))
    try:
        assert proc.stdin is not None
        for fidx in range(total_frames):
            gt = fidx / FPS
            amp = float(env[min(fidx, len(env) - 1)]) if len(env) else 0.3
            prog = min(1.0, gt / max(0.1, duration))

            # Rich subtle shifting background
            r0 = int(grade["tint"][0] + 10 * math.sin(gt * 0.8))
            g0 = int(grade["tint"][1] + 8 * math.cos(gt * 0.6))
            b0 = int(grade["tint"][2] + 14 * math.sin(gt * 0.5 + 1.0))
            img = Image.new("RGB", (W, H), (max(4, min(40, r0)), max(4, min(40, g0)), max(8, min(55, b0))))
            dr = ImageDraw.Draw(img)

            # Soft glowing ambient orb reacting to narration energy
            orb_r = int(280 + amp * 120)
            cx = int(W * (0.5 + 0.14 * math.sin(gt * 0.5)))
            cy = int(H * (0.48 + 0.05 * math.cos(gt * 0.4)))
            orb = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            od = ImageDraw.Draw(orb)
            od.ellipse((cx - orb_r, cy - orb_r, cx + orb_r, cy + orb_r), fill=(accent[0], accent[1], accent[2], 32))
            orb = orb.filter(ImageFilter.GaussianBlur(70))
            img = Image.alpha_composite(img.convert("RGBA"), orb).convert("RGB")
            dr = ImageDraw.Draw(img)

            # Top progress bar & eyebrow
            dr.rectangle((SAFE_SIDE, 98, W - SAFE_SIDE, 108), fill=(55, 60, 72))
            dr.rectangle((SAFE_SIDE, 98, SAFE_SIDE + int((W - 2 * SAFE_SIDE) * prog), 108), fill=accent)
            dr.text((SAFE_SIDE, 134), eyebrow, font=f_eyebrow, fill=accent)

            # Active kinetic typography beat
            active = chunks[0]
            for ch in chunks:
                if gt >= ch["start"]:
                    active = ch
            dt_in = max(0.0, gt - active["start"])
            pop_scale = 1.0 + 0.10 * math.exp(-dt_in * 14.0)
            txt = active["text"]
            font_sz = int(min(118, 106 * pop_scale))
            f_dyn = render_short._font(render_short.FONT_BLACK, font_sz)
            lines = render_short._wrap_text(dr, txt, f_dyn, W - 2 * SAFE_SIDE)
            while (len(lines) > 3 or any(dr.textlength(ln, font=f_dyn) > W - 2 * SAFE_SIDE for ln in lines)) and font_sz > 54:
                font_sz -= 6
                f_dyn = render_short._font(render_short.FONT_BLACK, font_sz)
                lines = render_short._wrap_text(dr, txt, f_dyn, W - 2 * SAFE_SIDE)

            lh = int(font_sz * 1.18)
            block_h = len(lines) * lh
            y0 = (H - block_h) // 2 - 40
            active_word = ""
            for w in active["words"]:
                if float(w["start"]) <= gt <= float(w["end"]) + 0.12:
                    active_word = str(w["word"]).upper()
            for idx_l, ln in enumerate(lines):
                lw = dr.textlength(ln, font=f_dyn)
                x_cur = (W - lw) / 2
                y_cur = y0 + idx_l * lh
                for token in ln.split(" "):
                    is_hi = bool(active_word and token.strip(".,!?") == active_word.strip(".,!?"))
                    col = accent if is_hi else (250, 252, 255)
                    dr.text((x_cur + 4, y_cur + 5), token, font=f_dyn, fill=(0, 0, 0))
                    dr.text((x_cur, y_cur), token, font=f_dyn, fill=col)
                    x_cur += dr.textlength(token + " ", font=f_dyn)

            # Reactive minimal voice waveform bars near safe lower band
            base_y = 1480
            n_bars = 24
            bar_gap = (W - 2 * SAFE_SIDE) / n_bars
            for bi in range(n_bars):
                wave_h = int(12 + (amp * 64 + 14) * abs(math.sin(gt * 8.0 + bi * 0.55)))
                bx = int(SAFE_SIDE + bi * bar_gap)
                dr.rounded_rectangle((bx, base_y - wave_h // 2, bx + 12, base_y + wave_h // 2), radius=6, fill=accent)

            if fidx == poster_idx:
                img.save(poster_jpg, "JPEG", quality=92)
            if fidx in snap_set and len(snaps) < 6:
                snaps.append(img.resize((360, 640), Image.Resampling.LANCZOS))
            try:
                proc.stdin.write(img.tobytes())
            except BrokenPipeError:
                break
        try:
            proc.stdin.close()
        except BrokenPipeError:
            pass
        proc.wait()
    finally:
        mixed_m4a.unlink(missing_ok=True)

    if snaps:
        sheet = Image.new("RGB", (3 * 360, 2 * 640), (10, 10, 14))
        for i, im in enumerate(snaps[:6]):
            sheet.paste(im, ((i % 3) * 360, (i // 3) * 640))
        sheet.save(sheet_jpg, "JPEG", quality=88)

    return {
        "mode": "kinetic_typo",
        "video_path": str(out_mp4),
        "poster_path": str(poster_jpg),
        "sheet_path": str(sheet_jpg),
        "frames": total_frames,
        "duration": round(duration, 2),
        "resolution": f"{W}x{H}",
        "fps": FPS,
        "size_mb": round(out_mp4.stat().st_size / (1024 * 1024), 2),
    }


def _draw_blocky_char(
    dr: ImageDraw.ImageDraw,
    cx: float,
    ground_y: float,
    *,
    shirt: tuple[int, int, int],
    pants: tuple[int, int, int],
    skin: tuple[int, int, int],
    hair: tuple[int, int, int],
    t: float,
    talking: bool,
    amp: float,
    walking: bool,
    mood: str,
    phase: float = 0.0,
) -> tuple[float, float]:
    """Draw an articulated 2D Roblox-style blocky character with walk cycle, blink, wave & lip-sync."""
    bob = abs(math.sin(t * 7.5 + phase)) * (16.0 if walking else 4.0)
    leg_swing = math.sin(t * 7.5 + phase) * (24.0 if walking else 2.0)
    arm_swing = math.sin(t * 6.0 + phase) * (28.0 if talking else (18.0 if walking else 5.0))
    hip_y = ground_y - 118 - bob
    torso_y = hip_y - 134
    head_y = torso_y - 108

    # Soft ground shadow
    dr.ellipse((cx - 86, ground_y - 16, cx + 86, ground_y + 18), fill=(12, 16, 26))

    # Blocky Legs (alternating stride)
    lx1 = cx - 44 + leg_swing * 0.6
    lx2 = cx + 6 - leg_swing * 0.6
    dr.rounded_rectangle((lx1, hip_y, lx1 + 38, ground_y - bob * 0.4), radius=10, fill=pants, outline=(18, 22, 32), width=4)
    dr.rounded_rectangle((lx2, hip_y, lx2 + 38, ground_y - bob * 0.4), radius=10, fill=pants, outline=(18, 22, 32), width=4)

    # Back/Left & Right Blocky Arms
    arm_l_lift = max(-10.0, min(28.0, arm_swing * 1.1)) if talking else arm_swing * 0.45
    arm_r_lift = max(-16.0, min(16.0, -arm_swing * 0.45))
    dr.rounded_rectangle((cx - 98, torso_y + 8 - arm_l_lift, cx - 58, torso_y + 114 - arm_l_lift), radius=12, fill=skin, outline=(18, 22, 32), width=4)
    dr.rounded_rectangle((cx + 58, torso_y + 8 - arm_r_lift, cx + 98, torso_y + 114 - arm_r_lift), radius=12, fill=skin, outline=(18, 22, 32), width=4)

    # Shirt sleeves
    dr.rounded_rectangle((cx - 100, torso_y + 4 - arm_l_lift, cx - 56, torso_y + 52 - arm_l_lift), radius=10, fill=shirt, outline=(18, 22, 32), width=4)
    dr.rounded_rectangle((cx + 56, torso_y + 4 - arm_r_lift, cx + 100, torso_y + 52 - arm_r_lift), radius=10, fill=shirt, outline=(18, 22, 32), width=4)

    # Torso block
    dr.rounded_rectangle((cx - 58, torso_y, cx + 58, hip_y + 6), radius=14, fill=shirt, outline=(18, 22, 32), width=5)
    # Minimal chest emblem stripe
    dr.rounded_rectangle((cx - 32, torso_y + 34, cx + 32, torso_y + 52), radius=8, fill=tuple(min(255, c + 48) for c in shirt))

    # Blocky Head with slight speech bob
    h_bob = (amp * 8.0) if talking else 0.0
    hy = head_y - h_bob
    dr.rounded_rectangle((cx - 52, hy, cx + 52, torso_y + 2 - h_bob), radius=24, fill=skin, outline=(18, 22, 32), width=5)

    # Hair / Cap block
    dr.rounded_rectangle((cx - 56, hy - 14, cx + 56, hy + 28), radius=16, fill=hair, outline=(18, 22, 32), width=4)
    dr.rounded_rectangle((cx - 46, hy + 18, cx - 10, hy + 34), radius=6, fill=hair)

    # Eyes (blink every ~3.2s)
    blink = (math.sin(t * 1.9 + phase * 1.7) > 0.96)
    ey = hy + 52
    for ex in (cx - 20, cx + 20):
        if blink:
            dr.line([(ex - 10, ey), (ex + 10, ey)], fill=(18, 22, 32), width=5)
        else:
            dr.ellipse((ex - 7, ey - 10, ex + 7, ey + 10), fill=(18, 22, 32))
            dr.ellipse((ex - 3, ey - 6, ex + 1, ey - 2), fill=(255, 255, 255))

    # Expressive eyebrows
    if mood == "horror_dark":
        dr.line([(cx - 30, ey - 18), (cx - 10, ey - 12)], fill=(18, 22, 32), width=4)
        dr.line([(cx + 10, ey - 12), (cx + 30, ey - 18)], fill=(18, 22, 32), width=4)

    # Voice-synced talking mouth
    my = hy + 80
    if talking and amp > 0.12:
        mh = int(6 + amp * 16)
        dr.rounded_rectangle((cx - 18, my - mh // 2, cx + 18, my + mh // 2), radius=8, fill=(58, 22, 26), outline=(18, 22, 32), width=3)
        if mh > 10:
            dr.rounded_rectangle((cx - 11, my + mh // 2 - 6, cx + 11, my + mh // 2 - 1), radius=3, fill=(239, 98, 108))
    else:
        dr.arc((cx - 16, my - 10, cx + 16, my + 12), start=15, end=165, fill=(18, 22, 32), width=5)

    return cx, hy - 18


def _render_roblox_2d_story(
    job: dict[str, Any],
    voice_wav: Path,
    timed_words: list[dict[str, Any]],
    duration: float,
    out_mp4: Path,
    poster_jpg: Path,
    sheet_jpg: Path,
) -> dict[str, Any]:
    """Render genuine 2D animated blocky Roblox-style story video with walking, blinking, lip-sync & dialogue bubbles."""
    mood = str(job.get("mood") or "neon_cyber")
    scenes = list(job.get("scenes") or [{"headline": job.get("title", "WAIT WHAT?!"), "sub": ""}])
    n_scenes = max(1, len(scenes))
    scene_dur = duration / n_scenes
    scene_starts = [i * scene_dur for i in range(n_scenes)]

    total_frames = max(30, int(math.ceil(duration * FPS)))
    env = render_short._compute_voice_envelope(voice_wav, total_frames)
    mixed_m4a = out_mp4.with_suffix(".mixed.m4a")
    render_short._generate_bg_audio(
        voice_wav, mixed_m4a, duration, scene_starts,
        music_style=str(job.get("music_style") or ("horror_drone" if mood == "horror_dark" else "upbeat_synth")),
        music_url=str(job.get("music_url") or ""),
    )

    f_eyebrow = render_short._font(render_short.FONT_MONO, 28)
    f_bubble = render_short._font(render_short.FONT_BOLD, 38)
    f_cap = render_short._font(render_short.FONT_BLACK, 52)
    pal = {"ink": (245, 247, 252), "cap_bg": (250, 204, 21), "cap_fg": (15, 18, 26), "cap_hi": (15, 18, 26), "lime": (250, 204, 21), "accent": (56, 189, 248)}

    # Scene palettes for lively visual cuts
    scene_themes = [
        {"sky_top": (24, 119, 242), "sky_bot": (125, 211, 252), "ground": (34, 197, 94), "path": (148, 163, 184), "night": False},
        {"sky_top": (124, 58, 237), "sky_bot": (244, 114, 182), "ground": (51, 65, 85), "path": (100, 116, 139), "night": False},
        {"sky_top": (15, 23, 42), "sky_bot": (49, 46, 129), "ground": (30, 41, 59), "path": (71, 85, 105), "night": True},
        {"sky_top": (153, 27, 27), "sky_bot": (251, 146, 60), "ground": (63, 98, 18), "path": (168, 162, 158), "night": False},
    ]
    if mood == "horror_dark":
        scene_themes = [
            {"sky_top": (10, 8, 20), "sky_bot": (46, 16, 52), "ground": (24, 24, 34), "path": (48, 42, 62), "night": True},
            {"sky_top": (18, 10, 26), "sky_bot": (69, 10, 10), "ground": (22, 20, 28), "path": (58, 40, 44), "night": True},
        ]

    cmd = [
        "ffmpeg", "-y", "-f", "rawvideo", "-vcodec", "rawvideo",
        "-s", f"{W}x{H}", "-pix_fmt", "rgb24", "-r", str(FPS),
        "-i", "-", "-i", str(mixed_m4a),
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p",
        "-c:a", "copy", "-movflags", "+faststart", str(out_mp4),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    snaps: list[Image.Image] = []
    snap_set = {int(total_frames * f) for f in (0.12, 0.28, 0.45, 0.62, 0.78, 0.92)}
    poster_idx = min(total_frames - 1, int(total_frames * 0.25))
    ground_y = 1090

    try:
        assert proc.stdin is not None
        for fidx in range(total_frames):
            gt = fidx / FPS
            s_idx = min(n_scenes - 1, int(gt / scene_dur))
            local_t = gt - s_idx * scene_dur
            sc = scenes[s_idx]
            st_pal = scene_themes[s_idx % len(scene_themes)]
            amp = float(env[min(fidx, len(env) - 1)]) if len(env) else 0.3

            # Vertical gradient sky
            img = Image.new("RGB", (W, H), st_pal["sky_top"])
            dr = ImageDraw.Draw(img)
            for y in range(0, ground_y - 120, 16):
                frac = y / max(1, ground_y - 120)
                col = tuple(int(st_pal["sky_top"][c] + (st_pal["sky_bot"][c] - st_pal["sky_top"][c]) * frac) for c in range(3))
                dr.rectangle((0, y, W, y + 16), fill=col)

            # Parallax clouds or twinkling stars
            cam_x = math.sin(gt * 0.35) * 40.0
            if st_pal["night"]:
                dr.ellipse((810 + cam_x * 0.2, 160, 920 + cam_x * 0.2, 270), fill=(254, 249, 195))
                for i in range(18):
                    sx = int((i * 73 + s_idx * 31) % W)
                    sy = int(90 + (i * 47) % 520)
                    r = 2 + int(2 * abs(math.sin(gt * 2.5 + i)))
                    dr.ellipse((sx - r, sy - r, sx + r, sy + r), fill=(255, 255, 235))
            else:
                dr.ellipse((800 + cam_x * 0.15, 140, 930 + cam_x * 0.15, 270), fill=(254, 240, 138))
                for i in range(4):
                    cx0 = ((i * 340 + gt * 28.0) % (W + 260)) - 130
                    cy0 = 150 + (i % 2) * 95
                    dr.rounded_rectangle((cx0, cy0, cx0 + 180, cy0 + 54), radius=26, fill=(248, 250, 252))
                    dr.rounded_rectangle((cx0 + 38, cy0 - 26, cx0 + 132, cy0 + 26), radius=22, fill=(248, 250, 252))

            # Distant blocky buildings / trees (voxel Roblox skyline)
            for bi in range(6):
                bx = bi * 210 - 30 + int(cam_x * 0.45)
                bh = 210 + ((bi * 97 + s_idx * 53) % 240)
                by = ground_y - 110 - bh
                bcol = (30, 41, 59) if st_pal["night"] else (71, 85, 105)
                dr.rectangle((bx, by, bx + 160, ground_y - 110), fill=bcol)
                # glowing windows
                for wx in range(bx + 20, bx + 136, 40):
                    for wy in range(by + 28, ground_y - 140, 52):
                        wcol = (250, 204, 21) if (wx + wy + s_idx) % 3 else (56, 189, 248)
                        dr.rectangle((wx, wy, wx + 22, wy + 28), fill=wcol if st_pal["night"] else (186, 230, 253))

            # Blocky ground & stud-road perspective strip
            dr.rectangle((0, ground_y - 110, W, ground_y + 120), fill=st_pal["ground"])
            dr.rectangle((0, ground_y - 30, W, ground_y + 90), fill=st_pal["path"])
            dr.rectangle((0, ground_y + 120, W, H), fill=(12, 16, 26))
            # scrolling road dashes
            for rx in range(-80, W + 120, 140):
                dx = rx - int((gt * 90) % 140)
                dr.rounded_rectangle((dx, ground_y + 24, dx + 68, ground_y + 38), radius=6, fill=(241, 245, 249))

            # 2 Animated Blocky Characters
            walking = local_t < 1.35
            speaker = 0 if s_idx % 2 == 0 else 1
            x1_base = 310 + (min(0, -140 + local_t * 110) if walking else 0)
            x2_base = 770 + (max(0, 140 - local_t * 110) if walking else 0)

            h1x, h1y = _draw_blocky_char(
                dr, x1_base, ground_y + 12,
                shirt=(59, 130, 246), pants=(30, 41, 59), skin=(251, 207, 159), hair=(31, 41, 55),
                t=gt, talking=(speaker == 0), amp=amp, walking=walking, mood=mood, phase=0.0,
            )
            h2x, h2y = _draw_blocky_char(
                dr, x2_base, ground_y + 12,
                shirt=(239, 68, 68), pants=(51, 65, 85), skin=(245, 198, 152), hair=(120, 53, 15),
                t=gt, talking=(speaker == 1), amp=amp, walking=walking, mood=mood, phase=1.8,
            )

            # Animated speech bubble above speaking character
            bubble_txt = str(sc.get("headline") or sc.get("sub") or job.get("title") or "").strip()[:64]
            if bubble_txt:
                sx, sy = (h1x, h1y) if speaker == 0 else (h2x, h2y)
                lines = render_short._wrap_text(dr, bubble_txt, f_bubble, 620)[:2]
                bw = min(680, max(260, int(max(dr.textlength(ln, font=f_bubble) for ln in lines)) + 64))
                bh = 44 + len(lines) * 48
                bx0 = max(SAFE_SIDE, min(W - SAFE_SIDE - bw, int(sx - bw / 2)))
                by0 = int(sy - bh - 34)
                dr.rounded_rectangle((bx0, by0, bx0 + bw, by0 + bh), radius=26, fill=(255, 255, 255), outline=(18, 22, 32), width=5)
                dr.polygon([(sx - 16, by0 + bh - 2), (sx + 16, by0 + bh - 2), (sx, by0 + bh + 22)], fill=(255, 255, 255))
                ty = by0 + 22
                for ln in lines:
                    lw = dr.textlength(ln, font=f_bubble)
                    dr.text((bx0 + (bw - lw) / 2, ty), ln, font=f_bubble, fill=(15, 23, 42))
                    ty += 48

            # Top scene counter pill
            dr.rounded_rectangle((SAFE_SIDE, 108, SAFE_SIDE + 240, 156), radius=20, fill=(15, 23, 42))
            dr.text((SAFE_SIDE + 24, 117), f"SCENE {s_idx + 1}/{n_scenes}", font=f_eyebrow, fill=(250, 204, 21))

            # Synced safe-area word captions below stage
            render_short._draw_captions(dr, timed_words, gt, pal, "dark_neon", f_cap)

            if fidx == poster_idx:
                img.save(poster_jpg, "JPEG", quality=92)
            if fidx in snap_set and len(snaps) < 6:
                snaps.append(img.resize((360, 640), Image.Resampling.LANCZOS))
            try:
                proc.stdin.write(img.tobytes())
            except BrokenPipeError:
                break
        try:
            proc.stdin.close()
        except BrokenPipeError:
            pass
        proc.wait()
    finally:
        mixed_m4a.unlink(missing_ok=True)

    if snaps:
        sheet = Image.new("RGB", (3 * 360, 2 * 640), (10, 10, 14))
        for i, im in enumerate(snaps[:6]):
            sheet.paste(im, ((i % 3) * 360, (i // 3) * 640))
        sheet.save(sheet_jpg, "JPEG", quality=88)

    return {
        "mode": "roblox_2d_story",
        "video_path": str(out_mp4),
        "poster_path": str(poster_jpg),
        "sheet_path": str(sheet_jpg),
        "frames": total_frames,
        "duration": round(duration, 2),
        "resolution": f"{W}x{H}",
        "fps": FPS,
        "size_mb": round(out_mp4.stat().st_size / (1024 * 1024), 2),
    }


# Real pre-built design presets mapped from charlie947/motion-graphics-skills (MIT)
# and artemnovitckii/claude-animation-skills (MIT) onto our guaranteed 1080x1920 engines.
DESIGN_PRESETS: dict[str, dict[str, str]] = {
    # charlie947/motion-graphics-skills (Promo / Launch)
    "launch-video": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "cinematic_epic", "theme": "dark_neon"},
    "apple-launch-film": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "warm_piano", "theme": "light_blueprint"},
    "vox-explainer": {"mode": "motion_cards", "mood": "cinematic_gold", "music": "lofi_pulse", "theme": "light_blueprint"},
    "animated-chart": {"mode": "motion_cards", "mood": "neon_cyber", "music": "lofi_pulse", "theme": "dark_neon"},
    "milestone-reveal": {"mode": "kinetic_typo", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "title-sequence-3d": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "cinematic_epic", "theme": "dark_neon"},
    "model-showdown": {"mode": "motion_cards", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "newsletter-promo": {"mode": "kinetic_typo", "mood": "warm_story", "music": "warm_piano", "theme": "light_blueprint"},
    "loop-cover": {"mode": "kinetic_typo", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "motion-effects": {"mode": "motion_cards", "mood": "cinematic_dark", "music": "upbeat_synth", "theme": "dark_neon"},
    # artemnovitckii/claude-animation-skills (Animation)
    "ps2": {"mode": "threejs_3d", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "sims": {"mode": "roblox_2d_story", "mood": "warm_story", "music": "warm_piano", "theme": "light_blueprint"},
    "roblox": {"mode": "roblox_2d_story", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "anthropic": {"mode": "kinetic_typo", "mood": "warm_story", "music": "warm_piano", "theme": "light_blueprint"},
    "vox": {"mode": "motion_cards", "mood": "cinematic_gold", "music": "lofi_pulse", "theme": "light_blueprint"},
    "low-poly": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    "minecraft": {"mode": "roblox_2d_story", "mood": "warm_story", "music": "upbeat_synth", "theme": "dark_neon"},
    "zach-3d-films": {"mode": "threejs_3d", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "kurzgesagt": {"mode": "ai_story_cinema", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "dan-koe": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "warm_piano", "theme": "dark_neon"},
    "stick-figure": {"mode": "motion_cards", "mood": "warm_story", "music": "lofi_pulse", "theme": "light_blueprint"},
    "map-route": {"mode": "motion_cards", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "breakdown": {"mode": "motion_cards", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    "graph": {"mode": "motion_cards", "mood": "neon_cyber", "music": "lofi_pulse", "theme": "light_blueprint"},
    "minimalistic-graphics": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    # lemomo-ai/lemo-opuscar (99 film & 3D miniature styles)
    "lowpoly-island": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    "glass-product": {"mode": "threejs_3d", "mood": "neon_cyber", "music": "cinematic_epic", "theme": "dark_neon"},
    "memphis-diorama": {"mode": "threejs_3d", "mood": "warm_story", "music": "upbeat_synth", "theme": "dark_neon"},
    "brick-toy": {"mode": "threejs_3d", "mood": "warm_story", "music": "upbeat_synth", "theme": "dark_neon"},
    "isometric-picture-book": {"mode": "threejs_3d", "mood": "warm_story", "music": "warm_piano", "theme": "dark_neon"},
    "hologram-hud": {"mode": "threejs_3d", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "lidar-survey": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    "map-explainer": {"mode": "threejs_3d", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "white-model": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "warm_piano", "theme": "light_blueprint"},
    "backrooms": {"mode": "threejs_3d", "mood": "horror_dark", "music": "horror_drone", "theme": "dark_neon"},
    "desktop-flythrough": {"mode": "threejs_3d", "mood": "neon_cyber", "music": "lofi_pulse", "theme": "dark_neon"},
    "dark-keynote": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "cinematic_epic", "theme": "dark_neon"},
    "dataviz": {"mode": "motion_cards", "mood": "neon_cyber", "music": "lofi_pulse", "theme": "dark_neon"},
    "circuit-board": {"mode": "motion_cards", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "city-symphony": {"mode": "ai_story_cinema", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "paper-popup": {"mode": "motion_cards", "mood": "warm_story", "music": "warm_piano", "theme": "light_blueprint"},
    "ukiyoe": {"mode": "ai_story_cinema", "mood": "warm_story", "music": "warm_piano", "theme": "dark_neon"},
    "stained-glass": {"mode": "ai_story_cinema", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "pixel-rpg": {"mode": "roblox_2d_story", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    # Safiullah-Rahu/claude-video-skills (Explainers & Three.js 3D)
    "explainer-3d-diorama": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    "explainer-rules-horror-3d": {"mode": "threejs_3d", "mood": "horror_dark", "music": "horror_drone", "theme": "dark_neon"},
    "explainer-money-news-3d": {"mode": "threejs_3d", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "explainer-gold-studio": {"mode": "threejs_3d", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "explainer-ps1-whatif": {"mode": "threejs_3d", "mood": "horror_dark", "music": "horror_drone", "theme": "dark_neon"},
    "explainer-phone-chat-3d": {"mode": "threejs_3d", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "explainer-satire-globe": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    "explainer-survival-scenario": {"mode": "threejs_3d", "mood": "warm_story", "music": "cinematic_epic", "theme": "dark_neon"},
    "explainer-engineering-hud": {"mode": "threejs_3d", "mood": "neon_cyber", "music": "lofi_pulse", "theme": "dark_neon"},
    "explainer-kurzgesagt-style": {"mode": "ai_story_cinema", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "explainer-saas-ui": {"mode": "motion_cards", "mood": "neon_cyber", "music": "lofi_pulse", "theme": "dark_neon"},
    "explainer-ted-ed": {"mode": "ai_story_cinema", "mood": "warm_story", "music": "warm_piano", "theme": "light_blueprint"},
    "explainer-psa-reel": {"mode": "kinetic_typo", "mood": "horror_dark", "music": "horror_drone", "theme": "dark_neon"},
    "explainer-kinetic-word-edit": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "upbeat_synth", "theme": "dark_neon"},
    "explainer-scifi-whatif": {"mode": "ai_story_cinema", "mood": "neon_cyber", "music": "cinematic_epic", "theme": "dark_neon"},
    "world-briefing-music-video": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "cinematic_epic", "theme": "dark_neon"},
    # Vincentwei1021/video-shotcraft (124 shot recipe cards)
    "basic-3d-scene": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "cinematic_epic", "theme": "dark_neon"},
    "carousel-3d": {"mode": "threejs_3d", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "terminal-3d": {"mode": "threejs_3d", "mood": "neon_cyber", "music": "lofi_pulse", "theme": "dark_neon"},
    "cursor-flyover": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    "space-camera-moves": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "cinematic_epic", "theme": "dark_neon"},
    "flying-words": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "upbeat_synth", "theme": "dark_neon"},
    "countdown-arc-scatter": {"mode": "kinetic_typo", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "quad-split-parallel-scenes": {"mode": "motion_cards", "mood": "neon_cyber", "music": "lofi_pulse", "theme": "dark_neon"},
    "product-card-progressive-assemble": {"mode": "motion_cards", "mood": "cinematic_gold", "music": "lofi_pulse", "theme": "dark_neon"},
    "comic-panel-split": {"mode": "motion_cards", "mood": "warm_story", "music": "upbeat_synth", "theme": "dark_neon"},
    "glitch-cycle": {"mode": "kinetic_typo", "mood": "horror_dark", "music": "upbeat_synth", "theme": "dark_neon"},
    # Viprasol-Tech/claude-video-editing-skills (95 Hindi/Devanagari + genre skins)
    "vip-retention-reel": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "upbeat_synth", "theme": "dark_neon"},
    "vip-poetry-reel": {"mode": "ai_story_cinema", "mood": "warm_story", "music": "warm_piano", "theme": "dark_neon"},
    "vip-glass-ribbon": {"mode": "motion_cards", "mood": "neon_cyber", "music": "lofi_pulse", "theme": "dark_neon"},
    "vip-glow-cutout": {"mode": "motion_cards", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "vip-hinglish-explainer": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    # deenukhan/animation-styles (39 code-drawn styles)
    "57-low-poly-island": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    "58-brick-toy": {"mode": "threejs_3d", "mood": "warm_story", "music": "upbeat_synth", "theme": "dark_neon"},
    "59-glass-product": {"mode": "threejs_3d", "mood": "neon_cyber", "music": "cinematic_epic", "theme": "dark_neon"},
    "80-lidar-survey": {"mode": "threejs_3d", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    "84-hologram-hud": {"mode": "threejs_3d", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "01-whiteboard": {"mode": "motion_cards", "mood": "warm_story", "music": "lofi_pulse", "theme": "light_blueprint"},
    "02-chalkboard": {"mode": "motion_cards", "mood": "cinematic_dark", "music": "warm_piano", "theme": "dark_neon"},
    "21-cel-anime-80s": {"mode": "ai_story_cinema", "mood": "warm_story", "music": "upbeat_synth", "theme": "dark_neon"},
    "33-ukiyo-e": {"mode": "ai_story_cinema", "mood": "warm_story", "music": "warm_piano", "theme": "dark_neon"},
    "35-stained-glass": {"mode": "ai_story_cinema", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "64-pixel-art-rpg": {"mode": "roblox_2d_story", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "85-circuit-board": {"mode": "motion_cards", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "87-liquid-motion": {"mode": "kinetic_typo", "mood": "neon_cyber", "music": "lofi_pulse", "theme": "dark_neon"},
}


def render_universal(
    job: dict[str, Any],
    voice_wav: Path,
    timed_words: list[dict[str, Any]],
    duration: float,
    out_mp4: Path,
    poster_jpg: Path,
    sheet_jpg: Path,
    work_dir: Path,
) -> dict[str, Any]:
    preset_slug = str(job.get("design_preset") or "").strip().lower()
    if preset_slug in DESIGN_PRESETS:
        p = DESIGN_PRESETS[preset_slug]
        job = {
            **job,
            "video_mode": job.get("video_mode") or p["mode"],
            "mood": job.get("mood") or p["mood"],
            "music_style": job.get("music_style") or p["music"],
            "theme": job.get("theme") or p["theme"],
        }
        if str(job.get("video_mode") or "") in ("", "claude_skills"):
            job["video_mode"] = p["mode"]
        if preset_slug in engine_3d.SCENE_3D_PRESETS and str(job.get("video_mode") or "") in ("", "claude_skills", "threejs_3d"):
            job["video_mode"] = "threejs_3d"
    mode = str(job.get("video_mode") or "motion_cards").lower()
    if mode == "threejs_3d" or (mode in ("", "claude_skills") and preset_slug in engine_3d.SCENE_3D_PRESETS):
        try:
            meta = webgl_3d.render_webgl_3d_video(job, voice_wav, timed_words, duration, out_mp4, poster_jpg, sheet_jpg)
        except Exception:
            meta = engine_3d.render_3d_video(job, voice_wav, timed_words, duration, out_mp4, poster_jpg, sheet_jpg)
        if preset_slug:
            meta["design_preset"] = preset_slug
        return meta
    if mode == "roblox_2d_story":
        meta = _render_roblox_2d_story(job, voice_wav, timed_words, duration, out_mp4, poster_jpg, sheet_jpg)
        if preset_slug:
            meta["design_preset"] = preset_slug
        return meta
    if mode == "kinetic_typo":
        meta = _render_kinetic_typo(job, voice_wav, timed_words, duration, out_mp4, poster_jpg, sheet_jpg)
        if preset_slug:
            meta["design_preset"] = preset_slug
        return meta
    if mode == "chat_whatsapp":
        meta = _render_chat_whatsapp(job, voice_wav, timed_words, duration, out_mp4, poster_jpg, sheet_jpg)
        if preset_slug:
            meta["design_preset"] = preset_slug
        return meta
    if mode in ("stock_broll", "ai_video_api"):
        meta = real_video_composer.render_real_video(
            job, voice_wav, timed_words, duration, out_mp4, poster_jpg, sheet_jpg, work_dir,
            prefer_ai_video=(mode == "ai_video_api"),
            prefer_stock=True,
        )
        if preset_slug:
            meta["design_preset"] = preset_slug
        return meta
    if mode == "ai_story_cinema":
        try:
            meta = real_video_composer.render_real_video(
                job, voice_wav, timed_words, duration, out_mp4, poster_jpg, sheet_jpg, work_dir,
                prefer_ai_video=False,
                prefer_stock=False,
            )
        except Exception:
            meta = _render_ai_cinema(job, voice_wav, timed_words, duration, out_mp4, poster_jpg, sheet_jpg, work_dir)
        if preset_slug:
            meta["design_preset"] = preset_slug
        return meta
    if mode == "claude_skills" and skills_bridge.skills_root():
        meta = render_short.render_video(job, voice_wav, timed_words, duration, out_mp4, poster_jpg, sheet_jpg)
        meta["mode"] = "claude_skills+motion_cards"
        if preset_slug:
            meta["design_preset"] = preset_slug
        return meta
    meta = render_short.render_video(job, voice_wav, timed_words, duration, out_mp4, poster_jpg, sheet_jpg)
    meta["mode"] = "motion_cards"
    if preset_slug:
        meta["design_preset"] = preset_slug
    return meta
