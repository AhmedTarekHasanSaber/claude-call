// Build 138 (Dec 26, he said «ونفس الزراير اللي انت معاملها لي على فريدة كار فوق على الشمال اعملها لي برضو على التابلت»): OFF, mic and sound in the top left corner of
// her face's screen: one touch closes / opens the mic and the sound, OFF closes her app on a second touch (.7 s to 3 s after the first: a child's double tap closes nothing),
// no touch of them wakes her or counts as the «silent» double tap, and they are away on the other screens, in a game, a song and a meeting.
// Run: node farida/tests/ctl_ui.js («no errors»); SHOT=<dir> keeps the picture
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app'), SHOT = process.env.SHOT || require('os').tmpdir();
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', ogg: 'audio/ogg', wasm: 'application/wasm' };
const BOARD = { name: 'Kid', ver: 1, week: 0, star: 1, x: 0, last: null, items: [{ id: 'a1', k: 'star', why: 'رتبت لعبها', at: 1 }] };
const WEATHER = { weather: { now: { t: 17, kind: 'cloud', feels: 16 }, hours: Array.from({ length: 24 }, (_, i) => ({ h: String((i + 9) % 24).padStart(2, '0') + ':00', t: 15 + (i % 7), kind: ['clear', 'partly', 'cloudy', 'rain'][i % 4], pop: i % 5 ? 0 : 45 })), days: [] } };
let fails = 0, n = 0; const check = (ok, w) => { n++; if (!ok) { fails++; console.log('FAIL ' + w); } };
async function open(b, o) {
  const x = Object.assign({ board: true, wx: true, apps: true, owner: true }, o), ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true }), page = await ctx.newPage(), errs = [], net = { stills: 0, board: BOARD };
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route('https://farida.app/**', (route) => {
    const p = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\//, '') || 'index.html', json = (v) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v) });
    if (p === 'nas/farida/board.json') return x.board ? json(net.board) : route.fulfill({ status: 502, body: '' });
    if (p === 'nas/farida/home.json' && x.wx) return json(WEATHER);
    if (p === 'nas/farida/stills.json') return json({ cams: [{ n: 'Cam1', l: 'البوابة' }, { n: 'Cam2', l: 'الجنينة' }], every: 2 });
    if (p.startsWith('nas/farida/still/')) { net.stills++; return route.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') }); }
    if (p.startsWith('nas/')) return route.fulfill({ status: 404, body: '' });
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript((apps) => {
    window.__tts = []; window.__nat = []; window.__up = ''; const list = apps ? [{ id: 'plex', name: 'Plex', state: 'on' }] : [];
    window.FaridaNative = { version: () => 105, owner: () => true, brightness: () => {}, tts: (t) => { window.__tts.push(t); return true; }, tsState: () => '{"state":"Running"}', apps: () => JSON.stringify({ v: '7.0', apps: list, why: '' }), appsLook: () => {}, screenOn: () => true, log: () => {}, away: () => '', silent: () => {},
      cams: () => { window.__nat.push('cams'); }, camsOn: () => { window.__nat.push('camsOn'); }, camsStay: () => { window.__nat.push('camsStay'); window.__up = 'stay'; }, camsClose: () => { window.__nat.push('close'); window.__up = ''; }, camsUp: () => window.__up, camsResult: () => '' };
    // today's morning moment already ran (morning.js takes the stage at his first face of the day, whatever the hour; its day begins at 5)
    try { const d = new Date(), x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < 5 ? 1 : 0), 12), k = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
      localStorage.setItem('morning', JSON.stringify({ said: k, card: k, talk: k })); } catch (e) {}
    // made-up faces: a person = a seeded direction (faces_ui.js's way); at(u, c) = a look that scores c for the person whose face is u
    window.faceOf = (seed) => { let s = seed * 7919 + 1; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647) - .5; const v = Array.from({ length: 128 }, r), k = Math.hypot(...v); return v.map((a) => a / k); };
    window.unitV = (v) => { const k = Math.hypot(...v); return v.map((a) => a / k); };
    window.at = (u, c) => { const w = window.faceOf(Math.floor(Math.random() * 1e6) + 5000), d = w.reduce((s, a, i) => s + a * u[i], 0), o = window.unitV(w.map((a, i) => a - d * u[i])); return window.unitV(u.map((a, i) => c * a + Math.sqrt(1 - c * c) * o[i])); };
    window.HIM = window.faceOf(77); window.KID = window.faceOf(91);
    window.sees = (u, c, bx) => Faces.inject(u ? [{ x: bx || 400, y: 120, w: 160, h: 190, score: .95, clear: true, emb: window.at(u, c) }] : []);
  }, x.apps);
  await page.goto('https://farida.app/index.html?noears&nofaces&day&nofx'); await page.waitForTimeout(x.wait || 5200);
  await page.evaluate((owner) => { FaridaPlug.night = () => false;
    if (owner) Faces.S.people.push({ id: 'own-1', name: 'يا كابتن', role: 'owner', emb: [HIM], seen_at: 1, met_at: 1, notes: [] });
    Faces.S.people.push({ id: 'kid-1', name: 'مريم', role: 'family', emb: [KID], seen_at: 1, met_at: 1, notes: [] }); }, x.owner);
  return { ctx, page, errs, net };
}
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), { page, errs } = await open(b, { wait: 4500 });
  await page.evaluate(() => { window.__quit = 0; window.FaridaNative.quit = () => { window.__quit++; }; });
  const st = () => page.evaluate(() => { const c = document.getElementById('carctl'), k = getComputedStyle(c); return { op: +k.opacity, pe: k.pointerEvents, silent: !!(window.Shush && Shush.silent), mic: Talk.micShut(), quit: window.__quit, tip: c.querySelector('.tip').textContent, talk: Talk.state, mode: FaridaUI.mode, shut: !!Face.shut }; });
  const at = (q) => page.evaluate((x) => { const r = document.querySelector('#carctl ' + x).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, q);
  const hit = async (q) => { const r = await at(q); await page.touchscreen.tap((r[0] + r[2]) / 2, (r[1] + r[3]) / 2); };
  const p = await at('.pwr'), m = await at('.mic'), s = await at('.snd'); let z = await st();
  check(z.op > .5 && z.pe === 'auto', 'on her face: ' + JSON.stringify(z));
  check(p[0] < 30 && p[1] < 30 && p[2] <= m[0] && m[2] <= s[0] && p[2] - p[0] >= 44, 'top left, off then mic then sound: ' + [p, m, s]);
  const over = await page.evaluate(() => { const c = document.getElementById('carctl').getBoundingClientRect(); return ['faceClock', 'faceWx', 'faceApps', 'faceBoard', 'faceCams', 'strip', 'mins', 'ver'].filter((i) => { const e = document.getElementById(i), r = e && e.getBoundingClientRect(); return r && r.width && r.left < c.right && c.left < r.right && r.top < c.bottom && c.top < r.bottom; }); });
  check(!over.length, 'over another of her buttons: ' + over);
  if (SHOT) await page.screenshot({ path: path.join(SHOT, 'ctl-tablet.png') });
  const t0 = z.talk; await hit('.snd'); await page.waitForTimeout(500); z = await st(); check(z.silent && z.talk === t0, 'one touch = no sound: ' + JSON.stringify(z));
  await hit('.snd'); await page.waitForTimeout(500); z = await st(); check(!z.silent, 'one more = her sound back: ' + JSON.stringify(z));
  await hit('.mic'); await page.waitForTimeout(500); z = await st(); check(z.mic && z.op > .9, 'the mic closed, and it shows: ' + JSON.stringify(z));
  await hit('.mic'); await page.waitForTimeout(500); z = await st(); check(!z.mic, 'the mic open: ' + JSON.stringify(z));
 // Dec 31 (his rule): a tap on the mic, the sound or the camera there shows no other notice anywhere: no crossed ear, no big button, no line, no small speaker; over a restart too. Closed by his phone: the ear says it as before; a touch on her face with the mic closed shows it for a moment
  const says = () => page.evaluate(() => { const on = (q) => { const e = document.querySelector(q); if (!e) return false; const s = getComputedStyle(e); return s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > .05; }; return { ear: EarSign.S.last, big: on('#micoff'), sil: on('#sil'), note: document.getElementById('note').classList.contains('on') ? document.getElementById('note').textContent : '', tip: document.querySelector('#carctl .tip').textContent }; });
  const quiet = (o) => !o.ear && !o.big && !o.sil && (!o.note || /^مش لاقية البيت/.test(o.note)) && !o.tip; let q;
  for (const b of ['.mic', '.snd', '.cam']) for (const w of ['off', 'on']) { await hit(b); for (const ms of [250, 1600]) { await page.waitForTimeout(ms); q = await says(); check(quiet(q), 'no other notice: ' + b + ' ' + w + ': ' + JSON.stringify(q)); } }
  await hit('.mic'); await hit('.snd'); await page.waitForTimeout(300); await page.reload(); await page.waitForTimeout(4500); q = await says(); z = await st(); check(quiet(q) && z.mic && z.silent && z.op > .9, 'after a restart too, both still lit: ' + JSON.stringify([q, z]));
  await page.evaluate(() => { window.__quit = 0; window.FaridaNative.quit = () => { window.__quit++; }; }); await hit('.snd'); await page.waitForTimeout(1200); await page.evaluate(() => EarSign.nudge()); await page.waitForTimeout(600); q = await says(); check(q.ear === 'shut', 'a touch on her face says why: ' + JSON.stringify(q)); await page.waitForTimeout(6200); q = await says(); check(quiet(q), 'and it goes: ' + JSON.stringify(q)); await hit('.mic'); await page.waitForTimeout(400);
  await page.evaluate(() => Talk.micMute(true, false, 'his phone')); await page.waitForTimeout(1200); q = await says(); check(q.ear === 'shut' && q.big, 'closed by his phone: seen as before: ' + JSON.stringify(q)); await page.evaluate(() => Talk.micMute(false, true)); await page.waitForTimeout(700);
  // Dec 31: the fourth, her camera: closed for real, kept over a restart, nothing but the button (or his phone) opens it
  const cam = () => page.evaluate(() => { const b = document.querySelector('#carctl .cam'), v = Senses.video.srcObject; return { cam: Senses.cam, live: !!(v && v.getTracks().some((t) => t.readyState === 'live')), off: b.classList.contains('off'), lab: b.getAttribute('aria-label'), here: Faces.S.tracks.length, kept: localStorage.getItem('faridaCamOff'), lit: +getComputedStyle(document.getElementById('carctl')).opacity }; });
  const c0 = await at('.cam'), s0 = await at('.snd'); check(s0[2] <= c0[0] && c0[2] - c0[0] >= 44, 'the camera after the sound: ' + [s0, c0]);
  let k = await cam(); check(k.cam === 'on' && k.live && !k.off && /اقفلي/.test(k.lab), 'camera: open: ' + JSON.stringify(k));
  await page.evaluate(() => sees(KID, .8)); await hit('.cam'); await page.waitForTimeout(700); k = await cam(); check(k.cam === 'shut' && !k.live && k.off && k.lit > .9 && k.kept === '1' && !k.here && /افتحي/.test(k.lab), 'camera: closed: ' + JSON.stringify(k));
  if (SHOT) await page.screenshot({ path: path.join(SHOT, 'ctl-cam-shut.png') });
  const no = await page.evaluate(async () => { Senses.again(); Senses.rest(true); Senses.rest(false); await new Promise((r) => setTimeout(r, 900)); const ph = await Photo.take(1); return { cam: Senses.cam, src: !!Senses.video.srcObject, ph: ph.say, ok: ph.ok, blind: FaridaCamKey.blind(), ctx: Faces.context() }; });
  check(no.cam === 'shut' && !no.src && !no.ok && /مقفولة/.test(no.ph) && no.blind === 'shut' && /مقفولة/.test(no.ctx), 'camera: nothing opens it, and she says so: ' + JSON.stringify(no));
  await page.evaluate(() => { Senses.shut(false); Senses.shut(true); Senses.shut(false); }); await page.waitForTimeout(1500); k = await cam(); check(k.cam === 'on' && k.live && !k.kept, 'camera: three quick ones, open at the end: ' + JSON.stringify(k));
  await page.evaluate(() => { Senses.shut(true); Senses.shut(false); Senses.shut(true); }); await page.waitForTimeout(1500); k = await cam(); check(k.cam === 'shut' && !k.live, 'camera: … and closed at the end: ' + JSON.stringify(k));
  await page.reload(); await page.waitForTimeout(4500); k = await cam(); check(k.cam === 'shut' && !k.live && k.off, 'camera: closed after a restart too: ' + JSON.stringify(k)); await page.evaluate(() => { window.__quit = 0; window.FaridaNative.quit = () => { window.__quit++; }; });
  await hit('.cam'); await page.waitForTimeout(1500); k = await cam(); check(k.cam === 'on' && k.live && !k.off, 'camera: open again: ' + JSON.stringify(k));
  await hit('.pwr'); await page.waitForTimeout(150); await hit('.pwr'); await page.waitForTimeout(500); z = await st(); check(!z.quit && /تاني/.test(z.tip) && !z.silent, 'a double tap closes nothing and is no silence: ' + JSON.stringify(z));
  await page.waitForTimeout(3200); z = await st(); check(!z.tip && !z.quit, 'left alone it forgets: ' + JSON.stringify(z));
  await page.evaluate(() => document.body.classList.add('gaming')); await page.waitForTimeout(500); z = await st(); check(z.op < .05 && z.pe === 'none', 'away in a game: ' + JSON.stringify(z)); await page.evaluate(() => document.body.classList.remove('gaming'));
  await page.evaluate(() => FaridaUI.show('clock')); await page.waitForTimeout(1500); z = await st(); check(z.mode === 'clock' && z.op < .05 && z.pe === 'none', 'away on the clock: ' + JSON.stringify(z)); await page.evaluate(() => FaridaUI.show('face')); await page.waitForTimeout(1500);
  await hit('.pwr'); await page.waitForTimeout(1000); await hit('.pwr'); await page.waitForTimeout(700); z = await st(); check(z.quit === 1 && z.shut, 'a second touch closes her app, once: ' + JSON.stringify(z));
  check(!errs.length, errs.slice(0, 3).join(' | ')); await b.close(); console.log(fails ? fails + ' of ' + n + ' failed' : 'no errors (' + n + ' checks)'); process.exit(fails ? 1 : 0);
})();
