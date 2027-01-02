import { cors, dispatchWorker, isSafePublicUrl, json, readBody, requireUser } from "./_lib/core.js";

const ACTIONS_URL = "https://github.com/ik7800239-ui/autoshorts-studio/actions/workflows/daily_pipeline.yml";

const TOOL_DECLARATIONS = [
  {
    type: "function",
    function: {
      name: "create_video_job",
      description: "Trigger the external GitHub Actions 4-agent cloud worker to render a new 9:16 vertical Short/Reel.",
      parameters: {
        type: "object",
        properties: {
          topic: { type: "string", description: "Story topic, idea, or GitHub repo URL" },
          video_mode: { type: "string", enum: ["smart_mix", "stock_broll", "threejs_3d", "ai_video_api", "ai_story_cinema", "motion_cards", "kinetic_typo", "roblox_2d_story", "chat_whatsapp", "claude_skills"] },
          mood: { type: "string", enum: ["cinematic_dark", "horror_dark", "cinematic_gold", "neon_cyber", "warm_story"] },
          music_style: { type: "string", enum: ["lofi_pulse", "cinematic_epic", "horror_drone", "warm_piano", "upbeat_synth", "none"] },
          music_url: { type: "string", description: "Optional copyright-free direct https:// MP3/WAV URL" },
          voice_name: { type: "string", enum: ["", "Puck", "Charon", "Kore", "Fenrir", "Aoede"] },
          design_preset: { type: "string", description: "Optional pre-built design slug (e.g., lowpoly-island, glass-product, hologram-hud, explainer-3d-diorama, explainer-rules-horror-3d, apple-launch-film, launch-video, vox-explainer, kurzgesagt, dan-koe, ps2, minecraft, roblox, sims, title-sequence-3d, sc-space-camera-moves, vip-retention-reel)" },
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
      description: "Create a daily recurring IST schedule in the signed-in user's workspace.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          time_ist: { type: "string", description: "HH:MM in 24h IST" },
          upload_mode: { type: "string", enum: ["preview_approve", "auto_upload", "scheduled_auto"] },
          platforms: { type: "array", items: { type: "string" } },
          lang: { type: "string", enum: ["auto", "hi", "en"] },
        },
        required: ["time_ist"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_channel_rule",
      description: "Save or update a permanent per-platform topic rule (e.g., YouTube=coding, Instagram=horror stories) remembered across chats.",
      parameters: {
        type: "object",
        properties: {
          platform: { type: "string", enum: ["youtube", "instagram", "facebook", "tiktok"] },
          topic_niche: { type: "string", description: "Permanent content topic/niche for this platform" },
          video_mode: { type: "string", enum: ["smart_mix", "stock_broll", "threejs_3d", "ai_video_api", "ai_story_cinema", "motion_cards", "kinetic_typo", "roblox_2d_story", "chat_whatsapp", "claude_skills"] },
          mood: { type: "string", enum: ["cinematic_dark", "horror_dark", "cinematic_gold", "neon_cyber", "warm_story"] },
          music_style: { type: "string", enum: ["lofi_pulse", "cinematic_epic", "horror_drone", "warm_piano", "upbeat_synth", "none"] },
          voice_name: { type: "string", enum: ["", "Puck", "Charon", "Kore", "Fenrir", "Aoede"] },
          design_preset: { type: "string", description: "Optional pre-built design slug across 8 integrated skill repos" },
          lang: { type: "string", enum: ["auto", "hi", "en"] },
          time_ist: { type: "string", description: "HH:MM in 24h IST" },
          upload_mode: { type: "string", enum: ["preview_approve", "auto_upload", "scheduled_auto"] },
          enabled: { type: "boolean" },
        },
        required: ["platform", "topic_niche"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_channel_rule",
      description: "Remove a saved per-platform channel rule.",
      parameters: {
        type: "object",
        properties: {
          platform: { type: "string", enum: ["youtube", "instagram", "facebook", "tiktok"] },
        },
        required: ["platform"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_agent_provider",
      description: "Switch which model ID a specific pipeline agent uses.",
      parameters: {
        type: "object",
        properties: {
          agent_key: { type: "string", enum: ["research", "script_qa", "video_builder", "upload"] },
          model_id: { type: "string" },
        },
        required: ["agent_key", "model_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remix_video_job",
      description: "Take a reference video URL (YouTube Short/Video) or preview video, keep its pacing/hook style, switch to a NEW topic and render in the user's saved style/canvas/voice.",
      parameters: {
        type: "object",
        properties: {
          reference_url: { type: "string", description: "Public YouTube/video URL or reference title" },
          new_topic: { type: "string", description: "The new topic to create the remixed Short about" },
          video_mode: { type: "string", enum: ["smart_mix", "stock_broll", "threejs_3d", "ai_video_api", "ai_story_cinema", "motion_cards", "kinetic_typo", "roblox_2d_story", "chat_whatsapp", "claude_skills"] },
          mood: { type: "string", enum: ["cinematic_dark", "horror_dark", "cinematic_gold", "neon_cyber", "warm_story"] },
          music_style: { type: "string", enum: ["lofi_pulse", "cinematic_epic", "horror_drone", "warm_piano", "upbeat_synth", "none"] },
          voice_name: { type: "string", enum: ["", "Puck", "Charon", "Kore", "Fenrir", "Aoede"] },
          lang: { type: "string", enum: ["hi", "en", "auto"] },
        },
        required: ["new_topic"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "show_latest_video",
      description: "Show the sample/latest rendered video preview card inline in chat.",
      parameters: { type: "object", properties: {} },
    },
  },
];

async function callUpstreamChat(endpoint, apiKey, payload, isAnthropic = false) {
  if (!isAnthropic) {
    return fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(25000),
    });
  }
  const sysMsg = (payload.messages || []).find((m) => m.role === "system")?.content || "";
  const msgs = (payload.messages || [])
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role, content: String(m.content || "") }));
  const anthropicBody = {
    model: payload.model,
    max_tokens: 1500,
    ...(sysMsg ? { system: sysMsg } : {}),
    messages: msgs,
  };
  if (Array.isArray(payload.tools) && payload.tools.length) {
    anthropicBody.tools = payload.tools.map((t) => ({
      name: t.function.name,
      description: t.function.description,
      input_schema: t.function.parameters,
    }));
  }
  const r = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify(anthropicBody),
    signal: AbortSignal.timeout(25000),
  });
  if (!r.ok) return r;
  const aj = await r.json();
  const blocks = Array.isArray(aj?.content) ? aj.content : [];
  const textOut = blocks.filter((b) => b.type === "text").map((b) => b.text).join("\n").trim();
  const toolCalls = blocks
    .filter((b) => b.type === "tool_use")
    .map((b) => ({
      id: b.id,
      type: "function",
      function: { name: b.name, arguments: JSON.stringify(b.input || {}) },
    }));
  const normalized = {
    choices: [{ message: { role: "assistant", content: textOut, tool_calls: toolCalls } }],
  };
  return new Response(JSON.stringify(normalized), { status: 200, headers: { "Content-Type": "application/json" } });
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res);
    return res.status(204).end();
  }
  if (req.method !== "POST") return json(res, 405, { ok: false, error: "POST only" });

  const user = await requireUser(req);
  if (!user) {
    return json(res, 401, { ok: false, error: "AUTH_REQUIRED", reply: "Please sign in with Google or Email first." });
  }

  try {
    const body = await readBody(req);
    const message = String(body.message || "").trim();
    if (!message) return json(res, 400, { ok: false, error: "Empty message." });

    const prov = body.provider || {};
    const apiKey = String(prov.api_key || "").trim();
    const baseUrl = String(prov.base_url || "").trim().replace(/\/$/, "");
    const modelId = String(prov.model_id || "").trim();

    if (!apiKey || !baseUrl || !modelId) {
      return json(res, 400, {
        ok: false,
        error: "API_KEY_REQUIRED",
        reply: "Aapke account mein abhi koi AI API key set nahi hai. Pehle AI Providers mein apni API key add karo.",
      });
    }

    if (!isSafePublicUrl(baseUrl)) {
      return json(res, 400, {
        ok: false,
        error: "INVALID_BASE_URL",
        reply: "Sirf valid public https:// AI provider base URL allow hai.",
      });
    }

    const isAnthropic = baseUrl.includes("api.anthropic.com");
    const endpoint = isAnthropic
      ? (baseUrl.endsWith("/messages") ? baseUrl : `${baseUrl}/messages`)
      : (baseUrl.endsWith("/chat/completions") ? baseUrl : `${baseUrl}/chat/completions`);
    const hist = Array.isArray(body.history)
      ? body.history
          .slice(-8)
          .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string")
          .map((m) => ({ role: m.role, content: m.content.slice(0, 1200) }))
      : [];

    const rulesSummary = Array.isArray(body.channel_rules) && body.channel_rules.length
      ? JSON.stringify(body.channel_rules.slice(0, 8)).slice(0, 900)
      : "none";
    const skillsText = Array.isArray(body.skills) && body.skills.length
      ? body.skills.slice(0, 6).map((s) => `[Skill: ${String(s.name || "custom").slice(0, 40)}] ${String(s.content || "").slice(0, 380)}`).join(" | ")
      : "none";
    const pluginsText = Array.isArray(body.plugins) && body.plugins.length
      ? body.plugins.slice(0, 12).map((p) => String(p).slice(0, 40)).join(", ")
      : "none";
    const mcpText = Array.isArray(body.mcp_servers) && body.mcp_servers.length
      ? body.mcp_servers.slice(0, 8).map((m) => `${String(m.name || "mcp").slice(0, 32)}(${Number(m.tools_count || 0)} tools)`).join(", ")
      : "none";

    const sysPrompt = [
      "You are AutoShorts Studio AI Controller. Reply concisely in Hinglish (Hindi in Roman script mixed with clean English terms).",
      `Signed-in user ID is isolated. Active lang="${String(body.lang || "hi")}", video_mode="${String(body.video_mode || "motion_cards")}", mood="${String(body.mood || "cinematic_dark")}", music_style="${String(body.music_style || "lofi_pulse")}", voice_name="${String(body.voice_name || "")}", design_preset="${String(body.design_preset || "")}".`,
      "IMPORTANT: Default language is Hinglish/Hindi (`lang='hi'`) unless the user explicitly asks for English.",
      "Use remix_video_job whenever the user pastes a reference video URL or asks to change the topic of a preview video while keeping their style/canvas/voice.",
      `Saved per-platform channel_rules: ${rulesSummary}.`,
      `Active uploaded user skills: ${skillsText}.`,
      `Active plugins: ${pluginsText}. Connected Remote MCP servers: ${mcpText}.`,
      "Use set_channel_rule whenever the user tells you what topic/style/music/time to use permanently for YouTube, Instagram, Facebook, or TikTok (even different topics per platform!).",
      "Use create_video_job whenever the user wants to render/generate a video (supports motion_cards, threejs_3d real 3D camera dioramas/HUD/voxel/LIDAR scenes, kinetic_typo typography reels, roblox_2d_story animated blocky 2D stories, ai_story_cinema kahani/stories, chat_whatsapp comedy chats, etc., plus background music_style, design_preset across 8 open-source video repos, and emotional human voices).",
      "Never pretend a cloud video finished rendering immediately — report truthfully whether dispatch succeeded or needs manual GitHub Actions trigger.",
      body.state_summary ? `Workspace summary: ${String(body.state_summary).slice(0, 500)}` : "",
    ].filter(Boolean).join(" ");

    const basePayload = {
      model: modelId,
      messages: [
        { role: "system", content: sysPrompt },
        ...hist,
        { role: "user", content: message.slice(0, 2500) },
      ],
    };

    let upstream = await callUpstreamChat(endpoint, apiKey, {
      ...basePayload,
      tools: TOOL_DECLARATIONS,
      tool_choice: "auto",
    }, isAnthropic);

    // Some OpenAI-compatible models/providers reject `tools` — retry cleanly without tools
    if (!upstream.ok && upstream.status === 400) {
      const errPeek = await upstream.text();
      if (/tool|function/i.test(errPeek)) {
        upstream = await callUpstreamChat(endpoint, apiKey, basePayload, isAnthropic);
      } else {
        return json(res, 502, {
          ok: false,
          error: "UPSTREAM_ERROR",
          status: upstream.status,
          reply: `Provider error (HTTP ${upstream.status}): ${errPeek.slice(0, 220)}`,
        });
      }
    }

    if (!upstream.ok) {
      const errTxt = await upstream.text();
      return json(res, 502, {
        ok: false,
        error: "UPSTREAM_ERROR",
        status: upstream.status,
        reply: `Provider error (HTTP ${upstream.status}): ${errTxt.slice(0, 220)}`,
      });
    }

    const data = await upstream.json();
    const choice = data?.choices?.[0]?.message || {};
    const called = [];
    let dispatchResult = null;

    for (const tc of choice.tool_calls || []) {
      const fnName = tc?.function?.name || "";
      let fnArgs = {};
      try {
        fnArgs = JSON.parse(tc?.function?.arguments || "{}");
      } catch {}

      if (fnName === "create_video_job" || fnName === "remix_video_job") {
        let refNote = "";
        const refUrl = String(fnArgs.reference_url || "").trim();
        if (refUrl && /youtube\.com|youtu\.be/i.test(refUrl)) {
          try {
            const oe = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(refUrl)}&format=json`, { signal: AbortSignal.timeout(5000) });
            if (oe.ok) {
              const oj = await oe.json();
              if (oj?.title) refNote = ` (inspired by structure/pacing of: "${String(oj.title).slice(0, 80)}")`;
            }
          } catch {}
        } else if (refUrl) {
          refNote = ` (inspired by: "${refUrl.slice(0, 80)}")`;
        }
        const topicFinal = fnName === "remix_video_job"
          ? `${String(fnArgs.new_topic || "").slice(0, 200)}${refNote}`.trim()
          : String(fnArgs.topic || "").slice(0, 300);
        const inputs = {
          lang: String(fnArgs.lang || body.lang || "hi"),
          theme: String(fnArgs.theme || "auto"),
          video_mode: String(fnArgs.video_mode || body.video_mode || "motion_cards"),
          mood: String(fnArgs.mood || body.mood || "cinematic_dark"),
          music_style: String(fnArgs.music_style || body.music_style || "lofi_pulse"),
          music_url: String(fnArgs.music_url || "").slice(0, 300),
          voice_name: String(fnArgs.voice_name || body.voice_name || ""),
          design_preset: String(fnArgs.design_preset || body.design_preset || ""),
          topic_override: topicFinal,
          platforms: Array.isArray(fnArgs.platforms) && fnArgs.platforms.length ? fnArgs.platforms.join(",") : "youtube",
          upload_mode: String(fnArgs.upload_mode || body.upload_mode || "preview_approve"),
          privacy: (fnArgs.upload_mode || body.upload_mode) === "auto_upload" ? String(body.privacy || "public") : "unlisted",
          dry_run: (fnArgs.upload_mode || body.upload_mode) === "preview_approve" ? "true" : "false",
          job_uid: String(user.uid || ""),
        };
        dispatchResult = await dispatchWorker(inputs);
        called.push({ name: fnName, args: fnArgs, result: dispatchResult });
      } else if (
        fnName === "set_schedule" ||
        fnName === "set_channel_rule" ||
        fnName === "delete_channel_rule" ||
        fnName === "set_agent_provider" ||
        fnName === "show_latest_video"
      ) {
        called.push({ name: fnName, args: fnArgs, result: { apply_on_client: true } });
      }
    }

    let reply = String(choice.content || "").trim();
    if (!reply && called.length) {
      const jobCall = called.find((c) => c.name === "create_video_job" || c.name === "remix_video_job");
      if (jobCall) {
        if (dispatchResult?.ok) {
          reply = `Cloud render **GitHub Actions** par start ho gaya hai! (${jobCall.args.video_mode || body.video_mode}, mood: ${jobCall.args.mood || body.mood}).`;
        } else {
          reply = `Video job ready hai, par Vercel par \`GITHUB_DISPATCH_TOKEN\` set na hone se auto-trigger skip hua. Niche **Open GitHub Actions** button se 1-click run kar sakte ho.`;
        }
      } else {
        reply = `Done! Executed: ${called.map((c) => c.name).join(", ")}`;
      }
    }
    if (!reply) reply = "Samajh gaya!";

    return json(res, 200, {
      ok: true,
      uid: user.uid,
      model: modelId,
      reply,
      tool_calls: called,
      actions_url: ACTIONS_URL,
    });
  } catch (err) {
    return json(res, 500, { ok: false, error: "SERVER_ERROR", reply: String(err.message || err).slice(0, 220) });
  }
}
