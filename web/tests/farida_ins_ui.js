// «فريدة دلوقتي» in her tab (Dec 21, he asked: «عايز تحكمات اكتر … و insights اكتر علي farida tablet»): cards he can
// arrange (state + quick commands, today, learning, settings, problems) from the NAS's farida_insights, her settings sent as
// farida_tune (only what changed, batched), one-shot commands as farida_act {cmd, arg}; the home Wi-Fi only (a signed
// devices command), nothing to ntfy. Colours: a low battery not charging is red, 3 missed calls red, with words.
// Fields may be null: the cards still draw. A command shows «عملتها ✓» once the tablet marks it done.
const { chromium } = require('playwright'); const F = require('./ftile.js'); const crypto = require('crypto');
const KEY = 'cd'.repeat(24);
const FULL = { tablet: { v: 36, seen_ago_s: 40, place: 'home', bat: 15, chg: false, net: 'wifi', screen: 'on', silent: 0, asleep: 0, mode: 'idle' },
  today: { talks: 261, real_talks: 7, names: { sure: 9, not_hers: 4, unsure: 1 }, reply_ms: 1800, of_talks: 120, minutes: 70, of_minutes: 90, opened: { name: 4, tap: 2, greet: 1, other: 0 }, name_ok: 5, name_no: 1, spot_hits: 3,
    missed: 3, written: 2, cuts: { his_turn: 2, over_her: 1, echo: 0 }, reconnects: 1,
    lat_ms: { connect: 900, first_sound: 1500, after_him: 2100 }, hangs: { real: 3, late: 5, nudged: 2, saved: 1 }, dance: { n: 2, bpm: 118 }, gaze: 3, thumbs: 2, lean: 2, follow: 5, rps: 4, offline: { asked: 4, ok: 3, said: 1, mine: 2 }, hide: 3, ofl_games: 1, touch: { head: 2, tickle: 0, knock: 1, eye: 3, peek: 1, pinch: 0, spin: 0, draw: 2 } },
  spot: { pos: 40, neg: 12, armed: true, recall: 0.82 }, moves: { learned: 6, names: ['نطة الفرحة', 'غمزة'] }, anims: 14, sky: 'sunny',
  people: { known: 3, unknown: 1 }, ears: { heard: 20, ok: 16, unsure: 4, median_ms: 640 },
  errors: [{ at: 1766300000, t: 'mic busy' }, 'tts timeout'], tts: true, problems: [{ k: 'shut', ic: 'mic', t: 'المايك مقفول', s: 'مش سامعة حد', ok: false, need: true, at: 1766300000 }, { k: 'battery', ic: 'battery', t: 'البطارية واطية', s: 'وصّلها بالشاحن', ok: false, need: true, at: 1766300000 },
    { k: 'net', ic: 'net', t: 'النت فصل شوية', s: 'رجع لوحده', ok: true, at: 1766290000, ok_at: 1766293000 }],
  now: { silent: 0, asleep: 0, show: 'weather', talk: 0, ago_s: 3, mic: 0, cam: 0, app: 'plex' }, apps: [{ id: 'plex' }, { id: 'youtube' }],
  meet: { on: 0, today: 1, today_mins: 25, wait: 0, last: { title: 'السفر' } }, lsn: 'ready.0.12.1.0.300.11', tune: { idle_s: 15, barge: 'normal', minutes: 90, sky: true, anims: 'normal', spot: true, greet: true }, acts: [] };
