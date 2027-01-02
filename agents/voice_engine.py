"""Expressive emotional TTS engine: Gemini 3.8 Flash TTS -> 2.5 TTS -> edge-tts fallback."""
from __future__ import annotations

import asyncio
import base64
import re
import subprocess
from pathlib import Path
from typing import Any

from agents import gemini_client

TTS_MODELS = [
    "gemini-3.8-flash-tts",
    "gemini-3.8-flash-lite-tts",
    "gemini-3.1-flash-tts-preview",
    "gemini-2.5-flash-preview-tts",
]

VOICE_PRESETS = {
    "hi": {"gemini": "Puck", "edge": "hi-IN-MadhurNeural"},
    "en": {"gemini": "Charon", "edge": "en-US-AndrewNeural"},
}


def _strip_tags_for_fallback(text: str) -> str:
    cleaned = re.sub(r"\[[^\]]{1,24}\]", " ", text)
    return re.sub(r"\s+", " ", cleaned).strip()


def _probe_duration(path: Path) -> float:
    out = subprocess.check_output(
        [
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "csv=p=0", str(path),
        ],
        text=True,
    ).strip()
    return max(0.5, float(out or 0.5))


def _normalize_to_wav(src: Path, dst: Path) -> float:
    subprocess.run(
        [
            "ffmpeg", "-y", "-i", str(src),
            "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
            "-ar", "44100", "-ac", "1", "-c:a", "pcm_s16le",
            str(dst),
        ],
        check=True,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    return _probe_duration(dst)


def _synth_gemini(
    text: str,
    lang: str,
    out_raw: Path,
    voice_name: str | None = None,
    video_mode: str = "motion_cards",
    mood: str = "cinematic_dark",
) -> dict[str, Any]:
    mode_tone = (
        "Narrate like a gripping late-night human storyteller — suspenseful whispers, breathing pauses, genuine tension, and dramatic rises."
        if mood == "horror_dark" or video_mode == "ai_story_cinema"
        else "Speak like a playful, witty friend chatting naturally with expressive laughs, sighs, and quick conversational timing."
        if video_mode == "chat_whatsapp"
        else "Speak with crisp, punchy, motivational human energy — strong emphasis on key words and clean dramatic pauses."
        if video_mode == "kinetic_typo"
        else "Speak like an energetic, warm, natural Indian tech creator with vivid human cadence and genuine enthusiasm."
    )
    lang_hint = (
        "Language: natural everyday Hinglish (Hindi mixed smoothly with English words)."
        if lang == "hi"
        else "Language: crisp natural conversational English."
    )
    style_hint = (
        f"{mode_tone} {lang_hint} "
        "Perform inline emotion tags like [chuckles], [laughs], [excited], [whisper], [gasps], [sighs], [pause], [serious], [sad] genuinely like a real human — do NOT read the bracketed tags aloud."
    )
    chosen_voice = voice_name or VOICE_PRESETS.get(lang, VOICE_PRESETS["en"])["gemini"]
    payload = {
        "contents": [{"parts": [{"text": f"{style_hint}\n\nScript:\n{text}"}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {
                "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": chosen_voice}}
            },
        },
    }
    model, resp = gemini_client.generate_content(payload, TTS_MODELS, timeout=90)
    parts = resp.get("candidates", [{}])[0].get("content", {}).get("parts", [])
    for part in parts:
        inline = part.get("inlineData") or {}
        b64 = inline.get("data")
        if b64:
            mime = str(inline.get("mimeType") or "audio/wav")
            raw_bytes = base64.b64decode(b64)
            out_raw.write_bytes(raw_bytes)
            return {"engine": model, "voice": chosen_voice, "mime": mime, "bytes": len(raw_bytes)}
    raise RuntimeError(f"Gemini TTS ({model}) returned no inline audio data.")


async def _synth_edge_async(text: str, lang: str, out_mp3: Path) -> None:
    import edge_tts

    voice = VOICE_PRESETS.get(lang, VOICE_PRESETS["en"])["edge"]
    communicate = edge_tts.Communicate(text, voice=voice, rate="+8%")
    await communicate.save(str(out_mp3))


def synthesize_voice(
    script: str,
    lang: str,
    out_wav: Path,
    *,
    voice_name: str | None = None,
    video_mode: str = "motion_cards",
    mood: str = "cinematic_dark",
    prefer_edge: bool = False,
) -> dict[str, Any]:
    """Generate normalized 44.1kHz mono WAV + metadata with graceful failover."""
    out_wav.parent.mkdir(parents=True, exist_ok=True)
    tmp_raw = out_wav.with_suffix(".raw.wav")
    tmp_mp3 = out_wav.with_suffix(".edge.mp3")

    meta: dict[str, Any] = {}
    if not prefer_edge:
        try:
            meta = _synth_gemini(script, lang, tmp_raw, voice_name=voice_name, video_mode=video_mode, mood=mood)
            dur = _normalize_to_wav(tmp_raw, out_wav)
            tmp_raw.unlink(missing_ok=True)
            meta.update({"duration": round(dur, 3), "path": str(out_wav), "emotional": True})
            return meta
        except Exception as exc:
            meta = {"gemini_error": str(exc)[:300]}

    clean_text = _strip_tags_for_fallback(script)
    asyncio.run(_synth_edge_async(clean_text, lang, tmp_mp3))
    dur = _normalize_to_wav(tmp_mp3, out_wav)
    tmp_mp3.unlink(missing_ok=True)
    meta.update({
        "engine": "edge-tts",
        "voice": VOICE_PRESETS.get(lang, VOICE_PRESETS["en"])["edge"],
        "duration": round(dur, 3),
        "path": str(out_wav),
        "emotional": False,
    })
    return meta


def align_words_proportional(script: str, duration: float) -> list[dict[str, Any]]:
    """Estimate smooth per-word timing proportional to syllable/char weight + pauses."""
    clean = _strip_tags_for_fallback(script)
    raw_words = [w for w in clean.split() if w.strip()]
    if not raw_words:
        return []

    weights: list[float] = []
    for w in raw_words:
        base = max(1.0, len(re.sub(r"[^a-zA-Z0-9\u0900-\u097F]", "", w)) * 0.65)
        if w.endswith((".", "!", "?", "।")):
            base += 2.6
        elif w.endswith((",", ";", ":", "—", "...")):
            base += 1.3
        weights.append(base)

    total_w = sum(weights) or 1.0
    usable_dur = max(0.5, duration - 0.12)
    t = 0.06
    timed: list[dict[str, Any]] = []
    for w, wt in zip(raw_words, weights):
        seg = usable_dur * (wt / total_w)
        timed.append({"word": w, "start": round(t, 3), "end": round(t + seg, 3)})
        t += seg
    return timed


def try_whisper_align(wav_path: Path, script: str, duration: float) -> list[dict[str, Any]]:
    """Use faster-whisper for exact timestamps when installed (e.g. GitHub Actions), else proportional."""
    try:
        from faster_whisper import WhisperModel

        model = WhisperModel("tiny", device="cpu", compute_type="int8")
        segments, _ = model.transcribe(str(wav_path), word_timestamps=True)
        words: list[dict[str, Any]] = []
        for seg in segments:
            for wd in seg.words or []:
                token = (wd.word or "").strip()
                if token:
                    words.append({"word": token, "start": round(float(wd.start), 3), "end": round(float(wd.end), 3)})
        if len(words) >= 4:
            return words
    except Exception:
        pass
    return align_words_proportional(script, duration)
