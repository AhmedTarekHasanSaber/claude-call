// A tap that redraws the page keeps it where it was (he asked, Dec 12: «وضع الطيران» jumped the screen to the top).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { const h = document.querySelector('.home'), a = document.querySelector('#airsw'); h.scrollTop = a.getBoundingClientRect().top + h.scrollTop - 400; });
  const y0 = await p.evaluate(() => document.querySelector('#airsw').getBoundingClientRect().top);
  for (let i = 0; i < 2; i++) {
    await p.evaluate(() => document.querySelector('#airsw').click()); await p.waitForTimeout(500);
    const sheet = await p.$('.sheet.show'); if (sheet) { const o = await p.$('.sheet.show .opt'); if (o) await o.click(); await p.waitForTimeout(500); }
    const y = await p.evaluate(() => document.querySelector('#airsw').getBoundingClientRect().top);
    if (Math.abs(y - y0) > 2) errs.push(`tap ${i + 1}: the switch moved from ${y0} to ${y} on the screen`);
  }
  await p.screenshot({ path: require('os').tmpdir() + '/cc-scroll.png' });
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
