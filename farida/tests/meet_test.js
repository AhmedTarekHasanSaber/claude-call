// node farida/tests/meet_test.js: meeting mode (meet.js, build 85) on a clock of its own, with a pretend tablet around the real polyfills.js (the gate) and
// meet.js. He said, Dec 23: «لما ادوس دوسه طويله عالشاشه تدخل فال meeting mode بدل القلوب / تعرف اني فاجتماع / متعملش اي صوت تحت اي سبب / تشغل wisper و
// تسجل المحادثه بالكامل و تعملي summary بعد م الاجتماع يخلص». Kept here: the order (the gate → her mic closed → the recorder), every way it starts and ends,
// his words, her page loaded again in the middle, a mic he closed by hand, who is a child, the card and the page after it, and that not a word of a meeting
// gets into a log, an error or the tablet's memory. The last part is the real talk (engine_fake.js). How it looks, and that nothing sounds: meet_ui.js.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), A = path.join(__dirname, "..", "app", "src", "main", "assets"), SRC = (f) => fs.readFileSync(path.join(A, f), "utf8");
const bad = []; let n = 0; const ok = (x, t) => { n++; if (!x) bad.push(t); return !!x; }, same = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), t + ": " + JSON.stringify(a) + " instead of " + JSON.stringify(b));
const T0 = new Date(2026, 11, 23, 14, 0, 0).getTime(), ID1 = "a1b2c3d4e5f6", ID2 = "0f1e2d3c4b5a", ID3 = "00ff00ff00ff";
// a made-up meeting: every word of it is a secret of the house
const TALK = { id: ID1, at: T0 / 1000, ms: 42 * 60000, state: "done", title: "تجهيز المعرض السري", gist: "الجناح هيتبني أول الأسبوع", points: ["مساحة الجناح زادت", "<img src=x onerror=boom()>"], decisions: ["نبدأ الحجز يوم الأحد"],
  tasks: [{ who: "المبيعات", what: "قايمة المدعوين", when: "بكرة" }, { who: "", what: "سعر الورق", when: "" }, { who: "حد", what: "" }], dates: [], questions: ["مين هيقف هناك؟"], words: 900, left: 0, eta_s: null };
const SECRETS = [TALK.title, TALK.gist, TALK.points[0], TALK.decisions[0], "المدعوين", "سعر الورق", "المبيعات", "هيقف"];

// ---------------- a small page: enough of a document for meet.js
const VOID = /^(?:path|ellipse|stop|img|br)$/;
function dom() {
  const reg = []; function el(tag) {
    const cls = new Set(), kids = [], ev = {}; let own = "";
    const e = { tag: String(tag).toLowerCase(), id: "", kids, ev, attrs: {}, up: null, dataset: {}, scrollTop: 0, offsetWidth: 1, style: { setProperty(k, v) { this[k] = v; } },
      classList: { add: (...a) => a.forEach((x) => cls.add(x)), remove: (...a) => a.forEach((x) => cls.delete(x)), contains: (x) => cls.has(x), toggle: (x, v) => { v = v === undefined ? !cls.has(x) : !!v; if (v) cls.add(x); else cls.delete(x); return v; } },
      get className() { return [...cls].join(" "); }, set className(v) { cls.clear(); String(v).split(/\s+/).filter(Boolean).forEach((x) => cls.add(x)); },
      appendChild(x) { if (x.tag === "#frag") x.kids.splice(0).forEach((y) => e.appendChild(y)); else { if (x.up) x.up.kids.splice(x.up.kids.indexOf(x), 1); kids.push(x); x.up = e; } return x; },
      get childNodes() { return kids; }, get children() { return kids; }, get firstChild() { return kids[0] || null; }, get lastChild() { return kids[kids.length - 1] || null; },
      setAttribute(k, v) { e.attrs[k] = v; }, addEventListener: (k, f) => { (ev[k] = ev[k] || []).push(f); }, fire: (k, x) => (ev[k] || []).forEach((f) => f(x || {})), contains: (x) => { for (; x; x = x.up) if (x === e) return true; return false; },
      get textContent() { return own + kids.map((k) => k.textContent).join(" "); }, set textContent(v) { kids.splice(0).forEach((k) => { k.up = null; }); own = String(v); },
      set innerHTML(h) { kids.splice(0); own = ""; let at = e; for (const m of String(h).matchAll(/<(\/)?([a-zA-Z0-9]+)((?:\s[^>]*?)?)(\/)?>|([^<]+)/g)) {
        if (m[5]) { if (m[5].trim()) { const t = el("#t"); t.textContent = m[5]; at.appendChild(t); } continue; } if (m[1]) { at = at.up || e; continue; }
        const x = el(m[2]); for (const a of m[3].matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) { if (a[1] === "class") x.className = a[2]; else if (a[1] === "id") x.id = a[2]; else x.attrs[a[1]] = a[2]; } at.appendChild(x); if (!m[4] && !VOID.test(m[2])) at = x; } },
      all() { return kids.flatMap((k) => [k, ...k.all()]); }, is: (s) => (s[0] === "." ? cls.has(s.slice(1)) : s[0] === "#" ? e.id === s.slice(1) : e.tag === s),
      querySelectorAll(s) { return s.split(" ").reduce((from, one) => from.flatMap((x) => x.all().filter((y) => y.is(one))), [e]); }, querySelector(s) { return e.querySelectorAll(s)[0] || null; } };
    reg.push(e); return e;
  }
  return { el, reg };
}

