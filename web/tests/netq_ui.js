const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); else if (m.text().startsWith('SENT')) console.log(m.text()); });
  await p.addInitScript(() => {
    const now = Date.now() / 1000;
    const net = [{ mac: "a", name: "DESKTOP-PC", host: "desktop-pc", ip: "10.0.0.5", on: true, first: now - 9e5, last: now - 60, mb: 1450 },
      { mac: "c", name: "", host: "Galaxy-S24", ip: "10.0.0.9", on: true, first: now - 3600, last: now - 60, mb: 12 },
      { mac: "b", name: "Phone <b>x</b>", host: "", ip: "10.0.0.7", on: true, first: now - 9e5, last: now, mb: 380, paused: now + 3600 },
      { mac: "d", name: "", host: "", ip: "10.0.0.11", on: false, first: now - 9e5, last: now - 7200, mb: 0 }];
    const hb = { t: now - 60, agent: "x", problems: [], today_mb: 1830, month_mb: 12000, net_on: 3, night: { from: 0, to: now, n: { newdev: 1 } } };
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [], agent: "x", tv: "on", live: false, yasmina: {}, hosts: {}, power: { cuts: [] }, problems: [], netq: { at: now, ping: 31, ping_med: 28, down: null, pings: [[1,90],[2,95],[3,120],[4,93],[5,240],[6,96],[7,92],[8,91]], cuts: [{ from: now - 7300, to: now - 6900 }, { from: now - 300000, to: now - 299000 }] } };
    // Dec 18: the ping kept by hour on the NAS, per period (2 h / 6 h / a day)
    const mk = (days, step) => { const n = days * 86400 / step, from = Math.floor(now / step) * step + step - days * 86400;
      return { from, step, med: Array.from({ length: n }, (_, i) => i < n / 3 ? null : 85 + (i % 7) * 3), max: Array.from({ length: n }, (_, i) => i < n / 3 ? null : 120 + (i % 5) * 60) }; };
    state.netq.hist = { since: now - 60 * 86400, 7: mk(7, 7200), 30: mk(30, 21600), 90: mk(90, 86400) };
    let last = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { const c = JSON.parse(o.body); console.log('SENT ' + c.command); last = c; return new Response('{}'); }
      if (u.includes('-hb/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(hb) }) + '\n');
      if (u.includes('-st/json')) { let cmd = {}; try { cmd = JSON.parse(last.command); } catch (e) {}
        const body = cmd.op === 'net' ? { net } : cmd.op === 'act' ? { result: '✓ اتعمل' } : { state };
        return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: last && last.id, kind: 'devices', ...body }) }) + '\n'); }
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  const S = '' + require('os').tmpdir() + '/cc-';
  await p.evaluate(() => document.querySelector('.nav [data-t=net]').click()); await p.waitForTimeout(2500);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-net0.png' });
  await p.evaluate(() => document.querySelector('#nt_line').click()); await p.waitForTimeout(800); await p.screenshot({ path: require('os').tmpdir() + '/cc-netq.png' });
  const cap = async () => p.$eval('.pingchart.per > small', (e) => e.textContent).catch(() => '');
  for (const [n, w] of [[30, 'الشهر ده'], [90, 'آخر ٣ شهور'], [7, 'الأسبوع ده']]) {
    await p.evaluate((n) => document.querySelector(`[data-per="${n}"]`).click(), n); await p.waitForTimeout(300);
    const c = await cap(); if (!c.includes(w)) errs.push(`ping chart for ${n}: ${c}`);
    if (n === 90) { await p.screenshot({ path: require('os').tmpdir() + '/cc-netq90.png' }); if (!c.includes('بيتسجل من')) errs.push('no «since» on 3 months: ' + c); }
  }
  if (!(await p.$('.pingchart.per rect.cut'))) errs.push('the cut is not on the week chart');
  // Dec 18: «عايز timeline خفيف كده يظهرلي البينج كده امتي»: marks under the chart (days on the week) and a finger read-out
  const marks = await p.$$eval('.pingchart .pcx small', (l) => l.map((e) => e.textContent));
  if (marks.length < 5 || marks.length > 8) errs.push('week marks: ' + JSON.stringify(marks));
  const bx = await (await p.$('#pcw')).boundingBox();
  await p.mouse.move(bx.x + bx.width * 0.8, bx.y + bx.height / 2); await p.mouse.down(); await p.waitForTimeout(250);
  const tip = await p.$eval('#pctip', (e) => e.textContent); const on = await p.$eval('#pcw', (e) => e.classList.contains('on'));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-netq-tip.png' }); await p.mouse.up();
  if (!on || !/ms/.test(tip) || !tip.includes('أعلى')) errs.push('finger read-out: ' + on + ' ' + tip);
  if (!(await p.$('.powview'))) errs.push('the drag on the chart closed the page');
  for (const [n, re] of [[30, /\S/], [90, /\S/]]) { await p.evaluate((n) => document.querySelector(`[data-per="${n}"]`).click(), n); await p.waitForTimeout(200);
    const mm = await p.$$eval('.pingchart .pcx small', (l) => l.map((e) => e.textContent)); if (!mm.length || !mm.every((x) => re.test(x))) errs.push(n + ' marks: ' + JSON.stringify(mm)); }
  await b.close(); console.log(errs.join('|') || 'no errors'); return;
  await p.screenshot({ path: require('os').tmpdir() + '/cc-net1.png' });
  await p.evaluate(() => document.querySelector('#ntoff').click()); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('.netrow[data-mac=c]').click()); await p.waitForTimeout(400);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-net2.png' });
  await p.evaluate(() => document.querySelector('.hostmenu [data-i="1"]').click()); await p.waitForTimeout(2000);
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
