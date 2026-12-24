// her sound effects on her real page (he said, Dec 24: «عايز sound effects كتير مع حركات الوشوش … زي صوت ريح مثلا و عربيات و دوشه و خبط اباب و حجات كتير كده و عصافير و صرصور الحقل»):
// Chromium, a made-up NAS, native side and Google, the real sounds. What may sound when, the lists and every law of a drawing: sfx_test.js.
// A: a move is heard at the moments it is seen (against the speaker's own clock), really heard, over with it; a second one takes its place; two quick taps end every sound at once.
// B: a drawing that wakes is heard, touched it answers, what goes on and on follows it and is over when it goes.
// The page never stands still for them, and the line to the speaker rests after a while with nothing to play.
// Run: node farida/tests/sfx_ui.js   (ONLY=A | B, VERBOSE=1; ends with «no errors»)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app'), ONLY = process.env.ONLY || 'AB';
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', png: 'image/png', ogg: 'audio/ogg' };
const fails = [], check = (ok, what) => { if (!ok) fails.push(what); if (process.env.VERBOSE) console.log((ok ? '  ok  ' : ' BAD  ') + String(what).slice(0, 400)); };
const until = async (page, fn, ms, arg) => { const t = Date.now(); for (;;) { if (await page.evaluate(fn, arg).catch(() => false)) return true; if (Date.now() - t > (ms || 6000)) return false; await page.waitForTimeout(40); } };

async function open(b) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Cairo', hasTouch: true }), page = await ctx.newPage(), errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', (route) => {
    const u = new URL(route.request().url()), p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html', json = (x) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
    if (p.startsWith('nas/')) {
      const q = p.slice(4); if (route.request().method() === 'POST') return json({ ok: true }); if (q === 'farida/events') return json({ now: Date.now() / 1000, items: [] }); if (q === 'farida/people' || q === 'farida/out') return json([]);
      if (q === 'farida/home.json') return json({ t: Date.now() / 1000, app: 93, weather: { now: { t: 18, feels: 18, hum: 60, wind: 8, wdir: 10, code: 2, kind: 'partly', day: 1 }, hours: [], days: [] } }); if (q === 'farida/conf.json') return json({ key: 'test-key-not-real-0000', voice: 'Kore', lang: 'ar', v: 1, tune: { sky: false } }); return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, '')); if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript(require('./fake_live.js'));
  await page.addInitScript(() => {
    window.__pe = []; const N = (window.FaridaNative = { version: () => 93, diag: () => JSON.stringify({ bat: { level: 80, charging: true, plugged: 'ac', temp: 31 }, net: { type: 'wifi', via: 'lan', at: Date.now(), h24: true }, mob: 0, lux: -1, t: Date.now() }), owner: () => true, lux: () => -1, away: () => window.__away || '', screenOn: () => true, tsState: () => '{"state":"Running"}', pageError: (l) => window.__pe.push(l), meetState: () => '{"on":0}' });
    for (const k of ['cams', 'camsClose', 'update', 'brightness', 'log', 'audioMode', 'silent', 'ready', 'diagNow', 'eyes', 'seenNow', 'tts', 'meetDel', 'meetStart', 'meetStop', 'savePhoto']) N[k] = N[k] || (() => {});
    try { localStorage.setItem('morning', JSON.stringify({ said: '2099-01-01', card: '2099-01-01', talk: '2099-01-01' })); } catch (e) {}
    // ---- every sound that begins: when, from where in the file, how long the file is; and what really goes out to the speaker, read every 5 ms
    window.__src = []; const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (w, off) { const s = { node: this, ctx: this.context, ct: this.context.currentTime, lag: window.FaridaSfx && FaridaSfx.ctx === this.context ? FaridaSfx.lag() : 0, name: '', when: w || 0, off: off || 0, dur: this.buffer ? this.buffer.duration : 0, loop: this.loop, ls: this.loopStart, le: this.loopEnd, rate: this.playbackRate.value, id: window.FaridaSfx ? FaridaSfx.last : '', at: performance.now(), over: 0 }; this.addEventListener('ended', () => { s.over = performance.now(); }); window.__src.push(s); return st.apply(this, arguments); };
    const con = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to) { if (to instanceof AudioDestinationNode && this.context instanceof AudioContext) { const a = this.context.__ear || (this.context.__ear = this.context.createAnalyser()); a.fftSize = 512; con.call(this, a); } return con.apply(this, arguments); };
    window.__loud = (c) => { if (!c || c.state !== 'running' || !c.__ear) return 0; const d = new Float32Array(512); c.__ear.getFloatTimeDomainData(d); return Math.max(...d.map(Math.abs)); };
    window.__long = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push([e.startTime, e.duration]))).observe({ entryTypes: ['longtask'] }); } catch (e) {}
    window.__pt = (type, id, x, y) => { const e = document.elementFromPoint(x, y) || document.body; e.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, pointerType: 'touch', width: 22, height: 22, bubbles: true, cancelable: true, isPrimary: id === 1 })); };
  });
  await page.goto('https://farida.app/index.html?day&noears&nofaces');
  const up = await until(page, () => window.FaridaSfx && window.Fx && window.Talk && Talk.S.conf && Talk.S.conf.key && window.Face && !Face.sleeping && Face.eyes && Face.eyes().length === 2, 20000); check(up, 'she is up, with her sounds'); await page.waitForTimeout(2500);
  await page.evaluate(() => { const t0 = Date.now(), base = new Date(2026, 11, 20, 15, 30).getTime(); FaridaPlug.clock = () => new Date(base + Date.now() - t0); }); return { ctx, page, errs };
}
module.exports = { open, until, check, fails };

