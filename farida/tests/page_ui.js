// Farida's screen in Chromium (Playwright): the page from the APK's assets at its fake origin, the NAS and the native
// bridge faked. Keeps what he asked Dec 19 (a flip clock like his, the weather, the cameras, her eyes) working.
// Run: node farida/tests/page_ui.js   (prints «no errors» and exits 0 when everything holds)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');   // voice/* = web/app/{live.js, voice-core.js, config.json} (copied by Gradle)
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', txt: 'text/plain', wasm: 'application/wasm' };
const pad = (n) => String(n).padStart(2, '0');

function home(app) {
  const now = new Date();
  const hours = [], days = [];
  for (let i = 0; i < 24; i++) hours.push({ h: pad((now.getHours() + i) % 24) + ':00', t: 15 + (i % 7), kind: ['clear', 'partly', 'cloudy', 'rain', 'storm', 'fog', 'clearnight'][i % 7], pop: i % 5 ? 0 : 45 });
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    days.push({ d: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, hi: 20 + i % 3, lo: 10 + i % 2, code: 2, kind: 'partly', pop: i * 10, uv: 3.1, rise: '06:39', set: '16:59' });
  }
  return { t: Date.now() / 1000, app, cams: [{ n: 'Cam1', l: 'الباب' }],
    weather: { now: { t: 19, feels: 18, hum: 63, wind: 14, wdir: 320, rain: 0, code: 2, kind: 'partly', day: 1, time: '' }, hours, days, tz: 'Africa/Cairo', air: { aqi: 87, dust: 64 } } };
}

