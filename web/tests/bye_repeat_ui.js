// Dec 23 («استهلاك النت» 18:04): the model said the message and «تسلم يا معلم، مع السلامة», then called submit_answer before
// he spoke; each refusal brought the goodbye again (9 times, muted only at 17 s). Now: once it said goodbye (or from the 2nd
// refusal) nothing new plays or shows until he speaks.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    localStorage.setItem("mockKey", "x");
    localStorage.setItem("mockQ", JSON.stringify({ id: "h-bye-1", title: "استهلاك النت", source: "house", topic: "decision", kind: "decision", question: "الماك بوك استهلك كتير", options: ["تمام"] }));
    const tone = (sec) => { const n = Math.round(24000 * sec), a = new Int16Array(n); for (let i = 0; i < n; i++) a[i] = Math.round(0.3 * 32767 * Math.sin(i / 8));
      const u = new Uint8Array(a.buffer); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    let n = 0;
    class FakeWS { constructor() { this.readyState = 1; window.__ws = this; setTimeout(() => this.onopen && this.onopen(), 30); }
      msg(o) { this.onmessage({ data: JSON.stringify(o) }); }
      say(t, tool) { this.msg({ serverContent: { modelTurn: { parts: [{ inlineData: { data: tone(0.6) } }] }, outputTranscription: { text: t } } });
        if (tool) this.msg({ toolCall: { functionCalls: [{ id: "s" + (++n), name: "submit_answer", args: { answer: "تمام" } }] } });
        this.msg({ serverContent: { turnComplete: true } }); }
      send(d) { const m = JSON.parse(d);
        if (m.setup) return setTimeout(() => this.msg({ setupComplete: {} }), 30);
        if (m.clientContent) return setTimeout(() => this.say("الماك بوك استهلك كتير، إيه رأيك؟"), 50);
        if (m.toolResponse && n < 9) setTimeout(() => this.say("تسلم يا معلم، مع السلامة.", true), 150); }   // the loop seen in the call
      close() {} }
    window.WebSocket = FakeWS;
    const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u); if (o && o.method === 'POST') return new Response('{}'); if (/-(st|hb)\/json/.test(u)) return new Response(''); return of(u, o); };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1000);
  await p.evaluate(() => { location.hash = "call"; }); await p.waitForTimeout(2500);
  await p.click('#acc'); await p.waitForTimeout(2500);
  await p.evaluate(() => window.__ws.say("تسلم يا معلم، مع السلامة.", true));   // the first goodbye + the tool, before he spoke
  await p.waitForTimeout(4000);
  const txt = await p.evaluate(() => [...document.querySelectorAll('.b:not(.you)')].map((d) => d.textContent).join(" | "));
  const byes = (txt.match(/مع السلامة/g) || []).length;
  if (byes > 1) errs.push('the goodbye repeated ' + byes + ' times: ' + txt);
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
