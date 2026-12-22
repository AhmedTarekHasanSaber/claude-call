// scribe.js alone: her ears at Google (his words in writing) on the made-up clock and the made-up Google of engine_fake.js, plus
// the ways her name comes out of them (talk.js). Prints «no errors» and exits 0.
const { world } = require('./engine_fake.js');
const fails = []; let n = 0, name = '';
const ok = (c, what) => { n++; if (!c) fails.push(name + ': ' + what); }, same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
const ALL = [], it = (t, f) => ALL.push([t, f]);
/** a room with nobody in front (her own engine opens nothing) and one Scribe of ours on its microphone */
async function desk(x) {
  const W = world({ face: 0 }); W.N.hear = () => ({ text: '', name: false }); W.win.Shush = { silent: true }; await W.run(4000); const E = W.Ears, log = [];
  const p = new W.win.FaridaScribe({ key: () => 'k', setup: () => ({ inputAudioTranscription: { languageCodes: ['ar-EG'] } }), frames: (a, b) => E.frames(a, b), oldest: () => E.oldest(), now: () => E.n, log: () => {},
    onHint: (j, t) => log.push('~' + t), onDone: (j, t) => log.push('=' + t), onFail: (j) => log.push('!' + j.id) });
  let want = true; const beat = () => { p.tick(want); if (p.cur) p.push(E.n); W.later(beat, 100); }; beat();
  return { W, E, p, log, want: (v) => { want = v; }, ws: () => W.G.sockets.slice(-1)[0], done: () => log.filter((l) => l[0] === '=').map((l) => l.slice(1)) };
}
/** he says it, as a turn of his from its first frame to a moment after its last */
async function turn(D, text, ms, tail) { const { W, E, p } = D, s = W.say(text, ms, -30); const j = p.begin(E.n); await W.run(ms + (tail == null ? 700 : tail)); if (p.end(E.n)) D.log.push('=(none)'); return j; }

