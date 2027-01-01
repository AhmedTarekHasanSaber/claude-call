// Farida in his car (build 121, Dec 26): the page at 800x480 as Car.java hands it out: only the car's parts, calm, one place to tap, no camera, no
// door of the house she has no business at; and on the tablet nothing of it. Run: node farida/tests/car_ui.js [folder for pictures]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const M = path.join(__dirname, '..', 'app', 'src', 'main'), ASSETS = path.join(M, 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const JAVA = fs.readFileSync(path.join(M, 'java/com/claudecall/farida/Car.java'), 'utf8');
const KEEP = new Set(JAVA.slice(JAVA.indexOf('asList('), JAVA.indexOf('));')).match(/"[^"]+\.js"/g).map((x) => x.slice(1, -1)));
const PY = fs.readFileSync(path.join(__dirname, '..', '..', 'home-agent', 'farida_car.py'), 'utf8');
const OPEN = new Set((PY.match(/^GET = .*$/m)[0] + PY.match(/^POST = .*$/m)[0]).match(/\/farida\/[a-z./]+/g).concat('/farida/home.json'));
const OUT = process.argv[2] || '', TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', wasm: 'application/wasm', json: 'application/json', ogg: 'audio/ogg' };
const fails = [], ok = (c, w) => { if (!c) fails.push(w); };
const HOME = (role) => ({ t: Date.now() / 1000, app: 1, cams: [], net: null, ...(role ? { role } : {}), weather: { now: { t: 19, feels: 18, hum: 60, wind: 9, wdir: 320, rain: 0, code: 2, kind: 'partly', day: 1 }, hours: [], days: [], air: {} } });
async function open(b, car, role, hour) {
  const p = await b.newPage({ viewport: car ? { width: 800, height: 480 } : { width: 1280, height: 800 } }), errs = [], asked = new Set(); await p.context().grantPermissions(['microphone'], { origin: 'https://farida.app' });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.route('https://farida.app/**', (r) => {
    const f = decodeURIComponent(new URL(r.request().url()).pathname).slice(1) || 'index.html', js = (o, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (f.startsWith('nas/')) {
      asked.add(f.slice(3)); if (f === 'nas/farida/home.json') return js(HOME(role));
      if (car && !OPEN.has(f.slice(3))) return js({ error: 'not for the car' }, 403);
      if (f === 'nas/farida/conf.json') return js({ key: 'AIzaTESTKEY0123456789abcdefghijkl', voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 1, role: car ? 'car' : undefined, talk: { min: 60 } });
      if (f === 'nas/farida/out') return js([]); if (f === 'nas/farida/hb') return js({ t: Date.now() / 1000, u: {} });
      if (f === 'nas/farida/mind.json') return js({ people: { p1: { facts: ['بتحب الرسم'] } }, names: { p1: ['سلمى', 'family'] }, kids: {}, bd: {}, house: [], self: [], lessons: [], gone: [], at: 1 }); return js({}, 404);
    }
    if (car && f.endsWith('.js') && !f.startsWith('vendor/') && !KEEP.has(f)) return r.fulfill({ status: 200, contentType: TYPES.js, body: `window.FaridaCar&&FaridaCar.skip("${f}")` });
    const base = f.startsWith('voice/') ? WEBAPP : ASSETS, file = path.join(base, f.replace(/^voice\//, '')); if (!fs.existsSync(file)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: TYPES[f.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(file) });
  });
  await p.addInitScript(({ car, hour }) => {
    window.__car = []; if (car) window.FaridaCarNative = { act: (j) => { window.__car.push(JSON.parse(j)); return '{"ok":false,"why":"no hands"}'; } };
    window.__tools = {}; let plug; Object.defineProperty(window, 'FaridaPlug', { configurable: true, get: () => plug, set: (v) => { plug = v; let f = v.tool; Object.defineProperty(v, 'tool', { configurable: true, get: () => f && function (d, h, o) { window.__tools[d.name] = h; return f.apply(v, arguments); }, set: (x) => { f = x; } }); } });
    window.__n = []; window.__posts = []; window.__ws = []; window.__cam = 0; let role = car ? 'car' : localStorage.getItem('__role') || '';
    window.FaridaNative = { version: () => 121, carFace: (h) => { if (!window.__stuck) { if (h === 'show') window.__front = true; if (h === 'hide') window.__front = false; } return window.__front !== false; }, role: () => role, setRole: (r) => { if (r === role) return false; window.__n.push('role ' + r); localStorage.setItem('__role', r); role = r; return true; }, owner: () => false, brightness() {}, tsState: () => '{}', update: (v) => window.__n.push('update'),
      pageError: (l) => window.__n.push('err ' + l), nasPost: (id, path, json) => { window.__posts.push(path); setTimeout(() => window.__nasCb && window.__nasCb(id, path === 'farida/hear' ? 200 : 403, path === 'farida/hear' ? '{"v":2,"text":"","raw":"","name":false,"why":"none"}' : '{}', ''), 20); }, hasMic: () => true };
    window.WebSocket = class { constructor(u) { this.readyState = 0; window.__ws.push(this); this.sent = []; setTimeout(() => { this.readyState = 1; this.onopen && this.onopen({}); }, 20); } send(x) { this.sent.push(x); } close() { this.readyState = 3; this.onclose && this.onclose({ code: 1000, reason: '' }); } addEventListener(k, f) { this['on' + k] = f; } };
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = (o) => { if (o && o.video) window.__cam++; if (window.__hang && o && o.audio) { window.__asks = (window.__asks || 0) + 1; if (window.__hang === 1) return new Promise((r) => { window.__late = () => gum(o).then(r); }); } if (window.__deaf && o && o.audio && o.audio.echoCancellation) { const c = new AudioContext(), d = c.createMediaStreamDestination(); return Promise.resolve(d.stream); } return gum(o); };
    if (hour != null) { const D0 = Date, d = new D0(), off = new D0(d.getFullYear(), d.getMonth(), d.getDate(), hour).getTime() - d.getTime(); window.Date = class extends D0 { constructor(...a) { if (a.length) super(...a); else super(D0.now() + off); } static now() { return D0.now() + off; } }; }
  }, { car, hour });
  await p.goto('https://farida.app/index.html'); return { p, errs, asked };
}
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  for (const hour of [14, 2]) {
    const { p, errs, asked } = await open(b, true, 'car', hour), at = ' (' + hour + ':00)'; await p.waitForTimeout(6000);
    const s = await p.evaluate(() => ({ on: FaridaCar.on, off: FaridaCar.off.length, miss: FaridaDiag.miss, ring: FaridaDiag.ring, cam: window.__cam, sc: window.Senses && Senses.cam, car: document.documentElement.classList.contains('car'), full: Face.full, sl: Face.sleeping || Face.dozing || !!window.FaridaAsleep, mic: Ears.state,
      gone: ['FaridaGames', 'Draw', 'Ink', 'Faces', 'Photo', 'FaridaMeet', 'FaridaBoard', 'FaridaRead', 'FaridaSongs', 'FaridaPals', 'FaridaSeen', 'FaridaApps', 'FaridaSfx', 'Moments', 'FaridaWhatsNew', 'FaridaLiving', 'Lamp'].filter((k) => window[k] && !window[k].stub),
      tools: FaridaTablet.tools('')[0].functionDeclarations.map((d) => d.name), sys: FaridaTablet.prompt('Kore', 'ar', 'يا باشا') + FaridaTablet.LAST, n: window.__n, shown: ['faceApps', 'faceBoard', 'faceCams'].filter((i) => getComputedStyle(document.getElementById(i)).display !== 'none') }));
    ok(s.on && s.car && s.full, 'the car\'s page, her face on it' + at); ok(s.off > 50, 'the other parts are out: ' + s.off + at); ok(!s.miss.length && !s.ring.length, 'nothing missing, nothing broken: ' + s.miss + ' ' + s.ring + at); ok(!s.gone.length, 'not in the car: ' + s.gone + at);
    ok(s.cam === 0 && s.sc === 'car', 'no camera is asked for: ' + s.cam + s.sc + at); ok(!s.sl, 'she isn\'t asleep in the car' + at); ok(!s.shown.length, 'no buttons: ' + s.shown + at);
    ok(s.tools.slice().sort().join() === 'car_app,car_call,car_go,car_home_here,car_mic,car_music,car_off,car_quiet,car_remember,car_screen,car_tap,car_to_house,car_touch,desk,device_internet,house_status,my_face,news_bulletin,send_command,stay_quiet', 'her tools: ' + s.tools + at);
    const q = await p.evaluate(() => { localStorage.setItem('tsOk', '1'); const d0 = Date.now, u = 'https://login.tailscale.com/a/abcdef123'; let t = d0(); Date.now = () => t; onTs({ state: 'NeedsLogin', url: u }); const early = TsLogin.shown; t += 21000; onTs({ state: 'NeedsLogin', url: u }); const later = TsLogin.shown; onTs({ state: 'Running' }); Date.now = d0; return { early, later, gone: !TsLogin.shown }; });
    ok(!q.early && q.later && q.gone, 'Jan 1: signed out again in the car, the QR comes back after 20 s (and goes once she is in): ' + JSON.stringify(q) + at);
    for (const w of ['open_app', 'on the tablet', 'جوه التابلت', 'who is in front', 'its tool now', 'CALL ITS TOOL', 'pick a game']) ok(!s.sys.includes(w), 'her words still say: ' + w + at); ok(/YOU ARE IN HIS CAR/.test(s.sys) && /house_status/.test(s.sys) && /راكبة معاكم العربية/.test(s.sys) && /NEVER|Never/.test(s.sys), 'she knows where she is' + at);
    await p.evaluate(() => { document.activeElement && document.activeElement.blur(); });
    if (OUT) await p.screenshot({ path: path.join(OUT, 'car-' + hour + '.png') });
    // behind the map: she hears on, her name alone never brings her face over it, «وريني وشك» does, and she says only what happened
    const bg = await p.evaluate(async () => { const say = (d) => FaridaPlug.run({ id: '1', name: 'my_face', args: { do: d } }).then((r) => JSON.stringify(r)); window.__front = false; window.onNativePause && onNativePause(); const n0 = Ears.n; FaridaPlug.emit('open', {}); await new Promise((r) => setTimeout(r, 900));
      const called = window.__front, heard = Ears.n - n0, show = await say('show'), up = window.__front, hide = await say('hide'), down = !window.__front; window.__stuck = true; const stuck = await say('show'); window.__stuck = false; window.__front = true; window.onNativeResume && onNativeResume(); return { called, heard, show, up, hide, down, stuck }; });
    ok(!bg.called && bg.heard > 5 && bg.up && /in front/.test(bg.show) && bg.down && /still hear/.test(bg.hide) && /did NOT/.test(bg.stuck), 'behind the map: ' + JSON.stringify(bg) + at);
    ok(await p.evaluate(() => /سلمى/.test(Mind.note()) && /بتحب الرسم/.test(Mind.note())), 'her memory in words (a line that was ready before it came gets it as a note: talk.js)' + at);
    ok(await p.evaluate(() => Talk.seenWithin(1000)), 'somebody is always in the car: she waits for no face' + at);
    // Jan 1: «مفيش إنترنت» on a box whose SIM was working: the browser's word isn't believed there, and a house that doesn't answer is called that, with why
    const hw = await p.evaluate(async () => { Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false }); FaridaNative.houseWhy = () => 'Running · same · diallate'; const w = (f) => new Promise((r) => { let n = 0; const t = setInterval(() => { if (f() || ++n > 120) { clearInterval(t); r(); } }, 100); }), e = document.getElementById('note');
      await w(() => /البيت مش بيرد/.test(e.textContent)); const line = e.textContent; FaridaNative.houseWhy = () => ''; await w(() => !e.classList.contains('on')); const after = e.textContent; delete navigator.onLine; return { line, after }; });
    ok(hw.line === 'البيت مش بيرد · Running · same · diallate' && !/مش بيرد|مفيش نت/.test(hw.after), 'the house is silent, and the line says so and why: ' + JSON.stringify(hw) + at);
    // his buttons on the car's screen (Dec 26): sound, mic, and OFF only on a second tap
    const cc = await p.evaluate(async () => { const C = window.FaridaCarControls, b = document.getElementById('carctl'); if (!C || !b) return { none: true };
      let quit = 0; const q0 = window.FaridaNative.quit; window.FaridaNative.quit = () => { quit++; };
      b.querySelector('.snd').click(); const s1 = C.silent(); b.querySelector('.snd').click(); const s2 = C.silent();
      b.querySelector('.mic').click(); const m1 = C.micOff(); b.querySelector('.mic').click(); const m2 = C.micOff();
      b.querySelector('.pwr').click(); const once = quit, tip = b.querySelector('.tip').textContent; b.querySelector('.pwr').click(); const twice = quit;
      window.FaridaNative.quit = q0; return { s1, s2, m1, m2, once, tip, twice }; });
    ok(!cc.none && cc.s1 && !cc.s2 && cc.m1 && !cc.m2 && cc.once === 0 && /تاني/.test(cc.tip) && cc.twice === 1, 'car buttons: ' + JSON.stringify(cc) + at);
    // Dec 29, his rules 8 and 9: the tablet's two rings bottom left, and a tap on her build number looks for the car's own newest build
    const r9 = await p.evaluate(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)); localStorage.setItem('carNet', JSON.stringify({ per: 'old', b: 9e9 })); FaridaCar.netRing({ data: { all: 52428800 } }); const v = (i) => { const e = document.getElementById(i), c = e && e.getBoundingClientRect(); return e && e.classList.contains('ring') && getComputedStyle(e).display !== 'none' && c.left < 330 && c.bottom <= innerHeight && c.top > innerHeight * .7; };
      const n = document.querySelector('#officeData .rn').textContent, said = [], ask = []; let ans = 'v999'; FaridaNative.updateNow = (x) => { ask.push(x); return x ? ans : 'look'; };
      const e = document.getElementById('ver'), c = e.getBoundingClientRect(), hit = document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2) === e; for (const a of ['v999', 'v121', 'v-1']) { ans = a; await FaridaUI.checkUpdate(); said.push(document.getElementById('toast') ? document.getElementById('toast').textContent : ''); } return [v('mins'), v('officeData'), n, hit, ask.join(), said.join('|')]; });
    ok(r9[0] && r9[1] && r9[2] === '50' && r9[3] && r9[4] === '0,-1,0,-1,0,-1' && /999.*\|.*أحدث نسخة.*\|.*مش قادرة/.test(r9[5]), 'rings and the build number: ' + JSON.stringify(r9) + at);
    if (OUT) await p.screenshot({ path: path.join(OUT, 'car-rings-' + hour + '.png') });
    await p.waitForTimeout(4000);   // (a sound or mic just given back: her next touch is a fresh one)
    // the corners where the tablet's chips are open her too
    await p.mouse.click(760, 455); await p.waitForTimeout(1500);
    const t = await p.evaluate(() => ({ st: Talk.state, ws: window.__ws.length, setup: window.__ws.map((w) => w.sent.map((x) => typeof x === 'string' ? x : new TextDecoder().decode(x)).join('')).join('').slice(0, 60000), nn: window.__ws.map((w) => w.sent.length), mode: FaridaUI.mode })); ok(t.ws >= 1 && t.st !== 'idle' && t.mode === 'face', 'a tap anywhere calls her: ' + JSON.stringify([t.st, t.ws, t.mode]) + at);
    ok(/YOU ARE IN HIS CAR/.test(t.setup) && !/"name":"play"/.test(t.setup) && /"name":"send_command"/.test(t.setup), 'her line opens as the car\'s: ' + t.nn + t.setup.slice(0, 200) + at);
    if (OUT) await p.screenshot({ path: path.join(OUT, 'car-talk-' + hour + '.png') });
    await p.waitForTimeout(3000); const bad = [...asked].filter((x) => !OPEN.has(x) && !(OPEN.has('/farida/news') && /^\/farida\/news(?:\.json|\/)/.test(x))), posts = await p.evaluate(() => window.__posts.filter((x) => true)), badP = posts.filter((x) => !OPEN.has('/' + x));
    ok(!bad.length, 'she asks the house for what isn\'t hers: ' + bad + at); ok(!badP.length, 'she sends the house what it refuses: ' + [...new Set(badP)] + at); ok(!errs.length, errs.slice(0, 4).join(' | ') + at);
    // his yes: only his own next words, short, for the same order; a no ends it
    const y = await p.evaluate(async () => { const C = FaridaCar, w = (ms) => new Promise((r) => setTimeout(r, ms)), a = {}, b = {}, out = []; const T = (k, v, s) => C.ask(k, v, a, s);
      T('اقفلي الراوتر', 'v', 'اقفلي الراوتر'); out.push(!!C.yes('اقفلي الراوتر', b, 'أيوه')); await w(1300); out.push(!!C.yes('اقفلي الراوتر', a, 'أيوه'), !!C.yes('اقفلي الراوتر', b, 'اقفلي الراوتر أكيد'), !!C.yes('امسحي كل الأفلام', b, 'أيوه'), !!C.yes('اقفلي الراوتر', b, 'الجو حلو'), !!C.yes('اقفلي الراوتر', b, 'أيوه أكيد'), !!C.yes('اقفلي الراوتر', b, 'أيوه'));
      T('اقفلي الراوتر', 'v', ''); await w(1300); out.push(!!C.yes('اقفلي الراوتر', b, 'لأ بلاش'), !!C.yes('اقفلي الراوتر', b, 'أيوه')); T('اقفلي الراوتر', 'v', 'أيوه'); await w(1300); out.push(!!C.yes('إغلاق جهاز الراوتر الرئيسي', b, 'أيوه مش مشكلة')); return [out.map(Number).join(''), Object.keys(localStorage).filter((k) => /mind/i.test(k)).join(), Mind.keepHeard(), Mind.talked({ lines: [{ r: 'he', t: 'أنا تعبان النهارده' }], who: [], mins: 3 })]; });
    ok(y[0] === '0000010001' && !y[1] && !y[2] && y[3] === true, 'his yes; her memory is in RAM only, and a talk goes home to it: ' + JSON.stringify(y) + at);
    // build 156 (he said Dec 29 «full access . read and write»): one thing kept or forgotten at once; the house silent: it waits on the box
    const m = await p.evaluate(async () => { const t = window.__tools, l = [], real = Mind.car; l.push((await t.car_remember({ do: 'keep', fact: 'بيحب القهوة' })).result);
      Mind.car = () => Promise.resolve(null); l.push((await t.car_remember({ do: 'keep', fact: 'بيحب القهوة' })).result); Mind.car = () => Promise.resolve({ changed: false }); l.push((await t.car_remember({ do: 'forget', fact: 'بيحب القهوة' })).result);
      Mind.car = () => Promise.reject(new Error('x')); l.push((await t.car_remember({ do: 'keep', fact: 'بيحب القهوة' })).result); Mind.car = real; return l.map((x) => x.slice(0, 24)).join('|'); });
    ok(/^kept in your memory at |\|/.test(m) && m.split('|')[1] === "the house doesn't answer" .slice(0, 24) && /^nothing like that/.test(m.split('|')[2]) && /did NOT/.test(m.split('|')[3]), 'she keeps and forgets from the car: ' + m + at);
    // build 136: his places go to the box and stay nowhere in the page
    const pl = await p.evaluate(() => { window.__acts = []; const c = { places: { home: { p: '12.3456,23.4567', at: 5 } } }; FaridaCarPlaces(c); return ['places' in c, JSON.stringify(localStorage).includes('12.3456'), window.__car.filter((x) => x.do === 'places').length]; });
    ok(pl.join() === 'false,false,1', 'his places: to the box only: ' + pl + at);
    const go = await p.evaluate(async () => { const t = window.__tools, l = []; for (const a of [{ home: true }, { to: 'البيت' }, { place: 'work' }, { to: 'الشغل' }, { place: 'shop' }, { to: 'مول العرب' }, {}]) { window.__car.length = 0; await t.car_go(a); l.push(window.__car.map((x) => x.do).join('+')); } return l.join(); });
    ok(go === 'home,home,work,work,shop,go,home', 'where each word drives: ' + go + at);
    // the check of her name costs his data, and a minute of the road must never spend it: 40 at once
    const n = await p.evaluate(() => { let k = 0; for (let i = 0; i < 90; i++) if (FaridaPlug.policy('namecheck', { gated: false, burst: 'x' + i, first: true })) k++; return [k, FaridaPlug.policy('namecheck', { gated: false, burst: 'x1', first: false }), FaridaPlug.policy('namecheck', { gated: true }), FaridaPlug.policy('namecheck', { gated: false, burst: 'near', first: true, near: true })]; });
    ok(n[0] <= 41 && n[0] >= 30 && n[1] === true && n[2] === false && n[3] === true, 'her name\'s checks: ' + n + at); await p.close();
  }
  // the tablet: nothing of the car, until the house itself says «car»; then once, and the page starts again
  // build 133: a microphone that is «on» and gives only zeros is opened another way till there is sound; a closed one is left alone
  { const { p } = await open(b, true, 'car', 14); await p.waitForTimeout(3000); const z = await p.evaluate(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)); window.__deaf = true; Ears.rest(true); await w(300); Ears.rest(false); await w(1500);
      Ears.muted = true; await w(13000); const shut = Ears.zero.tries; Ears.muted = false; for (let i = 0; i < 300 && Ears.zero.told !== false || !Ears.zero.k; i++) { if (i > 330) break; await w(100); } return [shut, Ears.zero.k % 2, Ears.zero.told, Ears.zero.why, Ears.state, FaridaDiag.ring.map((x) => x.e || x).join('|')]; });
    ok(z[0] === 0 && z[1] === 1 && z[2] === false && z[3] === 'again' && z[4] === 'on' && /only zeros/.test(z[5]) && /sound again/.test(z[5]), 'a silent microphone: ' + JSON.stringify(z));
    const y = await p.evaluate(async () => { const Z = Ears.zero, l = []; let up = 0, now = ''; FaridaNative.micNow = () => now; FaridaNative.micFront = () => { up++; return true; }; for (const m of ['m2 behind rec1/-1/s0', 'm0 behind rec1/-1/s0 rec6/-1/s0', 'm0 behind rec1/-1/s1']) { now = m; Z.at = 0; Z.n = 600; Z.tries = 0; await Z.look(); l.push(Z.why + up + Ears.state); } return l; });
    // build 134: a request for the microphone that is never answered: in front for a moment, then asked again; a late answer is closed
    const h = await p.evaluate(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)), until = async (f) => { for (let i = 0; i < 100 && !f(); i++) await w(100); }; let up = 0; FaridaNative.micFront = () => { up++; return true; }; Ears.hang.ms = 500; Ears.hang.more = 500; Ears.rest(true); await w(300); window.__asks = 0; window.__hang = 1; Ears.rest(false);
      await until(() => up === 1); await window.__late(); await until(() => Ears.state === 'on'); const one = [Ears.state, up, window.__asks]; Ears.rest(true); await w(300); up = 0; window.__asks = 0; Ears.rest(false); await until(() => /MicHang/.test(Ears.state)); const st = Ears.state, late = window.__late; window.__hang = 0; await until(() => Ears.state === 'on'); await late(); await w(300); return [...one, st, up, Ears.state, /doesn't answer/.test(FaridaDiag.ring.map((x) => x.e || x).join('|'))]; });
    ok(JSON.stringify(h) === '["on",1,1,"no (MicHang)",1,"on",true]', 'a microphone that never answers: ' + JSON.stringify(h));
    ok(y.join() === 'theirs0on,theirs0on,silenced1on', 'a phone call and another app are left alone; silenced by Android = in front for a moment: ' + y); await p.close(); }
  { const { p } = await open(b, false, ''); await p.waitForTimeout(3500); const s = await p.evaluate(() => [FaridaCar.on, FaridaCar.off.length, document.documentElement.className, window.__n.filter((x) => /^role/.test(x)).length, FaridaTablet.tools('')[0].functionDeclarations.length > 10, /YOU ARE IN HIS CAR/.test(FaridaTablet.prompt('Kore', 'ar', '')), FaridaTablet.LAST.includes('driving')]);
    ok(JSON.stringify(s) === '[false,0,"",0,true,false,false]', 'the tablet is as it was: ' + JSON.stringify(s)); await p.close(); }
  { const { p } = await open(b, false, 'car'); await p.waitForTimeout(5000); const s = await p.evaluate(() => [localStorage.getItem('__role'), FaridaCar.on]); ok(s[0] === 'car' && s[1] === true, 'the house says «car»: she is the car\'s from then on: ' + s); await p.close(); }
  { const { p } = await open(b, false, 'tablet'); await p.waitForTimeout(3500); const s = await p.evaluate(() => [localStorage.getItem('__role'), FaridaCar.on, performance.getEntriesByType('navigation')[0].type, window.__n.filter((x) => /^role/.test(x)).length]); ok(s.join() === 'tablet,false,navigate,1', 'the house says «tablet»: kept, once, and her page isn\'t begun again: ' + s);
    // her eyes shut while the cameras cover her (nothing is drawn then) is no alarm; shut in front of him still is
    const e = await p.evaluate(async () => { const w = (ms) => new Promise((r) => setTimeout(r, ms)), R = window.requestAnimationFrame; const t = setInterval(() => Face.holdShut(4000), 500); Face.holdShut(4000); await w(1800); const seen = Face.shutFor(); let q = []; window.requestAnimationFrame = (f) => { q.push(f); return 0; }; await w(1500); const under = Face.shutFor(); window.requestAnimationFrame = R; q.forEach((f) => R(f)); await w(300); const back = Face.shutFor(); clearInterval(t); Face.holdShut(0); return [seen > 800, under, back < 600]; }); ok(e.join() === 'true,0,true', 'shut eyes are counted only while she is drawn: ' + e); await p.close(); }
  const jv = (f) => fs.readFileSync(path.join(M, 'java/com/claudecall/farida', f + '.java'), 'utf8');   // a new box is nobody's until the house has spoken
  for (const [f, w] of [['Owner', '!is(c) || !Car.tablet(c)'], ['Owner', 'if (tablet) takeHome(a, dpm, me, home);'], ['Owner', 'if (tablet && Build.VERSION.SDK_INT >= 28)'], ['Apps', '!Car.tablet(c)'], ['MainActivity', 'onWindowVisibilityChanged(Car.on(getContext()) ? VISIBLE : v)'], ['MainActivity', '"called".equals(how) && Car.homeInFront(a)'], ['Car', 'if (top.isEmpty()) return false;'], ['CarHands', 'if (Car.on(this)) { top = Car.top = p;'], ['CarBridge', 'if (!Car.on(c)) return'], ['Wifi', '!Car.tablet(c)'], ['Keep', 'Car.tablet(c) && !MainActivity'], ['BootReceiver', 'Car.tablet(c) ||'], ['Away', 'gone(Context c) {\n        if (!Car.tablet(c)) return;'], ['Away', 'on() || !Car.tablet(c)'], ['BlackBox', 'front = Car.tablet(app) ?'], ['BlackBox', 'put("tab"'], ['TsService', 'last.optInt("tab", 1) == 0 ||'], ['Owner', 'if (tablet) dpm.setGlobalSetting'], ['Owner', 'if (tablet) try'], ['MainActivity', '!off || Car.tablet(this)'], ['MainActivity', 'Owner.notHome(a); Wifi.stop();'], ['MainActivity', '|| !Car.tablet(c)) return;']]) ok(jv(f).includes(w), f + ' takes a device the house hasn\'t given her: ' + w);
  for (const f of KEEP) ok(fs.existsSync(path.join(f.startsWith('voice/') ? WEBAPP : ASSETS, f.replace(/^voice\//, ''))), 'no such part: ' + f);
  await b.close(); console.log(fails.length ? 'FAILED\n- ' + fails.join('\n- ') : 'no errors'); process.exit(fails.length ? 1 : 0);
})();
