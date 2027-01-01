import { cors, json, readBody, requireUser, sbFetch } from "./_lib/core.js";

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res);
    return res.status(204).end();
  }
  const user = await requireUser(req);
  if (!user) return json(res, 401, { ok: false, error: "Supabase login required." });

  try {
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
