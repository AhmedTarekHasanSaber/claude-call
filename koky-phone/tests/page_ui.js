// «فريدة» on Koky's phone (Dec 29, thread «Farida Koky»): let in by the code of HER row in his «أماكني» page (only=place); NO stars and no games
// (he said Dec 29: not hers), one yes for the place and the map, its Tailscale as a QR, a tap on the build number looks for an update.
// A fake window.Nas answers like the NAS's /board/* routes. Run: node koky-phone/tests/page_ui.js  → «no errors»
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const errs = [], b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 860 } });
  p.on('pageerror', (e) => errs.push(e.message));
  // the app serves its page under https://farida.app/ from its assets (build 5); pal/ is copied in at build time from farida/pal, face.js and the calls' live.js
  const ROOT = path.join(__dirname, '..', '..'), A = path.join(__dirname, '../app/src/main/assets');
  const PAL = { 'pal/pal.js': 'farida/pal/pal.js', 'pal/pal.css': 'farida/pal/pal.css', 'pal/face.js': 'farida/app/src/main/assets/face.js', 'pal/rings.js': 'farida/app/src/main/assets/rings.js', 'pal/car-controls.js': 'farida/app/src/main/assets/car-controls.js', 'pal/live.js': 'web/app/live.js' };
  await p.route('https://farida.app/**', (r) => {
    const u = new URL(r.request().url()).pathname.slice(1) || 'index.html', f = PAL[u] ? path.join(ROOT, PAL[u]) : path.join(A, u);
    if (u.includes('..') || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '{}' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: u.endsWith('.js') ? 'application/javascript' : u.endsWith('.css') ? 'text/css' : 'text/html' });
  });
  await p.route(/^(?!https:\/\/farida\.app\/).*/, (r) => { errs.push('went out: ' + r.request().url()); r.abort(); });
  await p.addInitScript(() => {
    const kept = JSON.parse((window.name || '').startsWith('{') ? window.name : '{}');   // (window.name lives over a reload; a file:// page's localStorage did not always)
    const S = window.__S = { paired: !!kept.paired, code: '482913', paths: [], bodies: [], place: kept.paired ? 'on' : 'ask', agreed: 0, maps: [], ts: 'NeedsLogin', mine: true, deny: false, ups: 0 };
    const B = { name: 'Kid', ver: 2, week: 1, star: 2, x: 1, last: { star: 4, x: 0 }, items: [
      { id: 'i1', k: 'star', why: 'رتبت أوضتها', at: Date.now() / 1000 - 7200 }, { id: 'i2', k: 'x', why: 'زعقت', at: Date.now() / 1000 - 3600 }, { id: 'i3', k: 'star', why: 'ذاكرت', at: Date.now() / 1000 - 60 }] };
    const keep = () => { window.name = JSON.stringify({ paired: S.paired }); };
    const Fake = class { constructor(o) { S.lives = (S.lives || 0) + 1; this.o = o; } async start() { return true; } stop() {} };   // (the voice faked: nothing goes to Google here; live.js loads its own over it, so it is pinned)
    Object.defineProperty(window, 'GeminiLive', { get: () => Fake, set: () => {}, configurable: false });
    S.ME = { key: 'K', voice: 'Kore', models: ['m1'], name: 'Kid', girl: true, small: false, known: true, facts: [], bond: [], ask: [] };
    window.Nas = {
      awake: (on) => { (S.awake = S.awake || []).push(on); },
      net: () => String(3 * 1024 * 1024), quit: () => { S.quit = (S.quit || 0) + 1; }, uiOk: () => { S.uiOk = (S.uiOk || 0) + 1; },
      version: () => 161, latest: () => S.latest || 0, paired: () => S.paired, setPaired: (v) => { S.paired = v; keep(); },
      ts: () => JSON.stringify(S.ts === 'NeedsLogin' ? { state: S.ts, url: 'https://login.tailscale.com/a/abc123def' } : { state: S.ts }),
      place: () => S.place, upNow: () => { S.ups++; setTimeout(() => onUp(S.upRes || 'same'), 30); },
      map: () => '', mapSet: (y) => { S.maps.push(y); }, agree: () => { S.agreed++; S.place = 'on'; },
      req(id, method, path, body) {
        const o = body ? JSON.parse(body) : {}; S.paths.push(method + ' ' + path); S.bodies.push(o); let code = 200, r;
        if (path === '/board/pair') r = o.code === S.code ? { ok: true, only: 'place' } : (code = 403, { error: 'الكود غلط' });
        else if (path === '/board/v.json') r = S.deny ? (code = 403, { error: 'not paired' }) : S.mine ? Object.assign({ mine: true }, B) : { mine: false };
        else if (path === '/pal/me.json' && method === 'GET') r = S.ME;
        else if ((path === '/pal/talk' || path === '/pal/note') && method === 'POST') r = { ok: true };
        else { code = 400; r = {}; }
        setTimeout(() => window.__nas(id, code, JSON.stringify(r), 'lan'), 40);
      },
    };
  });
  const vis = (s) => p.$eval(s, (e) => !e.hidden && getComputedStyle(e).display !== 'none');
  await p.goto('https://farida.app/index.html'); await p.evaluate(() => { window.name = ''; });
  if (!(await vis('#pair')) || await vis('#only')) errs.push('first: the pairing screen alone');
  if (!/أماكني/.test(await p.textContent('#pair'))) errs.push('pairing: says where the code comes from («أماكني»)');
  if (await vis('#onlycard')) errs.push('nothing asked before it is linked');
  await p.fill('#code', '111111'); await p.click('#pairgo'); await p.waitForTimeout(250);
  if (!/غلط/.test(await p.textContent('#pairst'))) errs.push('a wrong code says so');
  await p.fill('#code', '٤٨٢٩١٣'); if ((await p.inputValue('#code')) !== '482913') errs.push('Arabic digits become the code');
  await p.click('#pairgo'); await p.waitForTimeout(500);
  if (!(await p.evaluate(() => __S.paired)) || await vis('#pair')) errs.push('paired: kept, its home screen');
  // Farida herself (build 5): her face over the screen once linked, the mic by a tap alone
  if (!(await vis('#face')) || !(await p.$('.pal-b'))) errs.push('linked: her face and her one button');
  if (await p.evaluate(() => __S.lives || 0)) errs.push('nothing listens before her tap');
  // no stars, no games on her phone (he said Dec 29)
  if (await p.$('#board') || await p.$('#tot') || /نجوم/.test(await p.textContent('body'))) errs.push('no stars on her phone');
  if (await p.$('#star') || await p.$('#x') || await p.$('#why') || await p.$('.del') || await p.$('#clear') || await p.$('#name')) errs.push('a child phone: no way to change the board');
  // one yes, the place and the map together, in words
  if (!(await vis('#onlycard')) || !/خريطته/.test(await p.textContent('#onlycard')) || !/إشعار ظاهر/.test(await p.textContent('#onlycard'))) errs.push('one yes asked: the place, the map, the notice, in words');
  if (await p.evaluate(() => __S.agreed)) errs.push('nothing says yes by itself');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-koky-ask.png' });
  await p.click('#onlyyes'); await p.waitForTimeout(400);
  if (await p.evaluate(() => __S.agreed) !== 1 || JSON.stringify(await p.evaluate(() => __S.maps)) !== '[true]' || await vis('#onlycard')) errs.push('one yes = the place and the map, then gone');
  if (await vis('#only')) errs.push('the place on: no card over her face');
  await p.click('.pal-b'); await p.waitForTimeout(400);
  if (await p.evaluate(() => __S.lives) !== 1 || !(await p.evaluate(() => __S.paths.includes('GET /pal/me.json')))) errs.push('a tap: she talks, her memory read from the house');
  if ((await p.evaluate(() => __S.awake || [])).slice(-1)[0] !== true) errs.push('the screen stays on while she talks ' + JSON.stringify(await p.evaluate(() => __S.awake)));
  await p.click('.pal-b'); await p.waitForTimeout(300);
  if ((await p.evaluate(() => __S.awake)).slice(-1)[0] !== false) errs.push('a second tap ends it');
  // his rule 9: the tablet's buttons in the same places: top left (off, mic, sound), the two rings bottom left; nothing of the app's own in those corners
  const corners = await p.evaluate(() => {
    const W = innerWidth, H = innerHeight, vis = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' ? r : null; };
    const mine = [...document.querySelectorAll('main *')].map(vis).filter(Boolean);
    const inTL = (r) => r.left < W * 0.3 && r.top < H * 0.15, inBL = (r) => r.left < W * 0.3 && r.bottom > H * 0.85;
    const pal = [...document.querySelectorAll('body *')].filter((e) => !e.closest('main')).map(vis).filter(Boolean);
    const hers = [...document.querySelectorAll('body *')].filter((e) => !e.closest('main') && !e.closest('#face')).map(vis).filter((r) => r && (inTL(r) || inBL(r)) && r.width < W * 0.5);
    const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    return { tl: hers.some(inTL), bl: hers.some(inBL), clash: [...document.querySelectorAll('main *')].filter((e) => { const r = vis(e); return r && hers.some((h) => hit(r, h)); }).map((e) => e.id || e.className || e.tagName) };
  });
  if (!corners.tl || !corners.bl) errs.push('rule 9: her buttons top left and her rings bottom left ' + JSON.stringify(corners));
  if (corners.clash.length) errs.push('rule 9: the app leaves those two corners free ' + JSON.stringify(corners));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-koky-face.png' });
  // its Tailscale: a QR for her father's phone, no sign-in button
  if (!(await vis('#tsqr svg')) || !/بابا يمسح الكود/.test(await p.textContent('#tsst'))) errs.push('ts: the login is a QR for his phone, in words');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-koky.png' });
  // the build number
  await p.click('#ver'); await p.waitForTimeout(150);
  if (await p.evaluate(() => __S.ups) !== 1 || !/آخر نسخة/.test(await p.textContent('#toast'))) errs.push('ver: a tap looks, «the latest» said');
  await p.evaluate(() => { __S.upRes = 'new 2'; }); await p.click('#ver'); await p.waitForTimeout(150);
  if (!/بنزّل نسخة/.test(await p.textContent('#toast'))) errs.push('ver: a newer one fetched, said');
  // his word of Dec 30: «الإصدار N» alone, nothing beside it
  await p.evaluate(() => { __S.latest = 170; verDraw(); });
  if ((await p.textContent('#ver')).trim() !== 'الإصدار ١٦١') errs.push('the number alone: ' + await p.textContent('#ver'));
  // reopened: straight home, never a board op
  await p.reload(); await p.waitForTimeout(500);
  if (!(await vis('#face')) || await vis('#pair')) errs.push('reopened: her face');
  if (!(await p.evaluate(() => __S.uiOk))) errs.push('the screen tells the app it came up (uiOk)');
  const paths = await p.evaluate(() => __S.paths);
  if (paths.some((x) => !/^(POST \/board\/pair|GET \/pal\/me\.json|POST \/pal\/(talk|note))$/.test(x))) errs.push('only pairing and her talk: ' + paths.join(','));
  if (!(await vis('#tscard'))) errs.push('Tailscale needs his QR: its card shows over her face');
  await p.evaluate(() => { __S.ts = 'Running'; }); await p.waitForTimeout(5300);
  if (await vis('#tscard')) errs.push('Tailscale running: no card over her face');
  // unlinked on the NAS (her place got a 403: the app forgot it is paired): back to pairing in words
  await p.evaluate(() => { __S.paired = false; onResume(); }); await p.waitForTimeout(300);
  if (!(await vis('#pair')) || !/اتفصل/.test(await p.textContent('#pairst')) || false) errs.push('unlinked: back to pairing, in words');
  // the screen the house serves (ui.json) is THIS screen: rerun tools/kid_ui_release.py koky-phone after a change to it
  const UI = JSON.parse(fs.readFileSync(path.join(ROOT, 'koky-phone/ui.json'), 'utf8'));
  for (const [k, it] of Object.entries(UI.files)) if (it.src.startsWith('koky-phone/') && require('crypto').createHash('sha256').update(fs.readFileSync(path.join(ROOT, it.src))).digest('hex') !== it.sha256) errs.push('ui.json not released for ' + k + ': python3 tools/kid_ui_release.py koky-phone');
  await b.close();
  console.log(errs.length ? 'FAILS:\n' + errs.join('\n') : 'no errors'); process.exit(errs.length ? 1 : 0);
})();
