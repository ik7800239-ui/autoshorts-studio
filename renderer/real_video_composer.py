#!/usr/bin/env python3
"""True HD Real-Video & AI-Cinema Compositor (1080x1920 @ 30fps).

Stitches genuine portrait/cropped MP4 clips (Fal.ai, Gemini Omni 1.2 Flash,
Pexels, Pixabay, NASA HD Video, Internet Archive) and HD photography Ken-Burns
clips via FFmpeg xfade transitions, cinema color grading, and crisp 1080p
vector HUD + glowing karaoke captions + audio-reactive orb.
"""
from __future__ import annotations

import math
import subprocess
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw

from agents import image_video_gen
from renderer import render_short

W, H, FPS = 1080, 1920, 30
SAFE_SIDE = 96

MOOD_FFMPEG_EQ = {
    "horror_dark": {"eq": "eq=contrast=1.18:saturation=0.58:brightness=-0.05", "tint": (18, 8, 28), "accent": (239, 68, 68)},
    "cinematic_dark": {"eq": "eq=contrast=1.12:saturation=1.08:brightness=-0.02", "tint": (10, 16, 28), "accent": (212, 255, 0)},
    "cinematic_gold": {"eq": "eq=contrast=1.10:saturation=1.16:brightness=0.0", "tint": (28, 18, 6), "accent": (250, 204, 21)},
    "neon_cyber": {"eq": "eq=contrast=1.16:saturation=1.28:brightness=-0.01", "tint": (8, 12, 34), "accent": (34, 211, 238)},
    "warm_story": {"eq": "eq=contrast=1.06:saturation=1.10:brightness=0.01", "tint": (26, 16, 14), "accent": (255, 130, 82)},
}

XFADE_TYPES = ("fade", "smoothleft", "wipeleft", "circleopen", "dissolve", "slideright")


def _run(cmd: list[str], timeout: int = 120) -> None:
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    if res.returncode != 0:
        raise RuntimeError(f"FFmpeg command failed (rc={res.returncode}): {res.stderr[-360:]}")


def _normalize_video_clip(
    src_mp4: Path,
    dst_mp4: Path,
    clip_dur: float,
    eq_filter: str,
) -> None:
    vf = (
        f"scale={W}:{H}:force_original_aspect_ratio=increase,"
        f"crop={W}:{H},fps={FPS},setsar=1,{eq_filter},"
        "vignette=PI/5,format=yuv420p"
    )
    _run([
        "ffmpeg", "-y",
        "-stream_loop", "-1", "-i", str(src_mp4),
        "-t", f"{clip_dur:.3f}",
        "-vf", vf,
        "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22",
        str(dst_mp4),
    ], timeout=120)


def _photo_to_kenburns_clip(
    img_path: Path,
    dst_mp4: Path,
    clip_dur: float,
    eq_filter: str,
    idx: int,
) -> None:
    frames = max(30, int(math.ceil(clip_dur * FPS)))
    zoom_dir = "min(zoom+0.0014,1.18)" if idx % 2 == 0 else "if(lte(zoom,1.0),1.16,max(1.0,zoom-0.0012))"
    vf = (
        f"scale=1620:2880:force_original_aspect_ratio=increase,"
        f"crop=1620:2880,"
        f"zoompan=z='{zoom_dir}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={frames}:s={W}x{H}:fps={FPS},"
        f"setsar=1,{eq_filter},vignette=PI/5,format=yuv420p"
    )
    _run([
        "ffmpeg", "-y",
        "-loop", "1", "-i", str(img_path),
        "-t", f"{clip_dur:.3f}",
        "-vf", vf,
        "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22",
        str(dst_mp4),
    ], timeout=120)


