"""Multi-provider Real Video, AI Video & HD Photo fetcher (zero-fail failover)."""
from __future__ import annotations

import base64
import io
import json
import os
import subprocess
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from agents import gemini_client

UA = "AutoShortsStudio/4.0 (+https://github.com/ik7800239-ui/autoshorts-studio)"
MAX_CLIP_BYTES = 26_000_000


def _clean_url(url: str) -> str:
    p = urllib.parse.urlsplit(url)
    return urllib.parse.urlunsplit((p.scheme, p.netloc, urllib.parse.quote(p.path, safe="/%"), p.query, p.fragment))


def _http_json(url: str, headers: dict[str, str] | None = None, timeout: int = 14) -> Any:
    hdrs = {"User-Agent": UA, "Accept": "application/json", **(headers or {})}
    req = urllib.request.Request(_clean_url(url), headers=hdrs)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", errors="replace"))


def _download_valid_mp4(url: str, out_mp4: Path, timeout: int = 40) -> bool:
    try:
        out_mp4.parent.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(_clean_url(url), headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            cl = resp.headers.get("Content-Length")
            if cl and cl.isdigit() and int(cl) > MAX_CLIP_BYTES:
                return False
            buf = resp.read(MAX_CLIP_BYTES + 1)
            if len(buf) < 40_000 or len(buf) > MAX_CLIP_BYTES:
                return False
            out_mp4.write_bytes(buf)
        dur = subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(out_mp4)],
            text=True,
            timeout=10,
        ).strip()
        if float(dur or 0) >= 1.5:
            return True
    except Exception:
        pass
    out_mp4.unlink(missing_ok=True)
    return False


def _save_valid_image(raw: bytes, out_path: Path) -> bool:
    if len(raw) < 6_000:
        return False
    try:
        from PIL import Image
        im = Image.open(io.BytesIO(raw)).convert("RGB")
        if im.width < 320 or im.height < 320:
            return False
        out_path.parent.mkdir(parents=True, exist_ok=True)
        im.save(out_path, "JPEG", quality=92)
        return True
    except Exception:
        return False


def _extract_gemini_video_b64(resp: dict[str, Any]) -> str:
    for step in resp.get("steps") or []:
        if step.get("type") == "model_output":
            for part in step.get("content") or []:
                if part.get("type") == "video" and part.get("data"):
                    return str(part["data"])
    if isinstance(resp.get("output_video"), dict) and resp["output_video"].get("data"):
        return str(resp["output_video"]["data"])
    return ""


def _generate_gemini_interaction_image(prompt: str, out_path: Path) -> tuple[bool, str]:
    """Use Gemini Interactions API (gemini-3.1-flash-lite-image / 3.1-flash-image) for 9:16 photoreal stills."""
    keys = gemini_client.load_gemini_keys()
    if not keys:
        return False, "no-gemini-key"
    for model in ("gemini-3.1-flash-lite-image", "gemini-3.1-flash-image"):
        payload = {
            "model": model,
            "input": prompt,
            "response_format": {"type": "image", "aspect_ratio": "9:16", "image_size": "1K"},
        }
        for key in keys[:2]:
            try:
                req = urllib.request.Request(
                    f"https://generativelanguage.googleapis.com/v1beta/interactions?key={key}",
                    data=json.dumps(payload).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=45) as resp:
                    data = json.loads(resp.read().decode("utf-8", errors="replace"))
                for step in data.get("steps") or []:
                    for part in step.get("content") or []:
                        if part.get("type") == "image" and part.get("data"):
                            if _save_valid_image(base64.b64decode(part["data"]), out_path):
                                return True, model
            except Exception:
                continue
    return False, "gemini-interactions-unavailable"


