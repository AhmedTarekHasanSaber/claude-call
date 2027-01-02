// Build 76 (Dec 23): the models' own line. Her page stood still at every look at a face or a hand (two stops of more than 0.1 s
// every second on the tablet, up to 1.4 s), and her ears, her answers and her voice wait in that same page. Now her worker asks
// Android's runtime over a message port of its own (Onnx.java line, faces-worker.js lineOrt) and the camera's frames are handed
// over as pictures. Java's side is faked here with the same words on the port, the models run by onnxruntime-web behind it.
// Run: node farida/tests/line_ui.js   (also run by page_ui.js; prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app'), PICS = path.join(__dirname, 'faces');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', jpg: 'image/jpeg' };
const fails = []; let n = 0; const check = (ok, what) => { n++; if (!ok) fails.push(what); };

/** Java's side, in the page: the bridge the page asks (standing still, builds 14-75) and the line. LINE: ok | broken (no runtime) | slow (each
 *  answer 250 ms of a busy page for the bridge, 250 ms of nothing for the line: what the tablet's models take; the stand-in's own work is
 *  in the page too, so only longer stops count) */
function java(LINE) {
  const S = {}; let web = null; window.__nat = [];
  const b64f = (a) => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const f32 = (b) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Float32Array(u.buffer); };
  async function ortWeb() {
    if (web) return web; const keep = window.ort;
    await new Promise((ok, no) => { const sc = document.createElement('script'); sc.src = 'vendor/ort.wasm.min.js'; sc.onload = ok; sc.onerror = no; document.head.appendChild(sc); });
    web = window.ort; window.ort = keep; web.env.wasm.numThreads = 1; web.env.wasm.wasmPaths = location.origin + '/vendor/'; return web;
  }
  const X = window.__onnx = { loads: [], runs: 0, asked: 0 }, busy = (ms) => { const t = performance.now(); while (performance.now() - t < ms); };
  const load = async (name) => { const o = await ortWeb(); if (!S[name]) S[name] = await o.InferenceSession.create(new Uint8Array(await (await fetch('vendor/' + name)).arrayBuffer())); X.loads.push(name); };
  // build 92: every worker of hers can go silent (mute), or lose one question (drop)
  const W0 = window.Worker; window.__w = []; window.Worker = class extends W0 { constructor(u, o) { super(u, o); if (/faces-worker/.test(u)) window.__w.push(this); } postMessage(m, t) { if (this.mute || (this.drop && this.drop === (m && m.op))) { this.drop = 0; window.__lost = (window.__lost || 0) + 1; return; } return super.postMessage(m, t); } };
  window.FaridaNative = {
    version: () => 76, cams: () => {}, update: () => {}, owner: () => false, brightness: () => {}, log: () => {}, audioMode: () => {},
    nasPost: (id, p, json) => { fetch('nas/' + p, { method: p === 'farida/people' ? 'PUT' : 'POST', body: json }).then(async (r) => window.__nasCb(id, r.status, await r.text())); },
    onnxLoad: async (name) => { await load(name); return JSON.stringify({ inputs: S[name].inputNames, outputs: S[name].outputNames }); },
    onnxRun: async (name, feeds) => { const f = JSON.parse(feeds), inp = {}; for (const k in f) inp[k] = new web.Tensor('float32', f32(f[k].b64), f[k].dims); if (LINE === 'slow') busy(250);
      const r = await S[name].run(inp), out = {}; for (const k in r) out[k] = { dims: r[k].dims, b64: b64f(r[k].data) }; X.runs++; return JSON.stringify(out); },
    modelsLine: () => {
      const ch = new MessageChannel(), p = ch.port1; X.line = []; X.asked++;
      p.onmessage = async (e) => {
        const h = String(e.data).split('\n'); let o; X.line.push(h[1] + ' ' + h[2] + (h[5] ? ' ' + h[5] : ''));
        try {
          if (LINE === 'broken' || window.__dead) throw new Error('no runtime');
          if (h[1] === 'load') { if (window.__nomem && /^room-/.test(h[2])) throw new Error('err: memory 120'); await load(h[2]); o = 'ok'; }
          else if (h[1] === 'free') { delete S[h[2]]; o = 'ok'; }
          else {
            const s = atob(h[6]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
            const d = h[5] === 'f32' ? new Float32Array(u.buffer) : Float32Array.from(u, (x) => h[5] === 'u8n' ? x / 255 : x);
            const r = await S[h[2]].run({ [h[3]]: new web.Tensor('float32', d, h[4].split(',').map(Number)) }); X.runs++; if (LINE === 'slow') await new Promise((k) => setTimeout(k, 250));
            o = 'ok' + Object.keys(r).map((k) => '\n' + k + ';' + r[k].dims.join(',') + ';' + b64f(r[k].data)).join('');
          }
        } catch (x) { o = 'err\n' + x.message; }
        p.postMessage(h[0] + '\n' + o);
      };
      window.postMessage('farida-models', '*', [ch.port2]);
    },
  };
}
async function open(b, line, query) {
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.addInitScript(() => { const o = Storage.prototype.setItem; window.__wrote = []; Storage.prototype.setItem = function (k, v) { if (k === 'facesPics') __wrote.push([window.Faces && Faces.S && Faces.S.pics, v]); return o.call(this, k, v); }; });   // (what was written, and where the check was then: on a busy machine it is over before the row looks)
  await page.addInitScript(java, line); await page.addInitScript(require('./fake_live.js'));
  const js = (route, o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), p = decodeURIComponent(new URL(req.url()).pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      const q = p.slice(4); if (req.method() !== 'GET') return js(route, { ok: true });
      if (q === 'farida/people' || q === 'farida/out') return js(route, []); if (q === 'farida/conf.json') return js(route, { key: '', voice: 'Kore', lang: 'ar', call: '', v: 1 });
      if (q === 'farida/home.json') return js(route, { t: Date.now() / 1000, app: 1 }); return route.fulfill({ status: 404, body: '{}' });
    }
    const [base, f] = p.startsWith('voice/') ? [WEBAPP, p.slice(6)] : p.startsWith('testpics/') ? [PICS, p.slice(9)] : [ASSETS, p], full = path.join(base, f);
    if (!full.startsWith(base) || !fs.existsSync(full)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(full) });
  });
  await page.goto('https://farida.app/index.html?noears&day' + (query || '')); return { page, errs };
}
const on = (page, ms) => page.waitForFunction(() => window.Faces && (Faces.state === 'on' || /^no|off/.test(Faces.state)), null, { timeout: ms || 90000 }).catch(() => {});

