// The hello is held whole before the phone rings, checked to be real sound (a silent one is asked again once),
// and plays as one piece (he asked Dec 13: «قبل المكالمه ماتبتدي تتاكد ان الصوت سليم و تكون عامل buffer لل greeting»)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(800);
  const r = await p.evaluate(async () => {
    const tone = (sec, amp) => { const n = Math.round(24000 * sec), a = new Int16Array(n); for (let i = 0; i < n; i++) a[i] = Math.round(amp * 32767 * Math.sin(i / 8)); 
      const u = new Uint8Array(a.buffer); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    let kicks = 0;
    class FakeWS { constructor() { this.readyState = 1; setTimeout(() => this.onopen && this.onopen(), 10); }
      send(d) { const m = JSON.parse(d);
        if (m.setup) setTimeout(() => this.onmessage({ data: JSON.stringify({ setupComplete: {} }) }), 10);
        if (m.toolResponse) { window.__toolResp = (window.__toolResp || 0) + 1; return; }
        if (m.clientContent) { kicks++; const amp = kicks === 1 ? 0 : 0.3;   // the first hello comes back silent
          // and before it, a submit_answer instead of words (seen Dec 13 in the house's calls log)
          if (kicks === 1) setTimeout(() => this.onmessage({ data: JSON.stringify({ toolCall: { functionCalls: [{ id: "t1", name: "submit_answer", args: { answer: "أيوه" } }] } }) }), 5);
          [0, 1, 2].forEach((k) => setTimeout(() => this.onmessage({ data: JSON.stringify({ serverContent: { modelTurn: { parts: [{ inlineData: { data: tone(0.5, amp) } }] }, turnComplete: k === 2 } }) }), 30 * (k + 1))); } }
      close() {} }
    window.WebSocket = FakeWS;
    const primed = [];
    const l = new GeminiLive({ key: "x", models: ["m"], voice: "v", system: "", tools: [], onText() {}, onLevel() {}, onPrimed: (h) => primed.push(h) });
    await l.connect(); l.prime();
    const t0 = Date.now(); while (!primed.length && Date.now() - t0 < 3000) await new Promise((r) => setTimeout(r, 20));
    const before = primed.slice();
    let plays = 0; const orig = l._playPcm.bind(l); l._playPcm = (pcm) => { plays++; return orig(pcm); };
    await l.begin(); const out = { primed: before, kicks, plays, d: l.diag(), toolResp: window.__toolResp || 0 }; l.stop && l.stop(); return out;
  });
  const h = r.primed[0] || {};
  if (r.primed.length !== 1 || !h.whole || h.bad || Math.abs(h.sec - 1.5) > 0.05) errs.push('primed: ' + JSON.stringify(r.primed));
  if (r.kicks !== 2 || r.d.reprimes !== 1) errs.push('silent hello asked again once: ' + JSON.stringify(r));
  if (r.plays !== 1) errs.push('hello in one piece: ' + r.plays);
  if (r.toolResp !== 1 || r.d.toolsWhilePrimed !== 1) errs.push('a tool before he answered is refused at once: ' + JSON.stringify(r));
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
