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
        if (lastBody.what === 'camdnd') { state.camdnd = state.camdnd || { manual: false, sched: false, from: "23:00", to: "07:00", what: "sound" };
          for (const k of ['manual', 'sched', 'from', 'to']) if (k in lastBody) state.camdnd[k] = lastBody[k];
          if (lastBody.hold) state.camdnd.what = lastBody.hold; }
        if (lastBody.op === 'set' && 'cams_tv' in lastBody) state.cams_tv = lastBody.cams_tv; } catch (e) {} return new Response('{}'); }
      if (u.includes('-st/json')) { const body = { id: lastId, kind: 'devices', state: JSON.parse(JSON.stringify(state)), result: "اتحفظ" };
        return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(body) }) + '\n'); }
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  const navOk = await p.$$eval('.nav button', (a) => a.map((e) => e.dataset.t).join(','));
  if (navOk !== 'home,recents,cams,net,devs,farida,callers,settings') errs.push('nav: ' + navOk);   // «الأجهزة» its own tab (Dec 18), «فريدة» next to it (Dec 20)
  const fits = await p.$eval('.nav', (e) => e.getBoundingClientRect().width <= 412);
  if (!fits) errs.push('nav wider than the phone');
  await p.evaluate(() => document.querySelector('.nav [data-t=cams]').click()); await p.waitForTimeout(3500);
  for (const id of ['#cm_live', '#cm_last', '#cm_clips', '#cm_list', '#dnd_man']) if (!(await p.$(id))) errs.push('missing ' + id);
  if (await p.$('#cs_tv, #cs_evlive, [data-ckey], .camvol, #dnd_sch, [data-dw]')) errs.push('a setting is still in the cameras tab');
  // Dec 17: the live view's icon is dimmed while the cameras are off on the TV
  if (!(await p.$eval('#cm_live', (e) => e.classList.contains('liveoff') && getComputedStyle(e.querySelector('.pro')).opacity < 0.7))) errs.push('live icon not dimmed while off');
  // Jan 1, 2027 («انا عايز اي configuration تبقي centralized»): the control panel and the daily quiet hours are the settings' «الكاميرات» page
  const toSet = async () => { await p.evaluate(() => document.querySelector('.nav [data-t=settings]').click()); await p.waitForTimeout(900); await p.evaluate(() => document.querySelector('#scams').click()); await p.waitForTimeout(2500); };
  const toCams = async () => { await p.click('.sheetback button'); await p.waitForTimeout(700); if (await p.$('.camset') || !(await p.$('.nav [data-t=settings].on'))) errs.push('«رجوع» from the cameras\' settings'); await p.evaluate(() => document.querySelector('.nav [data-t=cams]').click()); await p.waitForTimeout(900); };
  await toSet(); for (const id of ['#cs_list', '#cs_tv', '#cs_evlive', '#dnd_sch']) if (!(await p.$('.camset ' + id))) errs.push('missing in the settings ' + id);
  if (await p.$('.camset #dnd_man')) errs.push('«متزعجنيش دلوقتي» is twice');
  const on = async (k) => p.$eval(`[data-ckey=${k}] .chip.on`, (e) => e.dataset.cval).catch(() => '-');
  // the sound is a bar with − / + like the TV menu (he asked Dec 17); clips have «تلقائي»
  const bar = (k) => p.$eval(`[data-vkey=${k}]`, (e) => (e.classList.contains('auto') ? 'auto' : e.querySelector('[data-vn]').textContent) + '/' + e.querySelector('input').value).catch(() => '-');
  if (await bar('clip_vol') !== 'auto/20' || await bar('live_vol') !== '26/26' || await on('live_player') !== 'claude') errs.push('first state: ' + await bar('clip_vol') + ' ' + await bar('live_vol') + ' ' + await on('live_player'));
  await p.evaluate(() => document.querySelector('[data-vkey=clip_vol] [data-vd="1"]').click()); await p.waitForTimeout(2500);
  await p.evaluate(() => { const b = document.querySelector('[data-vkey=live_vol] [data-vd="1"]'); b.click(); b.click(); b.click(); }); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('[data-ckey=live_player] [data-cval="vlc"]').click()); await p.waitForTimeout(2500);
  await p.evaluate(() => document.querySelector('#cs_evlive').click()); await p.waitForTimeout(2500);
  let sent = await p.evaluate(() => window.__sent.filter((x) => x.what === 'camset').map((x) => x.key + '=' + x.value).join(' '));
  if (sent !== 'clip_vol=21 live_vol=29 live_player=vlc event_live=false') errs.push('sent: ' + sent);
  if (await bar('clip_vol') !== '21/21' || await bar('live_vol') !== '29/29' || await on('live_player') !== 'vlc') errs.push('after: ' + await bar('clip_vol') + ' ' + await bar('live_vol') + ' ' + await on('live_player'));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-camstab.png', fullPage: true });
  await p.evaluate(() => document.querySelector('[data-vkey=clip_vol] [data-vauto]').click()); await p.waitForTimeout(2500);
  sent = await p.evaluate(() => window.__sent.filter((x) => x.what === 'camset').map((x) => x.key + '=' + x.value).pop());
  if (sent !== 'clip_vol=0' || (await bar('clip_vol')).split('/')[0] !== 'auto') errs.push('auto: ' + sent + ' ' + await bar('clip_vol'));
  if (await p.$eval('#cs_evlive', (e) => e.classList.contains('on'))) errs.push('event live still on');
  // «متزعجنيش» (he asked Dec 17): by hand, every day between two times, the sound only or the sound and the picture
  await toCams(); await p.evaluate(() => document.querySelector('#dnd_man').click()); await p.waitForTimeout(1500); await toSet();
  await p.evaluate(() => document.querySelector('[data-dw="all"]').click()); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('#dnd_sch').click()); await p.waitForTimeout(1500);
  if (!(await p.$('#dnd_from')) || !(await p.$('#dnd_to'))) errs.push('dnd times not shown');
  await p.evaluate(() => { const e = document.querySelector('#dnd_from'); e.value = '22:30'; e.dispatchEvent(new Event('change')); }); await p.waitForTimeout(1500);
  const dsent = await p.evaluate(() => window.__sent.filter((x) => x.what === 'camdnd').map((x) => Object.entries(x).filter(([k]) => !['op', 'what', 'id'].includes(k)).map(([k, v]) => k + '=' + v).join(',')).join(' '));
  if (dsent !== 'manual=true hold=all sched=true from=22:30') errs.push('dnd sent: ' + dsent);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-camset.png' }); await toCams();
  const dsub = await p.$eval('#dnd_man', (e) => e.closest('.row').querySelector('small').textContent);
  if (!/مفيش حاجة هتطلع/.test(dsub)) errs.push('dnd line: ' + dsub);
  await (await p.$('[data-c=dnd]')).screenshot({ path: require('os').tmpdir() + '/cc-camdnd.png' });
  // the clips list opens over it; «رجوع» lands back on the tab (not on «الأجهزة»)
  await p.evaluate(() => document.querySelector('#cm_clips').click()); await p.waitForTimeout(1500);
  if (!(await p.$('.clview [data-clip="mix-a.mp4"]'))) errs.push('clips list did not open');
  await p.evaluate(() => { const x = document.querySelector('#clx'); if (x) x.click(); }); await p.waitForTimeout(800);
  const left = await p.$$eval('.sheet', (a) => a.filter((e) => e.offsetParent !== null).length);
  if (left) errs.push('sheets left after closing the clips: ' + left);
  if (!(await p.$('#cm_clips'))) errs.push('not back on the cameras tab');
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
