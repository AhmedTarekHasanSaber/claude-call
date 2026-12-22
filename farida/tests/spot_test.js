// Build 24: her own name spotter (spot-core.js, faces-worker.js spotFeed). In node: (1) it learns a «name» from bursts
// labelled by her NAS (synthetic 96-number embeddings: every «her name» burst holds the name's look among other speech),
// arms only with enough of both, catches a new call and stays quiet on other speech; a wrong wake raises the line; it
// survives a save / load in 1-byte numbers. (2) The two real models (vendor/oww-*.onnx): their shapes, 8 mel frames per
// 80 ms, one embedding per step, the time. Run: node farida/tests/spot_test.js  (also run by page_ui.js)
const fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const C = require(path.join(A, 'spot-core.js'));
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += rnd(); return s - 3; };
const vec = (base, noise) => Array.from({ length: 96 }, (_, i) => (base ? base[i] : 0) + gauss() * noise);
const NAME = vec(null, 1), NAME2 = vec(null, 1);   // her name's look, and a second piece of it
const speech = () => vec(null, 1);                  // any other speech
const call = () => { const b = []; for (let i = 0; i < 6; i++) b.push(speech()); b.push(vec(NAME, .35), vec(NAME2, .35)); for (let i = 0; i < 8; i++) b.push(speech()); return b; };
const other = () => Array.from({ length: 16 }, speech);

{
  const M = C.Model(null);
  for (let i = 0; i < 5; i++) M.add(call(), true);
  for (let i = 0; i < 25; i++) M.add(other(), false);
  M.build();
  check(!M.armed, 'not armed with 5 calls: ' + JSON.stringify(M.stats()));
  M.add(call(), true); M.add(call(), true); M.add(call(), true); M.build();
  check(M.armed, 'armed with 8 calls and 25 others: ' + JSON.stringify(M.stats()));
  { const st = M.stats(); check(st.nt > -1 && st.pm > st.nt && st.pm >= st.line, 'night 1: her heartbeat gets the top «not her» and the middle «her name» scores: ' + JSON.stringify(st)); }
  check(M.hit(vec(NAME, .35), vec(NAME2, .35)), 'a new call is caught: ' + M.score(vec(NAME, .35), vec(NAME2, .35)) + ' line ' + M.line);
  let fa = 0; for (let i = 0; i < 300; i++) if (M.hit(speech(), speech())) fa++;
  check(fa === 0, 'other speech never wakes her: ' + fa + ' of 300');
  check(!M.hit(vec(NAME, .35), speech()), 'one look alone is not enough (two in a row)');
  const line = M.line, near = [vec(NAME, .9), vec(NAME2, .9)];
  M.wrongWake([speech(), ...near, speech(), speech()]); M.build();
  check(M.line >= line && M.wrong === 1, 'a wrong wake is learnt: the line stays or goes up ' + line + ' → ' + M.line);
  const saved = JSON.parse(JSON.stringify(M.save())), M2 = C.Model(saved);
  check(M2.pos.length === M.pos.length && M2.neg.length === M.neg.length && Math.abs(M2.line - M.line) < .02 && M2.armed === M.armed, 'save / load keeps it: ' + JSON.stringify(M2.stats()));
  check(JSON.stringify(saved).length < 600000, 'what she keeps is small: ' + JSON.stringify(saved).length + ' bytes');
  check(!JSON.stringify(saved).match(/[\u0600-\u06FF]/), 'no words kept');
  check(!C.Model(null).hit(vec(NAME, .3), vec(NAME2, .3)), 'an empty model never fires');
  const t0 = Date.now(); M.build(); console.log('learning (8 calls, 26 others): ' + (Date.now() - t0) + ' ms');
}

