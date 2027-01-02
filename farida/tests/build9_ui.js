// Farida build 9 (Dec 20): the parts on her whole page, as the tablet loads them (index.html, the integrated assets), with
// the NAS, the native bridge, the name check and Gemini Live faked:
//   A. an OLD WebView: plug.js and every part (office, prayer, moments, body, morning, what's new) load, nothing missing,
//      no error; plug sees the update 8 → 9;  B. her tools in a talk: her short tools are declared; the parts' tools answer
//      (prayer_times, how_are_you, whats_new);  C. office mode: mobile data → away; the house's tools refused without his
//      face; no police act;  D. the what's-new gift opens at the first face after the update.
// Run: node farida/tests/build9_ui.js   (also run by page_ui.js; prints «no errors»)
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
      if (req.method() === 'POST' && q === 'farida/think') { nas.think = (nas.think || []).concat([JSON.parse(req.postData() || '{}')]); if (nas.thinkFail) return route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nas.thinkTool ? { text: '', tool: nas.thinkTool, by: 'nas' } : { text: 'الساعة 3:20 العصر يا كابتن.', by: 'nas' }) }); }
      if (req.method() === 'POST' && q === 'farida/hear' && nas.hearName) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: 'فريدة الساعة كام', raw: 'فريدة الساعة كام', name: true, v: 2, why: 'ok' }) });
      if (req.method() === 'POST' && q === 'farida/devices') {   // 24.11: her children's films from the house's Plex, the cameras on the TV
        const o = JSON.parse(req.postData() || '{}'); nas.devs = (nas.devs || []).concat([o]);
        const POSTER = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==';
        const body = o.op === 'farida_kids' ? { farida_kids: [{ key: '11', type: 'movie', title: 'Moana', year: 2016, img: POSTER }, { key: '12', type: 'show', title: 'Bluey', year: 2018, img: POSTER }, { key: '13', type: 'movie', title: 'Cars', year: 2006, img: null }] }
          : o.op === 'farida_kid_pics' ? { farida_kid_pics: { key: o.key, title: 'Moana', pics: [POSTER, POSTER] } }
          : o.op === 'farida_kid_play' ? { result: '✓ كمّل على التلفزيون من مكان ما وقفت', ok: true }
          : o.op === 'act' ? { result: o.what === 'live_on' ? 'البث شغال على التلفزيون' : 'البث اتقفل' } : { ok: true };
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(Object.assign({ kind: 'devices' }, body)) });
      }
      if (req.method() === 'POST' && q === 'farida/cmd') nas.posts = (nas.posts || []).concat([{ path: q, body: JSON.parse(req.postData() || '{}') }]);
      if (req.method() === 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
      if (q === 'farida/conf.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nas.conf) });
      if (/^farida\/carmsg\//.test(q)) { nas.voiceAsked = (nas.voiceAsked || 0) + 1; return nas.voice ? route.fulfill({ status: 200, contentType: 'audio/webm', body: nas.voice }) : route.fulfill({ status: 404, body: '{}' }); }
      if (q === 'farida/hb') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ t: Date.now() / 1000 }) });
      if (q === 'farida/stills.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ cams: [{ n: 'Cam2', l: 'البوابة' }, { n: 'Cam3', l: 'الجنينة' }], every: 2 }) });
      if (/^farida\/still\/Cam\d\.jpg$/.test(q)) { nas.stills = (nas.stills || 0) + 1; return route.fulfill({ status: 200, contentType: 'image/jpeg', body: Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==', 'base64') }); }
      if (q === 'farida/out') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      if (q === 'farida/home.json') { nas.homes = (nas.homes || []).concat([u.search]); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(homeJson(nas.code || 63, nas.temp || 14)) }); }
      return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.route('https://generativelanguage.googleapis.com/**', (route) => {
    if (nas.noNet) return route.abort('internetdisconnected');
    nas.checks = (nas.checks || 0) + 1;
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ text: nas.said == null ? 'يا فريدة' : nas.said, called: false }) }] } }] }) });
  });
  await page.addInitScript(() => {
    window.__nat = []; window.__bright = []; window.__perr = []; window.__ready = [];
    window.FaridaNative = { version: () => (window.__ver || 9), diag: () => JSON.stringify(window.__feed || { bat: { level: 80, charging: true, plugged: 'ac', temp: 31 }, net: { type: 'wifi', via: 'lan' }, mob: 0, lux: -1, t: Date.now() }), savePhoto: () => 'ok', cams: () => {}, update: (v) => window.__nat.push('update ' + v), owner: () => false,
      brightness: (v) => window.__bright.push(v), log: () => {}, audioMode: () => {}, silent: (on) => window.__nat.push('silent ' + on),
      pageError: (l) => window.__perr.push(l), ready: (i) => window.__ready.push(i), lux: () => -1, diagNow: () => {},
      tts: (t) => { window.__nat.push('tts ' + t); return true; }, ttsState: () => 'ar@com.test.tts',
      nasPost: (id, p, json) => { fetch('nas/' + p, { method: 'POST', body: json }).then(async (r) => window.__nasCb(id, r.status, await r.text())); } };
  });
  await page.addInitScript(require('./fake_live.js'));   // Google's Live, both kinds of socket: her voice and her ears there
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
const say = async (page, ms) => { await silenceFor(page, 300); await feed(page, 'speech', ms || 900); await silenceFor(page, 900); };
// a talk = the voice socket somebody spoke into (a ready one waits beside it, and her ears at Google have their own)
const talks = (page) => page.evaluate(() => [window.Talk.state, window.__ws.voices().filter((w) => !w.waiting).length]);
const toolCall = (page, name, args) => page.evaluate(([name, args]) => window.__ws.talk().recv({ toolCall: { functionCalls: [{ id: 'c-' + name + Math.random(), name, args }] } }), [name, args]);
const lastResp = async (page, name) => page.evaluate((name) => { const w = window.__ws.talk(); const r = w.sent.filter((m) => m.toolResponse).reduce((a, m) => a.concat(m.toolResponse.functionResponses), []).filter((x) => x.name === name); return r.length ? r[r.length - 1].response : null; }, name);
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const conf = { key: KEY, voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 3 };
  const PARTS = ['FaridaPlug', 'Office', 'Prayer', 'Moments', 'Body', 'FaridaMorning', 'FaridaWhatsNew', 'FaridaWardrobe', 'FaridaAlive', 'FaridaSeen'];

  // ===== A. an old WebView: every part loads, no error, the update 8 → 9 seen
  {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, userAgent: OLD_UA, timezoneId: 'Africa/Cairo' });
    await ctx.addInitScript(oldWebView);
    await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('b9t')) { sessionStorage.setItem('b9t', '1'); localStorage.setItem('plugVer', '8'); } } catch (e) {} });
    const nas = { conf };
    const { page, errs } = await open(ctx, nas, '?noears&day');
    await page.waitForTimeout(3000);
    const st = await page.evaluate((PARTS) => ({ ready: FaridaDiag.ready, miss: FaridaDiag.miss, gone: PARTS.filter((n) => !window[n] || window[n].stub),
      up: FaridaPlug.updated, perr: window.__perr.slice(), perrs: FaridaPlug.errors.slice(), ver: document.getElementById('ver').textContent }), PARTS);
    check(st.ready && st.miss.length === 0 && st.gone.length === 0, 'A: an old WebView: plug and every part loaded: ' + JSON.stringify(st));
    check(st.up && st.up.from === 8 && st.up.to === 9 && /^الإصدار 9/.test(st.ver), 'A: the update 8 → 9 is seen, v9 on her face: ' + JSON.stringify([st.up, st.ver]));
    check(errs.length === 0 && st.perr.length === 0 && st.perrs.length === 0, 'A: no errors: ' + JSON.stringify(errs.concat(st.perr, st.perrs)).slice(0, 800));
    await ctx.close();
  }

  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['camera', 'microphone'], timezoneId: 'Africa/Cairo' });
  await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('b9t')) { sessionStorage.setItem('b9t', '1'); localStorage.setItem('plugVer', '8'); } } catch (e) {} });
  const nas = { conf };
  const { page, errs } = await open(ctx, nas, '?noears&nofx&day');
  await page.waitForTimeout(2500);
  // a fixed day clock (10:30 Cairo, ticking): far from a prayer time's 3 calm minutes, which hold the gift back by design
  await page.evaluate(() => { const t0 = Date.now(), base = new Date(2026, 11, 20, 10, 30).getTime(); FaridaPlug.clock = () => new Date(base + Date.now() - t0);
    Talk.S.idleMs = 60000; if (window.FaridaWhatsNew) FaridaWhatsNew.pace = 0.05; });

  // ===== D. the gift: the first face after the update → the box, then the card «اتعلمت حاجات جديدة!» with build 9's lines
  await page.evaluate(() => FaridaPlug.emit('seen', { who: 'stranger', pid: null }));
  let gift = null;
  let sawBox = false;
  for (let i = 0; i < 60 && !(gift && gift.items >= 3); i++) {
    await page.waitForTimeout(250);
    gift = await page.evaluate(() => ({ box: !!document.querySelector('.wngift'), card: !!document.querySelector('.wncard'),
      head: (document.querySelector('.wncard') || {}).textContent || '', items: document.querySelectorAll('.wnitem').length,
      text: Array.prototype.map.call(document.querySelectorAll('.wnitem'), (x) => x.textContent).join(' | '), why: FaridaWhatsNew.blocked(), runs: FaridaWhatsNew.runs, shows: FaridaWhatsNew.shows, shown: FaridaPlug.shown(), mode: (window.FaridaUI || {}).mode, on: (document.getElementById('screen-whatsnew') || {className: ''}).className, log: FaridaWhatsNew.log.slice(-6) }));
    sawBox = sawBox || gift.box;
  }
  check(gift && /اتعلمت حاجات جديدة/.test(gift.head + gift.text) && /في الشغل بهدى/.test(gift.text), 'D: the first face after the update: the gift opens into its card with build 9\'s lines: ' + JSON.stringify(gift).slice(0, 1200));
  await page.evaluate(() => { const c = document.querySelector('.wncard'); if (c) c.click(); });
  await page.waitForTimeout(800);

  // ===== B. her name → a talk; the parts' tools are declared and answer
  nas.said = 'يا فريدة';
  await say(page, 900);
  await silenceFor(page, 1200);   // the mic goes on: his turn ends, her ears write it, her voice is asked
  await page.waitForFunction(() => window.__ws.talk(), null, { timeout: 8000 }).catch(() => {});
  const t1 = await talks(page);
  check(t1[0] === 'open' && t1[1] === 1, 'B: her name opens a talk: ' + JSON.stringify(t1));
  const decl = await page.evaluate(() => { const s = window.__ws.talk().sent.find((m) => m.setup); return ((s.setup.tools || [])[0] || {}).functionDeclarations.map((d) => d.name); });
  // Dec 22: 13 tools; the parts' answers are folded into hers (show_screen, people) and still run when Google calls them (below)
  for (const t of ['show_screen', 'people', 'house_status', 'send_command', 'stay_quiet'])
    check(decl.indexOf(t) >= 0, 'B: her tools include ' + t + ': ' + decl.join(','));
  check(new Set(decl).size === decl.length, 'B: no tool declared twice');
  const sys = await page.evaluate(() => { const s = window.__ws.talk().sent.find((m) => m.setup); return JSON.stringify(s.setup.systemInstruction || ''); });
  check(/الساعة/.test(sys), 'B: her prompt knows the time (plug\'s time line)');
  await toolCall(page, 'prayer_times', { which: 'next' }); await page.waitForTimeout(400);
  const pr = await lastResp(page, 'prayer_times');
  check(pr && /الفجر|الضهر|الظهر|العصر|المغرب|العشا/.test(JSON.stringify(pr)), 'B: prayer_times answers in Arabic: ' + JSON.stringify(pr).slice(0, 200));
  await toolCall(page, 'how_are_you', {}); await page.waitForTimeout(400);
  const hw = await lastResp(page, 'how_are_you');
  check(hw && /٨٠|80|بطارية|البطارية|بشحن|بتشحن/.test(JSON.stringify(hw)), 'B: how_are_you knows her battery: ' + JSON.stringify(hw).slice(0, 200));
  await toolCall(page, 'whats_new', {}); await page.waitForTimeout(400);
  const wn = await lastResp(page, 'whats_new');
  await page.waitForTimeout(600); check(await page.evaluate(() => FaridaPlug.shown() === 'whatsnew'), 'B: and its card comes up (build 149: it stays till it is closed)'); await page.evaluate(() => FaridaUI.show('face'));
  check(wn && /في الشغل بهدى/.test(JSON.stringify(wn)), 'B: whats_new lists build 9: ' + JSON.stringify(wn).slice(0, 200));

  // ===== C. office mode: mobile data → away (two readings ≥ 5 s apart); the house's tools refused without his face;
  // no police act. (He is not in front: plug saw no owner.)
  await page.evaluate(() => { window.__feed = { bat: { level: 64, charging: false, plugged: '', temp: 33 }, net: { type: 'cell', via: 'ts' }, mob: 85 * 1048576, lux: -1, t: Date.now() };
    window.onNativeFeed(JSON.parse(FaridaNative.diag())); });
  await page.waitForTimeout(5600);
  // a second reading that differs (plug passes the same feed on only once a minute: in real life away comes within ~1 min)
  await page.evaluate(() => { window.__feed.t = Date.now(); window.__feed.bat.level = 63; window.onNativeFeed(JSON.parse(FaridaNative.diag())); });
  await page.waitForTimeout(600);
  const off = await page.evaluate(() => ({ away: Office.away(), police: FaridaPlug.policy('police', { tid: 1 }), again: FaridaPlug.policy('police', { tid: 1 }), st: Office.state ? Office.state() : null }));
  check(off.away === true && off.police === true && off.again === false, 'C: mobile data → away, a new face still gets the playful police act once a day (build 16): ' + JSON.stringify(off).slice(0, 300));
  await toolCall(page, 'house_status', {}); await page.waitForTimeout(600);
  const hs = await lastResp(page, 'house_status');
  check(hs && /مش قدامي/.test(JSON.stringify(hs)) && !(nas.posts || []).length && !(nas.devs || []).some((o) => o.op !== 'net'), 'C: away, his face not seen: house_status refused, nothing sent: ' + JSON.stringify(hs).slice(0, 200));
  // build 23: at work a name check needs someone around (a face in the last 2 min, or a voice right at her); the office's
  // refusals ride her heartbeat (`pol`)
  const pl = await page.evaluate(() => ({ near: FaridaPlug.policy('namecheck', { gated: false, burst: 'x1', first: true, near: true }), pol: Office.pol(), hb: Talk.hb().pol, refund: Office.refund('x1') }));
  check(pl.near === true && /^nf\d+\.nt\d+$/.test(pl.pol) && pl.hb === pl.pol && pl.refund === true, 'C: away, a voice right at her may be checked; the office\'s refusals in her heartbeat: ' + JSON.stringify(pl));
  await page.evaluate(() => Talk.close('test'));
  await page.waitForTimeout(500);

  // ===== E (build 10). at work she wears a tie under her eyes; back home she takes it off
  // build 128 (Dec 26 «بتلبس جرافته بالغلط واحنا فالبيت او حتي بره البيت لكن مش فالشغل»): out of the house is not work: no tie till he says it is
  const pixels = () => page.evaluate(() => { const c = document.getElementById('face'), g = c.getContext('2d'), k = c.width / c.clientWidth, m = Face.metrics(), d = g.getImageData((m.cx - 60) * k, (m.cy + m.H * .26) * k, 120 * k, m.H * .2 * k).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 200) n++; return n; });
  const tie0 = await page.evaluate(async () => { FaridaWardrobe.CFG.settle = 0; FaridaWardrobe.tick(); FaridaWardrobe.tick(); return { kind: Office.kind(), worn: FaridaWardrobe.worn }; });
  check(tie0.kind === 'out' && !/tie|badge/.test(tie0.worn), 'E: out of the house, not at work: no tie: ' + JSON.stringify(tie0));
  const said = await page.evaluate(() => FaridaWardrobe.ask('إحنا في الشغل دلوقتي يا فريدة')); await page.evaluate(() => FaridaWardrobe.put('tie', 'work', '')); await page.waitForTimeout(2300);
  const tie1 = await page.evaluate(() => ({ kind: Office.kind(), worn: FaridaWardrobe.worn })); tie1.px = await pixels();
  if (process.env.SHOT) { await page.waitForTimeout(400); await page.screenshot({ path: process.env.SHOT, clip: { x: 0, y: 680, width: 520, height: 120 } }); await page.screenshot({ path: process.env.SHOT.replace('.png', '-full.png') }); }
  const strip = await page.evaluate(() => { const s = document.getElementById('strip'), kids = s ? [...s.children].filter((c) => getComputedStyle(c).display !== 'none').map((c) => { const r = c.getBoundingClientRect(); return { id: c.id, t: c.textContent, top: Math.round(r.top), left: Math.round(r.left), h: Math.round(r.height) }; }) : []; const fc = document.getElementById('faceClock').getBoundingClientRect(); kids.clock = { r: Math.round(innerWidth - fc.right), b: Math.round(innerHeight - fc.bottom) }; return { kids, clock: kids.clock }; });
  { const k = strip.kids;
  check(k.length >= 3 && k[1].top === k[2].top && k[1].h === k[2].h && k[2].left > k[1].left && k[0].left > 1080 && k[0].top < 110 && /^الإصدار \d+/.test(k[0].t) && /^\d+دقيقة$/.test(k[1].t) && /^[\d.]+ميجا$/.test(k[2].t), 'E: bottom left: the minutes and the internet as two rings; her build at the top right (build 158): ' + JSON.stringify(k));
  check(strip.clock.r >= 0 && strip.clock.r < 30 && strip.clock.b > 50 && strip.clock.b < 75, 'E: her clock at the bottom right, right above the weather (his order of Jan 1): ' + JSON.stringify(strip.clock)); }
  check(/الشغل/.test(said) && tie1.kind === 'work' && tie1.worn === 'tie' && tie1.px > 600, 'E: he said they are at work → she wears a tie, drawn under her eyes: ' + JSON.stringify([said, tie1]));
  await page.evaluate(() => { window.__feed = { bat: { level: 62, charging: true, plugged: 'ac', temp: 31 }, net: { type: 'wifi', via: 'lan', at: FaridaPlug.now().getTime(), h24: true }, mob: 0, lux: -1, t: Date.now() }; window.onNativeFeed(JSON.parse(FaridaNative.diag())); });
  await page.waitForTimeout(5600);
  await page.evaluate(() => { window.__feed.t = Date.now(); window.__feed.net.at = FaridaPlug.now().getTime(); window.__feed.bat.level = 64; window.onNativeFeed(JSON.parse(FaridaNative.diag())); });
  await page.waitForTimeout(3000);
  // 24.66 (he said Dec 24 «عداد استهلاك فريده تابلت للنت اختفي من تحت شمال»): at home too she shows what she used today (85 at work + 412), with its own icon
  const used = await page.evaluate(async () => { window.__feed.all = 412 * 1048576; window.__feed.t = Date.now(); window.__feed.bat.level = 65; window.onNativeFeed(JSON.parse(FaridaNative.diag())); const day = ((d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'))(FaridaPlug.now()); const d = document.getElementById('officeData'); await new Promise((r) => setTimeout(r, 300)); const wifi = d.textContent; FaridaPlug.emit('home', { t: 1, net: { mb: 800, day, usual: 300 } }); await new Promise((r) => setTimeout(r, 100)); const big = [d.textContent, d.className, Math.round(d.getBoundingClientRect().width)]; FaridaPlug.emit('home', { t: 2, net: { mb: 412, day, usual: 300 } }); await new Promise((r) => setTimeout(r, 300)); const r = d.getBoundingClientRect(), m = document.getElementById('mins').getBoundingClientRect(), v = document.getElementById('ver').getBoundingClientRect(); return { wifi, big, cls: d.className, place: Office.place(), shown: getComputedStyle(d).display, t: d.textContent, k: d.getAttribute('data-k'), svg: d.querySelectorAll('svg').length, left: Math.round(r.left - m.left), under: v.top < 110 && v.left > 1200, inside: r.bottom <= innerHeight && r.left >= 0 }; });
  check(used.place === 'home' && used.shown === 'block' && used.t === '497ميجا' && !/warn/.test(used.cls) && used.wifi === '85ميجا' && used.big[0] === '885ميجا' && /warn/.test(used.big[1]) && used.big[2] < 60 && used.k === 'data' && used.svg === 1 && used.left > 50 && used.left < 100 && used.under && used.inside, 'E: at home the internet she used today shows too (the router\'s number, never the Wi-Fi traffic), amber above her usual day: ' + JSON.stringify(used));
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT.replace('.png', '-home.png'), clip: { x: 0, y: 680, width: 520, height: 120 } });
  await page.waitForTimeout(1500); const tie2 = await page.evaluate(() => ({ place: Office.place(), kind: Office.kind(), worn: FaridaWardrobe.worn }));
  check(tie2.place === 'home' && tie2.kind === 'home' && !/tie|badge/.test(tie2.worn), 'E: home again → the tie comes off: ' + JSON.stringify(tie2));

  // ===== F (build 13). a wave → «باي باي» back; left alone 10 min → bored acts; back at the desk → happy
  const al = await page.evaluate(() => {
    const out = {};
    if (Face.dozing || Face.sleeping) try { Face.mode('idle'); } catch (e) {}
    if (window.Lamp) Lamp.busy = false;   // the lamp's pull may still be moving from E
    const t = Date.now(), xs = [.45, .58, .44, .59, .45];
    xs.forEach((x, i) => Wave.push(t + i * 260, [{ x, y: .4, s: .2 }]));
    out.wave = FaridaAlive.waves; out.fx1 = Fx.last && Fx.last.name;
    [.4, .45, .5, .55].forEach((x, i) => Wave.push(t + 20000 + i * 260, [{ x, y: .4, s: .2 }]));
    out.slide = FaridaAlive.waves;
    const c0 = FaridaPlug.clock; FaridaPlug.clock = () => new Date(c0().getTime() + 11 * 60000);
    FaridaAlive.tick(); out.bored = FaridaAlive.bored; out.fx2 = Fx.last && Fx.last.name;
    out.st = FaridaAlive.status();
    FaridaPlug.clock = c0;
    out.names = ['puff', 'knock', 'byebye', 'welcome'].filter((n) => Fx.names.indexOf(n) >= 0).length;
    out.busy = { doz: Face.dozing, ui: window.FaridaUI && FaridaUI.mode, talk: window.Talk && Talk.state, sil: window.Shush && Shush.silent };
    return out;
  });
  check(al.wave === 1 && al.fx1 === 'byebye' && al.slide === 1, 'F: a wave gets «باي باي» back, a hand just moving across does not: ' + JSON.stringify(al));
  check(al.bored === 1 && /^(puff|knock|yawn|stretch|peek|look_around|dizzy)$/.test(al.fx2) && al.names === 4, 'F: alone 10 min → a bored act: ' + JSON.stringify(al));

  // ===== G (build 15). he shows mirrored INSIDE her eyes while she works out who he is; no camera window, no <video> added
  const mir = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d');
    const st = c.captureStream(15), v = document.createElement('video'); v.muted = true; v.srcObject = st; v.play();
    const iv = setInterval(() => { g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 240); g.fillStyle = '#000'; g.fillRect(0, 0, 160, 240); }, 60);
    const old = Senses.video; Senses.video = v; Face.dozing = false; Face.mode('idle');
    await new Promise((r) => setTimeout(r, 400));
    const vids = document.querySelectorAll('video').length;
    const until = async (ok, ms) => { for (const t = Date.now(); !ok() && Date.now() - t < ms;) await new Promise((r) => setTimeout(r, 50)); };   // (the act before it may still be on her eyes on a slow machine)
    EyeMirror.show(true, true); const f0 = EyeMirror.frames;
    await until(() => EyeMirror.frames - f0 >= 4 && EyeMirror.level > .9, 8000);
    const out = { on: EyeMirror.on, gold: EyeMirror.gold, frames: EyeMirror.frames - f0, eyes: (Face.eyes() || []).length, box: !!document.getElementById('campeek'), vids: document.querySelectorAll('video').length - vids };
    out.level = +EyeMirror.level.toFixed(2);
    EyeMirror.show(false); clearInterval(iv); Senses.video = old;
    await until(() => EyeMirror.level === 0, 5000);
    out.off = !EyeMirror.on && EyeMirror.level === 0;
    return out;
  });
  if (process.env.HSHOT) {
    await page.evaluate(() => { if (window.Lamp) Lamp.wake(); Face.holdShut(0); Face.mode('idle'); Face.seen(); Face.someone(true); });
    await page.waitForTimeout(1500); await page.evaluate(() => Fx.play('byebye')); await page.waitForTimeout(1100); await page.screenshot({ path: process.env.HSHOT });
    await page.waitForTimeout(2500);
  }
  if (process.env.MSHOT) {
    await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const g = c.getContext('2d'); const v = document.createElement('video'); v.muted = true; v.srcObject = c.captureStream(15); v.play(); window.__mi = setInterval(() => { g.fillStyle = '#c96'; g.fillRect(0, 0, 320, 240); g.fillStyle = '#ffe0c0'; g.beginPath(); g.ellipse(160, 110, 60, 80, 0, 0, 7); g.fill(); g.fillStyle = '#222'; g.fillRect(120, 90, 20, 10); g.fillRect(180, 90, 20, 10); }, 60); Senses.video = v; if (window.Lamp) Lamp.wake(); Face.holdShut(0); Face.mode('idle'); Face.mode('attentive'); Face.seen(); Face.someone(true); setTimeout(() => { Face.holdShut(0); Face.set('happy', 9000); }, 300); window.__ms = setInterval(() => Face.seen(), 200); EyeMirror.show(true, true); });
    await page.waitForTimeout(2500); await page.screenshot({ path: process.env.MSHOT });
    await page.evaluate(() => { clearInterval(window.__mi); clearInterval(window.__ms); EyeMirror.show(false); }); await page.waitForTimeout(600);
  }
  check(mir.on && mir.gold && mir.frames >= 4 && mir.eyes === 2 && mir.level > .8 && !mir.box && mir.vids === 0 && mir.off, 'G: he is drawn inside her eyes, gold while learning, gone after: ' + JSON.stringify(mir));

  // ===== H (build 17). he smiles at her → her eyes smile back
  const sm = await page.evaluate(async () => {
    if (window.Lamp) Lamp.wake(); Face.holdShut(0); Face.mode('idle');
    const pts = (mw, md) => [170, 200, 230, 200, 200, 235, 200 - mw / 2, 200 + md, 200 + mw / 2, 200 + md];
    const box = { x: 150, y: 150, w: 100, h: 130, score: .9, clear: true };
    const n0 = Smile.n; let t = Date.now();
    for (let i = 0; i < 10; i++) { t += 333; Faces.process([Object.assign({ lm: pts(48, 62) }, box)], t); }
    const before = Face.expression;
    for (let i = 0; i < 4; i++) { t += 333; Faces.process([Object.assign({ lm: pts(57, 58) }, box)], t); }
    const r = { before, after: Face.expression, n: Smile.n - n0, hb: (Faces.report ? Faces.report() : {}).sm };
    Faces.process([], t + 60000);
    return r;
  });
  check(sm.n === 1 && sm.before !== 'happy' && (sm.after === 'happy' || sm.after === 'joy'), 'H: he smiles at her → she smiles back once: ' + JSON.stringify(sm));
  // I. build 23: the weather above her clock chip; the top-right dot = the phone's Conn dot (green home, blue online, red off)
  const wxc = await page.evaluate(() => { const w = document.getElementById('faceWx'); return { svg: !!(w && w.querySelector('svg')), t: w ? w.textContent : '' }; });
  check(wxc.svg && /14°/.test(wxc.t), 'I: the weather above her clock: ' + JSON.stringify(wxc));
  const dots = [];
  for (const via of ['lan', 'ts', 'none']) {
    await page.evaluate((via) => { window.__feed = { bat: { level: 62, charging: true, plugged: 'ac', temp: 31 }, net: { type: via === 'none' ? 'none' : 'wifi', via }, mob: 0, lux: -1, t: Date.now() }; window.onNativeFeed(JSON.parse(FaridaNative.diag())); }, via);
    await page.waitForTimeout(100);
    dots.push(await page.evaluate(() => (document.getElementById('conn') || {}).className || ''));
  }
  check(dots.join() === 'home,online,offline', 'I: the Conn dot: ' + dots.join());
  // I2. away (blue): «Cameras» = live stills refreshed from the NAS, × closes them; at home it would be the native player
  await page.evaluate(() => { window.__feed = { bat: { level: 62, charging: true, plugged: 'ac', temp: 31 }, net: { type: 'cell', via: 'ts' }, mob: 0, lux: -1, t: Date.now() }; window.onNativeFeed(JSON.parse(FaridaNative.diag())); Stills.show({ his: true }); });
  await page.waitForTimeout(2600);
  const stl = await page.evaluate(() => { const b = document.getElementById('stills'); return b ? { figs: b.querySelectorAll('figure').length, ok: b.querySelectorAll('img.ok').length, cap: b.querySelector('figcaption').textContent } : null; });
  check(stl && stl.figs === 2 && stl.ok === 2 && stl.cap === 'البوابة' && nas.stills >= 4, 'I2: away, the cameras as refreshed stills: ' + JSON.stringify(stl) + ' fetched ' + nas.stills);
  await page.evaluate(() => document.querySelector('#stills .shut').click()); await page.waitForTimeout(600);
  check(await page.evaluate(() => !document.getElementById('stills')), 'I2: × closes the stills');
  // I3. the moves she taught herself: learned from the NAS's data, a bad step left out, playable by name
  const lm = await page.evaluate(() => { const n = Fx.learn([{ name: 'happy_hop', title: 'نطة', steps: [{ e: 'joy', ms: 400, b: true }, { e: 'nosuch', ms: 300 }, { e: 'wink', ms: 400 }] }, { name: 'bad name!', steps: [] }]);
    return { n, has: Fx.names.includes('l_happy_hop'), play: Fx.play('l_happy_hop', { tool: true }) }; });
  check(lm.n === 1 && lm.has && lm.play, 'I3: a learned move: ' + JSON.stringify(lm));
  fails.push(...errs);
  // I4. build 24: her own ears: a name spotted on the tablet opens a talk at once (why: her name), told she said «نعم؟»
  //     when her kept clip is there; her heartbeat carries sp / spl / spn
  const sp = await page.evaluate(async () => {
    const S = Talk.S; if (window.Lamp) Lamp.wake();
    const hb0 = (window.FaridaTalkHb || (() => null))();
    S.cand = { id: 'bx', from: Ears.n - 30, at: Ears.n - 30, next: 1e9, lastTo: Ears.n - 30, wins: 0, token: false, sent: false, ended: false };
    const st0 = S.state;
    Spot._fire({ n: Ears.n, burst: S.cand.from });
    await new Promise((r) => setTimeout(r, 300));
    return { st0, st: S.state, why: S.openWhy, spot: S.spot, has: typeof Spot.stats === 'function', stats: Spot.stats(), logs: S.logs.slice(-6).join(' | '), };
  });
  check(sp.st0 === 'idle' && sp.st !== 'idle' && sp.why === 'her name' && sp.spot === 1, 'I4: her own ears open a talk: ' + JSON.stringify(sp));
  check(/heard on the tablet/.test(sp.logs), 'I4: her log says how she heard: ' + sp.logs);
  await page.evaluate(() => { try { Talk.close('test'); } catch (e) {} });
  // I5. build 24 p3 («تفهم وترد من غير نت»): no internet, her name heard: Google doesn't answer the quick look, so the
  //     house answers (farida/think) in her written lines and ALOUD with the tablet's own voice; no Live session opens
  nas.noNet = true; nas.hearName = true;
  await page.evaluate(() => { window.__feed = { bat: { level: 62, charging: true, plugged: 'ac', temp: 31 }, net: { type: 'wifi', via: 'lan' }, mob: 0, lux: -1, t: Date.now() }; window.onNativeFeed(JSON.parse(FaridaNative.diag())); });
  await page.waitForTimeout(800);
  await page.evaluate(() => { window.__here = Object.getOwnPropertyDescriptor(Faces, 'here'); Object.defineProperty(Faces, 'here', { configurable: true, get: () => 1 }); });   // somebody in front: with the internet off nobody else can say it was her name
  const ofl5 = await page.evaluate(async () => {
    const S = Talk.S; S.netDown = true; S.state = 'idle'; Talk.EARS.offUntil = 0; const ws0 = window.__ws.voices().length; window.__wsMode = 'dead';
    S.cand = { id: 'by', from: Ears.n - 30, at: Ears.n - 30, next: 1e9, lastTo: Ears.n - 30, wins: 0, token: false, sent: false, ended: false };
    S.wakeText = 'فريدة الساعة كام';
    Spot._fire({ n: Ears.n, burst: S.cand.from });
    for (let i = 0; i < 40 && !window.__nat.some((x) => /^tts /.test(x)); i++) await new Promise((r) => setTimeout(r, 150));
    return { tts: window.__nat.filter((x) => /^tts /.test(x)), note: (document.getElementById('note') || {}).textContent || '', ws: window.__ws.voices().length - ws0, ofl: S.ofl, place: Office.place(), nd: S.netDown, ok: S.oflOk, by: S.oflBy, logs: S.logs.slice(-5).join(' | ') };
  });
  check(ofl5.ofl === 1 && ofl5.ok === 1 && ofl5.by === 'nas' && ofl5.ws === 0, 'I5: no internet: the house answers, no Live session: ' + JSON.stringify(ofl5));
  check(ofl5.tts.length === 1 && /الساعة 3:20/.test(ofl5.tts[0]) && /الساعة/.test(ofl5.note), 'I5: written under her eyes and said aloud by the tablet: ' + JSON.stringify(ofl5));
  check(nas.think && nas.think.length === 1 && nas.think[0].turns.slice(-1)[0].t === 'فريدة الساعة كام' && nas.think[0].turns.slice(-1)[0].r === 'u', 'I5: the NAS got his words: ' + JSON.stringify(nas.think));
  // I5b. night 1: «حجرة ورقة مقص» with no internet: the house names the game, she plays it on the tablet and says it
  nas.thinkTool = 'rps';
  const og = await page.evaluate(async () => {
    const S = Talk.S; S.state = 'idle'; Talk.WR.busy = false; window.__nat = window.__nat.filter((x) => !/^tts /.test(x));
    const h0 = Faces.handsOnce, r0 = Math.random; Faces.handsOnce = async () => ({ rps: 'paper' }); Math.random = () => 0.1;
    S.cand = { id: 'bg', from: Ears.n - 30, at: Ears.n - 30, next: 1e9, lastTo: Ears.n - 30, wins: 0, token: false, sent: false, ended: false };
    S.wakeText = 'فريدة يلا نلعب حجرة ورقة مقص';
    Spot._fire({ n: Ears.n, burst: S.cand.from });
    for (let i = 0; i < 60 && !window.__nat.some((x) => /^tts /.test(x)); i++) await new Promise((r) => setTimeout(r, 150));
    Faces.handsOnce = h0; Math.random = r0;
    const lt = Talk.WR.turns[Talk.WR.turns.length - 1] || {};
    return { tts: window.__nat.filter((x) => /^tts /.test(x)), games: S.oflGames || 0, n: Rps.n, last: lt.role + ':' + ((lt.parts || []).some((p) => p.functionCall) ? 'call' : ((lt.parts || [])[0] || {}).text) };
  });
  await page.evaluate(() => Object.defineProperty(Faces, 'here', window.__here));
  nas.thinkTool = 'make_faces';   // cycle 32: «اعملي وشوش» with no internet
  const mf = await page.evaluate(async () => { const S = Talk.S, all = () => (S.faces || 0) + (S.looks || 0), f0 = all(); S.netDown = true;   // (since build 81 his words do it at once: the house's tool finds it done, never twice)
    Talk.WR.busy = false; Talk.WR.turns.length = 0; await Talk.writeTalk('فريدة اعملي وشوش', true); return { faces: all() - f0, last: (Talk.WR.turns.slice(-1)[0] || {}).role }; });
  check(mf.faces === 1 && mf.last === 'model', 'I5b: make_faces with no internet: ' + JSON.stringify(mf));
  nas.thinkTool = null;
  check(og.games === 1 && og.tts.length === 1 && /إنت ورقة وأنا حجرة، كسبتني/.test(og.tts[0]) && /^model:إنت ورقة/.test(og.last), 'I5b: a game with no internet, played on the tablet: ' + JSON.stringify(og));
  // I5c. cycle 30: no internet AND no house: the tablet answers the time itself; a prayer question never goes to the house
  nas.thinkFail = true;
  const loc = await page.evaluate(async () => {
    const S = Talk.S, n0 = S.oflMine || 0, out = {};
    for (const [k, w] of [['time', 'فريدة الساعة كام'], ['pray', 'فريدة الصلاة الجاية امتى'], ['none', 'فريدة احكيلي عن الفضاء']]) {
      S.netDown = true; Talk.WR.busy = false; Talk.WR.fails = 0; Talk.WR.turns.length = 0; S.oflBy = '';
      await Talk.writeTalk(w, true);
      const lt = Talk.WR.turns[Talk.WR.turns.length - 1] || {};
      out[k] = { by: S.oflBy, text: ((lt.parts || [{}])[0] || {}).text || '', role: lt.role };
    }
    out.mine = (S.oflMine || 0) - n0; out.direct = Talk.localAnswer('الفجر امتى بكرة');
    const LA = (w) => !!Talk.localAnswer(w);   // review: prayer words that are no prayer question
    out.no = ['عاصمة المغرب', 'انت عملت العشا', 'فكرني أكلم أحمد العصر'].filter(LA);
    out.yes = ['فاضل كام للمغرب', 'المغرب؟', 'الاذان امتى', 'مواعيد الصلاة', 'العصر الساعة كام'].filter((w) => !LA(w));
    out.all = (Talk.localAnswer('مواعيد الصلاة') || {}).text || ''; out.mg = (Talk.localAnswer('فاضل كام للمغرب') || {}).text || ''; return out;
  });
  nas.thinkFail = false;
  const asked = (nas.think || []).map((x) => x.turns.slice(-1)[0].t);
  check(loc.mine === 2 && /^الساعة \d+:\d\d/.test(loc.time.text) && /الفجر|الضهر|العصر|المغرب|العشا|صلاة/.test(loc.pray.text) && loc.none.by !== 'tablet'
    && !asked.includes('فريدة الصلاة الجاية امتى') && asked.includes('فريدة الساعة كام') && /بكرة/.test((loc.direct || {}).text || '') && !loc.no.length && !loc.yes.length && /مواعيد الصلاة/.test(loc.all) && /المغرب/.test(loc.mg), 'I5c: no house: the tablet answers what it knows: ' + JSON.stringify(loc) + ' asked ' + JSON.stringify(asked));
  nas.noNet = false; await page.evaluate(() => { Talk.S.netDown = false; window.__wsMode = 'ok'; });
  // I6. 24.3 («double click … تسكت لكن مش تبطل تسمع او حتي تكتب عالشاشه»): silent = no sound: her name still heard,
  //     the answer WRITTEN under her eyes, no Live session, nothing aloud
  const sil = await page.evaluate(async () => {
    const S = Talk.S; Shush.on('test'); S.state = 'idle'; Talk.WR.busy = false; window.__nat = window.__nat.filter((x) => !/^tts /.test(x));
    Talk.dropWarm('test'); const ws0 = window.__ws.voices().length, c = { id: 'bz', from: Ears.n - 30, at: Ears.n - 30, next: 1e9, lastTo: Ears.n - 30, wins: 0, token: false, sent: false, ended: false };
    S.wakeText = 'فريدة فكريني بالاجتماع';
    Talk._wake(c, { from: c.from, to: Ears.n });
    for (let i = 0; i < 30 && !Talk.WR.lines; i++) await new Promise((r) => setTimeout(r, 150));
    const r = { silw: S.silw, ws: window.__ws.voices().length - ws0, lines: Talk.WR.lines || 0, tts: window.__nat.filter((x) => /^tts /.test(x)).length, st: S.state, silent: Shush.silent };
    Shush.off('test'); return r;
  });
  check(sil.silw === 1 && sil.ws === 0 && sil.lines >= 1 && sil.tts === 0 && sil.st === 'idle', 'I6: silent: she still hears her name and answers in writing, no sound: ' + JSON.stringify(sil));
  // I7. 24.5: a voice right at her that the NAS called «not her», then his tap within 8 s = he had called her: that burst
  //     is learnt as her name (not as «not her»), counted (miss); a far voice or a late tap isn't; her ears learn while silent
  const ms = await page.evaluate(async () => {
    const Sp = Spot, M = Sp.model, p0 = M.pos.length, n0 = M.neg.length;
    const e = () => Array.from({ length: 96 }, () => Math.random() - .5);
    const embs = [e(), e(), e(), e()];
    const was = Sp.embsOf; Sp.embsOf = () => embs;
    Sp.nearNext(true); Sp.label(1, 2, false);
    const caught = Sp.missed(8000), again = Sp.missed(8000);
    Sp.nearNext(false); Sp.label(1, 2, false); const far = Sp.missed(8000);
    Sp.embsOf = was;
    return { caught, again, far, pos: M.pos.length - p0, neg: M.neg.length - n0, miss: Sp.stats().miss };
  });
  check(ms.caught && !ms.again && !ms.far && ms.pos === 1 && ms.neg === 0 && ms.miss === 1, 'I7: a missed call is learnt as her name: ' + JSON.stringify(ms));
  // I8. 24.6 (the tablet vs the phone): a talk Google drops (1011) comes back once at once with its context and the words
  //      still waiting for an answer; a voice that drops twice within 2 min rests 5 min and the next one takes the talk (Dec 22
  //      night: Google said 1011 nine times in a row on one voice). A new talk starts with no command «already sent».
  const rc = await page.evaluate(async () => {
    const S = Talk.S; Shush.off('test'); S.offUntil = 0; S.offWhy = ''; S.retryAt = 0; S.asleep = false; window.__live.heard = 'كلميني عن القمر'; window.__live.wait = 400;   // her answer after his words are written, as Google does
    const wait = async (f) => { for (let i = 0; i < 60 && !f(); i++) await new Promise((r) => setTimeout(r, 100)); };
    const talks = () => window.__ws.voices().filter((w) => !w.waiting).length;
    const hear = async (kind, ms) => { const n = 320; for (let k = 0; k < ms / 100; k++) { const x = new Float32Array(n * 5); if (kind) for (let i = 0; i < x.length; i++) x[i] = .22 * Math.sin(i * 2 * Math.PI * 180 / 16000) + .08 * Math.sin(i * 2 * Math.PI * 540 / 16000); Ears.push(x, 16000); await new Promise((r) => setTimeout(r, 100)); } };
    const sentText = (w) => window.__ws.told(w);
    S.state = 'idle'; await Talk.open(null, null, 'tap'); await wait(() => S.state === 'open');
    await hear(false, 300); await hear(true, 900); await hear(false, 2500);
    const first = window.__ws.talk(); const heard = sentText(first);
    window.__live.auto = false; window.__live.heard = 'وبعدين حصل ايه';
    await hear(false, 300); await hear(true, 900); await hear(false, 1500);
    await wait(() => /وبعدين حصل ايه/.test(sentText(first)));
    S.sentCmds = ['x']; S.ownerSaid = 'y';
    const n0 = talks(), r0 = S.retries || 0;
    Talk.failed(1011, 'internal', false, true);
    await wait(() => talks() > n0 && S.state === 'open'); await wait(() => /وبعدين حصل ايه/.test(sentText(window.__ws.talk())));
    const w = window.__ws.talk(), sys = JSON.stringify(((w.sent.find((m) => m.setup) || {}).setup || {}).systemInstruction || '');
    const back = { heard: /كلميني عن القمر/.test(heard), opened: talks() - n0, st: S.state, why: S.openWhy, retries: (S.retries || 0) - r0, kept: S.sentCmds.length,
      ctx: /في وسط كلام/.test(sys) && /كلميني عن القمر/.test(sys), again: (sentText(w).match(/وبعدين حصل ايه/g) || []).length, off: S.offUntil };
    window.__live.auto = true; window.__live.heard = 'يا فريدة'; window.__live.wait = 60;
    Talk.failed(1011, 'internal', false, true); await wait(() => S.state === 'open' && S.live.model !== w.model);
    back.second = [S.offWhy, S.live && S.live.model !== w.model, Object.keys(S.aside).length, Talk.voices().includes(w.model)]; for (const k in S.aside) delete S.aside[k]; S.bad = {}; S.offUntil = 0; S.offWhy = ''; S.retryAt = 0; Talk.close('test');
    S.sentCmds = ['x']; await Talk.open(null, null, 'tap'); back.fresh = S.sentCmds.length; Talk.close('test');
    return back;
  });
  check(rc.heard && rc.opened === 1 && rc.why === 'reconnect' && rc.retries === 1 && rc.kept === 1 && rc.ctx && rc.again === 1 && !rc.off, 'I8: a dropped talk comes back once with its context and his words: ' + JSON.stringify(rc));
  check(JSON.stringify(rc.second) === '["",true,1,false]' && rc.fresh === 0, 'I8: a second drop: the next voice at once, this one rests; a new talk has no «already sent»: ' + JSON.stringify(rc));
  // I9. 24.7 («عايز تحكمات اكتر … من farida mobile»): his phone's tune reaches her with her conf (idle, barge, minutes,
  //     sky, anims, greetings) and his commands run ONCE each (silent, show, say), the last id kept and sent back (`act`)
  nas.conf = Object.assign({}, conf, { tune: { idle_s: 25, barge: 'hard', minutes: 120, sky: false, anims: 'few', greet: false },
    acts: [{ id: 3, cmd: 'silent_on', arg: '' }, { id: 4, cmd: 'show', arg: 'weather' }] });
  const ct = await page.evaluate(async () => {
    const S = Talk.S; Shush.off('test'); S.state = 'idle'; S.asleep = false;
    await Talk.loadConf();
    const r = { idle: S.idleMs, min: Talk.BUDGET.audioMin, sky: FaridaSky.on, fx: Fx.idleScale, sil: Shush.silent, done: S.actDone, kept: localStorage.getItem('faridaActDone') };
    for (let i = 0; i < 30 && FaridaUI.mode !== 'weather'; i++) await new Promise((ok) => setTimeout(ok, 100));
    r.mode = FaridaUI.mode; r.hello = await Talk.hello('(سلّمي)');
    Shush.off('test'); const n0 = S.acts; await Talk.loadConf(); r.again = S.acts - n0;   // the same ids: not again
    r.hb = Talk.hb().act;
    return r;
  });
  check(ct.idle === 25000 && ct.min === 120 && ct.sky === false && ct.fx === 2.5 && ct.hello === false, 'I9: his tune is applied: ' + JSON.stringify(ct));
  check(ct.sil === true && ct.mode === 'weather' && ct.done === 4 && ct.kept === '4' && ct.again === 0 && ct.hb === 4, 'I9: his commands run once, acked: ' + JSON.stringify(ct));
  nas.conf = Object.assign({}, conf, { tune: {}, acts: [{ id: 5, cmd: 'say', arg: 'العشا جاهز' }] });
  const sy = await page.evaluate(async () => {
    const S = Talk.S; Shush.off('test'); S.offUntil = 0; S.offWhy = ''; S.state = 'idle'; S.asleep = false;
    const talks = () => window.__ws.voices().filter((w) => !w.waiting).length;
    const n0 = talks(); await Talk.loadConf();
    for (let i = 0; i < 40 && !(talks() > n0 && S.state === 'open'); i++) await new Promise((r) => setTimeout(r, 100));
    const w = window.__ws.talk(), said = window.__ws.told(w);
    const r = { opened: talks() - n0, why: S.openWhy, words: /العشا جاهز/.test(said), idle: S.idleMs, sky: FaridaSky.on, fx: Fx.idleScale };
    Talk.close('test'); return r;
  });
  check(sy.opened === 1 && sy.why === 'phone' && sy.words && sy.idle === 15000 && sy.sky === true && sy.fx === 1, 'I9: «say» from his phone opens a talk with his words; an empty tune = the defaults: ' + JSON.stringify(sy));
  // I9b. build 133: his own voice from the car: fetched and heard once; while she is silent it waits; one the house has no more is let go
  nas.conf = Object.assign({}, conf, { tune: {}, acts: [] });
  nas.voice = Buffer.from(await page.evaluate(async () => {
    const c = new AudioContext(), o = c.createOscillator(), d = c.createMediaStreamDestination(); o.connect(d); o.start(); await c.resume();
    const m = new MediaRecorder(d.stream, { mimeType: 'audio/webm;codecs=opus' }), l = []; m.ondataavailable = (e) => l.push(e.data); m.start(200); await new Promise((r) => setTimeout(r, 900)); await new Promise((r) => { m.onstop = r; m.stop(); });
    const b = new Uint8Array(await new Blob(l).arrayBuffer()); let s = ''; b.forEach((x) => { s += String.fromCharCode(x); }); c.close(); return btoa(s);
  }), 'base64');
  const cv = await page.evaluate(async () => {
    const w = (ms) => new Promise((r) => setTimeout(r, ms)), till = async (f, ms) => { for (let i = 0; i < ms / 100 && !f(); i++) await w(100); return !!f(); }, r = {}, H = Talk.HIS; Shush.on('test');
    r.bad = Talk.hisVoice('../x'); r.took = Talk.hisVoice('0123456789ab'); r.twice = Talk.hisVoice('0123456789ab'); await w(2500); r.silent = H.played; Shush.off('test');
    r.heard = await till(() => H.played === 1, 9000); r.left = H.l.length; await till(() => Talk.S.state === 'idle' && !Talk.READY.alone, 4000); if (Talk.S.state !== 'idle') Talk.close('test'); return r;
  });
  const vAsked = nas.voiceAsked; nas.voice = null; const gone = await page.evaluate(async () => { const H = Talk.HIS; Talk.hisVoice('ffffffffffff'); for (let i = 0; i < 80 && H.l.length; i++) await new Promise((r) => setTimeout(r, 100)); return [H.played, H.lost, H.l.length]; });
  check(cv.bad === false && cv.took === true && cv.twice === false && cv.silent === 0 && cv.heard && cv.left === 0 && vAsked === 1 && gone.join() === '1,1,0', 'I9b: his voice from the car: ' + JSON.stringify([cv, vAsked, gone]));
  // I10. 24.8 («بترد ببطئ شديد»): with someone around one session waits, connected (Dec 22: before any voice, and a tap takes
  //      it too); her name then opens a talk on it (no second connect); never a second one, never when nobody is around,
  //      silent or with the mic closed (an unused one is dropped then)
  nas.conf = Object.assign({}, conf, { tune: {}, acts: [] });
  const wa = await page.evaluate(async () => {
    const S = Talk.S; Shush.off('test'); Talk.close('test'); S.offUntil = 0; S.offWhy = ''; S.retryAt = 0; S.state = 'idle'; S.asleep = false; S.onWake = [];
    await Talk.loadConf();
    const V = () => window.__ws.voices().length, wait = async (f) => { for (let i = 0; i < 50 && !f(); i++) await new Promise((ok) => setTimeout(ok, 100)); };
    const fresh = () => { Talk.dropWarm('test'); S.warmAt = 0; S.warmOff = 0; };
    const r = {}, seen = Senses.seenAt;
    fresh(); Senses.seenAt = -1e9; S.nearAt = 0; r.why = Talk.warmNo(); r.alone = Talk.warmUp();   // nobody around
    fresh(); S.nearAt = Date.now();                                                              // a voice right at her
    let n0 = V(); const used0 = S.warmUsed;
    r.made = Talk.warmUp(); r.again = Talk.warmUp();
    await wait(() => !S.warm || S.warm.ok != null);
    r.ok = S.warm && S.warm.ok; r.ws1 = V() - n0; let live = S.warm && S.warm.live; r.only = window.__ws.voices()[V() - 1].sent.every((m) => m.setup);
    await Talk.open(Ears.n, null, 'her name');
    r.ws2 = V() - n0; r.same = !!live && S.live === live; r.st = S.state; r.used = S.warmUsed - used0; r.hb = Talk.hb().wrm; r.lat = Talk.hb().lat;
    Talk.close('test');
    fresh(); S.nearAt = Date.now(); Talk.warmUp(); await wait(() => !S.warm || S.warm.ok != null); live = S.warm && S.warm.live; n0 = V();
    await Talk.open(null, null, 'tap'); r.tap = !!live && S.live === live && V() === n0; Talk.close('test');
    const gone = async (close, open) => {   // the mic closed / silent: the ready one goes, none is made
      fresh(); S.nearAt = Date.now(); Talk.warmUp(); const l = S.warm && S.warm.live; close(); await wait(() => !S.warm);
      const x = { dropped: !!l && !S.warm && l.closed === true, made: Talk.warmUp(), why: Talk.warmNo() }; open(); return x;
    };
    const chip = () => Talk.micMute(!Ears.muted);
    r.mic = await gone(chip, chip);
    r.sil = await gone(() => Shush.on('test'), () => Shush.off('test'));
    Senses.seenAt = seen; S.nearAt = 0; fresh();
    return r;
  });
  check(wa.why === 'alone' && wa.alone === false, 'I10: no session made with nobody around: ' + JSON.stringify(wa));
  check(wa.made && !wa.again && wa.ok && wa.ws1 === 1 && wa.only && wa.ws2 === 1 && wa.same && wa.st === 'open' && wa.used === 1 && /^\d+\.[1-9]\d*\.\d+\.[01]\.[\w-]+$/.test(wa.hb) && wa.lat.split('.').length === 5, 'I10: her name opens on the warm session: ' + JSON.stringify(wa));
  check(wa.tap, 'I10: a tap opens on the ready session too: ' + JSON.stringify(wa));
  check(wa.mic.dropped && wa.mic.made === false && wa.mic.why === 'mic' && wa.sil.dropped && wa.sil.made === false && wa.sil.why === 'silent', 'I10: the mic closed / silent: the unused session is dropped, none made: ' + JSON.stringify(wa));
  // I11. 24.9 («كل ما حد يقولها اعملي حاجه … تقول بعته»، «اكس او و مظهرش حاجه»، «مش عارفه تعمل اشكال بوشها مع الاطفال»):
  //      her own tools come first; send_command is for the house only and a «command» about her face / screen / game is
  //      kept on the tablet (not posted) with the tool to call; make_faces plays a little show
  const tl = await page.evaluate(async () => {
    const d = FaridaTablet.tools('gemini-2.5-flash-native-audio-latest')[0].functionDeclarations, names = d.map((x) => x.name);
    const sc = d.find((x) => x.name === 'send_command') || {};
    const asks = ['نلعب اكس او', 'ارسميلي قطة', 'اعملي وش مضحك للعيال', 'اتفاعلي معايا', 'صوريني', 'افتحي التلفزيون', 'اطفي النور'].map((t) => Talk.tabletAsk(t));
    const n0 = (window.__posts || []).length;
    const r = await Talk.tool({ name: 'send_command', args: { command: 'نلعب اكس او على الشاشة' } });
    const fx0 = Fx.count; const mf = Talk.makeFaces('funny'); await new Promise((ok) => setTimeout(ok, 2200));
    return { first: names[0], mfIdx: names.indexOf('play'), scIdx: names.indexOf('send_command'), house: /^Send the house a request/.test(sc.description || '') && /Not for your face or your screen/.test(sc.description || ''), asks,
      res: JSON.stringify(r), mf: mf.result, fx: Fx.count - fx0, hb: [Talk.hb().nsc, Talk.hb().mfc] };
  });
  check(tl.first !== 'desk' && tl.mfIdx >= 0 && tl.mfIdx < tl.scIdx && tl.house, 'I11: her tools first, send_command for the house only: ' + JSON.stringify(tl));
  check(JSON.stringify(tl.asks) === JSON.stringify(['tictactoe', 'draw', 'make_faces', 'make_faces', 'take_photo', '', '']) && /tictactoe/.test(tl.res) && !/بعت/.test(tl.res.replace('ماتبعتيش', '').replace('«بعته»', '')), 'I11: a game / a face asked as a «command» is hers: ' + JSON.stringify(tl));
  check(tl.mf === 'ok' && tl.fx >= 2 && tl.hb[0] >= 1 && tl.hb[1] >= 1, 'I11: make_faces plays a show: ' + JSON.stringify(tl));
  // I14. 24.12 (the main chat: the phone's voice is «احلي بكتير وواقعي و تفاعلي اكتر», «شغلي زوتوبيا» failed on her and
  //      worked on the phone, «بيعلق كتير اوي»). Dec 22 (she said goodbye by herself, answered late): no longer the phone's
  //      whole call setup, but her own short prompt + 13 tools; still the phone's: the voices, the Egyptian dialect and
  //      lessons, the house's tools in their own words; her turns are marked by the tablet; a film / cartoons / the cameras
  //      on the TV go to the house like from his phone
  const eq = await page.evaluate(async () => {
    const r = {}, FV = window.FaridaVoice;
    r.missing = FaridaTablet.missing();   // what her prompt and tools count on in the phone's file
    const x = FaridaTablet.setupExtra('gemini-2.5-flash-native-audio-preview-12-2025', 'ar');
    r.keys = Object.keys(x).sort().join(',');
    r.marks = x.realtimeInputConfig.automaticActivityDetection.disabled;
    r.think = x.generationConfig.thinkingConfig.thinkingBudget;
    r.lang = FaridaTablet.setupExtra('gemini-4-live', 'ar').generationConfig.speechConfig.languageCode;
    const d = x.tools[0].functionDeclarations, dial = FV.DIAL_TOOLS[0].functionDeclarations;
    r.names = d.map((y) => y.name).join(',');
    r.house = ['desk', 'house_status', 'device_internet', 'send_command'].every((n) => { const t = dial.find((y) => y.name === n), m = d.find((y) => y.name === n); const bare = (o) => JSON.stringify(o, (k, v) => (k === 'description' && typeof v === 'string') || k === 'required' ? undefined : v);   // (build 107: nothing is «required» in hers)
    return !!(t && m && bare(m.parameters) === bare(t.parameters) && (m.description || '').length > 60); });   // their names, fields and choices; the words are the tablet's (Dec 23)
    r.noFlags = d.every((y) => !y.behavior);
    const p = FaridaTablet.prompt('Aoede', 'ar', 'يا باشا');
    r.prompt = { egy: /everyday Cairo Egyptian Arabic/.test(p) && /ق is a hamza/.test(p) && /Never end with a question or an offer/.test(p) && /CALL ITS TOOL/.test(p),   // Dec 23: written in English, said in Egyptian (AGREEMENTS 24.40)
      name: p.includes(FV.aiName('Aoede')), call: p.includes('يا باشا'), lock: /RESPOND IN EGYPTIAN/.test(p), end: /end_call|submit_answer|مكالم/.test(p), long: p.length > 6000 };
    r.models = JSON.stringify(Talk.S.models.slice(0, 3));
    window.__posts = []; Talk.S.sentCmds = [];
    r.z = JSON.stringify(await Talk.tool({ name: 'send_command', args: { command: 'شغّل كرتون زوتوبيا على التلفزيون' } }));
    r.c = JSON.stringify(await Talk.tool({ name: 'send_command', args: { command: 'شغلي الكاميرات على التلفزيون' } }));
    r.h = Talk.hb().hng; r.lat = Talk.hb().lat;
    return r;
  });
  const zc = (nas.posts || []).filter((x) => x.path === 'farida/cmd').map((x) => x.body && x.body.text);
  check(eq.keys === 'contextWindowCompression,generationConfig,realtimeInputConfig,tools' && eq.marks === true && eq.think === 0 && eq.lang === 'ar-EG' && eq.house && eq.noFlags
    && eq.names === 'play,draw,take_photo,show_screen,tv,people,countdown,my_tickets,news_bulletin,open_app,send_command,desk,house_status,device_internet,stay_quiet', 'I14: her session: her 15 tools, the house\'s as the phone\'s, her turns marked by the tablet: ' + JSON.stringify(eq));
  check(!eq.missing.length && eq.prompt.egy && eq.prompt.name && eq.prompt.call && !eq.prompt.lock && !eq.prompt.end && !eq.prompt.long, 'I14: her instructions: short, in English for the model, every word of hers Egyptian, nothing of a call: ' + JSON.stringify(eq.missing) + ' ' + JSON.stringify(eq.prompt));
  check(/native-audio-preview-12-2025/.test(eq.models) && !/ماتبعتيش/.test(eq.z + eq.c) && zc.length === 2 && /زوتوبيا/.test(zc[0]) && /الكاميرات/.test(zc[1]) && /^\d+\.[\w.-]+$/.test(eq.h) && eq.lat.split('.').length === 5, 'I14: «زوتوبيا» and the cameras go to the house, hng / lat: ' + JSON.stringify(eq) + ' ' + JSON.stringify(zc));
  // I16. night 1: her welcome grows with how long he was away
  const wk = await page.evaluate(() => [2 * 60000, 10 * 60000, 45 * 60000, 3 * 3600000 + 1].map((ms) => FaridaAlive.welcomeKind(ms)));
  check(JSON.stringify(wk) === JSON.stringify(['welcome', 'welcome', 'missed', 'balloons']), 'I16: her welcome grows with his time away: ' + JSON.stringify(wk));
  // I15. night 1 (Dec 21, `hng` 10 and no measured reply): a late transcript is not a hang (now: she is asked once his words
  //      are written); a real one (her name, then nothing from her) gets ONE nudge, a TV's turn none, his phone can turn
  //      the nudge off (tune `nudge`, «تفوق لوحدها لو سكتت»)
  const asks = () => page.evaluate(() => { const w = window.__ws.talk(); return w ? w.sent.filter((m) => m.clientContent && m.clientContent.turnComplete).map((m) => m.clientContent.turns.map((t) => t.parts.map((p) => p.text || '').join(' ')).join(' ')) : []; });
  const nothing = () => page.evaluate(() => { const w = window.__ws.talk(); w.recv({ serverContent: { generationComplete: true } }); w.recv({ serverContent: { turnComplete: true } }); });
  const askedN = (n) => page.waitForFunction((n) => { const w = window.__ws.talk(); return Talk.state === 'open' && w && w.sent.filter((m) => m.clientContent && m.clientContent.turnComplete).length >= n; }, n, { timeout: 8000 }).catch(() => {});
  const byName = async (words) => {   // «يا فريدة …» as his voice: the talk her name opened, his turn, her ears write it
    await page.evaluate((w) => { Talk.close('test'); const S = Talk.S; Shush.off('test'); S.asleep = false; S.offUntil = 0; S.offWhy = ''; S.retryAt = 0; window.__live.auto = false; window.__live.heard = w; }, words);
    await silenceFor(page, 500);
    const from = await page.evaluate(() => Ears.n);
    await feed(page, 'speech', 900);
    await page.evaluate((from) => { Talk.open(from, null, 'her name'); }, from);
    await silenceFor(page, 1600); await askedN(1);
  };
  await byName('يا فريدة شغلي الكرتون');
  const h0 = await page.evaluate(() => Talk.S.hangs);
  await page.evaluate(() => window.__ws.talk().answer(''));
  await silenceFor(page, 1500);
  const one = { asks: await asks(), hangs: await page.evaluate(() => Talk.S.hangs) - h0 };
  await page.evaluate(() => { window.__live.heard = 'الماتش النهارده الساعة تسعة'; });   // a TV after she answered, no name
  await silenceFor(page, 300); await feed(page, 'speech', 900); await silenceFor(page, 1600); await askedN(2);
  await nothing(); await askedN(3); await nothing(); await askedN(4); await nothing(); await silenceFor(page, 700);   // Dec 23: an empty turn with no word and no tool is a slip of Google's: asked again twice, never «ردّي عليا»
  one.tv = await asks();
  check(one.asks.length === 1 && /شغلي الكرتون/.test(one.asks[0]) && one.hangs === 0 && one.tv.length === 4 && /مستنيك/.test(one.tv[2]) && !/ردّي عليا/.test(one.tv.join()), 'I15: an answered turn is no hang; a TV she keeps quiet on is not nudged: ' + JSON.stringify(one));
  await byName('يا فريدة شغلي الكرتون');
  await nothing(); await askedN(2); await nothing(); await askedN(3); await nothing(); await askedN(4); await silenceFor(page, 500);
  const two = { first: await asks() };
  await nothing(); await silenceFor(page, 700);
  two.after = await asks(); two.st = await page.evaluate(() => [Talk.state, Talk.S.lastEnd]);
  check(two.first.length === 4 && /مستنيك/.test(two.first[1]) && /ردّي عليا/.test(two.first[3]) && /شغلي الكرتون/.test(two.first[3]) && two.after.length === 4 && two.st[0] === 'idle' && two.st[1] === 'not for her', 'I15: a real one nudged once, with his words: ' + JSON.stringify(two));
  nas.conf = Object.assign({}, conf, { tune: { nudge: false }, acts: [] });   // his phone turned the nudge off (her conf from the NAS)
  await page.evaluate(() => Talk.loadConf());
  await byName('يا فريدة شغلي الكرتون');
  await nothing(); await silenceFor(page, 1200);
  const off2 = await asks();
  const nudgeOff = await page.evaluate(() => Talk.S.tune.nudge);
  nas.conf = Object.assign({}, conf, { tune: {}, acts: [] });
  await page.evaluate(async () => { await Talk.loadConf(); Talk.close('test'); window.__live.auto = true; window.__live.heard = 'يا فريدة'; });
  check(nudgeOff === false && off2.length === 1, 'I15: his phone turned the nudge off: no nudge: ' + JSON.stringify([nudgeOff, off2.length, off2.slice(-1)]));
  const hgk = await page.evaluate(() => Talk.hb().hgk);   // the NAS and his phone's card («سرعة ردها») count the hangs from it
  check(/^\d+(\.\d+){5}$/.test(hgk || ''), 'I15: her heartbeat counts the hangs for his phone (hgk): ' + JSON.stringify(hgk));
  // I12. 24.10 («يفتحلي الصور اللي اخدها للشخص ده … و يسمحلي امسح منهم»): each look carries its key to the NAS (lk), and a
  //      look his phone removed (the NAS's `drop`) goes from her too, never the last one
  const lk = await page.evaluate(() => {
    const C = Faces.C, e = (n) => C.round4(C.unit(Array.from({ length: 128 }, (_, i) => Math.sin(i * n + n))));
    const p = { id: 'pp-12', name: 'تجربة', role: 'guest', emb: [e(1), e(2), e(3)], notes: [] };
    Faces.S.people.push(p);
    const keys = p.emb.map(C.lookKey), cp = Faces.nasCopy(p);
    const n1 = Faces.applyDrops([{ id: 'pp-12', drop: [keys[1]] }]);
    const left = p.emb.map(C.lookKey);
    Faces.applyDrops([{ id: 'pp-12', drop: [keys[0], keys[2]] }]);
    const r = { keys, same: C.lookKey(e(2)) === keys[1], cp: cp.lk, n1, left, last: p.emb.length, lp: Faces.status().lp };
    Faces.S.people = Faces.S.people.filter((x) => x !== p);
    return r;
  });
  check(lk.keys.length === 3 && new Set(lk.keys).size === 3 && lk.same && /^[a-z0-9]+$/.test(lk.keys[0]) && JSON.stringify(lk.cp) === JSON.stringify(lk.keys), 'I12: each look has a steady key, sent with the backup: ' + JSON.stringify(lk));
  check(lk.n1 === 1 && JSON.stringify(lk.left) === JSON.stringify([lk.keys[0], lk.keys[2]]) && lk.last === 1 && /^\d+\.\d+\.\d+\.\d+$/.test(lk.lp), 'I12: a look removed on his phone goes from her too, never the last: ' + JSON.stringify(lk));
  // I12b. 24.13 (his phone showed «من غير صورة» on every look learned before build 40): knowing someone again fills the
  //       nearest look without a picture (one each 20 s), never one that has its picture already
  const pf = await page.evaluate(async () => {
    const C = Faces.C, e = (n) => C.round4(C.unit(Array.from({ length: 128 }, (_, i) => Math.sin(i * n + n))));
    const p = { id: 'pp-12b', name: 'تجربة', role: 'guest', emb: [e(1), e(2), e(3)], notes: [] };
    const v = Senses.video, r = { vw: v && v.videoWidth, fw: Faces.S.fw };
    const t = { box: { x: 10, y: 10, w: 60, h: 60 }, clear: true };
    const posted = []; const np = Talk.nasPost; Talk.nasPost = async (path, x) => { posted.push(x.k); return { ok: true }; };
    try {
      r.a = Faces.picFill(p, e(2), t); await new Promise((ok) => setTimeout(ok, 50));
      r.again = Faces.picFill(p, e(2), t);                  // within 20 s: not again
      Faces.S.fillAt['pp-12b'] = 0;
      r.b = Faces.picFill(p, e(2), t); await new Promise((ok) => setTimeout(ok, 50));   // e(2)'s look has its picture: the next nearest only if ≥ .6
      r.far = C.cosine(e(2), e(1)) < .55 && C.cosine(e(2), e(3)) < .55;
    } finally { Talk.nasPost = np; }
    r.posted = posted; r.k2 = C.lookKey(e(2)); r.lp = Faces.status().lp;
    return r;
  });
  check(pf.a === true && pf.again === false && JSON.stringify(pf.posted) === JSON.stringify([pf.k2]) && (pf.far ? pf.b === false : true) && /\.\d+$/.test(pf.lp), 'I12b: an older look gets its picture when she knows him again: ' + JSON.stringify(pf));
  // I12d. Dec 22 (he said «في صور مش بتظهر … صور الناس اللي بتتعرف عليهم بتتمسح لوحدها»): the NAS says which looks have
  //       their picture (`pk`): a key she thought was sent but isn't there is forgotten (so it is pictured again); a full
  //       set gives up a look with no picture first, never the first look
  const pk = await page.evaluate(async () => {
    const C = Faces.C, e = (n) => C.round4(C.unit(Array.from({ length: 128 }, (_, i) => Math.sin(i * n + n * 3))));
    const looks = [e(1), e(2), e(3)], keys = looks.map(C.lookKey);
    keys.forEach((k) => Faces.picHas(k, true));
    const f0 = window.fetch;
    window.fetch = async (u, o) => /farida\/people/.test(String(u)) && !(o && o.method) ? new Response(JSON.stringify([{ id: 'pk-1', name: 'تجربة', role: 'guest', emb: looks, lk: keys, pk: [keys[0], keys[2]], drop: ['lzz1'], got: [{ k: 'lzz2', e: e(9) }], seen_at: 1, met_at: 1, notes: [] }]), { status: 200 }) : f0(u, o);
    let got; try { got = await Faces.nasGet(); } finally { window.fetch = f0; }
    const r = { has: keys.map((k) => Faces.picHas(k)), drop: got[0].drop, gotK: (got[0].got || []).map((g) => g.k) };   // his phone's removals / moves reach applyDrops / applyGot
    const full = { role: 'guest', emb: Array.from({ length: Faces.C.MAX_EMB }, (_, i) => e(10 + i)) };
    full.emb.forEach((x, i) => { if (i !== 4) Faces.picHas(C.lookKey(x), true); });
    const gone = C.lookKey(full.emb[4]); Faces.keepPics(full, false);
    r.n = full.emb.length; r.max = Faces.C.MAX_EMB; r.goneOut = !full.emb.some((x) => C.lookKey(x) === gone);
    return r;
  });
  check(JSON.stringify(pk.has) === '[true,false,true]' && pk.n === pk.max - 1 && pk.goneOut && JSON.stringify(pk.drop) === '["lzz1"]' && JSON.stringify(pk.gotK) === '["lzz2"]', 'I12d: the NAS\'s pictures say which looks need one; the unpictured look goes first: ' + JSON.stringify(pk));
  // I12e. Dec 22 (he said «كل م .. بنتي الصغيره تقولها العبي معايا اشكال بوشك تقولها مع السلامه»): someone still talking to
  //       her, no goodbye of theirs: nothing closes the talk (no end_call is declared, one Google calls anyway does nothing,
  //       and her own «مع السلامة» is kept from the speaker, build 65); after HIS «مع السلامة», answered, it closes
  await page.evaluate(() => { Talk.close('test'); const S = Talk.S; Shush.off('test'); S.asleep = false; S.offUntil = 0; S.offWhy = ''; window.__live.auto = true; window.__live.heard = 'العبي معايا اشكال بوشك'; window.__live.said = 'مع السلامة'; });
  await silenceFor(page, 500);
  const from12 = await page.evaluate(() => Ears.n);
  await feed(page, 'speech', 900);
  await page.evaluate((from) => { Talk.open(from, null, 'her name'); }, from12);
  await silenceFor(page, 3000);
  const kt = { asked: await asks() };
  await toolCall(page, 'end_call', {}); await silenceFor(page, 700);
  kt.end = await lastResp(page, 'end_call');
  kt.kid = await page.evaluate(() => [Talk.state, Talk.S.lastEnd]);
  kt.hers = await page.evaluate(() => (Talk.S.tr || []).some((x) => x.r === 'she' && /مع السلامة/.test(x.t)));   // build 65 (tail.js): hers is never even heard, and she is asked again
  kt.tails = await page.evaluate(() => Talk.S.tails || 0);
  await page.evaluate(() => { window.__live.heard = 'خلاص يا فريده مع السلامه'; });
  await silenceFor(page, 300); await feed(page, 'speech', 900); await silenceFor(page, 3500);
  kt.bye = await page.evaluate(() => [Talk.state, Talk.S.lastEnd]);
  await page.evaluate(() => { window.__live.heard = 'يا فريدة'; window.__live.said = 'أهو'; });
  check(/اشكال بوشك/.test(kt.asked.join()) && /ماتقوليش حاجة/.test(JSON.stringify(kt.end)) && !kt.hers && kt.tails > 0 && kt.kid[0] === 'open' && kt.bye[0] === 'idle' && kt.bye[1] === 'goodbye', 'I12e: a child still talking to her: no goodbye; after his goodbye: yes: ' + JSON.stringify(kt));
  // I12c. 24.14 («الكاميرا الاماميه فقط … مش الخلفيه ابدا»): a back camera that opens is closed and the front one opened
  const fc = await page.evaluate(async () => {
    const md = navigator.mediaDevices, g0 = md.getUserMedia, e0 = md.enumerateDevices, asked = [], stopped = [];
    const mk = (label, fm, id) => ({ getVideoTracks: () => [{ label, getSettings: () => ({ facingMode: fm, deviceId: id }) }], getTracks: () => [{ stop: () => stopped.push(label) }] });
    md.enumerateDevices = async () => [{ kind: 'videoinput', deviceId: 'b0', label: 'camera2 0, facing back' }, { kind: 'videoinput', deviceId: 'f1', label: 'camera2 1, facing front' }];
    md.getUserMedia = async (c) => { asked.push(JSON.stringify(c.video)); return c.video.deviceId ? mk('camera2 1, facing front', 'user', 'f1') : mk('camera2 0, facing back', 'environment', 'b0'); };
    let s = null, err = '';
    try { s = await Senses._front(); } catch (e) { err = String(e); } finally { md.getUserMedia = g0; md.enumerateDevices = e0; }
    return { got: s && Senses._facing(s), asked, stopped, n: Senses.backRefused, err, hb: Faces.status().cf };
  });
  check(fc.got === 'front' && fc.stopped.includes('camera2 0, facing back') && /exact":"user/.test(fc.asked[0]) && /f1/.test(fc.asked[fc.asked.length - 1]) && fc.n >= 1 && /^(front|\?|back|-)\.\d+$/.test(fc.hb), 'I12c: the front camera only: ' + JSON.stringify(fc));
  // I15. 24.16 («لما ادوس علي اللي تحت الشمال … اللي فيه عدد الدقايق و المايك يعمل mute … كل ما ادوس تقفل او تفتح»):
  //      a tap on the minutes chip closes her mic (her ears drop everything), a tap opens it; no talk opens from that tap
  const mu = await page.evaluate(async () => {
    const el = document.getElementById('mins'), r = {};
    const st0 = Talk.S.state, n0 = Ears.n; r.n0 = +Talk.hb().mut.split('.')[1];   // I10 tapped the chip before
    Talk.micMute(!Ears.muted); await new Promise((ok) => setTimeout(ok, 200));
    r.off = Ears.muted; r.cls = el.classList.contains('off'); r.txt = el.textContent; r.pe = getComputedStyle(el).pointerEvents;
    const d0 = Ears.mutedDrop; Ears.feed ? 0 : 0;
    await new Promise((ok) => setTimeout(ok, 400)); r.dropped = Ears.mutedDrop - d0 >= 0; r.kept = localStorage.getItem('faridaMicOff');
    r.hb1 = Talk.hb().mut; r.state = Talk.S.state === st0 || Talk.S.state === 'idle';
    const tap0 = Ears.tap, why0 = Ears.why || ''; await new Promise((ok) => setTimeout(ok, 16000));   // 24.18: closed on purpose: never taken for a dead mic
    r.tapSame = Ears.tap === tap0 && !/no frames/.test((Ears.why || '').replace(why0, ''));
    Talk.micMute(!Ears.muted); await new Promise((ok) => setTimeout(ok, 200));
    r.on = !Ears.muted && !el.classList.contains('off') && /دقيقة/.test(el.textContent) && !localStorage.getItem('faridaMicOff'); r.hb2 = Talk.hb().mut;
    return r;
  });
  check(mu.tapSame, 'I15: a closed mic is not a dead mic (the worklet stays): ' + JSON.stringify(mu));
  check(mu.off && /^\d+دقيقة$/.test(mu.txt) && mu.pe === 'none' && mu.kept === '1' && mu.hb1 === '1.' + (mu.n0 + 1) + '.0' && mu.state, 'I15: his phone closes her mic (build 146: no chip for it): ' + JSON.stringify(mu));
  check(mu.on && mu.hb2 === '0.' + (mu.n0 + 2), 'I15: and opens it again: ' + JSON.stringify(mu));
  // I16. 24.15 («زرار عند الشخصيه ادوس عليه عشان فريده تتعرف علي وش الشخص … عدسه كده كانها محقق»): conf.meet makes her
  //      wait for that person; the next clear face (not his) becomes them with his words about them; the lens shows
  const me = await page.evaluate(async () => {
    const C = Faces.C, e = (n) => C.round4(C.unit(Array.from({ length: 128 }, (_, i) => Math.sin(i * n + n * 3.1))));
    const S = Faces.S, r = {};
    S.people = S.people.filter((p) => p.id !== 'm-1');
    Faces.onConf({ meet: { at: Math.floor(Date.now() / 1000), id: '', name: 'سلمى', who: 'بنت أخته', how: 'بهزار ولعب', role: 'family' } });
    r.waiting = !!(S.enroll && S.enroll.meet && S.enroll.meet.name === 'سلمى');
    const t = { tid: 999, first: Date.now() - 4000, last: Date.now(), pid: null, cand: null, embs: [e(7), e(7), e(7)], unknownN: 0, embAt: 0, clear: true, box: { x: 20, y: 10, w: 20, h: 20 } };
    const keep = S.tracks; S.tracks = [t]; S.state = S.state || 'on';
    Faces.process([], Date.now() - 1); S.tracks = [t];
    try { Faces.think ? Faces.think(Date.now()) : 0; } catch (x) {}
    const p = S.people.find((x) => x.name === 'سلمى');
    r.made = !!p && p.role === 'family' && p.how === 'بهزار ولعب' && p.who === 'بنت أخته' && (p.emb || []).length >= 1 && t.pid === p.id && !S.enroll;
    r.lrn = Faces.status().lrn;
    EyeMirror.show(true, true); EyeMirror.box = { x: .3, y: .2, w: .25, h: .3 };
    const n0 = EyeMirror.lensN; for (let i = 0; i < 30 && EyeMirror.lensN === n0; i++) await new Promise((ok) => setTimeout(ok, 100)); r.lens = EyeMirror.lensN - n0;   // up to 3 s: a busy machine draws late
    if (window.__lshot) { Face.set('curious'); await new Promise((ok) => setTimeout(ok, 1500)); }
    EyeMirror.show(false); EyeMirror.box = null; S.tracks = keep;
    if (p) S.people = S.people.filter((x) => x !== p);
    return r;
  });
  if (process.env.LSHOT) { await page.evaluate(() => { window.__lshot = 1; EyeMirror.show(true, true); EyeMirror.box = { x: .3, y: .2, w: .3, h: .35 }; }); await page.waitForTimeout(1200); await page.screenshot({ path: process.env.LSHOT }); await page.evaluate(() => { EyeMirror.found(); }); await page.waitForTimeout(250); await page.screenshot({ path: process.env.LSHOT.replace('.png', '-found.png') }); await page.evaluate(() => { EyeMirror.show(false); EyeMirror.box = null; }); }
  check(me.waiting && me.made && me.lrn >= 1, 'I16: «اتعرفي على وشه» from his phone: ' + JSON.stringify(me));
  check(me.lens > 0, 'I16: the detective lens is drawn: ' + JSON.stringify(me));
  // I17. 24.17 («اعمل move لصوره من شخص لشخص تاني صح»): a look the NAS lists in the right person's `got` joins them here
  const mv = await page.evaluate(() => {
    const C = Faces.C, e = (n) => C.round4(C.unit(Array.from({ length: 128 }, (_, i) => Math.cos(i * n + n))));
    const p = { id: 'mv-1', name: 'تجربة', role: 'guest', emb: [e(1)], notes: [] };
    Faces.S.people.push(p);
    const k = C.lookKey(e(5));
    const n1 = Faces.applyGot([{ id: 'mv-1', got: [{ k, e: e(5) }] }]), n2 = Faces.applyGot([{ id: 'mv-1', got: [{ k, e: e(5) }] }]);
    const r = { n1, n2, has: p.emb.map(C.lookKey).includes(k), lrn: Faces.status().lrn };
    Faces.S.people = Faces.S.people.filter((x) => x !== p);
    return r;
  });
  check(mv.n1 === 1 && mv.n2 === 0 && mv.has && /\.\d+$/.test(mv.lrn), 'I17: a moved look joins the right person once: ' + JSON.stringify(mv));
  // I13. 24.11 («تشغل البث الحي للكاميرات عالتلفزيون … فيلم كارتون للاولاد … علي plex … و تطلعلهم صور من الافلام … الحركات
  //      … للاطفال»): her tools reach the NAS; posters on her screen (a tap plays it), pictures one after the other; the
  //      children's animations play; a «command» about cartoons / the cameras on the TV is hers
  nas.devs = [];
  const kd = await page.evaluate(async () => {
    const r = {};
    const tv = (act, more) => Talk.tool({ name: 'tv', args: Object.assign({ do: act }, more || {}) });
    r.list = (await tv('cartoon_list')).result;
    r.posters = document.querySelectorAll('#kids .pc').length; r.imgs = document.querySelectorAll('#kids .pc img').length;
    r.play = (await tv('cartoon_play', { number: 2 })).result;
    r.marked = (document.querySelector('#kids .pc.pick .n') || {}).textContent;
    Kids.posters(Talk.S.kidsList); r.said = []; const pc = (i) => document.querySelector('#kids .pc[data-i="' + i + '"]');   // Dec 23: a child tapped one poster 27 times: one order, and her screen says it is on its way
    for (let i = 0; i < 9; i++) { pc(i === 5 ? 1 : 0).click(); if (i === 4) r.said.push(document.querySelector('#kids .say').textContent, document.querySelector('#kids').classList.contains('go')); }
    await new Promise((ok) => setTimeout(ok, 300)); r.more = Kids.more; r.free = !Kids.busy;
    r.pics = (await tv('cartoon_pictures', { number: 1 })).result;
    await new Promise((ok) => setTimeout(ok, 600)); r.slide = !!document.querySelector('#kids .slide.on');
    r.cams = (await tv('cameras_on')).result;
    r.asks = ['شغّلي كرتون للعيال', 'شغلي الكاميرات على التلفزيون'].map(Talk.tabletAsk);
    const n0 = Fx.count; r.fx = ['balloons', 'bubbles', 'tongue', 'peekaboo', 'fireworks', 'rainbow'].map((n) => Fx.names.includes(n));
    Talk.makeFaces('party'); await new Promise((ok) => setTimeout(ok, 1200)); r.played = Fx.count - n0;
    const d = FaridaTablet.tools('x')[0].functionDeclarations.find((x) => x.name === 'tv'); r.tools = !!d && ['cameras_on', 'cameras_off', 'cartoon_list', 'cartoon_play', 'cartoon_pictures'].every((n) => d.parameters.properties.do.enum.includes(n));
    r.hb = Talk.hb().kid; Kids.hide();
    return r;
  });
  const ops = (nas.devs || []).filter((o) => o.op !== 'net').map((o) => o.op + (o.what ? ':' + o.what : '') + (o.key ? ':' + o.key : ''));
  check(/1\) Moana/.test(kd.list) && /2\) Bluey/.test(kd.list) && kd.posters === 3 && kd.imgs === 2 && /Bluey/.test(kd.play) && kd.marked === 'Bluey', 'I13: posters on her screen, «number 2» plays: ' + JSON.stringify(kd));
  check(/صور/.test(kd.pics) && kd.slide && /البث/.test(kd.cams) && JSON.stringify(kd.asks) === '["cartoon","tv_cameras"]' && kd.tools, 'I13: pictures, the cameras on the TV, her tools: ' + JSON.stringify(kd));
  check(kd.more === 8 && kd.free && /التلفزيون/.test(kd.said[0]) && kd.said[1] === true, 'I13: nine taps, one order to the TV: ' + JSON.stringify([kd.more, kd.free, kd.said]));
  check(kd.fx.every(Boolean) && kd.played >= 1 && /^\d+\.\d+\.\d+\.\d+$/.test(kd.hb), 'I13: the children\'s animations: ' + JSON.stringify(kd));
  check(JSON.stringify(ops) === JSON.stringify(['farida_kids', 'farida_kid_play:12', 'farida_kid_play:11', 'farida_kid_pics:11', 'act:live_on']), 'I13: what reached the NAS (a tapped poster plays): ' + JSON.stringify(ops));
  const perrs = await page.evaluate(() => FaridaPlug.errors.slice().concat(window.__perr));
  check(perrs.length === 0, 'no part errors: ' + JSON.stringify(perrs).slice(0, 600));
  await b.close();
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors');
})();