/** the tablet: o.native = false (an older app), o.on = a meeting that is on while her page loads, o.ls = what the page kept, o.kids, o.ears = how long her mic takes to close (ms) */
function tablet(o) {
  o = Object.assign({ ears: 60, seq: [] }, o); const H = { t: o.t || T0, seq: o.seq, toast: [], log: [], errs: [], shown: [], ls: o.ls || new Map(), nas: o.nas || {}, asked: [], subs: {}, policy: [], emitted: [], fetches: 0 };
  const timers = new Map(); let ti = 0; const later = (f, ms) => { timers.set(++ti, { at: H.t + Math.max(0, +ms || 0), f }); return ti; }, every = (f, ms) => { timers.set(++ti, { at: H.t + ms, f, ms }); return ti; }, stop = (i) => { timers.delete(i); };
  H.run = async (ms) => { const end = H.t + ms; for (;;) { let id = 0, x = null; for (const [k, y] of timers) if (y.at <= end && (!x || y.at < x.at)) { x = y; id = k; } if (!x) break; H.t = Math.max(H.t, x.at); if (x.ms) x.at = H.t + x.ms; else timers.delete(id); x.f(); for (let i = 0; i < 4; i++) await null; } H.t = end; await new Promise((r) => setImmediate(r)); };
  const D = dom(), body = D.el("body"), face = D.el("canvas"); face.id = "face"; body.className = "face"; const win = {}; H.body = body; H.face = face;
  // ---- the native side: what it is asked, in order
  const N = H.N = { on: o.on ? Object.assign({ id: ID1, at: H.t / 1000 - 600, ms: 600000, spms: 300000, n: 24, up: 20 }, o.on) : null, last: o.last || null, id: ID1, start: "ok", stop: "ok", calls: [], del: [], again: [], reads: 0 };
  H.state = () => (N.on ? Object.assign({ on: 1, lvl: 0, sp: 0, mute: 1, err: "" }, N.on) : Object.assign({ on: 0 }, N.last ? { last: N.last } : {}));
  H.push = (x) => win.onMeet(Object.assign(H.state(), x || {}));
  const native = { log: (l) => H.log.push(l), camsClose: () => H.seq.push("cams"), meetState: () => { N.reads++; return N.broken || JSON.stringify(H.state()); }, meetDel: (id) => N.del.push(id), meetAgain: (x) => N.again.push(x),
    meetStart: (by) => { H.seq.push("start " + by + " (ears " + win.Ears.state + ", asleep " + win.FaridaAsleep + ")"); N.calls.push("start " + by); if (N.start === "ok") N.on = { id: N.id, at: H.t / 1000, ms: 0, spms: 0, n: 0, up: 0 }; return N.start; },
    meetStop: (why) => { N.calls.push("stop " + why); if (N.stop === "ok") { H.over(why); later(() => win.onMeet(JSON.stringify(H.state())), 80); } return N.stop; } };
  if (o.native === false) for (const k of ["meetStart", "meetStop", "meetState", "meetDel"]) delete native[k];
  /** it is over at the native side */
  H.over = (why, ms) => { const m = N.on || {}; N.last = { id: m.id, at: m.at, ms: ms == null ? m.ms || H.t - m.at * 1000 : ms, why, n: m.n || 0, up: m.up || 0 }; N.on = null; };
  Object.assign(win, { console: { log() {}, warn() {} }, setTimeout: later, clearTimeout: stop, setInterval: every, clearInterval: stop, innerWidth: 1280, innerHeight: 800, PH: {}, toast: (t) => H.toast.push(t), FaridaNative: native,
    localStorage: { getItem: (k) => (H.ls.has(k) ? H.ls.get(k) : null), setItem: (k, v) => { H.ls.set(k, String(v)); } }, document: { body, head: D.el("head"), createElement: D.el, createDocumentFragment: () => D.el("#frag") },
    addEventListener: (k, f) => { (H.subs[k] = H.subs[k] || []).push(f); },
    fetch: async (u) => { H.asked.push([u, H.t]); const r = H.nas[u.replace("nas/farida/meet/", "")]; if (r === undefined) throw new Error("no route, but " + TALK.title); if (typeof r === "number") return { ok: false, status: r }; return { ok: true, status: 200, json: async () => { if (typeof r === "string") throw new Error("Unexpected token in " + r); return JSON.parse(JSON.stringify(r)); } }; },
    Mind: { kid: (p) => (o.kids || ["p1"]).includes(p) }, Face: { full: true, meet: (v) => H.seq.push("face " + v) }, FaridaApps: { flat: null },
    FaridaPlug: { err: (e, w) => H.errs.push(w + ": " + e.message), policy: (k, f) => H.policy.push([k, f]), on: (k, f) => { (H.subs["plug " + k] = H.subs["plug " + k] || []).push(f); }, emit: (k) => H.emitted.push(k), screen: (name, s) => { H.screen = s; }, timeText: () => "الأربع ٢٣ ديسمبر، الساعة ٢" },
    FaridaUI: { mode: "face", show: (m) => { H.shown.push(m); if (m === win.FaridaUI.mode) return; const was = win.FaridaUI.mode; win.FaridaUI.mode = m; if (m === "summary") H.screen.onShow(); else if (was === "summary") H.screen.onHide(); } } });
  win.window = win; vm.createContext(win); vm.runInContext("(() => { const R = Date; Date = class extends R { constructor(...a) { if (a.length) super(...a); else super(__now()); } static now() { return __now(); } }; })()", Object.assign(win, { __now: () => H.t }));
  const load = (f) => vm.runInContext(SRC(f), win, { filename: f });
  load("polyfills.js"); if (o.shut) { win.FaridaScreen.meeting(true); body.classList.add("meet"); }   // (it was on when this page's first line ran, and over a moment later)
  // her mic, as ears.js has it: closed by what is in front of her, a moment after it is told; `muted` = he closed it by hand
  win.Ears = { state: win.FaridaScreen.meet ? "rest" : "on", muted: !!o.muted, mutes: 0, mute() { this.mutes++; } };
  win.FaridaScreen.app((id) => { H.seq.push("front " + (id || "-")); later(() => { win.Ears.state = id ? "rest" : win.Ears.muted ? "off" : "on"; if (!id) return; H.seq.push("mic closed"); }, o.ears); });
  win.FaridaScreen.on((on) => H.seq.push(on ? "awake" : "asleep"));
  // the words' own cleaner is apps.js's: the real one
  vm.runInContext("FaridaApps = null", win); { const w2 = Object.assign(vm.createContext({ PH: {}, document: win.document, setTimeout() {}, clearTimeout() {} })); w2.window = w2; vm.runInContext(SRC("apps.js"), w2); win.FaridaApps = { flat: w2.FaridaApps.flat }; }
  load("meet.js");
  H.w = win; H.M = win.FaridaMeet; H.kept = () => JSON.parse(H.ls.get("faridaMeet") || "{}"); H.q = (s) => body.querySelector(s); H.card = () => { const c = H.q("#meetCard"); return c && c.classList.contains("on") ? c.lastChild.textContent : ""; };
  H.rule = (k, x) => H.policy.find((p) => p[0] === k)[1](x);
  H.seen = (who, pid) => (H.subs["plug seen"] || []).forEach((f) => f({ who, pid }));
  // his finger
  const ptr = (k) => (id, x, y, more) => { const e = Object.assign({ pointerId: id, isPrimary: id === 1, clientX: x, clientY: y, pointerType: "touch", width: 24, height: 24, target: face }, more || {}); (H.subs[k] || []).forEach((f) => f(e)); };
  H.down = ptr("pointerdown"); H.move = ptr("pointermove"); H.up = ptr("pointerup");
  H.ring = () => { const r = H.q("#meetRing"); return r && r.classList.contains("on") ? r.querySelector("b").textContent : ""; };
  /** recorded for `ms`, `sp` = somebody speaks: the native side's word four times a second */
  H.live = async (ms, sp, more) => { for (let t = 0; t < ms; t += 250) { await H.run(250); if (!N.on) return; N.on.ms += 250; if (sp) N.on.spms += 250; H.push(Object.assign({ sp: sp ? 1 : 0, lvl: sp ? 60 : 0 }, more || {})); } };
  return H;
}

const tests = []; const it = (t, f) => tests.push([t, f]);

// ================= the words
it("his words", async () => {
  const H = tablet(), M = H.M; M.conf({ meet: { id: ID2, state: "done", title: "x", mins: 30, at: T0 / 1000 - 4000 } });
  const ON = ["أنا في اجتماع", "يا فريدة أنا في اجتماع", "أنا في اجتماع دلوقتي", "أنا داخل اجتماع", "أنا داخلة اجتماع", "إحنا في ميتنج", "احنا في اجتماع يا فريدة", "عندي اجتماع دلوقتي", "دلوقتي عندي اجتماع", "ادخلي وضع الاجتماع", "ادخلي في وضع الاجتماع", "شغلي وضع الاجتماع",
    "فريدة شغليلي وضع الاجتماع لو سمحتي", "ابدأي وضع الاجتماع", "ابدئي وضع الاجتماع", "افتحي وضع الاجتماع", "ممكن تدخلي وضع الاجتماع؟", "عايز وضع الاجتماع", "ابدأي الاجتماع", "سجّلي الاجتماع", "سجّلي الاجتماع ده", "اكتبي الاجتماع ده", "سجليلي الميتنج", "سجليلي كل كلام الاجتماع",
    "وضع الاجتماع", "في اجتماع", "اسكتي أنا في اجتماع", "أنا في اجتماع لحد الساعة تلاتة", "أنا في اجتماع سجلي كل اللي بيتقال وهاتيلي ملخص في الآخر", "meeting mode", "ادخلي meeting mode", "أنا في meeting", "إحنا داخلين اجتماع", "يلا ابدأي وضع الاجتماع"];
  const NO = ["عندي اجتماع بكرة", "عندي اجتماع", "كان عندي اجتماع", "كنت في اجتماع", "أنا مش في اجتماع", "الاجتماع خلص", "الاجتماع خلص خلاص", "عندي اجتماع الساعة تلاتة", "عندي اجتماع بعد ساعة", "عندي اجتماع كمان شوية", "أنا رايح اجتماع", "فكريني بالاجتماع", "فكريني باجتماع بكرة",
    "لما أكون في اجتماع اسكتي", "لو أنا في اجتماع ماتتكلميش", "قولي لماما إني في اجتماع", "قوليلها أنا في اجتماع", "ابعتيلهم إني في اجتماع", "اقفلي وضع الاجتماع", "يعني إيه وضع الاجتماع", "ازاي أشغل وضع الاجتماع", "بابا في اجتماع", "سجلي ميعاد الاجتماع", "اعملي اجتماع", "الاجتماع كان حلو",
    "إيه رأيك في الاجتماعات", "مواعيد الاجتماعات إيه", "أنا هبقى في اجتماع يوم الأحد", "الاجتماع امتى", "بلاش وضع الاجتماع", "الساعة كام دلوقتي", "شغلي النور", "", "اعمليلي ملخص بعد الاجتماع"];
  const SUM = ["فين ملخص الاجتماع؟", "ملخص الاجتماع", "وريني ملخص الاجتماع", "يا فريدة وريني ملخص الاجتماع", "لخصيلي الاجتماع", "لخصيلي الاجتماع ده", "ملخص الاجتماع خلص؟", "ملخص الاجتماع جهز ولا لسه", "قلنا إيه في الاجتماع", "إيه اللي اتقال في الاجتماع", "اتفقنا على إيه في الاجتماع", "وريني الملخص", "افتحي ملخص آخر اجتماع", "هاتي ملخص الميتنج"];
  const NOSUM = ["ابعتي ملخص الاجتماع لأحمد", "يعني إيه ملخص اجتماع", "اعمليلي ملخص بعد الاجتماع", "لخصيلي الفيلم", "وريني الصور", "إيه أخبار الاجتماع"];
  for (const t of ON) same(M.asked(t), "on", "«" + t + "»"); for (const t of NO) ok(M.asked(t) !== "on", "«" + t + "» never starts one"); for (const t of SUM) same(M.asked(t), "sum", "«" + t + "»"); for (const t of NOSUM) same(M.asked(t), "", "«" + t + "»");
  ok(M.asked("أنا في اجتماع ".repeat(20)) === "", "a long story isn't an order");
  same(tablet().M.asked("وريني الملخص"), "", "«the summary» alone, with no meeting behind it: something else's"); same(tablet({ native: false }).M.asked("أنا في اجتماع"), "", "an older app: her words go on as before");
});

