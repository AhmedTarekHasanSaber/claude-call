// His hidden kill switch (build 23, he said Dec 20: «لما ادوس دوسه طويله عال version number يقفل ال app ك hidden kill
// switch»): press and hold her build number (#ver) 1.5 s = a ring fills round it, her eyes close and FaridaNative.quit()
// is called once; a shorter press, a slide away, a double tap on it do nothing (never her single tap / talk, never her
// «silent» double tap); silent mode doesn't stop it. The tablet page in Chromium with the NAS, the bridge and Gemini faked
// (the harness is wake_ui.js's).
// Run: node farida/tests/quit_ui.js   (prints «no errors»)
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
    window.FaridaNative = { version: () => 7, savePhoto: (b64) => { window.__photos.push(b64.length); return 'ok'; }, cams: () => window.__nat.push('cams'), quit: () => window.__nat.push('quit'), update: (v) => window.__nat.push('update ' + v), owner: () => false,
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

const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };
const quits = (page) => page.evaluate(() => window.__nat.filter((x) => x === 'quit').length);
const wsN = (page) => page.evaluate(() => window.__ws.length);
const ver = (page) => page.evaluate(() => { const r = document.getElementById('ver').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; });
const ringState = (page) => page.evaluate(() => { const g = document.getElementById('verRing'), a = g && g.querySelector('.arc');
  return { on: !!g && g.classList.contains('on'), done: !!g && g.classList.contains('done'), off: a ? parseFloat(getComputedStyle(a).strokeDashoffset) : NaN, P: a ? parseFloat(a.style.strokeDasharray) : NaN }; });
