"use strict";
// TZ=Africa/Cairo node seen_test.js: seen.js (build 22: who the house's cameras saw, on her screen; a still away from
// home, the video at home) on the real plug.js in a bare context: a small fake DOM, a fake NAS (fetch: the events feed
// and the stills), a fake FaridaNative (clip / clipResult), fake Office / Talk / Face / Room, a fake localStorage, a
// test clock (FaridaPlug.clock), fake URL / Image / AbortController. Prints «no errors» and exits 0 when all pass.
// SEEN_JS=<path> / PLUG_JS=<path> run it on other copies; ACORN=<path to acorn> checks the syntax (plain ES5).
const fs = require("fs"), path = require("path"), vm = require("vm");
const ASSETS = path.join(__dirname, "..", "app", "src", "main", "assets");
const PLUG = process.env.PLUG_JS || path.join(ASSETS, "plug.js");
const SEEN = process.env.SEEN_JS || path.join(ASSETS, "seen.js");
const SRC = { plug: fs.readFileSync(PLUG, "utf8"), seen: fs.readFileSync(SEEN, "utf8") };

let fails = 0, checks = 0;
function ok(cond, what) { checks++; if (!cond) { fails++; console.log("FAIL: " + what); } }
function eq(a, b, what) { checks++; const s1 = JSON.stringify(a), s2 = JSON.stringify(b); if (s1 !== s2) { fails++; console.log("FAIL: " + what + "\n   got:  " + s1 + "\n   want: " + s2); } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let unhandled = 0;
process.on("unhandledRejection", (e) => { unhandled++; console.log("unhandled rejection: " + (e && e.message)); });

// ---------------------------------------------------------------- a small DOM (what plug.js and seen.js use)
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
    key: (i) => [...m.keys()][i] || null, get length() { return m.size; }, dump: () => Object.fromEntries(m),
  };
}

/** a spy Face: her calls; seen() wakes her from an idle sleep (not a doze), like face.js */
function makeFace() {
  const calls = [];
  const F = {
    calls, sleeping: false, dozing: false, expression: "neutral", full: true,
    set(n) { calls.push("set:" + n); }, look() { calls.push("look"); }, bounce() {}, blink() {}, chirp() { calls.push("chirp"); },
    seen() { calls.push("seen"); if (this.sleeping && !this.dozing) this.sleeping = false; },
    metrics() { return { cx: 640, cy: 376, w: 686, h: 420, W: 1280, H: 800 }; },
  };
  F.sets = () => calls.filter((c) => c.startsWith("set:")).map((c) => c.slice(4));
  return F;
}
/** talk.js's sleep / wake rules (Talk.wakeUp / Talk.sleep) */
function makeTalk() {
  return {
    state: "idle", asleep: false, silent: false, S: {}, wakes: [], sleeps: [],
    wakeUp(why) { if (!this.asleep || this.state !== "idle" || this.silent) return false; this.asleep = false; this.wakes.push(why); return true; },
    sleep(why) { if (this.state !== "idle" || this.asleep || this.silent) return false; this.asleep = true; this.sleeps.push(why); return true; },
  };
}
/** office.js's API: place() home | away | offline; houseOk() = at home, or his face in the last minute */
function makeOffice() {
  return { _place: "home", _owner: false, no: 0, place() { return this._place; }, away() { return this._place !== "home"; },
    houseOk() { return this._place === "home" || this._owner; }, camsNo() { this.no++; return true; } };
}

/** the NAS: GET nas/farida/events?since=<t> → {now, items}, nas/farida/event/<id>.jpg; mode: ok | 404 | 502 | net | hang | bad.
 *  Build 73: knows = it says when an event is on ("live": nas.live or null), &mix=<id> → how its split screen is (nas.mix[id]) */
function makeNas(clock) {
  const nas = { events: [], skew: -5000, mode: "ok", jpg: {}, calls: [], signals: [], n: 0, seq: 0, knows: false, live: null, mix: {}, mixAsked: [] };
  nas.on = (id) => { nas.knows = true; nas.live = { id: id || (0xabc000 + (++nas.n)).toString(16).padStart(12, "0"), at: nas.now() - 2, last: nas.now() }; return nas.live.id; };
  nas.off = () => { nas.live = null; };
  nas.now = () => (clock.t + nas.skew) / 1000;   // its clock, 5 s behind hers
  /** an event `agoS` seconds ago (its clock), added now */
  nas.add = (label, agoS, extra) => {
    const id = (++nas.n).toString(16).padStart(12, "0"), now = nas.now();
    const e = Object.assign({ id, t: now + (++nas.seq) * 0.001, at: now - agoS, cam: "Cam2", label, jpg: true, vid: false, from: 0, till: 0 }, extra || {});
    nas.events.push(e);
    return id;
  };
  const resp = (status, body, blob) => ({ ok: status >= 200 && status < 300, status,
    json: () => (body === undefined ? Promise.reject(new SyntaxError("not JSON")) : Promise.resolve(JSON.parse(JSON.stringify(body)))),
    blob: () => Promise.resolve(blob || { size: 2, type: "application/json" }) });
  nas.fetch = (url, opts) => {
    url = String(url);
    nas.calls.push(url);
    nas.signals.push(opts && opts.signal ? opts.signal : null);
    if (nas.mode === "net") return Promise.reject(new TypeError("Failed to fetch"));
    if (nas.mode === "hang") return new Promise(() => {});
    let m = /^nas\/farida\/events\?since=([0-9.]+)(?:&mix=([0-9a-f]{12}))?(?:&now=[01]{4}-[a-z]{2,12}(?:&mic=1)?(?:&act=\d+)?(?:&g=1)?)?$/.exec(url);
    if (m) {
      if (nas.mode === "404") return Promise.resolve(resp(404, {}));
      if (nas.mode === "502") return Promise.resolve(resp(502, { error: "no nas" }));
      if (nas.mode === "bad") return Promise.resolve(resp(200, { nope: 1 }));
      if (nas.mode === "notjson") return Promise.resolve(resp(200, undefined));
      const since = +m[1];
      let l = nas.events.filter((e) => e.t > since).sort((a, b) => a.t - b.t);
      if (l.length > 20) l = l.slice(-20);
      const o = { now: nas.now(), items: l };
      if (nas.act) o.act = nas.act;
      if (nas.knows) {
        o.live = nas.live;
        if (m[2]) { nas.mixAsked.push(m[2]); o.mix = Object.assign({ id: m[2], is: "soon", till: 0 }, nas.mix[m[2]] || {}); }
      }
      return Promise.resolve(resp(200, o));
    }
    m = /^nas\/farida\/event\/([0-9a-f]{12})\.jpg$/.exec(url);
    if (m) {
      const st = nas.jpg[m[1]] || 200;
      if (st === "broken") return Promise.resolve(resp(200, undefined, { size: 100, type: "image/jpeg", broken: true }));
      if (st === "html") return Promise.resolve(resp(200, undefined, { size: 100, type: "text/html" }));
      return Promise.resolve(st === 200 ? resp(200, undefined, { size: 4096, type: "image/jpeg" }) : resp(st, { error: "x" }));
    }
    return Promise.resolve(resp(404, {}));
  };
  return nas;
}

// Sunday 20 Dec 2026, 14:35 in Cairo (UTC+2 in winter)
const T0 = Date.UTC(2026, 11, 20, 12, 35, 0);
const cairo = (y, mo, d, h, mi) => Date.UTC(y, mo - 1, d, h - 2, mi || 0);
const TOOL = "show_camera_event";

/**
 * one start of her page: plug.js, then seen.js. opts: at (the clock, ms), ls, native (false = none, "noclip" = an older
 * APK, "nocams" = builds 22-72), office (false = none), talk (false = none), face
 */
function page(opts) {
  opts = opts || {};
  const clock = { t: opts.at || T0 };
  const ctx = { console: { log() {}, warn() {}, error() {} }, setTimeout, clearTimeout, setInterval, clearInterval };
  ctx.window = ctx; ctx.self = ctx;
  ctx.addEventListener = () => {}; ctx.removeEventListener = () => {};
  ctx.performance = { now: () => Date.now() };
  ctx.document = makeDom();
  ctx.localStorage = opts.ls || makeLS();
  ctx.innerWidth = 1280; ctx.innerHeight = 800;
  ctx.Face = opts.face || makeFace();
  if (opts.talk !== false) ctx.Talk = makeTalk();
  if (opts.office !== false) ctx.Office = makeOffice();
  ctx.Room = { state: "light" };
  ctx.FaridaDiag = { lines: [], add(kind, e, where) { this.lines.push(String(kind) + " " + String(where) + " " + String(e && e.message)); } };
  const nat = { clips: [], answer: "ok", result: "", cams: [], camsAnswer: "ok", camsResult: "" };
  if (opts.native !== false) {
    ctx.FaridaNative = { version: () => 22, diag: () => "{}" };
    if (opts.native !== "noclip") {
      ctx.FaridaNative.clip = (json) => { nat.clips.push(json); return nat.answer; };
      ctx.FaridaNative.clipResult = () => nat.result;
      if (opts.native !== "nocams") {   // build 73
        ctx.FaridaNative.camsEvent = (id) => { nat.cams.push(id); return nat.camsAnswer; };
        ctx.FaridaNative.camsResult = () => nat.camsResult;
      }
    }
  }
  const nas = makeNas(clock);
  ctx.fetch = nas.fetch;
  const urls = { made: [], revoked: [] };
  ctx.URL = { createObjectURL(b) { const u = "blob:farida/" + (urls.made.length + 1) + (b && b.broken ? "-broken" : ""); urls.made.push(u); return u; },
    revokeObjectURL(u) { urls.revoked.push(u); } };
  ctx.Image = function Image() {   // decodes later; a broken one says onerror (never inside the page)
    const el = ctx.document.createElement("img");
    let src = "";
    Object.defineProperty(el, "src", { get: () => src, set: (v) => { src = String(v); setTimeout(() => { if (/-broken$/.test(src)) { if (el.onerror) el.onerror(); } else if (el.onload) el.onload(); }, 2); } });
    return el;
  };
  const aborts = { n: 0 };
  ctx.AbortController = class { constructor() { this.signal = { aborted: false }; } abort() { this.signal.aborted = true; aborts.n++; } };
  vm.createContext(ctx);
  vm.runInContext(SRC.plug, ctx, { filename: "plug.js" });
  const P = ctx.FaridaPlug;
  P.stop();
  P.clock = () => new Date(clock.t);
  // a spy of plug's card (its own is tested in plug_test.js): one at a time, a newer card takes the older out of the page
  const cards = [], cardEls = [], closed = { n: 0 };
  P.card = (o) => {
    cardEls.forEach((x) => { x.on = false; x.parentNode = null; });
    const el = { on: true, parentNode: {}, o, classList: { contains: (c) => c === "on" && el.on } };
    cards.push(o); cardEls.push(el);
    return el;
  };
  P.closeCard = () => { const el = cardEls.find((x) => x.on); if (!el) return false; el.on = false; closed.n++; return true; };
  vm.runInContext(SRC.seen, ctx, { filename: "seen.js" });
  const S = ctx.FaridaSeen;
  S.stop();          // the test asks the NAS itself (S.poll())
  S.pace = 0.02;     // her timing 50 times faster
  S.cfg.fetchMs = 300; S.cfg.clipNoneMs = 400; S.cfg.clipLostMs = 3000;
  const pg = {
    ctx, P, S, nas, nat, cards, cardEls, closed, urls, aborts, clock, ls: ctx.localStorage, F: ctx.Face, T: ctx.Talk, O: ctx.Office, R: ctx.Room,
    set(ms) { clock.t = ms; },
    tick(ms) { clock.t += ms; },
    seen(who, pid) { return P.emit("seen", { who, pid: pid || who + Math.random() }); },
    screen() { return ctx.document.getElementById("screen-seen"); },
    tiles() { const s = pg.screen(); return s ? s.querySelectorAll(".sntile") : []; },
    labels() { return pg.tiles().map((t) => t.querySelector(".snl").textContent); },
    times() { return pg.tiles().map((t) => t.querySelector(".snw").textContent); },
    more() { const s = pg.screen(); return s ? s.querySelector(".snmore").textContent : ""; },
    hide() { return P.hideScreen(); },
    db() { return JSON.parse(ctx.localStorage.getItem("seenCam") || "null"); },
    async poll(since) { const r = await S.poll(since); await wait(15); return r; },
  };
  return pg;
}
const noErr = (pg, what) => { eq(pg.P.errors, [], what + ": no plug errors"); eq(pg.ctx.FaridaDiag.lines, [], what + ": nothing for FaridaDiag"); };

