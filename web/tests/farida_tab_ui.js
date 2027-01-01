// «فريدة على التابلت» in her own tab «فريدة» (Farida 2, Dec 19; its own tab Dec 20): the name he likes and the button that sends her
// settings (Gemini key, voice, language, name) to the NAS as a signed devices command, over the home Wi-Fi ONLY.
// 1) on the Wi-Fi (the NAS's /cc/ping says via "lan"): one signed POST /cc/in/cmd with {set: "farida_conf", conf}, the
//    answer read from /cc/out/st, the row says when it was sent; nothing to ntfy.
// 2) over Tailscale (via "ts"): refused in Egyptian Arabic, nothing sent anywhere.
// 3) no NAS address at all (away, ntfy only): refused, nothing posted to ntfy.
// Phase 2: «عرّفها عليّا» sends the same conf + enroll (now, epoch s) on the Wi-Fi only and says «بص للتابلت دلوقتي»;
// «الناس اللي فريدة تعرفهم» lists her people (devices op farida_people) and forgets one (farida_forget {id}) after a
// confirm; a cancelled confirm sends nothing; names are not translated (data-noi18n); off the Wi-Fi: refused, nothing sent.
const { chromium } = require('playwright'); const F = require('./ftile.js'); const crypto = require('crypto');
const KEY = 'cd'.repeat(24), GKEY = 'AIzaTest_key-1234567890';
async function run(b, mode) {
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = [], lan = [], posted = [], cmds = [];
  const ICON1 = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCABgAGADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDVoooriO8KKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD//2Q==';   // build 23: a person's face icon (a plain test picture)
  let people = [{ id: 'p1', icon: ICON1, name: 'سامي تجربة', role: 'owner', pics: 4, seen_at: Date.now() / 1000 - 600, met_at: 1766000000, notes: 3 },
    { id: 'p2', name: 'ضيف تجربة', role: 'guest', pics: 2, seen_at: Date.now() / 1000 - 30 * 86400, met_at: 1766000000, notes: 0 }];
  // build 20: what she remembers (the NAS's farida_facts / farida_mind) and his deletes
  const mem = { p1: { id: 'p1', facts: [{ t: 'بيحب القهوة من غير سكر', at: 1766000000, src: 'talk' }, { t: 'عنده اجتماع مهم يوم الخميس', at: 1766100000, src: 'talk' }],
    bond: ['بيحب الهزار وبيضحك لما بقلّده'], ask: ['الاجتماع بتاع الخميس عمل فيه إيه'], talks: 5, mins: 12.4, first: 1766000000 },
    p2: { id: 'p2', facts: [], bond: [], ask: [], talks: 0, mins: 0, first: 0 } };
  const mind = { self: ['بقيت بحب الهزار الخفيف مع أهل البيت', 'بسأل عن الناس لما يغيبوا'], house: ['في البيت قطة اسمها لولي'], digests: 3, facts: 7, waiting: 2, err: '', at: 1766100000, last: 1766100000, calls: 2, moves: [{ t: 'نطة الفرحة', at: 1766100000 }], moves_n: 1 };
  p.on('pageerror', (e) => errs.push(mode + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(mode + ': ' + m.text()); });
  await p.exposeFunction('nasLan', (url, body) => {
    const u = new URL(url), now = Date.now() / 1000; lan.push(u.pathname);
    if (mode === 'away') return [0, ''];   // away with Tailscale off: the NAS can't be reached at all
    const via = mode === 'ts' ? 'ts' : 'lan';
    const sig = (id, ts, t) => crypto.createHmac('sha256', KEY).update(`${id}|${ts}|${t}`).digest('hex');
    if (u.pathname === '/cc/ping') return [200, JSON.stringify({ ok: true, agent: 'abc1234', t: now, via })];
    if (u.pathname.startsWith('/cc/out/')) {
      const topic = u.pathname.split('/')[3], q = u.searchParams;
      if (sig(q.get('id'), q.get('ts'), 'out:' + topic) !== q.get('sig')) return [403, '{}'];
      const last = cmds[cmds.length - 1];
      const lc = last ? JSON.parse(last.command) : {};
      if (lc.op === 'farida_forget') people = people.filter((x) => x.id !== lc.id);
      if (lc.op === 'farida_person') people = people.map((x) => x.id === lc.id ? Object.assign({}, x, { who: lc.who, how: lc.how, role: x.role === 'owner' ? 'owner' : lc.role }) : x);
      if (lc.op === 'farida_fact_del' && mem[lc.id]) { const m = mem[lc.id], k = lc.kind || 'facts'; m[k] = m[k].filter((x) => (x.t || x) !== lc.fact); }
      if (lc.op === 'farida_mind_del') mind[lc.what] = mind[lc.what].filter((x) => x !== lc.fact);
      const items = topic === 'st' && last ? [{ t: now, m: lc.set === 'farida_conf'
        ? { id: last.id, kind: 'devices', result: '✓ إعدادات فريدة وصلت للـ NAS', farida_conf: { v: 3, key: true } }
        : lc.op === 'farida_people' ? { id: last.id, kind: 'devices', farida_people: people }
        : lc.op === 'farida_forget' ? { id: last.id, kind: 'devices', result: '✓ فريدة هتنساه', farida_people: people }
        : lc.op === 'farida_person' ? { id: last.id, kind: 'devices', result: '✓ فريدة هتعرف ده عنه', farida_people: people }
        : lc.op === 'farida_facts' ? { id: last.id, kind: 'devices', farida_facts: mem[lc.id] }
        : lc.op === 'farida_fact_del' ? { id: last.id, kind: 'devices', result: '✓ فريدة نسيت دي', farida_facts: mem[lc.id] }
        : lc.op === 'farida_mind' ? { id: last.id, kind: 'devices', farida_mind: mind }
        : lc.op === 'farida_mind_del' ? { id: last.id, kind: 'devices', result: '✓ فريدة نسيت دي', farida_mind: mind }
        : { id: last.id, kind: 'devices', state: { problems: [] } } }] : [];
      return [200, JSON.stringify({ t: now, items, via })];
    }
    if (u.pathname === '/cc/in/cmd') {
      const o = JSON.parse(body); if (sig(o.id, o.ts, o.command) !== o.sig) return [403, '{}'];
      cmds.push(o); return [200, JSON.stringify({ ok: true, via })];
    }
    return [404, '{}'];
  });
  await p.exposeFunction('ntfyPost', (u, body) => { posted.push(u + ' ' + body); });
  await p.addInitScript(([KEY, GKEY, mode]) => {
    localStorage.setItem('homeSecret', KEY); localStorage.setItem('voice', 'Kore');
    if (mode !== 'away') localStorage.setItem('lanBase', 'http://10.0.0.5:8973');
    const of = window.fetch.bind(window);
    window.fetch = (u, o) => { u = String(u); if (u.includes('ntfy.sh')) { if (o && o.method === 'POST') window.ntfyPost(u, String(o.body || '')); return Promise.resolve(new Response('')); }
      if (u.includes('generativelanguage')) return Promise.resolve(new Response('{"models":[]}')); return of(u, o); };
    window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then(([c, t]) => window.__lanCb(id, c, t))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل ✅', versionCode: 34, uiVersion: 1, queue: 0, hasGeminiKey: true })
      : k === 'getGeminiKey' ? () => GKEY : k === 'getLanBase' ? () => ''
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' ? () => '' : k === 'isAirplane' ? () => false
      : k === 'getQuestion' ? () => '' : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, [KEY, GKEY, mode]);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  // Dec 20: her things moved from «الاتصال ومساعد البيت» to her own tab «فريدة» in the bottom menu, next to «الأجهزة»
  await p.click('.nav [data-t=settings]'); await p.waitForTimeout(500);
  await p.click('#conn'); await p.waitForTimeout(500);
  if (await p.$('.sheet #fcall, .sheet #ftab, .sheet #fpplget')) errs.push(mode + ': her rows are still in «الاتصال ومساعد البيت»');
  await p.click('#cnx'); await p.waitForTimeout(500);
  // Jan 1, 2027 («نوحّد كل الـ setting … في حتّة واحدة … والحاجات المتكررة تتشال وكل حاجة related تبقى جنب بعض»): one settings page, in this order, each thing once
  { const secs = await p.$$eval('.home .sec', (e) => e.filter((x) => x.offsetParent).map((x) => x.textContent.trim())); if (secs.join('|') !== 'الناس والأماكن|فريدة|المكالمات|الموبايل ده|البيت والأجهزة|المشاكل والفحص|عن التطبيق') errs.push(mode + ': the settings in order: ' + secs.join('|'));
    const ids = ['sdevs', 'fpplopen', 'splaces', 'stune', 'sme', 'fcall', 'fenroll', 'fname', 'sboard', 'svoice', 'scallers', 'sair', 'alw', 'slang', 'perms', 'conn', 'scams', 'snet', 'stags', 'slg', 'issues', 'fullcheck', 'tests', 'upd'], n = await p.evaluate((ids) => ids.map((i) => document.querySelectorAll('#' + i).length), ids);
    if (n.some((x) => x !== 1)) errs.push(mode + ': each setting once: ' + ids.map((x, i) => x + n[i])); }
  const navOrder = await p.$$eval('.nav button', (bs) => bs.map((b) => b.dataset.t));
  if (navOrder.indexOf('farida') !== navOrder.indexOf('devs') + 1) errs.push(mode + ': «فريدة» is not next to «الأجهزة» in the menu: ' + navOrder);
  await p.click('.nav [data-t=farida]'); await p.waitForTimeout(800); await F.open(p, 'setup');
  if (!(await p.$('#fcall')) || !(await p.$('#ftab'))) { errs.push(mode + ': no «فريدة على التابلت» row in her tab'); await p.close(); return errs; }
  const before = await p.textContent('#ftabst');
  if (!/نفس مفتاح Gemini بتاع المكالمات/.test(before)) errs.push(mode + ': the row should say it is the same Gemini key, sent by itself: ' + before);
  await p.fill('#fcall', 'يا باشا'); await p.dispatchEvent('#fcall', 'change');
  if ((await p.evaluate(() => localStorage.getItem('faridaCall'))) !== 'يا باشا') errs.push(mode + ': the name was not kept');
  posted.length = 0; cmds.length = 0;
  await p.click('#ftab'); await p.waitForTimeout(mode !== 'away' ? 2500 : 9000);
  const st = await p.textContent('#ftabst');
  const conf = cmds.map((c) => JSON.parse(c.command)).filter((c) => c.set === 'farida_conf');
  if (mode !== 'away') {
    if (conf.length !== 1) errs.push(mode + ': farida_conf sent ' + conf.length + ' times');
    else { const c = conf[0].conf;
      if (c.key !== GKEY || c.voice !== 'Kore' || c.lang !== 'ar' || c.call !== 'يا باشا') errs.push(mode + ': wrong conf ' + JSON.stringify(Object.assign({}, c, { key: c.key === GKEY ? 'ok' : 'WRONG' })));
      if (!/^c-dev-/.test(cmds[cmds.length - 1].id) || cmds[cmds.length - 1].kind !== 'devices') errs.push(mode + ': not a devices command'); }
    if (!/وصلت لفريدة ✓/.test(st)) errs.push(mode + ': the row does not say it was sent: ' + st);
    if (/AIza/.test(await p.evaluate(() => JSON.stringify(localStorage)))) errs.push(mode + ': the Gemini key was kept in localStorage');
    // a change after sending shows on the row
    await p.fill('#fcall', 'يا معلم'); await p.dispatchEvent('#fcall', 'change'); await p.waitForTimeout(200);
    if (!/اتغيّرت حاجة/.test(await p.textContent('#ftabst'))) errs.push(mode + ': a change after sending is not shown');
  } else {
    if (conf.length) errs.push(mode + ': farida_conf was sent off the home Wi-Fi');
    if (posted.some((x) => /farida_conf/.test(x))) errs.push(mode + ': farida_conf went to ntfy');
    if (!/مش لاقي الـ NAS/.test(st)) errs.push(mode + ': no clear refusal on the row: ' + st);
    if (await p.evaluate(() => localStorage.getItem('faridaSentAt'))) errs.push(mode + ': marked as sent');
  }
  // phase 2: «عرّفها عليّا» and her people
  if (!(await p.$('#fenroll'))) errs.push(mode + ': no «عرّفها عليّا» / «الناس اللي فريدة تعرفهم» rows');
  else {
    cmds.length = 0; posted.length = 0;
    await p.click('#fenroll'); await p.waitForTimeout(mode !== 'away' ? 2500 : 9000);
    const en = cmds.map((c) => JSON.parse(c.command)), est = await p.textContent('#fenrollst');
    const ec = en.filter((c) => c.set === 'farida_conf');
    if (mode !== 'away') {
      if (ec.length !== 1) errs.push(mode + ': enroll sent ' + ec.length + ' times');
      else { const c = ec[0].conf;
        if (!(Math.abs(c.enroll - Date.now() / 1000) < 10)) errs.push(mode + ': enroll is not now: ' + c.enroll);
        if (c.key !== GKEY || c.call !== 'يا معلم') errs.push(mode + ': enroll without the conf'); }
      if (!/بص للتابلت دلوقتي/.test(est)) errs.push(mode + ': enroll does not say «بص للتابلت دلوقتي»: ' + est);
    } else {
      if (ec.length) errs.push(mode + ': enroll sent off the home Wi-Fi');
      if (!/مش لاقي الـ NAS/.test(est)) errs.push(mode + ': enroll: no clear refusal: ' + est);
    }
    await F.close(p); await p.waitForTimeout(mode !== 'away' ? 2500 : 500); cmds.length = 0;   // (the tab asks for its own things when it opens)
    await F.open(p, 'set'); await p.waitForTimeout(mode !== 'away' ? 2500 : 500); cmds.length = 0;
    await p.click('#fpplopen'); await p.waitForTimeout(mode !== 'away' ? 2500 : 9000);
    const rows = await p.$$eval('#fppl .fprow', (rs) => rs.map((r) => [r.querySelector('b').textContent, r.querySelector('small').textContent, r.querySelector('b').hasAttribute('data-noi18n')]));
    if (mode !== 'away') {
      if (cmds.filter((c) => JSON.parse(c.command).op === 'farida_people').length !== 1) errs.push(mode + ': farida_people not asked once: ' + cmds.map((c) => c.command).join(', '));
      if (rows.length !== 2 || rows[0][0] !== 'سامي تجربة' || !/صاحبها/.test(rows[0][1]) || !/4 صور/.test(rows[0][1]) || !/فاكرة 3 حاجة/.test(rows[0][1]) || !/ضيف/.test(rows[1][1]) || !rows[0][2])
        errs.push(mode + ': the people list is wrong: ' + JSON.stringify(rows));
      if (!/فريدة تعرف 2/.test(await p.textContent('#fpplst'))) errs.push(mode + ': the count is not shown');
      // build 23: his face from her camera in the round icon (a plain glyph when she has no picture of them)
      const ics = await p.$$eval('#fppl .fprow .ic', (cs) => cs.map((c) => { const im = c.querySelector('img'); return im ? [im.src.slice(0, 23), im.naturalWidth] : ['glyph', !!c.querySelector('svg')]; }));
      if (ics[0][0] !== 'data:image/jpeg;base64,' || !(ics[0][1] > 0) || ics[1][0] !== 'glyph' || !ics[1][1]) errs.push(mode + ': the face icons are wrong: ' + JSON.stringify(ics));
      // build 16: his words about someone: a tap on the name opens «مين ده / دوره / تتعامل معاه ازاي», save sends farida_person
      cmds.length = 0;
      await p.click('#fppl .fpabout[data-fid=p2]'); await p.waitForTimeout(300);
      await p.fill('#fppl .fpedit .fpwho', 'زميلي في الشغل'); await p.fill('#fppl .fpedit .fphow', 'هزّري معاه عن الكورة');
      await p.selectOption('#fppl .fpedit .fprole', 'family');
      await p.click('#fppl .fpedit .fpsave'); await p.waitForTimeout(2500);
      const fa = cmds.map((c) => JSON.parse(c.command)).filter((c) => c.op === 'farida_person');
      if (fa.length !== 1 || fa[0].id !== 'p2' || fa[0].who !== 'زميلي في الشغل' || fa[0].how !== 'هزّري معاه عن الكورة' || fa[0].role !== 'family') errs.push(mode + ': his words not sent right: ' + JSON.stringify(fa));
      const ab = await p.$eval('#fppl .fpabout[data-fid=p2]', (r) => r.textContent);
      if (!/زميلي في الشغل/.test(ab) || !/الكورة/.test(ab) || await p.$('#fppl .fpedit')) errs.push(mode + ': his words not shown on the row: ' + ab);
      await p.click('#fppl .fpabout[data-fid=p1]'); await p.waitForTimeout(200);
      if (await p.$('#fppl .fpedit .fprole')) errs.push(mode + ': the owner\'s role can be changed');
      await p.click('#fppl .fpabout[data-fid=p1]'); await p.waitForTimeout(200);
      // forget: cancelled = nothing sent; accepted = farida_forget {id}, the row goes
      cmds.length = 0;
      p.once('dialog', (d) => d.dismiss()); await p.click('#fppl .fpforget[data-fid=p2]'); await p.waitForTimeout(400);
      if (cmds.some((c) => /farida_(forget|person)/.test(c.command))) errs.push(mode + ': a cancelled forget was sent');
      let said = ''; p.once('dialog', (d) => { said = d.message(); d.accept(); });
      await p.click('#fppl .fpforget[data-fid=p2]'); await p.waitForTimeout(2500);
      const f = cmds.map((c) => JSON.parse(c.command)).filter((c) => /^farida_(forget|person)$/.test(c.op || ''));
      if (f.length !== 1 || f[0].op !== 'farida_forget' || f[0].id !== 'p2') errs.push(mode + ': forget not sent right: ' + JSON.stringify(f));
      if (!/ضيف تجربة/.test(said) || !/هتنساه/.test(said)) errs.push(mode + ': the confirm does not name him: ' + said);
      const left = await p.$$eval('#fppl .fprow b', (bs) => bs.map((b) => b.textContent));
      if (JSON.stringify(left) !== '["سامي تجربة"]') errs.push(mode + ': the forgotten one is still listed: ' + left);
      // build 23: a face she kept with no name shows «غير معروف» (never a raw name); a tap lets him write its name (sent as name)
      people.push({ id: 'p3', name: 'غير معروف', unk: true, role: 'guest', pics: 1, seen_at: Date.now() / 1000 - 60, met_at: 1766000000, notes: 0 });
      await p.click('#fpplget'); await p.waitForTimeout(2500);
      const u3 = await p.$eval('#fppl .fpabout[data-fid=p3]', (r) => [r.querySelector('b').textContent, r.querySelector('b').hasAttribute('data-noi18n'), r.textContent]).catch(() => null);
      if (!u3 || u3[0] !== (mode === 'en' ? 'Unknown' : 'غير معروف') || u3[1]) errs.push(mode + ': an unnamed face is not «غير معروف»: ' + JSON.stringify(u3));
      cmds.length = 0;
      await p.click('#fppl .fpabout[data-fid=p3]'); await p.waitForTimeout(300);
      if ((await p.inputValue('#fppl .fpedit .fpname').catch(() => 'x')) !== '') errs.push(mode + ': the name box is not empty for an unnamed face');
      await p.fill('#fppl .fpedit .fpname', 'كريم تجربة'); await p.click('#fppl .fpedit .fpsave'); await p.waitForTimeout(2500);
      const fn = cmds.map((c) => JSON.parse(c.command)).filter((c) => c.op === 'farida_person');
      if (fn.length !== 1 || fn[0].id !== 'p3' || fn[0].name !== 'كريم تجربة') errs.push(mode + ': the name was not sent: ' + JSON.stringify(fn));
      people = people.filter((x) => x.id !== 'p3');
      // Dec 21 (he asked): an unnamed face can take the name of someone she knows (him too): chips of her people + «اسم جديد»;
      // a known name (tapped or typed) says the two become one; save sends that name, the tablet puts them together
      people.push({ id: 'p4', name: 'غير معروف', unk: true, role: 'guest', pics: 2, seen_at: Date.now() / 1000 - 60, met_at: 1766000000, notes: 0 });
      await p.click('#fpplget'); await p.waitForTimeout(2500);
      cmds.length = 0;
      await p.click('#fppl .fpabout[data-fid=p4]'); await p.waitForTimeout(300);
      const ch = await p.$$eval('#fppl .fpedit .fpchip', (cs) => cs.map((c) => c.textContent));
      const kn = people.filter((x) => !x.unk).map((x) => x.name);
      if (JSON.stringify(ch.slice(0, -1)) !== JSON.stringify(kn) || ch[ch.length - 1] !== (mode === 'en' ? 'New name' : 'اسم جديد')) errs.push(mode + ': the name chips are wrong: ' + JSON.stringify(ch));
      if (await p.isVisible('#fppl .fpedit .fpmerge')) errs.push(mode + ': «they become one» shows before a name');
      await p.click('#fppl .fpedit .fpchip[data-n="سامي تجربة"]'); await p.waitForTimeout(200);
      if ((await p.inputValue('#fppl .fpedit .fpname')) !== 'سامي تجربة' || !(await p.isVisible('#fppl .fpedit .fpmerge'))) errs.push(mode + ': a chip did not fill the name / say they become one');
      await p.click('#fppl .fpedit .fpnew'); await p.waitForTimeout(200);
      if ((await p.inputValue('#fppl .fpedit .fpname')) !== '' || await p.isVisible('#fppl .fpedit .fpmerge')) errs.push(mode + ': «اسم جديد» did not clear the name');
      await p.fill('#fppl .fpedit .fpname', ' سامى تجربه ');
      if (!(await p.isVisible('#fppl .fpedit .fpmerge'))) errs.push(mode + ': a typed known name does not say they become one');
      await p.fill('#fppl .fpedit .fpname', 'سامىتجربه'); await p.waitForTimeout(200);
      if (!(await p.isVisible('#fppl .fpedit .fpmerge'))) errs.push(mode + ': a typed known name does not say they become one');
      await p.fill('#fppl .fpedit .fpname', 'سامي تجربة'); await p.click('#fppl .fpedit .fpsave'); await p.waitForTimeout(2500);
      const fm = cmds.map((c) => JSON.parse(c.command)).filter((c) => c.op === 'farida_person');
      if (fm.length !== 1 || fm[0].id !== 'p4' || fm[0].name !== 'سامي تجربة') errs.push(mode + ': the merge name was not sent: ' + JSON.stringify(fm));
      people = people.filter((x) => x.id !== 'p4');
      // build 20: a tap on someone also shows everything she remembers about him (facts, how she is with him, what to ask
      // him, how much they talked), each line with its own trash: one tap = she forgets that line (farida_fact_del)
      cmds.length = 0;
      await p.click('#fppl .fpabout[data-fid=p1]'); await p.waitForTimeout(2500);
      const mm = await p.$$eval('#fppl .fpedit .fpmem', (bs) => bs.map((b) => ({ txt: b.textContent, lines: [...b.querySelectorAll('.fmline')].map((l) => [l.querySelector('span').textContent, l.querySelector('span').hasAttribute('data-noi18n'), l.querySelector('.fmdel').dataset.k]) })));
      const m0 = mm[0] || { txt: '', lines: [] };
      if (cmds.filter((c) => JSON.parse(c.command).op === 'farida_facts' && JSON.parse(c.command).id === 'p1').length !== 1) errs.push(mode + ': farida_facts not asked once for him');
      if (m0.lines.length !== 4 || m0.lines[0][0] !== 'عنده اجتماع مهم يوم الخميس' || m0.lines[1][2] !== 'facts' || m0.lines[2][2] !== 'bond' || m0.lines[3][2] !== 'ask' || !m0.lines.every((l) => l[1])
        || !/اتكلمت معاه 5 مرة/.test(m0.txt) || !/حوالي 12 دقيقة/.test(m0.txt) || !/اللي فاكراه عنه/.test(m0.txt) || !/إزاي هي معاه/.test(m0.txt) || !/هتسأله عن/.test(m0.txt))
        errs.push(mode + ': what she remembers about him is wrong: ' + JSON.stringify(m0));
      if (!/فاكرة 2 حاجة/.test(await p.$eval('#fppl .fpabout[data-fid=p1]', (r) => r.textContent))) errs.push(mode + ': his row does not count what she really remembers');
      cmds.length = 0;
      await p.click('#fppl .fpedit .fmdel[data-t="بيحب القهوة من غير سكر"]'); await p.waitForTimeout(2500);
      const fd = cmds.map((c) => JSON.parse(c.command)).filter((c) => c.op === 'farida_fact_del');
      if (fd.length !== 1 || fd[0].id !== 'p1' || fd[0].fact !== 'بيحب القهوة من غير سكر' || fd[0].kind !== 'facts') errs.push(mode + ': the delete not sent right: ' + JSON.stringify(fd));
      const after = await p.$$eval('#fppl .fpedit .fpmem .fmline span', (ss) => ss.map((x) => x.textContent));
      if (after.includes('بيحب القهوة من غير سكر') || after.length !== 3) errs.push(mode + ': the forgotten line is still shown: ' + JSON.stringify(after));
      if (!/فاكرة 1 حاجة/.test(await p.$eval('#fppl .fpabout[data-fid=p1]', (r) => r.textContent))) errs.push(mode + ': his count did not follow the delete');
      await p.evaluate(() => document.querySelector('#fppl .fpedit').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
      await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-mem-' + mode + '.png') });
    } else {
      if (cmds.some((c) => /farida_/.test(c.command))) errs.push(mode + ': the people list was asked off the home Wi-Fi');
      if (rows.length) errs.push(mode + ': people listed off the home Wi-Fi');
      if (!/مش لاقي الـ NAS/.test(await p.textContent('#fpplst'))) errs.push(mode + ': people: no clear refusal');
    }
    // build 20: «شخصية فريدة وذاكرتها»: how her learning goes, her personality and the house's facts, each removable
    // Dec 24: her people are a page of their own: «رجوع» back to the tab
    { if (!(await p.$('.fpplsheet'))) errs.push(mode + ': her people did not open on a page of their own'); await p.click('.sheetback button'); await p.waitForTimeout(700); if (await p.$('.fpplsheet')) errs.push(mode + ': «رجوع» did not close her people'); }
    await F.open(p, 'reports');
    if (!(await p.$('#fmindget'))) errs.push(mode + ': no «شخصية فريدة وذاكرتها» row');
    else {
      cmds.length = 0;
      await p.click('#fmindget'); await p.waitForTimeout(mode !== 'away' ? 2500 : 9000);
      const ms = await p.textContent('#fmindst'), ml = await p.$$eval('#fmind .fmline', (ls) => ls.map((l) => [l.querySelector('span').textContent, l.querySelector('.fmdel').dataset.k]));
      if (mode !== 'away') { const mv = await p.textContent('#fmind .fmoves').catch(() => ''); if (!/نطة الفرحة/.test(mv) || !/\(1\)/.test(mv) || !/مكالماتك/.test(ms)) errs.push(mode + ': her learned moves / calls not shown: ' + mv + ' | ' + ms); }
      if (mode !== 'away') {
        if (!/اتعلمت من كلامكم 3 مرة/.test(ms) || !/فاكرة 7 حاجة عن الناس/.test(ms) || !/مستنية تتعلم من 2/.test(ms)) errs.push(mode + ': her learning line is wrong: ' + ms);
        if (JSON.stringify(ml) !== JSON.stringify([['بقيت بحب الهزار الخفيف مع أهل البيت', 'self'], ['بسأل عن الناس لما يغيبوا', 'self'], ['في البيت قطة اسمها لولي', 'house']])) errs.push(mode + ': her personality / the house are wrong: ' + JSON.stringify(ml));
        cmds.length = 0;
        await p.click('#fmind .fmdel[data-t="بسأل عن الناس لما يغيبوا"]'); await p.waitForTimeout(2500);
        const md = cmds.map((c) => JSON.parse(c.command)).filter((c) => c.op === 'farida_mind_del');
        if (md.length !== 1 || md[0].what !== 'self' || md[0].fact !== 'بسأل عن الناس لما يغيبوا') errs.push(mode + ': the personality delete not sent right: ' + JSON.stringify(md));
        const ml2 = await p.$$eval('#fmind .fmline span', (ss) => ss.map((x) => x.textContent));
        if (ml2.length !== 2 || ml2.includes('بسأل عن الناس لما يغيبوا')) errs.push(mode + ': the removed personality line is still shown: ' + JSON.stringify(ml2));
        await p.evaluate(() => document.querySelector('#fmind').scrollIntoView({ block: 'center' })); await p.waitForTimeout(300);
        await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-mind-' + mode + '.png') });
      } else {
        if (cmds.some((c) => /farida_mind/.test(c.command)) || ml.length) errs.push(mode + ': her memory was opened off the home Wi-Fi');
        if (!/مش لاقي الـ NAS/.test(ms)) errs.push(mode + ': her memory: no clear refusal: ' + ms);
      }
    }
    if (posted.some((x) => /farida_(people|forget|conf|facts|fact_del|mind)/.test(x))) errs.push(mode + ': farida went to ntfy');
  }
  // Dec 29 («بقى مليان حاجات كتيره قوي … الحاجات اللي فيها ستاتستيك او تقارير … تدخل في زرار واحد»): the tiles, his order, each a page
  // (Jan 1, 2027: her people and his places went to the settings; the map alone stays, «هما فين دلوقتي»)
  await F.close(p);
  { const t = await p.$$eval('#ftiles .ftile', (bs) => bs.map((b) => b.dataset.t).join(','));
    if (t !== 'stars,play,where,tickets,meets,reports') errs.push(mode + ': the tiles: ' + t);
    if ((await p.$eval('#ftiles', (e) => e.dataset.arr)) !== 'ftiles') errs.push(mode + ': the tiles are not arrangeable');
    if (await p.$eval('#fhold', (e) => e.offsetParent !== null)) errs.push(mode + ': the old rows still show on the tab');
    if (mode !== 'away') {
      await F.open(p, 'reports');
      const inR = await p.$$eval('.ffolder[data-k=reports] .ffbody > [data-fc], .ffolder[data-k=reports] .ffbody > [data-fs]', (ns) => ns.map((n) => n.dataset.fc || n.dataset.fs).join(','));
      if (inR !== 'today,learn,mind') errs.push(mode + ': «التقارير» holds ' + inR);
      await p.click('.sheetback button'); await p.waitForTimeout(800);
      if (!(await p.$('#farr [data-fc=today]')) || !(await p.$('#fhold [data-fs=mind]'))) errs.push(mode + ': a closed page did not give its parts back');
      await F.open(p, 'reports'); if (!(await p.$('.ffolder #ftodayopen'))) errs.push(mode + ': «التقارير» opens empty the second time');
      await p.evaluate(() => document.querySelector('#finsget').click()); await p.waitForTimeout(2500);   // a refresh while the page is open
      if ((await p.$$('#ftodayopen')).length !== 1 || !(await p.$('.ffolder #ftodayopen'))) errs.push(mode + ': after a refresh the page lost its part or it is twice');
      await F.close(p);
    }
    await p.evaluate(() => { document.querySelector('.home, #app, body').scrollTop = 0; window.scrollTo(0, 0); });
    await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-tiles-' + mode + '.png') }); }
  await p.evaluate(() => { const e = document.querySelector('#fenroll'); if (e) e.scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(300);
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-farida-tab-' + mode + '.png') });
  await p.close();
  return errs;
}
(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const m of ['lan', 'ts', 'away']) errs.push(...await run(b, m));
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
