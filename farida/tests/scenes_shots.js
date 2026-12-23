// The spot-the-difference pictures (game-scenes.js) as she shows them: two windows of 560 px side by side in her light, to look at with eyes.
// Run:  node farida/tests/scenes_shots.js <out folder> [scene ids, or all]
//   scene-<id>.png         the plain picture beside one with ALL its parts changed · the plain one beside three random changes with their rings
//   scene-<id>-values.png  every value of every part, one by one, with its ring and its name
//   scenes-all.png         the plain pictures together, big and as small as they look from across the room
// It prints what drawing one picture costs (the drawing calls alone / until the pixels are there), beside the ~3 ms it may cost.
// scenes_test.js opens the same page through open().
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = process.env.ASSETS || path.join(__dirname, '..', 'app', 'src', 'main', 'assets');

/** a page with her canvas, her tools and the pictures; window.__pic(id, values, ms, px) = one picture as a canvas */
async function open(errs) {
  const html = '<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>body{background:#000;margin:0;overflow:hidden}</style></head><body class="face"><div id="faceBox"><canvas id="face"></canvas></div>'
    + ['shapes.js', 'face.js', 'fx.js', 'moves.js', 'game-scenes.js'].map((f) => '<script src="' + f + '"></script>').join('') + '</body></html>';
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
  await page.route('https://farida.app/**', (r) => { const p = new URL(r.request().url()).pathname.slice(1); if (!p) return r.fulfill({ status: 200, contentType: 'text/html', body: html });
    const f = path.join(ASSETS, p); if (!f.startsWith(ASSETS) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream', body: fs.readFileSync(f) }); });
  await page.goto('https://farida.app/');
  await page.evaluate(() => { Fx.idleOn = false; Fx.stop && Fx.stop();
    const k = FaridaMoves.k, ctx = k.ctx, cv = ctx.canvas; cv.width = 1280; cv.height = 800;
    window.__scene = (id) => FaridaScenes.list.find((s) => s.id === id);
    window.__plain = (s) => Object.fromEntries(s.parts.map((p) => [p.k, p.a]));
    /** exactly what the engine does: her clip, her k.at, then the picture */
    window.__draw = (s, v, ms, px, round) => { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 1280, 800); const h = px / 2; ctx.save(); k.box(0, 0, px, px, px * (round == null ? .15 : round)); ctx.clip(); k.at(h, h, 0, px / 100, () => s.draw(k, v, ms || 0)); ctx.restore(); };
    window.__pic = (id, more, ms, px, round) => { const s = __scene(id), v = Object.assign(__plain(s), more || {}); px = px || 560; __draw(s, v, ms, px, round); const c = document.createElement('canvas'); c.width = c.height = px; c.getContext('2d').drawImage(cv, 0, 0, px, px, 0, 0, px, px); return c; };
    /** a window of hers: her light around it, the picture in it, rings on it */
    window.__win = (g, c, x, y, px, rings) => { g.save(); g.shadowColor = 'rgba(60,242,230,.75)'; g.shadowBlur = px * .06; g.fillStyle = 'rgb(60,242,230)'; const e = px * .012, r = px * .15; const box = (x, y, w, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + w, r); g.arcTo(x + w, y + w, x, y + w, r); g.arcTo(x, y + w, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }; box(x - e, y - e, px + 2 * e, r + e); g.fill(); g.restore(); g.drawImage(c, x, y, px, px);
      for (const a of rings || []) { g.beginPath(); g.arc(x + (a[0] + 50) * px / 100, y + (a[1] + 50) * px / 100, a[2] * px / 100, 0, 7); g.lineWidth = px * .017; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = px * .009; g.strokeStyle = 'rgb(255,60,130)'; g.stroke(); } };
  });
  return { b, page };
}
module.exports = { open, ASSETS };

if (require.main === module) (async () => {
  const out = process.argv[2] || '/tmp/scenes', want = process.argv.slice(3), errs = []; fs.mkdirSync(out, { recursive: true });
  const { b, page } = await open(errs), all = await page.evaluate(() => (window.FaridaScenes ? FaridaScenes.list.map((s) => s.id) : [])), ids = want.length && want[0] !== 'all' ? want : all;
  const save = (file, url) => fs.writeFileSync(path.join(out, file), Buffer.from(url.split(',')[1], 'base64'));
  for (const id of ids) {
    if (!all.includes(id)) { errs.push(id + ': no such scene'); continue; }
    save('scene-' + id + '.png', await page.evaluate((id) => { const s = __scene(id), c = document.createElement('canvas'), g = c.getContext('2d'), px = 560, y = [40, 660], x = [53, 667]; c.width = 1280; c.height = 1270; g.fillStyle = '#000'; g.fillRect(0, 0, 1280, 1270);
      const all = Object.fromEntries(s.parts.map((p) => [p.k, p.b[0]])); let seed = [...id].reduce((h, q) => h * 31 + q.charCodeAt(0) | 0, 7); const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
      const three = s.parts.slice().map((p) => [rnd(), p]).sort((a, b) => a[0] - b[0]).slice(0, 3).map((q) => q[1]), some = Object.fromEntries(three.map((p) => [p.k, p.b[Math.floor(rnd() * p.b.length)]]));
      __win(g, __pic(id), x[0], y[0], px); __win(g, __pic(id, all), x[1], y[0], px); __win(g, __pic(id), x[0], y[1], px); __win(g, __pic(id, some), x[1], y[1], px, three.map((p) => p.at)); return c.toDataURL('image/png'); }, id));
    save('scene-' + id + '-values.png', await page.evaluate((id) => { const s = __scene(id), px = 300, n = 5, cells = s.parts.flatMap((p) => p.b.map((q) => [p, q])), rows = Math.ceil(cells.length / n), c = document.createElement('canvas'), g = c.getContext('2d'), w = px + 14, h = px + 40; c.width = n * w + 14; c.height = rows * h + 14; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
      cells.forEach(([p, q], i) => { const x = 14 + (i % n) * w, y = 14 + Math.floor(i / n) * h; __win(g, __pic(id, { [p.k]: q }), x, y + 22, px, [p.at]); g.fillStyle = '#fff'; g.font = '16px sans-serif'; g.textAlign = 'center'; g.direction = 'ltr'; g.fillText(p.k + ' = ' + q + '  ' + p.name, x + px / 2, y + 10); }); return c.toDataURL('image/png'); }, id));
    const cost = await page.evaluate((id) => { const s = __scene(id), v = __plain(s), k = FaridaMoves.k, c = k.ctx, a = [], f = []; for (let i = 0; i < 60; i++) { c.getImageData(0, 0, 1, 1); const t0 = performance.now(); __draw(s, v, i * 33, 560); const t1 = performance.now(); c.getImageData(0, 0, 1, 1); a.push(t1 - t0); f.push(performance.now() - t0); } const m = (l) => { l = l.slice(10).sort((x, y) => x - y); return [l[l.length >> 1], l[Math.floor(l.length * .95)]].map((x) => x.toFixed(2)).join(' / '); }; return m(a) + ' ms the calls, ' + m(f) + ' ms with the pixels'; }, id);
    console.log(id + ': ' + cost);
  }
  save('scenes-all.png', await page.evaluate((ids) => { const px = 400, n = 4, rows = Math.ceil(ids.length / n), c = document.createElement('canvas'), g = c.getContext('2d'); c.width = n * (px + 20) + 20; c.height = rows * (px + 20) + 20 + 130; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high';
    ids.forEach((id, i) => { const p = __pic(id); __win(g, p, 20 + (i % n) * (px + 20), 20 + Math.floor(i / n) * (px + 20), px); __win(g, p, 20 + i * 130, rows * (px + 20) + 25, 110); }); return c.toDataURL('image/png'); }, ids.filter((x) => all.includes(x))));
  console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no errors'); await b.close(); process.exit(errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
