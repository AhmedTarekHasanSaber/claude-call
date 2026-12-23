// turn.js in node: when his turn starts and when it is over, with made-up rooms (levels in dB, 20 ms frames).
// node farida/tests/turn_test.js
const path = require("path"), fs = require("fs"), vm = require("vm");
const box = {}; box.globalThis = box;
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../app/src/main/assets/turn.js"), "utf8"), box);
const F = box.FaridaTurn; let bad = 0, n = 0;
const t = (name, ok, got) => { n++; if (!ok) { bad++; console.log("FAIL", name, got === undefined ? "" : JSON.stringify(got)); } };
// a steady little randomness (the same every run)
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** speech: syllables (5 frames loud, 2 soft) around `db`; k frames */
const say = (db, k) => Array.from({ length: k }, (_, i) => db + (i % 7 < 5 ? 3 * rnd() : -9 - 3 * rnd()));
const quiet = (db, k) => Array.from({ length: k }, () => db + 2 * rnd() - 1);
/** a TV: talk all the time around `db`, with short dips */
const tv = (db, k) => Array.from({ length: k }, (_, i) => db + (i % 11 < 8 ? 4 * rnd() - 2 : -6 * rnd()));
const mix = (a, b) => a.map((x, i) => 10 * Math.log10(Math.pow(10, x / 10) + Math.pow(10, (b[i] == null ? -100 : b[i]) / 10)));
/** feed frame by frame: when is it over (the frame), and why */
const run = (lv, o) => { for (let i = 1; i <= lv.length; i++) { const j = F.judge(lv.slice(0, i), typeof o === "function" ? o(i) : o); if (j.done) return { at: i, why: j.done, hot: j.hot }; } return { at: -1, why: "" }; };

// 1. a quiet room: over 0.7 s after his last word, never in the middle
{ const words = 100, lv = say(-30, words).concat(quiet(-58, 100)), r = run(lv, { room: -58 });
  t("quiet: over by its tail", r.why === "tail", r); t("quiet: 0.7 s after his last word", r.at >= words + F.T.TAIL - 4 && r.at <= words + F.T.TAIL + 2, r); }
// 2. a TV 10 dB under him all along: the same answer time (this is what kept his turn open for 10-20 s)
{ const words = 120, lv = mix(say(-30, words).concat(quiet(-60, 200)), tv(-42, 320)), r = run(lv, { room: -43 });
  t("tv 12 dB softer: over by its tail", r.why === "tail", r); t("tv: not before his last word", r.at > words, r); t("tv: within 1 s of it", r.at <= words + 50, r); }
// 3. a TV nearly as loud as him: it can't be told apart, the cap ends it (12 s), never forever
{ const lv = mix(say(-30, 100).concat(quiet(-60, 700)), tv(-29, 800)), r = run(lv, { room: -31 });
  t("a TV as loud as him: ended anyway", r.at > 0 && r.at <= F.T.CAP, r); }
// 4. a child's soft voice in a quiet room
{ const words = 90, lv = say(-46, words).concat(quiet(-60, 100)), r = run(lv, { room: -60 });
  t("a child: over by its tail", r.why === "tail" && r.at > words - 3 && r.at <= words + 40, r); }
// 5. a pause inside his sentence (0.5 s) doesn't end it; 0.9 s does
{ const a = say(-30, 60).concat(quiet(-58, 25), say(-30, 60), quiet(-58, 80)), r = run(a, { room: -58 });
  t("a 0.5 s pause stays one turn", r.at > 145, r);
  const b = say(-30, 60).concat(quiet(-58, 45), say(-30, 60)), r2 = run(b, { room: -58 }); t("a 0.9 s pause ends it", r2.at > 60 && r2.at < 105, r2); }
// 6. only her name, then a breath of 1 s, then what he wants: still one turn (NAME_TAIL), a plain turn would have ended
{ const lv = say(-30, 28).concat(quiet(-58, 50), say(-30, 80), quiet(-58, 80)), r = run(lv, (i) => ({ room: -58, nameOnly: i <= 100 }));
  t("the name, a breath, the request: one turn", r.at > 150, r);
  const r2 = run(lv, { room: -58 }); t("(without nameOnly it ends in the breath)", r2.at < 80, r2); }
// 7. he starts soft and goes louder: the end follows his real level; he trails off soft: the soft end is still his
{ const words = 100, lv = say(-40, 30).concat(say(-28, 70), quiet(-58, 80)), r = run(lv, { room: -58 }); t("soft then loud", r.at > words && r.at <= words + 40, r);
  const l2 = say(-28, 70).concat(say(-37, 40), quiet(-58, 80)), r2 = run(l2, { room: -58 }); t("trails off soft: not cut at the soft part", r2.at > 110, r2); }
