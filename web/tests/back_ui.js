const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); else if (m.text().startsWith('SENT')) console.log(m.text()); });
  const age = +(process.argv[2] || 60);
  await p.addInitScript((age) => {
    const now = Date.now() / 1000;
    const days14 = [...Array(14)].map((_, i) => new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10)); const usage = { days14, house14: [3100,2800,4200,3900,2500,5100,6100,3300,2900,4400,3800,2700,2100,1830], from: "2026-11-15", names_from: "2026-12-12", updated: now - 120, wu_blocked: 7, quota_gb: 140, lines: [{ unit: '0', name: 'خط الـ 140 جيجا', on: true, if: 'eth0', gb: 140, day: 15, used_gb: 120.4, today_gb: 3.2, known_from: days14[13], left_gb: 19.6, partial: true }, { unit: '1', name: 'الخط 2', on: false, if: 'usb0', gb: 0, day: 15, used_gb: 0.4, today_gb: 0.1, known_from: days14[13], left_gb: null }], devices: [
      { mac: "a", name: "DESKTOP-PC1", today: [1450, [["Windows Update (تحديثات ويندوز)", 600, 1], ["Zoom (اجتماعات)", 420], ["YouTube", 300]]], yday: [2100, []], month: [8900, [["YouTube", 3000]]], d14: [900,800,2000,1500,700,2600,3100,1200,900,2000,1700,1100,900,1450] },
      { mac: "b", paused: now + 3600, name: "Kid-Phone", today: [380, [["TikTok", 250], ["Instagram", 90, 1]]], month: [3100, []] } ] };
    const hb = { t: now - age, agent: "4c45375", problems: [["tv-power", "التلفزيون مش بيرجع لوحده بعد قطع النور"]], today_mb: 1830, month_mb: 12000, top_today: [["DESKTOP-PC1", 1450], ["Kid-Phone", 380]], last_cut: { from: now - 30000, to: now - 29700 }, lines: [{ n: "خط الـ 140 جيجا", on: true, left: 19.6, gb: 140, today: 3.2, gw: "192.168.2.1" }, { n: "خط الـ 225 جيجا", on: false, left: 160, gb: 225, today: 0.1, gw: "192.168.1.1" }] };
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [], agent: "4c45375", tv: "on", live: false, yasmina: {}, hosts: {}, power: { since: now - 9000, cuts: [{ from: now - 30000, to: now - 29700 }] }, usage, problems: [] };
    let lastId = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { if (o && o.method === 'POST') console.log('SENT ' + JSON.parse(o.body).command);
      u = String(u);
      if (o && o.method === 'POST') { try { lastId = JSON.parse(o.body).id; } catch (e) {} return new Response('{}'); }
      if (u.includes('-hb/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(hb) }) + '\n');
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: lastId, kind: 'devices', state, usage }) }) + '\n');
      return of(u, o);
    };
  }, age);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  
  const sheets = () => p.evaluate(() => [...document.body.children].filter((n) => n.querySelector && n.querySelector(':scope > .sheet-bg')).length);
  for (const [sel, how] of [['#housecard [data-h=power]', 'btn'], ['#housecard [data-h=usage]', 'btn'], ['#housecard .hlines', 'sys'], ['#housecard [data-h=power]', 'sys']]) {
    await p.evaluate((s) => document.querySelector(s).click(), sel); await p.waitForTimeout(3000);
    const open = await sheets();
    if (how === 'btn') await p.click('.sheetback button'); else await p.goBack();
    await p.waitForTimeout(800);
    const left = await sheets(), home = await p.$('#housecard');
    if (open < 1 || left !== 0 || !home) errs.push(`back from ${sel} (${how}): open ${open}, left ${left}`);
  }
  // «الأجهزة» opened by itself: a page inside it goes back to it
  await p.evaluate(() => { document.querySelector('.nav [data-t=settings]').click(); }); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('#devs').click()); await p.waitForTimeout(2500);
  await p.evaluate(() => { const t = [...document.querySelectorAll('.devsheet button, .devsheet [data-k]')].find((b) => /الكهربا/.test(b.textContent)); if (t) t.click(); }); await p.waitForTimeout(800);
  const deep = await sheets(); console.log('deep', deep); await p.click('.sheetback button'); await p.waitForTimeout(600);
  if (deep === 2 && (await sheets()) !== 1) errs.push('inside devices: back did not stay on devices');
  await p.click('.sheetback button'); await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector('.nav [data-t=home]').click()); await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelector('#housecard [data-h=usage]').click()); await p.waitForTimeout(2500);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-lines1.png' });
  if (!(await p.$('.planbar.lines .lnrow'))) errs.push('no line bars');
  await p.evaluate(() => document.querySelector('#plan').click()); await p.waitForTimeout(400);
  const sent = []; p.on('console', m => { if (m.text().startsWith('SENT')) sent.push(m.text()); });
  const c = (await p.$$('.lnedit'))[1]; await (await c.$('[data-g="225"]')).click(); await (await c.$('[data-k="left"]')).fill('٢٠');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-lines2.png' });
  await (await c.$('.lnsave')).click(); await p.waitForTimeout(1500);
  if (!sent.some(t => t.includes('"line":{"unit":"1","gb":225,"left":20}'))) errs.push('line not sent: ' + sent.join(','));
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
