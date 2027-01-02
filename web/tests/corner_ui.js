// Jan 2, 2027 (he sent a photo of the TV: «عايز نفس الستايل دوت على موبايل الادمن»): the weather, the time big, the date at the top of «الرئيسية»; each a finger's size and opens its own page; no sky known = no empty place
const { chromium } = require('playwright'), os = require('os'), path = require('path');
(async () => {
  const b = await chromium.launch(), errs = [], ok = (c, w) => { if (!c) errs.push(w); };
  for (const [light, sky] of [[false, [20, 'clear']], [true, [12, 'rain']], [false, null]]) {
    const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 }); p.on('pageerror', (e) => errs.push(e.message)); const at = ' (' + (sky ? sky[1] : 'none') + ')';
    await p.addInitScript(({ light, sky }) => {
      localStorage.setItem('theme', light ? 'light' : 'dark'); const t = Date.now() / 1000; localStorage.setItem('wxFull', sky ? JSON.stringify({ at: Date.now(), w: { now: { t: sky[0], feels: sky[0] - 1, hum: 60, wind: 9, kind: sky[1] }, air: { aqi: 60 },
        hours: Array.from({ length: 24 }, (_, i) => ({ h: String((14 + i) % 24).padStart(2, '0') + ':00', t: 20 - i % 6, kind: i % 4 ? 'partly' : sky[1], pop: i * 4 })), days: Array.from({ length: 7 }, (_, i) => ({ d: '2027-01-0' + (2 + i), hi: 20 + i % 3, lo: 9, kind: i % 2 ? 'cloudy' : 'clear', pop: i * 9, rise: '06:51', set: '17:05' })) } }) : 'null');
      const D0 = Date, off = new D0(2027, 0, 2, 12, 51, 5) - D0.now(); window.Date = class extends D0 { constructor(...a) { if (a.length) super(...a); else super(D0.now() + off); } static now() { return D0.now() + off; } };
      window.__hb = { t: Date.now() / 1000, agent: 'abc1234', problems: [], today_mb: 900, month_mb: 5000, net_on: 7, sky }; localStorage.setItem('houseHB', JSON.stringify(window.__hb));
      window.fetch = ((of) => (u, o) => String(u).includes('-hb/json') ? Promise.resolve(new Response(JSON.stringify({ event: 'message', time: Math.floor(Date.now() / 1000), message: JSON.stringify(window.__hb) }) + '\n')) : String(u).includes('ntfy.sh') ? Promise.resolve(new Response('')) : of(u, o))(window.fetch.bind(window));
      window.Native = new Proxy({}, { get: (_, k) => k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'ok', versionCode: 165, uiVersion: 1, queue: 0 }) : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' || k === 'getQuestion' ? () => '' : k === 'isAirplane' ? () => false : k === 'tagWatchAllowed' ? () => true : () => undefined });
    }, { light, sky });
    await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(3500);
    const s = await p.evaluate(() => ['cnwx', 'cntime', 'cndate'].map((i) => { const e = document.getElementById(i), r = e.getBoundingClientRect(); return { x: e.textContent, t: r.top, b: r.bottom, r: Math.round(r.right), h: r.height, f: parseFloat(getComputedStyle(e).fontSize), on: !!r.width }; }).concat({ title: document.querySelector('.hmain').getBoundingClientRect().top }));
    ok(s[1].x === '12:51 PM' && s[2].x === 'Saturday, 2 January', 'the time and the date as the TV says them: ' + s[1].x + ' | ' + s[2].x + at); ok(s[0].on === !!sky && (!sky || s[0].x === sky[0] + '°'), 'the sky: ' + JSON.stringify(s[0]) + at);
    const l = s.slice(0, 3).filter((x) => x.on); ok(l.every((x, i) => x.h >= 44 && x.r === l[0].r && (!i || x.t >= l[i - 1].b - 5)) && s[1].f > s[0].f && s[0].f > s[2].f && s[2].b <= s[3].title + 1, 'one under the other, a size to touch, clear of the title: ' + JSON.stringify(s) + at);
    for (const [w, h, top] of [[360, 600, 0], [360, 640, 30]]) { await p.setViewportSize({ width: w, height: h }); await p.evaluate((t) => { const c = document.querySelector('.cncor'); c.style.top = t ? 'calc(' + t + 'px + 18px)' : ''; const H = document.querySelector('.oneui-head'); H.style.minHeight = t ? 220 + t + 'px' : ''; }, top); await p.waitForTimeout(200);
      const m = await p.evaluate(() => { const R = (q) => document.querySelector(q).getBoundingClientRect(), d = R('#cndate'), t = R('.hmain'); return [Math.round(d.bottom), Math.round(t.top), Math.round(R('.cncor').left)]; }); ok(m[0] <= m[1] + 1 && m[2] >= 0, 'a small screen ' + w + 'x' + h + ' (+' + top + '): clear of the title: ' + m + at); }
    await p.setViewportSize({ width: 412, height: 915 }); await p.evaluate(() => { document.querySelector('.cncor').style.top = ''; document.querySelector('.oneui-head').style.minHeight = ''; }); await p.waitForTimeout(200);
    const shot = (n) => p.screenshot({ path: path.join(os.tmpdir(), 'cc-corner-' + n + (light ? '-light' : '') + '.png') }); if (sky) await shot('home');
    for (const [id, cls, need] of [['cntime', 'cnclock', /12:51/], ['cndate', 'cncal', /2027/], ['cnwx', 'cnwx', /الأسبوع/]]) { if (id === 'cnwx' && !sky) continue; await p.click('#' + id); await p.waitForTimeout(700);
      const q = await p.evaluate((c) => { const e = document.querySelector('.sheet.' + c); return e && { t: e.textContent, wide: e.scrollWidth - e.clientWidth, back: !!document.querySelector('.sheetback.show') }; }, cls); ok(q && need.test(q.t) && q.wide <= 1 && q.back, id + ' opens its page: ' + JSON.stringify(q).slice(0, 300) + at); if (sky) await shot(cls);
      if (cls === 'cnwx') ok(/3 PM/.test(q.t) && !/NaN|undefined|null/.test(q.t), 'the hours in words: ' + q.t.slice(0, 200));
      if (cls === 'cncal') { const n = await p.evaluate(() => [document.querySelectorAll('.cngrid button').length, document.querySelector('.cngrid .today').textContent.startsWith('2')]); ok(n[0] === 31 && n[1], 'the month: ' + n); await p.click('.cnmon [data-c="1"]'); ok(await p.evaluate(() => document.querySelectorAll('.cngrid button').length) === 28, 'the next month'); }
      await p.click('.sheetback button'); await p.waitForTimeout(700); ok(await p.evaluate((c) => !document.querySelector('.sheet.' + c), cls) && await p.evaluate(() => !!document.getElementById('cntime')), id + ': «رجوع» is the first page' + at); }
    await p.close();
  }
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
