// Her photo album on her page (album.js, build 86; Dec 23, 22:22, a real talk: «وريني الصور», «هاتي الصور وانا امسحها», «امسحي صورتك دي», and nothing was on her screen):
// index.html from the APK's assets in Chromium (Playwright), the native side and the NAS faked:
//   A. the screen: small photos, the newest first, with their day; a tap makes one big, a finger slides to the next and back, no further than the ends;
//   B. the bin only asks; «لأ» and nothing is gone; «أيوه» and that one is gone, the next one is there; «رجّعيها» brings it back; a photo the tablet can't delete stays;
//   C. by voice (the tablet's own doing): the last photo with the question, yes, back, close; the question ends by itself; she takes her face back after a minute;
//   D. none yet; and the tile's screen never takes a double tap for «silent»; nothing of the photos stays in memory after it;
//   E. its doors: the square «صورنا» among the apps, the frame of a photo just taken; at work it opens for him only (his face in front), and shuts when he is gone.
// Screenshots: SHOT=<dir>. Run: node farida/tests/album_ui.js (prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const SHOT = process.env.SHOT || os.tmpdir(), PICS = process.env.PICS || '';   // PICS: a folder of 1.jpg … for the screenshots
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); else if (process.env.VERBOSE) console.log('ok  ' + what.slice(0, 300)); };
async function until(page, fn, ms, arg) { for (let t = 0; t < ms; t += 50) { if (await page.evaluate(fn, arg)) return true; await page.waitForTimeout(50); } return false; }
const COL = ['#d95d39', '#3f88c5', '#44bba4', '#e94f37', '#f6f7eb', '#393e41', '#8e6c8a', '#f0a202'];

