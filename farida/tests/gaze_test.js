// Night 1: she looks where he looks (gaze.js). Yaw from YuNet's 5 points; a held turn to his right = she glances to the
// screen's right, to his left = the screen's left; back = she looks back; a quick glance, a nod or a tilted head
// facing her does nothing; 15 s between two.  Run: node farida/tests/gaze_test.js
global.window = undefined;
require('../app/src/main/assets/gaze.js');
const G = globalThis.GazeCore;
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
// a face in the raw camera image: eyes 60 px apart at (300±30, 200), nose below; yaw moves the nose along the eyes;
// tilt turns the whole face (a head leaning to one side but facing her)
function face(yaw, tilt = 0, cx = 300, cy = 200) {
  const P = [[-30, 0], [30, 0], [yaw * 60, 30], [-22, 55], [22, 55]], c = Math.cos(tilt), s = Math.sin(tilt);
  return P.flatMap(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
}
ok(Math.abs(G.yaw(face(0))) < .01 && Math.abs(G.yaw(face(.3)) - .3) < .01 && Math.abs(G.yaw(face(.3, .5)) - .3) < .01, 'yaw read on the eyes\' own axis');
ok(G.yaw(null) === null && G.yaw([1, 1, 1, 1, 1, 1]) === null, 'unreadable: null');
const run = (yaws, t0 = 0, m = G.make(), keep) => { if (!keep) G.last = -1e9; const out = []; yaws.forEach((y, i) => { const r = G.feed(m, G.yaw(face(y)), t0 + i * 400); if (r) out.push(r); }); return { out, m }; };
// he turns to HIS right (the nose goes to the image's left: yaw < 0) and holds it: once «right», then «back»
let a = run([0, 0, -.35, -.4, -.38, -.4, -.36, 0, 0]);
ok(a.out.join() === 'right,back', 'a held turn to his right → she glances right, then back: ' + a.out);
a = run([0, .3, .35, .32, .4, .05]);
ok(a.out.join() === 'left,back', 'to his left → left, then back: ' + a.out);
ok(run([0, -.4, 0, -.4, 0, .4, 0]).out.length === 0, 'quick glances are nothing');
ok(run([.1, -.1, .15, -.05, .12, 0]).out.length === 0, 'small moves facing her are nothing');
// a tilted head facing her: no yaw
{ const m = G.make(), o = []; for (let i = 0; i < 8; i++) { const r = G.feed(m, G.yaw(face(0, .6)), i * 400); if (r) o.push(r); } ok(!o.length, 'a tilted head facing her is nothing'); }
// 15 s between two
{ const r1 = run([-.4, -.4, -.4, 0, -.4, -.4, -.4, 0]); ok(r1.out.join() === 'right,back', 'two turns 1.6 s apart: only one glance: ' + r1.out);
  const m = r1.m; const r2 = run([-.4, -.4, -.4], 20000, m, true); ok(r2.out.join() === 'right', 'after 15 s it counts again: ' + r2.out); }
// review: the 15 s are for everyone: a face lost and found (a new track) right after a glance doesn't glance again
{ const a1 = run([-.4, -.4, -.4], 0); const b1 = run([.4, .4, .4], 3000, G.make(), true); ok(a1.out.join() === 'right' && b1.out.length === 0, 'a new track 3 s later: no second glance: ' + a1.out + ' / ' + b1.out); }
console.log(fails.length ? 'FAIL\n- ' + fails.join('\n- ') : 'no errors'); process.exit(fails.length ? 1 : 0);
