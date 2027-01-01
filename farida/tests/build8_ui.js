// Farida build 8 (Dec 20): what he asked that night, in Chromium with the NAS, the native bridge, the name check and
// Gemini Live faked:
//   A. an OLD WebView (the modern APIs deleted before the page loads, AudioWorklet gone, a 16 kHz mic refused): she
//      still comes up, shows her version, hears and answers;  B. her build number shows on her face;  C. her errors
//      reach the native side (→ the NAS), masked;  D. the screen is never dimmed, her sleep is the lamp (drawn);
//   E. the room's light sensor with patience (hysteresis), never in a talk or while silent;  F. her drawings (the SVG
//      kept safe) and her other screen tools;  G. every animation plays (fx.js);  H. her eyes never race (slow frames,
//      a long pause, NaN boxes, far targets: always on the screen, bounded speed, one loop);  I. she talks with the NAS
//      out of reach (her settings kept on the tablet), the weather too;  J. her heartbeat carries the new fields.
// Run: node farida/tests/build8_ui.js   (also run by page_ui.js; prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm' };
const KEY = 'test-key-not-real-0000';
const OLD_UA = 'Mozilla/5.0 (Linux; Android 10; AGS3-L09; HMSCore 6.6.0.312) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/74.0.3729.186 Safari/537.36';

const pad = (n) => String(n).padStart(2, '0');
function homeJson(code, t) {
  const now = new Date(), hours = [], days = [];
  for (let i = 0; i < 24; i++) hours.push({ h: pad((now.getHours() + i) % 24) + ':00', t: t, kind: 'rain', pop: 60 });
  for (let i = 0; i < 7; i++) { const d = new Date(now.getTime() + i * 86400000); days.push({ d: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, hi: t + 2, lo: t - 3, code: code, kind: 'rain', pop: 50 }); }
  return { t: Date.now() / 1000, app: 8, weather: { now: { t: t, feels: t, hum: 70, wind: 10, wdir: 10, code: code, kind: 'rain', day: 1 }, hours, days } };
}

async function open(ctx, nas, query) {
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url());
    const p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      const q = p.slice(4);
      if (nas.down) return route.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"no nas"}' });
      if (req.method() === 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
      if (q === 'farida/conf.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nas.conf) });
      if (q === 'farida/hb') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ t: Date.now() / 1000 }) });
      if (q === 'farida/out') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      if (q === 'farida/home.json') { nas.homes = (nas.homes || []).concat([u.search]); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(homeJson(nas.code || 63, nas.temp || 14)) }); }
      return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.route('https://generativelanguage.googleapis.com/**', (route) => {
    if (nas.netOff) return route.abort();   // no internet: her look for Google really fails (a flag set by hand is healed by her)
    nas.checks = (nas.checks || 0) + 1;
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ text: nas.said == null ? 'يا فريدة' : nas.said, called: false }) }] } }] }) });
  });
  await page.addInitScript(() => {
    window.__nat = []; window.__bright = []; window.__perr = []; window.__ready = [];
    window.FaridaNative = { version: () => 8, savePhoto: () => 'ok', cams: () => {}, update: (v) => window.__nat.push('update ' + v), owner: () => false,
      brightness: (v) => window.__bright.push(v), log: () => {}, audioMode: () => {}, silent: (on) => window.__nat.push('silent ' + on),
      pageError: (l) => window.__perr.push(l), ready: (i) => window.__ready.push(i), lux: () => -1, diagNow: () => {},
      nasPost: (id, p, json) => { fetch('nas/' + p, { method: 'POST', body: json }).then(async (r) => window.__nasCb(id, r.status, await r.text())); } };
  });
  await page.addInitScript(require('./fake_live.js'));   // Google Live: her voice and her ears (two kinds of socket)
  await page.goto('https://farida.app/index.html' + (query == null ? '?noears' : query));
  return { page, errs };
}

