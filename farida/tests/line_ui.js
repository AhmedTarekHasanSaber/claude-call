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
          if (h[1] === 'load') { await load(h[2]); o = 'ok'; }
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
    const guard = await page.evaluate(() => [Faces.S.pics, localStorage.getItem('facesPics')]); check(/^(wait|now|checking)$/.test(guard[0]) && /"n":1/.test(guard[1] || ''), 'the check of the pictures is written down first: ' + guard.join(' '));
    await page.waitForFunction(() => Faces.S.pics === 'yes' && Faces.S.grab.pic[0] > 0, null, { timeout: 30000 }).catch(() => {});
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
    // the line stops answering in the middle: in the page, by itself
    await page.evaluate(() => { window.__dead = true; Faces.S.late = { see: 1 }; const l = Faces.S.wait; window.__left = Object.keys(l).length; });
    await page.waitForFunction(() => Faces.S.ort === 'native' && Faces.state === 'on', null, { timeout: 40000 }).catch(() => {});
    check(await page.evaluate(() => /no runtime/.test(Faces.S.lineErr) && !Object.keys(Faces.S.wait).length), 'three in a row that Java could not run, and nothing waits on: ' + await page.evaluate(() => Faces.S.lineErr + ' ' + JSON.stringify(Faces.S.late)));
    const c1 = await page.evaluate(() => Faces.S.checks); await page.waitForTimeout(2500); check(await page.evaluate((c) => Faces.S.checks > c && !Faces.S.hand.off, c1), 'the looks go on in the page, his hands too');
    check(await page.evaluate(() => Faces.S.ort === 'native' && Faces.state === 'on' && Faces.status().page === 1), 'the line stopped answering: the models in the page, as before: ' + await page.evaluate(() => Faces.S.lineErr + ' ' + Faces.S.ort + ' ' + Faces.state));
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
    const asked = async (g) => { await page.evaluate((g) => localStorage.setItem('ortTry', JSON.stringify(g)), g); await page.reload(); await on(page); return page.evaluate(() => (window.__onnx.asked ? 'line' : 'page') + ' ' + Faces.S.ort + ' ' + Faces.state); };
    const l = [await asked({ m: 'line', at: Date.now(), n: 1 }), await asked({ m: 'line', at: Date.now(), n: 2 }), await asked({ m: 'line', at: Date.now() - 7 * 3600000, n: 2 })];
    check(l.join() === 'line native on,page native on,line native on', 'closed while it was loading once: tried again; twice: in the page, for 6 h: ' + l.join());
    fails.push(...errs); await page.close();
  },
  /** a check of the pictures that never came back, twice on this build (it took the page down with it): the bytes are read in the page, as before */
  async pics(b) {
    const { page, errs } = await open(b, 'ok'); await on(page);
    const asked = async (g) => { await page.evaluate((g) => localStorage.setItem('facesPics', JSON.stringify(g)), g); await page.reload(); await on(page); await page.waitForTimeout(9500); return page.evaluate(() => Faces.S.ort + ' ' + Faces.S.pics + ' ' + (Faces.S.checks > 0)); };
    const l = [await asked({ v: '76', n: 2 }), await asked({ v: '76', n: 1 }), await asked({ v: '75', n: 2 })];
    check(l.join() === 'line no true,line yes true,line yes true', 'twice never back: the bytes; once, or on another build: tried again: ' + l.join());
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
