/* AutoShorts Studio v4 — Clean Gemini-Style UI + Firebase Auth (jarvis-8381b) + Brand SVG Logos */
(() => {
  "use strict";

  const PASS_SHA256 = "f735b7a9b71b45617f16c855d4aa6074d96431e8d65fc7a78cf75a38e9793c1b";
  const CFG = window.AUTOSHORTS_CONFIG || {};
  const API_BASE = (CFG.apiBaseUrl || "").replace(/\/$/, "");
  const DEFAULT_GOOGLE_CID = CFG.googleOAuthClientId || "";
  const DEFAULT_META_ID = CFG.metaAppId || "";
  const DEFAULT_TIKTOK_KEY = CFG.tiktokClientKey || "";
  const LOCAL_KEY = "autoshorts_v4_state";
  const SESSION_KEY = "autoshorts_v4_pass_session";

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
    { key: "custom", name: "Custom Provider", hint: "Any OpenAI URL", base: "", model: "" },
  ];

  const PANE_LABELS = {
    chat: "Chat Studio",
    agents: "4 Agents",
    providers: "AI Providers",
    platforms: "Connect Platforms",
    schedules: "Schedules",
    library: "Library",
  };

  let fbAuth = null;
  let fbDb = null;
  let currentUser = null;
  let latestVideo = null;
  const platTokens = { youtube: "", gdrive: "", instagram: "", facebook: "", tiktok: "" };
  const PLAT_ID_KEYS = {
    youtube: "as_cid_youtube",
    gdrive: "as_cid_gdrive",
    instagram: "as_cid_instagram",
    facebook: "as_cid_facebook",
    tiktok: "as_cid_tiktok",
  };

  const defaultState = () => ({
    agents: [
      { key: "research", name: "Agent 1 · Research", brand: "gemini", model: "gemini-3.5-flash-lite", desc: "Trending GitHub repos, HN & story hooks." },
      { key: "script_qa", name: "Agent 2 · Script, SEO & QA", brand: "gemini", model: "gemini-3.5-flash-lite", desc: "Hook score, captions, thumbnail brief & safety check." },
      { key: "video_builder", name: "Agent 3 · Video & Voice", brand: "gemini", model: "gemini-3.8-flash-tts", desc: "Emotional TTS + 1080×1920 MP4 + R2/Drive." },
      { key: "upload", name: "Agent 4 · Upload", brand: "youtube", model: "oauth-router", desc: "YouTube Shorts, Drive, IG Reels, FB Reels & TikTok." },
    ],
    schedules: [
      { id: "sch-1", name: "Daily Morning Short", time_ist: "08:00", lang: "auto", upload_mode: "preview_approve", platforms: ["youtube"], enabled: true },
    ],
  });

  function loadState() {
    try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "null") || defaultState(); }
    catch { return defaultState(); }
  }
  function saveState(st) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(st));
    if (fbDb && currentUser?.uid) {
      fbDb.ref(`autoshorts_users/${currentUser.uid}/state`).set(st).catch(() => {});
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
            currentUser = {
              uid: user.uid,
              name: user.displayName || user.email?.split("@")[0] || "User",
              sub: user.email || "Firebase Auth",
              photo: user.photoURL || "",
            };
            try {
              const snap = await fbDb.ref(`autoshorts_users/${user.uid}/state`).once("value");
              if (snap.val()) localStorage.setItem(LOCAL_KEY, JSON.stringify(snap.val()));
            } catch {}
            showApp();
          } else if (sessionStorage.getItem(SESSION_KEY) === "1") {
            currentUser = { uid: "owner-local", name: "Studio Owner", sub: "Passcode session", photo: "" };
            showApp();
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

  async function showApp() {
    $("authGate").classList.add("hidden");
    $("studioApp").classList.remove("hidden");
    $("userName").textContent = currentUser.name;
    $("userSub").textContent = currentUser.sub;
    $("userAvatar").innerHTML = currentUser.photo
      ? `<img src="${esc(currentUser.photo)}" alt="" />`
      : esc((currentUser.name[0] || "A").toUpperCase());
    $("oauthOriginBox").value = location.origin;

    await loadLatestVideo();
    renderAgents();
    renderProviderBrands();
    renderPlatforms();
    renderSchedules();
    renderLibrary();
    searchCatalog("");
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
        latestVideo = d.videos?.[0] || null;
      }
    } catch {}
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

  const PLAT_DEFAULTS = {
    youtube: DEFAULT_GOOGLE_CID,
    gdrive: DEFAULT_GOOGLE_CID,
    instagram: DEFAULT_META_ID,
    facebook: DEFAULT_META_ID,
    tiktok: DEFAULT_TIKTOK_KEY,
  };

  async function connectPlatform(key) {
    const st = $("platGlobalStatus");
    const inp = document.querySelector(`[data-plat-cid="${key}"]`);
    const cid = ((inp ? inp.value : "") || localStorage.getItem(PLAT_ID_KEYS[key]) || PLAT_DEFAULTS[key] || "").trim();
    if (!cid) {
      st.textContent = `${key} App ID abhi set nahi hai — neeche "Developer settings" mein ek baar add kar do.`;
      const fold = $("devOauthFold");
      if (fold) fold.open = true;
      inp?.focus();
      return;
    }
    localStorage.setItem(PLAT_ID_KEYS[key], cid);

    if (key === "youtube" || key === "gdrive") {
      const scope = key === "youtube"
        ? "https://www.googleapis.com/auth/youtube.upload"
        : "https://www.googleapis.com/auth/drive.file";
      st.textContent = `Opening separate ${key === "youtube" ? "YouTube" : "Google Drive"} consent popup…`;
      try {
        await loadGis();
        const tc = google.accounts.oauth2.initTokenClient({
          client_id: cid,
          scope,
          callback: async (resp) => {
            if (!resp?.access_token) {
              st.textContent = `${key} sign-in cancelled (${resp?.error || "no token"}).`;
              return;
            }
            platTokens[key] = resp.access_token;
            st.textContent = `${key === "youtube" ? "YouTube" : "Google Drive"} connected!`;
            if (key === "gdrive") {
              try {
                const q = encodeURIComponent("name='AutoShorts-Studio' and mimeType='application/vnd.google-apps.folder' and trashed=false");
                const lr = await fetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&pageSize=1`, { headers: { Authorization: `Bearer ${resp.access_token}` } });
                let fid = (await lr.json()).files?.[0]?.id;
                if (!fid) {
                  const cr = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", {
                    method: "POST",
                    headers: { Authorization: `Bearer ${resp.access_token}`, "Content-Type": "application/json" },
                    body: JSON.stringify({ name: "AutoShorts-Studio", mimeType: "application/vnd.google-apps.folder" }),
                  });
                  fid = (await cr.json()).id;
                }
                if (fid) st.textContent = `Google Drive connected · AutoShorts-Studio ID: ${fid}`;
              } catch {}
            }
            renderPlatforms();
          },
        });
        tc.requestAccessToken({ prompt: "consent" });
      } catch (err) {
        st.textContent = err.message;
      }
      return;
    }

    const redirectUri = encodeURIComponent(`${API_BASE || location.origin}/api/oauth?callback=${key}`);
    const state = encodeURIComponent(`web:${key}:${Date.now()}`);
    const url = key === "instagram"
      ? `https://www.facebook.com/v20.0/dialog/oauth?client_id=${encodeURIComponent(cid)}&redirect_uri=${redirectUri}&scope=instagram_basic,instagram_content_publish,pages_show_list&response_type=code&state=${state}`
      : key === "facebook"
      ? `https://www.facebook.com/v20.0/dialog/oauth?client_id=${encodeURIComponent(cid)}&redirect_uri=${redirectUri}&scope=pages_manage_posts,pages_read_engagement,pages_show_list&response_type=code&state=${state}`
      : `https://www.tiktok.com/v2/auth/authorize/?client_key=${encodeURIComponent(cid)}&redirect_uri=${redirectUri}&scope=user.info.basic,video.publish&response_type=code&state=${state}`;
    window.open(url, `oauth_${key}`, "width=540,height=700,noopener");
    st.textContent = `Opened separate ${key} OAuth page.`;
  }

  function renderPlatforms() {
    const items = [
      { key: "youtube", name: "YouTube Shorts", desc: "Auto-upload Shorts directly to your YouTube channel.", placeholder: "Google OAuth Web Client ID", def: DEFAULT_GOOGLE_CID, idle: "Ready" },
      { key: "gdrive", name: "Google Drive (5 TB)", desc: "Save final videos & assets in your AutoShorts-Studio folder.", placeholder: "Google OAuth Web Client ID", def: DEFAULT_GOOGLE_CID, idle: "Ready" },
      { key: "instagram", name: "Instagram Reels", desc: "Connect your Instagram Business account via Meta OAuth.", placeholder: "Meta App ID", def: DEFAULT_META_ID, idle: "Setup" },
      { key: "facebook", name: "Facebook Reels", desc: "Connect your Facebook Page via Meta OAuth.", placeholder: "Meta App ID", def: DEFAULT_META_ID, idle: "Setup" },
      { key: "tiktok", name: "TikTok", desc: "Publish Reels/Videos via TikTok Content Posting API.", placeholder: "TikTok Client Key", def: DEFAULT_TIKTOK_KEY, idle: "Setup" },
    ];
    $("platformsGrid").innerHTML = items.map((p) => {
      const live = Boolean(platTokens[p.key]);
      const configured = Boolean((localStorage.getItem(PLAT_ID_KEYS[p.key]) || p.def || "").trim());
      const badgeText = live ? "Connected" : (configured ? "Ready" : esc(p.idle));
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
        const val = localStorage.getItem(PLAT_ID_KEYS[p.key]) || p.def || "";
        return `
          <div class="field">
            <label>${esc(p.name)} ID</label>
            <input data-plat-cid="${esc(p.key)}" type="text" value="${esc(val)}" placeholder="${esc(p.placeholder)}" autocomplete="off" />
          </div>`;
      }).join("");
      devBox.querySelectorAll("[data-plat-cid]").forEach((inp) => {
        inp.addEventListener("change", () => {
          const v = inp.value.trim();
          if (v) localStorage.setItem(PLAT_ID_KEYS[inp.dataset.platCid], v);
          else localStorage.removeItem(PLAT_ID_KEYS[inp.dataset.platCid]);
          renderPlatforms();
        });
      });
    }
    $("platformsGrid").querySelectorAll(".conn-btn").forEach((b) => b.addEventListener("click", () => connectPlatform(b.dataset.key)));
    $("platformsGrid").querySelectorAll(".disc-btn").forEach((b) => b.addEventListener("click", () => {
      platTokens[b.dataset.key] = "";
      renderPlatforms();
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

  function renderLibrary() {
    const v = latestVideo;
    if (!v) {
      $("libraryGrid").innerHTML = `<div class="item-card"><p class="item-desc">No rendered Shorts loaded yet.</p></div>`;
      return;
    }
    $("libraryGrid").innerHTML = `
      <div class="item-card">
        <div class="item-head"><span class="item-title">${esc(v.title || "Latest Short")}</span><span class="pill-ok">1080×1920</span></div>
        <video controls playsinline preload="metadata" poster="${esc(v.poster_web_path || "media/latest_poster.jpg")}" src="${esc(v.video_web_path || "media/latest_short.mp4")}" style="width:100%;max-height:360px;border-radius:12px;background:#000"></video>
        <p class="item-desc">${esc(v.voice_engine || "gemini-3.8-flash-tts")} · ${Number(v.duration || 0).toFixed(1)}s</p>
        <a class="btn-tonal" href="${esc(v.video_web_path || "media/latest_short.mp4")}" download>Download MP4</a>
      </div>`;
  }

  async function searchCatalog(q) {
    $("catalogSummary").textContent = "Loading…";
    try {
      let data = null;
      try {
        const r = await fetch(`${API_BASE}/api/catalog?q=${encodeURIComponent(q)}&limit=24`);
        if (r.ok) data = await r.json();
      } catch {}
      if (!data) {
        const r2 = await fetch("https://openrouter.ai/api/v1/models");
        const j2 = await r2.json();
        const all = (j2.data || []).map((m) => ({
          id: m.id, provider: String(m.id).split("/")[0], base_url: "https://openrouter.ai/api/v1",
          free: String(m.pricing?.prompt || "1") === "0",
        }));
        const ql = q.toLowerCase();
        data = { total_live_models: all.length, models: (ql ? all.filter((m) => m.id.toLowerCase().includes(ql)) : all).slice(0, 18) };
      }
      $("catalogSummary").textContent = `${data.total_live_models || 0}+ live models`;
      $("catalogList").innerHTML = (data.models || []).map((m) => `
        <div class="item-card">
          <div class="item-head"><span class="item-title" style="font-size:12.5px;word-break:break-all">${esc(m.id)}</span><span class="${m.free ? "pill-ok" : "pill-idle"}">${m.free ? "Free" : esc(m.provider)}</span></div>
          <button type="button" class="btn-tonal pick-m" data-base="${esc(m.base_url)}" data-model="${esc(m.id)}">Use model</button>
        </div>`).join("");
      $("catalogList").querySelectorAll(".pick-m").forEach((b) => b.addEventListener("click", () => {
        $("cpName").value = b.dataset.model.split("/")[0] || "Custom";
        $("cpBaseUrl").value = b.dataset.base;
        $("cpModel").value = b.dataset.model;
        $("cpStatus").textContent = "Loaded above — add API key & save.";
      }));
    } catch (e) {
      $("catalogSummary").textContent = e.message;
    }
  }

  function appendMsg(role, text, tools = [], video = null) {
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
            <div class="vc-title">${esc(video.title || "Latest AI Short")}</div>
            <div class="muted-mono">${esc(video.voice_engine || "gemini-3.8-flash-tts")} · ${Number(video.duration || 0).toFixed(1)}s</div>
            <audio class="vc-audio" controls preload="metadata" src="${esc(video.audio_web_path || "media/latest_voice.mp3")}"></audio>
            <div class="vc-actions">
              <a class="btn-tonal" href="${esc(video.video_web_path || "media/latest_short.mp4")}" download>Download MP4</a>
              <button type="button" class="btn-primary approve-btn">Approve &amp; Upload</button>
              <button type="button" class="btn-outline sheet-btn">Safe area</button>
            </div>
          </div>
        </div>`;
    }
    row.innerHTML = `${toolHtml}<div class="bubble">${esc(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br/>")}${videoHtml}</div>`;
    row.querySelectorAll(".sheet-btn").forEach((b) => b.addEventListener("click", () => $("sheetModal").classList.remove("hidden")));
    row.querySelectorAll(".approve-btn").forEach((b) => b.addEventListener("click", () => {
      if (!platTokens.youtube) {
        switchPane("platforms");
        appendMsg("assistant", "YouTube par upload ke liye **Connect Platforms → YouTube Shorts → Connect** click karo.");
      } else {
        appendMsg("assistant", "YouTube OAuth connected hai — upload ready!");
      }
    }));
    $("messagesList").appendChild(row);
    $("chatScroll").scrollTop = $("chatScroll").scrollHeight;
  }

  function handleChat(text) {
    appendMsg("user", text);
    const low = text.toLowerCase();
    if (/(latest|preview|video|dikhao|short|reel)/.test(low) && !/(banao|make|create|schedule)/.test(low)) {
      appendMsg("assistant", "Ye raha tumhara latest rendered Short (`1080×1920`, emotional `gemini-3.8-flash-tts` voiceover):", ["get_status"], latestVideo);
    } else if (/(schedule|timing|roz|\d{1,2}:\d{2})/.test(low)) {
      const m = text.match(/(\d{1,2}:\d{2})/);
      const time = m ? m[1].padStart(5, "0") : "19:30";
      const plats = ["youtube"];
      if (/insta|ig/.test(low)) plats.push("instagram");
      if (/fb|facebook/.test(low)) plats.push("facebook");
      if (/tiktok/.test(low)) plats.push("tiktok");
      const cur = loadState();
      cur.schedules.unshift({ id: `sch-${Date.now()}`, name: "Chat Schedule", time_ist: time, lang: /eng/.test(low) ? "en" : "hi", upload_mode: /auto/.test(low) ? "auto_upload" : "preview_approve", platforms: plats, enabled: true });
      saveState(cur); renderSchedules();
      appendMsg("assistant", `Schedule save ho gaya: **${time} IST** (${plats.join(", ")}). Menu → **Schedules** mein dekh sakte ho.`, ["set_schedule"]);
    } else if (/(banao|make|create|horror|story|whatsapp|comedy)/.test(low)) {
      const mode = /horror|story|cinema/.test(low) ? "ai_story_cinema" : /whatsapp|comedy/.test(low) ? "chat_whatsapp" : $("chatVideoMode").value;
      $("chatVideoMode").value = mode;
      appendMsg("assistant", `Job ready (**${mode}**, mood: **${$("chatMood").value}**). External cloud worker (GitHub Actions / Cloud Run) par render hota hai. Abhi latest preview neeche hai:`, ["create_video_job"], latestVideo);
    } else {
      const cur = loadState();
      appendMsg("assistant", `Workspace ready: **4 Agents**, **${cur.schedules.filter((s) => s.enabled).length} active schedules**, Firebase project **jarvis-8381b**. Bol kar video banao, schedule set karo, ya ` + "**☰**" + ` se providers & platforms connect karo.`, ["get_status"]);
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

    $("newChatBtn").addEventListener("click", () => {
      $("messagesList").innerHTML = "";
      $("welcomeHero").classList.remove("hidden");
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
    $("catalogSearchBtn").addEventListener("click", () => searchCatalog($("catalogSearch").value.trim()));
    $("catalogSearch").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); searchCatalog($("catalogSearch").value.trim()); } });
    $("testProviderBtn").addEventListener("click", async () => {
      $("cpStatus").textContent = "Testing…";
      try {
        const r = await fetch(`${API_BASE}/api/providers?action=test`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ base_url: $("cpBaseUrl").value.trim(), api_key: $("cpKey").value.trim(), model_id: $("cpModel").value.trim() }),
        });
        const d = await r.json();
        $("cpStatus").textContent = d.ok ? `Reachable (HTTP ${d.status})` : (d.error || `HTTP ${d.status}`);
      } catch (e) { $("cpStatus").textContent = e.message; }
    });
    $("customProviderForm").addEventListener("submit", (e) => {
      e.preventDefault();
      $("cpStatus").textContent = `Saved ${$("cpName").value.trim()} (${$("cpModel").value.trim()}). Add keys in server Vault/GH Secrets for cloud runs.`;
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
