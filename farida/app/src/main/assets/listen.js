// listen.js: 24.28 (Dec 22, he said: «عايزك تنزل whisper علي التابلت بحيث يلقط الكلام ٢٤ ساعه من مايك التابلت و يحوله
// ل text و يطور بيه ال app لما يكون فاضي و مش بيعمل حاجه عشان فريده تتعلم من ال context اللي حواليها سواء و حد بيكلمها او
// لا و ده حاجه منفصله عن الكلام و التفاعل خاصه بتطوير معلومات فريده عننا»).
// Apart from talking to her: every piece of speech her ears cut out of the mic (ears.js "end": no silence) goes to the
// tablet's own Whisper (Hear.java, the model kept by the NAS and taken once over the house Wi-Fi); it is written down
// later, only while she is idle and on the charger, and the sound is deleted then. The words go to the NAS's memory
// (POST /farida/heard), whose digest grows what she knows about each of us (mind.js reads it back).
// Day and night, at home only: never at work, never with his mic chip closed (Ears.muted), never while «شششش» holds
// her, never while she is in a talk (her own talk already reaches her memory, and her voice isn't ours), and off from his
// phone (tune.listen = false). No sound leaves the tablet; no words or names in any log (counts only).
(function () {
  "use strict";
  var W = window, N = function () { return W.FaridaNative || null; };
  var MIN_MS = 700, MAX_FRAMES = 1400, TAKE_MS = 60000, IDLE_MS = 10000, FETCH_MS = 10 * 60000, Q_MAX = 400, QKEY = "faridaHeardQ";
  var S = { cut: 0, put: 0, skip: 0, sent: 0, lost: 0, q: [], quietSince: Date.now(), fetchAt: 0, posting: false };
  try { S.q = JSON.parse(localStorage.getItem(QKEY) || "[]") || []; } catch (e) { S.q = []; }

  function talk() { return W.Talk && W.Talk.S; }
  function away() { try { return !!(W.Mind && W.Mind.place && W.Mind.place() === "office"); } catch (e) { return false; } }
  /** may she keep what is said around her now? */
  function allowed() {
    var t = talk();
    if (t && t.tune && t.tune.listen === false) return "off";
    if (W.Ears && W.Ears.muted) return "muted";
    if (W.Shush && W.Shush.silent) return "shush";
    if (away()) return "away";
    if (t && t.state !== "idle") return "talk";
    if (W.Talk && W.Talk.S && W.Talk.S.test) return "test";   // selftest.js: made-up sentences
    if (W.FaridaRec) return "rec";   // he is recording her name for her (build 54): those takes are his, not talk
    return "";
  }
  function idleNow() {
    var t = talk();
    if (t && t.state !== "idle") return false;
    if (W.Ears && W.Ears.speaking) return false;
    return Date.now() - S.quietSince > 20000;
  }

  function b64(i16) {
    var u = new Uint8Array(i16.buffer, i16.byteOffset, i16.byteLength), s = "";
    for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }

  function onEnd(e) {
    S.quietSince = Date.now();
    var n = N();
    if (!n || !n.hearPut || !e || !(e.ms >= MIN_MS)) return;
    var why = allowed();
    if (why) { S.skip++; return; }
    var who = [];
    try { who = (W.Mind && W.Mind.whoIds()) || []; } catch (x) { }
    var from = e.from, to = e.to, at = Date.now() - (W.Ears.n - from) * 20;
    while (from < to) {   // Whisper reads 30 s at most: a long talk goes in 28 s pieces
      var end = Math.min(to, from + MAX_FRAMES), pcm = W.Ears.frames(from, end);
      if (pcm && pcm.length >= 16000 * MIN_MS / 1000) {
        S.cut++;
        try { if (n.hearPut(b64(pcm), who.join(","), Math.round(at + (from - e.from) * 20))) S.put++; } catch (x) { }
      }
      from = end;
    }
  }

  function keep(lines) {
    S.q = S.q.concat(lines);
    if (S.q.length > Q_MAX) { S.lost += S.q.length - Q_MAX; S.q = S.q.slice(-Q_MAX); }
    try { localStorage.setItem(QKEY, JSON.stringify(S.q)); } catch (e) { }
  }

  function take() {
    var n = N(), t = talk(); if (t && t.state !== "idle") return;   // (the words wait for the end of the talk)
    if (n && n.hearTake) {
      try { var got = JSON.parse(n.hearTake() || "[]"); if (got && got.length) keep(got); } catch (e) { }
    }
    if (!S.q.length || S.posting || !(W.Talk && W.Talk.nasPost)) return;
    var send = S.q.slice(0, 100);
    S.posting = true;
    Promise.resolve().then(function () { return W.Talk.nasPost("farida/heard", { lines: send }, 20000); }).then(function () {
      S.sent += send.length; S.q = S.q.slice(send.length);
      try { localStorage.setItem(QKEY, JSON.stringify(S.q)); } catch (e) { }
    }, function () { /* the NAS out of reach: kept for the next time */ }).then(function () { S.posting = false; });
  }

  function tick() {
    var n = N();
    if (!n) return;
    try { if (n.hearIdle) n.hearIdle(idleNow()); } catch (e) { }
    var t = talk(); if (t && t.state !== "idle") return;   // build 153: nothing of this in the middle of a talk (it held the page 2.3 s and her voice was cut)
    var st = state();
    if (n.hearFetch && !/^ready/.test(st) && !/^dl/.test(st) && Date.now() - S.fetchAt > FETCH_MS && allowed() !== "off") {
      S.fetchAt = Date.now();
      try { n.hearFetch(); } catch (e) { }
    }
  }

  function state() { var n = N(); try { return n && n.hearState ? String(n.hearState()) : "none"; } catch (e) { return "err"; } }

  var Listen = W.Listen = {
    S: S, allowed: allowed, idleNow: idleNow, onEnd: onEnd, take: take, tick: tick,
    /** heartbeat `lsn`: model.queued s.pieces done.dropped.failed.ms per s, then lines sent (≤ 24 chars, no words) */
    beat: function () { return (state() + "." + S.sent).replace(/[^A-Za-z0-9._\/-]/g, "").slice(0, 24); },
    /** the screen's line on her settings / whats-new: how much she wrote down (counts only) */
    counts: function () { return { cut: S.cut, put: S.put, skip: S.skip, sent: S.sent, waiting: S.q.length, lost: S.lost }; }
  };

  function start() {
    if (!W.Ears || !W.Ears.on) return setTimeout(start, 2000);
    W.Ears.on("end", onEnd);
    W.Ears.on("start", function () { S.quietSince = Date.now(); });
    setInterval(tick, IDLE_MS);
    setInterval(take, TAKE_MS);
    setTimeout(tick, 5000);
  }
  try { start(); } catch (e) { }
  void Listen;
})();
