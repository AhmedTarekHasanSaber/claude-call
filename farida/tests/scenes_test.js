// Keeps the pictures of «طلعي الاختلافات» (game-scenes.js) right: what a scene must have, the words a small child says, and the pictures themselves.
// Run:  node farida/tests/scenes_test.js      («no errors (N checks)», or what is wrong and exit code 1); SHOW=1 prints how much every value changes
//   1. the texts: 8 scenes of 9 or 10 parts, rings inside the box and apart, a sentence for every change, a hint that gives nothing away
//   2. the words: what a child may call each thing finds that thing and no other one of the same scene (SAY)
//   3. the pictures, in Chromium: every value of every part is drawn, opaque to the corners; it changes much, inside its own ring, hardly anything
//      outside; any set of parts may be changed together and each of them still changes only its own place
const { open, ASSETS } = require('./scenes_shots.js');
const fs = require('fs'), path = require('path'), vm = require('vm');
const errs = []; let n = 0; const ok = (c, m) => { n++; if (!c) errs.push(m); return !!c; };

const IDS = ['party', 'farm', 'sea', 'space', 'garden', 'toys', 'jungle', 'beach'];
const COLOURS = ['red', 'blue', 'green', 'yellow', 'orange', 'pink', 'violet', 'purple', 'white', 'black', 'brown', 'choco', 'night'];
// what a small child may say for each thing (her own spelling, with «ال», the plural, the pet name)
const SAY = {
  party: { balloon: 'بالونة البالونة بالونات البلالين البلونة النفاخة والبالونة', window: 'الشباك شباك الشبابيك القمر الشمس الليل السما', toy: 'الدبدوب دب الدبة دباديب الأرنب أرنوب أرنوبة', dress: 'الفستان فستانها البنت البنوتة الفساتين هدومها لبسها',
    hat: 'الطرطور طرطوره البرنيطة الطاقية القبعة الولد', cake: 'التورتة تورتة الكيكة كيك الجاتوه الشمع الشمعة الشوكولاتة', drink: 'العصير الكوباية البرتقان الآيس الجيلاتي عصير', gift: 'الهدية هدية الهدايا العلبة الصندوق', ball: 'الكورة كورة الكور العربية عربية', pet: 'القطة قطة القطط البسة الكلب كلب كلبوب' },
  farm: { sun: 'الشمس شمس القمر الهلال', cloud: 'السحابة سحابة السحاب الغيمة المطر المطرة الشتا', barn: 'البيت بيت البيوت الكوخ العشة', tree: 'الشجرة شجرة الشجر التفاح التفاحة النخلة البلح', tractor: 'الجرار جرار العربية', cow: 'البقرة بقرة البقر الجاموسة',
    sheep: 'الخروف خروف الخرفان المعزة الغنمة', duck: 'البطة بطة البط بطوطة الضفدعة الضفدع الوزة', rooster: 'الديك ديك الفرخة الفراخ الكتكوت الأرنب أرنوب', flowers: 'الورد وردة الوردة الزهور' },
  sea: { sub: 'الغواصة غواصة المركب', jelly: 'القنديل قنديل القناديل', turtle: 'السلحفة السلحفاة سلحفة الزحلفة السلاحف', fish: 'السمكة سمكة السمك سمكات نيمو', tail: 'العروسة عروسة الحورية ديلها الديل البنت الأميرة', octopus: 'الأخطبوط أخطبوط',
    star: 'النجمة نجمة النجوم', crab: 'الكابوريا كابوريا الكبوريا', chest: 'الكنز كنز الصندوق الدهب الفلوس' },
  space: { moon: 'القمر قمر الهلال الأرض', star: 'النجمة نجمة النجوم نجوم', planet: 'الكوكب كوكب الكواكب زحل', saucer: 'الطبق طبق السفينة', rocket: 'الصاروخ صاروخ الصواريخ', girl: 'البنت البنوتة رائدة الرائدة بدلتها البدلة', alien: 'الكائن الكاين الفضائي الوحش العفريت', pet: 'الكلب كلب القطة قطة كلبوب', car: 'العربية عربية العجل' },
  garden: { kite: 'الطيارة طيارة الورق', air: 'المنطاد منطاد البالونة بالونة البلونة', slide: 'الزحليقة زحليقة السلم', swing: 'المرجيحة مرجيحة المراجيح الدبدوب البنت', fly: 'الفراشة فراشة الفراشات', cart: 'العربية عربية الجيلاتي الآيس الشمسية', bag: 'الشنطة شنطة الشنط', ball: 'الكورة كورة الكور', bike: 'العجلة عجلة السكوتر البسكلتة' },
  toys: { plane: 'الطيارة طيارة الطيارات', clock: 'الساعة ساعة المنبه', robot: 'الروبوت روبوت الروبو', house: 'البيت بيت القصر', horse: 'الحصان حصان الحمار', doll: 'العروسة عروسة العرايس البنت فستانها', train: 'القطر قطر القطار', drum: 'الطبلة طبلة الطبل', cubes: 'المكعبات مكعب المكعب مكعبات' },
  jungle: { parrot: 'البغبغان بغبغان الببغان العصفورة الطير', monkey: 'القرد قرد القرود الباندا الدب', snake: 'التعبان تعبان الثعبان', giraffe: 'الزرافة زرافة', lion: 'الأسد أسد النمر نمر', zebra: 'الزيبرا الحمار الوحشي الحصان', croc: 'التمساح تمساح قشطة', fruit: 'الموز موز الموزة البطيخ البطيخة', elephant: 'الفيل فيل الفيلة' },
  beach: { sun: 'الشمس شمس السحابة السحاب الغيمة', gull: 'العصفورة عصفورة العصافير الطير الحمامة', palm: 'النخلة نخلة الشجرة الفنار البرج', boat: 'المركب مركب السفينة المراكب', fish: 'الدولفين دولفين الدرفيل السمكة الحوت', umbrella: 'الشمسية شمسية الشماسي', castle: 'القصر قصر البيت الرملة القلعة', shoes: 'الشبشب شبشب الشباشب الجزمة', pail: 'الجردل جردل', ring: 'العوامة عوامة البطة بطة الفلامنجو' },
};
// a child who talks about something else must not win by it
const ELSE = 'مش عارفة يا فريدة، عايزة الحمام، ماما تعالي، أنا بطلة، هو ده صح ولا غلط؟ فين الاختلاف؟ استني شوية، هنا وهنا، فوق تحت يمين شمال';
/** what the engine does with a word: no diacritics, one spelling, the leading ال / وال / بال / لل dropped */
const norm = (t) => t.replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي'), bare = (w) => w.replace(/^(?:وال|بال|لل|ال)(?=.)/, '');
const re = (p) => new RegExp('^(?:' + p.words + ')$'), tokens = (t) => norm(t).split(/[^\u0600-\u06FF]+/).filter((w) => /[\u0621-\u064A]/.test(w));
const heard = (s, text, both) => s.parts.filter((p) => tokens(text).some((w) => re(p).test(bare(w)) || (both && re(p).test(w)))).map((p) => p.k);
const ARABIC = /^[\u0621-\u064A\u064B-\u0652\s!؟،]+$/;

