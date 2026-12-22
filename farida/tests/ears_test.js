"use strict";
// node ears_test.js: ears.js (build 23) in a bare context, no browser: the 15 s ring, the resampler at 48 and 44.1 kHz
// in chunks of any size (it read x[-1] = NaN between chunks), samples / floors that aren't numbers, the level before the
// clean-up chain (rawDb, rawFloor, near), the burst that starts on it, the worklet's own code, and start()'s wiring with
// fake Web Audio (worklet, script processor, and a raw tap that can't be made). Prints "no errors" and exits 0.
const fs = require("fs"), path = require("path"), vm = require("vm");
const FILE = process.env.EARS_JS || path.join(__dirname, "..", "app", "src", "main", "assets", "ears.js");
const SRC = fs.readFileSync(FILE, "utf8");

let fails = 0, passes = 0;
function ok(cond, what) { if (cond) passes++; else { fails++; console.log("FAIL: " + what); } }
const near = (a, b, d) => Math.abs(a - b) <= d;

/** a fresh page with ears.js: timers are held (never run by themselves), location's query is `search` */
function load(opts) {
  opts = opts || {};
  const win = Object.assign({}, opts.win || {});
  win.window = win;
  win.console = { log() {}, warn() {}, error() {} };
  win.timers = []; win.intervals = [];
  win.setTimeout = (f, ms) => { win.timers.push({ f, ms }); return win.timers.length; };
  win.setInterval = (f, ms) => { win.intervals.push({ f, ms }); return win.intervals.length; };
  win.clearTimeout = win.clearInterval = () => {};
  win.location = { search: opts.search == null ? "?noears" : opts.search };
  win.navigator = win.navigator || {};
  win.diag = [];
  win.FaridaDiag = { add: (k, e) => win.diag.push(k + ": " + e) };
  win.URL = { createObjectURL: () => "blob:ears" };
  win.Blob = function (parts) { this.text = parts.join(""); };
  win.Math = Math; win.Float32Array = Float32Array; win.Int16Array = Int16Array; win.Date = Date; win.isFinite = isFinite;
  vm.createContext(win);
  vm.runInContext(SRC, win, { filename: "ears.js" });
  return win;
}
const tone = (hz, amp, n, rate, ph) => { const x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = amp * Math.sin(2 * Math.PI * hz * (i + (ph || 0)) / rate); return x; };
const db = (a) => 20 * Math.log10(a);
function rmsDb(i16) { let s = 0; for (let i = 0; i < i16.length; i++) { const v = i16[i] / 32768; s += v * v; } return 10 * Math.log10(s / i16.length); }
function pushChunks(E, x, rate, sizes) {
  let o = 0, k = 0;
  while (o < x.length) { const n = Math.min(sizes[k++ % sizes.length], x.length - o); E.push(x.subarray(o, o + n), rate); o += n; }
}

// ---- 1. the ring: 750 frames (15 s)
{
  const w = load(), E = w.Ears;
  ok(E.RING === 750, "Ears.RING is 750");
  E.push(new Float32Array(320 * 800), 16000);
  ok(E.n === 800, "800 frames heard: " + E.n);
  ok(E.oldest() === 800 - 750 + 1, "oldest() = n - RING + 1: " + E.oldest());
  ok(E.frames(0, E.n).length === 749 * 320, "frames() clamped to the ring");
  ok(E.frames(E.n - 10, E.n).length === 3200, "frames() of the last 10");
}

