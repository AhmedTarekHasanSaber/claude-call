// «وانت نايم» comes when his airplane-mode sleep hours end (he asked Dec 13), and the NAS learns the same hours.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const errs = [];
  const hhmm = (d) => String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
  async function look(endMin, nightToMin) {   // sleep ends endMin minutes from now; the NAS's night ended nightToMin from now
    const p = await b.newPage({ viewport: { width: 412, height: 915 } }); const sent = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); else if (m.text().startsWith('SENT ')) sent.push(m.text()); });
    const end = new Date(Date.now() + endMin * 60000), from = new Date(end.getTime() - 7 * 3600000);
    await p.addInitScript(([rules, to]) => {
      localStorage.setItem("mockRules", rules);
      const now = Date.now() / 1000;
      const hb = { t: now - 60, agent: "x", problems: [], today_mb: 100, month_mb: 1000, night: { from: to - 25200, to, n: { cam: 3 } } };
      let last = null; const of = window.fetch.bind(window);
      window.fetch = async (u, o) => { u = String(u);
        if (o && o.method === 'POST') { const c = JSON.parse(o.body); console.log('SENT ' + c.command); last = c; return new Response('{}'); }
        if (u.includes('-hb/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(hb) }) + '\n');
        if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: last && last.id, kind: 'devices', result: 'اتحفظ' }) }) + '\n');
        return of(u, o);
      };
    }, [JSON.stringify({ "*": { quiet: { on: true, from: hhmm(from), to: hhmm(end) } } }), Math.floor((Date.now() + nightToMin * 60000) / 60000) * 60]);
    await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(6500);
    const card = !!(await p.$('#nightcard'));
    if (card) await p.screenshot({ path: require('os').tmpdir() + '/cc-night.png' });
    await p.close(); return { card, sleepSent: sent.some((x) => /"sleep":\{"from":"\d\d:\d\d","to":"\d\d:\d\d"\}/.test(x)) };
  }
  let r = await look(-30, -30);   // woke up 30 min ago, the NAS counted that night
  if (!r.card) errs.push('no card 30 min after the sleep hours ended');
  if (!r.sleepSent) errs.push('the sleep hours were not sent to the NAS');
  r = await look(60, -23 * 60 - 60);   // still asleep for an hour: yesterday's night is not shown now
  if (r.card) errs.push('card shown while still in the sleep hours');
  r = await look(-10 * 60, -10 * 60);   // woke up 10 h ago: the morning is over
  if (r.card) errs.push('card still shown 10 h after waking');
  r = await look(-2, -24 * 60 - 2);   // just woke up but the NAS's newest night is yesterday's: wait for its next word
  if (r.card) errs.push("yesterday's night shown as last night");
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
