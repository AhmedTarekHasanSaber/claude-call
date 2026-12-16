// «الشبكة» tab (Dec 16): the lines' bars sit inside their card (he saw the words cut off at the edge: the bar had no padding outside the home card)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    const hb = { t: Date.now() / 1000 - 60, agent: "x", lines: [{ n: "خط الـ 225 جيجا", on: true, left: 204.77, gb: 225, gw: "10.0.2.1" }, { n: "خط الـ 140 جيجا", on: false, left: 140, gb: 140, gw: "10.0.1.1" }] };
    const state = { speaker: true, cats: [], tags: [], cams: [], hosts: { router: { name: "الراوتر", on: true } }, clips: [], problems: [] };
    let lastId = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { lastId = JSON.parse(o.body).id; } catch (e) {} return new Response('{}'); }
      if (u.includes('-hb/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(hb) }) + '\n');
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: lastId, kind: 'devices', state }) }) + '\n');
      return of(u, o); };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(3000);
  await p.evaluate(() => document.querySelector('.nav [data-t=net]').click()); await p.waitForTimeout(3000);
  const over = await p.$$eval('.netlines .hlt > *', (a) => a.filter((e) => { const r = e.getBoundingClientRect(), c = e.closest('.card').getBoundingClientRect(); return r.left < c.left + 10 || r.right > c.right - 10; }).length);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-nettab.png' });
  if (over) errs.push('words outside the card: ' + over); console.log(errs.join('|') || 'no errors'); await b.close();
})();
