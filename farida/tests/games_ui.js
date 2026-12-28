// Her games on the real page (build 83): index.html from the APK's assets in Chromium (Playwright), the native side and the NAS faked, her voice
// a fake that ends three seconds after each line. He said, Dec 23: «طلعلها صورتين فعنيكي و قوللها طلعي اختلافات و هيا تقولها بالصوت».
//   A. the differences: her two eyes grow into two pictures, three things really differ on the screen and nothing else does (all eight scenes);
//      a word or a finger puts its ring on both; her name, her build number and the minutes stay in sight; then her own eyes come back.
//   B. each other game shows what it should; nothing is drawn while nothing moves.
//   C. another screen, silence, a sleeping Farida: the pictures go.
// Screenshots: SHOT=<dir>. Run: node farida/tests/games_ui.js (prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const SHOT = process.env.SHOT || os.tmpdir(), pad = (n) => String(n).padStart(2, '0');
function homeJson() {
  const now = new Date(), hours = [], days = [];
  for (let i = 0; i < 24; i++) hours.push({ h: pad((now.getHours() + i) % 24) + ':00', t: 18, kind: 'partly', pop: 0 });
  for (let i = 0; i < 7; i++) { const d = new Date(now.getTime() + i * 86400000); days.push({ d: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, hi: 21, lo: 12, code: 2, kind: 'partly', pop: 0 }); }
  return { t: Date.now() / 1000, app: 83, weather: { now: { t: 18, feels: 18, hum: 60, wind: 8, wdir: 10, code: 2, kind: 'partly', day: 1 }, hours, days } };
}
const fails = [], check = (ok, what) => { if (!ok) fails.push(what); else if (process.env.VERBOSE) console.log('ok  ' + what.slice(0, 300)); };
async function until(page, fn, ms, arg) { for (let t = 0; t < ms; t += 50) { if (await page.evaluate(fn, arg)) return true; await page.waitForTimeout(50); } return false; }
async function open(b) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Cairo' }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url()), p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html', json = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (p.startsWith('nas/')) { const q = p.slice(4); if (req.method() === 'POST') return json({ ok: true }); if (q === 'farida/home.json') return json(homeJson()); if (q === 'farida/conf.json') return json({ key: '', voice: 'Kore', lang: 'ar', v: 1, acts: [] }); return route.fulfill({ status: 404, body: '{}' }); }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript(() => {
    window.FaridaNative = { version: () => 83, diag: () => JSON.stringify({ bat: { level: 80, charging: true, plugged: 'ac', temp: 31 }, net: { type: 'wifi', via: 'lan', at: Date.now(), h24: true }, mob: 0, lux: -1, t: Date.now() }),
      cams: () => {}, update: () => {}, owner: () => true, brightness: () => {}, log: () => {}, audioMode: () => {}, silent: () => {}, savePhoto: () => 'ok', pageError: () => {}, ready: () => {}, lux: () => -1, diagNow: () => {}, tsState: () => '{"state":"Running"}', screenOn: () => true };
    try { localStorage.setItem('morning', JSON.stringify({ said: '2099-01-01', card: '2099-01-01', talk: '2099-01-01' })); } catch (e) {}
  });
  await page.goto('https://farida.app/index.html?nofx&day&nomic'); await page.waitForTimeout(1500);
  await page.evaluate(() => {   // her voice: heard 0.4 s after a line, over 1.6 s later
    window.V = { on: 0, over: 0, told: [], open: true }; FaridaPals.friend = () => ({ name: 'هنا', g: 1, many: false });
    FaridaGames.talk = { tell: (l) => { V.told.push(l); V.on = Date.now() + 400; V.over = Date.now() + 2000; return true; }, live: () => null, open: () => V.open, doubt: () => false, onAt: (f) => (V.on > f && V.on <= Date.now() ? V.on : 0), overAt: (f) => (V.over > f && V.over <= Date.now() ? V.over : 0), quiet: () => (Date.now() > V.over ? Date.now() - V.over : 0) };
    window.say = (t) => { const r = FaridaGames.hear(t, {}); if (r) { V.on = Date.now() + 400; V.over = Date.now() + 2000; } V.last = r && (r.say || r.line); return V.last; }; FaridaGames.reset(); FaridaGames.seed(20261223);
  });
  return { ctx, page, errs };
}
const rect = `(q) => { const e = typeof q === "string" ? document.querySelector(q) : q, r = e && e.getBoundingClientRect(); return r && r.width ? { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null; }`;
const apart = (a, b) => !a || !b || a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t;
/** how much the two windows differ round each part of the scene (0 = not at all) */
const differ = (page) => page.evaluate(() => {
  const st = FaridaGames.state, sc = FaridaScenes.list.find((s) => s.id === st.q.sc), c = document.getElementById('game'), x = c.getContext('2d'), Q = c.width / innerWidth, w = [...document.querySelectorAll('.gamewin')].map((e) => e.getBoundingClientRect());
  const d = w.map((r) => x.getImageData(Math.round(r.left * Q), Math.round(r.top * Q), Math.round(r.width * Q), Math.round(r.height * Q)).data), n = Math.round(w[0].width * Q), m = new Float32Array(n * n); let out = 0;
  for (let i = 0; i < n * n; i++) m[i] = Math.abs(d[0][i * 4] - d[1][i * 4]) + Math.abs(d[0][i * 4 + 1] - d[1][i * 4 + 1]) + Math.abs(d[0][i * 4 + 2] - d[1][i * 4 + 2]);
  const near = sc.parts.map((p) => { let k = 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const px = i / n * 100 - 50, py = j / n * 100 - 50; if (m[j * n + i] > 90 && Math.hypot(px - p.at[0], py - p.at[1]) < p.at[2] * 1.3) k++; } return k / (n * n) * 100; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const px = i / n * 100 - 50, py = j / n * 100 - 50; if (m[j * n + i] > 90 && Math.abs(px) < 47 && Math.abs(py) < 47 && !st.q.d.some((q) => { const a = sc.parts[q.i].at; return Math.hypot(px - a[0], py - a[1]) < a[2] * 1.7 + 4; })) out++; }
  return { id: sc.id, near: near.map((v) => +v.toFixed(2)), want: st.q.d.map((q) => q.i), stray: +(out / (n * n) * 100).toFixed(2), names: st.q.d.map((q) => sc.parts[q.i].k + '=' + q.v) };
});

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const partA = async () => {
    const { ctx, page, errs } = await open(b); let s;
    for (let i = 0; i < 8; i++) {
      const line = await page.evaluate((i) => (i ? say('صورة تانية') || say('كمان') : say('يلا نلعب الاختلافات')), i); if (i) { await page.evaluate(() => { FaridaGames.end('t'); say('نلعب الاختلافات'); }); }
      check(await until(page, () => FaridaGameView.open === 1 && document.body.classList.contains('gaming'), 3000), 'A: her eyes are open wide: ' + line); await page.waitForTimeout(1100);
      const d = await differ(page); check(d.want.every((k) => d.near[k] > .12), 'A: each difference is seen on the screen: ' + JSON.stringify(d)); check(d.stray < .3, 'A: nothing else differs: ' + JSON.stringify(d));
      if (!i) {
        s = await page.evaluate((f) => { const R = eval(f); return { w: [...document.querySelectorAll('.gamewin')].map(R), bar: R('#gamebar'), ver: R('#ver'), mins: R('#mins'), face: +getComputedStyle(document.getElementById('face')).opacity, ear: EarSign.S.last || '', title: document.querySelector('#gamebar b').textContent, dots: document.querySelectorAll('#gamebar i').length, on: +getComputedStyle(document.getElementById('gamebar')).opacity }; }, rect);
        check(s.w.length === 2 && s.w.every((r) => r.w > 540 && r.l >= 0 && r.r <= 1280 && r.t >= 0) && apart(s.w[0], s.w[1]), 'A: two big pictures side by side: ' + JSON.stringify(s.w)); check(s.face === 1 && /* build 148: her eyes stay, small, beside the ✕ */  s.title === 'الاختلافات' && s.dots === 3 && s.on > .95, 'A: the game\'s name and three dots: ' + JSON.stringify(s));
        check(s.bar.t >= s.w[0].b - 2 && s.bar.b <= 800 && apart(s.bar, s.ver) && apart(s.bar, s.mins) && s.w.every((r) => apart(r, s.ver) && apart(r, s.mins)), 'A: under them, clear of her build number and the minutes: ' + JSON.stringify([s.bar, s.ver, s.mins, s.w]));
        await page.screenshot({ path: path.join(SHOT, 'farida-game-spot.png') });
        // the child says one, a finger finds the next
        const said = await page.evaluate(() => { const st = FaridaGames.state, p = FaridaScenes.list.find((x) => x.id === st.q.sc).parts[st.q.d[0].i]; return say(p.words.split('|')[0]); }); await page.waitForTimeout(900);
        s = await page.evaluate(() => ({ got: FaridaGames.state.q.got.length, dots: document.querySelectorAll('#gamebar i.on').length })); check(s.got === 1 && s.dots === 1, 'A: found by its word: ' + said + ' ' + JSON.stringify(s)); await page.screenshot({ path: path.join(SHOT, 'farida-game-ring.png') });
        const at = await page.evaluate(() => { const st = FaridaGames.state, p = FaridaScenes.list.find((x) => x.id === st.q.sc).parts[st.q.d.find((d) => !st.q.got.includes(d.i)).i], r = document.querySelectorAll('.gamewin')[1].getBoundingClientRect(); return [r.left + (p.at[0] + 50) / 100 * r.width, r.top + (p.at[1] + 50) / 100 * r.height]; });
        await page.mouse.click(at[0], at[1]); await page.waitForTimeout(700); s = await page.evaluate(() => ({ got: FaridaGames.state.q.got.length, told: V.told.length, silent: Shush.silent })); check(s.got === 2 && s.told === 1 && !s.silent, 'A: a finger on it is as good: ' + JSON.stringify(s));
        await page.mouse.dblclick(at[0] + 20, at[1] + 60); await page.waitForTimeout(500); check(!(await page.evaluate(() => Shush.silent)), 'A: two quick touches on a picture don\'t silence her');
        // nothing is drawn while nothing moves
        await page.waitForTimeout(1500); const f = await page.evaluate(() => new Promise((r) => { const n = FaridaGameView.S.frames; setTimeout(() => r(FaridaGameView.S.frames - n), 2000); })); check(f <= 40, 'A: still = nothing drawn (a blink at most): ' + f + ' frames in 2 s');
        const won = await page.evaluate(() => { const st = FaridaGames.state, p = FaridaScenes.list.find((x) => x.id === st.q.sc).parts[st.q.d.find((d) => !st.q.got.includes(d.i)).i]; return say(p.words.split('|')[0]); }); check(/التلاتة كلهم/.test(won), 'A: all three: ' + won); await page.waitForTimeout(900); await page.screenshot({ path: path.join(SHOT, 'farida-game-won.png') });
        // enough: her own eyes again
        await page.evaluate(() => say('كفاية')); check(await until(page, () => !document.body.classList.contains('gaming') && !document.getElementById('game').classList.contains('on') && !document.querySelector('.gamewin.on') && +getComputedStyle(document.getElementById('face')).opacity === 1 && !document.getElementById('gamebar').classList.contains('on'), 2500), 'A: her own eyes are back'); await page.waitForTimeout(400); await page.screenshot({ path: path.join(SHOT, 'farida-game-after.png') });
      }
    }
    if (errs.length) fails.push('A: ' + errs.join(' | ')); await ctx.close();
  };
  const partB = async () => {
    const { ctx, page, errs } = await open(b); let s; const shot = (n) => page.screenshot({ path: path.join(SHOT, 'farida-game-' + n + '.png') });
    const cells = () => page.evaluate(() => (FaridaGameView.view ? FaridaGameView.view.eyes.map((e) => e.cells.length) : []));
    const right = () => page.evaluate(() => { const q = FaridaGames.state.q, B = FaridaPics.by, id = FaridaGames.on; return say(id === 'shadow' || id === 'cry' ? B[q.a].name : id === 'odd' ? B[q.x].name : id === 'gone' ? B[q.l[q.x]].name : ['', 'واحد', 'اتنين', 'تلاتة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'تمانية'][q.n]); });
    for (const [id, ask, n] of [['gone', 'مين اللي اختفى', [2, 2]], ['shadow', 'لعبة الضل', [1, 3]], ['odd', 'لعبة مين الغريب', [2, 2]], ['cry', 'لعبة الأصوات', [2, 2]], ['count', 'لعبة العد', null]]) {
      await page.evaluate((t) => say(t), ask); check(await until(page, () => FaridaGameView.open === 1, 3000), 'B: ' + id + ' opens'); await page.waitForTimeout(700); const c = await cells(); check(n ? JSON.stringify(c) === JSON.stringify(n) : c[0] + c[1] === await page.evaluate(() => FaridaGames.state.q.n), 'B: ' + id + ' shows ' + c); await shot(id);
      if (id === 'gone') { check(await until(page, () => FaridaGames.state.q.st === 'gone', 4000), 'B: one goes when her voice is over'); await page.waitForTimeout(800); await shot('gone2'); }
      if (!await page.evaluate(() => !!FaridaGames.state)) { fails.push('B: ' + id + ' is over before its answer: ' + await page.evaluate(() => JSON.stringify([FaridaGames.S && FaridaGames.S.why, FaridaUI.mode, V.told.slice(-3), V.open, V.doubt]))); continue; } const w = await right(); await page.waitForTimeout(700); check(w && await page.evaluate(() => FaridaGameView.view.fx && FaridaGameView.view.fx[1] === 'right'), 'B: ' + id + ' right: ' + w); await shot(id + '-right'); check(await until(page, () => FaridaGames.state && !FaridaGames.state.cue && !FaridaGames.state.q.got, 5000), 'B: ' + id + ': the next one comes with her words'); await page.evaluate(() => FaridaGames.end('t')); await page.waitForTimeout(500);
    }
    // a riddle is on her own face, its answer in her eyes
    const r = await page.evaluate(() => say('فزورة')); await page.waitForTimeout(600); s = await page.evaluate((f) => { const R = eval(f); return { gaming: document.body.classList.contains('gaming'), bar: document.getElementById('gamebar').className, r: R('#gamebar'), eyes: Face.metrics().cy - Face.metrics().h / 2 }; }, rect); check(!s.gaming && /on/.test(s.bar) && /face/.test(s.bar) && s.r.b < s.eyes, 'B: a riddle: her own eyes, its name above them: ' + r + ' ' + JSON.stringify(s)); await shot('riddle');
    await page.evaluate(() => { const q = FaridaGames.state.q, r = FaridaGames.RIDDLES; while (!r[q.i][4] || !FaridaPics.by[r[q.i][4]].shadow) q.i = (q.i + 1) % r.length; say('الدبدوب'); say('مش عارفة'); }); await page.waitForTimeout(900); check(await page.evaluate(() => FaridaGameView.on && FaridaGameView.view.eyes[0].cells[0].dark === 1), 'B: stuck: its shadow in both eyes'); await shot('riddle-shadow'); await page.evaluate(() => { const p = FaridaPics.by[FaridaGames.RIDDLES[FaridaGames.state.q.i][4]]; say(p.name); }); await page.waitForTimeout(800); await shot('riddle-right'); await page.evaluate(() => FaridaGames.end('t')); await page.waitForTimeout(600);
    // hide and seek: her own eyes, shut while she counts
    await page.evaluate(() => say('نلعب استغماية')); await until(page, () => FaridaGames.state.q.st === 'count', 6000); await page.waitForTimeout(500); await shot('hide-count'); check(await until(page, () => FaridaGames.state.q.st === 'guess', 5000), 'B: she counted'); await page.waitForTimeout(1300); await shot('hide-guess'); s = await page.evaluate(() => V.told.slice(-2)); check(/عشرة!$/.test(s[0]) && /؟$/.test(s[1]), 'B: counts, then guesses: ' + s.join(' | '));
    // ---- C
    await page.evaluate(() => { FaridaGames.end('t'); say('نلعب الاختلافات'); }); await until(page, () => FaridaGameView.open === 1, 3000); await page.evaluate(() => FaridaUI.show('clock', { keep: true })); check(await until(page, () => !FaridaGames.busy && !document.body.classList.contains('gaming') && FaridaUI.mode === 'clock', 4000), 'C: another screen: the pictures go'); await page.waitForTimeout(500); await shot('clock-after');
    await page.evaluate(() => FaridaUI.show('face')); await until(page, () => FaridaUI.mode === 'face', 3000); await page.waitForTimeout(600); await page.evaluate(() => { say('نلعب الاختلافات'); }); await until(page, () => FaridaGameView.open === 1, 3000); await page.evaluate(() => { V.open = false; }); check(await until(page, () => !FaridaGames.busy && !document.body.classList.contains('gaming') && +getComputedStyle(document.getElementById('face')).opacity === 1, 3000), 'C: the talk is over (silent, asleep): her own eyes');
    if (errs.length) fails.push('B: ' + errs.join(' | ')); await ctx.close();
  };
  await Promise.all([partA(), partB()]);
  await b.close();
  if (fails.length) { console.log(fails.length + ' FAILED\n' + fails.map((x) => ' - ' + x).join('\n')); process.exit(1); }
  console.log('no errors');
})().catch((e) => { console.log('FAILED ' + (e && e.stack || e)); process.exit(1); });
