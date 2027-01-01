// Build 99 (Dec 24, he said «اعمل ايكون لل naughty board على يمين بره»): the stars board's icon on her face's screen, on the right above the other small ones: one touch brings the board.
// Two quick touches bring it once and are not her silence; no house = it says so and her face stays; not at his work. Run: node farida/tests/boardicon_ui.js («no errors»); SHOT=<dir> keeps the pictures
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app'), SHOT = process.env.SHOT || require('os').tmpdir();
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', ogg: 'audio/ogg', wasm: 'application/wasm' };
const BOARD = { name: 'Kid', ver: 1, week: 0, star: 2, x: 1, last: null, items: [{ id: 'a1', k: 'star', why: 'رتبت لعبها', at: 1 }, { id: 'a2', k: 'star', why: 'ساعدت أخوها', at: 2 }, { id: 'a3', k: 'x', why: 'زعقت', at: 3 }] };
const WEATHER = { weather: { now: { t: 17, kind: 'cloud', feels: 16 }, hours: Array.from({ length: 24 }, (_, i) => ({ h: (i + 9) % 24, t: 15 + (i % 7), kind: 'cloud', pop: 0 })), days: [] } };
let fails = 0, n = 0; const check = (ok, w) => { n++; if (!ok) { fails++; console.log('FAIL ' + w); } };
async function open(b, o) {
  const x = Object.assign({ board: true, wx: true, apps: true }, o), ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true }), page = await ctx.newPage(), errs = [], net = { board: x.board, asked: 0 };
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route('https://farida.app/**', (route) => {
    const p = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\//, '') || 'index.html', json = (v) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v) });
    if (p === 'nas/farida/board.json') { net.asked++; return net.board ? json(BOARD) : route.fulfill({ status: 502, body: '' }); }
    if (p === 'nas/farida/home.json' && x.wx) return json(WEATHER);
    if (p.startsWith('nas/')) return route.fulfill({ status: 404, body: '' });
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript((apps) => {
    window.__tts = []; const list = apps ? [{ id: 'plex', name: 'Plex', state: 'on' }] : [];
    window.FaridaNative = { version: () => 99, owner: () => true, brightness: () => {}, tts: (t) => { window.__tts.push(t); return true; }, tsState: () => '{"state":"Running"}', apps: () => JSON.stringify({ v: '7.0', apps: list, why: '' }), appsLook: () => {}, screenOn: () => true, log: () => {}, away: () => '', silent: () => {} };
    try { localStorage.setItem('morning', JSON.stringify({ said: '2099-01-01', card: '2099-01-01', talk: '2099-01-01' })); } catch (e) {}
  }, x.apps);
  await page.goto('https://farida.app/index.html?noears&nofaces&day&nofx'); await page.waitForTimeout(x.wait || 5200); await page.evaluate(() => { FaridaPlug.night = () => false; });
  return { ctx, page, errs, net };
}
const until = async (page, f, ms) => { for (let i = 0; i < ms / 50; i++) { if (await page.evaluate(f)) return true; await page.waitForTimeout(50); } return false; };
const box = (page) => page.evaluate(() => { const r = (id) => { const e = document.getElementById(id), b = e.getBoundingClientRect(); return getComputedStyle(e).display === 'none' || !b.width ? null : [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v * 10) / 10); };
  const s = [...document.querySelectorAll('#faceBoard svg')].map((e) => { const b = e.getBoundingClientRect(); return [(b.top + b.bottom) / 2, b.left, b.right, getComputedStyle(e).fill]; }); return { b: r('faceBoard'), a: r('faceApps'), w: r('faceWx'), c: r('faceClock'), s, op: +getComputedStyle(document.getElementById('faceBoard')).opacity }; });
