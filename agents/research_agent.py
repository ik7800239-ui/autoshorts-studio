#!/usr/bin/env python3
"""Agent 1 — Research Agent: Trending GitHub repos & AI tools -> emotional Shorts job JSON."""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from agents import drive_sync, gemini_client  # noqa: E402

HISTORY_FILE = ROOT / "state" / "history.json"
DEFAULT_OUT = ROOT / "out" / "jobs" / "today.json"
UA = "AutoShortsStudio/1.0 (+https://github.com/ik7800239-ui)"


def _http_json(url: str, timeout: int = 15) -> Any:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", errors="replace"))


def load_history() -> list[dict[str, Any]]:
    if HISTORY_FILE.is_file():
        try:
            data = json.loads(HISTORY_FILE.read_text(encoding="utf-8"))
            if isinstance(data, list):
                return data
        except Exception:
            pass
    return []


def save_history(items: list[dict[str, Any]]) -> None:
    HISTORY_FILE.parent.mkdir(parents=True, exist_ok=True)
    HISTORY_FILE.write_text(json.dumps(items[-1200:], indent=2, ensure_ascii=False), encoding="utf-8")


DAILY_MIX_ROTATION: tuple[tuple[str, str, str, str, str], ...] = (
    ("stock_broll", "", "cinematic_dark", "cinematic_epic", "Puck"),
    ("threejs_3d", "lowpoly-island", "cinematic_dark", "lofi_pulse", "Charon"),
    ("ai_story_cinema", "explainer-kurzgesagt-style", "neon_cyber", "upbeat_synth", "Kore"),
    ("stock_broll", "", "warm_story", "warm_piano", "Aoede"),
    ("threejs_3d", "hologram-hud", "neon_cyber", "upbeat_synth", "Fenrir"),
    ("ai_video_api", "explainer-scifi-whatif", "cinematic_gold", "cinematic_epic", "Charon"),
    ("kinetic_typo", "vip-retention-reel", "cinematic_dark", "upbeat_synth", "Puck"),
    ("threejs_3d", "glass-product", "neon_cyber", "cinematic_epic", "Kore"),
    ("stock_broll", "", "horror_dark", "horror_drone", "Charon"),
    ("threejs_3d", "lidar-survey", "cinematic_dark", "lofi_pulse", "Fenrir"),
    ("motion_cards", "vox-explainer", "cinematic_gold", "lofi_pulse", "Puck"),
    ("roblox_2d_story", "minecraft", "warm_story", "upbeat_synth", "Aoede"),
)


def fetch_google_trends_daily(limit: int = 8) -> list[dict[str, Any]]:
    """Fetch daily live trending viral searches from Google Trends RSS (India + Global)."""
    import xml.etree.ElementTree as ET
    out: list[dict[str, Any]] = []
    for geo in ("IN", "US"):
        try:
            req = urllib.request.Request(f"https://trends.google.com/trending/rss?geo={geo}", headers={"User-Agent": UA})
            raw = urllib.request.urlopen(req, timeout=10).read()
            root = ET.fromstring(raw)
            for it in root.findall(".//item")[:limit]:
                title = (it.findtext("title") or "").strip()
                tl = title.lower()
                if not title or any(b in tl for b in ("nsfw", "porn", "adult", "betting", "casino", " vs ", "match", "score", "lottery", "dream11")):
                    continue
                slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:36] or "trend"
                out.append({
                    "source": f"google_trends_{geo.lower()}",
                    "id": f"gt-{slug}",
                    "full_name": f"{title} ({geo} Trending)",
                    "name": title[:28],
                    "stars": 0,
                    "forks": 0,
                    "language": "Viral Trend",
                    "description": f"Trending right now in {geo}: {title}",
                    "url": f"https://news.google.com/search?q={urllib.parse.quote(title)}",
                    "topics": ["trending", "viral"],
                })
        except Exception:
            continue
    return out


