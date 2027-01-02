#!/usr/bin/env python3
"""Studio-grade 1080x1920 @ 30fps motion graphics renderer (Pillow + NumPy + FFmpeg).

Supports two rotating viral visual themes matching top creator formats:
  - dark_neon:       Obsidian canvas, progress dots, 3-color dot grid, neon-lime GitHub cards,
                     animated mascot avatar, bold orange/white kinetic captions.
  - light_blueprint: Graph-paper blueprint grid, macOS terminal card, boxed word highlights,
                     blue/coral accent charts, crisp dark kinetic captions.
"""
from __future__ import annotations

import math
import re
import subprocess
import wave
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1080, 1920, 30
SAFE_TOP, SAFE_BOTTOM, SAFE_SIDE = 220, 1500, 96

FONT_BLACK = "/usr/share/fonts/truetype/noto/NotoSans-Black.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf"
FONT_MONO = "/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf"
FONT_DEVA = "/usr/share/fonts/truetype/noto/NotoSansDevanagari-Bold.ttf"


def _font(path: str, size: int) -> ImageFont.FreeTypeFont:
    for cand in (path, FONT_BOLD, "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"):
        if Path(cand).is_file():
            try:
                return ImageFont.truetype(cand, size=size)
            except OSError:
                continue
    return ImageFont.load_default()


def _ease_out_cubic(x: float) -> float:
    x = max(0.0, min(1.0, x))
    return 1.0 - (1.0 - x) ** 3


def _ease_out_back(x: float) -> float:
    x = max(0.0, min(1.0, x))
    c1 = 1.70158
    c3 = c1 + 1.0
    return 1.0 + c3 * ((x - 1.0) ** 3) + c1 * ((x - 1.0) ** 2)


_EMOJI_RE = re.compile(r"[\U00010000-\U0010ffff\u2600-\u27bf\ufe0f]+")


def _clean_overlay_text(text: str) -> str:
    """Strip color emoji codepoints unsupported by bitmap PIL fonts so boxes never render."""
    cleaned = _EMOJI_RE.sub("", str(text or ""))
    return " ".join(cleaned.split()).strip()


def _wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_w: int) -> list[str]:
    words = _clean_overlay_text(text).split()
    lines: list[str] = []
    cur = ""
    for w in words:
        trial = (cur + " " + w).strip()
        if draw.textlength(trial, font=font) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def _palette(theme: str) -> dict[str, tuple[int, ...]]:
    if theme == "light_blueprint":
        return {
            "bg": (246, 244, 238),
            "grid": (222, 219, 210),
            "card": (255, 255, 255),
            "card_border": (20, 22, 28),
            "ink": (18, 20, 26),
            "muted": (96, 102, 118),
            "accent": (255, 86, 38),
            "accent2": (37, 99, 235),
            "lime": (20, 22, 28),
            "lime_ink": (212, 255, 0),
            "term_bg": (20, 23, 30),
            "term_ink": (235, 242, 255),
            "cap_bg": (18, 20, 26),
            "cap_fg": (255, 255, 255),
            "cap_hi": (212, 255, 0),
        }
    return {
        "bg": (10, 11, 15),
        "grid": (30, 34, 48),
        "card": (20, 23, 31),
        "card_border": (56, 62, 82),
        "ink": (246, 248, 252),
        "muted": (150, 158, 178),
        "accent": (255, 92, 43),
        "accent2": (99, 102, 241),
        "lime": (212, 255, 0),
        "lime_ink": (14, 16, 20),
        "term_bg": (13, 16, 23),
        "term_ink": (226, 234, 248),
        "cap_bg": (255, 92, 43),
        "cap_fg": (255, 255, 255),
        "cap_hi": (212, 255, 0),
    }


def _compute_voice_envelope(wav_path: Path, total_frames: int) -> np.ndarray:
    try:
        with wave.open(str(wav_path), "rb") as wf:
            raw = wf.readframes(wf.getnframes())
            samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    except Exception:
        return np.zeros(total_frames, dtype=np.float32)
    if len(samples) == 0:
        return np.zeros(total_frames, dtype=np.float32)
    chunks = np.array_split(samples, max(1, total_frames))
    rms = np.array([float(np.sqrt(np.mean(c * c))) if len(c) else 0.0 for c in chunks], dtype=np.float32)
    peak = float(np.max(rms)) or 1.0
    return np.clip(rms / peak, 0.0, 1.0)


