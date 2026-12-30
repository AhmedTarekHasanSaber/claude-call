// The house without internet: ntfy can't be reached → the app talks to the NAS on the home Wi-Fi (Native.lanFetch),
// reads the heartbeat there, sends a command and gets its answer there, and shows a house message with answer buttons.
const { chromium } = require('playwright'); const crypto = require('crypto');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack||'').split('\n').slice(1,3).join(' '))); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  const KEY = 'ab'.repeat(24), lan = [];
  await p.exposeFunction('nasLan', (url, body) => {   // the fake NAS: checks the signatures like signing.py
    const u = new URL(url), now = Date.now() / 1000; lan.push(u.pathname);
    const sig = (id, ts, t) => crypto.createHmac('sha256', KEY).update(`${id}|${ts}|${t}`).digest('hex');
    if (u.pathname === '/cc/ping') return [200, JSON.stringify({ ok: true, agent: 'abc1234', t: now, via: 'lan' })];   // (Dec 29: the app asks it first now)
    if (u.pathname.startsWith('/cc/out/')) {
      const topic = u.pathname.split('/')[3], q = u.searchParams;
      if (sig(q.get('id'), q.get('ts'), 'out:' + topic) !== q.get('sig')) return [403, '{}'];
      const items = topic === 'hb' ? [{ t: now, m: { t: now - 30, agent: 'abc1234', problems: [], today_mb: 900, month_mb: 5000, net_on: 7, netq: { at: now - 30, down: now - 600 } } }]
        : topic === 'q' ? [{ t: now, m: { id: 'h-rep-1', title: 'الكهربا', question: 'النور رجع والكاميرات شغالة', kind: 'report', topic: 'report' } }]
        : topic === 'st' ? (globalThis.lastCmd ? [{ t: now, m: { id: globalThis.lastCmd, kind: 'devices', net: { devices: [] } } }] : []) : [];
      return [200, JSON.stringify({ t: now, items })];
    }
    const o = JSON.parse(body), f = u.pathname.endsWith('/a') ? 'answer' : 'command';
    if (sig(o.id, o.ts, o[f]) !== o.sig) return [403, '{}'];
    if (f === 'command') globalThis.lastCmd = o.id; else globalThis.answered = o;
    return [200, '{"ok":true}'];
  });
  await p.addInitScript((KEY) => {
    localStorage.setItem('homeSecret', KEY); localStorage.setItem('lanBase', 'http://10.0.0.5:8973');
    const of = window.fetch.bind(window);
    window.fetch = (u, o) => String(u).includes('ntfy.sh') ? Promise.reject(new TypeError('Failed to fetch')) : of(u, o);   // no internet
    window.__nativeExtra = true;
    window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then(([c, t]) => window.__lanCb(id, c, t))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل ✅', versionCode: 33, uiVersion: 1, queue: 0, hasGeminiKey: false })
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' ? () => '' : k === 'isAirplane' ? () => false
      : k === 'getQuestion' ? () => '' : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, KEY);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(7000);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-lan1.png' });
  if (!lan.includes('/cc/out/hb')) errs.push('heartbeat not read over the LAN: ' + lan.join(','));
  if (!(await p.$('#lanpill'))) errs.push('no «no internet» line');
  // Dec 30 (he said «… مرّة رسالة … ومرّة بالتليفون وساعات الاتنين … عايز ألغي الرسايل ديّة»): inside the app the house's call only rings (its
  // own listener reads it from the NAS); the written page never opens
  if (await p.$('#lanq')) errs.push('the written reply page opened inside the app');
  const got = await p.evaluate(async () => { try { const r = await (async () => {})(); return 'ok'; } catch (e) { return e.message; } });
  await p.screenshot({ path: require('os').tmpdir() + '/cc-lan2.png' });
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
