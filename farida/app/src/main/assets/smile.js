// smile.js: «فريدة» smiles back (build 17; he said Dec 20 «المفروض لما اضحكلها تضحكلي»). faces.js hands every face it
// tracks here (Faces.on("face")) with YuNet's 5 points (right eye, left eye, nose, mouth right, mouth left). A smile
// widens the mouth against the eyes and lifts its corners toward them; both are measured on the face's own axes (a
// tilted head or a leaning tablet doesn't matter) against THAT face's own resting look (a low percentile of its
// recent looks, kept per person while she knows who it is), so a wide mouth by nature isn't a smile. Held: 3 of the
// last 4 looks within 1.6 s, the face turned to her. Then her eyes smile back (joy + a little bounce for him, happy
// for anyone else); no sound (her sounds are for moods / touch), nothing while she sleeps or the «shh» holds her.
// Once per smile: the face must stop smiling before it counts again, and 20 s at least between two for one face.
// Plain ES5 core (SmileCore) for the node test; loading never throws.
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : globalThis;

  var Core = {
    TH: 0.085, OFF: 0.04, MIN: 6, KEEP: 60,
    /** the 5 points → { w: mouth width / eye distance, v: eyes-to-mouth drop / eye distance } (null when unreadable) */
    measure: function (lm) {
      if (!lm || lm.length < 10) return null;
      var ex = lm[2] - lm[0], ey = lm[3] - lm[1], d = Math.sqrt(ex * ex + ey * ey);
      if (!(d > 4)) return null;
      var ux = ex / d, uy = ey / d, dx = -uy, dy = ux;            // across the eyes, and down the face
      if ((lm[5] - lm[1]) * dy + (lm[4] - lm[0]) * dx < 0) { dx = -dx; dy = -dy; }   // "down" points toward the nose
      var mx = lm[6] - lm[8], my = lm[7] - lm[9];
      var w = Math.sqrt(mx * mx + my * my) / d;
      var cx = (lm[6] + lm[8]) / 2 - (lm[0] + lm[2]) / 2, cy = (lm[7] + lm[9]) / 2 - (lm[1] + lm[3]) / 2;
      var v = (cx * dx + cy * dy) / d;
      if (!(w > 0.2 && w < 2.5 && v > 0.3 && v < 2.5)) return null;
      return { w: w, v: v };
    },
    pct: function (a, p) { var s = a.slice().sort(function (x, y) { return x - y; }); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; },
    /** a fresh face's memory */
    make: function () { return { ws: [], vs: [], recent: [], on: false, at: -1e9, n: 0 }; },
    /** one look → true the moment a held smile starts (base: a person's remembered resting look, or null) */
    feed: function (m, x, now, base) {
      if (!x) return false;
      var bw = m.ws.length >= Core.MIN ? Core.pct(m.ws, 0.3) : base && base.w,
        bv = m.vs.length >= Core.MIN ? Core.pct(m.vs, 0.6) : base && base.v;
      var score = bw && bv ? (x.w / bw - 1) + 0.6 * (bv - x.v) / bv : 0;
      m.score = score;
      if (score < Core.TH) {   // only resting looks teach her the face (a long smile doesn't become its "normal")
        m.ws.push(x.w); m.vs.push(x.v);
        if (m.ws.length > Core.KEEP) { m.ws.shift(); m.vs.shift(); }
      }
      m.recent.push({ t: now, s: score });
      while (m.recent.length && (m.recent.length > 4 || now - m.recent[0].t > 1600)) m.recent.shift();
      if (!bw || !bv) return false;
      if (m.on) { if (score < Core.OFF) m.on = false; return false; }
      var hits = 0; for (var i = 0; i < m.recent.length; i++) if (m.recent[i].s >= Core.TH) hits++;
      if (hits >= 3 && now - m.at >= 20000) { m.on = true; m.at = now; m.n++; return true; }
      if (hits >= 3) m.on = true;
      return false;
    },
    base: function (m) { return m.ws.length >= Core.MIN ? { w: Core.pct(m.ws, 0.3), v: Core.pct(m.vs, 0.6) } : null; }
  };
  W.SmileCore = Core;
  if (typeof document === "undefined") return;

  var byTrack = {}, byPerson = {}, S = { n: 0, last: 0 };
  function answer(f) {
    var F = W.Face;
    if (!F || F.dozing || F.sleeping || (W.Shush && W.Shush.silent)) return;
    if (f.owner) { F.set("joy", 2200); F.bounce(); } else F.set("happy", 2000);
    S.n++; S.last = Date.now();
  }
  function onFace(f) {
    try {
      if (!f || !f.clear) return;
      var m = byTrack[f.tid] || (byTrack[f.tid] = Core.make());
      if (Core.feed(m, Core.measure(f.lm), f.now || Date.now(), f.pid ? byPerson[f.pid] : null)) answer(f);
      if (f.pid) { var b = Core.base(m); if (b) byPerson[f.pid] = b; }
    } catch (e) { try { if (W.FaridaPlug && W.FaridaPlug.err) W.FaridaPlug.err(e, "smile"); } catch (x) { /* fine */ } }
  }
  function gone(tid) { delete byTrack[tid]; }
  function hook() {
    if (!W.Faces || typeof W.Faces.on !== "function") return false;
    W.Faces.on("face", onFace); W.Faces.on("gone", gone); return true;
  }
  if (!hook()) { var tries = 0, iv = setInterval(function () { if (hook() || ++tries > 40) clearInterval(iv); }, 500); }
  W.Smile = { feed: onFace, get n() { return S.n; }, get last() { return S.last; }, tracks: byTrack };
})();