async function open(b, { nas = 'ok', native = false, query = '', ts = '' } = {}) {
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', (route) => {
    const p = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      if (nas === 'down') return route.fulfill({ status: 502, contentType: 'application/json', body: '{}' });
      if (p === 'nas/farida/home.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(home(2)) });
      return route.fulfill({ status: 404, body: '' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  if (native) await page.addInitScript(() => {
    window.__nat = [];
    window.FaridaNative = { version: () => 1, cams: () => window.__nat.push('cams'), update: (v) => window.__nat.push('update ' + v),
      owner: () => false, brightness: (v) => window.__nat.push('bright ' + v), tsState: () => window.__ts || '{"state":"Starting"}' };
  });
  if (ts) await page.addInitScript((t) => { window.__ts = t; }, ts);
  await page.goto('https://farida.app/index.html' + (query || '?noears'));
  return { page, errs };
}

const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };

const ONLY = process.argv[2] || '';
(async () => {
  if (!ONLY || ONLY === 'page') {
  const b = await chromium.launch();
  // 1. her face is home (Farida 2): she wakes up big and stays; the clock is a screen she fetches
  const { page, errs } = await open(b, { native: true });
  await page.waitForTimeout(800);
  check(await page.evaluate(() => document.body.classList.contains('face') && Face.full), 'starts with her face full screen');
  await page.waitForTimeout(3600);
  check(await page.evaluate(() => document.body.classList.contains('face') && Face.full && FaridaUI.mode === 'face'), 'her face stays home');
  // build 8: her build number shows on her full face too (he said Dec 20 «فريدة مفتوحة ومش مكتوب version»; it was hidden there)
  check(await page.evaluate(() => /^الإصدار \d+(✓ آخر نسخة|فيه أحدث: \d+)?$/.test(document.getElementById('ver').textContent) && +getComputedStyle(document.getElementById('ver')).opacity > .1), 'her build number shows on her full face');
  await page.evaluate(() => FaridaUI.show('clock')); await page.waitForTimeout(400);
  check(await page.evaluate(() => document.getElementById('clock').classList.contains('on') && !document.body.classList.contains('face') && !Face.full && FaridaUI.lastAnim.name === 'clock'), 'she brings the clock in');
  // 2. the flip clock: 12-hour, no leading zero, AM/PM, seconds, the date in English
  const c = await page.evaluate(() => ({ h: document.querySelector('#cardH .h.t span').textContent, m: document.querySelector('#cardM .h.t span').textContent,
    ap: document.getElementById('ampm').textContent, s: document.getElementById('secs').textContent, d: document.getElementById('date').textContent, hour: new Date().getHours() }));
  check(c.h === String((c.hour % 12) || 12), `hour card says ${c.h}`);
  check(/^\d\d$/.test(c.m), `minute card says ${c.m}`);
  check(c.ap === (c.hour < 12 ? 'AM' : 'PM'), `AM/PM says ${c.ap}`);
  check(/^\d\d$/.test(c.s), `seconds say ${c.s}`);
  check(/^(Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day, \d{1,2} [A-Z][a-z]+$/.test(c.d), `date says ${c.d}`);
  // 3. the weather now and the next hours
  check(await page.evaluate(() => document.querySelector('#wnow b') && document.querySelector('#wnow b').textContent === '19°'), 'weather now 19°');
  check(await page.evaluate(() => document.querySelectorAll('#hours .hour').length === 9 && document.querySelector('#hours .hour .tm').textContent === 'Now'), 'now + 8 hours');
  check(await page.evaluate(() => window.__nat.includes('update 2')), 'a newer build on the NAS is offered to the updater');
  // 4. the weather page and back
  await page.click('#wnow'); await page.waitForTimeout(900);
  const w = await page.evaluate(() => ({ on: document.getElementById('weather').classList.contains('on'), tiles: document.querySelectorAll('#wl .tile').length,
    chart: !!document.querySelector('#chart path'), days: document.querySelectorAll('.days .day').length }));
  check(w.on && w.tiles === 6 && w.chart && w.days === 7, 'weather page: ' + JSON.stringify(w));
  await page.click('#door'); await page.waitForTimeout(700);
  check(await page.evaluate(() => document.getElementById('clock').classList.contains('on')), '× goes back to the clock');
  // 5. her face from the small eyes, the clock from the chip; cameras open natively
  await page.click('#spotClock'); await page.waitForTimeout(900);
  check(await page.evaluate(() => document.body.classList.contains('face') && Face.full), 'small eyes open her face');
  await page.click('#faceClock'); await page.waitForTimeout(900);
  check(await page.evaluate(() => document.getElementById('clock').classList.contains('on')), 'time chip goes back to the clock');
  // build 105: the clock page's «Cameras» button is gone: the cameras' icon is on her face's screen, and his face is its key (camkey_ui.js has all of it)
  check(await page.evaluate(() => !document.getElementById('camsBtn') && !!document.querySelector('#faceCams svg') && !window.__nat.includes('cams')), 'the cameras\' button left the clock page for her face\'s screen, and nothing opened them');
  check(await page.evaluate(() => FaridaUI.show('cameras')) === false && await page.evaluate(() => !window.__nat.includes('cams')), 'without his face nothing brings the cameras');
  await page.evaluate(() => { FaridaUI.show('cameras', { his: true }); }); await page.waitForTimeout(1900);
  check(await page.evaluate(() => window.__nat.includes('cams')), 'his own phone opens the native camera grid');
  check(await page.evaluate(() => window.__nat.some((x) => x.startsWith('bright '))), 'the brightness is set by the page');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), 'nothing spills off the screen');
  // 5b. build 91: her word rules are made ready by themselves in the first quiet seconds after a start (ready.js), every part of them there, and no step of it is felt
  await page.waitForFunction(() => window.FaridaReady && FaridaReady.S.done, null, { timeout: 60000 }).catch(() => {});
  const rd = await page.evaluate(() => window.FaridaReady && FaridaReady.S); check(rd && rd.done && !rd.err && rd.of > 150 && rd.top < 90, 'her word rules are ready before anybody speaks: ' + JSON.stringify(rd));
  fails.push(...errs);
  // 6. no NAS: the clock still runs and says it is looking, no errors
  const down = await open(b, { nas: 'down' });
  await down.page.waitForTimeout(4500);
  await down.page.evaluate(() => FaridaUI.go('clock')); await down.page.waitForTimeout(600);
  check(await down.page.evaluate(() => /Looking for the house/.test(document.getElementById('wnow').textContent) && document.querySelector('#cardM .h.t span').textContent.length === 2), 'NAS down: clock + «Looking for the house»');
  await down.page.evaluate(() => { FaridaUI.show('cameras', { his: true }); }); await down.page.waitForTimeout(1900);
  check(await down.page.evaluate(() => document.getElementById('toast').classList.contains('on')), 'outside the tablet, Cameras says so');
  fails.push(...down.errs);
  // 6b. her Tailscale's one-time login (Dec 19): NeedsLogin = a small QR of the login page + the Arabic line; Running = gone for good
  const LOGIN = 'https://login.tailscale.com/a/1a2b3c4d5e6f7';
  const tq = await open(b, { native: true, ts: JSON.stringify({ state: 'NeedsLogin', url: LOGIN }) });
  await tq.page.waitForTimeout(900);
  const q1 = await tq.page.evaluate(() => { const e = document.getElementById('tsqr'), r = e && e.getBoundingClientRect();
    return { on: !!e && e.classList.contains('on') && getComputedStyle(e).opacity > .9, url: TsLogin.url, line: e ? e.querySelector('p').textContent : '',
      cells: e ? (e.querySelector('path').getAttribute('d').match(/M/g) || []).length : 0, inside: !!r && r.right <= innerWidth && r.bottom <= innerHeight && r.width < innerWidth / 4 }; });
  check(q1.on && q1.url === LOGIN && q1.cells > 150 && q1.inside, 'NeedsLogin shows a small QR of the login page: ' + JSON.stringify(q1));
  check(q1.line === 'امسح الكود ده من موبايلك عشان أفضل معاك برا البيت', 'the QR says what to do: ' + q1.line);
  check(await tq.page.evaluate(() => { const q = qrcode(0, 'M'); q.addData('https://login.tailscale.com/a/1a2b3c4d5e6f7'); q.make();
    const n = q.getModuleCount(); let k = 0; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) k += q.isDark(r, c);
    return (document.querySelector('#tsqr path').getAttribute('d').match(/M/g) || []).length === k; }), 'the QR drawn is the login page\'s');
  await tq.page.evaluate(() => onTs(JSON.stringify({ state: 'Starting' }))); await tq.page.waitForTimeout(100);
  check(await tq.page.evaluate(() => TsLogin.shown), 'a passing Starting (a slow answer) keeps the QR');
  await tq.page.evaluate(() => onTs(JSON.stringify({ state: 'Running', ips: ['100.64.0.9'] }))); await tq.page.waitForTimeout(700);
  check(await tq.page.evaluate(() => !TsLogin.shown && !document.getElementById('tsqr') && localStorage.getItem('tsOk') === '1'), 'Running hides the QR');
  await tq.page.evaluate((u) => onTs(JSON.stringify({ state: 'NeedsLogin', url: u })), LOGIN); await tq.page.waitForTimeout(300);
  check(await tq.page.evaluate(() => !TsLogin.shown && !document.getElementById('tsqr')), 'once it ran, the QR never comes back');
  fails.push(...tq.errs);
  // 7. every expression draws without an error (shy with her blush, heart eyes too)
  const ex = await open(b, { nas: 'down', query: '?face=wink&noears' });
  await ex.page.waitForTimeout(3000);
  for (const n of ['happy', 'joy', 'pleased', 'love', 'heart', 'shy', 'blush', 'excited', 'sad', 'angry', 'surprised', 'sleepy', 'asleep', 'dizzy', 'thinking', 'curious', 'scared', 'suspicious', 'listening'])
    await ex.page.evaluate((n) => Face.set(n), n), await ex.page.waitForTimeout(120);
  check(await ex.page.evaluate(() => { Face.set('shy'); return Face.expression === 'shy' && Face.moods().includes('love'); }), 'shy and heart eyes are moods');
  fails.push(...ex.errs);
  await b.close();
  // 8. the tablet prompt only reframes the phone's: every swap's text must still be in the phone's dial prompt
  {
    const vm = require('vm'), w = {}; w.window = w; vm.createContext(w);
    vm.runInContext(fs.readFileSync(path.join(WEBAPP, 'voice-core.js'), 'utf8'), w);
    vm.runInContext(fs.readFileSync(path.join(ASSETS, 'voice-tablet.js'), 'utf8'), w);
    for (const v of ['Kore', 'Puck']) { const m = w.FaridaTablet.missing(v); check(!m.length, `voice-tablet swaps missing from the phone prompt (${v}): ${m.join(' | ').slice(0, 200)}`); }
    const p = w.FaridaTablet.prompt('Kore', 'ar', '');
    check(!/صاحب التليفون|بيكلمك من موبايل|إنت اللي بترد على مكالمته/.test(p), 'no call framing left in the tablet prompt');
    check(/^LANGUAGE:/.test(w.FaridaTablet.prompt('Puck', 'en', '')), 'English through the phone\'s withLang');
  }
  }
  // 9. her voice (Gemini Live faked), 10. her face memory, 11. the silence, 12. the wake gate / sleep / eyes (wake_ui), 13. build 8 (an old WebView, her errors to the NAS, the lamp, the room's light, drawings, animations, eyes that never race; build8_ui): their own files, run from here so this one command checks all of her
  // 10. her face memory (phase 2): the pure parts + the real models in node, then the page with real photos and a fake feed
  // 14. build 9 (the plug core and its parts: office, prayer, body / moments, morning, what's new; build9_ui) and each part's own test in node (Cairo time)
  // Dec 22: the parts run three at a time (they don't depend on each other), the longest first; a part that fails runs once more
  // alone before it counts (three browsers on a busy machine: a late frame is not a bug). `page_ui.js page` = this file's own checks
  // only, `page_ui.js parts` = the others only, `page_ui.js <part of a name>` = those
  if (ONLY !== 'page') {
    const CAIRO = { TZ: 'Africa/Cairo' };
    const parts = [['shush_ui.js', 600000], ['wake_ui.js', 400000], ['build9_ui.js', 400000], ['build8_ui.js', 300000], ['faces_ui.js', 300000], ['line_ui.js', 180000], ['sky_ui.js', 300000, CAIRO], ['eyes_ui.js', 300000], ['quit_ui.js', 300000], ['voice_ui.js', 240000], ['name_ui.js', 200000], ['touch_ui.js', 200000], ['seen_ui.js', 180000],
      ['meet_test.js', 300000],   // build 85: a meeting's native half (it needs a JDK)
      ['faces_test.js', 120000], ['hands_test.js', 120000], ['spot_test.js', 120000], ['shapes_test.js', 60000], ['beat_test.js', 60000], ['gaze_test.js', 60000], ['thumb_test.js', 60000], ['plug_test.js', 120000, CAIRO], ['office_test.js', 120000, CAIRO], ['prayer_test.js', 120000, CAIRO], ['morning_test.js', 120000, CAIRO], ['body_test.js', 120000, CAIRO], ['smile_test.js', 60000], ['mind_test.js', 60000], ['seen_test.js', 120000, CAIRO],
      ['ears_test.js', 120000], ['turn_test.js', 60000], ['engine_test.js', 120000], ['scribe_test.js', 60000], ['selftest_ui.js', 120000], ['paths_test.js', 60000], ['listen_test.js', 60000], ['wake2_test.js', 120000], ['pals_test.js', 60000, CAIRO], ['teen_test.js', 60000, CAIRO], ['moves_test.js', 60000, CAIRO], ['looks_test.js', 60000], ['sure_test.js', 60000, CAIRO], ['names_test.js', 60000], ['tail_test.js', 60000], ['keep_test.js', 60000]].filter(([f]) => !ONLY || ONLY === 'parts' || f.includes(ONLY));
    const one = ([f, ms, env]) => new Promise((done) => {
      const t0 = Date.now();
      require('child_process').execFile(process.execPath, [path.join(__dirname, f)], { encoding: 'utf8', timeout: ms, maxBuffer: 1 << 26, env: env ? Object.assign({}, process.env, env) : process.env }, (e, so, se) => {
        const out = ((so || '') + (se || '')).trim(), good = /^no errors\b/.test(out.split('\n').pop());
        if (process.env.SHOW) console.log((good ? 'ok   ' : 'FAIL ') + f + ' ' + Math.round((Date.now() - t0) / 1000) + ' s' + (good ? '' : ': ' + out.slice(-1500)));
        done(good ? null : out.slice(-800));
      });
    });
    parts.unshift(...[['read_ui.js', 300000, CAIRO], ['read_test.js', 60000, CAIRO]].filter(([f]) => !ONLY || ONLY === 'parts' || f.includes(ONLY)));   // build 101: the reading game, ten questions for a star
    parts.unshift(...[['glass_ui.js', 420000, CAIRO]].filter(([f]) => !ONLY || ONLY === 'parts' || f.includes(ONLY)));   // build 94: any touch wakes her, what lies on the glass is no finger
    parts.unshift(...[['meet_ui.js', 300000, CAIRO], ['meet_test.js', 60000]].filter(([f]) => !ONLY || ONLY === 'parts' || f.includes(ONLY)));   // build 85: meeting mode
    parts.unshift(...[['living_ui.js', 400000, CAIRO], ['living_test.js', 90000], ['what_test.js', 60000]].filter(([f]) => !ONLY || ONLY === 'parts' || f.includes(ONLY)));   // build 90: what is drawn on her screen lives
    parts.unshift(...[['songs_ui.js', 300000, CAIRO], ['songs_test.js', 90000, CAIRO], ['sing_test.js', 60000, CAIRO], ['singtalk_ui.js', 120000, CAIRO]].filter(([f]) => !ONLY || ONLY === 'parts' || f.includes(ONLY)));   // build 91: her songs
    const again = [], q = parts.slice();
    await Promise.all([0, 1, 2].map(async () => { let p; while ((p = q.shift())) if (await one(p)) again.push(p); }));
    for (const p of again) { const bad = await one(p); if (bad) fails.push(p[0] + ': ' + bad); }
  }
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors');
})();
