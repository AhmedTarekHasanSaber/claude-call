// Dec 21 (he asked): the usage chart drags left / right back through every day the NAS keeps (14 in view, opens on
// today), a dashed line and the month's name where each month starts, and no device name on top («شيل كلمه NAS»).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.clock.setFixedTime(new Date(2026, 11, 21, 15, 0));
  await p.addInitScript(() => {
    if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', 1);
    const now = new Date(2026, 11, 21, 15, 0).getTime() / 1000, ymd = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const all = [...Array(62)].map((_, i) => ymd(new Date(2026, 11, 21 - 61 + i))), vals = all.map((_, i) => 1000 + (i % 7) * 400);
    const usage = { from: '2026-12-15', updated: now, days14: all.slice(-14), house14: vals.slice(-14), daysall: all, houseall: vals, month_total_gb: 90,
      devices: [{ mac: 'n', name: 'NAS', today: [1600, [['GitHub', 900]]], week: [5000, []], month: [9000, []], d14: vals.slice(-14), dall: vals }] };
    localStorage.setItem('usageCache', JSON.stringify(usage)); localStorage.setItem('usageCacheAt', String(now * 1000));
    localStorage.setItem('newSeen', '999'); localStorage.setItem('houseHB', JSON.stringify({ t: now - 60, problems: [] }));
    const of = window.fetch.bind(window); window.fetch = async (u, o) => { if (/ntfy|\/cc\//.test(String(u))) throw new TypeError('Failed to fetch'); return of(u, o); };
    window.__all = all;
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2000);
  await p.evaluate(() => document.querySelector('.nav [data-t=net]').click()); await p.waitForTimeout(800);
  await p.click('#nt_usage'); await p.waitForTimeout(1500);
  const look = () => p.evaluate(() => { const s = document.querySelector('.useview .usscroll'); if (!s) return null;
    return { sw: s.scrollWidth, cw: s.clientWidth, sl: s.scrollLeft, bars: s.querySelectorAll('rect[data-day]').length, mon: [...s.querySelectorAll('text.mon')].map((t) => t.textContent),
      lines: s.querySelectorAll('line.mline').length, head: document.querySelector('.useview .uschart .usct').textContent }; });
  let s = await look();
  if (!s) errs.push('no chart');
  else {
    if (s.bars !== 62) errs.push('not every kept day: ' + s.bars);
    if (!(s.sw > s.cw * 4)) errs.push('the chart does not drag: ' + s.sw + ' / ' + s.cw);
    if (Math.abs(s.sl - (s.sw - s.cw)) > 2) errs.push('it does not open on today: ' + s.sl + ' of ' + (s.sw - s.cw));
    const firsts = (await p.evaluate(() => window.__all)).filter((d, i) => i && /-01$/.test(d)).length;
    if (s.lines !== firsts || s.mon.length !== firsts || !s.mon.every((m) => m)) errs.push('month marks wrong: ' + JSON.stringify(s.mon) + ' want ' + firsts);
    if (!/البيت كله/.test(s.head) || !/اسحب/.test(s.head)) errs.push('house head wrong: ' + s.head);
  }
  await p.evaluate(() => { const s = document.querySelector('.useview .usscroll'); s.scrollLeft = 0; s.dispatchEvent(new Event('scroll')); }); await p.waitForTimeout(200);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-uschart-past.png' });
  await p.click('.useview .usrow[data-dev=n]'); await p.waitForTimeout(800);
  s = await look();
  if (!s || /NAS/.test(s.head)) errs.push('the device name is still on the chart: ' + (s && s.head));
  if (s && s.sl > 2) errs.push('a redraw lost where he dragged it: ' + s.sl);
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
