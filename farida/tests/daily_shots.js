// Farida's three new shapes of every day (moves-daily.js) drawn in Chromium at her real screen's size, to look at with eyes, and what a frame of them costs.
// Run:  node farida/tests/daily_shots.js <out folder> [what …]     what = tomorrow · shapes · motions · worn · mixes · cost, or the names of some shapes and motions; nothing = all of it
//   daily-tomorrow.png   the three that come tomorrow, ten moments each (DAY=n: of that day), what she says is printed
//   daily-shape-NAME.png   one shape: at rest in four sets of colours, then doing eight things · daily-motion-NAME.png   one motion: three shapes, eight moments
//   daily-worn-N.png   every thing she may wear on every kind of motion · daily-mixes-N.png   mixes by chance (SEED=n: others)
//   cost: ms per frame of today's three in her real loop beside «rain» (the one moves_shots.js compares with), and whether anything stays after their end; then of every motion and every shape
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = process.env.ASSETS || path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), out = process.argv[2] || '/tmp/daily', want = process.argv.slice(3), SEED = +process.env.SEED || 1;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const html = '<!doctype html><html dir="rtl"><head><meta charset="utf-8"><link rel="stylesheet" href="style.css"><style>body{background:#000;margin:0;overflow:hidden}</style></head><body class="face"><div id="faceBox"><canvas id="face"></canvas></div>'
    + ['shapes.js', 'face.js', 'fx.js', 'moves.js'].map((f) => '<script src="' + f + '"></script>').join('') + '<script>window.__lib={};(function(){var a=Fx.add;Fx.add=function(n,d){__lib[n]=d;a(n,d);}})();</script><script src="moves-daily.js"></script></body></html>';
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
  await page.route('https://farida.app/**', (r) => { const p = new URL(r.request().url()).pathname.slice(1); if (!p) return r.fulfill({ status: 200, contentType: 'text/html', body: html });
    const f = path.join(ASSETS, p); if (!f.startsWith(ASSETS) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: p.endsWith('.css') ? 'text/css' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream', body: fs.readFileSync(f) }); });
  await page.addInitScript(() => { window.__now = performance.now.bind(performance); window.FaridaDiag = { add: (w, e) => console.error(w + ': ' + (e && e.message ? e.message + ' ' + String(e.stack).split('\n')[1] : e)) }; });
  await page.clock.install({ time: new Date() }); await page.goto('https://farida.app/'); await page.clock.runFor(50);
  await page.evaluate(() => { Fx.idleOn = false; Face.mode('idle'); Face.set('neutral'); Face.look(0, 0, 20000); }); await page.clock.runFor(1500);
  for (let i = 0; i < 40 && !await page.evaluate(() => { const f = document.getElementById('face'), d = f.width / 1280; return f.getContext('2d').getImageData(450 * d, 240 * d, 1, 1).data[3] > 200; }); i++) await page.clock.runFor(50);   // not in the middle of a blink

  // ---- one moment of a move drawn at once, without waiting for it: black, her own face as the move leaves it, the drawing on top
  await page.evaluate(() => {
    const D = FaridaDaily, fx = document.getElementById('fx'), face = document.getElementById('face'), c = fx.getContext('2d'), SH = Object.keys(D.shapes), MO = Object.keys(D.motions), WE = Object.keys(D.wears), SE = Object.keys(D.sets);
    const run = (def) => { FaridaMoves.add('probe', def.title, def); const L = __lib.probe, o = { name: 'probe' }; L.start(o); return { L, o, dur: def.dur }; };
    const at = (r, t, g, x, y, w) => {
      const h = w * .625, d = fx.width / innerWidth; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, fx.width, fx.height); c.setTransform(d, 0, 0, d, 0, 0); c.save(); try { r.L.draw(r.o, t, t * r.dur); } catch (e) { console.error(r.o.name + ': ' + e.message); } c.restore(); c.setTransform(1, 0, 0, 1, 0, 0);
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#000'; g.fillRect(x, y, w, h); g.translate(x, y); g.scale(w / 1280, w / 1280); const m = face.style.transform.match(/translate\(([-\d.]+)px, ?([-\d.]+)px\) rotate\(([-\d.]+)rad\) scale\(([-\d.]+), ?([-\d.]+)\)/), a = face.style.opacity === '' ? 1 : +face.style.opacity;
      g.save(); g.globalAlpha = a; if (m) { g.translate(640 + +m[1], 376 + +m[2]); g.rotate(+m[3]); g.scale(+m[4], +m[5]); g.translate(-640, -376); } if (a > 0) g.drawImage(face, 0, 0, 1280, 800); g.restore(); g.drawImage(fx, 0, 0, 1280, 800); g.restore();
    };
    /** cells = [{ mix or def, t, say }], n in a row, w wide */
    window.__sheet = (cells, n, w) => { const h = w * .625, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = n * (w + 4) + 4; cv.height = Math.ceil(cells.length / n) * (h + 4) + 4; g.fillStyle = '#3a3a3a'; g.fillRect(0, 0, cv.width, cv.height); let r = null, last = null;
      cells.forEach((q, i) => { const x = 4 + (i % n) * (w + 4), y = 4 + Math.floor(i / n) * (h + 4), id = JSON.stringify(q.mix); if (id !== last) { if (r) r.L.end(r.o); r = run(D.mix(q.mix)); last = id; at(r, .02, g, x, y, w); } at(r, q.t, g, x, y, w); g.fillStyle = '#9ab'; g.font = '12px sans-serif'; g.textAlign = 'left'; g.direction = 'ltr'; g.fillText(q.say || '', x + 5, y + 13); });
      if (r) r.L.end(r.o); c.clearRect(0, 0, fx.width, fx.height); return cv.toDataURL('image/png').split(',')[1]; };
    window.__cost = (m, n) => { const r = run(D.mix(m)), f = [], d = fx.width / innerWidth; for (let i = 0; i < n; i++) { const t0 = __now(); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, innerWidth, innerHeight); c.save(); r.L.draw(r.o, i / n, i / n * r.dur); c.restore(); f.push(__now() - t0); } r.L.end(r.o); c.clearRect(0, 0, innerWidth, innerHeight); return f.slice(1); };
    const row = (mix, n, say) => Array.from({ length: n }, (_, i) => ({ mix, t: .03 + .94 * i / (n - 1), say: i ? '' : say })), mix = (shape, motion, wear, set, odd, seed) => ({ shape, motion, wear, set, odd, seed: seed || 1 });
    let seed = 1; const r = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }, pick = (l) => l[Math.floor(r() * l.length)], name = (m) => [m.shape, m.motion, m.wear || '', m.set, m.odd ? 'odd' : ''].join(' ');
    const TELL = { turn: .36, hop: .66, swap: .25, grow: .4, jelly: .24, roll: .33, rain: .5, juggle: .5, pop: .34, dance: .5, chase: .45, hide: .4, many: .5, swing: .36, fly: .4, sneeze: .47, bump: .31, colours: .36, yoyo: .45, bubble: .5, chute: .69 };   // when a motion shows best what it is
    window.__cells = {
      day: (d) => [0, 1, 2].flatMap((i) => row(D.make(d, i).mix, 10, name(D.make(d, i).mix))),
      shape: (s) => { const f = MO.filter((m) => D.fits(s, m)), k = SH.indexOf(s), l = Array.from({ length: 4 }, (_, i) => ({ mix: mix(s, 'swap', null, SE[(k + i * 3) % SE.length], false), t: .145, say: i ? '' : s })); for (let i = 0; i < 8; i++) { const m = f[(k + Math.floor(i * f.length / 8)) % f.length], w = WE.filter((x) => D.fits(s, m, x)), v = i % 2 && w.length ? w[(k + i) % w.length] : null; l.push({ mix: mix(s, m, v, SE[(k + i) % SE.length], i % 3 === 0 && D.who[s][1].includes('tint')), t: TELL[m] || .5, say: m + ' ' + (v || '') }); } return l; },
      motion: (m) => { const f = SH.filter((s) => D.fits(s, m)), k = MO.indexOf(m) * 5; return [0, 1, 2].flatMap((i) => { const s = f[(k + i * 17) % f.length], w = WE.filter((x) => D.fits(s, m, x)), v = i && w.length ? w[(k + i * 7) % w.length] : null, x = mix(s, m, v, SE[(k + i * 3) % SE.length], i === 2 && D.who[s][1].includes('tint'), i + 1); return row(x, 8, name(x)); }); },
      worn: () => { const l = []; let k = 0; for (const m of MO) for (const w of WE) { const f = SH.filter((s) => D.fits(s, m, w)); if (f.length) { const x = mix(f[(k * 7) % f.length], m, w, SE[k++ % SE.length], false); l.push({ mix: x, t: [.3, .42, .54, .66][k % 4], say: name(x) }); } } return l; },
      mixes: (s, n) => { seed = s * 7919; return Array.from({ length: n }, () => { let x; do x = mix(pick(SH), pick(MO), r() < .6 ? pick(WE) : null, pick(SE), r() < .3, Math.floor(r() * 1e6)); while (!D.fits(x.shape, x.motion, x.wear)); const t = .2 + .62 * r(); return { mix: x, t, say: name(x) + ' ' + t.toFixed(2) }; }); },
    };
    window.__is = { SH, MO };
  });
  const { SH, MO } = await page.evaluate(() => __is), all = !want.length, has = (w) => all || want.includes(w), sheet = async (file, how, args, n, w) => { fs.writeFileSync(path.join(out, 'daily-' + file + '.png'), Buffer.from(await page.evaluate(([how, args, n, w]) => __sheet(__cells[how](...args), n, w), [how, args, n, w]), 'base64')); console.log('daily-' + file + '.png'); };
  const part = async (file, how, args, n, w, per) => { const k = await page.evaluate(([how, args]) => __cells[how](...args).length, [how, args]); for (let i = 0; i * per < k; i++) { fs.writeFileSync(path.join(out, 'daily-' + file + '-' + (i + 1) + '.png'), Buffer.from(await page.evaluate(([how, args, n, w, a, z]) => __sheet(__cells[how](...args).slice(a, z), n, w), [how, args, n, w, i * per, (i + 1) * per]), 'base64')); console.log('daily-' + file + '-' + (i + 1) + '.png'); } };

  if (has('tomorrow')) { const d = process.env.DAY ? +process.env.DAY : (await page.evaluate(() => FaridaDaily.day)) + 1; await sheet('tomorrow', 'day', [d], 5, 380); for (const x of await page.evaluate((d) => [0, 1, 2].map((i) => { const m = FaridaDaily.make(d, i); return [m.name, m.title, m.dur + ' ms', ...m.say, m.words].join('  ·  '); }), d)) console.log('  day ' + d + ', ' + x); }
  for (const s of SH) if (has('shapes') || want.includes(s)) await sheet('shape-' + s, 'shape', [s], 4, 440);
  for (const m of MO) if (has('motions') || want.includes(m)) await sheet('motion-' + m, 'motion', [m], 8, 236);
  if (has('worn')) await part('worn', 'worn', [], 6, 316, 54);
  if (has('mixes')) for (let i = 0; i < 4; i++) await sheet('mixes-' + (i + 1), 'mixes', [SEED * 10 + i, 54], 6, 316);

  // ---- what a frame of one costs: its own drawing, by the real clock. Today's three through her real loop, beside «rain»; then every motion and every shape, 90 moments each
  if (has('cost')) {
    await page.evaluate(() => { const cv = document.getElementById('fx'), c = cv.getContext('2d'), clear = c.clearRect.bind(c); let t0 = 0; window.__f = []; c.clearRect = function (...a) { t0 = __now(); return clear(...a); };
      const save = window.requestAnimationFrame; window.requestAnimationFrame = function (fn) { if (t0) { window.__f.push(__now() - t0); t0 = 0; } return save.call(window, fn); }; });
    const say = [], num = (f) => { f = f.sort((x, y) => x - y); return { mid: f[f.length >> 1] || 0, max: f[Math.floor(f.length * .97)] || 0 }; };   // (the middle one: a busy machine can't spoil it)
    const run = async (n) => { await page.evaluate(() => { Fx.stop(); Face.set('neutral'); Face.look(0, 0, 100); }); await page.clock.runFor(900); await page.evaluate(() => { window.__f = []; }); if (!await page.evaluate((n) => Fx.play(n, { tool: true }), n)) { errs.push(n + ': did not start'); return num([]); }
      await page.clock.runFor((await page.evaluate((n) => (FaridaMoves.list[n] || { dur: 4200 }).dur, n)) + 120); const e = await page.evaluate(() => ({ f: window.__f.slice(1), left: Fx.playing.length, css: document.getElementById('face').style.transform + document.getElementById('face').style.opacity, on: document.getElementById('fx').classList.contains('on') }));
      if (e.left || e.css || e.on) errs.push(n + ': something of it stays after its end (' + [e.left, e.css, e.on].join(' ') + ')'); return num(e.f); };
    const base = await run('rain'), line = (id, r) => say.push(id + ' ' + r.mid.toFixed(2) + ' / ' + r.max.toFixed(2) + (r.mid > 1 ? '   ← HEAVY' : '')), one = async (id, mix) => line(id, num(await page.evaluate((m) => __cost(m, 90), mix)));
    for (const n of await page.evaluate(() => FaridaDaily.names)) line('today ' + n, await run(n)); for (const m of MO) await one(m, { shape: m === 'juggle' || m === 'pop' ? 'cupcake' : 'butterfly', motion: m, wear: null, set: 'pink', seed: 3 }); for (const s of SH) await one(s, { shape: s, motion: 'swap', wear: 'crown', set: 'violet', odd: true, seed: 3 });
    console.log('ms a frame, the middle one / the worst (rain ' + base.mid.toFixed(2) + ' / ' + base.max.toFixed(2) + '):\n  ' + say.join('\n  '));
  }
  console.log(errs.length ? 'ERRORS:\n' + [...new Set(errs)].join('\n') : 'no errors'); await b.close(); process.exit(errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