(async function main() {
  // ---------------------------------------------------------------- the ground rules
  ok(new Date(2026, 11, 20, 14, 35).getTimezoneOffset() === -120, "run with TZ=Africa/Cairo (the tablet's time zone)");
  {
    const s = SRC.seen;
    let acorn = null;
    try { acorn = require(process.env.ACORN || "acorn"); } catch (e) { console.log("(acorn not found: the syntax check was skipped)"); }
    let code = s, bare = s;
    if (acorn) {
      let ast = null, e5 = null;
      try { ast = acorn.parse(s, { ecmaVersion: 5 }); } catch (x) { e5 = x; }
      ok(!e5, "seen.js parses as ES5" + (e5 ? ": " + e5.message : ""));
      const top = ast && ast.body;
      const call = top && top.length === 1 && top[0].type === "ExpressionStatement" && top[0].expression.type === "CallExpression" && top[0].expression;
      const fnb = call && call.callee.type === "FunctionExpression" && call.callee.body.body;
      ok(!!fnb && fnb[0] && fnb[0].directive === "use strict", "seen.js: one IIFE, \"use strict\" first");
      // the code only: comments and strings blanked by the tokenizer
      const cut = [], com = [];
      for (const t of acorn.tokenizer(s, { ecmaVersion: 5, onComment: (b, txt, st, en) => { cut.push([st, en]); com.push([st, en]); } })) if (t.type.label === "string") cut.push([t.start, t.end]);
      const blank = (src, l) => { l.sort((a, b) => b[0] - a[0]); for (const [st, en] of l) src = src.slice(0, st) + " ".repeat(en - st) + src.slice(en); return src; };
      code = blank(s, cut);
      bare = blank(s, com);
    } else { bare = s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, ""); code = bare.replace(/"(?:[^"\\]|\\.)*"/g, '""'); }
    ok(!/=>/.test(code), "seen.js: no arrow function");
    ok(!/\blet\b|\bconst\b/.test(code), "seen.js: no let / const");
    ok(!/`/.test(code), "seen.js: no template literal");
    ok(!/\bclass\b/.test(code), "seen.js: no class");
    ok(!/setInterval\s*\(/.test(code), "seen.js: no interval of its own (a setTimeout chain)");
    ok(!/console\./.test(code), "seen.js: nothing to the console");
    ok(!/\?\.|\?\?|\.finally\(|\.flat\(|fromEntries|globalThis|queueMicrotask|replaceChildren|\.animate\(/.test(code), "seen.js: nothing newer than her old WebView has");
    ok(/typeof W\.AbortController === "function"/.test(bare) && (bare.match(/AbortController/g) || []).length === 2, "seen.js: AbortController only where the WebView has it");
    ok(!/[{;\s"]gap\s*:|aspect-ratio|[{;\s"]inset\s*:|:is\(|:where\(|backdrop-filter/.test(bare), "seen.js: CSS a Chrome 61 WebView knows");
    ok(!/192\.168\.|https?:\/\/|AIza|[0-9a-f]{2}(:[0-9a-f]{2}){5}/i.test(s), "seen.js: no address, link, key or MAC");
    ok(!/\.chirp\(|new Audio|AudioContext|\.play\(/.test(code), "seen.js: no sound of its own");
    ok(/"M192,72V184a16,16,0,0,1-16,16H32/.test(s), "seen.js: Phosphor's video-camera (fill)");
  }

  // ---------------------------------------------------------------- 1. her first start: old events are only remembered
  {
    const pg = page(), { P, S, nas } = pg;
    ok(S && S.v === 1 && S.stub === false && typeof S.hb === "function" && typeof S.state === "function" && typeof S.poll === "function", "seen.js loads: FaridaSeen");
    ok(!P.has(TOOL), "no tool before the NAS answered");
    ok(pg.screen() && P.screens().indexOf("seen") >= 0, "its screen is a plug screen «seen»");
    const old1 = nas.add("البوابة", 2 * 3600), old2 = nas.add("السطح", 40 * 60), fresh = nas.add("الجنينة", 60);
    const r = await pg.poll();
    ok(r && r.ok && r.n === 1, "the first answer: one new event (" + JSON.stringify(r) + ")");
    ok(nas.calls[0] === "nas/farida/events?since=0", "the first question asks for all it keeps: " + nas.calls[0]);
    ok(nas.signals[0] && typeof nas.signals[0].aborted === "boolean", "an AbortController's signal goes with it");
    eq(P.shown(), "seen", "the fresh one shows at once (at home, no clip)");
    eq(pg.labels(), ["الجنينة"], "only the fresh one, not the two older than 30 min");
    eq(pg.times(), ["٢:٣٤ م"], "its time on her clock (the NAS's 5 s behind)");
    const db = pg.db();
    ok(db && db.s.indexOf(old1) >= 0 && db.s.indexOf(old2) >= 0 && db.s.indexOf(fresh) >= 0, "all three are «shown» now");
    eq(db && db.c, nas.events[2].t, "the cursor is the NAS's largest t");
    ok(P.has(TOOL) && P.isHouse(TOOL), "her tool show_camera_event, a house tool, once the NAS answered");
    ok(pg.F.sets().slice(-1)[0] === "surprised", "her face: surprised");
    await wait(40);
    ok(pg.F.sets().slice(-1)[0] === "curious", "then curious");
    const t = pg.tiles()[0];
    ok(t && t.classList.contains("pic") && t.querySelector(".snimg") && /^blob:farida\//.test(t.querySelector(".snimg").src), "its still: a blob → an object URL → the picture");
    ok(nas.calls.indexOf("nas/farida/event/" + fresh + ".jpg") >= 0, "the still asked at nas/farida/event/<id>.jpg");
    eq(S.state().counts, { g: 1, s: 1, v: 0, f: 0, c: 0, l: 0, m: 0 }, "today: 1 got, 1 still");
    eq(S.hb(), "g1-s1", "her heartbeat word (only what isn't 0)");
    // a second start: the same events are not news
    pg.hide();
    eq(pg.urls.revoked, pg.urls.made, "the object URLs revoked when it goes");
    eq(pg.tiles().length, 0, "its tiles gone with it");
    await wait(30);
    const pg2 = page({ ls: pg.ls });
    pg2.nas.events = nas.events.slice();
    pg2.clock.t = pg.clock.t;
    const r2 = await pg2.poll();
    ok(r2.ok && r2.n === 0 && pg2.P.shown() === "" && pg2.S.state().pending.length === 0, "a second start: nothing new, nothing shows");
    ok(pg2.P.has(TOOL), "a second start: her tool at once (the NAS answered before)");
    noErr(pg, "first start");
  }

  // ---------------------------------------------------------------- 2. away: his face → the still; without it → a card
  {
    const pg = page(), { P, S, nas, O } = pg;
    await pg.poll();
    O._place = "away"; O._owner = true;
    const a = nas.add("البوابة", 20, { vid: true, from: 1, till: 5 });
    await pg.poll();
    eq(P.shown(), "seen", "away with his face: the still at once");
    eq(pg.labels(), ["البوابة"], "away: the event's place");
    eq(pg.nat.clips.length, 0, "away: never the video");
    eq(pg.nas.calls.filter((u) => /events/.test(u)), ["nas/farida/events?since=0", "nas/farida/events?since=0"], "no event yet: the cursor is still 0");
    pg.hide();
    await wait(30);
    // without his face: a card, no picture
    O._owner = false;
    const b = nas.add("الجراج", 10);
    await pg.poll();
    eq(P.shown(), "", "away without his face: no screen");
    eq(pg.cards.length, 1, "a card");
    const c = pg.cards[0];
    ok(c && c.title === "الكاميرا شافت حد" && c.lines[0] === "عند الجراج الساعة ٢:٣٤ م" && c.lines[1] === "دوس عشان تشوف" && c.ms === 30000 && /^M192,72/.test(c.icon),
      "the card: «الكاميرا شافت حد» / «عند الجراج الساعة ٢:٣٤ م» / «دوس عشان تشوف», 30 s: " + JSON.stringify(c));
    eq(S.state().why, "his face", "its group waits for his face");
    ok(/since=\d+\.\d+$/.test(nas.calls.filter((u) => /events/.test(u))[2]) && nas.calls.filter((u) => /events/.test(u))[2] === "nas/farida/events?since=" + nas.events[0].t && S.state().cursor === nas.events[1].t, "then it asks from the cursor (the NAS's largest t): " + nas.calls.filter((u) => /events/.test(u))[2]);
    eq(S.state().pending, [b], "still pending");
    S.consider("again"); await wait(80);
    eq(pg.cards.length, 1, "one card per group");
    // his face → it shows by itself
    O._owner = true;
    pg.seen("owner", "o1");
    eq(P.shown(), "seen", "his face: the card's still shows by itself");
    eq(pg.labels(), ["الجراج"], "the card's event");
    eq([pg.cardEls[0].on, pg.closed.n], [false, 1], "its picture came: the card «دوس عشان تشوف» goes (it sat over the still)");
    pg.hide();
    await wait(30);
    // the next one: a card; a tap on it (his deliberate tap, no face needed: the faces' models may be off at work) shows it
    O._owner = false;
    const d = nas.add("البوابة", 5);
    await pg.poll();
    eq(pg.cards.length, 2, "the next event: its own card");
    pg.cards[1].tap();
    await wait(5);
    eq([P.shown(), pg.labels(), O.no], ["seen", ["البوابة"], 0], "a tap on the card (no face in front): the still, never office.js's «no» card");
    eq(pg.cardEls[1].on, false, "and the card gone");
    void c;
    pg.hide();
    await wait(30);
    // a card's group that waited more than 3 h doesn't show by itself any more
    O._owner = false;
    const e = nas.add("السطح", 5);
    await pg.poll();
    eq(pg.cards.length, 3, "another card");
    pg.tick(3 * 3600000 + 60000);
    O._owner = true;
    pg.seen("owner", "o2");
    eq(P.shown(), "", "his face 3 h after it: the old card's event doesn't show");
    ok(S.state().pending.indexOf(e) < 0, "and it is dropped");
    eq(S.state().counts.c, 3, "three cards counted");
    eq(pg.cardEls[2].on, true, "no picture: that card stays its 30 s");
    // another part's card took the place of ours: the still comes, that card stays
    O._owner = false;
    const f = nas.add("الجنينة", 3);
    await pg.poll();
    eq(pg.cards.length, 4, "a card for the next one");
    P.card({ title: "غيره" });
    const n0 = pg.closed.n;
    O._owner = true;
    pg.seen("owner", "o3");
    eq([P.shown(), pg.labels(), pg.closed.n, pg.cardEls[4].on], ["seen", ["الجنينة"], n0, true], "his face: its still; another part's card over ours isn't closed");
    pg.hide();
    await wait(30);
    void a; void d; void f;
    noErr(pg, "away");
  }

  // ---------------------------------------------------------------- 3. at home: a fresh event with its clip → the video
  {
    const pg = page(), { P, S, nas, nat } = pg;
    await pg.poll();
    const g0 = nas.add("الجنينة", 300, { vid: true, from: 0, till: 4 });
    const g1 = nas.add("البوابة", 60, { vid: true, from: 2, till: 9.5 });
    const g2 = nas.add("", 30, { vid: true, from: 1.5, till: 6, cam: "Cam3" });
    const g3 = nas.add("البوابة", 45, { vid: false, jpg: true });
    await pg.poll();
    eq(nat.clips.length, 1, "FaridaNative.clip called once");
    const want = JSON.stringify({ items: [
      { id: g1, label: "البوابة", time: "٢:٣٤ م", from: 2, till: 9.5 },
      { id: g2, label: "Cam3", time: "٢:٣٤ م", from: 1.5, till: 6 }], sound: false });
    eq(nat.clips[0], want, "its JSON: the group's clips, oldest first, muted");
    eq(P.shown(), "", "no still while the video plays");
    eq(S.state().run && S.state().run.phase, "clip", "waiting for the player");
    ok([g0, g1, g2, g3].every((id) => pg.db().s.indexOf(id) >= 0), "the group and the older one (+N) are shown");
    P.emit("pause");
    nat.result = JSON.stringify({ ids: [g1, g2], ok: true, why: "", played: 2, at: Date.now() });
    P.emit("resume");
    await wait(30);
    eq([P.shown(), S.state().run, S.state().counts.v], ["", null, 1], "the player played it: no still, one video");
    // the player played nothing → the still instead
    const h = nas.add("البوابة", 20, { vid: true, from: 3, till: 8 });
    await pg.poll();
    eq(nat.clips.length, 2, "the next fresh one: the video again");
    P.emit("pause");
    nat.result = JSON.stringify({ ids: [h], ok: false, why: "no picture", played: 0, at: Date.now() });
    P.emit("resume");
    await wait(30);
    eq([P.shown(), pg.labels()], ["seen", ["البوابة"]], "nothing played: its still instead");
    eq(S.state().counts.f, 1, "one video failed");
    pg.hide();
    await wait(30);
    // an older word from the player is not this video's
    const k = nas.add("الجراج", 15, { vid: true, from: 1, till: 4 });
    await pg.poll();
    nat.result = JSON.stringify({ ids: [h], ok: false, why: "no picture", played: 0, at: Date.now() - 60000 });
    S.clipCheck();
    eq(S.state().run && S.state().run.phase, "clip", "an older video's word is not this one's");
    nat.result = JSON.stringify({ ids: [], ok: false, why: "err", played: 0, at: Date.now() });
    S.clipCheck();
    await wait(10);
    eq(P.shown(), "seen", "a broken player's word (no ids): the still");
    pg.hide();
    await wait(30);
    // he closed the player himself (✕ / back) before anything played: no still pops up after it
    const cl = nas.add("الجراج", 12, { vid: true, from: 1, till: 4 });
    await pg.poll();
    eq(S.state().run && S.state().run.phase, "clip", "a fresh one: the video");
    const fc0 = S.state().counts.f;
    nat.result = JSON.stringify({ ids: [cl], ok: false, why: "closed", played: 0, at: Date.now() });
    S.clipCheck();
    await wait(10);
    eq([P.shown(), S.state().run, S.state().counts.f], ["", null, fc0], "closed by him: no still, not counted as a failure");
    ok(pg.db().s.indexOf(cl) >= 0, "closed by him: it counts as shown (it doesn't come again)");
    await wait(30);
    // the player refuses ("not home": the native side knows better) → the still at once
    nat.answer = "not home";
    nas.add("البوابة", 10, { vid: true, from: 1, till: 4 });
    await pg.poll();
    eq(P.shown(), "seen", "the player refuses (not home): the still at once");
    pg.hide();
    await wait(30);
    // "busy" (the player before it is still closing: ClipActivity goes a moment after her page is back): again shortly;
    // still busy after its tries → the still
    nat.answer = "busy";
    let f0 = S.state().counts.f, n0 = nat.clips.length;
    nas.add("الجراج", 10, { vid: true, from: 1, till: 4 });
    await pg.poll();
    eq([P.shown(), S.state().run && S.state().run.phase, S.state().counts.f - f0], ["", "busy", 0], "the player busy: it asks again in a moment (no still, no failure yet)");
    await wait(S.cfg.busyMs * S.pace * (S.cfg.busyTries + 1) + 120);
    eq([P.shown(), nat.clips.length - n0, S.state().counts.f - f0], ["seen", S.cfg.busyTries + 1, 1], "still busy after its tries: the still (one failure)");
    pg.hide();
    await wait(30);
    // busy once (a video right after a video), then free: the video
    n0 = nat.clips.length; f0 = S.state().counts.f;
    const bz = nas.add("البوابة", 8, { vid: true, from: 1, till: 4 });
    await pg.poll();
    nat.answer = "ok";
    await wait(S.cfg.busyMs * S.pace + 60);
    eq([nat.clips.length - n0, nat.clips[nat.clips.length - 1] === nat.clips[nat.clips.length - 2], S.state().run && S.state().run.phase, S.state().counts.f - f0, P.shown()],
      [2, true, "clip", 0, ""], "busy once, then free: the same video plays (no still, no failure)");
    nat.result = JSON.stringify({ ids: [bz], ok: true, why: "", played: 1, at: Date.now() });
    S.clipCheck();
    await wait(30);
    eq(S.state().run, null, "that video over");
    // busy, and a talk opens while it waits: it stops before the player (nothing shown yet: no failure, not «shown»);
    // after the talk the same video
    nat.answer = "busy"; n0 = nat.clips.length; f0 = S.state().counts.f;
    const bt = nas.add("الجراج", 6, { vid: true, from: 1, till: 4 });
    await pg.poll();
    eq(S.state().run && S.state().run.phase, "busy", "busy again");
    pg.T.state = "listening";
    await wait(S.cfg.busyMs * S.pace + 60);
    eq([S.state().run, nat.clips.length - n0, S.state().counts.f - f0, pg.db().s.indexOf(bt) >= 0, S.state().pending.indexOf(bt) >= 0],
      [null, 1, 0, false, true], "a talk came while it waited: no video over her talk, nothing lost");
    nat.answer = "ok";
    pg.T.state = "idle";
    await wait(S.cfg.recheckMs * S.pace + 100);
    eq([nat.clips.length - n0, S.state().run && S.state().run.phase, P.shown()], [2, "clip", ""], "after the talk: the video");
    nat.result = JSON.stringify({ ids: [bt], ok: true, why: "", played: 1, at: Date.now() });
    S.clipCheck();
    await wait(30);
    eq(S.state().run, null, "that video over (2)");
    // no word at all and she was never paused → the still after a while
    nat.answer = "ok"; nat.result = "";
    nas.add("الجنينة", 10, { vid: true, from: 1, till: 4 });
    await pg.poll();
    eq(S.state().run && S.state().run.phase, "clip", "a video asked");
    await wait(S.cfg.clipNoneMs + 250);
    eq(P.shown(), "seen", "the player never came: the still");
    pg.hide();
    await wait(30);
    // an old event (20 min) with its clip: the still
    const clipsNow = nat.clips.length;
    nas.add("البوابة", 20 * 60, { vid: true, from: 1, till: 4 });
    await pg.poll();
    eq([nat.clips.length, P.shown()], [clipsNow, "seen"], "20 min old: the still, no video");
    pg.hide();
    await wait(30);
    // a bad from / till: no video for it
    nas.add("البوابة", 10, { vid: true, from: 5, till: 5 });
    await pg.poll();
    eq([nat.clips.length, P.shown()], [clipsNow, "seen"], "till ≤ from: the still");
    pg.hide();
    void k;
    noErr(pg, "home");
  }
  {
    const pg = page({ native: "noclip" }), { P, nas } = pg;
    await pg.poll();
    nas.add("البوابة", 10, { vid: true, from: 1, till: 4 });
    await pg.poll();
    eq(P.shown(), "seen", "an older APK (no FaridaNative.clip): the still");
    noErr(pg, "no clip");
  }

  // ---------------------------------------------------------------- 4. asleep: at night she stays asleep; by day she is woken
  {
    const pg = page({ at: cairo(2026, 12, 21, 1, 30) }), { P, S, nas, T } = pg;
    await pg.poll();
    T.asleep = true;
    const j = nas.add("البوابة", 30);
    await pg.poll();
    eq([P.shown(), S.state().why, T.wakes.length], ["", "night", 0], "01:30, asleep: it waits, she isn't woken");
    eq(S.nextMs(), 60000, "asleep at night: a question a minute");
    pg.set(cairo(2026, 12, 21, 7, 0));
    pg.R.state = "dark";
    S.consider("test"); await wait(5);
    eq([P.shown(), S.state().why, T.wakes.length], ["", "dark", 0], "07:00 in a dark room: it waits");
    pg.R.state = "light";
    S.consider("test"); await wait(5);
    eq(T.wakes, ["camera"], "07:00, the room lit: Talk.wakeUp(\"camera\")");
    ok(P.policy("sounds", { kind: "chirp" }) === false && P.policy("sounds", { kind: "alarm" }) === true, "her waking chirps are quiet for it (an alarm isn't)");
    eq(P.shown(), "", "not at once");
    await wait(60);
    eq([P.shown(), pg.labels()], ["seen", ["البوابة"]], "~1.7 s later: the still (5.5 h old, kept)");
    pg.hide();
    await wait(40);
    eq(T.sleeps, ["camera"], "after it: back to sleep (it was us who woke her)");
    ok(T.asleep, "asleep again");
    void j;
    // silent: Talk.wakeUp says no → it waits
    T.silent = true;
    nas.add("الجراج", 10);
    await pg.poll();
    eq([P.shown(), S.state().why], ["", "asleep"], "she can't be woken (silent): it waits");
    T.silent = false;
    await wait(100);
    eq(P.shown(), "seen", "then it shows");
    pg.hide();
    await wait(40);
    // a talk opened meanwhile: she isn't put back to sleep
    T.asleep = true; T.sleeps = [];
    nas.add("البوابة", 10);
    await pg.poll();
    await wait(60);
    eq(P.shown(), "seen", "woken again for the next");
    P.emit("open", {});
    T.state = "open";
    pg.hide();
    await wait(40);
    eq(T.sleeps, [], "a talk came: not put back to sleep");
    P.emit("close", {});
    T.state = "idle";
    noErr(pg, "asleep");
  }
  {
    const pg = page({ talk: false }), { P, nas, F } = pg;
    await pg.poll();
    F.sleeping = true;
    nas.add("البوابة", 10);
    await pg.poll();
    ok(F.calls.indexOf("seen") >= 0 && P.shown() === "", "her idle sleep by day: Face.seen() wakes her first");
    await wait(60);
    eq(P.shown(), "seen", "then the still");
    noErr(pg, "idle sleep");
  }

  // ---------------------------------------------------------------- 5. it waits while she is busy
  {
    const pg = page(), { P, S, nas, T, ctx } = pg;
    await pg.poll();
    T.state = "open";
    nas.add("البوابة", 10);
    await pg.poll();
    eq([P.shown(), S.state().why], ["", "talk"], "a talk: it waits");
    T.state = "idle";
    await wait(100);
    eq(P.shown(), "seen", "the talk over: it shows (the 3 s look)");
    pg.hide();
    await wait(30);
    // another screen up
    const probe = ctx.document.createElement("section");
    P.screen("probe", { el: probe });
    P.showScreen("probe");
    nas.add("الجراج", 10);
    await pg.poll();
    eq([P.shown(), S.state().why], ["probe", "screen"], "another screen: it waits");
    P.hideScreen();
    await wait(10);
    eq(P.shown(), "seen", "that screen gone: it shows at once");
    pg.hide();
    await wait(30);
    // paused (the app behind another one)
    P.emit("pause");
    nas.add("السطح", 10);
    await pg.poll();
    eq([P.shown(), S.state().why, S.nextMs()], ["", "hidden", 60000], "paused: it waits, a question a minute");
    P.emit("resume");
    await wait(10);
    eq(P.shown(), "seen", "resumed: it shows at once");
    pg.hide();
    await wait(30);
    // the others' busy moments, prayer's calm minutes; silent doesn't stop it
    const waitsFor = async (setup, undo, why) => {
      setup();
      nas.add("البوابة", 10);
      await pg.poll();
      eq([P.shown(), S.state().why], ["", why], why + ": it waits");
      undo();
      await wait(100);
      eq(P.shown(), "seen", why + " over: it shows");
      pg.hide();
      await wait(30);
    };
    await waitsFor(() => { ctx.Lamp = { busy: true }; }, () => { ctx.Lamp.busy = false; }, "busy");
    await waitsFor(() => { ctx.Timers = { state: () => ({ board: true }) }; }, () => { delete ctx.Timers; }, "timer");
    let calm = true;
    P.policy("greet", () => !calm);
    await waitsFor(() => { calm = true; }, () => { calm = false; }, "calm");
    await waitsFor(() => { ctx.Fx = { playing: [1] }; }, () => { ctx.Fx.playing = []; }, "fx");
    await waitsFor(() => { ctx.Moments = { busy: () => true }; }, () => { delete ctx.Moments; }, "moment");
    await waitsFor(() => { ctx.FaridaMorning = { busy: () => true, due: () => true }; }, () => { ctx.FaridaMorning.busy = () => false; }, "morning");
    await waitsFor(() => { ctx.FaridaWhatsNew = { busy: () => true }; }, () => { delete ctx.FaridaWhatsNew; }, "gift");
    ctx.Shush = { silent: true, doubleSoon: () => false };
    nas.add("البوابة", 10);
    await pg.poll();
    eq(P.shown(), "seen", "silent (her double tap) doesn't stop it: it makes no sound");
    pg.hide();
    delete ctx.Shush;
    noErr(pg, "busy");
  }

  // ---------------------------------------------------------------- 6. a group: within 90 s, 4 at most, the rest «+N»
  {
    const pg = page(), { P, S, nas } = pg;
    await pg.poll();
    const l1 = nas.add("السطح", 300), l2 = nas.add("الجنينة", 100), l3 = nas.add("المدخل", 60), l4 = nas.add("الجراج", 40),   // (build 140: one tile a camera, so four of them)
      l5 = nas.add("البوابة", 20), l6 = nas.add("الجنينة", 10);
    await pg.poll();
    eq(pg.labels(), ["الجنينة", "البوابة", "الجراج", "المدخل"], "the newest and the 3 within 90 s of it, newest first");
    eq(pg.more(), "+٢", "«+٢»: the older ones counted");
    ok(pg.screen().querySelector(".sngrid").className === "sngrid n4", "a 2x2 grid");
    const pos = pg.tiles().map((t) => [t.style.right, t.style.top]);
    eq(pos, [["0%", "0%"], ["50.7%", "0%"], ["0%", "51%"], ["50.7%", "51%"]], "2x2: newest at the top right");
    ok([l1, l2, l3, l4, l5, l6].every((id) => pg.db().s.indexOf(id) >= 0), "all 6 shown (the +N with the group)");
    eq(S.state().pending, [], "nothing pending");
    pg.hide();
    await wait(30);
    // two: side by side; three: the third under the first (build 144)
    nas.add("البوابة", 30); nas.add("الجراج", 10);
    await pg.poll();
    eq(pg.tiles().map((t) => [t.style.right, t.style.width, t.style.height]), [["0%", "49.3%", "100%"], ["50.7%", "49.3%", "100%"]], "two: side by side");
    eq(pg.more(), "", "no «+N»");
    pg.hide();
    await wait(30);
    nas.add("البوابة", 50); nas.add("الجراج", 30); nas.add("السطح", 10);
    await pg.poll();
    eq(pg.tiles().map((t) => t.style.right), ["0%", "50.7%", "0%"], "three: the third under the first (build 144)");
    // a newer one while it is up (in its first 10 s): it joins
    nas.add("الجنينة", 5);
    await pg.poll();
    eq(pg.labels(), ["الجنينة", "السطح", "الجراج", "البوابة"], "a newer one joins the screen up now");
    pg.hide();
    noErr(pg, "group");
  }

  // ---------------------------------------------------------------- 7. stills: a failed one keeps the place and time; never a page error
  {
    const pg = page(), { P, nas } = pg;
    await pg.poll();
    const a = nas.add("البوابة", 40), b = nas.add("الجراج", 30), c = nas.add("السطح", 20), d = nas.add("الجنينة", 10, { jpg: false });
    nas.jpg[a] = 404; nas.jpg[b] = "broken"; nas.jpg[c] = 503;
    await pg.poll();
    await wait(30);
    const t = pg.tiles();
    eq(t.length, 4, "four tiles");
    ok(t.every((x) => !x.classList.contains("pic") && !x.querySelector(".snimg")), "404 / a broken picture / 503 / no still: no picture");
    ok(t.every((x) => x.querySelector(".snl").textContent && /^[٠-٩]+:[٠-٩]{2} [صم]$/.test(x.querySelector(".snw").textContent)), "each keeps its place and time");
    ok(nas.calls.indexOf("nas/farida/event/" + d + ".jpg") < 0, "no still asked when the NAS has none (jpg false)");
    eq(pg.urls.made.length, 1, "one object URL (the broken picture's)");
    pg.hide();
    eq(pg.urls.revoked, pg.urls.made, "revoked when it goes");
    // a still that comes after its screen went: dropped (no object URL made for it)
    nas.add("البوابة", 5);
    await pg.S.poll();
    eq(P.shown(), "seen", "the next one shows");
    pg.hide();
    await wait(30);
    eq([pg.urls.made.length, pg.urls.revoked.length], [1, 1], "a still that came after its screen went: never kept");
    // back home: all it keeps asked again (the clips' flags change with where she asks from)
    pg.O._place = "away"; pg.O._owner = true;
    await pg.poll();
    P.emit("place", { place: "home", from: "away", away: false });
    pg.O._place = "home";
    await pg.poll();
    eq(nas.calls.filter((u) => /events/.test(u)).slice(-1)[0], "nas/farida/events?since=0", "back home: since=0");
    noErr(pg, "stills");
  }

  // ---------------------------------------------------------------- 8. 6 h, the NAS's errors (quiet), the heartbeat
  {
    const pg = page(), { P, S, nas } = pg;
    await pg.poll();
    const old = nas.add("البوابة", 7 * 3600);
    await pg.poll();
    eq([P.shown(), S.state().pending], ["", []], "older than 6 h: dropped, never shown");
    ok(pg.db().s.indexOf(old) >= 0, "and remembered as gone");
    const w = nas.add("الجراج", 10);
    pg.ctx.Talk.state = "open";
    await pg.poll();
    pg.tick(6 * 3600000 + 1000);
    pg.ctx.Talk.state = "idle";
    S.consider("test");
    eq([P.shown(), S.state().pending], ["", []], "waited more than 6 h: dropped");
    void w;
    // 404: an older NAS
    nas.mode = "404";
    let r = await pg.poll();
    eq([r.ok, r.status, S.state().poll.status, S.nextMs()], [false, "404", "404", 300000], "404: quiet, again in 5 min");
    ok(!P.has(TOOL), "404: her tool goes");
    ok(/^g\d+(-[lmvscf]\d+)*-x404$/.test(S.hb()), "the heartbeat says 404: " + S.hb());
    eq(pg.db().ok, 0, "and she remembers the NAS doesn't know it");
    // no network, the NAS down (502), a bad answer, no answer (8 s → aborted)
    nas.mode = "net";
    r = await pg.poll();
    eq([r.ok, r.status], [false, "net"], "no network: quiet");
    ok(S.nextMs() >= 30000, "after a failure: 30 s at least");
    nas.mode = "502";
    r = await pg.poll();
    eq([r.ok, r.status, S.hb().slice(-5)], [false, "502", "-x502"], "502: quiet");
    nas.mode = "bad";
    r = await pg.poll();
    eq([r.ok, r.status], [false, "bad"], "a bad answer: quiet");
    nas.mode = "notjson";
    r = await pg.poll();
    eq([r.ok, r.status, S.hb().slice(-5)], [false, "bad", "-xbad"], "an answer that isn't JSON (a proxy's page): quiet, «bad»");
    nas.mode = "hang";
    const abortsBefore = pg.aborts.n;
    r = await pg.poll();
    eq([r.ok, r.status], [false, "net"], "no answer in time: quiet");
    eq(pg.aborts.n, abortsBefore + 1, "the hanging question aborted");
    nas.mode = "ok";
    r = await pg.poll();
    ok(r.ok && P.has(TOOL) && /^g\d+(-[lmvscf]\d+)*$/.test(S.hb()), "back: her tool again, a clean heartbeat: " + S.hb());
    ok(/^[A-Za-z0-9.-]{1,24}$/.test(S.hb()), "the heartbeat word: [A-Za-z0-9.-], 24 at most");
    eq(S.nextMs(), 10000, "at home: every 10 s");
    pg.O._place = "away";
    eq(S.nextMs(), 30000, "away: every 30 s");
    pg.O._place = "offline";
    eq(S.nextMs(), 30000, "no NAS: every 30 s");
    pg.O._place = "home";
    eq(unhandled, 0, "never an unhandled rejection");
    noErr(pg, "errors");
  }
  {   // the poll chain by itself: a 404 → 5 min; then the NAS learns it
    const pg = page(), { S, nas } = pg;
    nas.mode = "404";
    S.cfg.missMs = 30; S.cfg.homeMs = 30;
    S.start();
    await wait(60);
    const n1 = nas.calls.length;
    ok(n1 >= 2, "the chain asks again by itself (" + n1 + ")");
    nas.mode = "ok";
    nas.add("البوابة", 10);
    await wait(120);
    eq(pg.P.shown(), "seen", "the chain: the NAS learned it, the event shows");
    S.stop();
    const n2 = nas.calls.filter((u) => /events/.test(u)).length;
    await wait(80);
    eq(nas.calls.filter((u) => /events/.test(u)).length, n2, "stopped: no more questions");
    pg.hide();
    noErr(pg, "chain");
  }

  // ---------------------------------------------------------------- 9. her tool, her prompt, the guard, the screen by voice
  {
    const pg = page(), { P, S, nas, O } = pg;
    nas.mode = "ok";
    await pg.poll();
    let r = await P.run({ name: TOOL, args: {} });
    eq(r && r.result, "الكاميرات مشافتش حد في آخر ٦ ساعات", "her tool with nothing: «الكاميرات مشافتش حد في آخر ٦ ساعات»");
    eq(P.contextFacts().filter((f) => /كاميرات البيت/.test(f)), [], "her prompt: nothing today");
    const a = nas.add("البوابة", 3 * 3600), b = nas.add("الجراج", 600), c = nas.add("البوابة", 120);
    await pg.poll();
    pg.hide();
    await wait(30);
    const facts = P.contextFacts().filter((f) => /كاميرات البيت/.test(f));
    eq(facts, ["كاميرات البيت شافت حد النهارده ٣ مرات: ٢:٣٣ م عند البوابة، ٢:٢٥ م عند الجراج، ١١:٣٥ ص عند البوابة"], "her prompt: today's events, newest first");
    O._place = "away"; O._owner = false;
    eq(P.contextFacts().filter((f) => /كاميرات البيت/.test(f)), [], "away without his face: not in her prompt");
    O._owner = true;
    eq(P.contextFacts().filter((f) => /كاميرات البيت/.test(f)).length, 1, "away with his face: in her prompt");
    O._place = "home";
    r = await P.run({ name: TOOL, args: {} });
    ok(r && /^آخر مرة الكاميرات شافت حد: عند البوابة الساعة ٢:٣٣ م \(من دقيقتين\)، وبعرضله صورته دلوقتي على شاشتي\./.test(r.result), "her tool: the newest again, its still: " + (r && r.result));
    eq([P.shown(), pg.labels()], ["seen", ["البوابة"]], "her tool: its still on the screen (shown before: again)");
    pg.hide();
    await wait(30);
    // the guard: show_screen "seen" at work without his face
    O._place = "away"; O._owner = false;
    const blk = P.check({ name: "show_screen", args: { name: "seen" } });
    ok(blk && /لصاحب البيت بس/.test(blk.result), "show_screen «seen» at work without his face: refused");
    eq(P.check({ name: "show_screen", args: { name: "clock" } }), null, "another screen: not ours to refuse");
    r = await P.run({ name: TOOL, args: {} });
    ok(r && /لصاحب البيت بس/.test(r.result) && P.shown() === "", "her tool at work without his face: refused, nothing shows");
    O._owner = true;
    eq(P.check({ name: "show_screen", args: { name: "seen" } }), null, "with his face: allowed");
    O._place = "home";
    // by voice: show_screen "seen" (no event running) → the newest she holds
    P.showScreen("seen");
    eq([P.shown(), pg.labels()], ["seen", ["البوابة"]], "show_screen «seen»: the newest she holds");
    pg.hide();
    await wait(30);
    // her screen up (by voice), then a fresh event with its clip: the screen goes first (app.js takes a screen back after
    // its hold, and that way back to her face closes whatever plays natively over the page), then the video
    P.showScreen("seen");
    const nv = pg.nat.clips.length;
    const vz = nas.add("الجراج", 10, { vid: true, from: 1, till: 5 });
    await S.poll();
    eq([P.shown(), pg.nat.clips.length - nv, S.state().run && S.state().run.phase], ["", 0, "unscreen"], "a fresh clip while her screen is up: the screen goes first, no video over it");
    await wait(40);
    eq([P.shown(), pg.nat.clips.length - nv, S.state().run && S.state().run.phase], ["", 1, "clip"], "then the video");
    pg.nat.result = JSON.stringify({ ids: [vz], ok: true, why: "", played: 1, at: Date.now() });
    S.clipCheck();
    await wait(30);
    eq(S.state().run, null, "that video over");
    // the same, and he calls her while her screen goes: no video over her talk; it waits (not «shown»), then plays
    P.showScreen("seen");
    const vt = nas.add("البوابة", 8, { vid: true, from: 1, till: 5 });
    await S.poll();
    eq([P.shown(), S.state().run && S.state().run.phase], ["", "unscreen"], "her screen goes first (2)");
    pg.T.state = "listening";
    await wait(40);
    eq([S.state().run, pg.nat.clips.length - nv, S.state().pending.indexOf(vt) >= 0], [null, 1, true], "a talk came meanwhile: it stops, the event still waits");
    pg.T.state = "idle";
    await wait(S.cfg.recheckMs * S.pace + 100);
    eq([pg.nat.clips.length - nv, S.state().run && S.state().run.phase], [2, "clip"], "after the talk: the video");
    pg.nat.result = JSON.stringify({ ids: [vt], ok: true, why: "", played: 1, at: Date.now() });
    S.clipCheck();
    await wait(30);
    eq(S.state().run, null, "that video over (2)");
    // a fresh clip at home: her tool plays it
    nas.add("البوابة", 30, { vid: true, from: 1, till: 6 });
    await pg.poll();
    const clips = pg.nat.clips.length;
    P.emit("pause");
    pg.nat.result = JSON.stringify({ ids: [nas.events[nas.events.length - 1].id], ok: true, why: "", played: 1, at: Date.now() });
    P.emit("resume");
    await wait(20);
    r = await P.run({ name: TOOL, args: {} });
    ok(r && /وبعرضله الفيديو دلوقتي/.test(r.result) && pg.nat.clips.length === clips + 1, "her tool at home, a fresh clip: the video: " + (r && r.result));
    pg.nat.result = JSON.stringify({ ids: [nas.events[nas.events.length - 1].id], ok: true, why: "", played: 1, at: Date.now() });
    S.clipCheck();
    await wait(30);
    eq(S.state().run, null, "her tool's video over");
    // her tool while one of her own screens is up (the weather by voice: app.js takes it back after a minute, and that
    // way back closes whatever plays over the page): that screen goes first, then the video, on her face
    const UI = { mode: "weather", shows: [], show(n) { UI.shows.push(n); setTimeout(() => { UI.mode = n; }, 15); return Promise.resolve(true); } };
    pg.ctx.FaridaUI = UI;
    const modes = [], clip0 = pg.nat.clips.length, natClip = pg.ctx.FaridaNative.clip;
    pg.ctx.FaridaNative.clip = (json) => { modes.push(UI.mode); return natClip(json); };
    r = await P.run({ name: TOOL, args: {} });
    ok(r && /وبعرضله الفيديو دلوقتي/.test(r.result), "her tool over the weather: the video: " + (r && r.result));
    eq([UI.shows, pg.nat.clips.length - clip0, S.state().run && S.state().run.phase], [["face"], 0, "unscreen"], "her tool over the weather: the weather goes first, no video over it");
    await wait(80);
    eq([pg.nat.clips.length - clip0, modes, S.state().run && S.state().run.phase], [1, ["face"], "clip"], "then the video, on her face");
    pg.nat.result = JSON.stringify({ ids: [nas.events[nas.events.length - 1].id], ok: true, why: "", played: 1, at: Date.now() });
    S.clipCheck();
    pg.ctx.FaridaNative.clip = natClip;
    delete pg.ctx.FaridaUI;
    void a; void b; void c;
    noErr(pg, "tool");
  }
  {   // her tool on a new start, nothing held yet: it asks the NAS first; the NAS down
    const pg0 = page();
    await pg0.poll();
    const pg = page({ ls: pg0.ls }), { P, nas } = pg;
    ok(P.has(TOOL), "a new start: her tool at once (the NAS answered before)");
    nas.add("الجراج", 60);
    let r = await P.run({ name: TOOL, args: {} });
    ok(r && /عند الجراج/.test(r.result) && nas.calls[0] === "nas/farida/events?since=0", "her tool with nothing held: asks the NAS (since=0), then shows: " + (r && r.result));
    pg.hide();
    const pg2 = page({ ls: pg0.ls });
    pg2.nas.mode = "502";
    r = await pg2.P.run({ name: TOOL, args: {} });
    eq(r && r.result, "مقدرتش أوصل لكاميرات البيت دلوقتي.", "the NAS down: «مقدرتش أوصل لكاميرات البيت دلوقتي.»");
    noErr(pg, "tool 2");
    noErr(pg2, "tool 2, the NAS down");
    // a question already on its way that hangs (8 s in her WebView): her tool keeps its own time, under plug's 6 s
    const pg3 = page({ ls: pg0.ls });
    pg3.S.cfg.fetchMs = 2000; pg3.S.cfg.toolFetchMs = 150; pg3.P.toolMs = 900;
    pg3.nas.mode = "hang";
    const inflight = pg3.S.poll();
    await wait(5);
    pg3.nas.mode = "ok";
    const t0 = Date.now();
    r = await pg3.P.run({ name: TOOL, args: {} });
    ok(Date.now() - t0 < 800 && r && r.result === "مقدرتش أوصل لكاميرات البيت دلوقتي.", "a hanging question on its way: her tool answers in its own time (" + (Date.now() - t0) + " ms): " + (r && r.result));
    noErr(pg3, "tool, a hanging question");
    await inflight;
    // show_screen «seen» by voice with nothing held and the NAS out of reach: «couldn't reach», never «nobody came»
    const pg4 = page({ ls: pg0.ls });
    pg4.nas.mode = "502";
    pg4.P.showScreen("seen");
    await wait(30);
    const empty = pg4.screen().querySelector(".snempty");
    eq([pg4.P.shown(), empty.textContent, empty.style.display], ["seen", "مقدرتش أوصل لكاميرات البيت دلوقتي.", ""], "by voice, the NAS out of reach: «مقدرتش أوصل…» on the screen");
    pg4.hide();
    pg4.nas.mode = "ok";
    pg4.P.showScreen("seen");
    await wait(30);
    eq(empty.textContent, "الكاميرات مشافتش حد في آخر ٦ ساعات", "the NAS answers, nothing in 6 h: «الكاميرات مشافتش حد في آخر ٦ ساعات»");
    pg4.hide();
    noErr(pg4, "by voice, empty");
  }

  // ---------------------------------------------------------------- 11. build 73: every camera at once, like on the TV
  const over = (ids, o) => JSON.stringify(Object.assign({ ids: [].concat(ids), ok: true, n: 3, of: 3, why: "over", s: 70, at: Date.now() }, o || {}));
  {   // a prayer's calm minutes don't hold the live cameras back (Dec 23 14:43, Asr: the TV showed them, she didn't)
    const pg = page(), { P, S, nas, nat } = pg;
    P.policy("greet", () => false);
    nas.knows = true;
    await pg.poll();
    const w = nas.on();
    await pg.poll();
    eq([nat.cams, S.state().run && S.state().run.phase], [[w], "cams"], "the calm minutes: the cameras come live all the same");
    noErr(pg, "calm, live");
  }
  {   // live the moment it starts, closed with the event, and what he saw live isn't shown again
    const pg = page(), { P, S, nas, nat } = pg;
    await pg.poll();
    eq(S.nextMs(), 10000, "a NAS that doesn't say when an event is on: every 10 s, as before");
    nas.knows = true;
    await pg.poll();
    eq([S.nextMs(), nat.cams.length], [2500, 0], "it says it: every 2.5 s; none on: nothing");
    const w = nas.on();
    await pg.poll();
    eq([nat.cams, S.state().run && S.state().run.phase, P.shown(), pg.F.sets()], [[w], "cams", "", []], "an event is on: the cameras, all of them, at once; her face as it is");
    ok(!pg.F.calls.includes("seen") && !pg.T.wakes.length, "nobody is woken for it");
    P.emit("pause");
    eq(S.nextMs(), 60000, "the cameras' own screen asks the NAS while it is up, not her page");
    pg.tick(70000);
    const e = nas.add("الجنينة", 65, { vid: true, from: 0, till: 20 });   // its clip came while they were up
    await pg.poll();
    eq([nat.cams.length, nat.clips.length], [1, 0], "nothing over them");
    nas.off();
    nat.camsResult = over(w, { ms: 1850 });
    eq(S.liveHb(), "-", "nothing told of a live view before one ended");
    P.emit("resume");
    await wait(40);
    eq([S.state().run, S.state().counts.l, S.hb(), S.liveHb()], [null, 1, "g1-l1", "3.3.70.1850"], "over: one event live, and how it went (pictures.of.seconds.ms to the first; her heartbeat's words)");
    await pg.poll();
    ok(pg.db().s.indexOf(e) >= 0 && nat.clips.length === 0 && P.shown() === "", "he saw it live: neither its video nor its still after it");
    pg.tick(20000);
    const e2 = nas.add("البوابة", 60, { vid: true, from: 0, till: 20 });   // another camera's clip of the same time, later
    await pg.poll();
    ok(pg.db().s.indexOf(e2) >= 0 && nat.clips.length === 0, "a clip of the same event that comes later: not again");
    pg.tick(120000);
    const e3 = nas.add("البوابة", 5, { vid: true, from: 0, till: 20 });
    nas.mix[e3] = { is: "none" };
    await pg.poll(); await wait(60); await pg.poll();
    ok(nat.clips.length === 1 && JSON.parse(nat.clips[0]).items[0].id === e3, "one after it closed (the live view wasn't up): it shows");
    noErr(pg, "live");
  }
  {   // he closes it himself: nothing by itself for 3 minutes, then as before
    const pg = page(), { P, S, nas, nat } = pg;
    nas.knows = true;
    await pg.poll();
    const w = nas.on();
    await pg.poll();
    P.emit("pause");
    pg.tick(8000);
    nat.camsResult = over(w, { why: "closed", s: 8 });
    P.emit("resume");
    await wait(40);
    await pg.poll(); await pg.poll();
    eq([nat.cams.length, S.state().run], [1, null], "closed by him: that event doesn't come up again");
    pg.tick(60000);
    nas.off(); await pg.poll();
    const w2 = nas.on();
    const e = nas.add("البوابة", 3, { vid: true, from: 0, till: 9 });
    await pg.poll();
    eq([nat.cams.length, nat.clips.length, P.shown()], [1, 0, ""], "another one a minute later: quiet too");
    ok(pg.db().s.indexOf(e) >= 0, "and its clip counts as seen");
    pg.tick(150000);
    await pg.poll();
    eq(nat.cams.length, 1, "the one he was quiet for doesn't pop up when the 3 minutes end");
    nas.off(); await pg.poll();
    const w3 = nas.on();
    await pg.poll();
    eq(nat.cams, [w, w3], "after 3 minutes: the next event comes up again");
    void w2;
    noErr(pg, "closed by him");
  }
  {   // no picture came: the event on one split screen, once its clip is there
    const pg = page(), { P, S, nas, nat } = pg;
    nas.knows = true;
    await pg.poll();
    const w = nas.on();
    await pg.poll();
    P.emit("pause");
    nat.camsResult = over(w, { ok: false, n: 0, why: "no picture", s: 25, ms: -1 });
    P.emit("resume");
    await wait(40);
    eq([S.state().run, S.state().counts.f, S.state().wins], [null, 1, ["none"]], "no picture: counted, not tried again");
    pg.tick(60000);
    nas.off();
    const a = nas.add("الجراج", 58, { vid: true, from: 4, till: 30 }), b = nas.add("الجنينة", 40, { vid: true, from: 0, till: 12 });
    await pg.poll(); await wait(20);
    eq([nat.clips.length, S.state().why, nas.mixAsked[0]], [0, "split screen", b], "its clips: the split screen is asked for first (by the newest)");
    await wait(60); await pg.poll();
    eq(nat.clips.length, 0, "still being made: it waits");
    nas.mix[b] = { is: "ready", till: 61.5 };
    await wait(60); await pg.poll(); await wait(20);
    eq(nat.clips.map((x) => JSON.parse(x)), [{ items: [{ id: b, label: "كل الكاميرات (الحركة عند الجنينة والجراج)", time: "٢:٣٥ م", from: 0, till: 61.5, all: true }], sound: false }], "ready: ONE video, every camera on it, whole, muted");
    ok(pg.db().s.indexOf(a) >= 0 && pg.db().s.indexOf(b) >= 0, "both clips count as shown");
    P.emit("pause");
    nat.result = JSON.stringify({ ids: [b], ok: true, why: "", played: 1, at: Date.now() });
    P.emit("resume");
    await wait(40);
    eq([S.state().run, S.state().counts.m, S.state().counts.v, S.hb()], [null, 1, 0, "g2-f1-m1"], "played: one split screen");
    noErr(pg, "no picture");
  }
  {   // the split screen can't be had (none / too late / it didn't play): the clips one by one, as before; then the still
    const pg = page(), { P, S, nas, nat } = pg;
    nas.knows = true;
    await pg.poll();
    const a = nas.add("الجراج", 30, { vid: true, from: 4, till: 30 });
    nas.mix[a] = { is: "none" };
    await pg.poll(); await wait(60); await pg.poll(); await wait(20);
    eq(nat.clips.map((x) => JSON.parse(x).items), [[{ id: a, label: "الجراج", time: "٢:٣٤ م", from: 4, till: 30 }]], "none: its own clip");
    nat.result = JSON.stringify({ ids: [a], ok: true, why: "", played: 1, at: Date.now() });
    S.clipCheck(); await wait(40);
    S.cfg.mixMs = 5000;   // 100 ms at the tests' pace
    const b = nas.add("الجراج", 10, { vid: true, from: 1, till: 9 });
    await pg.poll(); await wait(20);
    eq(nat.clips.length, 1, "asked for");
    await wait(130); await pg.poll(); await wait(20);
    eq([nat.clips.length, JSON.parse(nat.clips[1]).items[0].id, JSON.parse(nat.clips[1]).items[0].all], [2, b, undefined], "not in time: its own clip");
    nat.result = JSON.stringify({ ids: [b], ok: true, why: "", played: 1, at: Date.now() });
    S.clipCheck(); await wait(40);
    S.cfg.mixMs = 240000;
    const c = nas.add("الجراج", 5, { vid: true, from: 1, till: 9 });
    nas.mix[c] = { is: "ready", till: 40 };
    await pg.poll(); await wait(60); await pg.poll(); await wait(20);
    ok(nat.clips.length === 3 && JSON.parse(nat.clips[2]).items[0].all === true, "ready: the split screen");
    nat.result = JSON.stringify({ ids: [c], ok: false, why: "no picture", played: 0, at: Date.now() });
    S.clipCheck(); await wait(80);
    ok(nat.clips.length === 4 && JSON.parse(nat.clips[3]).items[0].id === c && !JSON.parse(nat.clips[3]).items[0].all, "it didn't play: the clip itself");
    nat.result = JSON.stringify({ ids: [c], ok: false, why: "no picture", played: 0, at: Date.now() });
    S.clipCheck(); await wait(40);
    eq([P.shown(), pg.labels()], ["seen", ["الجراج"]], "nor the clip: its still");
    pg.hide(); await wait(30);
    noErr(pg, "no split screen");
  }
  {   // it waits its turn: a talk, a drawing, asleep at night; by day over her sleep without waking her, in a dark room too
    const pg = page(), { P, S, nas, nat, T } = pg;
    nas.knows = true;
    await pg.poll();
    T.state = "open";
    const w = nas.on();
    const e = nas.add("البوابة", 3, { vid: true, from: 0, till: 9 });
    await pg.poll();
    eq([nat.cams.length, nat.clips.length, S.state().why], [0, 0, "talk"], "in a talk: it waits");
    T.state = "idle";
    pg.ctx.Draw = { busy: true };
    S.consider("test");
    eq([nat.cams.length, S.state().why], [0, "busy"], "a drawing: it waits");
    pg.ctx.Draw = { busy: false };
    T.asleep = true; pg.R.state = "dark";
    S.consider("test");
    eq([nat.cams, T.asleep, T.wakes], [[w], true, []], "asleep by day, the room's light off (Dec 23 15:40: the TV came on by itself, she stayed dark): the cameras come up over her sleep, she isn't woken");
    P.emit("pause");
    pg.tick(40000);
    nat.camsResult = over(w); nas.off();
    P.emit("resume");
    await wait(40);
    await pg.poll();
    eq([T.asleep, nat.clips.length, pg.db().s.indexOf(e) >= 0], [true, 0, true], "and she is still asleep after it");
    pg.set(cairo(2026, 12, 21, 2, 0));
    nas.on();
    await pg.poll();
    eq([nat.cams.length, S.state().why, S.nextMs()], [1, "night", 60000], "asleep at night: nothing comes up");
    noErr(pg, "its turn");
  }
  {   // not seen live, by day in a dark room: its split screen comes too (the TV plays it), and she sleeps on after it; a still waits for the light
    const pg = page(), { P, S, nas, nat, T } = pg;
    nas.knows = true;
    await pg.poll();
    T.asleep = true; pg.R.state = "dark";
    const e = nas.add("البوابة", 30, { vid: true, from: 0, till: 9 });
    nas.mix[e] = { is: "ready", till: 33 };
    await pg.poll(); await wait(60); await pg.poll(); await wait(60);
    eq([T.wakes, nat.clips.length, nat.clips.length && JSON.parse(nat.clips[0]).items[0].all], [["camera"], 1, true], "every camera on one screen, in the dark too");
    P.emit("pause");
    nat.result = JSON.stringify({ ids: [e], ok: true, why: "end", played: 1, at: Date.now() });
    P.emit("resume"); await wait(80);
    eq([T.asleep, T.sleeps], [true, ["camera"]], "and back to sleep after it");
    nas.add("الجراج", 1000);   // (too old for a video: its still)
    await pg.poll(); await wait(30);
    eq([P.shown(), S.state().why, T.asleep], ["", "dark", true], "a still waits for the light");
    noErr(pg, "dark by day");
  }
  {   // over while she talked: its split screen after the talk (made meanwhile)
    const pg = page(), { S, nas, nat, T } = pg;
    nas.knows = true;
    await pg.poll();
    T.state = "open";
    nas.on(); await pg.poll();
    nas.off();
    const e = nas.add("البوابة", 30, { vid: true, from: 0, till: 9 });
    nas.mix[e] = { is: "ready", till: 33 };
    await pg.poll(); await wait(60); await pg.poll();
    eq([nas.mixAsked.length > 0, nat.clips.length, S.state().why], [true, 0, "talk"], "the split screen is made while she talks");
    T.state = "idle";
    S.consider("talk over"); await wait(20);
    eq([nat.cams.length, nat.clips.length, JSON.parse(nat.clips[0]).items[0].all], [0, 1, true], "the talk is over, the event too: every camera on one screen");
    noErr(pg, "after a talk");
  }
  {   // a screen is up: a still of hers goes for the cameras; the player still closing: again; refused: the split screen later
    const pg = page(), { P, S, nas, nat } = pg;
    nas.knows = true;
    await pg.poll();
    nas.add("البوابة", 10);
    await pg.poll();
    eq(P.shown(), "seen", "a still is up");
    const w = nas.on();
    await pg.poll(); await wait(80);
    eq([P.shown(), nat.cams], ["", [w]], "an event starts: the still goes, the cameras come up");
    nat.camsResult = over(w); S.consider("test"); await wait(40);
    nas.off(); await pg.poll();
    nat.camsAnswer = "busy";
    const w2 = nas.on();
    await pg.poll(); await wait(60);
    ok(nat.cams.length >= 2 && S.state().run && S.state().run.phase === "busy", "busy: again in a moment");
    nat.camsAnswer = "ok"; await wait(60);
    eq([nat.cams.slice(-1)[0], S.state().run && S.state().run.phase], [w2, "cams"], "and then they come up");
    nat.camsResult = over(w2); S.consider("test"); await wait(40);
    nas.off(); await pg.poll();
    nat.camsAnswer = "busy"; nat.cams.length = 0;
    nas.on();
    await pg.poll(); await wait(250);
    eq([nat.cams.length, S.state().run, S.state().wins.slice(-1)], [3, null, ["none"]], "always busy: three times, then its split screen when its clip comes");
    nas.off(); await pg.poll();
    nat.camsAnswer = "cams"; nat.cams.length = 0;
    nas.on();
    const e = nas.add("البوابة", 1, { vid: true, from: 0, till: 9 });
    await pg.poll(); await wait(40);
    await pg.poll();
    eq([nat.cams.length, S.state().run, pg.db().s.indexOf(e) >= 0], [1, null, true], "he has the cameras open himself: he sees it there");
    noErr(pg, "screens");
  }
  {   // the cameras' screen never came: given up, its split screen later
    const pg = page(), { S, nas, nat } = pg;
    S.cfg.liveNoneMs = 5000;   // 100 ms
    nas.knows = true;
    await pg.poll();
    nas.on();
    await pg.poll();
    await wait(260);
    eq([nat.cams.length, S.state().run, S.state().wins, S.state().counts.f], [1, null, ["none"], 1], "no word, no pause: it never came");
    noErr(pg, "never came");
  }
  {   // away from home: never the cameras; an older app or NAS: as before
    const pg = page(), { S, nas, nat, O, P } = pg;
    nas.knows = true;
    await pg.poll();
    O._place = "away";
    nas.on();
    await pg.poll();
    eq([nat.cams.length, S.nextMs()], [0, 30000], "away: nothing live");
    noErr(pg, "away, live");
    const old = page({ native: "nocams" });
    old.nas.knows = true;
    await old.poll();
    old.nas.on(); await old.poll();
    const e = old.nas.add("البوابة", 10, { vid: true, from: 0, till: 9 });
    old.nas.mix[e] = { is: "ready", till: 20 };
    await old.poll(); await wait(60); await old.poll(); await wait(20);
    ok(old.nat.cams.length === 0 && old.nat.clips.length === 1 && JSON.parse(old.nat.clips[0]).items[0].all === true, "an app without the live view: the split screen by itself");
    noErr(old, "older app");
    void P;
  }
  {   // her tool: live while an event is on; else the split screen when it is there
    const pg = page(), { P, S, nas, nat, T } = pg;
    nas.knows = true;
    await pg.poll();
    const a = nas.add("الجنينة", 3600, { vid: true, from: 0, till: 9 });
    await pg.poll();
    pg.hide(); await wait(40);
    T.state = "open";
    nas.mix[a] = { is: "ready", till: 48 };
    nat.clips.length = 0;
    const r = await P.run({ name: TOOL, args: {} });
    ok(/وبعرضله الفيديو دلوقتي/.test(JSON.stringify(r)), "her tool, an hour later: the video (" + JSON.stringify(r).slice(0, 90) + ")");
    await wait(80);
    ok(nat.clips.length === 1 && JSON.parse(nat.clips[0]).items[0].all === true, "every camera on one screen");
    nat.result = JSON.stringify({ ids: [a], ok: true, why: "", played: 1, at: Date.now() });
    S.clipCheck(); await wait(40);
    const w = nas.on();
    await pg.poll();
    eq([nat.cams.length, S.state().why], [0, "talk"], "in the talk nothing comes up by itself");
    const r2 = await P.run({ name: TOOL, args: {} });
    ok(/لايف/.test(JSON.stringify(r2)) && nat.cams[0] === w, "he asks while it is on: the cameras, live (" + JSON.stringify(r2).slice(0, 90) + ")");
    const r3 = await P.run({ name: TOOL, args: {} });
    ok(/شغالة لايف/.test(JSON.stringify(r3)) && nat.cams.length === 1, "asked again: they are up already");
    noErr(pg, "her tool, live");
  }

  {   // the review's cases: old news, his own look at the cameras, an earlier part of an event he closed, a game, the word's length
    const pg = page(), { P, S, nas, nat, T } = pg;
    S.cfg.liveFreshMs = 60;   // (really 9 s)
    nas.knows = true;
    await pg.poll();
    T.state = "open";
    nas.on(); await pg.poll();
    T.state = "idle";
    P.emit("pause");          // another app / the screen off: the NAS isn't asked for a while, and the event ends
    nas.off();
    await wait(90);
    P.emit("resume"); S.consider("resume"); await wait(20);
    eq([nat.cams.length, S.state().live && S.state().live.st], [0, ""], "back after a pause: an old word doesn't open the cameras");
    const rr = await P.run({ name: TOOL, args: {} });
    ok(nat.cams.length === 0 && !/لايف/.test(JSON.stringify(rr)), "nor her tool: " + JSON.stringify(rr).slice(0, 80));
    await pg.poll();
    eq([nat.cams.length, S.state().live], [0, null], "the answer: it is over");
    S.cfg.liveFreshMs = 9000;
    // he opens the cameras himself, an event starts meanwhile, he closes them: they don't come back
    P.emit("pause");
    const w = nas.on();
    pg.tick(40000);
    const e = nas.add("الجنينة", 30, { vid: true, from: 0, till: 9 });
    await pg.poll();
    nat.camsResult = JSON.stringify({ ids: [], his: 1, ok: true, n: 3, of: 3, why: "closed", s: 45, at: Date.now() });
    P.emit("resume"); await wait(30);
    await pg.poll(); await wait(30);
    eq([nat.cams.length, nat.clips.length, P.shown(), S.state().run], [0, 0, "", null], "his own look, closed by him while an event is on: nothing comes back");
    ok(pg.db().s.indexOf(e) >= 0, "and what he saw there counts as seen");
    nas.off(); pg.tick(200000); await pg.poll();
    P.emit("pause"); P.emit("resume"); await wait(20);
    const w2 = nas.on(); await pg.poll();
    eq(nat.cams, [w2], "3 minutes later the next event comes up (his old word isn't read twice)");
    nat.camsResult = over(w2); S.consider("test"); await wait(40);
    nas.off(); await pg.poll();
    void w;
    noErr(pg, "old news, his own look");
  }
  for (const free of [0, 1]) {   // build 105: his face's view has no idle clock: left on for two hours, only its first ten minutes count as seen by him
    const pg = page(), { P, nas, nat } = pg; nas.knows = true; await pg.poll(); P.emit("pause"); pg.tick(7200000);
    const early = nas.add("الجنينة", 7200 - 120, { vid: true, from: 0, till: 9 }), late = nas.add("البوابة", 1800, { vid: true, from: 0, till: 9 });
    nat.camsResult = JSON.stringify({ ids: [], his: 1, free, ok: true, n: 3, of: 3, why: "closed", s: 7200, at: Date.now() });
    P.emit("resume"); await pg.poll(); await wait(30); const s = (pg.db() || { s: [] }).s;
    eq([s.indexOf(early) >= 0, s.indexOf(late) >= 0], [true, !free], "two hours of cameras, " + (free ? "no idle clock: what happened long after he opened them is still told" : "touched all along: all of it seen"));
  }
  {   // an event that began long before the cameras could come up; he closes them: all of it is done, not only what he saw
    const pg = page(), { P, S, nas, nat, T } = pg;
    nas.knows = true;
    await pg.poll();
    T.state = "open";
    const w = nas.on();
    await pg.poll();
    const early = nas.add("البوابة", 1, { vid: true, from: 0, till: 9 });
    const night = nas.add("السطح", 1500, { vid: true, from: 0, till: 9 });   // something else, 25 min before
    pg.tick(150000);
    nas.live.last = nas.now();
    await pg.poll();
    T.state = "idle";
    S.consider("talk over"); await wait(20);
    eq(nat.cams, [w], "after the talk: still on, the cameras");
    P.emit("pause"); pg.tick(5000);
    nat.camsResult = over(w, { why: "closed", s: 5 });
    P.emit("resume"); await wait(60);
    await pg.poll(); await wait(60);
    eq([nat.clips.length, P.shown()], [0, ""], "closed by him: its beginning doesn't play by itself after it");
    ok(pg.db().s.indexOf(early) >= 0 && pg.db().s.indexOf(night) < 0, "the event is done; something older still waits");
    eq(S.state().why, "he closed the cameras", "and it is quiet for 3 min");
    noErr(pg, "closed, the beginning");
  }
  {   // the split screen's wait counts the time she really asked, not a pause; a game waits; the word stays 24 long
    const pg = page(), { P, S, nas, nat } = pg;
    nas.knows = true;
    S.cfg.mixMs = 20000;  // 400 ms
    await pg.poll();
    const e = nas.add("البوابة", 5, { vid: true, from: 0, till: 9 });
    await pg.poll(); await wait(20);
    P.emit("pause");
    await wait(700);      // 35 s of a pause at the tests' pace
    nas.mix[e] = { is: "ready", till: 31 };
    P.emit("resume"); await wait(30); await pg.poll(); await wait(30);
    ok(nat.clips.length === 1 && JSON.parse(nat.clips[0]).items[0].all === true, "after a pause: the split screen that got ready meanwhile, not the clips");
    nat.result = JSON.stringify({ ids: [e], ok: true, why: "", played: 1, at: Date.now() });
    S.clipCheck(); await wait(40);
    pg.ctx.Rps = { busy: false, hiding: true };
    nas.on(); await pg.poll();
    eq([nat.cams.length, S.state().why], [0, "busy"], "hide and seek: the cameras wait");
    pg.ctx.Rps.hiding = false;
    const db = pg.db(); db.n = { g: 120, s: 15, v: 8, f: 2, c: 3, l: 40, m: 12 };
    const busy = page({ ls: makeLS({ seenCam: JSON.stringify(db) }) }).S.hb();
    ok(busy === "g120-f2-l40-m12-v8-s15", "a busy day: whole parts, 24 at most, the failures first: " + busy);
    noErr(pg, "wait, game, word");
  }

  // ---------------------------------------------------------------- 10. the screen: a tap closes it, its looks
  {
    const pg = page(), { P, nas, ctx } = pg;
    await pg.poll();
    nas.add("البوابة", 10);
    await pg.poll();
    const el = pg.screen();
    ok(el.classList.contains("plugscreen") && el.getAttribute("dir") === "rtl" && el.querySelector(".eyespot"), "a plug screen, RTL, with her eyes' spot");
    ok(el.querySelector(".snt").textContent === "الكاميرا شافت حد", "its title «الكاميرا شافت حد»");
    ok(ctx.document.getElementById("seenStyle"), "its style, once");
    ok(el.classList.contains("go"), "its tiles come in");
    el.fire("click", { target: el, stopPropagation() {} });
    await wait(450);
    eq(P.shown(), "", "a tap: back into her eyes");
    // storage: small, no link
    const raw = pg.ls.getItem("seenCam");
    ok(raw.length < 3000 && !/nas\/|blob:|http/.test(raw), "localStorage seenCam: small, no link: " + raw.slice(0, 120));
    const db = pg.db();
    ok(typeof db.c === "number" && Array.isArray(db.s) && db.n && db.d === "2026-12-20", "seenCam: cursor, shown ids, today's counters");
    // the shown list stays ≤ 100
    for (let i = 0; i < 110; i++) nas.add("البوابة", 7 * 3600 + i);
    await pg.poll();
    ok(pg.db().s.length <= 100, "at most 100 ids kept: " + pg.db().s.length);
    // a new day: the counters start again
    pg.set(cairo(2026, 12, 21, 9, 0));
    eq(pg.S.state().counts, { g: 0, s: 0, v: 0, f: 0, c: 0, l: 0, m: 0 }, "a new day: today's counters at 0");
    noErr(pg, "screen");
  }
  {   // build 78 («في زراير المفروض تنور او تطفي»): each question says what she is doing now, a change asks at once, an order of his phone that waits is read at once
    const pg = page({}), { S, nas, ctx, P } = pg, T = ctx.Talk, last = () => nas.calls[nas.calls.length - 1]; let conf = 0;
    await pg.poll(); ok(!/now=/.test(last()), "a page without her screens says nothing of it: " + last());
    ctx.FaridaUI = { mode: "face" }; ctx.Shush = { silent: false };
    Object.assign(T.S, { state: "idle", awake: false, asleep: false, actDone: 0 }); T.loadConf = () => { conf++; T.S.actDone = nas.act; nas.act = 0; };
    await pg.poll(); ok(/&now=0000-face$/.test(last()), "her face, awake, no talk: " + last());
    ctx.Shush.silent = true; T.S.asleep = true; ctx.FaridaUI.mode = "weather"; await pg.poll(); ok(/&now=1100-weather$/.test(last()), "silent, asleep, the weather: " + last());
    ctx.Shush.silent = T.S.asleep = false; T.S.state = "open"; T.S.awake = true; await pg.poll(); ok(/&now=0010-weather$/.test(last()), "a talk: " + last());
    T.S.state = "idle"; ctx.FaridaUI.mode = "seen"; await pg.poll(); ok(/-event$/.test(last()), "her own screen of an event: " + last());
    ctx.FaridaUI.mode = "face"; ctx.FaridaUI.camsAt = Date.now(); P.emit("pause"); await pg.poll(); ok(/&now=0000-cameras$/.test(last()), "the cameras he opened, over her: " + last());
    P.emit("resume"); ctx.FaridaUI.camsAt = Date.now() - 60000; P.emit("pause"); await pg.poll(); ok(/&now=0000-other$/.test(last()), "something else over her: " + last());
    ctx.Ears = { muted: true }; await pg.poll(); ok(/&now=0000-other&mic=1$/.test(last()), "her mic closed by hand: " + last()); ctx.Ears.muted = false; await pg.poll(); ok(/&now=0000-other$/.test(last()), "opened: " + last());
    ctx.FaridaNews = { guestNow: () => true }; await pg.poll(); ok(/&now=0000-other&g=1$/.test(last()), "a guest in front of her: " + last()); delete ctx.FaridaNews; await pg.poll(); ok(/&now=0000-other$/.test(last()), "gone: " + last());
    P.emit("resume"); ctx.FaridaAsleep = true; await pg.poll(); ok(/&now=0001-off$/.test(last()), "he put the screen off: " + last()); ctx.FaridaAsleep = false;
    ctx.Photo = { busy: true }; await pg.poll(); ok(/&now=0000-photo$/.test(last()), "she takes a photo: " + last()); ctx.Photo.busy = false;
    ctx.FaridaMoves = { list: { kiss: {} } }; ctx.Fx = { playing: [{ name: "drop" }] }; await pg.poll(); ok(/-face$/.test(last()), "a small look of her own is no «حركة جديدة»: " + last()); ctx.Fx.playing.push({ name: "kiss" }); await pg.poll(); ok(/&now=0000-move$/.test(last()), "one of her moves: " + last());
    ctx.FaridaUI.mode = "clock"; await pg.poll(); ok(/-clock$/.test(last()), "the clock is what shows, whatever else plays: " + last()); ctx.FaridaUI.mode = "face"; ctx.Fx.playing = [];
    nas.act = 7; await pg.poll(); eq([conf, T.S.actDone], [1, 7], "an order waits: her settings are read at once");
    await pg.poll(); ok(/&now=0000-face&act=7$/.test(last()), "and her next question says it is done: " + last()); eq(conf, 1, "read once");
    S.start(); await wait(60); const n = nas.calls.length; ctx.Shush.silent = true; await wait(1300);
    ok(nas.calls.length > n && /&now=1000-face&act=7$/.test(last()), "a change asks by itself, with no wait for the next question: " + last()); S.stop();
    noErr(pg, "what she is doing now");
  }
  {   // no Office (an older page): home; no Talk: fine
    const pg = page({ office: false, talk: false }), { P, nas } = pg;
    await pg.poll();
    nas.add("البوابة", 10, { vid: true, from: 1, till: 3 });
    await pg.poll();
    eq(pg.nat.clips.length, 1, "no office.js: she is at home (the video)");
    noErr(pg, "no office");
    void P;
  }
  {   // plug.js didn't load (index.html's stand-in, stub: true): FaridaSeen is there, quiet, and never asks the NAS
    const timers = [], asked = [];
    const ctx = { console: { log() {}, warn() {}, error() {} }, clearTimeout, setInterval, clearInterval, Promise };
    ctx.setTimeout = (fn, ms) => { timers.push(ms); return setTimeout(fn, ms); };
    ctx.window = ctx; ctx.document = makeDom(); ctx.localStorage = makeLS();
    ctx.fetch = (u) => { asked.push(u); return Promise.reject(new Error("no")); };
    const noop = () => {};
    ctx.FaridaPlug = { stub: true, on: () => noop, policy: (n, f) => (typeof f === "function" ? noop : true), context: () => false, guard: () => noop,
      ui: (f) => f(), screen: () => false, shown: () => "", showScreen: () => false, tool: () => false, err: noop, now: () => new Date(T0), night: () => false };
    vm.createContext(ctx);
    vm.runInContext(SRC.seen, ctx, { filename: "seen.js" });
    ok(ctx.FaridaSeen && ctx.FaridaSeen.stub === false && /^g0$/.test(ctx.FaridaSeen.hb()), "a stand-in plug: FaridaSeen still loads (its heartbeat word)");
    await wait(30);
    eq([asked.length, timers.length], [0, 0], "a stand-in plug: no question to the NAS, no timer of its own");
  }

  eq(unhandled, 0, "never an unhandled rejection");
  if (fails) { console.log(fails + " of " + checks + " checks failed"); process.exit(1); }
  console.log("no errors (" + checks + " checks)");
  process.exit(0);
})().catch((e) => { console.log("FAIL: crashed: " + (e && e.stack || e)); process.exit(1); });
