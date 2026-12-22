// engine_fake.js: a made-up room, a made-up Google Live and a made-up NAS around the real talk.js, live.js, turn.js,
// voice-core.js and voice-tablet.js, on a clock that runs by itself (a minute of talk = a few ms). Used by engine_test.js.
//  room: `say(text, ms, dB, {who})` = somebody talks for that long; the frames carry their number, so what reached Google
//        is known frame by frame, and the made-up Google «hears» a sentence only when its sound was really sent
//  Google: `W.G.answer = (heard, ws, n) => ({ words, ms, sec, tools, silent })` for each turn he ends (activityEnd)
//  NAS:   `W.N.hear(w)` answers farida/hear; `W.N.again = {name, ms}` answers farida/again
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const A = path.join(__dirname, "..", "app", "src", "main", "assets"), WEB = path.join(__dirname, "..", "..", "web", "app");
const read = (p) => fs.readFileSync(p, "utf8");
const SRC = { live: read(path.join(WEB, "live.js")), core: read(path.join(WEB, "voice-core.js")), tab: read(path.join(A, "voice-tablet.js")), turn: read(path.join(A, "turn.js")),
  talk: fs.readFileSync(process.env.TALK_JS || path.join(A, "talk.js"), "utf8") };
const CONFIG = JSON.parse(read(path.join(WEB, "config.json")));
const flush = () => new Promise((r) => setImmediate(r));

