// Dec 22 «علّمها اسمها» (he approved «ابدأ بتسجيلات اسمها من الموبايل»): the row in her tab opens a page: the tablet's mic
// (best) or the phone's; a session shows a ring «N من 40», the step to say, the takes done (a tap = redo it) and «وقّف»;
// the phone's own takes go as mu-law straight to the NAS (a signed devices command on the home Wi-Fi / Tailscale), never
// ntfy; the model's numbers and, only once its shadow numbers are good, the switch «تصحى على اسمها من التابلت» (tune namem).
const { chromium } = require('playwright'); const F = require('./ftile.js'); const crypto = require('crypto');
const KEY = 'cd'.repeat(24);
const FULL0 = { tablet: { v: 36, seen_ago_s: 40, place: 'home', bat: 15, chg: false, net: 'wifi', screen: 'on', silent: 0, asleep: 0, mode: 'idle' },
  today: { talks: 7, of_talks: 120, minutes: 70, of_minutes: 90, opened: { name: 4, tap: 2, greet: 1, other: 0 }, name_ok: 5, name_no: 1, spot_hits: 3,
    missed: 3, written: 2, cuts: { his_turn: 2, over_her: 1, echo: 0 }, reconnects: 1,
    lat_ms: { connect: 900, first_sound: 1500, after_him: 2100 }, hangs: { real: 3, late: 5, nudged: 2, saved: 1 }, dance: { n: 2, bpm: 118 }, gaze: 3, thumbs: 2, lean: 2, follow: 5, rps: 4, offline: { asked: 4, ok: 3, said: 1, mine: 2 }, hide: 3, ofl_games: 1, touch: { head: 2, tickle: 0, knock: 1, eye: 3, peek: 1, pinch: 0, spin: 0, draw: 2 } },
  spot: { pos: 40, neg: 12, armed: true, recall: 0.82 }, moves: { learned: 6, names: ['نطة الفرحة', 'غمزة'] }, anims: 14, sky: 'sunny',
  people: { known: 3, unknown: 1 }, ears: { heard: 20, ok: 16, unsure: 4, median_ms: 640 },
  errors: [{ at: 1766300000, t: 'mic busy' }, 'tts timeout'], tts: true, tune: { idle_s: 15, barge: 'normal', minutes: 90, sky: true, anims: 'normal', spot: true, greet: true }, acts: [] };
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const cmds = [], posted = []; let ins = JSON.parse(JSON.stringify(FULL0)), actN = 0;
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
      if (lc.op === 'farida_name') m = Object.assign({ id: last.id, kind: "devices" }, globalThis.nameAnswer(lc));
      if (lc.op === 'farida_tune') { nm.on = !!lc.tune.namem; m = { id: last.id, kind: 'devices', result: '✓ فريدة هتاخد الإعدادات في خلال دقيقة' }; }
      return [200, JSON.stringify({ t: now, items: topic === 'st' && last ? [{ t: now, m }] : [], via: 'lan' })];
    }
    if (u.pathname === '/cc/in/cmd') { const o = JSON.parse(body); if (sig(o.id, o.ts, o.command) !== o.sig) return [403, '{}']; cmds.push(o); return [200, '{"ok":true}']; }
    return [404, '{}'];
  });
  await p.exposeFunction('ntfyPost', (u, body) => { posted.push(u + ' ' + body); });
  await p.addInitScript(([KEY]) => {
    localStorage.setItem('homeSecret', KEY); localStorage.setItem('lanBase', 'http://10.0.0.5:8973');
    const of = window.fetch.bind(window);
    window.fetch = (u, o) => { u = String(u); if (u.includes('ntfy.sh')) { if (o && o.method === 'POST') window.ntfyPost(u, String(o.body || '')); return Promise.resolve(new Response('')); }
      if (u.includes('generativelanguage')) return Promise.resolve(new Response('{"models":[]}')); return of(u, o); };
    window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then(([c, t]) => window.__lanCb(id, c, t))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل ✅', versionCode: 44, uiVersion: 1, queue: 0, hasGeminiKey: true })
      : k === 'getGeminiKey' ? () => '' : k === 'getLanBase' ? () => ''
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' ? () => '' : k === 'isAirplane' ? () => false
      : k === 'getQuestion' ? () => '' : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, [KEY]);

  const PLAN = Array.from({ length: 40 }, (_, i) => i < 30 ? { k: 'pos', w: 'فريدة', h: 'من قريب، بصوتك العادي' } : { k: 'neg', w: 'جريدة', h: 'كلمة شبهها: «جريدة»' });
  const nm = { active: false, mode: '', i: 0, done: [], model: null, shadow: null, on: false, takes: [] };
  const view = () => ({ sid: 's1', mode: nm.mode, active: nm.active, i: nm.i, n: 40, pos: nm.done.filter((i) => i < 30).length, neg: nm.done.filter((i) => i >= 30).length,
    step: nm.active ? Object.assign({ i: nm.i }, PLAN[nm.i]) : null, done: nm.done.slice(), train: { state: '' }, model: nm.model, shadow: nm.shadow, on: nm.on });
  function nameAnswer(lc) {
    if (lc.act === 'start') { nm.active = true; nm.mode = lc.mode; nm.i = 0; nm.done = []; }
    if (lc.act === 'stop') nm.active = false;
    if (lc.act === 'redo') { nm.done = nm.done.filter((i) => i !== lc.i); nm.i = lc.i; }
    if (lc.act === 'take') { nm.takes.push(lc); nm.done.push(lc.i); nm.i = lc.i + 1; return { farida_name: view(), take: { ok: true, i: nm.i } }; }
    return { farida_name: view() };
  }
  globalThis.nameAnswer = nameAnswer;
  await p.addInitScript(() => {   // the phone's mic faked: a tone
    navigator.mediaDevices.getUserMedia = async () => { const ac = new AudioContext(); const o = ac.createOscillator(); const d = ac.createMediaStreamDestination(); o.connect(d); o.start(); return d.stream; };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500); F.auto(p);
  await p.click('.nav [data-t=farida]'); await p.waitForTimeout(800);
  if (!(await p.$('#fname'))) errs.push('no «علّمها اسمها» row');
  await p.click('#fname'); await p.waitForTimeout(1500);
  const ops = () => cmds.map((c) => JSON.parse(c.command)).filter((c) => c.op === 'farida_name' && c.act !== 'state');
  const lastOp = () => { const f = ops(); return f[f.length - 1] || { act: 'state' }; };
  if (lastOp().act !== 'state') errs.push('the page did not ask the state');
  let t = await p.$eval('.fname', (e) => e.innerText);
  if (!/سجّل من التابلت/.test(t) || !/سجّل من الموبايل/.test(t)) errs.push('the two ways are missing: ' + t.slice(0, 200));
  await p.click('#fngo-t'); await p.waitForTimeout(1200);
  if (lastOp().act !== 'start' || lastOp().mode !== 'tablet') errs.push('start tablet not sent: ' + JSON.stringify(lastOp()));
  t = await p.$eval('.fname', (e) => e.innerText);
  if (!/بص للتابلت/.test(t) || !/قول «فريدة»/.test(t) || !/من قريب/.test(t)) errs.push('the tablet step is not shown: ' + t.slice(0, 200));
  if (!(await p.$('.fname .fnring'))) errs.push('no progress ring');
  nm.done = [0, 1, 2]; nm.i = 3; await p.waitForTimeout(3200);   // the page follows the tablet by itself
  t = await p.$eval('.fname .fnring', (e) => e.innerText);
  if (!/٣/.test(t) || !/٤٠/.test(t)) errs.push('the ring does not follow: ' + t);
  await p.click('.fname .fndone .chip[data-i="1"]'); await p.waitForTimeout(1200);
  if (lastOp().act !== 'redo' || lastOp().i !== 1) errs.push('redo not sent: ' + JSON.stringify(lastOp()));
  await p.click('#fnstop'); await p.waitForTimeout(1200);
  if (lastOp().act !== 'stop') errs.push('stop not sent');
  // the phone's mic
  await p.click('#fngo-p'); await p.waitForTimeout(1200);
  if (!(await p.$('#fnrec'))) errs.push('no «سجّل» on the phone way');
  await p.click('#fnrec'); await p.waitForTimeout(6500);
  if (nm.takes.length !== 1) errs.push('the phone take was not sent: ' + nm.takes.length);
  else { const u = nm.takes[0].ulaw || ''; if (u.length < 50000 || u.length > 56000) errs.push('a take = 2.5 s of mu-law (b64 ' + u.length + ')'); if (nm.takes[0].i !== 0) errs.push('the take is for step 0'); }
  if (posted.some((x) => /farida_name|ulaw/.test(x))) errs.push('a take went to ntfy');
  await p.click('#fnstop'); await p.waitForTimeout(1000);
  // the model: numbers; the switch only once the shadow is good
  nm.model = { v: 7, at: Math.floor(Date.now() / 1000), rep: { ta: .93, fa: 0, fa_h: 0, neg_min: 12.5 } };
  nm.shadow = { v: 7, pos: 3, neg: 10, pos_mid: 90, neg_top: 30, caught: 3, false: 0, missed: 0, woke: 0 };
  await p.evaluate(() => document.querySelectorAll('.fname').forEach((e) => e.closest('div:not(.fname)').remove()));
  await p.waitForTimeout(500); await p.click('#fname'); await p.waitForTimeout(1500);
  t = await p.$eval('.fname', (e) => e.innerText);
  if (!/٩٣٪/.test(t)) errs.push('the held-out numbers are missing: ' + t.slice(0, 300));
  if (await p.$('#fnsw')) errs.push('the switch showed before the numbers were good');
  nm.shadow = { v: 7, pos: 8, neg: 40, pos_mid: 92, neg_top: 31, caught: 8, false: 0, missed: 0, woke: 0 };
  await p.evaluate(() => document.querySelectorAll('.fname').forEach((e) => e.closest('div:not(.fname)').remove()));
  await p.waitForTimeout(500); await p.click('#fname'); await p.waitForTimeout(1500);
  if (!(await p.$('#fnsw'))) errs.push('no switch with good numbers');
  else { await p.click('#fnsw'); await p.waitForTimeout(1800);
    const tu = cmds.map((c) => JSON.parse(c.command)).filter((c) => c.op === 'farida_tune').pop();
    if (!tu || tu.tune.namem !== true) errs.push('the switch did not send namem'); }
  await p.screenshot({ path: require('os').tmpdir() + '/cc-farida-name.png' });
  await b.close();
  console.log(errs.length ? errs.join('\n') : 'no errors');
})();
