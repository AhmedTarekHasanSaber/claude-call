// Farida's silent self test on the real page (selftest.js, Dec 22 night): the house hands her made-up sentences, her ears hear
// them instead of the mic, the whole way runs (her name at the NAS, the session, his words, her answer) without a sound, without
// a tool, without a trace in her memory, and what happened when goes back. The NAS, the bridge and Gemini Live are faked.
// Run: node farida/tests/selftest_ui.js   (also run by page_ui.js; prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm' };
const fails = []; let n = 0; const check = (ok, what) => { n++; if (!ok) fails.push(what); };
/** a voiced second of `hz` as base64 mu-law, 16 kHz */
function clip(hz, sec) {
  const out = Buffer.alloc(Math.round(16000 * sec));
  for (let i = 0; i < out.length; i++) {
    let v = Math.round(32767 * (.2 * Math.sin(i * 2 * Math.PI * hz / 16000) + .08 * Math.sin(i * 6 * Math.PI * hz / 16000) + (Math.random() - .5) * .01)); const s = v < 0 ? 0x80 : 0; if (s) v = -v; v = Math.min(v, 32635) + 132;
    let e = 7; for (let m = 0x4000; !(v & m) && e > 0; m >>= 1) e--; out[i] = ~(s | (e << 4) | ((v >> (e + 3)) & 15)) & 255;
  }
  return out.toString('base64');
}
async function open(b, nas) {
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  const js = (route, o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url()), p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      const q = p.slice(4);
      if (req.method() === 'POST') { const body = JSON.parse(req.postData() || '{}'); nas.posts.push({ path: q, body }); return js(route, q === 'farida/hear' ? { text: nas.heard, name: true, sure: true, id: 'h1', ms: 200 } : { ok: true }); }
      if (q === 'farida/conf.json') return js(route, nas.conf); if (q === 'farida/hb') return js(route, nas.hb); if (q === 'farida/out') return js(route, []);
      if (q === 'farida/selftest') { nas.asked = (nas.asked || 0) + 1; return js(route, nas.job); }
      if (q === 'farida/home.json') return js(route, { t: Date.now() / 1000, app: 1 });
      return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.route('https://generativelanguage.googleapis.com/**', (route) => js(route, { candidates: [{ content: { parts: [{ text: '{}' }] } }] }));
  await page.addInitScript(() => {
    window.__nat = [];
    window.FaridaNative = { version: () => 64, savePhoto: () => 'ok', cams: () => {}, update: () => {}, owner: () => true, brightness: () => {}, log: () => {}, audioMode: () => {}, wifiAwake: (on) => { window.__nat.push('wifi ' + on); window.__awake = on; return on ? 'on' : 'off'; },
      nasPost: (id, p, json) => { fetch('nas/' + p, { method: 'POST', body: json }).then(async (r) => window.__nasCb(id, r.status, await r.text())); } };
  });
  await page.addInitScript(require('./fake_live.js'));
  await page.goto('https://farida.app/index.html?noears&day');
  // the room: a TV that never stops, into her ears all the time (10 pieces a second)
  await page.evaluate(() => { window.__room = 0; setInterval(() => { const x = new Float32Array(1600); for (let i = 0; i < x.length; i++) x[i] = .3 * Math.sin(i * 2 * Math.PI * 900 / 16000); Ears.push(x, 16000); window.__room++; }, 100); Ears.state = 'on'; });
  return { page, errs };
}
/** how much of `hz` is in 16 kHz PCM16 pieces (base64) */
const tone = (page, hz) => page.evaluate((hz) => {
  let re = 0, im = 0, all = 0, k = 0;
  for (const w of window.__ws) for (const m of w.sent) { const a = m.realtimeInput && m.realtimeInput.audio; if (!a) continue; const b = atob(a.data); for (let i = 0; i + 1 < b.length; i += 2) { let v = b.charCodeAt(i) | (b.charCodeAt(i + 1) << 8); if (v > 32767) v -= 65536; re += v * Math.cos(k * 2 * Math.PI * hz / 16000); im += v * Math.sin(k * 2 * Math.PI * hz / 16000); all += v * v; k++; } }
  return k ? (re * re + im * im) / k / Math.max(1, all) : 0;
}, hz);
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const nas = { posts: [], heard: 'يا فريدة الساعة كام', conf: { key: 'test-key-not-real-0000', voice: 'Kore', lang: 'ar', v: 3 }, hb: { t: Date.now() / 1000, problems: [] },
    job: { id: 77, name: 'b/one', ready: true, force: true, steps: [{ name: 'time', clip: clip(180, 1.2), wait: 8000, gap: 600 }, { name: 'follow', clip: clip(200, 1), wait: 8000 }] } };
  const { page, errs } = await open(b, nas);
  await page.waitForFunction(() => window.Talk && Talk.S.conf && Talk.S.conf.key, null, { timeout: 15000 }); await page.waitForTimeout(500);
  await page.evaluate(() => { window.__live.heard = 'الساعة كام'; window.__live.said = 'تسعة ونص'; window.__live.ms = 500; });
  // his house's order comes with her conf, once
  nas.conf = Object.assign({}, nas.conf, { acts: [{ id: 5, cmd: 'selftest', arg: '' }] }); await page.evaluate(() => Talk.loadConf());
  await page.waitForFunction(() => Talk.S.test && Talk.S.state === 'open' && Talk.S.live && Talk.S.live.begun && window.__ws.talk(), null, { timeout: 15000 });
  const mid = await page.evaluate(() => ({ gain: Talk.S.live.outGain.gain.value, cover: !!document.getElementById('selftest'), room: window.__room }));
  check(mid.gain === 0, 'her speaker is at zero: ' + mid.gain); check(mid.cover, 'the screen is covered'); check(mid.room > 5, 'the room is loud all the time');
  await page.evaluate(() => window.__ws.talk().recv({ toolCall: { functionCalls: [{ id: 't1', name: 'send_command', args: { text: 'اقفل التكييف' } }] } }));
  await page.waitForFunction(() => !Talk.S.test, null, { timeout: 40000 }); await page.waitForTimeout(400);
  const r = nas.posts.filter((x) => x.path === 'farida/selftest').map((x) => x.body)[0] || { steps: [] };
  check(nas.asked === 1 && r.id === 77 && r.why === '' && r.ready === true && r.v === '64', 'one job, sent back with its number: ' + JSON.stringify([nas.asked, r.id, r.why, r.ready, r.v]));
  check(r.steps.length === 2 && r.steps.map((s) => s.name).join() === 'time,follow', 'both sentences: ' + r.steps.map((s) => s.name));
  const [a, f] = r.steps.concat([{}, {}]), am = a.ms || {}, fm = f.ms || {};
  check(am.hit != null && am.up != null && (am.soon || am.ask) != null && am.first >= (am.soon || am.ask) && am.aloud >= am.first && am.aloud < 6000, 'when each thing happened: ' + JSON.stringify(am));
  check(fm.hit == null && (fm.soon || fm.ask) != null && fm.aloud != null, 'the second one in the same talk: ' + JSON.stringify(fm));
  check((a.words || []).join(' ').includes('me: الساعة كام') && (a.words || []).join(' ').includes('ai: تسعة ونص'), 'what was heard and said: ' + JSON.stringify(a.words));
  check(r.steps.some((s) => (s.tools || []).join().includes('send_command')) && !nas.posts.some((x) => x.path === 'farida/cmd'), 'a tool is written down, never run');
  check((await tone(page, 900)) < .02, 'nothing of the room went to Google: ' + (await tone(page, 900)).toFixed(4));
  check(!nas.posts.some((x) => /farida\/(talk|mind|heard)/.test(x.path)), 'nothing in her memory: ' + nas.posts.map((x) => x.path).filter((x, i, l) => l.indexOf(x) === i));
  const end = await page.evaluate(() => ({ st: Talk.state, t: Ears.test, cover: !!document.getElementById('selftest'), last: !!Talk.S.last, why: SelfTest.why({}) }));
  check(end.st === 'idle' && !end.t && !end.cover && !end.last, 'all as it was after it: ' + JSON.stringify(end)); check(end.why === 'somebody is there', 'the room talks: not now (' + end.why + ')');
  // refused and said so: the power press; the same order never twice
  await page.evaluate(() => { window.FaridaAsleep = true; }); nas.conf.acts = [{ id: 5, cmd: 'selftest' }, { id: 6, cmd: 'selftest' }]; nas.job = Object.assign({}, nas.job, { id: 78, force: false }); await page.evaluate(() => Talk.loadConf());
  for (let i = 0; i < 50 && nas.posts.filter((x) => x.path === 'farida/selftest').length < 2; i++) await page.waitForTimeout(100);
  const l = nas.posts.filter((x) => x.path === 'farida/selftest').map((x) => x.body); check(l.length === 2 && l[1].why === 'power' && !l[1].steps.length, 'not while his power press holds: ' + JSON.stringify(l.slice(1).map((x) => x.why)));
  // her line (Dec 23, `house farida selftest net`): only how long it takes. She is silent, he is there, the room talks: it runs all the same, and nothing is heard, said or shown
  await page.evaluate(() => { window.FaridaAsleep = false; Shush.on('test'); window.__live.ms = 200; window.__starts.length = 0; }); const w0 = await page.evaluate(() => window.__ws.length);
  nas.conf.acts = [{ id: 7, cmd: 'selftest' }]; nas.job = { id: 79, name: 'net', net: { kinds: ['bare', 'hers', 'awake', 'blob'], asks: 2 }, steps: [] }; await page.evaluate(() => Talk.loadConf());
  await page.waitForFunction((n) => window.__ws.length > n, w0, { timeout: 15000 }); check(await page.evaluate(() => !document.getElementById('selftest') && Shush.silent && Talk.S.state === 'idle' && !Ears.test), 'her line: nothing on the screen, still silent, no talk');
  for (let i = 0; i < 260 && nas.posts.filter((x) => x.path === 'farida/selftest').length < 3; i++) await page.waitForTimeout(100);
  const net = (nas.posts.filter((x) => x.path === 'farida/selftest').map((x) => x.body)[2] || {}).net || {}, two = (net.voice || [])[1] || { asks: [] };
  check(net.lan && net.lan.length === 8 && net.lan.every((x) => x >= 0) && net.web.length === 6 && net.web.every((x) => x >= 0) && net.lan2.length === 8 && net.web2.length === 6 && net.awake === 'on' && !net.err, 'the way to the house and to Google: ' + JSON.stringify([net.lan, net.web, net.err]));
  check((net.voice || []).map((x) => x.kind).join() === 'bare,hers,awake,blob' && net.voice.every((x) => x.open > 0 && x.ready >= x.open && x.asks.length === 2 && x.asks.every((q) => q.ack >= 0 && q.first >= q.ack && q.done >= q.first)), 'four sessions, two asks each: ' + JSON.stringify(net.voice));
  check((net.pen || []).length === 2 && net.pen.every((x) => x[0] > 0 && x[1] >= x[0]), 'the one that writes: ' + JSON.stringify(net.pen)); check(net.still && net.still.length === 4 && net.still[3] > 3000 && net.eyes && net.eyes[0] > 5 && net.looks, 'how long the page stood still, her eyes, her looks: ' + JSON.stringify([net.still, net.eyes, net.looks]));
  const sys = await page.evaluate((n) => window.__ws.slice(n).filter((w) => !w.pen).map((w) => [w.sent[0].setup.systemInstruction.parts[0].text.length, (w.sent[0].setup.tools || []).length, w.readyState]), w0);
  check(sys.length === 4 && sys[0][0] < 100 && sys[1][0] > 2000 && sys[1][1] > 0 && sys.every((x) => x[2] === 3), 'one bare, three like hers, all closed: ' + JSON.stringify(sys));
  check(await page.evaluate(() => window.__starts.length === 0 && Shush.silent && !Talk.S.test && window.__awake === false), 'not a sound of it, and the Wi-Fi is let go'); check(two.asks.every((q) => q.kb > 0), 'how much came: ' + JSON.stringify(two.asks));
  // who keeps the page busy (build 76, `house farida selftest still`): by the line of hers that started it, then the same with no looks
  await page.addScriptTag({ content: 'setInterval(function () { const t = performance.now(); while (performance.now() - t < 70); }, 300);\n//# sourceURL=https://farida.app/slowpoke.js' });
  nas.conf.acts = [{ id: 8, cmd: 'selftest' }]; nas.job = { id: 80, name: 'still', net: { still: 3 }, steps: [] }; await page.evaluate(() => Talk.loadConf());
  for (let i = 0; i < 160 && nas.posts.filter((x) => x.path === 'farida/selftest').length < 4; i++) await page.waitForTimeout(100);
  const sl = (nas.posts.filter((x) => x.path === 'farida/selftest').map((x) => x.body)[3] || {}).net || {}, bz = sl.busy || { by: [], long: [] };
  check(bz.by.length > 3 && bz.by[0][0] === 'i slowpoke:1' && bz.by[0][1] >= 5 && bz.by[0][2] >= 350 && bz.long && bz.long[0] >= 5 && bz.not[0] <= bz.long[0] / 2, 'who keeps the page busy: ' + JSON.stringify(bz));
  check(bz.by.some((x) => /^f face:/.test(x[0])) && bz.by.some((x) => /^i talk:/.test(x[0])), 'her eyes and her talk are in it: ' + JSON.stringify(bz.by));
  check(sl.still && sl.still[3] > 2500 && sl.none && sl.none.still[3] > 1500 && sl.none.busy.by.length > 3 && !sl.voice.length && !sl.lan.length, 'only that, then with no looks: ' + JSON.stringify([sl.still, (sl.none || {}).still]));
  check(await page.evaluate(() => !Busy.on && Faces.S.holdTill === 0 && !/Busy|timed/.test(String(window.__nasCb))), 'all as it was after it');
  check(!errs.length, 'page errors: ' + errs.slice(0, 3).join(' | '));
  await b.close();
  if (fails.length) { console.log(fails.length + ' of ' + n + ' failed:\n - ' + fails.join('\n - ')); process.exit(1); }
  console.log('no errors (' + n + ' checks)');
})();