async function open(b, n) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Cairo', permissions: ['camera', 'microphone'], hasTouch: true }), page = await ctx.newPage(), errs = [], got = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url()), p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html', json = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (p.startsWith('nas/')) {
      const q = p.slice(4); if (req.method() === 'POST') return json({ ok: true });
      if (q === 'farida/conf.json') return json({ key: '', voice: 'Kore', lang: 'ar', v: 1 });
      if (q === 'farida/events') return json({ now: Date.now() / 1000, items: [] });
      return route.fulfill({ status: 404, body: '{}' });
    }
    const m = /^photo\/(\d+)\.jpg$/.exec(p);
    if (m) {
      got.push(m[1] + (u.search || '')); const f = path.join(PICS || '/nowhere', (+m[1] % 6 + 1) + '.jpg'); if (PICS && fs.existsSync(f)) return route.fulfill({ status: 200, contentType: 'image/jpeg', body: fs.readFileSync(f) });
      return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 16 9"><rect width="16" height="9" fill="${COL[+m[1] % COL.length]}"/><circle cx="8" cy="4.5" r="2" fill="#0008"/></svg>` });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript((n) => {
    const day = 86400000, noon = new Date(); noon.setHours(12, 5, 0, 0);
    window.__ph = Array.from({ length: n }, (_, i) => ({ id: String(100 - i), t: noon.getTime() - (i < 2 ? i * 60000 : (i - 1) * day), w: 1920, h: 1080 })); window.__trash = []; window.__bad = false; window.__calls = [];
    window.FaridaNative = { version: () => 86, diag: () => JSON.stringify({ bat: { level: 80, charging: true, plugged: 'ac', temp: 31 }, net: { type: 'wifi', via: 'lan', at: Date.now(), h24: true }, mob: 0, lux: -1, t: Date.now() }),
      cams: () => {}, update: () => {}, owner: () => true, brightness: () => {}, log: () => {}, audioMode: () => {}, silent: () => {}, savePhoto: () => 'ok', pageError: () => {}, ready: () => {}, lux: () => -1, diagNow: () => {}, tsState: () => '{"state":"Running"}', screenOn: () => true,
      photosList: () => { __calls.push('list'); return JSON.stringify(__ph); },
      photoTrash: (id) => { __calls.push('trash ' + id); if (__bad) return 'err not copied'; const i = __ph.findIndex((x) => x.id === id); if (i < 0) return 'err no such photo'; const nm = 'Farida_20261224_0000' + id.slice(-2) + '.jpg'; __trash.push([i, __ph.splice(i, 1)[0], nm]); return 'ok ' + nm; },
      photosGone: () => JSON.stringify(__trash.map((x, i) => ({ n: x[2], t: Date.now() - (__trash.length - i) * 1000 })).reverse()),
      photoBack: (name) => { __calls.push('back ' + name); const k = name ? __trash.findIndex((x) => x[2] === name) : __trash.length - 1, x = k < 0 ? null : __trash.splice(k, 1)[0]; if (!x) return 'err nothing there'; x[1].id = String(500 + (window.__bk = (window.__bk || 0) + 1)); __ph.splice(x[0], 0, x[1]); return 'ok'; } };
    try { localStorage.setItem('morning', JSON.stringify({ said: '2099-01-01', card: '2099-01-01', talk: '2099-01-01' })); } catch (e) {}
  }, n);
  await page.goto('https://farida.app/index.html?nofx&day'); await page.waitForTimeout(1200);
  return { ctx, page, errs, got };
}
const st = (page) => page.evaluate(() => { const A = FaridaAlbum, av = document.querySelector('#screen-album .av'), im = document.querySelector('#screen-album .pw img:last-child'), r = im && im.getBoundingClientRect(); return { mode: FaridaUI.mode, at: A.S.at, n: A.S.l.length, on: av.classList.contains('on'), ask: av.classList.contains('ask'), asking: A.asking, un: document.querySelector('#screen-album .un').classList.contains('on'), tiles: document.querySelectorAll('#screen-album .alp').length, src: im ? im.getAttribute('src') : '', box: r ? [r.left, r.top, r.right, r.bottom].map(Math.round) : null, cap: document.querySelector('#screen-album .cap').textContent, imgs: document.querySelectorAll('#screen-album .pw img').length }; });
const swipe = async (page, dx) => { await page.mouse.move(640, 420); await page.mouse.down(); await page.mouse.move(640 + dx / 2, 424, { steps: 3 }); await page.mouse.move(640 + dx, 424, { steps: 3 }); await page.mouse.up(); await page.waitForTimeout(560); };

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), only = process.argv[2] || '';
  if (!only || only === 'A') {
    const { ctx, page, errs, got } = await open(b, 14);
    await page.evaluate(() => { FaridaUI.show('album'); }); check(await until(page, () => FaridaUI.mode === 'album', 4000), 'A: the album comes'); await page.waitForTimeout(1900);
    const g = await page.evaluate(() => { const a = document.querySelector('#screen-album .ag').getBoundingClientRect(), eye = document.querySelector('#screen-album .eyespot').getBoundingClientRect(); return { t: [...document.querySelectorAll('#screen-album .alp')].map((t) => { const r = t.getBoundingClientRect(); return { id: t.dataset.id, day: t.querySelector('small').textContent, op: +getComputedStyle(t).opacity, box: [r.left, r.top, r.right, r.bottom].map(Math.round), ok: t.querySelector('img').naturalWidth > 0 }; }), eye: Math.round(eye.bottom), top: Math.round(a.top), strip: [...document.querySelectorAll('#strip > *')].map((x) => { const r = x.getBoundingClientRect(); return x.id + ':' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(','); }) }; });
    check(g.t.length === 14 && g.t.map((x) => x.id).join() === Array.from({ length: 14 }, (_, i) => 100 - i).join() && g.t[0].box[0] > g.t[1].box[0], 'A: all of them, the newest first, from the right: ' + JSON.stringify(g.t.slice(0, 5)));
    check(/^النهارده ١٢:٠٥ م$/.test(g.t[0].day) && /^النهارده/.test(g.t[1].day) && /^امبارح/.test(g.t[2].day) && /^[\u0621-\u064A]+ ١٢:٠٥ م$/.test(g.t[3].day) && /^[٠-٩]+ [\u0621-\u064A]+$/.test(g.t[12].day), 'A: each with its day: ' + g.t.map((x) => x.day).join(' | '));
    check(g.t.slice(0, 8).every((x) => x.op === 1 && x.ok && x.box[2] - x.box[0] > 230 && x.box[3] - x.box[1] > 180) && g.top >= g.eye, 'A: big enough, under her eyes: ' + JSON.stringify([g.t[0], g.top, g.eye, g.strip]));
    check(got.length && got.every((x) => /\?s=\d+$/.test(x)), 'A: only small ones are read for it: ' + got.slice(0, 3));
    await page.screenshot({ path: path.join(SHOT, 'farida-album.png') }); await page.click('#screen-album [data-id="98"]'); await page.waitForTimeout(700);
    let s = await st(page); check(s.on && s.at === 2 && s.src === 'photo/98.jpg' && s.box[0] >= 100 && s.box[2] <= 1180 && s.box[1] >= 90 && s.box[3] <= 740 && s.box[2] - s.box[0] > 900 && /^امبارح/.test(s.cap), 'A: a tap makes it big: ' + JSON.stringify(s));
    await page.screenshot({ path: path.join(SHOT, 'farida-album-big.png') });
    await swipe(page, 260); s = await st(page); check(s.at === 3 && s.src === 'photo/97.jpg' && s.imgs === 1, 'A: a finger slides to the older one: ' + JSON.stringify(s)); await swipe(page, -260); await swipe(page, -260); s = await st(page); check(s.at === 1 && s.src === 'photo/99.jpg', 'A: and back: ' + JSON.stringify(s));
    await page.click('#screen-album .newer'); await page.waitForTimeout(500); await swipe(page, -260); s = await st(page); check(s.at === 0 && await page.evaluate(() => document.querySelector('#screen-album .newer').classList.contains('off')), 'A: no further than the newest'); check(await page.evaluate(() => FaridaUI.mode) === 'album', 'A: a slide never leaves the album');
    await page.click('#screen-album .cls'); await page.waitForTimeout(600); s = await st(page); check(!s.on && s.at === -1 && s.tiles === 14 && s.imgs === 0, 'A: the cross: the small ones again: ' + JSON.stringify(s));
    check(!errs.length, 'A: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  if (!only || only === 'B') {
    const { ctx, page, errs } = await open(b, 5);
    await page.evaluate(() => { FaridaUI.show('album'); }); await until(page, () => FaridaUI.mode === 'album' && document.querySelectorAll('#screen-album .alp').length === 5, 4000); await page.waitForTimeout(1300);
    await page.click('#screen-album [data-id="99"]'); await page.waitForTimeout(600); await page.click('#screen-album .bin'); await page.waitForTimeout(600);
    let s = await st(page); check(s.ask && s.asking && s.n === 5 && !(await page.evaluate(() => __calls.some((x) => /^trash/.test(x)))), 'B: the bin only asks: ' + JSON.stringify(s)); await page.screenshot({ path: path.join(SHOT, 'farida-album-ask.png') });
    const q = await page.evaluate(() => { const r = (x) => { const b = document.querySelector('#screen-album ' + x).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }; return { q: r('.askq'), im: r('.pw img:last-child'), y: r('.yes'), n: r('.no') }; }); check(q.q[3] <= 800 && q.q[1] >= q.im[3] && q.y[3] - q.y[1] >= 60 && q.n[3] - q.n[1] >= 60, 'B: the question is under the photo, with big answers: ' + JSON.stringify(q));
    await page.click('#screen-album .no'); await page.waitForTimeout(500); s = await st(page); check(!s.ask && !s.asking && s.n === 5 && s.at === 1, 'B: «لأ»: nothing is gone: ' + JSON.stringify(s));
    await page.click('#screen-album .bin'); await page.waitForTimeout(450); await page.click('#screen-album .yes'); await page.waitForTimeout(1100); s = await st(page);
    check(JSON.stringify(await page.evaluate(() => __calls.filter((x) => /^trash/.test(x)))) === '["trash 99"]' && s.n === 4 && s.tiles === 4 && s.at === 1 && s.src === 'photo/98.jpg' && s.un && !s.ask, 'B: «أيوه»: this one only, and the next one is there: ' + JSON.stringify(s)); await page.screenshot({ path: path.join(SHOT, 'farida-album-undo.png') });
    await page.click('#screen-album .un button'); await page.waitForTimeout(700); s = await st(page); check(s.n === 5 && s.tiles === 5 && s.at === 1 && s.src === 'photo/501.jpg' && !s.un, 'B: «رجّعيها»: back in its place, big again: ' + JSON.stringify(s));
    await page.evaluate(() => { __bad = true; }); await page.click('#screen-album .bin'); await page.waitForTimeout(450); await page.click('#screen-album .yes'); await page.waitForTimeout(600); s = await st(page);
    check(s.n === 5 && s.at === 1 && !s.un && /لسه مكانها/.test(await page.evaluate(() => document.getElementById('toast').textContent)), 'B: one the tablet couldn’t delete stays, and she says so: ' + JSON.stringify(s)); await page.evaluate(() => { __bad = false; });
    for (let i = 0; i < 5; i++) { await page.click('#screen-album .bin'); await page.waitForTimeout(450); await page.click('#screen-album .yes'); await page.waitForTimeout(900); }
    s = await st(page); check(s.n === 0 && !s.on && s.tiles === 0 && /صوريني/.test(await page.evaluate(() => document.querySelector('#screen-album .ag').textContent)), 'B: the last one gone: the empty album: ' + JSON.stringify(s)); check(await page.evaluate(() => FaridaAlbum.hb()) === '1.0.6.1.0', 'B: counted: ' + await page.evaluate(() => FaridaAlbum.hb()));
    check(!errs.filter((x) => !/not deleted/.test(x)).length, 'B: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  if (!only || only === 'C') {
    const { ctx, page, errs } = await open(b, 6), go = (t) => page.evaluate((t) => { const q = FaridaAlbum.asked(t); if (!q) return null; const l = FaridaAlbum.line(q); return [JSON.stringify(q), l, FaridaAlbum.go(q, 'voice')]; }, t);
    let r = await go('امسحي الصورة اللي خدتيها دي'); check(r && r[0] === '{"del":true}' && /بجد؟$/.test(r[1]) && !r[2], 'C: «امسحي الصورة»: ' + JSON.stringify(r)); check(await until(page, () => FaridaUI.mode === 'album' && FaridaAlbum.S.at === 0 && FaridaAlbum.asking && document.querySelector('#screen-album .av').classList.contains('ask'), 5000), 'C: the last photo comes big, with the question');
    check(!(await page.evaluate(() => __calls.some((x) => /^trash/.test(x)))), 'C: nothing gone yet'); await page.waitForTimeout(1200); r = await go('أيوه يا فريدة'); await page.waitForTimeout(900); let s = await st(page);
    check(r && r[0] === '{"yes":true,"bare":true}' && s.n === 5 && s.src === 'photo/99.jpg' && s.un, 'C: «أيوه»: gone: ' + JSON.stringify([r, s])); r = await go('لا رجعيها'); await page.waitForTimeout(700); s = await st(page); check(r && r[0] === '{"back":true}' && s.n === 6, 'C: «رجّعيها»: ' + JSON.stringify([r, s]));
    r = await go('اللي بعدها'); await page.waitForTimeout(600); s = await st(page); check(r && s.at === 1, 'C: «اللي بعدها»: ' + JSON.stringify([r, s])); r = await go('اللي قبلها'); await page.waitForTimeout(600); r = await go('امسحي دي'); await page.waitForTimeout(500); s = await st(page); check(r && s.ask && s.at === 0, 'C: «امسحي دي» on the open one: ' + JSON.stringify([r, s])); r = await go('لا خليها'); s = await st(page); check(r && r[0] === '{"no":true}' && !s.asking && s.n === 6, 'C: «لا خليها»: ' + JSON.stringify([r, s]));
    r = await go('وريني كل الصور'); await page.waitForTimeout(600); s = await st(page); check(r && r[0] === '{"show":true}' && !s.on && s.mode === 'album' && s.tiles === 6, 'C: all of them again: ' + JSON.stringify([r, s]));
    // the question ends by itself (its clock moved on), and an old wish never opens the album with it
    await page.evaluate(() => { FaridaAlbum.big(0); FaridaAlbum.ask(true, 'voice'); FaridaAlbum.S.askAt -= 26000; }); r = await go('أيوه'); check(r === null && (await st(page)).n === 6, 'C: an old question takes no «أيوه»: ' + JSON.stringify(r));
    r = await go('خلاص اقفلي الصور'); check(r && r[0] === '{"shut":true}' && await until(page, () => FaridaUI.mode === 'face', 4000), 'C: «اقفلي الصور»: her face'); await page.waitForTimeout(800); check(await page.evaluate(() => document.querySelectorAll('#screen-album img').length) === 0, 'C: nothing of them stays in memory');
    await page.evaluate(() => { FaridaAlbum.S.want = { t: Date.now() - 9000, at: 0, ask: true }; FaridaUI.show('album'); }); await until(page, () => FaridaUI.mode === 'album', 4000); await page.waitForTimeout(900); s = await st(page); check(!s.on && !s.asking && s.tiles === 6, 'C: an old wish is not asked again: ' + JSON.stringify(s));
    check(!errs.length, 'C: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  if (!only || only === 'D') {
    const { ctx, page, errs } = await open(b, 0); let r = await page.evaluate(() => { const q = FaridaAlbum.asked('وريني الصور يا فريدة'); const l = FaridaAlbum.line(q); return [l, FaridaAlbum.go(q, 'voice'), FaridaUI.mode]; }); check(/صوريني/.test(r[0]) && !r[1], 'D: none yet, in her words: ' + JSON.stringify(r));
    await page.evaluate(() => { FaridaUI.show('album'); }); await until(page, () => FaridaUI.mode === 'album', 4000); await page.waitForTimeout(1300); check(/لسه مفيش صور/.test(await page.evaluate(() => document.querySelector('#screen-album .ag').textContent)), 'D: the empty album says so'); await page.screenshot({ path: path.join(SHOT, 'farida-album-none.png') });
    await page.touchscreen.tap(640, 500); await page.waitForTimeout(120); await page.touchscreen.tap(640, 500); await page.waitForTimeout(500); check(await page.evaluate(() => !(window.Shush && Shush.silent) && FaridaUI.mode === 'album'), 'D: a double tap in it is not her silence');
    await page.mouse.click(640, 60); check(await until(page, () => FaridaUI.mode === 'face', 4000), 'D: her small eyes, tapped: her face'); check(!errs.length, 'D: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  if (!only || only === 'E') {
    const { ctx, page, errs } = await open(b, 6);
    await page.evaluate(() => { onApps({ v: '7.0', why: '', apps: ['plex', 'youtube', 'shahid', 'prime', 'games', 'vlc'].map((id) => ({ id, name: id, state: 'on' })) }); FaridaUI.show('apps'); }); check(await until(page, () => FaridaUI.mode === 'apps', 4000), 'E: the apps'); await page.waitForTimeout(1500);
    const t = await page.evaluate(() => [...document.querySelectorAll('#screen-apps .apt')].map((x) => { const r = x.getBoundingClientRect(); return [x.dataset.id, Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; }));
    check(t.length === 7 && t[6][0] === 'album' && t.every((x) => x[1] >= 0 && x[3] <= 1280 && x[4] <= 790 && x[3] - x[1] > 230 && x[4] - x[2] > 230), 'E: seven whole squares: ' + JSON.stringify(t)); await page.screenshot({ path: path.join(SHOT, 'farida-apps-album.png') });
    await page.click('#screen-apps [data-id=album]'); check(await until(page, () => FaridaUI.mode === 'album', 5000), 'E: the square opens the album'); await page.waitForTimeout(900); await page.evaluate(() => FaridaUI.show('face')); await until(page, () => FaridaUI.mode === 'face', 3000); await page.waitForTimeout(900);
    // the frame of a photo just taken
    await page.evaluate(() => { Photo.last = { at: Date.now(), w: 1920, h: 1080, saved: 'ok' }; Photo.showShot('photo/100.jpg'); }); await page.waitForTimeout(700); await page.mouse.click(640, 400);
    check(await until(page, () => FaridaUI.mode === 'album' && FaridaAlbum.S.at === 0, 5000), 'E: the frame, touched: that photo in her album'); check(await page.evaluate(() => Talk.S.state === 'idle'), 'E: and it didn’t call her'); await page.waitForTimeout(3500);
    // at work: his face in front, then gone
    await page.evaluate(() => { FaridaUI.show('face'); Office.houseOk = () => __him; __him = false; }); await until(page, () => FaridaUI.mode === 'face', 3000); await page.waitForTimeout(700); await page.evaluate(() => { FaridaUI.show('album'); }); await until(page, () => FaridaUI.mode === 'album', 4000); await page.waitForTimeout(1200);
    check(await page.evaluate(() => document.querySelectorAll('#screen-album .alp').length === 0 && /صاحبي/.test(document.querySelector('#screen-album .ag').textContent)), 'E: at work without him: no photo is shown'); await page.screenshot({ path: path.join(SHOT, 'farida-album-work.png') });
    await page.evaluate(() => { __him = true; FaridaAlbum.go({ show: true }, 'voice'); }); await page.waitForTimeout(700); check((await st(page)).tiles === 6, 'E: he is in front: they open'); await page.evaluate(() => { FaridaAlbum.big(2); }); await page.waitForTimeout(500); await page.evaluate(() => { __him = false; FaridaAlbum.step(1); }); check(await until(page, () => FaridaUI.mode === 'face', 4000), 'E: he is gone: her face');
    check(!errs.length, 'E: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  if (!only || only === 'F') {   // what Fable found (build 86): a child with the bin under her finger, a yes for a question a finger raised, at work with him gone
    const { ctx, page, errs } = await open(b, 7), go = (t) => page.evaluate((t) => { const q = FaridaAlbum.asked(t); if (!q) return null; const l = FaridaAlbum.line(q); return [JSON.stringify(q), l, FaridaAlbum.go(q, 'voice')]; }, t);
    const ago = () => page.evaluate(() => { const x = document.querySelector('#screen-album .ago'); if (!x) return ''; const r = x.getBoundingClientRect(); return x.textContent + ' ' + (x === x.parentElement.lastElementChild) + ' ' + (r.width > 200 && r.height > 120); }), cut = async (id) => { if (id) { await page.click('#screen-album [data-id="' + id + '"]'); await page.waitForTimeout(500); } await page.click('#screen-album .bin'); await page.waitForTimeout(400); await page.click('#screen-album .yes'); await page.waitForTimeout(800); };
    await page.evaluate(() => { FaridaUI.show('album'); }); await until(page, () => FaridaUI.mode === 'album' && document.querySelectorAll('#screen-album .alp').length === 7, 4000); await page.waitForTimeout(1300); check(await ago() === '', 'F: nothing was taken away: no square for it');
    await cut('99'); await cut(); await cut(); let s = await st(page); check(s.n === 4 && s.un, 'F: three of them gone by a finger: ' + JSON.stringify(s)); await page.click('#screen-album .un button'); await page.waitForTimeout(700); s = await st(page);
    check(s.n === 5 && s.src === 'photo/501.jpg' && s.un && /فاضل ٢ ممسوحين/.test(await page.evaluate(() => document.querySelector('#screen-album .un').textContent)), 'F: «رجّعيها»: the last one, and the ones before are offered: ' + JSON.stringify(s)); await page.click('#screen-album .un button'); await page.waitForTimeout(700); s = await st(page); check(s.n === 6 && s.un, 'F: and the one before: ' + JSON.stringify(s));
    await page.click('#screen-album .cls'); await page.waitForTimeout(500); check(/رجّعي اللي اتمسح.*صورة واحدة في السلة true true$/.test(await ago()), 'F: the last square says what waits in the bin: ' + await ago()); await cut('96'); await page.click('#screen-album .cls'); await page.waitForTimeout(500); check(/صورتين في السلة/.test(await ago()), 'F: two now: ' + await ago());
    await page.screenshot({ path: path.join(SHOT, 'farida-album-bin.png') }); await page.click('#screen-album .ago'); await page.waitForTimeout(600); s = await st(page); check(s.n === 6 && s.tiles === 6 && !s.on && /صورة واحدة/.test(await ago()), 'F: a tap on it: one comes back, among the small ones: ' + JSON.stringify([s, await ago()])); await page.click('#screen-album .ago'); await page.waitForTimeout(600); check((await st(page)).n === 7 && await ago() === '', 'F: all there again: the square is gone');
    // all of a day, by voice
    await cut('95'); await cut(); await page.click('#screen-album .cls'); await page.waitForTimeout(400); let r = await go('رجعي الصور اللي اتمسحت'); await page.waitForTimeout(900); s = await st(page); check(r && /all/.test(r[0]) && /كلهم/.test(r[1]) && s.n === 7 && await ago() === '', 'F: «رجّعي الصور اللي اتمسحت»: ' + JSON.stringify([r, s]));
    // a finger raised the question: a bare yes isn't enough, the word itself is
    await page.click('#screen-album .alp'); await page.waitForTimeout(500); await page.click('#screen-album .bin'); await page.waitForTimeout(1200); r = await go('أيوه'); await page.waitForTimeout(300); s = await st(page); check(r && r[0] === '{"more":true}' && /امسحيها/.test(r[1]) && s.n === 7 && s.asking, 'F: a bare «أيوه» to the bin: asked for the word: ' + JSON.stringify([r, s])); r = await go('امسحيها'); await page.waitForTimeout(700); s = await st(page); check(r && r[0] === '{"yes":true}' && s.n === 6, 'F: «امسحيها»: ' + JSON.stringify([r, s]));
    // his words keep it on her screen
    check(await page.evaluate(() => { let k = 0; const was = FaridaUI.stay; FaridaUI.stay = (ms) => { k = ms; return was(ms); }; FaridaAlbum.go({ step: 1 }, 'voice'); FaridaUI.stay = was; return k; }) === 60000, 'F: an order by voice keeps it on for a minute more');
    // at work: he left: the small ones go too; he comes back while «صاحبي» is written there: here they are
    await page.evaluate(() => { FaridaAlbum.go({ show: true }, 'voice'); Office.houseOk = () => __him; __him = true; }); await page.waitForTimeout(3600); check((await st(page)).mode === 'album' && (await st(page)).tiles === 6, 'F: at work, he is there: they stay'); await page.evaluate(() => { __him = false; }); check(await until(page, () => FaridaUI.mode === 'face', 4500), 'F: he is gone: her face, from the small ones too'); await page.waitForTimeout(900);
    await page.evaluate(() => { FaridaUI.show('album'); }); await until(page, () => FaridaUI.mode === 'album', 4000); await page.waitForTimeout(700); check((await st(page)).tiles === 0, 'F: without him: none'); await page.evaluate(() => { __him = true; }); check(await until(page, () => document.querySelectorAll('#screen-album .alp').length === 6, 4000), 'F: he came: here they are');
    check(!errs.length, 'F: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  await b.close();
  console.log(fails.length ? 'FAILED\n' + fails.join('\n') : 'no errors'); process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.log('FAILED ' + (e.stack || e)); process.exit(1); });