def fetch_google_news_sections(limit: int = 6) -> list[dict[str, Any]]:
    """Fetch daily Technology, Science & World breaking headlines."""
    import xml.etree.ElementTree as ET
    out: list[dict[str, Any]] = []
    sections = ("TECHNOLOGY", "SCIENCE", "WORLD")
    for sec in sections:
        try:
            url = f"https://news.google.com/rss/headlines/section/topic/{sec}?hl=en-IN&gl=IN&ceid=IN:en"
            raw = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=10).read()
            root = ET.fromstring(raw)
            for it in root.findall(".//item")[:limit]:
                title = (it.findtext("title") or "").split(" - ")[0].strip()
                if not title:
                    continue
                slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:36]
                out.append({
                    "source": f"gnews_{sec.lower()}",
                    "id": f"gn-{slug}",
                    "full_name": title[:68],
                    "name": title[:28],
                    "stars": 0,
                    "forks": 0,
                    "language": sec.title(),
                    "description": title,
                    "url": (it.findtext("link") or "").strip(),
                    "topics": [sec.lower(), "news"],
                })
        except Exception:
            continue
    return out


def fetch_nasa_viral_discoveries(limit: int = 4) -> list[dict[str, Any]]:
    """Fetch real NASA space/science video discoveries for visual B-roll Shorts."""
    queries = ("james webb", "black hole", "mars rover", "solar storm", "earth from space", "supernova")
    q = queries[dt.date.today().toordinal() % len(queries)]
    out: list[dict[str, Any]] = []
    try:
        data = _http_json(f"https://images-api.nasa.gov/search?q={urllib.parse.quote(q)}&media_type=video&page_size={limit}", timeout=10)
        for it in data.get("collection", {}).get("items", []):
            d = (it.get("data") or [{}])[0]
            title = str(d.get("title") or "").strip()
            nasa_id = str(d.get("nasa_id") or "").strip()
            if not title or not nasa_id:
                continue
            out.append({
                "source": "nasa_video",
                "id": f"nasa-{nasa_id[:32]}",
                "full_name": title[:68],
                "name": title[:28],
                "stars": 0,
                "forks": 0,
                "language": "Space & Science",
                "description": str(d.get("description") or title)[:420],
                "url": f"https://images.nasa.gov/details/{nasa_id}",
                "topics": ["space", "nasa", "science"],
            })
    except Exception:
        pass
    return out


def fetch_trending_github_repos(limit: int = 12) -> list[dict[str, Any]]:
    topics_pool = ("ai-agents", "video", "threejs", "automation", "python", "gamedev", "devtools", "robotics")
    t1 = topics_pool[dt.date.today().toordinal() % len(topics_pool)]
    since = (dt.date.today() - dt.timedelta(days=45)).isoformat()
    q = urllib.parse.quote(f"(topic:ai OR topic:{t1}) pushed:>{since} stars:>250")
    url = f"https://api.github.com/search/repositories?q={q}&sort=stars&order=desc&per_page={limit}"
    try:
        data = _http_json(url)
    except Exception:
        return []
    repos: list[dict[str, Any]] = []
    for item in data.get("items", []):
        name = item.get("full_name", "")
        desc = (item.get("description") or "").strip()
        if not name or any(bad in (name + " " + desc).lower() for bad in ("nsfw", "hentai", "porn", "adult", "casino")):
            continue
        repos.append({
            "source": "github",
            "id": name,
            "full_name": name,
            "name": item.get("name", name.split("/")[-1]),
            "stars": int(item.get("stargazers_count") or 0),
            "forks": int(item.get("forks_count") or 0),
            "language": item.get("language") or "Open Source",
            "description": desc,
            "url": item.get("html_url", f"https://github.com/{name}"),
            "topics": item.get("topics") or [],
        })
    return repos


