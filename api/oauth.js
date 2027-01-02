import { cors, decryptSecret, encryptSecret, json, readBody, requireUser, sbFetch, supabaseReady } from "./_lib/core.js";

const DEFAULT_GOOGLE_CLIENT_ID = "749411115243-c2ftbidjs21mq926b8ocadqkgm3f468p.apps.googleusercontent.com";

const PLATFORM_OAUTH_META = {
  youtube: {
    name: "YouTube Shorts",
    auth_url: "https://accounts.google.com/o/oauth2/v2/auth",
    scope: "https://www.googleapis.com/auth/youtube.upload",
    client_env: "GOOGLE_CLIENT_ID",
    review_note: "Google OAuth Production verification needed for unlocked public auto-upload.",
  },
  gdrive: {
    name: "Google Drive Vault",
    auth_url: "https://accounts.google.com/o/oauth2/v2/auth",
    scope: "https://www.googleapis.com/auth/drive.file",
    client_env: "GOOGLE_CLIENT_ID",
    review_note: "Stores permanent MP4 archive & job JSONs.",
  },
  instagram: {
    name: "Instagram Reels",
    auth_url: "https://www.facebook.com/v20.0/dialog/oauth",
    scope: "instagram_basic,instagram_content_publish,pages_show_list",
    client_env: "META_APP_ID",
    review_note: "Requires Instagram Business/Creator account + Meta App Review for public SaaS users.",
  },
  facebook: {
    name: "Facebook Reels",
    auth_url: "https://www.facebook.com/v20.0/dialog/oauth",
    scope: "pages_manage_posts,pages_read_engagement,pages_show_list",
    client_env: "META_APP_ID",
    review_note: "Requires Facebook Page + Meta App Review for public SaaS users.",
  },
  tiktok: {
    name: "TikTok",
    auth_url: "https://www.tiktok.com/v2/auth/authorize/",
    scope: "user.info.basic,video.publish",
    client_env: "TIKTOK_CLIENT_KEY",
    review_note: "Requires TikTok Content Posting API app review for direct public posting.",
  },
};

function firebaseVaultConfig() {
  const base = (process.env.FIREBASE_DB_URL || "https://jarvis-8381b-default-rtdb.firebaseio.com").replace(/\/$/, "");
  const secret = (process.env.FIREBASE_DB_SECRET || "").trim();
  const hasKey = Boolean((process.env.VAULT_MASTER_KEY || "").trim());
  return { base, secret, ready: Boolean(secret && hasKey) };
}

function supabaseVaultReady() {
  return Boolean(supabaseReady() && process.env.SUPABASE_SERVICE_ROLE_KEY && (process.env.VAULT_MASTER_KEY || "").trim());
}

function offlineVaultReady() {
  return Boolean(process.env.GOOGLE_CLIENT_SECRET && (firebaseVaultConfig().ready || supabaseVaultReady()));
}

