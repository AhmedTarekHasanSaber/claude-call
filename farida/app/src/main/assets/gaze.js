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

  var byTrack = {}, S = { n: 0, last: "", on: true };
  function may() {
    var F = W.Face;
    return !!(F && F.full && !F.dozing && !F.sleeping && !W.FaridaAsleep && S.on && !(W.Draw && W.Draw.busy) && !(W.Beat && W.Beat.on));
  }
  function onFace(f) {
    try {
      if (!f || !f.lm) return;
      var m = byTrack[f.tid] || (byTrack[f.tid] = Core.make());
      var r = Core.feed(m, Core.yaw(f.lm), f.now || Date.now());
      if (!r || !may()) return;
      if (r === "back") { W.Face.look(0, 0, 600); return; }
      W.Face.look(r === "right" ? 0.8 : -0.8, 0.05, 2600); W.Face.set("curious", 1800);
      S.n++; S.last = r;
    } catch (e) { try { if (W.FaridaPlug && W.FaridaPlug.err) W.FaridaPlug.err(e, "gaze"); } catch (x) { /* fine */ } }
  }
  function gone(tid) { delete byTrack[tid]; }
  function hook() {
    if (!W.Faces || typeof W.Faces.on !== "function") return false;
    W.Faces.on("face", onFace); W.Faces.on("gone", gone); return true;
  }
  if (!hook()) { var tries = 0, iv = setInterval(function () { if (hook() || ++tries > 40) clearInterval(iv); }, 500); }
  W.Gaze = { feed: onFace, get n() { return S.n; }, get last() { return S.last; }, set on(v) { S.on = !!v; }, get on() { return S.on; }, tracks: byTrack };
})();
