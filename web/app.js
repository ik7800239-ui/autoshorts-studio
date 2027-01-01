/* AutoShorts Studio Dashboard — No Sign-In, Passcode Gate (SHA-256) */
(() => {
  "use strict";

  const PASS_SHA256 = "f735b7a9b71b45617f16c855d4aa6074d96431e8d65fc7a78cf75a38e9793c1b";
  const SESSION_KEY = "autoshorts_studio_unlocked_v1";
  const PAT_KEY = "autoshorts_gh_pat_local";

  const $ = (id) => document.getElementById(id);

  // Subtle ambient constellation canvas
  function initCanvas() {
    const canvas = $("bgCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);
    window.addEventListener("resize", () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    });
    const pts = Array.from({ length: 42 }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 0.32,
      vy: (Math.random() - 0.5) * 0.32,
      r: 1.5 + Math.random() * 2,
      c: i % 3 === 0 ? "rgba(212,255,0,0.55)" : i % 3 === 1 ? "rgba(255,92,43,0.45)" : "rgba(99,102,241,0.5)",
    }));

    function draw() {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.c;
        ctx.fill();
        for (let j = i + 1; j < pts.length; j++) {
          const q = pts[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const d = dx * dx + dy * dy;
          if (d < 19000) {
            ctx.strokeStyle = `rgba(255,255,255,${(1 - d / 19000) * 0.08})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  async function sha256Hex(str) {
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    // Pure JS SHA-256 fallback for insecure contexts (e.g. file://)
    const rightRotate = (v, n) => (v >>> n) | (v << (32 - n));
    const maxWord = Math.pow(2, 32);
    const words = [];
    const asciiBitLength = str.length * 8;
    let hash = sha256Hex._h || [];
    let k = sha256Hex._k || [];
    let primeCounter = k.length;
    const isComposite = {};
    for (let cand = 2; primeCounter < 64; cand++) {
      if (!isComposite[cand]) {
        for (let i = 0; i < 313; i += cand) isComposite[i] = cand;
        hash[primeCounter] = (Math.pow(cand, 0.5) * maxWord) | 0;
        k[primeCounter++] = (Math.pow(cand, 1 / 3) * maxWord) | 0;
      }
    }
    sha256Hex._h = hash.slice(0);
    sha256Hex._k = k;
    hash = hash.slice(0, 8);
    str += "\x80";
    while ((str.length % 64) - 56) str += "\x00";
    for (let i = 0; i < str.length; i++) {
      const j = str.charCodeAt(i);
      words[i >> 2] |= j << (((3 - i) % 4) * 8);
    }
    words[words.length] = (asciiBitLength / maxWord) | 0;
    words[words.length] = asciiBitLength;
    for (let j = 0; j < words.length; ) {
      const w = words.slice(j, (j += 16));
      const oldHash = hash.slice(0);
      for (let i = 0; i < 64; i++) {
        const w15 = w[i - 15], w2 = w[i - 2];
        const a = hash[0], e = hash[4];
        const t1 = hash[7]
          + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
          + ((e & hash[5]) ^ (~e & hash[6]))
          + k[i]
          + (w[i] = i < 16 ? w[i] : (w[i - 16] + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) | 0);
        const t2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(t1 + t2) | 0].concat(hash);
        hash[4] = (hash[4] + t1) | 0;
        hash.pop();
      }
      for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
    }
    return hash.map((n) => (n >>> 0).toString(16).padStart(8, "0")).join("");
  }

  function unlockStudio() {
    $("lockGate").classList.add("hidden");
    $("studioApp").classList.remove("hidden");
    sessionStorage.setItem(SESSION_KEY, "1");
    loadPipelineState();
    loadTopicRadar();
    const savedPat = localStorage.getItem(PAT_KEY);
    if (savedPat) $("ghToken").value = savedPat;
  }

  function lockStudio() {
    sessionStorage.removeItem(SESSION_KEY);
    $("studioApp").classList.add("hidden");
    $("lockGate").classList.remove("hidden");
    $("passInput").value = "";
    $("lockError").textContent = "";
    $("passInput").focus();
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function formatScript(text) {
    return escapeHtml(text).replace(/(\[[^\]]{1,24}\])/g, '<span class="emo-tag">$1</span>');
  }

  function fmtStars(n) {
    const num = Number(n || 0);
    return num >= 1000 ? `${(num / 1000).toFixed(1)}K` : String(num);
  }

  async function loadPipelineState() {
    try {
      const res = await fetch("data/pipeline_state.json", { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const state = await res.json();
      const videos = Array.isArray(state.videos) ? state.videos : [];
      $("statVideos").textContent = String(videos.length || 0);
      $("lastUpdatedLabel").textContent = state.updated_at ? `Updated ${new Date(state.updated_at).toLocaleString()}` : "Ready";
      if (state.pipeline_status) {
        $("statusBadge").innerHTML = `<span class="dot-live"></span> ${escapeHtml(state.pipeline_status)}`;
      }
      if (videos.length > 0) {
        const v = videos[0];
        $("latestTitle").textContent = v.title || "Latest AI Short";
        $("latestRepoLink").textContent = v.repo || "Open Source";
        $("latestRepoLink").href = v.url || "https://github.com";
        $("latestStars").textContent = `★ ${fmtStars(v.stars)}`;
        $("latestDuration").textContent = `${Number(v.duration || 0).toFixed(1)}s`;
        $("latestVoiceEngine").textContent = v.voice_engine || "gemini-3.8-flash-tts";
        $("latestMood").textContent = v.emotion_mood || "Energetic";
        $("latestScript").innerHTML = formatScript(v.voice_script || "");
        $("heroThemeTag").textContent = `${(v.theme || "DARK_NEON").replace("_", " ").toUpperCase()} · ${(v.lang || "HI").toUpperCase()}`;
        $("heroEngineTag").textContent = (v.voice_engine || "GEMINI 3.8 TTS").toUpperCase().replace("PREVIEW-", "");

        $("videoBadges").innerHTML = `
          <span class="badge-lime">${v.lang === "hi" ? "HI / HINGLISH" : "ENGLISH"}</span>
          <span class="badge-orange">${escapeHtml((v.theme || "dark_neon").replace("_", " ").toUpperCase())}</span>
          <span class="badge-indigo">1080×1920 · 30FPS</span>
        `;

        if (v.video_web_path) {
          $("mainPlayer").src = v.video_web_path;
          $("heroVideo").src = v.video_web_path;
          $("downloadMp4Btn").href = v.video_web_path;
        }
        if (v.audio_web_path) {
          $("voicePlayer").src = v.audio_web_path;
        }
        if (v.poster_web_path) {
          $("mainPlayer").poster = v.poster_web_path;
          $("heroVideo").poster = v.poster_web_path;
        }
      }

      const list = $("historyList");
      if (!videos.length) {
        list.innerHTML = '<div class="radar-empty">No pipeline runs logged yet.</div>';
      } else {
        list.innerHTML = videos.map((v) => {
          const yt = v.youtube && v.youtube.url
            ? `<a class="btn-secondary small" href="${escapeHtml(v.youtube.url)}" target="_blank" rel="noopener">▶ Shorts</a>`
            : `<span class="mono-dim">${escapeHtml((v.youtube && v.youtube.reason) || "Dry Run / Ready")}</span>`;
          return `
            <div class="hist-row">
              <div>
                <div class="hist-title">${escapeHtml(v.title)}</div>
                <div class="hist-sub">${escapeHtml(v.repo)} · ★ ${fmtStars(v.stars)} · ${escapeHtml((v.lang || "").toUpperCase())} · ${escapeHtml(v.voice_engine)} · ${Number(v.duration || 0).toFixed(1)}s</div>
              </div>
              <div>${yt}</div>
            </div>
          `;
        }).join("");
      }
    } catch (err) {
      $("latestTitle").textContent = "Run pipeline to generate your first Short";
      $("latestScript").textContent = `State load note: ${err.message}`;
    }
  }

  async function loadTopicRadar() {
    const grid = $("radarGrid");
    grid.innerHTML = '<div class="radar-empty">Fetching live trending AI &amp; animation repositories…</div>';
    try {
      const d = new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10);
      const q = encodeURIComponent(`topic:ai-agents OR topic:animation pushed:>${d} stars:>400`);
      const res = await fetch(`https://api.github.com/search/repositories?q=${q}&sort=stars&order=desc&per_page=8`);
      if (!res.ok) throw new Error(`GitHub API HTTP ${res.status}`);
      const data = await res.json();
      const items = (data.items || []).filter((r) => {
        const hay = `${r.full_name} ${r.description || ""}`.toLowerCase();
        return !/(nsfw|hentai|porn|adult|casino)/.test(hay);
      }).slice(0, 8);
      if (!items.length) throw new Error("No safe trending repos returned");
      grid.innerHTML = items.map((r) => `
        <article class="radar-card">
          <div class="radar-top">
            <span class="radar-stars">★ ${fmtStars(r.stargazers_count)}</span>
            <span class="radar-lang">${escapeHtml(r.language || "Open Source")}</span>
          </div>
          <a class="radar-name" href="${escapeHtml(r.html_url)}" target="_blank" rel="noopener">${escapeHtml(r.full_name)}</a>
          <p class="radar-desc">${escapeHtml((r.description || "Trending open-source AI project.").slice(0, 120))}</p>
          <button type="button" class="btn-secondary small use-topic-btn" data-url="${escapeHtml(r.html_url)}">Use This Topic →</button>
        </article>
      `).join("");
      grid.querySelectorAll(".use-topic-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          $("dTopic").value = btn.dataset.url || "";
          $("dispatch").scrollIntoView({ behavior: "smooth" });
          $("dTopic").focus();
        });
      });
    } catch (err) {
      grid.innerHTML = `<div class="radar-empty">Radar temporarily unavailable (${escapeHtml(err.message)}). Click Refresh Trends to retry.</div>`;
    }
  }

  function wireEvents() {
    $("togglePassBtn").addEventListener("click", () => {
      const inp = $("passInput");
      inp.type = inp.type === "password" ? "text" : "password";
    });

    $("lockForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const val = $("passInput").value.trim();
      const digest = await sha256Hex(val);
      if (digest === PASS_SHA256) {
        unlockStudio();
      } else {
        $("lockError").textContent = "Wrong passcode — try again.";
        const card = document.querySelector(".lock-card");
        card.classList.remove("shake");
        void card.offsetWidth;
        card.classList.add("shake");
        $("passInput").select();
      }
    });

    $("lockBtn").addEventListener("click", lockStudio);
    $("refreshRadarBtn").addEventListener("click", loadTopicRadar);

    $("openSheetBtn").addEventListener("click", () => $("sheetModal").classList.remove("hidden"));
    $("sheetImg").addEventListener("click", () => $("sheetModal").classList.remove("hidden"));
    $("closeModalBtn").addEventListener("click", () => $("sheetModal").classList.add("hidden"));
    $("sheetModal").addEventListener("click", (e) => {
      if (e.target === $("sheetModal")) $("sheetModal").classList.add("hidden");
    });

    $("dispatchForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const repo = $("ghRepo").value.trim();
      const pat = $("ghToken").value.trim();
      const st = $("dispatchStatus");
      if (!pat) {
        st.textContent = "Paste a fine-grained GH PAT (actions:write) first.";
        return;
      }
      localStorage.setItem(PAT_KEY, pat);
      st.textContent = "Dispatching workflow…";
      try {
        const res = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/daily_pipeline.yml/dispatches`, {
          method: "POST",
          headers: {
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${pat}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ref: "main",
            inputs: {
              lang: $("dLang").value,
              theme: $("dTheme").value,
              topic_override: $("dTopic").value.trim(),
              privacy: $("dPrivacy").value,
              dry_run: $("dDryRun").checked,
            },
          }),
        });
        if (res.status === 204) {
          st.textContent = "✓ Dispatched! Check GitHub Actions tab.";
        } else {
          const body = await res.text();
          st.textContent = `HTTP ${res.status}: ${body.slice(0, 120)}`;
        }
      } catch (err) {
        st.textContent = `Error: ${err.message}`;
      }
    });
  }

  initCanvas();
  wireEvents();
  if (sessionStorage.getItem(SESSION_KEY) === "1") {
    unlockStudio();
  }
})();