// ================= in and out
it("the order: the gate, her mic really closed, then the recorder", async () => {
  const H = tablet({ ears: 260 }); ok(!H.w.FaridaAsleep && !H.M.on, "awake before it");
  ok(H.M.start("hold") === true && H.w.FaridaAsleep && H.w.FaridaScreen.meet && H.M.on, "the gate is closed at once"); ok(H.body.classList.contains("meet") && H.q("#meet").classList.contains("on"), "her screen is there at once");
  await H.run(200); same(H.N.calls, [], "her mic isn't closed yet: nothing is opened"); await H.run(200); same(H.N.calls, ["start hold"], "closed: now");
  same(H.seq, ["cams", "front meet", "asleep", "face true", "mic closed", "start hold (ears rest, asleep true)"], "in this order"); ok(H.M.start("phone") === true, "asked again: it is on already"); same(H.N.calls.length, 1, "and not started twice");
  const S = tablet({ ears: 5000 }); S.M.start("hold"); await S.run(690); same(S.N.calls, [], "a mic that doesn't close"); await S.run(60); same(S.N.calls, ["start hold"], "is waited for 0.7 s at most");
  const Q = tablet({ ears: 0 }); Q.M.start("voice"); await Q.run(80); same(Q.N.calls, [], "closed at once: a moment all the same (the tablet lets go of it a little later)"); await Q.run(40); same(Q.N.calls, ["start voice"], "then it begins");
});
it("a start that fails: honest words, and she is as before", async () => {
  for (const [r, words] of [["no mic", /المايك مش شغال/], ["no room", /مفيش مكان/], ["busy", /مشغول/], ["err: something", /مقدرتش أبدأ/]]) {
    const H = tablet(); H.N.start = r; H.M.start("hold"); await H.run(1200); ok(!H.M.on && !H.w.FaridaAsleep && !H.body.classList.contains("meet"), r + ": she is back"); ok(H.toast.length === 1 && words.test(H.toast[0]), r + ": " + H.toast); same(H.seq.slice(-3), ["face false", "awake", "front -"], r + ": and in this order");
    ok(H.w.Ears.state === "on" && !H.card(), r + ": her mic is back, and no card"); same(H.M.hb(), "0.0.0.0.-", r + ": not counted"); }
  const O = tablet({ native: false }); ok(O.M.start("hold") === false && !O.w.FaridaAsleep && /نسخة أجدد/.test(O.toast[0]) && O.M.hb() === null, "an older app: it is said, nothing closes"); ok(O.M.hearts(), "and a long press is still the hearts");
  const B = tablet(); B.N.start = "on"; B.N.on = { id: ID1, at: T0 / 1000, ms: 5000, spms: 0, n: 0, up: 0 }; B.M.start("phone"); await B.run(300); ok(B.M.on && B.w.FaridaAsleep, "«on» = it is on: she is in it");
});
it("every way it ends: her life is back, a card says how, counted once", async () => {
  for (const [why, words] of [["hold", /^الاجتماع خلص \(٤٢ دقيقة\)\. بكتبه وبلخّصه…$/], ["phone", /^الاجتماع خلص/], ["quiet", /سكت كتير فقفلته/], ["cap", /طوّل أوي/], ["room", /التابلت اتملى/], ["mic", /المايك وقف/], ["quit", /اتقطع/], ["dead", /اتقطع/]]) {
    const H = tablet({ ls: new Map() }); H.M.start("hold"); await H.run(300); await H.live(1500, 1); H.N.on.ms = 42 * 60000; H.N.on.n = 9; H.N.on.up = 7;
    if (why === "hold" || why === "phone") { ok(H.M.stop(why) === true && H.M.on, why + ": on its way out"); same(H.N.calls.slice(-1), ["stop " + why], why + ": the recorder is told"); ok(H.M.stop(why) && H.N.calls.length === 2, why + ": told once"); } else { H.over(why); H.w.onMeet(H.state()); }
    await H.run(1500); ok(!H.M.on && !H.w.FaridaAsleep && !H.w.FaridaScreen.meet && !H.body.classList.contains("meet") && !H.q("#meet").classList.contains("on"), why + ": over"); same(H.w.Ears.state, "on", why + ": her mic is back");
    ok(words.test(H.card()), why + ": " + H.card()); same(H.M.hb(), "0.1.42.2." + why, why + ": her heartbeat"); same(H.seq.filter((x) => x === "awake").length, 1, why + ": awake once"); H.w.onMeet(H.state()); H.w.onMeet(H.state()); same(H.M.hb().slice(0, 6), "0.1.42", why + ": told again, counted once"); same(H.toast, [], why + ": nothing but the card"); }
  const H = tablet(); H.M.start("hold"); await H.run(300); H.over("short", 9000); H.w.onMeet(H.state()); await H.run(1500); ok(!H.M.on && !H.card() && /أقصر من إني أكتبه/.test(H.toast[0]) && H.toast.length === 1, "a few seconds: no trace, and it is said: " + H.toast); same(H.M.hb(), "0.0.0.0.short", "not a meeting"); H.w.onMeet(H.state()); await H.run(900); same(H.toast.length, 1, "said once");
});
it("its end was asked before it began; a stop nobody answers; words that got lost", async () => {
  const H = tablet({ ears: 400 }); H.M.start("hold"); await H.run(50); ok(H.M.stop("phone") === true, "asked while it starts"); same(H.N.calls, [], "it hasn't begun"); await H.run(700); same(H.N.calls, ["start hold", "stop phone"], "it begins, and ends"); await H.run(800); ok(!H.M.on && !H.w.FaridaAsleep, "over");
  const B = tablet(); B.M.start("hold"); await B.run(300); B.N.stop = "busy"; B.M.stop("hold"); await B.run(200); ok(B.M.on && B.w.FaridaAsleep, "not stopped: she stays in it"); await B.live(5000, 1); ok(B.M.on && !B.q("#meet").classList.contains("done"), "and writes on, he can press again"); B.N.stop = "ok"; B.M.stop("hold"); await B.run(900); ok(!B.M.on, "the second time it ends");
  const L = tablet(); L.M.start("hold"); await L.run(300); L.over("cap", 3 * 3600000); await L.run(9000); ok(!L.M.on && /طوّل أوي/.test(L.card()) && /٣ ساعات/.test(L.card()), "over, and its word got lost (her page was asleep): she asks by herself: " + L.card());
  const W = tablet(); W.M.start("hold"); await W.run(300); W.N.broken = "{oops"; await W.run(8000); W.w.onMeet("{" + TALK.title); ok(W.errs.length && !W.errs.some((e) => SECRETS.some((s) => e.includes(s))), "a broken word is an error with nothing of it inside: " + W.errs[0]);
  for (const x of ["{oops", "{}", "null"]) { W.N.broken = x; await W.run(20000); ok(W.M.on && W.w.FaridaAsleep, "no answer at all (" + x + "): she stays in it, not a sound"); }
  W.N.stop = "mute"; W.M.stop("hold"); await W.run(400); ok(!W.M.on && !W.w.FaridaAsleep, "his press ends it, whatever the other side says"); W.N.broken = ""; W.N.stop = "ok"; W.over("dead", 600000); W.w.onMeet(W.state()); await W.run(1500); ok(/^الاجتماع اتقطع \(١٠ دقايق\)/.test(W.card()), "and its card comes when the other side has found its voice: " + W.card());
  const R = tablet(); R.N.last = { id: ID2, at: T0 / 1000 - 9000, ms: 600000, why: "hold", n: 9, up: 9 }; R.M.start("hold"); await R.run(300); R.w.onMeet({ on: 0, last: R.N.last }); ok(R.M.on && R.w.FaridaAsleep, "a late word about the one before it doesn't end this one");
});
it("loaded again in the middle of it: in it from the first moment, nothing of hers opens; over while the page was gone: its card", async () => {
  const H = tablet({ on: {} }); ok(H.w.FaridaAsleep && H.w.FaridaScreen.meet && H.M.on, "asleep before a line of hers ran"); same([H.w.Ears.state, H.N.calls], ["rest", []], "her mic stays closed, the recorder isn't started again"); ok(H.body.classList.contains("meet") && H.q("#meet").classList.contains("now"), "there at once, with no move"); same(H.emitted, ["pause"], "her parts begin at rest");
  H.push({ sp: 1, lvl: 50 }); same(H.q(".tm").textContent, "١٠:٠٠", "its time goes on"); H.M.stop("hold"); await H.run(1500); ok(!H.M.on && !H.w.FaridaAsleep && H.card(), "and it ends like any other"); same(H.M.hb(), "0.1.10.4.hold", "counted");
  const A2 = tablet({ last: { id: ID1, at: T0 / 1000 - 3600, ms: 1800000, why: "quit", n: 5, up: 1 } }); await A2.run(100); ok(/^الاجتماع اتقطع \(٣٠ دقيقة\)/.test(A2.card()), "it ended without her page: " + A2.card()); same(A2.M.hb(), "0.1.30.4.quit", "counted");
  const B = tablet({ last: A2.N.last, ls: A2.ls, t: A2.t }); await B.run(100); same(B.M.hb(), "0.1.30.4.quit", "loaded once more: not counted again"); const C = tablet({ last: A2.N.last, ls: A2.ls, t: T0 + 86400000 }); await C.run(100); same(C.M.hb(), "0.0.0.4.quit", "the next day begins at none"); ok(!C.card(), "a card of yesterday's is gone after 12 h");
  const D = tablet({ on: { ms: 1000 }, o: 1 }); D.over("hold", 1500000); D.w.onMeet(D.state()); await D.run(1500); ok(/٢٥ دقيقة/.test(D.card()), D.card());
});
it("a mic he closed by hand stays closed after it; she touches nobody's switches", async () => {
  const H = tablet({ muted: true }); H.w.Ears.state = "off"; H.M.start("hold"); await H.run(400); same(H.N.calls, ["start hold"], "her own closed mic doesn't stop the recorder"); await H.live(1000, 1); H.M.stop("hold"); await H.run(1200); same([H.w.Ears.muted, H.w.Ears.state, H.w.Ears.mutes], [true, "off", 0], "closed as he left it");
  const [greet, police, sounds] = ["greet", "police", "sounds"].map((k) => H.policy.find((p) => p[0] === k)[1]); ok(!greet() && !police() && !sounds({ kind: "chirp" }) && sounds({ kind: "alarm" }), "calm for a minute after it (an alarm rings)"); await H.run(61000); ok(greet() && police() && sounds({ kind: "chirp" }), "then as always");
  H.M.start("hold"); await H.run(400); ok(!greet() && !police() && !sounds({ kind: "alarm" }) && !sounds(), "in it nothing, an alarm neither");
});

