import { cors, dispatchWorker, json, sbFetch } from "./_lib/core.js";

function istNowParts() {
  const d = new Date(Date.now() + 5.5 * 3600 * 1000);
  return {
    hhmm: `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`,
    dow: d.getUTCDay() === 0 ? 7 : d.getUTCDay(),
    dateKey: d.toISOString().slice(0, 10),
  };
}

function hhmmDiffMinutes(a, b) {
  const [ah, am] = a.split(":").map(Number);
  const [bh, bm] = b.split(":").map(Number);
  return Math.abs((ah * 60 + am) - (bh * 60 + bm));
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    cors(res);
    return res.status(204).end();
  }
  const secret = (process.env.CRON_SECRET || "").trim();
  const auth = req.headers.authorization || "";
  if (secret && auth !== `Bearer ${secret}`) {
    return json(res, 401, { ok: false, error: "Invalid CRON_SECRET." });
  }
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return json(res, 200, { ok: true, skipped: true, reason: "Supabase service env vars not configured yet." });
  }

  try {
    const { hhmm, dow, dateKey } = istNowParts();
    const schedules = await sbFetch("schedules?enabled=eq.true&select=*", { service: true });
    const triggered = [];
    for (const s of schedules || []) {
      const days = Array.isArray(s.days_of_week) ? s.days_of_week : [1, 2, 3, 4, 5, 6, 7];
      if (!days.includes(dow)) continue;
      if (hhmmDiffMinutes(s.time_ist || "08:00", hhmm) > 5) continue;
      if (s.last_run_at && String(s.last_run_at).startsWith(dateKey)) continue;

      const disp = await dispatchWorker({
        lang: s.lang || "auto",
        theme: s.theme || "auto",
        video_mode: s.video_mode || "motion_cards",
        topic_override: "",
        platforms: (s.platforms || ["youtube"]).join(","),
        upload_mode: s.upload_mode || "preview_approve",
        privacy: s.upload_mode === "auto_upload" ? "public" : "unlisted",
        dry_run: s.upload_mode === "preview_approve",
      });
      await sbFetch(`schedules?id=eq.${s.id}`, {
        method: "PATCH",
        service: true,
        body: { last_run_at: new Date().toISOString() },
      });
      triggered.push({ id: s.id, name: s.name, upload_mode: s.upload_mode, dispatched: disp });
    }
    return json(res, 200, { ok: true, ist_now: hhmm, triggered_count: triggered.length, triggered });
  } catch (err) {
    return json(res, 500, { ok: false, error: String(err.message || err) });
  }
}
