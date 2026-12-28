// Farida's wake gate, sleep and eyes (he said Dec 19: «متتكلمش غير لما حد يرد عليها باسمها فريده», «لما تخلص كلام و تقول مع
// السلامه … تغمض عنيها … ولما تصحي تفتح», «عايز تعابير العيون تفهمني الحاله بتاعتها», a double tap = silent, the choppy voice,
// the minutes counter, closing quickly when he stops, «صوريني», the camera window). The tablet page in Chromium with the NAS,
// the native bridge, the name check and Gemini Live faked.
// Run: node farida/tests/wake_ui.js   (also run by page_ui.js; prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), os = require('os');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm' };
const KEY = 'test-key-not-real-0000';

async function open(b, nas, query) {
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url());
    const p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      const q = p.slice(4);
      if (req.method() === 'POST') {
        const body = JSON.parse(req.postData() || '{}'); nas.posts.push({ path: q, body });
        if (q === 'farida/cmd') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, id: body.id }) });
        // build 20: her ears on the NAS (faster-whisper) and her memory (the talks, her remember / forget)
        if (q === 'farida/hear') {
          (nas.hears = nas.hears || []).push(body);
          // build 23: nas.hearFn(body, n) → {status, body, code (the bridge's -1 / 0), ms (the NAS's delay)}; in flight counted
          if (nas.hearFn) {
            nas.inflight = (nas.inflight || 0) + 1; nas.maxIn = Math.max(nas.maxIn || 0, nas.inflight);
            (nas.hearAt = nas.hearAt || []).push({ start: Date.now() });
            const a = (await nas.hearFn(body, nas.hears.length)) || {};
            if (a.ms) await new Promise((ok) => setTimeout(ok, a.ms));
            nas.inflight--; nas.hearAt[nas.hearAt.length - 1].end = Date.now();
            return route.fulfill({ status: a.status || 200, contentType: 'application/json', headers: a.code != null ? { 'x-code': String(a.code) } : {}, body: JSON.stringify(a.body || {}) });
          }
          if (nas.hearDown) return route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"her ears on the NAS are starting"}' });
          return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ text: nas.heard || '', ms: 140 }) });
        }
        if (q === 'farida/talk' || q === 'farida/mind') { (nas.talks = nas.talks || []).push({ path: q, body }); return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); }
        if (q === 'farida/devices') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body.op === 'net'
          ? { net: [{ mac: 'aa:01', name: 'Kid-Phone', on: true }, { mac: 'aa:02', name: 'DESKTOP-PC1' }] } : { result: '✓ تم' }) });
        return route.fulfill({ status: 404, body: '{}' });
      }
      if (q === 'farida/conf.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nas.conf) });
      if (q === 'farida/hb') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nas.hb) });
      if (q === 'farida/mind.json' && nas.mind) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nas.mind) });
      if (q === 'farida/out') { const since = +u.searchParams.get('since') || 0; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nas.out.filter((x) => x.t > since)) }); }
      if (q === 'farida/home.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ t: Date.now() / 1000, app: 1 }) });
      return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  // the name check (Dec 19 wake gate): a short generateContent that writes the burst down; here it says what nas.said says
  await page.route('https://generativelanguage.googleapis.com/**', (route) => {
    // 22.5: her written answers (a systemInstruction + the talk so far): nas.writeFn(body) → the model's parts
    let wb = null; try { wb = JSON.parse(route.request().postData() || '{}'); } catch (e) {}
    if (wb && wb.systemInstruction) {
      (nas.writes = nas.writes || []).push(wb);
      const parts = nas.writeFn ? nas.writeFn(wb) : [{ text: 'تمام' }];
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { role: 'model', parts } }] }) });
    }
    nas.checks = (nas.checks || 0) + 1;
    // build 23: nas.googleFn(model, generationConfig) → {status, message} per model (404 / 400 / 429 …), else the default
    const model = (route.request().url().match(/models\/([^:]+):/) || [])[1] || '';
    (nas.models = nas.models || []).push(model);
    if (nas.googleFn) {
      let gc0 = {}; try { gc0 = JSON.parse(route.request().postData() || '{}').generationConfig || {}; } catch (e) {}
      const a = nas.googleFn(model, gc0);
      if (a) return route.fulfill({ status: a.status, contentType: 'application/json', body: JSON.stringify(a.status === 200
        ? { candidates: [{ content: { parts: [{ text: JSON.stringify({ text: a.text || '', called: !!a.called }) }] } }] } : { error: { code: a.status, message: a.message || '' } }) });
    }
    // build 9: a model that only works thinking refuses a budget of 0 (nas.thinkingRefused); the check tries it once more without
    let gc = {}; try { gc = JSON.parse(route.request().postData() || '{}').generationConfig || {}; } catch (e) {}
    nas.bodies = (nas.bodies || []).concat([gc.thinkingConfig ? 'budget' : 'plain']);
    if (nas.thinkingRefused && gc.thinkingConfig) return route.fulfill({ status: 400, contentType: 'application/json',
      body: JSON.stringify({ error: { code: 400, message: 'Budget 0 is invalid. This model only works in thinking mode.', status: 'INVALID_ARGUMENT' } }) });
    const said = nas.said == null ? 'يا فريدة' : nas.said;
    if (nas.checkFail) return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ text: said, called: false }) }] } }] }) });
  });
  // Google: her voice and her ears there (two kinds of sockets). Her voice says nothing by itself here (the steps play it);
  // her ears write down __live.heard at the end of each turn of his. window.__wsMode = ok | 1011 | daily
  await page.addInitScript(() => { window.__live = { auto: false }; });
  await page.addInitScript(require('./fake_live.js'));
  await page.addInitScript(() => {
    window.__nat = [];
    window.__photos = [];
    window.FaridaNative = { version: () => 7, savePhoto: (b64) => { window.__photos.push(b64.length); return 'ok'; }, cams: () => window.__nat.push('cams'), update: (v) => window.__nat.push('update ' + v), owner: () => false,
      brightness: () => {}, log: () => {}, audioMode: (on) => window.__nat.push('audio ' + on),
      nasPost: (id, p, json) => { window.__nat.push('post ' + p);   // the real bridge posts from Java; here through the page's fetch
        fetch('nas/' + p, { method: 'POST', body: json }).then(async (r) => {
          const xc = r.headers.get('x-code');   // build 23 (contract B): -1 = no answer in time, 0 = never reached
          if (xc != null) return window.__nasCb(id, +xc, '', xc === '-1' ? 'read timeout' : 'connect failed');
          window.__nasCb(id, r.status, await r.text());
        }); } };
    window.__sched = [];
    const st0 = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when) { window.__sched.push({ when: when || 0, dur: this.buffer ? this.buffer.duration : 0, now: this.context.currentTime }); return st0.apply(this, arguments); };
  });
  if (query === '?day') await page.addInitScript(() => {   // Android said no to the mic and the camera
    navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));
  });
  await page.goto('https://farida.app/index.html' + (query || '?noears&nohear&day&nowarm'));
  return { page, errs };
}

// his voice into her ears: a voiced buzz with a little noise; silence = a faint hiss (16 kHz Float32)
const feed = (page, kind, ms) => page.evaluate(([kind, ms]) => {
  const n = Math.round(16 * ms), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = kind === 'speech' ? .22 * Math.sin(i * 2 * Math.PI * 180 / 16000) + .08 * Math.sin(i * 2 * Math.PI * 540 / 16000) + (Math.random() - .5) * .01 : (Math.random() - .5) * .002;
  Ears.push(x, 16000);
}, [kind, ms]);
async function silenceFor(page, ms) { for (let t = 0; t < ms; t += 100) { await feed(page, 'silence', 100); await page.waitForTimeout(100); } }
// her voice's sockets (her ears at Google have their own; no ready session waits here: ?nowarm, so one socket = one talk)
const ws = (page) => page.evaluate(() => window.__ws.voices().map((w) => ({ url: w.url, sent: w.sent.map((m) => Object.keys(m)[0] + (m.realtimeInput ? ':' + Object.keys(m.realtimeInput)[0] : '')) })));
// the voice of the talk that is on (or the last one)
const VOICE = '(Talk.S.live ? Talk.S.live.ws : window.__ws.talk())';
const sock = (page) => page.evaluate(`${VOICE}.sent`);
const toolCall = (page, id, name, args) => recv(page, { toolCall: { functionCalls: [{ id, name, args }] } });
const resps = async (page) => (await sock(page)).filter((m) => m.toolResponse).flatMap((m) => m.toolResponse.functionResponses);
/** what her ears at Google write down for his next turns */
const hears = (page, t) => page.evaluate((t) => { window.__live.heard = t; }, t);
/** what she was asked in writing on the talk's voice */
const told = (page) => page.evaluate(`window.__ws.told(${VOICE})`);

const fails = [];
let nChecks = 0;
const check = (ok, what) => { nChecks++; if (!ok) fails.push(what); };
// her voice: 100 ms of 24 kHz PCM16 as Gemini sends it
const chunk = (page) => page.evaluate(() => { const n = 2400, a = new Int16Array(n); for (let i = 0; i < n; i++) a[i] = Math.round(8000 * Math.sin(i * 2 * Math.PI * 220 / 24000));
  let bin = ''; const u = new Uint8Array(a.buffer); for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]);
  (Talk.S.live ? Talk.S.live.ws : window.__ws.talk()).recv({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: btoa(bin) } }] } } }); });
