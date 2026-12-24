// Her photo album by voice (album.js, build 86): which words ask for it, and which must not. Dec 23, 22:22, in a real talk: «وريني الصور», «هاتي الصور وانا امسحها», «امسحي
// صورتك دي»; she said «وريتك الصور أهي» with nothing on her screen. A photo goes only after a question and its «أيوه», never all of them at once.
// Run: node farida/tests/album_test.js (prints «no errors»)
const fs = require('fs'), path = require('path'), vm = require('vm');
const A = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), bad = []; let n = 0;
let now = Date.UTC(2026, 11, 24, 9, 0, 0);
function world(o) {
  o = o || {}; const calls = [], el = () => new Proxy(function () {}, { get: (t, k) => (k === 'classList' ? { add() {}, remove() {}, toggle() {}, contains: () => false } : k === 'children' ? [] : k === 'style' ? {} : k === Symbol.toPrimitive ? () => '' : k === 'getBoundingClientRect' ? () => ({ left: 0, top: 0, width: 0, height: 0 }) : k in t ? t[k] : el()), set: () => true, apply: () => el() });
  const D = { createElement: () => el(), head: el(), documentElement: el(), body: el() };
  class FD extends Date { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } }
  const W = { PH: {}, innerWidth: 1280, FaridaUI: { mode: o.mode || 'face', show: (m) => { calls.push('show ' + m); } }, Photo: { last: o.took ? { at: now - 60000, saved: 'ok' } : null }, FaridaPlug: { screen: () => true, err: (e, w) => calls.push('err ' + w + ' ' + e.message) },
    FaridaNative: { photosList: () => JSON.stringify(o.l || [{ id: '3', t: now }, { id: '2', t: now }, { id: '1', t: now }]), photoTrash: (id) => { calls.push('trash ' + id); return 'ok Farida_20261224_110000.jpg'; }, photoBack: (x) => { calls.push('back' + (x ? ' ' + x : '')); return 'ok'; }, photosGone: () => JSON.stringify(o.gone || []) } };
  if (o.work) W.Office = { houseOk: () => false }; if (o.win) Object.assign(W, o.win);
  W.window = W; W.document = D; const c = vm.createContext({ window: W, document: D, Date: FD, Intl, setTimeout: () => 0, clearTimeout: () => 0, console, FaridaUI: W.FaridaUI, Photo: W.Photo, Office: W.Office, JSON, Math });
  for (const f of ['looks.js', 'album.js']) { try { vm.runInContext(fs.readFileSync(path.join(A, f), 'utf8'), c); } catch (e) { if (f === 'album.js') throw e; } } c.FaridaLooks = W.FaridaLooks;
  return { A: W.FaridaAlbum, W, calls };
}
const is = (W, t, want) => { n++; const g = W.A.asked(t), s = g ? Object.keys(g)[0] : ''; if (s !== want) bad.push(`«${t}»: ${s || 'nothing'} instead of ${want || 'nothing'}`); };
const face = world(), took = world({ took: true }), front = world({ mode: 'album' }), big = world({ mode: 'album' }); big.A.read(); big.A.S.at = 1;

for (const t of ['وريني الصور', 'وريني الصور يا فريدة', 'فريدة وريني الصور', 'ممكن توريني الصور', 'عايزة أشوف الصور', 'عايز أشوف صورنا', 'هاتي الصور وانا امسحها', 'فين الصور اللي خدتيها', 'فين الصور', 'افتحي ألبوم الصور', 'افتحي الألبوم', 'طلعي الصور اللي صورتيها',
  'ورينا الصور اللي اتصورناها امبارح', 'نفسي أشوف الصور', 'وريني كل الصور', 'وريني صوري', 'ألبوم الصور', 'وريني الصور اللي عندك', 'عايزين نتفرج على الصور', 'هاتيلي الصور', 'اعرضي الصور', 'وريني الصور اللي ماما صورتها']) is(face, t, 'show');
