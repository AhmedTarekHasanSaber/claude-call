// Farida build 22 (seen.js, he asked Dec 20: «وانا بره البيت لو تم رصد شخص فريده توريني صوره من الكاميرا عالشاشه للحظه
// اللي فيها الشخص / ولو جوه البيت تعرضلي الفيديو») on her whole page in Chromium (Playwright): index.html from the APK's
// assets at its fake origin, the NAS (nas/farida/events, nas/farida/event/<id>.jpg) and the native bridge faked.
//   A. away (office.js: mobile data): a new event without his face → a card with no picture; his face → its still
//      flies in (a real JPEG, decoded); a tap → back into her eyes; three more (one still missing: 404) → a grid with
//      «+١», the missing one keeps its place and time, never a page error; his face gone: a card again, and his tap on
//      it opens its still;
//   B. at home: a fresh event with its clip → FaridaNative.clip gets the agreed JSON; the player says nothing played
//      (onNativePause / onNativeResume) → the still instead; her heartbeat carries sn:; her tool show_camera_event; a
//      video never starts under a screen (her still by voice, the weather): the screen goes first (app.js's way back to
//      her face closes what plays over the page).
//   C. build 73 («الكاميرات بتظهر كلها سوا»): at home an event is on → FaridaNative.camsEvent over her face (the weather
//      goes first); what he saw live isn't shown after it; not seen live → one split screen of all the cameras.
// Screenshots: SHOT=<dir> (default: the OS temp dir). Run: node farida/tests/seen_ui.js (also run by page_ui.js;
// prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm' };
const SHOT = process.env.SHOT || os.tmpdir();
const pad = (n) => String(n).padStart(2, '0');

function homeJson() {
  const now = new Date(), hours = [], days = [];
  for (let i = 0; i < 24; i++) hours.push({ h: pad((now.getHours() + i) % 24) + ':00', t: 18, kind: 'partly', pop: 0 });
  for (let i = 0; i < 7; i++) { const d = new Date(now.getTime() + i * 86400000); days.push({ d: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, hi: 21, lo: 12, code: 2, kind: 'partly', pop: 0 }); }
  return { t: Date.now() / 1000, app: 22, weather: { now: { t: 18, feels: 18, hum: 60, wind: 8, wdir: 10, code: 2, kind: 'partly', day: 1 }, hours, days } };
}

/** the NAS: its events (t / at on its own clock), their stills; `missing` ids answer 404 */
function makeNas(jpg) {
  const nas = { events: [], missing: new Set(), n: 0, asked: [], jpgAsked: [], knows: false, live: null, mix: {} };
  nas.add = (label, agoS, extra) => {
    const id = 'c0ffee' + pad(++nas.n).padStart(6, '0'), now = Date.now() / 1000;
    nas.events.push(Object.assign({ id, t: now + nas.n * 0.001, at: now - agoS, cam: 'Cam2', label, jpg: true, vid: false, from: 0, till: 0 }, extra || {}));
    return id;
  };
  nas.route = (q, search, route) => {
    if (q === 'farida/events') {
      nas.asked.push(search);
      const since = +(new URLSearchParams(search).get('since') || 0);
      const items = nas.events.filter((e) => e.t > since).sort((a, b) => a.t - b.t).slice(-20);
      const o = { now: Date.now() / 1000, items }, mx = new URLSearchParams(search).get('mix');
      if (nas.knows) { o.live = nas.live; if (mx) o.mix = Object.assign({ id: mx, is: 'soon', till: 0 }, nas.mix[mx] || {}); }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    }
    if (q === 'farida/stills.json' && nas.cams) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ cams: nas.cams, every: 3 }) });
    const lv = /^farida\/still\/(\w+)\.jpg$/.exec(q);
    if (lv && nas.cams) { nas.now = (nas.now || []).concat(lv[1]); return route.fulfill({ status: 200, contentType: 'image/jpeg', body: jpg[nas.now.length % jpg.length] }); }
    const m = /^farida\/event\/([0-9a-f]{12})\.jpg$/.exec(q);
    if (m) {
      nas.jpgAsked.push(m[1]);
      if (nas.missing.has(m[1]) || !nas.events.some((e) => e.id === m[1])) return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"gone"}' });
      return route.fulfill({ status: 200, contentType: 'image/jpeg', body: jpg[nas.events.findIndex((e) => e.id === m[1]) % jpg.length] });
    }
    return null;
  };
  return nas;
}

