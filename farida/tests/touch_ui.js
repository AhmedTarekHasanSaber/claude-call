// Night 1 (Dec 21, the owner's ask «ركز علي التفاعل علي الشاشه»): more touches on her full face, looks only (no new
// sound): a poke in one eye shuts that eye (three in 10 s: cross a moment), his palm over her = peekaboo (eyes shut while
// it stays, «بخ!» when it goes), two fingers spread = awe / pinched = squint, a finger circling her = dizzy. A palm or
// two fingers are never her «silent» double tap. Heartbeat `tch` = head/tickle/knock/eye/peek/pinch/spin.
// Run: node farida/tests/touch_ui.js   (also run by page_ui.js; prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const PICS = path.join(__dirname, 'hands');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', jpg: 'image/jpeg' };
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };
let TUNE = null;   // his phone's switches as the NAS gives them: she reads them again every 20 s, so a step that sets one says it here too

async function open(b, ctx, query, google) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const u = new URL(route.request().url()), p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      const q = p.slice(4);
      if (q === 'farida/people') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      if (q === 'farida/conf.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ key: 'test-key-not-real-0000', voice: 'Kore', lang: 'ar', call: '', v: 1, tune: TUNE }) });
      if (q === 'farida/out') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      if (q === 'farida/home.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ t: Date.now() / 1000, app: 1 }) });
      return route.fulfill({ status: 404, body: '{}' });
    }
    let base = ASSETS, f;
    if (p.startsWith('voice/')) { base = WEBAPP; f = path.join(base, p.slice(6)); }
    else if (p.startsWith('testpics/')) { base = PICS; f = path.join(base, p.slice(9)); }
    else f = path.join(base, p);
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript(() => {
    window.__nat = []; window.__osc = 0; window.__ctx = 0;
    window.FaridaNative = { version: () => 3, cams: () => {}, update: () => {}, owner: () => false, brightness: () => {}, log: () => {},
      audioMode: () => {}, silent: (on) => window.__nat.push('silent ' + on), nasPost: () => {} };
    const AC = window.AudioContext;   // every sound she makes goes through a context's oscillator: count them
    if (AC) { const co = AC.prototype.createOscillator; AC.prototype.createOscillator = function () { window.__osc++; return co.apply(this, arguments); }; }
    window.WebSocket = class { constructor() { this.readyState = 0; } send() {} close() { this.readyState = 3; } };
  });
  if (google) await page.addInitScript(require('./fake_live.js'));   // the made-up Google, for a real talk
  // &day: by night (23:00-06:00 on the clock of the machine) a talk that ends puts her to sleep, and these are her waking touches
  await page.goto('https://farida.app/index.html' + (query || '?noears&nofaces') + '&day');
  return { page, errs };
}


