#!/usr/bin/env python3
"""Agent 3 — Upload Agent: Uploads ready MP4 to YouTube Data API v3 + Drive archive + state update."""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from agents import drive_sync  # noqa: E402

STATE_JSON = ROOT / "web" / "data" / "pipeline_state.json"


def youtube_configured() -> bool:
    return bool(
        os.environ.get("GOOGLE_CLIENT_ID")
        and os.environ.get("GOOGLE_CLIENT_SECRET")
        and os.environ.get("GOOGLE_REFRESH_TOKEN")
    )


def upload_to_youtube(mp4_path: Path, meta: dict[str, Any], privacy: str = "public") -> dict[str, Any]:
    if not youtube_configured():
        return {
            "ok": False,
            "skipped": True,
            "reason": "Missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REFRESH_TOKEN secrets.",
        }

    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

    creds = Credentials(
        token=None,
        refresh_token=os.environ["GOOGLE_REFRESH_TOKEN"],
        token_uri="https://oauth2.googleapis.com/token",
        client_id=os.environ["GOOGLE_CLIENT_ID"],
        client_secret=os.environ["GOOGLE_CLIENT_SECRET"],
        scopes=["https://www.googleapis.com/auth/youtube.upload"],
    )
    creds.refresh(Request())
    yt = build("youtube", "v3", credentials=creds, cache_discovery=False)

    title = str(meta.get("title") or "AI GitHub Short #shorts")[:95]
    if "#shorts" not in title.lower():
        title = (title[:87] + " #shorts").strip()

    body = {
        "snippet": {
            "title": title,
            "description": str(meta.get("description") or "")[:4500],
            "tags": list(meta.get("tags") or ["ai", "github", "shorts"])[:15],
            "categoryId": "28",  # Science & Technology
            "defaultLanguage": "hi" if meta.get("lang") == "hi" else "en",
        },
        "status": {
            "privacyStatus": privacy,
            "selfDeclaredMadeForKids": False,
        },
    }
    media = MediaFileUpload(str(mp4_path), chunksize=-1, resumable=True, mimetype="video/mp4")
    req = yt.videos().insert(part="snippet,status", body=body, media_body=media)
    resp = req.execute()
    vid = resp.get("id", "")
    return {
        "ok": True,
        "video_id": vid,
        "url": f"https://youtube.com/shorts/{vid}" if vid else "",
        "privacy": resp.get("status", {}).get("privacyStatus", privacy),
    }


def update_dashboard_state(entry: dict[str, Any]) -> None:
    STATE_JSON.parent.mkdir(parents=True, exist_ok=True)
    if STATE_JSON.is_file():
        try:
            state = json.loads(STATE_JSON.read_text(encoding="utf-8"))
        except Exception:
            state = {}
    else:
        state = {}

    videos = list(state.get("videos") or [])
    videos = [v for v in videos if v.get("job_id") != entry.get("job_id")]
    videos.insert(0, entry)

    state.update({
        "updated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "pipeline_status": "READY" if entry.get("youtube", {}).get("skipped") else "PUBLISHED",
        "videos": videos[:30],
    })
    STATE_JSON.write_text(json.dumps(state, indent=2, ensure_ascii=False), encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--meta", required=True)
    ap.add_argument("--privacy", default=os.environ.get("YOUTUBE_PRIVACY", "public"))
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    meta_path = Path(args.meta)
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    mp4_path = Path(meta.get("video_path") or "")
    if not mp4_path.is_file():
        print(json.dumps({"ok": False, "error": f"MP4 not found: {mp4_path}"}))
        return 1

    if args.dry_run:
        yt_res = {"ok": False, "skipped": True, "reason": "dry_run enabled"}
    else:
        yt_res = upload_to_youtube(mp4_path, meta, privacy=args.privacy)

    drive_up = meta.get("drive_video") or {}
    if yt_res.get("ok") and drive_up.get("id"):
        drive_sync.move_file(drive_up["id"], "uploaded")

    entry = {
        "job_id": meta["job_id"],
        "title": meta["title"],
        "lang": meta["lang"],
        "theme": meta["theme"],
        "repo": meta.get("candidate", {}).get("full_name", ""),
        "stars": meta.get("candidate", {}).get("stars", 0),
        "url": meta.get("candidate", {}).get("url", ""),
        "emotion_mood": meta.get("emotion_mood", "Energetic"),
        "voice_engine": meta.get("voice", {}).get("engine", "gemini-3.8-flash-tts"),
        "duration": meta.get("voice", {}).get("duration", 0),
        "voice_script": meta.get("voice_script", ""),
        "created_at": meta.get("created_at", ""),
        "video_web_path": meta.get("video_web_path", ""),
        "poster_web_path": meta.get("poster_web_path", ""),
        "audio_web_path": meta.get("audio_web_path", ""),
        "youtube": yt_res,
        "drive_url": drive_up.get("url", ""),
    }
    update_dashboard_state(entry)
    print(json.dumps({"ok": True, "youtube": yt_res, "state": str(STATE_JSON)}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
