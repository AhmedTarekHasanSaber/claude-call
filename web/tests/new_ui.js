const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); else if (m.text().startsWith('SENT')) console.log(m.text()); });
  await p.addInitScript(() => { if (!sessionStorage.getItem('x')) { sessionStorage.setItem('x', 1); localStorage.setItem('houseHB', JSON.stringify({ t: Date.now() / 1000 - 60, today_mb: 900, net_on: 7, netq: { ping: 30 } })); }
    const of = window.fetch.bind(window); window.fetch = async (u, o) => { if (o && o.method === 'POST') { console.log('SENT ' + JSON.parse(o.body).command); return new Response('{}'); } if (String(u).includes('ntfy')) return new Response(''); return of(u, o); }; });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('#newcard').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
  await p.screenshot({ path: '' + require('os').tmpdir() + '/cc-newcard.png' });
  await p.evaluate(() => document.querySelector('[data-new=settings]').click()); await p.waitForTimeout(800);
  if (!(await p.$('#setarr #sdevs'))) errs.push('the new item did not open the settings');
  await p.evaluate(() => document.querySelector('.nav [data-t=home]').click()); await p.waitForTimeout(800); await p.evaluate(() => document.querySelector('#newx').click()); await p.waitForTimeout(200);
  if (await p.evaluate(() => !!document.querySelector('#newcard'))) errs.push('the card did not go');
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
