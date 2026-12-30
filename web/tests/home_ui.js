// Dec 30 (his rules 1-2, «على واي فاي البيت … local … never Tailscale / the cloud»): when the app says it is on the house Wi-Fi
// (getState().home), the page reads the heartbeat and sends commands through the LAN door ONLY, even when the house is slow
// (a first command that fails is tried again there, never on ntfy), and never asks ntfy.
const { chromium } = require('playwright'); const crypto = require('crypto');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = [], ntfy = [], lan = []; p.on('pageerror', e => errs.push(e.message));
  const KEY = 'ab'.repeat(24); let fails = 1;
  await p.exposeFunction('nasLan', (url, body) => {
    const u = new URL(url), now = Date.now() / 1000; lan.push(u.pathname);
    const sig = (id, ts, t) => crypto.createHmac('sha256', KEY).update(`${id}|${ts}|${t}`).digest('hex');
    if (u.pathname === '/cc/ping') return [200, JSON.stringify({ ok: true, agent: 'abc1234', t: now, via: 'lan' })];
    if (u.pathname.startsWith('/cc/out/')) {
      const topic = u.pathname.split('/')[3];
      const items = topic === 'hb' ? [{ t: now, m: { t: now - 30, agent: 'abc1234', problems: [], today_mb: 900, month_mb: 5000, net_on: 7 } }] : [];
      return [200, JSON.stringify({ t: now, items })];
    }
    if (u.pathname === '/cc/in/cmd') { if (fails-- > 0) return [0, '']; const o = JSON.parse(body); if (sig(o.id, o.ts, o.command) !== o.sig) return [403, '{}']; globalThis.gotCmd = o.id; return [200, '{"ok":true}']; }
    return [200, '{}'];
  });
  await p.exposeFunction('sawNtfy', (u) => ntfy.push(u));
  await p.addInitScript((KEY) => {
    localStorage.setItem('homeSecret', KEY); localStorage.setItem('lanBase', 'http://10.0.0.5:8973');
    const of = window.fetch.bind(window);
    window.fetch = (u, o) => { if (String(u).includes('ntfy.sh')) { window.sawNtfy(String(u)); return Promise.resolve(new Response('', { status: 200 })); } return of(u, o); };
    window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then(([c, t]) => window.__lanCb(id, c, t))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'ok', versionCode: 165, uiVersion: 1, queue: 0, home: true })
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' ? () => '' : k === 'isAirplane' ? () => false
      : k === 'getQuestion' ? () => '' : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, KEY);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(5000);
  if (!lan.includes('/cc/out/hb')) errs.push('heartbeat not read on the LAN: ' + lan.join(','));
  await p.click('.nav [data-t=net]').catch(() => {}); await p.waitForTimeout(4000);
  if (!lan.includes('/cc/in/cmd')) errs.push('no command went to the LAN door');
  else if (!(await p.evaluate(() => 0)) && lan.filter((x) => x === '/cc/in/cmd').length < 2) errs.push('a failed command was not tried again on the LAN');
  const out = ntfy.filter((u) => !/-diag/.test(u));
  if (out.length) errs.push('went to ntfy at home: ' + out.slice(0, 3).join(' | '));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
