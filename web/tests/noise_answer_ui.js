// Jan 1 («استهلاك النت» 14:15): «<noise>» in the transcript counted as his word and an answer was sent for him. Now a noise
// is no word; a real word is; submit_answer with fields missing still sends what he said; the same voice breaking twice
// (1011) hands over to the next one.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  const open = async () => {
    const p = await (await b.newContext({ viewport: { width: 412, height: 915 } })).newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(() => {
      localStorage.setItem("mockKey", "x");
      localStorage.setItem("mockQ", JSON.stringify({ id: "h-noise-1", title: "استهلاك النت", source: "house", topic: "decision", kind: "decision", question: "الجهاز بيسحب كتير", options: ["تمام، أنا عارف", "وقفه"] }));
      const a = new Int16Array(7200); for (let i = 0; i < a.length; i++) a[i] = Math.round(9000 * Math.sin(i / 8));
      const u = new Uint8Array(a.buffer); let s = ""; for (const c of u) s += String.fromCharCode(c); const tone = btoa(s);
      window.__models = []; window.__replies = [];
      window.WebSocket = class { constructor() { this.readyState = 1; window.__ws = this; setTimeout(() => this.onopen && this.onopen(), 20); }
        msg(o) { this.onmessage({ data: JSON.stringify(o) }); }
        say(t) { this.msg({ serverContent: { modelTurn: { parts: [{ inlineData: { data: tone } }] }, outputTranscription: { text: t } } }); this.msg({ serverContent: { turnComplete: true } }); }
        him(t) { this.msg({ serverContent: { inputTranscription: { text: t } } }); }
        tool(args) { this.msg({ toolCall: { functionCalls: [{ id: "t1", name: "submit_answer", args }] } }); }
        send(d) { const m = JSON.parse(d);
          if (m.setup) { window.__models.push(m.setup.model); window.__setup = d; return setTimeout(() => this.msg({ setupComplete: {} }), 20); }
          if (m.toolResponse) window.__replies.push(d);
          if (m.clientContent) setTimeout(() => this.say("الجهاز بيسحب كتير، نسيبه؟"), 30); }
        close() {} };
      const of = window.fetch.bind(window);
      window.fetch = async (u, o) => { u = String(u); if (o && o.method === 'POST') return new Response('{}'); if (/-(st|hb)\/json/.test(u)) return new Response(''); return of(u, o); };
    });
    await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(800);
    await p.evaluate(() => { location.hash = "call"; }); await p.waitForTimeout(1500);
    await p.click('#acc'); await p.waitForTimeout(1500);
    return p;
  };
  const ok = (c, m) => { if (!c) errs.push(m); };

  let p = await open();
  await p.evaluate(() => { window.__ws.him("<noise>"); window.__ws.tool({ decision: "approve", answer: "تمام، أنا عارف" }); }); await p.waitForTimeout(500);
  ok(/لسه ماردش/.test((await p.evaluate(() => window.__replies)).join()), "a noise passed as his answer");
  ok(!/noise/.test(await p.evaluate(() => document.body.innerText)), "«<noise>» on the screen");
  ok(!/"submit_answer"[^]*?"required"[^]*?"end_call"/.test(await p.evaluate(() => window.__setup)), "`required` is back on submit_answer");
  await p.evaluate(() => { window.__ws.him("وقفه"); window.__ws.tool({}); }); await p.waitForTimeout(500);
  ok((await p.evaluate(() => window.__replies)).slice(1).some((r) => /اتسجل|خلصت/.test(r)), "a real word was not taken");
  ok(/اتبعت: وقفه/.test(await p.evaluate(() => document.body.innerText)), "his own words weren't sent for an empty tool");

  p = await open();
  for (const ms of [2500, 4500]) { await p.evaluate(() => window.__ws.onclose({ code: 1011, reason: "Internal error occurred." })); await p.waitForTimeout(ms); }
  const m = await p.evaluate(() => window.__models);
  ok(m.length === 3 && m[0] === m[1] && m[2] !== m[1], "voices after two breaks: " + m.join(" , "));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
