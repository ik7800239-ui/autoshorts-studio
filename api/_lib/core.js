import crypto from "node:crypto";

export function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
}

export function json(res, status, data) {
  cors(res);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(data));
}

export async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const ch of req) chunks.push(ch);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  return raw ? JSON.parse(raw) : {};
}

function getMasterKey() {
  const raw = (process.env.VAULT_MASTER_KEY || "").trim();
  if (!raw) return null;
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  return crypto.createHash("sha256").update(raw).digest();
}

export function encryptSecret(plain) {
  if (!plain) return "";
  const key = getMasterKey();
  if (!key) throw new Error("VAULT_MASTER_KEY env var is not configured.");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(String(plain), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

export function decryptSecret(blob) {
  if (!blob) return "";
  const key = getMasterKey();
  if (!key) throw new Error("VAULT_MASTER_KEY env var is not configured.");
  const [ivB64, tagB64, ctB64] = String(blob).split(".");
  if (!ivB64 || !tagB64 || !ctB64) return "";
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(ivB64, "base64url"));
  decipher.setAuthTag(Buffer.from(tagB64, "base64url"));
  const dec = Buffer.concat([decipher.update(Buffer.from(ctB64, "base64url")), decipher.final()]);
  return dec.toString("utf8");
}

export function maskSecret(plain) {
  const s = String(plain || "").trim();
  if (!s) return "";
  if (s.length <= 8) return "••••";
  return `${s.slice(0, 3)}••••${s.slice(-4)}`;
}

const DEFAULT_FIREBASE_WEB_API_KEY = "AIzaSyAvi8s3pYW1VkzJvdOwmsp1sjk9dGLSP5s";

export function isSafePublicUrl(rawUrl) {
  try {
    const u = new URL(String(rawUrl || "").trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const host = u.hostname.toLowerCase();
    if (!host || host === "localhost" || host === "0.0.0.0" || host === "::1" || host.endsWith(".local") || host.endsWith(".internal")) return false;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(host)) return false;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
    return u.protocol === "https:";
  } catch {
    return false;
  }
}

export function supabaseReady() {
  return Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY);
}

export async function requireUser(req) {
  const auth = req.headers.authorization || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return null;

  // 1) Verify Firebase ID Token (jarvis-8381b) via Google Identity Toolkit
  const fbKey = (process.env.FIREBASE_API_KEY || DEFAULT_FIREBASE_WEB_API_KEY).trim();
  if (fbKey && token.split(".").length === 3) {
    try {
      const fr = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken: token }),
        signal: AbortSignal.timeout(8000),
      });
      if (fr.ok) {
        const fj = await fr.json();
        const u = fj?.users?.[0];
        if (u?.localId) {
          return {
            id: u.localId,
            uid: u.localId,
            email: u.email || "",
            name: u.displayName || u.email || "User",
            access_token: token,
            auth_provider: "firebase",
          };
        }
      }
    } catch {}
  }

  // 2) Legacy Supabase JWT fallback (only when configured)
  if (!supabaseReady()) return null;
  const base = process.env.SUPABASE_URL.replace(/\/$/, "");
  const r = await fetch(`${base}/auth/v1/user`, {
    headers: {
      apikey: process.env.SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
    },
  });
  if (!r.ok) return null;
  const user = await r.json();
  return user && user.id ? { ...user, uid: user.id, access_token: token, auth_provider: "supabase" } : null;
}

export async function sbFetch(path, { method = "GET", token = "", service = false, body = null, prefer = "" } = {}) {
  const base = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
  const key = service ? process.env.SUPABASE_SERVICE_ROLE_KEY : process.env.SUPABASE_ANON_KEY;
  if (!base || !key) throw new Error("Supabase environment variables are missing.");
  const headers = {
    apikey: key,
    Authorization: `Bearer ${service ? key : token}`,
    Accept: "application/json",
  };
  if (prefer) headers.Prefer = prefer;
  if (body !== null) headers["Content-Type"] = "application/json";
  const r = await fetch(`${base}/rest/v1/${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const txt = await r.text();
  let parsed = null;
  try {
    parsed = txt ? JSON.parse(txt) : null;
  } catch {
    parsed = txt;
  }
  if (!r.ok) {
    throw new Error(`Supabase ${method} ${path} HTTP ${r.status}: ${String(txt).slice(0, 220)}`);
  }
  return parsed;
}

export async function dispatchWorker(inputs) {
  const backend = (process.env.WORKER_BACKEND || "github_actions").toLowerCase();
  // Option A: External Google Cloud Run Jobs trigger
  if (backend === "cloud_run" && process.env.CLOUD_RUN_JOB_URL && process.env.CLOUD_RUN_ACCESS_TOKEN) {
    const r = await fetch(process.env.CLOUD_RUN_JOB_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.CLOUD_RUN_ACCESS_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        overrides: {
          containerOverrides: [
            {
              env: Object.entries(inputs).map(([k, v]) => ({ name: `JOB_${k.toUpperCase()}`, value: String(v ?? "") })),
            },
          ],
        },
      }),
    });
    if (r.ok) return { ok: true, backend: "cloud_run", status: r.status };
  }
  // Option B: Custom VPS / Railway / Render webhook worker
  if (backend === "webhook" && process.env.WORKER_WEBHOOK_URL) {
    const r = await fetch(process.env.WORKER_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.CRON_SECRET ? { Authorization: `Bearer ${process.env.CRON_SECRET}` } : {}),
      },
      body: JSON.stringify(inputs),
    });
    if (r.ok) return { ok: true, backend: "webhook", status: r.status };
  }
  // Default Option C: GitHub Actions free cloud runner
  return dispatchGithubPipeline(inputs);
}

export async function dispatchGithubPipeline(inputs) {
  const pat = (process.env.GITHUB_DISPATCH_TOKEN || "").trim();
  const repo = (process.env.GITHUB_REPO || "ik7800239-ui/autoshorts-studio").trim();
  if (!pat) return { ok: false, skipped: true, reason: "GITHUB_DISPATCH_TOKEN not set on server." };
  const r = await fetch(`https://api.github.com/repos/${repo}/actions/workflows/daily_pipeline.yml/dispatches`, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${pat}`,
      "Content-Type": "application/json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
    body: JSON.stringify({ ref: "main", inputs }),
  });
  if (r.status === 204) return { ok: true, status: 204 };
  return { ok: false, status: r.status, error: (await r.text()).slice(0, 200) };
}
