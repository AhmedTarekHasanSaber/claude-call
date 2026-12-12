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
  await p.evaluate(() => (document.querySelector('.nav [data-t=settings]').click(), document.querySelector('#devs').click())); await p.waitForTimeout(2500);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-net0.png' });
  await p.evaluate(() => document.querySelector('[data-tile=netq]').click()); await p.waitForTimeout(800); await p.screenshot({ path: require('os').tmpdir() + '/cc-netq.png' }); await b.close(); console.log(errs.join('|') || 'no errors'); return;
  await p.screenshot({ path: require('os').tmpdir() + '/cc-net1.png' });
  await p.evaluate(() => document.querySelector('#ntoff').click()); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('.netrow[data-mac=c]').click()); await p.waitForTimeout(400);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-net2.png' });
  await p.evaluate(() => document.querySelector('.hostmenu [data-i="1"]').click()); await p.waitForTimeout(2000);
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