const MEETS = [{ id: 'm1', at: 1766300000, mins: 25, state: 'done', title: 'السفر', words: 900, acc: 72, people: ['هبة', { name: 'كريم' }], persons: ['كريم'] }, { id: 'm2', at: 1766200000, mins: 70, state: 'done', title: 'الشغل', words: 300 }];
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const cmds = [], posted = []; let ins = JSON.parse(JSON.stringify(FULL)), actN = 0;
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.exposeFunction('nasLan', (url, body) => {
    const u = new URL(url), now = Date.now() / 1000;
    const sig = (id, ts, t) => crypto.createHmac('sha256', KEY).update(`${id}|${ts}|${t}`).digest('hex');
    if (u.pathname === '/cc/ping') return [200, JSON.stringify({ ok: true, agent: 'abc1234', t: now, via: 'lan' })];
    if (u.pathname.startsWith('/cc/out/')) {
      const topic = u.pathname.split('/')[3], q = u.searchParams;
      if (sig(q.get('id'), q.get('ts'), 'out:' + topic) !== q.get('sig')) return [403, '{}'];
      const last = cmds[cmds.length - 1], lc = last ? JSON.parse(last.command) : {};
      let m = { id: last && last.id, kind: 'devices', state: { problems: [] } };
      if (lc.op === 'farida_meets') m = { id: last.id, kind: 'devices', farida_meets: MEETS };
      if (lc.op === 'farida_meet') m = { id: last.id, kind: 'devices', farida_meet: Object.assign({}, MEETS[0], { persons: [{ name: 'كريم', does: 'بيحجز التذاكر' }, { name: 'سامي', does: '' }], ms: 1500000, gist: 'اتفقنا على ميعاد السفر', points: ['السفر يوم الخميس'], decisions: ['الحجز النهارده'],
        tasks: [{ who: 'طارق', what: 'يحجز', when: 'بكرة' }], dates: ['الخميس ٩ الصبح'], questions: [], text: [{ at: 4000, t: 'نبدأ' }, { at: 65000, t: 'تمام' }] }) };
      if (lc.op === 'farida_meet_del') { MEETS.shift(); m = { id: last.id, kind: 'devices', result: '✓ الاجتماع اتمسح', farida_meets: MEETS }; }
      if (lc.op === 'farida_insights') m = { id: last.id, kind: 'devices', farida_insights: ins };
      if (lc.op === 'farida_tune') { ins.tune = Object.assign({}, ins.tune, lc.tune); m = { id: last.id, kind: 'devices', result: '✓ فريدة هتاخد الإعدادات في خلال دقيقة', farida_insights: ins }; }
      if (lc.op === 'farida_act' && lc.cmd === 'say' && lc.arg === 'bad') m = { id: last.id, kind: 'devices', error: 'say needs arg' };
      else if (lc.op === 'farida_act') { const id = 'a' + (++actN); if (!/reload|restart/.test(lc.cmd)) ins.acts = [{ id, cmd: lc.cmd, done: true }]; m = { id: last.id, kind: 'devices', result: '✓ اتبعت لفريدة', farida_act: { id, cmd: lc.cmd, done: false } }; }
      return [200, JSON.stringify({ t: now, items: topic === 'st' && last ? [{ t: now, m }] : [], via: 'lan' })];
    }
    if (u.pathname === '/cc/in/cmd') { const o = JSON.parse(body); if (sig(o.id, o.ts, o.command) !== o.sig) return [403, '{}']; cmds.push(o); return [200, '{"ok":true}']; }
    return [404, '{}'];
  });
  await p.exposeFunction('ntfyPost', (u, body) => { posted.push(u + ' ' + body); });
  await p.addInitScript(([KEY]) => {
    localStorage.setItem('homeSecret', KEY); localStorage.setItem('lanBase', 'http://10.0.0.5:8973');
    window.__noAppWord = 1;   // (the fake answers only the last command: the phone's own word would take an act's answer)
    const of = window.fetch.bind(window);
    window.fetch = (u, o) => { u = String(u); if (u.includes('ntfy.sh')) { if (o && o.method === 'POST') window.ntfyPost(u, String(o.body || '')); return Promise.resolve(new Response('')); }
      if (u.includes('generativelanguage')) return Promise.resolve(new Response('{"models":[]}')); return of(u, o); };
    window.Native = new Proxy({}, { get: (_, k) => k === 'copy' ? (t) => { window.__copied = t; } : k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then(([c, t]) => window.__lanCb(id, c, t))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل ✅', versionCode: 44, uiVersion: 1, queue: 0, hasGeminiKey: true })
      : k === 'getGeminiKey' ? () => '' : k === 'getLanBase' ? () => ''
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' ? () => '' : k === 'isAirplane' ? () => false
      : k === 'getQuestion' ? () => '' : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, [KEY]);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500); F.auto(p);
  await p.click('.nav [data-t=farida]'); await p.waitForTimeout(800);
  const last = () => { const f = cmds.map((c) => JSON.parse(c.command)).filter((c) => /^farida_/.test(c.op || '') && c.op !== 'farida_insights'); return f[f.length - 1] || {}; };
  // Dec 23: her state loads by itself on the surface (no tap)
  await p.waitForTimeout(1500);
  if (!cmds.some((c) => JSON.parse(c.command).op === 'farida_insights')) errs.push('her state did not load by itself');
  if (!(await p.$('#finsget'))) errs.push('no refresh button');
  const hero = await p.$eval('#fins', (e) => e.innerText);
  for (const w of ['البطارية 15٪ ومش بتشحن', 'نسخة 36', 'في البيت', '70 / 90', 'دقيقة كلام النهارده', 'ناديتها ومارديتش', '2\nمشاكل'])
    if (!hero.includes(w)) errs.push('hero missing «' + w + '»: ' + hero.slice(0, 200));
  if ((await p.$eval('#fherost', (e) => e.className)) !== 'bad') errs.push('a 15% battery not charging is not red in the hero');
  if ((await p.$$('#fquick .fqb')).length !== 12) errs.push('quick grid: ' + (await p.$$('#fquick .fqb')).length);
  if ((await p.$eval('#fquick', (e) => e.dataset.arr)) !== 'fquick') errs.push('the quick grid is not arrangeable');
  if (!(await p.$('#fsaytxt')) || await p.$eval('#fsaytxt', (e) => e.closest('[hidden]') != null)) errs.push('«قولي حاجة» is not open on the surface');
  if ((await p.$$('#fsays .fsy')).length !== 4) errs.push('no ready sentences');
  const cards = await p.$$eval('#farr > [data-fc]', (es) => es.map((e) => e.dataset.fc));
  if (cards.join() !== 'play,meets,today,tickets,learn,tune') errs.push('cards: ' + cards);
  // the buttons follow what she shows now: the weather lit, a tap on it closes it (show face); silent / asleep not lit
  if (!(await p.$('#fquick .fqb.on[data-q=weather][data-arg=face]'))) errs.push('the weather on her screen does not light its button');
  if (await p.$('#fquick .fqb.on[data-q=silent], #fquick .fqb.on[data-q=sleep], #fquick .fqb.on[data-q=clock]')) errs.push('a button lit for nothing');
  if (!(await p.$('#fquick .fqb.on[data-q=face]')) === false) errs.push('her face lit while the weather shows');
  // Dec 23 (build 79): her mic: not lit while shut, a tap opens it (lit at once)
  if (await p.$('#fquick .fqb.on[data-q=mic]')) errs.push('a shut mic is lit');
  // (Dec 31: her own camera, from page 45's `cam`)
  if (!(await p.$('#fquick .fqb[data-q=cam][data-cmd=cam_on]')) || await p.$('#fquick .fqb.on[data-q=cam]')) errs.push('her closed camera: no «كاميرتها» to open');
  await p.click('#fquick .fqb[data-q=mic]'); await p.waitForTimeout(80);
  if (!(await p.$('#fquick .fqb.on[data-q=mic]'))) errs.push('the mic does not light at once');
  await p.waitForTimeout(1200);
  if (last().cmd !== 'mic_on') errs.push('mic: ' + JSON.stringify(last()));
  // her problems: behind the pill, open first, solved with ✓, icons
  await p.click('#fstats [data-go=probs]'); await p.waitForTimeout(500);
  const pt = await p.$eval('.fprobs', (e) => e.innerText);
  if (!(pt.indexOf('البطارية واطية') < pt.indexOf('اتحلت') && pt.indexOf('اتحلت') < pt.indexOf('النت فصل شوية')) || !/اتحلت ✓/.test(pt) || !/محتاجاك/.test(pt)) errs.push('problems sheet: ' + pt.slice(0, 300));
  if ((await p.$$('.fprobs .fprob .ic svg')).length !== 3) errs.push('a problem without its icon');
  await p.click('.fprobs .fpfix[data-cmd=mic_on]'); await p.waitForTimeout(1200);
  if (last().cmd !== 'mic_on') errs.push('«افتحه» next to her shut mic: ' + JSON.stringify(last()));
  if (/mic busy|tts timeout/.test(pt)) errs.push('her diagnostic lines shown as problems');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-probs.png') });
  await p.evaluate(() => document.querySelectorAll('.fprobs').forEach((e) => e.parentElement.remove()));
  if ((await p.$eval('#farr', (e) => e.dataset.arr)) !== 'farida') errs.push('her cards are not arrangeable');
  // Dec 23: today's numbers are one tile that opens its page
  if (!/إحصائيات النهارده/.test(await p.$eval('[data-fc=today]', (e) => e.innerText)) || await p.$('#farr [data-fc=today] .row:not(#ftodayopen)')) errs.push('today is not one tile');
  if (!/70 دقيقة كلام · اتكلمت 7 مرة/.test(await p.$eval('#ftodayopen', (e) => e.innerText))) errs.push('today tile line: ' + (await p.$eval('#ftodayopen', (e) => e.innerText)));
  await p.click('#ftodayopen'); await p.waitForTimeout(400);
  const tday = await p.$eval('.ftodays', (e) => e.innerText);
  if (!/اتأكدت إنه اسمها 9 · طلع مش اسمها فسكتت 4 · مكانتش متأكدة فردّت 1/.test(tday)) errs.push('names: ' + tday.slice(0, 300));
  if (!/بترد بعد كلامك في 1.8 ثانية/.test(tday)) errs.push('reply_ms not used');
  if (/صح 5/.test(tday)) errs.push('the old name counters still shown');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-today.png') });
  const txt = await p.evaluate(() => [...document.querySelectorAll('#fhold, .ffolder')].map((e) => e.textContent).join(' ')) + (await p.$eval('#fins', (e) => e.innerText)) + tday;   // (Dec 29: her cards live behind the tiles)
  const todayTxt = tday, todayBad = await p.$('.ftodays small.bad');
  await p.evaluate(() => document.querySelectorAll('.ftodays').forEach((e) => e.parentElement.remove()));
  for (const w of ['نسخة 36', 'في البيت', 'البطارية 15٪', 'اتكلمت 7 مرة (الحد 120)', '70 من 90 دقيقة كلام النهارده', 'ناديتها ومارديتش', 'بتلقطه 82٪', 'اتعلمت 6 حركة', 'نطة الفرحة', 'بتسمع اللي حواليها', 'كتبت 12', 'بعتت 11', 'تعرف 3', 'بتسمع اللي حواليها', 'كتبت 12', 'بعتت 11'])
    if (!txt.includes(w)) errs.push('missing «' + w + '»');
  // night 1 (Dec 21): how fast she answers, the times she went silent and came back, and his touches by kind
  for (const w of ['سرعة ردها', 'بترد بعد كلامك في 1.8 ثانية', 'أول صوت بعد اسمها 1.5 ثانية', 'سكتت بعد كلامك 3 مرة · فاقت لوحدها 1',
    'لعبتوا معاها', 'طبطبة 2 · خبطة 1 · نكزة في عينها 3 · استغماية 1 · رسمة فهمتها 2', 'رقصت على أغنية 2 مرة', 'بصّت معاك ناحية ما بصيت 3 مرة', 'ردّت على «تمام» بإيدك 2 مرة', 'حجرة ورقة مقص 4 دور', 'دوّرت عليك وانت مستخبي 3 مرة', 'ميّلت راسها مع راسك 2 مرة', 'عينيها مشيت ورا إيدك 5 مرة', 'ردّت من غير نت', 'اتسألت 4 · ردّت 3 · منهم من التابلت نفسه 2 · بصوتها 1', 'منهم من غير نت 1']) if (!txt.includes(w)) errs.push('night 1: missing «' + w + '»');
  if (/زغزغة 0|دوّخة/.test(todayTxt)) errs.push('night 1: a touch kind at 0 is shown');
  if (!todayBad) errs.push('3 missed is not red');
  // quick commands
  await p.click('.fact[data-cmd=silent_on]'); await p.waitForTimeout(1200);
  if (last().op !== 'farida_act' || last().cmd !== 'silent_on') errs.push('silent: ' + JSON.stringify(last()));
  if (!/مستنية التابلت/.test(await p.$eval('#factst', (e) => e.textContent))) errs.push('no «waiting» after a command');
  await p.fill('#fsaytxt', 'أهلاً يا جماعة'); await p.click('#fsaygo'); await p.waitForTimeout(1200);
  if (last().cmd !== 'say' || last().arg !== 'أهلاً يا جماعة') errs.push('say: ' + JSON.stringify(last()));
  if ((await p.$eval('#fsays .fsy', (e) => e.dataset.s)) !== 'أهلاً يا جماعة') errs.push('what he typed is not kept on top');
  await p.click('#fsays .fsy[data-s="الأكل جاهز"] .fsyt'); await p.waitForTimeout(1200);
  if (last().cmd !== 'say' || last().arg !== 'الأكل جاهز') errs.push('a ready sentence: ' + JSON.stringify(last()));
  await p.click('#fsays .fsy[data-s="يلا ننام"] .fsx'); await p.waitForTimeout(200);
  if (await p.$('#fsays .fsy[data-s="يلا ننام"]')) errs.push('× does not take a sentence off');
  await p.click('.fact[data-cmd=show][data-arg=clock]'); await p.waitForTimeout(80);
  if (!(await p.$('#fquick .fqb.on[data-q=clock]')) || await p.$('#fquick .fqb.on[data-q=weather]')) errs.push('the clock does not light at once on a tap');
  await p.waitForTimeout(1100);
  if (last().cmd !== 'show' || last().arg !== 'clock') errs.push('show: ' + JSON.stringify(last()));
  await p.click('#fquick .fqb.on[data-q=weather]'); await p.waitForTimeout(1200);
  if (last().cmd !== 'show' || last().arg !== 'face') errs.push('a lit screen button does not close it: ' + JSON.stringify(last()));
  await p.click('.fact[data-cmd=game][data-arg=hide]'); await p.waitForTimeout(1200);   // cycle 28
  if (last().cmd !== 'game' || last().arg !== 'hide') errs.push('game: ' + JSON.stringify(last()));
  // a refresh shows it done
  await p.click('#finsget'); await p.waitForTimeout(1500);
  if (!/عملتها ✓/.test(await p.$eval('#factst', (e) => e.textContent))) errs.push('a done command does not say «عملتها ✓»');
  // the NAS's English error reads in Arabic
  await p.fill('#fsaytxt', 'bad'); await p.click('#fsaygo'); await p.waitForTimeout(1200);
  if (!/فريدة مقبلتش الأمر ده/.test(await p.$eval('#factst', (e) => e.textContent))) errs.push('an English error is shown as is');
  await p.click('#fstats [data-go=probs]'); await p.waitForTimeout(400);
  let n = cmds.filter((c) => /farida_/.test(c.command) && !/farida_insights/.test(c.command)).length; p.once('dialog', (d) => d.dismiss()); await p.click('.fprobs .fact[data-cmd=restart]'); await p.waitForTimeout(600);
  if (cmds.filter((c) => /farida_/.test(c.command) && !/farida_insights/.test(c.command)).length !== n) errs.push('a cancelled restart still went');
  p.once('dialog', (d) => d.accept()); await p.click('.fprobs .fact[data-cmd=restart]'); await p.waitForTimeout(1200);
  if (last().cmd !== 'restart') errs.push('restart: ' + JSON.stringify(last()));
  if (!/اتبعت لفريدة/.test(await p.$eval('.fprobs #fprst', (e) => e.textContent))) errs.push('restart does not say it was sent');
  await p.evaluate(() => document.querySelectorAll('.fprobs').forEach((e) => e.parentElement.remove()));
  // settings: only what changed, batched
  await p.$eval('.ftr[data-tk=idle_s] input', (r) => { r.value = 25; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); });
  await p.click('.dsw[data-tk=greet]'); await p.click('.dsw[data-tk=listen]'); await p.click('.chips[data-tk=barge] .chip[data-tv=hard]'); await p.click('.dsw[data-tk=nudge]'); await p.click('.dsw[data-tk=touch]'); await p.click('.dsw[data-tk=dance]'); await p.click('.dsw[data-tk=mirror]'); await p.waitForTimeout(1800);
  { // Dec 30 (he said «الزراير ديت … مش بتنور»): the lit choice must LOOK lit (computed colour), inside a page (.sheet) too
    const bg = await p.$$eval('.chips[data-tk=barge] .chip', (a) => a.map((e) => [e.dataset.tv, getComputedStyle(e).backgroundColor, !!e.closest('.sheet')]));
    const on = bg.find((x) => x[0] === 'hard'), off = bg.filter((x) => x[0] !== 'hard');
    if (!on || off.some((x) => x[1] === on[1])) errs.push('the chosen chip is not lit: ' + JSON.stringify(bg)); }
  const tn = cmds.map((c) => JSON.parse(c.command)).filter((c) => c.op === 'farida_tune');
  if (tn.length !== 1 || JSON.stringify(tn[0].tune) !== JSON.stringify({ idle_s: 25, greet: false, listen: false, barge: 'hard', nudge: false, touch: false, dance: false, mirror: false })) errs.push('tune: ' + JSON.stringify(tn));
  // ready modes: one tap sends several settings, the chip lights
  await p.waitForTimeout(500); const nt = cmds.length;
  await p.click('.fmodes .chip[data-mode=calm]'); await p.waitForTimeout(1600);
  const tm = cmds.slice(nt).map((c) => JSON.parse(c.command)).filter((c) => c.op === 'farida_tune').pop();
  if (!tm || tm.tune.anims !== 'few' || tm.tune.dance !== false) errs.push('calm mode: ' + JSON.stringify(tm));
  if (!(await p.$('.fmodes .chip[data-mode=calm].on'))) errs.push('calm mode does not light');
  // the tablet sent almost nothing: still draws
  await p.evaluate(() => document.querySelector('#finsget').scrollIntoView({ block: 'center' }));
  ins = { tablet: { place: 'offline', seen_ago_s: 7200 }, today: {}, tune: null, acts: null };
  await p.click('#finsget'); await p.waitForTimeout(1500);
  const t2 = await p.$eval('#farr', (e) => e.innerText) + (await p.$eval('#fins', (e) => e.innerText));
  if (!/مش متصلة/.test(t2) || !/من 2 ساعة/.test(t2) || !/—\nمشاكلها/.test(t2) || /مفيش مشاكل/.test(t2)) errs.push('a nearly empty answer (no problems field = no number): ' + t2.slice(0, 200));
  if (posted.some((x) => /farida_/.test(x))) errs.push('farida went to ntfy');
  // night 1: her own name spotter not armed: why, in words, from her scores
  for (const [spt, want] of [[{ pos: 30, neg: 100, armed: false, recall: 0, neg_top: 0.41, pos_mid: 0.5 }, 'ممكن تصحى عليه لو الحد نزل'], [{ pos: 30, neg: 100, armed: false, recall: 0, neg_top: 0.6, pos_mid: 0.5 }, 'لسه بتلخبط اسمك'],
    [{ pos: 30, neg: 100, armed: false, recall: 0, neg_top: 0.6, pos_mid: 0.5, dtw: { pos_mid: 0.7, neg_top: 0.72, neg90: 0.6 } }, 'بتفرّق اسمك أحسن: ممكن نشغّلها'],
    [{ pos: 30, neg: 100, armed: false, recall: 0, neg_top: 0.6, pos_mid: 0.5, dtw: { pos_mid: 0.5, neg_top: 0.72, neg90: 0.6 } }, 'لسه مش بتفرّق اسمك كفاية']]) {
    ins = JSON.parse(JSON.stringify(FULL)); ins.spot = spt; await p.click('#finsget'); await p.waitForTimeout(1500);
    const tl = await p.$eval('[data-fc=learn]', (e) => e.innerText);
    if (!tl.includes(want) || !tl.includes('بتلقطه 0٪')) errs.push('night 1 spot: missing «' + want + '»: ' + tl.slice(0, 160));
  }
  ins = JSON.parse(JSON.stringify(FULL)); ins.now = { off: 1, show: 'face' }; await p.click('#finsget'); await p.waitForTimeout(1500);
  if ((await p.$$('#fquick .fqb:not([disabled])')).length || await p.$eval('#fqoff', (e) => e.hidden)) errs.push('her screen off by its button: the grid still works');
  ins = JSON.parse(JSON.stringify(FULL)); ins.now = { show: 'photo' }; await p.click('#finsget'); await p.waitForTimeout(1500);
  if (!(await p.$('#fquick .fqb.on[data-q=photo]')) || !(await p.$eval('#fqoff', (e) => e.hidden))) errs.push('taking a photo does not light «صوّري»');
  await p.evaluate(() => window.scrollTo(0, 0)); await p.evaluate(() => document.querySelector('.oneui-head').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-top.png') });
  await p.evaluate(() => document.querySelector('#farr').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-ins.png') });
  await p.evaluate(() => document.querySelector('[data-fc=tune]').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-ins2.png') });
  // build 93: the sounds of her moves, a setting like the others
  await p.click('.ftune .chips[data-tk=sounds] .chip[data-tv=soft]'); await p.waitForTimeout(1500);
  { const tn = cmds.map((c) => JSON.parse(c.command)).filter((c) => c.op === 'farida_tune').pop(); if (!tn || tn.tune.sounds !== 'soft') errs.push('sounds: ' + JSON.stringify(tn)); }
  // build 83-85: games, her apps (the open one lit), meetings
  ins = JSON.parse(JSON.stringify(FULL)); await p.click('#finsget'); await p.waitForTimeout(1500);
  if ((await p.$$('.fgames .fact[data-cmd=game]')).length !== 18) errs.push('games: ' + (await p.$$('.fgames .fact')).length);
  if ((await p.$$('.fapps .chip')).length !== 2 || !(await p.$('.fapps .chip.on'))) errs.push('apps: only hers, the open one lit');
  await p.click('.fapps .fact[data-arg=youtube]'); await p.waitForTimeout(1200);
  if (last().cmd !== 'app' || last().arg !== 'youtube') errs.push('app: ' + JSON.stringify(last()));
  await p.click('#fquick .fqb[data-q=meet]'); await p.waitForTimeout(1200);
  if (last().cmd !== 'meet_on') errs.push('meet: ' + JSON.stringify(last()));
  // Dec 30 (he asked): its own tile, each meeting with its date and from-to, who was there; copy; archive
  await p.evaluate(() => document.querySelectorAll('.ffolder').forEach((f) => f.closest('body > div').remove())); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('.ftile[data-t="meets"]').click()); await p.waitForTimeout(1500);
  const r1 = await p.$eval('.fmeets .fmrow[data-mid=m1]', (e) => e.textContent).catch(() => '');
  if (!/من \d\d:\d\d لحد \d\d:\d\d/.test(r1) || !/25 دقيقة/.test(r1) || !/الحاضرين: هبة، كريم/.test(r1) || !/2025/.test(r1)) errs.push('a meeting row outside: ' + r1);
  const r2 = await p.$eval('.fmeets .fmrow[data-mid=m2]', (e) => e.textContent).catch(() => '');
  if (!/1 س 10 د/.test(r2)) errs.push('an hour and more: ' + r2);
  if (!/الدقة حوالي 72%/.test(r1) || /الدقة/.test(r2)) errs.push('accuracy outside: ' + r1 + ' / ' + r2);
  // night growth Dec 31: the search box, hidden with 5 or fewer, finds by who came
  if (!(await p.$eval('#fmq', (e) => e.hidden))) errs.push('search shows with 2 meetings');
  await p.evaluate(() => { const q = document.querySelector('#fmq'); q.hidden = false; q.value = 'كريم'; q.dispatchEvent(new Event('input')); }); await p.waitForTimeout(300);
  if (!(await p.$('.fmeets .fmrow[data-mid=m1]')) || await p.$('.fmeets .fmrow[data-mid=m2]')) errs.push('search by who came');
  await p.evaluate(() => { const q = document.querySelector('#fmq'); q.value = 'زززز'; q.dispatchEvent(new Event('input')); }); await p.waitForTimeout(300);
  if (!/مفيش اجتماع فيه/.test(await p.$eval('#fmst', (e) => e.textContent))) errs.push('search finds nothing');
  await p.evaluate(() => { const q = document.querySelector('#fmq'); q.value = ''; q.dispatchEvent(new Event('input')); }); await p.waitForTimeout(300);
  await p.click('.fmeets .fmrow[data-mid=m2]'); await p.waitForTimeout(1500);
  await p.click('.fmeet .fmarc'); await p.waitForTimeout(800);
  if (await p.$('.fmeets .fmrow[data-mid=m2]') || !/الأرشيف \(1\)/.test(await p.$eval('#fmarch', (e) => e.textContent))) errs.push('archive');
  await p.click('#fmarch'); await p.waitForTimeout(400);
  if (!(await p.$('.fmeets .fmrow[data-mid=m2]'))) errs.push('the archive list');
  await p.click('#fmarch'); await p.waitForTimeout(400);
  await p.click('.fmeets .fmrow[data-mid=m1]'); await p.waitForTimeout(1500);
  await p.click('.fmeet [data-cp=all]'); await p.waitForTimeout(300);
  const cp = await p.evaluate(() => window.__copied || '');
  if (!/اجتماع: السفر/.test(cp) || !/الحاضرين: هبة، كريم/.test(cp) || !/اتفقنا على ميعاد السفر/.test(cp) || !/الكلام كله:/.test(cp)) errs.push('copy all: ' + cp.slice(0, 300));
  await p.click('.fmeet [data-cp=sum]'); await p.waitForTimeout(300);
  if (/الكلام كله:/.test(await p.evaluate(() => window.__copied || ''))) errs.push('copy the summary had the words');
  { const t = await p.$eval('.fmeet', (e) => e.textContent); const c = await p.evaluate(() => window.__copied || '');
    if (!/Key persons/.test(t) || !/كريم: بيحجز التذاكر/.test(t) || !/سامي/.test(t) || !/الدقة حوالي 72%/.test(t)) errs.push('key persons inside: ' + t.slice(0, 300));
    if (!/كريم: بيحجز التذاكر/.test(c) || !/الدقة حوالي 72%/.test(c)) errs.push('key persons in the copy: ' + c.slice(0, 300)); }
  const mt = await p.$eval('.fmeet', (e) => e.textContent);
  if (!/اتفقنا على ميعاد السفر/.test(mt) || !/يحجز/.test(mt) || !/الكلام كله \(2\)/.test(mt)) errs.push('one meeting: ' + mt.slice(0, 200));
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-meet.png') });
  p.once('dialog', (d) => d.accept()); await p.click('.fmeet .fmdel'); await p.waitForTimeout(1500);
  if (last().op !== 'farida_meet_del' || last().mid !== 'm1' || await p.$('.fmeets .fmrow[data-mid=m1]')) errs.push('delete: ' + JSON.stringify(last()));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
