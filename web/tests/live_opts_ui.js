// live.js opt-ins for the tablet (Farida 2): with none of them the phone's setup and messages are exactly today's;
// external mic feed (no getUserMedia), kick:null, setupExtra, {result, scheduling}, resumption, url, onUsage.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await require('./route.js')(p);
  await p.route('http://localhost:8765/blank.html', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!DOCTYPE html><script src="/app/live.js"></script>' }));
  await p.goto('http://localhost:8765/blank.html'); await p.waitForTimeout(300);
  const r = await p.evaluate(async () => {
    const sent = [], urls = [], gum = { n: 0 };
    const og = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = (c) => { gum.n++; return og(c); };
    class FakeWS { constructor(u) { urls.push(u); this.readyState = 1; FakeWS.last = this; setTimeout(() => this.onopen && this.onopen(), 5); }
      send(d) { const m = JSON.parse(d); sent.push(m); if (m.setup) setTimeout(() => this.onmessage({ data: JSON.stringify({ setupComplete: {} }) }), 5); }
      close() {} }
    window.WebSocket = FakeWS;
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    const base = (o) => Object.assign({ key: "k y", models: ["m1"], voice: "Kore", system: "SYS", tools: [{ functionDeclarations: [{ name: "t" }] }], onText() {}, onLevel() {} }, o);
    const out = {};
    // 1. defaults: today's setup, the kick, the phone's own mic, a string tool result
    let l = new GeminiLive(base({ onTool: () => "done" }));
    await l.begin === undefined; await l.connect(); await l.begin(); await wait(50);
    out.defSetup = sent[0]; out.defUrl = urls[0]; out.defKick = sent.filter((m) => m.realtimeInput && m.realtimeInput.text).length; out.defCc = sent.filter((m) => m.clientContent).length; out.defGum = gum.n;
    FakeWS.last.onmessage({ data: JSON.stringify({ toolCall: { functionCalls: [{ id: "a", name: "t", args: {} }] } }) }); await wait(50);
    out.defTool = sent.filter((m) => m.toolResponse).map((m) => m.toolResponse.functionResponses[0].response);
    l.stop(); sent.length = 0; urls.length = 0; gum.n = 0;
    // 2. the tablet: external mic, no kick, setupExtra, resumption, url, scheduling, usage
    const handles = [], usage = [];
    l = new GeminiLive(base({ external: true, kick: null, url: "wss://example.test/x?access_token=t", resume: "h1",
      setupExtra: (m) => ({ generationConfig: { speechConfig: { languageCode: "ar" } }, tools: [{ functionDeclarations: [{ name: "face" }] }], inputAudioTranscription: null, contextWindowCompression: { triggerTokens: "16000" } }),
      onTool: (fc) => fc.name === "face" ? { result: "ok", scheduling: "SILENT" } : "x", onResumeHandle: (h) => handles.push(h), onUsage: (u) => usage.push(u) }));
    await l.connect(); await l.begin(); await wait(30);
    const pcm = (v) => { const a = new Int16Array(320); a.fill(v); return a; };
    out.fed = [l.feed(pcm(1)), l.feed(pcm(2).buffer), l.feed(pcm(3))];
    out.end = l.endAudio();
    out.setup = sent[0].setup; out.url = urls[0]; out.gum = gum.n; out.kick = sent.filter((m) => m.clientContent).length;
    out.audio = sent.filter((m) => m.realtimeInput && m.realtimeInput.audio).map((m) => new Int16Array(Uint8Array.from(atob(m.realtimeInput.audio.data), (c) => c.charCodeAt(0)).buffer)[0]);
    out.streamEnd = sent.filter((m) => m.realtimeInput && m.realtimeInput.audioStreamEnd).length;
    FakeWS.last.onmessage({ data: JSON.stringify({ sessionResumptionUpdate: { newHandle: "h2", resumable: true } }) });
    FakeWS.last.onmessage({ data: JSON.stringify({ usageMetadata: { totalTokenCount: 9 } }) });
    FakeWS.last.onmessage({ data: JSON.stringify({ toolCall: { functionCalls: [{ id: "f", name: "face", args: {} }] } }) }); await wait(50);
    out.tool = sent.filter((m) => m.toolResponse).map((m) => m.toolResponse.functionResponses[0].response);
    out.handles = handles; out.usage = usage.length;
    l.stop();
    // 3. resume "" asks for handles without one
    sent.length = 0;
    l = new GeminiLive(base({ external: true, resume: "" })); await l.connect(); out.resumeEmpty = sent[0].setup.sessionResumption; l.stop();
    return out;
  });
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const DEF = { setup: { model: "models/m1", generationConfig: { responseModalities: ["AUDIO"], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } } } },
    systemInstruction: { parts: [{ text: "SYS" }] }, tools: [{ functionDeclarations: [{ name: "t" }] }], inputAudioTranscription: {}, outputAudioTranscription: {},
    realtimeInputConfig: { automaticActivityDetection: { startOfSpeechSensitivity: "START_SENSITIVITY_HIGH", endOfSpeechSensitivity: "END_SENSITIVITY_LOW", prefixPaddingMs: 300, silenceDurationMs: 850 } } } };
  if (!eq(r.defSetup, DEF)) errs.push('default setup changed: ' + JSON.stringify(r.defSetup));
  if (!/BidiGenerateContent\?key=k%20y$/.test(r.defUrl)) errs.push('default url: ' + r.defUrl);
  if (r.defKick !== 1 || r.defGum !== 1) errs.push('default kick + own mic: ' + r.defKick + ' ' + r.defGum);
  // Dec 28: with the mic on, the opening is realtime text, never a clientContent turn (1007 on the native-audio models)
  if (r.defCc !== 0) errs.push('the opening went as clientContent after the mic: ' + r.defCc);
  if (!eq(r.defTool, [{ result: "done" }])) errs.push('default tool response: ' + JSON.stringify(r.defTool));
  if (r.gum !== 0) errs.push('external: getUserMedia opened');
  if (r.kick !== 0) errs.push('kick:null sent a kick');
  if (!eq(r.fed, [true, true, true]) || !eq(r.audio, [1, 2, 3])) errs.push('external feed in order: ' + JSON.stringify(r.fed) + JSON.stringify(r.audio));
  if (!r.end || r.streamEnd !== 1) errs.push('endAudio');
  if (r.url !== "wss://example.test/x?access_token=t") errs.push('url: ' + r.url);
  const s = r.setup || {};
  if (s.generationConfig.speechConfig.languageCode !== "ar" || s.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName !== "Kore") errs.push('setupExtra deep merge: ' + JSON.stringify(s.generationConfig));
  if (!eq(s.tools, [{ functionDeclarations: [{ name: "face" }] }])) errs.push('setupExtra tools replace');
  if ("inputAudioTranscription" in s || !s.outputAudioTranscription) errs.push('setupExtra null deletes');
  if (!eq(s.sessionResumption, { handle: "h1" }) || !eq(s.contextWindowCompression, { triggerTokens: "16000" })) errs.push('resumption in setup: ' + JSON.stringify(s));
  if (!eq(r.tool, [{ result: "ok", scheduling: "SILENT" }])) errs.push('scheduling on the wire: ' + JSON.stringify(r.tool));
  if (!eq(r.handles, ["h2"]) || r.usage !== 1) errs.push('handles/usage: ' + JSON.stringify(r.handles) + r.usage);
  if (!eq(r.resumeEmpty, {})) errs.push('resume "": ' + JSON.stringify(r.resumeEmpty));
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