// ---- 2. the resampler: chunked = one go, no NaN, the level kept, a 12 kHz hiss doesn't fold in
for (const rate of [48000, 44100]) {
  const x = tone(1000, .5, Math.round(rate * 2), rate);
  const one = load(); one.Ears.push(x, rate);
  const ref = one.Ears.frames(0, one.Ears.n);
  const expect = Math.floor((x.length - 1) / (rate / 16000) / 320);
  ok(Math.abs(one.Ears.n - expect) <= 1, rate + ": frames " + one.Ears.n + " ~ " + expect);
  ok(near(rmsDb(one.Ears.frames(20, one.Ears.n - 2)), db(.5 / Math.SQRT2), .3), rate + ": a 1 kHz tone keeps its level (" + rmsDb(one.Ears.frames(20, one.Ears.n - 2)).toFixed(2) + ")");
  for (const sizes of [[128], [2048], [1, 7, 333, 1001, 4093], [127, 2049, 5]]) {
    const w = load(), E = w.Ears;
    let finite = true, aligned = true;
    E.on("frame", (n) => { if (!isFinite(E._t().vad.floor) || !isFinite(E.db)) finite = false; if (!(n < E._t().rawNext)) aligned = false; });
    pushChunks(E, x, rate, sizes);
    const got = E.frames(0, E.n);
    let maxd = 0; for (let i = 0; i < Math.min(got.length, ref.length); i++) maxd = Math.max(maxd, Math.abs(got[i] - ref[i]));
    ok(E.n === one.Ears.n, rate + " chunks " + sizes + ": same frame count (" + E.n + " vs " + one.Ears.n + ")");
    ok(maxd <= 2, rate + " chunks " + sizes + ": same samples as in one go (max diff " + maxd + ")");
    ok(finite, rate + " chunks " + sizes + ": floor and level always numbers");
    ok(aligned, rate + " chunks " + sizes + ": the pre-chain level of each frame came with it");
    ok(E.bad === 0, rate + " chunks " + sizes + ": no bad samples");
  }
}
{
  const w = load(), E = w.Ears;
  E.push(tone(12000, .5, 96000, 48000), 48000);
  const hiss = rmsDb(E.frames(20, E.n - 2));
  ok(hiss < db(.5 / Math.SQRT2) - 15, "48k: a 12 kHz hiss is cut before 16 kHz (" + hiss.toFixed(1) + " dB)");
}

// ---- 3. what isn't a number
{
  const w = load(), E = w.Ears;
  E.push(tone(400, .002, 16000, 16000), 16000);   // a quiet room
  const x = tone(400, .3, 3200, 16000); x[5] = NaN; x[100] = Infinity; x[200] = -Infinity; x[3000] = NaN;
  E.push(x, 16000, x);
  ok(E.bad === 4, "4 bad samples counted: " + E.bad);
  ok(isFinite(E.floorDb) && isFinite(E._t().vad.floor), "VAD floor still a number: " + E.floorDb);
  ok(E.rawFloor === null || isFinite(E.rawFloor), "raw floor still a number: " + E.rawFloor);
  ok(w.diag.some((d) => /not numbers/.test(d)), "said once in her report");
  let started = 0; E.on("start", () => started++);
  E.push(tone(400, .002, 16000, 16000), 16000);
  E.push(tone(400, .3, 8000, 16000), 16000);
  ok(started === 1, "after bad samples a voice still opens a burst");
  ok(Array.from(E.frames(E.n - 1, E.n)).every((v) => v === v), "frames hold numbers");
}
{
  const w = load(), E = w.Ears;
  E.push(tone(400, .002, 16000, 16000), 16000);
  E.boost = NaN;
  let started = 0; E.on("start", () => started++);
  E.push(tone(400, .3, 8000, 16000), 16000);
  ok(isFinite(E.floorDb) && started === 1, "boost NaN: floor stays a number and a voice still starts");
  E.boost = 0;
  E._t().vad.floor = NaN; E._t().vad.rfloor = Infinity;
  E.push(new Float32Array(320), 16000);
  ok(isFinite(E._t().vad.floor) && near(E._t().vad.floor, -100, 60), "a floor that isn't a number starts again: " + E._t().vad.floor);
  ok(E.rawFloor !== null && isFinite(E.rawFloor), "a raw floor that isn't a number starts again: " + E.rawFloor);
  E._t().vad.rfloor = NaN;
  E.push(new Float32Array(320), 16000, null);   // no raw level for that frame: it can't set it, but it must not stay NaN
  ok(E.rawFloor === null, "a NaN raw floor with nothing to restart from is null, not NaN");
}

