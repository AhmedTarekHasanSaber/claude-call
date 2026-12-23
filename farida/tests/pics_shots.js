// The single things of Farida's games (game-pics.js) drawn in Chromium, to look at with eyes.
// Run:  node farida/tests/pics_shots.js <out folder>                sheets of 12: on dark, on light, as shadows (pics-N-dark / -light / -shadow.png), and all of them small (pics-all.png)
//       node farida/tests/pics_shots.js <out folder> big cat dog …   one thing each, large: dark | light | its shadow, small beside it (big-<id>.png)
//       node farida/tests/pics_shots.js <out folder> some cat dog …  only these on one sheet, dark over light over shadow (some.png)
//       node farida/tests/pics_shots.js <out folder> life cat dog …  the same thing at six moments of its clock (life-<id>.png)
// It prints what a picture costs (ms) and says when one throws.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = process.env.ASSETS || path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const out = process.argv[2] || '/tmp/pics', how = /^(big|some|life)$/.test(process.argv[3] || '') ? process.argv[3] : '', ids = process.argv.slice(how ? 4 : 3);

/** a page with her canvas and the box of tools, and the things on it (shared with pics_test.js) */
async function open(browser, errs) {
  const files = ['shapes.js', 'face.js', 'fx.js', 'moves.js', 'game-pics.js'], page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const html = '<!doctype html><html dir="rtl"><head><meta charset="utf-8"><link rel="stylesheet" href="style.css"><style>body{background:#000;margin:0;overflow:hidden}</style></head><body class="face"><div id="faceBox"><canvas id="face"></canvas></div>' + files.map((f) => '<script src="' + f + '"></script>').join('') + '</body></html>';
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
  await page.route('https://farida.app/**', (r) => { const p = new URL(r.request().url()).pathname.slice(1); if (!p) return r.fulfill({ status: 200, contentType: 'text/html', body: html });
    const f = path.join(ASSETS, p); if (!f.startsWith(ASSETS) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: p.endsWith('.css') ? 'text/css' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream', body: fs.readFileSync(f) }); });
  await page.goto('https://farida.app/'); await page.evaluate(() => { Fx.idleOn = false; Fx.stop();
    /** one thing on a canvas of its own, px wide (its box fills it) */
    window.one = (id, px, ms) => { const cv = document.getElementById('fx'), c = cv.getContext('2d'), k = FaridaMoves.k; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
      k.at(px / 2, px / 2, 0, px / 100, () => FaridaPics.by[id].draw(k, ms || 0)); const o = document.createElement('canvas'); o.width = o.height = px; o.getContext('2d').drawImage(cv, 0, 0, px, px, 0, 0, px, px); c.clearRect(0, 0, cv.width, cv.height); return o; };
    window.shadow = (o) => { const c = o.getContext('2d'); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#1b2036'; c.fillRect(0, 0, o.width, o.height); c.globalCompositeOperation = 'source-over'; return o; };
    window.BG = { dark: '#0f1730', light: '#fdf1dc', shadow: '#ffe2a0' };
    /** rows of cells { id, px, bg, ms } on one picture, its names under them */
    window.sheet = (rows, name) => { const w = Math.max(...rows.map((r) => r.reduce((s, c) => s + c.px + 4, 4))), h = rows.reduce((s, r) => s + Math.max(...r.map((c) => c.px)) + (name ? 24 : 4), 4), S = document.createElement('canvas'); S.width = w; S.height = h; const c = S.getContext('2d'); c.fillStyle = '#3a3f52'; c.fillRect(0, 0, w, h); let y = 4;
      for (const r of rows) { let x = 4; const rh = Math.max(...r.map((q) => q.px)); for (const q of r) { if (q.id) { c.fillStyle = BG[q.bg]; c.fillRect(x, y, q.px, q.px); const o = one(q.id, q.px, q.ms); c.drawImage(q.bg === 'shadow' ? shadow(o) : o, x, y); if (name) { c.fillStyle = '#fff'; c.font = '16px sans-serif'; c.textAlign = 'center'; const p = FaridaPics.by[q.id]; c.fillText(q.id + '  ' + p.name + (p.shadow ? '  ◐' : ''), x + q.px / 2, y + rh + 17); } } x += q.px + 4; } y += rh + (name ? 24 : 4); }
      return S.toDataURL('image/png').split(',')[1]; }; });
  return page;
}
module.exports = { open };
if (require.main === module) (async () => {
  fs.mkdirSync(out, { recursive: true }); const b = await chromium.launch(), errs = [], page = await open(b, errs);
  const all = await page.evaluate(() => FaridaPics.list.map((p) => p.id)), want = ids.length ? ids.filter((i) => all.includes(i) || (errs.push('no such thing: ' + i), false)) : all;
  const save = async (file, rows, name) => { fs.writeFileSync(path.join(out, file), Buffer.from(await page.evaluate(([r, n]) => sheet(r, n), [rows, !!name]), 'base64')); };
  if (how === 'big') for (const id of want) await save('big-' + id + '.png', [[{ id, px: 560, bg: 'dark' }, { id, px: 560, bg: 'light' }, { id, px: 280, bg: 'shadow' }, { id, px: 110, bg: 'light' }]]);
  else if (how === 'life') for (const id of want) await save('life-' + id + '.png', [[0, 1, 2].map((i) => ({ id, px: 380, bg: 'light', ms: i * 430 })), [3, 4, 5].map((i) => ({ id, px: 380, bg: 'dark', ms: i * 430 + 300 }))]);
  else if (how === 'some') { const px = Math.min(400, Math.floor(1500 / want.length)); await save('some.png', ['dark', 'light', 'shadow'].map((bg) => want.map((id) => ({ id, px, bg }))), true); }
  else { for (let i = 0; i < want.length; i += 12) for (const bg of ['dark', 'light', 'shadow']) { const l = want.slice(i, i + 12), rows = []; for (let j = 0; j < l.length; j += 4) rows.push(l.slice(j, j + 4).map((id) => ({ id, px: 300, bg }))); await save('pics-' + (i / 12 + 1) + '-' + bg + '.png', rows, true); }
    const rows = []; for (let j = 0; j < want.length; j += 11) rows.push(want.slice(j, j + 11).map((id, i) => ({ id, px: 130, bg: (i + j / 11) % 2 ? 'light' : 'dark' }))); await save('pics-all.png', rows); }
  const cost = await page.evaluate((l) => { const cv = document.getElementById('fx'), c = cv.getContext('2d'), k = FaridaMoves.k, r = []; for (const id of l) { const t0 = performance.now(); for (let i = 0; i < 20; i++) { c.clearRect(0, 0, 560, 560); k.at(280, 280, 0, 5.6, () => FaridaPics.by[id].draw(k, i * 50)); c.getImageData(0, 0, 1, 1); } r.push([id, (performance.now() - t0) / 20]); } c.clearRect(0, 0, 1280, 800); return r; }, want);
  cost.sort((x, y) => y[1] - x[1]); console.log(cost.map(([i, m]) => i + ' ' + m.toFixed(1) + ' ms').slice(0, 14).join(' · ')); console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no errors'); await b.close(); process.exit(errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
