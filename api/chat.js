import { cors, dispatchWorker, json, readBody, requireUser, sbFetch } from "./_lib/core.js";

const TOOL_DECLARATIONS = [
  {
    type: "function",
    function: {
      name: "create_video_job",
      description: "Queue and trigger the 4-Agent pipeline to generate a new vertical Short/Reel.",
      parameters: {
        type: "object",
        properties: {
          topic: { type: "string", description: "Topic or GitHub repo URL" },
          video_mode: { type: "string", enum: ["motion_cards", "ai_story_cinema", "chat_whatsapp", "stock_broll", "ai_video_api", "claude_skills"] },
          mood: { type: "string", enum: ["cinematic_dark", "horror_dark", "cinematic_gold", "neon_cyber", "warm_story"] },
          lang: { type: "string", enum: ["auto", "hi", "en"] },
          theme: { type: "string", enum: ["auto", "dark_neon", "light_blueprint"] },
          platforms: { type: "array", items: { type: "string", enum: ["youtube", "instagram", "facebook", "tiktok"] } },
          upload_mode: { type: "string", enum: ["preview_approve", "auto_upload", "scheduled_auto"] },
        },
        required: ["topic"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_schedule",
      description: "Create or update a daily recurring IST schedule for the 4-agent pipeline.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          time_ist: { type: "string", description: "HH:MM in 24h IST" },
          upload_mode: { type: "string", enum: ["preview_approve", "auto_upload", "scheduled_auto"] },
          platforms: { type: "array", items: { type: "string" } },
          lang: { type: "string", enum: ["auto", "hi", "en"] },
          enabled: { type: "boolean" },
        },
        required: ["time_ist"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_agent_provider",
      description: "Switch which model/provider a specific agent uses.",
      parameters: {
        type: "object",
        properties: {
          agent_key: { type: "string", enum: ["chat", "research", "script_qa", "video_builder", "upload"] },
          model_id: { type: "string" },
        },
        required: ["agent_key", "model_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_status",
      description: "Get user's latest jobs, schedules, and agent configurations.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "approve_upload",
      description: "Approve a rendered job and trigger Agent 4 multi-platform upload.",
      parameters: {
        type: "object",
        properties: {
          job_id: { type: "string" },
          platforms: { type: "array", items: { type: "string" } },
        },
        required: ["job_id"],
      },
    },
  },
];

async function executeTool(user, name, args) {
  if (name === "create_video_job") {
    const jobRows = await sbFetch("jobs", {
      method: "POST",
      token: user.access_token,
      prefer: "return=representation",
      body: {
        user_id: user.id,
        topic: args.topic || "",
        lang: args.lang || "auto",
        theme: args.theme || "auto",
        platforms: args.platforms || ["youtube"],
        upload_mode: args.upload_mode || "preview_approve",
        status: "queued",
        progress: 5,
      },
    });
    const job = Array.isArray(jobRows) ? jobRows[0] : jobRows;
    const disp = await dispatchWorker({
      lang: job.lang,
      theme: job.theme,
      video_mode: args.video_mode || "motion_cards",
      mood: args.mood || "cinematic_dark",
      topic_override: job.topic,
      platforms: (job.platforms || ["youtube"]).join(","),
      upload_mode: job.upload_mode || "preview_approve",
      privacy: job.upload_mode === "auto_upload" ? "public" : "unlisted",
      dry_run: job.upload_mode === "preview_approve",
    });
    return { job, dispatched: disp };
  }
  if (name === "set_schedule") {
    const rows = await sbFetch("schedules", {
      method: "POST",
      token: user.access_token,
      prefer: "return=representation",
      body: {
        user_id: user.id,
        name: args.name || "Chat Scheduled Short",
        time_ist: args.time_ist,
        lang: args.lang || "auto",
        platforms: args.platforms || ["youtube"],
        upload_mode: args.upload_mode || "preview_approve",
        enabled: args.enabled !== false,
      },
    });
    return { schedule: Array.isArray(rows) ? rows[0] : rows };
  }
  if (name === "set_agent_provider") {
    const rows = await sbFetch(`agents?user_id=eq.${user.id}&agent_key=eq.${encodeURIComponent(args.agent_key)}`, {
      method: "PATCH",
      token: user.access_token,
      prefer: "return=representation",
      body: { model_id: args.model_id, updated_at: new Date().toISOString() },
    });
    return { agent: Array.isArray(rows) ? rows[0] : rows };
  }
  if (name === "approve_upload") {
    const rows = await sbFetch(`jobs?id=eq.${encodeURIComponent(args.job_id)}&user_id=eq.${user.id}`, {
      method: "PATCH",
      token: user.access_token,
      prefer: "return=representation",
      body: { status: "uploading", platforms: args.platforms || ["youtube"], updated_at: new Date().toISOString() },
    });
    return { approved: Array.isArray(rows) ? rows[0] : rows };
  }
  if (name === "get_status") {
    const [jobs, schedules, agents] = await Promise.all([
      sbFetch(`jobs?user_id=eq.${user.id}&order=created_at.desc&limit=5`, { token: user.access_token }),
      sbFetch(`schedules?user_id=eq.${user.id}&order=created_at.desc&limit=10`, { token: user.access_token }),
      sbFetch(`agents?user_id=eq.${user.id}&order=agent_key.asc`, { token: user.access_token }),
    ]);
    return { jobs, schedules, agents };
  }
  return { error: `Unknown tool: ${name}` };
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res);
    return res.status(204).end();
  }
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "POST only" });
  const user = await requireUser(req);
  if (!user) return json(res, 401, { ok: false, error: "Supabase login required." });

  try {
    const body = await readBody(req);
    const message = String(body.message || "").trim();
    if (!message) return json(res, 400, { ok: false, error: "Empty message." });

    await sbFetch("chat_messages", {
      method: "POST",
      token: user.access_token,
      body: { user_id: user.id, role: "user", content: message },
    });

    const gemKeys = String(process.env.GEMINI_API_KEYS || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (!gemKeys.length) {
      return json(res, 200, {
        ok: true,
        reply: "Server GEMINI_API_KEYS not configured yet — add it in Vercel Env Vars to enable live tool-calling chat.",
        tool_calls: [],
      });
    }

    const r = await fetch("https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${gemKeys[0]}`,
      },
      body: JSON.stringify({
        model: "gemini-3.5-flash-lite",
        messages: [
          {
            role: "system",
            content:
              "You are AutoShorts Studio v2 Chat Controller. Respond concisely in Hinglish. Use tools whenever the user wants to create a video, set a schedule, switch an agent model/provider, check status, or approve/upload a job.",
          },
          { role: "user", content: message },
        ],
        tools: TOOL_DECLARATIONS,
        tool_choice: "auto",
      }),
    });
    const data = await r.json();
    const choice = data.choices?.[0]?.message || {};
    const called = [];
    for (const tc of choice.tool_calls || []) {
      const fnName = tc.function?.name;
      const fnArgs = JSON.parse(tc.function?.arguments || "{}");
      const result = await executeTool(user, fnName, fnArgs);
      called.push({ name: fnName, args: fnArgs, result });
    }
    const reply = choice.content || (called.length ? `Done! Executed: ${called.map((c) => c.name).join(", ")}` : "Samajh gaya!");
    await sbFetch("chat_messages", {
      method: "POST",
      token: user.access_token,
      body: { user_id: user.id, role: "assistant", content: reply, tool_calls: called },
    });
    return json(res, 200, { ok: true, reply, tool_calls: called });
  } catch (err) {
    return json(res, 500, { ok: false, error: String(err.message || err) });
  }
}
