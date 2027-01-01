// A phone for its place only (Dec 29, «ضيفلي شخصين كمان للاماكن»): the house's pairing answers only=place; no board, no star, one
// screen, ONE yes for the place and the map, no board request ever. Run: node board-phone/tests/only_ui.js → «no errors»
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const errs = [], b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 860 } });
  p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => {
    const kept = JSON.parse(window.name || '{}');   // (the fake phone's own store: localStorage comes back empty now and then when the page is loaded again right after a write, a real phone's prefs don't)
    const S = window.__S = { paired: !!kept.paired, only: !!kept.only, code: '482913', paths: [], place: kept.paired ? 'on' : 'ask', agreed: 0, maps: [], ts: 'Running' };
    window.Nas = {
      version: () => 13, paired: () => S.paired, setPaired: (v) => { S.paired = v; window.name = JSON.stringify({ paired: S.paired, only: S.only }); }, only: () => S.only, setOnly: (v) => { S.only = v; window.name = JSON.stringify({ paired: S.paired, only: S.only }); },
      ts: () => JSON.stringify({ state: S.ts }), place: () => S.place, upNow: () => {},
      map: () => (S.maps.length ? (S.maps[S.maps.length - 1] ? 'yes' : 'no') : ''), mapSet: (y) => { S.maps.push(y); },
      agree: () => { S.agreed++; S.place = 'on'; },
      req(id, method, path, body) {
        const o = body ? JSON.parse(body) : {}; S.paths.push(path); let code = 200, r;
        if (path === '/board/pair') r = o.code === S.code ? { ok: true, only: 'place' } : (code = 403, { error: 'الكود غلط' });
        else { code = 403; r = { error: 'not paired' }; }
        setTimeout(() => window.__nas(id, code, JSON.stringify(r), 'lan'), 40);
      },
    };
  });
  const vis = (s) => p.$eval(s, (e) => !e.hidden);
  await p.goto('file://' + path.join(__dirname, '../app/src/main/assets/index.html'));
  if (/لوحة النجوم/.test(await p.textContent('#pair'))) errs.push('pairing: no stars board named before it is known');
  await p.fill('#code', '482913'); await p.click('#pairgo'); await p.waitForTimeout(300);
  if (!(await p.evaluate(() => __S.only)) || !(await vis('#only')) || await vis('#board')) errs.push('only=place: kept, its one screen, no board');
  if (!(await vis('#onlycard')) || !/خريطته/.test(await p.textContent('#onlycard')) || !/إشعار ظاهر/.test(await p.textContent('#onlycard'))) errs.push('one yes asked: the place, the map, the notice, in words');
  if (await vis('#placecard') || await vis('#mapcard')) errs.push('only: not her two questions');
  if (await p.evaluate(() => __S.agreed)) errs.push('nothing says yes by itself');
  await p.click('#onlyyes'); await p.waitForTimeout(400);
  if (await p.evaluate(() => __S.agreed) !== 1 || JSON.stringify(await p.evaluate(() => __S.maps)) !== '[true]' || await vis('#onlycard')) errs.push('one yes = the place and the map, then gone');
  if (!/شغال/.test(await p.textContent('#onlyst'))) errs.push('its state said');
  await p.reload(); await p.waitForSelector('#only', { state: 'visible', timeout: 5000 }).catch(() => {});   // (a busy machine draws it later than 0.4 s)
  if (!(await vis('#only')) || await vis('#board')) errs.push('reopened: still its one screen');
  await p.waitForTimeout(800);
  if ((await p.evaluate(() => __S.paths)).some((x) => x !== '/board/pair')) errs.push('never a board request: ' + (await p.evaluate(() => __S.paths)).join(','));
  await p.screenshot({ path: '/tmp/claude-0/s/906309603570/scratchpad/only.png' });
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close(); process.exit(errs.length ? 1 : 0);
})();