for (const t of ['وريني آخر صورة', 'وريني الصورة اللي خدتيها', 'فين الصورة اللي صورتيها', 'عايز أشوف الصورة اللي خدتيها دلوقتي', 'هاتي آخر صورة']) is(face, t, 'last');
for (const t of ['وريني الصورة', 'فين الصورة', 'عايزة أشوف الصورة', 'وريني صورتي', 'هاتي الصورة كده']) { is(took, t, 'last'); is(face, t, ''); }   // (just taken: this one; else «الصورة» is anything)
for (const t of ['امسحي الصورة دي', 'امسحي صورتك دي', 'امسحي الصورة', 'امسحي آخر صورة', 'ممكن تمسحي الصورة اللي خدتيها', 'فريدة امسحي صورتي', 'احذفي الصورة دي', 'امسحيلي الصورة دي لو سمحتي', 'أنا عايز أمسح الصورة دي']) is(face, t, 'del');
for (const t of ['امسحي كل الصور', 'امسحي الصور كلها', 'امسحي الصور', 'احذفي كل الصور']) is(face, t, 'all');
for (const t of ['وريهالي', 'وريهالي يا فريدة', 'عايز أشوفها', 'عايزة أشوفها تاني', 'وريني طلعت ازاي', 'ورينا اتصورنا ازاي', 'طب وريني شكلي ازاي']) { is(took, t, 'last'); is(face, t, ''); }
for (const t of ['امسحيها', 'وحشة امسحيها', 'لا دي وحشة امسحيها وصوريني تاني', 'امسحيها يا فريدة']) { is(took, t, 'del'); is(big, t, 'del'); is(face, t, ''); }
for (const t of ['وريني صور العيال', 'هاتي صور البنات', 'عايز أشوف صور العيلة', 'فين صوري', 'فريدة هاتي الصور كده', 'فريدة ممكن نتفرج على صورنا']) is(face, t, 'show');
for (const t of ['صور العيال على التلفزيون', 'هاتي صور العيال على الشاشة الكبيرة', 'وريني انت بتعملي ازاي', 'أشوفها بكرة', 'هنشوفها بعدين', 'بابا عايز يشوفها', 'امسحيها من الموبايل', 'وريني عينيكي ازاي']) { is(face, t, ''); is(took, t, ''); }
// not hers: the cameras', the phone's, a drawing, a talk about photos, a photo to take, a word to somebody else
for (const t of ['وريني صور الكاميرات', 'وريني صورة الباب', 'هاتي الصور على التلفزيون', 'وريني الصور على الشاشة الكبيرة', 'امسحي الصور من الموبايل', 'امسحي الرسمة', 'امسحي', 'امسحي اللي رسمته', 'صوريني', 'خدي صورة', 'صوريني صورة حلوة', 'خدي لنا صورة', 'عايز صورة',
  'إنتي بتاخدي صور ليه', 'ليه مسحتي الصور', 'ماما قالت امسحي الصور', 'لو مسحتي الصورة هزعل', 'متمسحيش الصور', 'ماتمسحيش الصورة دي', 'بلاش تمسحي الصور', 'الصور حلوة أوي', 'عندي صورة أسد في الكتاب', 'وريني الكتاب', 'وريني الساعة', 'وريني الكاميرات', 'وريني نفسك', 'هاتي بوسة',
  'فين ماما', 'شوفي الصور دي على النت', 'اللي بعدها', 'أيوه', 'لا', 'رجعيها', 'إزيك يا فريدة', '', 'صورة صورة صورة', 'اقفلي الصور', 'عايز صور قطط', 'وريني صورة قطة', 'وريني صورة أسد']) is(face, t, '');
