// scribe.js alone: her ears at Google (his words in writing) on the made-up clock and the made-up Google of engine_fake.js, plus
// the ways her name comes out of them (talk.js). Prints «no errors» and exits 0.
const { world } = require('./engine_fake.js');
const fails = []; let n = 0, name = '';
const ok = (c, what) => { n++; if (!c) fails.push(name + ': ' + what); }, same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ': ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b));
const ALL = [], it = (t, f) => ALL.push([t, f]);
/** a room with nobody in front (her own engine opens nothing) and one Scribe of ours on its microphone */
async function desk(x) {
  const W = world({ face: 0 }); W.N.hear = () => ({ text: '', name: false }); W.win.Shush = { silent: true }; W.win.FaridaAsleep = true; await W.run(4000); const E = W.Ears, log = [];
  const p = new W.win.FaridaScribe({ key: () => 'k', setup: () => ({ inputAudioTranscription: { languageCodes: ['ar-EG'] } }), frames: (a, b) => E.frames(a, b), oldest: () => E.oldest(), now: () => E.n, log: () => {},
    word: () => Int16Array.from({ length: 1600 }, () => 32100), onHint: (j, t) => log.push('~' + t), onDone: (j, t) => log.push('=' + t), onFail: (j) => log.push('!' + j.id) });
  let want = true; const beat = () => { p.tick(want); if (p.cur) p.push(E.n); W.later(beat, 100); }; beat();
  return { W, E, p, log, want: (v) => { want = v; }, ws: () => W.G.sockets.slice(-1)[0], done: () => log.filter((l) => l[0] === '=').map((l) => l.slice(1)) };
}
/** he says it, as a turn of his from its first frame to a moment after its last */
async function turn(D, text, ms, tail) { const { W, E, p } = D, s = W.say(text, ms, -30); const j = p.begin(E.n); await W.run(ms + (tail == null ? 700 : tail)); if (p.end(E.n)) D.log.push('=(none)'); return j; }

