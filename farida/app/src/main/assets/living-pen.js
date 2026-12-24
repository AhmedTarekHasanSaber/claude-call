// Farida build 94: her lines come out of HIS pen. living-add.js says what she adds to a drawing and where; here it is drawn, one line after another at a hand's pace, in the very
// strokes that paint his lines (living.js paint: the same width, glow, white core, and the rainbow going on from where his last line ended), and it lives with the drawing:
//   · a line ON it hangs on those lines of his that are nearest to it, and goes wherever they go. Besides, it moves by itself, by the same laws: what hangs or stands on it lags behind
//     and swings back, arms wave, wings beat, eyes blink with his, a flag runs in the wind, the chimney smokes, a coconut falls when somebody shakes the palm;
//   · a thing BESIDE it is a being of its own: her pen draws it, then it wakes like his.
// While she draws, a small light with some glitter is at the tip of her pen, and her eyes follow it. One pen: one line at a time, whatever it belongs to.
(function (W) {
  "use strict";
  const X = W.FaridaLiving; if (!X || !X.lib || !X.pen) return;
  const L = X.lib, Z = X.world, { PI, TAU, G, clamp, hypot, ease, spring } = L, { min, max, abs, sin, cos, atan2, floor, ceil, sqrt } = Math, HUES = X.pen.HUES;
  const PACE = 620, LIFT = .09, REST = .16;   // px a second; the hand between two lines, between two things
  const lenOf = (p) => { let d = 0; for (let i = 1; i < p.length; i++) d += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return d; };
  const took = (l) => clamp(l / PACE, .09, 1.4), bin = (h) => floor((((h % 360) + 360) % 360) / 360 * HUES) % HUES;
  let end = 0, F = 0, tip = null;   // (end: when her pen is free again, in the world's time)
  /** seconds till she has drawn everything she has begun */
  X.penLeft = () => max(0, end - Z.t);
  /** it has just woken and she is about to draw on it: it holds still so long (a finger on it ends that) */
  X.wait = (b, s) => { if (b && b.t <= X.WAKE + .3) b.penTill = Z.t + s; };

  // ================================================================ on his drawing: what carries a line
  /** the 30 pieces of his lines nearest to these places carry it: first of those that only the body moves (not a wheel that turns, not a leg that walks), then of any */
  function hang(b, h) {
    const P = b.P, few = h.few, on = [], D = [];
    for (const how of [0, 1, 2]) { if (on.length > 4) break; on.length = D.length = 0;
      for (let i = 0; i < P.n; i++) { if (how < 2 && P.hide[P.sid[i]]) continue; if (how < 1 && b.loose && b.loose[i]) continue; let m = 1e12; for (const q of few) { const dx = P.x0[i] - q[0], dy = P.y0[i] - q[1], d = dx * dx + dy * dy; if (d < m) m = d; } let k = min(on.length, 29); if (on.length > 29 && m >= D[29]) continue; for (; k > 0 && D[k - 1] > m; k--) { D[k] = D[k - 1]; on[k] = on[k - 1]; } D[k] = m; on[k] = i; } }
    let W0 = 0, mx = 0, my = 0; const wt = D.map((d) => 1 / (sqrt(d) + 12)); on.forEach((i, k) => { W0 += wt[k]; mx += wt[k] * P.x0[i]; my += wt[k] * P.y0[i]; }); h.on = on; h.wt = wt; h.W0 = W0; h.mx = mx / W0; h.my = my / W0;
  }
  /** where they are now, and how far they have turned */
  function carry(P, h, m) {
    const { on, wt, mx, my } = h; let cx = 0, cy = 0, a = 0, c = 0; for (let k = 0; k < on.length; k++) { cx += wt[k] * P.x[on[k]]; cy += wt[k] * P.y[on[k]]; } cx /= h.W0; cy /= h.W0;
    for (let k = 0; k < on.length; k++) { const i = on[k], rx = (P.x0[i] - mx) * m, ry = P.y0[i] - my, x = P.x[i] - cx, y = P.y[i] - cy; a += wt[k] * (rx * x + ry * y); c += wt[k] * (rx * y - ry * x); }
    const l = hypot(a, c); h.cx = cx; h.cy = cy; h.z = l > 1e-6 ? a / l : 1; h.s = l > 1e-6 ? c / l : 0; h.m = m;
  }
  const at = (h, x, y) => { const dx = (x - h.mx) * h.m, dy = y - h.my; return [h.cx + h.z * dx - h.s * dy, h.cy + h.s * dx + h.z * dy]; };
  // one piece on the body: a face, a hat, a door with its knob. The rest: what touches is one thing (a window's bars, an apple and its stalk), what grows from one root goes with the root
  const ONE = /^(face|eyes|mouth|whisk|nose|top|door|neck|in|front)$/;
  function keysOf(q) {
    if (ONE.test(q.g) && q.k !== "hair") return q.lines.map(() => "all"); const bx = [], out = [];
    q.lines.forEach((s, i) => { const v = s.live; if (v && v.y !== undefined && v.x !== undefined) { out.push("root" + v.x.toFixed(0) + "," + v.y.toFixed(0)); return; } let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of s.p) { a = min(a, p[0]); b = min(b, p[1]); c = max(c, p[0]); d = max(d, p[1]); } const o = bx.find((o) => a < o[2] + 5 && c > o[0] - 5 && b < o[3] + 5 && d > o[1] - 5); if (o) { o[0] = min(o[0], a); o[1] = min(o[1], b); o[2] = max(o[2], c); o[3] = max(o[3], d); out.push(o[4]); } else { bx.push([a, b, c, d, "near" + i]); out.push("near" + i); } });
    return out;
  }
  /** groups = a plan's «on» (living-add.js): [{k, g, lines: [{p, live, lamp, drop, out}]}] → {s: seconds till all of it is there, hue: where the rainbow has got to} */
  X.add = (b, groups, o) => {
    o = o || {}; let hue = o.hue || 0, t = max(Z.t + (o.wait || 0), end + .1); if (!b || !b.P || b.gone || b.out || !groups || !groups.length) return { s: 0, hue };
    const M = b.more = b.more || [], H = b.hangs = b.hangs || [], C = b.byHue = b.byHue || Array.from({ length: HUES }, () => []); let drops = false;
    for (const q of groups) {
      const key = keysOf(q), hs = {}, roots = new Set();
      q.lines.forEach((s, i) => {
        const p = s.p, n = p.length; if (n < 2) return; let h = hs[key[i]]; if (!h) { h = hs[key[i]] = { few: [], on: null }; H.push(h); }
        const v = s.live; if (/^root/.test(key[i])) { if (!h.few.length) h.few.push([v.x, v.y]); } else { const st = max(1, floor(n / 7)); for (let j = 0; j < n; j += st) h.few.push(p[j]); }
        const e = { p, h, live: v || null, lamp: s.lamp || 0, drop: !!s.drop, out: s.out || null, at: t, long: 0, n: 0, t: 0, x: new Float32Array(n), y: new Float32Array(n), mx: 0, my: 0 }; let d = 0, a = 0, was = -1;
        for (let j = 0; j < n; j++) { e.mx += p[j][0] / n; e.my += p[j][1] / n; e.x[j] = p[j][0]; e.y[j] = p[j][1]; if (!j) continue; d += hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]); const c = bin(hue + d * .55); if (c !== was) { if (was >= 0) C[was].push({ o: e, a, z: j - 1 }); a = j - 1; was = c; } } C[was].push({ o: e, a, z: n - 1 });
        e.h0 = hue; e.d = d; hue = (hue + d * .55) % 360; e.long = took(d); t += e.long + LIFT; M.push(e); drops = drops || e.drop;
        if (v && v.k === "eye" && !v.soft) b.lids = true; if (v && HZ[v.k]) { roots.add(v); const w = v.st = v.st || { n: 0, x: 0, y: 0, len: 1 }; w.n += n; for (const u of p) { w.x += u[0] - v.x; w.y += u[1] - v.y; w.len = max(w.len, hypot(u[0] - v.x, u[1] - v.y)); } }
      });
      for (const v of roots) { const w = v.st, x = w.x / w.n, y = w.y / w.n, l = hypot(x, y) || 1, z = HZ[v.k]; Object.assign(w, { ux: x / l, uy: y / l, q: spring(z[0], z[1]), ph: b.r() * TAU, th: 0, t: 0 }); }
      t += REST;
    }
    if (drops && !b.drops) { b.drops = true; const shake = b.shake, free = b.free; b.shook = 0; if (shake) b.shake = (v) => { b.shook = 1.1; shake(v); }; if (free) b.free = (h) => { b.shook = .9; free(h); }; const l = M.filter((e) => e.drop); l[floor(b.r() * l.length)].self = 8 + b.r() * 8; }   // (and one falls by itself, some time)
    if (b.t <= X.WAKE + .3) b.penTill = t; end = t; b.life = min(max(b.life, b.t + (t - Z.t) + 20), 170); return { s: t - Z.t, hue };
  };

  // ================================================================ how it moves by itself (at rest = where she drew it)
  const HZ = { sway: [1.5, .16], swing: [.6, .05], wave: [5, .6], flap: [6, .5], rope: [.8, .2] };
  /** how far what hangs from (or stands on) a place has turned about it: its own wish, the wind, and what its root's hurry leaves behind */
  function turnOf(v, h, dt) {
    const w = v.st; if (w.f === F) return w.th; w.f = F; const [x, y] = at(h, v.x, v.y); let ax = 0, ay = 0;
    if (w.x1 !== undefined && dt > 0) { const u = clamp((x - w.x1) / dt, -2500, 2500), s = clamp((y - w.y1) / dt, -2500, 2500), k = min(1, dt * 14), vx = w.vx || 0, vy = w.vy || 0; w.vx = vx + (u - vx) * k; w.vy = vy + (s - vy) * k; ax = (w.vx - vx) / dt; ay = (w.vy - vy) / dt; } w.x1 = x; w.y1 = y; w.t += dt;
    const t = w.t, f = v.f || 2.1, g = ease(t / .8); let goal = v.a * sin(f * t + w.ph) * g; if (v.k === "wave") { const u = (t + .4) % 4.6; goal = v.a * sin(f * t) * (u < 2 ? sqrt(sin(PI * u / 2)) : 0) * g; }
    if (v.k === "sway" || v.k === "rope") goal += clamp(Z.wind(x) / 1500, -.25, .25) * -w.uy * h.m * g;
    return (w.th = clamp(w.q.to(goal, min(dt, .033), clamp((w.uy * h.m * ax - w.ux * ay) / max(w.len, 24), -150, 150)), -1.25, 1.25));
  }
  /** a fruit of hers: carried, then loose: it falls, bounces and rolls like his (living-ways.js) */
  function fruit(b, o, h, dt) {
    const c = at(h, o.mx, o.my); let q = o.fr; if (!q) { let r = 0; for (const p of o.p) r = max(r, hypot(p[0] - o.mx, p[1] - o.my)); q = o.fr = { x: c[0], y: c[1], vx: 0, vy: 0, a: 0, w: 0, r, free: false }; }
    if (!q.free) { if (dt > 0) { q.vx = clamp((c[0] - q.x) / dt, -900, 900); q.vy = clamp((c[1] - q.y) / dt, -900, 900); } q.x = c[0]; q.y = c[1]; if (o.t > .3 && ((b.shook > 0 && b.r() < dt * 2.4) || (o.self && o.t > o.self))) { q.free = true; q.a = atan2(h.s, h.z); } return q.free; }
    const fl = max(b.P.b, b.S ? b.S.y1 : 0) - q.r; q.vy += G * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.y > fl) { q.y = fl; if (q.vy > 60) { q.vy *= -.52; if (abs(q.vy) > 90) { X.dust(q.x, fl + q.r, 3, 80); X.snd(b, "fruit", abs(q.vy)); } } else q.vy = 0; q.vx *= 1 - 1.1 * dt; q.w = q.vx / q.r; } q.a += q.w * dt; return true;
  }
  /** what comes out of it */
  function breathe(b, o, h, dt) {
    const [k, x, y, every] = o.out; o.nx = (o.nx === undefined ? every * b.r() : o.nx) - dt; if (o.nx > 0) return; o.nx = every * (.7 + .6 * b.r()); const [a, c] = at(h, x, y), r = () => b.r() - .5;
    if (k === "smoke") X.puff(a, c, r() * 16, -30, 5 + b.r() * 4, .3); else if (k === "steam") X.steam(a, c, r() * 12, -22, 6); else if (k === "flame") X.flame(a, c, r() * 46, 210, 10); else if (k === "glow") X.flame(a, c, r() * 14, -14, 5); else if (k === "bubble") X.bubble(a, c, 3 + b.r() * 5); else if (k === "drop") X.drop(a + r() * 14, c, 0, 70, Z.floor);
  }
  function light(b, o, dt) {
    if (o.lamp === 2 || b.way !== "house") { o.lit = min(1, (o.lit || 0) + dt * 2); return; }   // (a headlight; a car's glass)
    if (o.nl === undefined) { o.nl = .5 + b.r() * 1.6; o.on = false; } o.nl -= dt; if (o.nl < 0) { o.on = !o.on; o.nl = o.on ? 5 + b.r() * 7 : 1.2 + b.r() * 3; X.snd(b, "window", 1); } o.lit = (o.lit || 0) + ((o.on ? 1 : 0) - (o.lit || 0)) * min(1, dt * 7);
  }
  /** every frame, once his own lines are in their places */
  X.hung = (b, dt) => {
    F++; const P = b.P, m = b.m || 1, lid = b.shut <= 1 ? b.shut : 2 - b.shut; if (b.shook > 0) b.shook -= dt; for (const h of b.hangs) if (h.on) carry(P, h, m);
    for (const o of b.more) {
      if (o.n < o.p.length && (Z.t < o.at || b.out)) { if (!o.n) continue; } const h = o.h, p = o.p, n = p.length, x = o.x, y = o.y, v = o.live; if (!h.on) { hang(b, h); carry(P, h, m); }
      if (o.n < n) { if (!o.n) X.snd(b, "pen", o.long); if (!b.out) o.n = clamp(ceil((Z.t - o.at) / o.long * n), 2, n); } else o.t += dt;
      const whole = o.t > 0, { cx, cy, z, s, mx, my } = h;
      if (whole && o.drop && fruit(b, o, h, dt)) { const q = o.fr, c = cos(q.a), e = sin(q.a); for (let i = 0; i < n; i++) { const dx = (p[i][0] - o.mx) * h.m, dy = p[i][1] - o.my; x[i] = q.x + c * dx - e * dy; y[i] = q.y + e * dx + c * dy; } continue; }
      // k: 0 = still, 1 = turns about its root, 2 = eyelids, 3 = twinkles, 4 = a flag, 5 = a flame, 6 = a rope
      let k = 0, c = 1, e = 0, u = 1; const g = whole ? ease(o.t / .8) : 0;
      if (v) { if (v.st) { const a = whole ? turnOf(v, h, dt) : v.st.th; if (v.k === "rope") k = 6; else if (a) { k = 1; c = cos(a); e = sin(a); } } else if (v.k === "eye") { if (v.soft) { k = 3; u = 1 - g * .2 * (.5 + .5 * sin(o.t * 3.4 + o.mx)); } else if (lid > .01) { k = 2; u = 1 - .92 * lid; } } else if (whole) k = v.k === "flag" ? 4 : v.k === "flick" ? 5 : 0; }
      for (let i = 0; i < n; i++) {
        let a = p[i][0], d = p[i][1];
        if (k === 1) { const q = a - v.x, r = d - v.y; a = v.x + c * q - e * r; d = v.y + e * q + c * r; }
        else if (k === 2) d = v.y + (d - v.y) * u;
        else if (k === 3) { a = o.mx + (a - o.mx) * u; d = o.my + (d - o.my) * u; }
        else if (k === 4) { const q = clamp((a - v.x) / v.w, 0, 1); d += g * v.w * .11 * q * sin(o.t * 7.5 - q * 5); a -= g * v.w * .05 * q * (1 + sin(o.t * 7.5 - q * 5 + 1)); }
        else if (k === 5) { const q = d - v.y; d = v.y + q * (1 + g * (.13 * sin(o.t * 11.3 + o.mx) + .08 * sin(o.t * 17.9))); a += g * q * .16 * sin(o.t * 5.2 + v.x); }
        else if (k === 6) { const q = max(0, d - v.y); a += g * q * .11 * sin(o.t * 2.6 - q / 62) - q * v.st.th; }
        const dx = (a - mx) * h.m, dy = d - my; x[i] = cx + z * dx - s * dy; y[i] = cy + s * dx + z * dy;
      }
      if (o.n < n) { if (!b.out) tipAt(x[o.n - 1], y[o.n - 1], o.h0 + o.d * .55 * o.n / n, dt); } else { if (o.out) breathe(b, o, h, dt); if (o.lamp) light(b, o, dt); }
    }
  };

  /** a finger on a line of hers: nearer than d0? Then it is on his line that carries it */
  X.hungAt = (b, x, y, d0) => { let i = -1; for (const o of b.more) { if (!o.h.on || !o.h.on.length || (o.fr && o.fr.free)) continue; for (let k = 0; k < o.n; k += 2) { const d = hypot(o.x[k] - x, o.y[k] - y); if (d < d0) { d0 = d; i = o.h.on[0]; } } } return i < 0 ? null : { i, d: d0 }; };

  // ================================================================ painted by his pen (living.js paint calls these between his own lines)
  /** her pieces of one colour of the rainbow; h < 0: all of them */
  X.hungTrace = (q, b, h) => {
    if (h < 0) { for (const o of b.more) if (o.n > 1) { q.moveTo(o.x[0], o.y[0]); for (let i = 1; i < o.n; i++) q.lineTo(o.x[i], o.y[i]); } return; }
    for (const r of b.byHue[h]) { const o = r.o; if (r.a >= o.n - 1) continue; const z = min(r.z, o.n - 1); q.moveTo(o.x[r.a], o.y[r.a]); for (let i = r.a + 1; i <= z; i++) q.lineTo(o.x[i], o.y[i]); }
  };
  /** what is lit, under all the lines */
  X.hungBack = (q, b) => { for (const o of b.more) { if (!(o.lit > .01)) continue; q.globalAlpha = b.alpha * o.lit * (o.lamp === 2 ? .8 : b.way === "house" ? .62 : .26); q.fillStyle = o.lamp === 2 ? "rgb(255,238,170)" : b.way === "house" ? "rgb(255,205,95)" : "rgb(150,220,255)"; q.beginPath(); q.moveTo(o.x[0], o.y[0]); for (let i = 1; i < o.n; i++) q.lineTo(o.x[i], o.y[i]); q.fill(); } q.globalAlpha = b.alpha; };

  // ================================================================ beside it: a thing of hers
  const jobs = [];
  /** list = a plan's «by»: [{id, fam, ar, f, lines: [{p}]}]; each is born just before its first line (a birth takes the tablet a moment), grows line by line, then wakes */
  X.grow = (list, o) => {
    o = o || {}; let hue = o.hue || 0, t = max(Z.t + (o.wait || 0), end + .1);
    for (const q of list || []) {
      const t0 = [], d = [], st = q.lines.filter((s) => s.p.length > 1).map((s) => { const l = lenOf(s.p), r = q.hue === undefined ? { pts: s.p, h0: hue, w: o.w || 7 } : { pts: s.p, h0: q.hue, turn: 0, w: o.w || 7 }; if (q.hue === undefined) hue = (hue + l * .55) % 360; t0.push(t); d.push(took(l)); t += took(l) + LIFT; return r; }); if (!st.length) continue; t += REST;
      jobs.push({ at: t0[0] - .1, go() { const was = X.hush; X.hush = true; let b = null; try { b = X.wake(st, { id: q.id, fam: q.fam, p: 1, name: 1, ar: q.ar, f: q.f }, null, { t0, d, k: -1 }); } finally { X.hush = was; } if (!b) return; b.as = q.k; b.what = { id: q.id, fam: q.fam, p: 1, name: 1, ar: q.ar, f: q.f }; b.hers = true; b.life = X.LIFE; } });
    }
    end = t; if (!Z.all.length) X.jobs(true); return { s: t - Z.t, hue };
  };
  /** (every frame) one birth at a time */
  X.jobs = (now) => { if (jobs.length && (now || Z.t >= jobs[0].at)) try { jobs.shift().go(); } catch (e) { if (X.onErr) X.onErr(e); } };
  X.growing = (b, dt) => {
    const g = b.grow, P = b.P; if (b.out) return true; let k = 0; while (k < P.m && Z.t >= g.t0[k] + g.d[k]) k++; if (k >= P.m) { b.grow = null; P.show = undefined; X.snd(b, "wake", 1); return false; }
    const a = P.from[k], z = P.to[k]; if (Z.t < g.t0[k]) { P.show = a; return true; } if (g.k !== k) { g.k = k; X.snd(b, "pen", g.d[k]); } P.show = clamp(a + ceil((Z.t - g.t0[k]) / g.d[k] * (z - a)), a + min(2, z - a), z); tipAt(P.x0[P.show - 1], P.y0[P.show - 1], P.hue[P.show - 1], dt); return true;
  };
  /** she stops where she is (the screen is somebody else's, or he wants it clean) */
  X.penDown = () => { jobs.length = 0; end = Z.t; tip = null; };

  // ================================================================ the tip of her pen
  const tipAt = (x, y, hue, dt) => { tip = tip || {}; tip.x = x; tip.y = y; tip.h = hue; tip.t = Z.t; tip.n = (tip.n || 0) + dt * 24; if (tip.n > 1) { tip.n = 0; X.glint(x, y, hue, .8); } };
  X.tip = () => (tip && Z.all.length && Z.t - tip.t < .12 ? tip : null);
  X.tipPaint = (q) => {
    const o = X.tip(); if (!o) return; const k = 1 + .16 * sin(Z.t * 29), s = L.blob("w"); if (s) { q.globalCompositeOperation = "lighter"; q.globalAlpha = .6; q.drawImage(s, o.x - 21 * k, o.y - 21 * k, 42 * k, 42 * k); q.globalCompositeOperation = "source-over"; }
    q.globalAlpha = .95; q.strokeStyle = "#fff"; q.lineCap = "round"; q.lineWidth = 2.2; q.beginPath(); for (let i = 0; i < 4; i++) { const a = Z.t * 1.7 + i * PI / 4, r = (i % 2 ? 6 : 12) * k; q.moveTo(o.x - cos(a) * r, o.y - sin(a) * r); q.lineTo(o.x + cos(a) * r, o.y + sin(a) * r); } q.stroke(); q.globalAlpha = 1;
  };

  // ================================================================ where everything is, for whoever looks for room; and a drawing that becomes another thing
  /** boxes of all that lives (and of what hangs on it); what comes down to the floor takes its place there too. The given one first */
  X.boxes = (first) => { const l = Z.all.filter((b) => !b.gone && !b.out && !b.leave), A = W.FaridaAdds; if (first && l.includes(first)) { l.splice(l.indexOf(first), 1); l.unshift(first); } return l.map((b) => { const w = X.where(b), o = { l: w.l, r: w.r, t: w.t, b: w.b, x: w.x, y: w.y }; for (const s of b.more || []) for (let i = 0; i < s.p.length; i += 3) { const x = s.n ? s.x[i] : s.p[i][0], y = s.n ? s.y[i] : s.p[i][1]; o.l = min(o.l, x); o.r = max(o.r, x); o.t = min(o.t, y); o.b = max(o.b, y); } if (!(A && A.stays(b))) o.b = max(o.b, Z.floor); return o; }); };
  /** he called it something else: it is born anew a little beside (living-hand.js X.turn), and all that hangs on it comes along */
  X.moreTo = (b, c, dx, dy) => { const seen = new Set(); c.more = b.more; c.hangs = b.hangs; c.byHue = b.byHue; c.lids = b.lids; c.had = b.had; c.penTill = b.penTill; for (const h of c.hangs) { h.on = null; h.few = h.few.map((p) => [p[0] + dx, p[1] + dy]); } for (const o of c.more) { o.p = o.p.map((p) => [p[0] + dx, p[1] + dy]); o.mx += dx; o.my += dy; o.fr = null; if (o.out) o.out = [o.out[0], o.out[1] + dx, o.out[2] + dy, o.out[3]]; const v = o.live; if (v && !seen.has(v)) { seen.add(v); if (v.x !== undefined) v.x += dx; if (v.y !== undefined) v.y += dy; if (v.st) v.st.x1 = undefined; } } };

  // ================================================================ something she has no doodle of: her voice's own lines (svg), by the same pen: only lines, no colours, no words, no frame round it
  X.linesOf = (svg) => {
    const out = []; if (!svg || !svg.querySelectorAll) return out; const R = svg.getBoundingClientRect(), full = max(R.width, R.height) || 1;
    for (const el of svg.querySelectorAll("path,line,circle,ellipse,rect,polyline,polygon")) {
      if (out.length > 14) break; let len = 0, m = null; try { len = el.getTotalLength(); m = el.getScreenCTM(); } catch (e) { continue; } if (!(len > 0) || !m || !isFinite(len)) continue; const r = el.getBoundingClientRect(); if (r.width > full * .9 && r.height > full * .9 && /^(rect|circle|ellipse)$/.test(el.localName)) continue;
      const k = sqrt(abs(m.a * m.d - m.b * m.c)) || 1, n = clamp(ceil(len * k / 6), 2, 260), step = len * k / n; if (len * k < 9) continue; let l = [], was = null; const put = () => { if (l.length > 1 && lenOf(l) > 9) out.push({ p: l }); l = []; };
      for (let i = 0; i <= n; i++) { const p = el.getPointAtLength(len * i / n), x = m.a * p.x + m.c * p.y + m.e, y = m.b * p.x + m.d * p.y + m.f; if (was && hypot(x - was[0], y - was[1]) > step * 2.5 + 2) put(); was = [x, y]; l.push(was); } put();
    }
    return out.slice(0, 14);
  };
})(typeof window !== "undefined" ? window : globalThis);