// on her album: the next, the one before, close
for (const t of ['اللي بعدها', 'هاتي اللي بعدها يا فريدة', 'واحدة تانية', 'غيرها', 'اللي بعد كده', 'اللي قبلها', 'ارجعي اللي قبلها']) is(big, t, 'step');
for (const t of ['اقفلي الصور', 'خلاص اقفلي الألبوم', 'سيبي الصور', 'كفاية صور']) { is(big, t, 'shut'); is(front, t, 'shut'); } is(big, 'امسحي دي', 'del'); is(front, 'امسحي دي', ''); is(front, 'اللي بعدها', '');
if (big.A.asked('اللي بعدها').step !== 1 || big.A.asked('اللي قبلها').step !== -1) bad.push('next / before the wrong way round'); n++;
// the question: only while it is there
const q = world({ mode: 'album' }), asks = (by, ms) => { q.A.ask(true, by); now += ms == null ? 1500 : ms; }; q.A.read(); q.A.S.at = 0;
for (const t of ['أيوه', 'آه', 'أيوه يا فريدة', 'اه اه', 'أكيد طبعا', 'يلا أيوه']) { asks('voice'); is(q, t, 'yes'); asks('tap'); is(q, t, 'more'); asks('voice', 300); is(q, t, ''); }   // (she asked aloud: a bare yes will do. The bin's question came up under a finger: a finger, or the word itself. And a yes that came with the question was for somebody else)
for (const t of ['امسحيها', 'أيوه امسحيها', 'اه خلاص امسحيها', 'خلاص امسحيها', 'تمام امسحيها', 'طب امسحيها يا فريدة', 'امسحي الصورة']) for (const by of ['voice', 'tap']) { asks(by); is(q, t, 'yes'); }
for (const t of ['ماشي', 'تمام', 'أوكي', 'طيب', 'أيوه يا ماما جاية']) for (const by of ['voice', 'tap']) { asks(by); is(q, t, ''); }   // (said all day long, to others)
for (const t of ['لا امسحيها', 'لأ امسحيها يا فريدة']) { asks('voice'); is(q, t, 'del'); }   // (no and yes in one: she asks once more)
for (const t of ['لا', 'لأ', 'لا خليها', 'بلاش', 'سيبيها', 'لا متمسحيهاش', 'خلاص', 'خلاص سيبيها', 'لا يا فريدة مش عايز']) { asks('tap', 100); is(q, t, 'no'); }
for (const t of ['وريني الساعة', 'مين اللي في الصورة', 'استني', 'أيوه بابا جاي أهو']) { asks('voice'); is(q, t, ''); } asks('voice', 26000); is(q, 'أيوه', '');
// what she does: nothing goes before its yes; one at a time; back again
{ const w = world(), d = w.A.asked('امسحي الصورة دي'), l = w.A.line(d); n += 4; if (!/بجد؟$/.test(l) || /أيوه/.test(l)) bad.push('no question (or one with its own yes in it): ' + l); if (w.A.go(d, 'voice') || w.calls.some((x) => /trash/.test(x)) || !w.calls.includes('show album')) bad.push('delete without a yes: ' + w.calls);
  if (!(w.A.S.want && w.A.S.want.ask && w.A.S.want.at === 0)) bad.push('the album doesn’t open at it with the question'); const a = w.A.asked('امسحي كل الصور'); w.A.go(a, 'voice'); if (w.calls.some((x) => /trash/.test(x)) || !/مش بمسحهم كلهم/.test(w.A.line(a))) bad.push('all of them at once'); }
{ const w = world({ mode: 'album' }); w.A.read(); w.A.S.at = 1; n += 3; const y = { yes: true }; if (!w.A.go(y, 'voice') || w.calls.some((x) => /trash/.test(x))) bad.push('a yes with no question took one away'); w.A.ask(true, 'voice'); w.A.line(y); if (w.A.go(y, 'voice') || w.calls.filter((x) => /trash/.test(x)).join() !== 'trash 2') bad.push('the yes took: ' + w.calls); is(w, 'رجعيها', 'back'); is(w, 'لا رجعي الصورة', 'back');
  for (const t of ['رجعي القناة', 'رجعي الصوت', 'رجعي التلفزيون زي ما كان', 'رجعي الكرتون', 'رجعيها على قناة سي بي سي', 'رجعي اللعبة', 'هاتيها هنا']) is(w, t, ''); if (w.A.go({ back: true }, 'voice') || !w.calls.some((x) => /^back Farida_/.test(x))) bad.push('not back: ' + w.calls); is(w, 'رجعيها', ''); }
