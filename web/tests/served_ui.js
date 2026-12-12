// The app opened from the NAS in a browser (http://<NAS>/cc/app/, no internet, no crypto.subtle on http): the key comes
// in #k=, the plain-JS HMAC must match the NAS's, and the house heartbeat is read from the NAS.
const { chromium } = require('playwright'); const crypto = require('crypto'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = [], hits = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  const KEY = 'cd'.repeat(24);
  await p.addInitScript(() => { try { Object.defineProperty(window.crypto, 'subtle', { get: () => undefined }); } catch (e) {} });
  await p.route('http://nas.test:8973/**', (r) => {
    const u = new URL(r.request().url()); hits.push(u.pathname);
    if (u.pathname.startsWith('/cc/app/') || u.pathname === '/cc/manifest.json') {
      const f = path.join(__dirname, '..', u.pathname.slice(3)); if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ status: 200, contentType: f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'text/html', body: fs.readFileSync(f) });
    }
    if (u.pathname.startsWith('/cc/out/')) {
      const q = u.searchParams, t = 'out:' + u.pathname.split('/')[3];
      const ok = crypto.createHmac('sha256', KEY).update(`${q.get('id')}|${q.get('ts')}|${t}`).digest('hex') === q.get('sig');
      if (!ok) { errs.push('bad signature from plain-JS HMAC'); return r.fulfill({ status: 403, body: '{}' }); }
      const now = Date.now() / 1000;
      return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ items: u.pathname.endsWith('/hb') ? [{ t: now, m: { t: now - 20, agent: 'abc1234', problems: [], today_mb: 700, month_mb: 4000 } }] : [] }) });
    }
    if (/ntfy\.sh/.test(u.host)) return r.abort();
    r.fulfill({ status: 404, body: '' });
  });
  await p.route('https://ntfy.sh/**', (r) => r.abort());
  await p.goto('http://nas.test:8973/cc/app/index.html#k=' + KEY); await p.waitForTimeout(4000);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-served.png' });
  if (/k=/.test(await p.evaluate(() => location.href))) errs.push('key left in the address');
  if (!hits.includes('/cc/out/hb')) errs.push('heartbeat not asked from the NAS: ' + hits.join(','));
  if ((await p.evaluate(() => localStorage.getItem('homeSecret'))) !== KEY) errs.push('key not kept');
  if (!(await p.$('#lanpill'))) errs.push('no house-copy line');
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
