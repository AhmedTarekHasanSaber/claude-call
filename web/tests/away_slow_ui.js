// Dec 21: at work on mobile data the APK reaches the NAS through its own Tailscale over a relay, ~10 s an answer. The
// page gave up after 4–8 s for 3 hours («الـ NAS مش بيرد · آخر إشارة من 3 ساعة», the Farida tab «مش لاقي الـ NAS») while
// the APK's listener read the NAS every 5 s (so the NAS kept its heartbeat off ntfy). A slow answer over Tailscale must
// count: no banner, no red dot, the blue «Online Mode».
const { chromium } = require('playwright'); const crypto = require('crypto');
(async () => {
  const errs = [], KEY = 'ef'.repeat(24), DELAY = 10000;
  const b = await chromium.launch(), p = await (await b.newContext({ viewport: { width: 412, height: 915 }, timezoneId: 'Africa/Cairo' })).newPage();
  p.on('pageerror', e => errs.push(e.message));
  await p.exposeFunction('nasLan', async (url) => {
    await new Promise((r) => setTimeout(r, DELAY));   // the Wi-Fi address times out, then the relay
    const u = new URL(url), now = Date.now() / 1000;
    if (u.pathname === '/cc/ping') return [200, JSON.stringify({ ok: true, t: now, via: 'ts' })];
    if (u.pathname.startsWith('/cc/out/')) { const q = u.searchParams, topic = u.pathname.split('/')[3];
      const sig = crypto.createHmac('sha256', KEY).update(`${q.get('id')}|${q.get('ts')}|out:${topic}`).digest('hex');
      if (sig !== q.get('sig')) return [403, '{}'];
      const items = topic === 'hb' ? [{ t: now, m: { t: now, wd: true, problems: [], today_mb: 900 } }] : [];
      return [200, JSON.stringify({ t: now, items, via: 'ts' })]; }
    return [200, '{"ok":true,"via":"ts"}'];
  });
  await p.addInitScript((KEY) => {
    if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', 1); const now = Date.now() / 1000;
    localStorage.setItem('homeSecret', KEY); localStorage.setItem('lanBase', 'http://192.168.3.123:8973'); localStorage.setItem('newSeen', '999');
    localStorage.setItem('houseHB', JSON.stringify({ t: now - 3 * 3600, wd: true, problems: [], today_mb: 900 }));
    const of = window.fetch.bind(window); window.fetch = (u, o) => String(u).includes('ntfy.sh') ? Promise.resolve(new Response('')) : of(u, o);   // no heartbeat on ntfy
    window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then((r) => r && window.__lanCb(id, r[0], r[1]))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: '✅', versionCode: 43, uiVersion: 1 })
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' || k === 'getQuestion' ? () => '' : k === 'isAirplane' ? () => false : () => undefined });
  }, KEY);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html');
  await p.waitForTimeout(40000);
  const s = await p.evaluate(() => ({ alert: !!document.querySelector('#housecard .halert'), dot: (document.querySelector('#st .dot') || {}).className || '',
    mode: window.Conn.mode(), hb: JSON.parse(localStorage.getItem('houseHB') || '{}').t }));
  if (s.alert) errs.push('slow Tailscale answers, banner still shown');
  if (/cm-offline/.test(s.dot)) errs.push('slow Tailscale answers, red dot');
  if (s.mode !== 'online') errs.push('mode ' + s.mode + ', not online');
  if (!(Date.now() / 1000 - s.hb < 120)) errs.push('the heartbeat over Tailscale was not taken');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-away-slow.png' });
  await b.close(); console.log(errs.join('|') || 'no errors');
})();
