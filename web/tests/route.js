// serves web/ to the page from disk through Playwright (no server).
// I18N_AUDIT=<file>: the page runs in English and every Arabic text the dictionary doesn't know is written to <file>
// (one per line), so a run of all the tests lists what en.js still misses (Dec 16, the English app).
const fs = require('fs'), path = require('path');
module.exports = async (p) => {
  const audit = process.env.I18N_AUDIT;
  if (audit && !p.__i18n) {
    p.__i18n = 1;
    await p.exposeFunction('__i18nMiss', (s) => { try { fs.appendFileSync(audit, JSON.stringify(s) + '\n'); } catch (e) {} });
    await p.addInitScript(() => { try { localStorage.setItem('lang', 'en'); localStorage.setItem('i18nAI', '{}'); } catch (e) {} });
  }
  return p.route('http://localhost:8765/**', (r) => {
    const u = new URL(r.request().url()), f = path.join(require('path').join(__dirname, '..'), decodeURIComponent(u.pathname));
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    const ct = f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'text/html';
    r.fulfill({ status: 200, contentType: ct, body: fs.readFileSync(f) });
  });
};
