// Farida build 108: the moves of the nights (he said, Dec 23: «و مهم جدا يوميا تتعلم اشكال و حركات جديده»): three newly drawn ones at least every night go here (GROWTH.md's rule), each with its
// words in moves-say.js and its sounds in sfx-cues.js. Drawn with moves.js's box of tools like moves-animals.js: 0, 0 = between her eyes, 1 = one k.u at her full size, her eyes at ±24, her mouth at y 32.
(function (W) {
  "use strict";
  const M = W.FaridaMoves; if (!M) return;
  const k = M.k, ctx = k.ctx, C = k.C, sin = Math.sin, cos = Math.cos, PI = Math.PI, TAU = PI * 2;
  let vis = 1;
  const me = (fn) => { const f = k.f; if (vis > 0 && f.s > .01) k.at(f.x, f.y, f.rot, k.u * f.s, fn, vis); };
  /** she makes room: smaller, moved, and all back before the end */
  const stay = (t, s, p) => { const h = k.inOut(k.seg(t, 0, .07)) * (1 - k.inOut(k.seg(t, .92, .99))); p = p || {}; vis = k.seg(t, .025, .05) * (1 - k.seg(t, .93, .958)); k.body({ s: k.lerp(1, s * (p.s == null ? 1 : p.s), h), x: (p.x || 0) * h, y: (p.y || 0) * h, rot: (p.rot || 0) * h, a: p.a == null ? 1 : k.lerp(1, p.a, h), oy: p.oy }); return h; };
  const pop = (t, a, b, c, d) => k.back(k.seg(t, a, b)) * (1 - k.inOut(k.seg(t, c == null ? .91 : c, d == null ? .985 : d))), span = (t, a, b, c, d) => k.inOut(k.seg(t, a, b)) * (1 - k.inOut(k.seg(t, c, d)));
  const cut = (path) => { ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = "destination-out"; path(); ctx.fillStyle = "#000"; ctx.fill(); ctx.restore(); }, visor = (w, h, y) => cut(() => k.box(-w, -h + (y || 0), w * 2, h * 2, 21));
  const cheeks = (x, y, r, a) => { for (const s of [-1, 1]) { k.oval(s * x, y, r, r * .66); k.fill(k.rgb(C.rose || "255,130,150", a)); } };

  // turtle: she comes out of her shell slowly, a noise frightens her: in she goes, two eyes blink in the dark; she looks out with a tilt of her head: nobody? out again, and laughs at herself
  const G1 = "120,206,112", G2 = "62,150,96", SH = "176,122,70", SH2 = "116,74,42";
  M.add("turtle", "سلحفاة", { dur: 6200,
    start(o, k) { k.mood("sleepy", 900); o.on(1000, () => k.mood("happy", 1000)); o.on(2000, () => k.mood("scared", 700)); o.on(3700, () => { k.mood("curious", 900); k.look(-.8, 0, 420); }); o.on(4150, () => k.look(.8, 0, 420)); o.on(4650, () => { k.mood("giggle", 1100); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, X = k.W / 2, Y = k.H * .88, q = pop(t, .02, .12), hid = span(t, .33, .365, .58, .68), out = k.inOut(k.seg(t, .1, .22)) * (1 - hid), up = 1 + sin(ms / 420) * .012;
      stay(t, .47, { s: Math.max(.02, out), y: .15 + (1 - out) * .05, a: out < .12 ? 0 : 1, rot: .06 * sin(ms / 520) * out + .16 * span(t, .62, .66, .7, .74) });
      k.at(X, Y, hid * .02 * sin(ms / 30) * k.seg(t, .33, .36) * (1 - k.seg(t, .37, .46)), [u * q, u * q * up], () => {
        for (const s of [-1, 1]) { k.oval(s * 36, -4, 15, 10, s * .18); k.fill(k.ball(s * 36, -4, 16, G1)); for (const i of [-1, 0, 1]) { k.oval(s * 36 + i * 7, 3, 3, 2.4); k.fill(k.rgb("240,250,220")); } }
        ctx.beginPath(); ctx.moveTo(-60, -6); ctx.bezierCurveTo(-62, -52, -34, -76, 0, -76); ctx.bezierCurveTo(34, -76, 62, -52, 60, -6); ctx.quadraticCurveTo(0, 8, -60, -6); ctx.closePath(); k.fill(k.ball(-6, -44, 66, SH)); k.line(k.rgb(SH2), 2.4);
        ctx.save(); ctx.clip(); for (const [x, y, r] of [[0, -72, 15], [-33, -60, 13], [33, -60, 13], [-54, -34, 12], [54, -34, 12]]) { k.poly([0, 1, 2, 3, 4, 5].map((i) => [x + cos(i * TAU / 6) * r, y + sin(i * TAU / 6) * r * .86])); k.fill(k.rgb("214,164,96", .85)); k.line(k.rgb(SH2), 1.8); } ctx.restore();
        k.oval(0, -28, 33, 27); k.fill(k.rgb("44,30,24")); k.line(k.rgb(SH2), 3);
        if (hid > .7) { const b = Math.abs(sin(ms / 330)) > .16 ? 1 : .12, sh = sin(ms / 240) * 3; for (const s of [-1, 1]) { k.oval(s * 8 + sh, -29, 4.6, 5.6 * b); k.fill(k.rgb("250,240,170")); k.oval(s * 8 + sh * 1.3, -29, 2, 3 * b); k.fill(k.rgb("30,26,22")); } }
        if (hid > .5) for (const s of [-1, 1]) for (const i of [0, 1]) { const w = k.seg(t, .335, .43); if (w < 1) { k.arc(s * 66, -52 + i * 26, 8 + w * 9, s < 0 ? PI - .6 : -.6, s < 0 ? PI + .6 : .6); k.line(k.rgb(C.gold, 1 - w), 2.4); } }
      });
      if (out > .12) me(() => { k.shape([[-22, 40], [22, 40], [25, 64], [-25, 64]]); k.fill(k.rgb(G2)); k.oval(0, 4, 54, 47); k.fill(k.ball(0, -4, 58, G1)); visor(44, 25); cheeks(41, 30, 7, .7); for (const s of [-1, 1]) { k.oval(s * 5, 28, 1.5, 2); k.fill(k.rgb(G2)); } k.curve(-14, 34, 0, 34 + 9 * (1 - k.seg(t, .3, .34)) + 9 * k.seg(t, .72, .78), 14, 34); k.line(k.rgb("34,96,62"), 3); });
    } });

  // penguin: she waddles in over the ice, slips, slides on her tummy with a spray of snow, stands up and flaps, very proud
  const NAVY = "44,56,92", ICE = "206,236,255", BEAK = "255,168,56";
  M.add("penguin", "بطريق", { dur: 6000,
    start(o, k) { k.mood("happy", 2300); o.on(2430, () => k.mood("surprised", 500)); o.on(2950, () => k.mood("excited", 1000)); o.on(3980, () => { k.mood("dizzy", 420); }); o.on(4420, () => { k.mood("joy", 1100); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, H = k.H, W0 = k.W, q = pop(t, .02, .1), walk = k.seg(t, .04, .4), go = 1 - k.seg(t, .38, .41), step = sin(ms / 155), sl = k.ease(k.seg(t, .42, .66)), lie = span(t, .405, .45, .65, .72), ice = span(t, 0, .08, .92, .985), back = k.inOut(k.seg(t, .84, .92));
      const x = k.lerp(k.lerp(-.42, -.24, walk), .34, sl), gy = H * .86; stay(t, .46, { x: x * (1 - back), y: .06 + .13 * lie - Math.abs(step) * .018 * go * (walk > 0 ? 1 : 0), rot: step * .1 * go * k.seg(t, .04, .08) + 1.32 * lie + .06 * sin(ms / 70) * span(t, .74, .78, .86, .9) });
      if (ice > 0) { const top = gy + (1 - ice) * u * 20; ctx.beginPath(); ctx.moveTo(0, top); ctx.quadraticCurveTo(W0 / 2, top - u * 3, W0, top); ctx.lineTo(W0, H); ctx.lineTo(0, H); ctx.closePath(); k.fill(k.down(top, H, ICE, "120,176,226")); for (const [a, b] of [[.1, .3], [.5, .72], [.82, .95]]) { ctx.beginPath(); ctx.moveTo(a * W0, top + u * 5); ctx.lineTo(b * W0, top + u * 4.4); k.line(k.rgb(C.white, .6), u * .7); } }
      if (sl > 0 && sl < 1) for (let i = 0; i < 9; i++) { const z = (ms / 520 + i / 9) % 1; k.oval(k.f.x - u * (18 + z * 40), gy - u * (2 + sin(z * PI) * (6 + i % 3 * 4)), u * (1.5 - z), null); k.fill(k.rgb(C.white, (1 - z) * .9)); }
      const flap = span(t, .74, .77, .87, .9) * sin(ms / 60), wing = (s) => k.at(s * 50, 22, s * (-.28 - .55 * lie - .75 * Math.abs(flap) - .1 * step * go), 1, () => { k.shape([[-8, -10], [6, -8], [11, 24], [2, 46], [-7, 26]].map((p) => [p[0] * s, p[1]])); k.fill(k.rgb(k.shade(NAVY, .12))); });
      me(() => k.at(0, 0, 0, q, () => {
        for (const s of [-1, 1]) { k.oval(s * 20, 98 - (s * step > 0 ? 5 : 0) * go, 15, 7); k.fill(k.rgb(BEAK)); }
        wing(-1); wing(1); k.shape([[-46, 0], [-34, -40], [0, -52], [34, -40], [46, 0], [54, 50], [38, 92], [0, 100], [-38, 92], [-54, 50]]); k.fill(k.ball(-8, 10, 96, NAVY));
        k.shape([[0, 20], [30, 26], [40, 56], [28, 88], [0, 94], [-28, 88], [-40, 56], [-30, 26]]); k.fill(k.rgb("250,250,255")); ctx.beginPath(); ctx.ellipse(-21, 0, 27, 29, 0, 0, TAU); ctx.ellipse(21, 0, 27, 29, 0, 0, TAU); k.fill(k.rgb("250,250,255"));
        for (const s of [-1, 1]) cut(() => k.box(s * 24 - 19, -23.5, 38, 47, 14)); cheeks(40, 30, 6.5, .7);
        k.shape([[-12, 29], [0, 23], [12, 29], [0, 43 + 4 * Math.abs(sin(ms / 130)) * span(t, .24, .26, .36, .38)]]); k.fill(k.down(23, 44, k.light(BEAK, .3), BEAK));
        k.shape([[-34, 40], [0, 50], [34, 40], [36, 50], [0, 61], [-36, 50]]); k.fill(k.rgb(C.red)); k.at(24, 50, .15 + .1 * sin(ms / 200) - .8 * lie, 1, () => { k.box(-6, 0, 12, 28, 3); k.fill(k.rgb(C.red)); k.box(-6, 19, 12, 4, 0); k.fill(k.rgb(C.white)); });
      }));
    } });

  // dragon: a small green dragon who wants to breathe fire: a deep breath … a tiny puff of smoke. Again, deeper … bubbles! She likes them better
  const D1 = "110,204,150", D2 = "56,142,104", HORN = "255,226,168", BUB = ["120,220,255", "255,150,210", "190,160,255", "160,240,180", "255,220,130"];
  M.add("dragon", "تنينة", { dur: 6600,
    start(o, k) { k.mood("furious", 1100); o.on(1200, () => k.pose({ lid: .25, bot: .25, h: .9 }, 620)); o.on(1850, () => k.mood("surprised", 480)); o.on(2350, () => k.mood("disappointed", 620)); o.on(3000, () => k.pose({ lid: .4, bot: .35, h: .85 }, 680)); o.on(3700, () => k.mood("surprised", 800)); o.on(4500, () => { k.mood("joy", 1900); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, q = pop(t, .02, .1), in1 = span(t, .18, .27, .275, .29), in2 = span(t, .45, .545, .555, .57), puff = k.seg(t, .28, .4), blow = span(t, .56, .58, .82, .86), br = in1 * .6 + in2;
      stay(t, .55, { y: .0, rot: .04 * sin(ms / 500) - .06 * br, s: 1 + .1 * br - .03 * blow });
      me(() => k.at(0, 0, 0, q, () => {
        for (const s of [-1, 1]) k.at(s * 50, -2, s * (.12 * sin(ms / 260) + .2 * br), [s, 1], () => { k.shape([[-4, -10], [18, -34], [34, -30], [30, -14], [38, -2], [24, 4], [22, 16], [-2, 14]]); k.fill(k.down(-34, 16, k.light(D1, .25), D2)); k.line(k.rgb(D2), 1.6); });
        for (const s of [-1, 1]) { k.shape([[s * 14, -40], [s * 17, -58], [s * 30, -74], [s * 33, -52], [s * 32, -34]]); k.fill(k.down(-74, -36, HORN, "226,172,96")); }
        for (const [y, w] of [[-62, 7], [-50, 9]]) { k.poly([[-w, y + 14], [0, y - 4], [w, y + 14]]); k.fill(k.rgb("255,150,90")); }
        k.shape([[-52, -4], [-40, -40], [0, -50], [40, -40], [52, -4], [50, 26], [40, 54], [0, 64], [-40, 54], [-50, 26]]); k.fill(k.ball(-8, -4, 68, D1)); visor(44, 25);
        k.oval(0, 42, 34, 19 + 3 * br); k.fill(k.ball(-6, 38, 36, k.light(D1, .28))); for (const s of [-1, 1]) { k.oval(s * 10, 33, 3.2, 2.4 + br, s * .4); k.fill(k.rgb(D2)); }
        const op = Math.max(blow, .75 * k.bump(k.seg(t, .275, .33)), .22 * span(t, .05, .08, .13, .16)); if (op > .05) { k.oval(0, 50, 5 + 6 * op, 9 * op); k.fill(k.rgb("110,30,50")); } else { const g = k.seg(t, .84, .88) || (t < .2 ? .5 : 0); k.curve(-15, 48, 0, 48 + 10 * g - 5 * span(t, .35, .38, .44, .46), 15, 48); k.line(k.rgb(D2), 2.8); }
        cheeks(42, 26, 6, .55 + .4 * br);
      }));
      const f = k.f, mx = f.x, my = f.y + 50 * u * f.s;
      if (puff > 0 && puff < 1) for (const i of [0, 1, 2]) { const z = k.seg(puff, i * .1, .75 + i * .12); if (z > 0 && z < 1) { k.oval(mx + (i - 1) * u * 6 * z + sin(z * 6 + i) * u, my - z * u * (16 + i * 6), u * (2 + 4.5 * z)); k.fill(k.rgb("200,206,216", .75 * (1 - z))); } }
      if (t > .57) for (let i = 0; i < 16; i++) { const z = (ms - 3780 - i * 135) / 2100; if (z <= 0 || z >= 1 || t > .95) continue; const a = (i * 2.4) % TAU, r = u * (2.6 + (i * 7 % 5) * 1.15) * k.ease(k.seg(z, 0, .2)), x = mx + (cos(a) * 62 * k.ease(z) + sin(ms / 400 + i) * 2.5) * u, y = my + (4 - 58 * z * (.55 + (i % 4) * .16) + sin(a) * 12 * z) * u, c = BUB[i % 5];
        if (z > .9) { for (let j = 0; j < 6; j++) { const b = j * TAU / 6, d = r * (1 + (z - .9) * 8); ctx.beginPath(); ctx.moveTo(x + cos(b) * d, y + sin(b) * d); ctx.lineTo(x + cos(b) * d * 1.25, y + sin(b) * d * 1.25); k.line(k.rgb(c, 1 - (z - .9) * 10), u * .5); } continue; }
        k.oval(x, y, r); k.fill(k.rgb(c, .2)); k.line(k.rgb(c, .95), u * .5); k.arc(x, y, r * .68, PI * 1.05, PI * 1.5); k.line(k.rgb(C.white, .9), u * .5); }
    } });

  // ---- build 117
  // owl: at night on a branch, eyes wide; a rustle behind her: her head goes all the way round, slowly, and back with a whirl; a wink, and she fluffs up
  const OW = "150,106,72", OW2 = "98,66,46", OWL = "232,204,164";
  M.add("owl", "بومة", { dur: 6200,
    start(o, k) { k.mood("curious", 1500); o.on(1650, () => k.mood("surprised", 500)); o.on(2100, () => k.pose({ h: 1.04, w: 1 }, 2050)); o.on(4200, () => { k.mood("dizzy", 520); }); o.on(4800, () => k.mood("wink", 700)); o.on(5400, () => k.mood("happy", 700)); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .1), night = span(t, 0, .08, .92, .985), turn = k.inOut(k.seg(t, .34, .56)) - k.back(k.seg(t, .6, .675)), hoot = k.bump(k.seg(t, .1, .19)) + k.bump(k.seg(t, .195, .285)), fl = span(t, .86, .88, .91, .93);
      stay(t, .5, { y: -.06 - .012 * hoot, rot: turn * TAU, s: 1 + .03 * hoot }); const X = k.f.x, Y = H * .75;
      if (night > 0) { ctx.save(); ctx.globalAlpha *= night; k.oval(W0 * .84, H * .2, u * 13); k.fill(k.ball(W0 * .83, H * .18, u * 14, "255,240,190")); k.oval(W0 * .865, H * .175, u * 11); k.fill(k.rgb("0,0,0", .28)); for (const [a, b, i] of [[.1, .16, 0], [.2, .42, 1], [.31, .1, 2], [.72, .1, 3], [.93, .48, 4]]) { k.oval(a * W0, b * H, u * (.8 + .4 * sin(ms / 300 + i * 2))); k.fill(k.rgb(C.white, .9)); }
        ctx.beginPath(); ctx.moveTo(0, H * .93); ctx.quadraticCurveTo(W0 * .4, H * .87, W0 * .8, H * .91); ctx.quadraticCurveTo(W0 * .9, H * .92, W0, H * .88); ctx.lineCap = "round"; k.line(k.rgb("112,78,54"), u * 7); for (const [a, b, r] of [[.12, .885, -.5], [.24, .945, .7], [.88, .87, -.4]]) { k.oval(a * W0, b * H, u * 6, u * 2.8, r); k.fill(k.rgb("92,170,100")); } ctx.restore(); }
      // her body doesn't turn with her head
      k.at(X, Y, 0, [u * .56 * q, u * .56 * q * (1 + .02 * sin(ms / 380))], () => { for (const s of [-1, 1]) k.at(s * 44, -26, s * (-.12 - .7 * fl * Math.abs(sin(ms / 70))), [s, 1], () => { k.shape([[-6, -26], [14, -16], [20, 20], [6, 46], [-8, 26]]); k.fill(k.rgb(OW2)); });
        k.shape([[-44, -36], [0, -52], [44, -36], [50, 8], [30, 42], [0, 50], [-30, 42], [-50, 8]]); k.fill(k.ball(-8, -12, 66, OW)); k.oval(0, 8, 30, 34); k.fill(k.rgb(OWL)); for (const [y, n] of [[-10, 3], [4, 4], [18, 3]]) for (let i = 0; i < n; i++) { k.arc((i - (n - 1) / 2) * 13, y, 5, .2, PI - .2); k.line(k.rgb(OW, .8), 2.4); }
        for (const s of [-1, 1]) for (const i of [-1, 0, 1]) { k.oval(s * 17 + i * 6, 50, 3.4, 5.6); k.fill(k.rgb("255,176,70")); } });
      me(() => k.at(0, 0, 0, q, () => {
        for (const s of [-1, 1]) { k.shape([[s * 18, -36], [s * 46, -66], [s * 52, -18]]); k.fill(k.rgb(OW2)); }
        k.oval(0, 2, 58, 48); k.fill(k.ball(-10, -8, 66, OW)); for (const s of [-1, 1]) { k.oval(s * 24, 0, 28, 31); k.fill(k.rgb(OWL)); cut(() => k.box(s * 24 - 19.5, -24, 39, 48, 15)); }
        for (const s of [-1, 1]) { k.shape([[s * 3, -20], [s * 20, -36], [s * 46, -40], [s * 24, -27]]); k.fill(k.rgb(OW2)); }
        k.shape([[-8, 20], [0, 15], [8, 20], [0, 36 + 5 * hoot]]); k.fill(k.down(15, 40, "255,206,110", "238,150,50"));
      }));
      if (hoot > .02) for (const s of [-1, 1]) for (const i of [0, 1, 2]) { k.arc(X + s * u * 34, k.f.y + u * 6, u * (6 + i * 5), s < 0 ? PI - .55 : -.55, s < 0 ? PI + .55 : .55); ctx.lineCap = "round"; k.line(k.rgb(C.gold, hoot * (1 - i * .25)), u * 1.3); }
    } });

  // giraffe: she comes up from below, up and up; a leaf hangs high: she stretches, one bite … chews with her mouth round and round; and comes all the way down to say hello
  const GI = "255,206,110", GI2 = "190,112,54";
  M.add("giraffe", "زرافة", { dur: 6400,
    start(o, k) { k.mood("happy", 1100); o.on(1150, () => { k.mood("curious", 900); k.look(.2, -.9, 1100); }); o.on(2250, () => k.mood("excited", 500)); o.on(2800, () => k.pose({ happy: .55, h: .8 }, 1500)); o.on(4500, () => k.mood("surprised", 420)); o.on(4950, () => { k.mood("joy", 1000); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = k.seg(t, .02, .05), rise = k.inOut(k.seg(t, .06, .3)), reach = span(t, .3, .35, .39, .44), down = k.inOut(k.seg(t, .67, .76)), chew = span(t, .43, .46, .66, .69), bite = k.seg(t, .355, .365);
      const y = k.lerp(k.lerp(.26, -.16, rise) - .012 * reach, .1, down); stay(t, .4, { x: .06 * reach * (1 - down), y, rot: .07 * sin(ms / 420) * (1 - reach) + .16 * reach - .1 * span(t, .77, .81, .87, .91), s: 1 + .32 * down }); const f = k.f, S0 = u * f.s, bx = W0 * .5, by = H * 1.04;
      // the branch, high at the right
      const b = pop(t, .08, .17, .8, .88); if (b > 0) k.at(W0, 0, 0, u, () => { const L = -64 * b; ctx.beginPath(); ctx.moveTo(4, 4); ctx.quadraticCurveTo(L * .5, 2, L, 13); ctx.lineCap = "round"; k.line(k.rgb("122,84,54"), 4); for (const [x, r] of [[.3, -.5], [.52, .6], [.72, -.3], [.88, .7]]) { k.oval(L * x, 7 + 4 * x + 3 * sin(ms / 500 + x * 9), 7, 3.4, r); k.fill(k.rgb("92,184,104")); } });
      if (vis > 0) { const nx = f.x, ny = f.y + 34 * S0, mx = k.lerp(bx, nx, .35), w = u * 13 * k.lerp(1, 1.15, down); ctx.save(); ctx.globalAlpha *= vis; ctx.beginPath(); ctx.moveTo(bx - w * 1.5, by); ctx.quadraticCurveTo(mx - w * 1.1, (by + ny) / 2, nx - w * .75, ny); ctx.lineTo(nx + w * .75, ny); ctx.quadraticCurveTo(mx + w * 1.1, (by + ny) / 2, bx + w * 1.5, by); ctx.closePath(); k.fill(k.rgb(GI)); ctx.clip();
        for (let i = 0; i < 9; i++) { const z = i / 8.5, yy = by - u * 4 - i * u * 9.5, xx = k.lerp(bx, nx, z) + (i % 2 ? 1 : -1) * w * .5; if (yy < ny) break; k.poly([0, 1, 2, 3, 4].map((j) => [xx + cos(j * TAU / 5 + i) * w * .55, yy + sin(j * TAU / 5 + i) * w * .42])); k.fill(k.rgb(GI2)); } ctx.restore(); }
      me(() => k.at(0, 0, 0, q, () => {
        for (const s of [-1, 1]) { k.at(s * 50, -18, s * (.3 + .1 * sin(ms / 300)), 1, () => { k.oval(s * 12, 0, 18, 9); k.fill(k.rgb(GI)); k.oval(s * 12, 1, 11, 5); k.fill(k.rgb("255,176,150")); }); ctx.beginPath(); ctx.moveTo(s * 17, -36); ctx.lineTo(s * 20, -60); k.line(k.rgb(GI), 6); k.oval(s * 20, -63, 6.4); k.fill(k.rgb(GI2)); }
        k.shape([[-50, -6], [-38, -42], [0, -50], [38, -42], [50, -6], [42, 30], [30, 58], [0, 66], [-30, 58], [-42, 30]]); k.fill(k.ball(-8, -10, 72, GI)); for (const [x, y0, r] of [[-30, -34, 7], [2, -41, 7], [31, -33, 6]]) { k.oval(x, y0, r, r * .7); k.fill(k.rgb(GI2)); } visor(44, 25);
        const cx = 5 * sin(ms / 130) * chew, cy = 2.5 * cos(ms / 130) * chew; k.oval(cx * .5, 45 + cy * .5, 33, 20); k.fill(k.rgb("255,232,186")); for (const s of [-1, 1]) { k.oval(s * 11, 37, 3, 2.3, s * .4); k.fill(k.rgb(GI2)); }
        if (reach > .5 && !bite) { k.oval(0, 52, 8, 6); k.fill(k.rgb("150,60,50")); } else { k.curve(-14 + cx, 50 + cy, cx, 50 + cy + 8 * (1 - chew) + 2, 14 + cx, 50 + cy); k.line(k.rgb(GI2), 3); }
        if (bite && t < .62) { const z = k.seg(t, .44, .62); k.at(16 + cx, 52 + cy, .5 + .3 * sin(ms / 130), 1 - z, () => { k.oval(9, 0, 12, 5.4); k.fill(k.rgb("92,184,104")); k.curve(0, 0, 9, 0, 18, 0); k.line(k.rgb("56,136,74"), 1.4); }); }
        cheeks(43, 28, 6.5, .6);
      }));
    } });

  // kangaroo: hop, hop, hop; she stops: something moves in her pocket. A little one looks out, waves, she is so happy, and in it goes as she hops once more
  const KA = "214,146,98", KA2 = "158,96,62", KB = "250,218,182";
  M.add("kangaroo", "كنغر", { dur: 6400,
    start(o, k) { k.mood("excited", 2300); o.on(2500, () => { k.mood("curious", 700); k.look(0, 1, 800); }); o.on(3250, () => { k.mood("surprised", 500); k.look(0, 1, 500); }); o.on(3850, () => k.mood("love", 1300)); o.on(5250, () => { k.mood("joy", 800); }); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .08), n = k.seg(t, .06, .375) * 3, hop = n > 0 && n < 3 ? Math.abs(sin(n * PI)) : k.bump(k.seg(t, .835, .905)), go = k.lerp(-.3, 0, k.inOut(k.seg(t, .06, .375))), sq = n > 0 && n < 3 ? .1 * (1 - hop) : 0, peek = span(t, .47, .53, .8, .835), stir = span(t, .39, .41, .45, .47);
      stay(t, .4, { x: go, y: -.12 - .1 * hop, rot: .1 * hop * (t < .4 ? 1 : 0) + .02 * sin(ms / 300) }); const f = k.f, S0 = u * f.s, x = f.x, gy = H * .97;
      if (vis > 0) { ctx.save(); ctx.globalAlpha *= vis; k.oval(x, gy, u * (30 - 9 * hop), u * 2.4); k.fill(k.rgb("120,190,110", .5)); ctx.restore(); }
      if (vis > 0) k.at(x, f.y + 40 * S0, 0, [S0 * q, S0 * q * (1 - sq)], () => {
        k.curve(34, 62, 92, 92, 112, 46 + 10 * sin(ms / 260)); ctx.lineCap = "round"; k.line(k.rgb(KA2), 13); for (const s of [-1, 1]) { k.oval(s * 34, 92 - 6 * hop, 27, 9, s * .1); k.fill(k.rgb(KA2)); }
        k.shape([[-26, -4], [26, -4], [44, 40], [40, 84], [0, 94], [-40, 84], [-44, 40]]); k.fill(k.ball(-8, 34, 66, KA)); k.oval(0, 50, 29, 37); k.fill(k.rgb(KB));
        if (peek > 0) k.at(2 * sin(ms / 190), 60 - 27 * peek, .08 * sin(ms / 240), 1.2, () => { for (const s of [-1, 1]) { k.oval(s * 9, -19, 4.6, 11, s * .25); k.fill(k.rgb(KA)); k.oval(s * 9, -18, 2.2, 7, s * .25); k.fill(k.rgb("255,176,160")); } k.oval(0, 0, 15, 13); k.fill(k.ball(-3, -3, 18, KA)); const bl = Math.abs(sin(ms / 700)) > .06 ? 1 : .15; for (const s of [-1, 1]) { k.oval(s * 5.5, -1, 2.3, 3 * bl); k.fill(k.rgb("40,26,22")); } k.oval(0, 5, 2.4, 1.7); k.fill(k.rgb("70,40,34")); k.at(15, 8, -.5 + .5 * sin(ms / 95) * span(t, .55, .57, .72, .75), 1, () => { k.oval(4, -5, 3.4, 8, .3); k.fill(k.rgb(KA)); }); });
        const j = 2.5 * sin(ms / 38) * stir; ctx.beginPath(); ctx.moveTo(-25 + j, 50); ctx.quadraticCurveTo(j, 57, 25 + j, 50); ctx.quadraticCurveTo(28, 84, 0, 85); ctx.quadraticCurveTo(-28, 84, -25 + j, 50); ctx.closePath(); k.fill(k.rgb(k.shade(KB, -.1))); k.curve(-25 + j, 50, j, 57, 25 + j, 50); k.line(k.rgb(KA2), 2.6);
        for (const s of [-1, 1]) k.at(s * (28 + 8 * peek), 14 + 6 * peek, s * (.5 + .3 * hop - .9 * peek), 1, () => { k.oval(0, 13, 6.4, 16, s * .3); k.fill(k.rgb(KA2)); });
      });
      me(() => k.at(0, -9 * peek, 0, q, () => {
        for (const s of [-1, 1]) k.at(s * 26, -36, s * (.16 + .2 * hop + .06 * sin(ms / 210)), 1, () => { k.oval(0, -26, 12, 30); k.fill(k.rgb(KA)); k.oval(0, -24, 6, 21); k.fill(k.rgb("255,176,160")); });
        k.shape([[-51, -4], [-38, -40], [0, -48], [38, -40], [51, -4], [42, 32], [24, 55], [0, 61], [-24, 55], [-42, 32]]); k.fill(k.ball(-8, -8, 70, KA)); visor(44, 25);
        k.oval(0, 42, 23, 16); k.fill(k.rgb(KB)); k.oval(0, 34, 7, 4.6); k.fill(k.rgb("70,40,34")); k.curve(-11, 45, 0, 45 + 8 + 3 * hop, 11, 45); k.line(k.rgb(KA2), 2.8); cheeks(42, 28, 6.5, .6);
      }));
    } });

  // ---- the night of Dec 30 (GROWTH.md: three new ones every night)
  // rooster: dawn; the sun comes up behind the fence, a rooster on it puffs his chest, throws his head back and crows twice; she wakes from sleepy to wide awake, a little red comb on her own head
  const ROO = "255,238,206", ROO2 = "214,170,110", RCOMB = "236,64,70", RBEAK = "255,190,60";
  M.add("rooster", "ديك", { dur: 5800,
    start(o, k) { k.mood("sleepy", 1900); o.on(2350, () => { k.mood("surprised", 650); k.look(-.7, .2, 400); }); o.on(3200, () => k.mood("joy", 900)); o.on(4300, () => { k.mood("giggle", 1000); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .12), sky = span(t, 0, .1, .9, .985), sun = k.ease(k.seg(t, .04, .42)), c1 = k.bump(k.seg(t, .38, .6)), c2 = k.bump(k.seg(t, .66, .8)), crow = Math.max(c1, c2 * .8);
      stay(t, .58, { x: .12, y: -.08 }); const X = W0 * .25, Y = H * .8;
      if (sky > 0) { ctx.save(); ctx.globalAlpha *= sky;
        const sx = W0 * .82, sy = H * (.98 - .36 * sun); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + ms / 2400; ctx.beginPath(); ctx.moveTo(sx + cos(a) * u * 17, sy + sin(a) * u * 17); ctx.lineTo(sx + cos(a) * u * (23 + 3 * sin(ms / 200 + i)), sy + sin(a) * u * (23 + 3 * sin(ms / 200 + i))); k.line(k.rgb(C.gold, .75 * sun), u * 1.6); }
        k.oval(sx, sy, u * 14); k.fill(k.ball(sx, sy, u * 14, "255,206,84"));
        for (let i = 0; i < 6; i++) { const x = W0 * (.04 + i * .09); k.box(x, H * .83, u * 3.4, H * .17, u); k.fill(k.rgb("176,118,78")); } k.box(W0 * .02, H * .86, W0 * .5, u * 3, u); k.fill(k.rgb("150,96,60")); k.box(W0 * .02, H * .93, W0 * .5, u * 3, u); k.fill(k.rgb("150,96,60"));
        ctx.restore(); }
      k.at(X, Y - u * 14, 0, [u * .5 * q, u * .5 * q * (1 + .05 * crow)], () => {
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 8, 22); ctx.lineTo(s * 10, 46); ctx.lineTo(s * 16, 50); k.line(k.rgb(RBEAK), 4); }
        for (const [a, c] of [[-1.1, "70,170,120"], [-.75, "120,90,210"], [-.4, "70,150,200"], [-.05, "250,140,60"]]) k.at(-30, -4, a + .08 * sin(ms / 260 + a * 3) - .15 * crow, 1, () => { k.oval(-22, 0, 26, 7); k.fill(k.rgb(c)); });
        k.oval(0, 4, 34, 27); k.fill(k.ball(-8, -6, 40, ROO)); k.oval(-6, 6, 20, 13, -.3); k.fill(k.rgb(ROO2)); for (let i = 0; i < 3; i++) { k.arc(-12 + i * 7, 8, 5, .3, PI - .3); k.line(k.rgb(k.shade(ROO2, .25)), 1.6); }
        k.at(22, -22, -.8 * crow, 1, () => {
          k.oval(0, -6, 12, 18); k.fill(k.ball(-3, -10, 16, ROO)); for (const [x, y, r] of [[-6, -24, 5], [0, -27, 6], [6, -24, 5]]) { k.oval(x, y, r); k.fill(k.rgb(RCOMB)); }
          k.oval(4, -12, 2.6); k.fill(k.rgb(C.ink)); k.oval(4.8, -12.8, .9); k.fill("#fff");
          k.poly([[9, -10], [22, -8 - 3 * crow], [10, -5]]); k.fill(k.rgb(RBEAK)); if (crow > .1) { k.poly([[9, -4], [20, -1 + 4 * crow], [9, -3 + 3 * crow]]); k.fill(k.rgb(k.shade(RBEAK, .15))); }
          k.drop(9, 0, 5, k.rgb(RCOMB), PI);
        }); });
      if (crow > .05) { const hx = X + u * 22, hy = Y - u * 32; for (let i = 0; i < 3; i++) { k.arc(hx, hy, u * (8 + i * 6) * (.6 + .4 * crow), -.6, .6); k.line(k.rgb(C.gold, crow * (1 - i * .25)), u * 1.4); } k.say(c1 >= c2 ? "كوكوكووو!" : "كوكو!", hx - u * 6, hy - u * 26, u * 7 * (.7 + .3 * crow), C.orange, crow); }
      me(() => k.at(0, 0, 0, q, () => { const c = k.back(k.seg(t, .42, .52)) * (1 - k.inOut(k.seg(t, .9, .96))); if (c > 0) k.at(0, -42, .1 * sin(ms / 300), c, () => { for (const [x, y, r] of [[-9, -2, 7], [0, -6, 8.5], [9, -2, 7]]) { k.oval(x, y, r); k.fill(k.ball(x - 2, y - 2, r, RCOMB)); } }); }));
    } });

  // cow: she walks in on the grass, her bell ringing; chews, chews, a long «مووو»; a butterfly sits on her nose … a big sneeze, it flies off, and Farida laughs, two little horns on her head
  const COW = "250,250,246", COWB = "44,44,54", COWM = "255,182,180";
  M.add("cow", "بقرة", { dur: 6200,
    start(o, k) { k.mood("curious", 1400); k.look(.6, .3, 600); o.on(2700, () => k.mood("surprised", 900)); o.on(3700, () => k.mood("happy", 900)); o.on(4750, () => { k.mood("giggle", 1200); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .1), land = span(t, 0, .08, .92, .985), walk = k.ease(k.seg(t, .03, .24)), stepping = walk < 1 ? 1 : 0, chew = span(t, .24, .27, .4, .43), moo = k.bump(k.seg(t, .43, .6)), fly = k.seg(t, .6, .76), sneeze = k.bump(k.seg(t, .76, .8)), gone = k.ease(k.seg(t, .8, .95));
      stay(t, .55, { x: -.14, y: -.1 }); const X = W0 * (1.2 - .5 * walk), Y = H * .74;
      if (land > 0) { ctx.save(); ctx.globalAlpha *= land; ctx.beginPath(); ctx.moveTo(0, H); ctx.lineTo(0, H * .9); ctx.quadraticCurveTo(W0 * .3, H * .84, W0 * .6, H * .89); ctx.quadraticCurveTo(W0 * .85, H * .93, W0, H * .87); ctx.lineTo(W0, H); ctx.closePath(); k.fill(k.down(H * .84, H, "130,210,110", "70,160,90"));
        for (let i = 0; i < 9; i++) { const x = W0 * (.06 + i * .11), y = H * (.93 + .02 * sin(i * 2)); for (const d of [-1, 0, 1]) { k.curve(x, y, x + d * u * 2 + sin(ms / 400 + i) * u, y - u * 4, x + d * u * 3, y - u * 6); k.line(k.rgb("60,150,80"), u * .9); } } ctx.restore(); }
      const lg = stepping * sin(ms / 110) * .35;
      k.at(X, Y, 0, [u * .55 * q, u * .55 * q], () => {
        for (const [x, ph] of [[-30, 0], [-18, PI], [22, PI], [34, 0]]) k.at(x, 14, sin(ms / 110 + ph) * .35 * stepping, 1, () => { k.box(-4, 0, 8, 30, 3); k.fill(k.rgb(COW)); k.box(-4.5, 26, 9, 6, 2); k.fill(k.rgb(COWB)); });
        k.curve(44, -6, 58 + 4 * sin(ms / 300), 6, 54, 26); k.line(k.rgb(COW), 3); k.oval(54 + 1.5 * sin(ms / 300), 28, 3, 5); k.fill(k.rgb(COWB));
        k.box(-44, -22, 92, 42, 20); k.fill(k.ball(-6, -12, 70, COW)); ctx.save(); k.box(-44, -22, 92, 42, 20); ctx.clip(); for (const [x, y, rx, ry] of [[-18, -12, 13, 9], [20, 6, 15, 10], [38, -16, 8, 7], [-34, 12, 9, 7]]) { k.oval(x, y, rx, ry, .4); k.fill(k.rgb(COWB)); } ctx.restore();
        k.oval(4, 20, 9, 5); k.fill(k.rgb(COWM));
        const hj = -.25 * sneeze, chw = chew * 2 * sin(ms / 90);
        k.at(-46, -16, hj + .08 * moo, 1, () => {
          for (const s of [-1, 1]) { k.at(s * 15, -16, s * .6, 1, () => { k.oval(0, 0, 8, 4); k.fill(k.rgb(COW)); }); k.curve(s * 8, -20, s * 13, -30, s * 9, -34); k.line(k.rgb("240,220,180"), 3.4); }
          k.oval(0, -4, 17, 19); k.fill(k.ball(-4, -8, 22, COW)); k.oval(6, -12, 6, 5); k.fill(k.rgb(COWB));
          for (const s of [-1, 1]) { k.oval(s * 7, -8, 2.8, 3.3); k.fill(k.rgb(C.ink)); k.oval(s * 7 + .9, -9, 1); k.fill("#fff"); }
          k.oval(0, 10 + chw * .4, 14, 9 + 3 * moo); k.fill(k.rgb(COWM)); for (const s of [-1, 1]) { k.oval(s * 5, 8, 2, 2.6); k.fill(k.rgb("200,110,110")); }
          if (moo > .1) { k.oval(0, 15, 5, 3.5 * moo); k.fill(k.rgb("120,50,60")); }
          k.curve(-3, 19, 0, 27 + 3 * sin(ms / 160), 3, 19); k.line(k.rgb("200,170,90"), 1.6); k.oval(0, 30 + 2 * sin(ms / 160), 4.4); k.fill(k.ball(-1, 29, 5, C.gold));
        });
        if (moo > .05) { for (let i = 0; i < 3; i++) { k.arc(-60, -6, (8 + i * 7) * (.6 + .4 * moo), PI - .6, PI + .6); k.line(k.rgb(C.white, moo * (1 - i * .25)), 1.8); } k.say("مووووو", -62, -44, 11 * (.8 + .2 * moo), C.white, moo); }
        if (sneeze > .05) for (let i = 0; i < 5; i++) { k.oval(-70 - i * 6 * sneeze, -2 + (i - 2) * 4, 3 * sneeze); k.fill(k.rgb(C.white, .7 * sneeze)); }
      });
      if (fly > 0 && gone < 1) { const nx = X - u * .55 * 46, ny = Y - u * .55 * 6, a = k.ease(fly), bx = k.lerp(W0 * .15, nx, a) + (gone > 0 ? -gone * W0 * .3 : 0), by = k.lerp(H * .3, ny, a) - gone * H * .55 + (1 - a) * sin(ms / 160) * u * 6, fl = Math.abs(sin(ms / (fly < 1 || gone > 0 ? 50 : 260)));
        k.at(bx, by, 0, u * .3, () => { for (const s of [-1, 1]) { k.at(0, 0, 0, [s * (.3 + .7 * fl), 1], () => { k.oval(9, -6, 10, 8, -.4); k.fill(k.rgb("255,150,200")); k.oval(7, 6, 6, 5, .4); k.fill(k.rgb("170,130,255")); }); } k.oval(0, 0, 2, 9); k.fill(k.rgb(C.ink)); }); }
      me(() => k.at(0, 0, 0, q, () => { const h = k.back(k.seg(t, .3, .4)) * (1 - k.inOut(k.seg(t, .9, .96))); if (h > 0) for (const s of [-1, 1]) k.at(s * 24, -36, s * .3, h, () => { k.curve(0, 6, s * 3, -4, s * -2, -12); k.line(k.rgb("240,220,180"), 5); }); }));
    } });

  // horse: hooves from far away; a horse gallops in, mane and tail flying, dust behind; he rears up and neighs, she bounces with him; then off he gallops the other way
  const HOR = "178,112,66", HOR2 = "110,62,38", HMANE = "66,40,30";
  M.add("horse", "حصان", { dur: 5800,
    start(o, k) { k.mood("curious", 1200); k.look(-.8, .3, 500); o.on(1300, () => k.look(0, .3, 500)); o.on(2500, () => { k.mood("surprised", 700); k.bounce(); }); o.on(3300, () => k.mood("joy", 1000)); o.on(4300, () => k.look(.9, .3, 600)); o.on(5000, () => k.mood("happy", 700)); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .1), land = span(t, 0, .08, .92, .985), inn = k.ease(k.seg(t, .04, .36)), out = k.inOut(k.seg(t, .74, .94)), run = (inn < 1 ? 1 : 0) + (out > 0 ? 1 : 0), rear = k.bump(k.seg(t, .42, .66)), neigh = k.bump(k.seg(t, .47, .6));
      stay(t, .52, { y: -.15 }); const X = k.lerp(-W0 * .2, W0 * .5, inn) + out * W0 * .75, Y = H * .84, dir = 1, bob = run ? Math.abs(sin(ms / 90)) * u * 3 : 0;
      if (land > 0) { ctx.save(); ctx.globalAlpha *= land; ctx.beginPath(); ctx.moveTo(0, H * .93); ctx.lineTo(W0, H * .93); k.line(k.rgb("196,150,96"), u * 2.4); for (let i = 0; i < 7; i++) { const x = ((i * W0 / 6) - (ms / 6) % (W0 / 6) + W0) % W0; k.oval(x, H * .955, u * 3, u * .8); k.fill(k.rgb("196,150,96", .5)); } ctx.restore(); }
      if (run) for (let i = 0; i < 5; i++) { const a = ((ms / 300 + i / 5) % 1); k.oval(X - u * (26 + a * 30), Y + u * 4 - a * u * 6, u * (2 + a * 5)); k.fill(k.rgb("240,222,190", .55 * (1 - a))); }
      k.at(X, Y - bob, -dir * .55 * rear, [u * .5 * q, u * .5 * q], () => {
        k.at(-42, -40, 0, 1, () => {
          const legs = [[50, 0], [62, PI * .6], [8, PI], [20, PI * 1.6]];
          for (const [x, ph] of legs) { const a = run ? sin(ms / 90 + ph) * .55 : (x > 40 ? -1.1 * rear + .2 * rear * sin(ms / 70 + ph) : 0), b = run ? Math.max(0, sin(ms / 90 + ph + 1)) * .9 : (x > 40 ? 1.2 * rear : 0);
            k.at(x, 30, a, 1, () => { k.box(-4, 0, 8, 20, 4); k.fill(k.rgb(HOR)); k.at(0, 18, b, 1, () => { k.box(-3.4, 0, 6.8, 18, 3); k.fill(k.rgb(HOR)); k.box(-4, 16, 8, 5, 2); k.fill(k.rgb(HMANE)); }); }); }
          ctx.beginPath(); ctx.moveTo(2, 14); for (let i = 1; i <= 4; i++) ctx.quadraticCurveTo(-8 - i * 6, 14 + i * 7 + 5 * sin(ms / 120 + i), -6 - i * 7, 18 + i * 9 + 4 * sin(ms / 130 + i)); k.line(k.rgb(HMANE), 7);
          k.oval(36, 24, 38, 18); k.fill(k.ball(28, 16, 44, HOR));
          k.poly([[56, 16], [72, -14], [86, -10], [74, 26]]); k.fill(k.rgb(HOR));
          k.at(84, -16, .45 - .3 * neigh, 1, () => { k.oval(8, 0, 18, 9.5); k.fill(k.ball(4, -3, 18, HOR)); k.oval(20, 2, 7, 6.5); k.fill(k.rgb(k.light(HOR, .2))); k.oval(22, 0, 1.4); k.fill(k.rgb(HOR2)); k.oval(2, -4, 2.2); k.fill(k.rgb(C.ink)); k.oval(2.6, -4.6, .8); k.fill("#fff"); k.poly([[-6, -7], [-3, -18], [1, -8]]); k.fill(k.rgb(HOR2)); if (neigh > .1) { k.oval(18, 7, 6, 2.6 * neigh); k.fill(k.rgb("110,40,40")); } });
          for (let i = 0; i < 6; i++) { const x = 60 + i * 4, y = -8 + i * 4.6 - 18; k.curve(x, y + 10, x - 9 - 4 * sin(ms / 100 + i) - 6 * run, y + 12, x - 14 - 6 * run, y + 20 + 3 * sin(ms / 110 + i)); k.line(k.rgb(HMANE), 5); }
        }); });
      if (neigh > .05) { const hx = X + u * 30, hy = Y - u * 52 - rear * u * 10; for (let i = 0; i < 3; i++) { k.arc(hx, hy, u * (6 + i * 6) * (.6 + .4 * neigh), -.7, .7); k.line(k.rgb(C.gold, neigh * (1 - i * .25)), u * 1.4); } k.say("هيهيهيييه!", hx + u * 20, hy - u * 14, u * 7, C.orange, neigh); }
    } });

  // octopus (his idea bank: «أخطبوط بيسلّم بتمن إيدين»): the sea comes up, bubbles; an octopus rises, waves hello with one arm after another, all eight, then a big wave of all of them, and sinks with a blush
  const OC = "255,128,160", OC2 = "214,82,124";
  M.add("octopus", "أخطبوط", { dur: 6200,
    start(o, k) { k.mood("curious", 1300); o.on(1400, () => k.mood("happy", 1600)); o.on(3300, () => { k.mood("joy", 1300); k.bounce(); }); o.on(4800, () => k.mood("wink", 700)); o.on(5400, () => k.mood("happy", 600)); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .1), sea = span(t, 0, .09, .9, .985), up = k.ease(k.seg(t, .06, .22)) * (1 - k.inOut(k.seg(t, .84, .95))), all = k.bump(k.seg(t, .55, .74)), who = k.seg(t, .22, .54) * 8;
      stay(t, .55, { y: -.14 }); const X = W0 * .5, Y = H * (1.15 - .4 * up);
      if (sea > 0) { ctx.save(); ctx.globalAlpha *= sea; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W0; x += W0 / 24) ctx.lineTo(x, H * .62 + sin(x / W0 * 9 + ms / 500) * u * 2); ctx.lineTo(W0, H); ctx.closePath(); k.fill(k.down(H * .6, H, "70,150,230", "30,70,150"));
        for (let i = 0; i < 9; i++) { const a = (ms / 2600 + i / 9) % 1, x = W0 * (.08 + i * .11) + sin(ms / 400 + i) * u * 2; k.oval(x, H * (1 - .38 * a), u * (1 + i % 3 * .6)); k.line(k.rgb(C.white, .6 * (1 - a)), u * .5); } ctx.restore(); }
      k.at(X, Y, 0, [u * .55 * q, u * .55 * q], () => {
        for (let i = 0; i < 8; i++) { const side = i < 4 ? -1 : 1, j = i < 4 ? i : 7 - i, x0 = side * (10 + j * 7), hello = k.bump(k.seg(who, i, i + 1.4)), lift = Math.max(hello, all), w = sin(ms / 260 + i * .9);
          const ex = x0 + side * (22 + j * 9) * (1 - .4 * lift), ey = 46 + j * 4 - 90 * lift, cx = x0 + side * (14 + 10 * w) , cy = 40 - 40 * lift + 10 * w;
          ctx.beginPath(); ctx.moveTo(x0, 14); ctx.quadraticCurveTo(cx, cy, ex + side * 6 * sin(ms / 120 + i) * lift, ey); k.line(k.rgb(OC2), 13 - j); ctx.beginPath(); ctx.moveTo(x0, 14); ctx.quadraticCurveTo(cx, cy, ex + side * 6 * sin(ms / 120 + i) * lift, ey); k.line(k.rgb(OC), 9 - j);
          if (lift > .3) for (let d = 0; d < 3; d++) { const f = .45 + d * .18, px = k.lerp(x0, ex, f), py = k.lerp(14, ey, f); k.oval(px - side * 2, py, 1.6); k.fill(k.rgb("255,214,226")); } }
        k.oval(0, -14, 40, 38); k.fill(k.ball(-10, -26, 46, OC)); for (const [x, y, r] of [[-18, -34, 5], [14, -40, 4], [22, -20, 3.4]]) { k.oval(x, y, r); k.fill(k.rgb(OC2, .55)); }
        for (const s of [-1, 1]) { k.oval(s * 13, -10, 7, 8); k.fill("#fff"); k.oval(s * 13 + 1.5, -9, 4); k.fill(k.rgb(C.ink)); k.oval(s * 13 + 2.6, -10.5, 1.3); k.fill("#fff"); }
        k.curve(-9, 6, 0, 12 + 4 * all, 9, 6); k.line(k.rgb(OC2), 3); cheeks(24, 2, 5, .5 + .4 * span(t, .8, .84, .93, .97)); });
      if (all > .2) k.say("أهلًا أهلًا!", X, Y - u * 58, u * 7, C.white, all);
    } });

  // parrot (his idea bank: «ببغاء بيقلد نظرتها»): a parrot flies in to a branch at her side; she looks left, he looks left; she looks up, so does he; he says «فريدة! فريدة!»; she laughs, he flaps and laughs her laugh
  const PA = "84,196,108", PA2 = "40,140,80", PR = "236,70,70", PB = "70,140,230";
  M.add("parrot", "ببغاء", { dur: 6000,
    start(o, k) { k.mood("curious", 1200); o.on(1300, () => k.look(-.9, 0, 450)); o.on(2100, () => k.look(0, -.8, 450)); o.on(2900, () => k.look(0, 0, 400)); o.on(3100, () => k.mood("surprised", 700)); o.on(4000, () => { k.mood("giggle", 1300); k.bounce(); }); o.on(5300, () => k.mood("happy", 600)); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .1), inn = k.ease(k.seg(t, .02, .18)), lk = k.inOut(k.seg(t, .22, .27)) * (1 - k.inOut(k.seg(t, .35, .39))), lu = k.inOut(k.seg(t, .36, .4)) * (1 - k.inOut(k.seg(t, .48, .52))), talk = span(t, .52, .54, .64, .66), flap = span(t, .66, .68, .84, .86) + (1 - inn), branch = span(t, 0, .08, .92, .985);
      stay(t, .62, { x: -.1, y: -.04 }); const X = k.lerp(W0 * 1.1, W0 * .78, inn), Y = k.lerp(H * .2, H * .52, inn);
      if (branch > 0) { ctx.save(); ctx.globalAlpha *= branch; ctx.beginPath(); ctx.moveTo(W0, H * .6); ctx.quadraticCurveTo(W0 * .82, H * .57, W0 * .64, H * .62); k.line(k.rgb("130,86,56"), u * 3.4); for (const [a, b, r] of [[.7, .6, -.6], [.9, .585, .5], [.62, .63, .9]]) { k.oval(a * W0, b * H, u * 4, u * 1.8, r); k.fill(k.rgb("92,170,100")); } ctx.restore(); }
      k.at(X, Y, 0, [u * .5 * q, u * .5 * q], () => {
        ctx.beginPath(); ctx.moveTo(-4, 26); ctx.lineTo(-14, 64); ctx.lineTo(-2, 62); ctx.lineTo(4, 26); ctx.closePath(); k.fill(k.down(26, 64, PB, PR));
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 5, 22); ctx.lineTo(s * 6, 30); k.line(k.rgb("90,90,100"), 2.6); }
        k.oval(0, 4, 16, 24); k.fill(k.ball(-4, -4, 24, PA));
        k.at(6, -6, -.3 - 1.2 * flap * Math.abs(sin(ms / 70)), 1, () => { k.oval(4, 12, 9, 20, -.2); k.fill(k.down(-8, 32, PA2, PB)); });
        k.at(0, -20, -.5 * lk * 0 + .35 * lk * -1 + (-.4 * lu), [1 - 2 * lk > 0 ? 1 : -1, 1], () => {
          k.oval(0, 0, 14, 13); k.fill(k.ball(-3, -4, 16, PA)); k.oval(-6, 0, 7, 6); k.fill(k.rgb("255,250,240")); k.oval(-6, -.5, 2.6); k.fill(k.rgb(C.ink)); k.oval(-5.2, -1.4, .8); k.fill("#fff");
          ctx.beginPath(); ctx.moveTo(-10, 2); ctx.quadraticCurveTo(-22, 2, -18, 12 + 2 * talk * Math.abs(sin(ms / 90))); ctx.quadraticCurveTo(-14, 8, -10, 8); ctx.closePath(); k.fill(k.rgb("250,200,80"));
          for (let i = 0; i < 3; i++) { k.oval(4 + i * 3, -12 - i * 2, 3, 6, .5); k.fill(k.rgb(PR)); } });
      });
      if (talk > .05) { const r = Math.floor(ms / 520) % 2; k.say("فريدة! فريدة!", X - u * 10, Y - u * 26 - r * u * 2, u * 6.4, C.gold, talk); }
      if (flap > .3 && inn >= 1) k.say("ههههه!", X - u * 6, Y - u * 24, u * 6, C.white, Math.min(1, flap));
    } });

  // kite (his idea bank: «طيارة ورق»): a kite rises on its string from the bottom corner, sways, its tail of bows waving; a gust: it loops round twice; her eyes follow it; it floats down again
  const KT = [ "255,110,120", "255,206,84", "110,190,255", "150,120,240" ];
  M.add("kite", "طيارة ورق", { dur: 6000,
    start(o, k) { k.mood("curious", 1200); k.look(.6, .6, 500); o.on(1300, () => k.look(.3, -.7, 900)); o.on(2700, () => { k.mood("surprised", 600); k.look(0, -.9, 300); }); o.on(3400, () => { k.mood("joy", 1100); k.bounce(); }); o.on(4600, () => k.look(.4, .5, 900)); o.on(5300, () => k.mood("happy", 600)); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .1), sky = span(t, 0, .08, .92, .985), rise = k.ease(k.seg(t, .04, .36)) * (1 - k.inOut(k.seg(t, .78, .95))), loop = k.inOut(k.seg(t, .44, .66)) * TAU * 2, gust = k.bump(k.seg(t, .42, .68));
      stay(t, .55, { x: -.16, y: .1 });
      if (sky > 0) { ctx.save(); ctx.globalAlpha *= sky; for (const [a, b, w] of [[.2, .18, 26], [.62, .1, 20], [.88, .3, 16]]) k.cloud(W0 * a + sin(ms / 3000 + a * 9) * u * 3, H * b, u * w, k.rgb(C.white, .85)); if (gust > .05) for (let i = 0; i < 4; i++) { const y = H * (.2 + i * .1), x = ((ms / 2 + i * 170) % (W0 * 1.4)) - W0 * .2; k.curve(x, y, x + u * 10, y - u * 3, x + u * 22, y); k.line(k.rgb(C.white, .7 * gust), u * 1); } ctx.restore(); }
      const hx = W0 * .98, hy = H * 1.02, kx = k.lerp(W0 * .9, W0 * .68, rise) + sin(ms / 700) * u * 5 + cos(loop) * u * 14 * gust, ky = k.lerp(H * .95, H * .32, rise) + sin(ms / 520) * u * 3 + sin(loop) * u * 14 * gust;
      if (rise > 0) { ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(k.lerp(hx, kx, .5) + u * 8, k.lerp(hy, ky, .5) + u * 10, kx, ky + u * 9); k.line(k.rgb(C.white, .7), u * .5);
        k.at(kx, ky, .15 * sin(ms / 400) + loop, u * .5 * q, () => {
          const pts = [[0, -26], [18, -2], [0, 30], [-18, -2]]; for (let i = 0; i < 4; i++) { k.poly([[0, 0], pts[i], pts[(i + 1) % 4]]); k.fill(k.rgb(KT[i])); } k.poly(pts); k.line(k.rgb(C.ink, .5), 1.6); ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 30); ctx.moveTo(-18, -2); ctx.lineTo(18, -2); k.line(k.rgb(C.ink, .45), 1.2);
          for (const s of [-1, 1]) { k.oval(s * 6, -4, 2.6, 3.4); k.fill(k.rgb(C.ink)); } k.curve(-5, 6, 0, 10, 5, 6); k.line(k.rgb(C.ink), 1.6);
          let px = 0, py = 30; ctx.beginPath(); ctx.moveTo(px, py); for (let i = 1; i <= 6; i++) { const nx = 9 * sin(ms / 200 + i * .9) * (1 + gust), ny = 30 + i * 11; ctx.lineTo(nx, ny); px = nx; py = ny; } k.line(k.rgb(C.ink, .5), 1.2);
          for (let i = 1; i <= 5; i++) { const bx = 9 * sin(ms / 200 + i * .9) * (1 + gust), by = 30 + i * 11; for (const s of [-1, 1]) { k.poly([[bx, by], [bx + s * 6, by - 3.4], [bx + s * 6, by + 3.4]]); k.fill(k.rgb(KT[i % 4])); } } });
      }
    } });

  // watermelon (his idea bank: «بطيخة بتاكلها حتة حتة»): a big red slice comes up to her mouth; bite, bite, bite, each one leaves its mark; seeds fly out «تف تف», a drop of juice; only the rind is left and she pats her tummy
  const WR = "246,72,92", WG = "70,170,90", WG2 = "160,220,140";
  M.add("watermelon", "بطيخة", { dur: 6000,
    start(o, k) { k.mood("curious", 900); o.on(1000, () => k.mood("happy", 700)); o.on(1700, () => k.bounce()); o.on(2500, () => k.bounce()); o.on(3300, () => k.bounce()); o.on(4000, () => k.mood("wink", 700)); o.on(4800, () => { k.mood("joy", 1000); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, q = pop(t, .02, .12), bites = [.26, .4, .54].filter((b) => t > b).length, chew = [.26, .4, .54].reduce((a, b) => Math.max(a, k.bump(k.seg(t, b - .02, b + .08))), 0), near = k.inOut(k.seg(t, .12, .24)) * (1 - k.inOut(k.seg(t, .68, .78))), spit = k.seg(t, .6, .74);
      stay(t, .8, { y: -.08 }); const f = k.f, X = f.x, Y = f.y + u * k.lerp(52, 40, near) * f.s;
      me(() => k.at(0, 0, 0, q, () => { if (chew > .1) { k.oval(0, 34, 10 + 4 * chew, 4 + 6 * chew * Math.abs(sin(ms / 70))); k.fill(k.rgb("120,40,60")); } }));
      if (t < .8) k.at(X, Y, -.08 + .05 * sin(ms / 300), u * .6 * q * (1 - k.inOut(k.seg(t, .72, .8))), () => {
        ctx.beginPath(); ctx.moveTo(-40, -6); ctx.quadraticCurveTo(0, 46, 40, -6); ctx.closePath(); k.fill(k.rgb(WG)); ctx.beginPath(); ctx.moveTo(-35, -6); ctx.quadraticCurveTo(0, 38, 35, -6); ctx.closePath(); k.fill(k.rgb(WG2));
        ctx.beginPath(); ctx.moveTo(-32, -6); ctx.quadraticCurveTo(0, 32, 32, -6); ctx.closePath(); k.fill(k.down(-6, 30, k.light(WR, .1), WR));
        for (const [x, y] of [[-16, 4], [-6, 10], [6, 9], [16, 3], [-2, 18], [10, 16], [-12, 15]]) { k.oval(x, y, 1.6, 2.6, .3); k.fill(k.rgb(C.ink)); }
        for (let i = 0; i < bites; i++) cut(() => { ctx.beginPath(); for (const d of [-1, 0, 1]) { ctx.moveTo(-20 + i * 18 + d * 6 + 6, -6); ctx.arc(-20 + i * 18 + d * 6, -6, 6, 0, TAU); } });
      });
      if (spit > 0 && spit < 1) for (let i = 0; i < 3; i++) { const a = k.ease(k.seg(spit, i * .2, i * .2 + .5)); if (a <= 0 || a >= 1) continue; const sx = X + u * (8 + i * 4) + a * u * (40 + i * 10), sy = f.y + u * 34 * f.s - sin(a * PI) * u * 22; k.oval(sx, sy, u * 1.4, u * 2.2, a * 6); k.fill(k.rgb(C.ink)); }
      if (spit > .05 && spit < .9) k.say("تف! تف!", X + u * 52, f.y + u * 10, u * 6, C.white, span(spit, 0, .1, .7, .9));
      if (t > .78) { const p = span(t, .78, .82, .92, .96); k.say("شبعت!", X, f.y - u * 44 * f.s, u * 7, C.gold, p); }
    } });

  // starfish (his idea bank: «نجمة بحر ورمل»): sand and the sea; a little wave comes and goes; a starfish on the sand opens its eyes, waves one arm, the next wave carries it in a spin and brings it back; a shell sparkles
  const SF = "255,150,80", SF2 = "232,104,52", SAND = "246,214,150";
  M.add("starfish", "نجمة بحر", { dur: 6200,
    start(o, k) { k.mood("curious", 1400); k.look(.2, .8, 600); o.on(1500, () => k.mood("happy", 900)); o.on(2800, () => k.mood("surprised", 600)); o.on(3700, () => { k.mood("dizzy", 900); }); o.on(4700, () => { k.mood("giggle", 1000); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .1), land = span(t, 0, .08, .92, .985), wave = k.bump(k.seg(t, .08, .3)) * .6 + k.bump(k.seg(t, .44, .7)), spin = k.inOut(k.seg(t, .46, .66)) * TAU, hi = k.bump(k.seg(t, .24, .42)), open = k.seg(t, .16, .2);
      stay(t, .6, { y: -.16 });
      if (land > 0) { ctx.save(); ctx.globalAlpha *= land; ctx.beginPath(); ctx.moveTo(0, H * .78); ctx.quadraticCurveTo(W0 * .5, H * .74, W0, H * .79); ctx.lineTo(W0, H); ctx.lineTo(0, H); ctx.closePath(); k.fill(k.down(H * .74, H, SAND, "226,184,118"));
        for (let i = 0; i < 14; i++) { k.oval(W0 * ((i * .137) % 1), H * (.84 + (i * .071) % .14), u * .5); k.fill(k.rgb("200,160,100", .7)); }
        const wy = H * (.7 + .1 * wave); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W0, 0); ctx.lineTo(W0, wy); for (let x = W0; x >= 0; x -= W0 / 20) ctx.lineTo(x, wy + sin(x / W0 * 12 + ms / 300) * u * 1.6); ctx.closePath(); ctx.save(); ctx.globalAlpha *= .9; ctx.clip(); ctx.fillStyle = k.down(H * .5, wy + u * 4, "60,150,220", "120,210,240"); ctx.fillRect(0, H * .55, W0, H * .45); ctx.restore();
        for (let x = 0; x <= W0; x += W0 / 10) { k.oval(x + sin(ms / 200 + x) * u, wy + u * 1.2, u * 2.4, u * .9); k.fill(k.rgb(C.white, .8)); }
        const sp = span(t, .7, .74, .86, .9); k.oval(W0 * .2, H * .9, u * 4, u * 3); k.fill(k.ball(W0 * .2, H * .9, u * 4, "255,214,226")); if (sp > 0) k.spark(W0 * .2 + u * 2, H * .87, u * 3 * sp, k.rgb(C.white, sp));
        ctx.restore(); }
      const X = W0 * .62 - wave * u * 6 * sin(spin / 2), Y = H * .88 - wave * u * 10;
      k.at(X, Y, spin + .06 * sin(ms / 500), u * .45 * q, () => {
        ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 13 : (i === 2 ? 30 + 6 * hi : 30), lift = i === 2 ? -10 * hi * Math.abs(sin(ms / 110)) : 0; const x = cos(a) * r, y = sin(a) * r + lift; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.closePath(); ctx.lineJoin = "round"; k.line(k.rgb(SF2), 8); k.fill(k.ball(-6, -8, 34, SF));
        for (let i = 0; i < 5; i++) { const a = -PI / 2 + i * TAU / 5; for (const d of [10, 17, 23]) { k.oval(cos(a) * d, sin(a) * d, 1.6); k.fill(k.rgb("255,226,190")); } }
        for (const s of [-1, 1]) { k.oval(s * 5, -2, 3.2, 3.6 * open + .4); k.fill(k.rgb(C.ink)); if (open > .5) { k.oval(s * 5 + .8, -3, 1); k.fill("#fff"); } } k.curve(-4, 5, 0, 8, 4, 5); k.line(k.rgb(SF2), 1.8);
      });
    } });

  // corn (his idea bank: «كوز درة»): coals glow under a grill, a corn cob turns on it, its kernels go golden then brown, smoke curls; she blows on it «فووو» and takes a bite in a row like a typewriter
  const CO = "255,214,90", CO2 = "196,130,40", HUSK = "150,196,96";
  M.add("corn", "كوز درة", { dur: 6200,
    start(o, k) { k.mood("curious", 1500); k.look(0, .8, 600); o.on(2300, () => k.mood("happy", 800)); o.on(3200, () => k.pose({ w: 1.05, h: .9 }, 600)); o.on(4100, () => { k.mood("joy", 900); }); o.on(4300, () => k.bounce()); o.on(5000, () => k.mood("wink", 700)); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .1), grill = span(t, 0, .08, .9, .97), roast = k.seg(t, .1, .48), up = k.inOut(k.seg(t, .5, .58)) * (1 - k.inOut(k.seg(t, .9, .97))), blow = k.bump(k.seg(t, .5, .62)), bite = k.seg(t, .64, .86);
      stay(t, .68, { y: -.14 }); const f = k.f;
      if (grill > 0) { ctx.save(); ctx.globalAlpha *= grill; const gx = W0 * .5, gy = H * .86;
        k.box(gx - u * 40, gy, u * 80, u * 9, u * 2); k.fill(k.rgb("70,70,80")); for (let i = 0; i < 12; i++) { const x = gx - u * 36 + i * u * 6.4, g = .6 + .4 * sin(ms / (180 + i * 13) + i); k.oval(x, gy + u * 1.4, u * 3.4, u * 2); k.fill(k.rgb(k.mix("120,30,20", "255,150,40", g))); }
        ctx.beginPath(); ctx.moveTo(gx - u * 38, gy - u * 2); ctx.lineTo(gx + u * 38, gy - u * 2); for (let i = 0; i < 9; i++) { ctx.moveTo(gx - u * 36 + i * u * 9, gy - u * 4); ctx.lineTo(gx - u * 36 + i * u * 9, gy); } k.line(k.rgb("150,150,160"), u * .8);
        for (let i = 0; i < 3; i++) { const a = (ms / 1800 + i / 3) % 1, sx = gx + u * (-10 + i * 10) + sin(ms / 500 + i * 2) * u * 4 * a; k.oval(sx, gy - u * (6 + a * 26), u * (2.4 + a * 4)); k.fill(k.rgb("235,235,240", .65 * (1 - a) * (1 - up))); }
        ctx.restore(); }
      const cx = k.lerp(W0 * .5, f.x + u * 26 * (1 - bite * 2) * f.s, up), cy = k.lerp(H * .84, f.y + u * 36 * f.s, up), roll = up ? 0 : ms / 600;
      k.at(cx, cy, up ? .05 : 0, u * .5 * q, () => {
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * 34, 0); ctx.quadraticCurveTo(s * 50, -10, s * 58, -4); ctx.quadraticCurveTo(s * 48, 4, s * 34, 4); k.fill(k.rgb(HUSK)); }
        k.box(-36, -10, 72, 20, 10); k.fill(k.rgb(k.mix(CO, CO2, roast * .7)));
        for (let r = 0; r < 3; r++) for (let i = 0; i < 11; i++) { const x = -31 + i * 6.2, gone = up && bite > 0 && (x + 31) / 62 > 1 - bite && r === 1; if (gone) continue; const y = -6 + r * 6 + (r === 1 ? 0 : sin(roll + i) * .6), brn = roast > .5 && ((i * 7 + r * 3) % 5 === 0) ? .45 * (roast - .5) * 2 : 0; k.oval(x, y, 2.8, 2.4); k.fill(k.rgb(k.mix(k.light(CO, .25), "120,70,20", brn))); }
      });
      if (blow > .05) { for (let i = 0; i < 3; i++) { const a = (ms / 400 + i / 3) % 1; k.curve(f.x + u * (4 + a * 18), f.y + u * 34 * f.s - i * u * 3, f.x + u * (12 + a * 18), f.y + u * (30 - i * 3) * f.s, f.x + u * (20 + a * 18), f.y + u * 34 * f.s - i * u * 3); k.line(k.rgb(C.white, blow * (1 - a)), u * 1); } k.say("فووو", f.x - u * 22, f.y + u * 44 * f.s, u * 6, C.white, blow); }
      me(() => k.at(0, 0, 0, q, () => { if (blow > .1) { k.oval(0, 34, 4, 4 * blow); k.fill(k.rgb("120,40,60")); } else if (bite > 0 && bite < 1) { k.oval(0, 34, 9, 3 + 4 * Math.abs(sin(ms / 60))); k.fill(k.rgb("120,40,60")); } }));
    } });

  // snail: a little snail crawls slowly along the bottom of her screen, its shell a spiral, its eyes on stalks that stretch and fold; a shiny trail behind it; her eyes follow it all the way, and she gives it a «يلا يا بطيء!»
  const SN = "232,170,96", SN2 = "176,110,60", SNB = "176,214,120";
  M.add("snail", "حلزونة", { dur: 6400,
    start(o, k) { k.mood("curious", 1200); o.on(1300, () => k.mood("happy", 900)); o.on(3000, () => k.mood("giggle", 900)); o.on(4600, () => { k.mood("joy", 900); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .1), go = k.inOut(k.seg(t, .04, .9)), X = k.lerp(W0 * .15, W0 * .85, go), Y = H * .86, inch = Math.abs(sin(ms / 420)), stalk = 1 - k.bump(k.seg(t, .44, .56)) * .8;
      k.look((X / W0 - .5) * 1.6, .8, 120); stay(t, .9, { y: -.1 });
      ctx.save(); ctx.globalAlpha *= .55 * span(t, .05, .1, .9, .97); ctx.beginPath(); ctx.moveTo(W0 * .15 - u * 10, Y + u * 4); ctx.lineTo(X - u * 10, Y + u * 4); k.line(k.rgb("200,230,255"), u * 1.6); for (let x = W0 * .17; x < X - u * 12; x += u * 14) { k.oval(x + (ms / 40 % (u * 14)), Y + u * 4, u * .6); k.fill(k.rgb(C.white, .9)); } ctx.restore();
      k.at(X, Y, 0, u * .5 * q, () => {
        ctx.beginPath(); ctx.moveTo(-34, 8); ctx.quadraticCurveTo(-30, -2 - inch * 2, 0, 0); ctx.quadraticCurveTo(26, 2, 36, -6 - inch * 3); ctx.quadraticCurveTo(40, 8, 30, 10); ctx.closePath(); k.fill(k.rgb(SNB));
        for (const [dx, dl] of [[26, 0], [34, .3]]) { const tip = 24 * stalk; k.curve(dx, -4, dx + 3 + sin(ms / 300 + dl) * 2, -4 - tip * .6, dx + 5, -4 - tip); k.line(k.rgb(SNB), 3); k.oval(dx + 5, -4 - tip, 3.6); k.fill("#fff"); k.oval(dx + 6, -4 - tip, 1.8); k.fill(k.rgb(C.ink)); }
        k.oval(-6, -14, 22, 20); k.fill(k.ball(-12, -22, 24, SN)); ctx.beginPath(); for (let a = 0; a < TAU * 2.6; a += .2) { const r = 18 - a * 2.6, x = -6 + cos(a + ms / 2000) * r, y = -14 + sin(a + ms / 2000) * r * .9; a ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } k.line(k.rgb(SN2), 2.4);
      });
      if (t > .5 && t < .8) k.say("يلا يا بطيئة!", W0 * .5, H * .3, u * 7, C.white, span(t, .5, .54, .74, .8));
    } });

  // crab: a red crab walks sideways in and out, snapping its two claws «طق طق», little bubbles go up from its mouth; it stops in front of her and waves a claw; she laughs and snaps back with her eyes
  const CR = "238,84,64", CR2 = "190,52,40";
  M.add("crab", "كابوريا", { dur: 6000,
    start(o, k) { k.mood("surprised", 700); o.on(800, () => k.mood("curious", 1200)); o.on(2200, () => k.mood("happy", 900)); o.on(2600, () => k.bounce()); o.on(3400, () => k.bounce()); o.on(4400, () => { k.mood("giggle", 1100); }); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .1), inX = k.inOut(k.seg(t, .02, .3)), outX = k.inOut(k.seg(t, .8, .98)), X = W0 * (1.1 - .6 * inX - .7 * outX), Y = H * .84 - Math.abs(sin(ms / 110)) * u * 1.2 * (inX < 1 || outX > 0 ? 1 : 0), snap = k.bump((t * 9) % 1) * (t > .34 && t < .78 ? 1 : .2), wave = k.bump(k.seg(t, .56, .72));
      stay(t, .85, { y: -.1 }); k.look((X / W0 - .5) * 1.6, .8, 120);
      k.at(X, Y, 0, u * .5 * q, () => {
        for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const ph = sin(ms / 90 + i * 1.3 + (sx > 0 ? 1.5 : 0)) * 4; ctx.beginPath(); ctx.moveTo(sx * (14 + i * 6), 6); ctx.lineTo(sx * (24 + i * 7), 12 + ph * .5); ctx.lineTo(sx * (28 + i * 7), 22 + ph); k.line(k.rgb(CR2), 3.4); }
        for (const sx of [-1, 1]) { const up = sx > 0 ? wave * 14 : 0, open = .35 * snap; k.curve(sx * 18, -2, sx * 30, -14 - up, sx * 34, -20 - up); k.line(k.rgb(CR2), 4); k.at(sx * 36, -24 - up, sx * (.3 + open), 1, () => { ctx.beginPath(); ctx.ellipse(0, 0, 9, 6, 0, 0, TAU); k.fill(k.rgb(CR)); }); k.at(sx * 36, -24 - up, sx * (-.3 - open), 1, () => { ctx.beginPath(); ctx.ellipse(sx * 2, -4, 7, 4, 0, 0, TAU); k.fill(k.rgb(CR)); }); }
        k.oval(0, 0, 26, 16); k.fill(k.ball(-6, -6, 28, CR)); for (const sx of [-1, 1]) { k.line && (ctx.beginPath(), ctx.moveTo(sx * 6, -12), ctx.lineTo(sx * 8, -22)); k.line(k.rgb(CR2), 2.4); k.oval(sx * 8, -24, 4); k.fill("#fff"); k.oval(sx * 8.6, -24, 2); k.fill(k.rgb(C.ink)); } k.curve(-6, 4, 0, 8, 6, 4); k.line(k.rgb(CR2), 1.8);
        for (let i = 0; i < 3; i++) { const a = (ms / 1400 + i / 3) % 1; k.oval(4 + sin(ms / 300 + i) * 3, -10 - a * 40, 2 + a * 2); k.line(k.rgb("200,230,255", .8 * (1 - a)), 1); }
      });
      if (snap > .7 && t > .36 && t < .76) k.say("طق!", X + u * 22, Y - u * 22, u * 5, C.white, .9);
    } });

  // balloon: she blows a red balloon, her cheeks puff, it grows with each breath, a knot and a string; it wriggles free and floats up and away; her eyes go up with it and she waves «باي يا بلونة!»
  const BL = "240,70,90";
  M.add("balloon", "بلونة", { dur: 6200,
    start(o, k) { k.mood("curious", 600); o.on(500, () => k.pose({ w: 1.06, h: .92 }, 500)); o.on(1200, () => k.pose({ w: 1.06, h: .92 }, 500)); o.on(1900, () => k.pose({ w: 1.06, h: .92 }, 500)); o.on(2700, () => k.mood("surprised", 700)); o.on(3300, () => k.look(0, -.9, 1600)); o.on(4900, () => { k.mood("happy", 1000); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, f = k.f, W0 = k.W, q = pop(t, .02, .08), size = k.ease(k.seg(t, .06, .42)) * .8 + .2 + .04 * sin(ms / 140) * (t < .42 ? 1 : 0), fly = k.inOut(k.seg(t, .46, .92)), BX = f.x + u * (60 + fly * 20) * f.s + sin(ms / 400) * u * 4 * fly, BY = f.y + u * 46 * f.s - fly * k.H * .9;
      stay(t, .45, { y: -.12 });
      k.at(BX, BY, sin(ms / 500) * .12 * fly, u * .5 * q, () => {
        ctx.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU; ctx.lineTo(cos(a) * 26 * size, -30 * size + sin(a) * 32 * size); } k.fill(k.ball(-8 * size, -42 * size, 34 * size, BL)); k.oval(-9 * size, -44 * size, 4 * size, 8 * size, -.4); k.fill(k.rgb(C.white, .6));
        ctx.beginPath(); ctx.moveTo(-3, 1); ctx.lineTo(3, 1); ctx.lineTo(0, -3); ctx.closePath(); k.fill(k.rgb(BL)); if (fly > 0) { k.curve(0, 2, 8 * sin(ms / 160), 22, 0, 42); k.line(k.rgb(C.white, .8), 1.4); }
      });
      if (t < .44) { const b = k.bump((t * 3 / .44) % 1); me(() => k.at(0, 0, 0, q, () => { k.oval(0, 34, 5 + 2 * b, 5 + 2 * b); k.fill(k.rgb("120,40,60")); })); }
      if (t > .78) k.say("باي يا بلونة!", W0 * .5, k.H * .26, u * 7, C.white, span(t, .78, .82, .94, .98));
    } });

  // Jan 1, three for the night: a camel, fireworks for the new year, soap bubbles
  // camel: a camel walks in along the sand with its own gait (legs swinging in pairs, the neck bobbing, the hump rocking), stops, chews with its lips, and walks on; she smiles and nods with it
  const CM = "214,170,110", CM2 = "168,124,72";
  M.add("camel", "جمل", { dur: 6800,
    start(o, k) { k.mood("curious", 1000); o.on(1400, () => k.mood("happy", 900)); o.on(2900, () => k.mood("giggle", 1000)); o.on(4300, () => { k.mood("joy", 900); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H, q = pop(t, .02, .1), walk = 1 - k.bump(k.seg(t, .38, .62)), X = k.lerp(-W0 * .1, W0 * 1.1, k.seg(t, .02, .36) * .5 + k.seg(t, .62, .98) * .5), ph = ms / 260 * walk, Y = H * .7 - Math.abs(sin(ph)) * u * 2 * walk, chew = t > .4 && t < .6 ? sin(ms / 90) : 0;
      k.look((X / W0 - .5) * 1.6, .7, 140); stay(t, .5, { y: -.14 });
      ctx.save(); ctx.globalAlpha *= .5 * span(t, .03, .08, .92, .98); ctx.beginPath(); ctx.moveTo(0, H * .7 + u * 25); ctx.quadraticCurveTo(W0 * .5, H * .7 + u * 21, W0, H * .7 + u * 25); k.line(k.rgb("240,210,150"), u * 3); ctx.restore();
      k.at(X, Y, sin(ph) * .03 * walk, u * .55 * q, () => {
        for (const [lx, d] of [[-22, 0], [-14, PI], [18, PI], [26, 0]]) { const sw = sin(ph + d) * 9 * walk; k.curve(lx, 8, lx + sw * .4, 26, lx + sw, 42); k.line(k.rgb(CM2), 5); }
        k.oval(2, 0, 34, 16); k.fill(k.ball(-6, -8, 36, CM)); const hump = 1 + sin(ph * 2) * .05 * walk; k.oval(0, -14 * hump, 16, 14 * hump); k.fill(k.ball(-4, -22, 18, CM));
        const nb = sin(ph * 2) * 3 * walk; k.curve(30, -4, 42, -20 + nb, 44, -34 + nb); k.line(k.rgb(CM), 9); k.oval(50, -36 + nb, 10, 6.5, .15); k.fill(k.ball(46, -40 + nb, 12, CM));
        k.oval(52, -40 + nb, 2.2); k.fill("#3a2410"); k.oval(58, -32 + nb + chew * 1.2, 3.4, 1.6 + Math.abs(chew) * .8); k.fill(k.rgb(CM2)); k.curve(-32, -2, -40, 4, -38 + sin(ms / 200) * 3, 14); k.line(k.rgb(CM2), 2.4);
      });
      if (t > .42 && t < .6) k.say("مضغ مضغ!", X + u * 30, Y - u * 30, u * 5, C.white, span(t, .42, .45, .56, .6));
    } });

  // fireworks: for the new year, rockets go up with a thin trail from the bottom, burst into rings of sparks that fall and fade with gravity; her eyes follow each one up and she cheers «سنة سعيدة!»
  const FW = ["255,90,110", "255,200,80", "120,220,255", "170,255,150", "220,140,255"];
  M.add("fireworks", "ألعاب نارية", { dur: 7000,
    start(o, k) { k.mood("surprised", 700); o.on(900, () => k.look(-.5, -.9, 700)); o.on(2300, () => k.look(.5, -.9, 700)); o.on(3700, () => k.look(0, -1, 700)); o.on(1500, () => k.mood("joy", 800)); o.on(4600, () => { k.mood("happy", 1200); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, W0 = k.W, H = k.H; stay(t, .55, { y: .1 });
      [[.06, .3, .24], [.22, .7, .2], [.38, .5, .14], [.48, .2, .26], [.56, .82, .22]].forEach(([t0, fx, fy], i) => {
        const up = k.seg(t, t0, t0 + .12), burst = k.seg(t, t0 + .12, t0 + .36), x = W0 * fx, y0 = H * 1.02, y1 = H * fy, col = FW[i % FW.length];
        if (up > 0 && up < 1) { const y = k.lerp(y0, y1, k.ease(up)); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sin(ms / 60) * u, y + u * 18); k.line(k.rgb(col, .8), u * 1.2); k.oval(x, y, u * 1.4); k.fill(k.rgb(C.white)); }
        if (burst > 0 && burst < 1) { const r = k.ease(burst) * u * 34, fall = burst * burst * u * 22, a = 1 - burst;
          for (let j = 0; j < 18; j++) { const ang = j / 18 * TAU + i, px = x + cos(ang) * r, py = y1 + sin(ang) * r + fall; ctx.beginPath(); ctx.moveTo(x + cos(ang) * r * .7, y1 + sin(ang) * r * .7 + fall * .8); ctx.lineTo(px, py); k.line(k.rgb(col, a), u * 1.1); k.oval(px, py, u * .9 * a + .3); k.fill(k.rgb(C.white, a)); }
          if (burst < .2) { k.oval(x, y1, u * 6 * (1 - burst * 5)); k.fill(k.rgb(C.white, .6 * (1 - burst * 5))); } }
      });
      if (t > .72) k.say("سنة سعيدة!", W0 * .5, H * .78, u * 7, C.white, span(t, .72, .76, .93, .97));
    } });

  // bubbles: she blows through a little wand, soap bubbles come out of it, wobble as they rise and drift, shine with rainbow edges, and pop one by one «بوب!» when they touch her eyes or the top
  M.add("bubbles", "فقاقيع صابون", { dur: 6400,
    start(o, k) { k.mood("curious", 700); o.on(500, () => k.pose({ w: 1.05, h: .94 }, 600)); o.on(1800, () => k.pose({ w: 1.05, h: .94 }, 600)); o.on(2600, () => k.mood("joy", 900)); o.on(3600, () => k.look(0, -.8, 1200)); o.on(4800, () => { k.mood("giggle", 1000); k.bounce(); }); },
    draw(o, t, ms, k) {
      const u = k.u, f = k.f, W0 = k.W, H = k.H, q = pop(t, .02, .08), WX = f.x + u * 52 * f.s, WY = f.y + u * 40 * f.s;
      stay(t, .6, { x: -.08, y: .06 });
      k.at(WX, WY, -.5, u * .5 * q, () => { k.oval(0, -22, 9); k.line(k.rgb("255,180,220"), 3); ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(0, 22); k.line(k.rgb("255,180,220"), 3.4); });
      for (let i = 0; i < 12; i++) {
        const born = .08 + i * .045, a = k.seg(t, born, born + .4); if (a <= 0 || a >= 1) continue;
        const r = u * (4 + (i * 7 % 5)) * (1 + .06 * sin(ms / 120 + i)), x = WX + u * 8 + a * u * ((i % 2 ? -1 : 1) * (6 + (i * 13 % 22))) + sin(ms / 500 + i * 2) * u * 5, y = WY - u * 10 - a * H * .55, popAt = a > .86;
        if (popAt) { const p = (a - .86) / .14; for (let j = 0; j < 6; j++) { const g = j / 6 * TAU; k.oval(x + cos(g) * r * (1 + p), y + sin(g) * r * (1 + p), u * .5 * (1 - p) + .2); k.fill(k.rgb(C.white, 1 - p)); } continue; }
        k.oval(x, y, r * (1 + .05 * sin(ms / 90 + i)), r * (1 - .05 * sin(ms / 90 + i))); k.line(k.rgb(["150,220,255", "255,170,230", "190,255,190"][i % 3], .85), u * .6); k.oval(x - r * .35, y - r * .35, r * .22); k.fill(k.rgb(C.white, .7));
      }
      if (t > .5 && t < .66) k.say("بوب!", W0 * .5, H * .22, u * 6, C.white, span(t, .5, .53, .62, .66));
    } });
})(typeof window === "undefined" ? globalThis : window);