def _procedural_fallback_clip(
    dst_mp4: Path,
    clip_dur: float,
    tint: tuple[int, int, int],
    accent: tuple[int, int, int],
    idx: int,
) -> None:
    im = Image.new("RGB", (W, H), tint)
    dr = ImageDraw.Draw(im)
    cx = int(W * (0.35 + 0.3 * (idx % 2)))
    cy = int(H * 0.38)
    for r in (620, 440, 280, 140):
        col = tuple(min(255, int(tint[k] + (accent[k] - tint[k]) * max(0.08, (680 - r) / 1400.0))) for k in range(3))
        dr.ellipse((cx - r, cy - r, cx + r, cy + r), fill=col)
    tmp_jpg = dst_mp4.with_suffix(".bg.jpg")
    im.save(tmp_jpg, "JPEG", quality=90)
    try:
        _photo_to_kenburns_clip(tmp_jpg, dst_mp4, clip_dur, "eq=contrast=1.08", idx)
    finally:
        tmp_jpg.unlink(missing_ok=True)


def _stitch_with_xfade(clips: list[Path], out_mp4: Path, scene_dur: float, td: float, total_dur: float) -> None:
    if len(clips) == 1:
        _run(["ffmpeg", "-y", "-i", str(clips[0]), "-t", f"{total_dur:.3f}", "-c", "copy", str(out_mp4)])
        return

    cmd: list[str] = ["ffmpeg", "-y"]
    for c in clips:
        cmd.extend(["-i", str(c)])

    filters: list[str] = []
    prev = "[0:v]"
    for idx in range(1, len(clips)):
        out_lbl = f"[v{idx}]" if idx < len(clips) - 1 else "[vout]"
        offset = max(0.2, idx * scene_dur)
        trans = XFADE_TYPES[(idx - 1) % len(XFADE_TYPES)]
        filters.append(f"{prev}[{idx}:v]xfade=transition={trans}:duration={td:.3f}:offset={offset:.3f}{out_lbl}")
        prev = out_lbl

    cmd.extend([
        "-filter_complex", ";".join(filters),
        "-map", "[vout]",
        "-t", f"{total_dur:.3f}",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p",
        str(out_mp4),
    ])
    _run(cmd, timeout=180)


def _make_static_scrim_rgba(accent: tuple[int, int, int]) -> Image.Image:
    scrim = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(scrim)
    for y in range(0, 380):
        alpha = int(185 * (1.0 - y / 380.0))
        sd.line([(0, y), (W, y)], fill=(5, 7, 12, alpha))
    for y in range(1090, H):
        alpha = int(218 * ((y - 1090) / (H - 1090)))
        sd.line([(0, y), (W, y)], fill=(5, 7, 12, alpha))
    return scrim