const recv = (page, m) => page.evaluate(([m]) => (Talk.S.live ? Talk.S.live.ws : window.__ws.talk()).recv(m), [m]);
const sys = async (page) => (await sock(page))[0].setup.systemInstruction.parts[0].text;
const say = async (page, ms) => { await silenceFor(page, 300); await feed(page, 'speech', ms || 900); await silenceFor(page, 900); };
// his turn is over and she was asked with its words, written for good (only her name said so far = a longer tail, 1.3 s)
async function askedHer(page) {
  for (let i = 0; i < 40; i++) {
    if (await page.evaluate(() => { const u = Talk.S.cur; return !!(u && u.asked && !Talk.S.turn && u.parts.every((j) => j.fin)); })) return true;
    await feed(page, 'silence', 100); await page.waitForTimeout(100);
  }
  return false;
}

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const nas = { conf: { key: KEY, voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 3 }, posts: [], out: [], hb: { t: Date.now() / 1000 }, said: 'الجو حلو النهارده والدنيا برد' };
  const { page, errs } = await open(b, nas);
  await page.waitForTimeout(1500);
  await page.evaluate(() => { Talk.S.idleMs = 2500; });

  // 1. the wake gate: a voice without her name is checked and goes nowhere; no session, her eyes don't wake up
  check(await page.evaluate(() => Talk.nameIn('يا فريدة') && Talk.nameIn('فريده تعالي') && Talk.nameIn('Farida, hi') && Talk.nameIn('يا فاريدة') && !Talk.nameIn('الفرد ده') && !Talk.nameIn('fried chicken')), 'her name in a transcript');
  await say(page, 900);
  check(nas.checks >= 1 && (await ws(page)).length === 0, 'speech without her name: checked, no session: ' + nas.checks + ' / ' + (await ws(page)).length);
  check(await page.evaluate(() => !Talk.awake && Talk.eyeMode() === 'idle'), 'still idle');
  // 2. her name → a session, eyes wide open (attentive), the prompt knows he called her
  nas.said = 'يا فريدة الساعة كام'; nas.thinkingRefused = true; nas.bodies = []; await hears(page, 'يا فريدة الساعة كام');
  const c0 = nas.checks;
  await say(page, 900); await page.waitForTimeout(400);
  check((await ws(page)).length === 1 && nas.checks > c0, 'her name opens one session');
  check(nas.bodies[0] === 'budget' && nas.bodies[1] === 'plain' && await page.evaluate(() => Talk.CHECK.plain[Talk.CHECK.models[0]] === true),
    'a model that refuses a thinking budget of 0: the same model again without it, remembered: ' + JSON.stringify(nas.bodies));
  nas.thinkingRefused = false;
  await page.waitForFunction(() => /الساعة كام/.test(window.__ws.told(Talk.S.live && Talk.S.live.ws)), null, { timeout: 8000 }).catch(() => {});
  check(/يا فريدة الساعة كام/.test(await told(page)), 'she is asked with his words, her name in them: ' + await told(page));
  check(await page.evaluate(() => Talk.awake && ['attentive', 'thinking'].includes(Face.state) && Face.expression !== 'asleep'), 'awake: her eyes open (attentive/thinking): ' + await page.evaluate(() => Face.state));
  // 3. thinking while she waits for Gemini, speaking while her voice plays; the chunks back to back on the clock
  await silenceFor(page, 1200);
  check(await page.evaluate(() => Talk.eyeMode() === 'thinking'), 'his turn sent → thinking: ' + await page.evaluate(() => Talk.eyeMode()));
  await page.evaluate(() => { window.__sched.length = 0; });
  for (let i = 0; i < 8; i++) await chunk(page);
  await page.waitForTimeout(250);
  const sts = await page.evaluate(() => window.__sched.slice());
  let gap = 0; for (let i = 1; i < sts.length; i++) gap = Math.max(gap, Math.abs(sts[i].when - (sts[i - 1].when + sts[i - 1].dur)));
  const cush = await page.evaluate(() => Talk.S.live && Talk.S.live.cushion);
  // (the audio clock moves on a little between the scheduling and the reading of it: .25 for the lead, the cushion itself ≥ .3)
  check(sts.length === 8 && gap < 1e-6 && cush >= .299 && sts[0].when - sts[0].now >= .25, 'her voice is scheduled gap-free after a 0.35 s cushion: ' + JSON.stringify({ n: sts.length, gap, lead: sts.length && sts[0].when - sts[0].now }));
  check(await page.evaluate(() => Talk.eyeMode() === 'speaking'), 'her voice plays → speaking');
  // her own voice in the mic doesn't cut her: a burst while she speaks isn't streamed unless held
  // (his sound goes to her ears at Google: nothing of it goes there, or to her voice)
  const sound = () => page.evaluate(() => window.__ws.flatMap((w) => w.sent).filter((m) => m.realtimeInput && (m.realtimeInput.audio || m.realtimeInput.activityStart) || m.clientContent).length);
  const sentA = await sound();
  await hears(page, '');   // her ears at Google write nothing for a sound that isn't words
  await feed(page, 'speech', 300); await page.waitForTimeout(100);
  check(await sound() === sentA && await page.evaluate(() => !Talk.S.streaming), 'a short burst while she speaks (her echo) is not sent');
  await recv(page, { serverContent: { outputTranscription: { text: 'الساعة خمسة' }, turnComplete: true } });
  // 4. ~9 s (here 2.5 s) of quiet after her last word: the session closes, she goes to sleep; a face or a sound doesn't wake her
  await silenceFor(page, 3600); await page.waitForFunction(() => Talk.state === 'idle' && Face.dozing, null, { timeout: 6000 }).catch(() => {});   // (2.5 s after her voice's end, by a clock of a second)
  const sl = await page.evaluate(() => ({ state: Talk.state, asleep: Talk.S.asleep, mode: Face.state, doze: Face.dozing, end: Talk.S.lastEnd, expr: Face.expression }));
  check(sl.state === 'idle' && sl.asleep && sl.mode === 'asleep' && sl.doze && sl.end === 'quiet', 'quiet → closed and asleep: ' + JSON.stringify(sl));
  await page.evaluate(() => Face.seen()); await page.waitForTimeout(1300);
  check(await page.evaluate(() => Face.dozing && Face.expression === 'asleep'), 'asleep: motion doesn\'t open her eyes: ' + await page.evaluate(() => Face.expression));
  // 5. the minutes counter: open time only, today, on her screen and in her heartbeat
  const mn = await page.evaluate(() => ({ ms: Talk.budget().openMs, txt: document.getElementById('mins').textContent }));
  check(mn.ms > 1500 && /^\d+دقيقةمن 90$/.test(mn.txt), 'the open minutes are counted: ' + JSON.stringify(mn));
  await page.evaluate(() => { const b = Talk.budget(); b.openMs = 12 * 60000; localStorage.setItem('talkBudget', JSON.stringify(b)); Talk.minutes(); });
  check(await page.evaluate(() => document.getElementById('mins').textContent === '12دقيقةمن 90' && Talk.hb().min === 12 && Talk.hb().of === '-'), '«١٢ دقيقة كلام» (24.22: no cap of ours)');
  check(await page.evaluate(() => { document.body.classList.add('face'); const o = getComputedStyle(document.getElementById('mins')).opacity; return o; }) !== null, 'mins element');
  const hbs = await page.evaluate(() => decodeURIComponent(window.faridaHb()));
  check(/fc=cam:\w+,/.test(hbs) && /mdl:/.test(hbs) && /sc:/.test(hbs) && /tk=wake:asleep,/.test(hbs) && /min:12,of:-,/.test(hbs) && /gq:-,/.test(hbs), 'her heartbeat carries the faces and the talk: ' + hbs);
  // 6. her name again → her eyes open; HIS goodbye, then her answer, and the talk ends and she sleeps (her own «مع
  // السلامة» alone never ends it)
  await hears(page, 'يا فريدة'); await page.evaluate(() => { Talk.S.idleMs = 8000; });   // (the quiet-close is step 4's)
  await say(page, 900); await page.waitForTimeout(500);
  check((await ws(page)).length === 2 && await page.evaluate(() => !Face.dozing && Talk.awake), 'her name wakes her (eyes open)');
  await askedHer(page);
  await chunk(page);
  await recv(page, { serverContent: { outputTranscription: { text: 'ماشي، مع السلامة' }, turnComplete: true } });
  await page.waitForTimeout(800);
  check(await page.evaluate(() => Talk.state === 'open'), 'her own «مع السلامة» doesn\'t end the talk: ' + await page.evaluate(() => Talk.state + ' ' + Talk.S.lastEnd));
  await hears(page, 'مع السلامة');
  await say(page, 900);
  await askedHer(page);
  await chunk(page);
  await recv(page, { serverContent: { outputTranscription: { text: 'مع السلامة' }, turnComplete: true } });
  await page.waitForTimeout(1800);
  check(await page.evaluate(() => Talk.state === 'idle' && Talk.S.lastEnd === 'goodbye' && Face.state === 'asleep'), 'his goodbye, her answer → closed, asleep: ' + await page.evaluate(() => Talk.S.lastEnd));
  await page.evaluate(() => { Talk.S.idleMs = 2500; });

  // 7. the fallback when the check can't run: a GATED Live session; what wasn't for her is never played, no tool runs
  nas.checkFail = true; nas.said = 'بنتكلم عادي';
  await say(page, 900); await page.waitForTimeout(400);
  check(await page.evaluate(() => Talk.S.checkOff > Date.now()), 'the check refused → the gated fallback');
  await hears(page, 'بنتكلم عادي');   // the gated session: what was said is written by her ears at Google, not asked of her
  await say(page, 900); await page.waitForTimeout(400);
  check((await ws(page)).length === 3 && /غير لما حد يناديكي باسمك/.test(await sys(page)) && await page.evaluate(() => Talk.S.gated && !Talk.awake), 'a gated session (her name in its prompt)');
  await page.evaluate(() => { window.__sched.length = 0; });
  await page.waitForFunction(() => /بنتكلم/.test(Talk.S.gateText), null, { timeout: 8000 }).catch(() => {});
  check(await page.evaluate(() => /بنتكلم/.test(Talk.S.gateText)) && !(await sock(page)).some((m) => m.clientContent), 'words without her name: heard, never asked of her');
  await chunk(page); await chunk(page);
  await page.evaluate(() => (Talk.S.live ? Talk.S.live.ws : window.__ws.talk()).recv({ toolCall: { functionCalls: [{ id: 'g1', name: 'show_screen', args: { name: 'clock' } }] } }));
  await recv(page, { serverContent: { turnComplete: true } });
  await page.waitForTimeout(2200);
  const g = await page.evaluate(() => ({ played: window.__sched.length, drops: Talk.S.drops, mode: FaridaUI.mode,
    resp: ((Talk.S.live ? Talk.S.live.ws : window.__ws.talk()).sent.find((m) => m.toolResponse) || {}).toolResponse }));
  check(g.played === 0 && g.drops === 1 && g.mode === 'face', 'not for her: nothing played, dropped, no screen: ' + JSON.stringify(g));
  check(g.resp && /محدش ناداكي/.test(JSON.stringify(g.resp)), 'a tool while not called is refused silently');
  await hears(page, 'يا فريدة'); await say(page, 900);
  await askedHer(page);   // awake now: she is asked with what he said
  check(/فريدة/.test(await told(page)), 'awake: she is asked with his words, her name in them');
  await chunk(page); await page.waitForTimeout(200);
  check(await page.evaluate(() => Talk.awake && !Talk.S.gated && window.__sched.length === 1), 'her name in the live transcript wakes her and her answer plays: ' + await page.evaluate(() => JSON.stringify({ a: Talk.awake, g: Talk.S.gated, n: window.__sched.length })));
  await page.evaluate(() => Talk.close('test'));
  nas.checkFail = false; await page.evaluate(() => { Talk.S.checkOff = 0; localStorage.removeItem('faridaSkip'); });   // build 23: the 404s skipped every model for today

  // 8. states at a glance: no internet / no key = grey and tired; offline beats asleep's colour. Google's address really
  // fails (she looks at it again by herself, and the flag alone would be undone)
  const noNet = (route) => route.abort();
  await page.route('https://generativelanguage.googleapis.com/**', noNet);
  await page.evaluate(() => { Talk.S.netDown = true; }); await page.waitForTimeout(2500);
  const off = await page.evaluate(() => ({ m: Talk.eyeMode(), s: Face.state, t: Face.tint, n: document.getElementById('note').textContent, h: Talk.health() }));
  check(off.m === 'offline' && off.s === 'offline' && off.t === 'grey' && /مفيش نت/.test(off.n), 'no internet → grey offline + its line: ' + JSON.stringify(off));
  await page.unroute('https://generativelanguage.googleapis.com/**', noNet);
  await page.waitForFunction(() => !Talk.S.netDown, null, { timeout: 20000 }).catch(() => {}); await page.waitForTimeout(1300);
  check(await page.evaluate(() => !Talk.S.netDown && Face.tint === '' && Face.state === 'asleep'), 'internet back (seen by herself) → asleep again, not grey');

  // 9. a double tap = silent at once (her session closed, no sound), a single tap doesn't end it, a double tap again does
  nas.said = 'فريدة';
  await say(page, 900); await page.waitForTimeout(500);
  const nw = (await ws(page)).length;
  check(await page.evaluate(() => Talk.state !== 'idle'), 'a talk is open before the double tap');
  await page.mouse.dblclick(640, 400); await page.waitForTimeout(900);
  const sh = await page.evaluate(() => ({ silent: Shush.silent, state: Talk.state, orange: Face.isSilent }));
  check(sh.silent && sh.state === 'idle' && sh.orange, 'double tap → silent, the talk closed: ' + JSON.stringify(sh));
  await page.waitForTimeout(1700);
  await page.mouse.click(640, 400); await page.waitForTimeout(600);
  check(await page.evaluate(() => Shush.silent) && (await ws(page)).length === nw, 'a single tap neither ends the silence nor opens a talk');
  await say(page, 900); await page.waitForTimeout(300);
  check((await ws(page)).length === nw, 'silent: her name opens nothing');
  await page.waitForTimeout(1000);
  await page.waitForTimeout(700); await page.mouse.dblclick(640, 400); await page.waitForTimeout(900);
  check(await page.evaluate(() => !Shush.silent && !Face.isSilent && Talk.state === 'idle') && (await ws(page)).length === nw, 'double tap again → talking allowed, no talk opened by it');

  // 10. «صوريني»: 3-2-1, a photo from the front camera, saved to the Gallery through the bridge (never the NAS)
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d'); x.fillStyle = '#3a7'; x.fillRect(0, 0, 640, 480);
    setInterval(() => { x.fillStyle = '#' + Math.floor(Math.random() * 0xfff).toString(16).padStart(3, '0'); x.fillRect(0, 0, 50, 50); }, 100);
    Senses.video.srcObject = c.captureStream(10); await Senses.video.play();
  });
  await say(page, 900); await silenceFor(page, 700);   // (his turn is over 0.9 s after his last word: her tools wait for that)
  for (let i = 0; i < 15 && await page.evaluate(() => !!Talk.S.turn || Talk.state !== 'open'); i++) await silenceFor(page, 200);   // (on a busy machine what is left of his word comes after her name was heard, as one more turn of his)
  const others = () => nas.posts.filter((x) => !/^farida\/(talk|mind|hear)$/.test(x.path)).length;
  const posts0 = others();
  await page.evaluate(() => { if (Talk.S.cur) Talk.S.cur.words = 'خدي صورة لينا'; });   // (build 149: her tool takes a photo only when his words asked for one)
  await page.evaluate(() => (Talk.S.live ? Talk.S.live.ws : window.__ws.talk()).recv({ toolCall: { functionCalls: [{ id: 'p1', name: 'take_photo', args: {} }] } }));
  await page.evaluate(() => { window.__fl = []; new MutationObserver(() => { const f = document.getElementById('flash'); if (f) window.__fl.push(f.className); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
    const g = HTMLCanvasElement.prototype.toDataURL; HTMLCanvasElement.prototype.toDataURL = function () { window.__fl.push('grab:' + ((document.getElementById('flash') || {}).className || '')); return g.apply(this, arguments); }; });
  await page.waitForTimeout(900);
  check(await page.evaluate(() => document.getElementById('countdown').classList.contains('on') && /[٣٢١]/.test(document.getElementById('countdown').textContent) && !!document.querySelector('#countdown svg .arc') && document.querySelector('#countdown b').className === 'pop' && getComputedStyle(document.getElementById('countdown')).position === 'fixed' && Math.abs(document.getElementById('countdown').getBoundingClientRect().left + document.getElementById('countdown').getBoundingClientRect().width / 2 - innerWidth / 2) < 4), 'the countdown is on her screen, in the middle (a ring and a number popping in; Dec 20-21 a stray CSS line had sent it to the corner)');
  await page.screenshot({ path: path.join(os.tmpdir(), 'cc-farida-countdown.png') });
  await page.waitForTimeout(3700);
  const fl = await page.evaluate(() => window.__fl.slice());
  check(fl.includes('grab:full') && fl.indexOf('full') < fl.indexOf('grab:full') && fl.includes('fade'), 'the whole screen white BEFORE and during the picture, then it fades: ' + JSON.stringify(fl.slice(0, 12)));
  const ph = await page.evaluate(() => ({ photos: window.__photos.slice(), last: Photo.last, resp: JSON.stringify(((Talk.S.live ? Talk.S.live.ws : window.__ws.talk()).sent.filter((m) => m.toolResponse).pop() || {}).toolResponse || {}) }));
  check(ph.photos.length === 1 && ph.photos[0] > 1000 && ph.last && /^ok/.test(ph.last.saved) && /اتحفظت/.test(ph.resp), 'the photo saved to the Gallery: ' + JSON.stringify(ph).slice(0, 300));
  check(others() === posts0 && !nas.posts.some((x) => /\/9j\//.test(JSON.stringify(x.body))), 'the photo never goes to the NAS');
  // Dec 22 (he said «لما تاخد صوره المفروض تطلع الصوره ف frame لمده ٣ ثواني»): the photo framed in the middle, ~3 s
  const shot = await page.evaluate(() => { const e = document.getElementById('shot'), i = e && e.querySelector('img'), r = i && i.getBoundingClientRect();
    return { cls: e && e.className, src: !!(i && /^data:image\/jpeg/.test(i.src)), w: r ? Math.round(r.width) : 0 }; });
  check(shot.cls === 'in' && shot.src && shot.w > 200, 'the photo shows framed on her screen: ' + JSON.stringify(shot));
  await page.screenshot({ path: path.join(os.tmpdir(), 'cc-farida-shot.png') });
  await page.waitForTimeout(4200);
  check(await page.evaluate(() => { const e = document.getElementById('shot'); return !e.className && !e.querySelector('img'); }), 'after ~3 s the framed photo goes');
  check(/^1\.1\.0\.1\.-$/.test(await page.evaluate(() => Photo.hb())), 'heartbeat ph: ' + await page.evaluate(() => Photo.hb()));
  // Dec 22 (he said «مش بتاخد صور مع انها بتقول انها انحفظت»): his «صوريني» takes the photo even if her model never calls the tool
  await page.evaluate(() => { Talk.S.photoAt = 0; (Talk.S.live ? Talk.S.live.ws : window.__ws.talk()).recv({ serverContent: { inputTranscription: { text: 'ممكن تصوريني' } } }); });
  await page.waitForTimeout(1300);   // (build 149: 0.7 s for a «لا» after it)
  check(await page.evaluate(() => Photo.busy && document.getElementById('countdown').classList.contains('on')), 'his words alone start the photo');
  await page.evaluate(() => (Talk.S.live ? Talk.S.live.ws : window.__ws.talk()).recv({ toolCall: { functionCalls: [{ id: 'p2', name: 'take_photo', args: {} }] } }));
  await page.waitForTimeout(5200);
  const ph2 = await page.evaluate(() => ({ n: window.__photos.length, resp: JSON.stringify(((Talk.S.live ? Talk.S.live.ws : window.__ws.talk()).sent.filter((m) => m.toolResponse).pop() || {}).toolResponse || {}) }));
  check(ph2.n === 2 && /اتحفظت/.test(ph2.resp), 'his words + her tool = ONE photo, and her tool hears it was saved: ' + JSON.stringify(ph2).slice(0, 200));
  await page.waitForTimeout(3500);
  await page.evaluate(() => Talk.close('test'));

  // 11. someone looks at her: her eyes follow the face's box (mirrored); a stranger → the small camera window; it goes after
  await page.evaluate(() => { Faces.S.state = 'on'; Face.mode('idle'); });
  await page.evaluate(() => Faces.inject([{ x: 40, y: 100, w: 160, h: 190, score: .95, clear: true }]));   // on the frame's left
  await page.waitForTimeout(150);
  const pr = await page.evaluate(() => ({ p: Face.person, peek: !!window.EyeMirror && EyeMirror.on, box: !document.getElementById('campeek') }));
  check(pr.p && pr.p.x > .3, 'her eyes go to the face (mirrored: frame left → her right): ' + JSON.stringify(pr.p));
  check(pr.peek && pr.box, 'trying to know someone: he shows inside her eyes (no camera window): ' + JSON.stringify(pr));
  await page.waitForTimeout(1700); await page.evaluate(() => Faces.inject([])); await page.waitForTimeout(3800);
  check(await page.evaluate(() => !EyeMirror.on), 'nobody for a few seconds: the reflection goes');

  fails.push(...errs);

  // 12. build 20 (Dec 20, «بنادي عليها مش بتسمع اسمها»: Google's free check was used up): her ears on the NAS
  // (farida/hear, faster-whisper) write each burst down first, no Gemini check, no tokens; at home by day what they hear is
  // kept for her memory (keep + who); a talk she was awake for goes to farida/talk (his words and hers); her personality
  // and the house from her memory are in her prompt; the NAS's ears down → Google's check meanwhile
  {
    const n2 = { conf: { key: KEY, voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 3 }, posts: [], out: [], hb: { t: Date.now() / 1000 }, said: 'كلام عادي', heard: 'الجو حلو النهارده', checks: 0,
      mind: { people: {}, house: ['في البيت قطة اسمها لولي'], self: ['بتحب الهزار الخفيف'], gone: [], at: Date.now() / 1000 } };
    const { page: p2, errs: e2 } = await open(b, n2, '?noears&day&nowarm');
    await p2.waitForTimeout(1500);
    await p2.evaluate(async () => { Talk.S.idleMs = 2500; await Mind.sync(); });
    // Dec 20 the listening-only fallback used all 40 sessions and her name opened nothing all day: an older build's count
    // was the fallback's, so her real talks start again from 0 (the fallback keeps its own count and cap)
    const mig = await p2.evaluate(() => {
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
      localStorage.setItem('talkBudget', JSON.stringify({ day, sessions: 40, audioMs: 0, openMs: 29 * 60000, checks: 83 }));
      const b = Talk.budget(); return { s: b.sessions, g: b.gated, why: Talk.hb().why, gses: Talk.hb().gses };
    });
    check(mig.s === 0 && mig.g === 0 && !/budget|talks/.test(mig.why) && mig.gses === 0, 'an older build\'s 40 sessions were the fallback\'s: her name can open a talk today; build 23: the used-up fallback starts again once: ' + JSON.stringify(mig));
    const fix = await p2.evaluate(() => {
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
      localStorage.setItem('talkBudget', JSON.stringify({ day, sessions: 2, gated: 40, audioMs: 0, openMs: 0, checks: 0, v: 2, gfix: 1 }));
      const a = Talk.budget().gated;
      localStorage.setItem('talkBudget', JSON.stringify({ day, sessions: 2, gated: 41, audioMs: 0, openMs: 0, checks: 0, v: 2 }));
      const b = Talk.budget(), c = Talk.budget();
      return { a, b: b.gated, fix: b.gfix, c: c.gated, s: b.sessions };
    });
    check(fix.a === 40 && fix.b === 0 && fix.fix === 1 && fix.c === 0 && fix.s === 2, 'the fallback\'s count starts again only once (gfix): ' + JSON.stringify(fix));
    // build 21 (he saw «خلّصنا دقايق الكلام» at 29 of 90 minutes): the screen says which one is over, minutes or talks
    const lim = await p2.evaluate(() => {
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date()), out = {};
      const put = (o) => localStorage.setItem('talkBudget', JSON.stringify(Object.assign({ day, sessions: 0, gated: 0, audioMs: 0, openMs: 0, checks: 0, v: 2 }, o)));
      const read = () => { Talk.mood(); return { why: Talk.why(), eyes: Talk.eyeMode(), note: document.getElementById('note').textContent }; };
      put({ sessions: 40, openMs: 29 * 60000 }); out.forty = read();
      put({ sessions: Talk.BUDGET.sessions, openMs: 29 * 60000 }); out.talks = read();
      put({ sessions: 3, openMs: 90 * 60000 }); out.mins = read();
      put({ sessions: 0, gated: 40, openMs: 29 * 60000 }); out.back = read();   // as the migration left it (a talk below makes it 1)
      localStorage.setItem('talkF224', '1');   // (Dec 21's one-off restart must not touch this)
      put({ sessions: 900, openMs: 300 * 60000 }); out.lots = read(); out.chip = document.getElementById('mins').textContent; out.m = Talk.minutes(); out.cap = Talk.CAP;
      put({ sessions: 0, gated: 40, openMs: 29 * 60000 });
      return out;
    });
    // 24.22: only Google's own refusal stops her voice, and what it was is kept for her heartbeat. A limit on one voice
    // moves to the next at once; she stops only when every voice refused
    const w0 = (await ws(p2)).length;
    await p2.evaluate(async () => {
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
      localStorage.setItem('talkBudget', JSON.stringify({ day, sessions: 899, gated: 0, audioMs: 0, openMs: 300 * 60000, checks: 0, v: 2, gfix: 1 }));
      window.__wsMode = 'ok'; await Talk.open(null, null, 'tap');
      window.__wsMode = 'daily'; Talk.S.live.ws.shut(1011, 'Quota exceeded for metric: requests per day');
    });
    await p2.waitForFunction(() => Talk.why() === 'day', null, { timeout: 8000 }).catch(() => {});
    const ref = await p2.evaluate(() => ({ gq: Talk.gqGet(), why: Talk.why(), hb: Talk.hb().gq || '', left: Talk.voices().length, all: Talk.S.models.length, st: Talk.state }));
    ref.tried = (await ws(p2)).length - w0;
    await p2.evaluate(() => { window.__wsMode = 'ok'; Talk.S.offUntil = 0; Talk.S.offWhy = ''; Talk.S.aside = {}; localStorage.removeItem('faridaAside'); localStorage.removeItem('faridaGQ');
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
      localStorage.setItem('talkBudget', JSON.stringify({ day, sessions: 0, gated: 40, audioMs: 0, openMs: 29 * 60000, checks: 0, v: 2, gfix: 1 }));
      window.__ws.length = 0; });
    await p2.waitForTimeout(1200);
    check(lim.cap === false && lim.forty.why === '' && lim.talks.why === '' && lim.mins.why === '' && lim.lots.why === '' && lim.lots.eyes !== 'quota'
      && lim.back.why === '' && lim.back.eyes !== 'quota' && /^\d+دقيقةمن 90$/.test(lim.chip) && lim.m.of === null,
      '24.22: no cap of ours: 900 talks and 300 minutes still talk, the chip shows the minutes alone: ' + JSON.stringify(lim));
    check(ref.gq && ref.gq.min === 300 && ref.gq.ses === 900 && ref.gq.code === 1011 && ref.gq.d === 1 && /^\d{4}$/.test(ref.gq.at) && /^300\./.test(ref.hb) && ref.why === 'day' && ref.st === 'idle' &&
      ref.tried === ref.all && ref.left === 0, "24.22: Google's own refusal (of every voice) stops her and is kept (minutes, talks, code, time): " + JSON.stringify(ref));
    const g0 = await p2.evaluate(() => Talk.budget().gated);
    await say(p2, 900); await p2.waitForTimeout(400);
    const h1 = n2.hears || [], hb1 = h1[0] || {};
    check(h1.length >= 1 && n2.checks === 0 && (await ws(p2)).length === 0, 'a voice without her name: written down by the NAS, no Google check, no talk: ' + JSON.stringify({ hears: h1.length, checks: n2.checks }));
    check(hb1.hot === 'فريدة' && typeof hb1.pcm === 'string' && hb1.pcm.length > 20000 && hb1.keep === true && Array.isArray(hb1.who),
      'the burst as 16 kHz PCM, her name as the hot word, kept for her memory at home by day: ' + JSON.stringify({ hot: hb1.hot, n: (hb1.pcm || '').length, keep: hb1.keep, who: hb1.who }));
    n2.heard = 'يا فريدة الساعة كام'; await hears(p2, 'يا فريدة الساعة كام');
    await say(p2, 900); await p2.waitForTimeout(500);
    check((await ws(p2)).length === 1 && n2.checks === 0 && await p2.evaluate(() => Talk.awake), 'her name written down on the NAS → a talk, still no Google check: ' + JSON.stringify({ ws: (await ws(p2)).length, checks: n2.checks }));
    check(await p2.evaluate((g0) => Talk.budget().sessions === 1 && Talk.budget().gated === g0, g0), 'a talk by her name counts as a real talk, not the fallback\'s');
    const sys2 = await sys(p2);
    check(/الهزار الخفيف/.test(sys2) && /لولي/.test(sys2), 'her personality and the house from her memory are in her prompt');
    await askedHer(p2);   // his words come written by her ears at Google
    await chunk(p2);
    await recv(p2, { serverContent: { outputTranscription: { text: 'الساعة' } } });
    await recv(p2, { serverContent: { outputTranscription: { text: ' خمسة ونص' }, turnComplete: true } });
    await p2.waitForTimeout(200);
    await p2.evaluate(() => Talk.close('test')); await p2.waitForTimeout(600);
    const tk = (n2.talks || []).filter((x) => x.path === 'farida/talk' && x.body.lines.length).map((x) => x.body);   // (Dec 23: a talk with no word at all is told too, its times only)
    check(tk.length === 1 && tk[0].place === 'home' && JSON.stringify(tk[0].lines) === JSON.stringify([{ r: 'he', t: 'يا فريدة الساعة كام' }, { r: 'she', t: 'الساعة خمسة ونص' }]),
      'the talk she was awake for goes to her memory on the NAS: ' + JSON.stringify(tk).slice(0, 300));
    n2.hearDown = true; n2.said = 'كلام عادي';
    await p2.waitForTimeout(6500);   // one check per 6 s with nobody in front of her
    await say(p2, 900); await p2.waitForTimeout(600);
    const hd1 = await p2.evaluate(() => ({ hear: Talk.hb().hear, off: Talk.EARS.offUntil }));
    check(n2.checks === 0 && /\/1$/.test(hd1.hear) && !hd1.off, 'build 23: one «ears down» (503) is not enough to turn her ears off: ' + JSON.stringify(hd1));
    await p2.waitForTimeout(6500);
    await say(p2, 900); await p2.waitForTimeout(600);
    const hd = await p2.evaluate(() => ({ hear: Talk.hb().hear, off: Math.round((Talk.EARS.offUntil - Date.now()) / 1000), gate: Talk.hb().gate }));
    check(n2.checks >= 1 && /\/2off$/.test(hd.hear) && hd.off > 50 && hd.off <= 60 && hd.gate === 'google', 'the NAS\'s ears down twice in a row: off a minute, Google\'s check takes that window, her heartbeat says so: ' + JSON.stringify({ checks: n2.checks, hd }));
    fails.push(...e2);
    await p2.close();
  }

  // 13. build 23 (Dec 20, «بنادي عليها مش بتسمع»): never deaf, faster. Her ears on the NAS answer hear v2 ({v, text, raw,
  // name, ms, q, stale}); the burst's first window goes after ~2 s while he still talks; one farida/hear at a time, the next
  // after the last ANSWER; mu-law once the NAS showed v2; a slow / unreachable / down NAS never makes her deaf by itself;
  // Google's models skipped by the day (404, a 400 twice); deaf = her face says so; she hears while backing off
  {
    const n3 = { conf: { key: KEY, voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 3, hear: { v: 2 } }, posts: [], out: [], hb: { t: Date.now() / 1000 }, said: 'كلام عادي', checks: 0 };
    // (name: true with sure: true = her ears heard it without being told which name to expect; else she waits for a second hearing)
    const answer = (o) => Object.assign({ v: 2, text: '', raw: '', name: false, sure: !!(o && o.name), ms: 300, q: 0, stale: false }, o);
    n3.hearFn = () => ({ ms: 1500, body: answer({ text: 'بنتكلم عن الشغل', raw: 'بنتكلم عن الشغل' }) });
    const { page: p3, errs: e3 } = await open(b, n3, '?noears&day&nowarm');
    await p3.waitForTimeout(1500);
    await p3.evaluate(() => {
      Talk.S.idleMs = 2500;
      window.__fo = [];   // her face's new calls (face.js may not have them yet: talk.js asks with typeof)
      ['perk', 'heard', 'deaf'].forEach((f) => { const o = Face[f]; Face[f] = function (a) { window.__fo.push(f + ':' + (a === undefined ? '' : a) + ':ws' + window.__ws.voices().length); return typeof o === 'function' ? o.apply(Face, arguments) : undefined; }; });
      window.__pol = []; window.__deny = false;   // what the policy is asked (office.js: one token per burst)
      FaridaPlug.policy('namecheck', (i) => { window.__pol.push(JSON.parse(JSON.stringify(i))); return !window.__deny; });
    });
    const talkFor = async (page, ms) => { for (let t = 0; t < ms; t += 100) { await feed(page, 'speech', 100); await page.waitForTimeout(100); } };
    const fo = () => p3.evaluate(() => window.__fo.splice(0));
    // the names her ears may write: «يا» + ف-ر-د counts, a bare فرد / أفراد / فردة doesn't
    const nm = await p3.evaluate(() => ({
      yes: ['يا فردة', 'يافريده', 'يا فارده', 'يا فريدة', 'فريده', 'ya freda', 'Ya Fareeda', 'farida'].filter((t) => !Talk.nameIn(t)),
      no: ['فرد', 'أفراد', 'فردة', 'كل فرد في البيت', 'الفرد ده', 'هدية فردة', 'fried chicken'].filter((t) => Talk.nameIn(t)),
      near: Talk.nearMiss('كل فرد في البيت') && Talk.nearMiss('فردة') && !Talk.nearMiss('الجو حلو') }));
    check(!nm.yes.length && !nm.no.length && nm.near, 'her name written short or bent after «يا» counts, bare words don\'t: ' + JSON.stringify(nm));
    // mu-law: the known codes
    const mu = await p3.evaluate(() => Array.from(Talk.ulaw(Int16Array.from([0, 32767, -32768, 1000, -1000]))));
    check(mu[0] === 0xff && mu[1] === 0x80 && mu[2] === 0x00 && mu[3] !== mu[4] && (mu[3] ^ mu[4]) === 0x80, 'G.711 mu-law: 0 → 0xFF, 32767 → 0x80, -32768 → 0x00: ' + JSON.stringify(mu));

    // a: a long burst: the first window after ~2 s while he still talks; one request in flight; the next after the answer
    await silenceFor(p3, 400);
    const t0 = Date.now();
    await talkFor(p3, 7000);
    const tEnd = Date.now();
    await silenceFor(p3, 900); await p3.waitForTimeout(2500);
    const at = n3.hearAt || [], first = at[0] || {}, gaps = [];
    for (let i = 1; i < at.length; i++) gaps.push(at[i].start - at[i - 1].end);
    check(at.length >= 2 && first.start - t0 >= 900 && first.start - t0 <= 3000 && first.start < tEnd - 2000, 'the first window goes ~2 s into the burst, while he still talks: ' + JSON.stringify({ first: first.start - t0, n: at.length, talk: tEnd - t0 }));
    check(n3.maxIn === 1 && gaps.every((g) => g >= 300), 'one farida/hear at a time, the next only after the last answer: ' + JSON.stringify({ maxIn: n3.maxIn, gaps }));
    const hb0 = (n3.hears || [])[0] || {};
    check(typeof hb0.ulaw === 'string' && hb0.fmt === 'ulaw' && !hb0.pcm && hb0.ulaw.length > 25000 && hb0.ulaw.length < 90000 && hb0.wait === await p3.evaluate(() => Talk.CHECK.hearMs) && hb0.hot === 'فريدة',
      'the NAS showed hear v2: mu-law (half of pcm16), the real wait: ' + JSON.stringify({ fmt: hb0.fmt, n: (hb0.ulaw || '').length, wait: hb0.wait, pcm: !!hb0.pcm }));
    const pf = await fo();
    check(pf.some((x) => /^perk:true/.test(x)) && pf.some((x) => /^perk:false/.test(x)) && (await ws(p3)).length === 0, 'a voice right at her: her ears perk up while it\'s checked, down again on «not her»: ' + JSON.stringify(pf));
    const pol1 = await p3.evaluate(() => window.__pol.splice(0));
    const ids = [...new Set(pol1.map((x) => x.burst))];
    check(pol1.length >= 2 && ids.length === 1 && pol1[0].first === true && pol1.slice(1).every((x) => x.first === false) && pol1.every((x) => x.gated === false && typeof x.near === 'boolean'),
      'the policy is asked for each window: the burst\'s id, its first window takes the token: ' + JSON.stringify(pol1));
    const hbk = await p3.evaluate(() => Talk.hb());
    check(['pol', 'qd', 'eto', 'eer', 'emx', 'pup', 'vf', 'sil', 'nm'].every((k) => k in hbk && /^[A-Za-z0-9._\/-]{1,24}$/.test(String(hbk[k]))) && hbk.hf === 'u' && typeof hbk.vf === 'number' && hbk.vf < 0 && hbk.sil === 0 && hbk.gate === 'ears' && hbk.emx >= 1400,
      'her heartbeat: the new keys, short plain values: ' + JSON.stringify(hbk));

    // b: what her ears answer: a stale one opens nothing; «يا فرده» in raw, or name: true, opens a talk; her face says she heard first
    n3.hearFn = () => ({ body: answer({ stale: true }) });
    const qd0 = await p3.evaluate(() => Talk.Q.qd);
    await say(p3, 900); await p3.waitForTimeout(500);
    check((await ws(p3)).length === 0 && await p3.evaluate((q) => Talk.Q.qd > q, qd0), 'a stale answer opens nothing (counted as dropped)');
    n3.hearFn = () => ({ body: answer({ text: 'كل فرد في البيت', raw: 'كل فرد في البيت' }) });
    const nm0 = await p3.evaluate(() => Talk.S.nm);
    await say(p3, 900); await p3.waitForTimeout(500);
    check((await ws(p3)).length === 0 && await p3.evaluate((x) => Talk.S.nm === x + 1 && Talk.hb().nm === x + 1, nm0), 'a ف-ر-د word that isn\'t her name: no talk, counted (nm)');
    await fo();
    // build 22: raw «فريدة» with name: false (a babble clip) wakes nothing: only the NAS's verdict does (v >= 2)
    n3.hearFn = () => ({ body: answer({ text: '', raw: 'فريدة', name: false }) });
    await say(p3, 900); await p3.waitForTimeout(600);
    check((await ws(p3)).length === 0 && !(await p3.evaluate(() => Talk.awake)), 'raw «فريدة» but name: false (the NAS\'s guards said no): no talk');
    await fo();
    n3.hearFn = () => ({ body: answer({ text: 'تعالي هنا', raw: 'يا فرده تعالي هنا', name: true }) });
    await say(p3, 900); await p3.waitForTimeout(600);
    const f1 = await fo();
    check((await ws(p3)).length === 1 && await p3.evaluate(() => Talk.awake) && f1.includes('heard::ws0') && f1.indexOf('heard::ws0') > f1.findIndex((x) => /^perk:true/.test(x)),
      'the NAS says it is her name («يا فرده»): her face says she heard BEFORE the session opens, then a talk: ' + JSON.stringify(f1));
    await p3.evaluate(() => Talk.close('test')); await p3.waitForTimeout(300);
    n3.hearFn = () => ({ body: answer({ text: '', raw: '', name: true }) });
    await say(p3, 900); await p3.waitForTimeout(600);
    check((await ws(p3)).length === 2, 'the NAS says name: true: a talk');
    await p3.evaluate(() => Talk.close('test')); await p3.waitForTimeout(300);
    // build 22.1: today's minutes used up: her ears still check, her name = «heard» eyes + the line, no talk, counted (oq)
    await fo();
    const bq = await p3.evaluate(() => { const b = Talk.budget(); const keep = JSON.stringify(b); b.openMs = 91 * 60000; localStorage.setItem('talkBudget', JSON.stringify(b)); Talk.S.offUntil = Talk.nextReset(); Talk.S.offWhy = 'day'; return keep; });   // 24.22: no cap of ours: Google's own daily refusal
    const nq = n3.hears.length;
    await say(p3, 900); await p3.waitForTimeout(700);
    const oq = await p3.evaluate(() => ({ oq: Talk.S.oq, hb: Talk.hb().oq, note: document.getElementById('note').textContent, eyes: Talk.eyeMode() }));
    const fq = await fo();
    check(n3.hears.length > nq && (await ws(p3)).length === 2 && oq.oq === 1 && oq.hb === 1 && oq.eyes === 'quota' && fq.some((x) => /^heard/.test(x)),
      'Google refused for the day: her name is still heard (heard eyes), no voice talk, counted: ' + JSON.stringify({ oq, fq }));
    // 22.5 (Dec 21, «لو الصوت بايظ تكتبلي الكلام تحت»): she answers in writing: his words after her name go to a text model,
    // her lines show under her eyes and go; he goes on without her name; a tool works; no line is left behind
    await p3.waitForTimeout(400);
    const wN = (n3.writes || []).length;
    check(wN >= 1 && n3.writes[wN - 1].contents[0].role === 'user' && /صوتك مش شغال/.test(n3.writes[wN - 1].systemInstruction.parts[0].text), '22.5: minutes used: her name → a written talk (a text model, not Live): ' + wN);
    await p3.evaluate(() => { const ws0 = document.getElementById('note'); ws0.__seen = []; new MutationObserver(() => ws0.__seen.push(ws0.textContent)).observe(ws0, { childList: true, characterData: true, subtree: true }); });
    n3.writeFn = (b) => { const last = b.contents[b.contents.length - 1]; if (last.parts[0].functionResponse) return [{ text: 'الأوضة نورت.' }];
      return [{ text: 'الجو حلو النهارده. عايز حاجة تانية؟' }]; };
    n3.hearFn = () => ({ body: answer({ text: 'الجو عامل ايه النهارده', raw: 'الجو عامل ايه النهارده', name: false }) });
    await say(p3, 900); await p3.waitForTimeout(1500);
    const wr1 = await p3.evaluate(() => ({ seen: document.getElementById('note').__seen.slice(), say: document.getElementById('note').classList.contains('say'), hb: Talk.hb().wr, ws: window.__ws.voices().length }));
    check((n3.writes || []).length === wN + 1 && wr1.seen.includes('الجو حلو النهارده.') && wr1.ws === 2, '22.5: his words without her name go on in writing, her line shows: ' + JSON.stringify(wr1));
    n3.writeFn = (b) => { const last = b.contents[b.contents.length - 1]; if (last.parts[0].functionResponse) return [{ text: 'خلاص.' }];
      return [{ functionCall: { name: 'house_status', args: {} } }]; };
    await say(p3, 900); await p3.waitForTimeout(2500);
    const wl = n3.writes[n3.writes.length - 1].contents;
    check(wl[wl.length - 1].parts[0].functionResponse && wl[wl.length - 1].parts[0].functionResponse.name === 'house_status', '22.5: a tool in writing: called and its answer sent back');
    await p3.waitForTimeout(12000);
    const wr2 = await p3.evaluate(() => ({ note: document.getElementById('note').textContent, on: document.getElementById('note').classList.contains('on'), sh: Talk.WR.showing }));
    check(!wr2.on && !wr2.note && !wr2.sh, '22.5: her written lines go, nothing stuck under her eyes: ' + JSON.stringify(wr2));
    n3.writeFn = null; await p3.evaluate(() => { Talk.WR.at = 0; });
    await p3.evaluate((k) => { localStorage.setItem('talkBudget', k); Talk.S.offUntil = 0; Talk.S.offWhy = ''; }, bq); await p3.waitForTimeout(1200);
    // build 22.1: an «unsure» answer with her name in the raw words: nobody in front → nothing; a face in front → a talk (nu)
    n3.hearFn = () => ({ body: answer({ text: '', raw: 'يا فريدة', name: false, why: 'unsure' }) });
    await p3.evaluate(() => { window.__ear = { near: Ears.near, rawDb: Ears.rawDb, rawFloor: Ears.rawFloor }; Ears.near = () => false; Ears.rawDb = () => -40; Ears.rawFloor = -60; });   // a voice from across the room
    await say(p3, 900); await p3.waitForTimeout(700);
    const nu0 = await p3.evaluate(() => ({ nu: Talk.S.nu, here: Faces.here, st: Talk.state, log: Talk.S.logs.slice(-4) }));
    check((await ws(p3)).length === 2 && nu0.nu === 0, 'an «unsure» «يا فريدة» with nobody in front (the TV): no talk: ' + JSON.stringify(nu0) + ' ws ' + (await ws(p3)).length);
    await p3.evaluate(() => { Faces.S.state = 'on'; Faces.inject([{ x: 200, y: 100, w: 160, h: 190, score: .95, clear: true }]); });
    await p3.waitForTimeout(300);
    await say(p3, 900); await p3.waitForTimeout(700);
    // 22.5 (Dec 21 at work: office chatter woke her 3 times with him in front): an «unsure» name from the NAS's v2 ears
    // never wakes her, a face or not (the NAS hears it again itself and says name: true when it was really said)
    check((await ws(p3)).length === 2 && await p3.evaluate(() => Talk.S.nu === 0), '22.5: an «unsure» «يا فريدة» with a face in front: still no talk');
    n3.hearFn = () => ({ body: answer({ text: 'يا فريدة', raw: 'يا فريدة', name: true }) });
    await say(p3, 900); await p3.waitForTimeout(700);
    check((await ws(p3)).length === 3, 'her name (the NAS sure): a talk');
    // 22.3: the minutes count only real talk: an open talk where nobody speaks doesn't spend them (openAll does)
    const m0 = await p3.evaluate(() => { const b = Talk.budget(); return { o: b.openMs, a: b.openAll || 0 }; });
    await p3.evaluate(() => { Talk.S.idleMs = 60000; Talk.S.noReplyMs = 60000; }); await silenceFor(p3, 1500);
    const m0b = await p3.evaluate(() => { const b = Talk.budget(); return { o: b.openMs, a: b.openAll || 0 }; });
    await silenceFor(p3, 3500);
    const m1 = await p3.evaluate(() => { const b = Talk.budget(); return { o: b.openMs, a: b.openAll || 0, st: Talk.state, sw: Talk.hb().sw, why: { str: Talk.S.streaming, sp: Talk.S.live && Talk.S.live.speaking, rem: Talk.S.live && Talk.S.live.remainingMs, ai: Date.now() - Talk.S.aiAt, ls: Date.now() - Ears.lastSpeech } }; });
    check(m1.st === 'open' && m1.o - m0b.o < 1200 && m1.a - m0b.a >= 2500 && /^n\d+\.t\d+\.g\d+\.o\d+\.h\d+$/.test(m1.sw), '22.3: 3.5 s open in silence: the minutes barely move, the open time does; sw says why talks opened: ' + JSON.stringify({ m0, m0b, m1 }));
    await p3.evaluate(() => { Talk.S.idleMs = 2500; });
    await p3.evaluate(() => { Talk.close('test'); Faces.inject([]); Object.assign(Ears, window.__ear); }); await p3.waitForTimeout(400);
    // 22.4 (Dec 21: «انا كنت نايم، ازاي اتكلمت و انا نايم ٧٨ دقيقه»): nobody seen for 10 min → her request says strict
    await p3.evaluate(() => { if (window.Senses) Senses.seenAt = -1e9; });
    n3.hearFn = () => ({ body: answer({ text: 'لا' }) });
    await say(p3, 900); await p3.waitForTimeout(500);
    const st0 = n3.hears[n3.hears.length - 1];
    check(st0.strict === true, '22.4: nobody seen lately: the NAS is asked to hear her name again without the hot word (strict): ' + st0.strict);
    await p3.evaluate(() => { Faces.S.state = 'on'; Faces.inject([{ x: 200, y: 100, w: 160, h: 190, score: .95, clear: true }]); }); await p3.waitForTimeout(300);
    await say(p3, 900); await p3.waitForTimeout(500);
    check(n3.hears[n3.hears.length - 1].strict === false, '22.4: a face in front: not strict');
    await p3.evaluate(() => { Faces.inject([]); if (window.Senses) Senses.seenAt = -1e9; }); await p3.waitForTimeout(300);
    // 22.4: her name with nobody answering: she says her «أيوه؟», nothing more from him: closed 10 s after her word with nobody
    // seen (15 s with a face), nothing counted, counted as nr
    n3.hearFn = () => ({ body: answer({ text: 'يا فريدة', raw: 'يا فريدة', name: true }) });
    await p3.evaluate(() => { Talk.S.idleMs = 15000; window.__live.auto = true; window.__live.wait = 400; window.__live.said = 'أيوه؟';   /* (her answer comes after his words are written, as Google's does) */ Faces.inject([]); if (window.Senses) Senses.seenAt = -1e9; });
    const r0 = await p3.evaluate(() => ({ o: Talk.budget().openMs, nr: Talk.S.nr }));
    const wsA = (await ws(p3)).length;
    await say(p3, 900); await p3.waitForTimeout(400);
    const opened = (await ws(p3)).length === wsA + 1;
    await p3.waitForFunction(() => Talk.S.cur && Talk.S.cur.words, null, { timeout: 5000 }).catch(() => {}); await hears(p3, '');   // (her kept «أيوه؟» comes at once since build 91: what is left of his word then is a turn of its own, and it holds no words)
    await askedHer(p3);
    await p3.waitForFunction(() => Talk.S.herDoneAt > 0, null, { timeout: 8000 }).catch(() => {});
    const said0 = Date.now(); await hears(p3, '');
    await feed(p3, 'speech', 1200);   // a fan's hum the VAD takes for speech: it neither keeps her open nor counts
    for (let i = 0; i < 155 && await p3.evaluate(() => Talk.state !== 'idle'); i++) await silenceFor(p3, 100);   // (a microphone never stops: his turn ends by the quiet that comes after it)
    const r1 = await p3.evaluate(() => ({ o: Talk.budget().openMs, nr: Talk.S.nr, st: Talk.state, end: Talk.S.lastEnd, hb: Talk.hb().nr }));
    r1.after = Date.now() - said0;
    check(opened && r1.st === 'idle' && r1.end === 'no reply' && r1.after < 15000 /* 10 s after her hello is over: the hum came over it, so she stopped, saw that it was nobody, and finished it */ && r1.o === r0.o && r1.nr === r0.nr + 1 && r1.hb === r1.nr,
      '22.4: a wake nobody answers: closed, 0 counted: ' + JSON.stringify({ opened, r0, r1 }));
    await p3.evaluate(() => { window.__live.auto = false; Talk.S.idleMs = 60000; }); await hears(p3, 'يا فريدة');
    // 22.4: three unanswered in the hour, nobody in front: her name opens nothing more (wc) until a face
    await p3.evaluate(() => { Talk.S.nrAt = [Date.now() - 1000, Date.now() - 2000, Date.now() - 3000]; });
    const wsB = (await ws(p3)).length, wc0 = await p3.evaluate(() => Talk.S.wc);
    await say(p3, 900); await p3.waitForTimeout(600);
    const wc1 = await p3.evaluate(() => ({ wc: Talk.S.wc, hb: Talk.hb().wc, st: Talk.state }));
    check((await ws(p3)).length === wsB && wc1.wc === wc0 + 1 && wc1.hb === wc1.wc && wc1.st === 'idle', '22.4: 3 unanswered this hour: her name opens nothing: ' + JSON.stringify(wc1));
    await p3.evaluate(() => { Faces.S.state = 'on'; Faces.inject([{ x: 200, y: 100, w: 160, h: 190, score: .95, clear: true }]); }); await p3.waitForTimeout(300);
    await p3.evaluate(() => { window.__live.auto = true; });   // (she answers from here: the next check is a real talk)
    await say(p3, 900); await p3.waitForTimeout(500);
    check((await ws(p3)).length === wsB + 1 && await p3.evaluate(() => Talk.S.nrAt.length === 0), '22.4: a face in front: her name is trusted again');
    // 22.4: he answers her: the talk is real, his words count
    await askedHer(p3);
    await p3.waitForFunction(() => Talk.S.herDoneAt > 0 && !Talk.S.live.speaking && !(Talk.S.live.remainingMs > 0), null, { timeout: 8000 }).catch(() => {});
    await hears(p3, 'الجو عامل ايه النهارده'); await say(p3, 900); await askedHer(p3); await p3.waitForTimeout(600);
    const rr0 = await p3.evaluate(() => ({ real: Talk.S.real, o: Talk.budget().openMs }));
    await feed(p3, 'speech', 2000); await p3.waitForTimeout(1300);
    const rr1 = await p3.evaluate(() => Talk.budget().openMs);
    check(rr0.real && rr1 - rr0.o >= 800, '22.4: he answered her: a real talk, his words count: ' + JSON.stringify({ rr0, rr1 }));
    await p3.evaluate(() => { window.__live.auto = false; }); await hears(p3, 'يا فريدة');
    await p3.evaluate(() => { Talk.close('test'); Faces.inject([]); Talk.S.idleMs = 2500; Talk.S.noReplyMs = 7000; }); await silenceFor(p3, 3000);
    // 22.5 (Dec 21, «لما ادوس علي زرار الباور و اقفل الشاشه المفروض تنام لحد مافتح الشاشه تاني»): his power press = asleep
    n3.hearFn = () => ({ body: answer({ text: 'يا فريدة', raw: 'يا فريدة', name: true }) });
    await say(p3, 900); await p3.waitForTimeout(500);
    const so0 = await p3.evaluate(() => Talk.state);
    await p3.evaluate(() => window.onScreen(0)); await p3.waitForTimeout(300);
    const so1 = await p3.evaluate(() => ({ st: Talk.state, end: Talk.S.lastEnd, off: Talk.hb().off, fr: window.Senses ? Senses.frames : -1 }));
    const hOff = n3.hears.length, wOff = (await ws(p3)).length;
    await say(p3, 900); await p3.waitForTimeout(900);
    const so2 = await p3.evaluate(async () => ({ st: Talk.state, fr: window.Senses ? Senses.frames : -1, opened: await Talk.open(null, null, 'tap') }));
    await p3.waitForTimeout(300);
    check(so0 !== 'idle' && so1.st === 'idle' && so1.end === 'screen off' && so1.off === 1 && n3.hears.length === hOff && (await ws(p3)).length === wOff && so2.st === 'idle' && so2.opened === false && so2.fr === so1.fr,
      '22.5: screen off: the talk ends, nothing heard, sent, seen or opened: ' + JSON.stringify({ so0, so1, so2, sent: n3.hears.length - hOff }));
    await p3.evaluate(() => window.onScreen(1)); await silenceFor(p3, 600);
    await say(p3, 900); await p3.waitForTimeout(600);
    check(n3.hears.length > hOff && await p3.evaluate(() => Talk.hb().off === 0 && Talk.hb().offn === 1), '22.5: screen on: she hears again');
    await p3.evaluate(() => { if (Talk.S.live) Talk.close('test'); }); await silenceFor(p3, 3000);
    // an older NAS (no v in its answer) after mu-law: pcm16 from then on
    n3.hearFn = () => ({ body: { text: 'كلام', ms: 120 } });
    await say(p3, 900); await p3.waitForTimeout(500);
    await say(p3, 900); await p3.waitForTimeout(500);
    const hv = (n3.hears || []).slice(-2);
    check(hv[0].fmt === 'ulaw' && typeof hv[1].pcm === 'string' && !hv[1].ulaw && await p3.evaluate(() => Talk.hb().hf === 'p'), 'an answer without v after mu-law: back to pcm16: ' + JSON.stringify(hv.map((x) => x.fmt || 'pcm')) + ' ' + n3.hears.length + ' ' + JSON.stringify(await p3.evaluate(() => ({ st: Talk.state, logs: Talk.S.logs.slice(-8) }))));

    // c: no answer in time (-1) while the NAS answered a moment ago = busy, not deaf: the same window once more
    let n0 = n3.hears.length;
    n3.hearFn = (body, n) => (n === n0 + 1 ? { code: -1 } : { body: answer({ text: 'لا' }) });
    await say(p3, 900); await p3.waitForTimeout(900);
    const to1 = await p3.evaluate(() => ({ eto: Talk.hb().eto, off: Talk.EARS.offUntil, h: Talk.health(), gate: Talk.hb().gate }));
    check(n3.hears.length === n0 + 2 && n3.hears[n0].pcm === n3.hears[n0 + 1].pcm && to1.eto >= 1 && !to1.off && to1.h !== 'deaf' && to1.gate === 'ears',
      'a slow NAS that answered lately: busy, never deaf, the same window once more: ' + JSON.stringify({ n: n3.hears.length - n0, to1 }));
    // never reached (0): once more a second later
    n0 = n3.hears.length;
    n3.hearFn = (body, n) => (n === n0 + 1 ? { code: 0 } : { body: answer({ text: 'لا' }) });
    await say(p3, 900); await p3.waitForTimeout(1800);
    const ha = n3.hearAt.slice(-2);
    check(n3.hears.length === n0 + 2 && ha[1].start - ha[0].end >= 900 && await p3.evaluate(() => !Talk.EARS.offUntil && Talk.hb().eer >= 1), 'the NAS not reached once: the same window again a second later, ears stay on: ' + JSON.stringify({ n: n3.hears.length - n0, gap: ha[1].start - ha[0].end }));
    // a window that waited too long is dropped (qd), never sent late
    await p3.evaluate(() => { Talk.CHECK.maxAgeMs = 1500; });
    n3.hearFn = () => ({ ms: 6000, body: answer({ text: 'لا' }) });
    const qd1 = await p3.evaluate(() => Talk.Q.qd); n0 = n3.hears.length;
    await silenceFor(p3, 300); await talkFor(p3, 4500); await silenceFor(p3, 900); await p3.waitForTimeout(5500);
    check(n3.hears.length === n0 + 1 && await p3.evaluate((q) => Talk.Q.qd > q, qd1), 'a window older than its limit when its turn comes: dropped, not sent: ' + JSON.stringify({ sent: n3.hears.length - n0 }));
    await p3.evaluate(() => { Talk.CHECK.maxAgeMs = 6000; });

    // d: a refused window (at work, nobody around) is checked after all when a face comes within 5 s
    n3.hearFn = () => ({ body: answer({ text: 'لا' }) });
    await p3.evaluate(() => { window.__deny = true; window.__pol.length = 0; Faces.S.state = 'on'; });
    n0 = n3.hears.length;
    await say(p3, 900); await p3.waitForTimeout(300);
    const rf = await p3.evaluate(() => !!Talk.S.refused);
    await p3.evaluate(() => { window.__deny = false; Faces.inject([{ x: 200, y: 100, w: 160, h: 190, score: .95, clear: true }]); });
    await p3.waitForTimeout(900);
    check(rf && n3.hears.length === n0 + 1 && await p3.evaluate(() => !Talk.S.refused), 'a refused window waits 5 s for a face: a face came, it was checked: ' + JSON.stringify({ rf, sent: n3.hears.length - n0 }));
    await p3.evaluate(() => Faces.inject([])); await p3.waitForTimeout(300);

    // e: deaf: her ears off, no Google model left today, the fallback's count used: her face says so, a tap still reaches her
    await fo();
    await p3.evaluate(() => {
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date()), m = {};
      Talk.CHECK.models.forEach((x) => { m[x] = '404'; });
      localStorage.setItem('faridaSkip', JSON.stringify({ day, m }));
      const bud = Talk.budget(); bud.gated = Talk.BUDGET.gated; localStorage.setItem('talkBudget', JSON.stringify(bud));
      Talk.EARS.offUntil = Date.now() + 60000;
    });
    await p3.waitForTimeout(1400);
    const df = await p3.evaluate(() => ({ h: Talk.health(), why: Talk.hb().why, gate: Talk.hb().gate, eyes: Talk.eyeMode(), note: document.getElementById('note').textContent, w: Talk.why() }));
    const f2 = await fo();
    check(df.h === 'deaf' && df.why === 'deaf' && df.gate === 'deaf' && df.eyes === 'offline' && /المسني/.test(df.note) && df.w === '' && f2.some((x) => /^deaf:true/.test(x)),
      'nothing can hear her name: deaf in her heartbeat, grey eyes, Face.deaf(true), «المسني عشان أسمعك»: ' + JSON.stringify({ df, f2 }));
    await p3.evaluate(() => { Talk.EARS.offUntil = 0; }); await p3.waitForTimeout(1400);
    check(await p3.evaluate(() => Talk.health() !== 'deaf' && Talk.hb().gate === 'ears') && (await fo()).some((x) => /^deaf:false/.test(x)), 'her ears back: not deaf, Face.deaf(false)');
    await p3.evaluate(() => { localStorage.removeItem('faridaSkip'); const bud = Talk.budget(); bud.gated = 0; localStorage.setItem('talkBudget', JSON.stringify(bud)); });

    // f: backing off (a 1011): her name is still heard; one try a minute, a failure keeps the backoff. One try = each of her
    // voices once at most (each has its own limit: a refused one rests and the next goes on at once)
    n3.hearFn = () => ({ body: answer({ text: 'يا فريدة', raw: 'يا فريدة', name: true }) });
    await p3.evaluate(() => { Talk.S.offUntil = Date.now() + 120000; Talk.S.offWhy = 'backoff'; Talk.S.fails = 1; window.__wsMode = '1011'; });
    n0 = n3.hears.length; const w0 = (await ws(p3)).length;
    await say(p3, 900); await p3.waitForTimeout(1500);
    const bo1 = await p3.evaluate(() => ({ why: Talk.why(), state: Talk.state, try: Talk.S.backoffTry > 0, voices: Talk.S.models.length }));
    const w1 = (await ws(p3)).length; bo1.tried = w1 - w0;
    check(n3.hears.length > n0 && bo1.tried >= 1 && bo1.tried <= bo1.voices && bo1.why === 'backoff' && bo1.state === 'idle' && bo1.try, 'backing off: her name is still heard, one try to talk; it failed, the backoff goes on: ' + JSON.stringify(bo1));
    n0 = n3.hears.length;
    await say(p3, 900); await p3.waitForTimeout(600);
    check(n3.hears.length > n0 && (await ws(p3)).length === w1, 'her name again within the minute: heard, no second try');
    await p3.evaluate(() => { Talk.S.backoffTry = 0; window.__wsMode = 'ok'; });
    await say(p3, 900); await p3.waitForTimeout(700);
    const bo2 = await p3.evaluate(() => ({ st: Talk.state, why: Talk.why(), resting: Talk.S.models.length - Talk.voices().length, logs: Talk.S.logs.slice(-9).filter((l) => /open|failed|internet/.test(l)) }));
    bo2.opened = (await ws(p3)).length - w1;
    check(bo2.opened >= 1 && bo2.st !== 'idle' && bo2.why === '', 'a minute later her name opens a talk, and the backoff is over: ' + JSON.stringify(bo2));
    // (and once the refused voices are back, 10 min, she talks again in any case)
    await silenceFor(p3, 1500);   // (his turn is over 0.9 s after his last word; the mic always runs on the tablet)
    await p3.waitForFunction(() => Talk.state === 'idle' && !Talk.S.netDown, null, { timeout: 30000 }).catch(() => {});
    await p3.evaluate(() => { Talk.S.aside = {}; localStorage.removeItem('faridaAside'); Talk.S.offUntil = 0; Talk.S.offWhy = ''; Talk.S.backoffTry = 0; });
    const w2 = (await ws(p3)).length;
    await say(p3, 900); await p3.waitForTimeout(700);
    const bo3 = await p3.evaluate(() => ({ st: Talk.state, why: Talk.why(), rest: Talk.S.models.length - Talk.voices().length, logs: Talk.S.logs.slice(-9) })); bo3.opened = (await ws(p3)).length - w2;
    check(bo3.opened === 1 && bo3.st !== 'idle' && bo3.why === '', 'the voices back: her name opens a talk, the backoff is over: ' + JSON.stringify(bo3));
    await p3.evaluate(() => Talk.close('test'));
    fails.push(...e3);
    await p3.close();
  }

  // 14. Google's check (only while her ears are off): the NAS's conf names the models; a 404 skips a model for the day, a 400
  // tries it once without the optional fields then skips it, a 429 tries the next; a refused key skips nothing; Google's
  // errors never say «no internet» while the NAS answers; at work an hour without Google after a 429
  {
    const n4 = { conf: { key: KEY, voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 3, models: { check: ['m-one-404', 'BAD NAME', 'm-two-400', 'm-three-429', 'm-four-ok'], live: ['gemini-live-extra', 'BAD/x'], at: 1 } },
      posts: [], out: [], hb: { t: Date.now() / 1000 }, checks: 0 };
    n4.googleFn = (m, gc) => m === 'm-one-404' ? { status: 404 } : m === 'm-two-400' ? { status: 400, message: 'Request contains an invalid argument.' }
      : m === 'm-three-429' ? { status: 429, message: 'Resource has been exhausted (per minute)' } : { status: 200, text: 'كلام عادي' };
    const { page: p4, errs: e4 } = await open(b, n4, '?noears&nohear&day&nowarm');
    await p4.waitForTimeout(1500);
    const ml = await p4.evaluate(() => ({ check: Talk.CHECK.models.slice(), live: Talk.S.models.slice() }));
    check(JSON.stringify(ml.check) === JSON.stringify(['m-one-404', 'm-two-400', 'm-three-429', 'm-four-ok']) && ml.live[ml.live.length - 1] === 'gemini-live-extra' && !ml.live.includes('BAD/x') && ml.live.length >= 2,
      'the NAS\'s conf names the models (bad names dropped, Live: the phone\'s list then the extras): ' + JSON.stringify(ml));
    n4.models = [];
    await say(p4, 900); await p4.waitForTimeout(600);
    const sk = await p4.evaluate(() => Talk.skipped());
    check(JSON.stringify(n4.models) === JSON.stringify(['m-one-404', 'm-two-400', 'm-two-400', 'm-three-429', 'm-four-ok']) && sk['m-one-404'] === '404' && sk['m-two-400'] === '400' && !sk['m-three-429'] && !sk['m-four-ok'],
      'a 404 skips a model today, a 400 twice too, a 429 tries the next: ' + JSON.stringify({ models: n4.models, sk }));
    n4.models = [];
    await p4.waitForTimeout(1200); await say(p4, 900); await p4.waitForTimeout(600);
    check(JSON.stringify(n4.models) === JSON.stringify(['m-three-429', 'm-four-ok']), 'the next check asks only the models left today: ' + JSON.stringify(n4.models));
    // a refused key: no model skipped
    await p4.evaluate(() => { localStorage.removeItem('faridaSkip'); });
    n4.googleFn = () => ({ status: 400, message: 'API key not valid. Please pass a valid API key.' });
    await p4.waitForTimeout(1200); await say(p4, 900); await p4.waitForTimeout(600);
    const kb = await p4.evaluate(() => ({ sk: Talk.skipped(), err: Talk.S.checkErr, off: Talk.S.checkOff > Date.now() }));
    check(!Object.keys(kb.sk).length && kb.err === '400' && kb.off, 'a refused key skips no model: ' + JSON.stringify(kb));
    // Google out of reach while the NAS answers: not «no internet»
    await p4.evaluate(() => { Talk.S.checkOff = 0; Talk.S.gate.errRun = 0; Talk.S.netDown = false; Talk.S.nasSeen = Date.now(); });
    n4.googleFn = () => ({ status: 503, message: 'unavailable' });
    const cut = (route) => { n4.checks++; route.abort(); };
    await p4.route('https://generativelanguage.googleapis.com/**', cut);
    await p4.waitForTimeout(1200); await say(p4, 900); await p4.waitForTimeout(600);
    check(await p4.evaluate(() => Talk.S.checkErr === '0' && !Talk.S.netDown && Talk.health() !== 'net'), 'Google unreachable while the NAS answers: not «no internet»: ' + await p4.evaluate(() => JSON.stringify({ e: Talk.S.checkErr, net: Talk.S.netDown })));
    await p4.unroute('https://generativelanguage.googleapis.com/**', cut);
    // at work: a 429 = an hour without Google
    await p4.evaluate(() => { Talk.S.checkOff = 0; Talk.S.gate.errRun = 0; window.__place = Office.place; Office.place = () => 'away'; });
    n4.googleFn = () => ({ status: 429, message: 'Resource has been exhausted (per minute)' });
    await p4.waitForTimeout(1200); await say(p4, 900); await p4.waitForTimeout(600);
    const aw = await p4.evaluate(() => { const r = Math.round((Talk.S.gOffUntil - Date.now()) / 60000); Office.place = window.__place; return r; });
    check(aw >= 59 && aw <= 60, 'at work a 429 = an hour without Google\'s check: ' + aw + ' min');
    fails.push(...e4);
    await p4.close();
  }
  await b.close();
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors (' + nChecks + ' checks)');
})();
