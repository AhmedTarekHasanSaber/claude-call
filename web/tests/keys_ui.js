// Jan 2, 2027 (he said «مفتاح tomtom انقله فال اعدادات هوا واي مفتاح api و ضيف زرار backup restore لكل المفاتيح فملف واحد»):
// the TomTom key is set from the settings (sent to the house only, never kept here), and the keys go into ONE file sealed with his password
// (AES-GCM, PBKDF2) through the share sheet; the restore takes the file back with the same password; a wrong one changes nothing.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 412, height: 915 } }), errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const crypto = require('crypto'), KEY = 'ab'.repeat(24), outs = [], sent = []; let tt = false;
  await p.exposeFunction('nasLan', (url, body) => {
    const u = new URL(url), now = Date.now() / 1000, sig = (id, ts, t) => crypto.createHmac('sha256', KEY).update(`${id}|${ts}|${t}`).digest('hex');
    if (u.pathname === '/cc/ping') return [200, JSON.stringify({ ok: true, agent: 'abc1234', t: now, via: 'lan' })];
    if (u.pathname.startsWith('/cc/out/')) { const topic = u.pathname.split('/')[3]; return [200, JSON.stringify({ t: now, items: topic === 'st' ? outs.slice(-12) : [], via: 'lan' })]; }
    if (u.pathname === '/cc/in/cmd') { const o = JSON.parse(body); if (![KEY, 'cd'.repeat(24)].some((k) => crypto.createHmac('sha256', k).update(`${o.id}|${o.ts}|${o.command}`).digest('hex') === o.sig)) return [403, '{}']; const c = JSON.parse(o.command); sent.push(c);
      let m = { id: o.id, kind: 'devices', state: { problems: [] } };
      if (c.op === 'farida_road') { if ('key' in c) tt = !!c.key; m.farida_road = { key: tt, to: {}, places: [], ...(c.backup ? { key_text: 'TTKEY1234567890ABCD' } : {}) }; }
      outs.push({ t: now, m }); return [200, '{"ok":true}']; }
    return [404, '{}']; });
  await p.addInitScript(([KEY]) => {
    localStorage.setItem('lang', 'ar'); localStorage.setItem('newSeen', '9999'); localStorage.setItem('homeSecret', KEY); localStorage.setItem('lanBase', 'http://10.0.0.5:8973');
    window.__shared = []; window.__gem = 'AIzaOldKey1234567890abcdEFG'; window.__conn = null; const of = window.fetch.bind(window);
    window.fetch = (u, o) => { u = String(u); if (/^https?:\/\/(?!localhost)/.test(u)) return Promise.resolve(new Response('{}')); return of(u, o); };
    window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then(([c, t]) => window.__lanCb(id, c, t))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل', versionCode: 182, uiVersion: 1, queue: 0, hasGeminiKey: true })
      : k === 'getGeminiKey' ? () => window.__gem : k === 'setGeminiKey' ? (v) => { window.__gem = v; } : k === 'intent' ? (j) => { window.__shared.push(JSON.parse(j)); return true; } : k === 'saveSettings' ? (a, c) => { window.__conn = [a, c]; }
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getLanBase' || k === 'getWaiting' || k === 'getQuestion' ? () => '' : () => undefined });
  }, [KEY]);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('.nav [data-t=settings]').click()); await p.waitForTimeout(900);
  await p.evaluate(() => document.getElementById('conn').click()); await p.waitForTimeout(2500);
  if (!await p.$('#ttk') || !/مفاتيح الـ API/.test(await p.textContent('.sheet'))) errs.push('no API keys section with TomTom');
  // the TomTom key: sent to the house, the box empty after, never kept on the phone
  await p.fill('#ttk', 'TTKEYNEW1234567890'); await p.dispatchEvent('#ttk', 'change'); await p.waitForTimeout(2000);
  if (!sent.some((x) => x.op === 'farida_road' && x.key === 'TTKEYNEW1234567890')) errs.push('TomTom key not sent');
  if (await p.$eval('#ttk', (e) => e.value) || await p.evaluate(() => JSON.stringify(localStorage).includes('TTKEYNEW'))) errs.push('TomTom key kept on the phone');
  if (!/محفوظ في البيت/.test(await p.textContent('#ttst'))) errs.push('TomTom saved not shown: ' + await p.textContent('#ttst'));
  // the backup: a short password is refused; a good one shares one sealed text holding every key, none of them readable in it
  await p.click('#kbak'); await p.fill('#kpw', 'short'); await p.click('#kgo'); await p.waitForTimeout(300);
  if (!/10 حروف/.test(await p.textContent('#kst'))) errs.push('a short password taken');
  await p.fill('#kpw', 'my pass 123'); await p.click('#kgo'); await p.waitForTimeout(4000);
  const sh = await p.evaluate(() => window.__shared.pop()); const file = sh && sh.text || '';
  if (!sh || sh.action !== 'SEND' || !/^FARIDA-KEYS-1:/.test(file)) errs.push('no backup shared: ' + JSON.stringify(sh));
  if (/AIzaOldKey1234567890abcdEFG|TTKEY|abab|cc-test/.test(file)) errs.push('a key readable in the file');
  // the restore: a wrong password changes nothing; the right one brings every key back
  await p.evaluate(() => { window.__gem = 'AIzaChanged'; localStorage.setItem('homeSecret', 'cd'.repeat(24)); }); sent.length = 0; p.on('dialog', (d) => { global.__asked = d.message(); d.accept(); });
  await p.click('#kres'); await p.fill('#kin', 'some words before\n' + file); await p.fill('#kpw', 'wrong pass'); await p.click('#kgo'); await p.waitForTimeout(3000);
  if (!/كلمة السر غلط/.test(await p.textContent('#kst')) || await p.evaluate(() => window.__gem) !== 'AIzaChanged') errs.push('a wrong password: ' + await p.textContent('#kst'));
  await p.fill('#kpw', 'my pass 123'); await p.click('#kgo'); await p.waitForTimeout(5000);
  const r = await p.evaluate(() => ({ gem: window.__gem, home: localStorage.getItem('homeSecret'), conn: window.__conn })); r.tt = sent.some((x) => x.op === 'farida_road' && x.key === 'TTKEY1234567890ABCD');
  if (r.gem !== 'AIzaOldKey1234567890abcdEFG' || r.home !== 'ab'.repeat(24) || r.conn || !r.tt || !/Gemini/.test(global.__asked || '')) errs.push('restore: ' + JSON.stringify(r));
  if (!/رجعوا/.test(await p.textContent('#kst'))) errs.push('restore not told: ' + await p.textContent('#kst'));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-keys.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
