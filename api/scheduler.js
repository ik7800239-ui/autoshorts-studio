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

  const { hhmm, dow, dateKey } = istNowParts();
  const triggered = [];
  const sources = [];

  try {
    // 1. Supabase schedules (when configured)
    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      sources.push("supabase");
      const schedules = await sbFetch("schedules?enabled=eq.true&select=*", { service: true });
      for (const s of schedules || []) {
        const days = Array.isArray(s.days_of_week) ? s.days_of_week : [1, 2, 3, 4, 5, 6, 7];
        if (!days.includes(dow)) continue;
        if (hhmmDiffMinutes(s.time_ist || "08:00", hhmm) > 5) continue;
        if (s.last_run_at && String(s.last_run_at).startsWith(dateKey)) continue;

        const disp = await dispatchWorker({
          lang: s.lang || "auto",
          theme: s.theme || "auto",
          video_mode: s.video_mode || "motion_cards",
          design_preset: s.design_preset || "",
          topic_override: "",
          platforms: (s.platforms || ["youtube"]).join(","),
          upload_mode: s.upload_mode || "preview_approve",
          privacy: s.upload_mode === "auto_upload" ? "public" : "unlisted",
          dry_run: s.upload_mode === "preview_approve" ? "true" : "false",
        });
        await sbFetch(`schedules?id=eq.${s.id}`, {
          method: "PATCH",
          service: true,
          body: { last_run_at: new Date().toISOString() },
        });
        triggered.push({ source: "supabase", id: s.id, name: s.name, upload_mode: s.upload_mode, dispatched: disp });
      }
    }

    // 2. Firebase RTDB schedules & per-platform channel_rules (jarvis-8381b)
    const fbBase = (process.env.FIREBASE_DB_URL || "https://jarvis-8381b-default-rtdb.firebaseio.com").replace(/\/$/, "");
    const fbSecret = (process.env.FIREBASE_DB_SECRET || "").trim();
    const authQ = fbSecret ? `?auth=${encodeURIComponent(fbSecret)}` : "";
    let fbNote = "";
    try {
      const fr = await fetch(`${fbBase}/autoshorts_users.json${authQ}`, { signal: AbortSignal.timeout(8000) });
      if (fr.ok) {
        sources.push("firebase_rtdb");
        const usersMap = await fr.json();
        if (usersMap && typeof usersMap === "object") {
          for (const [uid, udata] of Object.entries(usersMap)) {
            const st = udata?.state;
            if (!st || typeof st !== "object") continue;

            const scheds = Array.isArray(st.schedules) ? st.schedules : [];
            for (let idx = 0; idx < scheds.length; idx += 1) {
              const s = scheds[idx];
              if (!s || s.enabled === false) continue;
              const days = Array.isArray(s.days_of_week) ? s.days_of_week : [1, 2, 3, 4, 5, 6, 7];
              if (!days.includes(dow)) continue;
              if (hhmmDiffMinutes(s.time_ist || "08:00", hhmm) > 5) continue;
              if (s.last_run_at && String(s.last_run_at).startsWith(dateKey)) continue;

              const disp = await dispatchWorker({
                lang: s.lang || "hi",
                theme: s.theme || "auto",
                video_mode: s.video_mode || "motion_cards",
                mood: s.mood || "cinematic_dark",
                music_style: s.music_style || "lofi_pulse",
                design_preset: s.design_preset || "",
                topic_override: s.topic_niche || "",
                platforms: Array.isArray(s.platforms) && s.platforms.length ? s.platforms.join(",") : "youtube",
                upload_mode: s.upload_mode || "preview_approve",
                privacy: s.upload_mode === "auto_upload" ? "public" : "unlisted",
                dry_run: s.upload_mode === "preview_approve" ? "true" : "false",
                job_uid: String(uid || ""),
              });
              fetch(`${fbBase}/autoshorts_users/${encodeURIComponent(uid)}/state/schedules/${idx}.json${authQ}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ last_run_at: new Date().toISOString() }),
                signal: AbortSignal.timeout(5000),
              }).catch(() => {});
              triggered.push({ source: "firebase_schedule", uid, id: s.id || idx, name: s.name, upload_mode: s.upload_mode, dispatched: disp });
            }

            const rules = Array.isArray(st.channel_rules) ? st.channel_rules : [];
            for (let idx = 0; idx < rules.length; idx += 1) {
              const r = rules[idx];
              if (!r || r.enabled === false || !r.platform) continue;
              if (hhmmDiffMinutes(r.time_ist || "08:00", hhmm) > 5) continue;
              if (r.last_run_at && String(r.last_run_at).startsWith(dateKey)) continue;

              const disp = await dispatchWorker({
                lang: r.lang || "hi",
                theme: r.theme || "auto",
                video_mode: r.video_mode || "motion_cards",
                mood: r.mood || "cinematic_dark",
                music_style: r.music_style || "lofi_pulse",
                voice_name: r.voice_name || "",
                design_preset: r.design_preset || "",
                topic_override: String(r.topic_niche || "").slice(0, 300),
                platforms: String(r.platform),
                upload_mode: r.upload_mode || "preview_approve",
                privacy: r.upload_mode === "auto_upload" ? "public" : "unlisted",
                dry_run: r.upload_mode === "preview_approve" ? "true" : "false",
                job_uid: String(uid || ""),
              });
              fetch(`${fbBase}/autoshorts_users/${encodeURIComponent(uid)}/state/channel_rules/${idx}.json${authQ}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ last_run_at: new Date().toISOString() }),
                signal: AbortSignal.timeout(5000),
              }).catch(() => {});
              triggered.push({ source: "firebase_rule", uid, platform: r.platform, upload_mode: r.upload_mode, dispatched: disp });
            }
          }
        }
      } else {
        fbNote = `Firebase RTDB returned HTTP ${fr.status}${fbSecret ? "" : " (set FIREBASE_DB_SECRET if RTDB rules require auth)"}`;
      }
    } catch (e) {
      fbNote = String(e.message || e);
    }

    return json(res, 200, {
      ok: true,
      ist_now: hhmm,
      sources,
      triggered_count: triggered.length,
      triggered,
      ...(fbNote ? { firebase_note: fbNote } : {}),
    });
  } catch (err) {
    return json(res, 500, { ok: false, error: String(err.message || err) });
  }
}
