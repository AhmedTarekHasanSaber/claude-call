// ready.js (build 91): HER WORD RULES ARE MADE READY BEFORE ANYBODY SPEAKS.
// Found Dec 24 in the marks of the real talks: her page stood still for 1.2-1.5 s at the very moment she was asked, and for half a second more at the
// sentence after it: 9 times since build 78, always the first sentences after her page had started (his «لسه الرد بطئ»). Every rule about his words is a
// pattern the browser makes into a program at its first use, and once more, a quicker one, at its second: with the 81 moves (four long patterns each)
// that was a second and a half on this tablet, taken out of his waiting. Now they are used twice each, one at a time, in the first quiet seconds after a start.
// Build 93: also while a talk is open. It used to wait for the end of one: he opened her at 12:28 on Dec 24, she greeted him at once, and his first sentence, 13 s after the start,
// waited 1.6 s for rules that had been standing still since she said hello. A step is 5 to 50 ms here: her voice plays on by itself, and what he says is kept meanwhile.
// The sentences here are nobody's and ask for nothing: no rule may match them, so nothing of what she keeps in mind changes (tests/ready_test.js).
(function (W) {
  "use strict";
  const FIRST = 1500, GAP = 25, SLOW = 60, SAY = [" انا رايح اشتري عيش وراجع ", "النهارده كنت قاعد بره شويه مع واحد من الشغل", "المفروض نخلص الموضوع ده وبعدين نشوف", "i am going out now"];
  const S = { n: 0, of: 0, ms: 0, top: 0, topOf: "", at: 0, done: false, err: 0 }; let steps = null, i = 0;
  const twice = (re, t) => { if (re) { re.test(t); re.test(t); } };
  /** what is still to be made: [name, function], each a few milliseconds */
  function list() {
    const l = [], M = W.FaridaMovesSay, all = (r) => { if (r) for (const f of ["v", "n", "t", "c"]) twice(r[f], SAY[0]); };
    if (M && M.one) { for (let k = 0; k < M.T.length; k++) l.push(["move " + k, () => all(M.one(k))]); l.push(["today's", () => { const old = new Set(M.T.map((x, k) => M.one(k))); for (const r of M.rules()) if (!old.has(r)) all(r); }]); }
    const of = [["looks", (t) => W.FaridaLooks.of(t, "", true, false)], ["hersay", (t) => M.hersay(t)], ["songs", (t) => W.FaridaSongs.asked(t)], ["meet", (t) => W.FaridaMeet.asked(t)], ["quiet", (t) => W.FaridaSure.quiet(t, false)],
      ["call", (t) => W.FaridaSure.callOut(t)], ["voice", (t) => W.FaridaSure.voice(t)], ["sure", (t) => !W.FaridaSure.asking() && W.FaridaSure.of(t)], ["album", (t) => W.FaridaAlbum.asked(t)], ["apps", (t) => W.FaridaApps.other(t)], ["pals", (t) => W.FaridaPals.agreed(t)], ["draw", (t) => W.FaridaAdds.asked(t, { there: true })], ["things", (t) => W.FaridaAdds.hits(t)]];   // (build 94: what she can draw by its name: 105 names, a table made at its first use)
    for (const t of SAY) for (const [n, f] of of) l.push([n, () => f(t)], [n, () => f(t)]);
    return l;
  }
  function step() {
    if (!steps) { steps = list(); S.of = steps.length; } if (i >= steps.length) return false;
    const [n, f] = steps[i++], a = W.performance ? W.performance.now() : 0; try { f(); } catch (e) { S.err++; }
    const d = (W.performance ? W.performance.now() : 0) - a; S.n = i; S.ms += d; if (d > S.top) { S.top = d; S.topOf = n; } if (i < steps.length) return true;
    S.done = true; S.at = Date.now(); steps = []; console.log("ready: " + S.of + " word rules in " + Math.round(S.ms) + " ms, the longest " + Math.round(S.top) + " (" + S.topOf + ")" + (S.err ? ", " + S.err + " not there" : "")); return false;
  }
  /** nobody talks with her, nobody makes a sound: faster */
  const free = () => { const t = W.Talk && W.Talk.S; return !(t && t.state && t.state !== "idle") && !(W.Ears && W.Ears.speaking); };
  function go() { let more = true, ms = SLOW; try { more = step(); if (free()) ms = GAP; } catch (e) { more = false; } if (more) W.setTimeout(go, ms); }
  W.FaridaReady = { S, step, list };
  if (W.document && W.setTimeout) W.setTimeout(go, FIRST);
})(typeof window === "undefined" ? globalThis : window);
