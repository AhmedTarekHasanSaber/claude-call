// «وريه» (he asked Dec 13): in a call, the camera or the phone's screen goes to the voice as pictures (about one a second).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    localStorage.setItem("mockKey", "x");
    window.__sent = { video: 0, texts: [] };
    class FakeWS { constructor() { this.readyState = 1; setTimeout(() => this.onopen && this.onopen(), 50); }
      send(d) { const m = JSON.parse(d);
        if (m.setup) setTimeout(() => this.onmessage({ data: JSON.stringify({ setupComplete: {} }) }), 50);
        if (m.realtimeInput && m.realtimeInput.video) { if (m.realtimeInput.video.mimeType === "image/jpeg" && m.realtimeInput.video.data.length > 10) window.__sent.video++; }
        if (m.realtimeInput && m.realtimeInput.text) window.__sent.texts.push(m.realtimeInput.text); }
      close() {} }
    window.WebSocket = FakeWS;
    const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u); if (o && o.method === 'POST') return new Response('{}'); if (/-(st|hb)\/json/.test(u)) return new Response(''); return of(u, o); };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { location.hash = "call-dial"; }); await p.waitForTimeout(5000);
  const fail = (m) => errs.push(m);
  if (!(await p.$('#b-cam')) || !(await p.$('#b-scr'))) fail('no camera / screen buttons on the call');

  await p.click('#b-cam'); await p.waitForTimeout(3600);
  let s = await p.evaluate(() => ({ v: window.__sent.video, t: window.__sent.texts.join(' '), box: !!document.querySelector('#showbox video'), on: document.querySelector('#b-cam').classList.contains('on') }));
  if (s.v < 2) fail('camera: pictures sent ' + s.v);
  if (!s.box || !s.on) fail('camera: no preview / button not on');
  if (!/كاميرا/.test(s.t)) fail('camera: the voice was not told');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-show-cam.png' });
  await p.click('#showbox .sf'); await p.waitForTimeout(1500);
  if (!(await p.$('#showbox.selfie'))) fail('camera: flip did not switch to the front camera');
  await p.click('#b-cam'); await p.waitForTimeout(300);
  const v1 = await p.evaluate(() => window.__sent.video); await p.waitForTimeout(2200);
  if (await p.evaluate(() => window.__sent.video) !== v1) fail('camera: pictures kept going after it was closed');
  if (await p.$('#showbox')) fail('camera: preview stayed after closing');

  await p.click('#b-scr'); await p.waitForTimeout(2600);
  s = await p.evaluate((v1) => ({ v: window.__sent.video - v1, pill: !!document.querySelector('#showpill'), on: document.querySelector('#b-scr').classList.contains('on'), t: window.__sent.texts.join(' ') }), v1);
  if (s.v < 2) fail('screen: pictures sent ' + s.v);
  if (!s.pill || !s.on) fail('screen: no «بيشوف شاشتك» pill / button not on');
  if (!/شاشة/.test(s.t)) fail('screen: the voice was not told');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-show-screen.png' });
  await p.click('#showpill'); await p.waitForTimeout(300);
  const v2 = await p.evaluate(() => window.__sent.video); await p.waitForTimeout(2200);
  if (await p.evaluate(() => window.__sent.video) !== v2) fail('screen: pictures kept going after stop');
  if (await p.$('#showpill')) fail('screen: pill stayed after stop');
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
