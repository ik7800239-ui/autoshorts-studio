#!/usr/bin/env python3
"""Universal Multi-Mode 1080x1920 @ 30fps Video Engine.

Supports ANY style of vertical Short/Reel:
  - motion_cards:    Dark Neon / Light Blueprint kinetic cards (render_short.py)
  - ai_story_cinema: AI 9:16 images (Gemini Image / CF AI / Pollinations Flux) + smooth Ken Burns
                     motion + mood grading + vignette + emotional TTS + pop captions
  - chat_whatsapp:   Animated WhatsApp/chat story conversation bubbles synced to narration
  - stock_broll:     Pexels/Pixabay portrait HD clips (auto-fallback to ai_story_cinema)
  - ai_video_api:    Fal.ai motion video clips (auto-fallback to ai_story_cinema)
  - claude_skills:   artemnovitckii/claude-animation-skills MIT clips when installed
"""
from __future__ import annotations

import math
import subprocess
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

from agents import image_video_gen
from renderer import render_short, skills_bridge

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


# Real pre-built design presets mapped from charlie947/motion-graphics-skills (MIT)
# and artemnovitckii/claude-animation-skills (MIT) onto our guaranteed 1080x1920 engines.
DESIGN_PRESETS: dict[str, dict[str, str]] = {
    # charlie947/motion-graphics-skills (Promo / Launch)
    "launch-video": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "cinematic_epic", "theme": "dark_neon"},
    "apple-launch-film": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "warm_piano", "theme": "light_blueprint"},
    "vox-explainer": {"mode": "motion_cards", "mood": "cinematic_gold", "music": "lofi_pulse", "theme": "light_blueprint"},
    "animated-chart": {"mode": "motion_cards", "mood": "neon_cyber", "music": "lofi_pulse", "theme": "dark_neon"},
    "milestone-reveal": {"mode": "kinetic_typo", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "title-sequence-3d": {"mode": "ai_story_cinema", "mood": "cinematic_dark", "music": "cinematic_epic", "theme": "dark_neon"},
    "model-showdown": {"mode": "motion_cards", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "newsletter-promo": {"mode": "kinetic_typo", "mood": "warm_story", "music": "warm_piano", "theme": "light_blueprint"},
    "loop-cover": {"mode": "kinetic_typo", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "motion-effects": {"mode": "motion_cards", "mood": "cinematic_dark", "music": "upbeat_synth", "theme": "dark_neon"},
    # artemnovitckii/claude-animation-skills (Animation)
    "ps2": {"mode": "ai_story_cinema", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "sims": {"mode": "ai_story_cinema", "mood": "warm_story", "music": "warm_piano", "theme": "light_blueprint"},
    "roblox": {"mode": "ai_story_cinema", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "anthropic": {"mode": "kinetic_typo", "mood": "warm_story", "music": "warm_piano", "theme": "light_blueprint"},
    "vox": {"mode": "motion_cards", "mood": "cinematic_gold", "music": "lofi_pulse", "theme": "light_blueprint"},
    "low-poly": {"mode": "ai_story_cinema", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    "minecraft": {"mode": "ai_story_cinema", "mood": "warm_story", "music": "upbeat_synth", "theme": "dark_neon"},
    "zach-3d-films": {"mode": "ai_story_cinema", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "kurzgesagt": {"mode": "ai_story_cinema", "mood": "neon_cyber", "music": "upbeat_synth", "theme": "dark_neon"},
    "dan-koe": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "warm_piano", "theme": "dark_neon"},
    "stick-figure": {"mode": "motion_cards", "mood": "warm_story", "music": "lofi_pulse", "theme": "light_blueprint"},
    "map-route": {"mode": "motion_cards", "mood": "cinematic_gold", "music": "cinematic_epic", "theme": "dark_neon"},
    "breakdown": {"mode": "motion_cards", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
    "graph": {"mode": "motion_cards", "mood": "neon_cyber", "music": "lofi_pulse", "theme": "light_blueprint"},
    "minimalistic-graphics": {"mode": "kinetic_typo", "mood": "cinematic_dark", "music": "lofi_pulse", "theme": "dark_neon"},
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
    mode = str(job.get("video_mode") or "motion_cards").lower()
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
    if mode in ("ai_story_cinema", "ai_video_api", "stock_broll"):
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
