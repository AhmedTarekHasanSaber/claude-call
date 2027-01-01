// Farida build 90 (he said Dec 24: «لما حد يرسملها حاجه عالشاشه تخدها تحركها كانها حيه … الرسمه نفسها تبقي كان اتطبق عليها قوانين الفيزيرا و بقت حيه مش
// مجرد block»): on her real page a drawing wakes ~3 s after the finger has left, his lines themselves move; a finger that goes on drawing has them back; two
// dots are eyes and never her «silent»; a poke, a hold and a throw belong to the drawing alone; her own lines hang on it, her own drawing wakes too; it takes
// the name she gives it; and whatever needs the screen (her sleep, a game, a photo, a meeting, the phone's order) ends it at once.
// Two children draw at the same time, a palm rests, a touch comes while it wakes: nothing is lost by it (part E).
// Build 94 (he said Dec 24: «لما حد يرسم و تحبي تكملي رسمته يبقي بنفس الخطوط مش تجيبي رسمه online»): she goes on with it by his own pen (part F).
// … and what is asked for by its name («ارسميلي ديك وبابا نويل») she draws at once, on the tablet itself (part G).
// Run: node farida/tests/living_ui.js [A|B|C|D|E|F|G]   (no letter: all of them; prints «no errors»; SHOT=<dir> keeps pictures)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', jpg: 'image/jpeg' };
const fails = []; let n = 0;
const check = (ok, what) => { n++; if (!ok) fails.push(what); };
const SHOT = process.env.SHOT || '';
const want = process.argv[2] || '';

async function open(b, google) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + (e.stack || e.message).slice(0, 300)));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 300)); });
  await page.route('https://farida.app/**', async (route) => {
    const u = new URL(route.request().url()), p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html', j = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (p.startsWith('nas/')) {
      const q = p.slice(4);
      if (q === 'farida/people' || q === 'farida/out') return j([]);
      if (q === 'farida/conf.json') return j({ key: 'test-key-not-real-0000', voice: 'Kore', lang: 'ar', call: '', v: 1 });
      if (q === 'farida/home.json') return j({ t: Date.now() / 1000, app: 1 });
      return route.fulfill({ status: 404, body: '{}' });
    }
    let base = ASSETS, f; if (p.startsWith('voice/')) { base = WEBAPP; f = path.join(base, p.slice(6)); } else f = path.join(base, p);
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript(() => {
    window.__nat = [];
    window.FaridaNative = { version: () => 3, cams: () => {}, update: () => {}, owner: () => false, brightness: () => {}, log: () => {}, audioMode: () => {}, silent: (on) => window.__nat.push('silent ' + on), nasPost: () => {} };
    window.WebSocket = class { constructor() { this.readyState = 0; } send() {} close() { this.readyState = 3; } };
  });
  if (google) await page.addInitScript(require('./fake_live.js'));
  await page.goto('https://farida.app/index.html?noears&nofaces&day');
  await page.waitForFunction(() => window.Face && Face.eyes && Face.eyes() && Face.eyes().length === 2 && window.FaridaLiving && FaridaLiving.rise && window.FaridaSees && FaridaSees.ready, null, { timeout: 20000 });
  await page.waitForTimeout(3200);   // her wake-up look is over
  await page.evaluate(() => {
    Face.full = true; const cv = document.getElementById('face'), X = FaridaLiving; Ink.how = 'talk';   // (what she adds to a drawing by herself: part F)
    window.__pt = (type, id, x, y, o) => cv.dispatchEvent(new PointerEvent(type, Object.assign({ pointerId: id, clientX: x, clientY: y, pointerType: 'touch', width: 10, height: 10, bubbles: true, cancelable: true, isPrimary: true }, o || {})));
    window.__line = (id, p) => { __pt('pointerdown', id, p[0][0], p[0][1]); for (const [x, y] of p.slice(1)) __pt('pointermove', id, x, y); __pt('pointerup', id, p[p.length - 1][0], p[p.length - 1][1]); window.__up = performance.now(); };
    window.__seg = (...c) => { const o = []; for (let i = 1; i < c.length; i++) { const a = c[i - 1], z = c[i], k = Math.max(2, Math.round(Math.hypot(z[0] - a[0], z[1] - a[1]) / 7)); for (let j = i > 1 ? 1 : 0; j <= k; j++) o.push([a[0] + (z[0] - a[0]) * j / k, a[1] + (z[1] - a[1]) * j / k]); } return o; };
    window.__ring = (x, y, r, ry) => Array.from({ length: 41 }, (_, i) => [x + Math.cos(i / 40 * 6.36) * r, y + Math.sin(i / 40 * 6.36) * (ry || r)]);
    window.__tap = (id, x, y) => { __pt('pointerdown', id, x, y); __pt('pointerup', id, x, y); window.__up = performance.now(); };
    window.__car = (x, y, k) => { const p = (a, b2) => [x + a * k, y + b2 * k]; __line(11, __seg(p(-120, 20), p(-120, -20), p(-70, -25), p(-40, -65), p(40, -65), p(70, -25), p(120, -20), p(120, 20), p(-120, 20))); __line(12, __ring(x - 65 * k, y + 26 * k, 24 * k)); __line(13, __ring(x + 65 * k, y + 26 * k, 24 * k)); };
    window.__house = (x, y, k) => { const p = (a, b2) => [x + a * k, y + b2 * k]; __line(14, __seg(p(-100, 100), p(-100, -20), p(100, -20), p(100, 100), p(-100, 100))); __line(15, __seg(p(-120, -20), p(0, -110), p(120, -20))); __line(16, __seg(p(-20, 100), p(-20, 40), p(20, 40), p(20, 100))); };
    window.__palm = (x, y, k) => { const p = (a, b2) => [x + a * k, y + b2 * k]; __line(17, __seg(p(0, 150), p(8, 80), p(4, 0), p(0, -60)));
      for (const [i, l] of [[p(-60, -90), p(-120, -50)], [p(-50, -120), p(-100, -130)], [p(0, -120), p(10, -160)], [p(50, -120), p(100, -130)], [p(60, -90), p(120, -50)]].entries()) __line(20 + i, __seg(p(0, -60), l[0], l[1])); };
    window.__ink = () => { const c = document.getElementById('ink'); if (!c) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let q = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) q++; return q; };
    window.__lit = () => { const c = document.getElementById('living'); if (!c) return -1; if (!c.width) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let q = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 40) q++; return q; };
    // every point of what lives now, as it lies on the screen
    window.__pts = (i) => { const b = X.world.all[i || 0]; return b ? { x: Array.from(b.P.x), y: Array.from(b.P.y) } : null; };
    window.__is = () => X.world.all.map((b) => ({ id: b.id, way: b.way, out: !!(b.out || b.gone), leave: !!b.leave, held: !!b.held }));
    // how much of the move is NOT one stiff body turning and sliding (0 = a block)
    window.__soft = (a, b) => { const n = a.x.length; let ax = 0, ay = 0, bx = 0, by = 0; for (let i = 0; i < n; i++) { ax += a.x[i] / n; ay += a.y[i] / n; bx += b.x[i] / n; by += b.y[i] / n; } let c = 0, s = 0; for (let i = 0; i < n; i++) { const px = a.x[i] - ax, py = a.y[i] - ay, qx = b.x[i] - bx, qy = b.y[i] - by; c += px * qx + py * qy; s += px * qy - py * qx; } const an = Math.atan2(s, c), co = Math.cos(an), si = Math.sin(an); let e = 0, big = 0; for (let i = 0; i < n; i++) { const px = a.x[i] - ax, py = a.y[i] - ay, qx = b.x[i] - bx, qy = b.y[i] - by; e = Math.max(e, Math.hypot(co * px - si * py - qx, si * px + co * py - qy)); big = Math.max(big, Math.hypot(px, py)); } return e / big; };
    window.__mkLive = () => ({ closed: false, ready: true, stop: () => {}, remainingMs: 0, sendImage: (b2, m) => { __got.img.push(m); return true; }, sayWhenFree: (t, k) => __got.said.push(k + ':' + t) }); window.__got = { img: [], said: [] };
    window.__talk = () => { const S = Talk.S; S.state = 'open'; S.gated = false; S.tr = []; S.live = __mkLive(); S.real = true; S.openedAt = S.aiAt = S.lastTool = Date.now(); };
  });
  return { ctx, page, errs, wait: (ms) => page.waitForTimeout(ms), up: () => page.waitForFunction(() => FaridaLiving.world.all.some((b) => !b.out && !b.gone && b.t > .02), null, { timeout: 9000 }).then(() => true, () => false),
    shot: async (name) => { if (SHOT) await page.screenshot({ path: path.join(SHOT, 'living-' + name + '.png') }); } };
}
const clean = (page) => page.evaluate(() => { Ink.clear(); FaridaLiving.clear(); });