// ---- 4. rawDb / rawFloor / near
{
  const w = load(), E = w.Ears;
  ok(E.rawDb(0, 10) === null && E.near(0, 10) === false && E.rawFloor === null, "nothing heard: rawDb null, near false, rawFloor null");
  E.push(tone(400, .01, 3200, 16000), 16000, null);   // 10 frames, level not known
  ok(E.rawDb(0, E.n) === null && E.near(0, E.n) === false, "raw not known: rawDb null, near false");
  E.push(tone(400, .01, 3200, 16000), 16000);         // known: the samples themselves
  ok(near(E.rawDb(10, 20), db(.01 / Math.SQRT2), .2), "rawDb of a known span: " + E.rawDb(10, 20));
  ok(near(E.rawDb(0, 20), db(.01 / Math.SQRT2), .2), "rawDb skips frames not known");
  const x = tone(400, .3, 3200, 16000);
  const raw = x.map((v) => v * .1);
  E.push(x, 16000, raw);
  ok(near(E.rawDb(20, 30), db(.03 / Math.SQRT2), .2), "rawDb is the level before the chain, not after: " + E.rawDb(20, 30));
  ok(near(E.db, db(.3 / Math.SQRT2), .5), "Ears.db is after the chain: " + E.db);
  ok(E.rawDb(25, 25) === null && E.rawDb(E.n, E.n + 5) === null, "an empty span = null");
  const w2 = load(), E2 = w2.Ears;
  E2.push(tone(400, .001, 16000 * 4, 16000), 16000);   // a quiet room (-63 dBFS)
  ok(near(E2.rawFloor, db(.001 / Math.SQRT2), 1.5), "rawFloor follows the room: " + E2.rawFloor);
  const a = E2.n;
  E2.push(tone(400, .03, 3200, 16000), 16000);         // 30 dB over
  ok(E2.near(a, E2.n) === true, "a voice 30 dB over the room is near");
  const b = E2.n;
  E2.push(tone(400, .004, 3200, 16000), 16000);        // 12 dB over
  ok(E2.near(b, E2.n) === false, "12 dB over the room isn't near");
  ok(isFinite(E2.floorDb) && typeof E2.floorDb === "number", "Ears.floorDb is the VAD's floor");
  ok(E2.rawDb(-5000, 1e9) !== null, "rawDb clamps its span");
  const st = E2.stats();
  ok(st.raw === "push" && typeof st.vf === "number" && typeof st.rf === "number", "stats(): " + JSON.stringify(st));
}

