// Farida: the «shh» gesture (he asked Dec 19: «لما اعمل الحركة دي ... صباع علي بقي ... تسكتي تماما»). The pure part of
// it, no DOM and no timers: used by the models' worker (faces-worker.js) and by the node tests.
// MediaPipe's two hand models, as OpenCV Zoo packs them (Apache-2.0, see vendor/LICENSES): BlazePalm finds a hand in a
// 192x192 copy of the frame (2016 anchors), the hand-landmark net reads 21 points from a 224x224 crop turned upright.
// The same steps as OpenCV Zoo's mp_palmdet.py / mp_handpose.py (the node test checks them on a real picture against
// those). Nothing here keeps a picture: frames come in, a few numbers go out.
// The pose: the index finger up, held over the lips (the other fingers folded), judged on the face's own axes
// (mouth width = 1, up = from the mouth to the eyes), so a tilted head or a leaning tablet doesn't matter.
(function (root) {
  "use strict";
  const PALM = 192, HAND = 224;

  // ---- BlazePalm's anchors: 24x24 cells with 2 each, then 12x12 cells with 6 each (= 2016), at the cell centres
  let ANCH = null;
  function anchors() {
    if (ANCH) return ANCH;
    const a = new Float32Array(2016 * 2); let i = 0;
    for (const [g, n] of [[24, 2], [12, 6]]) for (let r = 0; r < g; r++) for (let c = 0; c < g; c++) for (let k = 0; k < n; k++) { a[i++] = (c + .5) / g; a[i++] = (r + .5) / g; }
    return (ANCH = a);
  }

  /** the frame (RGBA w x h) kept in proportion inside a 192x192 black square (bilinear, like OpenCV's resize, which is what
   *  the model's reference feeds it): NHWC float 0..1, RGB. `padX/padY` = the border in frame pixels. */
  function palmInput(rgba, w, h) {
    const ratio = PALM / Math.max(w, h), rw = Math.trunc(w * ratio), rh = Math.trunc(h * ratio);
    const left = Math.floor((PALM - rw) / 2), top = Math.floor((PALM - rh) / 2);
    const out = new Float32Array(PALM * PALM * 3);
    const sx = w / rw, sy = h / rh;
    for (let y = 0; y < rh; y++) {
      const fy = Math.max(0, (y + .5) * sy - .5), y0 = Math.min(h - 1, Math.floor(fy)), y1 = Math.min(h - 1, y0 + 1), wy = fy - y0;
      for (let x = 0; x < rw; x++) {
        const fx = Math.max(0, (x + .5) * sx - .5), x0 = Math.min(w - 1, Math.floor(fx)), x1 = Math.min(w - 1, x0 + 1), wx = fx - x0;
        const d = ((y + top) * PALM + x + left) * 3;
        for (let c = 0; c < 3; c++) {
          const v = (rgba[(y0 * w + x0) * 4 + c] * (1 - wx) + rgba[(y0 * w + x1) * 4 + c] * wx) * (1 - wy) +
                    (rgba[(y1 * w + x0) * 4 + c] * (1 - wx) + rgba[(y1 * w + x1) * 4 + c] * wx) * wy;
          out[d + c] = v / 255;
        }
      }
    }
    return { data: out, padX: Math.trunc(left / ratio), padY: Math.trunc(top / ratio) };
  }

  const sigmoid = (v) => 1 / (1 + Math.exp(-v));
  function iou(a, b) {
    const x1 = Math.max(a.x1, b.x1), y1 = Math.max(a.y1, b.y1), x2 = Math.min(a.x2, b.x2), y2 = Math.min(a.y2, b.y2);
    const i = Math.max(0, x2 - x1) * Math.max(0, y2 - y1), u = (a.x2 - a.x1) * (a.y2 - a.y1) + (b.x2 - b.x1) * (b.y2 - b.y1) - i;
    return u > 0 ? i / u : 0;
  }

  /** BlazePalm's two outputs (boxes+landmarks [2016x18], scores [2016]) → palms in the frame's own pixels, best first:
   *  [{x1, y1, x2, y2, score, lm: [[x, y] x 7]}] (lm 0 = the wrist side, 2 = the middle finger's base) */
  function palmDecode(deltas, logits, w, h, pad, minScore, nms, topK) {
    minScore = minScore == null ? .55 : minScore; nms = nms == null ? .3 : nms; topK = topK || 3;
    const A = anchors(), scale = Math.max(w, h), list = [];
    for (let i = 0; i < 2016; i++) {
      const s = sigmoid(logits[i]); if (s < minScore) continue;
      const d = i * 18, cx = deltas[d] / PALM, cy = deltas[d + 1] / PALM, bw = deltas[d + 2] / PALM, bh = deltas[d + 3] / PALM;
      const ax = A[2 * i], ay = A[2 * i + 1], lm = [];
      for (let k = 0; k < 7; k++) lm.push([(deltas[d + 4 + 2 * k] / PALM + ax) * scale - pad.padX, (deltas[d + 5 + 2 * k] / PALM + ay) * scale - pad.padY]);
      list.push({ x1: (cx - bw / 2 + ax) * scale - pad.padX, y1: (cy - bh / 2 + ay) * scale - pad.padY,
        x2: (cx + bw / 2 + ax) * scale - pad.padX, y2: (cy + bh / 2 + ay) * scale - pad.padY, score: s, lm });
    }
    list.sort((a, b) => b.score - a.score);
    const keep = [];
    for (const p of list) { if (keep.length >= topK) break; if (keep.every((k) => iou(k, p) <= nms)) keep.push(p); }
    return keep;
  }

  /** the hand turned upright and cut out for the landmark net: 224x224 RGB floats 0..1 (bilinear, black outside the
   *  frame, 2x2 samples per pixel when the cut is much bigger than 224) and what's needed to map the points back */
  function handCrop(rgba, w, h, palm) {
    const cx = (palm.x1 + palm.x2) / 2, cy = (palm.y1 + palm.y2) / 2;
    const p0 = palm.lm[0], p2 = palm.lm[2];
    let rad = Math.PI / 2 - Math.atan2(-(p2[1] - p0[1]), p2[0] - p0[0]);
    rad -= 2 * Math.PI * Math.floor((rad + Math.PI) / (2 * Math.PI));
    const co = Math.cos(rad), si = Math.sin(rad);
    // the 7 palm points turned about the palm box's centre (OpenCV getRotationMatrix2D: counter-clockwise on screen)
    let mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9;
    for (const [x, y] of palm.lm) {
      const dx = x - cx, dy = y - cy, rx = co * dx + si * dy + cx, ry = -si * dx + co * dy + cy;
      mnx = Math.min(mnx, rx); mny = Math.min(mny, ry); mxx = Math.max(mxx, rx); mxy = Math.max(mxy, ry);
    }
    const bw = mxx - mnx, bh = mxy - mny;
    const bcx = (mnx + mxx) / 2, bcy = (mny + mxy) / 2 + (-.4) * bh;   // shifted up the hand by 0.4 of its height
    const L = Math.max(3 * bw, 3 * bh, 8);                              // enlarged 3x, then squared
    const out = new Float32Array(HAND * HAND * 3);
    const ss = L / HAND > 1.3 ? 2 : 1, k = L / HAND / ss;
    for (let v = 0; v < HAND; v++) for (let u = 0; u < HAND; u++) {
      let r = 0, g = 0, b = 0;
      for (let sv = 0; sv < ss; sv++) for (let su = 0; su < ss; su++) {
        const rx = bcx + ((u * ss + su + .5) * k - L / 2), ry = bcy + ((v * ss + sv + .5) * k - L / 2);
        const dx = rx - cx, dy = ry - cy, X = co * dx - si * dy + cx, Y = si * dx + co * dy + cy;   // back to the frame
        const x0 = Math.floor(X - .5), y0 = Math.floor(Y - .5), fx = X - .5 - x0, fy = Y - .5 - y0;
        for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
          const xx = x0 + i, yy = y0 + j; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const wt = (i ? fx : 1 - fx) * (j ? fy : 1 - fy), o = (yy * w + xx) * 4;
          r += rgba[o] * wt; g += rgba[o + 1] * wt; b += rgba[o + 2] * wt;
        }
      }
      const d = (v * HAND + u) * 3, n = 255 * ss * ss;
      out[d] = r / n; out[d + 1] = g / n; out[d + 2] = b / n;
    }
    return { data: out, cx, cy, co, si, bcx, bcy, L };
  }

  /** the landmark net's 63 numbers → 21 points [x, y, z] in the frame's pixels */
  function handDecode(lm63, crop) {
    const pts = [], k = crop.L / HAND;
    for (let i = 0; i < 21; i++) {
      const rx = crop.bcx + (lm63[3 * i] - HAND / 2) * k, ry = crop.bcy + (lm63[3 * i + 1] - HAND / 2) * k;
      const dx = rx - crop.cx, dy = ry - crop.cy;
      pts.push([crop.co * dx - crop.si * dy + crop.cx, crop.si * dx + crop.co * dy + crop.cy, lm63[3 * i + 2] * k]);
    }
    return pts;
  }

  // ---- the pose
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  /** a face (YuNet's 5 points [xy x 5]: right eye, left eye, nose, mouth right, mouth left) → its own axes */
  function faceFrame(lm) {
    const E = [(lm[0] + lm[2]) / 2, (lm[1] + lm[3]) / 2], mr = [lm[6], lm[7]], ml = [lm[8], lm[9]], M = [(mr[0] + ml[0]) / 2, (mr[1] + ml[1]) / 2];
    const w = dist(mr, ml), up = [E[0] - M[0], E[1] - M[1]], n = Math.hypot(up[0], up[1]) || 1;
    up[0] /= n; up[1] /= n;
    const f = { M, w, up, side: [up[1], -up[0]], eyes: E, nose: [lm[4], lm[5]] };
    f.at = (p) => [((p[0] - M[0]) * f.side[0] + (p[1] - M[1]) * f.side[1]) / w, ((p[0] - M[0]) * up[0] + (p[1] - M[1]) * up[1]) / w];   // [across, up], mouth widths
    f.noseUp = f.at(f.nose)[1];
    return f;
  }

  /** Is this hand a finger held over those lips? → {ok, why, ...numbers}. The index straight up (≤ 40° off the face's
   *  up), long (not a fist, not pointing at the camera), the other fingers folded, its tip between a little below the
   *  lips and a little above the nose, the finger crossing the lip line near the middle of the mouth, and the hand the
   *  size of a hand at that face. A hand scratching a chin, a cheek on a palm, a spoon, a phone at the ear: no. */
  function shush(face, hand, conf) {
    const r = { ok: false, why: "" };
    if (!face || !face.lm || !hand) { r.why = "no face / hand"; return r; }
    if (conf != null && conf < .7) { r.why = "unsure hand " + conf.toFixed(2); return r; }
    const F = faceFrame(face.lm); r.fw = F.w; r.tipPx = [hand[8][0], hand[8][1]];
    if (!(F.w >= 8)) { r.why = "face too small"; return r; }
    const W = hand[0], T = hand[8], P = hand[6], B = hand[5];
    const len = dist(B, T);
    if (len < .55 * F.w || len > 3.4 * F.w) { r.why = "finger size " + (len / F.w).toFixed(2); return r; }
    if (dist(W, T) < 1.45 * dist(W, B)) { r.why = "index not straight"; return r; }
    let curled = 0;
    for (const [tip, pip] of [[12, 10], [16, 14], [20, 18]]) if (dist(hand[tip], W) < 1.12 * dist(hand[pip], W)) curled++;
    r.curled = curled;
    if (curled < 2) { r.why = "other fingers open (" + curled + ")"; return r; }
    const dx = T[0] - B[0], dy = T[1] - B[1], dn = Math.hypot(dx, dy) || 1;
    const cos = (dx * F.up[0] + dy * F.up[1]) / dn, deg = Math.acos(Math.max(-1, Math.min(1, cos))) * 180 / Math.PI;
    r.deg = Math.round(deg);
    if (deg > 40) { r.why = "finger leans " + r.deg + "°"; return r; }
    const t = F.at(T), b = F.at(B), p = F.at(P);
    r.tip = [+t[0].toFixed(2), +t[1].toFixed(2)];
    if (t[1] < -.25 || t[1] > F.noseUp + .5) { r.why = "tip at " + t[1].toFixed(2); return r; }
    if (b[1] > .05 || p[1] > t[1] - .2) { r.why = "finger doesn't start below the lips"; return r; }
    // where the finger crosses the lip line (up = 0): across the mouth, near its middle
    const s = (0 - b[1]) / ((t[1] - b[1]) || 1e-6), across = b[0] + (t[0] - b[0]) * s;
    r.across = +across.toFixed(2);
    if (Math.abs(across) > .5) { r.why = "finger beside the mouth " + across.toFixed(2); return r; }
    r.ok = true; r.why = "ok";
    return r;
  }

  /** build 23 (Dec 20 «لو شافتني بعمل حركه الكاميرا بايدي … تاخدلي صوره بحركه الفلاش»): one hand as an «L»: the index
   *  straight, the thumb out at about a right angle to it, at least two of the other three folded → {ok, why} */
  function frameL(hand) {
    const r = { ok: false, why: "" };
    const W = hand[0], T = hand[8], B = hand[5], th = hand[4], tb = hand[2];
    const len = dist(B, T); if (!(len > 4)) { r.why = "tiny"; return r; }
    if (dist(W, T) < 1.45 * dist(W, B)) { r.why = "index bent"; return r; }
    if (dist(th, B) < .6 * len) { r.why = "thumb in"; return r; }
    let curled = 0;
    for (const [tip, pip] of [[12, 10], [16, 14], [20, 18]]) if (dist(hand[tip], W) < 1.12 * dist(hand[pip], W)) curled++;
    if (curled < 2) { r.why = "fingers open"; return r; }
    const a = [T[0] - B[0], T[1] - B[1]], b = [th[0] - tb[0], th[1] - tb[1]];
    const deg = Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / ((Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1])) || 1)))) * 180 / Math.PI;
    r.deg = Math.round(deg);
    if (deg < 50 || deg > 130) { r.why = "thumb angle " + r.deg; return r; }
    r.ok = true; r.why = "ok"; r.len = len; return r;
  }
  /** Dec 22 (he sent his photo: «مش بتفهم رمز اني نعمل كاميرا بايد واحده قدام عيني معناها صوريني»): ONE hand as a «C»
   *  in front of his eye: the index out (bent is fine) and the thumb out under it, both pointing the same way (≤ 55°
   *  apart), a gap between their tips (0.35-1.7 hands), at least two of the other three folded → {ok, why} */
  function frameC(hand) {
    const r = { ok: false, why: "" };
    if (!hand || hand.length < 21) { r.why = "no hand"; return r; }
    const W = hand[0], T = hand[8], B = hand[5], th = hand[4], tb = hand[2], size = dist(W, hand[9]);
    const len = dist(B, T); if (!(len > 4) || !(size > 4)) { r.why = "tiny"; return r; }
    if (dist(W, T) < 1.2 * dist(W, B)) { r.why = "index folded"; return r; }
    if (dist(th, B) < .6 * len) { r.why = "thumb in"; return r; }
    let curled = 0;
    for (const [tip, pip] of [[12, 10], [16, 14], [20, 18]]) if (dist(hand[tip], W) < 1.12 * dist(hand[pip], W)) curled++;
    if (curled < 2) { r.why = "fingers open"; return r; }
    const a = [T[0] - B[0], T[1] - B[1]], b = [th[0] - tb[0], th[1] - tb[1]];
    const deg = Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1]) / ((Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1])) || 1)))) * 180 / Math.PI;
    r.deg = Math.round(deg);
    if (deg > 55) { r.why = "thumb angle " + r.deg; return r; }
    const gap = dist(th, T) / size; r.gap = +gap.toFixed(2);
    if (gap < .35 || gap > 1.7) { r.why = "gap " + r.gap; return r; }
    r.ok = true; r.why = "ok"; r.len = len; return r;
  }
  /** the «camera» gesture: TWO hands, each an «L», at the face's height, side by side (a frame around a picture), the hands
   *  the size of hands at that face. → {ok, why, tipPx (the frame's middle), fw (a still-ness unit for the Holder)} */
  function cameraFrame(face, h1, h2) {
    const r = { ok: false, why: "" };
    if (!face || !face.lm || !h1 || !h2) { r.why = "two hands needed"; return r; }
    const F = faceFrame(face.lm); if (!(F.w >= 8)) { r.why = "face too small"; return r; }
    const a = frameL(h1), b = frameL(h2);
    if (!a.ok || !b.ok) { r.why = "not L: " + (a.ok ? "" : a.why) + (b.ok ? "" : " / " + b.why); return r; }
    if (a.len < .55 * F.w || a.len > 4 * F.w || b.len < .55 * F.w || b.len > 4 * F.w) { r.why = "hand size"; return r; }
    const ca = F.at(h1[5]), cb = F.at(h2[5]);
    if (Math.abs(ca[0] - cb[0]) < 1.2) { r.why = "hands together"; return r; }
    if (Math.abs(ca[1] - cb[1]) > 4 || Math.max(ca[1], cb[1]) < -3 || Math.min(ca[1], cb[1]) > F.noseUp + 4) { r.why = "not at the face"; return r; }
    r.ok = true; r.why = "ok"; r.fw = F.w * 2.5;
    r.tipPx = [(h1[5][0] + h2[5][0]) / 2, (h1[5][1] + h2[5][1]) / 2];
    return r;
  }

  /** build 23.1 (he said «لما بعمل بايدي صوره كاميرا قدام عيني مش بتفهم»): the camera as he really does it, IN FRONT OF
   *  HIS EYE: two «L» hands making a frame (near each other or apart, with or without his face seen: the hands hide it),
   *  or one «L» hand at an eye (his face seen in the last seconds). → {ok, why, tipPx, fw, n} */
  function camera(face, hands) {
    const r = { ok: false, why: "", n: hands ? hands.length : 0 };
    hands = (hands || []).filter(Boolean);
    if (!hands.length) { r.why = "no hand"; return r; }
    const L = hands.map(frameL), C = hands.map(frameC), good = hands.filter((h, i) => L[i].ok);
    const cOne = hands.filter((h, i) => !L[i].ok && C[i].ok);
    if (good.length >= 2) {
      const a = good[0], b = good[1], la = dist(a[5], a[8]), lb = dist(b[5], b[8]), len = (la + lb) / 2;
      const dx = Math.abs(a[5][0] - b[5][0]), dy = Math.abs(a[5][1] - b[5][1]);
      if (dx < .25 * len && dy < .25 * len) { r.why = "one hand twice"; return r; }
      if (Math.hypot(dx, dy) > 7 * len) { r.why = "hands far apart"; return r; }
      r.ok = true; r.why = "ok 2"; r.fw = len * 1.6;
      r.tipPx = [(a[5][0] + b[5][0]) / 2, (a[5][1] + b[5][1]) / 2]; return r;
    }
    if ((good.length === 1 || (!good.length && cOne.length)) && face && face.lm) {
      const h = good[0] || cOne[0], len = dist(h[5], h[8]), lm = face.lm, F = faceFrame(lm);
      const corner = [(h[4][0] + h[8][0] + h[5][0]) / 3, (h[4][1] + h[8][1] + h[5][1]) / 3];
      const eye = Math.min(dist(corner, [lm[0], lm[1]]), dist(corner, [lm[2], lm[3]]));
      if (F.w >= 8 && eye <= Math.max(2.5 * F.w, 1.2 * len)) { r.ok = true; r.why = good[0] ? "ok 1" : "ok C"; r.fw = len * 1.6; r.tipPx = corner; return r; }
      r.why = (good[0] ? "one L" : "one C") + " not at the eye"; return r;
    }
    if (cOne.length && !(face && face.lm)) { r.why = "one C and no face"; return r; }
    r.why = "not L: " + L.map((x) => x.why).join(" / ") + " · not C: " + C.map((x) => x.why).join(" / "); return r;
  }

  /** night 1 (Dec 21): a thumbs-up («تمام»): the thumb straight and pointing up in the picture (≤ 40° off; the tablet
   *  stands upright), its tip past the whole fist, all four fingers folded (a fist under it). An open palm, an
   *  «L» (index straight) or a plain fist is not one. → {ok, why, tipPx, fw} */
  function thumbUp(hand) {
    const r = { ok: false, why: "" };
    if (!hand || hand.length < 21) { r.why = "no hand"; return r; }
    const W = hand[0], th = hand[4], tb = hand[2], ip = hand[3], size = dist(W, hand[9]);
    if (!(size > 4)) { r.why = "tiny"; return r; }
    let curled = 0;
    for (const [tip, pip] of [[8, 6], [12, 10], [16, 14], [20, 18]]) if (dist(hand[tip], W) < 1.12 * dist(hand[pip], W)) curled++;
    r.curled = curled;
    if (curled < 4) { r.why = "fingers open (" + curled + ")"; return r; }
    if (dist(tb, th) < .5 * size) { r.why = "thumb short / in"; return r; }
    if (dist(tb, th) < .85 * (dist(tb, ip) + dist(ip, th))) { r.why = "thumb bent"; return r; }
    const dx = th[0] - tb[0], dy = th[1] - tb[1], deg = Math.acos(Math.max(-1, Math.min(1, -dy / (Math.hypot(dx, dy) || 1)))) * 180 / Math.PI;
    r.deg = Math.round(deg);
    if (deg > 40) { r.why = "thumb leans " + r.deg + "°"; return r; }
    // its tip stands out past the whole fist, along the thumb's own line (a tilted hand is fine)
    const ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1), along = (q) => (q[0] - tb[0]) * ux + (q[1] - tb[1]) * uy;
    for (let i = 5; i < 21; i++) if (along(hand[i]) > along(th) - .15 * size) { r.why = "thumb not on top"; return r; }
    r.ok = true; r.why = "ok"; r.tipPx = [th[0], th[1]]; r.fw = size; return r;
  }

  /** night 1: rock / paper / scissors from one hand → "rock" | "paper" | "scissors" | null (unsure). A finger is
   *  folded when its tip is nearer the wrist than its middle joint, straight when clearly farther. The thumb doesn't count. */
  function rpsOf(hand) {
    if (!hand || hand.length < 21) return null;
    const W = hand[0], st = [[8, 6], [12, 10], [16, 14], [20, 18]].map(([tip, pip]) => {
      const a = dist(hand[tip], W), b = dist(hand[pip], W);
      return a < 1.12 * b ? "in" : a > 1.3 * b ? "out" : "?";
    });
    const n = (v) => st.filter((x) => x === v).length;
    if (n("in") === 4) return "rock";
    if (n("out") === 4) return "paper";
    if (st[0] === "out" && st[1] === "out" && st[2] === "in" && st[3] === "in") return "scissors";
    return null;
  }

  /** night 1: how many fingers this hand holds up (0..5), for «رافع كام صباع؟». The four fingers as in rpsOf; the thumb
   *  counts when it is straight and stands away from the index's root (not folded across the palm). */
  function fingersUp(hand) {
    if (!hand || hand.length < 21) return null;
    const W = hand[0], size = dist(W, hand[9]); if (!(size > 4)) return null;
    let n = 0;
    for (const [tip, pip] of [[8, 6], [12, 10], [16, 14], [20, 18]]) if (dist(hand[tip], W) > 1.3 * dist(hand[pip], W)) n++;
    const th = hand[4], tb = hand[2], ip = hand[3];
    if (dist(th, hand[5]) > .75 * size && dist(tb, th) > .5 * size && dist(tb, th) > .85 * (dist(tb, ip) + dist(ip, th))) n++;
    return n;
  }

  /** the gesture must be held: ≥ 4 of the last 6 looks said yes, over ≥ 0.8 s, and the fingertip stayed within one mouth
   *  width of where it was. push(t ms, shush result) → true the moment it counts. */
  function Holder(opts) {
    opts = opts || {};
    const need = opts.need || 4, of = opts.of || 6, span = opts.span || 800;
    let hist = [];
    return {
      push(t, r) {
        hist.push({ t, ok: !!(r && r.ok), tip: r && r.ok && r.tipPx ? r.tipPx : null, w: r && r.fw ? r.fw : 0 });
        hist = hist.filter((h) => t - h.t <= 3000).slice(-of);
        const yes = hist.filter((h) => h.ok);
        if (yes.length < need || yes[yes.length - 1].t - yes[0].t < span || t - yes[yes.length - 1].t > 600) return false;
        const ts = yes.filter((h) => h.tip);
        if (ts.length > 1) { const w = yes[yes.length - 1].w || 1; for (const h of ts) if (Math.hypot(h.tip[0] - ts[0].tip[0], h.tip[1] - ts[0].tip[1]) > w) return false; }
        hist = []; return true;
      },
      reset() { hist = []; }, get n() { return hist.filter((h) => h.ok).length; },
    };
  }

  const api = { PALM, HAND, anchors, palmInput, palmDecode, handCrop, handDecode, faceFrame, shush, frameL, frameC, cameraFrame, camera, thumbUp, rpsOf, fingersUp, Holder, iou };
  if (typeof module === "object" && module.exports) module.exports = api; else root.HandsCore = api;
})(typeof self !== "undefined" ? self : this);
