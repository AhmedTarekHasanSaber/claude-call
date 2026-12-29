// «فريدة» on Koky's phone (Dec 29, thread «Farida Koky»): let in by the code of HER row in his «أماكني» page (only=place), then her own stars
// read only (nothing of another child's board), one yes for the place and the map, its Tailscale as a QR, a tap on the build number looks for an update.
// A fake window.Nas answers like the NAS's /board/* routes. Run: node koky-phone/tests/page_ui.js  → «no errors»
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const errs = [], b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 860 } });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => {
    const kept = JSON.parse(localStorage.getItem('fake') || '{}');
    const S = window.__S = { paired: !!kept.paired, code: '482913', paths: [], bodies: [], place: kept.paired ? 'on' : 'ask', agreed: 0, maps: [], ts: 'NeedsLogin', mine: true, deny: false, ups: 0 };
    const B = { name: 'Kid', ver: 2, week: 1, star: 2, x: 1, last: { star: 4, x: 0 }, items: [
      { id: 'i1', k: 'star', why: 'رتبت أوضتها', at: Date.now() / 1000 - 7200 }, { id: 'i2', k: 'x', why: 'زعقت', at: Date.now() / 1000 - 3600 }, { id: 'i3', k: 'star', why: 'ذاكرت', at: Date.now() / 1000 - 60 }] };
    const keep = () => localStorage.setItem('fake', JSON.stringify({ paired: S.paired }));
    window.Nas = {
      version: () => 1, paired: () => S.paired, setPaired: (v) => { S.paired = v; keep(); },
      ts: () => JSON.stringify(S.ts === 'NeedsLogin' ? { state: S.ts, url: 'https://login.tailscale.com/a/abc123def' } : { state: S.ts }),
      place: () => S.place, upNow: () => { S.ups++; setTimeout(() => onUp(S.upRes || 'same'), 30); },
      map: () => '', mapSet: (y) => { S.maps.push(y); }, agree: () => { S.agreed++; S.place = 'on'; },
      req(id, method, path, body) {
        const o = body ? JSON.parse(body) : {}; S.paths.push(method + ' ' + path); S.bodies.push(o); let code = 200, r;
        if (path === '/board/pair') r = o.code === S.code ? { ok: true, only: 'place' } : (code = 403, { error: 'الكود غلط' });
        else if (path === '/board/v.json') r = S.deny ? (code = 403, { error: 'not paired' }) : S.mine ? Object.assign({ mine: true }, B) : { mine: false };
        else { code = 400; r = {}; }
        setTimeout(() => window.__nas(id, code, JSON.stringify(r), 'lan'), 40);
      },
    };
  });
  const vis = (s) => p.$eval(s, (e) => !e.hidden && getComputedStyle(e).display !== 'none');
  await p.goto('file://' + path.join(__dirname, '../app/src/main/assets/index.html')); await p.evaluate(() => localStorage.removeItem('fake'));
  if (!(await vis('#pair')) || await vis('#board') || await vis('#only')) errs.push('first: the pairing screen alone');
  if (!/أماكني/.test(await p.textContent('#pair'))) errs.push('pairing: says where the code comes from («أماكني»)');
  if (await vis('#onlycard')) errs.push('nothing asked before it is linked');
  await p.fill('#code', '111111'); await p.click('#pairgo'); await p.waitForTimeout(250);
  if (!/غلط/.test(await p.textContent('#pairst'))) errs.push('a wrong code says so');
  await p.fill('#code', '٤٨٢٩١٣'); if ((await p.inputValue('#code')) !== '482913') errs.push('Arabic digits become the code');
  await p.click('#pairgo'); await p.waitForTimeout(500);
  if (!(await p.evaluate(() => __S.paired)) || !(await vis('#only')) || await vis('#pair')) errs.push('paired: kept, its home screen');
  // her stars: read only
  if (!(await vis('#board')) || !/٢/.test(await p.textContent('#tot')) || (await p.$$('#list .row')).length !== 3) errs.push('her stars of the week shown');
  if (!/ذاكرت/.test(await p.textContent('#list .row'))) errs.push('newest first');
  if (await p.$('#star') || await p.$('#x') || await p.$('#why') || await p.$('.del') || await p.$('#clear') || await p.$('#name')) errs.push('a child phone: no way to change the board');
  // one yes, the place and the map together, in words
  if (!(await vis('#onlycard')) || !/خريطته/.test(await p.textContent('#onlycard')) || !/إشعار ظاهر/.test(await p.textContent('#onlycard'))) errs.push('one yes asked: the place, the map, the notice, in words');
  if (await p.evaluate(() => __S.agreed)) errs.push('nothing says yes by itself');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-koky-ask.png' });
  await p.click('#onlyyes'); await p.waitForTimeout(400);
  if (await p.evaluate(() => __S.agreed) !== 1 || JSON.stringify(await p.evaluate(() => __S.maps)) !== '[true]' || await vis('#onlycard')) errs.push('one yes = the place and the map, then gone');
  if (!/شغال/.test(await p.textContent('#onlyst'))) errs.push('the place: its state said');
  // its Tailscale: a QR for her father's phone, no sign-in button
  if (!(await vis('#tsqr svg')) || !/بابا يمسح الكود/.test(await p.textContent('#tsst'))) errs.push('ts: the login is a QR for his phone, in words');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-koky.png' });
  // the build number
  await p.click('#ver'); await p.waitForTimeout(150);
  if (await p.evaluate(() => __S.ups) !== 1 || !/آخر نسخة/.test(await p.textContent('#toast'))) errs.push('ver: a tap looks, «the latest» said');
  await p.evaluate(() => { __S.upRes = 'new 2'; }); await p.click('#ver'); await p.waitForTimeout(150);
  if (!/بنزّل نسخة/.test(await p.textContent('#toast'))) errs.push('ver: a newer one fetched, said');
  // another child's board: nothing of it
  await p.evaluate(() => { __S.mine = false; onResume(); }); await p.waitForTimeout(300);
  if (await vis('#board')) errs.push('not her board: nothing of it shown');
  // reopened: straight home, never a board op
  await p.reload(); await p.waitForTimeout(500);
  if (!(await vis('#only')) || await vis('#pair')) errs.push('reopened: its home screen');
  const paths = await p.evaluate(() => __S.paths);
  if (paths.some((x) => x !== 'POST /board/pair' && x !== 'GET /board/v.json')) errs.push('only pairing and reading: ' + paths.join(','));
  // unlinked on the NAS: back to pairing in words
  await p.evaluate(() => { __S.deny = true; onResume(); }); await p.waitForTimeout(300);
  if (!(await vis('#pair')) || !/اتفصل/.test(await p.textContent('#pairst')) || await p.evaluate(() => __S.paired)) errs.push('unlinked: back to pairing, in words');
  await b.close();
  console.log(errs.length ? 'FAILS:\n' + errs.join('\n') : 'no errors'); process.exit(errs.length ? 1 : 0);
})();
