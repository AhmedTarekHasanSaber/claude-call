// Dec 30, rule 11 (one version number for all the apps): Settings shows «الإصدار N · الواجهة M» and «✓ آخر نسخة» when N is
// the RELEASE number (the highest of every app's dist file, Dec 30) (the house's own first at home, GitHub away), else «فيه أحدث: M».
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [vc, from, want, other] of [[5, 'gh', /✓ آخر نسخة/, 5], [9, 'gh', /فيه أحدث: 9/, 3], [12, 'house', /فيه أحدث: 12/, 2], [5, 'gh', /فيه أحدث: 7/, 7]]) {
    const p = await b.newPage({ viewport: { width: 412, height: 915 } }); let asked = [];
    p.on('pageerror', (e) => errs.push(e.message));
    await require('./route.js')(p);
    await p.route('https://raw.githubusercontent.com/**', (r) => { asked.push('gh'); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ versionCode: /\/version\.json/.test(r.request().url()) ? vc : other }) }); });
    await p.route('http://192.168.9.9:8974/**', (r) => { asked.push('house'); r.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ versionCode: /\/version\.json/.test(r.request().url()) ? vc : other }) }); });
    if (from === 'house') await p.addInitScript(() => localStorage.setItem('lanBase', 'http://192.168.9.9:8974'));
    await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1500);
    await p.click('.nav [data-t=settings]'); await p.waitForTimeout(2000);
    const t = await p.$eval('#upd b', (e) => e.textContent);
    if (!want.test(t)) errs.push(vc + ': ' + t);
    if (asked[0] !== from) errs.push(vc + ' asked ' + asked.join(','));
    if (vc === 9) await p.screenshot({ path: require('os').tmpdir() + '/cc-latest.png' });
    await p.close();
  }
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