// ---- 5. a burst starts on the level before the chain (the office: his voice 16 dB over the room before the chain,
//         7.5 dB after it)
function office(rawVoiceDb, boost) {
  const w = load(), E = w.Ears, R = 16000;
  const roomPost = Math.pow(10, -30 / 20) * Math.SQRT2, roomRaw = Math.pow(10, -50 / 20) * Math.SQRT2;
  const n0 = 16000;
  E._t().vad.floor = -30; E._t().vad.rfloor = -50;   // a room heard for a long time
  E.push(tone(200, roomPost, n0, R), R, tone(200, roomRaw, n0, R));
  E.boost = boost || 0;
  const evs = []; E.on("start", (e) => evs.push(e)); E.on("end", (e) => evs.push(e));
  const v = 8000;
  E.push(tone(400, Math.pow(10, -22.5 / 20) * Math.SQRT2, v, R), R, tone(400, Math.pow(10, rawVoiceDb / 20) * Math.SQRT2, v, R));
  E.push(tone(200, roomPost, n0, R), R, tone(200, roomRaw, n0, R));
  return { E, evs };
}
{
  const { E, evs } = office(-34);
  const s = evs.filter((e) => e.by), e = evs.filter((e) => "burst" in e);
  ok(s.length === 1 && s[0].by === "raw", "the office: 16 dB over before the chain opens a burst (" + JSON.stringify(s) + ")");
  ok(e.length === 1 && e[0].burst === true && near(e[0].ms, 500, 60), "it ends as before, 400 ms after, ~500 ms long (" + JSON.stringify(e) + ")");
  ok(s.length && s[0].from >= 50 - 20 && s[0].from <= 50, "its pre-roll starts 20 frames before the first hit: " + (s[0] && s[0].from));
  ok(E.stats().rawOnly === 1 && E.stats().post === 0, "counted as opened by the raw level only");
}
{
  const { evs } = office(-42);
  ok(!evs.some((e) => e.by), "8 dB over before the chain (and 7.5 after): no burst");
}
{
  const { evs } = office(-34, 18);
  ok(!evs.some((e) => e.by), "while she talks (boost 18) the raw rule needs more too");
}
{
  const w = load(), E = w.Ears;
  E.push(tone(400, .002, 16000, 16000), 16000, null);
  const evs = []; E.on("start", (e) => evs.push(e));
  E.push(tone(400, .3, 8000, 16000), 16000, null);
  ok(evs.length === 1 && evs[0].by === "post", "with no raw level the VAD alone still opens it: " + JSON.stringify(evs));
}
{
  const w = load(), E = w.Ears;
  E.push(tone(400, .002, 16000, 16000), 16000);
  const evs = []; E.on("start", (e) => evs.push(e));
  E.push(tone(400, .3, 8000, 16000), 16000);
  ok(evs.length === 1 && evs[0].by === "both", "a loud voice: both rules: " + JSON.stringify(evs));
}
{   // review: the pre-chain level stops coming mid-word (null): the burst still ends (it borrowed the last loud level
    // for every frame after, so he stayed «speaking» for good)
  const w = load(), E = w.Ears, R = 16000;
  let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - .5; };
  const room = (n) => { const x = new Float32Array(n); let y = 0; for (let i = 0; i < n; i++) { y = .8 * y + .2 * rnd(); x[i] = .008 * y; } return x; };
  E.push(room(R * 5), R);
  const evs = []; E.on("start", (e) => evs.push(e)); E.on("end", (e) => evs.push(e));
  E.push(room(R), R, tone(300, .3, R, R));
  ok(evs.length === 1 && evs[0].by === "raw", "a voice only the raw level hears opens a burst: " + JSON.stringify(evs));
  E.push(room(R * 3), R, null);
  ok(evs.length === 2 && "burst" in evs[1] && !E.speaking, "the level stops coming: the burst still ends (" + JSON.stringify(evs) + ")");
}
{   // a mic of digital zeros: its floor is -100, a faint hiss is no voice
  const w = load(), E = w.Ears;
  E.push(new Float32Array(16000), 16000);
  const evs = []; E.on("start", (e) => evs.push(e));
  E.push(tone(400, .0002, 8000, 16000), 16000);   // -77 dBFS
  ok(!evs.length, "a -77 dBFS hiss over digital zeros opens nothing");
}

// ---- 6. the worklet's own code: 2 inputs, raw levels per frame
{
  const w = load(), W = w.Ears._t().worklet;
  ok(/numberOfInputs|inputs\[1\]/.test(W), "the worklet reads a second input");
  for (const rate of [48000, 44100, 16000]) {
    const g = { sampleRate: rate, posted: [] };
    g.AudioWorkletProcessor = class { constructor() { this.port = { postMessage: (m) => g.posted.push(m) }; } };
    g.registerProcessor = (n, c) => { g.cls = c; };
    vm.createContext(g); vm.runInContext(W, g);
    const p = new g.cls();
    const N = rate * 2, post = tone(1000, .5, N, rate), raw = tone(1000, .05, N, rate);
    for (let o = 0; o < N; o += 128) p.process([[post.subarray(o, o + 128)], [raw.subarray(o, o + 128)]]);
    p.process([[], []]);
    let levels = 0;
    for (const m of g.posted) { ok(m && m.a && m.a.length === 2048, "the worklet posts {a: 2048 samples, r}"); levels += m.r.length; }
    ok(levels >= Math.floor(g.posted.length * 2048 / (rate / 50)) - 1, rate + ": one level per 20 ms (" + levels + ")");
    ok(g.posted.every((m) => m.r.every((v) => v === -1 || near(10 * Math.log10(v), db(.05 / Math.SQRT2), .3))), rate + ": levels are the second input's");
    const p2 = new g.cls(); g.posted.length = 0;
    for (let o = 0; o < 4096; o += 128) p2.process([[post.subarray(o, o + 128)]]);
    ok(g.posted.length === 2 && g.posted.every((m) => m.r.every((v) => v === -1)), rate + ": no second input = levels not known (-1)");
  }
}

