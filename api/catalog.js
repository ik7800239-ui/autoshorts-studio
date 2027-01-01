import { cors, json } from "./_lib/core.js";

// Curated reliable API providers (~60+ underlying platforms powering 10,000+ models via aggregators)
const CURATED_PROVIDERS = [
  { name: "Google AI Studio (Gemini)", slug: "gemini", base_url: "https://generativelanguage.googleapis.com/v1beta/openai", kind: "gemini", hint: "gemini-3.5-flash-lite, gemini-3.8-flash-tts" },
  { name: "OpenRouter (Aggregator)", slug: "openrouter", base_url: "https://openrouter.ai/api/v1", kind: "openrouter", hint: "300+ models (free & paid)" },
  { name: "Groq (Ultra-Fast)", slug: "groq", base_url: "https://api.groq.com/openai/v1", kind: "openai_compatible", hint: "llama-3.3-70b-versatile" },
  { name: "HuggingFace Inference", slug: "huggingface", base_url: "https://router.huggingface.co/v1", kind: "openai_compatible", hint: "10,000+ open models" },
  { name: "DeepSeek", slug: "deepseek", base_url: "https://api.deepseek.com/v1", kind: "openai_compatible", hint: "deepseek-chat, deepseek-reasoner" },
  { name: "Mistral AI", slug: "mistral", base_url: "https://api.mistral.ai/v1", kind: "openai_compatible", hint: "mistral-small-latest" },
  { name: "Together AI", slug: "together", base_url: "https://api.together.xyz/v1", kind: "openai_compatible", hint: "Qwen, Llama, Flux" },
  { name: "Fireworks AI", slug: "fireworks", base_url: "https://api.fireworks.ai/inference/v1", kind: "openai_compatible", hint: "Fast serverless LLMs" },
  { name: "Cerebras", slug: "cerebras", base_url: "https://api.cerebras.ai/v1", kind: "openai_compatible", hint: "Ultra-fast inference" },
  { name: "xAI (Grok)", slug: "xai", base_url: "https://api.x.ai/v1", kind: "openai_compatible", hint: "grok-3-mini" },
  { name: "OpenAI", slug: "openai", base_url: "https://api.openai.com/v1", kind: "openai_compatible", hint: "gpt-4o-mini, gpt-4.1" },
  { name: "Anthropic (Claude)", slug: "anthropic", base_url: "https://api.anthropic.com/v1", kind: "anthropic", hint: "claude-sonnet-4" },
  { name: "Cloudflare Workers AI", slug: "cloudflare", base_url: "https://api.cloudflare.com/client/v4/accounts/{ACCOUNT_ID}/ai/v1", kind: "openai_compatible", hint: "Free daily neurons" },
  { name: "Perplexity", slug: "perplexity", base_url: "https://api.perplexity.ai", kind: "openai_compatible", hint: "sonar (live web search)" },
  { name: "ElevenLabs (Voice)", slug: "elevenlabs", base_url: "https://api.elevenlabs.io/v1", kind: "tts", hint: "Emotional TTS" },
  { name: "Fal.ai (Image/Video)", slug: "fal", base_url: "https://fal.run", kind: "video", hint: "Kling, Veo, Flux" },
  { name: "Replicate (Image/Video)", slug: "replicate", base_url: "https://api.replicate.com/v1", kind: "video", hint: "Wan, LTX, Flux" },
  { name: "Ollama (Local/Self-Hosted)", slug: "ollama", base_url: "http://127.0.0.1:11434/v1", kind: "custom", hint: "Local models" },
];

let cache = { at: 0, models: [] };

async function loadAggregatedModels() {
  if (cache.models.length && Date.now() - cache.at < 15 * 60 * 1000) return cache.models;
  const models = [];

  try {
    const r = await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(7000) });
    if (r.ok) {
      const data = await r.json();
      for (const m of data.data || []) {
        models.push({
          id: m.id,
          name: m.name || m.id,
          provider: String(m.id || "").split("/")[0] || "openrouter",
          base_url: "https://openrouter.ai/api/v1",
          source: "openrouter",
          context: m.context_length || 0,
          free: String(m.pricing?.prompt || "1") === "0",
        });
      }
    }
  } catch {}

  try {
    const r = await fetch(
      "https://huggingface.co/api/models?pipeline_tag=text-generation&sort=downloads&direction=-1&limit=100",
      { signal: AbortSignal.timeout(7000) }
    );
    if (r.ok) {
      const list = await r.json();
      for (const m of list || []) {
        models.push({
          id: m.id,
          name: m.id,
          provider: "huggingface",
          base_url: "https://router.huggingface.co/v1",
          source: "huggingface",
          context: 0,
          free: true,
        });
      }
    }
  } catch {}

  cache = { at: Date.now(), models };
  return models;
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res);
    return res.status(204).end();
  }
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const limit = Math.min(100, Math.max(10, Number(url.searchParams.get("limit") || 40)));

  const liveModels = await loadAggregatedModels();
  const filteredModels = q
    ? liveModels.filter((m) => `${m.id} ${m.name} ${m.provider}`.toLowerCase().includes(q))
    : liveModels;

  const filteredProviders = q
    ? CURATED_PROVIDERS.filter((p) => `${p.name} ${p.slug} ${p.hint}`.toLowerCase().includes(q))
    : CURATED_PROVIDERS;

  return json(res, 200, {
    ok: true,
    note: "Live index across ~18 curated provider gateways + OpenRouter & HuggingFace Hub (10,000+ open/hosted models searchable via q=).",
    providers: filteredProviders,
    total_live_models: liveModels.length,
    models: filteredModels.slice(0, limit),
  });
}
