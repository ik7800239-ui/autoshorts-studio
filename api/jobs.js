import { cors, dispatchWorker, json, readBody, requireUser, sbFetch, supabaseReady } from "./_lib/core.js";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res);
    return res.status(204).end();
  }
  const user = await requireUser(req);
  if (!user) return json(res, 401, { ok: false, error: "Firebase Sign-In required." });

  try {
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    if (req.method === "GET" && url.searchParams.get("action") === "runs") {
      const pat = (process.env.GITHUB_DISPATCH_TOKEN || "").trim();
      const repo = (process.env.GITHUB_REPO || "ik7800239-ui/autoshorts-studio").trim();
      if (!pat) {
        return json(res, 200, { ok: false, skipped: true, reason: "GITHUB_DISPATCH_TOKEN not set", runs: [] });
      }
      const ghHeaders = {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${pat}`,
        "X-GitHub-Api-Version": "2022-11-28",
      };
      const rr = await fetch(`https://api.github.com/repos/${repo}/actions/runs?per_page=5`, {
        headers: ghHeaders,
        signal: AbortSignal.timeout(10000),
      });
      if (!rr.ok) {
        return json(res, 502, { ok: false, error: `GitHub API HTTP ${rr.status}`, runs: [] });
      }
      const rj = await rr.json();
      const rawRuns = (rj.workflow_runs || []).filter((w) => !String(w.name || "").toLowerCase().includes("pages"));
      const runs = [];
      for (let i = 0; i < Math.min(4, rawRuns.length); i++) {
        const w = rawRuns[i];
        let steps = [];
        let progressPct = w.status === "completed" ? 100 : w.status === "queued" ? 10 : 35;
        let currentStep = w.status === "queued" ? "Queued on GitHub Actions..." : (w.conclusion || w.status);
        if (i === 0) {
          try {
            const jr = await fetch(`https://api.github.com/repos/${repo}/actions/runs/${w.id}/jobs`, {
              headers: ghHeaders,
              signal: AbortSignal.timeout(8000),
            });
            if (jr.ok) {
              const jj = await jr.json();
              const job = jj?.jobs?.[0];
              if (job?.steps?.length) {
                steps = job.steps.map((s) => ({ name: s.name, status: s.status, conclusion: s.conclusion }));
                const done = steps.filter((s) => s.status === "completed").length;
                const active = steps.find((s) => s.status === "in_progress");
                progressPct = w.status === "completed" ? 100 : Math.min(95, Math.max(12, Math.round((done / steps.length) * 100)));
                currentStep = active ? active.name : (w.status === "completed" ? (w.conclusion === "success" ? "Video ready!" : `Finished (${w.conclusion})`) : currentStep);
              }
            }
          } catch {}
        }
        runs.push({
          id: w.id,
          name: w.name,
          status: w.status,
          conclusion: w.conclusion,
          created_at: w.created_at,
          updated_at: w.updated_at,
          html_url: w.html_url,
          progress_pct: progressPct,
          current_step: currentStep,
          steps,
        });
      }
      return json(res, 200, { ok: true, runs });
    }

    if (req.method === "POST") {
      const body = await readBody(req);
      if (body.action === "dispatch") {
        const inp = body.inputs || {};
        const dispatched = await dispatchWorker({
          lang: String(inp.lang || "auto"),
          theme: String(inp.theme || "auto"),
          video_mode: String(inp.video_mode || "motion_cards"),
          mood: String(inp.mood || "cinematic_dark"),
          music_style: String(inp.music_style || "lofi_pulse"),
          music_url: String(inp.music_url || "").slice(0, 300),
          voice_name: String(inp.voice_name || ""),
          design_preset: String(inp.design_preset || ""),
          topic_override: String(inp.topic_override || ""),
          platforms: String(inp.platforms || "youtube"),
          upload_mode: String(inp.upload_mode || "preview_approve"),
          privacy: inp.upload_mode === "auto_upload" ? "public" : "unlisted",
          dry_run: inp.upload_mode === "preview_approve" ? "true" : "false",
          job_uid: String(user.uid || ""),
        });
        return json(res, 200, {
          ok: Boolean(dispatched.ok),
          dispatched,
          actions_url: "https://github.com/ik7800239-ui/autoshorts-studio/actions/workflows/daily_pipeline.yml",
        });
      }
      return json(res, 400, { ok: false, error: "Unsupported POST action." });
    }

    if (!supabaseReady()) {
      return json(res, 200, {
        ok: true,
        mode: "firebase_byok",
        uid: user.uid,
        actions_url: "https://github.com/ik7800239-ui/autoshorts-studio/actions",
        jobs: [],
        agents: [],
        schedules: [],
      });
    }

    if (req.method === "GET") {
      const [jobs, agents, schedules] = await Promise.all([
        sbFetch(`jobs?user_id=eq.${user.id}&order=created_at.desc&limit=25`, { token: user.access_token }),
        sbFetch(`agents?user_id=eq.${user.id}&order=agent_key.asc`, { token: user.access_token }),
        sbFetch(`schedules?user_id=eq.${user.id}&order=created_at.desc&limit=20`, { token: user.access_token }),
      ]);
      return json(res, 200, { ok: true, jobs: jobs || [], agents: agents || [], schedules: schedules || [] });
    }

    if (req.method === "PATCH") {
      const body = await readBody(req);
      if (body.kind === "schedule" && body.id) {
        const updated = await sbFetch(`schedules?id=eq.${encodeURIComponent(body.id)}&user_id=eq.${user.id}`, {
          method: "PATCH",
          token: user.access_token,
          prefer: "return=representation",
          body: {
            enabled: body.enabled,
            upload_mode: body.upload_mode,
            time_ist: body.time_ist,
            platforms: body.platforms,
          },
        });
        return json(res, 200, { ok: true, schedule: updated?.[0] });
      }
      if (body.kind === "job_approve" && body.id) {
        const updated = await sbFetch(`jobs?id=eq.${encodeURIComponent(body.id)}&user_id=eq.${user.id}`, {
          method: "PATCH",
          token: user.access_token,
          prefer: "return=representation",
          body: { status: "uploading", updated_at: new Date().toISOString() },
        });
        return json(res, 200, { ok: true, job: updated?.[0] });
      }
      return json(res, 400, { ok: false, error: "Invalid PATCH payload." });
    }

    return json(res, 405, { ok: false, error: "Method not allowed" });
  } catch (err) {
    return json(res, 500, { ok: false, error: String(err.message || err) });
  }
}
