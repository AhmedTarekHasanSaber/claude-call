// The tablet's other apps on her page (apps.js, build 84; he said, Dec 23: «نزل plex علي التابلت عشان لو العيال عايزه تتفرج علي فيلم عليه و
// شوف البرامج المهمه نزلها برضو»), index.html from the APK's assets in Chromium (Playwright) with a pretend mic and camera, the native
// side and the NAS faked:
//   A. the chip above the weather, the screen «البرامج»: a tile each with how it stands (a download moves without the tiles being made
//      again), a tap opens it, one that isn't there yet says so;
//   B. under an app: the mic and the camera are closed for real, not a sound, the NAS is told «app» and which (not «off»), Java's tick
//      asks; an order of his phone (the clock) brings her back first, her silence doesn't; the power button under it changes nothing;
//      back: she hears and sees again, on her face;
//   C. her page loaded again under a film: the mic and the camera are not even opened until she is back.
// Screenshots: SHOT=<dir>. Run: node farida/tests/apps_ui.js (prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const SHOT = process.env.SHOT || os.tmpdir(), ICONS = process.env.ICONS || '';
const pad = (n) => String(n).padStart(2, '0');
function homeJson() {
  const now = new Date(), hours = [], days = [];
  for (let i = 0; i < 24; i++) hours.push({ h: pad((now.getHours() + i) % 24) + ':00', t: 18, kind: 'partly', pop: 0 });
  for (let i = 0; i < 7; i++) { const d = new Date(now.getTime() + i * 86400000); days.push({ d: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, hi: 21, lo: 12, code: 2, kind: 'partly', pop: 0 }); }
  return { t: Date.now() / 1000, app: 79, weather: { now: { t: 18, feels: 18, hum: 60, wind: 8, wdir: 10, code: 2, kind: 'partly', day: 1 }, hours, days } };
}
const APPS = [['plex', 'بليكس', 'on'], ['youtube', 'يوتيوب', 'on'], ['shahid', 'شاهد', 'get', 40], ['prime', 'برايم فيديو', 'wait'], ['games', 'ألعاب وتعليم', 'on'], ['vlc', 'VLC', 'err']].map(([id, name, state, pct]) => ({ id, name, state, pct }));
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); else if (process.env.VERBOSE) console.log('ok  ' + what.slice(0, 300)); };
async function until(page, fn, ms, arg) { for (let t = 0; t < ms; t += 100) { if (await page.evaluate(fn, arg)) return true; await page.waitForTimeout(100); } return false; }

