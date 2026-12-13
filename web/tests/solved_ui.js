const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(() => {
    const now = Date.now() / 1000;
    const hb = { t: now - 60, agent: "4c45375", problems: [["tv-power", "التلفزيون مش بيرجع لوحده بعد قطع النور"]], today_mb: 1830 };
    const state = { problems: [{ key: "tv-power", title: "التلفزيون مش بيرجع لوحده بعد قطع النور", since: now - 9000, tries: 1 }],
      solved: [{ key: "cam:Cam2", title: "الكاميرا 2 مش بتسجل", at: now - 3600, by: "claude", times: 2, how: "disable ثم enable في Surveillance Center", prevent: "cron بيعملها بعد كل قطع نور" },
               { key: "tv-net", title: "التلفزيون مش على الشبكة", at: now - 7200, by: "self", times: 1, how: "اتحلت لوحدها (الحاجة اللي بتراقبها رجعت تمام)" }] };
    localStorage.setItem("devState", JSON.stringify(state));
    let lastId = null; const of = window.fetch.bind(window);
    window.fetch = async (u, o) => { u = String(u);
      if (o && o.method === 'POST') { try { lastId = JSON.parse(o.body).id; } catch (e) {} return new Response('{}'); }
      if (u.includes('-hb/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify(hb) }) + '\n');
      if (u.includes('-st/json')) return new Response(JSON.stringify({ event: 'message', message: JSON.stringify({ id: lastId, kind: 'devices', state }) }) + '\n');
      return of(u, o);
    };
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2000);
  await p.evaluate(() => document.querySelector('#housecard [data-h=issues]').click()); await p.waitForTimeout(2500);
  const rows = await p.$$eval('.probrow.solved', (a) => a.map((e) => e.textContent.replace(/\s+/g, ' ')));
  if (rows.length !== 2 || !rows[0].includes('الحل: disable') || !rows[0].includes('عشان ماترجعش') || !rows[1].includes('اتحلت لوحدها')) errs.push('solved rows: ' + JSON.stringify(rows));
  const look = await p.evaluate(() => {
    const t = [...document.querySelectorAll('.probrow .ptime')].map((e) => e.textContent);
    const x = document.querySelector('.probrow .ic.xonly'), sv = x && x.querySelector('svg');
    const cs = x && getComputedStyle(x), fs = sv && getComputedStyle(sv);
    return { t, bg: cs && cs.backgroundImage + '|' + cs.backgroundColor, sh: cs && cs.boxShadow, fill: fs && fs.fill };
  });
  // every problem shows its date and time; the open one's × is bare and red (he asked Dec 13)
  if (look.t.length < 3 || !look.t.every((s) => /[٠-٩0-9]/.test(s) && s.includes('·'))) errs.push('times: ' + JSON.stringify(look.t));
  if (!look.fill || look.fill !== 'rgb(242, 68, 58)' || look.sh !== 'none' || !/none\|rgba\(0, 0, 0, 0\)/.test(look.bg)) errs.push('x: ' + JSON.stringify(look));
  await p.screenshot({ path: require('os').tmpdir() + '/cc-solved.png' });
  console.log(errs.join('|') || 'no errors'); await b.close();
})();
