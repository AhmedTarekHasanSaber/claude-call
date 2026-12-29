// The cameras' board (he asked Dec 28 and again Dec 29 «مربعات … اقدر عن طريقه اعيد ترتيب الكاميرات، ويبقى موجود سامبل صوره
// في كل مربع»): in «الكاميرات», a button opens boxes shaped like the TV's screen (5 cameras = 3 columns + one empty box),
// a still in each, a long press + drag reorders them and the order goes to the NAS as «camorder».
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const px = "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==";
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, tv: "on", live: false, yasmina: {}, hosts: {}, problems: [], clips: [],
      cams: ["Cam2", "Cam3", "Car Cam", "Car Cam 2", "Husky"].map((n) => ({ name: n, label: n === "Car Cam" ? "Car Cam 1" : "", ok: true })),
      camset: {}, tvq: { now: "", queue: [], done: {} } };
    window.__orders = []; let lastId = null, last = {}; const ids = []; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body); lastId = j.id; ids.push(j.id); last = JSON.parse(j.command || "{}"); if (last.order) window.__orders.push(last.order); } catch (e) {} return new Response('{}'); }
      if (u.includes('-st/json')) {   // every asked id answered (the page asks several things at once)
        return new Response(ids.map((id) => JSON.stringify({ event: 'message', message: JSON.stringify({ id, kind: 'devices', state: JSON.parse(JSON.stringify(state)),
          stills: { Cam2: px, Cam3: px, "Car Cam": px, "Car Cam 2": px } }) })).join('\n') + '\n'); }   // Husky without a picture
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('.nav [data-t=cams]').click()); await p.waitForTimeout(3000);
  if (await p.$('#cm_board')) errs.push('a second button: the board is in «ترتيب الكاميرات وأساميها» (Dec 29)');
  {
    await p.evaluate(() => document.querySelector('#cm_list').click()); await p.waitForTimeout(3500);
    if (!(await p.$('#camord [data-cn]'))) errs.push('the list is not on the same page');
    const tiles = await p.$$eval('.cbgrid .cbtile', (a) => a.map((e) => (e.classList.contains('cbspare') ? '+' : e.dataset.cn) + (e.querySelector('img') ? '*' : '')));
    if (tiles.join(',') !== 'Cam2*,Cam3*,Car Cam*,Car Cam 2*,Husky,+') errs.push('tiles: ' + tiles.join(','));
    const cols = await p.$eval('.cbgrid', (e) => getComputedStyle(e).gridTemplateColumns.split(' ').length);
    if (cols !== 3) errs.push('columns: ' + cols);
    const one = await p.$eval('[data-cn="Car Cam"] span', (e) => e.textContent);
    if (one !== 'Car Cam 1') errs.push('one name: ' + one);
    const box = async (n) => { const r = await p.$eval(`.cbtile[data-cn="${n}"]`, (e) => { const b = e.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }); return r; };
    const [x, y] = await box('Husky'); await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(750); await p.mouse.up(); await p.waitForTimeout(300);
    const [x2, y2] = await box('Husky'), [tx, ty] = await box('Cam2');
    await p.mouse.move(x2, y2); await p.mouse.down();
    for (let i = 1; i <= 12; i++) { await p.mouse.move(x2 + (tx - x2) * i / 12, y2 + (ty - y2) * i / 12); await p.waitForTimeout(30); }
    await p.waitForTimeout(400); await p.mouse.up(); await p.waitForTimeout(500);
    const after = await p.$$eval('#cbord > .cbtile', (a) => a.map((e) => e.dataset.cn));
    if (after[0] !== 'Husky') errs.push('not moved: ' + after.join(','));
    await p.screenshot({ path: require('os').tmpdir() + '/cc-camboard.png' });
    await p.evaluate(() => { const d = document.querySelector('.arrdone'); if (d) d.click(); }); await p.waitForTimeout(500);
    const list = await p.$$eval('#camord > [data-cn]', (a) => a.map((e) => e.dataset.cn));
    if (list[0] !== 'Husky') errs.push('the list did not follow the board: ' + list.join(','));
    const sent = await p.evaluate(() => window.__orders);
    const lastO = sent[sent.length - 1];
    if (!lastO || lastO.key !== 'camorder' || lastO.ids[0] !== 'Husky') errs.push('order not sent: ' + JSON.stringify(sent));
  }
  await b.close(); console.log(errs.length ? errs.join('\n') : 'no errors');
})();