async function open(b, away) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Cairo', permissions: ['camera', 'microphone'] }), page = await ctx.newPage(), errs = [], asked = [], posts = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url()), p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html', json = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (p.startsWith('nas/')) {
      const q = p.slice(4);
      if (req.method() === 'POST') { posts.push(q); return json({ ok: true }); }
      if (q === 'farida/home.json') return json(homeJson());
      if (q === 'farida/conf.json') return json({ key: '', voice: 'Kore', lang: 'ar', v: 1, apps: '7.0' });
      if (q === 'farida/events') { asked.push(u.search); return json({ now: Date.now() / 1000, items: [] }); }
      return route.fulfill({ status: 404, body: '{}' });
    }
    if (/^app-icon\/[a-z]+\.png$/.test(p)) {   // the native side draws the app's own icon
      const f = path.join(ICONS || '/nowhere', path.basename(p)); if (ICONS && fs.existsSync(f)) return route.fulfill({ status: 200, contentType: 'image/png', body: fs.readFileSync(f) });
      return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="40" fill="#e5a00d"/></svg>' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript(([apps, away]) => {
    window.__opened = []; window.__look = []; window.__back = []; window.__tracks = []; window.__apps = apps; window.__away = away; window.__osc = 0;
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => { const s = await gum(c); s.getTracks().forEach((t) => window.__tracks.push(t)); return s; };
    const mk = AudioContext.prototype.createOscillator; AudioContext.prototype.createOscillator = function () { window.__osc++; return mk.call(this); };
    window.FaridaNative = { version: () => 79, diag: () => JSON.stringify({ bat: { level: 80, charging: true, plugged: 'ac', temp: 31 }, net: { type: 'wifi', via: 'lan', at: Date.now(), h24: true }, mob: 0, lux: -1, t: Date.now() }),
      cams: () => {}, update: () => {}, owner: () => true, brightness: () => {}, log: () => {}, audioMode: () => {}, silent: () => {}, savePhoto: () => 'ok', pageError: () => {}, ready: () => {}, lux: () => -1, diagNow: () => {}, tsState: () => '{"state":"Running"}', screenOn: () => true,
      apps: () => JSON.stringify({ v: '7.0', apps: window.__apps, why: "not on the house's Wi-Fi" }), appsLook: (v) => window.__look.push(v), appOpen: (id, find) => { window.__opened.push([id, find]); return 'ok'; }, away: () => window.__away, comeBack: (w) => window.__back.push(w) };
    try { localStorage.setItem('morning', JSON.stringify({ said: '2099-01-01', card: '2099-01-01', talk: '2099-01-01' })); } catch (e) {}
  }, [APPS, away || '']);
  await page.goto('https://farida.app/index.html?nofx&day'); await page.waitForTimeout(1500);
  return { ctx, page, errs, asked, posts };
}
const live = (page) => page.evaluate(() => ({ mic: __tracks.filter((t) => t.kind === 'audio' && t.readyState === 'live').length, cam: __tracks.filter((t) => t.kind === 'video' && t.readyState === 'live').length, ears: Ears.state, eye: Senses.cam }));

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  { // ---- A
    const { ctx, page, errs, asked } = await open(b);
    check(await until(page, () => Ears.state === 'on' && Senses.cam === 'on', 15000), 'A: she hears and sees: ' + JSON.stringify(await live(page)));
    const chip = await page.evaluate(() => { const c = document.getElementById('faceApps').getBoundingClientRect(), x = document.getElementById('faceWx').getBoundingClientRect(), t = document.getElementById('faceClock').getBoundingClientRect(), s = document.querySelector('#faceApps svg').getBoundingClientRect(); return { on: getComputedStyle(document.getElementById('faceApps')).display, c: [c.left, c.right, c.top, c.bottom], x: [x.top, x.right], t: [t.top, t.right], mid: [Math.abs((s.left + s.right) / 2 - (c.left + c.right) / 2), Math.abs((s.top + s.bottom) / 2 - (c.top + c.bottom) / 2)] }; });
    check(chip.on === 'flex' && chip.c[3] <= chip.t[0] + 1 && chip.t[0] < chip.x[0] && Math.abs(chip.c[1] - chip.x[1]) < 2 && chip.mid[0] < 1.5 && chip.mid[1] < 1.5, 'A: a small chip above the clock, and the clock above the weather (Jan 1), its icon in its middle: ' + JSON.stringify(chip));
    await page.screenshot({ path: path.join(SHOT, 'farida-apps-face.png') });
    await page.click('#faceApps'); check(await until(page, () => FaridaUI.mode === 'apps', 4000), 'A: the chip brings the screen'); await page.waitForTimeout(1700);
    const tiles = () => page.evaluate(() => [...document.querySelectorAll('#screen-apps .apt')].map((t) => { const r = t.getBoundingClientRect(), i = t.querySelector('.ic').getBoundingClientRect(); return { id: t.dataset.id, name: t.querySelector('b').textContent, how: t.querySelector('small').textContent, img: !!t.querySelector('img'), op: +getComputedStyle(t).opacity, box: [r.left, r.top, r.right, r.bottom].map(Math.round), mid: Math.abs((i.left + i.right - r.left - r.right) / 2) }; }));
    let t = await tiles();
const ap = t.filter((x) => x.id), gm = await page.evaluate(() => [...document.querySelectorAll('#screen-apps [data-game]')].map((x) => [x.dataset.game, x.querySelector('b').textContent, x.querySelector('b').scrollWidth <= x.clientWidth, x.querySelector('svg path') !== null]));
    check(ap.length === 7 && ap[6].id === 'album' && t.length === 25 && t.every((x) => x.op === 1 && x.box[0] >= 0 && x.box[1] >= 0 && x.box[2] <= 1280 && x.box[3] <= 800 && x.mid < 1.5 && x.box[2] - x.box[0] > 120 && x.box[3] - x.box[1] > 110), 'A: the seven apps and all her games, whole on one screen (he asked, Dec 31): ' + JSON.stringify(t));
    check(gm.length === 18 && gm.every((x) => x[1] && x[2] && x[3]) && gm.map((x) => x[0]).slice(0, 3).join() === 'rps,genie,spot' && (await page.evaluate(() => Object.keys(FaridaGames.GAMES).every((id) => !!document.querySelector('[data-game=' + id + ']')))), 'A: every game of hers has its tile, its name and icon: ' + JSON.stringify(gm)); t = ap;
    check(t.map((x) => x.how).join('|') === '|' + '|بينزل ٤٠٪|مستني واي فاي البيت||هيجرّب تاني لوحده|' && t[0].img && !t[2].img, 'A: each says how it stands: ' + t.map((x) => x.name + ':' + x.how).join(' | '));
    await page.screenshot({ path: path.join(SHOT, 'farida-apps.png') });
    const same = await page.evaluate(() => { const el = document.querySelector('#screen-apps [data-id=shahid]'); __apps = JSON.parse(JSON.stringify(__apps)); __apps[2].pct = 77; onApps({ v: '7.0', why: '', apps: __apps }); const now = document.querySelector('#screen-apps [data-id=shahid]'); return [el === now, now.querySelector('small').textContent]; });
    check(same[0] && same[1] === 'بينزل ٧٧٪', 'A: a download moves on in the same tile: ' + same);
    await page.click('#screen-apps [data-id=shahid]'); await page.waitForTimeout(400); check((await page.evaluate(() => __opened.length)) === 0 && /بينزل/.test(await page.evaluate(() => document.getElementById('toast').textContent)), 'A: one that is not there yet says so');
    await page.click('#screen-apps [data-id=plex]'); await page.waitForTimeout(400); check(JSON.stringify(await page.evaluate(() => __opened)) === '[["plex",""]]', 'A: a tap opens it: ' + JSON.stringify(await page.evaluate(() => __opened)));
    check([...new Set(await page.evaluate(() => __look))].join() === '7.0', 'A: the list’s version reached the tablet');
    // a finger on a game: her face, and it begins; silent or a shut mic: said, and nothing begins
    const tapGame = async (id) => { await page.evaluate(() => FaridaUI.show('apps')); await until(page, () => FaridaUI.mode === 'apps', 4000); await page.waitForTimeout(700); await page.click('#screen-apps [data-game=' + id + ']'); };
    await page.evaluate(() => { window.__g = []; window.__pg = Talk.phoneGame; Talk.phoneGame = (id) => { __g.push([id, FaridaUI.mode]); return __g.length > 1; }; });
    await tapGame('spot'); check(await until(page, () => __g.length === 2, 3000) && await page.evaluate(() => __g[1][0] === 'spot' && FaridaUI.mode === 'face'), 'A: a game begins on her face, tried again while a talk closes: ' + JSON.stringify(await page.evaluate(() => __g)));
    await page.evaluate(() => { __g.length = 0; Shush.on('test'); }); await tapGame('riddle'); await page.waitForTimeout(500); check(await page.evaluate(() => !__g.length && /ساكتة/.test(document.getElementById('toast').textContent)), 'A: silent: said, nothing begins'); await page.evaluate(() => { Shush.off('test'); Talk.phoneGame = __pg; });
    await tapGame('ttt'); check(await until(page, () => !!document.querySelector('#ttt.on'), 4000), 'A: X-O by a finger'); await page.evaluate(() => Draw.endGame());
    { const n = await page.evaluate(() => { const K = window.FaridaKid; window.FaridaKid = { shut: (k) => k === 'games', gameOf: (id) => ({ riddle: 'riddle', saga: 'story', read: 'q20', draw: 'draw' })[id] || 'games' }; const r = FaridaApps.games().map((x) => x.id).join(); window.FaridaKid = K; return r; }); check(n === 'read,riddle,draw,saga', 'A: a person\'s phone: what his switch shuts has no tile: ' + n); }
    await page.evaluate(() => FaridaUI.go('face')); await page.waitForTimeout(600);
    // ---- B
    asked.length = 0; await page.evaluate(() => { __away = 'plex'; onNativePause(); onAway('plex'); }); await page.waitForTimeout(500);
    let l = await live(page); check(l.mic === 0 && l.cam === 0 && l.ears === 'rest' && l.eye === 'rest', 'B: under the app the mic and the camera are closed for real: ' + JSON.stringify(l));
    check(await page.evaluate(() => FaridaAsleep === true && FaridaScreen.off === false && FaridaScreen.away === 'plex' && FaridaUI.mode === 'face'), 'B: she rests, and her face is what waits under it');
    const n0 = asked.length; for (let i = 0; i < 16 && asked.length === n0; i++) { await page.waitForTimeout(500); await page.evaluate(() => onAwayTick()); }
    check(asked.length > n0 && /now=0000-app&(?:act=\d+&)?app=plex/.test(asked[asked.length - 1]), 'B: the NAS is told which app, not «screen off»: ' + asked[asked.length - 1]);
    const osc = await page.evaluate(() => { const n = __osc; Ears.rest(true); FaridaPlug.emit('seen', { who: 'owner', pid: 'x' }); return n; }); await page.waitForTimeout(1500);
    check((await page.evaluate(() => __osc)) === osc && (await page.evaluate(() => Talk.S.state)) === 'idle', 'B: not a sound under it');
    check(await page.evaluate(() => Talk.doAct('silent_on') && Shush.silent && !__back.length) && await page.evaluate(() => Talk.doAct('silent_off') && !Shush.silent && !__back.length), 'B: his phone’s silence works without bringing her');
    await page.evaluate(() => { onScreen(0); onScreen(1); }); await page.waitForTimeout(500); l = await live(page); check(l.mic === 0 && l.cam === 0 && await page.evaluate(() => FaridaAsleep === true), 'B: the power button under it: still resting: ' + JSON.stringify(l));
    check(await page.evaluate(() => Talk.doAct('show', 'clock') && __back.length === 1 && FaridaUI.mode === 'face'), 'B: his phone’s clock asks her back first');
    await page.evaluate(() => { __away = ''; onNativeResume(); onAway(''); });
    check(await until(page, () => FaridaUI.mode === 'clock', 5000), 'B: then the clock comes'); check(await until(page, () => Ears.state === 'on' && Senses.cam === 'on', 8000), 'B: she hears and sees again: ' + JSON.stringify(await live(page)));
    l = await live(page); check(l.mic === 1 && l.cam === 1 && await page.evaluate(() => !FaridaAsleep), 'B: one mic and one camera, no more: ' + JSON.stringify(l));
    const fr = await page.evaluate(async () => { const a = Ears.n, c = Senses.frames; await new Promise((k) => setTimeout(k, 1200)); return [Ears.n - a, Senses.frames - c]; }); check(fr[0] > 30 && fr[1] > 3, 'B: sound and pictures really come: ' + fr);
    // twice quickly (an app that closes as it opens), and one while the mic is still opening
    await page.evaluate(async () => { for (const id of ['youtube', '', 'plex', '', 'plex', '']) { onAway(id); await new Promise((k) => setTimeout(k, 40)); } }); check(await until(page, () => Ears.state === 'on' && Senses.cam === 'on', 12000), 'B: in and out quickly: ' + JSON.stringify(await live(page)));
    await page.waitForTimeout(2500); l = await live(page); check(l.mic === 1 && l.cam === 1, 'B: nothing left open behind: ' + JSON.stringify(l));
    check(!errs.length, 'A/B: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  { // ---- C
    const { ctx, page, errs } = await open(b, 'plex'); await page.waitForTimeout(1500); let l = await live(page);
    check((await page.evaluate(() => __tracks.length)) === 0 && l.ears === 'rest' && l.eye === 'rest', 'C: loaded under a film: nothing was opened: ' + JSON.stringify(l));
    await page.evaluate(() => { __away = ''; onAway(''); }); check(await until(page, () => Ears.state === 'on' && Senses.cam === 'on', 10000), 'C: back: ' + JSON.stringify(await live(page)));
    check(!errs.length, 'C: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  await b.close();
  console.log(fails.length ? 'FAILED\n' + fails.join('\n') : 'no errors'); process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.log('FAILED ' + (e.stack || e)); process.exit(1); });
