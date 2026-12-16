/* Into the Deep: personal reading plan app.
   With Firebase settings in firebase-config.js it keeps each person's plan in Firestore
   (anonymous account, optionally linked to Google) and can receive daily push reminders.
   Without them it runs on this device only. */
const SDK = "https://www.gstatic.com/firebasejs/10.14.1/";
const CFG = self.FIREBASE_CONFIG || {};
const ON = !!CFG.apiKey;
const GOOGLE = ON && self.GOOGLE_SIGN_IN === true;   // switched on in firebase-config.js
const O = PLAN.OPTS;
const $ = s => document.querySelector(s);
const app = $("#app");
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const todayStr = () => PLAN.ymd(new Date());
const TZ = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch (e) { return "UTC"; } })();
const ua = navigator.userAgent;
const isIOS = !/Android/.test(ua) && (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
const isMobile = isIOS || /Android/.test(ua);
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

/* ---------- device-only settings ---------- */
const LS = "itd-app-v1";
let local = {};
try { local = JSON.parse(localStorage.getItem(LS) || "{}") || {}; } catch (e) {}
const saveLocal = () => { try { localStorage.setItem(LS, JSON.stringify(local)); } catch (e) {} };

/* ---------- ui helpers ---------- */
function toast(t) { const el = $("#toast"); el.textContent = t; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 2600); }
function ask(msg, yes = "Yes", no = "Cancel") {
  return new Promise(res => {
    const d = document.createElement("div"); d.className = "dlg";
    d.innerHTML = `<div role="dialog" aria-modal="true"><p></p><div class="row2"><button class="ghost" data-a="0" type="button"></button><button class="btn" data-a="1" type="button"></button></div></div>`;
    d.querySelector("p").textContent = msg; d.querySelector('[data-a="0"]').textContent = no; d.querySelector('[data-a="1"]').textContent = yes;
    d.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b || e.target === d) { d.remove(); res(!!(b && b.dataset.a === "1")); } });
    document.body.appendChild(d); d.querySelector('[data-a="1"]').focus();
  });
}

/* ---------- data: Firebase or this device ---------- */
let F = null;   // firebase handles
let U = null;   // this person's data
async function initFirebase() {
  const [a, au, fs] = await Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js"), import(SDK + "firebase-firestore.js")]);
  const fbApp = a.initializeApp(CFG);
  const auth = au.getAuth(fbApp);
  let db; try { db = fs.initializeFirestore(fbApp, { localCache: fs.persistentLocalCache() }); } catch (e) { db = fs.getFirestore(fbApp); }
  F = { app: fbApp, auth, db, au, fs };
  await new Promise(r => { const off = au.onAuthStateChanged(auth, () => { off(); r(); }); });
}
const me = () => F && F.auth.currentUser;
const ref = () => F.fs.doc(F.db, "users", me().uid);
async function loadUser() {
  if (!ON) { U = local.user || null; return; }
  if (!me()) { U = null; return; }
  const s = await F.fs.getDoc(ref());
  U = s.exists() ? { ...s.data() } : null;
  if (U) { U.done = { ...(U.done || {}) }; U.tokens = [...(U.tokens || [])]; }
}
async function save(patch) {
  U = { ...(U || {}), ...patch };
  if (!ON) { local.user = U; saveLocal(); return; }
  const keys = Object.keys(patch);
  await F.fs.setDoc(ref(), { ...patch, updated: F.fs.serverTimestamp() }, { mergeFields: [...keys, "updated"] });
}
async function setDone(n, on) {
  if (on) U.done[n] = true; else delete U.done[n];
  if (on) U.lastRead = todayStr();
  if (!ON) { local.user = U; saveLocal(); return; }
  const fs = F.fs;
  if (on) await fs.updateDoc(ref(), "done." + n, true, "lastRead", U.lastRead, "updated", fs.serverTimestamp());
  else await fs.updateDoc(ref(), "done." + n, fs.deleteField(), "updated", fs.serverTimestamp());
}

