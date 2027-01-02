#!/usr/bin/env python3
"""Agent 2 (4th Agent) — Script, SEO, Thumbnail Brief & QA/Policy Review Agent."""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from agents import llm_router  # noqa: E402

BLOCKED_TERMS = ("nsfw", "porn", "hentai", "gambling", "casino", "betting", "18+", "adult")


def _clean_spoken_text(txt: str) -> str:
    cleaned = re.sub(r"\[[^\]]{1,24}\]", " ", str(txt or ""))
    return re.sub(r"\s+", " ", cleaned).strip()


def run_qa(job_path: Path) -> dict[str, Any]:
    job = json.loads(job_path.read_text(encoding="utf-8"))
    hay = json.dumps(job, ensure_ascii=False).lower()
    flagged = [t for t in BLOCKED_TERMS if t in hay]

    prompt = f"""You are Agent 2 (Script Director, SEO Optimizer, Thumbnail Brief & QA Reviewer) for a vertical Shorts SaaS.
Review and upgrade this video job JSON while keeping all real stats accurate (do not invent fake stars/numbers).

Current Title: {job.get('title')}
Language: {job.get('lang')}
Repo/Source: {job.get('candidate', {}).get('full_name')}
Stars: {job.get('candidate', {}).get('stars')}
Current Voice Script: {job.get('voice_script')}

Return STRICT JSON only:
{{
  "qa_passed": true,
  "hook_score": 92,
  "policy_notes": "Clean, original educational tech content",
  "seo_title_yt": "<= 70 char catchy title with #shorts",
  "caption_ig_fb": "Punchy IG/FB Reels caption with 5 relevant hashtags",
  "caption_tiktok": "Short TikTok caption with 4 viral tech hashtags",
  "thumbnail_headline": "2-4 WORD BIG COVER TEXT",
  "refined_voice_script": "Improved 65-95 word natural spoken script in the exact Target Language (NO square-bracket tags like [excited] or [whisper]! Use natural commas, dashes, ellipses, and exclamation marks.)"
}}"""

    try:
        model_used, qa = llm_router.generate_json_routed(prompt, agent_key="script_qa", temperature=0.55, timeout=50)
    except Exception as exc:
        qa = {
            "qa_passed": len(flagged) == 0,
            "hook_score": 84,
            "policy_notes": f"Rule-based QA fallback ({str(exc)[:120]})",
            "seo_title_yt": job.get("title", "AI Tool #shorts"),
            "caption_ig_fb": job.get("description", ""),
            "caption_tiktok": job.get("title", ""),
            "thumbnail_headline": "FREE AI TOOL",
            "refined_voice_script": job.get("voice_script", ""),
        }
        model_used = "local-fallback"

    if flagged:
        qa["qa_passed"] = False
        qa["policy_notes"] = f"Blocked terms detected: {', '.join(flagged)}"

    job["qa_report"] = {**qa, "model_used": model_used, "flagged_terms": flagged}
    if qa.get("seo_title_yt"):
        job["title"] = qa["seo_title_yt"]
    if qa.get("refined_voice_script") and len(str(qa["refined_voice_script"]).split()) >= 20:
        job["voice_script"] = qa["refined_voice_script"]
    if job.get("clean_voice", True):
        job["voice_script"] = _clean_spoken_text(str(job.get("voice_script") or ""))

    job_path.write_text(json.dumps(job, indent=2, ensure_ascii=False), encoding="utf-8")
    return job["qa_report"]


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--job", required=True)
    args = ap.parse_args()
    report = run_qa(Path(args.job))
    print(json.dumps({"ok": True, "qa_passed": report["qa_passed"], "hook_score": report.get("hook_score"), "model": report.get("model_used")}, ensure_ascii=False))
    return 0 if report["qa_passed"] else 2


if __name__ == "__main__":
    raise SystemExit(main())