(async () => {
  const b = await chromium.launch();

  // ==================================================================== A. it wakes, his own lines move, and a finger that draws on has them back
  if (!want || want === 'A') {
    const { ctx, page, errs, wait, up, shot } = await open(b);
    await page.evaluate(() => { Talk.open = (f, k, why) => { __got.open = why; return Promise.resolve(false); }; __car(640, 400, 1.3); });
    const was = await page.evaluate(() => ({ ink: __ink(), all: FaridaLiving.world.all.length }));
    const ok = await up(), at = await page.evaluate(() => performance.now() - __up);
    const w = await page.evaluate(() => ({ is: __is(), ink: __ink(), lit: __lit(), n: Ink.woken })); await shot('a-car');
    check(was.ink > 100 && was.all === 0, 'A1: while he may go on his lines are the pen\'s: ' + JSON.stringify(was));
    check(ok && at > 2700 && at < 4200 && w.is.length === 1 && w.is[0].id === 'car' && w.is[0].way === 'wheels' && w.ink === 0 && w.lit > 100 && w.n === 1, 'A2: about 3 s after his finger has left the car wakes; the lines are its own now, the pen\'s sheet is empty: ' + JSON.stringify([at, w]));
    const a = await page.evaluate(() => __pts(0)); const c = await page.evaluate(async (a) => { let soft = 0, far = 0; for (let i = 0; i < 9; i++) { await new Promise((r) => setTimeout(r, 200)); if (!FaridaLiving.world.all.length) break; const p = __pts(0); soft = Math.max(soft, __soft(a, p)); far = Math.max(far, Math.hypot(p.x[0] - a.x[0], p.y[0] - a.y[0])); } return { soft, far }; }, a); await shot('a-car-2');
    check(c.soft > .05, 'A3: it is no block: its wheels turn, its body rocks: ' + JSON.stringify(c));
    // two seconds later she had her look at it; the drawing lives on without a word (no talk could open)
    await wait(1500); const l = await page.evaluate(() => ({ how: Ink.last && Ink.last.how, d: Ink.drawings, open: __got.open, is: __is(), touch: FaridaLiving.S.touch })); check(l.d === 1 && l.how === 'look' && l.open === 'ink' && l.is.length === 1 && !l.is[0].out, 'A4: no talk can open: a look only, and it goes on living (it isn\'t sent up in smoke after 2 s): ' + JSON.stringify(l));
    await clean(page);

    // a finger that goes on drawing while it wakes: the lines lie down again exactly as he drew them, and what he adds belongs to it
    await page.evaluate(() => { __house(640, 420, 1.2); window.__h0 = { d: Ink.drawings, back: FaridaLiving.S.back }; }); await up(); await wait(250);
    const back = await page.evaluate(() => { __line(31, __ring(760, 250, 26)); return { all: FaridaLiving.world.all.length, ink: __ink(), back: FaridaLiving.S.back - __h0.back }; });
    check(back.all === 0 && back.ink > 100 && back.back === 1, 'A5: he draws on while it is waking: his lines are back as they were: ' + JSON.stringify(back));
    await up(); await wait(1300); const again = await page.evaluate(() => ({ d: Ink.drawings - __h0.d, is: __is(), st: FaridaLiving.world.all.reduce((s, q) => s + q.strokes.length, 0) }));
    check(again.is.length >= 1 && again.st === 4, 'A6: then all of it wakes, with what he added: ' + JSON.stringify(again)); await shot('a-house'); await clean(page);

    // a face with two dots for eyes: two taps close together inside a round head are eyes, not her «silent»
    await page.evaluate(() => { __line(41, __ring(640, 400, 120)); }); await wait(500); await page.evaluate(() => __tap(42, 600, 370)); await wait(160); await page.evaluate(() => __tap(43, 680, 370)); await wait(700); await page.evaluate(() => __line(44, __seg([590, 440], [615, 462], [640, 468], [665, 462], [690, 440])));
    const eyes = await page.evaluate(() => ({ sil: !!Shush.silent, ink: __ink() })); await up(); await wait(1100); await shot('a-face');
    const face = await page.evaluate(() => ({ is: __is(), st: FaridaLiving.world.all.map((q) => q.strokes.length), eyes: FaridaLiving.world.all.map((q) => q.eyes.length), sil: !!Shush.silent, nat: __nat.filter((x) => /true/.test(x)).length }));
    check(!eyes.sil && !face.sil && !face.nat && face.is.length === 1 && face.st[0] === 4 && face.eyes[0] === 2, 'A7: a head with two dots: they are its eyes (it blinks with them), she is not silenced: ' + JSON.stringify([eyes, face]));
    await clean(page); await wait(700);
    // … and with nothing drawn a double tap is still her «silent»
    await page.evaluate(() => __tap(45, 220, 700)); await wait(150); await page.evaluate(() => __tap(46, 224, 702)); await wait(700); const sil = await page.evaluate(() => { const s = !!Shush.silent; Shush.off('test'); return s; }); check(sil, 'A8: with nothing drawn a double tap is still «silent»');
    await wait(1200);

    // a heart in one line: her eyes answer it as always, and it beats, with no talk about it
    await page.evaluate(() => { __got.open = ''; const raw = Shapes._raw.heart, p = []; for (let i = 1; i < raw.length; i++) for (let k = 0; k < 6; k++) p.push([640 + (raw[i - 1][0] + (raw[i][0] - raw[i - 1][0]) * k / 6) * 14, 400 + (raw[i - 1][1] + (raw[i][1] - raw[i - 1][1]) * k / 6) * 14]); __line(51, p); });
    const h1 = await page.evaluate(() => Face.expression); await up(); await wait(1600); const h2 = await page.evaluate(() => ({ is: __is(), open: __got.open, how: Ink.last.how })); await shot('a-heart');
    check(h1 === 'love' && h2.is.length === 1 && h2.is[0].way === 'heart' && !h2.open && h2.how === 'alive', 'A9: a heart: her eyes answer it at once, then it beats, and no talk opens for it: ' + JSON.stringify([h1, h2]));
    // a pat back and forth and a spin are only her games: nothing of them wakes
    await clean(page); await wait(400); await page.evaluate(() => { __pt('pointerdown', 52, 400, 400); for (let i = 0; i < 6; i++) { __pt('pointermove', 52, 800, 404); __pt('pointermove', 52, 400, 398); } __pt('pointerup', 52, 400, 400); }); await wait(3600); const pat = await page.evaluate(() => FaridaLiving.world.all.length); check(pat === 0, 'A10: a pat back and forth stays a pat: ' + pat);
    check(!errs.length, 'A: page errors: ' + errs.join(' | ')); await ctx.close();
  }

  // ==================================================================== B. a finger on it: a poke, a hold, a throw; never her own games, never «silent», never the meeting
  if (!want || want === 'B') {
    const { ctx, page, errs, wait, up, shot } = await open(b);
    await page.evaluate(() => { Talk.open = () => { __got.open = (__got.open || 0) + 1; return Promise.resolve(false); }; __palm(420, 420, 1.3); }); await up(); await wait(2200);
    const c0 = await page.evaluate(() => JSON.stringify(Face.counts)); const p0 = await page.evaluate(() => ({ is: __is(), a: __pts(0) }));
    check(p0.is.length === 1 && p0.is[0].way === 'plant', 'B1: the palm lives: ' + JSON.stringify(p0.is));
    // a double tap on it: two pokes
    const mid = await page.evaluate(() => { const q = FaridaLiving.world.all[0].P, i = q.x.reduce((m, v, k) => (Math.abs(q.y0[k] - q.cy) < Math.abs(q.y0[m] - q.cy) ? k : m), 0); __got.open = 0; __got.t0 = FaridaLiving.S.touch; return [q.x[i], q.y[i]]; });
    await page.evaluate(([x, y]) => __tap(61, x, y), mid); await wait(140); await page.evaluate(([x, y]) => __tap(62, x, y), mid); await wait(1200);
    const dbl = await page.evaluate(() => ({ sil: !!Shush.silent, open: __got.open, t: FaridaLiving.S.touch - __got.t0, c: JSON.stringify(Face.counts), st: Talk.state })); check(!dbl.sil && !dbl.open && dbl.t === 2 && dbl.c === c0 && dbl.st === 'idle', 'B2: a double tap on it is two pokes: not «silent», no talk, no poke in her own eye: ' + JSON.stringify([c0, dbl]));
    // held at its crown and pulled aside: the stem bends with it, its foot stays
    const top = await page.evaluate(() => { const q = FaridaLiving.world.all[0].P; let k = 0; for (let i = 0; i < q.n; i++) if (q.y[i] < q.y[k]) k = i; let f = 0; for (let i = 0; i < q.n; i++) if (q.y[i] > q.y[f]) f = i; __got.k = k; __got.f = f; return { x: q.x[k], y: q.y[k], fx: q.x[f], fy: q.y[f] }; });
    await page.evaluate(({ x, y }) => { __pt('pointerdown', 63, x, y); }, top); await wait(260); for (let i = 1; i <= 8; i++) { await page.evaluate(([x, y]) => __pt('pointermove', 63, x, y), [top.x + i * 14, top.y + i * 4]); await wait(30); } await wait(500); await shot('b-palm-held');
    const held = await page.evaluate(() => { const q = FaridaLiving.world.all[0].P; return { x: q.x[__got.k], y: q.y[__got.k], fx: q.x[__got.f], fy: q.y[__got.f], held: __is()[0].held, meet: !!(window.FaridaMeet && FaridaMeet.on), ex: Face.expression, busy: Ink.busy() }; });
    check(held.held && Math.hypot(held.x - top.x - 112, held.y - top.y - 32) < 60 && Math.hypot(held.fx - top.fx, held.fy - top.fy) < 14 && held.busy, 'B3: held at the crown and pulled: it comes with the finger, the foot stays in the ground: ' + JSON.stringify([top, held]));
    await wait(2200); const long = await page.evaluate(() => ({ meet: !!(window.FaridaMeet && FaridaMeet.on), hearts: Face.expression === 'love' })); check(!long.meet && !long.hearts, 'B4: a long press on it is no meeting and no hearts: ' + JSON.stringify(long));
    await page.evaluate(([x, y]) => __pt('pointerup', 63, x, y), [top.x + 112, top.y + 32]); await wait(120); const s1 = await page.evaluate(() => FaridaLiving.world.all[0].P.x[__got.k]); await wait(330); const s2 = await page.evaluate(() => FaridaLiving.world.all[0].P.x[__got.k]); check(s2 < s1 - 8 || s2 < top.x + 60, 'B5: let go, it springs back: ' + JSON.stringify([top.x, s1, s2]));
    // a finger far from it is hers as always
    await page.evaluate(() => { const e = Face.eyes()[1]; __pt('pointerdown', 64, e.x, e.y); __pt('pointerup', 64, e.x, e.y); }); await wait(600); const poke = await page.evaluate(() => Face.counts.eye); check(poke === JSON.parse(c0).eye + 1, 'B6: a poke in her own eye beside it is still answered: ' + poke);
    // … and he can draw beside it: the first one stays
    await page.evaluate(() => __house(960, 480, .9)); await wait(200); await page.waitForFunction(() => FaridaLiving.world.all.length === 2, null, { timeout: 9000 }).catch(() => {}); await wait(1300); const two = await page.evaluate(() => __is()); check(two.length === 2 && two[0].way === 'plant' && two[1].way === 'house', 'B7: a house drawn beside the palm: both live: ' + JSON.stringify(two)); await shot('b-two');
    await clean(page); await wait(500);
    // a ball thrown: it flies with the speed of the finger, falls, and comes back from the floor
    await page.evaluate(() => { __line(65, __ring(400, 300, 60)); __line(66, __seg([352, 300], [400, 286], [448, 300])); }); await up(); await wait(1500); const ball = await page.evaluate(() => { const q = FaridaLiving.world.all[0], w = FaridaLiving.where(q); return { way: q.way, x: w.x, y: w.y }; });
    await page.evaluate(({ x, y }) => __pt('pointerdown', 67, x, y), ball); await wait(230); for (let i = 1; i <= 6; i++) { await page.evaluate(([x, y]) => __pt('pointermove', 67, x, y), [ball.x + i * 22, ball.y - i * 16]); await wait(16); } await page.evaluate(([x, y]) => __pt('pointerup', 67, x, y), [ball.x + 132, ball.y - 96]);
    const way = []; for (let i = 0; i < 14; i++) { await wait(90); way.push(await page.evaluate(() => { const q = FaridaLiving.world.all[0]; if (!q) return null; const w = FaridaLiving.where(q); return [Math.round(w.x), Math.round(w.y)]; })); }
    const good = way.filter(Boolean), top2 = good.reduce((m, p, i) => (p[1] < good[m][1] ? i : m), 0), low = Math.max(...good.slice(top2).map((p) => p[1])); check(good.length > 10 && good[3][0] > ball.x + 120 && good[top2][1] < ball.y - 110 && low > good[top2][1] + 110, 'B8: thrown, it flies up and on with the finger\'s speed, and falls: ' + JSON.stringify([ball, way])); await shot('b-ball');
    check(!errs.length, 'B: page errors: ' + errs.join(' | ')); await ctx.close();
  }

  // ==================================================================== C. a talk: she hears that it lives, her lines hang on it, her own drawing wakes, it takes the name she says
  if (!want || want === 'C') {
    const { ctx, page, errs, wait, up, shot } = await open(b);
    await page.evaluate(() => { __talk(); __car(560, 420, 1.2); }); await up(); await wait(1500);
    const said = await page.evaluate(() => ({ img: __got.img.slice(), said: __got.said.slice(), how: Ink.last.how, tr: JSON.stringify(Talk.S.tr) }));
    check(said.img.length === 1 && said.said.length === 1 && /وصحيت: بقت حية/.test(said.said[0]) && /التابلت فاكرها عربية/.test(said.said[0]) && /\n\nيا فريدة، بصي رسمت إيه! [^]*؟$/.test(said.said[0]) && said.how === 'talk' && /رسم بصباعه/.test(said.tr), 'C1: she gets the picture, that it woke, and what it is when the tablet is sure: ' + JSON.stringify(said).slice(0, 700));
    // what he asks her to add: she names it, the tablet draws it on the living car with his pen
    const ext = await page.evaluate(async () => { const r = await FaridaPlug.run(FaridaTablet.unfold({ name: 'draw', args: { where: 'over', add: 'flag' } })); const q = FaridaLiving.world.all[0]; return { r: r.result, box: !!document.getElementById('inkher'), more: q.more && q.more.length, until: Ink.herUntil - Date.now(), e: Ink.extended }; });
    check(/^ok: بترسميها دلوقتي قدامه بنفس قلمه: علم/.test(ext.r) && !ext.box && ext.more >= 2 && ext.e === 1 && ext.until > 2500, 'C2: a flag asked for is drawn on the living car: ' + JSON.stringify(ext));
    await page.waitForFunction(() => FaridaLiving.penLeft() === 0, null, { timeout: 8000 }).catch(() => {}); await wait(200); await shot('c-extend');
    const hang = await page.evaluate(async () => { const q = FaridaLiving.world.all[0], o = q.more[0], d = () => { const w = FaridaLiving.where(q); return { x: o.x[0], y: o.y[0], bx: w.x, by: w.y }; }; const a = d(); await new Promise((r) => setTimeout(r, 1500)); const z = d(); return { a, z, moved: Math.hypot(z.bx - a.bx, z.by - a.by), off: Math.hypot(z.x - z.bx - (a.x - a.bx), z.y - z.by - (a.y - a.by)) }; });
    check(hang.off < 40, 'C3: … and goes where it goes: ' + JSON.stringify(hang));
    // she has finished: the talk goes on, the car lives on (no smoke in the middle of its life)
    await page.evaluate(() => { Talk.S.aiAt = Date.now(); }); await wait(5500); const after = await page.evaluate(() => ({ is: __is(), sm: Ink.smokes })); check(after.is.length === 1 && !after.is[0].out && after.sm === 0, 'C4: she has answered: it lives on: ' + JSON.stringify(after)); await clean(page); await wait(300);

    // beside it: a sun by its name; something she has no doodle of: her voice's own lines, by the pen, no picture; and it wakes too
    await page.evaluate(() => { __talk(); __house(420, 430, 1); }); await up(); await wait(1500);
    const rep = await page.evaluate(async () => { const r = await FaridaPlug.run(FaridaTablet.unfold({ name: 'draw', args: { where: 'beside', add: 'sun' } })); return { r: r.result, box: !!document.getElementById('inkher') }; });
    await page.waitForFunction(() => FaridaLiving.world.all.length === 2 && FaridaLiving.penLeft() === 0, null, { timeout: 9000 }).catch(() => {}); await wait(500); const r2 = await page.evaluate(() => ({ is: __is(), hers: FaridaLiving.world.all.map((q) => !!q.hers), grow: FaridaLiving.world.all.map((q) => !!q.grow) })); await shot('c-reply');
    check(/^ok: .*شمس جنبها/.test(rep.r) && !rep.box && r2.is.length === 2 && r2.is[1].way === 'sun' && r2.hers[1] === true && !r2.hers[0] && !r2.grow[1], 'C5: a sun beside his house: her pen draws it, then it lives as well: ' + JSON.stringify([rep, r2]));
    const own = await page.evaluate(async () => { const r = await FaridaPlug.run(FaridaTablet.unfold({ name: 'draw', args: { where: 'beside', add: 'spaceship', svg: '<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#fff"/><path d="M20 70 L50 20 L80 70 Z" fill="#f6c" stroke="#fff"/><circle cx="50" cy="55" r="9" fill="#0f0"/></svg>' } })); const s = Array.from(document.querySelectorAll('svg')).filter((q) => /#f6c|#0f0/i.test(q.outerHTML)).map((q) => (q.closest('[id]') || q).id + ' ' + q.outerHTML.slice(0, 160)).join(' | '); await new Promise((r2) => setTimeout(r2, 400)); return { r: r.result, box: !!document.getElementById('inkher'), svg: s }; });
    await page.waitForFunction(() => FaridaLiving.penLeft() === 0 && FaridaLiving.world.all.length === 3, null, { timeout: 9000 }).catch(() => {}); const o2 = await page.evaluate(() => { const q = FaridaLiving.world.all[2]; return q && { m: q.P.m, hers: q.hers, w: q.w, his: FaridaLiving.world.all[0].w }; });
    check(/^ok/.test(own.r) && !own.box && own.svg === '' && o2 && o2.m === 2 && o2.hers && o2.w === o2.his, 'C6: what she has no doodle of: only its lines, by the same pen; no frame, no paint, no picture: ' + JSON.stringify([own, o2])); await shot('c-own');
    await clean(page); await wait(300); await page.evaluate(() => { __talk(); __house(420, 430, 1); }); await up(); await wait(1500);
    const words = await page.evaluate(async () => { const r = await FaridaPlug.run(FaridaTablet.unfold({ name: 'draw', args: { where: 'beside', svg: '<svg viewBox="0 0 100 100"><text x="20" y="50" fill="#fff" font-size="20">بيت حلو</text></svg>' } })); await new Promise((r2) => setTimeout(r2, 500)); return { r: r.result, big: !!Draw.busy }; }); check(/^اترسمت/.test(words.r) && words.big, 'C7: words asked for are shown as words: ' + JSON.stringify(words)); await page.evaluate(() => Draw.clear()); await wait(900);
    await clean(page); await wait(300);

    // the recogniser wasn't sure: it lives as what she calls it
    await page.evaluate(() => { __talk(); window.__of = FaridaSees.of; FaridaSees.of = () => ({ id: 'cup', p: .3, fam: FaridaSees.name('cup').fam, top: [['cup', .3], ['house', .2], ['ball', .1], ['bird', .1], ['cat', .1]], ms: 1 }); __line(71, __seg([560, 460], [600, 400], [660, 380], [720, 400], [740, 440], [700, 480], [620, 490], [560, 460])); __line(72, __seg([720, 400], [760, 380], [752, 410])); });
    const said0 = await page.evaluate(() => __got.said.length); await up(); await page.waitForFunction((n) => FaridaLiving.world.all.length === 1 && __got.said.length > n, said0, { timeout: 15000 }).catch(() => {}); await wait(600); const c1 = await page.evaluate(() => ({ is: __is(), said: __got.said[__got.said.length - 1] })); await page.evaluate(() => { Talk.S.aiTurn = 'الله! دي عصفورة حلوة أوي!'; Talk.S.aiAt = Date.now() + 5; }); await page.waitForFunction(() => { if (FaridaLiving.S.turned === 1) return true; Talk.S.aiAt = Date.now() + 5; return false; }, null, { timeout: 12000, polling: 400 }).catch(() => {});   // (her voice goes on, as it does: on a slow machine the tablet begins to listen for it only after her first word)
     await wait(200); const c2 = await page.evaluate(() => ({ is: __is(), t: FaridaLiving.S.turned })); await page.evaluate(() => { FaridaSees.of = __of; Talk.S.aiTurn = ''; });
    check(c1.is[0].id === 'cup' && !/كوباية/.test(c1.said) && c2.is.length === 1 && c2.is[0].id === 'bird' && c2.t === 1, 'C8: she says «عصفورة»: it is a bird from then on, where it stands: ' + JSON.stringify([c1.is, c2])); await shot('c-bird');
    check(!errs.length, 'C: page errors: ' + errs.join(' | ')); await ctx.close();
  }

  // ==================================================================== D. how it ends, and that nothing of it stays
  if (!want || want === 'D') {
    const { ctx, page, errs, wait, up } = await open(b);
    await page.evaluate(() => { Talk.open = () => Promise.resolve(false); });
    const wake = async () => { await page.evaluate(() => { Ink.clear(); FaridaLiving.clear(); __car(640, 420, 1.1); }); const ok = await up(); await wait(1200); return ok; };
    const none = async (ms) => { await wait(ms || 900); return page.evaluate(() => ({ n: FaridaLiving.world.all.length, lit: __lit(), ink: __ink() })); };
    // a game, a photo, a meeting, her sleep, another screen: each needs the screen at once
    for (const [name, on, off] of [
      ['her pad / a game', () => { Object.defineProperty(Draw, 'taken', { configurable: true, get: () => true }); }, () => { delete Draw.taken; Object.defineProperty(Draw, 'taken', { configurable: true, get: () => false }); }],
      ['a photo', () => { window.__ph = Object.getOwnPropertyDescriptor(Photo, 'busy'); Object.defineProperty(Photo, 'busy', { configurable: true, get: () => true }); }, () => { Object.defineProperty(Photo, 'busy', window.__ph || { configurable: true, value: false }); }],
      ['her sleep', () => { window.FaridaAsleep = true; }, () => { window.FaridaAsleep = false; }],
      ['the clock / the cameras in front', () => { Face.full = false; }, () => { Face.full = true; }],
    ]) { const ok = await wake(); await page.evaluate(on); const q = await none(); await page.evaluate(off); check(ok && q.n === 0 && q.lit === 0 && q.ink === 0, 'D1: ' + name + ' needs the screen: the drawing is gone at once: ' + JSON.stringify([ok, q])); }
    // the app is left / the screen goes dark: nothing of it is there after it
    { const ok = await wake(); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); }); await wait(150); await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); }); const q = await none(300); check(ok && q.n === 0 && q.lit === 0, 'D2: the screen off: nothing of it is there after it: ' + JSON.stringify([ok, q])); }
    // its time is over: a car drives off by itself, a house goes in smoke
    { const ok = await wake(); await page.evaluate(() => { const q = FaridaLiving.world.all[0]; q.life = q.t; }); await wait(400); const l = await page.evaluate(() => __is()); await page.waitForFunction(() => !FaridaLiving.world.all.length, null, { timeout: 14000 }).catch(() => {}); const q = await none(2400); check(ok && l.length === 1 && l[0].leave && q.n === 0 && q.lit === 0, 'D3: its time is over: the car drives off the screen: ' + JSON.stringify([l, q])); }
    { await page.evaluate(() => { Ink.clear(); FaridaLiving.clear(); __house(640, 430, 1.1); }); await up(); await wait(1200); await page.evaluate(() => { const q = FaridaLiving.world.all[0]; q.life = q.t; window.__sm = FaridaLiving.S.smokes || 0; }); await wait(300); const sm = await page.evaluate(() => (FaridaLiving.S.smokes || 0) - __sm); await page.waitForFunction(() => !FaridaLiving.world.all.length, null, { timeout: 6000 }).catch(() => {}); const q = await none(2200); check(sm === 1 && q.n === 0 && q.lit === 0, 'D4: … and a house goes in smoke: ' + JSON.stringify([sm, q])); }
    // no loop runs on with nothing there; the heartbeat says what happened, in few letters
    { const f = await page.evaluate(async () => { let n = 0; const raf = window.requestAnimationFrame, d = FaridaLiving.draw; FaridaLiving.draw = function () { n++; return d.apply(this, arguments); }; await new Promise((r) => setTimeout(r, 700)); FaridaLiving.draw = d; return { n, hb: FaridaLiving.hb() }; }); check(f.n === 0 && /^\d+(\.\d+){6}$/.test(f.hb) && f.hb.length <= 24, 'D5: nothing there, nothing runs; the heartbeat: ' + JSON.stringify(f)); }
    check(!errs.length, 'D: page errors: ' + errs.join(' | ')); await ctx.close();
  }

  // ==================================================================== E. more than one finger, and a touch at the wrong moment
  if (!want || want === 'E') {
    const { ctx, page, errs, wait, up, shot } = await open(b);
    await page.evaluate(() => { __got.opens = []; Talk.open = (f, k, why) => { __got.opens.push(why); return Promise.resolve(false); }; });
    const fresh = async () => { await clean(page); await wait(350); await page.evaluate(() => { __got.opens = []; __got.d = Ink.drawings; __got.back = FaridaLiving.S.back; __got.t = FaridaLiving.S.touch; if (Shush.silent) Shush.off('test'); }); };
    const now = () => page.evaluate(() => ({ is: __is(), st: FaridaLiving.world.all.map((q) => q.strokes.length), d: Ink.drawings - __got.d, back: FaridaLiving.S.back - __got.back, t: FaridaLiving.S.touch - __got.t, sil: !!Shush.silent, opens: __got.opens.slice(), ink: __ink() }));

    // a poke while it wakes: it goes on waking, no dot is drawn on it, she is told once
    await fresh(); await page.evaluate(() => __car(640, 420, 1.2)); await up(); await wait(260); await page.evaluate(() => __tap(81, 640, 420)); await wait(420); const e1 = await now(); await wait(2300); const e1b = await now();
    check(e1.is.length === 1 && e1.st[0] === 3 && !e1.back && e1.ink === 0 && e1.t === 1, 'E1: poked while it wakes: it wakes on, with no dot: ' + JSON.stringify(e1)); check(e1b.d === 1 && e1b.is.length === 1 && e1b.st[0] === 3, 'E1b: … and she sees it once: ' + JSON.stringify(e1b));
    // held while it wakes: the finger has it as soon as it is awake
    await fresh(); await page.evaluate(() => __palm(640, 420, 1.2)); await up(); await wait(200); await page.evaluate(() => __pt('pointerdown', 82, 640, 350)); await wait(1500); const e2 = await now(); await page.evaluate(() => __pt('pointerup', 82, 640, 350)); await wait(1600); const e2b = await now();
    check(e2.is.length === 1 && e2.is[0].held && !e2.back && !e2.ink, 'E2: a finger that rests on it while it wakes holds it: ' + JSON.stringify(e2)); check(e2b.is.length === 1 && !e2b.is[0].held && e2b.d === 1, 'E2b: … let go, it lives on, and she is told of it once: ' + JSON.stringify(e2b));
    // a tap far from it while it wakes is hers, and stops nothing
    await fresh(); await page.evaluate(() => __car(360, 520, 1)); await up(); await wait(260); await page.evaluate(() => __tap(83, 1100, 250)); await wait(2600); const e3 = await now(); check(e3.is.length === 1 && !e3.back && e3.d === 1, 'E3: a tap beside it stops nothing: ' + JSON.stringify(e3));

    // two children draw at the same time, one on each side: both drawings are whole, and both wake
    await fresh(); await page.evaluate(async () => {
      const no = { isPrimary: false }, L = __seg([200, 480], [200, 360], [400, 360], [400, 480], [200, 480]), R = __seg([860, 480], [960, 340], [1060, 480], [860, 480]), nap = (ms) => new Promise((r) => setTimeout(r, ms));
      __pt('pointerdown', 91, ...L[0]); for (let i = 1; i < 20; i++) __pt('pointermove', 91, ...L[i]); __pt('pointerdown', 92, ...R[0], no);
      for (let i = 1; i < Math.max(L.length, R.length); i++) { if (L[i + 19]) __pt('pointermove', 91, ...L[i + 19]); if (R[i]) __pt('pointermove', 92, ...R[i], no); if (i % 12 === 0) await nap(16); }
      __pt('pointerup', 91, ...L[L.length - 1]); await nap(60); __pt('pointerup', 92, ...R[R.length - 1], no); await nap(200);
      __line(93, __seg([180, 360], [300, 270], [420, 360])); __line(94, __ring(960, 300, 44)); });
    const e4 = await page.evaluate(() => ({ n: Ink.strokes, ink: __ink(), two: Face.touches().fingers, ex: Face.expression })); await shot('e-two-hands'); await up(); await wait(2600); const e4b = await now(); await shot('e-two-woke');
    check(e4.ink > 200 && !e4.two, 'E4: two children draw at once: no line is lost: ' + JSON.stringify(e4)); check(e4b.is.length === 2 && e4b.st.reduce((a, q) => a + q, 0) === 4 && e4b.d === 1, 'E4b: … and what each drew wakes: ' + JSON.stringify(e4b));

    // the hand that draws rests on the glass: the line goes on, nothing is drawn by it, and her «peek-a-boo» stays away
    await fresh(); const e5 = await page.evaluate(async () => { const n0 = Ink.strokes, no = { isPrimary: false, width: 60, height: 70 }, L = __ring(560, 400, 120), nap = (ms) => new Promise((r) => setTimeout(r, ms)); __pt('pointerdown', 95, ...L[0]); for (let i = 1; i < L.length; i++) { __pt('pointermove', 95, ...L[i]); if (i === 14) { __pt('pointerdown', 96, L[i][0] + 60, L[i][1] + 95, no); } if (i > 14 && i < 34 && i % 3 === 0) __pt('pointermove', 96, L[14][0] + 60 + i, L[14][1] + 95, no); if (i === 34) __pt('pointerup', 96, L[14][0] + 94, L[14][1] + 95, no); if (i % 10 === 0) await nap(16); } __pt('pointerup', 95, ...L[L.length - 1]); return { n: Ink.strokes - n0, ink: __ink(), peek: Face.touches().peek, f: Face.touches().fingers }; });
    check(e5.n === 1 && e5.ink > 100 && !e5.peek && !e5.f, 'E5: a palm resting beside the pen breaks nothing: ' + JSON.stringify(e5));

    // one child holds what lives while the other draws beside it
    await fresh(); await page.evaluate(() => __palm(300, 430, 1.1)); await up(); await wait(1700); const e6 = await page.evaluate(async () => { const nap = (ms) => new Promise((r) => setTimeout(r, ms)), P = FaridaLiving.world.all[0].P; let k = 0; for (let i = 0; i < P.n; i++) if (P.y[i] < P.y[k]) k = i; const x = P.x[k], y = P.y[k], n0 = Ink.strokes, no = { isPrimary: false }; __pt('pointerdown', 101, x, y); await nap(260); __pt('pointermove', 101, x + 30, y + 8);
      const L = __ring(900, 400, 90); __pt('pointerdown', 102, ...L[0], no); for (let i = 1; i < L.length; i++) { __pt('pointermove', 102, ...L[i], no); if (i % 8 === 0) await nap(16); } __pt('pointerup', 102, ...L[L.length - 1], no); const held = __is()[0].held; __pt('pointerup', 101, x + 30, y + 8); return { held, n: Ink.strokes - n0, ink: __ink() }; });
    check(e6.held && e6.n === 1 && e6.ink > 60, 'E6: one holds the palm, the other draws beside it: ' + JSON.stringify(e6));

    // a pat on her head, then her double tap: silent, as always; two pats are no drawing to talk about
    await fresh(); const pat = (id, y) => page.evaluate(([id, y]) => __line(id, __seg([470, y], [800, y - 6], [480, y + 4], [790, y])), [id, y]); await pat(111, 120); await wait(600); await page.evaluate(() => __tap(112, 640, 124)); await wait(140); await page.evaluate(() => __tap(113, 642, 126)); await wait(700); const e7 = await now(); check(e7.sil, 'E7: a pat, then two taps: «silent» as always: ' + JSON.stringify(e7));
    await fresh(); await wait(1300); await page.evaluate(() => { __got.opens = []; }); await pat(114, 118); await wait(500); await pat(115, 126); await wait(4900); const e8 = await now(); check(!e8.opens.includes('ink') && !e8.is.length && !e8.d, 'E8: two pats on her head are no drawing: ' + JSON.stringify(e8));

    // the last lines are still going in smoke when she draws again: nothing of the new line is lost
    await fresh(); await wait(1300); await pat(116, 118); await page.waitForFunction((n) => Ink.smokes > n, await page.evaluate(() => Ink.smokes), { timeout: 9000 }).catch(() => {}); const e8b = await page.evaluate(async () => { const n0 = Ink.strokes, i0 = __ink(); __house(640, 430, 1.1); const i1 = __ink(); await new Promise((r) => setTimeout(r, 2000)); return { n: Ink.strokes - n0, i0, i1, i2: __ink() }; }); await up(); await wait(1300); const e8c = await now(); check(e8b.n === 3 && e8b.i1 > 100 && Math.abs(e8b.i2 - e8b.i1) < e8b.i1 * .1 && e8c.is.length === 1, 'E8b: a drawing begun while the last one still smokes is all there, and wakes: ' + JSON.stringify([e8b, e8c]));

    // a finger beside it while she draws beside it: she goes on, his lives on, nothing waits for ever
    await fresh(); await page.evaluate(() => { __talk(); __house(400, 430, 1); }); await up(); await wait(1600);
    await page.evaluate(() => FaridaPlug.run(FaridaTablet.unfold({ name: 'draw', args: { where: 'beside', add: 'flower' } }))); await wait(500); await page.evaluate(() => __pt('pointerdown', 121, 1150, 250)); await wait(700); await page.evaluate(() => { __pt('pointerup', 121, 1150, 250); Talk.S.aiAt = Date.now(); }); await page.waitForFunction(() => FaridaLiving.penLeft() === 0, null, { timeout: 9000 }).catch(() => {}); await wait(300); const e9b = await page.evaluate(() => ({ is: __is(), grow: FaridaLiving.world.all.map((q) => !!q.grow), busy: Ink.busy() }));
    check(e9b.is.length === 2 && !e9b.grow[1] && !e9b.busy, 'E9: a touch while she draws: her flower is finished and lives, his house too: ' + JSON.stringify(e9b)); await page.evaluate(() => { Talk.S.state = 'idle'; Talk.S.live = null; });

    // her own posters / a show of hers has the screen: it isn't woken under it
    await fresh(); const e10 = await page.evaluate(() => { const had = Object.getOwnPropertyDescriptor(Kids, 'open'); if (had && !had.configurable) return false; Object.defineProperty(Kids, 'open', { configurable: true, get: () => true }); window.__kids = had; const r = FaridaLiving.busyWith(); return r; }); await page.evaluate(() => __car(640, 420, 1)); await wait(3900); const e10b = await now(); await page.evaluate(() => { if (window.__kids) Object.defineProperty(Kids, 'open', __kids); else delete Kids.open; }); check(e10 === 'posters' && !e10b.is.length, 'E10: under her posters nothing wakes: ' + JSON.stringify([e10, e10b]));
    check(!errs.length, 'E: page errors: ' + errs.join(' | ')); await ctx.close();
  }

  // ==================================================================== F. build 94: she goes on with his drawing in his own pen, line by line, in front of him
  if (!want || want === 'F') {
    const { ctx, page, errs, wait, up, shot } = await open(b);
    const start = async (how, draw, talk) => { await clean(page); await wait(250); await page.evaluate(([how, talk]) => { __got.said = []; __got.img = []; Ink.how = how; if (talk) __talk(); else { Talk.S.state = 'idle'; Talk.S.live = null; } }, [how, talk !== false]); await page.evaluate(draw); return up(); };
    const pen = () => page.waitForFunction(() => FaridaLiving.penLeft() === 0, null, { timeout: 9000 }).then(() => true, () => false);
    // (a lone circle in a talk is told as his own words; the closed wall of a house, a car's wheels are no «دايرة»)
    await start('talk', () => __line(68, __ring(640, 400, 110))); const f0 = await page.waitForFunction(() => __got.said.length, null, { timeout: 3000 }).then(() => page.evaluate(() => __got.said.slice()), () => []); check(f0.length === 1 && /^drawn:.*رسمتلك دايرة/.test(f0[0]), 'F0: a circle alone: she is told of a circle: ' + JSON.stringify(f0));
    // on it: she begins the moment he is done, one line after the other
    await start('on', () => __house(640, 430, 1.4)); await page.waitForFunction(() => FaridaLiving.world.all[0] && FaridaLiving.world.all[0].more, null, { timeout: 4000 }).catch(() => {});
    const f1 = await page.evaluate(async () => { const t = performance.now() - __up, q = FaridaLiving.world.all[0], l = FaridaLiving.penLeft(), show = () => q.more.map((o) => o.n), a = show(); await new Promise((r) => setTimeout(r, l * 500)); return { t, l, a, b: show(), n: q.more.map((o) => o.p.length), said: __got.said[0], tip: !!FaridaLiving.tip(), svg: !!document.getElementById('inkher') }; }); await shot('f-on-half');
    const done = f1.b.filter((v, i) => v >= f1.n[i]).length; check(f1.t > 3800 && f1.t < 5200 && f1.l > .4 && f1.l < 6 && f1.n.length >= 2 && done >= 1 && done < f1.n.length && !f1.svg, 'F1: 4 s after his finger has left she begins on it, line after line (half way some are there, some not yet): ' + JSON.stringify(Object.assign({}, f1, { said: '' })));
    check(/وإنتي بتزوّدي عليها دلوقتي بنفس قلمه: [^.]{3,}\./.test(f1.said) && /ماتناديش أي أداة/.test(f1.said) && /وزوّدتيلي عليها إيه؟$/.test(f1.said) && !/svg|viewBox|draw/i.test(f1.said), 'F2: her voice is told what she is drawing, she only talks of it: ' + f1.said);
    await pen(); await wait(250); await shot('f-on');
    // … and they are his lines: the white core and the glow of the same rainbow, as wide as his
    const look = await page.evaluate(() => { const q = FaridaLiving.world.all[0], c = document.getElementById('living'), g = c.getContext('2d'), k = c.width / innerWidth, d = g.getImageData(0, 0, c.width, c.height).data, at = (x, y) => { const i = (Math.round(y * k) * c.width + Math.round(x * k)) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
      // across a line at a point of it: how wide it is lit, how white the middle, how much colour beside it
      const across = (X, Y, i, n) => { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), dx = X[b] - X[a], dy = Y[b] - Y[a], l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l; let w = 0; for (let s = -1; s <= 1; s += 2) for (let u = 0; u < 9; u += .5) { const p = at(X[i] + nx * u * s, Y[i] + ny * u * s); if (p[3] < 200) break; w += .5; } const m = at(X[i], Y[i]), e = at(X[i] + nx * 2.6, Y[i] + ny * 2.6); return { w, white: Math.min(m[0], m[1], m[2]), sat: Math.max(e[0], e[1], e[2]) - Math.min(e[0], e[1], e[2]) }; };
      const med = (l, f) => l.map(f).sort((a, b) => a - b)[l.length >> 1], his = [], hers = []; for (let i = 6; i < q.P.n - 6; i += 9) his.push(across(q.P.x, q.P.y, i, q.P.n)); const alone = (o, i) => { for (const z of q.more) if (z !== o) for (let j = 0; j < z.n; j++) if (Math.hypot(z.x[j] - o.x[i], z.y[j] - o.y[i]) < 16) return 0; for (let j = 0; j < o.n; j++) if (Math.abs(j - i) > 6 && Math.hypot(o.x[j] - o.x[i], o.y[j] - o.y[i]) < 16) return 0; for (let j = 0; j < q.P.n; j++) if (Math.hypot(q.P.x[j] - o.x[i], q.P.y[j] - o.y[i]) < 16) return 0; return 1; };
      for (const o of q.more) for (let i = 3; i < o.n - 3; i += 4) hers.push(Object.assign(across(o.x, o.y, i, o.n), { free: alone(o, i) }));
      const low = (l, f) => l.map(f).sort((a, b) => a - b)[l.length >> 2];   // (the bars of a window lie so near each other that their light runs together: the free pieces tell how wide a line is)
      const sum = (l) => ({ n: l.length, free: l.filter((p) => p.free).length, w: low(l.some((p) => p.free) ? l.filter((p) => p.free) : l, (p) => p.w), white: med(l, (p) => p.white), sat: med(l, (p) => p.sat) }); return { his: sum(his), hers: sum(hers), hue: q.more.map((o) => Math.round(o.h0)) }; });
    check(look.hers.n >= 8 && Math.abs(look.hers.w - look.his.w) <= 1.5 && Math.abs(look.hers.white - look.his.white) < 40 && look.hers.white > 150 && look.hers.sat > 60 && Math.abs(look.hers.sat - look.his.sat) < 90, 'F3: on the glass her lines look like his: ' + JSON.stringify(look));

    // beside it: a thing of its own, drawn line by line by the same pen, and then it lives
    await start('by', () => __house(420, 430, 1.1)); await page.waitForFunction(() => FaridaLiving.world.all.length === 2, null, { timeout: 5000 }).catch(() => {});
    const f4 = await page.evaluate(async () => { const q = FaridaLiving.world.all[1]; if (!q) return null; const a = q.P.show, l = FaridaLiving.penLeft(); await new Promise((r) => setTimeout(r, l * 500)); const m = q.P.show; return { a, m, n: q.P.n, l, w: q.w === FaridaLiving.world.all[0].w, on: !!FaridaLiving.world.all[0].more, said: __got.said[0], hers: q.hers }; }); await shot('f-by-half'); await pen(); await wait(700); const f4b = await page.evaluate(() => { const [p, q] = FaridaLiving.world.all, B = (P) => { let l = 1e9, r = -1e9; for (let i = 0; i < P.n; i++) { l = Math.min(l, P.x[i]); r = Math.max(r, P.x[i]); } return [Math.round(l), Math.round(r)]; }; return { his: B(p.P), hers: B(q.P), grow: !!q.grow, show: q.P.show, is: __is() }; }); await shot('f-by');
    check(f4 && f4.a < f4.n * .3 && f4.m > f4.a && f4.m < f4.n && f4.w && f4.hers && !f4.on && /وجنبها|جنبها/.test(f4.said) && !f4b.grow && f4b.is.length === 2 && (f4b.hers[0] > f4b.his[0] + 60 || f4b.hers[1] < f4b.his[1] - 60), 'F4: a thing beside it is drawn line by line, then it lives: ' + JSON.stringify([f4, f4b]));

    // this time only words; and with nobody to say a word (silent) her pen draws all the same
    await start('talk', () => __car(560, 420, 1.2)); await page.waitForFunction(() => __got.said.length, null, { timeout: 5000 }).catch(() => {}); await wait(900); const f5 = await page.evaluate(() => ({ n: FaridaLiving.world.all.length, more: !!FaridaLiving.world.all[0].more, said: __got.said[0] })); check(f5.n === 1 && !f5.more && !/بنفس قلمه/.test(f5.said) && /وإيه رأيك فيها؟$/.test(f5.said), 'F5: sometimes only words: ' + JSON.stringify(f5));
    await page.evaluate(() => { window.__opened = 0; Talk.__open = Talk.open; Talk.open = () => { __opened++; return Promise.resolve(false); }; }); await start('talk', () => __car(560, 420, 1.2), false); await page.evaluate(() => { Ink.how = 'on'; }); await wait(1500); const f6 = await page.evaluate(() => ({ how: Ink.last.how, more: FaridaLiving.world.all[0] && (FaridaLiving.world.all[0].more || []).length, opened: __opened })); check(f6.opened === 1 && f6.more >= 1, 'F6: silent, asleep, no minutes: no word, but her pen goes on with it: ' + JSON.stringify(f6));

    // he draws on while she draws: both go on; the screen is taken away: nothing of hers stays in the air
    await start('on', () => __house(420, 430, 1.2)); await page.waitForFunction(() => FaridaLiving.world.all[0] && FaridaLiving.world.all[0].more, null, { timeout: 4000 }).catch(() => {}); await page.evaluate(() => __house(900, 440, 1)); const f7 = await page.evaluate(() => ({ ink: __ink(), left: FaridaLiving.penLeft() })); await page.waitForFunction(() => FaridaLiving.world.all.length === 2, null, { timeout: 6000 }).catch(() => {}); await wait(1600); const f7b = await page.evaluate(() => FaridaLiving.world.all.map((q) => [q.id, (q.more || []).length, !!q.out])); await shot('f-two'); check(f7.ink > 100 && f7.left > 0 && f7b.length === 2 && f7b[0][1] >= 2 && !f7b[0][2], 'F7: he draws a second house while she still draws on the first: both are there: ' + JSON.stringify([f7, f7b]));
    await start('both', () => __house(420, 430, 1.2)); await page.waitForFunction(() => FaridaLiving.world.all[0] && FaridaLiving.world.all[0].more, null, { timeout: 4000 }).catch(() => {}); await page.evaluate(() => { Object.defineProperty(Draw, 'taken', { configurable: true, get: () => true }); }); await page.waitForFunction(() => !FaridaLiving.world.all.length, null, { timeout: 5000 }).catch(() => {}); await wait(300); const f8 = await page.evaluate(() => ({ n: FaridaLiving.world.all.length, lit: __lit(), left: FaridaLiving.penLeft(), tip: !!FaridaLiving.tip() })); await wait(2500); const f8b = await page.evaluate(() => ({ n: FaridaLiving.world.all.length, lit: __lit() })); await page.evaluate(() => { delete Draw.taken; Object.defineProperty(Draw, 'taken', { configurable: true, get: () => false }); });
    check(f8.n === 0 && f8.left === 0 && !f8.tip && f8b.n === 0 && f8b.lit === 0, 'F8: a game takes the screen while she draws: all of it ends, nothing comes later: ' + JSON.stringify([f8, f8b]));

    // a finger on a line of hers is a finger on the drawing; and «draw a cat» on an empty screen is her pen as well
    await start('talk', () => __house(640, 440, 1.3)); await wait(1300); const f9 = await page.evaluate(async () => { const r = Ink.answer({ mode: 'extend', add: 'flag' }); await new Promise((q) => setTimeout(q, FaridaLiving.penLeft() * 1000 + 300)); const q = FaridaLiving.world.all[0], o = q.more && q.more.slice().sort((a, b) => a.y[0] - b.y[0])[0]; if (!o) return { r }; const i = o.n >> 1, x = o.x[i], y = o.y[i], h = FaridaLiving.at(x, y); return { r: r.result, on: !!h && h.b === q, d: h && h.d, own: Math.min(...Array.from(q.P.x, (v, j) => Math.hypot(v - x, q.P.y[j] - y))) }; }); check(f9.on && f9.d < 6 && f9.own > 40, 'F9: a finger on her flag holds the house: ' + JSON.stringify(f9));
    await clean(page); await wait(400); const f10 = await page.evaluate(async () => { __talk(); const r = await FaridaPlug.run(FaridaTablet.unfold({ name: 'draw', args: { add: 'cat' } })); return { r: r.result, n: FaridaLiving.world.all.length, big: !!Draw.busy }; }); await pen(); await wait(500); const f10b = await page.evaluate(() => ({ is: __is(), w: FaridaLiving.world.all[0] && FaridaLiving.world.all[0].w })); await shot('f-cat'); check(/^ok/.test(f10.r) && f10.n === 1 && !f10.big && f10b.is[0].id === 'cat' && f10b.w > 6, 'F10: «ارسميلي قطة» on an empty screen: by the same pen, and it lives: ' + JSON.stringify([f10, f10b]));
    // what he drew himself is nothing to add (her voice's own «house details», «house beside», Dec 24): her pen chooses; «واحد تاني زيه» is one more of it; «كمّليها إنتي» = her pen chooses at once
    const mine = () => page.evaluate(() => { const l = FaridaLiving.world.all; return { ids: l.map((q) => q.id), more: (l[0].more || []).length, said: (FaridaAdds.S.last || '') }; });
    await start('talk', () => __house(640, 440, 1.3)); await wait(1300); const g1 = await page.evaluate(() => Ink.answer({ mode: 'extend', add: 'house details' }).result); await pen(); const g2 = await mine(); check(/^ok/.test(g1) && g2.ids.length === 1 && g2.more > 0 && !/house/.test(g2.said), 'F12: «house details» on his house: something that suits it, no second house: ' + JSON.stringify([g1, g2]));
    await start('talk', () => __house(420, 440, 1.2)); await wait(1300); const g3 = await page.evaluate(() => { Talk.S.cur = { words: 'كمليها' }; return Ink.answer({ mode: 'reply', add: 'house beside' }).result; }); await pen(); const g4 = await mine(); check(/^ok/.test(g3) && g4.ids.length === 2 && g4.ids.filter((x) => x === 'house').length === 1, 'F13: «house beside»: something else beside it: ' + JSON.stringify([g3, g4]));
    await start('talk', () => __house(420, 440, 1.2)); await wait(1300); const g5 = await page.evaluate(() => { Talk.S.cur = { words: 'ارسمي بيت تاني جنبه' }; return Ink.answer({ mode: 'reply', add: 'house' }).result; }); await pen(); const g6 = await mine(); check(/^ok/.test(g5) && g6.ids.length === 2 && g6.ids.filter((x) => x === 'house').length === 2, 'F14: «بيت تاني جنبه»: a second house: ' + JSON.stringify([g5, g6]));
    await start('talk', () => __house(420, 440, 1.2)); await wait(1300); const g7 = await page.evaluate(() => [Ink.wish({ names: [], put: true, how: {}, free: 'on' })]); await pen(); const g8 = await mine(); const g9 = await page.evaluate(() => Ink.wish({ names: [], put: true, how: {}, free: 'by' })); await pen(); const g10 = await mine(); check(!!g7[0] && g8.ids.length === 1 && g8.more > 0 && !!g9 && g10.ids.length === 2, 'F15: «كمّليها إنتي»: on it, and «حاجة جنبها» beside it: ' + JSON.stringify([g7, g8, g9, g10]));
    await clean(page); await wait(400); const g11 = await page.evaluate(() => Ink.wish({ names: [], put: true, how: {}, free: 'on' })); check(g11 === '', 'F15: with nothing there nothing is drawn: ' + JSON.stringify(g11)); await page.evaluate(() => { Talk.S.cur = null; });
    // not a thing she knows, or no place: an honest word with what she can
    const f11 = await page.evaluate(async () => { const a = Ink.answer({ mode: 'extend', add: 'zeppelin' }), b = Ink.answer({ mode: 'reply', add: '' }); return [a.result, b.result.slice(0, 60)]; }); check(/مش من الحاجات/.test(f11[0]) && /تعرفي ترسمي: /.test(f11[0]), 'F11: what she can\'t draw she says, with what she can: ' + JSON.stringify(f11));
    check(!errs.length, 'F: page errors: ' + errs.join(' | ')); await ctx.close();
  }

  // ---- G (Dec 24, 13:39: a fish and a hen were asked for, moving): what is asked for by its name her pen draws at once, no Google in it: talk.js drawAsked → living-ask.js → ink.js → living-pen.js
  if (!want || want === 'G') {
    const { page, ctx, errs } = await open(b), wait = (ms) => page.waitForTimeout(ms), shot = (name) => (SHOT ? page.screenshot({ path: path.join(SHOT, name + '.png') }) : null), pen = () => page.waitForFunction(() => FaridaLiving.penLeft() === 0, null, { timeout: 16000 }).then(() => true, () => false);
    const ask = (t, keep) => page.evaluate(async ({ t, keep }) => { if (!keep) { Ink.clear(); FaridaLiving.clear(); await new Promise((r) => setTimeout(r, 250)); } if (Talk.S.state !== 'open') __talk(); const u = Talk.S.cur = { words: t, first: false }, at = performance.now(), note = Talk.drawAsked(u, t), ms = performance.now() - at; await new Promise((r) => setTimeout(r, 650)); const L = FaridaLiving; return { note: note.slice(0, 110), ms: Math.round(ms * 10) / 10, drew: u.drew, left: Math.round(L.penLeft() * 10) / 10, n: L.world.all.length, mode: FaridaUI.mode }; }, { t, keep }), is = () => page.evaluate(() => FaridaLiving.world.all.map((q) => ({ as: q.as, id: q.id, way: q.way, w: Math.round(q.w * 10) / 10, out: !!q.out, grow: !!q.grow, x: Math.round(q.P.x[0]), hues: new Set(q.strokes.map((s) => s.h0 + '/' + s.turn)).size, more: (q.more || []).length })));
    await page.evaluate(() => { Ink.how = 'talk'; window.__snd = []; const s = FaridaLiving.snd; FaridaLiving.snd = (q, k, v) => { __snd.push(k + ':' + (q.as || q.id)); return s && s(q, k, v); }; });

    const g1 = await ask('ارسميلي ديك وبابا نويل'); await wait(900); await shot('g-half'); const g1p = await pen(); await wait(400); const g1a = await is(); await shot('g-born'); await wait(4200); const g1b = await is(), snd = await page.evaluate(() => __snd); await shot('g-live');
    check(/بترسمي دلوقتي بقلمك على الشاشة قدامه: ديك وبابا نويل/.test(g1.note) && g1.drew.join() === 'rooster,santa' && g1.left > 2 && g1p && g1a.map((q) => q.as).join() === 'rooster,santa' && g1a.every((q) => !q.grow && !q.out && q.w > 6) && g1b.length === 2, 'G1: a rooster and Santa, drawn by her pen: ' + JSON.stringify([g1, g1a, g1b]));
    check(g1.ms < 60, 'G1: understood at once: ' + g1.ms + ' ms'); check(snd.includes('wake:rooster') && snd.includes('wake:santa'), 'G1: each wakes with its own voice: ' + snd.slice(0, 8)); check(g1a.some((q, i) => g1b[i] && Math.abs(q.x - g1b[i].x) > 4), 'G1: they move by themselves: ' + JSON.stringify([g1a.map((q) => q.x), g1b.map((q) => q.x)]));

    // one more of it, beside them; and a red flower is red
    const g2 = await ask('ارسميلي وردة حمرا'); await pen(); await wait(300); const g2a = await is(), red = await page.evaluate(() => { const c = document.getElementById('living'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let r = 0, other = 0; for (let i = 0; i < d.length; i += 4) { if (d[i + 3] < 120) continue; const a = d[i], g = d[i + 1], b2 = d[i + 2], m = Math.max(a, g, b2), n = Math.min(a, g, b2); if (m - n < 70) continue; if (a === m && a - Math.max(g, b2) > 40) r++; else other++; } return [r, other]; }); await shot('g-red');
    check(g2a.length === 1 && g2a[0].as === 'flower' && g2a[0].hues === 1 && red[0] > 300 && red[1] < red[0] * .05, 'G2: a red flower is red: ' + JSON.stringify([g2a, red]));

    // a clock on her screen gives way; on somebody's own drawing: a sun beside it, a door on it
    await page.evaluate(() => { Ink.clear(); FaridaLiving.clear(); FaridaUI.show('clock'); }); await page.waitForFunction(() => FaridaUI.mode === 'clock', null, { timeout: 4000 }).catch(() => {}); await wait(900); const g3 = await ask('ارسميلي قطة', true); await wait(700); g3.mode = await page.evaluate(() => FaridaUI.mode); await pen(); const g3a = await is(); check(g3.mode === 'face' && g3a.length === 1 && g3a[0].id === 'cat', 'G3: her face comes back from the clock, and the cat is drawn: ' + JSON.stringify([g3, g3a]));
    await page.evaluate(() => { Ink.clear(); FaridaLiving.clear(); }); await wait(400); await page.evaluate(() => { Talk.S.state = 'idle'; Talk.S.live = null; Talk.open = () => Promise.resolve(false); __house(560, 430, 1.2); }); await page.waitForFunction(() => FaridaLiving.world.all.length === 1, null, { timeout: 7000 }).catch(() => {}); await wait(1500);
    const g4 = await ask('زوديلها شمس وحطيلها باب', true); await pen(); await wait(500); const g4a = await is(); await shot('g-house'); check(g4a.length === 2 && g4a[0].id === 'house' && g4a[0].more >= 1 && g4a[1].as === 'sun', 'G4: on his house: a door, and a sun beside it: ' + JSON.stringify([g4, g4a]));
    check(!errs.length, 'G: page errors: ' + errs.join(' | ')); await ctx.close();
  }

  await b.close();
  if (fails.length) { console.log(fails.join('\n')); process.exit(1); }
  console.log('no errors (' + n + ' checks)');
})().catch((e) => { console.log(fails.join('\n')); console.log('crash: ' + (e && e.stack || e)); process.exit(1); });
