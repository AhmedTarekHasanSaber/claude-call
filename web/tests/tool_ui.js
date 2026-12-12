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
      [{ name: "device_internet", args: { device: "desktop", action: "resume" } }]];
    class FakeWS { constructor() { this.readyState = 1; setTimeout(() => this.onopen && this.onopen(), 50); }
      send(d) { const m = JSON.parse(d);
        if (m.setup) { setTimeout(() => this.onmessage({ data: JSON.stringify({ setupComplete: {} }) }), 50);
          let i = 0; const next = () => { if (i < calls.length) { const fc = calls[i++].map((c, j) => ({ id: "c" + i + j, ...c })); this.onmessage({ data: JSON.stringify({ toolCall: { functionCalls: fc } }) }); } };
          this._next = next; setTimeout(next, 1500); }
        if (m.toolResponse) { console.log("TOOLRESP " + m.toolResponse.functionResponses[0].response.result.slice(0, 160)); setTimeout(this._next, 300); } }
      close() {} }
    window.WebSocket = FakeWS;
    let last = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { const c = JSON.parse(o.body); console.log('SENT ' + c.command); last = c; return new Response('{}'); }
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: last && last.id, kind: 'devices', result: '✓ تم' }) }) + '\n');
      if (u.includes('-hb/json')) return new Response('');
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);

  await p.evaluate(() => { location.hash = "call-dial"; }); await p.waitForTimeout(14000);
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
