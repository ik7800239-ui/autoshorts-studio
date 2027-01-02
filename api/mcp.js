import { cors, isSafePublicUrl, json, readBody, requireUser } from "./_lib/core.js";

function parseMcpResponse(rawBody, contentType) {
  if ((contentType || "").includes("text/event-stream") || rawBody.includes("\ndata:")) {
    const lines = rawBody.split(/\r?\n/);
    for (let i = lines.length - 1; i >= 0; i--) {
      if (lines[i].startsWith("data:")) {
        const piece = lines[i].slice(5).trim();
        if (piece && piece.startsWith("{")) {
          try { return JSON.parse(piece); } catch {}
        }
      }
    }
  }
  try { return JSON.parse(rawBody); } catch { return { raw: rawBody.slice(0, 400) }; }
}

async function rpcCall(endpoint, token, payload) {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(12000),
  });
  const text = await r.text();
  return { ok: r.ok, status: r.status, body: parseMcpResponse(text, r.headers.get("content-type") || "") };
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res);
    return res.status(204).end();
  }
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "POST only" });

  const user = await requireUser(req);
  if (!user) return json(res, 401, { ok: false, error: "Firebase Sign-In required." });

  try {
    const body = await readBody(req);
    const mcpUrl = String(body.url || "").trim();
    const token = String(body.token || "").trim();
    const action = String(body.action || "probe").toLowerCase();

    if (!isSafePublicUrl(mcpUrl)) {
      return json(res, 400, { ok: false, error: "Valid public https:// Remote MCP URL required (localhost/private IPs blocked)." });
    }

    if (action === "probe") {
      // Optional initialize + tools/list JSON-RPC 2.0 handshake
      await rpcCall(mcpUrl, token, {
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: { name: "autoshorts-studio", version: "9.0" },
        },
      }).catch(() => null);

      const listed = await rpcCall(mcpUrl, token, {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/list",
        params: {},
      });
      if (!listed.ok) {
        return json(res, 502, {
          ok: false,
          status: listed.status,
          error: `MCP HTTP ${listed.status}: Check server URL or OAuth/Bearer token.`,
        });
      }
      const tools = (listed.body?.result?.tools || []).map((t) => ({
        name: String(t.name || ""),
        description: String(t.description || "").slice(0, 140),
      }));
      return json(res, 200, {
        ok: true,
        status: listed.status,
        tools_count: tools.length,
        tools: tools.slice(0, 40),
      });
    }

    if (action === "call") {
      const toolName = String(body.tool_name || "").trim();
      const args = body.arguments && typeof body.arguments === "object" ? body.arguments : {};
      if (!toolName) return json(res, 400, { ok: false, error: "tool_name required." });
      const out = await rpcCall(mcpUrl, token, {
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: { name: toolName, arguments: args },
      });
      return json(res, out.ok ? 200 : 502, { ok: out.ok, status: out.status, result: out.body?.result || out.body });
    }

    return json(res, 400, { ok: false, error: "Unsupported MCP action." });
  } catch (err) {
    return json(res, 500, { ok: false, error: String(err.message || err).slice(0, 220) });
  }
}