// ================= his finger
/** he is in front of her: she knows him */
const his = () => { const h = tablet(); h.seen("owner", "o"); return h; };
const two = (H, x, y, o) => { H.down(1, x, y, o); H.down(2, x + 160, y - 20, o); }, off = (H, x, y) => { H.up(1, x, y); H.up(2, x + 160, y - 20); };
it("the long press of two fingers (build 93, he said «وضع الاجتماع يبقي hold بصباعين مش صباع واحد»): a ring from 0.25 s, the meeting at 1.2 s, anything else is nothing", async () => {
  let H = his(); two(H, 640, 400); await H.run(230); same(H.ring(), "", "a tap of two shows nothing"); await H.run(40); same(H.ring(), "وضع الاجتماع", "the ring says what it is for"); await H.run(880); ok(!H.M.on, "not yet at 1.15 s"); await H.run(60); ok(H.M.on && H.M.S.by === "hold", "1.2 s"); same(H.ring(), "", "the ring is done"); off(H, 640, 400); await H.run(300); ok(H.M.on, "his fingers lift: it stays");
  H = his(); H.down(1, 640, 400); ok(H.M.hearts(), "one finger's press is the hearts'"); await H.run(6000); same([H.M.on, H.ring(), H.N.calls], [false, "", []], "one finger, however long: never a meeting"); H.down(2, 800, 380); await H.run(5000); same([H.M.on, H.ring()], [false, ""], "a second one that comes much later: a hand on the glass, or another child"); off(H, 640, 400); two(H, 640, 400); await H.run(1210); ok(H.M.on, "both lift and come again together: a press");
  for (const [ms, yes] of [[0, 1], [250, 1], [590, 1], [650, 0]]) { H = his(); H.down(1, 640, 400); await H.run(ms); H.down(2, 800, 380); await H.run(1210); same(H.M.on, !!yes, "the second one " + ms + " ms after the first"); }
  H = his(); two(H, 640, 400); await H.run(900); for (const f of H.subs.touchend) f({ touches: [{}] }); await H.run(3000); same([H.M.on, H.ring()], [false, ""], "a lift that the page never heard of: the browser's own count of fingers says so");
  H = his(); two(H, 640, 400); await H.run(1150); H.up(2, 800, 380); same(H.ring(), "", "one of them let go before: the ring goes"); await H.run(3000); same([H.M.on, H.N.calls], [false, []], "and nothing happens"); off(H, 640, 400); two(H, 640, 400); await H.run(1210); ok(H.M.on, "both again: a new press");
  H = his(); two(H, 640, 400); await H.run(500); H.down(3, 500, 500); await H.run(3000); same([H.M.on, H.ring()], [false, ""], "three fingers are a hand"); H.up(3, 500, 500); await H.run(2000); ok(!H.M.on, "two of them stay: still nothing"); off(H, 640, 400); two(H, 640, 400); await H.run(1300); ok(H.M.on, "a new press counts again");
  H = his(); two(H, 640, 400, { width: 120, height: 110 }); await H.run(3000); ok(!H.M.on, "palms"); off(H, 640, 400); two(H, 640, 400); await H.run(200); H.move(2, 800, 380, { width: 120, height: 110 }); await H.run(3000); ok(!H.M.on, "a fingertip that becomes a palm");
  H = his(); two(H, 640, 400); await H.run(300); H.move(1, 660, 410); H.move(2, 790, 390); await H.run(100); ok(H.ring(), "fingers are never quite still"); H.move(2, 860, 340); await H.run(3000); same([H.M.on, H.ring()], [false, ""], "a pinch, a spread: her eyes' own game"); off(H, 640, 400);
  H = his(); H.down(1, 500, 400); H.move(1, 600, 400); H.down(2, 800, 400); await H.run(3000); ok(!H.M.on, "one that has drawn, and one that rests"); H.up(1, 600, 400); H.up(2, 800, 400);
  H.w.Ink = { busy: () => true }; two(H, 500, 400); await H.run(1500); ok(!H.M.on, "his drawing is still there: the fingers are thinking about its next line"); off(H, 500, 400); await H.run(4100); two(H, 500, 400); await H.run(1500); ok(H.M.on, "4 s later it is a press again");
  H = his(); const btn = H.w.document.createElement("button"); H.down(1, 640, 400); H.down(2, 800, 400, { target: btn }); await H.run(3000); ok(!H.M.on, "one of them on a button"); off(H, 640, 400); H.w.Face.full = false; two(H, 640, 400); await H.run(3000); ok(!H.M.on, "her small face over a screen: not here");
  H = tablet({ native: false }); two(H, 640, 400); await H.run(3000); ok(!H.M.on && !H.ring() && H.M.hearts(), "an older app: nothing, the hearts as always");
  H = his(); const snd = H.policy.find((p) => p[0] === "sounds")[1]; H.down(1, 640, 400); ok(snd({ kind: "chirp" }), "one finger: her chirps, as always"); H.down(2, 800, 400); ok(!snd({ kind: "chirp" }) && snd({ kind: "alarm" }), "not a chirp under two that may be starting one; an alarm rings"); off(H, 640, 400); ok(snd({ kind: "chirp" }), "they lift: as always");
  H = his(); H.down(1, 200, 760); H.down(2, 1100, 700); await H.run(300); ok(H.ring(), "two hands, far apart: the same"); await H.run(1000); ok(H.M.on, "…");
});
it("two fingers anywhere on its screen end it, with the same ring; one finger never does", async () => {
  const H = tablet(); H.M.start("hold"); await H.run(300); const el = H.q("#meet"), deep = H.q(".sub"); ok(el.attrs["data-nodbl"] === "1", "a double tap on it is nobody's"); ok(!H.M.hearts(), "no hearts in it"); ok(/بصباعين/.test(H.q(".hint").textContent), "its last line says how");
  H.down(1, 200, 700, { target: deep }); await H.run(600); ok(!el.classList.contains("two"), "0.6 s of one finger: nothing yet"); await H.run(200); ok(el.classList.contains("two"), "one that waits: the line that says «بصباعين» stands out"); await H.run(9000); ok(H.M.on && !H.ring() && !el.classList.contains("two"), "and it never ends it"); H.up(1, 200, 700, { target: deep });
  H.down(1, 200, 700, { target: deep }); H.up(1, 200, 700, { target: deep }); await H.run(1500); ok(!el.classList.contains("two"), "a touch is nothing at all");
  H.down(1, 200, 700, { target: deep }); H.down(2, 330, 690, { target: el }); await H.run(300); same(H.ring(), "قفل الاجتماع", "two: the ring says so"); H.up(2, 330, 690, { target: el }); await H.run(3000); ok(H.M.on, "let go: it goes on");
  H.down(2, 330, 690, { target: el }); await H.run(1450); same(H.N.calls, ["start hold"], "1.45 s isn't enough"); await H.run(60); same(H.N.calls, ["start hold", "stop hold"], "1.5 s"); await H.run(1500); ok(!H.M.on && H.card(), "over");
  const K = tablet(); K.seen("known", "p1"); K.M.start("phone"); await K.run(300); two(K, 200, 700, { target: K.q("#meet") }); await K.run(1510); same(K.N.calls.slice(-1), ["stop hold"], "the same for everybody: in it she sees nobody");
});
it("whose fingers: a child she knows in the last 20 s, a grown-up beside them or not = 4 s; a grown-up alone = 1.2 s; nobody she can tell = 1.8 s", async () => {
  let H = tablet(); H.seen("known", "p1"); ok(H.M.kidOnly(), "a child alone"); two(H, 640, 400); await H.run(1450); ok(!H.ring(), "no ring yet"); await H.run(100); same([H.M.on, H.ring()], [false, "وضع الاجتماع"], "at 1.55 s only the ring begins"); await H.run(2400); ok(!H.M.on, "3.95 s"); await H.run(60); ok(H.M.on, "4 s: the meeting");
  H = tablet(); H.seen("known", "p1"); await H.run(5000); H.seen("known", "p2"); ok(!H.M.kidOnly(), "with a grown-up she knows"); await H.run(15000); H.seen("known", "p1"); ok(!H.M.kidOnly(), "he was here 15 s ago"); await H.run(5100); ok(H.M.kidOnly(), "and is gone 20 s: the child's again"); await H.run(20000); ok(!H.M.kidOnly(), "nobody seen for 20 s");
  for (const [who, pid] of [["owner", "o"], ["known", "p9"]]) { H = tablet(); H.seen(who, pid); two(H, 640, 400); await H.run(1210); ok(H.M.on, who + " alone: 1.2 s"); H = tablet(); H.seen("known", "p1"); H.seen(who, pid); ok(!H.M.kidOnly(), who + " is there too"); two(H, 640, 400); await H.run(3900); ok(!H.M.on, who + " and a child: whose two fingers are they?"); await H.run(150); ok(H.M.on, "4 s"); H = tablet(); H.seen("known", "p1"); await H.run(20100); H.seen(who, pid); two(H, 640, 400); await H.run(1210); ok(H.M.on, "the child left 20 s ago: 1.2 s"); }
  H = tablet(); H.seen("known", "p1"); H.seen("stranger", "t3"); ok(H.M.kidOnly(), "a face she can't tell is no grown-up: it may be the child, badly seen");
  H = tablet(); H.seen("stranger", "t3"); two(H, 640, 400); await H.run(1300); same([H.M.on, H.ring()], [false, "وضع الاجتماع"], "somebody she doesn't know: 1.3 s is no meeting, the ring fills"); await H.run(450); ok(!H.M.on, "1.75 s"); await H.run(60); ok(H.M.on, "1.8 s");
  H = tablet(); ok(!H.M.kidOnly(), "she saw nobody"); two(H, 640, 400); await H.run(300); H.seen("known", "p1"); await H.run(1000); ok(!H.M.on, "what a press is for is settled as it begins: in the dark 1.3 s is no meeting"); await H.run(520); ok(H.M.on, "1.8 s is: his own press goes on");
  H = tablet(); H.seen("owner", "o"); H.w.FaridaGames = { busy: true }; two(H, 640, 400); await H.run(3900); ok(!H.M.on, "a game is on: two little fingers on her are the game's, whoever she sees"); await H.run(150); ok(H.M.on, "4 s");
});
it("by voice: a child's words start none", async () => {
  const say = "أنا في اجتماع"; let H = tablet(); same(H.M.asked(say), "on", "nobody seen: whoever says it"); H.seen("known", "p1"); same(H.M.asked(say), "", "a child alone in front of her"); H.seen("owner", "o"); same(H.M.asked(say), "on", "her father is there: his word");
  H = tablet(); H.w.FaridaPals = { friend: () => ({ name: "x", g: 1 }) }; same(H.M.asked(say), "", "a chat of hers with a child, nobody else seen"); H.seen("known", "p9"); same(H.M.asked(say), "on", "a grown-up she knows beside the child"); H.w.FaridaPals = { friend: () => null }; await H.run(21000); same(H.M.asked(say), "on", "no child's chat"); H.w.FaridaPals = { friend() { throw new Error("x"); } }; same(H.M.asked(say), "on", "a part that broke stops nothing");
});
it("one that ended by itself: they may sit there still, so she stays calm till somebody touches her", async () => {
  const calm = (H) => ["greet", "police"].map((k) => H.rule(k, {})).concat(H.rule("sounds", { kind: "chirp" }), H.rule("sounds", { kind: "alarm" }));
  for (const why of ["cap", "mic", "room", "dead", "quiet"]) {
    const H = tablet(); H.M.start("hold"); await H.run(300); H.over(why, 3600000); H.w.onMeet(H.state()); await H.run(70000); same([H.M.on, ...calm(H)], [false, false, false, false, why === "quiet"], why + ": a minute later nobody is greeted, not a chirp" + (why === "quiet" ? " (an alarm rings: nobody had spoken for a quarter of an hour)" : ", an alarm neither"));
    const L = tablet({ last: H.N.last, ls: new Map(H.ls), t: H.t }); await L.run(100); same(calm(L).slice(0, 3), [false, false, false], why + ": her page loaded again: the same"); await H.run(3600000); same(calm(H)[0], false, why + ": an hour later");
    if (why === "cap") { await H.run(3600000); same(calm(H), [true, true, true, true], "two hours: as always"); } else { H.down(1, 640, 400); H.up(1, 640, 400); same(calm(H), [true, true, true, true], why + ": a finger touched her: as always"); } }
  for (const why of ["hold", "phone", "quit"]) { const H = tablet(); H.M.start("hold"); await H.run(300); H.over(why, 600000); H.w.onMeet(H.state()); await H.run(62000); same(calm(H), [true, true, true, true], why + ": a minute, and as always"); }
});
it("her page loaded in the last seconds of one: what was shut for it opens again", async () => {
  const H = tablet({ shut: true, last: { id: ID1, at: T0 / 1000 - 600, ms: 600000, why: "hold", n: 20, up: 20 } }); await H.run(400); same([H.M.on, H.w.FaridaAsleep, H.w.FaridaScreen.meet, H.body.classList.contains("meet"), H.w.Ears.state], [false, false, false, false, "on"], "awake, her mic and her face back"); await H.run(900); ok(/^الاجتماع خلص/.test(H.card()), "and its card: " + H.card());
  const B = tablet({ shut: true, native: false }); await B.run(400); same([B.w.FaridaAsleep, B.body.classList.contains("meet")], [false, false], "with nobody to ask, the same");
});

