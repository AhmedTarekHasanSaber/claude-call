// Farida build 78 (he said Dec 23: «عايز فريده تابلت تتفاعل اكتر … لما حد يقولها هاتي بوسه ترسم شفايف او تعمل مكسوفه و حركات كده كتير جدا
// مش اقل من ٥٠ حركه مختلفه»): her moves. Each one is a little scene around her eyes that a child knows at once: lips that send a
// kiss, a pirate's hat, an ice cream she licks, a rocket. Drawn here (no pictures, no sound), on fx.js's canvas and its one loop.
// This file is the box of tools they are all drawn with; the moves are in moves-*.js; what somebody says for each: moves-say.js.
//   FaridaMoves.add(name, title, { dur, start(o, k), draw(o, t, ms, k), end(o, k) })
//     o = this run (keep its numbers here; o.on(ms, fn) = later, forgotten when the move is stopped), t = 0..1, k = the tools
//   k.f  = her face in this frame, moved with it: { x, y (between the eyes), a, b (half an eye's width / height), L, R: { x, y, a, b }, mx, my (where a mouth goes), hx, hy (on top of her head: a hat sits there), rot, s }
//   k.u  = 1 % of the screen's height: every size is made of it
(function (W) {
  "use strict";
  const Fx = W.Fx, X = Fx && Fx.kit; if (!X) return;
  const ctx = X.ctx, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const C = { cyan: "60,242,230", pink: "255,92,160", rose: "255,150,180", red: "255,90,95", coral: "255,128,110", gold: "255,206,92", cream: "255,240,214", mint: "120,232,160", green: "88,200,120",
    sky: "110,190,255", blue: "84,140,255", violet: "168,128,255", orange: "255,160,82", brown: "176,118,78", dark: "38,44,60", ink: "16,18,28", white: "255,255,255", grey: "150,160,180", skin: "255,214,184" };
  const k = {
    ctx, C, TAU, clamp, R: X.R, bump: X.bump,
    get W() { return X.W; }, get H() { return X.H; }, get u() { return X.H / 100; },
    // ---- time: seg(t, a, b) = how far t is between a and b (0..1)
    lerp: (a, b, t) => a + (b - a) * t, seg: (t, a, b) => clamp((t - a) / (b - a), 0, 1),
    ease: (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3), inOut: (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); },
    back: (t) => { t = clamp(t, 0, 1) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; },   // lands with a small overshoot
    fall: (t) => { t = clamp(t, 0, 1); const n = 7.5625, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + .75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + .9375 : n * (t -= 2.625 / d) * t + .984375; },   // drops and bounces
    /** 0 → 1 → 0 with soft ends: how much of a thing shows */
    fade: (t, i, o) => Math.min(clamp(t / (i || .1), 0, 1), clamp((1 - t) / (o || .12), 0, 1)),
    // ---- colours: "r,g,b" strings
    rgb: (c, a) => (a == null || a >= 1 ? "rgb(" + c + ")" : "rgba(" + c + "," + Math.max(0, a).toFixed(3) + ")"),
    mix: (c, d, t) => { const a = c.split(","), b = d.split(","); return a.map((v, i) => Math.round(+v + (+b[i] - +v) * t)).join(","); },
    light: (c, t) => k.mix(c, C.white, t), shade: (c, t) => k.mix(c, C.ink, t),
    /** her own colour now (cyan; orange while silent) */
    her: () => X.herColor(),
    /** a soft light from the top left, for anything round: k.fill(k.ball(...)) */
    ball: (x, y, r, c) => { const g = ctx.createRadialGradient(x - r * .35, y - r * .4, r * .05, x, y, r * 1.15); g.addColorStop(0, k.rgb(k.light(c, .55))); g.addColorStop(.55, k.rgb(c)); g.addColorStop(1, k.rgb(k.shade(c, .28))); return g; },
    down: (y0, y1, c0, c1) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, k.rgb(c0)); g.addColorStop(1, k.rgb(c1)); return g; },
    // ---- painting: a path first (k.oval, k.box, k.shape, k.poly …), then k.fill(style) / k.line(style, width)
    fill: (s) => { ctx.fillStyle = s; ctx.fill(); }, line: (s, w) => { ctx.strokeStyle = s; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = "round"; ctx.stroke(); },
    oval: (x, y, rx, ry, rot) => { ctx.beginPath(); ctx.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry == null ? rx : ry), rot || 0, 0, TAU); },
    box: (x, y, w, h, r) => { r = Math.min(r || 0, Math.abs(w) / 2, Math.abs(h) / 2); ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); },
    /** straight lines through [[x, y], …] */
    poly: (p, close) => { ctx.beginPath(); p.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); if (close !== false) ctx.closePath(); },
    /** a smooth curve through [[x, y], …], closed unless told */
    shape: (p, open) => { const n = p.length, at = (i) => (open ? p[clamp(i, 0, n - 1)] : p[(i + n) % n]); ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
      for (let i = 0; i < (open ? n - 1 : n); i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); ctx.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); } if (!open) ctx.closePath(); },
    curve: (x0, y0, cx, cy, x1, y1) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, x1, y1); },
    arc: (x, y, r, a0, a1) => { ctx.beginPath(); ctx.arc(x, y, Math.max(.1, r), a0, a1); },
    glow: (x, y, r, c, a) => X.glowDot(x, y, Math.max(.1, r), c, a),
    heart: (x, y, s, style) => { ctx.fillStyle = style; X.heart(x, y, s); }, spark: (x, y, s, style) => { ctx.fillStyle = style; X.spark(x, y, s); },
    star: (x, y, r, style, rot) => { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = (rot || 0) - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.fillStyle = style; ctx.strokeStyle = style; ctx.lineJoin = "round"; ctx.lineWidth = r * .16; ctx.fill(); ctx.stroke(); },
    /** a soft cloud, w wide · a drop (tear, sweat, water), its tip up */
    cloud: (x, y, w, style) => { ctx.beginPath(); for (const [a, b, r] of [[-.3, .06, .17], [-.1, -.08, .22], [.14, -.05, .19], [.32, .07, .15], [0, .1, .2]]) { ctx.moveTo(x + (a + r) * w, y + b * w); ctx.arc(x + a * w, y + b * w, r * w, 0, TAU); } ctx.fillStyle = style; ctx.fill(); },
    drop: (x, y, s, style, rot) => k.at(x, y, rot || 0, 1, () => { ctx.beginPath(); ctx.moveTo(0, -s); ctx.bezierCurveTo(s * .25, -s * .45, s * .62, -s * .1, s * .62, s * .3); ctx.arc(0, s * .3, s * .62, 0, Math.PI); ctx.bezierCurveTo(-s * .62, -s * .1, -s * .25, -s * .45, 0, -s); ctx.closePath(); k.fill(style); }),
    /** draw in a thing's own place: k.at(x, y, rot, scale, () => { … around 0, 0 … }); alpha last */
    at: (x, y, rot, s, fn, alpha) => { ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (s != null && s !== 1) { if (Array.isArray(s)) ctx.scale(s[0] || .001, s[1] || .001); else ctx.scale(s || .001, s || .001); } if (alpha != null) ctx.globalAlpha *= clamp(alpha, 0, 1); try { fn(); } finally { ctx.restore(); } },
    /** lips, w wide, open 0 (a pout) .. 1 (an O), their middle at x, y */
    lips: (x, y, w, open, c) => { c = c || C.pink; const h = w * (.3 + .16 * open), top = -h * .9, g = w * .5; k.at(x, y, 0, 1, () => {
      const cut = w * .03 + open * w * .2;
      ctx.beginPath(); ctx.moveTo(-g, 0); ctx.bezierCurveTo(-g * .72, top * .55, -g * .42, top * 1.12, -g * .16, top); ctx.quadraticCurveTo(0, top * .72, g * .16, top); ctx.bezierCurveTo(g * .42, top * 1.12, g * .72, top * .55, g, 0);
      ctx.bezierCurveTo(g * .6, h * 1.35, -g * .6, h * 1.35, -g, 0); ctx.closePath(); k.fill(k.down(top, h, k.light(c, .22), k.shade(c, .18)));
      ctx.beginPath(); ctx.moveTo(-g * .82, 0); ctx.quadraticCurveTo(-g * .3, -cut, 0, -cut * .55); ctx.quadraticCurveTo(g * .3, -cut, g * .82, 0); ctx.quadraticCurveTo(0, cut * 1.7, -g * .82, 0); ctx.closePath(); k.fill(k.rgb(k.shade(c, .62)));
      k.oval(-g * .3, h * .52, w * .11, h * .1, -.12); k.fill("rgba(255,255,255,.5)"); }); },
    /** a round soft hand in her light: wrist at x, y, fingers up; pose: open · fist · thumb · point · two · pinch · mitten; side -1 = her other hand */
    hand: (x, y, s, rot, pose, o) => { o = o || {}; const c = o.color || k.her(), sd = o.side || 1; k.at(x, y, rot || 0, [s * sd / 100, s / 100], () => {
      const g = ctx.createRadialGradient(-12, -58, 4, 0, -40, 86); g.addColorStop(0, k.rgb(k.light(c, .5))); g.addColorStop(.6, k.rgb(c)); g.addColorStop(1, k.rgb(k.shade(c, .3)));
      const edge = k.rgb(k.shade(c, .5)), F = (a, b, w, h, r) => { ctx.save(); ctx.translate(a, b); ctx.rotate(r || 0); k.box(-w / 2, -h, w, h + w * .5, w / 2); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); }, P = pose || "open";
      if (P === "open") { F(-25, -46, 17, 34, -.2); F(-8.5, -50, 17, 42, -.06); F(9, -50, 17, 40, .07); F(26, -46, 16, 30, .22); F(29, -18, 17, 32, .95); }
      if (P === "point") F(-14, -46, 18, 46, -.04); if (P === "two") { F(-19, -46, 18, 46, -.2); F(6, -46, 18, 46, .16); }
      if (P === "pinch") { F(20, -26, 17, 40, -.35); F(-16, -30, 17, 36, .45); }
      k.box(-35, -56, 70, 58, 25); ctx.fillStyle = g; ctx.fill();
      if (P === "fist" || P === "thumb" || P === "point" || P === "two") { for (let i = P === "point" ? 1 : P === "two" ? 2 : 0; i < 4; i++) { k.box(-34 + i * 17, -58, 17, 30, 8.5); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); } if (P !== "thumb") F(20, -14, 17, 24, -1.25); }
      if (P === "thumb") F(-26, -44, 20, 40, -.12);
      if (P === "mitten") { k.box(-35, -92, 62, 60, 30); ctx.fillStyle = g; ctx.fill(); F(29, -18, 18, 30, .8); }
    }, o.alpha); },
    /** an arm from the edge of the screen to a hand (x0, y0 → x1, y1), w thick */
    arm: (x0, y0, x1, y1, w, c) => { c = c || k.her(); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); k.line(k.rgb(k.shade(c, .3)), w); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); k.line(k.rgb(c), w * .72); },
    /** words in her letters (Arabic), few and big */
    say: (txt, x, y, size, c, a) => { ctx.font = "800 " + Math.round(size) + "px Manrope, 'Noto Sans Arabic', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = k.rgb(c || C.white, a); ctx.fillText(txt, x, y); },
    /** the two cheeks blushing */
    blush: (a) => { for (const e of [k.f.L, k.f.R]) k.glow(e.x + e.side * e.a * .75, e.y + e.b * 1.12, k.f.a * .62, C.pink, .5 * a); },
    /** a smile (or, with a < 0, a sad one) under her eyes, w wide */
    smile: (w, a, c, th) => { const f = k.f; k.curve(f.mx - w / 2, f.my, f.mx, f.my + w * .5 * (a == null ? 1 : a), f.mx + w / 2, f.my); k.line(k.rgb(c || k.her()), th || k.u * 1.1); },
    // ---- her own face
    mood: (name, ms) => { const F = W.Face; F && F.set(name, ms); }, pose: (p, ms, col) => { const F = W.Face; F && F.pose(p, ms, col); }, look: (x, y, ms) => { const F = W.Face; F && F.look(x, y, ms); },
    blink: () => { const F = W.Face; F && F.blink(); }, bounce: () => { const F = W.Face; F && F.bounce(); }, shake: () => { const F = W.Face; F && F.shake(); },
    /** her whole face moved in this frame: { x, y (in screen heights), rot (radians), s or sx / sy, a (0 = not there), oy (0 = turns about the middle, 1 = stands on its bottom) }; back by itself when the move ends */
    body: (b) => { body = b; const el = document.getElementById("face"); if (!el) return; if (!b) { el.style.transform = el.style.opacity = el.style.transformOrigin = ""; return; }
      const sx = b.sx == null ? b.s == null ? 1 : b.s : b.sx, sy = b.sy == null ? b.s == null ? 1 : b.s : b.sy; el.style.transformOrigin = "50% " + (47 + (b.oy || 0) * 24) + "%";
      el.style.transform = "translate(" + ((b.x || 0) * X.H).toFixed(1) + "px," + ((b.y || 0) * X.H).toFixed(1) + "px) rotate(" + (b.rot || 0).toFixed(4) + "rad) scale(" + sx.toFixed(4) + "," + sy.toFixed(4) + ")"; el.style.opacity = b.a == null ? "" : clamp(b.a, 0, 1).toFixed(3); },
    f: null,
  };
  let body = null;
  /** where her face is in this frame, with what k.body did to it */
  function face() {
    const e = X.eyes(), H = X.H, b = body || {}, sx = b.sx == null ? b.s == null ? 1 : b.s : b.sx, sy = b.sy == null ? b.s == null ? 1 : b.s : b.sy, rot = b.rot || 0, co = Math.cos(rot), si = Math.sin(rot), ox = X.W / 2, oy = H * (.47 + (b.oy || 0) * .24);
    const put = (p) => { const x = (p.x - ox) * sx, y = (p.y - oy) * sy; return { x: ox + x * co - y * si + (b.x || 0) * H, y: oy + x * si + y * co + (b.y || 0) * H, a: p.a * sx, b: p.b * sy, side: p.side }; };
    const L = put(e[0]), R = put(e[1]), a = (L.a + R.a) / 2, bb = (L.b + R.b) / 2, d = bb * 1.12 + H * .085 * sy;
    k.f = { L, R, x: (L.x + R.x) / 2, y: (L.y + R.y) / 2, a, b: bb, rot, s: (sx + sy) / 2, mx: (L.x + R.x) / 2 - d * si, my: (L.y + R.y) / 2 + d * co, hx: (L.x + R.x) / 2 + bb * 1.02 * si, hy: (L.y + R.y) / 2 - bb * 1.02 * co }; return k.f;
  }
  const M = W.FaridaMoves = { list: {}, names: [], k,
    add(name, title, def) {
      M.list[name] = { title, dur: def.dur }; if (!M.names.includes(name)) M.names.push(name);
      Fx.add(name, { dur: def.dur, move: true, snd: def.snd, mix: def.mix,   // (what it sounds like: sfx-cues.js; a day's shape by what it is made of)
        start(o) { body = null; o.q = []; o.on = (ms, fn) => o.q.push([ms, fn]); face(); if (def.start) def.start(o, k); },
        draw(o, t, ms) { for (let i = 0; i < o.q.length; i++) if (ms >= o.q[i][0]) { const fn = o.q[i][1]; o.q.splice(i--, 1); fn(); } face(); if (def.draw) def.draw(o, t, ms, k); },
        end(o) { o.q = []; try { if (def.end) def.end(o, k); } finally { k.body(null); } } });
    } };

  // ---- the first three (the others follow their manner)
  // kiss: «هاتي بوسة»: her lips come, pout, «mwah»: a kiss flies to the glass and leaves its mark there
  M.add("kiss", "بوسة", { dur: 3800,
    start(o, k) { k.mood("love", 500); o.on(420, () => k.pose({ happy: .7, h: .8, y: .02 }, 1500)); o.on(1750, () => { k.mood("love", 1900); k.bounce(); }); o.h = [0, 1, 2, 3, 4].map((i) => ({ x: (i - 2) * 9, d: i % 2 * .12 + i * .03 })); },
    draw(o, t, ms, k) { const f = k.f, u = k.u, pop = k.back(k.seg(t, .02, .16)), pout = k.bump(k.seg(t, .2, .44)), gone = k.seg(t, .86, .97), y = f.my + u * 3;
      if (pop > .01 && gone < 1) k.at(f.mx, y, 0, [pop * (1 - .34 * pout) * (1 - gone), pop * (1 + .16 * pout) * (1 - gone)], () => k.lips(0, 0, u * 27, pout * .5, k.C.pink));
      const fly = k.seg(t, .4, .6), stay = k.seg(t, .6, .98); k.blush(k.bump(k.seg(t, .15, 1)) * .9);
      if (fly > 0 && stay < 1) k.at(k.lerp(f.mx, k.W * .77, k.ease(fly)), k.lerp(y, k.H * .27, k.ease(fly)), -.32, k.lerp(.25, 1, k.ease(fly)) * (1 + .05 * Math.sin(ms / 160)), () => { k.glow(0, 0, u * 22, k.C.pink, .22); k.lips(0, 0, u * 30, .12, k.C.red); }, 1 - k.seg(stay, .72, 1));
      for (const h of o.h) { const q = k.seg(t, .46 + h.d, .92 + h.d * .5); if (q > 0 && q < 1) k.heart(f.mx + h.x * u + Math.sin(q * 7 + h.x) * u * 2, y - u * 8 - k.ease(q) * u * 46, u * (2 + 2.4 * k.bump(q)), k.rgb(k.C.pink, k.bump(q))); } } });

  // shyhide: «هاتي بوسة» again, «يا قمر»: she goes red, hides behind her two hands, and peeks at him between her fingers
  M.add("shyhide", "مكسوفة", { dur: 4600,
    start(o, k) { k.mood("shy", 1200); k.look(.5, .6, 900); o.on(1050, () => k.pose({ lid: .35, happy: .3, h: .85, y: .05 }, 1300)); o.on(2150, () => { k.pose({ L: { h: .95, w: .95 }, R: { lid: .5, happy: .4 } }, 900); k.look(-.25, .05, 800); }); o.on(3000, () => k.mood("shy", 1500)); },
    draw(o, t, ms, k) { const f = k.f, u = k.u, up = k.ease(k.seg(t, .14, .27)), peek = k.inOut(k.seg(t, .42, .5)) * (1 - k.inOut(k.seg(t, .6, .67))), off = k.inOut(k.seg(t, .82, .95)), cover = up * (1 - off);
      k.body({ rot: Math.sin(ms / 240) * .02 * cover, y: .012 * cover }); k.blush(Math.min(1, t * 6) * (1 - k.seg(t, .93, 1)) * (cover > .5 ? .5 : 1.2));
      if (cover > .01) for (const e of [f.L, f.R]) { const s = u * 47, w = e.side < 0 ? peek : 0; k.hand(e.x + e.side * u * (3 + 17 * w), e.y + s * .56 + (1 - cover) * u * 74 + w * u * 4, s, e.side * (.1 + .28 * w) + Math.sin(ms / 230 + e.side) * .015, "open", { side: -e.side, color: k.mix(k.her(), k.C.pink, .22) }); }
      const hq = k.seg(t, .5, .8); if (hq > 0 && hq < 1) k.heart(f.L.x - f.a * 1.5, f.L.y - f.b * .9 - hq * u * 12, u * 3.4 * k.bump(hq), k.rgb(k.C.pink, k.bump(hq))); } });

  // shades: «نضارة شمس»، «روشة»، «كول»: sunglasses drop from above, land with a bounce, a glint runs over them, and she nods to a beat of her own
  M.add("shades", "روشة", { dur: 4200,
    start(o, k) { k.look(0, -.7, 500); k.mood("curious", 650); o.on(640, () => { k.pose({ h: .66, w: .94, lid: .2 }, 3000); k.shake(); }); },
    draw(o, t, ms, k) { const land = k.fall(k.seg(t, .03, .2)), off = k.ease(k.seg(t, .9, 1)), nod = t > .3 && t < .88 ? Math.abs(Math.sin((ms - 1260) / 260)) : 0; k.body({ y: nod * .022, rot: Math.sin((ms - 1260) / 520) * .035 * (nod ? 1 : 0) });
      const f = k.f, u = k.u, y = f.y - (1 - land) * k.H * .85 - off * k.H * .9, a = Math.max(f.a * 1.36, u * 21), b = Math.max(f.b * 1.02, u * 15), frame = k.rgb("24,26,38");
      k.at(f.x, y, f.rot, 1, () => {
        const gx = f.R.x - f.x;
        k.curve(-gx + a * .7, -b * .45, 0, -b * .85, gx - a * .7, -b * .45); k.line(frame, u * 2.6);
        for (const s of [-1, 1]) { const x = s * gx; ctx.beginPath(); ctx.moveTo(x - a, -b * .82); ctx.quadraticCurveTo(x, -b * 1.02, x + a, -b * .82); ctx.quadraticCurveTo(x + a * 1.02, b * .3, x + a * .45, b * .82); ctx.quadraticCurveTo(x, b * 1.05, x - a * .45, b * .82); ctx.quadraticCurveTo(x - a * 1.02, b * .3, x - a, -b * .82); ctx.closePath();
          k.fill(k.down(-b, b, "58,64,96", "14,15,24")); k.line(frame, u * 1.8); ctx.save(); ctx.clip();
          const g = k.seg(t, .26 + (s > 0 ? .05 : 0), .4 + (s > 0 ? .05 : 0)) * 3.4 - 1.7; ctx.fillStyle = "rgba(255,255,255,.34)"; for (const [q, w] of [[0, .3], [.45, .1]]) { ctx.beginPath(); ctx.moveTo(x + a * (g + q), -b * 1.2); ctx.lineTo(x + a * (g + q + w), -b * 1.2); ctx.lineTo(x + a * (g + q + w - .7), b * 1.2); ctx.lineTo(x + a * (g + q - .7), b * 1.2); ctx.fill(); }
          ctx.restore(); k.curve(x - a * .78, -b * .58, x - a * .4, -b * .72, x - a * .05, -b * .72); k.line("rgba(255,255,255,.4)", u * .7); }
        const st = k.seg(t, .42, .6); if (st > 0 && st < 1) k.spark(gx + a * .8, -b * .8, u * 6 * k.bump(st), k.rgb(k.C.white));
      });
      const sm = k.ease(k.seg(t, .24, .36)) * (1 - k.seg(t, .86, .92)); if (sm > .02) { k.curve(f.mx - u * 9 * sm, f.my, f.mx + u * 2, f.my + u * 7 * sm, f.mx + u * 11 * sm, f.my - u * 3 * sm); k.line(k.rgb(k.her()), u * 1.3); } } });
})(typeof window === "undefined" ? globalThis : window);
