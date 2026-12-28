// Build 149 (Dec 28) in the real page: «إيه الجديد؟» = a card of this version alone that stays (he said the pop-up went before he could read it), closed by the ✕; a photo's count can be stopped by a touch or
// the ✕ and nothing is taken; «وصل بلاغك» shows only when the house has it, and a complaint made with the house away waits, over a restart too. Run: node farida/tests/report_ui.js («no errors»); SHOT=<dir>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app'), SHOT = process.env.SHOT || '';
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', ogg: 'audio/ogg', wasm: 'application/wasm' };
let fails = 0, n = 0; const check = (ok, w) => { n++; if (!ok) { fails++; console.log('FAIL ' + w); } };
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }), ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, hasTouch: true, permissions: ['camera'] }), errs = [];
  let up = false; const got = [];
  await ctx.route('https://farida.app/**', (route) => {
    const p = decodeURIComponent(new URL(route.request().url()).pathname).replace(/^\//, '') || 'index.html', json = (v) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(v) });
    if (p === 'nas/farida/report') { if (!up) return route.fulfill({ status: 503, body: '{}' }); got.push(JSON.parse(route.request().postData())); return json({ ok: true, n: got.length }); }
    if (p === 'nas/farida/home.json') return json({}); if (p.startsWith('nas/')) return route.fulfill({ status: 404, body: '' });
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' }); route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  const open = async () => { const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(e.message)); await page.addInitScript(() => { try { const s = localStorage; if (!s.getItem('newsSeen')) s.setItem('newsSeen', '9999'); } catch (e) {} }); await page.goto('https://farida.app/index.html?noears&nofaces&day&nofx'); await page.waitForTimeout(3500); await page.evaluate(() => { FaridaPlug.night = () => false; }); return page; };
  let page = await open(); const until = async (f, ms) => { for (let i = 0; i < ms / 50; i++) { if (await page.evaluate(f)) return true; await page.waitForTimeout(50); } return false; };
  const shot = async (k) => { if (SHOT) await page.screenshot({ path: path.join(SHOT, 'r-' + k + '.png') }); };
  // his words
  const Q = await page.evaluate(() => ({ yes: ['إيه الجديد؟', 'يا فريدة إيه الجديد', 'إيه الجديد فيكي', 'إيه آخر حاجات اتعلمتيها', 'قوليلي آخر حاجات اتعلمتيها في آخر نسخة', 'إيه الجديد في النسخة دي', 'اتعلمتي إيه في آخر نسخة'].filter((t) => !FaridaWhatsNew.asked(t)), no: ['إيه الأخبار', 'إيه الجديد في الشغل', 'إيه الجديد في وشك', 'أنا جبت تليفون جديد', 'إيه أخبار الدنيا', 'شغلي فيلم جديد', 'إيه اللي حصل النهارده'].filter((t) => FaridaWhatsNew.asked(t)) }));
  check(!Q.yes.length, 'asked: ' + Q.yes); check(!Q.no.length, 'not asked: ' + Q.no);
  // the card
  await page.evaluate(() => { FaridaPlug.ver = () => 149; FaridaWhatsNew.show(); }); check(await until(() => FaridaPlug.shown() === 'whatsnew', 4000), 'the card comes up'); await page.waitForTimeout(2200); await shot('card');
  const c = await page.evaluate(() => { const l = [...document.querySelectorAll('.wnitem')], w = FaridaWhatsNew.table; return { n: l.length, own: w[149].length, old: w[148].some((x) => document.body.textContent.includes(x) && l.some((e) => e.textContent === x)), fit: l.every((e) => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= 800 && r.left >= 0 && r.right <= 1280; }) }; });
  check(c.n === c.own && !c.old && c.fit, 'this version\'s lines alone, all of them on the glass: ' + JSON.stringify(c));
  await page.clock.install().catch(() => {}); await page.waitForTimeout(300); check(await page.evaluate(() => FaridaPlug.shown() === 'whatsnew'), 'it stays');
  const x = await page.evaluate(() => { const r = document.getElementById('door').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, document.getElementById('door').classList.contains('on')]; }); check(x[2], 'with the ✕');
  await page.close(); page = await open();
  // the count
  await page.evaluate(() => { window.__saved = 0; window.__r = null; Photo.take(3).then((r) => { window.__r = r; }); }); check(await until(() => Photo.counting && document.querySelector('#countdown.on') && FaridaDoor.on === 'count', 2500), 'a photo counts, with the ✕: ' + await page.evaluate(() => FaridaDoor.on)); await page.waitForTimeout(500); await shot('count');
  await page.touchscreen.tap(640, 400); check(await until(() => window.__r && window.__r.off, 1500), 'a touch stops it: ' + JSON.stringify(await page.evaluate(() => window.__r))); check(await page.evaluate(() => Photo.flashes === 0 && !Photo.busy && !document.querySelector('#countdown.on')), 'no flash, no picture');
  await page.evaluate(() => { window.__r = null; Photo.take(3).then((r) => { window.__r = r; }); }); await until(() => FaridaDoor.on === 'count' && +getComputedStyle(document.getElementById('door')).opacity > .9, 2500); const d = await page.evaluate(() => { const r = document.getElementById('door').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
  await page.touchscreen.tap(d[0], d[1]); check(await until(() => window.__r && window.__r.off, 1500), 'the ✕ stops it too');
  // a complaint
  await page.evaluate(() => { FaridaReport.send('photo', 'بتصوريني ليه', [{ r: 'he', t: 'x' }], ['1 photo-hand']); }); await page.waitForTimeout(900);
  let s = await page.evaluate(() => ({ note: document.getElementById('note').textContent, told: FaridaReport.told('البلاغ وصل؟'), q: FaridaReport.q.length })); check(!/وصل/.test(s.note) && /لسه/.test(s.told) && s.q === 1, 'the house is away: nothing is claimed: ' + JSON.stringify(s));
  await page.close(); up = true; page = await open(); await page.evaluate(() => FaridaReport.flush()); check(await until(() => /وصل بلاغك/.test(document.getElementById('note').textContent), 3000), 'after a restart it gets through, and then she shows it'); await shot('note'); check(got.length === 1 && got[0].k === 'photo' && got[0].said === 'بتصوريني ليه' && got[0].id, 'once, as he said it: ' + JSON.stringify(got)); check(await page.evaluate(() => FaridaReport.q.length === 0), 'nothing waits');
  check(!errs.length, 'page errors: ' + errs.join(' ; ')); await b.close(); console.log(fails ? fails + ' errors' : 'no errors (' + n + ' checks)'); process.exit(fails ? 1 : 0);
})();
