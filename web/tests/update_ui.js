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
  if (!/فريدة الجديدة بتنزل/.test(t) || !/\d+%/.test(t) || !/\d+ من 79 ميجا/.test(t) || !/فاضل/.test(t)) errs.push('download screen: ' + t);
  const w = await p.$eval('.updscr .ubar i', (e) => parseFloat((e.style.transform.match(/[\d.]+/) || [0])[0])).catch(() => 0); if (!(w > 0)) errs.push('no bar: ' + w);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-update.png' });
  await p.evaluate(() => { window.__up.st = 'inst'; }); await p.waitForTimeout(1500);
  { const x = await p.$eval('.updscr', (e) => e.innerText).catch(() => ''); if (!/بتتركّب/.test(x) || !/ثواني وراجعة/.test(x) || /%/.test(x)) errs.push('install words: ' + x); } if (0) errs.push('no install words');
  await p.evaluate(() => { window.__up.st = ''; }); await p.waitForTimeout(1500);
  if (await p.$('.updscr')) errs.push('the screen stays after');
  const fs = require('fs'), path = require('path'), A = fs.readFileSync(path.join(__dirname, '../app/app.js'), 'utf8'), U = fs.readFileSync(path.join(__dirname, '../../farida/app/src/main/assets/upd.js'), 'utf8'), C = fs.readFileSync(path.join(__dirname, '../app/style.css'), 'utf8');
  for (const w of ['فريدة الجديدة بتنزل', 'فريدة الجديدة بتتركّب', 'ثواني وراجعة', 'خلاص أهي', 'فاضل حوالي', 'النت واقف، مستنية']) if (!A.includes(w) || !U.includes(w)) errs.push('not the same words in both: ' + w);   // Jan 1, 2027: «ال updates نفس الشكل و القواعد»
  for (const w of ['#06080c', '#3cf2e8', '#eef2f6', '#aeb8c4', '13vmin', '6.4vmin', '4.2vmin']) if (!C.includes(w) || !U.includes(w)) errs.push('not the same look in both: ' + w);
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
})();
