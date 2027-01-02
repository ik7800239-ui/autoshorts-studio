import { cors, json, readBody, requireUser } from "./_lib/core.js";

const TTS_MODELS = [
  "gemini-3.8-flash-tts",
  "gemini-3.8-flash-lite-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-2.5-flash-preview-tts",
];

function pcmToWavBase64(pcmBuf, sampleRate = 24000, channels = 1, bitsPerSample = 16) {
  const byteRate = sampleRate * channels * (bitsPerSample / 8);
  const blockAlign = channels * (bitsPerSample / 8);
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcmBuf.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcmBuf.length, 40);
  return Buffer.concat([header, pcmBuf]).toString("base64");
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res);
    return res.status(204).end();
  }
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "POST only" });

  const user = await requireUser(req);
  if (!user) return json(res, 401, { ok: false, error: "Firebase Sign-In required." });

  try {
    const body = await readBody(req);
    const rawText = String(body.text || "").replace(/\*\*|`/g, "").trim().slice(0, 1200);
    const apiKey = String(body.api_key || "").trim();
    const voiceName = String(body.voice_name || "Puck").trim() || "Puck";
    const lang = String(body.lang || "hi").toLowerCase();
    const mood = String(body.mood || "warm").toLowerCase();

    if (!rawText) return json(res, 400, { ok: false, error: "Empty text." });
    if (!apiKey) {
      return json(res, 400, {
        ok: false,
        error: "GEMINI_KEY_REQUIRED",
        message: "Insaanon jaisi emotional voice ke liye AI Providers mein Google Gemini API key add karo (robotic TTS use nahi hota).",
      });
    }

    const stylePrompt =
      lang === "en"
        ? `Speak like a real, warm, expressive human friend (${mood} tone). Naturally convey emotion, laughs, sighs, gasps, sadness, excitement, and breathing pauses — never sound robotic, and never read bracketed tags aloud.`
        : `Ek asli insaan ki tarah natural warm Hinglish mein baat karo (${mood} tone). Zarurat ke hisaab se hasna [chuckles]/[laughs], rona/udasi [sad]/[sighs], hairani [gasps], whisper aur natural pause genuinely feel karao — bilkul robotic mat lagna aur bracket tags mat padhna.`;

    const payload = {
      contents: [{ parts: [{ text: `${stylePrompt}\n\nSpeak:\n${rawText}` }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName } },
        },
      },
    };

    let lastErr = "No TTS model available.";
    for (const model of TTS_MODELS) {
      try {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(25000),
          }
        );
        if (!r.ok) {
          lastErr = `HTTP ${r.status} on ${model}`;
          continue;
        }
        const data = await r.json();
        const part = (data?.candidates?.[0]?.content?.parts || []).find((p) => p?.inlineData?.data);
        if (!part) {
          lastErr = `No audio returned by ${model}`;
          continue;
        }
        const mime = String(part.inlineData.mimeType || "audio/L16;rate=24000");
        const buf = Buffer.from(part.inlineData.data, "base64");
        if (/audio\/wav|audio\/mpeg|audio\/mp3|audio\/ogg/i.test(mime)) {
          return json(res, 200, {
            ok: true,
            engine: model,
            voice: voiceName,
            mimeType: mime.split(";")[0],
            audio_base64: buf.toString("base64"),
          });
        }
        const rateMatch = mime.match(/rate=(\d+)/i);
        const sr = rateMatch ? Number(rateMatch[1]) : 24000;
        return json(res, 200, {
          ok: true,
          engine: model,
          voice: voiceName,
          mimeType: "audio/wav",
          audio_base64: pcmToWavBase64(buf, sr),
        });
      } catch (e) {
        lastErr = String(e.message || e).slice(0, 140);
      }
    }

    return json(res, 502, { ok: false, error: "TTS_FAILED", message: lastErr });
  } catch (err) {
    return json(res, 500, { ok: false, error: String(err.message || err).slice(0, 200) });
  }
}