async function hold(page, ms, at) { const v = at || await ver(page); await page.mouse.move(v.cx, v.cy); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up(); }

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const mk = () => ({ conf: { key: KEY, voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 3 }, posts: [], out: [], hb: { t: Date.now() / 1000 }, said: '' });
  const { page, errs } = await open(b, mk());
  await page.waitForTimeout(1500);
  await page.evaluate(() => { Talk.S.idleMs = 2500; });

  // 1. her number shows where it always did; a finger finds it a little around it too
  const v = await ver(page);
  const same = await page.evaluate(() => { const css = document.getElementById('verHoldCss'), r1 = document.getElementById('ver').getBoundingClientRect();
    css.disabled = true; const r0 = document.getElementById('ver').getBoundingClientRect(); css.disabled = false;
    return Math.abs(r1.left - r0.left) < .5 && Math.abs(r1.top - r0.top) < .5 && Math.abs(r1.width - r0.width) < .5 && Math.abs(r1.height - r0.height) < .5; });
  check(v.w > 0 && same, 'the build number stays exactly where it shows: ' + JSON.stringify(v));
  const hit = await page.evaluate(([v]) => [[v.cx, v.cy], [v.x - 8, v.cy], [v.cx, v.y - 12], [v.x + v.w + 12, v.cy]].map(([x, y]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest && e.closest('#ver')); }), [v]);
  check(hit.every(Boolean), 'a comfortable touch area round the number: ' + JSON.stringify(hit));
  check(await page.evaluate(() => document.getElementById('ver').getAttribute('data-nodbl') === '1'), 'the number is out of the «silent» double tap');

  // 2. the controls: a tap on her face reaches her face's tap handlers (her wake / talk, face.js + talk.js listen on the
  //    canvas), a double tap on her face = silent (and back). Presses on the number must never reach that canvas.
  await page.evaluate(() => { window.__faceTaps = 0; const cv = document.getElementById('face'); ['pointerdown', 'pointerup'].forEach((k) => cv.addEventListener(k, () => window.__faceTaps++)); });
  await page.mouse.click(640, 400); await page.waitForTimeout(500);
  check(await page.evaluate(() => window.__faceTaps) === 2, 'control: a tap on her face reaches her face: ' + await page.evaluate(() => window.__faceTaps));
  await page.mouse.dblclick(640, 400); await page.waitForTimeout(1200);
  check(await page.evaluate(() => Shush.silent), 'control: a double tap on her face = silent');
  await page.mouse.dblclick(640, 400); await page.waitForTimeout(1200);
  check(await page.evaluate(() => !Shush.silent), 'control: a double tap again = back');
  await page.evaluate(() => { window.__faceTaps = 0; });
  const n0 = await wsN(page);

  // 3. 0.5 s on her number: the ring starts, let go = nothing (no quit, no talk, eyes open, ring gone)
  await page.mouse.move(v.cx, v.cy); await page.mouse.down(); await page.waitForTimeout(300);
  const r0 = await ringState(page);
  check(r0.on && r0.off > 0 && r0.off < r0.P, 'the ring fills while he holds: ' + JSON.stringify(r0));
  await page.waitForTimeout(200); await page.mouse.up(); await page.waitForTimeout(900);
  const r1 = await ringState(page);
  check(await quits(page) === 0 && !r1.on, '0.5 s press: no quit, the ring goes: ' + JSON.stringify(r1));
  check(await page.evaluate(() => !Face.shut && !FaridaUI.kill.quit), 'eyes stay open after a short press');

  // 4. a quick double tap on the number: not silent, no talk; a slide away while holding: nothing
  await page.mouse.dblclick(v.cx, v.cy); await page.waitForTimeout(900);
  check(await page.evaluate(() => !Shush.silent) && await wsN(page) === n0, 'a double tap on the number is not «silent» and opens no talk');
  await page.mouse.move(v.cx, v.cy); await page.mouse.down(); await page.waitForTimeout(400);
  await page.mouse.move(v.cx + 120, v.cy - 120, { steps: 4 }); await page.waitForTimeout(1400); await page.mouse.up(); await page.waitForTimeout(300);
  check(await quits(page) === 0, 'sliding away while holding = nothing');

  // 5 (22.3: it fired by accident 4 times in 4 min). 1.6 s = nothing now; 3.2 s then sliding away = nothing; 3.2 s then
  //    resting 5 s more = nothing; 3.2 s then lifting = quit once, her eyes closed, no talk, not silent, no sleep
  await hold(page, 1700, v); await page.waitForTimeout(400);
  check(await quits(page) === 0, '22.3: a 1.7 s hold no longer quits');
  await page.mouse.move(v.cx, v.cy); await page.mouse.down(); await page.waitForTimeout(3300);
  check(await page.evaluate(() => FaridaUI.kill.armed > 0 && document.getElementById('verRing').classList.contains('done')), '22.3: 3 s = armed (white ring), not quit yet');
  await page.mouse.move(v.cx + 120, v.cy - 120, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(400);
  check(await quits(page) === 0 && await page.evaluate(() => !FaridaUI.kill.armed), '22.3: armed, then slid away: nothing');
  await page.mouse.move(v.cx, v.cy); await page.mouse.down(); await page.waitForTimeout(3300 + 5300); await page.mouse.up(); await page.waitForTimeout(400);
  check(await quits(page) === 0, '22.3: armed, then resting there 5 s more: nothing');
  await page.mouse.move(v.cx, v.cy); await page.mouse.down(); await page.waitForTimeout(1500);
  const rm = await ringState(page);
  check(rm.on && rm.off > 0 && rm.off < rm.P * .75, 'the ring half full mid-hold: ' + JSON.stringify(rm));
  await page.waitForTimeout(1800); await page.mouse.up(); await page.waitForTimeout(500);
  const q = await page.evaluate(() => ({ shut: Face.shut, silent: Shush.silent, sleeping: Face.sleeping, state: Talk.state }));
  check(await quits(page) === 1, '3.3 s hold then lifting calls quit() once: ' + await quits(page));
  check(q.shut && !q.silent && !q.sleeping && q.state === 'idle' && await wsN(page) === n0, 'her eyes closed, no talk, not silent, not asleep: ' + JSON.stringify(q));
  check(await page.evaluate(() => document.getElementById('verRing').classList.contains('done')), 'the ring full at the end');
  await hold(page, 3400, v); await page.waitForTimeout(300);
  check(await quits(page) === 1, 'a second hold while she closes: still one quit');
  // the native side didn't close her (the fake): 10 s later her eyes open and he can try again
  await page.waitForTimeout(10500);
  check(await page.evaluate(() => !Face.shut && !FaridaUI.kill.quit), 'still here 10 s after quit(): eyes open again');
  await hold(page, 3400, v); await page.waitForTimeout(600);
  check(await quits(page) === 2, 'then a new hold quits again');
  check(await page.evaluate(() => window.__faceTaps) === 0, 'no press on the number reached her face (no single tap / talk): ' + await page.evaluate(() => window.__faceTaps));
  check(errs.length === 0, 'page errors: ' + errs.join(' | '));
  await page.close();

  // 7 (Dec 22, he said «لما اضغط click علي ال version يروح يدور عال update»): a short tap on her number = the NAS looks
  //    at GitHub now (home.json ?upd=1) and a newer build is taken at once (FaridaNative.updateNow); words only, no quit
  {
    const b3 = await open(b, mk()), p3 = b3.page;
    await p3.waitForTimeout(1200);
    const hj = [];
    p3.on('request', (r) => { if (/farida\/home\.json/.test(r.url())) hj.push(r.url()); });
    await p3.evaluate(() => { window.__upd = []; FaridaNative.updateNow = (v) => { window.__upd.push(v); return 'go'; }; });
    const v3 = await ver(p3);
    await p3.mouse.click(v3.cx, v3.cy); await p3.waitForTimeout(400);
    check(/بدوّر على نسخة جديدة/.test(await p3.evaluate(() => document.getElementById('toast').textContent)), 'a tap on her number: «بدوّر على نسخة جديدة…»');
    await p3.waitForTimeout(600);
    check(hj.some((u) => /[?&]upd=1\b/.test(u)), 'the NAS is asked to look now (upd=1): ' + hj.join(' '));
    // the NAS has nothing newer (app 1): after its tries she says she is on the newest
    await p3.waitForTimeout(46000);
    check(/أنا على أحدث نسخة/.test(await p3.evaluate(() => document.getElementById('toast').textContent)) && await p3.evaluate(() => window.__upd.length === 0), 'nothing newer: «أنا على أحدث نسخة»');
    // a newer build on the NAS: taken at once
    await p3.route('https://farida.app/nas/farida/home.json*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ t: Date.now() / 1000, app: 999 }) }));
    await p3.mouse.click(v3.cx, v3.cy); await p3.waitForTimeout(1500);
    check(await p3.evaluate(() => JSON.stringify(window.__upd)) === '[999]', 'a newer build: updateNow(999): ' + await p3.evaluate(() => JSON.stringify(window.__upd)));
    check(/لقيت النسخة 999/.test(await p3.evaluate(() => document.getElementById('toast').textContent)), 'she says she found it');
    check(await quits(p3) === 0 && await p3.evaluate(() => !Shush.silent) && await wsN(p3) === 0, 'a tap: no quit, not silent, no talk');
    check(b3.errs.length === 0, 'page errors (update tap): ' + b3.errs.join(' | '));
    await p3.close();
  }

  // 6. in silent mode (restored from before a restart): the hold still quits, silent stays, nothing said
  const b2 = await open(b, mk(), '?noears&nohear&day&silent');
  const p2 = b2.page;
  await p2.evaluate(() => Shush.on('test')); await p2.waitForTimeout(1200);
  check(await p2.evaluate(() => Shush.silent), 'silent on (page 2)');
  // Dec 22: the crossed-out speaker in a circle shows while silent, and goes when she talks again
  const silBox = () => p2.evaluate(() => { const e = document.getElementById('sil'), r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return { on: e.classList.contains('on'), w: Math.round(r.width), h: Math.round(r.height), round: cs.borderRadius }; });
  const sb = await silBox();
  check(sb.on && sb.w === sb.h && sb.w >= 22 && sb.w <= 24 && sb.round === '50%', 'silent: the speaker-off circle shows: ' + JSON.stringify(sb));
  check(await p2.evaluate(() => !Ears.muted), 'silent never closes her mic');
  const v2 = await ver(p2);
  await hold(p2, 3400, v2); await p2.waitForTimeout(500);
  check(await quits(p2) === 1 && await p2.evaluate(() => Shush.silent && Face.shut) && await wsN(p2) === 0, 'silent mode: the hold quits once, still silent, no talk');
  await p2.evaluate(() => Shush.off('test'));
  const sb2 = await silBox();
  check(!sb2.on && sb2.w === 0, 'not silent: the circle goes: ' + JSON.stringify(sb2));
  await p2.evaluate(() => document.querySelector('#carctl .mic').click()); await p2.waitForTimeout(300);
  check(await p2.evaluate(() => !Shush.silent && !Face.muted && !document.getElementById('sil').classList.contains('on')), 'his mic chip closed: her sound stays (not silent)');
  check(await p2.evaluate(() => Ears.muted), 'the mic chip closed her mic');
  check(b2.errs.length === 0, 'page errors (silent): ' + b2.errs.join(' | '));

  await b.close();
  if (fails.length) { console.log('FAILED:\n' + fails.map((f) => ' - ' + f).join('\n')); process.exit(1); }
  console.log('no errors');
})().catch((e) => { console.log('FAILED: ' + e.stack); process.exit(1); });
