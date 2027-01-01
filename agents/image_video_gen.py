"""Multi-provider AI Image / Stock Video / AI Motion Video fetcher (zero-fail failover)."""
from __future__ import annotations

import base64
import json
import os
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

from agents import gemini_client

UA = "AutoShortsStudio/3.0"


def generate_scene_image(prompt: str, out_path: Path, *, width: int = 720, height: int = 1280, seed: int = 42) -> tuple[bool, str]:
    """Generate a vertical 9:16 scene image using Gemini Image (billed) -> Cloudflare AI -> Pollinations Flux (free)."""
    out_path.parent.mkdir(parents=True, exist_ok=True)
    clean_prompt = f"{prompt.strip()}, vertical 9:16 composition, cinematic lighting, ultra detailed, no text, no letters, no watermark"

    # 1. Gemini Image API (activates automatically once GCP billing/$10 credit is linked)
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
                if inline.get("data"):
                    out_path.write_bytes(base64.b64decode(inline["data"]))
                    return True, model
    except Exception:
        pass

    # 2. Cloudflare Workers AI (optional free daily neurons)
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
            if b64:
                out_path.write_bytes(base64.b64decode(b64))
                return True, "cloudflare-flux-schnell"
        except Exception:
            pass

    # 3. Free Pollinations Flux 9:16 (verified HTTP 200, zero API key needed!)
    try:
        enc = urllib.parse.quote(clean_prompt[:320])
        url = f"https://image.pollinations.ai/prompt/{enc}?width={width}&height={height}&nologo=true&model=flux&seed={seed}"
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        data = urllib.request.urlopen(req, timeout=45).read()
        if len(data) > 8000:
            out_path.write_bytes(data)
            return True, "pollinations-flux"
    except Exception:
        pass

    return False, "fallback-procedural"


def fetch_stock_video_clip(query: str, out_mp4: Path) -> tuple[bool, str]:
    """Fetch a vertical HD stock video clip from Pexels or Pixabay when API key is configured."""
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    pexels_key = os.environ.get("PEXELS_API_KEY", "").strip()
    if pexels_key:
        try:
            url = f"https://api.pexels.com/videos/search?query={urllib.parse.quote(query)}&orientation=portrait&per_page=3"
            req = urllib.request.Request(url, headers={"Authorization": pexels_key, "User-Agent": UA})
            data = json.loads(urllib.request.urlopen(req, timeout=20).read())
            for vid in data.get("videos", []):
                files = sorted(
                    [f for f in vid.get("video_files", []) if f.get("file_type") == "video/mp4" and (f.get("height") or 0) >= 720],
                    key=lambda f: f.get("height") or 0,
                )
                if files:
                    clip_bytes = urllib.request.urlopen(files[0]["link"], timeout=45).read()
                    if len(clip_bytes) > 50000:
                        out_mp4.write_bytes(clip_bytes)
                        return True, "pexels-video"
        except Exception:
            pass

    pixabay_key = os.environ.get("PIXABAY_API_KEY", "").strip()
    if pixabay_key:
        try:
            url = f"https://pixabay.com/api/videos/?key={pixabay_key}&q={urllib.parse.quote(query)}&per_page=3"
            data = json.loads(urllib.request.urlopen(url, timeout=20).read())
            for hit in data.get("hits", []):
                link = hit.get("videos", {}).get("medium", {}).get("url")
                if link:
                    clip_bytes = urllib.request.urlopen(link, timeout=45).read()
                    if len(clip_bytes) > 50000:
                        out_mp4.write_bytes(clip_bytes)
                        return True, "pixabay-video"
        except Exception:
            pass

    return False, "none"


def generate_ai_video_clip(prompt: str, out_mp4: Path) -> tuple[bool, str]:
    """Generate a real short AI motion video clip via Fal.ai (when FAL_KEY is set)."""
    fal_key = os.environ.get("FAL_KEY", "").strip()
    if not fal_key:
        return False, "no-fal-key"
    try:
        model = os.environ.get("FAL_VIDEO_MODEL", "fal-ai/ltx-video").strip()
        req = urllib.request.Request(
            f"https://fal.run/{model}",
            data=json.dumps({"prompt": prompt, "aspect_ratio": "9:16"}).encode(),
            headers={"Authorization": f"Key {fal_key}", "Content-Type": "application/json"},
            method="POST",
        )
        res = json.loads(urllib.request.urlopen(req, timeout=180).read())
        vurl = (res.get("video") or {}).get("url") or res.get("url")
        if vurl:
            out_mp4.write_bytes(urllib.request.urlopen(vurl, timeout=60).read())
            return True, model
    except Exception:
        pass
    return False, "fal-failed"
