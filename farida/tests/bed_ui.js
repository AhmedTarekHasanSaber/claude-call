// build 116: a tale to sleep on, on the real page: her eyes heavy, then shut, then her own again. SHOT=<dir> keeps pictures. Run: node farida/tests/bed_ui.js («no errors»)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEB = path.join(__dirname, '..', '..', 'web', 'app'), SHOT = process.env.SHOT || '';
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const fails = [], ok = (c, m) => { if (!c) fails.push(m); };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }), ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Cairo', permissions: ['camera', 'microphone'] }), page = await ctx.newPage();
  page.on('pageerror', (e) => fails.push('pageerror: ' + e.message));
  await page.route('https://farida.app/**', (r) => { const p = decodeURIComponent(new URL(r.request().url()).pathname).slice(1) || 'index.html', base = p.startsWith('voice/') ? WEB : A, f = path.join(base, p.replace(/^voice\//, '')); if (p === 'nas/farida/home.json') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ t: Date.now() / 1000, app: 108 }) }); if (p === 'nas/farida/conf.json') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"key":"k","voice":"Kore","lang":"ar","v":1,"acts":[]}' }); if (p.startsWith('nas/') || !f.startsWith(base) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '{}' }); r.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) }); });
  await page.goto('https://farida.app/index.html?day&nomic'); await page.waitForTimeout(4000);
  await page.evaluate(() => { let on = 0, over = 0; window.told = []; const later = window.later = () => { on = Date.now() + 300; over = Date.now() + 1200; }; FaridaGames.talk = { tell: (l) => { told.push(l); later(); return true; }, live: () => null, open: () => true, doubt: () => false, onAt: (f) => (on > f && on <= Date.now() ? on : 0), overAt: (f) => (over > f && over <= Date.now() ? over : 0), quiet: () => 0 }; FaridaPals.friend = () => ({ name: 'هنا', g: 1, many: false }); window.later = later; });
  const shot = (n) => SHOT && page.screenshot({ path: path.join(SHOT, 'bed-' + n + '.png') });
  const line = await page.evaluate(() => { Face.mode('attentive'); const r = FaridaGames.hear('احكيلي حدوتة قبل النوم', {}); const on = Date.now() + 300, over = Date.now() + 27000; window.shuts = 0; const h = Face.holdShut; Face.holdShut = function (ms) { window.shuts++; return h.call(Face, ms); };
    FaridaGames.talk.onAt = (f) => (on > f && Date.now() >= on ? on : 0); FaridaGames.talk.overAt = (f) => (over > f && Date.now() >= over ? over : 0); return r; }); ok(line && line.how && /تصبح/.test(line.say), 'the tale: ' + JSON.stringify(line));
  await page.waitForTimeout(5000); ok(await page.evaluate(() => Face.worn === 'sleepy' && !window.shuts && !document.body.classList.contains('gaming')), 'heavy, no pictures: ' + await page.evaluate(() => Face.worn + window.shuts)); await shot(0);
  await page.waitForTimeout(21500); ok(await page.evaluate(() => window.shuts > 2), 'shut near its end'); await shot(1);
  await page.waitForTimeout(6000); ok(await page.evaluate(() => !Face.worn), 'her own eyes after it'); await shot(2);
  await b.close(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' errors' : 'no errors'); process.exit(fails.length ? 1 : 0);
})();
