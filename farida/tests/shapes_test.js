// Night 1: what his finger draws on her face, understood on the tablet ($1 recognizer, shapes.js): a heart, a star, a
// tick, a circle and a smile, drawn by a shaky hand at any size, a little turned, either way round, are known; a pat
// (back and forth), a tickle, a straight line and a scribble are not drawings.  Run: node farida/tests/shapes_test.js
const S = require('../app/src/main/assets/shapes.js');
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function hand(pts, { scale = 3, rot = 0, jitter = 4, rev = false, dx = 600, dy = 400 } = {}) {
  let dense = [];
  for (let i = 1; i < pts.length; i++) for (let k = 0; k < 10; k++) dense.push([pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k / 10, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k / 10]);
  dense.push(pts[pts.length - 1]); if (rev) dense.reverse();
  const c = Math.cos(rot), s = Math.sin(rot);
  return dense.map(([x, y]) => [dx + scale * (x * c - y * s) + (rnd() - .5) * jitter, dy + scale * (x * s + y * c) + (rnd() - .5) * jitter]);
}
const R = S._raw; let n = 0, good = 0;
for (const name of S.names) for (const rev of [false, true]) for (const rot of [-.3, 0, .25]) for (const scale of [1.6, 3]) {
  const pts = hand(name === 'heart' ? R.heart.map(([x, y]) => [x * 6, y * 6]) : name === 'star' || name === 'circle' || name === 'smile' ? R[name] : R.tick.map(([x, y]) => [x * 1.4, y * 1.4]), { scale, rot, rev, jitter: 6 });
  const r = S.match(pts); n++; if (r && r.name === name) good++; else fails.push(`${name} rev=${rev} rot=${rot} scale=${scale}: ${JSON.stringify(r)}`);
}
// not drawings
const pat = []; for (let i = 0; i < 6; i++) { pat.push([400, 300 + (rnd() - .5) * 8]); pat.push([800, 310 + (rnd() - .5) * 8]); }
ok(S.match(hand(pat, { scale: 1, dx: 0, dy: 0 })) === null, 'a pat back and forth is not a drawing: ' + JSON.stringify(S.match(hand(pat, { scale: 1, dx: 0, dy: 0 }))));
ok(S.match(hand([[300, 600], [900, 620]], { scale: 1, dx: 0, dy: 0 })) === null, 'a straight line is not a drawing');
ok(S.match(hand([[500, 700], [520, 640], [505, 700], [525, 650]], { scale: 1, dx: 0, dy: 0 })) === null, 'a small tickle is not a drawing');
const scrib = []; for (let i = 0; i < 25; i++) scrib.push([400 + rnd() * 400, 200 + rnd() * 400]);
const sr = S.match(hand(scrib, { scale: 1, dx: 0, dy: 0, jitter: 0 }));
ok(sr === null, 'a scribble is not a drawing: ' + JSON.stringify(sr));
// review: $1 ignores which way up: a frown-shaped pat over her head, a sideways arc and an L swipe are not smile / tick
const frown = R.smile.map(([x, y]) => [x, -y]), side = R.smile.map(([x, y]) => [y, x]);
for (const [nm, p] of [['frown', frown], ['sideways arc', side], ['L swipe', [[0, 0], [0, 100], [100, 100]]], ['upside-down tick', R.tick.map(([x, y]) => [x, -y])]])
  for (const rev of [false, true]) { const r = S.match(hand(p, { scale: 3, rev, jitter: 6 })); ok(!r || (r.name !== 'smile' && r.name !== 'tick'), nm + ' rev=' + rev + ' is not a smile / tick: ' + JSON.stringify(r)); }
ok(S.match(null) === null && S.match([[1, 1]]) === null, 'nothing / one point: null');
const t0 = Date.now(); for (let i = 0; i < 50; i++) S.match(hand(R.circle, { scale: 3 })); const ms = (Date.now() - t0) / 50;
ok(ms < 30, 'fast enough on a phone-class CPU (here ' + ms.toFixed(1) + ' ms)');
console.log(good + '/' + n + ' shapes known, ' + ms.toFixed(1) + ' ms each');
if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('no errors');
