// news.js on her real page (build 146, Dec 28: his morning brief and the news with pictures): Chromium, a made-up house with a made-up bulletin of short tones.
// A: 8:30, his face comes after the night: her sun, then the bulletin instead of the silent card; the home part only when he is alone; pictures, eyes, buttons; to its end, once a day.
// B: what makes her wait and go on by herself (a talk, another page, the cameras), what ends it (✕, a meeting), «كفاية» and «اللي بعده»; not ready = the card as before.
// Run: node farida/tests/news_ui.js  (ONLY=A|B, SHOT=<dir>, VERBOSE=1; ends with «no errors»)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets'), WEBAPP = path.join(__dirname, '..', '..', 'web', 'app'), SHOT = process.env.SHOT || '', ONLY = process.env.ONLY || 'AB';
const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', woff2: 'font/woff2', json: 'application/json', wasm: 'application/wasm', png: 'image/png', svg: 'image/svg+xml' };
const fails = [], check = (ok, what) => { if (!ok) fails.push(what); if (process.env.VERBOSE) console.log((ok ? '  ok  ' : ' BAD  ') + String(what).slice(0, 300)); };
const until = async (page, fn, ms, arg) => { const t = Date.now(); for (;;) { if (await page.evaluate(fn, arg).catch(() => false)) return true; if (Date.now() - t > (ms || 6000)) return false; await page.waitForTimeout(40); } };
function wav(sec) { const R = 16000, n = Math.round(sec * R), b = Buffer.alloc(44 + n * 2); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(9000 * Math.sin(2 * Math.PI * 330 * i / R)), 44 + i * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(R, 24); b.writeUInt32LE(R * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40); return b; }
const K = (n) => String(n).padStart(16, '0'), it = (k, i, h, o) => Object.assign({ k, h, say: h + ' كلام الخبر', more: 'تفاصيل ' + h, src: k === 'hello' || k === 'house' || k === 'bye' ? '' : 'بي بي سي', s: [K(i)], pic: '' }, o);
const ITEMS = [it('hello', 1, 'صباح الخير'), it('house', 2, 'البيت وانت نايم', { priv: 1 }), it('usd', 9, '53.96 جنيه، نازل', { usd: { p: 53.96, d1: .08, d7: -.29, d30: -.58, dir: 'down', l: [[-30, 54.54], [-20, 54.12], [-11, 54.19], [-7, 54.25], [-3, 53.88], [0, 53.96]] } }), it('eg', 3, 'قطار سريع جديد بين القاهرة والإسكندرية', { pic: K(3) }), it('world', 4, 'محادثات سلام جديدة تبدأ في جنيف بعد شهور من التوقف وضغط دولي كبير', { pic: K(4) }), it('ai', 5, 'نموذج جديد من OpenAI يكتشف أدوية', { s: [K(5), K(6)] }), it('ea', 8, 'ليه مشاريع معمارية المؤسسات بتقف'), it('sec', 7, 'اختراق بنك أوروبي وتسريب بيانات عملاء', { pic: K(7) }), it('bye', 8, 'يومك جميل')];
const PIC = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="630"><defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="#e98b4a"/><stop offset="1" stop-color="#2b4c86"/></linearGradient></defs><rect width="1120" height="630" fill="url(#a)"/><circle cx="700" cy="250" r="120" fill="#ffe2a8"/><path d="M0 630 300 330 520 520 760 280 1120 630Z" fill="#1c2f55"/></svg>');

