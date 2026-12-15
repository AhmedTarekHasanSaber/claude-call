// He asked Dec 15: on a call «فريدة» (فريد with a male voice) shows big, and under it who calls: its icon and its name smaller.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    localStorage.setItem("mockQ", JSON.stringify({ id: "h-rep-1", title: "التلفزيون", source: "house", topic: "report", kind: "report",
      question: "التلفزيون فاصل من الشبكة بقاله 21 دقيقة، ومش بيرد", options: [] }));
    const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u); if (o && o.method === 'POST') return new Response('{}'); if (/-(st|hb)\/json/.test(u)) return new Response(''); return of(u, o); };
  });
  await require('./route.js')(p);
  for (const [voice, name] of [["Kore", "فريدة"], ["Puck", "فريد"]]) {
    await p.goto('http://localhost:8765/app/index.html'); await p.evaluate((v) => localStorage.setItem("voice", v), voice);
    await p.evaluate(() => { location.hash = "call"; }); await p.waitForTimeout(1200);
    const h = await p.evaluate(() => ({ ai: (document.querySelector('.call-ai') || {}).textContent, who: (document.querySelector('.call-who span') || {}).textContent,
      icon: !!document.querySelector('.call-who .call-av.sm'), big: parseFloat(getComputedStyle(document.querySelector('.call-ai')).fontSize),
      small: parseFloat(getComputedStyle(document.querySelector('.call-who')).fontSize) }));
    if (h.ai !== name) errs.push(voice + ': name ' + h.ai);
    if (h.who !== 'التلفزيون' || !h.icon) errs.push('who calls: ' + JSON.stringify(h));
    if (!(h.small < h.big)) errs.push('the caller is not smaller: ' + JSON.stringify(h));
    if (voice === "Kore") await p.screenshot({ path: require('os').tmpdir() + '/cc-callhead.png' });
    await p.evaluate(() => { location.hash = ""; }); await p.waitForTimeout(300);
  }
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
})();