def _download_custom_music(music_url: str, dst: Path) -> bool:
    """Safely download a public https:// audio track (max 15 MB) for background mixing."""
    url = str(music_url or "").strip()
    if not url.startswith("https://"):
        return False
    try:
        import urllib.request
        req = urllib.request.Request(url, headers={"User-Agent": "AutoShorts-Audio/6.0"})
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = resp.read(15 * 1024 * 1024 + 1)
        if not data or len(data) > 15 * 1024 * 1024:
            return False
        dst.write_bytes(data)
        return True
    except Exception:
        return False


def _generate_bg_audio(
    voice_wav: Path,
    out_m4a: Path,
    duration: float,
    scene_starts: list[float],
    music_style: str = "lofi_pulse",
    music_url: str = "",
) -> None:
    """Mix voiceover with custom https:// audio URL or 5 copyright-free procedural music beds + SFX."""
    style = str(music_style or "lofi_pulse").strip().lower()
    if style == "none" and not music_url:
        subprocess.run(
            [
                "ffmpeg", "-y", "-i", str(voice_wav),
                "-af", f"volume=1.05,apad=pad_dur=0.7,atrim=0:{duration:.3f},alimiter=limit=0.95",
                "-c:a", "aac", "-b:a", "192k", "-ar", "44100",
                str(out_m4a),
            ],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
        return

    custom_audio = out_m4a.with_suffix(".custom_bg.audio")
    if music_url and _download_custom_music(music_url, custom_audio):
        try:
            subprocess.run(
                [
                    "ffmpeg", "-y",
                    "-i", str(voice_wav),
                    "-stream_loop", "-1", "-i", str(custom_audio),
                    "-filter_complex",
                    "[0:a]volume=1.10,apad=pad_dur=0.7[v];[1:a]lowpass=f=6500,volume=0.18[b];[v][b]amix=inputs=2:duration=shortest:dropout_transition=2,atrim=0:" + f"{duration:.3f}" + ",alimiter=limit=0.95[out]",
                    "-map", "[out]", "-c:a", "aac", "-b:a", "192k", "-ar", "44100",
                    str(out_m4a),
                ],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            custom_audio.unlink(missing_ok=True)
            return
        except Exception:
            custom_audio.unlink(missing_ok=True)

    sr = 44100
    n = int(sr * duration) + sr
    t = np.linspace(0.0, n / sr, n, endpoint=False, dtype=np.float32)

    if style == "cinematic_epic":
        swell = 0.55 + 0.45 * np.sin(2 * np.pi * 0.12 * t)
        pad = (
            0.036 * np.sin(2 * np.pi * 65.41 * t)
            + 0.025 * np.sin(2 * np.pi * 98.00 * t)
            + 0.018 * np.sin(2 * np.pi * 130.81 * t)
        ) * swell
        beat_env = np.exp(-((t % 1.0) * 6.5))
        kick = 0.068 * np.sin(2 * np.pi * (62.0 - 24.0 * (t % 1.0)) * t) * beat_env
        bed = pad + kick
        cutoff = "1400"
    elif style == "horror_drone":
        wobble = 0.65 + 0.35 * np.sin(2 * np.pi * 0.18 * t)
        pad = (
            0.042 * np.sin(2 * np.pi * 55.0 * t)
            + 0.024 * np.sin(2 * np.pi * 58.27 * t)
            + 0.014 * np.sin(2 * np.pi * 116.54 * t + 0.7) * wobble
        )
        pulse = 0.025 * np.sin(2 * np.pi * 41.2 * t) * np.exp(-((t % 2.0) * 5.0))
        bed = pad + pulse
        cutoff = "900"
    elif style == "warm_piano":
        notes = [261.63, 329.63, 392.00, 329.63, 220.00, 261.63, 329.63, 261.63]
        step = 0.5
        idx_arr = (t / step).astype(np.int32) % len(notes)
        freqs = np.array(notes, dtype=np.float32)[idx_arr]
        local_t = t % step
        env_n = np.exp(-local_t * 4.5) * np.minimum(1.0, local_t * 45.0)
        arp = 0.036 * np.sin(2 * np.pi * freqs * t) * env_n
        warm_pad = 0.018 * np.sin(2 * np.pi * 130.81 * t) + 0.012 * np.sin(2 * np.pi * 196.0 * t)
        bed = arp + warm_pad
        cutoff = "2400"
    elif style == "upbeat_synth":
        notes = [220.0, 261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 261.63]
        step = 0.25
        idx_arr = (t / step).astype(np.int32) % len(notes)
        freqs = np.array(notes, dtype=np.float32)[idx_arr]
        env_n = np.exp(-((t % step) * 10.0))
        arp = 0.028 * np.sin(2 * np.pi * freqs * t) * env_n
        beat_env = np.exp(-((t % 0.5) * 20.0))
        kick = 0.052 * np.sin(2 * np.pi * (95.0 - 52.0 * (t % 0.5)) * t) * beat_env
        bed = arp + kick + 0.015 * np.sin(2 * np.pi * 110.0 * t)
        cutoff = "2800"
    else:
        # Warm minimal lo-fi pulse pad (gentle, keeps narration crystal clear)
        pad = (
            0.026 * np.sin(2 * np.pi * 110.0 * t)
            + 0.018 * np.sin(2 * np.pi * 164.81 * t + 0.3)
            + 0.014 * np.sin(2 * np.pi * 220.0 * t) * (0.65 + 0.35 * np.sin(2 * np.pi * 0.5 * t))
        )
        beat_env = np.exp(-((t % 0.5) * 18.0))
        kick = 0.045 * np.sin(2 * np.pi * (85.0 - 45.0 * (t % 0.5)) * t) * beat_env
        bed = pad + kick
        cutoff = "1800"

    # Subtle swoosh on scene transitions
    rng = np.random.default_rng(42)
    noise = rng.normal(0.0, 1.0, n).astype(np.float32)
    for st in scene_starts[1:]:
        idx = int(max(0.0, st - 0.12) * sr)
        length = int(0.28 * sr)
        if idx + length < n:
            env = np.sin(np.linspace(0, np.pi, length, dtype=np.float32)) ** 2
            bed[idx:idx + length] += noise[idx:idx + length] * env * 0.045

    bed_pcm = np.clip(bed * 32767.0, -32767, 32767).astype(np.int16)
    bed_wav = out_m4a.with_suffix(".bed.wav")
    with wave.open(str(bed_wav), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(bed_pcm.tobytes())

    subprocess.run(
        [
            "ffmpeg", "-y",
            "-i", str(voice_wav),
            "-i", str(bed_wav),
            "-filter_complex",
            f"[0:a]volume=1.08,apad=pad_dur=0.7[v];[1:a]lowpass=f={cutoff},volume=0.88[b];[v][b]amix=inputs=2:duration=shortest:dropout_transition=2,atrim=0:{duration:.3f},alimiter=limit=0.95[out]",
            "-map", "[out]", "-c:a", "aac", "-b:a", "192k", "-ar", "44100",
            str(out_m4a),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    bed_wav.unlink(missing_ok=True)


def _draw_background(draw: ImageDraw.ImageDraw, theme: str, pal: dict, global_t: float, progress: float) -> None:
    if theme == "light_blueprint":
        step = 60
        for x in range(0, W, step):
            col = (206, 202, 192) if x % 240 == 0 else pal["grid"]
            draw.line([(x, 0), (x, H)], fill=col, width=2 if x % 240 == 0 else 1)
        for y in range(0, H, step):
            col = (206, 202, 192) if y % 240 == 0 else pal["grid"]
            draw.line([(0, y), (W, y)], fill=col, width=2 if y % 240 == 0 else 1)
        # Subtle side ruler ticks
        for y in range(180, H - 180, 30):
            tw = 18 if y % 120 == 0 else 10
            draw.line([(20, y), (20 + tw, y)], fill=(140, 138, 132), width=2)
            draw.line([(W - 20 - tw, y), (W - 20, y)], fill=(140, 138, 132), width=2)
    else:
        # Soft pulsing ambient halos
        cx = int(W * 0.5 + math.sin(global_t * 0.6) * 140)
        cy = int(H * 0.36 + math.cos(global_t * 0.45) * 90)
        for r, alpha_c in ((520, (24, 22, 46)), (360, (34, 24, 38)), (220, (44, 26, 28))):
            draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=alpha_c)
        # Subtle tech dot matrix
        for x in range(54, W, 72):
            for y in range(120, H - 120, 72):
                draw.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(36, 40, 56))

    # Top progress bar
    bar_y = 74
    draw.rounded_rectangle((SAFE_SIDE, bar_y, W - SAFE_SIDE, bar_y + 8), radius=4, fill=(45, 50, 65) if theme == "dark_neon" else (210, 208, 200))
    fill_w = max(12, int((W - 2 * SAFE_SIDE) * max(0.0, min(1.0, progress))))
    draw.rounded_rectangle((SAFE_SIDE, bar_y, SAFE_SIDE + fill_w, bar_y + 8), radius=4, fill=pal["accent"] if theme == "dark_neon" else pal["accent2"])


def _draw_header(draw: ImageDraw.ImageDraw, scene: dict[str, Any], scene_idx: int, total_scenes: int, pal: dict, theme: str, f_mono: ImageFont.FreeTypeFont) -> None:
    eyebrow = str(scene.get("eyebrow") or f"STEP 0{scene_idx + 1}").upper()
    label = f"0{scene_idx + 1} / 0{total_scenes}  —  {eyebrow}"
    draw.text((SAFE_SIDE, 118), label, font=f_mono, fill=pal["muted"])
    # Right side step indicator squares (like BA5OoqWWEBE!)
    sq_size = 16
    gap = 12
    start_x = W - SAFE_SIDE - (total_scenes * sq_size + (total_scenes - 1) * gap)
    for i in range(total_scenes):
        x0 = start_x + i * (sq_size + gap)
        if i == scene_idx:
            col = pal["accent"]
        elif i < scene_idx:
            col = pal["lime"] if theme == "dark_neon" else pal["accent2"]
        else:
            col = (52, 58, 76) if theme == "dark_neon" else (200, 198, 192)
        draw.rounded_rectangle((x0, 122, x0 + sq_size, 122 + sq_size), radius=4, fill=col)


def _draw_dot_grid(draw: ImageDraw.ImageDraw, y_top: int, local_t: float, theme: str) -> None:
    """Signature 3-color geometric dot matrix inspired by viral 941K-view dark Shorts."""
    cols = 11
    rows = 4
    r = 24
    gap = 78
    total_w = (cols - 1) * gap
    sx = (W - total_w) // 2
    palette = (
        [(255, 92, 43), (99, 102, 241), (250, 204, 21)]
        if theme == "dark_neon"
        else [(255, 86, 38), (37, 99, 235), (20, 22, 28)]
    )
    for row in range(rows):
        for col in range(cols):
            delay = (col * 0.04) + (row * 0.05)
            p = _ease_out_back(min(1.0, max(0.0, (local_t - delay) / 0.45)))
            wave_y = math.sin(local_t * 3.8 + col * 0.55 + row * 0.4) * 5.0
            rr = max(2, int(r * p))
            cx = sx + col * gap
            cy = y_top + row * 74 + int(wave_y)
            c = palette[(col + row) % 3]
            draw.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=c)


def _draw_mascot(draw: ImageDraw.ImageDraw, cx: int, cy: int, amp: float, global_t: float, pal: dict, theme: str) -> None:
    """Clean animated minimalist creator badge that pulses with voice amplitude."""
    r = int(58 + amp * 12)
    bob = int(math.sin(global_t * 4.2) * 5)
    cy += bob
    # Glow ring synced to voice
    if amp > 0.12:
        rr = r + int(10 + amp * 18)
        draw.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), outline=pal["lime"] if theme == "dark_neon" else pal["accent2"], width=4)
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(24, 28, 38) if theme == "dark_neon" else (20, 22, 28), outline=pal["ink"] if theme == "dark_neon" else pal["accent"], width=4)
    # Eyes
    draw.ellipse((cx - 22, cy - 16, cx - 10, cy - 2), fill=(255, 255, 255))
    draw.ellipse((cx + 10, cy - 16, cx + 22, cy - 2), fill=(255, 255, 255))
    # Talking mouth synced to voice amplitude
    mh = int(6 + amp * 18)
    draw.rounded_rectangle((cx - 18, cy + 12, cx + 18, cy + 12 + mh), radius=8, fill=pal["lime"] if theme == "dark_neon" else pal["accent"])