async function open(b, nas, place) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Cairo' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url());
    const p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      const q = p.slice(4);
      if (req.method() === 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
      if (q === 'farida/home.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(homeJson()) });
      const r = nas.route(q, u.search, route);
      if (r) return r;
      return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript((place) => {
    window.__perr = []; window.__clips = []; window.__clipModes = []; window.__clipAnswer = 'ok'; window.__clipResult = ''; window.__cams = []; window.__camsResult = '';
    const net = place === 'home' ? { type: 'wifi', via: 'lan', at: Date.now(), h24: true } : { type: 'cell', via: 'ts' };
    window.FaridaNative = { version: () => 22, diag: () => JSON.stringify({ bat: { level: 80, charging: true, plugged: 'ac', temp: 31 }, net: Object.assign({}, net, place === 'home' ? { at: Date.now() } : {}), mob: 0, lux: -1, t: Date.now() }),
      cams: () => {}, update: () => {}, owner: () => false, brightness: () => {}, log: () => {}, audioMode: () => {}, silent: () => {}, savePhoto: () => 'ok',
      pageError: (l) => window.__perr.push(l), ready: () => {}, lux: () => -1, diagNow: () => {}, tsState: () => '{"state":"Running"}',
      clip: (json) => { window.__clips.push(json); window.__clipModes.push(window.FaridaUI ? FaridaUI.mode : '?'); return window.__clipAnswer; }, clipResult: () => window.__clipResult,
      camsEvent: (id) => { window.__cams.push([id, window.FaridaUI ? FaridaUI.mode : '?']); return 'ok'; }, camsResult: () => window.__camsResult };
    try {
      if (!sessionStorage.getItem('seenT')) {
        sessionStorage.setItem('seenT', '1');
        const t = Date.now();
        localStorage.setItem('officePlace', JSON.stringify(place === 'home'
          ? { place: 'home', prev: 'home', since: t - 3600000, foreign: false, type: 'wifi', via: 'lan', lastAt: t, lanSureAt: t, jolt: 0, outAt: 0 }
          : { place: 'away', prev: 'away', since: t - 3600000, foreign: false, type: 'cell', via: 'ts', lastAt: t, lanSureAt: 0, jolt: t - 3600000, outAt: t }));
        // today's morning moment already ran (morning.js takes the stage at his first face of the day, also at 15:30)
        localStorage.setItem('morning', JSON.stringify({ said: '2026-12-20', card: '2026-12-20', talk: '2026-12-20' }));
      }
    } catch (e) {}
  }, place);
  await page.goto('https://farida.app/index.html?noears&nofx&day');
  await page.waitForTimeout(1500);
  // a fixed afternoon (15:30 Cairo, ticking): far from a prayer's calm minutes (its morning: seeded as done above)
  await page.evaluate(() => { const t0 = Date.now(), base = new Date(2026, 11, 20, 15, 30).getTime(); FaridaPlug.clock = () => new Date(base + Date.now() - t0); });
  return { ctx, page, errs };
}

const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); else if (process.env.VERBOSE) console.log('ok  ' + what.slice(0, 300)); };
async function until(page, fn, ms) {
  for (let t = 0; t < ms; t += 150) { if (await page.evaluate(fn)) return true; await page.waitForTimeout(150); }
  return false;
}
const view = (page) => page.evaluate(() => {
  const s = document.getElementById('screen-seen'), tiles = s ? Array.prototype.slice.call(s.querySelectorAll('.sntile')) : [];
  return { mode: FaridaUI.mode, shown: FaridaPlug.shown(), on: !!(s && s.classList.contains('on')), title: s ? s.querySelector('.snt').textContent : '',
    more: s ? s.querySelector('.snmore').textContent : '', state: FaridaSeen.state(),
    tiles: tiles.map((t) => { const im = t.querySelector('img.snimg'), r = t.getBoundingClientRect();
      return { label: t.querySelector('.snl').textContent, time: t.querySelector('.snw').textContent, pic: t.classList.contains('pic'), w: im ? im.naturalWidth : 0,
        box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }; }) };
});
const diag = (page) => page.evaluate(() => ({ perr: window.__perr.slice(), plug: FaridaPlug.errors.slice(), ring: FaridaDiag.ring.filter((l) => /load:|seen|promise/.test(l)) }));