/* ---------- Google sign-in ---------- */
function authMsg(e) {
  const c = (e && e.code) || "";
  if (c.includes("popup-blocked")) return "Your browser blocked the Google window. Allow pop-ups and try again.";
  if (c.includes("network")) return "No internet connection. Try again when you’re online.";
  if (c.includes("unauthorized-domain")) return "This web address isn’t allowed in Firebase yet. Ask your leader.";
  if (c.includes("operation-not-allowed")) return "Google sign-in isn’t switched on in Firebase yet. Ask your leader.";
  return "Google sign-in didn’t work. Try again.";
}
async function google() {
  const { au } = F, p = new au.GoogleAuthProvider();
  try {
    if (me() && me().isAnonymous) await au.linkWithPopup(me(), p);
    else await au.signInWithPopup(F.auth, p);
  } catch (e) {
    if (e.code === "auth/credential-already-in-use" || e.code === "auth/email-already-in-use") {
      const cred = au.GoogleAuthProvider.credentialFromError(e);
      if (!cred || !(await ask("This Google account already has a plan. Switch to that plan? The one on this phone will be replaced.", "Switch"))) return false;
      try { await au.signInWithCredential(F.auth, cred); } catch (e2) { toast(authMsg(e2)); return false; }
    } else if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") return false;
    else { toast(authMsg(e)); return false; }
  }
  await loadUser();
  return true;
}

/* ---------- notifications ---------- */
let swReg = null, M = null;
const pushReady = () => ON && !!self.VAPID_KEY && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
async function messaging() {
  if (M) return M;
  const m = await import(SDK + "firebase-messaging.js");
  if (!(await m.isSupported())) return null;
  M = { m, inst: m.getMessaging(F.app) };
  m.onMessage(M.inst, p => toast((p.data && p.data.title) || "Your reading for today is ready"));
  return M;
}
async function enableReminders(hour) {
  if (!pushReady()) return toast("Reminders aren’t available here.");
  const perm = await Notification.requestPermission();
  if (perm !== "granted") { toast("Notifications are blocked. Turn them on in your phone’s settings."); return; }
  try {
    const mm = await messaging(); if (!mm) throw new Error("unsupported");
    swReg = swReg || await navigator.serviceWorker.ready;
    const token = await mm.m.getToken(mm.inst, { vapidKey: self.VAPID_KEY, serviceWorkerRegistration: swReg });
    const tokens = [...new Set([...(U.tokens || []).filter(t => t !== token), token])].slice(-5);
    local.token = token; saveLocal();
    await save({ notify: true, hour, tz: TZ, tokens });
    toast("Reminders on. See you tomorrow at " + hourLabel(hour) + ".");
  } catch (e) { console.error(e); toast("Couldn’t turn on reminders. Try again."); }
}
async function refreshToken() {
  if (!pushReady() || !U || !U.notify || Notification.permission !== "granted") return;
  try {
    const mm = await messaging(); if (!mm) return;
    swReg = swReg || await navigator.serviceWorker.ready;
    const token = await mm.m.getToken(mm.inst, { vapidKey: self.VAPID_KEY, serviceWorkerRegistration: swReg });
    if (!(U.tokens || []).includes(token)) await save({ tokens: [...(U.tokens || []), token].slice(-5), tz: TZ });
    local.token = token; saveLocal();
  } catch (e) { console.warn(e); }
}
const hourLabel = h => (h % 12 || 12) + ":00 " + (h < 12 ? "am" : "pm");

/* ---------- install ---------- */
let installEvt = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); installEvt = e; if (view === "install") render(); });
addEventListener("appinstalled", () => { installEvt = null; local.installed = 1; saveLocal(); if (view === "install") render(); });

/* ---------- routing ---------- */
let view = "";
function route() {
  if (!U || !U.name) return isIOS && !standalone() && !local.safari ? "iosfirst" : "welcome";
  if (isMobile && !standalone() && !local.skipInstall) return "install";
  if (!U.plan) return "quiz";
  return "plan";
}
function render(v) {
  view = v || route();
  $("#menu").classList.toggle("hide", view !== "plan");
  ({ iosfirst, welcome, install, quiz: renderQ, plan: renderPlan })[view]();
}

