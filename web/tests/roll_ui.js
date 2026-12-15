const { chromium } = require('playwright');
// Dec 15 (he said): on the bill day (the 15th) the lines renew and the month's numbers start at zero by themselves,
// even when the house has no internet and the NAS sends nothing new: here the phone only has the 14th's copy
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) errs.push(m.text()); if (process.env.DBG) console.log(m.type(), m.text()); });
  await p.clock.setFixedTime(new Date(2026, 11, 15, 0, 20));
  await p.addInitScript(() => {
    const t14 = new Date(2026, 11, 14, 12, 20).getTime() / 1000;
    const days14 = [...Array(14)].map((_, i) => { const d = new Date(2026, 11, 14 - 13 + i); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); });
    const usage = { days14, house14: [3100,2800,4200,3900,2500,5100,6100,3300,2900,4400,3800,2700,2100,3200], from: '2026-11-15', week_from: '2026-12-13', updated: t14, quota_gb: 160, plan_gb: 140, topup: { gb: 20 }, month_total_gb: 42,
      lines: [{ unit: '0', name: 'خط الـ 140 جيجا', on: true, gb: 140, day: 15, used_gb: 140, today_gb: 1, left_gb: 0, anchor: { left: 0, day: '2026-12-10' } },
              { unit: '1', name: 'خط الـ 225 جيجا', on: false, gb: 225, day: 15, used_gb: 225, today_gb: 2, left_gb: 0 }],
      devices: [{ mac: 'a', name: 'DESKTOP-PC1', today: [3200, [['YouTube', 3000]]], week: [5300, []], month: [42000, [['YouTube', 30000]]], d14: [0,0,0,0,0,0,0,0,0,0,0,0,2100,3200] }] };
    localStorage.setItem('usageCache', JSON.stringify(usage)); localStorage.setItem('usageCacheAt', String(t14 * 1000));
    localStorage.setItem('houseHB', JSON.stringify({ t: t14, today_mb: 3200, month_mb: 42000, month_from: '2026-11-15', top_today: [['DESKTOP-PC1', 3200]], problems: [],
      lines: [{ n: 'خط الـ 140 جيجا', on: true, left: 0, gb: 140, today: 1 }, { n: 'خط الـ 225 جيجا', on: false, left: 0, gb: 225, today: 2 }] }));
    const of = window.fetch.bind(window);   // no internet in the house: ntfy never answers
    window.fetch = async (u, o) => { u = String(u); if (/ntfy|\/cc\//.test(u)) throw new TypeError('Failed to fetch'); return of(u, o); };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  const hl = await p.$$eval('.hlines .hln', (a) => a.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  if (hl.length !== 2 || !hl.every((x) => /باقي (140|225) جيجا/.test(x) && x.includes('100٪'))) errs.push('home lines not renewed: ' + JSON.stringify(hl));
  const today = await p.$eval('#housecard [data-h=usage] b', (e) => e.textContent);
  if (!/^0\s/.test(today)) errs.push('today not zero: ' + today);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-roll0.png' });
  await p.evaluate(() => document.querySelector('#housecard [data-h=usage]').click()); await p.waitForTimeout(2500);
  const head = await p.$eval('.useview .rhint', (e) => e.textContent).catch(() => '');
  if (!head.includes('اتصفّرت') || !head.includes('الشهر الجديد')) errs.push('usage header: ' + head);
  const tiles = await p.$$eval('.useview .pwstats > *', (a) => a.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  if (!tiles.some((x) => /الشهر ده/.test(x) && /(^|\s)0\s/.test(x))) errs.push('month not zero: ' + JSON.stringify(tiles));
  // the bill day starts the week again too (he said Dec 15): 0, «من تجديد الباقة 15/12»
  if (!tiles.some((x) => /الأسبوع ده/.test(x) && /(^|\s)0\s/.test(x) && /من تجديد الباقة 15\/12/.test(x))) errs.push('week not renewed: ' + JSON.stringify(tiles));
  const lb = await p.$$eval('.planbar.lines .lnrow', (a) => a.map((e) => e.textContent.replace(/\s+/g, ' ').trim()));
  if (lb.length !== 2 || !lb.every((x) => /باقي (140|225) جيجا/.test(x) && x.includes('100٪'))) errs.push('usage lines: ' + JSON.stringify(lb));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-roll1.png' });
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