(async () => {
  const b = await chromium.launch();
  // real JPEGs (a gate, someone at it), made by the browser itself
  const scratch = await b.newPage();
  const jpg = [];
  for (const [sky, coat] of [['#33506b', '#c0392b'], ['#4a3b2b', '#2e86c1'], ['#28343c', '#27ae60']]) {
    jpg.push(Buffer.from(await scratch.evaluate(([sky, coat]) => {
      const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 360); gr.addColorStop(0, sky); gr.addColorStop(1, '#111'); g.fillStyle = gr; g.fillRect(0, 0, 640, 360);
      g.fillStyle = '#6d6d6d'; g.fillRect(60, 90, 220, 270); g.fillRect(360, 90, 220, 270);
      g.strokeStyle = '#2b2b2b'; g.lineWidth = 6; for (let x = 80; x < 280; x += 28) { g.beginPath(); g.moveTo(x, 100); g.lineTo(x, 350); g.stroke(); }
      g.fillStyle = '#e0b48a'; g.beginPath(); g.arc(320, 170, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = coat; g.fillRect(292, 200, 56, 110); g.fillStyle = '#222'; g.fillRect(296, 310, 20, 48); g.fillRect(324, 310, 20, 48);
      g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '16px monospace'; g.fillText('CAM2  2026-12-20', 16, 24);
      return c.toDataURL('image/jpeg', 0.85).split(',')[1];
    }, [sky, coat]), 'base64'));
  }
  await scratch.close();
  check(jpg.every((x) => x.length > 2000 && x[0] === 0xff && x[1] === 0xd8), 'test JPEGs made');

  // ===== A. away: a card without his face; his face → the still; a grid with «+N»
  {
    const nas = makeNas(jpg);
    const { ctx, page, errs } = await open(b, nas, 'away');
    check(await page.evaluate(() => !!window.FaridaSeen && !FaridaSeen.stub && Office.place() === 'away' && !Office.houseOk()), 'A: seen.js loaded; away, no face yet: ' +
      JSON.stringify(await page.evaluate(() => [!!window.FaridaSeen, Office.place(), Office.houseOk()])));
    const e1 = nas.add('البوابة', 20);
    await page.evaluate(() => FaridaSeen.poll());
    await page.waitForTimeout(400);
    const card = await page.evaluate(() => { const c = document.querySelector('.plugcard.on'); return c ? c.textContent : ''; });
    check(/الكاميرا شافت حد/.test(card) && /عند البوابة الساعة [٠-٩]+:[٠-٩]{2} م/.test(card) && /دوس عشان تشوف/.test(card), 'A: no face: the card «الكاميرا شافت حد / عند البوابة الساعة … / دوس عشان تشوف»: ' + card);
    let v = await view(page);
    check(v.shown === '' && v.mode === 'face' && v.state.why === 'his face' && nas.jpgAsked.length === 0, 'A: no picture without his face: ' + JSON.stringify([v.shown, v.mode, v.state.why, nas.jpgAsked]));
    await page.screenshot({ path: path.join(SHOT, 'seen_card.png') });
    // his face
    await page.evaluate(() => FaridaPlug.emit('seen', { who: 'owner', pid: 'o1' }));
    check(await until(page, () => FaridaUI.mode === 'seen', 8000), 'A: his face: the still comes by itself: ' + JSON.stringify((await view(page)).state));
    await page.waitForTimeout(1600);
    v = await view(page);
    check(v.on && v.title === 'الكاميرا شافت حد' && v.tiles.length === 1 && v.tiles[0].label === 'البوابة' && /^[٠-٩]+:[٠-٩]{2} م$/.test(v.tiles[0].time),
      'A: the still screen: its title, the place and time: ' + JSON.stringify(v).slice(0, 600));
    check(!!v.tiles[0] && v.tiles[0].pic && v.tiles[0].w === 640, 'A: the real picture decoded and shown: ' + JSON.stringify(v.tiles[0]));
    check(!!v.tiles[0] && v.tiles[0].box[2] > 1000 && v.tiles[0].box[3] > 500, 'A: one still: the whole screen under her eyes: ' + JSON.stringify(v.tiles[0] && v.tiles[0].box));
    check(nas.jpgAsked.indexOf(e1) >= 0, 'A: its still asked at nas/farida/event/<id>.jpg');
    check(await page.evaluate(() => !document.querySelector('.plugcard.on')), 'A: its picture came: the card «دوس عشان تشوف» went (it sat over the still)');
    await page.screenshot({ path: path.join(SHOT, 'seen_one.png') });
    // a tap: back into her eyes, the object URL revoked
    await page.mouse.click(640, 560);
    check(await until(page, () => FaridaUI.mode === 'face' && FaridaPlug.shown() === '', 3000), 'A: a tap: back to her face');
    check(await page.evaluate(() => document.querySelectorAll('#screen-seen .sntile').length === 0), 'A: its tiles gone');
    // three more within 90 s (one still missing) and an older one
    nas.add('الجنينة', 400);
    const e2 = nas.add('الجراج', 50), e3 = nas.add('البوابة', 30), e4 = nas.add('السطح', 10);
    nas.missing.add(e3);
    await page.evaluate(() => FaridaSeen.poll());
    check(await until(page, () => FaridaUI.mode === 'seen', 8000), 'A: three more (his face a moment ago): the screen: ' + JSON.stringify((await view(page)).state));
    await page.waitForTimeout(1600);
    v = await view(page);
    check(v.tiles.length === 3 && v.tiles.map((t) => t.label).join(',') === 'السطح,البوابة,الجراج' && v.more === '+١', 'A: a grid, newest first, «+١»: ' + JSON.stringify(v).slice(0, 700));
    const byLabel = {}; v.tiles.forEach((t) => { byLabel[t.label] = t; });
    check(v.tiles.length === 3 && byLabel['السطح'].pic && byLabel['الجراج'].pic && !byLabel['البوابة'].pic && byLabel['البوابة'].time, 'A: the missing still (404): its place and time only: ' + JSON.stringify(v.tiles));
    check(v.tiles.length === 3 && v.tiles[0].box[0] > v.tiles[1].box[0] && v.tiles[2].box[1] > v.tiles[0].box[1], 'A: 2x2 from the right, the third below: ' + JSON.stringify(v.tiles.map((t) => t.box)));
    await page.screenshot({ path: path.join(SHOT, 'seen_grid.png') });
    // his face gone (2 min on her clock): the next event is a card again; a tap on it (his deliberate tap) opens its still
    await page.mouse.click(640, 560);
    check(await until(page, () => FaridaUI.mode === 'face' && FaridaPlug.shown() === '', 3000), 'A: a tap: back to her face (2)');
    await page.evaluate(() => { const c0 = FaridaPlug.clock, k = 120000; FaridaPlug.clock = () => new Date(c0().getTime() + k); });
    check(await page.evaluate(() => !Office.houseOk()), 'A: his face 2 min ago: not his house now');
    const e5 = nas.add('الجراج', 5);
    await page.evaluate(() => FaridaSeen.poll());
    check(await until(page, () => !!document.querySelector('.plugcard.on') && /عند الجراج/.test(document.querySelector('.plugcard.on').textContent), 3000), 'A: no face: a card again');
    const box = await page.evaluate(() => { const r = document.querySelector('.plugcard.on').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await page.mouse.click(box[0], box[1]);
    check(await until(page, () => FaridaUI.mode === 'seen', 6000), 'A: a tap on the card: its still: ' + JSON.stringify((await view(page)).state));
    await page.waitForTimeout(1200);
    v = await view(page);
    check(v.tiles.length === 1 && v.tiles[0].label === 'الجراج' && v.tiles[0].pic && await page.evaluate(() => !document.querySelector('.plugcard.on')),
      'A: the card\'s event, its picture, the card gone: ' + JSON.stringify(v.tiles));
    check(nas.jpgAsked.indexOf(e5) >= 0, 'A: its still asked after the tap');
    const d = await diag(page);
    check(errs.length === 0 && d.perr.length === 0 && d.plug.length === 0 && d.ring.length === 0, 'A: no errors (a missing still is no page error): ' + JSON.stringify([errs, d]).slice(0, 800));
    void e2; void e4;
    await ctx.close();
  }

  // ===== A2. build 140 (Dec 27 «بيطلع كاميرتين ٢ بس مش ٤»): two cameras saw somebody → all four on the screen, the other two as they are now
  {
    const nas = makeNas(jpg); nas.cams = [{ n: 'Cam2', l: 'السلم' }, { n: 'Cam3', l: 'الباب' }, { n: 'Car_Cam', l: 'العربية' }, { n: 'Car_Cam_2', l: 'الجراج' }];
    const { ctx, page, errs } = await open(b, nas, 'away');
    nas.add('السلم', 300); nas.add('السلم', 30); nas.add('الباب', 22, { cam: 'Cam3' }); nas.add('السلم', 45);
    await page.evaluate(() => FaridaPlug.emit('seen', { who: 'owner', pid: 'o1' })); await page.evaluate(() => FaridaSeen.poll());
    check(await until(page, () => FaridaUI.mode === 'seen', 8000), 'A2: his face: the screen'); await page.waitForTimeout(2000);
    let v = await view(page), box = v.tiles.map((t) => t.box.map(Math.round));
    check(v.tiles.map((t) => t.label).join() === 'الباب,السلم,العربية,الجراج' && v.tiles.every((t) => t.pic), 'A2: four cameras, each with its picture: ' + JSON.stringify(v.tiles));
    check(v.tiles.slice(2).every((t) => t.time === 'دلوقتي') && v.tiles.slice(0, 2).every((t) => /^[٠-٩]+:/.test(t.time)) && v.more === '+٢', 'A2: that moment for the two, «now» for the others: ' + JSON.stringify([v.tiles, v.more]));
    check(box[0][1] === box[1][1] && box[2][1] === box[3][1] && box[2][1] > box[0][1] + 200 && box[1][0] === box[2][0] && box[0][0] === box[3][0] && box[1][0] < box[0][0], 'A2: 2x2, each camera in its own place whoever saw first: ' + JSON.stringify(box));
    await page.screenshot({ path: path.join(SHOT, 'seen_four.png') });
    const n0 = nas.now.length; await page.waitForTimeout(3600); check(nas.now.length > n0 && nas.now.length <= n0 + 4 && await page.evaluate(() => document.querySelectorAll('#screen-seen .snimg').length === 4), 'A2: a new picture every few seconds, one in a tile: ' + [n0, nas.now.length]);
    await page.evaluate(() => FaridaPlug.hideScreen()); await page.waitForTimeout(3500); const n1 = nas.now.length; await page.waitForTimeout(3500); check(nas.now.length === n1, 'A2: gone with the screen: ' + [n1, nas.now.length]);
    await page.evaluate(() => { const c0 = FaridaPlug.clock, k = 120000; FaridaPlug.clock = () => new Date(c0().getTime() + k); }); nas.add('الباب', 5, { cam: 'Cam3' }); await page.evaluate(() => FaridaSeen.poll());
    await until(page, () => !!document.querySelector('.plugcard.on'), 3000); await page.evaluate(() => document.querySelector('.plugcard.on').click()); await until(page, () => FaridaUI.mode === 'seen', 6000); await page.waitForTimeout(1500);
    v = await view(page); check(v.tiles.length === 1 && nas.now.length === n1, 'A2: a tap without his face: the event alone, no live camera: ' + JSON.stringify([v.tiles.length, n1, nas.now.length]));
    check(errs.length === 0, 'A2: no errors: ' + errs.slice(0, 3)); await ctx.close();
  }

  // ===== A3. build 143: a fifth camera (Husky): five on the screen, three and two; then his «Cameras» away from home, five too
  {
    const nas = makeNas(jpg); nas.cams = [{ n: 'Cam2', l: 'السلم' }, { n: 'Cam3', l: 'الباب' }, { n: 'Car_Cam', l: 'العربية' }, { n: 'Car_Cam_2', l: 'الجراج' }, { n: 'Husky', l: 'الجنينة' }];
    const { ctx, page, errs } = await open(b, nas, 'away');
    nas.add('السلم', 30);
    await page.evaluate(() => FaridaPlug.emit('seen', { who: 'owner', pid: 'o1' })); await page.evaluate(() => FaridaSeen.poll());
    check(await until(page, () => FaridaUI.mode === 'seen', 8000), 'A3: the screen'); await page.waitForTimeout(2000);
    const v = await view(page), bx = v.tiles.map((t) => t.box.map(Math.round));
    check(v.tiles.map((t) => t.label).join() === 'السلم,الباب,العربية,الجراج,الجنينة' && v.tiles.every((t) => t.pic), 'A3: five cameras, each with its picture: ' + JSON.stringify(v.tiles));
    check(bx[0][1] === bx[2][1] && bx[3][1] === bx[4][1] && bx[3][1] > bx[0][1] + 200 && bx.every((x, i) => x[0] >= 0 && bx.every((y, j) => i === j || x[1] !== y[1] || Math.abs(x[0] - y[0]) > 300)), 'A3: three and two, none over another: ' + JSON.stringify(bx));
    const sp = await page.evaluate(() => [...document.querySelectorAll('#screen-seen .snspare')].map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).concat(e.textContent); }));
    check(sp.length === 1 && sp[0][4] === 'كاميرا جديدة' && Math.abs(sp[0][0] - bx[2][0]) < 4 && Math.abs(sp[0][1] - bx[3][1]) < 4 && Math.abs(bx[3][0] - bx[0][0]) < 4 && Math.abs(bx[4][0] - bx[1][0]) < 4, 'A3: one under the other, the sixth place free: ' + JSON.stringify([bx, sp]));
    await page.screenshot({ path: path.join(SHOT, 'seen_five.png') });
    await page.evaluate(() => { FaridaPlug.hideScreen(); Stills.show({ his: 1 }); });
    check(await until(page, () => document.querySelectorAll('#stills img.ok').length === 5, 6000), 'A3: «Cameras» away from home: five');
    const sb = await page.evaluate(() => [...document.querySelectorAll('#stills figure')].map((f) => { const r = f.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }));
    check(sb[0][1] === sb[2][1] && sb[3][1] === sb[4][1] && Math.abs(sb[3][0] - sb[0][0]) < 4 && Math.abs(sb[4][0] - sb[1][0]) < 4 && await page.evaluate(() => document.querySelectorAll('#stills .spare').length === 1), 'A3: one under the other, a free place: ' + JSON.stringify(sb)); await page.waitForTimeout(700);
    check(sb.every((r) => r[0] >= 0 && r[1] >= 0 && r[2] <= 1280 && r[3] <= 800), 'A3: all five inside the screen: ' + JSON.stringify(sb));
    await page.screenshot({ path: path.join(SHOT, 'stills_five.png') });
    check(errs.length === 0, 'A3: no errors: ' + errs.slice(0, 3)); await ctx.close();
  }

  // ===== B. at home: the video; nothing played → the still; her heartbeat, her tool
  {
    const nas = makeNas(jpg);
    const { ctx, page, errs } = await open(b, nas, 'home');
    check(await page.evaluate(() => Office.place() === 'home'), 'B: at home');
    const v1 = nas.add('البوابة', 20, { vid: true, from: 2, till: 8.5 });
    await page.evaluate(() => FaridaSeen.poll());
    check(await until(page, () => window.__clips.length === 1, 6000), 'B: a fresh event with its clip: FaridaNative.clip: ' + JSON.stringify(await page.evaluate(() => FaridaSeen.state())));
    const sent = await page.evaluate(() => window.__clips[0]);
    let o = null; try { o = JSON.parse(sent); } catch (e) { o = null; }
    check(o && Object.keys(o).join(',') === 'items,sound' && o.sound === false && o.items.length === 1 && Object.keys(o.items[0]).join(',') === 'id,label,time,from,till' &&
      o.items[0].id === v1 && o.items[0].label === 'البوابة' && /^[٠-٩]+:[٠-٩]{2} [صم]$/.test(o.items[0].time) && o.items[0].from === 2 && o.items[0].till === 8.5, 'B: the agreed JSON: ' + sent);
    check(await page.evaluate(() => FaridaPlug.shown() === '' && FaridaSeen.state().run.phase === 'clip'), 'B: no still while the video plays');
    // the player: nothing played
    await page.evaluate((id) => { window.onNativePause(); window.__clipResult = JSON.stringify({ ids: [id], ok: false, why: 'no picture', played: 0, at: Date.now() }); window.onNativeResume(); }, v1);
    check(await until(page, () => FaridaUI.mode === 'seen', 6000), 'B: nothing played: the still instead');
    await page.waitForTimeout(1500);
    const v = await view(page);
    check(v.tiles.length === 1 && v.tiles[0].pic && v.tiles[0].w === 640 && v.tiles[0].label === 'البوابة', 'B: its still: ' + JSON.stringify(v.tiles));
    const hb = await page.evaluate(() => decodeURIComponent(window.faridaHb()));
    check(/sn:g1-f1-s1(,|$)/.test(hb), 'B: her heartbeat carries sn: ' + hb);
    await page.mouse.click(640, 560);
    await until(page, () => FaridaUI.mode === 'face', 3000);
    // her tool: the newest again (a fresh clip at home: the video)
    check(await page.evaluate(() => FaridaPlug.has('show_camera_event') && FaridaPlug.isHouse('show_camera_event')), 'B: her tool show_camera_event (a house tool)');
    const r = await page.evaluate(() => FaridaPlug.run({ name: 'show_camera_event', args: {} }));
    check(r && /^آخر مرة الكاميرات شافت حد: عند البوابة الساعة/.test(r.result) && /الفيديو/.test(r.result) && await page.evaluate(() => window.__clips.length === 2), 'B: her tool: the video again: ' + JSON.stringify(r));
    await page.evaluate((id) => { window.onNativePause(); window.__clipResult = JSON.stringify({ ids: [id], ok: true, why: '', played: 1, at: Date.now() }); window.onNativeResume(); }, v1);
    check(await until(page, () => !FaridaSeen.state().run && /-v1(-|$)/.test(FaridaSeen.hb()), 4000), 'B: the player played it: ' + await page.evaluate(() => FaridaSeen.hb()));
    // her still screen up (by voice) and a fresh clip comes: the screen goes first (app.js's way back to her face closes
    // whatever plays over the page, so a video never starts under a screen app.js will take back), then the video
    await page.evaluate(() => FaridaPlug.showScreen('seen'));
    check(await until(page, () => FaridaUI.mode === 'seen', 6000), 'B: by voice: her still screen');
    const v2 = nas.add('الجراج', 10, { vid: true, from: 1, till: 6 });
    await page.evaluate(() => FaridaSeen.poll());
    check(await until(page, () => window.__clips.length === 3, 8000), 'B: then the video: ' + JSON.stringify(await page.evaluate(() => [FaridaUI.mode, FaridaSeen.state()])));
    const modes = await page.evaluate(() => window.__clipModes.slice());
    check(modes.length === 3 && modes.every((m) => m === 'face'), 'B: every video started on her face, never under a screen: ' + JSON.stringify(modes));
    await page.evaluate((id) => { window.onNativePause(); window.__clipResult = JSON.stringify({ ids: [id], ok: true, why: '', played: 1, at: Date.now() }); window.onNativeResume(); }, v2);
    check(await until(page, () => !FaridaSeen.state().run, 4000), 'B: that video over');
    // her tool while the weather is up (by voice: app.js takes it back after a minute, closing what plays over the page):
    // the weather goes first, then the video on her face
    await page.evaluate(() => FaridaUI.show('weather'));
    check(await until(page, () => FaridaUI.mode === 'weather', 6000), 'B: the weather by voice');
    const r2 = await page.evaluate(() => FaridaPlug.run({ name: 'show_camera_event', args: {} }));
    check(r2 && /الفيديو/.test(r2.result), 'B: her tool over the weather: the video: ' + JSON.stringify(r2));
    check(await until(page, () => window.__clips.length === 4, 8000), 'B: her tool over the weather: then the video: ' + JSON.stringify(await page.evaluate(() => [FaridaUI.mode, FaridaSeen.state()])));
    const modes2 = await page.evaluate(() => window.__clipModes.slice());
    check(modes2.length === 4 && modes2[3] === 'face', 'B: her tool\'s video started on her face, not under the weather: ' + JSON.stringify(modes2));
    await page.evaluate((id) => { window.onNativePause(); window.__clipResult = JSON.stringify({ ids: [id], ok: true, why: '', played: 1, at: Date.now() }); window.onNativeResume(); }, v2);
    check(await until(page, () => !FaridaSeen.state().run, 4000), 'B: her tool\'s video over');
    const d = await diag(page);
    check(errs.length === 0 && d.perr.length === 0 && d.plug.length === 0 && d.ring.length === 0, 'B: no errors: ' + JSON.stringify([errs, d]).slice(0, 800));
    await ctx.close();
  }

  // ===== C. at home, an event is on now: every camera at once
  {
    const nas = makeNas(jpg);
    nas.knows = true;
    const { ctx, page, errs } = await open(b, nas, 'home');
    await page.evaluate(() => FaridaSeen.poll());
    check(await page.evaluate(() => FaridaSeen.nextMs() === 2500 && window.__cams.length === 0), 'C: the NAS says when an event is on: asked every 2.5 s');
    await page.evaluate(() => FaridaUI.show('weather'));
    check(await until(page, () => FaridaUI.mode === 'weather', 6000), 'C: the weather is up');
    nas.live = { id: 'abc000000001', at: Date.now() / 1000 - 2, last: Date.now() / 1000 };
    const t0 = Date.now();
    await page.evaluate(() => { FaridaSeen.start(); });   // by itself, as on the tablet
    check(await until(page, () => window.__cams.length === 1, 9000), 'C: the cameras come up by themselves: ' + JSON.stringify(await page.evaluate(() => FaridaSeen.state())));
    const took = Date.now() - t0;
    check(took < 5000, 'C: within 5 s of the start: ' + took + ' ms');
    check(await page.evaluate(() => window.__cams[0][0] === 'abc000000001' && window.__cams[0][1] === 'face'), 'C: over her face, the weather gone first: ' + JSON.stringify(await page.evaluate(() => window.__cams)));
    await page.evaluate(() => window.onNativePause());
    await page.waitForTimeout(300);
    const e1 = nas.add('الجنينة', 1, { vid: true, from: 1, till: 12 });
    nas.live = null;
    await page.evaluate(() => { window.__camsResult = JSON.stringify({ ids: ['abc000000001'], ok: true, n: 3, of: 3, why: 'over', s: 40, at: Date.now() }); window.onNativeResume(); });
    check(await until(page, () => !FaridaSeen.state().run && FaridaSeen.state().items === 1, 6000), 'C: over: ' + JSON.stringify(await page.evaluate(() => FaridaSeen.state())));
    await page.waitForTimeout(3500);
    check(await page.evaluate(() => window.__clips.length === 0 && window.__cams.length === 1 && FaridaPlug.shown() === '' && FaridaSeen.state().pending.length === 0), 'C: he saw it live: nothing after it: ' + JSON.stringify(await page.evaluate(() => FaridaSeen.state())));
    check(await page.evaluate(() => /sn:g1-l1(,|$)/.test(decodeURIComponent(window.faridaHb()))), 'C: her heartbeat: ' + await page.evaluate(() => FaridaSeen.hb()));
    // one that wasn't seen live (2 min later on her clock): one split screen of every camera, once the NAS made it
    await page.evaluate(() => { const c0 = FaridaPlug.clock; FaridaPlug.clock = () => new Date(c0().getTime() + 120000); });
    const e2 = nas.add('البوابة', -115, { vid: true, from: 1, till: 12 });
    check(await until(page, () => FaridaSeen.state().why === 'split screen', 6000), 'C: not seen live: its split screen is asked for: ' + JSON.stringify(await page.evaluate(() => FaridaSeen.state())));
    check(await page.evaluate(() => window.__clips.length === 0), 'C: and waited for');
    nas.mix[e2] = { is: 'ready', till: 44 };
    check(await until(page, () => window.__clips.length === 1, 8000), 'C: ready: it plays');
    const o = await page.evaluate(() => JSON.parse(window.__clips[0]));
    check(o.items.length === 1 && o.items[0].id === e2 && o.items[0].all === true && o.items[0].from === 0 && o.items[0].till === 44 && /^كل الكاميرات/.test(o.items[0].label), 'C: ONE video of all the cameras: ' + JSON.stringify(o));
    await page.evaluate((id) => { window.onNativePause(); window.__clipResult = JSON.stringify({ ids: [id], ok: true, why: '', played: 1, at: Date.now() }); window.onNativeResume(); }, e2);
    check(await until(page, () => !FaridaSeen.state().run && /-m1(-|$)/.test(FaridaSeen.hb()), 4000), 'C: played: ' + await page.evaluate(() => FaridaSeen.hb()));
    const d = await diag(page);
    check(errs.length === 0 && d.perr.length === 0 && d.plug.length === 0 && d.ring.length === 0, 'C: no errors: ' + JSON.stringify([errs, d]).slice(0, 800));
    void e1;
    await ctx.close();
  }

  await b.close();
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors');
})().catch((e) => { console.log('FAIL: crashed: ' + (e && e.stack || e)); process.exit(1); });
