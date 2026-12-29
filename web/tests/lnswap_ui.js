// Dec 29 (he asked: one line active, the other stand by; a hold on either swaps them, in step with the router):
// each line shows its role; a long press on a line's row (not on the rest of the card: Arrange keeps that) asks
// «تبدّل الخطين؟», sends wan_swap {to: the standby}, shows «بيبدّل…» until the house says done, then the new roles;
// a failure says why and puts the old roles back. A short tap still opens the page as before.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = [], sent = []; p.on('pageerror', e => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1])); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); else if (m.text().startsWith('SENT ')) sent.push(m.text().slice(5)); });
  await p.addInitScript(() => {
    const now = Date.now() / 1000, days14 = [...Array(14)].map((_, i) => new Date(Date.now() - (13 - i) * 864e5).toISOString().slice(0, 10));
    const L = (role0, role1) => [{ unit: '0', name: 'خط الـ 140 جيجا', on: true, role: role0, if: 'vlan2', gb: 140, day: 15, used_gb: 100, today_gb: 3, known_from: days14[0], left_gb: 40 },
      { unit: '1', name: 'خط الـ 225 جيجا', on: true, role: role1, if: 'vlan3', gb: 225, day: 15, used_gb: 20, today_gb: 1, known_from: days14[0], left_gb: 205 }];
    window.__roles = ['active', 'standby']; window.__fail = 0;
    const usage = () => ({ days14, house14: Array(14).fill(1000), from: days14[0], names_from: days14[0], devices: [{ mac: 'a', name: 'PC', today: [100, []], month: [900, []] }], lines: L(...window.__roles) });
    const hb = { t: now - 30, agent: 'abc', problems: [], today_mb: 900, month_mb: 5000 };
    let last = null, n = 0; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body); last = j; console.log('SENT ' + j.command); } catch (e) {} return new Response('{}'); }
      if (u.includes('-hb/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(hb) }) + '\n');
      if (u.includes('-st/json')) {
        let c = {}; try { c = JSON.parse(last.command); } catch (e) {}
        let m = { id: last && last.id, kind: 'devices', state: { agent: 'abc', cams: [], cats: [], tags: [], hosts: {}, yasmina: {}, problems: [], usage: usage() }, usage: usage() };
        if (c.op === 'wan_swap' && c.to) { n = 0; m.swap = { state: 'doing' }; m.result = 'بيبدّل'; }
        if (c.op === 'wan_swap' && c.look) { n++;
          if (n < 2) m.swap = { state: 'doing' };
          else if (window.__fail) m.swap = { state: 'failed', why: 'النت مارجعش على الخط الجديد في دقيقة ونص، فرجّعت الراوتر زي ما كان' };
          else { window.__roles = ['standby', 'active']; m.swap = { state: 'done', say: 'خط الـ 225 جيجا بقى الشغال', roles: { 0: 'standby', 1: 'active' } }; } }
        return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(m) }) + '\n'); }
      return of(u, o); };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('#housecard [data-h=usage]').click()); await p.waitForTimeout(2500);
  const roles = () => p.$$eval('.planbar.lines .lnrow', (a) => a.map((e) => (e.querySelector('.lnrole') || {}).textContent || '-').join(','));
  if ((await roles()) !== 'شغال,احتياطي') errs.push('roles: ' + await roles());
  // a short tap still opens the lines page (no swap question)
  await p.evaluate(() => document.querySelector('#plan').click()); await p.waitForTimeout(500);
  if (!(await p.$('.lnedit')) || await p.$('.lnswap')) errs.push('a tap did not open the lines page');
  await p.click('#lnx'); await p.waitForTimeout(500);
  const hold = async (sel) => { const r = await (await p.$(sel)).boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + 10); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(400); };
  await hold('.planbar.lines .lnrow[data-u="0"]');
  if (!(await p.$('.lnswap'))) errs.push('a hold did not ask');
  if (await p.$('.lnedit')) errs.push('the hold also opened the lines page');
  if (await p.$('.arrbar')) errs.push('the hold started Arrange');
  const q = await p.$eval('.lnswap', (e) => e.textContent.replace(/\s+/g, ' '));
  if (!/225 جيجا\s*هيبقى الشغال/.test(q) || !/140 جيجا\s*هيبقى الاحتياطي/.test(q)) errs.push('the question: ' + q);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-lnswap1.png' });
  await p.click('.lnswap [data-go]'); await p.waitForTimeout(700);
  if (!sent.some((t) => t === '{"op":"wan_swap","to":"1"}')) errs.push('sent: ' + sent.join(' '));
  if ((await roles()) !== 'بيبدّل…,بيبدّل…') errs.push('while swapping: ' + await roles());
  await p.waitForTimeout(16000);
  if ((await roles()) !== 'احتياطي,شغال') errs.push('after: ' + await roles());
  // a failure: why, and the old roles back
  await p.evaluate(() => { window.__fail = 1; });
  await hold('.planbar.lines .lnrow[data-u="1"]'); await p.click('.lnswap [data-go]'); await p.waitForTimeout(16000);
  if ((await roles()) !== 'احتياطي,شغال') errs.push('after a failure: ' + await roles());
  const t = await p.evaluate(() => [...document.querySelectorAll('.toast, #toast')].map((e) => e.textContent).join(' '));
  if (!/رجّعت الراوتر زي ما كان/.test(t)) errs.push('no why: ' + t);
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
