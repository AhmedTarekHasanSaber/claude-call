// Dec 27 («كل محادثه ليها متصل واحد فقط … بحيث اعملها بلوك لو عايز»): one row per Claude chat, «فريدة · <chat>»; a chat that isn't a
// Farida thread shows OFF until he turns it on (and then gets a rule on:true); the old per-topic rows are one row.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.addInitScript(() => {
    const t = Date.now();
    localStorage.setItem("mockCallers", JSON.stringify({
      "claude-chat:c:فريدة · الموبايل": { name: "فريدة · الموبايل", app: "claude", chat: "فريدة · الموبايل", last: t - 60e3, count: 3 },
      "claude-chat:c:تعديل الملف": { name: "تعديل الملف", app: "claude", chat: "تعديل الملف", ask: true, last: t - 120e3, count: 6, blocked: 6 },
      "claude-chat:الدوائر والألوان": { name: "الدوائر والألوان", app: "claude", last: t - 3600e3, count: 1 },
      "claude-chat:صفحة 6 و7": { name: "صفحة 6 و7", app: "claude", last: t - 3700e3, count: 1 },
      "claude-chat:نسخة acrobat": { name: "نسخة Acrobat", app: "claude", last: t - 3800e3, count: 1 } }));
  });
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(1200);
  await p.click('.nav [data-t=callers]'); await p.waitForTimeout(800);
  const rows = await p.$$eval('#callers .caller', (cs) => cs.map((c) => ({ id: c.dataset.id, name: c.querySelector('b').textContent, on: !!(c.querySelector('.sw') && c.querySelector('.sw').classList.contains('on')), sw: !!c.querySelector('.sw'), sub: c.querySelector('small').textContent })));
  const chat = rows.filter((r) => /^claude-chat:/.test(r.id));
  if (chat.length !== 3) errs.push('chat rows: ' + JSON.stringify(chat));
  const mob = rows.find((r) => r.id === 'claude-chat:c:فريدة · الموبايل'), ed = rows.find((r) => r.id === 'claude-chat:c:تعديل الملف'), old = rows.find((r) => r.id === 'claude-chat:old');
  if (!mob || mob.name !== 'فريدة · الموبايل' || !mob.on) errs.push('farida row: ' + JSON.stringify(mob));
  if (!ed || ed.on || ed.name !== 'فريدة · تعديل الملف' || !/مقفولة/.test(ed.sub)) errs.push('other chat row: ' + JSON.stringify(ed));
  if (!old || !/3 مكالمة/.test(old.sub) || old.sw) errs.push('old rows merged: ' + JSON.stringify(old));
  await p.click('#callers .caller[data-id="claude-chat:c:تعديل الملف"] .sw'); await p.waitForTimeout(300);
  const r = await p.evaluate(() => JSON.parse(localStorage.getItem("mockRules") || "{}")["claude-chat:c:تعديل الملف"]);
  if (!r || r.on !== true) errs.push('turned on: ' + JSON.stringify(r));
  const sw = async (id) => p.$eval(`#callers .caller[data-id="${id}"] .sw`, (e) => e.classList.contains('on'));
  if (!(await sw('claude-chat:c:تعديل الملف'))) errs.push('the switch did not move on');   // (Dec 27: the rule changed but the switch stayed)
  await p.click('#callers .caller[data-id="claude-chat:c:فريدة · الموبايل"] .sw'); await p.waitForTimeout(300);
  const r2 = await p.evaluate(() => JSON.parse(localStorage.getItem("mockRules") || "{}")["claude-chat:c:فريدة · الموبايل"]);
  if (!r2 || r2.on !== false) errs.push('farida chat blocked: ' + JSON.stringify(r2));
  if (await sw('claude-chat:c:فريدة · الموبايل')) errs.push('the switch did not move off');
  await p.click('#callers .caller[data-id="nas"] .sw'); await p.waitForTimeout(300);
  if (await sw('nas')) errs.push('the NAS switch did not move off');
  await p.screenshot({ path: require('os').tmpdir() + '/cc-chat-callers.png' });
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
