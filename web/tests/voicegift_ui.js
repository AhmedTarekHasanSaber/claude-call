// Dec 25 («اتدرب على صوتي … لما بكلم فريدة»): his turns in a call are kept in RAM (1.5-5 s, 8 at most), and after the call go to the
// house only on the home Wi-Fi (never Tailscale), one signed farida_voice_phone each, as μ-law; nothing of them in localStorage.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem("mockKey", "x"); });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1200);
  const r = await p.evaluate(async () => {
    const G = window.__VoiceGift, out = {};
    const ch = (n) => Array.from({ length: n }, () => new Int16Array(1600).map((_, i) => Math.round(Math.sin(i / 5) * 8000)));
    G.take(ch(5)); out.short = G.turns.length;            // 0.5 s: not taken
    G.take(ch(20)); out.one = G.turns.length;             // 2 s
    G.take(ch(90)); out.cap = G.turns[1].length;          // 9 s → 5 s
    for (let i = 0; i < 12; i++) G.take(ch(20)); out.max = G.turns.length;
    out.store = Object.keys(localStorage).filter((k) => /voice/i.test(k) && localStorage.getItem(k).length > 200).length;
    const u = atob(G.ulaw(new Int16Array([0, 32767, -32768, 1000, -1000]))); out.ulaw = [...u].map((c) => c.charCodeAt(0));
    // away from home (a Tailscale address): nothing is sent, the turns are dropped
    localStorage.setItem("lanBase", "http://100.64.1.2:8973"); let sent = 0;
    out.before = G.turns.length; await G.flush("t1"); out.after = G.turns.length; out.sentAway = sent;
    return out;
  });
  const eq = (a, b, m) => { if (JSON.stringify(a) !== JSON.stringify(b)) errs.push(m + ': ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)); };
  eq(r.short, 0, 'a turn under 1.5 s'); eq(r.one, 1, 'a 2 s turn'); eq(r.cap, 80000, 'a long turn cut to 5 s'); eq(r.max, 8, 'eight at most');
  eq(r.store, 0, 'nothing of his voice in localStorage'); eq(r.ulaw, [255, 128, 0, 206, 78], 'μ-law (G.711)'); eq(r.after, 0, 'dropped after the call');
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