// ================= what she writes, and what is wrong
it("her screen: the time in his digits, the pen by what was spoken, a line that says the truth", async () => {
  const H = tablet(); H.M.start("hold"); await H.run(300); same([H.q(".tm").textContent, H.q(".sub").textContent], ["٠٠:٠٠", "ساكتة خالص وبكتب كل اللي بيتقال"], "as it begins"); const wrote = () => H.body.querySelectorAll(".ln").filter((x) => x.classList.contains("w") && x.style.transform !== "translateX(100.0%)").length, pen = () => H.q(".pen").classList.contains("rest");
  ok(pen() && !wrote(), "a clean page, the pen beside it"); await H.live(4000, 0); ok(pen() && !wrote() && !H.q("#meet").classList.contains("sp"), "quiet: nothing is written"); await H.live(4000, 1); ok(!pen() && wrote() === 1 && H.q("#meet").classList.contains("sp"), "somebody speaks: she writes"); same(H.q(".tm").textContent, "٠٠:٠٨", "the time");
  await H.live(20000, 1); same(wrote(), 4, "a row for 6.5 s of speech"); const at = H.q(".pen").style.transform; await H.live(1000, 0); ok(!pen() && H.q(".pen").style.transform === at, "a short silence: the pen waits where it is"); await H.live(2000, 0); ok(pen(), "a longer one: it rests");
  H.N.on.ms = 3600000 + 125000; H.push(); same(H.q(".tm").textContent, "١:٠٢:٠٥", "an hour and more");
  await H.live(42500, 1); const r = wrote(); ok(r <= 1, "ten rows, then a clean pair of pages: " + r); await H.run(500); await H.live(3000, 1); ok(wrote() >= 1 && !H.q(".lines").classList.contains("turn"), "and on it goes: " + wrote());
  for (const [e, re] of [["mic lost", /المايك مش شغال/], ["no room", /مفيش مكان/], ["nas away", /البيت مش واصل/], ["odd", /مشكلة في التسجيل/]]) { H.push({ err: e }); ok(re.test(H.q(".sub").textContent) && H.q("#meet").classList.contains("bad"), e + ": " + H.q(".sub").textContent); } H.push(); ok(!H.q("#meet").classList.contains("bad"), "well again");
  H.push({ mute: 0 }); ok(!H.q("#meet").classList.contains("bad"), "the tablet's own silence takes it a moment"); await H.live(3000, 0, { mute: 0 }); ok(/صوت التابلت نفسه/.test(H.q(".sub").textContent), "still not silent: it is said"); H.push(); same(H.q(".sub").textContent, "ساكتة خالص وبكتب كل اللي بيتقال", "silent again");
});

