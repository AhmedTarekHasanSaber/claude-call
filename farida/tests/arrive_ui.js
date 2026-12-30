// Build 139 (he said Dec 26 «لما اوصل لاي مكان يتفتح خريطه علي ال TV و ال Tablet فيها Pin بصورتي و فريده تتكلم تقولهم … بابا فالبيت»; «شغّل خريطة الوصول»): the house's «map» brings the map
// with his picture in the pin and the white card with her eyes on it, she says the line, and after its time her face is back and nothing of the place is left in the page. Not while
// she sleeps, in a meeting, away from home, or for an old arrival; silent = the picture only; no map at the house yet = the pin and the card all the same.
// Made-up places. Run: node farida/tests/arrive_ui.js («no errors»); SHOT=<dir> keeps the picture, MAP=<a view of farida_map.py> draws a real one
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app'), SHOT = process.env.SHOT || require('os').tmpdir();
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', ogg: 'audio/ogg', wasm: 'application/wasm' };
const BOARD = { name: 'Kid', ver: 1, week: 0, star: 1, x: 0, last: null, items: [{ id: 'a1', k: 'star', why: 'رتبت لعبها', at: 1 }] };
const WEATHER = { weather: { now: { t: 17, kind: 'cloud', feels: 16 }, hours: Array.from({ length: 24 }, (_, i) => ({ h: String((i + 9) % 24).padStart(2, '0') + ':00', t: 15 + (i % 7), kind: ['clear', 'partly', 'cloudy', 'rain'][i % 4], pop: i % 5 ? 0 : 45 })), days: [] } };
let fails = 0, n = 0; const check = (ok, w) => { n++; if (!ok) { fails++; console.log('FAIL ' + w); } };
async function open(b, o) {
  const x = Object.assign({ board: true, wx: true, apps: true, owner: true }, o), ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true }), page = await ctx.newPage(), errs = [], net = { stills: 0, board: BOARD };
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route('https://farida.app/**', (route) => {
    const p = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\//, '') || 'index.html', json = (v) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v) });
    if (p === 'nas/farida/board.json') return x.board ? json(net.board) : route.fulfill({ status: 502, body: '' });
    if (p === 'nas/farida/home.json' && x.wx) return json(WEATHER);
    if (p === 'nas/farida/stills.json') return json({ cams: [{ n: 'Cam1', l: 'البوابة' }, { n: 'Cam2', l: 'الجنينة' }], every: 2 });
    if (p.startsWith('nas/farida/still/')) { net.stills++; return route.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') }); }
    if (p === 'nas/farida/carplace.json' && new URL(route.request().url()).searchParams.get('on')) { (net.told = net.told || []).push(new URL(route.request().url()).search); return json({}); }
    if (p === 'nas/farida/carplace.json') { net.asks = (net.asks || 0) + 1; return json(net.a || {}); }
    if (p === 'nas/farida/carmap.json') return json(net.m || {});
    if (p === 'nas/farida/carpin.jpg') return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360"><rect width="360" height="360" fill="#9bb7d4"/><circle cx="180" cy="150" r="70" fill="#c79f7a"/></svg>' });
    if (p.startsWith('nas/')) return route.fulfill({ status: 404, body: '' });
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript((apps) => {
    window.__tts = []; window.__nat = []; window.__up = ''; const list = apps ? [{ id: 'plex', name: 'Plex', state: 'on' }] : [];
    window.FaridaNative = { version: () => 105, owner: () => true, brightness: () => {}, tts: (t) => { window.__tts.push(t); return true; }, tsState: () => '{"state":"Running"}', apps: () => JSON.stringify({ v: '7.0', apps: list, why: '' }), appsLook: () => {}, screenOn: () => true, log: () => {}, away: () => '', silent: () => {},
      cams: () => { window.__nat.push('cams'); }, camsOn: () => { window.__nat.push('camsOn'); }, camsStay: () => { window.__nat.push('camsStay'); window.__up = 'stay'; }, camsClose: () => { window.__nat.push('close'); window.__up = ''; }, camsUp: () => window.__up, camsResult: () => '' };
    // today's morning moment already ran (morning.js takes the stage at his first face of the day, whatever the hour; its day begins at 5)
    try { const d = new Date(), x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < 5 ? 1 : 0), 12), k = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
      localStorage.setItem('morning', JSON.stringify({ said: k, card: k, talk: k })); } catch (e) {}
    // made-up faces: a person = a seeded direction (faces_ui.js's way); at(u, c) = a look that scores c for the person whose face is u
    window.faceOf = (seed) => { let s = seed * 7919 + 1; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647) - .5; const v = Array.from({ length: 128 }, r), k = Math.hypot(...v); return v.map((a) => a / k); };
    window.unitV = (v) => { const k = Math.hypot(...v); return v.map((a) => a / k); };
    window.at = (u, c) => { const w = window.faceOf(Math.floor(Math.random() * 1e6) + 5000), d = w.reduce((s, a, i) => s + a * u[i], 0), o = window.unitV(w.map((a, i) => a - d * u[i])); return window.unitV(u.map((a, i) => c * a + Math.sqrt(1 - c * c) * o[i])); };
    window.HIM = window.faceOf(77); window.KID = window.faceOf(91);
    window.sees = (u, c, bx) => Faces.inject(u ? [{ x: bx || 400, y: 120, w: 160, h: 190, score: .95, clear: true, emb: window.at(u, c) }] : []);
  }, x.apps);
  await page.goto('https://farida.app/index.html?noears&nofaces&day&nofx'); await page.waitForTimeout(x.wait || 5200);
  await page.evaluate((owner) => { FaridaPlug.night = () => false;
    if (owner) Faces.S.people.push({ id: 'own-1', name: 'يا كابتن', role: 'owner', emb: [HIM], seen_at: 1, met_at: 1, notes: [] });
    Faces.S.people.push({ id: 'kid-1', name: 'مريم', role: 'family', emb: [KID], seen_at: 1, met_at: 1, notes: [] }); }, x.owner);
  return { ctx, page, errs, net };
}
const until = async (page, f, ms, a) => { for (let i = 0; i < ms / 50; i++) { if (await page.evaluate(f, a)) return true; await page.waitForTimeout(50); } return false; };
const MAP = process.env.MAP ? JSON.parse(fs.readFileSync(process.env.MAP, 'utf8')) : { w: 1280, h: 800, areas: [['green', [100, 100, 400, 100, 400, 260, 100, 260]], ['water', [1000, 0, 1280, 0, 1280, 300, 1100, 200]]],
  roads: [[4, 'الطريق الدائري', [0, 420, 500, 400, 1280, 380]], [1, 'شارع الورد', [300, 0, 300, 560]], [2, 'شارع النخيل', [0, 300, 1280, 300]]], names: [['الحي', 800, 120, 'place'], ['حديقة', 250, 180, 'poi']] };