it('a turn: our marks, every frame once, the words so far while he speaks and the whole of them after', async () => {
  const D = await desk(); await D.W.run(500); ok(D.p.ready, 'ready before anybody speaks'); const j = await turn(D, 'فريدة الساعة كام دلوقتي', 1700); ok(/^فريدة الساعة/.test(j.hint) && j.hintAt > D.W.now - 700, 'the words so far while he speaks (the last ones come later): ' + j.hint);
  await D.W.run(400); same(D.done(), ['فريدة الساعة كام دلوقتي'], 'his words'); const w = D.ws(); same(D.W.kindsOf(w).slice(0, 2).concat(D.W.kindsOf(w).slice(-1)), ['setup', 'start', 'end'], 'marks'); const f = w.frames; ok(f.every((x, i) => !i || x === f[i - 1] + 1), 'every frame once, in order');
  same(w.setup.realtimeInputConfig.automaticActivityDetection, { disabled: true }, 'Google decides no turn'); same(w.setup.generationConfig.responseModalities, ['TEXT'], 'it only writes');
});
it('a second turn before the first one’s words waits for them, then goes whole', async () => {
  const D = await desk(); D.W.G.penMs = 900; await D.W.run(500); await turn(D, 'اعملي شاي', 900, 300); await turn(D, 'وهاتي سكر', 900, 300); await D.W.run(2600); same(D.done(), ['اعملي شاي', 'وهاتي سكر'], 'both written, in order'); ok(!D.W.G.written.some((x) => x.lost), 'none lost at Google');
});
it('a turn that is closed already and isn’t waited for any more: the next one still begins only once its words are here (one begun before them is never written)', async () => {
  const D = await desk(); D.W.G.hintMs = 2600; await D.W.run(500); D.W.say('فريدة', 700, -30); const j = D.p.begin(D.E.n); await D.W.run(900); j.spoken = true; D.p.end(D.E.n); ok(j.closed && !j.hint, 'closed at once, nothing written of it yet'); D.p.leave(j); ok(D.p.jobs.includes(j) && !D.p.idle, 'it stays in the line');
  D.W.G.hintMs = 600; D.W.say('الساعة كام', 1000, -30); const k = D.p.begin(D.E.n); await D.W.run(100); ok(!k.began, 'the next one waits'); k.wait = 3500; await D.W.run(1500); D.p.end(D.E.n); await D.W.run(3000); same(D.done(), ['فريدة', 'الساعة كام'], 'both are written');
});
it('nobody spoke: over at once and left open at Google, what he says next goes on in it and is written whole', async () => {
  const D = await desk(); await D.W.run(500); await turn(D, 'صباح الخير', 900); await D.W.run(400); const k = D.W.G.sockets.length; await turn(D, '', 700, 900); same(D.done(), ['صباح الخير', '(none)'], 'nothing in it: known at its end'); await D.W.run(300);
  await turn(D, 'الساعة كام', 1000); await D.W.run(500); same(D.done().slice(2), ['الساعة كام'], 'what he says next is written, its final words too'); same(D.W.G.sockets.length, k, 'the same line'); same(D.W.kindsOf(D.ws()).filter((x) => x === 'start').length, 2, 'in the turn left open');
  const L = await desk(); await L.W.run(500); await turn(L, 'صباح الخير', 900); await L.W.run(400); L.W.G.hintMs = 2200; await turn(L, 'هات الميه', 1100); same(L.done().slice(1), ['(none)'], 'a slow line: taken for a cough'); await L.W.run(2500); same(L.done().slice(2), ['هات الميه'], 'and his words after all');
  const F = await desk(); await F.W.run(500); await turn(F, 'صباح الخير', 900); await F.W.run(400); F.W.G.hintMs = 1500; F.W.say('هات الميه', 1100, -30); const j = F.p.begin(F.E.n); await F.W.run(1100 + 500); j.wait = 2600; ok(!F.p.end(F.E.n), 'told that he was loud in it: waited for'); await F.W.run(1500); same(F.done().slice(1), ['هات الميه'], 'and written');
});
it('a line that never wrote a word: ours goes into the empty turn. Written = it was the room; not = a dead line, and his words go to a new one', async () => {
  const V = await desk(); await V.W.run(500); V.ws().dead = true; await turn(V, 'الساعة كام', 1000); same(V.done(), ['(none)'], 'nothing came'); await V.W.run(6500); same(V.done(), ['(none)', 'الساعة كام'], 'his words, from a new line'); same(V.W.G.sockets.length, 2, 'one more');
  const D = await desk(); await D.W.run(500); await turn(D, '', 700, 900); await D.W.run(3500); same(D.W.G.written.filter((x) => x.ours).length, 1, 'tried once'); ok(D.p.wordMs > 0 && D.p.spoke, 'it writes: ' + D.p.beat()); same(D.W.G.sockets.length, 1, 'the same line'); await turn(D, 'الجو عامل ايه', 1100); await D.W.run(500); same(D.done(), ['(none)', 'الجو عامل ايه'], 'and what he says then');
  await turn(D, '', 700, 900); await D.W.run(3500); same(D.W.G.written.filter((x) => x.ours).length, 1, 'not again: it writes'); D.W.say('', 1500, -30); const j = D.p.begin(D.E.n); await D.W.run(2200); j.loudMs = 1400; ok(D.p.end(D.E.n), 'loud, and not a word'); await D.W.run(3500); same(D.W.G.written.filter((x) => x.ours).length, 2, 'then once more');
  const B = await desk(); await B.W.run(500); B.W.G.word = ''; await turn(B, '', 700, 900); await B.W.run(9500); ok(!B.p.down, 'one dead line: a new one'); await B.W.run(3000); same([B.p.wordBad, B.W.G.sockets.length, B.p.down], [2, 2, true], 'two in a row: it writes nothing now, somebody else hears him');
  await B.W.run(29000); ok(!B.p.down && B.p.ready, 'tried again after half a minute'); await turn(B, 'الجو عامل ايه', 1100); await B.W.run(700); same(B.done().slice(-1), ['الجو عامل ايه'], 'and it writes again'); same(B.p.wordBad, 0, 'all is well');
});
it('the same words again: no final ones come, the ones so far count at once and the next turn gets a new line', async () => {
  const D = await desk(); await D.W.run(500); await turn(D, 'يا فريدة', 700); await D.W.run(500); await turn(D, 'يا فريدة', 700); await D.W.run(900); same(D.done(), ['يا فريدة', 'يا فريدة'], 'both'); await D.W.run(600); same(D.W.G.sockets.length, 2, 'a new line'); await turn(D, 'الساعة كام دلوقتي', 1200); await D.W.run(400); same(D.done().slice(2), ['الساعة كام دلوقتي'], 'whole'); ok(/^2\.0\.0\./.test(D.p.beat()), 'nothing counted as late: ' + D.p.beat());
  const L = await desk(); await L.W.run(500); await turn(L, 'يا فريدة', 700); await L.W.run(500); await turn(L, 'يا فريدة الساعة كام', 1500); await L.W.run(500); same(L.done(), ['يا فريدة', 'يا فريدة الساعة كام'], 'what Google left out is put back'); await turn(L, 'كام الساعة في لندن', 1500); await L.W.run(500); same(L.done().slice(2), ['كام الساعة في لندن'], 'also when it was only the last word');
});
it('calls that weren’t for her: one line does them all, and what he says next is written whole', async () => {
  const D = await desk(); await D.W.run(500); for (let i = 0; i < 6; i++) { D.W.say(i % 2 ? 'كلام في التليفزيون ' + i : '', 1500, -34); D.p.begin(D.E.n); await D.W.run(1500); D.p.drop(); await D.W.run(i % 3 ? 3000 : 200); }
  await turn(D, 'يا فريدة الجو عامل ايه', 1500); await D.W.run(700); same(D.done(), ['يا فريدة الجو عامل ايه'], 'nobody hears of the others'); same(D.W.G.sockets.length, 1, 'one line');
});
it('the final words never come: the ones so far count', async () => {
  const D = await desk(); D.W.G.pen = () => null; await D.W.run(500); await turn(D, 'شغلي النور', 1000); await D.W.run(1200); same(D.done(), [], 'waited for'); await D.W.run(1000); same(D.done(), ['شغلي النور'], 'then taken'); await D.W.run(500); ok(/^2\.0\.1\./.test(D.p.beat()), 'counted, and a new line for what comes next: ' + D.p.beat());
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
  await turn(D, '', 700); const k = D.W.G.sockets.length; await D.W.run(170000); same(D.W.G.sockets.length, k, 'a turn left open'); await D.W.run(15000); same(D.W.G.sockets.length, k + 1, 'a new line after 3 min of it');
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

it('its own thoughts after his words, and names for what is no word: left out', async () => {
  const D = await desk(); await D.W.run(500); D.W.G.pen = (t) => t + '. * *Context:* The user is asking for a biscuit. * *Constraint:* The'; await turn(D, 'عايز بسكوتة', 900); await D.W.run(900); same(D.done().map((x) => x.replace(/[.\s]+$/, '')), ['عايز بسكوتة'], 'his words alone');
  D.W.G.pen = (t) => t + ' <noise> [silence]'; await turn(D, 'هات المية', 900); await D.W.run(900); same(D.done()[1], 'هات المية', 'no word of ours'); D.W.G.pen = (t) => t + ' The user wants water'; await turn(D, 'شكرا ليكي', 900); await D.W.run(900); same(D.done()[2], 'شكرا ليكي', 'nor its story');
});
it('the end of what he said, again: Google sends no final words; the ones so far count, soon', async () => {
  const D = await desk(); await D.W.run(500); await turn(D, 'فريدة الساعة كام', 1300); await D.W.run(900); const t0 = D.W.now; await turn(D, 'الساعة كام', 900, 360); await D.W.until(() => D.done().length > 1, 4000); same(D.done()[1], 'الساعة كام', 'his words'); ok(D.W.now - t0 - 900 < 1400, 'known ' + (D.W.now - t0 - 900) + ' ms after him');
});
it('her name was heard in it: closed at once, no word of it is waited for', async () => {
  const D = await desk(); await D.W.run(500); D.W.G.hints = false; const s = D.W.say('فريدة تعالي', 900, -30), from = D.E.n; await D.W.run(1000); const j = D.p.begin(from); j.spoken = true; ok(D.p.end(D.E.n) === false, 'not nobody'); await D.W.run(500); same(D.done(), ['فريدة تعالي'], 'written ' + (D.W.now - s.to) + ' ms after him');
});

it('build 87, a noise in bursts: a piece with nothing written in it goes on in the same open turn, at once; what he says behind it waits for nothing', async () => {
  const D = await desk(); await D.W.run(500); await turn(D, 'صباح الخير', 900); await D.W.run(500); const starts = () => D.W.kindsOf(D.ws()).filter((x) => x === 'start').length, k = starts();
  D.W.say('', 500, -30); const j = D.p.begin(D.E.n); await D.W.run(900); ok(!D.p.end(D.E.n), 'not known yet whether somebody spoke'); ok(D.p.more(j, D.E.n), 'it goes on'); const s = D.W.say('الجو عامل ايه بكرة', 1300, -30); await D.W.until(() => j.hint, 3000); ok(j.hint && D.W.now - s.from < 1400, 'its first word is there ' + (D.W.now - s.from) + ' ms after it was said: ' + j.hint);
  await D.W.run(900); D.p.end(D.E.n); await D.W.run(900); same(D.done().slice(-1), ['الجو عامل ايه بكرة'], 'whole'); same(starts() - k, 1, 'one turn at Google for all of it');
  ok(!D.p.more(j, D.E.n), 'one with words in it does not go on: the next is a turn of its own');
  const N = await desk(); await N.W.run(500); await turn(N, 'صباح الخير', 900); await N.W.run(500); N.W.say('', 700, -30); const a = N.p.begin(N.E.n); await N.W.run(2600); ok(N.p.end(N.E.n), 'nobody'); ok(N.p.idle === a, 'left open'); ok(N.p.more(a, N.E.n) && N.p.jobs[0] === a && !N.p.idle, 'and goes on, given up already'); const f0 = N.ws().frames.length; await N.W.run(600); ok(N.ws().frames.length - f0 >= 25, 'its sound goes: ' + (N.ws().frames.length - f0));
});
it('build 87: only the newest turn is open: one left open by mistake never holds up those behind it', async () => {
  const D = await desk(); await D.W.run(500); D.W.say('اعملي شاي', 900, -30); D.p.begin(D.E.n); await D.W.run(1100); D.W.say('وهاتي سكر', 900, -30); D.p.begin(D.E.n); await D.W.run(1500); D.p.end(D.E.n); await D.W.run(3000); same(D.done(), ['اعملي شاي', 'وهاتي سكر'], 'both written');
});
it('build 87: the words of the turn before it, still on their way when this one begins, are not its words', async () => {
  const D = await desk(); await D.W.run(500); await turn(D, 'الساعة كام دلوقتي', 1300); await D.W.until(() => D.done().length > 0, 3000); D.W.say('', 900, -30); const j = D.p.begin(D.E.n); await D.W.run(60); ok(j.began, 'its sound goes'); const m = (t) => D.p._got({ serverContent: { interimInputTranscription: { text: t } } });
  m('الساعة كام دلوقتي'); same(j.hint, '', 'not taken'); m('الساعة كام'); same(j.hint, '', 'nor its beginning'); m('طب وبكرة'); same(j.hint, 'طب وبكرة', 'another word is');
  await D.W.run(1500); D.p.end(D.E.n); await D.W.until(() => !D.p.jobs.length, 4000); D.p.said = 'يا فريدة'; await D.W.run(4000); D.W.say('', 900, -30); const k = D.p.begin(D.E.n); await D.W.run(60); m('يا فريدة'); same(k.hint, 'يا فريدة', 'the same words a while after the turn before are said once more (her name, called again)');
});

it('build 91: her own «أيوه؟ أنا هنا.» coming back through the room is no word of his, what he says over it is', async () => {
  const D = await desk(); await D.W.run(500); const job = async () => { D.W.say('', 1500, -30); const j = D.p.begin(D.E.n); j.echo = ['ايوه', 'انا', 'هنا']; j.echoTill = D.W.now + 3500; await D.W.run(80); return j; }, m = (t, fin) => D.p._got({ serverContent: { [fin ? 'inputTranscription' : 'interimInputTranscription']: { text: t } } });
  const j = await job(); let n = 0; const on = D.p.o.onHint; D.p.o.onHint = (x, h) => { if (x === j) n++; on(x, h); };
  for (const t of ['أيوة،', 'أيوه أنا', 'أيوه، أنا هنا.', 'أنا هنا', 'إيه أنا هنا', 'هنا']) { m(t); same([j.hint, n], ['', 0], t); } m('أيوه، أنا هنا. الساعة كام'); same(j.hint, 'الساعة كام', 'his words behind it'); m('أيوه أنا هنا الساعة كام دلوقتي'); same(j.hint, 'الساعة كام دلوقتي', 'and more of them');
  m('الساعة أيوه أنا هنا كام'); same(j.hint, 'الساعة كام', 'said together'); m('أنا عايزة ألعب'); same(j.hint, 'أنا عايزة ألعب', '«أنا» of a child is hers'); m('هاتي أغنية أنا هاسمعها'); same(j.hint, 'هاتي أغنية أنا هاسمعها', 'one word of it in the middle too');
  for (const t of ['هنا عايزة تلعب معاكي', 'إنتي هنا ولا لأ', 'أيوه عايزة حدوتة', 'إنتي مين']) { m(t); same(j.hint, t, 'his, whole: ' + t); }
  await D.W.run(700); D.p.end(D.E.n); D.W.G.pen = () => null; await D.W.run(100); m('أيوه، أنا هنا. الجو عامل إيه؟', true); same(D.done().slice(-1), ['الجو عامل إيه؟'], 'the final words too');
});
it('build 91: nobody spoke but herself: that turn stays open at Google, and the next one, which goes on in it, does not get her words', async () => {
  const D = await desk(); await D.W.run(500); D.W.say('', 1200, -44, { who: 'her' }); const j = D.p.begin(D.E.n); j.echo = ['ايوه', 'انا', 'هنا']; j.echoTill = D.W.now + 3500; await D.W.run(300); D.p._got({ serverContent: { interimInputTranscription: { text: 'أيوه أنا هنا' } } }); await D.W.run(900); D.p.leave(j); ok(D.p.idle === j, 'left open');
  D.W.say('', 1300, -30); const k = D.p.begin(D.E.n); await D.W.run(100); ok(k.echo, 'it knows'); D.p._got({ serverContent: { interimInputTranscription: { text: 'أيوه أنا هنا الساعة كام' } } }); same(k.hint, 'الساعة كام', 'his words alone');
});
it('build 91: hers are hers only while she is heard and a little after: whatever he says later is his, though it be her very words', async () => {
  const D = await desk(), m = (t) => D.p._got({ serverContent: { interimInputTranscription: { text: t } } }); await D.W.run(500);
  const her = async (wrote) => { D.W.say('', 1000, -44, { who: 'her' }); const j = D.p.begin(D.E.n); j.echo = ['ايوه', 'انا', 'هنا']; j.echoTill = D.W.now + 3500; await D.W.run(400); if (wrote) m('أيوه أنا هنا'); await D.W.run(900); D.p.leave(j); await D.W.run(5000); D.W.say('', 1500, -30); const k = D.p.begin(D.E.n); await D.W.run(100); return k; };
  let k = await her(true); m('أيوه أنا هنا هنا عايزة تلعب معاكي'); same(k.hint, 'هنا عايزة تلعب معاكي', 'the name of a girl that is a word of hers too'); m('أيوه أنا هنا هنا عايزة تلعب معاكي أنا هنا'); same(k.hint, 'هنا عايزة تلعب معاكي أنا هنا', 'and her very words from him'); D.p.leave(k); await D.W.run(3000);
  k = await her(false); for (const t of ['أنا هنا', 'أيوه أنا عايز أعرف الساعة كام', 'نعم يا فريدة أنا سامع صوت']) { m(t); same(k.hint, t, 'nothing of hers was written: ' + t); }
});

(async () => {
  for (const [t, f] of ALL) { name = t.split(':')[0]; try { await f(); } catch (e) { fails.push(name + ': ' + (e && e.stack || e)); } }
  if (fails.length) { console.log(fails.length + ' of ' + n + ' failed:\n' + fails.map((x) => ' - ' + x).join('\n')); process.exit(1); }
  console.log('no errors (' + n + ' checks)');
})();
