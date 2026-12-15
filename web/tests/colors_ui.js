// Usage numbers carry meaning: a device far above its usual is red with words, above = amber, below = green, normal = white;
// what the house went on is one coloured bar by kind (video / social / work / updates / uploads).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const now = Date.now() / 1000;
    const days14 = [...Array(14)].map((_, i) => new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10));
    const cats = { "YouTube": "video", "Netflix": "video", "TikTok": "video", "Instagram": "social", "WhatsApp": "social", "Zoom (اجتماعات)": "work",
      "Windows Update (تحديثات ويندوز)": "update", "Google Play (تحديثات تطبيقات الموبايل)": "update", "OneDrive (رفع ملفات)": "backup", "كاميرات EZVIZ": "backup" };
    const usage = { days14, cats, house14: [3100,2800,4200,3900,2500,5100,6100,3300,2900,4400,3800,2700,2100,9800], from: "2026-11-15", names_from: "2026-11-20", updated: now - 120, quota_gb: 365,
      month_total_gb: 151, lines: [{ unit: "0", name: "الخط الأول", on: true, gb: 140, left_gb: 21, today_gb: 3.1 }, { unit: "1", name: "الخط التاني", on: false, gb: 225, left_gb: 0, today_gb: 0 }],
      devices: [
      { mac: "tv", name: "التلفزيون", today: [5200, [["Netflix", 3900], ["YouTube", 1100]]], yday: [1100, []], month: [24000, [["Netflix", 15000]]], d14: [900,1200,1000,1100,800,1300,1200,900,1000,1100,1200,900,1100,5200] },
      { mac: "pc", name: "DESKTOP-PC1", today: [1700, [["Windows Update (تحديثات ويندوز)", 900], ["Zoom (اجتماعات)", 420], ["OneDrive (رفع ملفات)", 250]]], yday: [800, []], month: [8900, []], d14: [700,800,900,600,700,800,900,700,800,900,700,800,800,1700] },
      { mac: "ph", name: "Kid-Phone", own_dns: "8.8.8.8:853", today: [380, [["TikTok", 250], ["Instagram", 90]]], yday: [400, []], month: [3100, []], d14: [400,350,420,380,400,390,410,370,360,400,390,380,400,380] },
      { mac: "cam", name: "Cam1", today: [120, [["كاميرات EZVIZ", 110]]], yday: [400, []], month: [3100, []], d14: [400,380,420,400,390,400,410,390,400,380,400,410,400,120] } ] };
    localStorage.setItem('usageCache', JSON.stringify(usage)); localStorage.setItem('usageCacheAt', String(Date.now()));
    const hb = { t: now - 60, agent: "x", problems: [], today_mb: 9800, month_mb: 151000, net_on: 9, netq: { at: now - 60, ping: 31 } };
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [], agent: "x", tv: "on", live: false, yasmina: {}, hosts: {}, power: { cuts: [] }, usage, problems: [] };
    let lastId = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { lastId = JSON.parse(o.body).id; } catch (e) {} return new Response('{}'); }
      if (u.includes('-hb/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(hb) }) + '\n');
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: lastId, kind: 'devices', state, usage }) }) + '\n');
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  const T = require('os').tmpdir() + '/cc-';
  await p.evaluate(() => document.querySelector('#housecard [data-h=usage]').click()); await p.waitForTimeout(2500);
  await p.screenshot({ path: T + 'colors1.png' });
  const lv = await p.$$eval('.usrow', (r) => r.map((x) => x.querySelector('.usz').className + '|' + x.querySelector('.usz').textContent));
  const want = [/bad\|.*أضعاف العادي/, /warn\|.*/, /usz norm\|.*زي العادي/, /ok\|.*أقل من العادي/];
  want.forEach((w, i) => { if (!w.test(lv[i] || '')) errs.push('row ' + i + ' level: ' + lv[i]); });
  if (!(await p.$('.usmix .catbar.big i'))) errs.push('no house mix bar');
  const leg = await p.$$eval('.catleg span', (s) => s.map((x) => x.textContent));
  if (!leg.some((t) => t.includes('فيديو')) || !leg.some((t) => t.includes('تحديثات'))) errs.push('legend: ' + leg.join(','));
  // a phone with its own DNS says why its names are unclear and why a block may miss it (Dec 15)
  await p.evaluate(() => document.querySelector('.usrow[data-dev="ph"]').click()); await p.waitForTimeout(700);
  const od = await p.$eval('.usdet', (x) => x.textContent).catch(() => '');
  if (!/DNS خاص/.test(od) || !od.includes('8.8.8.8')) errs.push('own dns note: ' + od.slice(0, 120));
  // each item's use first on its line, in its own box (he asked Dec 15)
  const amt = await p.$$eval('.usdet .usl:not(.owndns) .ri b', (bs) => bs.map((b) => (b.firstElementChild && b.firstElementChild.className === 'usamt' ? 'box:' : 'nobox:') + b.textContent));
  if (!amt.length || !amt.every((t) => /^box:\d+ ميجا/.test(t))) errs.push('use boxes: ' + amt.join(','));
  await p.evaluate(() => document.querySelector('.usdet').scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
  await p.screenshot({ path: T + 'colors-owndns.png' });
  await p.evaluate(() => document.querySelector('.usrow[data-dev="ph"]').click()); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('.useview').scrollTop = 500); await p.waitForTimeout(200);
  await p.screenshot({ path: T + 'colors2.png' });
  await p.evaluate(() => document.querySelector('#usx').click()); await p.waitForTimeout(3500);
  await p.evaluate(() => document.querySelector('#housecard').scrollIntoView()); await p.waitForTimeout(300);
  const tile = await p.$eval('#housecard [data-h=usage]', (x) => x.querySelector('b').className + '|' + x.textContent);
  if (!/warn.*ضعف العادي/.test(tile)) errs.push('home tile: ' + tile);
  await p.screenshot({ path: T + 'colors3.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