/** the pictures agreed on. Chrome's own pretend camera never stands still: on a busy machine the two pictures she compares are two different moments of it, and their light differs; compared
 *  again then, three times at most (a pair that truly differs says «no» each time) */
const picked = async (page, ms) => { for (let n = 0; n < 4; n++) { await page.waitForFunction(() => /^(yes|no)$/.test(Faces.S.pics) && (Faces.S.grab.diff || Faces.S.pics === 'yes') && Faces.S.checks > 0, null, { timeout: ms }).catch(() => {});
  if (n === 3 || !await page.evaluate(() => Faces.S.pics === 'no' && !!Faces.S.grab.diff && (Faces.S.grab.diff = '', Faces.S.pics = 'now', true))) return; } };
const parts = {
  /** the same faces and the same sounds of her name as before, nothing of it in the page; the camera's frames handed over as pictures */
  async line(b) {
    const { page, errs } = await open(b, 'ok'); await on(page);
    const r = await page.evaluate(async () => {
      const img = (f) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'testpics/' + f; });
      const a = await Faces.look(await img('p1-a.jpg')), b2 = await Faces.look(await img('p1-b.jpg')), g = await Faces.look(await img('group.jpg'));
      const e = await FacesSpot(new Float32Array(1280 * 12), true);
      return { st: Faces.state, ort: Faces.S.ort, page: Faces.status().page, inPage: !!Faces.S.inPage, models: !!window.FacesModels, n: [a.faces.length, b2.faces.length, g.faces.length], same: a.faces[0] && b2.faces[0] ? FacesCore.cosine(a.faces[0].emb, b2.faces[0].emb) : 0,
        spot: e.length + '/' + e.filter(Boolean).length + '/' + (e.filter(Boolean)[0] || []).length, loads: window.__onnx.loads.slice(0, 2).join(), kinds: Array.from(new Set(window.__onnx.line.filter((x) => /^run/.test(x)))).sort().join(), guard: localStorage.getItem('ortTry') };
    });
    check(r.st === 'on' && r.ort === 'line' && r.page === 0 && !r.inPage && !r.models && r.n.join() === '1,1,4' && r.same >= .363 && r.loads === 'yunet.onnx,sface.onnx' && !r.guard, 'the models over their own line: the same faces, none of it in the page: ' + JSON.stringify(r));
    check(r.spot === '12/3/96' && /run oww-emb.onnx f32/.test(r.kinds) && /run yunet.onnx u8(,|$)/.test(r.kinds) && /run sface.onnx u8(,|$)/.test(r.kinds), "her name's sounds too: " + r.spot + ' ' + r.kinds);
    await page.waitForFunction(() => __wrote.length > 0, null, { timeout: 30000 }).catch(() => {}); const guard = await page.evaluate(() => __wrote); check(/^(wait|now|checking)$/.test((guard[0] || [])[0]) && /"n":1/.test((guard[0] || [])[1] || ''), 'the check of the pictures is written down first: ' + JSON.stringify(guard));
    await picked(page, 30000); await page.waitForFunction(() => Faces.S.pics === 'yes' && Faces.S.grab.pic[0] > 0, null, { timeout: 30000 }).catch(() => {});
    const c0 = await page.evaluate(() => Faces.S.checks); await page.waitForTimeout(2500);
    check(await page.evaluate(() => localStorage.getItem('facesPics') === null), 'and rubbed out once it came back');
    const q = await page.evaluate(() => ({ pics: Faces.S.pics, grab: Faces.S.grab, checks: Faces.S.checks, err: Faces.S.err, errs: Faces.S.checkErrs || 0 }));
    check(q.pics === 'yes' && q.checks > c0 && q.grab.pic[0] > 1 && q.grab.got[0] > 1 && !q.err && !q.errs, 'frames go as pictures, and the looks go on: ' + JSON.stringify(q) + ' from ' + c0);
    // a look she keeps still goes to the NAS with its picture (his «الصور مش بتظهر»: two functions with one name had hidden each other here, names_test.js caught it)
    const pic = await page.evaluate(async () => { const keep = Talk.nasPost; let got = null; Talk.nasPost = (p, x) => { got = [p, typeof x.img, String(x.img || '').slice(0, 4), String(x.img || '').length]; return Promise.resolve({ ok: true }); };
      const e = Array.from({ length: 128 }, (x, i) => Math.sin(i * 1.7)); Faces.lookPics({ id: 'p-test', emb: [e] }, 1, { box: { x: 100, y: 80, w: 120, h: 120 } }); await new Promise((k) => setTimeout(k, 400)); Talk.nasPost = keep; return got; });
    check(pic && pic[0] === 'farida/pic' && pic[1] === 'string' && pic[2] === '/9j/' && pic[3] > 400 && pic[3] <= 30000, "a person's look goes with its picture: " + JSON.stringify(pic));
    // a hand's look goes the same way
    await page.waitForFunction(() => Faces.S.hand.ready, null, { timeout: 40000 }).catch(() => {});
    const h = await page.evaluate(async () => { const r = await Faces.handsOnce(); return { why: r && r.why, off: Faces.S.hand.off, page: !!window.HandsCore && !window.FacesModels, line: window.__onnx.line.some((x) => /run hand-palm.onnx u8n/.test(x)) }; });
    check(h.why && !h.off && h.page && h.line, 'and his hands: ' + JSON.stringify(h));
    // build 97: the map of her room goes the same way, loaded for a game and given back after it; with no memory to spare it says so, and her other models don't notice
    const m = await page.evaluate(async () => { const X = window.__onnx, a = await Faces.room(), b = await Faces.room(); await Faces.roomFree(); const l = X.line.filter((x) => /room-/.test(x)).join('|'), c = await Faces.room(); await Faces.roomFree(); window.__nomem = true; let why = ''; try { await Faces.room(); } catch (e) { why = String(e.message || e); } window.__nomem = false; const k = Faces.S.checks; await new Promise((ok) => setTimeout(ok, 2500));
      return { n: [a.label.length, a.score.length, a.person.length].join(), load: [a.load, b.load, c.load], l, why, st: Faces.state, ort: Faces.S.ort, lines: Faces.S.line.n, goes: Faces.S.checks > k, off: Faces.S.hand.off }; });
    check(m.n === '3072,3072,3072' && m.load[1] < 30 && m.load[2] > m.load[1] && /^load room-w8\.onnx\|run room-w8\.onnx u8\|run room-w8\.onnx u8\|free room-w8\.onnx$/.test(m.l), 'the map of her room, loaded once and given back: ' + JSON.stringify(m)); check(/memory 120/.test(m.why) && m.st === 'on' && m.ort === 'line' && m.lines === 0 && m.goes && !m.off, 'no memory for it: said, and the looks at faces go on: ' + JSON.stringify(m));
    fails.push(...errs); await page.close();
  },
  /** build 92 (Dec 24, 10:04 to 10:56: her worker went silent and the page asked the models itself, standing still half a second at every look, till he closed her): a line
   *  that worked and breaks is made anew, by itself, and the page never does its work */
  async anew(b) {
    const { page, errs } = await open(b, 'ok'); await on(page); await page.waitForFunction(() => Faces.S.hand.ready && Faces.S.checks > 2, null, { timeout: 60000 }).catch(() => {});
    const now = () => page.evaluate(() => ({ st: Faces.state, ort: Faces.S.ort, says: Faces.status().ort, inPage: !!Faces.S.inPage, models: !!window.FacesModels, n: Faces.S.line.n, workers: window.__w.length, asked: window.__onnx.asked, checks: Faces.S.checks, err: Faces.S.lineErr, left: Object.keys(Faces.S.wait).length, hands: Faces.S.hand.ready, off: Faces.S.hand.off, pics: Faces.S.pics }));
    const goes = async (what, n) => { await page.waitForFunction((n) => Faces.state === 'on' && Faces.S.line.n === n && Faces.S.hand.ready, n, { timeout: 40000 }).catch(() => {}); const a = await now(); await page.waitForFunction((c) => Faces.S.checks > c + 2, a.checks, { timeout: 12000 }).catch(() => {}); const z = await now(); check(a.st === 'on' && a.ort === 'line' && !a.inPage && !a.models && a.n === n && z.checks > a.checks && z.hands && !z.off, what + ': ' + JSON.stringify(z)); return z; };
    // one question lost: the worker lives, nothing is made anew
    await page.evaluate(() => { Faces.S.askMs = 2500; window.__w[0].drop = 'check'; }); await page.waitForFunction(() => window.__lost === 1, null, { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(6000);
    const a = await now(); check(a.n === 0 && a.workers === 1 && a.asked === 1 && a.st === 'on', 'one question lost: her worker says it is there, and goes on: ' + JSON.stringify(a));
    // build 97: hide and seek is on: the map of her room was loaded by a worker that is gone in a moment, and Java still holds it
    const m0 = await page.evaluate(async () => { const r = await Faces.room(); return r && r.label.length; });
    // the worker goes silent
    const t0 = Date.now(); await page.evaluate(() => { window.__still = 0; let l = performance.now(); window.__iv = setInterval(() => { const d = performance.now() - l; l = performance.now(); window.__still = Math.max(window.__still, Math.round(d)); }, 20); window.__w[0].mute = true; });
    const s = await goes('silent: a new worker on a new line, the looks and the hands go on', 1), ms = Date.now() - t0; check(s.workers === 2 && s.asked === 2 && /silent/.test(s.err) && s.says === 'line.1' && ms < 24000, 'within a few seconds (' + ms + ' ms), and her report says so: ' + s.says + ', ' + s.err);
    const f = await page.evaluate(async () => { await Faces.roomFree(); return window.__onnx.line.filter((x) => /room-/.test(x)).join('|'); }); check(m0 === 3072 && f === 'free room-w8.onnx', 'the map of her room is given back whoever loaded it: ' + f);
    // … given back while the look's picture is still being made (a slow tablet): the word to give it back waits for that look, so nothing stays loaded; and a round that begins meanwhile keeps the map
    const g = await page.evaluate(async () => {
      const real = window.createImageBitmap, X = window.__onnx, rooms = (n) => X.line.filter((x) => /room-/.test(x)).slice(n).join('|'); window.createImageBitmap = (...a) => new Promise((ok, no) => setTimeout(() => real(...a).then(ok, no), 150));
      const a = Faces.room(), b = Faces.roomFree(), r = await a; await b; const one = rooms(1), n = X.line.filter((x) => /room-/.test(x)).length;
      const c = Faces.room(), d = Faces.roomFree(), e = Faces.room(); await c; await d; await e; const two = rooms(n); await Faces.roomFree(); window.createImageBitmap = real; return [r.label.length, one, two, rooms(n)];
    }); check(g[0] === 3072 && /^load \S+\|run \S+ u8\|free \S+$/.test(g[1]), 'given back while it was still loading: ' + g.slice(0, 2)); check(/^load \S+\|run \S+ u8\|run \S+ u8$/.test(g[2]) && g[3] === g[2] + '|free room-w8.onnx', 'another round began meanwhile: it keeps the map till its own end: ' + g.slice(2).join(' … '));
    const e = await page.evaluate(async () => { const e = await FacesSpot(new Float32Array(1280 * 12), true); return e.length + '/' + e.filter(Boolean).length; }); check(e === '12/3', 'the sound of her name too: ' + e);
    // Java can't run them for a while: new lines later and later, never the page
    await page.evaluate(() => { Faces.S.line.rest = [300, 1200, 2500, 2500, 2500]; window.__dead = true; }); await page.waitForFunction(() => Faces.S.line.n >= 4, null, { timeout: 40000 }).catch(() => {});
    const d = await now(); check(d.n >= 4 && !d.inPage && !d.models && d.left <= 1 && /no runtime/.test(d.err), 'no runtime for a while: asked again and again, nothing of it in the page: ' + JSON.stringify(d));
    await page.evaluate(() => { window.__dead = false; }); await page.waitForFunction(() => Faces.state === 'on', null, { timeout: 40000 }).catch(() => {}); const n = await page.evaluate(() => Faces.S.line.n), z = await goes('and back by itself', n); check(z.pics === 'no', 'after the second break no pictures any more (they may be what silences it): ' + z.pics);
    // four questions waiting when it breaks: one break, one rest, and none of them waits on or counts against the next line
    const q4 = await page.evaluate(async () => {
      const L = Faces.S.line, n = L.n; L.rest = [400]; L.row = 0; Faces.S.askMs = 60000; window.__w[window.__w.length - 1].mute = true; const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'testpics/p1-a.jpg'; });
      const w = [0, 1, 2, 3].map(() => Faces.look(img).then(() => 'answered', (e) => e.message)); await new Promise((k) => setTimeout(k, 300)); const waiting = Object.keys(Faces.S.wait).length; window.__w[window.__w.length - 1].onerror({ message: 'broken' }); const r = await Promise.all(w); Faces.S.askMs = 2500;
      return { waiting, n: L.n - n, row: L.row, late: JSON.stringify(Faces.S.late), r: Array.from(new Set(r)).join('|') };
    });
    check(q4.waiting >= 4 && q4.n === 1 && q4.row === 1 && q4.late === '{}' && q4.r === 'her line is off', 'four questions waiting when it breaks: ' + JSON.stringify(q4)); await goes('and the next line works', await page.evaluate(() => Faces.S.line.n));
    // nobody can be looked at for a while: nobody is taken for being there
    const h = await page.evaluate(async () => { Faces.S.line.rest = [60000]; Faces.S.line.row = 0; Faces.S.tracks.push({ id: 991, box: { x: 1, y: 1, w: 50, h: 50 }, first: Date.now(), last: Date.now(), seen: Date.now(), at: Date.now() }); window.__w[window.__w.length - 1].mute = true; await new Promise((k) => setTimeout(k, 21000)); return [Faces.state, Faces.S.tracks.length]; });
    check(h.join() === 'loading,0', 'no line for long: nobody is taken for being in front of her: ' + h.join());
    fails.push(...errs); await page.close();
  },
  /** what it is for: with models as slow as the tablet's the page asked by the bridge stands still, over the line it doesn't */
  async still(b) {
    const run = async (q) => {
      const { page, errs } = await open(b, 'slow', q); await on(page); await page.waitForTimeout(1500);
      const r = await page.evaluate(async () => {
        let n = 0, max = 0, last = performance.now(); const c0 = Faces.S.checks, iv = setInterval(() => { const d = performance.now() - last - 20; last = performance.now(); if (d > 220) { n++; max = Math.max(max, Math.round(d)); } }, 20);
        await new Promise((k) => setTimeout(k, 8000)); clearInterval(iv); return { n, max, checks: Faces.S.checks - c0, ort: Faces.S.ort };
      });
      fails.push(...errs); await page.close(); return r;
    };
    const [was, now] = await Promise.all([run('&noline'), run('')]);
    check(was.ort === 'native' && was.n >= 5 && was.checks >= 3, 'asked by the page: it stands still at every look: ' + JSON.stringify(was));
    check(now.ort === 'line' && now.checks >= 3 && now.n <= was.n / 3, 'over the line it goes on: ' + JSON.stringify(now) + ' against ' + JSON.stringify(was));
  },
  /** a line that can't load the models: in the page at once; one whose loading never finished twice in a row: not tried again for 6 h */
  async broken(b) {
    const { page, errs } = await open(b, 'broken'); await on(page);
    const r = await page.evaluate(() => ({ st: Faces.state, ort: Faces.S.ort, page: Faces.status().page, why: Faces.S.lineErr, guard: localStorage.getItem('ortTry') }));
    check(r.st === 'on' && r.ort === 'native' && r.page === 1 && /no runtime/.test(r.why) && !r.guard, 'a line that fails: in the page at once: ' + JSON.stringify(r));
    // build 92: seldom then (every look holds the page), hardly in a talk, and a line is asked for again
    const pace = async (talk) => { await page.evaluate((t) => { window.__keep = Talk.S.state; Talk.S.state = t ? 'open' : 'idle'; Senses.seenAt = performance.now(); window.__seen = setInterval(() => { Senses.seenAt = performance.now(); }, 200); }, talk); await page.waitForTimeout(500); const c = await page.evaluate(() => Faces.S.checks); await page.waitForTimeout(6000); return page.evaluate((c) => { clearInterval(window.__seen); Talk.S.state = window.__keep; return Faces.S.checks - c; }, c); };
    const p0 = await pace(false), p1 = await pace(true); check(p0 >= 2 && p0 <= 5 && p1 <= 1, 'the looks in the page: ' + p0 + ' in 6 s, in a talk ' + p1);
    const back = await page.evaluate(async () => { Talk.S.state = 'open'; const no = Faces.S.line.again(); Talk.S.state = 'idle'; const none = Faces.S.line.again(); await new Promise((k) => setTimeout(k, 2500)); return [no, none, Faces.S.ort, !!Faces.S.inPage]; }); await on(page);
    check(back.join() === 'false,true,native,true', 'a line asked for again (not in a talk), still none: the page goes on: ' + back.join());
    const asked = async (g) => { await page.evaluate((g) => localStorage.setItem('ortTry', JSON.stringify(g)), g); await page.reload(); await on(page); return page.evaluate(() => (window.__onnx.asked ? 'line' : 'page') + ' ' + Faces.S.ort + ' ' + Faces.state); };
    const l = [await asked({ m: 'line', at: Date.now(), n: 1 }), await asked({ m: 'line', at: Date.now(), n: 2 }), await asked({ m: 'line', at: Date.now() - 7 * 3600000, n: 2 })];
    check(l.join() === 'line native on,page native on,line native on', 'closed while it was loading once: tried again; twice: in the page, for 6 h: ' + l.join());
    fails.push(...errs); await page.close();
  },
  /** a check of the pictures that never came back, twice on this build (it took the page down with it): the bytes are read in the page, as before */
  async pics(b) {
    const { page, errs } = await open(b, 'ok'); await on(page);
    const asked = async (g, yes) => { await page.evaluate((g) => localStorage.setItem('facesPics', JSON.stringify(g)), g); await page.reload(); await on(page); await page.waitForTimeout(9500); if (yes) await picked(page, 20000);   // (a busy machine tries them later than that)
      if (yes) why.push(await page.evaluate(() => JSON.stringify([Faces.S.pics, Faces.S.grab && Faces.S.grab.diff, Faces.S.picBad || 0, Faces.S.lineErr]))); return page.evaluate(() => Faces.S.ort + ' ' + Faces.S.pics + ' ' + (Faces.S.checks > 0)); }, why = [];
    const l = [await asked({ v: '76', n: 2 }), await asked({ v: '76', n: 1 }, true), await asked({ v: '75', n: 2 }, true)];
    check(l.join() === 'line no true,line yes true,line yes true', 'twice never back: the bytes; once, or on another build: tried again: ' + l.join() + ' ' + why.join());
    fails.push(...errs); await page.close();
  },
};
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const only = process.argv[2]; await Promise.all(Object.keys(parts).filter((k) => !only || k === only).map((k) => parts[k](b).catch((e) => fails.push(k + ': ' + e.message))));
  await b.close();
  if (fails.length) { console.log(fails.length + ' of ' + n + ' failed:\n - ' + fails.join('\n - ')); process.exit(1); }
  console.log('no errors (' + n + ' checks)');
})();
