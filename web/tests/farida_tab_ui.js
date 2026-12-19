// «فريدة على التابلت» in «الاتصال ومساعد البيت» (Farida 2, Dec 19): the name he likes and the button that sends her
// settings (Gemini key, voice, language, name) to the NAS as a signed devices command, over the home Wi-Fi ONLY.
// 1) on the Wi-Fi (the NAS's /cc/ping says via "lan"): one signed POST /cc/in/cmd with {set: "farida_conf", conf}, the
//    answer read from /cc/out/st, the row says when it was sent; nothing to ntfy.
// 2) over Tailscale (via "ts"): refused in Egyptian Arabic, nothing sent anywhere.
// 3) no NAS address at all (away, ntfy only): refused, nothing posted to ntfy.
const { chromium } = require('playwright'); const crypto = require('crypto');
const KEY = 'cd'.repeat(24), GKEY = 'AIzaTest_key-1234567890';
async function run(b, mode) {
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = [], lan = [], posted = [], cmds = [];
  p.on('pageerror', (e) => errs.push(mode + ': ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(mode + ': ' + m.text()); });
  await p.exposeFunction('nasLan', (url, body) => {
    const u = new URL(url), now = Date.now() / 1000; lan.push(u.pathname);
    const via = mode === 'ts' ? 'ts' : 'lan';
    const sig = (id, ts, t) => crypto.createHmac('sha256', KEY).update(`${id}|${ts}|${t}`).digest('hex');
    if (u.pathname === '/cc/ping') return [200, JSON.stringify({ ok: true, agent: 'abc1234', t: now, via })];
    if (u.pathname.startsWith('/cc/out/')) {
      const topic = u.pathname.split('/')[3], q = u.searchParams;
      if (sig(q.get('id'), q.get('ts'), 'out:' + topic) !== q.get('sig')) return [403, '{}'];
      const last = cmds[cmds.length - 1];
      const items = topic === 'st' && last ? [{ t: now, m: JSON.parse(last.command).set === 'farida_conf'
        ? { id: last.id, kind: 'devices', result: '✓ إعدادات فريدة وصلت للـ NAS', farida_conf: { v: 3, key: true } }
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
  await p.click('.nav [data-t=settings]'); await p.waitForTimeout(500);
  await p.click('#conn'); await p.waitForTimeout(500);
  if (!(await p.$('#fcall')) || !(await p.$('#ftab'))) { errs.push(mode + ': no «فريدة على التابلت» row in «الاتصال ومساعد البيت»'); await p.close(); return errs; }
  const before = await p.textContent('#ftabst');
  if (!/على واي فاي البيت بس/.test(before)) errs.push(mode + ': the row should say it goes on the home Wi-Fi only: ' + before);
  await p.fill('#fcall', 'يا باشا'); await p.dispatchEvent('#fcall', 'change');
  if ((await p.evaluate(() => localStorage.getItem('faridaCall'))) !== 'يا باشا') errs.push(mode + ': the name was not kept');
  posted.length = 0; cmds.length = 0;
  await p.click('#ftab'); await p.waitForTimeout(mode === 'lan' ? 2500 : 1500);
  const st = await p.textContent('#ftabst');
  const conf = cmds.map((c) => JSON.parse(c.command)).filter((c) => c.set === 'farida_conf');
  if (mode === 'lan') {
    if (conf.length !== 1) errs.push('lan: farida_conf sent ' + conf.length + ' times over the Wi-Fi');
    else { const c = conf[0].conf;
      if (c.key !== GKEY || c.voice !== 'Kore' || c.lang !== 'ar' || c.call !== 'يا باشا') errs.push('lan: wrong conf ' + JSON.stringify(Object.assign({}, c, { key: c.key === GKEY ? 'ok' : 'WRONG' })));
      if (!/^c-dev-/.test(cmds[cmds.length - 1].id) || cmds[cmds.length - 1].kind !== 'devices') errs.push('lan: not a devices command'); }
    if (!/اتبعتت للـ NAS ✓/.test(st)) errs.push('lan: the row does not say it was sent: ' + st);
    if (/AIza/.test(await p.evaluate(() => JSON.stringify(localStorage)))) errs.push('lan: the Gemini key was kept in localStorage');
    // a change after sending shows on the row
    await p.fill('#fcall', 'يا معلم'); await p.dispatchEvent('#fcall', 'change'); await p.waitForTimeout(200);
    if (!/اتغيّرت حاجة/.test(await p.textContent('#ftabst'))) errs.push('lan: a change after sending is not shown');
  } else {
    if (conf.length) errs.push(mode + ': farida_conf was sent off the home Wi-Fi');
    if (posted.some((x) => /farida_conf/.test(x))) errs.push(mode + ': farida_conf went to ntfy');
    if (!/واي فاي البيت بس/.test(st)) errs.push(mode + ': no clear refusal on the row: ' + st);
    if (await p.evaluate(() => localStorage.getItem('faridaSentAt'))) errs.push(mode + ': marked as sent');
  }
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
