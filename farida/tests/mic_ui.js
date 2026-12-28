// Her mic closed by hand (build 79), on the real page: index.html from the APK's assets in Chromium (Playwright) with a pretend mic and camera,
// the native side and the NAS faked. He said, Dec 23: «فريده بتسمع اسمها كتير جدا و مش بتطلع علامه الودان / معني كده انها لسه مش بتميز اسمها او
// بتهنج او في مشكله»: one touch of the little minutes chip had closed her mic at 16:40, an update kept it closed, and for three hours nothing said so.
//   A. closed (his phone; the chip that closed it is a ring that only shows since build 146): a crossed ear beside her eyes and a big button at once, clear of her eyes and of the chips; a touch on her
//      face opens no talk (the ear shakes); on the clock and the weather the button is there too; loaded again it is still closed and still seen;
//      a touch on the button, or on the ear, opens it. The edge of her build number no longer belongs to the chip.
//   B. his phone closes and opens it, and the house is told at once.
//   C. closed by an older build (no time kept): this build opens it, once.
// Screenshots: SHOT=<dir>. Run: node farida/tests/mic_ui.js (prints «no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', png: 'image/png' };
const SHOT = process.env.SHOT || os.tmpdir(), pad = (n) => String(n).padStart(2, '0');
function homeJson() {
  const now = new Date(), hours = [], days = [];
  for (let i = 0; i < 24; i++) hours.push({ h: pad((now.getHours() + i) % 24) + ':00', t: 18, kind: 'partly', pop: 0 });
  for (let i = 0; i < 7; i++) { const d = new Date(now.getTime() + i * 86400000); days.push({ d: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, hi: 21, lo: 12, code: 2, kind: 'partly', pop: 0 }); }
  return { t: Date.now() / 1000, app: 79, weather: { now: { t: 18, feels: 18, hum: 60, wind: 8, wdir: 10, code: 2, kind: 'partly', day: 1 }, hours, days } };
}
const fails = [], check = (ok, what) => { if (!ok) fails.push(what); else if (process.env.VERBOSE) console.log('ok  ' + what.slice(0, 300)); };
async function until(page, fn, ms, arg) { for (let t = 0; t < ms; t += 100) { if (await page.evaluate(fn, arg)) return true; await page.waitForTimeout(100); } return false; }

