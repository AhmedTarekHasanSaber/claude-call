// Farida 24.4: the sky behind her eyes (sky.js; he said Dec 21 «الخلفيه عندها فيها effects خفيفه اوي بتدل عالجو … و تتاثر
// بيهم و تغير شكل عيونها لحظه كده و ترجع تاني و التاثيرات تفضل فالخلفيه»). Checks:
//   the weather → the right scene (night / sun / clouds / fog / rain / snow / storm / wind / hot / cold), the moon's real phase;
//   the page: a canvas UNDER her eyes, very faint (never bright), only on her face, nothing drawn while she sleeps;
//   her eyes react a moment and come back: a weather change, a storm's lightning; never during a talk;
//   her heartbeat tells the NAS the sky (sky:kind.reacts.flashes).
// Run: node farida/tests/sky_ui.js   (prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm' };
const KEY = 'test-key-not-real-0000';
const WX = (code, t, extra) => ({ now: Object.assign({ t: t, feels: t, hum: 50, wind: 8, wdir: 0, rain: 0, code: code, kind: 'x', day: 1, time: '' }, extra || {}),
  hours: [], days: [{ d: '2026-12-21', hi: t + 3, lo: t - 4, code: code, kind: 'x', pop: 0, uv: 3, rise: '06:40', set: '17:00' }] });

