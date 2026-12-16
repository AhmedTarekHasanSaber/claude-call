// «الكاميرات» tab (he asked Dec 16): its own tab with the camera actions and a control panel; every choice goes to the
// NAS as devices act `camset` {key, value} and shows at once; the clips row opens the clips list, «رجوع» comes back here
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const now = Date.now() / 1000;
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, tv: "on", live: false, yasmina: {}, hosts: {}, problems: [],
      cams: [{ name: "Cam1", label: "الصالة", ok: true }, { name: "Cam2", label: "البوابة", ok: true }],
      clips: [{ name: "mix-a.mp4", t: now - 600, dur: 90, cams: ["Cam1", "Cam2"], mix: true, night: false }],
      camset: { clip_vol: 0, live_vol: 26, live_player: "claude", clip_player: "vlc", event_live: true }, tvq: { now: "", queue: [], done: {} } };
    window.__sent = [];
    let lastId = null, lastBody = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body); lastId = j.id; lastBody = JSON.parse(j.command || "{}"); window.__sent.push(lastBody);
        if (lastBody.what === 'camset') state.camset[lastBody.key] = lastBody.value;
        if (lastBody.op === 'set' && 'cams_tv' in lastBody) state.cams_tv = lastBody.cams_tv; } catch (e) {} return new Response('{}'); }
      if (u.includes('-st/json')) { const body = { id: lastId, kind: 'devices', state: JSON.parse(JSON.stringify(state)), result: "اتحفظ" };
        return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(body) }) + '\n'); }
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  const navOk = await p.$$eval('.nav button', (a) => a.map((e) => e.dataset.t).join(','));
  if (navOk !== 'home,recents,cams,net,callers,settings') errs.push('nav: ' + navOk);
  const fits = await p.$eval('.nav', (e) => e.getBoundingClientRect().width <= 412);
  if (!fits) errs.push('nav wider than the phone');
  await p.evaluate(() => document.querySelector('.nav [data-t=cams]').click()); await p.waitForTimeout(3500);
  for (const id of ['#cm_live', '#cm_last', '#cm_clips', '#cm_list', '#cs_tv', '#cs_evlive']) if (!(await p.$(id))) errs.push('missing ' + id);
  const on = async (k) => p.$eval(`[data-ckey=${k}] .chip.on`, (e) => e.dataset.cval).catch(() => '-');
  if (await on('clip_vol') !== '0' || await on('live_player') !== 'claude') errs.push('first state: ' + await on('clip_vol') + ' ' + await on('live_player'));
  await p.evaluate(() => document.querySelector('[data-ckey=clip_vol] [data-cval="20"]').click()); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('[data-ckey=live_player] [data-cval="vlc"]').click()); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('#cs_evlive').click()); await p.waitForTimeout(2500);
  const sent = await p.evaluate(() => window.__sent.filter((x) => x.what === 'camset').map((x) => x.key + '=' + x.value).join(' '));
  if (sent !== 'clip_vol=20 live_player=vlc event_live=false') errs.push('sent: ' + sent);
  if (await on('clip_vol') !== '20' || await on('live_player') !== 'vlc') errs.push('after: ' + await on('clip_vol') + ' ' + await on('live_player'));
  if (await p.$eval('#cs_evlive', (e) => e.classList.contains('on'))) errs.push('event live still on');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-camstab.png', fullPage: true });
  // the clips list opens over it; «رجوع» lands back on the tab (not on «الأجهزة»)
  await p.evaluate(() => document.querySelector('#cm_clips').click()); await p.waitForTimeout(1500);
  if (!(await p.$('.clview [data-clip="mix-a.mp4"]'))) errs.push('clips list did not open');
  await p.evaluate(() => { const x = document.querySelector('#clx'); if (x) x.click(); }); await p.waitForTimeout(800);
  const left = await p.$$eval('.sheet', (a) => a.filter((e) => e.offsetParent !== null).length);
  if (left) errs.push('sheets left after closing the clips: ' + left);
  if (!(await p.$('#cm_clips'))) errs.push('not back on the cameras tab');
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
