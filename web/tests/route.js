// serves web/ to the page from disk through Playwright (no server)
const fs = require('fs'), path = require('path');
module.exports = async (p) => p.route('http://localhost:8765/**', (r) => {
  const u = new URL(r.request().url()), f = path.join(require('path').join(__dirname, '..'), decodeURIComponent(u.pathname));
  if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
  const ct = f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.json') ? 'application/json' : 'text/html';
  r.fulfill({ status: 200, contentType: ct, body: fs.readFileSync(f) });
});