def fetch_hn_ai_stories(limit: int = 10) -> list[dict[str, Any]]:
    ids: list[int] = []
    for ep in ("topstories.json", "showstories.json"):
        try:
            ids.extend(_http_json(f"https://hacker-news.firebaseio.com/v0/{ep}")[:30])
        except Exception:
            continue
    seen_ids: set[int] = set()
    uniq_ids = [i for i in ids if not (i in seen_ids or seen_ids.add(i))]
    out: list[dict[str, Any]] = []
    for sid in uniq_ids[:50]:
        if len(out) >= limit:
            break
        try:
            st = _http_json(f"https://hacker-news.firebaseio.com/v0/item/{sid}.json", timeout=8)
        except Exception:
            continue
        title = (st.get("title") or "").strip()
        if not title or any(bad in title.lower() for bad in ("nsfw", "porn", "adult", "casino")):
            continue
        out.append({
            "source": "hackernews",
            "id": f"hn-{sid}",
            "full_name": title[:60],
            "name": title[:28],
            "stars": int(st.get("score") or 0),
            "forks": int(st.get("descendants") or 0),
            "language": "Tech News",
            "description": title,
            "url": st.get("url") or f"https://news.ycombinator.com/item?id={sid}",
            "topics": ["ai", "news"],
        })
    return out


def fetch_google_news_rss(query: str, limit: int = 5) -> list[str]:
    """Live Google News RSS lookup for ANY custom topic/niche (zero extra deps)."""
    q = str(query or "").strip()
    if not q:
        return []
    try:
        import xml.etree.ElementTree as ET
        url = f"https://news.google.com/rss/search?q={urllib.parse.quote(q)}&hl=en-IN&gl=IN&ceid=IN:en"
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        raw = urllib.request.urlopen(req, timeout=10).read()
        root = ET.fromstring(raw)
        items = []
        for it in root.findall(".//item")[:limit]:
            t = (it.findtext("title") or "").strip()
            if t:
                items.append(t)
        return items
    except Exception:
        return []


def fetch_reddit_highlights(query: str, limit: int = 4) -> list[str]:
    """Live Reddit search snippets for trending angles on any topic."""
    q = str(query or "").strip()
    if not q:
        return []
    try:
        url = f"https://www.reddit.com/search.json?q={urllib.parse.quote(q)}&sort=hot&limit={limit}"
        data = _http_json(url, timeout=8)
        out = []
        for ch in (data.get("data", {}).get("children") or [])[:limit]:
            t = (ch.get("data", {}).get("title") or "").strip()
            if t:
                out.append(t)
        return out
    except Exception:
        return []


