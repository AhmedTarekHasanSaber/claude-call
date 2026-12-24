// Farida build 90: a drawing made on her screen comes ALIVE. He said, Dec 24 at 5:30: «لما حد يرسملها حاجه عالشاشه تخدها تحركها كانها حيه / مش مجرد
// تحركها يمين و شمال لا الرسمه نفسها تبقي كان اتطبق عليها قوانين الفيزيا و بقت حيه مش مجرد block / ارسم نخله .. تفوم تهز جزعها وورقها / رسمت عربيه يبقي
// تخليها تدور و تترجرج و تطلع دخان و تمشي / رسمت حيوان يبقي يتحرك بحركات تناسبه و تبقي قدر الامكان ال physics بتاعتها حقيقيه».
// This file is the world and its laws; how a palm, a car or a cat lives in it is living-ways.js; what the lines are, what.js says.
//   · his lines are cut into points (every ~6 px); each point hangs on a frame (a bone, a wheel, a net), so the DRAWING bends, not a picture of it;
//   · a figure's bones are found by themselves: the solid his lines enclose, how far each place in it is from the root (or from the middle of the
//     body), and where that distance splits in two there is a fork: a trunk and its leaves, a body and its legs, a head and its ears;
//   · the laws: gravity, a wind that travels over the screen, springs with their own time (a trunk is slow, a leaf is quick), nothing gets longer or
//     shorter than it is, feet that stand don't slide, wheels turn by the road they cover, what falls bounces and rests;
//   · a finger can push it, hold it, swing it and throw it.
//   wake(strokes, what) → a being | null      add(lines, by) more lines join a being that lives      touch / drag / drop: the finger
//   settle() the lines as they were (he draws on)      end(why) all of them go      busy, hb()
// It makes no sound itself: it says when something hits, starts or beats (X.snd), and sfx-things.js (build 93) makes it heard. Nothing runs when nothing lives.
(function (W) {
  "use strict";
  const X = W.FaridaLiving = { WAYS: {}, S: { n: 0, frames: 0, ms: 0, slow: 0, ways: {}, last: "", err: "" }, busy: false, spark: null, LIFE: 34, MAX: 5 };
  const PI = Math.PI, TAU = PI * 2, { sin, cos, abs, min, max, hypot, atan2, sqrt, floor, ceil, round } = Math;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
  const ease = (t) => (t = clamp(t, 0, 1), t * t * (3 - 2 * t)), wrap = (a) => a - TAU * Math.round(a / TAU);
  const dice = (seed) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const G = 1900;   // px/s²: a thing a hand high falls the height of her screen in 0.9 s
  const DT = 1 / 120;

  // ================================================================ his lines as points
  /** flat arrays: a point every ~6 px (never more than ~1000), its place as drawn (x0, y0), its place now (x, y), its colour of the rainbow (his pen's own) */
  function points(strokes) {
    let all = 0; const ok = [];
    for (const s of strokes) { const p = (s.pts || s).filter((q) => q && isFinite(q[0]) && isFinite(q[1])); if (!p.length) continue; let d = 0; for (let i = 1; i < p.length; i++) d += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); all += d; ok.push({ p, h0: s.h0 || 0, w: s.w || 7, turn: s.turn }); }
    const q = max(5.5, all / 1000), X0 = [], Y0 = [], H = [], sid = [], at = [], from = [], to = [];
    ok.forEach((s, k) => {
      const p = s.p, put = (x, y, d) => { X0.push(x); Y0.push(y); H.push((((s.h0 + d * (s.turn === undefined ? .55 : s.turn)) % 360) + 360) % 360); sid.push(k); at.push(d); };
      from.push(X0.length); put(p[0][0], p[0][1], 0);
      let d = 0, need = q;
      for (let i = 1; i < p.length; i++) {
        const ax = p[i - 1][0], ay = p[i - 1][1], bx = p[i][0], by = p[i][1], l = hypot(bx - ax, by - ay); if (l < 1e-6) continue;
        while (need <= l) { put(ax + (bx - ax) * need / l, ay + (by - ay) * need / l, d + need); need += q; }
        need -= l; d += l;
      }
      const e = p[p.length - 1], n = X0.length - 1; if (hypot(e[0] - X0[n], e[1] - Y0[n]) > 1 || n === from[k]) put(e[0] + (n === from[k] ? .1 : 0), e[1], d);
      to.push(X0.length);
    });
    const n = X0.length, P = { n, q, x0: Float32Array.from(X0), y0: Float32Array.from(Y0), x: Float32Array.from(X0), y: Float32Array.from(Y0), hue: Float32Array.from(H), at: Float32Array.from(at), sid: Int16Array.from(sid), from, to, m: ok.length, w: ok.map((s) => s.w), hide: new Uint8Array(ok.length) };
    box(P); runs(P); return P;
  }
  function box(P) {
    let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < P.n; i++) { a = min(a, P.x0[i]); b = min(b, P.y0[i]); c = max(c, P.x0[i]); d = max(d, P.y0[i]); }
    P.l = a; P.t = b; P.r = c; P.b = d; P.wd = c - a; P.ht = d - b; P.D = max(P.wd, P.ht, 24); P.cx = (a + c) / 2; P.cy = (b + d) / 2;
  }
  /** pieces of one colour, all the pieces of a colour together: a frame costs ~50 strokes of the pen however much he drew */
  const HUES = 24;
  function runs(P) {
    P.runs = Array.from({ length: HUES }, () => []);
    const cut = P.cut, hu = (i) => floor(P.hue[i] / 360 * HUES) % HUES; P.core = [];
    for (let k = 0; k < P.m; k++) for (let i = P.from[k], a = i, z = i; i < P.to[k]; i++) { const end = i === P.to[k] - 1 || (cut && cut[i]); if (end || hu(i) !== hu(a)) { P.runs[hu(a)].push(a, i, k); a = end ? i + 1 : i; } if (end) { P.core.push(z, i, k); z = i + 1; } }
  }

  // ================================================================ the solid his lines enclose, and its bones
  /** a small grid: 1 = a line, 2 = a gap a child left open, closed by us, 3 = inside */
  function solid(P, skip) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < P.n; i++) { if (skip && skip[P.sid[i]]) continue; x0 = min(x0, P.x0[i]); y0 = min(y0, P.y0[i]); x1 = max(x1, P.x0[i]); y1 = max(y1, P.y0[i]); }
    if (x1 < x0) return null;
    const D = max(x1 - x0, y1 - y0, 24), c = max(3, D / 76), M = 4, nx = ceil((x1 - x0) / c) + 2 * M + 1, ny = ceil((y1 - y0) / c) + 2 * M + 1, ox = x0 - M * c, oy = y0 - M * c;
    const g = new Uint8Array(nx * ny), S = { g, nx, ny, c, ox, oy, x0, y0, x1, y1, D, cell: (x, y) => clamp(floor((x - ox) / c), 0, nx - 1) + nx * clamp(floor((y - oy) / c), 0, ny - 1) };
    const put = (ax, ay, bx, by, v) => { const k = ceil(hypot(bx - ax, by - ay) / (c * .5)) || 1; for (let j = 0; j <= k; j++) { const i = S.cell(ax + (bx - ax) * j / k, ay + (by - ay) * j / k); if (!g[i]) g[i] = v; } };
    for (let k = 0; k < P.m; k++) if (!(skip && skip[k])) for (let i = P.from[k]; i < P.to[k]; i++) put(P.x0[i], P.y0[i], P.x0[min(i + 1, P.to[k] - 1)], P.y0[min(i + 1, P.to[k] - 1)], 1);
    // what a child left open is closed: ends that nearly meet a line, wider and wider while the figure still holds (nearly) nothing
    const lines = g.slice(), box = (x1 - x0) * (y1 - y0) || 1;
    for (const f of [.09, .17, .3, .6]) {
      const gap = D * f; g.set(lines);
      for (let k = 0; k < P.m; k++) if (!(skip && skip[k])) { const a = P.from[k], z = P.to[k] - 1, own = hypot(P.x0[a] - P.x0[z], P.y0[a] - P.y0[z]);
        if (f > .2 && own < gap * 1.6 && (z - a) * P.q > own * 1.7) { put(P.x0[a], P.y0[a], P.x0[z], P.y0[z], 2); continue; }
        if (f > .2) continue;   // a wide gap is closed only between the two ends of one line: a stick man's feet are not one foot
        for (const en of [a, z]) { let best = gap, at = -1;
          for (let i = 0; i < P.n; i++) { if (skip && skip[P.sid[i]]) continue; if (P.sid[i] === k && abs(i - en) * P.q < gap * 2.4) continue; const d = hypot(P.x0[i] - P.x0[en], P.y0[i] - P.y0[en]); if (d < best) { best = d; at = i; } }
          if (at >= 0) put(P.x0[en], P.y0[en], P.x0[at], P.y0[at], 2); } }
      const st = [0], out = new Uint8Array(nx * ny); out[0] = 1;
      while (st.length) { const i = st.pop(), x = i % nx, y = (i / nx) | 0; if (x > 0 && !out[i - 1] && !g[i - 1]) { out[i - 1] = 1; st.push(i - 1); } if (x < nx - 1 && !out[i + 1] && !g[i + 1]) { out[i + 1] = 1; st.push(i + 1); } if (y > 0 && !out[i - nx] && !g[i - nx]) { out[i - nx] = 1; st.push(i - nx); } if (y < ny - 1 && !out[i + nx] && !g[i + nx]) { out[i + nx] = 1; st.push(i + nx); } }
      let inside = 0; for (let i = 0; i < g.length; i++) if (!g[i] && !out[i]) { g[i] = 3; inside++; }
      S.inside = inside * c * c; S.gap = f; if (S.inside > box * .13) break;
    }
    thickness(S); return S;
  }
  /** how thick the solid is at each place (px, from the edge) */
  function thickness(S) {
    const { g, nx, ny, c } = S, t = S.thick = new Float32Array(nx * ny); for (let i = 0; i < g.length; i++) t[i] = g[i] ? 1e6 : 0;
    for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = y * nx + x; if (t[i]) t[i] = min(t[i], t[i - 1] + 3, t[i - nx] + 3, t[i - nx - 1] + 4, t[i - nx + 1] + 4); }
    for (let y = ny - 2; y > 0; y--) for (let x = nx - 2; x > 0; x--) { const i = y * nx + x; if (t[i]) t[i] = min(t[i], t[i + 1] + 3, t[i + nx] + 3, t[i + nx + 1] + 4, t[i + nx - 1] + 4); }
    for (let i = 0; i < g.length; i++) t[i] = t[i] / 3 * c;
  }
  /** what stands on the ground: where the figure's lower edge comes down and goes up again there is a leg, from the crotch to the foot. They are cut off
   *  the solid (S.leg says whose each cell is), so the body's own bones are found without them. → [{x, y (the hip), fx, fy (the foot), h, w, line: [[x, y]…]}] */
  function feet(S, least) {
    const { g, nx, ny, c, ox, oy } = S, H = S.y1 - S.y0, low = new Int32Array(nx).fill(-1), need = max(3, (least || .075) * H / c); let out = [];
    for (let i = 0; i < g.length; i++) if (g[i]) low[i % nx] = max(low[i % nx], (i / nx) | 0);
    for (let x = 1; x < nx - 1; x++) { if (low[x] < 0 || low[x] <= low[x - 1]) continue; let e = x; while (e < nx - 1 && low[e + 1] === low[x]) e++; if (low[e + 1] < low[x]) out.push({ a: x, e, cx: (x + e) >> 1, cy: low[x] }); x = e; }
    // two feet with hardly a rise between them are one foot
    const dip = (p, q) => { let m = 1e9; for (let x = p.e; x <= q.a; x++) if (low[x] >= 0) m = min(m, low[x]); return m; };
    while (out.length > 1) { let b = 1e9, at = 0; for (let i = 0; i < out.length - 1; i++) { const r = min(out[i].cy, out[i + 1].cy) - dip(out[i], out[i + 1]); if (r < b) { b = r; at = i; } } if (b >= need) break; out.splice(out[at].cy < out[at + 1].cy ? at : at + 1, 1); }
    if (out.length < 2) out = []; out.forEach((o, i) => { o.cut = max(i ? dip(out[i - 1], o) : -1, i < out.length - 1 ? dip(o, out[i + 1]) : -1); });
    S.leg = new Int8Array(nx * ny).fill(-1); const legs = [];
    for (const o of out) {
      const st = [o.cy * nx + o.cx], id = legs.length, cells = []; if (!g[st[0]] || S.leg[st[0]] >= 0) continue; S.leg[st[0]] = id;
      while (st.length) { const i = st.pop(); cells.push(i); for (const j of [i - 1, i + 1, i - nx, i + nx, i - nx - 1, i - nx + 1, i + nx - 1, i + nx + 1]) if (g[j] && S.leg[j] < 0 && ((j / nx) | 0) > o.cut) { S.leg[j] = id; st.push(j); } }
      const h = o.cy - o.cut, rows = {}; let a = 1e9, b = -1; for (const i of cells) { const y = (i / nx) | 0, x = i % nx; (rows[y] = rows[y] || []).push(x); a = min(a, x); b = max(b, x); }
      const mid = (y) => { const r = rows[y]; if (!r) return null; let s = 0; for (const x of r) s += x; return s / r.length; }, X0 = (x) => ox + (x + .5) * c, Y0 = (y) => oy + (y + .5) * c; let sx = 0, n = 0; for (const i of cells) if (((i / nx) | 0) > o.cy - max(2, h * .22)) { sx += i % nx; n++; }
      const top = mid(o.cut + 1), L = { id, cells, y: Y0(o.cut), x: X0(top === null ? o.cx : top), fx: X0(sx / n), fy: S.y1 - (S.y1 - Y0(o.cy)), h: h * c, w: (b - a + 1) * c, line: [] };
      const k = 5; for (let j = 1; j < k; j++) { const m = mid(round(o.cut + 1 + (h - 1) * j / k)); L.line.push([m === null ? lerp(L.x, L.fx, j / k) : X0(m), Y0(o.cut + h * j / k)]); } L.line.push([L.fx, L.fy]); legs.push(L);
    }
    return legs;
  }
  const cutOff = (S, legs) => { const T = Object.assign({}, S, { g: S.g.slice() }); for (const l of legs) for (const i of l.cells) T.g[i] = 0; thickness(T); return T; };
  /** the thickest place of the solid (the middle of the body), a little nearer to `near` when it is given */
  function middle(S, near) {
    let b = -1e9, at = -1; for (let i = 0; i < S.g.length; i++) if (S.g[i]) { const x = S.ox + (i % S.nx + .5) * S.c, y = S.oy + ((i / S.nx | 0) + .5) * S.c, v = S.thick[i] - (near ? hypot(x - near[0], y - near[1]) * (near[2] || .35) : 0); if (v > b) { b = v; at = i; } }
    return { i: at, x: S.ox + (at % S.nx + .5) * S.c, y: S.oy + ((at / S.nx | 0) + .5) * S.c, t: S.thick[at] };
  }
  /** the bones: how far each place is from `src` through the solid, cut into bands of length B; each piece of a band is a bone that hangs on the piece
   *  before it. R0 = everything nearer than that is the first bone, the body itself */
  function bones(P, S, src, R0, B, legs) {
    const { g, nx, ny, c, ox, oy } = S, N = nx * ny, dist = new Int32Array(N).fill(1e9), pred = new Int32Array(N).fill(-1), Q = Array.from({ length: 128 }, () => []);
    const nb = [-1, 1, -nx, nx, -nx - 1, -nx + 1, nx - 1, nx + 1]; let left = 0;
    for (const i of src) { dist[i] = 0; Q[0].push(i); left++; }
    for (let d = 0; left > 0; d++) { const q = Q[d & 127]; while (q.length) { const i = q.pop(); left--; if (dist[i] !== d) continue; const x = i % nx, y = (i / nx) | 0; if (x < 1 || y < 1 || x > nx - 2 || y > ny - 2) continue;
      for (let e = 0; e < 8; e++) { const j = i + nb[e], w = d + (e < 4 ? 10 : 14) * (g[j] ? 1 : 7); if (w < dist[j]) { dist[j] = w; pred[j] = i; Q[w & 127].push(j); left++; } } } }
    const px = c / 10, band = (i) => (dist[i] * px < R0 ? 0 : 1 + floor((dist[i] * px - R0) / B)), comp = new Int32Array(N).fill(-1), C = [];
    // the first bone, then every connected piece of each band
    C.push({ b: 0, n: 0, sx: 0, sy: 0, t: 0, first: src[0], low: -1e9, cells: [] });
    for (let i = 0; i < N; i++) if (g[i] && band(i) === 0) { comp[i] = 0; const x = ox + (i % nx + .5) * c, y = oy + ((i / nx | 0) + .5) * c; C[0].n++; C[0].sx += x; C[0].sy += y; C[0].t = max(C[0].t, S.thick[i]); C[0].low = max(C[0].low, y); }
    for (let i0 = 0; i0 < N; i0++) { if (!g[i0] || comp[i0] >= 0) continue; const b = band(i0), k = C.length, o = { b, n: 0, sx: 0, sy: 0, t: 0, first: i0, low: -1e9, cells: [] }, st = [i0]; comp[i0] = k; C.push(o);
      while (st.length) { const i = st.pop(), x = i % nx, y = (i / nx) | 0; o.n++; o.sx += ox + (x + .5) * c; o.sy += oy + (y + .5) * c; o.t = max(o.t, S.thick[i]); o.low = max(o.low, oy + (y + 1) * c); o.cells.push(i); if (dist[i] < dist[o.first]) o.first = i; for (let e = 0; e < 8; e++) { const j = i + nb[e]; if (g[j] && comp[j] < 0 && band(j) === b) { comp[j] = k; st.push(j); } } } }
    for (let k = 1; k < C.length; k++) { let i = pred[C[k].first]; while (i >= 0 && (comp[i] < 0 || comp[i] === k)) i = pred[i]; C[k].p = i >= 0 ? comp[i] : 0; }
    // crumbs join what they hang on; a ring around the body is the body
    const root = C[0]; root.x = src.x !== undefined ? src.x : root.sx / max(1, root.n); root.y = src.y !== undefined ? src.y : root.sy / max(1, root.n);
    const kids = new Int32Array(C.length); for (let k = 1; k < C.length; k++) kids[C[k].p]++;
    for (let k = 1; k < C.length; k++) { const o = C[k]; if (o.n <= 2 && !kids[k]) { o.gone = true; continue; } if (o.b <= 3 && R0 > c) { let m = 0; for (const i of o.cells) m |= 1 << floor((atan2(oy + ((i / nx | 0) + .5) * c - root.y, ox + (i % nx + .5) * c - root.x) / TAU + .5) * 11.99); let q = 0; for (; m; m &= m - 1) q++; if (q >= 8) o.gone = true; } }
    const alive = (k) => { while (C[k].gone) k = C[k].p; return k; };
    const order = C.map((o, k) => k).filter((k) => !C[k].gone).sort((a, b) => C[a].b - C[b].b || a - b), num = new Int32Array(C.length).fill(-1); order.forEach((k, i) => { num[k] = i; });
    const n0 = order.length, n = n0 + (legs || []).reduce((s, l) => s + l.line.length, 0), R = { n, n0, P, S, B, R0, x: new Float32Array(n), y: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n), a: new Float32Array(n), rx: new Float32Array(n), ry: new Float32Array(n),
      par: new Int16Array(n), len: new Float32Array(n), ang: new Float32Array(n), thick: new Float32Array(n), low: new Float32Array(n), size: new Float32Array(n), sub: new Float32Array(n), role: new Uint8Array(n), bend: new Float32Array(n).fill(.7), ox: 0, oy: 0, oa: 0, grip: -1, gm: 0,
      chain: new Int16Array(n), at: new Int16Array(n), long: new Int16Array(n), kids: Array.from({ length: n }, () => []), kx: 1, ky: 1, pa: new Int16Array(P.n), pb: new Int16Array(P.n), pw: new Float32Array(P.n) };
    for (const k of ["air", "u", "fx", "fy", "w", "ph", "dp", "mass", "I0", "J", "k", "c", "A", "Bx", "By", "Cx", "Cc", "Cy", "b0", "b1", "b2", "D", "q", "aa", "ax", "ay"]) R[k] = new Float64Array(n);
    order.forEach((k, i) => { const o = C[k]; R.rx[i] = i ? o.sx / o.n : root.x; R.ry[i] = i ? o.sy / o.n : root.y; R.thick[i] = o.t * 2; R.low[i] = o.low; R.size[i] = o.n * c * c; const p = i ? num[alive(o.p)] : 0; R.par[i] = p; if (i) R.kids[p].push(i); });
    const pick = (x, y) => { let b = 1e9, at = 0; for (let i = 0; i < n0; i++) { const d = hypot(R.rx[i] - x, R.ry[i] - y) - R.thick[i] * .3; if (d < b) { b = d; at = i; } } return at; };
    let q0 = n0; for (const l of legs || []) { l.hip = pick(l.x, l.y); l.limb = []; l.line.forEach(([x, y], j) => { const i = q0++; R.rx[i] = x; R.ry[i] = y; R.par[i] = j ? i - 1 : l.hip; R.kids[R.par[i]].push(i); R.thick[i] = l.w; R.low[i] = y; R.size[i] = l.cells.length * c * c / l.line.length; R.role[i] = 2; l.limb.push(i); }); }
    for (let i = 1; i < n; i++) { const p = R.par[i], dx = R.rx[i] - R.rx[p], dy = R.ry[i] - R.ry[p]; R.len[i] = hypot(dx, dy); R.ang[i] = atan2(dy, dx); }
    for (let i = n - 1; i >= 0; i--) { R.sub[i] += R.size[i]; if (i) R.sub[R.par[i]] += R.sub[i]; }
    // chains: a bone goes on with the one that carries nearly everything after it; at a fork each starts its own
    let ch = 0; const end = [0];
    for (let i = 1; i < n; i++) { const p = R.par[i]; if (p > 0 && R.sub[i] > .62 * (R.sub[p] - R.size[p])) { R.chain[i] = R.chain[p]; R.at[i] = R.at[p] + 1; } else { R.chain[i] = ++ch; R.at[i] = 1; } end[R.chain[i]] = max(end[R.chain[i]] || 0, R.at[i]); }
    for (let i = 1; i < n; i++) R.long[i] = end[R.chain[i]];
    // the weight of each bone (what it encloses, his line counts too), and how heavy all that hangs on a joint is to turn around it
    const sx = new Float64Array(n), sy = new Float64Array(n), s2 = new Float64Array(n), sm = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) { const m = R.mass[i] = max(R.size[i], c * c * 3) / 100; R.I0[i] = m * B * B / 10; sm[i] += m; sx[i] += m * R.rx[i]; sy[i] += m * R.ry[i]; s2[i] += R.I0[i] + m * (R.rx[i] ** 2 + R.ry[i] ** 2); if (i) { const p = R.par[i]; sm[p] += sm[i]; sx[p] += sx[i]; sy[p] += sy[i]; s2[p] += s2[i]; R.J[i] = max(1, s2[i] - 2 * (R.rx[p] * sx[i] + R.ry[p] * sy[i]) + sm[i] * (R.rx[p] ** 2 + R.ry[p] ** 2)); } }
    // the last bones of a leaf carry nearly nothing: as limp as that they would curl up, so they are as stiff as a part of the whole leaf is
    R.all = sm[0]; const J0 = []; for (let i = 1; i < n; i++) { if (R.at[i] === 1) J0[R.chain[i]] = R.J[i]; else R.J[i] = max(R.J[i], .07 * J0[R.chain[i]]); limber(R, i, 3, .2, .4); }
    // which bone each of his points hangs on: between a bone and the one before it, so nothing breaks where they meet
    for (let i = 0; i < P.n; i++) { const j = S.cell(P.x0[i], P.y0[i]), k0 = comp[j], lg = legs && S.leg ? S.leg[j] : -1;
      if (lg >= 0 && legs.some((l) => l.id === lg)) { const l = legs.find((q) => q.id === lg), t = clamp((P.y0[i] - l.y) / max(1, l.fy - l.y), 0, .999) * l.limb.length, a = floor(t); R.pa[i] = l.limb[a]; R.pb[i] = a ? l.limb[a - 1] : l.hip; R.pw[i] = ease(t - a); continue; } if (k0 < 0) { R.pw[i] = 1; continue; } const k = alive(k0), m = num[k]; R.pa[i] = m; R.pb[i] = R.par[m]; const f = (dist[j] * px - R0) / B - (C[k].b - 1); R.pw[i] = m === 0 || k !== k0 ? 1 : ease(f); }
    R.near = (x, y) => { let b = 1e9, at = 0; for (let i = 0; i < n; i++) { const d = hypot(R.rx[i] - x, R.ry[i] - y); if (d < b) { b = d; at = i; } } return at; };
    rest(R); return R;
  }
  function rest(R) { for (let i = 0; i < R.n; i++) { R.x[i] = R.rx[i]; R.y[i] = R.ry[i]; R.vx[i] = R.vy[i] = R.a[i] = R.w[i] = R.ph[i] = R.dp[i] = 0; } R.ox = R.x[0]; R.oy = R.y[0]; R.oa = 0; }
  /** how these bones swing: hz = how many times a second the whole chain sways by itself, z = how soon it rests, air = how much the wind takes it.
   *  A chain bends in all its joints at once, so each joint is as many times stiffer as there are joints (Dunkerley), and as stiff as what it carries is heavy */
  function limber(R, i, hz, z, air, K) { const w = TAU * hz; R.k[i] = w * w * (K || max(1, R.long[i])) * R.J[i]; R.c[i] = 2 * z * R.k[i] / w; R.air[i] = air; }
  function move(R, dx, dy) { for (let i = 0; i < R.n; i++) { R.x[i] += dx; R.y[i] += dy; } R.ox += dx; R.oy += dy; }
  /** one step of the whole tree of bones by the laws of motion themselves (each bone has its weight, each joint its spring; a leaf that is pulled bends the
   *  trunk, a trunk that stops throws its leaves): the articulated-body way, from the tips to the root and back, in one pass each.
   *  The first bone moves as it is told (R.x[0], R.y[0], R.a[0]); role 0 = a spring, 1 = stiff with the one before it, 2 = somebody else puts it (a leg) */
  function sway(R, dt, o) {
    const n = R.n, { x, y, vx, vy, a, w, ph, dp, rx, ry, par, role, mass, k, c, u, air, fx, fy, A, Bx, By, Cx, Cc, Cy, b0, b1, b2, D, q, aa, ax, ay } = R, wind = o.wind, gx = o.gx || 0, gy = o.gy || 0, only = o.only;
    // how the first bone moves now (a stop or a jump of it is a blow to all that hangs on it)
    const v0x = clamp((x[0] - R.ox) / dt, -3000, 3000), v0y = clamp((y[0] - R.oy) / dt, -3000, 3000), w0 = clamp((a[0] - R.oa) / dt, -30, 30);
    ax[0] = clamp((v0x - vx[0]) / dt, -60000, 60000) - gx; ay[0] = clamp((v0y - vy[0]) / dt, -60000, 60000) - gy; aa[0] = clamp((w0 - w[0]) / dt, -900, 900); vx[0] = v0x; vy[0] = v0y; w[0] = w0; R.ox = x[0]; R.oy = y[0]; R.oa = a[0];
    for (let i = 1; i < n; i++) {
      if (role[i] === 2 || (only && !only[i])) continue;
      const p = par[i], dx = x[i] - x[p], dy = y[i] - y[p], m = mass[i]; w[i] = w[p] + dp[i]; vx[i] = vx[p] - w[i] * dy; vy[i] = vy[p] + w[i] * dx;
      A[i] = R.I0[i] + m * (dx * dx + dy * dy); Bx[i] = -m * dy; By[i] = m * dx; Cx[i] = Cy[i] = m; Cc[i] = 0;
      const Fx = m * air[i] * ((wind ? wind(x[i], y[i], i) : 0) - vx[i]) + fx[i], Fy = -m * air[i] * vy[i] + fy[i], cw = m * w[i] * w[i]; b0[i] = -(dx * Fy - dy * Fx); b1[i] = -cw * dx - Fx; b2[i] = -cw * dy - Fy;
      if (R.grip === i) { const M = R.gm; A[i] += M * (dx * dx + dy * dy); Bx[i] -= M * dy; By[i] += M * dx; Cx[i] += M; Cy[i] += M; }   // the finger that holds it has its own weight
    }
    for (let i = n - 1; i > 0; i--) {
      if (role[i] === 2 || (only && !only[i])) continue;
      const p = par[i], g = p ? par[p] : 0, dx = p ? x[p] - x[g] : 0, dy = p ? y[p] - y[g] : 0, wp = w[p] * w[p], cx = -wp * dx, cy = -wp * dy;   // where this joint is on the bone before it
      let a0 = A[i], bx = Bx[i], by = By[i], cxx = Cx[i], cxy = Cc[i], cyy = Cy[i], f0 = b0[i], f1 = b1[i], f2 = b2[i];
      if (role[i] === 0) { const d = D[i] = a0 + dt * c[i] + dt * dt * k[i], t = q[i] = -k[i] * (ph[i] - u[i] + dt * dp[i]) - c[i] * dp[i] - f0, h = 1 / d, s = t * h; f0 += a0 * s; f1 += bx * s; f2 += by * s; const A0 = a0, X = bx, Y = by; a0 -= A0 * A0 * h; bx -= A0 * X * h; by -= A0 * Y * h; cxx -= X * X * h; cxy -= X * Y * h; cyy -= Y * Y * h; }
      f0 += bx * cx + by * cy; f1 += cxx * cx + cxy * cy; f2 += cxy * cx + cyy * cy;
      if (!p) continue;
      const c0 = bx - dy * cxx + dx * cxy, c1 = by - dy * cxy + dx * cyy; A[p] += a0 - dy * bx + dx * by - dy * c0 + dx * c1; Bx[p] += c0; By[p] += c1; Cx[p] += cxx; Cc[p] += cxy; Cy[p] += cyy; b0[p] += f0 + dx * f2 - dy * f1; b1[p] += f1; b2[p] += f2;
    }
    for (let i = 1; i < n; i++) {
      if (role[i] === 2 || (only && !only[i])) continue;
      const p = par[i], g = p ? par[p] : 0, dx = p ? x[p] - x[g] : 0, dy = p ? y[p] - y[g] : 0, wp = w[p] * w[p], X = ax[p] - aa[p] * dy - wp * dx, Y = ay[p] + aa[p] * dx - wp * dy;
      ax[i] = X; ay[i] = Y; let e = 0;
      if (role[i] === 0) { e = clamp((q[i] - A[i] * aa[p] - Bx[i] * X - By[i] * Y) / D[i], -4000, 4000); dp[i] = clamp(dp[i] + dt * e, -30, 30); ph[i] += dt * dp[i]; const l = R.bend[i], d = ph[i] - u[i]; if (d > l || d < -l) { ph[i] = u[i] + (d > 0 ? l : -l); dp[i] *= -.2; } } else { ph[i] = u[i]; dp[i] = 0; }
      aa[i] = aa[p] + e;
    }
    // where everything is after the step
    for (let i = 1; i < n; i++) { if (role[i] === 2 || (only && !only[i])) continue; const p = par[i], an = a[i] = a[p] + ph[i], s = sin(an), z = cos(an), dx = (rx[i] - rx[p]) * R.kx, dy = (ry[i] - ry[p]) * R.ky; x[i] = x[p] + z * dx - s * dy; y[i] = y[p] + s * dx + z * dy; }
  }
  /** his points follow their bones */
  function skin(R, P) {
    const C = R.cc || (R.cc = new Float32Array(R.n)), Z = R.ss || (R.ss = new Float32Array(R.n)); for (let i = 0; i < R.n; i++) { C[i] = cos(R.a[i]); Z[i] = sin(R.a[i]); }
    const kx = R.kx, ky = R.ky;
    for (let i = 0; i < P.n; i++) {
      const a = R.pa[i], b = R.pb[i], w = R.pw[i], ax = (P.x0[i] - R.rx[a]) * kx, ay = (P.y0[i] - R.ry[a]) * ky; let x = R.x[a] + C[a] * ax - Z[a] * ay, y = R.y[a] + Z[a] * ax + C[a] * ay;
      if (w < 1) { const bx = (P.x0[i] - R.rx[b]) * kx, by = (P.y0[i] - R.ry[b]) * ky; x = x * w + (1 - w) * (R.x[b] + C[b] * bx - Z[b] * by); y = y * w + (1 - w) * (R.y[b] + Z[b] * bx + C[b] * by); }
      P.x[i] = x; P.y[i] = y;
    }
  }
  /** a leg, an arm: from where it hangs to where its end must be, its length kept: what is too much bends out at the knee (side) */
  function reach(R, limb, hx, hy, ha, fx, fy, side) {
    const n = limb.length, h = R.par[limb[0]], x0 = limb.hx, y0 = limb.hy, dx = limb.dx, dy = limb.dy, L0 = hypot(dx, dy) || 1; let ex = fx - hx, ey = fy - hy, L = hypot(ex, ey) || 1; const s = L / L0;
    const rot = wrap(atan2(ey, ex) - atan2(dy, dx)), c = cos(rot), z = sin(rot), k = min(s, 1.12), bow = s < 1 ? side * sqrt(max(0, 1 - s * s)) * L0 * .52 : 0, ux = ex / L, uy = ey / L;
    for (let j = 0; j < n; j++) {
      const i = limb[j], qx = R.rx[i] - x0, qy = R.ry[i] - y0, al = (qx * dx + qy * dy) / L0, ac = (-qx * dy + qy * dx) / L0, t = clamp(al / L0, 0, 1), off = ac + bow * sin(PI * t), along = al * k;
      const x = hx + ux * along - uy * off, y = hy + uy * along + ux * off;
      R.vx[i] = 0; R.vy[i] = 0; R.x[i] = x; R.y[i] = y; R.a[i] = rot + atan2(bow * PI * cos(PI * t) / L0, k);
    }
    return { x: hx + ux * L0 * k, y: hy + uy * L0 * k };
  }

  // ================================================================ a soft thing: a net of points over the drawing that keeps its shape, falls, and gives way where it touches
  function net(P, o) {
    o = o || {};
    const wd = max(P.wd, 20), ht = max(P.ht, 20), cell = P.D / (o.cells || 3), nx = clamp(round(wd / cell), 1, 5), ny = clamp(round(ht / cell), 1, 5), n = (nx + 1) * (ny + 1);
    const N = { nx, ny, n, qx: new Float32Array(n), qy: new Float32Array(n), x: new Float32Array(n), y: new Float32Array(n), ox: new Float32Array(n), oy: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n), sx: 1, sy: 1, soft: o.soft || .3, whole: o.whole || .12, bounce: o.bounce || 0, rub: o.rub === undefined ? .5 : o.rub, damp: o.damp || .6, spin: 0, P, hit: 0, cx: P.cx, cy: P.cy, a: 0 };
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const k = j * (nx + 1) + i; N.x[k] = N.ox[k] = P.l + P.wd / 2 - wd / 2 + wd * i / nx; N.y[k] = N.oy[k] = P.t + P.ht / 2 - ht / 2 + ht * j / ny; N.qx[k] = N.x[k] - P.cx; N.qy[k] = N.y[k] - P.cy; }
    N.reg = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; N.reg.push([a, a + 1, a + nx + 1, a + nx + 2]); }
    N.reg.push(Array.from({ length: n }, (_, k) => k));
    N.reg.forEach((r) => { r.mx = r.reduce((s, k) => s + N.qx[k], 0) / r.length; r.my = r.reduce((s, k) => s + N.qy[k], 0) / r.length; });
    N.cn = new Int16Array(P.n); N.cu = new Float32Array(P.n); N.cv = new Float32Array(P.n);
    const put = (x, y) => { const u = clamp((x - (P.cx - wd / 2)) / wd, 0, 1) * nx, v = clamp((y - (P.cy - ht / 2)) / ht, 0, 1) * ny, i = min(nx - 1, floor(u)), j = min(ny - 1, floor(v)); return [j * (nx + 1) + i, u - i, v - j]; };
    for (let i = 0; i < P.n; i++) { const q = put(P.x0[i], P.y0[i]); N.cn[i] = q[0]; N.cu[i] = q[1]; N.cv[i] = q[2]; }
    // the places that can touch: the drawing's outer edge
    const pts = Array.from({ length: P.n }, (_, i) => i).sort((a, b) => P.x0[a] - P.x0[b] || P.y0[a] - P.y0[b]), cr = (a, b, c) => (P.x0[b] - P.x0[a]) * (P.y0[c] - P.y0[a]) - (P.y0[b] - P.y0[a]) * (P.x0[c] - P.x0[a]), h = [];
    for (const dir of [1, -1]) { const s = []; for (const i of dir > 0 ? pts : pts.slice().reverse()) { while (s.length > 1 && cr(s[s.length - 2], s[s.length - 1], i) <= 0) s.pop(); s.push(i); } s.pop(); h.push(...s); }
    const step = max(1, floor(h.length / 26)); N.edge = h.filter((_, i) => i % step === 0); if (!N.edge.length) N.edge = [0];
    N.at = (i) => { const k = N.cn[i], u = N.cu[i], v = N.cv[i], m = k + nx + 1; return [(N.x[k] * (1 - u) + N.x[k + 1] * u) * (1 - v) + (N.x[m] * (1 - u) + N.x[m + 1] * u) * v, (N.y[k] * (1 - u) + N.y[k + 1] * u) * (1 - v) + (N.y[m] * (1 - u) + N.y[m + 1] * u) * v]; };
    return N;
  }
  function netStep(N, dt, o) {
    const n = N.n, gy = o.gy === undefined ? G : o.gy, d = Math.exp(-N.damp * dt), fl = o.floor, l = o.left === undefined ? -1e9 : o.left, r = o.right === undefined ? 1e9 : o.right, nx = N.nx; N.hit = 0;
    for (let k = 0; k < n; k++) { N.vx[k] = N.vx[k] * d + (o.gx || 0) * dt; N.vy[k] = N.vy[k] * d + gy * dt; N.ox[k] = N.x[k]; N.oy[k] = N.y[k]; N.x[k] += N.vx[k] * dt; N.y[k] += N.vy[k] * dt; }
    if (o.hold) for (const h of o.hold) { const [i, tx, ty] = h, [x, y] = N.at(i); push(N, i, (tx - x) * .35, (ty - y) * .35); }
    for (let it = 0; it < 2; it++) {
      const m = N.reg.length;
      for (let q = 0; q < m; q++) { const R = N.reg[q], al = q === m - 1 ? N.whole : N.soft; let cx = 0, cy = 0; for (const k of R) { cx += N.x[k]; cy += N.y[k]; } cx /= R.length; cy /= R.length;
        let a = 0, b = 0; for (const k of R) { const qx = (N.qx[k] - R.mx) * N.sx, qy = (N.qy[k] - R.my) * N.sy, x = N.x[k] - cx, y = N.y[k] - cy; a += qx * x + qy * y; b += qx * y - qy * x; }
        const e = 1 / (hypot(a, b) || 1), c = a * e, s = b * e; if (q === m - 1) { N.cx = cx; N.cy = cy; N.a = atan2(b, a); }
        for (const k of R) { const qx = (N.qx[k] - R.mx) * N.sx, qy = (N.qy[k] - R.my) * N.sy; N.x[k] += al * (cx + c * qx - s * qy - N.x[k]); N.y[k] += al * (cy + s * qx + c * qy - N.y[k]); } }
      for (const i of N.edge) { const [x, y] = N.at(i); if (fl !== undefined && y > fl) { const vy = velAt(N, i, 1); if (!it && vy > N.hit) N.hit = vy; const px = velAt(N, i, 0) * dt; push(N, i, -px * N.rub, fl - y); } if (x < l) push(N, i, l - x, 0); if (x > r) push(N, i, r - x, 0); }
    }
    for (let k = 0; k < n; k++) { N.vx[k] = clamp((N.x[k] - N.ox[k]) / dt, -3000, 3000); N.vy[k] = clamp((N.y[k] - N.oy[k]) / dt, -3000, 3000); }
  }
  function velAt(N, i, y) { const k = N.cn[i], u = N.cu[i], v = N.cv[i], m = k + N.nx + 1, A = y ? N.vy : N.vx; return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[m] * (1 - u) + A[m + 1] * u) * v; }
  function push(N, i, dx, dy) { const k = N.cn[i], u = N.cu[i], v = N.cv[i], m = k + N.nx + 1, w = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v], q = 1 / (w[0] * w[0] + w[1] * w[1] + w[2] * w[2] + w[3] * w[3]); [k, k + 1, m, m + 1].forEach((j, e) => { N.x[j] += dx * w[e] * q; N.y[j] += dy * w[e] * q; }); }
  function netSkin(N, P, only) { const w = N.nx + 1; for (let i = 0; i < P.n; i++) { if (only && !only[i]) continue; const k = N.cn[i], u = N.cu[i], v = N.cv[i], m = k + w; P.x[i] = (N.x[k] * (1 - u) + N.x[k + 1] * u) * (1 - v) + (N.x[m] * (1 - u) + N.x[m + 1] * u) * v; P.y[i] = (N.y[k] * (1 - u) + N.y[k + 1] * u) * (1 - v) + (N.y[m] * (1 - u) + N.y[m + 1] * u) * v; } }
  function netKick(N, vx, vy, spin) { for (let k = 0; k < N.n; k++) { N.vx[k] += vx - (spin || 0) * (N.y[k] - N.cy); N.vy[k] += vy + (spin || 0) * (N.x[k] - N.cx); } }

  /** a spring of one number: hz swings a second, z how soon it rests */
  const spring = (hz, z) => ({ x: 0, v: 0, w: TAU * hz, z, to(goal, dt, kick) { this.v = (this.v + dt * (this.w * this.w * (goal - this.x) + (kick || 0))) / (1 + 2 * this.z * this.w * dt); this.x += this.v * dt; return this.x; } });

  // ================================================================ round lines: a wheel, a ball, an eye
  /** the circle through these points and how well it fits (0 = perfectly), how much of the way round they go (0..1) */
  function circle(P, a, b) {
    const n = b - a; if (n < 5) return null; let mx = 0, my = 0; for (let i = a; i < b; i++) { mx += P.x0[i]; my += P.y0[i]; } mx /= n; my /= n;
    let suu = 0, svv = 0, suv = 0, su = 0, sv = 0; for (let i = a; i < b; i++) { const u = P.x0[i] - mx, v = P.y0[i] - my, z = u * u + v * v; suu += u * u; svv += v * v; suv += u * v; su += u * z; sv += v * z; }
    const d = 2 * (suu * svv - suv * suv); if (abs(d) < 1e-3) return null; const uc = (svv * su - suv * sv) / d, vc = (suu * sv - suv * su) / d, r = sqrt(uc * uc + vc * vc + (suu + svv) / n), x = mx + uc, y = my + vc;
    let e = 0, seen = 0; for (let i = a; i < b; i++) { e += abs(hypot(P.x0[i] - x, P.y0[i] - y) - r); seen |= 1 << floor((atan2(P.y0[i] - y, P.x0[i] - x) / TAU + .5) * 15.99); } let k = 0; for (; seen; seen &= seen - 1) k++;
    return { x, y, r, e: e / n / r, round: k / 16, a, b };
  }
  /** all the round loops in the drawing: whole lines, and loops made on the way of a longer line */
  function loops(P, lo, hi) {
    const out = [], add = (c) => { if (c && c.r >= lo && c.r <= hi && c.e < .2 && c.round > .8) { const o = out.find((q) => q.a < c.b && c.a < q.b && P.sid[q.a] === P.sid[c.a]); if (!o) out.push(c); else if (c.e < o.e) Object.assign(o, c); } };
    for (let k = 0; k < P.m; k++) { const a = P.from[k], b = P.to[k]; add(circle(P, a, b));
      const st = 2; if (b - a > 12) for (let i = a; i < b - 6; i += st) { let back = 0; for (let j = i + 6; j < b; j++) { const l = (j - i) * P.q; if (l > TAU * hi * 1.25) break; const d = hypot(P.x0[j] - P.x0[i], P.y0[j] - P.y0[i]); if (d > lo * 1.2) back = 1; else if (back && d < max(P.q * 1.8, l * .1)) { add(circle(P, i, j + 1)); break; } } } }
    return out;
  }
  /** her child's eyes: one or two small round marks inside the figure (they blink) */
  function eyesOf(P, S) {
    const c = [];
    for (let k = 0; k < P.m; k++) { const a = P.from[k], b = P.to[k]; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = a; i < b; i++) { x0 = min(x0, P.x0[i]); y0 = min(y0, P.y0[i]); x1 = max(x1, P.x0[i]); y1 = max(y1, P.y0[i]); }
      const s = max(x1 - x0, y1 - y0); if (s > P.D * .2 || y0 > P.t + P.ht * .75) continue; const shut = hypot(P.x0[a] - P.x0[b - 1], P.y0[a] - P.y0[b - 1]) < s * .6 || s < P.D * .05; if (!shut) continue;
      const o = S.c * 2.2; let inn = 0; for (const [x, y] of [[x0 - o, y0], [x1 + o, y1], [x0, y0 - o], [x1, y1 + o]]) if (S.g[S.cell(x, y)]) inn++; if (inn < 4) continue; c.push({ k, x: (x0 + x1) / 2, y: (y0 + y1) / 2, s }); }
    let best = null; for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) { const dy = abs(c[i].y - c[j].y), dx = abs(c[i].x - c[j].x), v = dy / P.D + abs(c[i].s - c[j].s) / P.D + (c[i].y + c[j].y - 2 * P.t) / P.D * .1; if (dx > c[i].s * .8 && dy < P.D * .09 && (!best || v < best.v)) best = { v, l: [c[i], c[j]] }; }
    if (best) return best.l; if (!c.length) return []; c.sort((a, b) => a.y - b.y); return [c[0]];
  }
  function blink(P, eyes, k) { if (k <= .01) return; for (const e of eyes) { const a = P.from[e.k], b = P.to[e.k]; let y = 0; for (let i = a; i < b; i++) y += P.y[i]; y /= b - a; for (let i = a; i < b; i++) P.y[i] = y + (P.y[i] - y) * (1 - .92 * k); } }

  // ================================================================ the world: its floor, its wind, what flies about in it
  const Z = X.world = { w: 1280, h: 800, floor: 726, t: 0, all: [], bits: [], still: [], r: dice(7) };
  /** the wind blows from the left in gusts that travel over the screen (px/s): a leaf on the right feels it later */
  Z.wind = (x, k) => { const u = Z.t - x / 700, s = floor(u / 5.2), f = u / 5.2 - s, h = (Math.imul((s + 11) * 2654435761 | 0, 1597334677) >>> 0) / 4294967296, gust = (h > .25 ? .5 + h : 0) * sin(PI * min(1, f * 1.8)) ** 2; return (k || 1) * (34 + 26 * sin(u * 1.1) + 18 * sin(u * 2.7 + 1.3) + 10 * sin(u * 6.1 + .4) + 210 * gust); };
  /** «this one has just bounced, that hard»: whoever makes the sounds listens in X.ear */
  X.snd = (b, k, v) => { if (X.ear && !b.gone) try { X.ear(b, k, v || 0); } catch (e) { if (X.onErr) X.onErr(e); } };
  const bit = X.bit = (o) => { if (Z.bits.length > 170) Z.bits.shift(); o.t = 0; Z.bits.push(o); return o; };
  /** what a thing breathes out: warm, so it rises, slows down in the air, grows and is gone */
  X.puff = (x, y, vx, vy, r, k) => bit({ k: "smoke", x, y, vx, vy, r: r || 9, gr: 26 + Z.r() * 20, up: 70, slow: 1.6, max: 1.2 + Z.r() * .9, a: k || .34, c: "g" });
  X.steam = (x, y, vx, vy, r) => bit({ k: "smoke", x, y, vx, vy, r: r || 9, gr: 20 + Z.r() * 14, up: 46, slow: 1.2, max: 1.4 + Z.r() * 1, a: .3, c: "w" });
  X.dust = (x, y, n, v) => { for (let i = 0; i < (n || 5); i++) bit({ k: "smoke", x: x + (Z.r() - .5) * 16, y: y - 3, vx: (Z.r() - .5) * (v || 130), vy: -Z.r() * 50, r: 3 + Z.r() * 4, gr: 22, up: 20, slow: 3, max: .5 + Z.r() * .35, a: .3, c: "s" }); };
  X.flame = (x, y, vx, vy, r) => bit({ k: "smoke", x, y, vx, vy, r: r || 10, gr: -14, up: 120, slow: 1.4, max: .32 + Z.r() * .25, a: .85, c: Z.r() < .4 ? "y" : "o", add: true });
  X.bubble = (x, y, r) => bit({ k: "bubble", x, y, vx: 0, vy: -30, r: r || 3 + Z.r() * 6, up: 90, slow: 2.2, max: 1.6 + Z.r() * 1.4, a: .7, ph: Z.r() * TAU });
  X.drop = (x, y, vx, vy, to) => bit({ k: "drop", x, y, vx: vx || 0, vy: vy || 0, r: 2.4, max: 4, a: .8, floor: to });
  X.glint = (x, y, h, v) => { if (X.spark) X.spark(x, y, h, v); };
  function bitsStep(dt) {
    let k = 0;
    for (const p of Z.bits) {
      p.t += dt; if (p.t >= p.max) continue;
      if (p.k === "smoke") { const s = 1 / (1 + p.slow * dt); p.vx = p.vx * s + Z.wind(p.x, .5) * (1 - s); p.vy = p.vy * s - p.up * dt; p.r = max(1, p.r + p.gr * dt); }
      else if (p.k === "bubble") { p.vy = (p.vy - p.up * dt) / (1 + p.slow * dt); p.vx = 22 * cos(p.t * 5 + p.ph); }
      else { p.vy += G * .8 * dt; if (p.y > p.floor && !p.wet) { p.wet = true; p.max = min(p.max, p.t + .28); p.vy = -110 - Z.r() * 90; p.vx = (Z.r() - .5) * 190; p.floor = 1e9; p.r *= .7; } }
      p.x += p.vx * dt; p.y += p.vy * dt; Z.bits[k++] = p;
    }
    Z.bits.length = k;
  }

  // ================================================================ beings
  let last = 0, on = false, cv = null, g = null, dpr = 1, soft = {}, quality = 2, slowN = 0, fastN = 0, uid = 0;
  /** who lives in these lines: its way of life (living-ways.js); a drawing that hasn't what that way needs (a cat with no legs) lives in the way after it */
  function born(strokes, what) {
    const P = points(strokes); if (P.n < 2 || P.D < 12) return null;
    const id = what && what.id || "thing", fam = what && what.fam || "jelly", b = { n: ++uid, id, fam, way: "", P, w: P.w[0] || 7, t: 0, m: 1, r: dice(uid * 7919 + P.n), alpha: 1, eyes: [], shut: 0, next: 2, held: null, back: null, front: null, leave: false, gone: false, life: X.LIFE, glow: 1, strokes };
    b.S = solid(P); let way = fam;
    for (let i = 0; i < 5 && !b.way; i++) { const f = X.WAYS[way] || X.WAYS.jelly; let r = null; try { r = f(b); } catch (e) { X.S.err = String(e && e.message || e).slice(0, 80); b.step = b.skin = null; r = "jelly"; if (X.onErr) X.onErr(e); } if (r === true) b.way = way; else way = r || "jelly"; }
    if (!b.way || !b.step) return null;
    return b;
  }
  /** its first second: it wakes where it was drawn (a stretch, a shiver) before the laws take it: whoever wants to draw on can */
  const WAKE = X.WAKE = .95;
  function lids(b, dt) { if (!b.eyes.length && !b.lids) return; b.next -= dt; if (b.next < 0) { b.shut += dt / .085; if (b.shut >= 2) { b.shut = 0; b.next = 1.4 + b.r() * 3.6; } } }
  function stepOne(b, dt) {
    if (b.grow && !b.out && X.growing && X.growing(b, dt)) return;   // (a thing of hers is still being drawn: build 94, living-hand.js)
    if (b.penTill && b.t >= WAKE && !b.out) { if (Z.t < b.penTill && !b.wanted && !b.leave) { lids(b, dt); return; } b.penTill = 0; }   // (it holds still while she draws on it, then it gets up with all of it)
    b.t += dt; if (b.out) { b.alpha = max(0, b.alpha - dt / (b.fade || .32)); if (b.alpha <= 0) b.gone = true; return; }
    lids(b, dt);
    if (b.t > WAKE) b.step(dt, b.t - WAKE);
  }
  /** a line is a string, not dust: where two places of it moved apart more than it can give, its neighbours come along (a hip, a blade that crosses another) */
  function mend(P) {
    if (!P.gap) { P.gap = new Float32Array(P.n); for (let i = 0; i < P.n - 1; i++) P.gap[i] = P.sid[i] === P.sid[i + 1] ? hypot(P.x0[i + 1] - P.x0[i], P.y0[i + 1] - P.y0[i]) * 1.7 + 4 : 0; }
    const { x, y, gap, cut } = P; let any = false;
    for (let k = 0; k < 4; k++) { if (k && !any) return; any = false; const back = k & 1; for (let j = 0; j < P.n - 1; j++) { const i = back ? P.n - 2 - j : j, l = gap[i]; if (!l || (cut && cut[i])) continue; const dx = x[i + 1] - x[i], dy = y[i + 1] - y[i], d2 = dx * dx + dy * dy; if (d2 <= l * l) continue; any = true; const f = (1 - l / sqrt(d2)) * .5; x[i] += dx * f; y[i] += dy * f; x[i + 1] -= dx * f; y[i + 1] -= dy * f; } }
  }
  function place(b) {
    const P = b.P;
    if (b.t <= WAKE) {
      const u = b.t / WAKE, k = sin(PI * min(1, u * 1.15)) * .06, z = 1 + k, s = 1 - k * .7, q = sin(u * 40) * .012 * sin(PI * u), y1 = P.b;
      for (let i = 0; i < P.n; i++) { const dx = P.x0[i] - P.cx, dy = P.y0[i] - y1; P.x[i] = P.cx + dx * s + dy * q; P.y[i] = y1 + dy * z; }
    } else { b.skin(); mend(P); }
    if (b.eyes.length) blink(P, b.eyes, b.shut <= 1 ? b.shut : 2 - b.shut);
    if (b.more && X.hung) X.hung(b, clamp(Z.t - (b.moreAt === undefined ? Z.t : b.moreAt), 0, .1)); b.moreAt = Z.t;
  }
  function step(dt) {
    Z.t += dt;
    let gone = false; for (const b of Z.all) { try { stepOne(b, dt); } catch (e) { b.gone = true; X.S.err = String(e && e.message || e).slice(0, 80); if (X.onErr) X.onErr(e); } gone = gone || b.gone; }
    if (gone) Z.all = Z.all.filter((b) => !b.gone);
    bitsStep(dt);
  }

  // ================================================================ on the screen
  const COL = Array.from({ length: HUES }, (_, i) => "hsl(" + ((i + .5) * 360 / HUES).toFixed(0) + ",100%,64%)"), GLOW = COL.map((c) => c.replace("hsl", "hsla").replace("64%)", "62%,.16)"));
  function trace(q, P, l) { const end = P.show === undefined ? 1e9 : P.show - 1; for (let j = 0; j < l.length; j += 3) { if (P.hide[l[j + 2]] || l[j] >= end) continue; const z = min(l[j + 1], end); q.moveTo(P.x[l[j]], P.y[l[j]]); for (let i = l[j] + 1; i <= z; i++) q.lineTo(P.x[i], P.y[i]); } }
  function paint(q, b) {
    const P = b.P, w = b.w, C = b.more && X.hungTrace ? b.byHue : null; q.globalAlpha = b.alpha; q.lineJoin = "round"; if (C) X.hungBack(q, b);   // (C: the lines she added hang on it: painted in the very strokes of his, build 94)
    // over her bright eyes: a dark edge under the lines, so that they are seen
    if (b.dark > .02) { q.globalAlpha = b.alpha * b.dark * .5; q.strokeStyle = "#04211f"; q.lineCap = "round"; q.lineWidth = w * 2.5; q.beginPath(); trace(q, P, P.core); if (C) X.hungTrace(q, b, -1); q.stroke(); q.globalAlpha = b.alpha; }
    const all = (T) => { for (let h = 0; h < HUES; h++) { const hers = C && C[h].length; if (!P.runs[h].length && !hers) continue; q.strokeStyle = T[h]; q.beginPath(); trace(q, P, P.runs[h]); if (hers) X.hungTrace(q, b, h); q.stroke(); } };
    if (quality > 1) { q.lineCap = "butt"; q.lineWidth = w * 3.4; all(GLOW); } q.lineCap = "round"; q.lineWidth = w; all(COL);
    q.strokeStyle = "rgba(255,255,255,.8)"; q.lineWidth = max(1.2, w * .3); q.beginPath(); trace(q, P, P.core); if (C) X.hungTrace(q, b, -1); q.stroke(); q.globalAlpha = 1;
  }
  const TINT = { g: "196,204,214", w: "226,240,250", s: "206,186,150", o: "255,140,40", y: "255,214,90", b: "120,200,255", l: "150,190,190" };
  function blob(c) { if (soft[c]) return soft[c]; if (typeof document === "undefined") return null; const s = document.createElement("canvas"); s.width = s.height = 64; const q = s.getContext("2d"), r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(" + TINT[c] + ",1)"); r.addColorStop(.45, "rgba(" + TINT[c] + ",.5)"); r.addColorStop(1, "rgba(" + TINT[c] + ",0)"); q.fillStyle = r; q.fillRect(0, 0, 64, 64); return (soft[c] = s); }
  X.blob = blob;
  function bitsPaint(q, front) {
    for (const p of Z.bits) { const u = p.t / p.max, al = p.a * (u < .12 ? u / .12 : 1 - (u - .12) / .88); if (al <= 0) continue; q.globalAlpha = al;
      if (p.k === "smoke") { const s = blob(p.c); if (!s) continue; if (p.add) q.globalCompositeOperation = "lighter"; q.drawImage(s, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); if (p.add) q.globalCompositeOperation = "source-over"; }
      else if (p.k === "bubble") { q.strokeStyle = "rgba(170,225,255,.9)"; q.lineWidth = 1.6; q.beginPath(); q.arc(p.x, p.y, p.r, 0, TAU); q.stroke(); q.beginPath(); q.arc(p.x - p.r * .35, p.y - p.r * .35, p.r * .22, 0, TAU); q.stroke(); }
      else { q.strokeStyle = "rgba(130,205,255,1)"; q.lineWidth = p.r; q.lineCap = "round"; q.beginPath(); q.moveTo(p.x, p.y); q.lineTo(p.x - p.vx * .018, p.y - clamp(p.vy, -300, 700) * .018); q.stroke(); } }
    q.globalAlpha = 1;
  }
  /** a pool of light on the floor under what stands or passes over it */
  X.light = (q, x, y, r, a) => { const s = blob("l"); if (!s || a <= 0) return; q.globalAlpha = a; q.drawImage(s, x - r, y - r * .11, r * 2, r * .22); q.globalAlpha = 1; };
  /** one that breaks while it is drawn (or is nowhere any more) goes, alone: the others live on, and her face under them */
  const lost = (b, e) => { b.gone = true; X.S.err = String(e && e.message || e).slice(0, 80); if (X.onErr) X.onErr(e); };
  function draw(q) {
    for (const b of Z.all) { if (b.gone) continue; q.save(); try { place(b); if (!isFinite(b.P.x[0] + b.P.y[b.P.n - 1])) throw new Error("nowhere: " + b.id + " " + b.way); if (b.back) { q.globalAlpha = b.alpha; b.back(q); } } catch (e) { lost(b, e); } q.restore(); }
    bitsPaint(q); for (const b of Z.all) { if (b.gone) continue; q.save(); try { paint(q, b); if (b.front) { q.globalAlpha = b.alpha; b.front(q); } } catch (e) { lost(b, e); } q.restore(); }
    if (X.tipPaint) { q.save(); X.tipPaint(q); q.restore(); }
  }
  function fit() { if (!cv) return; dpr = min(1.5, W.devicePixelRatio || 1); Z.w = W.innerWidth; Z.h = W.innerHeight; cv.width = round(Z.w * dpr); cv.height = round(Z.h * dpr); g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); Z.floor = Z.h - max(66, Z.h * .085); }
  /** (the sheet is ~9 MB: it is there only while something is on it) */
  function screen() { if (typeof document === "undefined") return; if (cv) { if (!cv.width) fit(); return; } cv = document.createElement("canvas"); cv.id = "living"; cv.setAttribute("aria-hidden", "true"); (document.getElementById("inkfx") || {}).parentNode ? document.body.insertBefore(cv, document.getElementById("inkfx")) : document.body.appendChild(cv); fit(); W.addEventListener("resize", () => { if (cv.width) fit(); }); }
  let left = 0, broke = 0;
  function frame(now) {
    if (!on) return; try { turn(now); } catch (e) { if (X.onErr) X.onErr(e); if (++broke > 20) { broke = 0; Z.all = []; Z.bits = []; } }   // nothing here may stand still over her face
    if (Z.all.length || Z.bits.length) { W.requestAnimationFrame(frame); return; }
    on = false; X.busy = false; cv.style.display = "none"; cv.width = cv.height = 0; if (X.onEmpty) X.onEmpty();
  }
  function turn(now) {
    const dt = clamp((now - last) / 1000, .001, .05), t0 = performance.now(); last = now; left += dt; let k = 0; while (left >= DT && k++ < 7) { step(DT); left -= DT; } if (left > DT) left = 0;
    for (const b of Z.all) if (b.t > b.life && !b.leave && !b.held && !b.out) { if (X.bye) X.bye(b); else { b.leave = true; b.bye = b.t; } }
    if (X.tick) try { X.tick(dt); } catch (e) {}
    for (const b of Z.all) if (b.leave && b.t > (b.bye || 0) + 20) b.gone = true;   // on its way out for 20 s: out
    if (Z.all.some((b) => b.gone)) Z.all = Z.all.filter((b) => !b.gone);
    g.clearRect(0, 0, Z.w, Z.h); draw(g); X.busy = Z.all.length > 0;
    // a tablet that can't keep up loses the soft glow first, never the movement
    const ms = performance.now() - t0; X.S.frames++; X.S.ms += (ms - X.S.ms) * .05; if (now - (frame.was || now) > 40) slowN++; else fastN++; frame.was = now; if (slowN + fastN >= 60) { if (slowN > 24 && quality > 1) { quality = 1; X.S.slow++; } slowN = fastN = 0; }
  }
  function run() { screen(); if (!cv || on) return; on = true; if (X.S.slow < 3) quality = 2; cv.style.display = "block"; last = performance.now(); frame.was = 0; W.requestAnimationFrame(frame); }

  /** it wakes. what = {id, fam} (what.js) */
  X.wake = (strokes, what, b0, grow) => { if (typeof document !== "undefined") screen(); const b = b0 || born(strokes, what); if (!b) return null; if (grow) { b.grow = grow; b.P.show = 0; } Z.all.push(b); for (let k = 0; k < 9 && Z.all.filter((q) => !q.leave && !q.gone && !q.out).length > X.MAX; k++) { const o = Z.all.find((q) => !q.leave && !q.gone && !q.out); if (X.bye) X.bye(o); else { o.leave = true; o.bye = o.t; } } X.busy = true; X.S.n++; X.S.ways[b.way] = (X.S.ways[b.way] || 0) + 1; X.S.last = b.id + ">" + b.way; if (!grow) X.snd(b, "wake", 1); if (typeof document !== "undefined") { if (!X.hush) { place(b); draw(g); } run(); } return b; };
  /** which being is under the finger (its nearest line, 34 px) */
  X.at = (x, y, far) => { let best = null, d0 = far || 34; for (const b of Z.all) { if (b.leave || b.out || b.gone) continue; const P = b.P, n = P.show === undefined ? P.n : P.show; for (let i = 0; i < n; i += 2) { const d = hypot(P.x[i] - x, P.y[i] - y); if (d < d0) { d0 = d; best = { b, i, d }; } } if (b.more && X.hungAt) { const h = X.hungAt(b, x, y, d0); if (h) { d0 = h.d; best = { b, i: h.i, d: h.d }; } } } return best; };
  X.paint = () => { X.busy = Z.all.length > 0; if (g) { g.clearRect(0, 0, Z.w, Z.h); draw(g); } };
  X.clear = () => { Z.all = []; Z.bits = []; X.busy = false; if (g) g.clearRect(0, 0, Z.w, Z.h); };
  X.lib = { PI, TAU, G, DT, clamp, lerp, ease, wrap, dice, hypot, points, solid, feet, cutOff, middle, bones, rest, limber, move, sway, skin, reach, net, netStep, netSkin, netKick, push, velAt, spring, circle, loops, eyesOf, blink, box, runs, blob };
  X.pen = { HUES, COL, GLOW, soft: () => quality > 1 };   // his pen, for the lines she adds (living-hand.js)
  X.step = step; X.draw = draw; X.born = born; X.place = place; X.screen = screen;
  // a finger on a living thing is that thing's alone (living-hand.js). This file comes before everybody who listens to her glass: a child who drums on a car
  // never makes her silent, a cat that is held up is no long press for a meeting
  if (typeof W.addEventListener === "function") for (const k of ["pointerdown", "pointermove", "pointerup", "pointercancel", "click"]) W.addEventListener(k, (e) => { if (X.finger && X.finger(k, e)) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); } }, true);
})(typeof window !== "undefined" ? window : globalThis);
