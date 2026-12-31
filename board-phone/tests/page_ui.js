// The stars board app's page (Dec 25: his wife's phone, the board only): pairing with his code, then the same board as his page.
// A fake window.Nas answers like the NAS's /board/* routes. Run: node board-phone/tests/page_ui.js  → «no errors»
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const errs = [], b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 860 } });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => {
    const B = { name: 'Kid', ver: 1, star: 1, x: 0, last: null, items: [{ id: 'i1', k: 'star', why: 'رتبت لعبها', at: Date.now() / 1000 - 3600 }] };
    const S = window.__S = { paired: false, code: '482913', ops: [], deny: false, place: 'on', agreed: 0, ts: 'NeedsLogin', tsLogins: 0, map: 'no', maps: [] };
    const out = () => JSON.parse(JSON.stringify(B));
    window.Nas = {
      version: () => 1, paired: () => S.paired, setPaired: (v) => { S.paired = v; },
      ts: () => JSON.stringify(S.ts === 'NeedsLogin' ? { state: S.ts, url: 'https://login.tailscale.com/a/abc123def' } : { state: S.ts }), tsLogin: () => { S.tsLogins++; }, place: () => S.place, latest: () => { S.lat = (S.lat || 0) + 1; setTimeout(() => onLatest(S.latest || 1), 20); }, uiOk: () => { S.uiok = (S.uiok || 0) + 1; }, upState: () => S.up || '', upNow: () => { S.ups = (S.ups || 0) + 1; setTimeout(() => onUp(S.upRes || 'same'), 30); }, map: () => (S.map === '' && S.place === 'on') ? 'ask' : S.map, mapSet: (y) => { S.maps.push(y); S.map = y ? 'yes' : 'no'; }, agree: () => { S.agreed++; S.place = 'on'; },
      req(id, method, path, body) {
        const o = body ? JSON.parse(body) : {}; let code = 200, r;
        if (path === '/board/pair') { if (o.key) code = 400; else if (o.code === '777777' && S.paired) { r = { ok: true, only: 'place' }; S.linkedPairs = (S.linkedPairs || 0) + 1; } else if (o.code === S.code) { S.paired = true; r = { ok: true, farida_board: out() }; } else { code = 403; r = { error: 'الكود غلط' }; } }
        else if (path === '/board/op') {
          if (S.deny) { code = 403; r = { error: 'not paired' }; }
          else {
            S.ops.push(o);
            if (o.op === 'farida_board_add') B.items.push({ id: 'n' + B.items.length, k: o.k, why: o.why, at: Date.now() / 1000 });
            if (o.op === 'farida_board_del') B.items = B.items.filter((x) => x.id !== o.iid);
            if (o.op === 'farida_board_name') B.name = o.name;
            B.star = B.items.filter((x) => x.k === 'star').length; B.x = B.items.filter((x) => x.k === 'x').length; B.ver++;
            r = { farida_board: out(), result: o.op === 'farida_board' ? '' : '✓ تمام' };
            if ('lv' in S) { if (S.lv === 0) r = { f_board: 0 }; else r.f_board = S.lv; }
          }
        }
        setTimeout(() => window.__nas(id, code, JSON.stringify(r || {}), 'lan'), 60);
      },
    };
  });
  await p.goto('file://' + path.join(__dirname, '../app/src/main/assets/index.html'));
  const vis = (s) => p.$eval(s, (e) => !e.hidden);
  if (!(await vis('#pair')) || (await vis('#board'))) errs.push('first: the pairing screen');
  await p.fill('#code', '111111'); await p.click('#pairgo'); await p.waitForTimeout(300);
  if (!/غلط/.test(await p.textContent('#pairst'))) errs.push('a wrong code says so');
  await p.fill('#code', '٤٨٢٩١٣'); if ((await p.inputValue('#code')) !== '482913') errs.push('Arabic digits become the code: ' + await p.inputValue('#code'));
  await p.click('#pairgo'); await p.waitForTimeout(400);
  if (!(await vis('#board'))) errs.push('paired: the board shows');
  if (!(await p.evaluate(() => __S.paired))) errs.push('paired is kept');
  if (!/١/.test(await p.textContent('#tot'))) errs.push('totals');
  await p.click('#star'); await p.waitForTimeout(200);
  if (await p.evaluate(() => __S.ops.some((o) => o.op === 'farida_board_add'))) errs.push('a star without a reason went');
  await p.fill('#why', 'ساعدت ماما'); await p.click('#star'); await p.waitForTimeout(400);
  await p.fill('#why', 'زعقت'); await p.click('#x'); await p.waitForTimeout(400);
  const ops = await p.evaluate(() => __S.ops);
  if (!ops.some((o) => o.op === 'farida_board_add' && o.k === 'star' && o.why === 'ساعدت ماما')) errs.push('the star went');
  if (!ops.some((o) => o.op === 'farida_board_add' && o.k === 'x' && o.why === 'زعقت')) errs.push('the X went');
  if ((await p.$$('#list .row')).length !== 3) errs.push('3 rows');
  if (!(await p.$$eval('#recent .chip', (c) => c.map((x) => x.textContent))).includes('زعقت')) errs.push('recent reasons');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-board-phone.png' });
  await p.click('.del'); await p.waitForTimeout(400);
  if ((await p.$$('#list .row')).length !== 2) errs.push('delete');
  if (!(await vis('#undo'))) errs.push('undo shows'); await p.click('#undo button'); await p.waitForTimeout(400);
  if ((await p.$$('#list .row')).length !== 3) errs.push('undo brings it back');
  await p.fill('#name', 'Kid2'); await p.dispatchEvent('#name', 'change'); await p.waitForTimeout(300);
  if (!(await p.evaluate(() => __S.ops.some((o) => o.op === 'farida_board_name' && o.name === 'Kid2')))) errs.push('the name went');
  p.once('dialog', (d) => d.accept()); await p.click('#clear'); await p.waitForTimeout(900);
  if (!(await p.evaluate(() => __S.ops.some((o) => o.op === 'farida_board_clear')))) errs.push('clear went: ' + JSON.stringify(await p.evaluate(() => __S.ops.slice(-2))));
  // her places (Dec 28): nothing sent till HER yes, in plain words; no off switch here (his app has it); the line says how Android takes it back
  if (await vis('#placecard')) errs.push('places: nothing over the board once answered');
  await p.evaluate(() => { __S.place = 'ask'; onPlace(); });
  if (await p.evaluate(() => __S.agreed)) errs.push('places: nothing says yes by itself');
  if (!(await vis('#placeask')) || !/مفيش حاجة بتتبعت غير لو وافقتي/.test(await p.textContent('#placest'))) errs.push('places: her yes asked, in words');
  await p.click('#placeyes'); await p.waitForTimeout(400);
  if (await p.evaluate(() => __S.agreed) !== 1 || await vis('#placeask')) errs.push('places: her yes taken, the question gone');
  if (await p.$('#placecard [role=switch]')) errs.push('places: no switch here');
  if (await vis('#placecard')) errs.push('places: once she said yes, nothing of it on the board (Dec 29)');
  if (await p.$('#board #placecard')) errs.push('places: never a card inside the board');
  await p.evaluate(() => { __S.place = 'paused'; onPlace(); });
  if (await vis('#placecard')) errs.push('places: off by the house, nothing shown');
  await p.evaluate(() => { __S.place = 'ask'; onPlace(); }); await p.click('#placeno'); await p.waitForTimeout(200);
  if (await vis('#placecard') || await p.evaluate(() => __S.agreed) !== 1) errs.push('places: «not now» sends nothing and hides it');
  // her map (Dec 29): a second yes of her own, only once her places run; never by itself; «لأ» kept
  if (await vis('#mapcard')) errs.push('map: not asked when already answered');
  await p.evaluate(() => { __S.place = 'ask'; __S.map = ''; onPlace(); }); await p.waitForTimeout(50);
  if (await vis('#mapcard')) errs.push('map: not asked before her places are on');
  await p.evaluate(() => { __S.place = 'on'; onPlace(); }); await p.waitForTimeout(50);
  if (!(await vis('#mapcard')) || !/يومين بالكتير/.test(await p.textContent('#mapcard'))) errs.push('map: asked in words, what is kept and how long');
  if (await p.evaluate(() => __S.maps.length)) errs.push('map: nothing says yes by itself');
  await p.click('#mapno'); await p.waitForTimeout(50);
  if (await vis('#mapcard') || JSON.stringify(await p.evaluate(() => __S.maps)) !== '[false]') errs.push('map: her no taken, gone');
  await p.evaluate(() => { __S.map = ''; onPlace(); }); await p.waitForTimeout(50); await p.click('#mapyes'); await p.waitForTimeout(50);
  if (await vis('#mapcard') || JSON.stringify(await p.evaluate(() => __S.maps)) !== '[false,true]') errs.push('map: her yes taken, gone');
  if (await p.$('#mapline') || await p.$('#mapflip')) errs.push('map: no line or switch under the board (Dec 29, he said «شيلي الكلمة … تحت»)');
  // the build number (Dec 29): a tap looks for a newer one; latest said, a new one said
  if (!(await p.evaluate(() => __S.uiok))) errs.push('ui: the page says it came up whole (uiOk), else a page from the house is dropped');
  // Dec 30 (he asked): her place the «أماكني» way, a code from his app; the board stays; then her one yes for the map
  if (!(await vis('#linkcard'))) errs.push('link: the «أماكني» code card on the board');
  await p.evaluate(() => { __S.map = 'no'; }); await p.fill('#lcode', '777777'); await p.click('#lgo'); await p.waitForTimeout(250);
  if (await p.evaluate(() => __S.linkedPairs) !== 1 || await vis('#linkcard') || !(await vis('#board'))) errs.push('link: linked, the card gone, the board still there');
  if (!(await vis('#onlycard')) || !(await vis('#onlyyes'))) errs.push('link: her one yes asked after linking');
  await p.click('#onlyyes'); await p.waitForTimeout(400);
  if (await p.evaluate(() => __S.map) !== 'yes' || await vis('#onlycard')) errs.push('link: her yes gives the map, then the sheet is gone');
  if (await p.evaluate(() => localStorage.getItem('placeLinked')) !== '1') errs.push('link: kept on the phone');
  // his word (Dec 30): only «الإصدار N», nothing beside it
  if ((await p.textContent('#ver')).trim() !== 'الإصدار ١') errs.push('ver: only «الإصدار N»: ' + await p.textContent('#ver'));
  await p.click('#ver'); await p.waitForTimeout(150);
  if (await p.evaluate(() => __S.ups) !== 1 || !/آخر نسخة/.test(await p.textContent('#toast'))) errs.push('ver: a tap looks, «the latest» said');
  await p.evaluate(() => { __S.upRes = 'new 14'; }); await p.click('#ver'); await p.waitForTimeout(150);
  if (await p.evaluate(() => __S.ups) !== 2 || !/بنزّل نسخة/.test(await p.textContent('#toast'))) errs.push('ver: a newer one fetched, said');
  // its own Tailscale (Dec 28): his one login asked in words, a button only then; Running said
  await p.waitForTimeout(300);
  if (!(await vis('#tsqr svg')) || !/يمسح الكود/.test(await p.textContent('#tsst'))) errs.push('ts: the login is a QR for his phone, in words (Dec 29)');
  if (await p.$('#tsgo')) errs.push('ts: no sign-in button on her phone');
  await p.evaluate(() => { __S.ts = 'Running'; }); await p.waitForTimeout(5400);
  if (await vis('#tsqr') || !/شغال/.test(await p.textContent('#tsst'))) errs.push('ts: running, said, no QR');
  // Dec 31 (he asked): her row's stars-board switch in «أماكني»: 0 = none of it, 1 = to look at only, 2 = all of it
  const seen = (q) => p.$$eval(q, (es) => es.some((e) => e.getClientRects().length > 0));   // (drawn on the screen, CSS included)
  await p.evaluate(() => { __S.lv = 1; onResume(); }); await p.waitForTimeout(300);
  if (!(await seen('#tot')) || !(await seen('#list .row')) || await seen('#star') || await seen('#name') || await seen('#clear') || await seen('.del')) errs.push('board 1: to look at, nothing to change');
  await p.evaluate(() => { __S.lv = 0; onResume(); }); await p.waitForTimeout(300);
  if (await seen('#tot') || await seen('#list')) errs.push('board 0: none of it');
  await p.evaluate(() => { __S.lv = 2; onResume(); }); await p.waitForTimeout(300);
  if (!(await seen('#tot')) || !(await seen('#star')) || !(await seen('#clear'))) errs.push('board 2: all of it again, and a switch turned on comes in while it was off');
  // Dec 31 (his rule for every app): «فريدة الجديدة بتنزل» with the live percent, then the install, then gone
  await p.evaluate(() => { __S.up = '%36|' + 12 * 1048576 + '|' + 75 * 1048576; }); await p.waitForTimeout(1200);
  if (!(await seen('#upnew')) || !/فريدة الجديدة بتنزل/.test(await p.textContent('#upnew')) || (await p.textContent('#uppc')) !== '36%') errs.push('new build: «فريدة الجديدة بتنزل 36%»');
  if ((await p.textContent('#upmb')) !== '12 من 75 ميجا' || !(await seen('#upbar')) || !/36%/.test(await p.$eval('#upbar i', (e) => e.style.width))) errs.push('new build: the bar and «12 من 75 ميجا»');
  await p.evaluate(() => { let g = 12; __S.upT = setInterval(() => { g += 1; __S.up = '%' + Math.round(g * 100 / 75) + '|' + g * 1048576 + '|' + 75 * 1048576; }, 500); }); await p.waitForTimeout(4500);   // (2 MB a second: 75 MB at the end in about half a minute)
  await p.evaluate(() => clearInterval(__S.upT));
  const pcNow = await p.textContent('#uppc'); if (!/^\d+%$/.test(pcNow) || pcNow === '36%' || (await p.textContent('#upmb')) === '12 من 75 ميجا') errs.push('new build: the percent is live: ' + pcNow);
  if (!/فاضل أقل من دقيقة/.test(await p.textContent('#upeta'))) errs.push('new build: the time left from the real speed: ' + await p.textContent('#upeta'));
  await p.evaluate(() => { __S.up = 'in'; }); await p.waitForTimeout(1200);
  if (!(await seen('#upnew')) || !/بتتركّب/.test(await p.textContent('#uppc'))) errs.push('new build: then the install');
  await p.evaluate(() => { __S.up = ''; }); await p.waitForTimeout(1200);
  if (await seen('#upnew')) errs.push('new build: gone when nothing comes down');
  await p.evaluate(() => { __S.deny = true; onResume(); }); await p.waitForTimeout(400);
  if (!(await vis('#pair')) || !/اتفصل/.test(await p.textContent('#pairst'))) errs.push('unlinked on the NAS: back to pairing, in words');
  if (await p.evaluate(() => __S.paired)) errs.push('unlinked: paired forgotten');
  await b.close();
  console.log(errs.length ? 'FAILS:\n' + errs.join('\n') : 'no errors'); process.exit(errs.length ? 1 : 0);
})();
