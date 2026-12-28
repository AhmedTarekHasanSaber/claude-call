// Dec 28 (he said «كل الapplication يبقى الinstallation بتاعها من جواها على طول»): the «new version» card installs from inside the app
// (native.checkUpdate), never opens a link to a file
const { chromium } = require('playwright'); const crypto = require('crypto');
const KEY = 'cd'.repeat(24);
const JPG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const cmds = [], posted = [], outs = [], places = [];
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
      if (u.includes('dist/version.json')) return Promise.resolve(new Response(JSON.stringify({ versionCode: 99, apk: 'https://example.invalid/x.apk', notes: 'تجربة' })));
      if (u.includes('generativelanguage')) return Promise.resolve(new Response('{"models":[]}')); return of(u, o); };
    window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then(([c, t]) => window.__lanCb(id, c, t))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل ✅', placeAlways: false, placeShare: true, versionCode: 49, uiVersion: 1, queue: 0, hasGeminiKey: true })
      : k === 'getGeminiKey' ? () => '' : k === 'getLanBase' ? () => ''
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' ? () => '' : k === 'isAirplane' ? () => false
      : k === 'checkUpdate' ? () => { window.__upd = (window.__upd || 0) + 1; } : k === 'openUrl' ? (u) => { window.__opened = u; }
      : k === 'askPlaceAlways' ? () => { window.__askedAlways = 1; } : k === 'setPlaceShare' ? (v) => { window.__share = v; }
      : k === 'lastPlace' ? () => JSON.stringify({ la: 30.0987654, lo: 31.2345678, acc: 20, age: 5 }) : k === 'getQuestion' ? () => '' : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, [KEY]);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  await p.waitForSelector('#getapk', { timeout: 15000 }).catch(() => errs.push('no new-version card'));
  if (!/بيثبّته من جواه/.test(await p.$eval('#updbanner', (e) => e.textContent).catch(() => ''))) errs.push('the card does not say it installs from inside');
  await p.click('#getapk').catch(() => {}); await p.waitForTimeout(300);
  if (!(await p.evaluate(() => window.__upd))) errs.push('the card did not ask the app to update');
  if (await p.evaluate(() => window.__opened)) errs.push('the card opened a link');
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
