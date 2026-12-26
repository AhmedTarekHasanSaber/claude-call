// Dec 26 (he asked): an event's «شخص مش معروف» has a «+»; a tap (not the event's own tap: nothing goes to the TV) shows
// the face (cam_stranger, the home Wi-Fi, signed) and he names it (cam_stranger_name) or says «مش مهم»; no errors.
const { chromium } = require('playwright'); const crypto = require('crypto');
const KEY = 'cd'.repeat(24);
const JPG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const cmds = [], posted = [], outs = [];
  const now0 = Date.now() / 1000;
  const clips = [{ name: 'mix-a.mp4', t: now0 - 600, dur: 70, cams: ['Cam2', 'Cam3'], mix: true, night: false, strangers: 1, sids: ['s1'] },
    { name: 'mix-b.mp4', t: now0 - 1200, dur: 60, cams: ['Cam2', 'Cam3'], mix: true, night: false, strangers: 1, sids: ['s2'] },
    { name: 'mix-c.mp4', t: now0 - 1800, dur: 60, cams: ['Cam2', 'Cam3'], mix: true, night: false, who: ['ليان تجربة'] }];
  const state = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [], tv: 'on', live: false, yasmina: {}, hosts: {}, clips, problems: [], tvq: { now: '', queue: [], done: {} } };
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
      let m = { id: last && last.id, kind: 'devices', state };
      if (lc.op === 'farida_people') m = { id: last.id, kind: 'devices', farida_people: people };
      if (lc.op === 'cam_stranger') m = { id: last.id, kind: 'devices', stranger: { sid: lc.sid, t: now - 600, pic: JPG, n: 2 } };
      if (lc.op === 'cam_stranger_name') { clips.forEach((c) => { if (c.sids) c.sids = c.sids.filter((x) => x !== lc.sid); }); m = { id: last.id, kind: 'devices', result: '✓ الكاميرات هتعرفه المرة الجاية' }; }
      if (lc.op === 'cam_stranger_forget') { clips.forEach((c) => { if (c.sids) c.sids = c.sids.filter((x) => x !== lc.sid); }); m = { id: last.id, kind: 'devices', result: '✓ مش هسألك عنه تاني' }; }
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
  const ops = () => cmds.map((c) => JSON.parse(c.command));
  const last = () => { const f = ops().filter((c) => /^cam_stranger/.test(c.op || '')); return f[f.length - 1] || {}; };
  await p.click('#cm_clips'); await p.waitForSelector('.clview .clstr', { timeout: 20000 }).catch(() => errs.push('no «+» beside «شخص مش معروف»'));
  if (await p.$('[data-clip="mix-c.mp4"] .clstr')) errs.push('a «+» on an event with nobody unknown');
  await p.click('[data-clip="mix-a.mp4"] .clstr'); await p.waitForSelector('.stview img', { timeout: 20000 }).catch(() => errs.push('the face does not show'));
  if (last().op !== 'cam_stranger' || last().sid !== 's1') errs.push('asked: ' + JSON.stringify(last()));
  if (ops().some((c) => c.what === 'clip_tv')) errs.push('the tap on «+» sent the event to the TV');
  if (!/ظهر في 2 أحداث/.test(await p.$eval('.stview', (e) => e.textContent))) errs.push('no «seen in N events»');
  await p.waitForTimeout(700); await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-stranger.png') });
  await p.fill('.stname', 'ليان تجربة'); await p.click('#stsave'); await p.waitForTimeout(1500);
  if (last().op !== 'cam_stranger_name' || last().id !== 'p1' || last().sid !== 's1') errs.push('named: ' + JSON.stringify(last()));
  if (await p.$('.stview')) errs.push('the face sheet stayed open');
  if (await p.$('[data-clip="mix-a.mp4"] .clstr')) errs.push('the named one still has its «+»');
  await p.click('[data-clip="mix-b.mp4"] .clstr'); await p.waitForSelector('.stview #stno', { timeout: 20000 }).catch(() => {});
  await p.fill('.stname', 'عمر تجربة'); await p.click('#stsave'); await p.waitForTimeout(1500);
  if (last().op !== 'cam_stranger_name' || last().name !== 'عمر تجربة' || last().id) errs.push('new name: ' + JSON.stringify(last()));
  if (posted.some((x) => /stranger|عمر|ليان/.test(x))) errs.push('a face or a name went out over ntfy');
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no errors'); await b.close(); process.exit(errs.length ? 1 : 0);
})();
