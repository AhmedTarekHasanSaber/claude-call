"use strict";
// TZ=Africa/Cairo node test.js: morning.js + whatsnew.js logic on plug.js in a bare context (a small fake DOM, a fake
// clock through FaridaPlug.clock, a fake localStorage, a spy Face). Prints «no errors» and exits 0 when all pass.
// PLUG_JS=<path> runs it on another copy of plug.js (after integration: the APK's own).
const fs = require("fs"), path = require("path"), vm = require("vm");
const DIR = __dirname;
const PLUG = process.env.PLUG_JS || path.join(DIR, "..", "app", "src", "main", "assets", "plug.js");
const MORNING = process.env.MORNING_JS || path.join(DIR, "..", "app", "src", "main", "assets", "morning.js");
const WHATSNEW = process.env.WHATSNEW_JS || path.join(DIR, "..", "app", "src", "main", "assets", "whatsnew.js");
const ACORN = process.env.ACORN || "acorn";
const PHOSPHOR = process.env.PHOSPHOR || "";   // PHOSPHOR=<@phosphor-icons/core assets/fill> to check the inlined icons
const SRC = { plug: fs.readFileSync(PLUG, "utf8"), morning: fs.readFileSync(MORNING, "utf8"), whatsnew: fs.readFileSync(WHATSNEW, "utf8") };

let fails = 0, checks = 0;
function ok(cond, what) { checks++; if (!cond) { fails++; console.log("FAIL: " + what); } }
function eq(a, b, what) { checks++; const s1 = JSON.stringify(a), s2 = JSON.stringify(b); if (s1 !== s2) { fails++; console.log("FAIL: " + what + "\n   got:  " + s1 + "\n   want: " + s2); } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- a small DOM (what plug.js and the parts use)
function makeDom() {
  class Txt {
    constructor(t) { this.nodeType = 3; this._t = String(t); this.parentNode = null; }
    get textContent() { return this._t; }
    set textContent(v) { this._t = String(v); }
  }
  class El {
    constructor(tag) {
      this.tagName = String(tag).toUpperCase(); this.nodeType = 1; this.childNodes = []; this.parentNode = null; this.attrs = {};
      this.style = {}; this._cls = []; this._html = ""; this.listeners = {}; this.id = ""; this.offsetWidth = 100;
    }
    get className() { return this._cls.join(" "); }
    set className(v) { this._cls = String(v).split(/\s+/).filter(Boolean); }
    get classList() {
      const el = this;
      return {
        add: (...c) => c.forEach((x) => { if (!el._cls.includes(x)) el._cls.push(x); }),
        remove: (...c) => { el._cls = el._cls.filter((x) => !c.includes(x)); },
        contains: (x) => el._cls.includes(x),
        toggle: (x, on) => { const has = el._cls.includes(x), want = on === undefined ? !has : !!on; if (want && !has) el._cls.push(x); if (!want && has) el._cls = el._cls.filter((y) => y !== x); return want; },
      };
    }
    setAttribute(k, v) { this.attrs[k] = String(v); if (k === "id") this.id = String(v); }
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null; }
    removeAttribute(k) { delete this.attrs[k]; }
    appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = this; this.childNodes.push(c); return c; }
    insertBefore(c, ref) {
      if (c.parentNode) c.parentNode.removeChild(c);
      c.parentNode = this; const i = ref ? this.childNodes.indexOf(ref) : -1;
      if (i < 0) this.childNodes.push(c); else this.childNodes.splice(i, 0, c);
      return c;
    }
    removeChild(c) { const i = this.childNodes.indexOf(c); if (i >= 0) this.childNodes.splice(i, 1); c.parentNode = null; return c; }
    get firstChild() { return this.childNodes[0] || null; }
    get children() { return this.childNodes.filter((c) => c.nodeType === 1); }
    get textContent() { return this.childNodes.map((c) => c.textContent).join(""); }
    set textContent(v) { this.childNodes.forEach((c) => { c.parentNode = null; }); this.childNodes = []; if (v !== "" && v != null) this.appendChild(new Txt(v)); }
    get innerHTML() { return this._html; }
    set innerHTML(v) { this.childNodes = []; this._html = String(v); }   // icons only: kept as a string
    addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); }
    removeEventListener() {}
    fire(ev, e) { (this.listeners[ev] || []).forEach((f) => f(e || { target: this, stopPropagation() {} })); }
    querySelectorAll(sel) {
      const out = [], walk = (n) => n.childNodes.forEach((c) => { if (c.nodeType === 1) { if (match(c, sel)) out.push(c); walk(c); } });
      walk(this); return out;
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
    getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 800, right: 1280, bottom: 800 }; }
    closest() { return null; }
  }
  function match(el, sel) {
    sel = sel.trim();
    if (sel[0] === ".") return sel.slice(1).split(".").every((c) => el._cls.includes(c));
    if (sel[0] === "#") return el.id === sel.slice(1);
    return el.tagName === sel.toUpperCase();
  }
  const html = new El("html"), head = new El("head"), body = new El("body");
  html.appendChild(head); html.appendChild(body);
  body.className = "face";
  const app = new El("div"); app.id = "app"; body.appendChild(app);
  const document = {
    readyState: "complete", hidden: false, documentElement: html, head, body, listeners: {},
    createElement: (t) => new El(t), createTextNode: (t) => new Txt(t),
    getElementById(id) { let f = null; const walk = (n) => n.childNodes.forEach((c) => { if (!f && c.nodeType === 1) { if (c.id === id) f = c; else walk(c); } }); walk(html); return f; },
    addEventListener(ev, fn) { (this.listeners[ev] = this.listeners[ev] || []).push(fn); },
    removeEventListener() {},
  };
  return document;
}

function makeLS(init) {
  const m = new Map(Object.entries(init || {}));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); },
    key: (i) => [...m.keys()][i] || null, get length() { return m.size; }, dump: () => Object.fromEntries(m), clear: () => m.clear(),
  };
}

