// Farida 2, phase 2: her face memory in node: the pure parts (faces-core.js: YuNet decoding, the similarity alignment,
// matching, facts) and the real models (the APK's vendored onnxruntime-web, yunet.onnx, sface.onnx) on synthetic
// pictures, with the time one check takes. The real photos run in the page (faces_ui.js, Chromium decodes the JPEGs).
// Run: node farida/tests/faces_test.js   (also run by page_ui.js; prints «no errors»)
const fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const C = require(path.join(A, 'faces-core.js'));
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };
const near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6);

// ---- 1. the similarity transform: a known rotation + scale + shift is found back exactly
{
  const ang = .3, sc = 1.7, tx = 12, ty = -7, a = sc * Math.cos(ang), b = sc * Math.sin(ang);
  const src = [[10, 20], [50, 22], [30, 40], [15, 60], [48, 61]], dst = src.map(([x, y]) => [a * x - b * y + tx, b * x + a * y + ty]);
  const m = C.similarity(src, dst);
  check(near(m[0], a, 1e-9) && near(m[1], b, 1e-9) && near(m[2], tx, 1e-9) && near(m[3], ty, 1e-9), 'similarity: ' + m.join(','));
}
// ---- 2. align: landmarks already on the template = the same picture back (OpenCV's alignCrop, identity case)
{
  const w = 112, h = 112, rgba = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { rgba[i * 4] = i % 251; rgba[i * 4 + 1] = (i * 7) % 253; rgba[i * 4 + 2] = (i * 13) % 241; rgba[i * 4 + 3] = 255; }
  const out = C.align(rgba, w, h, C.TEMPLATE.flat());
  let bad = 0; for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) if (Math.abs(out[i * 3 + c] - rgba[i * 4 + c]) > 1) bad++;
  check(bad === 0, 'align identity: ' + bad + ' pixels off');
  // the same face twice as big and shifted: the aligned crop is the same picture
  const W = 300, H = 300, big = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = Math.round(127 + 100 * Math.sin((x - 40) / 9) * Math.cos((y - 30) / 11)); const o = (y * W + x) * 4; big[o] = v; big[o + 1] = 255 - v; big[o + 2] = v >> 1; big[o + 3] = 255; }
  const lm2 = C.TEMPLATE.flat().map((v, i) => v * 2 + (i % 2 ? 30 : 40));
  const ref = new Uint8ClampedArray(112 * 112 * 4);
  for (let y = 0; y < 112; y++) for (let x = 0; x < 112; x++) { const v = Math.round(127 + 100 * Math.sin((2 * x) / 9) * Math.cos((2 * y) / 11)); const o = (y * 112 + x) * 4; ref[o] = v; ref[o + 1] = 255 - v; ref[o + 2] = v >> 1; ref[o + 3] = 255; }
  const o2 = C.align(big, W, H, lm2); let off = 0; for (let i = 0; i < 112 * 112; i++) off += Math.abs(o2[i * 3] - ref[i * 4]);
  check(off / (112 * 112) < 2, 'align scaled + shifted: mean error ' + (off / 12544).toFixed(2));
}
// ---- 3. YuNet decoding: one anchor made sure → one face where it says, NMS keeps one of two overlapping
{
  const pw = 64, ph = 64, out = {};
  for (const s of [8, 16, 32]) { const n = (pw / s) * (ph / s); out['cls_' + s] = new Float32Array(n); out['obj_' + s] = new Float32Array(n); out['bbox_' + s] = new Float32Array(n * 4); out['kps_' + s] = new Float32Array(n * 10); }
  const i = 2 * 4 + 1;   // stride 16: row 2, col 1
  out.cls_16[i] = .95; out.obj_16[i] = .9; out.bbox_16.set([.5, .5, Math.log(2), Math.log(2.5)], i * 4); out.kps_16.set([.2, .3, .8, .3, .5, .6, .3, .9, .7, .9], i * 10);
  out.cls_16[i + 1] = .9; out.obj_16[i + 1] = .9; out.bbox_16.set([-.4, .5, Math.log(2), Math.log(2.5)], (i + 1) * 4);   // overlaps it
  const f = C.decode(out, pw, ph, .5);
  check(f.length === 1 && near(f[0].x, (1.5 * 16) - 16, 1e-4) && near(f[0].w, 32, 1e-3) && near(f[0].h, 40, 1e-3) && near(f[0].lm[0], 1.2 * 16, 1e-4) && near(f[0].lm[9], 2.9 * 16, 1e-4) && near(f[0].score, Math.sqrt(.95 * .9), 1e-6), 'decode: ' + JSON.stringify(f));
  check(C.decode(out, pw, ph, .95).length === 0, 'decode: below the score, nothing');
}
// ---- 4. matching: the threshold 0.363, the best of each person's faces, a new face kept only when it adds something
{
  const rnd = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647) - .5; };
  const vec = (r) => C.unit(Array.from({ length: 128 }, r));
  const r1 = rnd(7), r2 = rnd(99), base = vec(r1), other = vec(r2);
  const mix = (a, b, k) => C.unit(a.map((x, i) => x * (1 - k) + b[i] * k));
  const people = [{ id: 'a', name: 'Test A', emb: [C.round4(base)] }, { id: 'b', name: 'Test B', emb: [C.round4(other)] }];
  check(C.match(mix(base, vec(rnd(3)), .3), people).person.id === 'a', 'a near face matches A');
  { // what a followed face keeps of a look (the voices' review, Dec 25): its best since it bears THIS name, and this look's own score for it
    const A = people.find((p) => p.id === 'a'), B = people.find((p) => p.id !== 'a'), eA = mix(base, vec(rnd(3)), .3), mA = C.match(eA, people);
    let t = C.noted({ pid: 'a', top: mA.score }, mA, eA, null, A); check(t.top === mA.score && t.sc === mA.score, 'named now: its score is both');
    t = C.noted({ pid: 'a', top: .9 }, mA, eA, 'a', A); check(t.top === .9 && t.sc === mA.score, 'the same name: the best stays, this look is its own');
    if (B && (B.emb || []).length) { const eB = B.emb[0], mB = C.match(eB, people); t = C.noted({ pid: B.id, top: .9 }, mB, eB, 'a', B); check(t.top === mB.score && t.sc === mB.score, 'another one stepped into its place: the best starts again at her own score, never the old one');
      t = C.noted({ pid: 'a', top: .9 }, mB, eB, 'a', A); check(t.top === .9 && t.sc < mB.score && near(t.sc, Math.max(...A.emb.map((e) => C.cosine(e, eB))), 1e-9), 'the look is nearer to somebody else and the name stayed: this look counts for the name it bears, and that is low: ' + t.sc); } else check(false, 'a second person to test with');
    t = C.noted({ pid: null, top: .2, sc: .6 }, C.match(vec(rnd(5)), people), vec(rnd(5)), 'a', null); check(t.sc === null && t.top === .2, 'no name: no score for a name');
    // the second review: `best` = of the last six compared looks under this name (a look-alike who keeps the name loses the first one's best); `due` = which faces need comparing now
    t = { pid: 'a', top: .9 }; for (let i = 0; i < 6; i++) t = C.noted(t, Object.assign({}, mA, { score: .45 }), eA, 'a', A); check(near(t.best, .45, 1e-9) && t.top === .9 && t.scs.length === 6, 'six looks at .45 under the name: the best of them is .45, whatever it scored once: ' + t.best);
    t = C.noted(t, mA, eA, 'a', A); check(near(t.best, mA.score, 1e-9) && t.scs.length === 6, 'a good look again: that is the best again'); t.pid = 'b'; t = C.noted(t, C.match(B.emb[0], people), B.emb[0], 'a', B); check(t.scs.length === 1 && near(t.best, t.sc, 1e-9), 'another name: the six start again');
    t.pid = null; t = C.noted(t, mA, eA, 'b', null); check(t.best === null && t.scs === null && t.sc === null, 'no name: none of it');
    check(C.due([], 1000, 5000) && C.due([{ pid: null, embAt: 999 }], 1000, 5000) && !C.due([{ pid: 'a', embAt: 0 }], 4000, 5000) && C.due([{ pid: 'a', embAt: 0 }], 5001, 5000) && C.due([{ pid: 'a', embAt: 0 }], 1501, 1500) && !C.due([{ pid: 'a', embAt: 0 }], 1500, 1500) && C.due([{ pid: 'a', embAt: 4000 }, { pid: 'b', embAt: 0 }], 5001, 5000), 'which faces are due: nobody there, one without a name, a named one after `every` ms');
    const fsrc = require('fs').readFileSync(require('path').join(__dirname, '../app/src/main/assets/faces.js'), 'utf8');
    check(fsrc.includes('const need = enrolling || asked || C.due(S.tracks, now, keen());') && fsrc.includes('(window.FaridaVoices && FaridaVoices.keen && FaridaVoices.keen()) || (window.FaridaCamKey && FaridaCamKey.keen && FaridaCamKey.keen()) ? 1500 : 5000') && fsrc.includes('t.cmpAt = S.shotAt || now;') && fsrc.includes('S.shotAt = Date.now();') && fsrc.includes('S.shotAt = 0;'), 'her eyes use it: every 1.5 s while a voice is asked for or learnt (voices.js keen), every 5 s else; and each compare keeps when its picture was taken');
    // the third review: that time was first written into `t.shot`, the passer-by's kept picture (Dec 22): no snapshot was ever taken again, and the picture of a stranger who had left was cut from the frame at his old place
    check((fsrc.match(/\bt\.shot\s*=(?!=)/g) || []).length === 1 && fsrc.includes('!t.shot && t.embs.length >= 2 && farOff(t, 1)) { t.shot = { img: picOf(t), icon: iconOf(t) }; }'), 'the passer-by\'s picture taken while he is here is the only thing ever written to t.shot'); }
  const far = C.match(vec(rnd(5)), people);
  check(far.person === null && far.score < C.SAME, 'a random face is nobody: ' + far.score.toFixed(3));
  check(near(C.cosine(C.round4(base), base), 1, 1e-5), 'four decimals keep the face');
  const p = { emb: [C.round4(base)] };
  check(!C.addEmb(p, mix(base, other, .02)) && p.emb.length === 1, 'a near copy is not kept');
  check(C.MAX_EMB === 300, 'up to 300 looks a person (Dec 22, his safety ceiling)');
  for (let k = 0; k < 11; k++) C.addEmb(p, vec(rnd(200 + k)), 8);
  check(p.emb.length === 8 && near(C.cosine(p.emb[0], base), 1, 1e-4), 'a ceiling keeps the first look');
  check(C.clear({ score: .9, w: 60, lm: [20, 30, 40, 30, 30, 40, 22, 50, 38, 50] }) && !C.clear({ score: .9, w: 60, lm: [20, 30, 40, 30, 39, 40, 22, 50, 38, 50] }) && !C.clear({ score: .9, w: 30, lm: [20, 30, 40, 30, 30, 40, 22, 50, 38, 50] }), 'clear: frontal + big enough');
}
// ---- 5. facts: deduped (Arabic spelling too), ≤ 40 (oldest dropped), forget by words
{
  let n = [];
  n = C.addFact(n, 'بيحب الكشري').notes; n = C.addFact(n, 'بيحب  الكُشري').notes;
  check(n.length === 1, 'the same fact once: ' + JSON.stringify(n));
  n = C.addFact(n, 'بيحب الكشري من أبو طارق').notes;
  check(n.length === 1 && /أبو طارق/.test(n[0]), 'a fuller wording replaces it');
  for (let i = 0; i < 45; i++) n = C.addFact(n, 'حاجة رقم ' + i).notes;
  check(n.length === 40 && n[39] === 'حاجة رقم 44' && !n.includes('حاجة رقم 0'), 'at most 40, the oldest dropped');
  n = C.addFact(n, 'عنده ماتش كورة يوم الخميس').notes;
  const f = C.forgetFact(n, 'ماتش الكورة يوم الخميس');
  check(f.removed === 1 && !f.notes.some((x) => /ماتش/.test(x)), 'forget in other words');
  check(C.forgetFact(n, 'حاجة مش موجودة خالص').removed === 0, 'forget: nothing when nothing matches');
  check(['غير', 'مين', 'لأ', 'حد تاني', 'أنا', ' ', '', 'ده'].every((n) => !C.realName(n)) && ['كريم', 'هنا', 'ملك', 'أم كريم', 'عمو سيد', 'نور', 'لي لي', 'Sara'].every((n) => C.realName(n)), 'everyday words are nobody\'s name (Dec 23: «غير»)');
  check(C.sameName('أحمد', 'احمد') && !C.sameName('', '') && C.sameName('عبد الله', 'عبدالله') && C.sameName('فريدة', 'فريده') && C.sameName('مُنى', 'منى') && !C.sameName('منى', 'مني محمد'), 'names: Arabic spellings, spaces (as his phone picker)');
}

