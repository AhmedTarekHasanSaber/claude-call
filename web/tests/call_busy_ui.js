// Dec 28 (tablet thread; he said «ساعات بتتدخل في الحديث وانا بكلم حد»): a call answered at home tells the house farida_call on, and off when it ends
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    localStorage.setItem("mockKey", "x"); localStorage.setItem("homeSecret", "cd".repeat(24)); localStorage.setItem("lanBase", "http://10.0.0.5:8973");
    localStorage.setItem("mockQ", JSON.stringify({ id: "h-rep-9", title: "التلفزيون", source: "house", topic: "report", kind: "report", question: "التلفزيون فاصل من الشبكة", options: [] }));
    const tone = (sec) => { const n = Math.round(24000 * sec), a = new Int16Array(n); for (let i = 0; i < n; i++) a[i] = Math.round(0.3 * 32767 * Math.sin(i / 8));
      const u = new Uint8Array(a.buffer); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
    window.__tone = tone; window.__resp = [];
    class FakeWS { constructor() { this.readyState = 1; window.__ws = this; setTimeout(() => this.onopen && this.onopen(), 30); }
      msg(o) { this.onmessage({ data: JSON.stringify(o) }); }
      say(t) { this.msg({ serverContent: { modelTurn: { parts: [{ inlineData: { data: tone(0.8) } }] }, outputTranscription: { text: t } } }); this.msg({ serverContent: { turnComplete: true } }); }
      send(d) { const m = JSON.parse(d);
        if (m.setup) return setTimeout(() => this.msg({ setupComplete: {} }), 30);
        if (m.clientContent) return setTimeout(() => this.say("التلفزيون فاصل من الشبكة بقاله شوية"), 50);
        if (m.toolResponse) { window.__resp.push(m.toolResponse.functionResponses[0].response.result);
          if (window.__repeat) setTimeout(() => this.say("التلفزيون فاصل من الشبكة بقاله شوية"), 100); } }   // a model that repeats despite the instruction
      close() {} }
    window.WebSocket = FakeWS;
    const of = window.fetch.bind(window);
    window.__cmds = [];
    window.fetch = async (u, o) => { u = String(u); (window.__urls = window.__urls || []).push(u.slice(0, 60));
      if (u.includes('10.0.0.5:8973/cc/ping')) return new Response(JSON.stringify({ ok: true, via: 'lan', t: Date.now() / 1000 }));
      if (u.includes('10.0.0.5:8973/cc/in/cmd')) { window.__cmds.push(JSON.parse(JSON.parse(o.body).command)); return new Response('{"ok":true}'); }
      if (u.includes('10.0.0.5:8973/cc/out/')) return new Response('{"items":[]}');
      if (o && o.method === 'POST') return new Response('{}'); if (/-(st|hb)\/json/.test(u)) return new Response(''); return of(u, o); };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1000);
  await p.evaluate(() => { window.__Conn.saw('lan'); location.hash = "call"; }); await p.waitForTimeout(2500);
  await p.click('#acc'); await p.waitForTimeout(2500);
  const calls = () => p.evaluate(() => window.__cmds.filter((c) => c.op === 'farida_call').map((c) => c.on));
  let c = await calls(); if (c[0] !== true) errs.push('no «on» when he answered: ' + JSON.stringify(c));
  await p.evaluate(() => window.__callHang && window.__callHang()); await p.waitForTimeout(1500);
  c = await calls(); if (c[c.length - 1] !== false) errs.push('no «off» at the end: ' + JSON.stringify(c));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
