// Farida's wake gate, sleep and eyes (he said Dec 19: «متتكلمش غير لما حد يرد عليها باسمها فريده», «لما تخلص كلام و تقول مع
// السلامه … تغمض عنيها … ولما تصحي تفتح», «عايز تعابير العيون تفهمني الحاله بتاعتها», a double tap = silent, the choppy voice,
// the minutes counter, closing quickly when he stops, «صوريني», the camera window). The tablet page in Chromium with the NAS,
// the native bridge, the name check and Gemini Live faked.
// Run: node farida/tests/wake_ui.js   (also run by page_ui.js; prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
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
    nas.checks = (nas.checks || 0) + 1;
    // build 9: a model that only works thinking refuses a budget of 0 (nas.thinkingRefused); the check tries it once more without
    let gc = {}; try { gc = JSON.parse(route.request().postData() || '{}').generationConfig || {}; } catch (e) {}
    nas.bodies = (nas.bodies || []).concat([gc.thinkingConfig ? 'budget' : 'plain']);
    if (nas.thinkingRefused && gc.thinkingConfig) return route.fulfill({ status: 400, contentType: 'application/json',
      body: JSON.stringify({ error: { code: 400, message: 'Budget 0 is invalid. This model only works in thinking mode.', status: 'INVALID_ARGUMENT' } }) });
    const said = nas.said == null ? 'يا فريدة' : nas.said;
    if (nas.checkFail) return route.fulfill({ status: 404, contentType: 'application/json', body: '{}' });
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ text: said, called: false }) }] } }] }) });
  });
  await page.addInitScript(() => {
    window.__nat = [];
    window.__photos = [];
    window.FaridaNative = { version: () => 7, savePhoto: (b64) => { window.__photos.push(b64.length); return 'ok'; }, cams: () => window.__nat.push('cams'), update: (v) => window.__nat.push('update ' + v), owner: () => false,
      brightness: () => {}, log: () => {}, audioMode: (on) => window.__nat.push('audio ' + on),
      nasPost: (id, p, json) => { window.__nat.push('post ' + p);   // the real bridge posts from Java; here through the page's fetch
        fetch('nas/' + p, { method: 'POST', body: json }).then(async (r) => window.__nasCb(id, r.status, await r.text())); } };
    // Gemini Live faked: records every message; window.__wsMode = ok | 1011 | daily
    window.__ws = []; window.__wsMode = 'ok';
    class FakeWS {
      constructor(url) { this.url = url; this.sent = []; this.readyState = 0; window.__ws.push(this); setTimeout(() => { this.readyState = 1; this.onopen && this.onopen(); }, 10); }
      send(d) { const m = JSON.parse(d); this.sent.push(m);
        if (m.setup) setTimeout(() => {
          if (window.__wsMode === 'ok') this.recv({ setupComplete: {} });
          else this.shut(1011, window.__wsMode === 'daily' ? 'Quota exceeded for metric: requests per day' : 'You exceeded your current quota, please check your plan');
        }, 15);
      }
      recv(m) { this.onmessage && this.onmessage({ data: JSON.stringify(m) }); }
      shut(code, reason) { this.readyState = 3; this.onclose && this.onclose({ code, reason }); }
      close() { if (this.readyState !== 3) this.shut(1000, ''); }
    }
    window.WebSocket = FakeWS;
    window.__starts = [];
    const st0 = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (when) { window.__starts.push({ when: when || 0, dur: this.buffer ? this.buffer.duration : 0, now: this.context.currentTime }); return st0.apply(this, arguments); };
  });
  if (query === '?day') await page.addInitScript(() => {   // Android said no to the mic and the camera
    navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));
  });
  await page.goto('https://farida.app/index.html' + (query || '?noears&nohear&day'));
  return { page, errs };
}

