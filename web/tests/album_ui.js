// «وشوش من الألبوم» (Dec 22, he chose «ابدأ بصور الألبوم»): the cameras tab opens the album's groups (album_faces, the
// home Wi-Fi, signed); a group says yes to the NAS's guess, takes a new name (album_name {k, name}), hides; no errors.
const { chromium } = require('playwright'); const crypto = require('crypto');
const KEY = 'cd'.repeat(24);
const JPG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const cmds = [], posted = [], outs = [];
  let album = { on: true, total: 8000, done: 400, faces: 912, at: 0, night: '01:00–06:00', groups: [
    { k: 'g1', n: 40, photos: 31, id: '', name: '', auto: 'p1', auto_name: 'ليان تجربة', hidden: false, icon: JPG },
    { k: 'g2', n: 12, photos: 9, id: '', name: '', auto: '', auto_name: '', hidden: false, icon: '' }] };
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
      if (lc.op === 'album_faces') m = { id: last.id, kind: 'devices', album };
      if (lc.op === 'album_name') { const g = album.groups.find((x) => x.k === lc.k); const p = lc.id ? people.find((x) => x.id === lc.id) : { id: 'p9', name: lc.name };
        if (lc.name) people.push({ id: 'p9', name: lc.name, role: 'guest', pics: 0, notes: 0 }); Object.assign(g, { id: p.id, name: p.name, auto: '', auto_name: '' });
        m = { id: last.id, kind: 'devices', result: '✓ الكاميرات هتعرفه', album }; }
      if (lc.op === 'album_hide') { album.groups.find((x) => x.k === lc.k).hidden = !!lc.on; m = { id: last.id, kind: 'devices', result: '✓ مش هيظهر تاني', album }; }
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
  await p.click('.nav [data-t=cams]'); await p.waitForTimeout(800);
  const last = () => { const f = cmds.map((c) => JSON.parse(c.command)).filter((c) => /^album_/.test(c.op || '')); return f[f.length - 1] || {}; };
  await p.click('#cm_album'); await p.waitForSelector('.albview [data-ag]', { timeout: 20000 }).catch(() => {});
  if (last().op !== 'album_faces') errs.push('no album_faces asked: ' + JSON.stringify(last()));
  const txt = async () => p.$eval('.albview', (e) => e.textContent);
  if (!/ليان تجربة؟/.test(await txt()) || !/مين ده؟/.test(await txt())) errs.push('the groups do not show their guess / «مين ده؟»');
  if (!/400 من 8000/.test(await txt())) errs.push('no progress line');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-album.png') });
  await p.click('[data-ag=g1]'); await p.waitForTimeout(400); await p.click('[data-ayes]'); await p.waitForTimeout(1500);
  if (last().op !== 'album_name' || last().k !== 'g1' || last().id !== 'p1') errs.push('yes: ' + JSON.stringify(last()));
  if (!/ليان تجربة/.test(await p.$eval('[data-ag=g1]', (e) => e.textContent)) || /؟/.test(await p.$eval('[data-ag=g1]', (e) => e.textContent))) errs.push('the named group still asks');
  await p.click('[data-ag=g2]'); await p.waitForTimeout(400); await p.fill('.albname', 'عمر تجربة'); await p.click('[data-asave]'); await p.waitForTimeout(1500);
  if (last().op !== 'album_name' || last().name !== 'عمر تجربة' || last().id) errs.push('new name: ' + JSON.stringify(last()));
  await p.click('[data-ag=g2]'); await p.waitForTimeout(400); await p.click('[data-ahide]'); await p.waitForTimeout(1500);
  if (last().op !== 'album_hide' || last().on !== true) errs.push('hide: ' + JSON.stringify(last()));
  if (!/مخفيين/.test(await txt())) errs.push('no hidden section');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-album2.png') });
  await p.click('#albx'); await p.waitForTimeout(500);
  if (await p.$('.albview') || !(await p.$('.nav [data-t=cams].on'))) errs.push('«تمام» did not land on the cameras tab');
  if (posted.some((x) => /album|عمر/.test(x))) errs.push('album names went out over ntfy');
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors'); await b.close(); process.exit(errs.length ? 1 : 0);
})();
