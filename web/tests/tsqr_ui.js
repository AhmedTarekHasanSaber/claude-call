// Dec 29 (his rule 2: linking by a QR): the in-app Tailscale's login page shows as a QR in «الاتصال» while it needs a login, gone once it runs
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|CORS policy|net::ERR/.test(m.text())) errs.push(m.text()); });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__ts = { state: 'NeedsLogin', url: 'https://login.tailscale.com/a/test123' }; window.Native = { tsState: () => JSON.stringify(window.__ts), tsLogin: () => {} }; });
  await p.click('.nav [data-t=settings]'); await p.waitForTimeout(500); await p.click('#conn'); await p.waitForTimeout(2500);
  if (!(await p.$('#tsqr:not([hidden]) svg path'))) errs.push('no QR while it needs a login');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-tsqr.png' });
  await p.evaluate(() => { window.__ts = { state: 'Running', name: 'phone.x' }; }); await p.waitForTimeout(2500);
  if (!(await p.$('#tsqr[hidden]'))) errs.push('the QR stays after the login');
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
})();
