// A person's pictures (Dec 21, he asked: «لما ادوس علي صوره حد يفتحلي الصور اللي اخدها للشخص ده اقلب فيهم و يسمحلي امسح
// منهم عشان لو في صور مش مناسبه»): a tap on a face in «الناس اللي فريدة تعرفهم» asks farida_pics {id} (home Wi-Fi, signed),
// shows them in a grid; a tap opens them big, swiped sideways one by one; «امسح الصورة دي» asks first, then sends
// farida_pic_del {id, k} and the picture leaves the grid and the big view; «رجوع» from the big view lands on the grid.
const { chromium } = require('playwright'); const F = require('./ftile.js'); const crypto = require('crypto');
const KEY = 'cd'.repeat(24);
const JPG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const cmds = [], posted = [], outs = [];
  let pics = [{ k: 'a', img: JPG, at: 1766300000 }, { k: 'b', img: JPG, at: 1766310000 }, { k: null, img: null, at: null }];
  const people = [{ id: 'p1', name: 'ليان تجربة', role: 'family', pics: 3, icon: JPG.repeat(1), seen_at: Date.now() / 1000 - 60, notes: 1 },
    { id: 'p2', name: 'سامي تجربة', role: 'guest', pics: 1, seen_at: Date.now() / 1000 - 60, notes: 0 }];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.exposeFunction('nasLan', (url, body) => {
    const u = new URL(url), now = Date.now() / 1000;
    const sig = (id, ts, t) => crypto.createHmac('sha256', KEY).update(`${id}|${ts}|${t}`).digest('hex');
    if (u.pathname === '/cc/ping') return [200, JSON.stringify({ ok: true, agent: 'abc1234', t: now, via: 'lan' })];
    if (u.pathname.startsWith('/cc/out/')) {
      const topic = u.pathname.split('/')[3], q = u.searchParams;
      if (sig(q.get('id'), q.get('ts'), 'out:' + topic) !== q.get('sig')) return [403, '{}'];
      return [200, JSON.stringify({ t: now, items: topic === 'st' ? outs.slice(-12) : [], via: 'lan' })];
    }
    if (u.pathname === '/cc/in/cmd') {
      const o = JSON.parse(body); if (sig(o.id, o.ts, o.command) !== o.sig) return [403, '{}']; cmds.push(o);
      const last = o, lc = JSON.parse(o.command);
      let m = { id: last && last.id, kind: 'devices', state: { problems: [] } };
      if (lc.op === 'farida_people') m = { id: last.id, kind: 'devices', farida_people: people };
      if (lc.op === 'farida_learn') { if (lc.name) people.push({ id: 'p9', name: lc.name, role: lc.role, pics: 0, notes: 0, who: lc.who, how: lc.how });
        m = { id: last.id, kind: 'devices', result: '✓ فريدة مستنية ' + (lc.name || 'ليان تجربة') + ' يقف قدامها (٣ دقايق)', farida_people: people }; }
      if (lc.op === 'farida_pic_move') { pics = pics.filter((x) => x.k !== lc.k); m = { id: last.id, kind: 'devices', result: '✓ الصورة اتنقلت، وفريدة هتعرفه صح', farida_pics: { id: lc.id, pics } }; }
      if (lc.op === 'farida_pics') m = { id: last.id, kind: 'devices', farida_pics: { id: lc.id, pics } };
      if (lc.op === 'farida_pic_del') { pics = pics.filter((x) => x.k !== lc.k); m = { id: last.id, kind: 'devices', result: '✓ فريدة شالت الصورة دي', farida_pics: { id: lc.id, pics } }; }
      outs.push({ t: now, m }); return [200, '{"ok":true}'];
    }
    return [404, '{}'];
  });
  await p.exposeFunction('ntfyPost', (u, body) => { posted.push(u + ' ' + body); });
  await p.addInitScript(([KEY]) => {
    localStorage.setItem('homeSecret', KEY); localStorage.setItem('lanBase', 'http://10.0.0.5:8973');
    const of = window.fetch.bind(window);
    window.fetch = (u, o) => { u = String(u); if (u.includes('ntfy.sh')) { if (o && o.method === 'POST') window.ntfyPost(u, String(o.body || '')); return Promise.resolve(new Response('')); }
      if (u.includes('generativelanguage')) return Promise.resolve(new Response('{"models":[]}')); return of(u, o); };
    window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then(([c, t]) => window.__lanCb(id, c, t))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل ✅', versionCode: 44, uiVersion: 1, queue: 0, hasGeminiKey: true })
      : k === 'getGeminiKey' ? () => '' : k === 'getLanBase' ? () => ''
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' ? () => '' : k === 'isAirplane' ? () => false
      : k === 'getQuestion' ? () => '' : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, [KEY]);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  await p.click('.nav [data-t=settings]'); await p.waitForTimeout(800);
  const last = () => { const f = cmds.map((c) => JSON.parse(c.command)).filter((c) => /^farida_/.test(c.op || '')); return f[f.length - 1] || {}; };
  await p.click('#fpplopen'); await p.waitForTimeout(1500);
  await p.click('#fppl .fpface[data-fid=p1]'); await p.waitForSelector('.fpics .fpth', { timeout: 20000 }).catch(() => {});
  if (last().op !== 'farida_pics' || last().id !== 'p1') errs.push('no farida_pics asked: ' + JSON.stringify(last()));
  if ((await p.$$('.fpics .fpth')).length !== 3) errs.push('the grid has ' + (await p.$$('.fpics .fpth')).length + ' pictures');
  if (!/3 صورة/.test(await p.$eval('#fpxst', (e) => e.textContent))) errs.push('no count');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-pics.png') });
  await p.click('.fpics .fpth[data-i="1"]'); await p.waitForTimeout(800);
  if (!/2 من 3/.test(await p.$eval('#fpbn', (e) => e.textContent))) errs.push('big view not on the tapped one: ' + await p.$eval('#fpbn', (e) => e.textContent));
  await p.$eval('.fpstrip', (s) => { s.scrollLeft = 0; s.dispatchEvent(new Event('scroll')); }); await p.waitForTimeout(400);
  if (!/1 من 3/.test(await p.$eval('#fpbn', (e) => e.textContent))) errs.push('a swipe does not move to the next');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-pics2.png') });
  const fc = () => cmds.filter((c) => /farida_/.test(c.command)).length; let n = fc(); p.once('dialog', (d) => d.dismiss()); await p.click('#fpbdel'); await p.waitForTimeout(500);
  if (fc() !== n) errs.push('a cancelled delete still went');
  p.once('dialog', (d) => d.accept()); await p.click('#fpbdel'); await p.waitForTimeout(150);
  // Dec 28 («بياخدوا وقت طويل جدا»): the picture leaves at once, before the house answers, and the house is asked for no pictures back
  if ((await p.$$('.fpbig .fpslide')).length !== 2) errs.push('the delete waited for the house');
  await p.waitForTimeout(1350);
  if (!last().lite) errs.push('the delete asked for all the pictures back');
  if (last().op !== 'farida_pic_del' || last().k !== 'a' || last().id !== 'p1') errs.push('delete: ' + JSON.stringify(last()));
  if ((await p.$$('.fpbig .fpslide')).length !== 2 || (await p.$$('.fpics .fpth')).length !== 2) errs.push('the deleted picture is still shown');
  await p.click('.sheetback button'); await p.waitForTimeout(700);
  if (await p.$('.fpbig') || !(await p.$('.fpics'))) errs.push('back from the big view did not land on the grid');
  await p.click('.sheetback button'); await p.waitForTimeout(700);
  if (await p.$('.fpics') || !(await p.$('.nav [data-t=settings].on'))) errs.push('back from the grid did not land on the settings');
  // an old look with no key: shown, its delete off; the last one is never sent
  await p.click('#fppl .fpface[data-fid=p1]'); await p.waitForSelector('.fpics .fpth', { timeout: 20000 }).catch(() => {});
  await p.click('.fpics .fpth[data-i="1"]'); await p.waitForTimeout(700);
  if (!(await p.$eval('#fpbdel', (e) => e.disabled))) errs.push('an old look (k null) can be deleted');
  await p.click('.sheetback button'); await p.waitForTimeout(600);
  pics = [{ k: 'z', img: null, at: null }]; await p.click('.sheetback button'); await p.waitForTimeout(600);
  await p.click('#fppl .fpface[data-fid=p1]'); await p.waitForSelector('.fpics .fpth', { timeout: 20000 }).catch(() => {});
  await p.click('.fpics .fpth[data-i="0"]'); await p.waitForTimeout(700); n = fc();
  await p.click('#fpbdel'); await p.waitForTimeout(600);
  if (fc() !== n) errs.push('the last picture was sent for deleting');
  // move a picture to the right person (farida_pic_move)
  if (await p.$('.fpbig')) { await p.click('.sheetback button'); await p.waitForTimeout(500); }
  if (await p.$('.fpics')) { await p.click('.sheetback button'); await p.waitForTimeout(600); }
  pics = [{ k: 'm1', img: JPG, at: 1766300000 }, { k: 'm2', img: JPG, at: 1766310000 }];
  await p.click('#fppl .fpface[data-fid=p1]'); await p.waitForSelector('.fpics .fpth', { timeout: 20000 }).catch(() => {});
  await p.click('.fpics .fpth[data-i="1"]'); await p.waitForTimeout(700);
  await p.click('#fpbmove'); await p.waitForTimeout(300);
  const tos = await p.$$eval('.fpto .chip', (cs) => cs.map((c) => c.dataset.to));
  if (tos.join() !== 'p2') errs.push('move offers: ' + tos);
  // Jan 2 «اول اسم الادمن … بعده اسماء اهل البيت بعدهم بقيه الاسماء»: the owner, the family, the rest, «غير معروف» last, whatever order the house sends
  { const picks = (ch) => ch.map((c) => c.dataset.to).join();
    const P0 = people.slice(); people.push({ id: 'u1', unk: 1, pics: 1, notes: 0 }, { id: 'f2', name: 'عيلة تانية', role: 'family', pics: 1, notes: 0 }, { id: 'o1', name: 'الأدمن', role: 'owner', pics: 1, notes: 0 });
    await p.evaluate(() => document.querySelectorAll('.fpbig, .fpics').forEach((e) => e.parentElement.remove())); await p.click('#fpplst').catch(() => {}); await p.waitForTimeout(1500);
    await p.click('#fppl .fpface[data-fid=p2]'); await p.waitForSelector('.fpics .fpth', { timeout: 20000 }).catch(() => {});
    await p.click('.fpics .fpth[data-i="0"]'); await p.waitForTimeout(700); await p.click('#fpbmove'); await p.waitForTimeout(300);
    const o = await p.$$eval('.fpbig .fpto .chip', picks); if (o !== 'o1,p1,f2,u1') errs.push('move names order: ' + o);
    await p.evaluate(() => document.querySelectorAll('.fpbig, .fpics').forEach((e) => e.parentElement.remove())); people.length = 0; people.push(...P0); await p.click('#fpplst').catch(() => {}); await p.waitForTimeout(1500);
    await p.click('#fppl .fpface[data-fid=p1]'); await p.waitForSelector('.fpics .fpth', { timeout: 20000 }).catch(() => {}); await p.click('.fpics .fpth[data-i="1"]'); await p.waitForTimeout(700); await p.click('#fpbmove'); await p.waitForTimeout(300); }
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-move.png') });
  await p.click('.fpto .chip[data-to=p2]'); await p.waitForTimeout(1500);
  if (last().op !== 'farida_pic_move' || last().id !== 'p1' || last().k !== 'm2' || last().to !== 'p2') errs.push('move: ' + JSON.stringify(last()));
  if ((await p.$$('.fpbig .fpslide')).length !== 1 || (await p.$$('.fpics .fpth')).length !== 1) errs.push('the moved picture is still here');
  n = fc(); await p.click('#fpbmove'); await p.waitForTimeout(400);
  if (fc() !== n || !(await p.$eval('.fpto', (e) => e.hidden))) errs.push('the last picture can be moved');
  // «ضيف حد» and «اتعرفي على وشه» (farida_learn)
  await p.click('.sheetback button').catch(() => {}); await p.waitForTimeout(500);
  if (await p.$('.fpbig')) await p.click('.sheetback button'); await p.waitForTimeout(400);
  if (await p.$('.fpics')) await p.click('.sheetback button'); await p.waitForTimeout(600);
  await p.click('#fppl .fpabout[data-fid=p1]'); await p.waitForTimeout(400);
  await p.click('.fplearn'); await p.waitForTimeout(1500);
  if (last().op !== 'farida_learn' || last().id !== 'p1' || last().name) errs.push('learn face: ' + JSON.stringify(last()));
  await p.click('#fpadd'); await p.waitForTimeout(300);
  n = fc(); await p.click('.fpaddgo'); await p.waitForTimeout(400);
  if (fc() !== n) errs.push('an add with no name still went');
  await p.fill('.fpaddf .fpname', 'مازن'); await p.fill('.fpaddf .fpwho', 'ابن خالته'); await p.fill('.fpaddf .fphow', 'هزّري معاه');
  await p.selectOption('.fpaddf .fprole', 'family');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-add.png') });
  await p.click('.fpaddgo'); await p.waitForTimeout(1500);
  const L = last(); if (L.op !== 'farida_learn' || L.name !== 'مازن' || L.who !== 'ابن خالته' || L.how !== 'هزّري معاه' || L.role !== 'family' || L.id) errs.push('add: ' + JSON.stringify(L));
  if (!(await p.$('#fppl .fpabout[data-fid=p9]'))) errs.push('the new person is not in the list');
  // a person with no face yet (pics 0, no icon) shows fine and is offered when moving a picture
  if (!/0 صور/.test(await p.$eval('#fppl .fpabout[data-fid=p9]', (e) => e.innerText))) errs.push('a person with no pictures does not say 0');
  pics = [{ k: 'n1', img: JPG, at: 1766300000 }, { k: 'n2', img: JPG, at: 1766310000 }];
  await p.click('#fppl .fpface[data-fid=p1]'); await p.waitForSelector('.fpics .fpth', { timeout: 20000 }).catch(() => {});
  await p.click('.fpics .fpth[data-i="0"]'); await p.waitForTimeout(600);
  if (!(await p.$('.fpto .chip[data-to=p9]'))) errs.push('the new person is not offered when moving a picture');
  if (await p.$('.fpabout[data-fid=p9] + * .fplearn')) {}
  if (posted.some((x) => /farida_/.test(x))) errs.push('farida went to ntfy');
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
