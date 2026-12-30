// Dec 30 (he said «شيل النقطة والصح وكلمة آخر النسخة … في كل الdevices»): Settings shows only «الإصدار N», no «·», no «الواجهة»,
// no ✓, no «آخر نسخة» / «فيه أحدث»; the house's version file is still asked first at home (the update banner).
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [vc, from] of [[5, 'gh'], [12, 'house']]) {
    const p = await b.newPage({ viewport: { width: 412, height: 915 } }); let asked = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await require('./route.js')(p);
    await p.route('https://raw.githubusercontent.com/**', (r) => { asked.push('gh'); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ versionCode: vc }) }); });
    await p.route('http://192.168.9.9:8974/**', (r) => { asked.push('house'); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ versionCode: vc }) }); });
    if (from === 'house') await p.addInitScript(() => localStorage.setItem('lanBase', 'http://192.168.9.9:8974'));
    await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
    await p.click('.nav [data-t=settings]'); await p.waitForTimeout(2000);
    const t = (await p.$eval('#upd b', (e) => e.textContent)).trim();
    if (!/^الإصدار \d+$/.test(t)) errs.push(vc + ': «' + t + '»');
    if (asked[0] !== from) errs.push(vc + ' asked ' + asked.join(','));
    if (vc === 5) await p.screenshot({ path: require('os').tmpdir() + '/cc-latest.png' });
    await p.close();
  }
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
