// Farida build 22: her eyes tell him what she's doing (he said Dec 20 «عايزها لما تكون سمعتني تعابير عينها تبقي مختلفه عشان
// اعرف انها تمام» and «لو ال connection واقع مثلا يبقي شكلها تعبانه او sick»). The tablet page in Chromium, the NAS and the
// native bridge faked (like wake_ui.js); each cue read from Face's own state AND from the canvas pixels:
//   perk (she checks whether that was her name): a touch wider, more glow, the same colour, back by itself after 4 s;
//        asleep: one eye peeks open;
//   heard (it was her name): a quick double blink, then big round eyes, a VIOLET flash and rings (a colour nothing else
//        uses), from asleep too (behind the lamp's held lids it waits for the light, build 8); nothing while she's silent (orange stays);
//   deaf (her ears are off): a small crossed-ear sign under her eyes, gone again with deaf(false);
//   sick (offline): pale grey-green, heavy uneven lids, a thermometer, a slight sway, slow heavy blinks; asleep = shut.
// And through all of it her eyes never leave their place (no frame jumps, never off the screen).
// Run: node farida/tests/eyes_ui.js   (prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm' };
const KEY = 'test-key-not-real-0000';

async function open(b, nas, query) {
  const page = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url());
    const p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      const q = p.slice(4);
      if (req.method() === 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
      if (q === 'farida/conf.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(nas.conf) });
      if (q === 'farida/out') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      if (q === 'farida/people') return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      if (q === 'farida/home.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ t: Date.now() / 1000, app: 1 }) });
      return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.route('https://generativelanguage.googleapis.com/**', (route) => route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }));
  await page.addInitScript(() => {
    window.FaridaNative = { version: () => 22, cams: () => {}, update: () => {}, owner: () => false, brightness: () => {}, log: () => {}, audioMode: () => {},
      nasPost: (id, p, json) => { fetch('nas/' + p, { method: 'POST', body: json }).then(async (r) => window.__nasCb(id, r.status, await r.text())); } };
    class FakeWS {
      constructor(url) { this.url = url; this.sent = []; this.readyState = 0; setTimeout(() => { this.readyState = 1; this.onopen && this.onopen(); }, 10); }
      send(d) { const m = JSON.parse(d); this.sent.push(m); if (m.setup) setTimeout(() => this.onmessage && this.onmessage({ data: JSON.stringify({ setupComplete: {} }) }), 15); }
      close() { this.readyState = 3; this.onclose && this.onclose({ code: 1000, reason: '' }); }
    }
    window.WebSocket = FakeWS;
    // the canvas read back: lit pixels in a box (CSS px) and their mean colour; `red` counts thermometer-red ones
    window.__px = (x0, y0, x1, y1) => {
      const cv = document.getElementById('face'), k = cv.width / Face.debug().W, c = cv.getContext('2d');
      const X = Math.max(0, Math.round(x0 * k)), Y = Math.max(0, Math.round(y0 * k));
      const w = Math.max(1, Math.min(cv.width - X, Math.round((x1 - x0) * k))), h = Math.max(1, Math.min(cv.height - Y, Math.round((y1 - y0) * k)));
      const d = c.getImageData(X, Y, w, h).data; let n = 0, r = 0, g = 0, b = 0, red = 0;
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 90 || d[i] + d[i + 1] + d[i + 2] < 120) continue;
        n++; r += d[i]; g += d[i + 1]; b += d[i + 2];
        if (d[i] > 200 && d[i + 1] < 130 && d[i + 2] < 120) red++;
      }
      return { n: n, frac: n / (d.length / 4), rgb: n ? [r / n, g / n, b / n].map(Math.round) : [0, 0, 0], red: red };
    };
    // every frame: where the eyes are (they must never jump or leave the screen)
    window.__moves = { max: 0, off: 0, frames: 0 };
    let prev = null;
    const watch = () => {
      const d = window.Face && Face.debug && Face.debug();
      if (d && d.eyes) {
        const c = [(d.eyes[0].x + d.eyes[1].x) / 2, (d.eyes[0].y + d.eyes[1].y) / 2];
        if (prev) window.__moves.max = Math.max(window.__moves.max, Math.hypot(c[0] - prev[0], c[1] - prev[1]) / d.W);
        if (c[0] < 0 || c[0] > d.W || c[1] < 0 || c[1] > d.H) window.__moves.off++;
        prev = c; window.__moves.frames++;
      }
      requestAnimationFrame(watch);
    };
    requestAnimationFrame(watch);
    // records Face's state each frame for ms after fn() runs (fn may return a value); `at` = times (s) to read the canvas
    window.__rec = (fn, ms, at) => new Promise((ok) => {
      const t0 = performance.now(), out = { ret: fn ? fn() : null, f: [], px: {} }, todo = (at || []).slice();
      const step = () => {
        const t = (performance.now() - t0) / 1000, d = Face.debug();
        out.f.push({ t: t, open: d.f.open.slice(), blink: d.f.blink, shape: Object.assign({}, d.f.shape), cue: Object.assign({}, d.f.cue), color: d.color, glow: d.glow,
          tilt: d.f.tilt, eyes: d.eyes.map((e) => ({ x: e.x, y: e.y, a: e.a, b: e.b })) });
        while (todo.length && t >= todo[0]) {
          const k = todo.shift(), e = d.eyes, g = (x) => Math.round(x);
          const box = (s) => [Math.min(e[0].x - e[0].a * s, e[1].x - e[1].a * s), Math.min(e[0].y - e[0].b * s, e[1].y - e[1].b * s), Math.max(e[0].x + e[0].a * s, e[1].x + e[1].a * s), Math.max(e[0].y + e[0].b * s, e[1].y + e[1].b * s)].map(g);
          const inner = box(.6), outer = box(1.6), ring = __px(outer[0], outer[1], outer[2], outer[3]), core = __px(inner[0], inner[1], inner[2], inner[3]), inEye = __px(...box(1.08));
          out.px[k] = { core: core, ringN: ring.n - inEye.n };
        }
        if (t * 1000 < ms) requestAnimationFrame(step); else ok(out);
      };
      requestAnimationFrame(step);
    });
  });
  await page.goto('https://farida.app/index.html' + query);
  return { page, errs };
}