// the yes is kept for that photo a few seconds (her «حاضر» goes first), not for the next one
{ const w = world({ mode: 'album' }), y = { yes: true, bare: true }; w.A.read(); w.A.S.at = 1; n += 3; w.A.ask(true, 'voice'); now += 24500; w.A.line(y); now += 3000; if (w.A.go(y, 'voice') || w.calls.filter((x) => /trash/.test(x)).join() !== 'trash 2') bad.push('said in time, done a moment later: ' + w.calls); if (!w.A.go(y, 'voice') || w.calls.filter((x) => /trash/.test(x)).length !== 1) bad.push('one yes took two: ' + w.calls);
  w.A.S.at = 0; w.A.ask(true, 'voice'); now += 1500; w.A.line(y); w.A.S.at = 1; if (!w.A.go(y, 'voice') || w.calls.filter((x) => /trash/.test(x)).length !== 1) bad.push('a yes to one took another: ' + w.calls); }
// a child emptied it with a finger: each comes back, the last one first; all of a day by voice
{ const gone = [{ n: 'Farida_3.jpg', t: now - 60000 }, { n: 'Farida_2.jpg', t: now - 3600000 }, { n: 'Farida_1.jpg', t: now - 5 * 86400000 }], w = world({ mode: 'album', gone }), q2 = w.A.asked('رجعي الصور اللي اتمسحت'); n += 4; if (!q2 || !q2.back || !q2.all) bad.push('all of them back: ' + JSON.stringify(q2)); if (!/كلهم/.test(w.A.line(q2))) bad.push('her line: ' + w.A.line(q2)); const s = w.A.asked('رجعي الصورة اللي اتمسحت'); if (!s.back || s.all) bad.push('one of them back: ' + JSON.stringify(s)); if (w.A.go(q2, 'voice') || w.calls.filter((x) => /^back/.test(x)).join() !== 'back Farida_3.jpg') bad.push('all of a day, one by one: ' + w.calls); }
// «امسحيها» means a photo only with a photo there: a drawing, a reminder, a game, another screen, two minutes later: not hers
for (const win of [{ Ink: { busy: () => true } }, { Draw: { busy: true } }, { FaridaGames: { busy: true } }]) is(world({ took: true, win }), 'امسحيها', ''); is(world({ took: true, mode: 'clock' }), 'امسحيها', ''); { const w = world({ took: true }); w.W.Photo.last.at = now - 120000; is(w, 'امسحيها', ''); is(w, 'امسحي الصورة', 'del'); }
is(face, 'رجعي الصورة اللي اتمسحت', 'back'); is(face, 'رجعي الصور اللي مسحتيها', 'back');
// none yet; at work with nobody she knows in front of her
{ const w = world({ l: [] }); n++; if (!/صوريني/.test(w.A.line({ show: true })) || !/صوريني/.test(w.A.line({ del: true }))) bad.push('none yet: ' + w.A.line({ show: true })); }
{ const w = world({ work: true }); n += 2; if (!/صاحبي/.test(w.A.line({ show: true })) || w.A.go({ show: true }, 'voice') !== '' || w.calls.length) bad.push('at work: opened: ' + w.calls); if (/صاحبي/.test(w.A.line({ shut: true }))) bad.push('at work: it can’t be closed'); }
// what she says is said word for word: whole sentences of more than one word (one bare word is dropped by Google), and true
for (const x of [{ show: 1 }, { last: 1 }, { del: 1 }, { all: 1 }, { yes: 1 }, { more: 1 }, { no: 1 }, { back: 1 }, { back: 1, all: 1 }, { step: 1 }, { step: -1 }]) for (let i = 0; i < 4; i++) { n++; const l = front.A.line(x); if (l.split(/\s+/).length < 2 || /[«»"]/.test(l) || /undefined|NaN/.test(l)) bad.push('a line she can’t say: ' + l); }
// the day under a photo
{ n += 5; const w = face.A.when, at = (d, h, m) => Date.UTC(2026, 11, d, h - 2, m); const got = [w(at(24, 9, 5)), w(at(23, 22, 22)), w(at(20, 0, 0)), w(at(10, 12, 0)), w(0)]; if (got.join('|') !== 'النهارده ٩:٠٥ ص|امبارح ١٠:٢٢ م|الأحد ١٢:٠٠ ص|١٠ ديسمبر|') bad.push('days: ' + got.join(' | ')); }
console.log(bad.length ? 'FAILED\n' + bad.join('\n') : `no errors (${n} checks)`); process.exit(bad.length ? 1 : 0);
