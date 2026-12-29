// Farida on a young one's phone (farida/pal): one tap opens the talk, her memory reaches the voice, what is said goes home, nothing listens before a tap. Fake house, fake voice. → «no errors»
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const R = path.join(__dirname, '..'), A = path.join(R, '../app/src/main/assets'), errs = [], ok = (c, w) => { if (!c) errs.push(w); };
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 1 }); p.on('pageerror', (e) => errs.push(e.message));
  await p.setContent('<!doctype html><html lang="ar" dir="rtl"><body style="margin:0;background:#05070a;font-family:sans-serif"><canvas id="face"></canvas><div id="pal"></div></body></html>');
  await p.evaluate(() => { const m = {}; Object.defineProperty(window, 'localStorage', { value: { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } } }); });
  await p.addStyleTag({ path: path.join(R, 'pal.css') }); await p.addScriptTag({ path: path.join(A, 'face.js') }); await p.addScriptTag({ path: path.join(A, 'rings.js') }); await p.addScriptTag({ path: path.join(A, 'car-controls.js') });
  await p.evaluate(() => {
    window.T = { calls: [], live: [], code: 200, start: true, awake: [], me: { key: 'K', voice: 'Kore', models: ['m1'], name: 'سلمى', girl: true, small: false, known: true, min: 60, facts: ['بتحب الرسم'], bond: [], ask: ['الامتحان عمل إيه'], nick: '', bd: null } };
    window.GeminiLive = class { constructor(o) { this.o = o; T.live.push(this); } async start() { if (T.start === 'mic') throw Object.assign(new Error('x'), { name: 'NotAllowedError' }); return T.start; } stop() { this.stopped = true; } outGain = { gain: { value: 1 } }; muted = false; setMuted(v) { this.muted = v; } get speaking() { return false; } };
  });
  await p.addScriptTag({ path: path.join(R, 'pal.js') });
  await p.evaluate(() => Pal.start({ root: document.getElementById('pal'), awake: (v) => T.awake.push(v), net: () => 52428800, quit: () => { T.quit = (T.quit || 0) + 1; }, nas: async (m, u, b) => { T.calls.push([m, u, b ? JSON.parse(b) : null]); return { code: T.code, text: JSON.stringify(u === '/pal/me.json' ? T.me : { ok: true }) }; } }));
  const w = (ms) => p.waitForTimeout(ms), st = () => p.textContent('.pal-st'), n = () => p.evaluate(() => T.live.length);
  await w(300); ok(await n() === 0 && await p.evaluate(() => T.calls.length === 0), 'nothing opens before a tap');
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-idle.png' });
  await p.click('.pal-b'); await w(200); ok(await n() === 1 && /سامعاكي/.test(await st()), 'a tap opens the talk'); ok(await p.evaluate(() => Pal.on && T.awake.pop() === true), 'the screen stays on');
  const o = await p.evaluate(() => { const o = T.live[0].o; return { s: o.system, k: o.kick, t: o.tools[0].functionDeclarations.map((x) => x.name), x: o.setupExtra('gemini-2.5-x'), key: o.key }; });
  ok(o.s.includes('بتحب الرسم') && o.s.includes('الامتحان عمل إيه') && o.s.includes('as to a grown-up'.replace('as', 'As')), 'what she knows, and as to a grown-up'); ok(/سلمى/.test(o.k), 'greeted by name');
  ok(o.t.join() === 'remember,forget,end_talk', 'three tools, none of the house'); ok(o.x.generationConfig.thinkingConfig.thinkingBudget === 0, 'no thinking before she speaks'); ok(/Never promise to keep a secret/.test(o.s) && /tell the truth/.test(o.s), 'honest about her memory');
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-talk.png' });
  // his rule 9: the tablet's three buttons top left and two rings bottom left
  const c = await p.evaluate(async () => { const q = (s) => document.querySelector(s), l = T.live[0], r = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }, out = {};
    q('#carctl .mic').click(); out.shut = l.muted && /المايك مقفول/.test(q('.pal-st').textContent) && q('#carctl .mic').classList.contains('off'); q('#carctl .mic').click(); out.open = !l.muted;
    q('#carctl .snd').click(); out.sil = l.outGain.gain.value === 0; l.o.onText('ai', 'أهلا '); out.wrote = /أهلا/.test(q('.pal-st').textContent); q('#carctl .snd').click(); out.back = l.outGain.gain.value === 1;
    q('#carctl .pwr').click(); out.once = !T.quit; const k = r(q('#carctl')), a = r(q('#mins')), b = r(q('#officeData')), m = r(q('.pal-b')); out.top = k[0] < 20 && k[1] < 40; out.low = a[0] < 20 && a[3] > innerHeight - 60 && b[0] > a[2] && b[2] < m[0] + 1; out.n = [q('#mins .rn').textContent, q('#mins .rc').textContent, q('#officeData .rn').textContent].join(); return out; });
  ok(c.shut && c.open && c.sil && c.wrote && c.back && c.once && c.top && c.low && /^\d+,من 60,50$/.test(c.n), 'the tablet\'s buttons and rings: ' + JSON.stringify(c)); await p.evaluate(() => { T.live[0].o.onText('me', ''); });
  await p.evaluate(async () => { const o = T.live[0].o; o.onText('me', 'أنا '); o.onText('me', 'زهقانة'); o.onText('ai', 'ليه بس؟'); T.r = await o.onTool({ name: 'remember', args: { fact: 'بتزهق من الحساب' } }); });
  ok(await p.evaluate(() => T.r === 'done' && T.calls.some((c) => c[1] === '/pal/note' && c[2].add === 'بتزهق من الحساب')), 'remembered at home');
  await p.evaluate(async () => { T.code = 0; T.r = await T.live[0].o.onTool({ name: 'remember', args: { fact: 'x' } }); }); ok(await p.evaluate(() => /NOT/.test(T.r)), 'never says kept when it was not');
  await p.click('.pal-b'); await w(150); ok(await p.evaluate(() => T.live[0].stopped && !Pal.on && T.awake.pop() === false), 'the second tap ends it');
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem('palTalks')).length === 1), 'no way home: the talk waits');
  await p.evaluate(() => { T.code = 200; T.calls = []; }); await p.click('.pal-b'); await w(200); await p.click('.pal-b'); await w(200);
  ok(await p.evaluate(() => { const c = T.calls.filter((c) => c[1] === '/pal/talk'); return c.length === 1 && c[0][2].lines[1].t === 'أنا زهقانة' && c[0][2].lines[2].r === 'she' && !localStorage.getItem('palTalks'); }), 'then it goes home once, and an empty talk never');
  await p.click('.pal-b'); await w(150); await p.evaluate(() => { const l = T.live[T.live.length - 1]; l.o.onResumeHandle('H'); l.o.onError({ code: 1011 }); }); await w(150);
  ok(await p.evaluate(() => { const l = T.live[T.live.length - 1]; return l.o.resume === 'H' && l.o.kick === null && Pal.on; }), 'a broken line goes on where it stopped');
  await p.evaluate(() => T.live[T.live.length - 1].o.onError({ quota: true })); await w(80); ok(/بكرة/.test(await st()) && !(await p.evaluate(() => Pal.on)), 'the day\'s talk is over: said plainly');
  await p.click('.pal-b'); await w(150); await p.evaluate(async () => { const o = T.live[T.live.length - 1].o; await o.onTool({ name: 'end_talk' }); o.onTurnDone(); }); await w(80); ok(!(await p.evaluate(() => Pal.on)), 'a goodbye ends it');
  for (const [c, s, re] of [[403, true, /مربوط/], [0, true, /أوصل للبيت/], [200, 'mic', /إذن المايك/], [200, false, /الخط مش فاتح/]]) { await p.evaluate(([c, s]) => { T.code = c; T.start = s; }, [c, s]); await p.click('.pal-b'); await w(150); ok(re.test(await st()) && !(await p.evaluate(() => Pal.on)), 'says why: ' + re); }
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '-why.png' });
  // the line falls while the phone still asks about the mic: it ends, never an open mic with no clock
  await p.evaluate(() => { T.code = 200; T.start = new Promise(() => {}); }); await p.click('.pal-b'); await w(150); await p.evaluate(() => { T.k = T.live.length; T.live[T.k - 1].o.onError({ code: 1006 }); }); await w(80);
  ok(await p.evaluate(() => !Pal.on && T.live.length === T.k && T.live[T.k - 1].stopped), 'a line lost before the talk began ends it');
  ok(await p.evaluate(() => { const m = (o) => Pal.prompt(Object.assign({}, T.me, o)); return /nothing is kept yet/.test(m({ known: false })) && !/nothing is kept yet/.test(m({})) && /He is still little/.test(m({ small: true, girl: false })); }), 'the truth about what is kept, and a boy is he');
  const src = fs.readFileSync(path.join(R, 'pal.js'), 'utf8'); ok(!/send_command|house_status|device_internet/.test(src), 'no order of the house in it');
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close(); process.exit(errs.length ? 1 : 0);
})();
