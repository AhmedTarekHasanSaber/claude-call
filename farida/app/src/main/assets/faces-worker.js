// Farida 2, phase 2: her face models, off the page's thread (her eyes never stutter while she looks). onnxruntime-web
// (wasm, 1 thread) runs YuNet on a small copy of the camera frame (≤ 320 px wide) and, when the page asks, SFace on up
// to N clear faces cut from the full frame. Frames come in, numbers go out; nothing leaves the tablet from here.
// If a worker can't start in the WebView, faces.js loads this same file in the page (window.FacesModels; slower: the
// eyes may pause a moment while a face is read).
/* global ort, FacesCore */
(function () {
"use strict";
let det = null, rec = null, palm = null, hand = null, handBase = "";

const inWorker = typeof importScripts === "function";
function script(src) { return new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => no(new Error(src)); document.head.appendChild(s); }); }

async function init(base) {
  if (inWorker) importScripts(base + "vendor/ort.wasm.min.js", base + "faces-core.js");
  else if (!self.ort) await script(base + "vendor/ort.wasm.min.js");
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.proxy = false;
  ort.env.logLevel = "error";
  ort.env.wasm.wasmPaths = base + "vendor/";
  const load = async (f) => { const r = await fetch(base + "vendor/" + f); if (!r.ok) throw new Error(f + " " + r.status); return new Uint8Array(await r.arrayBuffer()); };
  det = await ort.InferenceSession.create(await load("yunet.onnx"), { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
  rec = await ort.InferenceSession.create(await load("sface.onnx"), { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
}

async function check(m) {
  const t0 = performance.now();
  const small = new Uint8ClampedArray(m.small), full = new Uint8ClampedArray(m.full);
  const inp = FacesCore.detectInput(small, m.sw, m.sh);
  const o = await det.run({ input: new ort.Tensor("float32", inp.data, [1, 3, inp.ph, inp.pw]) });
  const out = {}; for (const k in o) out[k] = o[k].data;
  const k = m.fw / m.sw;
  const faces = FacesCore.decode(out, inp.pw, inp.ph, .75).map((f) => ({
    x: f.x * k, y: f.y * k, w: f.w * k, h: f.h * k, score: f.score, lm: f.lm.map((v) => v * k) }));
  const tDet = performance.now() - t0;
  const order = faces.slice().sort((a, b) => b.w - a.w);
  let n = 0;
  for (const f of order) {
    f.clear = FacesCore.clear(f, 40);
    if (n >= (m.embed || 0) || !f.clear) continue;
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
  const load = async (f) => { const r = await fetch(base + "vendor/" + f); if (!r.ok) throw new Error(f + " " + r.status); return new Uint8Array(await r.arrayBuffer()); };
  const o = { executionProviders: ["wasm"], graphOptimizationLevel: "all" };
  palm = await ort.InferenceSession.create(await load("hand-palm.onnx"), o);
  hand = await ort.InferenceSession.create(await load("hand-landmark.onnx"), o);
}
async function shushCheck(m) {
  await loadHands(m.base || handBase);
  const t0 = performance.now(), H = self.HandsCore, full = new Uint8ClampedArray(m.full);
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
  out.ms = Math.round(performance.now() - t0); out.msPalm = Math.round(tPalm);
  return out;
}

async function handle(m, reply) {
  try {
    if (m.op === "init") { handBase = m.base; await init(m.base); reply({ op: "ready" }); return; }
    if (m.op === "hands-init") { await loadHands(m.base || handBase); reply({ op: "result", id: m.id }); return; }
    if (m.op === "shush") { const r = await shushCheck(m); reply({ op: "result", id: m.id, shush: r }); return; }
    if (m.op === "check") { const r = await check(m); reply({ op: "result", id: m.id, faces: r.faces, ms: r.ms }); return; }
  } catch (err) { reply({ op: "error", id: m.id, error: String((err && err.message) || err).slice(0, 200) }); }
}
if (inWorker) self.onmessage = (e) => handle(e.data || {}, (r) => self.postMessage(r));
else self.FacesModels = { handle };
})();
