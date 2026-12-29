// «فريدة» on Layan's phone (Dec 29): linked with the code of her row in his «أماكني» (only=place); a board code is refused; her stars
// READ ONLY (never a change sent; hidden while the house doesn't show them to her, and that never unlinks her); ONE yes for the place and
// the map; Tailscale as his QR; the build number looks for an update. Run: node layan-phone/tests/page_ui.js → «no errors»
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const errs = [], b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 860 } });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => {
    const kept = JSON.parse(window.name || localStorage.getItem('fake') || '{}');   // (window.name: kept over a reload for sure; Chromium's file:// storage sometimes isn't)
    const B = { name: 'Kid', ver: 3, week: 1, star: 2, x: 1, last: { star: 4, x: 0 }, items: [
      { id: 'i1', k: 'star', why: 'رتبت لعبها', at: Date.now() / 1000 - 7200 }, { id: 'i2', k: 'x', why: 'زعقت', at: Date.now() / 1000 - 3600 }, { id: 'i3', k: 'star', why: 'ذاكرت', at: Date.now() / 1000 - 60 }] };
    const S = window.__S = { paired: !!kept.paired, code: '482913', board: '111222', reqs: [], place: kept.paired ? 'on' : 'ask', agreed: 0, maps: [], ts: 'NeedsLogin', hers: false };
    const keep = () => { localStorage.setItem('fake', JSON.stringify({ paired: S.paired })); window.name = JSON.stringify({ paired: S.paired }); };
    window.Nas = {
      version: () => 1, newKey: () => { S.newKeys = (S.newKeys || 0) + 1; }, paired: () => S.paired, setPaired: (v) => { S.paired = v; keep(); },
      ts: () => JSON.stringify(S.ts === 'NeedsLogin' ? { state: S.ts, url: 'https://login.tailscale.com/a/abc123def' } : { state: S.ts }), place: () => S.place,
      upNow: () => { S.ups = (S.ups || 0) + 1; setTimeout(() => onUp(S.upRes || 'same'), 30); },
      map: () => (S.maps.length ? (S.maps[S.maps.length - 1] ? 'yes' : 'no') : ''), mapSet: (y) => { S.maps.push(y); },
      agree: () => { S.agreed++; S.place = 'on'; },
      req(id, method, path, body) {
        const o = body ? JSON.parse(body) : {}; S.reqs.push(method + ' ' + path); let code = 200, r;
        if (path === '/board/pair' && !o.kid) S.noKid = 1;
        if (path === '/board/pair') r = o.code === S.code ? { ok: true, only: 'place' } : o.code === S.board ? { ok: true, farida_board: B } : (code = 403, { error: 'الكود غلط' });
        else if (path === '/board/v.json' && method === 'GET') { if (S.hers) r = S.notMine ? { mine: false } : B; else { code = 403; r = { error: 'not paired' }; } }
        else { code = 400; r = {}; }
        setTimeout(() => window.__nas(id, code, JSON.stringify(r), 'lan'), 40);
      },
    };
  });
  const vis = (s) => p.$eval(s, (e) => !e.hidden);
  await p.goto('file://' + path.join(__dirname, '../app/src/main/assets/index.html')); await p.evaluate(() => { localStorage.removeItem('fake'); window.name = ''; });
  if (!(await vis('#pair')) || await vis('#home')) errs.push('first: the pairing screen');
  if (await vis('#onlycard')) errs.push('nothing asked before it is linked');
  await p.fill('#code', '111222'); await p.click('#pairgo'); await p.waitForTimeout(300);
  if (await p.evaluate(() => __S.paired) || await vis('#home') || !/أماكني/.test(await p.textContent('#pairst'))) errs.push('a board code is refused, in words');
  if (await p.evaluate(() => __S.newKeys) !== 1) errs.push('a board code: the key thrown away (never her place under a board key)');
  await p.fill('#code', '٤٨٢٩١٣'); if ((await p.inputValue('#code')) !== '482913') errs.push('Arabic digits become the code');
  await p.click('#pairgo'); await p.waitForTimeout(400);
  if (!(await p.evaluate(() => __S.paired)) || !(await vis('#home'))) errs.push('linked: her screen');
  if (await vis('#stars')) errs.push('stars: hidden while the house does not show them to her');
  if (!(await vis('#onlycard')) || !/خريطته/.test(await p.textContent('#onlycard')) || !/إشعار ظاهر/.test(await p.textContent('#onlycard'))) errs.push('one yes asked: the place, the map, the notice, in words');
  if (await p.evaluate(() => __S.agreed)) errs.push('nothing says yes by itself');
  await p.click('#onlyyes'); await p.waitForTimeout(400);
  if (await p.evaluate(() => __S.agreed) !== 1 || JSON.stringify(await p.evaluate(() => __S.maps)) !== '[true]' || await vis('#onlycard')) errs.push('one yes = the place and the map, then gone');
  if (!/شغال/.test(await p.textContent('#onlyst'))) errs.push('her place: its state said');
  // her stars, once the house shows them to her
  await p.evaluate(() => { __S.hers = true; onResume(); }); await p.waitForTimeout(300);
  if (!(await vis('#stars'))) errs.push('stars: shown when the house gives them');
  if (!/٢/.test(await p.textContent('#tot')) || !/١/.test(await p.textContent('#tot'))) errs.push('stars: the counts');
  if ((await p.$$('#list .row')).length !== 3 || !/ذاكرت/.test(await p.textContent('#list .row'))) errs.push('stars: the week, newest first');
  if (!/برافو/.test(await p.textContent('#mood')) || !(await p.$('#sky svg'))) errs.push('stars: the week\'s feeling');
  if (await p.$('#star') || await p.$('#x') || await p.$('.del') || await p.$('#clear') || await p.$('#name') || await p.$('#why')) errs.push('stars: nothing on her phone changes the board');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-layan-phone.png' });
  // a refusal of the stars never unlinks her
  await p.evaluate(() => { __S.hers = false; onResume(); }); await p.waitForTimeout(300);
  if (await vis('#stars') || !(await vis('#home')) || !(await p.evaluate(() => __S.paired))) errs.push('stars refused: hidden, still linked');
  await p.evaluate(() => { __S.hers = true; __S.notMine = true; onResume(); }); await p.waitForTimeout(300);
  if (await vis('#stars')) errs.push('stars: {mine:false} (another child\'s board) hidden');
  await p.evaluate(() => { __S.notMine = false; });   // its own Tailscale: his QR, no button
  await p.waitForTimeout(200);
  if (!(await vis('#tsqr svg')) || !/يمسح الكود/.test(await p.textContent('#tsst'))) errs.push('ts: the login is a QR for his phone');
  await p.evaluate(() => { __S.ts = 'Running'; }); await p.waitForTimeout(5400);
  if (await vis('#tsqr') || !/شغال/.test(await p.textContent('#tsst'))) errs.push('ts: running, said, no QR');
  // the build number (his rule 8): a tap looks at once; the latest said, a newer one said
  await p.click('#ver'); await p.waitForTimeout(150);
  if (await p.evaluate(() => __S.ups) !== 1 || !/آخر نسخة/.test(await p.textContent('#toast'))) errs.push('ver: a tap looks, «the latest» said');
  await p.evaluate(() => { __S.upRes = 'new 9'; }); await p.click('#ver'); await p.waitForTimeout(150);
  if (await p.evaluate(() => __S.ups) !== 2 || !/بنزّل نسخة/.test(await p.textContent('#toast'))) errs.push('ver: a newer one fetched, said');
  if (await p.$('#st')) errs.push('no extra line under her stars');
  // her row gone on the NAS (Place got 403): back to linking, in words
  await p.evaluate(() => { __S.paired = false; onResume(); }); await p.waitForTimeout(100);
  if (!(await vis('#pair')) || !/اتفصل/.test(await p.textContent('#pairst'))) errs.push('unlinked by the house: the linking screen, in words');
  await p.evaluate(() => { __S.paired = true; localStorage.setItem('fake', JSON.stringify({ paired: true })); window.name = JSON.stringify({ paired: true }); });
  await p.reload(); await p.waitForTimeout(400);
  if (!(await vis('#home')) || await vis('#pair')) errs.push('reopened: her screen');
  if (await p.evaluate(() => __S.noKid)) errs.push('pairing: always kid: 1 (the house refuses a board code before keeping a key)');
  const bad = (await p.evaluate(() => __S.reqs)).filter((x) => x !== 'POST /board/pair' && x !== 'GET /board/v.json');
  if (bad.length) errs.push('only reads and the pairing ever sent: ' + bad.join(','));
  await b.close();
  console.log(errs.length ? 'FAILS:\n' + errs.join('\n') : 'no errors'); process.exit(errs.length ? 1 : 0);
})();
