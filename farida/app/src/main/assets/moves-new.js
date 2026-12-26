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
})(typeof window === "undefined" ? globalThis : window);
