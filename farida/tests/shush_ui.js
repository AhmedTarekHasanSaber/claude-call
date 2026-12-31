// «shh» (he asked Dec 19: a finger on his lips = she goes completely silent, her eyes turn orange and stay orange until she
// is let go; no sound of hers at all, no matter what she was saying; a zip-the-lips animation, no «shh» sound).
// The tablet page in Chromium, the NAS, the native bridge and Gemini Live faked.
// A: the silence itself: the voice stops mid-word (the session is closed), no new session, no greeting / police act / chirp /
//    siren, eyes orange through expressions (even hearts and police), blinks, screens and a restart of the app, a DOUBLE tap
//    resumes her (not a single tap, not a voice) and the orange goes; a double tap also turns it on.
// B: the whole chain on real photos (tests/hands/SOURCES.txt) played to the page as its camera (canvas → video): the real
//    models see a finger held on the lips and she goes silent; an index finger up elsewhere, a phone hand, an open palm, a
//    fist don't make her silent.
// Run: node farida/tests/shush_ui.js   (also run by page_ui.js; prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const PICS = path.join(__dirname, 'hands');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', jpg: 'image/jpeg' };
const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };

async function open(b, ctx, query) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const u = new URL(route.request().url()), p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      const q = p.slice(4);
      if (q === 'farida/people') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      if (q === 'farida/conf.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ key: 'test-key-not-real-0000', voice: 'Kore', lang: 'ar', call: '', v: 1 }) });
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
  await page.goto('https://farida.app/index.html' + (query || '?noears&nofaces'));
  return { page, errs };
}

