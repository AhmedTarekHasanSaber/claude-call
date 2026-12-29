// Dec 28 («حطلي تحت كل صوره نسبه تعرف فريده منها عالشخصيه كام فالميه و رتبهم من النسب الاقل للاعلي»): pct under each picture, «شبه فلان»
// when it looks more like someone else, the house's order kept (lowest first), a line in the big view; none without pct (farida_pics_ui.js)
const { chromium } = require('playwright'); const F = require('./ftile.js'); const crypto = require('crypto');
const KEY = 'cd'.repeat(24);
const JPG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const cmds = [], posted = [], outs = [];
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
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل ✅', versionCode: 44, uiVersion: 1, queue: 0, hasGeminiKey: true })
      : k === 'getGeminiKey' ? () => '' : k === 'getLanBase' ? () => ''
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' ? () => '' : k === 'isAirplane' ? () => false
      : k === 'getQuestion' ? () => '' : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, [KEY]);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  await p.click('.nav [data-t=farida]'); await p.waitForTimeout(800);
  const last = () => { const f = cmds.map((c) => JSON.parse(c.command)).filter((c) => /^farida_/.test(c.op || '')); return f[f.length - 1] || {}; };
  await p.click('.ftile[data-t=people]'); await p.waitForTimeout(1500);
  await p.click('#fppl .fpface[data-fid=p1]'); await p.waitForSelector('.fpics .fpth', { timeout: 20000 }).catch(() => {});
  const tags = await p.$$eval('.fpics .fpth', (bs) => bs.map((b) => (b.querySelector('.fppct') || {}).textContent || ''));
  if (tags.join('|') !== 'شبه سامي تجربة|35%|92%|') errs.push('tags: ' + tags.join('|'));
  const cls = await p.$$eval('.fpics .fppct', (e) => e.map((x) => x.className).join('|'));
  if (cls !== 'fppct warn|fppct warn|fppct ok') errs.push('colours: ' + cls);
  if (!/كام في المية/.test(await p.$eval('#fpxst', (e) => e.textContent))) errs.push('no line that explains the number');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-pcts.png') });
  await p.click('.fpics .fpth[data-i="0"]'); await p.waitForTimeout(800);
  const w = await p.$eval('#fpbw', (e) => e.textContent);
  if (!/12%/.test(w) || !/شبه سامي تجربة أكتر/.test(w)) errs.push('big view line: ' + w);
  p.once('dialog', (d) => d.accept()); await p.click('#fpbdel'); await p.waitForTimeout(400);
  const w2 = await p.$eval('#fpbw', (e) => e.textContent);
  if (!/35%/.test(w2)) errs.push('after a delete the next one (in the same order) is not shown: ' + w2);
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
