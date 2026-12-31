// Farida 2, phase 2: the pure part of her face memory (no DOM, no timers): used by the page (faces.js), by its worker
// (faces-worker.js) and by the node tests. YuNet (OpenCV Zoo, MIT) finds faces and their 5 landmarks; each face is
// aligned to SFace's 112x112 template with a similarity transform (the same as OpenCV's FaceRecognizerSF::alignCrop) and
// SFace (OpenCV Zoo, Apache-2.0) turns it into 128 numbers; two faces are the same person when the cosine of their
// numbers is ≥ 0.363 (SFace's published threshold). People's facts (remember / forget) are short lines, deduped.
(function (root) {
  "use strict";
  const SAME = 0.363;                       // SFace cosine threshold (OpenCV Zoo)
  const STRIDES = [8, 16, 32];
  const TEMPLATE = [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]];
  // Dec 22 (he said «انا مش عايز يبقي في عدد معين للصور طالما لسه مش بيتعرف صح عالناس», a safety ceiling of 300 he chose):
  // 300 looks each (was 8; 5 before); dropping the alike ones comes later, once she knows people well
  const MAX_EMB = 300, MAX_NOTES = 40;

  // ---- YuNet: an RGBA frame → the network's input (BGR, 0..255, NCHW), padded right/bottom to multiples of 32
  function detectInput(rgba, w, h) {
    const pw = Math.ceil(w / 32) * 32, ph = Math.ceil(h / 32) * 32, plane = pw * ph;
    const out = new Float32Array(3 * plane);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 4, d = y * pw + x;
      out[d] = rgba[s + 2]; out[plane + d] = rgba[s + 1]; out[2 * plane + d] = rgba[s];
    }
    return { data: out, pw, ph };
  }

  /** YuNet's 12 outputs (cls/obj/bbox/kps × strides 8, 16, 32) → faces [{x, y, w, h, score, lm: [x0,y0 … x4,y4]}] */
  function decode(out, pw, ph, minScore, nmsIou, topK) {
    minScore = minScore == null ? .75 : minScore;
    const faces = [];
    for (const s of STRIDES) {
      const cls = out["cls_" + s], obj = out["obj_" + s], bbox = out["bbox_" + s], kps = out["kps_" + s];
      const cols = pw / s, rows = ph / s;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const cs = Math.min(1, Math.max(0, cls[i])), os = Math.min(1, Math.max(0, obj[i])), score = Math.sqrt(cs * os);
        if (score < minScore) continue;
        const cx = (c + bbox[i * 4]) * s, cy = (r + bbox[i * 4 + 1]) * s;
        const bw = Math.exp(bbox[i * 4 + 2]) * s, bh = Math.exp(bbox[i * 4 + 3]) * s;
        const lm = [];
        for (let n = 0; n < 5; n++) lm.push((kps[i * 10 + 2 * n] + c) * s, (kps[i * 10 + 2 * n + 1] + r) * s);
        faces.push({ x: cx - bw / 2, y: cy - bh / 2, w: bw, h: bh, score, lm });
      }
    }
    return nms(faces, nmsIou == null ? .3 : nmsIou, topK || 10);
  }

  function iou(a, b) {
    const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y), x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
    const i = Math.max(0, x2 - x1) * Math.max(0, y2 - y1), u = a.w * a.h + b.w * b.h - i;
    return u > 0 ? i / u : 0;
  }
  function nms(faces, th, topK) {
    faces.sort((a, b) => b.score - a.score);
    const keep = [];
    for (const f of faces) { if (keep.length >= topK) break; if (keep.every((k) => iou(k, f) <= th)) keep.push(f); }
    return keep;
  }

  /** the least-squares similarity (rotation, one scale, shift) taking src points to dst points: [a, b, tx, ty] with
   *  x' = a·x − b·y + tx, y' = b·x + a·y + ty (Umeyama without reflection, as OpenCV's alignCrop) */
  function similarity(src, dst) {
    const n = src.length; let sx = 0, sy = 0, dx = 0, dy = 0;
    for (let i = 0; i < n; i++) { sx += src[i][0]; sy += src[i][1]; dx += dst[i][0]; dy += dst[i][1]; }
    sx /= n; sy /= n; dx /= n; dy /= n;
    let num1 = 0, num2 = 0, den = 0;
    for (let i = 0; i < n; i++) {
      const px = src[i][0] - sx, py = src[i][1] - sy, qx = dst[i][0] - dx, qy = dst[i][1] - dy;
      num1 += px * qx + py * qy; num2 += px * qy - py * qx; den += px * px + py * py;
    }
    const a = den ? num1 / den : 1, b = den ? num2 / den : 0;
    return [a, b, dx - (a * sx - b * sy), dy - (b * sx + a * sy)];
  }
  const lmPoints = (lm) => [0, 1, 2, 3, 4].map((k) => [lm[2 * k], lm[2 * k + 1]]);

  /** the face cut out and aligned: 112x112 RGB bytes, bilinear (OpenCV warpAffine INTER_LINEAR, black outside) */
  function align(rgba, w, h, lm) {
    const [a, b, tx, ty] = similarity(lmPoints(lm), TEMPLATE), k = a * a + b * b;
    const out = new Uint8ClampedArray(112 * 112 * 3);
    for (let y = 0; y < 112; y++) for (let x = 0; x < 112; x++) {
      const u = x - tx, v = y - ty;
      const X = (a * u + b * v) / k, Y = (-b * u + a * v) / k;   // the inverse map: where this pixel comes from
      const x0 = Math.floor(X), y0 = Math.floor(Y), fx = X - x0, fy = Y - y0, o = (y * 112 + x) * 3;
      for (let ch = 0; ch < 3; ch++) {
        const p = (xx, yy) => (xx < 0 || yy < 0 || xx >= w || yy >= h) ? 0 : rgba[(yy * w + xx) * 4 + ch];
        out[o + ch] = (p(x0, y0) * (1 - fx) + p(x0 + 1, y0) * fx) * (1 - fy) + (p(x0, y0 + 1) * (1 - fx) + p(x0 + 1, y0 + 1) * fx) * fy;
      }
    }
    return out;
  }
  /** SFace's input: RGB (blobFromImage swapRB on OpenCV's BGR), 0..255, NCHW */
  function embedInput(rgb112) {
    const plane = 112 * 112, out = new Float32Array(3 * plane);
    for (let i = 0; i < plane; i++) { out[i] = rgb112[i * 3]; out[plane + i] = rgb112[i * 3 + 1]; out[2 * plane + i] = rgb112[i * 3 + 2]; }
    return out;
  }

  function unit(v) { let n = 0; for (const x of v) n += x * x; n = Math.sqrt(n) || 1; return Array.from(v, (x) => x / n); }
  function cosine(a, b) { let d = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return na && nb ? d / Math.sqrt(na * nb) : 0; }
  const round4 = (v) => Array.from(v, (x) => Math.round(x * 1e4) / 1e4);

  /** the person this face is: {person, score} (person null when below SAME); best over each person's 3-5 faces */
  function match(emb, people, th) {
    th = th == null ? SAME : th;
    let best = null, bs = -1, close = false; const by = (p, top) => (p.emb.length < FEW ? top >= .3 : top >= NEAR_TOP || cosine(emb, middle(p)) >= NEAR_MID);
    for (const p of people || []) {
      let top = -1; for (const e of p.emb || []) { const s = cosine(emb, e); if (s > top) top = s; }
      if (top > bs) { bs = top; best = p; }
      if (!p.unk && !close && top > -1) close = by(p, top);
    }
    return { person: bs >= th ? best : null, score: bs, near: best, mid: best ? cosine(emb, middle(best)) : -1, close, mine: !!best && by(best, bs) };
  }
  // build 127 (Dec 26 «فريده تابلت مش بتعمل بروفايل للناس الجديده اللي بتشوفهم»): with hundreds of looks each, ANY face is like one of them by chance (measured on his
  // house's own looks, each person taken out in turn: a stranger's best look .28-.45, so «new only under .30» kept 0 of 100). What tells them apart is the person's
  // MIDDLE (the mean of all their looks): a guest .17-.36 to the nearest one, themselves from an angle never kept .42-.75. NEAR_*: guests kept 100 of 100, somebody of
  // the house taken for new 0-4 of 100 a look. `close` = this look is near somebody she knows by name; SURE_MID / TWICE_MID = what a name needs beside its best look
  const FEW = 8, NEAR_TOP = .46, NEAR_MID = .38, SURE_MID = .3, TWICE_MID = .38, JOIN_MID = .5;
  const mids = new WeakMap();
  function middle(p) {
    const l = p.emb || []; let k = l.length; for (const e of l) k += e[0] * 7 + e[1]; const c = mids.get(p); if (c && c.k === k) return c.v;
    const v = new Array(l.length ? l[0].length : 0).fill(0); for (const e of l) for (let i = 0; i < v.length; i++) v[i] += e[i];
    mids.set(p, { k, v }); return v;   // (cosine takes its length away)
  }
  /** two people kept apart are one: their middles agree, and a look of each does too (one look alone agrees by chance once there are many) */
  function onePerson(a, b, th) {
    if (!(a.emb || []).length || !(b.emb || []).length || cosine(middle(a), middle(b)) < (th || JOIN_MID)) return false;
    for (const x of a.emb) for (const y of b.emb) if (cosine(x, y) >= SAME) return true;
    return false;
  }
  /** one more face of a person: kept when it adds something (not a near copy), at most 5, the oldest learned dropped
   *  (the first one, from when they met, stays) */
  function addEmb(person, emb, max) {
    max = max || MAX_EMB;
    person.emb = person.emb || [];
    if (person.emb.some((e) => cosine(e, emb) > .97)) return false;
    person.emb.push(round4(unit(emb)));
    while (person.emb.length > max) person.emb.splice(1, 1);
    return true;
  }
  /** 24.10: a look's key: FNV-1a of its stored numbers (round4 + unit, as kept), base 36. The NAS files its picture by it */
  function lookKey(e) {
    const s = (e || []).join(",");
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return "l" + h.toString(36) + (e && e.length ? Math.round(Math.abs(e[0]) * 1e4).toString(36) : "0");
  }
  /** is this face good enough to learn or judge: big enough, sure enough, looking at her (yaw from the nose) */
  function clear(f, minW, minS) {
    if (!f || f.score < (minS || .8) || f.w < (minW || 40)) return false;
    const ex = (f.lm[0] + f.lm[2]) / 2, d = Math.hypot(f.lm[2] - f.lm[0], f.lm[3] - f.lm[1]);
    return d > 0 && Math.abs(f.lm[4] - ex) / d < .35;
  }

  /** page 53: a face too small to learn from or to judge, still good enough to be asked «is it one of ours?»: 28 dots of 640 and not turned away. Measured on her own models (Dec 31, photos made
   *  smaller): at 28 the same person scores .64 to .71, another at most .15; at 24 most faces aren't found at all. Such a look only gives a name, and by a harder line (faces.js farLook) */
  const far = (f) => clear(f, 28, .75);

  // ---- facts about a person (remember / forget): short lines, the same fact once, at most 40 (oldest dropped)
  const norm = (s) => String(s || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
    .replace(/[«»"'.,!?؟،:;()\-]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  const words = (s) => norm(s).split(" ").filter((w) => w.length > 1);
  function overlap(a, b) {
    const A = new Set(words(a)), B = new Set(words(b)); if (!A.size || !B.size) return 0;
    let n = 0; for (const w of A) if (B.has(w)) n++;
    return n / Math.min(A.size, B.size);
  }
  function addFact(notes, fact) {
    const f = String(fact || "").replace(/\s+/g, " ").trim().slice(0, 200);
    if (!f) return { notes, added: false };
    const nf = norm(f);
    // the same fact (or one inside the other): the newer wording replaces it, moved to the end
    const i = notes.findIndex((n) => { const nn = norm(n); return nn === nf || nn.includes(nf) || nf.includes(nn); });
    const out = notes.slice();
    if (i >= 0) { if (norm(out[i]) === nf) return { notes: out, added: false }; out.splice(i, 1); }
    out.push(f);
    while (out.length > MAX_NOTES) out.shift();
    return { notes: out, added: true };
  }
  function forgetFact(notes, fact) {
    const nf = norm(fact); if (!nf) return { notes, removed: 0 };
    let keep = notes.filter((n) => { const nn = norm(n); return !(nn === nf || nn.includes(nf) || nf.includes(nn)); });
    if (keep.length === notes.length) keep = notes.filter((n) => overlap(n, fact) < .6);   // said in other words
    return { notes: keep, removed: notes.length - keep.length };
  }
  // 24.5: spaces don't count either («عبد الله» = «عبدالله»), the same as his phone's picker (farida-mobile UI 279)
  const sameName = (a, b) => { const x = norm(a).replace(/ /g, ""), y = norm(b).replace(/ /g, ""); return !!x && x === y; };

  // Dec 23: «غير» was kept as a guest's name: everyday words that are nobody's («هنا»، «ملك»، «نور»، «غريب» are people's)
  const NONAME = new Set(("غير حد مين انا انت انتي انتو احنا هو هي هما ده دي دول كده لا لأ ايوه اه مش بس طب طيب يلا تاني تانيه واحد واحده شخص ضيف ضيفه بنت ولد راجل ست ناس محدش اسم اسمي اسمه اسمها معرفش " +
    "مجهول معروف حاجه حاجات هناك دلوقتي النهارده بكره امبارح اللي علشان عشان عايز عايزه عاوز عاوزه ليه ايه فين ازاي كام امتي قولي قول بصي بص تعالي خلاص ماشي شكرا صح غلط اهو اهي كمان برضه برضو يعني").split(" ").map(norm));
  const realName = (n) => norm(n).split(" ").some((w) => w.length > 1 && !NONAME.has(w));

  /** what a followed face keeps of a look that was compared (Dec 25, the voices' review: sisters). `top` = the best it scored since it bears the name it bears now: a face that takes
   *  another's place under her eyes starts again at its own score and never inherits her old .7. `sc` = what this very look scores for that name (null without a name): voices.js
   *  trusts a face for a voice only while its last look was a sure one. t = the face, m = match() of this look, was = the name it bore before the look, person = whose name it bears now */
  function noted(t, m, emb, was, person) {
    if (!t.pid) { t.sc = t.best = null; t.scs = null; return t; }
    if (was !== t.pid) { t.top = m.score; t.scs = []; }
    t.sc = m.near && m.near.id === t.pid ? m.score : Math.max(-1, ...((person && person.emb) || []).map((e) => cosine(e, emb)));
    (t.scs || (t.scs = [])).push(t.sc); if (t.scs.length > 6) t.scs.shift(); t.best = Math.max.apply(null, t.scs);   // (`best`: of its last six compared looks under this name. A look-alike who
    return t;                                                                                                          //  took her place and scores .42 for her name doesn't keep her old .7 for ever: the second review)
  }
  /** does any face she follows need comparing with the people she knows now? One without a name always; one with a name every `every` ms (5 s; a second and a half while a voice is being
   *  asked for or learnt, voices.js keen(): the second review, Dec 25: a sister who stepped into her place was «her, surely» for five seconds) */
  function due(tracks, now, every) { return !tracks.length || tracks.some(function (t) { return !t.pid || t.offN > 0 || now - t.embAt > every; }); }
  const api = { SAME, TEMPLATE, MAX_EMB, MAX_NOTES, detectInput, decode, nms, iou, similarity, align, embedInput, unit, cosine, round4,
    match, middle, onePerson, FEW, NEAR_TOP, NEAR_MID, SURE_MID, TWICE_MID, noted, due, addEmb, lookKey, clear, far, addFact, forgetFact, norm, sameName, realName, lmPoints };
  if (typeof module === "object" && module.exports) module.exports = api;
  root.FacesCore = api;
})(typeof self !== "undefined" ? self : this);
