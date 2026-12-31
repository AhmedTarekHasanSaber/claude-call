// Always something else (build 100). He said, Dec 24 at 22:56: «لما تقوليلها فازوره و تحلها ماتقوليهاش تاني كتير لانها بتزهق . ابقي قولي حجات مختلفه دايما /
// زي فازوره المشط اللي ليه سنان ده اللي قولتيها اكتر من مره».
// What it was: three tellers who knew nothing of each other. sure.js began its ten riddles at the comb after every start of hers (jokes and secrets the same way), the games had a memory
// of their own, and a child's «قولي» after her own call «عندي فزورة…» was left to Google, whose most famous riddle is the comb.
// Now: one book (riddles-w.js) and one memory for all who tell from it, which outlives her updates (localStorage of the page).
//   riddle(ok, his words) → the row's number: one never told, by lot; then the one told longest ago; a solved one (or one whose answer she gave) not for 45 days
//   solved(row) · words(row) · is(row, words) · joke() · secret() · fact() · story(about) → never told first, too; the same one again within 8 s (his words are asked twice: early, and whole)
//   mark() / back(m)   what was told since then wasn't told after all (the same words come once more; a game nobody asked for)
//   offers(words)      she has just offered one by herself, and these words say yes («قولي»، «إيه هي؟»), or he wants another of the kind she told → riddle | joke | story | fact | secret | ""
//   what Google tells by itself is noted when the talk closes; the ones they are tired of stand among the facts of every talk
(function (W) {
  "use strict"; if (W.FaridaRiddles && W.FaridaRiddles.rows) return;   // (one memory, whoever loads it first)
  const KEY = "faridaBook", MINUTE = 60000, REST = 45 * 1440, SAME = 8000, KEEP = 600;
  const flat = (t) => " " + String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " ";
  const B = W.FaridaBook || { riddles: [], jokes: [], secrets: [], facts: [], story: { who: [], where: [], what: [] } }, rows = B.riddles;
  // the ten sure.js began again with after every start of hers: told, all of them; and the one he named
  const OLD = ["المشط", "البطيخة", "الحفرة", "السحابة", "الساعة", "الشمعة", "الإزازة", "البيضة", "الخريطة", "الجزمة"], TIRED = "المشط اللي له سنان";
  let given = 0;   // (sure.js reads his words at the time it is given: its tests, any day)
  const timed = (f, n) => (...a) => { given = a[n] ? +a[n] : 0; try { return f(...a); } finally { given = 0; } };
  const now = () => { const P = W.FaridaPlug; return given || (P && P.clock ? P.clock().getTime() : Date.now()); }, minute = () => Math.floor(now() / MINUTE);
  const keyOf = (r) => flat(typeof r === "string" ? r : r[1]).trim().replace(/^ال(?=\S{2})/, "");
  const hash = (t) => { let h = 5381; for (const c of flat(t)) h = (h * 33 + c.charCodeAt(0)) >>> 0; return h.toString(36); };

  // ---- the memory: r = riddles {answer: [told at, solved at]}, j s f w p t = jokes, secrets, facts, a story's who / where / what {hash: told at} (minutes), g = Google's own riddles (their first words)
  let M = null, seed = 7, J = [], base = 0, last = {};
  const S = { told: 0, solved: 0, own: 0 };   // today's, for the heartbeat
  const save = () => { try { W.localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) {} };
  function load() {
    seed = (Date.now() % 2147483000) + 1; J = []; base = 0; last = {}; let o = null; try { o = JSON.parse(W.localStorage.getItem(KEY) || "null"); } catch (e) {}
    M = { v: 1, r: {}, j: {}, s: {}, f: {}, w: {}, p: {}, t: {}, g: [] }; if (o && o.v === 1) {   // (the review: an array for a map, or a value that is no clock, threw later, in the middle of a game)
      const clock = (e) => (typeof e === "number" && isFinite(e)) || (Array.isArray(e) && e.length <= 3 && e.every((x) => typeof x === "number" && isFinite(x)));
      for (const k of Object.keys(M)) { const x = o[k]; if (k === "v" || !x || typeof x !== "object" || Array.isArray(x) !== Array.isArray(M[k])) continue; if (Array.isArray(x)) M[k] = x.filter((s) => typeof s === "string").slice(-4); else { M[k] = {}; for (const i of Object.keys(x)) if (clock(x[i])) M[k][i] = x[i]; } }
      return; }
    const was = minute() - 1440; let g = null; try { g = JSON.parse(W.localStorage.getItem("faridaGames") || "null"); } catch (e) {}   // the first time: what the games told before, and the old ten
    if (g && g.s) for (const k of Object.keys(g.s)) if (/^r:\d+$/.test(k) && g.s[k] && rows[k.slice(2) - 1]) M.r[keyOf(rows[k.slice(2) - 1])] = [was, 0];   // (their first was the comb, which is out)
    OLD.forEach((x, i) => { M.r[keyOf(x)] = [was, i ? 0 : was]; }); save();
  }
  /** every change can be taken back (mark / back) */
  function set(o, k, v) { J.push([o, k, o[k]]); if (J.length > KEEP) { J.splice(0, 200); base += 200; } if (v === undefined) delete o[k]; else o[k] = v; }
  const mark = () => [base + J.length, seed];
  function back(m) { if (!m || m[0] < base || (m[0] === base + J.length && m[1] === seed)) return; while (base + J.length > m[0]) { const [o, k, v] = J.pop(); if (v === undefined) delete o[k]; else o[k] = v; } seed = m[1]; save(); }
  const lot = (n) => { seed = (seed * 48271) % 2147483647; return Math.floor((seed / 2147483647) * n); };
  /** which of these keys now: never told, by lot; then told longest ago */
  function pick(m, keys) {
    let b = Infinity, l = []; keys.forEach((k, i) => { const e = m[k], v = !e ? 0 : typeof e === "number" ? e : Math.max(e[0], e[1] ? e[1] + REST : 0); if (v < b) { b = v; l = [i]; } else if (v === b) l.push(i); });
    return l.length ? l[lot(l.length)] : -1;
  }
  /** a text of this kind; asked again within 8 s = the same words of his once more: the same one */
  function one(m, list, name) {
    const o = last[name]; if (o && Math.abs(now() - o[0]) < SAME) return list[o[1]] || ""; const i = pick(M[m], list.map(hash)); if (i < 0) return "";
    set(M[m], hash(list[i]), minute()); set(last, name, [now(), i]); S.told++; save(); return list[i];
  }

  // ---- riddles
  const cache = {}, cards = () => (W.FaridaPics && W.FaridaPics.by) || {};
  /** every word that is right: the row's own, and its picture's */
  const words = (r) => [r[2], r[4] && cards()[r[4]] ? cards()[r[4]].words : r[2] ? "" : keyOf(r)].filter(Boolean).join("|");   // (no picture there: the answer itself)
  function is(r, t) { const w = words(r), k = keyOf(r) + (r[4] && cards()[r[4]] ? "+" : ""); try { return !!w && (cache[k] || (cache[k] = new RegExp(" و?(?:ال|بال|لل|فال|عال)?(?:" + w + ")(?= )"))).test(t); } catch (e) { return false; } }
  /** a small one in front of her (he told the house: «KG»): none that needs thinking */
  function small() { try { return ((W.Faces && W.Faces.presentIds && W.Faces.presentIds()) || []).some((i) => { const k = W.Mind && W.Mind.kid && W.Mind.kid(i); return !!(k && k.kg); }); } catch (e) { return false; } }
  /** build 126: a big one of the house (10+) in front, and no small child with her: only riddles that need thinking */
  function big() { try { return !!(W.FaridaTeen && W.FaridaTeen.here()); } catch (e) { return false; } }
  /** Dec 30 (he asked): only grown people of hers in front: what she tells is a grown person's (told so by the house, or him; one whose age nobody said isn't) */
  function grown() { try { const l = (W.Faces && W.Faces.presentIds && W.Faces.presentIds()) || []; return !!l.length && l.every((i) => (W.Mind && W.Mind.child ? W.Mind.child(i) === 0 : false) || !!(W.Faces.isOwner && W.Faces.isOwner(i))); } catch (e) { return false; } }
  /** a child of the house in front (told so by the house), whatever the age: «فزورة صعبة» from her isn't the grown ones' (Fable, Dec 31: the thinking ones have a shroud and a death in them) */
  function kidHere() { try { return ((W.Faces && W.Faces.presentIds && W.Faces.presentIds()) || []).some((i) => W.Mind && W.Mind.child && W.Mind.child(i) > 0); } catch (e) { return false; } }
  /** asked for hard ones: «صعبة», «أصعب», «للكبار», «محتاجة تفكير», «الأسئلة دي عبيطة» (never «مش صعبة», «صعبان عليا», «فزورة عبيطة») */
  const HARD = / (?<!(?:مش|بلاش|غير) )(?:و?صعب(?!ان)\S*|و?اصعب|جامده|للكبار|تفكير)(?= )| (?:دي|الاسئله|اسئله|الفوازير|فوازير|كلها|كله|سهله و) (?:\S+ )?عبيط\S* /;
  function riddle(ok, said) {
    const adult = grown(), asked = HARD.test(flat(said)) && !small() && (big() || adult || !kidHere()), hard = / (?:و?صعب\S*|جامده|للكبار) /.test(flat(said)) || asked || (!small() && (big() || adult)), kg = !hard && small(); let l = rows.map((r, i) => i).filter((i) => (!ok || ok(rows[i])) && !(kg && rows[i][5]) && (rows[i][5] !== 2 || adult || asked || (!small() && big()) || (/ للكبار /.test(flat(said)) && !small())));   // (ticket #16, Dec 30 night: a big one of the house takes the grown ones too)
    if (hard) { const h2 = adult || asked || (big() && !small()) ?   /* (Dec 30, 18:54: «الأسئلة دي عبيطة… قولي فوازير صعبة» got the folk ones again: asked for hard = the thinking ones, with no small one in front) */ l.filter((i) => rows[i][5] === 2 && !M.r[keyOf(rows[i])]) : [], g2 = asked && !h2.length ? l.filter((i) => rows[i][5] === 2) : [], h = h2.length ? h2 : g2.length ? g2 : l.filter((i) => rows[i][5] && !M.r[keyOf(rows[i])]), all = l.filter((i) => rows[i][5]); if (h.length) l = h; else if (all.length && !small() && (big() || adult)) l = all; }   // (a big one: the hard ones told longest ago, never a baby's)
    const k = pick(M.r, l.map((i) => keyOf(rows[i]))); if (k < 0) return -1; const i = l[k], e = M.r[keyOf(rows[i])]; set(M.r, keyOf(rows[i]), [minute(), (e && e[1]) || 0]); set(last, "riddle", [now(), i]); S.told++; save(); return i;
  }
  /** solved, or she gave the answer: known, either way */
  function solved(r) { if (!r) return; const k = keyOf(r), e = M.r[k]; if (e && e[1] && minute() - e[1] < 1) return; set(M.r, k, [e ? e[0] : minute(), minute()]); S.solved++; save(); }

  // ---- jokes, secrets, facts, and what a story is about
  const joke = () => { const a = grown() && B.jokesBig, t = !a && !small() && big() && B.jokesTeen; return one("j", a || t || B.jokes, a ? "jokeBig" : t ? "jokeTeen" : "joke"); }, secret = () => one("s", B.secrets, "secret"), fact = () => { const t = !grown() && !small() && big() && B.factsTeen; return one("f", t || B.facts, t ? "factTeen" : "fact"); };   // (ticket #16: a big one of the house hears a big one's jokes)
  /** left to her every story was the rabbit's, and once she only asked about it (Dec 24, 22:48): another hero, place and trouble each time, and told at once */
  function story(about) {
    const x = String(about || "").replace(/[؟?!.،,]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 40), who = one("w", B.story.who, "who"), p = one("p", B.story.where, "where"), t = one("t", B.story.what, "what");
    return "احكي دلوقتي من أولها لآخرها حدوتة قصيرة في ست جمل، عن " + (x || who) + (p ? " " + p : "") + (t ? "، وفيها " + t : "") + "، ونهايتها حلوة. ابدئي بـ«كان ياما كان» على طول، من غير ما تسألي حاجة قبلها";
  }

  // ---- what she offered by herself, and what she told by herself
  const T = { riddle: / (?:ال)?(?:فزوره|فوازير|لغز|حزوره)(?= )/, joke: / (?:ال)?(?:نكته|نكت)(?= )| مره (?:واحد|واحده|اتنين|مدرس|فيل|نمله|ولد|بنت|قطه|فار)(?= )/, story: / (?:ال)?(?:حدوته|حواديت|حكايه)(?= )| كان ياما كان /, fact: / (?:ال)?(?:معلومه|معلومات)(?= )/, secret: / (?:عندي|معايا|اقولك|هقولك|اقولكم) (?:علي )?سر(?= )/ };
  const HERS = / (?:تحب\S*|ا?قول(?:ك|كم|لك|لكم|لكي|هالك|هالكم)|هقول\S*|احكي\S*|هحكي\S*|عايز\S*|عاوز\S*|تيجي|تيجوا|جاهز\S*|تسمع\S*|نلعب|تجرب\S*|تعرف\S*|عندي|معايا|رايك|ا?جيب\S*|نقول) /;   // her offer
  const ASKED = / (?:ايه|مين) (?:هو |هي )?(?:ال\S+ )?(?:اللي|حاجه|الحاجه|حيوان) | (?:هو|هي) (?:ايه|مين) | (?:ايه|مين) (?:هو|هي) | (?:يبقي|تبقي|يطلع|تطلع) (?:ايه|مين) /;   // the riddle itself
  const SOFT = "(?:و|طب|طيب|يا|فريده|بقي|ها|هيه|ياي|هييه|انا|احنا|اوي|قوي|دلوقتي|بسرعه|كده|اهو|سامع\\S*|سمعاك\\S*|مستني\\S*|لو|سمحتي|واحده|حلوه|جديده|كلنا|معاكي)";
  const YES = new RegExp("^(?: " + SOFT + ")*(?: (?:ا?يوه|ايوا|اه+|اوكي?|ماشي|حاضر|طبعا|اكيد|موافق\\S*|يلا|قولي|قوليها|قوليه|قوليلي|قوليلنا|قوليهالي|قوليهالنا|احكي|احكيها|احكيلي|احكيلنا|احكيهالي|احكيهالنا|هاتي|هاتيها|هاتيه|عايز\\S*|عاوز\\S*|نفسي|جاهز\\S*|سمعيني|سمعينا|سمعيهالي|(?:ايه|مين) (?:هي|هو)|(?:هي|هو) (?:ايه|مين)|وريني|ورينا)(?: " + SOFT + ")*)+ $");
  const MORE = new RegExp("^(?: (?:" + SOFT.slice(3, -1) + "|لا|يلا|اه|ايوه|قولي|قوليلي|قوليلنا|احكي|احكيلي|احكيلنا|هاتي|هاتيلي|عايز\\S*|عاوز\\S*|كمان|تاني|تانيه|غيرها|غيره|جميل\\S*|ظريف\\S*|عجبتني|ه{2,}[اه]*))+ $"), AGAIN = / (?:كمان|تاني|تانيه|غيرها|غيره) /;
  const kinds = (t) => Object.keys(T).filter((k) => T[k].test(t));
  /** her last lines of this talk, the newest first (not older than a minute and a half) */
  function hers(n) { const s = W.Talk && W.Talk.S, l = (s && s.tr) || [], t = Date.now(), out = []; for (let i = l.length - 1; i >= 0 && out.length < n; i--) if (l[i] && l[i].r === "she" && !(l[i].at && t - l[i].at > 90000)) out.push(String(l[i].t || "")); return out; }
  const ANSW = /(?:^| )(?:ال|ب|و)?(?:حل(?:ها|ه)?|اجاب(?:ه|ته|تها)|جواب(?:ها|ه)?|تلميح(?:ه)?|مساعد(?:ه|تي)?)(?: |$)/;
  function offers(t) {
    t = flat(t); const w = t.trim().split(" "); if (!w[0] || w.length > 6) return ""; const more = AGAIN.test(t) && MORE.test(t), yes = YES.test(t); if (!more && !yes) return ""; const l = hers(more ? 3 : 1);
    if (more) { const k = Object.keys(last).filter((x) => LASTS[x] && last[x] && Math.abs(now() - last[x][0]) < (x === "who" ? 150000 : 75000)).sort((a, b) => last[b][0] - last[a][0])[0]; if (k) return LASTS[k]; } if (!l.length) return "";   // («كمان واحدة» right after one of these)
    if (more) { for (const x of l) { const f = flat(x), k = kinds(f); if (k.length === 1) return k[0]; if (!k.length && ASKED.test(f) && f.length > 30 && /[؟?]/.test(x)) return "riddle"; } return ""; }
    const p = l[0].split(/[؟?!.…]+/).map((x) => flat(x)).filter((x) => x.trim()), f = p.slice(-2).join(""); if (!/[؟?]\s*$/.test(l[0].trim()) && !/ (?:عندي|معايا) /.test(p[p.length - 1] || "")) return "";   // (she asks, or she says she has one)
    if (p.slice(-2).some((x) => ANSW.test(x.trim()))) return "";   // (the review: «عايزة تعرفي حل الفزورة؟» + «آه» is a wish for its ANSWER, not for another one)
    const k = kinds(f); return k.length === 1 && HERS.test(f) && !(k[0] === "riddle" && ASKED.test(f)) ? k[0] : "";
  }
  const LASTS = { riddle: "riddle", joke: "joke", secret: "secret", fact: "fact", who: "story" };
  let sets = null; const SMALL = /^(?:ايه|مين|هو|هي|يبقي|تبقي|اللي|وله|وليها|ليها|وفيه|فيها|فيه|عليها|عليه|واحنا|احنا|لما|زي|من|في|علي|مش|غير|اوي|كل|كلها|كله|حاجه|الحاجه)$/;
  const parts = (t) => flat(t).trim().split(" ").map((w) => w.replace(/^و(?=\S{3})/, "").replace(/^ال(?=\S{3})/, "")).filter((w) => w.length > 2 && !SMALL.test(w));
  /** the talk is over: a riddle Google told by itself counts as told, the book's or its own */
  function heard(lines) {
    let n = 0; for (const x of lines || []) {
      if (!x || x.r !== "she" || !/[؟?]/.test(x.t || "")) continue; const f = flat(x.t); if (!ASKED.test(f) && !T.riddle.test(f)) continue; const w = new Set(parts(x.t)); if (w.size < 3) continue;
      if (!sets) sets = rows.map((r) => parts(r[0])); let b = 0, at = -1; sets.forEach((q, i) => { const k = q.filter((y) => w.has(y)).length / q.length; if (k > b) { b = k; at = i; } });
      if (b >= .7) { const e = M.r[keyOf(rows[at])]; if (!e || minute() - e[0] > 60) { set(M.r, keyOf(rows[at]), [minute(), (e && e[1]) || 0]); n++; } continue; }
      const q = (x.t.match(/(?:إيه|ايه|مين)\s+(?:هو\s+|هي\s+)?(?:ال\S+\s+)?اللي\s+[^؟?!.،]{8,60}/) || [])[0]; if (q && T.riddle.test(f)) { const s = q.replace(/\s+/g, " ").trim(); if (!M.g.includes(s)) { set(M, "g", M.g.concat(s).slice(-4)); n++; } }
    }
    if (n) { S.own += n; save(); } return n;
  }
  /** a fact of every talk (plug.js): what they are tired of. ≤ 300 letters */
  function fact0() {
    const l = Object.keys(M.r).filter((k) => k !== keyOf(OLD[0]) && M.r[k][1]).sort((a, b) => M.r[b][1] - M.r[a][1]).slice(0, 7), by = (k) => { const r = rows.find((x) => keyOf(x) === k); return r ? r[1] : k; };
    return ("فوازير زهقوا منها وماتتقالش تاني: " + [TIRED].concat(l.map(by), M.g.slice(-1)).join("، ")).slice(0, 215) + "؛ واللي عايز فزورة نادي له play بـ game riddle: عندها جديد كل مرة";
  }
  const left = () => rows.filter((r) => r[5] !== 2 && !M.r[keyOf(r)]).length;
  const hb = () => [S.told, S.solved, left(), S.own].join(".");

  load();
  W.FaridaRiddles = { rows, riddle: timed(riddle, 2), solved: timed(solved, 1), words, is, joke: timed(joke, 0), secret: timed(secret, 0), fact: timed(fact, 0), story: timed(story, 1), mark, back, offers: timed(offers, 1), heard, facts: fact0, left, hb, forget: () => { last = {}; }, key: keyOf, reload: load, get M() { return M; }, S };
  const P = W.FaridaPlug; if (!P || P.stub) return;
  if (P.context) P.context("riddles", fact0, 80);
})(typeof window === "undefined" ? globalThis : window);