/** a spy Face with the calls she got */
function makeFace() {
  const calls = [];
  const F = {
    calls, dozing: false, sleeping: false, full: true,
    set(n, ms) { calls.push("set:" + n); }, look(x, y) { calls.push("look"); }, bounce() { calls.push("bounce"); }, blink() { calls.push("blink"); },
    chirp() { calls.push("chirp"); }, metrics() { return { cx: 640, cy: 376, w: 686, h: 420, W: 1280, H: 800 }; },
  };
  F.sets = () => calls.filter((c) => c.startsWith("set:")).map((c) => c.slice(4));
  F.chirps = () => calls.filter((c) => c === "chirp").length;
  return F;
}

const HOME = { weather: { now: { t: 12, feels: 11, hum: 70, wind: 9, code: 2, kind: "partly" }, hours: [], days: [{ d: "2026-12-19", hi: 20, lo: 11, code: 2, kind: "partly", pop: 10 }], air: { aqi: 60, dust: 30 } } };

/**
 * a fresh page: plug.js, then morning.js and whatsnew.js. opts: ls (a fake localStorage), ver (native version, 0 = none),
 * at (the clock, ms), win (more globals), Intl (a replacement), only ("morning" | "whatsnew").
 */
function page(opts) {
  opts = opts || {};
  const clock = { t: opts.at || Date.UTC(2026, 11, 19, 6, 0) };
  const ctx = { console, setTimeout, clearTimeout, setInterval, clearInterval };
  ctx.window = ctx; ctx.self = ctx;
  ctx.addEventListener = () => {}; ctx.removeEventListener = () => {};
  ctx.getComputedStyle = () => ({ display: "block", visibility: "visible", opacity: "1" });
  ctx.performance = { now: () => Date.now() };
  ctx.document = makeDom();
  ctx.localStorage = opts.ls || makeLS();
  ctx.innerWidth = 1280; ctx.innerHeight = 800;
  ctx.Face = opts.face || makeFace();
  ctx.FaridaDiag = { lines: [], add(kind, e, where) { this.lines.push(String(where)); } };   // build 8's reporter
  if (opts.ver !== 0) ctx.FaridaNative = { version: () => (opts.ver == null ? 9 : opts.ver), diag: () => "{}" };
  Object.assign(ctx, opts.win || {});
  vm.createContext(ctx);
  if (opts.Intl) vm.runInContext("Intl = __Intl;", Object.assign(ctx, { __Intl: opts.Intl }));
  vm.runInContext(SRC.plug, ctx, { filename: "plug.js" });
  const P = ctx.FaridaPlug;
  P.stop();
  P.clock = () => new Date(clock.t);
  for (const f of opts.pre || []) vm.runInContext(fs.readFileSync(f, "utf8"), ctx, { filename: path.basename(f) });   // siblings
  if (opts.only !== "whatsnew") vm.runInContext(SRC.morning, ctx, { filename: "morning.js" });
  if (opts.only !== "morning") vm.runInContext(SRC.whatsnew, ctx, { filename: "whatsnew.js" });
  if (ctx.FaridaMorning) ctx.FaridaMorning.pace = 0.01;
  if (ctx.FaridaWhatsNew) ctx.FaridaWhatsNew.pace = 0.01;
  return {
    ctx, P, clock, M: ctx.FaridaMorning, N: ctx.FaridaWhatsNew, F: ctx.Face, ls: ctx.localStorage,
    set(y, mo, d, h, mi) { clock.t = new Date(y, mo - 1, d, h, mi || 0).getTime(); },
    later(key) { return P.peekLater(true).filter((x) => x.k === key)[0] || null; },
    seen(who, name, pid) { const o = { who }; if (name) o.name = name; if (pid != null) o.pid = pid; return P.emit("seen", o); },
    screen(name) { return ctx.document.getElementById("screen-" + name); },
  };
}
const at = (y, mo, d, h, mi) => new Date(y, mo - 1, d, h, mi || 0).getTime();
const noErr = (pg, what) => eq(pg.P.errors, [], what + ": plug errors");

