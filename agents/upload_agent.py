#!/usr/bin/env python3
"""Agent 4 — Multi-Platform Upload Agent (YouTube, Instagram, Facebook, TikTok via official OAuth APIs).

Supports all 3 upload modes:
  - preview_approve: skip auto-publish, mark awaiting_approval so user approves in Chat Box
  - auto_upload:     publish immediately to selected platforms
  - scheduled_auto:  mark scheduled_publish until publish_at_ist is reached
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from agents import drive_sync, r2_storage  # noqa: E402

STATE_JSON = ROOT / "web" / "data" / "pipeline_state.json"


def youtube_configured(access_token: str = "") -> bool:
    return bool(
        access_token
        or (
            os.environ.get("GOOGLE_CLIENT_ID")
            and os.environ.get("GOOGLE_CLIENT_SECRET")
            and os.environ.get("GOOGLE_REFRESH_TOKEN")
        )
    )


def _fetch_user_worker_token(job_uid: str, platform: str = "youtube") -> str:
    """Exchange opaque job_uid for a short-lived user access token stored in Vercel Vault."""
    uid = str(job_uid or "").strip()
    api_base = os.environ.get("VERCEL_API_BASE", "").strip().rstrip("/")
    cron_secret = os.environ.get("VERCEL_CRON_SECRET", "").strip()
    if not (uid and api_base and cron_secret):
        return ""
    try:
        url = (
            f"{api_base}/api/oauth?action=worker_token"
            f"&uid={urllib.parse.quote(uid)}&platform={urllib.parse.quote(platform)}"
        )
        req = urllib.request.Request(url, headers={"Authorization": f"Bearer {cron_secret}"})
        with urllib.request.urlopen(req, timeout=15) as r:
            data = json.loads(r.read().decode("utf-8", errors="ignore"))
        return str(data.get("access_token") or "") if data.get("ok") else ""
    except Exception:
        return ""


def upload_to_youtube(
    mp4_path: Path,
    meta: dict[str, Any],
    privacy: str = "public",
    access_token: str = "",
) -> dict[str, Any]:
    if not youtube_configured(access_token):
        return {"ok": False, "skipped": True, "reason": "Missing YouTube OAuth token or GOOGLE_REFRESH_TOKEN."}

    from google.auth.transport.requests import Request
    from google.oauth2.credentials import Credentials
    from googleapiclient.discovery import build
    from googleapiclient.http import MediaFileUpload

    try:
        if access_token:
            creds = Credentials(token=access_token)
        else:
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

        title = str(meta.get("title") or "AI Short #shorts")[:95]
        if "#shorts" not in title.lower():
            title = (title[:87] + " #shorts").strip()
        extra_tags = str(meta.get("extra_hashtags") or "").strip()
        desc = str(meta.get("description") or "")
        if extra_tags and extra_tags not in desc:
            desc = f"{desc}\n\n{extra_tags}".strip()
        if meta.get("ai_disclosure"):
            desc = f"{desc}\n\n#MadeWithAI #AIGenerated".strip()
        status_obj: dict[str, Any] = {"privacyStatus": privacy, "selfDeclaredMadeForKids": False}
        if meta.get("ai_disclosure"):
            status_obj["containsSyntheticMedia"] = True
        body = {
            "snippet": {
                "title": title,
                "description": desc[:4500],
                "tags": list(meta.get("tags") or ["ai", "trending", "shorts"])[:15],
                "categoryId": "28",
                "defaultLanguage": "hi" if meta.get("lang") == "hi" else "en",
            },
            "status": status_obj,
        }
        media = MediaFileUpload(str(mp4_path), chunksize=-1, resumable=True, mimetype="video/mp4")
        resp = yt.videos().insert(part="snippet,status", body=body, media_body=media).execute()
        vid = resp.get("id", "")
        return {
            "ok": True,
            "video_id": vid,
            "url": f"https://youtube.com/shorts/{vid}" if vid else "",
            "privacy": resp.get("status", {}).get("privacyStatus", privacy),
        }
    except Exception as e:
        err_str = str(e)
        if "youtubeSignupRequired" in err_str:
            return {
                "ok": False,
                "error_code": "youtubeSignupRequired",
                "reason": "Connected Google account does not have a YouTube channel yet — open youtube.com/create_channel once and reconnect.",
            }
        return {"ok": False, "reason": f"YouTube upload error: {err_str[:240]}"}


def upload_to_instagram(public_mp4_url: str, caption: str) -> dict[str, Any]:
    ig_id = os.environ.get("IG_BUSINESS_ACCOUNT_ID", "").strip()
    tok = os.environ.get("META_LONG_LIVED_TOKEN", "").strip()
    if not (ig_id and tok and public_mp4_url):
        return {"ok": False, "skipped": True, "reason": "Requires IG_BUSINESS_ACCOUNT_ID, META_LONG_LIVED_TOKEN, and public MP4 URL (R2)."}
    try:
        import time
        data = urllib.parse.urlencode({"media_type": "REELS", "video_url": public_mp4_url, "caption": caption[:2100], "access_token": tok}).encode()
        req = urllib.request.Request(f"https://graph.facebook.com/v20.0/{ig_id}/media", data=data, method="POST")
        creation_id = json.loads(urllib.request.urlopen(req, timeout=30).read()).get("id")
        if not creation_id:
            return {"ok": False, "error": "IG container creation returned no id."}
        # FIX: Poll Meta Graph container status until FINISHED (otherwise media_publish fails while video processes!)
        ready = False
        last_status = ""
        for _ in range(18):
            time.sleep(5)
            st_url = f"https://graph.facebook.com/v20.0/{creation_id}?fields=status_code,status&access_token={urllib.parse.quote(tok)}"
            st_res = json.loads(urllib.request.urlopen(st_url, timeout=20).read())
            last_status = str(st_res.get("status_code") or "").upper()
            if last_status == "FINISHED":
                ready = True
                break
            if last_status in ("ERROR", "EXPIRED"):
                return {"ok": False, "error": f"IG container failed ({last_status}): {st_res.get('status', '')}"}
        if not ready:
            return {"ok": False, "error": f"IG container timed out (last status={last_status or 'UNKNOWN'})."}
        pub_data = urllib.parse.urlencode({"creation_id": creation_id, "access_token": tok}).encode()
        pub_req = urllib.request.Request(f"https://graph.facebook.com/v20.0/{ig_id}/media_publish", data=pub_data, method="POST")
        pub_res = json.loads(urllib.request.urlopen(pub_req, timeout=30).read())
        return {"ok": True, "media_id": pub_res.get("id", ""), "container_status": last_status}
    except Exception as exc:
        return {"ok": False, "error": str(exc)[:240]}


def upload_to_facebook(public_mp4_url: str, caption: str) -> dict[str, Any]:
    page_id = os.environ.get("FB_PAGE_ID", "").strip()
    tok = os.environ.get("META_LONG_LIVED_TOKEN", "").strip()
    if not (page_id and tok and public_mp4_url):
        return {"ok": False, "skipped": True, "reason": "Requires FB_PAGE_ID, META_LONG_LIVED_TOKEN, and public MP4 URL (R2)."}
    try:
        data = urllib.parse.urlencode({"file_url": public_mp4_url, "description": caption[:2000], "access_token": tok}).encode()
        req = urllib.request.Request(f"https://graph.facebook.com/v20.0/{page_id}/videos", data=data, method="POST")
        res = json.loads(urllib.request.urlopen(req, timeout=30).read())
        return {"ok": True, "video_id": res.get("id", "")}
    except Exception as exc:
        return {"ok": False, "error": str(exc)[:240]}


def upload_to_tiktok(public_mp4_url: str, caption: str) -> dict[str, Any]:
    tok = os.environ.get("TIKTOK_ACCESS_TOKEN", "").strip()
    if not (tok and public_mp4_url):
        return {"ok": False, "skipped": True, "reason": "Requires TIKTOK_ACCESS_TOKEN (App Review) and public MP4 URL."}
    try:
        payload = json.dumps({
            "post_info": {"title": caption[:140], "privacy_level": "PUBLIC_TO_EVERYONE"},
            "source_info": {"source": "PULL_FROM_URL", "video_url": public_mp4_url},
        }).encode()
        req = urllib.request.Request(
            "https://open.tiktokapis.com/v2/post/publish/video/init/",
            data=payload,
            headers={"Authorization": f"Bearer {tok}", "Content-Type": "application/json; charset=UTF-8"},
            method="POST",
        )
        res = json.loads(urllib.request.urlopen(req, timeout=30).read())
        return {"ok": True, "publish_id": res.get("data", {}).get("publish_id", "")}
    except Exception as exc:
        return {"ok": False, "error": str(exc)[:240]}


def update_dashboard_state(entry: dict[str, Any]) -> None:
    STATE_JSON.parent.mkdir(parents=True, exist_ok=True)
    state = json.loads(STATE_JSON.read_text(encoding="utf-8")) if STATE_JSON.is_file() else {}
    videos = [v for v in (state.get("videos") or []) if v.get("job_id") != entry.get("job_id")]
    videos.insert(0, entry)
    state.update({
        "updated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "pipeline_status": entry.get("status", "READY").upper(),
        "videos": videos[:30],
    })
    STATE_JSON.write_text(json.dumps(state, indent=2, ensure_ascii=False), encoding="utf-8")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--meta", required=True)
    ap.add_argument("--privacy", default=os.environ.get("YOUTUBE_PRIVACY", "public"))
    ap.add_argument("--platforms", default="youtube")
    ap.add_argument("--upload-mode", choices=["preview_approve", "auto_upload", "scheduled_auto"], default="preview_approve")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--job-uid", default=os.environ.get("JOB_UID", ""))
    args = ap.parse_args()

    meta = json.loads(Path(args.meta).read_text(encoding="utf-8"))
    mp4_path = Path(meta.get("video_path") or "")
    if not mp4_path.is_file():
        print(json.dumps({"ok": False, "error": f"MP4 not found: {mp4_path}"}))
        return 1

    # Upload MP4 to Cloudflare R2 if configured (needed for fast chat preview + IG/FB/TikTok pull URL)
    r2_res = r2_storage.upload_to_r2(mp4_path, f"shorts/{meta['job_id']}.mp4", "video/mp4")
    public_url = r2_res.get("url", "") if r2_res.get("ok") else ""

    platforms = [p.strip().lower() for p in args.platforms.split(",") if p.strip()]
    qa = meta.get("qa_report") or {}
    caption_social = qa.get("caption_ig_fb") or meta.get("description") or meta.get("title", "")
    caption_tt = qa.get("caption_tiktok") or meta.get("title", "")

    results: dict[str, Any] = {}
    if args.dry_run or args.upload_mode == "preview_approve":
        status = "awaiting_approval"
        results = {p: {"ok": False, "skipped": True, "reason": "awaiting_approval / dry_run"} for p in platforms}
    else:
        # Both auto_upload and scheduled_auto publish immediately when triggered on schedule
        for p in platforms:
            if p == "youtube":
                if args.job_uid:
                    user_tok = _fetch_user_worker_token(args.job_uid, "youtube")
                    if user_tok:
                        results[p] = upload_to_youtube(mp4_path, meta, privacy=args.privacy, access_token=user_tok)
                    else:
                        results[p] = {
                            "ok": False,
                            "skipped": True,
                            "reason": "Offline user YouTube token unavailable — ensure Vercel OAuth Vault is configured or use Approve & Upload in browser.",
                        }
                else:
                    results[p] = upload_to_youtube(mp4_path, meta, privacy=args.privacy)
            elif p == "instagram":
                results[p] = upload_to_instagram(public_url, caption_social)
            elif p == "facebook":
                results[p] = upload_to_facebook(public_url, caption_social)
            elif p == "tiktok":
                results[p] = upload_to_tiktok(public_url, caption_tt)
        status = "published" if any(r.get("ok") for r in results.values()) else "ready"

    drive_up = meta.get("drive_video") or {}
    if status == "published" and drive_up.get("id"):
        try:
            drive_sync.move_file(drive_up["id"], "uploaded")
        except Exception:
            pass

    entry = {
        "job_id": meta["job_id"],
        "title": meta["title"],
        "lang": meta["lang"],
        "theme": meta["theme"],
        "video_mode": (meta.get("render") or {}).get("mode") or meta.get("video_mode", "motion_cards"),
        "design_preset": meta.get("design_preset", ""),
        "status": status,
        "upload_mode": args.upload_mode,
        "platforms": results,
        "repo": meta.get("candidate", {}).get("full_name", ""),
        "stars": meta.get("candidate", {}).get("stars", 0),
        "url": meta.get("candidate", {}).get("url", ""),
        "emotion_mood": meta.get("emotion_mood", "Energetic"),
        "qa_report": qa,
        "voice_engine": meta.get("voice", {}).get("engine", "gemini-3.8-flash-tts"),
        "duration": meta.get("voice", {}).get("duration", 0),
        "voice_script": meta.get("voice_script", ""),
        "created_at": meta.get("created_at", ""),
        "video_web_path": public_url or meta.get("video_web_path", ""),
        "poster_web_path": meta.get("poster_web_path", ""),
        "audio_web_path": meta.get("audio_web_path", ""),
        "youtube": results.get("youtube", {"ok": False, "skipped": True, "reason": status}),
        "drive_url": drive_up.get("url", ""),
    }
    update_dashboard_state(entry)
    print(json.dumps({"ok": True, "status": status, "platforms": results, "r2": r2_res}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
