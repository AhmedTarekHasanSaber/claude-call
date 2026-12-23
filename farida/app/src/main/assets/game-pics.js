// Farida's games: the single things (he asked Dec 23: «دايما غيري الالعاب … فزوره . لعبه … طلعلها صورتين فعنيكي»): what vanished?, whose shadow?, which one doesn't belong?,
// how many?, who says this? 52 things the two girls know at a glance, drawn here with the tools of moves.js (no picture files): the engine (games.js) puts them in her eyes.
//   FaridaPics.add(id, name, the, kind, words, { draw(k, ms), g: 1 = feminine, many: its plural, cry: what it says, shadow: true = known by its black shape alone })
//     a thing is drawn round its own middle, x and y from -50 to 50 (it fills about 84 x 84), nothing behind it; ms = a clock for a little life (right at 0 too)
//     mid: [x, y] = where the middle of its drawing fell, when not at 0, 0 (it is moved there)
//     words = a regex source of what a child may call it, for text without diacritics (أإآ → ا, ة → ه, ى → ي), whole words, without «ال»
// All in one manner: a warm light from the top left, a soft shade at the bottom right, a dark friendly outline (paint does all three), big eyes with a glint.
(function (W) {
  "use strict";
  const sin = Math.sin, cos = Math.cos, PI = Math.PI, TAU = PI * 2;
  let k = null, ctx = null;   // the box of tools, taken at each drawing
  const P = W.FaridaPics = { list: [], by: {},
    add(id, name, the, kind, words, def) {
      const m = def.mid, p = Object.assign({ g: 0, shadow: false, many: name }, def, { id, name, the, kind, words, draw(K, ms) { k = K; ctx = K.ctx; if (m) K.at(-m[0], -m[1], 0, 1, () => def.draw(K, ms || 0)); else def.draw(K, ms || 0); } }), i = P.list.findIndex((x) => x.id === id);
      if (i < 0) P.list.push(p); else P.list[i] = p; P.by[id] = p;
    } };

  // ---- colours: the light is warm cream, the shade leans to plum (green: to teal, blue: to night), as in a painted book
  const INK = "52,30,54", CREAM = "255,240,214", PINK = "255,140,160";
  const dim = (c) => { const v = c.split(","), r = +v[0], g = +v[1], b = +v[2]; return Math.min(r, g, b) > 205 ? "120,96,170" : g > r && g >= b ? "14,74,92" : b > r ? "44,34,120" : "112,30,84"; };
  const li = (c, t) => k.mix(c, "255,250,226", t), dk = (c, t) => k.mix(c, dim(c), t), edge = (c) => k.rgb(k.mix(dk(c, .4), INK, .8));

  // ---- paths: a function that adds itself to the path; b = the box round it. Several can be painted as one body
  const path = (b, f) => { f.b = b; return f; };
  const boxOf = (p) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of p) { const x = q[q.length > 3 ? q.length - 2 : 0], y = q[q.length > 3 ? q.length - 1 : 1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };
  const oval = (x, y, rx, ry, rot) => { ry = ry == null ? rx : ry; rot = rot || 0; const c = cos(rot), s = sin(rot), w = Math.hypot(rx * c, ry * s), h = Math.hypot(rx * s, ry * c); return path([x - w, y - h, x + w, y + h], () => { ctx.moveTo(x + rx * c, y + rx * s); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.closePath(); }); };
  const rbox = (x, y, w, h, r) => soft(r, [x, y], [x + w, y], [x + w, y + h], [x, y + h]);
  /** straight sides, round corners: soft(r, [x, y], [x, y, its own r], …) */
  const soft = (r, ...p) => path(boxOf(p), () => { const n = p.length; for (let i = 0; i < n; i++) { const z = p[(i + n - 1) % n], a = p[i], b = p[(i + 1) % n]; if (!i) ctx.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); const m = Math.min(Math.hypot(a[0] - z[0], a[1] - z[1]), Math.hypot(b[0] - a[0], b[1] - a[1])) / 2; ctx.arcTo(a[0], a[1], b[0], b[1], Math.min(a[2] == null ? r : a[2], m)); } ctx.closePath(); });
  /** a smooth closed line through the points */
  const blob = (...p) => path(boxOf(p), () => { const n = p.length, at = (i) => p[(i + n) % n]; ctx.moveTo(p[0][0], p[0][1]); for (let i = 0; i < n; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); ctx.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); } ctx.closePath(); });
  /** corners and bends: [x, y] straight to it, [cx, cy, x, y] one bend, [c1x, c1y, c2x, c2y, x, y] two */
  const way = (...p) => path(boxOf(p), () => { p.forEach((q, i) => (!i ? ctx.moveTo(q[0], q[1]) : q.length < 3 ? ctx.lineTo(q[0], q[1]) : q.length < 5 ? ctx.quadraticCurveTo(q[0], q[1], q[2], q[3]) : ctx.bezierCurveTo(q[0], q[1], q[2], q[3], q[4], q[5]))); ctx.closePath(); });

  /** a thing that gets thinner along its way (a tail, a trunk, a horn): through the points, w0 wide where it starts, w1 where it ends */
  const taper = (p, w0, w1) => { const n = p.length - 1, N = n * 8, L = [], g = (i) => p[Math.max(0, Math.min(n, i))], on = (z) => { z = Math.max(0, Math.min(n, z)); const i = Math.min(n - 1, Math.floor(z)), w = z - i, q = (a, b, c, d) => .5 * (2 * b + (c - a) * w + (2 * a - 5 * b + 4 * c - d) * w * w + (3 * b - a - 3 * c + d) * w * w * w), A = g(i - 1), B = g(i), C = g(i + 1), D = g(i + 2); return [q(A[0], B[0], C[0], D[0]), q(A[1], B[1], C[1], D[1])]; };
    for (let j = 0; j <= N; j++) { const z = j / N * n, a = on(z - .04), b = on(z + .04), o = on(z); L.push([o[0], o[1], Math.atan2(b[1] - a[1], b[0] - a[0]), (w0 + (w1 - w0) * j / N) / 2]); } const m = Math.max(w0, w1) / 2, b = boxOf(p);
    const f = path([b[0] - m, b[1] - m, b[2] + m, b[3] + m], () => { const s = L[0], e = L[N]; ctx.moveTo(s[0] - cos(s[2] + PI / 2) * s[3], s[1] - sin(s[2] + PI / 2) * s[3]); for (const q of L) ctx.lineTo(q[0] + sin(q[2]) * q[3], q[1] - cos(q[2]) * q[3]); ctx.arc(e[0], e[1], e[3], e[2] - PI / 2, e[2] + PI / 2); for (let j = N; j >= 0; j--) ctx.lineTo(L[j][0] - sin(L[j][2]) * L[j][3], L[j][1] + cos(L[j][2]) * L[j][3]); ctx.arc(s[0], s[1], s[3], s[2] + PI / 2, s[2] + PI * 1.5); ctx.closePath(); }); f.on = (z) => L[Math.round(z * N)]; return f; };
  /** n points (or, with soft, n round leaves) all round: a mane, a sun, a flower; r = how deep between them, R = their tips */
  const rays = (x, y, r, R, n, rot, soft) => path([x - R, y - R, x + R, y + R], () => { for (let i = 0; i <= n; i++) { const a = (rot || 0) + i * TAU / n, h = PI / n, q = (d, l) => [x + cos(a + d) * l, y + sin(a + d) * l]; if (!i) { ctx.moveTo(...q(h, r)); continue; } if (soft) ctx.bezierCurveTo(...q(-h * 1.25, R * 1.04), ...q(h * 1.25, R * 1.04), ...q(h, r)); else { ctx.quadraticCurveTo(...q(-h * .45, r * 1.12), ...q(0, R)); ctx.quadraticCurveTo(...q(h * .45, r * 1.12), ...q(h, r)); } } ctx.closePath(); });

  // ---- painting
  /** a piece of a thing: s = its path (or several: one body, one outline), c = its colour.
   *  o: w = outline (0 none), d = how wide its shade, a = how strong, e = the outline's colour, l = how light its lit side, x = what is painted on it (cut at its edge) */
  const paint = (s, c, o) => { o = o || {}; const a = Array.isArray(s) ? s : [s], x0 = Math.min(...a.map((f) => f.b[0])), y0 = Math.min(...a.map((f) => f.b[1])), w = Math.max(...a.map((f) => f.b[2])) - x0, h = Math.max(...a.map((f) => f.b[3])) - y0, go = () => { ctx.beginPath(); for (const f of a) f(); }, lw = o.w == null ? 1.5 : o.w, m = Math.min(w, h), d = o.d == null ? (m < 5 ? 0 : Math.min(3.4, m * .09)) : o.d;
    if (lw) { go(); k.line(o.e || edge(c), lw * 2); }
    const g = ctx.createRadialGradient(x0 + w * .3, y0 + h * .2, 0, x0 + w * .3, y0 + h * .2, Math.max(w, h)); g.addColorStop(0, k.rgb(li(c, o.l == null ? .36 : o.l))); g.addColorStop(.5, k.rgb(c)); g.addColorStop(1, k.rgb(dk(c, .1)));
    go(); if (!d && !o.x) return k.fill(g);
    ctx.save(); ctx.clip(); ctx.fillStyle = g; ctx.fillRect(x0 - 9, y0 - 9, w + 18, h + 18);
    if (o.x) o.x();
    if (d) { ctx.translate(-d, -d * 1.1); a.forEach((f, i) => { ctx.beginPath(); f(); ctx.rect(x0 - 9, y0 - 9, w + 18, h + 18); if (i < a.length - 1) ctx.clip("evenodd"); }); ctx.fillStyle = k.rgb(dim(c), o.a == null ? .24 : o.a); ctx.fill("evenodd"); }
    ctx.restore(); };
  /** a flat patch (no outline, no shade) · a smooth open line · a thick soft one with an outline (a tail, an arm) */
  const patch = (s, c, a) => { ctx.beginPath(); for (const f of Array.isArray(s) ? s : [s]) f(); k.fill(k.rgb(c, a)); };
  const pen = (p, c, w, a) => { k.shape(p, true); k.line(k.rgb(c, a), w); };
  const rope = (p, c, w, o) => { o = o || 1.5; k.shape(p, true); k.line(edge(c), w + o * 2); k.shape(p, true); k.line(k.rgb(dk(c, .16)), w); k.at(-w * .1, -w * .1, 0, 1, () => { k.shape(p, true); k.line(k.rgb(c), w * .72); }); };
  /** stripes or folds across a taper, at z = 0 (its start) .. 1, w thick, bent by q */
  const across = (t, zs, c, w, q) => { for (const z of zs) { const [x, y, a, r] = t.on(z); k.at(x, y, a, 1, () => { k.curve(0, -r, q || 0, 0, 0, r); k.line(k.rgb(c), w); }); } };
  /** the same thing on both sides of x: fn(-1), fn(1), drawn as if to the right */
  const both = (x, fn) => { for (const q of [-1, 1]) k.at(x, 0, 0, [q, 1], () => fn(q)); };
  /** where the light falls on something shiny */
  const gleam = (x, y, rx, ry, rot, a) => { k.oval(x, y, rx, ry, rot || 0); k.fill("rgba(255,255,255," + (a || .6) + ")"); };

  // ---- faces
  const shut = (ms, p) => (ms || 0) % (p || 3700) > (p || 3700) - 150;   // it blinks now and then, never at 0
  const eye = (x, y, r, ms, p) => { if (shut(ms, p)) { k.curve(x - r, y, x, y + r * .9, x + r, y); return k.line(k.rgb(INK), r * .45); } k.oval(x, y, r * .88, r * 1.1); k.fill(k.rgb(INK)); k.oval(x - r * .3, y - r * .42, r * .36, r * .4); k.fill("#fff"); k.oval(x + r * .3, y + r * .46, r * .17); k.fill("rgba(255,255,255,.8)"); };
  const cheek = (x, y, r, a) => { k.oval(x, y, r, r * .66); k.fill(k.rgb(PINK, a || .6)); };
  const smile = (x, y, w, th) => { k.curve(x - w / 2, y, x, y + w * .55, x + w / 2, y); k.line(k.rgb(INK), th || 1.4); };
  /** an animal's nose with the little line under it, and the two curls of its mouth */
  const snout = (x, y, w, c) => { k.curve(x, y, x, y + w * .5, x, y + w * .72); k.line(k.rgb(INK), 1.2); k.oval(x, y, w * .5, w * .36); k.fill(k.rgb(c)); gleam(x - w * .15, y - w * .12, w * .15, w * .08, -.3, .75); };
  const curls = (x, y, w) => { ctx.beginPath(); ctx.moveTo(x - w, y - w * .1); ctx.quadraticCurveTo(x - w * .5, y + w * .75, x, y); ctx.quadraticCurveTo(x + w * .5, y + w * .75, x + w, y - w * .1); k.line(k.rgb(INK), 1.3); };

  // ======== animals
  P.add("cat", "قطة", "القطة", "animal", "قط|قطه|قطط|قطتين|قطتي|قطقوط\\S*|قطوط\\S*|بسه|بسبس\\S*|هره", { cry: "مياو مياو مياو!", shadow: true, g: 1, many: "قطط", draw(k, ms) {
    const c = "255,166,82", s = "226,112,48", w = sin(ms / 420) * 3;
    const tl = taper([[6, 37], [26, 37.5], [37, 27], [33.5, 11], [37 + w, -4]], 9, 8); paint(tl, c, { x: () => { patch(oval(37 + w, -5, 7, 7.4), CREAM); across(tl, [.5, .66], s, 2.8, 2); } });
    paint(blob([-4, -4], [9, 4], [17, 20], [20, 34], [12, 41], [-4, 42], [-20, 41], [-28, 34], [-25, 20], [-17, 4]), c, { x: () => { for (const [x, y, q] of [[17, 15, 1], [20, 24, 1], [-25, 15, -1], [-28, 24, -1]]) { k.curve(x, y, x - q * 4, y + 1, x - q * 8, y - 1); k.line(k.rgb(s), 2.8); } } });
    for (const x of [-10.5, 2.5]) paint(rbox(x - 6, 18, 12, 24, 6), c, { w: 1.2, x: () => patch(oval(x, 41, 8, 6), CREAM) });
    patch(way([-14, 2], [-18, 14, -14.5, 20], [-11.5, 18], [-9.5, 24], [-6.5, 20], [-4, 26.5], [-1.5, 20], [1.5, 24], [3.5, 18], [6.5, 20], [10, 14, 6, 2]), CREAM);
    both(-4, () => { paint(way([24, -14], [27, -32, 23, -40], [21.5, -43, 18.5, -40.5], [11, -35, 4, -30], [12, -18, 24, -14]), c); patch(way([20.5, -19], [22.5, -30, 20, -35.5], [14, -32, 9.5, -28.5], [14, -21, 20.5, -19]), PINK); });
    paint(blob([-4, -33], [10, -30], [20, -18], [18.5, -4], [8, 4], [-4, 5.5], [-16, 4], [-26.5, -4], [-28, -18], [-18, -30]), c, { x: () => { for (const [x, h] of [[-10, 6], [-4, 9], [2, 6]]) { k.curve(x, -34, x, -28, x, -33 + h); k.line(k.rgb(s), 2.8); } for (const q of [-1, 1]) for (const y of [-13, -6.5]) { k.curve(-4 + q * 25, y - .5, -4 + q * 21, y + 1, -4 + q * 18, y + .3); k.line(k.rgb(s), 2.6); } patch([oval(-9, -3, 7.5, 5.6), oval(1, -3, 7.5, 5.6)], CREAM); } });
    eye(-14, -12.5, 4, ms); eye(6, -12.5, 4, ms); cheek(-19, -4.5, 3.6); cheek(11, -4.5, 3.6); snout(-4, -7.2, 6, "240,100,130"); curls(-4, -3, 5.4);
    for (const q of [-1, 1]) for (const i of [0, 1]) { k.curve(-4 + q * 13, -4 + i * 3, -4 + q * 22, -5 + i * 4, -4 + q * 30, -6 + i * 7); k.line("rgb(150,104,96)", .8); }
  } });

  P.add("dog", "كلب", "الكلب", "animal", "كلب|كلبه|كلاب|كلبين|كلبوب\\S*|جرو|هوهو|هو هو", { cry: "هو هو هو!", shadow: true, many: "كلاب", draw(k, ms) {
    const c = "232,178,116", d = "156,94,58", w = sin(ms / 130) * 3.5;
    paint(taper([[22, 34], [32, 30], [38, 20], [38 + w, 8]], 9, 5.5), c); paint([rbox(-8, 12, 11, 27, 5), oval(-6, 38.6, 8, 3.9)], dk(c, .16));
    paint(blob([4, -10], [14, 2], [23, 15], [26, 28], [22, 39], [8, 41], [-6, 40], [-13, 30], [-18, 16], [-17, 2], [-10, -8]), c);
    paint([rbox(-20, 12, 12, 28, 5.5), oval(-18, 38.3, 8.8, 4.2)], c, { x: () => patch(oval(-20, 41, 9, 6), CREAM) }); paint([oval(16, 28.5, 13, 13), oval(5, 38.3, 10, 4.2)], c, { x: () => patch(oval(1, 41, 9, 6), CREAM) });
    k.curve(-17, -1, -4, 6, 11, -2); k.line(edge("232,60,70"), 8.4); k.curve(-17, -1, -4, 6, 11, -2); k.line("rgb(232,60,70)", 5.4); paint(oval(-9, 7, 4), "255,206,84", { w: 1.2 });
    paint(blob([-7, -41], [4, -38], [12, -28], [12, -14], [4, -4], [-10, -.5], [-26, -.5], [-37, -4], [-42, -11.5], [-38.5, -18.5], [-28, -21], [-21, -31], [-15, -39]), c, { x: () => patch(blob([-46, -14], [-30, -14], [-20, -13], [-10, -9], [-8, 2], [-46, 4]), CREAM) });
    paint(rbox(-30, -9, 8, 13, 4), "255,120,140", { w: 1.2 }); k.curve(-26, -7, -26, -3, -26, 0); k.line("rgb(206,70,104)", 1); k.curve(-38, -9.5, -26, -3, -14.5, -11); k.line(k.rgb(INK), 1.5);
    k.oval(-39, -16.8, 4.8, 4); k.fill(k.rgb(INK)); gleam(-40.6, -18.4, 1.5, .9, -.4, .75); eye(-17.5, -24, 4.2, ms); k.curve(-22, -32, -18.5, -34.5, -14.5, -33); k.line(k.rgb(d), 1.7); cheek(-8, -12.5, 3.6);
    k.at(4, -35, .05 * sin(ms / 500), 1, () => paint(blob([-5, -1], [5, -3], [15, 8], [19.5, 24], [15, 36], [6, 36], [1, 25], [-4, 12]), d));
  } });

  P.add("lion", "أسد", "الأسد", "animal", "اسد|اسدين|اسدايه|سيمبا|ملك الغابه", { cry: "رااااااو رااااااو!", shadow: true, many: "أسود", draw(k, ms) {
    const c = "255,204,104", m1 = "206,92,40", m2 = "242,146,54", w = sin(ms / 460) * 2.5;
    rope([[14, 36], [30, 38.5], [40, 31], [37 + w * .6, 17]], c, 5); paint(blob([36.5 + w, 2], [41.5 + w, 9], [42 + w, 16], [37 + w, 20], [32 + w, 16], [32.5 + w, 9]), m1);
    paint(blob([0, 4], [14, 10], [22, 24], [22, 36], [12, 42], [0, 42], [-12, 42], [-22, 36], [-22, 24], [-14, 10]), c, { x: () => patch(oval(0, 26, 11, 14), CREAM) });
    both(0, () => { paint(oval(13, 37, 9.5, 5.6), c); for (const x of [10.5, 15]) { k.curve(x, 37, x, 39, x, 41); k.line(edge(c), 1.1); } });
    paint(rays(0, -9, 26, 34.5, 15, .1 + sin(ms / 900) * .02), m1, { w: 1.7 }); paint(rays(0, -9, 21, 28.5, 13, .3), m2, { w: 0, d: 0 });
    both(0, () => { paint(oval(17.5, -27, 7.2), c); patch(oval(17.5, -26.4, 4), "240,140,110"); });
    paint(blob([0, -28.5], [13, -26], [21.5, -14], [20, 0], [10, 8.5], [0, 10], [-10, 8.5], [-20, 0], [-21.5, -14], [-13, -26]), c, { x: () => { for (const x of [-5, 0, 5]) { k.curve(x * 1.3, -31, x, -27, x * .6, x ? -22.5 : -20.5); k.line(k.rgb(m1), 3); } patch([oval(-5.6, 1.5, 7, 5.6), oval(5.6, 1.5, 7, 5.6)], CREAM); } });
    both(0, () => { cheek(15.2, -.5, 3.8); k.curve(6, -18, 9, -19.6, 12.5, -18); k.line(k.rgb(m1), 1.6); }); eye(-9.2, -10.5, 4.1, ms); eye(9.2, -10.5, 4.1, ms); snout(0, -3.4, 9, "150,62,48"); curls(0, 3, 6);
  } });

  P.add("elephant", "فيل", "الفيل", "animal", "فيل|فيله|افيال|فيلين|فيلو|دامبو|ابو زلومه|زلومه", { cry: "توووووت توووووت!", shadow: false, many: "أفيال", draw(k, ms) {
    const c = "152,178,220", w = sin(ms / 620);
    rope([[36, 0], [42.5, 9], [41 + w, 20]], c, 2.8); k.oval(41 + w, 23, 2.6, 4.2); k.fill(edge(c));
    for (const x of [-3, 14]) paint(rbox(x, 18, 13, 23, 5), dk(c, .2));
    paint([blob([4, -20], [22, -21], [36, -11], [40.5, 6], [36, 22], [22, 28], [4, 28], [-10, 20], [-14, 2], [-8, -12]), rbox(-14, 12, 14.5, 30, 6), rbox(24, 10, 14.5, 32, 6)], c, { x: () => { for (const x of [-11, -6.7, -2.4, 27, 31.3, 35.6]) patch(oval(x, 42, 2.1, 3.4), CREAM); } });
    const tr = taper([[-17, -4], [-24, 9], [-34, 12], [-41, 4], [-39 + w, -10]], 17, 7.5); paint([blob([-10, -33], [3, -29], [9, -15], [4, 0], [-9, 5], [-22, 1], [-29, -12], [-23, -27]), tr], c, { x: () => across(tr, [.36, .5, .64, .78], dk(c, .26), 1.2, 1.6) });
    k.at(1, -14, -.05 * w, 1, () => { const s = blob([-5, -15], [7, -21], [20, -16], [25, 0], [19, 17], [8, 23], [-1, 16], [-5, 2]); paint(s, c); k.at(8.5, .5, 0, .74, () => k.at(-9, 0, 0, 1, () => patch(s, "255,178,196"))); });
    for (const x of [-13, -9.5, -6]) { k.curve(x, -32, x - 1, -36, x + (x + 9.5) * .7, -39); k.line(edge(c), 1.3); }
    eye(-18, -15, 4, ms); cheek(-14.5, -5.5, 3.8, .8); k.curve(-22.5, -22, -18.5, -24.5, -14.5, -22.5); k.line(edge(c), 1.4);
  } });

  P.add("rabbit", "أرنب", "الأرنب", "animal", "ارنب|ارنبه|ارانب|ارنبين|ارنوب\\S*", { shadow: true, many: "أرانب", draw(k, ms) {
    const c = "252,242,238", w = .05 * sin(ms / 700);
    paint(oval(20, 31, 7.4), c);
    both(0, (q) => k.at(8, -12, .15 + (q > 0 ? w : -w * .4), 1, () => { paint(blob([-6.4, 4], [-7.6, -14], [-5, -26], [0, -30.5], [5, -26], [7.6, -14], [6.4, 4]), c); patch(blob([-3, 2], [-4, -13], [-2.4, -21.5], [0, -24], [2.4, -21.5], [4, -13], [3, 2]), PINK); }));
    paint(blob([0, 9], [11, 13], [18, 25], [17.5, 36], [9, 41.5], [-9, 41.5], [-17.5, 36], [-18, 25], [-11, 13]), c, { x: () => patch(oval(0, 27, 9.5, 11), "255,255,255") });
    both(0, () => { paint(oval(12, 37, 9.6, 5.4, -.08), c); paint(oval(7, 21.5, 4.6, 7.6, .55), c, { w: 1.3 }); patch(oval(13.5, 37.6, 4.4, 2.5, -.08), PINK); });
    paint(blob([0, -17.5], [12, -15.5], [20.5, -6], [20.5, 4], [11.5, 13], [0, 14.8], [-11.5, 13], [-20.5, 4], [-20.5, -6], [-12, -15.5]), c);
    both(0, () => { cheek(14.6, 5.4, 4.2); for (const i of [0, 1]) { k.curve(9, 6 + i * 2.6, 18, 5 + i * 4, 26, 4 + i * 6.5); k.line("rgb(170,130,140)", .8); } }); eye(-9, -2.5, 4.3, ms); eye(9, -2.5, 4.3, ms);
    paint(rbox(-3, 8.4, 6, 4.8, 1.3), "255,255,255", { w: 1, d: 0 }); k.poly([[0, 8.6], [0, 13]], false); k.line(edge(c), .9); snout(0, 3.6, 5.6, "244,108,138"); curls(0, 7.6, 4.8);
  } });

  P.add("duck", "بطة", "البطة", "animal", "بط|بطه|بطات|بطتين|بطبوط\\S*|بطوط\\S*|وز|وزه|كواك", { cry: "كواك كواك كواك!", shadow: true, g: 1, many: "بطات", draw(k, ms) {
    const c = "255,212,66", o = "255,142,46", w = sin(ms / 380) * .05;
    for (const x of [-6, 11]) { k.poly([[x, 27], [x, 37]], false); k.line(edge(o), 6); k.poly([[x, 27], [x, 37]], false); k.line(k.rgb(o), 3); paint(way([x + 2.6, 34.4], [x + 5.4, 41.6], [x, 39.8, x - 2.6, 42.2], [x - 5, 39.6, x - 8.6, 41.4], [x - 9.4, 38.8, x - 12.6, 38.2], [x - 6, 34.6, x + 2.6, 34.4]), o); }
    for (const p of [[[-12, -34], [-10, -40], [-4, -43]], [[-9, -33], [-4, -37], [2, -37.5]]]) paint(taper(p, 5, 2), c);
    paint([blob([-19, -8], [-4, -8], [3, 1.5], [13, 2], [27, -5], [39, -17], [43, -8], [41, 8], [32, 22], [16, 30.5], [-4, 31], [-18, 26], [-25.5, 14], [-24, 2]), oval(-13, -17.5, 18.5, 17.5)], c);
    k.at(4, 7, w, 1, () => { paint(way([-9, -1], [-4, -7, 8, -6], [20, -6, 27, 0], [26, 4, 20, 5], [21, 10, 13, 10.5], [12, 15, 4, 14], [-8, 12, -9, -1]), "248,184,40"); k.curve(-3, 2, 4, 5, 13, 3); k.line(k.rgb("206,128,24"), 1.2); });
    paint(way([-27, -10], [-35, -7, -41, -9.5], [-37, -2.5, -26, -4]), dk(o, .24)); paint(way([-28, -24], [-33, -23, -35.5, -18.5], [-38.5, -14.5, -43, -15.5], [-46.5, -13.5, -43, -10], [-37, -5.5, -26, -8.4], [-23.5, -16, -28, -24]), o); k.oval(-33, -17.6, 1.1, .8, .5); k.fill(k.rgb(INK));
    eye(-16.5, -22.5, 4.5, ms); cheek(-13.5, -12.5, 4.2);
  } });

  P.add("rooster", "ديك", "الديك", "animal", "ديك|ديوك|ديكين|فرخه|فراخ|كوكو", { cry: "كوكو كوكوووو!", shadow: true, many: "ديوك", draw(k, ms) {
    const c = "240,104,56", n = "255,194,74", y = "255,190,60", red = "232,48,62", w = sin(ms / 560) * 1.2;
    for (const [p, q] of [[[[12, 6], [12, -18], [20, -34], [33, -38], [40, -31 + w]], "150,96,214"], [[[13, 9], [19, -10], [30, -21], [40, -19], [43, -9 + w]], "58,130,226"], [[[13, 12], [24, -1], [34, -6], [41, 0], [40, 10 + w]], "46,176,140"], [[[12, 15], [25, 9], [33, 11], [36, 18], [32, 26 + w]], "120,196,72"]]) paint(taper(p, 17, 3), q);
    for (const x of [-7, 8]) { ctx.beginPath(); ctx.moveTo(x, 26); ctx.lineTo(x, 38); for (const d of [-8, -2, 5]) { ctx.moveTo(x, 37); ctx.lineTo(x + d, 41.4); } k.line(edge(y), 5); k.line(k.rgb(y), 2.2); }
    paint(blob([-25, 0], [-12, -8], [4, -3], [17, -4], [26, 5], [23, 19], [9, 29], [-9, 29], [-22, 20], [-28, 9]), c);
    paint(way([-2, 6], [6, 0, 18, 5], [27, 8, 29, 15], [22, 14], [23, 21], [15, 18], [14, 25], [6, 20], [-4, 18, -2, 6]), "190,62,52"); k.curve(3, 10, 9, 13, 16, 11); k.line(k.rgb("255,170,90"), 1.4);
    paint([oval(-23, -36, 4.2, 4.8), oval(-16, -38.4, 4.6, 5), oval(-9, -35.6, 4, 4.6)], red);
    paint(way([-27, -26], [-26, -36, -16, -36], [-6, -36, -4.5, -26], [-3, -13, 4, -3], [-1, 1], [-4, -.5], [-7, 7], [-11, 2], [-15, 9], [-19, 3], [-24, 7], [-26, 0], [-31, 1], [-28, -12, -27, -26]), n);
    paint(blob([-27, -20], [-23, -20], [-22, -13], [-25.5, -9], [-29, -13]), red, { w: 1.3 }); paint(way([-25, -30], [-34, -29, -39, -23.5], [-33, -20.5, -25, -20.5]), y); k.curve(-37, -23.8, -31, -24.6, -26, -24); k.line(edge(y), 1.2); eye(-17.5, -27.5, 3.9, ms); cheek(-13.5, -20, 3.2);
  } });

  P.add("cow", "بقرة", "البقرة", "animal", "بقره|بقر|بقرات|بقرتين|ابقار|جاموسه|جاموس|تور|موو+", { cry: "مووووو مووووو!", shadow: true, g: 1, many: "بقرات", draw(k, ms) {
    const c = "255,250,244", s = "88,66,96", p = "255,172,182", w = sin(ms / 480) * 2, hoof = (x, y) => patch(rbox(x, y, 12, 9, 0), "96,72,92");
    rope([[36, -8], [43, 3], [40.5 + w, 18]], c, 2.6); paint(blob([40.5 + w, 15], [44 + w, 21], [41 + w, 28], [37.5 + w, 21]), s, { w: 1 });
    for (const x of [-3, 15]) paint(rbox(x, 14, 10, 27, 3), dk(c, .22), { x: () => hoof(x - 1, 36) }); paint([oval(13, 21, 9, 6.4), rbox(8.5, 24, 3, 5, 1.4), rbox(14, 24, 3, 5, 1.4)], p);
    paint([blob([-10, -14], [8, -16], [26, -16], [38, -9], [40, 6], [36, 18], [22, 21.5], [2, 21.5], [-12, 18], [-18, 2]), rbox(-14, 10, 11, 32, 3), rbox(26, 8, 11, 34, 3)], c, { x: () => { patch([blob([4, -20], [20, -20], [23, -8], [15, 1], [5, -1], [0, -10])], s); patch(blob([33, -4], [46, -4], [46, 16], [35, 14], [29, 6]), s); patch(blob([-6, 10], [2, 8], [6, 15], [0, 24], [-8, 20]), s); hoof(-15, 36); hoof(25, 36); } });
    k.curve(-15, 9, -8, 12, 0, 4); k.line(edge("232,60,70"), 6.6); k.curve(-15, 9, -8, 12, 0, 4); k.line("rgb(232,60,70)", 3.8);
    both(-21, () => { paint(taper([[7, -27], [13, -32], [11.5, -40]], 6, 2), "255,224,150"); paint(oval(18, -20, 8, 4.6, .3), c); patch(oval(18, -19.6, 5, 2.6, .3), p); });
    paint(blob([-21, -32], [-11, -30], [-6, -20], [-7, -7], [-12, 3], [-30, 3], [-35, -7], [-36, -20], [-31, -30]), c, { x: () => patch(blob([-15, -34], [-4, -34], [-3, -20], [-8, -23], [-14, -26]), s) });
    paint(oval(-21, -1.5, 15.5, 9.6), p); for (const x of [-26.5, -15.5]) { k.oval(x, -4.4, 2, 2.6, x < -21 ? .25 : -.25); k.fill("rgb(196,92,118)"); } smile(-21, 1.6, 11, 1.4); eye(-28.5, -17, 4, ms); eye(-13.5, -17, 4, ms);
    paint(way([-14, 13], [-13.5, 9.5, -9.5, 9.5], [-5.5, 9.5, -5, 13], [-4.5, 17, -3, 18.5], [-9.5, 20, -16, 18.5], [-14.5, 17, -14, 13]), "255,206,84", { w: 1.2 }); k.oval(-9.5, 20, 1.8); k.fill(edge("255,206,84"));
  } });

  P.add("monkey", "قرد", "القرد", "animal", "قرد|قرده|قرود|قردين|قرداتي|شمبانزي|نسناس|ميمون", { cry: "أو أو أو آه آه آه!", shadow: true, many: "قرود", draw(k, ms) {
    const c = "162,104,68", f = "255,216,170", w = sin(ms / 300) * .1;
    rope([[6, 36], [23, 39.4], [36, 33], [41, 19], [36, 7.6], [26.5, 6.6], [22.6, 14], [27, 20], [32, 17]], c, 5.4);
    k.at(-17, 14, w, 1, () => { paint(taper([[3, 2], [-11, -1], [-19, -14]], 9.5, 8), c); paint(oval(-20, -20, 6, 6.4), f, { w: 1.3 }); });
    both(-4, () => { paint(oval(22.5, -15, 10, 10.6), c); patch(oval(23.2, -14.4, 6.2, 6.8), f); });
    paint(blob([-4, 0], [9, 7], [14, 21], [11, 36], [-4, 40], [-19, 36], [-22, 21], [-17, 7]), c, { x: () => patch(oval(-4, 23, 11, 14), f) });
    both(-4, () => paint(oval(13, 37, 9, 5.2, .12), f)); paint(taper([[3, 2], [15, 11], [16.5, 27]], 10, 8), c); paint(oval(15.4, 30, 5.6, 5.2), f, { w: 1.3 });
    paint(way([-11, -33], [-13, -40, -8, -41], [-7, -38], [-4, -44, 0, -42], [0, -38], [5, -41, 6, -36], [4, -32]), c);
    paint(blob([-4, -36], [9, -33], [17.5, -22], [17, -8], [8, 2], [-4, 4.5], [-16, 2], [-25, -8], [-25.5, -22], [-17, -33]), c, { x: () => patch([oval(-11.4, -17.5, 9.6, 10.6), oval(3.4, -17.5, 9.6, 10.6), oval(-4, -6, 15, 9)], f) });
    eye(-10.6, -16.5, 4.2, ms); eye(2.6, -16.5, 4.2, ms); for (const x of [-5.6, -2.4]) { k.oval(x, -8.6, .9, 1.2); k.fill(edge(c)); } k.curve(-12, -5.5, -4, 4, 4, -5.5); k.line(k.rgb(INK), 1.5); cheek(-15, -5.4, 3.6); cheek(7, -5.4, 3.6);
  } });

  P.add("fish", "سمكة", "السمكة", "animal", "سمك|سمكه|سمكات|سمكتين|اسماك|سمكايه|نيمو", { shadow: true, g: 1, many: "سمكات", draw(k, ms) {
    const c = "255,112,82", f = "255,198,66", w = sin(ms / 190);
    for (const [x, y, r] of [[-38, -27, 4], [-31, -36, 2.8]]) { k.oval(x, y + sin(ms / 500 + r) * 1.2, r); k.fill("rgb(186,228,250)"); k.line("rgb(92,160,214)", 1.2); gleam(x - r * .3, y + sin(ms / 500 + r) * 1.2 - r * .3, r * .3, r * .25, 0, .95); }
    k.at(23, 1, w * .1, [1 - Math.abs(w) * .06, 1], () => { paint(way([-5, 0], [6, -6, 17, -24], [24, -26, 21, -14], [18, -4, 14, 0], [18, 5, 21, 15], [24, 27, 17, 25], [6, 7, -5, 0]), f); for (const y of [-1, 1]) { k.curve(6, y * 3, 11, y * 8, 16, y * 17); k.line(k.rgb("236,140,40"), 1.4); } });
    paint(way([-19, -16], [-14, -38, 5, -39], [15, -38, 13, -33], [10, -26, 17, -13]), f); paint(way([-10, 21], [-6, 38, 8, 40], [13, 39, 10, 34], [8, 28, 11, 18]), f); for (const [x, y] of [[-5, -34], [4, -34]]) { k.curve(x - 3, -22, x - 2, -29, x + 1, y); k.line(k.rgb("236,140,40"), 1.4); }
    paint(blob([-41, 5], [-36, -9], [-22, -20], [-2, -23], [16, -14], [27, -1], [27, 4], [16, 17], [-2, 26], [-22, 24], [-36, 16]), c, { x: () => { for (const [x, d, l] of [[-7, 9, 9], [15, 6, 6]]) for (const [col, t] of [[INK, 3], ["255,250,240", 0]]) { k.curve(x, -28, x + d, 2, x, 32); k.line(k.rgb(col), l + t); } } });
    k.at(4, 6, w * .16, 1, () => { paint(way([-3, -5], [10, -9, 13, -1], [14, 7, 8, 9], [0, 8, -3, -5]), f, { w: 1.3 }); });
    k.oval(-24, -3, 8.4, 9); k.fill(shut(ms) ? k.rgb(li(c, .12)) : "#fff"); k.line(edge(c), 1.4); eye(-25.2, -2.4, 5.4, ms); k.curve(-39.5, 9, -34, 15.5, -26.5, 13); k.line(k.rgb(INK), 1.6); cheek(-20, 11, 4.2);
  } });

  P.add("bird", "عصفورة", "العصفورة", "animal", "عصفور|عصفوره|عصافير|عصفورتين|عصفورين|طير|طيور|كناريا|كتكوت|كتاكيت|صوصو", { cry: "صو صو صو صو!", shadow: false, g: 1, many: "عصافير", draw(k, ms) {
    const c = "84,158,250", y = "255,178,56", f = sin(ms / 170) * .1;
    paint(taper([[12, 10], [28, 9], [42, 2]], 13, 8), dk(c, .12)); paint(taper([[12, 15], [28, 18], [42, 15]], 13, 8), c);
    for (const x of [-9, 4]) { ctx.beginPath(); ctx.moveTo(x, 27); ctx.lineTo(x, 38.5); for (const d of [-7, -1, 5]) { ctx.moveTo(x, 38); ctx.lineTo(x + d, 41.6); } k.line(edge(y), 4.8); k.line(k.rgb(y), 2.1); }
    for (const p of [[[-13, -26], [-13, -35], [-8, -41]], [[-9, -26], [-5, -33], [1, -36]]]) paint(taper(p, 5.5, 2), c);
    paint([oval(-13, -10, 18.5, 18.5), blob([-29, 0], [-10, -12], [8, -6], [21, 8], [17, 22], [2, 30.5], [-14, 29], [-27, 17])], c, { x: () => patch(blob([-32, 2], [-18, 1], [-4, 6], [3, 18], [0, 34], [-36, 34]), "255,238,196") });
    k.at(4, 6, f, 1, () => { paint(way([-9, 5], [-9, -20, 5, -38], [10, -46, 17, -43], [21, -40, 18, -34], [26, -38, 29, -31], [31, -25, 25, -20], [33, -22, 34, -15], [34, -8, 26, -5], [31, -4, 30, 1], [28, 8, 14, 9], [0, 13, -9, 5]), "52,120,226"); for (const p of [[[0, -2], [5, -16], [14, -30]], [[6, 1], [13, -9], [23, -18]], [[10, 4], [17, 1], [24, -3]]]) pen(p, "134,196,255", 1.7); });
    paint(way([-28, -8], [-35, -4, -37, 0], [-32, 2.5, -25, -1]), dk(y, .2), { w: 1.3 }); paint(way([-28.5, -16], [-37, -15, -42, -8], [-35, -5.6, -26.5, -6.5]), y, { w: 1.3 });
    eye(-18, -14, 4.6, ms); cheek(-14, -4, 4, .8);
  } });

  P.add("butterfly", "فراشة", "الفراشة", "animal", "فراشه|فراشات|فراشتين|فراشايه|ابو دقيق", { shadow: true, g: 1, many: "فراشات", draw(k, ms) {
    const f = 1 - .1 * (1 - cos(ms / 330));
    both(0, () => k.at(0, 0, 0, [f, 1], () => {
      paint(way([2, 0], [18, -2, 31, 7], [41, 17, 34, 30], [27, 43, 15, 37], [7, 30, 1.5, 9]), "150,104,236"); patch(blob([10, 8], [25, 11], [31, 21], [25, 31], [16, 31], [9, 20]), "196,160,255"); patch(oval(21, 21, 5.4, 6), "255,214,92");
      paint(way([2, 4], [3, -22, 16, -34], [28, -45, 38, -40], [46, -34, 42, -18], [38, 0, 22, 4], [10, 7, 2, 4]), "255,104,158"); patch(blob([9, -3], [14, -21], [28, -33], [36, -30], [34, -13], [22, -3]), "255,164,192"); patch(oval(26.5, -20, 7, 7.6), "255,214,92"); patch(oval(26.5, -20, 3.4, 3.8), "255,122,72"); patch(oval(13.5, -7.5, 2.6), "255,244,214");
    }));
    for (const q of [-1, 1]) { k.curve(q * 2, -18, q * 4, -34, q * 11.5, -37.5); k.line(k.rgb(INK), 1.7); k.oval(q * 12.5, -37.8, 2.7); k.fill("rgb(255,190,72)"); k.line(k.rgb(INK), 1.2); }
    const b = taper([[0, -8], [0, 10], [0, 29]], 9.5, 4.5); paint(b, "104,74,132", { x: () => across(b, [.3, .48, .66, .84], "255,206,92", 2.2, 1.6) }); paint(oval(0, -15, 8, 7.6), "128,92,156"); eye(-3.1, -15.4, 2.1, ms); eye(3.1, -15.4, 2.1, ms); k.curve(-2.4, -11.6, 0, -9.8, 2.4, -11.6); k.line(k.rgb(INK), 1);
  } });

  P.add("frog", "ضفدعة", "الضفدعة", "animal", "ضفدع|ضفدعه|ضفادع|ضفدعتين|ضفضع\\S*|دفدع\\S*", { cry: "كوا كوا كوا!", shadow: false, g: 1, many: "ضفادع", draw(k, ms) {
    const c = "116,206,88", l = "226,246,168", b = 1 + .02 * sin(ms / 500);
    both(0, () => { paint([oval(27, 37.4, 13, 4), oval(41, 35.6, 4.6, 3.2, -.2), oval(39.4, 39.6, 4.8, 3), oval(32, 40.4, 4.8, 3)], dk(c, .06), { w: 1.4 }); paint(oval(24, 23, 12.5, 15.5, .3), c); });
    paint(blob([0, 0], [16, 4], [23, 18], [20, 33], [9, 40.5], [-9, 40.5], [-20, 33], [-23, 18], [-16, 4]), c, { x: () => patch(oval(0, 24, 14.5 * b, 16 * b), l) });
    both(0, () => { paint([taper([[14, 14], [13, 26], [11, 36]], 8.5, 7), oval(10.5, 38.4, 8.4, 3.8)], c); for (const x of [6.6, 10.6, 14.4]) { k.curve(x, 38, x - .3, 40, x - .6, 41.4); k.line(edge(c), 1); } });
    paint([blob([0, -26], [14, -25], [28, -16], [32, -4], [24, 7], [0, 11], [-24, 7], [-32, -4], [-28, -16], [-14, -25]), oval(-16.5, -28, 11.4, 11.6), oval(16.5, -28, 11.4, 11.6)], c);
    both(0, () => { k.oval(16.5, -28.4, 8.4, 8.8); k.fill(shut(ms) ? k.rgb(li(c, .12)) : "#fff"); k.line(edge(c), 1.2); cheek(23.6, -2.4, 4.8, .85); k.oval(3.6, -12, 1.1, .8); k.fill(edge(c)); }); eye(-15.6, -27.6, 5.4, ms); eye(15.6, -27.6, 5.4, ms);
    k.curve(-19, -5, 0, 9, 19, -5); k.line(k.rgb(INK), 1.8); for (const x of [-19.6, 19.6]) { k.curve(x - Math.sign(x) * 1.6, -6.8, x, -5.4, x + Math.sign(x) * .8, -3.4); k.line(k.rgb(INK), 1.5); }
  } });

  P.add("horse", "حصان", "الحصان", "animal", "حصان|حصنه|احصنه|حصانين|خيل|خيول|فرس|فرسه|بوني", { cry: "هيهيهيهيهي!", shadow: true, many: "أحصنة", draw(k, ms) {
    const c = "206,130,78", m = "98,54,62", w = sin(ms / 520) * 1.6;
    paint(way([29, -4], [41, -5, 43, 8], [45, 20, 39 + w, 34], [36 + w, 31], [32 + w, 33], [33, 24, 32, 14], [31, 6, 27, 3]), m);
    const hoof = () => patch(rbox(-50, 35.5, 100, 9, 0), "92,64,74"); paint(taper([[18, 12], [19, 26], [16, 40]], 10, 7.4), dk(c, .2), { x: hoof }); paint([taper([[-12, 12], [-23, 18], [-20, 30]], 10, 7)], dk(c, .2), { x: () => patch(oval(-19.5, 33, 7, 5, .2), "92,64,74") });
    paint([blob([-12, -4], [4, -1], [18, -6], [29, -3], [34, 8], [30, 19], [14, 21.5], [-4, 21.5], [-14, 14], [-17, 4]), taper([[-3, 8], [-9, -8], [-12, -24]], 27, 17), taper([[27, 8], [29, 24], [26, 40]], 15, 7.6), taper([[-6, 13], [-7, 27], [-7, 40]], 12, 7.6)], c, { x: hoof });
    paint(taper([[-8, -33], [-7.5, -38], [-4.5, -42]], 6, 2), c); paint([oval(-14, -23.5, 11.5, 11), taper([[-15, -24], [-26, -17], [-36, -9.5]], 18, 13)], c, { x: () => patch(oval(-39, -7, 11.5, 10.5, .5), "250,220,186") });
    paint(taper([[-14, -32], [-14.5, -38], [-12.5, -43]], 6.4, 2), c);
    paint(way([-19, -34], [-12, -41, -4, -36], [4, -36, 5, -28], [11, -25, 10, -17], [15, -12, 12, -5], [14, 1, 8, 5], [3, 2, 1, -5], [-3, -11, -3, -19], [-6, -28, -13, -30], [-17, -30, -19, -34]), m); pen([[-7, -33], [0, -27], [2, -16], [6, -6]], "150,92,94", 1.5);
    eye(-19, -23.5, 4, ms); k.oval(-38.4, -11, 1.2, 1.7, .5); k.fill(k.rgb(INK)); k.curve(-39, -4.2, -33, -3, -28.5, -7); k.line(k.rgb(INK), 1.4); cheek(-13.5, -15, 3.8);
  } });

  // ======== fruit
  P.add("apple", "تفاحة", "التفاحة", "fruit", "تفاح|تفاحه|تفاحات|تفاحتين|تفاحايه", { shadow: true, g: 1, many: "تفاحات", draw(k, ms) {
    const c = "238,62,66";
    k.curve(0, -20, 0, -32, 6, -40); k.line(edge("140,88,52"), 6.6); k.curve(0, -20, 0, -32, 6, -40); k.line(k.rgb("150,96,58"), 3.8);
    k.at(3, -28, .05 * sin(ms / 700), 1, () => { paint(way([0, 0], [4, -15, 20, -15, 29, -8], [22, 5, 8, 7, 0, 0]), "118,204,86"); k.curve(2, -.5, 14, -6, 24, -7.4); k.line(k.rgb("64,146,70"), 1.2); });
    paint(blob([0, -19.5], [13, -25.5], [29, -22], [39, -7], [37, 13], [27, 31], [13, 40.5], [0, 38], [-13, 40.5], [-27, 31], [-37, 13], [-39, -7], [-29, -22], [-13, -25.5]), c, { x: () => { const g = ctx.createRadialGradient(10, 46, 2, 10, 46, 40); g.addColorStop(0, "rgba(255,196,80,.55)"); g.addColorStop(1, "rgba(255,196,80,0)"); ctx.fillStyle = g; ctx.fillRect(-50, -50, 100, 100); patch(oval(0, -22, 13, 5), "150,26,52", .5); } });
    gleam(-24, -7, 5, 9.5, .4, .62); gleam(-29, 8, 2.1, 3.2, .1, .5);
  } });

  P.add("banana", "موزة", "الموزة", "fruit", "موز|موزه|موزات|موزتين|موزايه", { shadow: true, g: 1, many: "موزات", mid: [-2, -4.5], draw(k, ms) {
    const c = "255,218,64", s = way([24, -39], [24, -23, 15, -9], [2, 9, -33, 10], [-41, 11, -42.5, 17], [-42, 24, -36, 25.5], [-4, 42, 23, 26], [44, 12, 35, -18], [32, -28, 33, -39]);
    paint(s, c, { x: () => { ctx.beginPath(); ctx.moveTo(30, -36); ctx.bezierCurveTo(40, -4, 26, 24, -42, 22); ctx.lineTo(-50, 60); ctx.lineTo(60, 60); ctx.lineTo(60, -36); ctx.closePath(); k.fill(k.rgb("232,160,30", .5)); k.curve(27, -34, 31, -10, 12, 6); k.line("rgba(255,250,214,.85)", 3); k.curve(5, 11, -8, 17, -24, 17); k.line("rgba(255,250,214,.85)", 3); patch(rbox(15, -46, 26, 13, 0), "150,176,62", .75); patch(oval(-43, 18, 5, 7), "112,76,56"); for (const [x, y, r] of [[22, 14, 1.5], [28, 3, 1.1], [6, 24, 1.2], [15, 21, .9]]) patch(oval(x, y, r * 1.7, r, -.7), "150,96,48", .75); } });
    paint(rbox(22.6, -43, 11.8, 7, 2.4), "126,88,58", { w: 1.3 });
  } });

  /** a slice of something round: its point at x, y, r long, h = half its angle, looking down */
  const wedge = (x, y, r, h, r0) => path([x - sin(h) * r, y + (r0 ? cos(h) * r0 : 0), x + sin(h) * r, y + r], () => { if (r0) ctx.arc(x, y, r0, PI / 2 - h, PI / 2 + h); else ctx.moveTo(x, y); ctx.arc(x, y, r, PI / 2 + h, PI / 2 - h, true); ctx.closePath(); });
  P.add("watermelon", "بطيخة", "البطيخة", "fruit", "بطيخ|بطيخه|بطيخات|بطيختين|بطيخايه|بطاطيخ", { shadow: false, g: 1, many: "بطيخات", draw(k) {
    const seed = (x, y, a) => k.at(x, y, a || 0, 1, () => { k.drop(0, 0, 3.7, k.rgb("66,34,50")); gleam(-.8, .6, .7, 1, 0, .6); });
    paint(wedge(0, -44, 85, .56), "56,172,92", { x: () => { for (let i = -5; i <= 5; i++) { const a = PI / 2 + i * .105; k.curve(cos(a) * 73, -44 + sin(a) * 73, cos(a + .025) * 80, -44 + sin(a + .025) * 80, cos(a) * 87, -44 + sin(a) * 87); k.line(k.rgb("30,118,76"), 3.4); } patch(wedge(0, -46, 78, .6), "232,250,204"); const g = ctx.createRadialGradient(-10, -30, 4, 0, -46, 74); g.addColorStop(0, "rgb(255,142,136)"); g.addColorStop(.5, "rgb(255,82,92)"); g.addColorStop(1, "rgb(240,58,82)"); ctx.beginPath(); wedge(0, -46, 73, .7)(); k.fill(g); } });
    for (const [x, y, a] of [[0, -13, 0], [-9.5, 1, .2], [9.5, 1, -.2], [0, 14, 0], [-19, 15, .35], [19, 15, -.35]]) seed(x, y, a); gleam(-11.5, -14, 1.7, 6.4, .56, .5);
  } });

  P.add("strawberry", "فراولة", "الفراولة", "fruit", "فراوله|فراولات|فراولتين|فراولايه|فروله", { shadow: true, g: 1, many: "فراولات", draw(k, ms) {
    const c = "244,54,78", g = "104,196,84";
    paint(blob([0, -21], [17, -26], [32, -19], [35.5, -3], [25, 19], [9, 38], [0, 42], [-9, 38], [-25, 19], [-35.5, -3], [-32, -19], [-17, -26]), c);
    for (const [x, y] of [[-23, -7], [-8, -8], [8, -8], [23, -7], [-15.5, 4], [0, 4], [15.5, 4], [-17, 17], [-6, 17], [6, 17], [17, 17], [-8, 29], [3, 29]]) k.at(x, y, x * .012, 1, () => { k.oval(.4, .6, 1.9, 2.7); k.fill("rgba(150,16,56,.5)"); k.oval(0, 0, 1.6, 2.4); k.fill("rgb(255,226,120)"); });
    k.curve(0, -26, 0, -35, 5, -41); k.line(edge(g), 6.4); k.curve(0, -26, 0, -35, 5, -41); k.line(k.rgb(g), 3.4);
    k.at(0, -24, .03 * sin(ms / 800), [1, .62], () => paint(rays(0, 0, 11, 29, 7, PI / 2), g, { w: 1.7 }));
  } });

  P.add("grapes", "عنب", "العنب", "fruit", "عنب|عنبه|عنبات|عنبايه|عنقود|عناقيد|عناقيد عنب", { shadow: true, many: "عناقيد عنب", draw(k, ms) {
    const c = "150,88,222", g = "112,196,84";
    k.curve(0, -22, -1, -34, 5, -42); k.line(edge("140,88,52"), 6); k.curve(0, -22, -1, -34, 5, -42); k.line("rgb(150,96,58)", 3.4);
    const G = []; [[-20, 5], [-7.5, 4], [5, 3], [17.5, 2], [30, 1]].forEach(([y, n], r) => { for (let i = 0; i < n; i++) G.push([(i - (n - 1) / 2) * 15.4 + (r % 2 ? .8 : -.5), y + ((i * 7 + r * 3) % 3) * .9]); });
    ctx.beginPath(); for (const [x, y] of G) { ctx.moveTo(x + 9.4, y); ctx.arc(x, y, 9.4, 0, TAU); } k.line(edge(c), 3); for (const [x, y] of G) { k.oval(x, y, 9.4); k.line(edge(c), 1.6); const q = ctx.createRadialGradient(x - 3.4, y - 4, .5, x, y, 10.4); q.addColorStop(0, k.rgb(li(c, .55))); q.addColorStop(.5, k.rgb(c)); q.addColorStop(1, k.rgb(dk(c, .5))); k.fill(q); gleam(x - 3.4, y - 3.8, 2.2, 1.5, -.6, .75); }
    k.at(2, -25, .05 * sin(ms / 700), 1, () => { paint(way([0, 0], [-3, -7, 4, -11], [4, -18, 12, -17], [17, -20, 21, -14], [30, -14, 29, -6], [31, 0, 24, 3], [20, 9, 13, 5], [5, 7, 0, 0]), g); for (const p of [[[1, -.5], [13, -5], [25, -5]], [[8, -4], [12, -9], [14, -13]], [[10, -4.4], [15, -1], [19, 2]]]) pen(p, "62,142,70", 1.2); });
  } });

  P.add("orange", "برتقانة", "البرتقانة", "fruit", "برتقان|برتقانه|برتقانات|برتقانتين|برتقال|برتقاله|برتقالات|برتقالتين|يوسفي|يوسف افندي|اورنج", { shadow: false, g: 1, many: "برتقانات", draw(k, ms) {
    const c = "255,152,42";
    paint(oval(0, 4, 38.5, 37.6), c, { x: () => { for (const [x, y] of [[-20, 22], [-10, 30], [4, 33], [17, 27], [27, 15], [30, 0], [22, -13], [14, 17], [-3, 21], [18, 3], [-28, 10], [6, 6]]) patch(oval(x, y, 1.3, 1), "226,108,20", .75); patch(oval(2, -29, 13, 5.4), "214,96,20", .5); } });
    k.at(2, -29, 0, [1, .6], () => paint(rays(0, 0, 4, 9.6, 5, -.3), "98,170,74", { w: 1.5 })); k.at(3, -30, .05 * sin(ms / 700), 1, () => { paint(way([0, 0], [6, -16, 22, -15, 31, -6], [23, 7, 9, 8, 0, 0]), "112,200,84"); k.curve(2, -.5, 14, -5, 26, -5.6); k.line(k.rgb("60,140,70"), 1.2); });
    gleam(-19, -14, 7.4, 5, -.75, .6); gleam(-28, -3, 1.9, 3, .2, .5);
  } });

  // ======== food
  P.add("pizza", "بيتزا", "البيتزا", "food", "بيتزا|بيتزات|بيتزايه|بتزا|بيتسا|بيزا", { shadow: false, g: 1, many: "بيتزات", draw(k) {
    const c = "255,212,92", red = "222,70,58";
    paint(way([-35, -30], [35, -30], [4, 41], [0, 45, -4, 41]), "214,138,72");
    paint(way([-33, -30], [33, -30], [25, -8], [27, 3, 22, 5], [18, 5, 19, 1], [13, 14], [15, 26, 10.5, 27], [7, 27, 7.5, 21], [2.5, 36], [0, 40, -2.5, 36], [-8, 22], [-9, 16, -12, 17], [-14, 24, -17, 20], [-19, 15, -17, 8], [-22, -2], [-24, -5, -26, -3], [-29, -2, -29, -8]), c);
    for (const [x, y, r] of [[-14, -11, 7.4], [12, -9, 8], [0, 9, 7.4]]) { k.oval(x, y + .8, r + .8); k.fill("rgba(196,120,40,.6)"); k.oval(x, y, r); k.line(edge(red), 2.2); k.fill(k.ball(x, y, r, red)); for (const [u, v] of [[-.4, .1], [.35, -.35], [.2, .45]]) patch(oval(x + u * r, y + v * r, 1.1), "168,36,48", .8); }
    for (const [x, y, a] of [[-3, -16, .4], [21, -17, -.5], [-1, 24, .9], [10, 3.4, .2]]) k.at(x, y, a, 1, () => { k.oval(0, 0, 3.6, 1.9); k.fill("rgb(94,178,80)"); k.line("rgb(50,112,64)", .9); }); for (const [x, y] of [[-23, -15], [-6, -3], [3, -20]]) { k.oval(x, y, 2.4); k.line(k.rgb("72,54,84"), 1.9); }
    paint(taper([[-37, -26], [-19, -34], [0, -37], [19, -34], [37, -26]], 13.5, 13.5), "232,160,84", { x: () => { k.curve(-34, -30, 0, -46, 34, -30); k.line("rgba(255,232,180,.65)", 2.6); for (const [x, y] of [[-22, -29], [6, -34], [25, -27]]) patch(oval(x, y, 3, 1.5, x * .012), "190,108,50", .5); } });
  } });

  P.add("icecream", "آيس كريم", "الآيس كريم", "food", "ايس|ايسكريم|ايس كريم|ايس كريمات|جيلاتي|جلاتي|بوظه|دندرمه", { shadow: true, many: "آيس كريمات", draw(k, ms) {
    const w = "240,178,100";
    paint(way([-19, 2], [19, 2], [3, 41], [0, 45, -3, 41]), w, { x: () => { for (let i = -3; i < 8; i++) { k.poly([[-30 + i * 9, 0], [-6 + i * 9, 46]], false); k.line("rgb(204,128,58)", 1.5); k.poly([[30 - i * 9, 0], [6 - i * 9, 46]], false); k.line("rgb(204,128,58)", 1.5); } } });
    const scoop = (x, y, r, c, drip) => { paint([oval(x, y, r, r * .98), ...drip], c); gleam(x - r * .42, y - r * .45, r * .24, r * .15, -.7, .7); };
    scoop(0, -21.5, 15.5, "255,240,196", []);
    scoop(-12, -4.5, 14.6, "255,130,166", [oval(-17, 9, 3.6, 5.4), oval(-8.5, 9, 3.8, 8)]); scoop(12, -4.5, 14.6, "150,98,70", [oval(5, 9, 3.6, 6), oval(13.5, 9, 3.8, 5)]);
    for (const [x, y, a, q] of [[-8, -28, .5, 0], [8.4, -29, -.4, 1], [9, -20.6, .9, 2], [-2, -22, -.8, 3], [-17, -9, .3, 1], [-9, -2, 1.1, 2], [-20, -.5, -.6, 0], [9, -10, .7, 2], [17, -7, -.4, 0], [12, 1, .2, 3]]) k.at(x, y, a, 1, () => { k.box(-2.2, -.9, 4.4, 1.8, .9); k.fill("rgb(" + ["92,190,255", "255,206,72", "120,222,150", "255,96,136"][q] + ")"); });
    k.curve(1, -38, 3, -43, 8, -44); k.line(edge("96,160,72"), 1.8); paint(oval(.6, -36.6, 5), "232,42,66", { w: 1.4 }); gleam(-1.2, -38.4, 1.5, 1, -.6, .8);
  } });

  P.add("cake", "تورتة", "التورتة", "food", "تورته|تورتات|تورتتين|تورطه|كيك|كيكه|كيكات|كيكايه|جاتوه|جاتو", { shadow: true, g: 1, many: "تورتات", draw(k, ms) {
    const p = "255,150,178", i0 = "255,246,232", fl = (x, y, s) => { const j = sin(ms / 70 + x) * .5; k.at(x + j * .3, y, j * .06, s, () => { k.drop(0, 0, 6.6, "rgb(255,150,46)"); k.drop(0, 1.6, 4.2, "rgb(255,222,96)"); }); };
    paint(oval(0, 37.5, 43, 5), "226,232,246");
    const ice = (x0, x1, y, n, d) => { const w = (x1 - x0) / n, q = [[x0, y]]; for (let j = 0; j < n; j++) q.push([x0 + w * j, y + d + (j % 2 ? 7 : 2), x0 + w * (j + .5), y + d + (j % 2 ? 7 : 2)], [x0 + w * (j + 1), y + d + (j % 2 ? 7 : 2), x0 + w * (j + 1), y + d - 1]); return way([x0, y], ...q.slice(1), [x1, y]); };
    paint(rbox(-36, 5, 72, 32, 5), p, { x: () => patch(rbox(-40, 26, 80, 4.4, 0), i0, .85) }); paint(ice(-36, 36, 4, 8, 5), i0, { w: 1.2 });
    paint(rbox(-24, -19, 48, 24, 5), "255,206,102"); paint(ice(-24, 24, -20, 6, 4.4), "255,116,152", { w: 1.2 });
    for (const [x, q] of [[-27, 0], [-13.5, 1], [0, 2], [13.5, 0], [27, 1]]) { k.oval(x, 21.5, 2.3); k.fill(["rgb(92,190,255)", "rgb(255,214,84)", "rgb(120,214,140)"][q]); }
    [[-13, "92,180,255"], [0, "140,214,110"], [13, "190,130,255"]].forEach(([x, c]) => { paint(rbox(x - 2.4, -33, 4.8, 14, 1.2), c, { w: 1.2, x: () => { for (const y of [-30, -25, -20]) { k.poly([[x - 4, y + 2], [x + 4, y - 2]], false); k.line("rgba(255,255,255,.85)", 1.7); } } }); fl(x, -38, 1); });
  } });

  P.add("egg", "بيضة", "البيضة", "food", "بيض|بيضه|بيضات|بيضتين|بيضايه", { shadow: true, g: 1, many: "بيضات", draw(k) {
    paint(way([0, -42], [17, -42, 32, -12, 32, 11], [32, 30, 18, 42, 0, 42], [-18, 42, -32, 30, -32, 11], [-32, -12, -17, -42, 0, -42]), "246,200,154", { a: .2, l: .5, x: () => { for (const [x, y, r] of [[12, -20, 1.6], [20, -2, 2], [6, 6, 1.3], [-8, 20, 1.8], [14, 22, 1.6], [-18, 6, 1.4], [2, 32, 1.5], [-4, -10, 1.2], [22, 12, 1.2], [-20, 27, 1.2]]) patch(oval(x, y, r * 1.2, r), "196,130,88", .7); } });
    gleam(-13, -17, 5.4, 10, .42, .75); gleam(-20, 2, 2, 3.2, .2, .6);
  } });

  // ======== ride (they all go to the left, as she reads)
  /** a wheel: r, its tyre, its hub colour; a = how far it has turned */
  const wheel = (x, y, r, c, a) => k.at(x, y, a || 0, 1, () => { k.oval(0, 0, r); k.line(k.rgb(INK), 3); k.fill(k.rgb("84,78,108")); k.arc(0, 0, r * .84, -2.6, -1.2); k.line("rgba(255,255,255,.22)", r * .12); k.oval(0, 0, r * .58); k.fill(k.rgb("240,242,250")); k.line(k.rgb(INK, .75), 1.1); for (let i = 0; i < 5; i++) { k.oval(cos(i * TAU / 5) * r * .34, sin(i * TAU / 5) * r * .34, r * .1); k.fill("rgb(140,142,172)"); } k.oval(0, 0, r * .17); k.fill(k.rgb(c)); });
  const glass = (s, c) => paint(s, c || "150,220,255", { w: 1.3, a: .16 });
  const shine = (x, y, h, w) => { k.poly([[x, y], [x + h * .5, y - h]], false); k.line("rgba(255,255,255,.8)", w || 2.2); };
  P.add("car", "عربية", "العربية", "ride", "عربيه|عربيات|عربيتين|عربيتي|سياره|سيارات|تاكسي|بيب بيب", { shadow: true, g: 1, many: "عربيات", mid: [0, 4.3], draw(k, ms) {
    const c = "240,70,66";
    k.at(0, sin(ms / 90) * .3, 0, 1, () => {
      paint(rbox(33, 14, 11, 9, 4), "214,220,238"); paint(rbox(-44, 14, 11, 9, 4), "214,220,238");
      paint(way([-42, 12], [-42, -1, -34, -3], [-25, -5], [-18, -27, -13, -30], [-8, -33, 2, -33], [15, -33, 20, -29], [27, -22, 32, -5], [42, -3, 42, 9], [42, 24], [42, 28, 38, 28], [-38, 28], [-42, 28, -42, 24]), c, { x: () => { patch(rbox(-50, 13, 100, 20, 0), "176,32,62", .5); patch(rbox(-50, 10.5, 100, 3, 0), "255,240,214", .92); } });
      glass(way([-18, -6], [-13, -21.5, -9.5, -24.5], [-6, -26, -1.5, -26], [-1.5, -6])); glass(way([4, -26], [12, -26, 15, -23.5], [20, -18, 24, -6], [4, -6])); shine(-11.5, -9, 12); shine(8, -9, 12);
      paint(oval(-38, 5, 3.8, 4.8), "255,228,120", { w: 1.3 }); paint(rbox(38.4, 1.5, 4.2, 8, 2), "255,160,60", { w: 1.2 }); k.poly([[5, 1.5], [11.5, 1.5]], false); k.line(k.rgb(INK), 2); k.poly([[1.2, -4], [1.2, 24]], false); k.line("rgb(150,24,52)", 1.2); paint(oval(-20.5, -7, 3, 3.6), c, { w: 1.2 });
    });
    for (const x of [-22.5, 23]) wheel(x, 27.5, 14, c, -ms / 260);
  } });

  P.add("train", "قطر", "القطر", "ride", "قطر|قطار|قطارات|قطورات|قطوره|قطرين|قطارين|توت توت|مترو", { shadow: true, many: "قطورات", draw(k, ms) {
    const b = "74,146,244", r = "240,78,72", y = "255,202,80", a = -ms / 420;
    const pf = (i) => { const q = (ms / 3600 + (i + .5) / 3) % 1, h = sin(q * PI), z = Math.pow(h, .6), r = .5 + 7.9 * z; return oval(-21.5 + q * 35, -26.5 - 11 * z, r * 1.06, r * .96); }; paint([pf(0), pf(1), pf(2)], "236,240,250", { d: 1.6 });
    paint(way([-37, 16], [-44, 35], [-24, 35], [-24, 16]), y, { x: () => { for (const x of [-37, -31, -25]) { k.poly([[x + 4, 14], [x, 38]], false); k.line(edge(y), 1.3); } } });
    paint(way([-29, -8], [-29.5, -20], [-33, -27], [-15.5, -27], [-19, -20], [-19.5, -8]), r); paint(rbox(-35, -30, 21.5, 6, 3), y);
    paint(way([-9, -9], [-9, -18, -3, -18], [3, -18, 3, -9]), y);
    paint(rbox(-36, -11, 54, 28, 9), b, { x: () => { patch(rbox(-50, -4.5, 80, 4, 0), "190,222,255", .6); for (const x of [-22, -3]) { patch(rbox(x, -14, 4.6, 34, 0), y); } } }); paint(rbox(-41, -8, 8.5, 22, 4), y); paint(oval(-39, -12.5, 4, 4.4), "255,240,170", { w: 1.3 });
    paint(rbox(9, -26, 29, 43, 3), r); glass(rbox(14.5, -20, 18, 16, 3.4)); shine(20, -7, 10); paint(rbox(4.5, -33, 38, 8.5, 4), y);
    paint(rbox(-39, 14, 80, 9, 3), "96,80,140");
    for (const [x, y0, q] of [[-24, 30, 10], [-2, 30, 10], [25, 28, 13]]) wheel(x, y0, q, r, a * 13 / q);
    const px = cos(a) * 4.5, py = sin(a) * 4.5; k.poly([[-24 + px, 30 + py], [25 + px, 29 + py]], false); k.line(k.rgb(INK), 5.4); k.poly([[-24 + px, 30 + py], [25 + px, 29 + py]], false); k.line("rgb(226,230,244)", 2.8);
  } });

  P.add("plane", "طيارة", "الطيارة", "ride", "طياره|طيارات|طيارتين|طيارتي|طائره|طائرات", { shadow: true, g: 1, many: "طيارات", mid: [.5, 4], draw(k, ms) {
    const c = "250,250,255", r = "244,82,76", b = "70,150,246";
    k.at(-1.6, 1 + sin(ms / 700) * 1, .17, .94, () => {
      paint(way([-4, -8], [12, -34], [15, -38, 20, -37], [25, -36, 23, -31], [12, -6]), dk(b, .18)); paint(way([20, -8], [30, -32], [32, -37, 38, -37], [44, -37, 43, -31], [42, -4]), r);
      paint(way([-43, 4], [-42, -8, -28, -13], [-16, -16, 4, -15], [26, -14, 40, -9], [45, -7, 43, -2], [38, 7, 18, 12], [0, 16, -20, 15.5], [-43, 15, -43, 4]), c, { x: () => { patch(blob([-50, 8], [-20, 6], [10, 6], [48, -4], [48, 24], [-50, 24]), b); patch(blob([-50, 5], [-20, 3], [10, 3], [48, -7], [48, -4], [10, 6], [-20, 6], [-50, 8]), "255,206,92"); } });
      glass(way([-37.5, -4.5], [-33, -9.5, -26, -10.5], [-25, -2.5], [-31, -2, -37.5, -4.5]), "120,204,255"); for (const x of [-16, -6, 4, 14, 24]) { k.oval(x, -5 + Math.max(0, x - 8) * .04, 3.2, 3.5); k.fill("rgb(120,204,255)"); k.line(edge(b), 1.3); gleam(x - 1, -6.4, 1, .8, 0, .85); }
      paint([rbox(-4, 21, 17, 10, 5)], "255,206,92"); paint(way([-10, 8], [10, 7], [34, 28], [38, 33, 32, 35.5], [26, 37, 20, 33], [-8, 14]), r, { x: () => { k.poly([[-6, 10], [32, 32]], false); k.line("rgba(255,255,255,.35)", 2); } }); paint(way([28, 0], [38, -1], [46, 8], [47, 12, 42, 12], [38, 11], [28, 4]), r);
    });
  } });

  P.add("boat", "مركب", "المركب", "ride", "مركب|مراكب|مركبين|مركبه(?! (?:ال)?فضا)|قارب|قوارب|سفينه(?! (?:ال)?فضا)|سفن|فلوكه|يخت", { shadow: true, g: 1, many: "مراكب", draw(k, ms) {
    const h = "232,92,70", y = "255,206,92";
    k.at(0, 30, sin(ms / 800) * .035, 1, () => k.at(0, -30, 0, 1, () => {
      k.poly([[0, -40], [0, 18]], false); k.line(edge("180,120,76"), 6.4); k.poly([[0, -40], [0, 18]], false); k.line("rgb(190,130,84)", 3.4);
      paint(way([1, -42], [10, -45, 17, -39], [10, -37, 1, -33]), "255,96,130", { w: 1.3 });
      paint(way([3.5, -31], [30, -18, 37, 11], [20, 14, 3.5, 11]), "255,250,240", { x: () => { for (const q of [-16, 2]) { k.curve(-4, q, 18, q + 4, 44, q - 2); k.line("rgb(96,186,255)", 6.5); } } }); paint(way([-3.5, -26], [-22, -14, -30, 9], [-18, 13, -3.5, 11]), y, { x: () => patch(oval(-13, 0, 4.6), "255,120,90") });
      paint(way([-41, 16], [-20, 20, 0, 20], [20, 20, 42, 15], [38, 34, 28, 39], [0, 43, -26, 39], [-37, 33, -41, 16]), h, { x: () => { k.curve(-46, 18.6, 0, 26.6, 46, 17.6); k.line("rgb(255,240,214)", 3.4); } });
      for (const x of [-15, 0, 15]) { k.oval(x, 29.4, 2.7); k.fill("rgb(255,224,130)"); k.line(edge(h), 1.2); }
    }));
    const u = (i) => sin(ms / 420 + i) * .8, w = "88,182,250"; paint(way([-44, 34 + u(0)], [-38, 29, -32, 34 + u(1)], [-26, 38, -21, 34 + u(2)], [-15, 29, -10, 34 + u(3)], [-5, 38, 0, 34 + u(4)], [5, 29, 11, 34 + u(5)], [16, 38, 21, 34 + u(6)], [27, 29, 33, 34 + u(7)], [38, 37, 44, 33 + u(8)], [44, 40, 38, 43], [0, 45, -38, 43], [-44, 40, -44, 34 + u(0)]), w, { x: () => { k.curve(-36, 40, -28, 37.5, -20, 40); k.line("rgba(255,255,255,.6)", 1.6); k.curve(8, 40, 16, 37.5, 24, 40); k.line("rgba(255,255,255,.6)", 1.6); } });
  } });

  P.add("rocket", "صاروخ", "الصاروخ", "ride", "صاروخ|صواريخ|صاروخين|مكوك|(?:سفينه|مركبه) (?:ال)?فضا\\S*", { shadow: true, many: "صواريخ", mid: [5, 1], draw(k, ms) {
    const c = "248,248,255", r = "242,80,76", f = 1 + .08 * sin(ms / 55);
    k.at(2, 1, -.5, 1, () => {
      k.at(0, 23, 0, [1, f], () => { paint(way([-8, 0], [-13, 11, -5, 15], [-4, 21, 0, 25], [4, 21, 5, 15], [13, 11, 8, 0]), "255,150,50", { d: 0 }); patch(way([-4.6, 0], [-7, 9, -2, 11], [0, 14, 0, 17], [2, 13, 3, 11], [7, 8, 4.6, 0]), "255,228,110"); });
      both(0, () => paint(way([9, 2], [23, 8, 24, 27], [16, 20, 8, 20]), r)); paint(rbox(-9, 17, 18, 7, 2.5), "150,152,186");
      paint(way([0, -47], [16, -34, 16, -8], [16, 8, 10, 19], [-10, 19], [-16, 8, -16, -8], [-16, -34, 0, -47]), c, { a: .3, x: () => { patch(way([-30, -50], [30, -50], [30, -24], [0, -17, -30, -24]), r); patch(way([-30, 8], [0, 13, 30, 8], [30, 13], [0, 18, -30, 13]), "255,206,92"); } });
      k.oval(0, -7, 8.8); k.line(edge("255,206,92"), 3); k.fill("rgb(255,206,92)"); k.oval(0, -7, 6.2); k.fill(k.ball(0, -7, 6.2, "70,160,250")); k.line(edge("70,160,250"), 1.1); gleam(-2, -9.6, 2, 1.3, -.6, .85); gleam(-9.4, -27, 1.8, 6, .22, .6); paint(way([-2, 5], [2, 5], [2.4, 24], [0, 27, -2.4, 24]), r, { w: 1.3 });
    });
  } });

  P.add("bike", "عجلة", "العجلة", "ride", "عجله|عجل|عجلات|عجلتين|عجلتي|بسكلته|بسكلتات|بسكليته|بيسكلته|دراجه|دراجات", { shadow: true, g: 1, many: "عجلات", draw(k, ms) {
    const c = "255,98,130", t = "104,98,140", a = -ms / 500, L = [-24.5, 18], R = [24.5, 18], tube = (p, q, col, w) => { k.poly(p, false); k.line(edge(col), w + 2.8); if (q) { k.poly(p, false); k.line(k.rgb(col), w); } };
    for (const [x, y] of [L, R]) { k.oval(x, y, 16.8); k.line(k.rgb(INK), 6.6); k.oval(x, y, 16.8); k.line(k.rgb(t), 3.8); k.oval(x, y, 14.6); k.line("rgb(226,230,246)", 1.1); ctx.beginPath(); for (let i = 0; i < 10; i++) { const q = a + i * TAU / 10; ctx.moveTo(x, y); ctx.lineTo(x + cos(q) * 14.4, y + sin(q) * 14.4); } k.line("rgb(170,176,208)", .9); }
    k.curve(24.5, 0.5, 37, -1, 43, 9); k.line(edge("96,190,250"), 5.4); k.curve(24.5, .5, 37, -1, 43, 9); k.line("rgb(96,190,250)", 2.8); k.curve(-41, 5, -36, -2, -25, -1.5); k.line(edge("96,190,250"), 5.4); k.curve(-41, 5, -36, -2, -25, -1.5); k.line("rgb(96,190,250)", 2.8);
    const F = [[R, [0, 20]], [R, [10, -9]], [[0, 20], [10, -9]], [[0, 20], [-14.5, -8]], [[10, -9], [-15, -11]], [[-13, -18], L]]; for (const p of F) tube(p, 0, c, 4.4); for (const p of F) { k.poly(p, false); k.line(k.rgb(c), 4.4); } for (const p of F) k.at(-.7, -.8, 0, 1, () => { k.poly(p, false); k.line(k.rgb(li(c, .5)), 1.1); });
    k.poly([[10, -9], [11.6, -18]], false); k.line(k.rgb(INK), 5); k.poly([[10, -9], [11.6, -18]], false); k.line("rgb(214,220,238)", 2.4); paint(way([1, -21], [2, -25, 9, -24], [18, -28, 23, -24], [25, -19, 18, -18.4], [8, -17.4, 1, -21]), "126,82,60");
    rope([[-13, -17], [-16, -29], [-10, -34], [-2, -33]], "214,220,238", 3); rope([[-7.5, -34], [-1, -32.8]], "126,82,60", 4.4, 1.3);
    paint(way([-40, -26], [-17, -26], [-20, -10], [-36, -10]), "240,184,104", { x: () => { for (const y of [-21, -16]) { k.poly([[-44, y], [-12, y]], false); k.line("rgb(190,124,62)", 1.4); } for (const x of [-35, -30, -25, -20]) { k.poly([[x, -30], [x + (x + 28) * -.15, -8]], false); k.line("rgb(190,124,62)", 1.4); } } });
    const q0 = a * .8 - .75, px = cos(q0) * 9.5, py = sin(q0) * 9.5; k.oval(0, 20, 5.8); k.line(k.rgb(INK), 2.8); k.fill("rgb(255,206,92)"); for (const q of [-1, 1]) { k.poly([[0, 20], [px * q, 20 + py * q]], false); k.line(k.rgb(INK), 4.6); k.poly([[0, 20], [px * q, 20 + py * q]], false); k.line("rgb(226,230,246)", 2.2); paint(rbox(px * q - 5, 18.2 + py * q, 10, 3.8, 1.6), "96,190,250", { w: 1.2 }); }
  } });

  P.add("bus", "أتوبيس", "الأتوبيس", "ride", "اتوبيس|اوتوبيس|اتوبيسات|اتوبيسين|باص|باصات|ميكروباص|ميني باص|حافله", { shadow: false, many: "أتوبيسات", mid: [-1.9, 2.3], draw(k, ms) {
    const c = "255,196,52";
    k.at(0, sin(ms / 90) * .3, 0, 1, () => {
      paint(rbox(-43, 14, 86, 9, 4), "110,104,146"); paint(way([-42, -8], [-41, -29, -33, -31], [0, -34, 34, -31], [42, -30, 42, -22], [42, 20], [42, 23, 39, 23], [-39, 23], [-42, 23, -42, 20]), c, { x: () => { patch(rbox(-50, 5.5, 100, 3.6, 0), "72,58,88"); patch(rbox(-50, 12, 100, 3, 0), "255,240,190", .9); patch(rbox(-50, -40, 100, 13, 0), "255,226,130", .75); } });
      glass(way([-38, -5], [-37, -21, -34, -23], [-29, -24], [-28.5, -2], [-38, -2])); shine(-35.4, -7, 11); for (const x of [-24.6, 8.6, 25]) { glass(rbox(x, -24, 13.4, 19, 3)); shine(x + 4, -8.5, 11); }
      glass(rbox(-8, -24, 13, 44, 3)); k.poly([[-1.5, -23], [-1.5, 19]], false); k.line(k.rgb(INK, .8), 1.4); shine(-6, -8.5, 9, 1.6); paint(oval(-39, 13, 3.4, 3.8), "255,246,190", { w: 1.2 }); paint(rbox(39, 9, 3.6, 7, 1.6), "242,80,76", { w: 1.1 }); paint(rbox(-47, -20, 6, 10, 2.4), "110,104,146", { w: 1.2 });
    });
    for (const x of [-23.5, 23.5]) wheel(x, 25.5, 11.5, "242,80,76", -ms / 230);
  } });

  // ======== things of the house and of play
  P.add("ball", "كورة", "الكورة", "thing", "كوره|كور|كورات|كورتين|كورتي|كره|فوتبول", { shadow: false, g: 1, many: "كور", draw(k, ms) {
    const c = "250,250,255", D = "70,62,98", R = 40, a0 = sin(ms / 900) * .12;
    paint(oval(0, 0, R), c, { a: .26, x: () => {
      const pt = (a, d) => [cos(a) * d * R, sin(a) * d * R], five = (a, d, r, sq) => { const [x, y] = pt(a, d); k.at(x, y, a, [sq, 1], () => { const p = []; for (let i = 0; i < 5; i++) p.push([cos(PI + i * TAU / 5) * r, sin(PI + i * TAU / 5) * r]); ctx.beginPath(); soft(1.4, ...p)(); k.fill(k.rgb(D)); }); };
      for (let i = 0; i < 5; i++) { const a = a0 - PI / 2 + i * TAU / 5, b = a + PI / 5; k.poly([pt(a, .3), pt(a, .66)], false); k.line(k.rgb(D), 2); k.poly([pt(a, .66), pt(b - .1, .78), pt(b + .1, .78), pt(a + TAU / 5, .66)], false); k.line(k.rgb(D), 2); for (const q of [-.1, .1]) { k.poly([pt(b + q, .78), pt(b + q * 1.6, 1.02)], false); k.line(k.rgb(D), 2); } }
      const p = []; for (let i = 0; i < 5; i++) p.push(pt(a0 - PI / 2 + i * TAU / 5, .33)); ctx.beginPath(); soft(1.6, ...p)(); k.fill(k.rgb(D)); for (let i = 0; i < 5; i++) five(a0 - PI / 2 + PI * 0 + i * TAU / 5, .88, 11.4, .62);
    } }); gleam(-18, -20, 7.5, 4.6, -.75, .9); gleam(-27, -9, 1.9, 3, .3, .8);
  } });

  P.add("umbrella", "شمسية", "الشمسية", "thing", "شمسيه|شمسيات|شماسي|شمسيتين|مظله|مظلات|امبريلا", { shadow: true, g: 1, many: "شماسي", draw(k, ms) {
    const C = ["255,98,132", "255,208,84", "92,186,255", "142,214,112", "184,130,255"], X = [-42, -27, -9.5, 9.5, 27, 42];
    k.at(0, 0, sin(ms / 900) * .03, 1, () => {
      k.poly([[0, -42], [0, -34]], false); k.line(k.rgb(INK), 5); k.poly([[0, -42], [0, -34]], false); k.line("rgb(214,220,238)", 2.2); rope([[0, -8], [0, 14], [0, 30]], "214,220,238", 3); rope([[0, 25], [0, 31.6], [-2.2, 36.4], [-7, 38.4], [-11.8, 36.4], [-14, 31.8], [-13.6, 28.4]], "196,124,76", 5);
      const B = (i) => [X[i], i === 0 || i === 5 ? 6 : i === 1 || i === 4 ? 3 : 1.6];
      for (let i = 0; i < 5; i++) { const a = B(i), b = B(i + 1), q = (x) => [x * 1.02, -31 + Math.abs(x) * .16], l = q(a[0]), r = q(b[0]); paint(way([0, -36], [r[0] * .86, r[1], b[0], b[1]], [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 7.4, a[0], a[1]], [l[0] * .86, l[1], 0, -36]), C[i], { w: 1.4 }); }
      paint(oval(0, -36.4, 3, 2.4), "255,240,214", { w: 1.3 }); gleam(-15.4, -14.5, 2, 6.4, .5, .5);
    });
  } });

  P.add("clock", "ساعة", "الساعة", "thing", "ساعه|ساعات|ساعتين|منبه|منبهات|تيك تاك", { shadow: false, g: 1, many: "ساعات", draw(k, ms) {
    const c = "255,96,104", y = "255,206,92", j = ms % 5200 > 4500 ? sin(ms / 22) * .035 : 0;
    k.at(0, 6, j, 1, () => k.at(0, -6, 0, 1, () => {
      both(0, () => { paint(taper([[18, 28], [25, 39]], 7.5, 5), y); });
      rope([[-15, -31], [-9, -40], [9, -40], [15, -31]], "214,220,238", 3); k.poly([[0, -31], [0, -24]], false); k.line(k.rgb(INK), 6); paint(rbox(-5.5, -37, 11, 7, 3), y, { w: 1.3 });
      for (const q of [-1, 1]) k.at(q * 19, -25, q * .62, 1, () => { paint(way([-13, 3], [-13, -12, 0, -13], [13, -12, 13, 3]), y); gleam(-6, -5, 2, 3.6, .5, .65); });
      paint(oval(0, 6, 33, 33), c); paint(oval(0, 6, 25.6), "255,250,238", { w: 1.3, d: 2.4 });
      for (let i = 0; i < 12; i++) { const a = i * PI / 6, big = i % 3 === 0; k.poly([[cos(a) * (big ? 18.6 : 20.6), 6 + sin(a) * (big ? 18.6 : 20.6)], [cos(a) * 22.6, 6 + sin(a) * 22.6]], false); k.line(k.rgb(big ? INK : "160,140,176"), big ? 2.8 : 1.5); }
      k.poly([[0, 6], [-9.5, -1.5]], false); k.line(k.rgb(INK), 3.8); k.poly([[0, 6], [11.5, -8]], false); k.line(k.rgb(INK), 2.8); const s = Math.floor(ms / 1000) * PI / 30 + 2.2; k.poly([[-cos(s) * 4, 6 - sin(s) * 4], [cos(s) * 18, 6 + sin(s) * 18]], false); k.line(k.rgb(c), 1.3); k.oval(0, 6, 3); k.fill(k.rgb(c)); k.line(k.rgb(INK), 1.2);
    }));
  } });

  P.add("key", "مفتاح", "المفتاح", "thing", "مفتاح|مفاتيح|مفتاحين", { shadow: true, many: "مفاتيح", mid: [-2, 1.8], draw(k, ms) {
    const c = "255,200,70", ring = (x, y, r) => () => { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU, true); ctx.closePath(); };
    k.at(0, 0, PI / 4 + sin(ms / 900) * .03, 1, () => {
      const s = path([-50, -19, 50, 19], () => { ctx.moveTo(-14, -5.2); ctx.lineTo(43, -5.2); ctx.quadraticCurveTo(48, -5.2, 48, 0); ctx.quadraticCurveTo(48, 5, 45, 5.2); ctx.lineTo(45, 16); ctx.quadraticCurveTo(45, 18, 43, 18); ctx.lineTo(37, 18); ctx.quadraticCurveTo(35, 18, 35, 16); ctx.lineTo(35, 11); ctx.lineTo(30, 11); ctx.lineTo(30, 16); ctx.quadraticCurveTo(30, 18, 28, 18); ctx.lineTo(23, 18); ctx.quadraticCurveTo(21, 18, 21, 16); ctx.lineTo(21, 5.2); ctx.lineTo(-14, 5.2); ctx.closePath();
        ctx.moveTo(-12, 0); ctx.arc(-30.5, 0, 18.5, 0, TAU); ctx.closePath(); ring(-31.5, 0, 8.6)(); });
      paint(s, c, { d: 2.6, x: () => { k.poly([[-10, -2], [42, -2]], false); k.line("rgba(255,248,210,.85)", 2.2); } }); k.arc(-30.5, 0, 14, 2.7, 4.9); k.line("rgba(255,250,220,.85)", 2.6); paint(rbox(-14, -8, 6.4, 16, 2.4), c, { w: 1.3 });
    });
  } });

  P.add("book", "كتاب", "الكتاب", "thing", "كتاب|كتب|كتابين|كتابي|كراسه|كراريس|قصه|قصص|مجله", { shadow: true, many: "كتب", mid: [0, 4.7], draw(k) {
    const c = "240,82,92";
    paint(way([2, 26], [9.4, 24], [9.4, 41.5], [5.7, 37.6], [2, 41.5]), "92,186,255", { w: 1.3 });
    paint(way([-43, -20], [-43, -24, -39, -24], [0, -10], [39, -24], [43, -24, 43, -20], [43, 28], [43, 32, 38, 31.6], [14, 28, 0, 35], [-14, 28, -38, 31.6], [-43, 32, -43, 28]), c);
    for (const q of [1, -1]) k.at(0, 0, 0, [q, 1], () => { for (const d of [4.4, 2.2]) paint(way([0, -17 + d], [13, -36 + d, 38, -29 + d], [38, 24 + d * .7], [14, 20 + d * .7, 0, 30 + d * .4]), "255,240,214", { w: 1.1, d: 0 }); });
    for (const q of [-1, 1]) paint(way([0, -16], [q * 12, -37.5, q * 38, -30], [q * 38, 23.5], [q * 14, 19, 0, 29]), "255,250,238", { w: 1.4, d: q > 0 ? 2 : 0, x: () => { const g = ctx.createLinearGradient(0, 0, q * 13, 0); g.addColorStop(0, "rgba(150,110,150,.42)"); g.addColorStop(1, "rgba(150,110,150,0)"); ctx.fillStyle = g; ctx.fillRect(-50, -50, 100, 100); } });
    for (const y of [-17.6, -10.4, -3.2, 4, 11.2]) { k.curve(8, y - 4.4, 18, y - 9.4, y > 11 ? 24 : 32, y - 6.6); k.line("rgb(178,162,200)", 2.4); }
    paint(way([-33, -23.6], [-20, -26, -7.6, -20], [-7.6, 6], [-20, .4, -33, 2.4]), "150,218,255", { w: 1.4, x: () => { patch(oval(-25.6, -15, 4.8), "255,206,72"); patch(oval(-13, 8, 17, 13, -.2), "118,204,96"); patch(oval(-32, 8, 13, 9.6), "90,180,84"); } }); for (const y of [9.6, 16.4]) { k.curve(-32.5, y - 2, -20, y - 4.6, -8, y + 2.4); k.line("rgb(178,162,200)", 2.4); }
  } });

  P.add("glasses", "نضارة", "النضارة", "thing", "نضاره|نضارات|نضارتين|نضارتي|نظاره|نظارات|نظارتين", { shadow: true, g: 1, many: "نضارات", draw(k) {
    const c = "176,96,236"; for (const q of [-1, 1]) paint(taper([[q * 39.6, 6], [q * 38, -10], [q * 32.5, -25], [q * 29.5, -31]], 5, 3.6), dk(c, .2), { d: 0 });
    k.curve(-6, 4, 0, -5, 6, 4); k.line(edge(c), 7.6); k.curve(-6, 4, 0, -5, 6, 4); k.line(k.rgb(c), 4.6);
    for (const q of [-1, 1]) { const x = q * 21.6; k.oval(x, 11, 17.4); k.fill("rgba(150,220,255,.5)"); k.poly([[x - 9.5, 16.5], [x + 2, 1]], false); k.line("rgba(255,255,255,.9)", 4.2); k.poly([[x - 1.6, 19.4], [x + 7.6, 7]], false); k.line("rgba(255,255,255,.75)", 2.2);
      k.oval(x, 11, 17.4); k.line(edge(c), 8); k.oval(x, 11, 17.4); k.line(k.rgb(dk(c, .18)), 5); k.at(-.5, -.6, 0, 1, () => { k.oval(x, 11, 17.4); k.line(k.rgb(c), 3.5); }); k.arc(x, 11, 17.7, 3.5, 4.6); k.line(k.rgb(li(c, .65)), 1.4); k.oval(q * 39.6, 5.4, 1.5); k.fill("rgb(255,226,130)"); }
  } });

  P.add("pencil", "قلم", "القلم", "thing", "قلم|اقلام|قلمين|قلمي|قلم رصاص|الم رصاص", { shadow: true, many: "أقلام", mid: [2.4, -2.3], draw(k, ms) {
    const c = "255,196,52";
    k.at(0, 0, -PI / 4 + sin(ms / 900) * .03, 1, () => {
      paint(rbox(38, -10, 14, 20, 6), "255,140,160"); paint(rbox(29.5, -10.6, 11, 21.2, 1.4), "206,212,232", { x: () => { for (const x of [32.6, 37]) { k.poly([[x, -12], [x, 12]], false); k.line("rgb(140,146,180)", 1.3); } } });
      paint(way([-32, -10], [30, -10], [30, 10], [-32, 10], [-36, 7, -32, 3.6], [-37, 0, -32, -3.4], [-36, -7, -32, -10]), c, { d: 0, x: () => { patch(rbox(-50, -12, 100, 8.6, 0), "255,224,120"); patch(rbox(-50, 3.4, 100, 8, 0), "232,146,34"); } });
      paint(way([-32, -10], [-52, 0], [-32, 10], [-35.6, 7, -32, 3.6], [-36.6, 0, -32, -3.4], [-35.6, -7, -32, -10]), "250,216,170", { d: 0, x: () => { patch(way([-31, 1.6], [-54, 0], [-32, 13]), "214,160,110", .55); patch(way([-44.6, -6], [-56, -6], [-56, 6], [-44.6, 6], [-43.4, 0, -44.6, -6]), "70,62,98"); } });
    });
  } });

  P.add("cup", "كوباية", "الكوباية", "thing", "كوبايه|كوبايات|كوبايتين|كوبايتي|كوباي|كوب|اكواب|كبايه|كبايات|مج|فنجان|فناجين|شاي|قهوه|كاكاو", { shadow: true, g: 1, many: "كوبايات", draw(k, ms) {
    const c = "78,196,196";
    for (const [x, i] of [[-17, 0], [-4, 1], [9, 2]]) { const u = (y) => x + sin(y / 5 + i + ms / 380) * 2.4; k.shape([-19, -25, -31, -37, -42].map((y) => [u(y), y]), true); k.line("rgb(178,190,222)", 2.8); }
    k.oval(27, 14, 12, 13.6); k.line(edge(c), 9.4); k.oval(27, 14, 12, 13.6); k.line(k.rgb(dk(c, .14)), 6.4); k.at(-.6, -.7, 0, 1, () => { k.oval(27, 14, 12, 13.6); k.line(k.rgb(c), 4.4); });
    paint(way([-34, -10], [26, -10], [25, 30], [23.6, 41.5, 12, 41.5], [-20, 41.5], [-31.6, 41.5, -33, 30]), c, { x: () => patch(rbox(-50, 31, 100, 3, 0), "255,255,255", .55) });
    k.oval(-4, -10, 30, 6.6); k.line(edge(c), 3); k.fill(k.rgb(li(c, .55))); k.oval(-4, -9, 25.6, 4.4); k.fill("rgb(128,76,56)"); k.oval(-9, -9.6, 13, 1.9); k.fill("rgba(255,226,190,.4)");
    k.at(-4, 17, 0, 1, () => { k.heart(0, 5, 14, edge("255,96,132")); k.heart(0, 4.4, 12, "rgb(255,104,138)"); gleam(-4.4, -.6, 1.7, 1.2, -.6, .75); }); gleam(-27.6, 6, 1.9, 9, .03, .55);
  } });

  P.add("phone", "موبايل", "الموبايل", "thing", "موبايل|موبايلات|موبايلين|موبيل|تليفون|تليفونات|تلفون|ايفون|محمول", { shadow: false, many: "موبايلات", draw(k, ms) {
    const c = "255,108,148", app = (x, y, col, fn) => { k.box(x - 5.2, y - 5.2, 10.4, 10.4, 3); k.fill(k.down(y - 5, y + 5, li(col, .25), col)); k.at(x, y, 0, 1, fn); }, w = "#fff";
    paint(rbox(-24, -42, 48, 84, 9), c); paint(rbox(-20.4, -38, 40.8, 76, 6), "70,110,220", { w: 1.3, d: 0, x: () => { const g = ctx.createLinearGradient(-20, -38, 20, 38); g.addColorStop(0, "rgb(120,214,255)"); g.addColorStop(.55, "rgb(118,130,250)"); g.addColorStop(1, "rgb(206,120,240)"); ctx.fillStyle = g; ctx.fillRect(-30, -45, 60, 90); } });
    k.box(-6.5, -36, 13, 3.2, 1.6); k.fill(k.rgb(INK));
    app(-12.4, -23, "255,190,60", () => { for (let i = 0; i < 8; i++) { k.poly([[0, 0], [cos(i * PI / 4) * 4, sin(i * PI / 4) * 4]], false); k.line(w, .9); } k.oval(0, 0, 2.2); k.fill(w); }); app(0, -23, "255,92,110", () => k.heart(0, 1.3, 3.8, w)); app(12.4, -23, "90,200,120", () => { k.poly([[-1.8, -2.8], [3, 0], [-1.8, 2.8]]); k.fill(w); k.line(w, 1); });
    app(-12.4, -10, "160,110,240", () => { k.oval(-1.6, 2.2, 1.6, 1.3); k.fill(w); k.poly([[-.3, 2], [-.3, -3], [2.8, -2.2]], false); k.line(w, 1); }); app(0, -10, "60,190,210", () => k.star(0, .2, 3.4, w)); app(12.4, -10, "255,140,70", () => { k.box(-3.4, -2, 6.8, 4.8, 1.2); k.fill(w); k.oval(0, .4, 1.5); k.fill("rgb(255,140,70)"); });
    const q = 1 + .05 * sin(ms / 260); k.at(0, 17, 0, q, () => { k.oval(0, 0, 12.4); k.fill("rgba(255,255,255,.28)"); k.oval(0, 0, 9.8); k.fill("rgb(72,204,112)"); k.line("rgb(36,140,80)", 1.1); k.at(0, 0, -.75, 1, () => { k.arc(0, 4.6, 6.8, -2.45, -.69); k.line(w, 2.7); for (const s of [-1, 1]) { k.box(s * 5.2 - 1.9, -1.4, 3.8, 4.2, 1.3); k.fill(w); } }); });
    k.box(-7, 34, 14, 1.8, .9); k.fill("rgba(255,255,255,.85)"); k.poly([[-17, -6], [-6, -36]], false); k.line("rgba(255,255,255,.16)", 6);
  } });

  P.add("lamp", "أباجورة", "الأباجورة", "thing", "اباجوره|ابجوره|اباجورات|اباجورتين|لمبه|لمبات|لمبتين|لمض|نور|انوار|مصباح|مصابيح", { shadow: true, g: 1, many: "أباجورات", draw(k, ms) {
    const c = "255,206,92", s = "110,190,240";
    paint(way([-3, -2], [3, -2], [3, 10], [13, 14, 13, 25], [13, 34, 5, 36], [-5, 36], [-13, 34, -13, 25], [-13, 14, -3, 10]), s, { x: () => patch(rbox(-20, 21, 40, 5, 0), "255,250,238", .85) }); gleam(-7, 19, 1.8, 3.4, .5, .65); paint(rbox(-19, 34.5, 38, 7.4, 3.6), "196,124,76");
    k.poly([[13, -4], [13, 9]], false); k.line(k.rgb("190,150,110"), 1.4); k.oval(13, 11 + sin(ms / 500) * .4, 2.6); k.fill("rgb(255,108,138)"); k.line(edge("255,108,138"), 1.2);
    k.oval(0, -4, 9, 6.5); k.fill("rgb(255,246,190)"); k.line(edge(c), 1.4);
    paint(way([-17, -40], [17, -40], [21, -39.4, 22, -36], [33.4, -9], [34, -4, 29, -3.4], [0, .8, -29, -3.4], [-34, -4, -33.4, -9], [-22, -36], [-21, -39.4, -17, -40]), c, { a: .18, x: () => { const g = ctx.createRadialGradient(0, -8, 2, 0, -12, 30); g.addColorStop(0, "rgba(255,255,226,.95)"); g.addColorStop(1, "rgba(255,240,170,0)"); ctx.fillStyle = g; ctx.fillRect(-50, -50, 100, 60); patch(rbox(-50, -42, 100, 4.4, 0), "255,132,96"); k.curve(-40, -7.6, 0, -1, 40, -7.6); k.line("rgb(255,132,96)", 4.4); for (const x of [-20, -7, 7, 20]) k.star(x, -21 + Math.abs(x) * .06, 3.4, "rgba(255,150,96,.8)"); } });
  } });

  P.add("balloon", "بالونة", "البالونة", "thing", "بالونه|بالون|بالونات|بالونتين|بلالين|بلونه|بلونات|نفاخه", { shadow: true, g: 1, many: "بالونات", draw(k, ms) {
    const c = "255,78,98", w = sin(ms / 620);
    k.shape([[0, 24], [3 + w, 29], [-3 - w, 34], [3 + w * 1.4, 39], [0 + w, 44]], true); k.line(edge("190,170,200"), 2.6); k.shape([[0, 24], [3 + w, 29], [-3 - w, 34], [3 + w * 1.4, 39], [0 + w, 44]], true); k.line("rgb(226,214,236)", 1.2);
    k.at(0, 24, w * .025, 1, () => k.at(0, -24, 0, 1, () => { paint(way([-1.6, 17], [1.6, 17], [5.4, 23.5, 5, 25], [0, 27, -5, 25], [-5.4, 23.5, -1.6, 17]), dk(c, .14)); paint(way([0, -44], [20, -44, 31, -28, 31, -12], [31, 4, 14, 14, 2.6, 19.4], [0, 20.6, -2.6, 19.4], [-14, 14, -31, 4, -31, -12], [-31, -28, -20, -44, 0, -44]), c); gleam(-15, -26, 5, 9, .55, .7); gleam(-22, -11, 2, 3.4, .1, .55); k.arc(0, -14, 24.5, .25, 1.1); k.line("rgba(255,255,255,.3)", 2.6); }));
  } });

  // ======== the sky and the garden (what is in the sky smiles)
  P.add("sun", "شمس", "الشمس", "nature", "شمس|شموس|شمسين|شموسه", { shadow: true, g: 1, many: "شموس", draw(k, ms) {
    const c = "255,206,66", o = "255,152,46", a = sin(ms / 1500) * .12;
    paint(rays(0, 0, 25, 43.5, 12, a), o, { d: 2 }); paint(oval(0, 0, 26.5), c, { l: .5 });
    eye(-9, -4, 3.9, ms); eye(9, -4, 3.9, ms); cheek(-15.5, 4.6, 4.4); cheek(15.5, 4.6, 4.4); smile(0, 4.6, 14, 1.8); gleam(-14, -16.5, 5.4, 2.8, -.7, .6);
  } });

  P.add("moon", "قمر", "القمر", "nature", "قمر|قمرين|اقمار|هلال", { shadow: true, many: "أقمار", draw(k, ms) {
    const c = "255,222,110", m = path([-39, -41, 36, 41], () => { ctx.moveTo(23.4, -35); ctx.arc(2, 0, 41, -1.022, .626, true); ctx.arc(22, -4, 31, 1.131, -1.526); ctx.closePath(); });
    k.at(0, 0, sin(ms / 1100) * .03 - .1, 1, () => { paint(m, c, { x: () => { for (const [x, y, r] of [[-17, -27, 3.8], [-33, -13, 2.8], [-3, 29, 4.2], [-19, 24, 2.6], [15, 34, 2.4]]) patch(oval(x, y, r, r * .92), "236,180,72", .6); } });
      for (const x of [-30.8, -18]) { k.curve(x - 3.7, -3.6, x, 1.8, x + 3.7, -3.6); k.line(k.rgb(INK), 1.8); for (const [u, v, w] of [[-3.1, -2.6, -2], [0, -.7, 0], [3.1, -2.6, 2]]) { k.poly([[x + u, v], [x + u + w, v + 2.5]], false); k.line(k.rgb(INK), 1); } } cheek(-34, 5.2, 3.4, .75); cheek(-15.4, 5.2, 3.4, .75); smile(-24.6, 5.6, 8.4, 1.7); gleam(-28.4, -21.4, 2.4, 6, .6, .6); });
  } });

  P.add("star", "نجمة", "النجمة", "nature", "نجمه|نجوم|نجمات|نجمتين|نجم|نجمايه", { shadow: true, g: 1, many: "نجوم", draw(k, ms) {
    const c = "255,212,70", p = []; for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i % 2 ? 22.5 : 43; p.push([cos(a) * r, 3 + sin(a) * r, i % 2 ? 6 : 6]); }
    k.at(0, 0, sin(ms / 900) * .06, 1.15, () => { paint(soft(6, ...p), c, { l: .55, w: 1.5 }); eye(-7.6, .5, 3.7, ms); eye(7.6, .5, 3.7, ms); cheek(-14, 7.6, 3.8); cheek(14, 7.6, 3.8); smile(0, 7.6, 10, 1.7); gleam(-5.4, -22, 2.2, 6, .32, .65); });
  } });

  P.add("flower", "وردة", "الوردة", "nature", "ورده|ورد|وردات|وردتين|وردايه|ورود|زهره|زهور|زهرات", { shadow: true, g: 1, many: "وردات", draw(k, ms) {
    const c = "255,112,164", g = "96,190,88", w = sin(ms / 900) * .05;
    k.at(0, 42, w, 1, () => k.at(0, -42, 0, 1, () => {
      k.curve(0, 4, 2.5, 24, 0, 41); k.line(edge(g), 6.8); k.curve(0, 4, 2.5, 24, 0, 41); k.line(k.rgb(g), 3.8);
      paint(way([1, 36], [6, 20, 24, 17], [25, 32, 1, 38]), g); k.curve(3, 35, 11, 26, 20, 21); k.line(k.rgb(dk(g, .4)), 1.1); paint(way([-0, 30], [-7, 15, -24, 14], [-24, 28, -0, 33]), g); k.curve(-2, 30, -11, 22, -20, 17); k.line(k.rgb(dk(g, .4)), 1.1);
      for (let i = 0; i < 8; i++) if (i % 2) k.at(0, -14, i * PI / 4, 1, () => paint(oval(0, -17.6, 8.4, 11.6), dk(c, .12))); for (let i = 0; i < 8; i++) if (!(i % 2)) k.at(0, -14, i * PI / 4, 1, () => paint(oval(0, -17, 9.4, 12), c));
      paint(oval(0, -14, 10.6), "255,208,76"); for (const [x, y] of [[-3.6, -17], [2.6, -18], [5, -13], [0, -12.6], [-5, -11], [1.6, -8]]) { k.oval(x, y, 1.1); k.fill("rgb(222,142,40)"); }
    }));
  } });

  P.add("tree", "شجرة", "الشجرة", "nature", "شجره|شجر|شجرات|شجرتين|شجرايه|اشجار|سجره|سجر", { shadow: true, g: 1, many: "شجرات", draw(k, ms) {
    const c = "104,198,86", b = "168,110,70", w = sin(ms / 1200) * .02;
    paint(way([-7, 8], [7, 8], [7, 26, 9, 34], [11, 41, 17, 42], [0, 43.5, -17, 42], [-11, 41, -9, 34], [-7, 26, -7, 8]), b, { x: () => { for (const [x, y] of [[-2, 20], [3, 28], [-3.5, 34]]) { k.curve(x, y - 4, x + .6, y, x, y + 4); k.line(k.rgb(dk(b, .35)), 1.4); } } });
    k.poly([[2, 21], [12, 11]], false); k.line(edge(b), 7); k.poly([[2, 21], [12, 11]], false); k.line(k.rgb(b), 4);
    k.at(0, 14, w, 1, () => k.at(0, -14, 0, 1, () => {
      paint([oval(0, -14, 24, 22), oval(-24, -1, 16.5, 15), oval(24, -1, 16.5, 15), oval(-19, -20, 15.5, 14.5), oval(19, -20, 15.5, 14.5), oval(0, -29.5, 16, 14), oval(0, 4, 17, 11.5)], c, { x: () => { for (const [x, y, r] of [[-20, -23, 9], [1, -32, 9.5], [-25, -3, 9], [18, -22, 8]]) patch(oval(x - 1, y - 1.5, r, r * .84), li(c, .3), .55); } });
      for (const [x, y, r, u, v] of [[-19, -20, 11, -.1, 1.25], [3, -27, 10.5, -.2, 1.2], [21, -17, 10, .2, 1.5], [-24, -1, 11, .1, 1.35], [2, -8, 12, .1, 1.3], [25, 0, 10.5, .2, 1.4]]) { k.arc(x, y, r, u, v); k.line(k.rgb(dk(c, .4)), 1.6); }
    }));
  } });

  P.add("cloud", "سحابة", "السحابة", "nature", "سحابه|سحاب|سحابات|سحابتين|سحب|غيمه|غيمات|غيوم|غيم", { shadow: true, g: 1, many: "سحابات", mid: [0, -2.7], draw(k, ms) {
    const c = "196,224,255", y = sin(ms / 900) * .8;
    k.at(0, y + 1, 0, 1, () => { paint([oval(-4, -10, 21, 20.5), oval(-25, 6, 17.5, 16.5), oval(19, -3, 18, 17.5), oval(30, 9.5, 13, 12.6), rbox(-37, 4, 74, 19, 9.5)], c, { w: 1.7, a: .22, l: .9 }); eye(-9, 1.6, 4, ms); eye(9, 1.6, 4, ms); cheek(-16.4, 9.6, 4.4); cheek(16.4, 9.6, 4.4); smile(0, 9, 12, 1.7); gleam(-12, -20, 6.4, 3.4, -.5, .9); });
  } });

  // ======== clothes
  P.add("shoe", "جزمة", "الجزمة", "wear", "جزمه|جزم|جزمتين|جزمتي|كوتشي|كوتشيات|كوتش|شوز|حذاء|بوت", { shadow: true, g: 1, many: "جزم", draw(k) {
    const c = "78,150,246", w = "255,252,244";
    paint(way([-42, 22], [-43, 34, -36, 34], [36, 34], [43, 34, 42, 24], [41, 18], [-40, 16]), w, { x: () => { patch(rbox(-50, 28.6, 100, 3, 0), "255,98,110"); } });
    paint(way([-41, 20], [-42, 7, -28, 3], [-15, 0, -8, -10], [-1, -22, 2, -28], [5, -33, 11, -30], [18, -26, 27, -30], [33, -33, 36, -27], [38, -8, 41, 6], [42, 16, 41, 21], [0, 24, -41, 20]), c, { x: () => { patch(way([-44, 24], [-44, 4, -28, 2], [-19, 6, -19, 24]), w); patch(way([30, 26], [28, 12, 37, 2], [48, 0], [48, 26]), "255,206,92"); k.star(14.5, 5.5, 8.4, "rgb(255,252,244)"); } });
    k.curve(-28, 3.4, -19, 7, -19, 22.6); k.line(edge(c), 1.3); paint(way([1, -27], [5, -34, 11, -30.4], [19, -26, 27, -30.4], [33, -33.6, 36, -27], [36, -23], [22, -20, 13, -22.6], [4, -25, 1, -27]), "255,98,110", { w: 1.4 });
    for (const [x, y] of [[-14.5, -1], [-8.4, -8.4], [-3.6, -16]]) { k.poly([[x - 1, y - 1.4], [x + 9, y + 5.4]], false); k.line(edge(c), 5.4); k.poly([[x - 1, y - 1.4], [x + 9, y + 5.4]], false); k.line(k.rgb(w), 2.8); }
  } });

  P.add("hat", "طاقية", "الطاقية", "wear", "طاقيه|طواقي|طاقيات|طاقيتين|كاب|كابات|برنيطه|برانيط|بورنيطه|قبعه|قبعات", { shadow: true, g: 1, many: "طواقي", mid: [-1, -3.7], draw(k) {
    const c = "255,92,96", b = "74,140,244";
    paint(way([-9, 11], [-28, 10, -41, 18], [-46, 23, -41, 27], [-24, 27, 0, 24], [8, 20, 10, 12]), b, { x: () => { k.curve(-44, 21, -24, 13, 4, 16); k.line("rgba(255,255,255,.4)", 1.8); } });
    paint(way([-14, 16], [-20, -30, 14, -31], [44, -30, 41, 18], [41, 22, 36, 21.4], [10, 13, -12, 20], [-14.4, 20, -14, 16]), c, { x: () => { patch(way([14, -34], [60, -36], [60, 30], [26, 26], [32, -14, 14, -34]), "255,206,92"); patch(way([14, -34], [-6, -14, -3, 24], [-30, 24], [-30, -34]), "255,122,112"); } });
    k.curve(13, -31, -7, -12, -3.6, 16.6); k.line(edge(c), 1.3); k.curve(13, -31, 31, -12, 27, 17.4); k.line(edge(c), 1.3); paint(oval(13, -31.4, 4.6, 3.2), b, { w: 1.4 }); k.star(11.5, -5, 8.6, edge(c)); k.star(11.5, -5, 7.4, "rgb(255,250,238)"); gleam(-7.4, -10, 1.9, 6.4, .3, .5);
    k.curve(-13, 14, 12, 7.6, 39.6, 15.6); k.line("rgba(255,255,255,.55)", 1.1);
  } });

  P.add("sock", "شراب", "الشراب", "wear", "شراب|شرابات|شرابين|شرابي|جوارب|جورب", { shadow: true, many: "شرابات", mid: [-7, -.5], draw(k) {
    const c = "255,250,240", r = "255,96,130", b = "92,186,255";
    paint(way([-7, -34], [22, -34], [22, 2], [24, 16, 20, 25], [15, 35, 2, 36], [-18, 41, -30, 40.5], [-42, 38, -41, 26], [-39, 17, -26, 14], [-10, 11, -7, 0]), c, { x: () => { for (const [y, q] of [[-22, r], [-11.6, b], [-1.2, "255,206,84"]]) patch(rbox(-20, y, 60, 5.6, 0), q); patch(oval(23, 24, 13, 15), r); patch(way([-50, 0], [-25, 8], [-20, 25, -22, 46], [-50, 46]), b); k.poly([[-18.6, 13], [-14.6, 38]], false); k.line("rgb(255,206,84)", 4.2); } });
    paint(rbox(-10.4, -42, 35.6, 12, 4.6), r, { x: () => { for (let x = -6; x < 26; x += 5) { k.poly([[x, -39.6], [x, -32.6]], false); k.line(k.rgb(dk(r, .3), .7), 1.4); } } });
  } });

  P.add("dress", "فستان", "الفستان", "wear", "فستان|فساتين|فستانين|فستاني|جيبه|جونله", { shadow: true, many: "فساتين", draw(k, ms) {
    const c = "255,122,176", d = "190,120,244", w = sin(ms / 800) * .8;
    both(0, () => paint(way([11, -34], [24, -39, 31, -27], [34, -19, 27, -15.6], [21, -15, 15, -20]), c));
    paint(way([-14, -39], [-8, -28, 0, -28], [8, -28, 14, -39], [19, -37], [15, -20, 15, -8], [-15, -8], [-15, -20, -19, -37]), c);
    paint(way([-14, -7], [14, -7], [26, 10, 41 + w, 31], [42 + w, 36, 37 + w, 36.4], [33 + w, 42, 27, 38.6], [20, 43.6, 13.4, 39.6], [7, 44, 0, 40], [-7, 44, -13.4, 39.6], [-20, 43.6, -27, 38.6], [-33 - w, 42, -37 - w, 36.4], [-42 - w, 36, -41 - w, 31], [-26, 10, -14, -7]), c, { x: () => { k.curve(-46, 29, 0, 41, 46, 29); k.line("rgb(255,236,246)", 3.4); for (const [x, y] of [[-8, 5], [8, 5], [0, 14], [-17, 16], [17, 16], [-9, 25], [9, 25], [-27, 25], [27, 25]]) patch(oval(x, y, 2.5), "255,236,246"); } });
    paint(rbox(-16, -12, 32, 7, 3), d, { w: 1.4 }); both(0, () => { paint(way([1, -8.6], [8, -18, 14, -14], [16, -8, 13, -3.6], [8, -1, 1, -8.6]), d, { w: 1.3 }); paint(way([1, -7], [7, 0, 8.6, 8], [4, 6.6], [2.4, 8.6], [0, 0, 1, -7]), dk(d, .1), { w: 1.2 }); }); paint(oval(0, -8.6, 3.4, 3.2), li(d, .2), { w: 1.3 });
    k.curve(-13.6, -36.6, -8, -25.4, 0, -25.4); k.line("rgb(255,236,246)", 1.8); k.curve(13.6, -36.6, 8, -25.4, 0, -25.4); k.line("rgb(255,236,246)", 1.8);
  } });
})(typeof window === "undefined" ? globalThis : window);