def _draw_scene(draw: ImageDraw.ImageDraw, scene: dict[str, Any], local_t: float, scene_dur: float, pal: dict, theme: str, fonts: dict[str, ImageFont.FreeTypeFont]) -> None:
    stype = str(scene.get("type") or "hook")
    enter = _ease_out_cubic(min(1.0, local_t / 0.42))
    offset_y = int((1.0 - enter) * 70)

    if stype == "hook":
        _draw_dot_grid(draw, 320 + offset_y, local_t, theme)
        headline = str(scene.get("headline") or "FREE AI TOOL").upper()
        lines = _wrap_text(draw, headline, fonts["huge"], W - 2 * SAFE_SIDE)
        y = 700 + offset_y
        for i, ln in enumerate(lines[:3]):
            col = pal["accent"] if i == 0 else pal["ink"]
            lw = draw.textlength(ln, font=fonts["huge"])
            draw.text(((W - lw) / 2, y), ln, font=fonts["huge"], fill=col)
            y += 116
        sub = str(scene.get("sub") or "")
        if sub:
            for ln in _wrap_text(draw, sub, fonts["body"], W - 2 * SAFE_SIDE - 40)[:2]:
                lw = draw.textlength(ln, font=fonts["body"], fill=None) if False else draw.textlength(ln, font=fonts["body"])
                draw.text(((W - lw) / 2, y + 20), ln, font=fonts["body"], fill=pal["muted"])
                y += 58

    elif stype == "repo_card":
        cx0, cy0, cx1, cy1 = SAFE_SIDE, 290 + offset_y, W - SAFE_SIDE, 1140 + offset_y
        # Shadow
        draw.rounded_rectangle((cx0 + 12, cy0 + 16, cx1 + 12, cy1 + 16), radius=42, fill=(4, 5, 8) if theme == "dark_neon" else (20, 22, 28))
        draw.rounded_rectangle((cx0, cy0, cx1, cy1), radius=42, fill=pal["card"], outline=pal["card_border"], width=4)

        # Top art band inside card
        draw.rounded_rectangle((cx0 + 28, cy0 + 28, cx1 - 28, cy0 + 340), radius=28, fill=(28, 34, 48) if theme == "dark_neon" else (238, 240, 245))
        # Animated decorative code bars (cleanly below the 01 badge and star pill)
        for i in range(4):
            bw = int((260 + ((i * 113) % 440)) * _ease_out_cubic(min(1.0, (local_t - i * 0.06) / 0.5)))
            by = cy0 + 158 + i * 38
            bcol = pal["lime"] if i == 0 and theme == "dark_neon" else (pal["accent2"] if i == 1 else (78, 86, 112))
            draw.rounded_rectangle((cx0 + 58, by, cx0 + 58 + max(20, bw), by + 16), radius=8, fill=bcol)

        # Neon number badge (01)
        badge = str(scene.get("badge") or "01")
        draw.rounded_rectangle((cx0 + 52, cy0 + 52, cx0 + 160, cy0 + 124), radius=18, fill=pal["lime"])
        draw.text((cx0 + 106, cy0 + 88), badge, font=fonts["title"], fill=pal["lime_ink"], anchor="mm")

        # Vector 5-point star + count pill (never missing glyph!)
        stars_num = str(scene.get("stars") or "LIVE")
        sw = draw.textlength(stars_num, font=fonts["mono_md"])
        px0 = int(cx1 - sw - 126)
        px1 = cx1 - 52
        draw.rounded_rectangle((px0, cy0 + 52, px1, cy0 + 124), radius=36, fill=(14, 16, 22), outline=pal["lime"] if theme == "dark_neon" else pal["accent"], width=3)
        star_cx, star_cy = px0 + 34, cy0 + 88
        star_pts = []
        for k in range(10):
            ang = -math.pi / 2 + k * math.pi / 5
            rad = 15 if k % 2 == 0 else 6.5
            star_pts.append((star_cx + rad * math.cos(ang), star_cy + rad * math.sin(ang)))
        draw.polygon(star_pts, fill=pal["lime"] if theme == "dark_neon" else pal["accent"])
        draw.text((px0 + 58, cy0 + 88), stars_num, font=fonts["mono_md"], fill=pal["lime"] if theme == "dark_neon" else (255, 255, 255), anchor="lm")

        # Title + subtitle + repo slug
        title = str(scene.get("title") or "OPEN SOURCE").upper()
        y = cy0 + 390
        for ln in _wrap_text(draw, title, fonts["big"], (cx1 - cx0) - 96)[:2]:
            draw.text((cx0 + 52, y), ln, font=fonts["big"], fill=pal["ink"])
            y += 96
        sub = str(scene.get("sub") or "")
        for ln in _wrap_text(draw, sub, fonts["body"], (cx1 - cx0) - 96)[:3]:
            draw.text((cx0 + 52, y + 18), ln, font=fonts["body"], fill=pal["muted"])
            y += 58

        # Divider + full repo pill
        draw.line([(cx0 + 52, cy1 - 122), (cx1 - 52, cy1 - 122)], fill=pal["card_border"], width=2)
        repo_txt = str(scene.get("repo") or "github.com/open-source")
        f_repo = _font(FONT_MONO, 24)
        draw.text((cx0 + 52, cy1 - 86), repo_txt[:46], font=f_repo, fill=pal["accent"] if theme == "dark_neon" else pal["accent2"])

    elif stype == "steps":
        title = str(scene.get("title") or "3 SIMPLE STEPS").upper()
        draw.text((SAFE_SIDE, 290 + offset_y), title, font=fonts["big"], fill=pal["ink"])
        items = list(scene.get("items") or ["Step 1", "Step 2", "Step 3"])[:4]
        y = 450 + offset_y
        for i, item in enumerate(items):
            p = _ease_out_cubic(min(1.0, max(0.0, (local_t - i * 0.22) / 0.4)))
            ix = SAFE_SIDE + int((1.0 - p) * 90)
            draw.rounded_rectangle((ix, y, W - SAFE_SIDE, y + 170), radius=28, fill=pal["card"], outline=pal["accent"] if i == 0 else pal["card_border"], width=3)
            # Number badge
            num = f"0{i + 1}"
            draw.rounded_rectangle((ix + 28, y + 38, ix + 126, y + 132), radius=22, fill=pal["accent"] if i % 2 == 0 else (pal["lime"] if theme == "dark_neon" else pal["accent2"]))
            nw = draw.textlength(num, font=fonts["title"])
            draw.text((ix + 77 - nw / 2, y + 54), num, font=fonts["title"], fill=(255, 255, 255) if (i % 2 == 0 or theme == "light_blueprint") else pal["lime_ink"])
            lines = _wrap_text(draw, str(item), fonts["body_bold"], W - 2 * SAFE_SIDE - 180)
            ty = y + (56 if len(lines) == 1 else 36)
            for ln in lines[:2]:
                draw.text((ix + 156, ty), ln, font=fonts["body_bold"], fill=pal["ink"])
                ty += 52
            y += 208

    elif stype == "terminal":
        # macOS Terminal Card (inspired by 0uD_Wj2JPCw / Coding Simplified!)
        tx0, ty0, tx1, ty1 = SAFE_SIDE, 330 + offset_y, W - SAFE_SIDE, 1080 + offset_y
        draw.rounded_rectangle((tx0 + 10, ty0 + 14, tx1 + 10, ty1 + 14), radius=34, fill=(4, 5, 8) if theme == "dark_neon" else (30, 34, 44))
        draw.rounded_rectangle((tx0, ty0, tx1, ty1), radius=34, fill=pal["term_bg"], outline=pal["card_border"], width=3)
        # Window dots
        for i, dc in enumerate(((255, 95, 86), (255, 189, 46), (39, 201, 63))):
            draw.ellipse((tx0 + 36 + i * 36, ty0 + 34, tx0 + 58 + i * 36, ty0 + 56), fill=dc)
        draw.text((tx0 + 165, ty0 + 30), "terminal — bash", font=fonts["mono_sm"], fill=(140, 150, 172))
        draw.line([(tx0, ty0 + 84), (tx1, ty0 + 84)], fill=(45, 52, 70), width=2)

        cmd = "> " + str(scene.get("command") or "git clone repo && python run.py")
        chars = int(len(cmd) * min(1.0, local_t / max(0.8, scene_dur * 0.35)))
        shown_cmd = cmd[:chars] + ("▌" if int(local_t * 3) % 2 == 0 else "")
        y = ty0 + 128
        for ln in _wrap_text(draw, shown_cmd, fonts["mono_md"], (tx1 - tx0) - 88)[:2]:
            draw.text((tx0 + 44, y), ln, font=fonts["mono_md"], fill=(212, 255, 0))
            y += 58

        lines = list(scene.get("lines") or ["Building...", "Rendering 1080x1920...", "Ready!"])
        y += 32
        for i, ln in enumerate(lines[:4]):
            if local_t > 0.7 + i * 0.45:
                draw.line([(tx0 + 44, y + 16), (tx0 + 53, y + 25), (tx0 + 68, y + 8)], fill=(39, 201, 63), width=5)
                draw.text((tx0 + 84, y), str(ln)[:34], font=fonts["mono_sm"], fill=pal["term_ink"])
                y += 58

        # Boxed highlight badge below terminal
        hi = str(scene.get("highlight") or "100% FREE").upper()
        if local_t > 0.4:
            hw = draw.textlength(hi, font=fonts["title"])
            bx0 = int((W - hw) / 2 - 42)
            draw.rounded_rectangle((bx0, ty1 - 150, bx0 + hw + 84, ty1 - 54), radius=20, fill=pal["accent"])
            draw.text((bx0 + 42, ty1 - 134), hi, font=fonts["title"], fill=(255, 255, 255))

    elif stype == "graph":
        label = str(scene.get("label") or "GROWTH").upper()
        metric = str(scene.get("metric") or "100%")
        draw.text((SAFE_SIDE, 285 + offset_y), label, font=fonts["mono_md"], fill=pal["muted"])
        # Big counting number
        draw.text((SAFE_SIDE, 340 + offset_y), metric, font=fonts["huge"], fill=pal["lime"] if theme == "dark_neon" else pal["accent2"])

        gx0, gy0, gx1, gy1 = SAFE_SIDE, 540 + offset_y, W - SAFE_SIDE, 1080 + offset_y
        draw.rounded_rectangle((gx0, gy0, gx1, gy1), radius=34, fill=pal["card"], outline=pal["card_border"], width=3)
        # Grid lines inside chart
        for k in range(1, 4):
            gy = gy0 + int((gy1 - gy0) * (k / 4))
            draw.line([(gx0 + 36, gy), (gx1 - 36, gy)], fill=pal["grid"], width=2)

        vals = [float(v) for v in (scene.get("values") or [10, 22, 35, 58, 82, 100])]
        vmax = max(vals) or 1.0
        pts = []
        pad_x, pad_y = 66, 72
        for i, v in enumerate(vals):
            px = gx0 + pad_x + int((gx1 - gx0 - 2 * pad_x) * (i / max(1, len(vals) - 1)))
            py = gy1 - pad_y - int((gy1 - gy0 - 2 * pad_y) * (v / vmax))
            pts.append((px, py))

        draw_p = _ease_out_cubic(min(1.0, local_t / max(0.8, scene_dur * 0.55)))
        seg_count = max(1, int(math.ceil((len(pts) - 1) * draw_p)))
        active_pts = pts[:seg_count + 1]
        if len(active_pts) >= 2:
            draw.line(active_pts, fill=pal["lime"] if theme == "dark_neon" else pal["accent2"], width=12, joint="curve")
        for px, py in active_pts:
            draw.ellipse((px - 14, py - 14, px + 14, py + 14), fill=pal["accent"], outline=pal["card"], width=4)

        sub = str(scene.get("sub") or "")
        if sub:
            draw.text((SAFE_SIDE, 1110 + offset_y), sub, font=fonts["body"], fill=pal["muted"])

    else:  # cta
        _draw_dot_grid(draw, 330 + offset_y, local_t, theme)
        hl = str(scene.get("headline") or "TRY IT FREE").upper()
        y = 710 + offset_y
        for i, ln in enumerate(_wrap_text(draw, hl, fonts["huge"], W - 2 * SAFE_SIDE)[:2]):
            lw = draw.textlength(ln, font=fonts["huge"])
            draw.text(((W - lw) / 2, y), ln, font=fonts["huge"], fill=pal["lime"] if (i == 0 and theme == "dark_neon") else pal["accent"])
            y += 118
        sub = str(scene.get("sub") or "Link in description")
        sw = draw.textlength(sub, font=fonts["title"])
        bx0 = int((W - sw) / 2 - 44)
        draw.rounded_rectangle((bx0, y + 34, bx0 + sw + 88, y + 122), radius=44, fill=pal["card"], outline=pal["accent"], width=4)
        draw.text((bx0 + 44, y + 50), sub, font=fonts["title"], fill=pal["ink"])
        handle = str(scene.get("handle") or "@AutoShortsAI")
        hw = draw.textlength(handle, font=fonts["mono_md"])
        draw.text(((W - hw) / 2, y + 168), handle, font=fonts["mono_md"], fill=pal["muted"])


