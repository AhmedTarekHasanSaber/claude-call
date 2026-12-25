// Dec 25 (he asked «لما يكون في مكالمه وكنسلها او ما بقاش فاضي … ارجع افتح السجل … اضغط على المكالمه، ترجعي تاني تحكي لي ايه
// اللي كان حاصل … وتكملي معايا المكالمه»): a missed call in «السجل» → «كلّمني تاني: كانت عن إيه؟» → a call about the same
// question (its options too), the voice told to start with what it was about; the answer goes to the same question id.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|favicon|CORS policy|net::ERR/.test(m.text())) errs.push(m.text()); });
  await p.addInitScript(() => {
    localStorage.setItem("mockKey", "x");
    const q = { id: "mcp-abc123", title: "الـ CV", caller: "الـ CV", question: "أبعت الـ CV لشركة X النهارده ولا أستنى؟", options: ["ابعته", "استنى"], decisions: ["approve", "deny"], topic: "decision", source: "claude:cv", cbTs: Date.now() - 3 * 3600e3 };
    if (!sessionStorage.getItem("seeded")) {
      localStorage.setItem("history", JSON.stringify([{ ts: Date.now() - 3 * 3600e3, id: q.id, question: q.question, title: q.title, caller: q.caller, source: q.source, topic: "decision", missed: true, cb: q },
        { ts: Date.now() - 5 * 3600e3, id: "old", question: "قديم", title: "قديم", caller: "قديم", topic: "decision", answer: "أيوه" }]));
      sessionStorage.setItem("seeded", "1");
    }
    class FakeWS { constructor() { this.readyState = 1; setTimeout(() => this.onopen && this.onopen(), 50); }
      send(d) { const m = JSON.parse(d); if (m.setup) { window.__sys = JSON.stringify(m.setup); setTimeout(() => this.onmessage({ data: JSON.stringify({ setupComplete: {} }) }), 50); } }
      close() {} }
    window.WebSocket = FakeWS;
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.click('.nav [data-t=recents]'); await p.waitForTimeout(800);
  await p.click('.rec[data-i="0"]'); await p.waitForTimeout(500);
  const btn = await p.$('[data-a=back]');
  if (!btn) errs.push('no «كلّمني تاني» on a missed call');
  else {
    if (!/كانت عن إيه/.test(await btn.textContent())) errs.push('the button: ' + await btn.textContent());
    await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-callback.png') });
    await btn.click(); await p.waitForTimeout(4000);
    if (!/call-back/.test(await p.evaluate(() => location.hash))) errs.push('no call opened: ' + await p.evaluate(() => location.hash));
    const sys = await p.evaluate(() => window.__sys || '');
    if (!/فتحها تاني من السجل/.test(sys)) errs.push('the voice was not told he called back from the log');
    if (!/أبعت الـ CV لشركة X/.test(sys)) errs.push('the voice does not know what the call was about');
    if (!/من 3 ساعة/.test(sys)) errs.push('how long ago is not said');
    if (/سابهالك فايتة/.test(sys)) errs.push('the busy note was used instead of the log one');
  }
  // the call ends: back to the log, the phone's queue untouched (endCall pops the head of the queue: never for this one)
  await p.evaluate(() => { window.__ended = 0; const N = window.Native || {}; const o = N.endCall; if (o) N.endCall = (...a) => { window.__ended++; return o(...a); }; });
  const hang = await p.$('#hang, .hang, [data-a=hang], #end'); if (hang) { await hang.click(); await p.waitForTimeout(2000);
    if (await p.evaluate(() => window.__ended)) errs.push('endCall was called for a call from the log (it would drop a waiting call)');
    if (/call/.test(await p.evaluate(() => location.hash))) errs.push('not back after hanging up'); }
  else errs.push('no hang-up button found');
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