def generate_scene_image(prompt: str, out_path: Path, *, width: int = 720, height: int = 1280, seed: int = 42, media_query: str = "") -> tuple[bool, str]:
    """Generate/fetch a genuine 9:16 real photo / AI scene image (zero 402 endpoints)."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    clean_prompt = f"{prompt.strip()}, photorealistic vertical 9:16 camera shot, dramatic studio lighting, ultra detailed, no text, no watermark"
    q = (media_query or " ".join(prompt.split()[:4])).strip()

    # 1. Gemini Interactions / generateContent Image API
    ok_int, src_int = _generate_gemini_interaction_image(clean_prompt, out_path)
    if ok_int:
        return True, src_int

    try:
        if gemini_client.load_gemini_keys():
            payload = {
                "contents": [{"parts": [{"text": clean_prompt}]}],
                "generationConfig": {"responseModalities": ["IMAGE"]},
            }
            model, resp = gemini_client.generate_content(
                payload,
                ["gemini-3.1-flash-image", "gemini-2.5-flash-image"],
                timeout=35,
            )
            for part in resp.get("candidates", [{}])[0].get("content", {}).get("parts", []):
                inline = part.get("inlineData") or {}
                if inline.get("data") and _save_valid_image(base64.b64decode(inline["data"]), out_path):
                    return True, model
    except Exception:
        pass

    # 2. Cloudflare Workers AI Flux Schnell (if configured)
    cf_acc = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()
    cf_tok = os.environ.get("CLOUDFLARE_API_TOKEN", "").strip()
    if cf_acc and cf_tok:
        try:
            url = f"https://api.cloudflare.com/client/v4/accounts/{cf_acc}/ai/run/@cf/black-forest-labs/flux-1-schnell"
            req = urllib.request.Request(
                url,
                data=json.dumps({"prompt": clean_prompt, "num_steps": 4}).encode(),
                headers={"Authorization": f"Bearer {cf_tok}", "Content-Type": "application/json"},
                method="POST",
            )
            raw = json.loads(urllib.request.urlopen(req, timeout=40).read())
            b64 = raw.get("result", {}).get("image")
            if b64 and _save_valid_image(base64.b64decode(b64), out_path):
                return True, "cloudflare-flux-schnell"
        except Exception:
            pass

    # 3. Free Zero-Key Openverse CC Real Photography (HTTP 200 verified)
    for try_q in (q, "technology futuristic neon city", "space earth science"):
        try:
            ov = _http_json(f"https://api.openverse.org/v1/images/?q={urllib.parse.quote(try_q)}&page_size=6", timeout=10)
            results = ov.get("results") or []
            if results:
                pick = results[seed % len(results)]
                img_url = pick.get("url") or pick.get("thumbnail")
                if img_url:
                    data = urllib.request.urlopen(urllib.request.Request(_clean_url(img_url), headers={"User-Agent": UA}), timeout=18).read()
                    if _save_valid_image(data, out_path):
                        return True, "openverse-photo"
        except Exception:
            continue

    # 4. Free Zero-Key NASA High-Res Photography
    try:
        nasa = _http_json(f"https://images-api.nasa.gov/search?q={urllib.parse.quote(q or 'space nebula')}&media_type=image&page_size=5", timeout=10)
        items = nasa.get("collection", {}).get("items", [])
        if items:
            pick = items[seed % len(items)]
            links = [l.get("href") for l in (pick.get("links") or []) if l.get("render") == "image"]
            if links:
                data = urllib.request.urlopen(urllib.request.Request(_clean_url(links[0]), headers={"User-Agent": UA}), timeout=18).read()
                if _save_valid_image(data, out_path):
                    return True, "nasa-photo"
    except Exception:
        pass

    # 5. Free Zero-Key Picsum Portrait Real Photo Fallback (no blank gradients!)
    try:
        url = f"https://picsum.photos/seed/{urllib.parse.quote(str(seed) + '-' + q[:20])}/{width}/{height}"
        data = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA}), timeout=20).read()
        if _save_valid_image(data, out_path):
            return True, "picsum-real-photo"
    except Exception:
        pass

    return False, "fallback-procedural"


def fetch_stock_video_clip(query: str, out_mp4: Path, *, used_urls: set[str] | None = None, seed: int = 0) -> tuple[bool, str]:
    """Fetch genuine HD MP4 camera footage (Pexels -> Pixabay -> NASA Video -> Internet Archive)."""
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    used = used_urls if used_urls is not None else set()
    q = (query or "technology").strip()

    # 1. Pexels Portrait HD Videos (when PEXELS_API_KEY configured)
    pexels_key = os.environ.get("PEXELS_API_KEY", "").strip()
    if pexels_key:
        for try_q in (q, "technology neon lights", "space galaxy"):
            try:
                data = _http_json(
                    f"https://api.pexels.com/videos/search?query={urllib.parse.quote(try_q)}&orientation=portrait&per_page=8",
                    headers={"Authorization": pexels_key},
                    timeout=18,
                )
                for vid in data.get("videos", []):
                    files = sorted(
                        [f for f in vid.get("video_files", []) if f.get("file_type") == "video/mp4" and (f.get("height") or 0) >= 720],
                        key=lambda f: f.get("height") or 0,
                    )
                    for f in files:
                        link = str(f.get("link") or "")
                        if link and link not in used and _download_valid_mp4(link, out_mp4):
                            used.add(link)
                            return True, "pexels-video"
            except Exception:
                continue

    # 2. Pixabay HD Videos (when PIXABAY_API_KEY configured)
    pixabay_key = os.environ.get("PIXABAY_API_KEY", "").strip()
    if pixabay_key:
        try:
            data = _http_json(f"https://pixabay.com/api/videos/?key={pixabay_key}&q={urllib.parse.quote(q)}&per_page=8", timeout=18)
            for hit in data.get("hits", []):
                vids = hit.get("videos", {})
                link = str((vids.get("medium") or vids.get("small") or {}).get("url") or "")
                if link and link not in used and _download_valid_mp4(link, out_mp4):
                    used.add(link)
                    return True, "pixabay-video"
        except Exception:
            pass

    # 3. Free Zero-Key NASA HD Video API (Earth orbit, satellites, rockets, robotics, labs)
    nasa_queries = [q, "earth from space", "rocket launch", "satellite orbit", "astronaut spacewalk"]
    for nq in nasa_queries:
        try:
            nasa = _http_json(f"https://images-api.nasa.gov/search?q={urllib.parse.quote(nq)}&media_type=video&page_size=6", timeout=12)
            items = nasa.get("collection", {}).get("items", [])
            if not items:
                continue
            for offset in range(len(items)):
                it = items[(seed + offset) % len(items)]
                href = str(it.get("href") or "")
                if not href or not href.endswith(".json"):
                    continue
                assets = _http_json(href, timeout=12)
                if not isinstance(assets, list):
                    continue
                # Prefer medium/mobile/small MP4s for fast download & sharp 1080p vertical crop
                cands = [
                    str(u) for u in assets
                    if str(u).lower().endswith(".mp4") and str(u) not in used
                ]
                cands.sort(key=lambda u: (0 if "~medium" in u else 1 if "~mobile" in u else 2 if "~small" in u else 3))
                for cand in cands[:2]:
                    # Upgrade http to https when safe
                    dl = cand.replace("http://images-assets.nasa.gov", "https://images-assets.nasa.gov")
                    if _download_valid_mp4(dl, out_mp4, timeout=45):
                        used.add(cand)
                        return True, "nasa-hd-video"
        except Exception:
            continue

    # 4. Free Zero-Key Internet Archive H.264 Short Films
    for aq in (q, "technology", "city lights", "science ocean"):
        try:
            ia = _http_json(
                f"https://archive.org/advancedsearch.php?q=mediatype:movies+AND+({urllib.parse.quote(aq)})+AND+format:h.264&fl[]=identifier,title&rows=6&output=json",
                timeout=12,
            )
            docs = ia.get("response", {}).get("docs", [])
            for offset in range(min(3, len(docs))):
                ident = docs[(seed + offset) % len(docs)].get("identifier", "")
                if not ident:
                    continue
                meta = _http_json(f"https://archive.org/metadata/{urllib.parse.quote(ident)}", timeout=12)
                for f in meta.get("files", []):
                    name = str(f.get("name") or "")
                    size = int(f.get("size") or 0) if str(f.get("size") or "").isdigit() else 0
                    if name.lower().endswith(".mp4") and 150_000 <= size <= MAX_CLIP_BYTES:
                        dl = f"https://archive.org/download/{urllib.parse.quote(ident)}/{urllib.parse.quote(name)}"
                        if dl not in used and _download_valid_mp4(dl, out_mp4, timeout=45):
                            used.add(dl)
                            return True, "archive-org-video"
        except Exception:
            continue

    return False, "none"


def generate_ai_video_clip(prompt: str, out_mp4: Path, *, media_query: str = "", used_urls: set[str] | None = None, seed: int = 0) -> tuple[bool, str]:
    """Generate a real AI motion video clip via Fal.ai -> Gemini Omni 1.2 Flash -> Stock HD video."""
    # 1. Fal.ai Video Generation (when FAL_KEY set)
    fal_key = os.environ.get("FAL_KEY", "").strip()
    if fal_key:
        try:
            model = os.environ.get("FAL_VIDEO_MODEL", "fal-ai/ltx-video").strip()
            req = urllib.request.Request(
                f"https://fal.run/{model}",
                data=json.dumps({"prompt": f"{prompt}, vertical 9:16", "aspect_ratio": "9:16"}).encode(),
                headers={"Authorization": f"Key {fal_key}", "Content-Type": "application/json"},
                method="POST",
            )
            res = json.loads(urllib.request.urlopen(req, timeout=180).read())
            vurl = (res.get("video") or {}).get("url") or res.get("url")
            if vurl and _download_valid_mp4(str(vurl), out_mp4, timeout=60):
                return True, model
        except Exception:
            pass

    # 2. Gemini Omni 1.2 Flash (/v1beta/interactions)
    keys = gemini_client.load_gemini_keys()
    if keys:
        payload = {
            "model": "gemini-omni-1.2-flash",
            "input": f"Vertical 9:16 cinematic shot: {prompt[:380]}",
            "response_format": {"type": "video", "duration": "6s"},
        }
        for key in keys[:2]:
            try:
                req = urllib.request.Request(
                    f"https://generativelanguage.googleapis.com/v1beta/interactions?key={key}",
                    data=json.dumps(payload).encode("utf-8"),
                    headers={"Content-Type": "application/json"},
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=120) as resp:
                    data = json.loads(resp.read().decode("utf-8", errors="replace"))
                b64 = _extract_gemini_video_b64(data)
                if b64:
                    out_mp4.parent.mkdir(parents=True, exist_ok=True)
                    out_mp4.write_bytes(base64.b64decode(b64))
                    if out_mp4.stat().st_size > 40_000:
                        return True, "gemini-omni-1.2-flash"
            except Exception:
                continue

    # 3. Seamless Stock HD MP4 Video fallback so ai_video_api still outputs genuine video footage
    ok_vid, src_vid = fetch_stock_video_clip(media_query or prompt, out_mp4, used_urls=used_urls, seed=seed)
    if ok_vid:
        return True, f"stock-fallback:{src_vid}"
    return False, "no-video-source"
