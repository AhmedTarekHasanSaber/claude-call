// He said Dec 13: a tap on the TV tile opens its options (on or off), the tile only shows its state; «بث الكاميرات»
// plays on the TV, never a link on the phone (watching on the TV saves the phone's internet).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [{ name: "Cam3", label: "Outdoor", ok: true, net: true }], tv: localStorage.getItem("tvOnTest") ? "on" : "asleep", live: false,
      yasmina: {}, hosts: {}, clips: [], problems: [], clips_url: "http://nas:8973" };
    window.__sent = []; window.__opened = []; window.open = (u) => { window.__opened.push(String(u)); };
    window.__state = state; window.__tvv = { v: 12, max: 15 }; window.__vset = [];
    const of = window.fetch.bind(window), asked = [];   // every command, each answered by its own id (several can wait at once)
    const answer = (id, c) => c.op === 'tv_vol' ? { id, kind: 'devices', tvvol: Object.assign({}, window.__tvv) } : c.op === 'tv_recent'
        ? { id, kind: 'devices', recent: [{ id: 'plex:101', app: 'plex', title: 'The Bear', sub: 'S3 · E4 · Violet', pct: 42, offset: 812000, img: '' },
            { id: 'plex:202', app: 'plex', title: 'Dune: Part Two', sub: '2024', pct: 70, offset: 4200000, img: '' }] } : { id, kind: 'devices', state, result: "✓" };
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body); const c = JSON.parse(j.command || "{}"); window.__lastCmd = c; if (c.what) window.__sent.push(c.what);
        if (c.what === 'live_toggle') state.live = !state.live;
        if (c.op === 'tv_vol' && c.set != null) { window.__vset.push(c.set); window.__tvv.v = c.set; }
        asked.push([j.id, c]); if (asked.length > 12) asked.shift(); } catch (e) {} return new Response('{}'); }
      if (u.includes('-st/json')) return new Response(asked.map(([id, c]) => JSON.stringify({ event: 'message', message: JSON.stringify(answer(id, c)) })).join('\n') + '\n');
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelector('.nav [data-t=settings]').click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#devs').click()); await p.waitForTimeout(2500);
  // the TV is off: a tap opens its options and turns nothing on
  await p.evaluate(() => document.querySelector('[data-tile=tv]').click()); await p.waitForTimeout(600);
  const menu = await p.$$eval('.hostmenu .opt', (a) => a.map((e) => e.textContent));
  // Dec 15 he asked: nothing of the cameras in the TV's menu; his apps as glossy icons instead
  if (!menu.some((t) => t.includes('شغّله')) || menu.some((t) => /الكاميرات|كليبات|آخر حدث/.test(t))) errs.push('TV menu: ' + JSON.stringify(menu));
  const apps = await p.$$eval('.hostmenu .hmapp', (a) => a.map((e) => [e.dataset.app, e.textContent.trim(), !!e.querySelector('.ic.pro svg')]));
  if (apps.map((a) => a[0]).join() !== 'plex,prime,shahid,youtube' || apps.some((a) => !a[2])) errs.push('TV apps: ' + JSON.stringify(apps));
  let sent = await p.evaluate(() => window.__sent.filter((w) => w !== 'get'));
  if (sent.length) errs.push('a tap on the TV sent ' + sent.join(','));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-tvtile.png' });
  // what he was watching on Plex: posters with how far he got; a tap goes on with it (Dec 15)
  await p.waitForTimeout(2500);
  const recs = await p.$$eval('.hostmenu .hmrc', (a) => a.map((e) => [e.dataset.rec, e.querySelector('b').textContent, e.querySelector('i').style.width]));
  if (recs.map((r) => r[0]).join() !== 'plex:101,plex:202' || recs[0][2] !== '42%') errs.push('recent: ' + JSON.stringify(recs));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-tvrecent.png' });
  // a tap on an app: the menu closes and the NAS is asked to open it (it turns the TV on first)
  await p.evaluate(() => document.querySelector('.hmapp[data-app=shahid]').click()); await p.waitForTimeout(2500);
  const lastApp = await p.evaluate(() => window.__lastCmd);
  if (!lastApp || lastApp.what !== 'tv_app' || lastApp.app !== 'shahid' || await p.$('.hostmenu')) errs.push('app tap sent ' + JSON.stringify(lastApp));
  await p.evaluate(() => document.querySelector('[data-tile=tv]').click()); await p.waitForTimeout(3000);
  await p.evaluate(() => document.querySelector('.hmrc[data-rec="plex:101"]').click()); await p.waitForTimeout(2500);
  const res = await p.evaluate(() => window.__lastCmd);
  if (!res || res.what !== 'tv_resume' || res.item !== 'plex:101' || res.offset !== 812000 || await p.$('.hostmenu')) errs.push('resume sent ' + JSON.stringify(res));
  // the TV's state may list only the apps it has
  await p.evaluate(() => { window.__state.tv_apps = [{ id: "youtube", name: "YouTube" }, { id: "plex", name: "Plex" }]; window.__state.tv = "asleep"; });
  await p.evaluate(() => document.querySelector('#hmx') && document.querySelector('#hmx').click());
  // the cameras page has the clips-on-TV switch now
  await p.evaluate(() => document.querySelector('[data-tile=camlist]').click()); await p.waitForTimeout(600);
  const sw = await p.$eval('#cmclips', (e) => e.textContent).catch(() => '');
  if (!sw.includes('كليبات الحركة على التلفزيون')) errs.push('no clips switch in the cameras page');
  await p.evaluate(() => document.querySelector('#cmclips').click()); await p.waitForTimeout(2500);
  if ((await p.evaluate(() => window.__lastCmd)).cams_tv !== false) errs.push('clips switch sent ' + JSON.stringify(await p.evaluate(() => window.__lastCmd)));
  await p.evaluate(() => document.querySelector('#cmdone').click()); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('[data-tile=tv]').click()); await p.waitForTimeout(600);
  const apps2 = await p.$$eval('.hostmenu .hmapp', (a) => a.map((e) => e.dataset.app));
  if (apps2.join() !== 'youtube,plex') errs.push('TV apps from the state: ' + apps2.join());
  await p.evaluate(() => document.querySelector('#hmx').click()); await p.waitForTimeout(600);
  // «بث الكاميرات»: on the TV, no link opened on the phone
  await p.evaluate(() => document.querySelector('[data-tile=live]').click()); await p.waitForTimeout(2500);
  sent = await p.evaluate(() => window.__sent);
  if (!sent.includes('live_toggle') || sent.includes('live_phone')) errs.push('live tile sent ' + sent.join(','));
  // on now: a second tap turns it off at once, no menu (he said Dec 15)
  await p.evaluate(() => document.querySelector('[data-tile=live]').click()); await p.waitForTimeout(2500);
  sent = await p.evaluate(() => window.__sent.filter((w) => w === 'live_toggle'));
  if (sent.length !== 2 || await p.$('.hostmenu')) errs.push('second tap: ' + sent.length + (await p.$('.hostmenu') ? ' + a menu' : ''));
  if (await p.evaluate(() => window.__state.live)) errs.push('still live after the second tap');
  const opened = await p.evaluate(() => window.__opened);
  if (opened.length) errs.push('opened a link: ' + opened.join(','));
  // the TV on: its menu has a volume bar showing what the TV is on now (12 of 15), dragging it sets the TV (he asked Dec 13)
  await p.evaluate(() => { localStorage.setItem("tvOnTest", "1"); localStorage.removeItem("devState"); }); await p.reload(); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelector('.nav [data-t=settings]').click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#devs').click()); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('[data-tile=tv]').click()); await p.waitForTimeout(3000);
  const v0 = await p.evaluate(() => { const r = document.querySelector('#hmvr'); return r && { n: document.querySelector('#hmvn').textContent, max: r.max, val: r.value, dis: r.disabled }; });
  if (!v0 || v0.n !== '12' || v0.max !== '15' || v0.val !== '12' || v0.dis) errs.push('volume bar: ' + JSON.stringify(v0));
  await p.evaluate(() => { const r = document.querySelector('#hmvr'); r.value = 7; r.dispatchEvent(new Event('input')); r.dispatchEvent(new Event('change')); }); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('[data-vd="1"]').click()); await p.waitForTimeout(2500);
  const vs = await p.evaluate(() => ({ set: window.__vset, n: document.querySelector('#hmvn').textContent }));
  if (vs.set.join() !== '7,8' || vs.n !== '8') errs.push('volume set: ' + JSON.stringify(vs));
  const onMenu = await p.$$eval('.hostmenu .opt', (a) => a.map((e) => e.textContent));
  if (onMenu.some((t) => /الكاميرات|كليبات/.test(t)) || !(await p.$('.hostmenu .hmapp'))) errs.push('TV on menu: ' + JSON.stringify(onMenu));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-tvvol.png' });
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
