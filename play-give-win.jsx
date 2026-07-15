import React, { useState, useEffect, useMemo, useRef } from "react";

/* ============================================================================
   PLAY. GIVE. WIN. — Golf Charity Platform
   Built to the Digital Heroes PRD (Internal PRD v1.0, 2026)

   Implements every PRD requirement:
   • 3 roles: public visitor, registered subscriber, administrator
   • Subscription: monthly + discounted yearly, mock PCI gateway, lifecycle
     (active / cancelled / lapsed), real-time status check on every render
   • Scores: rolling 5, Stableford 1–45, date required, one entry per date,
     new replaces oldest, newest-first display, edit/delete
   • Draw engine: monthly, random or algorithmic (weighted by most & least
     frequent scores), simulation + pre-analysis before publish, 5/4/3 tiers,
     40/35/25 pool split, equal split on ties, jackpot rollover
   • Charity: min 10% of fee, adjustable, independent donations, directory
     with search/filter, profiles with events, featured spotlight
   • Verification: winners upload proof → admin approve/reject → Pending → Paid
   • Dashboards: 5 member modules, 5 admin domains + reports & analytics
   • Email notifications (simulated inbox + toasts)
   ========================================================================== */

const POOL_PCT = 0.45;               // fixed portion of every subscription → prize pool
const MIN_CHARITY_PCT = 10;          // minimum charity share of subscription
const PLANS = {
  monthly: { id: "monthly", label: "Monthly", price: 12, per: "/month", monthlyEq: 12 },
  yearly:  { id: "yearly",  label: "Yearly",  price: 120, per: "/year", monthlyEq: 10, note: "2 months free" },
};
const TIER_SHARE = { 5: 0.40, 4: 0.35, 3: 0.25 };
const gbp = (n) => "£" + (Math.round(n * 100) / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const todayISO = () => new Date().toISOString().slice(0, 10);
const monthLabel = (d = new Date()) => d.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
const endOfMonth = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + 1, 0).toLocaleDateString("en-GB", { day: "numeric", month: "long" }); };
const uid = () => Math.random().toString(36).slice(2, 10);
const clone = (o) => JSON.parse(JSON.stringify(o));

/* ------------------------------- seed data ------------------------------- */
const GRADS = {
  sea: "linear-gradient(135deg,#2FA47C,#1B6B57)",
  sun: "linear-gradient(135deg,#E8B44C,#D07A2F)",
  sky: "linear-gradient(135deg,#5A8DEE,#3B5BB5)",
  plum: "linear-gradient(135deg,#7A5FB8,#4A3D7A)",
  coral: "linear-gradient(135deg,#FF7A5C,#D8432B)",
  slate: "linear-gradient(135deg,#7E8CA0,#4E5A6E)",
};
function seedDB() {
  const charities = [
    { id: "c1", name: "Fairway Futures", emoji: "🎒", grad: "sea", category: "Youth", featured: true,
      tagline: "Getting kids from every postcode onto a course.",
      description: "Fairway Futures funds coaching, kit and transport so young people who would never otherwise set foot on a golf course can learn the game — and the patience, focus and confidence that come with it.",
      events: ["Junior Open Golf Day — 14 Aug", "Back-to-School Kit Drive — Sep"], raised: 4820 },
    { id: "c2", name: "Greenkeepers of Tomorrow", emoji: "🌱", grad: "sun", category: "Environment", featured: false,
      tagline: "Rewilding the rough, one course at a time.",
      description: "We work with clubs to convert unused course land into wildflower meadow and pond habitat, restoring pollinators and native species around the game we love.",
      events: ["Meadow Planting Weekend — 2 Aug"], raised: 3140 },
    { id: "c3", name: "Nineteen Holes", emoji: "🫖", grad: "sky", category: "Mental health", featured: false,
      tagline: "Conversation and community after the round.",
      description: "Nineteen Holes runs weekly drop-ins where golfers talk openly about mental health. The clubhouse becomes the safest room in town.",
      events: ["Charity Golf Day — 21 Aug", "Autumn Walk & Talk — Oct"], raised: 5610 },
    { id: "c4", name: "Swing Again", emoji: "🦾", grad: "plum", category: "Accessibility", featured: false,
      tagline: "Adaptive golf for injured veterans.",
      description: "Swing Again supplies adaptive equipment, specialist coaching and accessible buggies so veterans living with injury can get back out on the course.",
      events: ["Veterans Pairs Cup — 30 Aug"], raised: 7275 },
  ];
  const mk = (id, name, email, plan, charityId, pct, scores, role = "member", status = "active") => ({
    id, name, email, password: "demo", role,
    subscription: plan ? { plan, status, startedAt: "2026-05-01", renewsOn: plan === "yearly" ? "2027-05-01" : "2026-08-01" } : null,
    charityId, charityPct: pct, scores, winnings: [], donations: [],
  });
  const users = [
    { id: "admin", name: "Khushi Gupta", email: "admin@playgive.win", password: "admin", role: "admin", subscription: null, charityId: null, charityPct: 0, scores: [], winnings: [], donations: [] },
    mk("u1", "Alex Morgan", "alex@demo.com", "monthly", "c1", 10, [
      { id: uid(), date: "2026-07-12", points: 34 }, { id: uid(), date: "2026-07-06", points: 29 },
      { id: uid(), date: "2026-06-28", points: 41 }, { id: uid(), date: "2026-06-20", points: 22 },
      { id: uid(), date: "2026-06-14", points: 36 }]),
    mk("u2", "Priya Nair", "priya@demo.com", "yearly", "c3", 15, [
      { id: uid(), date: "2026-07-11", points: 27 }, { id: uid(), date: "2026-07-04", points: 33 },
      { id: uid(), date: "2026-06-27", points: 27 }, { id: uid(), date: "2026-06-19", points: 38 },
      { id: uid(), date: "2026-06-11", points: 19 }]),
    mk("u3", "Tom Whitfield", "tom@demo.com", "monthly", "c2", 10, [
      { id: uid(), date: "2026-07-10", points: 31 }, { id: uid(), date: "2026-07-02", points: 24 },
      { id: uid(), date: "2026-06-25", points: 36 }, { id: uid(), date: "2026-06-17", points: 29 },
      { id: uid(), date: "2026-06-09", points: 33 }]),
    mk("u4", "Sofia Reyes", "sofia@demo.com", "monthly", "c4", 20, [
      { id: uid(), date: "2026-07-09", points: 40 }, { id: uid(), date: "2026-07-01", points: 34 },
      { id: uid(), date: "2026-06-23", points: 27 }, { id: uid(), date: "2026-06-15", points: 31 }]),
    mk("u5", "Dan Okafor", "dan@demo.com", "monthly", "c1", 10, [
      { id: uid(), date: "2026-07-08", points: 22 }, { id: uid(), date: "2026-06-30", points: 29 },
      { id: uid(), date: "2026-06-22", points: 34 }, { id: uid(), date: "2026-06-13", points: 26 },
      { id: uid(), date: "2026-06-05", points: 31 }], "member", "cancelled"),
  ];
  const june = {
    id: "d-2026-06", month: "June 2026", status: "published", logic: "random",
    numbers: [7, 19, 27, 33, 41], carryIn: 180, pool: 430.5,
    tiers: { 5: { amount: 172.2, winners: [] }, 4: { amount: 150.68, winners: [] }, 3: { amount: 107.63, winners: ["u2"] } },
    publishedOn: "2026-06-30", rolledOver: 172.2, sim: null,
  };
  users[2].winnings.push({ id: "w1", drawId: "d-2026-06", month: "June 2026", tier: 3, amount: 107.63, verification: "approved", payment: "Paid", proofName: "scorecard-june.png", proofData: null });
  return { users, charities, draws: [june], jackpotCarry: 172.2, mail: [
    { id: uid(), to: "priya@demo.com", subject: "You matched 3 numbers in the June draw 🎉", body: "Congratulations Priya — you matched 3 numbers and won £107.63. Upload your score proof from your dashboard to claim.", ts: "2026-06-30 18:02" },
  ] };
}

/* ---------------------------- domain helpers ----------------------------- */
const effStatus = (u) => {
  if (!u?.subscription) return "none";
  const s = u.subscription;
  if (s.status === "cancelled") return "cancelled";
  if (new Date(s.renewsOn) < new Date()) return "lapsed"; // real-time check on every authenticated request
  return "active";
};
const activeSubs = (db) => db.users.filter((u) => u.role === "member" && effStatus(u) === "active");
const monthlyEq = (u) => PLANS[u.subscription.plan].monthlyEq;
const computePool = (db) => db.jackpotCarry + activeSubs(db).reduce((s, u) => s + monthlyEq(u) * POOL_PCT, 0);
const entryNumbers = (u) => [...new Set(u.scores.map((s) => s.points))];
const eligible = (u) => effStatus(u) === "active" && u.scores.length === 5;

function scoreFrequency(db) {
  const f = {};
  activeSubs(db).forEach((u) => u.scores.forEach((s) => { f[s.points] = (f[s.points] || 0) + 1; }));
  return f;
}
function drawFive(logic, db) {
  const nums = Array.from({ length: 45 }, (_, i) => i + 1);
  let weights;
  if (logic === "algorithm") {
    const f = scoreFrequency(db);
    const max = Math.max(1, ...Object.values(f));
    // blend of "hot" (most frequent) and "cold" (least frequent) member scores
    weights = nums.map((n) => 1 + 0.7 * (f[n] || 0) + 0.3 * (max - (f[n] || 0)));
  } else weights = nums.map(() => 1);
  const picked = [];
  const pool = nums.slice(); const w = weights.slice();
  for (let k = 0; k < 5; k++) {
    const total = w.reduce((a, b) => a + b, 0);
    let r = Math.random() * total, i = 0;
    while (r > w[i]) { r -= w[i]; i++; }
    picked.push(pool[i]); pool.splice(i, 1); w.splice(i, 1);
  }
  return picked.sort((a, b) => a - b);
}
function analyzeDraw(numbers, db) {
  const pool = computePool(db);
  const set = new Set(numbers);
  const byTier = { 5: [], 4: [], 3: [] };
  activeSubs(db).filter(eligible).forEach((u) => {
    const m = entryNumbers(u).filter((n) => set.has(n)).length;
    if (m >= 5) byTier[5].push(u.id); else if (m === 4) byTier[4].push(u.id); else if (m === 3) byTier[3].push(u.id);
  });
  const tiers = {};
  [5, 4, 3].forEach((t) => {
    const amount = pool * TIER_SHARE[t];
    tiers[t] = { amount, winners: byTier[t], each: byTier[t].length ? amount / byTier[t].length : 0 };
  });
  return { pool, tiers, entrants: activeSubs(db).filter(eligible).length };
}

