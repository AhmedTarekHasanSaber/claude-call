// «فريدة» on Layan's phone (Dec 29): linked with the code of her row in his «أماكني» (only=place); a board code is refused; her stars
// READ ONLY (never a change sent; hidden while the house doesn't show them to her, and that never unlinks her); ONE yes for the place and
// the map; Tailscale as his QR; the build number looks for an update; once linked, Farida herself (farida/pal/) over the screen,
// her stars behind a chip at the top right. Run: node layan-phone/tests/page_ui.js → «no errors»
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
(async () => {
  const errs = [], b = await chromium.launch(), p = await b.newPage({ viewport: { width: 400, height: 860 } });
  p.on('pageerror', (e) => errs.push(e.message));
  // the app serves its page under https://farida.app/ from its assets; pal/ is copied in at build time from farida/pal, face.js and the calls' live.js
  const ROOT = path.join(__dirname, '..', '..'), A = path.join(__dirname, '../app/src/main/assets');
  const PAL = { 'pal/pal.js': 'farida/pal/pal.js', 'pal/pal.css': 'farida/pal/pal.css', 'pal/face.js': 'farida/app/src/main/assets/face.js', 'pal/rings.js': 'farida/app/src/main/assets/rings.js', 'pal/car-controls.js': 'farida/app/src/main/assets/car-controls.js', 'pal/live.js': 'web/app/live.js' };
  await p.route('https://farida.app/**', (r) => {
    const u = new URL(r.request().url()).pathname.slice(1) || 'index.html', f = PAL[u] ? path.join(ROOT, PAL[u]) : path.join(A, u);
    if (u.includes('..') || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '{}' });
    r.fulfill({ status: 200, body: fs.readFileSync(f), contentType: u.endsWith('.js') ? 'application/javascript' : u.endsWith('.css') ? 'text/css' : 'text/html' });
  });
  await p.route(/^(?!https:\/\/farida\.app\/).*/, (r) => { errs.push('went out: ' + r.request().url()); r.abort(); });
  await p.addInitScript(() => {
    const kept = JSON.parse(window.name || localStorage.getItem('fake') || '{}');   // (window.name: kept over a reload for sure; Chromium's file:// storage sometimes isn't)
    const B = { name: 'Kid', ver: 3, week: 1, star: 2, x: 1, last: { star: 4, x: 0 }, items: [
      { id: 'i1', k: 'star', why: 'رتبت لعبها', at: Date.now() / 1000 - 7200 }, { id: 'i2', k: 'x', why: 'زعقت', at: Date.now() / 1000 - 3600 }, { id: 'i3', k: 'star', why: 'ذاكرت', at: Date.now() / 1000 - 60 }] };
    const S = window.__S = { paired: !!kept.paired, code: '482913', board: '111222', reqs: [], place: kept.paired ? 'on' : 'ask', agreed: 0, maps: [], ts: 'NeedsLogin', hers: false };
    try { Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: (c) => { S.gum = c; return Promise.resolve({ getTracks: () => [] }); } }, configurable: true }); } catch (e) { }
    const Fake = class { constructor(o) { S.lives = (S.lives || 0) + 1; this.o = o; } async start() { return true; } stop() {} };   // (the voice faked: nothing goes to Google here)
    Object.defineProperty(window, 'GeminiLive', { get: () => Fake, set: () => {}, configurable: false });
    S.ME = { key: 'K', voice: 'Kore', models: ['m1'], name: 'Kid', girl: true, small: true, known: true, facts: [], bond: [], ask: [] };
    const keep = () => { localStorage.setItem('fake', JSON.stringify({ paired: S.paired })); window.name = JSON.stringify({ paired: S.paired }); };
    window.Nas = {
      version: () => 1, newKey: () => { S.newKeys = (S.newKeys || 0) + 1; }, paired: () => S.paired, setPaired: (v) => { S.paired = v; keep(); },
      ts: () => JSON.stringify(S.ts === 'NeedsLogin' ? { state: S.ts, url: 'https://login.tailscale.com/a/abc123def' } : { state: S.ts }), place: () => S.place,
      newest: () => { S.newests = (S.newests || 0) + 1; setTimeout(() => onNewest(S.newestV || 1), 20); },
      upNow: () => { S.ups = (S.ups || 0) + 1; setTimeout(() => onUp(S.upRes || 'same'), 30); },
      map: () => (S.maps.length ? (S.maps[S.maps.length - 1] ? 'yes' : 'no') : ''), mapSet: (y) => { S.maps.push(y); },
      agree: () => { S.agreed++; S.place = 'on'; },
      net: () => '3145728', quit: () => { S.quits = (S.quits || 0) + 1; },
      awake: (on) => { (S.awake = S.awake || []).push(on); },
      req(id, method, path, body) {
        const o = body ? JSON.parse(body) : {}; S.reqs.push(method + ' ' + path); let code = 200, r;
        if (path === '/board/pair' && !o.kid) S.noKid = 1;
        if (path === '/board/pair') r = o.code === S.code ? { ok: true, only: 'place' } : o.code === S.board ? { ok: true, farida_board: B } : (code = 403, { error: 'الكود غلط' });
        else if (path === '/board/v.json' && method === 'GET') { if (S.hers) r = S.notMine ? { mine: false } : B; else { code = 403; r = { error: 'not paired' }; } }
        else if (path === '/pal/me.json' && method === 'GET') r = S.ME;
        else if ((path === '/pal/talk' || path === '/pal/note') && method === 'POST') r = { ok: true };
        else { code = 400; r = {}; }
        setTimeout(() => window.__nas(id, code, JSON.stringify(r), 'lan'), 40);
      },
    };
  });
  const vis = (s) => p.$eval(s, (e) => !e.hidden);
  await p.goto('https://farida.app/index.html'); await p.evaluate(() => { localStorage.removeItem('fake'); window.name = ''; });
  if (!(await vis('#pair')) || await vis('#home')) errs.push('first: the pairing screen');
  if (await vis('#onlycard')) errs.push('nothing asked before it is linked');
  await p.fill('#code', '111222'); await p.click('#pairgo'); await p.waitForTimeout(300);
  if (await p.evaluate(() => __S.paired) || await vis('#home') || !/أماكني/.test(await p.textContent('#pairst'))) errs.push('a board code is refused, in words');
  if (await p.evaluate(() => __S.newKeys) !== 1) errs.push('a board code: the key thrown away (never her place under a board key)');
  await p.fill('#code', '٤٨٢٩١٣'); if ((await p.inputValue('#code')) !== '482913') errs.push('Arabic digits become the code');
  await p.click('#pairgo'); await p.waitForTimeout(400);
  if (!(await p.evaluate(() => __S.paired)) || await vis('#pair')) errs.push('linked: kept');
  if (!(await vis('#face')) || !(await p.$('.pal-b')) || await vis('#home')) errs.push('linked: her face over the screen and her one button');
  if (await p.evaluate(() => __S.lives || 0)) errs.push('nothing listens before her tap');
  if (await vis('#sc') || await vis('#stars')) errs.push('stars: hidden while the house does not show them to her');
  if (!(await vis('#onlycard')) || !/خريطته/.test(await p.textContent('#onlycard')) || !/إشعار ظاهر/.test(await p.textContent('#onlycard'))) errs.push('one yes asked: the place, the map, the notice, in words');
  if (await p.evaluate(() => __S.agreed)) errs.push('nothing says yes by itself');
  await p.click('#onlyyes'); await p.waitForTimeout(400);
  if (await p.evaluate(() => __S.agreed) !== 1 || JSON.stringify(await p.evaluate(() => __S.maps)) !== '[true]' || await vis('#onlycard')) errs.push('one yes = the place and the map, then gone');
  if (!/شغال/.test(await p.textContent('#onlyst'))) errs.push('her place: its state said');
  // Farida talks with her: a tap, her memory read from the house; the screen kept on; a second tap ends it
  await p.click('.pal-b'); await p.waitForTimeout(400);
  if (await p.evaluate(() => __S.lives) !== 1 || !(await p.evaluate(() => __S.reqs.includes('GET /pal/me.json')))) errs.push('a tap: she talks, her memory read from the house');
  if ((await p.evaluate(() => __S.awake || [])).slice(-1)[0] !== true) errs.push('the screen stays on while she talks');
  await p.click('.pal-b'); await p.waitForTimeout(300);
  if ((await p.evaluate(() => __S.awake || [])).slice(-1)[0] !== false) errs.push('a second tap ends it');
  // her mic on the loudspeaker (Dec 30): the echo canceller and level kept, Chromium's noise suppression and voice isolation off
  const g = await p.evaluate(() => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, voiceIsolation: true } }).then(() => __S.gum));
  if (!g || !g.audio || g.audio.noiseSuppression !== false || g.audio.voiceIsolation !== false || g.audio.echoCancellation !== true || g.audio.autoGainControl !== true) errs.push('mic: her voice not cut on the loudspeaker ' + JSON.stringify(g));
  // her stars, once the house shows them to her: a chip over her face, a tap opens them, ✕ / back closes
  await p.evaluate(() => { __S.hers = true; onResume(); }); await p.waitForTimeout(300);
  if (!(await vis('#sc')) || !/٢/.test(await p.textContent('#sc'))) errs.push('stars: the chip over her face');
  await p.click('#sc'); await p.waitForTimeout(200);
  if (!(await vis('#home')) || !(await vis('#stars'))) errs.push('stars: shown when the house gives them');
  if (!/٢/.test(await p.textContent('#tot')) || !/١/.test(await p.textContent('#tot'))) errs.push('stars: the counts');
  if ((await p.$$('#list .row')).length !== 3 || !/ذاكرت/.test(await p.textContent('#list .row'))) errs.push('stars: the week, newest first');
  if (!/برافو/.test(await p.textContent('#mood')) || !(await p.$('#sky svg'))) errs.push('stars: the week\'s feeling');
  if (await p.$('#star') || await p.$('#x') || await p.$('.del') || await p.$('#clear') || await p.$('#name') || await p.$('#why')) errs.push('stars: nothing on her phone changes the board');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-layan-phone.png' });
  await p.click('#shut'); await p.waitForTimeout(100);
  if (await vis('#home') || !(await vis('#face'))) errs.push('stars: ✕ closes, her face again');
  await p.click('#sc'); if (await p.evaluate(() => onBack()) !== true || await vis('#home')) errs.push('stars: back closes them');
  if (await p.evaluate(() => onBack()) !== false) errs.push('back on her face: the app\'s own');
  // a refusal of the stars never unlinks her
  await p.evaluate(() => { __S.hers = false; onResume(); }); await p.waitForTimeout(300);
  if (await vis('#stars') || await vis('#sc') || !(await vis('#face')) || !(await p.evaluate(() => __S.paired))) errs.push('stars refused: hidden, still linked');
  await p.evaluate(() => { __S.hers = true; __S.notMine = true; onResume(); }); await p.waitForTimeout(300);
  if (await vis('#stars') || await vis('#sc')) errs.push('stars: {mine:false} (another child\'s board) hidden');
  await p.evaluate(() => { __S.notMine = false; });   // its own Tailscale: his QR, no button
  await p.waitForTimeout(200);
  if (!(await vis('#tsqr svg')) || !/يمسح الكود/.test(await p.textContent('#tsst'))) errs.push('ts: the login is a QR for his phone');
  if (!(await vis('#tscard'))) errs.push('ts: needs his QR, its card over her face');
  await p.evaluate(() => { __S.ts = 'Running'; }); await p.waitForTimeout(5400);
  if (await vis('#tsqr') || await vis('#tscard') || !/شغال/.test(await p.textContent('#tsst'))) errs.push('ts: running, said, no card over her face');
  // his word (Dec 30): only «الإصدار N», nothing beside it, whatever the release is
  await p.evaluate(() => onNewest(170)); if ((await p.textContent('#ver')).trim() !== 'الإصدار ١') errs.push('ver: only «الإصدار N»');
  // the build number (his rule 8): a tap looks at once; the latest said, a newer one said
  await p.click('#ver'); await p.waitForTimeout(150);
  if (await p.evaluate(() => __S.ups) !== 1 || !/آخر نسخة/.test(await p.textContent('#toast'))) errs.push('ver: a tap looks, «the latest» said');
  await p.evaluate(() => { __S.upRes = 'new 9'; }); await p.click('#ver'); await p.waitForTimeout(150);
  if (await p.evaluate(() => __S.ups) !== 2 || !/بنزّل نسخة/.test(await p.textContent('#toast'))) errs.push('ver: a newer one fetched, said');
  if (await p.$('#st')) errs.push('no extra line under her stars');
  // her row gone on the NAS (Place got 403): back to linking, in words
  await p.evaluate(() => { __S.paired = false; onResume(); }); await p.waitForTimeout(100);
  if (!(await vis('#pair')) || await vis('#face') || await vis('#sc') || !/اتفصل/.test(await p.textContent('#pairst'))) errs.push('unlinked by the house: the linking screen, in words');
  await p.evaluate(() => { __S.paired = true; localStorage.setItem('fake', JSON.stringify({ paired: true })); window.name = JSON.stringify({ paired: true }); });
  await p.reload(); await p.waitForTimeout(400);
  if (!(await vis('#face')) || await vis('#pair')) errs.push('reopened: her face');
  if (await p.evaluate(() => __S.noKid)) errs.push('pairing: always kid: 1 (the house refuses a board code before keeping a key)');
  const bad = (await p.evaluate(() => __S.reqs)).filter((x) => !/^(POST \/board\/pair|GET \/board\/v\.json|GET \/pal\/me\.json|POST \/pal\/(talk|note))$/.test(x));
  if (bad.length) errs.push('only reads and the pairing ever sent: ' + bad.join(','));
  await b.close();
  console.log(errs.length ? 'FAILS:\n' + errs.join('\n') : 'no errors'); process.exit(errs.length ? 1 : 0);
})();
