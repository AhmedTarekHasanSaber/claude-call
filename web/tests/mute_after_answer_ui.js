const { chromium } = require('playwright');
// Dec 31: a report call: he tapped «تمام», then muted; the mute cancelled the 9 s hang-up set by his answer, the second
// «تمام» did nothing, and the call stayed open until Google's line broke (1011). After his answer a mute never keeps
// the call open; before his answer it still does (he mutes to listen), however long he listens.
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const run = async (tapFirst) => {
    const p = await b.newPage({ viewport: { width: 412, height: 915 } });
    p.on('pageerror', (e) => errs.push(e.message));
    await p.addInitScript(() => {
      localStorage.setItem('mockKey', 'x'); localStorage.setItem('voice', 'Kore');
      localStorage.setItem('mockQ', JSON.stringify({ id: 'q-1', title: 'تجربة', topic: 'report', question: 'خلصت', options: ['تمام'] }));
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
    if (tapFirst) {
      await p.evaluate(() => [...document.querySelectorAll('.tile')].find((x) => x.textContent.trim() === 'الاختيارات').click()); await p.waitForTimeout(400);
      if (!await p.evaluate(() => { const e = document.querySelector('#sheetc .opt'); if (e) e.click(); return !!e; })) errs.push('no «تمام» button on the call');
      await p.waitForTimeout(300);
    }
    await p.evaluate(() => document.querySelector('#b-mute').click());
    const open = () => p.evaluate(() => window.__ws.some((w) => w.readyState === 1));
    if (!await open()) errs.push('the call was not open when he muted');
    await p.waitForTimeout(10000);
    const still = await open();
    if (tapFirst && still) errs.push('answered then muted: the call stayed open');
    if (!tapFirst && !still) errs.push('muted before answering: the call hung up on him');
    await p.close();
  };
  await Promise.all([run(true), run(false)]);
  await b.close();
  console.log(errs.length ? errs.join('\n') : 'no errors');
})();