/** the moment (page clock, ms) a sound's blow leaves the speaker, by the speaker's own clock */
const HEARD = `(s) => s.at + (s.when - s.ct + s.lag) * 1000`;

if (require.main === module) (async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), t00 = Date.now(), E = [], gone = (page) => until(page, () => !FaridaSfx.live && !FaridaSfx.on, 3000);
  // which file each buffer is: the player asks for them by name
const names = (page) => page.evaluate(() => { window.__buf = new Map(); const f0 = window.fetch; window.fetch = async (u, q) => { const r = await f0(u, q); if (/^sfx\//.test(String(u))) { const ab = r.arrayBuffer.bind(r); r.arrayBuffer = async () => { const a = await ab(); a.__n = String(u).slice(4, -4); return a; }; } return r; }; const d0 = BaseAudioContext.prototype.decodeAudioData; BaseAudioContext.prototype.decodeAudioData = function (a, ok, no) { const n = a.__n; return d0.call(this, a, (b) => { if (n) window.__buf.set(b, n); ok && ok(b); }, no); }; });

  if (ONLY.includes('A')) {
    const { page, errs, ctx } = await open(b); await names(page); check(await page.evaluate(() => FaridaSfx.no('asked')) === '', 'she may: ' + await page.evaluate(() => FaridaSfx.no('asked')));
    for (let i = 0, late = 1; i < 3 && late; i++) {   // (other work on this machine can hold the page for a moment: measured again, twice at most)
      const r = await page.evaluate(async (HEARD) => {
        const heard = eval(HEARD), F = FaridaSfx, sleep = (ms) => new Promise((k) => setTimeout(k, ms)); F.warm(); await sleep(300); __src.length = 0; __long.length = 0; const t0 = performance.now(), n0 = F.late; Fx.play('doctor', { tool: true, why: 'test' }); const L = []; while (performance.now() - t0 < 5400) { L.push([performance.now() - t0, __loud(F.ctx)]); await sleep(8); } await sleep(700);
        const s = __src.filter((s) => s.ctx === F.ctx).map((s) => ({ id: __buf.get(s.node.buffer), at: Math.round(heard(s) - t0), over: !!s.over })), lag = F.lag() * 1000, loud = (a, z) => Math.max(0, ...L.filter((x) => x[0] > a - lag && x[0] < z - lag).map((x) => x[1]));
        return { s, late: F.late - n0, lost: JSON.stringify(F.lost), beat: [3071, 3794, 4516].map((t) => +loud(t, t + 260).toFixed(3)), rest: +loud(5150, 5400).toFixed(3), lag: Math.round(lag), long: __long.filter((x) => x[0] > t0).map((x) => Math.round(x[1])), left: F.live };
      }, HEARD), beats = r.s.filter((x) => /^heartbeat/.test(x.id)).map((x) => x.at); late = beats.length !== 3 || beats.some((x, i) => Math.abs(x - [3071, 3794, 4516][i]) > 45) ? 1 : 0;
      if (!late || i === 2) { check(!late, 'the doctor: her heart is heard on its three beats: ' + JSON.stringify(beats) + ' ' + JSON.stringify(r)); check(r.s.length === 9 && !r.late && r.lost === '{}', 'all nine sounds of it: ' + JSON.stringify(r.s)); check(r.beat.every((x) => x > .04), 'really heard: ' + r.beat); check(!r.left && r.s.every((x) => x.over), 'over with it: ' + r.left); check(r.long.filter((x) => x > 120).length === 0, 'the page never stands still for them: ' + r.long); }
    }
    // another move takes its place; two quick taps end all of it at once
    const two = await page.evaluate(async () => { const sleep = (ms) => new Promise((k) => setTimeout(k, ms)); __src.length = 0; Fx.play('disco', { tool: true }); await sleep(1300); const a = __src.slice(), t = performance.now(); Fx.stop && Fx.stop(); await sleep(450); return { n: a.length, cut: a.filter((s) => !s.over || s.over - t > 420).map((s) => __buf.get(s.node.buffer)) }; }); check(two.n > 1 && !two.cut.length, 'stopped in the middle: all its sounds are over: ' + JSON.stringify(two));
    const tap = await page.evaluate(async () => { const sleep = (ms) => new Promise((k) => setTimeout(k, ms)); Fx.play('train', { tool: true }); await sleep(1500); const on = FaridaSfx.live, t = performance.now(), n0 = __src.length; for (let i = 0; i < 2; i++) { __pt('pointerdown', 1, 640, 380); __pt('pointerup', 1, 640, 380); await sleep(120); } await sleep(500); const live = FaridaSfx.live, m = FaridaPlug.silent(), n1 = __src.length; await sleep(1500); Fx.play('dog', { tool: true }); await sleep(900); return { on, live, m, more: __src.length - n1, why: FaridaSfx.why }; });
    check(tap.on > 0 && tap.m === true && tap.live === 0 && tap.more === 0, 'two quick taps: silent, every sound of it over, none after: ' + JSON.stringify(tap)); await page.evaluate(async () => { const sleep = (ms) => new Promise((k) => setTimeout(k, ms)); await sleep(2500); for (let i = 0; i < 2; i++) { __pt('pointerdown', 1, 640, 380); __pt('pointerup', 1, 640, 380); await sleep(120); } await sleep(600); }); check(await page.evaluate(() => !FaridaPlug.silent()), 'and back');
    // twelve moves in a row, half of them cut short: nothing breaks, nothing stays
    const many = await page.evaluate(async () => { const sleep = (ms) => new Promise((k) => setTimeout(k, ms)), l = ['kiss', 'rain', 'cat', 'chef', 'fireworks', 'tabla', 'ghost', 'goal', 'sneeze', 'surf', 'bubbles', 'lion'].filter((n) => FaridaMoves.list[n] || Fx.names && Fx.names.includes(n)); let n = 0; for (const m of l) { if (Fx.play(m, { tool: true })) n++; await sleep(500 + 90 * (n % 5)); } await sleep(6500); return { n, of: l.length, live: FaridaSfx.live, lost: JSON.stringify(FaridaSfx.lost), hb: FaridaSfx.hb() }; }); check(many.n >= many.of - 2 && many.live === 0 && many.lost === '{}', 'many moves one after another: ' + JSON.stringify(many)); check(/^\d+\.\d+\..*\.\d+$/.test(many.hb) && many.hb.length <= 24, 'what goes home about them: ' + many.hb);
    // after a while with nothing the line to the speaker sleeps
    await page.evaluate(() => { FaridaSfx.touchAt = -1e12; }); check(await until(page, () => FaridaSfx.ctx.state === 'suspended', 45000), 'with nothing to play the line sleeps'); E.push(...errs, ...(await page.evaluate(() => __pe)).map((x) => 'page error: ' + x)); await ctx.close();
  }

  if (ONLY.includes('B')) {
    const { page, errs, ctx } = await open(b); await names(page); const D = JSON.parse(fs.readFileSync(path.join(__dirname, 'what_samples.json'), 'utf8')).d, pick = (id) => D.find((x) => x[0] === id)[1];
    const wake = (id) => page.evaluate(([s, id]) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of s) for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); y0 = Math.min(y0, q[i + 1]); y1 = Math.max(y1, q[i + 1]); } const k = 260 / Math.max(x1 - x0, y1 - y0, 1); __src.length = 0; return !!FaridaLiving.wake(s.map((q, j) => { const pts = []; for (let i = 0; i < q.length; i += 2) pts.push([500 + (q[i] - x0) * k, 240 + (q[i + 1] - y0) * k]); return { pts, h0: j * 40, w: 7.27 }; }), Object.assign({ id }, FaridaSees.name(id))); }, [pick(id), id]);
    const ids = () => page.evaluate(() => __src.map((s) => (__buf.get(s.node.buffer) || '?').replace(/-\d+$/, '')));
    check(await wake('car'), 'a car wakes'); check(await until(page, () => __src.some((s) => /^engine/.test(__buf.get(s.node.buffer)) && s.loop && s.ls === .1), 5000), 'its engine is heard: ' + await ids()); check((await ids()).includes('carstart'), 'it is started first: ' + await ids()); const loud = await page.evaluate(async () => { let m = 0; for (let i = 0; i < 60; i++) { m = Math.max(m, __loud(FaridaSfx.ctx)); await new Promise((r) => setTimeout(r, 20)); } return m; }); check(loud > .03, 'really: ' + loud.toFixed(3));
    const horn = await page.evaluate(async () => { const b = FaridaLiving.world.all[0], P = b.P; let x = 0, y = 0; for (let i = 0; i < P.n; i++) { x += P.x[i]; y += P.y[i]; } const n = __src.length; __pt('pointerdown', 1, P.x[0], P.y[0]); __pt('pointerup', 1, P.x[0], P.y[0]); await new Promise((r) => setTimeout(r, 700)); return { l: __src.slice(n).map((s) => __buf.get(s.node.buffer)), talk: Talk.state }; }); check(horn.l.some((x) => /^horn/.test(x)), 'touched, it hoots: ' + JSON.stringify(horn));
    await page.evaluate(() => { for (const b of FaridaLiving.world.all.slice()) FaridaLiving.bye(b); }); check(await until(page, () => !FaridaLiving.world.all.length || !FaridaSfx.live, 12000), 'it leaves'); await page.evaluate(() => FaridaLiving.clear()); check(await gone(page), 'gone, and its engine with it: ' + await page.evaluate(() => FaridaSfx.live));
    for (const [id, want] of [['cat', 'meow'], ['heart', 'heartbeat'], ['rain', 'rain'], ['ball', 'bounce1'], ['tree', 'leaves'], ['bee', 'bee']]) { if (!D.some((x) => x[0] === id)) continue; await wake(id); check(await until(page, (w) => __src.some((s) => (__buf.get(s.node.buffer) || '').startsWith(w)), 7000, want), 'a ' + id + ' is heard as ' + want + ': ' + await ids()); await page.evaluate(() => FaridaLiving.clear()); check(await gone(page), id + ' gone, quiet: ' + await page.evaluate(() => FaridaSfx.live)); }
    E.push(...errs, ...(await page.evaluate(() => __pe)).map((x) => 'page error: ' + x)); await ctx.close();
  }
  for (const e of new Set(E)) fails.push(e); await b.close(); console.log(fails.length ? 'FAIL\n- ' + fails.join('\n- ') : 'no errors (' + Math.round((Date.now() - t00) / 1000) + ' s)'); process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.log('FAIL', e); process.exit(1); });
