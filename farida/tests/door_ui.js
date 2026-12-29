// Build 148 (Dec 28, he said «أي حاجة تفتح … زرار فوق على اليمين خالص X عشان أعرف أطلع منها … ودايمًا لازم عينيها تفضل موجودة في جزء من الشاشة»): EVERY thing that opens over her face, one by one, in the real
// page: the ✕ is there, in the same corner, nothing over it; her eyes are on the glass, nothing over them; one touch closes it and only it. A new screen of a part comes into the walk by itself (FaridaPlug.screens);
// a new thing that is no screen must be put in door.js's LIST and in WALK here. Run: node farida/tests/door_ui.js («no errors»); SHOT=<dir> keeps the pictures
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app'), SHOT = process.env.SHOT || '';
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', ogg: 'audio/ogg', wasm: 'application/wasm' };
let fails = 0, n = 0; const check = (ok, w) => { n++; if (!ok) { fails++; console.log('FAIL ' + w); } };
const PIC = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const WEATHER = { weather: { now: { t: 17, kind: 'cloud', feels: 16 }, hours: Array.from({ length: 24 }, (_, i) => ({ h: String((i + 9) % 24).padStart(2, '0') + ':00', t: 15 + (i % 7), kind: 'clear', pop: 0 })), days: [{ d: '2026-12-28', hi: 20, lo: 11, kind: 'clear' }] } };
// [its name in door.js, how it opens, is it up]
const WALK = [
  ['posters', () => { Kids.posters([{ title: 'فيلم ١', key: '1' }, { title: 'فيلم ٢', key: '2' }, { title: 'فيلم ٣', key: '3' }]); }, () => Kids.open],
  ['pad', () => { Draw.padOn(null); }, () => !!document.querySelector('#pad.on')],
  ['ttt', () => { Draw.tool('tictactoe', { action: 'start' }, null); }, () => !!document.querySelector('#ttt.on')],
  ['game', () => { FaridaGames.talk = { tell: () => true, live: () => null, open: () => true, doubt: () => false, onAt: () => 0, overAt: () => 0, voiceAt: () => 0, herVoice: () => false, quiet: () => 0 }; FaridaGames.start('diff'); }, () => FaridaGames.busy],
  ['stills', () => { Stills.show({ his: true }); }, () => !!document.getElementById('stills')],
  ['weather', () => { FaridaUI.show('weather', { keep: true }); }, () => FaridaUI.mode === 'weather'],
  ['clock', () => { FaridaUI.show('clock', { keep: true }); }, () => FaridaUI.mode === 'clock'],
  ['card', () => { FaridaPlug.card({ title: 'كارت', lines: ['سطر'], ms: 60000 }); }, () => !!document.querySelector('.plugcard.on')],
];
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route('https://farida.app/**', (route) => {
    const p = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\//, '') || 'index.html', json = (v) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v) });
    if (p === 'nas/farida/home.json') return json(WEATHER);
    if (p === 'nas/farida/news.json') return json({ day: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), ready: true, items: [{ id: 'a1', t: 'خبر', s: 'تفاصيل الخبر الأول', say: 'الخبر الأول', img: '' }, { id: 'a2', t: 'خبر تاني', s: 'تفاصيل', say: 'الخبر التاني', img: '' }] });
    if (p === 'nas/farida/stills.json') return json({ cams: [{ n: 'Cam1', l: 'البوابة' }, { n: 'Cam2', l: 'الجنينة' }], every: 2 });
    if (/\.jpg$/.test(p)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: PIC });
    if (p.startsWith('nas/')) return route.fulfill({ status: 404, body: '' });
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript(() => { try { const d = new Date(), k = [0, 1].map((o) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - o, 12); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }), h = d.getHours() < 5 ? k[1] : k[0]; localStorage.setItem('morning', JSON.stringify({ said: h, card: h, talk: h })); } catch (e) {} });
  await page.goto('https://farida.app/index.html?noears&nofaces&day&nofx'); await page.waitForTimeout(4200); await page.evaluate(() => { FaridaPlug.night = () => false; });
  const until = async (f, ms, a) => { for (let i = 0; i < ms / 50; i++) { if (await page.evaluate(f, a)) return true; await page.waitForTimeout(50); } return false; };
  /** the ✕ and her eyes as somebody in front of the glass has them: what is on top at a point, her real eye colour under it */
  const seen = () => page.evaluate(() => {
    const x = [...document.querySelectorAll('.shut')].filter((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width && c.visibility !== 'hidden' && +c.opacity > .95; }), r = x[0] && x[0].getBoundingClientRect(), at = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    const cv = document.getElementById('face'), f = cv.getBoundingClientRect(), m = Face.metrics(), k = f.width / innerWidth, e = { l: f.left + (m.cx - m.w / 2) * k, r: f.left + (m.cx + m.w / 2) * k, t: f.top + (m.cy - m.h / 2) * k, b: f.top + (m.cy + m.h / 2) * k };
    // her eyes take no touch: made touchable for the look, so what lies over them shows itself
    const old = [cv.style.cssText, cv.parentNode.style.cssText]; cv.style.setProperty('pointer-events', 'auto', 'important'); const over = document.elementsFromPoint((e.l + e.r) / 2 - m.w * k * .3, (e.t + e.b) / 2)[0]; cv.style.cssText = old[0]; cv.parentNode.style.cssText = old[1];
    return { n: x.length, x: r && [r.left, r.top, r.right, r.bottom].map(Math.round), top: !!at && x[0].contains(at), eyes: [e.l, e.t, e.r, e.b].map(Math.round), op: +getComputedStyle(cv).opacity, over: over ? (over === cv ? 'eyes' : over.id || over.className || over.tagName) : 'none', door: FaridaDoor.on };
  });
  const good = (s, w) => { check(s.n === 1 && s.x[2] >= 1255 && s.x[2] <= 1280 && s.x[1] >= 0 && s.x[1] <= 24 && s.x[2] - s.x[0] >= 60 && s.top, w + ': one ✕, at the top right, nothing over it: ' + JSON.stringify(s));
    check(s.op > .9 && s.eyes[0] >= 0 && s.eyes[1] >= 0 && s.eyes[2] <= 1280 && s.eyes[3] <= 800 && s.eyes[2] - s.eyes[0] >= 40 && s.over === 'eyes', w + ': her eyes on the glass, nothing over them: ' + JSON.stringify(s));
    check(!s.x || s.eyes[2] <= s.x[0] || s.eyes[1] >= s.x[3], w + ': her eyes and the ✕ apart'); };
  const tapX = async (s) => { if (s.x) await page.touchscreen.tap((s.x[0] + s.x[2]) / 2, (s.x[1] + s.x[3]) / 2); };
  check(await page.evaluate(() => FaridaUI.mode === 'face' && !document.querySelector('#door.on')), 'her own face: no ✕');
  const parts = await page.evaluate(() => FaridaPlug.screens()); check(parts.length >= 8, 'her parts\' screens: ' + parts);
  const known = await page.evaluate(() => FaridaDoor.list); const walked = WALK.map((x) => x[0]).concat('screen', 'photo', 'song', 'look', 'picture', 'count', 'news'); check(known.every((x) => walked.includes(x)), 'each thing door.js knows is walked: ' + known.filter((x) => !walked.includes(x)));   // news: news_ui.js C
  for (const [name, open, up] of WALK.concat(parts.map((p) => [p, null, null]))) {
    if (open) await page.evaluate(open); else await page.evaluate((p) => { FaridaUI.show(p, { keep: true }); }, name);
    const isUp = up || ((p) => FaridaPlug.shown() === p);
    if (!await until(isUp, 5000, name)) { check(false, name + ': it opens'); continue; }
    await page.waitForTimeout(1500); const s = await seen(); good(s, name); if (SHOT) await page.screenshot({ path: path.join(SHOT, 'door-' + name + '.png') });
    await tapX(s); const shut = await until((a) => !(a.up ? eval(a.up)(a.n) : FaridaPlug.shown() === a.n), 2500, { n: name, up: up ? '(' + up + ')' : '' }); check(shut, name + ': one touch closes it');
    await page.evaluate(() => { FaridaPlug.closeCard(true); }); check(await until(() => FaridaUI.mode === 'face' && !document.querySelector('#door.on') && !document.body.classList.contains('dooreyes'), 3000), name + ': and her own face is back, without the ✕'); await page.waitForTimeout(900);
    check(await page.evaluate(() => { const r = document.getElementById('face').getBoundingClientRect(); return Math.abs(r.width - innerWidth) < 2; }), name + ': her eyes as big as they were');
  }
  // the weather out of the clock: «رجوع» lands where it was opened from
  await page.evaluate(() => FaridaUI.show('clock', { keep: true })); await until(() => FaridaUI.mode === 'clock', 4000); await page.waitForTimeout(600); await page.evaluate(() => FaridaUI.go('weather')); await page.waitForTimeout(1200); await tapX(await seen()); check(await until(() => FaridaUI.mode === 'clock', 2000), 'the weather out of the clock: back to the clock'); await page.waitForTimeout(600); await tapX(await seen()); check(await until(() => FaridaUI.mode === 'face', 2500), 'and then her face');
  // a meeting hides what was open under it: no ✕; after it, both are back
  await page.evaluate(() => { FaridaUI.show('clock', { keep: true }); }); await until(() => FaridaUI.mode === 'clock', 4000); await page.evaluate(() => document.body.classList.add('meet')); await page.waitForTimeout(800); check((await seen()).n === 0 && await page.evaluate(() => getComputedStyle(document.getElementById('clock')).visibility === 'hidden'), 'in a meeting: the clock is hidden, and no ✕'); await page.evaluate(() => document.body.classList.remove('meet')); await page.waitForTimeout(1200); good(await seen(), 'after the meeting'); await tapX(await seen()); check(await until(() => FaridaUI.mode === 'face', 2500), 'and it closes');
  // what is not this page (the cameras, a clip, the tablet's other apps): Door.java gives them the same ✕ and eyes
  const J = (f) => fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'java', 'com', 'claudecall', 'farida', f), 'utf8'); check(/Door\.add\(/.test(J('CamsActivity.java')), 'the cameras have her door'); check(/Door\.add\(/.test(J('ClipActivity.java')), 'a clip has it'); check(/Door\.over\(/.test(J('Away.java')), 'the other apps have it');
  check(!errs.length, 'page errors: ' + errs.join(' ; ')); await b.close(); console.log(fails ? fails + ' errors' : 'no errors (' + n + ' checks)'); process.exit(fails ? 1 : 0);
})();