// 24.5: real speech embeddings share a big common part (cosine ~.9 between any two): without centring every «not her»
// scored like her name (the tablet's line 1, recall 0, Dec 21). Centred on the house's sound, she arms and catches it.
{
  const COMMON = vec(null, 4), off = (v) => v.map((x, i) => x + COMMON[i]);
  const callC = () => call().map(off), otherC = () => other().map(off);
  const raw = (a, b) => { const u = C.unit(a), w = C.unit(b); return C.cos(u, w); };
  check(raw(otherC()[0], otherC()[1]) > .8, 'the common part makes any two alike: ' + raw(otherC()[0], otherC()[1]).toFixed(2));
  const M = C.Model(null);
  for (let i = 0; i < 10; i++) M.add(callC(), true);
  for (let i = 0; i < 60; i++) M.add(otherC(), false);
  M.build();
  check(M.armed && M.line < .95, 'centred: armed, a real line: ' + JSON.stringify(M.stats()));
  check(M.hit(off(vec(NAME, .35)), off(vec(NAME2, .35))), 'centred: a new call is caught');
  let fa = 0; for (let i = 0; i < 300; i++) if (M.hit(off(speech()), off(speech()))) fa++;
  check(fa <= 1, 'centred: other speech does not wake her: ' + fa + ' of 300');
  const M2 = C.Model(JSON.parse(JSON.stringify(M.save())));
  const r = JSON.parse(JSON.stringify(M.built0())), M3 = C.Model(null); M3.apply(r);
  check(M3.hit(off(vec(NAME, .35)), off(vec(NAME2, .35))) && M2.armed, 'the centre travels with what a worker learnt (built0 / apply) and a reload');
}

(async () => {
  const ort = require(path.join(A, 'vendor', 'ort.wasm.min.js'));
  ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error'; ort.env.wasm.wasmPaths = path.join(A, 'vendor') + path.sep;
  // the worker's own code, its spotFeed, on node's ort
  global.self = global; global.ort = ort; global.handBase = '';
  const src = fs.readFileSync(path.join(A, 'faces-worker.js'), 'utf8');
  const sf = src.slice(src.indexOf('const SP = {'), src.indexOf('async function handle('));
  const model = async (b, f) => new Uint8Array(fs.readFileSync(path.join(A, 'vendor', f)));
  const opts = () => ({ executionProviders: ['wasm'] });
  const spotFeed = new Function('ort', 'model', 'opts', 'handBase', sf + '; return spotFeed;')(ort, model, opts, '');
  const a = new Float32Array(1280 * 15); for (let i = 0; i < a.length; i++) a[i] = Math.sin(i / 9) * 4000 * (i % 3000 < 1500 ? 1 : .2);
  let t0 = Date.now(); const out = await spotFeed({ a: a.buffer, reset: true });
  const ms = (Date.now() - t0) / 15;
  check(out.length === 15, '15 steps → 15 answers: ' + out.length);
  const got = out.filter(Boolean);
  check(out.slice(0, 8).every((e) => e === null) && got.length >= 5, 'the first ~0.76 s fill the mel window, then one embedding a step: ' + got.length);
  check(got.every((e) => e.length === 96 && e.every(Number.isFinite)), 'embeddings of 96 numbers');
  const more = await spotFeed({ a: new Float32Array(1280 * 2).buffer, reset: false });
  check(more.length === 2 && more.every(Boolean), 'a stream goes on without a reset');
  console.log('timing (node, 1 wasm thread): ' + ms.toFixed(1) + ' ms an 80 ms step');
  check(ms < 60, 'fast enough: ' + ms);
  // cycle 37: the DTW shadow (numbers only): a sequence in itself = 1; inside a longer one = still high; her name's
  // sequence scores above unrelated speech; the model reports {pm, nt, n90} and stays as it was (it never wakes on it)
  { const u = (v) => C.unit(v), seqA = [vec(null, 1), vec(null, 1), vec(null, 1), vec(null, 1)].map(u);
    check(Math.abs(C.dtwSim(seqA, seqA) - 1) < 1e-5, 'dtw: itself = 1');
    const longer = [vec(null, 1), vec(null, 1)].map(u).concat(seqA, [vec(null, 1)].map(u));
    check(C.dtwSim(seqA, longer) > .99, 'dtw: free start and end: ' + C.dtwSim(seqA, longer));
    const P = Array.from({ length: 6 }, () => seqA.map((e) => u(Array.from(e, (x) => x + gauss() * .15))));
    const N = Array.from({ length: 20 }, () => Array.from({ length: 6 }, () => u(vec(null, 1))));
    const sh = C.dtwShadow(P, N);
    check(sh && sh.pm > .4 && sh.nt < sh.pm && sh.n90 <= sh.nt, 'dtw shadow: hers above «not her»: ' + JSON.stringify(sh)); }
  if (fails.length) { console.log('FAILS:\n' + fails.join('\n')); process.exit(1); }
  console.log('no errors');
})().catch((e) => { console.log('FAILS: ' + e.stack); process.exit(1); });
