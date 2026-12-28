// The call's prompts, byte for byte (Farida 2, W1): what the phone sends Gemini in a «فريدة» dial call, a report and a
// decision call (Kore/Puck, Arabic/English, the line dropping and coming back) is kept in fixtures/prompts/, and must not
// change when the persona moves (web/app/voice-core.js, which the tablet loads too). Math.random and the clock are pinned
// (the hello/bye pick and the time of day); the page is the real app with a fake Gemini socket.
// Run: node web/tests/prompt_snap_ui.js   (UPDATE_SNAP=1 writes the fixtures again: only when a prompt change is meant)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, 'fixtures', 'prompts');
const REPORT = { id: 'h-rep-1', title: 'مساعد البيت', kind: 'report', question: 'الباك أب بتاع الليلة خلص: 3 فولدرات اتنسخت على الـ NAS (12 جيجا). لو عايزني أمسح النسخ القديمة قولّي.' };
const DECIDE = { id: 'q-77', title: 'Claude (tarekdesk)', question: 'عايز يشغّل الأمر: git push origin main. والغرض: رفع تعديلات الواجهة الجديدة. توافق؟', options: ['أيوه', 'لأ'] };
const CASES = [
  { n: 'dial_kore_ar_r0_am', voice: 'Kore', lang: 'ar', r: 0, at: '2026-12-19T08:00:00Z', drop: true },
  { n: 'dial_kore_ar_r99_pm', voice: 'Kore', lang: 'ar', r: 0.99, at: '2026-12-19T19:30:00Z' },
  { n: 'dial_puck_ar_r5_noon', voice: 'Puck', lang: 'ar', r: 0.5, at: '2026-12-19T12:00:00Z', drop: true },
  { n: 'dial_kore_en_r5', voice: 'Kore', lang: 'en', r: 0.5, at: '2026-12-19T16:00:00Z', drop: true },
  { n: 'dial_puck_en_r0', voice: 'Puck', lang: 'en', r: 0, at: '2026-12-19T08:00:00Z' },
  { n: 'report_kore_ar_r3', voice: 'Kore', lang: 'ar', r: 0.3, at: '2026-12-19T08:00:00Z', q: REPORT, drop: true },
  { n: 'report_puck_en_r7', voice: 'Puck', lang: 'en', r: 0.7, at: '2026-12-19T21:00:00Z', q: REPORT },
  { n: 'decide_kore_ar_r6', voice: 'Kore', lang: 'ar', r: 0.6, at: '2026-12-19T10:00:00Z', q: DECIDE, drop: true },
  { n: 'decide_puck_ar_callback', voice: 'Puck', lang: 'ar', r: 0.2, at: '2026-12-19T13:00:00Z', q: Object.assign({ callback: true }, DECIDE) },
  { n: 'ask_kore_en_r9', voice: 'Kore', lang: 'en', r: 0.9, at: '2026-12-19T18:00:00Z', q: { id: 'q-88', title: 'Claude (tarekdesk)', kind: 'ask', options: [], question: 'تحب أعمل إيه في الفولدر ده؟' } },
];
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const errs = [], update = !!process.env.UPDATE_SNAP;
  if (update) fs.mkdirSync(DIR, { recursive: true });
  const tools = {};
  for (const c of CASES) {
    const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, timezoneId: 'Africa/Cairo' });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(c.n + ': ' + e.message));
    await p.clock.setFixedTime(new Date(c.at));
    await p.addInitScript((c) => {
      Math.random = () => c.r;
      localStorage.setItem('mockKey', 'x'); localStorage.setItem('voice', c.voice); localStorage.setItem('lang', c.lang);
      if (c.q) localStorage.setItem('mockQ', JSON.stringify(c.q));
      window.__ws = []; let n = 0;
      class FakeWS { constructor() { this.readyState = 1; this.k = ++n; setTimeout(() => this.onopen && this.onopen(), 30); }
        send(d) { const m = JSON.parse(d);
          if (m.setup) { window.__ws.push({ setup: m.setup.systemInstruction.parts[0].text, tools: m.setup.tools });
            setTimeout(() => { this.onmessage({ data: JSON.stringify({ setupComplete: {} }) });
              if (c.drop && this.k === 1) setTimeout(() => {   // a few words both ways, then the line drops (1011) and comes back
                this.onmessage({ data: JSON.stringify({ serverContent: { outputTranscription: { text: 'أهلاً، قول يا باشا' } } }) });
                this.onmessage({ data: JSON.stringify({ serverContent: { inputTranscription: { text: 'عايز أعرف النت النهارده' } } }) });
                setTimeout(() => { this.readyState = 3; this.onclose && this.onclose({ code: 1011, reason: 'internal' }); }, 200);
              }, 300);
            }, 30); }
          if (m.clientContent) window.__ws.push({ kick: m.clientContent.turns.map((t) => t.parts.map((x) => x.text).join('')).join('\n') });
          if (m.realtimeInput && m.realtimeInput.text) window.__ws.push({ kick: m.realtimeInput.text }); }   // (Dec 28: the opening after the mic goes as realtime text)
        close() { this.readyState = 3; } }
      window.WebSocket = FakeWS;
      const of = window.fetch.bind(window);
      window.fetch = async (u, o) => { u = String(u); if (o && o.method === 'POST') return new Response('{}'); if (/ntfy|\/json/.test(u) && !u.includes('config.json')) return new Response(''); return of(u, o); };
    }, c);
    await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1200);
    await p.evaluate((dial) => { location.hash = dial ? 'call-dial' : 'call-answer'; }, !c.q);
    await p.waitForTimeout(c.drop ? 4500 : 1500);
    const got = await p.evaluate(() => window.__ws);
    await ctx.close();
    const kind = c.q ? 'incoming' : 'dial';
    let txt = '', s = 0;
    for (const m of got) {
      if (m.setup != null) { txt += `===== setup ${++s} =====\n${m.setup}\n`;
        const tj = JSON.stringify(m.tools, null, 1); if (tools[kind] == null) tools[kind] = tj; else if (tools[kind] !== tj) errs.push(c.n + ': its tools differ from the other ' + kind + ' calls'); }
      else txt += `===== kick =====\n${m.kick}\n`;
    }
    if (!s) { errs.push(c.n + ': no Gemini setup was sent'); continue; }
    if (c.drop && s < 2) errs.push(c.n + ': the line dropped but no second setup (resume) came');
    const f = path.join(DIR, c.n + '.txt');
    if (update) fs.writeFileSync(f, txt);
    else if (!fs.existsSync(f)) errs.push(c.n + ': no fixture (run with UPDATE_SNAP=1 once)');
    else if (fs.readFileSync(f, 'utf8') !== txt) {
      const a = fs.readFileSync(f, 'utf8'), i = [...a].findIndex((ch, k) => ch !== txt[k]);
      fs.writeFileSync(path.join(require('os').tmpdir(), 'cc-snap-' + c.n + '.txt'), txt);
      errs.push(`${c.n}: the prompt changed at character ${i}: «${a.slice(Math.max(0, i - 40), i + 40)}» → «${txt.slice(Math.max(0, i - 40), i + 40)}» (new text in the temp folder)`);
    }
  }
  for (const k of ['dial', 'incoming']) {
    const f = path.join(DIR, 'tools_' + k + '.json');
    if (tools[k] == null) { errs.push('no ' + k + ' tools seen'); continue; }
    if (update) fs.writeFileSync(f, tools[k]);
    else if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== tools[k]) errs.push('the ' + k + ' tools changed (tools_' + k + '.json)');
  }
  // the persona file is loaded on its own (the tablet does that), before app.js
  const html = fs.readFileSync(path.join(__dirname, '..', 'app', 'index.html'), 'utf8');
  if (fs.existsSync(path.join(__dirname, '..', 'app', 'voice-core.js'))) {
    const iv = html.indexOf('src="voice-core.js"'), il = html.indexOf('src="live.js"'), ia = html.indexOf('src="app.js"');
    if (!(il >= 0 && iv > il && ia > iv)) errs.push('index.html must load live.js, then voice-core.js, then app.js');
  }
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
