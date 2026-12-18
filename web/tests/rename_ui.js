// Dec 17: «لما ادوس دوسه طويله علي اسم اي جهاز اقدر اعمله rename»: a long press on a device row opens its name, «احفظ»
// sends act rename {mac, name}, the row shows the new name at once; a plain tap still opens its menu
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, hasTouch: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const now = Date.now() / 1000;
    const net = [{ mac: "aa:bb:cc:dd:ee:01", name: "HUAWEI_Tablet", host: "", ip: "10.0.0.6", on: true, first: now - 9e5, last: now - 60, mb: 146 },
      { mac: "aa:bb:cc:dd:ee:02", name: "Hair-TV", host: "", ip: "10.0.0.201", on: true, first: now - 9e5, last: now - 60, mb: 65 }];
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [], agent: "x", tv: "on", live: false, yasmina: {}, hosts: {}, power: { cuts: [] }, problems: [] };
    window.__sent = []; let last = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { const c = JSON.parse(o.body); last = c; try { window.__sent.push(JSON.parse(c.command)); } catch (e) {} return new Response('{}'); }
      if (u.includes('-hb/json')) return new Response('');
      if (u.includes('-st/json')) { let cmd = {}; try { cmd = JSON.parse(last.command); } catch (e) {}
        if (cmd.op === 'act' && cmd.what === 'rename') net.forEach((x) => { if (x.mac === cmd.mac) x.name = cmd.name; });
        const info = { mac: cmd.mac, name: 'HUAWEI_Tablet', f: { ip: '10.0.0.6', type: 'Random', decision: 'Reserve IP', issue: 'kids tablet' },
          opts: { type: ['Fixed', 'Random', 'Unknown', 'Blocked', 'Decommissioned'], decision: ['Reserve IP', 'Reserve IP + No Internet', 'Allow (no reservation)', 'Block', 'Ask', 'Decommissioned'] },
          ip_now: '10.0.0.6', on: true };
        const body = cmd.op === 'net' ? { net } : cmd.op === 'devinfo' ? { devinfo: info } : cmd.op === 'act' ? { result: cmd.what === 'devfields' ? 'اتحفظ' : 'اسمه بقى ' + cmd.name } : { state };
        return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: last && last.id, kind: 'devices', ...body }) }) + '\n'); }
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('.nav [data-t=net]').click()); await p.waitForTimeout(2000);
  await p.evaluate(() => document.querySelector('#nt_net').click()); await p.waitForTimeout(2500);
  const row = await p.$('.netrow[data-mac="aa:bb:cc:dd:ee:01"]'); const bx = await row.boundingBox();
  await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(500);
  if (await p.$('.hostmenu')) errs.push('the long press also opened the device menu');
  const v = await p.$eval('#rnv', (e) => e.value).catch(() => null);
  if (v !== 'HUAWEI_Tablet') errs.push('rename sheet: ' + v);
  // Dec 18: the sheet's other columns show with it: status / decision as the sheet's dropdowns, reserved IP, notes, live state
  await p.waitForTimeout(2500);
  const f = await p.evaluate(() => ({ t: document.querySelector('#rn_type').value, d: document.querySelector('#rn_decision').value,
    ip: document.querySelector('#rn_ip').value, n: document.querySelector('#rn_issue').value, dis: document.querySelector('#rn_decision').disabled,
    live: document.querySelector('#rnlive').textContent, cls: document.querySelector('#rn_type').className }));
  if (f.t !== 'Random' || f.d !== 'Reserve IP' || f.ip !== '10.0.0.6' || f.n !== 'kids tablet' || f.dis) errs.push('sheet columns: ' + JSON.stringify(f));
  if (!f.live.includes('10.0.0.6') || !f.cls.includes('h-orange')) errs.push('live / colour: ' + JSON.stringify(f));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-rename.png' });
  await p.selectOption('#rn_decision', 'Block'); await p.fill('#rn_issue', 'kids tablet, blocked at night');
  await p.fill('#rnv', "Layan's"); await p.click('#rnok'); await p.waitForTimeout(300);
  if (!(await p.$eval('#rnh', (e) => e.classList.contains('bad')).catch(() => false))) errs.push("a ' was let through");
  await p.fill('#rnv', '  Layan   Tablet '); await p.click('#rnok'); await p.waitForTimeout(2500);
  const s = await p.evaluate(() => window.__sent.filter((c) => c.what === 'rename'));
  if (s.length !== 1 || s[0].mac !== 'aa:bb:cc:dd:ee:01' || s[0].name !== 'Layan Tablet') errs.push('sent: ' + JSON.stringify(s));
  const fs = await p.evaluate(() => window.__sent.filter((c) => c.what === 'devfields'));
  if (fs.length !== 1 || JSON.stringify(fs[0].f) !== JSON.stringify({ decision: 'Block', issue: 'kids tablet, blocked at night' })) errs.push('fields sent: ' + JSON.stringify(fs));
  const shown = await p.$eval('.netrow[data-mac="aa:bb:cc:dd:ee:01"] b', (e) => e.textContent).catch(() => '');
  if (!shown.includes('Layan Tablet')) errs.push('row shows: ' + shown);
  await p.evaluate(() => document.querySelector('.netrow[data-mac="aa:bb:cc:dd:ee:02"]').click()); await p.waitForTimeout(500);
  if (!(await p.$('.hostmenu'))) errs.push('a tap no longer opens the menu');
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