// an old Android WebView: what Chrome 74 doesn't have, gone before the first script; AudioWorklet missing; a 16 kHz
// AudioContext that refuses the mic ("different sample-rate", what old WebViews said)
function oldWebView() {
  const del = (o, k) => { try { delete o[k]; } catch (e) {} try { if (k in o) Object.defineProperty(o, k, { value: undefined, configurable: true, writable: true }); } catch (e) {} };
  del(Array.prototype, 'at'); del(String.prototype, 'at'); del(Array.prototype, 'flat'); del(Array.prototype, 'flatMap');
  del(Array.prototype, 'findLast'); del(Array.prototype, 'findLastIndex'); del(String.prototype, 'replaceAll');
  del(Object, 'fromEntries'); del(Object, 'hasOwn'); del(Promise, 'allSettled'); del(Promise, 'any');
  del(window, 'structuredClone'); del(AbortSignal, 'timeout'); del(window, 'queueMicrotask'); del(window, 'requestIdleCallback');
  try { Object.defineProperty(Crypto.prototype, 'randomUUID', { value: undefined, configurable: true }); } catch (e) {}
  del(window, 'AudioWorkletNode');
  try { Object.defineProperty(BaseAudioContext.prototype, 'audioWorklet', { get() { return undefined; }, configurable: true }); } catch (e) {}
  const AC = window.AudioContext;
  window.AudioContext = function (o) {
    const c = new AC(o);
    if (o && o.sampleRate) c.createMediaStreamSource = () => { throw new DOMException('Connecting AudioNodes from AudioContexts with different sample-rate is currently not supported.', 'NotSupportedError'); };
    return c;
  };
  window.AudioContext.prototype = AC.prototype;
  window.__old = true;
}