def _draw_captions(draw: ImageDraw.ImageDraw, timed_words: list[dict[str, Any]], global_t: float, pal: dict, theme: str, f_cap: ImageFont.FreeTypeFont) -> None:
    if not timed_words:
        return
    # Group into crisp 3-word windows inside Shorts safe area (y=1240..1440)
    win = 3
    active_idx = 0
    for i, w in enumerate(timed_words):
        if w["start"] <= global_t <= w["end"]:
            active_idx = i
            break
        if w["start"] <= global_t:
            active_idx = i
    start = (active_idx // win) * win
    chunk = timed_words[start:start + win]
    if not chunk:
        return

    max_cap_w = W - SAFE_SIDE - 265
    gap = 24
    cap_size = 56
    f_use = f_cap
    while cap_size >= 34:
        widths = [draw.textlength(c["word"].upper(), font=f_use) for c in chunk]
        total_w = sum(widths) + gap * (len(chunk) - 1)
        if total_w <= max_cap_w:
            break
        cap_size -= 4
        gap = max(14, gap - 2)
        f_use = _font(FONT_BLACK, cap_size)
    x = SAFE_SIDE + max(0, (max_cap_w - total_w) / 2)
    y = 1286 + (56 - cap_size) // 2

    for i, c in enumerate(chunk):
        is_cur = (start + i == active_idx)
        word = _clean_overlay_text(c["word"]).upper()
        if not word:
            continue
        ww = widths[i]
        if is_cur:
            draw.rounded_rectangle((x - 14, y - 8, x + ww + 14, y + cap_size + 18), radius=16, fill=pal["cap_bg"])
            fg = pal["cap_hi"] if theme == "light_blueprint" else (255, 255, 255)
        else:
            fg = pal["ink"]
        draw.text((x, y), word, font=f_use, fill=fg)
        x += ww + gap


def render_video(
    job: dict[str, Any],
    voice_wav: Path,
    timed_words: list[dict[str, Any]],
    duration: float,
    out_mp4: Path,
    poster_jpg: Path,
    sheet_jpg: Path,
) -> dict[str, Any]:
    """Render full 1080x1920 30fps MP4 with procedural BGM + contact sheet + poster."""
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    poster_jpg.parent.mkdir(parents=True, exist_ok=True)
    sheet_jpg.parent.mkdir(parents=True, exist_ok=True)

    theme = str(job.get("theme") or "dark_neon")
    pal = _palette(theme)
    scenes = list(job.get("scenes") or [{"type": "hook", "headline": job.get("title", "AI TOOL")}])
    n_scenes = len(scenes)
    scene_dur = duration / n_scenes
    scene_starts = [i * scene_dur for i in range(n_scenes)]

    total_frames = max(30, int(math.ceil(duration * FPS)))
    env = _compute_voice_envelope(voice_wav, total_frames)

    mixed_m4a = out_mp4.with_suffix(".mixed.m4a")
    _generate_bg_audio(
        voice_wav, mixed_m4a, duration, scene_starts,
        music_style=str(job.get("music_style") or "lofi_pulse"),
        music_url=str(job.get("music_url") or ""),
    )

    fonts = {
        "huge": _font(FONT_BLACK, 96),
        "big": _font(FONT_BLACK, 74),
        "title": _font(FONT_BLACK, 52),
        "body": _font(FONT_BOLD, 40),
        "body_bold": _font(FONT_BLACK, 42),
        "cap": _font(FONT_BLACK, 56),
        "mono_md": _font(FONT_MONO, 36),
        "mono_sm": _font(FONT_MONO, 28),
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
    poster_idx = min(total_frames - 1, int(total_frames * 0.22))
    snaps: list[Image.Image] = []

    try:
        assert proc.stdin is not None
        for fidx in range(total_frames):
            gt = fidx / FPS
            sidx = min(n_scenes - 1, int(gt / scene_dur))
            lt = gt - scene_starts[sidx]
            img = Image.new("RGB", (W, H), pal["bg"])
            draw = ImageDraw.Draw(img)

            _draw_background(draw, theme, pal, gt, fidx / max(1, total_frames - 1))
            _draw_header(draw, scenes[sidx], sidx, n_scenes, pal, theme, fonts["mono_sm"])
            _draw_scene(draw, scenes[sidx], lt, scene_dur, pal, theme, fonts)
            _draw_captions(draw, timed_words, gt, pal, theme, fonts["cap"])
            _draw_mascot(draw, W - 138, 1348, float(env[fidx]), gt, pal, theme)

            if fidx == poster_idx:
                img.save(poster_jpg, "JPEG", quality=90)
            if fidx in snap_indices and len(snaps) < 6:
                thumb = img.resize((360, 640), Image.Resampling.LANCZOS)
                td = ImageDraw.Draw(thumb)
                # Red Shorts/Reels safe-area guide
                td.rectangle((int(SAFE_SIDE / 3), int(SAFE_TOP / 3), int((W - SAFE_SIDE) / 3), int(SAFE_BOTTOM / 3)), outline=(255, 60, 60), width=2)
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
            raise RuntimeError(f"FFmpeg encode failed (rc={rc}): {stderr[-400:]}")
    finally:
        mixed_m4a.unlink(missing_ok=True)

    if snaps:
        cols, rows = 3, 2
        sheet = Image.new("RGB", (cols * 360, rows * 640), (12, 12, 16))
        for i, im in enumerate(snaps[:6]):
            sheet.paste(im, ((i % cols) * 360, (i // cols) * 640))
        sheet.save(sheet_jpg, "JPEG", quality=88)

    return {
        "video_path": str(out_mp4),
        "poster_path": str(poster_jpg),
        "sheet_path": str(sheet_jpg),
        "frames": total_frames,
        "duration": round(duration, 2),
        "resolution": f"{W}x{H}",
        "fps": FPS,
        "size_mb": round(out_mp4.stat().st_size / (1024 * 1024), 2),
    }