it('a turn: our marks, every frame once, the words so far while he speaks and the whole of them after', async () => {
  const D = await desk(); await D.W.run(500); ok(D.p.ready, 'ready before anybody speaks'); const j = await turn(D, 'فريدة الساعة كام دلوقتي', 1700); ok(/الساعة كام دلوقتي/.test(j.hint) && j.hintAt > D.W.now - 700, 'whole before his turn is over: ' + j.hint);
  await D.W.run(400); same(D.done(), ['فريدة الساعة كام دلوقتي'], 'his words'); const w = D.ws(); same(D.W.kindsOf(w).slice(0, 2).concat(D.W.kindsOf(w).slice(-1)), ['setup', 'start', 'end'], 'marks'); const f = w.frames; ok(f.every((x, i) => !i || x === f[i - 1] + 1), 'every frame once, in order');
  same(w.setup.realtimeInputConfig.automaticActivityDetection, { disabled: true }, 'Google decides no turn'); same(w.setup.generationConfig.responseModalities, ['TEXT'], 'it only writes');
});
it('a second turn before the first one’s words waits for them, then goes whole', async () => {
  const D = await desk(); D.W.G.penMs = 900; await D.W.run(500); await turn(D, 'اعملي شاي', 900, 300); await turn(D, 'وهاتي سكر', 900, 300); await D.W.run(2600); same(D.done(), ['اعملي شاي', 'وهاتي سكر'], 'both written, in order'); ok(!D.W.G.written.some((x) => x.lost), 'none lost at Google');
});
it('nobody spoke: over at once and left open, the next one goes on in it; a line that never wrote a word is tried anew', async () => {
  const D = await desk(); await D.W.run(500); await turn(D, 'صباح الخير', 900); await D.W.run(400); const k = D.W.G.sockets.length; await turn(D, '', 700); same(D.done(), ['صباح الخير', '(none)'], 'nothing in it: known at its end'); await D.W.run(300);
  await turn(D, 'الساعة كام', 1000); await D.W.run(500); same(D.done().slice(2), ['الساعة كام'], 'what he says next is written, its final words too'); same(D.W.G.sockets.length, k, 'the same line'); same(D.W.kindsOf(D.ws()).filter((x) => x === 'start').length, 2, 'in the turn left open');
  const L = await desk(); await L.W.run(500); await turn(L, 'صباح الخير', 900); await L.W.run(400); L.W.G.hintMs = 2200; await turn(L, 'هات الميه', 1100); same(L.done().slice(1), ['(none)'], 'a slow line: taken for a cough'); await L.W.run(2500); same(L.done().slice(2), ['هات الميه'], 'and his words after all');
  const V = await desk(); await V.W.run(500); V.ws().dead = true; await turn(V, 'الساعة كام', 1000); await V.W.run(3500); same(V.done(), ['الساعة كام'], 'the dead line: his words on a new one'); same(V.W.G.sockets.length, 2, 'one more');
});
it('the final words never come: the ones so far count', async () => {
  const D = await desk(); D.W.G.pen = () => null; await D.W.run(500); await turn(D, 'شغلي النور', 1000); await D.W.run(1200); same(D.done(), [], 'waited for'); await D.W.run(1000); same(D.done(), ['شغلي النور'], 'then taken'); ok(/^1\.0\.1\./.test(D.p.beat()), 'counted: ' + D.p.beat());
});
it('the line breaks in the middle of his words: they go again from the first one; twice = somebody else hears him', async () => {
  const D = await desk(); await D.W.run(500); D.W.later(() => D.ws().drop(1011, 'internal'), 800); await turn(D, 'الجو عامل ايه بكرة', 1600); await D.W.run(1500); same(D.done(), ['الجو عامل ايه بكرة'], 'whole'); same(D.log.filter((l) => l[0] === '!'), [], 'nobody told');
  const V = await desk(); await V.W.run(500); V.W.G.refuse = (m) => (/transcribe/.test(m) ? { code: 1011, reason: 'internal' } : null); V.ws().drop(1011, 'internal'); await V.W.run(200); await turn(V, 'الجو عامل ايه بكرة', 1600); await V.W.run(3000);
  ok(V.log.some((l) => l[0] === '!'), 'told'); ok(V.p.down, 'and it rests');
  const Q = await desk(); await Q.W.run(500); Q.ws().drop(1011, 'You exceeded your current quota'); await Q.W.run(300); const k = Q.W.G.sockets.length; await Q.W.run(3000); ok(Q.W.G.sockets.length <= k + 1, 'its free share is used: no knocking at the door');
});
it('waiting: a tiny silence each 50 s, a new line after 8 min between his turns, none when it isn’t wanted', async () => {
  const D = await desk(); await D.W.run(170000); same([D.W.G.sockets.length, D.W.kinds(D.ws()).filter((k) => k === 'audio').length], [1, 3], 'one line, a tick each 50 s (without it Google closed it after two minutes: measured)');
  await D.W.run(8 * 60000); same([D.W.G.sockets.length, D.W.G.sockets.filter((w) => w.readyState === 1).length], [2, 1], 'renewed'); D.want(false); await D.W.run(500); ok(!D.W.G.sockets.some((w) => w.readyState === 1), 'closed'); D.want(true); await D.W.run(500); await turn(D, 'مساء الخير', 900); await D.W.run(500); same(D.done(), ['مساء الخير'], 'and back');
});
it('the line was late: what he said meanwhile goes from her ring, faster than he spoke', async () => {
  const D = await desk(); D.want(false); await D.W.run(500); D.W.G.setupMs = 1500; await turn(D, 'فريدة شغليلي قرآن المغرب', 1900); await D.W.run(2600); same(D.done(), ['فريدة شغليلي قرآن المغرب'], 'whole, though it opened after him');
});
it('her name as those ears write it (her mind’s ear must know it, and never take another word for it)', async () => {
  const W = world({ face: 0 }), T = W.win.Talk || W.T, f = T.callsHer; ok(typeof f === 'function', 'talk.js gives callsHer'); if (typeof f !== 'function') return;
  const yes = ['يا فريدة', 'يا فايدة صوّريني.', 'يا فاريتا قولي لي مكتة.', 'يا فريتا، قولي لي نكتة', 'يا فاريدا ارسمي لي قطة', 'فريده الساعة كام', 'Erida, what time is it', 'يا فريدا؟'];
  const no = ['مفيش فايدة', 'الجو حلو النهارده', 'نشرة الأخبار من القاهرة', 'خلاص كفاية كده', 'الفرقة دي جامدة', 'يا فاطمة تعالي', 'فردة الجزمة فين', 'والله العظيم'];
  for (const t of yes) ok(f(t), 'hers: ' + t); for (const t of no) ok(!f(t), 'not hers: ' + t);
  same(T.nameRight('يا فاريتا، قولي نكتة'), 'يا فريدة، قولي نكتة', 'written right'); same(T.nameRight('يا فايدة صوّريني'), 'يا فريدة صوّريني', 'written right'); same(T.nameRight('مفيش فايدة'), 'مفيش فايدة', 'left as it is');
});

(async () => {
  for (const [t, f] of ALL) { name = t.split(':')[0]; try { await f(); } catch (e) { fails.push(name + ': ' + (e && e.stack || e)); } }
  if (fails.length) { console.log(fails.length + ' of ' + n + ' failed:\n' + fails.map((x) => ' - ' + x).join('\n')); process.exit(1); }
  console.log('no errors (' + n + ' checks)');
})();
