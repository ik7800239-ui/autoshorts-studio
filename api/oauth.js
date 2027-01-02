import { cors, dispatchGithubPipeline, json, readBody, requireUser, sbFetch } from "./_lib/core.js";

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
      configured_on_server: Boolean(process.env[m.client_env]),
      review_note: m.review_note,
    }));
    return json(res, 200, { ok: true, platforms });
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
  if (!user) return json(res, 401, { ok: false, error: "Supabase login required." });

  try {
    if (req.method === "GET") {
      const conns = await sbFetch(
        `platform_connections?user_id=eq.${user.id}&select=id,platform,account_label,external_account_id,status,expires_at,updated_at`,
        { token: user.access_token }
      );
      return json(res, 200, { ok: true, connections: conns || [] });
    }

    if (req.method === "POST") {
      const body = await readBody(req);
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
          ? { client_key: clientId, response_type: "code", scope: meta.scope, redirect_uri: redirectUri, state: `${user.id}:${platform}` }
          : {
              client_id: clientId,
              response_type: "code",
              scope: meta.scope,
              redirect_uri: redirectUri,
              access_type: "offline",
              prompt: "consent",
              state: `${user.id}:${platform}`,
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