// ---- 7. start(): the wiring, with fake Web Audio
function fakeAudio(o) {
  const made = { nodes: [], ctxs: [] };
  function Node(kind, opt) { this.kind = kind; this.opt = opt; this.ins = []; made.nodes.push(this); }
  Node.prototype.connect = function (to, a, b) { if (to) to.ins.push({ from: this, out: a || 0, input: b || 0 }); return to; };
  Node.prototype.disconnect = function () {};
  function AC(opt) {
    if (opt && opt.sampleRate && o.no16k) { this.sampleRate = opt.sampleRate; this.badRate = true; }
    else this.sampleRate = (opt && opt.sampleRate) || o.rate || 48000;
    this.state = "running"; this.destination = new Node("dest"); made.ctxs.push(this);
    if (o.worklet) this.audioWorklet = { addModule: async (u) => { made.module = u; } };
  }
  AC.prototype.createMediaStreamSource = function () { if (this.badRate) throw Object.assign(new Error("x"), { name: "NotSupportedError" }); return new Node("src"); };
  AC.prototype.createGain = function () { const n = new Node("gain"); n.gain = { value: 1 }; return n; };
  AC.prototype.createScriptProcessor = function (size, ins, outs) { const n = new Node("script", { size, ins, outs }); made.script = n; return n; };
  AC.prototype.createChannelMerger = function (k) { if (o.noMerger) throw Object.assign(new Error("x"), { name: "NotSupportedError" }); return new Node("merger", k); };
  AC.prototype.close = function () {};
  AC.prototype.resume = function () { return Promise.resolve(); };
  function AWN(ctx, name, opt) {
    if (opt && o.noTwoInputs) throw Object.assign(new Error("x"), { name: "IndexSizeError" });
    Node.call(this, "worklet", opt); this.port = {}; made.worklet = this;
  }
  AWN.prototype = Object.create(Node.prototype);
  const track = { addEventListener() {}, stop() {} };
  const win = {
    AudioContext: AC,
    navigator: { mediaDevices: { getUserMedia: async () => ({ getAudioTracks: () => [track], getTracks: () => [track] }) } },
    GeminiLive: o.chain === false ? undefined : { micChain: () => ({ input: new Node("chain-in"), output: new Node("chain-out") }) },
  };
  if (o.worklet) win.AudioWorkletNode = AWN;
  return { win, made };
}
function pumpScript(made, rate, sec, two) {
  const post = tone(1000, .5, rate * sec, rate), raw = tone(1000, .05, rate * sec, rate);
  for (let o = 0; o + 2048 <= post.length; o += 2048) {
    const chans = two ? [post.slice(o, o + 2048), raw.slice(o, o + 2048)] : [post.slice(o, o + 2048)];
    made.script.onaudioprocess({ inputBuffer: { numberOfChannels: chans.length, getChannelData: (c) => chans[c] } });
  }
}
(async () => {
  {   // a new WebView: the worklet, its second input on the mic before the chain
    const { win, made } = fakeAudio({ worklet: true, rate: 16000 });
    const w = load({ win, search: "?noears" }), E = w.Ears;
    await E.start();
    const node = made.worklet, src = made.nodes.find((n) => n.kind === "src"), co = made.nodes.find((n) => n.kind === "chain-out");
    ok(E.state === "on" && E.tap === "worklet" && E.rawTap === "worklet", "worklet: on, rawTap worklet (" + E.state + ", " + E.rawTap + ")");
    ok(node.opt && node.opt.numberOfInputs === 2, "worklet node has 2 inputs");
    ok(node.ins.some((c) => c.from === co && c.input === 0) && node.ins.some((c) => c.from === src && c.input === 1), "input 0 = after the chain, input 1 = the mic itself");
    ok(made.ctxs.length === 1, "one audio context, one capture");
    const post = tone(1000, .5, 2048, 16000);
    for (let k = 0; k < 20; k++) node.port.onmessage({ data: { a: post, r: new Array(6).fill(.001) } });
    ok(E.n === 128 && near(E.rawDb(0, E.n), -30, .1), "worklet messages: frames and their raw levels (" + E.n + ", " + E.rawDb(0, E.n) + ")");
    node.port.onmessage({ data: post });   // an old worklet's plain block still works
    ok(E.n === 134, "a plain Float32 block still feeds");
    ok(!E.why, "nothing to warn: " + E.why);
  }
  {   // the old WebView (build8_ui): no worklet, the 16 kHz context refuses the mic → script processor with a merger
    const { win, made } = fakeAudio({ worklet: false, no16k: true, rate: 48000 });
    const w = load({ win }), E = w.Ears;
    await E.start();
    ok(E.state === "on" && E.tap === "script" && E.rawTap === "script" && /^16k/.test(E.why), "old WebView: script + merger, why starts 16k (" + E.why + ")");
    ok(made.script.opt.ins === 2, "the script processor takes 2 channels");
    pumpScript(made, 48000, 2, true);
    ok(E.n >= 95 && near(E.rawDb(10, E.n), db(.05 / Math.SQRT2), .3), "script: frames + raw levels (" + E.n + ", " + E.rawDb(10, E.n) + ")");
    ok(E.near(10, E.n) === false && E.rawFloor !== null, "near/rawFloor work on the script path");
  }
  {   // a raw tap that can't be made (no merger): she still hears; rawDb null, near false, why says it
    const { win, made } = fakeAudio({ worklet: false, noMerger: true, no16k: true, rate: 44100 });
    const w = load({ win }), E = w.Ears;
    await E.start();
    ok(E.state === "on" && E.tap === "script" && E.rawTap === "" && /^16k/.test(E.why) && /raw/.test(E.why), "no raw tap: still on, why says it (" + E.why + ")");
    let started = 0; E.on("start", () => started++);
    pumpScript(made, 44100, 2, false);
    ok(E.n >= 95 && E.rawDb(0, E.n) === null && E.near(0, E.n) === false && E.rawFloor === null, "no raw tap: frames flow, rawDb null, near false");
    ok(started === 1, "no raw tap: the VAD still opens a burst");
  }
  {   // a worklet that refuses 2 inputs: one input, why says it
    const { win, made } = fakeAudio({ worklet: true, noTwoInputs: true, rate: 48000 });
    const w = load({ win }), E = w.Ears;
    await E.start();
    ok(E.tap === "worklet" && E.rawTap === "" && /raw/.test(E.why), "worklet without 2 inputs: rawTap '' (" + E.why + ")");
    made.worklet.port.onmessage({ data: tone(1000, .5, 48000, 48000) });
    ok(E.n >= 49 && E.rawDb(0, E.n) === null, "frames flow, rawDb null");
  }
  {   // no chain (GeminiLive missing): one signal, rawTap same
    const { win, made } = fakeAudio({ worklet: true, rate: 16000, chain: false });
    const w = load({ win }), E = w.Ears;
    await E.start();
    ok(E.rawTap === "same", "no chain: rawTap same");
    made.worklet.port.onmessage({ data: { a: tone(400, .1, 2048, 16000), r: [.005, .005, .005, .005, .005, .005] } });
    ok(E.rawDb(0, E.n) !== null, "no chain: levels still come");
  }
  {   // a pre-chain level that never comes is said once
    const { win, made } = fakeAudio({ worklet: true, rate: 16000 });
    const w = load({ win }), E = w.Ears;
    await E.start();
    for (let k = 0; k < 140; k++) made.worklet.port.onmessage({ data: { a: tone(400, .1, 2048, 16000), r: [] } });
    w.intervals.forEach((t) => { if (t.ms === 5000) t.f(); });
    ok(/raw: no level/.test(E.why || ""), "no level for 5 s: why says it (" + E.why + ")");
  }
  {   // review: levels come a few frames before their frames (a worklet block); the oldest frames' slots then hold the
      // newest levels, never read as theirs
    const { win, made } = fakeAudio({ worklet: true, rate: 16000 });
    const w = load({ win }), E = w.Ears;
    await E.start();
    const loud = Array(6).fill(.25), quiet = Array(6).fill(1e-6);
    for (let k = 0; k < 125; k++) made.worklet.port.onmessage({ data: { a: tone(400, .1, 1920, 16000), r: loud } });
    for (let k = 0; k < 10; k++) made.worklet.port.onmessage({ data: { a: tone(400, .1, 1920, 16000), r: quiet } });
    made.worklet.port.onmessage({ data: { a: new Float32Array(0), r: quiet } });   // 6 levels ahead of their frames
    ok(E._t().rawNext === E.n + 6, "6 levels ahead of the frames (" + E._t().rawNext + " / " + E.n + ")");
    const d = E.rawDb(E.oldest(), E.oldest() + 6);
    ok(d === null || d > -10, "the oldest frames never read the newer levels as theirs (" + d + ")");
  }
  {   // an old source's late messages are dropped after a restart
    const { win, made } = fakeAudio({ worklet: true, rate: 16000 });
    const w = load({ win }), E = w.Ears;
    await E.start();
    const old = made.worklet;
    E.push(new Float32Array(320), 16000);
    const n = E.n;
    old.port.onmessage({ data: { a: tone(400, .1, 2048, 16000), r: [] } });
    ok(E.n === n, "an old mic's late block is dropped");
  }
  {   // Dec 22: the level of every frame, for his turns (turn.js): both kinds, what isn't known = null, never a throw
    const w = load({}), E = w.Ears;
    const amp = (db) => Math.pow(10, db / 20) * Math.SQRT2;
    E.push(tone(400, amp(-40), 3200, 16000), 16000, tone(400, amp(-60), 3200, 16000));   // 10 frames of 20 ms
    E.push(tone(400, amp(-20), 3200, 16000), 16000, tone(400, amp(-30), 3200, 16000));
    const n = E.n, po = E.levels(n - 20, n), ra = E.levels(n - 20, n, "raw");
    ok(po.length === 20 && ra.length === 20, "one level per frame, both kinds (" + po.length + ", " + ra.length + ")");
    ok(Math.abs(po[4] + 40) < 1.5 && Math.abs(po[16] + 20) < 1.5, "after the chain: -40 then -20 dB (" + po[4] + ", " + po[16] + ")");
    ok(Math.abs(ra[4] + 60) < 1.5 && Math.abs(ra[16] + 30) < 1.5, "before the chain: -60 then -30 dB (" + ra[4] + ", " + ra[16] + ")");
    const far = E.levels(n - 2, n + 3); ok(far.length === 5 && far[2] === null && far[4] === null && far[0] !== null, "frames that are not here yet: null (" + JSON.stringify(far) + ")");
    ok(E.levels(-500, -498).every((x) => x === null), "out of the ring: null"); ok(E.levels(5, 5).length === 0, "an empty stretch: nothing");
    ok(E.levelKind() === "post", "too few levels before the chain (20 of 30 frames): his turn is judged after it");
    E.push(tone(400, amp(-30), 9600, 16000), 16000, tone(400, amp(-40), 9600, 16000)); ok(E.levelKind() === "raw", "0.6 s of them: before the chain");
    E.push(tone(400, amp(-30), 9600, 16000), 16000, null); ok(E.levelKind() === "post", "they stop coming: after the chain again");
    ok(E.levels(E.n - 5, E.n, "raw").every((x) => x === null) && E.levels(E.n - 5, E.n).every((x) => Math.abs(x + 30) < 1.5), "and the frames without one say so");
  }
  console.log(passes + " checks");
  if (fails) { console.log(fails + " failed"); process.exit(1); }
  console.log("no errors");
})().catch((e) => { console.log("FAIL: " + (e && e.stack || e)); process.exit(1); });
