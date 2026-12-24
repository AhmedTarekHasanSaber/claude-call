// alive.js: «فريدة» feels alive (build 13; he said Dec 20 «مش حاسس انها حيه خالص و متفاعله معايا»):
//   - «باي باي»: he waves his hand at her (an open palm going side to side) → she waves back (Fx "byebye": happy eyes
//     and a little hand waving under them). faces.js hands each look's palms to Wave.push (hand models, on the tablet).
//   - bored: left alone (no talk, no touch, no welcome) for ~10 min, she does something by herself to call him: puffs her
//     cheeks and blows, knocks twice on the glass from inside, yawns and stretches, peeks out… (never while she talks,
//     sleeps, is silent or a screen covers her face; again every 8-12 min while it lasts).
//   - welcome: he was away from the desk (nobody in front of her for 3+ min) and comes back → she is happy to see him
//     (Fx "welcome"); a known face (him) seen right after gets a sparkle too.
// Presence = a face in front (Faces.here) when the face models run, else the camera's own motion (Senses). Nothing is
// kept and nothing leaves the tablet. Plain ES5, one IIFE, loading never throws.
(function () {
  "use strict";
  var W = window, P = W.FaridaPlug || null;
  var A = W.FaridaAlive = { waves: 0, bored: 0, welcomes: 0, last: "", lastAct: 0, present: false, log: [] };
  var BORED_MS = 10 * 60000, AWAY_MS = 3 * 60000;
  function now() { try { return P && P.now ? +P.now() : Date.now(); } catch (e) { return Date.now(); } }
  function note(s) { A.log.push(new Date().toISOString().slice(11, 19) + " " + s); if (A.log.length > 40) A.log.shift(); }
  function report(e, w) { try { if (P && P.err) P.err(e, "alive " + (w || "")); } catch (x) { /* fine */ } }
  function R(a, b) { return a + Math.random() * (b - a); }

  // ---- the wave: the biggest palm's x over the last 3 s; ≥ 2 turns of ≥ 4 % of the frame each = a wave
  var pts = [], lastWave = 0;
  var Wave = W.Wave = {
    push: function (t, palms) {
      try {
        var p = null, i;
        for (i = 0; i < (palms || []).length; i++) if (!p || palms[i].s > p.s) p = palms[i];
        pts = pts.filter(function (q) { return t - q.t < 3000; });
        if (!p || !(p.y < .85)) return false;   // no hand, or a hand down in the lap
        pts.push({ t: t, x: p.x });
        if (Wave.is(pts) && t - lastWave > 15000) { lastWave = t; pts = []; wave(); return true; }
      } catch (e) { report(e, "wave"); }
      return false;
    },
    /** points [{t, x}] → a wave (side to side, twice or more) */
    is: function (list) {
      if (!list || list.length < 4) return false;
      var turns = 0, dir = 0, ext = list[0].x, lo = 1, hi = 0, i, x;
      for (i = 0; i < list.length; i++) {
        x = list[i].x; lo = Math.min(lo, x); hi = Math.max(hi, x);
        if (dir === 0) { if (Math.abs(x - ext) >= .04) dir = x > ext ? 1 : -1; ext = dir ? x : ext; continue; }
        if (dir > 0) { if (x > ext) ext = x; else if (ext - x >= .04) { turns++; dir = -1; ext = x; } }
        else { if (x < ext) ext = x; else if (x - ext >= .04) { turns++; dir = 1; ext = x; } }
      }
      return turns >= 2 && hi - lo >= .08;
    }
  };
  function wave() {
    A.waves++; A.last = "byebye"; A.lastAct = now(); touched();
    note("wave → bye bye");
    try { if (W.Fx) Fx.play("byebye", { why: "he waved" }); } catch (e) { report(e, "byebye"); }
    try { if (P && P.emit) P.emit("wave", {}); } catch (e) { /* fine */ }
  }

  // ---- who's there, when she was last spoken to / touched
  var lastTouch = now(), lastSeen = 0, nextBored = 0;
  function touched() { lastTouch = now(); nextBored = 0; }
  try { W.addEventListener("pointerdown", touched, true); W.addEventListener("faridatouch", touched); } catch (e) { /* fine */ }
  function someone() {
    var F = W.Faces, S = W.Senses, t = Date.now();
    try { if (F && F.state === "on") return F.here > 0; } catch (e) { /* below */ }
    return !!(S && S.cam === "on" && S.seenAt && t - S.seenAt < 15000);
  }
  function busy() {
    var T = W.Talk, f = W.Face;
    if (!f || f.stub || f.dozing || f.sleeping) return true;
    if (W.Shush && Shush.silent) return true;
    if (T && T.state && T.state !== "idle") return true;
    if (W.Draw && Draw.busy) return true;
    if (W.FaridaLiving && FaridaLiving.busy) return true;   // build 90: a child's drawing is alive on her screen: the show is his
    if (W.Lamp && Lamp.busy) return true;
    if (W.FaridaUI && FaridaUI.mode && FaridaUI.mode !== "face") return true;
    try { if (P && P.shown && P.shown()) return true; } catch (e) { /* fine */ }
    return false;
  }
  // night 1 (Dec 21, «happy to see him»): the longer he was away, the bigger her joy: a few minutes = the welcome; half an
  // hour or more = the welcome, then love eyes (she missed him); three hours or more (back from work, the morning) =
  // balloons. Looks and her shows only (no new sound).
  A.welcomeKind = function (away) { return away >= 3 * 3600000 ? "balloons" : away >= 30 * 60000 ? "missed" : "welcome"; };
  function welcome(why, away) {
    var t = now();
    if (t - A.lastAct < 60000 && A.last === "welcome") return;
    var k = A.welcomeKind(away || 0);
    A.welcomes++; A.last = "welcome"; A.lastAct = t; A.lastKind = k; touched();
    note("welcome (" + why + ", " + k + ")");
    try {
      if (!W.Fx) return;
      if (k === "balloons") Fx.play("balloons", { why: why });
      else {
        Fx.play("welcome", { why: why });
        if (k === "missed") setTimeout(function () { try { if (!busy() && W.Face) { Face.set("love", 2200); Face.bounce(); } } catch (e) { /* fine */ } }, 2500);
      }
    } catch (e) { report(e, "welcome"); }
  }
  var BORED = [["puff", 3], ["knock", 3], ["yawn", 1.5], ["stretch", 1], ["peek", 1.5], ["look_around", 1], ["dizzy", .5]];
  function boredPick(prev) {
    var sum = 0, i, r;
    for (i = 0; i < BORED.length; i++) if (BORED[i][0] !== prev) sum += BORED[i][1];
    r = Math.random() * sum;
    for (i = 0; i < BORED.length; i++) { if (BORED[i][0] === prev) continue; r -= BORED[i][1]; if (r <= 0) return BORED[i][0]; }
    return "puff";
  }
  A.tick = function () {
    try {
      var t = now(), here = someone();
      if (W.FaridaMeet && W.FaridaMeet.still) { lastSeen = t; touched(); return; }   // build 85: a meeting, or it is just over: they were here all along, no welcome and nothing out of boredom
      if (W.Talk && Talk.state && Talk.state !== "idle") touched();
      if (here && !A.present && lastSeen && t - lastSeen > AWAY_MS && !busy()) welcome("back at the desk", t - lastSeen);
      A.present = here; if (here) lastSeen = t;
      if (busy()) return;
      if (!nextBored) nextBored = lastTouch + BORED_MS;
      if (t >= nextBored) {
        var n = boredPick(A.lastBored);
        nextBored = t + R(8, 12) * 60000;
        if (W.Fx && Fx.play(n, { why: "bored" })) { A.bored++; A.last = n; A.lastBored = n; A.lastAct = t; note("bored → " + n); }
      }
    } catch (e) { report(e, "tick"); }
  };
  setInterval(A.tick, 1000);
  try {
    if (P && P.on) P.on("seen", function (d) {
      if (d && d.who === "owner" && A.last === "welcome" && now() - A.lastAct < 8000) { try { Fx.play("sparkle", { why: "it's him" }); } catch (e) { /* fine */ } }
      touched();
    });
  } catch (e) { report(e, "seen"); }
  A.status = function () { return { waves: A.waves, bored: A.bored, welcomes: A.welcomes, last: A.last, present: A.present ? 1 : 0, boredIn: Math.max(0, Math.round(((nextBored || lastTouch + BORED_MS) - now()) / 1000)) }; };
})();
