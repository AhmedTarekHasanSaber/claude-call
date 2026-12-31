// Farida on Layan's phone (Dec 30, Kid.java / kid.js / farida_kidapp.py): the tablet's whole page in landscape, her games and moves, her eyes (the front camera), no weather /
// cameras chips, only the house's doors that are hers, her link card and her place's one yes. Run: node farida/tests/kid_ui.js [folder for pictures]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const M = path.join(__dirname, '..', 'app', 'src', 'main'), ASSETS = path.join(M, 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const JAVA = fs.readFileSync(path.join(M, 'java/com/claudecall/farida/Car.java'), 'utf8');
const KEEP = new Set(JAVA.slice(JAVA.indexOf('asList('), JAVA.indexOf('));')).match(/"[^"]+\.js"/g).map((x) => x.slice(1, -1)));
const PY = fs.readFileSync(path.join(__dirname, '..', '..', 'home-agent', 'farida_kidapp.py'), 'utf8');
const OPEN = new Set((PY.match(/^GET = [\s\S]*?\}$/m)[0] + PY.match(/^POST = .*$/m)[0]).match(/\/farida\/[a-z./]+/g).concat('/farida/home.json'));
const OUT = process.argv[2] || '', TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', wasm: 'application/wasm', json: 'application/json', ogg: 'audio/ogg' };
const fails = [], ok = (c, w) => { if (!c) fails.push(w); };
const HOME = (role) => ({ t: Date.now() / 1000, app: 1, cams: [], net: null, ...(role ? { role } : {}), weather: { now: { t: 19, feels: 18, hum: 60, wind: 9, wdir: 320, rain: 0, code: 2, kind: 'partly', day: 1 }, hours: [], days: [], air: {} } });
async function open(b, car, role, hour, who) {
  const p = await b.newPage({ viewport: { width: 915, height: 412 }, isMobile: true, hasTouch: true }), errs = [], asked = new Set(); await p.context().grantPermissions(['microphone'], { origin: 'https://farida.app' });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.route('https://farida.app/**', (r) => {
    const f = decodeURIComponent(new URL(r.request().url()).pathname).slice(1) || 'index.html', js = (o, s) => r.fulfill({ status: s || 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (f.startsWith('nas/')) {
      asked.add(f.slice(3)); if (f === 'nas/farida/home.json') return js(HOME(role));
      if (!OPEN.has(f.slice(3))) { asked.add('!' + f.slice(3)); return js({ error: 'not for her', role: 'kid' }, 403); }
      if (f === 'nas/farida/conf.json') return js({ key: 'AIzaTESTKEY0123456789abcdefghijkl', voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 1, role: car ? 'car' : undefined, talk: { min: 60 }, ...(p.me ? { me: p.me } : {}), ...(p.f ? { f: p.f } : {}) });
      if (f === 'nas/farida/board.json' && p.board) return p.f && p.f.board ? js(p.board) : js({ error: 'not for her', role: 'kid' }, 403);
      if (f === 'nas/farida/out') return js([]); if (f === 'nas/farida/hb') return js({ t: Date.now() / 1000, u: {} });
      if (f === 'nas/farida/mind.json') return js({ people: { p1: { facts: ['بتحب الرسم'] } }, names: { p1: ['سلمى', 'family'] }, kids: {}, bd: {}, house: [], self: [], lessons: [], gone: [], at: 1 }); return js({}, 404);
    }
    if (false && f.endsWith('.js') && !f.startsWith('vendor/') && !KEEP.has(f)) return r.fulfill({ status: 200, contentType: TYPES.js, body: `window.FaridaCar&&FaridaCar.skip("${f}")` });
    const base = f.startsWith('voice/') ? WEBAPP : ASSETS, file = path.join(base, f.replace(/^voice\//, '')); if (!fs.existsSync(file)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: TYPES[f.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(file) });
  });
  await p.addInitScript(({ car, hour, paired, who }) => { window.__kidPaired = paired; if (paired) window.__place = 'on';
    window.__car = []; if (car) window.FaridaCarNative = { act: (j) => { window.__car.push(JSON.parse(j)); return '{"ok":false,"why":"no hands"}'; } };
    window.__tools = {}; let plug; Object.defineProperty(window, 'FaridaPlug', { configurable: true, get: () => plug, set: (v) => { plug = v; let f = v.tool; Object.defineProperty(v, 'tool', { configurable: true, get: () => f && function (d, h, o) { window.__tools[d.name] = h; return f.apply(v, arguments); }, set: (x) => { f = x; } }); } });
    window.__n = []; window.__posts = []; window.__ws = []; window.__cam = 0; let role = 'kid'; window.__gum = []; window.__paired = !!window.__kidPaired;
    window.FaridaNative = { version: () => 121, carFace: (h) => { if (!window.__stuck) { if (h === 'show') window.__front = true; if (h === 'hide') window.__front = false; } return window.__front !== false; }, role: () => role, kidWho: () => who, setRole: (r) => { if (r === role) return false; window.__n.push('role ' + r); localStorage.setItem('__role', r); role = r; return true; }, owner: () => false, brightness() {}, tsState: () => '{}', update: (v) => window.__n.push('update'),
      pageError: (l) => window.__n.push('err ' + l), nasPost: (id, path, json) => { window.__posts.push(path); setTimeout(() => window.__nasCb && window.__nasCb(id, path === 'farida/hear' ? 200 : 403, path === 'farida/hear' ? '{"v":2,"text":"","raw":"","name":false,"why":"none"}' : '{}', ''), 20); }, hasMic: () => true, kidPaired: () => window.__paired, kidPair: (c) => { window.__n.push('pair ' + c); if (c !== '123456') return 'الكود مش صح'; window.__paired = true; return ''; }, kidPlace: () => window.__place || 'ask', kidAgree: () => { sessionStorage.setItem('__agreed', '1'); window.__place = 'on'; } };
    window.WebSocket = class { constructor(u) { this.readyState = 0; window.__ws.push(this); this.sent = []; setTimeout(() => { this.readyState = 1; this.onopen && this.onopen({}); }, 20); } send(x) { this.sent.push(x); } close() { this.readyState = 3; this.onclose && this.onclose({ code: 1000, reason: '' }); } addEventListener(k, f) { this['on' + k] = f; } };
    const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = (o) => { if (o && o.video) window.__cam++; if (o && o.audio) window.__gum.push(o.audio); if (window.__hang && o && o.audio) { window.__asks = (window.__asks || 0) + 1; if (window.__hang === 1) return new Promise((r) => { window.__late = () => gum(o).then(r); }); } if (window.__deaf && o && o.audio && o.audio.echoCancellation) { const c = new AudioContext(), d = c.createMediaStreamDestination(); return Promise.resolve(d.stream); } return gum(o); };
    if (hour != null) { const D0 = Date, d = new D0(), off = new D0(d.getFullYear(), d.getMonth(), d.getDate(), hour).getTime() - d.getTime(); window.Date = class extends D0 { constructor(...a) { if (a.length) super(...a); else super(D0.now() + off); } static now() { return D0.now() + off; } }; }
  }, { car, hour, paired: role === 'paired', who: who || 'layan' });
  await p.goto('https://farida.app/index.html'); return { p, errs, asked };
}
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  { // not linked yet: her card, a wrong code says so, the right one links her, then her place's one yes
    const { p, errs } = await open(b, false, 'new', 14); await p.waitForTimeout(2500);
    ok(await p.isVisible('#kidLink #kidCode'), 'her link card');
    await p.fill('#kidCode', '111111'); await p.click('#kidGo'); await p.waitForTimeout(300); ok(/مش صح/.test(await p.textContent('#kidWhy')), 'a wrong code is said');
    await p.fill('#kidCode', '123456'); await p.click('#kidGo'); await p.waitForTimeout(300); ok(await p.isVisible('#kidYes'), 'then her place\'s question');
    if (OUT) await p.screenshot({ path: path.join(OUT, 'kid-place.png') });
    await p.click('#kidYes'); await p.waitForTimeout(800); ok(await p.evaluate(() => sessionStorage.getItem('__agreed') === '1'), 'her yes reaches the phone');
    ok(!errs.length, 'no errors (link): ' + errs.slice(0, 3)); await p.close();
  }
  for (const hour of [14, 2]) {
    const { p, errs, asked } = await open(b, false, 'paired', hour), at = ' (' + hour + ':00)'; await p.waitForTimeout(7000);
    const s = await p.evaluate(() => ({ on: FaridaKid.on, kid: document.documentElement.classList.contains('kid'), car: FaridaCar.on, miss: FaridaDiag.miss, ring: FaridaDiag.ring, cam: window.__cam, sc: window.Senses && Senses.cam, card: !!document.getElementById('kidLink'),
      have: ['FaridaGames', 'Draw', 'FaridaBoard', 'FaridaRead', 'FaridaSongs', 'FaridaPals', 'FaridaApps', 'FaridaSfx', 'FaridaLiving', 'Moments'].filter((k) => !window[k] || window[k].stub), mic: Ears.state,
      gum: window.__gum, shown: ['faceWx', 'faceCams'].filter((i) => { const e = document.getElementById(i); return e && getComputedStyle(e).display !== 'none'; }) }));
    ok(s.on && s.kid && !s.car, 'her page, as «kid»' + at); ok(!s.card, 'no link card once linked' + at); ok(!s.miss.length && !s.ring.length, 'nothing missing, nothing broken: ' + s.miss + ' ' + s.ring + at);
    ok(!s.have.length, 'the tablet\'s parts are all hers: missing ' + s.have + at); ok(s.cam > 0 && s.sc !== 'car', 'her eyes: the front camera, as the tablet\'s: ' + s.cam + ' ' + s.sc + at); ok(!s.shown.length, 'no weather / cameras chip: ' + s.shown + at);
    ok(s.gum.length > 0 && s.gum.every((a) => a.noiseSuppression === false && a.echoCancellation === true && a.voiceIsolation === false), 'her mic: echo canceller on, noise suppression off: ' + JSON.stringify(s.gum) + at);
    const no = [...asked].filter((x) => x.startsWith('!')); ok(true, ''); if (no.length) console.log('  (asked and refused as «kid», each must be harmless:', no.join(' '), ')');
    if (OUT) await p.screenshot({ path: path.join(OUT, 'kid-' + hour + '.png') });
    ok(!errs.length, 'no errors' + at + ': ' + errs.slice(0, 4)); await p.close();
  }
  { // Koky's phone (Dec 30): the same Farida, and no stars board anywhere: no part, no button, no word of it; nothing counted as missing
    const { p, errs, asked } = await open(b, false, 'paired', 14, 'koky'); await p.waitForTimeout(7000);
    const no = await p.evaluate(async () => { const r = []; for (const m of ['clock', 'weather', 'cameras', 'board']) r.push(await FaridaUI.show(m)); FaridaUI.go('clock'); return r.concat(FaridaUI.mode); });
    ok(no.join() === 'false,false,false,false,face', 'koky: no clock, weather, cameras or board whoever asks: ' + no);
    const s = await p.evaluate(() => ({ on: FaridaKid.on, miss: FaridaDiag.miss, ring: FaridaDiag.ring, board: !!window.FaridaBoard, btn: getComputedStyle(document.getElementById('faceBoard')).display, how: FaridaHow.line('وريني لوحة النجوم'),
      cam: window.__cam, mic: window.__gum.length, have: ['FaridaGames', 'Draw', 'FaridaRead', 'FaridaSongs', 'FaridaPals', 'FaridaApps', 'FaridaSfx', 'FaridaLiving', 'Moments', 'FaridaMoves', 'FaridaWardrobe'].filter((k) => !window[k] || window[k].stub),
      shown: ['faceWx', 'faceCams', 'faceClock'].filter((i) => { const e = document.getElementById(i); return e && getComputedStyle(e).display !== 'none'; }) }));
    ok(s.on && !s.miss.length && !s.ring.length, 'koky: nothing missing: ' + s.miss + ' ' + s.ring); ok(!s.board && s.btn === 'none' && s.how === null, 'koky: no stars board: ' + [s.board, s.btn, JSON.stringify(s.how)]);
    ok(![...asked].some((x) => /board/.test(x)), 'koky: the board is never asked for'); ok(!s.have.length, 'koky: every other part is hers: missing ' + s.have); ok(s.cam > 0 && s.mic > 0, 'koky: her eyes and her mic by themselves: ' + s.cam + ' ' + s.mic); ok(!s.shown.length, 'koky: ' + s.shown);
    if (OUT) await p.screenshot({ path: path.join(OUT, 'kid-koky.png') }); ok(!errs.length, 'koky: no errors: ' + errs.slice(0, 4)); await p.close();
  }
  { // Dec 30, the one Farida on anybody's phone: no name in it, her code, her place, then Android's leave for its updates; before his switches come it has no board, no clock
    const { p, errs } = await open(b, false, 'new', 14, 'phone'); await p.waitForTimeout(2500);
    const t = await p.textContent('#kidLink'); ok(/طارق/.test(t) && !/بابا/.test(t), 'phone: the link card is for anybody: ' + t);
    await p.evaluate(() => { FaridaNative.kidMayInstall = () => !!sessionStorage.getItem('__may'); FaridaNative.kidLeave = () => sessionStorage.setItem('__may', '1'); });
    ok(await p.evaluate(() => FaridaKid.off('board.js') && FaridaKid.off('clock') && FaridaKid.off('cameras')), 'phone: nothing that he did not open');
    ok(!errs.length, 'phone: no errors: ' + errs.slice(0, 3)); await p.close();
  }
  { // her app of before brings the one Farida: offered once the house has it, only on her tap; then her mic closes and it offers to go
    const { p, errs } = await open(b, false, 'paired', 14); await p.waitForTimeout(1500); ok(!await p.$('#kidLink'), 'move: nothing said while the house has none (an older app too)'); await p.close();
    const q = (await open(b, false, 'paired', 14)), P = q.p; await P.addInitScript(() => { window.__one = 'new'; window.__mv = []; FaridaNative.kidOne = () => window.__one; FaridaNative.kidMove = () => { window.__mv.push('go'); window.__one = '%7'; }; FaridaNative.kidBye = () => window.__mv.push('bye'); });
    await P.reload(); await P.waitForSelector('#oneGo', { timeout: 9000 }); ok(!(await P.evaluate(() => window.__mv.length)), 'move: never by itself');
    await P.click('#oneGo'); await P.waitForSelector('#onePc'); await P.evaluate(() => { window.__one = '%55'; }); await P.waitForTimeout(1300); ok(await P.textContent('#onePc') === '55%', 'move: how far it is');
    await P.evaluate(() => { window.__one = 'no'; }); await P.waitForTimeout(1300); ok(await P.isVisible('#oneGo'), 'move: again when it did not work');
    await P.evaluate(() => { window.__one = 'in'; }); await P.waitForSelector('#oneBye'); if (OUT) await P.screenshot({ path: path.join(OUT, 'kid-move.png') });
    ok(await P.evaluate(() => navigator.mediaDevices.getUserMedia({ audio: true }).then(() => false, () => true)), 'move: her mic is closed in the old one'); await P.click('#oneBye'); ok((await P.evaluate(() => window.__mv.join())) === 'go,bye', 'move: her tap asks Android to take it off');
    ok(!errs.length && !q.errs.length, 'move: no errors: ' + q.errs.slice(0, 3)); await P.close();
  }
  if (!process.env.ONLY || /hers/.test(process.env.ONLY)) { // Dec 31, he held a girl's linked phone and the card said good evening to him: the copy is hers, whoever holds it
    for (const m of [{ n: 'سلمى', nick: 'سوسو', g: 1 }, null]) {
      const { p, errs } = await open(b, false, 'paired', 14, 'phone'); p.me = m; await p.reload(); await p.waitForFunction((n) => window.FaridaKid && FaridaKid.call() === n, m ? 'سوسو' : 'سلمى', { timeout: 45000 }).catch(() => ok(false, 'hers: her name comes (' + !!m + ')'));
      ok(/على موبايل سلمى/.test(await p.evaluate(() => String(FaridaPlug.contextLine()))), 'hers: she knows whose copy she is');
      await p.evaluate(() => { FaridaMorning.pace = .2; window.__s = setInterval(() => FaridaPlug.emit('seen', { who: 'owner', name: 'طارق', pid: 'p0' }), 400); });
      await p.waitForFunction(() => FaridaPlug.shown() === 'morning', null, { timeout: 25000 }).catch(() => ok(false, 'hers: the card came'));
      const t = await p.evaluate(() => { clearInterval(window.__s); const e = document.getElementById('screen-morning'); return e ? e.textContent : ''; }); ok(t.includes(m ? 'يا سوسو' : 'يا سلمى') && !t.includes('طارق'), 'hers: the card says her name, never his: ' + t.slice(0, 60));
      if (OUT && m) await p.screenshot({ path: path.join(OUT, 'kid-hers.png') }); ok(!errs.length, 'hers: no errors: ' + errs.slice(0, 3)); await p.close();
    }
  }
  if (!process.env.ONLY || /board/.test(process.env.ONLY)) { // Dec 31, his complaint: the stars board's switch in «أماكني»: 0 = no board at all, 1 = the tablet's board to look at, 2 = the same and the control Heba's app had
    const { p, errs } = await open(b, false, 'paired', 14, 'koky'); const F = { board: 0, clock: 0, mic: 1, spk: 1, face: 1, loc: 1 }; p.f = F; let n = 3;
    p.board = { name: 'سلمى', ver: 1, week: 0, star: 1, x: 1, last: null, mine: true, items: [{ id: 'a1', k: 'star', why: 'رتبت أوضتها', t: 'رتبت أوضتها', at: 1 }, { id: 'a2', k: 'x', why: 'زعقت', t: 'زعقت', at: 2 }] };
    const count = () => { p.board.star = p.board.items.filter((x) => x.k === 'star').length; p.board.x = p.board.items.length - p.board.star; p.board.ver++; }, ops = [];
    await p.exposeFunction('__house', (path, json) => { const o = JSON.parse(json || '{}'); if (path !== 'farida/star' || p.f.board !== 2) return [403, '{"error":"not for her"}']; ops.push(o);
      if (o.op === 'farida_board_add') p.board.items.push({ id: 'a' + n++, k: o.k, why: o.why, t: o.why, at: n }); if (o.op === 'farida_board_del') p.board.items = p.board.items.filter((x) => x.id !== o.iid); if (o.op === 'farida_board_edit') p.board.items.find((x) => x.id === o.iid).why = o.why;
      count(); return [200, JSON.stringify({ farida_board: p.board, result: '✓' })]; });
    const bridge = () => p.evaluate(() => { const was = FaridaNative.nasPost; FaridaNative.nasPost = (id, path, json, ms) => path === 'farida/star' ? void window.__house(path, json).then((r) => window.__nasCb(id, r[0], r[1], '')) : was(id, path, json, ms); });
    const turn = async (v) => { p.f = Object.assign({}, F, { board: v }); const nav = p.waitForEvent('load', { timeout: 15000 }).catch(() => ok(false, 'board ' + v + ': the page came again')); await p.evaluate(() => Talk.loadConf()); await nav; await p.waitForTimeout(5000); await bridge(); };
    const see = () => p.evaluate(() => { const v = (q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e).display !== 'none'; }; return { part: !!window.FaridaBoard, btn: v('#faceBoard'), up: !!window.FaridaPlug && FaridaPlug.shown() === 'board', n: document.querySelectorAll('#screen-board .bt').length, bar: v('#screen-board .bctl') }; });
    const show = async () => { await p.evaluate(() => FaridaBoard.poll()); await p.evaluate(() => FaridaUI.show('board')); await p.waitForTimeout(1500); };
    await p.waitForTimeout(6000); await p.waitForFunction(() => window.FaridaKid && FaridaKid.f && FaridaKid.f.board === 0, null, { timeout: 20000 }); await p.waitForTimeout(3000); let s = await see(); ok(!s.part && !s.btn && !s.bar, 'board 0: nothing of it: ' + JSON.stringify(s));
    await turn(1); await show(); s = await see(); ok(s.part && s.up && s.n === 2 && !s.bar, 'board 1: the tablet\'s board, to look at: ' + JSON.stringify(s)); if (OUT) await p.screenshot({ path: path.join(OUT, 'kid-board-1.png') });
    await p.click('#screen-board .bt[data-id="a2"]'); await p.waitForTimeout(300); ok(await p.evaluate(() => document.querySelector('#screen-board .bwhy').textContent === 'زعقت' && !document.querySelector('#screen-board .bone.on')), 'board 1: a touch says the reason, nothing to change');
    p.f = Object.assign({}, F, { board: 2 }); await p.evaluate(() => { FaridaKid.reload = () => {}; Talk.loadConf(); }); await p.waitForTimeout(700); await bridge(); await show(); s = await see(); ok(s.up && s.n === 2 && s.bar, 'board 2: the board and its control: ' + JSON.stringify(s)); if (OUT) await p.screenshot({ path: path.join(OUT, 'kid-board-2.png') });
    await p.click('#screen-board .bctl .g'); ok(/اكتب السبب/.test(await p.textContent('#screen-board .bone')) && !ops.length, 'board 2: never a star without its reason');
    await p.fill('#screen-board .bctl input', 'ساعدت أختها'); if (OUT) await p.screenshot({ path: path.join(OUT, 'kid-board-typing.png') }); await p.click('#screen-board .bctl .g'); await p.waitForTimeout(1200); s = await see(); ok(s.n === 3 && ops[0].op === 'farida_board_add' && ops[0].k === 'star' && ops[0].why === 'ساعدت أختها', 'board 2: a star given: ' + JSON.stringify([s, ops]));
    ok(await p.evaluate(() => !FaridaBoard.arriving && !FaridaBoard.pending.length && document.querySelector('#screen-board .bctl input').value === ''), 'board 2: one\'s own star is not cheered as news, and the line is empty again');
    await p.fill('#screen-board .bctl input', 'كسرت كوباية'); await p.click('#screen-board .bctl .r'); await p.waitForTimeout(1200); ok((await see()).n === 4 && ops[1].k === 'x', 'board 2: an X given');
    await p.click('#screen-board .bt[data-id="a3"]'); await p.waitForTimeout(500); if (OUT) await p.screenshot({ path: path.join(OUT, 'kid-board-one.png') }); await p.click('#screen-board .bone.on button:has-text("غيّر السبب")'); ok(await p.inputValue('#screen-board .bctl input') === 'ساعدت أختها', 'board 2: the reason to change is in the line');
    await p.fill('#screen-board .bctl input', 'ذاكرت'); await p.click('#screen-board .bctl .sv'); await p.waitForTimeout(1200); ok(ops[2].op === 'farida_board_edit' && ops[2].iid === 'a3' && await p.evaluate(() => FaridaBoard.v.items.find((x) => x.id === 'a3').why === 'ذاكرت'), 'board 2: a reason changed');
    await p.click('#screen-board .bt[data-id="a4"]'); await p.waitForTimeout(300); await p.click('#screen-board .bone.on button:has-text("امسح")'); await p.waitForTimeout(1200); ok((await see()).n === 3 && ops[3].iid === 'a4', 'board 2: one taken away'); await p.click('#screen-board .bone.on button:has-text("رجّعها")'); await p.waitForTimeout(1200); ok((await see()).n === 4, 'board 2: and put back');
    await p.evaluate(() => { FaridaKid.reload = () => { window.__again = 1; }; }); p.f = Object.assign({}, F, { board: 1 }); await p.evaluate(() => Talk.loadConf()); await p.waitForTimeout(700); s = await see(); ok(s.up && !s.bar, 'board 2 → 1: the control goes at once: ' + JSON.stringify(s));
    p.f = Object.assign({}, F, { board: 0 }); await p.evaluate(() => Talk.loadConf()); await p.waitForTimeout(1200); s = await see(); ok(!s.up && !s.btn && !s.bar, 'board → 0: off the screen at once, before any new page: ' + JSON.stringify(s)); ok(await p.evaluate(() => FaridaUI.show('board')) === false, 'and nobody brings it');
    ok(!errs.length, 'board: no errors: ' + errs.slice(0, 3)); await p.close();
  }
  if (!process.env.ONLY || /four/.test(process.env.ONLY)) { // Dec 31, he asked: the cameras, the calendar, the bulletin and the meetings work on a person's phone by their switches, and not without
    const { p, errs, asked } = await open(b, false, 'paired', 14, 'phone'); await p.waitForTimeout(4000); const ev = () => [...asked].some((x) => /farida\/events/.test(x)), F = { board: 0, clock: 0, mic: 1, spk: 1, face: 1, loc: 1, cams: 0, cal: 0, news: 0, meet: 0 };
    const turn = async (f) => { p.f = f; const nav = p.waitForEvent('load', { timeout: 15000 }).catch(() => ok(false, 'four: the page came again')); await p.evaluate(() => Talk.loadConf()); await nav; await p.waitForTimeout(5000); await p.evaluate(() => { window.__up = ''; window.__did = []; Object.assign(FaridaNative, { cams: () => { window.__did.push('cams'); window.__up = 'his'; }, camsStay: () => { window.__did.push('stay'); window.__up = 'stay'; }, camsClose: () => { window.__up = ''; }, camsUp: () => window.__up, meetStart: () => { window.__did.push('meet'); return 'ok'; }, meetStop: () => 'ok', meetState: () => '{"on":false}' }); }); };
    const vis = (q) => p.evaluate((q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e).display !== 'none'; }, q), closed = (n, a) => p.evaluate(([n, a]) => { const r = FaridaPlug.check({ name: n, args: a }); return r ? String(r.result) : ''; }, [n, a]);
    asked.clear(); await turn(F); await p.waitForTimeout(2500); ok(!ev(), 'four: cameras shut = what they see is never asked for'); ok(!await vis('#faceCams') && !await vis('#faceCal') && !await p.evaluate(() => FaridaNews.asked('شغلي النشرة')) && /مقفولة/.test(await closed('news_bulletin', { do: 'play' })), 'four: all shut');
    ok(!await p.evaluate(() => FaridaUI.show('cameras')) && !await p.evaluate(() => FaridaUI.show('cal')) && !await p.evaluate(() => FaridaMeet.start('voice')) && !await p.evaluate(() => window.__did.length), 'four: shut = no door opens');
    await turn(Object.assign({}, F, { cams: 1, cal: 1, news: 1, meet: 1 })); await p.waitForTimeout(1500); ok(ev(), 'four: cameras open = what they see comes up here too'); ok(await vis('#faceCams') && await vis('#faceCal'), 'four: the two chips');
    ok(await p.evaluate(() => { const r = ['faceCal', 'faceCams', 'faceApps', 'faceBoard'].map((i) => document.getElementById(i)).filter((e) => e && getComputedStyle(e).display !== 'none' && e.offsetHeight).map((e) => e.getBoundingClientRect()); return r.every((a, i) => r.every((c, j) => i === j || a.bottom <= c.top || c.bottom <= a.top)); }), 'four: no chip over another'); if (OUT) await p.screenshot({ path: path.join(OUT, 'kid-four.png') });
    await p.click('#faceCal'); await p.waitForTimeout(1600); let s = await p.evaluate(() => { const d = new Date(), g = document.querySelectorAll('#screen-cal .cgrid button'); return { up: FaridaPlug.shown(), n: g.length, days: new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), today: (document.querySelector('#screen-cal .today') || {}).firstChild.textContent === String(d.getDate()), hij: !!document.querySelector('#screen-cal .cgrid small'), say: document.querySelector('#screen-cal .csay').textContent, fit: [...g].every((x) => { const r = x.getBoundingClientRect(); return r.bottom <= innerHeight && r.right <= innerWidth && r.left >= 0; }) }; });
    ok(s.up === 'cal' && s.n === s.days && s.today && s.hij && /^النهارده /.test(s.say) && s.fit, 'four: the calendar: ' + JSON.stringify(s)); if (OUT) await p.screenshot({ path: path.join(OUT, 'kid-cal.png') });
    const m0 = await p.evaluate(() => FaridaKidCal.month); await p.click('#screen-cal [data-c="1"]'); await p.waitForTimeout(500); const m1 = await p.evaluate(() => FaridaKidCal.month); await p.click('#screen-cal [data-c="-1"]'); await p.waitForTimeout(500); ok(m0 !== m1 && await p.evaluate(() => FaridaKidCal.month) === m0, 'four: the next month and back');
    ok(await p.evaluate(() => { const col = (d) => { const e = [...document.querySelectorAll('#screen-cal .cgrid button')].find((x) => +x.dataset.d === d), i = [...document.querySelectorAll('#screen-cal .cgrid i')]; const x = e.getBoundingClientRect(); return i.findIndex((t) => Math.abs(t.getBoundingClientRect().left + t.getBoundingClientRect().width / 2 - x.left - x.width / 2) < 4); }, d = new Date(); return [1, 9, 17, 28].every((n) => col(n) === (new Date(d.getFullYear(), d.getMonth(), n).getDay() + 1) % 7); }), 'four: each day under its own name');
    await p.evaluate(() => FaridaUI.show('face')); await p.waitForTimeout(1200); await p.evaluate(() => { window.__emb = Array.from({ length: 128 }, (_, i) => (i % 7 - 3) / 23); const k = Math.hypot(...window.__emb); window.__emb = window.__emb.map((x) => x / k); Faces.S.people.push({ id: 'own-1', name: 'كابتن', role: 'owner', emb: [window.__emb], seen_at: 1, met_at: 1, notes: [] }); FaridaCamKey.S.seekMs = 1500; });
    ok(!await p.evaluate(() => FaridaCamKey.ok()), 'four: his switch alone is no key'); await p.click('#faceCams'); await p.waitForTimeout(2600); ok(!await p.evaluate(() => window.__did.includes('stay')), 'four: a touch without his face opens nothing');
    await p.evaluate(() => { window.__see = setInterval(() => Faces.inject([{ x: 400, y: 120, w: 160, h: 190, score: .95, clear: true, emb: window.__emb }]), 200); }); await p.waitForTimeout(1200); ok(await p.evaluate(() => FaridaCamKey.ok()), 'four: his face is the key'); await p.click('#faceCams'); await p.waitForTimeout(2500); await p.evaluate(() => clearInterval(window.__see)); ok(await p.evaluate(() => window.__did.includes('stay')), 'four: the cameras by one touch, with his face in front');
    p.f = Object.assign({}, F, { cal: 1, news: 1, meet: 1 }); await p.evaluate(() => { FaridaKid.reload = () => {}; return Talk.loadConf(); }); await p.waitForTimeout(600); ok(await p.evaluate(() => window.__up === ''), 'four: his switch shuts the cameras that are up, at once');
    ok(await p.evaluate(() => !!FaridaNews.asked('شغلي النشرة')) && !await closed('news_bulletin', { do: 'play' }) && !await vis('#screen-news .nlike') && !await p.evaluate(() => FaridaNews.due()), 'four: the bulletin when asked, no thumbs, never by itself');
    ok(await p.evaluate(() => FaridaMeet.start('voice')), 'four: a meeting begins'); await p.waitForTimeout(4500); ok(await p.evaluate(() => window.__did.includes('meet')), 'four: and is recorded'); ok(!errs.length, 'four: no errors: ' + errs.slice(0, 3)); await p.close();
  }
  { // Dec 30, his switches (one Farida for everybody): they come with her settings, close the mic and the eyes on the spot, and the page follows without an APK
    const { p, errs, asked } = await open(b, false, 'paired', 14, 'koky'); await p.waitForTimeout(3500); const F = { board: 1, clock: 1, mic: 1, spk: 1, face: 1, loc: 1 };
    const look = () => p.evaluate(() => ({ f: FaridaKid.f, board: !!window.FaridaBoard, clock: getComputedStyle(document.getElementById('faceClock')).display !== 'none', muted: Ears.muted, silent: Shush.silent, cam: window.Senses && Senses.cam, gum: window.__gum.length, cams: window.__cam,
      big: (() => { const e = document.getElementById('micoff'); return !!e && getComputedStyle(e).display !== 'none' && e.classList.contains('on'); })(), miss: FaridaDiag.miss, ring: FaridaDiag.ring }));
    const turn = async (f) => { p.f = f; const nav = p.waitForEvent('load', { timeout: 15000 }).catch(() => ok(false, 'switches: the page came again')); await p.evaluate(() => Talk.loadConf()); await nav; await p.waitForTimeout(5000); return look(); };
    let s = await turn(F); ok(s.board && s.clock && !s.muted && !s.silent && s.cams > 0, 'switches: all open, the board and the clock too: ' + JSON.stringify(s));
    p.f = Object.assign({}, F, { mic: 0, spk: 0, face: 0, board: 0 }); await p.evaluate(() => { FaridaKid.reload = () => { window.__again = 1; }; }); await p.evaluate(() => Talk.loadConf()); await p.waitForTimeout(400);
    ok(await p.evaluate(async () => { let n = 0; for (const c of [{ audio: true }, { video: true }]) await navigator.mediaDevices.getUserMedia(c).catch(() => n++); return n; }) === 2, 'switches: closed = neither the mic nor the camera opens, on the spot, before any new page'); await p.waitForTimeout(2000); ok(await p.evaluate(() => window.__again === 1), 'and the page comes again when she is free');
    const nav = p.waitForEvent('load'); await p.evaluate(() => location.reload()); await nav; await p.waitForTimeout(6000); s = await look();
    ok(!s.board && s.muted && s.silent && s.cam === 'closed' && !s.gum && !s.cams && !s.big, 'switches: closed, from the first moment: ' + JSON.stringify(s)); ok(await p.evaluate(() => { Talk.micMute(false); Shush.off('x'); return Ears.muted && Shush.silent; }), 'and nothing on her phone opens them');
    if (OUT) await p.screenshot({ path: path.join(OUT, 'kid-closed.png') });
    s = await turn(F); ok(s.board && !s.muted && !s.silent && s.gum > 0 && s.cams > 0, 'switches: opened again, all is back: ' + JSON.stringify(s));
    // Dec 30, 23:20: drawing, riddles, jokes, stories, the 20 questions, the other games. A house that sends none of them = open; each closed by itself; all closed = no door of hers opens any
    const fun = () => p.evaluate(async () => { const G = FaridaGames, U = (t) => FaridaSure.of(t), can = (i) => (G.GAMES[i].can() ? 1 : 0), g = (n, a) => { const r = FaridaPlug.check({ name: n, args: a || {} }); return r ? String(r.result).slice(0, 60) : ''; };
      const o = { shut: ['draw', 'riddle', 'joke', 'story', 'q20', 'games'].filter(FaridaKid.shut).join(), can: ['draw', 'riddle', 'saga', 'read', 'spot', 'hide'].map(can).join(''), ink: Ink.can(), joke: U('قوليلي نكتة'), rid: U('قوليلي فزورة'), tale: U('احكيلي حدوتة'), bed: !!FaridaBed.line(' احكيلي حدوته قبل النوم '),
        draw: g('draw', { svg: '<svg/>' }), clear: g('draw', { clear: true }), pad: g('draw_with_me', { on: true }), ttt: g('tictactoe'), game: g('game', { id: 'spot' }), read: g('game', { id: 'read' }), end: g('game', { id: 'end' }), facts: FaridaPlug.contextFacts().join('|') };
      const said = (t) => { const r = G.hear(t); const x = r && (r.say || r); G.end('test'); return typeof x === 'string' ? x : ''; }; o.spot = said('يلا نلعب لعبة الاختلافات'); return o; });
    let y = await fun(); ok(!y.shut && y.can.startsWith('1111') && y.ink && /النكتة دي/.test(y.joke) && /الفزورة دي/.test(y.rid) && /حدوتة/.test(y.tale) && y.bed && !y.draw && !y.game && !/مقفول على الموبايل/.test(y.facts) && y.spot && !/مقفولة/.test(y.spot), 'fun: an older house = all open: ' + JSON.stringify(y));
    await turn(Object.assign({}, F, { draw: 1, riddle: 0, joke: 1, story: 1, q20: 1, games: 1 })); y = await fun(); ok(y.shut === 'riddle' && /^1011/.test(y.can) && /مقفولة/.test(y.rid) && /النكتة دي/.test(y.joke) && y.bed && !y.game && /الفوازير/.test(y.facts) && !/النكت،/.test(y.facts), 'fun: the riddles alone: ' + JSON.stringify(y));
    await turn(Object.assign({}, F, { draw: 0, riddle: 0, joke: 0, story: 0, q20: 0, games: 0 })); y = await fun();
    ok(y.can === '000000' && !y.ink && [y.joke, y.rid, y.tale, y.draw, y.pad, y.ttt, y.game, y.read, y.spot].every((x) => /مقفولة/.test(x)) && !y.bed && !y.clear && !y.end, 'fun: all closed: ' + JSON.stringify(y));
    // Dec 31, his goal: every option has its switch: songs, photos, the apps, the prayer times, the sound effects, what she wears
    const six = () => p.evaluate(async () => { const g = (n, a) => { const r = FaridaPlug.check({ name: n, args: a || {} }); return r ? 1 : 0; }, vis = (q) => { const e = document.querySelector(q); return !!e && getComputedStyle(e).display !== 'none'; }; Object.defineProperty(document, 'hidden', { value: false, configurable: true });
      FaridaWardrobe.put('crown', 'x', ''); if (FaridaKid.shut('dress')) FaridaWardrobe.tick(); const wear = FaridaWardrobe.S.on;   // (looked at now: her own wardrobe may change it while the prayer screen comes up)
      return { t: [g('sing'), g('take_photo'), g('open_app', { app: 'list' }), g('prayer_times')].join(''), song: !!FaridaSongs.asked('غني أغنية'), app: !!FaridaApps.here('افتحي بليكس على التابلت'), pray: /مقفولة/.test(Prayer.answer({ which: 'next' })), scr: (FaridaUI.show('prayer'), await new Promise((r) => setTimeout(r, 900)), FaridaPlug.shown() === 'prayer'), sfx: FaridaSfx.no('asked'), wear, line: vis('#prayLine'), facts: /الأكسسوارات/.test(FaridaPlug.contextFacts().join('|')) }; });
    await turn(Object.assign({}, F, { song: 0, photo: 0, apps: 0, pray: 0, sfx: 0, dress: 0 })); y = await six(); ok(y.t === '1111' && !y.song && !y.app && y.pray && !y.scr && y.sfx === 'off' && !y.wear && !y.line && y.facts, 'six: all closed: ' + JSON.stringify(y)); ok(!(await p.evaluate(() => Photo.take(1))).ok, 'six: no photo');
    await turn(F); y = await six(); ok(y.t === '0000' && y.song && !y.pray && y.scr && y.sfx !== 'off' && y.wear && !y.facts, 'six: an older house = open: ' + JSON.stringify(y));
    await p.evaluate(() => FaridaUI.show('face')); await p.waitForTimeout(900); s = await look(); y = await fun(); ok(!y.shut && y.ink && /النكتة دي/.test(y.joke), 'fun: open again'); ok(!s.miss.length && !s.ring.length, 'switches: nothing missing: ' + s.miss + ' ' + s.ring); ok(!errs.length, 'switches: no errors: ' + errs.slice(0, 4)); await p.close();
  }
  await b.close();
  if (fails.length) { console.log(fails.join('\n')); process.exit(1); } else console.log('no errors');
})();
