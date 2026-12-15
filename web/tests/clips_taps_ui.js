// Dec 15, his words: «لو اخترت ٣ فيديوهات هيتعلم عليهم 1 , 2 , 3. لو ضغطت تاني علي رقم 2 يتشال من ال queue و يفضل متعلم
// علي ١ و رقم ٣ يبقي ٢. لو علمت عالكليب اللي شغال اصلا المفروض يقف و الشاشه تبدا تعرض اللي بعده». Real finger taps on a
// phone-like page (touch), the NAS answering a second late, and the phone's own vibrate (one positive number, else
// it throws): on the phone the take-back died on its first line and the old tests (element.click(), a vibrate that
// took anything) never saw it.
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ ...devices['Pixel 7'] }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const now = Date.now() / 1000;
    const clips = ["a", "b", "c", "d"].map((k, i) => ({ name: `mix-${k}.mp4`, t: now - 600 * (i + 1), dur: 84, cams: ["Cam2", "Cam3"], mix: true, night: false }));
    const state = { speaker: true, cats: [], tags: [], cams_tv: true, cams: [], tv: "on", live: false, yasmina: {}, hosts: {}, clips, problems: [], tvq: { now: "", queue: [], done: {} } };
    const q = window.__tv = state.tvq; window.__acts = [];
    const finish = () => { if (q.now) q.done[q.now] = Date.now() / 1000; q.now = q.queue.shift() || ""; };
    const ans = {}; const of = window.fetch.bind(window); let lastId = null;
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { const j = JSON.parse(o.body), c = JSON.parse(j.command || "{}"); lastId = j.id;
        if (c.what) window.__acts.push(c.what + ' ' + (c.name || ''));
        if (c.what === 'clip_tv') { if (!q.now) q.now = c.name; else if (c.name !== q.now && !q.queue.includes(c.name)) q.queue.push(c.name); }
        if (c.what === 'clip_skip') { if (q.now === c.name) setTimeout(finish, 4000);   // the TV stops it a few seconds later, then the next plays
          else q.queue = q.queue.filter((x) => x !== c.name); }
        ans[j.id] = c.op === 'tvq' ? () => ({ id: j.id, kind: 'devices', tvq: JSON.parse(JSON.stringify(q)) })
          : () => ({ id: j.id, kind: 'devices', state: Object.assign({}, state, { tvq: JSON.parse(JSON.stringify(q)) }), result: "✓" }); } catch (e) {} return new Response('{}'); }
      if (u.includes('-st/json')) { const id = lastId; await new Promise((r) => setTimeout(r, 1000));   // the NAS answers a second later
        return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(ans[id] ? ans[id]() : {}) }) + '\n'); }
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelector('.nav [data-t=settings]').click(); }); await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('#devs').click()); await p.waitForTimeout(3500);
  await p.evaluate(() => document.querySelector('[data-tile=cams]').click()); await p.waitForTimeout(800);
  const tap = async (k, wait) => { const r = await p.$eval(`[data-clip="mix-${k}.mp4"]`, (e) => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
    await p.touchscreen.tap(r.x, r.y); await p.waitForTimeout(wait || 700); };
  const nums = () => p.$$eval('.clrow', (a) => a.map((e) => e.dataset.clip.slice(4, 5) + ':' + ((e.querySelector('.clnum') || {}).textContent || '-')).join(' '));
  const want = async (what, w) => { const n = await nums(); if (n !== w) errs.push(`${what}: ${n} (wanted ${w})`); };
  // three picked one after the other, quicker than the NAS answers
  await tap("a"); await tap("b"); await tap("c");
  await want('three picked', 'a:1 b:2 c:3 d:-');
  await p.waitForTimeout(7000); await want('three picked, after the NAS looked', 'a:1 b:2 c:3 d:-');
  // a tap on number 2: out of the line at once, 1 stays, 3 becomes 2
  await tap("b", 300); await want('tap on 2', 'a:1 b:- c:2 d:-');
  await p.waitForTimeout(7000); await want('tap on 2, after the NAS looked', 'a:1 b:- c:2 d:-');
  // a tap on the one playing: it stops and the next one is on the TV
  await tap("a", 300); await want('tap on the playing one', 'a:- b:- c:1 d:-');
  await p.waitForTimeout(11000); await want('after the TV moved on', 'a:- b:- c:1 d:-');
  const st = await p.evaluate(() => ({ acts: window.__acts.filter((x) => x.startsWith('clip_')), now: window.__tv.now, queue: window.__tv.queue,
    playing: (document.querySelector('.clrow.now') || { dataset: {} }).dataset.clip }));
  if (st.acts.join(',') !== 'clip_tv mix-a.mp4,clip_tv mix-b.mp4,clip_tv mix-c.mp4,clip_skip mix-b.mp4,clip_skip mix-a.mp4') errs.push('the NAS got: ' + st.acts.join(','));
  if (st.now !== 'mix-c.mp4' || st.queue.length || st.playing !== 'mix-c.mp4') errs.push('on the TV: ' + JSON.stringify(st));
  // picked again after taking it back: it comes back at the end of the line
  await tap("b", 300); await want('2 picked again', 'a:- b:2 c:1 d:-');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-clips-taps.png' });
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