const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  const home = { t: Date.now() / 1000, app: 1, weather: WX(95, 14, { day: 0 }) };
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url());
    const p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      const q = p.slice(4);
      if (req.method() === 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
      if (q === 'farida/conf.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ key: KEY, voice: 'Kore', lang: 'ar', v: 3 }) });
      if (q === 'farida/out' || q === 'farida/people') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      if (q === 'farida/home.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(home) });
      return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.route('https://generativelanguage.googleapis.com/**', (route) => route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
  await page.addInitScript(() => {
    window.FaridaNative = { version: () => 34, cams: () => {}, update: () => {}, owner: () => false, brightness: () => {}, log: () => {}, audioMode: () => {},
      nasPost: (id, p, json) => { fetch('nas/' + p, { method: 'POST', body: json }).then(async (r) => window.__nasCb(id, r.status, await r.text())); } };
    window.WebSocket = class { constructor() { this.readyState = 0; } send() {} close() {} };
  });
  await page.goto('https://farida.app/index.html?noears&nohear&nofaces&noshush&nofx&noroom&nolamp&day&face=neutral');
  await page.waitForFunction(() => window.FaridaSky && window.Face && Face.debug && window.FaridaUI && FaridaUI.weather, null, { timeout: 20000 });
  await page.waitForTimeout(4500);

  // 1. the weather → the scene (pure)
  const sc = await page.evaluate((list) => list.map((a) => { const w = a[0]; const d = new Date(2026, 11, 21, a[1], 0); const s = FaridaSky.sceneOf(w, d); return s && s.kind + '|' + (s.hot > 0) + '|' + (s.cold > 0) + '|' + (s.windy > 0); }),
    [[WX(0, 22), 12], [WX(0, 22), 22], [WX(2, 20), 12], [WX(3, 20), 12], [WX(45, 15), 8], [WX(63, 15), 12], [WX(73, -2), 12], [WX(95, 18), 20],
     [WX(0, 37), 14], [WX(1, 8), 23], [WX(1, 20, { wind: 38 }), 12]]);
  check(sc[0] === 'sun|false|false|false', 'clear midday = sun: ' + sc[0]);
  check(sc[1] === 'night|false|false|false', 'clear 22:00 = night: ' + sc[1]);
  check(sc[2] === 'sun|false|false|false' && sc[3].startsWith('cloudy'), 'partly cloudy keeps the sun, overcast = cloudy: ' + sc[2] + ' ' + sc[3]);
  check(sc[4].startsWith('fog') && sc[5].startsWith('rain') && sc[6].startsWith('snow|false|true') && sc[7].startsWith('storm'), 'fog / rain / snow (cold) / storm: ' + sc.slice(4, 8));
  check(sc[8] === 'sun|true|false|false' && sc[9] === 'night|false|true|false', 'hot by day, cold at night: ' + sc[8] + ' ' + sc[9]);
  check(sc[10] === 'windy|false|false|true', '38 km/h = windy: ' + sc[10]);
  // the moon: a known full moon (2024-04-23 23:49 UTC) and new moon (2024-04-08 18:21 UTC), a first quarter (2024-04-15 19:13)
  const mp = await page.evaluate(() => [Date.UTC(2024, 3, 23, 23, 49), Date.UTC(2024, 3, 8, 18, 21), Date.UTC(2024, 3, 15, 19, 13)].map((t) => FaridaSky.moonPhase(new Date(t))));
  check(Math.abs(mp[0] - .5) < .03 && (mp[1] < .03 || mp[1] > .97) && Math.abs(mp[2] - .25) < .03, 'the moon\'s phase: ' + mp.map((x) => x.toFixed(3)));
  check(await page.evaluate(() => FaridaSky.moonName(.12) === 'crescent' && FaridaSky.moonName(.5) === 'full' && FaridaSky.moonName(.25) === 'first quarter'), 'moon names');

  // 2. the page: under her eyes, faint, only on her face
  await page.evaluate(() => { window.__ui = FaridaUI; FaridaSky.update(); FaridaUI.go('face'); });
  await page.waitForTimeout(1200);
  const pg = await page.evaluate(() => {
    const cv = document.getElementById('sky'), z = +getComputedStyle(cv).zIndex, zf = +getComputedStyle(document.getElementById('faceBox')).zIndex;
    const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let lit = 0, maxA = 0;
    for (let i = 3; i < d.length; i += 4 * 7) { if (d[i] > 0) lit++; if (d[i] > maxA) maxA = d[i]; }
    return { z, zf, lit, maxA, kind: FaridaSky.scene && FaridaSky.scene.kind, frames: FaridaSky.frames, op: getComputedStyle(cv).opacity, pe: getComputedStyle(cv).pointerEvents, attr: document.body.getAttribute('data-sky') };
  });
  check(pg.kind === 'storm' && pg.attr === 'storm', 'the scene from the NAS weather: ' + pg.kind);
  check(pg.z < pg.zf && pg.pe === 'none', 'the sky is under her eyes and lets touches through: z ' + pg.z + ' < ' + pg.zf);
  check(pg.lit > 50 && pg.frames > 3, 'the sky is drawn: ' + JSON.stringify(pg));
  check(pg.maxA <= 110, 'the sky stays very faint (max alpha ' + pg.maxA + ')');
  check(+pg.op > .9, 'shown on her face: opacity ' + pg.op);
  await page.evaluate(() => FaridaUI.go('clock'));
  await page.waitForTimeout(700);
  check(+(await page.evaluate(() => getComputedStyle(document.getElementById('sky')).opacity)) < .05, 'hidden on the clock');
  await page.evaluate(() => FaridaUI.go('face'));
  await page.waitForTimeout(600);

  // 3. her eyes: lightning → a moment of surprise (looking up), then back by itself
  await page.evaluate(() => { window.__mode = Face.mode.bind(Face); Face.mode = () => {}; __mode('idle'); if (window.Talk) Talk.state = 'idle'; });
  await page.waitForTimeout(2500);
  const fl = await page.evaluate(() => { const r0 = FaridaSky.reacts, f0 = FaridaSky.flashes; FaridaSky._flash(true); return { r: FaridaSky.reacts - r0, f: FaridaSky.flashes - f0, e: Face.expression, last: FaridaSky.last }; });
  check(fl.f === 1 && fl.r === 1 && /surprised|scared/.test(fl.e), 'lightning → her eyes jump: ' + JSON.stringify(fl));
  await page.waitForTimeout(1600);
  const back = await page.evaluate(() => Face.expression);
  check(!/surprised|scared/.test(back), 'and come back by themselves: ' + back);
  const fl2 = await page.evaluate(() => { const r0 = FaridaSky.reacts; FaridaSky._flash(); return FaridaSky.reacts - r0; });
  check(fl2 === 0, 'not every flash: at most one reaction in 90 s');

  // 4. the weather changes (storm → snow): a reaction to the new sky
  home.weather = WX(73, -1, { day: 1 });
  await page.evaluate(() => { Object.defineProperty(FaridaUI, 'weather', { configurable: true, get: () => window.__wx }); });
  await page.evaluate((w) => { window.__wx = w; const r0 = FaridaSky.reacts; FaridaSky.update(); window.__r = FaridaSky.reacts - r0; }, home.weather);
  const ch = await page.evaluate(() => ({ r: window.__r, e: Face.expression, k: FaridaSky.scene.kind, last: FaridaSky.last }));
  check(ch.k === 'snow' && ch.r === 1 && /awe|excited/.test(ch.e), 'storm → snow: her eyes react: ' + JSON.stringify(ch));
  // never during a talk
  const talk = await page.evaluate(async () => {
    const T = window.Talk, was = T && T.state; if (!T) return 'no Talk';
    Object.defineProperty(T, 'state', { configurable: true, writable: true, value: 'talk' });
    window.__wx = { now: Object.assign({}, window.__wx.now, { code: 61, t: 15 }), days: window.__wx.days, hours: [] };
    const r0 = FaridaSky.reacts; FaridaSky.update(); const r = FaridaSky.reacts - r0;
    T.state = was || 'idle'; return r;
  });
  check(talk === 0, 'no reaction during a talk: ' + talk);

  // 5. asleep: nothing drawn
  const sl = await page.evaluate(async () => {
    const f0 = FaridaSky.frames; __mode('asleep'); Face.set('asleep'); await new Promise((r) => setTimeout(r, 1500));
    const f1 = FaridaSky.frames; await new Promise((r) => setTimeout(r, 800)); return { sleeping: Face.sleeping, grew: FaridaSky.frames - f1 };
  });
  check(!sl.sleeping || sl.grew === 0, 'asleep: the sky stops: ' + JSON.stringify(sl));
  await page.evaluate(() => { __mode('idle'); Face.set('neutral'); });

  // 6. the heartbeat carries it
  const hb = await page.evaluate(() => window.faridaHb ? window.faridaHb() : '');
  check(/sky%3A(rain|snow|storm)\.\d+\.\d+/.test(hb), 'heartbeat sky: ' + hb.slice(0, 40) + '…' + (hb.match(/sky%3A[^%]*/) || [''])[0]);

  check(!errs.length, 'page errors: ' + errs.join(' | '));
  await page.screenshot({ path: path.join(require('os').tmpdir(), 'cc-sky.png') });
  await b.close();
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors');
})().catch((e) => { console.log('FAIL', e); process.exit(1); });
