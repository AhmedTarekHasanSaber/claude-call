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
  // A TV behind him (Dec 23, 110 real Egyptian sentences mixed with it: his turn went on for 4.5 s after his last word when the TV was
  // 4-8 dB softer than him, 9 s one time in ten: its own words crossed the line). How loud it is is known from before he began: once
  // nothing reached half way between it and him for TV_TAIL frames he is done: 1.4 s, and he was cut as seldom as in a quiet room
  const T = { TAIL: 35, NAME_TAIL: 65, CAP: 600, ON: 6, ON_WIN: 10, GAP: 15, OVER_ROOM: 5, UNDER_MIN: 5, UNDER_MAX: 12, OVER_TV: 5, TV_TAIL: 70, TV_NAME_TAIL: 90, TV_CAP: 300 };
  const ok = (x) => x != null && isFinite(x), over = (x, ln) => ok(x) && x >= ln;   // a level not known is never loud
  /** his level: what his loudest 0.16-0.6 s reach (one click or a clap is never his level) */
  function level(lv) {
    const s = []; for (let i = 0; i < lv.length; i++) if (ok(lv[i])) s.push(lv[i]);
    if (!s.length) return null;
    s.sort((a, b) => b - a);
    return s[Math.min(s.length - 1, Math.max(7, Math.min(30, Math.round(s.length * .15))))];
  }
  /** half way between him and what talks behind him (a TV), 6 dB over it at most (who calls loudly goes on 6-11 dB softer: review of build 74): the TV
   *  reaches there 0-0.3 times in 10 s, and he always does, 0.2-0.4 s after his first sound (110 real sentences); null = too close to tell, or nothing known */
  const between = (his, tv, min) => (ok(his) && ok(tv) && his - tv >= (min || T.OVER_TV) ? his - Math.max(4, (his - tv) / 2, his - tv - 6) : null);
  /** does it go on and on (a TV, a room full of talk), or is it one sentence of somebody? In four of five 0.2 s there is something as loud. (Review of
   *  build 74: a soft sentence she hadn't noticed was taken for the TV's level, and whoever said it again as softly wasn't heard any more) */
  function steady(lv, x) {
    if (!ok(x)) x = level(lv); if (x == null || lv.length < 90) return false; let b = 0, c = 0;
    for (let i = 0; i + 10 <= lv.length; i += 10) { b++; for (let k = i; k < i + 10; k++) if (over(lv[k], x - 10)) { c++; break; } }
    return c >= b * .8;
  }
  /** how loud was what talked before he began, inside these levels (a call looks back some seconds: the TV is in them)? null = he starts them himself */
  function before(lv, his) {
    if (!ok(his)) return null; let c = 0, i = 0; const h = (k) => (over(lv[k], his - T.OVER_TV) ? 1 : 0);
    for (; i < lv.length; i++) { c += h(i) - (i >= T.ON_WIN ? h(i - T.ON_WIN) : 0); if (c >= T.ON) break; }
    if (i < 110) return null; const p = lv.slice(0, i - 15), x = level(p); return steady(p, x) ? x : null;
  }
  /** the line between him and the room: a little over the room, but never closer than 5 dB to his own voice (soft ends
   *  of words) nor further than 12 dB under it (a TV that much softer isn't him) */
  function line(his, room) { return Math.max(his - T.UNDER_MAX, Math.min(his - T.UNDER_MIN, ok(room) ? room + T.OVER_ROOM : -Infinity)); }
  /** the turn's levels so far (oldest first) → {his, line, hot: his last loud frame, done: "" | "tail" | "cap"}
   *  o.his: his level from his turns before (this one may start soft) · o.room: the room before he spoke · o.tv: how loud what talks behind
   *  him is · o.nameOnly: so far it is only her name · o.tail: another tail (frames) */
  function judge(lv, o) {
    o = o || {}; const n = lv.length, cap = o.cap || T.CAP, own = level(lv);
    if (own == null) return { his: null, line: null, hot: -1, done: n >= cap ? "cap" : "" };
    const his = ok(o.his) ? Math.max(own, o.his - 10) : own, ln = line(his, o.room); let hot = n - 1;
    while (hot >= 0 && !over(lv[hot], ln)) hot--;
    const tail = o.tail || (o.nameOnly ? T.NAME_TAIL : T.TAIL), l2 = between(his, o.tv);
    if (n >= cap || n - 1 - hot >= tail || l2 == null || l2 <= ln) return { his: own, line: ln, hot: hot, done: n >= cap ? "cap" : n - 1 - hot >= tail ? "tail" : "" };
    while (hot >= 0 && !over(lv[hot], l2)) hot--;
    return { his: own, line: l2, hot: hot, tv: true, done: n - 1 - hot >= (o.nameOnly ? T.TV_NAME_TAIL : T.TV_TAIL) ? "tv" : "" };
  }
  /** no turn is going: did someone start talking to her? → how many frames back his first word is, or -1.
   *  o.his: his level in this talk (o.slack dB under it still counts: 10, more with his face in front) · o.room: the room now · o.tv: what
   *  talks in it (half way between the two) */
  function onset(lv, o) {
    o = o || {}; const n = lv.length; if (n < T.ON_WIN) return -1;
    const ln = Math.max(ok(o.his) ? o.his - (ok(o.slack) ? o.slack : 10) : -Infinity, ok(o.room) ? o.room + (ok(o.over) ? o.over : 8) : -Infinity, ok(o.tv) && ok(o.his) ? (between(o.his, o.tv) == null ? (o.tv > o.his - T.OVER_TV ? o.his - 4 : -Infinity) : between(o.his, o.tv)) : -Infinity);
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
  /** is something else going on all through his words, about as loud as he is? Between a voice's sounds the room shows: 12 frames of a
   *  hundred are 14 dB under it (5 in the smoothest sentences, 100 real ones); under a fan, even 10 dB softer than him, none */
  function drowned(lv, his) {
    if (!ok(his)) return false; const ln = his - 14; let i = 0, k = 0; while (i < lv.length && !over(lv[i], ln)) i++;
    const n = lv.length - i; if (n < 25) return false; for (; i < lv.length; i++) if (!over(lv[i], ln)) k++;
    return k <= n * .02;
  }
  // ---- build 100: a finger on the glass is a knock at the mic itself (Dec 24, 21:02: the tap on a star stopped the very sentence it had asked for; 24 made-up stories with small
  //      fingers on the glass: 1.8 stops of 1.4 s in each). downs = the frames fingers came down in: a knock is heard from .03 to .4 s after that, and says nothing about who talks
  const KNOCK = { PRE: 3, POST: 22, ON: 4 };
  /** the levels (lv[0] = frame `from`) with the knocks taken out (null). lim: a chain of them hides this many frames at most (a drum roll doesn't make her deaf).
   *  line (the review of build 100): what is still that loud when a knock is long over, and goes on, is a voice: it stays, back to where it began, unless another finger came down just
   *  then (its knock would explain it). Measured, 24 made-up rooms each: a child who drums on her glass and talks over her is heard 24 times of 24 (she stops .61 s after his first word,
   *  .66 before); «بس!» said in the very moment of a tap 4 of 24 (0 before): that one he says again */
  function noKnock(lv, from, downs, lim, line) {
    let r = lv, c0 = 0, c1 = -1e9; if (!downs || !downs.length) return lv; const loud = (i) => lv[i] != null && lv[i] >= line;
    for (const d of downs) { if (d - c1 > KNOCK.PRE + KNOCK.POST) c0 = d; c1 = d; if (d - c0 > (lim || 200)) continue;
      const a = Math.max(0, d - KNOCK.PRE - from), e = d + KNOCK.POST - from, b = Math.min(lv.length - 1, e); if (a > b) continue; let s = b + 1;
      if (line != null && e - 2 >= 0 && e + KNOCK.ON < lv.length && !downs.some((x) => x !== d && x - KNOCK.PRE <= d + KNOCK.POST + KNOCK.ON && x + KNOCK.POST >= d + KNOCK.POST - 2)) {
        let on = true; for (let i = e - 2; i <= e + KNOCK.ON; i++) if (!loud(i)) { on = false; break; }
        if (on) { s = e - 2; for (let i = s - 1, q = 0; i >= a; i--) { if (loud(i)) { s = i; q = 0; } else if (++q > 2) break; } }
      }
      if (s <= a) continue; if (r === lv) r = lv.slice(); for (let i = a; i < s; i++) r[i] = null; }
    return r;
  }
  root.FaridaTurn = { T, KNOCK, level, line, between, before, judge, onset, room, drowned, steady, noKnock };
})(typeof window !== "undefined" ? window : globalThis);