async function open(b, keep) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Cairo', permissions: ['camera', 'microphone'] }), page = await ctx.newPage(), errs = [], asked = [], act = { v: null };
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', async (route) => {
    const req = route.request(), u = new URL(req.url()), p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html', json = (o) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o) });
    if (p.startsWith('nas/')) {
      const q = p.slice(4);
      if (req.method() === 'POST') return json({ ok: true });
      if (q === 'farida/home.json') return json(homeJson());
      if (q === 'farida/conf.json') return json({ key: '', voice: 'Kore', lang: 'ar', v: 1, acts: act.v ? [act.v] : [] });
      if (q === 'farida/events') { asked.push(u.search); return json(Object.assign({ now: Date.now() / 1000, items: [], live: null }, act.v ? { act: act.v.id } : {})); }
      return route.fulfill({ status: 404, body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript(([keep]) => {
    window.FaridaNative = { version: () => 79, diag: () => JSON.stringify({ bat: { level: 80, charging: true, plugged: 'ac', temp: 31 }, net: { type: 'wifi', via: 'lan', at: Date.now(), h24: true }, mob: 0, lux: -1, t: Date.now() }),
      cams: () => {}, update: () => { window.__upd = (window.__upd || 0) + 1; }, owner: () => true, brightness: () => {}, log: () => {}, audioMode: () => {}, silent: () => {}, savePhoto: () => 'ok', pageError: () => {}, ready: () => {}, lux: () => -1, diagNow: () => {}, tsState: () => '{"state":"Running"}', screenOn: () => true };
    try { localStorage.setItem('morning', JSON.stringify({ said: '2099-01-01', card: '2099-01-01', talk: '2099-01-01' })); if (!sessionStorage.getItem('was')) { sessionStorage.setItem('was', '1'); for (const k in keep || {}) localStorage.setItem(k, keep[k]); } } catch (e) {}
  }, [keep || null]);
  await page.goto('https://farida.app/index.html?nofx&day'); await page.waitForTimeout(1500);
  return { ctx, page, errs, asked, act };
}
const rect = `(q) => { const e = document.querySelector(q), r = e && e.getBoundingClientRect(); return r ? { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null; }`;
const look = (page) => page.evaluate((f) => { const R = eval(f), m = document.getElementById('micoff'), M = Face.metrics(), e = EarSign.el, c = e && e.querySelector('.e');
  return { muted: Ears.muted, sign: EarSign.S.last, cls: e ? e.className : '', earOn: c ? +getComputedStyle(c).opacity : 0, ear: R('#ear .e'), btnOn: m ? getComputedStyle(m).visibility + ' ' + (+getComputedStyle(m).opacity).toFixed(2) : '', btn: R('#micoff'), ver: R('#ver'), mins: R('#mins'), eyes: { b: M.cy + M.h / 2, t: M.cy - M.h / 2 }, chip: document.getElementById('mins').textContent, state: Talk.S.state, text: m ? m.textContent : '' }; }, rect);
const apart = (a, b) => a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t, inside = (a) => a.l >= 0 && a.t >= 0 && a.r <= 1280 && a.b <= 800;

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  { // ---- A
    const { ctx, page, errs, asked } = await open(b);
    check(await until(page, () => Ears.state === 'on', 15000), 'A: she hears'); let s = await look(page); check(!s.muted && s.sign !== 'shut' && !s.btn, 'A: nothing of it while the mic is open: ' + JSON.stringify(s));
    // the build number's lower edge and the gap under it are not the chip's (a touch there had closed her mic)
    const edge = await page.evaluate((f) => { const R = eval(f), v = R('#ver'), m = R('#mins'), at = (y) => { const e = document.elementFromPoint(v.l + 14, y); return e ? e.id : ''; }; const out = []; for (let y = Math.floor(v.t); y < v.b + 5; y += 2) out.push(at(y)); return { out, mid: at((m.t + m.b) / 2), low: at(m.b + 6) }; }, rect);
    check(!edge.out.includes('mins') && edge.mid !== 'mins', 'A: build 146: the ring of minutes takes no touch: ' + JSON.stringify(edge));
    await page.evaluate(() => document.getElementById('mins').click()); await page.waitForTimeout(300); check(await page.evaluate(() => !Ears.muted), 'A: pressed, her mic stays open'); await page.evaluate(() => Talk.micMute(true)); check(await until(page, () => { const m = document.getElementById('micoff'); return Ears.muted && m && m.classList.contains('on'); }, 1500), 'A: a touch on the chip closes it and the button is there at once'); await page.waitForTimeout(700);
    s = await look(page); check(s.sign === 'shut' && /shut/.test(s.cls) && s.earOn > .95 && s.btnOn === 'visible 1.00' && /دقيقة/.test(s.chip) && /المايك مقفول ومش سامعة حد/.test(s.text), 'A: the crossed ear and the button: ' + JSON.stringify(s));
    check(inside(s.btn) && inside(s.ear) && s.btn.h >= 56 && s.btn.t >= s.eyes.b - 2 && apart(s.btn, s.mins) && apart(s.btn, s.ver) && apart(s.btn, s.ear), 'A: under her eyes, clear of everything: ' + JSON.stringify([s.btn, s.ear, s.eyes]));
    await page.screenshot({ path: path.join(SHOT, 'farida-mic-off.png') });
    // a touch on her face: no talk with nobody listening, the ear says no
    const o0 = await page.evaluate(() => Talk.S.openedAt || 0); await page.mouse.click(640, 200); await page.waitForTimeout(500); const jump = await page.evaluate(() => EarSign.el.classList.contains('jump')); await page.waitForTimeout(700);
    s = await look(page); check(jump && s.state === 'idle' && s.muted && o0 === await page.evaluate(() => Talk.S.openedAt || 0), 'A: a touch on her face opens no talk, the ear shakes: ' + jump + ' ' + s.state);
    for (const m of ['clock', 'weather']) {   // her other screens
      await page.evaluate((m) => FaridaUI.show(m, { keep: true }), m); await until(page, (m) => FaridaUI.mode === m, 4000, m); await page.waitForTimeout(1300); s = await look(page);
      const top = await page.evaluate(() => { const r = document.getElementById('micoff').getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!(e && e.closest('#micoff')); });
      check(s.sign === 'shut' && s.btnOn === 'visible 1.00' && inside(s.btn) && s.btn.h >= 46 && s.btn.r <= 245 && s.btn.t >= 646 && top && apart(s.btn, s.mins) && apart(s.btn, s.ver), 'A: on «' + m + '» too, and a finger reaches it: ' + JSON.stringify([s.btn, s.mins, s.ver, top]));
      await page.screenshot({ path: path.join(SHOT, 'farida-mic-off-' + m + '.png') });
    }
    await page.evaluate(() => FaridaUI.show('face')); await until(page, () => FaridaUI.mode === 'face', 4000); await page.waitForTimeout(900);
    check(asked.some((x) => /now=\d+-[a-z]+&mic=1/.test(x)), 'A: the house is told: ' + asked.slice(-3).join(' '));
    // two quick touches on the ear are one: it opens, and she isn't silenced by them (nor is her voice brought back)
    s = await look(page); await page.mouse.click(s.ear.l + s.ear.w / 2, s.ear.t + s.ear.h / 2); await page.waitForTimeout(130); await page.mouse.click(s.ear.l + s.ear.w / 2, s.ear.t + s.ear.h / 2); await page.waitForTimeout(700); check(await page.evaluate(() => !Ears.muted && !Shush.silent && Talk.S.state === 'idle'), 'A: a double touch on the ear only opens the mic');
    await page.evaluate(() => Talk.micMute(true)); await page.waitForTimeout(700); check((await look(page)).btnOn === 'visible 1.00', 'A: closed again');
    // a written line of hers has the place; his power button off and on; the dark of her sleep
    await page.evaluate(() => { const n = document.getElementById('note'); n.textContent = 'سطر مكتوب'; n.classList.add('on', 'say'); }); await page.waitForTimeout(1500); s = await look(page); check(s.sign === 'shut' && s.btnOn === 'visible 1.00' && s.btn.r <= 245 && s.btn.t >= 648 && apart(s.btn, s.ver) && s.earOn > .95, 'A: a written line shows: the button makes room in the corner, the ear stays: ' + JSON.stringify([s.btnOn, s.btn]));
    await page.evaluate(() => document.getElementById('note').classList.remove('on', 'say')); await page.waitForTimeout(1500); s = await look(page); check(s.btnOn === 'visible 1.00' && s.btn.w > 300, 'A: the line went: the button is big again: ' + JSON.stringify(s.btn));
    // build 90: a child draws on her with the mic closed: the button makes room for the drawing too
    await page.mouse.move(420, 420); await page.mouse.down(); for (let i = 1; i <= 20; i++) await page.mouse.move(420 + i * 20, 420 + Math.round(Math.sin(i / 3) * 40)); await page.mouse.up(); await page.waitForTimeout(1500); s = await look(page); check(s.btn.w < 200 && s.btn.r <= 245 && apart(s.btn, s.ver) && s.btnOn === 'visible 1.00', 'A: a drawing on her glass: the button is small in the corner: ' + JSON.stringify([s.btn, s.ver, s.btnOn]));
    await page.evaluate(() => { Ink.clear(); FaridaLiving.end('test', true); }); check(await until(page, () => !Ink.busy() && !FaridaLiving.busy, 12000), 'A: the drawing went'); await page.waitForTimeout(1300);
    await page.evaluate(() => window.onScreen(0)); await page.waitForTimeout(1200); s = await look(page); check(s.sign === '' && s.btnOn === 'hidden 0.00', 'A: his power button: nothing of it: ' + s.sign); await page.evaluate(() => window.onScreen(1)); check(await until(page, () => EarSign.S.last === 'shut' && document.getElementById('micoff').classList.contains('on'), 3000), 'A: the screen on again: it is back by itself: ' + JSON.stringify(await page.evaluate(() => [EarSign.S.last, EarSign.want(), window.FaridaAsleep, Ears.muted, Talk.S.asleep, FaridaUI.mode, Face.sleeping, document.getElementById('note').className, (document.getElementById('moSlot') || {}).className])));
    await page.evaluate(() => { Lamp.dark = true; document.body.classList.add('lightsout'); }); await page.waitForTimeout(1500); s = await look(page); check(s.sign === '' && s.btnOn === 'hidden 0.00', 'A: in the dark of her sleep nothing shines: ' + s.sign); await page.evaluate(() => { Lamp.dark = false; document.body.classList.remove('lightsout'); }); check(await until(page, () => EarSign.S.last === 'shut', 3000), 'A: the light again: back');
    // build 80: the Wi-Fi was off and she opened it (Wifi.java): a line under her eyes says so; not on a screen that is off
    const line = () => page.evaluate(() => { const n = document.getElementById('note'); return n.classList.contains('on') ? n.textContent : ''; });
    await page.evaluate(() => onWifi('back', 4)); check(/^الواي فاي كان مقفول، فتحته تاني$/.test(await line()), 'A: the Wi-Fi is back: ' + await line()); check(await until(page, () => !document.getElementById('note').classList.contains('on') || !/الواي فاي/.test(document.getElementById('note').textContent), 7000), 'A: and the line goes by itself');
    await page.evaluate(() => { window.FaridaAsleep = true; onWifi('stuck', 0); window.FaridaAsleep = false; }); check(!/الواي فاي/.test(await line()), 'A: nothing is written with her screen off'); await page.evaluate(() => onWifi('stuck', 0)); check(/افتحوه من إعدادات التابلت/.test(await line()), 'A: it does not open: he is told where'); await page.evaluate(() => onWifi('', 1)); await page.evaluate(() => { document.getElementById('note').classList.remove('on'); });
    // build 114: a line of hers went as his finger came down: the button had just left that place. It opens all the same; later on, a touch there is a touch on her face
    for (const late of [false, true]) {
      await page.evaluate(() => { if (!Ears.muted) Talk.micMute(true); const n = document.getElementById('note'); n.textContent = 'سطر'; n.classList.add('on', 'say'); }); await until(page, () => document.getElementById('micoff').classList.contains('min') && document.getElementById('micoff').classList.contains('on'), 4000); await page.waitForTimeout(1700); s = await look(page);
      await page.evaluate(() => { document.getElementById('note').classList.remove('on', 'say'); EarSign.look(true); }); await until(page, () => !document.getElementById('micoff').classList.contains('min'), 3000); if (late) await page.waitForTimeout(2000);
      await page.mouse.click(s.btn.l + s.btn.w / 2, s.btn.t + s.btn.h / 2); await page.waitForTimeout(900); check(await page.evaluate(() => Ears.muted) === late, 'A: the button left from under the finger' + (late ? ', long ago: her face' : ': it opens') + JSON.stringify(s.btn));
    }
    // her page loaded again (an update, a restart)
    await page.reload(); check(await until(page, () => window.Ears && Ears.muted && window.EarSign && EarSign.S.last === 'shut', 12000), 'A: loaded again: still closed, and still seen'); await page.waitForTimeout(700); s = await look(page);
    for (let k = 0, was = ''; k < 20 && was !== JSON.stringify(s.btn); k++) { was = JSON.stringify(s.btn); await page.waitForTimeout(950); s = await look(page); }   // (just loaded: a line of hers comes and goes, and the button is small or big by it: touched where it stands still)
    await page.mouse.click(s.btn.l + s.btn.w / 2, s.btn.t + s.btn.h / 2); await page.waitForTimeout(800); s = await look(page); check(!s.muted && s.sign === '' && s.btnOn === 'hidden 0.00' && /دقيقة/.test(s.chip) && s.state === 'idle', 'A: a touch on the button opens it, all of it goes: ' + JSON.stringify(s));
    check(await until(page, () => { const n = Ears.n; return Ears.state === 'on' && n > 50; }, 8000), 'A: she hears again');
    await page.evaluate(() => Talk.micMute(true)); await page.waitForTimeout(700); s = await look(page); await page.mouse.click(s.ear.l + s.ear.w / 2, s.ear.t + s.ear.h / 2); await page.waitForTimeout(500); s = await look(page); check(!s.muted && s.state === 'idle', 'A: a touch on the ear opens it: ' + JSON.stringify([s.muted, s.state]));
    check(!errs.length, 'A: ' + errs.join(' | ')); await ctx.close();
  }
  { // ---- B
    const { ctx, page, errs, asked, act } = await open(b); await until(page, () => Ears.state === 'on', 15000);
    for (const [cmd, off] of [['mic_off', true], ['mic_on', false]]) {
      act.v = { id: 9000000000 + (off ? 1 : 2), cmd, arg: '' }; check(await until(page, (off) => Ears.muted === off, 9000, off), 'B: his phone: ' + cmd); const n = asked.length;
      check(await (async () => { for (let i = 0; i < 60; i++) { if (asked.slice(n).some((x) => /&mic=1/.test(x) === off && /now=/.test(x))) return true; await page.waitForTimeout(100); } return false; })(), 'B: the house knows it: ' + asked.slice(-2).join(' '));
    }
    check(!errs.length, 'B: ' + errs.join(' | ')); await ctx.close();
  }
  { // ---- C
    const { ctx, page, errs } = await open(b, { faridaMicOff: '1' }); check(await until(page, () => window.Ears && Ears.state === 'on', 15000), 'C: her page is up'); await page.waitForTimeout(1500);
    const s = await look(page); check(!s.muted && s.sign !== 'shut' && await page.evaluate(() => !localStorage.getItem('faridaMicOff')), 'C: closed since an older build: opened by this one: ' + JSON.stringify([s.muted, s.sign]));
    check(!errs.length, 'C: ' + errs.join(' | ')); await ctx.close();
  }
  await b.close(); console.log(fails.length ? fails.map((x) => ' - ' + x).join('\n') + '\n' + fails.length + ' failed' : 'no errors'); process.exit(fails.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