function world(o) {
  o = o || {};
  const W = { now: Date.UTC(2026, 11, 22, 13, 0, 0), logs: [], heardAloud: [], errors: [] };   // 15:00 in Cairo
  let seq = 0; const timers = new Map();
  const later = (f, ms) => { const id = ++seq; timers.set(id, { at: W.now + Math.max(0, +ms || 0), f, seq: id }); return id; };
  const every = (f, ms) => { const id = ++seq; timers.set(id, { at: W.now + ms, f, ms, seq: id }); return id; };
  const stopT = (id) => { timers.delete(id); };
  W.later = later;
  W.run = async (ms) => {
    const end = W.now + ms;
    for (;;) {
      let t = null, id = 0; for (const [k, x] of timers) if (x.at <= end && (!t || x.at < t.at || (x.at === t.at && x.seq < t.seq))) { t = x; id = k; }
      if (!t) break;
      W.now = Math.max(W.now, t.at);
      if (t.ms) { t.at = W.now + t.ms; t.seq = ++seq; } else timers.delete(id);
      try { t.f(); } catch (e) { W.errors.push(String(e && e.stack || e).slice(0, 400)); }
      await flush();
    }
    W.now = end;
  };
  W.until = async (pred, max) => { const end = W.now + (max || 20000); while (W.now < end) { if (pred()) return true; await W.run(20); } return !!pred(); };
  class VDate extends Date { constructor(...a) { if (a.length) super(...a); else super(W.now); } static now() { return Math.floor(W.now); } }

  // ---- the room and her ears: 20 ms frames with a level each; her VAD is a simple one (the real one has its own tests)
  const segs = W.segs = []; let base = o.room == null ? -62 : o.room;
  W.room = (db) => { base = db; };
  W.say = (text, ms, db, x) => { const s = Object.assign({ text, from: W.now + 40, to: W.now + 40 + ms, db: db == null ? -30 : db, who: "he" }, x || {}); segs.push(s); return s; };
  const jit = (n) => ((n * 7919) % 13) / 13 * 2 - 1;
  /** the level of this moment: speech has holes between its words (every ~0.4 s, 0.1 s) */
  W.level = (t, n) => {
    let v = base + jit(n);
    for (const s of segs) if (t >= s.from && t < s.to) { const k = (t - s.from) % 400; const d = s.db + (s.flat ? 0 : k > 310 ? -25 : 3 * Math.sin(k / 50)) + jit(n); if (d > v) v = d; }
    const her = W.aloudNow(); if (her) v = Math.max(v, (o.echo == null ? -44 : o.echo) + jit(n));   // her own voice in the room
    return v;
  };
  const H = {}, CAP = 1500, lv = new Float32Array(CAP), hotRun = [];
  const Ears = W.Ears = { n: 0, state: "on", tap: "wk", why: "", floorDb: -62, rawFloor: null, boost: 0, muted: false, speaking: false, from: 0, quiet: 0,
    on(ev, f) { (H[ev] = H[ev] || []).push(f); }, oldest: () => Math.max(0, Ears.n - 750), burstMs: () => (Ears.speaking ? (Ears.n - Ears.from) * 20 : 0),
    levels(a, b) { const r = []; for (let i = a; i < b; i++) r.push(i < 0 || i >= Ears.n || i < Ears.n - CAP ? null : lv[i % CAP]); return r; }, levelKind: () => "post",
    frames(a, b) { const p = new Int16Array(Math.max(0, b - a) * 320); for (let i = a; i < b; i++) { const amp = Math.round(32768 * Math.pow(10, lv[((i % CAP) + CAP) % CAP] / 20)), k = (i - a) * 320; for (let j = 0; j < 320; j++) p[k + j] = j % 2 ? amp : -amp; p[k] = i % 32000; } return p; },
    near: () => false, rawDb: () => null, mute() {}, sens() {} };
  const fire = (ev, x) => (H[ev] || []).forEach((f) => { try { f(x); } catch (e) { W.errors.push(ev + ": " + (e.stack || e)); } });
  every(() => {
    const db = W.level(W.now, Ears.n); lv[Ears.n % CAP] = db; Ears.n++;
    const hot = db >= Ears.floorDb + 14 + (Ears.boost || 0) && !Ears.muted; hotRun.push(hot); if (hotRun.length > 10) hotRun.shift();
    if (!Ears.speaking) { if (hotRun.filter(Boolean).length >= 7) { Ears.speaking = true; Ears.from = Math.max(0, Ears.n - 14); Ears.quiet = 0; fire("start", { from: Ears.from, at: W.now }); } }
    else if (hot) Ears.quiet = 0;
    else if (++Ears.quiet >= 35) { Ears.speaking = false; const e = { from: Ears.from, to: Ears.n, ms: (Ears.n - Ears.from) * 20, at: W.now }; fire("end", e); }
    fire("frame", {});
  }, 20);

  // ---- the speaker: what comes out of it, and when
  const nodes = new Set();
  W.aloudNow = () => { for (const s of nodes) if (W.now >= s.t0 && W.now < s.t1) return true; return false; };
  class Ctx { constructor() { this.state = "running"; this.destination = {}; } get currentTime() { return W.now / 1000; }
    createGain() { return { gain: { value: 1 }, connect() {} }; } createAnalyser() { return { fftSize: 256, connect() {}, getFloatTimeDomainData(b) { b.fill(W.aloudNow() ? .1 : 0); }, getByteTimeDomainData(b) { b.fill(W.aloudNow() ? 150 : 128); } }; }
    createBuffer(c, n, r) { return { duration: n / r, tag: 0, copyToChannel(f) { this.tag = Math.round(f[f.length - 1] * 32768); } }; }
    createBufferSource() { const s = { buffer: null, onended: null, connect() {}, start(t) { s.t0 = Math.max(W.now, (t || 0) * 1000); s.t1 = s.t0 + s.buffer.duration * 1000; nodes.add(s); W.heardAloud.push(s); s.tag = s.buffer.tag; s.timer = later(() => { nodes.delete(s); if (s.onended) s.onended(); }, s.t1 - W.now); }, stop() { if (!nodes.has(s)) return; s.t1 = Math.min(s.t1, Math.max(s.t0, W.now)); s.cut = true; nodes.delete(s); } }; return s; }
    createBiquadFilter() { return { frequency: {}, connect() {} }; } resume() { this.state = "running"; return Promise.resolve(); } close() { this.state = "closed"; return Promise.resolve(); } }

  // ---- Google Live
  const G = W.G = { sockets: [], openMs: 250, setupMs: 60, refuse: null, answer: () => ({ words: "تمام", ms: 900, sec: 1.2 }), kick: () => ({ words: "أيوه؟", ms: 700, sec: .8 }), toolBack: () => null, turns: [], ans: 0 };
  class WS {
    constructor(url) { this.url = url; this.readyState = 0; this.sent = []; this.turn = null; this.frames = []; this.n = 0; G.sockets.push(this); later(() => { if (this.readyState === 0) { this.readyState = 1; if (this.onopen) this.onopen(); } }, G.openMs); }
    back(m, ms) { later(() => { if (this.readyState === 1 && this.onmessage) this.onmessage({ data: JSON.stringify(m) }); }, ms || 0); }
    drop(code, reason) { if (this.readyState === 3) return; this.readyState = 3; if (this.onclose) this.onclose({ code, reason: reason || "" }); }
    close() { if (this.readyState === 3) return; this.readyState = 3; this.byUs = W.now; later(() => { if (this.onclose) this.onclose({ code: 1000, reason: "" }); }, 5); }
    get model() { return this.setup ? this.setup.model.replace("models/", "") : ""; }
    /** her answer goes out: his words written down, a tool, her sound in 0.2 s pieces, the end */
    speak(a, t0) {
      const id = ++G.ans; this.speaking = id; let t = t0 || 0;
      const go = (m, ms) => later(() => { if (this.speaking === id && this.readyState === 1) this.onmessage({ data: JSON.stringify(m) }); }, ms);
      t += a.ms == null ? 900 : a.ms;
      if (a.tools) go({ toolCall: { functionCalls: a.tools.map((x, i) => ({ id: "f" + id + "-" + i, name: x.name, args: x.args || {} })) } }, a.toolMs == null ? t : t0 + a.toolMs);
      const k = Math.round((a.sec || 0) / .2);
      for (let i = 0; i < k; i++) { const p = new Int16Array(4800); p.fill(2000); p[4799] = id; go({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: Buffer.from(p.buffer).toString("base64") } }] } } }, t + i * 60); }
      if (a.words) go({ serverContent: { outputTranscription: { text: a.words } } }, t + 10);
      if (a.done !== false) go({ serverContent: { turnComplete: true } }, t + k * 60 + 30);
      return id;
    }
    hear() {   // what he said, from the frames that came: a sentence counts when ≥ 60 % of its loud frames were sent
      const got = new Set(this.frames), out = [];
      for (const s of segs) { let all = 0, k = 0; for (let t = s.from; t < s.to; t += 20) { all++; if (got.has(W.frameAt(t))) k++; } if (all && k / all >= .6 && !this.told.has(s)) { out.push(s); this.told.add(s); } }
      return out;
    }
    send(txt) {
      const m = JSON.parse(txt); this.sent.push({ at: W.now, m }); this.told = this.told || new Set();
      if (this.readyState !== 1) return;
      if (m.setup) { this.setup = m.setup; const r = G.refuse && G.refuse(this.model); if (r) { later(() => this.drop(r.code, r.reason), 40); return; } this.back({ setupComplete: {} }, G.setupMs); this.back({ sessionResumptionUpdate: { newHandle: "h" + G.sockets.length, resumable: true } }, G.setupMs + 40); return; }
      if (this.dead) return;
      const ri = m.realtimeInput;
      if (ri && ri.activityStart) { if (this.speaking) { this.speaking = 0; this.back({ serverContent: { interrupted: true } }, 60); } this.turn = { at: W.now, k: this.frames.length }; return; }
      if (ri && ri.audio) { const b = Buffer.from(ri.audio.data, "base64"), p = new Int16Array(b.buffer, b.byteOffset, b.length >> 1); for (let i = 0; i < p.length; i += 320) if (p[i]) { this.frames.push(W.unmark(p[i])); if (!this.turn) this.loose = (this.loose || 0) + 1; } return; }
      if (ri && ri.activityEnd) {
        const h = this.hear(), t = { at: W.now, ws: this, heard: h, text: h.map((s) => s.text).join(" "), frames: this.frames.slice(this.turn ? this.turn.k : 0) }; this.turn = null; this.n++; G.turns.push(t);
        const a = G.answer(t.text, this, this.n, t);
        if (!a) return;
        const w = a.wrote == null ? t.text : a.wrote; if (w) this.back({ serverContent: { inputTranscription: { text: w } } }, a.wroteMs == null ? 350 : a.wroteMs);
        if (!a.silent) this.speak(a, 0);
        return;
      }
      if (ri && ri.text) { const a = G.kick(ri.text, this); if (a) this.speak(a, 0); return; }
      if (m.clientContent && m.clientContent.turnComplete) { const a = G.kick(m.clientContent.turns[0].parts.map((p) => p.text || "").join(""), this); if (a) this.speak(a, 0); return; }
      if (m.toolResponse) { const a = G.toolBack(m.toolResponse.functionResponses, this); if (a) this.speak(a, 0); }
    }
  }
  Object.assign(WS, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  const n0At = W.now;
  W.frameAt = (t) => Math.round((t - n0At) / 20) - 1;   // which frame holds that moment
  W.unmark = (k) => { const n = Ears.n; let x = k; while (x + 32000 <= n) x += 32000; return x; };

  // ---- the NAS
  const N = W.N = { asked: [], hear: () => ({ text: "", name: false }), hearMs: 500, again: { name: true, ms: 900 }, conf: Object.assign({ v: 1, key: "KEY", voice: "Leda", lang: "ar", call: "باشا" }, o.conf || {}), out: [], posts: [], hid: 0 };
  const fetchF = (url, q) => new Promise((yes, no) => {
    q = q || {}; const u = String(url), send = (body, ms, status) => later(() => yes({ ok: (status || 200) < 400, status: status || 200, json: async () => JSON.parse(JSON.stringify(body)), text: async () => JSON.stringify(body) }), ms == null ? 15 : ms);
    if (q.signal) { if (q.signal.aborted) return no(Object.assign(new Error("aborted"), { name: "AbortError" })); }
    if (/^https:\/\/generativelanguage/.test(u)) { if (W.net === false) return later(() => no(new TypeError("Failed to fetch")), 200); if (q.method === "HEAD") return send({}, 90); W.asks = (W.asks || []).concat([JSON.parse(q.body || "{}")]); return send(W.G.write ? W.G.write(JSON.parse(q.body || "{}")) : { candidates: [{ content: { role: "model", parts: [{ text: "تمام" }] } }] }, 700); }
    N.asked.push({ at: W.now, u, body: q.body ? JSON.parse(q.body) : null });
    if (/voice\/config\.json/.test(u)) return send(CONFIG);
    if (/farida\/conf\.json/.test(u)) return send(N.conf);
    if (/farida\/hear/.test(u)) { const r = N.hear({ at: W.now, n: N.asked.filter((x) => /farida\/hear/.test(x.u)).length }); if (!r) return send({ error: "ears not up" }, 20, 503); return send(Object.assign({ v: 2, raw: r.text || "", why: "ok" }, r, r.sure === false ? { id: "hit" + (++N.hid) } : {}), N.hearMs); }
    if (/farida\/again/.test(u)) { const a = typeof N.again === "function" ? N.again(u) : N.again; if (!a) return send({ error: "no" }, 20, 404); return send({ v: 1, name: a.name }, a.ms); }
    if (/farida\/out/.test(u)) return send(N.out.splice(0));
    if (/farida\/cmd/.test(u) || /farida\/talk/.test(u) || /farida\/devices/.test(u)) { N.posts.push({ u, body: q.body ? JSON.parse(q.body) : null }); return send({ ok: 1 }); }
    if (/farida\/hb/.test(u)) return send({ t: W.now / 1000, u: {} });
    return send({}, 15);
  });

  // ---- the page around her
  const any = (own) => new Proxy(own || {}, { get: (t, k) => (k in t ? t[k] : typeof k === "symbol" ? undefined : () => undefined) });
  const ls = new Map(Object.entries(o.ls || {}));
  const search = "?day" + (o.nowarm ? "&nowarm" : "");
  const win = { console: { log: (...a) => W.logs.push(a.join(" ")), warn() {}, error: (...a) => W.logs.push("E " + a.join(" ")) }, location: { search, href: "http://x/" + search }, navigator: { onLine: true }, document: { getElementById: () => null, querySelector: () => null, addEventListener() {}, hidden: false, body: null }, addEventListener() {},
    localStorage: { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => { ls.set(k, String(v)); }, removeItem: (k) => { ls.delete(k); } }, performance: { now: () => W.now - n0At + 1000 }, setTimeout: later, clearTimeout: stopT, setInterval: every, clearInterval: stopT, requestAnimationFrame: (f) => later(f, 33), cancelAnimationFrame: stopT,
    fetch: fetchF, WebSocket: WS, AudioContext: Ctx, AbortController, TextDecoder, TextEncoder, Date: VDate, atob: (s) => Buffer.from(s, "base64").toString("binary"), btoa: (s) => Buffer.from(s, "binary").toString("base64"), crypto: { randomUUID: () => "u" + (++seq), getRandomValues: (a) => a } };
  win.window = win; win.self = win; W.win = win; W.ls = ls;
  win.Ears = Ears;
  W.face = o.face == null ? 1 : o.face; W.hereCb = [];
  win.Faces = any({ get here() { return W.face; }, context: () => "", on: (ev, f) => { if (ev === "here") W.hereCb.push(f); }, get list() { return []; } });
  win.Senses = any({ cam: "on", get seenAt() { return W.face ? win.performance.now() : W.seenAt == null ? -1e9 : W.seenAt; } });
  W.eyesLog = []; win.Face = any({ talk() {}, get mode() { return ""; }, MOODS: ["love", "happy", "wink"], moods: () => ["love", "happy", "wink", "funny"], names: [] });
  W.mind = []; win.Mind = any({ status: () => ({ f: 0, h: 0, s: 0 }), note: () => W.mindNote || "", whoIds: () => ["p1"], place: () => "home", keepHeard: () => false, talked: (x) => { W.mind.push(JSON.parse(JSON.stringify(x))); } });
  win.MindCore = { addLine: (tr, who, txt, at) => { const l = tr[tr.length - 1]; if (l && l.who === who) l.text += txt; else tr.push({ who, text: txt, at }); } };
  if (o.before) o.before(win, W);
  vm.createContext(win);
  for (const k of ["live", "core", "tab", "turn", "talk"]) vm.runInContext(SRC[k], win, { filename: k + ".js" });
  W.T = win.Talk; W.S = W.T && W.T.S;
  /** the session she talks in now, and what was sent on it */
  W.ws = () => { const l = W.S.live; return l ? l.ws : null; };
  W.kinds = (ws, from) => (ws ? ws.sent : []).filter((x) => !from || x.at >= from).map((x) => { const r = x.m.realtimeInput; return x.m.setup ? "setup" : r ? (r.activityStart ? "start" : r.activityEnd ? "end" : r.audio ? "audio" : r.text ? "text" : r.video ? "video" : r.audioStreamEnd ? "streamEnd" : "?") : x.m.clientContent ? (x.m.clientContent.turnComplete ? "say" : "note") : x.m.toolResponse ? "tool" : "?"; });
  W.kindsOf = (ws, from) => { const k = W.kinds(ws, from), o2 = []; for (const x of k) if (x !== "audio" || o2[o2.length - 1] !== "audio") o2.push(x); return o2; };
  /** her sound that came out of the speaker since `from`: [first ms, last ms] and the answers' numbers */
  W.aloud = (from) => { const l = W.heardAloud.filter((s) => s.t0 >= (from || 0) && s.t1 > s.t0); return { n: l.length, first: l.length ? l[0].t0 : null, last: l.length ? l[l.length - 1].t1 : null, ids: Array.from(new Set(l.map((s) => s.tag))), cut: l.some((s) => s.cut) }; };
  return W;
}
module.exports = { world, SRC, CONFIG, flush };
