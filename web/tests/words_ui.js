// Dec 17 «ال live transcript اللي بيتكتب بصوتي عالشاشه … معظم الوقت بيكون غلط»: his line is written again from his own
// sound (a plain Gemini request) once Claude starts answering, and replaces the live model's words
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    localStorage.setItem("mockKey", "x");
    const pcm = btoa(String.fromCharCode(...new Uint8Array(4800)));   // 0.1 s of silence at 24 kHz
    class FakeWS { constructor() { this.readyState = 1; setTimeout(() => this.onopen && this.onopen(), 50); }
      msg(o) { this.onmessage({ data: JSON.stringify(o) }); }
      send(d) { const m = JSON.parse(d);
        if (!m.setup) return;
        setTimeout(() => this.msg({ setupComplete: {} }), 50);
        setTimeout(() => { this.msg({ serverContent: { modelTurn: { parts: [{ inlineData: { data: pcm } }] }, outputTranscription: { text: "أيوه؟" } } });
          this.msg({ serverContent: { turnComplete: true } }); }, 800);
        setTimeout(() => this.msg({ serverContent: { inputTranscription: { text: "شغل التلفون وافتح بلاك" } } }), 4500);
        setTimeout(() => { window.__fixAsked = 0; this.msg({ serverContent: { modelTurn: { parts: [{ inlineData: { data: pcm } }] }, outputTranscription: { text: "حاضر." } } });
          this.msg({ serverContent: { turnComplete: true } }); }, 5200);
      }
      close() {} }
    window.WebSocket = FakeWS;
    const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (u.includes(':generateContent')) { const c = JSON.parse(o.body); (window.__models = window.__models || []).push(u.split('/models/')[1].split(':')[0] + ' ' + JSON.stringify(c.generationConfig.thinkingConfig || null));
        // Dec 23: the -latest model refuses thinkingBudget 0 (400) and takes thinkingLevel minimal; 2.5 is closed (404)
        if (/gemini-2\.5/.test(u)) return new Response('{"error":{"code":404}}', { status: 404 });
        // Dec 28: the first model «high demand» (503): the next one writes it, not a failure
        if (/models\/gemini-flash-latest:/.test(u)) return new Response('{"error":{"code":503,"message":"This model is currently experiencing high demand"}}', { status: 503 });
        if (c.generationConfig.thinkingConfig && c.generationConfig.thinkingConfig.thinkingBudget != null) return new Response('{"error":{"code":400}}', { status: 400 });
        window.__fix = c; window.__fixAsked = (window.__fixAsked || 0) + 1;
        return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: "شغّل التلفزيون وافتح Plex" }] } }] })); }
      if (o && o.method === 'POST') return new Response('{}');
      if (u.includes('-st/json') || u.includes('-hb/json')) return new Response('');
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { location.hash = "call-dial"; }); await p.waitForTimeout(8000);
  const r = await p.evaluate(() => ({ asked: window.__fixAsked, mime: window.__fix && window.__fix.contents[0].parts[0].inlineData.mimeType,
    lines: [...document.querySelectorAll('.b:not(.typing)')].map((d) => (d.classList.contains('you') ? 'me: ' : 'ai: ') + d.textContent) }));
  if (!r.asked) errs.push('his sound was never written down again');
  const ms = await p.evaluate(() => window.__models || []);
  if (!ms.length || /gemini-2\.5/.test(ms[0]) || !/thinkingLevel":"minimal/.test(ms[0])) errs.push('the words step asks a closed model or a refused setting first: ' + ms.slice(0, 2));
  if (r.mime !== 'audio/wav') errs.push('sent as ' + r.mime);
  const me = r.lines.filter((l) => l.startsWith('me: '));
  if (me.length !== 1 || me[0] !== 'me: شغّل التلفزيون وافتح Plex') errs.push('his line: ' + JSON.stringify(r.lines));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