// ================= after it
it("the card and the page: ready, opened by a touch, big parts only when there is something in them, and it goes by itself", async () => {
  const H = tablet({ nas: { [ID1]: Object.assign({}, TALK, { state: "writing", left: 7, eta_s: 170 }) } }); H.M.start("hold"); await H.run(300); H.N.on.ms = 42 * 60000; H.M.stop("hold"); await H.run(1500); ok(/بكتبه وبلخّصه/.test(H.card()), H.card());
  const conf = (state, more) => H.M.conf(Object.assign({ v: 3, meet: { id: ID1, state, title: TALK.title, mins: 42, at: TALK.at } }, more || {})); conf("writing"); H.q("#meetCard").fire("click"); await H.run(100); same([H.shown, H.asked.map((x) => x[0])], [["summary"], ["nas/farida/meet/" + ID1]], "touched: its page, asked of the house");
  const page = () => H.screen.el.querySelector(".bx").textContent; ok(/بكتب الكلام…/.test(page()) && /فاضل ٣ دقايق/.test(page()), "not ready: " + page()); H.nas[ID1] = Object.assign({}, TALK, { state: "summing" }); await H.run(10100); ok(/بلخّصه دلوقتي/.test(page()), "asked again every 10 s: " + page()); H.nas[ID1] = Object.assign({}, TALK, { state: "err" }); await H.run(10100); ok(/مقدرتش ألخّصه لسه، هجرّب تاني/.test(page()), page());
  H.nas[ID1] = 503; await H.run(10100); ok(/البيت مش واصل/.test(page()), page()); H.nas[ID1] = TALK; conf("done"); await H.run(100); const p = page(); for (const s of [TALK.title, TALK.gist, "أهم النقط", TALK.points[1], "اتفقنا على", "المطلوب", "على المبيعات", "بكرة", "سعر الورق", "لسه محتاج رد", "مين هيقف هناك؟", "لمدة ٤٢ دقيقة"]) ok(p.includes(s), "on it: " + s); ok(!p.includes("المواعيد"), "no dates: no such part"); same(H.screen.el.querySelectorAll("img").length, 0, "what the house wrote is text, never HTML"); same(H.screen.el.querySelectorAll(".it").length, 6, "an empty line isn't shown");
  same([H.card(), H.kept().seen], ["", ID1], "read: its card is gone"); const asks = H.asked.length; await H.run(120000); same(H.asked.length, asks, "ready: nobody asks again"); H.screen.el.fire("pointerdown"); await H.run(4 * 60000); same(H.w.FaridaUI.mode, "summary", "touched: five minutes from there"); await H.run(61000); same(H.w.FaridaUI.mode, "face", "then her face"); await H.run(600); same(page(), "", "nothing of it stays behind"); await H.run(3600000); ok(!H.card(), "and no card again");
  ok(H.M.show("voice") === true && H.w.FaridaUI.mode === "summary", "asked for by voice: again"); await H.run(100); H.screen.el.querySelector(".cls").fire("click"); same(H.w.FaridaUI.mode, "face", "✕");
});
it("the card: ready while nobody looks, for 12 h; nothing was said; a meeting her own memory lost; deleted on his phone", async () => {
  const conf = (H, id, state, at, more) => H.M.conf(Object.assign({ meet: { id, state, title: TALK.title, mins: 42, at } }, more || {}));
  let H = tablet(); H.M.start("hold"); await H.run(300); H.N.on.ms = 42 * 60000; H.M.stop("hold"); await H.run(1500); conf(H, ID1, "done", T0 / 1000); same(H.card(), "ملخص الاجتماع جاهز: المسني", "ready"); await H.run(11 * 3600000); ok(H.card(), "11 h"); await H.run(2 * 3600000); same(H.card(), "", "13 h: enough");
  H = tablet(); H.M.start("hold"); await H.run(300); H.M.stop("hold"); await H.run(1500); conf(H, ID1, "empty", T0 / 1000); ok(/ماسمعتش كلام/.test(H.card()), H.card()); H.q("#meetCard").fire("click"); await H.run(400); same([H.card(), H.shown], ["", []], "touched: gone, there is no page to open");
  H = tablet(); conf(H, ID2, "done", T0 / 1000 - 5000); same(H.card(), "ملخص الاجتماع جاهز: المسني", "her app was installed again in between: its card all the same"); same(H.M.hb(), "0.0.0.0.-", "(not counted: she wasn't there)");
  H.M.conf({ meet_again: [ID2, "bad", ID3] }); H.M.conf({ meet_again: [ID2] }); same(H.N.again, [[ID2, ID3].join(",")], "written again: its sound goes home once more, said once in two minutes");
  H.M.conf({ meet: { id: ID2, state: "done", mins: 42, at: T0 / 1000 - 5000 }, meet_del: [ID2, "bad", ID3] }); H.M.conf({ meet_del: [ID2, ID3] }); same([H.N.del, H.card()], [[ID2, ID3], ""], "deleted on his phone: its sound too, told once each, no card");
  H = tablet(); H.M.conf({ meet: { pid: "p3", name: "حد" } }); H.M.conf({}); H.M.conf(null); same([H.card(), H.errs], ["", []], "«meet» of a face named on his phone (24.15) isn't a meeting"); ok(H.M.show("voice") === false && /مافيش اجتماع/.test(H.toast[0]), "none yet: she says so");
  H.M.conf({ meet: { pid: "p3", name: "حد" }, last_meet: { id: ID2, state: "done", at: T0 / 1000 - 100, mins: 5 } }); ok(H.card(), "found by its shape, under any name");
  H = tablet({ nas: { [ID2]: 404, [ID1]: TALK.title + "{" } }); conf(H, ID2, "done", T0 / 1000 - 5000); H.M.show("card"); await H.run(100); ok(/مش لاقية الاجتماع/.test(H.screen.el.textContent), "one the house doesn't have"); H.w.FaridaUI.show("face"); conf(H, ID1, "done", T0 / 1000 - 50); H.M.show("card"); await H.run(100); ok(H.errs.length === 1 && !H.errs[0].includes(TALK.title), "an answer that isn't one: the error doesn't quote it: " + H.errs);
});
it("the card steps aside while she talks (her games' and her moves' place), and is back after it; a page that began no meeting has its looks too", async () => {
  const H = tablet(), T = { state: "idle", awake: false }, ev = (k) => (H.subs["plug " + k] || []).forEach((f) => f({})), css = () => H.w.document.head.kids.map((x) => x.textContent).join(""); ok(/#meetCard \{/.test(css()) && /#screen-summary/.test(css()), "its style is there from the start"); H.w.Talk = { S: T };
  H.M.conf({ meet: { id: ID2, state: "done", mins: 42, at: T0 / 1000 - 5000 } }); ok(H.card(), "there"); Object.assign(T, { state: "open", awake: true }); ev("open"); await H.run(50); same(H.card(), "", "in a talk: not in the way"); await H.run(60000); same(H.card(), "", "as long as it is on");
  Object.assign(T, { state: "idle", awake: false }); ev("close"); await H.run(1000); ok(H.card(), "back after it"); T.state = "open"; ev("open"); await H.run(50); ok(H.card(), "a check of her name is no talk"); T.awake = true; ev("open"); await H.run(50); T.state = "idle"; await H.run(2100); ok(H.card(), "its end was never told: she finds out by herself"); same(H.kept().seen, "", "and it still counts as not read");
});
it("not a word of a meeting in a log, in an error, in the tablet's memory or in what her voice is told", async () => {
  const H = tablet({ nas: { [ID1]: TALK } }); H.M.start("voice"); await H.run(300); await H.live(8000, 1); H.M.stop("phone"); await H.run(1500); H.M.conf({ meet: { id: ID1, state: "done", title: TALK.title, mins: 42, at: TALK.at } }); const l = H.M.line(); H.M.show("voice"); await H.run(20000);
  ok(H.screen.el.textContent.includes(TALK.title), "it is on her screen"); const said = [H.log.join("\n"), H.errs.join("\n"), [...H.ls.values()].join("\n"), l, H.M.hb()].join("\n"); for (const s of SECRETS) ok(!said.includes(s), "«" + s + "» got out"); ok(/^\([^\n]*على الشاشة[^\n]*\)\n\n$/.test(l), "one line in brackets before his words: " + l); ok(H.M.hb().length <= 24, "her heartbeat is short");
});

// ================= the real talk (talk.js, live.js, …) against a made-up room and a made-up Google
const { world } = require("./engine_fake.js");
function room(o) {
  const X = { cams: 0, calls: [], shown: [], on: 0, last: null, toolsAt: 0 };
  const W = world(Object.assign({ before: (win, W2) => {
    X.W = W2; W2.said = []; win.addEventListener = win.addEventListener || (() => {}); win.innerWidth = 1280; win.innerHeight = 800; const D = dom(), body = D.el("body"), get = win.document.getElementById; Object.assign(win.document, { body, head: D.el("head"), createElement: D.el, createDocumentFragment: () => D.el("#frag"), getElementById: get });
    const st = () => (X.on ? { on: 1, id: ID1, at: X.at, ms: 1000, lvl: 0, sp: 0, spms: 0, n: 0, up: 0, mute: 1, err: "" } : Object.assign({ on: 0 }, X.last ? { last: X.last } : {}));
    win.FaridaNative = Object.assign(win.FaridaNative || {}, { log: (l) => X.W.said.push(l), apps: () => "{}", away: () => "", camsClose: () => { X.cams++; }, meetState: () => JSON.stringify(st()), meetStart: (by) => { X.calls.push(["start " + by, X.W.now, win.Talk.S.state]); X.on = 1; X.at = X.W.now / 1000; return "ok"; },
      meetStop: (w) => { X.calls.push(["stop " + w, X.W.now]); X.on = 0; X.last = { id: ID1, at: X.at, ms: 1500000, why: w, n: 9, up: 9 }; X.W.later(() => win.onMeet(st()), 50); return "ok"; } });
    win.FaridaUI = { mode: "face", show(m) { this.mode = m; X.shown.push(m); if (m === "summary" && X.screen) X.screen.onShow(); }, go() {} };
    vm.runInContext(SRC("polyfills.js"), vm.createContext(win), { filename: "polyfills.js" }); } }, o || {}));
  W.win.FaridaPlug = { screen: (k, s) => { if (k === "summary") X.screen = s; }, policy() {}, on() {}, emit() {}, tool() {}, err: (e, w) => W.errors.push(w + ": " + (e.stack || e)), timeText: () => "النهارده" };   // (for these two parts alone: the talk's tests run with no parts of hers)
  for (const f of ["apps.js", "meet.js"]) vm.runInContext(SRC(f), W.win, { filename: f }); delete W.win.FaridaPlug; W.X = X; return W;
}
const call = (W, text, ms, sure) => { W.N.hear = () => ({ text, name: true, sure: sure !== false }); return W.say(text, ms, -30); };
const CONF = { words: {}, sound: { conf: { talk: { models: ["gemini-4-live"] } } } };   // the phone's voice (asked in writing, the one he chose), and a voice that hears by itself
for (const way of ["words", "sound"]) {
  const conf = CONF[way];
  it("said to her (" + way + "): the talk closes without a word of hers and the meeting begins", async () => {
    const W = room(conf); await W.run(9000); W.G.answer = () => ({ words: "حاضر، ربنا معاكم", ms: 500, sec: 1.5 }); const s = call(W, "فريدة أنا في اجتماع", 1500); await W.run(12000);
    same(W.X.calls.map((x) => x[0]), ["start voice"], "begun once"); same(W.aloud(s.from).n, 0, "not a sound of hers"); ok(W.win.FaridaAsleep && W.win.FaridaMeet.on && W.S.state === "idle" && !W.S.live, "her talk is over: " + [W.S.state, W.S.lastEnd]); ok(W.X.calls[0] && W.X.calls[0][1] - s.to < 6000, "soon after his words: " + (W.X.calls[0] && W.X.calls[0][1] - s.to) + " ms");
    if (way === "words") same(W.G.turns.length, 0, "her voice was asked nothing"); same(W.win.FaridaMeet.S.by, "voice", "by his voice");
    const sent = W.G.sockets.length; W.say("فريدة سامعاني يا فريدة", 1500, -28); await W.run(9000); same([W.G.sockets.length, W.aloud(s.from).n], [sent, 0], "in it her name does nothing, and nothing goes to Google"); W.win.FaridaMeet.stop("hold"); await W.run(1500); ok(!W.win.FaridaAsleep && !W.win.FaridaMeet.on, "after it she is there again");
    const s2 = call(W, "فريدة الساعة كام", 1400); await W.run(8000); ok(W.aloud(s2.to).n > 0, "and answers as before"); same(W.errors, [], "no errors");
  });
}
it("her name not heard for sure: it begins only once it was hers; a film that says it begins nothing", async () => {
  for (const [again, way] of [[{ name: true, ms: 2600 }, "words"], [{ name: true, ms: 2600 }, "sound"], [{ name: false, ms: 1500 }, "words"]]) {
    const W = room(CONF[way]); W.G.hints = false; await W.run(9000); W.N.again = again; W.G.pen = () => "أنا في اجتماع"; W.G.answer = () => ({ words: "حاضر", ms: 500, sec: 1.4 }); const s = call(W, "فريدة أنا في اجتماع", 1500, false); await W.run(10000);
    same(W.X.calls.map((x) => x[0]), again.name ? ["start voice"] : [], way + ": " + (again.name ? "hers after all" : "not hers")); same([W.aloud(s.from).n, W.S.state], [0, "idle"], "not a sound either way"); same(W.errors, [], "no errors");
  }
  for (const yes of [true, false]) {   // a talk that opened before anybody was sure (her pen had been down), what he said is written before her NAS answers
    const W = room(CONF.words); await W.run(9000); W.N.again = { name: yes, ms: 4200 }; W.N.hear = () => ({ text: "", name: false }); W.G.answer = () => ({ words: "حاضر", ms: 500, sec: 1.4 }); const n0 = W.Ears.n, s = W.say("أنا في اجتماع", 1500, -30); await W.run(700); W.win.Talk.open(n0, null, "her name", { doubt: true, hit: "h1", nameOnly: false, nameTo: n0 + 30 });
    await W.run(3500); same([W.X.calls.length, W.S.doubt, W.S.cur && W.S.cur.asked], [0, true, "أنا في اجتماع"], "asked, and not sure yet: nothing begins"); await W.run(6000); same(W.X.calls.map((x) => x[0]), yes ? ["start voice"] : [], "in doubt from the start: " + (yes ? "hers" : "not hers")); same([W.aloud(s.from).n, W.S.state], [0, "idle"], "and the answer that was ready is dropped"); same(W.errors, [], "no errors");
  }
});
it("words about a meeting that isn't now are talk: she answers them", async () => {
  for (const t of ["فريدة عندي اجتماع بكرة الصبح", "فريدة الاجتماع خلص خلاص"]) { const W = room(); await W.run(9000); W.G.answer = () => ({ words: "ماشي", ms: 700, sec: 1 }); const s = call(W, t, 1900); await W.run(9000); same(W.X.calls, [], "«" + t + "» starts nothing"); ok(W.aloud(s.to).n > 0, "«" + t + "»: answered"); same(W.errors, [], "no errors"); }
  const W = room(CONF.sound); await W.run(9000); W.G.answer = (h, ws) => { ws.back({ serverContent: { inputTranscription: { text: " بكرة الصبح" } } }, 700); return { words: "ماشي", ms: 500, sec: 1, wrote: "فريدة أنا في اجتماع" }; }; const s = call(W, "فريدة أنا في اجتماع بكرة الصبح", 1900); await W.run(9000);
  same(W.X.calls, [], "written in pieces, and the last one says «tomorrow»: nothing starts"); ok(W.aloud(s.to).n > 0, "and what waited unheard is said"); same(W.errors, [], "no errors");
});
it("in the middle of a talk she was called in, too", async () => {
  const W = room(); await W.run(9000); W.G.answer = () => ({ words: "أهو", ms: 700, sec: 1 }); call(W, "فريدة الساعة كام", 1400); await W.run(4500); ok(W.S.live, "they talk"); const s = W.say("طيب ادخلي وضع الاجتماع", 1500, -28); await W.run(6000); same(W.X.calls.map((x) => x[0]), ["start voice"], "begun"); same([W.aloud(s.from).n, W.S.state], [0, "idle"], "with nothing said"); same(W.mind.length, 1, "and what they had talked about before it is remembered"); same(W.errors, [], "no errors");
});
it("silent, in writing: the meeting begins and nobody is asked; its summary opens and is the answer", async () => {
  const W = room(); W.win.Shush = { silent: true, on() {}, off() {} }; await W.run(9000); const asks = () => (W.asks || []).length, a0 = asks(); const s = call(W, "فريدة أنا في اجتماع", 1500); await W.run(9000); same(W.X.calls.map((x) => x[0]), ["start voice"], "begun"); same([asks() - a0, W.aloud(s.from).n], [0, 0], "nobody asked, not a sound");
  W.win.FaridaMeet.stop("hold"); await W.run(2000); ok(W.win.Shush.silent && !W.win.FaridaAsleep, "after it: silent still"); W.win.FaridaMeet.conf({ meet: { id: ID1, state: "done", title: TALK.title, mins: 25, at: W.X.last.at } }); call(W, "فريدة فين ملخص الاجتماع", 1700); await W.run(9000); ok(W.X.shown.includes("summary") && asks() === a0, "its page, and nobody asked: " + W.X.shown); same(W.errors, [], "no errors");
});
it("his phone: on, off, and nothing else of its orders that shows or sounds while it is on", async () => {
  const W = room(); await W.run(9000); let id = 0; const order = async (cmd, arg) => { W.N.conf.acts = [{ id: ++id, cmd, arg: arg || "" }]; await W.run(21000); return !/not now/.test(W.said.filter((l) => l.includes("his phone: " + cmd)).slice(-1)[0] || "not now"); };
  ok(await order("meet_off"), "off, with none on: fine"); same(W.X.calls, [], "and nothing is told"); ok(await order("meet_on"), "on"); same(W.X.calls.map((x) => x[0]), ["start phone"], "begun"); ok(await order("meet_on") && W.X.calls.length === 1, "twice is once"); const shown = W.X.shown.length, n0 = W.G.sockets.length;
  for (const [c, a] of [["say", "أهلا"], ["show", "clock"], ["game", "rps"], ["photo"], ["wake"], ["silent_off"], ["selftest"], ["app", "plex"]]) ok(!(await order(c, a)), c + ": not now"); same([W.X.shown.length, W.G.sockets.length, W.aloud().n], [shown, n0, 0], "nothing came of them");
  ok(await order("meet_off"), "off"); same(W.X.calls.map((x) => x[0]), ["start phone", "stop phone"], "and it ends"); ok(!W.win.FaridaAsleep, "she is back"); ok(await order("show", "clock"), "and does what he asks again");
  W.win.onScreen(0); ok(!(await order("meet_on")), "behind a dark screen it never begins"); W.win.onScreen(1); let back = 0; W.win.FaridaNative.comeBack = () => { back++; }; W.win.onAway("plex"); ok(await order("meet_on"), "under a film: she comes in front first"); same([back, W.X.calls.length], [1, 2], "not begun before she is there"); same(W.errors, [], "no errors");
  const P = room(); await P.run(9000); P.win.FaridaNative.comeBack = () => { P.later(() => P.win.onAway(""), 700); }; P.win.onAway("plex"); P.N.conf.acts = [{ id: 1, cmd: "meet_on", arg: "" }]; await P.run(24000); same(P.X.calls.map((x) => x[0]), ["start phone"], "and then it begins"); ok(P.win.FaridaScreen.meet && !P.win.FaridaScreen.away, "with nothing over her");
  const O = room(); O.win.FaridaNative.meetStart = null; await O.run(9000); O.N.conf.acts = [{ id: 1, cmd: "meet_on", arg: "" }]; await O.run(21000); ok(!O.win.FaridaAsleep, "an older app: not now");
});
it("«where is the summary»: its page opens, and she says only that it is there: what is in it never goes to Google", async () => {
  const W = room(); await W.run(9000); W.win.FaridaMeet.conf({ meet: { id: ID1, state: "done", title: TALK.title, mins: 42, at: W.now / 1000 - 3000 } }); W.G.answer = () => ({ words: "أهو قدامك على الشاشة", ms: 700, sec: 1.2 }); const s = call(W, "فريدة وريني ملخص الاجتماع", 1700); await W.run(8000);
  same(W.X.shown.filter((x) => x === "summary").length, 1, "the page, once"); const t = W.G.turns.slice(-1)[0], all = t ? t.all || t.text : ""; ok(/بيظهر على شاشتك/.test(all) && /وريني ملخص الاجتماع$/.test(all), "she is told it is on the screen: " + all.slice(-300)); ok(W.aloud(s.to).n > 0, "one short line aloud"); same(W.X.calls, [], "no meeting begins");
  const out = JSON.stringify(W.G.sockets.map((x) => x.sent)); for (const x of SECRETS) ok(!out.includes(x) && !W.said.join("\n").includes(x), "«" + x + "» went to Google, or into a log"); same(W.errors, [], "no errors");
});

(async () => {
  const only = process.argv[2]; for (const [t, f] of tests) { if (only && !t.includes(only)) continue; const k = bad.length; try { await f(); } catch (e) { bad.push(String(e && e.stack || e).slice(0, 500)); } for (let i = k; i < bad.length; i++) bad[i] = t.slice(0, 60) + " | " + bad[i]; }
  console.log(bad.length ? "FAILED\n- " + bad.join("\n- ") : "no errors (" + n + " checks)"); process.exit(bad.length ? 1 : 0);
})();
