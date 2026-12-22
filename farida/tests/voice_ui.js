// Farida 2, phase 1: she talks like the call's فريدة, face to face (he said Dec 19). The tablet page in Chromium with the
// NAS, the native bridge and Gemini Live faked: no key → sleepy + the line about his phone app; his voice (fed into her
// ears) opens a session that gets the pre-roll first; the tablet prompt + the call's tools; show_screen fetches a
// screen and back; face moods; send_command through the NAS (bridge POST) and the house's answer spoken into the session;
// house_status from the NAS's heartbeat; 1011 quota → back off 1, then 2 min; a daily quota → off till 10:00.
// Run: node farida/tests/voice_ui.js   (also run by page_ui.js; prints «no errors»)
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
        if (q === 'farida/devices') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body.op === 'net'
          ? { net: [{ mac: 'aa:01', name: 'Kid-Phone', on: true }, { mac: 'aa:02', name: 'DESKTOP-PC1' }] } : { result: '✓ تم' }) });
        return route.fulfill({ status: 404, body: '{}' });
      }
      if (q === 'farida/conf.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nas.conf) });
      if (q === 'farida/hb') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nas.hb) });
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
    const said = nas.said == null ? 'يا فريدة' : nas.said;
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ text: said, called: false }) }] } }] }) });
  });
  await page.addInitScript(() => {
    window.__nat = [];
    window.FaridaNative = { version: () => 2, cams: () => window.__nat.push('cams'), update: (v) => window.__nat.push('update ' + v), owner: () => false,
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
  });
  if (query === '?day') await page.addInitScript(() => {   // Android said no to the mic and the camera
    navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' }));
  });
  await page.goto('https://farida.app/index.html' + (query || '?noears&day'));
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

(async () => {
  if (!fs.existsSync(path.join(WEBAPP, 'voice-core.js'))) { console.log('FAIL\n- web/app/voice-core.js is missing'); process.exit(1); }
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });

  // 1. no key: sleepy, the line says the key comes from his phone app, and his voice opens nothing
  {
    const nas = { conf: { key: '', voice: 'Kore', lang: 'ar', call: '', v: 0 }, hb: {}, out: [], posts: [] };
    const { page, errs } = await open(b, nas);
    await page.waitForTimeout(1500);
    const st = await page.evaluate(() => ({ why: Talk.why(), base: Face.baseMood, note: document.getElementById('note').textContent, on: document.getElementById('note').classList.contains('on') }));
    check(st.why === 'nokey' && st.base === 'tired' && st.on && /برنامجك على الموبايل/.test(st.note), 'no key → tired + the phone-app line: ' + JSON.stringify(st));
    check(await page.evaluate(() => Face.state === 'offline' && Face.tint === 'grey'), 'no key: her eyes are grey (offline)');
    await silenceFor(page, 600); await feed(page, 'speech', 900); await silenceFor(page, 300);
    check((await ws(page)).length === 0, 'no key: his voice opens no session');
    fails.push(...errs); await page.close();
  }

  // 1b. mic and camera refused: nothing breaks, she says she can't hear him
  {
    const nas = { conf: { key: KEY, voice: 'Kore', lang: 'ar', call: '', v: 1 }, hb: {}, out: [], posts: [] };
    const { page, errs } = await open(b, nas, '?day');
    await page.waitForTimeout(2000);
    const st = await page.evaluate(() => ({ ears: Ears.state, cam: Senses.cam, why: Talk.why(), note: document.getElementById('note').textContent }));
    check(/NotAllowed/.test(st.ears) && /NotAllowed/.test(st.cam) && st.why === 'nomic' && /المايك/.test(st.note), 'mic refused: ' + JSON.stringify(st));
    await page.mouse.click(640, 380); await page.waitForTimeout(300);
    check((await ws(page)).length === 0, 'mic refused: no session');
    fails.push(...errs); await page.close();
  }

  // 2. with the key: his voice opens a session, the pre-roll goes first, his turn ends after 1.2 s of quiet
  const nas = { conf: { key: KEY, voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 3 }, posts: [], out: [],
    hb: { t: Date.now() / 1000 - 60, today_mb: 1500, month_mb: 90000, month_from: '15', problems: [], net_on: 12, u: null } };
  const { page, errs } = await open(b, nas);
  await page.waitForTimeout(1200);
  check(await page.evaluate(() => Talk.why() === '' && Face.baseMood === null && !document.getElementById('note').classList.contains('on')), 'with the key she is awake');
  await silenceFor(page, 1000);
  const onset = await page.evaluate(() => Ears.n);
  await feed(page, 'speech', 1000);
  await page.waitForTimeout(300);
  await silenceFor(page, 1800);
  const w0 = await ws(page);
  check(w0.length === 1 && nas.checks >= 1, 'speech with her name opens one session (after the name check): ' + w0.length + ' / checks ' + nas.checks);
  const s0 = (await sock(page, 0)) || [];
  const setup = (s0[0] || {}).setup || {};
  const sys = ((setup.systemInstruction || {}).parts || [{}])[0].text || '';
  check(/وش لوش/.test(sys) && /يا باشا/.test(sys) && !/صاحب التليفون اتصل بيك/.test(sys) && !/EGYPTIAN ARABIC/.test(sys), 'the tablet prompt (face to face, his name; 24.12: the phone\'s prompt with no extra lock)');
  check(setup.generationConfig && setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName === 'Kore', 'the voice from his phone');
  const names = ((setup.tools || [{}])[0].functionDeclarations || []).map((d) => d.name).join(',');
  check(names === 'show_screen,face,meet,remember,forget,who_is_here,take_photo,animate,draw,clear_drawing,point_camera,draw_with_me,tictactoe,rps,hide_seek,count_fingers,make_faces,tv_cameras,cartoon,ink_answer,prayer_times,how_are_you,whats_new,send_command,desk,house_status,device_internet,reply_house,end_call', 'hers first (24.9), then the call tools (+ build 9 parts\' through FaridaPlug): ' + names);
  check(/key=test-key-not-real-0000/.test((await ws(page))[0].url), 'the key from the NAS conf');
  check(!s0.some((m) => m.clientContent), 'she does not speak first when he spoke');
  const audio = s0.filter((m) => m.realtimeInput && m.realtimeInput.audio).map((m) => { const bin = atob(m.realtimeInput.audio.data); return bin.length / 2; });
  const sent = audio.reduce((a, x) => a + x, 0);
  // the first chunk is the pre-roll (quiet before his first word), then his whole 1 s
  const first = s0.find((m) => m.realtimeInput && m.realtimeInput.audio);
  const firstRms = (() => { if (!first) return 1; const bin = Buffer.from(first.realtimeInput.audio.data, 'base64'), a = new Int16Array(bin.buffer, bin.byteOffset, bin.length / 2); let s = 0; for (const v of a) s += (v / 32768) ** 2; return Math.sqrt(s / a.length); })();
  check(sent >= 16000 * 1.3 && firstRms < .05, `pre-roll first, then his words: ${sent} samples, first chunk rms ${firstRms.toFixed(3)}`);
  // 24.6: like the phone's call, the mic goes on to Gemini in the quiet too (its own VAD ends his turn): no local
  // audioStreamEnd in a real talk, and the quiet after his words is sent
  const iEnd = s0.findIndex((m) => m.realtimeInput && m.realtimeInput.audioStreamEnd);
  // Dec 22 («ال response time فالتابلت فالرد بطئ جدااااا»): 1.5 s after his last word with no sound of hers, the tablet
  // ends his turn for Gemini (one audioStreamEnd), and the room's quiet after it is held back
  const ends = s0.filter((m) => m.realtimeInput && m.realtimeInput.audioStreamEnd).length, after = s0.slice(iEnd + 1).filter((m) => m.realtimeInput && m.realtimeInput.audio).length;
  const eos = await page.evaluate(() => Talk.S.eos);
  check(iEnd > 0 && ends === 1 && after === 0 && sent >= 16000 * 2.2 && eos === 1, 'his turn ends for Gemini 1.5 s after his words, then the quiet is held: ' + JSON.stringify({ sent, iEnd, ends, after, eos }));
  await feed(page, 'speech', 600); await page.waitForTimeout(300);
  const back = ((await sock(page, 0)) || []).slice(iEnd + 1).filter((m) => m.realtimeInput && m.realtimeInput.audio).length;
  check(back > 0, 'he speaks again: his voice goes on to Gemini at once: ' + back);
  await silenceFor(page, 1800);
  check(await page.evaluate(() => window.__nat.includes('audio true') && document.getElementById('ears').className === 'cloud'), 'audio mode on + her cyan ear while the talk is open');
  check(onset > 0, 'ears counted frames');

  // 3. show_screen: she fetches the clock (an animation) and brings her face back
  await toolCall(page, 'show_screen', { name: 'clock' }); await page.waitForTimeout(1600);
  const sc = await page.evaluate(() => ({ mode: FaridaUI.mode, anim: FaridaUI.lastAnim, full: Face.full }));
  const r1 = await lastResp(page, 'show_screen');
  check(sc.mode === 'clock' && sc.anim && sc.anim.name === 'clock' && !sc.full && r1 && r1.scheduling === 'SILENT', 'show_screen clock: ' + JSON.stringify([sc, r1]));
  await toolCall(page, 'show_screen', { name: 'face' }); await page.waitForTimeout(1200);
  check(await page.evaluate(() => FaridaUI.mode === 'face' && Face.full && FaridaUI.lastAnim.name === 'face'), 'show_screen face: back to her face');

  // 4. face moods: «هاتي بوسة» → shy (blush), «بحبك» → heart eyes
  await toolCall(page, 'face', { mood: 'shy' }); await page.waitForTimeout(200);
  check(await page.evaluate(() => Face.expression === 'shy'), 'face shy');
  check(((await lastResp(page, 'face')) || {}).scheduling === 'SILENT', 'face answers SILENT');
  await toolCall(page, 'face', { mood: 'love' }); await page.waitForTimeout(200);
  check(await page.evaluate(() => Face.expression === 'love'), 'face love (heart eyes)');

  // 5. send_command through the NAS (the native bridge's POST), then the house's answer spoken into the talk
  await page.evaluate(() => window.__ws[0].recv({ serverContent: { inputTranscription: { text: 'افتح التلفزيون يا فريدة' } } }));
  await toolCall(page, 'send_command', { command: 'افتح التلفزيون' }); await page.waitForTimeout(600);
  const cmd = nas.posts.find((x) => x.path === 'farida/cmd');
  check(cmd && cmd.body.text === 'افتح التلفزيون' && /افتح التلفزيون يا فريدة/.test(cmd.body.said) && cmd.body.id, 'cmd to the NAS: ' + JSON.stringify(cmd));
  check(await page.evaluate(() => window.__nat.includes('post farida/cmd')), 'the POST went through the native bridge');
  check(/بعته/.test(await lastResp(page, 'send_command').then((r) => r && r.result)), 'send_command says «بعته»');
  await toolCall(page, 'send_command', { command: 'افتح التلفزيون' }); await page.waitForTimeout(300);
  check(/اتبعت قبل كده/.test((await lastResp(page, 'send_command')).result) && nas.posts.filter((x) => x.path === 'farida/cmd').length === 1, 'the same request once');
  nas.out.push({ id: cmd.body.id, t: Date.now() / 1000, kind: 'answer', text: 'التلفزيون اشتغل' });
  await page.waitForTimeout(4500);
  const said = (await sock(page, 0)).filter((m) => m.realtimeInput && m.realtimeInput.text).map((m) => m.realtimeInput.text);
  check(said.some((t) => /البيت رد على طلبه/.test(t) && /التلفزيون اشتغل/.test(t)), 'the house answer is spoken into the talk: ' + JSON.stringify(said));
  check(await page.evaluate(() => Object.keys(Talk.S.pending).length === 0), 'the answered command is no longer pending');

  // 6. house_status from the NAS's heartbeat, in the phone's words; device_internet with the NAS's list
  await toolCall(page, 'house_status', {}); await page.waitForTimeout(500);
  const hs = ((await lastResp(page, 'house_status')) || {}).result || '';
  check(/النت النهارده: 1.5 جيجا/.test(hs) && /12 أجهزة/.test(hs) && /قوله اللي سأل عليه بس/.test(hs), 'house_status: ' + hs.slice(0, 120));
  await toolCall(page, 'device_internet', { device: 'Kid-Phone', action: 'pause', minutes: 30 }); await page.waitForTimeout(600);
  const pz = nas.posts.find((x) => x.path === 'farida/devices' && x.body.what === 'pause');
  check(pz && pz.body.mac === 'aa:01' && pz.body.minutes === 30, 'device_internet pause through the NAS: ' + JSON.stringify(pz));
  await toolCall(page, 'reply_house', { answer: 'أيوه' }); await page.waitForTimeout(200);
  check(/مفيش سؤال من البيت/.test(((await lastResp(page, 'reply_house')) || {}).result || ''), 'reply_house: no house question on the tablet');

  // 7. end_call: she goes quiet and back to listening (the socket closed, audio mode off)
  await toolCall(page, 'end_call', {}); await page.waitForTimeout(2200);
  check(await page.evaluate(() => Talk.state === 'idle' && window.__nat.includes('audio false')), 'end_call closes the talk');

  // 8. a tap on her face wakes her with a short «أيوه؟»
  await page.mouse.click(640, 380); await page.waitForTimeout(500);
  const tap = (await sock(page, -1)) || [];
  check((await ws(page)).length === 2 && tap.some((m) => m.clientContent && /لمسك/.test(m.clientContent.turns[0].parts[0].text)), 'a tap opens a talk with the tap kick');
  await page.evaluate(() => Talk.close('test'));

  // 9. 1011 quota: back off 1 min, then 2; a daily quota → off till 10:00 Cairo
  await page.evaluate(() => { window.__wsMode = '1011'; });
  await page.evaluate(() => Talk.open(Ears.n, null, 'test')); await page.waitForTimeout(400);
  const b1 = await page.evaluate(() => ({ why: Talk.why(), mins: Math.round((Talk.S.offUntil - Date.now()) / 60000), note: document.getElementById('note').textContent, face: Face.expression, state: Talk.state }));
  check(b1.why === 'backoff' && b1.mins === 1 && /دقيقة/.test(b1.note) && b1.face === 'sad' && b1.state === 'idle', '1011 → back off 1 min: ' + JSON.stringify(b1));
  const n1 = (await ws(page)).length;
  await feed(page, 'speech', 900); await silenceFor(page, 300);
  check((await ws(page)).length === n1, 'no session while backing off');
  await page.evaluate(() => { Talk.S.offUntil = Date.now() - 1; }); await page.waitForTimeout(1200);
  await page.evaluate(() => Talk.open(Ears.n, null, 'test')); await page.waitForTimeout(400);
  check(await page.evaluate(() => Math.round((Talk.S.offUntil - Date.now()) / 60000)) === 2, 'the second 1011 → 2 min');
  await page.evaluate(() => { Talk.S.offUntil = Date.now() - 1; window.__wsMode = 'daily'; }); await page.waitForTimeout(1200);
  await page.evaluate(() => Talk.open(Ears.n, null, 'test')); await page.waitForTimeout(400);
  const d1 = await page.evaluate(() => ({ why: Talk.why(), reset: Talk.S.offUntil, note: document.getElementById('note').textContent, base: Face.baseMood,
    cairo: new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' }).format(new Date(Talk.S.offUntil)) }));
  check(d1.why === 'day' && /١٠ الصبح/.test(d1.note) && d1.base === 'sad' && /^10:(00|1\d|0\d)$/.test(d1.cairo), 'a daily quota → off till 10:00 Cairo: ' + JSON.stringify(d1));

  fails.push(...errs);
  await b.close();
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors');
})();
