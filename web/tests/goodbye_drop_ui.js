const { chromium } = require('playwright');
// Dec 30: Google's line dropped (1011) right after he answered, only the goodbye was cut, and the call was kept as a
// «Gemini 1011» problem. After his answer it is no problem; before his answer it still is.
// Also: after noon the call's prompt says no «صباح» (a call at 16:37 said «صباحك فل»); in the morning it doesn't.
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const run = async (tapFirst) => {
    const p = await b.newPage({ viewport: { width: 412, height: 915 } });
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => {
      localStorage.setItem('mockKey', 'x'); localStorage.setItem('voice', 'Kore');
      localStorage.setItem('mockQ', JSON.stringify({ id: 'q-1', title: 'تجربة', question: 'نعمله؟', options: ['أيوه', 'لأ'] }));
      window.__ws = [];
      class FakeWS { constructor() { this.readyState = 1; window.__ws.push(this); setTimeout(() => this.onopen && this.onopen(), 30); }
        send(d) { if (JSON.parse(d).setup) setTimeout(() => this.onmessage({ data: JSON.stringify({ setupComplete: {} }) }), 30); }
        close() { this.readyState = 3; } }
      window.WebSocket = FakeWS;
      const of = window.fetch.bind(window);
      window.fetch = async (u, o) => { u = String(u); if (o && o.method === 'POST') return new Response('{}'); if (/ntfy|\/json/.test(u) && !u.includes('config.json')) return new Response(''); return of(u, o); };
    });
    await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1200);
    await p.evaluate(() => { location.hash = 'call-answer'; }); await p.waitForTimeout(1500);
    await p.evaluate(() => [...document.querySelectorAll('.tile')].find((x) => x.textContent.trim() === 'الاختيارات').click()); await p.waitForTimeout(400);
    const tapped = await p.evaluate((tap) => {
      const e = document.querySelector('#sheetc .opt');
      if (tap && e) e.click();
      const w = window.__ws.filter((x) => x.readyState === 1).pop(); w.readyState = 3; w.onclose({ code: 1011, reason: 'Internal error occurred.' });
      return !!e;
    }, tapFirst);
    if (!tapped) errs.push('no «أيوه» button on the call');
    await p.waitForTimeout(300);
    const kept = await p.evaluate(() => localStorage.getItem('lastGeminiError'));
    if (tapFirst && kept) errs.push('a drop after his answer was kept as a problem: ' + kept);
    if (!tapFirst && !kept) errs.push('a drop before his answer was not kept');
    if (tapFirst) {
      const v = await p.evaluate(() => ['2026-12-30T08:00:00', '2026-12-30T16:37:00', '2026-12-30T22:00:00'].map((t) => window.FaridaVoice.vibe(false, new Date(t)).includes('ماتقولش «صباح الخير»')));
      if (v.join() !== 'false,true,true') errs.push('morning words: ' + v);
    }
    await p.close();
  };
  await Promise.all([run(true), run(false)]);
  await b.close();
  console.log(errs.length ? errs.join('\n') : 'no errors');
})();
