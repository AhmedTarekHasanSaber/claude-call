// Dec 28 «أماكني» (he said «عايز السيتنج بتاع الاماكن ديت موجوده عندي على فريده موبايل»): her settings have the page; the list from
// farida_places, on / off, add by link and by «أنا هنا دلوقتي» (la/lo go to the house only, never kept on the page), rename, delete asks first
const { chromium } = require('playwright'); const F = require('./ftile.js'); const crypto = require('crypto');
const KEY = 'cd'.repeat(24);
const JPG = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AKp//2Q==';
// Dec 29: the house's own map, him away (blue line to the home), Heba at home; a picture in its own dots, never a lat/lon
const WHERE = (q) => ({ map: { w: q.w, h: q.h, areas: [['green', [100, 100, 300, 100, 300, 300, 100, 300]], ['water', [500, 400, 700, 400, 700, 560, 500, 560]]],
    roads: [[4, 'الطريق الدائري', [0, 300, q.w, 320]], [2, 'شارع النصر', [400, 0, 420, q.h]]], names: [['مدينة نصر', 200, 200, 'place']] },
  home: [q.w * .3, q.h * .6], places: [{ id: 'work', at: [q.w * .6, q.h * .5] }], people: [
    { who: 'him', at: [q.w * .75, q.h * .25], way: [q.w * .75, q.h * .25, q.w * .75, q.h * .6, q.w * .3, q.h * .6], home: false, t: Date.now() / 1000 - 2 * 3600, src: 'phone', place: '', eta: 'حوالي 12 كيلو من البيت، يعني تقريبًا 20 دقيقة بالعربية' },
    { who: 'her', at: null, home: true, t: Date.now() / 1000 - 300, src: 'phone', place: 'البيت', eta: '', why: herWhy },
    { who: 'k1', name: 'نورة', at: null, home: true, t: Date.now() / 1000 - 660, src: 'phone', place: 'البيت', eta: '', why: '' },
    { who: 'k2', name: 'ليان', at: null, home: true, t: Date.now() / 1000 - 120, src: 'phone', place: 'البيت', eta: '', why: '' }] });
let MINE = null, herWhy = '', noWhere = false;
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await b.newPage({ viewport: { width: 412, height: 915 } });
  const cmds = [], posted = [], outs = [], places = []; let window_her = true; const herSt = { on: true, ago: 12 }; let moreSt = [], moreCode = ''; const plPics = { her: 'old' }; let namesSt = { him: 'بابا', her: 'هبة' };
