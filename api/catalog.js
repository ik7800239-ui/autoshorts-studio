import { cors, json } from "./_lib/core.js";

// 42 curated API gateways connecting to 10,000+ OpenRouter & HuggingFace Hub models
const CURATED_PROVIDERS = [
  { name: "Google AI Studio (Gemini)", slug: "gemini", base_url: "https://generativelanguage.googleapis.com/v1beta/openai", kind: "gemini", hint: "gemini-3.5-flash-lite, 3.8-tts" },
  { name: "OpenRouter", slug: "openrouter", base_url: "https://openrouter.ai/api/v1", kind: "openrouter", hint: "490+ models (free & paid)" },
  { name: "HuggingFace Inference", slug: "huggingface", base_url: "https://router.huggingface.co/v1", kind: "openai_compatible", hint: "10,000+ open models" },
  { name: "Groq", slug: "groq", base_url: "https://api.groq.com/openai/v1", kind: "openai_compatible", hint: "Ultra-fast Llama & Qwen" },
  { name: "OpenAI", slug: "openai", base_url: "https://api.openai.com/v1", kind: "openai_compatible", hint: "GPT-4.1, GPT-4o, o3-mini" },
  { name: "Anthropic Claude", slug: "claude", base_url: "https://api.anthropic.com/v1", kind: "anthropic", hint: "Claude Sonnet & Haiku" },
  { name: "DeepSeek", slug: "deepseek", base_url: "https://api.deepseek.com/v1", kind: "openai_compatible", hint: "deepseek-chat, reasoner" },
  { name: "Mistral AI", slug: "mistral", base_url: "https://api.mistral.ai/v1", kind: "openai_compatible", hint: "Mistral Large, Small, Codestral" },
  { name: "xAI Grok", slug: "xai", base_url: "https://api.x.ai/v1", kind: "openai_compatible", hint: "grok-3, grok-3-mini" },
  { name: "Perplexity", slug: "perplexity", base_url: "https://api.perplexity.ai", kind: "openai_compatible", hint: "Sonar web-search LLM" },
  { name: "NVIDIA NIM", slug: "nvidia", base_url: "https://integrate.api.nvidia.com/v1", kind: "openai_compatible", hint: "Free GPU endpoints" },
  { name: "Together AI", slug: "together", base_url: "https://api.together.xyz/v1", kind: "openai_compatible", hint: "Llama, Qwen, Flux" },
  { name: "Fireworks AI", slug: "fireworks", base_url: "https://api.fireworks.ai/inference/v1", kind: "openai_compatible", hint: "Fast serverless LLMs" },
  { name: "Cerebras", slug: "cerebras", base_url: "https://api.cerebras.ai/v1", kind: "openai_compatible", hint: "2000+ tok/sec inference" },
  { name: "SambaNova", slug: "sambanova", base_url: "https://api.sambanova.ai/v1", kind: "openai_compatible", hint: "Fast free Llama 3.3" },
  { name: "Cohere", slug: "cohere", base_url: "https://api.cohere.com/compatibility/v1", kind: "openai_compatible", hint: "Command R/A" },
  { name: "Cloudflare Workers AI", slug: "cloudflare", base_url: "https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID/ai/v1", kind: "openai_compatible", hint: "Free daily neurons" },
  { name: "SiliconFlow", slug: "siliconflow", base_url: "https://api.siliconflow.cn/v1", kind: "openai_compatible", hint: "Qwen, DeepSeek, Wan" },
  { name: "Nebius Studio", slug: "nebius", base_url: "https://api.studio.nebius.ai/v1", kind: "openai_compatible", hint: "EU open-weight GPUs" },
  { name: "Hyperbolic", slug: "hyperbolic", base_url: "https://api.hyperbolic.xyz/v1", kind: "openai_compatible", hint: "Low-cost GPU models" },
  { name: "DeepInfra", slug: "deepinfra", base_url: "https://api.deepinfra.com/v1/openai", kind: "openai_compatible", hint: "Serverless open LLMs" },
  { name: "Novita AI", slug: "novita", base_url: "https://api.novita.ai/v3/openai", kind: "openai_compatible", hint: "LLM + image + video" },
  { name: "GitHub Models", slug: "ghmodels", base_url: "https://models.inference.ai.azure.com", kind: "openai_compatible", hint: "Free w/ GitHub PAT" },
  { name: "Azure OpenAI", slug: "azure", base_url: "https://YOUR_RESOURCE.openai.azure.com/openai/v1", kind: "openai_compatible", hint: "Enterprise GPT" },
  { name: "Alibaba DashScope (Qwen)", slug: "qwen", base_url: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1", kind: "openai_compatible", hint: "Qwen Max, Coder, VL" },
  { name: "Zhipu AI (GLM)", slug: "zhipu", base_url: "https://open.bigmodel.cn/api/paas/v4", kind: "openai_compatible", hint: "GLM-4-Flash free" },
  { name: "Moonshot (Kimi)", slug: "moonshot", base_url: "https://api.moonshot.cn/v1", kind: "openai_compatible", hint: "Long-context Kimi" },
  { name: "01.AI (Yi)", slug: "yi", base_url: "https://api.lingyiwanwu.com/v1", kind: "openai_compatible", hint: "Yi-Lightning" },
  { name: "MiniMax", slug: "minimax", base_url: "https://api.minimax.chat/v1", kind: "openai_compatible", hint: "Text, speech & video" },
  { name: "AI21 Labs (Jamba)", slug: "ai21", base_url: "https://api.ai21.com/studio/v1", kind: "openai_compatible", hint: "Jamba long-context" },
  { name: "Chutes AI", slug: "chutes", base_url: "https://llm.chutes.ai/v1", kind: "openai_compatible", hint: "Serverless open weights" },
  { name: "Featherless AI", slug: "featherless", base_url: "https://api.featherless.ai/v1", kind: "openai_compatible", hint: "4,000+ HF models" },
  { name: "Requesty", slug: "requesty", base_url: "https://router.requesty.ai/v1", kind: "openrouter", hint: "Multi-LLM router" },
  { name: "Vercel AI Gateway", slug: "vercel-ai", base_url: "https://ai-gateway.vercel.sh/v1", kind: "openrouter", hint: "Unified model gateway" },
  { name: "Glhf / OpenAI-Proxy", slug: "glhf", base_url: "https://glhf.chat/api/openai/v1", kind: "openai_compatible", hint: "Any HF model API" },
  { name: "Lepton AI", slug: "lepton", base_url: "https://llama3-3-70b.lepton.run/api/v1", kind: "openai_compatible", hint: "Fast open endpoints" },
  { name: "Kluster AI", slug: "kluster", base_url: "https://api.kluster.ai/v1", kind: "openai_compatible", hint: "Batch & realtime LLM" },
  { name: "ElevenLabs (Voice)", slug: "elevenlabs", base_url: "https://api.elevenlabs.io/v1", kind: "tts", hint: "Emotional voice AI" },
  { name: "Fal.ai (Image/Video)", slug: "fal", base_url: "https://fal.run", kind: "video", hint: "Kling, LTX, Flux" },
  { name: "Replicate (Image/Video)", slug: "replicate", base_url: "https://api.replicate.com/v1", kind: "video", hint: "Wan 2.1, Flux, SDXL" },
  { name: "Ollama Local", slug: "ollama", base_url: "http://127.0.0.1:11434/v1", kind: "custom", hint: "Self-hosted PC models" },
  { name: "LM Studio Local", slug: "lmstudio", base_url: "http://127.0.0.1:1234/v1", kind: "custom", hint: "Local GGUF server" },
];

let cache = { at: 0, models: [] };

async function fetchHfBatch(params) {
  try {
    const r = await fetch(`https://huggingface.co/api/models?${params}`, {
      signal: AbortSignal.timeout(7000),
    });
    if (!r.ok) return [];
    const list = await r.json();
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function loadBaseCatalog() {
  if (cache.models.length && Date.now() - cache.at < 15 * 60 * 1000) return cache.models;
  const models = [];
  const seen = new Set();

  // 1) All live OpenRouter models (~490+)
  try {
    const r = await fetch("https://openrouter.ai/api/v1/models", { signal: AbortSignal.timeout(8000) });
    if (r.ok) {
      const data = await r.json();
      for (const m of data.data || []) {
        const id = String(m.id || "");
        if (!id || seen.has(`or:${id}`)) continue;
        seen.add(`or:${id}`);
        models.push({
          id,
          name: m.name || id,
          provider: id.split("/")[0] || "openrouter",
          base_url: "https://openrouter.ai/api/v1",
          source: "openrouter",
          category: "llm",
          context: m.context_length || 0,
          free: String(m.pricing?.prompt || "1") === "0",
        });
      }
    }
  } catch {}

  // 2) Top HuggingFace Hub models across LLM, Image, Video & TTS
  const hfTasks = [
    ["text-generation", "llm", 250],
    ["text-to-image", "image", 60],
    ["text-to-video", "video", 40],
    ["text-to-speech", "audio", 40],
  ];
  const batches = await Promise.all(
    hfTasks.map(([tag, cat, lim]) =>
      fetchHfBatch(`pipeline_tag=${tag}&sort=downloads&direction=-1&limit=${lim}`).then((rows) => ({ rows, cat }))
    )
  );
  for (const { rows, cat } of batches) {
    for (const m of rows) {
      const id = String(m.id || "");
      if (!id || seen.has(`hf:${id}`)) continue;
      seen.add(`hf:${id}`);
      models.push({
        id,
        name: id,
        provider: id.split("/")[0] || "huggingface",
        base_url: "https://router.huggingface.co/v1",
        source: "huggingface",
        category: cat,
        downloads: m.downloads || 0,
        free: true,
      });
    }
  }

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
  const cat = (url.searchParams.get("cat") || "all").trim().toLowerCase();
  const offset = Math.max(0, Number(url.searchParams.get("offset") || 0));
  const limit = Math.min(120, Math.max(12, Number(url.searchParams.get("limit") || 48)));

  let models = await loadBaseCatalog();

  // Live deep search into HuggingFace's 100,000+ model Hub whenever user types a query
  if (q && q.length >= 2) {
    const extraHf = await fetchHfBatch(`search=${encodeURIComponent(q)}&sort=downloads&direction=-1&limit=80`);
    const existing = new Set(models.map((m) => m.id));
    const merged = [...models];
    for (const m of extraHf) {
      const id = String(m.id || "");
      if (!id || existing.has(id)) continue;
      existing.add(id);
      const tag = String(m.pipeline_tag || "");
      const mCat = tag.includes("image") ? "image" : tag.includes("video") ? "video" : tag.includes("speech") || tag.includes("audio") ? "audio" : "llm";
      merged.push({
        id,
        name: id,
        provider: id.split("/")[0] || "huggingface",
        base_url: "https://router.huggingface.co/v1",
        source: "huggingface",
        category: mCat,
        downloads: m.downloads || 0,
        free: true,
      });
    }
    models = merged;
  }

  let filtered = q
    ? models.filter((m) => `${m.id} ${m.name} ${m.provider} ${m.source}`.toLowerCase().includes(q))
    : models;

  if (cat === "free") filtered = filtered.filter((m) => m.free);
  else if (cat !== "all") filtered = filtered.filter((m) => m.category === cat);

  const filteredProviders = q
    ? CURATED_PROVIDERS.filter((p) => `${p.name} ${p.slug} ${p.hint}`.toLowerCase().includes(q))
    : CURATED_PROVIDERS;

  return json(res, 200, {
    ok: true,
    note: "42 API provider gateways + live OpenRouter (~490 models) + searchable HuggingFace Hub (100,000+ models index).",
    providers: filteredProviders,
    total_live_models: filtered.length,
    hub_index_hint: "10,000+",
    offset,
    limit,
    models: filtered.slice(offset, offset + limit),
  });
}