/* ---------- views ---------- */
const shareIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="#7fe3cf" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Share"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>`;
const plusIcon = `<svg viewBox="0 0 24 24" fill="none" stroke="#7fe3cf" stroke-width="2" stroke-linecap="round" aria-label="Add"><rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8M8 12h8"/></svg>`;
const iosSteps = `<ol class="steps">
  <li><b>1</b><span>Tap ${shareIcon} <strong>Share</strong> at the bottom of Safari (top right on iPad).</span></li>
  <li><b>2</b><span>Scroll down and tap ${plusIcon} <strong>Add to Home Screen</strong>, then <strong>Add</strong>.</span></li>
  <li><b>3</b><span>Close Safari and open <strong>Into the Deep</strong> from your home screen.</span></li></ol>`;

function iosfirst() {
  app.innerHTML = `<section class="narrow"><h1>First, add the app to your home screen</h1>
    <p class="lede">On iPhone, the app can only send your daily reminder once it’s on your home screen. It takes 20 seconds.</p>
    <div class="appcard"><img src="icons/apple-touch-icon.png" alt=""><div><strong>Into the Deep</strong><span>Your daily reading plan</span></div></div>
    ${iosSteps}
    <p class="hint">Rather not? <button class="ghost" id="safari" type="button">Continue in Safari without reminders</button></p></section>`;
  $("#safari").onclick = () => { local.safari = 1; saveLocal(); render(); };
}

function welcome() {
  const signedIn = ON && me() && !me().isAnonymous;
  app.innerHTML = `<section class="narrow">${signedIn ? `<h1>You’re signed in. Add your name.</h1>
    <p class="note ok"><strong>✓ Signed in with Google${me().email ? " as " + esc(me().email) : ""}.</strong> Your progress will be saved to this account, so you can open your plan on any device.</p>`
    : `<h1>Welcome. Let’s set up your plan.</h1>
    <p class="lede">Tell us your name, then answer a few questions to get a reading plan made for you.</p>
    ${GOOGLE ? `<p class="note"><strong>Please note:</strong> if you don’t sign in with Google, your progress will only be saved on this device.</p>` : ""}`}
    <form id="wf" novalidate>
      <label class="f" for="nm">Your name</label>
      <input class="txt" id="nm" maxlength="40" autocomplete="given-name" required value="${esc(local.draftName || (me() && me().displayName) || "")}">
      <label class="f" for="ph">Phone number <small>(optional)</small></label>
      <input class="txt" id="ph" type="tel" maxlength="20" autocomplete="tel" inputmode="tel">
      <p class="hint">${ON ? "Only you and the person who runs this app can see these." : "Saved only on this device."}</p>
      <button class="btn wide" style="margin-top:20px" type="submit" id="cont">Continue</button>
    </form>
    ${signedIn ? `<p class="hint">Not your account? <button class="ghost" id="notme" type="button">Sign out</button></p>` : GOOGLE ? `<div class="or">or</div>
      <button class="btn white wide" id="gg" type="button"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>Sign in with Google</button>
      <p class="hint">Sign in with Google to open your plan on any device, or to get back a plan you already made.</p>` : ""}
  </section>`;
  $("#nm").addEventListener("input", e => { local.draftName = e.target.value; saveLocal(); });
  $("#wf").onsubmit = async e => {
    e.preventDefault();
    const name = $("#nm").value.trim(), phone = $("#ph").value.trim().replace(/[^\d+()\- ]/g, "").slice(0, 20);
    if (!name) { $("#nm").focus(); toast("Add your name to continue"); return; }
    $("#cont").disabled = true;
    try {
      if (ON && !me()) await F.au.signInAnonymously(F.auth);
      const p = { name, tz: TZ };
      if (phone) p.phone = phone;
      if (!U) { p.created = ON ? F.fs.serverTimestamp() : Date.now(); p.done = {}; p.notify = false; }
      await save(p);
      delete local.draftName; saveLocal();
      render();
    } catch (err) { console.error(err); toast(ON && String(err.code).includes("admin-restricted") ? "Accounts aren’t switched on in Firebase yet. Ask your leader." : "Couldn’t save. Check your connection and try again."); $("#cont").disabled = false; }
  };
  const g = $("#gg");
  if (g) g.onclick = async () => {
    g.disabled = true;
    if (await google()) { if (U && U.name) { toast("Welcome back, " + U.name); render(); return; } render("welcome"); scrollTo(0, 0); $("#nm").focus(); return; }
    g.disabled = false;
  };
  const n = $("#notme");
  if (n) n.onclick = async () => { n.disabled = true; await F.au.signOut(F.auth); U = null; delete local.draftName; saveLocal(); render(); };
}

