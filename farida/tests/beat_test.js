// Night 1: a song in the room is told apart from talk (beat.js): music with a steady beat scores over the line at its
// tempo; speech, TV talk, a quiet room and a few claps stay under it.  Run: node farida/tests/beat_test.js
const B = require('../app/src/main/assets/beat.js');
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const run = (gen, secs = 10) => { const c = B.core(); for (let i = 0; i < secs * B.FPS; i++) c.push(gen(i / B.FPS, i)); return c.look(); };
// a song: a kick on every beat (fast attack, decay), a hat between, a bed of chords and noise
const song = (bpm, bed = .05) => (t) => { const per = 60 / bpm, ph = t % per, hp = (t + per / 2) % per;
  return bed * (1 + .3 * Math.sin(t * 3)) + .5 * Math.exp(-ph * 18) + .12 * Math.exp(-hp * 30) + .02 * rnd(); };
// speech: syllables at an uneven 3–7 a second, words, pauses of their own length
const speech = () => { let next = 0, until = 0, amp = 0, pause = 0; return (t) => {
  if (t > pause && t >= next) { next = t + .14 + rnd() * .2; until = t + .08 + rnd() * .1; amp = .1 + rnd() * .3; if (rnd() < .12) pause = t + .3 + rnd() * .9; }
  return (t < until && t > pause ? amp : 0) + .01 + .01 * rnd(); }; };
for (const bpm of [72, 96, 120, 128, 150]) {
  const r = run(song(bpm));
  ok(r && r.score >= B.LINE && Math.abs(r.bpm - bpm) <= Math.max(4, bpm * .05) || (r && r.score >= B.LINE && Math.abs(r.bpm - bpm / 2) <= 4) || (r && r.score >= B.LINE && Math.abs(r.bpm - bpm * 2) <= 6), 'a song at ' + bpm + ' bpm: ' + JSON.stringify(r));
}
for (let k = 0; k < 6; k++) { const r = run(speech()); ok(!r || r.score < B.LINE, 'speech ' + k + ' is not a song: ' + JSON.stringify(r)); }
ok(run(() => .01 + .002 * rnd()) === null || run(() => .01 + .002 * rnd()).score < B.LINE, 'a quiet room is not a song');
const claps = (t) => (([1.2, 1.7, 5.3].some((c) => t >= c && t < c + .06)) ? .6 : .01) + .003 * rnd();
// review: a quiet clock's tick and a beeping device are periodic too, but quiet and empty between: not songs
const tick = (t) => ((t % 1) < .03 ? .006 : 0) + .002 * rnd(), beep = (t) => ((t % .5) < .08 ? .05 : 0) + .002 * rnd();
for (const [nm, g] of [['a clock tick', tick], ['a beeping device', beep]]) { const r = run(g); ok(!r || r.score < B.LINE, nm + ' is not a song: ' + JSON.stringify(r)); }
// a song quieter than the room's hum ×2.5 between its beats is not one either (the floor given)
{ const c = B.core(); for (let i = 0; i < 10 * B.FPS; i++) c.push(song(120)(i / B.FPS)); ok(c.look(.05) === null && c.look(.001) !== null, 'the room\'s floor counts'); c.reset(); ok(c.n === 0, 'reset empties the window'); }
const rc = run(claps); ok(!rc || rc.score < B.LINE, 'three claps are not a song: ' + JSON.stringify(rc));
// the phase: the next beat predicted lands on a kick
{ const bpm = 120, c = B.core(); let i = 0; for (; i < 9 * B.FPS + 7; i++) c.push(song(bpm)(i / B.FPS)); const r = c.look();
  const nextF = i + ((r.lag - r.phase) % r.lag), t = nextF / B.FPS, per = 60 / bpm, d = Math.min(t % per, per - (t % per));
  ok(d < .07, 'the next beat lands on a kick (off by ' + d.toFixed(3) + ' s): ' + JSON.stringify(r)); }
const t0 = Date.now(); for (let k = 0; k < 20; k++) run(song(120), 8); const ms = (Date.now() - t0) / 20;
console.log('8 s window, look ' + ms.toFixed(1) + ' ms (with filling)');
if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('no errors');
