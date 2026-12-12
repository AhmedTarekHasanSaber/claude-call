const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); else if (m.text().startsWith('SENT')) console.log(m.text()); });
  const age = +(process.argv[2] || 60);
  await p.addInitScript((age) => {
    const now = Date.now() / 1000;
    const days14 = [...Array(14)].map((_, i) => new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10)); const usage = { days14, house14: [3100,2800,4200,3900,2500,5100,6100,3300,2900,4400,3800,2700,2100,1830], from: "2026-11-15", names_from: "2026-12-12", updated: now - 120, wu_blocked: 7, quota_gb: 140, devices: [
      { mac: "a", name: "DESKTOP-PC1", today: [1450, [["Windows Update (تحديثات ويندوز)", 600, 1], ["Zoom (اجتماعات)", 420], ["YouTube", 300]]], yday: [2100, []], month: [8900, [["YouTube", 3000]]], d14: [900,800,2000,1500,700,2600,3100,1200,900,2000,1700,1100,900,1450] },
      { mac: "b", paused: now + 3600, name: "Kid-Phone", today: [380, [["TikTok", 250], ["Instagram", 90, 1]]], month: [3100, []] } ] };
    const hb = { t: now - age, agent: "4c45375", problems: [["tv-power", "التلفزيون مش بيرجع لوحده بعد قطع النور"]], today_mb: 1830, month_mb: 12000, top_today: [["DESKTOP-PC1", 1450], ["Kid-Phone", 380]], last_cut: { from: now - 30000, to: now - 29700 } };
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
  const S = '' + require('os').tmpdir() + '/cc-';
  await p.screenshot({ path: require('os').tmpdir() + '/cc-home_' + age + '.png' });
  await p.evaluate(() => document.querySelector('#housecard [data-h=usage]').click()); await p.waitForTimeout(2500);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-plan1.png' }); await p.evaluate(() => document.querySelector('#plan').click()); await p.waitForTimeout(400); await p.screenshot({ path: require('os').tmpdir() + '/cc-plan2.png' }); await p.fill('#plv', '٣٢٥٫٥'); await p.waitForTimeout(200); await p.screenshot({ path: require('os').tmpdir() + '/cc-plan3.png' });
  const sent = []; p.on('console', m => { if (m.text().startsWith('SENT')) sent.push(m.text()); });
  await p.click('#plok'); await p.waitForTimeout(2000);
  if (!sent.some(t => t.includes('"quota":325.5'))) errs.push('typed plan not sent: ' + sent.join(','));
  await p.evaluate(() => document.querySelector('#plan').click()); await p.waitForTimeout(300); await p.fill('#plv', 'abc'); await p.click('#plok'); await p.waitForTimeout(300);
  if (!(await p.$('.plansheet'))) errs.push('bad number closed the card');
  await p.fill('#ptv', '20'); await p.screenshot({ path: require('os').tmpdir() + '/cc-plan4.png' }); await p.click('#ptok'); await p.waitForTimeout(1500);
  if (!sent.some(t => t.includes('"topup":20'))) errs.push('top-up not sent: ' + sent.join(','));
  console.log(errs.join('|')||'no errors'); await b.close(); return;
  await p.screenshot({ path: require('os').tmpdir() + '/cc-pause1.png' });
  await p.evaluate(() => document.querySelector('[data-pause]').click()); await p.waitForTimeout(400);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-pause2.png' });
  await p.evaluate(() => document.querySelector('.hostmenu [data-i="1"]').click()); await p.waitForTimeout(1500);
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
