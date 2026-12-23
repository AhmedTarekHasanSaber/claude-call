// Farida's moves (moves.js, moves-*.js) drawn one by one in Chromium at her real screen's size, with a pretend clock, so the same picture comes every
// time on any machine: six moments of each move on one sheet (left to right, then down), to look at with eyes, and what each costs per frame.
// Run:  node farida/tests/moves_shots.js <out folder> [names, or a file's name like moves-animals.js, or all]     (one PNG per move, and sheet-N.png = 6 moves together)
// It prints per move: ms per frame (average / worst) beside «rain», the heaviest of her old ones, and says when something is wrong.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = process.env.ASSETS || path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const out = process.argv[2] || '/tmp/moves', want = process.argv.slice(3);
const AT = [.07, .22, .4, .58, .76, .93], BLIND = !!process.env.BLIND;   // BLIND=1: numbers instead of names on the sheets (blind-N.png), for somebody who must say what he sees
let row = 0;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const files = want.filter((w) => /\.js$/.test(w)), parts = files.length ? files.filter((f) => f !== 'moves.js') : fs.readdirSync(ASSETS).filter((f) => /^moves-[a-z]+\.js$/.test(f) && f !== 'moves-say.js').sort();   // (only the file asked for: another one may be half written)
  const html = '<!doctype html><html dir="rtl"><head><meta charset="utf-8"><link rel="stylesheet" href="style.css"><style>body{background:#000;margin:0;overflow:hidden}</style></head><body class="face"><div id="faceBox"><canvas id="face"></canvas></div>'
    + ['shapes.js', 'face.js', 'fx.js', 'moves.js', ...parts].map((f) => '<script src="' + f + '"></script>').join('') + '</body></html>';
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
  await page.route('https://farida.app/**', (r) => { const p = new URL(r.request().url()).pathname.slice(1); if (!p) return r.fulfill({ status: 200, contentType: 'text/html', body: html });
    const f = path.join(ASSETS, p); if (!f.startsWith(ASSETS) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: p.endsWith('.css') ? 'text/css' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream', body: fs.readFileSync(f) }); });
  await page.addInitScript(() => { window.__now = performance.now.bind(performance); window.FaridaDiag = { add: (w, e) => console.error(w + ': ' + (e && e.message ? e.message + ' ' + String(e.stack).split('\n')[1] : e)) }; });
  await page.clock.install({ time: new Date('2026-12-23T12:00:00') });
  await page.goto('https://farida.app/'); await page.clock.runFor(50);
  await page.evaluate(() => { Fx.idleOn = false; Face.mode('idle'); });
  let names = await page.evaluate(() => FaridaMoves.names);
  const byFile = {}; for (const f of ['moves.js', ...parts]) byFile[f] = [...fs.readFileSync(path.join(ASSETS, f), 'utf8').matchAll(/\bM\.add\("([a-z0-9_]+)"/g)].map((m) => m[1]);
  if (want.length && want[0] !== 'all') names = want.flatMap((w) => byFile[w] || [w]);
  // (what a frame of one costs: its own drawing, by the real clock)
  const lines = [], shots = [];
  await page.evaluate(() => { const cv = document.getElementById('fx'), c = cv.getContext('2d'), clear = c.clearRect.bind(c); let t0 = 0; window.__f = []; c.clearRect = function (...a) { t0 = __now(); return clear(...a); };
    const save = window.requestAnimationFrame; window.requestAnimationFrame = function (fn) { if (t0) { window.__f.push(__now() - t0); t0 = 0; } return save.call(window, fn); }; });
  const run = async (n, pics) => {
    await page.evaluate(() => { Fx.stop(); Face.set('neutral'); Face.look(0, 0, 100); }); await page.clock.runFor(900); await page.evaluate(() => { window.__f = []; });
    const ok = await page.evaluate((n) => Fx.play(n, { tool: true }), n); if (!ok) { errs.push(n + ': did not start'); return null; }
    const dur = await page.evaluate((n) => (FaridaMoves.list[n] || { dur: 4200 }).dur, n); let at = 0; const got = [];
    for (const k of AT) { const to = Math.round(dur * k); await page.clock.runFor(to - at); at = to; if (pics) got.push((await page.screenshot({ type: 'png' })).toString('base64')); }
    await page.clock.runFor(dur - at + 120);
    const end = await page.evaluate(() => ({ f: window.__f.slice(1), left: Fx.playing.length, css: document.getElementById('face').style.transform + document.getElementById('face').style.opacity, on: document.getElementById('fx').classList.contains('on') }));
    if (end.left || end.css || end.on) errs.push(n + ': something of it stays after its end (' + [end.left, end.css, end.on].join(' ') + ')');
    const f = end.f.sort((x, y) => x - y); return { n, dur, pics: got, avg: f.reduce((s, x) => s + x, 0) / Math.max(1, f.length), max: f[Math.floor(f.length * .97)] || 0, frames: f.length };
  };
  const base = await run('rain', false);
  const sheet = await b.newPage({ viewport: { width: 1290, height: 560 } });
  const lay = async (file, rows, w) => { const h = Math.round(w * .625); await sheet.setViewportSize({ width: rows[0].cells.length * (w + 6) + 6, height: rows.length * (h + (rows[0].title ? 30 : 6)) + 6 });
    await sheet.setContent('<style>body{margin:0;background:#333;font:16px sans-serif;color:#fff}div.r{padding:3px;white-space:nowrap}img{width:' + w + 'px;height:' + h + 'px;margin:0 3px;display:inline-block;background:#000}</style>' + rows.map((r) => '<div class="r">' + (r.title ? '<div style="height:22px;direction:ltr">' + r.title + '</div>' : '') + r.cells.map((c) => '<img src="data:image/png;base64,' + c + '">').join('') + '</div>').join(''));
    await sheet.waitForFunction(() => [...document.images].every((i) => i.complete)); await sheet.screenshot({ path: path.join(out, file) }); };
  let six = [], n6 = 0;
  for (const n of names) {
    const r = await run(n, true); if (!r) continue;
    if (!BLIND) await lay(n + '.png', [{ cells: r.pics.slice(0, 3) }, { cells: r.pics.slice(3) }], 420);
    six.push({ title: BLIND ? String(++row) : n + '  (' + (await page.evaluate((n) => (FaridaMoves.list[n] || {}).title || '', n)) + ')', cells: r.pics }); if (six.length === (BLIND ? 4 : 6)) { await lay((BLIND ? 'blind-' : 'sheet-') + (++n6) + '.png', six, BLIND ? 320 : 250); six = []; }
    lines.push(n + ': ' + r.dur + ' ms, a frame ' + r.avg.toFixed(2) + ' / ' + r.max.toFixed(2) + ' ms (rain ' + base.avg.toFixed(2) + ' / ' + base.max.toFixed(2) + '), ' + r.frames + ' frames' + (r.avg > Math.max(1.2, base.avg * 2.2) ? '   ← HEAVY' : ''));
  }
  if (six.length) await lay((BLIND ? 'blind-' : 'sheet-') + (++n6) + '.png', six, BLIND ? 320 : 250);
  console.log(lines.join('\n')); console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no errors'); await b.close(); process.exit(errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
