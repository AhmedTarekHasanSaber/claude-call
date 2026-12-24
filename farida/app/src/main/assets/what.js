/* what.js: what a finger drew on her screen. A small net runs here, on the tablet, nothing is sent anywhere.
 * The weights (what-w.js) and the picture made from the strokes must stay as tools/draws/train.py makes them.
 * FaridaSees.of([{pts:[[x,y],…]},…]) → {id, p, fam, top:[[id,p]×5], ms} | null ; .name(id) → {ar, f, fam} */
(function () {
  "use strict";
  var G = typeof window !== "undefined" ? window : globalThis;
  var N = 32, MARGIN = 2, STEP = 0.5, MOST = 4000, AREA = N * N;
  // smaller than this on a 1280x800 screen is a touch, not a drawing
  var DOT = 10, FAR = 1e6, MANY = 400, LONG = 30000;
  var ink = new Float64Array(AREA), when = new Float64Array(AREA), ends = new Float64Array(AREA), pic = new Float32Array(3 * AREA);
  var net = null;

  function load() {
    var W = G.FaridaSeesW;
    if (!W) return null;
    function bytes(b64) {
      var s = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("binary");
      var u = new Uint8Array(s.length);
      for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
      return u;
    }
    var q = new Int8Array(bytes(W.q).buffer), f = new Float32Array(bytes(W.f).buffer), qi = 0, fi = 0;
    // weights are whole numbers with one scale per output
    function weights(rows, len) {
      var w = new Float32Array(rows * len), scale = f.subarray(fi, fi += rows);
      for (var r = 0; r < rows; r++) for (var i = 0; i < len; i++) w[r * len + i] = q[qi++] * scale[r];
      return w;
    }
    function buf(ch, n) { return new Float32Array(ch * (n + 2) * (n + 2)); }
    var convs = [], ci = 3, n = N;
    W.widths.forEach(function (co, k) {
      var c = { ci: ci, co: co, n: n, pool: W.pool[k], w: weights(co, ci * 9) };
      c.b = f.slice(fi, fi += co);
      c.out = buf(co, n);
      if (c.pool) n /= 2;
      c.next = c.pool ? buf(co, n) : c.out;
      ci = co; convs.push(c);
    });
    var flat = ci * n * n;
    var d1 = { w: weights(W.fc, flat) }; d1.b = f.slice(fi, fi += W.fc);
    var d2 = { w: weights(W.ids.length, W.fc) }; d2.b = f.slice(fi, fi += W.ids.length);
    return { ids: W.ids, names: W.names, T: W.T, convs: convs, d1: d1, d2: d2, n: n, ci: ci, in: buf(3, N),
      x: new Float32Array(flat), h: new Float32Array(W.fc), z: new Float64Array(W.ids.length), p: new Float64Array(W.ids.length) };
  }

  /* --- the picture --- */
  function splat(a, at, x, y, v) {
    if (x >= 0 && x < N && y >= 0 && y < N) a[y * N + x] += at * v;
  }
  // one point of ink shared between the four pixels around it
  function dab(a, b, px, py, v, v2) {
    var u = px - 0.5, t = py - 0.5, x = Math.floor(u), y = Math.floor(t), fx = u - x, fy = t - y;
    var k00 = (1 - fx) * (1 - fy), k01 = (1 - fx) * fy, k10 = fx * (1 - fy), k11 = fx * fy;
    splat(a, k00, x, y, v); splat(a, k01, x, y + 1, v); splat(a, k10, x + 1, y, v); splat(a, k11, x + 1, y + 1, v);
    if (b) { splat(b, k00, x, y, v2); splat(b, k01, x, y + 1, v2); splat(b, k10, x + 1, y, v2); splat(b, k11, x + 1, y + 1, v2); }
  }

  // whatever comes in → list of strokes of finite points, never too many
  function clean(strokes) {
    var out = [], all = 0, i, j;
    if (!strokes || typeof strokes.length !== "number") return out;
    for (i = 0; i < strokes.length && out.length < MANY; i++) {
      var pts = strokes[i] && strokes[i].pts;
      if (!pts || typeof pts.length !== "number") continue;
      var s = [], every = Math.max(1, Math.ceil(pts.length / LONG));
      for (j = 0; j < pts.length; j += every) {
        var p = pts[j];
        if (p && typeof p[0] === "number" && typeof p[1] === "number" && Math.abs(p[0]) < FAR && Math.abs(p[1]) < FAR) s.push(p);
      }
      if (s.length) { out.push(s); all += s.length; }
    }
    return out;
  }

  /* channels: the lines, when they were drawn, where each starts and ends. false = nothing to see. */
  function picture(strokes) {
    var S = clean(strokes), i, j, p;
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (i = 0; i < S.length; i++) for (j = 0; j < S[i].length; j++) {
      p = S[i][j];
      if (p[0] < x0) x0 = p[0];
      if (p[0] > x1) x1 = p[0];
      if (p[1] < y0) y0 = p[1];
      if (p[1] > y1) y1 = p[1];
    }
    var size = Math.max(x1 - x0, y1 - y0);
    if (!(size >= DOT)) return false;
    var scale = (N - 2 * MARGIN) / size, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, half = N / 2;
    function X(p) { return (p[0] - cx) * scale + half; }
    function Y(p) { return (p[1] - cy) * scale + half; }
    var total = 0;
    for (i = 0; i < S.length; i++) for (j = 1; j < S[i].length; j++) {
      var dx = X(S[i][j]) - X(S[i][j - 1]), dy = Y(S[i][j]) - Y(S[i][j - 1]);
      total += Math.sqrt(dx * dx + dy * dy);
    }
    var step = Math.max(STEP, total / MOST), over = Math.max(total, 1e-9), done = 0;
    ink.fill(0); when.fill(0); ends.fill(0);
    for (i = 0; i < S.length; i++) {
      var s = S[i], n = s.length, ax = X(s[0]), ay = Y(s[0]);
      dab(ends, null, ax, ay, 1);
      dab(ends, null, X(s[n - 1]), Y(s[n - 1]), 1);
      if (n === 1) { dab(ink, when, ax, ay, 0.7, 0.7 * (done / over)); continue; }
      for (j = 1; j < n; j++) {
        var bx = X(s[j]), by = Y(s[j]), ex = bx - ax, ey = by - ay, len = Math.sqrt(ex * ex + ey * ey);
        var m = Math.max(1, Math.ceil(len / step)), w = len / m;
        for (var k = 0; k < m; k++) {
          var f = (k + 0.5) / m;
          dab(ink, when, ax + ex * f, ay + ey * f, w, w * ((done + len * f) / over));
        }
        done += len; ax = bx; ay = by;
      }
    }
    for (i = 0; i < AREA; i++) {
      var v = ink[i], one = v < 1 ? v : 1;
      pic[i] = one;
      pic[AREA + i] = v > 1e-9 ? when[i] / v * one : 0;
      pic[2 * AREA + i] = ends[i] < 1 ? ends[i] : 1;
    }
    return true;
  }

  /* --- the net --- */
  // 3x3 convolution, two outputs at a time so that they share the nine reads
  function conv(inp, c) {
    var out = c.out, W = c.w, ci = c.ci, co = c.co, n = c.n, s = n + 2, S = s * s;
    var o, i, x, y;
    for (o = 0; o < co; o += 2) {
      var ob = o * S, ob2 = ob + S;
      out.fill(c.b[o], ob, ob2);
      out.fill(c.b[o + 1], ob2, ob2 + S);
      for (i = 0; i < ci; i++) {
        var ib = i * S, k = (o * ci + i) * 9, m = k + ci * 9;
        var a = W[k], b = W[k + 1], d = W[k + 2], e = W[k + 3], f = W[k + 4], g = W[k + 5], h = W[k + 6], j = W[k + 7], l = W[k + 8];
        var A = W[m], B = W[m + 1], D = W[m + 2], E = W[m + 3], F = W[m + 4], H = W[m + 5], I = W[m + 6], J = W[m + 7], L = W[m + 8];
        for (y = 1; y <= n; y++) {
          var p = ib + y * s + 1, q = ob + y * s + 1, r = ob2 + y * s + 1;
          for (x = 0; x < n; x++, p++, q++, r++) {
            var v0 = inp[p - s - 1], v1 = inp[p - s], v2 = inp[p - s + 1], v3 = inp[p - 1], v4 = inp[p], v5 = inp[p + 1], v6 = inp[p + s - 1], v7 = inp[p + s], v8 = inp[p + s + 1];
            out[q] += a * v0 + b * v1 + d * v2 + e * v3 + f * v4 + g * v5 + h * v6 + j * v7 + l * v8;
            out[r] += A * v0 + B * v1 + D * v2 + E * v3 + F * v4 + H * v5 + I * v6 + J * v7 + L * v8;
          }
        }
      }
    }
  }

  // relu (and 2x2 max when the layer halves) into the padded input of the next layer
  function after(c) {
    var out = c.out, next = c.next, n = c.n, s = n + 2, half = n / 2, t = half + 2, o, x, y;
    for (o = 0; o < c.co; o++) {
      var from = o * s * s;
      if (!c.pool) {
        for (y = 0; y < s; y++) for (x = 0; x < s; x++) {
          var at = from + y * s + x;
          out[at] = x && y && x <= n && y <= n && out[at] > 0 ? out[at] : 0;
        }
        continue;
      }
      for (y = 0; y < half; y++) {
        var p = from + (2 * y + 1) * s + 1, q = o * t * t + (y + 1) * t + 1;
        for (x = 0; x < half; x++, p += 2, q++) {
          var a = out[p], b = out[p + 1], d = out[p + s], e = out[p + s + 1];
          if (b > a) a = b;
          if (d > a) a = d;
          if (e > a) a = e;
          next[q] = a > 0 ? a : 0;
        }
      }
    }
  }

  function dense(w, b, x, out, relu) {
    var n = x.length;
    for (var o = 0; o < out.length; o++) {
      var v = b[o], at = o * n;
      for (var i = 0; i < n; i++) v += w[at + i] * x[i];
      out[o] = relu && v < 0 ? 0 : v;
    }
  }

  function forward() {
    var x = net.in, i, o, y, k;
    for (i = 0; i < 3; i++) for (y = 0; y < N; y++) for (k = 0; k < N; k++) x[i * (N + 2) * (N + 2) + (y + 1) * (N + 2) + k + 1] = pic[i * AREA + y * N + k];
    for (i = 0; i < net.convs.length; i++) {
      var c = net.convs[i];
      conv(x, c); after(c); x = c.next;
    }
    var n = net.n, s = n + 2, at = 0;
    for (o = 0; o < net.ci; o++) for (y = 1; y <= n; y++) for (k = 1; k <= n; k++) net.x[at++] = x[o * s * s + y * s + k];
    dense(net.d1.w, net.d1.b, net.x, net.h, true);
    dense(net.d2.w, net.d2.b, net.h, net.z, false);
  }

  var now = typeof performance !== "undefined" ? function () { return performance.now(); } : Date.now;

  function name(id) {
    var v = net && Object.prototype.hasOwnProperty.call(net.names, id) ? net.names[id] : null;
    return v ? { ar: v[1], f: v[2] === "f", fam: v[0] } : null;
  }

  function of(strokes) {
    try {
      var t = now();
      if (!net || !picture(strokes)) return null;
      forward();
      var z = net.z, p = net.p, n = z.length, i, hi = -Infinity, sum = 0, top = [];
      for (i = 0; i < n; i++) if (z[i] > hi) hi = z[i];
      for (i = 0; i < n; i++) sum += p[i] = Math.exp((z[i] - hi) / net.T);
      for (i = 0; i < n; i++) {
        var v = p[i] / sum, j = top.length;
        while (j && top[j - 1][1] < v) j--;
        if (j < 5) { top.splice(j, 0, [net.ids[i], v]); if (top.length > 5) top.pop(); }
      }
      return { id: top[0][0], p: top[0][1], fam: net.names[top[0][0]][0], top: top, ms: now() - t };
    } catch (e) {
      // a drawing must never break her face
      return null;
    }
  }

  try { net = load(); if (net) G.FaridaSeesW.q = G.FaridaSeesW.f = ""; } catch (e) { net = null; }   // (read once: half a megabyte of letters goes)
  G.FaridaSees = {
    ready: !!net, of: of, name: name,
    // for the checks: the picture, and the raw scores of the last one
    _picture: function (s) { return picture(s) ? pic : null; },
    _scores: function () { return net && net.z; }
  };
})();
