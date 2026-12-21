// Dec 21 «الرسالة اتقالت مرتين»: (1) the model calls submit_answer after saying the message, before he said a word: the app refuses
// and, once what is queued has played, mutes the model's repeat (sound + words) until he speaks; his reply and its answer are never muted.
// (2) a tool call while the hello is still held, with the message already in it: told «you said it», and a repeat never joins the held hello.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    localStorage.setItem("mockKey", "x");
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
    window.fetch = async (u, o) => { u = String(u); if (o && o.method === 'POST') return new Response('{}'); if (/-(st|hb)\/json/.test(u)) return new Response(''); return of(u, o); };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1000);
  await p.evaluate(() => { window.__repeat = true; location.hash = "call"; }); await p.waitForTimeout(2500);
  await p.click('#acc'); await p.waitForTimeout(2500);
  const ai = () => p.evaluate(() => [...document.querySelectorAll('.b:not(.you):not(.typing)')].map((d) => d.textContent));
  const before = (await ai()).length;
  // the model calls submit_answer before he said anything, then repeats the message
  await p.evaluate(() => window.__ws.msg({ toolCall: { functionCalls: [{ id: "s1", name: "submit_answer", args: { answer: "أيوه" } }] } }));
  await p.waitForTimeout(3500);
  let lines = await ai();
  if (!/ماردش بكلمة/.test((await p.evaluate(() => window.__resp.join("|"))))) errs.push('no refusal: ' + await p.evaluate(() => window.__resp.join("|")));
  if (lines.length !== before) errs.push('the repeat shows in the transcript: ' + JSON.stringify(lines));
  // he speaks: his words and the answer to them are never muted
  await p.evaluate(() => { window.__repeat = false; window.__ws.msg({ serverContent: { inputTranscription: { text: "تمام شكرا" } } }); });
  await p.waitForTimeout(300);
  await p.evaluate(() => window.__ws.say("حاضر، هتابع."));
  await p.waitForTimeout(800);
  lines = await ai();
  if (!lines.some((l) => /حاضر، هتابع/.test(l))) errs.push('the answer to his reply was muted: ' + JSON.stringify(lines));
  if (lines.filter((l) => /بقاله شوية/.test(l)).length !== before) errs.push('the message is there more than once: ' + JSON.stringify(lines));

  // (2) the held hello
  const r = await p.evaluate(async () => {
    const out = []; let resp = [];
    const mk = () => { const o = { sent: [], onmessage: null, readyState: 1, send(d) { const m = JSON.parse(d); if (m.toolResponse) resp.push(m.toolResponse.functionResponses[0].response.result); }, close() {} }; return o; };
    const run = async (speechFirst) => {
      resp = []; const ws = mk();
      const l = new GeminiLive({ key: "x", models: ["m"], voice: "v", system: "", tools: [], onText() {}, onLevel() {}, onPrimed() {} });
      l.ws = ws; l.held = []; l.primed = true;
      const say = (turn) => l._handle({ serverContent: { modelTurn: { parts: [{ inlineData: { data: window.__tone(1) } }] }, turnComplete: turn } });
      if (speechFirst) say(true);
      l._handle({ toolCall: { functionCalls: [{ id: "t", name: "submit_answer", args: {} }] } });
      if (speechFirst) { say(false); say(true); }   // the repeat
      return { resp: resp[0], held: l.held.length, dropped: l.repeatsDropped || 0 };
    };
    return { said: await run(true), nothing: await run(false) };
  });
  if (!/قلت الكلام/.test(r.said.resp || '') || /من أوله/.test(r.said.resp || '')) errs.push('held + said: wrong reply ' + JSON.stringify(r.said));
  if (r.said.held !== 1 || r.said.dropped !== 2) errs.push('a repeat joined the held hello: ' + JSON.stringify(r.said));
  if (!/من أوله/.test(r.nothing.resp || '')) errs.push('nothing said yet must keep «say it from the start»: ' + JSON.stringify(r.nothing));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
