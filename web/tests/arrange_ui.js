// He asked Dec 15: «لما ادوس عالايكونات دي hold تتهز زي iphone و اعرف اعدل اماكنهم… فكل ال app… الاوردر الجديد يتحفظ
// عالموبايل و ال nas». A long press starts the arranging (no menu opens), a drag moves a tile, the order is sent to the
// NAS and kept after a reload; an order the NAS has that is newer wins; the home shortcuts and settings sections too.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [{ name: "Cam3", label: "Outdoor", ok: true, net: true }], tv: "on", live: false,
      yasmina: {}, hosts: {}, clips: [], problems: [], clips_url: "http://nas:8973" };
    if (localStorage.getItem("nasOrderTest")) state.ui_order = { devices: { ids: ["desk", "tv"], at: Date.now() + 60000 } };
    window.__orders = []; let lastId = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body); lastId = j.id; const c = JSON.parse(j.command || "{}"); if (c.order) window.__orders.push(c.order); } catch (e) {} return new Response('{}'); }
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: lastId, kind: 'devices', state, result: "✓" }) }) + '\n');
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  const openDevs = async () => { await p.evaluate(() => document.querySelector('.nav [data-t=devs]').click()); await p.waitForTimeout(2500); };
  const reopenDevs = async () => { await p.evaluate(() => document.querySelector('.nav [data-t=home]').click()); await p.waitForTimeout(400); await openDevs(); };
  const order = () => p.$$eval('.dtiles > [data-tile]', (a) => a.map((e) => e.dataset.tile));
  const centre = async (sel) => { const r = await (await p.$(sel)).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  await openDevs();
  const before = await order();
  // a long press: they shake, the bar shows, nothing opens
  let [x, y] = await centre('[data-tile=tv]');
  await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(750); await p.mouse.up(); await p.waitForTimeout(300);
  if (!(await p.$('.dtiles.arranging'))) errs.push('a long press did not start the arranging');
  if (!(await p.$('.arrbar.show'))) errs.push('no «تم» bar');
  if (await p.$('.hostmenu')) errs.push('a long press opened the TV menu');
  // drag the TV onto the 4th tile's place
  const [tx, ty] = await centre(`[data-tile=${before[3]}]`);
  await p.mouse.move(x, y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) { await p.mouse.move(x + (tx - x) * i / 12, y + (ty - y) * i / 12); await p.waitForTimeout(30); }
  await p.waitForTimeout(400); await p.screenshot({ path: require('os').tmpdir() + '/cc-arrange.png' });
  await p.mouse.up(); await p.waitForTimeout(500);
  const after = await order();
  if (after.indexOf('tv') !== 3) errs.push('the TV did not move to the 4th place: ' + JSON.stringify(after));
  const sent = await p.evaluate(() => window.__orders);
  if (!sent.length || sent[sent.length - 1].key !== 'devices' || sent[sent.length - 1].ids[3] !== 'tv') errs.push('order not sent to the NAS: ' + JSON.stringify(sent));
  if (await p.$('.hostmenu')) errs.push('the drag opened a menu');
  await p.evaluate(() => document.querySelector('.arrbar .arrdone').click()); await p.waitForTimeout(500);
  if (await p.$('.arranging')) errs.push('«تم» did not end it');
  // a tap opens its menu again
  await p.evaluate(() => document.querySelector('[data-tile=tv]').click()); await p.waitForTimeout(600);
  if (!(await p.$('.hostmenu'))) errs.push('after «تم» a tap did not open the TV menu');
  // kept after a reload
  await p.reload(); await p.waitForTimeout(1500); await openDevs();
  if ((await order()).indexOf('tv') !== 3) errs.push('order lost after a reload: ' + JSON.stringify(await order()));
  // a newer order from the NAS (another phone / a reinstall) wins
  await p.evaluate(() => localStorage.setItem("nasOrderTest", "1")); await p.reload(); await p.waitForTimeout(1500); await openDevs();
  await reopenDevs();
  const nas = await order();
  if (nas[0] !== 'desk' || nas[1] !== 'tv') errs.push('the NAS order did not win: ' + JSON.stringify(nas));
  // the home shortcuts: a long press shakes them too
  await p.reload(); await p.waitForTimeout(1500);
  await p.evaluate(() => { const h = document.querySelector('.nav [data-t=home]'); if (h) h.click(); }); await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector('#quick').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
  [x, y] = await centre('#quick [data-q=desk]');
  await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(750); await p.mouse.up(); await p.waitForTimeout(300);
  if (!(await p.$('#quick.arranging'))) errs.push('the home shortcuts did not start arranging');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-arrange-home.png' });
  await p.evaluate(() => document.querySelector('.arrbar .arrdone').click()); await p.waitForTimeout(400);
  // the settings sections move as one (heading + card)
  await p.evaluate(() => { document.querySelector('.nav [data-t=settings]').click(); }); await p.waitForTimeout(500);
  const secs = await p.$$eval('.home .arrbox > [data-arr-id]', (a) => a.map((e) => e.dataset.arrId));
  if (secs.length < 5 || !secs.includes('calls')) errs.push('settings sections: ' + JSON.stringify(secs));
  // Jan 1, 2027: a tile moves inside its group (a long press on it), a whole group from its heading; the order is kept by the group's own name
  const tl = () => p.$$eval('#setarr [data-o=farida] .stile', (a) => a.map((e) => e.id).join()), gr = () => p.$$eval('#setarr > [data-o]', (a) => a.map((e) => e.dataset.o).join());
  const drag = async (from, to) => { await p.evaluate((q) => document.querySelector(q).scrollIntoView({ block: 'center' }), from); await p.waitForTimeout(300); const [fx, fy] = await centre(from);
    await p.mouse.move(fx, fy); await p.mouse.down(); await p.waitForTimeout(750); await p.mouse.up(); await p.waitForTimeout(300); const [a, b2] = await centre(from), [c, d] = await centre(to); await p.mouse.move(a, b2); await p.mouse.down();
    for (let i = 1; i <= 10; i++) { await p.mouse.move(a + (c - a) * i / 10, b2 + (d - b2) * i / 10); await p.waitForTimeout(30); } await p.mouse.up(); await p.waitForTimeout(400); };
  const t0 = await tl(), g0 = await gr(); await drag('#stune', '#sme');
  if (await p.$('body > div > .sheet')) errs.push('a long press on a settings tile opened its page');
  const t1 = await tl(); if (t1 === t0 || t1.split(',')[1] !== 'stune') errs.push('the settings tile did not move: ' + t0 + ' -> ' + t1);
  await p.evaluate(() => document.querySelector('.arrbar .arrdone').click()); await p.waitForTimeout(500);
  await drag('#setarr [data-o=farida] > .sec', '#setarr [data-o=people] > .sec'); const g1 = await gr(); if (g1 === g0 || g1.split(',')[0] !== 'farida') errs.push('the group did not move: ' + g1);
  await p.evaluate(() => document.querySelector('.arrbar .arrdone').click()); await p.waitForTimeout(500);
  const so = await p.evaluate(() => window.__orders.slice(-2).map((o) => o.key).join()); if (so !== 'set-farida,setgroups') errs.push('the settings order not sent: ' + so);
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
})();
