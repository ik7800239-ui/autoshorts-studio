#!/usr/bin/env python3
"""Unified 4-Agent External Cloud Worker entrypoint (Cloud Run Jobs, GitHub Actions, Railway, VPS)."""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from agents import research_agent, script_qa_agent, upload_agent, video_builder_agent  # noqa: E402


def main() -> int:
    ap = argparse.ArgumentParser(description="AutoShorts Studio v3 Universal Cloud Worker")
    ap.add_argument("--lang", default=os.environ.get("JOB_LANG", "hi"))
    ap.add_argument("--theme", default=os.environ.get("JOB_THEME", "auto"))
    ap.add_argument("--video-mode", default=os.environ.get("JOB_VIDEO_MODE", "motion_cards"))
    ap.add_argument("--mood", default=os.environ.get("JOB_MOOD", "cinematic_dark"))
    ap.add_argument("--topic", default=os.environ.get("JOB_TOPIC", ""))
    ap.add_argument("--music-style", default=os.environ.get("JOB_MUSIC_STYLE", "lofi_pulse"))
    ap.add_argument("--music-url", default=os.environ.get("JOB_MUSIC_URL", ""))
    ap.add_argument("--voice-name", default=os.environ.get("JOB_VOICE_NAME", ""))
    ap.add_argument("--design-preset", default=os.environ.get("JOB_DESIGN_PRESET", ""))
    ap.add_argument("--brand-handle", default=os.environ.get("JOB_BRAND_HANDLE", "@AutoShortsAI"))
    ap.add_argument("--extra-hashtags", default=os.environ.get("JOB_EXTRA_HASHTAGS", ""))
    ap.add_argument("--clean-voice", default=os.environ.get("JOB_CLEAN_VOICE", "true"))
    ap.add_argument("--ai-disclosure", action="store_true", default=os.environ.get("JOB_AI_DISCLOSURE", "") == "true")
    ap.add_argument("--platforms", default=os.environ.get("JOB_PLATFORMS", "youtube"))
    ap.add_argument("--upload-mode", default=os.environ.get("JOB_UPLOAD_MODE", "preview_approve"))
    ap.add_argument("--privacy", default=os.environ.get("YOUTUBE_PRIVACY", "public"))
    ap.add_argument("--dry-run", action="store_true", default=os.environ.get("JOB_DRY_RUN", "") == "true")
    ap.add_argument("--job-uid", default=os.environ.get("JOB_UID", ""))
    ap.add_argument("--no-drive", action="store_true")
    ap.add_argument("--export-web-demo", action="store_true")
    args = ap.parse_args()

    out_job = ROOT / "out" / "jobs" / "today.json"
    print(f"[1/4] Research Agent (mode={args.video_mode}, lang={args.lang}, topic={args.topic or 'auto'})", flush=True)
    job = research_agent.run(
        lang=args.lang,
        theme=args.theme,
        video_mode=args.video_mode,
        mood=args.mood,
        music_style=args.music_style,
        voice_name=args.voice_name,
        topic_override=args.topic,
        brand_handle=args.brand_handle,
        design_preset=args.design_preset,
        out_path=out_job,
        push_drive=not args.no_drive,
    )

    print(f"[2/4] Script, SEO & QA Agent ({job['job_id']}, resolved_mode={job['video_mode']})", flush=True)
    if args.music_style and args.music_style != "lofi_pulse":
        job["music_style"] = args.music_style
    job["music_url"] = args.music_url
    if args.voice_name:
        job["voice_name"] = args.voice_name
    if args.design_preset:
        job["design_preset"] = args.design_preset
    job["extra_hashtags"] = args.extra_hashtags
    job["clean_voice"] = str(args.clean_voice).lower() != "false"
    job["ai_disclosure"] = bool(args.ai_disclosure)
    if args.job_uid:
        job["job_uid"] = args.job_uid
    out_job.write_text(json.dumps(job, indent=2, ensure_ascii=False), encoding="utf-8")
    qa = script_qa_agent.run_qa(out_job)
    print(f"      QA passed={qa.get('qa_passed')} hook_score={qa.get('hook_score')}", flush=True)

    print(f"[3/4] Universal Video Builder Agent (mode={job.get('video_mode', args.video_mode)})", flush=True)
    built = video_builder_agent.build(
        out_job,
        out_dir=ROOT / "out" / "ready",
        push_drive=not args.no_drive,
        export_web_demo=args.export_web_demo,
    )
    print(f"      MP4 ready: {built['video_path']} ({built['render']['size_mb']} MB, {built['render']['duration']}s)", flush=True)

    print(f"[4/4] Multi-Platform Upload Agent (platforms={args.platforms}, mode={args.upload_mode})", flush=True)
    sys.argv = [
        "upload_agent.py",
        "--meta", built["meta_path"],
        "--platforms", args.platforms,
        "--upload-mode", args.upload_mode,
        "--privacy", args.privacy,
    ] + (["--job-uid", args.job_uid] if args.job_uid else []) + (["--dry-run"] if args.dry_run else [])
    rc = upload_agent.main()
    print(json.dumps({"ok": rc == 0, "job_id": built["job_id"], "video_mode": args.video_mode, "video_path": built["video_path"]}), flush=True)
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
