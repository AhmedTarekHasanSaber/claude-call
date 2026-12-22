const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const now = Date.now() / 1000;
    const clips = ["a", "b", "c", "d"].map((k, i) => ({ name: `face_${k}.mp4`, t: now - 600 * (i + 1), dur: 84, cams: ["Cam3"], mix: false, night: [false, true, null, false][i] }));
    clips.push({ name: "mix-e.mp4", t: now - 3600, dur: 95, cams: ["Cam2", "Cam3"], mix: true, night: false, who: ["سلمى"], strangers: 1 });
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [{ name: "Cam3", label: "Outdoor", ok: true, net: true }], tv: "on", live: false, yasmina: {}, hosts: {}, clips, problems: [],
      tvq: { now: "", queue: [], done: {} } };
    // the NAS: the first picked plays, the next ones wait; «finish» moves the line on
    window.__tv = state.tvq;
    window.__finish = () => { const q = window.__tv; if (q.now) q.done[q.now] = Date.now() / 1000; q.now = q.queue.shift() || ""; };
    let lastId = null, lastBody = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body); lastId = j.id; lastBody = JSON.parse(j.command || "{}");
        if (lastBody.what === 'clip_tv') { const q = window.__tv; if (!q.now) q.now = lastBody.name; else q.queue.push(lastBody.name); }
        if (lastBody.what === 'clip_skip' && window.__slowSkip) { const nm = lastBody.name; setTimeout(() => { const q = window.__tv; if (q.now === nm) window.__finish(); }, 15000); }
        else if (lastBody.what === 'clip_skip') { const q = window.__tv; if (q.now === lastBody.name) window.__finish(); else q.queue = q.queue.filter((x) => x !== lastBody.name); } } catch (e) {} return new Response('{}'); }
      if (u.includes('-st/json')) { const body = lastBody && lastBody.op === 'tvq' ? { id: lastId, kind: 'devices', tvq: JSON.parse(JSON.stringify(window.__tv)) }
          : { id: lastId, kind: 'devices', state: Object.assign({}, state, { tvq: JSON.parse(JSON.stringify(window.__tv)) }), result: "✓" };
        return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(body) }) + '\n'); }
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelector('.nav [data-t=cams]').click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#cm_clips').click()); await p.waitForTimeout(600);
  for (const k of ["c", "a", "d"]) { await p.evaluate((k) => document.querySelector(`[data-clip="face_${k}.mp4"]`).click(), k); await p.waitForTimeout(2500); }
  await p.waitForTimeout(6000);
  const nums = () => p.$$eval('.clrow:not([data-clip^=mix])', (a) => a.map((e) => e.dataset.clip.slice(5, 6) + ':' + ((e.querySelector('.clnum') || {}).textContent || '-')).join(' '));
  // he asked Dec 13: 24-hour times and a sun / moon from what the camera saw
  const dn = await p.$$eval('.clrow:not([data-clip^=mix])', (a) => a.map((e) => e.dataset.clip.slice(5, 6) + ':' + (e.querySelector('.cldn.sun') ? 'sun' : e.querySelector('.cldn.moon') ? 'moon' : '-')).join(' '));
  if (dn !== 'a:sun b:moon c:- d:sun') errs.push('sun/moon: ' + dn);
  const tt = await p.$$eval('.clrow .ri b', (a) => a.map((e) => e.textContent.trim()));
  if (tt.some((x) => /[صم]\s*$|AM|PM/.test(x) || !/^[٠-٩0-9]{2}:[٠-٩0-9]{2}/.test(x))) errs.push('24-hour: ' + tt.join(','));
  // a split screen's row: no «شاشة مقسومة», no camera names (he asked Dec 13), just its length
  const mx = await p.$eval('[data-clip="mix-e.mp4"]', (e) => e.textContent.replace(/\s+/g, ' '));
  if (/شاشة مقسومة|Outdoor|Cam2|Cam3/.test(mx) || !/1:35/.test(mx)) errs.push('split screen row: ' + mx);
  // Dec 22: who the cameras saw, by Farida's people list (the NAS sends the names, an unknown face as «شخص مش معروف»)
  if (!/سلمى وشخص مش معروف/.test(mx)) errs.push('who: ' + mx);
  if (await p.$eval('[data-clip="face_a.mp4"]', (e) => /مش معروف/.test(e.textContent))) errs.push('who on a clip with nobody');
  let n = await nums(); if (n !== 'a:2 b:- c:1 d:3') errs.push('order: ' + n);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-clips.png' });
  const hold = async (k) => { const r = await p.$eval(`[data-clip="face_${k}.mp4"]`, (e) => { e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
    await p.mouse.move(r.x, r.y); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(6500); };
  // a tap on a picked one takes it back (he asked Dec 13: every tap = select / unselect)
  await p.evaluate(() => document.querySelector('[data-clip="face_d.mp4"]').click()); await p.waitForTimeout(6500);
  n = await nums(); if (n !== 'a:2 b:- c:1 d:-') errs.push('tap on a waiting one: ' + n);
  await hold("c"); n = await nums(); if (n !== 'a:1 b:- c:- d:-') errs.push('long press on the playing one: ' + n);
  await p.evaluate(() => window.__finish()); await p.waitForTimeout(6500);
  n = await nums(); if (n !== 'a:- b:- c:- d:-') errs.push('all done: ' + n);
  // Dec 15 «لسه مش بعرف اعمل unselect»: pick then take back at once, the NAS slow to drop it from its line: the number
  // goes at the second tap and doesn't come back with the next look at the NAS's line
  await p.evaluate(() => { window.__slowSkip = true; document.querySelector('[data-clip="face_b.mp4"]').click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('[data-clip="face_b.mp4"]').click()); await p.waitForTimeout(300);
  n = await nums(); if (n !== 'a:- b:- c:- d:-') errs.push('quick take back: ' + n);
  await p.waitForTimeout(6000);
  n = await nums(); if (n !== 'a:- b:- c:- d:-') errs.push('quick take back, after the NAS looked: ' + n);
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