function install() {
  let body;
  if (installEvt) body = `<button class="btn wide" id="inst" type="button">Download the app</button><p class="hint">It adds an Into the Deep icon to your home screen, like any other app.</p>`;
  else if (local.installed) body = `<p class="lede">Installed! Open <strong>Into the Deep</strong> from your home screen.</p>`;
  else if (isIOS) body = iosSteps;
  else body = `<p class="lede">Open your browser menu (⋮) and tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.</p>`;
  app.innerHTML = `<section class="narrow"><h1>Hi ${esc(U.name)}! Now get the app.</h1>
    <p class="lede">With the app on your home screen, your plan is one tap away and you can get a reminder each day.</p>
    <div class="appcard"><img src="icons/icon-192.png" alt=""><div><strong>Into the Deep</strong><span>Your daily reading plan</span></div></div>
    ${body}
    <button class="ghost" id="skip" type="button" style="margin-top:18px">${local.installed ? "Continue here" : "Skip for now"}</button></section>`;
  const i = $("#inst");
  if (i) i.onclick = async () => { installEvt.prompt(); const r = await installEvt.userChoice; installEvt = null; if (r.outcome === "accepted") { local.installed = 1; saveLocal(); } render(); };
  $("#skip").onclick = () => { local.skipInstall = 1; saveLocal(); render(); };
}

/* quiz */
const Q = [
  {k:"e", st:"About you", t:"Where are you with the Bible right now?", o:O.exp.map(x=>[x])},
  {k:"r", st:"About you", t:"Which parts have you already read all the way through?", sub:"Choose any, or skip.", many:true, opt:true, o:O.read.map(x=>[x[1]])},
  {k:"t", st:"Your time", t:"How much time can you give each day?", sub:"Plus about 3 minutes for the COMA questions.", o:O.time},
  {k:"l", st:"Your time", t:"How long do you want the plan to run?", o:O.len.map(x=>[x[0]])},
  {k:"w", st:"Your time", t:"When will you usually read?", sub:"Your reminder comes at this time. You can change it later.", o:O.when.map(x=>[x[0], x[0] === "It changes" ? "We’ll remind you at 7am" : hourLabel(x[1])])},
  {k:"f", st:"Your focus", t:"What do you want to focus on?", o:O.focus},
  {k:"g", st:"Your focus", t:"What do you hope reading will do for you?", sub:"Choose up to 2.", many:true, max:2, o:O.goals.map(x=>[x[1]])},
  {k:"s", st:"Your focus", t:"What season of life are you in right now?", sub:"Choose any. Each week’s catch-up day speaks to it.", many:true, opt:true, o:O.season.map(x=>[x[1]])},
  {k:"tr", st:"Your focus", t:"Which Bible translation do you prefer?", o:O.trans.map(x=>[x[2]])},
  {k:"c", st:"Your focus", t:"Which commentary do you want with each chapter?", o:O.comm.map(x=>[x])}
];
const STAGES = ["About you","Your time","Your focus"];
let A = {}, qi = 0;
const answered = q => q.many ? (q.opt || (A[q.k] || 0) > 0) : A[q.k] !== undefined;
function renderQ() {
  const q = Q[qi];
  app.innerHTML = `<section class="qz"><div class="prog">${Q.map((_, i) => `<i class="${i <= qi ? "on" : ""}"></i>`).join("")}</div>
    <p class="stage">Step ${STAGES.indexOf(q.st) + 1} of 3 · ${q.st}</p><h2>${esc(q.t)}</h2>${q.sub ? `<p class="sub">${esc(q.sub)}</p>` : ""}
    <div class="opts">${q.o.map((o, i) => { const on = q.many ? !!((A[q.k] || 0) & (1 << i)) : A[q.k] === i;
      return `<button type="button" class="opt" data-i="${i}" aria-pressed="${on}"><span>${esc(o[0])}</span>${o[1] ? `<small>${esc(o[1])}</small>` : ""}</button>`; }).join("")}</div>
    <div class="nav"><button type="button" class="ghost" id="back">${qi === 0 && U.plan ? "Cancel" : "Back"}</button>
    <button type="button" class="btn" id="next" ${answered(q) ? "" : "disabled"}>${qi === Q.length - 1 ? "Build my plan" : q.opt && !(A[q.k] || 0) ? "Skip" : "Next"}</button></div></section>`;
}
app.addEventListener("click", async e => {
  if (view !== "quiz") return;
  const q = Q[qi], o = e.target.closest(".opt");
  if (o) {
    const i = +o.dataset.i;
    if (!q.many) { A[q.k] = i; renderQ(); setTimeout(() => { if (Q[qi] === q) next(); }, 220); return; }
    let v = A[q.k] || 0; const bit = 1 << i;
    if (v & bit) v &= ~bit; else { if (q.max && PLAN.bits(v, q.o).length >= q.max) return toast("Choose up to " + q.max); v |= bit; }
    A[q.k] = v; renderQ(); return;
  }
  if (e.target.closest("#next")) next();
  if (e.target.closest("#back")) { if (qi > 0) { qi--; renderQ(); } else if (U.plan) render("plan"); }
});
async function next() {
  if (!answered(Q[qi])) return;
  if (qi < Q.length - 1) { qi++; renderQ(); return; }
  const code = PLAN.encode({ e:A.e, r:A.r || 0, t:A.t, l:A.l, w:A.w, f:A.f, g:A.g || 0, s:A.s || 0, tr:A.tr, c:A.c, d:todayStr() });
  try { await save({ plan: code, done: {}, hour: O.when[A.w][1], tz: TZ }); sel = null; render("plan"); }
  catch (err) { console.error(err); toast("Couldn’t save your plan. Check your connection and try again."); }
}
function startQuiz() { A = {}; qi = 0; render("quiz"); }

