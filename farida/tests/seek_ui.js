// Hide and seek with her camera (build 97) on the real page: index.html from the APK's assets in Chromium (Playwright), her front camera a made-up room drawn on a canvas (a curtain, a sofa,
// a door, a child who runs), Google made up (fake_live.js), her kept sentences the real recordings, really played. He said (Dec 24): «المفروض فريده تغمض عنيها عالتابلت (انيميشن) لكن
// فالحقيقه الكاميرا شغاله و بترصد الاطفال فين استخبوا و تقولهم».
//   A. the model itself: her worker loads vendor/room-w8.onnx, answers a map of 64 x 48 of what her camera sees, and gives its memory back; `selftest room` sends times and names of things, no picture
//   B. the child runs behind the sofa: her eyes shut behind her hands, the numbers with her voice, nothing asked of Google meanwhile, then «أهو! ورا الكنبة» and the sofa in the torch's light on that side
//   C. the child runs out of the picture: that side · D. stays before her: «أنا لسه شايفاكي!», counts once more · E. no camera: she counts and guesses, nothing breaks
// Her build number and the minutes stay in sight all the while. Screenshots: SHOT=<dir>. Run: node farida/tests/seek_ui.js [ABCDE] (prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', png: 'image/png', ogg: 'audio/ogg' };
const SHOT = process.env.SHOT || os.tmpdir(), only = process.argv[2] || 'ABCDE';
const fails = []; let n = 0; const check = (ok, what) => { n++; if (!ok) fails.push(what); else if (process.env.VERBOSE) console.log('ok  ' + what.slice(0, 260)); };
async function until(page, fn, ms, arg) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await page.evaluate(fn, arg)) return true; await page.waitForTimeout(60); } return false; }

/** her front camera: 640 x 480, a room and one child. CAM.go(name) = where the child runs to, and stays there; CAM.map() = what a good model would say of it */
function camera(none) {
  const md = navigator.mediaDevices, c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d'), noise = document.createElement('canvas'); noise.width = noise.height = 256;
  { const g = noise.getContext('2d'), d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() * 255; d.data[i + 3] = 14; } g.putImageData(d, 0, 0); }
  const T = { curtain: [20, 60, 120, 380, 18], sofa: [230, 285, 430, 410, 23], door: [545, 110, 622, 400, 14] }, // a way: [x of the middle, y of the feet, height, ms it takes, behind the sofa] one after another (round the sofa, behind it, down)
    WAY = { front: [[330, 478, 400, 700]], sofa: [[480, 425, 215, 1100], [400, 398, 170, 600, 1], [335, 560, 165, 450, 1]], left: [[-90, 440, 250, 1500]], right: [[730, 430, 250, 1500]] };
  const C = window.CAM = { l: [[300, 470, 330, 1]], t: 0, on: false, asked: 0 };
  /** where the child is now: [x, feet, height, goes, behind the sofa] */
  C.at = () => { let t = performance.now() - C.t; for (let i = 1; i < C.l.length; i++) { const a = C.l[i - 1], b = C.l[i]; if (t < b[3]) return [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * t / b[3]).concat(1, b[4] ? 1 : 0); t -= b[3]; } const e = C.l[C.l.length - 1]; return [e[0], e[1], e[2], 0, e[4] ? 1 : 0]; };
  C.go = (w) => { C.l = [C.at()].concat(WAY[w]); C.t = performance.now(); };
  const child = (p) => { const [cx, y, h] = p, run = p[3] ? Math.sin(performance.now() / 70) : 0, w = h * .3; x.fillStyle = '#e8b48c'; x.beginPath(); x.arc(cx, y - h * .88, h * .11, 0, 7); x.fill(); x.fillStyle = '#f2d21c'; x.fillRect(cx - w / 2, y - h * .77, w, h * .4); x.fillStyle = '#1c2a5a'; x.fillRect(cx - w * .42 + run * w * .3, y - h * .38, w * .34, h * .38); x.fillRect(cx + w * .08 - run * w * .3, y - h * .38, w * .34, h * .38); };
  function draw() {
    x.fillStyle = '#b9b2a6'; x.fillRect(0, 0, 640, 480); x.fillStyle = '#80603f'; x.fillRect(0, 340, 640, 140); x.fillStyle = '#5a3a22'; x.fillRect(545, 110, 77, 290); x.fillStyle = '#a02a35'; x.fillRect(20, 60, 100, 320); x.fillStyle = '#8a1f2a'; for (let i = 0; i < 5; i++) x.fillRect(28 + i * 20, 60, 7, 320);
    const p = C.at(), back = p[4]; if (back) { x.save(); x.beginPath(); x.rect(0, 0, 640, 398); x.clip(); child(p); x.restore(); }   // (behind the sofa nobody's legs come out under it)
    x.fillStyle = '#35588f'; x.fillRect(230, 285, 200, 125); x.fillStyle = '#28446f'; x.fillRect(230, 340, 200, 8); if (!back) child(p);
    const q = Math.random() * 200 | 0, r = Math.random() * 200 | 0; for (let i = -q; i < 640; i += 256) for (let j = -r; j < 480; j += 256) x.drawImage(noise, i, j);
  }
  draw(); setInterval(draw, 66); const gum = md.getUserMedia.bind(md);
  md.getUserMedia = async (o) => { if (!o.video) return gum(o); C.asked++; if (none) throw Object.assign(new Error('no camera'), { name: 'NotFoundError' }); C.on = true; return c.captureStream(15); };
  /** the map: walls 0, floor 3, the three things, and the child while something of them is to be seen */
  C.map = () => {
    const label = new Float32Array(3072), score = new Float32Array(3072).fill(.8), person = new Float32Array(3072), p = C.at();
    for (let j = 0; j < 48; j++) for (let i = 0; i < 64; i++) { const u = i * 10 + 5, v = j * 10 + 5, k = j * 64 + i; label[k] = v > 340 ? 3 : 0; for (const o of Object.values(T)) if (u > o[0] && u < o[2] && v > o[1] && v < o[3]) label[k] = o[4]; if (Math.abs(u - p[0]) < p[2] * .15 && v > p[1] - p[2] && v < p[1] && !(p[4] && (v > 398 || (u > 230 && u < 430 && v > 285)))) { person[k] = .9; label[k] = 12; } }
    return { label, score, person, ms: 280, load: 0, at: performance.now() };
  };
}