(async function main() {
  // ---------------------------------------------------------------- the ground rules
  ok(new Date(2026, 11, 19, 8).getTimezoneOffset() === -120, "run with TZ=Africa/Cairo (the tablet's time zone)");
  let acorn = null;
  try { acorn = require(ACORN); } catch (e) { console.log("(acorn not found: the syntax check was skipped)"); }
  if (acorn) for (const f of [MORNING, WHATSNEW]) {
    const s = fs.readFileSync(f, "utf8"), b = path.basename(f);
    let ast = null, e = null;
    for (const v of [5, 2017]) {
      e = null;
      try { ast = acorn.parse(s, { ecmaVersion: v }); } catch (x) { e = x; }
      ok(!e, b + " parses as ES" + v + (e ? ": " + e.message : ""));
    }
    // one IIFE, "use strict" first
    const top = ast && ast.body;
    const call = top && top.length === 1 && top[0].type === "ExpressionStatement" && top[0].expression.type === "CallExpression" && top[0].expression;
    const fnb = call && call.callee.type === "FunctionExpression" && call.callee.body.body;
    ok(!!fnb && fnb[0] && fnb[0].directive === "use strict", b + ": one IIFE, \"use strict\" first");
    // what a Chrome 61 WebView doesn't have (code only, comments out)
    const comments = [];
    acorn.parse(s, { ecmaVersion: 2017, onComment: (blk, text, st, en) => comments.push([st, en]) });
    let code = s;
    for (const [st, en] of comments.reverse()) code = code.slice(0, st) + " ".repeat(en - st) + code.slice(en);
    const newer = /\.finally\(|\.flat\(|\.flatMap\(|fromEntries|globalThis|queueMicrotask|AbortController|replaceChildren|ResizeObserver|\.finished\b|getBattery|\.animate\(/.exec(code);
    ok(!newer, b + ": nothing newer than the old WebView has" + (newer ? ": " + newer[0] : ""));
    ok(!/[{;\s]gap\s*:|aspect-ratio|[{;\s]inset\s*:|:is\(|:where\(|backdrop-filter/.test(code), b + ": CSS a Chrome 61 WebView knows");
    ok(!/setInterval\(/.test(code), b + ": no interval of its own");
    ok(!/console\.(log|warn|error|info)/.test(code), b + ": nothing to the console (no names anywhere)");
    ok(!/fetch\(|XMLHttpRequest|nasPost|sendBeacon|WebSocket/.test(code), b + ": no network call");
    ok(!/brightness|setBrightness/i.test(code), b + ": never touches the brightness");
  }
  // every Phosphor path inlined is a real Phosphor fill icon's (MIT)
  const fill = new Set();
  if (PHOSPHOR && fs.existsSync(PHOSPHOR)) for (const f of fs.readdirSync(PHOSPHOR)) { const m = /d="([^"]+)"/.exec(fs.readFileSync(path.join(PHOSPHOR, f), "utf8")); if (m) fill.add(m[1]); }
  else console.log("(PHOSPHOR not given: the icon paths were not compared)");
  for (const f of [MORNING, WHATSNEW]) {
    const paths = fs.readFileSync(f, "utf8").match(/"M[0-9][0-9.,\-A-Za-z\s]{60,}"/g) || [];
    ok(paths.length >= 3, path.basename(f) + ": has its icons");
    if (fill.size) for (const p of paths) ok(fill.has(p.slice(1, -1)), path.basename(f) + ": a Phosphor fill path: " + p.slice(1, 40));
  }

  // ---------------------------------------------------------------- morning: the day starts at 05:00
  {
    const pg = page({ at: at(2026, 12, 19, 4, 59) }), { M, P, F } = pg;
    P.emit("home", HOME);
    ok(M && M.v === 1 && N0(pg), "morning.js and whatsnew.js load");
    eq([M.dayKey(new Date(2026, 11, 19, 4, 59)), M.dayKey(new Date(2026, 11, 19, 5, 0)), M.dayKey(new Date(2026, 11, 20, 0, 30)), M.dayKey(new Date(2026, 11, 20, 5, 1))],
      ["2026-12-18", "2026-12-19", "2026-12-19", "2026-12-20"], "dayKey: 05:00 starts her day");
    pg.seen("owner", "يوسف", "o1");
    ok(!pg.later("morning") && !M.running && M.runs === 0, "04:59: the owner seen before 05:00 starts nothing");
    ok(!M.claimed(), "04:59: nothing claimed");
    pg.set(2026, 12, 19, 5, 0);
    pg.seen("owner", "يوسف", "o1");
    const l1 = pg.later("morning");
    ok(l1 && /صباح الفل/.test(l1.t) && /باسمه/.test(l1.t), "05:00: the greeting waits for his next «فريدة» (later morning)");
    ok(l1 && !/يوسف/.test(l1.t), "05:00: his name is not in the waiting note");
    eq(l1 && l1.exp, at(2026, 12, 19, 13, 0), "05:00: it waits until 13:00");
    ok(M.claimed(), "05:00: claimed (faces.js stands back)");
    ok(M.running && M.runs === 1, "05:00: the moment starts");
    await wait(160);
    ok(F.sets().indexOf("sleepy") >= 0 && F.sets().indexOf("yawn") > F.sets().indexOf("sleepy") && F.sets().indexOf("stretchH") > 0 &&
      F.sets().indexOf("happy") > F.sets().indexOf("stretchW"), "05:00: sleepy → yawn → stretch → happy: " + F.sets().join(","));
    ok(F.calls.indexOf("bounce") >= 0, "05:00: she bounces");
    eq(F.chirps(), 0, "05:00 is night (before 06:00): visual only, no chirp");
    eq(P.shown(), "morning", "05:00: the card shows");
    const el = pg.screen("morning");
    ok(el && el.classList.contains("on") && el.classList.contains("go"), "05:00: the card is on, its rows coming in");
    ok(el && /صباح الفل يا يوسف/.test(el.textContent), "05:00: «صباح الفل يا يوسف» on the card: " + (el && el.textContent.slice(0, 40)));
    ok(el && /السبت ١٩ ديسمبر، ١٠ رجب/.test(el.textContent), "05:00: the weekday, the date and the Hijri date: " + (el && el.textContent));
    ok(el && /١٢°/.test(el.textContent) && /شوية سحاب/.test(el.textContent) && /البس تقيل/.test(el.textContent), "05:00: the weather with its advice");
    { const o = JSON.parse(pg.ls.getItem("morning")); eq([o.said, o.card, o.talk, typeof o.n, Object.keys(o).length], ["2026-12-19", "2026-12-19", "", "number", 6], "05:00: storage keeps day keys, and which line: no name"); }
    P.hideScreen();
    ok(el && !/يوسف/.test(el.textContent), "the card hidden: his name left the page");
    ok(!M.running && !M.busy(), "the card hidden: the moment is over");
    pg.set(2026, 12, 19, 5, 30);
    pg.seen("owner", "يوسف", "o1");
    await wait(60);
    ok(M.runs === 1 && pg.later("morning").at === l1.at, "05:30: the same day: no second moment, no second greeting");
    pg.set(2026, 12, 19, 23, 30);
    pg.seen("owner", "يوسف", "o1");
    pg.set(2026, 12, 20, 0, 30);
    pg.seen("owner", "يوسف", "o1");
    pg.set(2026, 12, 20, 4, 59);
    pg.seen("owner", "يوسف", "o1");
    await wait(40);
    ok(M.runs === 1, "23:30, 00:30, 04:59: across midnight nothing new (still her day of the 19th, and night)");
    pg.set(2026, 12, 20, 5, 1);
    pg.seen("owner", "يوسف", "o1");
    const l2 = pg.later("morning");
    ok(l2 && l2.at === at(2026, 12, 20, 5, 1), "05:01 the next day: a new greeting");
    ok(M.runs === 2, "05:01 the next day: a new moment");
    await wait(160);
    eq(P.shown(), "morning", "05:01 the next day: the card again");
    ok(/الأحد ٢٠ ديسمبر، ١١ رجب/.test(pg.screen("morning").textContent), "the 20th: «الأحد ٢٠ ديسمبر، ١١ رجب»");
    P.hideScreen();
    ok(!/يوسف/.test(JSON.stringify(pg.ls.dump())), "his name is nowhere in localStorage");
    ok(!/يوسف/.test(JSON.stringify(M.log)) && !/يوسف/.test(JSON.stringify(M.last)), "his name is in no log");
    noErr(pg, "05:00 boundary");
  }

  // ---------------------------------------------------------------- morning: strangers and known guests never start it
  {
    const pg = page({ at: at(2026, 12, 19, 8, 0) }), { M, P, F } = pg;
    pg.seen("stranger", null, "t1");
    pg.seen("known", "مريم", "k1");
    await wait(80);
    ok(!pg.later("morning") && M.runs === 0 && !pg.ls.getItem("morning"), "a stranger and a known guest: nothing");
    ok(!M.due(), "not due without him");
    pg.seen("owner", "يوسف", "o1");
    ok(M.runs === 1 && pg.later("morning"), "then the owner: it starts");
    await wait(160);
    eq(F.chirps(), 1, "08:00, not silent: her happy chirp once");
    P.hideScreen();
    noErr(pg, "strangers");
  }

  // ---------------------------------------------------------------- morning: silent = visual only
  {
    const pg = page({ at: at(2026, 12, 19, 9, 0), win: { Shush: { silent: true, doubleSoon: () => false } } }), { M, P, F } = pg;
    pg.seen("owner", "يوسف", "o1");
    ok(M.runs === 1, "silent: the moment still runs (visual)");
    ok(pg.later("morning"), "silent: the greeting still waits for his next «فريدة»");
    await wait(160);
    eq(F.chirps(), 0, "silent: no sound at all");
    eq(P.shown(), "morning", "silent: the card shows");
    P.hideScreen();
    // a "sounds" policy says no: no chirp either
    const pg2 = page({ at: at(2026, 12, 19, 9, 0) });
    pg2.P.policy("sounds", () => false);
    pg2.seen("owner", "يوسف", "o1");
    await wait(160);
    eq(pg2.F.chirps(), 0, "a sounds policy: no chirp");
    pg2.P.hideScreen();
    noErr(pg, "silent"); noErr(pg2, "policy");
  }

  // ---------------------------------------------------------------- morning: afternoon = «مساء الفل», no yawn
  {
    const pg = page({ at: at(2026, 12, 19, 15, 0) }), { M, P, F } = pg;
    pg.seen("owner", "يوسف", "o1");
    const l = pg.later("morning");
    ok(l && /مساء الفل/.test(l.t), "15:00: «مساء الفل» waits");
    eq(l && l.exp, at(2026, 12, 19, 23, 0), "15:00: until 23:00");
    await wait(80);
    ok(F.sets().indexOf("yawn") < 0 && F.sets().indexOf("happy") >= 0, "15:00: no yawn, a happy bounce");
    ok(/مساء الفل يا يوسف/.test(pg.screen("morning").textContent), "15:00: the card says «مساء الفل يا يوسف»");
    P.hideScreen();
    noErr(pg, "evening");
  }

  // ---------------------------------------------------------------- morning: a talk open = she says it now; blocked moments wait
  {
    const said = [];
    const pg = page({ at: at(2026, 12, 19, 8, 0) }), { M, P, F } = pg;
    pg.ctx.Talk = { state: "open", S: { state: "open", awake: true, gated: false, live: {} } };
    P.sayHook = (t, k) => { said.push([t, k]); return true; };
    pg.seen("owner", "يوسف", "o1");
    eq(said.length, 1, "a talk opened by her name is on: the greeting goes to her now");
    ok(!pg.later("morning"), "…and nothing waits");
    ok(M.runs === 0 && M.blocked() === "talk", "a talk is on: the moment waits");
    pg.ctx.Talk.state = "idle"; pg.ctx.Talk.S.state = "idle";
    F.dozing = true;
    pg.set(2026, 12, 19, 8, 1);
    pg.seen("owner", "يوسف", "o1");
    ok(M.runs === 0 && M.blocked() === "asleep", "asleep (goodbye / the lamp): it waits");
    F.dozing = false;
    pg.ctx.FaridaUI = { mode: "clock", show: () => Promise.resolve(true) };
    ok(M.blocked() === "screen", "a screen up: it waits");
    pg.ctx.FaridaUI.mode = "face";
    F.shut = true;
    ok(M.blocked() === "asleep" && pg.N.blocked() === "asleep", "her lids held shut (waking in the dark): both wait");
    F.shut = false;
    pg.ctx.Lamp = { dark: true };
    ok(M.blocked() === "dark" && pg.N.blocked() === "dark", "the room dark (the lamp): both wait");
    delete pg.ctx.Lamp;
    pg.ctx.document.body.classList.add("lightsout");
    ok(M.blocked() === "dark", "body.lightsout: waits");
    pg.ctx.document.body.classList.remove("lightsout");
    pg.ctx.Timers = { API: 1, state: () => ({ board: true, on: false }) };
    ok(M.blocked() === "timer" && pg.N.blocked() === "timer", "an alarm's card up: both wait");
    delete pg.ctx.Timers;
    const rm = P.policy("greet", () => false);
    ok(M.blocked() === "calm" && pg.N.blocked() === "calm", "a prayer time's calm minutes (policy greet): both wait");
    rm();
    P.emit("pause");
    ok(M.blocked() === "hidden", "the cameras over her (pause): it waits");
    P.emit("resume");
    ok(M.blocked() === "", "back: free");
    delete pg.ctx.FaridaUI;
    M.pace = 0.05;   // slower here: the talk starts between her yawn (135 ms) and her stretch (207 ms)
    pg.set(2026, 12, 19, 8, 2);
    pg.seen("owner", "يوسف", "o1");
    ok(M.runs === 1, "then it runs on the next sight");
    await wait(165);
    ok(F.sets().indexOf("yawn") >= 0, "…it starts with her yawn");
    // a talk starting before the card: stopped, and nothing marked
    pg.ctx.Talk.state = "opening";
    await wait(300);
    ok(!M.running && P.shown() === "" && !JSON.parse(pg.ls.getItem("morning")).card, "a talk starting mid-moment stops it before the card (not marked)");
    ok(F.sets().indexOf("stretchH") < 0, "…stopped before her stretch");
    M.pace = 0.01;
    P.emit("open", { why: "speech" });   // talk.js: the session is open
    pg.ctx.Talk.state = "open"; pg.ctx.Talk.S.state = "open";
    await wait(40);
    ok(M.runs === 1 && !M.running, "during the talk: nothing");
    pg.ctx.Talk.state = "idle"; pg.ctx.Talk.S.state = "idle";
    P.emit("close", {});
    F.calls.length = 0;
    await wait(60);
    ok(M.runs === 2, "after the talk, him still in front: it starts again: " + M.runs);
    await wait(160);
    eq(P.shown(), "morning", "…and the card came");
    ok(F.sets().indexOf("yawn") < 0 && F.sets().indexOf("happy") >= 0, "…without a yawn (they already talked today): " + F.sets().join(","));
    ok(M.last && M.last.quick === true, "…the quick one");
    P.hideScreen();
    noErr(pg, "talk/blocked");
  }

  // ---------------------------------------------------------------- morning: the context line, first talk of the day
  {
    const pg = page({ at: at(2026, 12, 19, 8, 0) }), { P } = pg;
    ok(P.contextFacts().indexOf("ده أول كلام بينكم النهارده") >= 0, "08:00, no talk yet today: «ده أول كلام بينكم النهارده»");
    ok(/ده أول كلام بينكم النهارده/.test(P.contextLine()), "in her context line");
    P.emit("open", { why: "speech" });
    ok(P.contextFacts().indexOf("ده أول كلام بينكم النهارده") < 0, "after a talk opened: not any more");
    eq(JSON.parse(pg.ls.getItem("morning")).talk, "2026-12-19", "the talk's day kept (a day key only)");
    P.emit("close", {});
    pg.set(2026, 12, 20, 2, 0);
    ok(P.contextFacts().indexOf("ده أول كلام بينكم النهارده") < 0, "02:00 (night): no such line");
    pg.set(2026, 12, 20, 5, 10);
    ok(P.contextFacts().indexOf("ده أول كلام بينكم النهارده") >= 0, "05:10 the next day: the first talk again");
    const order = P.contextFacts();
    ok(order[0] && /الساعة/.test(order[0]) && order.indexOf("ده أول كلام بينكم النهارده") > 0, "after the time line (order 70)");
    noErr(pg, "context");
  }

  // ---------------------------------------------------------------- morning: what the card says
  {
    const pg = page({ at: at(2026, 12, 19, 8, 0) }), { M, P } = pg;
    let f = M.facts();
    eq(f.date, "السبت ١٩ ديسمبر، ١٠ رجب", "the date with the Hijri one (Intl Umm al-Qura)");
    eq(f.weather, null, "no home.json yet: no weather row");
    eq([f.prayer, f.items, f.minutes], [null, null, null], "no prayer.js / timers.js / talk.js: no rows for them");
    ok(M.lines.length === 40 && new Set(M.lines).size === 40, "40 different warm lines");
    P.emit("home", HOME);
    f = M.facts();
    eq(f.weather && f.weather.text, "١٢° شوية سحاب، العظمى ٢٠°", "the weather line");
    eq(f.weather && f.weather.advice, "البس تقيل", "feels 11°: «البس تقيل»");
    const adv = (now, day, air) => { P.emit("home", { weather: { now, days: [day || {}], air: air || {} } }); return M.facts().weather.advice; };
    eq(adv({ t: 22, feels: 22, code: 63 }), "خد شمسية", "raining now: «خد شمسية»");
    eq(adv({ t: 22, feels: 22, code: 2 }, { hi: 24, pop: 60 }), "خد شمسية", "rain 60%: «خد شمسية»");
    eq(adv({ t: 24, feels: 24, code: 1 }, { hi: 27 }, { dust: 120 }), "الجو مترّب", "dust: «الجو مترّب»");
    eq(adv({ t: 31, feels: 33, code: 0 }, { hi: 38 }), "الجو نار", "38° today: «الجو نار»");
    eq(adv({ t: 17, feels: 17, code: 0 }, { hi: 23 }), "خد جاكيت", "17°: «خد جاكيت»");
    eq(adv({ t: 31, feels: 31, code: 0 }, { hi: 33 }), "البس خفيف", "31°: «البس خفيف»");
    eq(adv({ t: 24, feels: 24, code: 0 }, { hi: 26 }), "الجو حلو", "24°: «الجو حلو»");
    eq(adv({ t: 13, feels: 12, code: 0 }, { hi: 20 }, { dust: 120 }), "البس تقيل", "cold before dust");
    // Friday, and no line again for 40 days
    pg.set(2026, 12, 25, 9, 0);
    eq(M.facts().cheer, "جمعة مباركة", "Friday: «جمعة مباركة»");
    const seen = [];
    for (let i = 0; i < 40; i++) { pg.set(2027, 1, 1 + i, 9, 0); const d = new Date(pg.clock.t); if (d.getDay() !== 5) seen.push(M.facts().cheer); }
    eq(new Set(seen).size, seen.length, "no warm line twice in 40 days");
    { const a = [], F = []; pg.set(2027, 1, 2, 9, 0); for (let i = 0; i < 40; i++) { M.cheerNext(); a.push(M.facts().cheer); } eq(new Set(a).size, 40, "forty cards, forty lines"); pg.set(2027, 1, 8, 9, 0); for (let i = 0; i < 3; i++) { M.cheerNext(); F.push(M.facts().cheer); } ok(F[0] === "جمعة مباركة" && F[1] !== F[0] && F[2] !== F[1], "Friday: its own first, then another each time: " + F.join()); pg.ctx.localStorage.removeItem && pg.ctx.localStorage.removeItem("morning"); }
    pg.set(2026, 12, 20, 4, 0);
    eq(M.facts().cheer, (() => { pg.set(2026, 12, 19, 12, 0); return M.facts().cheer; })(), "before 05:00 the line is the day before's");
    // prayer.js (any of its shapes), timers.js, talk.js minutes
    pg.set(2026, 12, 19, 10, 47);
    pg.ctx.Prayer = { times: () => ({ fajr: "05:13", sunrise: "06:46", dhuhr: "11:52", asr: "14:40", maghrib: "16:58", isha: "18:22" }) };
    f = M.facts();
    eq(f.prayer && f.prayer.text, "الضهر ١١:٥٢، بعد ساعة و٥ دقايق", "the next prayer from prayer.js");
    pg.set(2026, 12, 19, 18, 30);
    eq(M.facts().prayer.text, "الفجر بكرة ٥:١٣", "after the isha: the fajr tomorrow");
    pg.set(2026, 12, 19, 6, 0);
    eq(M.facts().prayer.key, "dhuhr", "the sunrise is not a prayer");
    pg.ctx.Prayer = { next: () => ({ name: "asr", at: new Date(2026, 11, 19, 14, 40) }) };
    pg.set(2026, 12, 19, 14, 0);
    eq(M.facts().prayer.text, "العصر ٢:٤٠، بعد ٤٠ دقيقة", "prayer.js with next() only");
    pg.ctx.Prayer = { today: () => [{ key: "fajr", time: "٥:١٣" }, { key: "dhuhr", time: "11:52" }, { key: "isha", at: new Date(2026, 11, 19, 18, 22).getTime() }], hijri: () => "١١ رجب ١٤٤٨ هـ" };
    pg.set(2026, 12, 19, 8, 0);
    eq(M.facts().prayer.text, "الضهر ١١:٥٢، بعد ٣ ساعات و٥٢ دقيقة", "prayer.js as a list");
    eq(M.facts().date, "السبت ١٩ ديسمبر، ١١ رجب", "prayer.js's Hijri date first");
    pg.ctx.Prayer = { times: () => { throw new Error("boom"); } };
    eq(M.facts().prayer, null, "a broken prayer.js: no row (reported)");
    ok(P.errors.some((e) => /morning prayer/.test(e)), "…and reported");
    P.errors.length = 0;
    delete pg.ctx.Prayer;
    pg.ctx.Timers = { list: () => [
      { at: new Date(2026, 11, 19, 15, 0).getTime(), label: "الاجتماع", kind: "reminder" },
      { at: new Date(2026, 11, 19, 7, 0).getTime(), label: "فات", kind: "alarm" },
      { at: new Date(2026, 11, 19, 8, 10).getTime(), label: "", kind: "timer" },
      { at: new Date(2026, 11, 19, 21, 30).getTime(), label: "الدوا", kind: "reminder" },
      { at: new Date(2026, 11, 20, 7, 0).getTime(), label: "بكرة", kind: "alarm" },
    ] };
    eq(M.facts().items, { n: 2, text: "٣:٠٠ العصر: الاجتماع، ٩:٣٠ بالليل: الدوا" }, "today's reminders, the rest of today, no timers");
    pg.ctx.Timers = { list: () => [] };
    eq(M.facts().items, { n: 0, text: "مفيش مواعيد النهارده" }, "timers.js with nothing today");
    pg.ctx.Timers = { items: [1, 2, 3, 4].map((i) => ({ at: new Date(2026, 11, 19, 9 + i, 0), label: "حاجة " + i, kind: "alarm" })) };
    ok(/و١ كمان$/.test(M.facts().items.text), "more than three: «و١ كمان»: " + M.facts().items.text);
    delete pg.ctx.Timers;
    pg.ctx.Talk = { state: "idle", budget: () => ({ openMs: 12 * 60000 }), BUDGET: { audioMin: 90, sessions: 40 } };
    eq(M.facts().minutes.text, "فاضل ٧٨ دقيقة كلام النهارده", "talk minutes left");
    pg.ctx.Talk.budget = () => ({ openMs: 88 * 60000 + 1 });
    eq(M.facts().minutes.text, "فاضل دقيقة كلام النهارده", "one minute left");
    pg.ctx.Talk.budget = () => ({ openMs: 95 * 60000 });
    eq(M.facts().minutes.text, "دقايق الكلام خلصت النهارده", "none left");
    noErr(pg, "facts");
    // a WebView whose Intl has no Umm al-Qura calendar: no Hijri, no error
    const FakeIntl = { DateTimeFormat: function () { return { resolvedOptions: () => ({ calendar: "gregory" }), format: () => "1/1/2026" }; } };
    const pg2 = page({ at: at(2026, 12, 19, 8, 0), Intl: FakeIntl });
    eq(pg2.M.facts().date, "السبت ١٩ ديسمبر", "no Umm al-Qura in this WebView: the date alone");
    noErr(pg2, "no umalqura");
    const pg3 = page({ at: at(2026, 12, 19, 8, 0), Intl: {} });
    eq(pg3.M.facts().date, "السبت ١٩ ديسمبر", "no Intl at all: the date alone");
    noErr(pg3, "no Intl");
  }

  // ---------------------------------------------------------------- whatsnew: version changes (through plug.js)
  {
    // first run: a fresh install
    const pg = page({ at: at(2026, 12, 19, 8, 0), ver: 9 }), { N, P } = pg;
    await wait(20);
    ok(P.updated === null && !N.pending() && !pg.later("whatsnew"), "first run (fresh install): nothing to tell");
    pg.seen("stranger", null, "t1");
    await wait(60);
    ok(N.runs === 0, "first run: no gift");
    eq(pg.ls.getItem("plugVer"), "9", "first run: plug keeps the version");
    noErr(pg, "first run");
  }
  {
    // the same version again
    const pg = page({ at: at(2026, 12, 19, 8, 0), ver: 9, ls: makeLS({ plugVer: "9", faridaConf: "{}" }) }), { N } = pg;
    await wait(20);
    pg.seen("stranger", null, "t1");
    await wait(60);
    ok(!N.pending() && !pg.later("whatsnew") && N.runs === 0, "the same version: nothing");
    noErr(pg, "same version");
  }
  {
    // a downgrade (10 → 9), with a gift of 10 still pending
    const ls = makeLS({ plugVer: "10", newsPending: JSON.stringify({ to: 10, vers: [10], at: 1, q: 0, qx: 0 }) });
    const pg = page({ at: at(2026, 12, 19, 8, 0), ver: 9, ls }), { N, P } = pg;
    await wait(20);
    eq(P.updated, { from: 10, to: 9 }, "downgrade: plug says it");
    ok(!N.pending() && !pg.later("whatsnew"), "downgrade: nothing pending, nothing to say");
    pg.seen("stranger", null, "t1");
    await wait(60);
    ok(N.runs === 0, "downgrade: no gift");
    noErr(pg, "downgrade");
  }
  {
    // an upgrade 8 → 9: the gift at the first face, the card, the later() note; then a reload shows nothing
    const ls = makeLS({ plugVer: "8" });
    const pg = page({ at: at(2026, 12, 19, 8, 0), ver: 9, ls }), { N, P, F } = pg;
    await wait(20);
    eq(P.updated, { from: 8, to: 9 }, "upgrade: plug says it");
    eq(N.pending() && N.pending().vers, [9], "upgrade: build 9's news wait");
    const l = pg.later("whatsnew");
    ok(l && /نسخة ٩/.test(l.t) && /whatsnew/.test(l.t), "upgrade: her note waits for his next «فريدة»");
    ok(l && l.exp - l.at === 12 * 3600000, "upgrade: 12 h");
    ok(N.toolText().indexOf(N.table[9][0]) >= 0, "the tool text has build 9's first line");
    pg.set(2026, 12, 19, 8, 1);
    pg.seen("known", "مريم", "k1");
    ok(N.runs === 1 && N.running, "upgrade: any face (someone she knows) brings the gift");
    await wait(100);
    ok(F.sets().indexOf("curious") >= 0 && F.sets().indexOf("excited") > F.sets().indexOf("curious"), "curious, then excited: " + F.sets().join(","));
    eq(F.chirps(), 1, "08:01, not silent: her happy chirp");
    eq(P.shown(), "whatsnew", "the card");
    const el = pg.screen("whatsnew");
    ok(el && /اتعلمت حاجات جديدة!/.test(el.textContent) && /نسخة ٩/.test(el.textContent), "«اتعلمت حاجات جديدة!» «نسخة ٩»");
    eq(el.querySelectorAll(".wnitem").length, Math.min(6, N.table[9].length), "build 9's lines, each with its check");
    ok(N.table[9].every((x) => el.textContent.indexOf(x) >= 0), "every line of build 9 on it");
    eq(N.seen(), 9, "newsSeen = 9");
    ok(!N.pending(), "nothing pending now");
    ok(pg.later("whatsnew"), "her note still waits (he hasn't heard it)");
    P.hideScreen();
    ok(!N.busy(), "card away: done");
    // reload: same localStorage
    const pg2 = page({ at: at(2026, 12, 19, 9, 0), ver: 9, ls });
    await wait(20);
    eq(pg2.P.updated, null, "reload: no update any more");
    pg2.seen("stranger", null, "t9");
    await wait(80);
    ok(pg2.N.runs === 0, "reload: the gift doesn't come again");
    noErr(pg, "upgrade"); noErr(pg2, "reload");
  }
  {
    // from a build before plug.js (no plugVer, but she ran before): build 9's news only
    const pg = page({ at: at(2026, 12, 19, 8, 0), ver: 9, ls: makeLS({ faridaConf: "{}" }) }), { N, P } = pg;
    await wait(20);
    eq(P.updated, { from: 0, to: 9 }, "from a build before plug.js: an update from 0");
    eq(N.pending().vers, [9], "…build 9's news");
    noErr(pg, "from 0");
  }
  {
    // missed builds merged, newest first, 6 lines at most; a build without lines gets the generic one
    const pg = page({ at: at(2026, 12, 19, 8, 0), ver: 10, ls: makeLS({ plugVer: "8" }) }), { N } = pg;
    await wait(20);
    eq(N.pending().vers, [10, 9], "8 → 10: 10 and 9");
    const lines = N.linesFor(8, 10);
    eq(lines.length, 6, "six lines at most");
    ok(N.table[10] ? lines[0] === N.table[10][0] && lines.indexOf(N.table[9][0]) === N.table[10].length : lines[0] !== N.table[9][0] && lines[1] === N.table[9][0], "build 10 first (its lines, or the generic line), then 9's");
    eq(N.linesFor(0, 9), N.table[9].slice(0, 6), "linesFor(0, 9)");
    eq(N.linesFor(9, 9), [], "linesFor(9, 9): nothing");
    eq(N.linesFor(10, 9), [], "linesFor(10, 9): nothing");
    // an update that comes while an older one still waits (9 pending, then 9 → 10)
    const ls = makeLS({ plugVer: "9", newsPending: JSON.stringify({ to: 9, vers: [9], at: 1, q: 0, qx: 0 }) });
    const pg2 = page({ at: at(2026, 12, 19, 8, 0), ver: 10, ls });
    await wait(20);
    eq(pg2.N.pending().vers, [10, 9], "a new update over a waiting one: both");
    noErr(pg, "merged"); noErr(pg2, "merged 2");
  }
  {
    // the gift waits: silent, night, the morning first
    const ls = makeLS({ plugVer: "8" });
    const sh = { silent: true, doubleSoon: () => false };
    const pg = page({ at: at(2026, 12, 19, 8, 0), ver: 9, ls, win: { Shush: sh } }), { N, M, P, F } = pg;
    await wait(20);
    pg.seen("stranger", null, "t1");
    await wait(30);
    ok(N.runs === 0 && N.blocked() === "silent", "silent: the gift waits");
    sh.silent = false;
    pg.set(2026, 12, 19, 5, 30);
    pg.seen("stranger", null, "t1");
    await wait(30);
    ok(N.runs === 0 && N.blocked() === "night", "05:30 (night): the gift waits");
    pg.set(2026, 12, 19, 8, 0);
    pg.seen("owner", "يوسف", "o1");
    ok(M.runs === 1 && N.runs === 0, "08:00 him: the morning first, the gift waits");
    ok(["morning", "morning first"].indexOf(N.blocked()) >= 0, "…because of the morning: " + N.blocked());
    await wait(160);
    eq(P.shown(), "morning", "the morning card");
    ok(N.runs === 0, "never both at once");
    P.hideScreen();
    await wait(80);
    ok(N.runs === 1, "the morning card gone: the gift comes (he is still in front)");
    await wait(100);
    eq(P.shown(), "whatsnew", "then the gift's card");
    P.hideScreen();
    noErr(pg, "order");
  }
  {
    // her tool, and the note taken by a talk
    const ls = makeLS({ plugVer: "8" });
    const pg = page({ at: at(2026, 12, 19, 8, 0), ver: 9, ls }), { N, P } = pg;
    await wait(20);
    ok(P.has("whats_new"), "the tool is plugged in");
    const d = P.decls().filter((x) => x.name === "whats_new")[0];
    ok(d && /إيه الجديد/.test(d.description) && d.parameters.type === "OBJECT", "its declaration (Egyptian, no arguments)");
    const r = await P.run({ name: "whats_new", args: {}, id: "1" });
    ok(r && /نسختي دلوقتي ٩/.test(r.result) && r.result.indexOf(N.table[9][0]) >= 0 && r.result.indexOf(N.table[8][0]) >= 0 && /كل الجديد/.test(r.result), "whats_new: this build's list, all of it said, and the one before if he asks");
    ok(P.shown() === "whatsnew" || pg.shows, "whats_new: its card comes up");
    ok(!N.pending() && !pg.later("whatsnew") && N.seen() === 9, "whats_new: he heard it: nothing pending, no note, seen");
    // a talk takes the note before the gift: no note again after the gift
    const pg2 = page({ at: at(2026, 12, 19, 8, 0), ver: 9, ls: makeLS({ plugVer: "8" }) });
    await wait(20);
    const h = pg2.P.laterHint();
    ok(h.n >= 1 && /نسخة ٩/.test(h.text), "the first turn's hint has it");
    h.done();
    pg2.P.emit("open", { why: "speech" });
    ok(pg2.N.pending().told, "told in a talk");
    pg2.P.emit("close", {});
    pg2.set(2026, 12, 19, 8, 5);
    pg2.seen("stranger", null, "t1");
    await wait(120);
    eq(pg2.P.shown(), "whatsnew", "the gift still shows (he hasn't seen it)");
    ok(!pg2.later("whatsnew"), "but no second note: she told him already");
    pg2.P.hideScreen();
    noErr(pg, "tool"); noErr(pg2, "told");
  }

  // ---------------------------------------------------------------- the real prayer.js and timers.js (when both are in the APK)
  {
    const PRAYER_JS = path.join(DIR, "..", "app", "src", "main", "assets", "prayer.js"), TIMERS_JS = path.join(DIR, "..", "app", "src", "main", "assets", "timers.js");
    const pre = [PRAYER_JS, TIMERS_JS].filter((f) => fs.existsSync(f));
    if (pre.length < 2) console.log("(the real prayer.js / timers.js are not there: skipped)");
    else {
      const pg = page({ at: at(2026, 12, 19, 10, 47), pre }), { M, P, ctx } = pg;
      const Pr = ctx.Prayer, T = ctx.Timers;
      if (T && typeof T.stopTick === "function") T.stopTick();
      ok(Pr && Pr.API && T && T.API, "prayer.js and timers.js loaded");
      const t = new Date(pg.clock.t), nx = Pr.next(t);
      let f = M.facts();
      ok(f.prayer && nx && f.prayer.key === nx.key && f.prayer.text.indexOf(Pr.fmt(nx.at)) >= 0, "the next prayer = prayer.js's: " + (f.prayer && f.prayer.text) + " / " + (nx && nx.key + " " + Pr.fmt(nx.at)));
      eq(f.hijri, Pr.hijri(t).short, "the Hijri date = prayer.js's");
      pg.set(2026, 12, 19, 20, 0);
      f = M.facts();
      ok(f.prayer && f.prayer.key === "fajr" && f.prayer.tomorrow && /بكرة/.test(f.prayer.text), "after the isha: the fajr tomorrow (prayer.js)");
      pg.set(2026, 12, 19, 10, 47);
      eq(M.facts().items, { n: 0, text: "مفيش مواعيد النهارده" }, "timers.js with nothing: «مفيش مواعيد النهارده»");
      T.alarm("15:00", { label: "الاجتماع" });
      T.remind("الدوا", { at: "21:30" });
      T.timer(10, "الشاي");
      T.alarm("07:00", { label: "بكرة الصبح" });
      f = M.facts();
      eq(f.items, { n: 2, text: "٣:٠٠ العصر: الاجتماع، ٩:٣٠ بالليل: الدوا" }, "today's alarm and reminder from timers.js, not the timer, not tomorrow's");
      // a prayer time's calm minutes (prayer.js policy "greet"): the morning moment waits; so does the gift
      const dh = Pr.times(t).dhuhr;
      pg.clock.t = dh.getTime() + 60000;
      eq(M.blocked(), "calm", "a minute after the dhuhr: the morning moment waits (calm)");
      pg.clock.t = dh.getTime() + 4 * 60000;
      ok(M.blocked() !== "calm", "4 minutes after: free again (" + M.blocked() + ")");
      // (their own DOM needs a real page: innerHTML here is not parsed; page_test.js runs them for real)
      eq(P.errors.filter((e) => /morning|whatsnew/.test(e)), [], "siblings: no error of mine");
    }
  }

  // ---------------------------------------------------------------- loading never throws, even without plug.js
  {
    const ctx = { console, setTimeout, clearTimeout };
    ctx.window = ctx; vm.createContext(ctx);
    let e = null;
    try { vm.runInContext(SRC.morning, ctx); vm.runInContext(SRC.whatsnew, ctx); } catch (x) { e = x; }
    ok(!e, "no plug.js, no DOM: loading doesn't throw" + (e ? ": " + e.message : ""));
  }

  console.log(fails ? fails + " of " + checks + " checks failed" : "no errors (" + checks + " checks)");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL: " + (e && e.stack || e)); process.exit(1); });

function N0(pg) { return !!(pg.N && pg.N.v === 1); }
