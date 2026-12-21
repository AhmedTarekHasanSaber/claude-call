// Night 1: a thumbs-up («تمام») from the 21 hand points (hands-core thumbUp): a fist with the thumb straight up is one,
// also a little tilted or smaller; an open palm, an «L», a plain fist, a thumb down or sideways are not.
// Run: node farida/tests/thumb_test.js
const H = require('../app/src/main/assets/hands-core.js');
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
// a right hand facing the camera, wrist at the bottom: fingers' mcp / pip / dip / tip; folded = tips back near the palm
function hand({ thumb = 'up', fingers = 'folded', rot = 0, k = 1 } = {}) {
  const p = Array(21);
  p[0] = [100, 200];
  const xs = [82, 94, 106, 118];
  xs.forEach((x, i) => { const b = 5 + i * 4;
    p[b] = [x, 150];
    if (fingers === 'open' || (fingers === 'L' && i === 0)) { p[b + 1] = [x, 120]; p[b + 2] = [x, 100]; p[b + 3] = [x, 82]; }
    else { p[b + 1] = [x, 132]; p[b + 2] = [x, 145]; p[b + 3] = [x, 160]; } });
  p[1] = [84, 188]; p[2] = [72, 170];
  if (thumb === 'up') { p[3] = [70, 142]; p[4] = [69, 112]; }
  else if (thumb === 'down') { p[3] = [72, 196]; p[4] = [73, 226]; }
  else if (thumb === 'side') { p[3] = [46, 168]; p[4] = [20, 167]; }
  else { p[3] = [84, 160]; p[4] = [96, 158]; }   // across the fist
  const c = Math.cos(rot), s = Math.sin(rot);
  return p.map(([x, y]) => [100 + k * ((x - 100) * c - (y - 200) * s), 200 + k * ((x - 100) * s + (y - 200) * c)]);
}
const T = (o) => H.thumbUp(hand(o));
ok(T({}).ok, 'a thumbs-up: ' + JSON.stringify(T({})));
ok(T({ rot: .35 }).ok && T({ rot: -.35 }).ok, 'a little tilted is still one: ' + JSON.stringify([T({ rot: .35 }), T({ rot: -.35 })]));
ok(T({ k: .4 }).ok, 'small (far from her) is still one');
for (const [nm, o] of [['an open palm', { fingers: 'open' }], ['an «L»', { fingers: 'L' }], ['a plain fist', { thumb: 'in' }], ['a thumb down', { thumb: 'down' }], ['a thumb sideways', { thumb: 'side' }], ['tilted too far', { rot: 1 }]])
  ok(!T(o).ok, nm + ' is not a thumbs-up: ' + JSON.stringify(T(o)));
ok(!H.thumbUp(null).ok, 'no hand');
// night 1: rock / paper / scissors (rps.js)
{ const sc = hand({ thumb: 'in' }); [[5, 6, 7, 8], [9, 10, 11, 12]].forEach(([b, p1, p2, t], i) => { const x = sc[b][0]; sc[p1] = [x, 120]; sc[p2] = [x, 100]; sc[t] = [x, 82]; });
  const R = H.rpsOf;
  ok(R(hand({ thumb: 'in' })) === 'rock' && R(hand({ thumb: 'up' })) === 'rock', 'a fist = rock');
  ok(R(hand({ fingers: 'open', thumb: 'side' })) === 'paper', 'an open hand = paper');
  ok(R(sc) === 'scissors', 'two fingers = scissors: ' + R(sc));
  ok(R(hand({ fingers: 'L' })) === null && R(null) === null, 'one finger / nothing = unsure'); }
// night 1: fingers held up (0..5) for «رافع كام صباع؟»
{ const F = H.fingersUp, sc = hand({ thumb: 'in' }); [[5, 6, 7, 8], [9, 10, 11, 12]].forEach(([b, p1, p2, t]) => { const x = sc[b][0]; sc[p1] = [x, 120]; sc[p2] = [x, 100]; sc[t] = [x, 82]; });
  const got = [F(hand({ thumb: 'in' })), F(hand({ fingers: 'open', thumb: 'side' })), F(hand({ fingers: 'open', thumb: 'in' })), F(sc), F(hand({ fingers: 'L', thumb: 'side' })), F(hand({ thumb: 'up' }))];
  ok(JSON.stringify(got) === '[0,5,4,2,2,1]', 'fingers up: fist 0, open 5, open thumb in 4, scissors 2, L 2, thumbs-up 1: ' + JSON.stringify(got)); }
console.log(fails.length ? 'FAIL\n- ' + fails.join('\n- ') : 'no errors'); process.exit(fails.length ? 1 : 0);
