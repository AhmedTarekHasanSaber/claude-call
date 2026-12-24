// Farida build 90: how the rest lives (living.js has the laws, living-ways.js what stands, rolls and walks): what crawls, flies, swims, floats, burns, shines.
// Each one finds its parts in HIS lines (the wings, the rotor, the string, the hands of the clock); what isn't there and must be, she lends it, of light.
(function (W) {
  "use strict";
  const X = W.FaridaLiving; if (!X) return;
  const L = X.lib, Z = X.world, Y = X.WAYS, { PI, TAU, G, clamp, lerp, ease, wrap, hypot, solid, middle, bones, limber, sway, skin, reach, spring, circle, loops, eyesOf } = L;
  const { sin, cos, abs, min, max, sqrt, atan2, sign, floor, round, exp } = Math;

  // ================================================================ what more than one way needs
  const take = (b, x, y) => { const c = cos(b.a), s = sin(b.a), dx = x - b.x, dy = y - b.y; return { x, y, tx: x, ty: y, vx: 0, vy: 0, gx: c * dx + s * dy, gy: -s * dx + c * dy }; };
  /** what a finger does to a thing that is in one place: it can be held (it hangs from there and swings), thrown, poked */
  function hands(b, tap) { b.grab = (x, y) => take(b, x, y); b.free = (h) => { b.vx = clamp(h.vx, -900, 900); b.vy = clamp(h.vy, -900, 900); }; b.tap = tap || (() => {}); }
  /** what has no bones still gives way: its far parts come after its middle when it speeds up, stops or turns (two springs), and it squashes (a third) */
  function giving(b, hz, z, k) {
    const h = spring(hz, z), v = spring(hz * 1.3, z), q = spring(hz * 1.8, z * 1.2); let px = null, py = 0;
    return b.give = { h, v, q, step(dt, vx, vy, press) { if (px === null) { px = vx; py = vy; } const ax = clamp((vx - px) / dt, -5000, 5000), ay = clamp((vy - py) / dt, -5000, 5000); px = vx; py = vy; h.to(0, dt, -ax * k * .01); v.to(0, dt, -ay * k * .01); q.to(press || 0, dt); h.x = clamp(h.x, -.3, .3); v.x = clamp(v.x, -.3, .3); q.x = clamp(q.x, -.3, .35); } };
  }
  /** every point of it: as he drew it about (cx, cy), moved by its own life (f), giving way, turned to where it looks (m), leaned (a) and put in its place */
  function pose(b, f, all) {
    const P = b.P, c = cos(b.a), s = sin(b.a), hw = max(20, P.wd / 2), hh = max(20, P.ht / 2), g = b.give, q = [0, 0, true], cx = b.cx, cy = b.cy;
    for (let i = 0; i < P.n; i++) {
      q[0] = P.x0[i] - cx; q[1] = P.y0[i] - cy; if (f) f(q, i); let x = q[0], y = q[1];
      if (g) { const u = x / hw, v = y / hh; x = x * (1 + g.q.x) + g.h.x * hh * (v * v * .6 + v * .5) * b.m; y = y * (1 - g.q.x) + g.v.x * hw * u * u; }
      x *= b.m; P.x[i] = b.x + c * x - s * y; P.y[i] = b.y + s * x + c * y;
    }
  }
  /** a point of the drawing (as drawn) on the screen now */
  const spot = (b, x, y) => { const c = cos(b.a), s = sin(b.a), dx = (x - b.cx) * b.m, dy = y - b.cy; return [b.x + c * dx - s * dy, b.y + s * dx + c * dy]; };
  /** it turns round like a leaf of paper */
  function turning(b, T) { let u = 0, m0 = 1; return { now: () => u > 0, go: () => { if (!u) { u = .001; m0 = b.m < 0 ? -1 : 1; } }, step(dt) { if (!u) return; u += dt / (T || .5); b.m = m0 * cos(PI * ease(min(1, u))); if (abs(b.m) < .05) b.m = b.m < 0 ? -.05 : .05; if (u >= 1) { b.m = -m0; u = 0; } } }; }
  /** a place it wants to be at: another one each time it gets there or gets bored; when it must leave, out of the screen the way it looks */
  function wish(b, o) {
    const P = b.P, hw = min(P.wd / 2, Z.w * .3), w = { x: 0, y: 0, t: 0, new() { const lo = o.top + P.ht / 2, hi = max(lo + 10, o.low() - P.ht / 2); let x = 0, k = 0; do { x = lerp(hw + 16, Z.w - hw - 16, b.r()); } while (abs(x - b.x) < Z.w * .22 && ++k < 12); if (k > 11) x = b.x < Z.w / 2 ? Z.w - hw - 16 : hw + 16; w.x = x; w.y = lerp(lo, hi, b.r()); w.t = (o.t || 4) * (.7 + b.r() * .8); }, step(dt) { w.t -= dt; if (b.leave) { if (!w.out) { w.out = true; w.x = (o.face ? o.face() : b.vx) >= 0 ? Z.w + P.wd * 1.2 : -P.wd * 1.2; w.y = b.y - 60; } if (b.x < -P.wd || b.x > Z.w + P.wd || b.y < -P.ht * 1.2 || b.t > b.bye + 12) b.gone = true; return; } if (w.t < 0 || hypot(w.x - b.x, w.y - b.y) < (o.near || 40)) w.new(); } };
    w.new(); return w;
  }
  /** small round marks and rings of a drawing that are not its outline */
  const boxOf = (P, k) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = P.from[k]; i < P.to[k]; i++) { x0 = min(x0, P.x0[i]); x1 = max(x1, P.x0[i]); y0 = min(y0, P.y0[i]); y1 = max(y1, P.y0[i]); } return { k, x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, x: (x0 + x1) / 2, y: (y0 + y1) / 2 }; };
  const boxes = (P) => P.from.map((_, k) => boxOf(P, k));
  /** more lines, of light, lent to a drawing that lacks a part: it is cut into points again */
  function lend(b, lines) { b.strokes = b.strokes.concat(lines.map((pts, i) => ({ by: "her", w: b.w * .8, h0: 40 + i * 120, pts }))); const P = b.P = L.points(b.strokes); b.S = solid(P); b.lent = true; return P; }
  const arcLine = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
  /** which way it looks: where its eye is, else where its body is thickest */
  function looks(b) { const f = faces(b); b.look = Object.assign(b.look || {}, { face: f }); return f; }
  function faces(b) { const P = b.P, S = b.S, e = b.eyes; if (e.length && abs(e[0].x - P.cx) > P.wd * .08) return sign(e[0].x - P.cx); let sx = 0, n = 0; for (let i = 0; i < S.g.length; i++) if (S.g[i]) { const w = S.thick[i]; sx += (S.ox + (i % S.nx + .5) * S.c) * w; n += w; } const d = sx / max(1, n) - P.cx; return abs(d) < P.wd * .015 ? 1 : sign(d); }
  /** thrown out of the screen it comes back: nothing of his is lost behind an edge */
  const inside = (b) => { if (b.leave || b.held) return; const w = min(b.P.wd * .35, Z.w * .4), h = min(b.P.ht * .3, Z.h * .3); if (b.x < w) { b.x = w; b.vx = abs(b.vx) * .5; } if (b.x > Z.w - w) { b.x = Z.w - w; b.vx = -abs(b.vx) * .5; } if (b.y < h) { b.y = h; b.vy = abs(b.vy) * .3; } };
  const glow = (q, c, x, y, r, a) => { const s = L.blob(c); if (!s || a <= 0) return; const o = q.globalAlpha; q.globalAlpha = o * a; q.globalCompositeOperation = "lighter"; q.drawImage(s, x - r, y - r, r * 2, r * 2); q.globalCompositeOperation = "source-over"; q.globalAlpha = o; };
  const put = (b) => { b.cx = b.P.cx; b.cy = b.P.cy; b.x = b.cx; b.y = b.cy; b.a = b.vx = b.vy = b.va = 0; b.m = 1; b.rho = max(24, b.P.D * .3); };
  const hold = (b, dt) => { X.hang(b, dt); };

  // ================================================================ a snake, a worm, a line: the body goes where the head went
  /** its middle line is found first (the longest way through the drawing); then the head draws a winding track and every piece of the body passes over the
   *  same places after it, as a snake does: nothing slides sideways */
  Y.crawl = (b) => {
    const P = b.P, S = b.S; b.eyes = eyesOf(P, S);
    const far = (from) => { const { g, nx } = S, d = new Float32Array(g.length).fill(-1), q = [from]; d[from] = 0; let e = from; for (let h = 0; h < q.length; h++) { const i = q[h]; if (d[i] > d[e]) e = i; for (const j of [i - 1, i + 1, i - nx, i + nx, i - nx - 1, i - nx + 1, i + nx - 1, i + nx + 1]) if (g[j] && d[j] < 0) { d[j] = d[i] + 1; q.push(j); } } return { e, d }; };
    let s0 = S.cell(P.x0[0], P.y0[0]); const a = far(s0), z = far(a.e); let i = z.e; const line = []; while (i !== a.e) { line.push([S.ox + (i % S.nx + .5) * S.c, S.oy + ((i / S.nx | 0) + .5) * S.c]); let n = -1; for (const j of [i - 1, i + 1, i - S.nx, i + S.nx, i - S.nx - 1, i - S.nx + 1, i + S.nx - 1, i + S.nx + 1]) if (S.g[j] && z.d[j] === z.d[i] - 1) { if (n < 0 || S.thick[j] > S.thick[n]) n = j; } if (n < 0) break; i = n; }
    if (line.length < 6) return "jelly";
    // smooth it, a place every 7 px
    for (let k = 0; k < 6; k++) for (let j = 1; j < line.length - 1; j++) { line[j][0] = (line[j - 1][0] + line[j][0] * 2 + line[j + 1][0]) / 4; line[j][1] = (line[j - 1][1] + line[j][1] * 2 + line[j + 1][1]) / 4; }
    const step = 7, T = []; let need = 0; for (let j = 1; j < line.length; j++) { const [ax, ay] = line[j - 1], [bx, by] = line[j], l = hypot(bx - ax, by - ay); while (need <= l) { T.push([ax + (bx - ax) * need / l, ay + (by - ay) * need / l]); need += step; } need -= l; } if (T.length < 5) return "jelly";
    // the head: where its eyes are, else the thicker end, else where he began
    const end = (p) => { let t = 0; for (let k = 0; k < min(6, T.length); k++) { const q = p ? T[T.length - 1 - k] : T[k]; t += S.thick[S.cell(q[0], q[1])]; } return t; }, near = (q) => (b.eyes.length ? -hypot(b.eyes[0].x - q[0], b.eyes[0].y - q[1]) : 0); const d0 = near(T[0]) - near(T[T.length - 1]) + (end(0) - end(1)) * .5 + (b.eyes.length ? 0 : (hypot(T[0][0] - P.x0[0], T[0][1] - P.y0[0]) < hypot(T[T.length - 1][0] - P.x0[0], T[T.length - 1][1] - P.y0[0]) ? .5 : -.5)); if (d0 < 0) T.reverse();
    const len = (T.length - 1) * step, A = new Float32Array(P.n), O = new Float32Array(P.n), dir = (k) => { const p = T[max(0, k - 2)], q = T[min(T.length - 1, k + 2)], l = hypot(p[0] - q[0], p[1] - q[1]) || 1; return [(p[0] - q[0]) / l, (p[1] - q[1]) / l]; };
    for (let j = 0; j < P.n; j++) { let k = 0, m = 1e9; for (let q = 0; q < T.length; q++) { const d = (T[q][0] - P.x0[j]) ** 2 + (T[q][1] - P.y0[j]) ** 2; if (d < m) { m = d; k = q; } } const [tx, ty] = dir(k), dx = P.x0[j] - T[k][0], dy = P.y0[j] - T[k][1]; A[j] = k * step - (dx * tx + dy * ty); O[j] = dx * -ty + dy * tx; }
    // the track: places 7 px apart, the newest first in time at the end
    const track = T.slice().reverse(); let more = 0, hx = T[0][0], hy = T[0][1], th = atan2(...dir(0).slice().reverse()), head = th, s = 0, v = 0, want = th, wt = 0, fright = 0, tongue = 0, tt = 1.5; const V = clamp(len * .32, 46, 130), lam = clamp(len * .55, 90, 260), bend = clamp(len / 300, .5, 1) * .95, F = max(6, S.thick.reduce((q, x) => max(q, x), 0));
    b.info = "len" + round(len); const at = (d) => { const e = track.length - 1 - (d - more) / step; if (e >= track.length - 1) { const o = (e - track.length + 1) * step; return [hx + cos(head) * o, hy + sin(head) * o, head]; } const k = clamp(floor(e), 0, track.length - 2), u = clamp(e - k, 0, 1), p = track[k], q = track[k + 1], n = track[min(track.length - 1, k + 2)], l = track[max(0, k - 1)]; return [lerp(p[0], q[0], u), lerp(p[1], q[1], u), atan2(lerp(q[1] - l[1], n[1] - p[1], u), lerp(q[0] - l[0], n[0] - p[0], u))]; };
    b.step = (dt, t) => {
      const h = b.held; fright = max(0, fright - dt); tongue = max(0, tongue - dt); tt -= dt; if (tt < 0) { tt = 1.2 + b.r() * 2.6; tongue = .5; X.snd(b, "tongue", 1); }
      if (h) { const dx = h.tx - hx, dy = h.ty - hy, d = hypot(dx, dy); v += (clamp(d * 7, 0, 900) - v) * min(1, dt * 12); if (d > 5) head += clamp(wrap(atan2(dy, dx) - head), -14 * dt, 14 * dt); if (d < 5) v = 0; }
      else { const rest = sin(t * .5 - .6) > .88 && !b.leave && !fright; v += ((rest ? 0 : V * (fright ? 2.4 : 1) * (b.leave ? 1.8 : 1)) - v) * min(1, dt * 3); wt -= dt; const mx = 60, my = 70;
        if (b.leave) { want = hx < Z.w / 2 ? PI : 0; if (b.t > b.bye + 14 || track.slice(-T.length).every((p) => p[0] < -8 || p[0] > Z.w + 8)) b.gone = true; } else if (hx < mx || hx > Z.w - mx || hy < my || hy > Z.floor - 12) { want = atan2(lerp(Z.h * .3, Z.h * .7, b.r()) - hy, lerp(Z.w * .25, Z.w * .75, b.r()) - hx); wt = 1.6; } else if (wt < 0) { want = th + (b.r() - .5) * 2.4; wt = 1.5 + b.r() * 2.5; }
        { const q = 1.7 * max(1, v / V) * dt; th += clamp(wrap(want - th), -q, q); } head += wrap(th + bend * cos(TAU * s / lam) - head) * min(1, dt * 9); }
      s += v * dt; hx += cos(head) * v * dt; hy += sin(head) * v * dt; more += v * dt; while (more >= step) { more -= step; track.push([hx - cos(head) * more, hy - sin(head) * more]); if (track.length > T.length + 260) track.splice(0, 120); }
      b.x = hx; b.y = hy;
    };
    b.skin = () => { const w = b.t * 5; for (let j = 0; j < P.n; j++) { const [x, y, an] = at(A[j]), o = O[j] * (1 + .05 * sin(w - A[j] * .05)); P.x[j] = x - sin(an) * o; P.y[j] = y + cos(an) * o; } };
    b.front = (q) => { if (tongue <= 0 || b.id !== "snake") return; const k = sin(PI * tongue / .5), l = F * 1.5 * k + 6 * k, [x, y] = at(-F * .7), c = cos(head), z = sin(head), w = sin(b.t * 50) * 2.4; q.strokeStyle = "#ff4f6d"; q.lineWidth = 2.4; q.lineCap = "round"; q.beginPath(); q.moveTo(x, y); q.lineTo(x + c * l, y + z * l); for (const e of [-1, 1]) { q.moveTo(x + c * l, y + z * l); q.lineTo(x + c * l * 1.5 - z * (e * 5 + w), y + z * l * 1.5 + c * (e * 5 + w)); } q.stroke(); };
    b.tap = (x, y) => { fright = 2.2; want = th = atan2(hy - y, hx - x) + (b.r() - .5); wt = 2; tongue = .5; }; b.grab = (x, y) => ({ tx: x, ty: y }); b.free = () => { fright = 1; }; return true;
  };

  // ================================================================ a spider, an ant, a crab: seen from above, each foot stays where it is till it steps
  Y.bugs = (b) => {
    const P = b.P, S = b.S, m = middle(S); if (m.i < 0) return "jelly"; const src = [m.i]; src.x = m.x; src.y = m.y; const R = b.R = bones(P, S, src, m.t * .92, max(P.D / 15, S.c * 2.2)); b.eyes = eyesOf(P, S);
    const legs = [], leggy = new Uint8Array(R.n), T0 = R.thick[0]; for (let i = 1; i < R.n; i++) { const p = R.par[i]; if (leggy[p]) { leggy[i] = 1; continue; } if (R.thick[i] > T0 * .42 || (p && R.thick[p] < T0 * .42)) continue; const l = [i]; leggy[i] = 1; for (let j = i + 1; j < R.n; j++) if (R.chain[j] === R.chain[i] && R.par[j] === l[l.length - 1]) { l.push(j); leggy[j] = 1; } const e = l[l.length - 1]; if (l.length * R.B > P.D * .08) legs.push({ l, e, an: atan2(R.ry[e] - R.ry[0], R.rx[e] - R.rx[0]) }); else for (const j of l) leggy[j] = 0; }
    if (legs.length < 3) { if (b.noWalk) return "jelly"; b.noWalk = true; return "walk"; }
    legs.sort((p, q) => p.an - q.an); const cx = R.rx[0], cy = R.ry[0];
    legs.forEach((g, i) => { const l = g.l, h = l[0], p = R.par[h]; const dx = R.rx[g.e] - R.rx[0], dy = R.ry[g.e] - R.ry[0], u = l.length > 1 ? 0 : .5; g.hx = lerp(R.rx[h], R.rx[p], u); g.hy = lerp(R.ry[h], R.ry[p], u); Object.assign(l, { hx: g.hx, hy: g.hy, dx: R.rx[g.e] - g.hx, dy: R.ry[g.e] - g.hy }); g.X = R.rx[g.e]; g.Y = R.ry[g.e]; g.ox = dx; g.oy = dy; g.set = i % 2; g.u = 1; g.side = dx * (dy > 0 ? 1 : -1) > 0 ? 1 : -1; for (const j of l) { R.role[j] = 2; limber(R, j, 3, .2, 1); } });
    for (let i = 1; i < R.n; i++) if (R.role[i] !== 2) { R.role[i] = R.thick[i] > T0 * .42 ? 1 : 0; limber(R, i, 4.6, .24, 1); }
    put(b); b.x = cx; b.y = cy; const reachy = P.D * .2, crab = b.id === "crab"; let hd = b.r() * TAU, wt = 0, go = 0, act = 0, turn = 0, fast = 1, v = 0; const V = clamp(P.D * .7, 90, 240);
    b.info = legs.length + "legs"; hands(b, (x, y) => { fast = 2.6; act = 1; go = 1.6; hd = atan2(b.y - y, b.x - x) + (b.r() - .5) * .8; });
    b.step = (dt, t) => {
      go -= dt; if (go < 0) { act = act ? 0 : 1; go = act ? .5 + b.r() * 1.6 : .3 + b.r() * 1.5; fast = b.r() < .2 ? 1.8 : 1; if (act) hd += (b.r() - .5) * 2.2; }
      const hw = P.wd * .42, hh = P.ht * .42; if (b.leave) { act = 1; go = 9; fast = 1.7; hd = b.x < Z.w / 2 ? PI : 0; if (b.x < -P.wd || b.x > Z.w + P.wd || b.t > b.bye + 12) b.gone = true; } else if (act && ((b.x < hw && cos(hd) < 0) || (b.x > Z.w - hw && cos(hd) > 0))) hd = PI - hd; else if (act && ((b.y < hh && sin(hd) < 0) || (b.y > Z.floor - hh && sin(hd) > 0))) hd = -hd;
      if (crab && act) hd = abs(cos(hd)) > .3 ? (cos(hd) > 0 ? .12 : PI - .12) * (sin(hd) < 0 ? -1 : 1) : hd;   // a crab goes sideways
      v += ((act ? V * fast : 0) - v) * min(1, dt * 9); if (b.held) { const h = b.held; b.x += (h.tx - h.gx - b.x) * min(1, dt * 14); b.y += (h.ty - h.gy - b.y) * min(1, dt * 14); } else { b.x += cos(hd) * v * dt; b.y += sin(hd) * v * dt; }
      const wob = act && !b.held ? .035 * sin(t * 16) : .02 * sin(t * 2); b.a += (wob - b.a) * min(1, dt * 12); const c = cos(b.a), s = sin(b.a); R.x[0] = b.x; R.y[0] = b.y; R.a[0] = b.a; const only = b.only || (b.only = Uint8Array.from({ length: R.n }, (_, i) => (R.role[i] !== 2 ? 1 : 0)));
      sway(R, dt, { only });
      const down = [true, true]; for (const g of legs) if (g.u < 1) down[g.set] = false;
      for (const g of legs) {
        const hx = b.x + c * (g.hx - cx) - s * (g.hy - cy), hy = b.y + s * (g.hx - cx) + c * (g.hy - cy), nx = b.x + c * g.ox - s * g.oy, ny = b.y + s * g.ox + c * g.oy;
        if (b.held) { const k = 10 * dt; g.X += (nx + 14 * sin(t * 15 + g.an * 3) - g.X) * k; g.Y += (ny + 14 * cos(t * 13 + g.an * 5) - g.Y) * k; g.u = 1; }
        else if (g.u < 1) { g.u = min(1, g.u + dt * max(7, v / reachy * 1.5)); const e = ease(g.u); g.X = lerp(g.fx, nx + cos(hd) * min(reachy, v * .09), e); g.Y = lerp(g.fy, ny + sin(hd) * min(reachy, v * .09), e); g.up = sin(PI * g.u); }
        else { const d = hypot(g.X - nx, g.Y - ny); if ((d > reachy && down[1 - g.set]) || d > reachy * 2.1) { g.u = 0; g.fx = g.X; g.fy = g.Y; down[g.set] = false; } }
        const k = g.up && g.u < 1 ? 1 - .16 * g.up : 1; reach(R, g.l, hx, hy, 0, hx + (g.X - hx) * k, hy + (g.Y - hy) * k, g.side);
      }
    };
    b.skin = () => skin(R, P); return true;
  };

  // ================================================================ what flies: a bird, a butterfly, a bee, a bat
  /** a bird: each beat of the wing lifts it, between the beats it sinks; it glides, comes down, stands, pecks, hops and takes off again */
  Y.fly = (b) => {
    let P = b.P, S = b.S; b.eyes = eyesOf(P, S); const thin = S.inside < P.wd * P.ht * .16 && P.m <= 3 && P.wd > P.ht * 1.2; let wing = null, face = 1, legs = [], leg = null;
    if (!thin) {
      const ft = L.feet(S).filter((o) => o.w < P.wd * .3 && o.h < P.ht * .5); legs = ft.length < 5 ? ft : []; face = looks(b);
      // the wing: a line of its own inside the body or over its back
      const all = boxes(P), wide = all.reduce((a, o) => (o.w > a.w ? o : a), all[0]), cand = all.filter((o) => o.k !== wide.k && max(o.w, o.h) > P.D * .15 && max(o.w, o.h) < P.D * .8 && min(o.w, o.h) > P.D * .045 && (o.x - P.cx) * face < P.wd * .22 && abs(o.x - P.cx) < P.wd * .36 && o.y1 < P.b - P.ht * .13 && !b.eyes.some((e) => e.k === o.k || (e.x > o.x0 && e.x < o.x1 && e.y > o.y0 && e.y < o.y1))).map((o) => ({ ...o, v: max(o.w, o.h) / P.D + (P.cy - o.y) / P.ht * .9 - abs(o.x - P.cx) / P.wd })).sort((p, q) => q.v - p.v)[0];
      if (cand) { const inn = cand.y > wide.y0 + wide.h * .2; wing = { k: cand.k, x: cand.x + face * cand.w * .3, y: inn ? cand.y0 + cand.h * .1 : cand.y1 - cand.h * .06, up: !inn }; }
      else { const x = P.cx + face * P.wd * .06, y = P.cy, w = P.wd * .34, h = P.ht * .5; P = lend(b, [arcLine(26, (u) => { const a = u * PI; return [x - face * w * (1 - cos(a)) * .62 * (1 - .1 * sin(a * 2)), y - h * sin(a) ** .8 * (.55 + .45 * u)]; })]); S = b.S; wing = { k: P.m - 1, x, y, up: true }; }
      leg = new Int8Array(P.n).fill(-1); if (legs.length) for (let i = 0; i < P.n; i++) { const j = S.leg && S.leg[S.cell(P.x0[i], P.y0[i])]; const l = legs.findIndex((o) => P.y0[i] > o.y && abs(P.x0[i] - lerp(o.x, o.fx, clamp((P.y0[i] - o.y) / o.h, 0, 1))) < max(o.w * .6, 6)); if (l >= 0) leg[i] = l; if (j < -9) break; }
    }
    b.info = thin ? "gull" : (b.lent ? "lent" : "wing") + legs.length; put(b); giving(b, 2.6, .16, .55); const g = b.give, F = clamp(3.3 * sqrt(260 / P.D), 2.2, 6), tn = turning(b, .42), W2 = P.wd / 2; let ph = 0, pw = 0, act = "off", at = 0, long = 0, fold = 0, peck = 0, hop = 0, beat = 1, cy0 = thin ? P.t + P.ht * .3 : 0; const foot = P.b - b.cy, w = wish(b, { top: 16, low: () => Z.floor - 90, t: 3.6, face: () => face * b.m }); face = thin ? (P.cx < Z.w / 2 ? 1 : -1) : face;
    const say = (a, l) => { act = a; at = 0; long = l || 1; X.snd(b, a, abs(b.vx || 0)); };
    hands(b, (x) => { if (act === "stand") { say("off"); b.vy = -420; } else b.vy -= 260; b.vx += sign(b.x - x) * 220; w.new(); pw = 1; });
    b.step = (dt, t) => {
      at += dt; w.step(dt); tn.step(dt); const flying = act !== "stand";
      if (b.held) { hold(b, dt); pw += (1 - pw) * dt * 6; ph += dt * TAU * F * 1.6; beat = 1.2; if (act === "stand") say("air"); g.step(dt, b.vx, b.vy); return; }
      if (act === "stand") {   // on the floor: it looks about, pecks, hops
        b.y = Z.floor - foot; b.vy = 0; if (hop > 0) { hop -= dt; b.y -= 26 * sin(PI * clamp(hop / .24, 0, 1)); b.x += b.vx * dt; } else { b.vx = 0; if (b.r() < dt * 1.1 && at < long - .4) { hop = .24; b.vx = face * sign(b.m) * 95; if (b.r() < .25) tn.go(); } else if (peck <= 0 && b.r() < dt * .8) peck = .9; } peck = max(0, peck - dt);
        b.a += (face * sign(b.m) * (peck > 0 ? .42 * abs(sin(peck * 10.5)) : 0) - b.a) * min(1, dt * 16); fold += (1 - fold) * min(1, dt * 7); beat = 0; if (at > long || b.leave) { say("off"); b.vy = -400; g.q.v -= 2; X.dust(b.x, Z.floor, 4, 120); }
      } else {
        fold += (0 - fold) * min(1, dt * 6); if (act === "off" && at > .7) say("air", 5 + b.r() * 6); const land = act === "land", gx = land ? w.lx : w.x, gy = land ? Z.floor - foot : w.y, dx = gx - b.x, dy = gy - b.y;
        if (act === "air" && at > long && !b.leave && !thin && b.y > 40) { say("land"); w.lx = clamp(b.x + sign(b.vx) * (200 + b.r() * 160), P.wd * .6, Z.w - P.wd * .6); }
        const V = land ? 210 : 270, wx = clamp(dx * 1.6, -V, V), climb = clamp(-dy * 2 + (act === "off" ? 260 : 0), -190, 260), need = clamp((climb + b.vy) * .012 + .5, 0, 1.35); pw += ((need > .32 ? need : 0) - pw) * min(1, dt * 7); beat = pw; ph += dt * TAU * F * (.75 + .45 * pw);
        const lift = G * .42 * (pw * (1 + 1.25 * cos(ph)) + .5 * min(1, abs(b.vx) / 200) * (1 - pw) + (pw < .1 ? .12 : 0)); b.vy += (G * .42 - lift - b.vy * .9) * dt; b.vx += clamp((wx - b.vx) * 2.2, -520, 520) * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y < 14 + P.ht * .3) { b.y = 14 + P.ht * .3; b.vy = max(0, b.vy); }
        if (abs(b.vx) > 45 && sign(b.vx) !== face * sign(b.m) && !tn.now()) tn.go(); if (b.y > Z.floor - foot) { b.y = Z.floor - foot; if (land || thin === false) { say("stand", 2 + b.r() * 3); X.dust(b.x, Z.floor, 3, 80); g.q.v += 1.6; b.vy = 0; } else b.vy = -200; }
        const up = clamp(b.vy * .0011, -.4, .4) * (land && dy < 90 ? -1.4 : 1); b.a += (up * sign(b.vx || 1) - b.a) * min(1, dt * 5); inside(b);
      }
      g.step(dt, b.vx, b.vy);
    };
    b.skin = () => {
      const A = beat; if (thin) { pose(b, (q) => { const u = min(1.1, abs(q[0]) / W2), an = -(.95 * max(.25, A) * sin(ph - u * 1.1) + .12) * u, x = q[0], s = sign(x); q[1] += W2 * an * .62; q[0] = s * abs(x) * (1 - .22 * an * an); }); return; }
      const wy = wing.y - b.cy, wx = wing.x - b.cx, k = P.from[wing.k], e = P.to[wing.k], f = lerp(sin(ph) * min(1.1, max(.15, A)), wing.up ? .55 : 1, fold), ta = lerp(1.15, 0, fold);
      pose(b, (q, i) => { if (i >= k && i < e) { const dx = q[0] - wx, dy = q[1] - wy, sy = f, sh = -f * .3 * face; q[0] = wx + dx * (1 - .12 * abs(f)) + dy * sh; q[1] = wy + dy * (sy + (sy >= 0 ? .12 : -.12)); } else if (leg && leg[i] >= 0) { const l = legs[leg[i]], hx = l.x - b.cx, hy = l.y - b.cy, dx = q[0] - hx, dy = q[1] - hy, an = ta * face, c = cos(an), s = sin(an); q[0] = hx + c * dx - s * dy * .9; q[1] = hy + s * dx + c * dy * .9; } });
    };
    b.back = (q) => X.light(q, b.x, Z.floor + 2, P.wd * .4, .45 * clamp(1 - (Z.floor - foot - b.y) / 200, 0, 1)); return true;
  };

  /** a butterfly, a bat: the wings close and open about the body, each stroke throws it up a little and to a side (that is why it never flies straight);
   *  a bee: small wings too quick to see, it hangs in the air, darts, hangs again */
  Y.flutter = (b) => {
    let P = b.P, S = b.S; b.eyes = eyesOf(P, S); const bee = b.id === "bee"; let own = null, axis = P.cx;
    if (!bee) { // the axis: where the drawing is the same on both sides
      let best = 1e18; for (let k = -6; k <= 6; k++) { const x = P.cx + P.wd * .02 * k; let e = 0; for (let y = 0; y < S.ny; y += 2) { let l = 0, r = 0; for (let i = 0; i < S.nx; i++) if (S.g[y * S.nx + i]) { const d = S.ox + (i + .5) * S.c - x; if (d < 0) l = max(l, -d); else r = max(r, d); } e += abs(l - r); } e *= 1 + abs(k) * .03; if (e < best) { best = e; axis = x; } } }
    else { const face = b.face = looks(b), c = boxes(P).filter((o) => max(o.w, o.h) > P.D * .13 && max(o.w, o.h) < P.D * .6 && o.y < P.cy + P.ht * .05 && o.y0 < P.t + P.ht * .4 && !b.eyes.some((e) => e.k === o.k) && P.m > 1).sort((p, q) => p.y - q.y).slice(0, 2); if (c.length) own = c; else { const x = P.cx, y = P.t + P.ht * .22, w = P.D * .17; P = lend(b, [-1, 1].map((e) => arcLine(22, (u) => { const a = u * TAU; return [x + e * w * .6 + w * .55 * cos(a), y - w * 1.05 + w * sin(a)]; }))); S = b.S; own = [P.m - 2, P.m - 1].map((k) => boxOf(P, k)); } b.face = face; }
    put(b); b.cx = axis; b.x = axis; giving(b, 2.8, .16, .5); const g = b.give, tn = turning(b, .3), W0 = max(P.D * .035, 5), W2 = max(P.r - axis, axis - P.l), F = bee ? 13 : b.id === "bat" ? clamp(4.6 * sqrt(260 / P.D), 3, 7) : clamp(4 * sqrt(260 / P.D), 2.6, 6.5), w = wish(b, { top: 20, low: () => Z.floor - 40, t: bee ? 1.7 : 3.4 }); let ph = 0, side = 0, rest = 0, was = 0, open = 0; const ofw = own ? new Int8Array(P.n) : null; if (own) own.forEach((o, j) => { for (let i = P.from[o.k]; i < P.to[o.k]; i++) ofw[i] = j + 1; });
    b.info = bee ? (b.lent ? "lent" : "wings") : "two sides"; hands(b, (x, y) => { b.vx += sign(b.x - x || 1) * 300; b.vy -= 320; rest = 0; w.new(); });
    b.step = (dt, t) => {
      w.step(dt); tn.step(dt); ph += dt * TAU * F * (b.held ? 1.5 : 1) * (rest > 0 ? .16 : 1);
      if (b.held) { hold(b, dt); g.step(dt, b.vx, b.vy); return; }
      if (bee) { const dx = w.x - b.x, dy = w.y - b.y, d = hypot(dx, dy), v = min(420, d * 3.2); b.vx += clamp((d > 8 ? dx / d * v : 0) - b.vx, -1500 * dt, 1500 * dt) + 420 * cos(t * 7.3) * dt; b.vy += clamp((d > 8 ? dy / d * v : 0) - b.vy, -1500 * dt, 1500 * dt) + 620 * cos(t * 11.1) * dt; b.x += b.vx * dt; b.y += b.vy * dt; inside(b); if (abs(b.vx) > 60 && sign(b.vx) !== b.face * sign(b.m) && !tn.now()) tn.go(); b.a += (clamp(b.vx * .0009, -.35, .35) - b.a) * min(1, dt * 7); g.step(dt, b.vx, b.vy, .03 * sin(t * 9)); return; }
      if (rest > 0) { rest -= dt; b.vx *= 1 - 5 * dt; b.vy *= 1 - 5 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += -b.a * dt * 4; if (b.leave) rest = 0; g.step(dt, b.vx, b.vy); return; }
      const k = floor(ph / TAU); if (k !== was) { was = k; const dx = w.x - b.x, dy = w.y - b.y; side = clamp(dx * .5, -120, 120) + (b.r() - .5) * 190; const need = clamp(1 - dy * .006 + b.vy * .004, .25, 1.7); b.vy -= G * .3 / F * need; b.vx += side * .55; if (!b.leave && abs(dx) + abs(dy) < 130 && b.r() < .3) rest = 1.4 + b.r() * 1.6; }
      b.vy += (G * .3 - b.vy * 1.1) * dt; b.vx -= b.vx * 1.5 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.x = b.leave ? b.x : clamp(b.x, P.wd * .3, Z.w - P.wd * .3); if (b.y > Z.floor - P.ht * .5) { b.y = Z.floor - P.ht * .5; b.vy = min(b.vy, -120); } if (b.y < P.ht * .3) { b.y = P.ht * .3; b.vy = max(b.vy, 0); } b.a += (clamp(b.vx * .0022, -.5, .5) - b.a) * min(1, dt * 5); g.step(dt, b.vx, b.vy);
    };
    b.skin = () => {
      if (bee) { const f = sin(ph); pose(b, (q, i) => { const j = ofw[i]; if (j) { const o = own[j - 1], hy = o.y1 - b.cy, hx = lerp(o.x, P.cx, .3) - b.cx, an = (j === 1 ? -1 : 1) * .16 + f * .42, c = cos(an), s = sin(an), dx = q[0] - hx, dy = q[1] - hy; q[0] = hx + c * dx - s * dy; q[1] = hy + (s * dx + c * dy) * (.72 + .28 * f); } }); return; }
      const bat = b.id === "bat"; pose(b, (q) => { const x = q[0], d = max(0, abs(x) - W0), u = d / W2, f = sin(ph - u * .9), c = bat ? 1 - .22 * f * f : lerp(.2, 1, .5 + .5 * f); q[0] = sign(x) * (min(abs(x), W0) + d * c); q[1] += bat ? -d * .85 * f * (.4 + u) : -d * (.34 * cos(ph - u * .9) + .06); });
    };
    return true;
  };

  // ================================================================ the water: a fish, a whale, a submarine, an octopus, a boat
  /** a fish swims by the wave that runs down its body, small at the head and wide at the tail; it beats a few times and glides (they really do), the
   *  water slows it; a whale's tail goes up and down and it blows; a submarine is pushed by its screw */
  Y.swim = (b) => {
    const P = b.P, S = b.S; b.eyes = eyesOf(P, S); let face = looks(b); if (P.wd < P.ht * .75) return b.id === "submarine" ? "jelly" : "pulse"; put(b); giving(b, 1.9, .2, .35);
    const g = b.give, whale = b.id === "whale", sub = b.id === "submarine", W1 = P.wd, F0 = clamp((whale ? 1.05 : 1.9) * sqrt(300 / W1), .7, 3.4), tn = turning(b, whale || sub ? .8 : .45), w = wish(b, { top: 24, low: () => Z.floor - 16, t: whale ? 6 : 4, face: () => face * b.m }); let ph = 0, A = .5, act = 1, long = 1.2, bub = 1, blow = 3 + b.r() * 4, scare = 0, screw = 0;
    b.info = "to " + (face > 0 ? "right" : "left"); hands(b, (x, y) => { scare = 1.4; act = 1; long = 1.4; if (sign(x - b.x) === face * sign(b.m) && !tn.now()) tn.go(); w.new(); });
    b.step = (dt, t) => {
      w.step(dt); tn.step(dt); scare = max(0, scare - dt); long -= dt; if (long < 0) { act = act ? 0 : 1; long = act ? .7 + b.r() * 1.1 : .5 + b.r() * 1.1; if (w.out) act = 1; }
      const on = b.held ? 1.4 : sub ? .5 : act ? (scare ? 1.9 : 1) : .12; A += (on - A) * min(1, dt * 4); ph += dt * TAU * F0 * (.55 + .75 * A); screw += dt * (8 + abs(b.vx) * .1); bub -= dt; blow -= dt;
      const nose = spot(b, P.cx + face * W1 * .5, P.cy), fc = face * sign(b.m); if (bub < 0) { bub = sub ? .16 : .5 + b.r() * 1.8; if (sub) { const e = spot(b, P.cx - face * W1 * .52, P.cy + P.ht * .15); X.bubble(e[0], e[1], 2 + b.r() * 4); } else for (let i = 0; i < 1 + b.r() * 2; i++) X.bubble(nose[0], nose[1], 2.5 + b.r() * 5); }
      if (b.held) { hold(b, dt); g.step(dt, b.vx, b.vy); return; }
      const dx = w.x - b.x, dy = w.y - b.y; if (sign(dx) !== fc && abs(dx) > W1 * .35 && !tn.now()) tn.go();
      const V = clamp(W1 * .75, 110, 260) * (b.leave ? 1.5 : 1), push = (sub ? .55 : A * (1 + .5 * cos(ph * 2))) * V * 1.35 * (tn.now() ? .2 : 1); b.vx += (push * fc - b.vx * (.55 + abs(b.vx) / V * .8)) * dt * 1.5; b.vy += (clamp(dy * .9, -V * .5, V * .5) * (.3 + abs(b.vx) / V) + 10 * sin(t * 1.3) - b.vy * 1.6) * dt * 1.6; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > Z.floor - P.ht * .5) b.y = Z.floor - P.ht * .5; inside(b);
      b.a += (clamp(atan2(b.vy, abs(b.vx) + 60), -.55, .55) * fc - b.a) * min(1, dt * 3); if (whale && blow < 0) { blow = 5 + b.r() * 5; b.jet = .8; X.snd(b, "blow", 1); } if (b.jet > 0) { b.jet -= dt; const e = spot(b, P.cx + face * W1 * .2, P.t); if (b.r() < .5) X.drop(e[0], e[1], (b.r() - .5) * 150, -430 - b.r() * 160, Z.floor); if (b.r() < .15) X.steam(e[0], e[1] - 10, (b.r() - .5) * 40, -160, 8); } g.step(dt, b.vx, b.vy);
    };
    b.skin = () => {
      if (sub) { pose(b); return; } const k = TAU * .85;
      pose(b, (q) => { const s = clamp(.5 - q[0] * face / W1, 0, 1), e = (.016 + .13 * s * s) * (.25 + .75 * A), f = ph - k * s; if (whale) q[1] += W1 * e * 1.25 * sin(f); else { const u = max(0, s - .56); q[1] += W1 * e * .5 * sin(f); q[0] += face * u * W1 * .5 * (1 - (.62 + .38 * cos(f))) * (.3 + .7 * A); } });
    };
    b.front = (q) => { if (!sub) return; const [x, y] = spot(b, P.cx - face * W1 * .53, P.cy + P.ht * .12), l = P.ht * .22 * abs(cos(screw * 3)); q.strokeStyle = "hsl(195,100%,70%)"; q.lineWidth = 4; q.lineCap = "round"; q.beginPath(); q.moveTo(x, y - l); q.lineTo(x, y + l); q.stroke(); }; return true;
  };

  /** an octopus, a jellyfish: it shuts its bell and is thrown up, opens and sinks; the arms are real chains in water */
  Y.pulse = (b) => {
    const P = b.P, S = b.S; b.eyes = eyesOf(P, S); const m = middle(S, [P.cx, P.t + P.ht * .25, .35]); if (m.i < 0) return "jelly"; const src = [m.i]; src.x = m.x; src.y = m.y; const R = b.R = bones(P, S, src, m.t * .95, max(P.D / 15, S.c * 2.2)); let arms = 0;
    for (let i = 1; i < R.n; i++) { const stiff = R.thick[i] > R.thick[0] * .55; R.role[i] = stiff ? 1 : 0; if (!stiff) { limber(R, i, .95, .16, 3.2, max(2, R.long[i])); R.bend[i] = .8; if (R.at[i] === 1 || R.role[R.par[i]] === 1) arms++; } } if (arms < 2) return b.id === "octopus" ? "jelly" : "jelly";
    put(b); b.x = b.cx = R.rx[0]; b.y = b.cy = R.ry[0]; const w = wish(b, { top: 20, low: () => Z.floor - 10, t: 5 }), sq = spring(2.4, .3); let cy = .6, T = 1.5, sh = 0, bub = 1; b.info = arms + "arms"; hands(b, (x, y) => { cy = 0; b.vx += sign(b.x - x || 1) * 200; b.vy -= 120; w.new(); for (let i = 0; i < 5; i++) X.bubble(b.x, b.y, 2 + b.r() * 5); });
    b.step = (dt, t) => {
      w.step(dt); cy -= dt; bub -= dt; if (bub < 0) { bub = .7 + b.r() * 2; X.bubble(b.x, b.y - m.t * .5, 2 + b.r() * 4); }
      if (cy < 0) { const dx = w.x - b.x, dy = w.y - b.y, k = clamp(.55 - dy / 260, .15, 1.35) * (b.leave ? 1.6 : 1); T = 1.05 + b.r() * .5; cy = T; sq.v += 3.4 * k; b.vy -= 210 * k; b.vx += clamp(dx * .5, -110, 110) * k; sh = 1; X.snd(b, "push", k); }
      sh = max(0, sh - dt * 2.4); if (b.held) hold(b, dt); else { b.vy += (95 - b.vy * 1.15) * dt; b.vx -= b.vx * .9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.y > Z.floor - (P.b - b.cy) * .8) { b.y = Z.floor - (P.b - b.cy) * .8; b.vy = min(0, b.vy); } inside(b); b.a += (clamp(b.vx * .0016, -.35, .35) - b.a) * min(1, dt * 3); }
      sq.to(0, dt); const s = clamp(sq.x, -.2, .24); R.kx = 1 - s; R.ky = 1 + s * .8; for (let i = 1; i < R.n; i++) if (R.role[i] === 0) { const side = sign(R.rx[i] - R.rx[0]) || 1; R.u[i] = (sh * .5 * side - .1 * side * (1 - sh) + .22 * sin(t * 2.1 - R.at[i] * .8 + R.chain[i] * 1.7)) / R.long[i] * 1.6; }
      R.x[0] = b.x; R.y[0] = b.y; R.a[0] = b.a; sway(R, dt, { gy: 60 });
    };
    b.skin = () => skin(R, P); return true;
  };

  /** a boat: the water carries what is under it (every piece of the hull is pushed up as much as it is deep), so it rides, rolls and comes up again by
   *  itself; the wind fills what stands above the hull and pushes it on */
  const waves = [], level = (x, t) => { let y = 5 * sin(x * .011 - t * 1.7) + 3.2 * sin(x * .021 + t * 2.5 + 1) + 1.6 * sin(x * .05 - t * 3.7); for (const w of waves) { const d = abs(x - w.x) - (Z.t - w.t) * 240, k = exp(-(Z.t - w.t) * 1.5) * w.a; if (d < 40 && d > -260) y += k * sin(d * .055) * exp(-abs(d) / 130); } return y; };
  Y.float = (b) => {
    const P = b.P, S = b.S; b.eyes = eyesOf(P, S); put(b); b.cy = P.b - P.ht * .16; b.y = b.cy; giving(b, 1.5, .12, .3); const sea = Z.floor - 34, g = b.give, n = 9, low = [], d0 = clamp(P.ht * .13, 9, 40), k = G / (n * d0), rho = max(30, P.wd * .3), deck = P.b - P.ht * .34, tn = turning(b, .9); b.rho = rho; let face = looks(b) || 1, v = 0, wet = false, sail = 0, wake = 0;
    for (let i = 0; i < n; i++) { const x = P.l + P.wd * (i + .5) / n; let y = -1e9; for (let j = 0; j < P.n; j++) if (abs(P.x0[j] - x) < P.wd / n) y = max(y, P.y0[j]); low.push([x - b.cx, (y > -1e8 && y > P.b - P.ht * .4 ? y : P.b - P.ht * .1) - b.cy]); }
    const splash = (x, a) => { waves.push({ x, t: Z.t, a }); if (waves.length > 6) waves.shift(); for (let i = 0; i < a * .8; i++) X.drop(x + (b.r() - .5) * P.wd * .7, sea, (b.r() - .5) * 260, -180 - b.r() * a * 18, sea + 8); };
    face = P.cx < Z.w / 2 ? 1 : -1; hands(b, (x) => { b.vy += 330; b.va += clamp((x - b.x) * .02, -2.4, 2.4); splash(b.x, 12); });
    b.step = (dt, t) => {
      tn.step(dt); if (b.held) { hold(b, dt); wet = false; g.step(dt, b.vx, b.vy); return; }
      const c = cos(b.a), s = sin(b.a); let fy = 0, ta = 0, inn = 0; for (const [dx0, dy] of low) { const dx = dx0 * sign(b.m), x = b.x + c * dx - s * dy, y = b.y + s * dx + c * dy, de = y - (sea + level(x, Z.t)); if (de > 0) { const vy = b.vy + b.va * (c * dx - s * dy), F = -k * min(de, d0 * 3.2) - vy * 5.2 / n; fy += F; ta += F * (c * dx - s * dy); inn++; } }
      if (b.vy > 900) b.vy = 900; if (inn && !wet) { wet = true; if (b.vy > 160) X.snd(b, "splash", b.vy); if (b.vy > 160) splash(b.x, clamp(b.vy * .03, 6, 26)); } if (!inn) wet = false;
      const wind = Z.wind(b.x) * (b.id === "boat" ? 1 : .6); sail += (clamp(wind / 260, .1, 1) - sail) * min(1, dt * 2); if (inn) { const want = face * (45 + wind * .55) * (b.leave ? 2 : 1); v += (want - v) * dt * .5; b.vx = v; } else b.vx -= b.vx * dt * .1;
      b.vy += (G + fy) * dt; b.va = (b.va + (ta / (rho * rho) - (inn ? b.va * 1.3 : 0) + (inn ? face * sail * .5 : 0)) * dt) / (1 + .2 * dt); b.va = clamp(b.va, -5, 5); b.a = clamp(b.a + b.va * dt, -.75, .75); b.x += b.vx * dt; b.y += b.vy * dt; inside(b);
      wake -= dt; if (inn && wake < 0 && abs(b.vx) > 40) { wake = .22; const x = b.x + sign(b.vx) * P.wd * .5; X.drop(x, sea + level(x, Z.t), sign(b.vx) * 60 * b.r(), -90 - b.r() * 70, sea + 10); }
      if (b.leave) { if (b.x < -P.wd || b.x > Z.w + P.wd) b.gone = true; } else if ((b.x > Z.w - P.wd * .55 && face > 0) || (b.x < P.wd * .55 && face < 0)) { face = -face; tn.go(); } g.step(dt, b.vx, b.vy);
    };
    b.skin = () => pose(b, (q) => { const h = max(0, (deck - b.cy - q[1]) / max(20, P.ht)); if (h > 0) { q[0] += sail * P.ht * .16 * h * h * face * sign(b.m) + 1.6 * sail * sin(b.t * 6 + q[1] * .06) * h * 2; } });
    b.back = (q) => { const f = max(0, min(1, (b.t - .2) / .7)); q.lineCap = "round"; for (const [o, a, w, j] of [[14, .22, 5, 40], [0, .55, 3, 0]]) { q.strokeStyle = "rgba(90,190,255," + a * f + ")"; q.lineWidth = w; q.beginPath(); for (let x = -10; x <= Z.w + 20; x += 20) { const y = sea + o + level(x + j, Z.t); x < 0 ? q.moveTo(x, y) : q.lineTo(x, y); } q.stroke(); } };
    b.front = (q) => { const f = max(0, min(1, (b.t - .2) / .7)); q.strokeStyle = "rgba(150,225,255," + .5 * f + ")"; q.lineWidth = 3; q.lineCap = "round"; q.beginPath(); const l = b.x - P.wd * .7; for (let i = 0; i <= 18; i++) { const x = l + P.wd * 1.4 * i / 18, y = sea + 7 + level(x - 30, Z.t); i ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke(); }; return true;
  };

  // ================================================================ engines in the air: an aeroplane, a helicopter, a saucer, a rocket
  /** the wings carry it only when it is quick enough: it rolls, lifts its nose, climbs, crosses the sky, comes back from the other side, sometimes loops */
  Y.plane = (b) => {
    const P = b.P, S = b.S; b.eyes = eyesOf(P, S); if (P.ht > P.wd * 1.7) return "rocket"; let l = 0, r = 0; for (let i = 0; i < P.n; i++) { const u = (P.x0[i] - P.l) / P.wd; if (u < .25) l = max(l, P.cy - P.y0[i]); if (u > .75) r = max(r, P.cy - P.y0[i]); } const d = l - r, dir = abs(d) < P.ht * .1 ? looks(b) || 1 : d > 0 ? 1 : -1;
    put(b); giving(b, 2.9, .13, .5); const g = b.give, foot = P.b - b.cy, V = clamp(P.wd * 1.2, 300, 430), sp = spring(3, .25); let act = "fall", at = 0, v = 0, th = 0, turn = 0, alt = 200, vib = 0, trail = 0, laps = 0; const say = (a) => { act = a; at = 0; X.snd(b, a, 0); }; b.info = "to " + (dir > 0 ? "right" : "left");
    hands(b, () => { if (act === "fly") { say("loop"); turn = 0; } else if (act !== "fall") { b.vy = -300; vib = 1; } }); const free = b.free; b.free = (h) => { free(h); v = clamp(hypot(h.vx, h.vy), 0, V); act = v > V * .6 ? "fly" : "fall"; at = 0; th = 0; if (act === "fall") v = 0; };
    b.step = (dt, t) => {
      at += dt; trail -= dt; b.loud = min(1, vib * .8 + v / V * .3); if (b.held) { hold(b, dt); vib += (.8 - vib) * dt * 3; g.step(dt, b.vx, b.vy); act = "fall"; return; }
      const fl = Z.floor - foot;
      if (act === "fall") { b.vy += G * dt; b.y += b.vy * dt; b.x += b.vx * dt; b.a += -b.a * min(1, dt * 6); if (b.y > fl) { b.y = fl; if (b.vy > 240) { X.snd(b, "land", b.vy); b.vy *= -.28; g.q.v += 2; X.dust(b.x, Z.floor, 6, 160); } else { b.vy = 0; b.vx = 0; v = 0; say("start"); } } }
      else if (act === "start") { vib += (1.2 - vib) * dt * 2; b.y = fl; if (b.r() < dt * 14) { const e = spot(b, P.cx - dir * P.wd * .5, P.cy); X.puff(e[0], e[1], -dir * 90, -10, 6, .3); } if (at > 1.1) say("roll"); }
      else if (act === "roll") { v += 300 * dt; vib = 1.1 - v / V * .5; b.x += v * dir * dt; const lift = clamp((v - V * .62) / (V * .2), 0, 1); th += (.32 * lift - th) * min(1, dt * 3); b.y = fl - abs(sin(b.x * .06)) * 3 * (1 - lift); if (lift >= .9) { say("fly"); alt = 90 + P.ht * .5 + b.r() * 230; } }
      else {
        vib = .35; v += (V - v) * dt; if (act === "loop") { const w = 3.7 * dt; turn += w; th += w; v += -sin(th) * 260 * dt; if (turn >= TAU) { th -= TAU; say("fly"); } } else { const want = clamp((b.y - alt) * .0035, -.35, .42); th += clamp((want + .03 * sin(t * 1.9) - th) * 2, -1.2, 1.2) * dt; if (at > 3 && b.r() < dt * .16 && b.y > P.ht && b.y < 430 && !b.leave) { say("loop"); turn = 0; } }
        b.x += cos(th) * v * dir * dt; b.y -= sin(th) * v * dt; if (trail < 0) { trail = .06; const e = spot(b, P.cx - dir * P.wd * .52, P.cy); X.steam(e[0], e[1], 0, 0, 4); }
        const out = P.wd * .7; if ((b.x > Z.w + out && dir > 0) || (b.x < -out && dir < 0)) { if (b.leave) b.gone = true; b.x = dir > 0 ? -out : Z.w + out; laps++; alt = 70 + P.ht * .5 + b.r() * 330; b.y = clamp(alt + (b.r() - .5) * 160, P.ht * .6, Z.floor - P.ht); if (act === "loop") { th = 0; say("fly"); } }
      }
      if (act !== "fall") { b.a = -th * dir + .004 * vib * sin(t * 60); b.vx = cos(th) * v * dir; b.vy = act === "fly" || act === "loop" ? -sin(th) * v : 0; } g.step(dt, b.vx, b.vy); if (b.leave && b.t > b.bye + 14) b.gone = true;
    };
    b.skin = () => { const j = b.t * 70, n = vib * .9; pose(b, (q) => { q[0] += n * .5 * sin(j); q[1] += n * sin(j * 1.3 + q[0] * .05); }); };
    b.back = (q) => X.light(q, b.x, Z.floor + 2, P.wd * .5, .5 * clamp(1 - (Z.floor - foot - b.y) / 160, 0, 1)); return true;
  };

  /** a helicopter: the rotor must be quick before it lifts; to go somewhere it leans there first. A saucer: it hangs, trembles, and is suddenly elsewhere */
  Y.copter = (b) => {
    let P = b.P, S = b.S; b.eyes = eyesOf(P, S); const ufo = b.id === "ufo", rot = [];
    if (!ufo) { for (const o of boxes(P)) if (o.w > P.wd * .3 && o.h < o.w * .24 && o.y < P.t + P.ht * .3) rot.push(o); if (!rot.length) { const x = P.cx, y = P.t - max(10, P.ht * .1), w = P.wd * .48; P = lend(b, [[[x - w, y], [x + w, y]], [[x, y], [x, P.t + P.ht * .08]]]); S = b.S; rot.push(boxOf(P, P.m - 2)); } }
    const on = new Uint8Array(P.n); for (const o of rot) for (let i = P.from[o.k]; i < P.to[o.k]; i++) on[i] = 1; const hx = rot.length ? rot.reduce((s, o) => s + o.x, 0) / rot.length : P.cx, hy = rot.length ? rot[0].y : P.t, rw = rot.length ? max(...rot.map((o) => o.w)) / 2 : 0;
    put(b); giving(b, 2.4, .16, .4); const g = b.give, foot = P.b - b.cy, face = looks(b), tn = turning(b, .6), w = wish(b, { top: 20, low: () => Z.floor - 60, t: ufo ? 2.2 : 4.5 }); let om = 0, ph = 0, act = ufo ? "air" : "fall", at = 0, sit = 9 + b.r() * 6, beam = 0; const O = 30; b.info = (b.lent ? "lent" : "rotor") + rot.length; hands(b, (x) => { b.vx += sign(b.x - x || 1) * 330; b.vy -= 160; b.va += (b.r() - .5) * 5; w.new(); if (ufo) beam = 1.6; });
    b.step = (dt, t) => {
      at += dt; w.step(dt); tn.step(dt); sit -= dt; b.loud = ufo ? min(1, .45 + hypot(b.vx, b.vy) / 700) : om / O; beam = max(0, beam - dt); if (b.held) { hold(b, dt); g.step(dt, b.vx, b.vy); om += (O - om) * dt; ph += om * dt; if (act === "fall") act = "air"; return; }
      const fl = Z.floor - foot;
      if (ufo) { const dx = w.x - b.x, dy = w.y - b.y, d = hypot(dx, dy), v = min(620, d * 4.2); b.vx += clamp((d > 6 ? dx / d * v : 0) - b.vx, -2600 * dt, 2600 * dt); b.vy += clamp((d > 6 ? dy / d * v : 0) - b.vy, -2600 * dt, 2600 * dt); b.x += b.vx * dt; b.y += (b.vy + 26 * cos(t * 3.1)) * dt; inside(b); b.a += (clamp(b.vx * .0007, -.4, .4) + .05 * sin(t * 5) - b.a) * min(1, dt * 7); if (d < 60 && b.r() < dt * .5 && b.y < Z.floor - 200) beam = 1.8; g.step(dt, b.vx, b.vy); return; }
      if (act === "fall") { b.vy += G * dt; b.y += b.vy * dt; b.a += -b.a * dt * 6; if (b.y > fl) { b.y = fl; if (b.vy > 220) { X.snd(b, "land", b.vy); b.vy *= -.25; g.q.v += 2; X.dust(b.x, Z.floor, 6, 160); } else { b.vy = 0; act = "ground"; at = 0; } } }
      else {
        const go = act !== "ground" || at > .4; om += ((go ? O * (act === "down" ? .86 : 1) : 0) - om) * dt * (act === "ground" ? 1.7 : 2); ph += om * dt; const lift = (om / O) ** 2, near = clamp(1 - (fl - b.y) / 130, 0, 1);
        if (act === "ground") { b.y = fl; b.x += 0; if (lift > .93 && (sit < 0 || at > 1.6)) { act = "air"; sit = 9 + b.r() * 8; b.vy = -30; } }
        else { const land = act === "down", dx = land ? 0 : w.x - b.x, dy = (land ? fl : w.y) - b.y, vw = clamp(dx * .9, -230, 230), lean = clamp((vw - b.vx) * .0035, -.32, .32); b.a += (lean - b.a) * min(1, dt * 3.2); b.vx += (G * .42 * Math.tan(b.a) - b.vx * .35) * dt; b.vy += clamp((clamp(dy * 1.1, -170, land ? 120 : 170) - b.vy) * 3, -420, 420) * dt; b.x += b.vx * dt; b.y += (b.vy + 7 * cos(t * 2.6)) * dt; inside(b); if (sit < 0 && !land && !b.leave) { act = "down"; } if (b.y > fl - 1) { b.y = fl; if (land) { act = "ground"; at = 0; sit = 1.5; b.vy = b.vx = 0; g.q.v += 1.2; } else b.vy = -60; } if (abs(b.vx) > 60 && sign(b.vx) !== face * sign(b.m) && !tn.now()) tn.go(); }
        if (near > 0 && lift > .4 && b.r() < dt * 22 * near) { const e = b.r() < .5 ? -1 : 1; const p = X.puff(b.x + e * P.wd * .3, Z.floor - 4, e * (160 + b.r() * 160), -14, 5, .22); p.c = "s"; p.up = 10; }
      }
      g.step(dt, b.vx, b.vy);
    };
    b.skin = () => { const f = om / O, c = cos(ph), sag = P.ht * .05 * (1 - f * 1.7), j = (act === "ground" ? 1 : .5) * f; pose(b, (q, i) => { if (on[i]) { const dx = q[0] - (hx - b.cx); q[0] = hx - b.cx + dx * (om < .4 ? 1 : c); q[1] += sag * (dx / rw) ** 2; } else if (!ufo) { q[0] += j * .7 * sin(b.t * 71); q[1] += j * sin(b.t * 83 + 1); } }); };
    b.front = (q) => { const c = cos(b.a), s = sin(b.a); if (!ufo) { const f = om / O; if (f < .3) return; const [x, y] = spot(b, hx, hy); q.save(); q.translate(x, y); q.rotate(b.a); q.strokeStyle = "rgba(190,230,255," + .3 * f + ")"; q.lineWidth = 3; q.beginPath(); q.ellipse(0, 0, rw, max(3, P.ht * .045), 0, 0, TAU); q.stroke(); q.restore(); return; }
      for (let i = 0; i < 6; i++) { const u = b.t * 2.4 + i * TAU / 6, k = cos(u); if (sin(u) < -.2) continue; const dx = k * P.wd * .42, dy = P.ht * .14 + abs(sin(u)) * P.ht * .05; glow(q, i % 2 ? "y" : "b", b.x + c * dx - s * dy, b.y + s * dx + c * dy, 13, .9); } };
    b.back = (q) => { if (ufo) { if (beam <= 0) return; const a = min(1, beam * 2, (1.8 - beam) * 4) * .2, w1 = P.wd * .2, w2 = P.wd * .55; q.fillStyle = "rgba(150,255,190," + max(0, a) + ")"; q.beginPath(); q.moveTo(b.x - w1, b.y + P.ht * .3); q.lineTo(b.x + w1, b.y + P.ht * .3); q.lineTo(b.x + w2, Z.floor); q.lineTo(b.x - w2, Z.floor); q.fill(); return; } X.light(q, b.x, Z.floor + 2, P.wd * .5, .5 * clamp(1 - (Z.floor - foot - b.y) / 200, 0, 1)); }; return true;
  };

  /** a rocket: it stands up, shakes, its fire pushes the floor, it goes up quicker and quicker; then it comes back and lands on its fire */
  Y.rocket = (b) => {
    const P = b.P, S = b.S; b.eyes = eyesOf(P, S); put(b); giving(b, 3.2, .14, .35); const g = b.give; let sxx = 0, syy = 0, sxy = 0; for (let i = 0; i < P.n; i++) { const dx = P.x0[i] - P.cx, dy = P.y0[i] - P.cy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; } const ax = .5 * atan2(2 * sxy, sxx - syy); let up = -PI / 2 - ax; up = wrap(up); if (up > PI / 2) up -= PI; if (up < -PI / 2) up += PI; if (abs(up) < .2) up = 0; const hl = P.wd / P.ht > .75 && P.wd / P.ht < 1.35 && abs(up) < .3 ? P.ht / 2 : max(P.wd, P.ht) / 2; b.info = "lean" + up.toFixed(1);
    let act = "fall", at = 0, fire = 0, vib = 0, burn = 0; const say = (a) => { act = a; at = 0; X.snd(b, a, 0); }; hands(b, () => { if (act === "rest") say("light"); else { b.vy -= 200; b.va += (b.r() - .5) * 3; } }); const free = b.free; b.free = (h) => { free(h); say("fall"); };
    b.step = (dt, t) => {
      at += dt; b.loud = fire; const fl = Z.floor - hl; if (b.held) { hold(b, dt); fire += (.35 - fire) * dt * 4; vib = .4; g.step(dt, b.vx, b.vy); flames(dt); return; }
      b.a += clamp(up - b.a, -2.6 * dt, 2.6 * dt) + b.va * dt; b.va -= b.va * dt * 3; if (at < .05) b.va = b.va || 0;
      if (act === "fall") { fire += -fire * dt * 5; b.vy += G * dt; if (b.y > fl) { b.y = fl; if (b.vy > 230) { X.snd(b, "land", b.vy); b.vy *= -.25; g.q.v += 2.4; X.dust(b.x, Z.floor, 8, 200); } else { b.vy = 0; b.vx = 0; say("rest"); } } }
      else if (act === "rest") { b.y = fl; b.vx = b.vy = 0; fire += -fire * dt * 6; vib += -vib * dt * 6; if (at > (b.flew ? 2.6 : .6) || b.leave) say("light"); }
      else if (act === "light") { b.y = fl; fire = min(1, fire + dt * .9); vib = fire * 1.5; if (at > 1.25) { say("up"); b.flew = true; } }
      else if (act === "up") { fire = 1; vib = 1; b.vy -= (260 + at * 620) * dt; b.vx = 26 * sin(t * 1.7); if (b.y < -hl * 1.6) { if (b.leave) b.gone = true; b.vy = 0; say("away"); } }
      else if (act === "away") { fire = 0; b.vy = 0; b.y = -hl * 2; if (at > 1 + b.r() * .02) { b.x = lerp(P.wd, Z.w - P.wd, b.r()); b.vy = 330; b.vx = 0; say("down"); } }
      else if (act === "down") { const d = fl - b.y, need = b.vy * b.vy / (2 * max(6, d)); if (d < 420) { fire += (clamp(need / 700, .25, 1.1) - fire) * min(1, dt * 8); b.vy = max(38, b.vy - need * dt); } else b.vy += 120 * dt; vib = fire; b.vx = 14 * sin(t * 2.3); if (b.y >= fl) { b.y = fl; g.q.v += 1.7; b.vy = 0; say("rest"); X.dust(b.x, Z.floor, 9, 260); } }
      b.x += b.vx * dt; b.y += b.vy * dt; g.step(dt, b.vx, b.vy); flames(dt); if (b.leave && b.t > b.bye + 14) b.gone = true;
    };
    const flames = (dt) => { if (fire < .06) return; burn += dt * (26 + 40 * fire); const e = b.a - up, dx = -sin(e), dy = cos(e), x = b.x + dx * hl, y = b.y + dy * hl; while (burn > 1) { burn--; const v = 300 + b.r() * 300 * fire; X.flame(x + (b.r() - .5) * 14, y + 2, dx * v + (b.r() - .5) * 70, dy * v, (7 + b.r() * 11) * (.6 + fire * .6)); if (b.r() < .4) { const nearF = y > Z.floor - 60; X.puff(x, min(y + 14, Z.floor - 6), nearF ? (b.r() < .5 ? -1 : 1) * (150 + b.r() * 240) : (b.r() - .5) * 60, nearF ? -10 : 90, 9 + b.r() * 8, .3 * fire); } } };
    b.skin = () => { const n = vib * 1.3; pose(b, (q) => { q[0] += n * sin(b.t * 77 + q[1] * .02); q[1] += n * .4 * sin(b.t * 91); }); };
    b.back = (q) => { const y = b.y + hl; if (fire > .1) glow(q, "o", b.x, y + 20, 90 * fire + 20, .5 * fire); X.light(q, b.x, Z.floor + 2, 60 + P.wd * .4, (.4 + .5 * fire) * clamp(1 - (Z.floor - y) / 260, 0, 1)); }; return true;
  };

  // ================================================================ what the air carries: a balloon, a kite, a leaf, a snowflake, an umbrella
  /** a balloon is lighter than the air: it rises, rubs along the top, goes where the wind goes; its string hangs from it and swings (a real chain) */
  Y.balloon = (b) => {
    let P = b.P, S = b.S; b.eyes = eyesOf(P, S); const kite = b.id === "kite"; let m = middle(S, [P.cx, P.t + P.ht * .3, .5]); if (m.i < 0) return "jelly";
    const under = () => { let y = -1e9, x = 0; for (let i = 0; i < P.n; i++) if (P.y0[i] > y) { y = P.y0[i]; x = P.x0[i]; } return [x, y]; };
    { const [x, y] = under(), body = m.y + m.t * 1.35; if (y < body + P.ht * .12) { const l = clamp(P.D * .6, 60, 150); P = lend(b, [arcLine(24, (u) => [x + sin(u * 7) * 7 * u, y + u * l])]); S = b.S; m = middle(S, [P.cx, P.t + P.ht * .2, .5]); } }
    const src = [m.i]; src.x = m.x; src.y = m.y; const R = b.R = bones(P, S, src, m.t * .96, max(P.D / 16, S.c * 2.2)); for (let i = 1; i < R.n; i++) { R.role[i] = R.thick[i] > R.thick[0] * .5 ? 1 : 0; limber(R, i, .55 * sqrt(160 / max(50, R.long[i] * R.B)), .06, kite ? 5 : 1.6, max(1, R.long[i])); R.bend[i] = .9; }
    put(b); b.x = b.cx = R.rx[0]; b.y = b.cy = R.ry[0]; const top = b.cy - P.t, sq = spring(3.4, .12), hw = m.t * 1.25, line = clamp((Z.floor - b.cy) * 1.02, 200, 640), hand = [clamp(b.cx + (b.cx < Z.w / 2 ? 130 : -130), 80, Z.w - 80), Z.floor - 6]; let gust = 0; b.info = kite ? "kite" : b.lent ? "lent" : "string"; hands(b, (x, y) => { b.vx += sign(b.x - x || 1) * 260; b.vy += y < b.y ? 260 : -200; sq.v += 3; b.va += (b.r() - .5) * 5; });
    b.step = (dt, t) => {
      if (b.held) { hold(b, dt); if (!kite) b.a += (0 - b.a) * dt * 2; }
      else {
        const wx = Z.wind(b.x, kite ? 1.7 : 1) + 24 * sin(t * .7); gust += (wx - gust) * dt * 2;
        if (kite && !b.leave) { const dx = b.x - hand[0], dy = b.y - hand[1], d = hypot(dx, dy) || 1, ux = dx / d, uy = dy / d; b.vx += ((gust - b.vx) * 1.5 + 90 * sin(t * 1.1)) * dt; b.vy += (240 - gust * 3.1 - b.vy * 1.5 + 70 * sin(t * 1.7 + 1)) * dt; b.x += b.vx * dt; b.y += b.vy * dt; const D2 = hypot(b.x - hand[0], b.y - hand[1]); if (D2 > line) { const k = line / D2; b.x = hand[0] + (b.x - hand[0]) * k; b.y = hand[1] + (b.y - hand[1]) * k; const vr = b.vx * ux + b.vy * uy; if (vr > 0) { b.vx -= vr * ux; b.vy -= vr * uy; } } if (b.y > Z.floor - 120) b.vy -= 500 * dt; b.a += (clamp(atan2(b.x - hand[0], hand[1] - b.y) * .5 + .1 * sin(t * 2.6), -.7, .7) - b.a) * min(1, dt * 3); }
        else { const calm = .5 + .5 * sin(t * .32); b.vx += (gust * .55 - b.vx) * dt * .8; b.vy += ((b.leave ? -340 : -95 * calm + 45 * (1 - calm)) - b.vy * .9) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += (clamp(b.vx * .0012, -.2, .2) + .05 * sin(t * 1.3) - b.a) * min(1, dt * 2) + b.va * dt; b.va -= b.va * dt * 2; }
        if (!b.leave) { if (b.y < top + 6) { b.y = top + 6; if (b.vy < -30) { sq.v += min(3, -b.vy * .012); X.snd(b, "bump", -b.vy); } b.vy *= -.35; } if (b.x < hw + 6) { b.x = hw + 6; b.vx = abs(b.vx) * .5 + 10; } if (b.x > Z.w - hw - 6) { b.x = Z.w - hw - 6; b.vx = -abs(b.vx) * .5 - 10; } const lo = Z.floor - (R.role.length > 1 ? P.b - b.cy : 60) * .9; if (b.y > lo) { b.y = lo; b.vy = min(b.vy, -30); } } else if (b.y < -P.ht * 1.3 || b.t > b.bye + 12) b.gone = true;
      }
      sq.to(0, dt); const s = clamp(sq.x, -.16, .2); R.ky = 1 - s; R.kx = 1 + s; R.x[0] = b.x; R.y[0] = b.y; R.a[0] = b.a; sway(R, dt, { wind: (x) => Z.wind(x, kite ? 1.6 : .8), gy: kite ? 260 : 420 });
    };
    b.skin = () => skin(R, P); if (kite) b.back = (q) => { if (b.t < .6 || b.leave) return; const mx = (b.x + hand[0]) / 2 + 20 * sin(b.t), my = (b.y + hand[1]) / 2 + 26; q.strokeStyle = "rgba(220,235,255,.5)"; q.lineWidth = 1.8; q.beginPath(); q.moveTo(b.x, b.y); q.quadraticCurveTo(mx, my, hand[0], hand[1]); q.stroke(); }; return true;
  };

  /** a thin thing falls as thin things do: the air holds it flat-on and lets it slip along its edge, so it goes from side to side, turns, lies down; a gust
   *  takes it up again. An umbrella comes down like a parachute */
  Y.leaf = (b) => {
    const P = b.P; b.eyes = eyesOf(P, b.S); put(b); const umb = b.id === "umbrella", snow = b.id === "snowflake", K = umb ? { g: 420, n: 2.6, t: 1.4, q: 0, up: 9 } : snow ? { g: 300, n: 3.2, t: 2.4, q: .004, up: 0 } : { g: 620, n: 4.4, t: .55, q: .012, up: 0 }, curl = spring(1.6, .12), low = [], tall = P.wd < P.ht; b.va = (b.r() < .5 ? -1 : 1) * (snow ? 1.2 : umb ? .3 : 1.6); let lie = 0; for (let i = 0; i < P.n; i += max(1, floor(P.n / 26))) low.push([P.x0[i] - b.cx, P.y0[i] - b.cy]);
    hands(b, (x, y) => { lie = 0; b.vy = -420; b.vx = clamp((b.x - x) * 5, -300, 300); b.va += (b.r() - .5) * 6; });
    b.step = (dt, t) => {
      if (b.held) { hold(b, dt); curl.to(clamp(b.vy * .0004, -.3, .3), dt); lie = 0; return; }
      const gust = Z.wind(b.x, 1), on = tall && !umb ? b.a + PI / 2 : b.a, c = cos(on), s = sin(on), rx = b.vx - gust * .75, ry = b.vy, ut = rx * c + ry * s, un = -rx * s + ry * c;
      if (lie > 0) { lie -= dt; b.vx *= 1 - 6 * dt; b.x += b.vx * dt; if ((lie <= 0 || gust > 190) && !b.leave) { lie = 0; X.snd(b, "lift", 1); b.vy = -(260 + b.r() * 240) - (gust > 190 ? 160 : 0); b.vx = 60 + gust * .8 * (b.x > Z.w * .7 ? -1 : 1); b.va = (b.r() - .5) * 7; X.dust(b.x, Z.floor, 3, 90); } if (b.leave) { b.alpha = max(0, b.alpha - dt * 1.4); if (b.alpha <= 0) b.gone = true; } curl.to(0, dt); return; }
      const fn = -K.n * un * (1 + abs(un) / 240), ft = -K.t * ut; b.vx += (ft * c - fn * s) * dt; b.vy += (K.g + ft * s + fn * c) * dt; b.va += (K.q * ut * un * (snow ? .15 : 1) / 6 - b.va * (umb ? 1.4 : snow ? .1 : 1.1) - K.up * sin(b.a)) * dt; b.va = clamp(b.va, -7, 7); b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; curl.to(clamp(un * .0011, -.32, .32), dt);
      if (!b.leave) { if (b.x < 20) { b.x = 20; b.vx = abs(b.vx) * .6 + 30; } if (b.x > Z.w - 20) { b.x = Z.w - 20; b.vx = -abs(b.vx) * .6 - 30; } }
      let d = -1e9, dx = 0; const ca = cos(b.a), sa = sin(b.a); for (const [qx, qy] of low) { const y = sa * qx + ca * qy; if (y > d) { d = y; dx = ca * qx - sa * qy; } } if (b.y + d > Z.floor) { b.y = Z.floor - d; b.vy = min(0, b.vy) * .2; b.va += (dx > 0 ? -1 : 1) * min(abs(dx), 60) * .12 * (umb ? .3 : 1); b.vx *= .8; if (abs(b.va) < 1.3 || b.y > Z.floor - P.D * .3) { lie = 1.6 + b.r() * 2.4; X.snd(b, "lie", 1); } }
    };
    b.skin = () => { const hw = max(20, P.wd / 2), hh = max(20, P.ht / 2), k = curl.x, w = b.t * 8; pose(b, (q) => { if (snow) { const r = 1 + .05 * sin(b.t * 5); q[0] *= r; q[1] *= r; return; } if (umb) { const u = q[0] / hw; if (q[1] < 0) q[1] -= k * hh * .6 * u * u * -1; return; } const u = tall ? q[1] / hh : q[0] / hw, o = k * u * u + .03 * sin(w + u * 4) * u; if (tall) q[0] += o * hh; else q[1] -= o * hw; }); }; return true;
  };

  // ================================================================ the sky: the sun, the moon, a star, a cloud, the rain, a tornado
  /** the sun: its fire moves: each ray grows and shrinks in its own time and the crown turns slowly about the face; poked, it flares */
  Y.sun = (b) => {
    const P = b.P, S = b.S; b.eyes = eyesOf(P, S); const m = middle(S); if (m.i < 0) return "jelly"; let c = null; for (let k = 0; k < P.m; k++) { const o = circle(P, P.from[k], P.to[k]); if (o && o.e < .3 && o.round > .65 && o.r > P.D * .1 && (!c || o.r > c.r) && o.r < P.D * .5) c = o; } const cx = c ? c.x : m.x, cy = c ? c.y : m.y, r = c ? c.r * 1.04 : m.t * .95;
    const ray = new Uint8Array(P.n), of = new Float32Array(P.n); for (let k = 0; k < P.m; k++) { let out = 0, sx = 0, sy = 0; for (let i = P.from[k]; i < P.to[k]; i++) { const dx = P.x0[i] - cx, dy = P.y0[i] - cy, d = hypot(dx, dy); if (d > r * 1.02) out++; sx += dx; sy += dy; } const n = P.to[k] - P.from[k]; if (out > n * .5) for (let i = P.from[k]; i < P.to[k]; i++) { ray[i] = 1; of[i] = n * P.q > P.D * .9 ? atan2(P.y0[i] - cy, P.x0[i] - cx) : atan2(sy, sx); } }
    put(b); b.cx = b.x = cx; b.cy = b.y = cy; const home = [cx, cy], g = giving(b, 2, .15, .3); let flare = 0; b.info = c ? "face" : "round"; hands(b, () => { flare = 1; g.q.v += 2; for (let i = 0; i < 18; i++) { const a = b.r() * TAU; X.flame(b.x + cos(a) * r, b.y + sin(a) * r, cos(a) * 260, sin(a) * 260, 10); } });
    b.loose = ray;
    b.step = (dt, t) => { flare = max(0, flare - dt * .7); if (b.held) { const h = b.held; b.vx = (h.tx - h.gx - b.x) * 9; b.vy = (h.ty - h.gy - b.y) * 9; home[0] = b.x; home[1] = b.y; } else { b.vx += ((home[0] + 16 * sin(t * .5) - b.x) * 6 - b.vx * 2.4) * dt; b.vy += ((home[1] + 10 * sin(t * .8) - b.y) * 6 - b.vy * 2.4) * dt; } b.x += b.vx * dt; b.y += b.vy * dt; g.step(dt, b.vx, b.vy); if (b.r() < dt * (5 + 30 * flare)) { const a = b.r() * TAU; X.flame(b.x + cos(a) * r * 1.1, b.y + sin(a) * r * 1.1, cos(a) * 70, sin(a) * 70 - 30, 6 + b.r() * 6); } if (b.leave) { home[1] += 330 * dt; if (b.y > Z.h + P.ht) b.gone = true; } };
    b.free = () => {}; b.skin = () => { const T = b.t, tu = T * .22 + flare * .6; pose(b, (q, i) => { const d = hypot(q[0], q[1]); if (d < 1) return; if (ray[i]) { const o = of[i], l = 1 + .16 * sin(T * 3.1 + o * 5) + .09 * sin(T * 7.3 - o * 3) + .55 * flare, a = atan2(q[1], q[0]) + tu + .05 * sin(T * 4 + o * 7 + d * .06), e = r + max(0, d - r) * l + min(0, d - r); q[0] = cos(a) * e; q[1] = sin(a) * e; } else { const e = 1 + .018 * sin(T * 2.2); q[0] *= e; q[1] *= e; } }); };
    b.back = (q) => { const p = 1 + .05 * sin(b.t * 2.2) + .4 * flare; glow(q, "y", b.x, b.y, P.D * .85 * p, .3 + .25 * flare); glow(q, "o", b.x, b.y, P.D * 1.15 * p, .16); }; return true;
  };
  /** the moon hangs in the sky from a thread and swings; small stars wake up around it */
  Y.sky = (b) => {
    const P = b.P; b.eyes = eyesOf(P, b.S); put(b); const g = giving(b, 2, .15, .35), l = 300; let px = b.cx, py = P.t - l + (P.cy - P.t), th = .001, w = .55; const L0 = b.cy - py, st = Array.from({ length: 9 }, () => { const a = b.r() * TAU, d = P.D * (.75 + b.r() * .6); return [cos(a) * d * 1.3, sin(a) * d * .8, 2 + b.r() * 3, b.r() * TAU]; });
    hands(b, (x) => { w += sign(b.x - x || 1) * 1.1; }); b.free = (h) => { th = clamp(atan2(b.x - px, b.y - py), -1.2, 1.2); px = clamp(px + (b.x - px) * .7, 60, Z.w - 60); py = b.y - L0 * cos(th); px = b.x - L0 * sin(th); w = clamp(h.vx / L0, -2.5, 2.5); };
    b.step = (dt) => { if (b.held) { hold(b, dt); g.step(dt, b.vx, b.vy); return; } w += (-G / L0 * sin(th) * .55 - w * .08) * dt; if (abs(th) < .02 && abs(w) < .12) w += sign(w || 1) * .1; th += w * dt; if (b.leave) { py -= 260 * dt; if (b.y < -P.ht) b.gone = true; } const x = px + L0 * sin(th), y = py + L0 * cos(th); b.vx = (x - b.x) / dt; b.vy = (y - b.y) / dt; b.x = x; b.y = y; b.a = -th; g.step(dt, clamp(b.vx, -900, 900), clamp(b.vy, -900, 900)); };
    b.skin = () => pose(b); b.back = (q) => { glow(q, "w", b.x, b.y, P.D * .85, .2 + .04 * sin(b.t * 1.7)); const f = clamp((b.t - 1) / 1.5, 0, 1); q.strokeStyle = "rgba(200,220,255,.16)"; q.lineWidth = 1.5; q.beginPath(); q.moveTo(b.x - (b.x - px) * .16, b.y - (b.y - py) * (P.ht * .5 / L0)); q.lineTo(px, py); q.stroke(); for (const [x, y, r, p] of st) { const a = f * (.35 + .65 * sin(b.t * 2.1 + p) ** 2), e = r * (1 + a); q.strokeStyle = "rgba(255,250,215," + a + ")"; q.lineWidth = 1.6; q.beginPath(); q.moveTo(b.x + x - e * 2, b.y + y); q.lineTo(b.x + x + e * 2, b.y + y); q.moveTo(b.x + x, b.y + y - e * 2); q.lineTo(b.x + x, b.y + y + e * 2); q.stroke(); } }; return true;
  };
  /** a star: it twinkles where it is, then falls as a shooting star over the screen, bounces and goes up to its place again */
  Y.star = (b) => {
    const P = b.P; b.eyes = eyesOf(P, b.S); put(b); const g = giving(b, 3, .12, .4), R0 = P.D / 2, w = wish(b, { top: 10, low: () => Z.h * .55, t: 5 }); let act = "hang", at = 0, long = 1.6, tw = 0; const say = (a, l) => { act = a; at = 0; long = l || 1; X.snd(b, a, abs(b.vx || 0)); }; hands(b, (x, y) => { say("shoot"); b.vx = (b.x < Z.w / 2 ? 1 : -1) * (520 + b.r() * 200); b.vy = -240; b.va = sign(b.vx) * 9; }); const fr = b.free; b.free = (h) => { fr(h); say("shoot"); b.va = b.vx * .012; };
    b.step = (dt, t) => {
      at += dt; tw += dt; w.step(dt); if (b.held) { hold(b, dt); g.step(dt, b.vx, b.vy); return; }
      if (act === "hang") { b.vx += ((w.x - b.x) * 1.6 - b.vx * 2.2) * dt; b.vy += ((w.y - b.y) * 1.6 - b.vy * 2.2) * dt; b.va += (-b.a * 14 - b.va * 3) * dt; if (at > 5.5 && !b.leave) { say("shoot"); b.vx = (b.x < Z.w / 2 ? 1 : -1) * (380 + b.r() * 240); b.vy = -120; b.va = sign(b.vx) * 8; } }
      else { b.vy += G * .5 * dt; if (b.y > Z.floor - R0 * .8 && b.vy > 0) { b.y = Z.floor - R0 * .8; X.snd(b, "bounce", b.vy); b.vy *= -.72; b.vx *= .86; g.q.v += 2.6; X.dust(b.x, Z.floor, 4, 140); for (let i = 0; i < 6; i++) X.glint(b.x, Z.floor - 6, b.r() * 360, 240); } if ((b.x < R0 && b.vx < 0) || (b.x > Z.w - R0 && b.vx > 0)) { if (!b.leave) b.vx *= -.8; } if (b.r() < dt * 40) X.glint(b.x - b.vx * .03, b.y, b.r() * 360, 60); if (at > 3.4) { say("hang"); b.a = wrap(b.a); w.new(); } }
      b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; if (act === "hang") inside(b); if (b.r() < dt * 3) X.glint(b.x + (b.r() - .5) * P.wd, b.y + (b.r() - .5) * P.ht, b.r() * 360, 50); g.step(dt, b.vx, b.vy);
    };
    b.skin = () => { pose(b, (q) => { const d = hypot(q[0], q[1]) / R0, a = atan2(q[1], q[0]), l = 1 + .14 * sin(tw * 4.2 + a * 2) * d * d; q[0] *= l; q[1] *= l; }); }; b.back = (q) => glow(q, "y", b.x, b.y, P.D * .8, .2 + .1 * sin(tw * 5)); return true;
  };
  /** a cloud: its lumps swell and sink, the wind takes it over the screen; it gets heavy, rains (each drop falls and breaks on the floor) and is light
   *  again. The rain he drew under it falls and is drawn up again */
  Y.cloud = (b) => {
    const P = b.P; put(b); const drops = new Int16Array(P.n).fill(-1), fall = []; if (P.m > 2) { const bx = boxes(P), big = bx.reduce((a, o) => (o.w * o.h > a.w * a.h ? o : a), bx[0]); if (big.y1 < P.b - P.ht * .1) for (const o of bx) if (o.k !== big.k && max(o.w, o.h) < P.D * .45 && o.y > big.y0 + big.h * .75) { fall.push({ y0: o.y0, h: o.h, x: o.x, y: 0, v: 0, wait: b.r() * 1.4, big }); for (let i = P.from[o.k]; i < P.to[o.k]; i++) drops[i] = fall.length - 1; } }
    const body = fall.length ? boxOf(P, boxes(P).reduce((a, o) => (o.w * o.h > a.w * a.h ? o : a)).k) : { x0: P.l, x1: P.r, y0: P.t, y1: P.b, x: P.cx, y: P.cy, w: P.wd, h: P.ht }; b.cx = b.x = body.x; b.cy = b.y = body.y; const g = giving(b, 1.1, .14, .3), home = b.y, rainy = b.id === "rain" || fall.length > 0; let wet = rainy ? .6 : 0, rain = 0, flash = 0; b.info = "drops" + fall.length;
    hands(b, () => { rain = max(rain, 2.4); wet = 1; g.q.v += 2.4; flash = b.r() < .5 ? .35 : 0; if (flash) X.snd(b, "flash", 1); });
    b.step = (dt, t) => {
      flash = max(0, flash - dt); b.loud = rain > 0 ? 1 : 0; if (b.held) { hold(b, dt); b.a += (0 - b.a) * dt * 5; b.va *= 1 - dt * 4; wet = min(1, wet + dt * .5); if (hypot(b.vx, b.vy) > 260) rain = max(rain, .4); }
      else { const to = b.leave ? 260 : 26 + Z.wind(b.x) * .22; b.vx += (to - b.vx) * dt * .7; b.vy += ((home + 9 * sin(t * .8) - b.y) * 3 - b.vy * 2.2) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += (.02 * sin(t * .6) - b.a) * dt * 3; if (b.x > Z.w + P.wd * .6) { if (b.leave) b.gone = true; b.x = -P.wd * .6; } if (b.x < -P.wd * .7) b.x = -P.wd * .6; wet = min(1.2, wet + dt * (rainy ? .3 : .13)); if (wet >= 1 && rain <= 0) rain = 3 + b.r() * 2.5; }
      if (rain > 0) { rain -= dt; wet = max(0, wet - dt * .33); if (rain <= 0 && !rainy) wet = 0; if (b.r() < dt * (fall.length ? 14 : 30)) X.drop(b.x + (b.r() - .5) * body.w * .78, b.y + body.h * .36, b.vx * .5, 40, Z.floor - 2); }
      for (const d of fall) { if (d.wait > 0) { d.wait -= dt; if (d.wait <= 0) { d.y = 0; d.v = 30; } continue; } d.v += G * .5 * dt; d.y += d.v * dt; if (d.y0 + d.h - b.cy + b.y + d.y > Z.floor) { const x = b.x + d.x - b.cx; for (let i = 0; i < 3; i++) X.drop(x, Z.floor - 3, (b.r() - .5) * 170, -110 - b.r() * 90, Z.floor + 2); d.y = -(d.y0 - (d.big.y0 + d.big.h * .5)); d.v = 0; d.wait = .25 + b.r() * .9; } }
      g.step(dt, b.vx, b.vy, rain > 0 ? .02 : wet * .05); if (b.leave && b.t > b.bye + 14) b.gone = true;
    };
    b.skin = () => { const T = b.t, hw = body.w / 2, hh = max(14, body.h / 2); pose(b, (q, i) => { const j = drops[i]; if (j >= 0) { q[1] += fall[j].y; return; } const a = atan2(q[1] / hh, q[0] / hw), d = 1 + .045 * sin(a * 3 + T * 1.1) + .035 * sin(a * 5 - T * 1.7 + 1) + (rain > 0 ? .012 * sin(T * 40 + a * 9) : 0); q[0] *= d; q[1] = q[1] * d + (q[1] > 0 ? wet * 5 : 0); }); };
    b.front = (q) => { if (flash <= 0) return; const x = b.x + 10, y = b.y + body.h * .4, h = min(230, Z.floor - y); q.strokeStyle = "rgba(255,240,150," + min(1, flash * 5) + ")"; q.lineWidth = 5; q.lineJoin = "miter"; q.beginPath(); q.moveTo(x, y); q.lineTo(x - 20, y + h * .4); q.lineTo(x + 6, y + h * .42); q.lineTo(x - 14, y + h); q.stroke(); }; b.back = (q) => { if (flash > 0) glow(q, "y", b.x, b.y + body.h * .4, 260, flash); }; return true;
  };
  /** a tornado: each height of it turns round the middle line, the middle line bends like a whip, dust goes round its foot */
  Y.tornado = (b) => {
    const P = b.P, n = 14, ax = new Float32Array(n + 1), rw = new Float32Array(n + 1), sd = new Int8Array(P.n); for (let j = 0; j <= n; j++) { let l = 1e9, r = -1e9; for (let i = 0; i < P.n; i++) if (abs((P.b - P.y0[i]) / P.ht * n - j) < 1.1) { l = min(l, P.x0[i]); r = max(r, P.x0[i]); } ax[j] = l < 1e8 ? (l + r) / 2 : (j ? ax[j - 1] : P.cx); rw[j] = l < 1e8 ? max(6, (r - l) / 2) : 8; }
    for (let i = 0; i < P.n; i++) { const j = min(P.n - 1, i + 1); sd[i] = P.sid[j] === P.sid[i] && P.x0[j] < P.x0[i] ? -1 : 1; }
    const at = (i) => { const h = clamp((P.b - P.y0[i]) / P.ht, 0, 1), u = h * n, j = min(n - 1, floor(u)), f = u - j; return [h, lerp(rw[j], rw[j + 1], f), lerp(ax[j], ax[j + 1], f)]; }, co = new Float32Array(P.n), si = new Float32Array(P.n); for (let i = 0; i < P.n; i++) { const [, r, a] = at(i); co[i] = clamp((P.x0[i] - a) / r, -1, 1); si[i] = sqrt(1 - co[i] * co[i]) * sd[i]; } for (let k = 0; k < 14; k++) for (const [s, e, d] of [[0, P.n, 1], [P.n - 1, -1, -1]]) for (let i = s + d; i !== e; i += d) if (P.sid[i] === P.sid[i - d]) si[i] += (si[i - d] - si[i]) * .3;
    put(b); b.y = 0; const y0 = Z.floor - P.b; let v = 90 * (P.cx < Z.w / 2 ? 1 : -1), ph = 0, fast = 0, fall = 0; hands(b, (x) => { fast = 1.6; v = sign(b.x - x || 1) * 190; });
    b.step = (dt, t) => { fast = max(0, fast - dt); b.loud = min(1, .6 + .4 * fast); ph += dt * (7.5 + 6 * fast); if (b.held) { const h = b.held; b.x += (h.tx - h.gx - b.x) * min(1, dt * 6); } else { v += (b.r() - .5) * 900 * dt; v = clamp(v, -230, 230); if (b.leave) v += (b.x < Z.w / 2 ? -500 : 500) * dt * 2; else if (b.x < P.wd * .5) v = abs(v); else if (b.x > Z.w - P.wd * .5) v = -abs(v); b.x += v * dt; } if (b.y < y0) { fall += G * dt; b.y = min(y0, b.y + fall * dt); } b.vx = v; b.vy = 0; if (b.y >= y0 - 2 && b.r() < dt * 26) { const p = X.puff(b.x + (b.r() - .5) * 40, Z.floor - 4, (b.r() - .5) * 260, -60 - b.r() * 90, 6, .26); p.c = "s"; } if (b.leave && (b.x < -P.wd || b.x > Z.w + P.wd || b.t > b.bye + 12)) b.gone = true; };
    b.skin = () => { const T = b.t; for (let i = 0; i < P.n; i++) { const [h, r, a] = at(i), w = ph + 1.1 * sin(ph * .19 - h * 2.6) - 1.1 * sin(-h * 2.6), cw = cos(w), sw = sin(w), k = co[i] * cw - si[i] * sw; P.x[i] = b.x + (a - P.cx) + r * k + P.wd * (.2 * sin(T * 1.9 - h * 3.2) * (.25 + h) - clamp(b.vx, -230, 230) * .0011 * h); P.y[i] = P.y0[i] + b.y + (si[i] * cw + co[i] * sw) * r * .16; } };
    b.back = (q) => X.light(q, b.x, Z.floor + 2, 90, .5); return true;
  };

  // ================================================================ a ball, a face, a heart
  /** a ball: it falls, gives, bounces by what is left in it, the floor's rub turns it, it rolls till it is tired; then it jumps by itself */
  Y.ball = (b) => {
    const P = b.P; b.eyes = eyesOf(P, b.S); let c = null; for (let k = 0; k < P.m; k++) { const o = circle(P, P.from[k], P.to[k]); if (o && o.e < .25 && o.round > .7 && (!c || o.r > c.r)) c = o; } if (!c || c.r < P.D * .3) { if (P.wd / P.ht > 1.6 || P.ht / P.wd > 1.6) return "jelly"; c = { x: P.cx, y: P.cy, r: P.D / 2 }; }
    put(b); b.cx = b.x = c.x; b.cy = b.y = c.y; const r = c.r + 2, sq = spring(4.5, .13); let still = 0, side = 1, first = true; hands(b, (x, y) => { b.vx += clamp((b.x - x) * 9, -420, 420); b.vy = -620; b.va += (b.r() - .5) * 8; still = 0; });
    b.step = (dt, t) => {
      if (first) { first = false; b.vx = (b.x < Z.w / 2 ? 1 : -1) * 130; } if (b.held) { hold(b, dt); sq.to(0, dt); return; }
      b.vy += G * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.va * dt; side = 0; const hit = (v) => { if (v > 60) { X.snd(b, "bounce", v); sq.v += clamp(v * .0055, 0, 4.2); if (v > 300) X.dust(b.x, Z.floor, 5, 150); } };
      if (b.y > Z.floor - r) { b.y = Z.floor - r; if (b.vy > 40) hit(b.vy); b.vy = b.vy > 70 ? -b.vy * .74 : 0; const slip = b.vx - b.va * r, k = b.vy ? .3 : min(1, dt * 10); b.vx -= slip * k * .33; b.va += slip * k * .67 / r; b.vx *= 1 - .25 * dt; if (!b.vy) { still = abs(b.vx) < 40 ? still + dt : still; if (still > 1.3 && !b.leave) { still = 0; b.vy = -(480 + b.r() * 260); b.vx += (b.x < Z.w / 2 ? 1 : -1) * (60 + b.r() * 220); sq.v -= 2.4; } } }
      if (b.leave) { b.vx += (b.x < Z.w / 2 ? -1 : 1) * 500 * dt; if (b.x < -r * 2 || b.x > Z.w + r * 2 || b.t > b.bye + 10) b.gone = true; } else { if (b.x < r) { b.x = r; hit(-b.vx); b.vx = abs(b.vx) * .78; } if (b.x > Z.w - r) { b.x = Z.w - r; hit(b.vx); b.vx = -abs(b.vx) * .78; } } if (b.y < r && b.vy < 0) { b.y = r; b.vy *= -.6; } sq.to(0, dt);
    };
    b.skin = () => { const s = clamp(sq.x, -.22, .34), co = cos(b.a), si = sin(b.a), low = b.y + r; for (let i = 0; i < P.n; i++) { const dx = P.x0[i] - b.cx, dy = P.y0[i] - b.cy, x = co * dx - si * dy, y = si * dx + co * dy; P.x[i] = b.x + x * (1 + s * .7); P.y[i] = low - (low - (b.y + y)) * (1 - s); } }; b.back = (q) => X.light(q, b.x, Z.floor + 2, r * (1.3 - .5 * clamp((Z.floor - r - b.y) / 400, 0, 1)), .55 * clamp(1 - (Z.floor - r - b.y) / 420, .1, 1)); return true;
  };
  /** a heart: it beats (two beats close together, then a rest), each beat runs from its middle to its edge; touched, it beats quicker */
  Y.heart = (b) => {
    const P = b.P; b.eyes = eyesOf(P, b.S); put(b); const g = giving(b, 2.2, .14, .4), R0 = P.D / 2, w = wish(b, { top: 20, low: () => Z.floor - 40, t: 6 }); let rate = 1.15, ph = 0; hands(b, (x, y) => { rate = min(2.7, rate + .7); b.vy -= 200; b.vx += (b.x - x) * 1.5; for (let i = 0; i < 8; i++) X.glint(b.x + (b.r() - .5) * P.wd, b.y, 330 + b.r() * 40, 200); });
    b.step = (dt, t) => { w.step(dt); rate += (1.15 - rate) * dt * .25; const was = ph; ph += dt * rate; if (floor(ph) !== floor(was)) b.vy -= 26; if (floor(ph - .1) !== floor(was - .1)) X.snd(b, "beat", rate); if (b.held) hold(b, dt); else { b.vx += (clamp((w.x - b.x) * .35, -60, 60) - b.vx) * dt * 1.4; b.vy += (clamp((w.y - b.y) * .35, -50, 50) - b.vy) * dt * 1.4; b.x += b.vx * dt; b.y += b.vy * dt; inside(b); b.a += (.09 * sin(t * 1.2) - b.a) * dt * 4; } g.step(dt, b.vx, b.vy); if (b.leave) { b.vy -= 300 * dt; } };
    const thump = (u) => { u -= floor(u); const k = (x, c) => { const d = (x - c) / .055; return d < -2 ? 0 : exp(-d * d * (d < 0 ? 1 : .28)); }; return k(u, .1) + .62 * k(u, .32); };
    b.skin = () => pose(b, (q) => { const d = hypot(q[0], q[1]) / R0, k = 1 + .15 * thump(ph - d * .05) * (.5 + .6 * d) - .015; q[0] *= k; q[1] *= k; }); b.back = (q) => { const k = thump(ph); glow(q, "o", b.x, b.y, P.D * (.65 + .2 * k), .1 + .22 * k); }; return true;
  };

  // ================================================================ things of the house: a house, a candle, a fire, a clock, a cup, a windmill
  /** a house is made of soft stuff: it comes down, gives and stands; then it breathes, its chimney smokes, its windows light up one after the other;
   *  poked, it shakes like a jelly */
  Y.house = (b) => {
    const P = b.P, S = b.S; put(b); b.cy = b.y = P.b; const g = { sh: spring(2.2, .07), q: spring(3, .1) }, bx = boxes(P), win = []; for (const o of bx) { const shut = hypot(P.x0[P.from[o.k]] - P.x0[P.to[o.k] - 1], P.y0[P.from[o.k]] - P.y0[P.to[o.k] - 1]) < max(o.w, o.h) * .4; if (shut && o.w > P.wd * .05 && o.w < P.wd * .42 && o.h > P.ht * .04 && o.h < P.ht * .5 && o.x0 > P.l + P.wd * .02 && o.x1 < P.r - P.wd * .02 && S.g[S.cell(o.x, o.y)] && win.length < 8) win.push({ ...o, on: 0, to: 0, next: 1.2 + b.r() * 4 }); }
    // the chimney: a narrow top beside the ridge, else the ridge itself
    const top = []; for (let j = 0; j < 24; j++) { let y = 1e9; for (let i = 0; i < P.n; i++) if (abs((P.x0[i] - P.l) / P.wd * 24 - j - .5) < .7) y = min(y, P.y0[i]); top.push(y); } let ch = null; for (let j = 1; j < 23; j++) if (top[j] < 1e8 && top[j] <= top[j - 1] && top[j] <= top[j + 1]) { const w = [1, 2, 3, 4].map((e) => max(top[max(0, j - e)], -1e9) - top[j] > P.ht * .07 && (top[min(23, j + e)] || 0) - top[j] > P.ht * .07).indexOf(true); if (w >= 0 && w < 3 && (!ch || abs(j - 11.5) > abs(ch.j - 11.5))) ch = { j, x: P.l + (j + .5) * P.wd / 24, y: top[j] }; } b.look = { vent: !!ch && abs(ch.j - 11.5) > 2.6 }; if (!ch) { const j = top.indexOf(min(...top)); ch = { j, x: P.l + (j + .5) * P.wd / 24, y: top[j] }; } b.vent = (x, y) => { ch.x = x; ch.y = y; };   // (a chimney of hers: the smoke comes out of it from then on)
    let v = 0, on = false, smoke = 0, party = 8 + b.r() * 6, pt = 0; const H = max(30, P.ht); b.info = "win" + win.length; const free0 = Z.floor - P.b < 60 ? 0 : 1; hands(b, (x) => { g.sh.v += sign(b.x - x || 1) * 2.4; g.q.v += 1.4; for (const o of win) { o.to = 1; o.next = 2 + b.r() * 3; } }); b.free = (h) => { v = clamp(h.vy, -700, 500); b.vx = clamp(h.vx, -400, 400); on = false; };
    b.step = (dt, t) => {
      if (b.held) { const h = b.held, x = b.x, y = b.y; b.x += (h.tx - h.gx - b.x) * min(1, dt * 11); b.y += (h.ty - h.gy - b.y) * min(1, dt * 11); g.sh.to(clamp((x - b.x) / dt * .0004, -.3, .3), dt); g.q.to(-.05, dt); on = false; v = 0; return; }
      if (!on) { v += G * dt; b.y += v * dt; b.x += b.vx * dt; if (b.y >= Z.floor) { b.y = Z.floor; if (v > 130) { X.snd(b, "land", v); g.q.v += min(3.6, v * .0036); g.sh.v += (b.r() - .5) * 2 + b.vx * .003; X.dust(b.x, Z.floor, 9, 260); v *= -.18; } else { on = true; v = 0; } b.vx *= .4; } if (b.x < P.wd * .4) b.x = P.wd * .4; if (b.x > Z.w - P.wd * .4) b.x = Z.w - P.wd * .4; }
      party -= dt; if (party < 0) { party = 9 + b.r() * 6; pt = 3.2; X.snd(b, "party", 1); } pt = max(0, pt - dt); const beat = pt > 0 ? sin(min(1, pt) * PI / 2) : 0; g.sh.to(.13 * beat * sin(t * TAU * 1.05) + .008 * sin(t * 1.3), dt); g.q.to(.05 * beat * cos(t * TAU * 2.1) + .012 * sin(t * 1.9), dt);
      for (const o of win) { o.next -= dt; if (o.next < 0) { const was = o.to; o.next = 2.5 + b.r() * 5; o.to = o.to ? (b.r() < .4 ? 0 : 1) : 1; if (o.to !== was) X.snd(b, "window", o.to); } o.on += (o.to - o.on) * min(1, dt * 9); }
      smoke -= dt; if (on && smoke < 0) { smoke = (.34 + b.r() * .2) * (pt > 0 ? .5 : 1); const [x, y] = at(ch.x, ch.y); X.puff(x, y - 4, 6 + b.r() * 14, -46 - b.r() * 30, 7 + b.r() * 4, .32); } if (b.leave) { b.alpha -= dt * 1.6; if (b.alpha <= 0) b.gone = true; }
    };
    const at = (x, y) => { const h = (b.cy - y) / H, dx = x - b.cx, q = g.q.x; return [b.x + dx * (1 + q * .8 + .5 * q * sin(PI * clamp(h, 0, 1))) + g.sh.x * H * h * (.35 + .65 * h), b.y - (b.cy - y) * (1 - q)]; };
    b.skin = () => { for (let i = 0; i < P.n; i++) { const p = at(P.x0[i], P.y0[i]); P.x[i] = p[0]; P.y[i] = p[1]; } };
    b.back = (q) => { X.light(q, b.x, Z.floor + 2, P.wd * .7, .5 * clamp(1 - (Z.floor - b.y) / 220, 0, 1)); for (const o of win) if (o.on > .03) { q.fillStyle = "rgba(255,205,95," + o.on * (.4 + .05 * sin(b.t * 9 + o.x)) + ")"; q.beginPath(); for (let i = P.from[o.k]; i < P.to[o.k]; i++) i === P.from[o.k] ? q.moveTo(P.x[i], P.y[i]) : q.lineTo(P.x[i], P.y[i]); q.fill(); } }; return true;
  };
  /** a candle, a cake: the flames on it are fire: they lean with the air, tremble, light what is around; poked, they go out in smoke and catch again */
  Y.candle = (b) => {
    const P = b.P, S = b.S; b.eyes = eyesOf(P, S); put(b); b.cy = b.y = P.b; const bx = boxes(P), cake = b.id === "cake", tip = [], fl = new Int16Array(P.n).fill(-1);
    for (const o of bx) { if (o.y1 < P.t + P.ht * (cake ? .42 : .5) && max(o.w, o.h) < P.D * (cake ? .24 : .42) && o.h > P.ht * .03 && P.m > 1 && tip.length < 8) { const thin = o.w < o.h * .35; if (!thin && o.y1 < P.t + P.ht * .45) { tip.push({ x: o.x, y: o.y1, h: o.h, own: true }); for (let i = P.from[o.k]; i < P.to[o.k]; i++) fl[i] = tip.length - 1; } } }
    if (!tip.length) { const c = Array.from({ length: 30 }, () => 1e9), px = []; for (let i = 0; i < P.n; i++) { const j = clamp(floor((P.x0[i] - P.l) / P.wd * 30), 0, 29); if (P.y0[i] < c[j]) { c[j] = P.y0[i]; px[j] = P.x0[i]; } } for (let j = 0; j < 30 && tip.length < 8; j++) if (c[j] < P.t + P.ht * .4 && c[j] <= (c[j - 1] || 1e9) && c[j] < (c[j + 1] || 1e9)) tip.push({ x: px[j], y: c[j] - 2, h: P.ht * .09, own: false }); if (!tip.length) tip.push({ x: P.cx, y: P.t, h: P.ht * .12 }); }
    b.loose = Uint8Array.from(fl, (j) => (j >= 0 ? 1 : 0));
    const sh = spring(2.4, .07), qq = spring(3.2, .1); let v = 0, on = false, out = 0, em = 0; for (const o of tip) o.k = 1; b.info = "flames" + tip.length; hands(b, (x) => { sh.v += sign(b.x - x || 1) * 1.8; qq.v += 1.2; if (out <= 0) { out = 2.4; X.snd(b, "out", tip.length); for (const o of tip) { const p = at(o.x, o.y); for (let i = 0; i < 4; i++) X.puff(p[0], p[1], 14 * (b.r() - .3), -40 - b.r() * 40, 5, .35); } } }); b.free = (h) => { v = clamp(h.vy, -600, 500); on = false; };
    b.step = (dt, t) => { if (out > 0 && out <= dt) X.snd(b, "light", 1); out = max(0, out - dt); if (b.held) { const h = b.held, x = b.x; b.x += (h.tx - h.gx - b.x) * min(1, dt * 11); b.y += (h.ty - h.gy - b.y) * min(1, dt * 11); sh.to(clamp((x - b.x) / dt * .0004, -.3, .3), dt); on = false; v = 0; } else { if (!on) { v += G * dt; b.y += v * dt; if (b.y >= Z.floor) { b.y = Z.floor; if (v > 130) { X.snd(b, "land", v); qq.v += min(3.4, v * .0036); X.dust(b.x, Z.floor, 6, 200); v *= -.18; } else { on = true; v = 0; } } } sh.to(.012 * sin(t * 1.7), dt); } qq.to(0, dt); for (const o of tip) o.k += ((out > 0 ? 0 : 1) - o.k) * min(1, dt * (out > 0 ? 14 : 5)); em += dt * 9 * tip.length; while (em > 1) { em--; const o = tip[floor(b.r() * tip.length)]; if (o && o.k > .5) { const p = at(o.x, o.y); X.flame(p[0], p[1] - o.h * .35, 0, -26, clamp(o.h * .32, 4, 13) * (o.own ? .7 : 1)); } } if (b.leave) { b.alpha -= dt * 1.6; if (b.alpha <= 0) b.gone = true; } };
    const at = (x, y) => { const h = (b.cy - y) / P.ht; return [b.x + (x - b.cx) * (1 + qq.x * .8) + sh.x * P.ht * h * h, b.y - (b.cy - y) * (1 - qq.x)]; };
    b.skin = () => { for (let i = 0; i < P.n; i++) { let x = P.x0[i], y = P.y0[i]; const j = fl[i]; if (j >= 0) { const o = tip[j], u = clamp((o.y - y) / max(8, o.h), 0, 1.1); y = o.y - (o.y - y) * o.k * (1 + .13 * sin(b.t * 13 + j * 2) + .08 * sin(b.t * 29 + j)); x = o.x + (x - o.x) * (.25 + .75 * o.k) * (1 + .1 * sin(b.t * 17 + j)) + u * u * o.h * (.17 * sin(b.t * 9.3 + j * 1.7) + Z.wind(b.x) * .0011); } const p = at(x, y); P.x[i] = p[0]; P.y[i] = p[1]; } };
    b.back = (q) => { X.light(q, b.x, Z.floor + 2, P.wd * .8, .5 * clamp(1 - (Z.floor - b.y) / 220, 0, 1)); for (const o of tip) { const p = at(o.x, o.y - o.h * .5); glow(q, "o", p[0], p[1], (46 + o.h) * (1 + .06 * sin(b.t * 13)), .42 * o.k); } }; return true;
  };
  /** a fire: its tongues climb all the time, the higher the freer, the wind lies on them; sparks fly out of it */
  Y.fire = (b) => {
    const P = b.P; put(b); b.cy = b.y = P.b; let v = 0, em = 0, big = 0, lean = 0, spk = 0; hands(b, () => { big = 1; for (let i = 0; i < 14; i++) X.glint(b.x + (b.r() - .5) * P.wd * .6, b.y - P.ht * .5, 20 + b.r() * 35, 320); });
    b.step = (dt, t) => { big = max(0, big - dt * .6); b.loud = (.65 + .35 * big) * b.alpha; if (b.held) { const h = b.held, x = b.x; b.x += (h.tx - h.gx - b.x) * min(1, dt * 10); b.y += (h.ty - h.gy - b.y) * min(1, dt * 10); lean += (clamp((x - b.x) / dt * .0011, -.7, .7) - lean) * dt * 9; v = 0; } else { if (b.y < Z.floor) { v += G * dt; b.y = min(Z.floor, b.y + v * dt); } lean += (Z.wind(b.x) * .0012 - lean) * dt * 4; } em += dt * (26 + 40 * big) * b.alpha; while (em > 1) { em--; const u = b.r(); X.flame(b.x + (u - .5) * P.wd * .55, b.y - P.ht * (.06 + .4 * b.r()), lean * 160, -90 - b.r() * 130, 8 + b.r() * P.D * .05); } spk -= dt; if (spk < 0) { spk = .12 + b.r() * .3; X.glint(b.x + (b.r() - .5) * P.wd * .4, b.y - P.ht * .7, 18 + b.r() * 34, 150); } if (b.r() < dt * 4) X.puff(b.x + lean * P.ht, b.y - P.ht * 1.05, 0, -60, 9, .16); if (b.leave) { b.alpha -= dt * .9; if (b.alpha <= 0) b.gone = true; } };
    b.skin = () => { const T = b.t; for (let i = 0; i < P.n; i++) { const h = clamp((P.b - P.y0[i]) / P.ht, 0, 1), dx = P.x0[i] - b.cx, u = h * h, a = 1 + u * (.16 * sin(T * 7.7 + dx * .05) + .1 * sin(T * 13.1 - dx * .09)) + .5 * big * u; P.x[i] = b.x + dx * (1 - .12 * u * sin(T * 5.1)) + P.D * u * (.08 * sin(h * 7 - T * 9 + dx * .02) + lean * .6); P.y[i] = b.y - (P.b - P.y0[i]) * a; } };
    b.back = (q) => { const f = 1 + .07 * sin(b.t * 11) + .05 * sin(b.t * 17.3) + .4 * big; glow(q, "o", b.x, b.y - P.ht * .4, P.D * .95 * f, .34); X.light(q, b.x, Z.floor + 2, P.wd * 1.3 * f, .55); }; return true;
  };
  /** a clock tells the real time: its hands spin to it and tick on, each tick a small spring; poked, it rings and jumps */
  Y.clock = (b) => {
    let P = b.P; const S = b.S; let c = null; for (let k = 0; k < P.m; k++) { const o = circle(P, P.from[k], P.to[k]); if (o && o.e < .3 && o.round > .7 && (!c || o.r > c.r)) c = o; } if (!c) { const m = middle(S); if (m.i < 0) return "jelly"; c = { x: m.x, y: m.y, r: m.t }; } if (c.r < P.D * .18) return "jelly";
    const hand = new Int8Array(P.n).fill(-1), H = []; for (let k = 0; k < P.m; k++) { let near = 1e9, at = 0, far = 0; for (let i = P.from[k]; i < P.to[k]; i++) { const d = hypot(P.x0[i] - c.x, P.y0[i] - c.y); if (d < near) { near = d; at = i; } far = max(far, d); } if (near > c.r * .26 || far > c.r * 1.02 || far < c.r * .22) continue; const ends = [P.from[k], P.to[k] - 1], both = ends.every((e) => hypot(P.x0[e] - c.x, P.y0[e] - c.y) > c.r * .3); for (const e of both ? ends : [hypot(P.x0[ends[0]] - c.x, P.y0[ends[0]] - c.y) > hypot(P.x0[ends[1]] - c.x, P.y0[ends[1]] - c.y) ? ends[0] : ends[1]]) { if (H.length > 2) break; const a0 = atan2(P.y0[e] - c.y, P.x0[e] - c.x), l = hypot(P.x0[e] - c.x, P.y0[e] - c.y), id = H.length; H.push({ a0, l }); const [i0, i1] = both ? (e === ends[0] ? [P.from[k], at + 1] : [at + 1, P.to[k]]) : [P.from[k], P.to[k]]; for (let i = i0; i < i1; i++) hand[i] = id; } }
    let lent = null; if (H.length < 2) { lent = H.length ? [[.5, "h"]] : [[.5, "h"], [.76, "m"]]; } const order = H.slice().sort((p, q) => q.l - p.l); order.forEach((h, i) => { h.kind = i === 0 && H.length > 1 ? "m" : i === 2 ? "s" : "h"; }); if (H.length === 1) { H[0].kind = "m"; lent = [[.5, "h"]]; }
    put(b); b.cx = b.x = c.x; b.cy = b.y = c.y; const home = [c.x, c.y], g = giving(b, 2.6, .12, .4), sec = spring(6, .2), sp = { m: 0, h: 0, s: 0 }; let ring = 0; b.info = "hands" + H.length; hands(b, () => { ring = 1.5; }); const now = () => { const d = new Date(); return { s: d.getSeconds(), m: d.getMinutes() + d.getSeconds() / 60, h: (d.getHours() % 12) + d.getMinutes() / 60 }; }, goal = (k) => { const n = now(); return (k === "m" ? n.m / 60 : k === "h" ? n.h / 12 : n.s / 60) * TAU - PI / 2; };
    b.loose = Uint8Array.from(hand, (j) => (j >= 0 ? 1 : 0));
    b.step = (dt, t) => { ring = max(0, ring - dt); if (b.held) { hold(b, dt); home[0] = b.x; home[1] = b.y; } else { const j = ring > 0 ? 1 : 0; b.va += (-b.a * 60 - b.va * (j ? 1 : 4) + j * 90 * sin(t * 62)) * dt; b.a = wrap(b.a + b.va * dt); b.vx += ((home[0] - b.x) * 40 - b.vx * 5) * dt; b.vy += ((home[1] - b.y) * 40 - b.vy * 5 + (j && b.r() < dt * 9 ? -26000 : 0) * 1) * dt; b.x += b.vx * dt; b.y += b.vy * dt; } const s0 = b.sec; b.sec = now().s; if (s0 !== undefined && s0 !== b.sec) X.snd(b, "tick", b.sec); sec.to(b.sec, dt); if (abs(sec.x - now().s) > 40) sec.x = now().s; g.step(dt, b.vx, b.vy, .012 * sin(t * TAU)); if (b.leave) { b.alpha -= dt * 1.6; if (b.alpha <= 0) b.gone = true; } };
    const turn = (h) => { const u = ease(clamp((b.t - 1) / 2.2, 0, 1)), to = goal(h.kind), d = wrap(to - h.a0); return d * u + (h.kind === "m" ? TAU * 3 : TAU) * u * (u < 1 ? 1 : 0); };
    b.skin = () => { const T = H.map((h) => { const a = turn(h); return [cos(a), sin(a)]; }); pose(b, (q, i) => { const j = hand[i]; if (j >= 0) { const [k, s] = T[j], x = q[0], y = q[1]; q[0] = k * x - s * y; q[1] = s * x + k * y; } }); };
    b.front = (q) => { const f = clamp((b.t - 1) / 1, 0, 1), line = (a, l, w, col) => { q.strokeStyle = col; q.lineWidth = w; q.lineCap = "round"; q.beginPath(); q.moveTo(b.x - cos(a + b.a) * l * .16, b.y - sin(a + b.a) * l * .16); q.lineTo(b.x + cos(a + b.a) * l, b.y + sin(a + b.a) * l); q.stroke(); }; for (const [l, k] of lent || []) line(goal(k), c.r * l * f, 6, "rgba(150,235,255," + f + ")"); line(sec.x / 60 * TAU - PI / 2, c.r * .78 * f, 2.4, "rgba(255,120,120," + .9 * f + ")"); if (ring > 0) { q.strokeStyle = "rgba(255,224,110," + min(1, ring) + ")"; q.lineWidth = 3; for (const e of [-1, 1]) for (let i = 0; i < 2; i++) { const r = c.r * (1.2 + .16 * i) + 6 * sin(b.t * 40); q.beginPath(); q.arc(b.x, b.y, r, (e > 0 ? 0 : PI) - .45, (e > 0 ? 0 : PI) + .45); q.stroke(); } } }; return true;
  };
  /** a cup: what is in it is hot: steam curls up; moved, it slops and leans */
  Y.steam = (b) => {
    const P = b.P, bx = boxes(P); put(b); b.cy = b.y = P.b; const curl = new Uint8Array(P.n); let body = P.t; for (const o of bx) if (P.m > 1 && o.y1 < P.t + P.ht * .42 && o.w < o.h * 1.4 && o.h > P.ht * .08) for (let i = P.from[o.k]; i < P.to[o.k]; i++) curl[i] = 1; for (const o of bx) if (!curl[P.from[o.k]]) { body = P.b; break; } body = min(...bx.filter((o) => !curl[P.from[o.k]]).map((o) => o.y0), P.b); const mouth = [P.l + P.wd * .28, P.l + P.wd * .62], tilt = spring(2, .08), qq = spring(3.2, .1); let v = 0, on = false, em = 0; hands(b, (x) => { tilt.v += sign(b.x - x || 1) * 1.8; qq.v += 1.2; for (let i = 0; i < 6; i++) X.drop(b.x + (b.r() - .5) * P.wd * .3, b.y - (P.b - body), (b.r() - .5) * 200, -230 - b.r() * 140, Z.floor); }); b.free = (h) => { v = clamp(h.vy, -600, 500); on = false; };
    b.step = (dt, t) => { if (b.held) { const h = b.held, x = b.x; b.x += (h.tx - h.gx - b.x) * min(1, dt * 11); b.y += (h.ty - h.gy - b.y) * min(1, dt * 11); const s = (x - b.x) / dt; tilt.to(clamp(s * .0005, -.4, .4), dt); if (abs(s) > 500 && b.r() < dt * 20) X.drop(b.x, b.y - (P.b - body), s * .2, -160, Z.floor); on = false; v = 0; } else { if (!on) { v += G * dt; b.y += v * dt; if (b.y >= Z.floor) { b.y = Z.floor; if (v > 130) { X.snd(b, "land", v); qq.v += min(3, v * .003); tilt.v += (b.r() - .5) * 2; X.dust(b.x, Z.floor, 5, 160); v *= -.2; } else { on = true; v = 0; } } } tilt.to(.012 * sin(t * 2), dt); } qq.to(0, dt); em -= dt; if (em < 0) { em = .16; const x = lerp(mouth[0], mouth[1], b.r()) - b.cx; X.steam(b.x + x, b.y - (P.b - body) - 4, 8 * sin(t * 2), -34 - b.r() * 26, 6 + b.r() * 6); } if (b.leave) { b.alpha -= dt * 1.6; if (b.alpha <= 0) b.gone = true; } };
    b.skin = () => { const T = b.t, c = cos(tilt.x), s = sin(tilt.x), px = tilt.x > 0 ? P.r - b.cx : P.l - b.cx, k = P.wd * .3; for (let i = 0; i < P.n; i++) { let dx = P.x0[i] - b.cx, dy = P.y0[i] - b.cy; if (curl[i]) { const h = clamp((body - P.y0[i]) / max(20, body - P.t), 0, 1); dx += sin(h * 6 - T * 4.4 + P.at[i] * .02) * (2 + 9 * h) + Z.wind(b.x) * .05 * h; dy -= 5 * sin(T * 2 + h * 3) * h; } dx *= 1 + qq.x * .7; dy *= 1 - qq.x; const ex = dx - sign(px) * k; P.x[i] = b.x + sign(px) * k + c * ex - s * dy; P.y[i] = b.y + s * ex + c * dy; } };
    b.back = (q) => X.light(q, b.x, Z.floor + 2, P.wd * .6, .5 * clamp(1 - (Z.floor - b.y) / 200, 0, 1)); return true;
  };
  /** a windmill, a fan: the wind turns the blades (heavy: they start slowly and run on after it), a finger spins them; what holds them trembles */
  Y.spin = (b) => {
    const P = b.P, S = b.S; let hub = null; const near = (x, y, r) => { let a = 0; for (let i = 0; i < P.n; i++) { const dx = P.x0[i] - x, dy = P.y0[i] - y, d = dx * dx + dy * dy; if (d < r * r && d > r * r * .08) a |= 1 << floor((atan2(dy, dx) / TAU + .5) * 11.99); } let k = 0; for (; a; a &= a - 1) k++; return k; }, r0 = min(P.wd, P.ht) * .36;
    for (let i = 0; i < P.n; i += 2) { const y = P.y0[i]; if (y > P.t + P.ht * .66 || abs(P.x0[i] - P.cx) > P.wd * .3) continue; let c = 0, m = 0; for (let k = 0; k < P.m; k++) for (let j = P.from[k]; j < P.to[k]; j++) if (hypot(P.x0[j] - P.x0[i], P.y0[j] - y) < P.D * .04) { c++; m |= 1 << (k % 30); } let ks = 0; for (; m; m &= m - 1) ks++; const v = near(P.x0[i], y, r0) + ks * 1.6 + min(4, c * .2) - abs(P.x0[i] - P.cx) / P.wd * 8; if (!hub || v > hub.v) hub = { x: P.x0[i], y, v }; }
    if (!hub) return "plant"; let up = 0; for (let i = 0; i < P.n; i++) if (P.y0[i] < hub.y) up = max(up, hypot(P.x0[i] - hub.x, P.y0[i] - hub.y)); up = max(up, P.wd * .3) * 1.12; const blade = new Uint8Array(P.n); let nb = 0; for (let k = 0; k < P.m; k++) { let far = 0, low = -1e9; for (let i = P.from[k]; i < P.to[k]; i++) { far = max(far, hypot(P.x0[i] - hub.x, P.y0[i] - hub.y)); low = max(low, P.y0[i]); } if (far < up && far > up * .2 && low < P.b - P.ht * .08) { nb++; for (let i = P.from[k]; i < P.to[k]; i++) blade[i] = 1; } } if (!nb) return "plant";
    put(b); const foot = P.b; let w = 0, th = 0, sh = spring(2, .08), y = 0, v = 0; const y0 = nb < P.m ? Z.floor - foot : 0; b.info = "blades" + nb; b.tap = (x, y) => { w += (x < b.x + (hub.x - P.cx) ? 1 : -1) * (y < b.y ? 7 : -7); sh.v += .8; }; b.grab = (x, y) => ({ tx: x, ty: y, l: atan2(y - (hub.y + b.y - P.cy), x - (hub.x + b.x - P.cx)) }); b.free = () => {};
    b.loose = blade;
    b.step = (dt, t) => { if (y < y0) { v += G * dt; y += v * dt; if (y >= y0) { y = y0; if (v > 200) { sh.v += (b.r() - .5) * 2.4; X.dust(P.cx, Z.floor, 7, 200); v *= -.2; y -= .1; } else v = 0; } } b.y = P.cy + y; b.x = P.cx; b.loud = min(1, abs(w) / 12); if (b.held) { const h = b.held, a = atan2(h.ty - (hub.y + y), h.tx - hub.x), d = wrap(a - h.l); h.l = a; w = clamp(d / dt, -26, 26) * .3 + w * .7; } else w += (Z.wind(P.cx) * .028 - w * .32) * dt; th += w * dt; sh.to(.004 * w * sin(th * 3), dt); if (b.leave) { b.alpha -= dt * 1.6; if (b.alpha <= 0) b.gone = true; } };
    b.skin = () => { const c = cos(th), s = sin(th), hd = (foot - hub.y) / max(30, P.ht), ox = sh.x * P.ht * hd * hd; for (let i = 0; i < P.n; i++) { if (blade[i]) { const dx = P.x0[i] - hub.x, dy = P.y0[i] - hub.y; P.x[i] = hub.x + ox + c * dx - s * dy; P.y[i] = hub.y + y + s * dx + c * dy; } else { const h = (foot - P.y0[i]) / max(30, P.ht); P.x[i] = P.x0[i] + sh.x * P.ht * h * h; P.y[i] = P.y0[i] + y; } } };
    b.back = (q) => { if (y0) X.light(q, P.cx, Z.floor + 2, P.wd * .5, .5 * clamp(1 - (y0 - y) / 200, 0, 1)); }; return true;
  };
  /** letters: a hop goes along the word like a wave in a stadium, each letter crouches, jumps, turns a little and lands; a line by itself is a worm */
  Y.rope = (b) => {
    const P = b.P; if (P.m === 1) return "crawl"; const bx = boxes(P).sort((p, q) => p.x0 - q.x0), let0 = []; for (const o of bx) { const l = let0[let0.length - 1]; if (l && o.x0 < l.x1 - l.w * .15) { l.k.push(o.k); l.x1 = max(l.x1, o.x1); l.y0 = min(l.y0, o.y0); l.y1 = max(l.y1, o.y1); } else let0.push({ k: [o.k], x0: o.x0, x1: o.x1, y0: o.y0, y1: o.y1, w: max(o.w, 8) }); }
    if (let0.length < 2) return "jelly"; put(b); const of = new Int16Array(P.n); let0.forEach((l, j) => { l.cx = (l.x0 + l.x1) / 2; l.y = 0; l.v = 0; l.a = 0; l.w = 0; l.q = spring(3.6, .12); l.x = 0; l.vx = 0; l.wait = 9; for (const k of l.k) for (let i = P.from[k]; i < P.to[k]; i++) of[i] = j; }); let next = .2, at = 0; const base = min(Z.floor - P.b, 0) || 0; b.info = "letters" + let0.length;
    const jump = (l, f) => { l.v = -(300 + b.r() * 90) * f; l.w = (b.r() - .5) * 5 * f; l.q.v -= 2.4 * f; }; hands(b, (x) => { let0.forEach((l) => { l.wait = abs(l.cx + b.x - b.cx - x) * .0016; l.f = 1.5; }); });
    b.step = (dt, t) => { next -= dt; if (next < 0 && !b.leave) { next = 2.6 + b.r() * 2; let0.forEach((l, i) => { l.wait = i * .13; l.f = 1; }); } if (b.held) { const h = b.held; b.x += (h.tx - h.gx - b.x) * min(1, dt * 9); b.y += (h.ty - h.gy - b.y) * min(1, dt * 9); let0.forEach((l, i) => { l.a += (.3 * sin(t * 9 + i) - l.a) * dt * 6; }); return; } if (b.leave) { b.alpha -= dt * 1.4; if (b.alpha <= 0) b.gone = true; } for (const l of let0) { if (l.wait < 8) { l.wait -= dt; if (l.wait < .12) l.q.to(.16, dt); if (l.wait <= 0) { l.wait = 9; jump(l, l.f || 1); } } if (l.y < 0 || l.v < 0) { l.v += G * dt; l.y += l.v * dt; l.a += l.w * dt; if (l.y >= base) { l.y = base; if (l.v > 150) { X.snd(b, "letter", let0.indexOf(l)); l.q.v += l.v * .007; l.v *= -.34; l.w = -l.a * 7; } else { l.v = 0; l.w = 0; } } } else l.a += -l.a * min(1, dt * 9); l.q.to(l.wait < .12 ? .16 : 0, dt); } };
    b.skin = () => { for (let i = 0; i < P.n; i++) { const l = let0[of[i]], s = clamp(l.q.x, -.24, .3), dx = (P.x0[i] - l.cx) * (1 + s), dy = (P.y0[i] - l.y1) * (1 - s), c = cos(l.a), z = sin(l.a), my = (l.y0 - l.y1) / 2; P.x[i] = l.cx + (b.x - b.cx) + c * dx - z * (dy - my); P.y[i] = l.y1 + my + (b.y - b.cy) + l.y + z * dx + c * (dy - my); } }; return true;
  };

  // ================================================================ a snail
  /** a snail: waves run along its foot and carry it, slowly; its house rocks behind, it leaves a shining track; touched, it goes into its house and
   *  looks out again after a while */
  Y.slow = (b) => {
    const P = b.P, S = b.S; b.eyes = eyesOf(P, S); let sx = 0, n = 0; for (let i = 0; i < P.n; i++) if (P.y0[i] < P.cy) { sx += P.x0[i]; n++; } const shell = n ? sx / n : P.cx, face = b.eyes.length ? sign(b.eyes[0].x - shell || 1) : (shell - P.l > P.r - shell ? -1 : 1); put(b); b.cy = P.b; b.y = P.b; const W1 = P.wd, H = P.ht, tn = turning(b, 1), rock = spring(1.5, .1), sq = spring(3, .16), track = []; let ph = 0, v = 0, hide = 0, hid = 0, fall = 0, on = false; const lam = W1 * .36; b.info = "to " + (face > 0 ? "right" : "left");
    hands(b, () => { hid = 1.7; rock.v += (b.r() - .5) * 2.4; }); b.free = (h) => { fall = clamp(h.vy, -600, 500); on = false; hid = 1.4; };
    b.step = (dt, t) => {
      tn.step(dt); hid = max(0, hid - dt); if (b.held) { const h = b.held, x = b.x; b.x += (h.tx - h.gx - b.x) * min(1, dt * 9); b.y += (h.ty - h.gy - b.y) * min(1, dt * 9); rock.to(clamp((x - b.x) / dt * .0005, -.4, .4), dt); hid = max(hid, .3); on = false; fall = 0; }
      else { if (!on) { fall += G * dt; b.y += fall * dt; if (b.y >= Z.floor) { b.y = Z.floor; if (fall > 130) { X.snd(b, "land", fall); sq.v += min(3, fall * .003); rock.v += (b.r() - .5) * 2; fall *= -.15; } else { on = true; fall = 0; } } } else { const fc = face * sign(b.m), go = hid > 0 || tn.now() ? 0 : (b.leave ? 90 : clamp(W1 * .13, 22, 48)) * (1 + .5 * sin(ph)); v += (go - v) * dt * 4; ph += dt * TAU * max(.25, v / lam * 1.6); b.x += v * fc * dt; if (track.length < 2 || abs(track[track.length - 1][0] - b.x) > 12) track.push([b.x - fc * W1 * .35, b.t]); if (track.length > 70) track.shift(); if (!b.leave && ((b.x > Z.w - W1 * .6 && fc > 0) || (b.x < W1 * .6 && fc < 0)) && !tn.now()) { tn.go(); track.length = 0; } if (b.leave && (b.x < -W1 || b.x > Z.w + W1 || b.t > b.bye + 6)) { b.alpha -= dt; if (b.alpha <= 0) b.gone = true; } } rock.to(.05 * sin(ph * .5), dt); }
      hide += ((hid > 0 ? 1 : 0) - hide) * min(1, dt * (hid > 0 ? 9 : 2)); sq.to(0, dt); b.vx = v;
    };
    b.skin = () => { const bx = shell - b.cx; pose(b, (q, i) => { const h = clamp(-q[1] / H, 0, 1), f = q[0] * face, low = 1 - clamp(h * 3, 0, 1), w = sin(ph - q[0] * face / lam * TAU); q[0] += low * lam * .1 * w; q[1] -= low * H * .035 * (1 + w); const fore = clamp((f - bx * face) / W1 * 2.4 - .25, 0, 1); q[0] -= fore * hide * (q[0] - bx) * .72; q[1] += fore * hide * -q[1] * .35; q[0] += (1 - fore) * rock.x * H * h * h; if (fore) q[1] -= (1 - hide) * H * .02 * sin(b.t * 2.2 + i * .02) * fore; q[0] *= 1 + sq.x * .6; q[1] *= 1 - sq.x; }); };
    b.back = (q) => { q.lineCap = "round"; q.lineWidth = 5; for (let i = 1; i < track.length; i++) { const a = 1 - (b.t - track[i][1]) / 9; if (a <= 0) continue; q.strokeStyle = "rgba(170,240,255," + .3 * a + ")"; q.beginPath(); q.moveTo(track[i - 1][0], Z.floor + 2); q.lineTo(track[i][0], Z.floor + 2); q.stroke(); } X.light(q, b.x, Z.floor + 2, W1 * .5, .4 * clamp(1 - (Z.floor - b.y) / 200, 0, 1)); }; return true;
  };
})(typeof window !== "undefined" ? window : globalThis);