// his voice into her ears: a voiced buzz with a little noise; silence = a faint hiss (16 kHz Float32)
const feed = (page, kind, ms) => page.evaluate(([kind, ms]) => {
  const n = Math.round(16 * ms), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = kind === 'speech' ? .22 * Math.sin(i * 2 * Math.PI * 180 / 16000) + .08 * Math.sin(i * 2 * Math.PI * 540 / 16000) + (Math.random() - .5) * .01 : (Math.random() - .5) * .002;
  Ears.push(x, 16000);
}, [kind, ms]);
async function silenceFor(page, ms) { for (let t = 0; t < ms; t += 100) { await feed(page, 'silence', 100); await page.waitForTimeout(100); } }
const ws = (page) => page.evaluate(() => window.__ws.map((w) => ({ url: w.url, sent: w.sent.map((m) => Object.keys(m)[0] + (m.realtimeInput ? ':' + Object.keys(m.realtimeInput)[0] : '')) })));
const sock = (page, i) => page.evaluate((i) => { const w = window.__ws[i < 0 ? window.__ws.length + i : i]; return w ? w.sent : null; }, i);
const toolCall = (page, name, args) => page.evaluate(([name, args]) => { window.__ws[window.__ws.length - 1].recv({ toolCall: { functionCalls: [{ id: 'c-' + name, name, args }] } }); }, [name, args]);
const lastResp = async (page, name) => { const s = await sock(page, -1); const r = s.filter((m) => m.toolResponse).map((m) => m.toolResponse.functionResponses[0]).filter((x) => x.name === name); return r.length ? r[r.length - 1].response : null; };


const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };
// her voice: 100 ms of 24 kHz PCM16 as Gemini sends it
const chunk = (page) => page.evaluate(() => { const n = 2400, a = new Int16Array(n); for (let i = 0; i < n; i++) a[i] = Math.round(8000 * Math.sin(i * 2 * Math.PI * 220 / 24000));
  let bin = ''; const u = new Uint8Array(a.buffer); for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]);
  window.__ws[window.__ws.length - 1].recv({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: btoa(bin) } }] } } }); });