def pick_candidate(history: list[dict[str, Any]], topic_override: str = "") -> dict[str, Any]:
    if topic_override.strip():
        t = topic_override.strip()
        if "github.com/" in t:
            m = re.search(r"github\.com/([^/\s]+/[^/\s?#]+)", t)
            if m:
                slug = m.group(1).removesuffix(".git")
                try:
                    item = _http_json(f"https://api.github.com/repos/{slug}")
                    return {
                        "source": "github_override",
                        "id": item["full_name"],
                        "full_name": item["full_name"],
                        "name": item.get("name", slug.split("/")[-1]),
                        "stars": int(item.get("stargazers_count") or 0),
                        "forks": int(item.get("forks_count") or 0),
                        "language": item.get("language") or "Open Source",
                        "description": (item.get("description") or "").strip(),
                        "url": item.get("html_url", t),
                        "topics": item.get("topics") or [],
                    }
                except Exception:
                    pass
        news_hits = fetch_google_news_rss(t, 4)
        reddit_hits = fetch_reddit_highlights(t, 3)
        live_notes = "; ".join(news_hits + reddit_hits)[:700]
        return {
            "source": "live_web_research" if live_notes else "manual",
            "id": f"topic-{re.sub(r'[^a-z0-9]+', '-', t.lower())[:32]}",
            "full_name": t[:64],
            "name": t[:28],
            "stars": 0,
            "forks": 0,
            "language": "Live Topic",
            "description": f"{t}. Live context: {live_notes}" if live_notes else t,
            "url": "",
            "topics": ["trending", "story"],
            "research_headlines": news_hits + reddit_hits,
        }

    seen = {str(h.get("topic_id") or "") for h in history}
    seen_titles = {re.sub(r"[^a-z0-9]+", " ", str(h.get("title") or "").lower()).strip() for h in history}

    # Rotate source priority daily so YouTube/Reels never look monotonous over 365 days
    day_slot = (dt.date.today().toordinal() + len(history)) % 4
    if day_slot == 0:
        pool = fetch_nasa_viral_discoveries(4) + fetch_trending_github_repos(12) + fetch_google_news_sections(6) + fetch_hn_ai_stories(8) + fetch_google_trends_daily(4)
    elif day_slot == 1:
        pool = fetch_google_news_sections(6) + fetch_nasa_viral_discoveries(4) + fetch_trending_github_repos(12) + fetch_hn_ai_stories(8) + fetch_google_trends_daily(4)
    elif day_slot == 2:
        pool = fetch_trending_github_repos(14) + fetch_nasa_viral_discoveries(4) + fetch_google_news_sections(6) + fetch_hn_ai_stories(8) + fetch_google_trends_daily(4)
    else:
        pool = fetch_hn_ai_stories(10) + fetch_google_news_sections(6) + fetch_nasa_viral_discoveries(4) + fetch_trending_github_repos(12) + fetch_google_trends_daily(4)

    for c in pool:
        norm_name = re.sub(r"[^a-z0-9]+", " ", str(c.get("full_name") or "").lower()).strip()
        if c["id"] not in seen and norm_name not in seen_titles:
            return c

    # Infinite 365-day Gemini creative viral topic fallback (explicitly avoids past titles)
    try:
        recent_avoid = "; ".join([str(h.get("title") or "")[:45] for h in history[-35:] if h.get("title")])
        invent_prompt = (
            "Pick ONE hyper-engaging, factual viral YouTube Short topic across AI, hidden tech hacks, "
            "space discoveries, ancient mysteries, psychology facts, or futuristic engineering.\n"
            f"Today date: {dt.date.today().isoformat()}. NEVER repeat any of these previous topics: {recent_avoid}\n"
            'Return strict JSON: {"name":"Short Title","description":"2 sentence surprising fact/hook","topics":["viral","tech"]}'
        )
        _, inv = gemini_client.generate_json(invent_prompt, temperature=0.95, timeout=30)
        name = str(inv.get("name") or "").strip()
        if name:
            slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:32] or "viral"
            return {
                "source": "gemini_viral_inventor",
                "id": f"ai-{dt.date.today().strftime('%Y%m%d')}-{slug}",
                "full_name": name[:68],
                "name": name[:28],
                "stars": 0,
                "forks": 0,
                "language": "Viral Discovery",
                "description": str(inv.get("description") or name)[:420],
                "url": "",
                "topics": list(inv.get("topics") or ["viral", "discovery"]),
            }
    except Exception:
        pass

    return {
        "source": "curated",
        "id": f"evergreen-{dt.date.today().isoformat()}",
        "full_name": "Deep Space & AI Mysteries",
        "name": "space-ai-mystery",
        "stars": 0,
        "forks": 0,
        "language": "Science & AI",
        "description": "Surprising real breakthroughs combining artificial intelligence and deep space exploration.",
        "url": "",
        "topics": ["space", "ai", "science"],
    }


def _fmt_stars(n: int) -> str:
    if n >= 1000:
        return f"{n/1000:.1f}K"
    return str(n)