const fails = [];
const check = (ok, what) => { if (!ok) fails.push(what); };
const cyanish = (c) => c[1] > 170 && c[2] > 170 && c[0] < 140;
const violetish = (c) => c[2] > 200 && c[2] - c[1] > 50 && c[0] - c[1] > 40;   // the canvas core is whiter (the hotspot)
const orangeish = (c) => c[0] > 200 && c[1] > 90 && c[1] < 170 && c[2] < 70;

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const nas = { conf: { key: KEY, voice: 'Kore', lang: 'ar', call: 'يا باشا', v: 3 } };
  const { page, errs } = await open(b, nas, '?noears&nohear&nofaces&noshush&nofx&noroom&day&face=neutral');
  await page.waitForFunction(() => window.Face && Face.debug && Face.debug().f && Face.expression === 'neutral', null, { timeout: 15000 });
  await page.waitForTimeout(4500);   // her waking-up act when the page opens (sleepy → surprised → happy) is over
  // talk.js sets her state every second from its own (here: no ears = offline): the test takes the state over, so each
  // cue is seen alone (window.__mode = the real Face.mode)
  await page.evaluate(() => { window.__mode = Face.mode.bind(Face); Face.mode = () => {}; __mode('idle'); Face.full = true; Face.look(0, 0, 20000); });
  await page.waitForTimeout(1500);
  const api = await page.evaluate(() => ['perk', 'heard', 'deaf'].every((k) => typeof Face[k] === 'function') && Face.moods().includes('heard'));
  check(api, 'Face.perk / heard / deaf exist');

  // 0. her resting look, and one plain blink (its time below half open)
  const base = await page.evaluate(() => __rec(null, 300, [.1]));
  const b0 = base.f[base.f.length - 1];
  check(cyanish(b0.color) && cyanish(base.px[.1].core.rgb), 'at rest: cyan: ' + JSON.stringify([b0.color, base.px[.1].core.rgb]));
  const lowFor = (r) => { let lo = 0; for (let i = 1; i < r.f.length; i++) if (r.f[i].blink < .5) lo += (r.f[i].t - r.f[i - 1].t) * 1000; return Math.round(lo); };
  const blink0 = await page.evaluate(() => __rec(() => Face.blink(), 700));
  check(lowFor(blink0) > 60 && lowFor(blink0) < 260, 'a plain blink is quick: ' + lowFor(blink0) + ' ms below half');

  // 1. perk, awake: a touch wider (springs), a little more glow, the same colour, the same place; off by itself after 4 s
  await page.evaluate(() => { __mode('idle'); Face.look(0, 0, 20000); });
  const pk = await page.evaluate(() => __rec(() => Face.perk(true), 1000, [.9]));
  const p1 = pk.f[pk.f.length - 1], wr = p1.shape.w / b0.shape.w, hr = p1.shape.h / b0.shape.h;
  check(wr > 1.06 && wr < 1.13 && hr > 1.04 && hr < 1.11, 'perk: eyes ~8-10% wider: w ×' + wr.toFixed(3) + ' h ×' + hr.toFixed(3));
  check(p1.glow > b0.glow + .2, 'perk: more glow: ' + b0.glow.toFixed(2) + ' → ' + p1.glow.toFixed(2));
  check(cyanish(p1.color) && cyanish(pk.px[.9].core.rgb), 'perk: still cyan (not the heard colour): ' + JSON.stringify(pk.px[.9].core.rgb));
  const cmove = Math.max(...pk.f.map((f) => Math.abs((f.eyes[0].x + f.eyes[1].x) / 2 - (b0.eyes[0].x + b0.eyes[1].x) / 2)));
  check(cmove < 1280 * .02, 'perk: the eyes stay in place: ' + cmove.toFixed(1) + ' px');
  check(await page.evaluate(() => Face.perked), 'perk: on');
  await page.waitForTimeout(3600);
  check(await page.evaluate(() => !Face.perked), 'perk: off by itself after 4 s');
  await page.waitForTimeout(900);
  const pOff = await page.evaluate(() => Face.debug().f.shape.w);
  check(Math.abs(pOff / b0.shape.w - 1) < .03, 'perk: back to her size: ×' + (pOff / b0.shape.w).toFixed(3));

  // 2. heard, from idle: a double blink in the first 0.4 s, then big round violet eyes with rings; then back to cyan
  const hd = await page.evaluate(() => __rec(() => Face.heard(), 2000, [.55]));
  check(hd.ret === true, 'heard: taken');
  let dips = 0, low = false;
  for (const f of hd.f) if (f.t < .45) { if (!low && f.blink < .5) { dips++; low = true; } else if (low && f.blink > .7) low = false; }
  check(dips === 2, 'heard: a quick double blink: ' + dips + ' dips');
  const h55 = hd.f.find((f) => f.t >= .55) || {};
  check(h55.shape && h55.shape.sq < .4 && h55.shape.h > b0.shape.h * 1.1 && h55.shape.w > b0.shape.w * 1.06, 'heard: big and round: ' + JSON.stringify(h55.shape));
  check(h55.color && violetish(h55.color) && violetish(hd.px[.55].core.rgb), 'heard: a violet flash (state + canvas): ' + JSON.stringify([h55.color, hd.px[.55] && hd.px[.55].core.rgb]));
  check(hd.px[.55] && hd.px[.55].ringN > 300, 'heard: rings around the eyes: ' + (hd.px[.55] && hd.px[.55].ringN) + ' lit pixels outside them');
  check(Math.max(...hd.f.map((f) => f.glow)) > .8, 'heard: the glow rises');
  const hEnd = hd.f[hd.f.length - 1];
  check(cyanish(hEnd.color) && hEnd.cue.heard < 0, 'heard: back to her colour after ~1.5 s: ' + JSON.stringify(hEnd.color));
  check(!orangeish(h55.color || [0, 0, 0]) && Math.abs((h55.color || [0])[0] - (h55.color || [0, 0])[1]) > 60, 'heard: violet is neither orange nor grey');

  // 3. heard, from asleep with the lamp holding her lids shut: they open at once (and the lamp's next hold is ignored)
  await page.evaluate(() => __mode('asleep'));
  await page.waitForTimeout(2600);
  const sl = await page.evaluate(() => Face.debug().f.open);
  check(sl[0] < .15 && sl[1] < .15, 'asleep: shut: ' + sl.map((x) => x.toFixed(2)));
  // perk while asleep: one eye peeks
  await page.evaluate(() => Face.perk(true)); await page.waitForTimeout(1200);
  const peek = await page.evaluate(() => ({ open: Face.debug().f.open, lid: Face.debug().f.lid, e: Face.eyes() }));
  const litL = await page.evaluate((e) => __px(e[0].x - e[0].a * 1.1, e[0].y - e[0].b * 1.3, e[0].x + e[0].a * 1.1, e[0].y + e[0].b * 1.3).n, peek.e);
  const litR = await page.evaluate((e) => __px(e[1].x - e[1].a * 1.1, e[1].y - e[1].b * 1.3, e[1].x + e[1].a * 1.1, e[1].y + e[1].b * 1.3).n, peek.e);
  check(peek.lid[0] < .75 && peek.lid[1] > .85 && peek.open[0] > peek.open[1] + .1 && litL > litR * 1.5, 'perk asleep: one eye peeks open: lids ' + peek.lid.map((x) => x.toFixed(2)) + ' lit ' + litL + '/' + litR);
  await page.evaluate(() => Face.perk(false)); await page.waitForTimeout(1200);
  // build 8: the lamp holds her lids until the light is on: the heard look waits for it (lids stay shut), then plays
  await page.evaluate(() => Face.holdShut(3000));
  const hw = await page.evaluate(() => __rec(() => { const r = Face.heard(); Face.holdShut(1700); return { r: r, shut: Face.shut }; }, 700));
  const w7 = hw.f[hw.f.length - 1];
  check(hw.ret.r === true && hw.ret.shut === true && w7.open[0] < .15 && w7.open[1] < .15 && w7.cue.heard < 0, 'heard in the dark: the lamp\'s lids stay shut, the look waits: ' + JSON.stringify([hw.ret, w7.open, w7.cue.heard]));
  const ha = await page.evaluate(() => __rec(() => { Face.holdShut(0); return Face.hearing; }, 800, [.6]));
  const a6 = ha.f[ha.f.length - 1];
  check(ha.ret === true, 'heard from asleep: still waiting when the light comes on');
  check(a6.open[0] > .5 && a6.open[1] > .5 && violetish(a6.color) && violetish(ha.px[.6].core.rgb), 'heard from asleep: the lids open into it, violet: ' + JSON.stringify([a6.open, a6.color]));
  // a heard that waited too long (the lamp / the kill switch kept the lids shut 5 s) is dropped, not played late
  await page.evaluate(() => { Face.heard(); Face.holdShut(4000); });
  await page.waitForTimeout(5400);
  check(await page.evaluate(() => !Face.hearing), 'heard: dropped after 5 s behind held lids');
  await page.evaluate(() => Face.holdShut(0));
  await page.evaluate(() => __mode('attentive'));
  await page.waitForTimeout(1800);
  await page.evaluate(() => __mode('idle'));

  // 4. silent (orange) keeps priority: heard does nothing, perk doesn't take
  await page.evaluate(() => Face.silent(true, true));
  const sh = await page.evaluate(() => __rec(() => { Face.perk(true); return { h: Face.heard(), p: Face.perked }; }, 600, [.5]));
  const s5 = sh.f[sh.f.length - 1];
  check(sh.ret.h === false && sh.ret.p === false && orangeish(s5.color) && orangeish(sh.px[.5].core.rgb), 'silent: stays orange, heard / perk ignored: ' + JSON.stringify([sh.ret, s5.color]));
  await page.evaluate(() => Face.silent(false));
  await page.waitForTimeout(1200);

  // 5. deaf: a small sign under her eyes, gone with deaf(false)
  const under = () => page.evaluate(() => { const e = Face.eyes()[0], m = Face.metrics(); return __px(e.x - m.h * .3, e.y + e.b * 1.15, e.x + m.h * .3, e.y + e.b + m.h * .55); });
  const u0 = await under();
  await page.evaluate(() => Face.deaf(true)); await page.waitForTimeout(900);
  const u1 = await under(), dSign = await page.evaluate(() => Face.deafSign);
  check(dSign && u1.n > u0.n + 150, 'deaf: a sign under her eyes: ' + u0.n + ' → ' + u1.n + ' lit pixels');
  await page.evaluate(() => Face.deaf(false)); await page.waitForTimeout(1000);
  const u2 = await under();
  check(!(await page.evaluate(() => Face.deafSign)) && u2.n < u0.n + 40, 'deaf(false): the sign is gone: ' + u2.n);

  // 6. sick (offline): grey-green, heavy uneven lids, a thermometer, a slight sway, slow heavy blinks
  await page.evaluate(() => { __mode('offline'); Face.look(0, 0, 20000); });
  await page.waitForTimeout(2600);
  const sk = await page.evaluate(() => __rec(null, 3200, [.2]));
  const k0 = sk.f[0], kc = k0.color;
  check(await page.evaluate(() => Face.tint === 'grey' && Face.state === 'offline'), 'sick: Face.tint is still "grey"');
  check(kc[1] > kc[0] && kc[1] > kc[2] && Math.max(...kc) - Math.min(...kc) < 60, 'sick: pale grey-green: ' + JSON.stringify(kc));
  const sd = await page.evaluate(() => Face.debug().f);
  check(sd.lid[0] >= .45 && sd.lid[1] >= .45 && Math.abs(sd.lid[1] - sd.lid[0]) > .08, 'sick: heavy, uneven lids: ' + sd.lid.map((x) => x.toFixed(2)));
  const th = await page.evaluate(() => { const e = Face.eyes()[1], m = Face.metrics(); return __px(e.x, e.y - e.b, e.x + e.a * 2.2, e.y + e.b + m.h * .5).red; });
  check(th > 20, 'sick: a small thermometer by her eye: ' + th + ' red pixels');
  const tilts = sk.f.map((f) => f.tilt), span = Math.max(...tilts) - Math.min(...tilts);
  check(span > .01 && Math.max(...tilts.map(Math.abs)) < .07, 'sick: a slight sway: tilt range ' + span.toFixed(3));
  const sxs = sk.f.map((f) => (f.eyes[0].x + f.eyes[1].x) / 2);
  check(Math.max(...sxs) - Math.min(...sxs) < 1280 * .03, 'sick: the sway stays small: ' + (Math.max(...sxs) - Math.min(...sxs)).toFixed(1) + ' px');
  const blinkS = await page.evaluate(() => __rec(() => Face.blink(), 1300));
  check(lowFor(blinkS) > 330, 'sick: a slow heavy blink: ' + lowFor(blinkS) + ' ms below half (plain ' + lowFor(blink0) + ')');
  const kpx = sk.px[.2].core.rgb;
  check(kpx[1] >= kpx[0] && kpx[1] >= kpx[2] && !cyanish(kpx), 'sick: the canvas is grey-green too: ' + JSON.stringify(kpx));
  // asleep + offline (talk.js: asleep, then offline): shut and sick-tinted
  await page.evaluate(() => { __mode('asleep'); __mode('offline'); });
  await page.waitForTimeout(2600);
  const as = await page.evaluate(() => ({ open: Face.debug().f.open, color: Face.debug().color, tint: Face.tint, dozing: Face.dozing }));
  check(as.open[0] < .15 && as.open[1] < .15 && as.tint === 'grey' && as.color[1] > as.color[0] && as.dozing, 'asleep + offline: shut and sick: ' + JSON.stringify(as));
  // quota stays sad blue
  await page.evaluate(() => __mode('quota')); await page.waitForTimeout(1500);
  const qc = await page.evaluate(() => ({ tint: Face.tint, color: Face.debug().color }));
  check(qc.tint === '' && qc.color[2] > qc.color[0] + 80, 'quota: not sick: ' + JSON.stringify(qc));

  // 8. build 78 (Dec 23 «لما فريده تسمع اسمها تعمل علامه ودن كانها بتحاول تسمع الكلام اللي هيتقالها»): the ear beside her right eye, her hand behind it: whole on
  //    the screen, drawn once, gone by itself; small and without the hand once she has answered; with her small eyes on the clock; orange while silent
  await page.evaluate(() => { __mode('idle'); __mode('attentive'); Face.look(0, 0, 60000); window.__talk = window.Talk; window.__ears = window.Ears;
    window.Talk = { S: { state: 'idle', awake: false, hunch: { shown: true }, answers: 0, answers0: 0, turn: null } }; window.Ears = { level: .001, floor: .01, speaking: false };
    window.__ear = () => { const el = EarSign.el, c = (q) => { const e = el && el.querySelector(q), r = e && e.getBoundingClientRect(); return r ? { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), o: +getComputedStyle(e).opacity } : null; }, e = Face.eyes()[1];
      return { cls: el ? el.className : '', seen: !!el && getComputedStyle(el).display !== 'none', ear: c('.e'), hand: c('.h'), wave: el ? +getComputedStyle(el.querySelector('.v')).opacity : 0, eye: Math.round(e.x + e.a), paints: EarSign.S.paints, shown: EarSign.S.shown }; }; });
  await page.waitForTimeout(1200); const e0 = await page.evaluate(() => { const was = !!(EarSign.el && EarSign.S.on); EarSign.look(true); return { was, now: EarSign.S.on }; }); await page.waitForTimeout(800); const e1 = await page.evaluate(() => __ear());
  check(!e0.was && e0.now && e1.seen && /on/.test(e1.cls) && !/calm/.test(e1.cls) && e1.ear.o === 1 && e1.hand.o === 1, 'the ear and her hand, the moment her name is heard: ' + JSON.stringify([e0, e1]));
  check(e1.hand.r <= 1282 && e1.ear.l >= e1.eye - 26 && e1.ear.b - e1.ear.t > 150 && e1.ear.t > 60 && e1.ear.b < 700, 'beside her eye, whole on the screen: ' + JSON.stringify(e1));
  await page.evaluate(() => { Object.assign(Talk.S, { hunch: null, awake: true, state: 'open', turn: {} }); Ears.level = .2; Ears.speaking = true; }); await page.waitForTimeout(900); const e2 = await page.evaluate(() => __ear());
  check(/talk/.test(e2.cls) && e2.wave > .5 && e2.paints === e1.paints, 'he talks: his words fly in, nothing is drawn anew: ' + JSON.stringify([e2.cls, e2.wave, e1.paints, e2.paints]));
  await page.evaluate(() => { __mode('speaking'); Object.assign(Talk.S, { turn: null, answers: 1 }); Ears.level = .001; Ears.speaking = false; }); await page.waitForTimeout(800); const e3 = await page.evaluate(() => __ear()); check(!e3.seen, 'she speaks: no ear: ' + JSON.stringify(e3));
  await page.evaluate(() => __mode('attentive')); await page.waitForTimeout(1100); const e4 = await page.evaluate(() => __ear());
  check(e4.seen && /calm/.test(e4.cls) && e4.hand.o === 0 && e4.ear.b - e4.ear.t < (e1.ear.b - e1.ear.t) * .75, 'after her answer: a small one, no hand: ' + JSON.stringify(e4));
  await page.evaluate(() => { Talk.S.turn = {}; FaridaUI.show('clock', { hold: 60000 }); }); await page.waitForFunction(() => FaridaUI.mode === 'clock', null, { timeout: 6000 }).catch(() => {}); await page.waitForTimeout(1500); const e5 = await page.evaluate(() => __ear());
  check(e5.seen && e5.ear.b - e5.ear.t < 110 && e5.ear.t < 240 && e5.ear.l > 640 && e5.hand.r < 1000, 'on the clock: small, with her small eyes: ' + JSON.stringify(e5));
  await page.evaluate(() => { FaridaUI.show('face'); Object.assign(Talk.S, { awake: false, state: 'idle', turn: null }); }); await page.waitForTimeout(1500); const e6 = await page.evaluate(() => __ear()); check(!e6.seen && e6.cls === '', 'the talk is over: gone: ' + JSON.stringify(e6));
  const eo = await page.evaluate(async () => { Face.silent(true, true); Talk.S.hunch = { sure: 'nas' }; EarSign.look(true); await new Promise((ok) => setTimeout(ok, 600)); const c = EarSign.el.querySelector('.e'), p = c.getContext('2d').getImageData(Math.round(c.width * .72), Math.round(c.height * .3), 1, 1).data; Talk.S.hunch = null; Face.silent(false); await new Promise((ok) => setTimeout(ok, 1600)); return { p: Array.from(p), seen: __ear().seen }; });
  check(eo.p[3] > 200 && eo.p[0] > eo.p[2] + 60 && !eo.seen, 'silent: in her orange: ' + JSON.stringify(eo));
  await page.evaluate(() => { window.Talk = window.__talk; window.Ears = window.__ears; __mode('idle'); });

  // 7. through all of it: no frame jumps, never off the screen
  const mv = await page.evaluate(() => window.__moves);
  check(mv.frames > 200 && mv.max < .09 && mv.off === 0, 'her eyes never race: ' + JSON.stringify(mv));

  fails.push(...errs);
  await page.screenshot({ path: path.join(require('os').tmpdir(), 'farida-eyes.png') }).catch(() => {});
  await b.close();
  if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('no errors');
})().catch((e) => { console.log('FAIL\n- ' + (e.stack || e)); process.exit(1); });
