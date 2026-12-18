// Every icon sits in the middle of its disc (he said Dec 12: NAS, استهلاك النت, … looked off): the drawn glyph's centre
// is measured against its disc's centre on the home page, the devices page and the settings.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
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
  const measure = (where) => p.evaluate((where) => {
    const out = [];
    document.querySelectorAll('svg').forEach((svg) => {
      const d = svg.parentElement; if (!d || d.children.length > 3) return;
      const cs = getComputedStyle(d); if (parseFloat(cs.borderTopLeftRadius) < 8 && !/gradient/.test(cs.backgroundImage) && cs.backgroundColor === 'rgba(0, 0, 0, 0)') return;
      if (d.textContent.trim()) return;   // an icon next to words: not a disc
      const r = d.getBoundingClientRect(); if (!r.width || r.width > 120 || r.bottom < 0 || r.top > innerHeight) return;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      svg.querySelectorAll('path, circle, rect, line, polyline, polygon, ellipse').forEach((g) => { const b = g.getBoundingClientRect(); if (!b.width && !b.height) return;
        x0 = Math.min(x0, b.left); y0 = Math.min(y0, b.top); x1 = Math.max(x1, b.right); y1 = Math.max(y1, b.bottom); });
      if (x1 < x0) return;
      const dx = (x0 + x1) / 2 - (r.left + r.width / 2), dy = (y0 + y1) / 2 - (r.top + r.height / 2);
      const row = d.closest('button, .row, .tile, [data-h]'); const label = row ? row.textContent.trim().replace(/\s+/g, ' ').slice(0, 28) : d.className;
      if (Math.abs(dx) > 1.2 || Math.abs(dy) > 1.2) out.push(where + ': ' + label + ' off by ' + dx.toFixed(1) + ',' + dy.toFixed(1) + ' (disc ' + Math.round(r.width) + ')');
    });
    return out;
  }, where);
  const all = [];
  const scrollAll0 = (y) => p.evaluate((y) => { window.scrollTo(0, y); document.querySelectorAll('*').forEach((s) => { if (s.scrollHeight > s.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(s).overflowY)) s.scrollTop = y; }); }, y);
  all.push(...await measure('home')); await p.screenshot({ path: T + 'icons1.png' });
  await p.evaluate(() => window.scrollTo(0, 99999)); await p.waitForTimeout(400); all.push(...await measure('home-bottom'));
  for (let y = 0; y < 5000; y += 600) { await scrollAll0(y); await p.waitForTimeout(200); all.push(...await measure('home@' + y)); }
  for (const t of ['recents', 'callers']) { await p.click('.nav [data-t=' + t + ']'); await p.waitForTimeout(800); for (let y = 0; y < 3000; y += 600) { await scrollAll0(y); await p.waitForTimeout(200); all.push(...await measure(t + '@' + y)); } }
  await p.click('.nav [data-t=settings]'); await p.waitForTimeout(800);
  const scrollAll = (y) => p.evaluate((y) => { window.scrollTo(0, y); document.querySelectorAll('*').forEach((s) => { if (s.scrollHeight > s.clientHeight + 20 && /auto|scroll/.test(getComputedStyle(s).overflowY)) s.scrollTop = y; }); }, y);
  for (let y = 0; y < 8000; y += 600) { await scrollAll(y); await p.waitForTimeout(250); all.push(...await measure('settings@' + y)); }
  await scrollAll(0);
  await p.screenshot({ path: T + 'icons2.png' });
  await p.click('.nav [data-t=devs]'); await p.waitForTimeout(2500); await p.screenshot({ path: T + 'icons3.png' });
  for (let y = 0; y < 4000; y += 500) { await scrollAll(y); await p.waitForTimeout(250); all.push(...await measure('devices@' + y)); }
  await p.screenshot({ path: T + 'icons4.png' });
  errs.push(...new Set(all)); console.log(errs.join('\n') || 'no errors'); await b.close();
})();