def render_real_video(
    job: dict[str, Any],
    voice_wav: Path,
    timed_words: list[dict[str, Any]],
    duration: float,
    out_mp4: Path,
    poster_jpg: Path,
    sheet_jpg: Path,
    work_dir: Path,
    *,
    prefer_ai_video: bool = False,
    prefer_stock: bool = True,
) -> dict[str, Any]:
    """Compose real HD B-roll/AI footage with FFmpeg xfade transitions & 1080p overlays."""
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    poster_jpg.parent.mkdir(parents=True, exist_ok=True)
    sheet_jpg.parent.mkdir(parents=True, exist_ok=True)
    work_dir.mkdir(parents=True, exist_ok=True)

    mood = str(job.get("mood") or "cinematic_dark").lower()
    cfg = MOOD_FFMPEG_EQ.get(mood, MOOD_FFMPEG_EQ["cinematic_dark"])
    acc = cfg["accent"]
    scenes = list(job.get("scenes") or [{"eyebrow": "FEATURED", "headline": job.get("title", "VIRAL SHORT")}])
    n_scenes = len(scenes)
    scene_dur = duration / n_scenes
    td = min(0.45, max(0.2, scene_dur * 0.18)) if n_scenes > 1 else 0.0
    clip_len = scene_dur + td

    used_urls: set[str] = set()
    sources: list[str] = []
    norm_clips: list[Path] = []

    for i, sc in enumerate(scenes):
        query = str(sc.get("media_query") or sc.get("headline") or job.get("candidate", {}).get("name") or "technology")
        vprompt = str(sc.get("visual_prompt") or f"{query}, {job.get('title', '')}")
        raw_clip = work_dir / f"raw_vid_{i}.mp4"
        norm_clip = work_dir / f"norm_vid_{i}.mp4"
        got_vid = False
        src_name = "none"

        if prefer_ai_video and i < 3:
            # AI motion clips for top scenes (Fal.ai / Gemini Omni), then stock B-roll to stay fast
            got_vid, src_name = image_video_gen.generate_ai_video_clip(
                vprompt, raw_clip, media_query=query, used_urls=used_urls, seed=i * 19 + 3
            )
        elif prefer_stock or prefer_ai_video:
            got_vid, src_name = image_video_gen.fetch_stock_video_clip(
                query, raw_clip, used_urls=used_urls, seed=i * 13 + 5
            )

        if got_vid:
            try:
                _normalize_video_clip(raw_clip, norm_clip, clip_len, cfg["eq"])
                sources.append(src_name)
                norm_clips.append(norm_clip)
                continue
            except Exception:
                got_vid = False

        # High-res real photography / Gemini Image -> smooth FFmpeg zoompan motion clip
        img_path = work_dir / f"real_photo_{i}.jpg"
        got_img, img_src = image_video_gen.generate_scene_image(
            vprompt, img_path, seed=100 + i * 23, media_query=query
        )
        if got_img:
            try:
                _photo_to_kenburns_clip(img_path, norm_clip, clip_len, cfg["eq"], i)
                sources.append(f"photo-motion:{img_src}")
                norm_clips.append(norm_clip)
                continue
            except Exception:
                pass

        _procedural_fallback_clip(norm_clip, clip_len, cfg["tint"], acc, i)
        sources.append("procedural-motion")
        norm_clips.append(norm_clip)

    base_mp4 = work_dir / "real_base_xfade.mp4"
    _stitch_with_xfade(norm_clips, base_mp4, scene_dur, td, duration)

    total_frames = max(30, int(math.ceil(duration * FPS)))
    scene_starts = [i * scene_dur for i in range(n_scenes)]
    env = render_short._compute_voice_envelope(voice_wav, total_frames)
    mixed_m4a = out_mp4.with_suffix(".mixed.m4a")
    render_short._generate_bg_audio(
        voice_wav, mixed_m4a, duration, scene_starts,
        music_style=str(job.get("music_style") or "cinematic_epic"),
        music_url=str(job.get("music_url") or ""),
    )

    fonts = {
        "big": render_short._font(render_short.FONT_BLACK, 68),
        "cap": render_short._font(render_short.FONT_BLACK, 54),
        "mono_sm": render_short._font(render_short.FONT_MONO, 28),
    }
    cap_pal = {
        "ink": (245, 248, 255),
        "cap_bg": acc,
        "cap_fg": (10, 12, 16) if sum(acc) > 400 else (255, 255, 255),
        "cap_hi": (10, 12, 16) if sum(acc) > 400 else (255, 255, 255),
        "lime": acc,
        "accent": acc,
    }
    scrim_rgba = _make_static_scrim_rgba(acc)

    cmd = [
        "ffmpeg", "-y",
        "-i", str(base_mp4),
        "-f", "rawvideo", "-vcodec", "rawvideo",
        "-s", f"{W}x{H}", "-pix_fmt", "rgba", "-r", str(FPS),
        "-i", "-",
        "-i", str(mixed_m4a),
        "-filter_complex", "[0:v][1:v]overlay=0:0:shortest=1,format=yuv420p[vout]",
        "-map", "[vout]",
        "-map", "2:a",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "21",
        "-c:a", "copy", "-movflags", "+faststart",
        str(out_mp4),
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    try:
        assert proc.stdin is not None
        for fidx in range(total_frames):
            gt = fidx / FPS
            sidx = min(n_scenes - 1, int(gt / scene_dur))
            sc = scenes[sidx]
            overlay = scrim_rgba.copy()
            dr = ImageDraw.Draw(overlay)

            prog = fidx / max(1, total_frames - 1)
            dr.rounded_rectangle((SAFE_SIDE, 74, W - SAFE_SIDE, 82), radius=4, fill=(45, 52, 68, 220))
            dr.rounded_rectangle((SAFE_SIDE, 74, SAFE_SIDE + max(12, int((W - 2 * SAFE_SIDE) * prog)), 82), radius=4, fill=(*acc, 255))

            eyebrow = render_short._clean_overlay_text(str(sc.get("eyebrow") or f"SCENE 0{sidx + 1}"))[:28].upper()
            dr.text((SAFE_SIDE, 134), eyebrow, font=fonts["mono_sm"], fill=(*acc, 255))

            headline = render_short._clean_overlay_text(str(sc.get("headline") or sc.get("title") or job.get("title", "")).split("#")[0])
            if headline:
                lines = render_short._wrap_text(dr, headline.upper(), fonts["big"], W - 2 * SAFE_SIDE)
                hy = 196
                for ln in lines[:2]:
                    dr.text((SAFE_SIDE + 3, hy + 4), ln, font=fonts["big"], fill=(0, 0, 0, 230))
                    dr.text((SAFE_SIDE, hy), ln, font=fonts["big"], fill=(255, 255, 255, 255))
                    hy += 84

            render_short._draw_captions(dr, timed_words, gt, cap_pal, "dark_neon", fonts["cap"])
            render_short._draw_mascot(dr, W - 138, 1348, float(env[fidx]), gt, cap_pal, "dark_neon")

            try:
                proc.stdin.write(overlay.tobytes())
            except BrokenPipeError:
                break
        try:
            proc.stdin.close()
        except BrokenPipeError:
            pass
        stderr = proc.stderr.read().decode("utf-8", errors="replace") if proc.stderr else ""
        rc = proc.wait()
        if rc != 0:
            raise RuntimeError(f"FFmpeg real composite failed (rc={rc}): {stderr[-360:]}")
    finally:
        mixed_m4a.unlink(missing_ok=True)

    # Extract true composited poster + 6-panel safe-area contact sheet from final MP4
    _run(["ffmpeg", "-y", "-ss", f"{duration * 0.22:.2f}", "-i", str(out_mp4), "-vframes", "1", "-q:v", "2", str(poster_jpg)], timeout=30)
    snaps: list[Image.Image] = []
    for k in range(6):
        t_snap = duration * ((k + 0.45) / 6.0)
        snap_p = work_dir / f"snap_{k}.jpg"
        try:
            _run(["ffmpeg", "-y", "-ss", f"{t_snap:.2f}", "-i", str(out_mp4), "-vframes", "1", "-vf", "scale=360:640", str(snap_p)], timeout=20)
            if snap_p.is_file():
                im = Image.open(snap_p).convert("RGB")
                ImageDraw.Draw(im).rectangle((32, 73, 328, 500), outline=(255, 60, 60), width=2)
                snaps.append(im)
        except Exception:
            continue
    if snaps:
        sheet = Image.new("RGB", (3 * 360, 2 * 640), (10, 10, 14))
        for i, im in enumerate(snaps[:6]):
            sheet.paste(im, ((i % 3) * 360, (i // 3) * 640))
        sheet.save(sheet_jpg, "JPEG", quality=88)

    mode_out = "ai_video_api" if prefer_ai_video else ("stock_broll" if prefer_stock else "ai_story_cinema")
    return {
        "mode": mode_out,
        "mood": mood,
        "media_sources": sources,
        "video_path": str(out_mp4),
        "poster_path": str(poster_jpg),
        "sheet_path": str(sheet_jpg),
        "frames": total_frames,
        "duration": round(duration, 2),
        "resolution": f"{W}x{H}",
        "fps": FPS,
        "size_mb": round(out_mp4.stat().st_size / (1024 * 1024), 2),
    }
