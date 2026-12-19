const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { const t = m.text(); if (m.type() === 'error') errs.push(t); else if (/^(SENT|TOOLRESP)/.test(t)) console.log(t); });
  await p.addInitScript(() => {
    const now = Date.now() / 1000;
    localStorage.setItem("mockKey", "x"); localStorage.setItem("netDevs", JSON.stringify([{ mac: "aa:09", name: "Kid", host: "", on: true }, { mac: "aa:01", name: "Kid-Phone", host: "", on: true }, { mac: "aa:02", name: "DESKTOP-PC1", host: "", on: true, paused: 0 }, { mac: "aa:03", name: "", host: "Galaxy-Tab", on: false, sched: ["00:00", "07:00"] }]));
    const calls = [[{ name: "device_internet", args: { device: "Galaxy-Tab", action: "schedule", from: "11 PM", until: "7:00" } }],
      [{ name: "device_internet", args: { device: "Galaxy-Tab", action: "schedule", from: "x" } }],[{ name: "device_internet", args: { device: "Kid laptop", action: "pause", minutes: 60 } }],
      [{ name: "device_internet", args: { device: "Kid-Phone", action: "pause", until: "soon" } }],
      [{ name: "device_internet", args: { device: "Kid-Phone", action: "pause", until: "7 AM" } }],
      [{ name: "device_internet", args: { device: "kid-phone", action: "status" } }],[{ name: "device_internet", args: { device: "التابلت", action: "pause", minutes: 60 } }],
      [{ name: "device_internet", args: { device: "Kid-Phone", action: "pause", until: "07:00" } }],
      [{ name: "device_internet", args: { device: "galaxy tab", action: "status" } }],
      [{ name: "device_internet", args: { device: "desktop", action: "resume" } }],
      // the other dial tools (Farida 2 W1: their texts are kept word for word before they move to voice-core.js)
      [{ name: "desk", args: { action: "fly" } }], [{ name: "desk", args: { action: "height", cm: 50 } }], [{ name: "desk", args: { action: "up" } }],
      [{ name: "house_status", args: {} }], [{ name: "reply_house", args: { answer: "أيوه" } }],
      [{ name: "send_command", args: { command: "شغّل التلفزيون على يوتيوب" } }], [{ name: "send_command", args: { command: "شغّل التلفزيون على يوتيوب" } }],
      [{ name: "end_call", args: {} }]];
    // the house's last heartbeat a minute ago (house_status reads it from the phone)
    localStorage.setItem("houseHB", JSON.stringify({ t: now - 60, today_mb: 1500, month_mb: 42000, month_from: "15", problems: [["p1", "الكاميرا ٢ مش بتسجل"]], net_on: 9, top_today: [["Kid-Phone", 700]] }));
    localStorage.setItem("nasSeen", String(Date.now() - 60e3));
    class FakeWS { constructor() { this.readyState = 1; setTimeout(() => this.onopen && this.onopen(), 50); }
      send(d) { const m = JSON.parse(d);
        if (m.setup) { setTimeout(() => this.onmessage({ data: JSON.stringify({ setupComplete: {} }) }), 50);
          let i = 0; const next = () => { if (i < calls.length) { const fc = calls[i++].map((c, j) => ({ id: "c" + i + j, ...c })); this.onmessage({ data: JSON.stringify({ toolCall: { functionCalls: fc } }) }); } };
          this._next = next; setTimeout(next, 1500); }
        if (m.toolResponse) { const r = m.toolResponse.functionResponses[0].response.result; (window.__resp = window.__resp || []).push(r); console.log("TOOLRESP " + r.slice(0, 160)); setTimeout(this._next, 300); } }
      close() {} }
    window.WebSocket = FakeWS;
    let last = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { const c = JSON.parse(o.body); console.log('SENT ' + c.command); (window.__sent = window.__sent || []).push(c); last = c; return new Response('{}'); }
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: last && last.id, kind: 'devices', result: '✓ تم' }) }) + '\n');
      if (u.includes('-hb/json')) return new Response('');
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);

  await p.evaluate(() => { location.hash = "call-dial"; }); await p.waitForTimeout(19000);
  // each tool's answer, word for word, in order (the first round; a second session may replay them)
  const SAY = "\n(قوله النتيجة في جملة قصيرة بالمصري.)", WHICH = "مش عارف أنهي جهاز. الأجهزة اللي أعرفها: Kid، Kid-Phone، DESKTOP-PC1، Galaxy-Tab. نادي تاني بالاسم زي ما هو مكتوب هنا بالظبط، ولو مش متأكد أنهي فيهم اسأله.";
  const want = ["✓ تم" + SAY, "محتاج from وuntil بصيغة HH:MM (من امتى لامتى كل يوم)، زي from 23:00 until 07:00.", WHICH,
    "مافهمتش لحد الساعة كام. ابعت until بصيغة HH:MM زي 07:00.", "✓ تم" + SAY, "Kid-Phone: النت مقطوع عنه لحد ٧:٠٠ ص.", WHICH, "✓ تم" + SAY,
    "Galaxy-Tab: النت شغال عنده، وبيتقطع كل يوم من 00:00 لـ 07:00.", "✓ تم" + SAY,
    "الأمر ده مش من أوامر المكتب. استخدم up أو down أو work أو height أو stop أو status.",
    "الارتفاع لازم يبقى بين ٦٨ و١٣٣ سم. قوله كده واسأله عايزه على كام.",
    "✓ تم\n(قوله النتيجة دي في جملة قصيرة بالمصري: وقف على كام سنتي، أو ليه ماتحركش. وبعدين اسأله «كده تمام؟» واسكت. ماتقفلش المكالمة ولا تودّع غير لما يقول تمام أو خلاص أو باي أو طير إنت أو حاجة بالمعنى ده.)",
    "الـ NAS شغال (آخر إشارة دلوقتي).\nالنت النهارده: 1.5 جيجا، والشهر ده من 15: 42 جيجا.\nأكتر الأجهزة النهارده: Kid-Phone 700 ميجا.\nمشاكل مفتوحة: الكاميرا ٢ مش بتسجل.\n9 أجهزة متوصّلة بالشبكة دلوقتي.\n(قوله اللي سأل عليه بس، في جملة أو اتنين بالمصري، بالأرقام بالجيجا أو الميجا.)",
    "مفيش سؤال من البيت مستني رد. لو ده طلب جديد استخدم send_command.",
    "الأمر اتبعت للبيت. لو لسه ماقلتلوش، قوله «بعته» في كلمة واحدة واسأله لو عايز حاجة تانية. لو قلتها خلاص ماتكررهاش. لو قال لأ، ودّعه ونادِ end_call.",
    "الطلب ده اتبعت قبل كده. ماتبعتهوش تاني وماتقولش «بعته» تاني.",
    "لسه ماقلتش أي حاجة وهو ماسمعش منك كلمة. قول الكلام اللي معاك الأول بصوتك (التقرير أو السؤال)، وبعدين استنى رده."];
  const got = await p.evaluate(() => window.__resp || []);
  want.forEach((w, i) => { if (got[i] !== w) errs.push(`tool answer ${i + 1}: ${JSON.stringify(got[i])} ≠ ${JSON.stringify(w)}`); });
  // what went to the house: signed devices commands (and the pause till 7 AM in whole minutes), the request in his words
  const sent = await p.evaluate(() => window.__sent || []);
  const dev = (x) => sent.find((c) => c.kind === "devices" && c.command === x);
  for (const x of ['{"op":"act","what":"sched","mac":"aa:03","start":"23:00","end":"07:00","name":"Galaxy-Tab"}', '{"op":"act","what":"resume","mac":"aa:02","name":"DESKTOP-PC1"}',
    '{"op":"act","what":"desk","args":["go","ARRIVING"]}']) {
    const c = dev(x); if (!c) { errs.push("not sent: " + x); continue; }
    if (!/^c-dev-[0-9a-z]+$/.test(c.id) || !/^[0-9a-f]{64}$/.test(c.sig || "") || typeof c.ts !== "number") errs.push("devices command not signed right: " + JSON.stringify(c).slice(0, 200));
  }
  if (!sent.some((c) => c.kind === "devices" && /^\{"op":"act","what":"pause","mac":"aa:01","minutes":\d+,"name":"Kid-Phone"\}$/.test(c.command))) errs.push("the pause till 7 AM was not sent");
  const cmd = sent.find((c) => /شغّل التلفزيون على يوتيوب/.test(c.command || "") && c.kind !== "devices");
  if (!cmd) errs.push("send_command: nothing went to the house");
  else if (!/^c-[0-9a-z]+$/.test(cmd.id) || !/^[0-9a-f]{64}$/.test(cmd.sig || "") || cmd.command !== "شغّل التلفزيون على يوتيوب") errs.push("send_command sent: " + JSON.stringify(cmd).slice(0, 300));
  if (sent.filter((c) => /شغّل التلفزيون على يوتيوب/.test(c.command || "")).length !== 1) errs.push("send_command: the same request went twice");
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
