// Farida 2: she talks face to face (he said Dec 19; the engine of Dec 22). The tablet page in Chromium with the NAS, the
// native bridge and Google faked (fake_live.js): her voice on one socket, her ears at Google on another. No key → sleepy
// + the line about his phone app; the mic refused; her name opens a talk: his sound goes to her ears between our marks and
// she is asked in writing; the prompt and the 13 tools; screens and faces; a command to the house once, and its answer when
// she is free; only HIS goodbye ends it; a tap; Google's limits (next voice, back-off, the day's); Google's ears refused.
// Run: node farida/tests/voice_ui.js   (also run by page_ui.js; prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm' };
const KEY = 'test-key-not-real-0000';
const FIRST = 'gemini-2.5-flash-native-audio-preview-09-2025', SECOND = 'gemini-2.5-flash-native-audio-preview-12-2025';

async function open(b, nas, query) {
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url());
    const p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      const q = p.slice(4), json = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (req.method() === 'POST') {
        const body = JSON.parse(req.postData() || '{}'); nas.posts.push({ path: q, body });
        if (q === 'farida/cmd') return json({ ok: true, id: body.id });
        if (q === 'farida/devices') return json(body.op === 'net'
          ? { net: [{ mac: 'aa:01', name: 'Kid-Phone', on: true }, { mac: 'aa:02', name: 'DESKTOP-PC1' }] } : { result: '✓ تم' });
        return route.fulfill({ status: 404, body: '{}' });
      }
      if (q === 'farida/conf.json') return json(nas.conf);
      if (q === 'farida/hb') return json(nas.hb);
      if (q === 'farida/out') { const since = +u.searchParams.get('since') || 0; return json(nas.out.filter((x) => x.t > since)); }
      if (q === 'farida/home.json') return json({ t: Date.now() / 1000, app: 1 });
      return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  // the name check (Dec 19 wake gate): a short generateContent that writes the burst down; here it says what nas.said says
  await page.route('https://generativelanguage.googleapis.com/**', (route) => {
    nas.checks = (nas.checks || 0) + 1;
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ text: nas.said || 'يا فريدة', called: false }) }] } }] }) });
  });
  await page.addInitScript(() => {
    window.__nat = [];
    window.FaridaNative = { version: () => 2, cams: () => window.__nat.push('cams'), update: (v) => window.__nat.push('update ' + v), owner: () => false,
      brightness: () => {}, log: () => {}, audioMode: (on) => window.__nat.push('audio ' + on),
      nasPost: (id, p, json) => { window.__nat.push('post ' + p);   // the real bridge posts from Java; here through the page's fetch
        fetch('nas/' + p, { method: 'POST', body: json }).then(async (r) => window.__nasCb(id, r.status, await r.text())); } };
  });
  await page.addInitScript(require('./fake_live.js'));
  // Google refusing by model: window.__refuse = [[pattern, code, reason]], the first that matches closes the socket
  await page.addInitScript(() => {
    window.__refuse = [];
    const Fake = window.WebSocket;
    window.WebSocket = class extends Fake {
      send(d) {
        const m = JSON.parse(d), r = m.setup && window.__refuse.find((x) => new RegExp(x[0]).test(m.setup.model));
        if (!r) return super.send(d);
        this.sent.push(m); this.model = m.setup.model.replace('models/', ''); this.pen = /transcribe/.test(this.model); this.waiting = false; this.taken = Date.now();
        setTimeout(() => this.shut(r[1], r[2]), 15);
      }
    };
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
/** he says something: Google's ears will write `text` down */
async function he(page, text) { await page.evaluate((t) => { window.__live.heard = t; }, text); await feed(page, 'speech', 900); await silenceFor(page, 1800); }
const until = (page, fn, arg, ms) => page.waitForFunction(fn, arg, { timeout: ms || 8000 }).then(() => true, () => false);
/** her answer is over and played out */
const rested = (page) => until(page, () => Talk.state === 'open' && !Talk.S.turn && !Talk.S.waitAt && !(Talk.S.live.speaking || Talk.S.live.remainingMs > 0));
/** every socket: {model, pen, url, setup, sent} */
const socks = (page) => page.evaluate(() => window.__ws.map((w) => ({ model: w.model, pen: !!w.pen, url: w.url, setup: (w.sent[0] || {}).setup || {}, sent: w.sent })));
const talkSock = (page) => page.evaluate(() => { const w = window.__ws.talk(); return w ? { model: w.model, sent: w.sent } : { sent: [] }; });
const asked = (s) => s.sent.filter((m) => m.clientContent && m.clientContent.turnComplete).map((m) => m.clientContent.turns[0].parts.map((p) => p.text || '').join(' '));
const sounds = (s) => s.sent.filter((m) => m.realtimeInput && m.realtimeInput.audio).map((m) => Buffer.from(m.realtimeInput.audio.data, 'base64'));
const samples = (s) => sounds(s).reduce((a, x) => a + x.length / 2, 0);
const marks = (s) => s.sent.filter((m) => m.realtimeInput).map((m) => Object.keys(m.realtimeInput)[0]).filter((k, i, l) => !(k === 'audio' && l[i - 1] === 'audio')).join(' ');
const toolCall = (page, name, args) => page.evaluate(([name, args]) => { window.__ws.talk().recv({ toolCall: { functionCalls: [{ id: 'c-' + name, name, args }] } }); }, [name, args]);
/** her last answer to that tool: {response: {result}, scheduling} */
const lastResp = async (page, name) => (await talkSock(page)).sent.filter((m) => m.toolResponse).flatMap((m) => m.toolResponse.functionResponses).filter((x) => x.name === name).pop() || { response: {} };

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
    await silenceFor(page, 600); await feed(page, 'speech', 900); await silenceFor(page, 2500);
    check((await socks(page)).length === 0, 'no key: his voice opens no session');
    fails.push(...errs); await page.close();
  }

  // 1b. mic and camera refused: nothing breaks, she says she can't hear him
  {
    const nas = { conf: { key: KEY, voice: 'Kore', lang: 'ar', call: '', v: 1 }, hb: {}, out: [], posts: [] };
    const { page, errs } = await open(b, nas, '?day');
    await page.waitForTimeout(2000);
    const st = await page.evaluate(() => ({ ears: Ears.state, cam: Senses.cam, why: Talk.why(), note: document.getElementById('note').textContent }));
    check(/NotAllowed/.test(st.ears) && /NotAllowed/.test(st.cam) && st.why === 'nomic' && /المايك/.test(st.note), 'mic refused: ' + JSON.stringify(st));
    await page.mouse.click(640, 380); await page.waitForTimeout(800);
    check((await socks(page)).length === 0, 'mic refused: no session');
    fails.push(...errs); await page.close();
  }

  // 2. with the key: her name opens a talk (?nowarm: no session waits beside it, so sessions can be counted)
  const nas = { conf: { key: KEY, voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 3 }, posts: [], out: [], said: 'يا فريدة الساعة كام',
    hb: { t: Date.now() / 1000 - 60, today_mb: 1500, month_mb: 90000, month_from: '15', problems: [], net_on: 12, u: null } };
  const { page, errs } = await open(b, nas, '?noears&day&nowarm');
  await page.waitForTimeout(1200);
  check(await page.evaluate(() => Talk.why() === '' && Face.baseMood === null && !document.getElementById('note').classList.contains('on')), 'with the key she is awake');
  await silenceFor(page, 1000);
  check(await page.evaluate(() => Ears.n > 0), 'ears counted frames');
  await he(page, 'فريدة الساعة كام');
  await until(page, () => (window.__ws.talk() || { sent: [] }).sent.some((m) => m.clientContent));
  await rested(page);
  let all = await socks(page);
  const voices = () => all.filter((w) => !w.pen), pens = () => all.filter((w) => w.pen);
  check(voices().length === 1 && pens().length === 1 && nas.checks >= 1, 'speech with her name opens one talk (after the name check): voice ' + voices().length + ' / ears ' + pens().length + ' / checks ' + nas.checks);
  const voice = voices()[0] || { setup: {}, sent: [] }, pen = pens()[0] || { setup: {}, sent: [] };
  check(voice.model === FIRST && pen.model === 'gemini-transcribe-live-1', 'the phone\'s voice first, and her ears at Google: ' + voice.model + ' / ' + pen.model);
  const ourMarks = (w) => ((w.setup.realtimeInputConfig || {}).automaticActivityDetection || {}).disabled === true;
  check(ourMarks(voice) && ourMarks(pen), 'our own marks on both sockets (Google\'s detection off)');
  check(all.every((w) => w.url.includes('key=' + KEY)), 'the key from the NAS conf');
  const sys = ((voice.setup.systemInstruction || {}).parts || [{}])[0].text || '';
  check(/face to face/.test(sys) && /never a phone call/.test(sys) && /everyday Cairo Egyptian Arabic/.test(sys) && /يا باشا/.test(sys) && !/صاحب التليفون اتصل بيك/.test(sys), 'the tablet prompt (face to face, his name, English for the model and Egyptian from her: 24.40)');
  check(voice.setup.generationConfig && voice.setup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName === 'Kore', 'the voice from his phone');
  const names = ((voice.setup.tools || [{}])[0].functionDeclarations || []).map((d) => d.name).sort().join(',');
  check(names === 'countdown,desk,device_internet,draw,forget,house_status,meet,my_tickets,news_bulletin,open_app,people,play,remember,send_command,show_screen,stay_quiet,take_photo,tv', 'exactly the 18 declared tools, none for her face (looks.js does it): ' + names);
  // his sound goes to her ears only: the quiet just before his first word (the pre-roll), his whole second, between our marks
  const heard1 = Buffer.concat(sounds(pen)), rms = (from, to) => { let s = 0; for (let i = from; i < to && i < heard1.length / 2; i++) s += (heard1.readInt16LE(i * 2) / 32768) ** 2; return Math.sqrt(s / (to - from)); };
  check(samples(pen) >= 16000 * 1.3 && rms(0, 1600) < .05 && rms(8000, 12800) > .1, `pre-roll first, then his words: ${samples(pen)} samples, rms of the first 100 ms ${rms(0, 1600).toFixed(3)}, then ${rms(8000, 12800).toFixed(3)}`);
  check(marks(pen) === 'activityStart audio activityEnd', 'his turn between our marks, the room\'s quiet after it held back: ' + marks(pen));
  check(!sounds(voice).length, 'her voice never gets his sound');
  check(asked(voice).length === 1 && /فريدة الساعة كام/.test(asked(voice)[0]), 'she is asked once, with his words in writing (she doesn\'t speak first): ' + JSON.stringify(asked(voice)));
  const aloud = await page.evaluate(() => ({ starts: window.__starts.length, tl: Talk.S.tl.join(' | ') }));
  check(aloud.starts > 0 && /aloud/.test(aloud.tl), 'she answers aloud: ' + JSON.stringify(aloud));
  check(await page.evaluate(() => window.__nat.includes('audio true') && document.getElementById('ears').className === 'cloud'), 'audio mode on + her cyan ear while the talk is open');
  // he speaks again: his voice goes on to her ears at once, without her name
  await he(page, 'افتح التلفزيون يا فريدة'); await rested(page);
  all = await socks(page);
  check(voices().length === 1 && asked(voices()[0]).some((t) => /افتح التلفزيون يا فريدة/.test(t)) && samples(pens()[0]) >= samples(pen) + 16000,
    'he speaks again: the same talk, his next words reach her: ' + JSON.stringify(asked(voices()[0])));

  // 3. send_command through the NAS (the native bridge's POST), once, however often she calls it
  await toolCall(page, 'send_command', { command: 'افتح التلفزيون' }); await page.waitForTimeout(600);
  const cmd = nas.posts.find((x) => x.path === 'farida/cmd');
  check(cmd && cmd.body.text === 'افتح التلفزيون' && /افتح التلفزيون يا فريدة/.test(cmd.body.said) && cmd.body.id, 'cmd to the NAS: ' + JSON.stringify(cmd));
  check(await page.evaluate(() => window.__nat.includes('post farida/cmd')), 'the POST went through the native bridge');
  check(/بعته/.test((await lastResp(page, 'send_command')).response.result), 'send_command says «بعته»');
  await rested(page);
  await toolCall(page, 'send_command', { command: 'افتح التلفزيون' }); await page.waitForTimeout(600);
  check(/اتبعت قبل كده/.test((await lastResp(page, 'send_command')).response.result) && nas.posts.filter((x) => x.path === 'farida/cmd').length === 1, 'the same request once');
  // … and the house's answer reaches her when she is free: not over her own words
  await rested(page);
  await page.evaluate(() => { window.__live.ms = 6000; });
  await he(page, 'احكيلي حكاية');
  const busy = await until(page, () => Talk.S.live.remainingMs > 2000);
  const answered = () => page.evaluate(() => /البيت رد على طلبه/.test(window.__ws.told(window.__ws.talk())));
  nas.out.push({ id: cmd && cmd.body.id, t: Date.now() / 1000, kind: 'answer', text: 'التلفزيون اشتغل' });
  const came = await until(page, () => Talk.S.tells.length > 0, null, 5000);
  const early = await answered(), left = await page.evaluate(() => Talk.S.live.remainingMs);
  check(busy && came && !early && left > 0, 'the house answer waits while she speaks: ' + JSON.stringify({ busy, came, early, left }));
  await page.evaluate(() => { window.__live.ms = 300; });
  await until(page, () => /البيت رد على طلبه/.test(window.__ws.told(window.__ws.talk())), null, 12000);
  const told = asked(await talkSock(page)).filter((t) => /البيت رد على طلبه/.test(t));
  check(told.length === 1 && /التلفزيون اشتغل/.test(told[0]), 'then it is told to her (clientContent): ' + JSON.stringify(told));
  check(await page.evaluate(() => Object.keys(Talk.S.pending).length === 0), 'the answered command is no longer pending');
  await rested(page);

  // 4. house_status from the NAS's heartbeat, in the phone's words; device_internet with the NAS's list
  // build 141 (he said Dec 27: she told his little girl of the network in a game): to him alone
  const front = (l) => page.evaluate((l) => { clearInterval(window.__fr); FaridaPlug.present = () => l.map(([who, pid]) => ({ who, pid, last: Date.now() })); const go = () => l.forEach(([who, pid]) => FaridaPlug.emit('seen', { who, pid })); go(); window.__fr = setInterval(go, 1000); }, l);   // (who is there now, at once: a face that left counts 15 s more)
  const news = async (t) => { nas.out.push({ id: '', t: Date.now() / 1000, kind: 'report', text: t }); await page.waitForTimeout(3600); return asked(await talkSock(page)).some((x) => x.includes(t)); };
  await front([['known', 'kid1']]);
  await toolCall(page, 'house_status', {}); await page.waitForTimeout(900);
  const kidHs = (await lastResp(page, 'house_status')).response.result || '';
  check(/لصاحب البيت بس/.test(kidHs) && !/1\.5|جيجا/.test(kidHs), 'a child in front asks of the house: not a number of it: ' + kidHs.slice(0, 90));
  const p0 = nas.posts.filter((x) => x.path === 'farida/cmd').length;
  await toolCall(page, 'send_command', { command: 'شوفي مين بيسحب نت كتير' }); await page.waitForTimeout(700);
  check(nas.posts.filter((x) => x.path === 'farida/cmd').length === p0, '... and nothing is asked of the house for her');
  await page.evaluate(() => { Talk.S.asks = ['اقطعي النت عن موبايل الولاد']; });
  await toolCall(page, 'device_internet', { device: 'Kid-Phone', action: 'pause', minutes: 30 }); await page.waitForTimeout(1500);
  check(!nas.posts.some((x) => x.path === 'farida/devices' && x.body.what === 'pause') && /لصاحب البيت بس/.test((await lastResp(page, 'device_internet')).response.result), 'a child orders the internet off: nothing is done');
  await toolCall(page, 'send_command', { command: 'اعملي ريستارت للراوتر' }); await page.waitForTimeout(700);
  check(nas.posts.filter((x) => x.path === 'farida/cmd').length === p0, '... nor the router');
  check(!(await news('خط النت الأول رجع يشتغل')), "the house's own news in a child's talk: not said");
  check(await page.evaluate(() => Talk.S.unsaid.some((x) => x.his) && FaridaHis.S.held > 0), '... it waits for him');
  await front([['owner', 'me'], ['known', 'kid1']]); check(!(await news('الراوتر اتصلح')), 'he and a child in front: not said either');
  await rested(page); await front([['owner', 'me']]);
  const him = await page.evaluate(() => JSON.stringify([FaridaHis.alone(), FaridaHis.asks(Talk.S.cur), FaridaPlug.present(), Date.now() - FaridaPlug.lastSeen('owner'), FaridaVoices.whose(Talk.S.cur)]));
  check(/^\[true,true/.test(him), 'he alone in front: ' + him);
  await toolCall(page, 'house_status', {}); await page.waitForTimeout(600);
  const hs = (await lastResp(page, 'house_status')).response.result || '';
  check(/النت النهارده: 1.5 جيجا/.test(hs) && /12 أجهزة/.test(hs) && /قوله اللي سأل عليه بس/.test(hs), 'house_status: ' + hs.slice(0, 120));
  check(await page.evaluate(() => FaridaGames.busy) && !(await news('النت رجع سريع')), 'a game is on: not said even with him in front');
  await page.evaluate(() => { FaridaGames.end('t'); Talk.S.playAt = 0; }); await rested(page);
  check(await news('الخط التاني رجع'), 'he alone, no game: the news is said');
  await rested(page);
  await page.evaluate(() => { Talk.S.asks = ['اقطعي النت عن موبايل الولاد نص ساعة']; });   // (the internet moves only when he spoke of it, 24.44)
  await toolCall(page, 'device_internet', { device: 'Kid-Phone', action: 'pause', minutes: 30 }); for (let i = 0; i < 30 && !nas.posts.some((x) => x.path === 'farida/devices' && x.body.what === 'pause'); i++) await page.waitForTimeout(100);   // (she waits ≤ 0.8 s for his words to be clear first)
  const pz = nas.posts.find((x) => x.path === 'farida/devices' && x.body.what === 'pause');
  check(pz && pz.body.mac === 'aa:01' && pz.body.minutes === 30, 'device_internet pause through the NAS: ' + JSON.stringify(pz));
  await rested(page);

  // 5. show_screen: she fetches the clock (an animation) and brings her face back; face moods
  await toolCall(page, 'show_screen', { name: 'clock' }); await page.waitForTimeout(1600);
  const sc = await page.evaluate(() => ({ mode: FaridaUI.mode, anim: FaridaUI.lastAnim, full: Face.full }));
  const r1 = await lastResp(page, 'show_screen');
  check(sc.mode === 'clock' && sc.anim && sc.anim.name === 'clock' && !sc.full && r1.scheduling === 'SILENT' && !r1.response.scheduling, 'show_screen clock: ' + JSON.stringify([sc, r1]));
  await toolCall(page, 'show_screen', { name: 'face' }); await page.waitForTimeout(1200);
  check(await page.evaluate(() => FaridaUI.mode === 'face' && Face.full && FaridaUI.lastAnim.name === 'face'), 'show_screen face: back to her face');
  await toolCall(page, 'face', { mood: 'shy' }); await page.waitForTimeout(200);
  check(await page.evaluate(() => Face.expression === 'shy'), 'face shy');
  check((await lastResp(page, 'face')).scheduling === 'SILENT', 'face answers SILENT');
  await toolCall(page, 'face', { mood: 'love' }); await page.waitForTimeout(200);
  check(await page.evaluate(() => Face.expression === 'love'), 'face love (heart eyes)');
  // the phone's tools that aren't hers, should Google still call one: nothing goes to the house and the talk goes on
  const posts = nas.posts.length;
  await toolCall(page, 'reply_house', { answer: 'أيوه' }); await toolCall(page, 'end_call', {}); await page.waitForTimeout(600);
  check((await lastResp(page, 'reply_house')).scheduling === 'SILENT' && nas.posts.length === posts, 'reply_house: no house question on the tablet');
  check(await page.evaluate(() => Talk.state === 'open'), 'end_call from the model closes nothing (the code ends a talk)');

  // 6. her «مع السلامة» never ends the talk; HIS does, once she has answered it
  await page.evaluate(() => { window.__live.said = 'مع السلامة'; });
  await he(page, 'أنا رايح أشرب'); await rested(page); await page.waitForTimeout(500);
  check(await page.evaluate(() => Talk.state === 'open'), 'her own goodbye keeps the talk open');
  await page.evaluate(() => { window.__live.auto = false; });
  await he(page, 'مع السلامة يا فريدة'); await page.waitForTimeout(500);
  check(await page.evaluate(() => Talk.state === 'open'), 'his goodbye: still open till she answers it');
  await page.evaluate(() => { window.__live.auto = true; window.__ws.talk().answer(''); });
  await until(page, () => Talk.state === 'idle');
  const bye = await page.evaluate(() => ({ state: Talk.state, end: Talk.S.lastEnd, audio: window.__nat.filter((x) => /^audio/.test(x)).pop() }));
  check(bye.state === 'idle' && bye.end === 'goodbye' && bye.audio === 'audio false', 'his goodbye, answered, closes the talk: ' + JSON.stringify(bye));

  // 7. a tap on her face: a kept «أيوه؟» of hers at once, nobody at Google is asked (build 91); with none of them she is asked «يا فريدة»
  await until(page, () => window.FaridaKept && FaridaKept.has('here'), null, 9000); await until(page, () => Date.now() - Talk.S.aiAt > 450);   // (her goodbye before has no length here: the tap waits till her voice is over)
  const asks = async () => (await socks(page)).reduce((n, w) => n + asked(w).length, 0), was = await asks(); await page.mouse.click(640, 380); const kept = await until(page, () => Talk.state === 'open' && Talk.S.tl.some((x) => / kept$/.test(x)), null, 4000);
  const k0 = await page.evaluate(() => ({ tl: Talk.S.tl.join(' '), said: Talk.S.herLast || Talk.S.aiTurn, all: (FaridaKept.all ? FaridaKept.all('here') : []).length })); await page.waitForTimeout(1200); check(kept && (await asks()) === was, 'a tap: her kept hello, nothing asked of Google: ' + JSON.stringify([kept, was, await asks(), k0]));
  await page.evaluate(() => { Talk.close('test'); Talk.S.tune.here = false; }); await until(page, () => Talk.state === 'idle'); await page.waitForTimeout(700);
  await page.evaluate(() => { window.__live.said = 'أيوه؟'; });
  const nv = (await socks(page)).filter((w) => !w.pen).length;
  await page.mouse.click(640, 380);
  await until(page, () => Talk.state === 'open' && window.__ws.talk().sent.some((m) => m.clientContent));
  const tap = asked(await talkSock(page));
  check((await socks(page)).filter((w) => !w.pen).length >= nv + 1 && tap.length === 1 && /(^|\n)يا فريدة$/.test(tap[0]), 'a tap opens a talk and asks her «يا فريدة»: ' + JSON.stringify(tap));
  await page.evaluate(() => { Talk.close('test'); delete Talk.S.tune.here; });

  // 8. Google's limits. One voice refused (1011): the next one at once, no back-off
  const state = () => page.evaluate(() => ({ why: Talk.why(), mins: Math.round((Talk.S.offUntil - Date.now()) / 60000), note: document.getElementById('note').textContent,
    face: Face.expression, base: Face.baseMood, state: Talk.state, model: Talk.S.live && Talk.S.live.model, off: Talk.S.offUntil,
    cairo: Talk.S.offUntil ? new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' }).format(new Date(Talk.S.offUntil)) : '' }));
  // as if the rest were over: the talk closed, the voices back, no back-off (and her written lines gone: they win the note)
  const rest = async () => {
    await until(page, () => !Talk.WR.busy && !Talk.WR.showing, null, 30000);
    await page.evaluate(() => { Talk.close('test'); for (const k in Talk.S.aside) delete Talk.S.aside[k]; localStorage.removeItem('faridaAside'); Talk.S.offUntil = 0; Talk.S.offWhy = ''; });
  };
  const tapOpen = () => page.evaluate(() => Talk.open(Ears.n, null, 'test'));
  await page.evaluate((m) => { window.__refuse = [[m, 1011, 'You exceeded your current quota, please check your plan']]; }, FIRST);
  await tapOpen(); await until(page, () => Talk.state === 'open', null, 4000);
  let s1 = await state();
  check(s1.state === 'open' && s1.model === SECOND && s1.why === '' && !s1.off, '1011 on one voice → the next at once: ' + JSON.stringify(s1));
  // all of them refused: back off 1 min, then 2
  await rest();
  await page.evaluate(() => { window.__refuse = [['native-audio|gemini-4', 1011, 'You exceeded your current quota, please check your plan']]; });
  await tapOpen(); await until(page, () => Talk.S.offUntil > 0);
  const b1 = await state();
  check(b1.why === 'backoff' && b1.mins === 1 && /دقيقة/.test(b1.note) && b1.face === 'sad' && b1.state === 'idle', 'all voices 1011 → back off 1 min: ' + JSON.stringify(b1));
  await page.evaluate(() => { Talk.S.backoffTry = Date.now(); });   // her name may try once a minute (build 23): that one is used
  const n1 = (await socks(page)).filter((w) => !w.pen).length;
  await silenceFor(page, 600); await feed(page, 'speech', 900); await silenceFor(page, 2500);
  check((await socks(page)).filter((w) => !w.pen).length === n1, 'no session while backing off: ' + JSON.stringify([(await socks(page)).filter((w) => !w.pen).slice(n1).map((w) => Object.keys(w).slice(0, 8).map((k) => k + ':' + String(w[k]).slice(0, 60))), await page.evaluate(() => [Talk.S.offWhy, Talk.S.offUntil - Date.now(), Talk.state, Talk.S.logs.slice(-14)])]));
  await rest(); await page.waitForTimeout(1200);   // the minute is over and the voices rested
  await tapOpen(); await until(page, () => Talk.S.offUntil > 0);
  const b2 = await state();
  check(b2.why === 'backoff' && b2.mins === 2, 'the second time → 2 min: ' + JSON.stringify(b2));
  // the day's limit: that voice rests till 10:00, the next goes on; all of them → off till 10:00 Cairo
  await rest();
  await page.evaluate((m) => { window.__refuse = [[m, 1011, 'Quota exceeded for metric: requests per day']]; }, FIRST);
  await tapOpen(); await until(page, () => Talk.state === 'open', null, 4000);
  const d0 = await page.evaluate((m) => ({ model: Talk.S.live && Talk.S.live.model, hours: (Talk.S.aside[m] - Date.now()) / 3600000, why: Talk.why(), inList: Talk.voices().includes(m),
    cairo: new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' }).format(new Date(Talk.S.aside[m] || 0)) }), FIRST);
  check(d0.model === SECOND && !d0.inList && d0.why === '' && /^10:(00|1\d|0\d)$/.test(d0.cairo), 'a daily limit on one voice: it rests for the day: ' + JSON.stringify(d0));
  await rest();
  await page.evaluate(() => { window.__refuse = [['native-audio|gemini-4', 1011, 'Quota exceeded for metric: requests per day']]; });
  await tapOpen(); await until(page, () => Talk.S.offUntil > 0);
  const d1 = await state();
  check(d1.why === 'day' && /١٠ الصبح/.test(d1.note) && d1.base === 'sad' && /^10:(00|1\d|0\d)$/.test(d1.cairo), 'a daily quota on all → off till 10:00 Cairo: ' + JSON.stringify(d1));
  fails.push(...errs); await page.close();

  // 9. Google's ears refused: a voice that hears by itself takes the talk and gets his sound
  {
    const nas2 = { conf: { key: KEY, voice: 'Kore', lang: 'ar', call: '', v: 1 }, posts: [], out: [], hb: {}, said: 'يا فريدة الساعة كام' };
    const { page, errs } = await open(b, nas2, '?noears&day&nowarm');
    await page.waitForTimeout(1200);
    await page.evaluate(() => { window.__refuse = [['transcribe', 1008, 'model not found']]; });
    await silenceFor(page, 1000);
    await he(page, 'فريدة الساعة كام');
    await until(page, () => /aloud/.test(Talk.S.tl.join(' ')), null, 10000);
    const t = await talkSock(page), got = await page.evaluate(() => ({ starts: window.__starts.length, state: Talk.state, tl: Talk.S.tl.join(' | ') }));
    check(t.model === 'gemini-4-live' && samples(t) >= 16000 * 1.3 && /activityStart audio activityEnd/.test(marks(t)), 'ears refused → gemini-4-live gets his sound between our marks: ' + t.model + ' ' + samples(t) + ' ' + marks(t));
    check(((t.sent[0].setup.realtimeInputConfig || {}).automaticActivityDetection || {}).disabled === true, 'our marks on its setup too');
    check(got.starts > 0 && got.state === 'open', 'and she answers aloud: ' + JSON.stringify(got));
    // 10. Dec 23 «حسن فالصوت»: her voice goes out louder and clearer than it came, never clipped, and her mouth's meter is before it
    const l = await page.evaluate(async () => {
      const n = 24000 * 3, c = new OfflineAudioContext(1, n, 24000), bf = c.createBuffer(1, n, 24000), d = bf.getChannelData(0);
      for (let i = 0; i < n; i++) { const t = i / 24000, syl = Math.pow(Math.max(0, Math.sin(2 * Math.PI * 4 * t)), 2) * (.55 + .45 * Math.sin(2 * Math.PI * .7 * t)); for (let k = 1; k < 16; k++) d[i] += syl * Math.sin(2 * Math.PI * 210 * k * t + k * k) / k; }   // syllables of a woman's voice
      const pk = (x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0), rms = (x) => 10 * Math.log10(x.reduce((m, v) => m + v * v, 0) / x.length); const g = .9 / pk(d); for (let i = 0; i < n; i++) d[i] *= g;
      const run = async () => { const c2 = new OfflineAudioContext(1, n, 24000), s2 = c2.createBufferSource(); s2.buffer = bf; const x = Talk.speakerChain(c2); s2.connect(x.input); x.output.connect(c2.destination); s2.start(); return (await c2.startRendering()).getChannelData(0); };
      const was = rms(d), o = await run(), up = rms(o) - was; localStorage.setItem('faridaLoud', '3'); const o3 = await run(); localStorage.removeItem('faridaLoud');
      return { up: +up.toFixed(1), peak: +pk(o).toFixed(2), down: +(rms(o) - rms(o3)).toFixed(1), on: !!(Talk.S.live && Talk.S.live.spk) };
    });
    check(l.up >= 2 && l.up <= 8 && l.peak < 1 && Math.abs(l.down - 3) < .3 && l.on, 'her voice: louder, not clipped, and turned down when it comes back into her mic: ' + JSON.stringify(l));
    // 11. build 141: what waits for him, and the talk he asked of the network in, reach no child who opens the next talk; he alone hears it
    const who = (l) => page.evaluate((l) => { FaridaPlug.present = () => l.map((x) => ({ who: x, pid: x, last: Date.now() })); FaridaPlug.lastSeen = (w) => (l.includes(w) ? Date.now() : 0); }, l);
    const next = async () => { await page.evaluate(() => { Talk.close('test'); Talk.S.offUntil = 0; Talk.S.offWhy = ''; Talk.S.last = { at: Date.now(), who: Talk.S.trWho || [], place: Talk.S.trPlace, his: true, lines: [{ r: 'she', t: 'سحبت 7 جيجا' }] }; Talk.open(null, null, 'tap'); });
      await until(page, () => Talk.state === 'open'); await page.waitForTimeout(3000); return page.evaluate(() => ({ st: Talk.state, w: Talk.S.unsaid.filter((x) => x.his).length, t: Talk.S.tells.some((x) => x.his), last: JSON.stringify(window.__ws.talk().sent).includes('7 جيجا'), said: JSON.stringify(window.__ws.talk().sent).includes('الراوتر التاني وقع') })); };
    await page.evaluate(() => { Talk.S.unsaid = [{ kick: '(البيت بيقول: «الراوتر التاني وقع»)', at: Date.now(), his: 'news' }]; });
    await who(['known']); const kid = await next(); check(kid.st === 'open' && kid.w === 1 && !kid.t && !kid.last && !kid.said, "a child's new talk: not a word of his: " + JSON.stringify(kid));
    await who(['owner']); const him = await next(); check(him.st === 'open' && him.w === 0 && (him.t || him.said), 'his own next talk: it is his to hear: ' + JSON.stringify(him));
    fails.push(...errs); await page.close();
  }

  await b.close();
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors');
})();
