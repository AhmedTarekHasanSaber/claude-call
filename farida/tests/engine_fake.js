// engine_fake.js: a made-up room, a made-up Google Live and a made-up NAS around the real talk.js, live.js, turn.js,
// voice-core.js and voice-tablet.js, on a clock that runs by itself (a minute of talk = a few ms). Used by engine_test.js.
//  room: `say(text, ms, dB, {who})` = somebody talks for that long; the frames carry their number, so what reached Google
//        is known frame by frame, and the made-up Google «hears» a sentence only when its sound was really sent
//  Google: `W.G.answer = (heard, ws, n) => ({ words, ms, sec, tools, silent })` for each turn he ends (activityEnd)
//  NAS:   `W.N.voice({at, n, body})` answers farida/voice (build 98: whose voice is it; null = 503), `W.N.voiceMs` after;
//         `W.N.hear(w)` answers farida/hear; `W.N.again = {name, ms}` answers farida/again
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const A = path.join(__dirname, "..", "app", "src", "main", "assets"), WEB = path.join(__dirname, "..", "..", "web", "app");
const read = (p) => fs.readFileSync(p, "utf8");
const SRC = { voices: read(path.join(A, "voices.js")), how: read(path.join(A, "how.js")), pen: read(path.join(A, "scribe.js")), looks: read(path.join(A, "looks.js")), tail: read(path.join(A, "tail.js")), sure: ["riddles-w.js", "riddles.js", "report.js", "sure.js"].map((f) => read(path.join(A, f))).join("\n"), live: read(path.join(WEB, "live.js")), core: read(path.join(WEB, "voice-core.js")), tab: read(path.join(A, "voice-tablet.js")), turn: read(path.join(A, "turn.js")),
  talk: fs.readFileSync(process.env.TALK_JS || path.join(A, "talk.js"), "utf8") };