// 8. the cap
{ const r = run(say(-30, 800), { room: -58 }); t("the cap", r.why === "cap" && r.at === F.T.CAP, r); }
// 9. nothing known about the levels: no crash, only the cap ends it
{ const r = run(new Array(700).fill(null), {}); t("no levels: the cap", r.why === "cap", r); t("level([]) = null", F.level([]) === null); }
// 10. a clap isn't his level
{ const lv = say(-34, 100); lv[50] = -8; lv[51] = -9; t("a clap isn't his level", F.level(lv) < -28, F.level(lv)); }
// 11. onset: he starts again (his level known); the TV alone never counts; how far back his first word is
{ const lv = quiet(-58, 60).concat(say(-31, 14)), b = F.onset(lv, { his: -29, room: -58 }); t("he starts again", b >= 9 && b <= 16, b);
  let hits = 0; const only = tv(-43, 400); for (let i = 20; i < only.length; i++) if (F.onset(only.slice(Math.max(0, i - 75), i), { his: -29, room: -43 }) >= 0) hits++;
  t("the TV alone never starts a turn", hits === 0, hits);
  const over = mix(quiet(-58, 60).concat(say(-30, 16)), tv(-43, 76)); t("he starts again over the TV", F.onset(over, { his: -29, room: -43 }) > 0);
  t("a click never starts one", F.onset(quiet(-58, 60).concat([-20, -22, -50, -57, -58, -57]), { his: -29, room: -58 }) === -1);
  t("no levels known: never", F.onset(quiet(-58, 60), {}) === -1); t("too short: never", F.onset(say(-20, 5), { room: -60 }) === -1); }
// 12. a softer person answers in the same talk (a child 14 dB under him): with a face in front (slack 16) she hears them
{ const lv = quiet(-58, 60).concat(say(-43, 14)); t("a softer voice with a face in front", F.onset(lv, { his: -29, room: -58, slack: 16 }) > 0); t("(not without one)", F.onset(lv, { his: -29, room: -58 }) === -1); }
// 13. the room's own level
{ t("room of a quiet minute", Math.abs(F.room(quiet(-58, 100)) + 58) < 2, F.room(quiet(-58, 100))); t("room with a TV", Math.abs(F.room(tv(-43, 200)) + 44) < 4, F.room(tv(-43, 200))); t("too little to say", F.room([-50]) === null); }
// 14. the line: 5-12 dB under him
{ t("line in a quiet room", F.line(-30, -60) === -42, F.line(-30, -60)); t("line with a near TV", F.line(-30, -36) === -35, F.line(-30, -36)); t("line, the room unknown", F.line(-30, null) === -42); }
// 15. (Dec 23) a TV behind him: half way between the two decides, when they are 5 dB apart or more
{ t("half way", F.between(-28, -40) === -34, F.between(-28, -40)); t("never closer than 4 dB to him", F.between(-28, -33.5) === -32, F.between(-28, -33.5)); t("too close to tell", F.between(-28, -31) === null); t("nothing known", F.between(-28, null) === null && F.between(null, -30) === null);
  const lv = mix(say(-28, 100).concat(quiet(-60, 500)), tv(-38, 600)), a = run(lv, { room: -60 }), b = run(lv, { room: -60, tv: -38 }); t("without it his turn goes on with the TV", a.at === -1 || a.at > 300, a); t("with it he is over in 1.4 s", b.why === "tv" && b.at > 130 && b.at < 190, b); }
// 16. how loud was what talked before he began, inside the same levels (a call looks back some seconds)
{ const x = F.before(tv(-42, 220).concat(mix(say(-27, 80), tv(-42, 80))), -26); t("the TV's level from before his first word", x != null && Math.abs(x + 41) < 4, x); t("he starts them himself: nothing to say", F.before(quiet(-58, 20).concat(say(-27, 200)), -26) === null); }
// 17. does the room never fall under him (his words stand still and it stays loud), or is it his own long breath?
{ t("a room as loud as he is", F.drowned(quiet(-31, 90), -28) === true); t("he only breathes", F.drowned(say(-28, 40).concat(quiet(-58, 60)), -28) === false); }
// 18. who calls loudly goes on softer: the line stays 6 dB over a soft TV, it doesn't climb with his call
{ t("6 dB over a soft TV", F.between(-22, -40) === -34 && F.between(-22, -46) === -40, [F.between(-22, -40), F.between(-22, -46)]); t("a TV near him: half way still", F.between(-22, -30) === -26 && F.between(-22, -34) === -28, F.between(-22, -30)); }
// 19. is it a TV (it goes on and on) or one sentence of somebody?
{ t("a TV goes on", F.steady(tv(-42, 300)) === true); t("one sentence in a quiet room doesn't", F.steady(quiet(-60, 120).concat(say(-38, 100), quiet(-60, 80)), -38) === false); t("too little to say", F.steady(tv(-42, 60)) === false); }
console.log(bad ? bad + " of " + n + " failed" : "no errors (" + n + " checks)"); process.exit(bad ? 1 : 0);