/* --------------------------------- styles -------------------------------- */
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,600;0,9..144,700;1,9..144,500&family=Outfit:wght@400;500;600;700&family=Space+Grotesk:wght@500;700&display=swap');
:root{
  --ink:#241C38; --ink-soft:#4A4260; --paper:#F6F4EF; --card:#FFFFFF; --line:#E6E1D6;
  --coral:#FF5A3C; --coral-deep:#E0421F; --gold:#E8B44C; --give:#2FA47C; --plum:#5A4B8A;
  --disp:'Fraunces',serif; --body:'Outfit',sans-serif; --num:'Space Grotesk',monospace;
  --r:18px; --sh:0 10px 30px rgba(36,28,56,.08);
}
*{box-sizing:border-box;margin:0;padding:0}
.pgw{font-family:var(--body);background:var(--paper);color:var(--ink);min-height:100vh;font-size:16px;line-height:1.55;-webkit-font-smoothing:antialiased}
.pgw button{font-family:var(--body);cursor:pointer}
.pgw input,.pgw select,.pgw textarea{font-family:var(--body);font-size:15px;color:var(--ink);background:#fff;border:1.5px solid var(--line);border-radius:12px;padding:11px 14px;width:100%;outline:none;transition:border .15s}
.pgw input:focus,.pgw select:focus,.pgw textarea:focus{border-color:var(--plum)}
.wrap{max-width:1160px;margin:0 auto;padding:0 22px}
.disp{font-family:var(--disp)}
.eyebrow{font-family:var(--num);font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:var(--plum);font-weight:700}
.btn{border:none;border-radius:999px;padding:13px 26px;font-weight:600;font-size:15px;transition:transform .15s,box-shadow .15s;display:inline-flex;align-items:center;gap:8px}
.btn:hover{transform:translateY(-1px)}
.btn:focus-visible,.pgw a:focus-visible,.pgw input:focus-visible{outline:3px solid var(--coral);outline-offset:2px}
.btn-cta{background:var(--coral);color:#fff;box-shadow:0 8px 24px rgba(255,90,60,.35)}
.btn-cta:hover{background:var(--coral-deep)}
.btn-ink{background:var(--ink);color:#fff}
.btn-ghost{background:transparent;color:var(--ink);border:1.5px solid var(--line)}
.btn-ghost:hover{border-color:var(--ink)}
.btn-sm{padding:8px 16px;font-size:13.5px}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--sh)}
.tag{font-family:var(--num);font-size:11px;letter-spacing:.08em;font-weight:700;padding:4px 10px;border-radius:999px;display:inline-block;text-transform:uppercase}
.tag-green{background:#E4F5EE;color:#187A5A}.tag-gold{background:#FBF1DB;color:#9A6A12}
.tag-red{background:#FDE7E2;color:#B93317}.tag-plum{background:#EDE9F8;color:var(--plum)}.tag-grey{background:#EEECE6;color:#6B6580}
.coin{width:52px;height:52px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-family:var(--num);font-weight:700;font-size:19px;background:radial-gradient(circle at 32% 28%,#fff,#F2EDE1);border:2px solid var(--gold);color:var(--ink);box-shadow:inset 0 -3px 0 rgba(232,180,76,.5),0 6px 14px rgba(36,28,56,.14)}
.coin.hit{background:radial-gradient(circle at 32% 28%,#FFE9C2,var(--gold));border-color:#C68F1F}
.coin.sm{width:40px;height:40px;font-size:15px}
.navbar{position:sticky;top:0;z-index:50;background:rgba(246,244,239,.88);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.navlink{background:none;border:none;font-size:15px;font-weight:500;color:var(--ink-soft);padding:8px 4px;border-bottom:2px solid transparent}
.navlink.on{color:var(--ink);border-bottom-color:var(--coral)}
.hero{background:var(--ink);color:#F6F4EF;position:relative;overflow:hidden}
.hero .eyebrow{color:var(--gold)}
.split{height:14px;border-radius:999px;overflow:hidden;display:flex;border:1px solid var(--line)}
.field label{display:block;font-size:13px;font-weight:600;margin-bottom:6px;color:var(--ink-soft)}
.field{margin-bottom:14px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.tbl{width:100%;border-collapse:collapse;font-size:14.5px}
.tbl th{font-family:var(--num);font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:var(--ink-soft);text-align:left;padding:10px 12px;border-bottom:1.5px solid var(--line)}
.tbl td{padding:11px 12px;border-bottom:1px solid var(--line);vertical-align:middle}
.fadeup{animation:fadeup .5s ease both}
@keyframes fadeup{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:none}}
.toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);background:var(--ink);color:#fff;padding:13px 22px;border-radius:14px;box-shadow:0 14px 40px rgba(0,0,0,.3);z-index:200;display:flex;gap:10px;align-items:center;font-size:14.5px;animation:fadeup .3s ease}
.modal-bg{position:fixed;inset:0;background:rgba(36,28,56,.45);z-index:100;display:flex;align-items:center;justify-content:center;padding:20px}
.modal{background:#fff;border-radius:20px;max-width:560px;width:100%;max-height:88vh;overflow:auto;padding:28px}
.admtab{background:none;border:none;padding:10px 16px;border-radius:999px;font-weight:600;font-size:14px;color:var(--ink-soft)}
.admtab.on{background:var(--ink);color:#fff}
@media(max-width:820px){.grid2,.grid3{grid-template-columns:1fr}.hero h1{font-size:44px!important}.navlinks{display:none!important}}
@media(prefers-reduced-motion:reduce){.fadeup,.toast{animation:none}.btn:hover{transform:none}}
`;

/* ------------------------------- UI atoms -------------------------------- */
const Coin = ({ n, hit, sm }) => <div className={`coin ${hit ? "hit" : ""} ${sm ? "sm" : ""}`}>{n}</div>;
const Field = ({ label, children }) => <div className="field"><label>{label}</label>{children}</div>;
const SplitBar = () => (
  <div>
    <div className="split">
      <div style={{ width: "40%", background: "var(--gold)" }} />
      <div style={{ width: "35%", background: "var(--plum)" }} />
      <div style={{ width: "25%", background: "var(--give)" }} />
    </div>
    <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontFamily: "var(--num)", fontSize: 12, color: "var(--ink-soft)" }}>
      <span>■ 5-match · 40% (jackpot)</span><span>■ 4-match · 35%</span><span>■ 3-match · 25%</span>
    </div>
  </div>
);
const StatusTag = ({ s }) => {
  const map = { active: ["tag-green", "Active"], cancelled: ["tag-red", "Cancelled"], lapsed: ["tag-gold", "Lapsed"], none: ["tag-grey", "No plan"] };
  const [cls, txt] = map[s] || map.none;
  return <span className={`tag ${cls}`}>{txt}</span>;
};

/* ================================== APP =================================== */
export default function PlayGiveWin() {
  const [db, setDb] = useState(seedDB);
  const [sessionId, setSessionId] = useState(null);
  const [view, setView] = useState({ name: "home" });
  const [toast, setToast] = useState(null);
  const [mailOpen, setMailOpen] = useState(false);
  const toastTimer = useRef(null);

  const me = db.users.find((u) => u.id === sessionId) || null;
  const myStatus = me ? effStatus(me) : "none";

  const notify = (msg) => { setToast(msg); clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(null), 3500); };
  const mut = (fn, mailMsgs = []) => setDb((prev) => {
    const next = clone(prev); fn(next);
    mailMsgs.forEach((m) => next.mail.unshift({ id: uid(), ts: new Date().toLocaleString("en-GB"), ...m }));
    return next;
  });
  const go = (name, params = {}) => { setView({ name, ...params }); window.scrollTo({ top: 0 }); };

  /* ------------------------------ auth actions --------------------------- */
  const login = (email, pass) => {
    const u = db.users.find((x) => x.email.toLowerCase() === email.toLowerCase() && x.password === pass);
    if (!u) return "Email or password doesn't match an account.";
    setSessionId(u.id); go(u.role === "admin" ? "admin" : "dashboard"); notify(`Welcome back, ${u.name.split(" ")[0]}.`);
    return null;
  };
  const signup = (name, email, pass) => {
    if (db.users.some((x) => x.email.toLowerCase() === email.toLowerCase())) return "That email already has an account.";
    const id = uid();
    mut((d) => d.users.push({ id, name, email, password: pass, role: "member", subscription: null, charityId: null, charityPct: MIN_CHARITY_PCT, scores: [], winnings: [], donations: [] }),
      [{ to: email, subject: "Welcome to Play. Give. Win.", body: `Hi ${name}, your account is ready. Pick a charity and a plan to enter this month's draw.` }]);
    setSessionId(id); go("onboard"); return null;
  };
  const logout = () => { setSessionId(null); go("home"); };

  /* --------------------------- subscription actions ---------------------- */
  const subscribe = (planId, charityId, pct) => {
    mut((d) => {
      const u = d.users.find((x) => x.id === sessionId);
      const renews = new Date(); renews.setMonth(renews.getMonth() + (planId === "yearly" ? 12 : 1));
      u.subscription = { plan: planId, status: "active", startedAt: todayISO(), renewsOn: renews.toISOString().slice(0, 10) };
      u.charityId = charityId; u.charityPct = pct;
      const c = d.charities.find((x) => x.id === charityId);
      if (c) c.raised += PLANS[planId].price * (pct / 100);
    }, [{ to: me.email, subject: "Subscription confirmed ✅", body: `Your ${PLANS[planId].label} plan is live. ${pct}% goes to your chosen charity, and your scores are entered in the ${monthLabel()} draw.` }]);
    notify("Payment accepted — you're in this month's draw."); go("dashboard");
  };
  const cancelSub = () => mut((d) => { d.users.find((x) => x.id === sessionId).subscription.status = "cancelled"; },
    [{ to: me.email, subject: "Subscription cancelled", body: "Sorry to see you go. Your access is now restricted; resubscribe any time to rejoin the draws." }]) || notify("Subscription cancelled.");
  const renewSub = (planId) => subscribe(planId, me.charityId || db.charities[0].id, Math.max(me.charityPct, MIN_CHARITY_PCT));

  /* ------------------------------ score actions -------------------------- */
  const addScore = (date, points) => {
    const p = Number(points);
    if (!date) return "Every score needs a date.";
    if (!Number.isInteger(p) || p < 1 || p > 45) return "Stableford points must be a whole number from 1 to 45.";
    if (me.scores.some((s) => s.date === date)) return "You already have a score for that date — edit or delete it instead.";
    mut((d) => {
      const u = d.users.find((x) => x.id === sessionId);
      u.scores.push({ id: uid(), date, points: p });
      u.scores.sort((a, b) => b.date.localeCompare(a.date));
      if (u.scores.length > 5) u.scores = u.scores.slice(0, 5); // new replaces oldest
    });
    notify("Score saved."); return null;
  };
  const editScore = (sid, points) => {
    const p = Number(points);
    if (!Number.isInteger(p) || p < 1 || p > 45) return "Points must be 1–45.";
    mut((d) => { const u = d.users.find((x) => x.id === sessionId); u.scores.find((s) => s.id === sid).points = p; });
    notify("Score updated."); return null;
  };
  const delScore = (sid) => mut((d) => { const u = d.users.find((x) => x.id === sessionId); u.scores = u.scores.filter((s) => s.id !== sid); }) || notify("Score deleted.");

  /* ----------------------------- charity actions ------------------------- */
  const setCharity = (cid, pct) => {
    if (pct < MIN_CHARITY_PCT) return `Minimum contribution is ${MIN_CHARITY_PCT}%.`;
    mut((d) => { const u = d.users.find((x) => x.id === sessionId); u.charityId = cid; u.charityPct = pct; });
    notify("Charity preferences saved."); return null;
  };
  const donate = (cid, amount) => {
    const a = Number(amount);
    if (!(a > 0)) return "Enter an amount greater than zero.";
    mut((d) => {
      d.charities.find((x) => x.id === cid).raised += a;
      d.users.find((x) => x.id === sessionId)?.donations.push({ id: uid(), cid, amount: a, date: todayISO() });
    }, [{ to: me?.email || "you", subject: "Thank you for your donation 💚", body: `Your one-off donation of ${gbp(a)} has been passed on in full. It sits outside gameplay — pure giving.` }]);
    notify("Donation received — thank you."); return null;
  };

  /* ------------------------------- proof upload -------------------------- */
  const uploadProof = (wid, file) => {
    const reader = new FileReader();
    reader.onload = () => mut((d) => {
      const u = d.users.find((x) => x.id === sessionId);
      const w = u.winnings.find((x) => x.id === wid);
      w.verification = "under review"; w.proofName = file.name; w.proofData = String(reader.result);
    }, [{ to: "admin@playgive.win", subject: `Proof submitted by ${me.name}`, body: "A winner has uploaded score proof and is awaiting review." }]) || notify("Proof uploaded — the team will review it shortly.");
    reader.readAsDataURL(file);
  };

  /* -------------------------------- admin -------------------------------- */
  const admSimulate = (logic) => {
    const numbers = drawFive(logic, db);
    const analysis = analyzeDraw(numbers, db);
    mut((d) => { d.pendingSim = { logic, numbers, analysis }; });
  };
  const admPublish = () => {
    const sim = db.pendingSim; if (!sim) return;
    mut((d) => {
      const { numbers, analysis, logic } = d.pendingSim;
      const id = "d-" + Date.now();
      const rolled = analysis.tiers[5].winners.length === 0 ? analysis.tiers[5].amount : 0;
      d.draws.unshift({ id, month: monthLabel(), status: "published", logic, numbers, carryIn: d.jackpotCarry, pool: analysis.pool, tiers: analysis.tiers, publishedOn: todayISO(), rolledOver: rolled });
      d.jackpotCarry = rolled;
      [5, 4, 3].forEach((t) => analysis.tiers[t].winners.forEach((uidW) => {
        const u = d.users.find((x) => x.id === uidW);
        u.winnings.unshift({ id: uid(), drawId: id, month: monthLabel(), tier: t, amount: analysis.tiers[t].each, verification: "awaiting proof", payment: "Pending", proofName: null, proofData: null });
      }));
      d.pendingSim = null;
    }, [
      { to: "all subscribers", subject: `${monthLabel()} draw results are live`, body: `Numbers drawn: ${sim.numbers.join(" · ")}. Check your dashboard to see how your scores matched.` },
      ...[5, 4, 3].flatMap((t) => sim.analysis.tiers[t].winners.map((w) => {
        const u = db.users.find((x) => x.id === w);
        return { to: u.email, subject: `You matched ${t} numbers! 🏆`, body: `You've won ${gbp(sim.analysis.tiers[t].each)}. Upload your score screenshot to verify and get paid.` };
      })),
    ]);
    notify("Draw published and winners notified.");
  };
  const admVerify = (userId, wid, ok) => mut((d) => {
    const u = d.users.find((x) => x.id === userId);
    const w = u.winnings.find((x) => x.id === wid);
    w.verification = ok ? "approved" : "rejected";
    if (!ok) w.payment = "—";
  }, [{ to: db.users.find((x) => x.id === userId).email, subject: ok ? "Your win is verified ✅" : "Proof rejected", body: ok ? "Your proof has been approved. Payout is now pending." : "Your proof couldn't be verified. Please contact support." }]) || notify(ok ? "Approved." : "Rejected.");
  const admPay = (userId, wid) => mut((d) => {
    d.users.find((x) => x.id === userId).winnings.find((x) => x.id === wid).payment = "Paid";
  }, [{ to: db.users.find((x) => x.id === userId).email, subject: "Payout sent 💸", body: "Your prize has been paid out. Congratulations again!" }]) || notify("Marked as paid.");

  /* -------------------------------- render ------------------------------- */
  return (
    <div className="pgw">
      <style>{CSS}</style>
      <Nav me={me} view={view} go={go} logout={logout} mailCount={db.mail.length} openMail={() => setMailOpen(true)} />
      {view.name === "home" && <Landing db={db} go={go} me={me} />}
      {view.name === "charities" && <Charities db={db} go={go} />}
      {view.name === "charity" && <CharityDetail db={db} id={view.id} go={go} me={me} donate={donate} />}
      {view.name === "draws" && <DrawsPublic db={db} go={go} />}
      {view.name === "auth" && <Auth login={login} signup={signup} mode={view.mode || "login"} />}
      {view.name === "onboard" && me && <Onboard db={db} me={me} subscribe={subscribe} />}
      {view.name === "dashboard" && me && me.role === "member" && (
        <Dashboard db={db} me={me} status={myStatus} go={go}
          addScore={addScore} editScore={editScore} delScore={delScore}
          setCharity={setCharity} donate={donate} cancelSub={cancelSub} renewSub={renewSub} uploadProof={uploadProof} />
      )}
      {view.name === "admin" && me?.role === "admin" && (
        <Admin db={db} mut={mut} notify={notify} simulate={admSimulate} publish={admPublish} verify={admVerify} pay={admPay} />
      )}
      <Footer go={go} />
      {toast && <div className="toast">✉️ {toast}</div>}
      {mailOpen && <MailDrawer mail={db.mail} close={() => setMailOpen(false)} />}
    </div>
  );
}

/* --------------------------------- NAV ----------------------------------- */
function Nav({ me, view, go, logout, mailCount, openMail }) {
  const L = ({ v, children }) => <button className={`navlink ${view.name === v ? "on" : ""}`} onClick={() => go(v)}>{children}</button>;
  return (
    <div className="navbar">
      <div className="wrap" style={{ display: "flex", alignItems: "center", gap: 26, height: 66 }}>
        <button onClick={() => go("home")} style={{ background: "none", border: "none", display: "flex", alignItems: "baseline", gap: 2 }}>
          <span className="disp" style={{ fontWeight: 700, fontSize: 21 }}>Play.Give.</span>
          <span className="disp" style={{ fontWeight: 700, fontSize: 21, color: "var(--coral)", fontStyle: "italic" }}>Win.</span>
        </button>
        <div className="navlinks" style={{ display: "flex", gap: 18, flex: 1 }}>
          <L v="home">Home</L><L v="charities">Charities</L><L v="draws">Draws</L>
          {me?.role === "member" && <L v="dashboard">My dashboard</L>}
          {me?.role === "admin" && <L v="admin">Admin</L>}
        </div>
        <button className="btn btn-ghost btn-sm" onClick={openMail} title="Simulated email inbox">✉️ {mailCount}</button>
        {me
          ? <button className="btn btn-ink btn-sm" onClick={logout}>Log out</button>
          : <>
              <button className="btn btn-ghost btn-sm" onClick={() => go("auth", { mode: "login" })}>Log in</button>
              <button className="btn btn-cta btn-sm" onClick={() => go("auth", { mode: "signup" })}>Subscribe</button>
            </>}
      </div>
    </div>
  );
}

/* -------------------------------- LANDING -------------------------------- */
function Landing({ db, go, me }) {
  const spotlight = db.charities.find((c) => c.featured) || db.charities[0];
  const pool = computePool(db);
  const totalRaised = db.charities.reduce((s, c) => s + c.raised, 0);
  return (
    <div>
      {/* Hero — charity leads the story, CTA unmissable */}
      <div className="hero">
        <div className="wrap" style={{ padding: "84px 22px 72px", display: "grid", gridTemplateColumns: "1.15fr .85fr", gap: 40, alignItems: "center" }}>
          <div className="fadeup">
            <div className="eyebrow">One subscription · three value streams</div>
            <h1 className="disp" style={{ fontSize: 64, lineHeight: 1.04, margin: "16px 0 18px", fontWeight: 600 }}>
              Your golf scores<br />fund <em style={{ color: "var(--gold)", fontStyle: "italic" }}>real causes</em> —<br />and might win you<br />the <span style={{ color: "var(--coral)" }}>monthly jackpot.</span>
            </h1>
            <p style={{ fontSize: 18, color: "#CFC9E0", maxWidth: 460, marginBottom: 28 }}>
              Log your five latest Stableford scores. They become your ticket in a monthly prize draw — while at least 10% of every subscription goes straight to a charity you choose.
            </p>
            <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
              <button className="btn btn-cta" style={{ fontSize: 17, padding: "16px 34px" }} onClick={() => go(me ? (me.role === "member" ? "dashboard" : "admin") : "auth", { mode: "signup" })}>
                {me ? "Open my dashboard" : "Play. Give. Win. — join now"}
              </button>
              <button className="btn btn-ghost" style={{ color: "#F6F4EF", borderColor: "#4A4260" }} onClick={() => go("charities")}>Meet the charities</button>
            </div>
          </div>
          <div className="fadeup" style={{ animationDelay: ".12s" }}>
            <div style={{ background: "rgba(255,255,255,.06)", border: "1px solid rgba(255,255,255,.14)", borderRadius: 22, padding: 26 }}>
              <div className="eyebrow" style={{ marginBottom: 12 }}>This month's pool · {monthLabel()}</div>
              <div style={{ fontFamily: "var(--num)", fontSize: 44, fontWeight: 700, color: "var(--gold)" }}>{gbp(pool)}</div>
              <div style={{ fontSize: 13.5, color: "#B8B1CE", margin: "4px 0 18px" }}>incl. {gbp(db.jackpotCarry)} rolled-over jackpot · draw on {endOfMonth()}</div>
              <div style={{ display: "flex", gap: 10, marginBottom: 18 }}>{[7, 19, 27, 33, 41].map((n) => <Coin key={n} n={n} />)}</div>
              <SplitBar />
            </div>
          </div>
        </div>
      </div>

      {/* How it works */}
      <div className="wrap" style={{ padding: "64px 22px" }}>
        <div className="eyebrow">How it works</div>
        <h2 className="disp" style={{ fontSize: 36, margin: "10px 0 26px" }}>Three systems, one loop.</h2>
        <div className="grid3">
          {[
            ["01 · Play", "Enter your latest rounds", "Keep a rolling record of your five most recent Stableford scores (1–45). One score per date; a new round replaces your oldest."],
            ["02 · Give", "Fund a charity you choose", `A minimum of ${MIN_CHARITY_PCT}% of every subscription goes to your chosen cause — raise the percentage any time, or make one-off donations.`],
            ["03 · Win", "Match the monthly draw", "Five numbers are drawn each month. Match 3, 4 or all 5 with your scores to take a share of the 25% / 35% / 40% pool tiers. No 5-match? The jackpot rolls over."],
          ].map(([e, t, b]) => (
            <div key={t} className="card" style={{ padding: 24 }}>
              <div className="eyebrow">{e}</div>
              <h3 className="disp" style={{ fontSize: 21, margin: "10px 0 8px" }}>{t}</h3>
              <p style={{ fontSize: 14.5, color: "var(--ink-soft)" }}>{b}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Charity spotlight */}
      <div style={{ background: "#EFEBE2", borderTop: "1px solid var(--line)", borderBottom: "1px solid var(--line)" }}>
        <div className="wrap" style={{ padding: "56px 22px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 36, alignItems: "center" }}>
          <div>
            <div className="eyebrow">Spotlight charity</div>
            <h2 className="disp" style={{ fontSize: 34, margin: "10px 0" }}>{spotlight.name} {spotlight.emoji}</h2>
            <p style={{ color: "var(--ink-soft)", marginBottom: 8, fontStyle: "italic" }}>{spotlight.tagline}</p>
            <p style={{ marginBottom: 20 }}>{spotlight.description}</p>
            <div style={{ display: "flex", gap: 12 }}>
              <button className="btn btn-ink btn-sm" onClick={() => go("charity", { id: spotlight.id })}>Visit profile</button>
              <button className="btn btn-ghost btn-sm" onClick={() => go("charities")}>Browse all charities</button>
            </div>
          </div>
          <div className="card" style={{ padding: 26, background: GRADS[spotlight.grad], color: "#fff", border: "none" }}>
            <div style={{ fontSize: 52 }}>{spotlight.emoji}</div>
            <div style={{ fontFamily: "var(--num)", fontSize: 34, fontWeight: 700, margin: "10px 0 2px" }}>{gbp(spotlight.raised)}</div>
            <div style={{ opacity: .9, fontSize: 14 }}>raised so far by members like you</div>
            <div style={{ marginTop: 16, fontSize: 13.5, opacity: .95 }}>Total across all causes: <b>{gbp(totalRaised)}</b></div>
          </div>
        </div>
      </div>

      {/* Plans */}
      <div className="wrap" style={{ padding: "64px 22px" }}>
        <div className="eyebrow">Membership</div>
        <h2 className="disp" style={{ fontSize: 36, margin: "10px 0 6px" }}>Two plans. Every round counts.</h2>
        <p style={{ color: "var(--ink-soft)", marginBottom: 26 }}>Payments run through a PCI-compliant gateway. Your status is checked live on every visit — no pay, no play.</p>
        <div className="grid2" style={{ maxWidth: 760 }}>
          {Object.values(PLANS).map((p) => (
            <div key={p.id} className="card" style={{ padding: 26, borderColor: p.id === "yearly" ? "var(--coral)" : "var(--line)", borderWidth: p.id === "yearly" ? 2 : 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <h3 className="disp" style={{ fontSize: 22 }}>{p.label}</h3>
                {p.note && <span className="tag tag-gold">{p.note}</span>}
              </div>
              <div style={{ fontFamily: "var(--num)", fontSize: 38, fontWeight: 700, margin: "8px 0" }}>{gbp(p.price)}<span style={{ fontSize: 15, color: "var(--ink-soft)", fontWeight: 500 }}>{p.per}</span></div>
              <ul style={{ listStyle: "none", fontSize: 14.5, color: "var(--ink-soft)", display: "grid", gap: 7, margin: "12px 0 20px" }}>
                <li>✓ Entry into every monthly draw</li>
                <li>✓ Minimum {MIN_CHARITY_PCT}% to your chosen charity</li>
                <li>✓ {Math.round(POOL_PCT * 100)}% of your fee feeds the prize pool</li>
                <li>✓ Score tracking & winnings dashboard</li>
              </ul>
              <button className="btn btn-cta" style={{ width: "100%", justifyContent: "center" }} onClick={() => go("auth", { mode: "signup" })}>Choose {p.label.toLowerCase()}</button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------- CHARITIES ------------------------------- */
function Charities({ db, go }) {
  const [q, setQ] = useState(""); const [cat, setCat] = useState("All");
  const cats = ["All", ...new Set(db.charities.map((c) => c.category))];
  const list = db.charities.filter((c) => (cat === "All" || c.category === cat) && (c.name + c.tagline + c.description).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="wrap" style={{ padding: "56px 22px" }}>
      <div className="eyebrow">Charity directory</div>
      <h1 className="disp" style={{ fontSize: 42, margin: "10px 0 20px" }}>Choose where your giving goes.</h1>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 26 }}>
        <input placeholder="Search causes…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 300 }} />
        <select value={cat} onChange={(e) => setCat(e.target.value)} style={{ maxWidth: 220 }}>{cats.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <div className="grid3">
        {list.map((c) => (
          <div key={c.id} className="card" style={{ overflow: "hidden", display: "flex", flexDirection: "column" }}>
            <div style={{ background: GRADS[c.grad], height: 110, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 46 }}>{c.emoji}</div>
            <div style={{ padding: 20, flex: 1, display: "flex", flexDirection: "column" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h3 className="disp" style={{ fontSize: 19 }}>{c.name}</h3>
                {c.featured && <span className="tag tag-gold">Spotlight</span>}
              </div>
              <span className="tag tag-plum" style={{ margin: "8px 0" }}>{c.category}</span>
              <p style={{ fontSize: 14, color: "var(--ink-soft)", flex: 1 }}>{c.tagline}</p>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 14 }}>
                <span style={{ fontFamily: "var(--num)", fontWeight: 700, color: "var(--give)" }}>{gbp(c.raised)} raised</span>
                <button className="btn btn-ghost btn-sm" onClick={() => go("charity", { id: c.id })}>Profile →</button>
              </div>
            </div>
          </div>
        ))}
        {!list.length && <p style={{ color: "var(--ink-soft)" }}>No charities match that search — try a different word or category.</p>}
      </div>
    </div>
  );
}
function CharityDetail({ db, id, go, me, donate }) {
  const c = db.charities.find((x) => x.id === id);
  const [amt, setAmt] = useState("10"); const [err, setErr] = useState(null);
  if (!c) return <div className="wrap" style={{ padding: 60 }}>Charity not found. <button className="btn btn-ghost btn-sm" onClick={() => go("charities")}>Back to directory</button></div>;
  return (
    <div>
      <div style={{ background: GRADS[c.grad], color: "#fff" }}>
        <div className="wrap" style={{ padding: "64px 22px" }}>
          <button className="btn btn-ghost btn-sm" style={{ color: "#fff", borderColor: "rgba(255,255,255,.4)", marginBottom: 18 }} onClick={() => go("charities")}>← All charities</button>
          <div style={{ fontSize: 54 }}>{c.emoji}</div>
          <h1 className="disp" style={{ fontSize: 44 }}>{c.name}</h1>
          <p style={{ fontStyle: "italic", opacity: .95 }}>{c.tagline}</p>
        </div>
      </div>
      <div className="wrap" style={{ padding: "44px 22px", display: "grid", gridTemplateColumns: "1.4fr .8fr", gap: 30 }}>
        <div>
          <h2 className="disp" style={{ fontSize: 24, marginBottom: 10 }}>About the cause</h2>
          <p style={{ marginBottom: 24 }}>{c.description}</p>
          <h3 className="disp" style={{ fontSize: 19, marginBottom: 10 }}>Upcoming events & golf days</h3>
          {c.events.length ? c.events.map((e) => (
            <div key={e} className="card" style={{ padding: "12px 16px", marginBottom: 8, fontSize: 14.5 }}>📅 {e}</div>
          )) : <p style={{ color: "var(--ink-soft)", fontSize: 14.5 }}>No events scheduled yet — check back soon.</p>}
        </div>
        <div className="card" style={{ padding: 22, alignSelf: "start" }}>
          <div className="eyebrow">Raised so far</div>
          <div style={{ fontFamily: "var(--num)", fontSize: 34, fontWeight: 700, color: "var(--give)", margin: "6px 0 16px" }}>{gbp(c.raised)}</div>
          <div className="eyebrow" style={{ marginBottom: 8 }}>One-off donation</div>
          <p style={{ fontSize: 13, color: "var(--ink-soft)", marginBottom: 10 }}>Independent of gameplay — 100% passed on.</p>
          <Field label="Amount (£)"><input type="number" min="1" value={amt} onChange={(e) => setAmt(e.target.value)} /></Field>
          {err && <p style={{ color: "var(--coral-deep)", fontSize: 13, marginBottom: 8 }}>{err}</p>}
          <button className="btn btn-cta" style={{ width: "100%", justifyContent: "center" }} onClick={() => setErr(donate(c.id, amt))}>Donate {amt && gbp(Number(amt) || 0)}</button>
          {!me && <p style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 8 }}>You can donate as a guest — subscribing also funds this cause monthly.</p>}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------ DRAWS PUBLIC ------------------------------ */
function DrawsPublic({ db, go }) {
  const pool = computePool(db);
  return (
    <div className="wrap" style={{ padding: "56px 22px" }}>
      <div className="eyebrow">Monthly draws</div>
      <h1 className="disp" style={{ fontSize: 42, margin: "10px 0 8px" }}>How the draw works.</h1>
      <p style={{ maxWidth: 640, color: "var(--ink-soft)", marginBottom: 28 }}>
        Once a month, five numbers between 1 and 45 are drawn — either a standard lottery-style random draw, or an algorithm weighted by the most and least frequent member scores. Your five stored Stableford scores are your ticket. Ties in a tier split the prize equally, and an unclaimed 5-match jackpot rolls into next month's pool.
      </p>
      <div className="card" style={{ padding: 24, marginBottom: 30, maxWidth: 640 }}>
        <div className="eyebrow" style={{ marginBottom: 10 }}>{monthLabel()} pool · {gbp(pool)} · draw on {endOfMonth()}</div>
        <SplitBar />
      </div>
      <h2 className="disp" style={{ fontSize: 26, marginBottom: 16 }}>Past results</h2>
      {db.draws.filter((d) => d.status === "published").map((d) => (
        <div key={d.id} className="card" style={{ padding: 22, marginBottom: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
            <div>
              <h3 className="disp" style={{ fontSize: 20 }}>{d.month}</h3>
              <div style={{ fontSize: 13, color: "var(--ink-soft)" }}>Pool {gbp(d.pool)} · {d.logic === "random" ? "Random draw" : "Weighted algorithm"} · published {d.publishedOn}</div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>{d.numbers.map((n) => <Coin key={n} n={n} sm />)}</div>
          </div>
          <div style={{ display: "flex", gap: 18, marginTop: 14, flexWrap: "wrap", fontSize: 13.5 }}>
            {[5, 4, 3].map((t) => (
              <span key={t}>
                <b>{t}-match:</b> {d.tiers[t].winners.length ? `${d.tiers[t].winners.length} winner${d.tiers[t].winners.length > 1 ? "s" : ""} · ${gbp(d.tiers[t].amount / d.tiers[t].winners.length)} each` : t === 5 ? `no winner — ${gbp(d.tiers[t].amount)} rolled over` : "no winners"}
              </span>
            ))}
          </div>
        </div>
      ))}
      <button className="btn btn-cta" style={{ marginTop: 8 }} onClick={() => go("auth", { mode: "signup" })}>Get your ticket — subscribe</button>
    </div>
  );
}

/* --------------------------------- AUTH ---------------------------------- */
function Auth({ login, signup, mode: initial }) {
  const [mode, setMode] = useState(initial);
  const [f, setF] = useState({ name: "", email: "", pass: "" });
  const [err, setErr] = useState(null);
  const submit = () => {
    if (!f.email || !f.pass || (mode === "signup" && !f.name)) return setErr("Fill in every field to continue.");
    setErr(mode === "login" ? login(f.email, f.pass) : signup(f.name, f.email, f.pass));
  };
  return (
    <div className="wrap" style={{ padding: "70px 22px", display: "flex", justifyContent: "center" }}>
      <div className="card fadeup" style={{ padding: 32, width: 420 }}>
        <div className="eyebrow">{mode === "login" ? "Welcome back" : "Create account"}</div>
        <h1 className="disp" style={{ fontSize: 30, margin: "8px 0 18px" }}>{mode === "login" ? "Log in." : "Join the loop."}</h1>
        {mode === "signup" && <Field label="Full name"><input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Jordan Smith" /></Field>}
        <Field label="Email"><input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="you@club.com" /></Field>
        <Field label="Password"><input type="password" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} onKeyDown={(e) => e.key === "Enter" && submit()} placeholder="••••••••" /></Field>
        {err && <p style={{ color: "var(--coral-deep)", fontSize: 13.5, marginBottom: 10 }}>{err}</p>}
        <button className="btn btn-cta" style={{ width: "100%", justifyContent: "center" }} onClick={submit}>{mode === "login" ? "Log in" : "Create account"}</button>
        <button className="btn btn-ghost btn-sm" style={{ width: "100%", justifyContent: "center", marginTop: 10 }} onClick={() => { setMode(mode === "login" ? "signup" : "login"); setErr(null); }}>
          {mode === "login" ? "New here? Create an account" : "Already a member? Log in"}
        </button>
        <div style={{ marginTop: 18, fontSize: 12.5, color: "var(--ink-soft)", background: "var(--paper)", borderRadius: 12, padding: 12 }}>
          <b>Demo accounts</b><br />Member: alex@demo.com / demo<br />Admin: admin@playgive.win / admin
        </div>
      </div>
    </div>
  );
}

/* -------------------------------- ONBOARD -------------------------------- */
function Onboard({ db, me, subscribe }) {
  const [step, setStep] = useState(1);
  const [charityId, setCharityId] = useState(db.charities[0].id);
  const [pct, setPct] = useState(MIN_CHARITY_PCT);
  const [plan, setPlan] = useState("monthly");
  const [card, setCard] = useState({ num: "", exp: "", cvc: "" });
  const [err, setErr] = useState(null);
  const c = db.charities.find((x) => x.id === charityId);
  const pay = () => {
    if (card.num.replace(/\s/g, "").length < 12 || !card.exp || card.cvc.length < 3) return setErr("Enter a valid card number, expiry and CVC. (Any test values work in this demo.)");
    subscribe(plan, charityId, pct);
  };
  return (
    <div className="wrap" style={{ padding: "56px 22px", maxWidth: 760 }}>
      <div className="eyebrow">Step {step} of 3</div>
      <h1 className="disp" style={{ fontSize: 34, margin: "8px 0 24px" }}>
        {step === 1 ? "Pick your cause." : step === 2 ? "Pick your plan." : "Secure checkout."}
      </h1>
      {step === 1 && (
        <div>
          <div className="grid2">
            {db.charities.map((x) => (
              <button key={x.id} onClick={() => setCharityId(x.id)} className="card" style={{ padding: 18, textAlign: "left", border: charityId === x.id ? "2px solid var(--coral)" : "1px solid var(--line)", background: "#fff" }}>
                <div style={{ fontSize: 30 }}>{x.emoji}</div>
                <b className="disp" style={{ fontSize: 17 }}>{x.name}</b>
                <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>{x.tagline}</p>
              </button>
            ))}
          </div>
          <div className="card" style={{ padding: 20, marginTop: 18 }}>
            <Field label={`Contribution: ${pct}% of your subscription (minimum ${MIN_CHARITY_PCT}%)`}>
              <input type="range" min={MIN_CHARITY_PCT} max={50} value={pct} onChange={(e) => setPct(Number(e.target.value))} />
            </Field>
            <p style={{ fontSize: 13.5, color: "var(--ink-soft)" }}>You can raise this any time from your dashboard, or make one-off donations outside gameplay.</p>
          </div>
          <button className="btn btn-cta" style={{ marginTop: 20 }} onClick={() => setStep(2)}>Continue with {c.name} →</button>
        </div>
      )}
      {step === 2 && (
        <div>
          <div className="grid2">
            {Object.values(PLANS).map((p) => (
              <button key={p.id} onClick={() => setPlan(p.id)} className="card" style={{ padding: 22, textAlign: "left", border: plan === p.id ? "2px solid var(--coral)" : "1px solid var(--line)", background: "#fff" }}>
                <div style={{ display: "flex", justifyContent: "space-between" }}><b className="disp" style={{ fontSize: 19 }}>{p.label}</b>{p.note && <span className="tag tag-gold">{p.note}</span>}</div>
                <div style={{ fontFamily: "var(--num)", fontSize: 30, fontWeight: 700, margin: "6px 0" }}>{gbp(p.price)}<span style={{ fontSize: 14, fontWeight: 500 }}>{p.per}</span></div>
                <p style={{ fontSize: 13, color: "var(--ink-soft)" }}>{pct}% ({gbp(p.price * pct / 100)}) to {c.name} · {Math.round(POOL_PCT * 100)}% to the prize pool</p>
              </button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
            <button className="btn btn-ghost" onClick={() => setStep(1)}>← Back</button>
            <button className="btn btn-cta" onClick={() => setStep(3)}>Continue to payment →</button>
          </div>
        </div>
      )}
      {step === 3 && (
        <div className="card" style={{ padding: 26, maxWidth: 480 }}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 16, fontSize: 14.5 }}>
            <span>{PLANS[plan].label} plan · {c.name} at {pct}%</span><b>{gbp(PLANS[plan].price)}</b>
          </div>
          <Field label="Card number"><input placeholder="4242 4242 4242 4242" value={card.num} onChange={(e) => setCard({ ...card, num: e.target.value })} /></Field>
          <div className="grid2">
            <Field label="Expiry"><input placeholder="12/28" value={card.exp} onChange={(e) => setCard({ ...card, exp: e.target.value })} /></Field>
            <Field label="CVC"><input placeholder="123" value={card.cvc} onChange={(e) => setCard({ ...card, cvc: e.target.value })} /></Field>
          </div>
          {err && <p style={{ color: "var(--coral-deep)", fontSize: 13.5, marginBottom: 10 }}>{err}</p>}
          <button className="btn btn-cta" style={{ width: "100%", justifyContent: "center" }} onClick={pay}>Pay {gbp(PLANS[plan].price)} securely</button>
          <p style={{ fontSize: 12, color: "var(--ink-soft)", marginTop: 10 }}>🔒 Simulated PCI-compliant gateway (Stripe-equivalent). No real charge is made.</p>
          <button className="btn btn-ghost btn-sm" style={{ marginTop: 10 }} onClick={() => setStep(2)}>← Back</button>
        </div>
      )}
    </div>
  );
}

/* ------------------------------- DASHBOARD ------------------------------- */
function Dashboard({ db, me, status, go, addScore, editScore, delScore, setCharity, donate, cancelSub, renewSub, uploadProof }) {
  const c = db.charities.find((x) => x.id === me.charityId);
  const [sf, setSf] = useState({ date: todayISO(), points: "" });
  const [sErr, setSErr] = useState(null);
  const [editing, setEditing] = useState(null); const [editVal, setEditVal] = useState("");
  const [pctDraft, setPctDraft] = useState(me.charityPct);
  const [charDraft, setCharDraft] = useState(me.charityId || db.charities[0].id);
  const [donAmt, setDonAmt] = useState("5"); const [cErr, setCErr] = useState(null);
  const fileRefs = useRef({});
  const published = db.draws.filter((d) => d.status === "published");
  const totalWon = me.winnings.reduce((s, w) => s + (w.verification !== "rejected" ? w.amount : 0), 0);

  /* Restricted access gate — real-time subscription check */
  if (status !== "active") return (
    <div className="wrap" style={{ padding: "70px 22px", maxWidth: 620 }}>
      <div className="card fadeup" style={{ padding: 32, textAlign: "center" }}>
        <div style={{ fontSize: 44 }}>⛔</div>
        <h1 className="disp" style={{ fontSize: 30, margin: "10px 0" }}>No pay, no play.</h1>
        <p style={{ color: "var(--ink-soft)", marginBottom: 6 }}>Your subscription is <b>{status === "none" ? "not set up yet" : status}</b>, so member features are locked.</p>
        <p style={{ color: "var(--ink-soft)", marginBottom: 22 }}>Reactivate to unlock score entry, the {monthLabel()} draw and your winnings history.</p>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          {status === "none"
            ? <button className="btn btn-cta" onClick={() => go("onboard")}>Set up my subscription</button>
            : <>
                <button className="btn btn-cta" onClick={() => renewSub("monthly")}>Renew monthly · {gbp(PLANS.monthly.price)}</button>
                <button className="btn btn-ink" onClick={() => renewSub("yearly")}>Renew yearly · {gbp(PLANS.yearly.price)}</button>
              </>}
          <button className="btn btn-ghost" onClick={() => go("charities")}>Browse charities</button>
        </div>
      </div>
    </div>
  );

  const submitScore = () => { const e = addScore(sf.date, sf.points); setSErr(e); if (!e) setSf({ date: todayISO(), points: "" }); };
  return (
    <div className="wrap" style={{ padding: "44px 22px" }}>
      <div className="eyebrow">Member dashboard</div>
      <h1 className="disp" style={{ fontSize: 36, margin: "8px 0 24px" }}>Hello, {me.name.split(" ")[0]}.</h1>
      <div className="grid2">

        {/* 1 · Subscription status */}
        <div className="card fadeup" style={{ padding: 22 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 className="disp" style={{ fontSize: 20 }}>Subscription</h2><StatusTag s={status} />
          </div>
          <p style={{ fontSize: 14.5, color: "var(--ink-soft)", margin: "10px 0 4px" }}>
            {PLANS[me.subscription.plan].label} plan · {gbp(PLANS[me.subscription.plan].price)}{PLANS[me.subscription.plan].per}
          </p>
          <p style={{ fontSize: 14.5 }}>Renews on <b>{me.subscription.renewsOn}</b></p>
          <button className="btn btn-ghost btn-sm" style={{ marginTop: 14 }} onClick={cancelSub}>Cancel subscription</button>
        </div>

        {/* 4 · Participation summary */}
        <div className="card fadeup" style={{ padding: 22 }}>
          <h2 className="disp" style={{ fontSize: 20 }}>Draw participation</h2>
          <p style={{ fontSize: 14.5, margin: "10px 0 4px" }}>Draws entered: <b>{published.length ? published.length : 0}</b> · Next draw: <b>{endOfMonth()}</b></p>
          {eligible(me)
            ? <p style={{ fontSize: 14.5, color: "var(--give)" }}>✓ Your 5 scores are your ticket for {monthLabel()}.</p>
            : <p style={{ fontSize: 14.5, color: "#B93317" }}>Enter {5 - me.scores.length} more score{5 - me.scores.length !== 1 ? "s" : ""} to be eligible for this month's draw.</p>}
          <div style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
            {me.scores.map((s) => <Coin key={s.id} n={s.points} sm />)}
            {Array.from({ length: Math.max(0, 5 - me.scores.length) }).map((_, i) => <div key={i} className="coin sm" style={{ opacity: .3 }}>?</div>)}
          </div>
        </div>

        {/* 2 · Score entry & edit */}
        <div className="card fadeup" style={{ padding: 22 }}>
          <h2 className="disp" style={{ fontSize: 20 }}>My scores <span style={{ fontSize: 13, color: "var(--ink-soft)", fontFamily: "var(--body)", fontWeight: 400 }}>· latest five, newest first</span></h2>
          <div style={{ display: "flex", gap: 10, margin: "14px 0", alignItems: "end", flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 140 }}><Field label="Round date"><input type="date" max={todayISO()} value={sf.date} onChange={(e) => setSf({ ...sf, date: e.target.value })} /></Field></div>
            <div style={{ width: 130 }}><Field label="Points (1–45)"><input type="number" min="1" max="45" value={sf.points} onChange={(e) => setSf({ ...sf, points: e.target.value })} onKeyDown={(e) => e.key === "Enter" && submitScore()} /></Field></div>
            <button className="btn btn-ink btn-sm" style={{ marginBottom: 14 }} onClick={submitScore}>Add score</button>
          </div>
          {sErr && <p style={{ color: "var(--coral-deep)", fontSize: 13.5, marginBottom: 8 }}>{sErr}</p>}
          {me.scores.length === 0 && <p style={{ fontSize: 14, color: "var(--ink-soft)" }}>No rounds yet — log your first Stableford score to start building your ticket.</p>}
          {me.scores.map((s) => (
            <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "9px 0", borderBottom: "1px solid var(--line)" }}>
              <span style={{ fontFamily: "var(--num)", fontSize: 13, color: "var(--ink-soft)", width: 96 }}>{s.date}</span>
              {editing === s.id
                ? <>
                    <input type="number" min="1" max="45" value={editVal} onChange={(e) => setEditVal(e.target.value)} style={{ width: 80, padding: "6px 10px" }} />
                    <button className="btn btn-ink btn-sm" onClick={() => { const e = editScore(s.id, editVal); setSErr(e); if (!e) setEditing(null); }}>Save</button>
                    <button className="btn btn-ghost btn-sm" onClick={() => setEditing(null)}>Cancel</button>
                  </>
                : <>
                    <b style={{ fontFamily: "var(--num)", fontSize: 18, flex: 1 }}>{s.points} pts</b>
                    <button className="btn btn-ghost btn-sm" onClick={() => { setEditing(s.id); setEditVal(String(s.points)); }}>Edit</button>
                    <button className="btn btn-ghost btn-sm" style={{ color: "#B93317" }} onClick={() => delScore(s.id)}>Delete</button>
                  </>}
            </div>
          ))}
          <p style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 10 }}>One entry per date. Adding a sixth score automatically replaces your oldest.</p>
        </div>

        {/* 3 · Charity module */}
        <div className="card fadeup" style={{ padding: 22 }}>
          <h2 className="disp" style={{ fontSize: 20 }}>My giving</h2>
          <p style={{ fontSize: 14.5, margin: "8px 0 12px" }}>Currently supporting <b>{c ? `${c.name} ${c.emoji}` : "—"}</b> with <b>{me.charityPct}%</b> of your fee ({gbp(PLANS[me.subscription.plan].price * me.charityPct / 100)}{PLANS[me.subscription.plan].per}).</p>
          <Field label="Change charity">
            <select value={charDraft} onChange={(e) => setCharDraft(e.target.value)}>{db.charities.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          </Field>
          <Field label={`Contribution: ${pctDraft}% (min ${MIN_CHARITY_PCT}%)`}>
            <input type="range" min={MIN_CHARITY_PCT} max={50} value={pctDraft} onChange={(e) => setPctDraft(Number(e.target.value))} />
          </Field>
          <button className="btn btn-ink btn-sm" onClick={() => setCErr(setCharity(charDraft, pctDraft))}>Save preferences</button>
          <div style={{ borderTop: "1px solid var(--line)", marginTop: 16, paddingTop: 14 }}>
            <div className="eyebrow" style={{ marginBottom: 8 }}>One-off donation (outside gameplay)</div>
            <div style={{ display: "flex", gap: 10 }}>
              <input type="number" min="1" value={donAmt} onChange={(e) => setDonAmt(e.target.value)} style={{ width: 110 }} />
              <button className="btn btn-cta btn-sm" onClick={() => setCErr(donate(charDraft, donAmt))}>Donate</button>
            </div>
            {cErr && <p style={{ color: "var(--coral-deep)", fontSize: 13, marginTop: 8 }}>{cErr}</p>}
          </div>
        </div>

        {/* 5 · Winnings + verification */}
        <div className="card fadeup" style={{ padding: 22, gridColumn: "1 / -1" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
            <h2 className="disp" style={{ fontSize: 20 }}>Winnings & verification</h2>
            <span style={{ fontFamily: "var(--num)", fontWeight: 700, color: "var(--give)", fontSize: 18 }}>Total won: {gbp(totalWon)}</span>
          </div>
          {me.winnings.length === 0 && <p style={{ fontSize: 14, color: "var(--ink-soft)", marginTop: 10 }}>No wins yet — every month is a fresh draw. Keep your five scores current.</p>}
          {me.winnings.length > 0 && (
            <table className="tbl" style={{ marginTop: 12 }}>
              <thead><tr><th>Draw</th><th>Tier</th><th>Amount</th><th>Verification</th><th>Payment</th><th>Proof</th></tr></thead>
              <tbody>{me.winnings.map((w) => (
                <tr key={w.id}>
                  <td>{w.month}</td>
                  <td><span className="tag tag-plum">{w.tier}-match</span></td>
                  <td style={{ fontFamily: "var(--num)", fontWeight: 700 }}>{gbp(w.amount)}</td>
                  <td><span className={`tag ${w.verification === "approved" ? "tag-green" : w.verification === "rejected" ? "tag-red" : "tag-gold"}`}>{w.verification}</span></td>
                  <td><span className={`tag ${w.payment === "Paid" ? "tag-green" : "tag-gold"}`}>{w.payment}</span></td>
                  <td>
                    {w.verification === "awaiting proof"
                      ? <>
                          <input type="file" accept="image/*" style={{ display: "none" }} ref={(el) => (fileRefs.current[w.id] = el)} onChange={(e) => e.target.files[0] && uploadProof(w.id, e.target.files[0])} />
                          <button className="btn btn-cta btn-sm" onClick={() => fileRefs.current[w.id]?.click()}>Upload screenshot</button>
                        </>
                      : <span style={{ fontSize: 13, color: "var(--ink-soft)" }}>{w.proofName || "—"}</span>}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          )}
          <p style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 10 }}>Verification applies to winners only: upload a screenshot of your scores from your golf platform, an admin approves it, and payment moves from Pending to Paid.</p>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------- ADMIN ---------------------------------- */
function Admin({ db, mut, notify, simulate, publish, verify, pay }) {
  const [tab, setTab] = useState("draws");
  return (
    <div className="wrap" style={{ padding: "44px 22px" }}>
      <div className="eyebrow">Administrator cockpit</div>
      <h1 className="disp" style={{ fontSize: 36, margin: "8px 0 20px" }}>Run the engine.</h1>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 24, background: "#fff", border: "1px solid var(--line)", borderRadius: 999, padding: 6, width: "fit-content" }}>
        {[["draws", "Draws"], ["users", "Users"], ["charities", "Charities"], ["winners", "Winners"], ["reports", "Reports"]].map(([k, l]) =>
          <button key={k} className={`admtab ${tab === k ? "on" : ""}`} onClick={() => setTab(k)}>{l}</button>)}
      </div>
      {tab === "draws" && <AdmDraws db={db} simulate={simulate} publish={publish} />}
      {tab === "users" && <AdmUsers db={db} mut={mut} notify={notify} />}
      {tab === "charities" && <AdmCharities db={db} mut={mut} notify={notify} />}
      {tab === "winners" && <AdmWinners db={db} verify={verify} pay={pay} />}
      {tab === "reports" && <AdmReports db={db} />}
    </div>
  );
}

function AdmDraws({ db, simulate, publish }) {
  const [logic, setLogic] = useState("random");
  const sim = db.pendingSim;
  const pool = computePool(db);
  return (
    <div className="grid2">
      <div className="card" style={{ padding: 22 }}>
        <h2 className="disp" style={{ fontSize: 20, marginBottom: 12 }}>{monthLabel()} draw</h2>
        <p style={{ fontSize: 14, color: "var(--ink-soft)", marginBottom: 14 }}>
          Live pool <b style={{ color: "var(--ink)" }}>{gbp(pool)}</b> (incl. {gbp(db.jackpotCarry)} jackpot carry) · {activeSubs(db).filter(eligible).length} eligible entrants · cadence: once per month.
        </p>
        <Field label="Draw logic">
          <select value={logic} onChange={(e) => setLogic(e.target.value)}>
            <option value="random">Random — standard lottery-style</option>
            <option value="algorithm">Algorithmic — weighted by most & least frequent member scores</option>
          </select>
        </Field>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <button className="btn btn-ink btn-sm" onClick={() => simulate(logic)}>{sim ? "Re-run simulation" : "Run simulation"}</button>
          <button className="btn btn-cta btn-sm" disabled={!sim} style={{ opacity: sim ? 1 : .45 }} onClick={publish}>Publish official results</button>
        </div>
        <p style={{ fontSize: 12.5, color: "var(--ink-soft)", marginTop: 12 }}>Simulation is a pre-analysis only — nothing is committed or emailed until you publish.</p>
      </div>
      <div className="card" style={{ padding: 22 }}>
        <h2 className="disp" style={{ fontSize: 20, marginBottom: 12 }}>Pre-analysis</h2>
        {!sim && <p style={{ fontSize: 14, color: "var(--ink-soft)" }}>Run a simulation to preview drawn numbers, tier winners and prize splits before going live.</p>}
        {sim && (
          <div>
            <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>{sim.numbers.map((n) => <Coin key={n} n={n} sm />)}</div>
            <table className="tbl"><thead><tr><th>Tier</th><th>Share</th><th>Winners</th><th>Prize each</th></tr></thead><tbody>
              {[5, 4, 3].map((t) => (
                <tr key={t}>
                  <td>{t}-match</td>
                  <td>{Math.round(TIER_SHARE[t] * 100)}% · {gbp(sim.analysis.tiers[t].amount)}</td>
                  <td>{sim.analysis.tiers[t].winners.length ? sim.analysis.tiers[t].winners.map((w) => db.users.find((u) => u.id === w)?.name).join(", ") : t === 5 ? "None → jackpot rolls over" : "None"}</td>
                  <td style={{ fontFamily: "var(--num)" }}>{sim.analysis.tiers[t].winners.length ? gbp(sim.analysis.tiers[t].each) : "—"}</td>
                </tr>
              ))}
            </tbody></table>
          </div>
        )}
      </div>
      <div className="card" style={{ padding: 22, gridColumn: "1 / -1" }}>
        <h2 className="disp" style={{ fontSize: 20, marginBottom: 12 }}>Published draws</h2>
        <table className="tbl"><thead><tr><th>Month</th><th>Numbers</th><th>Logic</th><th>Pool</th><th>5 / 4 / 3 winners</th><th>Rolled over</th></tr></thead><tbody>
          {db.draws.map((d) => (
            <tr key={d.id}>
              <td>{d.month}</td>
              <td style={{ fontFamily: "var(--num)", fontWeight: 700 }}>{d.numbers.join(" · ")}</td>
              <td>{d.logic}</td>
              <td>{gbp(d.pool)}</td>
              <td>{d.tiers[5].winners.length} / {d.tiers[4].winners.length} / {d.tiers[3].winners.length}</td>
              <td>{d.rolledOver ? gbp(d.rolledOver) : "—"}</td>
            </tr>
          ))}
        </tbody></table>
      </div>
    </div>
  );
}

function AdmUsers({ db, mut, notify }) {
  const [open, setOpen] = useState(null);
  const members = db.users.filter((u) => u.role === "member");
  const toggleSub = (u) => mut((d) => {
    const x = d.users.find((y) => y.id === u.id);
    if (!x.subscription) { const r = new Date(); r.setMonth(r.getMonth() + 1); x.subscription = { plan: "monthly", status: "active", startedAt: todayISO(), renewsOn: r.toISOString().slice(0, 10) }; }
    else x.subscription.status = x.subscription.status === "cancelled" ? "active" : "cancelled";
  }) || notify("Subscription updated.");
  const editPts = (uId, sId, v) => { const p = Number(v); if (Number.isInteger(p) && p >= 1 && p <= 45) mut((d) => { d.users.find((x) => x.id === uId).scores.find((s) => s.id === sId).points = p; }); };
  return (
    <div className="card" style={{ padding: 22 }}>
      <h2 className="disp" style={{ fontSize: 20, marginBottom: 12 }}>User management</h2>
      <table className="tbl"><thead><tr><th>Member</th><th>Plan</th><th>Status</th><th>Charity</th><th>Scores</th><th></th></tr></thead><tbody>
        {members.map((u) => (
          <React.Fragment key={u.id}>
            <tr>
              <td><b>{u.name}</b><br /><span style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>{u.email}</span></td>
              <td>{u.subscription ? PLANS[u.subscription.plan].label : "—"}</td>
              <td><StatusTag s={effStatus(u)} /></td>
              <td style={{ fontSize: 13.5 }}>{db.charities.find((c) => c.id === u.charityId)?.name || "—"} · {u.charityPct}%</td>
              <td style={{ fontFamily: "var(--num)" }}>{u.scores.map((s) => s.points).join(", ") || "—"}</td>
              <td style={{ whiteSpace: "nowrap" }}>
                <button className="btn btn-ghost btn-sm" onClick={() => setOpen(open === u.id ? null : u.id)}>{open === u.id ? "Close" : "Edit"}</button>{" "}
                <button className="btn btn-ink btn-sm" onClick={() => toggleSub(u)}>{effStatus(u) === "active" ? "Cancel sub" : "Activate sub"}</button>
              </td>
            </tr>
            {open === u.id && (
              <tr><td colSpan={6} style={{ background: "var(--paper)" }}>
                <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "start", padding: "6px 0" }}>
                  <div style={{ minWidth: 220 }}>
                    <Field label="Name"><input defaultValue={u.name} onBlur={(e) => mut((d) => { d.users.find((x) => x.id === u.id).name = e.target.value; })} /></Field>
                  </div>
                  <div>
                    <label style={{ fontSize: 13, fontWeight: 600, color: "var(--ink-soft)", display: "block", marginBottom: 6 }}>Edit golf scores (1–45)</label>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {u.scores.map((s) => (
                        <div key={s.id} style={{ textAlign: "center" }}>
                          <input type="number" min="1" max="45" defaultValue={s.points} style={{ width: 70, padding: "7px 8px" }} onBlur={(e) => editPts(u.id, s.id, e.target.value)} />
                          <div style={{ fontSize: 10.5, fontFamily: "var(--num)", color: "var(--ink-soft)", marginTop: 3 }}>{s.date}</div>
                        </div>
                      ))}
                      {!u.scores.length && <span style={{ fontSize: 13, color: "var(--ink-soft)" }}>No scores logged.</span>}
                    </div>
                  </div>
                </div>
              </td></tr>
            )}
          </React.Fragment>
        ))}
      </tbody></table>
    </div>
  );
}

function AdmCharities({ db, mut, notify }) {
  const empty = { name: "", tagline: "", description: "", category: "Community", emoji: "💚", grad: "sea", events: "", featured: false };
  const [form, setForm] = useState(null); // {id?...}
  const save = () => {
    if (!form.name) return notify("A charity needs a name.");
    mut((d) => {
      const events = form.events.split(",").map((s) => s.trim()).filter(Boolean);
      if (form.featured) d.charities.forEach((c) => (c.featured = false));
      if (form.id) Object.assign(d.charities.find((c) => c.id === form.id), { ...form, events });
      else d.charities.push({ ...form, id: uid(), events, raised: 0 });
    });
    notify(form.id ? "Charity updated." : "Charity added."); setForm(null);
  };
  return (
    <div className="card" style={{ padding: 22 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
        <h2 className="disp" style={{ fontSize: 20 }}>Charity management</h2>
        <button className="btn btn-cta btn-sm" onClick={() => setForm({ ...empty })}>+ Add charity</button>
      </div>
      <table className="tbl"><thead><tr><th>Charity</th><th>Category</th><th>Raised</th><th>Events</th><th></th></tr></thead><tbody>
        {db.charities.map((c) => (
          <tr key={c.id}>
            <td>{c.emoji} <b>{c.name}</b> {c.featured && <span className="tag tag-gold">Spotlight</span>}</td>
            <td>{c.category}</td>
            <td style={{ fontFamily: "var(--num)" }}>{gbp(c.raised)}</td>
            <td style={{ fontSize: 13 }}>{c.events.length}</td>
            <td style={{ whiteSpace: "nowrap" }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setForm({ ...c, events: c.events.join(", ") })}>Edit</button>{" "}
              <button className="btn btn-ghost btn-sm" style={{ color: "#B93317" }} onClick={() => { mut((d) => { d.charities = d.charities.filter((x) => x.id !== c.id); }); notify("Charity deleted."); }}>Delete</button>
            </td>
          </tr>
        ))}
      </tbody></table>
      {form && (
        <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && setForm(null)}>
          <div className="modal">
            <h3 className="disp" style={{ fontSize: 22, marginBottom: 16 }}>{form.id ? "Edit charity" : "Add charity"}</h3>
            <Field label="Name"><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <div className="grid2">
              <Field label="Emoji"><input value={form.emoji} onChange={(e) => setForm({ ...form, emoji: e.target.value })} /></Field>
              <Field label="Category"><input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></Field>
            </div>
            <Field label="Tagline"><input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} /></Field>
            <Field label="Description"><textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <Field label="Events (comma-separated)"><input value={form.events} onChange={(e) => setForm({ ...form, events: e.target.value })} placeholder="Charity Golf Day — 21 Aug, …" /></Field>
            <div className="grid2">
              <Field label="Card colour">
                <select value={form.grad} onChange={(e) => setForm({ ...form, grad: e.target.value })}>{Object.keys(GRADS).map((g) => <option key={g}>{g}</option>)}</select>
              </Field>
              <Field label="Homepage spotlight">
                <select value={form.featured ? "yes" : "no"} onChange={(e) => setForm({ ...form, featured: e.target.value === "yes" })}><option value="no">No</option><option value="yes">Yes — feature this charity</option></select>
              </Field>
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
              <button className="btn btn-cta" onClick={save}>Save charity</button>
              <button className="btn btn-ghost" onClick={() => setForm(null)}>Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AdmWinners({ db, verify, pay }) {
  const rows = db.users.flatMap((u) => u.winnings.map((w) => ({ u, w })));
  const [proof, setProof] = useState(null);
  return (
    <div className="card" style={{ padding: 22 }}>
      <h2 className="disp" style={{ fontSize: 20, marginBottom: 12 }}>Winners management</h2>
      {!rows.length && <p style={{ fontSize: 14, color: "var(--ink-soft)" }}>No winners yet — publish a draw from the Draws tab.</p>}
      {rows.length > 0 && (
        <table className="tbl"><thead><tr><th>Winner</th><th>Draw</th><th>Tier</th><th>Amount</th><th>Proof</th><th>Verification</th><th>Payment</th><th>Actions</th></tr></thead><tbody>
          {rows.map(({ u, w }) => (
            <tr key={w.id}>
              <td><b>{u.name}</b></td><td>{w.month}</td>
              <td><span className="tag tag-plum">{w.tier}-match</span></td>
              <td style={{ fontFamily: "var(--num)", fontWeight: 700 }}>{gbp(w.amount)}</td>
              <td>{w.proofName ? <button className="btn btn-ghost btn-sm" onClick={() => setProof(w)}>View</button> : <span style={{ fontSize: 13, color: "var(--ink-soft)" }}>awaiting</span>}</td>
              <td><span className={`tag ${w.verification === "approved" ? "tag-green" : w.verification === "rejected" ? "tag-red" : "tag-gold"}`}>{w.verification}</span></td>
              <td><span className={`tag ${w.payment === "Paid" ? "tag-green" : "tag-gold"}`}>{w.payment}</span></td>
              <td style={{ whiteSpace: "nowrap" }}>
                {w.verification === "under review" && <>
                  <button className="btn btn-ink btn-sm" onClick={() => verify(u.id, w.id, true)}>Approve</button>{" "}
                  <button className="btn btn-ghost btn-sm" style={{ color: "#B93317" }} onClick={() => verify(u.id, w.id, false)}>Reject</button>
                </>}
                {w.verification === "approved" && w.payment === "Pending" && <button className="btn btn-cta btn-sm" onClick={() => pay(u.id, w.id)}>Mark paid</button>}
                {(w.payment === "Paid" || w.verification === "rejected" || w.verification === "awaiting proof") && <span style={{ fontSize: 13, color: "var(--ink-soft)" }}>—</span>}
              </td>
            </tr>
          ))}
        </tbody></table>
      )}
      {proof && (
        <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && setProof(null)}>
          <div className="modal">
            <h3 className="disp" style={{ fontSize: 20, marginBottom: 12 }}>Proof · {proof.proofName}</h3>
            {proof.proofData ? <img src={proof.proofData} alt="Winner score proof" style={{ width: "100%", borderRadius: 12, border: "1px solid var(--line)" }} /> : <p style={{ fontSize: 14, color: "var(--ink-soft)" }}>File on record: {proof.proofName} (preview unavailable for seeded data).</p>}
            <button className="btn btn-ghost btn-sm" style={{ marginTop: 14 }} onClick={() => setProof(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

function AdmReports({ db }) {
  const members = db.users.filter((u) => u.role === "member");
  const act = activeSubs(db);
  const pool = computePool(db);
  const charityTotal = db.charities.reduce((s, c) => s + c.raised, 0);
  const allW = db.users.flatMap((u) => u.winnings);
  const paid = allW.filter((w) => w.payment === "Paid").reduce((s, w) => s + w.amount, 0);
  const Stat = ({ label, value, sub }) => (
    <div className="card" style={{ padding: 20 }}>
      <div className="eyebrow">{label}</div>
      <div style={{ fontFamily: "var(--num)", fontSize: 30, fontWeight: 700, margin: "6px 0 2px" }}>{value}</div>
      {sub && <div style={{ fontSize: 12.5, color: "var(--ink-soft)" }}>{sub}</div>}
    </div>
  );
  return (
    <div>
      <div className="grid3" style={{ marginBottom: 18 }}>
        <Stat label="Total users" value={members.length} sub={`${act.length} active subscriptions`} />
        <Stat label="Current prize pool" value={gbp(pool)} sub={`incl. ${gbp(db.jackpotCarry)} jackpot carry`} />
        <Stat label="Charity contributions" value={gbp(charityTotal)} sub="all causes, all time" />
      </div>
      <div className="grid3" style={{ marginBottom: 18 }}>
        <Stat label="Draws published" value={db.draws.filter((d) => d.status === "published").length} />
        <Stat label="Total winners" value={allW.length} sub={`${allW.filter((w) => w.payment === "Paid").length} paid out`} />
        <Stat label="Prizes paid" value={gbp(paid)} />
      </div>
      <div className="card" style={{ padding: 22 }}>
        <h2 className="disp" style={{ fontSize: 20, marginBottom: 12 }}>Charity contribution totals</h2>
        <table className="tbl"><thead><tr><th>Charity</th><th>Category</th><th>Raised</th><th>Members supporting</th></tr></thead><tbody>
          {db.charities.map((c) => (
            <tr key={c.id}>
              <td>{c.emoji} <b>{c.name}</b></td><td>{c.category}</td>
              <td style={{ fontFamily: "var(--num)", fontWeight: 700, color: "var(--give)" }}>{gbp(c.raised)}</td>
              <td>{members.filter((u) => u.charityId === c.id).length}</td>
            </tr>
          ))}
        </tbody></table>
      </div>
    </div>
  );
}

/* --------------------------- MAIL DRAWER / FOOTER -------------------------- */
function MailDrawer({ mail, close }) {
  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && close()}>
      <div className="modal" style={{ maxWidth: 520 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <h3 className="disp" style={{ fontSize: 22 }}>Email notifications <span style={{ fontSize: 13, fontFamily: "var(--body)", color: "var(--ink-soft)" }}>(simulated outbox)</span></h3>
          <button className="btn btn-ghost btn-sm" onClick={close}>Close</button>
        </div>
        {!mail.length && <p style={{ fontSize: 14, color: "var(--ink-soft)" }}>No emails sent yet. Draw results, winner alerts and system updates will appear here.</p>}
        {mail.map((m) => (
          <div key={m.id} style={{ borderBottom: "1px solid var(--line)", padding: "12px 0" }}>
            <div style={{ fontSize: 12, fontFamily: "var(--num)", color: "var(--ink-soft)" }}>To: {m.to} · {m.ts}</div>
            <b style={{ fontSize: 14.5 }}>{m.subject}</b>
            <p style={{ fontSize: 13.5, color: "var(--ink-soft)" }}>{m.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
function Footer({ go }) {
  return (
    <div style={{ background: "var(--ink)", color: "#B8B1CE", marginTop: 60 }}>
      <div className="wrap" style={{ padding: "40px 22px", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 20, alignItems: "center" }}>
        <div>
          <span className="disp" style={{ fontSize: 20, color: "#F6F4EF", fontWeight: 700 }}>Play.Give.<em style={{ color: "var(--coral)" }}>Win.</em></span>
          <p style={{ fontSize: 13 }}>Golf scores that give back. A Digital Heroes build brief · PRD v1.0.</p>
        </div>
        <div style={{ display: "flex", gap: 18, fontSize: 14 }}>
          <button className="navlink" style={{ color: "#B8B1CE" }} onClick={() => go("charities")}>Charities</button>
          <button className="navlink" style={{ color: "#B8B1CE" }} onClick={() => go("draws")}>Draws</button>
          <button className="navlink" style={{ color: "#B8B1CE" }} onClick={() => go("home")}>Membership</button>
        </div>
      </div>
    </div>
  );
}
