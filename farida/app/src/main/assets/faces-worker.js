// Farida 2, phase 2: her face models, off the page's thread (her eyes never stutter while she looks). onnxruntime-web
// (wasm, 1 thread) runs YuNet on a small copy of the camera frame (≤ 320 px wide) and, when the page asks, SFace on up
// to N clear faces cut from the full frame. Frames come in, numbers go out; nothing leaves the tablet from here.
// If a worker can't start in the WebView, faces.js loads this same file in the page (window.FacesModels; slower: the
// eyes may pause a moment while a face is read).
/* global ort, FacesCore */
(function () {
"use strict";
let det = null, rec = null;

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

async function handle(m, reply) {
  try {
    if (m.op === "init") { await init(m.base); reply({ op: "ready" }); return; }
    if (m.op === "check") { const r = await check(m); reply({ op: "result", id: m.id, faces: r.faces, ms: r.ms }); return; }
  } catch (err) { reply({ op: "error", id: m.id, error: String((err && err.message) || err).slice(0, 200) }); }
}
if (inWorker) self.onmessage = (e) => handle(e.data || {}, (r) => self.postMessage(r));
else self.FacesModels = { handle };
})();
