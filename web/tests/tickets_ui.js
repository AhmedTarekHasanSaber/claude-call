// Dec 28 «البلاغات»: everything he tells her gets a number (farida_tickets): the counts with their words and colours, the list, a new one
// (fix / new, one rid per press), «لسه ما اتصلحش» on a done one (asks first)
const { chromium } = require('playwright'); const F = require('./ftile.js'); const crypto = require('crypto');
const KEY = 'cd'.repeat(24);
const JPG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const cmds = [], posted = [], outs = [], places = [], tks = [];
  const tl = [{ n: 2, k: 'fix', t: 'بترد وانا بكلم حد', st: 'doing', at: Date.now() / 1000 - 3600, upd: Date.now() / 1000 - 600, times: 3 },
    { n: 1, k: 'new', t: 'تقول النكت بصوت مختلف', st: 'done', at: Date.now() / 1000 - 86400, upd: Date.now() / 1000 - 7200, times: 1, v: 149, how: 'صوت جديد للنكت' }];
  let pl = [{ id: 'home', name: 'البيت', have: true, on: true, own: true, in: 'بابا وصل البيت', out: 'بابا مشي من البيت',
      arrive: { on: true, text: '', auto: 'بابا وصل البيت' }, leave: { on: false, text: 'بابا خرج', auto: 'بابا مشي من البيت' } },
    { id: 'work', name: 'الشغل', have: false, on: false, own: true, in: '', out: '' },
    { id: 'p1ab', name: 'النادي', have: true, on: true, own: false, in: 'بابا وصل النادي', out: 'بابا مشي من النادي' }];
  let pics = [{ k: 'a', img: JPG, at: 1766300000, pct: 12, like: 'سامي تجربة' }, { k: 'b', img: JPG, at: 1766310000, pct: 35, like: '' }, { k: 'c', img: JPG, at: 1766320000, pct: 92, like: '' }, { k: 'd', img: JPG, at: 1766330000, pct: null, like: '' }];
  const people = [{ id: 'p1', name: 'ليان تجربة', role: 'family', pics: 3, icon: JPG.repeat(1), seen_at: Date.now() / 1000 - 60, notes: 1 },
    { id: 'p2', name: 'سامي تجربة', role: 'guest', pics: 1, seen_at: Date.now() / 1000 - 60, notes: 0 }];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.exposeFunction('nasLan', (url, body) => {
    const u = new URL(url), now = Date.now() / 1000;
    const sig = (id, ts, t) => crypto.createHmac('sha256', KEY).update(`${id}|${ts}|${t}`).digest('hex');
    if (u.pathname === '/cc/ping') return [200, JSON.stringify({ ok: true, agent: 'abc1234', t: now, via: 'lan' })];
    if (u.pathname.startsWith('/cc/out/')) {
      const topic = u.pathname.split('/')[3], q = u.searchParams;
      if (sig(q.get('id'), q.get('ts'), 'out:' + topic) !== q.get('sig')) return [403, '{}'];
      return [200, JSON.stringify({ t: now, items: topic === 'st' ? outs.slice(-12) : [], via: 'lan' })];
    }
    if (u.pathname === '/cc/in/cmd') {
      const o = JSON.parse(body); if (sig(o.id, o.ts, o.command) !== o.sig) return [403, '{}']; cmds.push(o);
      const last = o, lc = JSON.parse(o.command);
      let m = { id: last && last.id, kind: 'devices', state: { problems: [] } };
      if (/^farida_ticket/.test(lc.op || '')) { tks.push(lc); let res;
        if (lc.op === 'farida_ticket_add') { const old = tl.find((x) => x.rid === lc.rid); if (old) res = '✓ رقم ' + old.n; else { const n = tl.length + 1; tl.unshift({ n, k: lc.k, t: lc.text, st: 'new', at: Date.now() / 1000, upd: Date.now() / 1000, times: 1, rid: lc.rid }); res = '✓ رقم ' + n; } }
        if (lc.op === 'farida_ticket_back') { const x = tl.find((y) => y.n === lc.n); x.st = 'new'; x.back = (x.back || 0) + 1; res = '✓ اتفتح تاني'; }
        const n = { new: 0, doing: 0, done: 0, no: 0 }; tl.forEach((x) => n[x.st]++);
        m = { id: last.id, kind: 'devices', farida_tickets: { at: Date.now() / 1000, n, words: { new: 'وصل', doing: 'بيتصلّح', done: 'خلص', no: 'مش هيتعمل' }, l: tl }, ...(res ? { result: res } : {}) }; }
      if (lc.op === 'farida_places') { places.push(lc);
        if (lc.set && !lc.set.id) pl.push({ id: 'pz', name: lc.set.name, have: true, on: true, own: false, in: 'بابا وصل ' + lc.set.name, out: 'بابا مشي من ' + lc.set.name });
        if (lc.set && lc.set.id) { const x = pl.find((y) => y.id === lc.set.id); if (lc.set.name) x.name = lc.set.name; if (lc.set.link || lc.set.la) x.have = true;
          for (const k of ['arrive', 'leave']) { if (!x[k]) x[k] = { on: x.on, text: '', auto: k === 'arrive' ? x.in : x.out };
            if ((k + '_on') in lc.set) x[k].on = lc.set[k + '_on']; if ((k + '_text') in lc.set) x[k].text = lc.set[k + '_text']; } }
        if (lc.del) pl = pl.filter((y) => y.id !== lc.del);
        m = { id: last.id, kind: 'devices', farida_places: pl, ...(lc.set || lc.del ? { result: '✓ اتحفظ' } : {}) }; }
      if (lc.op === 'farida_people') m = { id: last.id, kind: 'devices', farida_people: people };
      if (lc.op === 'farida_learn') { if (lc.name) people.push({ id: 'p9', name: lc.name, role: lc.role, pics: 0, notes: 0, who: lc.who, how: lc.how });
        m = { id: last.id, kind: 'devices', result: '✓ فريدة مستنية ' + (lc.name || 'ليان تجربة') + ' يقف قدامها (٣ دقايق)', farida_people: people }; }
      if (lc.op === 'farida_pic_move') { pics = pics.filter((x) => x.k !== lc.k); m = { id: last.id, kind: 'devices', result: '✓ الصورة اتنقلت، وفريدة هتعرفه صح', farida_pics: { id: lc.id, pics } }; }
      if (lc.op === 'farida_pics') m = { id: last.id, kind: 'devices', farida_pics: { id: lc.id, pics } };
      if (lc.op === 'farida_pic_del') { pics = pics.filter((x) => x.k !== lc.k); m = { id: last.id, kind: 'devices', result: '✓ فريدة شالت الصورة دي', farida_pics: { id: lc.id, pics } }; }
      outs.push({ t: now, m }); return [200, '{"ok":true}'];
    }
    return [404, '{}'];
  });
  await p.exposeFunction('ntfyPost', (u, body) => { posted.push(u + ' ' + body); });
  await p.addInitScript(([KEY]) => {
    localStorage.setItem('homeSecret', KEY); localStorage.setItem('lanBase', 'http://10.0.0.5:8973');
    const of = window.fetch.bind(window);
    window.fetch = (u, o) => { u = String(u); if (u.includes('ntfy.sh')) { if (o && o.method === 'POST') window.ntfyPost(u, String(o.body || '')); return Promise.resolve(new Response('')); }
      if (u.includes('generativelanguage')) return Promise.resolve(new Response('{"models":[]}')); return of(u, o); };
    window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then(([c, t]) => window.__lanCb(id, c, t))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل ✅', placeAlways: false, placeShare: true, installer: 'com.android.vending', versionCode: 49, uiVersion: 1, queue: 0, hasGeminiKey: true })
      : k === 'getGeminiKey' ? () => '' : k === 'getLanBase' ? () => ''
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' ? () => '' : k === 'isAirplane' ? () => false
      : k === 'askPlaceAlways' ? () => { window.__askedAlways = 1; } : k === 'setPlaceShare' ? (v) => { window.__share = v; }
      : k === 'lastPlace' ? () => JSON.stringify({ la: 30.0987654, lo: 31.2345678, acc: 20, age: 5 }) : k === 'getQuestion' ? () => '' : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, [KEY]);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  await p.click('.nav [data-t=farida]'); await p.waitForTimeout(800);
  const last = () => { const f = cmds.map((c) => JSON.parse(c.command)).filter((c) => /^farida_/.test(c.op || '')); return f[f.length - 1] || {}; };
  await p.click('.nav [data-t=farida]'); await p.waitForTimeout(800);
  await p.click('.ftile[data-t=tickets]'); await p.waitForSelector('.ftickets .ftkrow', { timeout: 20000 }).catch(() => {});
  if ((await p.$$('.ftickets .ftkrow')).length !== 2) errs.push('rows: ' + (await p.$$('.ftickets .ftkrow')).length);
  const pills = await p.$$eval('#ftkn .ftkpill', (e) => e.map((x) => x.textContent.trim()));
  if (pills.join('|') !== 'وصل 0|بيتصلّح 1|خلص 1|مش هيتعمل 0') errs.push('counts: ' + pills.join('|'));
  if (await p.$('.ftkrow[data-n="2"] [data-back]') || !(await p.$('.ftkrow[data-n="1"] [data-back]'))) errs.push('«لسه ما اتصلحش» only on a done one');
  if (!/149/.test(await p.$eval('.ftkrow[data-n="1"]', (e) => e.textContent))) errs.push('no build number on the done one');
  const lt = () => tks[tks.length - 1] || {};
  await p.click('#ftkfix'); await p.waitForTimeout(400); if (lt().op === 'farida_ticket_add') errs.push('an empty one was sent');
  await p.fill('#ftktext', 'الصوت بيقطع'); await p.click('#ftkfix'); await p.waitForTimeout(1500);
  if (lt().op !== 'farida_ticket_add' || lt().k !== 'fix' || lt().text !== 'الصوت بيقطع' || !lt().rid) errs.push('add: ' + JSON.stringify(lt()));
  if (!/رقم 3/.test(await p.$eval('#ftkst', (e) => e.textContent))) errs.push('the number is not said');
  if ((await p.$$('.ftickets .ftkrow')).length !== 3 || await p.$eval('#ftktext', (e) => e.value)) errs.push('the new one is not listed / the box not emptied');
  await p.fill('#ftktext', 'فكرة'); await p.click('#ftknew'); await p.waitForTimeout(1500);
  if (lt().k !== 'new') errs.push('a new idea: ' + JSON.stringify(lt()));
  p.once('dialog', (d) => d.dismiss()); await p.click('.ftkrow[data-n="1"] [data-back]'); await p.waitForTimeout(400);
  if (lt().op === 'farida_ticket_back') errs.push('a cancelled «back» still went');
  p.once('dialog', (d) => d.accept()); await p.click('.ftkrow[data-n="1"] [data-back]'); await p.waitForTimeout(1500);
  if (lt().op !== 'farida_ticket_back' || lt().n !== 1) errs.push('back: ' + JSON.stringify(lt()));
  if (!(await p.$('.ftkrow[data-n="1"] .tkback'))) errs.push('«رجع تاني» does not show');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-tickets.png'), fullPage: true });
  // the call's tool: the number only from the house's result, never guessed
  const r = await p.evaluate(() => { const FV = window.FaridaVoice; return { tool: !!FV.DIAL_TOOLS[0].functionDeclarations.find((t) => t.name === "farida_report"),
    yes: FV.reportResult("✓ رقم 12"), none: FV.reportResult("✓ وصل"), off: FV.reportResult(false) }; });
  if (!r.tool) errs.push('no farida_report tool in the call');
  if (!/12/.test(r.yes) || /\d/.test(r.none) || /\d/.test(r.off)) errs.push('report answers: ' + JSON.stringify(r));
  // Dec 29: the phone tells the house its build and who installed it, once an opening
  await p.waitForTimeout(3000);
  const aw = cmds.map((o) => JSON.parse(o.command)).filter((c) => c.op === 'phone_app');
  if (aw.length !== 1 || !aw[0].vc || aw[0].inst !== 'com.android.vending') errs.push('phone_app: ' + JSON.stringify(aw));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
