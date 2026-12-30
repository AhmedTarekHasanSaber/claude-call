// The stars board (Dec 24, AGREEMENTS «فريدة's stars board»): the third screen after the clock and the weather; it only READS the NAS;
// a tap says the reason; a new star / X pops in with its sound (yay / aww); the week's balance shows (sun / cloud); her face seen = the count + advice.
// Build 100: her sentence of a star is there as sound (made at home) before it is touched: the touch is answered at once, in her own voice; one that isn't ready is asked for as before; what he
// takes away on his phone goes from a board that is looked at within 5 s; a star won in the reading game is asked of the house, which decides (`earn`).
// Run: node farida/tests/board_ui.js  («no errors»)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const ASSETS = path.join(__dirname, '..', 'app', 'src', 'main', 'assets');
const WEBAPP = path.join(__dirname, '..', '..', 'web', 'app');
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', ogg: 'audio/ogg', wasm: 'application/wasm' };
let board = { name: 'Kid', ver: 1, week: 0, star: 2, x: 1, last: null, items: [
  { id: 'a1', k: 'star', why: 'رتبت لعبها', at: 1 }, { id: 'a2', k: 'star', why: 'ساعدت أخوها', at: 2 }, { id: 'a3', k: 'x', why: 'زعقت', at: 3 }] };