/** the average colour of the bright, opaque pixels on her canvas (the eyes): [r, g, b] or null when nothing is lit */
// 24.19: while a face she doesn't know is in front, one eye is the detective lens (clear glass, a silver rim): her colour
// is read from the other eye then
const eyeColour = (page) => page.evaluate(() => {
  const cv = document.getElementById('face'), c = cv.getContext('2d'), d = c.getImageData(0, 0, cv.width, cv.height).data;
  const M = window.EyeMirror, E = (window.Face && Face.eyes && Face.eyes()) || [];
  const lens = M && M.level > .02 && M.box && M.box.w > 0 && E.find((e) => e.side > 0);
  const k = cv.width / cv.getBoundingClientRect().width;
  let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) {
    if (lens) { const px = (i / 4) % cv.width, py = Math.floor(i / 4 / cv.width); if (Math.hypot(px / k - lens.x, py / k - lens.y) < Math.max(lens.a, lens.b) * 2.1) continue; }
    if (d[i + 3] > 240 && d[i] + d[i + 1] + d[i + 2] > 330) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } }
  return n > 30 ? [r / n, g / n, b / n].map(Math.round) : null;
});
const isOrange = (c) => !!c && c[0] > 170 && c[2] < 110 && c[1] / c[0] > .45 && c[1] / c[0] < .8;   // dimmed by an expression (sad .82) is still orange
const isCyan = (c) => !!c && c[0] < 150 && c[1] > 180 && c[2] > 170;
const tapFace = (page) => page.mouse.click(640, 400);

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream'] });

  // ===== A. the silence
  if (process.env.ONLY !== 'B') {
    console.log('A: the silence');
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
    const { page, errs } = await open(b, ctx);
    await page.waitForFunction(() => window.Shush && window.Face && window.Talk && window.Faces, null, { timeout: 15000 });
    await page.waitForTimeout(2800);   // she wakes up
    check(isCyan(await eyeColour(page)), 'her normal eyes are cyan: ' + await eyeColour(page));
    // a talk in progress, mid-sentence: a fake session that records its stop
    await page.evaluate(() => { window.__stopped = 0; Talk.S.live = { stop() { window.__stopped++; }, sayWhenFree() {}, speaking: true, remainingMs: 4000 }; Talk.S.state = 'open'; Talk.S.unsaid.push('a news item'); });
    const osc0 = await page.evaluate(() => { Face.chirp([[500, 700, .1]]); return window.__osc; });
    check(osc0 > 0, 'before: a chirp makes a sound (' + osc0 + ')');
    await page.evaluate(() => Shush.on('gesture'));
    const a = await page.evaluate(() => ({ silent: Shush.silent, stopped: window.__stopped, state: Talk.state, unsaid: Talk.S.unsaid.length, face: Face.isSilent, muted: Face.muted,
      nat: window.__nat.slice(), stored: localStorage.getItem('shushSince'), expr: Face.expression }));
    check(a.silent && a.face && a.muted, 'silent + her face knows: ' + JSON.stringify(a));
    check(a.stopped === 1 && a.state === 'idle', 'the session was closed at once: ' + JSON.stringify(a));
    check(a.unsaid === 0, 'nothing waiting to be said survives');
    check(a.nat.includes('silent true'), 'the native side is told (the cameras\' sound)');
    check(!!a.stored, 'the silence is kept for a restart');
    check(a.expr === 'shush', 'the shh look: ' + a.expr);
    await page.waitForTimeout(700);
    check(isOrange(await eyeColour(page)), 'her eyes are orange: ' + await eyeColour(page));
    // the zip is drawn under the eyes at ~1 s, then gone, and the orange stays
    const zip = await page.evaluate(() => { const cv = document.getElementById('face'); return cv.width; });
    check(zip > 0, 'canvas');
    await page.waitForTimeout(2500);
    check(isOrange(await eyeColour(page)), 'orange after the animation: ' + await eyeColour(page));
    // no sound of hers at all
    const osc1 = await page.evaluate(() => { Face.chirp([[500, 700, .1]]); Face.siren(2); Face.react('tap'); Face.react('startle'); Face.react('sad'); Face.react('hold'); return window.__osc; });
    check(osc1 === osc0, `silent: no chirp / siren / reaction sound (${osc0} → ${osc1})`);
    // no session, no greeting, no police act
    const opened = await page.evaluate(() => Talk.open(null, 'hi', 'test'));
    check(opened === false && await page.evaluate(() => Talk.state === 'idle'), 'she opens no session while silent');
    await page.evaluate(() => { Faces.inject([{ x: 400, y: 100, w: 200, h: 240, score: .9, clear: true, emb: Array.from({ length: 128 }, (_, i) => Math.sin(i * 1.3 + 7)) }]); });
    await page.evaluate(() => { window.__t = Date.now(); });
    await page.waitForTimeout(2600);
    await page.evaluate(() => Faces.inject([{ x: 400, y: 100, w: 200, h: 240, score: .9, clear: true, emb: Array.from({ length: 128 }, (_, i) => Math.sin(i * 1.3 + 7)) }]));
    await page.waitForTimeout(300);
    check(await page.evaluate(() => !Faces.S.police && Face.expression !== 'police'), 'a stranger: no police act while silent');
    // the orange survives every look she can make: hearts, police, anger, a blink, the small eyes over the clock, the cameras screen
    await page.evaluate(() => { const D = window.FaridaWardrobe; if (D) { D.S.bareTill = Date.now() + 1e9; D.put('', '', ''); } });   // (her clothes by the hour, a night cap at 4 am, are no eyes: this test failed by the hour, Dec 31)
    for (const ex of ['love', 'police', 'angry', 'sad', 'joy', 'asleep', 'dizzy']) {
      await page.evaluate((e) => Face.set(e), ex); await page.waitForTimeout(550);
      const c = await eyeColour(page);
      check(c === null || isOrange(c), `orange while "${ex}": ${c}`);
    }
    await page.evaluate(() => Face.set('neutral')); await page.evaluate(() => Face.blink()); await page.waitForTimeout(150);
    await page.evaluate(() => FaridaUI.show('clock')); await page.waitForTimeout(900);
    check(isOrange(await eyeColour(page)), 'orange over the clock (small eyes): ' + await eyeColour(page));
    await page.evaluate(() => FaridaUI.show('weather')).catch(() => {}); await page.waitForTimeout(500);
    await page.evaluate(() => FaridaUI.show('face')); await page.waitForTimeout(900);
    check(isOrange(await eyeColour(page)), 'orange back on her face: ' + await eyeColour(page));
    // a voice can't wake her: speech frames from the room change nothing
    await page.evaluate(() => { Talk.S.cand = { from: 0, at: 0 }; });
    check(await page.evaluate(() => Shush.silent), 'still silent');
    // a restart of the app: still silent, orange from the first frame, no animation
    await page.reload(); await page.waitForFunction(() => window.Shush && window.Face, null, { timeout: 15000 });
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => ({ silent: Shush.silent, face: Face.isSilent, nat: window.__nat.slice(), expr: Face.expression }));
    check(r.silent && r.face && r.nat.includes('silent true'), 'after a restart she is still silent: ' + JSON.stringify(r));
    check(isOrange(await eyeColour(page)), 'orange right after the restart: ' + await eyeColour(page));
    await page.waitForTimeout(2500);
    check(await page.evaluate(() => { const o0 = window.__osc; Face.chirp([[500, 700, .1]]); return window.__osc === o0; }), 'no sound after the restart either');
    // Dec 19: a single tap never ends the silence; a DOUBLE tap does (and a double tap turns it on), without a talk
    await page.evaluate(() => { Shush.silent = false; Shush.on('gesture'); }); await page.waitForTimeout(300);
    await tapFace(page); await page.waitForTimeout(200);
    check(await page.evaluate(() => Shush.silent), 'a tap inside the animation does not end the silence');
    await page.waitForTimeout(1500);
    await tapFace(page); await page.waitForTimeout(500);
    check(await page.evaluate(() => Shush.silent), 'a single tap does not end the silence');
    const osc2 = await page.evaluate(() => window.__osc);
    await page.waitForTimeout(700); await page.mouse.dblclick(640, 400); await page.waitForTimeout(800);
    const t = await page.evaluate(() => ({ silent: Shush.silent, face: Face.isSilent, muted: Face.muted, nat: window.__nat.slice(-1)[0], stored: localStorage.getItem('shushSince'),
      logs: Talk.S.logs.filter((l) => /open \(/.test(l)), state: Talk.state }));
    check(!t.silent && !t.face && !t.muted && t.nat === 'silent false' && !t.stored, 'a double tap resumes her: ' + JSON.stringify(t));
    check(t.logs.length === 0 && t.state === 'idle', 'the double tap that resumes her opens no talk: ' + JSON.stringify(t));
    await page.waitForTimeout(1500);
    check(isCyan(await eyeColour(page)), 'the orange goes: ' + await eyeColour(page));
    check(await page.evaluate(() => { const o0 = window.__osc; Face.chirp([[500, 700, .1]]); return window.__osc > o0; }), 'her sounds are back');
    // Dec 23: a child drums on her: nothing changes, whatever the pace; two taps with quiet around them still do
    for (const [n, gap] of [[3, 120], [5, 200], [8, 260], [4, 60], [12, 150]]) {
      const d0 = await page.evaluate(() => Shush.drums); await page.waitForTimeout(1100);
      for (let i = 0; i < n; i++) { await page.mouse.click(640 + (i % 2) * 20, 400); await page.waitForTimeout(gap); }
      await page.waitForTimeout(700);
      const d = await page.evaluate(() => ({ silent: Shush.silent, drums: Shush.drums, talk: Talk.state, open: Talk.S.logs.filter((l) => /open \(/.test(l)).length }));
      check(!d.silent && d.drums === d0 + (n >= 5 ? 1 : 0) && d.talk === 'idle' && d.open === 0, n + ' taps every ' + gap + ' ms: drumming, not silence and no talk: ' + JSON.stringify([d0, d]));
    }
    check(/^\d+\.\d+\.3\.\d+\.\d+$/.test(await page.evaluate(() => Talk.hb().shu)), 'the heartbeat tells it: ' + await page.evaluate(() => Talk.hb().shu));
    // and she can go silent again, by a double tap too
    await page.waitForTimeout(1200);
    await page.mouse.dblclick(640, 400); await page.waitForTimeout(1200);
    check(isOrange(await eyeColour(page)) && await page.evaluate(() => Shush.silent), 'silent again');
    check(errs.length === 0, 'A errors: ' + errs.join(' | '));
    await ctx.close();
  }

  // ===== B. the whole chain on real photos
  if (process.env.ONLY === 'A') { await b.close(); if (fails.length) { console.log('FAILED:\n' + fails.map((f) => ' - ' + f).join('\n')); process.exit(1); } console.log('no errors'); return; }
  console.log('B: real photos');
  const feed = async (page, name) => page.evaluate(async (n) => {
    const img = new Image(); img.src = 'testpics/' + n; await img.decode();
    let cv = window.__feed;
    if (!cv) {
      cv = window.__feed = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      window.__feedImg = img; cv.getContext('2d').drawImage(img, 0, 0);
      setInterval(() => { cv.getContext('2d').drawImage(window.__feedImg, 0, 0); Senses.seenAt = performance.now(); Senses.lum = 120; }, 100);   // frames only come while it is drawn on
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = cv.captureStream(15); await v.play();
      Senses.video = v;
    }
    window.__feedImg = img;
  }, name);
  // the time of day is fixed per case (build 9: at night the gesture could never be held, and this test passed or failed
  // by the clock it ran at): «day» / «night» force faces.js's night()
  const runCase = async (name, wantSilent, maxMs, when) => {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
    const { page, errs } = await open(b, ctx, '?noears&' + (when || 'day'));
    await page.waitForFunction(() => window.Faces && Faces.state === 'on', null, { timeout: 60000 });
    await feed(page, name);
    const t0 = Date.now(); let silent = false;
    while (Date.now() - t0 < maxMs) { silent = await page.evaluate(() => Shush.silent); if (silent) break; await page.waitForTimeout(400); }
    const st = await page.evaluate(() => ({ checks: Faces.S.hand.checks, ms: Faces.S.hand.ms, why: Faces.S.hand.why, near: Faces.S.hand.near > 0, off: Faces.S.hand.off, tracks: Faces.S.tracks.length, logs: Faces.S.logs.slice(-4) }));
    const took = ((Date.now() - t0) / 1000).toFixed(1);
    check(silent === wantSilent, `${name} (${when || 'day'}): silent=${silent}, wanted ${wantSilent} (${took}s) ${JSON.stringify(st)}`);
    check(st.checks >= (wantSilent ? 2 : 3), `${name}: the hand check ran (${st.checks})`);
    if (wantSilent) check(isOrange(await (async () => { await page.waitForTimeout(900); return eyeColour(page); })()), `${name}: her eyes went orange`);
    console.log(`  ${name.padEnd(12)} ${(when || 'day').padEnd(5)} silent=${silent} after ${took}s; hand checks ${st.checks}, last ${st.ms} ms, "${st.why}"`);
    check(errs.length === 0, `${name} errors: ` + errs.join(' | '));
    await ctx.close();
  };
  await runCase('mute-1.jpg', true, 40000);
  await runCase('mute-3.jpg', true, 30000);
  await runCase('mute-1.jpg', true, 40000, 'night');   // a finger on his lips works at night too
  for (const n of ['no-one.jpg', 'no-call.jpg', 'no-palm.jpg', 'no-fist.jpg']) await runCase(n, false, 9000);
  await runCase('no-call.jpg', false, 9000, 'night');

  await b.close();
  if (fails.length) { console.log('FAILED:\n' + fails.map((f) => ' - ' + f).join('\n')); process.exit(1); }
  console.log('no errors');
})().catch((e) => { console.log('FAILED: ' + e.stack); process.exit(1); });