const recv = (page, m) => page.evaluate((m) => window.__ws[window.__ws.length - 1].recv(m), m);
const sys = (page) => page.evaluate(() => { const w = window.__ws[window.__ws.length - 1]; return w.sent[0].setup.systemInstruction.parts[0].text; });
const say = async (page, ms) => { await silenceFor(page, 300); await feed(page, 'speech', ms || 900); await silenceFor(page, 900); };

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
  nas.said = 'يا فريدة الساعة كام'; nas.thinkingRefused = true; nas.bodies = [];
  const c0 = nas.checks;
  await say(page, 900); await page.waitForTimeout(400);
  check((await ws(page)).length === 1 && nas.checks > c0, 'her name opens one session');
  check(nas.bodies[0] === 'budget' && nas.bodies[1] === 'plain' && await page.evaluate(() => Talk.CHECK.plain['gemini-2.5-flash-lite'] === true),
    'a model that refuses a thinking budget of 0: the same model again without it, remembered: ' + JSON.stringify(nas.bodies));
  nas.thinkingRefused = false;
  check(/لسه نادالك باسمك/.test(await sys(page)), 'the prompt says he called her');
  check(await page.evaluate(() => Talk.awake && ['attentive', 'thinking'].includes(Face.state) && Face.expression !== 'asleep'), 'awake: her eyes open (attentive/thinking): ' + await page.evaluate(() => Face.state));
  // 3. thinking while she waits for Gemini, speaking while her voice plays; the chunks back to back on the clock
  await silenceFor(page, 1200);
  check(await page.evaluate(() => Talk.eyeMode() === 'thinking'), 'his turn sent → thinking: ' + await page.evaluate(() => Talk.eyeMode()));
  await page.evaluate(() => { window.__starts.length = 0; });
  for (let i = 0; i < 8; i++) await chunk(page);
  await page.waitForTimeout(250);
  const sts = await page.evaluate(() => window.__starts.slice());
  let gap = 0; for (let i = 1; i < sts.length; i++) gap = Math.max(gap, Math.abs(sts[i].when - (sts[i - 1].when + sts[i - 1].dur)));
  check(sts.length === 8 && gap < 1e-6 && sts[0].when - sts[0].now >= .3, 'her voice is scheduled gap-free after a 0.35 s cushion: ' + JSON.stringify({ n: sts.length, gap, lead: sts.length && sts[0].when - sts[0].now }));
  check(await page.evaluate(() => Talk.eyeMode() === 'speaking'), 'her voice plays → speaking');
  // her own voice in the mic doesn't cut her: a burst while she speaks isn't streamed unless held
  const sentA = await page.evaluate(() => window.__ws[0].sent.filter((m) => m.realtimeInput && m.realtimeInput.audio).length);
  await feed(page, 'speech', 300); await page.waitForTimeout(100);
  check(await page.evaluate((n) => window.__ws[0].sent.filter((m) => m.realtimeInput && m.realtimeInput.audio).length === n && !Talk.S.streaming, sentA), 'a short burst while she speaks (her echo) is not sent');
  await recv(page, { serverContent: { outputTranscription: { text: 'الساعة خمسة' }, turnComplete: true } });
  // 4. ~9 s (here 2.5 s) of quiet after her last word: the session closes, she goes to sleep; a face or a sound doesn't wake her
  await silenceFor(page, 3600); await page.waitForTimeout(1500);
  const sl = await page.evaluate(() => ({ state: Talk.state, asleep: Talk.S.asleep, mode: Face.state, doze: Face.dozing, end: Talk.S.lastEnd, expr: Face.expression }));
  check(sl.state === 'idle' && sl.asleep && sl.mode === 'asleep' && sl.doze && sl.end === 'quiet', 'quiet → closed and asleep: ' + JSON.stringify(sl));
  await page.evaluate(() => Face.seen()); await page.waitForTimeout(1300);
  check(await page.evaluate(() => Face.dozing && Face.expression === 'asleep'), 'asleep: motion doesn\'t open her eyes: ' + await page.evaluate(() => Face.expression));
  // 5. the minutes counter: open time only, today, on her screen and in her heartbeat
  const mn = await page.evaluate(() => ({ ms: Talk.budget().openMs, txt: document.getElementById('mins').textContent }));
  check(mn.ms > 1500 && /^.* من ٩٠ دقيقة كلام$/.test(mn.txt), 'the open minutes are counted: ' + JSON.stringify(mn));
  await page.evaluate(() => { const b = Talk.budget(); b.openMs = 12 * 60000; localStorage.setItem('talkBudget', JSON.stringify(b)); Talk.minutes(); });
  check(await page.evaluate(() => document.getElementById('mins').textContent === '١٢ من ٩٠ دقيقة كلام' && Talk.hb().min === 12 && Talk.hb().of === 90), '«النهارده: ١٢ من ٩٠ دقيقة»');
  check(await page.evaluate(() => { document.body.classList.add('face'); const o = getComputedStyle(document.getElementById('mins')).opacity; return o; }) !== null, 'mins element');
  const hbs = await page.evaluate(() => decodeURIComponent(window.faridaHb()));
  check(/fc=cam:\w+,/.test(hbs) && /mdl:/.test(hbs) && /sc:/.test(hbs) && /tk=wake:asleep,/.test(hbs) && /min:12,of:90/.test(hbs), 'her heartbeat carries the faces and the talk: ' + hbs);
  // 6. her name again → her eyes open; her «مع السلامة» ends the talk and she sleeps
  await say(page, 900); await page.waitForTimeout(500);
  check((await ws(page)).length === 2 && await page.evaluate(() => !Face.dozing && Talk.awake), 'her name wakes her (eyes open)');
  await chunk(page);
  await recv(page, { serverContent: { outputTranscription: { text: 'ماشي، مع السلامة' }, turnComplete: true } });
  await page.waitForTimeout(1800);
  check(await page.evaluate(() => Talk.state === 'idle' && Talk.S.lastEnd === 'goodbye' && Face.state === 'asleep'), 'her goodbye → closed, asleep: ' + await page.evaluate(() => Talk.S.lastEnd));

  // 7. the fallback when the check can't run: a GATED Live session; what wasn't for her is never played, no tool runs
  nas.checkFail = true; nas.said = 'بنتكلم عادي';
  await say(page, 900); await page.waitForTimeout(400);
  check(await page.evaluate(() => Talk.S.checkOff > Date.now()), 'the check refused → the gated fallback');
  await say(page, 900); await page.waitForTimeout(400);
  check((await ws(page)).length === 3 && /غير لما حد يناديكي باسمك/.test(await sys(page)) && await page.evaluate(() => Talk.S.gated && !Talk.awake), 'a gated session (her name in its prompt)');
  await page.evaluate(() => { window.__starts.length = 0; });
  await recv(page, { serverContent: { inputTranscription: { text: 'بنتكلم عادي' } } });
  await chunk(page); await chunk(page);
  await page.evaluate(() => window.__ws[window.__ws.length - 1].recv({ toolCall: { functionCalls: [{ id: 'g1', name: 'show_screen', args: { name: 'clock' } }] } }));
  await recv(page, { serverContent: { turnComplete: true } });
  await page.waitForTimeout(2200);
  const g = await page.evaluate(() => ({ played: window.__starts.length, drops: Talk.S.drops, mode: FaridaUI.mode,
    resp: (window.__ws[window.__ws.length - 1].sent.find((m) => m.toolResponse) || {}).toolResponse }));
  check(g.played === 0 && g.drops === 1 && g.mode === 'face', 'not for her: nothing played, dropped, no screen: ' + JSON.stringify(g));
  check(g.resp && /محدش ناداكي/.test(JSON.stringify(g.resp)), 'a tool while not called is refused silently');
  await recv(page, { serverContent: { inputTranscription: { text: 'يا فريدة' } } });
  await chunk(page); await page.waitForTimeout(200);
  check(await page.evaluate(() => Talk.awake && !Talk.S.gated && window.__starts.length === 1), 'her name in the live transcript wakes her and her answer plays');
  await page.evaluate(() => Talk.close('test'));
  nas.checkFail = false; await page.evaluate(() => { Talk.S.checkOff = 0; });

  // 8. states at a glance: no internet / no key = grey and tired; offline beats asleep's colour
  await page.evaluate(() => { Talk.S.netDown = true; }); await page.waitForTimeout(1300);
  const off = await page.evaluate(() => ({ m: Talk.eyeMode(), s: Face.state, t: Face.tint, n: document.getElementById('note').textContent, h: Talk.health() }));
  check(off.m === 'offline' && off.s === 'offline' && off.t === 'grey' && /للنت/.test(off.n), 'no internet → grey offline + its line: ' + JSON.stringify(off));
  await page.evaluate(() => { Talk.S.netDown = false; }); await page.waitForTimeout(1300);
  check(await page.evaluate(() => Face.tint === '' && Face.state === 'asleep'), 'internet back → asleep again, not grey');

  // 9. a double tap = silent at once (her session closed, no sound), a single tap doesn't end it, a double tap again does
  nas.said = 'فريدة';
  await say(page, 900); await page.waitForTimeout(500);
  const nw = (await ws(page)).length;
  check(await page.evaluate(() => Talk.state !== 'idle'), 'a talk is open before the double tap');
  await page.mouse.dblclick(640, 400); await page.waitForTimeout(500);
  const sh = await page.evaluate(() => ({ silent: Shush.silent, state: Talk.state, orange: Face.isSilent }));
  check(sh.silent && sh.state === 'idle' && sh.orange, 'double tap → silent, the talk closed: ' + JSON.stringify(sh));
  await page.waitForTimeout(1700);
  await page.mouse.click(640, 400); await page.waitForTimeout(600);
  check(await page.evaluate(() => Shush.silent) && (await ws(page)).length === nw, 'a single tap neither ends the silence nor opens a talk');
  await say(page, 900); await page.waitForTimeout(300);
  check((await ws(page)).length === nw, 'silent: her name opens nothing');
  await page.waitForTimeout(1000);
  await page.mouse.dblclick(640, 400); await page.waitForTimeout(700);
  check(await page.evaluate(() => !Shush.silent && !Face.isSilent && Talk.state === 'idle') && (await ws(page)).length === nw, 'double tap again → talking allowed, no talk opened by it');

  // 10. «صوريني»: 3-2-1, a photo from the front camera, saved to the Gallery through the bridge (never the NAS)
  await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d'); x.fillStyle = '#3a7'; x.fillRect(0, 0, 640, 480);
    setInterval(() => { x.fillStyle = '#' + Math.floor(Math.random() * 0xfff).toString(16).padStart(3, '0'); x.fillRect(0, 0, 50, 50); }, 100);
    Senses.video.srcObject = c.captureStream(10); await Senses.video.play();
  });
  await say(page, 900); await page.waitForTimeout(500);
  const others = () => nas.posts.filter((x) => !/^farida\/(talk|mind|hear)$/.test(x.path)).length;
  const posts0 = others();
  await page.evaluate(() => window.__ws[window.__ws.length - 1].recv({ toolCall: { functionCalls: [{ id: 'p1', name: 'take_photo', args: {} }] } }));
  await page.waitForTimeout(900);
  check(await page.evaluate(() => document.getElementById('countdown').classList.contains('on') && /[٣٢١]/.test(document.getElementById('countdown').textContent)), 'the countdown is on her screen');
  await page.waitForTimeout(3500);
  const ph = await page.evaluate(() => ({ photos: window.__photos.slice(), last: Photo.last, resp: JSON.stringify((window.__ws[window.__ws.length - 1].sent.filter((m) => m.toolResponse).pop() || {}).toolResponse || {}) }));
  check(ph.photos.length === 1 && ph.photos[0] > 1000 && ph.last && /^ok/.test(ph.last.saved) && /اتحفظت/.test(ph.resp), 'the photo saved to the Gallery: ' + JSON.stringify(ph).slice(0, 300));
  check(others() === posts0 && !nas.posts.some((x) => /\/9j\//.test(JSON.stringify(x.body))), 'the photo never goes to the NAS');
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
    const { page: p2, errs: e2 } = await open(b, n2, '?noears&day');
    await p2.waitForTimeout(1500);
    await p2.evaluate(async () => { Talk.S.idleMs = 2500; await Mind.sync(); });
    // Dec 20 the listening-only fallback used all 40 sessions and her name opened nothing all day: an older build's count
    // was the fallback's, so her real talks start again from 0 (the fallback keeps its own count and cap)
    const mig = await p2.evaluate(() => {
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
      localStorage.setItem('talkBudget', JSON.stringify({ day, sessions: 40, audioMs: 0, openMs: 29 * 60000, checks: 83 }));
      const b = Talk.budget(); return { s: b.sessions, g: b.gated, why: Talk.hb().why, gses: Talk.hb().gses };
    });
    check(mig.s === 0 && mig.g === 40 && !/budget|talks/.test(mig.why) && mig.gses === 40, 'an older build\'s 40 sessions were the fallback\'s: her name can open a talk today: ' + JSON.stringify(mig));
    // build 21 (he saw «خلّصنا دقايق الكلام» at 29 of 90 minutes): the screen says which one is over, minutes or talks
    const lim = await p2.evaluate(() => {
      const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date()), out = {};
      const put = (o) => localStorage.setItem('talkBudget', JSON.stringify(Object.assign({ day, sessions: 0, gated: 0, audioMs: 0, openMs: 0, checks: 0, v: 2 }, o)));
      const read = () => { Talk.mood(); return { why: Talk.why(), eyes: Talk.eyeMode(), note: document.getElementById('note').textContent }; };
      put({ sessions: 40, openMs: 29 * 60000 }); out.forty = read();
      put({ sessions: Talk.BUDGET.sessions, openMs: 29 * 60000 }); out.talks = read();
      put({ sessions: 3, openMs: 90 * 60000 }); out.mins = read();
      put({ sessions: 0, gated: 40, openMs: 29 * 60000 }); out.back = read();   // as the migration left it (a talk below makes it 1)
      return out;
    });
    check(lim.forty.why === '' && lim.talks.why === 'talks' && /اتكلمنا كتير/.test(lim.talks.note) && !/دقايق/.test(lim.talks.note) && lim.talks.eyes === 'quota'
      && lim.mins.why === 'budget' && /دقايق الكلام/.test(lim.mins.note) && lim.back.why === '' && lim.back.eyes !== 'quota',
      'the count of talks and the minutes say each their own words, 40 talks no longer stop her: ' + JSON.stringify(lim));
    await say(p2, 900); await p2.waitForTimeout(400);
    const h1 = n2.hears || [], hb1 = h1[0] || {};
    check(h1.length >= 1 && n2.checks === 0 && (await ws(p2)).length === 0, 'a voice without her name: written down by the NAS, no Google check, no talk: ' + JSON.stringify({ hears: h1.length, checks: n2.checks }));
    check(hb1.hot === 'فريدة' && typeof hb1.pcm === 'string' && hb1.pcm.length > 20000 && hb1.keep === true && Array.isArray(hb1.who),
      'the burst as 16 kHz PCM, her name as the hot word, kept for her memory at home by day: ' + JSON.stringify({ hot: hb1.hot, n: (hb1.pcm || '').length, keep: hb1.keep, who: hb1.who }));
    n2.heard = 'يا فريدة الساعة كام';
    await say(p2, 900); await p2.waitForTimeout(500);
    check((await ws(p2)).length === 1 && n2.checks === 0 && await p2.evaluate(() => Talk.awake), 'her name written down on the NAS → a talk, still no Google check: ' + JSON.stringify({ ws: (await ws(p2)).length, checks: n2.checks }));
    check(await p2.evaluate(() => Talk.budget().sessions === 1 && Talk.budget().gated === 40), 'a talk by her name counts as a real talk, not the fallback\'s');
    const sys2 = await sys(p2);
    check(/الهزار الخفيف/.test(sys2) && /لولي/.test(sys2), 'her personality and the house from her memory are in her prompt');
    await recv(p2, { serverContent: { inputTranscription: { text: 'يا فريدة الساعة كام' } } });
    await chunk(p2);
    await recv(p2, { serverContent: { outputTranscription: { text: 'الساعة' } } });
    await recv(p2, { serverContent: { outputTranscription: { text: ' خمسة ونص' }, turnComplete: true } });
    await p2.waitForTimeout(200);
    await p2.evaluate(() => Talk.close('test')); await p2.waitForTimeout(600);
    const tk = (n2.talks || []).filter((x) => x.path === 'farida/talk').map((x) => x.body);
    check(tk.length === 1 && tk[0].place === 'home' && JSON.stringify(tk[0].lines) === JSON.stringify([{ r: 'he', t: 'يا فريدة الساعة كام' }, { r: 'she', t: 'الساعة خمسة ونص' }]),
      'the talk she was awake for goes to her memory on the NAS: ' + JSON.stringify(tk).slice(0, 300));
    n2.hearDown = true; n2.said = 'كلام عادي';
    await p2.waitForTimeout(6500);   // one check per 6 s with nobody in front of her
    await say(p2, 900); await p2.waitForTimeout(600);
    const hd = await p2.evaluate(() => Talk.hb().hear);
    check(n2.checks >= 1 && /\/1off$/.test(hd), 'the NAS\'s ears down: Google\'s check meanwhile, her heartbeat says so: ' + JSON.stringify({ checks: n2.checks, hear: hd }));
    fails.push(...e2);
    await p2.close();
  }
  await b.close();
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors');
})();