// ---- 5b. build 22: the owner's looks (faces.js in a sandbox): a new enrollment ADDS looks (it wiped them), up to 24, the
//      least used / oldest go first; named twice running needs ≥ .40 and he's learned only at ≥ .45 (22.1);
//      never looser, owner only; the NAS backup carries ≤ 12 looks a person and no use counts
{
  const vm = require('vm');
  const puts = [];
  const nop = () => {};
  const FaceStub = new Proxy({ dozing: false, sleeping: false }, { get: (t, k) => (k in t ? t[k] : nop) });
  const sb = {
    console, Math, JSON, Date, Promise, Array, Object, String, Number, Set, Map, Error, isFinite, URL,
    location: { search: '?nofaces', href: 'https://farida.app/index.html?nofaces' },
    localStorage: { _: {}, getItem(k) { return this._[k] == null ? null : this._[k]; }, setItem(k, v) { this._[k] = String(v); }, removeItem(k) { delete this._[k]; } },
    document: { createElement: () => ({ getContext: () => ({}) }), getElementById: () => null, head: { appendChild: nop }, hidden: false },
    setTimeout: () => 0, clearTimeout: nop, setInterval: () => 0, clearInterval: nop,
    crypto: { randomUUID: () => 'p-' + Math.random().toString(36).slice(2) },
    indexedDB: { open() { throw new Error('no idb in node'); } },
    fetch: (url, o) => { if (o && o.method === 'PUT') { puts.push(JSON.parse(o.body)); return Promise.resolve({ ok: true, status: 200 }); } return Promise.resolve({ ok: false, status: 404 }); },
    Face: FaceStub,
  };
  sb.window = sb; sb.self = sb; sb.globalThis = sb;
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(A, 'faces-core.js'), 'utf8'), sb);
  vm.runInContext(fs.readFileSync(path.join(A, 'faces.js'), 'utf8'), sb);
  const F = sb.Faces, S = F.S;
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - .5; };
  const randU = () => C.unit(Array.from({ length: 128 }, rnd));
  /** a unit vector at cosine c from u (and about orthogonal to everything else) */
  const at = (u, c) => { const w = randU(), d = C.cosine(w, u); const o = C.unit(w.map((x, i) => x - d * u[i])); return C.unit(u.map((x, i) => c * x + Math.sqrt(1 - c * c) * o[i])); };
  const box = (emb) => [{ x: 100, y: 80, w: 120, h: 120, score: .95, clear: true, emb: emb }];
  const owner = (embs) => ({ id: 'own-1', name: 'X', role: 'owner', emb: embs.map((e) => C.round4(e)), seen_at: 1, met_at: 1, notes: [] });
  let T = 1e12;
  const reset = (people) => { S.people = people; S.tracks = []; S.learnAt = {}; S.enroll = null; T += 10 * 60000; };
  const look = (emb) => { T += 300; F.process(box(emb), T); };

  // a. enrollment appends: 12 home looks kept, today's added
  const home = Array.from({ length: 12 }, randU), o = owner(home);
  reset([o]);
  S.enroll = { at: 1, until: 0 };
  const today = [randU(), randU(), randU(), randU()];
  T += 300; F.process(box(today[0]), T);
  for (let i = 1; i < 4; i++) { T += 1000; F.process(box(today[i]), T); }
  const ow = S.people.find((p) => p.role === 'owner');
  check(S.enroll === null && ow.emb.length === 16, 'enroll appends: ' + ow.emb.length + ' looks, enroll ' + JSON.stringify(S.enroll));
  check(home.every((h) => ow.emb.some((e) => C.cosine(e, h) > .999)), 'enroll keeps his 12 home looks');
  check(today.slice(1).every((h) => ow.emb.some((e) => C.cosine(e, h) > .999)), 'enroll adds today\'s looks');
  check(S.people.filter((p) => p.role === 'owner').length === 1, 'one owner');

  // b. the cap: 24; the least used / oldest go, never his first look nor the new ones
  const many = Array.from({ length: 300 }, randU), o2 = owner(many);
  o2.use = many.map((e, i) => (i === 5 || i === 9 ? 0 : 10));
  reset([o2]);
  S.enroll = { at: 1, until: 0 };
  const fresh = [randU(), randU(), randU(), randU()];
  T += 300; F.process(box(fresh[0]), T);
  for (let i = 1; i < 4; i++) { T += 1000; F.process(box(fresh[i]), T); }
  const o2b = S.people.find((p) => p.role === 'owner');
  check(o2b.emb.length === 300, 'owner capped at 300 (Dec 22, was 24): ' + o2b.emb.length);
  check(C.cosine(o2b.emb[0], many[0]) > .999, 'his first look stays');
  check(!o2b.emb.some((e) => C.cosine(e, many[5]) > .999) && !o2b.emb.some((e) => C.cosine(e, many[9]) > .999), 'the least used went first');
  check(fresh.slice(1).every((h) => o2b.emb.some((e) => C.cosine(e, h) > .999)), 'the new looks stay');
  check(o2b.use.length === o2b.emb.length, 'use counts stay side by side');

  // c. learning: twice running ≥ .363 then ≥ .40 = learned; single .43 = not; twice .38/.39 = not; guests never below .5
  const learnCase = (role, first, second) => {
    const u = randU(), p = owner([u]); p.role = role; if (role !== 'owner') delete p.use;
    reset([p]);
    look(at(u, first)); look(at(u, second));
    return p.emb.length - 1;
  };
  // build 22.1: a stranger near the line was learned into the owner: twice running learns only at ≥ .45 too
  check(learnCase('owner', .38, .41) === 0, 'owner: twice (.38 then .41): not learned (22.1)');
  check(learnCase('owner', .41, .44) === 0, 'owner: twice at .41 / .44: not learned (22.1)');
  check(learnCase('owner', .38, .46) === 1, 'owner: twice then .46: learned');
  check(learnCase('owner', .38, .39) === 0, 'owner: twice but .39: not learned');
  check(learnCase('owner', .30, .43) === 0, 'owner: once at .43 (named, < .45): not learned');
  check(learnCase('owner', .30, .46) === 1, 'owner: once at .46: learned');
  check(learnCase('guest', .38, .41) === 0 && learnCase('guest', .38, .48) === 1 && learnCase('guest', .38, .43) === 0, 'guest with few looks: .48 learned, .41 / .43 not (24.8: ≥ .44 below 8 looks)');
  check(learnCase('guest', .38, .52) === 1, 'guest: .52 learned');

  // d. naming itself is unchanged: once at .40 isn't named (< .42), twice ≥ .363 is
  {
    const u = randU(), p = owner([u]); reset([p]);
    look(at(u, .40));
    check(!S.tracks[0].pid, 'once at .40: not named');
    look(at(u, .37));
    check(!S.tracks[0].pid, 'twice but .37 < .40: not named (22.1, a stranger near the line)');
    look(at(u, .405));
    check(S.tracks[0].pid === p.id, 'twice ≥ .40: named');
  }

  // page 53 (Dec 31: 126 of 276 passes ended without one clear look): a small face gets its name too, and nothing else comes of it
  {
    const u = randU(), v = randU(), him = owner([u]), kid = { id: 'k-1', name: 'Y', role: 'family', emb: [C.round4(v)], seen_at: 1, met_at: 1, notes: [] };
    const small = (emb) => { T += 600; F.process([{ x: 100, y: 80, w: 30, h: 34, score: .78, clear: false, emb }], T); return S.tracks[0]; };
    const fresh = () => { reset([him, kid]); S.ownerSeenAt = 0; S.scores.length = 0; };
    fresh(); let t = small(at(v, .62)); check(t.pid === 'k-1' && t.greeted === true, 'page 53: a small face that is surely one of ours: named at its first look, and the hello goes its way: ' + t.pid + ' ' + t.greeted);
    check(kid.emb.length === 1 && t.embs.length === 0 && !S.scores.length, 'page 53: nothing is learned from a small look');
    fresh(); t = small(at(v, .45)); check(!t.pid, 'page 53: once at .45: no name (a near face would have one)'); t = small(at(v, .44)); check(t.pid === 'k-1', 'page 53: the same one twice at .42 or more: named');
    fresh(); small(at(v, .45)); t = small(at(u, .45)); check(!t.pid, 'page 53: two looks at two people: no name');
    fresh(); for (let i = 0; i < 12; i++) t = small(randU()); check(!t.pid && !t.unknownN && !t.farN && !t.policed && !t.shot && t.embs.length === 0 && S.people.length === 2, 'page 53: somebody far off she doesn\'t know: no question, no picture, nobody kept');
    fresh(); t = small(at(u, .7)); check(t.pid === 'own-1' && !S.ownerSeenAt && !t.everOwner && t.sc === 0 && t.cmpAt === undefined && t.cmpM === undefined, 'page 53: his own small face: a name, and no proof of him (the cameras\' key, the voices, the games wait for a clear look)');
    T += 600; F.process([{ x: 100, y: 80, w: 60, h: 64, score: .95, clear: true, emb: at(u, .7) }], T); t = S.tracks[0]; check(t.pid === 'own-1' && t.sc > .6 && t.cmpAt && S.ownerSeenAt === T, 'page 53: he comes nearer: the clear look proves it, as before');
    fresh(); small(at(v, .62)); for (let i = 0; i < 3; i++) { T += 600; F.process([{ x: 100, y: 80, w: 60, h: 64, score: .95, clear: true, emb: randU() }], T); } check(!S.tracks[0].pid, 'page 53: a clear look that says otherwise takes the name away');
  }

  // e. the NAS backup: ≤ 24 looks a person (Dec 22, was 12), no use counts
  {
    const looks = Array.from({ length: 24 }, randU), p = owner(looks);
    p.use = looks.map((e, i) => (i >= 12 ? 50 + i : i));
    F.ready.then(() => { reset([p]); S.dirty = true; return F.push(); }).then(() => {   // after her store load (it sets the list)
      const sent = puts[puts.length - 1] || [], so = sent.find((x) => x.role === 'owner');
      check(so && so.emb.length === 24 && !('use' in so), 'backup: owner: all his 24 looks (Dec 22, was 12), no use: ' + (so && so.emb.length));
      check(so && looks.every((h) => so.emb.some((e) => C.cosine(e, h) > .999)), 'backup: every look of his (their pictures show on his phone)');
      check(sent.every((x) => x.emb.length <= 24), 'backup: nobody over 24');
      // Dec 22 («اكتر صوره واخده match … تبقي هيا صوره بروفايل»): their most used looks, the most first, for the phone's icon
      const g = { id: 'g1', name: 'x', role: 'guest', emb: [randU(), randU(), randU()], use: [1, 5, 0], notes: [] }, gc = F.nasCopy(g);
      check(JSON.stringify(gc.bk) === JSON.stringify([C.lookKey(g.emb[1]), C.lookKey(g.emb[0])]) && !('use' in gc), 'backup: bk = the most used looks first: ' + JSON.stringify(gc.bk));
    }).catch((e) => check(false, 'backup: ' + e));
  }
}
// ---- 6. the real models (vendored), on synthetic pictures; the time of one check
(async () => {
  { // build 127 (Dec 26 «مش بتعمل بروفايل للناس الجديده»): a house of many looks, made up like his own is (faces are a little alike, each look differs): a guest is far from everybody
    //  though one look of hundreds is like theirs; the people of the house, from an angle never kept, are near
    let sd = 5; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, ga = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.283185 * rnd()), v = () => C.unit(Array.from({ length: 128 }, ga));
    const mix = (a, b, k) => C.unit(a.map((x, i) => k * x + Math.sqrt(1 - k * k) * b[i])), all = v(), face = () => mix(all, v(), .5), look = (c) => mix(c, v(), .74);
    const mk = (id, n, x) => { const c = face(); return Object.assign({ id, name: id, c, emb: Array.from({ length: n }, () => look(c)) }, x); }, P = [mk('him', 300, { role: 'owner' }), mk('a', 160), mk('b', 75), mk('d', 56), mk('e', 8), mk('f', 4)];
    let old = 0, far = 0, own = 0, named = 0; for (let i = 0; i < 300; i++) { const m = C.match(look(face()), P); old += m.score < .3; far += !m.close; const w = P[i % 5], k = C.match(look(w.c), P); own += k.close; named += k.person === w && k.score >= .42 && k.mid >= C.SURE_MID; }
    check(old < 60 && far > 270 && own > 290 && named > 285, 'a new face among many looks: under .30 ' + old + ', far ' + far + '; the house near ' + own + ', named ' + named + ' of 300');
    check(C.due([{ pid: 'a', embAt: 1000, offN: 1 }], 1500, 5000) && !C.due([{ pid: 'a', embAt: 1000, offN: 0 }], 1500, 5000), 'one look far from the name it bears: looked at again at once');
    { let wrong = 0, right = 0; const sure = (m) => !!m.person && m.mine && m.mid >= C.TWICE_MID && m.score >= .5, blur = (c) => mix(c, v(), .66);   // page 53: a small look is a poorer one
      for (let i = 0; i < 2000; i++) wrong += sure(C.match(blur(face()), P)); for (let i = 0; i < 500; i++) { const w = P[i % 5], m = C.match(blur(w.c), P); right += sure(m) && m.person === w; }
      check(wrong <= 4 && right > 250, 'page 53: the line for a small face: ' + wrong + ' of 2000 strangers get a name of ours at one look, ' + right + ' of 500 looks at ours do'); }
    const g = mk('g', 4, { unk: 1 }), h = { id: 'h', unk: 1, emb: Array.from({ length: 6 }, () => look(P[0].c)) }; check(!P.some((p) => C.onePerson(g, p)), 'a guest just kept is joined to nobody'); check(C.onePerson(h, P[0]) && !P.slice(1).some((p) => C.onePerson(h, p)), 'his own face kept without a name is joined to him alone');
    check(C.match(look(g.c), P.concat(g)).person === g, 'and is known the next time'); const p = P[4], m0 = C.middle(p); p.emb.push(look(p.c)); check(C.middle(p) !== m0 && C.middle(p) === C.middle(p), 'the middle follows their looks'); }
  { // page 53: which faces her worker compares: the clear ones first; a small one only when the page asks (`far`)
    const vm = require('vm'), lm = (x, w) => [x + w * .3, 30, x + w * .7, 30, x + w * .5, 40, x + w * .35, 50, x + w * .65, 50], up = (f) => ({ x: f.x / 2, y: f.y / 2, w: f.w / 2, h: f.h / 2, score: f.score, lm: f.lm.map((q) => q / 2) });
    const F3 = [{ x: 0, y: 0, w: 90, h: 90, score: .77, lm: lm(0, 90) }, { x: 200, y: 0, w: 50, h: 50, score: .9, lm: lm(200, 50) }, { x: 300, y: 0, w: 30, h: 30, score: .78, lm: lm(300, 30) }, { x: 400, y: 0, w: 24, h: 24, score: .9, lm: lm(400, 24) }];
    const core = Object.assign({}, C, { detectInput: () => ({ data: 0, ph: 1, pw: 1 }), decode: () => F3.map(up), align: () => 0, embedInput: () => 0, unit: () => [1] });
    const sb = { FacesCore: core, performance, console, setTimeout, clearTimeout, Uint8ClampedArray, ort: { Tensor: function () {} } }; sb.self = sb; vm.createContext(sb);
    vm.runInContext(fs.readFileSync(path.join(A, 'faces-worker.js'), 'utf8').replace(/\}\)\(\);\s*$/, ';det = { run: async () => ({}) }; rec = { run: async () => ({ fc1: { data: 0 } }) }; self.__check = check; })();'), sb);
    const go = async (m) => (await sb.__check(Object.assign({ small: new ArrayBuffer(4), full: new ArrayBuffer(4), fw: 640, fh: 480, sw: 320, sh: 240 }, m))).faces.map((f) => (f.emb ? 1 : 0)).join('');
    check(await go({ embed: 4 }) === '0100', 'the worker: only the clear face: ' + await go({ embed: 4 }));
    check(await go({ embed: 4, far: true }) === '1110' && await go({ embed: 1, far: true }) === '0100' && await go({ embed: 0, far: true }) === '0000', 'page 53: asked for small ones too: from 28 dots up, the clear one first: ' + await go({ embed: 4, far: true })); }
  const ort = require(path.join(A, 'vendor', 'ort.wasm.min.js'));
  ort.env.wasm.numThreads = 1; ort.env.logLevel = 'error'; ort.env.wasm.wasmPaths = path.join(A, 'vendor') + path.sep;
  const det = await ort.InferenceSession.create(fs.readFileSync(path.join(A, 'vendor', 'yunet.onnx')));
  const rec = await ort.InferenceSession.create(fs.readFileSync(path.join(A, 'vendor', 'sface.onnx')));
  // an empty grey room: no face
  const w = 320, h = 240, grey = new Uint8ClampedArray(w * h * 4).fill(120);
  const inp = C.detectInput(grey, w, h);
  check(inp.pw === 320 && inp.ph === 256, 'padded to 32: ' + inp.pw + 'x' + inp.ph);
  const tDet = [], tEmb = [];
  let faces = null, e1 = null, e2 = null;
  for (let k = 0; k < 6; k++) {
    let t = performance.now();
    const o = await det.run({ input: new ort.Tensor('float32', C.detectInput(grey, w, h).data, [1, 3, inp.ph, inp.pw]) });
    const out = {}; for (const n in o) out[n] = o[n].data;
    faces = C.decode(out, inp.pw, inp.ph, .75); tDet.push(performance.now() - t);
    const full = new Uint8ClampedArray(640 * 480 * 4);
    for (let i = 0; i < full.length; i++) full[i] = (i * 31 + (i >> 9)) % 255;
    t = performance.now();
    const al = C.align(full, 640, 480, C.TEMPLATE.flat().map((v) => v * 1.5 + 200));
    const r = await rec.run({ data: new ort.Tensor('float32', C.embedInput(al), [1, 3, 112, 112]) });
    const e = C.unit(r.fc1.data); tEmb.push(performance.now() - t);
    if (!e1) e1 = e; else e2 = e;
  }
  check(faces.length === 0, 'no face in an empty room: ' + faces.length);
  check(e1.length === 128 && near(Math.hypot(...e1), 1, 1e-5) && C.cosine(e1, e2) > .9999, 'SFace: 128 numbers, the same picture the same numbers');
  const med = (a) => a.slice(1).sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
  console.log(`timing (node, 1 wasm thread): detect 320x240 ${med(tDet).toFixed(1)} ms, align+embed ${med(tEmb).toFixed(1)} ms`);
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors');
})().catch((e) => { console.log('FAIL\n- ' + (e.stack || e)); process.exit(1); });
