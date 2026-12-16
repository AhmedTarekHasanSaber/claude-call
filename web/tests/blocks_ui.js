// «الحاجات الممنوعة»: the list from the NAS, «رجّعه» sends the right undo (unblock / resume / schedule off);
// the usage page's «اوقفه» sends a block for that device; Gemini key lives in «الاتصال ومساعد البيت»; the home
// card has only the two buttons.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = [], sent = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); else if (m.text().startsWith('SENT ')) sent.push(m.text().slice(5)); });
  await p.addInitScript(() => {
    const now = Date.now() / 1000;
    const blocks = [{ id: "ab12", kind: "name", label: "Google Drive / Photos", where: "الماك", used_mb: 1840, title: "Google Drive / Photos على الماك", at: now - 3600, state: "on", note: "" },
      { id: "cd34", kind: "name", label: "Google Drive / Photos", where: "كل البيت", mac: "all", used_mb: 2300, title: "Google Drive / Photos على كل البيت", at: now - 600, state: "off", note: "" },
      { id: "wu", kind: "wu", label: "Windows Update (تحديثات ويندوز)", where: "كل البيت", used_mb: 0, title: "تحديثات ويندوز على كل البيت", at: 0, state: "on", note: "" },
      { id: "p:aa", kind: "pause", mac: "aa", title: "النت مقطوع عن Kid-Phone", until: 0, state: "on" },
      { id: "s:bb", kind: "sched", mac: "bb", title: "النت بيتقطع عن التابلت كل ليلة من 23:00 لـ 07:00", state: "on" }];
    const usage = { days14: [], house14: [], from: "2026-11-15", updated: now, devices: [{ mac: "pc", name: "PC", today: [900, [["YouTube", 800]]], d14: [] }] };
    let last = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { const c = JSON.parse(o.body); console.log('SENT ' + c.command); last = c; return new Response('{}'); }
      if (u.includes('-hb/json')) return new Response('');
      if (u.includes('-st/json')) { let cmd = {}; try { cmd = JSON.parse(last.command); } catch (e) {}
        const body = cmd.op === 'blocks' ? { blocks } : cmd.op === 'act' ? { result: '✓ تمام' } : cmd.op === 'usage' ? { usage } : { state: { usage, cats: [], tags: [], cams: [], hosts: {}, power: { cuts: [] }, problems: [] } };
        return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: last && last.id, kind: 'devices', ...body }) }) + '\n'); }
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2000);
  if (await p.$('.hero-in')) errs.push('hero title still there');
  await p.click('.nav [data-t=settings]'); await p.waitForTimeout(500);
  if (await p.$('#gk')) errs.push('Gemini key still on the settings page');
  await p.click('#conn'); await p.waitForTimeout(400);
  if (!(await p.$('.sheet #gk')) || !(await p.$('.sheet #getkey'))) errs.push('Gemini key not in the connection sheet');
  await p.click('#cnx'); await p.waitForTimeout(500);
  await p.click('.nav [data-t=net]'); await p.waitForTimeout(600);   // Dec 16: «الحاجات الممنوعة» lives in «الشبكة»
  await p.click('#blocks'); await p.waitForTimeout(2500);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-blocks.png' });
  const lines = await p.$$eval('.blkview .blkline', (r) => r.map((x) => x.textContent)); if (lines.length !== 3) errs.push('lines: ' + lines.length);
  if ((await p.$$('.blkview .bused')).length !== 2 || !(await p.$('.blkview .bused.bad'))) errs.push('usage badges');
  if ((await p.$$('.blkview .blkline .bdot')).length) errs.push('a second icon next to the lock');
  const undo = async (id) => { await p.click(`[data-un="${id}"]`); await p.waitForTimeout(300); await p.evaluate(() => document.querySelector('.hostmenu [data-i="0"]').click()); await p.waitForTimeout(2000); };
  await p.click('[data-lk="ab12"]'); await p.waitForTimeout(200);
  if (!(await p.$('[data-lk="ab12"].open'))) errs.push('lock did not open at once');
  await p.waitForTimeout(400); await p.screenshot({ path: require('os').tmpdir() + '/cc-blocks2.png' }); await p.waitForTimeout(1500);
  if (!(await p.$('[data-lk="cd34"].open'))) errs.push('off item not shown open');
  await p.click('[data-lk="cd34"]'); await p.waitForTimeout(2000);
  if (!sent.some((t) => t.includes('"what":"block"') && t.includes('"scope":"all"'))) errs.push('no relock: ' + sent.join(' '));
  await undo('p:aa'); await undo('s:bb');
  if (!sent.some((t) => t.includes('"what":"unblock"') && t.includes('"id":"ab12"'))) errs.push('no unblock: ' + sent.join(' '));
  if (!sent.some((t) => t.includes('"what":"resume"') && t.includes('"mac":"aa"'))) errs.push('no resume');
  if (!sent.some((t) => t.includes('"what":"sched"') && t.includes('"mac":"bb"'))) errs.push('no schedule off');
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