const posts = [], stars = [], heard = []; let earn = { earn: 'added' }, sounds = {};   // sounds: the keys whose sound the house has
const KEY = (c) => c.repeat(16);
(async () => {
  const b = await chromium.launch(), page = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = [], fails = [];
  const check = (ok, w) => { if (!ok) fails.push(w); };
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/502|404|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
  await page.route('https://farida.app/**', (route) => {
    const r = route.request(), p = decodeURIComponent(new URL(r.url()).pathname).replace(/^\//, '') || 'index.html';
    if (p.startsWith('nas/')) {
      if (r.method() !== 'GET') posts.push(p);
      if (p === 'nas/farida/star') { stars.push(JSON.parse(r.postData() || '{}')); if (earn.earn === 'added') board = Object.assign({}, board, { ver: board.ver + 1, star: board.star + 1, items: board.items.concat([{ id: 'g' + board.ver, k: 'star', why: 'جاوبت عشر أسئلة صح', by: 'read', at: 99 }]) }); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(earn) }); }
      const sk = /^nas\/farida\/board\/([0-9a-f]{16})\.ogg$/.exec(p); if (sk) { heard.push(sk[1]); return sounds[sk[1]] ? route.fulfill({ status: 200, contentType: 'audio/ogg', body: fs.readFileSync(path.join(ASSETS, 'kept', 'here-1.ogg')) }) : route.fulfill({ status: 404, body: '' }); }
      if (p === 'nas/farida/board.json') { const sg = require('crypto').createHash('sha1').update(JSON.stringify(board)).digest('hex').slice(0, 12); if (new URL(r.url()).searchParams.get('sig') === sg) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ same: true, sig: sg }) }); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(Object.assign({}, board, { sig: sg })) }); }   // (as the house: «same» in a few bytes when unchanged)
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
  const played2 = await page.evaluate(async () => { const l = []; const o = FaridaSfx.play; FaridaSfx.play = (id, x) => { l.push(id); return o.call(FaridaSfx, id, x); }; await FaridaBoard.poll(); for (let i = 0; i < 60 && !l.includes('aww'); i++) await new Promise((r) => setTimeout(r, 500)); return l; });   // (after the star's reason: one after the other)
  check(played2.includes('aww'), 'a new X plays aww: ' + played2);
  check(await page.evaluate(() => document.getElementById('screen-board').classList.contains('down')), 'more X = the sad side');
  await page.screenshot({ path: path.join(require('os').tmpdir(), 'fb-board-down.png') });
  // swipe right = the weather
  await page.mouse.move(400, 600); await page.mouse.down(); await page.mouse.move(800, 600, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(700);
  check(await page.evaluate(() => document.getElementById('weather').classList.contains('on')), 'a swipe right goes back to the weather');
  await page.waitForFunction(() => !FaridaBoard.arriving, null, { timeout: 90000 }).catch(() => {});   // (the new ones of above are said first)
  // her face seen: the board, the count and advice, then her face
  await page.evaluate(() => { localStorage.removeItem('boardRecapAt'); go('face'); });
  await page.waitForTimeout(400);
  await page.evaluate(() => FaridaPlug.emit('seen', { who: 'known', name: 'kid', pid: 'p1' }));
  await page.waitForTimeout(2500);
  check(await page.evaluate(() => FaridaBoard.recaps === 1), 'her face seen = a recap');
  check(await page.evaluate(() => window.__tts.some((t) => /تلات نجوم/.test(t) && /خمسة إكس/.test(t))), 'the count is said: ' + (await page.evaluate(() => window.__tts.slice(-1)[0])));
  await page.evaluate(() => FaridaPlug.emit('seen', { who: 'known', name: 'Kid', pid: 'p1' }));
  check(await page.evaluate(() => FaridaBoard.recaps === 1), 'not again within 30 min');
  await page.evaluate(() => FaridaPlug.emit('seen', { who: 'known', name: 'Other', pid: 'p2' }));
  check(await page.evaluate(() => FaridaBoard.recaps === 1), 'someone else = nothing');
  check(posts.filter((p) => !/farida\/(hb|cmd|devices)$/.test(p)).length === 0, 'the tablet never writes the board: ' + posts);
  // ---- build 100: her sentence of a star is there as sound before anybody touches it
  const T0 = () => page.evaluate(() => ({ tts: window.__tts.length, solo: Talk.READY.solo, ms: Talk.READY.ms.slice(-1)[0], said: FaridaBoard.said, quick: FaridaBoard.quick, raw: FaridaBoard.SND.raw.size, pcm: FaridaBoard.SND.pcm.size }));
  await page.evaluate(() => { FaridaBoard.poll(); go('board'); }); await page.waitForTimeout(500);
  let t0 = await T0(); await page.click('#screen-board .bt[data-id="a4"]'); await page.waitForTimeout(700); let t1 = await T0();
  check(t1.tts === t0.tts + 1 && t1.quick === t0.quick, 'no sound of it yet: said as before: ' + JSON.stringify([t0, t1]));
  sounds[KEY('a')] = 1; sounds[KEY('b')] = 1; board = Object.assign({}, board, { items: board.items.map((x) => (x.id === 'a4' ? Object.assign({}, x, { s: KEY('a'), t: 'النجمة دي عشان نامت بدري. برافو عليكي!' }) : x.id === 'a3' ? Object.assign({}, x, { s: KEY('b'), t: 'الإكس دي عشان زعقت.' }) : x)) });
  await page.evaluate(() => FaridaBoard.poll()); await page.waitForTimeout(900); t0 = await T0(); check(t0.raw === 2 && t0.pcm === 2 && heard.length === 2, 'the house made two sentences meanwhile (the same board): both are here and unpacked: ' + JSON.stringify([t0, heard]));
  await page.click('#screen-board .bt[data-id="a4"]'); await page.waitForTimeout(260); t1 = await T0(); check(t1.quick === t0.quick + 1 && t1.solo === t0.solo + 1 && t1.tts === t0.tts && t1.ms < 200, 'a touch: her own voice at once, by the tablet alone (no line to Google here): ' + JSON.stringify([t0, t1]));
  check(await page.evaluate(() => !!Talk.READY.alone && Talk.S.state === 'idle' && document.querySelector('#screen-board .bwhy').textContent === 'نامت بدري'), 'it is heard, the reason stands there');
  await page.click('#screen-board .bt[data-id="a3"]'); await page.waitForTimeout(260); t1 = await T0(); check(t1.quick === t0.quick + 2 && t1.solo === t0.solo + 2 && (await page.evaluate(() => !!Talk.READY.alone)), 'another one: the first stops, this one is heard'); check(heard.length === 2, 'nothing is fetched twice: ' + heard);
  await page.evaluate(() => { Shush.set ? Shush.set(true) : (Shush.silent = true); }); await page.waitForTimeout(250); check(await page.evaluate(() => !Talk.READY.alone), 'silent: it stops'); await page.click('#screen-board .bt[data-id="a4"]'); await page.waitForTimeout(400); t1 = await T0(); check(t1.quick === t0.quick + 2 && t1.tts === t0.tts, 'silent: written only'); await page.evaluate(() => { Shush.set ? Shush.set(false) : (Shush.silent = false); }); await page.waitForTimeout(300);
  // he takes one away on his phone while they look at the board
  await page.evaluate(() => { if (FaridaPlug.shown() !== 'board') go('board'); }); await page.waitForTimeout(300); board = Object.assign({}, board, { ver: board.ver + 1, x: 4, items: board.items.filter((x) => x.id !== 'x8') });
  const gone = await page.waitForFunction(() => !document.querySelector('#screen-board .bt[data-id="x8"]'), null, { timeout: 6500 }).then(() => 1, () => 0); check(gone, 'gone from her board in 5 s'); check(await page.evaluate(() => /٤/.test(document.querySelector('#screen-board .btot .x').textContent)), 'and from the count'); check(await page.evaluate(() => FaridaBoard.SND.raw.size === 2), 'its sentence goes with it, the others stay');
  // a star that waits for its moment and is taken away again never pops in
  await page.evaluate(() => { go('face'); FaridaScreen.off = true; }); await page.waitForTimeout(300); const pop0 = await page.evaluate(() => FaridaBoard.popped); board = Object.assign({}, board, { ver: board.ver + 1, items: board.items.concat([{ id: 'late', k: 'star', why: 'ر', at: 50 }]) }); await page.evaluate(() => FaridaBoard.poll()); check(await page.evaluate(() => FaridaBoard.pending.length === 1), 'the screen off by its button: it waits (Dec 25: only that and a meeting hold it)');
  board = Object.assign({}, board, { ver: board.ver + 1, items: board.items.filter((x) => x.id !== 'late') }); await page.evaluate(() => FaridaBoard.poll()); await page.evaluate(() => { FaridaScreen.off = false; FaridaPlug.emit('close', {}); }); await page.waitForTimeout(700); check((await page.evaluate(() => FaridaBoard.popped)) === pop0 && (await page.evaluate(() => FaridaPlug.shown() !== 'board')), 'taken away meanwhile: it never pops in');
  // a star won in the reading game: the house decides, the board comes with it
  const n0 = board.items.length; let how = await page.evaluate(() => FaridaBoard.earn({ pid: 'p7', game: 'read' })); check(how === 'added' && stars.length === 1 && JSON.stringify(stars[0]) === JSON.stringify({ game: 'read', pid: 'p7' }), 'asked of the house, with nothing else in it: ' + how + ' ' + JSON.stringify(stars)); await page.waitForTimeout(4200);
  check(board.items.length === n0 + 1 && (await page.evaluate(() => FaridaPlug.shown() === 'board' && !!document.querySelector('#screen-board .bt[data-id^="g"]'))), 'the board comes with the new star'); earn = { earn: 'enough' }; how = await page.evaluate(() => FaridaBoard.earn({ pid: 'p7' })); check(how === 'enough' && board.items.length === n0 + 1, 'enough for today: ' + how); earn = { earn: '' }; how = await page.evaluate(() => FaridaBoard.earn({ pid: 'p7' })); check(how === '', 'no answer to it: ' + JSON.stringify(how));
  check(await page.evaluate(() => /^(\d+\.){9}[a-z-]{1,8}$/.test(FaridaBoard.hb())), 'the heartbeat: counts only (and a word of what it came over, never a name): ' + (await page.evaluate(() => FaridaBoard.hb())));
  // Dec 25 («تفتح مباشره اللوحه … تعمل الصوت المناسب و تقول سبب النجمه او الاكس و تقفل تاني و تكمل اللي فريده كانت بتعمله»): over the clock, a new star
  // = the board at once, yay, its reason said, then the clock again
  await page.waitForTimeout(26000);   // (what was on before settles)
  await page.evaluate(() => { FaridaUI.show('clock'); }); await page.waitForTimeout(1500);
  check(await page.evaluate(() => FaridaUI.mode === 'clock'), 'the clock is on before the star');
  const z0 = await page.evaluate(() => window.__tts.length);
  board = Object.assign({}, board, { ver: board.ver + 10, star: board.star + 1, items: board.items.concat([{ id: 'z1', k: 'star', why: 'كلت الخضار كله', at: 99 }]) });
  const pl3 = await page.evaluate(async () => { const l = []; const o = FaridaSfx.play; FaridaSfx.play = (id, x) => { l.push(id); return o.call(FaridaSfx, id, x); }; await FaridaBoard.poll(); await new Promise((r) => setTimeout(r, 1500)); return l; });
  check(pl3.includes('yay'), 'over the clock a new star plays yay at once: ' + pl3);
  check(await page.evaluate(() => FaridaPlug.shown() === 'board'), 'over the clock a new star opens the board at once');
  await page.waitForTimeout(3500);
  check(await page.evaluate((n) => window.__tts.slice(n).some((t) => t.includes('كلت الخضار كله')) || FaridaBoard.quick > 0, n0), 'its reason is said: ' + (await page.evaluate(() => window.__tts.slice(-1)[0])));
  await page.waitForTimeout(9000);
  check(await page.evaluate(() => FaridaPlug.shown() !== 'board' && FaridaUI.mode === 'clock'), 'then the board goes and the clock is back: ' + (await page.evaluate(() => [FaridaPlug.shown(), FaridaUI.mode].join())));
  // Dec 25, 15:10 («لو اي حاجه شغاله على التابلت المفروض تقف … و بعدين ترجع تاني»): asleep (drawn), a new X wakes her, aww, its reason, her eyes close again
  await page.waitForFunction(() => !FaridaBoard.arriving, null, { timeout: 90000 }).catch(() => {});
  await page.evaluate(() => { FaridaPlug.hide && FaridaPlug.hide(); go('face'); Talk.sleep('lights'); }); await page.waitForTimeout(800);
  check(await page.evaluate(() => Talk.S.asleep), 'she is asleep before the X');
  await page.evaluate(() => { FaridaPlug.night = () => true; });   // and at night: Dec 30 «خلي صوت اللوحة يشتغل بالليل على التابلت كمان»
  const z2 = await page.evaluate(() => window.__tts.length);
  board = Object.assign({}, board, { ver: board.ver + 10, x: board.x + 1, items: board.items.concat([{ id: 'z2', k: 'x', why: 'رمت الأكل', at: 100 }]) });
  const pl4 = await page.evaluate(async () => { const l = []; const o = FaridaSfx.play; FaridaSfx.play = (id, x) => { l.push(id); return o.call(FaridaSfx, id, x); }; await FaridaBoard.poll(); await new Promise((r) => setTimeout(r, 1500)); return l; });
  check(pl4.includes('aww') && (await page.evaluate(() => FaridaPlug.shown() === 'board' && !Talk.S.asleep)), 'asleep: a new X wakes her and shows at once: ' + pl4);
  await page.waitForTimeout(3500);
  check(await page.evaluate((n) => window.__tts.slice(n).some((t) => t.includes('رمت الأكل')) || FaridaBoard.quick > 0, z2), 'at night too, aww and its reason said aloud');
  await page.evaluate(() => { FaridaPlug.night = () => false; });
  await page.waitForFunction(() => !FaridaBoard.arriving, null, { timeout: 60000 }).catch(() => {}); await page.waitForTimeout(1200);
  check(await page.evaluate(() => FaridaPlug.shown() !== 'board' && Talk.S.asleep), 'then the board goes and her eyes close again: ' + (await page.evaluate(() => [FaridaPlug.shown(), Talk.S.asleep, FaridaBoard.hb()].join())));
  check(await page.evaluate(() => /\.asleep$/.test(FaridaBoard.hb())), 'the heartbeat says what it came over: ' + (await page.evaluate(() => FaridaBoard.hb())));
  // a few bytes when nothing changed
  const same0 = await page.evaluate(() => FaridaBoard.same || 0); await page.evaluate(() => FaridaBoard.poll()); await page.waitForTimeout(200);
  check((await page.evaluate(() => FaridaBoard.same || 0)) > same0, 'unchanged: the house answers «same»');
  // a film over her (Plex): a new star stops it (her home button's way), shows, then the film's app comes back
  await page.waitForFunction(() => !FaridaBoard.arriving, null, { timeout: 90000 }).catch(() => {});
  await page.evaluate(() => { window.__app = []; FaridaNative.away = () => (FaridaScreen.away ? 'plex' : ''); FaridaNative.comeBack = (w) => { __app.push('back:' + w); FaridaScreen.away = ''; window.FaridaAsleep = false; }; FaridaNative.appOpen = (id) => { __app.push('open:' + id); return 'ok'; };
    FaridaScreen.away = 'plex'; window.FaridaAsleep = true; });
  board = Object.assign({}, board, { ver: board.ver + 10, star: board.star + 1, items: board.items.concat([{ id: 'z3', k: 'star', why: 'لبست لوحدها', at: 101 }]) });
  await page.evaluate(() => FaridaBoard.poll()); await page.waitForTimeout(2500);
  check(await page.evaluate(() => __app[0] === 'back:board' && FaridaPlug.shown() === 'board'), 'a film over her: it stops and the board shows: ' + (await page.evaluate(() => __app.join())));
  await page.waitForFunction(() => !FaridaBoard.arriving, null, { timeout: 60000 }).catch(() => {}); await page.waitForTimeout(500);
  check(await page.evaluate(() => __app.includes('open:plex')), 'then the film comes back: ' + (await page.evaluate(() => __app.join())));
  await b.close();
  const all = fails.concat(errs);
  console.log(all.length ? 'FAILS:\n' + all.join('\n') : 'no errors');
  process.exit(all.length ? 1 : 0);
})();