const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); else if (process.env.VERBOSE) console.log('ok  ' + what.slice(0, 400)); };
const feed = (page, kind, ms) => page.evaluate(([kind, ms]) => {
  const n = Math.round(16 * ms), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = kind === 'speech' ? .22 * Math.sin(i * 2 * Math.PI * 180 / 16000) + .08 * Math.sin(i * 2 * Math.PI * 540 / 16000) + (Math.random() - .5) * .01 : (Math.random() - .5) * .002;
  Ears.push(x, 16000);
}, [kind, ms]);
async function silenceFor(page, ms) { for (let t = 0; t < ms; t += 100) { await feed(page, 'silence', 100); await page.waitForTimeout(100); } }
const say = async (page, ms) => { await silenceFor(page, 300); await feed(page, 'speech', ms || 900); await silenceFor(page, 1300); };   // (the mic goes on: his turn is over 0.9 s after his last word, her sound and her tools wait for that)
// talks asked: voice sockets that were told something (a ready one waiting beside it, and her ears' socket, don't count)
const nws = (page) => page.evaluate(() => window.__ws.voices().filter((w) => !w.waiting).length);
// her voice is asked in writing only when his turn is over: silence goes on until the talk's socket was asked
async function talking(page) {
  for (let i = 0; i < 50; i++) {
    if (await page.evaluate(() => Talk.awake && window.__ws.voices().some((w) => !w.waiting && w.readyState === 1))) return true;
    await silenceFor(page, 100);
  }
  return false;
}
const toolCall = (page, name, args) => page.evaluate(([name, args]) => window.__ws.talk().recv({ toolCall: { functionCalls: [{ id: 'c-' + name + Math.random(), name, args }] } }), [name, args]);
const lastResp = async (page, name) => page.evaluate((name) => { const w = window.__ws.talk(); const r = w.sent.filter((m) => m.toolResponse).map((m) => m.toolResponse.functionResponses[0]).filter((x) => x.name === name); return r.length ? r[r.length - 1].response : null; }, name);
const chunk = (page) => page.evaluate(() => { const n = 2400, a = new Int16Array(n); for (let i = 0; i < n; i++) a[i] = Math.round(8000 * Math.sin(i * 2 * Math.PI * 220 / 24000));
  let bin = ''; const u = new Uint8Array(a.buffer); for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]);
  window.__ws.talk().recv({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: btoa(bin) } }] } } }); });

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const conf = { key: KEY, voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 3 };

  // ===== A. an old WebView: she comes up, shows her version, hears and answers
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, userAgent: OLD_UA });
    await ctx.addInitScript(oldWebView);
    const nas = { conf };
    const { page, errs } = await open(ctx, nas);
    await page.waitForTimeout(2500);
    const st = await page.evaluate(() => ({ old: window.__old, at: typeof [].at, ready: FaridaDiag.ready, miss: FaridaDiag.miss, ver: document.getElementById('ver').textContent,
      op: +getComputedStyle(document.getElementById('ver')).opacity, readyCalls: window.__ready.length, talk: !!window.Talk && !Talk.stub, perr: window.__perr.slice() }));
    check(st.old && st.ready && st.miss.length === 0 && st.readyCalls === 1 && st.talk, 'A: an old WebView: every part started, the native side told: ' + JSON.stringify(st));
    check(st.at === 'function', 'A: the polyfills stand in for what it lacks (Array.at): ' + st.at);
    check(/^الإصدار 8/.test(st.ver) && st.op > .1, 'A: her version shows on her face: ' + JSON.stringify([st.ver, st.op]));
    check(errs.length === 0 && st.perr.length === 0, 'A: no errors on the old WebView: ' + JSON.stringify(errs.concat(st.perr)).slice(0, 600));
    await page.evaluate(() => { Talk.S.idleMs = 2500; });
    nas.said = 'يا فريدة الساعة كام';
    await say(page, 900);
    check(await talking(page) && await nws(page) === 1, 'A: old WebView: her name opens a talk');
    await silenceFor(page, 600); await chunk(page); await chunk(page); await page.waitForTimeout(300);
    check(await page.evaluate(() => window.__starts.length >= 2), 'A: old WebView: her answer plays');
    // her ears on the old WebView: the 16 kHz mic refused → the default rate; no AudioWorklet → the old processor
    const p2 = await ctx.newPage();
    const errs2 = []; p2.on('pageerror', (e) => errs2.push(e.message));
    await p2.route('https://farida.app/**', (route) => {
      const p = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\//, '') || 'index.html';
      if (p.startsWith('nas/')) return route.fulfill({ status: 502, body: '{}' });
      const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
      if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
      route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
    });
    await p2.goto('https://farida.app/index.html?nofaces&noshush');
    await p2.waitForTimeout(3500);
    const e1 = await p2.evaluate(() => ({ st: Ears.state, tap: Ears.tap, why: Ears.why || '', rate: Ears.rate, n: Ears.n }));
    await p2.waitForTimeout(1000);
    const n2 = await p2.evaluate(() => Ears.n);
    check(e1.st === 'on' && e1.tap === 'script' && /^16k/.test(e1.why) && n2 > e1.n, 'A: her ears on the old WebView (default rate, old processor), frames flowing: ' + JSON.stringify(e1) + ' → ' + n2);
    check(errs2.length === 0, 'A: ears page errors: ' + errs2.join(' | '));
    fails.push(...errs.map((e) => 'A: ' + e));
    await ctx.close();
  }

  // ===== the rest on today's Chromium
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['camera', 'microphone'] });
  const nas = { conf };
  const { page, errs } = await open(ctx, nas, '?noears&nofx');
  await page.waitForTimeout(2500);
  await page.evaluate(() => { Talk.S.idleMs = 2500; });

  // B. her build number on her face (he said «فريدة مفتوحة ومش مكتوب version»)
  const vb = await page.evaluate(() => ({ face: document.body.classList.contains('face'), t: document.getElementById('ver').textContent, op: +getComputedStyle(document.getElementById('ver')).opacity }));
  check(vb.face && /^الإصدار 8/.test(vb.t) && vb.op > .1, 'B: «الإصدار 8» shows on her full face: ' + JSON.stringify(vb));

  // C. her errors reach the native side (→ the NAS), masked; a file that fails leaves a stand-in
  await page.evaluate(() => { setTimeout(() => { const o = null; o.boom('AIzaSyFAKEFAKEFAKEFAKEFAKEFAKE12345 from 192.168.1.20'); }, 0); });
  await page.evaluate(() => { Promise.reject(new Error('no answer from 10.0.0.7 key=abcdef')); });
  await page.waitForTimeout(300);
  const pe = await page.evaluate(() => window.__perr.slice());
  check(pe.some((l) => /^error: TypeError/.test(l) && /@:\d+|@index.html:\d+|@.*:\d+/.test(l)), 'C: a thrown error is reported: ' + JSON.stringify(pe));
  check(pe.some((l) => /^promise: Error: no answer/.test(l)), 'C: an unhandled promise refusal is reported: ' + JSON.stringify(pe));
  check(!/AIza|192\.168|10\.0\.0\.7|abcdef/.test(pe.join(' ')), 'C: keys and addresses masked: ' + JSON.stringify(pe));
  const nPe = pe.length;
  await page.evaluate(() => { for (let i = 0; i < 5; i++) FaridaDiag.add('fx', new Error('same thing ' + i)); });
  check((await page.evaluate(() => window.__perr.length)) === nPe + 1, 'C: the same error again (numbers aside) is said once');
  check(await page.evaluate(() => window.__ready.length === 1 && JSON.parse(window.__ready[0]).miss === ''), 'C: the page told the native side it is up');

  // D. the screen is never dimmed (he said «عايز الشاشه منوره علي اخرها علي طول حتي لو هيا نايمه»); her sleep is the lamp
  check(await page.evaluate(() => window.__bright.length > 0 && window.__bright.every((v) => v >= 1)), 'D: full brightness asked: ' + await page.evaluate(() => JSON.stringify(window.__bright)));
  await page.evaluate(() => { window.__lampSeen = []; const t = setInterval(() => { const r = document.getElementById('lamp'); if (r && r.classList.contains('on')) window.__lampSeen.push(Date.now()); }, 50); setTimeout(() => clearInterval(t), 4000); });
  check(await page.evaluate(() => Talk.sleep('test') && Face.state === 'asleep' && Face.dozing), 'D: Talk.sleep → asleep at once (her state)');
  await page.waitForTimeout(1200);
  check(await page.evaluate(() => Lamp.busy && document.getElementById('lamp').classList.contains('on')), 'D: the bulb comes down');
  await page.waitForTimeout(2600);
  await page.waitForFunction(() => !Lamp.busy, null, { timeout: 6000 }).catch(() => {});
  const ls = await page.evaluate(() => ({ dark: Lamp.dark, busy: Lamp.busy, steps: Lamp.last && Lamp.last.steps, night: +getComputedStyle(document.getElementById('night')).opacity,
    out: document.body.classList.contains('lightsout'), shown: document.getElementById('lamp').classList.contains('on'), ms: Lamp.last && Lamp.last.ms }));
  check(ls.dark && !ls.busy && ls.out && ls.night > .9 && !ls.shown && JSON.stringify(ls.steps) === '["down","tug","flicker","off","up"]' && ls.ms > 2000 && ls.ms < 4200,
    'D: sleep = the bulb down, a tug, a flicker, the light off, the bulb up (≈2.5-3.5 s): ' + JSON.stringify(ls));
  check(await page.evaluate(() => window.__bright.every((v) => v >= 1)), 'D: asleep, still full brightness');
  check(await page.evaluate(() => Talk.wakeUp('test') && Face.state === 'idle' && !Face.dozing && Face.shut), 'D: Talk.wakeUp → awake at once, her lids held shut in the dark');
  await page.waitForTimeout(1000);   // the wake chain is ~2.7 s of animations: wait for its end (a loaded machine is slower)
  await page.waitForFunction(() => !Lamp.busy, null, { timeout: 6000 }).catch(() => {});
  const lw = await page.evaluate(() => ({ dark: Lamp.dark, steps: Lamp.last && Lamp.last.steps, night: +getComputedStyle(document.getElementById('night')).opacity, shut: Face.shut, out: document.body.classList.contains('lightsout') }));
  check(!lw.dark && !lw.out && lw.night < .05 && !lw.shut && JSON.stringify(lw.steps) === '["down","tug","on","up"]', 'D: wake = the bulb down, a tug, the light on, eyes open, the bulb up: ' + JSON.stringify(lw));
  // a wake in the middle of falling asleep: no darkness at all, the bulb just goes back
  await page.evaluate(() => Talk.sleep('test')); await page.waitForTimeout(500);
  await page.evaluate(() => Talk.wakeUp('test')); await page.waitForTimeout(1600);
  check(await page.evaluate(() => !Lamp.dark && !Lamp.busy && !document.body.classList.contains('lightsout') && !Face.shut), 'D: woken while the bulb came down: no dark');
  // offline (no internet / key / NAS / mic) is a colour over her sleep, not instead of it: shut AND grey, the lamp still goes out
  nas.netOff = true;
  await page.evaluate(() => { Talk.S.netDown = true; Talk.mood(); });
  check(await page.evaluate(() => Face.state === 'offline' && Face.tint === 'grey' && !Face.dozing), 'D: no internet = grey eyes, open');
  check(await page.evaluate(() => Talk.sleep('test') && Face.dozing && Face.tint === 'grey'), 'D: asleep while offline: shut and grey');
  await page.waitForTimeout(3700);
  await page.waitForFunction(() => !Lamp.busy, null, { timeout: 6000 }).catch(() => {});
  check(await page.evaluate(() => Lamp.dark && Lamp.last && Lamp.last.steps.indexOf('off') >= 0), 'D: the lamp goes out while offline too');
  check(await page.evaluate(() => Talk.wakeUp('test') && !Face.dozing && Face.tint === 'grey'), 'D: woken while offline: open and grey');
  await page.waitForTimeout(3300);
  await page.waitForFunction(() => !Lamp.busy, null, { timeout: 6000 }).catch(() => {});
  check(await page.evaluate(() => !Lamp.dark && !Lamp.busy), 'D: the lamp comes back on while offline');
  nas.netOff = false;
  await page.evaluate(() => { Talk.S.netDown = false; Talk.mood(); });
  check(await page.evaluate(() => Face.state === 'idle' && !Face.tint && !Face.dozing), 'D: the internet back = her colour back');

  // E. the room's light (room.js), with patience: dark = < 5 lux for 20 s, light = > 25 lux for 5 s
  const room = await page.evaluate(async () => {
    const out = {}, t0 = Date.now();
    Room.reset();
    Room.feed(200, t0); Room.feed(200, t0 + 5100); out.light = Room.state;
    Room.feed(2, t0 + 10000); Room.feed(2, t0 + 29000); out.notYet = !Talk.asleep;
    Room.feed(30, t0 + 29500); Room.feed(2, t0 + 30000); Room.feed(2, t0 + 49000); out.flicker = !Talk.asleep && Room.state === 'light';   // a light in between: the 20 s start again
    Room.feed(2, t0 + 50100); out.dark = Room.state; out.slept = Talk.asleep && Face.state === 'asleep';
    Room.feed(15, t0 + 52000); Room.feed(15, t0 + 90000); out.between = Room.state === 'dark' && Talk.asleep;   // 5..25: nothing changes
    Room.feed(40, t0 + 91000); Room.feed(40, t0 + 95000); out.wait5 = Talk.asleep;
    Room.feed(40, t0 + 96100); out.woke = !Talk.asleep && Room.state === 'light';
    // never in a talk: dark while a talk is open → she sleeps when it's over
    Talk.S.state = 'open';
    Room.feed(1, t0 + 100000); Room.feed(1, t0 + 121000); out.inTalk = !Talk.asleep && Room.state === 'dark';
    Talk.S.state = 'idle'; Room.tick(t0 + 122000); out.after = Talk.asleep;
    Room.feed(60, t0 + 130000); Room.feed(60, t0 + 135500); out.woke2 = !Talk.asleep;
    // never while silent
    Shush.on('test'); Room.feed(1, t0 + 140000); Room.feed(1, t0 + 161000); out.silent = !Talk.asleep && Shush.silent; Shush.off('test');
    out.hb = decodeURIComponent(window.faridaHb());
    return out;
  });
  check(room.light === 'light' && room.notYet && room.flicker && room.dark === 'dark' && room.slept && room.between && room.wait5 && room.woke && room.inTalk && room.after && room.woke2 && room.silent,
    'E: the light sensor with patience, never in a talk or while silent: ' + JSON.stringify(room));
  check(/lux:1,room:dark/.test(room.hb) || /lux:\d+,room:\w+/.test(room.hb), 'E: lux in her heartbeat: ' + room.hb);
  await page.waitForTimeout(3500);   // the last lamp finishes

  // F. her drawings: only the safe SVG kept
  const san = await page.evaluate(() => {
    const r = Draw.sanitize('<svg viewBox="0 0 100 100" onload="window.__x1=1"><script>window.__x2=1</script><circle cx="50" cy="50" r="20" onclick="window.__x3=1" fill="red"/>' +
      '<foreignObject><div>hi</div></foreignObject><a href="javascript:window.__x4=1"><rect x="1" y="1" width="5" height="5"/></a><image href="https://evil.example/x.png"/>' +
      '<path d="M10 10 L90 90" stroke="url(#g)" style="fill:red"/><text x="10" y="90">مرحبا</text><img src="x" onerror="window.__x5=1"><use href="#a"/><animate attributeName="r"/></svg>');
    const inner = Draw.sanitize('<circle cx="5" cy="5" r="3"/>'), bad = Draw.sanitize('<div>no</div>'), big = Draw.sanitize('<svg>' + 'x'.repeat(31000) + '</svg>');
    return { svg: r.svg || '', n: r.n, dropped: r.dropped, inner: !!inner.el && /viewBox="0 0 100 100"/.test(inner.svg), bad: bad.error, big: big.error };
  });
  await page.waitForTimeout(300);
  const ran = await page.evaluate(() => [window.__x1, window.__x2, window.__x3, window.__x4, window.__x5].filter(Boolean).length);
  check(ran === 0, 'F: nothing in a drawing ever runs: ' + ran);
  check(!/script|onload|onclick|foreignObject|javascript|image|href|url\(|style|onerror|<use|animate|<a/i.test(san.svg) && /<circle/.test(san.svg) && /<path/.test(san.svg) && /مرحبا/.test(san.svg) && san.dropped > 5,
    'F: the sanitizer keeps shapes and text only: ' + JSON.stringify(san).slice(0, 700));
  check(san.inner && san.bad && san.big, 'F: a bare shape is wrapped; no svg / too big are refused: ' + JSON.stringify([san.inner, san.bad, san.big]));
  // the tools through a real (fake) talk
  nas.said = 'يا فريدة ارسميلي بيت';
  await say(page, 900);
  check(await talking(page), 'F: a talk is open for the tools');
  await toolCall(page, 'draw', { svg: '<svg viewBox="0 0 100 100"><path d="M20 60 L50 30 L80 60 Z" stroke="#ffd666"/><rect x="28" y="60" width="44" height="30" stroke="#3cf2e6"/><circle cx="80" cy="18" r="8" fill="#ffd666"/><text x="50" y="98" text-anchor="middle">بيتنا</text></svg>', seconds: 20 });
  await page.waitForTimeout(2500);
  const dr = await page.evaluate(() => ({ on: document.getElementById('drawing') && document.getElementById('drawing').className === 'on', n: document.querySelectorAll('#drawing svg *').length,
    dash: Array.from(document.querySelectorAll('#drawing path, #drawing rect')).map((e) => e.style.strokeDashoffset), busy: Draw.busy, count: Draw.count }));
  check(dr.on && dr.n >= 4 && dr.dash.every((d) => d === '0' || d === '0px') && dr.busy, 'F: her drawing is on the screen, drawn line by line: ' + JSON.stringify(dr));
  check(/اترسمت/.test(JSON.stringify(await lastResp(page, 'draw'))), 'F: the draw tool answers');
  await toolCall(page, 'clear_drawing', {}); await page.waitForTimeout(800);
  check(await page.evaluate(() => !Draw.busy && document.getElementById('drawing').className !== 'on'), 'F: clear_drawing takes it away');
  await toolCall(page, 'draw', { svg: '<div>nothing</div>' }); await page.waitForTimeout(300);
  check(/ماتنفعش/.test(JSON.stringify(await lastResp(page, 'draw'))), 'F: a drawing that isn\'t SVG is refused with how to do it');
  // X-O: he taps, she plays by the tool; quick taps on the board are never her «silent» double tap
  await toolCall(page, 'tictactoe', { action: 'start', first: 'him' }); await page.waitForTimeout(400);
  check(await page.evaluate(() => document.getElementById('ttt').classList.contains('on') && Draw.game().turn === 'X'), 'F: X-O on the screen, he starts');
  await page.click('#ttt .cell[data-i="4"]'); await page.waitForTimeout(80); await page.click('#ttt .cell[data-i="4"]');
  await page.waitForTimeout(600);
  check(await page.evaluate(() => !Shush.silent && Draw.game().c[4] === 'X' && Draw.game().turn === 'O'), 'F: his tap is his move (two quick taps on the board: not silent)');
  // told in writing, as a whole turn of its own, once she is free (it waits while she speaks)
  await page.waitForFunction(() => window.__ws.talk().sent.some((m) => m.clientContent && m.clientContent.turnComplete && /إكس أو/.test(JSON.stringify(m.clientContent.turns))), null, { timeout: 8000 }).catch(() => {});
  check(await page.evaluate(() => window.__ws.talk().sent.some((m) => m.clientContent && m.clientContent.turnComplete && /إكس أو/.test(JSON.stringify(m.clientContent.turns)))), 'F: she is told it is her turn: ' + await page.evaluate(() => window.__ws.told(window.__ws.talk()).slice(-300)));
  await toolCall(page, 'tictactoe', { action: 'move', cell: 1 }); await page.waitForTimeout(300);
  check(await page.evaluate(() => Draw.game().c[0] === 'O' && Draw.game().turn === 'X'), 'F: her move by the tool');
  await page.evaluate(() => Talk.close('test')); await page.waitForTimeout(300);
  await page.click('#ttt .cell[data-i="8"]'); await page.waitForTimeout(1200);
  check(await page.evaluate(() => Draw.game() && Draw.game().c.filter((x) => x === 'O').length === 2), 'F: the talk is over: she plays by herself');
  await page.evaluate(() => Draw.tool('tictactoe', { action: 'end' }));
  // draw with me: his strokes go to her as a picture
  nas.said = 'يا فريدة تعالي نرسم';
  await say(page, 900); check(await talking(page), 'F: a talk is open to draw together');
  await toolCall(page, 'draw_with_me', { on: true }); await page.waitForTimeout(400);
  const box = await page.evaluate(() => { const r = document.querySelector('#pad canvas').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  await page.mouse.move(box.x + box.w * .3, box.y + box.h * .5); await page.mouse.down();
  for (let i = 0; i < 12; i++) await page.mouse.move(box.x + box.w * (.3 + i * .03), box.y + box.h * (.5 - Math.sin(i / 3) * .2));
  await page.mouse.up(); await page.waitForTimeout(1800);
  // the picture goes with the words about it (inlineData in a clientContent), when she is free
  const pics = () => window.__ws.voices().flatMap((w) => w.sent).flatMap((m) => m.clientContent && m.clientContent.turnComplete ? m.clientContent.turns.flatMap((t) => t.parts) : [])
    .filter((p) => p.inlineData).map((p) => p.inlineData.mimeType + ':' + p.inlineData.data.length);
  await page.waitForFunction(`(${pics})().length > 0`, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(800);
  const padSent = await page.evaluate(pics);
  check(padSent.length === 1 && /^image\/jpeg:\d{3,}/.test(padSent[0]) && !(await page.evaluate(() => Shush.silent)), 'F: his drawing goes to her as one JPEG: ' + JSON.stringify(padSent));
  await page.mouse.dblclick(box.x + box.w * .6, box.y + box.h * .6); await page.waitForTimeout(400);
  check(!(await page.evaluate(() => Shush.silent)), 'F: a double tap on the pad isn\'t her silence');
  await toolCall(page, 'draw_with_me', { on: false }); await page.waitForTimeout(300);
  check(await page.evaluate(() => !Draw.busy && !document.getElementById('pad').classList.contains('on')), 'F: the pad closes');
  // the camera big with a ring on his face (the picture stays here)
  await page.evaluate(() => Faces.inject([{ x: 260, y: 120, w: 160, h: 200, score: .95, clear: true, emb: Array.from({ length: 128 }, (_, i) => Math.cos(i * .7)) }]));
  await toolCall(page, 'point_camera', { target: 'face', label: 'إنت هنا' }); await page.waitForTimeout(500);
  const pc = await page.evaluate(() => ({ on: !!document.getElementById('peekbig') && document.getElementById('peekbig').className === 'on', rings: document.querySelectorAll('#peekbig circle').length, lbl: (document.querySelector('#peekbig .lbl') || {}).textContent }));
  const pcr = JSON.stringify(await lastResp(page, 'point_camera'));
  check((pc.on && pc.rings === 1 && pc.lbl === 'إنت هنا') || /مش شغالة/.test(pcr), 'F: point_camera: the camera big with a ring on him: ' + JSON.stringify(pc) + ' ' + pcr);
  await toolCall(page, 'clear_drawing', {}); await page.waitForTimeout(300);

  // G. every animation she knows plays, and the loop stops when nothing plays
  const names = await page.evaluate(() => FaridaTablet.ANIMS);
  const played = await page.evaluate((names) => names.map((n) => [n, Fx.play(n, { tool: true })]), names);
  check(names.length >= 15 && played.every((p) => p[1]), 'G: every animation plays: ' + JSON.stringify(played.filter((p) => !p[1])));
  check(await page.evaluate((names) => names.every((n) => Fx.names.includes(n)) && Fx.names.length >= 21, names), 'G: fx.js knows every name the tool offers');
  await page.waitForTimeout(400);
  check(await page.evaluate(() => Fx.playing.length > 0 && document.getElementById('fx').classList.contains('on')), 'G: they draw');
  // (Jan 1, 2027: her newer moves last up to 7 s; the 5.2 s here was the old ones')
  await page.waitForFunction(() => Fx.playing.length === 0 && !document.getElementById('fx').classList.contains('on'), null, { timeout: 9000 }).catch(() => {});
  check(await page.evaluate(() => Fx.playing.length === 0 && !document.getElementById('fx').classList.contains('on')), 'G: nothing plays → nothing runs');
  nas.said = 'يا فريدة';
  await page.evaluate(() => { window.__live.auto = false; });   // she says no word of her own in this turn
  await say(page, 900); check(await talking(page), 'G: a talk is open for her animations');
  await toolCall(page, 'animate', { name: 'confetti' }); await page.waitForTimeout(300);
  // done, and asked to say a little word with it: he must hear something when she hasn't spoken yet
  check(JSON.stringify(await lastResp(page, 'animate')) === JSON.stringify({ result: 'ok. قولي كلمة صغيرة خفيفة عليها بس.' }) && await page.evaluate(() => Fx.last && Fx.last.name === 'confetti'), 'G: the animate tool: ' + JSON.stringify(await lastResp(page, 'animate')));
  await toolCall(page, 'animate', { name: 'moonwalk' }); await page.waitForTimeout(200);
  check(/yawn/.test(JSON.stringify(await lastResp(page, 'animate'))), 'G: an unknown one lists what she knows');
  await toolCall(page, 'face', { mood: 'love' }); await page.waitForTimeout(200);
  check(await page.evaluate(() => Fx.last && Fx.last.name === 'love'), 'G: «بحبك» = hearts float up');
  await page.evaluate(() => { Talk.close('test'); window.__live.auto = true; });

  // H. her eyes never race (he said «عينها بتقعد تجري فالشاشه بسرعه كانها قطار بيعدي»): slow frames, a long pause, NaN
  //    boxes, far targets → always on the screen, a bounded move per frame, one loop
  const eyes = await page.evaluate(async () => {
    const out = { frames: 0, maxMove: 0, maxDt: 0, off: 0, nan: 0, maxGaze: 0 };
    let prev = null;
    const W = innerWidth, H = innerHeight;
    function sample() {
      const d = Face.debug(), e = d.eyes;
      out.frames++; out.maxDt = Math.max(out.maxDt, d.dt);
      out.maxGaze = Math.max(out.maxGaze, Math.abs(d.gaze[0]), Math.abs(d.gaze[1]));
      if (!e || !e.every((x) => isFinite(x.x) && isFinite(x.y) && isFinite(x.a) && isFinite(x.b))) { out.nan++; return; }
      for (const x of e) if (x.x < 0 || x.x > W || x.y < 0 || x.y > H) out.off++;
      if (prev) out.maxMove = Math.max(out.maxMove, Math.hypot(e[0].x - prev[0].x, e[0].y - prev[0].y));
      prev = e;
    }
    let on = true; (function f() { if (!on) return; sample(); requestAnimationFrame(f); })();
    // far targets, NaN / Infinity, a person box out of range, hammered every 90 ms
    const hammer = setInterval(() => {
      Face.look((Math.random() - .5) * 400, (Math.random() - .5) * 400, 300);
      Face.attend(Math.random() < .3 ? NaN : (Math.random() - .5) * 1e6, Math.random() < .3 ? Infinity : (Math.random() - .5) * 1e6);
    }, 90);
    Faces.inject([{ x: NaN, y: NaN, w: NaN, h: NaN, score: .9, clear: true, emb: Array.from({ length: 128 }, () => NaN) }]);
    // a busy tablet: frames 60-80 ms apart for 3 s (the ORT models, an update)
    const busyEnd = performance.now() + 3000;
    await new Promise((ok) => { (function busy() { const t = performance.now() + 70; while (performance.now() < t) {} if (performance.now() < busyEnd) setTimeout(busy, 0); else ok(); })(); });
    // a long pause (the app in the background, the update screen): 2.5 s without a frame
    { const t = performance.now() + 2500; while (performance.now() < t) {} }
    await new Promise((ok) => setTimeout(ok, 1200));
    clearInterval(hammer); on = false;
    out.loops = Face.debug().loops; out.W = W; out.H = H;
    return out;
  });
  check(eyes.frames > 30 && eyes.nan === 0 && eyes.off === 0, 'H: her eyes stay on the screen, always numbers: ' + JSON.stringify(eyes));
  check(eyes.maxDt <= .05 + 1e-9 && eyes.maxGaze <= 1.15 + 1e-9, 'H: a frame counts 50 ms at most, the gaze stays in its range: ' + JSON.stringify(eyes));
  check(eyes.maxMove < eyes.W * .09, 'H: no eye jumps across the screen in one frame: ' + JSON.stringify(eyes));
  check(eyes.loops === 1, 'H: one animation loop: ' + eyes.loops);

  // I. out of the NAS's reach (his work, mobile data): her settings and the weather from the tablet's own copy
  const kept = await page.evaluate(() => ({ conf: !!localStorage.getItem('faridaConf'), home: !!localStorage.getItem('faridaHome') }));
  check(kept.conf && kept.home, 'I: her settings and the weather are kept on the tablet: ' + JSON.stringify(kept));
  const p3 = await open(ctx, { down: true }, '?noears&nofx');
  await p3.page.waitForTimeout(2500);
  const away = await p3.page.evaluate(() => ({ src: Talk.S.confSrc, key: !!(Talk.S.conf && Talk.S.conf.key), why: Talk.health(), wx: !!FaridaUI.weather }));
  check(away.src === 'cache' && away.key && away.why !== 'key' && away.wx, 'I: NAS out of reach: she still has her key and the weather: ' + JSON.stringify(away));
  await p3.page.evaluate(() => { Talk.S.idleMs = 2500; });
  await say(p3.page, 900);
  check(await talking(p3.page) && await nws(p3.page) === 1 && await p3.page.evaluate(() => window.__ws.every((w) => w.url.indexOf('test-key-not-real') > 0)), 'I: and her name still opens a talk (the key from the tablet\'s copy)');
  fails.push(...p3.errs.map((e) => 'I: ' + e));

  // J. her heartbeat: the name check, her ears, where her settings came from, the room, the lamp, animations, drawings
  const hb = await page.evaluate(() => decodeURIComponent(window.faridaHb()));
  for (const k of ['gst:', 'gok:', 'gno:', 'gnil:', 'gms:', 'ears:', 'conf:nas', 'nas:', 'lux:', 'room:', 'lamp:', 'anim:', 'drw:'])
    check(hb.indexOf(k) >= 0, 'J: her heartbeat carries ' + k + ' — ' + hb);
  fails.push(...errs);
  await b.close();
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors');
})();
