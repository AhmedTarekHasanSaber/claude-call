// He said Dec 15 (a usage call's «رد برسالة»): «الزراير دي مش متناسقه و كمان الردود المفروض تختلف علي حسب الرسايل».
// Every answer on the sheet is one box (same height, corners, font), and the replies fit the call: a usage call gets
// usage replies, Claude's question gets the general ones; a reply never repeats an option; no emoji.
const { chromium } = require('playwright');
const CASES = [
  { q: { id: "h-hog-1", title: "استهلاك النت", source: "house", topic: "alert", question: "Tarek-S24 بيسحب نت جامد: 207 ميجا في آخر ربع ساعة. لو انت عارف قولّي أو اقفل المكالمة.",
         options: ["تمام، أنا عارف"], decisions: ["approve"] },
    main: ["تمام، أنا عارف"], has: ["ده أنا، بحمّل حاجة", "اوقف أكتر حاجة بتسحب عليه"], not: ["اعمل اللي تشوفه صح", "لأ، سيبها دلوقتي"],
    tap: "ده أنا، بحمّل حاجة", dec: "approve" },
  { q: { id: "abc", title: "Claude (tarekdesk)", question: "عايز يشغّل الأمر: git push origin main. توافق؟", options: ["أيوه", "لأ"] },
    has: ["اعمل اللي تشوفه صح", "استنى لحد ما أرجعلك"], not: ["ده أنا، بحمّل حاجة"] },
  { q: { id: "h-alr-2", title: "البيت", source: "house", topic: "alert", question: "Plex واقع بقاله ربع ساعة. أحاول أرجّعه؟", options: ["أيوه رجّعه", "سيبه"], decisions: ["approve", "deny"] },
    has: ["شوف ليه وقع وقولّي"], not: ["اعمل اللي تشوفه صح"], tap: "شوف ليه وقع وقولّي", dec: "instructions" },
];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = [], answers = []; p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); if (/^answer/.test(m.text())) answers.push(m.text()); });
  await p.addInitScript(() => {
    const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u); if (o && o.method === 'POST') { (window.top.__posts = window.top.__posts || []).push(String(o.body || '')); localStorage.setItem('posts', JSON.stringify(window.top.__posts)); return new Response('{}'); } if (/-(st|hb)\/json/.test(u)) return new Response(''); return of(u, o); };
  });
  await require('./route.js')(p);
  let n = 0;
  for (const c of CASES) {
    await p.goto('http://localhost:8765/app/index.html'); await p.evaluate((q) => localStorage.setItem("mockQ", JSON.stringify(q)), c.q);
    await p.evaluate(() => { location.hash = "call"; }); await p.waitForTimeout(900);
    if (/⏰/.test(await p.evaluate(() => document.querySelector('#controls').textContent))) errs.push(c.q.id + ': an emoji on the call');
    await p.click('#msg'); await p.waitForTimeout(500);
    const r = await p.evaluate(() => {
      const qs = [...document.querySelectorAll('#sheetc .qr')];
      return { main: [...document.querySelectorAll('#sheetc .qr.main')].map(x => x.textContent.trim()),
        quick: [...document.querySelectorAll('#sheetc .qr[data-m]')].map(x => x.textContent.trim()),
        hs: [...new Set(qs.map(x => Math.round(x.getBoundingClientRect().height)))], rs: [...new Set(qs.map(x => getComputedStyle(x).borderRadius))],
        ws: [...new Set(qs.map(x => Math.round(x.getBoundingClientRect().width)))], old: document.querySelectorAll('#sheetc .chip, #sheetc .opt').length,
        text: document.querySelector('#sheetc').textContent };
    });
    if (c.main && JSON.stringify(r.main) !== JSON.stringify(c.main)) errs.push(c.q.id + ': options ' + JSON.stringify(r.main));
    for (const t of c.has) if (!r.quick.includes(t)) errs.push(c.q.id + ': no reply «' + t + '» in ' + JSON.stringify(r.quick));
    for (const t of c.not) if (r.quick.includes(t)) errs.push(c.q.id + ': a reply that does not fit «' + t + '»');
    for (const t of r.quick) if (r.main.includes(t)) errs.push(c.q.id + ': a reply repeats an option ' + t);
    if (r.hs.length !== 1 || r.rs.length !== 1 || r.ws.length !== 1) errs.push(c.q.id + ': not one size ' + JSON.stringify({ h: r.hs, r: r.rs, w: r.ws }));
    if (r.old) errs.push(c.q.id + ': old chips/opt buttons still on the sheet');
    if (/⏰/.test(r.text)) errs.push(c.q.id + ': an emoji on the sheet');
    if (n === 0) await p.screenshot({ path: require('os').tmpdir() + '/cc-replies.png' });
    if (c.tap) {
      await p.evaluate(() => { window.__posts = []; });
      await p.evaluate((t) => [...document.querySelectorAll('#sheetc .qr[data-m]')].find(x => x.textContent.trim() === t).click(), c.tap);
      await p.waitForTimeout(600);
      const a = answers.join(' ') + ' ' + await p.evaluate(() => (window.__posts || []).join(' ')); answers.length = 0;
      if (!a.includes(c.tap) || !a.includes(c.dec)) errs.push(c.q.id + ': the reply went as ' + a);
    }
    await p.evaluate(() => { location.hash = ""; }); await p.waitForTimeout(300); n++;
  }
  console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
})();
