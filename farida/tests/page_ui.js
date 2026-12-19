// Farida's screen in Chromium (Playwright): the page from the APK's assets at its fake origin, the NAS and the native
// bridge faked. Keeps what he asked Dec 19 (a flip clock like his, the weather, the cameras, her eyes) working.
// Run: node farida/tests/page_ui.js   (prints «no errors» and exits 0 when everything holds)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', txt: 'text/plain' };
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

async function open(b, { nas = 'ok', native = false, query = '' } = {}) {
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
    const f = path.join(ASSETS, p);
    if (!f.startsWith(ASSETS) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  if (native) await page.addInitScript(() => {
    window.__nat = [];
    window.FaridaNative = { version: () => 1, cams: () => window.__nat.push('cams'), update: (v) => window.__nat.push('update ' + v),
      owner: () => false, brightness: (v) => window.__nat.push('bright ' + v) };
  });
  await page.goto('https://farida.app/index.html' + query);
  return { page, errs };
}

const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };

(async () => {
  const b = await chromium.launch();
  // 1. she wakes up big, then takes her place above the clock
  const { page, errs } = await open(b, { native: true });
  await page.waitForTimeout(800);
  check(await page.evaluate(() => document.body.classList.contains('face') && Face.full), 'starts with her face full screen');
  await page.waitForTimeout(3600);
  check(await page.evaluate(() => document.getElementById('clock').classList.contains('on') && !document.body.classList.contains('face') && !Face.full), 'then the clock');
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
  check(await page.evaluate(() => document.querySelectorAll('#hours .hour').length === 6 && document.querySelector('#hours .hour .tm').textContent === 'Now'), 'now + 5 hours');
  check(await page.evaluate(() => window.__nat.includes('update 2')), 'a newer build on the NAS is offered to the updater');
  // 4. the weather page and back
  await page.click('#wnow'); await page.waitForTimeout(900);
  const w = await page.evaluate(() => ({ on: document.getElementById('weather').classList.contains('on'), tiles: document.querySelectorAll('#wl .tile').length,
    chart: !!document.querySelector('#chart path'), days: document.querySelectorAll('.days .day').length }));
  check(w.on && w.tiles === 6 && w.chart && w.days === 7, 'weather page: ' + JSON.stringify(w));
  await page.click('#wBack'); await page.waitForTimeout(700);
  check(await page.evaluate(() => document.getElementById('clock').classList.contains('on')), '× goes back to the clock');
  // 5. her face from the small eyes, the clock from the chip; cameras open natively
  await page.click('#spotClock'); await page.waitForTimeout(900);
  check(await page.evaluate(() => document.body.classList.contains('face') && Face.full), 'small eyes open her face');
  await page.click('#faceClock'); await page.waitForTimeout(900);
  check(await page.evaluate(() => document.getElementById('clock').classList.contains('on')), 'time chip goes back to the clock');
  await page.click('#camsBtn'); await page.waitForTimeout(300);
  check(await page.evaluate(() => window.__nat.includes('cams')), 'Cameras opens the native camera grid');
  check(await page.evaluate(() => window.__nat.some((x) => x.startsWith('bright '))), 'the brightness is set by the page');
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight), 'nothing spills off the screen');
  fails.push(...errs);
  // 6. no NAS: the clock still runs and says it is looking, no errors
  const down = await open(b, { nas: 'down' });
  await down.page.waitForTimeout(4500);
  check(await down.page.evaluate(() => /Looking for the house/.test(document.getElementById('wnow').textContent) && document.querySelector('#cardM .h.t span').textContent.length === 2), 'NAS down: clock + «Looking for the house»');
  await down.page.click('#camsBtn'); await down.page.waitForTimeout(300);
  check(await down.page.evaluate(() => document.getElementById('toast').classList.contains('on')), 'outside the tablet, Cameras says so');
  fails.push(...down.errs);
  // 7. every expression draws without an error
  const ex = await open(b, { nas: 'down', query: '?face=wink' });
  await ex.page.waitForTimeout(3000);
  for (const n of ['happy', 'joy', 'pleased', 'love', 'sad', 'angry', 'surprised', 'sleepy', 'asleep', 'dizzy', 'thinking', 'curious', 'scared', 'suspicious', 'listening'])
    await ex.page.evaluate((n) => Face.set(n), n), await ex.page.waitForTimeout(120);
  fails.push(...ex.errs);
  await b.close();
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors');
})();
