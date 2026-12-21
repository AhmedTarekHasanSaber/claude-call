// Dec 21 (he asked): under the lines in «الشبكة» one line says when all the plans together run out at the house's pace
// since the bill day: before the renewal = amber with the day, enough = green with the renewal day and what stays.
const { chromium } = require('playwright');
(async () => {
  const errs = [];
  const run = async (left1, left2) => {
    const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 412, height: 915 } });
    p.on('pageerror', (e) => errs.push(e.message));
    const from = new Date(Date.now() - 6 * 864e5), fs = from.toISOString().slice(0, 10);
    await p.addInitScript(([fs, left1, left2]) => {
      if (sessionStorage.getItem('s')) return; sessionStorage.setItem('s', 1);
      const now = Date.now() / 1000;
      localStorage.setItem('newSeen', '999');
      localStorage.setItem('houseHB', JSON.stringify({ t: now - 60, problems: [] }));
      localStorage.setItem('usageCache', JSON.stringify({ from: fs, updated: now, month_total_gb: 90, devices: [{ mac: 'a', name: 'x', today: [1000], month: [90000] }],
        lines: [{ name: 'خط الـ 225 جيجا', on: true, gb: 225, left_gb: left1, unit: 0 }, { name: 'خط الـ 140 جيجا', on: true, gb: 140, left_gb: left2, unit: 1 }] }));
      localStorage.setItem('usageCacheAt', String(Date.now()));
      const of = window.fetch.bind(window); window.fetch = (u, o) => String(u).includes('ntfy.sh') ? Promise.resolve(new Response('')) : of(u, o);
    }, [fs, left1, left2]);
    await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
    await p.evaluate(() => document.querySelector('.nav [data-t=net]').click()); await p.waitForTimeout(1500);
    const t = await p.$eval('.netlines .lpace', (e) => [e.textContent, e.className]).catch(() => null);
    const onHome = await p.evaluate(() => { document.querySelector('.nav [data-t=home]').click(); return new Promise((r) => setTimeout(() => r(!!document.querySelector('#housecard .lpace')), 800)); });
    await b.close(); return [t, onHome, from];
  };
  // the pace is what the lines lost (plan − left: 225+140 − 140 = 225 GB in ~6 days ≈ 36 a day); 140 left ≈ 4 days → amber
  let [t, home, from] = await run(70, 70);
  const days = (Date.now() - new Date(from.toISOString().slice(0, 10) + 'T00:00')) / 864e5, end = new Date(Date.now() + 140 / (225 / days) * 864e5);
  if (!t || !/هتخلص يوم/.test(t[0]) || !new RegExp('يوم ' + end.getDate() + ' ').test(t[0]) || !/warn/.test(t[1])) errs.push('the run-out day is wrong: ' + JSON.stringify(t) + ' want day ' + end.getDate());
  if (home) errs.push('the pace line also shows on the home card');
  // 18 GB gone in ~6 days = 3 a day, 347 left = clearly enough: green, the renewal day and what stays
  [t] = await run(207, 140);
  const next = new Date(from.getFullYear(), from.getMonth() + 1, from.getDate());
  if (!t || !/هتكفّي لحد التجديد/.test(t[0]) || !new RegExp('يوم ' + next.getDate() + ' ').test(t[0]) || !/ok/.test(t[1])) errs.push('enough plans not said right: ' + JSON.stringify(t));
  console.log(errs.join('|') || 'no errors');
})();
