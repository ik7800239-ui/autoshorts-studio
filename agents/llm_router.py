"""Multi-provider LLM router for all 4 agents (Gemini, OpenRouter, OpenAI-compatible, Custom Base URL)."""
from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from typing import Any

from agents import gemini_client


def _strip_json_fences(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        parts = cleaned.split("```")
        if len(parts) >= 2:
            cleaned = parts[1].strip()
            if cleaned.lower().startswith("json"):
                cleaned = cleaned[4:].strip()
    return cleaned


def call_openai_compatible(
    *,
    base_url: str,
    api_key: str,
    model_id: str,
    prompt: str,
    system: str = "",
    temperature: float = 0.6,
    json_mode: bool = True,
    timeout: int = 60,
) -> str:
    endpoint = base_url.rstrip("/")
    if not endpoint.endswith("/chat/completions"):
        endpoint = endpoint + "/chat/completions"

    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    body: dict[str, Any] = {
        "model": model_id,
        "messages": messages,
        "temperature": temperature,
    }
    if json_mode:
        body["response_format"] = {"type": "json_object"}

    req = urllib.request.Request(
        endpoint,
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
            "HTTP-Referer": "https://github.com/ik7800239-ui/autoshorts-studio",
            "X-Title": "AutoShorts Studio",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        data = json.loads(resp.read().decode("utf-8", errors="replace"))
    return str(data["choices"][0]["message"]["content"])


def generate_json_routed(
    prompt: str,
    *,
    agent_key: str = "research",
    system: str = "",
    temperature: float = 0.7,
    timeout: int = 60,
) -> tuple[str, dict[str, Any]]:
    """Use per-agent custom OpenAI-compatible provider if env configured, else Gemini failover."""
    prefix = agent_key.upper()
    custom_base = os.environ.get(f"{prefix}_BASE_URL") or os.environ.get("CUSTOM_LLM_BASE_URL", "")
    custom_key = os.environ.get(f"{prefix}_API_KEY") or os.environ.get("CUSTOM_LLM_API_KEY", "")
    custom_model = os.environ.get(f"{prefix}_MODEL") or os.environ.get("CUSTOM_LLM_MODEL", "")

    if custom_base and custom_key and custom_model:
        try:
            raw = call_openai_compatible(
                base_url=custom_base,
                api_key=custom_key,
                model_id=custom_model,
                prompt=prompt,
                system=system,
                temperature=temperature,
                json_mode=True,
                timeout=timeout,
            )
            return f"custom:{custom_model}", json.loads(_strip_json_fences(raw))
        except Exception:
            # Graceful fallback to Gemini if custom endpoint fails
            pass

    return gemini_client.generate_json(prompt, system=system, temperature=temperature, timeout=timeout)
