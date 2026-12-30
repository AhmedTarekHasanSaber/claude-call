// Night 1: a song in the room is told apart from talk (beat.js): music with a steady beat scores over the line at its
// tempo; speech, TV talk, a quiet room and a few claps stay under it.  Run: node farida/tests/beat_test.js
const B = require('../app/src/main/assets/beat.js');
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
// a quiet room for 3 s, then the sound: how many seconds until she dances (0 = never), as the page counts it (five good looks, a sure one = two), and the last look
const run = (gen, secs = 40) => { const c = B.core(); for (let i = 0; i < 3 * B.FPS; i++) c.push((.0006 + .0002 * rnd()) ** 2); c.reset(); let good = 0, at = 0, r = null;
  for (let i = 0; i < secs * B.FPS; i++) { c.push(gen(i / B.FPS, i) ** 2); if (i % B.FPS === B.FPS - 1) { r = c.look(); const k = B.song(r); good = k ? good + k : 0; if (good >= 5 && !at) at = (i + 1) / B.FPS; } } return { at, r }; };
// a song: a kick on every beat (fast attack, decay), a hat between, a bed of chords and noise
const song = (bpm, bed = .05) => (t) => { const per = 60 / bpm, ph = t % per, hp = (t + per / 2) % per;
  return bed * (1 + .3 * Math.sin(t * 3)) + .5 * Math.exp(-ph * 18) + .12 * Math.exp(-hp * 30) + .02 * rnd(); };
// speech: syllables at an uneven 3–7 a second, words, pauses of their own length
const speech = () => { let next = 0, until = 0, amp = 0, pause = 0; return (t) => {
  if (t > pause && t >= next) { next = t + .14 + rnd() * .2; until = t + .08 + rnd() * .1; amp = .1 + rnd() * .3; if (rnd() < .12) pause = t + .3 + rnd() * .9; }
  return (t < until && t > pause ? amp : 0) + .01 + .01 * rnd(); }; };
for (const bpm of [72, 96, 120, 128, 150]) for (const vol of [.25, .02]) {   // near and loud, and the level of a song across the room (−42 dB: the old one never danced to it)
  const g = song(bpm), { at, r } = run((t) => g(t) * vol);
  ok(at > 0 && at <= 16 && [1, .5, 2].some((m) => Math.abs(r.bpm - bpm * m) <= Math.max(4, bpm * m * .05)), 'a song at ' + bpm + ' (×' + vol + ') = she dances: ' + at + ' ' + JSON.stringify(r));
}
for (let k = 0; k < 6; k++) { const g = speech(), x = run((t) => g(t) * .2, 60); ok(!x.at, 'speech ' + k + ' is not a song: ' + JSON.stringify(x)); }
{ const a = speech(), b = speech(), d = speech(), x = run((t) => (a(t) + b(t) + d(t)) * .1, 60); ok(!x.at, 'three who talk at once are not a song: ' + JSON.stringify(x)); }
// a recitation: long steady notes of uneven length with a slow swell, a breath now and then. Never
const recite = () => { let end = 0, amp = .1, vib = 34; return (t) => { if (t >= end) { vib = 28 + rnd() * 10; end = t + .3 + rnd() * 1.6; amp = rnd() < .15 ? .004 : .06 + rnd() * .08; } return amp * (1 + .15 * Math.sin((t - end) * vib)) + .002 * rnd(); }; };
for (let k = 0; k < 16; k++) { const x = run(recite(), 90); ok(!x.at, 'a recitation ' + k + ' is never danced to: ' + JSON.stringify(x)); }
// right after a song (its beat is remembered 14 s): within 8 s nothing says «a song» any more, and nothing starts again
for (let k = 0; k < 8; k++) { const c = B.core(), see = B.judge(c), g = song([96, 110, 120, 132][k % 4]), q = recite(); let yes = 0, last = 0;
  for (let i = 0; i < 3 * B.FPS; i++) c.push((.0006 + .0002 * rnd()) ** 2); c.reset();
  for (let i = 0; i < 90 * B.FPS; i++) { const t = i / B.FPS; c.push((t < 30 ? g(t) : q(t - 30)) ** 2); if (i % B.FPS === B.FPS - 1) { const { k: y } = see(); if (t < 30) yes += y ? 1 : 0; else if (y) last = t - 30; } }
  ok(yes > 10 && last <= 8, 'a recitation right after a song ' + k + ': the song was heard ' + yes + ' s, the last yes ' + last.toFixed(1) + ' s into it'); }
ok(!run(() => .01 + .002 * rnd()).at, 'a steady hum is not a song');
ok(!run(() => .0006 + .0002 * rnd()).at, 'a quiet room is not a song');
const claps = (t) => (([1.2, 1.7, 5.3].some((c) => t >= c && t < c + .06)) ? .6 : .01) + .003 * rnd();
// review: a clock's tick and a beeping device are periodic too, but empty between: not songs
const tick = (t) => ((t % 1) < .03 ? .006 : 0) + .002 * rnd(), beep = (t) => ((t % .5) < .08 ? .05 : 0) + .002 * rnd();
for (const [nm, g] of [['a clock tick', tick], ['a beeping device', beep], ['three claps', claps]]) { const x = run(g); ok(!x.at, nm + ' is not a song: ' + JSON.stringify(x)); }
// barely over the room's own noise = not one either
{ const g = song(120), x = run((t) => .0006 + g(t) * .0008); ok(!x.at, 'a song nobody hears: ' + JSON.stringify(x)); }
{ const c = B.core(); for (let i = 0; i < 900; i++) c.push(.01); c.reset(); ok(c.n === 0 && c.look() === null, 'reset forgets'); }
// the phase: the next beat predicted lands on a kick
for (const bpm of [96, 120]) { const c = B.core(), g = song(bpm); let i = 0; for (; i < 14 * B.FPS + 7; i++) c.push(g(i / B.FPS) ** 2); const r = c.look();
  const t = (i + ((r.lag - r.phase) % r.lag)) / B.FPS, per = 60 / bpm, d = Math.min(t % per, per - (t % per));
  ok(d < .09, 'the next beat lands on a kick (off by ' + d.toFixed(3) + ' s): ' + JSON.stringify(r)); }
// the microphone's four bands (ears.js): each tone lands in its own, one window per 20 ms, whatever the block's size and rate
{ const src = require('fs').readFileSync(require('path').join(__dirname, '../app/src/main/assets/ears.js'), 'utf8'), bander = new Function(src.match(/function bander[\s\S]*?\n  }\n/)[0] + 'return bander')();
  for (const rate of [16000, 44100, 48000]) for (const [hz, k] of [[120, 0], [420, 1], [1200, 2], [4000, 3]]) { const b = bander(rate), all = []; let i = 0;
    while (i < rate) { const x = new Float32Array(128); for (let j = 0; j < 128; j++, i++) x[j] = .1 * Math.sin(2 * Math.PI * hz * i / rate); all.push(...b(x)); }
    const l = all[all.length - 1]; ok(all.length >= 49 && all.length <= 51 && l.indexOf(Math.max(...l)) === k && Math.abs(l[k] - .005) < .0016, hz + ' Hz at ' + rate + ' is in band ' + k + ': ' + all.length + ' ' + l); }
  ok(bander(16000)(new Float32Array(640).fill(NaN)).every((l) => l.every((v) => v === 0)), 'samples that are not numbers are silence'); }
const t0 = Date.now(); for (let k = 0; k < 20; k++) run(song(120), 8); const ms = (Date.now() - t0) / 20;
console.log('8 s of a song, everything ' + ms.toFixed(1) + ' ms (with filling)');
if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('no errors');
