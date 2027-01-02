/* AutoShorts Studio v4 — Clean Gemini-Style UI + Firebase Auth (jarvis-8381b) + Brand SVG Logos */
(() => {
  "use strict";

  const PASS_SHA256 = "f735b7a9b71b45617f16c855d4aa6074d96431e8d65fc7a78cf75a38e9793c1b";
  const CFG = window.AUTOSHORTS_CONFIG || {};
  const API_BASE = (CFG.apiBaseUrl || "").replace(/\/$/, "");
  const DEFAULT_GOOGLE_CID = CFG.googleOAuthClientId || "";
  const DEFAULT_META_ID = CFG.metaAppId || "";
  const DEFAULT_TIKTOK_KEY = CFG.tiktokClientKey || "";
  const SESSION_KEY = "autoshorts_v5_pass_session";
  const ACTIONS_URL = `https://github.com/${CFG.githubRepo || "ik7800239-ui/autoshorts-studio"}/actions/workflows/daily_pipeline.yml`;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Crisp official-style vector SVG brand logos (no emojis / plain letters)
  const LOGOS = {
    gemini: `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 2c.5 5.4 4.6 9.5 10 10-5.4.5-9.5 4.6-10 10-.5-5.4-4.6-9.5-10-10 5.4-.5 9.5-4.6 10-10z" fill="#4285F4"/></svg>`,
    openai: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#10A37F" stroke-width="1.9"><circle cx="12" cy="12" r="4"/><path d="M12 2a5 5 0 0 1 4.3 2.5M20.6 7A5 5 0 0 1 19 13.8M20.6 17a5 5 0 0 1-6.8 1.9M12 22a5 5 0 0 1-4.3-2.5M3.4 17A5 5 0 0 1 5 10.2M3.4 7a5 5 0 0 1 6.8-1.9"/></svg>`,
    claude: `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 2l2.1 6.4L20.5 6l-4.2 5.4L22 14l-6.6 1.2L17 22l-5-4.5L7 22l1.6-6.8L2 14l5.7-2.6L3.5 6l6.4 2.4L12 2z" fill="#D97757"/></svg>`,
    openrouter: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#6366F1" stroke-width="2"><circle cx="5" cy="12" r="2.2"/><circle cx="19" cy="6" r="2.2"/><circle cx="19" cy="18" r="2.2"/><path d="M7.2 11.2 16.8 6.8M7.2 12.8l9.6 4.4"/></svg>`,
    groq: `<svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="3" width="18" height="18" rx="5" fill="#F55036"/><path d="M8.5 12h7M12 8.5v7" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    huggingface: `<svg viewBox="0 0 24 24" width="20" height="20"><circle cx="12" cy="12" r="9.5" fill="#FFD21E"/><circle cx="9" cy="10" r="1.4" fill="#1F1F1F"/><circle cx="15" cy="10" r="1.4" fill="#1F1F1F"/><path d="M8.5 14.2c1 1.6 2.2 2.3 3.5 2.3s2.5-.7 3.5-2.3" stroke="#1F1F1F" stroke-width="1.8" fill="none" stroke-linecap="round"/></svg>`,
    deepseek: `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 13c2-4.5 6-7 10.5-6.5 2.8.3 5 2 6.5 4.5-2.4.8-3.8 2.4-5.2 4.3-2 2.6-5.2 3.7-8.4 2.7C5.4 17.3 3.2 15.1 4 13z" fill="#4D6BFE"/><circle cx="13.5" cy="11" r="1.2" fill="#fff"/></svg>`,
    mistral: `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M3 5h4v4H3zM17 5h4v4h-4z" fill="#FA520F"/><path d="M3 9h8v4H3zM13 9h8v4h-8z" fill="#FF8205"/><path d="M3 13h4v6H3zM10 13h4v6h-4zM17 13h4v6h-4z" fill="#FFB800"/></svg>`,
    xai: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 20 14 4M10 14l10 6M4 4l6 6"/></svg>`,
    perplexity: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#20808D" stroke-width="1.9"><path d="M12 2v20M5 6l7 6 7-6M5 18l7-6 7 6M5 6v12M19 6v12"/></svg>`,
    cloudflare: `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M6.5 17.5h11.3a3.2 3.2 0 0 0 .5-6.4A5 5 0 0 0 8.8 9.7a3.8 3.8 0 0 0-2.3 7.8z" fill="#F38020"/></svg>`,
    elevenlabs: `<svg viewBox="0 0 24 24" width="20" height="20"><rect x="7" y="4" width="3.5" height="16" rx="1" fill="currentColor"/><rect x="13.5" y="4" width="3.5" height="16" rx="1" fill="currentColor"/></svg>`,
    fal: `<svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="3" width="18" height="18" rx="4" fill="#6D28D9"/><path d="M8 16L12 7l4 9h-2.4l-1.6-4-1.6 4H8z" fill="#fff"/></svg>`,
    replicate: `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 4h16v3.2H7.2V20H4V4zm6.4 6.4H20v3.2h-6.4V20h-3.2v-9.6zm6.4 6.4H20V20h-3.2v-3.2z" fill="#1F1F1F"/></svg>`,
    ollama: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="14" rx="6" ry="7"/><path d="M8.5 8 7.5 4M15.5 8l1-4"/><circle cx="10" cy="13" r=".9" fill="currentColor"/><circle cx="14" cy="13" r=".9" fill="currentColor"/></svg>`,
    nvidia: `<svg viewBox="0 0 24 24" width="20" height="20"><rect x="2" y="4" width="20" height="16" rx="4" fill="#76B900"/><path d="M7 14c1.5-3.2 4.3-4.6 7.5-3.8 1.5.4 2.4 1.6 2.5 2.8-.9-.8-2-1.1-3.2-.8-1.8.4-3 1.7-3.4 3.3C9 15.2 7.8 14.8 7 14z" fill="#fff"/></svg>`,
    together: `<svg viewBox="0 0 24 24" width="20" height="20"><circle cx="9" cy="12" r="5" fill="#0F6FFF" opacity=".88"/><circle cx="15" cy="12" r="5" fill="#22C55E" opacity=".78"/></svg>`,
    fireworks: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#F97316" stroke-width="2" stroke-linecap="round"><path d="M12 3v5M12 16v5M4.5 7.5l3.5 2M16 14.5l3.5 2M19.5 7.5l-3.5 2M8 14.5l-3.5 2"/><circle cx="12" cy="12" r="2" fill="#F97316"/></svg>`,
    cerebras: `<svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="3" width="18" height="18" rx="5" fill="#FF5A1F"/><path d="M7 12h10M12 7v10" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="#fff"/></svg>`,
    sambanova: `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 16 10 6l4 7 6-9" fill="none" stroke="#EA580C" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    cohere: `<svg viewBox="0 0 24 24" width="20" height="20"><circle cx="9" cy="9" r="4" fill="#39594D"/><circle cx="16" cy="10" r="3" fill="#D18EE2"/><rect x="6" y="14" width="12" height="5" rx="2.5" fill="#FF7759"/></svg>`,
    siliconflow: `<svg viewBox="0 0 24 24" width="20" height="20"><rect x="4" y="4" width="16" height="16" rx="4" fill="#5B21B6"/><path d="M8 9h8M8 12h5M8 15h8" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`,
    nebius: `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M5 17V7l7 10 7-10v10" fill="none" stroke="#0EA5E9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    hyperbolic: `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M4 6c5 6 11 6 16 0M4 18c5-6 11-6 16 0" fill="none" stroke="#6366F1" stroke-width="2.3" stroke-linecap="round"/></svg>`,
    deepinfra: `<svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="5" width="18" height="4.5" rx="2" fill="#2563EB"/><rect x="3" y="10.5" width="14" height="4.5" rx="2" fill="#3B82F6"/><rect x="3" y="16" width="10" height="3.5" rx="1.7" fill="#60A5FA"/></svg>`,
    novita: `<svg viewBox="0 0 24 24" width="20" height="20"><polygon points="12,3 21,19 3,19" fill="#10B981"/><polygon points="12,9 16.5,17 7.5,17" fill="#fff"/></svg>`,
    ghmodels: `<svg viewBox="0 0 24 24" width="20" height="20"><circle cx="12" cy="12" r="9.5" fill="#24292F"/><path d="M9 17.5v-2.2c-2 .4-2.5-.9-2.5-.9-.3-.8-.8-1-.8-1-.7-.5.1-.5.1-.5.7.1 1.1.8 1.1.8.6 1.1 1.7.8 2.1.6.1-.5.3-.8.5-1-1.7-.2-3.4-.8-3.4-3.7 0-.8.3-1.5.8-2-.1-.2-.3-1 .1-2 0 0 .6-.2 2 .8a6.8 6.8 0 0 1 3.6 0c1.4-1 2-.8 2-.8.4 1 .2 1.8.1 2 .5.5.8 1.2.8 2 0 2.9-1.7 3.5-3.4 3.7.3.2.5.7.5 1.5v2.3" fill="none" stroke="#fff" stroke-width="1.2"/></svg>`,
    azure: `<svg viewBox="0 0 24 24" width="20" height="20"><path d="M13 3 4 19h5l5.5-9.5L18 19h2L13 3z" fill="#0078D4"/></svg>`,
    lmstudio: `<svg viewBox="0 0 24 24" width="20" height="20"><rect x="3" y="4" width="18" height="16" rx="4" fill="#4F46E5"/><path d="M8 9v6h4M14 9l3 3-3 3" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    custom: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#1A73E8" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>`,
    youtube: `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="2" y="5" width="20" height="14" rx="4" fill="#FF0000"/><path d="m10 9 5.5 3-5.5 3V9z" fill="#fff"/></svg>`,
    gdrive: `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M8.2 3h7.6l6.2 10.7-3.8 6.6H5.8L2 13.7 8.2 3z" fill="none"/><path d="M8.2 3h7.6l6.2 10.7h-7.6L8.2 3z" fill="#FBBC05"/><path d="M8.2 3 2 13.7l3.8 6.6L12 9.6 8.2 3z" fill="#34A853"/><path d="M14.4 13.7H22l-3.8 6.6H5.8l3.8-6.6h4.8z" fill="#4285F4"/></svg>`,
    instagram: `<svg viewBox="0 0 24 24" width="22" height="22"><defs><linearGradient id="igG" x1="0" y1="24" x2="24" y2="0"><stop stop-color="#FEDA75"/><stop offset=".35" stop-color="#FA7E1E"/><stop offset=".65" stop-color="#D62976"/><stop offset="1" stop-color="#4F5BD5"/></linearGradient></defs><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="url(#igG)"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="#fff" stroke-width="2"/><circle cx="17.2" cy="6.8" r="1.2" fill="#fff"/></svg>`,
    facebook: `<svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="12" r="10" fill="#1877F2"/><path d="M13.3 22v-8.4h2.8l.4-3.3h-3.2V8.2c0-.95.26-1.6 1.63-1.6h1.74V3.64c-.3-.04-1.33-.13-2.53-.13-2.5 0-4.22 1.53-4.22 4.33v2.46H7.1v3.3h2.82V22h3.38z" fill="#fff"/></svg>`,
    tiktok: `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="2" y="2" width="20" height="20" rx="5" fill="#111"/><path d="M14.5 6.2c.6 1.5 1.9 2.5 3.5 2.7v2.4a6 6 0 0 1-3.5-1.1v4.7a4.2 4.2 0 1 1-4.2-4.2c.3 0 .6 0 .9.1v2.5a1.8 1.8 0 1 0 1 1.6V6.2h2.3z" fill="#fff"/></svg>`,
  };

  const PROVIDER_BRANDS = [
    { key: "gemini", name: "Google Gemini", hint: "TTS + Flash LLM", base: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-3.5-flash-lite" },
    { key: "openai", name: "OpenAI", hint: "GPT-4.1, GPT-4o", base: "https://api.openai.com/v1", model: "gpt-4o-mini" },
    { key: "claude", name: "Anthropic Claude", hint: "Sonnet, Haiku", base: "https://api.anthropic.com/v1", model: "claude-sonnet-4" },
    { key: "openrouter", name: "OpenRouter", hint: "300+ models", base: "https://openrouter.ai/api/v1", model: "meta-llama/llama-3.3-70b-instruct:free" },
    { key: "groq", name: "Groq", hint: "Ultra-fast LLM", base: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile" },
    { key: "huggingface", name: "HuggingFace", hint: "10,000+ open", base: "https://router.huggingface.co/v1", model: "Qwen/Qwen2.5-72B-Instruct" },
    { key: "deepseek", name: "DeepSeek", hint: "Chat & Reasoner", base: "https://api.deepseek.com/v1", model: "deepseek-chat" },
    { key: "mistral", name: "Mistral AI", hint: "Fast open models", base: "https://api.mistral.ai/v1", model: "mistral-small-latest" },
    { key: "xai", name: "xAI Grok", hint: "Grok models", base: "https://api.x.ai/v1", model: "grok-3-mini" },
    { key: "perplexity", name: "Perplexity", hint: "Live web search", base: "https://api.perplexity.ai", model: "sonar" },
    { key: "cloudflare", name: "Cloudflare AI", hint: "Flux + Workers", base: "https://api.cloudflare.com/client/v4/accounts/ACCOUNT_ID/ai/v1", model: "@cf/meta/llama-3.1-8b-instruct" },
    { key: "elevenlabs", name: "ElevenLabs", hint: "Emotional voice", base: "https://api.elevenlabs.io/v1", model: "eleven_multilingual_v2" },
    { key: "fal", name: "Fal.ai", hint: "LTX, Kling, Flux", base: "https://fal.run", model: "fal-ai/ltx-video" },
    { key: "replicate", name: "Replicate", hint: "Video & image", base: "https://api.replicate.com/v1", model: "wan-ai/wan2.1" },
    { key: "ollama", name: "Ollama Local", hint: "Self-hosted", base: "http://127.0.0.1:11434/v1", model: "llama3.2" },
    { key: "nvidia", name: "NVIDIA NIM", hint: "Free GPU models", base: "https://integrate.api.nvidia.com/v1", model: "meta/llama-3.3-70b-instruct" },
    { key: "together", name: "Together AI", hint: "Fast open LLMs", base: "https://api.together.xyz/v1", model: "meta-llama/Llama-3.3-70B-Instruct-Turbo" },
    { key: "fireworks", name: "Fireworks AI", hint: "Ultra-fast inference", base: "https://api.fireworks.ai/inference/v1", model: "accounts/fireworks/models/llama-v3p3-70b-instruct" },
    { key: "cerebras", name: "Cerebras", hint: "2000+ tok/sec", base: "https://api.cerebras.ai/v1", model: "llama-3.3-70b" },
    { key: "sambanova", name: "SambaNova", hint: "Free fast Llama", base: "https://api.sambanova.ai/v1", model: "Meta-Llama-3.3-70B-Instruct" },
    { key: "cohere", name: "Cohere", hint: "Command R/A", base: "https://api.cohere.com/compatibility/v1", model: "command-r-plus" },
    { key: "siliconflow", name: "SiliconFlow", hint: "Qwen, DeepSeek", base: "https://api.siliconflow.cn/v1", model: "Qwen/Qwen2.5-72B-Instruct" },
    { key: "nebius", name: "Nebius Studio", hint: "Open weights EU", base: "https://api.studio.nebius.ai/v1", model: "meta-llama/Meta-Llama-3.1-70B-Instruct" },
    { key: "hyperbolic", name: "Hyperbolic", hint: "Affordable GPUs", base: "https://api.hyperbolic.xyz/v1", model: "meta-llama/Llama-3.3-70B-Instruct" },
    { key: "deepinfra", name: "DeepInfra", hint: "Fast serverless", base: "https://api.deepinfra.com/v1/openai", model: "meta-llama/Llama-3.3-70B-Instruct" },
    { key: "novita", name: "Novita AI", hint: "LLM + media", base: "https://api.novita.ai/v3/openai", model: "meta-llama/llama-3.3-70b-instruct" },
    { key: "ghmodels", name: "GitHub Models", hint: "Free w/ GH PAT", base: "https://models.inference.ai.azure.com", model: "gpt-4o-mini" },
    { key: "azure", name: "Azure OpenAI", hint: "Enterprise GPT", base: "https://YOUR_RESOURCE.openai.azure.com/openai/v1", model: "gpt-4o-mini" },
    { key: "qwen", name: "Alibaba Qwen", hint: "Qwen Max & Coder", base: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1", model: "qwen-max" },
    { key: "zhipu", name: "Zhipu GLM", hint: "GLM-4-Flash free", base: "https://open.bigmodel.cn/api/paas/v4", model: "glm-4-flash" },
    { key: "moonshot", name: "Moonshot Kimi", hint: "Long-context Kimi", base: "https://api.moonshot.cn/v1", model: "moonshot-v1-32k" },
    { key: "yi", name: "01.AI Yi", hint: "Yi-Lightning", base: "https://api.lingyiwanwu.com/v1", model: "yi-lightning" },
    { key: "minimax", name: "MiniMax", hint: "Text, Voice & Video", base: "https://api.minimax.chat/v1", model: "abab6.5s-chat" },
    { key: "ai21", name: "AI21 Jamba", hint: "Long context", base: "https://api.ai21.com/studio/v1", model: "jamba-1.5-mini" },
    { key: "chutes", name: "Chutes AI", hint: "Open-weight API", base: "https://llm.chutes.ai/v1", model: "deepseek-ai/DeepSeek-V3" },
    { key: "featherless", name: "Featherless AI", hint: "4,000+ HF models", base: "https://api.featherless.ai/v1", model: "meta-llama/Meta-Llama-3.1-70B-Instruct" },
    { key: "requesty", name: "Requesty", hint: "Multi-LLM router", base: "https://router.requesty.ai/v1", model: "openai/gpt-4o-mini" },
    { key: "vercel-ai", name: "Vercel AI Gateway", hint: "Unified gateway", base: "https://ai-gateway.vercel.sh/v1", model: "openai/gpt-4o-mini" },
    { key: "glhf", name: "GLHF Proxy", hint: "Any HF model", base: "https://glhf.chat/api/openai/v1", model: "hf:meta-llama/Llama-3.3-70B-Instruct" },
    { key: "lepton", name: "Lepton AI", hint: "Fast open models", base: "https://llama3-3-70b.lepton.run/api/v1", model: "llama3-3-70b" },
    { key: "kluster", name: "Kluster AI", hint: "Batch & realtime", base: "https://api.kluster.ai/v1", model: "klusterai/Meta-Llama-3.3-70B-Instruct-Turbo" },
    { key: "lmstudio", name: "LM Studio", hint: "Local desktop", base: "http://127.0.0.1:1234/v1", model: "local-model" },
    { key: "custom", name: "Custom Provider", hint: "Any OpenAI URL", base: "", model: "" },
  ];

  const MCP_PRESETS = [
    { key: "gdrive", name: "Google Drive MCP", hint: "Files & 5 TB backup", url: "https://drive.googleapis.com/mcp", auth: "bearer" },
    { key: "ghmodels", name: "GitHub MCP", hint: "Repos, Actions & PRs", url: "https://api.githubcopilot.com/mcp/", auth: "bearer" },
    { key: "custom", name: "Notion MCP", hint: "Pages & scripts DB", url: "https://mcp.notion.com/mcp", auth: "bearer" },
    { key: "custom", name: "Slack MCP", hint: "Alerts & approvals", url: "https://mcp.slack.com/mcp", auth: "bearer" },
    { key: "custom", name: "Figma MCP", hint: "Frames & thumbnails", url: "https://mcp.figma.com/mcp", auth: "bearer" },
    { key: "custom", name: "Linear MCP", hint: "Tasks & sprints", url: "https://mcp.linear.app/sse", auth: "bearer" },
    { key: "cloudflare", name: "Monetag MCP", hint: "Sites & stats", url: "https://mcp.monetag.com", auth: "bearer" },
    { key: "custom", name: "Custom Remote MCP", hint: "Any HTTPS / SSE URL", url: "", auth: "bearer" },
  ];

  const DEFAULT_PLUGINS = [
    { id: "github_research", name: "GitHub & HN Auto Research", desc: "Trending AI repos aur topics automatically research kare.", enabled: true },
    { id: "emotion_tags", name: "Human Voice Emotion Tags", desc: "Natural laughs, whispers aur pauses add kare.", enabled: true },
    { id: "safe_captions", name: "Safe-Area Caption Guard", desc: "Shorts / Reels UI ke peeche text chhupne na de.", enabled: true },
    { id: "auto_seo", name: "Auto SEO & Hashtags", desc: "High-CTR titles, tags & descriptions auto-draft kare.", enabled: true },
    { id: "gdrive_archive", name: "Google Drive Archive", desc: "Final MP4 aur posters 5 TB Drive folder mein save kare.", enabled: false },
  ];

  const QUICK_MODELS = {
    gemini: ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-3.6-flash", "gemini-3.7-flash", "gemini-3.8-flash"],
    groq: ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "qwen-qwq-32b", "deepseek-r1-distill-llama-70b"],
    openrouter: ["meta-llama/llama-3.3-70b-instruct:free", "google/gemini-2.0-flash-exp:free", "deepseek/deepseek-r1:free", "qwen/qwen3-235b-a22b:free"],
    openai: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4.1", "gpt-4o"],
    deepseek: ["deepseek-chat", "deepseek-reasoner"],
    default: [],
  };

  const PANE_LABELS = {
    chat: "Chat Studio",
    designs: "Designs",
    agents: "4 Agents",
    providers: "AI Providers",
    platforms: "Connect Platforms",
    mcp: "MCP Connectors",
    skills: "Skills & Plugins",
    schedules: "Schedules",
    library: "Library",
    settings: "Settings",
  };

  const DESIGN_CATALOG = [
    // charlie947/motion-graphics-skills (MIT — Promo & Launch)
    { slug: "launch-video", name: "Launch Video", cat: "promo", src: "MIT · motion-graphics", desc: "30–45s product, offer ya app launch promo.", mode: "kinetic_typo", mood: "cinematic_dark", music: "cinematic_epic", grad: "linear-gradient(135deg,#0f172a,#1d4ed8)" },
    { slug: "apple-launch-film", name: "Apple Launch Film", cat: "promo", src: "MIT · motion-graphics", desc: "Clean Mac-style keynote promo aesthetic.", mode: "kinetic_typo", mood: "cinematic_dark", music: "warm_piano", grad: "linear-gradient(135deg,#18181b,#52525b)" },
    { slug: "vox-explainer", name: "Vox Explainer", cat: "promo", src: "MIT · motion-graphics", desc: "Documentary explainer with punchy cards.", mode: "motion_cards", mood: "cinematic_gold", music: "lofi_pulse", grad: "linear-gradient(135deg,#1f2937,#b45309)" },
    { slug: "animated-chart", name: "Animated Chart", cat: "promo", src: "MIT · motion-graphics", desc: "Data & stats reel with kinetic highlights.", mode: "motion_cards", mood: "neon_cyber", music: "lofi_pulse", grad: "linear-gradient(135deg,#083344,#0891b2)" },
    { slug: "milestone-reveal", name: "Milestone Reveal", cat: "promo", src: "MIT · motion-graphics", desc: "Follower / revenue milestone dramatic reveal.", mode: "kinetic_typo", mood: "cinematic_gold", music: "cinematic_epic", grad: "linear-gradient(135deg,#1e1b4b,#d97706)" },
    { slug: "title-sequence-3d", name: "3D Title Opener", cat: "promo", src: "MIT · motion-graphics", desc: "True 3D camera & kinetic intro sequence.", mode: "threejs_3d", mood: "cinematic_dark", music: "cinematic_epic", grad: "linear-gradient(135deg,#09090b,#7c3aed)", previewUrl: "https://github.com/charlie947/motion-graphics-skills" },
    { slug: "model-showdown", name: "Model Showdown", cat: "promo", src: "MIT · motion-graphics", desc: "Side-by-side AI tools / tech comparison.", mode: "motion_cards", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#0f172a,#0284c7)" },
    { slug: "newsletter-promo", name: "Newsletter Promo", cat: "promo", src: "MIT · motion-graphics", desc: "15–20s crisp promo driving clicks/saves.", mode: "kinetic_typo", mood: "warm_story", music: "warm_piano", grad: "linear-gradient(135deg,#3b0764,#be185d)" },
    { slug: "loop-cover", name: "Loop Cover Reel", cat: "promo", src: "MIT · motion-graphics", desc: "Tight hypnotic looping hook visual.", mode: "kinetic_typo", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#0c4a6e,#4f46e5)" },
    { slug: "motion-effects", name: "Motion Effects Pack", cat: "promo", src: "MIT · motion-graphics", desc: "UI search-to-results style motion cards.", mode: "motion_cards", mood: "cinematic_dark", music: "upbeat_synth", grad: "linear-gradient(135deg,#111827,#059669)" },
    // artemnovitckii/claude-animation-skills (MIT — Viral Animations)
    { slug: "ps2", name: "PS2 Retro 3D Scene", cat: "animation", src: "MIT · claude-anim", desc: "Retro synthwave 3D valley & monolith pillars.", mode: "threejs_3d", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#172554,#2563eb)", previewUrl: "https://github.com/artemnovitckii/claude-animation-skills/tree/main/skills/ps2" },
    { slug: "sims", name: "Sims Life-Sim", cat: "animation", src: "MIT · claude-anim", desc: "Animated 2D life-sim comedy characters.", mode: "roblox_2d_story", mood: "warm_story", music: "warm_piano", grad: "linear-gradient(135deg,#065f46,#10b981)" },
    { slug: "roblox", name: "Roblox 2D Story", cat: "animation", src: "Native + MIT · Anim", desc: "Walking, blinking & talking blocky 2D characters!", mode: "roblox_2d_story", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#7f1d1d,#ef4444)" },
    { slug: "anthropic", name: "Anthropic Horizon", cat: "animation", src: "MIT · claude-anim", desc: "Calm poetic launch film look.", mode: "kinetic_typo", mood: "warm_story", music: "warm_piano", grad: "linear-gradient(135deg,#431407,#d97757)" },
    { slug: "vox", name: "Vox Paper Collage", cat: "animation", src: "MIT · claude-anim", desc: "Pop-up map, red yarn & highlighter feel.", mode: "motion_cards", mood: "cinematic_gold", music: "lofi_pulse", grad: "linear-gradient(135deg,#292524,#eab308)" },
    { slug: "low-poly", name: "Low-Poly 3D", cat: "animation", src: "MIT · claude-anim", desc: "Perspective low-poly 3D flythrough & meshes.", mode: "threejs_3d", mood: "cinematic_dark", music: "lofi_pulse", grad: "linear-gradient(135deg,#1e293b,#64748b)", previewUrl: "https://github.com/artemnovitckii/claude-animation-skills/tree/main/skills/low-poly" },
    { slug: "minecraft", name: "Minecraft Voxel", cat: "animation", src: "MIT · claude-anim", desc: "Animated voxel characters & gaming story.", mode: "roblox_2d_story", mood: "warm_story", music: "upbeat_synth", grad: "linear-gradient(135deg,#14532d,#65a30d)" },
    { slug: "zach-3d-films", name: "Zach 3D What-If", cat: "animation", src: "MIT · claude-anim", desc: "True 3D curiosity diorama synced to voice.", mode: "threejs_3d", mood: "cinematic_gold", music: "cinematic_epic", grad: "linear-gradient(135deg,#312e81,#f59e0b)", previewUrl: "https://github.com/artemnovitckii/claude-animation-skills/tree/main/skills/zach-3d-films" },
    { slug: "kurzgesagt", name: "Kurzgesagt Space", cat: "animation", src: "MIT · claude-anim", desc: "Glowing flat-vector space & science style.", mode: "ai_story_cinema", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#1e1b4b,#06b6d4)" },
    { slug: "dan-koe", name: "Dan Koe Minimal", cat: "animation", src: "MIT · claude-anim", desc: "Clean B&W philosophical typography flow.", mode: "kinetic_typo", mood: "cinematic_dark", music: "warm_piano", grad: "linear-gradient(135deg,#09090b,#3f3f46)" },
    { slug: "stick-figure", name: "Stick-Figure Story", cat: "animation", src: "MIT · claude-anim", desc: "Funny fast explainer with playful pacing.", mode: "motion_cards", mood: "warm_story", music: "lofi_pulse", grad: "linear-gradient(135deg,#451a03,#ea580c)" },
    { slug: "map-route", name: "Map Route Journey", cat: "animation", src: "MIT · claude-anim", desc: "Geography, travel & history route story.", mode: "motion_cards", mood: "cinematic_gold", music: "cinematic_epic", grad: "linear-gradient(135deg,#064e3b,#0ea5e9)" },
    { slug: "breakdown", name: "System Breakdown", cat: "animation", src: "MIT · claude-anim", desc: "Step-by-step tech & architecture explainer.", mode: "motion_cards", mood: "cinematic_dark", music: "lofi_pulse", grad: "linear-gradient(135deg,#0f172a,#3b82f6)" },
    { slug: "graph", name: "Kinetic Graph", cat: "animation", src: "MIT · claude-anim", desc: "Clean growth/metrics visual breakdown.", mode: "motion_cards", mood: "neon_cyber", music: "lofi_pulse", grad: "linear-gradient(135deg,#042f2e,#14b8a6)" },
    { slug: "minimalistic-graphics", name: "Minimal Graphics", cat: "animation", src: "MIT · claude-anim", desc: "Crisp modern minimal motion storytelling.", mode: "kinetic_typo", mood: "cinematic_dark", music: "lofi_pulse", grad: "linear-gradient(135deg,#18181b,#2563eb)" },
    // Native Core Styles (Zero-Fail Built-In)
    { slug: "native-motion-cards", name: "Preview Motion Cards", cat: "native", src: "Native · 1080×1920", desc: "Wohi crisp preview card design jo pasand aaya.", mode: "motion_cards", mood: "cinematic_dark", music: "lofi_pulse", grad: "linear-gradient(135deg,#0f172a,#1a73e8)" },
    { slug: "native-typography", name: "Kinetic Typography Reel", cat: "native", src: "Native · 1080×1920", desc: "Word-by-word punch zoom + reactive waveform.", mode: "kinetic_typo", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#1e1b4b,#9333ea)" },
    { slug: "native-horror-kahani", name: "Horror Kahani Cinema", cat: "native", src: "Native · 1080×1920", desc: "Dark AI scenes + Ken Burns + Horror Drone.", mode: "ai_story_cinema", mood: "horror_dark", music: "horror_drone", grad: "linear-gradient(135deg,#1c0a0a,#991b1b)" },
    { slug: "native-whatsapp-chat", name: "WhatsApp Chat Comedy", cat: "native", src: "Native · 1080×1920", desc: "Animated chat bubbles synced to funny voice.", mode: "chat_whatsapp", mood: "warm_story", music: "lofi_pulse", grad: "linear-gradient(135deg,#064e3b,#22c55e)" },
    { slug: "native-warm-story", name: "Emotional Story Reel", cat: "native", src: "Native · 1080×1920", desc: "Warm story visuals + Piano + expressive TTS.", mode: "ai_story_cinema", mood: "warm_story", music: "warm_piano", grad: "linear-gradient(135deg,#451a03,#f59e0b)" },
    { slug: "native-roblox-2d", name: "Roblox 2D Animated Story", cat: "native", src: "Native · 1080×1920", desc: "2 blocky chars walking, blinking, lip-syncing!", mode: "roblox_2d_story", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#1d4ed8,#ef4444)" },
    // lemomo-ai/lemo-opuscar (99 Film & 3D Miniature Styles with Verified Posters)
    { slug: "lowpoly-island", name: "Low-Poly 3D Island", cat: "opuscar", src: "3D · Lemo Opuscar", desc: "Floating 3D isometric island plateau with orbital camera.", mode: "threejs_3d", mood: "cinematic_dark", music: "lofi_pulse", grad: "linear-gradient(135deg,#0f172a,#0ea5e9)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/lowpoly-island/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/lowpoly-island" },
    { slug: "glass-product", name: "3D Glass Product", cat: "opuscar", src: "3D · Lemo Opuscar", desc: "Faceted crystal prism centerpiece & studio lighting.", mode: "threejs_3d", mood: "neon_cyber", music: "cinematic_epic", grad: "linear-gradient(135deg,#0f172a,#38bdf8)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/glass-product/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/glass-product" },
    { slug: "hologram-hud", name: "3D Hologram HUD", cat: "opuscar", src: "3D · Lemo Opuscar", desc: "Rotating 3D wireframe gyroscope & cyberpunk grid.", mode: "threejs_3d", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#090d16,#22d3ee)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/hologram-hud/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/hologram-hud" },
    { slug: "lidar-survey", name: "3D LiDAR Survey", cat: "opuscar", src: "3D · Lemo Opuscar", desc: "3D terrain mesh & orbital wireframe globe.", mode: "threejs_3d", mood: "cinematic_dark", music: "lofi_pulse", grad: "linear-gradient(135deg,#052e16,#10b981)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/lidar-survey/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/lidar-survey" },
    { slug: "brick-toy", name: "3D Brick Toy World", cat: "opuscar", src: "3D · Lemo Opuscar", desc: "Extruded 3D voxel towers & miniature brick world.", mode: "threejs_3d", mood: "warm_story", music: "upbeat_synth", grad: "linear-gradient(135deg,#7c2d12,#f59e0b)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/brick-toy/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/brick-toy" },
    { slug: "memphis-diorama", name: "Memphis 3D Diorama", cat: "opuscar", src: "3D · Lemo Opuscar", desc: "Playful geometric 3D diorama with studio shadows.", mode: "threejs_3d", mood: "warm_story", music: "upbeat_synth", grad: "linear-gradient(135deg,#4c1d95,#ec4899)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/memphis-diorama/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/memphis-diorama" },
    { slug: "isometric-picture-book", name: "Isometric 3D Book", cat: "opuscar", src: "3D · Lemo Opuscar", desc: "Miniature diorama storybook scene in perspective 3D.", mode: "threejs_3d", mood: "warm_story", music: "warm_piano", grad: "linear-gradient(135deg,#1e293b,#fb923c)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/isometric-picture-book/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/isometric-picture-book" },
    { slug: "map-explainer", name: "3D Map Explainer", cat: "opuscar", src: "3D · Lemo Opuscar", desc: "Geopolitical 3D globe & terrain briefing flyover.", mode: "threejs_3d", mood: "cinematic_gold", music: "cinematic_epic", grad: "linear-gradient(135deg,#0c4a6e,#eab308)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/map-explainer/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/map-explainer" },
    { slug: "white-model", name: "Architectural White 3D", cat: "opuscar", src: "3D · Lemo Opuscar", desc: "Minimalist studio-lit architectural 3D form model.", mode: "threejs_3d", mood: "cinematic_dark", music: "warm_piano", grad: "linear-gradient(135deg,#1e293b,#94a3b8)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/white-model/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/white-model" },
    { slug: "backrooms", name: "3D Backrooms Horror", cat: "opuscar", src: "3D · Lemo Opuscar", desc: "First-person 3D horror corridor with volumetric beam.", mode: "threejs_3d", mood: "horror_dark", music: "horror_drone", grad: "linear-gradient(135deg,#1f1a06,#991b1b)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/backrooms/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/backrooms" },
    { slug: "desktop-flythrough", name: "3D Device Flythrough", cat: "opuscar", src: "3D · Lemo Opuscar", desc: "Floating 3D screen slab with live perspective UI panes.", mode: "threejs_3d", mood: "neon_cyber", music: "lofi_pulse", grad: "linear-gradient(135deg,#0f172a,#6366f1)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/desktop-flythrough/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/desktop-flythrough" },
    { slug: "dark-keynote", name: "Dark Keynote Reel", cat: "opuscar", src: "Lemo Opuscar · 99", desc: "High-contrast product keynote typography reel.", mode: "kinetic_typo", mood: "cinematic_dark", music: "cinematic_epic", grad: "linear-gradient(135deg,#09090b,#334155)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/dark-keynote/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/dark-keynote" },
    { slug: "dataviz", name: "DataViz Briefing", cat: "opuscar", src: "Lemo Opuscar · 99", desc: "Animated metric callouts and kinetic charts.", mode: "motion_cards", mood: "neon_cyber", music: "lofi_pulse", grad: "linear-gradient(135deg,#042f2e,#0ea5e9)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/dataviz/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/dataviz" },
    { slug: "circuit-board", name: "Circuit Board Tech", cat: "opuscar", src: "Lemo Opuscar · 99", desc: "Signal paths & chip architecture explainers.", mode: "motion_cards", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#022c22,#14b8a6)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/circuit-board/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/circuit-board" },
    { slug: "ukiyoe", name: "Ukiyo-e Woodblock", cat: "opuscar", src: "Lemo Opuscar · 99", desc: "Japanese woodblock story visuals with warm cinema grade.", mode: "ai_story_cinema", mood: "warm_story", music: "warm_piano", grad: "linear-gradient(135deg,#1e3a5f,#d97706)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/ukiyoe/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/ukiyoe" },
    { slug: "stained-glass", name: "Stained Glass Myth", cat: "opuscar", src: "Lemo Opuscar · 99", desc: "Luminous stained-glass medieval & epic storytelling.", mode: "ai_story_cinema", mood: "cinematic_gold", music: "cinematic_epic", grad: "linear-gradient(135deg,#312e81,#f59e0b)", thumb: "https://raw.githubusercontent.com/lemomo-ai/lemo-opuscar/main/styles/stained-glass/poster.jpg", previewUrl: "https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/stained-glass" },
    // Safiullah-Rahu/claude-video-skills (61 Three.js 3D & Explainer Skills with Verified Previews)
    { slug: "explainer-3d-diorama", name: "Three.js 3D Diorama", cat: "safiullah", src: "3D · Safiullah", desc: "3D island miniature explainer with orbiting perspective.", mode: "threejs_3d", mood: "cinematic_dark", music: "lofi_pulse", grad: "linear-gradient(135deg,#0f172a,#38bdf8)", thumb: "https://raw.githubusercontent.com/Safiullah-Rahu/claude-video-skills/main/skills/explainer-3d-diorama/preview.jpg", previewUrl: "https://github.com/Safiullah-Rahu/claude-video-skills/tree/main/skills/explainer-3d-diorama" },
    { slug: "explainer-rules-horror-3d", name: "3D Rules Horror", cat: "safiullah", src: "3D · Safiullah", desc: "First-person 3D horror hallway with dramatic suspense.", mode: "threejs_3d", mood: "horror_dark", music: "horror_drone", grad: "linear-gradient(135deg,#180408,#dc2626)", thumb: "https://raw.githubusercontent.com/Safiullah-Rahu/claude-video-skills/main/skills/explainer-rules-horror-3d/preview.jpg", previewUrl: "https://github.com/Safiullah-Rahu/claude-video-skills/tree/main/skills/explainer-rules-horror-3d" },
    { slug: "explainer-money-news-3d", name: "3D Money News", cat: "safiullah", src: "3D · Safiullah", desc: "3D finance/crypto prism stage & bold news ticker.", mode: "threejs_3d", mood: "cinematic_gold", music: "cinematic_epic", grad: "linear-gradient(135deg,#1c1917,#eab308)", thumb: "https://raw.githubusercontent.com/Safiullah-Rahu/claude-video-skills/main/skills/explainer-money-news-3d/preview.jpg", previewUrl: "https://github.com/Safiullah-Rahu/claude-video-skills/tree/main/skills/explainer-money-news-3d" },
    { slug: "explainer-gold-studio", name: "3D Gold Studio", cat: "safiullah", src: "3D · Safiullah", desc: "Luxury gold 3D crystal stage & documentary narration.", mode: "threejs_3d", mood: "cinematic_gold", music: "cinematic_epic", grad: "linear-gradient(135deg,#271c04,#f59e0b)", thumb: "https://raw.githubusercontent.com/Safiullah-Rahu/claude-video-skills/main/skills/explainer-gold-studio/preview.jpg", previewUrl: "https://github.com/Safiullah-Rahu/claude-video-skills/tree/main/skills/explainer-gold-studio" },
    { slug: "explainer-ps1-whatif", name: "PS1 3D What-If", cat: "safiullah", src: "3D · Safiullah", desc: "Retro low-poly 3D flythrough for uncanny stories.", mode: "threejs_3d", mood: "horror_dark", music: "horror_drone", grad: "linear-gradient(135deg,#1e1b4b,#ef4444)", thumb: "https://raw.githubusercontent.com/Safiullah-Rahu/claude-video-skills/main/skills/explainer-ps1-whatif/preview.jpg", previewUrl: "https://github.com/Safiullah-Rahu/claude-video-skills/tree/main/skills/explainer-ps1-whatif" },
    { slug: "explainer-phone-chat-3d", name: "3D Phone Story", cat: "safiullah", src: "3D · Safiullah", desc: "Floating 3D smartphone slab showcasing viral chats.", mode: "threejs_3d", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#0f172a,#8b5cf6)", thumb: "https://raw.githubusercontent.com/Safiullah-Rahu/claude-video-skills/main/skills/explainer-phone-chat-3d/preview.jpg", previewUrl: "https://github.com/Safiullah-Rahu/claude-video-skills/tree/main/skills/explainer-phone-chat-3d" },
    { slug: "explainer-satire-globe", name: "3D Satire Globe", cat: "safiullah", src: "3D · Safiullah", desc: "Rotating 3D Earth wireframe globe + geo terrain.", mode: "threejs_3d", mood: "cinematic_dark", music: "lofi_pulse", grad: "linear-gradient(135deg,#082f49,#06b6d4)", thumb: "https://raw.githubusercontent.com/Safiullah-Rahu/claude-video-skills/main/skills/explainer-satire-globe/preview.jpg", previewUrl: "https://github.com/Safiullah-Rahu/claude-video-skills/tree/main/skills/explainer-satire-globe" },
    { slug: "explainer-engineering-hud", name: "3D Engineering HUD", cat: "safiullah", src: "3D · Safiullah", desc: "3D CAD gyroscope HUD for tech & space breakdowns.", mode: "threejs_3d", mood: "neon_cyber", music: "lofi_pulse", grad: "linear-gradient(135deg,#09090b,#22d3ee)", thumb: "https://raw.githubusercontent.com/Safiullah-Rahu/claude-video-skills/main/skills/explainer-engineering-hud/preview.jpg", previewUrl: "https://github.com/Safiullah-Rahu/claude-video-skills/tree/main/skills/explainer-engineering-hud" },
    { slug: "explainer-kurzgesagt-style", name: "Kurzgesagt Explainer", cat: "safiullah", src: "Safiullah · 61", desc: "Cosmic flat-vector storytelling & vibrant hooks.", mode: "ai_story_cinema", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#1e1b4b,#06b6d4)", thumb: "https://raw.githubusercontent.com/Safiullah-Rahu/claude-video-skills/main/skills/explainer-kurzgesagt-style/preview.jpg", previewUrl: "https://github.com/Safiullah-Rahu/claude-video-skills/tree/main/skills/explainer-kurzgesagt-style" },
    { slug: "explainer-saas-ui", name: "SaaS UI Launch", cat: "safiullah", src: "Safiullah · 61", desc: "App UI showcase cards for product & AI demos.", mode: "motion_cards", mood: "neon_cyber", music: "lofi_pulse", grad: "linear-gradient(135deg,#0f172a,#3b82f6)", thumb: "https://raw.githubusercontent.com/Safiullah-Rahu/claude-video-skills/main/skills/explainer-saas-ui/preview.jpg", previewUrl: "https://github.com/Safiullah-Rahu/claude-video-skills/tree/main/skills/explainer-saas-ui" },
    { slug: "explainer-ted-ed", name: "TED-Ed Storyboard", cat: "safiullah", src: "Safiullah · 61", desc: "Warm educational story cards & narrative voice.", mode: "ai_story_cinema", mood: "warm_story", music: "warm_piano", grad: "linear-gradient(135deg,#451a03,#ea580c)", thumb: "https://raw.githubusercontent.com/Safiullah-Rahu/claude-video-skills/main/skills/explainer-ted-ed/preview.jpg", previewUrl: "https://github.com/Safiullah-Rahu/claude-video-skills/tree/main/skills/explainer-ted-ed" },
    { slug: "explainer-kinetic-word-edit", name: "Kinetic Word Edit", cat: "safiullah", src: "Safiullah · 61", desc: "Rapid word-by-word punch reel for viral hooks.", mode: "kinetic_typo", mood: "cinematic_dark", music: "upbeat_synth", grad: "linear-gradient(135deg,#18181b,#2563eb)", thumb: "https://raw.githubusercontent.com/Safiullah-Rahu/claude-video-skills/main/skills/explainer-kinetic-word-edit/preview.jpg", previewUrl: "https://github.com/Safiullah-Rahu/claude-video-skills/tree/main/skills/explainer-kinetic-word-edit" },
    // Vincentwei1021/video-shotcraft (124 Shot Recipe Cards with Verified Posters)
    { slug: "basic-3d-scene", name: "3D ShotCraft Stage", cat: "shotcraft", src: "3D · ShotCraft", desc: "Multi-plane 3D perspective camera recipe card.", mode: "threejs_3d", mood: "cinematic_dark", music: "cinematic_epic", grad: "linear-gradient(135deg,#0f172a,#4f46e5)", thumb: "https://raw.githubusercontent.com/Vincentwei1021/video-shotcraft/main/gallery/media/poster/basic-3d-scene.jpg", previewUrl: "https://github.com/Vincentwei1021/video-shotcraft/blob/main/references/shots/camera/basic-3d-scene.md" },
    { slug: "carousel-3d", name: "3D Carousel Orbit", cat: "shotcraft", src: "3D · ShotCraft", desc: "Rotating 3D showcase prism & orbital camera rig.", mode: "threejs_3d", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#1e1b4b,#22d3ee)", thumb: "https://raw.githubusercontent.com/Vincentwei1021/video-shotcraft/main/gallery/media/poster/carousel-3d.jpg", previewUrl: "https://github.com/Vincentwei1021/video-shotcraft/tree/main/references/shots" },
    { slug: "terminal-3d", name: "3D Terminal HUD", cat: "shotcraft", src: "3D · ShotCraft", desc: "3D floating developer hologram & telemetry HUD.", mode: "threejs_3d", mood: "neon_cyber", music: "lofi_pulse", grad: "linear-gradient(135deg,#09090b,#10b981)", thumb: "https://raw.githubusercontent.com/Vincentwei1021/video-shotcraft/main/gallery/media/poster/terminal-3d.jpg", previewUrl: "https://github.com/Vincentwei1021/video-shotcraft/blob/main/references/shots/camera/terminal-3d.md" },
    { slug: "cursor-flyover", name: "3D Cursor Flyover", cat: "shotcraft", src: "3D · ShotCraft", desc: "Tilted 3D UI slab flyover for SaaS/app demos.", mode: "threejs_3d", mood: "cinematic_dark", music: "lofi_pulse", grad: "linear-gradient(135deg,#0f172a,#38bdf8)", thumb: "https://raw.githubusercontent.com/Vincentwei1021/video-shotcraft/main/gallery/media/poster/cursor-flyover.jpg", previewUrl: "https://github.com/Vincentwei1021/video-shotcraft/blob/main/references/shots/camera/cursor-flyover.md" },
    { slug: "flying-words", name: "Flying Words Slam", cat: "shotcraft", src: "ShotCraft · 124", desc: "High-energy word swarm & beat-synced typography.", mode: "kinetic_typo", mood: "cinematic_dark", music: "upbeat_synth", grad: "linear-gradient(135deg,#18181b,#f43f5e)", thumb: "https://raw.githubusercontent.com/Vincentwei1021/video-shotcraft/main/gallery/media/poster/flying-words.jpg", previewUrl: "https://github.com/Vincentwei1021/video-shotcraft/tree/main/references/shots/typography" },
    { slug: "countdown-arc-scatter", name: "Countdown Arc Hook", cat: "shotcraft", src: "ShotCraft · 124", desc: "Dynamic countdown arc reveal for 3-second hooks.", mode: "kinetic_typo", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#312e81,#06b6d4)", thumb: "https://raw.githubusercontent.com/Vincentwei1021/video-shotcraft/main/gallery/media/poster/countdown-arc-scatter.jpg", previewUrl: "https://github.com/Vincentwei1021/video-shotcraft/tree/main/references/shots/opening" },
    { slug: "quad-split-parallel-scenes", name: "Quad Split Compare", cat: "shotcraft", src: "ShotCraft · 124", desc: "Multi-scene comparison layout for tool roundups.", mode: "motion_cards", mood: "neon_cyber", music: "lofi_pulse", grad: "linear-gradient(135deg,#0f172a,#2563eb)", thumb: "https://raw.githubusercontent.com/Vincentwei1021/video-shotcraft/main/gallery/media/poster/quad-split-parallel-scenes.jpg", previewUrl: "https://github.com/Vincentwei1021/video-shotcraft/tree/main/references/shots/rhythm" },
    { slug: "product-card-progressive-assemble", name: "Product Card Assemble", cat: "shotcraft", src: "ShotCraft · 124", desc: "Progressive feature card build for launches.", mode: "motion_cards", mood: "cinematic_gold", music: "lofi_pulse", grad: "linear-gradient(135deg,#1c1917,#d97706)", thumb: "https://raw.githubusercontent.com/Vincentwei1021/video-shotcraft/main/gallery/media/poster/product-card-progressive-assemble.jpg", previewUrl: "https://github.com/Vincentwei1021/video-shotcraft/tree/main/references/shots/ui-entrance" },
    // deenukhan/animation-styles (39 Code-Drawn Styles with Verified Video & WebP Thumbs)
    { slug: "57-low-poly-island", name: "57 · Low-Poly Island 3D", cat: "deenukhan", src: "3D · Deenukhan", desc: "Code-drawn floating 3D island + live MP4 preview.", mode: "threejs_3d", mood: "cinematic_dark", music: "lofi_pulse", grad: "linear-gradient(135deg,#0f172a,#0284c7)", thumb: "https://raw.githubusercontent.com/deenukhan/animation-styles/main/media/thumbs/57_low_poly_island.webp", previewUrl: "https://github.com/deenukhan/animation-styles/blob/main/media/videos/57_low_poly_island.mp4" },
    { slug: "58-brick-toy", name: "58 · Brick Toy 3D", cat: "deenukhan", src: "3D · Deenukhan", desc: "Playful 3D voxel toy blocks + video sample.", mode: "threejs_3d", mood: "warm_story", music: "upbeat_synth", grad: "linear-gradient(135deg,#7c2d12,#ea580c)", thumb: "https://raw.githubusercontent.com/deenukhan/animation-styles/main/media/thumbs/58_brick_toy.webp", previewUrl: "https://github.com/deenukhan/animation-styles/blob/main/media/videos/58_brick_toy.mp4" },
    { slug: "59-glass-product", name: "59 · Glass Product 3D", cat: "deenukhan", src: "3D · Deenukhan", desc: "Refractive 3D crystal prism reveal + video sample.", mode: "threejs_3d", mood: "neon_cyber", music: "cinematic_epic", grad: "linear-gradient(135deg,#0f172a,#38bdf8)", thumb: "https://raw.githubusercontent.com/deenukhan/animation-styles/main/media/thumbs/59_glass_product.webp", previewUrl: "https://github.com/deenukhan/animation-styles/blob/main/media/videos/59_glass_product.mp4" },
    { slug: "80-lidar-survey", name: "80 · LiDAR Terrain 3D", cat: "deenukhan", src: "3D · Deenukhan", desc: "Point-cloud terrain & 3D globe wireframe.", mode: "threejs_3d", mood: "cinematic_dark", music: "lofi_pulse", grad: "linear-gradient(135deg,#052e16,#10b981)", thumb: "https://raw.githubusercontent.com/deenukhan/animation-styles/main/media/thumbs/80_lidar_survey.webp", previewUrl: "https://github.com/deenukhan/animation-styles/blob/main/media/videos/80_lidar_survey.mp4" },
    { slug: "84-hologram-hud", name: "84 · Hologram HUD 3D", cat: "deenukhan", src: "3D · Deenukhan", desc: "Sci-fi 3D gyroscope rings & cyberpunk grid.", mode: "threejs_3d", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#09090b,#22d3ee)", thumb: "https://raw.githubusercontent.com/deenukhan/animation-styles/main/media/thumbs/84_hologram_hud.webp", previewUrl: "https://github.com/deenukhan/animation-styles/blob/main/media/videos/84_hologram_hud.mp4" },
    { slug: "01-whiteboard", name: "01 · Whiteboard Sketch", cat: "deenukhan", src: "Deenukhan · 39", desc: "Clean blueprint & whiteboard educational explainer.", mode: "motion_cards", mood: "warm_story", music: "lofi_pulse", grad: "linear-gradient(135deg,#1e293b,#64748b)", thumb: "https://raw.githubusercontent.com/deenukhan/animation-styles/main/media/thumbs/01_whiteboard.webp", previewUrl: "https://github.com/deenukhan/animation-styles/blob/main/media/videos/01_whiteboard.mp4" },
    { slug: "21-cel-anime-80s", name: "21 · Retro Cel Anime", cat: "deenukhan", src: "Deenukhan · 39", desc: "Classic anime cinema vibe with warm story audio.", mode: "ai_story_cinema", mood: "warm_story", music: "upbeat_synth", grad: "linear-gradient(135deg,#312e81,#ec4899)", thumb: "https://raw.githubusercontent.com/deenukhan/animation-styles/main/media/thumbs/21_cel_anime_80s.webp", previewUrl: "https://github.com/deenukhan/animation-styles/blob/main/media/videos/21_cel_anime_80s.mp4" },
    { slug: "64-pixel-art-rpg", name: "64 · Pixel Art RPG", cat: "deenukhan", src: "Deenukhan · 39", desc: "Animated retro game character & RPG adventure.", mode: "roblox_2d_story", mood: "neon_cyber", music: "upbeat_synth", grad: "linear-gradient(135deg,#14532d,#22c55e)", thumb: "https://raw.githubusercontent.com/deenukhan/animation-styles/main/media/thumbs/64_pixel_art_rpg.webp", previewUrl: "https://github.com/deenukhan/animation-styles/blob/main/media/videos/64_pixel_art_rpg.mp4" },
    // Viprasol-Tech/claude-video-editing-skills (95 Hindi/Devanagari & Retention Skins)
    { slug: "vip-retention-reel", name: "Retention Hook Reel", cat: "viprasol", src: "Hindi · Viprasol 95", desc: "1.5s hook + tight jump cuts tuned for Hinglish/Hindi.", mode: "kinetic_typo", mood: "cinematic_dark", music: "upbeat_synth", grad: "linear-gradient(135deg,#0f172a,#f97316)", previewUrl: "https://github.com/Viprasol-Tech/claude-video-editing-skills/blob/main/docs/catalog.md" },
    { slug: "vip-poetry-reel", name: "Devanagari Poetry Reel", cat: "viprasol", src: "Hindi · Viprasol 95", desc: "Warm Hindi shayari/story visuals + soft piano.", mode: "ai_story_cinema", mood: "warm_story", music: "warm_piano", grad: "linear-gradient(135deg,#4c1d95,#ec4899)", previewUrl: "https://github.com/Viprasol-Tech/claude-video-editing-skills/blob/main/docs/catalog.md" },
    { slug: "vip-glass-ribbon", name: "Glass Ribbon Glow", cat: "viprasol", src: "Hindi · Viprasol 95", desc: "Violet bokeh motion cards with crisp serif/sans mix.", mode: "motion_cards", mood: "neon_cyber", music: "lofi_pulse", grad: "linear-gradient(135deg,#2e1065,#7c3aed)", previewUrl: "https://github.com/Viprasol-Tech/claude-video-editing-skills/blob/main/docs/catalog.md" },
    { slug: "vip-glow-cutout", name: "Gold Rim Explainer", cat: "viprasol", src: "Hindi · Viprasol 95", desc: "High-retention boxed Hindi captions + gold highlights.", mode: "motion_cards", mood: "cinematic_gold", music: "cinematic_epic", grad: "linear-gradient(135deg,#292524,#eab308)", previewUrl: "https://github.com/Viprasol-Tech/claude-video-editing-skills/blob/main/docs/catalog.md" },
    { slug: "vip-hinglish-explainer", name: "Faceless Hinglish Reel", cat: "viprasol", src: "Hindi · Viprasol 95", desc: "Fast word-by-word Hinglish captions, zero GPU needed.", mode: "kinetic_typo", mood: "cinematic_dark", music: "lofi_pulse", grad: "linear-gradient(135deg,#0f172a,#10b981)", previewUrl: "https://github.com/Viprasol-Tech/claude-video-editing-skills/blob/main/docs/catalog.md" },
  ];

  let catalogCat = "all";
  let catalogOffset = 0;
  let catalogQuery = "";

  let activeDesignPreset = "";
  let designFilter = "all";
  let activeRunPoller = null;

  function stopRunPoller() {
    if (activeRunPoller) {
      clearInterval(activeRunPoller);
      activeRunPoller = null;
    }
  }

  function findGeminiKey() {
    const ks = loadKeys();
    const hit = ks.items.find((x) => /gemini|generativelanguage\.googleapis/i.test(`${x.name} ${x.base_url}`));
    return hit ? hit.api_key : "";
  }

  function renderSidebarGift() {
    const slot = $("sidebarGiftSlot");
    if (!slot) return;
    const ads = CFG.ads || {};
    if (ads.allowPopunders === true) return; // Strict safety gate: never render popunders
    const href = ads.sidebarGiftUrl || "";
    const label = ads.sidebarGiftLabel || "Bonus · Creator Perks";
    const inner = `<div class="sb-gift-ico" aria-hidden="true">🎁</div><div><strong>${esc(label)}</strong><span>Family-safe · No popunders</span></div>`;
    if (href && /^https:\/\//i.test(href)) {
      slot.innerHTML = `<a href="${esc(href)}" target="_blank" rel="noopener sponsored" style="display:flex;align-items:center;gap:10px;text-decoration:none;color:inherit;width:100%">${inner}</a>`;
    } else {
      slot.innerHTML = inner;
      slot.title = "Family-safe partner slot ready in config.js (ads.sidebarGiftUrl)";
    }
  }

  function msgAdHtml() {
    const ads = CFG.ads || {};
    if (ads.allowPopunders === true) return "";
    const label = ads.messageSponsorLabel || "Sponsored · Family-Safe Partner Slot";
    const href = ads.messageSponsorUrl || "";
    if (href && /^https:\/\//i.test(href)) {
      return `<a class="msg-ad-slot" href="${esc(href)}" target="_blank" rel="noopener sponsored"><span>${esc(label)}</span><span class="ad-tag">Ad</span></a>`;
    }
    return `<div class="msg-ad-slot"><span>${esc(label)}</span><span class="ad-tag">Safe Slot</span></div>`;
  }

  function renderChatModelSwitcher() {
    const sel = $("chatModelSelect");
    if (!sel) return;
    const ks = loadKeys();
    if (!ks.items.length) {
      sel.innerHTML = `<option value="">Model: Add API Key</option>`;
      return;
    }
    const active = ks.items.find((x) => x.id === ks.activeId) || ks.items[0];
    const opts = [];
    ks.items.forEach((p) => {
      opts.push(`<option value="prov::${esc(p.id)}" ${p.id === active.id ? "selected" : ""}>${esc(p.name)} · ${esc(p.model_id)}</option>`);
    });
    const low = `${active.name} ${active.base_url}`.toLowerCase();
    const bucket = low.includes("gemini") || low.includes("googleapis") ? "gemini"
      : low.includes("groq") ? "groq"
      : low.includes("openrouter") ? "openrouter"
      : low.includes("openai.com") ? "openai"
      : low.includes("deepseek") ? "deepseek" : "default";
    (QUICK_MODELS[bucket] || []).forEach((m) => {
      if (m !== active.model_id) {
        opts.push(`<option value="mdl::${esc(m)}">↳ ${esc(active.name)} · ${esc(m)}</option>`);
      }
    });
    sel.innerHTML = opts.join("");
  }

  async function startCloudProgressPoll(cardEl, fallbackUrl) {
    stopRunPoller();
    const badge = cardEl.querySelector(".pg-badge");
    const fill = cardEl.querySelector(".progress-fill");
    const stepEl = cardEl.querySelector(".progress-step");
    const linkEl = cardEl.querySelector(".pg-link");
    let ticks = 0;

    const tick = async () => {
      ticks += 1;
      if (ticks > 90) { stopRunPoller(); return; }
      try {
        const idToken = await getFirebaseIdToken();
        if (!idToken) return;
        const r = await fetch(`${API_BASE}/api/jobs?action=runs`, {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!r.ok) return;
        const d = await r.json();
        const run = (d.runs || [])[0];
        if (!run) return;
        const pct = Number(run.progress_pct || 15);
        if (fill) fill.style.width = `${pct}%`;
        if (stepEl) stepEl.textContent = `${pct}% · ${run.current_step || run.status}`;
        if (linkEl && run.html_url) linkEl.href = run.html_url;
        if (badge) {
          badge.textContent = run.status === "completed" ? (run.conclusion === "success" ? "Completed" : run.conclusion || "Done") : (run.status === "queued" ? "Queued" : "Rendering…");
          badge.className = `pg-badge ${run.conclusion === "success" ? "pill-ok" : (run.status === "completed" ? "pill-warn" : "pill-idle")}`;
        }
        if (run.status === "completed") {
          stopRunPoller();
          if (run.conclusion === "success") {
            await loadLatestVideo();
            renderLibrary();
            appendMsg("assistant", "Video cloud render **100% complete** ho gaya! Niche preview dekh sakte ho:", ["cloud_done"], latestVideo);
          }
        }
      } catch {}
    };

    if (linkEl && fallbackUrl) linkEl.href = fallbackUrl;
    setTimeout(tick, 2500);
    activeRunPoller = setInterval(tick, 10000);
  }

  let fbAuth = null;
  let fbDb = null;
  let currentUser = null;
  let latestVideo = null;
  let chatHistory = [];
  const platTokens = { youtube: "", gdrive: "", instagram: "", facebook: "", tiktok: "" };
  const platOffline = { youtube: false, gdrive: false, instagram: false, facebook: false, tiktok: false };
  let oauthExchangeReady = false;

  function activeUid() {
    return currentUser?.uid || "anon";
  }
  const stateKey = (uid = activeUid()) => `as_v5_state_${uid}`;
  const keysKey = (uid = activeUid()) => `as_v5_keys_${uid}`;
  const chatKey = (uid = activeUid()) => `as_v5_chat_${uid}`;
  const platCidKey = (k, uid = activeUid()) => `as_v5_cid_${uid}_${k}`;
  const PLAT_DEFAULTS = {
    youtube: DEFAULT_GOOGLE_CID,
    gdrive: DEFAULT_GOOGLE_CID,
    instagram: DEFAULT_META_ID,
    facebook: DEFAULT_META_ID,
    tiktok: DEFAULT_TIKTOK_KEY,
  };

  function maskKey(k) {
    const s = String(k || "").trim();
    if (!s) return "";
    if (s.length <= 8) return "••••";
    return `${s.slice(0, 3)}••••${s.slice(-4)}`;
  }

  function loadKeys() {
    if (!currentUser?.uid) return { activeId: "", items: [] };
    try {
      const parsed = JSON.parse(localStorage.getItem(keysKey()) || "null");
      if (parsed && Array.isArray(parsed.items)) return parsed;
    } catch {}
    return { activeId: "", items: [] };
  }

  function saveKeys(store) {
    if (!currentUser?.uid) return;
    localStorage.setItem(keysKey(), JSON.stringify(store));
  }

  function getActiveProvider() {
    const ks = loadKeys();
    if (!ks.items.length) return null;
    return ks.items.find((x) => x.id === ks.activeId) || ks.items[0];
  }

  async function getFirebaseIdToken() {
    if (fbAuth && fbAuth.currentUser) {
      return fbAuth.currentUser.getIdToken();
    }
    return "";
  }

  let allVideos = [];
  let activeThreadId = "";
  let chatThreads = [];
  let activeRemixRef = "";
  let devUnlocked = false;
  const settingsKey = (uid = activeUid()) => `as_v10_settings_${uid}`;
  const threadsKey = (uid = activeUid()) => `as_v10_threads_${uid}`;
  const skillsKey = (uid = activeUid()) => `as_v9_skills_${uid}`;
  const pluginsKey = (uid = activeUid()) => `as_v9_plugins_${uid}`;
  const mcpKey = (uid = activeUid()) => `as_v9_mcp_${uid}`;

  const defaultSettings = () => ({
    lang: "hi",
    upload_mode: "preview_approve",
    privacy: "public",
    brand_handle: "@AutoShortsAI",
    extra_hashtags: "",
    ai_metadata: true,
    ai_disclosure: false,
    clean_voice: true,
  });

  function setSyncStatus(state, msg = "") {
    const b = $("syncStatusBadge");
    const d = $("syncDiagText");
    if (b) {
      b.textContent = state;
      b.className = state === "Synced" ? "pill-ok" : state.startsWith("Err") ? "pill-warn" : "pill-idle";
      if (msg) b.title = msg;
    }
    if (d && msg) d.textContent = msg;
  }

  function fbWrite(path, val) {
    if (!fbDb || !currentUser?.uid || currentUser.uid === "owner-local") return;
    setSyncStatus("Syncing…");
    fbDb.ref(`autoshorts_users/${currentUser.uid}/${path}`).set(val)
      .then(() => setSyncStatus("Synced", `Synced to jarvis-8381b (${currentUser.sub}) at ${new Date().toLocaleTimeString()}`))
      .catch((err) => setSyncStatus("Err", `Firebase sync failed (${err.code || err.message}). Publish RTDB rules for autoshorts_users/$uid.`));
  }

  function loadSettings() {
    if (!currentUser?.uid) return defaultSettings();
    try { return { ...defaultSettings(), ...(JSON.parse(localStorage.getItem(settingsKey()) || "null") || {}) }; }
    catch { return defaultSettings(); }
  }
  function saveSettings(s) {
    if (!currentUser?.uid) return;
    const clean = { ...defaultSettings(), ...s };
    localStorage.setItem(settingsKey(), JSON.stringify(clean));
    fbWrite("settings", clean);
  }
  function loadThreads() {
    if (!currentUser?.uid) return [];
    try { const d = JSON.parse(localStorage.getItem(threadsKey()) || "[]"); return Array.isArray(d) ? d.slice(0, 20) : []; }
    catch { return []; }
  }
  function saveThreads() {
    if (!currentUser?.uid) return;
    const trimmed = chatThreads.slice(0, 20);
    localStorage.setItem(threadsKey(), JSON.stringify(trimmed));
    fbWrite("threads", trimmed);
  }

  function loadSkills() {
    if (!currentUser?.uid) return [];
    try { const d = JSON.parse(localStorage.getItem(skillsKey()) || "[]"); return Array.isArray(d) ? d : []; }
    catch { return []; }
  }
  function saveSkills(list) {
    if (!currentUser?.uid) return;
    localStorage.setItem(skillsKey(), JSON.stringify(list));
    fbWrite("skills", list);
  }
  function loadPlugins() {
    if (!currentUser?.uid) return DEFAULT_PLUGINS.map((p) => ({ ...p }));
    try {
      const d = JSON.parse(localStorage.getItem(pluginsKey()) || "null");
      if (Array.isArray(d) && d.length) return d;
    } catch {}
    return DEFAULT_PLUGINS.map((p) => ({ ...p }));
  }
  function savePlugins(list) {
    if (!currentUser?.uid) return;
    localStorage.setItem(pluginsKey(), JSON.stringify(list));
    fbWrite("plugins", list);
  }
  function loadMcp() {
    if (!currentUser?.uid) return [];
    try { const d = JSON.parse(localStorage.getItem(mcpKey()) || "[]"); return Array.isArray(d) ? d : []; }
    catch { return []; }
  }
  function saveMcp(list) { if (currentUser?.uid) localStorage.setItem(mcpKey(), JSON.stringify(list)); }

  function wipeSessionUI() {
    stopRunPoller();
    Object.keys(platTokens).forEach((k) => { platTokens[k] = ""; });
    Object.keys(platOffline).forEach((k) => { platOffline[k] = false; });
    oauthExchangeReady = false;
    chatHistory = [];
    chatThreads = [];
    activeThreadId = "";
    latestVideo = null;
    allVideos = [];
    activeDesignPreset = "";
    activeRemixRef = "";
    devUnlocked = false;
    $("devSecretContent")?.classList.add("hidden");
    $("devUnlockForm")?.classList.remove("hidden");
    $("activeDesignBar")?.classList.add("hidden");
    $("activeRemixBar")?.classList.add("hidden");
    ["messagesList", "agentsGrid", "savedProvidersList", "platformsGrid", "mcpSavedList", "skillsList", "pluginsGrid", "channelRulesList", "schedulesList", "libraryGrid", "recentChatsList", "recentRunsList"].forEach((id) => {
      const el = $(id);
      if (el) el.innerHTML = "";
    });
    ["cpName", "cpModel", "cpBaseUrl", "cpKey", "cpStatus", "platGlobalStatus", "mcpName", "mcpUrl", "mcpToken", "mcpStatus", "skillStatus", "devPassInput", "devUnlockError"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      if ("value" in el) el.value = "";
      else el.textContent = "";
    });
    $("welcomeHero")?.classList.remove("hidden");
    setSyncStatus("Local");
  }

  const defaultState = () => ({
    agents: [
      { key: "research", name: "Agent 1 · Research", brand: "gemini", model: "gemini-3.5-flash-lite", desc: "Trending GitHub repos, HN & story hooks." },
      { key: "script_qa", name: "Agent 2 · Script, SEO & QA", brand: "gemini", model: "gemini-3.5-flash-lite", desc: "Hook score, captions, thumbnail brief & safety check." },
      { key: "video_builder", name: "Agent 3 · Video & Voice", brand: "gemini", model: "gemini-3.8-flash-tts", desc: "Emotional TTS + 1080×1920 MP4 + R2/Drive." },
      { key: "upload", name: "Agent 4 · Upload", brand: "youtube", model: "oauth-router", desc: "YouTube Shorts, Drive, IG Reels, FB Reels & TikTok." },
    ],
    channel_rules: [],
    schedules: [
      { id: "sch-1", name: "Daily Morning Short", time_ist: "08:00", lang: "auto", upload_mode: "preview_approve", platforms: ["youtube"], enabled: true },
    ],
  });

  function loadState() {
    if (!currentUser?.uid) return defaultState();
    try { return JSON.parse(localStorage.getItem(stateKey()) || "null") || defaultState(); }
    catch { return defaultState(); }
  }
  function saveState(st) {
    if (!currentUser?.uid) return;
    // Strip any accidental key material before persisting/syncing to Firebase RTDB
    const clean = {
      agents: st.agents || defaultState().agents,
      channel_rules: Array.isArray(st.channel_rules) ? st.channel_rules : [],
      schedules: st.schedules || [],
    };
    localStorage.setItem(stateKey(), JSON.stringify(clean));
    fbWrite("state", clean);
  }
  function loadChatHistory() {
    if (!currentUser?.uid) return [];
    try {
      const parsed = JSON.parse(localStorage.getItem(chatKey()) || "[]");
      return Array.isArray(parsed) ? parsed.slice(-30) : [];
    } catch { return []; }
  }
  function saveChatHistory() {
    if (!currentUser?.uid) return;
    const trimmed = chatHistory.slice(-30);
    localStorage.setItem(chatKey(), JSON.stringify(trimmed));
    fbWrite("chat", trimmed);
    if (trimmed.length) {
      if (!activeThreadId) activeThreadId = `th-${Date.now()}`;
      const firstUser = trimmed.find((m) => m.role === "user")?.content || "Chat session";
      const entry = { id: activeThreadId, title: firstUser.slice(0, 42), updated_at: Date.now(), messages: trimmed };
      chatThreads = [entry, ...chatThreads.filter((t) => t.id !== activeThreadId)].slice(0, 20);
      saveThreads();
      renderRecentChats();
    }
  }

  async function pullFirebaseUserState(user) {
    setSyncStatus("Syncing…");
    try {
      const [stateSnap, chatSnap, thrSnap, skSnap, plSnap, setSnap] = await Promise.all([
        fbDb.ref(`autoshorts_users/${user.uid}/state`).once("value"),
        fbDb.ref(`autoshorts_users/${user.uid}/chat`).once("value"),
        fbDb.ref(`autoshorts_users/${user.uid}/threads`).once("value"),
        fbDb.ref(`autoshorts_users/${user.uid}/skills`).once("value"),
        fbDb.ref(`autoshorts_users/${user.uid}/plugins`).once("value"),
        fbDb.ref(`autoshorts_users/${user.uid}/settings`).once("value"),
      ]);
      if (stateSnap.val()) localStorage.setItem(stateKey(user.uid), JSON.stringify(stateSnap.val()));
      if (Array.isArray(chatSnap.val())) localStorage.setItem(chatKey(user.uid), JSON.stringify(chatSnap.val()));
      if (Array.isArray(thrSnap.val())) localStorage.setItem(threadsKey(user.uid), JSON.stringify(thrSnap.val()));
      if (Array.isArray(skSnap.val())) localStorage.setItem(skillsKey(user.uid), JSON.stringify(skSnap.val()));
      if (Array.isArray(plSnap.val())) localStorage.setItem(pluginsKey(user.uid), JSON.stringify(plSnap.val()));
      if (setSnap.val()) localStorage.setItem(settingsKey(user.uid), JSON.stringify(setSnap.val()));
      setSyncStatus("Synced", `Synced for ${user.email || user.uid}`);
    } catch (err) {
      setSyncStatus("Err", `Firebase read failed (${err.code || err.message}). Check RTDB Rules.`);
    }
  }

  function initFirebase() {
    try {
      if (window.firebase && CFG.firebase?.apiKey) {
        if (!firebase.apps.length) firebase.initializeApp(CFG.firebase);
        fbAuth = firebase.auth();
        fbDb = firebase.database();
        fbAuth.onAuthStateChanged(async (user) => {
          if (user) {
            if (currentUser && currentUser.uid !== user.uid) wipeSessionUI();
            currentUser = {
              uid: user.uid,
              name: user.displayName || user.email?.split("@")[0] || "User",
              sub: user.email || "Firebase Auth",
              photo: user.photoURL || "",
            };
            await pullFirebaseUserState(user);
            showApp();
          } else if (sessionStorage.getItem(SESSION_KEY) === "1") {
            currentUser = { uid: "owner-local", name: "Studio Owner", sub: "Passcode session (local only)", photo: "" };
            showApp();
          } else {
            wipeSessionUI();
            currentUser = null;
          }
        });
      }
    } catch (err) {
      $("authError").textContent = `Firebase init note: ${err.message}`;
    }
  }

  async function sha256Hex(str) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("as_theme", theme);
    $("themeIcon").innerHTML = theme === "dark"
      ? `<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>`
      : `<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>`;
  }

  async function loadOAuthStatus() {
    if (!API_BASE) return;
    try {
      const mr = await fetch(`${API_BASE}/api/oauth?mode=platforms`);
      if (mr.ok) {
        const mj = await mr.json();
        oauthExchangeReady = Boolean(mj.oauth_exchange_ready);
      }
      const idToken = await getFirebaseIdToken();
      if (idToken) {
        const sr = await fetch(`${API_BASE}/api/oauth?action=status`, {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (sr.ok) {
          const sj = await sr.json();
          oauthExchangeReady = oauthExchangeReady || Boolean(sj.oauth_exchange_ready);
          if (sj.offline && typeof sj.offline === "object") {
            Object.keys(platOffline).forEach((k) => { platOffline[k] = Boolean(sj.offline[k]); });
          }
        }
      }
    } catch {}
  }

  async function showApp() {
    $("authGate").classList.add("hidden");
    $("studioApp").classList.remove("hidden");
    $("userName").textContent = currentUser.name;
    $("userSub").textContent = currentUser.sub;
    $("userAvatar").innerHTML = currentUser.photo
      ? `<img src="${esc(currentUser.photo)}" alt="" />`
      : esc((currentUser.name[0] || "A").toUpperCase());
    $("oauthOriginBox").value = location.origin;

    await Promise.all([loadLatestVideo(), loadOAuthStatus()]);
    applySettingsToUI();
    renderAgents();
    renderDesigns();
    renderProviderBrands();
    renderSavedProviders();
    renderChatModelSwitcher();
    renderSidebarGift();
    renderPlatforms();
    renderMcpPresets();
    renderMcpSaved();
    renderSkills();
    renderPlugins();
    renderChannelRules();
    renderSchedules();
    renderLibrary();
    chatThreads = loadThreads();
    chatHistory = loadChatHistory();
    activeThreadId = chatThreads[0]?.id || "";
    renderRecentChats();
    $("messagesList").innerHTML = "";
    if (chatHistory.length) {
      chatHistory.forEach((m) => appendMsg(m.role, m.content, m.tools || [], null));
    } else {
      $("welcomeHero").classList.remove("hidden");
    }
    searchCatalog("", false);
    refreshRecentRuns();
  }

  function applySettingsToUI() {
    const s = loadSettings();
    if ($("chatLang")) $("chatLang").value = s.lang || "hi";
    if ($("setLang")) $("setLang").value = s.lang || "hi";
    if ($("setUploadMode")) $("setUploadMode").value = s.upload_mode || "preview_approve";
    if ($("setPrivacy")) $("setPrivacy").value = s.privacy || "public";
    if ($("setBrandHandle")) $("setBrandHandle").value = s.brand_handle || "@AutoShortsAI";
    if ($("setExtraTags")) $("setExtraTags").value = s.extra_hashtags || "";
    if ($("setAiMeta")) $("setAiMeta").checked = s.ai_metadata !== false;
    if ($("setAiDisclosure")) $("setAiDisclosure").checked = Boolean(s.ai_disclosure);
    if ($("setCleanVoice")) $("setCleanVoice").checked = s.clean_voice !== false;
  }

  function renderRecentChats() {
    const box = $("recentChatsList");
    if (!box) return;
    if (!chatThreads.length) {
      box.innerHTML = `<div style="padding:4px 14px;font-size:11.5px;color:var(--muted)">No saved chats yet</div>`;
      return;
    }
    box.innerHTML = chatThreads.slice(0, 12).map((t) =>
      `<button type="button" class="chat-thread-btn ${t.id === activeThreadId ? "active" : ""}" data-tid="${esc(t.id)}">${esc(t.title || "Chat")}</button>`
    ).join("");
    box.querySelectorAll("[data-tid]").forEach((b) => b.addEventListener("click", () => {
      const th = chatThreads.find((x) => x.id === b.dataset.tid);
      if (!th) return;
      activeThreadId = th.id;
      chatHistory = Array.isArray(th.messages) ? [...th.messages] : [];
      localStorage.setItem(chatKey(), JSON.stringify(chatHistory));
      $("messagesList").innerHTML = "";
      if (chatHistory.length) chatHistory.forEach((m) => appendMsg(m.role, m.content, m.tools || [], null));
      else $("welcomeHero").classList.remove("hidden");
      renderRecentChats();
      switchPane("chat");
    }));
  }

  async function refreshRecentRuns() {
    const box = $("recentRunsList");
    if (!box) return;
    const idToken = await getFirebaseIdToken();
    if (!idToken) { box.innerHTML = `<p class="item-desc">Google/Email sign-in required for live GitHub Actions status.</p>`; return; }
    try {
      const r = await fetch(`${API_BASE}/api/jobs?action=runs`, { headers: { Authorization: `Bearer ${idToken}` } });
      const d = await r.json();
      if (!r.ok || !d.ok || !Array.isArray(d.runs) || !d.runs.length) {
        box.innerHTML = `<p class="item-desc">${esc(d.reason || d.error || "No cloud runs found yet.")}</p>`;
        return;
      }
      box.innerHTML = d.runs.map((run) => `
        <div class="saved-prov-row ${run.status === "in_progress" ? "active" : ""}">
          <div class="saved-prov-meta">
            <div>
              <strong>${esc(run.name || "Cloud Pipeline")} · <span class="${run.conclusion === "success" ? "pill-ok" : (run.status === "completed" ? "pill-warn" : "pill-idle")}">${esc(run.conclusion || run.status)}</span></strong>
              <span>${Number(run.progress_pct || 0)}% · ${esc(run.current_step || "")}</span>
            </div>
          </div>
          <a class="btn-tonal" href="${esc(run.html_url || ACTIONS_URL)}" target="_blank" rel="noopener">View ↗</a>
        </div>`).join("");
    } catch (e) {
      box.innerHTML = `<p class="item-desc">Status error: ${esc(e.message)}</p>`;
    }
  }

  function switchPane(name) {
    document.querySelectorAll(".sb-item").forEach((el) => el.classList.toggle("active", el.dataset.pane === name));
    document.querySelectorAll(".pane").forEach((el) => el.classList.toggle("active", el.id === `pane-${name}`));
    $("activePaneLabel").textContent = PANE_LABELS[name] || "Studio";
    $("sidebar").classList.remove("open");
    $("sidebarBackdrop").classList.add("hidden");
  }

  async function loadLatestVideo() {
    try {
      const r = await fetch("data/pipeline_state.json", { cache: "no-store" });
      if (r.ok) {
        const d = await r.json();
        allVideos = Array.isArray(d.videos) ? d.videos : [];
        latestVideo = allVideos[0] || null;
      }
    } catch {}
  }

  function applyDesignPreset(slug) {
    const d = DESIGN_CATALOG.find((x) => x.slug === slug);
    if (!d) return;
    activeDesignPreset = d.slug.startsWith("native-") ? "" : d.slug;
    if ($("chatVideoMode")) $("chatVideoMode").value = d.mode;
    if ($("chatMood")) $("chatMood").value = d.mood;
    if ($("chatMusic")) $("chatMusic").value = d.music;
    if ($("activeDesignBar") && $("activeDesignText")) {
      $("activeDesignText").textContent = `Design: ${d.name}`;
      $("activeDesignBar").classList.remove("hidden");
    }
    switchPane("chat");
    $("chatInput")?.focus();
  }

  function renderDesigns() {
    const grid = $("designsGrid");
    if (!grid) return;
    const rows = designFilter === "all"
      ? DESIGN_CATALOG
      : designFilter === "3d"
      ? DESIGN_CATALOG.filter((x) => x.cat === "3d" || x.mode === "threejs_3d")
      : DESIGN_CATALOG.filter((x) => x.cat === designFilter);
    grid.innerHTML = rows.map((d) => {
      const swatchBg = d.thumb
        ? `linear-gradient(rgba(8,10,18,0.34),rgba(8,10,18,0.78)),url('${esc(d.thumb)}') center/cover,${d.grad}`
        : d.grad;
      const actionHtml = d.previewUrl
        ? `<div class="auth-btn-row" style="margin-top:auto">
             <button type="button" class="btn-primary use-design-btn" data-slug="${esc(d.slug)}">Use Design</button>
             <a class="btn-outline" href="${esc(d.previewUrl)}" target="_blank" rel="noopener">Preview ↗</a>
           </div>`
        : `<button type="button" class="btn-primary use-design-btn" style="margin-top:auto" data-slug="${esc(d.slug)}">Use Design</button>`;
      return `
      <div class="design-card">
        <div class="design-swatch" style="background:${swatchBg}">
          <span class="design-badge">${esc(d.src)}</span>
          <strong>${esc(d.name)}</strong>
        </div>
        <div class="design-body">
          <p>${esc(d.desc)}</p>
          <div class="design-meta">${esc(d.mode)} · ${esc(d.music)}</div>
          ${actionHtml}
        </div>
      </div>`;
    }).join("");
    grid.querySelectorAll(".use-design-btn").forEach((b) => b.addEventListener("click", () => applyDesignPreset(b.dataset.slug)));
  }

  function renderAgents() {
    const st = loadState();
    $("agentsGrid").innerHTML = st.agents.map((a) => `
      <div class="item-card">
        <div class="item-head">
          <div class="item-title">${LOGOS[a.brand] || LOGOS.gemini}<span>${esc(a.name)}</span></div>
          <span class="pill-ok">Ready</span>
        </div>
        <p class="item-desc">${esc(a.desc)}</p>
        <input data-ag-model="${esc(a.key)}" type="text" value="${esc(a.model)}" aria-label="Model for ${esc(a.name)}" />
        <button type="button" class="btn-tonal save-ag-btn" data-key="${esc(a.key)}">Save model</button>
      </div>`).join("");
    $("agentsGrid").querySelectorAll(".save-ag-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.key;
        const val = $("agentsGrid").querySelector(`[data-ag-model="${key}"]`).value.trim();
        const cur = loadState();
        const hit = cur.agents.find((x) => x.key === key);
        if (hit && val) {
          hit.model = val;
          saveState(cur);
          btn.textContent = "Saved";
          setTimeout(() => (btn.textContent = "Save model"), 1200);
        }
      });
    });
  }

  function renderSavedProviders() {
    const ks = loadKeys();
    const countEl = $("savedKeyCount");
    if (countEl) {
      countEl.textContent = `${ks.items.length} saved`;
      countEl.className = ks.items.length ? "pill-ok" : "pill-warn";
    }
    const box = $("savedProvidersList");
    if (!box) return;
    if (!ks.items.length) {
      box.innerHTML = `<p class="item-desc">Abhi koi API key saved nahi hai. Neeche se provider select karke apni key add karo — uske bina Chat Studio locked rahega.</p>`;
      return;
    }
    box.innerHTML = ks.items.map((p) => {
      const active = p.id === (ks.activeId || ks.items[0].id);
      const brandKey = (PROVIDER_BRANDS.find((b) => b.name.toLowerCase() === (p.name || "").toLowerCase()) || {}).key || "custom";
      return `
        <div class="saved-prov-row ${active ? "active" : ""}">
          <div class="saved-prov-meta">
            <div class="logo-box">${LOGOS[brandKey] || LOGOS.custom}</div>
            <div>
              <strong>${esc(p.name)} ${active ? '<span class="pill-ok">Active</span>' : ""}</strong>
              <span>${esc(p.model_id)} · ${esc(maskKey(p.api_key))}</span>
            </div>
          </div>
          <div class="auth-btn-row">
            ${active ? "" : `<button type="button" class="btn-tonal use-prov-btn" data-id="${esc(p.id)}">Use active</button>`}
            <button type="button" class="btn-outline del-prov-btn" data-id="${esc(p.id)}">Delete</button>
          </div>
        </div>`;
    }).join("");
    box.querySelectorAll(".use-prov-btn").forEach((b) => b.addEventListener("click", () => {
      const cur = loadKeys();
      cur.activeId = b.dataset.id;
      saveKeys(cur);
      renderSavedProviders();
      renderChatModelSwitcher();
    }));
    box.querySelectorAll(".del-prov-btn").forEach((b) => b.addEventListener("click", () => {
      const cur = loadKeys();
      cur.items = cur.items.filter((x) => x.id !== b.dataset.id);
      if (cur.activeId === b.dataset.id) cur.activeId = cur.items[0]?.id || "";
      saveKeys(cur);
      renderSavedProviders();
      renderChatModelSwitcher();
    }));
  }

  function renderProviderBrands() {
    $("providerBrandGrid").innerHTML = PROVIDER_BRANDS.map((p) => `
      <button type="button" class="brand-card" data-key="${esc(p.key)}">
        <div class="logo-box">${LOGOS[p.key] || LOGOS.custom}</div>
        <div><strong>${esc(p.name)}</strong><span>${esc(p.hint)}</span></div>
      </button>`).join("");
    $("providerBrandGrid").querySelectorAll(".brand-card").forEach((b) => {
      b.addEventListener("click", () => {
        const p = PROVIDER_BRANDS.find((x) => x.key === b.dataset.key);
        if (!p) return;
        $("cpName").value = p.name === "Custom Provider" ? "" : p.name;
        $("cpBaseUrl").value = p.base;
        $("cpModel").value = p.model;
        $("cpStatus").textContent = `${p.name} selected — add API key & save.`;
        $("cpName").scrollIntoView({ behavior: "smooth", block: "center" });
        (p.base ? $("cpKey") : $("cpName")).focus();
      });
    });
  }

  function loadGis() {
    return new Promise((resolve, reject) => {
      if (window.google?.accounts?.oauth2) return resolve();
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error("Google OAuth script failed to load."));
      document.head.appendChild(s);
    });
  }

  async function finishGoogleConnect(key, accessToken, offlineSaved = false) {
    const st = $("platGlobalStatus");
    platTokens[key] = accessToken;
    if (offlineSaved) platOffline[key] = true;
    const label = key === "youtube" ? "YouTube" : "Google Drive";
    st.textContent = offlineSaved
      ? `${label} connected · 24x7 Auto-Upload Vault saved ✓`
      : `${label} connected · Ready for 1-click upload!`;
    if (key === "gdrive" && accessToken.startsWith("ya29.")) {
      try {
        const q = encodeURIComponent("name='AutoShorts-Studio' and mimeType='application/vnd.google-apps.folder' and trashed=false");
        const lr = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&pageSize=1`, { headers: { Authorization: `Bearer ${accessToken}` } });
        let fid = (await lr.json()).files?.[0]?.id;
        if (!fid) {
          const cr = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", {
            method: "POST",
            headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
            body: JSON.stringify({ name: "AutoShorts-Studio", mimeType: "application/vnd.google-apps.folder" }),
          });
          fid = (await cr.json()).id;
        }
        if (fid) st.textContent = `Google Drive connected · AutoShorts-Studio ID: ${fid}`;
      } catch {}
    }
    renderPlatforms();
  }

  async function connectPlatform(key) {
    const st = $("platGlobalStatus");
    const inp = document.querySelector(`[data-plat-cid="${key}"]`);
    const cid = ((inp ? inp.value : "") || localStorage.getItem(platCidKey(key)) || PLAT_DEFAULTS[key] || "").trim();
    if (!cid) {
      st.textContent = `${key} App ID abhi set nahi hai — neeche "Developer settings" mein ek baar add kar do.`;
      const fold = $("devOauthFold");
      if (fold) fold.open = true;
      inp?.focus();
      return;
    }
    localStorage.setItem(platCidKey(key), cid);

    if (key === "youtube" || key === "gdrive") {
      const scope = key === "youtube"
        ? "https://www.googleapis.com/auth/youtube.upload"
        : "https://www.googleapis.com/auth/drive.file";
      st.textContent = `Opening separate ${key === "youtube" ? "YouTube" : "Google Drive"} consent popup…`;
      try {
        await loadGis();
        const runImplicitTokenClient = () => {
          const tc = google.accounts.oauth2.initTokenClient({
            client_id: cid,
            scope,
            callback: async (resp) => {
              if (!resp?.access_token) {
                st.textContent = `${key} sign-in cancelled (${resp?.error || "no token"}).`;
                return;
              }
              await finishGoogleConnect(key, resp.access_token, false);
            },
          });
          tc.requestAccessToken({ prompt: "consent" });
        };

        const idToken = await getFirebaseIdToken();
        if (oauthExchangeReady && API_BASE && idToken && google.accounts.oauth2.initCodeClient) {
          const cc = google.accounts.oauth2.initCodeClient({
            client_id: cid,
            scope,
            ux_mode: "popup",
            select_account: true,
            callback: async (resp) => {
              if (!resp?.code) {
                st.textContent = `${key} sign-in cancelled (${resp?.error || "no code"}).`;
                return;
              }
              st.textContent = "Saving offline auto-upload token securely…";
              try {
                const er = await fetch(`${API_BASE}/api/oauth`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
                  body: JSON.stringify({ action: "exchange_google", code: resp.code, platform: key, client_id: cid }),
                });
                const ej = await er.json();
                if (ej.ok && ej.access_token) {
                  await finishGoogleConnect(key, ej.access_token, Boolean(ej.offline_saved));
                } else {
                  st.textContent = `${ej.error || "Code exchange failed"} — falling back to direct browser OAuth…`;
                  runImplicitTokenClient();
                }
              } catch {
                runImplicitTokenClient();
              }
            },
          });
          cc.requestCode();
        } else {
          runImplicitTokenClient();
        }
      } catch (err) {
        st.textContent = err.message;
      }
      return;
    }

    const redirectUri = encodeURIComponent(`${API_BASE || location.origin}/api/oauth?callback=${key}`);
    const state = encodeURIComponent(`${activeUid()}:${key}:${Date.now()}`);
    const url = key === "instagram"
      ? `https://www.facebook.com/v20.0/dialog/oauth?client_id=${encodeURIComponent(cid)}&redirect_uri=${redirectUri}&scope=instagram_basic,instagram_content_publish,pages_show_list&response_type=code&state=${state}`
      : key === "facebook"
      ? `https://www.facebook.com/v20.0/dialog/oauth?client_id=${encodeURIComponent(cid)}&redirect_uri=${redirectUri}&scope=pages_manage_posts,pages_read_engagement,pages_show_list&response_type=code&state=${state}`
      : `https://www.tiktok.com/v2/auth/authorize/?client_key=${encodeURIComponent(cid)}&redirect_uri=${redirectUri}&scope=user.info.basic,video.publish&response_type=code&state=${state}`;
    window.open(url, `oauth_${key}`, "width=540,height=700");
    st.textContent = `Opened separate ${key} OAuth page — finish sign-in in the popup.`;
  }

  window.addEventListener("message", (ev) => {
    const d = ev?.data;
    if (!d || d.type !== "autoshorts_oauth" || !d.platform) return;
    const st = $("platGlobalStatus");
    if (d.ok) {
      platTokens[d.platform] = d.access_token || (d.code_received ? "oauth_code_verified" : "connected");
      if (st) st.textContent = `${d.platform} OAuth connected!`;
      renderPlatforms();
    } else if (st && d.error) {
      st.textContent = `${d.platform} OAuth failed: ${d.error}`;
    }
  });

  function renderPlatforms() {
    const items = [
      { key: "youtube", name: "YouTube Shorts", desc: "Auto-upload Shorts directly to your YouTube channel.", placeholder: "Google OAuth Web Client ID", def: DEFAULT_GOOGLE_CID, idle: "Ready" },
      { key: "gdrive", name: "Google Drive (5 TB)", desc: "Save final videos & assets in your AutoShorts-Studio folder.", placeholder: "Google OAuth Web Client ID", def: DEFAULT_GOOGLE_CID, idle: "Ready" },
      { key: "instagram", name: "Instagram Reels", desc: "Connect your Instagram Business account via Meta OAuth.", placeholder: "Meta App ID", def: DEFAULT_META_ID, idle: "Setup" },
      { key: "facebook", name: "Facebook Reels", desc: "Connect your Facebook Page via Meta OAuth.", placeholder: "Meta App ID", def: DEFAULT_META_ID, idle: "Setup" },
      { key: "tiktok", name: "TikTok", desc: "Publish Reels/Videos via TikTok Content Posting API.", placeholder: "TikTok Client Key", def: DEFAULT_TIKTOK_KEY, idle: "Setup" },
    ];
    $("platformsGrid").innerHTML = items.map((p) => {
      const hasOffline = Boolean(platOffline[p.key]);
      const live = Boolean(platTokens[p.key] || hasOffline);
      const configured = Boolean((localStorage.getItem(platCidKey(p.key)) || p.def || "").trim());
      const badgeText = hasOffline ? "Auto Ready ✓" : (live ? "Connected" : (configured ? "Ready" : esc(p.idle)));
      const badgeCls = live ? "pill-ok" : (configured ? "pill-ok" : "pill-warn");
      return `
        <div class="item-card">
          <div class="item-head">
            <div class="item-title">${LOGOS[p.key]}<span>${esc(p.name)}</span></div>
            <span class="${badgeCls}">${badgeText}</span>
          </div>
          <p class="item-desc">${esc(p.desc)}</p>
          <div class="auth-btn-row" style="margin-top:auto">
            <button type="button" class="btn-primary conn-btn" data-key="${esc(p.key)}">${live ? "Reconnect" : "Connect"}</button>
            <button type="button" class="btn-outline disc-btn" data-key="${esc(p.key)}" ${live ? "" : "disabled"}>Disconnect</button>
          </div>
        </div>`;
    }).join("");
    const devBox = $("devPlatFields");
    if (devBox) {
      devBox.innerHTML = items.map((p) => {
        const val = localStorage.getItem(platCidKey(p.key)) || p.def || "";
        return `
          <div class="field">
            <label>${esc(p.name)} ID</label>
            <input data-plat-cid="${esc(p.key)}" type="text" value="${esc(val)}" placeholder="${esc(p.placeholder)}" autocomplete="off" />
          </div>`;
      }).join("");
      devBox.querySelectorAll("[data-plat-cid]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const v = inp.value.trim();
          if (v) localStorage.setItem(platCidKey(inp.dataset.platCid), v);
          else localStorage.removeItem(platCidKey(inp.dataset.platCid));
          renderPlatforms();
        });
      });
    }
    $("platformsGrid").querySelectorAll(".conn-btn").forEach((b) => b.addEventListener("click", () => connectPlatform(b.dataset.key)));
    $("platformsGrid").querySelectorAll(".disc-btn").forEach((b) => b.addEventListener("click", async () => {
      const k = b.dataset.key;
      platTokens[k] = "";
      platOffline[k] = false;
      renderPlatforms();
      try {
        const idToken = await getFirebaseIdToken();
        if (API_BASE && idToken) {
          await fetch(`${API_BASE}/api/oauth?platform=${encodeURIComponent(k)}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${idToken}` },
          });
        }
      } catch {}
    }));
  }

  function renderChannelRules() {
    const box = $("channelRulesList");
    if (!box) return;
    const st = loadState();
    const rules = Array.isArray(st.channel_rules) ? st.channel_rules : [];
    if (!rules.length) {
      box.innerHTML = `<div class="item-card"><p class="item-desc">Abhi koi per-platform topic rule nahi hai. Upar se add karo ya Chat Studio mein bol do: <em>&ldquo;YouTube pe coding, Insta pe horror story&rdquo;</em>.</p></div>`;
      return;
    }
    box.innerHTML = rules.map((r) => `
      <div class="item-card">
        <div class="item-head">
          <div class="item-title">${LOGOS[r.platform] || LOGOS.youtube}<span>${esc(r.platform.toUpperCase())}</span></div>
          <span class="${r.enabled !== false ? "pill-ok" : "pill-idle"}">${r.enabled !== false ? esc(r.time_ist || "08:00") + " IST" : "Paused"}</span>
        </div>
        <p class="item-desc"><strong>Topic:</strong> ${esc(r.topic_niche)}<br/>Style: <code>${esc(r.video_mode || "motion_cards")}</code> · Music: <code>${esc(r.music_style || "lofi_pulse")}</code> · Mood: ${esc(r.mood || "cinematic_dark")}</p>
        <div class="auth-btn-row" style="margin-top:auto">
          <button type="button" class="btn-tonal tog-cr" data-plat="${esc(r.platform)}">${r.enabled !== false ? "Pause" : "Resume"}</button>
          <button type="button" class="btn-outline del-cr" data-plat="${esc(r.platform)}">Delete</button>
        </div>
      </div>`).join("");
    box.querySelectorAll(".tog-cr").forEach((b) => b.addEventListener("click", () => {
      const cur = loadState();
      const hit = (cur.channel_rules || []).find((x) => x.platform === b.dataset.plat);
      if (hit) hit.enabled = hit.enabled === false;
      saveState(cur); renderChannelRules();
    }));
    box.querySelectorAll(".del-cr").forEach((b) => b.addEventListener("click", () => {
      const cur = loadState();
      cur.channel_rules = (cur.channel_rules || []).filter((x) => x.platform !== b.dataset.plat);
      saveState(cur); renderChannelRules();
    }));
  }

  function renderSchedules() {
    const st = loadState();
    $("schedulesList").innerHTML = st.schedules.map((s) => `
      <div class="item-card">
        <div class="item-head">
          <div class="item-title">${esc(s.name)}</div>
          <span class="${s.enabled ? "pill-ok" : "pill-idle"}">${s.enabled ? esc(s.time_ist) + " IST" : "Paused"}</span>
        </div>
        <p class="item-desc">Mode: <code>${esc(s.upload_mode)}</code> · Lang: ${esc(s.lang)} · ${(s.platforms || []).join(", ")}</p>
        <div class="auth-btn-row">
          <button type="button" class="btn-tonal tog-sch" data-id="${esc(s.id)}">${s.enabled ? "Pause" : "Resume"}</button>
          <button type="button" class="btn-outline del-sch" data-id="${esc(s.id)}">Delete</button>
        </div>
      </div>`).join("");
    $("schedulesList").querySelectorAll(".tog-sch").forEach((b) => b.addEventListener("click", () => {
      const cur = loadState();
      const h = cur.schedules.find((x) => x.id === b.dataset.id);
      if (h) h.enabled = !h.enabled;
      saveState(cur); renderSchedules();
    }));
    $("schedulesList").querySelectorAll(".del-sch").forEach((b) => b.addEventListener("click", () => {
      const cur = loadState();
      cur.schedules = cur.schedules.filter((x) => x.id !== b.dataset.id);
      saveState(cur); renderSchedules();
    }));
  }

  function setRemixReference(label) {
    activeRemixRef = String(label || "").trim();
    if ($("activeRemixBar") && $("activeRemixText")) {
      $("activeRemixText").textContent = `Remix: ${activeRemixRef.slice(0, 42)}`;
      $("activeRemixBar").classList.remove("hidden");
    }
    switchPane("chat");
    if ($("chatInput")) {
      $("chatInput").placeholder = "Naya topic likho — is video ka style rakh kar naya Short bana denge…";
      $("chatInput").focus();
    }
  }

  function renderLibrary() {
    const vids = allVideos.length ? allVideos : (latestVideo ? [latestVideo] : []);
    if (!vids.length) {
      $("libraryGrid").innerHTML = `<div class="item-card"><p class="item-desc">No rendered Shorts loaded yet.</p></div>`;
      return;
    }
    $("libraryGrid").innerHTML = vids.map((v, idx) => `
      <div class="item-card">
        <div class="item-head"><span class="item-title">${esc(v.title || "Short " + (idx + 1))}</span><span class="pill-ok">${esc(v.lang || "hi")} · 1080×1920</span></div>
        <video controls playsinline preload="metadata" poster="${esc(v.poster_web_path || "media/latest_poster.jpg")}" src="${esc(v.video_web_path || "media/latest_short.mp4")}" style="width:100%;max-height:360px;border-radius:12px;background:#000"></video>
        <p class="item-desc">${esc(v.voice_engine || "gemini-3.8-flash-tts")} · ${Number(v.duration || 0).toFixed(1)}s</p>
        <div class="auth-btn-row">
          <a class="btn-tonal" href="${esc(v.video_web_path || "media/latest_short.mp4")}" download>Download MP4</a>
          <button type="button" class="btn-outline remix-vid-btn" data-ref="${esc(v.title || v.repo || v.job_id || "Preview Short")}">Remix / Change Topic</button>
        </div>
      </div>`).join("");
    $("libraryGrid").querySelectorAll(".remix-vid-btn").forEach((b) => b.addEventListener("click", () => setRemixReference(b.dataset.ref)));
  }

  function renderMcpPresets() {
    const g = $("mcpPresetsGrid");
    if (!g) return;
    g.innerHTML = MCP_PRESETS.map((m, i) => `
      <button type="button" class="brand-card" data-mcp-idx="${i}">
        <div class="logo-box">${LOGOS[m.key] || LOGOS.custom}</div>
        <div><strong>${esc(m.name)}</strong><span>${esc(m.hint)}</span></div>
      </button>`).join("");
    g.querySelectorAll("[data-mcp-idx]").forEach((b) => b.addEventListener("click", () => {
      const m = MCP_PRESETS[Number(b.dataset.mcpIdx)];
      if (!m) return;
      $("mcpName").value = m.name === "Custom Remote MCP" ? "" : m.name;
      $("mcpUrl").value = m.url;
      $("mcpAuthType").value = m.auth;
      $("mcpStatus").textContent = `${m.name} selected — add OAuth/Bearer token & click Test & Connect.`;
      ($("mcpUrl").value ? $("mcpToken") : $("mcpUrl")).focus();
    }));
  }

  function renderMcpSaved() {
    const list = loadMcp();
    const badge = $("mcpCountBadge");
    if (badge) {
      badge.textContent = `${list.length} connected`;
      badge.className = list.length ? "pill-ok" : "pill-warn";
    }
    const box = $("mcpSavedList");
    if (!box) return;
    if (!list.length) {
      box.innerHTML = `<p class="item-desc">Abhi koi Remote MCP connected nahi hai. Upar se preset select karke HTTPS endpoint &amp; OAuth token se connect karo.</p>`;
      return;
    }
    box.innerHTML = list.map((m) => `
      <div class="saved-prov-row active">
        <div class="saved-prov-meta">
          <div class="logo-box">${LOGOS.custom}</div>
          <div>
            <strong>${esc(m.name)} <span class="pill-ok">${Number(m.tools_count || 0)} tools</span></strong>
            <span>${esc(m.url)} · ${m.token ? esc(maskKey(m.token)) : "public"}</span>
          </div>
        </div>
        <button type="button" class="btn-outline del-mcp-btn" data-id="${esc(m.id)}">Disconnect</button>
      </div>`).join("");
    box.querySelectorAll(".del-mcp-btn").forEach((b) => b.addEventListener("click", () => {
      saveMcp(loadMcp().filter((x) => x.id !== b.dataset.id));
      renderMcpSaved();
    }));
  }

  function renderSkills() {
    const list = loadSkills();
    const badge = $("skillsCountBadge");
    if (badge) {
      badge.textContent = `${list.length} uploaded`;
      badge.className = list.length ? "pill-ok" : "pill-warn";
    }
    const box = $("skillsList");
    if (!box) return;
    if (!list.length) {
      box.innerHTML = `<p class="item-desc">Abhi koi skill file upload nahi hui hai. Upar se <code>.md</code>, <code>.txt</code> ya <code>.json</code> skill upload karo.</p>`;
      return;
    }
    box.innerHTML = list.map((s) => `
      <div class="saved-prov-row ${s.active !== false ? "active" : ""}">
        <div class="saved-prov-meta">
          <div class="logo-box">${LOGOS.claude}</div>
          <div>
            <strong>${esc(s.name)} <span class="${s.active !== false ? "pill-ok" : "pill-idle"}">${s.active !== false ? "Active" : "Paused"}</span></strong>
            <span>${esc(String(s.content || "").slice(0, 90))}… (${Math.max(1, Math.round((s.size || 0) / 1024))} KB)</span>
          </div>
        </div>
        <div class="auth-btn-row">
          <button type="button" class="btn-tonal tog-skill-btn" data-id="${esc(s.id)}">${s.active !== false ? "Pause" : "Enable"}</button>
          <button type="button" class="btn-outline del-skill-btn" data-id="${esc(s.id)}">Delete</button>
        </div>
      </div>`).join("");
    box.querySelectorAll(".tog-skill-btn").forEach((b) => b.addEventListener("click", () => {
      const cur = loadSkills();
      const h = cur.find((x) => x.id === b.dataset.id);
      if (h) h.active = h.active === false;
      saveSkills(cur); renderSkills();
    }));
    box.querySelectorAll(".del-skill-btn").forEach((b) => b.addEventListener("click", () => {
      saveSkills(loadSkills().filter((x) => x.id !== b.dataset.id));
      renderSkills();
    }));
  }

  function renderPlugins() {
    const box = $("pluginsGrid");
    if (!box) return;
    const list = loadPlugins();
    box.innerHTML = list.map((p) => `
      <div class="item-card">
        <div class="toggle-row">
          <strong style="font-size:14px">${esc(p.name)}</strong>
          <label class="toggle-switch">
            <input type="checkbox" data-plug-id="${esc(p.id)}" ${p.enabled ? "checked" : ""} />
            <span class="toggle-slider"></span>
          </label>
        </div>
        <p class="item-desc">${esc(p.desc || p.url || "Custom plugin")}</p>
        ${p.custom ? `<button type="button" class="btn-outline del-plug-btn" data-id="${esc(p.id)}" style="align-self:flex-start">Remove</button>` : ""}
      </div>`).join("");
    box.querySelectorAll("[data-plug-id]").forEach((cb) => cb.addEventListener("change", () => {
      const cur = loadPlugins();
      const h = cur.find((x) => x.id === cb.dataset.plugId);
      if (h) h.enabled = cb.checked;
      savePlugins(cur);
    }));
    box.querySelectorAll(".del-plug-btn").forEach((b) => b.addEventListener("click", () => {
      savePlugins(loadPlugins().filter((x) => x.id !== b.dataset.id));
      renderPlugins();
    }));
  }

  async function searchCatalog(q, append = false) {
    catalogQuery = q;
    if (!append) catalogOffset = 0;
    $("catalogSummary").textContent = append ? "Loading more…" : "Loading 10,000+ index…";
    try {
      let data = null;
      try {
        const r = await fetch(`${API_BASE}/api/catalog?q=${encodeURIComponent(q)}&cat=${encodeURIComponent(catalogCat)}&offset=${catalogOffset}&limit=48`);
        if (r.ok) data = await r.json();
      } catch {}
      if (!data) {
        const r2 = await fetch("https://openrouter.ai/api/v1/models");
        const j2 = await r2.json();
        const all = (j2.data || []).map((m) => ({
          id: m.id, provider: String(m.id).split("/")[0], base_url: "https://openrouter.ai/api/v1",
          free: String(m.pricing?.prompt || "1") === "0", category: "llm",
        }));
        const ql = q.toLowerCase();
        const f = all.filter((m) => (!ql || m.id.toLowerCase().includes(ql)) && (catalogCat !== "free" || m.free));
        data = { total_live_models: f.length, hub_index_hint: "10,000+", models: f.slice(catalogOffset, catalogOffset + 48) };
      }
      const rows = data.models || [];
      $("catalogSummary").textContent = `${data.total_live_models || rows.length} matched · ${data.hub_index_hint || "10,000+"} Hub models`;
      const html = rows.map((m) => `
        <div class="item-card">
          <div class="item-head"><span class="item-title" style="font-size:12.5px;word-break:break-all">${esc(m.id)}</span><span class="${m.free ? "pill-ok" : "pill-idle"}">${m.free ? "Free" : esc(m.provider)}</span></div>
          <div class="muted-mono">${esc(m.source || m.provider)} · ${esc(m.category || "llm")}</div>
          <button type="button" class="btn-tonal pick-m" data-base="${esc(m.base_url)}" data-model="${esc(m.id)}">Use model</button>
        </div>`).join("");
      if (append) $("catalogList").insertAdjacentHTML("beforeend", html);
      else $("catalogList").innerHTML = html || `<p class="item-desc">No models matched — try another keyword like <code>llama</code>, <code>flux</code>, <code>qwen</code>, or <code>tts</code>.</p>`;

      $("catalogList").querySelectorAll(".pick-m").forEach((b) => {
        if (b.dataset.bound) return;
        b.dataset.bound = "1";
        b.addEventListener("click", () => {
          $("cpName").value = b.dataset.model.split("/")[0] || "Custom";
          $("cpBaseUrl").value = b.dataset.base;
          $("cpModel").value = b.dataset.model;
          $("cpStatus").textContent = "Loaded above — add API key & save.";
          $("cpKey")?.scrollIntoView({ behavior: "smooth", block: "center" });
        });
      });
      const moreBtn = $("catalogMoreBtn");
      if (moreBtn) {
        const hasMore = (catalogOffset + rows.length) < Number(data.total_live_models || 0);
        moreBtn.classList.toggle("hidden", !hasMore);
      }
      catalogOffset += rows.length;
    } catch (e) {
      $("catalogSummary").textContent = e.message;
    }
  }

  function appendMsg(role, text, tools = [], video = null, extraHtml = "") {
    $("welcomeHero").classList.add("hidden");
    const row = document.createElement("div");
    row.className = `msg ${role}`;
    const toolHtml = tools.length ? `<div class="tool-row">${tools.map((t) => `<span class="tool-chip">${esc(t)}</span>`).join("")}</div>` : "";
    let videoHtml = "";
    if (video) {
      videoHtml = `
        <div class="video-card">
          <video controls playsinline preload="metadata" poster="${esc(video.poster_web_path || "media/latest_poster.jpg")}" src="${esc(video.video_web_path || "media/latest_short.mp4")}"></video>
          <div class="vc-meta">
            <div class="vc-title">${esc(video.title || "Sample AI Short")}</div>
            <div class="muted-mono">${esc(video.voice_engine || "gemini-3.8-flash-tts")} · ${Number(video.duration || 0).toFixed(1)}s</div>
            <audio class="vc-audio" controls preload="metadata" src="${esc(video.audio_web_path || "media/latest_voice.mp3")}"></audio>
            <div class="vc-actions">
              <a class="btn-tonal" href="${esc(video.video_web_path || "media/latest_short.mp4")}" download>Download MP4</a>
              <button type="button" class="btn-primary approve-btn">Approve &amp; Upload</button>
              <button type="button" class="btn-outline remix-inline-btn" data-ref="${esc(video.title || video.repo || "Preview Short")}">Remix Topic</button>
              <button type="button" class="btn-outline sheet-btn">Safe area</button>
            </div>
          </div>
        </div>`;
    }
    const isAssistant = role === "assistant";
    const ttsHtml = isAssistant
      ? `<div class="tts-row"><button type="button" class="tts-btn" data-tts="1">🔊 Listen (Human Voice)</button><span class="tts-status muted-mono"></span></div>`
      : "";
    const adHtml = isAssistant ? msgAdHtml() : "";
    row.innerHTML = `${toolHtml}<div class="bubble">${esc(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\n/g, "<br/>")}${extraHtml}${videoHtml}${ttsHtml}${adHtml}</div>`;
    row.querySelectorAll(".tts-btn").forEach((btn) => btn.addEventListener("click", async () => {
      const stat = row.querySelector(".tts-status");
      const gemKey = findGeminiKey();
      if (!gemKey) {
        if (stat) stat.textContent = "Human emotional voice ke liye AI Providers mein Gemini API key add karo.";
        return;
      }
      const idToken = await getFirebaseIdToken();
      if (!idToken) { if (stat) stat.textContent = "Sign in with Google/Email first."; return; }
      btn.disabled = true;
      btn.textContent = "Generating voice…";
      if (stat) stat.textContent = "";
      try {
        const tr = await fetch(`${API_BASE}/api/tts`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({
            text,
            api_key: gemKey,
            voice_name: $("chatVoice")?.value || "Puck",
            mood: $("chatMood")?.value || "warm",
            lang: /[\u0900-\u097F]/.test(text) ? "hi" : (($("chatLang")?.value === "en") ? "en" : "hi"),
          }),
        });
        const td = await tr.json();
        if (!tr.ok || !td.ok || !td.audio_base64) {
          if (stat) stat.textContent = td.message || td.error || `HTTP ${tr.status}`;
        } else {
          const oldAudio = row.querySelector(".tts-inline-audio");
          if (oldAudio) oldAudio.remove();
          const audio = document.createElement("audio");
          audio.className = "tts-inline-audio";
          audio.controls = true;
          audio.autoplay = true;
          audio.src = `data:${td.mimeType || "audio/wav"};base64,${td.audio_base64}`;
          row.querySelector(".tts-row")?.appendChild(audio);
          if (stat) stat.textContent = `${td.engine} · ${td.voice}`;
        }
      } catch (e) {
        if (stat) stat.textContent = e.message;
      } finally {
        btn.disabled = false;
        btn.textContent = "🔊 Listen (Human Voice)";
      }
    }));
    row.querySelectorAll(".goto-providers-btn").forEach((b) => b.addEventListener("click", () => {
      switchPane("providers");
      $("cpKey")?.focus();
    }));
    row.querySelectorAll(".sheet-btn").forEach((b) => b.addEventListener("click", () => $("sheetModal").classList.remove("hidden")));
    const uploadPreviewDirectToYouTube = async (videoObj, btn) => {
      const mp4Url = videoObj?.video_web_path || "media/latest_short.mp4";
      btn.textContent = "Downloading MP4…";
      const mp4Res = await fetch(mp4Url, { cache: "no-store" });
      if (!mp4Res.ok) throw new Error(`Preview MP4 load failed (HTTP ${mp4Res.status})`);
      const mp4Blob = await mp4Res.blob();

      const s = loadSettings();
      const rawTitle = String(videoObj?.title || "AI Trending Short").slice(0, 92).trim();
      const ytTitle = /#shorts/i.test(rawTitle) ? rawTitle : `${rawTitle.slice(0, 84)} #shorts`.trim();
      const baseDesc = String(videoObj?.description || `${rawTitle}\n\n#shorts #viral #ai`).trim();
      const extraTags = String(s.extra_hashtags || "").trim();
      let ytDesc = extraTags && !baseDesc.includes(extraTags) ? `${baseDesc}\n\n${extraTags}` : baseDesc;
      if (s.ai_disclosure) ytDesc = `${ytDesc}\n\n#MadeWithAI #AIGenerated`;
      const metaObj = {
        snippet: {
          title: ytTitle,
          description: ytDesc.slice(0, 4500),
          tags: Array.isArray(videoObj?.tags) ? videoObj.tags.slice(0, 15) : ["shorts", "viral", "ai"],
          categoryId: "28",
          defaultLanguage: ($("chatLang")?.value || s.lang || "hi") === "hi" ? "hi" : "en",
        },
        status: {
          privacyStatus: s.privacy || "public",
          selfDeclaredMadeForKids: false,
          ...(s.ai_disclosure ? { containsSyntheticMedia: true } : {}),
        },
      };

      btn.textContent = "Uploading to YouTube…";
      const boundary = `as_yt_${Date.now()}_${Math.random().toString(16).slice(2, 8)}`;
      const headPart =
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
        `${JSON.stringify(metaObj)}\r\n` +
        `--${boundary}\r\nContent-Type: video/mp4\r\n\r\n`;
      const bodyBlob = new Blob([headPart, mp4Blob, `\r\n--${boundary}--`]);

      const upRes = await fetch("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${platTokens.youtube}`,
          "Content-Type": `multipart/related; boundary=${boundary}`,
        },
        body: bodyBlob,
      });
      const upJson = await upRes.json().catch(() => ({}));
      if (!upRes.ok) {
        const reason = upJson?.error?.errors?.[0]?.reason || "";
        const msg = upJson?.error?.message || `HTTP ${upRes.status}`;
        if (reason === "youtubeSignupRequired") {
          appendMsg(
            "assistant",
            "Aapne jo Google account choose kiya hai us par abhi **YouTube channel bana hua nahi hai** (`youtubeSignupRequired`). Ek baar [youtube.com/create_channel](https://www.youtube.com/create_channel) khol ke channel activate karo, phir Connect YouTube dabao!",
            ["error"]
          );
          return false;
        }
        if (upRes.status === 401) {
          platTokens.youtube = "";
          renderPlatforms();
          appendMsg("assistant", `YouTube token expire/invalid ho gaya (${esc(msg)}). **Connect Platforms** mein **Reconnect** dabao.`, ["error"]);
          return false;
        }
        throw new Error(msg);
      }

      const vid = upJson.id || "";
      const actualPrivacy = upJson.status?.privacyStatus || s.privacy || "public";
      const privNote = actualPrivacy === "private" && (s.privacy || "public") !== "private"
        ? " _(YouTube ne visibility `private` rakhi hai jab tak Google OAuth App Verification approve nahi hota)_"
        : "";
      appendMsg(
        "assistant",
        `Direct Browser Upload complete! Aapke apne YouTube channel par upload ho gaya: ${vid ? `[youtube.com/shorts/${esc(vid)}](https://youtube.com/shorts/${esc(vid)})` : "Uploaded"} (${esc(actualPrivacy)})${privNote}`,
        ["youtube_uploaded"]
      );
      return true;
    };

    row.querySelectorAll(".remix-inline-btn").forEach((b) => b.addEventListener("click", () => setRemixReference(b.dataset.ref)));
    row.querySelectorAll(".approve-btn").forEach((b) => b.addEventListener("click", async () => {
      const targets = Object.keys(platTokens).filter((k) => k !== "gdrive" && Boolean(platTokens[k] || platOffline[k]));
      if (!targets.length) {
        switchPane("platforms");
        appendMsg("assistant", "Upload ke liye pehle **Connect Platforms** mein YouTube / Instagram / Facebook / TikTok connect karo.");
        return;
      }
      b.disabled = true;
      b.textContent = "Uploading…";
      try {
        const canDirectBrowserYT = Boolean(platTokens.youtube && platTokens.youtube.startsWith("ya29.") && !platOffline.youtube);
        let remainingTargets = [...targets];
        if (canDirectBrowserYT && remainingTargets.includes("youtube")) {
          const okYt = await uploadPreviewDirectToYouTube(video, b);
          if (!okYt) return;
          remainingTargets = remainingTargets.filter((t) => t !== "youtube");
          if (!remainingTargets.length) return;
        }

        const idToken = await getFirebaseIdToken();
        if (!idToken) {
          appendMsg("assistant", "Cloud worker upload ke liye Google/Email sign-in zaroori hai.");
          return;
        }
        const dr = await fetch(`${API_BASE}/api/jobs`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({
            action: "dispatch",
            inputs: {
              lang: $("chatLang")?.value || loadSettings().lang || "hi",
              theme: "auto",
              video_mode: $("chatVideoMode")?.value || "motion_cards",
              mood: $("chatMood")?.value || "cinematic_dark",
              music_style: $("chatMusic")?.value || "lofi_pulse",
              voice_name: $("chatVoice")?.value || "",
              design_preset: activeDesignPreset || "",
              topic_override: String(video?.title || video?.repo || "").slice(0, 260),
              platforms: remainingTargets.join(","),
              upload_mode: "auto_upload",
            },
          }),
        });
        const dj = await dr.json();
        const url = dj.actions_url || ACTIONS_URL;
        if (dj.ok) {
          const pgId = `pg-up-${Date.now()}`;
          appendMsg(
            "assistant",
            `Auto-upload job **${remainingTargets.join(", ")}** ke liye GitHub Actions cloud par start ho gaya hai!`,
            ["auto_upload"],
            null,
            `<div id="${pgId}" class="progress-card"><div class="progress-head"><span>Live Cloud Upload</span><span class="pg-badge pill-ok">Queued</span></div><div class="progress-track"><div class="progress-fill" style="width:10%"></div></div><div class="progress-step">10% · Waiting for runner…</div><div class="msg-action-row"><a class="btn-tonal pg-link" href="${esc(url)}" target="_blank" rel="noopener">Open GitHub Actions</a></div></div>`
          );
          setTimeout(() => { const card = $(pgId); if (card) startCloudProgressPoll(card, url); }, 80);
        } else {
          appendMsg("assistant", dj.dispatched?.reason || dj.error || `Dispatch failed (HTTP ${dr.status}).`, ["error"]);
        }
      } catch (e) {
        appendMsg("assistant", `Upload trigger error: ${e.message}`, ["error"]);
      } finally {
        b.disabled = false;
        b.textContent = "Approve & Upload";
      }
    }));
    $("messagesList").appendChild(row);
    $("chatScroll").scrollTop = $("chatScroll").scrollHeight;
  }

  function showKeyGateNotice() {
    const html = `<div class="key-gate-card">
      <div class="item-desc">Har Gmail account ki API keys alag aur private rehti hain. Chat aur agents use karne ke liye pehle <strong>AI Providers</strong> mein apni API key add karo (Gemini, Groq, OpenRouter, etc.).</div>
      <div class="msg-action-row"><button type="button" class="btn-primary goto-providers-btn">Add API Key</button></div>
    </div>`;
    appendMsg("assistant", "Aapke account mein abhi koi **AI API key** nahi lagi hai.", ["api_key_required"], null, html);
  }

  async function handleChat(text) {
    appendMsg("user", text);
    const activeProv = getActiveProvider();
    if (!activeProv || !activeProv.api_key) {
      showKeyGateNotice();
      return;
    }

    const idToken = await getFirebaseIdToken();
    if (!idToken) {
      appendMsg("assistant", "Live AI chat ke liye **Google ya Email** se sign in karo (local passcode session server-verified nahi hota).", ["auth_required"]);
      return;
    }

    chatHistory.push({ role: "user", content: text });
    saveChatHistory();

    const typingId = `typing-${Date.now()}`;
    const waitEl = document.createElement("div");
    waitEl.id = typingId;
    waitEl.className = "msg assistant";
    waitEl.innerHTML = `<div class="bubble"><span class="muted-mono">Thinking with ${esc(activeProv.name)} (${esc(activeProv.model_id)})…</span></div>`;
    $("messagesList").appendChild(waitEl);
    $("chatScroll").scrollTop = $("chatScroll").scrollHeight;

    try {
      const curState = loadState();
      const summary = `${curState.agents.length} agents, ${curState.schedules.filter((s) => s.enabled).length} active schedules, YouTube connected=${Boolean(platTokens.youtube)}.`;
      const r = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          message: text,
          provider: {
            name: activeProv.name,
            base_url: activeProv.base_url,
            model_id: activeProv.model_id,
            api_key: activeProv.api_key,
          },
          history: chatHistory.slice(-8, -1),
          lang: $("chatLang")?.value || loadSettings().lang || "hi",
          video_mode: $("chatVideoMode").value,
          mood: $("chatMood").value,
          music_style: $("chatMusic")?.value || "lofi_pulse",
          voice_name: $("chatVoice")?.value || "",
          design_preset: activeDesignPreset,
          upload_mode: loadSettings().upload_mode || "preview_approve",
          privacy: loadSettings().privacy || "public",
          channel_rules: curState.channel_rules || [],
          skills: loadSkills().filter((s) => s.active !== false).slice(0, 6).map((s) => ({ name: s.name, content: s.content })),
          plugins: loadPlugins().filter((p) => p.enabled).map((p) => p.name),
          mcp_servers: loadMcp().map((m) => ({ name: m.name, tools_count: m.tools_count || 0 })),
          state_summary: `${summary} Default lang=${loadSettings().lang}. ${activeRemixRef ? `Active remix reference="${activeRemixRef}".` : ""}`,
        }),
      });
      const d = await r.json();
      $(typingId)?.remove();

      if (!r.ok || !d.ok) {
        if (d.error === "API_KEY_REQUIRED") { showKeyGateNotice(); return; }
        appendMsg("assistant", d.reply || d.error || `Request failed (HTTP ${r.status}).`, ["error"]);
        return;
      }

      const calls = Array.isArray(d.tool_calls) ? d.tool_calls : [];
      const toolNames = calls.map((c) => c.name);
      let showVid = null;
      let extraHtml = "";

      for (const c of calls) {
        if (c.name === "set_schedule" && c.args?.time_ist) {
          const st = loadState();
          st.schedules.unshift({
            id: `sch-${Date.now()}`,
            name: c.args.name || "Chat Schedule",
            time_ist: c.args.time_ist,
            lang: c.args.lang || "hi",
            upload_mode: c.args.upload_mode || "preview_approve",
            platforms: Array.isArray(c.args.platforms) && c.args.platforms.length ? c.args.platforms : ["youtube"],
            enabled: true,
          });
          saveState(st);
          renderSchedules();
        } else if (c.name === "set_channel_rule" && c.args?.platform && c.args?.topic_niche) {
          const st = loadState();
          st.channel_rules = Array.isArray(st.channel_rules) ? st.channel_rules : [];
          const idx = st.channel_rules.findIndex((x) => x.platform === c.args.platform);
          const nextRule = {
            platform: c.args.platform,
            topic_niche: c.args.topic_niche,
            video_mode: c.args.video_mode || $("chatVideoMode").value,
            mood: c.args.mood || $("chatMood").value,
            music_style: c.args.music_style || $("chatMusic")?.value || "lofi_pulse",
            voice_name: c.args.voice_name || $("chatVoice")?.value || "",
            lang: c.args.lang || "hi",
            time_ist: c.args.time_ist || "08:00",
            upload_mode: c.args.upload_mode || "preview_approve",
            enabled: c.args.enabled !== false,
          };
          if (idx >= 0) st.channel_rules[idx] = nextRule;
          else st.channel_rules.unshift(nextRule);
          saveState(st);
          renderChannelRules();
        } else if (c.name === "delete_channel_rule" && c.args?.platform) {
          const st = loadState();
          st.channel_rules = (st.channel_rules || []).filter((x) => x.platform !== c.args.platform);
          saveState(st);
          renderChannelRules();
        } else if (c.name === "set_agent_provider" && c.args?.agent_key && c.args?.model_id) {
          const st = loadState();
          const hit = st.agents.find((x) => x.key === c.args.agent_key);
          if (hit) {
            hit.model = c.args.model_id;
            saveState(st);
            renderAgents();
          }
        } else if (c.name === "show_latest_video") {
          showVid = latestVideo;
        } else if (c.name === "create_video_job" || c.name === "remix_video_job") {
          const ok = Boolean(c.result?.ok);
          const url = d.actions_url || ACTIONS_URL;
          const pgId = `pg-${Date.now()}`;
          extraHtml += `<div id="${pgId}" class="progress-card">
            <div class="progress-head">
              <span>${ok ? "Cloud Video Render Live" : "Manual Cloud Render Ready"}</span>
              <span class="pg-badge ${ok ? "pill-ok" : "pill-warn"}">${ok ? "Queued" : "Manual Trigger"}</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${ok ? "10" : "0"}%"></div></div>
            <div class="progress-step">${ok ? "10% · Waiting for GitHub Actions runner…" : "Set GITHUB_DISPATCH_TOKEN or click Open GitHub Actions."}</div>
            <div class="msg-action-row">
              <a class="btn-tonal pg-link" href="${esc(url)}" target="_blank" rel="noopener">Open GitHub Actions</a>
            </div>
          </div>`;
          if (ok) {
            setTimeout(() => {
              const card = $(pgId);
              if (card) startCloudProgressPoll(card, url);
            }, 80);
          }
        }
      }

      const reply = d.reply || "Done!";
      chatHistory.push({ role: "assistant", content: reply, tools: toolNames });
      saveChatHistory();
      appendMsg("assistant", reply, toolNames, showVid, extraHtml);
    } catch (err) {
      $(typingId)?.remove();
      appendMsg("assistant", `Network error: ${err.message}`, ["error"]);
    }
  }

  function wire() {
    setTheme(localStorage.getItem("as_theme") || "light");
    $("themeToggleBtn").addEventListener("click", () => {
      setTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
    });

    $("googleLoginBtn").addEventListener("click", async () => {
      $("authError").textContent = "";
      if (!fbAuth) { $("authError").textContent = "Firebase SDK unavailable."; return; }
      try {
        const provider = new firebase.auth.GoogleAuthProvider();
        await fbAuth.signInWithPopup(provider);
      } catch (err) {
        $("authError").textContent = err.message;
      }
    });

    $("emailAuthForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      $("authError").textContent = "";
      if (!fbAuth) return;
      try {
        await fbAuth.signInWithEmailAndPassword($("authEmail").value.trim(), $("authPass").value);
      } catch (err) {
        $("authError").textContent = err.message;
      }
    });

    $("emailSignupBtn").addEventListener("click", async () => {
      $("authError").textContent = "";
      if (!fbAuth) return;
      try {
        await fbAuth.createUserWithEmailAndPassword($("authEmail").value.trim(), $("authPass").value);
      } catch (err) {
        $("authError").textContent = err.message;
      }
    });

    $("lockForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const digest = await sha256Hex($("passInput").value.trim());
      if (digest === PASS_SHA256) {
        sessionStorage.setItem(SESSION_KEY, "1");
        currentUser = { uid: "owner-local", name: "Studio Owner", sub: "Passcode session", photo: "" };
        showApp();
      } else {
        $("lockError").textContent = "Wrong passcode.";
      }
    });

    $("logoutBtn").addEventListener("click", async () => {
      sessionStorage.removeItem(SESSION_KEY);
      if (fbAuth && fbAuth.currentUser) await fbAuth.signOut().catch(() => {});
      wipeSessionUI();
      currentUser = null;
      $("studioApp").classList.add("hidden");
      $("authGate").classList.remove("hidden");
    });

    $("menuBtn").addEventListener("click", () => {
      $("sidebar").classList.toggle("open");
      $("sidebarBackdrop").classList.toggle("hidden", !$("sidebar").classList.contains("open"));
    });
    $("closeSidebarBtn").addEventListener("click", () => {
      $("sidebar").classList.remove("open");
      $("sidebarBackdrop").classList.add("hidden");
    });
    $("sidebarBackdrop").addEventListener("click", () => {
      $("sidebar").classList.remove("open");
      $("sidebarBackdrop").classList.add("hidden");
    });
    document.querySelectorAll(".sb-item").forEach((b) => b.addEventListener("click", () => switchPane(b.dataset.pane)));

    $("chatModelSelect")?.addEventListener("change", () => {
      const val = $("chatModelSelect").value;
      if (!val) return;
      const cur = loadKeys();
      if (val.startsWith("prov::")) {
        cur.activeId = val.slice(6);
        saveKeys(cur);
        renderSavedProviders();
        renderChatModelSwitcher();
      } else if (val.startsWith("mdl::")) {
        const hit = cur.items.find((x) => x.id === cur.activeId) || cur.items[0];
        if (hit) {
          hit.model_id = val.slice(5);
          saveKeys(cur);
          renderSavedProviders();
          renderChatModelSwitcher();
        }
      }
    });

    $("clearDesignBtn")?.addEventListener("click", () => {
      activeDesignPreset = "";
      $("activeDesignBar")?.classList.add("hidden");
    });
    $("clearRemixBtn")?.addEventListener("click", () => {
      activeRemixRef = "";
      $("activeRemixBar")?.classList.add("hidden");
    });
    $("chatSkillBtn")?.addEventListener("click", () => $("skillFileInput")?.click());
    $("uploadSkillBtn")?.addEventListener("click", () => $("skillFileInput")?.click());
    $("refreshRunsBtn")?.addEventListener("click", () => refreshRecentRuns());

    $("devUnlockForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const d = await sha256Hex($("devPassInput").value.trim());
      if (d === PASS_SHA256) {
        devUnlocked = true;
        $("devPassInput").value = "";
        $("devUnlockError").textContent = "";
        $("devUnlockForm").classList.add("hidden");
        $("devSecretContent").classList.remove("hidden");
      } else {
        $("devUnlockError").textContent = "Wrong developer passcode.";
      }
    });

    $("settingsForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const next = {
        lang: $("setLang").value,
        upload_mode: $("setUploadMode").value,
        privacy: $("setPrivacy").value,
        brand_handle: $("setBrandHandle").value.trim() || "@AutoShortsAI",
        extra_hashtags: $("setExtraTags").value.trim(),
        ai_metadata: $("setAiMeta").checked,
        ai_disclosure: $("setAiDisclosure").checked,
        clean_voice: $("setCleanVoice").checked,
      };
      saveSettings(next);
      if ($("chatLang")) $("chatLang").value = next.lang;
      $("settingsStatus").textContent = "Settings saved & synced!";
      setTimeout(() => { if ($("settingsStatus")) $("settingsStatus").textContent = ""; }, 2000);
    });

    $("forceSyncBtn")?.addEventListener("click", async () => {
      if (fbAuth?.currentUser) {
        await pullFirebaseUserState(fbAuth.currentUser);
        applySettingsToUI();
        renderSkills(); renderPlugins(); renderChannelRules(); renderSchedules();
        $("settingsStatus").textContent = "Firebase synced!";
      } else {
        $("settingsStatus").textContent = "Google/Email login required for Firebase sync.";
      }
    });

    $("exportDataBtn")?.addEventListener("click", () => {
      const bundle = {
        uid: currentUser?.uid,
        state: loadState(),
        settings: loadSettings(),
        skills: loadSkills(),
        plugins: loadPlugins(),
        threads: loadThreads(),
      };
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }));
      a.download = `autoshorts-workspace-${currentUser?.uid || "local"}.json`;
      a.click();
    });
    document.querySelectorAll("#designFilterRow .filter-pill").forEach((b) => {
      b.addEventListener("click", () => {
        designFilter = b.dataset.cat || "all";
        document.querySelectorAll("#designFilterRow .filter-pill").forEach((x) => x.classList.toggle("active", x === b));
        renderDesigns();
      });
    });

    $("newChatBtn").addEventListener("click", () => {
      activeThreadId = `th-${Date.now()}`;
      chatHistory = [];
      localStorage.setItem(chatKey(), "[]");
      $("messagesList").innerHTML = "";
      $("welcomeHero").classList.remove("hidden");
      renderRecentChats();
      switchPane("chat");
    });
    document.querySelectorAll(".suggest-card").forEach((c) => c.addEventListener("click", () => handleChat(c.dataset.cmd)));
    $("chatForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const v = $("chatInput").value.trim();
      if (!v) return;
      $("chatInput").value = "";
      handleChat(v);
    });

    $("copyOriginBtn").addEventListener("click", () => {
      navigator.clipboard?.writeText(location.origin).catch(() => {});
      $("copyOriginBtn").textContent = "Copied";
      setTimeout(() => ($("copyOriginBtn").textContent = "Copy"), 1500);
    });
    $("catalogSearchBtn").addEventListener("click", () => searchCatalog($("catalogSearch").value.trim(), false));
    $("catalogSearch").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); searchCatalog($("catalogSearch").value.trim(), false); } });
    $("catalogMoreBtn")?.addEventListener("click", () => searchCatalog(catalogQuery, true));
    document.querySelectorAll("#catalogCatRow .filter-pill").forEach((b) => {
      b.addEventListener("click", () => {
        catalogCat = b.dataset.cat || "all";
        document.querySelectorAll("#catalogCatRow .filter-pill").forEach((x) => x.classList.toggle("active", x === b));
        searchCatalog($("catalogSearch").value.trim(), false);
      });
    });

    $("mcpForm")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("mcpName").value.trim();
      const url = $("mcpUrl").value.trim();
      const token = $("mcpAuthType").value === "none" ? "" : $("mcpToken").value.trim();
      if (!name || !url) return;
      $("mcpStatus").textContent = "Probing Remote MCP server…";
      try {
        const idToken = await getFirebaseIdToken();
        if (!idToken) { $("mcpStatus").textContent = "Sign in with Google/Email first."; return; }
        const r = await fetch(`${API_BASE}/api/mcp`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({ action: "probe", url, token }),
        });
        const d = await r.json();
        if (!r.ok || !d.ok) {
          $("mcpStatus").textContent = d.error || `MCP error (HTTP ${r.status})`;
          return;
        }
        const cur = loadMcp().filter((x) => x.url !== url);
        cur.unshift({ id: `mcp-${Date.now()}`, name, url, token, tools_count: d.tools_count || 0, tools: (d.tools || []).slice(0, 15) });
        saveMcp(cur);
        $("mcpToken").value = "";
        $("mcpStatus").textContent = `Connected ${name}! Discovered ${d.tools_count || 0} tools.`;
        renderMcpSaved();
      } catch (err) {
        $("mcpStatus").textContent = err.message;
      }
    });

    $("skillFileInput")?.addEventListener("change", async (e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (f.size > 61440) {
        $("skillStatus").textContent = "File too large (max 60 KB per skill).";
        e.target.value = "";
        return;
      }
      try {
        const content = await f.text();
        const cur = loadSkills();
        cur.unshift({ id: `sk-${Date.now()}`, name: f.name, size: f.size, content: content.slice(0, 8000), active: true });
        saveSkills(cur);
        $("skillStatus").textContent = `Uploaded "${f.name}" privately for ${currentUser?.sub || "this account"}!`;
        renderSkills();
      } catch (err) {
        $("skillStatus").textContent = err.message;
      }
      e.target.value = "";
    });

    $("customPluginForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const name = $("plugName").value.trim();
      const url = $("plugUrl").value.trim();
      if (!name || !/^https:\/\//i.test(url)) return;
      const cur = loadPlugins();
      cur.push({ id: `plug-${Date.now()}`, name, url, desc: url, enabled: true, custom: true });
      savePlugins(cur);
      $("plugName").value = "";
      $("plugUrl").value = "";
      renderPlugins();
    });
    $("testProviderBtn").addEventListener("click", async () => {
      $("cpStatus").textContent = "Testing…";
      try {
        const idToken = await getFirebaseIdToken();
        if (!idToken) { $("cpStatus").textContent = "Sign in with Google/Email first to test via server."; return; }
        const r = await fetch(`${API_BASE}/api/providers?action=test`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ base_url: $("cpBaseUrl").value.trim(), api_key: $("cpKey").value.trim(), model_id: $("cpModel").value.trim() }),
        });
        const d = await r.json();
        $("cpStatus").textContent = d.ok ? `Reachable (HTTP ${d.status})` : (d.error || `HTTP ${d.status}`);
      } catch (e) { $("cpStatus").textContent = e.message; }
    });
    $("customProviderForm").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!currentUser?.uid) return;
      const name = $("cpName").value.trim();
      const base_url = $("cpBaseUrl").value.trim().replace(/\/$/, "");
      const model_id = $("cpModel").value.trim();
      const api_key = $("cpKey").value.trim();
      if (!name || !base_url || !model_id || !api_key) {
        $("cpStatus").textContent = "Provider name, Base URL, Model ID aur API Key sab zaroori hain.";
        return;
      }
      const ks = loadKeys();
      const id = `prov-${Date.now()}`;
      ks.items.unshift({ id, name, base_url, model_id, api_key });
      ks.activeId = id;
      saveKeys(ks);
      $("cpKey").value = "";
      $("cpStatus").textContent = `Saved privately for ${currentUser.sub} (${maskKey(api_key)}) & set active!`;
      renderSavedProviders();
      renderChatModelSwitcher();
    });

    $("channelRuleForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const plat = $("crPlatform").value;
      const cur = loadState();
      cur.channel_rules = Array.isArray(cur.channel_rules) ? cur.channel_rules : [];
      const nextRule = {
        platform: plat,
        topic_niche: $("crTopic").value.trim(),
        video_mode: $("crMode").value,
        mood: $("crMood").value,
        music_style: $("crMusic").value,
        voice_name: $("chatVoice")?.value || "",
        lang: $("crLang").value,
        time_ist: $("crTime").value,
        upload_mode: "preview_approve",
        enabled: true,
      };
      const idx = cur.channel_rules.findIndex((x) => x.platform === plat);
      if (idx >= 0) cur.channel_rules[idx] = nextRule;
      else cur.channel_rules.unshift(nextRule);
      saveState(cur);
      $("crTopic").value = "";
      renderChannelRules();
    });

    $("scheduleForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const plats = Array.from(document.querySelectorAll('input[name="schPlat"]:checked')).map((el) => el.value);
      const cur = loadState();
      cur.schedules.unshift({
        id: `sch-${Date.now()}`,
        name: $("schName").value.trim(),
        time_ist: $("schTime").value,
        lang: $("schLang").value,
        upload_mode: $("schMode").value,
        platforms: plats.length ? plats : ["youtube"],
        enabled: true,
      });
      saveState(cur); renderSchedules();
    });

    $("sheetThumb").addEventListener("click", () => $("sheetModal").classList.remove("hidden"));
    $("closeModalBtn").addEventListener("click", () => $("sheetModal").classList.add("hidden"));
    $("sheetModal").addEventListener("click", (e) => { if (e.target === $("sheetModal")) $("sheetModal").classList.add("hidden"); });
  }

  wire();
  initFirebase();
})();
