// build 91: her songs and her kept sentences in a real talk, on her real page: index.html from the APK's assets in Chromium, his voice pushed into her ears, a made-up NAS and Google.
//   A. «فريدة غنيلي أغنية النجمة»: the song itself, nothing asked of Google; the talk is over, her eyes and her build number stay in sight.
//   B. his voice in the middle of it, with her name: the song stops at once, and she answers with a kept «أيوه؟»; what he wants then is asked.
//   C. a touch on her face: the same kept sentence, at once; a second touch isn't answered twice.
//   D. Google's own tool asks for a song (play, game song): her sentence, then the song; a finger stops it.
// The sounds: assets/songs and assets/kept (made by farida/tools/songs); while they aren't there FROM=<dir with songs/ and kept/> gives stand-ins.
// Run: node farida/tests/singtalk_ui.js  (ends with «no errors»; SHOT=<dir> keeps pictures, VERBOSE=1 says every step)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app'), FROM = process.env.FROM || ASSETS, SHOT = process.env.SHOT || '';
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', png: 'image/png', wav: 'audio/wav', ogg: 'audio/ogg' };
const fails = [], check = (ok, what) => { if (!ok) fails.push(what); if (process.env.VERBOSE) console.log((ok ? '  ok  ' : ' BAD  ') + String(what).slice(0, 300)); };
const until = async (page, fn, ms, arg) => { const t = Date.now(); for (;;) { if (await page.evaluate(fn, arg).catch(() => false)) return Math.max(1, Date.now() - t); if (Date.now() - t > (ms || 6000)) return 0; await page.waitForTimeout(40); } };
const nas = { text: 'فريدة', posts: [] };
async function open(b) {
  const page = await b.newPage({ viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Cairo' }), errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url()), p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html', json = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (p.startsWith('nas/')) {
      const q = p.slice(4); if (req.method() === 'POST') { nas.posts.push(q); return q === 'farida/hear' ? json({ text: nas.text, raw: nas.text, name: true, sure: true, v: 2, why: 'ok', ms: 120, id: 'h' + nas.posts.length }) : json({ ok: true }); }
      if (q === 'farida/conf.json') return json({ key: 'test-key', voice: 'Kore', lang: 'ar', v: 1 }); if (q === 'farida/hb') return json({ ears: { ready: true, v: 2 } }); if (q === 'farida/events') return json({ now: Date.now() / 1000, items: [] });
      if (q === 'farida/out' || q === 'farida/people') return json([]); if (q === 'farida/home.json') return json({ t: Date.now() / 1000, app: 91, ears: { ready: true, v: 2 } }); return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : /^(?:songs|kept)\//.test(p) ? FROM : ASSETS, f = path.join(base, p.replace(/^voice\//, '')); if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript(() => {
    window.__pe = []; window.FaridaNative = { version: () => 91, cams: () => {}, camsClose: () => {}, update: () => {}, owner: () => true, brightness: () => {}, log: () => {}, audioMode: () => {}, pageError: (l) => window.__pe.push(l),
      nasPost: (id, p, body) => { fetch('nas/' + p, { method: 'POST', body }).then(async (r) => window.__nasCb(id, r.status, await r.text())); } };
    try { localStorage.setItem('morning', JSON.stringify({ said: '2099-01-01', card: '2099-01-01', talk: '2099-01-01' })); } catch (e) {}
    window.__src = []; const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (w) { window.__src.push({ dur: this.buffer ? this.buffer.duration : 0, at: performance.now() + Math.max(0, (w || 0) - this.context.currentTime) * 1000 }); return st.apply(this, arguments); };
  });
  await page.addInitScript(require('./fake_live.js')); await page.goto('https://farida.app/index.html?noears&nofaces&day');
  check(await until(page, () => window.FaridaSongs && FaridaSongs.ready && window.FaridaKept && FaridaKept.has('here') && window.Talk && Talk.S.conf && Talk.S.conf.key && Face.eyes && Face.eyes().length === 2, 20000), 'she is up, with her songs and her kept sentences');
  await page.evaluate(() => { const t0 = Date.now(), base = new Date(2026, 11, 20, 15, 30).getTime(); FaridaPlug.clock = () => new Date(base + Date.now() - t0); window.__live.said = 'أهو'; });
  return { page, errs };
}
const feed = (page, kind, ms) => page.evaluate(([kind, ms]) => { const n = Math.round(16 * ms), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = kind === 'speech' ? .3 * Math.sin(i * 2 * Math.PI * 180 / 16000) + .1 * Math.sin(i * 2 * Math.PI * 540 / 16000) + (Math.random() - .5) * .01 : (Math.random() - .5) * .002; Ears.push(x, 16000); }, [kind, ms]);
const quiet = async (page, ms) => { for (let t = 0; t < ms; t += 100) { await feed(page, 'silence', 100); await page.waitForTimeout(100); } };
/** he says something (ms long), as a mic hands it over: in its own time */
async function he(page, text, ms, after) { nas.text = text; await page.evaluate((t) => { window.__live.heard = t; }, text); for (let t = 0; t < ms; t += 100) { await feed(page, 'speech', 100); await page.waitForTimeout(100); } const at = await page.evaluate(() => performance.now()); await quiet(page, after || 0); return at; }
const asks = (page) => page.evaluate(() => window.__ws.filter((w) => !w.pen).flatMap((w) => w.sent).filter((m) => m.clientContent && m.clientContent.turnComplete).map((m) => m.clientContent.turns.flatMap((t) => t.parts.map((p) => p.text || '')).join(' ')));
const marks = (page) => page.evaluate(() => Talk.S.tl.join(' ')), logs = (page) => page.evaluate(() => (Talk.S.logs || []).slice(-10).join(' | '));

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }), { page, errs } = await open(b), shot = async (n) => { if (SHOT) await page.screenshot({ path: path.join(SHOT, 'singtalk-' + n + '.png') }); };
  await quiet(page, 7000);   // (a session is ready, her kept hello is decoded)
  // A
  let at = await he(page, 'فريدة غنيلي أغنية النجمة', 1500, 0), n0 = (await asks(page)).length; for (let i = 0; i < 40 && !(await page.evaluate(() => FaridaSongs.on)); i++) await quiet(page, 100);
  let st = await page.evaluate((at) => ({ on: FaridaSongs.on, id: (FaridaSongs.now() || {}).id, state: Talk.S.state, why: Talk.S.lastEnd, late: Math.round(performance.now() - at) }), at);
  check(st.on && /^star-/.test(st.id || ''), 'A: he asked for the star: she sings it: ' + JSON.stringify(st) + ' ' + await marks(page) + ' // ' + await logs(page)); check((await asks(page)).length === n0, 'A: nothing is asked of Google: ' + JSON.stringify((await asks(page)).slice(n0)));
  await quiet(page, 4200); st = await page.evaluate(() => { const e = Face.eyes(), v = document.getElementById('ver').getBoundingClientRect(), s = __src.filter((x) => x.dur > 10).pop(), k = __src.filter((x) => x.dur > .5 && x.dur < 3).pop(); return { on: FaridaSongs.on, t: (FaridaSongs.now() || {}).t, state: Talk.S.state, why: Talk.S.lastEnd, stage: document.querySelectorAll('.song').length, eyes: e.length, cy: Math.round(e[0].y), ver: v.width > 0 && v.left >= 0 && v.bottom <= 800, first: s && Math.round(s.at), kept: k && Math.round(k.at), text: (document.querySelector('.song') || {}).textContent }; });
  check(st.on && st.t > 1.5 && st.stage === 1 && st.state === 'idle' && st.why === 'sings', 'A: the talk is over, the song goes on: ' + JSON.stringify(st)); check(st.eyes === 2 && st.ver, 'A: her eyes and her build number are in sight'); check(st.first && st.first - at < 4500, 'A: his last word → the song: ' + (st.first - Math.round(at)) + ' ms'); check(st.kept && st.kept - at < 2500, 'A: … and her «يلا نغني» before it: ' + (st.kept - Math.round(at)) + ' ms'); await shot('a');
  // B
  await page.evaluate(() => { __src.length = 0; }); at = await he(page, 'فريدة', 700, 0); let off = 0; for (let i = 0; i < 40; i++) { await quiet(page, 100); if (!off && !(await page.evaluate(() => FaridaSongs.on))) off = await page.evaluate(() => performance.now()); if (off && await page.evaluate(() => { const k = Talk.S.tl.some((x) => / aloud$/.test(x)); if (k) window.__live.heard = ''; return k; })) break; }   // (the made-up Google writes what it was given for any sound, a silence too: he says nothing more now)
  st = await page.evaluate((off) => ({ on: FaridaSongs.on, state: Talk.S.state, kept: (__src.find((x) => x.at > off && x.dur < 3) || {}).at, said: Talk.S.herLast }), off); check(off && off - at < 3500, 'B: her name over the song: it stops: ' + Math.round(off - at) + ' ms ' + JSON.stringify(st)); check(st.kept && st.kept - at < 4000, 'B: and her kept «أيوه؟» is heard: ' + Math.round((st.kept || 0) - at) + ' ms ' + await marks(page) + ' // ' + await logs(page));
  await quiet(page, 1600); n0 = (await asks(page)).length; await he(page, 'الساعة كام دلوقتي', 1300, 2600); let q = (await asks(page)).slice(n0); check(q.length >= 1 && /ورديتي عليه خلاص/.test(q[0]) && /الساعة كام دلوقتي$/.test(q[q.length - 1]), 'B: what he wants then is asked, with a word that she answered him: ' + JSON.stringify(q)); check(await page.evaluate(() => document.querySelectorAll('.song').length === 0 && !document.body.classList.contains('singing')), 'B: nothing of the song is left');
  await page.evaluate(() => Talk.close('test')); await quiet(page, 3500);
  // C
  n0 = (await asks(page)).length; await page.evaluate(() => { __src.length = 0; Talk.S.asleep = false; }); at = await page.evaluate(() => performance.now()); await page.mouse.click(640, 640); for (let i = 0; i < 40 && !(await page.evaluate(() => Talk.S.tl.some((x) => / aloud$/.test(x)) && __src.length)); i++) await quiet(page, 100); await page.evaluate(() => { window.__live.heard = ''; });
  st = await page.evaluate(() => ({ state: Talk.S.state, at: (__src[0] || {}).at, said: Talk.S.herLast })); check(st.at && st.at - at < 2500, 'C: a touch → her kept «أيوه؟»: ' + Math.round((st.at || 0) - at) + ' ms ' + JSON.stringify(st) + ' ' + await marks(page) + ' // ' + await logs(page)); check((await asks(page)).length === n0, 'C: nothing is asked of Google');
  await quiet(page, 1500); await page.mouse.click(640, 640); await quiet(page, 1500); check(await page.evaluate(() => Talk.S.tl.filter((x) => / kept$/.test(x)).length) === 1, 'C: a second touch isn\'t answered twice: ' + await marks(page));
  // D
  await page.evaluate(() => { __src.length = 0; window.__live.auto = false; }); await he(page, 'عايزين نفرح شوية', 1300, 1500); await page.evaluate(() => { const w = window.__ws.talk(); w.recv({ toolCall: { functionCalls: [{ id: 'c1', name: 'play', args: { game: 'song', song: 'happy-ar' } }] } }); }); await quiet(page, 1200);
  st = await page.evaluate(() => ({ on: FaridaSongs.on, id: (FaridaSongs.now() || {}).id })); for (let i = 0; i < 80 && !st.on; i++) { await quiet(page, 100); st = await page.evaluate(() => ({ on: FaridaSongs.on, id: (FaridaSongs.now() || {}).id })); } check(st.on && st.id === 'happy-ar', 'D: Google asked for a song: ' + JSON.stringify(st) + ' ' + await marks(page) + ' // ' + await logs(page)); await quiet(page, 3000); await shot('d');
  await page.mouse.click(640, 640); check(await until(page, () => !FaridaSongs.on, 8000), 'D: a finger stops it');
  const pe = await page.evaluate(() => window.__pe); check(!pe.length, 'no error of the page reached the house: ' + JSON.stringify(pe).slice(0, 300)); fails.push(...errs); await b.close();
  console.log(fails.length ? 'FAIL\n- ' + fails.join('\n- ') : 'no errors'); process.exit(fails.length ? 1 : 0);
})();
