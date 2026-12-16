// «الشبكة» tab (Dec 16): the lines' bars sit inside their card (he saw the words cut off at the edge: the bar had no padding outside the home card);
// the router's «حالته» is done by the NAS itself (act host, on-prem), not a written request to Claude
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    const hb = { t: Date.now() / 1000 - 60, agent: "x", lines: [{ n: "خط الـ 225 جيجا", on: true, left: 204.77, gb: 225, gw: "10.0.2.1" }, { n: "خط الـ 140 جيجا", on: false, left: 140, gb: 140, gw: "10.0.1.1" }] };
    const state = { speaker: true, cats: [], tags: [], cams: [], hosts: { router: { name: "الراوتر", on: true } }, clips: [], problems: [] };
    let lastId = null, lastCmd = ''; window.__cmds = []; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body); lastId = j.id; lastCmd = j.command || ''; window.__cmds.push(lastCmd); } catch (e) {} return new Response('{}'); }
      if (u.includes('-hb/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(hb) }) + '\n');
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(Object.assign({ id: lastId, kind: 'devices', state }, /"host"/.test(lastCmd) ? { result: 'شغال من 3 يوم · النت شغال' } : {})) }) + '\n');
      return of(u, o); };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(3000);
  await p.evaluate(() => document.querySelector('.nav [data-t=net]').click()); await p.waitForTimeout(3000);
  const over = await p.$$eval('.netlines .hlt > *', (a) => a.filter((e) => { const r = e.getBoundingClientRect(), c = e.closest('.card').getBoundingClientRect(); return r.left < c.left + 10 || r.right > c.right - 10; }).length);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-nettab.png' });
  await p.click('#nt_router'); await p.waitForTimeout(600);
  await p.evaluate(() => [...document.querySelectorAll('.hostmenu .opt')].find((b) => b.textContent.trim() === 'حالته').click()); await p.waitForTimeout(2500);
  const cmds = await p.evaluate(() => window.__cmds), toastTxt = await p.evaluate(() => document.body.innerText);
  if (!cmds.some((c) => /"what":"host"/.test(c) && /"do":"status"/.test(c))) errs.push('router status not sent as act host: ' + cmds.join(' / ').slice(0, 200));
  if (cmds.some((c) => /قولي حالة الراوتر/.test(c))) errs.push('router status went to Claude');
  if (!/شغال من 3 يوم/.test(toastTxt)) errs.push('the NAS answer was not shown');
  if (over) errs.push('words outside the card: ' + over); console.log(errs.join('|') || 'no errors'); await b.close();
})();
