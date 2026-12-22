// Dec 22 «فريدة · اسمها»: her own name model on the tablet. (1) The pure part (namem-core.js): the head's score, its
// padding, the shadow numbers and the heartbeat string. (2) The page: his phone's session (conf.name.rec) puts «قول
// «فريدة»» on her screen with a countdown and a ring (text only), her ears' 2.5 s go to the NAS (POST farida/name, op
// take), a «quiet» answer asks again, nothing wakes her meanwhile (FaridaRec); the model (conf.name.mv) is fetched once,
// scores her bursts in the SHADOW (never a wake without his switch), and the heartbeat carries `nmd`.
// Run: node farida/tests/name_ui.js   (also run by page_ui.js; prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', wasm: 'application/wasm' };
const C = require(path.join(ASSETS, 'namem-core.js'));
const fails = [], check = (ok, what) => { if (!ok) fails.push(what); };

// ---- (1) the pure part
(function pure() {
  // W 2, H 2, 96 inputs each: unit 0 reads the newest embedding's first number, unit 1 the oldest's second
  const W = 2, H = 2, w1 = new Array(W * 96 * H).fill(0);
  w1[(1 * 96 + 0) * H + 0] = 2; w1[(0 * 96 + 1) * H + 1] = 1;
  const h = C.Head({ v: 3, W, H, w1, b1: [0, -1], w2: [1, 2], b2: -1, thr: .6 });
  const e = (a, b) => { const x = new Array(96).fill(0); x[0] = a; x[1] = b; return x; };
  const sig = (z) => 1 / (1 + Math.exp(-z));
  // one embedding: padded with itself → unit0 = 2*1 = 2, unit1 = relu(.5 - 1) = 0 → z = 2 - 1 = 1
  check(Math.abs(h.score([e(1, .5)]) - sig(1)) < 1e-6, 'head: one embedding (padded) ' + h.score([e(1, .5)]));
  // two: newest (3, 0), oldest (0, 4) → unit0 = 6, unit1 = 4 - 1 = 3 → z = 6 + 6 - 1 = 11
  check(Math.abs(h.score([e(0, 4), e(3, 0)]) - sig(11)) < 1e-6, 'head: a window of two');
  check(Math.abs(h.score([e(9, 9), e(0, 4), e(3, 0)]) - sig(11)) < 1e-6, 'head: only the last W count');
  check(C.Head({ W: 2, H: 2, w1: [1, 2] }) === null, 'a wrong model is refused');
  const s = C.Shadow(null, 3);
  for (const x of [.9, .95, .7, .4, .85]) s.label(x, true, .6);
  for (let i = 0; i < 30; i++) s.label(.1 + i / 100, false, .6);
  const st = s.stats();
  check(st.pos === 5 && st.neg === 30 && st.caught === 4 && st.missed === 1 && st.fals === 0, 'shadow counts ' + JSON.stringify(st));
  check(st.pm === .85 && Math.abs(st.nt - .39) < 1e-9, 'shadow median / top other');
  check(s.good(.6), 'clearly good: his median over the line, no false one');
  check(s.beat() === '3/5/30/85/39/4/0/1/0', 'heartbeat nmd ' + s.beat());
  s.label(.65, false, .6);
  check(!s.good(.6) && s.stats().fals === 1, 'one false accept: not good any more');
  check(C.Shadow(s.S, 4).stats().pos === 0, 'a new model version starts its own numbers');
})();

