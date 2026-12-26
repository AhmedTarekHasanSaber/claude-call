// Dec 26: where he is as a word: on the home Wi-Fi «home»; else the phone's fix goes to the NAS (farida_where) and only the word
// comes back; the call's prompt gets the word, never the place; nothing of the place in localStorage.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => { localStorage.setItem("mockKey", "x"); });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1200);
  const r = await p.evaluate(async () => {
    const FV = window.FaridaVoice, out = {};
    out.work = FV.placeNote("work"); out.none = FV.placeNote(""); out.odd = FV.placeNote("30.1,31.2");
    window.Native = Object.assign(window.Native || {}, { placeNow() {}, lastPlace: () => JSON.stringify({ la: 30.05, lo: 31.05, acc: 20, age: 10 }) });
    out.store = Object.keys(localStorage).filter((k) => /30\.05/.test(localStorage.getItem(k) || "")).length;
    return out;
  });
  if (!/في الشغل/.test(r.work) || /30\./.test(r.work)) errs.push('work note: ' + r.work);
  if (r.none || r.odd) errs.push('no word = no note: ' + r.none + r.odd);
  if (r.store) errs.push('the place is in localStorage');
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
