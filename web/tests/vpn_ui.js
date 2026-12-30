// Dec 30 (he asked: a switch on the Network page to turn the router's VPN on / off): the row shows the router's state;
// off asks «تقفل الـ VPN؟» first, sends {op:"vpn",set:false}, «بيقفل…» till the house says it's off; on goes at once;
// an older house (no vpn in its answer) says so and the switch stays disabled.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = [], sent = []; p.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  p.on('console', m => { if (m.type() === 'error' && !/CORS|Failed to load/.test(m.text())) errs.push(m.text()); else if (m.text().startsWith('SENT ')) sent.push(m.text().slice(5)); });
  await p.addInitScript(() => {
    const now = Date.now() / 1000; window.__vpn = { on: true, state: '2' }; window.__old = localStorage.getItem('tOld') ? 1 : 0; if (window.__old) localStorage.removeItem('vpnState');
    const hb = { t: now - 30, agent: 'abc', problems: [], today_mb: 900, month_mb: 5000 };
    let q = []; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body); q.push(j); console.log('SENT ' + j.command); } catch (e) {} return new Response('{}'); }
      if (u.includes('-hb/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(hb) }) + '\n');
      if (u.includes('-st/json')) {
        const out = q.splice(0).map((last) => { let c = {}; try { c = JSON.parse(last.command); } catch (e) {}
        const m = { id: last.id, kind: 'devices', state: { agent: 'abc', cams: [], cats: [], tags: [], hosts: {}, yasmina: {}, problems: [] } };
        if (c.op === 'vpn' && !window.__old) {
          if (c.set !== undefined) { window.__vpn = { on: c.set, state: c.set ? '1' : '0' }; m.vpn = { state: 'doing' }; }
          else { if (window.__vpn.on && window.__vpn.state === '1') window.__vpn.state = '2'; m.vpn = window.__vpn; } }
        return JSON.stringify({ event: 'message', message: JSON.stringify(m) }) + '\n'; });
        return new Response(out.join('')); }
      return of(u, o); };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  await p.click('.nav [data-t=net]'); await p.waitForTimeout(3000);
  const sub = () => p.$eval('#vpnl', (e) => e.textContent);
  const on = () => p.$eval('#vpnsw', (e) => e.classList.contains('on'));
  if (!/شغال/.test(await sub()) || !(await on())) errs.push('start: ' + await sub());
  await p.click('#vpnsw'); await p.waitForTimeout(500);
  if (!(await p.$('.sheet [data-go]'))) errs.push('off did not ask');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-vpn1.png' });
await p.click('.sheet [data-go]'); await p.waitForTimeout(600);
  if (!sent.includes('{"op":"vpn","set":false}')) errs.push('sent: ' + sent.join(' '));
  await p.waitForTimeout(6000);
  if (!/مقفول/.test(await sub()) || await on()) errs.push('after off: ' + await sub());
  await p.click('#vpnsw'); await p.waitForTimeout(400);
  if (await p.$('.sheet [data-go]')) errs.push('on asked');
  if (!sent.includes('{"op":"vpn","set":true}')) errs.push('on not sent');
  await p.waitForTimeout(9000);
  if (!/شغال/.test(await sub()) || !(await on())) errs.push('after on: ' + await sub());
  await p.screenshot({ path: require('os').tmpdir() + '/cc-vpn2.png' });
  // an older house
  await p.evaluate(() => { localStorage.setItem('tOld', '1'); }); await p.reload(); await p.waitForTimeout(2500);
  await p.click('.nav [data-t=net]'); await p.waitForTimeout(3000);
  if (!/مش بيعرف/.test(await sub()) || !(await p.$('#vpnsw[disabled]'))) errs.push('old house: ' + await sub());
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
