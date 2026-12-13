// «الكليبات» opened on the saved copy updates itself when the NAS's fresh list comes (he said Dec 13: the newest
// event and the sun / moon didn't show: the open page kept the old copy)
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const now = Date.now() / 1000;
    const base = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [{ name: "Cam3", label: "Outdoor", ok: true, net: true }], tv: "on", live: false, yasmina: {}, hosts: {}, problems: [], tvq: { now: "", queue: [], done: {} } };
    if (!sessionStorage.getItem("seeded")) { sessionStorage.setItem("seeded", "1");
      localStorage.setItem("devState", JSON.stringify(Object.assign({}, base, { clips: [{ name: "mix-old.mp4", t: now - 7200, dur: 72, cams: ["Cam2", "Cam3"], mix: true }] })));
      localStorage.setItem("devStateAt", String(Date.now() - 3600000)); }
    const fresh = Object.assign({}, base, { clips: [{ name: "mix-new.mp4", t: now - 300, dur: 114, cams: ["Cam2", "Cam3"], mix: true, night: false },
      { name: "mix-old.mp4", t: now - 7200, dur: 72, cams: ["Cam2", "Cam3"], mix: true, night: true }] });
    let lastId = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { lastId = JSON.parse(o.body).id; } catch (e) {} return new Response('{}'); }
      if (u.includes('-st/json')) { if (!window.__ready) return new Response('');
        return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: lastId, kind: 'devices', state: fresh, result: "✓" }) }) + '\n'); }
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelector('.nav [data-t=settings]').click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#devs').click()); await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector('[data-tile=cams]').click()); await p.waitForTimeout(800);
  const rows = () => p.$$eval('.clrow', (a) => a.map((e) => e.dataset.clip + ':' + (e.querySelector('.cldn.sun') ? 'sun' : e.querySelector('.cldn.moon') ? 'moon' : '-')).join(' '));
  let r = await rows(); if (r !== 'mix-old.mp4:-') errs.push('saved copy first: ' + r);
  await p.evaluate(() => { window.__ready = true; }); await p.waitForTimeout(36000);   // the page asks again every 30 s
  r = await rows(); if (r !== 'mix-new.mp4:sun mix-old.mp4:moon') errs.push('fresh list in the open page: ' + r);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-clips-fresh.png' });
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