const tap = async (page, r) => page.touchscreen.tap((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  { // A: where it is, what a touch does
    const { ctx, page, errs } = await open(b); let g = await box(page);
    check(g.b && g.a && g.w && g.c && g.a[3] < g.b[1] && g.b[3] < g.c[1] && g.c[3] < g.w[1], 'A: from the bottom up: the weather, the clock, the board, the apps (he said Jan 1): ' + JSON.stringify(g));
    check(g.b && Math.abs(g.b[2] - g.c[2]) < 1 && g.b[2] <= 1280 && g.b[3] - g.b[1] >= 44 && g.b[2] - g.b[0] >= 80 && g.op === 1, 'A: at the right edge like them, big enough for a small finger: ' + JSON.stringify(g.b));
    const gaps = [g.b[1] - g.a[3], g.c[1] - g.b[3], g.w[1] - g.c[3]]; check(Math.max(...gaps) - Math.min(...gaps) < 2.5, 'A: evenly spaced: ' + gaps);
    const mid = (g.b[1] + g.b[3]) / 2, l = g.s[0][1] - g.b[0], r = g.b[2] - g.s[1][2]; check(g.s.length === 2 && g.s.every((x) => Math.abs(x[0] - mid) < 1.2) && Math.abs(l - r) < 1.5 && g.s[0][3] === 'rgb(255, 201, 64)' && g.s[1][3] === 'rgb(255, 138, 122)', 'A: a gold star and an X like the board\'s, in its middle: ' + JSON.stringify(g.s) + ' ' + [l, r]);
    await page.screenshot({ path: path.join(SHOT, 'farida-board-icon.png') });
    const talks = await page.evaluate(() => { window.__o = 0; const f = Talk.open; Talk.open = function () { window.__o++; return f.apply(this, arguments); }; return Talk.S.state; });
    await tap(page, g.b); check(await until(page, () => FaridaUI.mode === 'board' && FaridaPlug.shown() === 'board', 3000), 'A: one touch brings the board');
    await page.waitForTimeout(900); check(await page.evaluate(() => document.querySelectorAll('#screen-board .bt').length === 3), 'A: with the stars and the X on it'); check(await page.evaluate(() => getComputedStyle(document.getElementById('faceBoard')).pointerEvents === 'none' && +getComputedStyle(document.getElementById('faceBoard')).opacity < .1), 'A: the small icons are not over it');
    check(talks === 'idle' && await page.evaluate(() => window.__o === 0 && !window.__tts.length), 'A: and not a word is said');
    await page.evaluate(() => document.querySelector('#screen-board .eyespot').click()); check(await until(page, () => FaridaUI.mode === 'face', 3000), 'A: her small eyes bring her face back');
    // two quick touches: once, and no silence
    await page.waitForTimeout(1700); await page.evaluate(() => { window.__shown = 0; const f = FaridaPlug.showScreen; FaridaPlug.showScreen = function (n) { if (n === 'board') window.__shown++; return f.apply(this, arguments); }; });
    await tap(page, g.b); await page.waitForTimeout(110); await tap(page, g.b); await page.waitForTimeout(3300);
    check(await page.evaluate(() => FaridaUI.mode === 'board' && window.__shown === 1 && !Shush.silent && !Shush.ons), 'A: two quick touches: the board once, and she isn\'t silenced: ' + JSON.stringify(await page.evaluate(() => [FaridaUI.mode, window.__shown, Shush.silent, Shush.ons])));
    // the apps' icon the same
    await page.evaluate(() => go('face')); await page.waitForTimeout(1700); g = await box(page); await tap(page, g.a); await page.waitForTimeout(110); await tap(page, g.a); await page.waitForTimeout(3000); check(await page.evaluate(() => FaridaUI.mode === 'apps' && !Shush.silent && !Shush.ons), 'A: the apps\' icon touched twice: the same');
    // two taps on her face are still her silence
    await page.evaluate(() => go('face')); await page.waitForTimeout(1700); await page.touchscreen.tap(640, 150); await page.waitForTimeout(110); await page.touchscreen.tap(640, 150); await page.waitForTimeout(1100); check(await page.evaluate(() => Shush.silent === true), 'A: two on her face still are'); await page.evaluate(() => Shush.off('test'));
    // at his work it isn't there; back at home it is
    await page.evaluate(() => { window.__place = Office.place; Office.place = () => 'away'; FaridaPlug.emit('place', { place: 'away', from: 'home', away: true }); }); check(!(await box(page)).b, 'A: not at his work'); await page.evaluate(() => { Office.place = window.__place; FaridaPlug.emit('place', { place: 'home', from: 'away', away: false }); }); check(!!(await box(page)).b, 'A: and at home again');
    check(!errs.length, 'A: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  { // B: the house can't be reached: it says so and stays; then it comes
    const { ctx, page, errs, net } = await open(b, { board: false, wx: false, apps: false }), g = await box(page);
    check(g.b && !g.a && !g.w && g.b[3] < g.c[1] && g.c[1] - g.b[3] < 12, 'B: right above the clock when the others aren\'t there: ' + JSON.stringify(g));
    await tap(page, g.b); check(await until(page, () => /مش واصلة من البيت/.test(document.getElementById('toast').textContent) && document.getElementById('toast').classList.contains('on'), 5500), 'B: no house: it says so'); check(await page.evaluate(() => FaridaUI.mode === 'face'), 'B: and her face stays');
    net.board = true; await page.waitForTimeout(1600); await tap(page, g.b); check(await until(page, () => FaridaUI.mode === 'board', 6000), 'B: the house is back: the board'); await page.waitForTimeout(1600); check(await page.evaluate(() => FaridaUI.mode === 'board' && document.querySelectorAll('#screen-board .bt').length === 3), 'B: whole, and it stays');
    check(!errs.length, 'B: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  { // C: without the weather, or without the apps: still right above the clock
    for (const [o, w] of [[{ wx: false }, 'a'], [{ apps: false }, 'w']]) { const { ctx, page } = await open(b, o), g = await box(page), u = g[w]; check(g.b && u && !g[w === 'a' ? 'w' : 'a'] && g.c[1] - g.b[3] > 2 && g.c[1] - g.b[3] < 12 && (w === 'w' ? u[1] - g.c[3] > 2 : g.b[1] - u[3] > 2 && g.c[3] > 690), 'C: just above the clock, ' + (w === 'a' ? 'no weather' : 'no apps') + ': ' + JSON.stringify(g)); await ctx.close(); }
  }
  await b.close(); console.log(fails ? fails + ' of ' + n + ' failed' : 'no errors (' + n + ' checks)'); process.exit(fails ? 1 : 0);
})();
