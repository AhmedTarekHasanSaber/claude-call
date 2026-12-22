// «shh» (he asked Dec 19: a finger on his lips = she goes silent): the pure part in node (hands-core.js): BlazePalm's anchors
// and decoding, the letterbox, the upright hand crop and the way back to the frame's pixels, the pose judged on the face's own
// axes (synthetic hands: the finger on the lips, beside the mouth, leaning, an open hand, too small, a tilted head), the
// holding rule, and the two real models running on a synthetic picture (shapes, time). The real photos run in the page
// (shush_ui.js: Chromium decodes the JPEGs), where the whole chain is checked, hands/SOURCES.txt.
// Run: node farida/tests/hands_test.js   (also run by page_ui.js; prints «no errors»)
const fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const H = require(path.join(A, 'hands-core.js'));
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);

// ---- 0. build 23: the «camera» gesture: two «L» hands framing a picture at the face (synthetic landmarks)
{
  const face = { lm: [300, 200, 340, 200, 320, 225, 305, 250, 335, 250] };
  const L = (mx) => {   // mx = mirror around x = 320 (the other hand)
    const p = [[200, 300], [210, 290], [220, 280], [235, 280], [250, 280], [200, 260], [200, 240], [200, 225], [200, 210],
      [195, 265], [193, 250], [195, 262], [197, 275], [190, 268], [188, 254], [190, 266], [192, 278], [186, 272], [184, 260], [186, 270], [188, 282]];
    return p.map(([x, y]) => [mx ? 640 - x : x, y, 0]);
  };
  const open = L(0).map((q, i) => i >= 9 && i % 4 === 0 ? [q[0], q[1] - 120, 0] : q);   // the other fingers out
  const r = H.cameraFrame(face, L(0), L(1));
  check(H.frameL(L(0)).ok && r.ok && r.tipPx && near(r.tipPx[0], 320, 1), 'camera gesture: two L hands at the face: ' + JSON.stringify(r));
  check(!H.cameraFrame(face, L(0), null).ok, 'camera gesture: one hand is not it');
  check(!H.cameraFrame(face, L(0), open).ok, 'camera gesture: an open hand is not an L');
  check(!H.cameraFrame(face, L(0), L(0)).ok, 'camera gesture: both hands in one place: no');
  const low = L(1).map(([x, y]) => [x, y + 400, 0]);
  check(!H.cameraFrame(face, L(0), low).ok, 'camera gesture: a hand far below the face: no');
  // build 23.1: in front of his eye (he said «قدام عيني»): his hands hide his face
  const sh = (h, dx, dy) => h.map(([x, y]) => [x + dx, y + dy, 0]);
  check(H.camera(null, [L(0), L(1)]).ok, 'camera 23.1: two L hands, no face seen: ' + JSON.stringify(H.camera(null, [L(0), L(1)])));
  check(H.camera(face, [sh(L(0), 60, -60), sh(L(1), -60, -60)]).ok, 'camera 23.1: two L hands close, over the eyes');
  const atEye = sh(L(0), 100, -80);   // the L's corner at his left eye
  check(H.camera(face, [atEye]).ok, 'camera 23.1: one L hand at the eye: ' + JSON.stringify(H.camera(face, [atEye])));
  check(!H.camera(face, [L(0)].map((h) => sh(h, -150, 250))).ok, 'camera 23.1: one L hand far from the eye: no');
  // Dec 22: his own way (he sent a photo): ONE hand as a «C» in front of his eye. These 21 points are what the real
  // hand model read from that photo (480x640): index and thumb parallel (21°), a gap between, three fingers folded.
  const C1 = [[524,391],[440,413],[360,405],[299,395],[254,383],[364,283],[327,227],[293,221],[268,223],[389,269],[343,272],[364,328],[392,360],[420,266],[372,288],[402,337],[433,353],[454,272],[413,295],[429,333],[453,343]].map(([x, y]) => [x, y, 0]);
  const hisFace = { lm: [184, 171, 290, 173, 240, 230, 200, 290, 280, 290] };
  check(!H.frameL(C1).ok && H.frameC(C1).ok, 'his C hand: not an L, a C: ' + JSON.stringify(H.frameC(C1)));
  check(H.camera(hisFace, [C1]).ok && H.camera(hisFace, [C1]).why === 'ok C', 'his C hand at his eye = the camera: ' + JSON.stringify(H.camera(hisFace, [C1])));
  check(!H.camera(null, [C1]).ok, 'a C hand with no face seen: not yet');
  check(!H.camera(hisFace, [sh(C1, 0, 420)]).ok, 'a C hand far below his eye: no');
  const shut = C1.map((q, i) => i === 4 ? [C1[8][0] + 4, C1[8][1] + 6, 0] : q);   // thumb tip on the index tip: a pinch / «OK»
  check(!H.frameC(shut).ok, 'thumb touching the index (a pinch) is no C: ' + H.frameC(shut).why);
  const flat = C1.map((q, i) => i >= 9 && i % 4 === 0 ? [q[0] - 160, q[1] - 140, 0] : q);   // the other fingers out too
  check(!H.frameC(flat).ok, 'an open hand is no C: ' + H.frameC(flat).why);
  check(!H.frameC(L(0)).ok || H.frameL(L(0)).ok, 'an L stays an L');
  check(!H.camera(null, [L(0)]).ok, 'camera 23.1: one L hand and no face: no');
  check(!H.camera(face, [L(0), L(0)]).ok, 'camera 23.1: one hand read twice: no');
  check(!H.camera(face, [open, sh(open, 300, 0)]).ok, 'camera 23.1: two open hands (a wave): no');
  check(!H.camera(face, [L(0), sh(L(1), 3000, 0)]).ok, 'camera 23.1: hands far apart: no');
}
// ---- 1. the anchors: 2016, cell centres, 2 per cell on 24x24 then 6 per cell on 12x12 (checked against OpenCV Zoo's list)
{
  const a = H.anchors();
  check(a.length === 2016 * 2, 'anchors: ' + a.length);
  check(near(a[0], .0208333, 1e-6) && near(a[1], .0208333, 1e-6) && near(a[2], .0208333, 1e-6) && near(a[4], .0625, 1e-6) && near(a[5], .0208333, 1e-6), 'first anchors');
  check(near(a[1152 * 2], .0416667, 1e-6) && near(a[1152 * 2 + 1], .0416667, 1e-6) && near(a[(1152 + 6) * 2], .125, 1e-6), 'second grid starts at 1152');
  check(near(a[2015 * 2], 23.5 / 12, 1e-5) === false && near(a[2015 * 2], 11.5 / 12, 1e-6) && near(a[2015 * 2 + 1], 11.5 / 12, 1e-6), 'last anchor');
}
// ---- 2. the letterbox: 640x480 → 192x144 centred (24 rows of black above and below), the border in frame pixels
{
  const w = 640, h = 480, px = new Uint8ClampedArray(w * h * 4).fill(255);
  const r = H.palmInput(px, w, h);
  check(r.padX === 0 && r.padY === 80, `letterbox pad ${r.padX},${r.padY}`);
  const at = (x, y) => r.data[(y * 192 + x) * 3];
  check(at(96, 10) === 0 && at(96, 24) > .99 && at(96, 167) > .99 && at(96, 168) === 0, 'letterbox rows');
  const t = new Uint8ClampedArray(h * w * 4); for (let i = 0; i < w * h; i++) { t[i * 4] = 255; t[i * 4 + 3] = 255; }
  const q = H.palmInput(t, w, h); check(q.data[(100 * 192 + 100) * 3] > .99 && q.data[(100 * 192 + 100) * 3 + 1] === 0, 'RGB order kept');
}
// ---- 3. decoding: one anchor made sure (logit 8) with no delta = a box around its centre, in the frame's pixels
{
  const w = 640, h = 480, d = new Float32Array(2016 * 18), s = new Float32Array(2016).fill(-8), i = 600;
  d.set([0, 0, 38.4, 38.4], i * 18); s[i] = 8;
  for (let k = 0; k < 7; k++) d.set([0, k * 4], i * 18 + 4 + 2 * k);
  const A2 = H.anchors(), pad = { padX: 0, padY: 80 };
  const p = H.palmDecode(d, s, w, h, pad, .55);
  check(p.length === 1 && p[0].score > .99, 'decode: one palm');
  const cx = A2[2 * i] * 640, cy = A2[2 * i + 1] * 640 - 80;
  check(near(p[0].x1, cx - 64, 1e-3) && near(p[0].x2, cx + 64, 1e-3) && near(p[0].y1, cy - 64, 1e-3), 'decode: the box');   // 38.4/192 = .2 of 640 = 128 px
  check(near(p[0].lm[3][1], cy + 12 / 192 * 640 * 1, 1e-2) || near(p[0].lm[3][1], (A2[2 * i + 1] + 12 / 192) * 640 - 80, 1e-2), 'decode: landmark 3');
  d.set(d.slice(i * 18, i * 18 + 18), (i + 1) * 18);   // the next anchor (the same cell) with the same box: the same palm twice
  const two = new Float32Array(2016).fill(-8); two[i] = 8; two[i + 1] = 7.9;
  check(H.palmDecode(d, two, w, h, pad, .55).length === 1, 'decode: NMS keeps one of two overlapping');
}
// ---- 4. the crop turns the hand upright: a hand pointing RIGHT (wrist left, middle finger right) with a bright dot where
//         its fingers point: in the crop the dot is above the centre. And points come back to the frame's own pixels.
{
  const w = 400, h = 300, px = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) px[i * 4 + 3] = 255;
  const blob = (x, y, r) => { for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) { const o = (yy * w + xx) * 4; px[o] = px[o + 1] = px[o + 2] = 255; } };
  blob(245, 150, 6);                                                       // beyond the fingertips of a palm centred (200, 150)
  const palm = { x1: 150, y1: 100, x2: 250, y2: 200, lm: [[160, 150], [175, 130], [200, 150], [190, 170], [190, 135], [185, 165], [180, 150]] };
  const c = H.handCrop(px, w, h, palm);
  let up = 0, down = 0, left = 0, right = 0;
  for (let y = 0; y < 224; y++) for (let x = 0; x < 224; x++) { const v = c.data[(y * 224 + x) * 3]; if (v > .5) { if (y < 112) up += v; else down += v; if (x < 112) left += v; else right += v; } }
  check(up > 0 && down === 0 && Math.abs(left - right) < up * .6, `crop: the fingers' side is up (${up.toFixed(0)} / ${down.toFixed(0)}, ${left.toFixed(0)} / ${right.toFixed(0)})`);
  // a landmark at the crop's top middle (112, 0) is a point beyond the fingers: back in the frame it is to the right of the palm
  const lm63 = new Float32Array(63); lm63[0] = 112; lm63[1] = 0;
  const back = H.handDecode(lm63, c)[0];
  check(back[0] > 250 && Math.abs(back[1] - 150) < 40, `back to the frame: ${back.map(Math.round)}`);
  // an upright hand needs no turning: the crop centre is the palm's centre, shifted up by 0.4 of its height
  const up2 = H.handCrop(px, w, h, { x1: 150, y1: 100, x2: 250, y2: 200, lm: [[200, 190], [180, 170], [200, 140], [190, 170], [210, 170], [215, 175], [200, 160]] });
  check(near(up2.co, 1, 1e-9) && near(up2.si, 0, 1e-9), 'an upright hand is not turned');
}
// ---- 5. the pose, on the face's own axes. A face (YuNet's points: right eye, left eye, nose, mouth right, mouth left) and a hand
const face = (rot, k, ox, oy) => {   // the points of an upright face 70 px between the mouth's corners, turned by rot (rad), scaled k
  const pts = [[100, 100], [200, 100], [150, 150], [115, 195], [185, 195]];
  return { lm: pts.map(([x, y]) => P(x, y, rot, k, ox, oy)).flat() };
};
const P = (x, y, rot, k, ox, oy) => { const dx = (x - 150) * k, dy = (y - 150) * k; return [150 + (ox || 0) + dx * Math.cos(rot) - dy * Math.sin(rot), 150 + (oy || 0) + dx * Math.sin(rot) + dy * Math.cos(rot)]; };
/** a hand with the index finger up at x (across the mouth), tip at ty; the others folded. opts: lean (deg), open (fingers), k, rot */
function hand(x, ty, o) {
  o = o || {}; const lean = (o.lean || 0) * Math.PI / 180, L = 130, k = o.k || 1, rot = o.rot || 0;
  const base = [x, ty + L], dir = [Math.sin(lean), -Math.cos(lean)];
  const at = (t, side) => [base[0] + dir[0] * t + (side || 0) * -dir[1], base[1] + dir[1] * t + (side || 0) * dir[0]];
  const pts = new Array(21);
  pts[0] = at(-85, 12); pts[5] = at(0); pts[6] = at(L * .42); pts[7] = at(L * .72); pts[8] = at(L);
  pts[1] = at(-60, 40); pts[2] = at(-30, 52); pts[3] = at(5, 55); pts[4] = at(30, 50);
  for (const [m, pip, dip, tip, side] of [[9, 10, 11, 12, 22], [13, 14, 15, 16, 42], [17, 18, 19, 20, 60]]) {
    pts[m] = at(-3, side); pts[pip] = at(o.open ? 40 : 18, side + 3);
    pts[dip] = o.open ? at(70, side + 3) : at(0, side + 12); pts[tip] = o.open ? at(100, side + 3) : at(-25, side + 6);   // folded: the tip back near the palm
  }
  return pts.map((p) => P(p[0], p[1], rot, k, 0, 0).concat(0));
}
{
  const f = face(0, 1), ok = H.shush(f, hand(152, 150), .95);
  check(ok.ok, 'finger on the lips: ' + ok.why);
  check(!H.shush(f, hand(152, 150), .5).ok, 'an unsure hand is no hand');
  check(!H.shush(f, hand(262, 150), .95).ok, 'a finger beside the mouth');
  check(!H.shush(f, hand(152, 150, { lean: 60 }), .95).ok, 'a finger leaning 60°');
  check(!H.shush(f, hand(152, 150, { open: true }), .95).ok, 'an open hand');
  check(!H.shush(f, hand(152, 40), .95).ok, 'a finger up at the eyes / forehead');
  check(!H.shush(f, hand(152, 330), .95).ok, 'a finger down at the chest');
  check(!H.shush(f, hand(152, 150, { k: .25 }), .95).ok, 'a tiny hand (far away)');
  check(!H.shush(f, hand(152, 150, { k: 4 }), .95).ok, 'a huge hand (at the lens)');
  const down = hand(152, 150).map(([x, y, z]) => [x, 600 - y, z]);   // the same hand upside down
  check(!H.shush(f, down, .95).ok, 'a hand pointing down');
  // a tilted head and a tilted tablet: everything turned 25° (both ways) is the same pose
  for (const deg of [25, -25, 90]) {
    const rot = deg * Math.PI / 180;
    check(H.shush(face(rot, 1), hand(152, 150, { rot }), .95).ok, `the same pose turned ${deg}°: ` + H.shush(face(rot, 1), hand(152, 150, { rot }), .95).why);
  }
  // a bigger / nearer face with a bigger hand: the same
  check(H.shush(face(0, 1.8), hand(152, 150, { k: 1.8 }), .95).ok, 'the same pose, nearer');
}
// ---- 6. holding it: 4 of the last 6 looks over ≥ 0.8 s, the fingertip still
{
  const yes = (x) => ({ ok: true, tipPx: [x, 100], fw: 70 }), no = { ok: false, why: "x" };
  let h = H.Holder(), t = 0, got = false;
  for (let i = 0; i < 12; i++) { t += 250; if (h.push(t, yes(150))) { got = true; check(i >= 3, 'held too soon at look ' + i); break; } }
  check(got, 'held 3 s = counts');
  h = H.Holder(); got = false; for (let i = 0; i < 4; i++) { t += 100; got = got || h.push(t, yes(150)); }
  check(!got, '0.3 s is a flick, not a hold');
  h = H.Holder(); got = false; for (let i = 0; i < 12; i++) { t += 250; got = got || h.push(t, i % 3 ? no : yes(150)); }
  check(!got, 'a yes every third look is no hold');
  h = H.Holder(); got = false; for (let i = 0; i < 12; i++) { t += 250; got = got || h.push(t, yes(150 + i * 120)); }
  check(!got, 'a fingertip sweeping past is no hold');
  h = H.Holder(); got = false; for (let i = 0; i < 6; i++) { t += 250; got = got || h.push(t, yes(150)); }
  check(got, 'a steady one counts within 6 looks'); check(h.n === 0, 'resets after counting');
}
// ---- 7. the real models on a synthetic picture: their shapes, no hand found in grey noise, the time
(async () => {
  const ort = require(path.join(A, 'vendor', 'ort.wasm.min.js'));
  ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error'; ort.env.wasm.wasmPaths = path.join(A, 'vendor') + path.sep;
  const palm = await ort.InferenceSession.create(fs.readFileSync(path.join(A, 'vendor', 'hand-palm.onnx')));
  const hand2 = await ort.InferenceSession.create(fs.readFileSync(path.join(A, 'vendor', 'hand-landmark.onnx')));
  const w = 640, h = 480, px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { const v = 90 + ((i * 7919) % 41); px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255; }
  const tp = [], th = [];
  let palms = [];
  for (let n = 0; n < 4; n++) {
    let t0 = performance.now();
    const pi = H.palmInput(px, w, h);
    const o = await palm.run({ input_1: new ort.Tensor('float32', pi.data, [1, 192, 192, 3]) });
    tp.push(performance.now() - t0);
    check(o.Identity.dims.join() === '1,2016,18' && o.Identity_1.dims.join() === '1,2016,1', 'palm outputs ' + o.Identity.dims + ' / ' + o.Identity_1.dims);
    palms = H.palmDecode(o.Identity.data, o.Identity_1.data, w, h, pi, .55);
    t0 = performance.now();
    const c = H.handCrop(px, w, h, { x1: 200, y1: 150, x2: 300, y2: 250, lm: [[250, 250], [230, 230], [250, 200], [235, 215], [265, 215], [270, 230], [255, 225]] });
    const r = await hand2.run({ input_1: new ort.Tensor('float32', c.data, [1, 224, 224, 3]) });
    th.push(performance.now() - t0);
    check(r.Identity.dims.join() === '1,63' && r.Identity_1.dims.join() === '1,1' && r.Identity_1.data[0] < .5, 'hand outputs / conf on grey: ' + r.Identity_1.data[0]);
  }
  check(palms.length === 0, 'no palm in grey noise');
  const med = (a) => a.slice(1).sort((x, y) => x - y)[Math.floor((a.length - 2) / 2)];
  console.log(`timing (node, 1 wasm thread): palm ${med(tp).toFixed(0)} ms, hand landmarks ${med(th).toFixed(0)} ms`);
  if (fails.length) { console.log('FAILED:\n' + fails.map((f) => ' - ' + f).join('\n')); process.exit(1); }
  console.log('no errors');
})().catch((e) => { console.log('FAILED: ' + e.stack); process.exit(1); });
