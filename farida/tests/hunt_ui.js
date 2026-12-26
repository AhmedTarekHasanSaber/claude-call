// build 109: «هاتيلي حاجة لونها …» on the real page: her camera's own small picture (senses.js) reaches the game, a thing of the colour drawn into her video is seen, its splash stands in both her
// eyes and the three dots count. Screenshots: SHOT=<dir>. Run: node farida/tests/hunt_ui.js (prints «no errors»)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEB = path.join(__dirname, '..', '..', 'web', 'app'), SHOT = process.env.SHOT || '';
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const fails = [], ok = (c, m) => { if (!c) fails.push(m); };
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] }), ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Cairo', permissions: ['camera', 'microphone'] }), page = await ctx.newPage();
  page.on('pageerror', (e) => fails.push('pageerror: ' + e.message));
  await page.route('https://farida.app/**', (r) => { const p = decodeURIComponent(new URL(r.request().url()).pathname).slice(1) || 'index.html', base = p.startsWith('voice/') ? WEB : A, f = path.join(base, p.replace(/^voice\//, '')); if (p === 'nas/farida/home.json') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ t: Date.now() / 1000, app: 108 }) }); if (p === 'nas/farida/conf.json') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"key":"k","voice":"Kore","lang":"ar","v":1,"acts":[]}' }); if (p.startsWith('nas/') || !f.startsWith(base) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '{}' }); r.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) }); });
  // the camera: a canvas of ours, a wall and what is held up
  await page.addInitScript(() => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; const x = c.getContext('2d'); window.HOLD = null; const paint = () => { x.fillStyle = 'rgb(178,172,164)'; x.fillRect(0, 0, 640, 480); x.fillStyle = 'rgb(214,168,142)'; x.beginPath(); x.arc(320, 160, 80, 0, 7); x.fill(); if (window.HOLD) { x.fillStyle = window.HOLD; x.fillRect(120, 260, 170, 150); } }; paint(); setInterval(paint, 80);
    navigator.mediaDevices.getUserMedia = async () => c.captureStream(12); });
  await page.goto('https://farida.app/index.html?day&nomic'); await page.waitForTimeout(4000);
  ok(await page.evaluate(() => !!(Senses.rgb && Date.now() - Senses.rgbAt < 2500 && Senses.rgb.length === 64 * 48 * 4)), 'her small picture is there: ' + await page.evaluate(() => Senses.cam + ' ' + (Senses.rgb || []).length));
  await page.evaluate(() => { let on = 0, over = 0; window.told = []; const later = () => { on = Date.now() + 300; over = Date.now() + 1200; }; FaridaGames.talk = { tell: (l) => { told.push(l); later(); return true; }, live: () => null, open: () => true, doubt: () => false, onAt: (f) => (on > f && on <= Date.now() ? on : 0), overAt: (f) => (over > f && over <= Date.now() ? over : 0), quiet: () => 0 }; FaridaPals.friend = () => ({ name: 'هنا', g: 1, many: false }); window.later = later; });
  const line = await page.evaluate(() => { Face.mode('attentive'); const r = FaridaGames.hear('نلعب لعبة الألوان', {}); later(); return r && (r.say || r.line); }); ok(/لونها/.test(line || ''), 'it begins: ' + line);
  const RGB = { red: 'rgb(205,40,45)', yellow: 'rgb(245,205,50)', green: 'rgb(60,160,70)', blue: 'rgb(35,90,200)', pink: 'rgb(235,100,165)' };
  for (let i = 0; i < 3; i++) {
    await page.waitForTimeout(2200); const c = await page.evaluate(() => FaridaGames.state && FaridaGames.state.q.c); if (SHOT) await page.screenshot({ path: path.join(SHOT, 'hunt-' + i + '-' + c + '.png') });
    await page.evaluate((v) => { window.HOLD = v; }, RGB[c]); let r = 0; for (let k = 0; k < 30 && r <= i; k++) { await page.waitForTimeout(150); r = await page.evaluate(() => FaridaGames.S.right); } ok(r === i + 1, c + ': seen (' + r + ') ' + await page.evaluate(() => JSON.stringify([told, Senses.lum]))); await page.waitForTimeout(250); if (SHOT && !i) await page.screenshot({ path: path.join(SHOT, 'hunt-seen.png') });
    await page.evaluate(() => { window.HOLD = null; }); await page.waitForTimeout(2400);
  }
  ok(await page.evaluate(() => FaridaGames.state && FaridaGames.state.ask && told.length === 3), 'three, then «another?»: ' + await page.evaluate(() => told.join(' / ')));
  const ms = await page.evaluate(() => { const t = performance.now(); for (let i = 0; i < 200; i++) FaridaHunt.patch(Senses.rgb, 'red'); return (performance.now() - t) / 200; }); ok(ms < 1, 'one look costs ' + ms.toFixed(2) + ' ms'); if (process.env.VERBOSE) console.log('a look: ' + ms.toFixed(3) + ' ms');
  await page.evaluate(() => FaridaGames.end('t')); await page.waitForTimeout(900); ok(await page.evaluate(() => !document.body.classList.contains('gaming')), 'her own eyes after it');
  await b.close(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' errors' : 'no errors'); process.exit(fails.length ? 1 : 0);
})();