def build_script_and_scenes(
    candidate: dict[str, Any],
    lang: str,
    theme: str,
    video_mode: str = "motion_cards",
    mood: str = "cinematic_dark",
    brand_handle: str = "@AutoShortsAI",
    design_preset: str = "",
) -> dict[str, Any]:
    stars_str = _fmt_stars(candidate["stars"]) if candidate["stars"] > 0 else "LIVE"
    lang_label = (
        "STRICT natural Hinglish (Roman Hindi mixed smoothly with everyday English words — write title, voice_script, AND scene hooks/subtitles in Hinglish, NEVER pure English!)."
        if lang == "hi"
        else "punchy natural conversational English."
    )
    cinema_note = (
        f"IMPORTANT: For EVERY scene also include: "
        f"(1) a vivid English `visual_prompt` describing a vertical 9:16 photorealistic/3D frame matching mood '{mood}' (no text/letters in image), AND "
        f"(2) a concrete 2-3 word English stock video search `media_query` (e.g. 'rocket launch space', 'futuristic city neon', 'server room technology', 'ocean storm dark') so real camera footage matches every scene!"
        if video_mode in ("ai_story_cinema", "ai_video_api", "stock_broll", "threejs_3d")
        else "If video_mode is chat_whatsapp or roblox_2d_story, write punchy conversational dialogue lines inside `headline` for each scene."
    )
    style_hint = ""
    if design_preset:
        try:
            from renderer import skills_bridge
            style_hint = skills_bridge.get_style_guidance(design_preset)
        except Exception:
            style_hint = ""
    style_block = f"\nSelected Style Preset ({design_preset}): {style_hint}\n" if (design_preset or style_hint) else ""

    prompt = f"""You are a viral YouTube Shorts / Reels scriptwriter and motion-graphics director.
Write a crisp 30–42 second vertical Short about this topic/project:

Name: {candidate['full_name']}
Stars/Score: {stars_str}
Language/Stack: {candidate['language']}
Description & Live Research: {candidate['description']}
URL: {candidate['url']}
Target language: {lang_label}
Visual theme: {theme}
Video mode: {video_mode}
Mood: {mood}{style_block}

RULES:
- Output STRICT JSON only.
- {cinema_note}
- DO NOT include ANY square-bracket emotion tags like [excited], [chuckles], [whisper], [pause], [sad] inside `voice_script`! Write expressive, human-sounding dialogue using natural words, commas, ellipses (...), dashes (—), question marks, and exclamation marks instead.
- Hook MUST grab attention in the first 2 seconds.
- Do not invent fake statistics.
- Return 6 scenes covering the full story seamlessly.

JSON schema:
{{
  "title": "Catchy <= 70 char title with 1 emoji and #shorts",
  "description": "SEO description with key links/takeaways and 5 hashtags",
  "tags": ["ai tools", "trending", "automation", "shorts"],
  "emotion_mood": "Energetic & Natural",
  "voice_script": "Full 65-95 word spoken script with NO bracket tags",
  "scenes": [
    {{"type": "hook", "eyebrow": "HOOK", "headline": "3-5 WORD BIG HOOK", "sub": "Short punchline", "media_query": "earth orbit space", "visual_prompt": "vertical 9:16 dramatic cinematic opening shot"}},
    {{"type": "repo_card", "badge": "01", "stars": "{stars_str}", "repo": "{candidate['full_name']}", "title": "SHORT TITLE", "sub": "Crisp 4-7 word value prop", "lang_tag": "{candidate['language']}", "media_query": "futuristic neon city", "visual_prompt": "vertical 9:16 moody glowing futuristic scene"}},
    {{"type": "steps", "eyebrow": "NEXT", "title": "3 SIMPLE STEPS", "items": ["Step 1 short", "Step 2 short", "Step 3 short"], "media_query": "robot arm factory", "visual_prompt": "vertical 9:16 dynamic mid-story scene"}},
    {{"type": "terminal", "eyebrow": "ACTION", "command": "explore now", "lines": ["Step 1...", "Step 2...", "Done!"], "highlight": "100% REAL", "media_query": "data center servers", "visual_prompt": "vertical 9:16 intense climax scene"}},
    {{"type": "graph", "eyebrow": "IMPACT", "label": "MOMENTUM", "metric": "{stars_str}", "values": [12, 24, 38, 61, 88, 100], "sub": "Growing fast", "media_query": "satellite planet orbit", "visual_prompt": "vertical 9:16 dramatic reveal shot"}},
    {{"type": "cta", "eyebrow": "SAVE THIS", "headline": "FOLLOW FOR MORE", "sub": "Comment your topic", "handle": "{brand_handle}", "media_query": "galaxy stars night", "visual_prompt": "vertical 9:16 atmospheric finale shot"}}
  ]
}}"""

    model_used, data = gemini_client.generate_json(prompt, temperature=0.72, timeout=60)
    data["model_used"] = model_used
    return data


