// Her build number (#ver), build 149 (he said Dec 28 «تنقل الفيرجن جنب العدادات، والزرار … بس بيتشيك على التحديث، مش عايز لو دوست عليه هولد … يعمل شت داون»): beside the two rings; a press of any length looks for an
// update and nothing else: never quit, never her talk, never «silent». The tablet page in Chromium with the NAS, the bridge and Gemini faked (the harness is wake_ui.js's).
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
  // a fixed day clock (10:30, ticking), as in build9_ui: run at a prayer time, its card opens over her face and moves the number below the ✕
  await page.waitForFunction(() => window.FaridaPlug); await page.evaluate(() => { const t0 = Date.now(), base = new Date(2026, 11, 20, 10, 30).getTime(); FaridaPlug.clock = () => new Date(base + Date.now() - t0); FaridaPlug.closeCard(); });
  return { page, errs };
}

const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };
const quits = (page) => page.evaluate(() => window.__nat.filter((x) => x === 'quit').length);
const wsN = (page) => page.evaluate(() => window.__ws.length);
const ver = (page) => page.evaluate(() => { const r = document.getElementById('ver').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; });
async function hold(page, ms, at) { const v = at || await ver(page); await page.mouse.move(v.cx, v.cy); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up(); }

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const mk = () => ({ conf: { key: KEY, voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 3 }, posts: [], out: [], hb: { t: Date.now() / 1000 }, said: '' });
  const { page, errs } = await open(b, mk());
  await page.waitForTimeout(1500);
  await page.evaluate(() => { Talk.S.idleMs = 2500; window.__chk = 0; const f0 = window.fetch; window.fetch = function (u) { if (/upd=1/.test(String(u))) window.__chk++; return f0.apply(this, arguments); }; });

  // 1. beside the two dots at the top right, on their left (build 161, Dec 30: «جنب النقطتين مش تحته»), clear of the rings; a finger finds it a little around it too
  await page.evaluate(() => { const o = document.getElementById('officeData'); if (o) { o.classList.add('on'); FaridaRings.set(o, .4, '412', 'ميجا', ''); } }); await page.waitForTimeout(200);
  const v = await ver(page), rings = await page.evaluate(() => [...document.querySelectorAll('#strip > .ring')].map((e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; }).filter((r) => r.r > r.l));
  const dots = await page.evaluate(() => ['conn', 'ears'].filter((i) => document.getElementById(i)).map((i) => { const r = document.getElementById(i).getBoundingClientRect(); return { l: r.left, r: r.right, b: r.bottom, c: (r.top + r.bottom) / 2 }; }));
  check(v.w > 0 && rings.length >= 1 && dots.length >= 1 && dots.every((d) => Math.abs(d.c - v.cy) < 2.5 && d.l > v.x + v.w && d.l - v.x - v.w < 40), 'the build number is beside the two dots: ' + JSON.stringify([v, dots]));
  await page.evaluate(() => FaridaUI.go('clock')); await page.waitForTimeout(1200); const under = await page.evaluate(() => { const r = (i) => document.getElementById(i).getBoundingClientRect(), v = r('ver'), d = r('door'), e = document.elementFromPoint(v.left + v.width / 2, v.top + v.height / 2), x = document.elementFromPoint(d.left + d.width / 2, d.bottom - 8); return [document.getElementById('door').className, v.top >= d.bottom, v.top - d.bottom < 20, !!(e && e.closest('#ver')), !!(x && x.closest('#door'))]; });
  check(/on/.test(under[0]) && under.slice(1).every(Boolean), 'under the ✕ while something is open, both can be pressed: ' + under); if (process.env.SHOT) await page.screenshot({ path: path.join(process.env.SHOT, 'ver-clock.png') });
  await page.evaluate(() => FaridaUI.go('face')); await page.waitForTimeout(1300); check(Math.abs((await ver(page)).y - v.y) < 1, 'and back beside the dots');
  if (process.env.SHOT) await page.screenshot({ path: path.join(process.env.SHOT, 'ver.png') });
  const hit = await page.evaluate(([v]) => [[v.cx, v.cy], [v.x - 12, v.cy], [v.cx, v.y - 3], [v.cx, v.y + v.h + 12]].map(([x, y]) => { const e = document.elementFromPoint(x, y); return !!(e && e.closest && e.closest('#ver')); }), [v]);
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

  // 3. slid away = nothing; a double tap = not silent, no talk; held 5 s = an update looked for, nothing closed, her eyes open
  await page.mouse.move(v.cx, v.cy); await page.mouse.down(); await page.waitForTimeout(300); await page.mouse.move(v.cx - 120, v.cy + 120, { steps: 4 }); await page.mouse.up(); await page.waitForTimeout(300);
  check(await page.evaluate(() => window.__chk) === 0 && await quits(page) === 0, 'slid away: nothing');
  await hold(page, 5000, v); await page.waitForTimeout(400);
  check(await page.evaluate(() => window.__chk) === 1, 'a long press looks for an update'); check(await quits(page) === 0 && await page.evaluate(() => !Face.shut && !FaridaUI.kill.quit && !document.getElementById('verRing')), 'a long press closes nothing');
  await page.mouse.dblclick(v.cx, v.cy); await page.waitForTimeout(900);
  check(await page.evaluate(() => !Shush.silent) && await wsN(page) === n0 && await quits(page) === 0, 'a double tap on the number is not «silent» and opens no talk');
  // the OFF button's way (car-controls.js) still closes her once
  await page.evaluate(() => { FaridaUI.quitNow('test'); FaridaUI.quitNow('test'); }); await page.waitForTimeout(600); check(await quits(page) === 1, 'quitNow closes her once');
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

  // 6. in silent mode (restored from before a restart): a long press closes nothing either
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
  check(await quits(p2) === 0 && await p2.evaluate(() => Shush.silent && !Face.shut) && await wsN(p2) === 0, 'silent mode: a long press closes nothing, still silent, no talk');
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
