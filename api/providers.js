import { cors, encryptSecret, isSafePublicUrl, json, maskSecret, readBody, requireUser, sbFetch, supabaseReady } from "./_lib/core.js";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res);
    return res.status(204).end();
  }
  const user = await requireUser(req);
  if (!user) return json(res, 401, { ok: false, error: "Firebase Sign-In required." });

  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (req.method === "POST" && url.searchParams.get("action") === "test") {
      const body = await readBody(req);
      const baseUrl = String(body.base_url || "").trim().replace(/\/$/, "");
      const apiKey = String(body.api_key || "").trim();
      const modelId = String(body.model_id || "").trim();
      if (!isSafePublicUrl(baseUrl)) {
        return json(res, 400, { ok: false, error: "Valid public https:// base_url required." });
      }
      const modelsUrl = baseUrl.endsWith("/models") ? baseUrl : `${baseUrl}/models`;
      const isAnthropic = baseUrl.includes("api.anthropic.com");
      const headers = apiKey
        ? (isAnthropic ? { "x-api-key": apiKey, "anthropic-version": "2023-06-01" } : { Authorization: `Bearer ${apiKey}` })
        : {};
      const r = await fetch(modelsUrl, { headers, signal: AbortSignal.timeout(10000) });
      const text = await r.text();
      return json(res, 200, {
        ok: r.ok,
        status: r.status,
        model_id: modelId,
        sample: text.slice(0, 260),
      });
    }

    if (!supabaseReady()) {
      return json(res, 200, {
        ok: true,
        mode: "byok_local",
        providers: [],
        note: "API keys are stored privately per Gmail in your browser (uid-scoped).",
      });
    }

    if (req.method === "GET") {
      const rows = await sbFetch(
        `providers?user_id=eq.${user.id}&select=id,name,slug,base_url,model_id,provider_kind,api_key_hint,is_active,last_test_ok,updated_at&order=created_at.desc`,
        { token: user.access_token }
      );
      return json(res, 200, { ok: true, providers: rows || [] });
    }

    if (req.method === "POST") {
      const body = await readBody(req);
      const name = String(body.name || "").trim();
      const baseUrl = String(body.base_url || "").trim();
      const apiKey = String(body.api_key || "").trim();
      if (!name || !baseUrl || !/^https?:\/\//i.test(baseUrl)) {
        return json(res, 400, { ok: false, error: "name and valid http(s) base_url are required." });
      }
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "custom";
      const inserted = await sbFetch("providers", {
        method: "POST",
        token: user.access_token,
        prefer: "return=representation",
        body: {
          user_id: user.id,
          name,
          slug,
          base_url: baseUrl,
          model_id: String(body.model_id || "").trim(),
          provider_kind: String(body.provider_kind || "openai_compatible"),
          api_key_encrypted: apiKey ? encryptSecret(apiKey) : "",
          api_key_hint: maskSecret(apiKey),
          is_active: true,
        },
      });
      const row = Array.isArray(inserted) ? inserted[0] : inserted;
      if (row) delete row.api_key_encrypted;
      return json(res, 201, { ok: true, provider: row });
    }

    if (req.method === "DELETE") {
      const id = url.searchParams.get("id") || "";
      if (!id) return json(res, 400, { ok: false, error: "Missing id param." });
      await sbFetch(`providers?id=eq.${encodeURIComponent(id)}&user_id=eq.${user.id}`, {
        method: "DELETE",
        token: user.access_token,
      });
      return json(res, 200, { ok: true, deleted: id });
    }

    return json(res, 405, { ok: false, error: "Method not allowed" });
  } catch (err) {
    return json(res, 500, { ok: false, error: String(err.message || err) });
  }
}