async function saveUserVaultToken(uid, platform, { refresh_token = "", access_token = "", scopes = [] } = {}) {
  const encRefresh = refresh_token ? encryptSecret(refresh_token) : "";
  const encAccess = access_token ? encryptSecret(access_token) : "";
  let saved = false;

  const fb = firebaseVaultConfig();
  if (fb.ready) {
    const r = await fetch(
      `${fb.base}/autoshorts_private_tokens/${encodeURIComponent(uid)}/${encodeURIComponent(platform)}.json?auth=${encodeURIComponent(fb.secret)}`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform,
          ...(encRefresh ? { refresh_token_encrypted: encRefresh } : {}),
          ...(encAccess ? { access_token_encrypted: encAccess } : {}),
          scopes,
          status: "connected",
          updated_at: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (r.ok) saved = true;
  }

  if (supabaseVaultReady()) {
    try {
      await sbFetch("platform_connections?on_conflict=user_id,platform,external_account_id", {
        method: "POST",
        service: true,
        prefer: "resolution=merge-duplicates",
        body: {
          user_id: uid,
          platform,
          account_label: platform,
          external_account_id: "default",
          access_token_encrypted: encAccess,
          refresh_token_encrypted: encRefresh,
          scopes,
          status: "connected",
          updated_at: new Date().toISOString(),
        },
      });
      saved = true;
    } catch {}
  }
  return saved;
}

async function loadUserVaultToken(uid, platform) {
  const fb = firebaseVaultConfig();
  if (fb.ready) {
    try {
      const r = await fetch(
        `${fb.base}/autoshorts_private_tokens/${encodeURIComponent(uid)}/${encodeURIComponent(platform)}.json?auth=${encodeURIComponent(fb.secret)}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (r.ok) {
        const d = await r.json();
        if (d && (d.refresh_token_encrypted || d.access_token_encrypted)) return d;
      }
    } catch {}
  }
  if (supabaseVaultReady()) {
    try {
      const rows = await sbFetch(
        `platform_connections?user_id=eq.${encodeURIComponent(uid)}&platform=eq.${encodeURIComponent(platform)}&limit=1`,
        { service: true }
      );
      if (Array.isArray(rows) && rows[0]) return rows[0];
    } catch {}
  }
  return null;
}

async function listUserOfflineStatus(uid) {
  const out = {};
  const fb = firebaseVaultConfig();
  if (fb.ready) {
    try {
      const r = await fetch(
        `${fb.base}/autoshorts_private_tokens/${encodeURIComponent(uid)}.json?auth=${encodeURIComponent(fb.secret)}`,
        { signal: AbortSignal.timeout(8000) }
      );
      if (r.ok) {
        const m = await r.json();
        if (m && typeof m === "object") {
          for (const [k, v] of Object.entries(m)) {
            if (v && (v.refresh_token_encrypted || v.access_token_encrypted)) out[k] = true;
          }
        }
      }
    } catch {}
  }
  return out;
}

async function deleteUserVaultToken(uid, platform) {
  const fb = firebaseVaultConfig();
  if (fb.ready) {
    await fetch(
      `${fb.base}/autoshorts_private_tokens/${encodeURIComponent(uid)}/${encodeURIComponent(platform)}.json?auth=${encodeURIComponent(fb.secret)}`,
      { method: "DELETE", signal: AbortSignal.timeout(6000) }
    ).catch(() => {});
  }
  if (supabaseVaultReady()) {
    await sbFetch(
      `platform_connections?user_id=eq.${encodeURIComponent(uid)}&platform=eq.${encodeURIComponent(platform)}`,
      { method: "DELETE", service: true }
    ).catch(() => {});
  }
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res);
    return res.status(204).end();
  }
  const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.searchParams.get("mode") === "platforms") {
    const platforms = Object.entries(PLATFORM_OAUTH_META).map(([key, m]) => ({
      platform: key,
      name: m.name,
      configured_on_server: Boolean(process.env[m.client_env] || m.client_env === "GOOGLE_CLIENT_ID"),
      review_note: m.review_note,
    }));
    return json(res, 200, { ok: true, oauth_exchange_ready: offlineVaultReady(), platforms });
  }

  // Worker-only short-lived access token mint endpoint (never exposes raw refresh_token outside Vercel)
  if (req.method === "GET" && url.searchParams.get("action") === "worker_token") {
    const cronSecret = (process.env.CRON_SECRET || "").trim();
    const auth = req.headers.authorization || "";
    if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
      return json(res, 401, { ok: false, error: "Invalid CRON_SECRET." });
    }
    const uid = String(url.searchParams.get("uid") || "").trim();
    const platform = String(url.searchParams.get("platform") || "youtube").toLowerCase();
    if (!uid) return json(res, 400, { ok: false, error: "Missing uid." });
    const row = await loadUserVaultToken(uid, platform);
    if (!row) return json(res, 404, { ok: false, error: `No offline ${platform} token saved for user.` });
    try {
      const rt = row.refresh_token_encrypted ? decryptSecret(row.refresh_token_encrypted) : "";
      const atStored = row.access_token_encrypted ? decryptSecret(row.access_token_encrypted) : "";
      if ((platform === "youtube" || platform === "gdrive") && rt) {
        const cid = (process.env.GOOGLE_CLIENT_ID || DEFAULT_GOOGLE_CLIENT_ID).trim();
        const csec = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
        if (!csec) return json(res, 500, { ok: false, error: "GOOGLE_CLIENT_SECRET not configured on Vercel." });
        const tr = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            client_id: cid,
            client_secret: csec,
            refresh_token: rt,
            grant_type: "refresh_token",
          }),
          signal: AbortSignal.timeout(10000),
        });
        const tj = await tr.json();
        if (!tr.ok || !tj.access_token) {
          return json(res, 502, { ok: false, error: tj.error_description || tj.error || `HTTP ${tr.status}` });
        }
        return json(res, 200, { ok: true, platform, access_token: tj.access_token, expires_in: tj.expires_in || 3500 });
      }
      if (atStored) return json(res, 200, { ok: true, platform, access_token: atStored });
      return json(res, 404, { ok: false, error: "Stored token could not be refreshed." });
    } catch (err) {
      return json(res, 500, { ok: false, error: String(err.message || err) });
    }
  }

  const cbPlatform = String(url.searchParams.get("callback") || "").toLowerCase();
  if (req.method === "GET" && cbPlatform) {
    const code = url.searchParams.get("code") || "";
    const state = url.searchParams.get("state") || "";
    let tokenErr = url.searchParams.get("error_description") || url.searchParams.get("error") || "";
    let accessToken = "";
    if (code && !tokenErr) {
      try {
        const appBase = (process.env.PUBLIC_APP_URL || `https://${req.headers.host}`).replace(/\/$/, "");
        const redirectUri = `${appBase}/api/oauth?callback=${cbPlatform}`;
        if ((cbPlatform === "instagram" || cbPlatform === "facebook") && process.env.META_APP_ID && process.env.META_APP_SECRET) {
          const tr = await fetch(
            `https://graph.facebook.com/v20.0/oauth/access_token?client_id=${encodeURIComponent(process.env.META_APP_ID)}&redirect_uri=${encodeURIComponent(redirectUri)}&client_secret=${encodeURIComponent(process.env.META_APP_SECRET)}&code=${encodeURIComponent(code)}`,
            { signal: AbortSignal.timeout(8000) }
          );
          const tj = await tr.json();
          if (tj?.access_token) accessToken = tj.access_token;
          else if (tj?.error?.message) tokenErr = tj.error.message;
        } else if (cbPlatform === "tiktok" && process.env.TIKTOK_CLIENT_KEY && process.env.TIKTOK_CLIENT_SECRET) {
          const tr = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              client_key: process.env.TIKTOK_CLIENT_KEY,
              client_secret: process.env.TIKTOK_CLIENT_SECRET,
              code,
              grant_type: "authorization_code",
              redirect_uri: redirectUri,
            }),
            signal: AbortSignal.timeout(8000),
          });
          const tj = await tr.json();
          if (tj?.access_token) accessToken = tj.access_token;
          else if (tj?.error_description || tj?.message) tokenErr = tj.error_description || tj.message;
        }
        const stUid = state.includes(":") ? state.split(":")[0] : "";
        if (accessToken && stUid && stUid !== "web" && offlineVaultReady()) {
          await saveUserVaultToken(stUid, cbPlatform, { access_token: accessToken }).catch(() => {});
        }
      } catch (e) {
        tokenErr = String(e.message || e);
      }
    }
    const payload = JSON.stringify({
      type: "autoshorts_oauth",
      platform: cbPlatform,
      ok: Boolean((code || accessToken) && !tokenErr),
      code_received: Boolean(code),
      access_token: accessToken,
      state,
      error: tokenErr,
    }).replace(/</g, "\\u003c");
    cors(res);
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.end(
      `<!doctype html><html><body style="font-family:system-ui;padding:28px;text-align:center">` +
      `<h3>${tokenErr ? "OAuth Error" : `Connected ${cbPlatform.replace(/[^a-z]/g, "")}`}</h3>` +
      `<p>${tokenErr ? String(tokenErr).replace(/</g, "&lt;") : "Returning to AutoShorts Studio…"}</p>` +
      `<script>if(window.opener){window.opener.postMessage(${payload},"*");setTimeout(()=>window.close(),900);}</script>` +
      `</body></html>`
    );
  }

  const user = await requireUser(req);
  if (!user) return json(res, 401, { ok: false, error: "Sign-In required." });

  try {
    if (req.method === "GET" && url.searchParams.get("action") === "status") {
      const offlineMap = await listUserOfflineStatus(user.uid);
      return json(res, 200, { ok: true, oauth_exchange_ready: offlineVaultReady(), offline: offlineMap });
    }

    if (req.method === "GET") {
      if (!supabaseReady()) {
        const offlineMap = await listUserOfflineStatus(user.uid);
        return json(res, 200, { ok: true, offline: offlineMap, connections: [] });
      }
      const conns = await sbFetch(
        `platform_connections?user_id=eq.${user.id}&select=id,platform,account_label,external_account_id,status,expires_at,updated_at`,
        { token: user.access_token }
      );
      return json(res, 200, { ok: true, connections: conns || [] });
    }

    if (req.method === "DELETE") {
      const platform = String(url.searchParams.get("platform") || "").toLowerCase();
      if (!platform) return json(res, 400, { ok: false, error: "Missing platform param." });
      await deleteUserVaultToken(user.uid, platform);
      return json(res, 200, { ok: true, disconnected: platform });
    }

    if (req.method === "POST") {
      const body = await readBody(req);
      if (body.action === "exchange_google") {
        const platform = String(body.platform || "youtube").toLowerCase();
        const code = String(body.code || "").trim();
        const clientId = (process.env.GOOGLE_CLIENT_ID || String(body.client_id || DEFAULT_GOOGLE_CLIENT_ID)).trim();
        const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || "").trim();
        if (!code || !clientSecret) {
          return json(res, 400, {
            ok: false,
            error: !clientSecret ? "GOOGLE_CLIENT_SECRET not configured on Vercel server." : "Missing OAuth code.",
          });
        }
        const tr = await fetch("https://oauth2.googleapis.com/token", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            code,
            client_id: clientId,
            client_secret: clientSecret,
            redirect_uri: "postmessage",
            grant_type: "authorization_code",
          }),
          signal: AbortSignal.timeout(10000),
        });
        const tj = await tr.json();
        if (!tr.ok || !tj.access_token) {
          return json(res, 502, { ok: false, error: tj.error_description || tj.error || `HTTP ${tr.status}` });
        }
        let offlineSaved = false;
        if (tj.refresh_token && offlineVaultReady()) {
          offlineSaved = await saveUserVaultToken(user.uid, platform, {
            refresh_token: tj.refresh_token,
            access_token: tj.access_token,
            scopes: String(tj.scope || "").split(" ").filter(Boolean),
          });
        }
        return json(res, 200, {
          ok: true,
          platform,
          access_token: tj.access_token,
          has_refresh_token: Boolean(tj.refresh_token),
          offline_saved: offlineSaved,
        });
      }

      const platform = String(body.platform || "").toLowerCase();
      const meta = PLATFORM_OAUTH_META[platform];
      if (!meta) return json(res, 400, { ok: false, error: `Unknown platform: ${platform}` });

      const clientId = (process.env[meta.client_env] || String(body.client_id || "")).trim();
      const appBase = (process.env.PUBLIC_APP_URL || `https://${req.headers.host}`).replace(/\/$/, "");
      const redirectUri = `${appBase}/api/oauth?callback=${platform}`;
      if (!clientId) {
        return json(res, 400, {
          ok: false,
          error: `${meta.client_env} is not set on server. Add it in Vercel Env Vars or pass client_id.`,
          review_note: meta.review_note,
        });
      }
      const params = new URLSearchParams(
        platform === "tiktok"
          ? { client_key: clientId, response_type: "code", scope: meta.scope, redirect_uri: redirectUri, state: `${user.uid}:${platform}` }
          : {
              client_id: clientId,
              response_type: "code",
              scope: meta.scope,
              redirect_uri: redirectUri,
              access_type: "offline",
              prompt: "consent",
              state: `${user.uid}:${platform}`,
            }
      );
      return json(res, 200, {
        ok: true,
        platform,
        auth_url: `${meta.auth_url}?${params.toString()}`,
        redirect_uri: redirectUri,
        review_note: meta.review_note,
      });
    }

    return json(res, 405, { ok: false, error: "Method not allowed" });
  } catch (err) {
    return json(res, 500, { ok: false, error: String(err.message || err) });
  }
}
