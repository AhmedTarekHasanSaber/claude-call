// Farida 2, phase 2: her face memory in node: the pure parts (faces-core.js: YuNet decoding, the similarity alignment,
// matching, facts) and the real models (the APK's vendored onnxruntime-web, yunet.onnx, sface.onnx) on synthetic
// pictures, with the time one check takes. The real photos run in the page (faces_ui.js, Chromium decodes the JPEGs).
// Run: node farida/tests/faces_test.js   (also run by page_ui.js; prints «no errors»)
const fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const C = require(path.join(A, 'faces-core.js'));
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);

// ---- 1. the similarity transform: a known rotation + scale + shift is found back exactly
{
  const ang = .3, sc = 1.7, tx = 12, ty = -7, a = sc * Math.cos(ang), b = sc * Math.sin(ang);
  const src = [[10, 20], [50, 22], [30, 40], [15, 60], [48, 61]], dst = src.map(([x, y]) => [a * x - b * y + tx, b * x + a * y + ty]);
  const m = C.similarity(src, dst);
  check(near(m[0], a, 1e-9) && near(m[1], b, 1e-9) && near(m[2], tx, 1e-9) && near(m[3], ty, 1e-9), 'similarity: ' + m.join(','));
}
// ---- 2. align: landmarks already on the template = the same picture back (OpenCV's alignCrop, identity case)
{
  const w = 112, h = 112, rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { rgba[i * 4] = i % 251; rgba[i * 4 + 1] = (i * 7) % 253; rgba[i * 4 + 2] = (i * 13) % 241; rgba[i * 4 + 3] = 255; }
  const out = C.align(rgba, w, h, C.TEMPLATE.flat());
  let bad = 0; for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) if (Math.abs(out[i * 3 + c] - rgba[i * 4 + c]) > 1) bad++;
  check(bad === 0, 'align identity: ' + bad + ' pixels off');
  // the same face twice as big and shifted: the aligned crop is the same picture
  const W = 300, H = 300, big = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = Math.round(127 + 100 * Math.sin((x - 40) / 9) * Math.cos((y - 30) / 11)); const o = (y * W + x) * 4; big[o] = v; big[o + 1] = 255 - v; big[o + 2] = v >> 1; big[o + 3] = 255; }
  const lm2 = C.TEMPLATE.flat().map((v, i) => v * 2 + (i % 2 ? 30 : 40));
  const ref = new Uint8ClampedArray(112 * 112 * 4);
  for (let y = 0; y < 112; y++) for (let x = 0; x < 112; x++) { const v = Math.round(127 + 100 * Math.sin((2 * x) / 9) * Math.cos((2 * y) / 11)); const o = (y * 112 + x) * 4; ref[o] = v; ref[o + 1] = 255 - v; ref[o + 2] = v >> 1; ref[o + 3] = 255; }
  const o2 = C.align(big, W, H, lm2); let off = 0; for (let i = 0; i < 112 * 112; i++) off += Math.abs(o2[i * 3] - ref[i * 4]);
  check(off / (112 * 112) < 2, 'align scaled + shifted: mean error ' + (off / 12544).toFixed(2));
}
// ---- 3. YuNet decoding: one anchor made sure → one face where it says, NMS keeps one of two overlapping
{
  const pw = 64, ph = 64, out = {};
  for (const s of [8, 16, 32]) { const n = (pw / s) * (ph / s); out['cls_' + s] = new Float32Array(n); out['obj_' + s] = new Float32Array(n); out['bbox_' + s] = new Float32Array(n * 4); out['kps_' + s] = new Float32Array(n * 10); }
  const i = 2 * 4 + 1;   // stride 16: row 2, col 1
  out.cls_16[i] = .95; out.obj_16[i] = .9; out.bbox_16.set([.5, .5, Math.log(2), Math.log(2.5)], i * 4); out.kps_16.set([.2, .3, .8, .3, .5, .6, .3, .9, .7, .9], i * 10);
  out.cls_16[i + 1] = .9; out.obj_16[i + 1] = .9; out.bbox_16.set([-.4, .5, Math.log(2), Math.log(2.5)], (i + 1) * 4);   // overlaps it
  const f = C.decode(out, pw, ph, .5);
  check(f.length === 1 && near(f[0].x, (1.5 * 16) - 16, 1e-4) && near(f[0].w, 32, 1e-3) && near(f[0].h, 40, 1e-3) && near(f[0].lm[0], 1.2 * 16, 1e-4) && near(f[0].lm[9], 2.9 * 16, 1e-4) && near(f[0].score, Math.sqrt(.95 * .9), 1e-6), 'decode: ' + JSON.stringify(f));
  check(C.decode(out, pw, ph, .95).length === 0, 'decode: below the score, nothing');
}
// ---- 4. matching: the threshold 0.363, the best of each person's faces, a new face kept only when it adds something
{
  const rnd = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647) - .5; };
  const vec = (r) => C.unit(Array.from({ length: 128 }, r));
  const r1 = rnd(7), r2 = rnd(99), base = vec(r1), other = vec(r2);
  const mix = (a, b, k) => C.unit(a.map((x, i) => x * (1 - k) + b[i] * k));
  const people = [{ id: 'a', name: 'Test A', emb: [C.round4(base)] }, { id: 'b', name: 'Test B', emb: [C.round4(other)] }];
  check(C.match(mix(base, vec(rnd(3)), .3), people).person.id === 'a', 'a near face matches A');
  const far = C.match(vec(rnd(5)), people);
  check(far.person === null && far.score < C.SAME, 'a random face is nobody: ' + far.score.toFixed(3));
  check(near(C.cosine(C.round4(base), base), 1, 1e-5), 'four decimals keep the face');
  const p = { emb: [C.round4(base)] };
  check(!C.addEmb(p, mix(base, other, .02)) && p.emb.length === 1, 'a near copy is not kept');
  for (let k = 0; k < 7; k++) C.addEmb(p, vec(rnd(200 + k)));
  check(p.emb.length === 5 && near(C.cosine(p.emb[0], base), 1, 1e-4), 'at most 5, the first stays');
  check(C.clear({ score: .9, w: 60, lm: [20, 30, 40, 30, 30, 40, 22, 50, 38, 50] }) && !C.clear({ score: .9, w: 60, lm: [20, 30, 40, 30, 39, 40, 22, 50, 38, 50] }) && !C.clear({ score: .9, w: 30, lm: [20, 30, 40, 30, 30, 40, 22, 50, 38, 50] }), 'clear: frontal + big enough');
}
// ---- 5. facts: deduped (Arabic spelling too), ≤ 40 (oldest dropped), forget by words
{
  let n = [];
  n = C.addFact(n, 'بيحب الكشري').notes; n = C.addFact(n, 'بيحب  الكُشري').notes;
  check(n.length === 1, 'the same fact once: ' + JSON.stringify(n));
  n = C.addFact(n, 'بيحب الكشري من أبو طارق').notes;
  check(n.length === 1 && /أبو طارق/.test(n[0]), 'a fuller wording replaces it');
  for (let i = 0; i < 45; i++) n = C.addFact(n, 'حاجة رقم ' + i).notes;
  check(n.length === 40 && n[39] === 'حاجة رقم 44' && !n.includes('حاجة رقم 0'), 'at most 40, the oldest dropped');
  n = C.addFact(n, 'عنده ماتش كورة يوم الخميس').notes;
  const f = C.forgetFact(n, 'ماتش الكورة يوم الخميس');
  check(f.removed === 1 && !f.notes.some((x) => /ماتش/.test(x)), 'forget in other words');
  check(C.forgetFact(n, 'حاجة مش موجودة خالص').removed === 0, 'forget: nothing when nothing matches');
  check(C.sameName('أحمد', 'احمد') && !C.sameName('', ''), 'names: Arabic spellings');
}