(async () => {
  // ---- 1. the file alone: it loads with nothing beside it, draws in code only, asks nobody for anything
  const src = fs.readFileSync(path.join(ASSETS, 'game-scenes.js'), 'utf8'), w = {}; w.window = w;
  try { vm.runInNewContext(src, w); ok(true); } catch (e) { ok(false, 'loading throws: ' + e.message); }
  const list = (w.FaridaScenes || {}).list || [];
  for (const [bad, why] of [[/setTimeout|setInterval|requestAnimationFrame/, 'a timer of its own'], [/fetch\(|XMLHttpRequest|https?:|new Image|importScripts/, 'the network or a picture file'], [/fillText|strokeText|\.font\b/, 'text in a picture'], [/shadowBlur|\.filter\s*=/, 'a slow shadow or filter'], [/\|\|=|&&=|\?\?=|replaceAll\(|hasOwn\(|structuredClone|roundRect|createConicGradient|findLast/, 'something newer than ES2020 / Chrome 92'], [/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u, 'an emoji'], [/\bk\.(?:u|W|H|f)\b/, 'k.u / k.W / k.H / k.f inside a picture']]) ok(!bad.test(src.replace(/^\s*\/\/.*$/gm, '')), 'the file uses ' + why);
  ok(list.length === 8 && IDS.every((id) => list.some((s) => s.id === id)), 'the scenes are ' + list.map((s) => s.id));
  if (list.length) { const z = { parts: [], draw() {} }; w.FaridaScenes.add('x', 'x', z); w.FaridaScenes.add('x', 'y', z); ok(list.length === 9 && list[8].title === 'y', 'add() of the same id must replace it'); list.pop(); }

  for (const s of list) {
    const at = (p) => s.id + '.' + p.k; ok(ARABIC.test(s.title), s.id + ': the title ' + s.title); ok(typeof s.draw === 'function', s.id + ': no draw'); ok(s.parts.length === 9 || s.parts.length === 10, s.id + ': ' + s.parts.length + ' parts'); ok(new Set(s.parts.map((p) => p.k)).size === s.parts.length, s.id + ': a part twice'); ok(new Set(s.parts.map((p) => p.name)).size === s.parts.length, s.id + ': a name twice');
    for (const p of s.parts) {
      const [x, y, r] = p.at || []; ok((p.at || []).length === 3 && [x, y, r].every(Number.isFinite), at(p) + ': at'); ok(Math.abs(x) + r <= 50 && Math.abs(y) + r <= 50, at(p) + ': its ring leaves the box ' + p.at); ok(r >= 7 && r <= 22, at(p) + ': a ring of ' + r);
      ok(Array.isArray(p.b) && p.b.length >= 1 && p.b.length <= 3 && new Set(p.b.map(String)).size === p.b.length && !p.b.map(String).includes(String(p.a)), at(p) + ': its other values ' + JSON.stringify(p.b)); ok(p.a, at(p) + ': gone in the plain picture');
      ok(JSON.stringify(Object.keys(p.tell || {}).sort()) === JSON.stringify(p.b.map(String).sort()), at(p) + ': a sentence for each of ' + p.b + ', there is ' + Object.keys(p.tell || {}));
      for (const t of Object.values(p.tell || {})) ok(ARABIC.test(t) && /[!؟]$/.test(t) && t.length >= 12 && t.length <= 60, at(p) + ': the sentence «' + t + '»');
      ok(ARABIC.test(p.name) && /^ال/.test(p.name), at(p) + ': the name «' + p.name + '»'); ok(ARABIC.test(p.hint || '') && /^بصوا .*!$/.test(p.hint) && p.hint.length <= 50, at(p) + ': the hint «' + p.hint + '»'); ok(!heard(s, p.hint, 1).length, at(p) + ': the hint gives away ' + heard(s, p.hint, 1));
      ok(!/[أإآةى\u064B-\u0652\s]/.test(p.words) && /^[\u0621-\u064A|\\S*]+$/.test(p.words), at(p) + ': the words are not in the plain spelling: ' + p.words); try { re(p); ok(true); } catch (e) { ok(false, at(p) + ': the words are no regex'); }
      for (const q of s.parts) if (q !== p && s.parts.indexOf(q) > s.parts.indexOf(p)) { const d = Math.hypot(q.at[0] - x, q.at[1] - y); ok(d >= 15, at(p) + ' and ' + q.k + ' are only ' + d.toFixed(1) + ' apart'); }
      // ---- 2. the words, with an engine that always drops the article and with one that tries the word both ways
      const say = ((SAY[s.id] || {})[p.k] || '').split(' ').filter(Boolean); ok(say.length >= 2, at(p) + ': SAY has no words for it');
      for (const word of [p.name, ...say]) for (const both of [0, 1]) { const h = heard(s, word, both); ok(h.length === 1 && h[0] === p.k, at(p) + ': «' + word + '» is heard as ' + (h.join(' + ') || 'nothing')); }
      for (const alt of p.words.split('|')) for (const end of /\\S\*$/.test(alt) ? ['', 'ه', 'ات', 'ها', 'ي'] : ['']) { const word = alt.replace(/\\S\*$/, '') + end, h = s.parts.filter((q) => q !== p && (re(q).test(word) || re(q).test(bare(word)))); ok(!h.length, at(p) + ': «' + word + '» fits ' + h.map((q) => q.k) + ' too'); }
      for (const t of Object.values(p.tell || {})) ok(heard(s, t, 1).includes(p.k), at(p) + ': its sentence does not name it «' + t + '»');
    }
    ok(!heard(s, ELSE, 1).length, s.id + ': idle talk finds ' + heard(s, ELSE, 1));
  }

  // ---- 3. the pictures
  const page_errs = [], { b, page } = await open(page_errs);
  try {
    await page.evaluate(() => { const U = 3, px = 100 * U, cv = FaridaMoves.k.ctx.canvas, ctx = FaridaMoves.k.ctx;
      /** the pixels of a picture with square corners; saves and restores counted */
      window.__px = (s, v, ms) => { let d = 0; const a = ctx.save, z = ctx.restore; ctx.save = function () { d++; return a.call(this); }; ctx.restore = function () { d--; return z.call(this); }; try { __draw(s, v, ms, px, 0); } finally { delete ctx.save; delete ctx.restore; } if (d) throw new Error('save and restore are not even: ' + d); return ctx.getImageData(0, 0, px, px).data; };
      /** what differs between two pictures: how much of it lies in the ring, how wide and high it is, how strong, its middle */
      window.__diff = (A, B, at) => { const xs = [], ys = []; let inn = 0, all = 0, sum = 0; const R = (at[2] + 1.6) * U, X = (at[0] + 50) * U, Y = (at[1] + 50) * U; for (let i = 0, y = 0; y < px; y++) for (let x = 0; x < px; x++, i += 4) { const r = A[i] - B[i], g = A[i + 1] - B[i + 1], b = A[i + 2] - B[i + 2], q = Math.sqrt(r * r + g * g + b * b); if (q < 40) continue; all++; sum += q; xs.push(x); ys.push(y); if ((x - X) * (x - X) + (y - Y) * (y - Y) <= R * R) inn++; }
        const cut = (l) => { l.sort((a, b) => a - b); return [l[Math.floor(l.length * .01)], l[Math.floor(l.length * .99)]]; }; if (!all) return { area: 0 }; const [x0, x1] = cut(xs), [y0, y1] = cut(ys); return { area: all / U / U, inn: inn / all, out: (all - inn) / U / U, w: (x1 - x0) / U, h: (y1 - y0) / U, off: Math.hypot((x0 + x1) / 2 - X, (y0 + y1) / 2 - Y) / U, force: sum / all }; }; });
    for (const s of list) {
      const r = await page.evaluate((id) => { const s = __scene(id), P = __plain(s), out = { bad: [], one: [], set: [] }, safe = (what, fn) => { try { return fn(); } catch (e) { out.bad.push(what + ': ' + e.message); return null; } };
        const plain = safe('plain', () => __px(s, P, 0)); if (!plain) return out; let hole = 0; for (let i = 3; i < plain.length; i += 4) if (plain[i] < 255) hole++; out.hole = hole; for (const ms of [undefined, 777, 123456]) safe('plain at ' + ms, () => __px(s, P, ms)); const none = safe('no values', () => __px(s, {}, 0)); out.none = !!none && none.every((x, i) => x === plain[i]);
        for (const p of s.parts) for (const q of p.b) { const d = safe(p.k + '=' + q, () => __px(s, Object.assign({}, P, { [p.k]: q }), 0)); if (d) out.one.push([p.k, q, __diff(plain, d, p.at)]); }
        for (let i = 0; i < 3; i++) safe('all of them, ' + i, () => __px(s, Object.fromEntries(s.parts.map((p) => [p.k, p.b[Math.min(i, p.b.length - 1)]])), 500 * i));
        let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); for (let i = 0; i < 3; i++) { const set = s.parts.filter(() => rnd() < .5), v = Object.assign({}, P); for (const p of set) v[p.k] = p.b[Math.floor(rnd() * p.b.length)]; const A = safe('a set', () => __px(s, v, 0)); if (A) for (const p of set) { const B = safe('a set', () => __px(s, Object.assign({}, v, { [p.k]: p.a }), 0)); if (B) out.set.push([p.k, v[p.k], set.map((q) => q.k).join('+'), __diff(A, B, p.at)]); } }
        const k = FaridaMoves.k, t = []; for (let i = 0; i < 40; i++) { k.ctx.getImageData(0, 0, 1, 1); const t0 = performance.now(); __draw(s, P, i * 33, 560); t.push(performance.now() - t0); } t.sort((a, b) => a - b); out.cost = t[4]; return out; }, s.id);
      n += 3; ok(r.none, s.id + ': without values it is not the plain picture'); for (const m of r.bad) errs.push(s.id + ' ' + m); ok(r.hole === 0, s.id + ': ' + r.hole + ' pixels are not covered'); ok(r.cost < 3, s.id + ': the drawing calls take ' + (r.cost || 0).toFixed(1) + ' ms'); ok(r.one.length === s.parts.reduce((a, p) => a + p.b.length, 0), s.id + ': not every value was drawn');
      const say = (d) => ' (' + ['area', 'w', 'h', 'out', 'off', 'force'].map((q) => q + ' ' + (d[q] || 0).toFixed(1)).join(', ') + ', in ring ' + Math.round((d.inn || 0) * 100) + '%)';
      for (const [part, q, d] of r.one) { const p = s.parts.find((x) => x.k === part), m = s.id + '.' + part + '=' + q, wide = COLOURS.includes(q) ? 12 : 14; if (process.env.SHOW) console.log(m + say(d));
        ok(d.area >= 40, m + ': hardly anything changes' + say(d)); if (!d.area) continue; ok(Math.max(d.w, d.h) >= wide && Math.min(d.w, d.h) >= 8, m + ': too small to see' + say(d)); ok(d.inn >= .93 && d.out <= 22, m + ': it changes outside its ring' + say(d)); ok(d.off <= p.at[2] * .62, m + ': the ring is not round it' + say(d)); ok(d.force >= 70, m + ': too alike' + say(d)); }
      for (const [part, q, set, d] of r.set) { const m = s.id + ' ' + set + ', ' + part + '=' + q; ok(d.area >= 30 && d.inn >= .9, m + ': not only its own place' + say(d)); }
    }
  } finally { await b.close(); }
  for (const e of page_errs) errs.push('the page: ' + e);
  console.log(errs.length ? 'ERRORS (' + errs.length + ' of ' + n + ' checks):\n' + errs.join('\n') : 'no errors (' + n + ' checks)'); process.exit(errs.length ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
