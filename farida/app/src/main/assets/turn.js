// turn.js: when his turn starts and when it is over (Dec 22 «لما نناديها متردش او تتاخر فالرد … بتتكلم من غير ماحد ينادي
// اسمها»). The tablet marks his turns itself (activityStart / activityEnd to Google) instead of streaming the room and
// letting Google guess: a TV or people talking behind him kept «his» turn open for 10-20 s, and the room's own words
// made her talk. Here: his level is what his loudest moments reach; the line between him and the room sits a little
// under it; his turn is over once nothing crossed that line for TAIL frames (0.7 s), whatever the TV says meanwhile.
// Pure (levels in, answers out): farida/tests/turn_test.js runs it with made-up rooms. Used by talk.js only.
(function (root) {
  "use strict";
  // frames of 20 ms, levels in dB. TAIL: his last loud frame → over (Google advises ≥ 500 ms with our own marks);
  // NAME_TAIL: only her name said so far (he takes a breath before what he wants); CAP: 12 s, a turn never lasts longer
  // (it starts again by itself if he is still talking); ON of ON_WIN frames over the line = he started
  const T = { TAIL: 35, NAME_TAIL: 65, CAP: 600, ON: 6, ON_WIN: 10, GAP: 15, OVER_ROOM: 5, UNDER_MIN: 5, UNDER_MAX: 12 };
  const ok = (x) => x != null && isFinite(x), over = (x, ln) => ok(x) && x >= ln;   // a level not known is never loud
  /** his level: what his loudest 0.16-0.6 s reach (one click or a clap is never his level) */
  function level(lv) {
    const s = []; for (let i = 0; i < lv.length; i++) if (ok(lv[i])) s.push(lv[i]);
    if (!s.length) return null;
    s.sort((a, b) => b - a);
    return s[Math.min(s.length - 1, Math.max(7, Math.min(30, Math.round(s.length * .15))))];
  }
  /** the line between him and the room: a little over the room, but never closer than 5 dB to his own voice (soft ends
   *  of words) nor further than 12 dB under it (a TV that much softer isn't him) */
  function line(his, room) { return Math.max(his - T.UNDER_MAX, Math.min(his - T.UNDER_MIN, ok(room) ? room + T.OVER_ROOM : -Infinity)); }
  /** the turn's levels so far (oldest first) → {his, line, hot: his last loud frame, done: "" | "tail" | "cap"}
   *  o.his: his level from his turns before (this one may start soft) · o.room: the room before he spoke ·
   *  o.nameOnly: so far it is only her name · o.tail: another tail (frames) */
  function judge(lv, o) {
    o = o || {}; const n = lv.length, cap = o.cap || T.CAP, own = level(lv);
    if (own == null) return { his: null, line: null, hot: -1, done: n >= cap ? "cap" : "" };
    const his = ok(o.his) ? Math.max(own, o.his - 10) : own, ln = line(his, o.room); let hot = n - 1;
    while (hot >= 0 && !over(lv[hot], ln)) hot--;
    const tail = o.tail || (o.nameOnly ? T.NAME_TAIL : T.TAIL);
    return { his: own, line: ln, hot: hot, done: n >= cap ? "cap" : n - 1 - hot >= tail ? "tail" : "" };
  }
  /** no turn is going: did someone start talking to her? → how many frames back his first word is, or -1.
   *  o.his: his level in this talk (o.slack dB under it still counts: 10, more with his face in front) · o.room: the room now */
  function onset(lv, o) {
    o = o || {}; const n = lv.length; if (n < T.ON_WIN) return -1;
    const ln = Math.max(ok(o.his) ? o.his - (ok(o.slack) ? o.slack : 10) : -Infinity, ok(o.room) ? o.room + (ok(o.over) ? o.over : 8) : -Infinity);
    if (ln === -Infinity) return -1;
    let c = 0; for (let i = n - T.ON_WIN; i < n; i++) if (over(lv[i], ln)) c++;
    if (c < T.ON) return -1;
    let first = n - 1, miss = 0;
    for (let i = n - 1; i >= 0 && miss < T.GAP; i--) { if (over(lv[i], ln)) { first = i; miss = 0; } else miss++; }
    return n - first;
  }
  /** the room's level from what was heard with nobody talking to her: the middle of the quieter half */
  function room(lv) {
    const s = []; for (let i = 0; i < lv.length; i++) if (ok(lv[i])) s.push(lv[i]);
    if (s.length < 10) return null;
    s.sort((a, b) => a - b);
    return s[Math.floor(s.length * .3)];
  }
  root.FaridaTurn = { T, level, line, judge, onset, room };
})(typeof window !== "undefined" ? window : globalThis);
