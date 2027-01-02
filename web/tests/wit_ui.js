// Dec 31 (he said «اعملي زرار في اعدادات فريده بالردود اللي بتتعلمها بحيث ممكن اضيف او امسح او اعدل فيهم», «سميه شخصيه فريدة»):
// the settings' «شخصية فريدة» tile opens her replies; he adds one, edits one (the pencil fills the boxes) and removes one, each sent to the house
// as farida_wit_edit; the list follows the house's answer; «رجوع» lands on the settings; in English no Arabic of ours is left on the page's own words.
const { chromium } = require('playwright'); const T = require('os').tmpdir() + '/cc-wit-';
async function page(b, lang) {
  const p = await b.newPage({ viewport: { width: 412, height: 915 } }); p.errs = []; p.on('pageerror', (e) => p.errs.push(lang + ': ' + e.message));
  let wit = [{ t: 'كده عيب. ربنا يسامحك', w: 'لما حد يشتمها', by: 'his' }, { t: 'ازغط بط', w: 'لما حد يقول «what» بس', by: 'his' }, { t: 'يا واد يا لعيب', w: 'a child wins', by: 'learned' }, { t: 'كله في الجون', w: 'something went perfectly right', by: 'book' }];
  const cmds = []; p.sent = () => cmds.map((c) => JSON.parse(c.command)).filter((c) => c.op === 'farida_wit_edit');
  await p.exposeFunction('nasLan', (url, body) => {   // the house's LAN door, as farida_tab_ui.js fakes it
    const u = new URL(url), now = Date.now() / 1000;
    if (u.pathname === '/cc/ping') return [200, JSON.stringify({ ok: true, agent: 'abc1234', t: now, via: 'lan' })];
    if (u.pathname === '/cc/in/cmd') { const o = JSON.parse(body), c = JSON.parse(o.command); cmds.push(o);
      if (c.op === 'farida_wit_edit') { if (c.do !== 'add') wit = wit.filter((x) => x.t !== c.old); if (c.do !== 'del') wit.unshift({ t: c.t, w: c.w, by: 'his' }); }
      return [200, JSON.stringify({ ok: true, via: 'lan' })]; }
    if (u.pathname.startsWith('/cc/out/')) { const last = cmds[cmds.length - 1], c = last ? JSON.parse(last.command) : {};
      const r = c.op === 'farida_wit' ? { id: last.id, kind: 'devices', farida_wit: { wit } } : c.op === 'farida_wit_edit' ? { id: last.id, kind: 'devices', farida_wit: { wit }, result: c.do === 'del' ? '✓ فريدة نسيت الرد ده' : '✓ فريدة حفظت الرد' } : null;
      return [200, JSON.stringify({ t: now, items: r && u.pathname.split('/')[3] === 'st' ? [{ t: now, m: r }] : [], via: 'lan' })]; }
    return [404, '{}'];
  });
  await p.addInitScript((lang) => {
    localStorage.setItem('lang', lang); localStorage.setItem('newSeen', '9999'); localStorage.setItem('homeSecret', 'ab'.repeat(24)); localStorage.setItem('lanBase', 'http://10.0.0.5:8973'); localStorage.setItem('devState', JSON.stringify({ cams: [], clips: [], problems: [] }));
    const of = window.fetch.bind(window);
    window.fetch = (u, o) => { u = String(u); if (/^https?:\/\/(?!localhost)/.test(u)) return Promise.resolve(new Response(u.includes('generativelanguage') ? '{"models":[]}' : '')); return of(u, o); };
    window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then(([c, t]) => window.__lanCb(id, c, t))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل ✅', versionCode: 181, uiVersion: 1, queue: 0, hasGeminiKey: true, batteryOk: true, fullScreenOk: true })
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'getGeminiKey' ? () => 'AIzaTest'
      : k === 'takeBlocked' ? () => '[]' : k === 'getLanBase' || k === 'getWaiting' || k === 'getQuestion' ? () => '' : k === 'isAirplane' ? () => false : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, lang);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('.nav [data-t=settings]').click()); await p.waitForTimeout(900); return p;
}
(async () => {
  const b = await chromium.launch(), errs = [];
  { const p = await page(b, 'ar'), lines = () => p.$$eval('.fwit .fwline span', (e) => e.map((x) => x.textContent)), sent = async () => p.sent();
    if (!/شخصية فريدة/.test(await p.textContent('#swit b').catch(() => ''))) errs.push('no «شخصية فريدة» tile in the settings');
    await p.evaluate(() => document.querySelector('#swit').click()); await p.waitForTimeout(1500);
    let l = await lines(); if (l.length !== 4 || !/لما حد يشتمها ← كده عيب. ربنا يسامحك/.test(l[0])) errs.push('her replies are not listed: ' + l);
    if ((await p.$$eval('.fwit .fmsec', (e) => e.length)) !== 3) errs.push('not three kinds (his, learnt, film lines)');
    // add
    await p.click('#fwadd'); await p.waitForTimeout(200); if ((await sent()).length) errs.push('an empty reply was sent');
    await p.fill('#fww', 'لما حد يقول «إزاي» بس'); await p.fill('#fwt', 'زي السكر في الشاي'); await p.click('#fwadd'); await p.waitForTimeout(1500);
    let s = await sent(); if (!(s.length === 1 && s[0].do === 'add' && s[0].t === 'زي السكر في الشاي' && /إزاي/.test(s[0].w))) errs.push('add: ' + JSON.stringify(s));
    l = await lines(); if (l.length !== 5 || !/زي السكر في الشاي/.test(l[0])) errs.push('the new reply is not on the list'); if (await p.inputValue('#fwt')) errs.push('the boxes were not emptied');
    // edit: the pencil fills the boxes, the save sends the old line with the new
    await p.evaluate(() => [...document.querySelectorAll('.fwit .fwed')].find((x) => x.dataset.t === 'ازغط بط').click()); await p.waitForTimeout(300);
    if ((await p.inputValue('#fwt')) !== 'ازغط بط' || (await p.isHidden('#fwno')) || !/احفظ التعديل/.test(await p.textContent('#fwadd'))) errs.push('the pencil did not fill the boxes');
    await p.fill('#fwt', 'ازغط بطة'); await p.click('#fwadd'); await p.waitForTimeout(1500);
    s = await sent(); if (!(s.length === 2 && s[1].do === 'set' && s[1].old === 'ازغط بط' && s[1].t === 'ازغط بطة')) errs.push('edit: ' + JSON.stringify(s[1]));
    l = await lines(); if (l.some((x) => /ازغط بط$/.test(x)) || !l.some((x) => /ازغط بطة/.test(x))) errs.push('the edited reply: ' + l);
    await p.evaluate(() => [...document.querySelectorAll('.fwit .fwed')].find((x) => x.dataset.t === 'كله في الجون').click()); await p.waitForTimeout(300); if (!(await p.inputValue('#fww'))) errs.push('the pencil lost its «when»'); await p.click('#fwno');
    // remove
    await p.evaluate(() => [...document.querySelectorAll('.fwit .fwdel')].find((x) => x.dataset.t === 'يا واد يا لعيب').click()); await p.waitForTimeout(1500);
    s = await sent(); if (!(s.length === 3 && s[2].do === 'del' && s[2].old === 'يا واد يا لعيب')) errs.push('del: ' + JSON.stringify(s[2]));
    if ((await lines()).some((x) => /لعيب/.test(x))) errs.push('the removed reply is still listed');
    const ic = await p.$$eval('.fwit .fwline .opt svg', (e) => e.every((x) => x.getAttribute('fill') === 'currentColor' && x.getBoundingClientRect().width > 10)); if (!ic) errs.push('the icons');
    const box = await p.evaluate(() => { const W = innerWidth; return [...document.querySelectorAll('.fwit input, .fwit #fwadd, .fwit .fwline .opt')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < 0 || r.right > W); }).length; }); if (box) errs.push(box + ' controls off the screen');
    if (!(await p.isHidden('#fwno'))) errs.push('«إلغاء» shows with nothing being edited');
    await p.screenshot({ path: T + 'ar.png' });
    await p.click('.sheetback button'); await p.waitForTimeout(800); if ((await p.$('.fwit')) || !(await p.$('#setarr'))) errs.push('«رجوع» did not land on the settings');
    errs.push(...p.errs); await p.close(); }
  { const p = await page(b, 'en'); await p.evaluate(() => document.querySelector('#swit').click()); await p.waitForTimeout(1500);
    const ar = await p.$$eval('#swit b, #swit small, .fwit h3, .fwit .rhint, .fwit .fmsec, .fwit #fwadd', (e) => e.map((x) => x.textContent).filter((x) => /[\u0600-\u06FF]/.test(x)));
    const ph = await p.$$eval('.fwit input', (e) => e.map((x) => x.placeholder).filter((x) => /[\u0600-\u06FF]/.test(x.replace(/«[^»]*»/g, ''))));
    if (ar.length || ph.length) errs.push('still Arabic in English: ' + ar.concat(ph).join(' | ')); await p.screenshot({ path: T + 'en.png' }); errs.push(...p.errs); await p.close(); }
  await b.close(); console.log(errs.length ? errs.join('\n') : 'no errors'); process.exit(errs.length ? 1 : 0);
})();
