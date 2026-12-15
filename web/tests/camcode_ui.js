// Dec 15: the live view straight from the cameras needs each camera's verification code. He types it in «الكاميرات»;
// it goes to the NAS only over the home Wi-Fi (never ntfy, never kept on the phone), and the sheet then says it is saved.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [{ name: "Cam3", label: "Outdoor", ok: true, net: true }], tv: "asleep", live: false,
      yasmina: {}, hosts: {}, clips: [], problems: [], clips_url: "http://10.0.0.5:8973" };
    window.__ntfy = []; window.__lan = [];
    let lastId = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { window.__ntfy.push(String(o.body)); try { lastId = JSON.parse(o.body).id; } catch (e) {} return new Response('{}'); }
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: lastId, kind: 'devices', state, result: "✓" }) }) + '\n');
      return of(u, o);
    };
    window.__lanOn = (on) => { if (!on) return;
      window.Native = Object.assign(window.Native || {}, { lanFetch(id, url, body) {
        window.__lan.push({ url, body });
        let out = { ok: true, via: 'lan' };
        if (url.includes('/cc/in/cmd')) { const j = JSON.parse(body); lastId = j.id; const c = JSON.parse(j.command);
          if (c.op === 'cam_code') { state.cams[0].code = true; window.__ans = { id: j.id, kind: 'devices', result: `✓ كود ${c.cam} اتحفظ على الـ NAS`, state }; } }
        if (url.includes('/cc/out/st')) out = { items: window.__ans ? [{ m: window.__ans }] : [] };
        setTimeout(() => window.__lanCb(id, 200, JSON.stringify(out)), 50);
      } });
      localStorage.setItem('lanBase', 'http://10.0.0.5:8973');
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelector('.nav [data-t=settings]').click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#devs').click()); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('[data-tile=camlist]').click()); await p.waitForTimeout(800);
  const typ = await p.evaluate(() => { const i = document.querySelector('[data-camcode]'); return i && i.type; });
  if (typ !== 'password') errs.push('code field: ' + typ);
  const send = async () => { await p.fill('[data-camcode="0"]', 'ABCDEF'); await p.evaluate(() => document.querySelector('[data-camcode="0"]').dispatchEvent(new Event('change'))); await p.waitForTimeout(3000); };
  // away from the house (no Wi-Fi way to the NAS): nothing is sent anywhere
  await send();
  if (await p.evaluate(() => window.__ntfy.some((x) => x.includes('cam_code')))) errs.push('code went to ntfy');
  if (!(await p.evaluate(() => document.body.textContent.includes('واي فاي البيت')))) errs.push('no «needs home Wi-Fi» note');
  // on the home Wi-Fi: it goes to the NAS there, and the sheet says it is saved; never ntfy, never kept on the phone
  await p.evaluate(() => window.__lanOn(true)); await send();
  const r = await p.evaluate(() => ({ lan: window.__lan.some((x) => x.url.includes('/cc/in/cmd') && x.body.includes('cam_code')),
    ntfy: window.__ntfy.some((x) => x.includes('cam_code')), kept: JSON.stringify(localStorage).includes('ABCDEF'),
    field: document.querySelector('[data-camcode="0"]').value, saved: document.body.textContent.includes('محفوظ على الـ NAS') }));
  if (!r.lan || r.ntfy || r.kept || r.field || !r.saved) errs.push('home Wi-Fi: ' + JSON.stringify(r));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-camcode.png' });
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
