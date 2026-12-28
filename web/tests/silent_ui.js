// Dec 27 17:17 («البيت»): the first session sent words with no sound; the fresh one called submit_answer first, was taken
// for «already said it» because of the words he never heard, was muted, and the call fell to the phone's robotic voice.
// Also: a Gemini error of an earlier call must not be blamed on this one in the log; and words with the sound a little late are waited for.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [];
  async function run(mode) {
    const p = await b.newPage({ viewport: { width: 412, height: 915 } });
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript((mode) => {
      localStorage.setItem("mockKey", "x");
      localStorage.setItem("lastGeminiError", JSON.stringify({ ts: Date.now() - 60000, where: "mid-call", code: 1007, reason: "an earlier call's" }));
      const tone = (sec) => { const n = Math.round(24000 * sec), a = new Int16Array(n); for (let i = 0; i < n; i++) a[i] = Math.round(0.3 * 32767 * Math.sin(i / 8));
        const u = new Uint8Array(a.buffer); let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
      window.__n = 0; window.__spoke = 0; window.__logs = [];
      class FakeWS { constructor() { this.readyState = 1; this.k = ++window.__n; setTimeout(() => this.onopen && this.onopen(), 30); }
        msg(o) { if (this.readyState === 1) this.onmessage({ data: JSON.stringify(o) }); }
        words(t) { this.msg({ serverContent: { outputTranscription: { text: t } } }); }
        sound() { window.__spoke = this.k; this.msg({ serverContent: { modelTurn: { parts: [{ inlineData: { data: tone(0.6) } }] } } }); this.msg({ serverContent: { turnComplete: true } }); }
        send(d) { const m = JSON.parse(d);
          if (m.setup) (window.__setups = window.__setups || []).push(m.setup);
          if (m.setup) return setTimeout(() => this.msg({ setupComplete: {} }), 30);
          // the opening goes as realtime text since Dec 28 (it was clientContent): the first text of a session, whichever way
          if (m.clientContent || (m.realtimeInput && m.realtimeInput.text && !this.kicked)) { this.kicked = true;
            if (this.k === 1) { setTimeout(() => this.words("أهلاً يا"), 9000); if (mode === "late") setTimeout(() => this.sound(), 11000); return; }
            return setTimeout(() => this.msg({ toolCall: { functionCalls: [{ id: "s1", name: "submit_answer", args: { answer: "تمام" } }] } }), 300); }
          if (m.realtimeInput && m.realtimeInput.text) setTimeout(() => { this.words("أيوه، عايز إيه؟"); this.sound(); }, 200); }   // asked to speak: it does
        close() { this.readyState = 3; } }
      window.WebSocket = FakeWS;
      const of = window.fetch.bind(window);
      window.fetch = async (u, o) => { u = String(u); if (o && o.method === 'POST') { if (/-log$/.test(u)) window.__logs.push(String(o.body)); return new Response('{}'); } if (/-(st|hb)\/json/.test(u)) return new Response(''); return of(u, o); };
    }, mode);
    await p.addInitScript(() => localStorage.setItem("mockQ", JSON.stringify({ id: "h-sil-1", title: "البيت", source: "house", topic: "report", kind: "report", question: "كله تمام في البيت", options: [] })));
    await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1000);
    await p.evaluate(() => { location.hash = "call-answer"; });   // answered at once: nothing held
    await p.waitForTimeout(mode === "late" ? 13500 : 19000);
    const r = await p.evaluate(() => { if (window.__callHang) window.__callHang(); return new Promise((ok) => setTimeout(() => ok({ setups: window.__setups, n: window.__n, spoke: window.__spoke, logs: window.__logs }), 500)); });
    const log = r.logs.map((x) => { try { return JSON.parse(x); } catch (e) { return {}; } }).pop() || {};
    const tl = (log.tl || []).map((x) => x[1]);
    if (process.env.SHOW) console.log(mode, JSON.stringify({ n: r.n, spoke: r.spoke, tl: log.tl, gemErr: log.gemErr }));
    // Dec 28 19:07: the 2.5 voices spent the call thinking, with no sound: every session of a call tells them not to
    if (!(r.setups || []).length || !r.setups.every((x) => ((x.generationConfig || {}).thinkingConfig || {}).thinkingBudget === 0 && x.generationConfig.speechConfig)) errs.push(mode + ': a session left free to think before it speaks');
    if (mode === "silent" && !/^first session silent: .* msgs \d+ txt \d+ last /.test((log.noSound || [])[0] || "")) errs.push('silent: the log does not say what came: ' + JSON.stringify(log.noSound));
    if (!log.tl) errs.push(mode + ': no log');
    if (tl.some((x) => /^phone voice/.test(x))) errs.push(mode + ': fell to the phone voice');
    if (tl.some((x) => /^repeat muted/.test(x))) errs.push(mode + ': muted a session he never heard');
    if (!(log.audio && log.audio.chunks > 0)) errs.push(mode + ': no sound');
    if (mode === "late" && r.n !== 1) errs.push('late: the line was cut while its words were coming');
    if (mode === "late" && log.gemErr) errs.push("late: an earlier call's error in this call's log");
    await p.close();
  }
  await run("silent"); await run("late");
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
