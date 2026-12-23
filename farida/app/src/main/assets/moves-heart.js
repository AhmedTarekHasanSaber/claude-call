// Farida's moves (build 78): hands, love and big feelings: kisses, a hug, a high five, a clap, a tickle, a flood of tears, an idea.
// The tools are in moves.js (FaridaMoves.k); what somebody says for each move: moves-say.js. A hand in her own light is hers, a skin-coloured one is the child's.
(function (W) {
  "use strict";
  const M = W.FaridaMoves; if (!M) return;
  const k = M.k, ctx = k.ctx, C = k.C, PI = Math.PI, seg = k.seg, sin = Math.sin, cos = Math.cos;
  const SKIN = "255,196,150", SLEEVE = "255,122,132", NAVY = "70,96,190";
  /** in from a to b, there, out from c to d */
  const show = (t, a, b, c, d) => k.ease(seg(t, a, b)) * (1 - k.inOut(seg(t, c, d)));
  /** a soft round arm (a sleeve) bent through cx, cy */
  const limb = (x0, y0, cx, cy, x1, y1, w, c) => { k.curve(x0, y0, cx, cy, x1, y1); k.line(k.rgb(k.shade(c, .42)), w); k.line(k.rgb(c), w * .86); const d = w * .16; k.curve(x0 - d * .3, y0 - d, cx - d * .3, cy - d, x1 - d * .3, y1 - d); k.line(k.rgb(k.light(c, .3), .55), w * .26); };
  /** the end of a sleeve on a wrist */
  const cuff = (x, y, rot, s, c) => k.at(x, y, rot, 1, () => { k.box(-s * .37, -s * .11, s * .74, s * .24, s * .1); k.fill(k.down(-s * .11, s * .13, k.light(c, .35), c)); k.line(k.rgb(k.shade(c, .4)), s * .02); });
  /** an arm in a sleeve with a hand on it: from x0, y0 through cx, cy to the wrist x, y */
  const reach = (x0, y0, cx, cy, x, y, s, rot, pose, o, c) => { limb(x0, y0, cx, cy, x, y, s * .6, c); k.hand(x, y, s, rot, pose, o); cuff(x, y, rot, s, c); };
  /** lines that fly out round a point */
  const rays = (x, y, r0, r1, n, style, w, a0, span) => { ctx.beginPath(); for (let i = 0; i < n; i++) { const a = (a0 || 0) + i * (span || k.TAU) / (span ? n - 1 : n); ctx.moveTo(x + cos(a) * r0, y + sin(a) * r0); ctx.lineTo(x + cos(a) * r1, y + sin(a) * r1); } k.line(style, w); };
  /** a comic burst with n points */
  const burst = (x, y, r, n, style, rot, inn) => { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (rot || 0) + i * PI / n, q = i % 2 ? r * (inn || .68) : r * (i % 4 ? .9 : 1.05); ctx.lineTo(x + cos(a) * q, y + sin(a) * q); } ctx.closePath(); ctx.lineJoin = "round"; k.fill(style); };
  /** one small heart on its way up: q 0..1 */
  const rise = (x, y, q, s, up, c) => { if (q > 0 && q < 1) k.heart(x + sin(q * 6 + x) * k.u * 2, y - k.ease(q) * up, s * (.5 + .5 * k.ease(q * 3)), k.rgb(c || C.pink, 1 - seg(q, .65, 1))); };

  // kissrain: «بوس كتير»: kisses land all over the glass one after another, her eyes chase them, the last and biggest one lands on her cheek; then they all turn into hearts
  M.add("kissrain", "بوس كتير", { dur: 4900,
    start(o, k) { const c = [C.pink, C.red, C.rose, C.coral];
      o.p = [[.15, .2, 25, -.3], [.84, .2, 29, .28], [.17, .78, 28, .22], [.5, .13, 22, -.08], [.92, .5, 21, -.35], [.5, .87, 27, .1], [.07, .49, 19, .4], [.8, .76, 35, -.18]].map((p, i) => ({ x: p[0], y: p[1], s: p[2] + k.R(-1, 1), r: p[3] + k.R(-.06, .06), c: c[i % 4], ms: i < 7 ? 250 + i * 330 : 2800 }));
      k.mood("surprised", 1100); o.p.forEach((p) => o.on(p.ms - 90, () => k.look((p.x - .5) * 2, (p.y - .47) * 2, 700)));
      o.on(1300, () => k.mood("happy", 1500)); o.on(2820, () => { k.pose({ L: { happy: .7 }, R: { happy: 1, h: .5 } }, 900); k.bounce(); }); o.on(3700, () => k.mood("joy", 900)); },
    draw(o, t, ms, k) { const u = k.u; k.blush(show(t, .57, .62, .82, .95));
      o.p.forEach((p, i) => { const q = seg(ms, p.ms - 130, p.ms), hit = seg(ms, p.ms, p.ms + 260), go = seg(ms, 3420 + i * 60, 3760 + i * 60), up = seg(ms, 3520 + i * 60, 4500 + i * 50), x = p.x * k.W, y = p.y * k.H; if (q <= 0) return;
        if (go < 1) k.at(x, y, p.r, (1.5 - .5 * q) * (1 + .12 * sin(hit * PI * 3) * (1 - hit)) * (1 - go), () => k.lips(0, 0, u * p.s, .1, p.c), .6 + q);
        if (hit > 0 && hit < 1) rays(x, y, u * p.s * (.5 + .16 * hit), u * p.s * (.56 + .26 * hit), 8, k.rgb(k.light(p.c, .4), 1 - hit), u * .8, .4);
        rise(x, y, up, u * p.s * .3, u * 16, p.c); }); } });

  // blowkiss: «بوسة في الهوا»: her lips kiss her open hand, she blows, and the heart flies out of it at him until it fills the glass
  M.add("blowkiss", "بوسة في الهوا", { dur: 4700,
    start(o, k) { o.c = k.her(); k.mood("pleased", 700); o.on(700, () => k.pose({ happy: .95, h: .78 }, 1300)); o.on(2050, () => { k.pose({ h: .82, lid: .1, w: 1.04 }, 750); k.look(0, .45, 600); }); o.on(2850, () => k.mood("love", 1250)); },
    draw(o, t, ms, k) { const u = k.u, up = show(t, 0, .12, .84, .97); k.body({ y: -.15 * up, s: 1 - .16 * up });
      const f = k.f, y = f.my + u * 2.5, pop = k.back(seg(t, .02, .12)) * (1 - seg(t, .84, .93)), pout = k.bump(seg(t, .2, .34)), blow = show(t, .43, .48, .6, .67);
      const touch = k.bump(seg(t, .17, .38)), hin = show(t, .1, .22, .74, .88), s = u * 31, hx = f.mx, hy = k.H * 1.0 + (1 - hin) * u * 44 - touch * u * 7;
      if (hin > .01) { limb(hx + u * 30, hy + u * 26, hx + u * 8, hy + u * 14, hx, hy, s * .5, o.c); k.hand(hx, hy, s, .04 + sin(ms / 300) * .02, "open", { color: o.c }); }
      k.blush(show(t, .2, .34, .8, .95));
      if (pop > .01) k.at(f.mx, y, 0, [pop * (1 - .34 * pout - .42 * blow), pop * (1 + .14 * pout)], () => k.lips(0, 0, u * 25, Math.max(pout * .5, blow), C.pink));
      for (let i = 0; i < 9; i++) { const q = seg(t, .45 + i * .018, .72 + i * .02), a = i * 2.4 + .5; if (q > 0 && q < 1) k.heart(hx + cos(a) * u * 46 * k.ease(q), hy - s * .5 - u * 6 * q + sin(a) * u * 34 * k.ease(q), u * (2.2 + i % 3 * .9), k.rgb(i % 2 ? C.rose : C.pink, 1 - q * q)); }
      const born = k.back(seg(t, .31, .4)), fly = seg(t, .47, .86), g = fly * fly;
      if (born > 0 && fly < 1) { const x = hx + sin(fly * 5) * u * 5 * (1 - g), hh = k.lerp(hy - s * .42, k.H * .5, k.inOut(fly)), sz = u * k.lerp(8, 82, g) * born, a = 1 - seg(fly, .74, 1); if (fly > 0) k.glow(x, hh, sz * 1.5, C.pink, .22 * a);
        k.at(x, hh, sin(ms / 210) * .1 * (1 - g), 1, () => { k.heart(0, 0, sz * 1.08, k.rgb(k.shade(C.pink, .35))); k.heart(0, 0, sz, k.rgb(C.pink)); k.oval(-sz * .36, -sz * .22, sz * .16, sz * .1, -.6); k.fill("rgba(255,255,255,.6)"); }, a); } } });

  // hug: «حضن»: two big soft arms close round her, squeeze twice (she is pressed small and happy), hearts puff out, and they open again
  M.add("hug", "حضن", { dur: 4800,
    start(o, k) { o.c = k.her(); k.look(0, .3, 600); k.mood("curious", 700); o.on(760, () => k.mood("joy", 3000)); o.h = [-34, -20, -7, 8, 21, 35].map((x, i) => ({ x, d: (i * 5 % 6) * .035, s: k.R(4, 6.5) })); },
    draw(o, t, ms, k) { const u = k.u, W0 = k.W / 2, inn = k.back(seg(t, .04, .25)) * (1 - k.inOut(seg(t, .76, .94))), sq = Math.max(k.bump(seg(t, .27, .47)), k.bump(seg(t, .5, .7))), near = show(t, .1, .25, .76, .92);
      k.body({ s: 1 - .06 * near - .09 * sq, y: .015 * near + .01 * sq, rot: sin(ms / 420) * .035 * near }); k.blush(near);
      for (const h of o.h) { rise(W0 + h.x * u, k.H * .66, seg(t, .28 + h.d, .66 + h.d), u * h.s, u * 52); rise(W0 - h.x * u * .8, k.H * .66, seg(t, .52 + h.d, .88 + h.d * .4), u * h.s * .8, u * 46, C.rose); }
      const far = (1 - inn) * u * 100, s = u * 32, dy = sin(ms / 420) * u * .8 - sq * u * 1.6;
      const arm = (d, y, wx) => [W0 - d * (u * 92) - d * far, k.H * 1.0, W0 - d * u * 48 - d * far, k.H * (y - .1), W0 + d * u * (wx - 4 + sq * 5) - d * far, k.H * y + dy];
      if (inn > .001 || t < .5) { const a = arm(1, .82, 15), b = arm(-1, .885, 15); limb(...a, s * .66, SLEEVE); limb(...b, s * .66, SLEEVE);
        for (const [q, d] of [[a, 1], [b, -1]]) { const r = d * (PI / 2 - .12); k.hand(q[4], q[5], s, r, "open", { side: -d, color: o.c }); cuff(q[4], q[5], r, s * 1.04, SLEEVE); } } } });

  // hearthands: «قلب بالإيدين»: two hands come up and make a heart together; a warm heart lights in it and beats twice
  M.add("hearthands", "قلب بالإيدين", { dur: 4700,
    start(o, k) { o.c = k.her(); k.look(0, .8, 1700); k.mood("curious", 900); o.on(1250, () => k.mood("happy", 700)); o.on(1950, () => k.mood("love", 1900)); },
    draw(o, t, ms, k) { const u = k.u, up = show(t, 0, .16, .84, .98); k.body({ y: -.155 * up, s: 1 - .2 * up });
      const inn = k.ease(seg(t, .06, .27)) * (1 - k.inOut(seg(t, .82, .95))), x = k.W / 2, lit = show(t, .36, .44, .76, .84), beat = k.bump(seg(t, .46, .53)) + .7 * k.bump(seg(t, .53, .59)) + k.bump(seg(t, .63, .7)) + .7 * k.bump(seg(t, .7, .76)), y = k.H * .755 + sin(ms / 380) * u * .6, c = o.c;
      if (lit > 0) { k.glow(x, y, u * (34 + 6 * beat), C.pink, .45 * lit); const z = u * (13 + 4 * beat) * lit; k.heart(x, y + u * 3.6, z, k.ball(x, y + u * 3.6, z * 1.1, C.pink)); k.oval(x - z * .4, y + u * 3.6 - z * .2, z * .16, z * .1, -.6); k.fill(k.rgb(C.white, .6 * lit)); }
      if (inn > .001 || t < .5) for (const d of [-1, 1]) k.at(x + d * (1 - inn) * u * 52, y + (1 - inn) * u * 40, d * (1 - inn) * .7, [d * u, u], () => {
        limb(56, 46, 40, 30, 27, 9, 17, SLEEVE);
        const F = (x0, y0, x1, y1, x2, y2, x3, y3, w) => { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.bezierCurveTo(x1, y1, x2, y2, x3, y3); k.line(k.rgb(k.shade(c, .5)), w); k.line(k.rgb(k.mix(c, C.white, .18)), w - .7); };
        F(26, 2, 30, -20, 12, -30, 2.6, -17, 6.4); F(24, 2, 27, -17, 12, -26, 2.6, -13.4, 6.4); F(22, 4, 24, -13, 11, -22, 2.8, -9.6, 6.4);
        k.oval(22, 4, 8.5, 10, .4); k.fill(k.rgb(k.mix(c, C.white, .18)));
        F(20, 9, 15, 15, 8, 18, 2.6, 20, 6.6); k.at(26, 10, -.65, 1, () => cuff(0, 0, 0, 24, SLEEVE)); });
      if (beat > .05) rays(x, y, u * 31, u * (32 + 5 * beat), 5, k.rgb(C.rose, Math.min(1, beat) * lit), u * 1, PI + .35, PI - .7); } });

  // highfive: «هاتي كفك»: her big palm swings up at him and waits, SMACK: a burst, lines, and the palm tingles after it
  M.add("highfive", "هاتي كفك", { dur: 4400,
    start(o, k) { o.c = k.her(); k.look(.5, 0, 900); k.mood("happy", 900); o.on(1000, () => { k.mood("perky", 1150); k.look(0, 0, 1200); }); o.on(2200, () => { k.mood("excited", 1500); k.bounce(); }); },
    draw(o, t, ms, k) { const u = k.u, side = show(t, 0, .16, .84, .98), hop = k.bump(seg(t, .5, .6)) + .6 * k.bump(seg(t, .6, .68)); k.body({ x: -.35 * side, s: 1 - .28 * side, y: -.05 * hop });
      const inn = k.back(seg(t, .04, .2)), out = k.inOut(seg(t, .84, .96)), wait = show(t, .2, .24, .46, .48), hit = seg(t, .5, .7), push = seg(t, .455, .5) * (1 - k.ease(seg(t, .5, .6))), x = k.W * .728, y = k.H * .91 + out * u * 110 + (1 - inn) * u * 30;
      const sting = hit > 0 ? (1 - seg(t, .5, .76)) * sin(ms / 22) * .05 : 0, s = u * 67 * k.lerp(.25, 1, inn) * (1 + .22 * push + .025 * sin(ms / 170) * wait), py = y - s * .45;
      if (wait > .02) { const q = (ms / 700) % 1; k.arc(x, py, u * (30 + 16 * q), 0, k.TAU); k.line(k.rgb(o.c, .5 * (1 - q) * wait), u * 1.2); }
      if (hit > 0 && hit < 1) { const a = 1 - seg(hit, .55, 1), g = k.ease(hit * 2.2); burst(x, py, u * 49 * g, 11, k.rgb(C.orange, a), .1); burst(x, py, u * 42 * g, 11, k.rgb(C.gold, a), .1); rays(x, py, u * (45 + 8 * g), u * (50 + 13 * g), 12, k.rgb(C.white, a), u * 1.3, .2); }
      const rot = (1 - inn) * .9 + sting + .05; reach(x + u * 22, y + u * 60, x + u * 6, y + u * 24, x, y, s, rot, "open", { color: hit > 0 ? k.light(o.c, .4 * (1 - seg(t, .6, .78))) : o.c }, SLEEVE);
      k.at(x, y, rot, s / 100, () => { const l = k.rgb(k.shade(o.c, .4), .55); k.curve(-26, -38, -2, -22, 27, -42); k.line(l, 2.2); k.curve(-24, -26, -4, -18, 4, -8); k.line(l, 2.2); k.curve(16, -30, 0, -22, 8, -7); k.line(l, 2.2); });
      if (hit > 0) for (let i = 0; i < 4; i++) { const q = seg(t, .5, .74), a = -2.7 + i * .78, r = u * (40 + 26 * k.ease(q)); if (q < 1) k.star(x + cos(a) * r, py + sin(a) * r, u * 4 * k.bump(.15 + q * .85), k.rgb(C.gold), q * 3 + i); } } });

  // fistbump: «بونية»: her fist and his meet with a spark, then both hands burst open and fly home wiggling
  M.add("fistbump", "بونية", { dur: 4300,
    start(o, k) { o.c = k.her(); k.look(0, .7, 1300); k.pose({ lid: .16, h: .9, happy: .15 }, 1450); o.on(1560, () => { k.mood("excited", 1900); k.bounce(); }); },
    draw(o, t, ms, k) { const u = k.u, up = show(t, 0, .14, .84, .98); k.body({ y: -.13 * up, s: 1 - .12 * up });
      const x = k.W / 2, y = k.H * .8, inn = k.ease(seg(t, .03, .17)), wind = k.bump(seg(t, .2, .37)), hit = seg(t, .36, .54), open = t > .5, back = k.inOut(seg(t, .42, .93)), rec = k.bump(seg(t, .365, .5)), s = u * 40;
      const d = (1 - inn) * u * 90 + wind * u * 13 + rec * u * 7 + back * u * 108 + (1 - k.ease(seg(t, .3, .37))) * u * 7, wig = open ? sin(ms / 75) * .3 * (1 - seg(back, .8, 1)) : 0;
      if (hit > 0 && hit < 1) { const g = k.ease(hit * 1.8), a = 1 - seg(hit, .5, 1); burst(x, y, u * 25 * g, 9, k.rgb(C.gold, a), .2, .55); burst(x, y, u * 15 * g, 9, k.rgb(C.white, a), .2, .55); rays(x, y, u * (24 + 6 * g), u * (28 + 12 * g), 10, k.rgb(C.gold, a), u * 1.2, .1); }
      for (const e of [-1, 1]) { const a = e < 0 ? .06 : .42, wx = x + e * (cos(a) * (s * .6 + d)), wy = y + sin(a) * (s * .6 + d) * (e < 0 ? -.4 : 1) - (open ? u * 5 * k.bump(back) : 0), c = e < 0 ? o.c : C.orange, r = e < 0 ? PI / 2 + .03 : -PI / 2 + a;
        reach(wx + e * u * 70, wy + (e < 0 ? u * 10 : u * 34), wx + e * u * 30, wy + (e < 0 ? u * 3 : u * 13), wx, wy, s, r + wig * e, open ? "open" : "fist", { side: e, color: c }, e < 0 ? NAVY : SLEEVE); }
      if (open) for (let i = 0; i < 6; i++) { const q = seg(t, .48 + i * .02, .8 + i * .02); if (q > 0 && q < 1) k.spark(x + (i - 2.5) * u * 9 * (1 + q), y - u * 6 - k.ease(q) * u * (14 + i % 3 * 6), u * 4 * k.bump(q), k.rgb(i % 2 ? C.gold : C.white)); } } });

  // thumbsup: «برافو»: a big thumb springs up beside her and shines; she winks; gold stars
  /** a fist seen from the side with its thumb up; its wrist at x, y, coming from the left (d = -1: from the right) */
  const thumb = (x, y, s, rot, d, c) => k.at(x, y, rot, [s * d / 100, s / 100], () => { const g = ctx.createRadialGradient(20, -34, 4, 30, 0, 80), e = k.rgb(k.shade(c, .5)); g.addColorStop(0, k.rgb(k.light(c, .5))); g.addColorStop(.55, k.rgb(c)); g.addColorStop(1, k.rgb(k.shade(c, .3)));
    k.shape([[12, -14], [22, -34], [25, -60], [29, -72], [38, -76], [46, -70], [48, -56], [46, -38], [42, -18], [40, 4], [16, 8]]); k.fill(g); k.line(e, 2.4);
    k.box(-4, -24, 52, 54, 20); k.fill(g); for (let i = 0; i < 4; i++) { k.box(30 - i * 1.6, -26 + i * 14.4, 36 - i * 2.4, 15, 7.5); k.fill(g); k.line(e, 2.4); } });
  M.add("thumbsup", "برافو", { dur: 4000,
    start(o, k) { o.c = k.her(); k.look(.6, .1, 700); k.mood("happy", 700); o.on(760, () => k.bounce()); o.on(1250, () => k.pose({ L: { happy: 1, h: 1 }, R: { h: .16, w: 1.02, happy: .3 } }, 1000)); o.on(2300, () => k.mood("joy", 1300)); },
    draw(o, t, ms, k) { const u = k.u, side = show(t, 0, .14, .84, .98); k.body({ x: -.35 * side, s: 1 - .24 * side });
      const pop = seg(t, .06, .3), q = pop < 1 ? 1 - Math.exp(-5 * pop) * cos(pop * 13) : 1, off = k.inOut(seg(t, .83, .95)), x = k.W * .645, y = k.H * .61 + (1 - q) * u * 62 + off * u * 85, s = u * 58, nod = sin(ms / 190) * .05 * show(t, .3, .36, .74, .82), pump = k.bump(seg(t, .32, .42));
      const cx = x + s * .28, cy = y - s * .12; if (t > .1) k.glow(cx, cy, u * 52, C.gold, .24 * (1 - off) * seg(t, .1, .3));
      const lit = show(t, .16, .24, .7, .82); if (lit > .02) k.at(cx, cy, ms / 2600, 1, () => rays(0, 0, u * 36, u * (41 + 1.6 * sin(ms / 160)), 12, k.rgb(C.gold, .85 * lit), u * 1.5));
      k.at(cx, cy, 0, 1 + .06 * pump, () => { limb(-s * .42 - u * 12, u * 74, -s * .42 - u * 10, u * 26, -s * .24, s * .16, s * .46, NAVY); thumb(-s * .28, s * .12, s, nod - .04, 1, o.c); cuff(-s * .29, s * .15, 1.25, s * .86, NAVY); });
      const sh = seg(t, .36, .5); if (sh > 0 && sh < 1) k.spark(cx + s * .16, cy - s * .5, u * 11 * k.bump(sh), k.rgb(C.white));
      [[-.5, -.5, 7], [.47, -.5, 8], [.5, .3, 6]].forEach((p, i) => { const a = k.back(seg(t, .28 + i * .07, .42 + i * .07)) * (1 - k.inOut(seg(t, .78, .88))); if (a > .01) k.star(cx + p[0] * s, cy + p[1] * s, u * p[2] * a, k.rgb(C.gold), sin(ms / 260 + i) * .25); }); } });

  /** a flat hand seen from the side, its fingers together, thumb on top; its wrist at x, y, fingers to the left (rot 0) */
  const flat = (x, y, s, rot, d, c) => k.at(x, y, rot, [s * d / 100, s / 100], () => { const g = ctx.createRadialGradient(-50, -26, 4, -44, 0, 90), e = k.rgb(k.shade(c, .5)); g.addColorStop(0, k.rgb(k.light(c, .5))); g.addColorStop(.55, k.rgb(c)); g.addColorStop(1, k.rgb(k.shade(c, .3)));
    for (let i = 3; i >= 0; i--) { const L = [104, 112, 108, 94][i]; k.box(-L, -26 + i * 13.4, L - 30, 15, 7.5); k.fill(g); k.line(e, 2.2); }
    k.box(-62, -27, 66, 56, 22); k.fill(g); k.shape([[-22, -22], [-40, -44], [-62, -52], [-70, -43], [-58, -30], [-44, -16], [-30, -8]]); k.fill(g); k.line(e, 2.2); k.oval(-30, -12, 11, 9); k.fill(k.rgb(k.mix(c, C.white, .18))); });

  // clap: «تصقيف»: two hands clap six times under her, faster at the end, lines jump out at every clap
  M.add("clap", "تصقيف", { dur: 4300,
    start(o, k) { o.c = k.her(); o.at6 = [620, 1080, 1540, 1950, 2330, 2680, 3000]; k.mood("happy", 900); o.on(950, () => k.mood("joy", 1500)); o.on(2450, () => { k.mood("excited", 1100); }); o.at6.forEach((m, i) => { if (i % 2) o.on(m, () => k.bounce()); }); },
    draw(o, t, ms, k) { const u = k.u, up = show(t, 0, .13, .84, .98), inn = k.ease(seg(t, .02, .13)) * (1 - k.inOut(seg(t, .8, .95))), A = o.at6; let gap = 1, since = 1e9;
      for (let i = 0; i < A.length; i++) { const m = A[i], w = i ? A[i] - A[i - 1] : 460, n = A[i + 1] ? A[i + 1] - m : 460; if (ms <= m && ms > m - w / 2) gap = Math.min(gap, sin((m - ms) / (w / 2) * PI / 2)); if (ms > m && ms < m + n / 2) { gap = Math.min(gap, sin((ms - m) / (n / 2) * PI / 2)); } if (ms >= m) since = ms - m; }
      const hit = 1 - gap; k.body({ y: -.15 * up + .014 * hit * up, s: 1 - .16 * up, rot: sin(ms / 460) * .03 * up });
      const x = k.W / 2, y = k.H * .77, s = u * 35, q = since / 260; if (q < 1) { const g = k.ease(q); for (const c of [-PI / 2, PI / 2]) rays(x, y, u * (23 + 5 * g), u * (28 + 11 * g), 5, k.rgb(C.gold, 1 - q * q), u * 1.6, c - .75, 1.5); }
      for (const d of [-1, 1]) { const gx = u * (4.4 + 17 * gap) + (1 - inn) * u * 90, r = -d * (.34 - .3 * gap), wx = x + d * (gx + u * 8), wy = y + u * 17 + gap * u * 2; limb(wx + d * u * 48, wy + u * 40, wx + d * u * 16, wy + u * 14, wx, wy, s * .62, SLEEVE); flat(wx, wy, s, r - d * PI / 2, -d, o.c); cuff(wx, wy, r, s * .95, SLEEVE); } } });

  // handshake: «سلام بالإيد»: his hand (skin, green sleeve) comes from the left, hers in a navy one from the right; they clasp and shake three times; she bows
  M.add("handshake", "سلام بالإيد", { dur: 4300,
    start(o, k) { o.c = k.her(); k.look(-.3, .5, 900); k.mood("pleased", 900); o.on(1080, () => k.mood("happy", 2400)); },
    draw(o, t, ms, k) { const u = k.u, up = show(t, 0, .14, .84, .98), bow = k.bump(seg(t, .74, .9)); k.body({ y: -.15 * up + .05 * bow, s: 1 - .16 * up, rot: .05 * bow });
      const inn = k.back(seg(t, .06, .25)) * (1 - k.inOut(seg(t, .8, .94))), sh = seg(t, .28, .74), w = sh > 0 && sh < 1 ? sin(sh * PI * 6) : 0, s = u * 46, X = k.W / 2, y = k.H * .78 + w * u * 6, off = (1 - inn) * u * 130, r = w * .1, G = "96,190,130";
      const L = X - u * 31 - off, R = X + u * 31 + off;
      limb(L - u * 80, k.H * .95, L - u * 34, k.H * .86, L - s * .14, y + u * .8, s * .72, G); flat(L, y, s, -r, -1, SKIN); cuff(L - s * .02, y, -PI / 2 - r, s * .95, C.white); cuff(L - s * .2, y + u * .6, -PI / 2 - r * .6, s * 1.08, G);
      limb(R + u * 80, k.H * .95, R + u * 34, k.H * .86, R + s * .14, y + u * .8, s * .72, NAVY); flat(R, y, s, r, 1, o.c); cuff(R + s * .02, y, PI / 2 + r, s * .95, C.white); cuff(R + s * .2, y + u * .6, PI / 2 + r * .6, s * 1.08, NAVY); k.oval(R + s * .24, y + u * 8, u * 1.7); k.fill(k.rgb(C.gold));
      if (sh > 0 && sh < 1) { const v = cos(sh * PI * 6), a = Math.min(1, Math.abs(v) * 1.4 - .3), d = v > 0 ? -1 : 1; if (a > 0) for (const e of [0, 1]) { const ly = y + d * (s * .42 + e * u * 3.8), q = u * (10 - e * 3); k.curve(X - q, ly - d * u * 1.2, X, ly + d * u * 1.8, X + q, ly - d * u * 1.2); k.line(k.rgb(C.gold, a), u * 1.4); } } } });

  // pat: «طبطبة»: a gentle hand strokes the top of her head from side to side; she closes her eyes and leans into it
  M.add("pat", "طبطبة", { dur: 4800,
    start(o, k) { k.look(.2, -.8, 750); k.mood("curious", 750); o.on(820, () => k.pose({ happy: .9, h: .74, w: 1.05, y: .03 }, 3150)); },
    draw(o, t, ms, k) { const u = k.u, on = show(t, .05, .27, .8, .96), st = show(t, .22, .3, .74, .82), a = (ms - 1050) / 330, sw = sin(a) * st, up = Math.abs(cos(a)); k.body({ y: .07 * on + .012 * st * (1 - up), rot: sw * .055, x: sw * .018, sy: 1 - .03 * st * (1 - up) });
      const f = k.f, s = u * 42, x = f.hx + sw * u * 15 + u * 19 + (1 - on) * u * 26, y = f.y - u * 21 - u * 6.5 - Math.abs(sw) * u * 1 - (1 - on) * u * 62; k.blush(st * .9);
      limb(x + u * 48, y - u * 58, x + u * 30, y - u * 14, x + u * 1, y - u * 1, s * .54, "120,206,150"); k.at(x, y, -.2 + sw * .1, 1, () => flat(0, 0, s, 0, 1, SKIN)); cuff(x + u * .5, y - u * .3, 1.25 + sw * .1, s * .84, "120,206,150");
      if (st > .05) for (const d of [-1, 1]) { k.arc(f.x + d * u * 4, f.y, u * 45, -PI / 2 + d * .62 - .14, -PI / 2 + d * .62 + .14); k.line(k.rgb(C.white, .55 * st * Math.max(0, d * cos(a))), u * 1.1); }
      rise(f.L.x - f.a * 1.35, f.y, seg(t, .36, .64), u * 6, u * 22); rise(f.R.x + f.a * 1.35, f.y + u * 4, seg(t, .54, .82), u * 5, u * 22, C.rose); } });

  // tickle: «زغزغة»: two hands with busy fingers tickle her from both sides; she wriggles and laughs
  /** an open hand whose fingers wiggle: its wrist at x, y */
  const busy = (x, y, s, rot, d, c, w) => k.at(x, y, rot, [s * d / 100, s / 100], () => { const g = ctx.createRadialGradient(-12, -58, 4, 0, -40, 86), e = k.rgb(k.shade(c, .5)); g.addColorStop(0, k.rgb(k.light(c, .5))); g.addColorStop(.6, k.rgb(c)); g.addColorStop(1, k.rgb(k.shade(c, .3)));
    [[-25, -46, 17, 34, -.3], [-8.5, -50, 17, 42, -.1], [9, -50, 17, 40, .1], [26, -46, 16, 30, .3], [29, -18, 17, 32, .95]].forEach((q, i) => { const m = sin(w + i * 1.7); ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(q[4] + m * .2); const h = q[3] * (.86 + .24 * cos(w + i * 1.7)); k.box(-q[2] / 2, -h, q[2], h + q[2] * .5, q[2] / 2); k.fill(g); k.line(e, 2); ctx.restore(); });
    k.box(-35, -56, 70, 58, 25); k.fill(g); });
  M.add("tickle", "زغزغة", { dur: 4500,
    start(o, k) { k.mood("worried", 850); k.look(-.7, .2, 420); o.on(430, () => k.look(.7, .2, 420)); o.on(900, () => k.mood("giggle", 1300)); o.on(2250, () => k.mood("excited", 1400)); },
    draw(o, t, ms, k) { const u = k.u, W0 = k.W / 2, inn = k.back(seg(t, .05, .19)) * (1 - k.inOut(seg(t, .78, .9))), on = show(t, .19, .25, .74, .82), m = ms / 1000; k.body({ rot: (sin(m * 17) * .06 + sin(m * 7.3) * .035) * on, x: (sin(m * 21) * .018 + sin(m * 9) * .02) * on, y: sin(m * 26) * .01 * on, sx: 1 - .07 * on, sy: 1 + .03 * sin(m * 23) * on });
      const f = k.f; k.blush(on);
      for (const d of [-1, 1]) { const x = W0 + d * (u * 70.5 + (1 - inn) * u * 50) + sin(m * 19 + d) * u * 1.4 * on, y = k.H * .66 + sin(m * 8 + d * 1.4) * u * 5 * on, r = -d * (1.05 + .1 * sin(m * 12)), c = "120,206,150"; limb(W0 + d * u * 112, k.H * .98, W0 + d * u * 86, k.H * .84, x, y, u * 20, c); busy(x, y, u * 36, r, d < 0 ? 1 : -1, SKIN, m * 21 + d); cuff(x, y, r, u * 36, c); }
      const s0 = on * (.7 + .3 * sin(m * 14)); if (s0 > .05) { for (const d of [-1, 1]) rays(f.x + d * f.a * 1.5, f.y - f.b * .1, u * 30, u * (34 + 4 * s0), 3, k.rgb(C.gold, on), u * 1.4, d < 0 ? -PI + .5 : -.5 - .56, .56);
        k.at(f.mx, f.my - u * 5, f.rot, 1, () => { const w = u * 11, h = u * (8 + 3 * s0) * on; ctx.beginPath(); ctx.moveTo(-w, 0); ctx.quadraticCurveTo(0, u * 2, w, 0); ctx.bezierCurveTo(w * .9, h * 1.35, -w * .9, h * 1.35, -w, 0); ctx.closePath(); k.fill("rgb(120,24,58)"); ctx.save(); ctx.clip(); k.oval(0, h * 1.02, w * .6, h * .42); k.fill(k.rgb(C.pink)); ctx.restore(); }); } } });

  // cheeks: «خدود»: two hands pinch her rosy cheeks and pull them out like rubber; let go, and they wobble back
  /** a hand from the side whose thumb and finger pinch at 0, 0 (s = its length), coming from the right (d = 1) */
  const pinch = (x, y, s, rot, d, c) => k.at(x, y, rot, [s * d / 100, s / 100], () => { const e = k.rgb(k.shade(c, .5)), g = ctx.createRadialGradient(55, -14, 4, 66, 6, 70); g.addColorStop(0, k.rgb(k.light(c, .5))); g.addColorStop(.6, k.rgb(c)); g.addColorStop(1, k.rgb(k.shade(c, .3)));
    const F = (q, w) => { k.shape(q, true); k.line(e, w); k.shape(q, true); k.line(g, w - 5); };
    F([[78, -26], [58, -47], [34, -46]], 20); F([[74, -22], [50, -38], [24, -34]], 20); k.box(40, -32, 66, 62, 26); k.fill(g); F([[60, 18], [34, 25], [4, 11]], 20); F([[66, -16], [32, -26], [3, -10]], 20); });
  M.add("cheeks", "خدود", { dur: 4700,
    start(o, k) { k.mood("happy", 950); o.on(1060, () => k.pose({ h: .62, w: 1.18, bot: .16, lid: .06 }, 1750)); o.on(2850, () => { k.pose({ h: .9, w: 1.12, sq: .3, y: -.12 }, 520); k.shake(); }); o.on(3400, () => k.mood("joy", 1050)); },
    draw(o, t, ms, k) { const u = k.u, inn = k.ease(seg(t, .05, .2)), pull = k.inOut(seg(t, .24, .4)) * (1 + .06 * sin(ms / 45) + .16 * k.bump(seg(t, .48, .58))), go = seg(t, .61, .9), str = go > 0 ? Math.exp(-5.5 * go) * cos(go * 30) : pull, hold = go > 0 ? 0 : pull; k.body({ sx: 1 - .1 * show(t, 0, .1, .88, .98) + .08 * str, sy: 1 - .1 * show(t, 0, .1, .88, .98) - .06 * str, y: -.07 * show(t, 0, .1, .88, .98) });
      const f = k.f, pop = k.back(seg(t, .01, .1)) * (1 - k.inOut(seg(t, .88, .97))), R = u * 9.5 * pop, y = f.y + u * 25, g = Math.max(0, inn - k.ease(seg(t, .615, .74))) * 1;
      const mw = u * (11 + 13 * Math.max(0, str)) * pop; if (mw > 1) { k.curve(f.mx - mw / 2, y + u * 5, f.mx, y + u * (5 + 6 * (1 - .8 * Math.max(0, str))), f.mx + mw / 2, y + u * 5); k.line(k.rgb(k.her()), u * 1.5 * pop); }
      for (const d of [-1, 1]) { const x = f.x + d * u * 26, L = str * u * 21, n = Math.max(0, str), p = []; if (R < 1) continue;
        for (let i = 0; i < 16; i++) { const a = i * k.TAU / 16, c = Math.max(0, cos(a)), z = Math.pow(c, 1.15); p.push([x + d * (cos(a) * R + z * L), y + sin(a) * R * (1 - .42 * n * Math.min(1, c * 1.5))]); }
        k.shape(p); k.fill(k.ball(x + L * d * .4, y, R + Math.abs(L) * .5, C.rose)); k.oval(x - R * .3, y - R * .42, R * .26, R * .16, -.5); k.fill("rgba(255,255,255,.6)");
        if (g > .001) { const s = u * 34, px = x + d * (R * .72 + L + (1 - g) * u * 60), py = y - (go > 0 ? u * 14 * (1 - g) : 0) + (go > 0 ? 0 : (1 - g) * u * 12); limb(px + d * u * 70, py + u * 26, px + d * u * 46, py + u * 7, px + d * s * 1.04, py + s * .06, s * .56, "120,206,150"); pinch(px, py, s, d * .06, d, SKIN); cuff(px + d * s * 1.02, py + s * .06, PI / 2 + d * .12, s * .9, "120,206,150"); } }
      const w = seg(t, .62, .76); if (w > 0 && w < 1) for (const d of [-1, 1]) rays(f.x + d * u * 27, y, u * (14 + 8 * w), u * (18 + 12 * w), 3, k.rgb(C.white, 1 - w), u * 1.2, d < 0 ? PI - .6 : -.6, 1.2); } });

  // salute: «تمام يا فندم»: a soldier's cap drops on her head, a hand snaps to her brow, she stands straight and serious… and winks
  M.add("salute", "تمام يا فندم", { dur: 4600,
    start(o, k) { o.c = k.her(); k.look(0, -.8, 500); k.mood("curious", 700); o.on(720, () => { k.blink(); k.look(0, 0, 3000); k.pose({ lid: .16, h: .92, sq: .5 }, 2050); }); o.on(2800, () => k.pose({ L: { h: .16, w: 1.04, happy: .3 }, R: { lid: .1, h: .96 } }, 800)); o.on(3620, () => k.mood("happy", 900)); },
    draw(o, t, ms, k) { const u = k.u, low = show(t, 0, .12, .86, .98), land = k.fall(seg(t, .03, .21)), off = k.inOut(seg(t, .85, .97)), snap = k.back(seg(t, .27, .35)), down = k.inOut(seg(t, .77, .87)), arm = snap * (1 - down), hit = k.bump(seg(t, .1, .17)), jerk = k.bump(seg(t, .33, .4)); k.body({ y: .085 * low + .02 * hit - .015 * jerk, s: 1 - .06 * low, sy: (1 - .06 * low) * (1 - .05 * hit + .04 * jerk), sx: 1 - .06 * low });
      const f = k.f, cy = f.y - u * 16.5 - (1 - land) * k.H * .7 - off * k.H * .75, G = "112,146,92", v = show(t, .33, .36, .42, .5);
      k.at(f.x, cy, f.rot + (1 - land) * .2, 1.12, () => { k.shape([[-25, -4], [-31, -13], [-33, -19], [-22, -24], [0, -28], [22, -24], [33, -19], [31, -13], [25, -4], [0, -7]].map((q) => [q[0] * u, q[1] * u])); k.fill(k.down(-28 * u, -4 * u, k.light(G, .3), k.shade(G, .15))); k.line(k.rgb(k.shade(G, .42)), u * .7);
        ctx.beginPath(); ctx.moveTo(-26 * u, -9 * u); ctx.quadraticCurveTo(0, -13 * u, 26 * u, -9 * u); ctx.lineTo(26 * u, 0); ctx.quadraticCurveTo(0, -3 * u, -26 * u, 0); ctx.closePath(); k.fill(k.rgb(k.shade(G, .52))); k.curve(-26 * u, -1.6 * u, 0, -4.6 * u, 26 * u, -1.6 * u); k.line(k.rgb(C.gold), u * 1.3);
        ctx.beginPath(); ctx.moveTo(-26 * u, -.6 * u); ctx.quadraticCurveTo(0, -3.6 * u, 26 * u, -.6 * u); ctx.quadraticCurveTo(19 * u, 7.5 * u, 0, 7.5 * u); ctx.quadraticCurveTo(-19 * u, 7.5 * u, -26 * u, -.6 * u); ctx.closePath(); k.fill(k.down(-3 * u, 8 * u, "92,102,132", "34,38,56")); k.line("rgb(120,130,160)", u * .5); k.curve(-15 * u, 2.4 * u, -6 * u, 4.4 * u, 2 * u, 4.4 * u); k.line("rgba(255,255,255,.4)", u * .9);
        k.oval(0, -15 * u, 6.4 * u); k.fill(k.ball(0, -15 * u, 6.4 * u, C.gold)); k.line(k.rgb(k.shade(C.gold, .4)), u * .5); k.star(0, -14.8 * u, 3.8 * u, k.rgb(C.white)); });
      if (arm > .001) { const s = u * 35, th = .55 + (1 - arm) * .5, tx = f.R.x + u * 12.5 + (1 - arm) * u * 30, ty = f.y - u * 10.5 + (1 - arm) * u * 80, x = tx + cos(th) * s * 1.02, y = ty + sin(th) * s * 1.02; limb(x - u * 6, y + u * 74, x + u * 20, y + u * 34, x, y, s * .62, G); flat(x, y, s, PI + th, -1, o.c); cuff(x, y, th - PI / 2, s * .92, G);
        if (v > 0) rays(tx - u * 1, ty, u * 7, u * 12, 3, k.rgb(C.white, v), u * 1.2, -PI + .5, 1.1); }
      const sm = show(t, .6, .66, .82, .9); if (sm > .02) k.smile(u * 12 * sm, .5, k.her(), u * 1.4); } });

  // cryflood: «عياط»: she cries a sea, a yellow duck sails by and she forgets why she cried; the water runs out and she smiles
  M.add("cryflood", "عياط", { dur: 5500,
    start(o, k) { k.mood("sad", 2950); k.look(0, .5, 2400); o.on(2500, () => k.look(.9, .4, 700)); o.on(3000, () => { k.mood("surprised", 900); k.look(.3, .5, 700); }); o.on(3700, () => k.look(-.5, .6, 700)); o.on(3920, () => k.mood("happy", 700)); o.on(4650, () => { k.look(0, 0, 500); k.mood("joy", 750); }); },
    draw(o, t, ms, k) { const u = k.u, lev = k.inOut(seg(t, .1, .5)) * (1 - k.inOut(seg(t, .72, .9))), on = show(t, 0, .1, .85, .97); k.body({ y: -.075 * on + sin(ms / 420) * .012 * lev, rot: sin(ms / 640) * .045 * lev, x: t < .5 ? sin(ms / 60) * .004 * on : 0 });
      const f = k.f, H = k.H, top = H + u * 5 - lev * u * 34, wave = (x, p, a) => top + sin(x / (u * 11) + p) * a + sin(x / (u * 5.5) - p * 1.4) * a * .35, A = u * (1.1 + 1 * lev);
      const sea = (p, dy, style) => { ctx.beginPath(); ctx.moveTo(0, H + 9); for (let x = 0; x <= k.W + u * 4; x += u * 4) ctx.lineTo(x, wave(x, p, A) + dy); ctx.lineTo(k.W + u * 4, H + 9); ctx.closePath(); k.fill(style); };
      if (lev > .004) sea(ms / 330 + 2, -u * 2.6, k.rgb(k.shade(C.sky, .25)));
      const cry = 1 - seg(t, .5, .55); if (cry > 0 && t > .03) { for (const e of [f.L, f.R]) { const y0 = e.y + e.b * .78, y1 = Math.min(H + u * 6, top + u * 2); k.glow(e.x, y0, u * 11, C.sky, .5);
          for (let i = 0; i < 4; i++) { const a = ms / 860 + i / 4 + (e.side > 0 ? .13 : 0), q = a % 1; if (a < 1 && a - q === 0 && ms / 860 + i / 4 < .3) continue; const y = y0 + (y1 - y0) * q * q, sz = u * (3.6 + 3.4 * k.ease(q * 3)); if (q > .02) { const x = e.x + e.side * u * (i % 2 ? 6.5 : -5) ; k.drop(x, y, sz, k.rgb(i % 2 ? C.sky : k.light(C.sky, .35)), 0); k.oval(x - sz * .22, y + sz * .3, sz * .12, sz * .2, .3); k.fill("rgba(255,255,255,.8)"); }
            if (q < .3 && lev > .05) { k.oval(e.x + e.side * u * (i % 2 ? 6.5 : -5), top, u * (3 + 22 * q), u * (.8 + 4 * q)); k.line(k.rgb(C.white, .8 - q * 2.6), u * .8); } } } }
      const dk = seg(t, .4, .84); if (dk > 0 && lev > .01) { const x = k.lerp(k.W + u * 16, k.W * .27, 1 - Math.pow(1 - dk, 1.5)), tilt = (wave(x + u * 5, ms / 330, A) - wave(x - u * 5, ms / 330, A)) / (u * 10) + sin(ms / 260) * .06 + seg(t, .76, .9) * -.35, Y = C.gold;
        k.at(x, wave(x, ms / 330, A) - u * 4.6, tilt, u, () => { k.shape([[-9, 3], [-11, -2], [-6, -4], [0, -4], [6, -4], [13, -9], [12.5, 0], [7, 6], [-3, 7]]); k.fill(k.ball(0, -1, 13, Y)); k.oval(-5.5, -10, 7.4, 7.2); k.fill(k.ball(-5.5, -10, 7.4, Y)); k.oval(-13.6, -8.6, 3.8, 1.9, -.12); k.fill(k.rgb(C.orange)); k.oval(-13, -7.2, 2.8, 1.2, .1); k.fill(k.rgb(k.shade(C.orange, .25))); k.oval(-7.6, -11.6, 1.25, 1.6); k.fill(k.rgb(C.dark)); k.oval(-8, -12.1, .45); k.fill("#fff"); k.shape([[0, -2], [5, -4.4], [9.6, -3.4], [7, 1.4], [2, 2]]); k.fill(k.rgb(k.shade(Y, .16))); }); }
      if (lev > .004) { sea(ms / 330, 0, k.down(top, H, C.sky, C.blue)); ctx.beginPath(); for (let x = 0; x <= k.W + u * 4; x += u * 4) ctx.lineTo(x, wave(x, ms / 330, A) + u * .8); k.line(k.rgb(C.white, .65), u * 1);
        for (let i = 0; i < 6; i++) { const q = (ms / 1900 + i * .37) % 1, bx = k.W * (.08 + i * .17), by = H - q * (H - top - u * 3); if (by > top + u * 3) { k.oval(bx + sin(q * 9 + i) * u, by, u * (1 + i % 3 * .5)); k.line(k.rgb(C.white, .5), u * .5); } } } } });

  // steam: «متعصبة»: she goes red, shakes, steam shoots out of both sides like a kettle; one last puff from her mouth, and she is calm again
  M.add("steam", "متعصبة", { dur: 4700,
    start(o, k) { k.mood("angry", 800); o.on(800, () => k.mood("furious", 2150)); o.on(2950, () => k.pose({ happy: .55, h: .7, lid: .1 }, 1000)); o.on(3980, () => k.mood("pleased", 600)); },
    draw(o, t, ms, k) { const u = k.u, hot = k.inOut(seg(t, .04, .3)) * (1 - seg(t, .58, .64)), jet = seg(t, .19, .25) * (1 - seg(t, .56, .62)), out = k.bump(seg(t, .62, .8)), m = ms / 1000; k.body({ x: sin(m * 62) * .008 * hot, rot: sin(m * 47) * .012 * hot, y: -.05 * show(t, 0, .1, .86, .97) - .012 * hot * Math.abs(sin(m * 19)), s: 1 - .15 * show(t, 0, .1, .86, .97) + .04 * hot });
      const f = k.f, ex = f.x, ey = f.y - u * 4, W1 = "236,242,252"; if (hot > .02) k.glow(f.x, f.y, u * 62, C.red, .2 * hot);
      for (const d of [-1, 1]) for (let i = 12; i >= 0; i--) { const b = 850 + i * 145 + (i % 2) * 40, q = seg(ms, b, b + 820); if (q <= 0 || q >= 1) continue; const g = k.ease(q), x = ex + d * (u * 39 + g * u * 33), y = ey - u * 5 * q - u * 15 * q * q + sin(i * 2.4) * u * 5 * g, w = u * (5 + 19 * g) * (1 - .4 * seg(q, .7, 1)), a = 1 - seg(q, .6, 1); k.cloud(x, y + w * .05, w, k.rgb(k.mix(W1, C.blue, .35), a)); k.cloud(x, y, w * .93, k.rgb(W1, a)); }
      if (jet > .02) for (const d of [-1, 1]) rays(ex + d * u * 35, ey, u * (14 + 2 * sin(m * 40)), u * (22 + 3 * sin(m * 40)), 2, k.rgb(C.coral, jet), u * 1.5, d > 0 ? -.85 : PI - .85, 1.7);
      if (hot > .05) { const w = u * 9 * hot, y = f.my + u * 1; ctx.beginPath(); for (let i = 0; i <= 6; i++) ctx.lineTo(f.mx - w + i * w / 3, y + (i % 2 ? -1 : 1) * u * 1.3 * hot); k.line(k.rgb(C.red), u * 1.6 * hot); }
      if (out > .03) { k.oval(f.mx, f.my, u * 4 * out, u * 4.6 * out); k.fill(k.rgb("16,60,66")); k.line(k.rgb(k.her()), u * 1.3); }
      const q = seg(t, .66, .93); if (q > 0 && q < 1) { const g = k.ease(q), w = u * (6 + 30 * g), x = f.mx + u * 34 * g, y = f.my + u * (3 + 5 * g - 12 * q * q), a = 1 - seg(q, .6, 1); k.cloud(x, y + w * .05, w, k.rgb(k.mix(W1, C.blue, .35), a)); k.cloud(x, y, w * .93, k.rgb(W1, a)); k.cloud(x - u * 13 * g, y + u * 3, w * .4, k.rgb(W1, a)); }
      const sm = show(t, .84, .88, .93, .985); if (sm > .02) k.smile(u * 13 * sm, .5, k.her(), u * 1.4 * sm); } });

  // idea: «فكرة»: she thinks: a cloud with two turning gears; they spin faster, and a light bulb jumps up shining
  const gear = (x, y, r, n, rot, c, hole) => { ctx.beginPath(); for (let i = 0; i < n; i++) { const a = rot + i * k.TAU / n, h = PI / n; for (const [d, q] of [[-.62, .78], [-.4, 1.04], [.4, 1.04], [.62, .78]]) ctx.lineTo(x + cos(a + d * h) * r * q, y + sin(a + d * h) * r * q); } ctx.closePath(); k.fill(k.ball(x, y, r, c)); k.line(k.rgb(k.shade(c, .4)), r * .07); k.oval(x, y, r * .3); k.fill(k.rgb(hole)); k.line(k.rgb(k.shade(c, .4)), r * .07); };
  M.add("idea", "فكرة", { dur: 5000,
    start(o, k) { k.look(.75, -.7, 2500); k.mood("thinking", 2600); o.on(2640, () => { k.mood("awe", 950); k.look(.55, -.4, 900); k.bounce(); }); o.on(3620, () => k.mood("joy", 1100)); },
    draw(o, t, ms, k) { const u = k.u, side = show(t, 0, .13, .86, .98); k.body({ x: -.34 * side, y: .17 * side, s: 1 - .31 * side, rot: sin(ms / 700) * .02 * side });
      const f = k.f, x = k.W * .755, y = k.H * .3 + sin(ms / 520) * u * .8, gone = k.inOut(seg(t, .85, .95)), P = (a, b) => k.back(seg(t, a, b)) * (1 - gone), CL = "228,234,252", sh = k.mix(CL, C.blue, .38), sx = f.R.x + f.a + u * 2.5, sy = f.y - u * 11;
      [[.04, .1, 0, 2.3], [.08, .14, .36, 3.2], [.12, .18, .8, 4.2]].forEach((b, i) => { const s = P(b[0], b[1]) * u * b[3], bx = k.lerp(sx, x - u * 24.5, b[2]), by = k.lerp(sy, y + u * 13.5, b[2]) + sin(ms / 400 + i) * u * .6; if (s > .5) { k.oval(bx, by, s); k.fill(k.ball(bx, by, s, CL)); } });
      const w = P(.15, .27) * u * 64 * (1 + .05 * k.bump(seg(t, .52, .62))); if (w > 1) { k.cloud(x, y + u * 1.6, w, k.rgb(sh)); k.cloud(x, y, w * .97, k.rgb(CL)); }
      const gr = k.back(seg(t, .23, .32)) * (1 - k.ease(seg(t, .5, .545))), a = ms / 620 + Math.pow(seg(t, .3, .54), 3) * 14; if (gr > .01) k.at(x, y + u * 1, 0, gr, () => { gear(-u * 8, u * 1.4, u * 10.5, 10, a, C.orange, CL); gear(u * 9.4, -u * 4.6, u * 7.8, 8, -a * 10 / 8 + .22, C.blue, CL); });
      const b = k.back(seg(t, .535, .62)) * (1 - gone), lit = seg(t, .59, .62) * (1 - gone); if (b > .01) { const by = y - u * 1.5, r = u * 11, pu = 1 + .04 * sin(ms / 130);
        if (lit > 0) { k.glow(x, by, u * 48, C.gold, .55 * lit); k.at(x, by, 0, 1, () => rays(0, 0, u * 16.5, u * (21.5 + 1.8 * sin(ms / 120)), 9, k.rgb(C.orange, lit), u * 2, PI - .35, PI + .7)); }
        k.at(x, by, sin(ms / 210) * .05, b * pu, () => { k.box(-u * 4.6, u * 9, u * 9.2, u * 8.4, u * 2.4); k.fill(k.down(u * 9, u * 17, "190,200,222", "110,120,150")); for (const q of [11.6, 14]) { k.curve(-u * 4.4, q * u, 0, (q + .8) * u, u * 4.4, q * u); k.line("rgb(92,102,130)", u * .8); }
          k.shape([[-11, -1], [-9.4, -7.4], [0, -12], [9.4, -7.4], [11, -1], [8, 5.4], [5, 10], [0, 10.8], [-5, 10], [-8, 5.4]].map((q) => [q[0] * u, q[1] * u])); k.fill(k.ball(0, -u * 1, r * 1.15, k.mix("170,186,214", C.gold, lit))); k.line(k.rgb(k.shade(C.gold, .32)), u * .7);
          k.poly([[-3.6, 9], [-4, 1], [-1.6, 3.4], [0, 1], [1.6, 3.4], [4, 1], [3.6, 9]].map((q) => [q[0] * u, q[1] * u]), false); k.line(k.rgb(k.mix(C.grey, C.orange, lit)), u * 1); k.oval(-u * 5, -u * 5.6, u * 1.7, u * 2.8, .6); k.fill("rgba(255,255,255,.85)"); }); }
      const sm = show(t, .73, .78, .9, .97); if (sm > .02) k.smile(u * 13 * sm, .55, k.her(), u * 1.4); } });
})(typeof window === "undefined" ? globalThis : window);
