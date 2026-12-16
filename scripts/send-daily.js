/* Runs every hour from GitHub Actions. For each person with reminders on, it sends one
   notification a day, at or after their chosen hour in their own time zone, unless they
   have already read today. Needs the FIREBASE_SERVICE_ACCOUNT secret. */
const admin = require("firebase-admin");
const PLAN = require("../plan-core.js");

const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!raw) { console.error("Missing FIREBASE_SERVICE_ACCOUNT secret."); process.exit(1); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(raw)) });
const db = admin.firestore();
const fcm = admin.messaging();

const repo = process.env.GITHUB_REPOSITORY || "";
const APP_URL = process.env.APP_URL || (repo ? `https://${repo.split("/")[0].toLowerCase()}.github.io/${repo.split("/")[1]}/` : "./");
const DRY = process.env.DRY_RUN === "1";
const BAD = new Set(["messaging/registration-token-not-registered", "messaging/invalid-registration-token", "messaging/invalid-argument"]);

function local(now, tz) {
  let parts;
  try { parts = new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(now); }
  catch (e) { return local(now, "UTC"); }
  const g = t => parts.find(p => p.type === t).value;
  return { ymd: g("year") + g("month") + g("day"), hour: +g("hour") };
}

(async () => {
  const now = new Date();
  const snap = await db.collection("users").where("notify", "==", true).get();
  let sent = 0, skipped = 0, failed = 0;
  for (const doc of snap.docs) {
    const u = doc.data();
    const tokens = (u.tokens || []).filter(Boolean);
    const A = PLAN.decode(u.plan);
    if (!tokens.length || !A) { skipped++; continue; }
    const t = local(now, u.tz || "UTC");
    const hour = Number.isInteger(u.hour) ? u.hour : 7;
    if (t.hour < hour || u.lastSent === t.ymd || u.lastRead === t.ymd) { skipped++; continue; }

    const P = PLAN.build(A), done = u.done || {};
    const i = P.days.findIndex(d => !done[d.n]);
    const name = (u.name || "").split(" ")[0];
    let title, body, finished = false;
    if (i === -1) { finished = true; title = "You finished your plan 🌊"; body = "Open the app to start your next one."; }
    else {
      const d = P.days[i];
      title = d.rest ? `${name ? name + ", it’s" : "It’s"} catch-up day` : `${name ? name + ", day" : "Day"} ${d.n} is ready`;
      body = d.rest ? `Catch up on a missed day, or read ${d.anchor[2]}.` : `${d.label}. ${P.minutes} with God today. Tap to start.`;
    }
    if (DRY) { sent++; continue; }   // no names or plans here: logs of a public repository are public
    try {
      const res = await fcm.sendEachForMulticast({
        tokens,
        data: { title, body, url: APP_URL },
        webpush: { headers: { Urgency: "high", TTL: "43200" }, fcmOptions: { link: APP_URL } }
      });
      const bad = res.responses.map((r, k) => (!r.success && r.error && BAD.has(r.error.code)) ? tokens[k] : null).filter(Boolean);
      const update = { lastSent: t.ymd };
      if (bad.length) update.tokens = admin.firestore.FieldValue.arrayRemove(...bad);
      if (finished) update.notify = false;
      await doc.ref.update(update);
      if (res.successCount) sent++; else failed++;
    } catch (e) { failed++; console.error("Send failed:", e.code || "unknown error"); }
  }
  console.log(`Checked ${snap.size} people with reminders on: ${sent} ${DRY ? "would be sent (dry run)" : "sent"}, ${skipped} not due, ${failed} failed.`);
})().catch(e => { console.error(e); process.exit(1); });
