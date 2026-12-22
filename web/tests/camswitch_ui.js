// «الكاميرات»: each camera has its own on / off switch (Dec 22): a tap sends only `off` (never the label), the sheet says
// so at once, a second tap turns it on again, and it says Surveillance keeps recording.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [{ name: "Cam3", label: "Outdoor", ok: true, net: true }], tv: "asleep", live: false,
      yasmina: {}, hosts: {}, clips: [], problems: [] };
    window.__sent = [];
    let lastId = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body); lastId = j.id; const c = JSON.parse(j.command);
        if (c.op === 'set' && c.cams) { window.__sent.push(c.cams[0]); Object.assign(state.cams[0], c.cams[0]); } } catch (e) {} return new Response('{}'); }
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: lastId, kind: 'devices', state, result: "✓" }) }) + '\n');
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelector('.nav [data-t=cams]').click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#cm_list').click()); await p.waitForTimeout(3000);
  const view = () => p.evaluate(() => { const s = document.querySelector('[data-camsw="0"]'), t = document.body.textContent;
    return s && { on: s.getAttribute('aria-pressed'), text: s.textContent.trim(), note: t.includes('التسجيل جوه برنامج المراقبة مكمّل') }; });
  let v = await view(); if (!v || v.on !== 'true' || !v.note) errs.push('before: ' + JSON.stringify(v));
  await p.click('[data-camsw="0"]'); await p.waitForTimeout(3000);
  v = await view(); if (!v || v.on !== 'false' || !v.text.includes('مقفولة')) errs.push('off: ' + JSON.stringify(v));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-camswitch.png' });
  await p.click('[data-camsw="0"]'); await p.waitForTimeout(3000);
  v = await view(); if (!v || v.on !== 'true') errs.push('on again: ' + JSON.stringify(v));
  const sent = await p.evaluate(() => JSON.stringify(window.__sent));
  if (sent !== JSON.stringify([{ name: "Cam3", off: true }, { name: "Cam3", off: false }])) errs.push('sent: ' + sent);
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
