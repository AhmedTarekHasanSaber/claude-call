// Dec 21 (he asked): the usage chart drags left / right back through every day the NAS keeps (14 in view, opens on
// today), a dashed line + «باقة جديدة» on each bill day (the 15th, Dec 22), the plans' pace under the lines, and no device name on top («شيل كلمه NAS»).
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
      lines: [{ name: 'خط الـ 225 جيجا', on: true, gb: 225, left_gb: 118.41, unit: 0 }, { name: 'خط الـ 140 جيجا', on: true, gb: 140, left_gb: 139.97, unit: 1 }],
      devices: [{ mac: 'n', name: 'NAS', ip: '192.168.3.10', today: [1600, [['GitHub', 900]]], week: [5000, []], month: [9000, []], d14: vals.slice(-14), dall: vals },
        { mac: 'p', name: 'Phone', today: [700, [['GitHub', 300], ['YouTube', 350]]], week: [700, []], month: [700, []], d14: vals.slice(-14), dall: vals }] };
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
    const firsts = (await p.evaluate(() => window.__all)).filter((d, i) => i && /-15$/.test(d)).length;
    if (s.lines !== firsts || s.mon.length !== firsts || !s.mon.every((m) => m)) errs.push('bill-day marks wrong: ' + JSON.stringify(s.mon) + ' want ' + firsts);
    // the pace under the lines in this page too: 106.6 GB in 6.6 days = 16.1 a day, 258.4 left = 16 days → Jan 6, 9 days before Jan 15
    const lp = await p.$eval('.useview .planbar .lpace', (e) => [e.textContent, e.className]).catch(() => null);
    if (!lp || !/هتخلص يوم 6 يناير، قبل التجديد بـ 9 يوم/.test(lp[0]) || !/warn/.test(lp[1])) errs.push('no pace line in the usage page: ' + JSON.stringify(lp));
    // Dec 22: the day of the month under each bar; the «باقة جديدة» label never sits on the biggest day's label
    const dl = await p.$$eval('.useview .usscroll text.dl', (ts) => ts.slice(-3).map((t) => t.textContent));
    if (dl.join() !== '19,20,21') errs.push('day labels: ' + dl);
    const hit = await p.evaluate(() => { const r = (e) => e.getBoundingClientRect(), mx = document.querySelector('.useview .usscroll text.mx');
      return [...document.querySelectorAll('.useview .usscroll text.mon')].some((t) => { const a = r(t), b = r(mx); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }); });
    if (hit) errs.push('the bill-day label covers the biggest day label');
    const ip = await p.$eval('.useview .usrow[data-dev=n] .usip', (e) => e.textContent).catch(() => null);
    if (ip !== '192.168.3.10') errs.push('no IP next to the device: ' + ip);
    // Dec 23: the devices / apps switch: GitHub summed over both devices, biggest first, a tap shows who used it
    await p.click('.useview [data-uv=apps]'); await p.waitForTimeout(400);
    const apps = await p.$$eval('.useview .usapp', (es) => es.map((e) => e.dataset.app + '=' + e.querySelector('.usz b').textContent));
    if (!/^GitHub=1(\.2)? جيجا/.test(apps[0] || '') || !apps.some((x) => /^YouTube=350/.test(x))) errs.push('apps view: ' + JSON.stringify(apps));
    await p.click('.useview .usapp[data-app=GitHub]'); await p.waitForTimeout(400);
    const who = await p.$eval('.useview .usapp[data-app=GitHub] + .usdet', (e) => e.innerText).catch(() => '');
    if (!/NAS/.test(who) || !/Phone/.test(who) || (await p.$$('.useview .usapp[data-app=GitHub] + .usdet [data-stop]')).length !== 2) errs.push('who used GitHub: ' + who);
    await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-usage-apps.png') });
    await p.click('.useview [data-uv=devs]'); await p.waitForTimeout(400);
    if (!(await p.$('.useview .usrow[data-dev=n]'))) errs.push('back to devices did not show them');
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
