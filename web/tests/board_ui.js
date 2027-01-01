// The stars board (Dec 24, AGREEMENTS «فريدة's stars board»): his phone gives a star / an X with its reason, deletes, names it; home Wi-Fi / Tailscale only.
// (harness from farida_tab_ui.js)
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
  let board = { name: 'Kid', ver: 1, star: 1, x: 0, reset: Date.now() / 1000 + 86400, last: null, items: [{ id: 'i1', k: 'star', why: 'رتبت لعبها', at: Date.now() / 1000 - 3600 }] };
  const done = {}; let phones = 0;
  const boardOp = (o, id) => {
    if (done[id]) return done[id];
    if (o.op === 'farida_board_add') { board.items.push({ id: 'n' + board.items.length, k: o.k, why: o.why, at: Date.now() / 1000 }); }
    if (o.op === 'farida_board_del') board.items = board.items.filter((x) => x.id !== o.iid);
    if (o.op === 'farida_board_name') board.name = o.name;
    board.star = board.items.filter((x) => x.k === 'star').length; board.x = board.items.filter((x) => x.k === 'x').length; board.ver++;
    if (o.op === 'farida_board_code') phones = 1;   // Dec 25: her phone let in by the code (the fake lets it in at once)
    if (o.op === 'farida_board_unpair') phones = 0;
    return (done[id] = Object.assign({ farida_board: JSON.parse(JSON.stringify(board)), farida_board_phones: phones, result: o.op === 'farida_board' || o.op === 'farida_board_code' ? '' : '✓ تمام' }, o.op === 'farida_board_code' ? { farida_board_code: '482913' } : {}));
  };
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
      if (lc.op && lc.op.startsWith('farida_board')) return [200, JSON.stringify({ t: now, items: [{ t: now, m: Object.assign({ id: last.id, kind: 'devices' }, boardOp(lc, last.id)) }], via })];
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
  await p.click('.nav [data-t=farida]'); await p.waitForTimeout(3000);
  if (!(await p.$('#fboard'))) { errs.push(mode + ': no «لوحة النجوم» row'); await p.close(); return errs; }
  await p.click('.ftile[data-t=stars]'); await p.waitForTimeout(mode === 'away' ? 12000 : 1500);
  if (mode === 'away') {
    if (!/مش لاقي|Tailscale/.test(await p.textContent('#fbst'))) errs.push(mode + ': no clear refusal: ' + await p.textContent('#fbst'));
  if (posted.some((x) => /farida_board/.test(x))) errs.push(mode + ': the board went to ntfy');
    await p.close(); return errs;
  }
  if (mode === 'lan' && !/١ نجوم/.test(await p.textContent('#fboardst'))) errs.push(mode + ': the row does not show the count: ' + await p.textContent('#fboardst'));
  cmds.length = 0;
  await p.click('#fbstar'); await p.waitForTimeout(300);
  if (cmds.length) errs.push(mode + ': a star without a reason was sent');
  await p.fill('#fbwhy', 'ساعدت ماما'); await p.click('#fbstar'); await p.waitForTimeout(1500);
  await p.fill('#fbwhy', 'زعقت'); await p.click('#fbx'); await p.waitForTimeout(1500);
  const ops = cmds.map((c) => JSON.parse(c.command));
  if (!ops.some((o) => o.op === 'farida_board_add' && o.k === 'star' && o.why === 'ساعدت ماما')) errs.push(mode + ': the star was not sent: ' + JSON.stringify(ops));
  if (!ops.some((o) => o.op === 'farida_board_add' && o.k === 'x' && o.why === 'زعقت')) errs.push(mode + ': the X was not sent');
  const tot = await p.textContent('#fbtot');
  if (!/٢/.test(tot) || !/١/.test(tot)) errs.push(mode + ': totals wrong: ' + tot);
  if ((await p.$$('.fbrow')).length !== 3) errs.push(mode + ': list should have 3 rows');
  if (!(await p.$$eval('#fbrecent .chip', (c) => c.map((x) => x.textContent))).includes('زعقت')) errs.push(mode + ': recent reasons not offered');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-board.png' });
  p.once('dialog', (d) => d.accept());
  await p.click('.fbdel'); await p.waitForTimeout(1500);
  if ((await p.$$('.fbrow')).length !== 2) errs.push(mode + ': delete did not take it away');
  // Dec 24: «امسح» in words on each one, and «رجّعها» brings back one deleted by mistake
  if (!/امسح/.test(await p.textContent('.fbdel').catch(() => ''))) errs.push(mode + ': no «امسح» word on the delete');
  if (await p.$eval('#fbundo', (e) => e.hidden)) errs.push(mode + ': no «رجّعها» after a delete');
  await p.click('#fbundo button'); await p.waitForTimeout(1500);
  if ((await p.$$('.fbrow')).length !== 3) errs.push(mode + ': «رجّعها» did not bring it back');
  if (!/fboardst/.test('fboardst') || !/٢|٣/.test(await p.evaluate(() => localStorage.getItem('fbCount') || ''))) errs.push(mode + ': the count under «لوحة النجوم» did not follow');
  // Jan 1, 2027: the name on it and the other phones are settings: «لوحة النجوم» in the settings' tab, and not on the board he uses every day
  if (await p.isVisible('#fbname') || await p.isVisible('#fbpair')) errs.push(mode + ': the board\'s settings are still on the board');
  await p.click('.sheetback button'); await p.waitForTimeout(700); await p.click('.nav [data-t=settings]'); await p.waitForTimeout(900); await p.click('#sboard'); await p.waitForTimeout(2500);
  if (!(await p.isVisible('#fbname')) || await p.isVisible('#fbstar') || await p.isVisible('#fbl') || await p.isVisible('#fbclear')) errs.push(mode + ': the board\'s settings page is not the settings alone');
  await p.fill('#fbname', 'Kid2'); await p.dispatchEvent('#fbname', 'change'); await p.waitForTimeout(1500);
  if (!cmds.map((c) => JSON.parse(c.command)).some((o) => o.op === 'farida_board_name' && o.name === 'Kid2')) errs.push(mode + ': the name was not sent');
  // Dec 25: another phone (his wife's app): a code from here, then «افصل»
  if (!(await p.$eval('#fbunpair', (e) => e.hidden))) errs.push(mode + ': «افصل» shows with no phone linked');
  for (let t = 0; t < 4 && await p.$eval('#fbcode', (e) => e.hidden); t++) { await p.click('#fbpair'); await p.waitForFunction(() => !document.querySelector('#fbcode').hidden, null, { timeout: 8000 }).catch(() => {}); }   // (the fake answers only the last command: the app's own ones may cross it)
  if ((await p.textContent('#fbcode').catch(() => '')) !== '482 913') errs.push(mode + ': the code is not shown: ' + (await p.textContent('#fbcode').catch(() => '')));
  if (await p.$eval('#fbunpair', (e) => e.hidden)) errs.push(mode + ': «افصل» hidden with a phone linked');
  await p.click('#fbunpair');   // (its confirm is taken by the dialog handler left from «امسح», which asks none) await p.waitForTimeout(1500);
  if (!cmds.map((c) => JSON.parse(c.command)).some((o) => o.op === 'farida_board_unpair')) errs.push(mode + ': unpair not sent');
  if (posted.some((x) => /farida_board/.test(x))) errs.push(mode + ': the board went to ntfy');
  await p.close(); return errs;
}
(async () => {
  const b = await chromium.launch(); let errs = [];
  for (const m of ['lan', 'ts', 'away']) errs = errs.concat(await run(b, m));
  await b.close();
  console.log(errs.length ? errs.join('\n') : 'no errors'); process.exit(errs.length ? 1 : 0);
})();
