const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => { const now = Date.now() / 1000;
    const days14 = [...Array(14)].map((_, i) => new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10));
    localStorage.setItem('usageCache', JSON.stringify({ days14, house14: [3100,2800,4200,3900,2500,5100,6100,3300,2900,4400,3800,2700,2100,1830], devices: [{ name: "DESKTOP-PC", d14: [900,800,2000,1500,700,2600,3100,1200,900,2000,1700,1100,900,1450] }, { name: "TV <x>", d14: [1,1,1,1,1,1,1,500,400,300,200,100,100,100] }] }));
    localStorage.setItem('usageCacheAt', String(Date.now()));
    localStorage.setItem('devState', JSON.stringify({ power: { cuts: [{ from: now - 90000, to: now - 88000 }, { from: now - 800000, to: now - 799000 }] }, netq: { at: now, ping_med: 28, cuts: [{ from: now - 5000, to: now - 4600 }] } }));
    localStorage.setItem('houseEvents', JSON.stringify([{ t: now - 100, k: 'cam', x: 'حركة' }, { t: now - 200, k: 'problem', x: 'x' }, { t: now - 300, k: 'solved', x: 'y' }]));
    const of = window.fetch.bind(window); window.fetch = async (u, o) => (o && o.method === 'POST') ? new Response('{}') : String(u).includes('ntfy') ? new Response('') : of(u, o); });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1200);
  await p.evaluate(() => (document.querySelector('[data-t=recents]').click(), new Promise(r => setTimeout(r, 400))).then(() => document.querySelector('#hlogrow').click())); await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector('#lgweek').click()); await p.waitForTimeout(400);
  await p.screenshot({ path: '' + require('os').tmpdir() + '/cc-week.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
