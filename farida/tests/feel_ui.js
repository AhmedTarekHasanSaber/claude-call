// build 108: «خمّن وشي» on the real page: each face is held on her own eyes for as long as she waits (another expression asked for in between changes nothing), they all look different from each
// other, a finger on her doesn't count as waking her, and her own face comes back after it. Screenshots: SHOT=<dir>. Run: node farida/tests/feel_ui.js (prints «no errors»)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const A = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEB = path.join(__dirname, '..', '..', 'web', 'app'), SHOT = process.env.SHOT || '';
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const fails = [], ok = (c, m) => { if (!c) fails.push(m); };
(async () => {
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Cairo' }), page = await ctx.newPage();
  page.on('pageerror', (e) => fails.push('pageerror: ' + e.message));
  await page.route('https://farida.app/**', (r) => { const p = decodeURIComponent(new URL(r.request().url()).pathname).slice(1) || 'index.html', base = p.startsWith('voice/') ? WEB : A, f = path.join(base, p.replace(/^voice\//, '')); if (p === 'nas/farida/home.json') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ t: Date.now() / 1000, app: 108 }) }); if (p === 'nas/farida/conf.json') return r.fulfill({ status: 200, contentType: 'application/json', body: '{"key":"k","voice":"Kore","lang":"ar","v":1,"acts":[]}' }); if (p.startsWith('nas/') || !f.startsWith(base) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '{}' }); r.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) }); });
  await page.goto('https://farida.app/index.html?nofx&day&nomic'); await page.waitForTimeout(1500);
  await page.evaluate(() => { FaridaGames.talk = { tell: () => true, live: () => null, open: () => true, doubt: () => false, onAt: () => 0, overAt: () => 0, quiet: () => 0 }; FaridaPals.friend = () => ({ name: 'هنا', g: 1, many: false }); FaridaGames.reset(); FaridaGames.seed(108); window.say = (t) => { const r = FaridaGames.hear(t, {}); return r && (r.say || r.line); }; });
  const line = await page.evaluate(() => { Face.mode('attentive'); return say('نلعب خمن وشي'); }); ok(/بإيه/.test(line), 'it begins: ' + line);
  const small = () => page.evaluate(() => { const c = document.getElementById('face'), o = document.createElement('canvas'); o.width = 64; o.height = 40; const x = o.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 64, 40); x.drawImage(c, 0, 0, 64, 40); return [...x.getImageData(0, 0, 64, 40).data].filter((_, i) => i % 4 !== 3); });
  const pics = [];
  for (let i = 0; i < 9; i++) {
    const want = await page.evaluate((i) => { const s = FaridaGames.state; s.q = { f: i }; s.cue = null; FaridaGames.draw(); return Face.worn; }, i); await page.waitForTimeout(700);
    const e = await page.evaluate(() => { Face.set('happy', 400); Face.mode('speaking'); Face.set('curious', 300); Face.pose({ w: .2 }, 300); Face.mode('attentive'); Face.someone(true); return [Face.expression, Face.drowsy]; }); await page.waitForTimeout(600);
    const f = await page.evaluate(() => [Face.expression, Face.worn, document.querySelector('#gamebar b') && document.querySelector('#gamebar b').textContent]); ok(want && e[0] === want && !e[1] && f[0] === want && f[1] === want, 'the face stays: ' + JSON.stringify([want, e, f])); ok(f[2] === 'خمّن وشي', 'the name of the game: ' + f[2]);
    pics.push([want, await small()]); if (SHOT) await page.screenshot({ path: path.join(SHOT, 'feel-' + i + '-' + want + '.png') });
  }
  for (let i = 0; i < 9; i++) for (let k = i + 1; k < 9; k++) { const d = pics[i][1].reduce((s, v, j) => s + Math.abs(v - pics[k][1][j]), 0) / pics[i][1].length; if (process.env.VERBOSE) console.log(pics[i][0], pics[k][0], d.toFixed(2)); ok(d > 1.2, pics[i][0] + ' and ' + pics[k][0] + ' look the same: ' + d.toFixed(2)); }
  await page.evaluate(() => { FaridaGames.end('t'); }); await page.waitForTimeout(500); ok(await page.evaluate(() => !Face.worn && Face.expression !== 'love'), 'her own face after it'); await page.evaluate(() => Face.set('happy', 500)); ok(await page.evaluate(() => Face.expression === 'happy'), '… and it moves again');
  ok(await page.evaluate(() => { say('نلعب خمن وشي'); const a = Face.worn; Face.mode('asleep'); const r = a && !Face.worn && Face.expression === 'sleepy' && Face.dozing; FaridaGames.draw(); return r && !Face.worn; }), 'falling asleep takes it off, and the game puts none on her then');
  await b.close(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' errors' : 'no errors'); process.exit(fails.length ? 1 : 0);
})();
