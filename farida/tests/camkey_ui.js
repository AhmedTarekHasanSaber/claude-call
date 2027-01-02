// Build 105 (Dec 25, he said «طلع زرار الكاميرا بره مع بقيه الزراير … تحت على اليمين، وخلي الزرار على طول دمد لغايه لما فريده تشوف وشي … كأن وشي هو المفتاح … ولمده 10 ثواني … مجرد ما وشي يبعد
// الزرار ده تاني يرجع دمد. وطالما شغلت الكاميرات … تفضل شغاله لغايه لما اطلع», and of asking by voice «لازم وشي برضه»): the cameras' icon on her face's screen and its key, in the real page with
// made-up faces (Faces.inject). E: a new star from his phone takes the screen from the cameras and gives it back only when they were really up, as what they were. A: where it is, dim, a touch without him opens nothing and says why in writing; his face lights it, one touch brings the cameras to stay; ten seconds after her last
// sure look it is dim again. B: by voice the same. C: his phone's button needs no face; away from home the stills. D: its place whatever small icons are under it.
// Run: node farida/tests/camkey_ui.js («no errors»); SHOT=<dir> keeps the pictures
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
    if (p.startsWith('nas/farida/still/')) { net.stills++; if (net.slow || net.none) { net.now = (net.now || 0) + 1; net.most = Math.max(net.most || 0, net.now); return void setTimeout(() => { net.now--; route.fulfill(net.none === p ? { status: 503, body: '' } : { status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#4d6a52"/></svg>' }).catch(() => {}); }, net.slow || 0); } return route.fulfill({ status: 200, contentType: 'image/gif', body: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64') }); }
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
const until = async (page, f, ms, a) => { for (let i = 0; i < ms / 50; i++) { if (await page.evaluate(f, a)) return true; await page.waitForTimeout(50); } return false; };
const box = (page) => page.evaluate(() => { const r = (id) => { const e = document.getElementById(id), b = e.getBoundingClientRect(); return getComputedStyle(e).display === 'none' || !b.width || +getComputedStyle(e).opacity === 0 ? null : [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v * 10) / 10); };
  const k = document.getElementById('faceCams'), cs = getComputedStyle(k), sv = k.querySelector('svg'), sb = sv ? sv.getBoundingClientRect() : null;
  return { k: r('faceCams'), b: r('faceBoard'), n: r('faceCount'), a: r('faceApps'), w: r('faceWx'), c: r('faceClock'), op: +cs.opacity, col: cs.color, key: k.classList.contains('key'), ask: k.classList.contains('ask'), svg: sb ? [sb.left, sb.top, sb.right, sb.bottom].map((v) => Math.round(v * 10) / 10) : null }; });
const tap = async (page, r) => page.touchscreen.tap((r[0] + r[2]) / 2, (r[1] + r[3]) / 2);
const nat = (page) => page.evaluate(() => window.__nat.join(','));
const cardNow = (page) => page.evaluate(() => { const t = [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /الكاميرات لصاحب البيت بس/.test(e.textContent || '')).map((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && +getComputedStyle(e).opacity > 0; }); return t.some(Boolean); });
const lineNow = (page, re) => page.evaluate((src) => { const R = new RegExp(src); return [...document.querySelectorAll('body *')].some((e) => e.children.length === 0 && R.test(e.textContent || '') && e.getBoundingClientRect().width > 0); }, re.source);
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const ONLY = process.env.ONLY || '', want = (k) => !ONLY || ONLY.includes(k);   // ONLY=AE: those parts alone
  if (want('A')) { // A: where it is; dim; a touch without him; his face; one touch; ten seconds
    const { ctx, page, errs } = await open(b); let g = await box(page);
    check(g.k && g.b && g.a && g.w && g.c && g.k[2] <= g.a[0] && g.a[2] <= g.b[0] && g.b[3] <= g.w[1] && g.w[3] <= g.c[1] + 1, 'A: the last of the row over the weather and the clock, none on another (Jan 2, as the TV): ' + JSON.stringify(g));
    check(g.k && g.k[2] <= 1280 && g.k[3] - g.k[1] >= 43 && g.k[2] - g.k[0] >= 43 && g.a && Math.abs((g.k[3] - g.k[1]) - (g.a[3] - g.a[1])) < 1, 'A: a finger\'s size, as big as the apps\' icon: ' + JSON.stringify(g.k));
    { const gaps = [g.a[0] - g.k[2], g.n[0] - g.a[2], g.b[0] - g.n[2]]; check(Math.max(...gaps) - Math.min(...gaps) < 1.5, 'A: evenly spaced: ' + gaps); }
    { const mid = (g.k[1] + g.k[3]) / 2, l = g.svg[0] - g.k[0], r = g.k[2] - g.svg[2]; check(g.svg && Math.abs((g.svg[1] + g.svg[3]) / 2 - mid) < 1.2 && Math.abs(l - r) < 1.5, 'A: its picture in its middle: ' + JSON.stringify([g.k, g.svg])); }
    check(!g.key && g.op > .3 && g.op < .5, 'A: nobody there: dim: ' + g.op);
    check(await page.evaluate(() => !document.getElementById('camsBtn') && !document.querySelector('#clock .pill')), 'A: the clock page has no cameras button any more');
    await page.screenshot({ path: path.join(SHOT, 'farida-camkey-dim.png') });
    // a touch with nobody: her eyes look once, nothing opens, a written line, not a word
    await tap(page, g.k); check(await until(page, () => document.getElementById('faceCams').classList.contains('ask'), 600), 'A: a touch on the dim icon: it shows she is looking');
    await page.waitForTimeout(1500); check(await page.evaluate(() => { const e = document.getElementById('camSeek'), r = e && e.querySelector('span').getBoundingClientRect(); return !!e && e.classList.contains('on') && !e.classList.contains('dim') && r.left > 200 && r.right < 1080 && r.bottom < 800; }), 'A: «بُصّ لي» is on the screen while she looks (build 133)');
    await page.screenshot({ path: path.join(SHOT, 'cc-camkey-seek.png') }); await page.evaluate(() => { document.getElementById('camSeek').classList.add('dim'); }); await page.waitForTimeout(60); await page.evaluate(() => { Senses.lum = 0; });
    check(await until(page, () => FaridaCamKey.S.noes === 1, 13000), 'A: nobody she takes for him: refused'); await page.waitForTimeout(500); check(await page.evaluate(() => { FaridaCamKey.S.seekMs = 2400; return !document.getElementById('camSeek').classList.contains('on'); }), 'A: and it goes');
    check(await cardNow(page) && await lineNow(page, /مش شايفة وش حد قدامي|مش متأكدة إنه إنت|ضلمة/), 'A: a written line says whose they are and what to do');
    check((await nat(page)) === '' && await page.evaluate(() => FaridaUI.mode === 'face' && !window.__tts.length && Talk.S.state === 'idle'), 'A: nothing opened, her face stays, not a word: ' + await nat(page));
    await page.screenshot({ path: path.join(SHOT, 'farida-camkey-no.png') });
    // a child she knows, surely her: never the key
    await page.evaluate(() => sees(KID, .8)); await page.waitForTimeout(600); g = await box(page); check(!g.key && await page.evaluate(() => !FaridaCamKey.ok() && Faces.S.tracks.some((t) => t.pid === 'kid-1')), 'A: a child she knows in front: still dim');
    await page.waitForTimeout(4200); await tap(page, g.k); await page.waitForTimeout(700); await page.evaluate(() => sees(KID, .8)); check(await until(page, () => FaridaCamKey.S.noes === 2, 3500), 'A: she touches it: her fresh look says her: refused'); check((await nat(page)) === '', 'A: and nothing opened');
    // a look that isn't surely him (he passes far, a look-alike): no key
    await page.evaluate(() => { Faces.inject([]); }); await page.waitForTimeout(200); await page.evaluate(() => sees(HIM, .36, 700)); await page.waitForTimeout(500); check(await page.evaluate(() => !FaridaCamKey.ok()), 'A: a look that scores .36 for him: not the key');
    // his face: lit
    await page.evaluate(() => { Faces.inject([]); }); await page.waitForTimeout(200); await page.evaluate(() => sees(HIM, .66)); check(await until(page, () => document.getElementById('faceCams').classList.contains('key'), 900), 'A: her eyes see him: the icon lights within a moment');
    await page.waitForTimeout(600); g = await box(page); check(g.key && g.op === 1 && g.col === 'rgb(244, 244, 244)', 'A: lit: full and bright, neither green nor red: ' + JSON.stringify([g.op, g.col]));
    check(!(await cardNow(page)), 'A: and the note of a moment ago went as it lit (he did what it said)');
    await page.screenshot({ path: path.join(SHOT, 'farida-camkey-lit.png') });
    // one touch: the cameras, to stay; two quick touches: once; not her silence
    await page.waitForTimeout(4500);   // (past the note's own time, so the picture after shows the cameras' card alone)
    await page.evaluate(() => sees(HIM, .66)); await tap(page, g.k); await page.waitForTimeout(110); await tap(page, g.k);
    check(await until(page, () => window.__nat.includes('camsStay'), 3500), 'A: one touch: the cameras come'); await page.waitForTimeout(1500);
    check((await nat(page)) === 'camsStay' && await page.evaluate(() => !Shush.silent && !Shush.ons && FaridaCamKey.S.opens === 1), 'A: once, by the way that stays, and two quick touches aren\'t her silence: ' + await nat(page));
    check(await page.evaluate(() => !window.__tts.length && Talk.S.state === 'idle'), 'A: and not a word is said');
    // sixty seconds after her last sure look (he said Dec 31 «٦٠ ث»): dim again; a touch then opens nothing
    await page.evaluate(() => { window.__nat = []; window.__up = ''; Faces.inject([]); sees(HIM, .7); window.__t0 = Date.now(); }); await page.waitForTimeout(600); await page.evaluate(() => Faces.inject([]));
    await page.waitForTimeout(58400); check(await page.evaluate(() => FaridaCamKey.ok() && document.getElementById('faceCams').classList.contains('key')), 'A: 59 seconds after her last look of him: still lit');
    check(await until(page, () => !document.getElementById('faceCams').classList.contains('key'), 2500) && await page.evaluate(() => Date.now() - window.__t0 >= 60000 && Date.now() - window.__t0 < 61200), 'A: at sixty seconds it is dim again: ' + await page.evaluate(() => Date.now() - window.__t0));
    g = await box(page); await tap(page, g.k); check(await until(page, () => FaridaCamKey.S.noes === 3, 3500) && (await nat(page)) === '', 'A: and a touch opens nothing again');
    // the dim icon touched by HIM: her fresh look says him, the cameras come from that one touch
    await page.waitForTimeout(1800); await tap(page, g.k); await page.waitForTimeout(500); await page.evaluate(() => sees(HIM, .58));
    check(await until(page, () => window.__nat.includes('camsStay'), 4000), 'A: he touches the dim icon and looks at her: the cameras from that one touch'); check(await page.evaluate(() => FaridaCamKey.S.noes === 3), 'A: without a refusal');
    check(await page.evaluate(() => /^\d\.\d+\.\d+\.\d+\.\d+\.\d+\.\d+$/.test(FaridaCamKey.hb())), 'A: her heartbeat carries the key\'s numbers: ' + await page.evaluate(() => FaridaCamKey.hb()));
    check(!errs.length, 'A: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  if (want('B')) { // B: by voice («لازم وشي برضه»)
    const { ctx, page, errs } = await open(b);
    let r = await page.evaluate(async () => { const t0 = Date.now(), r = await Talk.tool({ name: 'show_screen', args: { name: 'cameras' } }); return { r: r && r.result, ms: Date.now() - t0 }; });
    check(/بوش صاحب البيت بس/.test(r.r) && /ماتفتحيهاش وماتقوليش إنك فتحتيها/.test(r.r) && r.ms >= 2200 && r.ms < 4200, 'B: «وريني الكاميرات» with nobody: her eyes look first, then not done and she is told what to say: ' + JSON.stringify(r));
    check((await nat(page)) === '' && await page.evaluate(() => FaridaUI.mode === 'face') && !(await cardNow(page)), 'B: nothing opened, and no card over her answer');
    await page.evaluate(() => sees(KID, .8)); await page.waitForTimeout(300);
    r = await page.evaluate(async () => { const r = await Talk.tool({ name: 'show_screen', args: { name: 'cameras' } }); return r && r.result; }); check(/بوش صاحب البيت بس/.test(r) && (await nat(page)) === '', 'B: a child asks: the same');
    // the key ran out between her eyes' answer and the door: she is told they didn't open, never that the screen doesn't exist
    r = await page.evaluate(async () => { sees(HIM, .7); await new Promise((r) => setTimeout(r, 400)); const o = FaridaCamKey.ok; FaridaCamKey.ok = () => false; const r = await Talk.tool({ name: 'show_screen', args: { name: 'cameras' } }); FaridaCamKey.ok = o; Faces.inject([]); FaridaCamKey.S.at = 0; return r; });
    check(r && /ماتفتحتش/.test(r.result) && !/مش موجودة/.test(r.result) && !/^ok/.test(r.result) && !r.scheduling && (await nat(page)) === '', 'B: the key ran out on the way to the door: «they didn\'t open», said aloud, nothing opened: ' + JSON.stringify(r)); await page.waitForTimeout(5200);
    r = await page.evaluate(async () => { const r = await Talk.tool({ name: 'show_screen', args: { name: 'clock' } }); return [r && r.result, FaridaUI.mode]; }); check(/^ok/.test(r[0]) && r[1] === 'clock', 'B: any other screen is nobody\'s key: ' + JSON.stringify(r));
    await page.evaluate(() => FaridaUI.show('face')); await page.waitForTimeout(1500);
    // he asks while her eyes haven't compared him lately: the fresh look finds him, no refusal
    await page.evaluate(() => { Faces.inject([]); window.__nat = []; }); r = await page.evaluate(async () => { setTimeout(() => sees(HIM, .6), 700); const t0 = Date.now(), r = await Talk.tool({ name: 'show_screen', args: { name: 'cameras' } }); return { r: r && r.result, ms: Date.now() - t0 }; });
    check(/^ok/.test(r.r) && r.ms < 3200 && (await nat(page)) === 'camsStay', 'B: he asks and her fresh look finds him: the cameras, to stay: ' + JSON.stringify(r) + ' ' + await nat(page));
    check(await page.evaluate(() => FaridaCamKey.S.vok === 3 && FaridaCamKey.S.vno === 2), 'B: counted (the door that shut on the way was let twice): ' + await page.evaluate(() => FaridaCamKey.hb()));
    // «اقفلي الكاميرات» / another screen asked for: they go
    r = await page.evaluate(async () => { const r = await Talk.tool({ name: 'show_screen', args: { name: 'face' } }); return r && r.result; }); check(/^ok/.test(r) && /camsStay,close/.test(await nat(page)), 'B: asked to close them: closed: ' + await nat(page));
    check(!errs.length, 'B: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  if (want('C')) { // C: his phone's button is him; nothing else opens them; away from home the stills
    const { ctx, page, errs, net } = await open(b);
    check(await page.evaluate(() => FaridaUI.show('cameras')) === false && (await nat(page)) === '', 'C: the screen asked for by anything without his face: refused at the door');
    await page.waitForTimeout(400); check(await cardNow(page), 'C: with the written line');
    check(await page.evaluate(() => FaridaPlug.show('cameras')) === false && (await nat(page)) === '', 'C: a part of hers asking for them: the same door');
    check(await page.evaluate(() => Talk.doAct('show', 'cameras')) === true && await until(page, () => window.__nat.includes('camsOn'), 3500) && (await nat(page)) === 'camsOn', 'C: his phone\'s button (its real order): the cameras, his phone\'s way, no face asked: ' + await nat(page));
    check(await page.evaluate(() => Talk.doAct('show', 'face')) === true, 'C: (its off order is taken)'); await page.waitForTimeout(900); check(/camsOn,close/.test(await nat(page)), 'C: and his phone puts them off');
    // without the part the door stays shut
    await page.evaluate(() => { window.__K = window.FaridaCamKey; window.FaridaCamKey = null; window.__nat = []; }); check(await page.evaluate(() => FaridaUI.show('cameras')) === false && (await nat(page)) === '', 'C: the key\'s part missing: nothing opens');
    await page.evaluate(() => { window.FaridaCamKey = window.__K; });
    // the stills' own way in (a hook of the page) has the same door
    check(await page.evaluate(() => Stills.show()) === false && await page.evaluate(() => !document.getElementById('stills')), 'C: the stills\' own way in: nothing without his face');
    check(await page.evaluate(() => Stills.show({ his: true })) === true && await until(page, () => !!document.getElementById('stills'), 3000), 'C: (and his own way opens them)'); await page.evaluate(() => { const x = document.querySelector('#stills .shut'); if (x) x.click(); }); await page.waitForTimeout(600);
    // away from home: the stills, by the key
    await page.waitForTimeout(4200); await page.evaluate(() => { window.__conn = Office.conn; Office.conn = () => 'ts'; sees(HIM, .7); }); await page.waitForTimeout(500); const g = await box(page);
    await tap(page, g.k); check(await until(page, () => !!document.getElementById('stills') && document.querySelectorAll('#stills img.ok').length === 2, 6000), 'C: away from home his face brings the cameras as stills'); check((await nat(page)) === '' && net.stills >= 2, 'C: (not the live ones)');
    await page.screenshot({ path: path.join(SHOT, 'farida-camkey-stills.png') });
    await page.evaluate(() => Faces.inject([])); await page.waitForTimeout(61000); check(await page.evaluate(() => !!document.getElementById('stills') && !FaridaCamKey.ok()), 'C: he walked away (past the key\'s sixty seconds): they stay');
    await page.evaluate(() => document.querySelector('#stills .shut').click()); await page.waitForTimeout(700); check(await page.evaluate(() => !document.getElementById('stills')), 'C: until × closes them');
    const g2 = await box(page); await tap(page, g2.k); await page.waitForTimeout(3200); check(await page.evaluate(() => !document.getElementById('stills')), 'C: and without him a touch brings none'); await page.evaluate(() => { Office.conn = window.__conn; });
    // build 147 (Dec 28, at work: no picture ever came, and no ✕): a line slower than the 2 s between pictures, and a camera that doesn't answer
    net.slow = 3500; net.none = 'nas/farida/still/Cam2.jpg'; net.most = 0; await page.evaluate(() => Stills.show({ his: true })); check(await until(page, () => document.querySelectorAll('#stills img.ok').length === 1, 9000), 'C: a slow line: the picture comes'); await page.waitForTimeout(5200);
    const sl = await page.evaluate(() => { const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; }, b = document.querySelector('#stills .shut'), r = R(b), at = document.elementFromPoint(r.l + r.w / 2, r.t + r.h / 2); return { ok: document.querySelectorAll('#stills img.ok').length, got: Stills.got, st: [...document.querySelectorAll('#stills .st')].map((x) => x.textContent), shut: r, top: !!at && b.contains(at), nw: document.querySelector('#stills img').naturalWidth }; });
    check(sl.ok === 1 && sl.got >= 2 && sl.nw > 0 && net.most <= 2 && sl.st[0] === '' && /مش بترد/.test(sl.st[1]) && sl.top && sl.shut.w >= 70 && sl.shut.h >= 70 && sl.shut.r <= 1280 && sl.shut.r > 1250 && sl.shut.t >= 0 && sl.shut.t < 24, 'C: one at a time, each fetched once, the silent one says so, ✕ is big and on top: ' + JSON.stringify([sl, net.most]));
    await page.screenshot({ path: path.join(SHOT, 'farida-stills-slow.png') });
    await page.locator('#stills figure').first().click(); await page.waitForTimeout(300); check(await page.evaluate(() => { const r = document.querySelector('#stills figure.big').getBoundingClientRect(); return r.width > 1200; }), 'C: a touch makes one big'); await page.locator('#stills figure').first().click(); check(await page.evaluate(() => !document.querySelector('#stills figure.big')), 'C: and small again');
    await page.locator('#stills .shut').click(); await page.waitForTimeout(700); const n0 = net.stills; await page.waitForTimeout(4500); check(await page.evaluate(() => !document.getElementById('stills')) && net.stills === n0, 'C: ✕ closes, and nothing is asked for after it'); net.slow = 0; net.none = '';
    check(!errs.length, 'C: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  if (want('D')) { // D: its place whatever is under it; she has no face of his; her eyes don't work
    for (const [o, w] of [[{ board: false }, 'no board answer (its icon stays)'], [{ wx: false }, 'no weather'], [{ apps: false }, 'no apps'], [{ board: false, wx: false, apps: false }, 'the clock alone'], [{ wx: false, apps: false }, 'the board alone']]) {
      const { ctx, page } = await open(b, Object.assign({ wait: 4600 }, o)), g = await box(page), side = g.a || g.n || g.b, under = g.w || g.c;
      check(g.k && under && under[1] - g.k[3] >= 2 && under[1] - g.k[3] < 12 && (side ? side[0] - g.k[2] >= 2 && side[0] - g.k[2] < 12 : g.k[2] === 1268), 'D: ' + w + ': no hole beside it or under it: ' + JSON.stringify(g));
      if (w === 'the clock alone') await page.screenshot({ path: path.join(SHOT, 'farida-camkey-alone.png') });
      await ctx.close(); }
    { const { ctx, page, errs } = await open(b, { owner: false, wait: 4600 }), g = await box(page); await page.evaluate(() => sees(KID, .8)); await tap(page, g.k);
      check(await until(page, () => FaridaCamKey.S.noes === 1, 1200) && await lineNow(page, /لسه معرفش وشّه: سجّله من الموبايل/), 'D: she has no face of his: the line says so, at once');
      const r = await page.evaluate(async () => { const t0 = Date.now(), r = await Talk.tool({ name: 'show_screen', args: { name: 'cameras' } }); return { r: r && r.result, ms: Date.now() - t0 }; });
      check(/لسه ماتعرفيش وشّه/.test(r.r) && r.ms < 900 && (await nat(page)) === '', 'D: and by voice she says so, without waiting for a look: ' + JSON.stringify(r)); check(!errs.length, 'D: page errors: ' + errs.join(' ; ')); await ctx.close(); }
    { const { ctx, page, errs } = await open(b, { wait: 4600 }); await page.evaluate(() => { Faces.S.state = 'no (cam)'; }); const g = await box(page); await tap(page, g.k);
      check(await until(page, () => FaridaCamKey.S.noes === 1, 14000) && await lineNow(page, /عينيا مش شغالة دلوقتي: افتحها من موبايلك/) && (await nat(page)) === '', 'D: her eyes don\'t work: the line says so and how he still opens them'); check(!errs.length, 'D: page errors: ' + errs.join(' ; ')); await ctx.close(); }
    { // the clock page without its old button
      const { ctx, page } = await open(b, { wait: 4600 }); await page.evaluate(() => FaridaUI.show('clock')); await page.waitForTimeout(1900); await page.screenshot({ path: path.join(SHOT, 'farida-camkey-clock.png') });
      const s = await page.evaluate(() => { const st = document.querySelector('#clock .strip').getBoundingClientRect(), hs = [...document.querySelectorAll('#hours .hour')].map((e) => e.getBoundingClientRect()); return { n: hs.length, l: Math.round(hs[0].left - st.left), r: Math.round(st.right - hs[hs.length - 1].right), over: hs.some((h, i) => i && h.left < hs[i - 1].right + 4), w: Math.round(hs[0].width) }; });
      check(s.n === 9 && Math.abs(s.l) <= 1 && Math.abs(s.r) <= 1 && !s.over && s.w > 60, 'D: the clock page: nine hours fill the row from edge to edge where the button was, none on another: ' + JSON.stringify(s)); await ctx.close(); }
    { // a game hides the small icons, this one too, lit or dim, and it takes no touch (a song's own style does it with !important: camkey_test.js). And her eyes' fresh looks: six a minute at most
      const { ctx, page, errs } = await open(b, { wait: 4600 });
      const seenAs = (cls) => page.evaluate(async (c) => { const e = document.getElementById('faceCams'), b = document.body; if (c) b.classList.add(c); FaridaCamKey.S.at = 0; e.classList.remove('key'); await new Promise((r) => setTimeout(r, 800)); const dim = getComputedStyle(e).opacity;
        FaridaCamKey.S.who = Faces.people.find((p) => p.role === 'owner').id; FaridaCamKey.S.atM = performance.now(); FaridaCamKey.S.at = Date.now(); await new Promise((r) => setTimeout(r, 1100)); const lit = getComputedStyle(e).opacity, key = e.classList.contains('key'), pe = getComputedStyle(e).pointerEvents; FaridaCamKey.S.at = 0; if (c) b.classList.remove(c); return [dim, lit, key, pe].join(); }, cls);
      const plain = await seenAs(''), game = await seenAs('gaming');
      check(plain === '0.42,1,true,auto', 'D: (on her face: dim .42, lit 1, it takes a touch): ' + plain);
      check(game === '0,0,true,none', 'D: a game hides it, lit or dim, and it takes no touch: ' + game);
      const looks = await page.evaluate(() => { Faces.S.againLog = []; const a0 = Faces.S.agains || 0, n0 = Faces.S.againNo || 0, l = []; for (let i = 0; i < 9; i++) l.push(Faces.again() ? 1 : 0); return l.join('') + ' ' + ((Faces.S.agains || 0) - a0) + ' ' + ((Faces.S.againNo || 0) - n0); });
      check(looks === '111111000 6 3', 'D: six fresh looks a minute at most, the rest keep her eyes\' own pace: ' + looks); check(!errs.length, 'D: page errors: ' + errs.join(' ; ')); await ctx.close(); }
    { // not at his work: the stars board's icon isn't there; the cameras' comes down a place
      const { ctx, page } = await open(b, { wait: 4600 }); await page.evaluate(() => { Office.place = () => 'away'; FaridaPlug.emit('place', { place: 'away', from: 'home', away: true }); }); await page.waitForTimeout(700); const g = await box(page);
      check(g.k && !g.b && g.a && g.a[0] - g.k[2] >= 2 && g.a[0] - g.k[2] < 12, 'D: no board\'s icon (his work): right beside the apps\': ' + JSON.stringify(g)); await ctx.close(); }
  }
  if (want('F')) { // his photo of Dec 25: the check lines left on her screen by five taps in the corner go by themselves
    const { page } = await open(b); await page.evaluate(() => { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, ms === 120000 ? 1500 : ms, ...a); });
    for (let i = 0; i < 5; i++) { await page.evaluate(() => dispatchEvent(new PointerEvent('pointerdown', { clientX: 40, clientY: 40 }))); await page.waitForTimeout(60); }
    check(await until(page, () => /^Farida /.test(document.getElementById('status').textContent), 1200), 'F: five taps show them'); await page.waitForTimeout(2200);
    check(await page.evaluate(() => !window.showSenses && document.getElementById('status').textContent === ''), 'F: and they go by themselves'); }
  if (want('E')) { // E: the stars board over the cameras (his rule of Dec 25: a new star / X takes the screen from anything, then what was on comes back)
    const { ctx, page, errs, net } = await open(b); await page.evaluate(() => sees(HIM, .7)); await page.waitForTimeout(500); const g = await box(page);
    await tap(page, g.k); check(await until(page, () => window.__nat.join() === 'camsStay', 3500), 'E: his face opened the cameras, to stay'); await page.waitForTimeout(1200); await page.evaluate(() => Faces.inject([]));
    net.board = Object.assign({}, BOARD, { ver: 2, star: 2, items: BOARD.items.concat([{ id: 'n1', k: 'star', why: 'ذاكرت كويس', at: 9 }]) }); await page.evaluate(() => FaridaBoard.poll());
    check(await until(page, () => FaridaPlug.shown() === 'board' && window.__nat.join() === 'camsStay,close', 5000), 'E: a new star: the board takes the screen from them: ' + await nat(page));
    check(await until(page, () => /^camsStay,close(,close)*,camsStay$/.test(window.__nat.join()), 30000), 'E: and after it they come back as they were (to stay), though he isn\'t in front: ' + await nat(page)); await page.waitForTimeout(1800);
    check(/^camsStay,close(,close)*,camsStay$/.test(await nat(page)) && await page.evaluate(() => window.__up === 'stay'), 'E: and nothing closes them again behind her face\'s return: ' + await nat(page));
    check(await until(page, () => !FaridaCamKey.ok(), 65000) && await page.evaluate(() => FaridaPlug.shown() !== 'board' && window.__up === 'stay'), 'E: (the key itself runs out, sixty seconds on, and they stay: it is what was on that came back)');
    // the board is over the cameras and his phone brings her face: they don't come back behind it
    await page.evaluate(() => { window.__up = 'stay'; window.__nat = []; }); net.board = Object.assign({}, net.board, { ver: 2.5, star: 2, items: net.board.items.concat([{ id: 'n1b', k: 'star', why: 'ساعدت', at: 9 }]) }); await page.evaluate(() => FaridaBoard.poll());
    check(await until(page, () => FaridaPlug.shown() === 'board', 5000), 'E: another star over them: the board'); await page.waitForTimeout(1500); await page.evaluate(() => { Talk.doAct('show', 'face'); }); await until(page, () => FaridaPlug.shown() !== 'board', 5000); await page.waitForTimeout(14000);
    check(!/cams/.test(await nat(page)), 'E: his phone brought her face: the cameras stay closed: ' + await nat(page));
    // he closed them; within the old ten minutes another one arrives: nothing brings them back
    await page.evaluate(() => { window.__up = ''; window.__nat = []; }); await page.waitForTimeout(900);
    net.board = Object.assign({}, net.board, { ver: 3, x: 1, items: net.board.items.concat([{ id: 'n2', k: 'x', why: 'زعقت', at: 10 }]) }); await page.evaluate(() => FaridaBoard.poll());
    check(await until(page, () => FaridaPlug.shown() === 'board', 5000), 'E: an X after he closed them: the board'); check(await until(page, () => FaridaPlug.shown() !== 'board' && FaridaUI.mode === 'face', 30000), 'E: then her face'); await page.waitForTimeout(1500);
    check(!/cams/.test(await nat(page)), 'E: and no cameras come by themselves: ' + await nat(page));
    // an event's own view is up (it came by itself): a new star takes the screen, and no plain cameras come in its place after it
    await page.evaluate(() => { window.__up = 'ev'; window.__nat = []; }); await page.waitForTimeout(600);
    net.board = Object.assign({}, net.board, { ver: 4, star: 3, items: net.board.items.concat([{ id: 'n3', k: 'star', why: 'رتبت أوضتها', at: 11 }]) }); await page.evaluate(() => FaridaBoard.poll());
    check(await until(page, () => FaridaPlug.shown() === 'board', 5000), 'E: a star over an event\'s view: the board'); check(await until(page, () => FaridaPlug.shown() !== 'board' && FaridaUI.mode === 'face', 30000), 'E: then her face again'); await page.waitForTimeout(1500);
    check(!/cams/.test(await nat(page)), 'E: and no cameras of his come in the event\'s place: ' + await nat(page));
    check(!errs.length, 'E: page errors: ' + errs.join(' ; ')); await ctx.close();
  }
  await b.close(); console.log(fails ? fails + ' of ' + n + ' failed' : 'no errors (' + n + ' checks)'); process.exit(fails ? 1 : 0);
})();
