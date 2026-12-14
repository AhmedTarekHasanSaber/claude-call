const { chromium } = require('playwright');
// Dec 15 he said the phone's own problems (Gemini 1011, «المايك مكانش بيوصل صوت») never went away, never turned green
// and did nothing on a tap: a later call that worked turns one green, «سيبها» takes it away, and a session whose mic
// never opened (a hello held while it rang) is not a mic problem
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (setup) => {
    const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.addInitScript(() => { const of = window.fetch.bind(window); window.fetch = async (u, o) => { u = String(u); if (/ntfy|\/cc\//.test(u)) throw new TypeError('Failed to fetch'); return of(u, o); }; });
    await p.addInitScript(setup);
    await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1800);
    await p.click('.nav [data-t=settings]'); await p.waitForTimeout(700); await p.evaluate(() => document.querySelector('#issues').click()); await p.waitForTimeout(900); return p;
  };
  const rows = (p) => p.$$eval('#isphone .probrow', (a) => a.map((e) => (e.classList.contains('solved') ? 'OK ' : 'BAD ') + e.textContent.replace(/\s+/g, ' ').trim()));
  // 1. what he had: a Gemini 1011 from yesterday, and a «mic» record from a session whose mic never opened
  let p = await open(() => { if (sessionStorage.getItem('x')) return; sessionStorage.setItem('x', 1);
    localStorage.setItem('lastGeminiError', JSON.stringify({ ts: Date.now() - 16 * 3600e3, reason: 'Internal error occurred.', code: 1011, where: 'mid-call', seconds: 1 }));
    localStorage.setItem('lastCallDiag', JSON.stringify({ ts: Date.now() - 3600e3, micMax: 0, micChunks: 0, heard: 0 })); });
  let r = await rows(p);
  if (r.length !== 1 || !r[0].startsWith('BAD') || !r[0].includes('1011')) errs.push('1: ' + JSON.stringify(r));
  await p.click('#isphone [data-pdrop=gem]'); await p.waitForTimeout(400);
  r = await rows(p); const left = await p.evaluate(() => [localStorage.getItem('lastGeminiError'), !!document.querySelector('#isclr')]);
  if (r.length || left[0] || left[1]) errs.push('1 after سيبها: ' + JSON.stringify([r, left]));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-phoneiss1.png' }); await p.close();
  // 2. a call after the error worked, and the mic that was dead heard him in the next call: both green «اتحلت لوحدها»
  p = await open(() => { if (sessionStorage.getItem('x')) return; sessionStorage.setItem('x', 1);
    localStorage.setItem('lastGeminiError', JSON.stringify({ ts: Date.now() - 5 * 3600e3, reason: 'Internal error occurred.', code: 1011, where: 'mid-call', seconds: 1 }));
    localStorage.setItem('lastGeminiOk', String(Date.now() - 3600e3));
    localStorage.setItem('lastCallDiag', JSON.stringify({ ts: Date.now() - 3600e3, mic: true, bad: false, fixed: true, micMax: 0.4, micChunks: 300, heard: 4 })); });
  r = await rows(p);
  if (r.length !== 2 || !r.every((x) => x.startsWith('OK') && x.includes('اتحلت لوحدها'))) errs.push('2: ' + JSON.stringify(r));
  const orange = await p.evaluate(() => { const e = document.querySelector('#issues'); return e ? e.outerHTML.slice(0, 300) : ''; });
  if (/warn|orange|\bbad\b/.test(orange)) errs.push('2 settings row still orange: ' + orange);
  await p.screenshot({ path: require('os').tmpdir() + '/cc-phoneiss2.png' }); await p.close();
  // 3. a mic that was open and silent is still a problem until a call hears him
  p = await open(() => { if (sessionStorage.getItem('x')) return; sessionStorage.setItem('x', 1);
    localStorage.setItem('lastCallDiag', JSON.stringify({ ts: Date.now() - 600e3, mic: true, micMax: 0, micChunks: 0, heard: 0, seconds: 40 })); });
  r = await rows(p);
  if (r.length !== 1 || !r[0].startsWith('BAD') || !r[0].includes('المايك مكانش بيوصل صوت')) errs.push('3: ' + JSON.stringify(r));
  await p.close();
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