(async () => {
  const b = await chromium.launch(), { page, errs, net } = await open(b, { wait: 4500 });
  const A = (x) => Object.assign({ lat: 30.5, lon: 31.5, place: 'home', name: '', say: 'بابا وصل البيت', t: Date.now() / 1000 - 65, id: 'abcdef012345', pin: true }, x);
  const go = async (id) => { await page.evaluate((i) => { window.__said = []; window.__r = null; FaridaArrive.show(i, (t) => window.__said.push(t)).then((v) => { window.__r = [v, FaridaArrive.why]; }); }, id || 'abcdef012345'); await until(page, () => window.__r, 9000); await page.waitForTimeout(1200); return st(); };
  const st = () => page.evaluate(() => { const e = document.getElementById('screen-arrive'), c = e.querySelector('canvas'), r = (q) => { const x = e.querySelector(q).getBoundingClientRect(); return [x.left, x.top, x.right, x.bottom]; }; return { r: window.__r, mode: FaridaUI.mode, said: window.__said, b: e.querySelector('b').textContent, s: e.querySelector('small').textContent, osm: e.querySelector('.osm').textContent, pic: e.querySelector('.pin i').style.backgroundImage, w: c.width, words: FaridaArrive.words, pin: r('.pin'), dot: r('.dot'), card: r('.acard'), eyes: r('.eyespot'), box: r('.box') }; });
  net.a = A(); net.m = MAP; let z = await go();
  check(z.r[0] && z.mode === 'arrive' && z.b === 'بابا وصل البيت' && z.s === 'من دقيقة' && z.said.join() === 'بابا وصل البيت', 'the map, the card and the line: ' + JSON.stringify(z));
  check(/carpin/.test(z.pic) && Math.abs(z.pin[3] - (z.dot[1] + z.dot[3]) / 2) < 3 && Math.abs((z.pin[0] + z.pin[2]) / 2 - 640) < 2, 'his picture, its point on the place: ' + [z.pin, z.dot]);
  check(z.osm === '© OpenStreetMap' && z.words >= 2, 'whose map it is, and the names on it: ' + z.osm + z.words); check(z.eyes[0] >= z.box[0] && z.eyes[2] <= z.box[2] && z.eyes[1] >= z.box[1] && z.eyes[3] <= z.box[3] && z.pin[3] < z.card[1] && z.card[2] - z.card[0] > 1100, 'her eyes in their box on the card: ' + [z.eyes, z.box]);
  if (SHOT) { await page.waitForTimeout(600); await page.screenshot({ path: path.join(SHOT, 'arrive.png') }); }
  await page.evaluate(() => FaridaUI.show('face')); await page.waitForTimeout(2600); z = await st(); check(z.mode === 'face' && !z.b && !z.pic && z.w === 1 && !(await page.evaluate(() => JSON.stringify(localStorage).includes('30.5'))), 'gone: nothing of the place is left: ' + JSON.stringify([z.mode, z.b, z.pic, z.w]));
  net.a = A({ place: 'shop', say: 'بابا بيشتري الطلبات', pin: false }); net.m = {}; z = await go(); check(z.r[0] && z.mode === 'arrive' && z.b === 'بابا بيشتري الطلبات' && !z.pic && !z.osm, 'no map and no picture yet: ' + JSON.stringify(z.r)); await page.evaluate(() => FaridaUI.show('face')); await page.waitForTimeout(1200);
  net.a = A({ t: Date.now() / 1000 - 3000 }); z = await go(); check(!z.r[0] && z.mode === 'face', 'an old arrival: ' + z.r); net.a = A(); z = await go('ffffffffffff'); check(!z.r[0], 'another one: ' + z.r);
  net.a = A({ place: 'work', say: 'بابا داخل على الشغل' }); net.m = Object.assign({}, MAP, { at: [900, 250], home: [300, 520], color: '#b48cff', eta: 'حوالي 13 كيلو من البيت، يعني تقريبًا 30 دقيقة بالعربية' }); z = await go();
  const two = await page.evaluate(() => { const e = document.getElementById('screen-arrive'), c = (q) => { const x = e.querySelector(q).getBoundingClientRect(); return [(x.left + x.right) / 2, (x.top + x.bottom) / 2, x.bottom]; }; return { home: c('.home'), dot: c('.dot'), pin: c('.pin'), card: e.querySelector('.acard').getBoundingClientRect().top, word: e.querySelector('.home span').getBoundingClientRect().bottom, ring: getComputedStyle(e.querySelector('.pin i')).borderTopColor, hid: e.querySelector('.home').hidden, sw: e.querySelector('small').scrollWidth <= e.querySelector('.acard').clientWidth }; });
  check(z.r[0] && !two.hid && Math.abs(two.home[0] - 300) < 2 && Math.abs(two.home[1] - 520) < 2 && Math.abs(two.dot[0] - 900) < 2 && Math.abs(two.dot[1] - 250) < 2 && Math.abs(two.pin[0] - 900) < 2 && Math.abs(two.pin[2] - 250) < 3, 'the home and the place, each where the house put it: ' + JSON.stringify(two));
  check(two.word < two.card && two.ring === 'rgb(180, 140, 255)' && two.sw && z.s.startsWith('حوالي 13 كيلو من البيت، يعني تقريبًا 30 دقيقة بالعربية · '), 'whose, how far, nothing under the card: ' + JSON.stringify([two, z.s]));
  await page.evaluate(() => FaridaUI.show('face')); await page.waitForTimeout(2600); check(await page.evaluate(() => { const e = document.getElementById('screen-arrive'); return e.querySelector('.home').hidden && !e.querySelector('.home').style.left && !e.querySelector('small').textContent; }), 'and the home is gone from the page after it');
  const px = () => page.evaluate(() => { const c = document.querySelector('#screen-arrive canvas'), r = c.width / innerWidth, g = c.getContext('2d'); return [[600, 385], [500, 250]].map(([x, y]) => [...g.getImageData(x * r, y * r, 1, 1).data].slice(0, 3).join()); });   // (the middle of the straight line, and a point of the way)
  net.a = A({ place: 'work', say: 'بابا وصل الشغل' }); net.m = Object.assign({}, MAP, { at: [900, 250], home: [300, 520], way: [900, 250, 300, 250, 300, 520] }); z = await go(); const wy = await px(); check(z.r[0] && wy[1] === '76,141,246' && !/^(6|9)\d,/.test(wy[0]), 'the real way on the streets, and no straight line beside it: ' + JSON.stringify(wy)); await page.evaluate(() => FaridaUI.show('face')); await page.waitForTimeout(1200);
  net.a = A({ place: 'work', say: 'بابا وصل الشغل', logo: true, hlogo: true }); z = await go(); await page.waitForTimeout(600); const lg = await page.evaluate(() => { const e = document.getElementById('screen-arrive'), r = (q) => { const x = e.querySelector(q).getBoundingClientRect(); return [x.left, x.right]; }, l = e.querySelector('.alogo'); return { on: !l.hidden, bg: l.style.backgroundImage, l: r('.alogo'), b: r('.acard b'), s: r('.acard small'), hm: e.querySelector('.home').style.backgroundImage, svg: getComputedStyle(e.querySelector('.home svg')).display }; });
  check(z.r[0] && lg.on && /of=place/.test(lg.bg) && /of=home/.test(lg.hm) && lg.svg === 'none' && lg.l[1] < lg.b[0] && lg.l[1] < lg.s[0], 'the pictures he put: the place on the card, the home on its mark: ' + JSON.stringify(lg)); if (SHOT) await page.screenshot({ path: path.join(SHOT, 'arrive-logo.png') });
  await page.evaluate(() => FaridaUI.show('face')); await page.waitForTimeout(2600); check(await page.evaluate(() => { const e = document.getElementById('screen-arrive'); return e.querySelector('.alogo').hidden && !e.querySelector('.alogo').style.backgroundImage && !e.querySelector('.home').style.backgroundImage; }), 'and the pictures are gone after it');
  { const keep = [net.a, net.m]; net.a = A({ place: 'shop', say: 'سلمى وهنا وكريم وصلوا', whos: ['a', 'b', 'c'], pins: [true, true, false] }); const q = await go(); await page.waitForTimeout(500);
    const f = await page.evaluate(() => [...document.querySelectorAll('#screen-arrive .pin i')].map((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), (e.style.backgroundImage.match(/of=w\d/) || [e.style.backgroundImage ? 'who' : ''])[0], !!e.querySelector('svg')]; }));
    check(q.r[0] && f.length === 3 && f[0][2] === 'who' && f[1][2] === 'of=w1' && !f[2][2] && f[2][3] && f[0][0] < f[1][0] && f[1][0] < f[2][0] && f[0][0] >= 0 && f[2][1] <= 1280, 'several together: all their faces on one card: ' + JSON.stringify(f)); if (SHOT) await page.screenshot({ path: path.join(SHOT, 'arrive-3.png') });
    net.a = keep[0]; net.m = keep[1]; await page.evaluate(() => FaridaUI.show('face')); await page.waitForTimeout(2600); check(await page.evaluate(() => document.querySelectorAll('#screen-arrive .pin i').length === 1), 'their faces leave with the card'); }
  // Dec 29 «لو في حاجة شغالة مش بترجع تشتغل تاني»: the page that was on comes back; the cameras over her aren't cut, the card waits for them
  net.a = A(); net.m = MAP; await page.evaluate(() => FaridaUI.show('clock')); await page.waitForTimeout(900); z = await go(); check(z.r[0] && z.mode === 'arrive', 'over the clock: ' + z.r); await page.evaluate(() => FaridaUI.show('face')); await page.waitForTimeout(3600); check(await page.evaluate(() => FaridaUI.mode) === 'clock', 'and the clock is back after it: ' + await page.evaluate(() => FaridaUI.mode));
  await page.evaluate(() => FaridaUI.show('face')); await page.waitForTimeout(1500); check(await page.evaluate(() => FaridaUI.mode) === 'face', 'once only');
  const wt = await page.evaluate(async () => { FaridaPlug.emit('pause'); let r = null; FaridaArrive.show('abcdef012345').then((x) => { r = x; }); await new Promise((ok) => setTimeout(ok, 1500)); const a = [r, FaridaUI.mode]; FaridaPlug.emit('resume'); await new Promise((ok) => setTimeout(ok, 3500)); return [...a, r, FaridaUI.mode]; }); check(wt.join() === [null, 'face', true, 'arrive'].join(), 'the cameras first, then the card: ' + JSON.stringify(wt)); await page.evaluate(() => FaridaUI.show('face')); await page.waitForTimeout(1200);
  net.a = A(); net.m = MAP; await page.evaluate(() => { window.__o = Office.place; Office.place = () => 'away'; }); z = await go(); check(!z.r[0] && z.r[1] === 'away' && z.mode === 'face', 'the tablet is with him: ' + z.r); await page.evaluate(() => { Office.place = window.__o; });
  await page.evaluate(() => { Talk.S.asleep = true; }); z = await go(); check(!z.r[0] && z.r[1] === 'asleep' && !z.said.length, 'asleep she stays asleep: ' + z.r); await page.evaluate(() => { Talk.S.asleep = false; });
  await page.evaluate(() => Shush.on('test')); z = await go(); check(z.r[0] && z.mode === 'arrive' && !z.said.length, 'silent: the picture only: ' + JSON.stringify([z.r, z.said])); await page.evaluate(() => { Shush.off('test'); FaridaUI.show('face'); }); await page.waitForTimeout(1000);
  // build 153: the house hears what became of it
  await page.waitForTimeout(200); const T = net.told || [], has = (q) => T.includes('?on=' + q); check(T[0] === '?on=abcdef012345' && has('abcdef012345&no=away') && has('abcdef012345&no=asleep') && has('abcdef012345&q=1') && has('ffffffffffff&no=old'), 'told the house: ' + JSON.stringify(T));
  T.length = 0; await page.evaluate(() => { Talk.S.asleep = true; Talk.runActs([{ id: 9e9, cmd: 'map', arg: 'abcdef012345' }]); }); await page.waitForTimeout(300); check(T.length === 1 && T[0] === '?on=abcdef012345&no=asleep', 'his try while she sleeps: ' + JSON.stringify(T)); await page.evaluate(() => { Talk.S.asleep = false; });
  check(!errs.length, errs.slice(0, 3).join(' | ')); await b.close(); console.log(fails ? fails + ' of ' + n + ' failed' : 'no errors (' + n + ' checks)'); process.exit(fails ? 1 : 0);
})();