// ---- (2) the page
async function main() {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|404|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  const W = 10, H = 4, w1 = new Array(W * 96 * H).fill(0); w1[((W - 1) * 96) * H] = 8;   // the newest embedding's first number
  const model = { v: 7, at: 7, W, H, w1, b1: [0, 0, 0, 0], w2: [1, 0, 0, 0], b2: -4, thr: .6, rep: { ta: .93, fa_h: 0 } };
  const nas = { posts: [], step: 0, sid: 's1', active: true, conf: { key: '', voice: 'Kore', v: 1, name: { rec: { sid: 's1', i: 0 }, mv: 0 } }, quietOnce: true };
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url());
    const p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      const q = p.slice(4), json = (o, st) => route.fulfill({ status: st || 200, contentType: 'application/json', body: JSON.stringify(o) });
      if (req.method() === 'POST') {
        const body = JSON.parse(req.postData() || '{}'); nas.posts.push({ path: q, op: body.op, i: body.i, len: (body.pcm || '').length });
        if (q !== 'farida/name') return json({ ok: true });
        if (body.op === 'state') return json({ sid: nas.sid, mode: 'tablet', active: nas.active, i: nas.step, n: 3, pos: nas.step, neg: 0,
          step: nas.active ? { i: nas.step, k: 'pos', w: 'فريدة', h: 'من قريب، بصوتك العادي', way: 'near' } : null });
        if (body.op === 'take') {
          if (nas.quietOnce) { nas.quietOnce = false; return json({ ok: false, why: 'quiet', i: body.i }); }
          nas.step++; if (nas.step >= 3) nas.active = false; return json({ ok: true, i: nas.step });
        }
        if (body.op === 'model') return json(model);
        if (body.op === 'negs') return json({ ok: true, n: (body.neg || []).length });
        return json({ error: 'op' }, 400);
      }
      if (q === 'farida/conf.json') return json(nas.conf);
      if (q === 'farida/home.json') return json({ t: Date.now() / 1000, app: 1 });
      return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.route('https://generativelanguage.googleapis.com/**', (r) => r.fulfill({ status: 404, body: '{}' }));
  // her ears faked: «on», 20 ms frames of a tone pushed in real time (no mic in the test). By the clock, not by the timer:
  // a real mic keeps its 50 frames a second however busy the page is, a setInterval on a loaded machine doesn't.
  await page.addInitScript(() => {
    window.__earsFake = () => { const E = window.Ears; if (!E) return; E.state = 'on';
      let k = 0; const t0 = performance.now(); setInterval(() => { const due = Math.floor((performance.now() - t0) / 20);
        while (k < due) { const a = new Float32Array(320); for (let i = 0; i < 320; i++) a[i] = .3 * Math.sin((k * 320 + i) / 6); k++; try { E.push(a, 16000); } catch (e) {} } }, 20); };
  });
  await page.goto('https://farida.app/index.html?noears&day');
  await page.waitForFunction(() => window.Ears && window.FaridaName && window.FaridaNasPost, null, { timeout: 20000 });
  await page.evaluate(() => window.__earsFake());
  // the conf comes in its first ~20 s; ask for it now
  await page.waitForFunction(() => !!document.getElementById('namerec'), null, { timeout: 45000 }).catch(() => {});
  check(await page.$('#namerec'), 'the recording screen never showed');
  check(await page.evaluate(() => window.FaridaRec === true), 'FaridaRec not set while recording');
  await page.waitForFunction(() => /فريدة/.test((document.querySelector('#namerec .nr-say') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => {});
  const say = await page.$eval('#namerec', (e) => e.innerText).catch(() => '');
  check(/قول «فريدة»/.test(say) && /من قريب/.test(say), 'her screen says what to say and how: ' + say.slice(0, 80));
  await page.waitForFunction(() => /[٣٢١]/.test((document.querySelector('#namerec .nr-cd') || {}).textContent || ''), null, { timeout: 15000 }).catch(() => fails.push('no countdown'));
  await page.waitForFunction(() => /مسمعتش/.test((document.querySelector('#namerec .nr-st') || {}).textContent || ''), null, { timeout: 20000 }).catch(() => fails.push('a quiet take was not asked again'));
  for (let i = 0; i < 180 && nas.active; i++) await page.waitForTimeout(500);   // 4 takes of ~7 s each on an idle machine
  const takes = nas.posts.filter((x) => x.op === 'take');
  check(takes.length === 4, 'takes sent: ' + takes.length + ' (1 quiet + 3)');
  check(takes.every((t) => t.len > 80000 && t.len < 120000), 'each take ~2.5 s of pcm16 (base64 ' + takes.map((t) => t.len) + ')');
  check(takes.length === 4 && takes[0].i === 0 && takes[1].i === 0 && takes[2].i === 1 && takes[3].i === 2, 'the steps in order, the quiet one again');
  await page.waitForFunction(() => !document.getElementById('namerec'), null, { timeout: 8000 }).catch(() => fails.push('the screen stayed after the session ended'));
  check(await page.evaluate(() => window.FaridaRec === false), 'FaridaRec still set after the session');
  // the model: the conf says v7, she fetches it once, scores in the shadow, never wakes without his switch
  nas.conf = Object.assign({}, nas.conf, { name: { rec: null, mv: 7 } });
  await page.evaluate(() => { const c = { rec: null, mv: 7 }; FaridaName.conf(c, { namem: false }); });
  await page.waitForFunction(() => FaridaName.head && FaridaName.head.v === 7, null, { timeout: 10000 }).catch(() => fails.push('the model never loaded'));
  const r = await page.evaluate(() => {
    const e = (x) => { const a = new Array(96).fill(0); a[0] = x; return a; };
    const woke1 = FaridaName.emb(1000, 1004, e(1));            // score σ(8-4) ≈ .98 ≥ .6, but his switch is off
    FaridaName.label(990, 1010, true);
    FaridaName.emb(2000, 2004, e(0)); FaridaName.label(1990, 2010, false);   // σ(-4) ≈ .02: «not her» under the line
    FaridaName.tune = { namem: true };
    const woke2 = FaridaName.emb(3000, 3004, e(1));            // with his switch: wakes
    window.FaridaRec = true; const woke3 = FaridaName.emb(4000, 4004, e(1)); window.FaridaRec = false;   // never while recording
    return { woke1, woke2, woke3, beat: FaridaName.beat(), st: FaridaName.stats(), saved: !!localStorage.getItem('nameModel') };
  });
  check(!r.woke1 && r.woke2 && !r.woke3, 'wakes only with his switch, never while recording ' + JSON.stringify([r.woke1, r.woke2, r.woke3]));
  check(r.beat === '7/1/1/98/2/1/0/0/1', 'nmd ' + r.beat);
  check(r.saved, 'the model kept on the tablet');
  check(nas.posts.filter((x) => x.op === 'model').length === 1, 'the model fetched once');
  await b.close();
  const all = fails.concat(errs);
  if (all.length) { console.log(all.join('\n')); process.exit(1); }
  console.log('no errors');
}
main().catch((e) => { console.log('error: ' + e.stack); process.exit(1); });
