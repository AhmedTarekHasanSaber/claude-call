// The light theme (Dec 12): home, usage and settings drawn light, the bar keeps only icons while scrolling.
// Usage numbers carry meaning: a device far above its usual is red with words, above = amber, below = green, normal = white;
// what the house went on is one coloured bar by kind (video / social / work / updates / uploads).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    if (!localStorage.getItem('theme')) localStorage.setItem('theme', window.__THEME || 'light');
    const now = Date.now() / 1000;
    const days14 = [...Array(14)].map((_, i) => new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10));
    const cats = { "YouTube": "video", "Netflix": "video", "TikTok": "video", "Instagram": "social", "WhatsApp": "social", "Zoom (اجتماعات)": "work",
      "Windows Update (تحديثات ويندوز)": "update", "Google Play (تحديثات تطبيقات الموبايل)": "update", "OneDrive (رفع ملفات)": "backup", "كاميرات EZVIZ": "backup" };
    const usage = { days14, cats, house14: [3100,2800,4200,3900,2500,5100,6100,3300,2900,4400,3800,2700,2100,9800], from: "2026-11-15", names_from: "2026-11-20", updated: now - 120, quota_gb: 365,
      month_total_gb: 151, lines: [{ unit: "0", name: "الخط الأول", on: true, gb: 140, left_gb: 21, today_gb: 3.1 }, { unit: "1", name: "الخط التاني", on: false, gb: 225, left_gb: 0, today_gb: 0 }],
      devices: [
      { mac: "tv", name: "التلفزيون", today: [5200, [["Netflix", 3900], ["YouTube", 1100]]], yday: [1100, []], month: [24000, [["Netflix", 15000]]], d14: [900,1200,1000,1100,800,1300,1200,900,1000,1100,1200,900,1100,5200] },
      { mac: "pc", name: "DESKTOP-PC1", today: [1700, [["Windows Update (تحديثات ويندوز)", 900], ["Zoom (اجتماعات)", 420], ["OneDrive (رفع ملفات)", 250]]], yday: [800, []], month: [8900, []], d14: [700,800,900,600,700,800,900,700,800,900,700,800,800,1700] },
      { mac: "ph", name: "Kid-Phone", today: [380, [["TikTok", 250], ["Instagram", 90]]], yday: [400, []], month: [3100, []], d14: [400,350,420,380,400,390,410,370,360,400,390,380,400,380] },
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
  if (!(await p.evaluate(() => document.documentElement.classList.contains('light')))) errs.push('light theme not on');
  await p.screenshot({ path: T + 'light-home.png' });
  await p.evaluate(() => { const h = document.querySelector('.home'); h.scrollTop = 400; h.dispatchEvent(new Event('scroll')); }); await p.waitForTimeout(150);
  if (!(await p.evaluate(() => document.querySelector('.nav').classList.contains('slim')))) errs.push('bar not slim while scrolling');
  await p.screenshot({ path: T + 'light-scroll.png' });
  await p.waitForTimeout(900);
  if (await p.evaluate(() => document.querySelector('.nav').classList.contains('slim'))) errs.push('bar still slim after scrolling stopped');
  await p.evaluate(() => { document.querySelector('.home').scrollTop = 0; document.querySelector('#housecard [data-h=usage]').click(); }); await p.waitForTimeout(2500);
  await p.screenshot({ path: T + 'light-usage.png' });
  await p.evaluate(() => document.querySelector('#usx').click()); await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector('.nav [data-t=settings]').click()); await p.waitForTimeout(800);
  await p.screenshot({ path: T + 'light-settings.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
