// He said Dec 13: a tap on the TV tile opens its options (on or off), the tile only shows its state; «بث الكاميرات»
// plays on the TV, never a link on the phone (watching on the TV saves the phone's internet).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [{ name: "Cam3", label: "Outdoor", ok: true, net: true }], tv: "asleep", live: false,
      yasmina: {}, hosts: {}, clips: [], problems: [], clips_url: "http://nas:8973" };
    window.__sent = []; window.__opened = []; window.open = (u) => { window.__opened.push(String(u)); };
    let lastId = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body); lastId = j.id; const c = JSON.parse(j.command || "{}"); if (c.what) window.__sent.push(c.what);
        if (c.what === 'live_on') state.live = true; } catch (e) {} return new Response('{}'); }
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: lastId, kind: 'devices', state, result: "✓" }) }) + '\n');
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelector('.nav [data-t=settings]').click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#devs').click()); await p.waitForTimeout(2500);
  // the TV is off: a tap opens its options and turns nothing on
  await p.evaluate(() => document.querySelector('[data-tile=tv]').click()); await p.waitForTimeout(600);
  const menu = await p.$$eval('.hostmenu .opt', (a) => a.map((e) => e.textContent));
  if (!menu.some((t) => t.includes('شغّله')) || !menu.some((t) => t.includes('الكاميرات'))) errs.push('TV menu: ' + JSON.stringify(menu));
  let sent = await p.evaluate(() => window.__sent.filter((w) => w !== 'get'));
  if (sent.length) errs.push('a tap on the TV sent ' + sent.join(','));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-tvtile.png' });
  await p.evaluate(() => document.querySelector('#hmx').click()); await p.waitForTimeout(600);
  // «بث الكاميرات»: on the TV, no link opened on the phone
  await p.evaluate(() => document.querySelector('[data-tile=live]').click()); await p.waitForTimeout(2500);
  sent = await p.evaluate(() => window.__sent);
  if (!sent.includes('live_on') || sent.includes('live_phone')) errs.push('live tile sent ' + sent.join(','));
  const opened = await p.evaluate(() => window.__opened);
  if (opened.length) errs.push('opened a link: ' + opened.join(','));
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