async function open(b, o) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, timezoneId: 'Africa/Cairo', hasTouch: true }), page = await ctx.newPage(), errs = [], seen = { told: 0, asks: [] };
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/502|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); if (process.env.LOG && /news|morning/.test(m.text())) console.log('   ' + m.text()); });
  await page.route('https://farida.app/**', (route) => {
    const u = new URL(route.request().url()), p = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html', json = (x) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(x) });
    if (p.startsWith('nas/')) {
      const q = p.slice(4); if (route.request().method() === 'POST') return json({ ok: true });
      if (q === 'farida/news.json') { if (u.searchParams.get('told')) seen.told++; return json({ day: '2026-12-20', ready: o.ready !== false, items: o.ready === false ? [] : ITEMS }); }
      const m = /^farida\/news\/(\d{16})\.(ogg|jpg)$/.exec(q); if (m) { seen.asks.push(m[2] + +m[1]); return m[2] === 'ogg' ? route.fulfill({ status: 200, contentType: 'audio/ogg', body: wav(o.sec || 1) }) : route.fulfill({ status: 200, contentType: 'image/svg+xml', body: PIC }); }
      if (q === 'farida/events') return json({ now: Date.now() / 1000, items: [] }); if (q === 'farida/people' || q === 'farida/out') return json([]); if (q === 'farida/board.json') return json({ days: [], star: 0, x: 0 });
      if (q === 'farida/home.json') return json({ t: Date.now() / 1000, app: 79, weather: { now: { t: 18, feels: 18, hum: 60, wind: 8, wdir: 10, code: 2, kind: 'partly', day: 1 }, hours: [], days: [{ d: '2026-12-20', hi: 21, lo: 11 }] } }); if (q === 'farida/conf.json') return json({ v: 3, key: 'KEY', voice: 'Aoede', call: 'كابتن' }); return route.fulfill({ status: 502, contentType: 'application/json', body: '{}' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, '')); if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript(require('./fake_live.js'));
  await page.addInitScript(() => {
    const N = (window.FaridaNative = { version: () => 146, diag: () => JSON.stringify({ bat: { level: 80, charging: true, plugged: 'ac', temp: 31 }, net: { type: 'wifi', via: 'lan', at: Date.now(), h24: true }, mob: 0, lux: -1, t: Date.now() }), owner: () => true, lux: () => -1, away: () => '', screenOn: () => true, savePhoto: () => 'ok', tsState: () => '{"state":"Running"}', pageError: () => {}, meetState: () => '{"on":0}' });
    for (const k of ['cams', 'camsClose', 'update', 'brightness', 'log', 'audioMode', 'silent', 'ready', 'diagNow', 'eyes', 'seenNow', 'tts', 'meetDel', 'meetStart', 'meetStop']) N[k] = N[k] || (() => {});
    try { localStorage.setItem('whatsnew', JSON.stringify({ seen: 999, v: 999 })); } catch (e) {}
    window.__src = []; const st = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function () { window.__src.push({ dur: this.buffer ? this.buffer.duration : 0, at: performance.now() }); return st.apply(this, arguments); };
  });
  await page.goto('https://farida.app/index.html?nofx&day&noears&nofaces');
  check(await until(page, () => window.FaridaNews && window.FaridaMorning && window.Talk && Talk.S.conf && Talk.S.conf.key && window.Face && !Face.sleeping, 20000), 'she is up');
  await page.evaluate(() => { try { localStorage.setItem('faridaNews', '{}'); } catch (e) {} FaridaNews.reset(); const t0 = Date.now(), base = new Date(2026, 11, 20, 8, 30).getTime(); FaridaPlug.clock = () => new Date(base + Date.now() - t0); FaridaMorning.pace = .3; window.__alone = false; FaridaHis.alone = () => window.__alone; if (window.FaridaWhatsNew) FaridaWhatsNew.busy = () => false; });
  await page.evaluate(() => FaridaNews.load()); await page.waitForTimeout(1500); return { ctx, page, errs, seen };
}
const comes = (page) => page.evaluate(() => { window.__see = setInterval(() => FaridaPlug.emit('seen', { who: 'owner', name: 'كابتن', pid: 'p1' }), 400); });
const st = (page) => page.evaluate(() => FaridaNews.state), k = (page, x, ms) => until(page, (x) => { const s = FaridaNews.state; return s && s.k === x && !s.waits; }, ms || 9000, x);
const press = (page, n) => page.evaluate((n) => { document.querySelector('#screen-news [data-n=' + n + ']').click(); }, n);

(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }), errs = [];
  async function A() {
    const { page, errs: E, seen, ctx } = await open(b, { sec: SHOT ? 3 : 1.6 }), shot = async (n) => { if (SHOT) { await page.waitForTimeout(1500); await page.screenshot({ path: path.join(SHOT, 'news-' + n + '.png') }); } };
    await page.evaluate(() => { window.__alone = true; }); await comes(page); check(await k(page, 'hello', 15000), 'his face after the night: the bulletin begins: ' + JSON.stringify(await page.evaluate(() => [FaridaNews.state, FaridaNews.no, FaridaMorning.blocked(), FaridaUI.mode])));
    check(await until(page, () => FaridaPlug.shown() === 'news' && FaridaSongs.held() === '' && FaridaNews.on, 5000), 'on its own page'); await shot('hello');
    check(await until(page, () => /18/.test(document.querySelector('#screen-news .nmore').textContent), 2000), 'the weather is written, in his digits'); check(await k(page, 'house'), 'the home part, for him alone'); await shot('house');
    check(await k(page, 'usd'), 'the dollar, before the news'); await until(page, () => document.querySelector('#screen-news .npic.on .usd .uday'), 3000); await page.waitForTimeout(500); await shot('usd');
    const u = await page.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), q = r('#screen-news .npic.on .usd .uday'), x = r('#screen-news .ntext'), y = r('#screen-news .nbtn'); return { t: document.querySelector('#screen-news .npic.on .usd').innerText, m: document.querySelector('#screen-news .nmore').textContent, ok: q.bottom <= 800 && r('#screen-news .npic.on .usd .up').top >= 0 && x.bottom <= y.top, say: FaridaNews.usd(), sure: FaridaSure.of('الدولار بكام النهارده؟') + FaridaSure.of('سعر الدولار كام') }; });
    check(/53\.96/.test(u.t) && /نازل/.test(u.t) && /أرخص 0\.29 جنيه عن الأسبوع/.test(u.m) && /أغلى 0\.08/.test(u.m) && u.ok, 'its price, its way, its month: ' + JSON.stringify(u)); check(/53\.96/.test(u.say) && u.sure.split('سعر الصبح').length === 3, 'asked for by voice: the same price: ' + u.sure);
    check(await k(page, 'eg'), 'Egypt'); check(await until(page, () => /url\(/.test((document.querySelector('#screen-news .npic.on i') || { style: {} }).style.backgroundImage || ''), 3000), 'its picture'); await shot('eg');
    const g = await page.evaluate(() => { const r = (s) => { const q = document.querySelector(s).getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; }; return { text: r('#screen-news .ntext'), btn: r('#screen-news .nbtn'), spot: r('#screen-news .eyespot'), ver: r('#ver'), src: document.querySelector('#screen-news .nsrc').textContent }; });
    check(g.text[1] >= g.spot[3] && g.text[3] <= g.btn[1] && g.text[2] <= 1280 && /بي بي سي/.test(g.src), 'nothing over another: ' + JSON.stringify(g));
    check(await k(page, 'world'), 'the world'); await shot('world'); const g2 = await page.evaluate(() => [document.querySelector('#screen-news .ntext').getBoundingClientRect().bottom, document.querySelector('#screen-news .nbtn').getBoundingClientRect().top]); check(g2[0] <= g2[1], 'a long headline stays over the buttons: ' + g2);
    check(await k(page, 'ai'), 'AI'); await shot('ai'); check(await k(page, 'ea'), 'enterprise architecture'); await shot('ea'); check(await k(page, 'sec'), 'hacks'); check(await k(page, 'bye'), 'the end'); check(await until(page, () => !FaridaNews.open && FaridaUI.mode === 'face', 6000), 'her face again');
    check(seen.told > 0, 'the house knows he heard it'); await page.waitForTimeout(3000); check(!(await st(page)) && (await page.evaluate(() => FaridaPlug.shown() !== 'morning')), 'once a day, and no silent card after it');
    check(await page.evaluate((d) => __src.filter((s) => Math.abs(s.dur - d) < .1).length, SHOT ? 3 : 1.6) === 10, 'every sound once'); errs.push(...E); await ctx.close();
  }
  async function B() {
    const { page, errs: E, ctx } = await open(b, { sec: 5 }); await comes(page); check(await k(page, 'hello', 15000), 'begins');
    await press(page, 'next'); check(await k(page, 'usd'), 'the home part'); await press(page, 'next'); check(await k(page, 'eg'), 'somebody else is there too: the home part is passed over');
    await page.evaluate(() => { window.__t = Object.getOwnPropertyDescriptor(Talk, 'state'); Talk.open(null, null, 'tap'); }); check(await until(page, () => FaridaNews.state && FaridaNews.state.waits === 'talk', 4000), 'a talk opens: she waits');
    check(await page.evaluate(() => /news_bulletin/.test(FaridaPlug.contextLine())), 'she knows which story it was'); await page.evaluate(() => Talk.close('test')); check(await k(page, 'eg', 9000), 'and goes on after it by herself');
    await page.evaluate(() => FaridaUI.show('clock')); check(await until(page, () => FaridaNews.state && FaridaNews.state.waits === 'screen', 4000), 'another page: waits'); await page.evaluate(() => FaridaUI.show('face')); check(await k(page, 'eg', 12000), 'her face again: goes on');
    await page.evaluate(() => FaridaPlug.emit('pause', {})); check((await st(page)).waits === 'cameras', 'the cameras: waits'); await page.evaluate(() => FaridaPlug.emit('resume', {})); check(await k(page, 'eg', 9000), 'goes on');
    await press(page, 'wait'); check((await st(page)).waits === 'finger', 'his finger: waits'); await page.waitForTimeout(3500); check((await st(page)).waits === 'finger', '… and stays so'); await press(page, 'wait'); check(await k(page, 'eg'), 'his finger again: goes on');
    check(await page.evaluate(() => { const q = (t) => JSON.stringify(FaridaNews.asked(t)); return q('اللي بعده') === '{"next":true}' && q('كفاية يا فريدة') !== '{"play":true}' && q('خلاص كفاية') === '{"stop":true}' && q('كفاية أخبار') === '{"stop":true}'; }), 'his words while it plays');
    await page.evaluate(() => FaridaNews.act({ next: true })); check(await k(page, 'world'), 'the next one'); await press(page, 'stop'); check(await until(page, () => !FaridaNews.open && FaridaUI.mode === 'face', 5000), '✕ ends it');
    const L = await page.evaluate(() => { const y = ['قوليلي الأخبار', 'يا فريدة قوليلي الأخبار', 'شغلي النشرة', 'عايز نشرة الأخبار', 'احكيلي أخبار النهارده', 'النشرة يا فريدة', 'هاتي أخبار العالم', 'عايز اسمع الأخبار'], n = ['إيه الأخبار؟', 'الأخبار إيه؟', 'قوليلي أخبار الأهلي', 'قوليلي نشرة الجو', 'أخبارك إيه', 'قوليلي أخبار البيت', 'كملي', 'كفاية', 'بحبك يا فريدة', 'مش عايز اسمع الأخبار دلوقتي', 'شغلي قناة الأخبار', 'شغلي الأخبار على التلفزيون', 'قوليلي الأخبار عن غزة']; return y.filter((t) => !(FaridaNews.asked(t) || {}).play).concat(n.filter((t) => FaridaNews.asked(t))); }); check(!L.length, 'his words: ' + L);
    check(await page.evaluate(() => /جنيف/.test(FaridaNews.details('محادثات جنيف')) && !/البيت/.test(FaridaNews.details('البيت'))), 'the details of a story, never of the home part');
    check(await page.evaluate(() => FaridaNews.go('voice')), 'asked for again: begins'); check(await k(page, 'hello'), 'from its start'); await page.evaluate(() => { const h = FaridaSongs.held; window.__un = () => { FaridaSongs.held = h; }; FaridaNews.wait('finger'); FaridaSongs.held = () => 'silent'; FaridaNews.resume(); window.__n = __src.length; });
    await page.waitForTimeout(1200); check((await st(page)).waits === 'silent' && (await page.evaluate(() => __src.length === __n)), 'silent: not a sound, whatever is pressed'); await press(page, 'next'); await page.waitForTimeout(600); check(await page.evaluate(() => __src.length === __n), 'nor by «next»');
    await page.evaluate(() => __un()); check(await until(page, () => FaridaNews.on, 8000), 'not silent any more: goes on'); await page.evaluate(() => FaridaNews.stop('test'));
    errs.push(...E); await ctx.close();
    const c = await open(b, { ready: false }); await comes(c.page); check(await until(c.page, () => FaridaPlug.shown() === 'morning', 15000), 'not ready: the card as it was'); check(!(await st(c.page)), 'no bulletin'); errs.push(...c.errs); await c.ctx.close();
  }
  await Promise.all([ONLY.includes('A') && A(), ONLY.includes('B') && B()]);
  await b.close(); if (errs.length) fails.push(...errs.slice(0, 6)); if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); } console.log('no errors');
})().catch((e) => { console.log('FAIL ' + e.stack); console.log(fails.join('\n')); process.exit(1); });