(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true });
  const { page, errs } = await open(b, ctx);
  await page.waitForFunction(() => window.Face && Face.eyes && Face.eyes() && Face.eyes().length === 2, null, { timeout: 20000 });
  await page.waitForTimeout(3500);   // her wake-up look is over
  await page.evaluate(() => {
    Face.full = true;
    const cv = document.getElementById('face');
    window.__pt = (type, id, x, y, w) => cv.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, pointerType: 'touch', width: w || 10, height: w || 10, bubbles: true, isPrimary: id === 1 }));
    window.__tap = (x, y) => { __pt('pointerdown', 1, x, y); __pt('pointerup', 1, x, y); };
  });
  const wait = (ms) => page.waitForTimeout(ms);
  // 1. a poke in the screen-left eye
  const eye = await page.evaluate(() => Face.eyes().find((e) => e.side < 0));
  await page.evaluate(([x, y]) => __tap(x, y), [eye.x, eye.y]);
  await wait(450);
  const p1 = await page.evaluate(() => ({ ex: Face.expression, c: Object.assign({}, Face.counts) }));
  check(p1.ex === 'ouchL' && p1.c.eye === 1, '1: a poke in her left eye shuts that eye: ' + JSON.stringify(p1));
  // 2. three pokes in 10 s: cross a moment
  for (let i = 0; i < 2; i++) { await wait(1200); await page.evaluate(([x, y]) => __tap(x, y), [eye.x, eye.y]); }
  await wait(1500);
  const p2 = await page.evaluate(() => Face.expression);
  check(p2 === 'angry', '2: three pokes = cross: ' + p2);
  await wait(2500);
  // 3. a tap away from her eyes (the middle) is still the old happy tap, not a poke
  await page.evaluate(() => __tap(640, 760));
  await wait(450);
  const p3 = await page.evaluate(() => ({ ex: Face.expression, eye: Face.counts.eye }));
  check(['happy', 'joy', 'pleased', 'wink'].includes(p3.ex) && p3.eye === 3, '3: a tap off her eyes is the old tap: ' + JSON.stringify(p3));
  // that tap also calls her (a talk). No Google here: left to try, it fails half a minute or more later, and a talk over
  // with nobody in front puts her to sleep in the middle of whatever step that is. It ends here, and she stays awake
  await page.evaluate(() => { Talk.close('test'); if (Talk.asleep) Talk.wakeUp('test'); });
  // 4. peekaboo: three fingers (a palm) on her, then off; never her «silent» double tap
  await wait(2000);
  await page.evaluate(() => { __pt('pointerdown', 11, 500, 300); __pt('pointerdown', 12, 640, 320); __pt('pointerdown', 13, 780, 300); });
  await wait(600);
  const p4 = await page.evaluate(() => ({ t: Face.touches(), open: Face.debug().f.open }));
  await wait(2200);   // held past one refresh of the shut lids
  const p4b = await page.evaluate(() => Face.debug().f.open);
  await page.evaluate(() => { __pt('pointerup', 11, 500, 300); __pt('pointerup', 12, 640, 320); __pt('pointerup', 13, 780, 300); });
  await wait(300);
  const p5 = await page.evaluate(() => ({ ex: Face.expression, peek: Face.counts.peek, silent: !!(window.Shush && Shush.silent) }));
  check(p4.t.peek && p4.open[0] < .15 && p4b[0] < .15, '4: her eyes shut under his palm: ' + JSON.stringify([p4, p4b]));
  check(p5.ex === 'surprised' && p5.peek === 1 && !p5.silent, '5: the palm away = «بخ!», not silent: ' + JSON.stringify(p5));
  await wait(1200);
  const p6 = await page.evaluate(() => Face.expression);
  check(p6 === 'joy', '6: then joy: ' + p6);
  // 7. a wide single touch (the flat of his hand) is a peekaboo too
  await wait(1500);
  await page.evaluate(() => __pt('pointerdown', 21, 640, 400, 120)); await wait(300);
  await page.evaluate(() => __pt('pointerup', 21, 640, 400, 120)); await wait(200);
  const p7 = await page.evaluate(() => ({ peek: Face.counts.peek, silent: !!(window.Shush && Shush.silent) }));
  check(p7.peek === 2 && !p7.silent, '7: the flat of his hand = peekaboo: ' + JSON.stringify(p7));
  // 8. two fingers spread apart = awe; pinched together = squint
  await wait(2500);
  await page.evaluate(() => { __pt('pointerdown', 31, 600, 400); __pt('pointerdown', 32, 680, 400); __pt('pointermove', 31, 450, 400); __pt('pointermove', 32, 830, 400); });
  const p8 = await page.evaluate(() => Face.expression);
  await page.evaluate(() => { __pt('pointerup', 31, 450, 400); __pt('pointerup', 32, 830, 400); });
  await wait(2000);
  await page.evaluate(() => { __pt('pointerdown', 41, 400, 400); __pt('pointerdown', 42, 880, 400); __pt('pointermove', 41, 600, 400); __pt('pointermove', 42, 680, 400); });
  const p9 = await page.evaluate(() => ({ ex: Face.expression, n: Face.counts.pinch, silent: !!(window.Shush && Shush.silent) }));
  await page.evaluate(() => { __pt('pointerup', 41, 600, 400); __pt('pointerup', 42, 680, 400); });
  check(p8 === 'awe' && p9.ex === 'squint' && p9.n === 2 && !p9.silent, '8: spread = awe, pinch = squint: ' + JSON.stringify([p8, p9]));
  // (24.68: a drawing wakes: living_ui.js. From here on with that switched off: her own answers to a finger, and the way that stays when nothing of a
  // drawing wakes: still lines, her answer, smoke)
  await page.evaluate(() => { FaridaLiving.clear(); FaridaLiving.rise = null; });
  // 9. a finger going round her twice = dizzy
  await wait(2000);
  await page.evaluate(() => {
    const e = Face.eyes()[0], cy = e.y, R = 260;
    __pt('pointerdown', 51, 640 + R, cy);
    for (let a = 0; a <= Math.PI * 4; a += Math.PI / 12) __pt('pointermove', 51, 640 + R * Math.cos(a), cy + R * Math.sin(a));
    __pt('pointerup', 51, 640 + R, cy);
  });
  const p10 = await page.evaluate(() => ({ ex: Face.expression, n: Face.counts.spin }));
  check(p10.ex === 'dizzy' && p10.n === 1, '9: round and round = dizzy: ' + JSON.stringify(p10));
  // 11. night 1: a heart drawn with his finger on her face = love; a star = awe; a pat stroke stays a pat
  await wait(3000);
  const drawn = async (name, scale) => page.evaluate(([name, scale]) => {
    const raw = Shapes._raw[name], pts = [];
    for (let i = 1; i < raw.length; i++) for (let k = 0; k < 6; k++) pts.push([raw[i - 1][0] + (raw[i][0] - raw[i - 1][0]) * k / 6, raw[i - 1][1] + (raw[i][1] - raw[i - 1][1]) * k / 6]);
    const P = pts.map(([x, y]) => [640 + x * scale, 400 + y * scale]);
    __pt('pointerdown', 61, P[0][0], P[0][1]); for (const [x, y] of P) __pt('pointermove', 61, x, y); __pt('pointerup', 61, P[P.length - 1][0], P[P.length - 1][1]);
    return { ex: Face.expression, d: Face.counts.draw, last: Face.lastShape };
  }, [name, scale]);
  const h1 = await drawn('heart', 14);
  await wait(3200);
  const h2 = await drawn('star', 2.4);
  check(h1.ex === 'love' && h1.last === 'heart' && h2.ex === 'awe' && h2.d === 2, '11: a heart = love, a star = awe: ' + JSON.stringify([h1, h2]));
  await wait(3000);
  const pt = await page.evaluate(() => { const c0 = Face.counts.draw; __pt('pointerdown', 71, 400, 400); for (let i = 0; i < 6; i++) { __pt('pointermove', 71, 800, 404); __pt('pointermove', 71, 400, 398); } __pt('pointerup', 71, 400, 400); return { ex: Face.expression, d: Face.counts.draw - c0 }; });
  check(pt.d === 0 && pt.ex === 'pleased', '11: a pat back and forth stays a pat: ' + JSON.stringify(pt));
  // 13. night 1: a drawing during an open talk: she is told to say a word about it; with no talk open she is told nothing
  await wait(3200);
  const tk = await page.evaluate(() => {
    const said = [], S = Talk.S, was = { state: S.state, live: S.live, gated: S.gated };
    S.state = 'open'; S.gated = false; S.live = { closed: false, sayWhenFree: (t, k) => said.push(k + ':' + t) };
    const raw = Shapes._raw.heart, P = [];
    for (let i = 1; i < raw.length; i++) for (let k = 0; k < 6; k++) P.push([640 + 14 * (raw[i - 1][0] + (raw[i][0] - raw[i - 1][0]) * k / 6), 400 + 14 * (raw[i - 1][1] + (raw[i][1] - raw[i - 1][1]) * k / 6)]);
    __pt('pointerdown', 91, P[0][0], P[0][1]); for (const [x, y] of P) __pt('pointermove', 91, x, y); __pt('pointerup', 91, P[P.length - 1][0], P[P.length - 1][1]);
    const open = said.slice();
    S.state = 'idle'; S.live = null;
    __pt('pointerdown', 92, P[0][0], P[0][1]); for (const [x, y] of P) __pt('pointermove', 92, x, y); __pt('pointerup', 92, P[P.length - 1][0], P[P.length - 1][1]);
    Object.assign(S, was);
    return { open, after: said.length, ex: Face.expression, sil: !!(window.Shush && Shush.silent), st: S.state, aw: S.awake };
  });
  check(tk.open.length === 1 && /^drawn:/.test(tk.open[0]) && /قلب/.test(tk.open[0]) && tk.after === 1, '13: a drawing in an open talk is told to her, never without one: ' + JSON.stringify(tk));
  // 14. review: a quick palm (one wide touch) is peekaboo, never a tap that opens a talk («أيوه؟» at night)
  await wait(3200);
  const pa = await page.evaluate(async () => {
    const S = Talk.S, st0 = S.state; S.state = 'idle';
    __pt('pointerdown', 1, 640, 400, 120); __pt('pointerup', 1, 640, 400, 120);
    await new Promise((ok) => setTimeout(ok, 600));
    const r = { st: S.state }; S.state = st0; return r;
  });
  check(pa.st === 'idle', '14: a quick palm never opens a talk: ' + JSON.stringify(pa));
  // 15. night 1: a song in the room (beat.js): after 4 s of a steady beat she dances (eyes bob on it, no sound); speech
  // does not; his phone's switch «ترقص لما تسمع أغنية» off stops her
  await wait(1500);
  const bt = await page.evaluate(async () => {
    const S = Talk.S, st0 = S.state; S.state = 'idle';
    const feed = (gen, secs) => { for (let i = 0; i < secs * Beat.FPS; i++) Beat._c.push(gen(i / Beat.FPS)); };
    let seed = 5; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const talk = () => { let next = 0, until = 0, amp = 0; return (t) => { if (t >= next) { next = t + .14 + rnd() * .2; until = t + .08 + rnd() * .1; amp = .1 + rnd() * .3; } return (t < until ? amp : 0) + .01 + .01 * rnd(); }; };
    const ev = () => { Ears.n = (Ears.n || 0) + 50; Beat._every(); };
    const sp = talk(); ev(); feed(sp, 9); for (let k = 0; k < 6; k++) { feed(sp, 1); ev(); }
    const afterTalk = Beat.on;
    const song = (t) => { const ph = t % .5; return .05 + .5 * Math.exp(-ph * 18) + .02 * rnd(); };
    feed(song, 9); for (let k = 0; k < 6; k++) { feed(song, 1); ev(); }
    const on = Beat.on, bpm = Beat.bpm, n = Beat.n;
    await new Promise((ok) => setTimeout(ok, 1300));
    const bobbing = Beat.on;
    Talk.applyTune({ dance: false }); const off = Beat.on; Talk.applyTune({ dance: true });
    S.state = st0;
    return { afterTalk, on, bpm, n, bobbing, off };
  });
  check(!bt.afterTalk && bt.on && Math.abs(bt.bpm - 120) <= 4 && bt.n === 1 && bt.bobbing && !bt.off, '15: a song = she dances, talk does not, the switch stops her: ' + JSON.stringify(bt));
  // 16. night 1: he turns his head to his right and holds it: she glances to the screen's right (gaze.js), then back
  await wait(1500);
  const gz = await page.evaluate(async () => {
    const face = (yaw) => [270, 200, 330, 200, 300 + yaw * 60, 230, 278, 255, 322, 255], t = Date.now();
    [-.4, -.42, -.38, -.4].forEach((y, i) => Gaze.feed({ tid: 77, lm: face(y), now: t + i * 400 }));
    const r = { n: Gaze.n, last: Gaze.last, ex: Face.expression };
    Gaze.feed({ tid: 77, lm: face(0), now: t + 2000 });
    return r;
  });
  check(gz.n === 1 && gz.last === 'right' && gz.ex === 'curious', '16: a held turn of his head = she looks that way: ' + JSON.stringify(gz));
  // 16b. cycle 25: he leans his head to one side and holds it: she leans hers, a mirror (Face.lean), straight after
  await wait(600);
  const ln = await page.evaluate(async () => {
    const face = (r) => { const c = Math.cos(r), s = Math.sin(r); return [[-30, 0], [30, 0], [0, 30], [-22, 55], [22, 55]].flatMap(([x, y]) => [300 + x * c - y * s, 200 + x * s + y * c]); };
    const t = Date.now(); GazeCore.tlast = -1e9;
    [.4, .42, .4, .41].forEach((r, i) => Gaze.feed({ tid: 78, lm: face(r), now: t + i * 400 }));
    await new Promise((ok) => setTimeout(ok, 900)); const mid = Face.leaning;
    Gaze.feed({ tid: 78, lm: face(0), now: t + 2000 });
    await new Promise((ok) => setTimeout(ok, 1500));
    for (let i = 0; i < 40 && Math.abs(Face.leaning) >= .03; i++) await new Promise((ok) => setTimeout(ok, 100));
    return { tilts: Gaze.tilts, mid: +mid.toFixed(3), after: +Face.leaning.toFixed(3) };
  });
  check(ln.tilts === 1 && ln.mid < -.15 && Math.abs(ln.after) < .03, '16b: his head leans, hers leans the mirror way, then straight: ' + JSON.stringify(ln));
  // 16c. cycle 27: his phone's «تقلّدك» off = no glance, no lean
  const mo = await page.evaluate(async () => {
    const face = (r, y = 0) => { const c = Math.cos(r), s = Math.sin(r); return [[-30, 0], [30, 0], [y * 60, 30], [-22, 55], [22, 55]].flatMap(([x, yy]) => [300 + x * c - yy * s, 200 + x * s + yy * c]); };
    Talk.applyTune({ mirror: false }); const t = Date.now(); GazeCore.tlast = -1e9; GazeCore.last = -1e9; const t0 = Gaze.tilts, g0 = Gaze.n;
    [.4, .42, .4, .41].forEach((r, i) => Gaze.feed({ tid: 79, lm: face(r), now: t + i * 400 }));
    [-.4, -.4, -.4, -.4].forEach((y, i) => Gaze.feed({ tid: 80, lm: face(0, y), now: t + 2000 + i * 400 }));
    const r = { on: Gaze.on, tilts: Gaze.tilts - t0, glances: Gaze.n - g0 };
    Talk.applyTune({ mirror: true }); r.back = Gaze.on; return r;
  });
  check(!mo.on && mo.tilts === 0 && mo.glances === 0 && mo.back, '16c: «تقلّدك» off: no glance, no lean: ' + JSON.stringify(mo));
  // 16d. cycle 31: one palm held up: her eyes follow it (the image's left = the screen's right); two palms: nothing
  const fo = await page.evaluate(() => {
    const t = Date.now(), seen = []; const L = Face.look; Face.look = (x, y) => { seen.push([+x.toFixed(2), +y.toFixed(2)]); };
    [0, 1, 2, 3].forEach((i) => Gaze.palms([{ x: .2, y: .5, s: .15 }], t + i * 260));
    const two = seen.length; Gaze.palms([{ x: .2, y: .5, s: .15 }, { x: .8, y: .5, s: .15 }], t + 1200);
    Gaze.palms([{ x: .8, y: .7, s: .15 }], t + 1400);
    Face.look = L; return { seen, n: Gaze.follows, two };
  });
  check(fo.two === 2 && fo.seen[0][0] > .5 && fo.seen.length === 2 && fo.n >= 1, '16d: her eyes follow one palm: ' + JSON.stringify(fo));
  // 16e. cycle 34: the tablet held tilted: her eyes slide to the lower side; upright on her stand: nothing
  const tf = await page.evaluate(() => {
    const seen = [], L = Face.look; Face.look = (x, y) => { seen.push(+x.toFixed(2)); };
    let t = performance.now(); for (let i = 0; i < 20; i++) Face._tiltFeel({ x: 0, y: 9.8, z: .3 }, t + i * 50);   // upright
    const upright = seen.length;
    t += 2000; for (let i = 0; i < 25; i++) Face._tiltFeel({ x: 5, y: 8.4, z: .3 }, t + i * 50);   // right side up
    Face.look = L; return { upright, n: seen.length, last: seen[seen.length - 1], tilted: Face.tilted };
  });
  check(tf.upright === 0 && tf.n > 3 && tf.last < -.4 && tf.tilted >= 1, '16e: held tilted, her eyes fall to the low side: ' + JSON.stringify(tf));
  // 17. night 1: rock / paper / scissors (rps.js): the words count down, his hand is read, her pick, who won
  await wait(1500);
  const rp = await page.evaluate(async () => {
    const h0 = Faces.handsOnce, r0 = Math.random; let asked = 0;
    Faces.handsOnce = async () => { asked++; return { rps: asked % 4 ? 'paper' : null }; };
    Math.random = () => 0.1;   // she plays rock
    const t = Talk.S.live; const a = await Rps.tool({ action: 'play' });
    const box = document.getElementById('rps'), txt = box ? box.innerText : '';
    Faces.handsOnce = async () => null; const b = await Rps.tool({ action: 'play' });
    Faces.handsOnce = h0; Math.random = r0;
    const e = await Rps.tool({ action: 'end' });
    return { a: a.result, txt, b: b.result, e: e.result, asked, nodbl: box && box.getAttribute('data-nodbl') };
  });
  check(/هو لعب ورقة وإنتي حجرة: هو كسب/.test(rp.a) && /إنت: ورقة · أنا: حجرة/.test(rp.txt) && /كسبتني/.test(rp.txt) && /مشفتش إيده/.test(rp.b) && /هو 1/.test(rp.e) && rp.asked >= 3 && rp.nodbl === '1',
    '17: rock paper scissors: ' + JSON.stringify(rp));
  // 18. night 1: «رافع كام صباع؟» (rps.js count): the most seen count, shown big in Arabic digits
  const cf = await page.evaluate(async () => {
    const h0 = Faces.handsOnce; let k = 0;
    Faces.handsOnce = async () => { k++; return { fingers: k % 5 ? 3 : 2, nh: 1 }; };
    const a = await Rps.count(); const txt = (document.getElementById('rps') || {}).innerText || '';
    Faces.handsOnce = async () => ({ fingers: null }); const b = await Rps.count();
    Faces.handsOnce = h0; return { a: a.result, txt, b: b.result };
  });
  check(/شايفة 3 صوابع/.test(cf.a) && /٣/.test(cf.txt) && /مشفتش إيده/.test(cf.b), '18: count fingers: ' + JSON.stringify(cf));
  // 19. night 1: at the start of her turn she looks away a moment (gaze aversion), then back at him
  const av = await page.evaluate(async () => {
    Face.mode('attentive'); for (let i = 0; i < 12; i++) { Face.attend(0, 0); await new Promise((ok) => setTimeout(ok, 50)); }
    const before = Face.debug().goal.slice(), n0 = Face.aversions || 0;
    Face.mode('speaking'); const out = [];
    for (let i = 0; i < 14; i++) { Face.attend(0, 0); await new Promise((ok) => setTimeout(ok, 100)); out.push(Face.debug().goal.slice()); }
    Face.mode('idle');
    const off = out.some(([x, y]) => Math.abs(x) > .3 || Math.abs(y) > .2);
    return { before, off, n: (Face.aversions || 0) - n0 };
  });
  check(av.off && av.n === 1, '19: her turn starts with a look away: ' + JSON.stringify(av));
  // 20. night 1: hide and seek (rps.js hide): eyes shut while she counts, then she looks; his face back = «لقيتك!»
  const hs = await page.evaluate(async () => {
    const d = Object.getOwnPropertyDescriptor(Faces, 'here'); let here = 0;
    Object.defineProperty(Faces, 'here', { get: () => here, configurable: true });
    const a = await Rps.hide({ count: 3, step: 120, look: 5000 });
    await new Promise((ok) => setTimeout(ok, 150)); const shut = Face.shut;
    await new Promise((ok) => setTimeout(ok, 1800)); here = 1;
    for (let i = 0; i < 20 && Rps.hiding; i++) await new Promise((ok) => setTimeout(ok, 150));
    const txt = (document.getElementById('rps') || {}).innerText || '';
    Object.defineProperty(Faces, 'here', d);
    return { say: a.say, shut, found: Rps.lastHide, txt, hiding: Rps.hiding };
  });
  check(/استخبى/.test(hs.say) && hs.shut && hs.found === 'found' && /لقيتك/.test(hs.txt) && !hs.hiding, '20: hide and seek: ' + JSON.stringify(hs));
  // review: he never hid (still in front) = «لسه شايفاك», found only after he left and came back; asleep = it stops
  const hs2 = await page.evaluate(async () => {
    const d = Object.getOwnPropertyDescriptor(Faces, 'here'); let here = 1;
    Object.defineProperty(Faces, 'here', { get: () => here, configurable: true });
    Rps.lastHide = null; await Rps.hide({ count: 2, step: 80, look: 6000 });
    await new Promise((ok) => setTimeout(ok, 1700)); const still = (document.getElementById('rps') || {}).innerText || '', early = Rps.lastHide;
    here = 0; await new Promise((ok) => setTimeout(ok, 1300)); here = 1;
    for (let i = 0; i < 20 && Rps.hiding; i++) await new Promise((ok) => setTimeout(ok, 150));
    const found = Rps.lastHide;
    Rps.lastHide = null; await Rps.hide({ count: 5, step: 100, look: 3000 }); window.FaridaAsleep = true;
    for (let i = 0; i < 20 && Rps.hiding; i++) await new Promise((ok) => setTimeout(ok, 100));
    const slept = { hiding: Rps.hiding, last: Rps.lastHide }; window.FaridaAsleep = false;
    Object.defineProperty(Faces, 'here', d);
    return { still, early, found, slept };
  });
  check(/لسه شايفاك/.test(hs2.still) && hs2.early === null && hs2.found === 'found' && !hs2.slept.hiding && hs2.slept.last === null, '20: hide and seek waits for him to hide; asleep stops it: ' + JSON.stringify(hs2));
  // 21. cycle 28: his phone's «العبي معاهم»: hide and seek / count start on her screen; never while asleep. (The quiet ones, for when she can't say it: the talking ones are games_ui's)
  const pg = await page.evaluate(async () => {
    const g0 = FaridaGames.start; FaridaGames.start = () => '';
    const h0 = Rps.hide, c0 = Rps.count, t0 = Rps.tool; let hid = 0, cnt = 0, rp = 0;
    Rps.hide = async () => { hid++; return {}; }; Rps.count = async () => { cnt++; return {}; }; Rps.tool = async () => { rp++; return {}; };
    const a = Talk.doAct('game', 'hide'), b = Talk.doAct('game', 'count'), c = Talk.doAct('game', 'rps'), bad = Talk.doAct('game', 'chess');
    window.FaridaAsleep = true; const z = Talk.doAct('game', 'hide'); window.FaridaAsleep = false;
    Rps.hide = h0; Rps.count = c0; Rps.tool = t0; FaridaGames.start = g0; return { a, b, c, bad, z, hid, cnt, rp };
  });
  check(pg.a && pg.b && pg.c && !pg.bad && !pg.z && pg.hid === 1 && pg.cnt === 1 && pg.rp === 1, '21: games from his phone, never while asleep: ' + JSON.stringify(pg));
  // 21b. build 78 (Dec 23, he said «الزراير دي تنور و تطفي اون و اوف … دوست عليه تاني يرجع لشاشه وش فريده»): what a button of his phone puts on stays
  //      until it puts it off; what a voice brought goes back by itself as before; asleep she opens her eyes for it, a screen he turned off stays off
  const onoff = await page.evaluate(async () => {
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), d0 = Date.now, said = () => FaridaSeen.now ? FaridaSeen.now() : '';
    const till = async (m, ms) => { for (let t = 0; t < ms && FaridaUI.mode !== m; t += 100) await wait(100); return FaridaUI.mode; };
    await FaridaUI.show('face'); const a = Talk.doAct('show', 'clock'), on = await till('clock', 3000), k = FaridaUI.kept; await wait(900); const s1 = said();
    Date.now = () => d0() + 40 * 60000; await wait(3400); const later = FaridaUI.mode; Date.now = d0;
    Talk.doAct('show', 'weather'); const next = await till('weather', 4000), k2 = FaridaUI.kept; Talk.doAct('show', 'face'); const off = await till('face', 3000), k3 = FaridaUI.kept;
    await FaridaUI.show('clock'); Date.now = () => d0() + 40 * 60000; const alone = await till('face', 5000); Date.now = d0;
    window.FaridaAsleep = true; const z = Talk.doAct('show', 'clock'); window.FaridaAsleep = false; await FaridaUI.show('face');
    return { a, on, k, s1, later, next, k2, off, k3, alone, z, mode: FaridaUI.mode };
  });
  check(onoff.a && onoff.on === 'clock' && onoff.k === 'clock' && onoff.later === 'clock' && onoff.next === 'weather' && onoff.k2 === 'weather' && onoff.off === 'face' && onoff.k3 === '' && onoff.alone === 'face' && onoff.z === false && onoff.mode === 'face',
    '21b: his phone\'s buttons are on / off: ' + JSON.stringify(onoff));
  // 22. safety review: a game whose round ends after she fell asleep shows nothing and makes no face
  const zz = await page.evaluate(async () => {
    const h0 = Faces.handsOnce; Faces.handsOnce = async () => { window.FaridaAsleep = true; return { rps: 'paper', fingers: 2 }; };
    const ex0 = Face.expression; const r = await Rps.tool({ action: 'play' });
    const txt = (document.getElementById('rps') || {}).innerText || ''; window.FaridaAsleep = false; Faces.handsOnce = h0;
    return { say: r.say || '', txt, asleep: Rps.asleep() };
  });
  check(!zz.say && !zz.txt.trim() && !zz.asleep, '22: asleep mid-round: nothing shown or said: ' + JSON.stringify(zz));
  // 12. night 1: his phone's switch «ألعاب اللمس» off: a poke in her eye is the old happy tap, a palm does nothing new
  await wait(3000);
  TUNE = { touch: false };
  const off = await page.evaluate(async ([x, y]) => {
    const c0 = Object.assign({}, Face.counts); Talk.applyTune({ touch: false });
    __tap(x, y); await new Promise((ok) => setTimeout(ok, 450)); const ex = Face.expression;
    __pt('pointerdown', 81, 500, 300); __pt('pointerdown', 82, 640, 320); __pt('pointerdown', 83, 780, 300);
    const peek = Face.touches().peek; __pt('pointerup', 81, 500, 300); __pt('pointerup', 82, 640, 320); __pt('pointerup', 83, 780, 300);
    Talk.applyTune({ touch: true });
    return { ex, peek, eye: Face.counts.eye - c0.eye, on: Face.touchGames };
  }, [eye.x, eye.y]);
  TUNE = null;
  check(['happy', 'joy', 'pleased', 'wink'].includes(off.ex) && !off.peek && off.eye === 0 && off.on === true, '12: touch games off = the old taps only: ' + JSON.stringify(off));
  // 24.31 (Dec 22 «عايز لما المس الشاشه صباعي يبقي زي القلم …»): his finger draws; 4 s after it leaves she gets the
  // drawing in her talk (or a talk opens like a tap), answers, and it goes up in smoke; her games leave no talk
  await wait(4500);
  const inkPx = () => page.evaluate(() => { const c = document.getElementById('ink'); if (!c) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) n++; return n; });
  const house = () => page.evaluate(() => {
    const st = (id, pts) => { __pt('pointerdown', id, pts[0][0], pts[0][1]); for (const [x, y] of pts) __pt('pointermove', id, x, y); __pt('pointerup', id, pts[pts.length - 1][0], pts[pts.length - 1][1]); };
    const seg = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]);
    st(81, [].concat(seg([500, 600], [500, 450], 10), seg([500, 450], [700, 450], 10), seg([700, 450], [700, 600], 10)));   // the walls
    st(82, [].concat(seg([480, 450], [600, 340], 10), seg([600, 340], [720, 450], 10)));   // the roof
    window.__up = Date.now();
  });
  const fake = () => page.evaluate(() => {
    window.__ink = { img: [], said: [] }; const S = Talk.S;
    window.__inkWas = { state: S.state, live: S.live, gated: S.gated, open: Talk.open, tr: S.tr };
    window.__mkLive = () => ({ closed: false, ready: true, stop: () => {}, remainingMs: 0, sendImage: (b, m) => { __ink.after = Date.now() - __up; __ink.img.push(m + ':' + b.length + ':' + b.slice(0, 4)); return true; }, sayWhenFree: (t, k) => __ink.said.push(k + ':' + t) });
  });
  const unfake = () => page.evaluate(() => { Object.assign(Talk.S, { state: __inkWas.state, live: __inkWas.live, gated: __inkWas.gated, tr: __inkWas.tr }); Talk.open = __inkWas.open; });
  await fake();
  const h0 = await page.evaluate(() => [Ink.strokes, Ink.drawings, Ink.sent, Ink.opened, Ink.smokes, Ink.extended, Ink.replied]);
  const hbd = (hb) => hb.split('.').map((v, i) => +v - h0[i]).join('.');
  await page.evaluate(() => { const S = Talk.S; S.state = 'open'; S.gated = false; S.tr = []; S.live = __mkLive(); S.real = true; S.openedAt = S.aiAt = S.lastTool = Date.now(); });   // a talk going on (not «no reply»)
  await house();
  const ink1 = await inkPx();
  await page.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-ink.png') });
  // 24.32: a rainbow (the colour runs along his line), glitter flying (#inkfx), a white core
  const rb = await page.evaluate(() => { const c = document.getElementById('ink'), g = c.getContext('2d'), k = c.width / innerWidth;
    const at = (x, y) => Array.from(g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data);
    const f = document.getElementById('inkfx'), d = f.getContext('2d').getImageData(0, 0, f.width, f.height).data; let lit = 0; for (let i = 3; i < d.length; i += 64) if (d[i] > 30) lit++;
    return { a: at(500, 590), b: at(700, 590), core: at(600, 450), lit }; });
  const hueOf = ([r, g, b]) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx === mn) return 0; let h = mx === r ? (g - b) / (mx - mn) : mx === g ? 2 + (b - r) / (mx - mn) : 4 + (r - g) / (mx - mn); return (h * 60 + 360) % 360; };
  check(Math.abs(hueOf(rb.a) - hueOf(rb.b)) > 40 && rb.lit > 5, '24.32: a rainbow line (two ends, two colours) and glitter flying: ' + JSON.stringify(rb));
  await wait(4500);
  const sent = await page.evaluate(() => ({ img: __ink.img.slice(), said: __ink.said.slice(), after: __ink.after, tr: Talk.S.tr.map((l) => JSON.stringify(l)).join(' '), hb: Ink.hb(), ex: Face.expression })); sent.hb = hbd(sent.hb);
  check(ink1 > 100 && sent.after >= 3900, '24.31: his finger leaves a line on her face, nothing sent while he may go on (4 s): ' + ink1 + ' / ' + sent.after + ' ms');
  check(sent.img.length === 1 && /^image\/jpeg:\d{3,}:\/9j\//.test(sent.img[0]) && sent.said.length === 1 && /^ink:.*رسمه بصباعه/.test(sent.said[0]) && /draw بـ where beside/.test(sent.said[0]) && /where over/.test(sent.said[0]) && /رسم بصباعه/.test(sent.tr) && sent.hb === '2.1.1.0.0.0.0',
    '24.31: 4 s after: the drawing goes to her with the ask (guess it, draw back), and into her memory of the talk: ' + JSON.stringify(sent).slice(0, 400));
  await page.evaluate(() => { Talk.S.aiAt = Date.now(); }); await wait(3000);
  const sm1 = await page.evaluate(() => Ink.smokes) - h0[4]; await wait(1800);
  const ink2 = await inkPx();
  check(sm1 === 1 && ink2 === 0, '24.31: once she has answered: smoke, and the drawing is gone: ' + sm1 + ' / ' + ink2);
  // 24.32: she answers by drawing: more lines ON his drawing (extend: the picture's own coordinates), or beside it (reply)
  await page.evaluate(() => { const S = Talk.S; S.state = 'open'; S.live = __mkLive(); S.real = true; S.openedAt = S.aiAt = S.lastTool = Date.now(); });
  await house(); await wait(4500);
  const ask = await page.evaluate(() => ({ said: __ink.said[__ink.said.length - 1], f: Ink.frame }));
  check(/١\)/.test(ask.said) && /draw بـ where beside/.test(ask.said) && /draw بـ where over/.test(ask.said) && new RegExp('0 0 ' + ask.f.cw + ' ' + ask.f.ch).test(ask.said), '24.32: she is told her three ways and the picture\'s coordinates: ' + JSON.stringify(ask).slice(0, 300));
  const exd = await page.evaluate(async () => { const f = Ink.frame;
    // the call she is told to make (draw, where over), through the same unfolding a talk uses
    const r = await FaridaPlug.run(FaridaTablet.unfold({ name: 'draw', args: { where: 'over', svg: '<svg viewBox="0 0 ' + f.cw + ' ' + f.ch + '"><circle cx="' + f.cw / 2 + '" cy="' + f.ch * .62 + '" r="' + f.cw * .08 + '" stroke="#ff0" fill="none"/></svg>' } }));
    const b = document.getElementById('inkher'), c = b.querySelector('circle').getBoundingClientRect();
    return { r: r.result, mode: b.getAttribute('data-mode'), cx: c.left + c.width / 2, cy: c.top + c.height / 2, until: Ink.herUntil - Date.now() }; });
  check(/^ok/.test(exd.r) && exd.mode === "extend" && Math.abs(exd.cx - 600) < 25 && exd.until > 3000, '24.32: extend: her circle lands inside his house (same coordinates): ' + JSON.stringify(exd));
  await wait(400);
  await page.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-ink-extend.png') });
  await page.evaluate(() => { Talk.S.aiAt = Date.now(); }); await wait(2500);
  const stays = await page.evaluate(() => ({ her: !!document.getElementById('inkher'), sm: Ink.smokes }));
  await wait(6500);
  const gone = await page.evaluate(() => ({ her: !!document.getElementById('inkher'), sm: Ink.smokes }));
  check(stays.her && gone.sm === stays.sm + 1 && !gone.her, '24.32: his drawing and her lines stay while she draws and he looks, then go in smoke together: ' + JSON.stringify([stays, gone]));
  await house(); await wait(4500);
  const rpl = await page.evaluate(async () => { const r = await FaridaPlug.run(FaridaTablet.unfold({ name: 'draw', args: { where: 'beside', svg: '<svg viewBox="0 0 100 100"><path d="M20 50 L50 20 L80 50 Z" stroke="#f6c"/></svg>' } }));
    const b = document.getElementById('inkher').getBoundingClientRect(); return { r: r.result, left: b.left, right: b.right, w: b.width, hb: Ink.hb() }; });
  check(/^ok/.test(rpl.r) && (rpl.left > 720 || rpl.right < 480) && rpl.w > 200, '24.32: reply: her drawing beside his, not on it: ' + JSON.stringify(rpl));
  await wait(400);
  await page.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-ink-reply.png') });
  await page.evaluate(() => { Talk.S.aiAt = Date.now(); }); await wait(9500);
  check(await page.evaluate(() => !document.getElementById('inkher')) && await inkPx() === 0, '24.32: then both go');
  await page.evaluate(() => { __ink.img.length = 1; });   // the counts below are of the no-talk part
  await page.evaluate(() => { const h = window.__inkH0 = [Ink.strokes, Ink.drawings, Ink.sent, Ink.opened, Ink.smokes, Ink.extended, Ink.replied]; });
  h0.splice(0, 7, ...(await page.evaluate(() => __inkH0.map((v, i) => i === 0 ? v - 2 : i === 1 || i === 2 ? v - 1 : i === 4 ? v - 1 : v))));
  // no talk: one opens like a tap and the drawing reaches it
  await page.evaluate(() => { const S = Talk.S; S.state = 'idle'; S.live = null; Talk.open = (f, kick, why) => { __ink.opened = why + ':' + kick; S.state = 'open'; setTimeout(() => { S.live = __mkLive(); S.real = true; S.openedAt = S.aiAt = S.lastTool = Date.now(); }, 600); return Promise.resolve(true); }; });
  await house(); await wait(5600);
  const op = await page.evaluate(() => ({ opened: __ink.opened, img: __ink.img.length, hb: Ink.hb() })); op.hb = hbd(op.hb);
  await page.evaluate(() => Ink.smoke()); await wait(450);
  await page.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-smoke.png') });
  check(/^ink:.*رسملك/.test(op.opened || '') && op.img === 2 && op.hb === '4.2.2.1.1.0.0', '24.31: no talk: one opens and the drawing reaches her: ' + JSON.stringify(op));
  await page.evaluate(() => { Talk.S.aiAt = Date.now(); }); await wait(4000);
  // silent / no talk possible: a curious look, then smoke; a pat stroke is her game: no talk, its line goes
  await page.evaluate(() => { const S = Talk.S; S.state = 'idle'; S.live = null; Talk.open = () => Promise.resolve(false); });
  await house(); await wait(5200);
  const lk = await page.evaluate(() => ({ how: Ink.last.how, img: __ink.img.length }));
  await wait(2500);
  await page.waitForFunction(() => !Ink.busy(), null, { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => { __pt('pointerdown', 85, 400, 400); for (let i = 0; i < 4; i++) { __pt('pointermove', 85, 800, 404); __pt('pointermove', 85, 400, 398); } __pt('pointerup', 85, 400, 400); });
  await wait(4600);
  const gm = await page.evaluate(() => ({ how: Ink.last.how, d: Ink.drawings, img: __ink.img.length })); gm.d -= h0[1];
  await wait(1800);
  check(lk.how === 'look' && lk.img === 2 && gm.how === 'game' && gm.d === 3 && gm.img === 2 && await inkPx() === 0, '24.31: no talk possible = a look; a pat = her game, no talk: ' + JSON.stringify([lk, gm]));
  // her own drawing (draw.js) leaves in smoke too
  const her = await page.evaluate(async () => { const s0 = Ink.smokes; Draw.show('<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" stroke="#fc0" fill="none" stroke-width="4"/></svg>', 20);
    await new Promise((ok) => setTimeout(ok, 1500)); Draw.clear(); return Ink.smokes - s0; });
  check(her === 1, "24.31: her own drawing goes up in smoke when it goes: " + her);
  await unfake(); await wait(2000);
  // 10. a real double tap still makes her silent (the old rule holds)
  await wait(3000);
  await page.evaluate(() => { __tap(200, 700); });
  await wait(150);
  await page.evaluate(() => { __tap(205, 702); });
  await wait(700);
  const p11 = await page.evaluate(() => !!(window.Shush && Shush.silent));
  check(p11, '10: a real double tap is still «silent»');
  const hb = await page.evaluate(() => (window.Faces && Faces.status) ? Faces.status().tch : null);
  const c = await page.evaluate(() => Face.counts);
  check(c.eye === 3 && c.peek === 3 && c.pinch === 2 && c.spin === 1 && c.draw === 4 && (hb === null || /^\d+\/\d+\/\d+\/3\/3\/2\/1\/4$/.test(hb)), 'heartbeat tch: ' + hb + ' ' + JSON.stringify(c));
  // 24.31, the whole way with a real talk (the made-up Google): no talk, he draws; one opens by itself and her voice gets
  // the picture and the ask together, in one written turn
  {
    const ctx2 = await b.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true });
    const t = await open(b, ctx2, '?noears&nofaces', true), pg2 = t.page;
    await pg2.waitForFunction(() => window.Face && Face.eyes && Face.eyes() && Face.eyes().length === 2 && window.Talk && Talk.S.conf && Talk.S.conf.key, null, { timeout: 20000 });
    await pg2.waitForTimeout(3500);
    await pg2.evaluate(() => {
      Face.full = true;
      const cv = document.getElementById('face');
      const pt = (type, id, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, pointerType: 'touch', width: 10, height: 10, bubbles: true, isPrimary: id === 1 }));
      const st = (id, pts) => { pt('pointerdown', id, pts[0][0], pts[0][1]); for (const [x, y] of pts) pt('pointermove', id, x, y); pt('pointerup', id, pts[pts.length - 1][0], pts[pts.length - 1][1]); };
      const seg = (a, b2, n) => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b2[0] - a[0]) * i / n, a[1] + (b2[1] - a[1]) * i / n]);
      st(81, [].concat(seg([500, 600], [500, 450], 10), seg([500, 450], [700, 450], 10), seg([700, 450], [700, 600], 10)));
      st(82, [].concat(seg([480, 450], [600, 340], 10), seg([600, 340], [720, 450], 10)));
    });
    const got = () => window.__ws.voices().flatMap((w) => w.sent).filter((m) => m.clientContent && m.clientContent.turns.some((u) => u.parts.some((p) => p.inlineData)))
      .map((m) => ({ done: m.clientContent.turnComplete, mime: m.clientContent.turns[0].parts[0].inlineData && m.clientContent.turns[0].parts[0].inlineData.mimeType,
        jpg: String((m.clientContent.turns[0].parts[0].inlineData || {}).data || '').slice(0, 4), ask: m.clientContent.turns[0].parts.some((p) => /رسمه بصباعه/.test(p.text || '')) }));
    await pg2.waitForFunction(`(${got})().length > 0`, null, { timeout: 20000 }).catch(() => {});
    await pg2.waitForTimeout(800);
    const r = await pg2.evaluate(got);
    check(r.length === 1 && r[0].done === true && r[0].mime === 'image/jpeg' && r[0].jpg === '/9j/' && r[0].ask,
      '24.31: a real talk: the drawing reaches her voice with the ask, in one turn: ' + JSON.stringify(r) + ' ' + await pg2.evaluate(() => JSON.stringify({ st: Talk.state, how: Ink.last && Ink.last.how, logs: Talk.S.logs.slice(-6) })));
    check(!t.errs.length, 'page errors (the real talk): ' + t.errs.join(' | '));
    await ctx2.close();
  }
  // cycle 25: every heartbeat key the NAS takes is really sent (a «//» comment put in the middle of the heartbeat line once
  // hid all the keys after it, silently)
  { const src = require('fs').readFileSync(require('path').join(__dirname, '../../home-agent/agent.py'), 'utf8');
    const keys = (name) => { const ls = src.split('\n'), i = ls.findIndex((l) => l.startsWith(name + ' = (')); if (i < 0) return []; let code = '';
      for (let j = i; j < ls.length; j++) { const c = ls[j].replace(/#.*/, ''); code += ' ' + c; if (/\)\s*$/.test(c)) break; }
      return (code.match(/"([a-z_]+)"/g) || []).map((x) => x.slice(1, -1)); };
    const tk = keys('_FARIDA_TK'), fc = keys('_FARIDA_FC');
    const got = await page.evaluate(() => { const q = new URLSearchParams(faridaHb().slice(1)), ks = (x) => (q.get(x) || '').split(',').map((p) => p.split(':')[0]);
      return { tk: ks('tk'), fc: ks('fc') }; });
    // ear / hrs: kept on the NAS for old builds; sky: only once a weather scene is drawn; eos: the old engine ended his turn
    // for Gemini inside her voice's session, which no longer gets his sound at all (nothing to count)
    const OLD = ['ear', 'hrs', 'sky', 'eos'];
    const mt = tk.filter((k) => !got.tk.includes(k) && !OLD.includes(k)), mf = fc.filter((k) => !got.fc.includes(k));
    check(tk.length > 40 && fc.length > 20 && !mt.length && !mf.length, 'heartbeat keys the NAS takes are all sent: tk missing ' + mt + ' · fc missing ' + mf + ' (' + tk.length + '/' + fc.length + ')'); }
  check(!errs.length, 'page errors: ' + errs.join(' | '));
  await b.close();
  if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
  console.log('no errors');
})().catch((e) => { console.log('crash: ' + (e && e.stack || e)); process.exit(1); });