async function open(b, o) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Cairo' }), page = await ctx.newPage(), errs = [], posts = []; let job = null;
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url()), p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html', json = (x) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
    if (p.startsWith('nas/')) {
      const q = p.slice(4); if (req.method() === 'POST') { posts.push([q, req.postData() || '']); return json({ ok: true }); }
      if (q === 'farida/conf.json') return json({ key: 'test-key-not-real-0000', voice: 'Kore', lang: 'ar', v: 1, acts: [] }); if (q === 'farida/people' || q === 'farida/out') return json([]); if (q === 'farida/home.json') return json({ t: Date.now() / 1000, app: 97 }); if (q === 'farida/selftest') { const j = job; job = null; return json(j || { steps: [] }); }
      return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, '')); if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript(camera, !!o.none); await page.addInitScript(require('./fake_live.js'));
  await page.addInitScript(() => {
    window.__posts = []; window.FaridaNative = { version: () => 97, diag: () => JSON.stringify({ bat: { level: 80, charging: true, plugged: 'ac', temp: 31 }, net: { type: 'wifi', via: 'lan', at: Date.now(), h24: true }, mob: 0, lux: -1, t: Date.now() }), cams: () => {}, update: () => {}, owner: () => true, brightness: () => {}, log: () => {}, audioMode: () => {}, silent: () => {}, savePhoto: () => 'ok', pageError: () => {},
      ready: () => {}, lux: () => -1, diagNow: () => {}, tsState: () => '{"state":"Running"}', screenOn: () => true, nasPost: (id, p, body) => { fetch('nas/' + p, { method: 'POST', body }).then(async (r) => window.__nasCb && window.__nasCb(id, r.status, await r.text())); } };
    try { localStorage.setItem('morning', JSON.stringify({ said: '2099-01-01', card: '2099-01-01', talk: '2099-01-01' })); } catch (e) {}
  });
  await page.goto('https://farida.app/index.html?nofx&day&noears' + (o.faces ? '' : '&nofaces')); await page.waitForTimeout(1200);
  await page.evaluate((real) => {   // what she says, in kept sentences and through Google, and the made-up map
    if (!real) window.Faces = Object.assign(window.Faces || {}, { room: async () => { await new Promise((ok) => setTimeout(ok, 250)); return CAM.map(); }, roomFree: async () => { window.__freed = (window.__freed || 0) + 1; } });
    window.ROWS = []; const say0 = FaridaGames.talk.say; FaridaGames.talk.say = async (l, opt) => { const r = await say0(l, opt); if (r) ROWS.push({ l: l.map((q) => q[0]), at: Date.now(), r }); return r; };
    window.__live.said = 'يلا'; FaridaGames.reset(); FaridaGames.seed(7);
  }, !!o.faces);
  return { ctx, page, errs, posts, job: (j) => { job = j; } };
}
const rect = `(q) => { const e = document.querySelector(q), r = e && e.getBoundingClientRect(), s = e && getComputedStyle(e); return r && r.width && s.visibility !== "hidden" && +s.opacity > .3 ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; }`;
/** how much of a part of the hiding canvas is drawn on (0-1) */
const inked = (page, l, t, r, b) => page.evaluate(([l, t, r, b]) => { const c = document.getElementById('seek'); if (!c) return -1; const Q = c.width / innerWidth, d = c.getContext('2d').getImageData(l * Q, t * Q, (r - l) * Q, (b - t) * Q).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 40) n++; return +(n / (d.length / 4)).toFixed(3); }, [l, t, r, b]);

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), shot = (page, k) => page.screenshot({ path: path.join(SHOT, 'farida-seek-' + k + '.png') });
  const A = async () => {
    const { ctx, page, errs, posts, job } = await open(b, { faces: true }); check(await until(page, () => window.Faces && Faces.S && Faces.S.state === 'on' && Senses.cam === 'on', 40000), 'A: her camera and her models are on: ' + await page.evaluate(() => [Senses.cam, Faces.S && Faces.S.state].join()));
    const r = await page.evaluate(async () => { const r = await Faces.room(), u = {}; for (const v of r.label) u[v] = (u[v] || 0) + 1; const two = await Faces.room(); await Faces.roomFree(); return { n: [r.label.length, r.score.length, r.person.length], u, load: [r.load, two.load], ms: r.ms, most: Math.max(...r.score), at: Math.abs(performance.now() - two.at) < 20000 }; });
    check(r.n.join() === '3072,3072,3072' && Object.keys(r.u).length > 1 && Object.keys(r.u).every((k) => +k >= 0 && +k < 150 && Number.isInteger(+k)) && r.most <= 1 && r.most > .2 && r.at, 'A: a map of 64 x 48 out of the worker: ' + JSON.stringify(r)); check(r.load[0] > r.load[1] && r.load[1] < 30, 'A: loaded once: ' + r.load);
    job({ id: 5, name: 'net', net: { room: 2 }, steps: [] }); await page.evaluate(() => SelfTest.run()); let p = null; for (let i = 0; i < 300 && !p; i++) { p = posts.find((x) => x[0] === 'farida/selftest'); await page.waitForTimeout(100); } const o = p ? JSON.parse(p[1]) : {}, q = (o.net || {}).room || {};
    check(p && q.ms && q.ms.length === 2 && q.ms.every((x) => x[0] > 0) && q.load >= 0 && !q.err && o.net.still && p[1].length < 3000 && Object.keys(q.things).every((k) => /^[a-z]+$/.test(k)), 'A: the self test: ' + (p && p[1].slice(0, 500))); if (errs.length) fails.push('A: ' + errs.join(' | ')); await ctx.close();
  };
  /** one round: the phone's button, her line, the count, the child goes, the place */
  const round = (k, way, o, after) => async () => {
    const { ctx, page, errs } = await open(b, o || {}), J = JSON.stringify; if (!(o && o.none)) check(await until(page, () => Senses.cam === 'on' && Senses.frames > 5, 8000), k + ': her camera sees'); check(await page.evaluate(() => Talk.phoneGame('hide')), k + ': begun from his phone');
    check(await until(page, () => ROWS.length > 0, 12000), k + ': she counts: ' + await page.evaluate(() => JSON.stringify([FaridaGames.state, Talk.S.tl.slice(-8)]).slice(0, 500))); const g0 = await page.evaluate(() => (__ws.talk() ? __ws.talk().sent.filter((m) => m.clientContent).length : -1)); await page.evaluate((w) => { if (w) CAM.go(w); }, way);
    check((await page.evaluate(() => ROWS[0].l)).join() === 'num-1,num-2,num-3,num-4,num-5,num-6,num-7,num-8,num-9,num-10,call', k + ': one to ten and «خلاويص؟»'); await page.waitForTimeout(1500);
    let s = await page.evaluate((f) => { const R = eval(f); return { v: FaridaSeekView.shown, lid: Face.eyes().map((e) => +(e.b || 0).toFixed(1)), ver: R('#ver'), mins: R('#mins'), bar: R('#gamebar'), playing: !!(Talk.S.live && Talk.S.live.sources.length), watch: !!Senses.watch, z: +getComputedStyle(document.getElementById('seek')).zIndex }; }, rect);
    check(s.v.shut > .9 && s.v.val >= 1 && s.v.val <= 4 && s.playing, k + ': her hands over her eyes, the number she says: ' + J(s.v)); check(s.ver && s.mins, k + ': her build number and the minutes stay: ' + J([s.ver, s.mins])); check(s.watch === !(o && o.none), k + ': her camera follows: ' + s.watch);
    const eyes = await inked(page, 340, 280, 940, 470); check(eyes > .45, k + ': her hands really cover her eyes: ' + eyes); if (k === 'B') { await shot(page, 'count'); await page.waitForTimeout(3000); const v2 = await page.evaluate(() => FaridaSeekView.shown.val); check(v2 >= 3 && v2 <= 7, k + ': the number goes on: ' + v2); await shot(page, 'count2'); }
    check(await until(page, () => FaridaSeekView.shown.call, 16000), k + ': «خلاويص؟» on the screen'); if (k === 'B') await shot(page, 'call'); const g1 = await page.evaluate(() => (__ws.talk() ? __ws.talk().sent.filter((m) => m.clientContent).length : -1)); check(g1 === g0, k + ': nothing asked of Google while she counts: ' + [g0, g1]);
    check(await until(page, () => ROWS.length > 1, 9000), k + ': she opens her eyes'); await after(page, k, J); if (errs.length) fails.push(k + ': ' + errs.join(' | ')); await ctx.close();
  };
  const B = round('B', 'sofa', null, async (page, k, J) => {
    let s = await page.evaluate(() => [ROWS[1].l, FaridaGames.state.q.w.slice(0, 2)]); check(/^open,(?:at|may)-sofa$/.test(s[0].join()) && s[1][0].sure > .5, k + ': «ورا الكنبة»: ' + J(s)); await page.waitForTimeout(500); await shot(page, 'looks'); check(await page.evaluate(() => FaridaSeekView.shown.glass > .8 && !FaridaSeekView.shown.shut), k + ': first the glass'); check(await until(page, () => FaridaSeekView.shown.spot === 'sofa' && FaridaSeekView.shown.point >= 1, 6000), k + ': the sofa in the torch\'s light'); await page.waitForTimeout(500); await shot(page, 'sofa');
    s = await page.evaluate(() => FaridaSeekView.shown); check(s.x > 150 && s.x < 560 && await inked(page, s.x - 60, s.y - 60, s.x + 60, s.y + 60) > .8, k + ': drawn where she points: ' + J(s)); check(await until(page, () => FaridaGames.state && FaridaGames.state.q.st === 'guess', 9000), k + ': and waits for the word');
    const l = await page.evaluate(() => { const r = FaridaGames.hear('أيوه لقيتيني', {}); return r && (r.say || r.line); }); check(/ورا الكنبة|لقيتك/.test(l || ''), k + ': found: ' + l); check(await until(page, () => !FaridaSeekView.on && document.getElementById('seek').className === '', 4000), k + ': her own face again'); check(await page.evaluate(() => !Senses.watch && !FaridaSeek.on), k + ': her camera follows nobody any more'); await page.evaluate(() => FaridaGames.end('t')); check(await until(page, () => window.__freed > 0, 9000), k + ': the model\'s memory is given back'); check(await page.evaluate(() => /^1\.0\.0\.\d+\.\d+\.1\.[01]\.-$/.test(FaridaGames.hidHb())), k + ': the numbers for the house: ' + await page.evaluate(() => FaridaGames.hidHb()));
  });
  const C = round('C', 'left', null, async (page, k, J) => {   // (out at the left of the picture = the right of her screen)
    const s = await page.evaluate(() => [ROWS[1].l, FaridaGames.state.q.w[0]]); check(s[0].join() === 'open,at-side' && s[1].side === 'r', k + ': the side they ran to: ' + J(s)); check(await until(page, () => FaridaSeekView.shown.spot === 'side' && FaridaSeekView.shown.point >= 1, 7000), k + ': shown'); await page.waitForTimeout(400); await shot(page, 'side'); const v = await page.evaluate(() => FaridaSeekView.shown); check(v.x > 900, k + ': on that side of her screen: ' + J(v));
    await page.evaluate(() => FaridaGames.end('t')); check(await until(page, () => !FaridaSeekView.on, 3000), k + ': the game is over: her own face');
  });
  const D = round('D', 'front', null, async (page, k, J) => {
    const s = await page.evaluate(() => ROWS[1].l); check(s.join() === 'open,at-front,again', k + ': «أنا لسه شايفاكي»: ' + J(s)); await until(page, () => FaridaSeekView.shown.spot === 'front', 6000); await page.waitForTimeout(700); await shot(page, 'front'); check(await until(page, () => ROWS.length > 2, 14000), k + ': she counts again'); check((await page.evaluate(() => ROWS[2].l)).includes('num-1'), k + ': from one');
    await page.evaluate(() => CAM.go('right')); check(await until(page, () => ROWS.length > 3, 24000), k + ': and looks again'); const w = await page.evaluate(() => [ROWS[3].l, FaridaGames.state.q.w[0]]); check(w[0][0] === 'open' && /^at-(?:door|side)$/.test(w[0][1]) && w[1].side === 'l', k + ': out by the door on the other side: ' + J(w)); await until(page, () => FaridaSeekView.shown.point >= 1, 7000); await page.waitForTimeout(400); await shot(page, 'door');
  });
  const E = round('E', '', { none: true }, async (page, k, J) => {
    const s = await page.evaluate(() => ROWS[1].l); check(s[0] === 'open' && s[1] === 'think', k + ': she thinks: ' + J(s)); check(await until(page, () => FaridaSeekView.shown.point >= 1 || /guess/.test(FaridaGames.state.q.st) && FaridaGames.state.q.tries, 9000), k + ': and guesses'); await page.waitForTimeout(1200); await shot(page, 'guess'); check(await page.evaluate(() => /cam$/.test(FaridaGames.hidHb())), k + ': the house reads why: ' + await page.evaluate(() => FaridaGames.hidHb()));
  });
  const all = { A, B, C, D, E }, l = Object.keys(all).filter((k) => only.includes(k)), t0 = Date.now(); const go = async () => { while (l.length) { const k = l.shift(), t = Date.now(); try { await all[k](); } catch (e) { fails.push(k + ': ' + (e && e.stack || e).slice(0, 400)); } if (process.env.VERBOSE) console.log(k + ' ' + (Date.now() - t) + ' ms'); } }; await Promise.all([go(), go()]);
  await b.close(); if (fails.length) { console.log(fails.length + ' FAILED\n' + fails.map((x) => ' - ' + x).join('\n')); process.exit(1); } console.log('no errors (' + n + ' checks, ' + Math.round((Date.now() - t0) / 1000) + ' s)');
})().catch((e) => { console.log('FAILED ' + (e && e.stack || e)); process.exit(1); });