const roads = [], RD = { key: false, news: [], to: { him: 'w1', her: '' }, places: [{ id: 'w1', name: 'الشغل' }, { id: 'w2', name: 'النادي' }], today: '' };
  let pl = [{ id: 'home', name: 'البيت', have: true, on: true, own: true, in: 'بابا وصل البيت', out: 'بابا مشي من البيت',
      arrive: { on: true, text: '', auto: 'بابا وصل البيت' }, leave: { on: false, text: 'بابا خرج', auto: 'بابا مشي من البيت' } },
    { id: 'work', name: 'الشغل', have: false, on: false, own: true, in: '', out: '' },
    { id: 'p1ab', name: 'النادي', have: true, on: true, own: false, in: 'بابا وصل النادي', out: 'بابا مشي من النادي' }];
  let pics = [{ k: 'a', img: JPG, at: 1766300000, pct: 12, like: 'سامي تجربة' }, { k: 'b', img: JPG, at: 1766310000, pct: 35, like: '' }, { k: 'c', img: JPG, at: 1766320000, pct: 92, like: '' }, { k: 'd', img: JPG, at: 1766330000, pct: null, like: '' }];
  const people = [{ id: 'p1', name: 'ليان تجربة', role: 'family', pics: 3, icon: JPG.repeat(1), seen_at: Date.now() / 1000 - 60, notes: 1 },
    { id: 'p2', name: 'سامي تجربة', role: 'guest', pics: 1, seen_at: Date.now() / 1000 - 60, notes: 0 }];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text()); });
  await p.exposeFunction('nasLan', (url, body) => {
    const u = new URL(url), now = Date.now() / 1000;
    const sig = (id, ts, t) => crypto.createHmac('sha256', KEY).update(`${id}|${ts}|${t}`).digest('hex');
    if (u.pathname === '/cc/ping') return [200, JSON.stringify({ ok: true, agent: 'abc1234', t: now, via: 'lan' })];
    if (u.pathname.startsWith('/cc/out/')) {
      const topic = u.pathname.split('/')[3], q = u.searchParams;
      if (sig(q.get('id'), q.get('ts'), 'out:' + topic) !== q.get('sig')) return [403, '{}'];
      return [200, JSON.stringify({ t: now, items: topic === 'st' ? outs.slice(-12) : [], via: 'lan' })];
    }
    if (u.pathname === '/cc/in/cmd') {
      const o = JSON.parse(body); if (sig(o.id, o.ts, o.command) !== o.sig) return [403, '{}']; cmds.push(o);
      const last = o, lc = JSON.parse(o.command);
      let m = { id: last && last.id, kind: 'devices', state: { problems: [] } };
      if (lc.op === 'farida_road') { roads.push(lc); if ('key' in lc) RD.key = !!lc.key; if (lc.to) Object.assign(RD.to, lc.to); if (lc.say && RD.people) for (const [k, v] of Object.entries(lc.say)) RD.people.find((x) => x.id === k).on = !!v; if (lc.order && RD.people) RD.people.sort((a, b) => lc.order.indexOf(a.id) - lc.order.indexOf(b.id)); if (lc.map) RD.way = { say: 'فيه حادثة على الدائري، خد المحور أسرع بربع ساعة', map: { w: 800, h: 600, areas: [], roads: [], names: [] }, home: [240, 360], places: [], people: [{ who: lc.map, at: [600, 200], way: [600, 200, 240, 360], home: false }] }; if (lc.news) for (const [k, v] of Object.entries(lc.news)) RD.news = v ? [...new Set([...RD.news, k])] : RD.news.filter((x) => x !== k);
        m = { id: last.id, kind: 'devices', farida_road: RD, ...(lc.try ? { result: 'من البيت لشغلك 25 دقيقة، الطريق زحمة شوية' } : lc.news ? { result: '⚠️ المكان ده بعيد عن البيت' } : {}) }; outs.push({ t: now, m }); return [200, '{"ok":true}']; }
      if (lc.op === 'farida_places') { places.push(lc);
        if (lc.set && !lc.set.id) pl.push({ id: 'pz', name: lc.set.name, have: true, on: true, own: false, in: 'بابا وصل ' + lc.set.name, out: 'بابا مشي من ' + lc.set.name });
        if (lc.set && lc.set.id) { const x = pl.find((y) => y.id === lc.set.id); if (lc.set.name) x.name = lc.set.name; if (lc.set.link || lc.set.la) x.have = true;
          for (const k of ['arrive', 'leave']) { if (!x[k]) x[k] = { on: x.on, text: '', auto: k === 'arrive' ? x.in : x.out };
            if ((k + '_on') in lc.set) x[k].on = lc.set[k + '_on']; if ((k + '_text') in lc.set) x[k].text = lc.set[k + '_text']; } }
        if (lc.del) pl = pl.filter((y) => y.id !== lc.del);
        if (lc.her) { if (lc.her.gone) { herSt.gone = true; herSt.on = false; } else herSt.on = lc.her.on; }
        if (lc.set && lc.set.id) { const x = pl.find((y) => y.id === lc.set.id); if (x) { x.her = x.her || { arrive: { on: false, text: '', auto: 'ماما وصلت' }, leave: { on: false, text: '', auto: 'ماما مشيت' } };
          for (const k of ['arrive', 'leave']) { if (('her_' + k + '_on') in lc.set) x.her[k].on = lc.set['her_' + k + '_on']; if (('her_' + k + '_text') in lc.set) x.her[k].text = lc.set['her_' + k + '_text']; } } }
        if (lc.pic) { if (lc.pic.jpg) plPics[lc.pic.k === 'me' ? 'him' : lc.pic.k] = String(lc.pic.jpg.length); else delete plPics[lc.pic.k === 'me' ? 'him' : lc.pic.k]; }
        moreCode = '';
        if (lc.names) Object.assign(namesSt, lc.names);
        if (lc.more && lc.more.set) { const q = lc.more.set; let k = q.id && moreSt.find((y) => y.id === q.id);
          if (!k) { k = { id: 'k' + (moreSt.length + 1), name: '', g: 1, on: true, linked: false, ago: null, pid: '', f: { board: 0, cams: 1, cal: 0, clock: 1, news: 0, meet: 0, mic: 1, spk: 1, face: 0 } }; moreSt.push(k); } Object.assign(k, q, { id: k.id }); }
        if (lc.more && lc.more.del) moreSt = moreSt.filter((y) => y.id !== lc.more.del);
        if (lc.more && lc.more.code) moreCode = '482913';
        if (lc.sw) { const k = moreSt.find((y) => y.id === lc.sw.id); if (k && k.f) k.f[lc.sw.k] = lc.sw.v; }
        // Jan 1: a house that knows each person's devices (MINE set): one more, its name, its switches, the one that says the place, its unlinking
        if (lc.dev) { const D = [MINE || [], ...moreSt.map((k) => k.devs || [])], at = (id) => D.find((l) => l.some((d) => d.id === id)) || [], q = lc.dev; if (q.code) moreCode = '640219';
          if (q.set) { const l = at(q.set.id), d = l.find((y) => y.id === q.set.id); if ('n' in q.set) d.n = q.set.n; if (q.set.main) l.forEach((y) => { y.main = y === d; }); } if (q.del) { const l = at(q.del); l.splice(l.findIndex((d) => d.id === q.del), 1); } }
        if (lc.sw && MINE) [MINE, ...moreSt.map((k) => k.devs || [])].flat().forEach((d) => { if (d.id === lc.sw.id) d.f[lc.sw.k] = lc.sw.v; });
        if (lc.tie) { const k = moreSt.find((y) => y.id === lc.tie.id); if (k) k.pid = lc.tie.pid; }
        if (lc.set && lc.set.id && 'k1_arrive_on' in lc.set) { const x = pl.find((y) => y.id === lc.set.id); x.more = { k1: { arrive: { on: lc.set.k1_arrive_on, text: '', auto: '' }, leave: { on: false, text: '', auto: '' } } }; }
        m = { id: last.id, kind: 'devices', farida_places: pl, farida_more: moreSt, farida_pl_pics: Object.assign({}, plPics), farida_names: Object.assign({}, namesSt), farida_soon: ['meet'], ...(MINE ? { farida_mine: MINE, farida_door: true, farida_kinds: 2 } : {}), farida_board_phones: 1, farida_apps: [{ id: 'plex', name: 'Plex' }, { id: 'yt', name: 'YouTube' }], ...(lc.pic ? { result: '✓ اتحفظت' } : {}), ...(moreCode ? { farida_more_code: moreCode } : {}), ...(lc.more ? { result: '✓ اتحفظ' } : {}), ...(window_her ? { farida_her: herSt } : {}), ...(lc.where && !noWhere ? { farida_where: WHERE(lc.where) } : {}), ...(lc.set || lc.del || lc.her ? { result: '✓ اتحفظ' } : {}) }; }
      if (lc.op === 'farida_place_test') { places.push(lc); m = { id: last.id, kind: 'devices', result: '✓ ظهر على التلفزيون: «بابا وصل الشغل»' }; }
      if (lc.op === 'farida_people') m = { id: last.id, kind: 'devices', farida_people: people };
      if (lc.op === 'farida_learn') { if (lc.name) people.push({ id: 'p9', name: lc.name, role: lc.role, pics: 0, notes: 0, who: lc.who, how: lc.how });
        m = { id: last.id, kind: 'devices', result: '✓ فريدة مستنية ' + (lc.name || 'ليان تجربة') + ' يقف قدامها (٣ دقايق)', farida_people: people }; }
      if (lc.op === 'farida_pic_move') { pics = pics.filter((x) => x.k !== lc.k); m = { id: last.id, kind: 'devices', result: '✓ الصورة اتنقلت، وفريدة هتعرفه صح', farida_pics: { id: lc.id, pics } }; }
      if (lc.op === 'farida_pics') m = { id: last.id, kind: 'devices', farida_pics: { id: lc.id, pics } };
      if (lc.op === 'farida_pic_del') { pics = pics.filter((x) => x.k !== lc.k); m = { id: last.id, kind: 'devices', result: '✓ فريدة شالت الصورة دي', farida_pics: { id: lc.id, pics } }; }
      outs.push({ t: now, m }); return [200, '{"ok":true}'];
    }
    return [404, '{}'];
  });
  await p.exposeFunction('ntfyPost', (u, body) => { posted.push(u + ' ' + body); });
  await p.addInitScript(([KEY]) => {
    localStorage.setItem('homeSecret', KEY); localStorage.setItem('lanBase', 'http://10.0.0.5:8973');
    const of = window.fetch.bind(window);
    window.fetch = (u, o) => { u = String(u); if (u.includes('ntfy.sh')) { if (o && o.method === 'POST') window.ntfyPost(u, String(o.body || '')); return Promise.resolve(new Response('')); }
      if (u.includes('generativelanguage')) return Promise.resolve(new Response('{"models":[]}')); return of(u, o); };
    window.Native = new Proxy({}, { get: (_, k) => k === 'lanFetch' ? (id, url, body) => window.nasLan(url, body).then(([c, t]) => window.__lanCb(id, c, t))
      : k === 'getState' ? () => JSON.stringify({ server: 'https://ntfy.sh', channel: 'cc-test1234567890abcd', enabled: true, status: 'متصل ✅', placeAlways: !!window.__always, placeShare: true, placeWatch: { on: true, got: 30, sent: 30, ok: 30, fails: 0, err: '' }, versionCode: 51, uiVersion: 1, queue: 0, hasGeminiKey: true })
      : k === 'getGeminiKey' ? () => '' : k === 'getLanBase' ? () => ''
      : k === 'getCallers' || k === 'getRules' ? () => '{}' : k === 'takeBlocked' ? () => '[]' : k === 'getWaiting' ? () => '' : k === 'isAirplane' ? () => false
      : k === 'askPlaceAlways' ? () => { window.__askedAlways = 1; } : k === 'setPlaceShare' ? (v) => { window.__share = v; }
      : k === 'lastPlace' ? () => JSON.stringify({ la: 30.0987654, lo: 31.2345678, acc: 20, age: 5 }) : k === 'getQuestion' ? () => '' : k === 'tagWatchAllowed' ? () => true : () => undefined });
  }, [KEY]);
  await require('./route.js')(p); await p.goto('http://localhost:8765/app/index.html'); await p.waitForTimeout(2500);
  await p.click('.nav [data-t=farida]'); await p.waitForTimeout(800);
  const last = () => { const f = cmds.map((c) => JSON.parse(c.command)).filter((c) => /^farida_/.test(c.op || '')); return f[f.length - 1] || {}; };
  // Jan 1, 2027 («طلع الاشخاص من جوا الاماكن ووديها ال اعدادات / و زرار الاماكن برضو وديه الاعدادات»): three doors now: the people and the places
  // from the settings, each straight to its page and «رجوع» straight back to the settings; the map alone from Farida's tab
  const tabTo = async (t) => { for (let i = 0; i < 4 && (await p.$('body > div:not(.closing) > .sheet')); i++) { await p.click('.sheetback button'); await p.waitForTimeout(600); }
    if (!(await p.$(`.nav [data-t=${t}].on`))) { await p.evaluate((t) => document.querySelector(`.nav [data-t=${t}]`).click(), t); await p.waitForTimeout(900); } };
  const openPl = async (ms) => { await tabTo('settings'); await p.click('#splaces'); await p.waitForSelector('#fplnpl:not(:empty)', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(ms || 500); };
  const openMap = async (ms) => { await tabTo('farida'); await p.click('.ftile[data-t=where]'); await p.waitForTimeout(ms || 2300); };
  if (await p.$('.ftile[data-t=places], .ftile[data-t=people]')) errs.push('the places / her people are still tiles in Farida\'s tab');
  await openPl(); await p.waitForSelector('#fplnpl:not(:empty)', { timeout: 20000 }).catch(() => {});
  if (await p.$('.fplaces .fplk, #fplgoppl, .fplaces #fplmore, #fplmap')) errs.push('the people (or the map) are still inside «أماكني»');
  // «جرّب» is at the top, whatever place is chosen
  await p.waitForSelector('#fpltry:not([hidden]) .chip[data-tp]', { timeout: 15000 }).catch(() => errs.push('no «جرّب» at the top'));
  // Dec 29 («شاشة بتوضح الخريطة والشخصيتين بابا وهبة … واخر مرة جاب اللوكيشن من كام ساعة»)
  await openMap(500);
  if (await p.$('.fplonly input, .fplonly .sw, .fplonly #fpltry, .fplonly #fplroad, .fplonly #fplgopl')) errs.push('a setting inside the map alone');
  await p.waitForSelector('#fplmap:not([hidden]) canvas', { timeout: 20000 }).catch(() => errs.push('no map in «أماكني»'));
  { const t = await p.$eval('#fplmap', (e) => e.textContent.replace(/\s+/g, ' '));
    if (!/بابا · حوالي 12 كيلو من البيت/.test(t) || !/آخر مكان من 2 ساعة · من الموبايل/.test(t)) errs.push('him on the map: ' + t);
    if (!/هبة · في البيت/.test(t) || !/آخر مكان من 5 دقيقة/.test(t)) errs.push('her on the map: ' + t);
    const pos = await p.evaluate(() => { const b = document.querySelector('#fplmap .pmap').getBoundingClientRect(), r = (q) => { const x = document.querySelector('#fplmap .pmap ' + q).getBoundingClientRect(); return [(x.left + x.width / 2 - b.left) / b.width, (x.top + x.height / 2 - b.top) / b.height]; };
      return { home: r('.pmhome'), him: r('.pmpin[data-who=him]'), her: r('.pmpin[data-who=her]') }; });
    if (!(pos.him[0] > pos.home[0] + .2 && pos.him[1] < pos.home[1] - .15)) errs.push('him not up-right of the home: ' + JSON.stringify(pos));
    if (Math.hypot(pos.her[0] - pos.home[0], (pos.her[1] - pos.home[1]) * .6) > .15) errs.push('her not by the home: ' + JSON.stringify(pos));
    // Dec 30 («نورة … مش ظاهرة على الخريطة جنبي أنا وليان»): three at home, each in a place of its own beside the house
    { const px = await p.evaluate(() => ['her', 'k1', 'k2'].map((w) => { const e = document.querySelector('#fplmap .pmap .pmpin[data-who=' + w + ']'); if (!e) return null; const r = e.getBoundingClientRect(); return [r.left, r.top]; }));
      if (px.some((x) => !x)) errs.push('someone at home is not on the map: ' + JSON.stringify(px));
      else for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (Math.hypot(px[i][0] - px[j][0], px[i][1] - px[j][1]) < 20) errs.push('two at home on top of each other: ' + JSON.stringify(px)); }
    if (!places.some((c) => c.where && c.where.w > 0)) errs.push('no where asked');
    // Dec 29 («ارسم path حقيقي»): the road, not a straight line: his colour down the corner of the way, nothing on the straight middle
    { const px = await p.$eval('#fplmap canvas', (cv) => { const g = cv.getContext('2d'), W = cv.width, H = cv.height, k = Math.min(W / 800, H / 600), ox = (W - 800 * k) / 2, oy = (H - 600 * k) / 2;
        const at = (x, y) => { const d = g.getImageData(Math.round(ox + x * k), Math.round(oy + y * k), 1, 1).data; return Math.abs(d[0] - 90) + Math.abs(d[1] - 169) + Math.abs(d[2] - 255) < 60; };
        return [at(600, 270), at(420, 255)]; });
      if (!px[0]) errs.push('no road drawn'); if (px[1]) errs.push('a straight line is still drawn'); }
    herWhy = 'ask'; await p.click('#fplmap .pmrf'); await p.waitForTimeout(2500);
    { const t2 = await p.$eval('#fplmap', (e) => e.textContent.replace(/\s+/g, ' '));
      if (!/هبة · مستنية موافقة هبة على موبايلها/.test(t2) || await p.$('#fplmap .pmap .pmpin[data-who=her]')) errs.push('her waiting for her OK: ' + t2); }
    herWhy = ''; await p.click('#fplmap .pmrf'); await p.waitForTimeout(2500);
    await p.$eval('#fplmap', (e) => e.scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
    await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-pmap.png') });
    await p.click('#fplmap .pmap'); await p.waitForSelector('#fmapbig canvas', { timeout: 15000 }).catch(() => errs.push('the big map did not open'));
    await p.waitForTimeout(900); await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-pmapbig.png') });
    await p.click('.fmapbig [data-x]'); await p.waitForTimeout(600);
    if (await p.$('.fmapbig')) errs.push('the big map did not close'); }
  // his switch off (not «allowed all the time» yet): the page sends no fix of its own
  if (cmds.some((o) => /farida_fix/.test(o.command))) errs.push('a fix went with his switch off');
  const lp = () => { const w = places.filter((x) => !x.where); return w[w.length - 1] || {}; };   // (the map asks for itself: not what he pressed)
  // Dec 30 («نظّم لي لوحة أماكني»): people and places each on their own page, opened from two buttons under the map
  const top = async () => { for (let i = 0; i < 3 && (await p.$('.fplpls')); i++) { await p.click('.sheetback button'); await p.waitForTimeout(600); } };
  // Jan 2: a place shows its name row only; a tap on it opens the rest (the tests open them all, as he would)
  const openRows = async () => { for (const h of await p.$$('.fplpls .fplrow:not(.open) .fplhead .ri > b')) await h.click(); await p.waitForTimeout(200); };
  const goPl = async () => { if (await p.$('.fplpls')) return openRows(); if (!(await p.$('#fplgopl')) || await p.$('.fplppl')) await openPl(); await p.click('#fplgopl'); await p.waitForTimeout(800);
    if (!await p.$('.fplpls .fplrow') || await p.$('.fplpls .fplrow.open') || await p.$eval('.fplpls .fplrow .fplme', (e) => e.offsetParent !== null).catch(() => true)) errs.push('the places are not closed at first');
    await openRows(); if (await p.$('.fplpls .fplrow:not(.open)')) errs.push('a tap does not open a place'); };
  // Dec 31: each person is a row that opens what is inside; the tests open all of them (once a row is open it stays open across redraws)
  const openAll = () => p.evaluate(() => document.querySelectorAll('.fplk.hd:not(.open) > .fplhd .pmrow').forEach((h) => h.querySelector('.pmtx').click()));
  let checkedHd = false;
  const goPpl = async () => { if (!(await p.$('.fplppl'))) {
      if (!checkedHd) { if (!(await p.$('#fplmap'))) await openMap(); if (await p.evaluate(() => [...document.querySelectorAll('#fplmap .pmwho')].some((e) => e.offsetParent))) errs.push('the people rows still under the map'); }
      await tabTo('settings'); await p.click('#sdevs'); await p.waitForTimeout(2300);
      if (!checkedHd) { await p.click('.sheetback button'); await p.waitForTimeout(800);   // «رجوع» from the people = the settings at once, not an empty «أماكني»
        if ((await p.$('.fplaces')) || !(await p.$('.nav [data-t=settings].on'))) errs.push('back from the people did not land on the settings'); await p.click('#sdevs'); await p.waitForTimeout(2300); }
      if (!checkedHd) { checkedHd = true;
        if (!(await p.$('.fplk.hd[data-k=me] .fplhd .pmrow'))) errs.push('no map row heading a person');
        if (await p.evaluate(() => !!document.querySelector('.fplk.hd[data-k=me] > .row').offsetParent)) errs.push('a person opens closed'); } }
    await openAll(); await p.waitForTimeout(300); };
  await openPl();
  if (!/الأماكن/.test(await p.$eval('#fplgopl', (e) => e.textContent).catch(() => ''))) errs.push('no places button');
  if (await p.$('.fplaces:not(.fplpls) .fplrow')) errs.push('the places are still on the first page');
  await goPl();
  if ((await p.$$('.fplaces .fplrow')).length !== 3) errs.push('rows: ' + (await p.$$('.fplaces .fplrow')).length);
  if (await p.$('.fplrow[data-id=home] [data-a=del]')) errs.push('home can be deleted');
  // two switches each, with their own words; an older house (no arrive / leave) shows its one switch as both
  const sws = await p.$$eval('.fplrow[data-id=home] .fplme .fplleg .sw', (e) => e.map((x) => x.classList.contains('on')));
  if (sws.join() !== 'true,false') errs.push('home switches: ' + sws);
  if (await p.$eval('.fplrow[data-id=home] input[data-t=leave]', (e) => e.value) !== 'بابا خرج') errs.push('his own words are not in the box');
  if (!/أوتوماتيك: بابا وصل البيت/.test(await p.$eval('.fplrow[data-id=home] input[data-t=arrive]', (e) => e.placeholder))) errs.push('the automatic words are not shown');
  if ((await p.$$('.fplrow[data-id=p1ab] .fplleg .sw.on')).length !== 2) errs.push('an older house: its one switch is not both');
  if (!(await p.$eval('.fplrow[data-id=work] .fplleg .sw', (e) => e.disabled))) errs.push('a place with no point can be switched on');
  if (!(await p.$eval('.fplrow[data-id=work] .sw[data-a=her_arrive]', (e) => e.disabled))) errs.push('her switch on a place with no point');
  // the phone itself: «Allow all the time» first (in his own row of «الأشخاص»)
  await goPpl(); if (!(await p.$('.fplk[data-k=me] #fplmest'))) errs.push('his row has no phone line');
  if (!(await p.$('#fplallow'))) errs.push('no «اسمح» for the phone telling the house');
  await p.click('#fplallow'); if (!(await p.evaluate(() => window.__askedAlways))) errs.push('«اسمح» did not ask Android');
  await p.evaluate(() => { window.__always = 1; }); await p.waitForTimeout(6500);
  // Dec 29 (PlaceWatch's own sends never reached the house): with the switch on, opening «أماكني» sends the phone's fix through the page
  { const n0 = cmds.length; await tabTo('settings'); await p.click('#splaces'); await p.waitForTimeout(6000);
    const fx = cmds.slice(n0).map((o) => JSON.parse(o.command)).filter((c) => c.op === 'farida_fix');
    if (fx.length !== 1 || fx[0].la !== 30.0987654 || fx[0].src !== 'phone' || !(fx[0].acc === 20)) errs.push('the page\'s fix: ' + JSON.stringify(fx).replace(/[0-9]{2}\.[0-9]+/g, '<n>'));
    const ls = await p.evaluate(() => JSON.stringify(localStorage)); if (/30\.09|31\.23/.test(ls)) errs.push('a place kept on the page'); }
  await goPpl();
  if (!/البيت استلم مكانك/.test(await p.$eval('#fplpw', (e) => e.textContent).catch(() => ''))) errs.push('what the phone did is not shown');
  await p.waitForTimeout(400); await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-places.png'), fullPage: true });
  await goPl();
  await p.click('.fplrow[data-id=home] .fplleg .sw[data-a=leave]'); await p.waitForTimeout(1500);
  if (!lp().set || lp().set.id !== 'home' || lp().set.leave_on !== true) errs.push('leave switch: ' + JSON.stringify(lp()));
  await p.fill('.fplrow[data-id=home] input[data-t=arrive]', 'طارق رجع'); await p.dispatchEvent('.fplrow[data-id=home] input[data-t=arrive]', 'change'); await p.waitForTimeout(1500);
  if (!lp().set || lp().set.arrive_text !== 'طارق رجع') errs.push('arrive words: ' + JSON.stringify(lp()));
  await p.fill('.fplrow[data-id=home] input[data-t=arrive]', ''); await p.dispatchEvent('.fplrow[data-id=home] input[data-t=arrive]', 'change'); await p.waitForTimeout(1500);
  if (!lp().set || lp().set.arrive_text !== '') errs.push('back to automatic: ' + JSON.stringify(lp()));
  await p.fill('.fplrow[data-id=work] input[data-t=link]', 'https://maps.app.goo.gl/w0rk'); await p.click('.fplrow[data-id=work] [data-a=link]'); await p.waitForTimeout(1500);
  if (!lp().set || lp().set.id !== 'work' || lp().set.link !== 'https://maps.app.goo.gl/w0rk') errs.push('link per place: ' + JSON.stringify(lp()));
  if (await p.$('[data-news]')) errs.push('a bulletin switch on a place (it is per person now)');
  await openRows();
  await p.click('.fplrow[data-id=p1ab] [data-a=here]'); await p.waitForTimeout(4500);
  if (!lp().set || lp().set.id !== 'p1ab' || lp().set.la !== 30.0987654 || lp().set.name) errs.push('here per place: ' + JSON.stringify(lp()));
  await p.fill('#fplname', 'الجيم'); await p.fill('#fpllink', 'https://maps.app.goo.gl/abc'); await p.click('#fplbylink'); await p.waitForTimeout(1500);
  if (!lp().set || lp().set.name !== 'الجيم' || lp().set.link !== 'https://maps.app.goo.gl/abc' || lp().set.id) errs.push('add by link: ' + JSON.stringify(lp()));
  if ((await p.$$('.fplaces .fplrow')).length !== 4) errs.push('the new place is not listed');
  await p.fill('#fplname', 'هنا'); await p.click('#fplhere'); await p.waitForTimeout(4500);
  if (!lp().set || lp().set.name !== 'هنا' || lp().set.la !== 30.0987654) errs.push('add here: ' + JSON.stringify(lp()));
  const html = await p.content(); if (/0987654|2345678/.test(html) || /0987654/.test(JSON.stringify(await p.evaluate(() => Object.assign({}, localStorage))))) errs.push('a point stayed on the page');
  p.once('dialog', (d) => d.dismiss()); await p.click('.fplrow[data-id=p1ab] [data-a=del]'); await p.waitForTimeout(500);
  if (lp().del) errs.push('a cancelled delete still went');
  p.once('dialog', (d) => d.accept()); await p.click('.fplrow[data-id=p1ab] [data-a=del]'); await p.waitForTimeout(1500);
  if (lp().del !== 'p1ab' || await p.$('.fplrow[data-id=p1ab]')) errs.push('delete: ' + JSON.stringify(lp()));
  // Dec 28 night: his wife's phone: its switch, when it last spoke to the house, and her two switches per place
  await goPpl();
  if (!/12 دقيقة/.test(await p.$eval('.fplk[data-k=her]', (e) => e.textContent).catch(() => ''))) errs.push('her phone row: ' + await p.$eval('.fplk[data-k=her]', (e) => e.textContent).catch(() => 'none'));
  // the same settings for everyone: photo and name on each row
  // (Dec 31: no «غيّر الاسم» chip: a tap on the name opens a box in place and «احفظ» saves it)
  for (const k of ['me', 'her']) if (!(await p.$(`.fplk[data-k=${k}] [data-face=${k}]`)) || !(await p.$(`.fplk[data-k=${k}] .fplnm`)) || await p.$(`.fplk[data-k=${k}] [data-k=name]`)) errs.push('no photo / name on ' + k);
  await p.click('.fplk[data-k=her] .fplhd .pmtx > b'); await p.waitForTimeout(300);
  if (!(await p.isVisible('.fplk[data-k=her] .fplnm input'))) errs.push('a tap on the name opens no box');
  await p.fill('.fplk[data-k=her] .fplnm input', 'أم ليان'); await p.click('.fplk[data-k=her] [data-k=nmsave]'); await p.waitForTimeout(1500);
  if (await p.isVisible('.fplk[data-k=her] .fplnm')) errs.push('the name box stays after save');
  if (!lp().names || lp().names.her !== 'أم ليان') errs.push('her rename: ' + JSON.stringify(lp()));
  if (!/أم ليان/.test(await p.$eval('.fplk[data-k=her]', (e) => e.textContent))) errs.push('her new name not shown');
  await p.click('.fplk[data-k=her] .sw[data-k=on]'); await p.waitForTimeout(1500);
  if (!lp().her || lp().her.on !== false) errs.push('her phone switch: ' + JSON.stringify(lp()));
  await goPl();
  await p.click('.fplrow[data-id=home] .sw[data-a=her_arrive]'); await p.waitForTimeout(1500);
  if (!lp().set || lp().set.her_arrive_on !== true || lp().set.id !== 'home') errs.push('her arrive switch: ' + JSON.stringify(lp()));
  await p.fill('.fplrow[data-id=home] input[data-t=her_leave]', 'ماما خرجت'); await p.dispatchEvent('.fplrow[data-id=home] input[data-t=her_leave]', 'change'); await p.waitForTimeout(1500);
  if (!lp().set || lp().set.her_leave_text !== 'ماما خرجت') errs.push('her leave words: ' + JSON.stringify(lp()));
  // Dec 28: a photo for each person (on the phone only) and a new name for every place, home too
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==', 'base64');
  await goPpl();
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('.fplk[data-k=her] [data-face=her]')]);
  await fc.setFiles({ name: 'heba.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(800);
  const pic = await p.evaluate(() => (JSON.parse(localStorage.getItem('cc_pplpic') || '{}').her || '').slice(0, 15));
  if (pic !== 'data:image/jpeg') errs.push('her photo not kept: ' + pic);
  if (!(await p.$('.fplk[data-k=her] .fplface img'))) errs.push('her photo not shown');
  await goPl(); if ((await p.$$('.fplherlegs .fplface img')).length < 1) errs.push('her photo not on the places');
  // Dec 29 («مش لاقي مكان أغيّر منه صورة كل شخص على الخريطة» / «كل مكان … لوجو … بالضغط على الايكون»): from the map's row and the place's icon
  // (Dec 31: the map's rows moved to «الأشخاص», each heading its person)
  await top(); await goPpl();
  if (!(await p.$('.fplk[data-k=me] .fplhd .pmrow [data-face=me]'))) errs.push('no photo button on the person rows');
  { const [f2] = await Promise.all([p.waitForEvent('filechooser'), p.click('.fplk[data-k=me] .fplhd .pmface[data-face=me]')]); await f2.setFiles({ name: 'me.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(800);
    if (!(await p.$('.fplk[data-k=me] .fplhd .pmface[data-face=me] img'))) errs.push('his photo not on the person row'); }
  // Jan 2: «غيّر الصورة» left the row's head for a big open / close button
  if (await p.$('.fplk .fplhd .pmpic')) errs.push('the change-photo chip still on a person head');
  { const was = !!(await p.$('.fplk[data-k=me].open'));
    await p.click('.fplk[data-k=me] .fplhd .pmexp'); await p.waitForTimeout(300);
    if (!!(await p.$('.fplk[data-k=me].open')) === was) errs.push('the open button does not open / close the person');
    await p.click('.fplk[data-k=me] .fplhd .pmexp'); await p.waitForTimeout(300);
    if (!!(await p.$('.fplk[data-k=me].open')) !== was) errs.push('the open button does not toggle back'); }
  await top();
  await goPl();
  { const [f3] = await Promise.all([p.waitForEvent('filechooser'), p.click('.fplrow[data-id=work] .fpllogo')]); await f3.setFiles({ name: 'work.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(800);
    if (!(await p.$('.fplrow[data-id=work] .fpllogo.has img'))) errs.push('the place logo not shown');
    const k = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('cc_pplpic') || '{}')).sort().join(',')); if (!/pl:work/.test(k)) errs.push('logo not kept: ' + k); }
  await openMap(); await p.waitForSelector('#fplmap .pmap .pmplace[data-pid=work] img', { timeout: 15000 }).catch(() => {}); if (!(await p.$('#fplmap .pmap .pmplace[data-pid=work] img'))) errs.push('the work logo not on the map'); await goPl();
  { const [f4] = await Promise.all([p.waitForEvent('filechooser'), p.click('.fplrow[data-id=home] .fpllogo')]); await f4.setFiles({ name: 'home.png', mimeType: 'image/png', buffer: png }); await p.waitForTimeout(800); }
  // Dec 29 («الصور … مش بتظهر على الشاشة»): each photo / logo reaches the house through its door, never ntfy
  if (posted.some((x) => x.includes('data:image'))) errs.push('a photo went through ntfy');
  await p.waitForTimeout(2500);
  { const sent = places.filter((x) => x.pic).map((x) => x.pic.k); for (const k of ['her', 'me', 'pl:work', 'pl:home']) if (!sent.includes(k)) errs.push('photo not sent to the house: ' + k + ' (' + sent.join(',') + ')');
    for (const k of ['me', 'pl:work', 'pl:home']) if (!(k === 'me' ? plPics.him : plPics[k])) errs.push('the house lacks ' + k);
    const big = places.filter((x) => x.pic && x.pic.k === 'pl:work').pop(); if (big && !/^data:image\/jpeg;base64,/.test(big.pic.jpg)) errs.push('not a jpeg');
    const d = await p.evaluate(() => localStorage.getItem('cc_pplpic_dirty')); if (d && d !== '{}') errs.push('still waiting: ' + d); }
  if (!(await p.$('.fplrow[data-id=home] .chip[data-a=name]'))) errs.push('no rename for home');
  if (await p.$('.fplrow[data-id=home] .chip[data-a=del]')) errs.push('home can be deleted');
  p.once('dialog', (d) => d.accept('بيت العيلة')); await p.click('.fplrow[data-id=home] .chip[data-a=name]'); await p.waitForTimeout(1500);
  if (!lp().set || lp().set.name !== 'بيت العيلة' || lp().set.id !== 'home') errs.push('home rename: ' + JSON.stringify(lp()));
  // Dec 29 («ضيفلي شخصين كمان للاماكن»): a name, girl / boy, a code to link, a switch on each place, a «جرّب» chip
  await goPpl();
  await p.fill('#fplkname', 'سلمى'); await p.click('#fplmore [data-addg="1"]'); await p.click('#fplkadd'); await p.waitForTimeout(1800);
  { const q = places.filter((x) => x.more).pop(); if (!q || q.more.set.name !== 'سلمى' || q.more.set.g !== 1) errs.push('add more: ' + JSON.stringify(q)); }
  if (!(await p.$('#fplmore .fplk[data-k=k1]'))) errs.push('no k1 row');
  await openAll(); await p.waitForTimeout(300);
  // (Dec 31: girl / boy is the icon by the photo; a tap switches it)
  if (!(await p.$('#fplmore .fplk[data-k=k1] .fplhd .fplg.girl')) || await p.$('#fplmore .fplk[data-k=k1] .chips [data-k=g]')) errs.push('no girl icon by the photo');
  await p.click('#fplmore .fplk[data-k=k1] .fplg'); await p.waitForTimeout(1500);
  { const q = places.filter((x) => x.more).pop(); if (!q || !q.more.set || q.more.set.g !== 0) errs.push('the icon switches girl / boy: ' + JSON.stringify(q)); }
  if (!(await p.$('#fplmore .fplk[data-k=k1].open'))) errs.push('the icon tap closed the person');
  await p.click('#fplmore .fplk[data-k=k1] .fplg'); await p.waitForTimeout(1500);   // (back to a girl for the tests below)
  { const q = places.filter((x) => x.more).pop(); if (!q || !q.more.set || q.more.set.g !== 1) errs.push('back to a girl: ' + JSON.stringify(q)); }
  await p.click('#fplmore .fplk[data-k=k1] [data-k=code]'); await p.waitForTimeout(1800);
  { const t = await p.$eval('#fplmore .fplk[data-k=k1] .fplcode', (e) => (e.hidden ? 'HIDDEN ' : '') + e.textContent).catch(() => 'none'); if (!/482 913/.test(t) || /HIDDEN/.test(t)) errs.push('code: ' + t); }
  // (Jan 1, 2027: a device is linked in one place, under its person: the second card of codes on the first page is gone)
  await top(); if (await p.$('#fplpair')) errs.push('the codes are in two places');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-places-main.png'), fullPage: true });
  await goPl();
  await p.click('.fplrow[data-id=work] .fplklegs[data-kw=k1] [data-a=k1_arrive]'); await p.waitForTimeout(1800);
  { const q = places.filter((x) => x.set && 'k1_arrive_on' in x.set).pop(); if (!q || q.set.id !== 'work' || q.set.k1_arrive_on !== true) errs.push('k1 switch: ' + JSON.stringify(q)); }
  if (!(await p.$('#fpltry [data-tw=k1]'))) errs.push('no k1 in «جرّب»');
  await goPpl(); await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-places-ppl.png'), fullPage: true }); await goPl();
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-places-more.png'), fullPage: true });
  // Dec 30 («يختار أكتر من شخص»): several chosen at once, the verbs by gender and plural
  { const btn = () => p.$$eval('#fpltry [data-test]', (bs) => bs.map((b) => b.textContent.trim() + '|' + b.dataset.who));
    const tap = (k) => p.evaluate((k) => document.querySelector('#fpltry [data-tw=' + k + ']').click(), k);
    await tap('him'); await p.waitForTimeout(200);   // (the last one stays)
    if ((await btn())[1] !== 'وصل|him') errs.push('him alone: ' + await btn());
    await tap('k1'); await p.waitForTimeout(200); await tap('him'); await p.waitForTimeout(200);
    if ((await btn()).join() !== 'داخلة عليه|k1,وصلت|k1,مشيت|k1') errs.push('a girl alone: ' + await btn());
    await tap('him'); await p.waitForTimeout(200);
    if ((await btn()).join() !== 'داخلين عليه|k1,him,وصلوا|k1,him,مشيوا|k1,him') errs.push('several: ' + await btn());
    await tap('k1'); await p.waitForTimeout(200); }
  // Dec 29: «جرّب» sends the house's test of the same news, and a second try within 30 s waits
  await p.click('.fplrow[data-id=home] .fplme [data-test=arrive]'); await p.waitForTimeout(1800);
  const t1 = places.filter((x) => x.op === 'farida_place_test');
  if (t1.length !== 1 || t1[0].place !== 'home' || t1[0].kind !== 'arrive' || t1[0].who !== 'him') errs.push('test try: ' + JSON.stringify(t1));
  if (!/ظهر على التلفزيون/.test(await p.$eval('#fplst', (e) => e.textContent))) errs.push('test answer not shown');
  // Dec 29 («تجربه الاماكن مش شغاله»): the try is drawn on the phone too
  { const t = await p.$eval('.fmaptry', (e) => e.textContent.replace(/\s+/g, ' ')).catch(() => 'none');
    if (!/بابا وصل الشغل/.test(t) || !(await p.$('.fmaptry .pmap .pmpin[data-who=him]'))) errs.push('no try on the phone: ' + t);
    await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-pmaptry.png') });
    await p.click('.fmaptry [data-x]'); await p.waitForTimeout(700); if (await p.$('.fmaptry')) errs.push('the try did not close'); }
  await p.click('.fplrow[data-id=home] .fplherlegs [data-test=leave]'); await p.waitForTimeout(800);
  if (places.filter((x) => x.op === 'farida_place_test').length !== 1) errs.push('a second try within 30 s was sent');
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-places-her.png'), fullPage: true });
  // an older house (no map yet): the card is there all the same, in words, with the photos
  noWhere = true; await openMap(7000);
  { const t = await p.$eval('#fplmap', (e) => (e.hidden ? 'HIDDEN ' : '') + e.textContent.replace(/\s+/g, ' ')).catch(() => 'none');
    if (!/الخريطة هتظهر هنا أول ما البيت ياخد التحديث بتاعها/.test(t) || /HIDDEN/.test(t) || !/غيّر الصورة/.test(t)) errs.push('no map yet: ' + t); }
  await p.$eval('#fplmap', (e) => e.scrollIntoView({ block: 'start' })); await p.waitForTimeout(300);
  await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-pmap-old.png') });
  // Dec 30 (one Farida app, each person's switches from «أماكني»): the switches, the board's three states, «قريب», «ده مين؟», adopt
  await goPpl();
  { const r = '.fplk[data-k=k1] '; const t = await p.$eval(r + '.fplsw', (e) => e.textContent).catch(() => '');
    if (!/اللي في تطبيقه · 4\/8/.test(t) || /الساعة/.test(t)) errs.push('the switches closed: ' + t);
    await p.click(r + '[data-k=fsw]'); await p.waitForTimeout(400);
    { const t2 = await p.$eval(r + '.fplsw', (e) => e.textContent);
      if (!/على الشاشة/.test(t2) || !/اللعب والحكايات/.test(t2) || !/التحكم في لوحة النجوم · مقفولة/.test(t2) || !/الاجتماعات · قريب/.test(t2) || !/الفوازير · قريب/.test(t2) || !/الإفيهات والقفشات · قريب/.test(t2) || /الموقع/.test(t2)) errs.push('the switches open: ' + t2); }
    if (!(await p.$(r + '[data-fs=meet][disabled]'))) errs.push('«قريب» not disabled');
    // Jan 2: «وضع المذاكرة» shows only once the house knows the key (no dead «قريب» for it)
    if (await p.$(r + '[data-fs=study]')) errs.push('study shown before the house knows it');
    // (Dec 31: each of the tablet's apps its own switch, once the house sends them; the one «البرامج» chip goes)
    if (!(await p.$(r + '[data-fs="app:plex"]')) || !(await p.$(r + '[data-fs="app:yt"]')) || await p.$(r + '[data-fs=apps]')) errs.push('the apps one by one');
    await p.click(r + '[data-fs=board]'); await p.waitForTimeout(1200);
    if (!lp().sw || lp().sw.k !== 'board' || lp().sw.v !== 1) errs.push('board switch: ' + JSON.stringify(lp()));
    if (!/لوحة النجوم · يتفرج/.test(await p.$eval(r + '.fplsw', (e) => e.textContent))) errs.push('board shows 1 and stays open');
    await p.click(r + '[data-fs=cams]'); await p.waitForTimeout(1200);
    if (!lp().sw || lp().sw.k !== 'cams' || lp().sw.v !== 0) errs.push('cams switch: ' + JSON.stringify(lp()));
    if (!(await p.$(r + '[data-k=adopt]'))) errs.push('no adopt on an unlinked row');
    await p.click(r + '[data-k=tie]'); await p.waitForTimeout(1200);
    await p.click('.fpltie [data-pid=p1]').catch(() => errs.push('no person to pick')); await p.waitForTimeout(1500);
    if (!lp().tie || lp().tie.id !== 'k1' || lp().tie.pid !== 'p1') errs.push('tie: ' + JSON.stringify(lp()));
    if (!/ده مين؟: ليان تجربة/.test(await p.$eval(r + '[data-k=tie]', (e) => e.textContent))) errs.push('tie name shown: ' + await p.$eval(r + '[data-k=tie]', (e) => e.textContent)); }
  // Jan 1: each person's devices and his own, each with its switches, its code and its unlinking; a house of before shows none of it (all of the above)
  { const on = { board: 1, cams: 1, cal: 1, clock: 1, news: 1, meet: 1, mic: 1, spk: 1, face: 1, draw: 1, riddle: 1, joke: 1, story: 1, q20: 1, games: 1, song: 1, photo: 1, apps: 1, pray: 1, sfx: 1, dress: 1, quip: 1, count: 1, 'app:plex': 1, 'app:yt': 0 };
    const tabF = Object.assign({}, on); delete tabF.cal; MINE = [{ id: 'tab', kind: 'tablet', n: '', main: false, ago: 3, v: 176, f: tabF }, { id: 'd00aa1', kind: 'phone', n: 'موبايل الشغل', main: false, ago: 40, v: 181, f: Object.assign({}, on, { board: 2 }) },
      { id: 'car', kind: 'car', n: '', main: false, ago: 5, v: 179, f: { hot: 1, usb: 1, adbw: 1, news: 1, cmd: 1, mind: 1, arrive: 1 } }, { id: 'tv', kind: 'tv', n: '', main: false, ago: null, v: 179, one: 0, can: 1, f: { cams: 1, saver: 1, news: 1, arrive: 1, board: 1 } }];
    const k1 = moreSt.find((k) => k.id === 'k1'); k1.linked = true; k1.devs = [{ id: 'd00bb1', kind: 'phone', n: '', main: true, ago: 9, v: 176, f: Object.assign({}, on) }, { id: 'd00bb2', kind: 'phone', n: 'تابلتها', main: false, ago: null, v: 0, f: Object.assign({}, on, { cams: 0 }) }];
    await tabTo('settings');   // (read from the house again, as above)
    await goPpl(); const r = '.fplk[data-k=k1] ', t = await p.$eval(r + '.fpldevs', (e) => e.textContent.replace(/\s+/g, ' ')).catch(() => 'none');
    if (!/الموبايل آخر مرة كلّم البيت .* · الإصدار 176 · هو اللي بيقول المكان/.test(t) || !/تابلتها لسه ماكلّمش البيت/.test(t) || !/ضيف جهاز/.test(t) || /تابلت البيت/.test(t)) errs.push('her devices: ' + t);
    if (await p.$(r + '[data-k=code]') || !(await p.$(r + '[data-k=tie]')) || (await p.$$(r + '[data-k=tie]')).length !== 1) errs.push('the old code button, or «ده مين؟» more than once');
    await p.evaluate(() => localStorage.setItem('lanBase', 'http://192.168.1.5:8973'));
    // Jan 2, 2027: «حدّث دلوقتي» on a phone's row, what came of it, and why an update didn't go on; a house of before sends none of it
    { const d1 = r + '[data-dev=d00bb1] ', D = k1.devs[0], tx = (s) => p.$eval(s, (e) => e.textContent.replace(/\s+/g, ' ')).catch(() => 'none'); if (await p.$(r + '[data-dk$=":update"], ' + r + '[data-why]')) errs.push('what the house didn\'t say on a phone\'s row');
      Object.assign(D, { acts: ['update'], why: 'أندرويد رفض يركّب النسخة الجديدة' }); await p.click(d1 + '[data-k=fsw]'); await p.click(d1 + '[data-fs=mic]'); await p.waitForTimeout(1200); if (!/حدّث دلوقتي/.test(await tx(d1)) || !/^أندرويد رفض/.test(await tx(d1 + '[data-why].warn'))) errs.push('a phone\'s update: ' + await tx(d1));
      await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-devs-upd.png') });
      D.said = 'اتبعتت للموبايل، مستني رده…'; delete D.why; await p.click(d1 + '[data-dk="phone:update"]'); await p.waitForTimeout(1200); if (JSON.stringify(lp().dev) !== '{"upd":"d00bb1"}' || !/مستني رده…/.test(await tx(d1)) || await p.$(d1 + '[data-why]')) errs.push('update a phone: ' + JSON.stringify(lp()) + await tx(d1));
      D.said = '✓ لقى النسخة 184، وبينزّلها'; await p.waitForTimeout(11500); if (!/لقى النسخة 184/.test(await tx(d1))) errs.push('the phone\'s answer comes by itself: ' + await tx(d1)); const n = places.length; await p.waitForTimeout(11500); if (places.length !== n) errs.push('it goes on asking after the phone answered');
      await p.click(d1 + '[data-fs=mic]'); await p.click(d1 + '[data-k=fsw]'); await p.waitForTimeout(1200); }
    const d2 = r + '[data-dev=d00bb2] '; await p.click(d2 + '[data-k=fsw]'); await p.waitForTimeout(400); await p.click(d2 + '[data-fs=cams]'); await p.waitForTimeout(1200);
    if (JSON.stringify(lp().sw) !== '{"id":"d00bb2","k":"cams","v":1}') errs.push('a device\'s own switch: ' + JSON.stringify(lp())); if (await p.$(r + '[data-dev=d00bb1] [data-fs]')) errs.push('the other device opened with it');
    await p.click(d2 + '[data-dk=main]'); await p.waitForTimeout(1200); if (!lp().dev || lp().dev.set.main !== 1 || lp().dev.set.id !== 'd00bb2') errs.push('main: ' + JSON.stringify(lp()));
    p.once('dialog', (d) => d.accept('مدرسة')); await p.click(d2 + '[data-dk=name]'); await p.waitForTimeout(1200); if (!lp().dev || lp().dev.set.n !== 'مدرسة' || !/مدرسة/.test(await p.$eval(d2, (e) => e.textContent))) errs.push('name: ' + JSON.stringify(lp()));
    await p.click(r + '[data-dk=add]'); await p.waitForTimeout(1500); if (JSON.stringify(lp().dev) !== '{"code":{"who":"k1"}}') errs.push('add: ' + JSON.stringify(lp()));
    const cd = () => p.evaluate(() => [...document.querySelectorAll('.fplcode')].filter((c) => !c.hidden).map((c) => (c.dataset.cd || c.id) + ':' + c.querySelector('b').textContent)); let c = await cd(); if (!c.includes('+k1:640 219')) errs.push('the new one\'s code: ' + c); if (!/192\.168\.1\.5:8973\/f$/.test(await p.$eval('.fplcode[data-cd="+k1"]', (e) => e.textContent))) errs.push('where a new device gets her from'); await p.evaluate(() => localStorage.removeItem('lanBase'));
    await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-devs.png') });
    k1.devs.push({ id: 'd00bb3', kind: 'phone', n: '', main: false, ago: 0, v: 181, f: Object.assign({}, on) }); await p.click(r + '[data-dev=d00bb1] [data-k=fsw]'); await p.click(r + '[data-dev=d00bb1] [data-fs=mic]'); await p.waitForTimeout(1500); c = await cd(); if (c.length) errs.push('the code stays after it was used: ' + c);
    p.once('dialog', (d) => d.dismiss()); await p.click(d2 + '[data-dk=del]'); await p.waitForTimeout(500); if (lp().dev && lp().dev.del) errs.push('unlinked without his yes'); p.once('dialog', (d) => d.accept()); await p.click(d2 + '[data-dk=del]'); await p.waitForTimeout(1200); if (!lp().dev || lp().dev.del !== 'd00bb2' || await p.$(d2)) errs.push('unlink: ' + JSON.stringify(lp()));
    const me = '.fplk[data-k=me] '; await p.evaluate(() => { const e = document.querySelector('.fplk[data-k=me]'); if (!e.classList.contains('open')) e.querySelector('.pmrow').click(); }); await p.waitForTimeout(300);
    const t3 = await p.$eval(me + '.fpldevs', (e) => e.textContent.replace(/\s+/g, ' ')).catch(() => 'none'); if (!/تابلت البيت/.test(t3) || !/موبايل الشغل/.test(t3) || /هو اللي بيقول المكان/.test(t3)) errs.push('his devices: ' + t3); if (await p.$(me + '[data-dev=tab] [data-dk=del]') || await p.$(me + '[data-k=tie]')) errs.push('the tablet unlinked from here, or «ده مين؟» on his own row');
    await p.click(me + '[data-dev=tab] [data-k=fsw]'); await p.waitForTimeout(400); if (await p.$(me + '[data-dev=tab] [data-fs=cal]')) errs.push('a switch the tablet has not'); if (/الشغل/.test(await p.$eval(me + '[data-dev=tab] .fplsw', (e) => e.textContent))) errs.push('a group with nothing in it'); await p.click(me + '[data-dev=tab] [data-fs=board]'); await p.waitForTimeout(1200); if (JSON.stringify(lp().sw) !== '{"id":"tab","k":"board","v":0}') errs.push('the tablet\'s board: ' + JSON.stringify(lp()));
    await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-devs-me.png') });
    p.once('dialog', (d) => d.accept()); await p.click(me + '[data-dk=addtab]'); await p.waitForTimeout(1500); if (JSON.stringify(lp().dev) !== '{"code":{"who":"him","kind":"tablet"}}') errs.push('the tablet\'s code: ' + JSON.stringify(lp()));
    // Jan 1, 2027 («نفس التطبيق الواحد يبقى لكل الأجهزة بما فيهم التلفزيون والعربية»): the car and the TV stand with his devices, each with its own switches
    { const car = me + '[data-dev=car] ', tv = me + '[data-dev=tv] ', tx = (s) => p.$eval(s, (e) => e.textContent.replace(/\s+/g, ' ')).catch(() => 'none');
      if (!/العربية/.test(await tx(car)) || !/التلفزيون/.test(await tx(tv))) errs.push('the car / the TV among his devices: ' + await tx(car) + ' | ' + await tx(tv));
      if (await p.$(car + '[data-dk=code], ' + tv + '[data-dk=code]')) errs.push('a phone\'s code on the car / the TV');
      await p.click(car + '[data-k=fsw]'); await p.waitForTimeout(400); const c1 = await tx(car + '.fplsw'); if (!/الهوت سبوت يفتح/.test(c1) || !/USB debugging/.test(c1) || !/Wireless debugging/.test(c1) || /على الشاشة/.test(c1)) errs.push('the car\'s switches: ' + c1);
      await p.click(car + '[data-fs=hot]'); await p.waitForTimeout(1200); if (JSON.stringify(lp().sw) !== '{"id":"car","k":"hot","v":0}') errs.push('the hotspot\'s switch: ' + JSON.stringify(lp()));
      // Jan 2, 2027 («كل خصائصهم ووظايفهم يتم التحكم فيها من الموبايل الرئيسي بعد ربطهم»): a house of before sends none of it; then the five switches, what the car took of them, what she does there now, and two orders
      if (await p.$(car + '[data-wait], ' + car + '[data-dk^="car:"], ' + car + '[data-fs=maps]')) errs.push('what the house didn\'t say on the car\'s row');
      { const D = MINE.find((d) => d.kind === 'car'); Object.assign(D.f, { maps: 1, music: 1, calls: 1, mic: 1, sound: 1 }); Object.assign(D, { now: 'b', wait: [], old: 0, set: 0, acts: ['update', 'behind'], ago: 0 });
        await p.click(car + '[data-fs=news]'); await p.waitForTimeout(1200); const c2 = await tx(car); if (!/شغالة دلوقتي وهي ورا/.test(c2) || !/الخرايط/.test(c2) || !/الأغاني/.test(c2) || !/المكالمات/.test(c2) || !/بتسمع وبتتكلم\s*المايك\s*صوتها/.test(c2) || await p.$(car + '[data-wait]')) errs.push('the car\'s five: ' + c2);
        D.wait = ['maps', 'mic']; D.set = 1; await p.click(car + '[data-fs=maps]'); await p.waitForTimeout(1200); if (JSON.stringify(lp().sw) !== '{"id":"car","k":"maps","v":0}') errs.push('the maps\' switch: ' + JSON.stringify(lp()));
        if (!/^لسه ما وصلتش للعربية: الخرايط · المايك$/.test(await tx(car + '[data-wait]')) || !(await p.$(car + '[data-wait].warn'))) errs.push('on its way: ' + await tx(car + '[data-wait]'));
        await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-car-wait.png') });
        D.wait = []; const n0 = places.length; await p.waitForTimeout(11500); if (!/^العربية خدت اختياراتك ✓$/.test(await tx(car + '[data-wait]')) || places.length <= n0) errs.push('the page asks again and says it was taken: ' + await tx(car + '[data-wait]'));
        const n1 = places.length; await p.waitForTimeout(11500); if (places.slice(n1).some((x) => !x.where))   /* (the map's picture asks once for itself: no asking again) */ errs.push('it goes on asking with nothing on its way');
        D.old = 1; D.wait = ['sound']; D.said = '✓ لقت النسخة 184، وبتنزّلها'; await p.click(car + '[data-dk="car:update"]'); await p.waitForTimeout(1200); if (JSON.stringify(lp().dev) !== '{"car":"update"}' || !/لقت النسخة 184/.test(await tx(car)) || !/محتاجة تحديث عشان تاخد: صوتها/.test(await tx(car + '[data-wait]'))) errs.push('update now: ' + JSON.stringify(lp()) + await tx(car));
        D.old = 0; D.wait = []; D.now = 't'; D.said = '✓ بقت ورا'; await p.click(car + '[data-dk="car:behind"]'); await p.waitForTimeout(1200); if (JSON.stringify(lp().dev) !== '{"car":"behind"}' || !/بتتكلم دلوقتي/.test(await tx(car))) errs.push('behind: ' + JSON.stringify(lp()));
        await p.evaluate(() => document.querySelector('[data-dev=car]').scrollIntoView({ block: 'start' })); await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-car-row.png') }); }
      await p.click(tv + '[data-k=fsw]'); await p.waitForTimeout(400); const t1 = await tx(tv + '.fplsw'); if (!/الكاميرات وأحداثها/.test(t1) || !/صور الشاشة/.test(t1) || !/نشرة الأخبار/.test(t1)) errs.push('the TV\'s switches: ' + t1);
      await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-devs-kinds.png') });
      { const D = MINE.find((d) => d.kind === 'tv'); if (await p.$(tv + '[data-dk="tv:update"]')) errs.push('an update for a TV the house can\'t reach'); Object.assign(D, { acts: ['update'], v: 183, said: 'بدوّر على نسخة جديدة للتلفزيون…' }); await p.click(tv + '[data-fs=news]'); await p.waitForTimeout(1200);
        await p.click(tv + '[data-dk="tv:update"]'); await p.waitForTimeout(1200); if (JSON.stringify(lp().dev) !== '{"tv":"update"}' || !/بدوّر على نسخة/.test(await tx(tv))) errs.push('update the TV: ' + JSON.stringify(lp()) + await tx(tv));
        D.said = 'ما اكتملش: اللي على التلفزيون زي ما هو'; D.why = 'التحديث ما كملش: مفيش مساحة كفاية على الجهاز'; await p.waitForTimeout(11500); if (!/مفيش مساحة/.test(await tx(tv + '[data-why]'))) errs.push('why the TV stayed: ' + await tx(tv));
        await p.evaluate(() => document.querySelector('[data-dev=car]').scrollIntoView({ block: 'start' })); await p.screenshot({ path: require('path').join(require('os').tmpdir(), 'cc-devs-rows.png') }); delete D.said; delete D.why; await p.click(tv + '[data-fs=news]'); await p.waitForTimeout(1200); }
      p.once('dialog', (d) => d.dismiss()); await p.click(tv + '[data-dk=tvone]'); await p.waitForTimeout(600); if (lp().dev && lp().dev.tv) errs.push('the TV changed without his yes');
      p.once('dialog', (d) => d.accept()); await p.click(tv + '[data-dk=tvone]'); await p.waitForTimeout(1200); if (JSON.stringify(lp().dev) !== '{"tv":"one"}') errs.push('the one Farida on the TV: ' + JSON.stringify(lp()));
      p.once('dialog', (d) => d.dismiss()); await p.click(car + '[data-dk=del]'); await p.waitForTimeout(500); if (lp().dev && lp().dev.del) errs.push('the car unlinked without his yes');
      p.once('dialog', (d) => d.accept()); await p.click(me + '[data-dk=addcar]'); await p.waitForTimeout(1200); if (JSON.stringify(lp().dev) !== '{"code":{"who":"him","kind":"car"}}') errs.push('the car\'s code: ' + JSON.stringify(lp()));
      // Jan 2, 2027: the TV the same way: its code, no address of a file that isn't its own, and its unlinking once it is in
      if (await p.$(tv + '[data-dk=del]')) errs.push('a TV with no link offers to undo it'); await p.evaluate(() => localStorage.setItem('lanBase', 'http://192.168.1.5:8973'));
      await p.click(me + '[data-dk=addtv]'); await p.waitForTimeout(1500); if (JSON.stringify(lp().dev) !== '{"code":{"who":"him","kind":"tv"}}') errs.push('the TV\'s code: ' + JSON.stringify(lp()));
      const tc = await tx('.fplcode[data-cd="+me"]'); if (!/640 219/.test(tc) || /\/f/.test(tc)) errs.push('the TV\'s code on his page: ' + tc);
      MINE.find((d) => d.kind === 'tv').in = 1; await p.click(tv + '[data-fs=saver]'); await p.waitForTimeout(1500); if ((await cd()).length) errs.push('the TV is in and its code still shows');
      p.once('dialog', (d) => d.dismiss()); await p.click(me + '[data-dk=addtv]'); await p.waitForTimeout(500); if (lp().dev) errs.push('another TV without his yes');
      p.once('dialog', (d) => d.accept()); await p.click(tv + '[data-dk=del]'); await p.waitForTimeout(1200); if (!lp().dev || lp().dev.del !== 'tv') errs.push('the TV unlinked: ' + JSON.stringify(lp())); await p.evaluate(() => localStorage.removeItem('lanBase')); }
    MINE = null; delete k1.devs; }
  // Dec 30 («امسح هبه اللي فوق»): her slot has its own delete; gone = off the persons page
  await goPpl();
  p.once('dialog', (d) => d.accept()); await p.click('.fplk[data-k=her] [data-k=del]').catch(() => errs.push('no delete on her row')); await p.waitForTimeout(1800);
  if (!lp().her || lp().her.gone !== true) errs.push('her delete sent: ' + JSON.stringify(lp()));
  if (await p.$('.fplk[data-k=her]')) errs.push('her row still there after delete');
  // Dec 31 (he said yes to TomTom): the key goes to the house once, the field is cleared, nothing kept on the phone; his work and hers are picked from his places
  await openPl();
  { const has = await p.$('#fplroad'); if (!has) errs.push('no TomTom card');
    else { const t0 = await p.$eval('#fplroad', (e) => e.textContent);
      if (!/لسه مفيش مفتاح TomTom/.test(t0) || !/مشوار بابا/.test(t0) || /شغلي|شغل /.test(t0) || await p.$('#fplroad [data-rw=her]')) errs.push('road card: ' + t0);
      if (await p.$('#fprkey, #fprsave') || !/الإعدادات/.test(t0)) errs.push('the TomTom key is still on the road card (it lives in the settings now)'); RD.key = true; await p.evaluate(() => document.querySelector('#fplroad [data-rw=him]').dispatchEvent(new Event('change'))); await p.waitForTimeout(1500);
      if (!/مفتاح TomTom محفوظ/.test(await p.$eval('#fplroad', (e) => e.textContent))) errs.push('key saved not shown on the road card');
      // Jan 2 «عايز الاشخاص dynamic مش static» + «شيل شغل ماما، وشغلي خليها زي الباقيين … مشوار <اسمه>»: whoever is in «الأشخاص» gets a row
      // («مشوار» and the name, his too), «her» never; a place still set for «her» is taken off once
      RD.people = [{ id: 'him', name: 'الأدمن' }, { id: 'her', name: 'ماما' }, { id: 'k2', name: 'نورة' }]; RD.to.her = 'w1';
      await p.evaluate(() => document.querySelector('#fprtry').click()); await p.waitForTimeout(2500);
      { const t = await p.$eval('#fplroad', (e) => e.textContent); if (!/مشوار الأدمن/.test(t) || await p.$('#fplroad [data-rw=her]')) errs.push('road rows: ' + t.slice(0, 200)); }
      if (!roads.some((x) => x.to && x.to.her === '')) errs.push('her old place not taken off');
      if (!await p.$('#fplroad [data-rw=k2]') || !/مشوار نورة/.test(await p.$eval('#fplroad', (e) => e.textContent))) errs.push('an added person has no road row');
      // Jan 2 «checkbox … جنب كل اسم … نشره او لا» + «ارتب الاسامي فعرض النشره» + «خريطه تظهر الطريق مع كل اسم»: a check per name, «↑», and the map
      RD.people.forEach((x) => { x.on = true; }); RD.maps = 1; await p.evaluate(() => document.querySelector('#fplroad [data-rw=k2]').dispatchEvent(new Event('change'))); await p.waitForTimeout(1500);
      if ((await p.$$('#fplroad [data-rsay]')).length !== 2 || await p.$('#fplroad [data-rup=him]') || !await p.$('#fplroad [data-rup=k2]')) errs.push('no check / order per name');
      await p.click('#fplroad [data-rsay=k2]'); await p.waitForTimeout(1500);
      if (((roads[roads.length - 1].say) || {}).k2 !== 0 || !await p.$('#fplroad .fprpick.off [data-rsay=k2]:not(.on)')) errs.push('the check not sent / shown: ' + JSON.stringify(roads[roads.length - 1]));
      await (await p.$('#fplroad')).screenshot({ path: require('os').tmpdir() + '/cc-road.png' });
      await p.click('#fplroad [data-rup=k2]'); await p.waitForTimeout(1500);
      if (JSON.stringify(roads[roads.length - 1].order) !== '["k2","him"]' || (await p.$$eval('#fplroad [data-rw]', (e) => e.map((x) => x.dataset.rw).join())) !== 'k2,him') errs.push('order: ' + JSON.stringify(roads[roads.length - 1]));
      await p.click('#fplroad [data-rmap=him]'); await p.waitForTimeout(2000);
      if (!await p.$('.fmaptry #frmap .pmap') || !/حادثة/.test(await p.textContent('.fmaptry'))) errs.push('no map of the way'); await p.evaluate(() => document.querySelector('.fmaptry [data-x]').click());
      await p.evaluate(() => { const x = document.querySelector('#fplroad [data-rw=k2]'); x.value = 'w2'; x.dispatchEvent(new Event('change')); }); await p.waitForTimeout(1500);
      if ((roads[roads.length - 1].to || {}).k2 !== 'w2') errs.push('the added person\'s place not sent: ' + JSON.stringify(roads[roads.length - 1]));
      await p.evaluate(() => document.querySelector('#fprtry').click()); await p.waitForTimeout(1500);
      if (!/25 دقيقة/.test(await p.$eval('#fplroad', (e) => e.textContent))) errs.push('try result not shown'); } }
  console.log(errs.join('\n') || 'no errors'); await b.close();
})();