// ---- 6. the real models (vendored), on synthetic pictures; the time of one check
(async () => {
  const ort = require(path.join(A, 'vendor', 'ort.wasm.min.js'));
  ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error'; ort.env.wasm.wasmPaths = path.join(A, 'vendor') + path.sep;
  const det = await ort.InferenceSession.create(fs.readFileSync(path.join(A, 'vendor', 'yunet.onnx')));
  const rec = await ort.InferenceSession.create(fs.readFileSync(path.join(A, 'vendor', 'sface.onnx')));
  // an empty grey room: no face
  const w = 320, h = 240, grey = new Uint8ClampedArray(w * h * 4).fill(120);
  const inp = C.detectInput(grey, w, h);
  check(inp.pw === 320 && inp.ph === 256, 'padded to 32: ' + inp.pw + 'x' + inp.ph);
  const tDet = [], tEmb = [];
  let faces = null, e1 = null, e2 = null;
  for (let k = 0; k < 6; k++) {
    let t = performance.now();
    const o = await det.run({ input: new ort.Tensor('float32', C.detectInput(grey, w, h).data, [1, 3, inp.ph, inp.pw]) });
    const out = {}; for (const n in o) out[n] = o[n].data;
    faces = C.decode(out, inp.pw, inp.ph, .75); tDet.push(performance.now() - t);
    const full = new Uint8ClampedArray(640 * 480 * 4);
    for (let i = 0; i < full.length; i++) full[i] = (i * 31 + (i >> 9)) % 255;
    t = performance.now();
    const al = C.align(full, 640, 480, C.TEMPLATE.flat().map((v) => v * 1.5 + 200));
    const r = await rec.run({ data: new ort.Tensor('float32', C.embedInput(al), [1, 3, 112, 112]) });
    const e = C.unit(r.fc1.data); tEmb.push(performance.now() - t);
    if (!e1) e1 = e; else e2 = e;
  }
  check(faces.length === 0, 'no face in an empty room: ' + faces.length);
  check(e1.length === 128 && near(Math.hypot(...e1), 1, 1e-5) && C.cosine(e1, e2) > .9999, 'SFace: 128 numbers, the same picture the same numbers');
  const med = (a) => a.slice(1).sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
  console.log(`timing (node, 1 wasm thread): detect 320x240 ${med(tDet).toFixed(1)} ms, align+embed ${med(tEmb).toFixed(1)} ms`);
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors');
})().catch((e) => { console.log('FAIL\n- ' + (e.stack || e)); process.exit(1); });