const CORE = (() => { const c = vm.createContext({}); vm.runInContext(read(path.join(A, "mind.js")), c, { filename: "mind.js" }); return c.MindCore; })();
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
    const db = Ears.db = W.level(W.now, Ears.n); lv[Ears.n % CAP] = db; Ears.n++;
    const hot = db >= Ears.floorDb + 14 + (Ears.boost || 0) && !Ears.muted; hotRun.push(hot); if (hotRun.length > 10) hotRun.shift();
    if (!Ears.speaking) { if (hotRun.filter(Boolean).length >= 7) { Ears.speaking = true; Ears.from = Math.max(0, Ears.n - 14); Ears.quiet = 0; fire("start", { from: Ears.from, at: W.now }); } }
    else if (hot) Ears.quiet = 0;
    else if (++Ears.quiet >= 35) { Ears.speaking = false; const e = { from: Ears.from, to: Ears.n, ms: (Ears.n - Ears.from) * 20, at: W.now }; fire("end", e); }
    fire("frame", {});
  }, 20);

  // ---- the speaker: what comes out of it, and when
  const nodes = new Set();
  W.aloudNow = () => { for (const s of nodes) if (s.ctx.froze == null && W.now >= s.t0 && W.now < s.t1) return true; return false; };
  class Ctx { constructor() { this.state = "running"; this.destination = {}; this.lag = 0; this.froze = null; } get currentTime() { return ((this.froze == null ? W.now : this.froze) - this.lag) / 1000; }
    /** what is playing stops where it is and goes on from there */
    suspend() { if (this.froze == null) { this.froze = W.now; this.state = "suspended"; for (const s of nodes) if (s.ctx === this) stopT(s.timer); } return Promise.resolve(); }
    thaw() { if (this.froze == null) return; const at = this.froze, d = W.now - at; this.froze = null; this.lag += d; for (const s of nodes) if (s.ctx === this) { if (s.t0 > at) s.t0 += d; else s.held = (s.held || 0) + d; s.t1 += d; s.timer = later(s.end, s.t1 - W.now); } }
    createGain() { return { gain: { value: 1 }, connect() {} }; } createAnalyser() { return { fftSize: 256, connect() {}, getFloatTimeDomainData(b) { b.fill(W.aloudNow() ? .1 : 0); }, getByteTimeDomainData(b) { b.fill(W.aloudNow() ? 150 : 128); } }; }
    createBuffer(c, n, r) { return { duration: n / r, tag: 0, copyToChannel(f) { this.tag = Math.round(f[f.length - 1] * 32768); if (W.keep) this.pcm = f; } }; }
    createBufferSource() { const ctx = this, s = { buffer: null, onended: null, connect() {}, start(t) { s.ctx = ctx; s.t0 = Math.max(W.now, (t || 0) * 1000 + ctx.lag); s.t1 = s.t0 + s.buffer.duration * 1000; nodes.add(s); W.heardAloud.push(s); s.tag = s.buffer.tag; s.end = () => { nodes.delete(s); if (s.onended) s.onended(); }; s.timer = later(s.end, s.t1 - W.now); }, stop(t) { if (!nodes.has(s)) return; const at = t == null ? 0 : t * 1000 + s.ctx.lag; if (at > W.now) { if (at < s.t1) { s.t1 = Math.max(s.t0, at); s.cut = true; stopT(s.timer); s.timer = later(s.end, s.t1 - W.now); } return; } s.t1 = Math.min(s.t1, Math.max(s.t0, s.ctx.froze == null ? W.now : s.ctx.froze)); s.cut = true; nodes.delete(s); } }; return s; }
    createBiquadFilter() { return { frequency: {}, connect() {} }; } resume() { this.state = "running"; this.thaw(); return Promise.resolve(); } close() { this.state = "closed"; for (const s of Array.from(nodes)) if (s.ctx === this) s.stop(); return Promise.resolve(); } }   // (a closed speaker is silent at once, whatever was still to come)

  // ---- Google Live
  const G = W.G = { sockets: [], openMs: 250, setupMs: 60, refuse: null, answer: () => ({ words: "أهو يا باشا", ms: 900, sec: 1.2 }), kick: () => ({ words: "أيوه؟", ms: 700, sec: .8 }), toolBack: () => null, turns: [], written: [], pen: null, word: "عملت إيه النهاردة", penMs: 280, hintMs: 600, hints: true, ans: 0 };
  class WS {
    constructor(url) { this.url = url; this.readyState = 0; this.sent = []; this.turn = null; this.frames = []; this.n = 0; G.sockets.push(this); later(() => { if (this.readyState === 0) { this.readyState = 1; if (this.onopen) this.onopen(); } }, G.openMs); }
    back(m, ms) { later(() => { if (this.readyState === 1 && this.onmessage) this.onmessage({ data: JSON.stringify(m) }); }, ms || 0); }
    drop(code, reason) { if (this.readyState === 3) return; this.readyState = 3; if (this.onclose) this.onclose({ code, reason: reason || "" }); }
    close() { if (this.readyState === 3) return; this.readyState = 3; this.byUs = W.now; later(() => { if (this.onclose) this.onclose({ code: 1000, reason: "" }); }, 5); }
    get model() { return this.setup ? this.setup.model.replace("models/", "") : ""; }
    get pen() { return /transcribe/.test(this.model); }
    get old() { return /2\.5/.test(this.model); }   // the phone's voice
    /** the transcription (measured Dec 22 and 23): the words so far every 0.25 s, the last one 0.2-1.5 s behind him (they go on coming after the
     *  turn's end till the final ones: 24 real phrases); the whole 0.28 s after the turn's end; a turn that starts before those final words is never written. A turn closed with nothing in it: what comes right after it is
     *  lost, and the next one's final words never come; left open it harms nothing. What the turn before ended with is left out of the final
     *  words when he starts with it; the same words again (or only their beginning) get no final ones, nor does the next turn after that */
    write(m) {
      const ri = m.realtimeInput; if (!ri) return;
      if (ri.activityStart) { this.no = (this.no || 0) + 1; this.fin = false; this.k0 = this.frames.length; this.ours = ""; this.lost = !!this.due || W.now - (this.noneAt || -1e9) < 700; this.numb = this.numb || this.noneAt != null; this.hintAt = 0; return; }
      if (ri.audio) {
        const b = Buffer.from(ri.audio.data, "base64"), p = new Int16Array(b.buffer, b.byteOffset, b.length >> 1);
        if (p[0] >= 32000) { this.ours = G.word; this.back({ serverContent: { interimInputTranscription: { text: G.word } } }, 500); return; }   // a word of ours (scribe.js _prove)
        for (let i = 0; i < p.length; i += 320) if (p[i]) this.frames.push(W.unmark(p[i]));
        if (this.lost || this.k0 == null) return;
        const wait = 250 - (W.now - this.hintAt); if (wait <= 0) return this.hint();
        if (!this.hintT) this.hintT = later(() => { this.hintT = null; if (this.k0 != null) this.hint(); }, wait); return;   // (a second of it at once: the words of its end are written too)
      }
      if (ri.activityEnd) {
        if (this.hintT && this.k0 != null && !this.lost) this.hint();
        const lost = this.lost; this.lost = false; const h = lost ? [] : this.hear(this.k0), t = h.map((s) => s.text).concat(this.ours || []).filter(Boolean).join(" "); this.k0 = null; G.written.push({ at: W.now, text: t, lost, frames: this.frames.slice(), ours: !!this.ours }); if (!t) { this.noneAt = W.now; return; }
        const a = (this.said || "").split(" "), b = t.split(" "); let k = Math.min(a.length, b.length); while (k && a.slice(-k).join(" ") !== b.slice(0, k).join(" ")) k--; this.said = t;
        if (this.numb) { this.numb = false; this.noneAt = null; return; }
        if (k === b.length || a.slice(0, b.length).join(" ") === t) { this.numb = true; return; }
        const r = G.pen ? G.pen(t, this) : b.slice(k).join(" "); if (r == null) return;
        this.due = true; later(() => { this.due = false; this.fin = true; }, G.penMs); this.back({ serverContent: { inputTranscription: { text: r } } }, this.ours ? 900 : G.penMs);
      }
    }
    /** the words so far */
    hint() {
      this.hintAt = W.now; const got = new Set(this.frames.slice(this.k0)), l = []; let lag = G.hintMs;   // (s.lag: a voice of its own: across the room a word is written 2-2.9 s after it was said, right at her 0.6-1.3 s)
      for (const s of segs) { let all = 0, k = 0; for (let t = s.from; t < s.to; t += 20) { all++; if (got.has(W.frameAt(t))) k++; } const w = G.split && k < all ? W.wordsIn(s, got) : String(s.text).split(" "), n = G.split && k < all ? w.length : Math.floor(w.length * k / all + .15); if (n) { l.push(w.slice(0, n).join(" ")); if (s.text) lag = s.lag || G.hintMs; } }
      const no = this.no; if (l.length && l.join("") && G.hints !== false) { lag = Math.max(lag, (this.hintTo || 0) - W.now); this.hintTo = W.now + lag; later(() => { if (this.no === no && !this.fin) this.back({ serverContent: { interimInputTranscription: { text: l.join(" ") } } }); }, lag); }
    }
    /** she is asked in writing: his words (or, between brackets, what the app tells her). While she still makes an answer it waits for its end */
    asked(parts) {
      if (this.speaking) { (this.wait = this.wait || []).push(parts); return; }
      const all = parts.map((p) => p.text || "").join(""), q = all.split("\n\n").pop(), mine = q[0] === "(", t = { at: W.now, ws: this, text: q, all, img: parts.some((p) => p.inlineData), heard: [], frames: [] };
      this.n++; if (!mine) G.turns.push(t); const a = mine ? G.kick(all, this) : G.answer(q, this, this.n, t); if (!a) return;
      if (a.silent) { this.back({ serverContent: { turnComplete: true } }, G.silentMs || 400); return; }
      this.speak(a, 0);
    }
    /** her answer goes out: his words written down, a tool, her sound in 0.2 s pieces, the end */
    speak(a, t0) {
      const id = ++G.ans; this.speaking = id; let t = t0 || 0;
      const go = (m, ms) => later(() => { if (this.speaking === id && this.readyState === 1) this.onmessage({ data: JSON.stringify(m) }); }, ms);
      t += a.ms == null ? 900 : a.ms;
      if (a.say) {   // [[words, ms of sound]…], as measured Dec 23: the first words 0.7 s before the first sound, 1.2 s of it at once, the rest three times as fast as it plays, each sentence's words about when its first sound is on the way. Part i is as loud as 2000 + 200 i, 0.3 s of quiet after each
        const pcm = [], at = []; a.say.forEach(([w, ms], i) => { at.push(pcm.length / 24); for (let k = 0; k < ms * 24; k++) pcm.push(k % 2 ? 2000 + 200 * i : -2000 - 200 * i); for (let k = 0; k < 300 * 24; k++) pcm.push(0); });
        const burst = 1200, when = (ms) => (ms <= burst ? 0 : (ms - burst) / 3), all = pcm.length / 24; if (a.tools) go({ toolCall: { functionCalls: a.tools.map((x, i) => ({ id: "f" + id + "-" + i, name: x.name, args: x.args || {} })) } }, t0 + (a.toolMs || 0));
        for (let ms = 0, d = Math.min(all, 960); ms < all; ms += d, d = 40) { const p = Int16Array.from(pcm.slice(ms * 24, (ms + d) * 24)); p[p.length - 1] = id; go({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: Buffer.from(p.buffer).toString("base64") } }] } } }, t + when(ms)); }
        a.say.forEach(([w], i) => String(w).match(/\s*\S+/g).forEach((x, j) => go({ serverContent: { outputTranscription: { text: x } } }, i ? t + when(Math.max(0, at[i] - 200 + (a.shift || 0))) + 1 + j : t - 700 + 40 * j)));
        const end = Math.max(t + when(all) + 30, t + all - 100); if (!a.tools) { go({ serverContent: { generationComplete: true } }, t + when(all) + 10); go({ serverContent: { turnComplete: true } }, end); later(() => { if (this.speaking === id) { this.speaking = 0; const w = this.wait || []; this.wait = []; for (const x of w) this.asked(x); } }, end + 5); }
        return id;
      }
      if (a.tools) go({ toolCall: { functionCalls: a.tools.map((x, i) => ({ id: "f" + id + "-" + i, name: x.name, args: x.args || {} })) } }, a.toolMs == null ? t : t0 + a.toolMs);
      const k = Math.round((a.sec || 0) / .2), gap = a.slow ? 160 : 60;
      for (let i = 0; i < k; i++) { const p = new Int16Array(4800); p.fill(2000); p[4799] = id; go({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: "audio/pcm;rate=24000", data: Buffer.from(p.buffer).toString("base64") } }] } } }, t + i * gap); }
      if (a.words) go({ serverContent: { outputTranscription: { text: a.words } } }, t + 10);
      if (k && !a.tools) go({ serverContent: { generationComplete: true } }, t + k * gap);
      const end = this.old ? Math.max(t + k * gap + 30, t + (a.sec || 0) * 1000 - 100) : t + k * gap + 30;   // the phone's voice says «done» about when its sound is over (measured)
      if (a.done !== false && !(this.old && a.tools)) { go({ serverContent: { turnComplete: true } }, end); if (this.old) later(() => { if (this.speaking === id) { this.speaking = 0; const w = this.wait || []; this.wait = []; for (const x of w) this.asked(x); } }, end + 5); }
      return id;
    }
    hear(k0) {   // what he said, from the frames that came (k0: since that one, the transcription's own turn: the same sound again is written again): a sentence counts when ≥ 60 % of its loud frames were sent
      const got = new Set(k0 == null ? this.frames : this.frames.slice(k0)), out = []; if (k0 != null) this.told = new Set();
      for (const s of segs) { let all = 0, k = 0; for (let t = s.from; t < s.to; t += 20) { all++; if (got.has(W.frameAt(t))) k++; } if (G.split && k && k < all) { const w = W.wordsIn(s, got); if (w.length) out.push(Object.assign({}, s, { text: w.join(" ") })); continue; } if (all && k / all >= .6 && !this.told.has(s)) { out.push(s); this.told.add(s); } }
      return out;
    }
    send(txt) {
      const m = JSON.parse(txt); this.sent.push({ at: W.now, m }); this.told = this.told || new Set();
      if (this.readyState !== 1) return;
      if (m.setup) { this.setup = m.setup; const r = G.refuse && G.refuse(this.model); if (r) { later(() => this.drop(r.code, r.reason), 40); return; } this.back({ setupComplete: {} }, G.setupMs); this.back({ sessionResumptionUpdate: { newHandle: "h" + G.sockets.length, resumable: true } }, G.setupMs + 40); return; }
      if (this.dead) return;
      if (this.pen) return this.write(m);
      const ri = m.realtimeInput;
      if (this.old && m.clientContent && this.frames.length) { this.drop(1007, "Request contains an invalid argument."); return; }   // the phone's voice takes no text once his sound came
      if (ri && ri.activityStart) { if (this.speaking) { this.speaking = 0; this.wait = []; this.back({ serverContent: { interrupted: true } }, 60); if (this.old) this.back({ serverContent: { turnComplete: true } }, 70); } this.turn = { at: W.now, k: this.frames.length }; return; }
      if (ri && ri.audio) { const b = Buffer.from(ri.audio.data, "base64"), p = new Int16Array(b.buffer, b.byteOffset, b.length >> 1); for (let i = 0; i < p.length; i += 320) if (p[i]) { this.frames.push(W.unmark(p[i])); if (!this.turn) this.loose = (this.loose || 0) + 1; } return; }
      if (this.old && ri && ri.text) { this.text0 = ri.text; return; }   // a text between our marks is answered at the end of them
      if (this.old && ri && ri.activityEnd && this.text0) { const x = this.text0; this.text0 = ""; this.turn = null; this.asked([{ text: x }]); return; }
      if (this.old && ri && ri.activityEnd && this.frames.length === (this.turn ? this.turn.k : 0)) { this.turn = null; return; }   // two marks with nothing between: only «stop»
      if (ri && ri.activityEnd) {
        const h = this.hear(), t = { at: W.now, ws: this, heard: h, text: h.map((s) => s.text).join(" "), frames: this.frames.slice(this.turn ? this.turn.k : 0) }; this.turn = null; this.n++; G.turns.push(t);
        const a = G.answer(t.text, this, this.n, t);
        if (!a) return;
        const w = a.wrote == null ? t.text : a.wrote; if (w) this.back({ serverContent: { inputTranscription: { text: w } } }, a.wroteMs == null ? 350 : a.wroteMs);
        if (!a.silent) this.speak(a, 0);
        return;
      }
      if (ri && ri.text) { const a = G.kick(ri.text, this); if (a) this.speak(a, 0); return; }
      if (this.old && m.clientContent) { if (m.clientContent.turnComplete) this.asked(m.clientContent.turns[m.clientContent.turns.length - 1].parts); return; }
      if (m.clientContent && m.clientContent.turnComplete) { const a = G.kick(m.clientContent.turns[0].parts.map((p) => p.text || "").join(""), this); if (a) this.speak(a, 0); return; }
      if (m.toolResponse) { const a = G.toolBack(m.toolResponse.functionResponses, this); if (a || this.old) this.speak(a || { ms: 450, sec: 0 }, 0); }   // (the phone's voice ends its turn only after the tool is answered)
    }
  }
  /** her voice's sessions, and the ears' at Google */
  Object.defineProperty(G, "voices", { get: () => G.sockets.filter((x) => !x.pen) }); Object.defineProperty(G, "pens", { get: () => G.sockets.filter((x) => x.pen) });
  Object.assign(WS, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 });
  const n0At = W.now;
  W.frameAt = (t) => Math.round((t - n0At) / 20) - 1;   // which frame holds that moment
  /** (G.split = true) a sentence that is cut in two: each half has its own words, the one the cut goes through is in the longer part of it */
  W.wordsIn = (s, got) => { const w = String(s.text).split(" ").filter(Boolean), d = (s.to - s.from) / Math.max(1, w.length); return w.filter((x, i) => { let a = 0, k = 0; for (let t = s.from + i * d; t < s.from + (i + 1) * d; t += 20) { a++; if (got.has(W.frameAt(t))) k++; } return a && k / a > .5; }); };
  W.unmark = (k) => { const n = Ears.n; let x = k; while (x + 32000 <= n) x += 32000; return x; };

  // ---- the NAS
  const N = W.N = { voice: null, voices: [], voiceMs: 380, asked: [], hear: () => ({ text: "", name: false }), hearMs: 500, again: { name: true, ms: 900 }, conf: Object.assign({ v: 1, key: "KEY", voice: "Leda", lang: "ar", call: "باشا" }, o.conf || {}), out: [], posts: [], hid: 0 };
  const fetchF = (url, q) => new Promise((yes, no) => {
    q = q || {}; const u = String(url), send = (body, ms, status) => later(() => yes({ ok: (status || 200) < 400, status: status || 200, json: async () => JSON.parse(JSON.stringify(body)), text: async () => JSON.stringify(body) }), ms == null ? 15 : ms);
    if (q.signal) { if (q.signal.aborted) return no(Object.assign(new Error("aborted"), { name: "AbortError" })); }
    if (/^https:\/\/generativelanguage/.test(u)) { if (W.net === false) return later(() => no(new TypeError("Failed to fetch")), 200); if (q.method === "HEAD") return send({}, 90); W.asks = (W.asks || []).concat([JSON.parse(q.body || "{}")]); return send(W.G.write ? W.G.write(JSON.parse(q.body || "{}")) : { candidates: [{ content: { role: "model", parts: [{ text: "تمام" }] } }] }, 700); }
    N.asked.push({ at: W.now, u, body: q.body ? JSON.parse(q.body) : null });
    if (/voice\/config\.json/.test(u)) return send(CONFIG);
    if (/farida\/conf\.json/.test(u)) return send(N.conf);
    if (/farida\/hear/.test(u)) { const r = N.hear({ at: W.now, n: N.asked.filter((x) => /farida\/hear/.test(x.u)).length }); if (!r) return send({ error: "ears not up" }, 20, 503); return send(Object.assign({ v: 2, raw: r.text || "", why: "ok" }, r, r.sure === false ? { id: "hit" + (++N.hid) } : {}), N.hearMs); }
    if (/farida\/voice/.test(u)) { const b = JSON.parse(q.body); N.voices.push(Object.assign({ at: W.now }, b)); const r = N.voice ? N.voice({ at: W.now, n: N.voices.length, body: b }) : null; return r ? send(r, N.voiceMs) : send({ error: "not now" }, 20, 503); }
    if (/farida\/again\?say=/.test(u)) { (N.says = N.says || []).push(+/say=(\d+)/.exec(u)[1]); return send({ v: 1 }, 20); }
    if (/farida\/again/.test(u)) { const a = typeof N.again === "function" ? N.again(u) : N.again; if (!a) return send({ error: "no" }, 20, 404); return send({ v: 1, name: a.name }, a.ms); }
    if (/farida\/out/.test(u)) { if (N.outKept) return send(N.outKept.filter((x) => x.t > +(/since=([\d.]+)/.exec(u) || [0, 0])[1])); return send(N.out.splice(0)); }   // (outKept: as the house does it: what is newer than the time she gives, again and again)
    if (/farida\/cmd/.test(u) || /farida\/talk/.test(u) || /farida\/report/.test(u) || /farida\/devices/.test(u)) { N.posts.push({ u, body: q.body ? JSON.parse(q.body) : null }); return send({ ok: /report/.test(u) ? true : 1 }); }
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
  win.Faces = any({ get here() { return W.face; }, presentIds: () => (W.face ? W.who || [] : []), context: () => "", on: (ev, f) => { if (ev === "here") W.hereCb.push(f); }, people: [] });
  win.Senses = any({ cam: "on", get seenAt() { return W.face ? win.performance.now() : W.seenAt == null ? -1e9 : W.seenAt; } });
  W.eyesLog = []; win.Face = any({ talk() {}, get mode() { return ""; }, MOODS: ["love", "happy", "wink"], moods: () => ["love", "happy", "wink", "funny"], names: [] });
  W.mind = []; win.Mind = any({ status: () => ({ f: 0, h: 0, s: 0 }), note: () => W.mindNote || "", whoIds: () => ["p1"], place: () => "home", keepHeard: () => false, talked: (x) => { W.mind.push(JSON.parse(JSON.stringify(x))); } });
  win.FaridaWord = { pcm: () => Int16Array.from({ length: 1600 }, () => 32100) };   // word.js: a word of ours (write() above knows it)
  win.MindCore = CORE;   // mind.js's own (a stand-in here with other names for its fields hid that a broken line forgot the talk, Dec 22)
  if (o.before) o.before(win, W);
  vm.createContext(win);
  for (const k of ["live", "core", "tab", "tail", "looks", "sure", "pen", "turn", "voices", "how", "talk"]) vm.runInContext(SRC[k], win, { filename: k + ".js" });
  W.T = win.Talk; W.S = W.T && W.T.S;
  /** the session she talks in now, and what was sent on it */
  W.ws = () => { const l = W.S.live; return l ? l.ws : null; };
  W.kinds = (ws, from) => (ws ? ws.sent : []).filter((x) => !from || x.at >= from).map((x) => { const r = x.m.realtimeInput; return x.m.setup ? "setup" : r ? (r.activityStart ? "start" : r.activityEnd ? "end" : r.audio ? "audio" : r.text ? "text" : r.video ? "video" : r.audioStreamEnd ? "streamEnd" : "?") : x.m.clientContent ? (x.m.clientContent.turnComplete ? "say" : "note") : x.m.toolResponse ? "tool" : "?"; });
  W.kindsOf = (ws, from) => { const k = W.kinds(ws, from), o2 = []; for (const x of k) if (x !== "audio" || o2[o2.length - 1] !== "audio") o2.push(x); return o2; };
  /** her sound that came out of the speaker since `from`: [first ms, last ms] and the answers' numbers */
  W.aloud = (from) => { const l = W.heardAloud.filter((s) => s.t0 >= (from || 0) && s.t1 > s.t0); return { n: l.length, first: l.length ? l[0].t0 : null, last: l.length ? l[l.length - 1].t1 : null, ids: Array.from(new Set(l.map((s) => s.tag))), cut: l.some((s) => s.cut) }; };
  /** ms heard of each part of an answer made with `say` (W.keep = true first) */
  W.partsHeard = (from) => { const r = []; for (const s of W.heardAloud) if (s.t0 >= (from || 0) && s.t1 > s.t0 && s.buffer.pcm) { const n = Math.round((s.t1 - s.t0) * 24); for (let i = 0; i < Math.min(n, s.buffer.pcm.length); i += 24) { const v = Math.abs(Math.round(s.buffer.pcm[i] * 32768)); if (v > 500) { const k = Math.round((v - 2000) / 200); r[k] = (r[k] || 0) + 1; } } } return Array.from(r, (x) => x || 0); };
  /** her sound effects (build 93): the real sfx.js on a speaker that is heard in this room, `db` in her ears for a sound as loud as they usually are (after the echo canceller) */
  W.effects = (db) => {
    const A = path.join(__dirname, "../app/src/main/assets/"), P0 = () => ({ value: 1, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime(v) { this.value = v; }, setTargetAtTime(v) { this.value = v; }, cancelScheduledValues() {} }), BOOK = {};
    class Fx { constructor() { this.state = "running"; this.baseLatency = .02; this.destination = {}; } get currentTime() { return (W.now - n0At) / 1000; } resume() { this.state = "running"; return Promise.resolve(); } suspend() { this.state = "suspended"; return Promise.resolve(); }
      createGain() { return { gain: P0(), connect(to) { this.to = to; }, disconnect() {} }; } decodeAudioData(a, yes) { yes({ duration: BOOK[a.name] / 1000, length: BOOK[a.name] * 48, numberOfChannels: 1 }); }
      createBufferSource() { const src = { playbackRate: P0(), connect(g) { src.g = g; }, start(t, off) { const seg = { text: "", who: "fx", from: n0At + t * 1000, to: src.loop ? n0At + t * 1000 + 120000 : n0At + (t + src.buffer.duration - (off || 0)) * 1000, flat: src.loop, get db() { const k = src.g.gain.value * src.g.to.gain.value / .55; return k > .001 ? db + 20 * Math.log10(k) : -99; } }; src.seg = seg; segs.push(seg); if (!src.loop) src.q = later(() => src.onended && src.onended(), seg.to - W.now); }, stop(t) { if (!src.seg) return; src.seg.to = Math.min(src.seg.to, n0At + t * 1000); stopT(src.q); later(() => src.onended && src.onended(), src.seg.to - W.now); } }; return src; } }
    win.Face.muted = win.Face.sleeping = false; const net = win.fetch, ac = win.AudioContext; win.fetch = (u, q) => (/^sfx\//.test(String(u)) ? Promise.resolve({ ok: true, status: 200, arrayBuffer: async () => ({ name: String(u).slice(4) }) }) : net(u, q)); win.AudioContext = Fx;
    for (const f of ["sfx/book.js", "sfx.js", "sfx-cues.js"]) vm.runInContext(fs.readFileSync(A + f, "utf8"), win, { filename: f }); for (const l of Object.values(win.FaridaSfxBook)) for (const e of l) BOOK[e[0]] = e[1] + (e[2] ? 200 : 0); const X = win.FaridaSfx; X.random = () => .4; X.warm(); win.AudioContext = ac; return X;
  };
  return W;
}
module.exports = { world, SRC, CONFIG, flush };
