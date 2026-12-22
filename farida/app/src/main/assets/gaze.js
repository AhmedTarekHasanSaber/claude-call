// gaze.js: «فريدة» looks where he looks (night 1, Dec 21, his ask «تحليل الوشوش … و التفاعل علي الشاشه»). Joint
// attention, the first thing social robots learn (Breazeal & Scassellati 2000; Moore 2006 on gaze following): when the
// person in front of her turns his head to one side and keeps it there, she glances the same way, as if to see what he
// sees; when he turns back to her, she looks back at him. Looks only, no sound, on the tablet only.
// How: YuNet's 5 points (faces.js → Faces.on("face")): the nose's offset from the middle of the eyes, along the eyes'
// own axis, over the eyes' distance = how far the head is turned (yaw; 0 = facing her). The camera sees him as a photo
// does, so his right is the image's left: she looks to the screen side he turned to. Held = 3 looks in the last 1.6 s
// over the line, the same side. Once a turn, 15 s at least between two. Plain ES5 core (GazeCore) for the node test.
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : globalThis;

  var Core = {
    ON: 0.22, BACK: 0.1, GAP: 15000,
    /** the 5 points (raw camera image) → yaw: < 0 = turned to HIS right, > 0 = his left; null when unreadable */
    yaw: function (lm) {
      if (!lm || lm.length < 6) return null;
      var ex = lm[2] - lm[0], ey = lm[3] - lm[1], d = Math.sqrt(ex * ex + ey * ey);
      if (!(d > 4)) return null;
      var mx = (lm[0] + lm[2]) / 2, my = (lm[1] + lm[3]) / 2;
      var y = ((lm[4] - mx) * ex + (lm[5] - my) * ey) / (d * d);
      return y > -1.2 && y < 1.2 ? y : null;
    },
    /** the 5 points → roll (radians, the eyes' line in the raw image; < 0 = his head leans to HIS right); null if unreadable */
    roll: function (lm) {
      if (!lm || lm.length < 4) return null;
      var ex = lm[2] - lm[0], ey = lm[3] - lm[1];
      if (!(Math.sqrt(ex * ex + ey * ey) > 4) || ex <= 0) return null;
      return Math.atan2(ey, ex);
    },
    TILT: 0.26, STRAIGHT: 0.12, TGAP: 10000,
    tlast: -1e9,
    /** one look → a lean for her (radians, a mirror of his: + = clockwise on her screen) the moment a held lean starts,
     *  0 when he straightens after one, else null. Held = 3 of the last 4 looks (1.6 s) over 15°, the same side. */
    tfeed: function (m, r, now) {
      if (r == null) return null;
      m.trec = m.trec || [];
      m.trec.push({ t: now, r: r });
      while (m.trec.length && (m.trec.length > 4 || now - m.trec[0].t > 1600)) m.trec.shift();
      if (m.tside) {
        if (Math.abs(r) < Core.STRAIGHT) { m.tside = 0; return 0; }
        return null;
      }
      var neg = 0, pos = 0, sum = 0;
      for (var i = 0; i < m.trec.length; i++) { if (m.trec[i].r <= -Core.TILT) { neg++; sum += m.trec[i].r; } else if (m.trec[i].r >= Core.TILT) { pos++; sum += m.trec[i].r; } }
      var side = neg >= 3 ? -1 : pos >= 3 ? 1 : 0;
      if (!side || now - Core.tlast < Core.TGAP) return null;
      m.tside = side; Core.tlast = now; m.tn = (m.tn || 0) + 1;
      // a mirror: his head to his right = the top of the head toward HIS right on her screen = clockwise (+)
      var a = -(sum / (side < 0 ? neg : pos)) * 0.8;
      return Math.max(-0.3, Math.min(0.3, a));
    },
    last: -1e9,   // the last glance, for everyone (a face lost and found again is a new track; two people share it)
    make: function () { return { recent: [], side: 0, at: -1e9, n: 0 }; },
    /** one look → "left" / "right" (the SCREEN side to glance at) the moment a held turn starts, "back" when he faces
     *  her again after one, else null */
    feed: function (m, y, now) {
      if (y == null) return null;
      m.recent.push({ t: now, y: y });
      while (m.recent.length && (m.recent.length > 4 || now - m.recent[0].t > 1600)) m.recent.shift();
      if (m.side) {
        if (Math.abs(y) < Core.BACK) { m.side = 0; return "back"; }
        return null;
      }
      var neg = 0, pos = 0;
      for (var i = 0; i < m.recent.length; i++) { if (m.recent[i].y <= -Core.ON) neg++; else if (m.recent[i].y >= Core.ON) pos++; }
      var side = neg >= 3 ? -1 : pos >= 3 ? 1 : 0;
      if (!side || now - Core.last < Core.GAP) return null;
      m.side = side; m.at = now; m.n++; Core.last = now;
      // his right (yaw < 0) is the image's left; on her screen, as he sees it, his right is the screen's right
      return side < 0 ? "right" : "left";
    }
  };
  W.GazeCore = Core;
  if (typeof document === "undefined") return;

  var byTrack = {}, S = { n: 0, last: "", on: true, tilts: 0 };
  function may() {
    var F = W.Face;
    return !!(F && F.full && !F.dozing && !F.sleeping && !W.FaridaAsleep && S.on && !(W.Draw && W.Draw.busy) && !(W.Beat && W.Beat.on));
  }
  function onFace(f) {
    try {
      if (!f || !f.lm) return;
      var m = byTrack[f.tid] || (byTrack[f.tid] = Core.make());
      var now = f.now || Date.now();
      // his head leaning: she leans hers with him, a mirror (night 1, cycle 25)
      var tl = Core.tfeed(m, Core.roll(f.lm), now);
      if (tl === 0) { if (W.Face.lean) W.Face.lean(0); }
      else if (tl != null && may() && W.Face.lean) { W.Face.lean(tl, 6000); W.Face.set("curious", 1500); S.tilts++; }
      var r = Core.feed(m, Core.yaw(f.lm), now);
      if (!r || !may()) return;
      if (r === "back") { W.Face.look(0, 0, 600); return; }
      W.Face.look(r === "right" ? 0.8 : -0.8, 0.05, 2600); W.Face.set("curious", 1800);
      S.n++; S.last = r;
    } catch (e) { try { if (W.FaridaPlug && W.FaridaPlug.err) W.FaridaPlug.err(e, "gaze"); } catch (x) { /* fine */ } }
  }
  function gone(tid) { delete byTrack[tid]; }
  // cycle 31: one open palm held up in front of her: her eyes follow it (where it is in front of the screen; the camera
  // image is a photo, so the image's left is the screen's right). Two palms or none: nothing. Looks only.
  var P = { seen: 0, at: 0, n: 0, on: false };
  function palms(list, now) {
    try {
      now = now || Date.now();
      var one = list && list.length === 1 ? list[0] : null;
      if (!one || !(one.s > 0.05)) { P.seen = 0; P.on = false; return false; }
      P.seen = now - P.at < 1200 ? P.seen + 1 : 1; P.at = now;
      if (P.seen < 3 || !may()) return false;
      if (!P.on) { P.on = true; P.n++; }
      var x = Math.max(-1, Math.min(1, (0.5 - one.x) * 2.4)), y = Math.max(-1, Math.min(1, (one.y - 0.5) * 1.8));
      W.Face.look(x, y, 900);
      return true;
    } catch (e) { return false; }
  }
  function hook() {
    if (!W.Faces || typeof W.Faces.on !== "function") return false;
    W.Faces.on("face", onFace); W.Faces.on("gone", gone); return true;
  }
  if (!hook()) { var tries = 0, iv = setInterval(function () { if (hook() || ++tries > 40) clearInterval(iv); }, 500); }
  W.Gaze = { feed: onFace, get n() { return S.n; }, get tilts() { return S.tilts; }, palms: palms, get follows() { return P.n; }, get last() { return S.last; }, set on(v) { S.on = !!v; }, get on() { return S.on; }, tracks: byTrack };
})();
