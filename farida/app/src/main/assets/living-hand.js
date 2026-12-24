// Farida build 90: his finger and the drawings that live (living.js has the laws, what.js says what a drawing is, ink.js is the pen).
//   · what he drew is one thing or a few (a house, and a sun far from it): each lives its own life;
//   · it wakes where it lies, in the last second before his 4 s; a finger that draws on in that second has the lines back as they were;
//   · a finger on it is the thing's alone: a poke, a hold (it hangs from there and swings), a throw. Never her «silent» double tap, never the meeting's press;
//   · her own lines over his drawing hang on it and go wherever it goes; her own little drawing wakes too;
//   · her eyes follow it now and then, softly; after a while it drives / walks / flies away, or goes in smoke.
(function (W) {
  "use strict";
  const X = W.FaridaLiving; if (!X) return;
  const L = X.lib, Z = X.world, { clamp, hypot } = L, { min, max, abs, sin, cos, atan2, floor, ceil, round } = Math;
  const S = X.S; S.touch = 0; S.back = 0; S.turned = 0; S.scenes = 0; S.fps = 0; S.ends = {};
  const D = typeof document === "undefined" ? null : document;

  // ================================================================ one thing, or a few
  const boxOf = (p) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of p) { x0 = min(x0, q[0]); y0 = min(y0, q[1]); x1 = max(x1, q[0]); y1 = max(y1, q[1]); } return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 }; };
  const lenOf = (p) => { let d = 0; for (let i = 1; i < p.length; i++) d += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return d; };
  const apart = (a, b) => hypot(max(0, a.x0 - b.x1, b.x0 - a.x1), max(0, a.y0 - b.y1, b.y0 - a.y1));
  const around = (a, b) => a.x0 <= b.x0 && a.x1 >= b.x1 && a.y0 <= b.y0 && a.y1 >= b.y1;
  /** lines that touch, nearly touch, or lie in one another are one thing; crumbs belong to what is nearest */
  X.groups = (strokes) => {
    const n = strokes.length, few = strokes.map((s) => { const o = [s.pts[0]]; let d = 0; for (let i = 1; i < s.pts.length; i++) { d += hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]); if (d > 9 || i === s.pts.length - 1) { o.push(s.pts[i]); d = 0; } } return o; }), bx = few.map(boxOf), all = boxOf(few.flat()), size = max(all.w, all.h), gap = clamp(size * .07, 20, 40);
    const up = strokes.map((_, i) => i), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { if (root(i) === root(j) || apart(bx[i], bx[j]) > gap) continue; let near = around(bx[i], bx[j]) || around(bx[j], bx[i]); if (!near) for (const p of few[i]) { if (near) break; for (const q of few[j]) if (hypot(p[0] - q[0], p[1] - q[1]) < gap) { near = true; break; } } if (near) up[root(i)] = root(j); }
    const by = {}; strokes.forEach((s, i) => { const r = root(i); (by[r] = by[r] || []).push(i); }); let g = Object.values(by).map((l) => ({ l, b: boxOf(l.map((i) => few[i]).flat()) }));
    // a dot far from everything, a tick of a clock: no thing by itself
    const least = max(38, size * .1); for (;;) { if (g.length < 2) break; const at = g.findIndex((o) => max(o.b.w, o.b.h) < least); if (at < 0) break; const o = g.splice(at, 1)[0]; let best = g[0], d0 = 1e9; for (const q of g) { const d = apart(o.b, q.b); if (d < d0) { d0 = d; best = q; } } best.l.push(...o.l); best.b = boxOf(best.l.map((i) => few[i]).flat()); }
    return g.map((o) => ({ strokes: o.l.sort((a, b) => a - b).map((i) => strokes[i]), box: o.b }));
  };
  /** what it is, for its way of life: the family that gathers the most of the recogniser's belief, and the likeliest name in it */
  const UP = { sun: 1, moon: 1, star: 1, cloud: 1, rain: 1, rainbow: 1, lightning: 1, bird: 1, plane: 1, helicopter: 1, ufo: 1, balloon: 1, kite: 1, butterfly: 1, bee: 1, bat: 1 }, seen = new Map(); let lid = 0;
  const keyOf = (strokes, high) => (high ? "^" : "") + strokes.map((s) => (s.lid = s.lid || ++lid) + ":" + s.pts.length).join(",");
  /** high: it hangs over the rest of what he drew: a ring with rays up there is a sun, sooner than a spider */
  X.know = (strokes, high) => { const k = keyOf(strokes, high); let w = seen.get(k); if (!w) { w = look1(strokes, high); seen.set(k, w); if (seen.size > 40) seen.delete(seen.keys().next().value); } return w; };
  const look1 = (strokes, high) => {
    const no = { id: "thing", fam: "jelly", p: 0, name: 0, ar: "", f: "" }; let r = null; try { r = W.FaridaSees && FaridaSees.of(strokes); } catch (e) { if (X.onErr) X.onErr(e); } if (!r || !r.top || !r.top.length) return no;
    let a = 0, z = 0; for (const [id, p] of r.top) { a += p; z += high && UP[id] ? p * 2.2 : p; } const more = a / (z || 1);
    const F = {}; for (const [id, p0] of r.top) { const p = (high && UP[id] ? p0 * 2.2 : p0) * more; const n = FaridaSees.name(id) || {}, k = n.fam || "jelly", o = F[k] = F[k] || Object.assign({}, no, { fam: k }); o.p += p; if (p > o.name) { o.name = p; o.id = id; o.ar = n.ar || ""; o.f = n.f || ""; } }
    const o = Object.values(F).reduce((a, o) => (o.p > a.p ? o : a), no); o.seen = r.top.map(([id]) => id); return o;   // (seen: all it thought of; her word may choose between them)
  };
  const PIECES = { rain: 1, writing: 1, face: 1 };   // what is one thing though its lines don't touch
  /** the things in it, each with whether it hangs high over the rest */
  const partsOf = (strokes) => { if (strokes.length < 2) return []; const g = X.groups(strokes); if (g.length < 2 || g.length > 6) return []; const y0 = min(...g.map((o) => o.box.y0)), h = max(...g.map((o) => o.box.y1)) - y0; for (const o of g) o.high = (o.box.y0 + o.box.y1) / 2 < y0 + h * .45 && o.box.y1 < y0 + h * .62; return g; };
  X.plan = (strokes) => {
    const all = X.know(strokes), one = [{ strokes, what: all }], g = partsOf(strokes); if (!g.length) return one; if (PIECES[all.id] && all.name > .6) return one;
    let ink = 0, sure = 0, far = true; const parts = g.map((o) => ({ strokes: o.strokes, what: X.know(o.strokes, o.high), box: o.box })); for (const o of parts) { const l = o.strokes.reduce((s, q) => s + lenOf(q.pts), 0); ink += l; sure += l * o.what.p; } sure /= ink || 1;
    parts.forEach((o, i) => parts.forEach((q, j) => { if (j > i && apart(o.box, q.box) < 46) far = false; }));
    return sure > all.p + .08 || (far && all.p < .72) ? parts : one;
  };

  // ================================================================ awake, and back
  let batch = null;
  const alive = () => Z.all.filter((b) => !b.leave && !b.gone && !b.out);
  // a look at a drawing takes her tablet ~50 ms and a birth about as long: one thing at a time while the finger rests, so that her face never stops when it wakes
  let ready = null, thinkT = 0;
  X.think = (strokes, then) => {
    clearTimeout(thinkT); ready = null; if (!strokes || !strokes.length) return; const end = () => { if (then) then(); }; if (!W.FaridaSees) return end(); if (X.screen) X.screen();
    const key = keyOf(strokes), todo = [[strokes, false], ...partsOf(strokes).map((o) => [o.strokes, o.high])], out = []; let plan = null;
    const one = () => { try { if (todo.length) X.know(...todo.shift()); else if (!plan) plan = X.plan(strokes); else if (out.length < plan.length) out.push(X.born(plan[out.length].strokes, plan[out.length].what)); else ready = { key, plan, out }; } catch (e) { if (X.onErr) X.onErr(e); return end(); } if (ready) end(); else thinkT = setTimeout(one, 45); }; one();
  };
  /** they wake: [being…]; none = nothing has changed (the pen keeps the lines) */
  X.rise = (strokes, o) => {
    clearTimeout(thinkT); const r = ready && ready.key === keyOf(strokes) ? ready : null, plan = r ? r.plan : X.plan(strokes), out = []; ready = null; X.hush = true;
    try { for (const [i, q] of plan.entries()) { const b = X.wake(q.strokes, q.what, r && r.out[i]); if (!b) break; b.what = q.what; b.hers = !!(o && o.hers); out.push(b); } } finally { X.hush = false; }
    if (out.length < plan.length) { Z.all = Z.all.filter((c) => !out.includes(c)); return []; } X.paint();   // (one picture for all of them)
    // whoever is there already stays while something new is drawn: a sun, then a tree, then a car on one screen
    for (const b of alive()) if (!out.includes(b)) b.life = min(max(b.life, b.t + 28), 170); let sum = 0; for (const b of alive().reverse()) { sum += b.P.n; if (sum > 2800 && !out.includes(b)) X.bye(b); }
    if (plan.length > 1) S.scenes++; if (!(o && o.hers)) batch = { strokes, out, was: strokes, heard: false }; return out;
  };
  /** he draws on while they are still waking: the lines lie down again exactly as he drew them */
  X.waking = () => !!(batch && batch.out.length && !batch.out.some((b) => b.t > X.WAKE + .3 || b.held || b.gone));
  X.settle = () => { if (!X.waking()) return null; const s = batch.strokes; Z.all = Z.all.filter((b) => !batch.out.includes(b)); batch = null; S.back++; X.paint(); return s; };
  /** what woke last, for her: [{ar, f, p}] */
  X.latest = () => (batch ? batch.out.filter((b) => !b.gone && !b.leave && !b.out) : []);
  X.told = () => X.latest().map((b) => b.what);

  // ================================================================ it goes
  const GOES = { wheels: 1, walk: 1, hop: 1, waddle: 1, person: 1, bugs: 1, crawl: 1, fly: 1, flutter: 1, swim: 1, float: 1, plane: 1, copter: 1, rocket: 1, balloon: 1, cloud: 1, tornado: 1, sun: 1, sky: 1, slow: 1 };
  /** what can go goes by itself (a car drives off, a bird flies away); what stands where he drew it goes up in smoke, as every drawing of his did */
  X.bye = (b, quick) => { if (b.leave || b.gone) return; if (b.held) { b.held = null; } if (quick) { b.out = true; return; } if (GOES[b.way]) { b.leave = true; b.bye = b.t; return; } smoke(b); };
  /** its lines fade where they are by now, grey puffs rise out of them, a last glitter */
  function smoke(b) { const P = b.P, n = min(80, 24 + floor(P.n / 8)); for (let i = 0; i < n; i++) { const j = floor(b.r() * P.n); X.puff(P.x[j] + (b.r() - .5) * 10, P.y[j] + (b.r() - .5) * 10, (b.r() - .5) * 30, -20 - b.r() * 50, 5 + b.r() * 8, .34 + b.r() * .26); if (i % 3 === 0) X.glint(P.x[j], P.y[j], b.r() * 360, .8); } b.out = true; b.fade = .7; S.smokes = (S.smokes || 0) + 1; }
  /** all of them. quick: something else needs the screen (a photo, a game, a sleep, the clock) */
  X.end = (why, quick) => { if (quick) for (const p of Z.bits) p.max = min(p.max, p.t + .3); if (!Z.all.length) return false; S.ends[why || "end"] = (S.ends[why || "end"] || 0) + 1; for (const b of Z.all.slice()) X.bye(b, quick); fingers.clear(); return true; };

  // ================================================================ a finger on it
  const fingers = new Map(); let lifted = 0;
  X.holding = () => fingers.size > 0;
  const hers = (e) => !!(e.target && e.target.id === "face" && W.Face && Face.full && !W.FaridaAsleep);
  function hit(x, y) {
    const q = X.at(x, y, 38); if (q) return q; let best = null;
    for (const b of alive()) { const w = X.where(b); if (max(w.r - w.l, w.b - w.t) > 320 || x < w.l + 6 || x > w.r - 6 || y < w.t + 6 || y > w.b - 6) continue; let d0 = 1e9, at = 0; for (let i = 0; i < b.P.n; i += 2) { const d = hypot(b.P.x[i] - x, b.P.y[i] - y); if (d < d0) { d0 = d; at = i; } } if (!best || d0 < best.d) best = { b, i: at, d: d0 }; }
    return best;
  }
  const glad = (m, ms) => { const now = Date.now(); if (now - (glad.at || 0) < 2200) return; glad.at = now; try { Face.set(m, ms); } catch (e) {} };
  const sparks = (x, y, n) => { for (let i = 0; i < n; i++) X.glint(x, y, i * 41 % 360, 1.3); };
  const told = () => { try { Face.seen(); } catch (x) {} try { W.dispatchEvent(new Event("faridatouch")); } catch (x) {} };   // she sees a finger, whoever has it
  const grab = (f) => { const b = f.b; if (f.h || b.gone || b.out || b.held) return; clearTimeout(f.t); if (b.t <= X.WAKE) { f.t = setTimeout(() => grab(f), 90); return; } const h = b.grab && b.grab(f.x, f.y, f.i); if (!h) return; h.tx = f.x; h.ty = f.y; f.h = b.held = h; X.snd(b, "held", 1); b.eyes.length && (b.shut = 0); };
  /** somebody's finger is on it (or on what is just waking: the hold begins when it has woken) */
  const take = X.take = (id, x, y, q) => {
    q = q || hit(x, y); if (!q) return false; const b = q.b, now = performance.now(), f = { b, i: q.i, x, y, x0: x, y0: y, seen: now, l: [[x, y, now]], h: null };
    fingers.set(id, f); f.t = setTimeout(() => grab(f), max(190, (X.WAKE - b.t) * 1000 + 30)); S.touch++; b.life = min(max(b.life, b.t + 16), 170); told(); return true;
  };
  X.poke = (x, y) => { if (take("poke", x, y)) { const f = fingers.get("poke"); fingers.delete("poke"); drop(f); return true; } return false; };
  /** true = this touch belongs to a living thing (living.js asks before anybody else hears of it) */
  X.finger = (k, e) => {
    if (k === "click") return !!(e.target && e.target.id === "face") && performance.now() - lifted < 420;
    if (W.Ink && Ink.mine && Ink.mine(k, e)) { if (k === "pointerdown") told(); else if (k !== "pointermove") lifted = performance.now(); return true; }
    if (k === "pointerdown") {
      if (!Z.all.length || !hers(e)) return false; if (e.isPrimary && fingers.size) { for (const f of fingers.values()) drop(f, true); fingers.clear(); }
      return take(e.pointerId, e.clientX, e.clientY);   // (still waking, and he may go on with the line: his pen has been asked already, ink.js)
    }
    const f = fingers.get(e.pointerId); if (!f) return false;
    if (k === "pointermove") { f.x = e.clientX; f.y = e.clientY; const now = f.seen = performance.now(); f.l.push([f.x, f.y, now]); while (f.l.length > 2 && now - f.l[0][2] > 90) f.l.shift(); if (!f.h && hypot(f.x - f.x0, f.y - f.y0) > 9) grab(f); if (f.h) { f.h.tx = f.x; f.h.ty = f.y; } return true; }
    fingers.delete(e.pointerId); lifted = performance.now(); drop(f, k === "pointercancel"); return true;
  };
  function drop(f, lost) {
    clearTimeout(f.t); const b = f.b, h = f.h; if (b.gone) return;
    if (!h) { if (!lost && !b.out && b.held === null) { if (b.tap && b.t > X.WAKE) try { X.snd(b, "tap", 1); b.tap(f.x, f.y, f.i); } catch (e) { if (X.onErr) X.onErr(e); } sparks(f.x, f.y, 9); glad("joy", 900); } return; }
    if (b.held !== h) return; const a = f.l[0], z = f.l[f.l.length - 1], dt = max(.012, (z[2] - a[2]) / 1000), still = performance.now() - z[2] > 90; h.vx = still ? 0 : clamp((z[0] - a[0]) / dt, -1600, 1600); h.vy = still ? 0 : clamp((z[1] - a[1]) / dt, -1600, 1600); b.held = null; X.snd(b, "free", hypot(h.vx, h.vy)); try { if (b.free) b.free(h); } catch (e) { if (X.onErr) X.onErr(e); } if (hypot(h.vx, h.vy) > 700) glad("surprised", 800);
  }

  // ================================================================ her lines on his drawing
  /** the lines of an svg that is on the page, where they are on the screen: [{pts, col, fill, w}] */
  X.linesOf = (svg) => {
    const out = []; if (!svg || !svg.querySelectorAll) return out;
    for (const el of svg.querySelectorAll("path,line,circle,ellipse,rect,polyline,polygon")) {
      let len = 0, m = null; try { len = el.getTotalLength(); m = el.getScreenCTM(); } catch (e) { continue; } if (!(len > 0) || !m || !isFinite(len)) continue; const c = W.getComputedStyle(el), k = Math.sqrt(abs(m.a * m.d - m.b * m.c)) || 1, none = (v) => !v || v === "none" || v === "transparent" || /^rgba\(.*, 0\)$/.test(v), st = none(c.stroke) ? "" : c.stroke, fi = none(c.fill) ? "" : c.fill, n = clamp(ceil(len * k / 6), 2, 400), step = len * k / n; if (!st && !fi) continue;
      let l = [], was = null; const put = () => { if (l.length > 1) out.push({ pts: l, col: st || fi, fill: fi, w: clamp((parseFloat(c.strokeWidth) || 1) * k, 2.5, 14), h0: 0, by: "her" }); l = []; };
      for (let i = 0; i <= n; i++) { const p = el.getPointAtLength(len * i / n), x = m.a * p.x + m.c * p.y + m.e, y = m.b * p.x + m.d * p.y + m.f; if (was && hypot(x - was[0], y - was[1]) > step * 2.5 + 2) put(); was = [x, y]; l.push(was); if (out.length > 60) return out; } put();
    }
    return out;
  };
  /** they hang on what they were drawn on: each on the pieces of his lines nearest to it, turned and moved as those are */
  const hang = (b, p) => {   // the 30 pieces of his lines nearest to a line of hers carry it
    const P = b.P, few = p.filter((_, i) => i % max(1, floor(p.length / 10)) === 0), on = [], D = []; for (const hid of [false, true]) { if (on.length) break;
      for (let i = 0; i < P.n; i++) { if (!hid && P.hide[P.sid[i]]) continue; let m = 1e12; for (const q of few) { const dx = P.x0[i] - q[0], dy = P.y0[i] - q[1], d = dx * dx + dy * dy; if (d < m) m = d; } let k = min(on.length, 29); if (on.length > 29 && m >= D[29]) continue; for (; k > 0 && D[k - 1] > m; k--) { D[k] = D[k - 1]; on[k] = on[k - 1]; } D[k] = m; on[k] = i; } }
    const wt = D.map((d) => 1 / (Math.sqrt(d) + 12)); let W0 = 0, mx = 0, my = 0; on.forEach((i, k) => { W0 += wt[k]; mx += wt[k] * P.x0[i]; my += wt[k] * P.y0[i]; }); return { on, wt, W0, mx: mx / W0, my: my / W0, near: D[0] };
  };
  X.add = (lines) => {
    const to = X.latest(); if (!to.length || !lines.length) return 0; let at = 0;
    for (const s of lines) {
      const p = s.pts; let best = null, h = null; for (const b of to) { const q = hang(b, p); if (!h || q.near < h.near) { h = q; best = b; } }
      (best.more = best.more || []).push({ p, on: h.on, wt: h.wt, W0: h.W0, mx: h.mx, my: h.my, x: new Float32Array(p.length), y: new Float32Array(p.length), col: s.col, fill: s.fill, w: s.w, wait: at, long: clamp(lenOf(p) / 420, .22, 1.1), g: 0 }); at += clamp(lenOf(p) / 420, .22, 1.1) * .8;
      best.life = max(best.life, best.t + 20);
    }
    return at;
  };
  X.hung = (b, dt) => {
    for (const o of b.more) {
      if (o.wait > 0) { o.wait -= dt; continue; } o.g = min(1, o.g + dt / o.long); const P = b.P, m = b.m || 1; let cx = 0, cy = 0; o.on.forEach((i, k) => { cx += o.wt[k] * P.x[i]; cy += o.wt[k] * P.y[i]; }); cx /= o.W0; cy /= o.W0; let a = 0, c = 0; o.on.forEach((i, k) => { const rx = (P.x0[i] - o.mx) * m, ry = P.y0[i] - o.my, x = P.x[i] - cx, y = P.y[i] - cy; a += o.wt[k] * (rx * x + ry * y); c += o.wt[k] * (rx * y - ry * x); });
      const an = hypot(a, c) > 1e-6 ? atan2(c, a) : 0, z = cos(an), s = sin(an); for (let i = 0; i < o.p.length; i++) { const dx = (o.p[i][0] - o.mx) * m, dy = o.p[i][1] - o.my; o.x[i] = cx + z * dx - s * dy; o.y[i] = cy + s * dx + z * dy; }
    }
  };
  X.hungPaint = (q, b) => {
    q.lineCap = q.lineJoin = "round"; for (const o of b.more) { if (o.wait > 0) continue; const n = max(2, ceil(o.g * o.p.length)); q.beginPath(); q.moveTo(o.x[0], o.y[0]); for (let i = 1; i < n; i++) q.lineTo(o.x[i], o.y[i]); if (o.fill && o.g >= 1) { o.f = min(1, (o.f || 0) + .06); q.globalAlpha = b.alpha * .85 * o.f; q.fillStyle = o.fill; q.fill(); } q.globalAlpha = b.alpha * .2; q.strokeStyle = o.col; q.lineWidth = o.w * 3; q.stroke(); q.globalAlpha = b.alpha; q.lineWidth = o.w; q.stroke(); }
    q.globalAlpha = 1;
  };

  // ================================================================ she says what it is
  const flat = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\u0621-\u064Aa-zA-Z ]/g, " ").replace(/\s+/g, " ").trim();
  const ALSO = { flower: "ورده زهره ورد وردايه", car: "عربيه سياره تاكسي", truck: "لوري نقل", bus: "اتوبيس باص ميكروباص", train: "قطر قطار", bike: "عجله دراجه موتوسيكل", cat: "قطه بسه قطقوط قطقوطه", dog: "كلب كلبه جرو", horse: "حصان مهر", fish: "سمكه سمك قرش", whale: "حوت دولفين", bird: "عصفور عصفوره طائر طير حمامه كتكوت", boat: "مركب سفينه قارب مركبه", house: "بيت منزل", castle: "قلعه قصر", moon: "قمر هلال", star: "نجمه نجم", cloud: "سحابه غيمه سحاب", ball: "كوره كره", heart: "قلب", person: "ولد بنت راجل ست عيل شخص انسان عروسه بنوته", snake: "تعبان ثعبان دوده", balloon: "بالونه بالون بلونه", kite: "طياره_ورق", plane: "طياره طائره", rocket: "صاروخ", cup: "كوبايه فنجان كباية", cake: "تورته كيكه", candle: "شمعه", fire: "نار", clock: "ساعه", sun: "شمس", palm: "نخله", tree: "شجره", dragon: "تنين ديناصور", butterfly: "فراشه", bee: "نحله", face: "وش وجه", duck: "بطه", rabbit: "ارنب ارنوب", elephant: "فيل", giraffe: "زرافه", camel: "جمل", cow: "بقره", snail: "حلزون قوقعه", spider: "عنكبوت", ice: "" };
  let names = null;
  const table = () => { if (names) return names; names = []; const ids = (W.FaridaSeesW && FaridaSeesW.ids) || []; for (const id of ids) { const n = W.FaridaSees && FaridaSees.name(id); if (!n || !n.ar) continue; names.push([flat(n.ar), id]); for (const a of (ALSO[id] || "").split(" ")) if (a) names.push([flat(a.replace("_", " ")), id]); } names.sort((a, b) => b[0].length - a[0].length); return names; };
  // she talks to a child: «يا قمر», «شكله تعبان», «تسلم إيدك», «الساعة كام», «بقت حية» name nothing that was drawn. Such everyday words count only right after «دي / شكلها / رسمتلي …», and only when
  // the tablet itself had thought of that thing; any other name counts when the tablet had thought of it, or right after such a word. Never after «يا», «مش», «زي»
  const DAILY = { moon: 1, star: 1, sun: 1, heart: 1, person: 1, duck: 1, hand: 1, fire: 1, clock: 1, flower: 1, house: 1, line: 1, face: 1, snake: 1, scribble: 1, writing: 1, thing: 1, square: 1, ball: 1, eye: 1, rocket: 1 };
  const SAYS = /^(?:و|ف)?(?:دي|ده|دا|دول|هي|هو|شكلها|شكله|شكلهم|رسمتلي|رسمتيلي|رسمت|رسمتي|رسملي|راسملي|راسم|راسمه|رسمه|طلعت|طلع|يبقي|تبقي|بقت|بقي)$/, NOT = /^(?:و|ف)?(?:يا|مش|موش|مفيش|مافيش|ولا|زي|غير|بدل|كان|عند|عندك|تسلم)$/;
  /** the first thing that she names in what she says. seen: what the tablet had thought of (none given = anything) */
  X.named = (text, seen) => {
    const t = " " + flat(text) + " "; let at = 1e9, id = "";
    for (const [n, k] of table()) { if (n.length < 2) continue; const re = new RegExp(" (?:و|ف|ب|ل|ك)?(?:ال|لل)?" + n + "(?:تك|ك|ي|تي|ين|ات|ايه)? ", "g"), could = !seen || seen.includes(k);
      for (let m; (m = re.exec(t)) && m.index < at; re.lastIndex = m.index + 1) { const b = t.slice(0, m.index).trim().split(" ").pop(); if (NOT.test(b) || !(SAYS.test(b) ? could || !DAILY[k] : could && !DAILY[k])) continue; at = m.index; id = k; } } return id;
  };
  /** she calls it something else, and the recogniser wasn't sure: it lives as what she called it, from where it is */
  X.heard = (text) => {
    if (!batch || batch.heard || batch.out.length !== 1) return ""; const b = batch.out[0], w = b.what; if (b.gone || b.leave || b.out || b.t > 24) return ""; const id = X.named(text, w.seen || [w.id]); if (!id) return ""; batch.heard = true; const n = FaridaSees.name(id); if (!n || id === w.id || w.p > .82 || (n.fam === w.fam && w.name > .45)) return id;
    X.turn(b, { id, fam: n.fam, p: 1, name: 1, ar: n.ar, f: n.f }); return id;
  };
  X.turn = (b, what) => {
    const w = X.where(b), P = b.P, dx = clamp(w.x, P.wd * .5 + 10, max(P.wd * .5 + 10, Z.w - P.wd * .5 - 10)) - P.cx, dy = clamp(w.y, P.ht * .5 + 10, max(P.ht * .5 + 10, Z.floor - P.ht * .5)) - P.cy, st = b.strokes.filter((s) => s.by !== "her" || b.hers).map((s) => Object.assign({}, s, { pts: s.pts.map((p) => [p[0] + dx, p[1] + dy]) })), c = X.born(st, what); if (!c) return null;
    c.what = what; c.hers = b.hers; c.t = X.WAKE * .4; c.life = max(X.LIFE, b.life - b.t); const i = Z.all.indexOf(b); if (i < 0) return null; Z.all[i] = c; if (batch) batch.out = batch.out.map((q) => (q === b ? c : q)); if (b.more) { c.more = b.more; for (const o of c.more) { o.p = o.p.map((p) => [p[0] + dx, p[1] + dy]); Object.assign(o, hang(c, o.p)); } } for (const f of fingers.values()) if (f.b === b) { f.h = null; f.b = c; } S.turned++; for (let k = 0; k < 26; k++) { const j = floor(c.r() * P.n); X.glint(P.x[j], P.y[j], c.r() * 360, 1.6); } return c;
  };

  // ================================================================ every frame: her eyes, and who else needs the screen
  let look = .8, on = 0, guard = 0, fr = 0, ft = 0;
  const is = (o, k) => { const v = o && o[k]; return !!(typeof v === "function" ? v.call(o) : v); };
  const busy = () => { try {
    if (W.FaridaAsleep) return "asleep"; if (!W.Face || !Face.full) return "screen"; if (Face.sleeping || Face.dozing) return "asleep"; if (is(W.Lamp, "busy") || is(W.Lamp, "dark")) return "lamp"; if (W.FaridaMeet && FaridaMeet.on === true) return "meeting"; if (is(W.Photo, "busy")) return "photo";
    if (W.Draw && (Draw.taken !== undefined ? Draw.taken : Draw.busy)) return "game"; if (is(W.FaridaGames, "busy") || is(W.Rps, "busy")) return "game"; if (is(W.FaridaSongs, "on")) return "song"; if (is(W.Kids, "open")) return "posters"; if (is(W.FaridaMorning, "busy") || is(W.FaridaWhatsNew, "busy")) return "show";
  } catch (e) {} return ""; };
  X.busyWith = busy;
  X.tick = (dt) => {
    fr++; ft += dt; if (ft > 2) { S.fps = round(fr / ft); fr = ft = 0; }
    guard -= dt; if (guard < 0) { guard = .4; const w = busy(); if (w) { X.end(w, true); return; } const now = performance.now(); for (const [id, f] of fingers) if (now - f.seen > 30000) { fingers.delete(id); drop(f, true); } }   // (a toy that leans on the glass, a lift that was lost: no hold for ever)
    { let e = null; try { e = W.Face && Face.eyes && Face.eyes(); } catch (x) {} for (const b of Z.all) { let on = false; if (e) { const w = X.where(b); for (const o of e) if (w.r > o.x - o.a && w.l < o.x + o.a && w.b > o.y - o.b && w.t < o.y + o.b) on = true; } b.dark = clamp((b.dark || 0) + (on ? dt : -dt) * 5, 0, 1); } }
    look -= dt; if (look > 0 || !W.Face || !Face.look) return; const l = alive(); if (!l.length) { look = 1; return; }
    // a look at it, then back to whoever is in front of her: never a chase
    if (on) { on = 0; look = 1.7 + Math.random() * 2; return; } let b = null; for (const f of fingers.values()) b = f.b; b = b || l[l.length - 1]; const w = X.where(b); on = 1; look = fingers.size ? .7 : 1.5; try { Face.look(clamp((w.x / Z.w) * 2 - 1, -.85, .85), clamp((w.y / Z.h) * 2 - 1, -.7, .7), 1300); } catch (e) {}
  };
  /** woken . touches . lines given back . renamed . frames a second . a frame's work in tenths of a ms . slow */
  X.hb = () => [S.n, S.touch, S.back, S.turned, S.fps, round(S.ms * 10), S.slow].join(".");
  try { if (W.FaridaPlug && FaridaPlug.on) FaridaPlug.on("pause", () => X.end("pause", true)); } catch (e) {}
  if (D) D.addEventListener("visibilitychange", () => { if (!D.hidden) return; for (const b of Z.all) b.gone = true; for (const f of fingers.values()) clearTimeout(f.t); Z.all = []; Z.bits = []; fingers.clear(); clearTimeout(thinkT); batch = ready = null; });
})(typeof window !== "undefined" ? window : globalThis);
