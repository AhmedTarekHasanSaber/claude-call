// Farida on a young one's own phone (Dec 30, -Pkid): the page on a phone lying on its side, as Car.java hands it out: no camera, no house, one button (her stars), the mic open by itself,
// the games and the accessories as on the tablet, the link with home. Run: node farida/tests/kid_ui.js [folder for pictures]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const M = path.join(__dirname, '..', 'app', 'src', 'main'), ASSETS = path.join(M, 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const JAVA = fs.readFileSync(path.join(M, 'java/com/claudecall/farida/Car.java'), 'utf8'), at0 = JAVA.indexOf('KID_OUT = ');
const OUTS = new Set(JAVA.slice(at0, JAVA.indexOf('));', at0)).match(/"[^"]+\.js"/g).map((x) => x.slice(1, -1)));
const PY = fs.readFileSync(path.join(__dirname, '..', '..', 'home-agent', 'farida_kidphone.py'), 'utf8');
const OPEN = new Set((PY.match(/^GET = .*$/m)[0] + PY.match(/^POST = .*$/m)[0]).match(/\/farida\/[a-z./]+/g));
const OUT = process.argv[2] || '', TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', wasm: 'application/wasm', json: 'application/json', ogg: 'audio/ogg' };
const fails = [], ok = (c, w) => { if (!c) fails.push(w); }, KEY = 'AIzaTESTKEY0123456789abcdefghijkl';
async function open(b, o) {
  o = Object.assign({ paired: true, place: 'on', hour: 14, w: 915, h: 412, conf: true }, o);
  const cx = await b.newContext({ viewport: { width: o.w, height: o.h }, hasTouch: true }), p = await cx.newPage(), errs = [], asked = new Set(), no = new Set(); await cx.grantPermissions(['microphone'], { origin: 'https://farida.app' });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message + String(e.stack).split('\n').slice(1, 3).join('|'))); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.route('https://farida.app/**', (r) => {
    const f = decodeURIComponent(new URL(r.request().url()).pathname).slice(1) || 'index.html', js = (x, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(x) });
    if (f.startsWith('nas/')) {
      asked.add(f.slice(3)); if (!OPEN.has(f.slice(3))) { no.add(f.slice(3)); return js({ error: 'not from this phone' }, 403); }
      if (f === 'nas/farida/home.json') return js({ t: Date.now() / 1000, app: 0, cams: [], net: null, role: 'kid' });
      if (f === 'nas/farida/conf.json') return o.conf ? js({ key: KEY, voice: 'Kore', lang: 'ar', call: 'سلمى', v: 1, role: 'kid', me: { id: 'p1', name: 'سلمى', g: 1 }, talk: { min: 60 } }) : js({}, 403);
      if (f === 'nas/farida/mind.json') return js({ people: { p1: { facts: ['بتحب الرسم'] } }, nicks: {}, kids: { p1: { g: 1 } }, bd: {}, house: [], self: [], lessons: [], gone: [], at: 1 });
      if (f === 'nas/farida/board.json') return js({ mine: true, name: 'سلمى', ver: 1, week: 0, star: 1, x: 0, last: null, items: [{ id: 'a1', k: 'star', why: 'ساعدت ماما', at: 1 }], sig: 's1' }); return js({}, 404);
    }
    if (OUTS.has(f)) return r.fulfill({ status: 200, contentType: TYPES.js, body: `window.FaridaCar&&FaridaCar.skip("${f}")` });
    const base = f.startsWith('voice/') ? WEBAPP : ASSETS, file = path.join(base, f.replace(/^voice\//, '')); if (!fs.existsSync(file)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: TYPES[f.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(file) });
  });
  await p.addInitScript(({ o }) => {
    window.__posts = []; window.__cam = 0; window.__mic = 0; window.__n = []; window.__kid = [];
    window.FaridaNative = { version: () => 164, role: () => 'kid', setRole: () => false, hasMic: () => true, pageError: (l) => window.__n.push('err ' + l), log: () => {}, ready: () => {}, quit: () => { window.__quit = 1; }, hold: (x) => window.__n.push('hold ' + x), diag: () => '{"net":{"type":"wifi","via":"lan"},"data":{"all":5000000}}',
      meetState: () => '{"on":false}', tsState: () => '{"state":"Running"}', nasPost: (id, path, json) => { window.__posts.push([path, json]); setTimeout(() => window.__nasCb && window.__nasCb(id, 200, path === 'farida/hear' ? '{"v":2,"text":"","raw":"","name":""}' : '{"ok":true}', ''), 30); } };
    window.Kid = { paired: () => localStorage.getItem('__paired') ? true : o.paired, setPaired: (x) => { if (x) localStorage.setItem('__paired', '1'); }, newKey: () => window.__kid.push('newKey'), place: () => o.place, agree: () => window.__kid.push('agree'), mapSet: (x) => window.__kid.push('map ' + x), version: () => 164,
      newest: () => setTimeout(() => window.onNewest(164), 10), upNow: () => { window.__kid.push('up'); setTimeout(() => window.onUp('same'), 20); }, req: (id, m, path, body) => { window.__kid.push(m + ' ' + path); const c = JSON.parse(body || '{}').code; setTimeout(() => window.__nas(id, 200, JSON.stringify(c === '111111' ? { ok: true } : { ok: true, only: 'place' }), 'lan'), 20); } };
    window.WebSocket = class { constructor() { this.readyState = 0; setTimeout(() => { this.readyState = 1; this.onopen && this.onopen({}); }, 20); } send() {} close() { this.readyState = 3; this.onclose && this.onclose({ code: 1000 }); } };
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = (c) => { if (c && c.video) window.__cam++; if (c && c.audio) window.__mic++; return gum(c); };
    const D0 = Date, d = new D0(), off = new D0(d.getFullYear(), d.getMonth(), d.getDate(), o.hour).getTime() - d.getTime(); window.Date = class extends D0 { constructor(...a) { if (a.length) super(...a); else super(D0.now() + off); } static now() { return D0.now() + off; } };
  }, { o });
  await p.goto('https://farida.app/index.html'); return { p, errs, asked, no, cx };
}
const shot = (p, n) => OUT && p.screenshot({ path: path.join(OUT, n + '.png') });
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  { const { p, errs, asked, no, cx } = await open(b); await p.waitForTimeout(7000);
    const s = await p.evaluate(() => ({ on: FaridaKid.on, off: FaridaCar.off.length, miss: FaridaDiag.miss, ring: FaridaDiag.ring, cam: __cam, mic: __mic, sc: Senses.cam, n: __n, ears: Ears.state, muted: Ears.muted, me: FaridaKid.me, seen: Talk.seenWithin ? Talk.seenWithin(1000) : null,
      gone: ['Photo', 'FaridaMeet', 'FaridaNews', 'FaridaApps', 'FaridaSeen', 'FaridaMorning', 'FaridaArrive', 'FaridaCamKey', 'Prayer', 'FaridaWhatsNew', 'FaridaVoices', 'FaridaHis'].filter((k) => window[k] && !window[k].stub && !window[k].off),
      tools: FaridaTablet.tools('')[0].functionDeclarations.map((d) => d.name), decl: JSON.stringify(FaridaTablet.tools('')), sys: FaridaTablet.prompt('Kore', 'ar', 'سلمى') + FaridaTablet.LAST,
      vis: [...document.querySelectorAll('.chip')].filter((e) => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && r.width > 0 && +c.opacity > .05; }).map((e) => e.id), ctl: document.querySelectorAll('#carctl button').length, rings: [...document.querySelectorAll('#strip > .ring')].map((e) => e.id),
      ver: document.getElementById('ver').textContent, key: JSON.stringify(localStorage).includes('AIza'), games: Object.keys(FaridaGames.GAMES).filter((k) => FaridaGames.GAMES[k].can()), ask: !!document.querySelector('.kidcard.on'), friendIdle: FaridaPals.friend(), note: Mind.note() }));
    if (process.env.V) console.log(JSON.stringify(Object.assign({}, s, { sys: '', decl: '' })), [...no], [...asked]); if (process.env.V === '2') console.log(s.sys, s.decl);
    ok(s.on && s.off === OUTS.size - [...OUTS].filter((f) => !fs.existsSync(path.join(ASSETS, f))).length || s.off > 25, 'the parts of the house are out: ' + s.off); ok(!s.miss.length && !s.ring.length && !s.n.length && !errs.length, 'nothing missing, nothing broken: ' + [s.miss, s.ring, s.n, errs].join(' | '));
    ok(!s.gone.length, 'not on her phone: ' + s.gone); ok(!s.cam && s.sc === 'car', 'no camera is asked for'); ok(s.mic > 0 && s.ears === 'on' && !s.muted, 'the mic is open by itself: ' + s.mic + s.ears + s.muted);
    ok(s.vis.join() === 'faceBoard', 'one button, her stars: ' + s.vis); ok(s.ctl === 3 && s.rings.length === 2, 'the three buttons and the two rings: ' + s.ctl + s.rings); ok(s.ver === "الإصدار 164", 'the version: ' + s.ver);
    ok(!s.key, 'the key is never kept on her phone'); ok(![...no].length, 'she asks the house only for what is hers: ' + [...no]); ok(!s.ask, 'nothing asked when all is well');
    ok(s.tools.slice().sort().join() === 'draw,forget,play,remember,show_screen,stay_quiet' , 'her tools: ' + s.tools); ok(!/camera|weather|TV|hide|استغماية|حجرة ورقة|كام صباع/i.test(s.decl.replace(/TV, a song/, '')), 'her tools say nothing of what is out: ' + (s.decl.match(/.{30}(?:camera|weather|TV|hide|استغماية|حجرة ورقة|كام صباع).{20}/i) || ''));
    for (const w of ['open_app', 'send_command', 'device_internet', 'on the tablet:', 'جوه التابلت', 'who is in front of you', 'photograph', 'The owner likes', 'desk']) ok(!s.sys.includes(w), 'her words still say: ' + w);
    ok(/«سلمى»/.test(s.sys) && /SAFETY/.test(s.sys) && /Never promise to keep a secret/.test(s.sys), 'who she is there'); await p.evaluate(() => Mind.sync()); ok(/بتحب الرسم/.test(await p.evaluate(() => Faces.context())), 'what she knows of her');
    ok(['riddle', 'read', 'genie'].every((k) => s.games.includes(k)) && !["rps", "hide", "fingers", "hunt"].some((k) => s.games.includes(k)), 'the games without a camera: ' + s.games); await shot(p, 'kid-face');
    await p.evaluate(() => document.getElementById('faceBoard').click()); await p.waitForTimeout(1800); ok(await p.evaluate(() => FaridaUI.mode === 'board'), 'her stars open'); await shot(p, 'kid-board');
    ok(await p.evaluate(async () => { FaridaUI.show('face'); await new Promise((r) => setTimeout(r, 900)); const a = await FaridaUI.show('weather'), c = await FaridaUI.show('cameras'); return !a && !c && FaridaUI.mode === 'face'; }), 'no weather, no cameras by any way');
    const r = await p.evaluate(async () => [await Faces.tool('remember', { fact: 'بتحب القطط' }), await Faces.tool('forget', { fact: 'القطط' }), __posts.filter((x) => x[0] === 'farida/mind').map((x) => x[1])]); ok(r[0] === 'kept' && r[2].length === 2 && /p1/.test(r[2][0]), 'what she keeps goes home: ' + JSON.stringify(r));
    {   // left alone for a quarter of an hour the screen may go dark; a touch holds it again. Behind another app her ears close for real, and open again by themselves
      const q = await p.evaluate(async () => { const w = (n) => new Promise((k) => setTimeout(k, n)), D0 = Date.now, r = {}; __n.length = 0; Date.now = () => D0() + 16 * 60000; FaridaKid.tick(); r.idle = __n.slice(); r.here = Faces.here; r.strict = !Talk.seenWithin(600000);
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9, isPrimary: true })); document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 9, isPrimary: true })); r.touch = __n.slice(); r.now = Faces.here; Date.now = D0;
        onAway('out'); await w(1500); r.out = Ears.state; const m = __mic; onAway(''); await w(4000); r.back = Ears.state; r.again = __mic - m; return r; });
      ok(q.idle.includes('hold false') && q.here === 0 && q.strict && q.touch.includes('hold true') && q.now === 1, 'the screen is held only while somebody is there: ' + JSON.stringify(q)); ok(!/^on/.test(q.out) && /^on/.test(q.back) && q.again >= 1, 'behind another app her ears are closed, and open again by themselves: ' + JSON.stringify([q.out, q.back, q.again]));
    }
    await p.evaluate(() => { document.getElementById('ver').dispatchEvent(new PointerEvent('pointerdown', { isPrimary: true, bubbles: true, pointerId: 1 })); document.getElementById('ver').dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 })); }); await p.waitForTimeout(200); ok((await p.evaluate(() => __kid)).includes('up'), 'a tap on the version looks for a newer one');
    await p.evaluate(() => { window.V = { on: 0, over: 0 }; FaridaGames.talk = { tell: () => { V.on = Date.now() + 100; V.over = Date.now() + 600; return true; }, live: () => null, open: () => true, doubt: () => false, onAt: (f) => (V.on > f && V.on <= Date.now() ? V.on : 0), overAt: (f) => (V.over > f && V.over <= Date.now() ? V.over : 0), quiet: () => 9000 }; });
    for (const [g, w] of [['read', 'يلا نلعب حروف وكلمات وأرقام'], ['spot', 'نلعب الاختلافات'], ['gone', 'نلعب إيه اللي اختفى'], ['genie', 'نلعب لعبة الجني']]) {
      const on = await p.evaluate((x) => { Face.mode('attentive'); const r = FaridaGames.hear(x, {}); V.on = Date.now() + 100; V.over = Date.now() + 600; return !!(r && r.say) && FaridaGames.on; }, w); ok(on === g, 'the game starts: ' + g + ' ' + on); await p.waitForTimeout(3600); await shot(p, 'kid-' + g);
      const out = await p.evaluate(() => [...document.querySelectorAll('.rdc.in, .gncard, #gamebar')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).opacity > .1 && (r.top < -2 || r.bottom > innerHeight + 2 || r.left < -2 || r.right > innerWidth + 2); }).map((e) => e.className || e.id)); ok(!out.length, g + ' is whole on her screen: ' + out);
      await p.evaluate(() => FaridaGames.hear('كفاية بقى', {})); await p.waitForTimeout(1300); }
    await p.evaluate(() => { FaridaPals.friend = () => ({ name: 'سلمى', g: 1, many: false }); try { FaridaWardrobe && FaridaWardrobe.wear && FaridaWardrobe.wear('crown'); } catch (e) {} }); await p.waitForTimeout(900); await shot(p, 'kid-dress');
    ok(!errs.length && !(await p.evaluate(() => __n.filter((x) => /^err/.test(x)))).length, 'the games: ' + errs + (await p.evaluate(() => __n))); await cx.close(); }
  { const { p, errs, cx } = await open(b, { paired: false, conf: false }); await p.waitForTimeout(2500); ok(await p.evaluate(() => document.getElementById('kidLink').classList.contains('on')), 'not linked: the code is asked'); await shot(p, 'kid-link');
    await p.fill('#kidLink input', '111111'); await p.click('#kidLink .go'); await p.waitForTimeout(300); ok(await p.evaluate(() => __kid.includes('newKey') && /لوحة النجوم/.test(document.querySelector('#kidLink .st').textContent)), 'a board code is refused');
    await p.fill('#kidLink input', '222222'); await p.click('#kidLink .go'); await p.waitForTimeout(3500); ok(await p.evaluate(() => !document.getElementById('kidLink').classList.contains('on')), 'linked'); ok(!errs.length, 'linking: ' + errs); await cx.close(); }
  { const { p, cx } = await open(b, { place: 'ask', w: 780, h: 360 }); await p.waitForTimeout(3000); ok(await p.evaluate(() => { const c = document.getElementById('kidPlace'), q = c.querySelector('.in').getBoundingClientRect(); return c.classList.contains('on') && q.top >= 0 && q.bottom <= innerHeight; }), 'her place is asked for, whole on the screen'); await shot(p, 'kid-place');
    await p.click('#kidPlace .no'); await p.waitForTimeout(500); ok(await p.evaluate(() => !document.getElementById('kidPlace').classList.contains('on') && !__kid.includes('agree')), 'not now = nothing'); await shot(p, 'kid-small'); await cx.close(); }
  await b.close(); console.log(fails.length ? 'FAILED\n' + fails.join('\n') : 'no errors'); process.exit(fails.length ? 1 : 0);
})();