/* plan */
let P = null, pcode = null, sel = null;
function nextUnread() { const i = P.days.findIndex(d => !U.done[d.n]); return i; }
function renderPlan() {
  if (pcode !== U.plan) { P = PLAN.build(PLAN.decode(U.plan)); P.ans = PLAN.decode(U.plan); pcode = U.plan; sel = null; }
  const ans = P.ans, tr = P.trans, total = P.days.length, done = U.done || {};
  const nu = nextUnread(), finished = nu === -1;
  const sched = Math.max(0, Math.min(total - 1, PLAN.dayIndex(ans.d, todayStr())));
  if (sel === null) sel = finished ? total - 1 : nu;
  const d = P.days[sel], nDone = P.days.filter(x => done[x.n]).length;
  const behind = finished ? 0 : sched - nu;
  const depth = Math.round(100 * (sel + 1) / total);
  const chs = d.rest ? [[d.anchor[0], d.anchor[1]]] : d.ch;
  const label = sel === nu ? "Up next" : done[d.n] ? "Done" : sel < nu ? "Missed" : "Coming up";
  const pace = finished ? `<div class="pace"><strong>You finished the whole plan. Well done!</strong><button class="btn sea" id="newplan" type="button">Make a new plan</button></div>`
    : behind > 0 ? `<div class="pace behind"><span><strong>${behind} day${behind > 1 ? "s" : ""} behind.</strong> No stress: your plan waits for you.</span><button class="ghost" id="reset" type="button">Restart my dates from today</button></div>`
    : `<div class="pace"><span><strong>${behind < 0 ? -behind + " day" + (behind < -1 ? "s" : "") + " ahead." : "Right on track."}</strong> ${behind < 0 ? "Great going." : "Keep going."}</span></div>`;
  const pushNote = !ON ? "Reminders work once the app is connected to Firebase."
    : !standalone() && isIOS ? "On iPhone, add the app to your home screen first, then turn reminders on from there."
    : !pushReady() ? "This browser can’t show reminders. Try Chrome on Android, or the home-screen app on iPhone."
    : "";
  const hours = Array.from({ length: 18 }, (_, i) => i + 5).map(h => `<option value="${h}" ${h === (U.hour ?? 7) ? "selected" : ""}>${hourLabel(h)}</option>`).join("");
  const remind = `<div class="panel ${U.notify ? "" : "hot"}" id="remind"><h3>Daily reminder</h3>
    ${pushNote ? `<p>${pushNote}</p>` : U.notify
      ? `<p>On. You’ll get a notification at ${hourLabel(U.hour ?? 7)} on days you haven’t read yet.</p><div class="row2"><select class="sel" id="hr" aria-label="Reminder time">${hours}</select><button class="ghost" id="off" type="button">Turn off</button></div>`
      : `<p>Get a notification with your reading each day.</p><div class="row2"><select class="sel" id="hr" aria-label="Reminder time">${hours}</select><button class="btn sea" id="on" type="button">Turn on reminders</button></div>`}</div>`;
  const acct = !ON ? `<p>Your plan is saved on this device only.</p>`
    : me() && !me().isAnonymous ? `<p>Signed in with Google${me().email ? " as " + esc(me().email) : ""}. Your plan is on every device you sign in on.</p><button class="ghost" id="out" type="button">Sign out</button>`
    : !GOOGLE ? `<p>Your plan opens on this phone only. Keep the app installed, and don’t clear your browser data, or you’ll need to start again.</p>`
    : `<p>Your plan is saved on this phone only. Sign in with Google to keep it safe and open it on any device.</p><button class="btn white" id="gg2" type="button">Sign in with Google</button>`;
  let list = "", wk = -1;
  P.days.forEach((x, i) => {
    const w = Math.floor(i / 7);
    if (w !== wk) { wk = w; list += `<p class="wk">Week ${w + 1}</p>`; }
    list += `<button type="button" class="row${done[x.n] ? " ok" : ""}${i === sel ? " cur" : ""}${x.rest ? " rest" : ""}" data-d="${i}"><i>${done[x.n] ? "✓" : x.n}</i><span>${esc(x.rest ? "Catch-up day" : x.label)}<small>${esc(x.rest ? x.anchor[2] : PLAN.niceDate(x.date))}</small></span><em>${i === nu ? "Next" : ""}</em></button>`;
  });
  app.innerHTML = `<div class="phead"><h1>${esc(U.name)}’s plan: ${esc(P.title)}</h1><p>${esc(P.sub)}. ${P.books.length} books over ${esc(P.length)}.</p>
    <div class="chips"><span>${esc(P.minutes)} a day</span><span>${esc(tr[2])}</span><span>Started ${esc(PLAN.niceDate(ans.d))}</span></div></div>
    ${pace}
    <article class="today">
      <div class="gauge" aria-label="Day ${d.n} of ${total}"><div class="fill" style="${innerWidth <= 600 ? "width" : "height"}:${depth}%"></div><div class="lbl" style="top:max(10px,calc(${depth}% - 58px))">Day<b>${d.n}</b>of ${total}</div></div>
      <div><p class="tday">${label} · planned for ${esc(PLAN.niceDate(d.date))}</p>
        <h2>${esc(d.rest ? "Catch-up day" : d.label)}</h2>
        <div class="reads">${chs.map(c => `<a href="${PLAN.link(tr, c)}" target="_blank" rel="noopener">Read ${esc(PLAN.chName(c))} <span aria-hidden="true">↗</span></a>`).join("")}</div>
        ${P.comm ? `<p class="deeper">Go deeper: open the Coptic Commentaries app at ${esc(chs.map(PLAN.chName).join(", "))}.</p>` : ""}
        ${d.rest ? `<p class="deeper">Catch up on any day you missed. If you’re up to date, read this for your season: <b>${esc(d.anchor[2])}</b>.</p><ul class="coma"><li><b>A</b><div><small>Application</small>Look back at this week. What has God been saying to you, and what will you do about it?</div></li></ul>`
          : `<ul class="coma"><li><b>C</b><div><small>Context</small>${esc(d.coma.c)}</div></li><li><b>O</b><div><small>Observation</small>${esc(d.coma.o)}</div></li><li><b>M+A</b><div><small>Meaning and Application</small>${esc(d.coma.m)}</div></li></ul>`}
        ${d.tip ? `<p class="tip">Tip: ${esc(d.tip)}</p>` : ""}
        <div class="done-row"><button type="button" class="tick" id="tick" aria-pressed="${!!done[d.n]}">${done[d.n] ? "✓ Done" : "I’ve read it"}</button>
          <div class="daynav"><button type="button" class="ghost" id="prev" aria-label="Previous day" ${sel === 0 ? "disabled" : ""}>←</button><button type="button" class="ghost" id="nxt" aria-label="Next day" ${sel === total - 1 ? "disabled" : ""}>→</button></div></div>
      </div>
    </article>
    <div class="grid2">
      <div class="panel"><h3>The whole plan</h3><div class="list" id="list">${list}</div></div>
      <div class="side">
        <div class="panel"><h3>Your progress</h3><div class="stats"><div><b>${nDone}</b><span>days read</span></div><div><b>${streak()}</b><span>day streak</span></div><div><b>${Math.round(100 * nDone / total)}%</b><span>of the plan</span></div></div></div>
        ${remind}
        <div class="panel" id="settings"><h3>Your account</h3>${acct}</div>
        <div class="panel"><h3>Change your plan</h3><p>Answer the questions again to start a new plan. Your progress on this one will be cleared.</p><button class="ghost" id="newplan2" type="button">Make a new plan</button></div>
      </div>
    </div>`;
  const cur = $("#list .row.cur"); if (cur) cur.scrollIntoView({ block: "nearest" });
}
function streak() {
  // consecutive days with a reading ticked, counting back from the most recent tick
  let s = 0, i = P.days.length - 1;
  while (i >= 0 && !U.done[P.days[i].n]) i--;
  for (; i >= 0 && U.done[P.days[i].n]; i--) s++;
  return s;
}
app.addEventListener("click", async e => {
  if (view !== "plan") return;
  const t = e.target, hit = id => t.closest("#" + id);
  if (hit("tick")) {
    const n = P.days[sel].n, on = !U.done[n];
    try { await setDone(n, on); } catch (err) { console.error(err); return toast("Couldn’t save. Try again."); }
    if (on) { toast("Nice dive. Day " + n + " done."); const nu = nextUnread(); if (nu !== -1 && nu > sel) sel = nu; }
    const y = scrollY; renderPlan(); scrollTo(0, y); return;
  }
  if (hit("prev")) { sel--; return renderPlan(); }
  if (hit("nxt")) { sel++; return renderPlan(); }
  const r = t.closest(".row"); if (r) { sel = +r.dataset.d; renderPlan(); scrollTo({ top: 0, behavior: "smooth" }); return; }
  if (hit("reset")) {
    const nu = nextUnread(), a = PLAN.decode(U.plan);
    await save({ plan: PLAN.encode({ ...a, d: PLAN.addDays(todayStr(), -nu) }) });
    pcode = null; toast("Your dates now start from today"); return renderPlan();
  }
  if (hit("newplan") || hit("newplan2")) { if (await ask("Start a new plan? Your progress on this plan will be cleared.", "Start a new plan")) startQuiz(); return; }
  if (hit("on")) { const b = hit("on"); b.disabled = true; await enableReminders(+$("#hr").value); return renderPlan(); }
  if (hit("off")) { await save({ notify: false }); toast("Reminders off"); return renderPlan(); }
  if (hit("gg2")) { if (await google()) { toast("Signed in. Your plan is saved to your Google account."); render(); } return; }
  if (hit("out")) { if (await ask("Sign out on this device? Your plan stays in your Google account.", "Sign out")) { await F.au.signOut(F.auth); U = null; pcode = null; render(); } return; }
});
app.addEventListener("change", async e => {
  if (view === "plan" && e.target.id === "hr" && U.notify) { await save({ hour: +e.target.value, tz: TZ }); toast("Reminder moved to " + hourLabel(+e.target.value)); renderPlan(); }
});
$("#menu").onclick = () => { const s = $("#settings"); if (s) s.scrollIntoView({ behavior: "smooth" }); };

/* ---------- start ---------- */
(async () => {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").then(r => { swReg = r; }).catch(err => console.warn("Service worker:", err));
  try { if (ON) await initFirebase(); await loadUser(); }
  catch (err) { console.error(err); app.innerHTML = `<p class="load">Couldn’t load your plan. Check your connection, then reopen the app.</p>`; return; }
  if (U && U.plan && !PLAN.decode(U.plan)) U.plan = null;
  render();
  refreshToken();
})();
