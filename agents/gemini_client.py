"""Multi-key Gemini REST client (never logs or embeds raw keys)."""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

API_BASE = "https://generativelanguage.googleapis.com/v1beta/models"
DEFAULT_SECRETS_FILE = Path.home() / ".config" / "autoshorts" / "secrets.env"


def load_gemini_keys() -> list[str]:
    """Load deduplicated Gemini keys from env or local chmod-600 secrets.env."""
    keys: list[str] = []

    raw_multi = os.environ.get("GEMINI_API_KEYS", "")
    for part in raw_multi.replace("\n", ",").split(","):
        k = part.strip()
        if k and k not in keys:
            keys.append(k)

    for env_name in ("GEMINI_API_KEY", "GEMINI_API_KEY_1", "GEMINI_API_KEY_2", "GEMINI_API_KEY_3"):
        k = os.environ.get(env_name, "").strip()
        if k and k not in keys:
            keys.append(k)

    if not keys and DEFAULT_SECRETS_FILE.is_file():
        for line in DEFAULT_SECRETS_FILE.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            name, val = line.split("=", 1)
            if name.strip().startswith("GEMINI_API_KEY"):
                k = val.strip().strip('"').strip("'")
                if k and k not in keys:
                    keys.append(k)

    return keys


def _redact(text: str, keys: list[str]) -> str:
    out = text
    for k in keys:
        if k:
            out = out.replace(k, "[REDACTED]")
    return out


def generate_content(
    payload: dict[str, Any],
    models: list[str],
    *,
    timeout: int = 60,
) -> tuple[str, dict[str, Any]]:
    """Call Gemini generateContent with automatic key + model failover."""
    keys = load_gemini_keys()
    if not keys:
        raise RuntimeError("No GEMINI_API_KEYS configured (env or ~/.config/autoshorts/secrets.env).")

    errors: list[str] = []
    for model in models:
        for idx, key in enumerate(keys, start=1):
            url = f"{API_BASE}/{model}:generateContent?key={key}"
            req = urllib.request.Request(
                url,
                data=json.dumps(payload).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=timeout) as resp:
                    data = json.loads(resp.read().decode("utf-8", errors="replace"))
                    return model, data
            except urllib.error.HTTPError as exc:
                body = _redact(exc.read().decode("utf-8", errors="replace")[:300], keys)
                errors.append(f"{model}#k{idx}: HTTP {exc.code} {body}")
                if exc.code in (400, 404, 503):
                    break  # Try next model rather than repeating unavailable model on other keys
            except Exception as exc:
                errors.append(f"{model}#k{idx}: {_redact(str(exc), keys)}")

    raise RuntimeError("All Gemini models/keys failed:\n" + "\n".join(errors[-8:]))


def generate_json(
    prompt: str,
    *,
    system: str = "",
    models: list[str] | None = None,
    temperature: float = 0.7,
    timeout: int = 60,
) -> tuple[str, dict[str, Any]]:
    """Ask Gemini for strict JSON output and parse cleanly."""
    model_list = models or [
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-3.1-flash-lite",
        "gemini-3.6-flash",
        "gemini-3.7-flash",
        "gemini-3.8-flash",
        "gemini-3-flash-preview",
        "gemini-flash-latest",
    ]
    payload: dict[str, Any] = {
        "contents": [{"role": "user", "parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": temperature,
            "responseMimeType": "application/json",
        },
    }
    if system:
        payload["systemInstruction"] = {"parts": [{"text": system}]}

    used_model, resp = generate_content(payload, model_list, timeout=timeout)
    text = ""
    for part in resp.get("candidates", [{}])[0].get("content", {}).get("parts", []):
        if "text" in part:
            text += part["text"]
    cleaned = text.strip()
    if cleaned.startswith("```"):
        cleaned = cleaned.strip("`")
        if cleaned.startswith("json"):
            cleaned = cleaned[4:].strip()
    return used_model, json.loads(cleaned)
