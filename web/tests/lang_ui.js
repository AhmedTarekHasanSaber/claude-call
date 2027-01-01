// The app in English (he asked Dec 16: «اعدادات اللغه فال app بحيث يخلي ال app كله انجليزي بكل تفاصيله»): settings →
// «اللغة» → English turns the whole app English (left to right, English numbers), every tab and the devices page show
// no Arabic word; back to «العربي» it is Arabic and right to left again. The NAS is told the language.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => {
    const hb = { t: Date.now() / 1000 - 60, agent: "x", today_mb: 1800, month_mb: 21000, lines: [{ n: "خط الـ 225 جيجا", on: true, left: 204.77, gb: 225, gw: "10.0.2.1" }, { n: "خط الـ 140 جيجا", on: false, left: 140, gb: 140, gw: "10.0.1.1" }] };
    const state = { speaker: true, cats: [], tags: [], tv: "asleep", cams: [{ name: "Cam2", label: "البوابة", ok: true, net: true }, { name: "Cam3", label: "Outdoor", ok: true, net: true }],
      hosts: { router: { name: "الراوتر", on: true }, mac: { name: "الماك", on: false } }, clips: [], problems: [], yasmina: {}, clips_url: "http://nas:8973" };
    window.__cmds = []; let lastId = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body); lastId = j.id; window.__cmds.push(j.command || ''); } catch (e) {} return new Response('{}'); }
      if (u.includes('-hb/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(hb) }) + '\n');
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: lastId, kind: 'devices', state, result: 'اتحفظ' }) }) + '\n');
      if (u.includes('generativelanguage')) return new Response('{}', { status: 500 });
      return of(u, o); };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  const arabic = () => p.evaluate(() => { const out = []; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n; while ((n = w.nextNode())) { const el = n.parentElement; if (!el || el.closest('[data-noi18n]') || !el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
      if (/[\u0600-\u06FF]/.test(n.nodeValue)) out.push(n.nodeValue.trim().slice(0, 60)); } return out; });
  await p.evaluate(() => document.querySelector('.nav [data-t=settings]').click()); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('#slang').click()); await p.waitForTimeout(700);
  if (!(await p.$('#langs [data-lang=en]'))) errs.push('no language row in settings');
  await p.evaluate(() => document.querySelector('#langs [data-lang=en]').click());
  await p.waitForTimeout(3500);
  const dir = await p.evaluate(() => [document.documentElement.dir, localStorage.getItem('lang')]);
  if (dir.join() !== 'ltr,en') errs.push('after English: ' + dir.join());
  for (const t of ['home', 'recents', 'cams', 'net', 'callers', 'settings']) {
    await p.evaluate((t) => document.querySelector('.nav [data-t=' + t + ']').click(), t); await p.waitForTimeout(t === 'home' ? 1500 : 2500);
    const a = await arabic(); if (a.length) errs.push(t + ' still Arabic: ' + JSON.stringify(a.slice(0, 5)));
    await p.screenshot({ path: require('os').tmpdir() + '/cc-en-' + t + '.png' });
  }
  if (!(await p.evaluate(() => window.__cmds.some((c) => /"lang":"en"/.test(c))))) errs.push('the NAS was not told the language');
  await p.evaluate(() => document.querySelector('.nav [data-t=devs]').click()); await p.waitForTimeout(2500);
  const a = await arabic(); if (a.length) errs.push('devices still Arabic: ' + JSON.stringify(a.slice(0, 5)));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-en-devices.png' });
  // numbers in English digits, nothing in Arabic-Indic
  if (await p.evaluate(() => /[\u0660-\u0669]/.test(document.body.innerText))) errs.push('Arabic digits left');
  await p.evaluate(() => { document.querySelector('.sheetback button') && document.querySelector('.sheetback button').click(); }); await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector('.nav [data-t=settings]').click()); await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelector('#slang').click()); await p.waitForTimeout(700);
  await p.evaluate(() => document.querySelector('#langs [data-lang=ar]').click()); await p.waitForTimeout(3000);
  const back = await p.evaluate(() => [document.documentElement.dir, localStorage.getItem('lang'), document.querySelector('.nav [data-t=settings]').textContent.trim()]);
  if (back[0] !== 'rtl' || back[1] !== 'ar' || !/الإعدادات/.test(back[2])) errs.push('back to Arabic: ' + back.join());
  console.log(errs.join(' | ') || 'no errors'); await b.close();
})();
