// Dec 31 (his rule for every app): while a new build downloads, «فريدة الجديدة بتنزل» with the percent, a bar, the megabytes and the time left; then the install; gone when nothing goes on
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|CORS policy|net::ERR/.test(m.text())) errs.push(m.text()); });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  if (await p.$('.updscr')) errs.push('a download screen with no native updater');
  await p.evaluate(() => { const t0 = Date.now(); window.__up = { st: 'dl', done: 0, all: 75 * 1048576, t0, code: 172 };
    window.Native = { updProg: () => { const u = window.__up; if (u.st === 'dl') u.done = Math.min(u.all, u.done + 3 * 1048576); return JSON.stringify(Object.assign({ now: Date.now() }, u)); } }; });
  await p.waitForTimeout(4500);
  const t = await p.$eval('.updscr', (e) => e.innerText).catch(() => '');
  if (!/فريدة الجديدة بتنزل/.test(t) || !/\d+%/.test(t) || !/\d+ من 75 ميجا/.test(t) || !/فاضل/.test(t)) errs.push('download screen: ' + t);
  const w = await p.$eval('.updscr .ubar i', (e) => parseFloat(e.style.width)).catch(() => 0); if (!(w > 0)) errs.push('no bar: ' + w);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-update.png' });
  await p.evaluate(() => { window.__up.st = 'inst'; }); await p.waitForTimeout(1500);
  if (!/بتتسطب/.test(await p.$eval('.updscr', (e) => e.innerText).catch(() => ''))) errs.push('no install words');
  await p.evaluate(() => { window.__up.st = ''; }); await p.waitForTimeout(1500);
  if (await p.$('.updscr')) errs.push('the screen stays after');
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
})();
