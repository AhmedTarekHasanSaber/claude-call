// Dec 19: «الـ NAS مش بيرد · آخر إشارة من 16 ساعة» + a red dot while the NAS was fine. The NAS keeps its heartbeat off
// ntfy while the phone's listener reads /cc/out/q, so the page has only its own copy when its /cc/out/hb read fails.
// Any answer from the NAS proves it alive; the banner and the red dot only for a NAS that really answers nothing.
const { chromium } = require('playwright'); const crypto = require('crypto');
(async () => {
  const errs = [], KEY = 'ef'.repeat(24);
  const open = async (dead) => {
    const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 412, height: 915 }, timezoneId: 'Africa/Cairo' })).newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.exposeFunction('nasLan', (url, body) => {
      const u = new URL(url), now = Date.now() / 1000;
      if (dead || u.pathname === '/cc/out/hb') return null;            // this read never comes back
      if (u.pathname === '/cc/ping') return [200, JSON.stringify({ ok: true, t: now, via: 'lan' })];
      if (u.pathname.startsWith('/cc/out/')) { const q = u.searchParams, sig = crypto.createHmac('sha256', KEY).update(`${q.get('id')}|${q.get('ts')}|out:${u.pathname.split('/')[3]}`).digest('hex');
        return sig === q.get('sig') ? [200, JSON.stringify({ t: now, items: [], via: 'lan' })] : [403, '{}']; }
      return [200, '{"ok":true,"via":"lan"}'];
    });
    await p.addInitScript((KEY) => {
      if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', 1); const now = Date.now() / 1000;
      localStorage.setItem('homeSecret', KEY); localStorage.setItem('lanBase', 'http://192.168.1.10:8973'); localStorage.setItem('newSeen', '999');
      localStorage.setItem('houseHB', JSON.stringify({ t: now - 16 * 3600, wd: true, problems: [], today_mb: 900 }));
      const of = window.fetch.bind(window); window.fetch = (u, o) => String(u).includes('ntfy.sh') ? Promise.resolve(new Response('')) : of(u, o);   // -hb: nothing in 35 min
      window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then((r) => r && window.__lanCb(id, r[0], r[1]))
        : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: '✅', versionCode: 42, uiVersion: 1 })
        : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' || k === 'getQuestion' ? () => '' : k === 'isAirplane' ? () => false : () => undefined });
    }, KEY);
    await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); return [b, p];
  };
  const look = (p) => p.evaluate(() => ({ alert: !!document.querySelector('#housecard .halert'), dot: (document.querySelector('#st .dot') || {}).className || '' }));
  let [b, p] = await open(false);
  for (const t of [500, 4000, 25000]) { await p.waitForTimeout(t); const s = await look(p);
    if (s.alert) errs.push(`NAS alive, banner shown (${t} ms)`); if (/cm-offline/.test(s.dot)) errs.push(`NAS alive, red dot (${t} ms)`); }
  await b.close(); [b, p] = await open(true); await p.waitForTimeout(50000);   // really silent: then it must say so (Dec 21: away, each look waits 20 s)
  const s = await look(p); if (!s.alert || !/cm-offline/.test(s.dot)) errs.push('NAS silent, no banner / red dot: ' + JSON.stringify(s));
  await b.close(); console.log(errs.join('|') || 'no errors');
})();
