// Night 1 (Dec 21, his ask of Dec 20 «اللي برسمه بصباعي تفهمه وتلعب بيه او ترد عليه», and tonight «استغلال ال resources
// المحليه للتابلت»): what his finger draws on her face, understood ON the tablet in a millisecond, no internet, no model:
// the $1 Unistroke Recognizer (Wobbrock, Wilson & Li, UIST 2007; the algorithm, written here from the paper: resample
// to 64 points, turn by the indicative angle, scale to a square, centre, then the best angle within ±45° by a golden-
// section search; score = 1 − distance / half the square's diagonal). The templates are drawn by maths below (each
// both ways round): a heart, a five-point star, a tick, a circle, a smile. A stroke must be big and clear enough
// (`ok`), so petting / tickling strokes stay what they were. Pure (no DOM): face.js calls Shapes.match(points).
// Plain ES5, one IIFE; loading it never throws.
(function (root) {
  "use strict";
  var N = 64, SIZE = 250, HALF_DIAG = 0.5 * Math.sqrt(2 * SIZE * SIZE), RANGE = Math.PI / 4, PREC = Math.PI / 90, PHI = 0.5 * (Math.sqrt(5) - 1);

  function pathLen(p) { var d = 0; for (var i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return d; }
  function resample(pts, n) {
    var I = pathLen(pts) / (n - 1), D = 0, out = [pts[0].slice()], p = pts.map(function (q) { return q.slice(); });
    for (var i = 1; i < p.length; i++) {
      var d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
      if (D + d >= I && d > 0) {
        var t = (I - D) / d, q = [p[i - 1][0] + t * (p[i][0] - p[i - 1][0]), p[i - 1][1] + t * (p[i][1] - p[i - 1][1])];
        out.push(q); p.splice(i, 0, q); D = 0;
      } else D += d;
    }
    while (out.length < n) out.push(p[p.length - 1].slice());
    return out.slice(0, n);
  }
  function centroid(p) { var x = 0, y = 0; for (var i = 0; i < p.length; i++) { x += p[i][0]; y += p[i][1]; } return [x / p.length, y / p.length]; }
  function rotate(p, a) {
    var c = centroid(p), cs = Math.cos(a), sn = Math.sin(a);
    return p.map(function (q) { var dx = q[0] - c[0], dy = q[1] - c[1]; return [dx * cs - dy * sn + c[0], dx * sn + dy * cs + c[1]]; });
  }
  function box(p) {
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (var i = 0; i < p.length; i++) { x0 = Math.min(x0, p[i][0]); y0 = Math.min(y0, p[i][1]); x1 = Math.max(x1, p[i][0]); y1 = Math.max(y1, p[i][1]); }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function norm(pts) {
    var p = resample(pts, N), c = centroid(p);
    p = rotate(p, -Math.atan2(c[1] - p[0][1], c[0] - p[0][0]));
    var b = box(p), w = Math.max(b.w, 1e-6), h = Math.max(b.h, 1e-6);
    p = p.map(function (q) { return [q[0] * SIZE / w, q[1] * SIZE / h]; });
    c = centroid(p);
    return p.map(function (q) { return [q[0] - c[0], q[1] - c[1]]; });
  }
  function pathDist(a, b) { var d = 0; for (var i = 0; i < a.length; i++) d += Math.hypot(a[i][0] - b[i][0], a[i][1] - b[i][1]); return d / a.length; }
  function distAt(p, t, a) { return pathDist(rotate(p, a), t); }
  function bestAngle(p, t) {
    var a = -RANGE, b = RANGE, x1 = PHI * a + (1 - PHI) * b, f1 = distAt(p, t, x1), x2 = (1 - PHI) * a + PHI * b, f2 = distAt(p, t, x2);
    while (Math.abs(b - a) > PREC) {
      if (f1 < f2) { b = x2; x2 = x1; f2 = f1; x1 = PHI * a + (1 - PHI) * b; f1 = distAt(p, t, x1); }
      else { a = x1; x1 = x2; f1 = f2; x2 = (1 - PHI) * a + PHI * b; f2 = distAt(p, t, x2); }
    }
    return Math.min(f1, f2);
  }

  // ---- the templates, by maths (screen coordinates: y grows down)
  function curve(f, n, t0, t1) { var o = []; for (var i = 0; i <= n; i++) o.push(f(t0 + (t1 - t0) * i / n)); return o; }
  var RAW = {
    // from the notch at the top, round one lobe, down to the point, up the other lobe
    heart: curve(function (t) { return [16 * Math.pow(Math.sin(t), 3), -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; }, 80, 0, 2 * Math.PI),
    // a pentagram in one stroke, from the top point
    star: [0, 2, 4, 1, 3, 0].map(function (k) { var a = -Math.PI / 2 + k * 2 * Math.PI / 5; return [Math.cos(a) * 100, Math.sin(a) * 100]; }),
    tick: [[0, 50], [35, 100], [100, -20]],
    circle: curve(function (t) { return [Math.cos(t) * 100, Math.sin(t) * 100]; }, 64, -Math.PI / 2, 1.5 * Math.PI),
    smile: curve(function (t) { return [Math.cos(t) * 100, Math.sin(t) * 100]; }, 40, Math.PI, 0)   // the lower half, left to right
  };
  var T = [];
  Object.keys(RAW).forEach(function (name) {
    var p = RAW[name], dense = [];
    for (var i = 1; i < p.length; i++) for (var k = 0; k < 8; k++) dense.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / 8, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / 8]);
    dense.push(p[p.length - 1]);
    T.push({ name: name, pts: norm(dense) });
    T.push({ name: name, pts: norm(dense.slice().reverse()) });   // drawn the other way round
  });

  /** is this stroke big and clear enough to be a drawing (not a pat or a tickle)? */
  function ok(pts) {
    if (!pts || pts.length < 12) return false;
    var b = box(pts), L = pathLen(pts);
    return L >= 260 && Math.max(b.w, b.h) >= 120 && Math.min(b.w, b.h) >= 45;
  }
  /** a smile is a U (both ends high, the low point between them); a tick's low point is left of its middle and one
   *  end is its top right. Screen y grows down. */
  function upright(name, pts, b) {
    var lo = 0; for (var i = 1; i < pts.length; i++) if (pts[i][1] > pts[lo][1]) lo = i;
    var a = pts[0], z = pts[pts.length - 1], maxY = b.y + b.h;
    if (name === "smile") return a[1] < maxY - .3 * b.h && z[1] < maxY - .3 * b.h && Math.abs(a[0] - z[0]) > .6 * b.w && lo > 2 && lo < pts.length - 3;
    var tr = function (p) { return p[1] <= b.y + .4 * b.h && p[0] >= b.x + .6 * b.w; };
    return pts[lo][0] < b.x + .72 * b.w && (tr(a) || tr(z));
  }
  /** points [[x, y] …] → {name, score} or null (under the line, or not a drawing) */
  function match(pts, line) {
    if (!ok(pts)) return null;
    var p = norm(pts), best = null, d = Infinity;
    for (var i = 0; i < T.length; i++) { var x = bestAngle(p, T[i].pts); if (x < d) { d = x; best = T[i].name; } }
    var score = 1 - d / HALF_DIAG;
    // a heart, a star and a circle are round-ish shapes: a long flat stroke is never one of them
    var b = box(pts), flat = Math.min(b.w, b.h) / Math.max(b.w, b.h);
    if ((best === "heart" || best === "star" || best === "circle") && flat < .45) return null;
    // night 1 (review): $1 ignores which way up: a frown-shaped pat over her head or an L swipe matched smile / tick
    if ((best === "smile" || best === "tick") && !upright(best, pts, b)) return null;
    return score >= (line || .8) ? { name: best, score: Math.round(score * 1000) / 1000 } : null;
  }
  var api = { match: match, ok: ok, upright: upright, names: Object.keys(RAW), _raw: RAW, _norm: norm, N: N };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Shapes = api;
})(typeof window !== "undefined" ? window : this);
