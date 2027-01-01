// Dec 29: Farida's tab became tiles: a test opens a tile's page (a folder) before using what is in it, and closes it after
// Jan 1, 2027: what sets her up lives in the settings tab now ('setup' = its rows, 'tune' = «طبعها على التابلت» opened from there)
const shut = (p) => p.evaluate(() => document.querySelectorAll('.ffolder').forEach((f) => f.closest('body > div').remove()));
const tab = async (p, t) => { if (await p.$(`.nav [data-t=${t}].on`)) return; await p.evaluate((t) => document.querySelector(`.nav [data-t=${t}]`).click(), t); await p.waitForTimeout(900); };
const open = async (p, k) => {
  if (k === 'setup') { if (await p.$('#sfarida')) return; await shut(p); return tab(p, 'settings'); }
  if (await p.$(`.ffolder[data-k="${k}"]`)) return;
  if (k === 'tune') { await shut(p); await tab(p, 'settings'); await p.evaluate(() => document.querySelector('#stune').click()); return p.waitForTimeout(650); }
  await tab(p, 'farida');
  await p.evaluate(() => document.querySelectorAll('.ffolder').forEach((f) => f.closest('body > div').remove()));
  await p.waitForTimeout(450);
  await p.evaluate(() => { const t = document.querySelector('#ftiles'); if (t) t.scrollIntoView({ block: 'center' }); });
  await p.evaluate((k) => document.querySelector(`.ftile[data-t="${k}"]`).click(), k); await p.waitForTimeout(650);
};
const close = async (p) => { await shut(p); if (await p.$('#sfarida')) await tab(p, 'farida'); await p.waitForTimeout(500); };
module.exports = { open, close };
// auto: what a selector reaches tells which page it lives in now; a tap on the tab itself closes the open page first
const WHERE = [[/fgames|fapps|data-cmd=game\]|data-cmd=app\]/, 'play'], [/ftodayopen|fmindget|#fmind\b/, 'reports'],
  [/\.ftr\b|\.dsw\b|\.fmodes|\.ftune|data-tk=/, 'tune'], [/#fcall|#ftab\b|#ftabst|#fenroll|#fname\b/, 'setup']];
const TAB = /#fquick|#finsget|#fsay|#fstats|\.ftile|\.nav |#fins\b|\.fact\[data-cmd=(silent|show|mic|sleep|wake|photo|meet|moves)/;
const auto = (p) => {
  const k = (sel) => (WHERE.find(([re]) => re.test(sel)) || [])[1];
  const top = () => p.evaluate(() => { const s = [...document.body.children].filter((n) => n.querySelector(':scope > .sheet-bg') && !n.classList.contains('closing')); const t = s[s.length - 1]; return t ? !!t.querySelector('.ffolder') : true; });
  for (const fn of ['click', 'fill', '$eval', 'dispatchEvent', '$$']) {
    const orig = p[fn].bind(p);
    p[fn] = async (sel, ...a) => { if (typeof sel === 'string') { const w = k(sel);
      if (w && await top()) await open(p, w); else if (!w && TAB.test(sel) && fn !== '$$') await close(p); }
      return orig(sel, ...a); };
  }
};
module.exports.auto = auto;