def run(
    *,
    lang: str = "hi",
    theme: str = "auto",
    video_mode: str = "motion_cards",
    mood: str = "cinematic_dark",
    music_style: str = "",
    voice_name: str = "",
    topic_override: str = "",
    design_preset: str = "",
    brand_handle: str = "@AutoShortsAI",
    out_path: Path = DEFAULT_OUT,
    push_drive: bool = True,
) -> dict[str, Any]:
    history = load_history()
    idx = len(history)
    if lang == "auto":
        lang = "hi" if idx % 2 == 0 else "en"
    if theme == "auto":
        theme = "dark_neon" if idx % 2 == 0 else "light_blueprint"

    rot_music = music_style
    rot_voice = voice_name
    if str(video_mode).lower() in ("auto", "smart_mix"):
        r_mode, r_preset, r_mood, r_music, r_voice = DAILY_MIX_ROTATION[idx % len(DAILY_MIX_ROTATION)]
        video_mode = r_mode
        if not design_preset:
            design_preset = r_preset
        if not mood or mood == "cinematic_dark":
            mood = r_mood
        if not rot_music or rot_music == "lofi_pulse":
            rot_music = r_music
        if not rot_voice:
            rot_voice = r_voice

    candidate = pick_candidate(history, topic_override=topic_override)
    script_data = build_script_and_scenes(
        candidate,
        lang=lang,
        theme=theme,
        video_mode=video_mode,
        mood=mood,
        brand_handle=brand_handle or "@AutoShortsAI",
        design_preset=design_preset,
    )

    today = dt.datetime.now(dt.timezone.utc).strftime("%Y%m%d_%H%M%S")
    slug = re.sub(r"[^a-z0-9]+", "-", candidate["name"].lower()).strip("-")[:24] or "short"
    job_id = f"{today}_{lang}_{slug}"

    job = {
        "job_id": job_id,
        "created_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "lang": lang,
        "theme": theme,
        "video_mode": video_mode,
        "mood": mood,
        "music_style": rot_music or "lofi_pulse",
        "voice_name": rot_voice,
        "design_preset": design_preset,
        "candidate": candidate,
        "title": script_data["title"],
        "description": script_data["description"],
        "tags": script_data.get("tags", ["ai", "github", "shorts"]),
        "emotion_mood": script_data.get("emotion_mood", "Energetic"),
        "voice_script": script_data["voice_script"],
        "scenes": script_data["scenes"],
        "llm_model": script_data.get("model_used", "gemini"),
    }

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(job, indent=2, ensure_ascii=False), encoding="utf-8")

    if push_drive:
        try:
            job["drive_job"] = drive_sync.upload_file(out_path, "jobs", mime_type="application/json")
            out_path.write_text(json.dumps(job, indent=2, ensure_ascii=False), encoding="utf-8")
        except Exception as e:
            job["drive_job"] = {"ok": False, "error": str(e)[:180]}

    history.append({
        "job_id": job_id,
        "topic_id": candidate["id"],
        "title": job["title"],
        "lang": lang,
        "theme": theme,
        "created_at": job["created_at"],
    })
    save_history(history)
    return job


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--lang", choices=["auto", "hi", "en"], default="hi")
    ap.add_argument("--theme", choices=["auto", "dark_neon", "light_blueprint"], default="auto")
    ap.add_argument("--video-mode", default="motion_cards")
    ap.add_argument("--mood", default="cinematic_dark")
    ap.add_argument("--topic", default="")
    ap.add_argument("--design-preset", default="")
    ap.add_argument("--out", default=str(DEFAULT_OUT))
    ap.add_argument("--no-drive", action="store_true")
    args = ap.parse_args()

    job = run(
        lang=args.lang,
        theme=args.theme,
        video_mode=args.video_mode,
        mood=args.mood,
        topic_override=args.topic,
        design_preset=args.design_preset,
        out_path=Path(args.out),
        push_drive=not args.no_drive,
    )
    print(json.dumps({"ok": True, "job_id": job["job_id"], "lang": job["lang"], "theme": job["theme"], "title": job["title"], "out": args.out}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
