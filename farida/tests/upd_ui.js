// The new build on its way (Dec 31): the same words and a live percent in every app of hers, only over her idle face. Run: node farida/tests/upd_ui.js («no errors»)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), SRC = fs.readFileSync(path.join(__dirname, '../app/src/main/assets/upd.js'), 'utf8'), bad = [];
const ok = (v, t) => { if (!v) bad.push(t); };
(async () => {
  const b = await chromium.launch();
  for (const v of [{ width: 1280, height: 800 }, { width: 780, height: 360 }, { width: 360, height: 780 }]) {
    const p = await b.newPage({ viewport: v }); p.on('pageerror', (e) => bad.push(String(e))); await p.setContent('<body>face</body>'); await p.evaluate(() => { window.__u = ''; window.__t = 1e12; Date.now = () => __t; window.setInterval = () => 0; window.FaridaNative = { upd: () => __u }; window.Talk = { state: 'idle' }; window.FaridaUI = { mode: 'face' }; });
    await p.evaluate(SRC); const go = (u) => p.evaluate((u) => { __u = u && u !== 'in' ? u * 750000 + '/75000000' : u; __t += 1000; FaridaUpd.step(); __t += 1000; FaridaUpd.step(); const e = document.getElementById('updCard'); return e ? e.innerText.replace(/\s+/g, ' ').trim() : ''; }, u);
    ok(await go('') === '', 'nothing when nothing comes'); ok(await go('36') === 'فريدة الجديدة بتنزل 36% 27 من 75 ميجا', 'its words, the megabytes: ' + await go('36')); const g = await go('56'); ok(/^فريدة الجديدة بتنزل 56% 42 من 75 ميجا فاضل حوالي \d+ ثانية$/.test(g), 'live, and how long is left: ' + g);
    const r = await p.evaluate(() => { const a = document.querySelector('#updCard h1').getBoundingClientRect(), c = document.querySelector('#updCard p').getBoundingClientRect(), u = document.querySelector('#updCard i').getBoundingClientRect(); return u.width > 100 && u.height > 5 && a.left >= 0 && a.right <= innerWidth && a.top >= 0 && c.bottom <= innerHeight; }); ok(r, 'it fits ' + v.width); if (process.env.SHOT) await p.screenshot({ path: path.join(process.env.SHOT, 'upd-' + v.width + '.png') });
    ok(await go('in') === 'فريدة الجديدة بتتركّب ثواني وراجعة', 'then the install');
    await p.evaluate(() => { Talk.state = 'open'; }); ok(await go('40') === '', 'never over a talk'); await p.evaluate(() => { Talk.state = 'idle'; FaridaUI.mode = 'cams'; }); ok(await go('41') === '', 'nor the cameras'); await p.evaluate(() => { FaridaUI.mode = 'face'; window.FaridaMeet = { on: true }; }); ok(await go('42') === '', 'nor a meeting'); await p.evaluate(() => { FaridaMeet.on = false; window.Face = { sleeping: true }; }); ok(await go('43') === '', 'nor her sleep'); await p.evaluate(() => { Face.sleeping = false; });
    ok(await go('44') !== '', 'back over her face'); await p.click('#updCard'); ok(await go('45') === '', 'a finger puts it away'); for (let i = 0; i < 4; i++) await go(''); ok(await go('5') !== '', 'the next build shows again'); await p.close();
  }
  const q = await b.newPage(); await q.setContent('<body></body>'); await q.evaluate(SRC); ok(await q.evaluate(() => !window.FaridaUpd), 'an app of before (no count): nothing'); await b.close();
  console.log(bad.length ? 'FAIL\n- ' + bad.join('\n- ') : 'no errors'); process.exit(bad.length ? 1 : 0);
})();
