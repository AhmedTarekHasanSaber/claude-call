"use strict";
// TZ=Africa/Cairo node test.js: body.js's logic (with a recording Moments and Face), moments.js's guards that need no
// page, and static checks of both files (ES2017 at most, no dimming, Chrome 61 CSS, one interval). Each scenario is a
// fresh bare context: a fake window, a fake localStorage, fake timers on a test clock (FaridaPlug.clock), the real
// plug.js. Prints "no errors" and exits 0.
const fs = require("fs"), path = require("path"), vm = require("vm");
const DIR = __dirname;
const FILES = {
  plug: process.env.PLUG_JS || path.join(DIR, "..", "app", "src", "main", "assets", "plug.js"),
  moments: process.env.MOMENTS_JS || path.join(DIR, "..", "app", "src", "main", "assets", "moments.js"),
  body: process.env.BODY_JS || path.join(DIR, "..", "app", "src", "main", "assets", "body.js"),
  face: process.env.FACE_JS || path.join(DIR, "..", "app", "src", "main", "assets", "face.js")
};
const SRC = {};
for (const k of Object.keys(FILES)) SRC[k] = fs.readFileSync(FILES[k], "utf8");

let fails = 0, passes = 0;
function ok(cond, what) { if (cond) passes++; else { fails++; console.log("FAIL: " + what); } }
function eq(a, b, what) {
  const sa = JSON.stringify(a), sb = JSON.stringify(b);
  ok(sa === sb, what + (sa === sb ? "" : "\n      got  " + sa + "\n      want " + sb));
}
const MIN = 60000, HOUR = 60 * MIN;
const T0 = Date.parse("2026-12-20T10:00:00+02:00");   // Sunday 20 Dec 2026, 10:00 in Cairo

function makeLS(init) {
  const m = new Map(Object.entries(init || {}));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, _m: m };
}
/** timers on the test clock: nothing runs by itself; adv(ms) moves the clock and runs what came due, in order */
function makeTimers(clock) {
  let id = 0;
  const q = new Map(), iv = new Map();
  return {
    setTimeout(fn, ms) { const i = ++id; q.set(i, { fn, at: clock.t + Math.max(0, +ms || 0) }); return i; },
    clearTimeout(i) { q.delete(i); },
    setInterval(fn, ms) { const i = ++id; iv.set(i, { fn, ms, next: clock.t + ms }); return i; },
    clearInterval(i) { iv.delete(i); },
    intervals: iv,
    run() {
      for (let n = 0; n < 5000; n++) {
        let best = null;
        for (const [i, t] of q) if (t.at <= clock.t && (!best || t.at < best[1].at)) best = [i, t];
        if (!best) return;
        q.delete(best[0]);
        best[1].fn();
      }
      throw new Error("a timer loop");
    }
  };
}
/** Moments as body.js sees it: records every call; refuse = a reason it says no */
function fakeMoments(clock) {
  return {
    API: 1, refuse: "", shows: [], calls: [], badges: [], cur: null,
    show(kind, opts) { this.calls.push(kind); if (this.refuse) return false; this.shows.push({ kind, opts: opts || {}, at: clock.t }); return true; },
    can() { return this.refuse; },
    busy() { return false; },
    badge(spec, only) {
      if (spec == null) { if (only && (!this.cur || this.cur.kind !== only)) return false; this.cur = null; }
      else this.cur = JSON.parse(JSON.stringify(spec));
      this.badges.push(this.cur);
      return true;
    },
    icon(n) { return "M0,0L1,1Z"; },
    svg() { return ""; },
    kinds(k) { return this.shows.filter((s) => s.kind === k); }
  };
}
/** Face as body.js sees it: a recorder of its public calls */
function fakeFace() {
  return {
    full: true, sleeping: false, dozing: false, shut: false, muted: false, state: "idle", baseMood: null, calls: [], chirps: 0,
    base(n) { this.calls.push("base " + n); this.baseMood = n || null; },
    set(n, ms) { this.calls.push("set " + n); }, look() {}, bounce() {}, shake() {}, blink() {},
    chirp() { this.chirps++; },
    metrics() { return { cx: 640, cy: 376, w: 686, h: 416, W: 1280, H: 800 }; },
    eyes() { return null; }
  };
}
/** just enough of a document for plug.js's style tag and body.js's checks: hidden, body classes, #mins */
function fakeDoc(o) {
  o = o || {};
  const el = () => ({ style: {}, classList: { add() {}, remove() {}, contains: () => false, toggle() {} }, setAttribute() {}, appendChild() {}, removeChild() {},
    addEventListener() {}, textContent: "", id: "" });
  const d = {
    hidden: false, readyState: "complete", classes: new Set(o.classes || []), ids: o.ids || {},
    createElement: el, addEventListener() {},
    getElementById(id) { return d.ids[id] || null; }
  };
  d.head = el(); d.documentElement = el();
  d.body = el();
  d.body.classList.contains = (c) => d.classes.has(c);
  return d;
}
const ctxErrors = [];
/** one start of the page. o: ls, native (false = no FaridaNative), navigator, talk, doc, noPlug, plugStub, noMoments,
 *  realMoments, face (false = none), t (the clock), before(win) */
