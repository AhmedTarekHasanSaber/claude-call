// Farida 2, phase 2: her face models, off the page's thread (her eyes never stutter while she looks). onnxruntime-web
// (wasm, 1 thread; the SIMD 1.22 build, else the plain 1.18 one) runs YuNet on a small copy of the camera frame (≤ 320 px wide) and, when the page asks, SFace on up
// to N clear faces cut from the full frame. Frames come in, numbers go out; nothing leaves the tablet from here.
// If a worker can't start in the WebView, faces.js loads this same file in the page (window.FacesModels; slower: the
// eyes, her ears and her answers pause while a face is read). On the tablet (build 76) the worker asks Android's runtime over its own line.
/* global ort, FacesCore */
(function () {
"use strict";
let det = null, rec = null, palm = null, hand = null, handBase = "", which = "";

const inWorker = typeof importScripts === "function";
function script(src) { return new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.appendChild(s); }); }

// WebAssembly SIMD (wasm-feature-detect's test module). onnxruntime-web 1.22 ships only a SIMD build; an older
// Android WebView (Huawei's EMUI 10 one may be < Chrome 91) can't compile it. Then the 1.18 build without SIMD
// (vendor/ort-plain/) runs the same models, slower, on one thread.
function simd() {
  try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); }
  catch (e) { return false; }
}
async function loadOrt(base, plain) {
  const src = base + (plain ? "vendor/ort-plain/ort.wasm.min.js" : "vendor/ort.wasm.min.js");
  self.ort = undefined;
  if (inWorker) importScripts(src); else await script(src);
  ort.env.wasm.numThreads = 1;   // no SharedArrayBuffer in her WebView (no cross-origin isolation): never threads
  ort.env.wasm.proxy = false;
  ort.env.logLevel = "error";
  if (plain) { ort.env.wasm.simd = false; ort.env.wasm.wasmPaths = base + "vendor/ort-plain/"; }
  else ort.env.wasm.wasmPaths = base + "vendor/";
}
const opts = () => ({ executionProviders: ["wasm"], graphOptimizationLevel: "all" });
// build 14: Android's own ONNX Runtime through the page's bridge (FaridaNative.onnxLoad / onnxRun), in the page only:
// both onnxruntime-web builds crashed the MatePad's WebView renderer while loading (Dec 20). The same steps, the same
// models; float32 tensors go across as base64.
function b64f(a) { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
function f32b64(b) { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Float32Array(u.buffer); }
function nativeOrt() {
  const N = self.FaridaNative;
  function Tensor(type, data, dims) { this.type = type; this.data = data instanceof Float32Array ? data : new Float32Array(data); this.dims = dims; }
  return { native: true, Tensor, env: { wasm: {} },
    InferenceSession: { create: async (name) => {
      const r = await N.onnxLoad(String(name));   // a string from the bridge (a test may give a promise)
      if (!r || r.indexOf("err") === 0) throw new Error("native " + name + ": " + r);
      return { run: async (feeds) => {
        const f = {}; for (const k in feeds) f[k] = { dims: feeds[k].dims, b64: b64f(feeds[k].data) };
        const o = JSON.parse(await N.onnxRun(String(name), JSON.stringify(f)));
        if (o.err) throw new Error("native run " + name + ": " + o.err);
        const out = {}; for (const k in o) out[k] = { data: f32b64(o[k].b64), dims: o[k].dims };
        return out;
      } };
    } } };
}
// build 76 (Dec 23): THE MODELS' OWN LINE: the same Android runtime, asked from THIS worker over a message port Java gave the page (Onnx.java
// line). Asked by the page itself (nativeOrt), every look held the whole page still till its answer came: her ears, her answers and her voice
// waited behind each face and hand, twice a second. Pictures go as bytes (what they are), the rest as float32.
const PACK = { "yunet.onnx": "u8", "sface.onnx": "u8", "hand-palm.onnx": "u8n", "hand-landmark.onnx": "u8n", "room-w8.onnx": "u8" };
function b64u(u) { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
function lineOrt(port) {
  const wait = {}; let seq = 0;
  port.onmessage = (e) => {
    const l = String(e.data).split("\n"), w = wait[l[0]]; if (!w) return;
    delete wait[l[0]]; clearTimeout(w.t); if (l[1] === "ok") w.ok(l.slice(2)); else w.no(new Error("line " + w.name + ": " + l.slice(2).join(" ").slice(0, 120)));
  };
  const ask = (op, name, rest, ms) => new Promise((ok, no) => {
    const id = String(++seq); wait[id] = { ok, no, name, t: setTimeout(() => { delete wait[id]; no(new Error("line " + name + ": no answer")); }, ms) };
    port.postMessage(id + "\n" + op + "\n" + name + (rest ? "\n" + rest : ""));
  });
  function Tensor(type, data, dims) { this.type = type; this.data = data instanceof Float32Array ? data : new Float32Array(data); this.dims = dims; }
  return { native: true, line: true, Tensor, env: { wasm: {} }, drop: (name) => ask("free", name, "", 20000),   // (loaded by a worker that is gone: its name is enough)
    InferenceSession: { create: async (name) => {
      name = String(name); await ask("load", name, "", 60000);
      return { release: () => ask("free", name, "", 20000), run: async (feeds) => {
        const k = Object.keys(feeds)[0], t = feeds[k], how = PACK[name] || "f32", d = t.data; let b;
        if (how === "f32") b = b64f(d);
        else { const u = new Uint8ClampedArray(d.length), m = how === "u8n" ? 255 : 1; for (let i = 0; i < u.length; i++) u[i] = d[i] * m; b = b64u(u); }
        const out = {};
        for (const l of await ask("run", name, k + "\n" + t.dims.join(",") + "\n" + how + "\n" + b, 10000)) { const p = l.split(";"); out[p[0]] = { dims: p[1].split(",").map(Number), data: f32b64(p[2]) }; }
        return out;
      } };
    } } };
}
const isNative = () => !!(self.ort && self.ort.native);
const model = async (base, f) => { if (isNative()) return f; const r = await fetch(base + "vendor/" + f); if (!r.ok) throw new Error(f + " " + r.status); return new Uint8Array(await r.arrayBuffer()); };

async function init(base, force, port) {
  if (inWorker) importScripts(base + "faces-core.js");
  if (force === "line") {
    self.ort = lineOrt(port);
    det = await ort.InferenceSession.create("yunet.onnx"); rec = await ort.InferenceSession.create("sface.onnx");
    which = "line"; return which;
  }
  if (force === "native" && !inWorker && self.FaridaNative && self.FaridaNative.onnxRun) {
    self.ort = nativeOrt();
    det = await ort.InferenceSession.create(await model(base, "yunet.onnx"), opts());
    rec = await ort.InferenceSession.create(await model(base, "sface.onnx"), opts());
    which = "native"; return which;
  }
  const plainFirst = force === "plain" || !simd();
  let err = null;
  for (const plain of plainFirst ? [true] : [false, true]) {
    try {
      await loadOrt(base, plain);
      det = await ort.InferenceSession.create(await model(base, "yunet.onnx"), opts());
      rec = await ort.InferenceSession.create(await model(base, "sface.onnx"), opts());
      which = plain ? "plain" : "simd";
      return which;
    } catch (e) { err = e; det = rec = null; }
  }
  throw err || new Error("no models");
}
/** the frame's bytes: read by the page (as before), or here from the picture it handed over (m.bm: the page then only takes the picture) */
const CV = {};
function pixels(bm, w, h) {
  const k = w + "x" + h; let c = CV[k]; if (!c) { const cv = new OffscreenCanvas(w, h); c = CV[k] = cv.getContext("2d", { willReadFrequently: true }); }
  c.drawImage(bm, 0, 0, w, h); return c.getImageData(0, 0, w, h).data;
}
const canPics = () => { try { return inWorker && typeof OffscreenCanvas === "function" && !!new OffscreenCanvas(2, 2).getContext("2d"); } catch (e) { return false; } };
/** is the picture handed over the same as the bytes the page read a moment before? (some WebViews may give a black one): the mean difference */
function same(m) {
  const a = new Uint8ClampedArray(m.full), t0 = performance.now(), b = pixels(m.bm, m.fw, m.fh), ms = performance.now() - t0; try { m.bm.close(); } catch (e) {}
  let d = 0, n = 0, la = 0, lb = 0; for (let i = 0; i < a.length; i += 4 * 37) { d += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); la += a[i + 1]; lb += b[i + 1]; n++; }
  return { diff: Math.round(d / n / 3 * 10) / 10, a: Math.round(la / n), b: Math.round(lb / n), ms: Math.round(ms) };
}
async function check(m) {
  const t0 = performance.now();
  const small = m.bm ? pixels(m.bm, m.sw, m.sh) : new Uint8ClampedArray(m.small), full = m.bm ? pixels(m.bm, m.fw, m.fh) : new Uint8ClampedArray(m.full);
  if (m.bm) try { m.bm.close(); } catch (e) {}
  const inp = FacesCore.detectInput(small, m.sw, m.sh);
  const o = await det.run({ input: new ort.Tensor("float32", inp.data, [1, 3, inp.ph, inp.pw]) });
  const out = {}; for (const k in o) out[k] = o[k].data;
  const k = m.fw / m.sw;
  const faces = FacesCore.decode(out, inp.pw, inp.ph, .75).map((f) => ({
    x: f.x * k, y: f.y * k, w: f.w * k, h: f.h * k, score: f.score, lm: f.lm.map((v) => v * k) }));
  const tDet = performance.now() - t0;
  for (const f of faces) f.clear = FacesCore.clear(f, 40);
  const order = faces.slice().sort((a, b) => b.clear - a.clear || b.w - a.w);   // the clear ones first
  let n = 0;
  for (const f of order) {
    if (n >= (m.embed || 0) || !(f.clear || (m.far && FacesCore.far(f)))) continue;   // (far: a small one too, page 53)
    const al = FacesCore.align(full, m.fw, m.fh, f.lm);
    const r = await rec.run({ data: new ort.Tensor("float32", FacesCore.embedInput(al), [1, 3, 112, 112]) });
    f.emb = FacesCore.unit(r.fc1.data); n++;
  }
  return { faces, ms: { det: Math.round(tDet), all: Math.round(performance.now() - t0), embeds: n } };
}

/** the «shh» gesture (hands-core.js): the two hand models load the first time it is asked (not at start-up: faces come
 *  first), then one frame → whether a finger is held over the lips of one of the faces given. Frames in, a few numbers out. */
async function loadHands(base) {
  if (palm && hand) return;
  if (inWorker) importScripts(base + "hands-core.js"); else if (!self.HandsCore) await script(base + "hands-core.js");
  palm = await ort.InferenceSession.create(await model(base, "hand-palm.onnx"), opts());
  hand = await ort.InferenceSession.create(await model(base, "hand-landmark.onnx"), opts());
}
async function shushCheck(m) {
  await loadHands(m.base || handBase);
  const t0 = performance.now(), H = self.HandsCore, full = m.bm ? pixels(m.bm, m.fw, m.fh) : new Uint8ClampedArray(m.full);
  if (m.bm) try { m.bm.close(); } catch (e) {}
  const pi = H.palmInput(full, m.fw, m.fh);
  const po = await palm.run({ input_1: new ort.Tensor("float32", pi.data, [1, H.PALM, H.PALM, 3]) });
  const palms = H.palmDecode(po.Identity.data, po.Identity_1.data, m.fw, m.fh, pi, .55);
  const tPalm = performance.now() - t0;
  // only a palm that is near a face's mouth is worth reading (a hand across the room, in the lap, on the keyboard: no)
  const near = [];
  for (const p of palms) for (const f of m.faces) {
    if (!f.lm || f.lm.length < 10) continue;
    const F = H.faceFrame(f.lm), c = F.at([(p.x1 + p.x2) / 2, (p.y1 + p.y2) / 2]);
    if (F.w >= 8 && Math.abs(c[0]) <= 2.6 && c[1] >= -4 && c[1] <= F.noseUp + 2) { near.push({ p, f }); break; }
  }
  const out = { ok: false, why: palms.length ? (near.length ? "no pose" : "no hand near a face") : "no hand", near: near.length, hands: 0 };
  // build 13: where the open palms are (0..1 of the frame), for a wave «باي باي» (wave.js)
  out.palms = palms.slice(0, 2).map((p) => ({ x: (p.x1 + p.x2) / 2 / m.fw, y: (p.y1 + p.y2) / 2 / m.fh, s: (p.x2 - p.x1) / m.fw }));
  for (const { p, f } of near.slice(0, 2)) {
    const c = H.handCrop(full, m.fw, m.fh, p);
    const r = await hand.run({ input_1: new ort.Tensor("float32", c.data, [1, H.HAND, H.HAND, 3]) });
    const conf = r.Identity_1.data[0];
    if (conf < .7) continue;
    out.hands++;
    const s = H.shush(f, H.handDecode(r.Identity.data, c), conf);
    if (s.ok || !out.fw) { out.ok = s.ok; out.why = s.why; out.fw = s.fw; out.tipPx = s.tipPx; out.deg = s.deg; out.tip = s.tip; out.across = s.across; }
    if (s.ok) break;
  }
  // build 23.1: the «camera» gesture, in front of his eye: each palm (≤ 2) read, with or without a face (his hands hide it)
  if (!out.ok && palms.length) {
    const f = m.faces.find((x) => x.lm && x.lm.length >= 10) || null, hs = [];
    for (const p of palms.slice(0, 2)) {
      const c = H.handCrop(full, m.fw, m.fh, p);
      const r = await hand.run({ input_1: new ort.Tensor("float32", c.data, [1, H.HAND, H.HAND, 3]) });
      if (r.Identity_1.data[0] >= .6) hs.push(H.handDecode(r.Identity.data, c));
    }
    const cf = hs.length ? H.camera(f, hs) : { ok: false, why: "hands unsure", n: 0 };
    out.cam = { ok: cf.ok, why: cf.why, tipPx: cf.tipPx, fw: cf.fw };
    // night 1: a thumbs-up («تمام») from either hand
    const tu = hs.map((h) => H.thumbUp(h)), tg = tu.find((x) => x.ok) || tu[0];
    if (tg) out.thumb = { ok: tg.ok, why: tg.why, tipPx: tg.tipPx, fw: tg.fw };
    out.rps = hs.map((h) => H.rpsOf(h)).find(Boolean) || null;   // night 1: rock / paper / scissors (rps.js)
    const fu = hs.map((h) => H.fingersUp(h)).filter((x) => x != null);   // night 1: fingers held up, both hands (rps.js count)
    out.fingers = fu.length ? fu.reduce((a, b) => a + b, 0) : null; out.nh = fu.length;
  }
  out.ms = Math.round(performance.now() - t0); out.msPalm = Math.round(tPalm);
  return out;
}

/** build 24 (he said Dec 21 «local model عالتابلت … تتجاوب فجزء من الثانيه اول ماتسمع اسمها»): her own name spotter.
 *  openWakeWord's two small models (vendor/oww-mel.onnx, vendor/oww-emb.onnx, Apache-2.0) on the same runtime as her
 *  faces: 80 ms of sound (1280 samples at 16 kHz, int16 scale) in → 8 mel frames (+ the 480 samples before as context)
 *  → one 96-number embedding of the last 0.76 s. Nothing leaves the tablet; spot-core.js learns her name from them. */
const SP = { mel: null, emb: null, tail: new Float32Array(480), mels: [] };
async function spotFeed(m) {
  if (!SP.mel) {
    SP.mel = await ort.InferenceSession.create(await model(m.base || handBase, "oww-mel.onnx"), opts());
    SP.emb = await ort.InferenceSession.create(await model(m.base || handBase, "oww-emb.onnx"), opts());
  }
  if (m.reset) { SP.tail = new Float32Array(480); SP.mels = []; }
  const a = new Float32Array(m.a), out = [];
  for (let o = 0; o + 1280 <= a.length; o += 1280) {
    const x = new Float32Array(1760); x.set(SP.tail, 0); x.set(a.subarray(o, o + 1280), 480);
    SP.tail = a.slice(o + 800, o + 1280);
    const r = await SP.mel.run({ input: new ort.Tensor("float32", x, [1, 1760]) });
    const d = r.output.data;
    for (let i = 0; i + 32 <= d.length; i += 32) { const f = new Float32Array(32); for (let k = 0; k < 32; k++) f[k] = d[i + k] / 10 + 2; SP.mels.push(f); }
    if (SP.mels.length > 76) SP.mels.splice(0, SP.mels.length - 76);
    if (SP.mels.length < 76) { out.push(null); continue; }
    const w = new Float32Array(76 * 32); SP.mels.forEach((f, i) => w.set(f, i * 32));
    const e = await SP.emb.run({ input_1: new ort.Tensor("float32", w, [1, 76, 32, 1]) });
    out.push(Array.from(e.conv2d_19.data));
  }
  return out;
}

/** build 97 (Dec 24, he said «الكاميرا شغاله و بترصد الاطفال فين استخبوا»): what stands where in the room, while a game of hide and seek is on (seek.js): one frame → 48 x 64 cells, each with the thing
 *  that is there (ADE20K's number), how sure, and how much of a person. EfficientViT-Seg-B1 (Apache-2.0). Loaded when the game begins and let go after it: 90 MB of a tablet that has 480 to spare */
let roomNet = null, roomJob = null;
async function roomLook(m) {
  const t0 = performance.now(), w = 512, h = 384, n = w * h; if (!roomNet) { roomJob = roomJob || ort.InferenceSession.create(await model(m.base || handBase, "room-w8.onnx"), opts()); try { roomNet = await roomJob; } finally { roomJob = null; } }
  const load = Math.round(performance.now() - t0), p = m.bm ? pixels(m.bm, w, h) : new Uint8ClampedArray(m.full), x = new Float32Array(3 * n); if (m.bm) try { m.bm.close(); } catch (e) {}
  for (let i = 0, j = 0; i < n; i++, j += 4) { x[i] = p[j]; x[n + i] = p[j + 1]; x[2 * n + i] = p[j + 2]; }
  const t1 = performance.now(), r = await roomNet.run({ img: new ort.Tensor("float32", x, [1, 3, h, w]) });
  return { label: r.label.data, score: r.score.data, person: r.person.data, load, ms: Math.round(performance.now() - t1) };
}
async function roomFree() { if (roomJob) try { await roomJob; } catch (e) {} const s = roomNet; roomNet = null; if (s && s.release) await s.release(); else if (self.ort && self.ort.drop) await self.ort.drop("room-w8.onnx"); }

async function handle(m, reply) {
  try {
    if (m.op === "init") { handBase = m.base; const w = await init(m.base, m.ort, m.port); reply({ op: "ready", ort: w, simd: w === "native" || w === "line" ? false : simd(), pics: w === "line" && canPics() }); return; }
    if (m.op === "ping") { reply({ op: "result", id: m.id }); return; }   // build 92: «are you there?»
    if (m.op === "same") { reply({ op: "result", id: m.id, same: same(m) }); return; }
    if (m.op === "hands-init") { await loadHands(m.base || handBase); reply({ op: "result", id: m.id }); return; }
    if (m.op === "spot") { const e = await spotFeed(m); reply({ op: "result", id: m.id, emb: e }); return; }
    if (m.op === "shush") { const r = await shushCheck(m); reply({ op: "result", id: m.id, shush: r }); return; }
    if (m.op === "room") { const r = await roomLook(m); reply({ op: "result", id: m.id, room: r }); return; }
    if (m.op === "room-free") { await roomFree(); reply({ op: "result", id: m.id }); return; }
    if (m.op === "check") { const r = await check(m); reply({ op: "result", id: m.id, faces: r.faces, ms: r.ms }); return; }
  } catch (err) { reply({ op: "error", id: m.id, error: String((err && err.message) || err).slice(0, 200) }); }
}
if (inWorker) self.onmessage = (e) => handle(e.data || {}, (r) => self.postMessage(r));
else self.FacesModels = { handle };
})();
