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
})(typeof window === "undefined" ? globalThis : window);
