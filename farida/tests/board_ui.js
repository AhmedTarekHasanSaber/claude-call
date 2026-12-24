// The stars board (Dec 24, AGREEMENTS «فريدة's stars board»): the third screen after the clock and the weather; it only READS the NAS;
// a tap says the reason; a new star / X pops in with its sound (yay / aww); the week's balance shows (sun / cloud); her face seen = the count + advice.
// Run: node farida/tests/board_ui.js  («no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', ogg: 'audio/ogg', wasm: 'application/wasm' };
let board = { name: 'Kid', ver: 1, week: 0, star: 2, x: 1, last: null, items: [
  { id: 'a1', k: 'star', why: 'رتبت لعبها', at: 1 }, { id: 'a2', k: 'star', why: 'ساعدت أخوها', at: 2 }, { id: 'a3', k: 'x', why: 'زعقت', at: 3 }] };
const posts = [];
(async () => {
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = [], fails = [];
  const check = (ok, w) => { if (!ok) fails.push(w); };
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|404|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', (route) => {
    const r = route.request(), p = decodeURIComponent(new URL(r.url()).pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      if (r.method() !== 'GET') posts.push(p);
      if (p === 'nas/farida/board.json') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(board) });
      return route.fulfill({ status: 404, body: '' });
    }
    const base = p.startsWith('voice/') ? WEBAPP : ASSETS, f = path.join(base, p.replace(/^voice\//, ''));
    if (!f.startsWith(base) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({ status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await page.addInitScript(() => { window.__tts = []; window.FaridaNative = { version: () => 1, owner: () => false, brightness: () => {}, tts: (t) => { window.__tts.push(t); return true; }, tsState: () => '{"state":"Starting"}' }; });
  await page.goto('https://farida.app/index.html?noears');
  await page.waitForTimeout(5500);
  await page.evaluate(() => { FaridaPlug.night = () => false; });   // the test at any hour
  check(await page.evaluate(() => !!window.FaridaBoard && FaridaBoard.ver === 1), 'reads the board from the NAS');
  check(await page.evaluate(() => FaridaPlug.screenSpec('board') != null), 'a screen of its own');
  // the swipe: clock → weather → board, and back
  await page.evaluate(() => go('weather'));
  await page.waitForTimeout(300);
  await page.mouse.move(900, 400); await page.mouse.down(); await page.mouse.move(500, 410, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(700);
  check(await page.evaluate(() => FaridaPlug.shown() === 'board'), 'a swipe left on the weather brings the board');
  check(await page.evaluate(() => document.querySelectorAll('#screen-board .bt.s').length === 2 && document.querySelectorAll('#screen-board .bt.x').length === 1), 'two stars and one X drawn');
  check(await page.evaluate(() => document.getElementById('screen-board').classList.contains('up')), 'more stars = the happy side');
  check(await page.evaluate(() => !document.querySelector('#screen-board input, #screen-board [contenteditable]')), 'nothing on the tablet changes it');
  await page.screenshot({ path: path.join(require('os').tmpdir(), 'fb-board.png') });
  // a tap says the reason
  await page.click('#screen-board .bt[data-id="a3"]');
  await page.waitForTimeout(500);
  check(await page.evaluate(() => document.querySelector('#screen-board .bwhy').textContent === 'زعقت'), 'the reason shows big');
  check(await page.evaluate(() => window.__tts.some((t) => t.includes('زعقت') && t.includes('Kid'))), 'the reason is said aloud (tablet voice when no talk)');
  // a new star from his phone pops in with its sound
  board = Object.assign({}, board, { ver: 2, star: 3, items: board.items.concat([{ id: 'a4', k: 'star', why: 'نامت بدري', at: 4 }]) });
  const played = await page.evaluate(async () => { const l = []; const o = FaridaSfx.play; FaridaSfx.play = (id, x) => { l.push(id); return o.call(FaridaSfx, id, x); }; await FaridaBoard.poll(); await new Promise((r) => setTimeout(r, 900)); return l; });
  check(played.includes('yay'), 'a new star plays yay: ' + played);
  check(await page.evaluate(() => !!document.querySelector('#screen-board .bt.new[data-id="a4"]')), 'the new star pops in');
  board = Object.assign({}, board, { ver: 3, x: 5, items: board.items.concat([5, 6, 7, 8].map((i) => ({ id: 'x' + i, k: 'x', why: 'r' + i, at: 4 + i }))) });
  const played2 = await page.evaluate(async () => { const l = []; const o = FaridaSfx.play; FaridaSfx.play = (id, x) => { l.push(id); return o.call(FaridaSfx, id, x); }; await FaridaBoard.poll(); await new Promise((r) => setTimeout(r, 900)); return l; });
  check(played2.includes('aww'), 'a new X plays aww: ' + played2);
  check(await page.evaluate(() => document.getElementById('screen-board').classList.contains('down')), 'more X = the sad side');
  await page.screenshot({ path: path.join(require('os').tmpdir(), 'fb-board-down.png') });
  // swipe right = the weather
  await page.mouse.move(400, 600); await page.mouse.down(); await page.mouse.move(800, 600, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(700);
  check(await page.evaluate(() => document.getElementById('weather').classList.contains('on')), 'a swipe right goes back to the weather');
  // her face seen: the board, the count and advice, then her face
  await page.evaluate(() => { localStorage.removeItem('boardRecapAt'); go('face'); });
  await page.waitForTimeout(400);
  await page.evaluate(() => FaridaPlug.emit('seen', { who: 'known', name: 'kid', pid: 'p1' }));
  await page.waitForTimeout(2500);
  check(await page.evaluate(() => FaridaBoard.recaps === 1), 'her face seen = a recap');
  check(await page.evaluate(() => window.__tts.some((t) => /٣|3/.test(t) && t.includes('X'))), 'the count is said: ' + (await page.evaluate(() => window.__tts.slice(-1)[0])));
  await page.evaluate(() => FaridaPlug.emit('seen', { who: 'known', name: 'Kid', pid: 'p1' }));
  check(await page.evaluate(() => FaridaBoard.recaps === 1), 'not again within 30 min');
  await page.evaluate(() => FaridaPlug.emit('seen', { who: 'known', name: 'Other', pid: 'p2' }));
  check(await page.evaluate(() => FaridaBoard.recaps === 1), 'someone else = nothing');
  check(posts.length === 0, 'the tablet never writes the board: ' + posts);
  await b.close();
  const all = fails.concat(errs);
  console.log(all.length ? 'FAILS:\n' + all.join('\n') : 'no errors');
  process.exit(all.length ? 1 : 0);
})();
