// Jan 1, 2027 (he said «انا عايز اي configuration تبقي centralized فالزرار ده و تترتب و تبقي فشكل زراير كويسه»): the settings tab.
// 1) every setting of the app is reached from it, once: each tile opens its page, the page holds its controls, «رجوع» lands back on the settings;
// 2) what moved here is gone from where it was (the people and the places from Farida's tab, the cameras' panel, the tags, the LG's own start);
// 3) at 360x780 and 412x915, Arabic and English: every tile is on the screen, none over another, no word cut;
// 4) a tile says its state without opening it, with its colour (red needs him, amber above usual, green fine).
const { chromium } = require('playwright'); const path = require('path'), T = require('os').tmpdir() + '/cc-settings-';
const TILES = {   // tile -> what its page must hold
  sdevs: '.fplppl #fplmore', fpplopen: '.fpplsheet #fppl', splaces: '.fplaces #fplgopl, .fplaces #fplroad', stune: '.ffolder[data-k=tune]', sme: '.ffolder[data-k=me] #fcall, .ffolder[data-k=me] #fenroll', swit: '.fwit #fwadd, .fwit #fwt',
  fname: '.fname #fnbody', sboard: '.fboard #fbname, .fboard #fbpair', svoice: '.setvoice #voices .chip.on', scallers: '.setcallers #callers .sw', sair: '#qsw, #alsw', alw: '#asdone', slang: '#langs .chip.on',
  perms: '#bat, #fs', conn: '#srv, #gk, #hsec, #ttk, #kbak, #kres', scams: '.camset #cs_list, .camset #cs_tv, .camset #cs_evlive, .camset [data-vkey=clip_vol], .camset [data-vkey=live_vol], .camset [data-ckey=live_player], .camset [data-ckey=clip_player], .camset #dnd_sch, .camset [data-dw]',
  snet: '#ns_plan, #nsarr #vpnsw, #ns_blocks, #ns_devs', stags: '#tgspk, [data-sayas], [data-cat]', slg: '.hostmenu [data-i="0"], .hostmenu [data-i="1"]', issues: '#ishouse', tests: '.hostmenu' };
