// Hide and seek (build 97): the places she says, drawn: behind each one a child who thinks nobody sees them (two feet under the curtain, two eyes in the wardrobe). seek-view.js shows them beside her
// finger, in the round light of a torch. Drawn with the moves' own tools in a box of −50 … 50 round the middle, in two poses (f = 0 | 1: the eyes look the other way, the toes wiggle): no picture files
(function (W) {
  "use strict";
  const M = W.FaridaMoves; if (!M || !M.k) return;
  const k = M.k, ctx = k.ctx, INK = "rgb(52,30,54)", DARK = "30,24,48", SKIN = "255,206,170", HAIR = "92,58,44", GOLD = "255,206,92", WOOD = "188,124,78";
  const body = (style, w) => { k.line(INK, (w || 1.3) * 2); k.fill(style); }, li = (c, t) => k.light(c, t), dk = (c, t) => k.mix(c, "70,24,84", t), down = (y0, y1, c, t) => k.down(y0, y1, li(c, t || .28), dk(c, .18));
  const box = (x, y, w, h, r, c, t) => { k.box(x, y, w, h, r); body(down(y, y + h, c, t)); }, line = (x0, y0, x1, y1, c, w) => { k.poly([[x0, y0], [x1, y1]], false); k.line(c, w); };
  /** two eyes that look round · two little shoes, toes out · fingers over an edge */
  const eyes = (x, y, r, f) => [-1, 1].forEach((d) => { k.oval(x + d * r * 1.12, y, r, r * 1.16); body("#fff", 1); k.oval(x + d * r * 1.12 + (f ? .42 : -.42) * r, y + r * .1, r * .56, r * .64); k.fill("#1b1426"); k.oval(x + d * r * 1.12 + (f ? .24 : -.6) * r, y - r * .22, r * .2); k.fill("#fff"); });
  const feet = (x, y, f, c) => [-1, 1].forEach((d) => k.at(x + d * 6.5, y, d * (f ? .34 : .1), 1, () => { k.box(-3, -9, 6, 8, 2.6); body(k.rgb(SKIN), 1); k.box(-5 + d * 1.5, -4, 11, 8, 4); body(down(-4, 4, c || "255,96,110"), 1.1); }));
  const grip = (x, y, n, up) => { for (let i = 0; i < n; i++) { k.box(x + i * 3.6, y - (up ? 5 : 0), 3.4, 7, 1.7); body(k.rgb(SKIN), .7); } };
  /** a head that peeps over an edge at y: hair, brow, eyes */
  const head = (x, y, f) => { k.oval(x, y, 13.5, 14.5); body(k.ball(x, y, 15, SKIN)); ctx.save(); k.oval(x, y, 13.5, 14.5); ctx.clip(); k.oval(x, y - 13.5, 18, 11); k.fill(k.rgb(HAIR)); ctx.restore(); k.curve(x - 2, y - 14, x + 1, y - 21, x + 7, y - 19); k.line(k.rgb(HAIR), 3); eyes(x, y + 1, 4.4, f); };
  const inside = (x, y, w, h, r) => { k.box(x, y, w, h, r); body(k.rgb(DARK)); };

  const P = {
    curtain(f) {
      k.box(-34, -38, 52, 52, 3); body(k.down(-38, 14, "150,206,255", "222,240,255")); line(-8, -38, -8, 14, "#fff", 2.4); line(-34, -12, 18, -12, "#fff", 2.4); feet(20, 42, f);
      const c = "214,78,120", x0 = 0, sw = f ? 1.6 : 0; k.shape([[x0, -42], [42, -42], [43 + sw, -10], [44, 34], [33, 37], [22, 34], [11, 37], [-1 - sw, 34], [1, -4]]); body(down(-42, 36, c)); [[9, 8], [20, 21 + sw], [32, 33]].forEach((q) => { k.curve(q[0], -39, q[0] - 2, 0, q[1], 33); k.line(k.rgb(dk(c, .34)), 1.7); });
      k.shape([[-46, -42], [-26, -42], [-30, -10], [-37, 4], [-34, 34], [-46, 35]]); body(down(-42, 34, c)); k.curve(-37, -38, -38, -10, -41, 32); k.line(k.rgb(dk(c, .34)), 1.7); k.box(-43, 1, 12, 5, 2.4); body(k.rgb(GOLD), 1); k.box(-49, -47, 98, 6, 3); body(down(-47, -41, GOLD)); [-49, 49].forEach((x) => { k.oval(x, -44, 4.6); body(k.ball(x, -44, 5, GOLD)); });
    },
    door(f) {
      box(-32, -47, 64, 94, 4, WOOD, .1); inside(-26, -41, 52, 88, 2); eyes(13, -8, 6, f); feet(14, 41, f, "96,170,255");
      k.poly([[-26, -41], [2, -34], [2, 45], [-26, 47]]); body(k.down(-41, 47, li("120,176,150", .3), dk("120,176,150", .14))); k.poly([[-21, -31], [-3, -27], [-3, -2], [-21, -2]]); k.line(k.rgb(dk("120,176,150", .34)), 1.8); k.poly([[-21, 6], [-3, 6], [-3, 34], [-21, 36]]); k.line(k.rgb(dk("120,176,150", .34)), 1.8); k.oval(-3.4, 2, 2.4); body(k.rgb(GOLD), .9); ctx.save(); ctx.translate(4, 2); ctx.rotate(Math.PI / 2); grip(0, -1, 3); ctx.restore();
    },
    sofa(f) {
      const c = "86,142,232"; head(4, -25 + (f ? -2 : 0), f); box(-40, -16, 80, 38, 11, c); grip(-9, -15, 3, 1); grip(13, -15, 3, 1); line(0, -9, 0, 6, k.rgb(dk(c, .3)), 1.6); [-30, 24].forEach((x) => box(x, 28, 6, 14, 2.4, WOOD)); box(-38, 6, 38, 15, 6, li(c, .16)); box(0, 6, 38, 15, 6, li(c, .16)); box(-40, 18, 80, 14, 5, c, .1); box(-49, -5, 17, 38, 8, c, .34); box(32, -5, 17, 38, 8, c, .34);
    },
    chair(f) {
      const c = "240,152,72"; head(-1, -31 + (f ? -1.5 : 0), f); [[-22, 8], [16, 8]].forEach((q) => box(q[0], q[1], 6, 38, 2.6, WOOD)); box(-25, -26, 50, 11, 5, c); box(-24, -27, 7, 38, 3, c, .2); box(17, -27, 7, 38, 3, c, .2); box(-20, -8, 40, 8, 3.4, c, .16); grip(-12, -25, 3, 1); grip(3, -25, 3, 1); box(-29, 7, 58, 11, 5, c, .4); feet(0, 44, f, "120,220,150");
    },
    table(f) {
      k.box(-34, -14, 68, 56, 6); k.fill(k.rgb(DARK, .8)); k.oval(0, 24, 17, 19); body(k.ball(-3, 18, 20, "120,200,150")); head(0, 7 + (f ? -1.2 : 0), f); feet(0, 43, f); [-40, 33].forEach((x) => box(x, -14, 7, 59, 3, WOOD)); const c = "250,238,214";
      k.poly([[-47, -24], [47, -24], [47, -8]].concat([5, 4, 3, 2, 1, 0, -1, -2, -3, -4, -5].map((i) => [i * 8.6, i % 2 ? -3 : -11]), [[-47, -8]])); body(down(-24, -4, c)); k.box(-49, -30, 98, 8, 4); body(down(-30, -22, c)); k.box(-9, -44, 18, 14, 5); body(down(-44, -30, "255,110,110")); k.curve(9, -40, 16, -38, 9, -33); k.line(INK, 2.4);
    },
    desk(f) {
      k.box(-40, -12, 50, 54, 4); k.fill(k.rgb(DARK, .85)); eyes(-16, 14, 6.4, f); feet(-16, 43, f, "168,128,255"); box(-44, -12, 6, 57, 2.4, WOOD); box(10, -13, 33, 58, 4, WOOD); [-7, 11, 29].forEach((y) => { k.box(14, y, 25, 14, 2.6); body(down(y, y + 14, li(WOOD, .2)), 1); k.oval(26.5, y + 7, 2.2); body(k.rgb(GOLD), .8); }); box(-48, -21, 96, 10, 4, WOOD, .42);
      line(20, -21, 26, -36, INK, 3.4); k.poly([[14, -38], [30, -46], [38, -34], [24, -28]]); body(k.rgb("255,110,110")); box(-34, -28, 24, 7, 1.6, "110,190,255"); box(-32, -34, 20, 6, 1.6, "120,220,150");
    },
    bed(f) {
      k.box(-42, 16, 84, 27, 3); k.fill(k.rgb(DARK, .9)); eyes(6, 30, 6, f); grip(-16, 24, 3); box(-49, -34, 11, 79, 5, WOOD); box(38, -6, 11, 51, 5, WOOD); box(-42, 2, 84, 15, 5, "250,246,240"); k.shape([[-38, -8], [-30, -14], [-16, -13], [-12, -5], [-16, 3], [-36, 3]]); body(k.ball(-28, -8, 16, "255,255,255")); const c = "150,120,232";
      k.shape([[-14, -4], [0, -10], [22, -9], [40, -5], [42, 10], [41, 20], [14, 18], [-12, 20], [-17, 8]]); body(down(-10, 20, c)); [[0, 2], [16, 6], [30, 0]].forEach((q, i) => k.star(q[0], q[1] + (i ? 2 : 0), 3.6, "rgb(255,226,130)", .2 * i));
    },
    blanket(f) {
      feet(38, 32, f, "96,170,255"); const c = "255,140,100"; k.shape([[-48, 34], [-46, 14], [-34, -12 + (f ? -1.5 : 0)], [-10, -27 + (f ? -2 : 0)], [14, -20], [32, 0], [40, 22], [42, 35], [0, 37]]); body(down(-28, 36, c)); ctx.save(); k.shape([[-48, 34], [-46, 14], [-34, -12], [-10, -27], [14, -20], [32, 0], [40, 22], [42, 35], [0, 37]]); ctx.clip();
      for (let i = -3; i < 4; i++) { k.curve(i * 15 - 6, -36, i * 15 - 14, 0, i * 15 - 3, 42); k.line("rgba(255,240,200,.55)", 3); k.curve(-54, i * 13 + 12, 0, i * 13 - 6, 50, i * 13 + 18); k.line("rgba(255,240,200,.4)", 2.4); } ctx.restore(); k.shape([[-45, 32], [-43, 17], [-30, 8], [-17, 15], [-13, 32], [-28, 35]]); body(k.rgb(DARK)); eyes(-29, 23, 5, f);
    },
    plant(f) {
      const g = ["88,190,112", "70,166,104", "110,206,120"], leaf = (a, l, w, c) => k.at(0, 14, a, 1, () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-w, -l * .55, 0, -l); ctx.quadraticCurveTo(w, -l * .55, 0, 0); ctx.closePath(); body(k.down(-l, 0, li(c, .3), dk(c, .2))); line(0, -2, 0, -l * .82, k.rgb(dk(c, .35)), 1.3); });
      const s = f ? .03 : 0; leaf(-1.25 - s, 46, 12, g[1]); leaf(1.25 + s, 46, 12, g[1]); leaf(-.8 - s, 58, 14, g[0]); leaf(.8 + s, 58, 14, g[0]); leaf(0, 60, 14, g[1]); k.oval(0, -14, 16, 11); k.fill(k.rgb(DARK, .85)); eyes(0, -14, 6.2, f); leaf(-.38 - s, 54, 12, g[2]); leaf(.38 + s, 54, 12, g[2]); eyes(0, -14, 6.2, f); leaf(-.62, 26, 9, g[2]); leaf(.62, 26, 9, g[2]); leaf(0, 22, 9, g[0]);
      k.poly([[-19, 14], [19, 14], [14, 46], [-14, 46]]); body(down(14, 46, "226,120,78")); k.box(-22, 8, 44, 10, 3.6); body(down(8, 18, "236,136,90"));
    },
    cabinet(f) {
      box(-36, -47, 72, 88, 5, WOOD, .12); [-30, 22].forEach((x) => box(x, 40, 8, 7, 2, WOOD)); inside(-30, -41, 60, 76, 2); line(-10, -30, 26, -30, k.rgb(GOLD), 2.2); [["255,110,140", -4], ["120,190,255", 6]].forEach((q) => { k.poly([[q[1], -28], [q[1] + 9, -22], [q[1] + 8, -4], [q[1] - 8, -4], [q[1] - 9, -22]]); body(k.rgb(q[0]), 1); }); eyes(3, 9, 6, f); feet(4, 33, f);
      k.poly([[-31, -42], [-13, -35], [-13, 41], [-31, 36]]); body(k.down(-42, 40, li(WOOD, .34), dk(WOOD, .1))); k.oval(-16, 2, 2.1); body(k.rgb(GOLD), .8); k.poly([[31, -42], [18, -36], [18, 41], [31, 36]]); body(k.down(-42, 40, li(WOOD, .34), dk(WOOD, .1))); k.oval(21, 2, 2.1); body(k.rgb(GOLD), .8); ctx.save(); ctx.translate(-11, 8); ctx.rotate(Math.PI / 2); grip(0, -1, 3); ctx.restore();
    },
    /** somebody ran out at the side: the marks of their feet, to the right (seek-view.js turns it round) */
    steps(f) { [[-34, 24, 0], [-16, 8, 1], [2, 10, 0], [20, -6, 1], [38, -4, 0]].forEach((q, i) => k.at(q[0], q[1] - 4, 1.25 + (q[2] ? -.12 : .12), .92, () => { const a = (i + (f ? 1 : 0)) % 2 ? 1 : .62; k.oval(0, 6, 5, 6.5); k.fill(k.rgb(GOLD, a)); k.oval(0, -4, 6.4, 7.4); k.fill(k.rgb(GOLD, a)); [-6, -2, 2, 6].forEach((x, j) => { k.oval(x, -13 + abs(x) * .32, 2.1 - j * .1, 2.4); k.fill(k.rgb(GOLD, a)); }); })); },
    /** somewhere there: two eyes in the dark */
    eyes(f) { k.oval(0, 2, 30, 26); k.fill(k.rgb(DARK, .9)); eyes(0, 0, 10, f); k.curve(-7, 17, 0, 22, 7, 17); k.line("rgb(255,206,170)", 2.2); },
  };
  const abs = Math.abs;
  W.FaridaSeekPics = { list: Object.keys(P), has: (n) => !!P[n], draw: (n, f) => (P[n] || P.eyes)(f || 0) };
})(typeof window === "undefined" ? globalThis : window);
