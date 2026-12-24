// Farida build 90: how each thing lives once its lines are awake (living.js has the laws; what.js says what it is).
// A way is a function (being) that finds in HIS lines the parts it needs (a trunk, wheels, legs, a tail) and gives the being its step, its skin and what a
// finger does to it. It answers true, or the name of another way when the drawing hasn't what this one needs (a cat with no legs hops).
(function (W) {
  "use strict";
  const X = W.FaridaLiving; if (!X) return;
  const L = X.lib, Z = X.world, Y = X.WAYS, { PI, TAU, G, clamp, lerp, ease, wrap, hypot, solid, middle, bones, limber, sway, skin, reach, spring, circle, loops, eyesOf } = L;
  const { sin, cos, abs, min, max, sqrt, atan2, sign, floor, exp } = Math;

  // ================================================================ what more than one way needs
  /** a long flat line under everything = the ground he drew: it stays where it is, the rest stands on it */
  function groundLine(P) { for (let k = 0; k < P.m; k++) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = P.from[k]; i < P.to[k]; i++) { x0 = min(x0, P.x0[i]); x1 = max(x1, P.x0[i]); y0 = min(y0, P.y0[i]); y1 = max(y1, P.y0[i]); } if (P.m > 1 && x1 - x0 > P.wd * .6 && y1 - y0 < (x1 - x0) * .12 && y1 > P.b - P.ht * .13 && y0 > P.t + P.ht * .7) return k; } return -1; }
  /** a body that a finger holds: it hangs from the held place and swings like a pendulum (b.x, b.y, b.a), as heavy things do */
  function hang(b, dt) {
    const h = b.held, k = 1 - exp(-24 * dt), nx = h.x + (h.tx - h.x) * k, ny = h.y + (h.ty - h.y) * k, vx = (nx - h.x) / dt, vy = (ny - h.y) / dt, ax = clamp((vx - h.vx) / dt, -9000, 9000), ay = clamp((vy - h.vy) / dt, -9000, 9000);
    h.x = nx; h.y = ny; h.vx = vx; h.vy = vy; const c = cos(b.a), s = sin(b.a), rx = -(c * h.gx - s * h.gy), ry = -(s * h.gx + c * h.gy), I = rx * rx + ry * ry + (b.rho || 60) ** 2;
    b.va = (b.va + dt * ((rx * (G - ay) + ry * ax) / I)) / (1 + 1.6 * dt); b.a += b.va * dt; b.x = nx + rx; b.y = ny + ry; b.vx = vx; b.vy = vy;
  }
  /** where a being is on the screen now (its lines) */
  function where(b) { const P = b.P; let a = 1e9, c = -1e9, t = 1e9, d = -1e9; for (let i = 0; i < P.n; i += 3) { a = min(a, P.x[i]); c = max(c, P.x[i]); t = min(t, P.y[i]); d = max(d, P.y[i]); } return { l: a, r: c, t, b: d, x: (a + c) / 2, y: (t + d) / 2 }; }
  X.where = where; X.hang = hang;

  // ================================================================ what stands in the ground: a palm, a tree, a flower, a cactus, grass
  /** the wind bends the trunk slowly (its own time goes by its height), the leaves answer quicker and later, each at its own time; now and then it
   *  dances by itself; a finger bends it and it springs back; what hangs in it (a coconut, an apple) falls when it is shaken */
  Y.plant = (b) => {
    const P = b.P, S = b.S, D = P.D, gl = groundLine(P), src = [], low = gl >= 0 ? 1e9 : S.y1 - max(S.c * 2.2, P.ht * .03);
    if (gl >= 0) { for (let i = P.from[gl]; i < P.to[gl]; i++) src.push(S.cell(P.x0[i], P.y0[i])); let sx = 0; for (let i = P.from[gl]; i < P.to[gl]; i++) sx += P.x0[i]; src.x = sx / (P.to[gl] - P.from[gl]); src.y = P.b; }
    else { let sx = 0; for (let i = 0; i < S.g.length; i++) if (S.g[i] && S.oy + (i / S.nx | 0) * S.c + S.c > low) { src.push(i); sx += S.ox + (i % S.nx + .5) * S.c; } if (!src.length) return "jelly"; src.x = sx / src.length; src.y = S.y1; }
    const R = bones(P, S, src, S.c * 1.6, max(D / 15, S.c * 2.4)); if (R.n < 4) return "jelly";
    const stiff = { cactus: 2.2, tree: 1.25, grass: .9 }[b.id] || 1, tall = P.ht, all = R.sub[0] || 1, own = clamp(.62 * sqrt(340 / tall), .42, 1.2) * stiff, wood = R.wood = new Uint8Array(R.n); let Kw = 1;
    // the trunk = what carries much of the rest; the leaves = the rest. A tall trunk sways slowly, a short leaf quickly
    const deep = new Int16Array(R.n); for (let i = 1; i < R.n; i++) { if (R.sub[i] > .34 * all) { wood[i] = 1; deep[i] = deep[R.par[i]] + 1; Kw = max(Kw, deep[i]); } }
    for (let i = 1; i < R.n; i++) if (wood[i]) limber(R, i, own, .055, .8, Kw); else limber(R, i, clamp(1.5 * sqrt(100 / (R.long[i] * R.B)), .9, 3) * stiff, .05, 4.5);
    b.R = R; const tip = (() => { let y = 1e9, at = 0; for (let i = 1; i < R.n; i++) if (R.ry[i] < y) { y = R.ry[i]; at = i; } return at; })();
    // what hangs in it: small round lines in its upper part
    const fruit = []; if (b.id === "palm" || b.id === "tree") for (let k = 0; k < P.m && fruit.length < 7; k++) { const c = circle(P, P.from[k], P.to[k]); if (c && c.r < D * .075 && c.r > 4 && c.e < .3 && c.round > .6 && c.y < P.t + P.ht * .72) fruit.push({ k, r: c.r, x0: c.x, y0: c.y, x: c.x, y: c.y, vx: 0, vy: 0, a: 0, w: 0, free: false, i: P.from[k] }); }
    b.loose = new Uint8Array(P.n); for (const o of fruit) for (let i = P.from[o.k]; i < P.to[o.k]; i++) b.loose[i] = 1;   // (what moves by itself carries nothing of hers: build 94)
    b.dance = 1; let next = 6 + b.r() * 5, shake = 0; const island = gl < 0 && P.b < Z.floor - 40;
    const wind = (x, y, i) => Z.wind(x, wood[i] ? 1 : 1.3) + (wood[i] ? 0 : 70 * sin(b.t * 7.3 + i * 2.1 + x * .03) * (.3 + abs(Z.wind(x)) / 200));
    b.step = (dt, t) => {
      next -= dt; if (next < 0) { next = 7 + b.r() * 7; b.dance = 1; }
      b.dance = max(0, b.dance - dt / 4.6); const A = ease(b.dance * 2.2);
      for (let i = 1; i < R.n; i++) { const K = wood[i] ? Kw : R.long[i]; R.fx[i] = R.fy[i] = 0; R.u[i] = wood[i] ? A * .26 / K * sin(TAU * own * t) : A * .5 / K * sin(TAU * own * 2 * t - R.at[i] * .5 + (R.rx[i] < R.rx[0] ? PI : 0)); }
      R.grip = -1; if (b.held) { const h = b.held, i = R.grip = h.i, w = 22, M = R.gm = R.all * .5; R.fx[i] = M * (w * w * clamp(h.tx - R.x[i], -260, 260) - 1.3 * w * R.vx[i]); R.fy[i] = M * (w * w * clamp(h.ty - R.y[i], -260, 260) - 1.3 * w * R.vy[i]); }
      if (shake > 0) shake -= dt; sway(R, dt, { wind });
      for (const o of fruit) {
        if (!o.free) { const a = R.pa[o.i], c = cos(R.a[a]), s = sin(R.a[a]), dx = o.x0 - R.rx[a], dy = o.y0 - R.ry[a], x = R.x[a] + c * dx - s * dy, y = R.y[a] + s * dx + c * dy; o.vx = (x - o.x) / dt; o.vy = (y - o.y) / dt; o.x = x; o.y = y; o.a = R.a[a]; if (shake > 0 && b.r() < dt * 2.4) { o.free = true; o.w = o.vx / 60; } }
        else { const fl = max(P.b, S.y1) - o.r; o.vy += G * dt; o.x += o.vx * dt; o.y += o.vy * dt; if (o.y > fl) { o.y = fl; if (o.vy > 60) { o.vy *= -.52; if (abs(o.vy) > 90) { X.dust(o.x, fl + o.r, 3, 80); X.snd(b, "fruit", abs(o.vy)); } } else o.vy = 0; o.vx *= 1 - 1.1 * dt; o.w = o.vx / o.r; } o.a += o.w * dt; }
      }
      if (b.leave) b.gone = true;
    };
    b.shake = (v) => { shake = 1.1; X.snd(b, "shake", abs(v)); for (let i = 1; i < R.n; i++) R.dp[i] += v / (wood[i] ? Kw : R.long[i] * 2) * (1 + .4 * b.r()); };
    b.skin = () => {
      skin(R, P); const w = abs(Z.wind(P.cx)) / 260;
      for (let i = 0; i < P.n; i++) { const a = R.pa[i]; if (a && !wood[a]) { const q = R.at[a] / R.long[a] * (.7 + 1.5 * w) * min(1, D / 300); P.x[i] += q * sin(b.t * 9 + P.at[i] * .07); P.y[i] += q * 1.2 * sin(b.t * 10.7 + P.at[i] * .055); } }
      for (const o of fruit) if (o.free) { const c = cos(o.a), s = sin(o.a); for (let i = P.from[o.k]; i < P.to[o.k]; i++) { const dx = P.x0[i] - o.x0, dy = P.y0[i] - o.y0; P.x[i] = o.x + c * dx - s * dy; P.y[i] = o.y + s * dx + c * dy; } }
    };
    b.back = (q) => { X.light(q, R.rx[0], P.b + 3, max(70, P.wd * .42), .5); if (island) { q.strokeStyle = "rgba(226,196,130,.5)"; q.lineWidth = 3; q.lineCap = "round"; q.beginPath(); const w = max(46, P.wd * .24); q.moveTo(R.rx[0] - w, P.b + 9); q.quadraticCurveTo(R.rx[0], P.b - 9, R.rx[0] + w, P.b + 9); q.stroke(); } };
    b.tap = (x, y) => { const d = x < R.x[tip] ? 1 : -1; b.shake(d * 1.9); };
    b.grab = (x, y, i) => ({ i: R.pa[i] || 1, tx: x, ty: y }); b.free = (h) => { shake = .9; };
    return true;
  };

  // ================================================================ wheels: an engine, springs, a road
  const ENGINE = { car: { v: 330, a: 430, hz: 1.75, shake: 1, rev: 11 }, truck: { v: 235, a: 230, hz: 1.35, shake: 1.5, rev: 8 }, bus: { v: 215, a: 200, hz: 1.2, shake: 1.2, rev: 8.5 }, train: { v: 270, a: 120, hz: 3, shake: .6, rev: 6, pipe: true, steam: true }, tractor: { v: 120, a: 160, hz: 1.9, shake: 2.2, rev: 6.5, pipe: true }, bike: { v: 250, a: 260, hz: 2.4, shake: .25, rev: 10, clean: true } };
  /** small stones on the road: the same ones for everything that passes */
  const road = (x) => { let y = 0; const k = floor(x / 170); for (let j = k - 1; j <= k + 1; j++) { const h = (Math.imul(j * 7 + 3, 2654435761) >>> 0) / 4294967296, c = (j + .2 + .6 * h) * 170, d = (x - c) / 15; if (abs(d) < 3) y += (2.2 + 4.2 * h) * exp(-d * d); } return y; };
  /** the car: its wheels are the round lines at its bottom (two of light when he drew none). The body rides on a spring over each wheel, so it
   *  drops, sits, leans back when it sets off and forward when it brakes; the engine shakes it; the wheels turn by the road they cover */
  Y.wheels = (b) => {
    const E = ENGINE[b.id] || ENGINE.car; let P = b.P;
    const find = () => {
      let c = loops(P, max(6, P.wd * .04), P.wd * .3);
      for (let k = 0; k < P.m; k++) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = P.from[k]; i < P.to[k]; i++) { x0 = min(x0, P.x0[i]); x1 = max(x1, P.x0[i]); y0 = min(y0, P.y0[i]); y1 = max(y1, P.y0[i]); } const w = x1 - x0, h = y1 - y0, r = (w + h) / 4; if (r > P.wd * .035 && r < P.wd * .26 && w < h * 1.7 && h < w * 1.7 && !c.some((o) => hypot(o.x - (x0 + x1) / 2, o.y - (y0 + y1) / 2) < max(o.r, r))) c.push({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, r, a: P.from[k], b: P.to[k], rough: true }); }
      c.sort((p, q) => q.r - p.r); c = c.filter((o, i) => !c.slice(0, i).some((q) => hypot(q.x - o.x, q.y - o.y) < q.r * .8 + (q.r > o.r * 2 ? 0 : o.r * .2)));   // a hub inside a tyre is that wheel's
      if (!c.length) return c; const low = max(...c.map((o) => o.y + o.r)), at = max(low, P.t + P.ht * .72); return c.filter((o) => o.y + o.r > at - P.ht * .17 && o.y > P.t + P.ht * .42).sort((p, q) => p.x - q.x);
    };
    let w = find(); if (w.length > 8) w = w.slice(0, 8);
    if (w.length < 2) {   // a car with no wheels, or one: she lends him some
      const r = clamp(P.wd * .1, 12, P.ht * .4 + 12), y = P.b, xs = w.length ? [w[0].x < P.cx ? P.l + P.wd * .77 : P.l + P.wd * .23] : [P.l + P.wd * .23, P.l + P.wd * .77];
      const more = xs.map((x, k) => ({ by: "her", w: b.w, h0: 200 + k * 90, pts: Array.from({ length: 30 }, (_, i) => [x + (w.length ? w[0].r : r) * cos(i / 29 * TAU), (w.length ? w[0].y : y) + (w.length ? w[0].r : r) * sin(i / 29 * TAU)]) }));
      b.strokes = b.strokes.concat(more); P = b.P = L.points(b.strokes); b.S = solid(P); w = find(); if (w.length < 2) return "jelly"; b.lent = true;
    }
    w.forEach((o) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = o.a; i < o.b; i++) { x0 = min(x0, P.x0[i]); x1 = max(x1, P.x0[i]); y0 = min(y0, P.y0[i]); y1 = max(y1, P.y0[i]); } const rx = max(4, (x1 - x0) / 2), ry = max(4, (y1 - y0) / 2); o.ex = o.ey = 1; if (o.rough || abs(rx - ry) > .1 * (rx + ry)) { const r = (rx + ry) / 2; o.x = (x0 + x1) / 2; o.y = (y0 + y1) / 2; o.ex = rx / r; o.ey = ry / r; o.r = ry; } o.big = max(rx, ry, o.r); });
    const S = b.S, on = new Int8Array(P.n).fill(-1);
    w.forEach((o, j) => { for (let i = o.a; i < o.b; i++) on[i] = j; });
    for (let k = 0; k < P.m; k++) w.forEach((o, j) => { let inn = true; for (let i = P.from[k]; i < P.to[k]; i++) if (hypot((P.x0[i] - o.x) / o.ex, (P.y0[i] - o.y) / o.ey) > o.big / max(o.ex, o.ey) * 1.08) { inn = false; break; } if (inn) for (let i = P.from[k]; i < P.to[k]; i++) on[i] = j; });
    P.cut = new Uint8Array(P.n); for (let i = 0; i < P.n - 1; i++) if (P.sid[i] === P.sid[i + 1] && on[i] !== on[i + 1]) P.cut[i] = 1; L.runs(P); b.loose = Uint8Array.from(on, (j) => (j >= 0 ? 1 : 0));
    // its front: where it is lower (the bonnet, the cab); a train's is where its chimney is
    let hl = 0, hr = 0, nl = 0, nr = 0; const top = {}; for (let i = 0; i < P.n; i++) if (on[i] < 0) { const u = floor((P.x0[i] - P.l) / P.wd * 10); top[u] = min(top[u] === undefined ? 1e9 : top[u], P.y0[i]); }
    for (let u = 0; u < 4; u++) { if (top[u] !== undefined) { hl += P.b - top[u]; nl++; } if (top[9 - u] !== undefined) { hr += P.b - top[9 - u]; nr++; } } hl /= max(1, nl); hr /= max(1, nr);
    const lean = (hr - hl) / max(20, P.ht); let dir = abs(lean) < .06 ? (P.cx < Z.w * .55 ? 1 : -1) : lean < 0 ? 1 : -1; if (E.pipe) dir = -dir; if (b.id === "bike") dir = P.cx < Z.w / 2 ? 1 : -1;
    // the place it breathes from
    let pipe = null; if (E.pipe) { let y = 1e9; for (let i = 0; i < P.n; i++) if (on[i] < 0 && (P.x0[i] - P.cx) * dir > -P.wd * .1 && P.y0[i] < y) { y = P.y0[i]; pipe = [P.x0[i], y]; } }
    const cx = (w[0].x + w[w.length - 1].x) / 2, bot = max(...w.map((o) => o.y + o.r)), r0 = w[dir > 0 ? 0 : w.length - 1]; if (!pipe) { let x = dir > 0 ? 1e9 : -1e9; for (let i = 0; i < P.n; i++) if (on[i] < 0 && P.y0[i] > P.t + P.ht * .4) x = dir > 0 ? min(x, P.x0[i]) : max(x, P.x0[i]); pipe = [abs(x) > 1e8 ? cx - dir * P.wd * .5 : x, bot - r0.r * .75]; }
    b.look = { face: dir };
    const cy = bot - P.ht * .42, om = TAU * E.hz, rho = max(30, P.wd * .3), wide = max(40, w[w.length - 1].x - w[0].x);
    Object.assign(b, { x: cx, y: 0, a: 0, vx: 0, vy: 0, va: 0, rho }); const q1 = spring(2.5, .1), q2 = spring(5.2, .12), q3 = spring(3.4, .16); let act = "fall", at = 0, vib = 0, acc = 0, puff = 0, goal = 0, laps = 0, honk = 0, kick = 0, rest0 = Z.floor - bot; b.y = 0; const y0 = rest0;   // b.y: how far below where it was drawn; y0 = standing on the floor
    const far = clamp(P.wd * .52 / wide, 1, 4); w.forEach((o) => { o.s = 0; o.vs = 0; o.f = 0; o.dx = o.x - cx; o.lx = o.dx * far; o.dy = o.y - cy; o.on = false; }); const sag = G / (om * om);
    const say = (a) => { act = a; at = 0; X.snd(b, a, abs(b.vx)); };
    b.step = (dt, t) => {
      at += dt; honk = max(0, honk - dt); b.loud = E.clean ? min(1, abs(b.vx) / E.v) : min(1, vib * .8);
      if (b.held) { const h = b.held; b.x -= 0; const c = { x: b.x, y: cy + b.y, a: b.a, va: b.va, held: h, rho, vx: 0, vy: 0 }; hang(c, dt); b.x = c.x; b.y = c.y - cy; b.a = c.a; b.va = c.va; b.vx = clamp(c.vx, -900, 900); b.vy = clamp(c.vy, -900, 900); for (const o of w) { o.s += (-sag * 1.1 - o.s) * min(1, dt * 14); o.on = false; o.f += o.w * dt || 0; o.w = (o.w || 0) * (1 - dt); } act = "fall"; at = 0; vib = max(0, vib - dt); acc = 0; }
      else {
        // the engine: it tries twice, catches, runs, goes
        if (act === "fall") { vib = max(0, vib - dt * 2); goal = b.vx; if (w.every((o) => o.on) && abs(b.vy) < 26 && at > .25) say(laps || b.tried ? "idle" : E.clean ? "go" : "crank"); }
        else if (act === "crank") { const u = at % .62; if (at < 1.24) { vib = u < .34 ? 1.5 : .1; if (u < dt * 1.01) { b.va += dir * -.55; kick = 1; puffs(3); } } else { b.tried = true; vib = 2.3; puffs(9); b.va += dir * -.9; b.vy -= 95; say("idle"); } }
        else if (act === "idle") { vib += (1 - vib) * min(1, dt * 2.2); goal = 0; if (at > (laps ? 1.5 + b.r() * .01 : 1.25)) { say("go"); b.va += dir * -.35; } }
        else if (act === "go") { vib += (.62 - vib) * min(1, dt * 2); goal = E.v * dir; if (b.leave && (b.x < -P.wd || b.x > Z.w + P.wd)) b.gone = true; if (!b.leave && laps && laps % 2 === 0 && !b.stop && (b.x - Z.w * (.5 - dir * .12)) * dir > 0 && (b.x - Z.w * (.5 + dir * .1)) * dir < 0) { b.stop = true; say("brake"); } }
        else if (act === "brake") { goal = 0; vib = .7; if (abs(b.vx) < 6) { b.vx = 0; honk = .7; b.vy -= 120; say("idle"); X.snd(b, "horn", 1); } }
        const grip = w.some((o) => o.on), was = b.vx, A = act === "brake" ? 620 : E.a; if (grip) b.vx += clamp(goal - b.vx, -A * dt, A * dt); acc = (b.vx - was) / dt; b.x += b.vx * dt;
        if (act === "fall" && !b.leave) { const e = min(P.wd * .47, Z.w * .45); if ((b.x < e && b.vx < 0) || (b.x > Z.w - e && b.vx > 0)) { b.x = clamp(b.x, e, Z.w - e); if (abs(b.vx) > 150) { b.va += sign(b.vx) * -1.6; vib = 1.6; X.dust(b.x + sign(b.vx) * e, Z.floor - 30, 4, 80); X.snd(b, "hit", abs(b.vx)); } b.vx *= -.45; goal = b.vx; } }
        if (b.x > Z.w + P.wd * .75 && b.vx > 0) { b.x = -P.wd * .75; laps++; b.stop = false; if (b.leave) b.gone = true; } if (b.x < -P.wd * .75 && b.vx < 0) { b.x = Z.w + P.wd * .75; laps++; b.stop = false; if (b.leave) b.gone = true; }
        // the body on its springs
        let fy = 0, ta = 0; const n = w.length, c = cos(b.a), s = sin(b.a);
        for (const o of w) { const ax = b.x + c * o.lx - s * o.dy, ay = cy + b.y + s * o.lx + c * o.dy, ground = Z.floor - road(ax) - o.r, z = ay - ground, s0 = o.s; if (z > -sag) { if (!o.on && b.vy > 150) X.snd(b, "land", b.vy); o.s = min(z, o.r * .9 + 8); o.on = true; } else { o.s += (-sag - o.s) * min(1, dt * 16); o.on = false; }
          o.vs = (o.s - s0) / dt; if (o.on) { const F = -max(0, G / n + om * om / n * o.s * (o.s > 16 ? 1 + (o.s - 16) * .06 : 1) + 2 * .2 * om / n * clamp(o.vs, -900, 900)); fy += F; ta += F * o.lx; o.w = b.vx / o.r; } else o.w = (o.w || 0) * (1 - .4 * dt); o.f += o.w * dt; }
        b.vy += (G + fy) * dt; b.va += (ta / (rho * rho) - (grip ? acc * P.ht * .5 / (rho * rho) * .55 : 0)) * dt; b.vy = clamp(b.vy, -1500, 1500); b.va = clamp(b.va / (1 + .35 * dt), -9, 9); b.y += b.vy * dt; b.a = clamp(b.a + b.va * dt, -.6, .6); if (b.y > y0 + 34) { b.y = y0 + 34; b.vy = min(0, b.vy); }
        if (grip && !E.clean && vib > .15) { puff -= dt * (act === "go" ? .75 + abs(acc) / 260 : 1) * (E.steam ? abs(b.vx) / 90 + .4 : 1); if (puff < 0) { puff = E.steam ? .5 : .13 + b.r() * .09; puffs(1); } }
      }
      const vv = clamp((b.vy - (b.pvy || 0)) / dt, -5000, 5000); b.pvy = b.vy; q1.to(-acc * .00042 * (b.held ? 0 : 1), dt, kick ? -dir * 1.6 : 0); q2.to(0, dt, vib * E.shake * 2.6 * (b.r() - .5)); q3.to(clamp(vv * .000016, -.09, .09), dt); kick = 0;
    };
    const puffs = (n) => { const c = cos(b.a), s = sin(b.a), dx = pipe[0] - cx, dy = pipe[1] - cy, x = b.x + c * dx - s * dy, y = cy + b.y + s * dx + c * dy; for (let i = 0; i < n; i++) if (E.pipe) (E.steam ? X.steam : X.puff)(x + (b.r() - .5) * 8, y - 4, (b.r() - .5) * 40 + b.vx * .2, -110 - b.r() * 80, 8 + b.r() * 6, .4); else X.puff(x - dir * (4 + b.r() * 8), y + (b.r() - .5) * 8, -dir * (60 + b.r() * 110) + b.vx * .25, -8 - b.r() * 26, 6 + b.r() * 6, .4); };
    b.skin = () => {
      const c = cos(b.a), s = sin(b.a), n = E.shake * vib, j = b.t * TAU * E.rev, jx = n * .75 * sin(j), jy = n * .95 * sin(j * 1.31 + 1), h = max(20, bot - P.t);
      for (let i = 0; i < P.n; i++) {
        const o = on[i] >= 0 ? w[on[i]] : null;
        if (o) { const ax = b.x + c * o.dx - s * o.dy, ay = cy + b.y + s * o.dx + c * o.dy, wx = ax + s * o.s * .4, wy = ay - o.s, k = cos(o.f), z = sin(o.f), dx = (P.x0[i] - o.x) / o.ex, dy = (P.y0[i] - o.y) / o.ey; P.x[i] = wx + (k * dx - z * dy) * o.ex; P.y[i] = wy + (z * dx + k * dy) * o.ey; continue; }
        const u = clamp((bot - P.y0[i]) / h, 0, 1), dx = (P.x0[i] - cx) * (1 - q3.x * u) + (q1.x * u * u + q2.x * u * .5) * h + jx * (.5 + u), dy = (P.y0[i] - cy) * (1 + q3.x) + jy * (.7 + .5 * sin(P.x0[i] * .05 + j)); P.x[i] = b.x + c * dx - s * dy; P.y[i] = cy + b.y + s * dx + c * dy;
      }
    };
    b.back = (q) => { if (b.y > y0 - 160) X.light(q, b.x, Z.floor + 2, P.wd * .62, .55 * clamp(1 - (y0 - b.y) / 160, 0, 1)); };
    b.front = (q) => { if (honk > 0) { const c = cos(b.a), s = sin(b.a), dx = dir * (P.wd * .5 + 8), dy = P.t + P.ht * .55 - cy, x = b.x + c * dx - s * dy, y = cy + b.y + s * dx + c * dy; q.strokeStyle = "rgba(255,224,110," + min(1, honk * 2) + ")"; q.lineWidth = 3; q.lineCap = "round"; for (let i = 0; i < 3; i++) { const r = 12 + i * 11 + (1 - honk) * 14; q.beginPath(); q.arc(x, y, r, dir > 0 ? -.5 : PI - .5, dir > 0 ? .5 : PI + .5); q.stroke(); } } };
    b.tap = () => { if (act !== "fall") { b.vy -= 430; b.va += (b.r() - .5) * 2.4; honk = .7; puffs(3); X.snd(b, "horn", 1); } };
    b.grab = (x, y) => { const c = cos(b.a), s = sin(b.a), dx = x - b.x, dy = y - (cy + b.y); return { x, y, tx: x, ty: y, vx: 0, vy: 0, gx: c * dx + s * dy, gy: -s * dx + c * dy }; };
    b.free = (h) => { b.vx = clamp(h.vx, -700, 700); b.vy = clamp(h.vy, -900, 700); act = "fall"; at = 0; };
    return true;
  };

  // ================================================================ legs (and none)
  /** what each beast is like: k = how slow its step is for its legs, gait (which legs go together), tail [times a second, how far], calm = how long it
   *  stands, hop = it goes in jumps [how high for its size, how far, how long it rests]. An elephant is slow and heavy, a dog trots and wags quickly, a
   *  camel and a giraffe move the two legs of a side together, a frog sits and leaps */
  const BEAST = {
    cat: { k: .56, gait: "walk", tail: [.55, .55], calm: 1.3 }, dog: { k: .44, gait: "trot", tail: [3.2, .5], calm: .7 }, horse: { k: .44, gait: "trot", tail: [.7, .35], reach: 1.15 }, cow: { k: .74, gait: "walk", tail: [.6, .5], calm: 1.6 }, sheep: { k: .48, gait: "trot", tail: [2.4, .3] }, pig: { k: .42, gait: "trot", tail: [3, .3] },
    camel: { k: .76, gait: "pace", tail: [.5, .3], nod: 1.8 }, elephant: { k: .95, gait: "walk", tail: [.6, .4], heavy: 1, nod: 1.5, calm: 1.4 }, lion: { k: .62, gait: "walk", tail: [.6, .5] }, giraffe: { k: .74, gait: "pace", tail: [.6, .4], nod: 1.7 }, bear: { k: .72, gait: "walk", tail: [1, .2], heavy: .6 }, monkey: { k: .44, gait: "walk", tail: [.9, .8], jumpy: 1 },
    mouse: { k: .34, gait: "trot", tail: [1.4, .7], calm: .5 }, hedgehog: { k: .36, gait: "trot", tail: [2, .2] }, crocodile: { k: .82, gait: "walk", tail: [.6, .5], calm: 1.6 }, dragon: { k: .64, gait: "walk", tail: [.7, .6], fire: 1 }, turtle: { k: 1.25, gait: "walk", tail: [.8, .3], reach: .7, calm: 1.5 },
    penguin: { k: .5, gait: "walk", tail: [2, .2], roll: .13, front: 1 }, duck: { k: .46, gait: "walk", tail: [2.6, .35], roll: .1 }, person: { k: .5, gait: "walk", tail: [1, 0], front: 1, arms: 1, jumpy: 1, calm: 1.6 }, hand: { k: .4, gait: "walk", tail: [1, 0], front: 1 },
    rabbit: { k: .4, tail: [2.5, .3], hop: [.42, 150, .16] }, kangaroo: { k: .4, tail: [1.1, .35], hop: [.55, 230, .06] }, frog: { k: .4, tail: [1, .2], hop: [.8, 260, .95] }
  };
  const GAIT = { walk: [0, .5, .25, .75], trot: [0, .5, .5, 0], pace: [0, .5, 0, .5] };
  /** the legs among what stands on the ground: a tail or a trunk that hangs down to it is longer than they are, and at an end */
  function legsIn(S, P) {
    let l = L.feet(S).filter((o) => o.w < P.wd * .56 && o.h > o.w * .24); if (l.length > 2) l = l.filter((o, i) => !((i === 0 || i === l.length - 1) && o.h > max(1.5 * max(...l.filter((q) => q !== o).map((q) => q.h)), P.ht * .22)));
    const low = max(0, ...l.map((o) => o.fy)); return l.filter((o) => o.fy > low - P.ht * .16);
  }
  /** the other limbs of a body: each piece that leaves it (a head, a tail, a trunk, ears), how big it is and which way it goes */
  function limbsOf(R) {
    const out = []; for (let i = 1; i < R.n0; i++) { if (R.par[i] && R.chain[i] === R.chain[R.par[i]]) continue; const c = R.chain[i], l = []; for (let j = i; j < R.n0; j++) if (R.chain[j] === c) l.push(j); const e = l[l.length - 1]; let t = 0; for (const j of l) t = max(t, R.thick[j]); out.push({ l, root: i, tip: e, x: R.rx[e], y: R.ry[e], size: R.sub[i], thick: t, top: R.par[i] === 0, len: l.length * R.B }); }
    return out;
  }

  /** every beast: a body that weighs, legs that step (a foot that stands stays where it is) or jump, a head that nods, a tail that has its own time,
   *  ears and whiskers that flop. With no legs in the drawing (a cat that is only a face) it goes by hopping on its chin */
  function beast(b, K) {
    const P = b.P, gl = groundLine(P), skip = gl >= 0 ? { [gl]: 1 } : null, S = skip ? (b.S = solid(P, skip)) : b.S, D = S.D, legs = legsIn(S, P); if (legs.length === 1) legs.length = 0;
    if (legs.length > 5) return "bugs";
    if (gl >= 0) P.hide[gl] = 1;   // the ground he drew under it: her floor is the ground now
    const T = L.cutOff(S, legs), hx = legs.reduce((s, l) => s + l.x, 0) / (legs.length || 1), hy = legs.reduce((s, l) => s + l.y, 0) / (legs.length || 1);
    let m = middle(T); if (legs.length && hypot(hx - m.x, (hy - m.y) * .7) > D * .2) { const q = middle(T, [hx, hy - m.t * .5, .8]); if (q.i >= 0 && q.t > S.c * 1.5) m = q; } if (m.i < 0) return "jelly";   // the body is what stands on the legs (a child's cat is mostly head)
    const src = [m.i]; src.x = m.x; src.y = m.y; const R = b.R = bones(P, T, src, clamp(m.t * .95, S.c * 2, D * .3), max(D / 16, S.c * 2.4), legs), cx = R.rx[0], cy = R.ry[0]; b.eyes = eyesOf(P, S); b.info = legs.length + "L";
    const limbs = limbsOf(R), n = legs.length, wd = S.x1 - S.x0;
    // the head: the biggest other piece, or where its eyes are; the tail: the thinnest, on the other side
    const big = limbs.filter((l) => l.top && l.size > R.sub[0] * .05 && l.thick > R.thick[0] * .28 && l.y < cy + D * .16).sort((p, q) => q.size - p.size)[0], ex = b.eyes.length ? b.eyes.reduce((s, e) => s + e.x, 0) / b.eyes.length : null;
    const thin = limbs.filter((l) => l !== big && l.thick < R.thick[0] * .6 && abs(l.x - cx) > wd * .2 && l.y < cy + D * .3).sort((p, q) => abs(q.x - cx) + q.len * .3 - abs(p.x - cx) - p.len * .3);
    let face = ex !== null && abs(ex - P.cx) > wd * .1 ? sign(ex - P.cx) : big && abs(big.x - cx) > wd * .12 ? sign(big.x - cx) : thin[0] ? -sign(thin[0].x - cx) : ex !== null && abs(ex - cx) > wd * .05 ? sign(ex - cx) : -1; const front = K.front || (!n && b.eyes.length === 2);
    const tail = front ? null : thin.find((l) => sign(l.x - cx) === -face), head = big && sign(big.x - cx) === face ? big : null;
    for (let i = 1; i < R.n0; i++) { limber(R, i, 4, .3, .2); if (R.thick[i] > R.thick[0] * .6) R.role[i] = 1; }
    for (const l of limbs) for (const i of l.l) { if (l === tail) { limber(R, i, 1.6, .07, .5); R.role[i] = 0; } else if (l === head) limber(R, i, 2.6, .28, .1); else if (l.thick < R.thick[0] * .5) { limber(R, i, clamp(3 * sqrt(60 / max(20, l.len)), 1.7, 5), .09, .5); R.role[i] = 0; } }
    const arms = K.arms ? limbs.filter((l) => l.thick < R.thick[0] * .8 && abs(l.x - cx) > wd * .16 && l.len > D * .1 && l.y > S.y0 + D * .1).sort((p, q) => q.len - p.len).slice(0, 2) : []; for (const a of arms) { a.side = sign(a.x - cx); a.rest = atan2(R.ry[a.tip] - R.ry[R.par[a.root]], R.rx[a.tip] - R.rx[R.par[a.root]]); for (const i of a.l) limber(R, i, 2.2, .22, .3); }
    // the legs: which go together
    const ph = n === 4 && K.gait ? GAIT[K.gait] : legs.map((_, i) => (n === 3 ? i / 3 : i % 2 * .5)), Lm = n ? legs.reduce((s, l) => s + l.h, 0) / n : D * .1, only = new Uint8Array(R.n); for (let i = 0; i < R.n0; i++) only[i] = 1; const fore = (l) => (l.fx - cx) * face > 0;
    legs.forEach((l, i) => { l.dx = l.fx - l.x; l.dy = l.fy - l.y; Object.assign(l.limb, { hx: l.x, hy: l.y, dx: l.dx, dy: l.dy }); const o = face > 0 ? i : n - 1 - i; l.ph = ph[o % ph.length]; l.X = l.fx; l.Y = l.fy; l.rx = l.dx; l.ry = l.dy; l.st = true; l.side = (K.front ? sign(l.fx - cx) || 1 : fore(l) ? 1 : -1) * (K.front ? 1 : face); });
    { const own = new Set(tail ? tail.l : []); for (const o of arms) for (const i of o.l) own.add(i); b.loose = Uint8Array.from({ length: P.n }, (_, i) => (R.pa[i] >= R.n0 || own.has(R.pa[i]) ? 1 : 0)); const hl = head ? head.l.slice(floor(head.l.length * .45)) : [], h = head && hl.reduce((a, j) => (R.thick[j] > R.thick[a] ? j : a), hl[0]); b.look = { face, head: h ? [R.rx[h], R.ry[h], R.thick[h]] : null }; }
    const foot = S.y1 - cy, step = clamp(K.k * TAU * sqrt(max(18, Lm) / G), .26, 1.5), rch = clamp(.46 * Lm * (K.reach || 1), 7, wd * .2), beta = K.gait === "walk" ? .62 : .54, stride = 2 * rch / beta, V = stride / step, hops = K.hop || (n ? null : [.34, 120, .55]);
    Object.assign(b, { x: cx, fx: cx, y: cy, a: 0, vx: 0, vy: 0, va: 0, m: 1, rho: D * .28, face }); const up = spring(3.1, .34), tilt = spring(1.7, .26), sq = spring(n ? 4.2 : 3.4, n ? .2 : .13), stand = Z.floor - foot; let act = "fall", at = 0, long = 0, cyc = 0, air = true, turn = 0, m0 = 1, nod = 0, wag = 1, steps = 0, go = face, wave = 0;
    const say = (a, s) => { if (a !== act) X.snd(b, a, 0); act = a; at = 0; long = s || 1; steps = 0; }, rest = () => (K.calm || 1) * (.8 + b.r() * 1.5);
    const land = () => { air = false; up.x = min(0, b.y - stand); up.v = min(b.vy, 1500); if (!n) sq.v += clamp(b.vy * .0042, 0, 3.4); else sq.v += clamp(b.vy * .0011, 0, 1.1); if (b.vy > 160) X.dust(b.x, Z.floor, 5, 150); X.snd(b, "land", b.vy); b.vy = 0; b.jx = 0; for (const l of legs) { l.st = true; l.from = null; l.Y = Z.floor; } };
    const jump = (v, f) => { if (air) return; air = true; b.vy = -v; b.jx = f || 0; X.snd(b, "jump", v); sq.v -= n ? .5 : 1.6; b.va = 0; };
    b.step = (dt, t) => {
      at += dt; let v = 0; const cs = cos(b.a), sn = sin(b.a);
      if (b.held) {   // held up: it hangs and swings, its legs paddle in the air
        const c = { x: b.x, y: b.y, a: b.a * b.m, va: b.va * b.m, held: b.held, rho: b.rho, vx: 0, vy: 0 }; hang(c, dt); b.fx += (c.x - b.x) * b.m; b.x = c.x; b.y = c.y; b.a = c.a * b.m; b.va = c.va * b.m; b.vx = c.vx; b.vy = c.vy; air = true; say("fall"); turn = 0; b.m = sign(b.m) || 1;
        for (const l of legs) { const q = .45 * sin(t * 11 + l.ph * TAU) + b.a * .6; l.rx += (l.dx * .7 + l.dy * q - l.rx) * min(1, dt * 13); l.ry += (l.dy * (.96 - .1 * abs(q)) - l.ry) * min(1, dt * 13); }
      } else {
        if (air) { b.vy += G * dt; b.y += b.vy * dt; v = b.jx || 0; const lean = hops ? clamp(b.vy * .00016, -.16, .16) * go : 0; b.a += (lean - b.a) * min(1, dt * 7); b.va = 0; if (b.y >= stand) { b.y = stand; land(); if (act === "fall") say("shake", .7); else if (act === "hop") at = 0; } }
        else if (act === "shake") { if (at > long) say(hops ? "hop" : "walk", 3 + b.r() * 4); }
        else if (act === "walk") { v = V * clamp(at / .45, 0, 1) * (b.run > 0 ? 1.9 : 1) * go; if (at > long && !b.leave) say(b.r() < (K.jumpy ? .6 : .3) ? "joy" : "stand", rest()); }
        else if (act === "stand") { if (at > long || b.leave) { if (front && b.r() < .5 && !b.leave) go = -go; say(hops ? "hop" : "walk", 3 + b.r() * 5); } }
        else if (act === "joy") { if (at > .5 * steps + .12) { if (steps < 2 + (K.jumpy ? 1 : 0)) { jump(clamp(330 + Lm * 1.6, 330, 640)); steps++; } else say("walk", 3 + b.r() * 4); } }
        else if (act === "hop") {   // down on its legs, then off
          const w = hops[2] * (b.run > 0 || b.leave ? .5 : 1) + .17; if (at > w - .17) { const u = clamp((at - w + .17) / .17, 0, 1); up.w = 40; b.low = sin(u * PI * .5) * (n ? .42 * Lm : 0); if (!n) sq.x += (.2 * u - sq.x) * min(1, dt * 30); }
          if (at > w) { b.low = 0; steps++; const hi = clamp(D * hops[0] * (.7 + .5 * b.r()) * (b.run > 0 ? 1.25 : 1), 26, 230), vy = sqrt(2 * G * hi); jump(vy, go * min(hops[1] * (.7 + .5 * b.r()) * (b.run > 0 ? 1.5 : 1) * clamp(D / 260, .5, 1.3), 420)); if (!b.leave && steps > 3 + b.r() * 4) { steps = 0; at = 0; say("stand", rest()); } }
        }
        if (b.run > 0) b.run -= dt; b.fx += v * dt; b.x += v * dt * b.m;
        if (air && !b.leave) { const e = min(wd * .46, Z.w * .45), d = v * b.m; if ((b.x < e && d < 0) || (b.x > Z.w - e && d > 0)) { const nx = clamp(b.x, e, Z.w - e); b.fx += (nx - b.x) * b.m; b.x = nx; if (abs(v) > 150) { sq.v += n ? .5 : 1.4; X.dust(nx + sign(d) * e, b.y, 3, 60); } b.jx = -(b.jx || 0) * .55; } }
        // at the edge it turns round: a little jump, and the drawing turns like a leaf of paper (one that looks at us just goes the other way)
        const half = wd * .5, dirw = go * b.m; if (!turn && !b.leave && ((dirw > 0 && b.x > Z.w - half * .9) || (dirw < 0 && b.x < half * .9))) { if (front) go = -go; else { turn = .001; m0 = b.m; if (!air) jump(260); } }
        if (turn) { turn += dt / .46; b.m = m0 * cos(PI * ease(min(1, turn))); if (abs(b.m) < .04) b.m = .04 * (b.m < 0 ? -1 : 1); if (turn >= 1) { b.m = -m0; turn = 0; } }
        if (b.leave && (b.x < -half * 1.2 || b.x > Z.w + half * 1.2 || b.t > b.bye + 14)) b.gone = true;
        // the steps: a foot that stands stays where it is; a foot that swings goes to where the next step is
        const mv = abs(v) > 4 && !air; if (mv) cyc += abs(v) / (stride * (b.run > 0 ? 1.35 : 1)) * dt; let hs = 0, hn = 0, fr = 0, hd = 0;
        for (const l of legs) {
          const hx = b.fx + cs * (l.x - cx) - sn * (l.y - cy), hy = b.y + sn * (l.x - cx) + cs * (l.y - cy), off = l.dx * .72;
          if (air) { const s = clamp(-b.vy / 700, -1, 1), e = s > 0 ? lerp(.66, 1.05, s) : lerp(.66, .98, -s), sw = abs(b.jx || 0) > 20 ? -go * l.dy * .55 * s : -l.dx * .2 * s, k = min(1, dt * 15); l.rx += (off + sw - l.rx) * k; l.ry += (l.dy * e - l.ry) * k; l.X = hx + l.rx; l.Y = min(Z.floor, hy + l.ry); l.st = false; l.from = null; continue; }
          const u = (cyc + l.ph) % 1;
          if (mv) { if (u < beta) { if (!l.st) { l.st = true; l.Y = Z.floor; X.snd(b, "step", l.ph); if (K.heavy) { X.dust(b.x + (l.X - b.fx) * b.m, Z.floor, 1, 50); up.v += 26 * K.heavy; } } if (abs(l.X - hx - off) > rch * 1.7) l.X = hx + off + sign(l.X - hx - off) * rch * 1.7; } else { if (l.st) { l.st = false; l.from = l.X; } const w = (u - beta) / (1 - beta); l.X = lerp(l.from === null || l.from === undefined ? l.X : l.from, hx + off + go * rch, ease(w)); l.Y = Z.floor - sin(PI * w) * Lm * (K.heavy ? .11 : .17); } }
          else if (abs(l.X - hx - off) > 5 || !l.st) { const d = hx + off - l.X; l.X += clamp(d, -260 * dt, 260 * dt); l.st = abs(d) < 6; l.Y = Z.floor - (l.st ? 0 : min(9, abs(d) * .35)); } else l.Y = Z.floor;
          l.rx = l.X - hx; l.ry = l.Y - hy; if (l.st) { const e = min(.9, abs(l.X - hx - off) / max(12, l.h)), h = l.h * (1 - sqrt(1 - e * e)); hs += h; hn++; if (fore(l)) fr += h; else hd += h; }
        }
        if (!air) { up.to((hn ? hs / hn * .8 : 0) + (b.low || 0), dt); if (up.w !== TAU * 3.1 && act !== "hop") up.w = TAU * 3.1; up.x = clamp(up.x, -Lm * .3, n ? Lm * .5 : 0); b.y = stand + up.x; tilt.to(clamp((fr - hd) * face / wd * .9, -.12, .12) + (mv && K.gait === "pace" ? .05 * sin(cyc * TAU) : 0) + (mv && K.roll ? K.roll * sin(cyc * TAU) : 0) + (act === "shake" ? .055 * sin(at * 46) * (1 - at / long) : 0) + (!n && act === "stand" ? .09 * sin(at * 2.3) : 0), dt); b.a = tilt.x; } else { tilt.x = b.a; tilt.v = 0; }
        nod = mv ? sin(cyc * TAU * 2) * .05 * (K.nod || 1) : .03 * sin(t * 1.4) + (act === "stand" ? .16 * sin(at * 1.9) * face : 0);
      }
      sq.to(0, dt); const s = clamp(sq.x, -.2, n ? .2 : .34); R.ky = 1 - s + .011 * sin(t * 2.4); R.kx = 1 + s * .75; wag += ((act === "stand" || act === "joy" || b.held ? 1.5 : 1) - wag) * dt * 2;
      const tw = K.tail; if (tail) for (const i of tail.l) R.u[i] = tw[1] * wag / tail.l.length * sin(TAU * tw[0] * t - R.at[i] * .5) * 1.5; if (head) for (const i of head.l) R.u[i] = nod / head.l.length;
      for (const l of limbs) if (l !== tail && l !== head && !arms.includes(l) && R.role[l.root] === 0) for (const i of l.l) R.u[i] = .16 / l.l.length * sin(t * 2.3 + l.root) * (sin(t * .9 + l.root) > .4 ? 2 : .4);
      if (arms.length) { wave += ((act === "stand" || act === "joy" ? 1 : 0) - wave) * min(1, dt * 5); arms.forEach((o, k) => { const hi = (k === 0 || act === "joy") ? wave : 0, want = o.side > 0 ? -.95 + .38 * sin(t * 9) : PI + .95 - .38 * sin(t * 9), u = wrap(want - o.rest) * hi + (1 - hi) * (abs(v) > 4 ? .42 * sin(cyc * TAU + (o.side > 0 ? 0 : PI)) : .06 * sin(t * 2 + k)); o.l.forEach((i, j) => { R.u[i] = j === 0 ? u * .8 : u * .2 / max(1, o.l.length - 1); R.bend[i] = 1.6; }); }); }
      R.x[0] = b.fx; R.y[0] = n || air ? b.y : b.y + foot * (1 - R.ky); R.a[0] = b.a; sway(R, dt, { wind: (x) => Z.wind(b.x + (x - b.fx) * b.m) * b.m, gy: b.held ? G * .5 : 0, only });
      for (const l of legs) { const h = l.hip, k = cos(R.a[h]), z = sin(R.a[h]), dx = (l.x - R.rx[h]) * R.kx, dy = (l.y - R.ry[h]) * R.ky, hx = R.x[h] + k * dx - z * dy, hy = R.y[h] + z * dx + k * dy; if (air) { l.X = hx + l.rx; l.Y = min(Z.floor, hy + l.ry); } reach(R, l.limb, hx, hy, 0, l.X, l.Y, l.side); }
      if (K.fire && !b.held && act === "stand" && head && b.r() < dt * 26) { X.snd(b, "breath", 1); const e = head.tip, x = b.x + (R.x[e] - b.fx) * b.m, d = face * b.m; X.flame(x + d * 14, R.y[e], d * (240 + b.r() * 160), -20 + b.r() * 40, 9 + b.r() * 7); }
    };
    b.skin = () => { skin(R, P); if (b.m !== 1) for (let i = 0; i < P.n; i++) P.x[i] = b.x + (P.x[i] - b.fx) * b.m; else { const d = b.x - b.fx; if (d) for (let i = 0; i < P.n; i++) P.x[i] += d; } };
    b.back = (q) => X.light(q, b.x, Z.floor + 2, wd * .5, .5 * clamp(1 - (stand - b.y) / 220, 0, 1));
    b.tap = (x) => { if (!air) { b.run = 2.2; if (hops) { say("hop"); at = hops[2]; } jump(clamp(420 + Lm * 1.4, 420, 700)); if (sign(x - b.x) === go * sign(b.m) && !turn) { if (front) go = -go; else { turn = .001; m0 = b.m; } } } };
    b.grab = (x, y) => { const c = cos(b.a * b.m), s = sin(b.a * b.m), dx = x - b.x, dy = y - b.y; return { x, y, tx: x, ty: y, vx: 0, vy: 0, gx: c * dx + s * dy, gy: -s * dx + c * dy }; };
    b.free = (h) => { b.vy = clamp(h.vy, -1000, 700); b.jx = clamp(h.vx, -500, 500) * b.m; air = true; say("fall"); };
    return true;
  }
  Y.walk = (b) => beast(b, BEAST[b.id] || BEAST.dog); Y.hop = (b) => beast(b, BEAST[b.id] || BEAST.rabbit); Y.waddle = (b) => beast(b, BEAST[b.id] || BEAST.duck); Y.person = (b) => beast(b, BEAST[b.id] || BEAST.person);

  // ================================================================ no legs, no wheels, no root: a soft thing that falls, bounces and hops about
  Y.jelly = (b) => {
    const P = b.P, N = L.net(P, { soft: .34, whole: .09, rub: .3, damp: .5 }); b.N = N; b.eyes = eyesOf(P, b.S); let next = 1.1, crouch = 0, dir = P.cx < Z.w / 2 ? 1 : -1, still = 0, was = 0;
    b.step = (dt, t) => {
      const h = b.held; next -= dt; still = N.hit > 0 || N.touch ? still + dt : 0;
      if (!h && crouch > 0) { crouch -= dt; N.sy = 1 - .3 * sin(PI * clamp(1 - crouch / .24, 0, 1)); N.sx = 2 - N.sy; if (crouch <= 0) { N.sx = N.sy = 1; const f = b.leave ? 1.4 : .75 + b.r() * .6; if (N.cx < P.wd * .6 + 40) dir = 1; if (N.cx > Z.w - P.wd * .6 - 40) dir = -1; if (b.leave) dir = N.cx < Z.w / 2 ? -1 : 1; let v = 0; for (let k = 0; k < N.n; k++) v += N.vy[k] / N.n; const up = min((430 + b.r() * 240) * f, sqrt(2 * G * max(50, Z.floor - P.ht - 14))), air = 2 * up / G; L.netKick(N, dir * (110 + b.r() * 170) * f, -up - min(0, v),   // (as high as that and no more: till build 94 what the stretch gave came on top, and a snowman flew out over the screen)
         clamp(-wrap(N.a || 0) / air, -9, 9) + dir * (b.r() - .4) * .7); X.snd(b, "jump", up); next = 1 + b.r() * 1.5; } }
      else if (!h && next < 0 && N.low > Z.floor - 6) { crouch = .24; }
      // a snowman, a mushroom: what stands keeps its balance; lying down it turns over in its next hop
      const lean = wrap(N.a || 0), turn = wrap(lean - was) / dt; was = lean; if (!h && (still <= 0 || abs(lean) < 1.15)) L.netKick(N, 0, 0, (still > 0 ? clamp(-(lean * 95 + turn * 11), -90, 90) : clamp(-(lean * 24 + turn * 5), -40, 40)) * dt);
      L.netStep(N, dt, { floor: Z.floor, left: b.leave ? undefined : 4, right: b.leave ? undefined : Z.w - 4, hold: h ? [[h.i, h.tx, h.ty]] : null });
      let y = -1e9; for (const i of N.edge) y = max(y, N.at(i)[1]); N.low = y; if (N.hit > 330) X.dust(N.cx, Z.floor, 5, 160); if (N.hit > 200) X.snd(b, "land", N.hit); if (b.leave && (N.cx < -P.wd || N.cx > Z.w + P.wd || b.t > b.bye + 9)) b.gone = true;
    };
    b.skin = () => L.netSkin(N, P); b.back = (q) => X.light(q, N.cx || P.cx, Z.floor + 2, P.wd * .5, .5 * clamp(1 - (Z.floor - (N.low || 0)) / 260, 0, 1));
    b.tap = (x) => L.netKick(N, (N.cx - x) * 3 + (b.r() - .5) * 200, -620, (b.r() - .5) * 5); b.grab = (x, y, i) => ({ i, tx: x, ty: y }); b.free = () => { next = .9; }; return true;
  };
})(typeof window !== "undefined" ? window : globalThis);
