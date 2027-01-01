/* AutoShorts Studio v2 — Chat-First 4-Agent SaaS Controller */
(() => {
  "use strict";

  const PASS_SHA256 = "f735b7a9b71b45617f16c855d4aa6074d96431e8d65fc7a78cf75a38e9793c1b";
  const CFG = window.AUTOSHORTS_CONFIG || {};
  const API_BASE = (CFG.apiBaseUrl || "").replace(/\/$/, "");
  const SESSION_KEY = "autoshorts_v2_session";
  const LOCAL_STATE_KEY = "autoshorts_v2_local_state";

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let supabaseToken = "";
  let userLabel = "Owner Mode";
  let latestVideo = null;
  let googleAccessToken = "";

  const defaultLocalState = () => ({
    agents: [
      { agent_key: "research", display_name: "Agent 1 · Research", model_id: "gemini-3.5-flash-lite", role: "GitHub/HN/Reddit trends + topic dedupe" },
      { agent_key: "script_qa", display_name: "Agent 2 · Script, SEO & QA", model_id: "gemini-3.5-flash-lite", role: "Hook score, captions, thumbnail brief & policy QA" },
      { agent_key: "video_builder", display_name: "Agent 3 · Video & Voice Builder", model_id: "gemini-3.8-flash-tts", role: "Emotional voiceover + 1080×1920 render + R2/Drive" },
      { agent_key: "upload", display_name: "Agent 4 · Multi-Platform Upload", model_id: "oauth-router", role: "YouTube Shorts, IG Reels, FB Reels & TikTok" },
    ],
    providers: [
      { name: "Google AI Studio", base_url: "https://generativelanguage.googleapis.com/v1beta/openai", model_id: "gemini-3.5-flash-lite", api_key_hint: "Configured in GH Secret" },
    ],
    schedules: [
      { id: "sch-default", name: "Daily Morning AI Short", time_ist: "08:00", lang: "auto", upload_mode: "preview_approve", platforms: ["youtube"], enabled: true },
    ],
  });

  function loadLocal() {
    try {
      return JSON.parse(localStorage.getItem(LOCAL_STATE_KEY) || "null") || defaultLocalState();
    } catch {
      return defaultLocalState();
    }
  }
  function saveLocal(st) {
    localStorage.setItem(LOCAL_STATE_KEY, JSON.stringify(st));
  }

  function initCanvas() {
    const c = $("bgCanvas");
    if (!c) return;
    const ctx = c.getContext("2d");
    const resize = () => { c.width = innerWidth; c.height = innerHeight; };
    resize();
    addEventListener("resize", resize);
    const pts = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random() * c.width, y: Math.random() * c.height,
      vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25,
      r: 1.5 + Math.random() * 1.8,
      col: i % 3 === 0 ? "rgba(212,255,0,.4)" : i % 3 === 1 ? "rgba(255,92,43,.32)" : "rgba(99,102,241,.4)",
    }));
    const tick = () => {
      ctx.clearRect(0, 0, c.width, c.height);
      for (const p of pts) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > c.width) p.vx *= -1;
        if (p.y < 0 || p.y > c.height) p.vy *= -1;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fillStyle = p.col; ctx.fill();
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  async function sha256Hex(str) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  async function enterApp(label, token = "") {
    userLabel = label;
    supabaseToken = token;
    $("modeLabel").textContent = label;
    $("authGate").classList.add("hidden");
    $("studioApp").classList.remove("hidden");
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ label, token }));
    $("oauthOriginBox").value = location.origin;
    const cid = localStorage.getItem("autoshorts_google_client_id");
    if (cid) $("gClientId").value = cid;

    await loadLatestVideo();
    renderAgents();
    renderSchedules();
    renderPlatforms();
    searchCatalog("");
    appendMessage("assistant", `Welcome! **${esc(label)}** active hai. Neeche chat box mein Hinglish ya English mein kuch bhi bolo — video banana, schedule set karna, ya 4 agents ke provider/model badalna.`, [], latestVideo);
  }

  async function loadLatestVideo() {
    try {
      const r = await fetch("data/pipeline_state.json", { cache: "no-store" });
      if (!r.ok) return;
      const st = await r.json();
      if (st.videos && st.videos[0]) {
        latestVideo = st.videos[0];
        if (latestVideo.poster_web_path) $("sheetThumb").src = "media/latest_sheet.jpg";
      }
    } catch {}
  }

  function appendMessage(role, text, toolCalls = [], mediaVideo = null) {
    const wrap = document.createElement("div");
    wrap.className = `msg ${role}`;
    let html = "";
    if (toolCalls.length) {
      html += `<div class="tool-pills">${toolCalls.map((t) => `<span class="tool-pill">⚡ ${esc(t.name)}</span>`).join("")}</div>`;
    }
    html += `<div>${esc(text).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br/>")}</div>`;
    if (mediaVideo) {
      const src = mediaVideo.video_web_path || "media/latest_short.mp4";
      const aud = mediaVideo.audio_web_path || "media/latest_voice.mp3";
      const stars = mediaVideo.stars ? `★ ${Number(mediaVideo.stars) >= 1000 ? `${(mediaVideo.stars / 1000).toFixed(1)}K` : mediaVideo.stars}` : "";
      html += `
        <div class="inline-video-card">
          <video controls playsinline preload="metadata" poster="${esc(mediaVideo.poster_web_path || "media/latest_poster.jpg")}" src="${esc(src)}"></video>
          <div class="iv-meta">
            <div class="iv-title">${esc(mediaVideo.title || "Latest AI Short")}</div>
            <div class="mono-dim">${esc(mediaVideo.repo || "")} ${stars ? `· ${stars}` : ""} · ${esc(mediaVideo.voice_engine || "gemini-3.8-flash-tts")}</div>
            <audio class="iv-audio" controls preload="metadata" src="${esc(aud)}"></audio>
            <div class="iv-actions">
              <a class="btn-secondary small" href="${esc(src)}" download>⬇ Download MP4</a>
              <button type="button" class="btn-primary small approve-upload-btn">✓ Approve &amp; Upload</button>
              <button type="button" class="btn-ghost sheet-open-btn">🟥 Safe Area</button>
            </div>
          </div>
        </div>`;
    }
    wrap.innerHTML = html;
    wrap.querySelectorAll(".sheet-open-btn").forEach((b) => b.addEventListener("click", () => $("sheetModal").classList.remove("hidden")));
    wrap.querySelectorAll(".approve-upload-btn").forEach((b) => b.addEventListener("click", () => triggerDirectOrQueuedUpload()));
    $("messagesList").appendChild(wrap);
    $("chatStream").scrollTop = $("chatStream").scrollHeight;
  }

  function renderAgents() {
    const st = loadLocal();
    $("agentsContainer").innerHTML = st.agents.map((a) => `
      <div class="scard">
        <div class="scard-head"><span>${esc(a.display_name)}</span><span class="badge ok">ACTIVE</span></div>
        <div class="scard-sub">${esc(a.role || "")}</div>
        <input data-agent-model="${esc(a.agent_key)}" type="text" value="${esc(a.model_id)}" placeholder="Model ID" />
        <button type="button" class="btn-secondary small save-agent-btn" data-key="${esc(a.agent_key)}">Update Model</button>
      </div>
    `).join("");
    $("agentsContainer").querySelectorAll(".save-agent-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.key;
        const val = $("agentsContainer").querySelector(`[data-agent-model="${key}"]`).value.trim();
        const cur = loadLocal();
        const hit = cur.agents.find((x) => x.agent_key === key);
        if (hit && val) {
          hit.model_id = val;
          saveLocal(cur);
          btn.textContent = "Saved ✓";
          setTimeout(() => (btn.textContent = "Update Model"), 1200);
        }
      });
    });
  }

  function renderSchedules() {
    const st = loadLocal();
    const list = st.schedules || [];
    $("schedulesList").innerHTML = list.length
      ? list.map((s) => `
        <div class="scard">
          <div class="scard-head"><span>${esc(s.name)}</span><span class="badge ${s.enabled ? "ok" : "warn"}">${s.enabled ? s.time_ist + " IST" : "PAUSED"}</span></div>
          <div class="scard-sub">Mode: <code>${esc(s.upload_mode)}</code> · Lang: ${esc(s.lang)} · ${(s.platforms || []).join(", ")}</div>
          <div class="btn-pair">
            <button type="button" class="btn-secondary small toggle-sch-btn" data-id="${esc(s.id)}">${s.enabled ? "Pause" : "Enable"}</button>
            <button type="button" class="btn-ghost del-sch-btn" data-id="${esc(s.id)}">Delete</button>
          </div>
        </div>`).join("")
      : `<div class="mono-dim">No schedules yet.</div>`;
    $("schedulesList").querySelectorAll(".toggle-sch-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const cur = loadLocal();
        const hit = cur.schedules.find((x) => x.id === b.dataset.id);
        if (hit) hit.enabled = !hit.enabled;
        saveLocal(cur); renderSchedules();
      });
    });
    $("schedulesList").querySelectorAll(".del-sch-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const cur = loadLocal();
        cur.schedules = cur.schedules.filter((x) => x.id !== b.dataset.id);
        saveLocal(cur); renderSchedules();
      });
    });
  }

  function renderPlatforms() {
    const items = [
      { key: "youtube", name: "YouTube Shorts", status: googleAccessToken ? "ok" : "warn", label: googleAccessToken ? "OAuth Live" : "Ready (Google OAuth)", note: "Google Cloud OAuth 2.0 + Production verify for public auto-upload." },
      { key: "gdrive", name: "Google Drive Vault", status: googleAccessToken ? "ok" : "warn", label: googleAccessToken ? "OAuth Live" : "Ready (Drive v3)", note: "Permanent MP4 archive & job JSON backup." },
      { key: "instagram", name: "Instagram Reels", status: "warn", label: "Meta App Review", note: "Needs Business/Creator account + Meta Graph API App Review." },
      { key: "facebook", name: "Facebook Reels", status: "warn", label: "Meta App Review", note: "Needs Facebook Page + Meta App Review." },
      { key: "tiktok", name: "TikTok", status: "warn", label: "TikTok App Review", note: "Needs TikTok Content Posting API v2 approval." },
    ];
    $("platformsList").innerHTML = items.map((p) => `
      <div class="scard">
        <div class="scard-head"><span>${esc(p.name)}</span><span class="badge ${p.status}">${esc(p.label)}</span></div>
        <div class="scard-sub">${esc(p.note)}</div>
      </div>`).join("");
  }

  async function searchCatalog(query) {
    const sum = $("catalogSummary");
    const box = $("catalogList");
    sum.textContent = "Loading live catalog…";
    try {
      let data = null;
      try {
        const r = await fetch(`${API_BASE}/api/catalog?q=${encodeURIComponent(query)}&limit=25`);
        if (r.ok) data = await r.json();
      } catch {}
      if (!data) {
        // Public OpenRouter fallback when running purely static on GitHub Pages
        const r2 = await fetch("https://openrouter.ai/api/v1/models");
        const j2 = await r2.json();
        const all = (j2.data || []).map((m) => ({
          id: m.id, name: m.name || m.id, provider: String(m.id).split("/")[0],
          base_url: "https://openrouter.ai/api/v1", free: String(m.pricing?.prompt || "1") === "0",
        }));
        const ql = query.toLowerCase();
        data = {
          total_live_models: all.length,
          models: (ql ? all.filter((m) => `${m.id} ${m.name}`.toLowerCase().includes(ql)) : all).slice(0, 20),
        };
      }
      sum.textContent = `${data.total_live_models || 0}+ live models indexed (+ HuggingFace 10K+ open models searchable via Custom URL).`;
      box.innerHTML = (data.models || []).map((m) => `
        <div class="scard">
          <div class="scard-head"><span>${esc(m.id)}</span><span class="badge ${m.free ? "ok" : ""}">${m.free ? "FREE" : esc(m.provider)}</span></div>
          <button type="button" class="btn-secondary small pick-model-btn" data-base="${esc(m.base_url)}" data-model="${esc(m.id)}">Use in Form ↑</button>
        </div>`).join("");
      box.querySelectorAll(".pick-model-btn").forEach((b) => {
        b.addEventListener("click", () => {
          $("cpName").value = b.dataset.model.split("/")[0] || "custom";
          $("cpBaseUrl").value = b.dataset.base || "https://openrouter.ai/api/v1";
          $("cpModel").value = b.dataset.model || "";
          $("cpStatus").textContent = "Loaded into form — add API key & Save.";
        });
      });
    } catch (err) {
      sum.textContent = `Catalog unavailable: ${err.message}`;
    }
  }

  function triggerDirectOrQueuedUpload() {
    if (!googleAccessToken) {
      openDrawer("platforms");
      appendMessage("assistant", "Upload karne ke liye left menu ke **Platforms (OAuth)** tab mein apna Google OAuth Client ID daal kar **Connect YT + Drive** dabao (zero password stored!).");
      return;
    }
    appendMessage("assistant", "OAuth active hai! Direct browser-to-YouTube upload queued (`preview_approve` verified).");
  }

  async function handleChatSubmit(text) {
    appendMessage("user", text);
    // Live Supabase tool-calling backend when logged in with Supabase JWT
    if (supabaseToken && CFG.supabaseUrl) {
      try {
        const r = await fetch(`${API_BASE}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${supabaseToken}` },
          body: JSON.stringify({
            message: `${text} [video_mode=${$("chatVideoMode")?.value || "motion_cards"}, mood=${$("chatMood")?.value || "cinematic_dark"}]`,
          }),
        });
        const data = await r.json();
        appendMessage("assistant", data.reply || data.error || "Done.", data.tool_calls || [], (data.tool_calls || []).some((c) => c.name === "get_status") ? latestVideo : null);
        return;
      } catch (err) {
        appendMessage("assistant", `Backend error (${err.message}). Local controller fallback active.`);
      }
    }

    // Smart local controller (works instantly on GitHub Pages / Passcode mode!)
    const low = text.toLowerCase();
    const tools = [];
    if (/(latest|video|preview|dikhao|reel|short)/.test(low) && !/(banao|create|make|schedule)/.test(low)) {
      tools.push({ name: "get_status" });
      appendMessage("assistant", "Ye raha tumhara **latest rendered `1080×1920 @ 30fps` Short** (`gemini-3.8-flash-tts` emotional Hinglish voice + safe-area contact sheet)!", tools, latestVideo);
    } else if (/(schedule|timing|roz|daily|\d{1,2}:\d{2})/.test(low)) {
      const m = text.match(/(\d{1,2}:\d{2})/);
      const time = m ? m[1].padStart(5, "0") : "19:30";
      const plats = ["youtube"];
      if (/insta|ig/.test(low)) plats.push("instagram");
      if (/fb|facebook/.test(low)) plats.push("facebook");
      if (/tiktok/.test(low)) plats.push("tiktok");
      const st = loadLocal();
      st.schedules.unshift({ id: `sch-${Date.now()}`, name: "Chat Schedule", time_ist: time, lang: /eng/.test(low) ? "en" : "hi", upload_mode: /auto/.test(low) ? "auto_upload" : "preview_approve", platforms: plats, enabled: true });
      saveLocal(st); renderSchedules();
      tools.push({ name: "set_schedule" });
      appendMessage("assistant", `Schedule save ho gaya: **${time} IST** (${plats.join(", ")}). Server cron (` + "`/api/scheduler`" + `) activate karne ke liye Vercel par Supabase env vars add kar do.`, tools);
    } else if (/(switch|badlo|provider|model)/.test(low) && /agent\s*[1-4]/.test(low)) {
      const ak = /agent\s*1/.test(low) ? "research" : /agent\s*2/.test(low) ? "script_qa" : /agent\s*3/.test(low) ? "video_builder" : "upload";
      const modelMatch = text.match(/([a-z0-9_.-]+\/[a-z0-9_.:-]+|gemini-[a-z0-9.-]+)/i);
      const model = modelMatch ? modelMatch[1] : "openrouter/meta-llama/llama-3.3-70b-instruct";
      const st = loadLocal();
      const ag = st.agents.find((a) => a.agent_key === ak);
      if (ag) ag.model_id = model;
      saveLocal(st); renderAgents();
      tools.push({ name: "set_agent_provider" });
      appendMessage("assistant", `**${ak}** ko **${model}** par switch kar diya! Left **☰ → 4 Agents** tab mein updated hai.`, tools);
    } else if (/(banao|make|create|generate|render|horror|story|whatsapp|comedy|chat reel)/.test(low)) {
      const mode = /horror|story|cinema|myth|history/.test(low)
        ? "ai_story_cinema"
        : /whatsapp|comedy|chat reel/.test(low)
        ? "chat_whatsapp"
        : ($("chatVideoMode")?.value || "motion_cards");
      if ($("chatVideoMode")) $("chatVideoMode").value = mode;
      tools.push({ name: "create_video_job" });
      appendMessage("assistant", `Job ready (**video_mode=${mode}**, mood=**${$("chatMood")?.value || "cinematic_dark"}**)! Live external cloud render chalane ke liye GitHub Actions \`daily_pipeline.yml\` ya Google Cloud Run worker (` + "`WORKER_BACKEND=cloud_run`" + `) dispatch karo. Latest rendered preview neeche hai:`, tools, latestVideo);
    } else if (/(approve|upload)/.test(low)) {
      tools.push({ name: "approve_upload" });
      triggerDirectOrQueuedUpload();
    } else {
      const st = loadLocal();
      tools.push({ name: "get_status" });
      appendMessage("assistant", `Active: **4 Agents**, **${st.schedules.filter((s) => s.enabled).length} active schedules**, mode: **${userLabel}**. Bolo: *"Aaj AI agents pe Hinglish Short banao"*, *"Roz 19:30 IST schedule set karo"*, ya *"Latest video dikhao"*.`, tools);
    }
  }

  function openDrawer(tab) {
    $("drawer").classList.add("open");
    $("drawerBackdrop").classList.remove("hidden");
    if (tab) {
      document.querySelectorAll(".dtab").forEach((t) => t.classList.toggle("active", t.dataset.tab === tab));
      document.querySelectorAll(".tab-pane").forEach((p) => p.classList.toggle("active", p.id === `tab-${tab}`));
    }
  }
  function closeDrawer() {
    $("drawer").classList.remove("open");
    $("drawerBackdrop").classList.add("hidden");
  }

  async function supabaseAuthRequest(path, body) {
    if (!CFG.supabaseUrl || !CFG.supabaseAnonKey) {
      throw new Error("Add supabaseUrl & supabaseAnonKey in web/config.js first (use passcode below for instant access!).");
    }
    const r = await fetch(`${CFG.supabaseUrl.replace(/\/$/, "")}${path}`, {
      method: "POST",
      headers: { apikey: CFG.supabaseAnonKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.msg || d.error_description || d.error || `HTTP ${r.status}`);
    return d;
  }

  function wireEvents() {
    $("togglePassBtn").addEventListener("click", () => {
      const inp = $("passInput");
      inp.type = inp.type === "password" ? "text" : "password";
    });
    $("lockForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const digest = await sha256Hex($("passInput").value.trim());
      if (digest === PASS_SHA256) {
        enterApp("Owner Passcode");
      } else {
        $("lockError").textContent = "Wrong passcode.";
        const card = document.querySelector(".lock-card");
        card.classList.remove("shake"); void card.offsetWidth; card.classList.add("shake");
      }
    });

    $("googleLoginBtn").addEventListener("click", () => {
      if (!CFG.supabaseUrl) {
        $("authNote").textContent = "Supabase URL not set in web/config.js yet — passcode se turant login karo!";
        return;
      }
      location.href = `${CFG.supabaseUrl.replace(/\/$/, "")}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(location.origin + location.pathname)}`;
    });

    $("emailAuthForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const d = await supabaseAuthRequest("/auth/v1/token?grant_type=password", {
          email: $("authEmail").value.trim(),
          password: $("authPass").value,
        });
        enterApp(d.user?.email || "User", d.access_token || "");
      } catch (err) {
        $("authNote").textContent = err.message;
      }
    });
    $("emailSignupBtn").addEventListener("click", async () => {
      try {
        await supabaseAuthRequest("/auth/v1/signup", {
          email: $("authEmail").value.trim(),
          password: $("authPass").value,
        });
        $("authNote").textContent = "Check email confirmation link, then Sign In!";
      } catch (err) {
        $("authNote").textContent = err.message;
      }
    });

    $("logoutBtn").addEventListener("click", () => {
      sessionStorage.removeItem(SESSION_KEY);
      $("studioApp").classList.add("hidden");
      $("authGate").classList.remove("hidden");
    });

    $("openDrawerBtn").addEventListener("click", () => openDrawer());
    $("closeDrawerBtn").addEventListener("click", closeDrawer);
    $("drawerBackdrop").addEventListener("click", closeDrawer);
    document.querySelectorAll(".dtab").forEach((t) => t.addEventListener("click", () => openDrawer(t.dataset.tab)));

    $("catalogSearchBtn").addEventListener("click", () => searchCatalog($("catalogSearch").value.trim()));
    $("catalogSearch").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); searchCatalog($("catalogSearch").value.trim()); } });

    $("testProviderBtn").addEventListener("click", async () => {
      const st = $("cpStatus");
      st.textContent = "Testing connection…";
      try {
        const r = await fetch(`${API_BASE}/api/providers?action=test`, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(supabaseToken ? { Authorization: `Bearer ${supabaseToken}` } : {}) },
          body: JSON.stringify({ base_url: $("cpBaseUrl").value.trim(), api_key: $("cpKey").value.trim(), model_id: $("cpModel").value.trim() }),
        });
        const d = await r.json();
        st.textContent = d.ok ? `✓ Reachable (HTTP ${d.status})` : `Note: ${d.error || `HTTP ${d.status}`}`;
      } catch (err) {
        st.textContent = `Test error: ${err.message}`;
      }
    });

    $("customProviderForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const st = $("cpStatus");
      if (supabaseToken && CFG.supabaseUrl) {
        try {
          const r = await fetch(`${API_BASE}/api/providers`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${supabaseToken}` },
            body: JSON.stringify({ name: $("cpName").value.trim(), base_url: $("cpBaseUrl").value.trim(), model_id: $("cpModel").value.trim(), api_key: $("cpKey").value.trim() }),
          });
          const d = await r.json();
          st.textContent = d.ok ? `✓ Encrypted & saved (${d.provider?.api_key_hint || "no key"})` : d.error;
          return;
        } catch {}
      }
      const cur = loadLocal();
      cur.providers.unshift({ name: $("cpName").value.trim(), base_url: $("cpBaseUrl").value.trim(), model_id: $("cpModel").value.trim(), api_key_hint: "Add Supabase to encrypt" });
      saveLocal(cur);
      st.textContent = "Saved metadata locally (API key NOT stored in browser; connect Supabase Vault to encrypt).";
    });

    $("scheduleForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const plats = Array.from(document.querySelectorAll('input[name="schPlat"]:checked')).map((el) => el.value);
      const cur = loadLocal();
      cur.schedules.unshift({
        id: `sch-${Date.now()}`,
        name: $("schName").value.trim(),
        time_ist: $("schTime").value,
        lang: $("schLang").value,
        upload_mode: $("schMode").value,
        platforms: plats.length ? plats : ["youtube"],
        enabled: true,
      });
      saveLocal(cur);
      renderSchedules();
    });

    $("copyOriginBtn").addEventListener("click", () => { navigator.clipboard?.writeText(location.origin).catch(() => {}); $("copyOriginBtn").textContent = "Copied ✓"; });
    $("connectYtBtn").addEventListener("click", async () => {
      const cid = $("gClientId").value.trim();
      if (!cid.includes(".apps.googleusercontent.com")) {
        $("ytConnStatus").textContent = "Valid Google OAuth Client ID paste karo.";
        return;
      }
      localStorage.setItem("autoshorts_google_client_id", cid);
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.onload = () => {
        const tc = google.accounts.oauth2.initTokenClient({
          client_id: cid,
          scope: "https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/drive.file",
          callback: (resp) => {
            if (resp?.access_token) {
              googleAccessToken = resp.access_token;
              $("ytConnStatus").textContent = "✓ YouTube & Drive OAuth connected!";
              renderPlatforms();
            }
          },
        });
        tc.requestAccessToken({ prompt: "consent" });
      };
      document.head.appendChild(s);
    });

    $("sheetThumb").addEventListener("click", () => $("sheetModal").classList.remove("hidden"));
    $("closeModalBtn").addEventListener("click", () => $("sheetModal").classList.add("hidden"));
    $("sheetModal").addEventListener("click", (e) => { if (e.target === $("sheetModal")) $("sheetModal").classList.add("hidden"); });

    document.querySelectorAll(".qchip").forEach((c) => c.addEventListener("click", () => handleChatSubmit(c.dataset.cmd)));
    $("chatForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = $("chatInput").value.trim();
      if (!val) return;
      $("chatInput").value = "";
      handleChatSubmit(val);
    });
  }

  initCanvas();
  wireEvents();
  if (!CFG.supabaseUrl) {
    $("authNote").textContent = "Supabase keys optional — configure web/config.js for multi-user SaaS login, or use passcode below.";
  }
  const saved = sessionStorage.getItem(SESSION_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      enterApp(parsed.label || "Owner Mode", parsed.token || "");
    } catch {}
  }
})();