const ALL = Object.keys(TILES).concat(['fullcheck', 'upd']);
async function page(b, w, h, lang) {
  const p = await b.newPage({ viewport: { width: w, height: h } }); p.errs = [];
  p.on('pageerror', (e) => p.errs.push(w + lang + ': ' + e.message));
  await p.addInitScript((lang) => {
    const now = Date.now() / 1000; localStorage.setItem('lang', lang); localStorage.setItem('newSeen', '9999'); localStorage.setItem('homeSecret', 'ab'.repeat(24));
    const state = { speaker: true, cats: [['bag', 'الشنط']], tags: [{ name: 'شنطة', off: [] }, { name: 'مفاتيح', off: ['*'] }], cams_tv: true, tv: 'on', live: false, yasmina: {}, hosts: {}, problems: [{ key: 'x', title: 'خدمة واقفة', detail: 'بتتصلح', since: now - 999 }],
      cams: [{ name: 'Cam1', ok: true }, { name: 'Cam2', ok: false }], clips: [], camset: { clip_vol: 0, live_vol: 26, live_player: 'claude', clip_player: 'vlc', event_live: true }, camdnd: { manual: false, sched: false, from: '23:00', to: '07:00', what: 'sound' } };
    localStorage.setItem('devState', JSON.stringify(state)); window.__sent = [];
    let last = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body); last = j.id; const c = JSON.parse(j.command || '{}'); window.__sent.push(c); if ('speaker' in c) state.speaker = c.speaker; } catch (e) {} return new Response('{}'); }
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: last, kind: 'devices', state, result: '✓', blocks: [], net: [] }) }) + '\n');
      if (/^https?:\/\/(?!localhost)/.test(u)) return new Response('{}'); return of(u, o); };
    window.Native = new Proxy({}, { get: (_, k) => k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل ✅', versionCode: 181, uiVersion: 1, queue: 0, hasGeminiKey: true, batteryOk: true, fullScreenOk: false })
      : k === 'getCallers' ? () => JSON.stringify({ 'claude-chat:c:1': { name: 'فريدة · تجربة', app: 'claude', last: Date.now(), count: 3, ask: true } }) : k === 'getRules' ? () => JSON.stringify({ nas: { on: false } }) : k === 'getGeminiKey' ? () => 'AIzaTest' : k === 'lanFetch' ? (id) => setTimeout(() => window.__lanCb(id, 0, ''), 10)
      : k === 'takeBlocked' ? () => '[]' : k === 'getLanBase' || k === 'getWaiting' || k === 'getQuestion' ? () => '' : k === 'isAirplane' ? () => false : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, lang);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('.nav [data-t=settings]').click()); await p.waitForTimeout(900); return p;
}
const sheets = (p) => p.evaluate(() => [...document.body.children].filter((n) => n.querySelector(':scope > .sheet') && !n._closing).length);
(async () => {
  const b = await chromium.launch(); const errs = [];
  // 1) each tile, its page, and back
  { const p = await page(b, 412, 915, 'ar'), on = (await p.$$eval('#setarr .stile', (e) => e.map((x) => x.id)));
    if (on.slice().sort().join() !== ALL.slice().sort().join()) errs.push('the tiles: ' + on);
    for (const [id, need] of Object.entries(TILES)) {
      await p.evaluate((id) => document.getElementById(id).click(), id); await p.waitForTimeout(900);
      for (const q of need.split(/,\s*/)) { const n = await p.$$eval('body > div:not(.carrier) > .sheet ' + q + ', body > div:not(.carrier) > .sheet' + q, (e) => new Set(e.filter((x) => x.getClientRects().length)).size).catch(() => 0); if (!n) errs.push(id + ': no ' + q + ' on its page'); }
      await p.click('.sheetback button'); await p.waitForTimeout(800);
      if ((await sheets(p)) || !(await p.$('.nav [data-t=settings].on')) || !(await p.$('#setarr'))) { errs.push(id + ': «رجوع» did not land on the settings'); await p.evaluate(() => document.querySelectorAll('body > div > .sheet').forEach((x) => x.parentElement.remove())); await p.waitForTimeout(500); } }
    // a page inside a page goes back one at a time
    await p.evaluate(() => document.querySelector('#scams').click()); await p.waitForTimeout(700); await p.evaluate(() => document.querySelector('#cs_list').click()); await p.waitForTimeout(1200);
    if (!(await p.$('[data-camlabel]')) || await p.$('#cmclips')) errs.push('the cameras one by one (with no second clips switch)');
    await p.click('.sheetback button'); await p.waitForTimeout(900); if (!(await p.$('.camset')) || (await sheets(p)) !== 1) errs.push('back from a camera: not its settings page'); await p.click('.sheetback button'); await p.waitForTimeout(800);
    // a choice made inside is on its tile when he comes back
    await p.evaluate(() => document.querySelector('#svoice').click()); await p.waitForTimeout(600); await p.evaluate(() => document.querySelector('#voices [data-v=Kore]').click()); await p.waitForTimeout(300); await p.click('.sheetback button'); await p.waitForTimeout(800);
    if ((await p.$eval('#svoicest', (e) => e.textContent)) !== 'Kore' || (await p.evaluate(() => localStorage.getItem('voice'))) !== 'Kore') errs.push('the voice on its tile');
    await p.evaluate(() => document.querySelector('#sme').click()); await p.waitForTimeout(600); await p.fill('#fcall', 'يا ريس'); await p.dispatchEvent('#fcall', 'change'); await p.click('.sheetback button'); await p.waitForTimeout(800);
    if (!/يا ريس/.test(await p.$eval('#smest', (e) => e.textContent))) errs.push('the name she calls him on its tile');
    await p.evaluate(() => document.querySelector('#stags').click()); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelector('#tgspk').click()); await p.waitForTimeout(600);
    if (!(await p.evaluate(() => window.__sent.some((x) => x.op === 'set' && x.speaker === false)))) errs.push('Yasmina and the tags: not sent'); await p.click('.sheetback button'); await p.waitForTimeout(800);
    if (!/مش بتقولها/.test(await p.textContent('#stags'))) errs.push('the tags tile did not follow: ' + await p.textContent('#stags'));
    await p.evaluate(() => document.querySelector('#slg').click()); await p.waitForTimeout(600); await p.evaluate(() => document.querySelector('.hostmenu [data-i="1"]').click()); await p.waitForTimeout(900);
    if (!(await p.evaluate(() => window.__sent.some((x) => x.what === 'lgtv' && x.v === 'autolaunch' && x.arg === 'off')))) errs.push('the LG\'s own start: not sent');
    // 2) gone from where they were
    const gone = async (t, q) => { await p.evaluate((t) => document.querySelector(`.nav [data-t=${t}]`).click(), t); await p.waitForTimeout(1200); const n = await p.$$eval(q, (e) => e.length); if (n) errs.push(t + ': still has ' + q); };
    await gone('farida', '.ftile[data-t=places], .ftile[data-t=people], #fcall, #fname'); await gone('cams', '#cs_tv, #cs_evlive, [data-ckey], .camvol, #dnd_sch'); await gone('devs', '[data-tile=tags]');
    if (!(await p.$('[data-tile=lgtv]'))) errs.push('no LG tile'); else { await p.evaluate(() => document.querySelector('[data-tile=lgtv]').click()); await p.waitForTimeout(600); if (/التلقائي|لوحده/.test(await p.$eval('.hostmenu', (e) => e.textContent))) errs.push('the LG\'s own start is still in its menu'); }
    errs.push(...p.errs); await p.close(); }
  // 3) on the screen, not over each other, no cut word; 4) the states
  for (const [w, h] of [[360, 780], [412, 915]]) for (const lang of ['ar', 'en']) {
    const p = await page(b, w, h, lang), tag = w + 'x' + h + ' ' + lang + ': ';
    const bad = await p.evaluate(() => { const out = [], W = innerWidth, t = [...document.querySelectorAll('#setarr .stile')], r = t.map((e) => e.getBoundingClientRect());
      t.forEach((e, i) => { const a = r[i]; if (a.left < 0 || a.right > W || a.width < 140 || a.height < 60) out.push(e.id + ' off the screen ' + Math.round(a.left) + '-' + Math.round(a.right));
        r.forEach((c, j) => { if (j > i && a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) out.push(e.id + ' over ' + t[j].id); });
        e.querySelectorAll('b, small').forEach((x) => { const q = x.getBoundingClientRect(); if (x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline' || q.left < a.left || q.right > a.right || q.bottom > a.bottom) out.push(e.id + ' cuts «' + x.textContent + '»'); });
        const mate = r.findIndex((c, j) => j !== i && Math.abs(c.top - a.top) < 2); if (mate >= 0 && Math.abs(r[mate].height - a.height) > 1) out.push(e.id + ' uneven'); if (mate < 0 && a.width < W * .8) out.push(e.id + ' alone in half a row'); });
      const hm = document.querySelector('.home'), nav = document.querySelector('.nav').getBoundingClientRect(); hm.scrollTop = 1e6; const l = t[t.length - 1].getBoundingClientRect(); if (l.bottom > nav.top) out.push('the last tile is under the bar'); return out; });
    if (bad.length) errs.push(tag + bad.join(' | '));
    const st = await p.$$eval('#perms small, #issues small, #scallers small, #scams small, #conn small', (e) => e.map((x) => x.className).join()); if (st !== 'warn,warn,ok,warn,bad') errs.push(tag + 'the states: ' + st);
    if (lang === 'ar' && !(/1 محتاجة تظبيط/.test(await p.textContent('#perms')) && /1 مشكلة/.test(await p.textContent('#issues')) && /الإصدار 181/.test(await p.textContent('#upd')))) errs.push(tag + 'the words of the states');
    if (lang === 'en') { const ar = await p.$$eval('#setarr .sec, #setarr .stile b, #setarr .stile small', (e) => e.map((x) => x.textContent).filter((x) => /[\u0600-\u06FF]/.test(x))); if (ar.length) errs.push(tag + 'still Arabic: ' + ar.join(' | ')); }
    await p.evaluate(() => { document.querySelector('.home').scrollTop = 0; }); await p.setViewportSize({ width: w, height: 2400 }); await p.waitForTimeout(300); await p.screenshot({ path: T + w + lang + '.png' });
    errs.push(...p.errs); await p.close(); }
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