function env(o) {
  o = o || {};
  const clock = { t: o.t || T0 };
  const tm = makeTimers(clock);
  const win = {
    console: { log() {}, warn() {}, error(...a) { ctxErrors.push(a.join(" ")); } },
    setTimeout: tm.setTimeout, clearTimeout: tm.clearTimeout, setInterval: tm.setInterval, clearInterval: tm.clearInterval,
    navigator: o.navigator || {}, location: { search: "" }, Promise
  };
  win.window = win;
  if (o.ls !== null) win.localStorage = o.ls || makeLS();
  const natCalls = [];
  if (o.native !== false) {
    win.FaridaNative = Object.assign({
      version: () => 9, diag: () => "{}", log() {}, pageError() {},
      brightness: (v) => natCalls.push("brightness " + v), silent: () => {}
    }, o.native || {});
  }
  if (o.talk) win.Talk = o.talk;
  if (o.doc !== null) win.document = o.doc || fakeDoc();
  if (o.face !== false) win.Face = fakeFace();
  if (o.before) o.before(win);
  vm.createContext(win);
  let P = null;
  if (o.plugStub) win.FaridaPlug = o.plugStub;
  else if (!o.noPlug) {
    vm.runInContext(SRC.plug, win, { filename: "plug.js" });
    P = win.FaridaPlug;
    P.stop();
    P.clock = () => new Date(clock.t);
    P.card = function (c) { cards.push(c); return {}; };   // the card's looks are the plug's (its own tests): here, who asks for one
  }
  const cards = [];
  if (o.realMoments) vm.runInContext(SRC.moments, win, { filename: "moments.js" });
  else if (!o.noMoments) win.Moments = fakeMoments(clock);
  vm.runInContext(SRC.body, win, { filename: "body.js" });
  const e = {
    win, P, clock, tm, cards, natCalls,
    get B() { return win.Body; }, get M() { return win.Moments; }, get F() { return win.Face; },
    adv(ms) { clock.t += ms; tm.run(); },
    /** a native feed through the plug, as plug.js polls it from FaridaNative.diag() */
    bat(level, plugged, temp, extra) {
      const on = !!plugged && plugged !== "none";
      const b = { level, charging: on, plugged: plugged || "none" };
      if (temp !== undefined) b.temp = temp;
      P.emit("native", Object.assign({ bat: b, net: { type: "wifi", via: "lan" }, mob: 0 }, extra || {}));
      tm.run();
    },
    seen() { P.emit("seen", { who: "owner", name: "يوسف", pid: 1 }); tm.run(); },
    later() { return P.peekLater(true).map((x) => x.k); },
    laterText(k) { const x = P.peekLater(true).filter((y) => y.k === k)[0]; return x ? x.t : ""; },
    errs() { return P ? P.errors.slice() : []; }
  };
  tm.run();
  return e;
}
function stripCode(s) {   // comments and string contents out (what's left is code)
  return s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1").replace(/"(?:[^"\\\n]|\\.)*"/g, '""').replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
}
/** face.js's expressions and their brightness (bright < 1 dims her eyes) */
function faceExpressions() {
  const out = {}, m = /const E = \{([\s\S]*?)\n  \};/.exec(SRC.face);
  if (!m) return null;
  const re = /^\s+(\w+):\s*\{(.*)\},?/gm;
  let r;
  while ((r = re.exec(m[1]))) { const b = /bright:\s*([\d.]+)/.exec(r[2]); out[r[1]] = b ? +b[1] : 1; }
  return out;
}

async function main() {
  ok(new Date(T0).getHours() === 10, "the test runs in Cairo time (TZ=Africa/Cairo)");

  // ---- 0. the files themselves
  let acorn = null;
  try { acorn = require(process.env.ACORN || "acorn"); } catch (e) { console.log("(acorn not found: the syntax check was skipped)"); }
  for (const k of ["moments", "body"]) {
    const s = SRC[k];
    if (acorn) {
      let e17 = null, e5 = null;
      try { acorn.parse(s, { ecmaVersion: 2017 }); } catch (e) { e17 = e; }
      try { acorn.parse(s, { ecmaVersion: 5 }); } catch (e) { e5 = e; }
      ok(!e17, k + ".js parses as ES2017" + (e17 ? ": " + e17.message : ""));
      ok(!e5, k + ".js parses as ES5" + (e5 ? ": " + e5.message : ""));
    }
    const code = stripCode(s);
    ok(!/\?\.|\?\?|=>|`|\bclass\b|\blet\b|\bconst\b|\.finished\b|\.finally\b|\.flatMap\b|\.flat\(|fromEntries|globalThis|queueMicrotask|AbortController|replaceChildren|ResizeObserver/.test(code),
      k + ".js: nothing newer than the old WebView has");
    ok(/^\/\/[^\n]*\n(\/\/[^\n]*\n)*\(function \(\) \{\n  "use strict";/.test(s) && /\n\}\)\(\);\n$/.test(s), k + ".js is one IIFE with \"use strict\"");
    ok(!/brightness|setBrightness|screenBrightness/i.test(code), k + ".js never touches the brightness");
    ok(!/\bFaridaNative\.\w+\s*\(/.test(code) || k === "body", k + ".js doesn't call the native bridge");
    ok(!/\.(open|say|sayWhenFree)\s*\(/.test(code.replace(/pcall\("open"\)/g, "")), k + ".js never opens a talk or speaks (R1)");
    ok(!/\b(fetch|XMLHttpRequest|sendBeacon|WebSocket)\b/.test(code), k + ".js makes no network call");
    const noPaths = s.replace(/"M[\d.,\-\sA-Za-z]+Z"/g, '""');   // the icons' path data ("38.33.78.65" is three numbers there)
    ok(!/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(noPaths) && !/\b[0-9a-f]{2}(:[0-9a-f]{2}){5}\b/i.test(s) && !/@[a-z0-9-]+\.[a-z]/i.test(s),
      k + ".js has no address, MAC or e-mail");
    const iv = (code.match(/setInterval\(/g) || []).length;
    ok(iv <= 1, k + ".js has at most one interval (" + iv + ")");
    ok(!/requestAnimationFrame/.test(code), k + ".js has no animation loop of its own");
  }
  ok(/setInterval\(tick, T\.tick\)/.test(SRC.body) && /tick: 10000/.test(SRC.body), "body.js: its one interval is 10 s");
  {   // Chrome 61 CSS: no flex gap, aspect-ratio, inset, :is / :where, backdrop-filter
    const css = (/var CSS = \[([\s\S]*?)\]\.join/.exec(SRC.moments) || ["", ""])[1];
    ok(css.length > 500, "moments.js has its CSS");
    ok(!/[{;]gap:|aspect-ratio|[{;]inset:|:is\(|:where\(|backdrop-filter/.test(css), "moments.js CSS: nothing Chrome 61 lacks");
    ok(!/brightness\(|opacity:\s*0?\.[0-4]\d*[;}](?![^{]*\.mo)/.test(css.replace(/@keyframes[^}]*\}[^}]*\}/g, "")), "moments.js CSS dims nothing");
    ok(/body:not\(\.face\) #moSlot\.on,body\.lightsout #moSlot\.on\{display:none\}/.test(css), "the slot hides with her small eyes and in the dark");
  }
  {   // her expressions here never dim her eyes (R12): every name used is one of face.js's, as bright as neutral or brighter
    const E = faceExpressions();
    ok(E && Object.keys(E).length > 20 && E.sad < 1 && E.neutral === 1, "face.js's expression table read (" + (E ? Object.keys(E).length : 0) + ")");
    const used = new Set();
    for (const k of ["moments", "body"]) {
      const re = /\.(?:set|base)\("(\w+)"/g;
      let r;
      while ((r = re.exec(SRC[k]))) used.add(r[1]);
    }
    const want = /var want = [^?]*\? "(\w+)"/.exec(SRC.body);
    ok(want && want[1] === "bored", "body.js's hungry look is «bored»");
    if (want) used.add(want[1]);
    ok(used.size >= 9, "the expressions used were found (" + [...used].join(", ") + ")");
    for (const n of used) {
      ok(E && E.hasOwnProperty(n), "the expression " + n + " is one of face.js's");
      ok(E && E[n] >= 1, "the expression " + n + " doesn't dim her eyes (bright " + (E && E[n]) + ")");
    }
    ok(!/"(sad|sleepy|asleep|tired|disappointed|shy|shush)"/.test(stripCode(SRC.moments + SRC.body).replace(/ALIAS = \{[^}]*\}/, "")) &&
      !/set\("(sad|sleepy|asleep|tired|disappointed|shy|shush)"/.test(SRC.moments + SRC.body), "no dimming expression is ever set");
    // the props only add light: the one style they put on a page element of hers is the canvas's short squash (transform)
    ok(!/faceBox"\)\.style|\.style\.(opacity|filter)\s*=\s*[^;]*(face|body)/.test(SRC.moments), "no opacity / filter on her face or the page");
    ok(/cv\.animate\(\[\{ transform: t\(1, 1\)/.test(SRC.moments) && !/cv\.style/.test(SRC.moments), "the chomp squash is a transform animation only");
  }
  {   // icons: Phosphor fill paths, the ones the moments use are all there
    const names = new Set();
    const re = /(?:icon\(c, |prop\(c, )"(\w+)"/g;
    let r;
    while ((r = re.exec(SRC.moments))) names.add(r[1]);
    for (const n of ["bolt", "drop", "batteryLow", "envelope", "gift", "umbrella", "snowflake", "cloud", "star", "heart"]) ok(names.has(n) || n === "steam", "a moment uses the " + n + " icon");
    const icons = /var ICON = \{([\s\S]*?)\n  \};/.exec(SRC.moments)[1];
    const paths = icons.match(/: "([^"]+)"/g).map((x) => x.slice(3, -1));
    ok(paths.length === 14 && paths.every((p) => /^M[\d.,\-\sA-Za-z]+Z$/.test(p)), "14 icon paths, path data only");
  }

  // ---- 1. loading: never throws, whatever is (not) around it
  {
    let threw = null;
    try { env({ noPlug: true }); } catch (e) { threw = e; }
    ok(!threw, "body.js loads with no FaridaPlug at all" + (threw ? ": " + threw.message : ""));
    threw = null;
    try {
      const stub = { stub: true, API: 1, on: () => () => {}, tool: () => false, context: () => false, later: () => false, dropLater: () => false, now: () => new Date(T0) };
      const e = env({ plugStub: stub });
      e.B.feed({ level: 15, charging: false, plugged: "" });
      ok(e.B.mood === "hungry", "with index.html's stand-in plug a reading still works");
    } catch (e) { threw = e; }
    ok(!threw, "body.js loads with the plug's stand-in" + (threw ? ": " + threw.message : ""));
    threw = null;
    try { const e = env({ noMoments: true }); e.bat(15, "none", 30); ok(e.B.mood === "hungry", "without Moments she's still hungry"); } catch (e) { threw = e; }
    ok(!threw, "body.js works without moments.js" + (threw ? ": " + threw.message : ""));
    threw = null;
    try {
      const win0 = {};
      Object.defineProperty(win0, "localStorage", { get() { throw new Error("SecurityError"); }, configurable: true });
      const e = env({ ls: null, before: (w) => Object.defineProperty(w, "localStorage", { get() { throw new Error("SecurityError"); }, configurable: true }) });
      e.bat(15, "none");
      ok(e.B.mood === "hungry", "a throwing localStorage changes nothing");
    } catch (e) { threw = e; }
    ok(!threw, "body.js loads when localStorage throws" + (threw ? ": " + threw.message : ""));
    const e = env({});
    const first = e.B;
    vm.runInContext(SRC.body, e.win, { filename: "body.js" });
    ok(e.B === first, "loaded twice: the first Body stays");
    ok(e.tm.intervals.size === 1 && [...e.tm.intervals.values()][0].ms === 10000, "one interval, 10 s");
    eq(e.errs(), [], "no errors at load");
    ok(e.P.has("how_are_you"), "the tool how_are_you is registered");
    const d = e.P.decls().filter((x) => x.name === "how_are_you")[0];
    ok(d && d.parameters && d.parameters.type === "OBJECT" && /عاملة إيه؟/.test(d.description) && /البطارية/.test(d.description), "its declaration (Egyptian, an OBJECT)");
    ok(!/[a-z]{4,}/.test(d.description.replace(/NAS/g, "")), "the declaration is in Arabic");
    ok(e.B.mood === "" && e.B.contextText() === "", "no reading: no mood, no context fact");
  }
  // moments.js with no page at all: it loads, says why it can't
  {
    let threw = null, e = null;
    try { e = env({ realMoments: true, doc: null }); } catch (x) { threw = x; }
    ok(!threw && e.win.Moments && e.win.Moments.API === 1, "moments.js loads with no document" + (threw ? ": " + threw.message : ""));
    if (e) {
      const M = e.win.Moments;
      eq(M.kinds.slice().sort(), ["aww", "battery", "bolt", "dust", "eat", "envelope", "gift", "heart", "shiver", "sparkles", "steam", "sweat", "umbrella", "zzz"], "the 14 kinds");
      ok(M.show("eat") === false && M.why === "no page", "no page: no moment (" + M.why + ")");
      ok(M.can("nope") === "unknown" && M.can("snow") === "no page" && M.can("sneeze") === "no page", "aliases: snow = shiver, sneeze = dust");
      ok(M.busy() === false && M.last === null && M.badge({ kind: "x", text: "y" }) === true && M.badge(null, "z") === false, "busy / last / badge with no page");
      e.bat(15, "none", 30);
      eq(e.errs(), [], "no errors from moments.js + body.js with no page");
    }
  }

  // ---- 2. hungry: thresholds with room (no flapping around 20 %)
  {
    const e = env({});
    e.bat(64, "none", 30);
    ok(e.B.mood === "ok" && e.M.shows.length === 0 && e.later().length === 0, "64 %: fine, nothing shown, nothing for later");
    e.adv(MIN); e.bat(21, "none", 30);
    ok(!e.B.st.hungry, "21 %: not hungry");
    e.adv(MIN); e.bat(19, "none", 30);
    ok(e.B.st.hungry && e.B.mood === "hungry" && e.B.counts.hungryOn === 1, "19 %: hungry");
    ok(e.later().indexOf("body-battery") >= 0 && /جعانة/.test(e.laterText("body-battery")) && /الشاحن/.test(e.laterText("body-battery")), "she'll tell him at his next «فريدة» (later)");
    ok(e.M.cur && e.M.cur.kind === "battery" && e.M.cur.id === "batt" && e.M.cur.text === "١٩٪" && e.M.cur.tone === "low", "the battery and «١٩٪» under her eyes");
    for (const lv of [20, 19, 20, 21, 22, 24, 20, 19, 23]) { e.adv(MIN); e.bat(lv, "none", 30); }
    ok(e.B.st.hungry && e.B.counts.hungryOn === 1 && e.B.counts.hungryOff === 0, "19-24 %: still hungry, no flapping (on " + e.B.counts.hungryOn + ", off " + e.B.counts.hungryOff + ")");
    ok(e.later().filter((k) => k === "body-battery").length === 1, "one waiting line, not one per reading");
    ok(e.M.cur.text === "٢٣٪", "the badge follows the level (" + e.M.cur.text + ")");
    e.adv(MIN); e.bat(25, "none", 30);
    ok(!e.B.st.hungry && e.B.counts.hungryOff === 1 && e.M.cur === null, "25 %: not hungry, the badge goes");
    ok(e.later().indexOf("body-battery") < 0, "the waiting line is dropped");
    for (const lv of [24, 21, 20]) { e.adv(MIN); e.bat(lv, "none", 30); }
    ok(!e.B.st.hungry && e.B.counts.hungryOn === 1, "back to 20-24 %: not hungry again until under 20");
    // starving
    for (const lv of [15, 9]) { e.adv(MIN); e.bat(lv, "none", 30); }
    ok(e.B.st.starving && e.B.mood === "starving" && e.M.cur.tone === "starving" && e.M.cur.text === "٩٪", "9 %: starving");
    ok(/أقل من ١٠٪/.test(e.laterText("body-battery")), "the waiting line says it's urgent now");
    for (const lv of [10, 11, 12, 10]) { e.adv(MIN); e.bat(lv, "none", 30); }
    ok(e.B.st.starving && e.B.counts.starveOn === 1, "10-12 %: still starving (no flapping)");
    e.adv(MIN); e.bat(13, "none", 30);
    ok(!e.B.st.starving && e.B.st.hungry, "13 %: hungry, not starving");
    eq(e.errs(), [], "no errors (hungry)");
  }
  // a reload at 15 %: she doesn't queue the same line again (it was said already)
  {
    const ls = makeLS();
    const a = env({ ls });
    a.bat(15, "none", 30);
    ok(a.later().indexOf("body-battery") >= 0, "15 %: waiting for his «فريدة»");
    a.P.takeLater();   // he called her: she said it
    const b = env({ ls, t: T0 + 20 * MIN });
    b.bat(15, "none", 30);
    ok(b.B.st.hungry && b.later().indexOf("body-battery") < 0, "after a reload: hungry, but not told twice");
    const c = env({ ls, t: T0 + 4 * HOUR });
    c.bat(14, "none", 30);
    ok(c.later().indexOf("body-battery") >= 0, "3 h later (a new day's worry): told again");
  }

  // ---- 3. plugged in: the eat moment, once per plug-in
  {
    const e = env({});
    e.bat(50, "none", 31);
    eq(e.M.calls, [], "the first reading: nothing (she didn't see the charger go in)");
    e.adv(MIN); e.bat(50, "ac", 31);
    const eat = e.M.kinds("eat");
    ok(eat.length === 1 && eat[0].opts.pct === 50 && eat[0].opts.sound === true, "plugged in: she eats the bolt (pct 50)");
    for (const lv of [51, 52, 53]) { e.adv(10000); e.bat(lv, "ac", 32); }
    ok(e.M.kinds("eat").length === 1, "more readings on the charger: no second eat");
    ok(e.B.mood === "charging" && e.B.contextText() === "البطارية ٥٣٪ وبتشحن", "the context fact: «البطارية ٥٣٪ وبتشحن»");
    e.adv(10000); e.bat(53, "none", 32);
    ok(e.M.kinds("aww").length === 1 && e.M.kinds("aww")[0].opts.sound === true, "unplugged: a little aww");
    e.adv(20000); e.bat(53, "usb", 32);
    ok(e.M.kinds("eat").length === 1, "in again a minute after the eat (a loose plug): no second eat");
    e.adv(20000); e.bat(53, "none", 32);
    ok(e.M.kinds("aww").length === 1, "out again: no second aww within 2 min");
    e.adv(3 * MIN); e.bat(52, "wireless", 32);
    ok(e.M.kinds("eat").length === 2, "a real new plug-in later: she eats again");
    for (let i = 0; i < 3; i++) { e.adv(MIN); e.bat(52 + i, "wireless", 32); }
    ok(e.M.kinds("eat").length === 2, "once per plug-in");
    // the eat waits for a talk to end, but not forever
    e.adv(3 * MIN); e.bat(52, "none", 32);
    e.adv(3 * MIN);
    e.P.emit("open", {});
    e.bat(52, "ac", 32);
    ok(e.M.kinds("eat").length === 2 && e.B.st.eatPending, "plugged in during a talk: it waits");
    e.adv(30000); e.P.emit("close", {}); e.adv(2000);
    ok(e.M.kinds("eat").length === 3 && !e.B.st.eatPending, "the talk ended: she eats");
    e.adv(3 * MIN); e.bat(52, "none", 32); e.adv(3 * MIN);
    e.M.refuse = "small";
    e.bat(52, "ac", 32);
    e.adv(10000); e.B.tick(); e.adv(10000); e.B.tick();
    ok(e.M.kinds("eat").length === 3 && e.B.st.eatPending, "her eyes are small (a screen up): it waits");
    e.adv(2 * MIN); e.B.tick();
    ok(!e.B.st.eatPending, "after 2 min it's let go");
    e.M.refuse = "";
    e.adv(MIN); e.B.tick();
    ok(e.M.kinds("eat").length === 3, "…and never comes late");
    ok(e.F.chirps === 0, "body.js itself never makes a sound (Moments decides, with silent / night / policy)");
    eq(e.errs(), [], "no errors (eat)");
  }
  // full on the charger: «شبعت!» once per plug-in
  {
    const e = env({});
    e.bat(90, "ac", 33);
    for (const lv of [97, 98, 99]) { e.adv(MIN); e.bat(lv, "ac", 33); }
    ok(e.M.kinds("sparkles").length === 0, "not full yet: nothing");
    e.adv(MIN); e.bat(100, "ac", 33);
    const s = e.M.kinds("sparkles");
    ok(s.length === 1 && s[0].opts.caption === "شبعت!" && s[0].opts.icon === "batteryFull", "100 % on the charger: «شبعت!»");
    for (let i = 0; i < 5; i++) { e.adv(MIN); e.bat(100, "ac", 33 + (i % 2)); }
    ok(e.M.kinds("sparkles").length === 1, "still full: once only");
    ok(e.B.mood === "full" && e.B.contextText() === "البطارية ١٠٠٪ ومليانة في الشاحن", "full: «ومليانة في الشاحن»");
    e.adv(MIN); e.bat(99, "none", 33); e.adv(3 * MIN); e.bat(100, "ac", 33);
    ok(e.M.kinds("sparkles").length === 1 && e.M.kinds("eat").length === 1, "plugged in full: the eat moment, no second «شبعت!»");
    const r = env({});
    r.bat(100, "ac", 33);
    r.adv(MIN); r.bat(100, "ac", 33);
    ok(r.M.calls.length === 0, "a reload full on the charger: nothing");
  }

  // ---- 4. a hot battery: sweat and steam until it cools; thresholds with room
  {
    const e = env({});
    e.bat(70, "none", 41);
    ok(!e.B.st.hot, "41 °C: fine");
    e.adv(MIN); e.bat(70, "none", 42);
    ok(!e.B.st.hot, "42 °C: fine (over 42 is hot)");
    e.adv(MIN); e.bat(70, "none", 43.5);
    ok(e.B.st.hot && e.B.mood === "hot" && e.B.counts.hotOn === 1, "43.5 °C: hot");
    ok(e.M.kinds("sweat").length === 1 && e.cards.length === 1 && /سخنة/.test(e.cards[0].title), "a sweat drop and a card «أنا سخنة شوية…»");
    ok(e.later().indexOf("body-hot") >= 0, "she'll tell him at his next «فريدة»");
    ok(e.M.cur && e.M.cur.kind === "hot" && e.M.cur.text === "٤٤°", "«٤٤°» under her eyes");
    ok(e.B.contextText() === "البطارية ٧٠٪ ومش في الشاحن والتابلت سخن (٤٤ درجة)", "the context fact says it's hot");
    e.adv(36000); e.B.tick();
    ok(e.M.kinds("steam").length === 1, "35 s later: steam");
    e.adv(36000); e.B.tick();
    ok(e.M.kinds("sweat").length === 2, "and sweat again");
    for (const tp of [41, 40, 39.5, 42.5, 40]) { e.adv(MIN); e.bat(70, "none", tp); }
    ok(e.B.st.hot && e.B.counts.hotOn === 1 && e.B.counts.hotOff === 0, "39-42 °C: still hot, no flapping");
    ok(e.cards.length === 1, "one card per 15 min");
    e.adv(15 * MIN); e.B.tick();
    ok(e.cards.length === 2, "15 min later: another card");
    e.adv(MIN); e.bat(70, "none", 38.9);
    ok(!e.B.st.hot && e.B.counts.hotOff === 1 && e.later().indexOf("body-hot") < 0 && e.M.cur === null, "38.9 °C: cooled, the line and the badge go");
    const n = e.M.shows.length;
    e.adv(5 * MIN); e.B.tick();
    ok(e.M.shows.length === n, "cool: no more sweat");
    e.adv(MIN); e.bat(70, "none", null);
    e.adv(MIN); e.P.emit("native", { bat: { level: 70, charging: false, plugged: "none" }, net: { type: "wifi", via: "lan" } }); e.tm.run();
    ok(!e.B.st.hot && e.B.B.temp === null, "no temperature: nothing changes");
    eq(e.errs(), [], "no errors (hot)");
  }

  // ---- 5. hungry: the tummy rumble now and then (more often while someone is near), starving: a card every 10 min
  {
    const e = env({});
    e.bat(30, "none", 30);
    e.seen();
    e.adv(MIN); e.bat(18, "none", 30);
    let r = e.M.kinds("battery");
    ok(r.length === 1 && r[0].opts.sound === true && r[0].opts.caption === "جعانة… ١٨٪", "hungry with him in front: a rumble «جعانة… ١٨٪» (a mood sound, if allowed)");
    e.adv(MIN); e.seen(); e.B.tick();
    ok(e.M.kinds("battery").length === 1, "a minute later: no second rumble");
    e.adv(4 * MIN); e.seen(); e.B.tick();
    ok(e.M.kinds("battery").length === 2, "5 min later: another");
    e.adv(6 * MIN); e.B.tick();   // nobody seen for 6 min
    ok(e.M.kinds("battery").length === 2, "nobody near: not every 5 min");
    e.adv(14 * MIN); e.B.tick();
    r = e.M.kinds("battery");
    ok(r.length === 3 && r[2].opts.sound === false, "nobody near: every 20 min, silently");
    ok(e.cards.length === 0, "hungry (not starving): no card");
    e.adv(MIN); e.bat(9, "none", 30);
    ok(e.cards.length === 1 && e.cards[0].title === "جعانة… وصّلني بالشاحن" && /٩٪/.test(e.cards[0].lines[0]), "starving: «جعانة… وصّلني بالشاحن» on the screen");
    e.adv(5 * MIN); e.B.tick();
    ok(e.cards.length === 1, "not again for 10 min");
    e.adv(5 * MIN); e.B.tick();
    ok(e.cards.length === 2, "10 min later: again");
    e.win.Talk = { state: "open", S: {} };
    e.adv(11 * MIN); e.B.tick();
    ok(e.cards.length === 2, "never during a talk");
    e.win.Talk.state = "idle";
    e.win.document.hidden = true;
    e.B.tick();
    ok(e.cards.length === 2, "never while the page is hidden");
    e.win.document.hidden = false; e.win.document.classes.add("lightsout");
    e.B.tick();
    ok(e.cards.length === 2, "never in the lamp's dark");
    e.win.document.classes.delete("lightsout");
    e.B.tick();
    ok(e.cards.length === 3, "the page back: the card");
    eq(e.errs(), [], "no errors (rumble)");
  }

  // ---- 6. her hungry look: heavy lids while someone is in front, never over her own states, let go when nobody's there
  {
    const e = env({});
    e.bat(15, "none", 30);
    ok(e.F.baseMood === null, "hungry, nobody near: her own face (so she can still fall asleep)");
    e.seen();
    ok(e.F.baseMood === "bored" && e.B.st.base === "bored", "someone in front: heavy lids (bored: as bright as ever)");
    e.win.Talk = { state: "open", S: {} };
    e.F.state = "speaking"; e.F.baseMood = "listening";   // talk.js's own state
    e.B.tick();
    ok(e.F.baseMood === "listening", "a talk: hers, untouched");
    e.win.Talk.state = "idle"; e.F.state = "idle"; e.F.baseMood = null;
    e.seen(); e.B.tick();
    ok(e.F.baseMood === "bored", "the talk over: heavy lids again");
    e.adv(3 * MIN); e.B.tick();
    ok(e.F.baseMood === null && e.B.st.base === "", "nobody for 2 min: let go");
    e.F.full = false; e.seen(); e.B.tick();
    ok(e.F.baseMood === null, "her small eyes (a screen): not then");
    e.F.full = true; e.seen(); e.B.tick();
    ok(e.F.baseMood === "bored", "full face again: heavy lids");
    e.adv(MIN); e.bat(15, "ac", 30);
    ok(e.F.baseMood === null, "plugged in: not hungry, let go");
    const n = env({ t: Date.parse("2026-12-20T23:30:00+02:00") });
    n.bat(15, "none", 30); n.seen();
    ok(n.F.baseMood === null, "at night: her own sleepy face");
    const o = env({});
    o.bat(15, "none", 30);
    o.F.baseMood = "tired";   // another part's mood
    o.seen(); o.B.tick();
    ok(o.F.baseMood === "tired" && o.B.st.base === "", "another mood held: never replaced");
    ok(!e.F.calls.some((c) => /^set (sad|sleepy|asleep|tired)/.test(c)), "never a dimming expression");
  }

  // ---- 7. the weather in her body
  const HOURS = (pops) => Array.from({ length: 24 }, (_, i) => ({ h: String((10 + i) % 24).padStart(2, "0") + ":00", t: 18, kind: "partly", pop: pops[i] || 0 }));
  const WX = (now, air, pops) => ({ now: Object.assign({ t: 18, feels: 17, hum: 60, wind: 10, wdir: 300, rain: 0, code: 2, kind: "partly", day: 1, time: "2026-12-20T10:00" }, now || {}),
    hours: HOURS(pops || []), days: [], tz: "Africa/Cairo", air: Object.assign({ aqi: 87, pm25: 30, pm10: 80, dust: 64 }, air || {}) });
  {
    const e = env({});
    const pick = (w, t) => { const p = e.B.pickWeather(w, t == null ? T0 : t); return p ? p.kind + (p.why ? ":" + p.why : "") : null; };
    ok(pick(WX()) === null, "the fixture (dust 64, AQI 87, 17 °C, pop 0): nothing — never a sneeze at 64");
    ok(/^dust/.test(pick(WX(null, { dust: 180 }))), "dust 180: a sneeze");
    ok(/^dust/.test(pick(WX(null, { dust: 64, aqi: 160 }))), "AQI 160: a sneeze");
    ok(pick(WX(null, { dust: 99, aqi: 149 })) === null, "dust 99, AQI 149: nothing");
    ok(/^shiver/.test(pick(WX({ feels: 9, t: 11 }))), "feels 9: a shiver");
    ok(/^shiver/.test(pick(WX({ feels: null, t: 11 }))), "11 °C (no feels-like): a shiver");
    ok(pick(WX({ feels: 12, t: 13 })) === null, "12 °C: not under 12");
    ok(/^sweat/.test(pick(WX({ feels: 36, t: 34 }))), "feels 36: sweat");
    ok(pick(WX({ feels: 35, t: 35 })) === null, "35 °C: not over 35");
    ok(pick(WX({ rain: 0.4 })) === "umbrella:rain now", "raining now (mm): the umbrella");
    ok(pick(WX({ code: 63 })) === "umbrella:rain now", "code 63: the umbrella");
    ok(pick(WX({ code: 95, kind: "storm" })) === "umbrella:rain now", "a storm: the umbrella");
    ok(pick(WX(null, null, [0, 0, 70])) === "umbrella:rain 70%", "70 % in 2 h: the umbrella");
    ok(pick(WX(null, null, [0, 0, 0, 60])) === "umbrella:rain 60%", "60 % in 3 h: the umbrella");
    ok(pick(WX(null, null, [0, 0, 0, 0, 0, 90])) === null, "90 % in 5 h: not yet");
    ok(pick(WX(null, null, [0, 0, 59])) === null, "59 %: no umbrella");
    ok(pick(WX(null, null, [0, 0, 0, 0, 0, 90]), T0 + 2 * HOUR + 5 * MIN) === "umbrella:rain 90%", "a copy 2 h old: the hours move with the clock");
    ok(pick(WX({ feels: 5 }), T0 + 3 * HOUR + MIN) === null, "a copy over 3 h old: not the weather now");
    ok(pick(WX({ rain: 1 }, { dust: 300 })) === "umbrella:rain now", "rain beats dust");
    ok(/^dust/.test(pick(WX({ feels: 5 }, { dust: 300 }))), "dust beats cold");
    const cap = e.B.pickWeather(WX({ feels: 9.6 }), T0).caption;
    ok(cap === "الجو برد، ١٠ درجة… البس تقيل", "the cold caption, Arabic digits (" + cap + ")");
    ok(pick(null) === null && pick({}) === null && pick({ now: "x", hours: "y", air: 5 }) === null, "no weather / junk: nothing");
  }
  {
    const ls = makeLS();
    const e = env({ ls });
    e.P.emit("home", { weather: WX({ feels: 9 }) }); e.tm.run();
    ok(e.M.calls.length === 0, "cold, nobody seen: nothing");
    e.seen();
    let s = e.M.kinds("shiver");
    ok(s.length === 1 && /برد/.test(s[0].opts.caption) && s[0].opts.sound === undefined, "someone in front: a shiver with «الجو برد…» (no sound)");
    e.adv(30000); e.seen(); e.adv(10 * MIN); e.seen(); e.B.tick();
    ok(e.M.kinds("shiver").length === 1, "seen again: not again within 2 h");
    e.adv(2 * HOUR); e.B.tick();
    ok(e.M.kinds("shiver").length === 1, "2 h later, nobody seen in the last minute: nothing");
    e.seen();
    ok(e.M.kinds("shiver").length === 2, "2 h later with someone in front: again");
    e.adv(2 * HOUR); e.P.emit("home", { weather: WX({ feels: 9, time: "2026-12-20T14:00" }) }); e.tm.run(); e.seen();
    e.adv(61000); e.B.tick();
    ok(e.M.kinds("shiver").length === 3, "(seen just now: shown at the seen)");
    const b = env({ ls, t: e.clock.t + 30 * MIN });
    b.P.emit("home", { weather: WX({ feels: 9, time: "2026-12-20T16:00" }) }); b.tm.run();
    b.seen();
    ok(b.M.calls.length === 0, "a reload: the 2 h are remembered");
    const c = env({});
    c.P.emit("home", { weather: WX(null, { dust: 180 }) }); c.tm.run();
    c.P.emit("open", {});
    c.seen();
    ok(c.M.calls.length === 0, "during a talk: no weather moment");
    c.P.emit("close", {}); c.adv(2000); c.seen();
    ok(c.M.kinds("dust").length === 1, "after it: the sneeze");
    const d = env({});
    d.M.refuse = "busy";
    d.P.emit("home", { weather: WX({ rain: 2 }) }); d.tm.run();
    d.seen();
    ok(d.M.shows.length === 0 && d.B.mem.wxAt === 0, "Moments busy: not counted as shown");
    d.M.refuse = ""; d.adv(15000); d.seen(); d.B.tick();
    ok(d.M.kinds("umbrella").length === 1, "free again: the umbrella");
    const n = env({ t: Date.parse("2026-12-20T23:10:00+02:00") });
    n.P.emit("home", { weather: WX({ feels: 9, time: "2026-12-20T23:00" }) }); n.tm.run();
    n.seen();
    ok(n.M.calls.length === 0, "at night: no weather moment");
    const m = env({ t: Date.parse("2026-12-20T06:30:00+02:00") });
    m.P.emit("home", { weather: WX({ feels: 9, time: "2026-12-20T06:00" }) }); m.tm.run();
    m.seen();
    ok(m.M.kinds("shiver").length === 1, "06:30: the morning shiver");
    const s2 = env({});
    s2.P.emit("home", { weather: WX({ feels: 9 }) }); s2.tm.run();
    s2.P.emit("speaking", { on: true });
    s2.seen();
    ok(s2.M.calls.length === 0, "while she speaks: nothing");
    for (const x of [e, b, c, d, n, m, s2]) eq(x.errs(), [], "no errors (weather)");
  }

  // ---- 8. how_are_you and the context fact
  {
    const talk = { state: "idle", S: { nasSeen: 0 }, minutes: () => ({ min: 12, of: 90, sessions: 3, max: 40, checks: 5 }) };
    const e = env({ talk });
    let r = await e.P.run({ name: "how_are_you", args: {} });
    ok(/مش عارفة البطارية/.test(r.result), "no reading yet: she says she doesn't know");
    e.P.emit("native", { bat: { level: 65, charging: true, plugged: "ac", temp: 31.2 }, net: { type: "wifi", via: "lan" }, mob: 0 }); e.tm.run();
    r = await e.P.run({ name: "how_are_you", args: {} });
    const t = r.result;
    ok(/^\(حالتك دلوقتي: /.test(t) && /\)$/.test(t), "a note for her, in brackets");
    for (const w of ["البطارية ٦٥٪ وبتشحني", "بتاكلي كهربا", "حرارتك ٣١ درجة وكويسة", "على واي فاي البيت والـ NAS بيرد", "فاضلك ٧٨ دقيقة كلام النهارده من ٩٠", "نسختك ٩"]) {
      ok(t.indexOf(w) >= 0, "how_are_you says «" + w + "»");
    }
    ok(!/[0-9]/.test(t.replace(/NAS/g, "")), "Arabic digits only");
    ok(e.M.shows.some((s) => s.kind === "bolt" && s.opts.face === false && s.opts.force === true), "a bolt beside her eyes while she answers (props only)");
    eq(e.P.contextFacts().filter((f) => /البطارية/.test(f)), ["البطارية ٦٥٪ وبتشحن"], "the context fact «البطارية ٦٥٪ وبتشحن»");
    ok(e.P.contextFacts().indexOf("البطارية ٦٥٪ وبتشحن") === 1, "after the time (order 60)");
    e.adv(MIN);
    e.P.emit("native", { bat: { level: 15, charging: false, plugged: "none", temp: 44 }, net: { type: "cell", via: "none" }, mob: 125829120 }); e.tm.run();
    r = await e.P.run({ name: "how_are_you", args: {} });
    for (const w of ["البطارية ١٥٪ ومش في الشاحن (جعانة)", "حرارتك ٤٤ درجة (سخنة)", "على داتا الموبايل والـ NAS مش بيرد", "صرفتي ١٢٠ ميجا داتا موبايل النهارده"]) {
      ok(r.result.indexOf(w) >= 0, "how_are_you says «" + w + "»");
    }
    ok(/١٥/.test(r.result) && /الشاحن/.test(r.result), "hungry: «١٥» and «الشاحن» (ideas.md #2's test)");
    ok(e.B.contextText() === "البطارية ١٥٪ ومش في الشاحن والتابلت سخن (٤٤ درجة)", "the context fact: unplugged and hot");
    e.adv(MIN);
    e.P.emit("native", { bat: { level: 40, charging: false, plugged: "usb", temp: 30 }, net: { type: "wifi", via: "ts" } }); e.tm.run();
    r = await e.P.run({ name: "how_are_you", args: {} });
    ok(/في الشاحن بس مش بتشحني/.test(r.result) && /واي فاي برا البيت وبتوصلي للبيت من بعيد/.test(r.result), "a weak charger, a Wi-Fi away from home");
    e.adv(MIN);
    e.P.emit("native", { bat: { level: 40, charging: false, plugged: "none" }, net: { type: "none", via: "none" } }); e.tm.run();
    r = await e.P.run({ name: "how_are_you", args: {} });
    ok(/مفيش نت خالص/.test(r.result), "no network at all");
    e.adv(31 * MIN);
    ok(e.B.contextText() === "" && /مش عارفة البطارية/.test(e.B.statusText()), "a reading 31 min old: not told as now");
    // no Talk: the minutes from #mins
    const f = env({ doc: fakeDoc({ ids: { mins: { textContent: "النهارده: ٢٠ من ٩٠ دقيقة" } } }) });
    f.bat(80, "none", 30);
    r = await f.P.run({ name: "how_are_you", args: {} });
    ok(/فاضلك ٧٠ دقيقة كلام النهارده من ٩٠/.test(r.result), "no Talk: the minutes from #mins");
    const g = env({ talk: { state: "idle", S: { nasSeen: 0 }, minutes: () => ({ min: 95, of: 90 }) } });
    g.bat(80, "none", 30);
    r = await g.P.run({ name: "how_are_you", args: {} });
    ok(/دقايق الكلام بتاعة النهارده خلصت/.test(r.result), "no minutes left: she says so");
    for (const x of [e, f, g]) eq(x.errs(), [], "no errors (how_are_you)");
  }

  // ---- 9. no native feed: navigator.getBattery() (feature-detected)
  {
    const listeners = {};
    const bm = { level: 0.15, charging: false, addEventListener: (ev, fn) => { listeners[ev] = fn; } };
    let asked = 0;
    const nav = { getBattery: () => { asked++; return Promise.resolve(bm); } };
    const e = env({ native: false, navigator: nav });
    e.adv(2000);
    await new Promise((r) => setImmediate(r));
    ok(asked === 1 && e.B.B.level === 15 && e.B.B.src === "web" && e.B.mood === "hungry", "no FaridaNative: the page's battery (15 %, hungry)");
    bm.charging = true; bm.level = 0.16;
    e.adv(MIN); listeners.chargingchange();
    ok(e.M.kinds("eat").length === 1 && e.B.mood === "charging", "charging from the page: she eats");
    const n = env({ navigator: { getBattery: () => { asked++; return Promise.resolve(bm); } } });
    const before = asked;
    n.adv(2000); n.B.tick();
    ok(asked === before, "a native bridge: getBattery waits");
    n.bat(70, "none", 30);
    n.adv(40000); n.B.tick();
    ok(asked === before && n.B.B.src === "native", "the native feed came: getBattery never asked");
    const m = env({ navigator: { getBattery: () => { asked++; return Promise.resolve(bm); } } });
    m.adv(31000); m.B.tick();
    await new Promise((r) => setImmediate(r));
    ok(asked === before + 1 && m.B.B.src === "web", "no native battery for 30 s: the page's");
    const q = env({ native: false, navigator: {} });
    q.adv(2000); q.B.tick();
    ok(q.B.mood === "", "no battery anywhere: nothing, no error");
    for (const x of [e, n, m, q]) eq(x.errs(), [], "no errors (getBattery)");
  }

  // ---- 10. privacy and R12 across everything
  {
    const ls = makeLS();
    const e = env({ ls });
    e.bat(15, "none", 44);
    e.seen(); e.adv(MIN); e.seen();
    e.P.emit("home", { weather: WX({ feels: 8 }) }); e.tm.run(); e.seen();
    const all = JSON.stringify(e.B.log) + JSON.stringify([...ls._m.entries()].filter(([k]) => k !== "plugLater")) + JSON.stringify(e.B.st) + JSON.stringify(e.M.shows);
    ok(all.indexOf("يوسف") < 0, "a name seen is never kept or logged");
    ok(e.natCalls.length === 0, "the native bridge's brightness is never called");
    ok(ls.getItem("bodyState") && JSON.parse(ls.getItem("bodyState")).wxAt === e.clock.t, "what she remembers: times only");
  }

  // ---- 11. a time from the future in storage (the clock went back) is forgotten
  {
    const ls = makeLS({ bodyState: JSON.stringify({ eatAt: T0 + 5 * HOUR, wxAt: T0 + 9 * HOUR, rumbleAt: "x" }) });
    const e = env({ ls });
    ok(e.B.mem.eatAt === 0 && e.B.mem.wxAt === 0 && e.B.mem.rumbleAt === 0, "future / junk times: forgotten");
    e.bat(50, "none", 30); e.adv(MIN); e.bat(50, "ac", 30);
    ok(e.M.kinds("eat").length === 1, "so she still eats");
  }

  if (ctxErrors.length) { fails++; console.log("FAIL: console errors in the contexts:\n  " + ctxErrors.join("\n  ")); }
  console.log(passes + " checks");
  if (fails) { console.log(fails + " failed"); process.exit(1); }
  console.log("no errors");
  process.exit(0);
}
main().catch((e) => { console.log("FAIL: " + (e && e.stack || e)); process.exit(1); });
