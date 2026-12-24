// The sounds of Farida's moves, checked by eyes: each cue («1500 kiss 1.1») is a moment at which a sound begins, so the picture at that moment must show what makes it.
//   node farida/tests/sfx_shots.js check <cues.txt>                       only the rules (names, sounds, times, not too many at once): a second
//   node farida/tests/sfx_shots.js <out folder> <cues.txt> [names…]       and a sheet per move: the picture at each cue, and 120 ms after it (PART=moves-heart.js: only that file's moves are loaded, faster)
//   node farida/tests/sfx_shots.js <out folder> film <name> [every ms]    the whole move, a picture every so many ms (default 200), to find the moments
// A line of cues.txt:   name: ms[-till] sound [loudness] [speed]; …       (till: the sound goes on till then: a LOOP, or a long one cut there)
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const [a, b0, ...rest] = process.argv.slice(2), film = b0 === 'film', check = a === 'check';
const W = {}; new Function('window', fs.readFileSync(path.join(ASSETS, 'sfx', 'book.js'), 'utf8'))(W); const BOOK = W.FaridaSfxBook;
const DUR = {}; for (const f of fs.readdirSync(ASSETS).filter((f) => /^moves(-[a-z]+)?\.js$/.test(f))) for (const m of fs.readFileSync(path.join(ASSETS, f), 'utf8').matchAll(/\bM\.add\("([a-z0-9_]+)",\s*"([^"]*)",\s*\{\s*dur:\s*(\d+)/g)) DUR[m[1]] = +m[3];
for (const m of fs.readFileSync(path.join(ASSETS, 'fx.js'), 'utf8').matchAll(/^\s{4}([a-z_]+): \{ dur: (\d+)/gm)) DUR[m[1]] = +m[2];
function read(line) {
  const i = line.indexOf(':'), name = line.slice(0, i).trim(), cues = line.slice(i + 1).split(';').map((x) => x.trim()).filter(Boolean).map((x) => {
    const m = /^(\d+)(?:-(\d+))? ([a-z0-9]+)(?: (\d*\.?\d+))?(?: (\d*\.?\d+))?$/.exec(x); if (!m) throw new Error(name + ': «' + x + '» is not «ms[-till] sound [loudness] [speed]»'); return { ms: +m[1], to: m[2] ? +m[2] : 0, id: m[3], vol: m[4] ? +m[4] : 1, rate: m[5] ? +m[5] : 1, text: x }; });
  return { name, cues };
}
function rules({ name, cues }) {
  const bad = [], dur = DUR[name]; if (!dur) return ['no move of this name'];
  const s = cues.map((c) => { const l = BOOK[c.id]; if (!l) { bad.push(c.id + ': no such sound'); return null; } const loop = l[0].length > 2, long = Math.max(...l.map((e) => e[1])) / c.rate;
    if (loop && !c.to) bad.push(c.text + ': it goes round and round, say till when'); if (c.to && !loop && c.to - c.ms > long + 60) bad.push(c.text + ': it is only ' + Math.round(long) + ' ms long');
    const end = c.to || c.ms + long; if (c.ms > dur - 150) bad.push(c.text + ': the move is over at ' + dur); if (end > dur + 900 && !/ding|tada|twinkle|magic|gong|bell|harp|chimes|glock|fanfare|cymbal|thunder|xylo/.test(c.id)) bad.push(c.text + ': goes on ' + Math.round(end - dur) + ' ms after the move');
    if (c.vol > 1.2 || c.vol < .1) bad.push(c.text + ': loudness .1 to 1.2'); if (c.rate < .5 || c.rate > 2) bad.push(c.text + ': speed .5 to 2'); return { ...c, end, body: c.ms + Math.min(end - c.ms, 700) }; }).filter(Boolean);
  if (!cues.length) bad.push('no sound at all'); if (cues.length > 12) bad.push(cues.length + ' sounds are too many');
  for (const c of s) { const at = s.filter((q) => q.ms <= c.ms && c.ms < (q.to || q.body)); if (at.length > 4) bad.push('at ' + c.ms + ' ms ' + at.length + ' sounds at once: ' + at.map((q) => q.id).join(' ')); const sum = at.reduce((n, q) => n + q.vol * q.vol, 0); if (sum > 2.2) bad.push('at ' + c.ms + ' ms too loud together'); }
  return bad;
}
(async () => {
  const lines = film ? [] : fs.readFileSync(b0, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && l[0] !== '#').map(read); let wrong = 0;
  for (const l of lines) for (const w of rules(l)) { wrong++; console.log(l.name + ': ' + w); }
  if (process.env.PART && !film) { const have = new Set(lines.map((l) => l.name)), all = [...fs.readFileSync(path.join(ASSETS, process.env.PART), 'utf8').matchAll(process.env.PART === 'fx.js' ? /^\s{4}([a-z_]+): \{ dur: \d+/gm : /\bM\.add\("([a-z0-9_]+)"/g)].map((m) => m[1]); for (const n of all) if (!have.has(n)) { wrong++; console.log(n + ': has no line'); } }
  if (check) { console.log(wrong ? wrong + ' to mend' : 'no errors (' + lines.length + ' moves, ' + lines.reduce((n, l) => n + l.cues.length, 0) + ' sounds)'); process.exit(wrong ? 1 : 0); }
  const { chromium } = require('playwright'); fs.mkdirSync(a, { recursive: true });
  const parts = process.env.PART ? [process.env.PART].filter((f) => f !== 'moves.js' && f !== 'fx.js') : fs.readdirSync(ASSETS).filter((f) => /^moves-[a-z]+\.js$/.test(f) && f !== 'moves-say.js').sort();
  const html = '<!doctype html><html dir="rtl"><head><meta charset="utf-8"><link rel="stylesheet" href="style.css"><style>body{background:#000;margin:0;overflow:hidden}</style></head><body class="face"><div id="faceBox"><canvas id="face"></canvas></div>' + ['shapes.js', 'face.js', 'fx.js', 'moves.js', ...parts].map((f) => '<script src="' + f + '"></script>').join('') + '</body></html>';
  const br = await chromium.launch(), page = await br.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.route('https://farida.app/**', (r) => { const p = new URL(r.request().url()).pathname.slice(1); if (!p) return r.fulfill({ status: 200, contentType: 'text/html', body: html }); const f = path.join(ASSETS, p); if (!f.startsWith(ASSETS) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' }); r.fulfill({ status: 200, contentType: p.endsWith('.css') ? 'text/css' : p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream', body: fs.readFileSync(f) }); });
  await page.addInitScript(() => { window.FaridaDiag = { add: (w, e) => console.error(w, e) }; }); await page.clock.install({ time: new Date('2026-12-23T12:00:00') }); await page.goto('https://farida.app/'); await page.clock.pauseAt(new Date('2026-12-23T12:01:00')); await page.clock.runFor(50); await page.evaluate(() => { Fx.idleOn = false; Face.mode('idle'); });   // (paused: a picture takes time, and her clock must not go on meanwhile)
  const sheet = await br.newPage({ viewport: { width: 1290, height: 560 } });
  const lay = async (file, cells) => { const w = 316, h = 198, n = 4; await sheet.setViewportSize({ width: n * (w + 6) + 6, height: Math.ceil(cells.length / n) * (h + 28) + 8 }); await sheet.setContent('<style>body{margin:3px;background:#333;font:13px sans-serif;color:#fff;direction:ltr}div{display:inline-block;margin:0 3px;width:' + w + 'px}img{width:' + w + 'px;height:' + h + 'px;display:block}p{margin:2px 0;height:20px;overflow:hidden}</style>' + cells.map((c) => '<div><p>' + c.t + '</p><img src="data:image/png;base64,' + c.p + '"></div>').join('')); await sheet.waitForFunction(() => [...document.images].every((i) => i.complete)); await sheet.screenshot({ path: path.join(a, file) }); };
  const run = async (name, at) => { await page.evaluate(() => { Fx.stop(); Face.set('neutral'); Face.look(0, 0, 100); }); await page.clock.runFor(900); if (!(await page.evaluate((n) => Fx.play(n, { tool: true }), name))) { errs.push(name + ' did not start'); return []; } let t = 0; const out = []; for (const m of at) { await page.clock.runFor(m.ms - t); t = m.ms; out.push({ t: m.t, p: (await page.screenshot({ type: 'png' })).toString('base64') }); } return out; };
  if (film) { const name = rest[0], step = +(rest[1] || 200), at = []; for (let m = step; m < DUR[name]; m += step) at.push({ ms: m, t: m + ' ms' }); await lay(name + '-film.png', await run(name, at)); console.log(path.join(a, name + '-film.png')); }
  else for (const l of lines) { if (rest.length && !rest.includes(l.name)) continue; const q = []; for (const c of [...l.cues].sort((x, y) => x.ms - y.ms)) for (const d of [0, 120]) q.push({ ms: Math.max(1, c.ms + d), t: d ? '… ' + (c.ms + d) + ' ms' : '▶ ' + c.text }); q.sort((x, y) => x.ms - y.ms); await lay(l.name + '.png', await run(l.name, q)); console.log(path.join(a, l.name + '.png')); }
  console.log(errs.length ? 'ERRORS ' + errs.join(' · ') : wrong ? wrong + ' to mend' : 'no errors'); await br.close(); process.exit(errs.length || wrong ? 1 : 0);
})().catch((e) => { console.error(e.message || e); process.exit(1); });
