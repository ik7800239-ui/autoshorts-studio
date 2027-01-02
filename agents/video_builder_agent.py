#!/usr/bin/env python3
"""Agent 2 — Video Builder Agent: Voice (Gemini 3.8 TTS) + Timings + Visuals -> 1080x1920 MP4."""
from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from agents import drive_sync, voice_engine  # noqa: E402
from renderer import skills_bridge, universal_engine  # noqa: E402


def build(
    job_path: Path,
    *,
    out_dir: Path | None = None,
    prefer_edge: bool = False,
    push_drive: bool = True,
    export_web_demo: bool = False,
    reuse_voice: bool = False,
) -> dict[str, Any]:
    job = json.loads(job_path.read_text(encoding="utf-8"))
    job_id = job["job_id"]
    ready_dir = out_dir or (ROOT / "out" / "ready")
    work_dir = ready_dir / job_id
    work_dir.mkdir(parents=True, exist_ok=True)

    voice_wav = work_dir / "voice.wav"
    if reuse_voice and voice_wav.is_file() and voice_wav.stat().st_size > 10000:
        dur = voice_engine._probe_duration(voice_wav)
        voice_meta = {
            "engine": "gemini-3.8-flash-tts",
            "voice": voice_engine.VOICE_PRESETS.get(job.get("lang", "hi"), voice_engine.VOICE_PRESETS["en"])["gemini"],
            "duration": round(dur, 3),
            "path": str(voice_wav),
            "emotional": True,
            "reused": True,
        }
    else:
        voice_meta = voice_engine.synthesize_voice(
            job["voice_script"],
            job.get("lang", "hi"),
            voice_wav,
            voice_name=str(job.get("voice_name") or "").strip() or None,
            video_mode=str(job.get("video_mode") or "motion_cards"),
            mood=str(job.get("mood") or "cinematic_dark"),
            clean_voice=bool(job.get("clean_voice", True)),
            prefer_edge=prefer_edge,
        )
    duration = float(voice_meta["duration"]) + 0.6
    timed_words = voice_engine.try_whisper_align(voice_wav, job["voice_script"], float(voice_meta["duration"]))

    out_mp4 = ready_dir / f"{job_id}.mp4"
    poster_jpg = ready_dir / f"{job_id}.jpg"
    sheet_jpg = ready_dir / f"{job_id}_sheet.jpg"

    skills_dir = skills_bridge.skills_root()
    render_meta = universal_engine.render_universal(
        job, voice_wav, timed_words, duration, out_mp4, poster_jpg, sheet_jpg, work_dir
    )
    render_meta["claude_skills_detected"] = bool(skills_dir)
    render_meta["skills_repos_detected"] = skills_bridge.detected_skill_packs()

    job["voice"] = voice_meta
    job["render"] = render_meta
    job["video_path"] = str(out_mp4)
    job["poster_path"] = str(poster_jpg)
    job["sheet_path"] = str(sheet_jpg)
    job["words_count"] = len(timed_words)

    if export_web_demo:
        media_dir = ROOT / "web" / "media"
        media_dir.mkdir(parents=True, exist_ok=True)
        # Keep permanent unique archive copy per job_id so old videos never disappear!
        arch_mp4 = media_dir / f"{job_id}.mp4"
        arch_jpg = media_dir / f"{job_id}.jpg"
        shutil.copy2(out_mp4, arch_mp4)
        shutil.copy2(poster_jpg, arch_jpg)
        # Also keep latest_* aliases fresh for backward compatibility
        shutil.copy2(out_mp4, media_dir / "latest_short.mp4")
        shutil.copy2(poster_jpg, media_dir / "latest_poster.jpg")
        shutil.copy2(sheet_jpg, media_dir / "latest_sheet.jpg")
        shutil.copy2(voice_wav, media_dir / "latest_voice.wav")
        # 1-Year Git Bloat Guard: keep only newest 12 per-job archive MP4/JPG pairs in web/media/
        keep_n = 12
        mp4s = sorted(
            [p for p in media_dir.glob("*.mp4") if p.name != "latest_short.mp4"],
            key=lambda p: p.stat().st_mtime,
            reverse=True,
        )
        for stale in mp4s[keep_n:]:
            stale.unlink(missing_ok=True)
            stale.with_suffix(".jpg").unlink(missing_ok=True)
        job["video_web_path"] = f"media/{job_id}.mp4"
        job["poster_web_path"] = f"media/{job_id}.jpg"
        job["audio_web_path"] = "media/latest_voice.wav"
        job["sheet_web_path"] = "media/latest_sheet.jpg"

    if push_drive:
        try:
            job["drive_video"] = drive_sync.upload_file(out_mp4, "ready", mime_type="video/mp4")
            job["drive_poster"] = drive_sync.upload_file(poster_jpg, "ready", mime_type="image/jpeg")
        except Exception as e:
            job["drive_video"] = {"ok": False, "error": str(e)[:180]}

    meta_out = ready_dir / f"{job_id}.meta.json"
    meta_out.write_text(json.dumps(job, indent=2, ensure_ascii=False), encoding="utf-8")
    job["meta_path"] = str(meta_out)
    return job


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--job", required=True)
    ap.add_argument("--out-dir", default="")
    ap.add_argument("--edge-only", action="store_true")
    ap.add_argument("--no-drive", action="store_true")
    ap.add_argument("--export-web-demo", action="store_true")
    ap.add_argument("--reuse-voice", action="store_true")
    args = ap.parse_args()

    res = build(
        Path(args.job),
        out_dir=Path(args.out_dir) if args.out_dir else None,
        prefer_edge=args.edge_only,
        push_drive=not args.no_drive,
        export_web_demo=args.export_web_demo,
        reuse_voice=args.reuse_voice,
    )
    print(json.dumps({
        "ok": True,
        "job_id": res["job_id"],
        "voice_engine": res["voice"]["engine"],
        "duration": res["render"]["duration"],
        "size_mb": res["render"]["size_mb"],
        "meta_path": res["meta_path"],
        "video_path": res["video_path"],
    }, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
