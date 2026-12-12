// On the home Wi-Fi with internet: the house is used first (he asked, Dec 12): the heartbeat and a devices command go
// to the NAS over the Wi-Fi, nothing is posted to ntfy, and no «no internet» pill or house-message sheet shows.
const { chromium } = require('playwright'); const crypto = require('crypto');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  const KEY = 'cd'.repeat(24), lan = [], posted = [];
  await p.exposeFunction('nasLan', (url, body) => {
    const u = new URL(url), now = Date.now() / 1000; lan.push(u.pathname);
    const sig = (id, ts, t) => crypto.createHmac('sha256', KEY).update(`${id}|${ts}|${t}`).digest('hex');
    if (u.pathname.startsWith('/cc/out/')) {
      const topic = u.pathname.split('/')[3], q = u.searchParams;
      if (sig(q.get('id'), q.get('ts'), 'out:' + topic) !== q.get('sig')) return [403, '{}'];
      const items = topic === 'hb' ? [{ t: now, m: { t: now - 30, agent: 'abc1234', problems: [], today_mb: 900, month_mb: 5000, net_on: 7, netq: { at: now - 30, ping: 20 } } }]
        : topic === 'q' ? [{ t: now, m: { id: 'h-rep-9', question: 'x', kind: 'report' } }]
        : topic === 'st' ? (globalThis.lastCmd ? [{ t: now, m: { id: globalThis.lastCmd, kind: 'devices', state: { speaker: true, cats: [], tags: [], cams: [], hosts: {}, power: { cuts: [] }, problems: [], tv: 'on', yasmina: {} } } }] : []) : [];
      return [200, JSON.stringify({ t: now, items })];
    }
    const o = JSON.parse(body); if (sig(o.id, o.ts, o.command) !== o.sig) return [403, '{}'];
    globalThis.lastCmd = o.id; return [200, '{"ok":true}'];
  });
  await p.exposeFunction('ntfyPost', (u) => { posted.push(u); });
  await p.addInitScript((KEY) => {
    localStorage.setItem('homeSecret', KEY); localStorage.setItem('lanBase', 'http://10.0.0.5:8973');
    const of = window.fetch.bind(window);
    window.fetch = (u, o) => { u = String(u); if (u.includes('ntfy.sh')) { if (o && o.method === 'POST') window.ntfyPost(u); return Promise.resolve(new Response('')); } return of(u, o); };
    window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then(([c, t]) => window.__lanCb(id, c, t))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل ✅', versionCode: 34, uiVersion: 1, queue: 0, hasGeminiKey: false })
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' ? () => '' : k === 'isAirplane' ? () => false
      : k === 'getQuestion' ? () => '' : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, KEY);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(4000);
  if (!lan.includes('/cc/out/hb')) errs.push('heartbeat not from the NAS: ' + lan.join(','));
  await p.evaluate(() => (document.querySelector('.nav [data-t=settings]').click(), document.querySelector('#devs').click())); await p.waitForTimeout(3000);
  if (!lan.includes('/cc/in/cmd')) errs.push('command not sent over the Wi-Fi');
  if (posted.length) errs.push('posted to ntfy: ' + posted.join(','));
  if (!(await p.$('.dtile'))) errs.push('devices page did not load from the NAS');
  if (await p.$('#lanpill')) errs.push('«no internet» pill shown with internet');
  if (await p.$('#lanq')) errs.push('house message sheet shown with internet (the phone rings those itself)');
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
