// «الجنية فريدة» (build 154): think of anybody, real or out of a cartoon, and she finds out who it is by asking. He said, Dec 29: «انسخ نفس طريقه الموقع ده و ادمجه ف فريده تابلت بس بطريقه فريده بحيث تلعب
// مع اللي فالبيت و تخمن الشخصيات من اسئلتهم / و خلي الشاشه تتحول زي جني طالع من مصباح سحري علي شكل فريده و هما بيلعبوها و طلعلهم صور الشخصيات فالاخر عالشاشه».
//   thinking  the whole play is here on the tablet: no internet, no model, a question in a few ms. Each one she knows (game-genie-w.js) has a chance; an answer raises those it fits and lowers the
//             others, never to nothing (a child may be wrong, and so may the book). The next question is the one that tells most (of the nearly best one by lot: no two games go alike)
//   answers   أيوه · غالبًا · مش عارفة · غالبًا لأ · لأ, by word or by finger (genie-view.js); «السؤال اللي فات» = one back
//   a guess   when she is sure, or after twenty questions; wrong: she goes on; three wrong ones: she gives up and asks who it was, and knows them the next time (kept at home:
//             home-agent/farida_genie.py; somebody of the family stays a name and answers, and is never looked for outside the house)
//   pictures  the house brings them (nas/farida/genie/pic), asked for as soon as she suspects somebody, so that it is there when she says the name
//   HOLY      no prophet, none of their companions: not in the book, not learnt, no picture
// The judge and the thinking are pure (genie_test.js). One of games.js's games: its silence, its «كفاية», its ✕.
(function (W) {
  "use strict";
  const X = W.FaridaGames, B = W.FaridaGenieBook; if (!X || !X.kit || !B) return;
  const K = X.kit, flat = X.flat, MOST = 20, LAST = 32, SURE = .8, GUESSES = 3, YES = .93, NO = .05, LV = { y: 1, py: .78, dk: .5, pn: .22, n: 0 }, KEY = "faridaGenie";
  const S = { games: 0, won: 0, lost: 0, learnt: 0, asked: 0 }, oops = (e) => { try { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("genie", e); } catch (x) {} };
  const HOLY = / (?:النبي|نبي|الانبياء|الرسول|رسول|سيدنا|ستنا|ربنا|المسيح|العذراء|جبريل|الصحابي|صحابي|الصحابه|الخلفاء|الخليفه|الامام|صلي الله|صلعم|ابو بكر|عمر (?:بن|ابن) الخطاب|الفاروق|عثمان (?:بن|ابن) عفان|علي (?:بن|ابن) (?:ابي|ابو) طالب|(?:عمرو|عمر) (?:بن|ابن) العاص|(?:الحسن|الحسين) (?:بن|ابن) علي|خالد (?:بن|ابن) الوليد|بلال (?:بن|ابن) رباح|السيده (?:عايشه|عائشه|خديجه|فاطمه|مريم|زينب)|عليه السلام|رضي الله عنه\S?) |^ (?:الله|محمد رسول الله) $/;
  const FAM = / (?:بابا|ماما|تيته|تيتا|جدو|جدي|خالو|خالتو|خالتي|عمو|عمتو|عمي|اخويا|اختي|انا|ابني|بنتي|مراتي|جوزي|صاحبي|صاحبتي|زميلي|زميلتي|المدرس\S*|مس|ميس|مستر|فريده) /;

  // ---- whom she knows: the book, what this house taught her, and how the answers of this house change the book
  let own = [], fixes = {}, plays = {}; const KEYS = Object.keys(B.Q);
  const everybody = () => B.P.concat(own), by = (id) => everybody().find((p) => p.id === id) || null;
  const p1 = (p, k) => { const v = p.a[k], f = fixes[p.id] && fixes[p.id][k]; let r = p.mine ? (v == null ? .5 : NO + v * (YES - NO)) : v == null ? NO : v === 1 ? YES : .5; if (f) r = (r * 6 + f[0]) / (6 + f[1]); return Math.min(.96, Math.max(.03, r)); };
  /** what the house keeps: {l: [{id, n, a, fam}], f: {id: {key: [sum, n]}}, c: {id: how often}} */
  function took(v) { if (!v || !Array.isArray(v.l)) return; own = v.l.filter((x) => x && x.id && x.n && !HOLY.test(flat(x.n))).map((x) => ({ id: String(x.id), name: String(x.n).slice(0, 40), wiki: "", a: x.a || {}, mine: 1, fam: x.fam ? 1 : 0 })); fixes = v.f || {}; plays = v.c || {}; }
  const local = () => { try { return JSON.parse(W.localStorage.getItem(KEY) || "null"); } catch (e) { return null; } }, keep = (v) => { try { W.localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };
  let gotAt = 0; async function load() { if (!W.fetch || Date.now() - gotAt < 60000) return; gotAt = Date.now(); try { const r = await W.fetch("nas/farida/genie.json", { cache: "no-store" }); if (!r.ok) return; const v = await r.json(); took(v); keep(v); } catch (e) { /* the house is away: what is kept here */ } }
  /** the end of a game goes home: who it was and what was answered. Not reached: it waits here for the next time */
  let owed = []; async function send(x) { if (x) { owed.push(x); K.fire(); } if (owed.length > 20) owed.shift(); while (owed.length && W.Talk && W.Talk.nasPost) { try { const r = await W.Talk.nasPost("farida/genie", owed[0], 8000); if (!r || r.ok !== true) return; owed.shift(); gotAt = 0; } catch (e) { return; } } if (x) load(); }

  // ---- the thinking. A game's answers: [[key, "y" | "py" | "dk" | "pn" | "n"], …]; out: whom she has guessed wrongly
  const H = (y) => (y <= 0 || y >= 1 ? 0 : -(y * Math.log2(y) + (1 - y) * Math.log2(1 - y))), AT = Object.fromEntries(KEYS.map((k, i) => [k, i])), NK = KEYS.length;
  let T = null;   // (everybody's numbers, worked out once: a question then costs the tablet a few ms)
  function table() { const l = everybody(); if (T && T.n === l.length && T.f === fixes) return T; const y = new Float64Array(l.length * NK), h = new Float64Array(l.length * NK); l.forEach((p, i) => KEYS.forEach((k, j) => { y[i * NK + j] = p1(p, k); h[i * NK + j] = H(y[i * NK + j]); })); return (T = { n: l.length, f: fixes, y, h }); }
  function chances(as, out) {
    const t = table(), l = everybody(), g = as.filter((x) => x[1] !== "dk").map(([k, a]) => [AT[k], LV[a]]), w = l.map((p, i) => { if (out && out.includes(p.id)) return -1e9; let s = Math.log(1 + Math.min(20, plays[p.id] || 0) * .15); for (const [j, v] of g) { const y = t.y[i * NK + j]; s += Math.log(y * v + (1 - y) * (1 - v)); } return s; });
    const m = Math.max(...w), e = w.map((x) => Math.exp(x - m)), z = e.reduce((a, b) => a + b, 0); return l.map((p, i) => ({ p, i, c: e[i] / z })).sort((a, b) => b.c - a.c);
  }
  const HUE = /^(?:yellow|blue|red|green|pink|black|white|brown|orange)$/;   // (nobody real is asked about by a colour)
  /** the question that tells most: how much surer she would be after it. One of those nearly as good, by lot */
  function pick(ch, as, rnd) {
    const t = table(), was = new Set(as.map((x) => x[0])), l = ch.filter((x) => x.c > 1e-4).slice(0, 160), z = l.reduce((a, x) => a + x.c, 0), r = [];
    const man = as.some((x) => x[0] === "real" && (x[1] === "y" || x[1] === "py")); for (const k of KEYS) { if (was.has(k) || (man && HUE.test(k))) continue; let y = 0, h = 0; const j = AT[k]; for (const x of l) { const at = x.i * NK + j; y += x.c * t.y[at]; h += x.c * t.h[at]; } r.push([k, H(y / z) - h / z]); }
    r.sort((a, b) => b[1] - a[1]); if (!r.length) return ""; const near = r.filter((x, i) => !i || x[1] >= r[0][1] * (as.length < 3 ? .75 : .9)).slice(0, 5); return near[Math.floor(rnd() * near.length)][0];
  }
  /** is it time to say a name? */
  const ripe = (ch, n, since) => { const a = ch[0].c, b = ch[1] ? ch[1].c : 0; if (n >= LAST) return true; if (since < 3) return false; return (n >= 6 && a > SURE) || (n >= MOST && since >= 5) || (n >= 14 && a > .55 && a > b * 4); };
  /** 0 … 1: how near she feels */
  const near = (ch) => { let h = 0; for (const x of ch) if (x.c > 1e-6) h -= x.c * Math.log2(x.c); return Math.max(.03, Math.min(1, 1 - h / Math.log2(ch.length))); };

  // ---- the words
  const HUH = / (?:مش (?:فاهم|سامع)\S*|ما ?(?:فهمتش|سمعتش)|(?:ت?عيدي\S*)|قولي تاني|يعني ايه|بتقولي ايه|ايه (?:السؤال|ده)|مين ده) /;
  const has = (t, r) => new RegExp(" (?:" + r + ")(?= )").test(t), LEN = (t) => t.trim().split(" ").length;
  const DK = "مش عارف\\S*|لا اعرف|لا ادري|مش اكيد|معرفش|ماعرفش|ما اعرفش|مش متاكد\\S*|مش فاكر\\S*|ماليش فكره|مش واخد\\S* بالي|مين عارف", PN = "غالبا لا|يمكن لا|لا غالبا|تقريبا لا|الظاهر لا|شكلها لا|مش اوي|مش قوي|مش (?:بالظبط|بالضبط|مظبوط اوي)|ما ?اظنش|مظنش|ما ?اعتقدش|معتقدش|مش غالبا|احتمال لا", PY = "غالبا|يمكن|ممكن|احتمال|تقريبا|شويه|ساعات|اعتقد|اظن|نوعا ما|الظاهر|مش دايما",
    NN = "لا|لاء|لاا+|لع|نو|ابدا|خالص|غلط|مش|مفيش|ماعندهاش|ماعندهوش|معندهاش|معندهوش|ولا حاجه", YY = "ايوه|ايوا|ايوة|اه+|نعم|صح|اكيد|طبعا|يس|ييس|بالظبط|بالضبط|مظبوط|فعلا|تمام|حصل", BACK = / (?:السؤال اللي (?:فات|قبله|قبل كده)|غلطت|رجعي (?:السؤال|سؤال)|ارجعي (?:سؤال|للسؤال)|قصدي) /;
  /** «أيوه» … «لأ» in these words, or "" : the last word on it holds («أيوه.. لأ لأ») */
  function answer1(txt, k) {
    const t = txt.replace(/ مش (?:صح|صحيح|مظبوط|حقيقي|تمام|نعم)(?= )/g, " لا").replace(/ (لا+|لاء|لع) (?:(?:طبعا|اكيد|فعلا|والله|خالص)(?= ) ?)+/g, " $1 ").replace(/ يا (?:فريده|جنيه|ستي|حبيبتي)(?= )/g, " ").replace(/ (?:والله|بصراحه|طيب|طب|يعني|بس|هو|هي|ده|دي|اممم?)(?= )/g, " ").replace(/\s+/g, " "); if (!t.trim() || LEN(t) > 8 || HUH.test(t)) return "";
    if (has(t, DK)) return "dk"; if (has(t, PN)) return "pn"; if (has(t, PY)) return "py"; if (k === "female" && LEN(t) <= 3 && !has(t, NN)) { if (has(t, "ولد|راجل|رجل|ذكر|شاب")) return "n"; if (has(t, "بنت|ست|انثي|بنوته")) return "y"; } if (k === "alive" && LEN(t) <= 4 && has(t, "مات|ماتت|ميت|ميته|اتوفي|اتوفت|توفي|الله يرحم\\S*")) return "n";
    const last = (r) => { let m, i = -1; const e = new RegExp(" (?:" + r + ")(?= )", "g"); while ((m = e.exec(t))) { i = m.index; e.lastIndex = m.index + 1; } return i; }, n = last(NN), y = last(YY); if (n >= 0 || y >= 0) return n > y ? (LEN(t) <= 5 || n < 6 ? "n" : "") : LEN(t) <= 6 ? "y" : "";
    const q = flat(B.Q[k] || "").trim().split(" ").filter((w) => w.length > 3 && !/^(?:الشخصيه|بتعرف|عندها|ليها|علاقه|مشهوره|بتلبس|حاجه|لونها|كانت|حكايتها|بنشوفها|بتظهر|فيها|باين|اصلها|انسان)$/.test(w)).map((w) => w.replace(/^ال/, "").replace(/[هي]$/, "")), w = t.trim().split(" "); return w.length <= 3 && w.some((v) => { const u = v.replace(/^ال/, "").replace(/[هي]$/, ""); return u.length > 2 && q.includes(u); }) ? "y" : "";
  }
  /** the name in «كنت بفكر في …», «ده محمد صلاح يا فريدة» */
  const nameIn = (t) => t.trim().split(" ").join(" ").replace(/^(?:(?:يا|فريده|طب|طيب|اه|ايوه|لا|بصي|يا ستي|انا|احنا|كنت|كنا|كان|كانت|بفكر|بنفكر|مفكر\S*|في|ف|قصدي|اقصد|هو|هي|ده|دي|دا|اسمه|اسمها|شخصيه|الشخصيه|يبقي|تبقي) )+/, "").replace(/(?: (?:يا فريده|فريده|يا جنيه|يا ستي|طبعا|بقي))+$/, "").trim();
  const wordsOf = (p) => [flat(p.name).trim()].concat((B.NAMES[p.id] || "").split("|").filter(Boolean).map((x) => flat(x).trim()));
  /** whom of those she knows do these words name? With the answers of this game: the one they fit, and nobody whom they plainly don't («ياسمين» is a sister too, not only the princess) */
  const known = (n, as) => {
    const w = flat(n).trim().replace(/^ال/, ""), l = everybody().filter((p) => wordsOf(p).some((x) => x.replace(/^ال/, "") === w)); if (!as) return l[0] || null;
    const off = (p) => { let a = 0, b = 0; for (const [k, v] of as) { if (v !== "y" && v !== "n") continue; const y = p1(p, k); b++; if (v === "y" ? y < .2 : y > .8) a++; } return b ? a / b : 0; };
    const r = l.map((p) => [p, off(p)]).sort((a, b) => a[1] - b[1])[0]; return r && (r[1] <= .3 || w.split(" ").length > 1) ? r[0] : null;
  };
  /** the wish: «لعبة الجني», «خمّني أنا بفكر في مين», «المصباح السحري», «أكيناتور» */
  const PLAY = / (?:نلعب|العب|العبي|لعبه|يلا|عايز\S*|عاوز\S*|هاتي|شغلي|افتحي|تعالي|طلعي|وريني) /, NOT = / (?:فيلم|كرتون|حدوته|حكايه|قصه|اغنيه|مسلسل|شفت|شفنا|امبارح|خايف\S*|كان|مش (?:عايز\S*|عاوز\S*)|بلاش) /;
  function wish(txt) {
    const t = flat(txt); if (LEN(t) > 12 || NOT.test(t)) return false; if (/ (?:اكيناتور|اكيناتر|اكناتور|اكينيتور|الجنيه فريده|akinator)(?= )/.test(t)) return true;
    if (/ (?:خمني|خمن|خمنيلي|احزري|اعرفي) (?:(?:انا|احنا|كده|يلا) )*(?:(?:ب|بن)فكر في (?:مين|ايه)|(?:ال)?شخصيه(?: اللي)?(?: (?:في دماغي|بفكر فيها))?|مين (?:في دماغي|اللي (?:في دماغي|بفكر فيه)))(?= )/.test(t) || / (?:لعبه|نلعب|العبي) (?:(?:معايا|معانا|لعبه) )*(?:تخمين (?:ال)?شخصي\S*|(?:ال)?شخصيات|(?:ال)?مارد(?: الازرق)?)(?= )/.test(t)) return true;
    return PLAY.test(t) && LEN(t) <= 7 && / (?:ال)?(?:جني|جنيه|مارد|مصباح(?: ال)?سحري|مصباح السحري|مصباح)(?= )/.test(t) && !/ (?:ارسم\S*|رسم\S*|لبس\S*|البسي) /.test(t);
  }

  Object.assign(X.LINES, {
    genie: ["شبيك لبيك، الجنية فريدة بين إيديك! {فكّري|فكّر|فكّروا} في أي شخصية، حقيقية أو من الكرتون، وأنا هعرفها! ماتقوليش مين… ولما {تجهزي قولي|تجهز قول|تجهزوا قولوا} جاهز!", "هوووف! طلعت من المصباح! {اختاري|اختار|اختاروا} شخصية في سر{ك|ك|كم}، أي حد، وأنا هقرا أفكار{ك|ك|كم}! {جاهزة|جاهز|جاهزين}؟"],
    genieNext: ["{فكّري|فكّر|فكّروا} في شخصية تانية، و{قولي|قول|قولوا} جاهز!", "المرة دي {اختاري|اختار|اختاروا} حد أصعب! {جاهزة|جاهز|جاهزين}؟"],
    genieWait: ["{فكّري|فكّر|فكّروا} على مهل{ك|ك|كم}، المصباح مستني! ولما {تجهزي قولي|تجهز قول|تجهزوا قولوا} جاهز!"],
    genieGo: ["يلا بينا! ", "أبص في الدخان السحري… ", "المصباح بينوّر! "], genieHm: ["أممم… ", "حلو! ", "آآه… ", "قرّبت! "],
    genieGuess: ["بسسس! عرفت! {إنتي بتفكري|إنت بتفكر|إنتوا بتفكروا} في #! صح؟", "المصباح بيقولي… #! هي دي؟", "شايفاه في الدخان… ده #! صح ولا لأ؟"],
    genieWon: ["هييييه! أنا الجنية فريدة اللي بتعرف كل حاجة! نلعب تاني؟", "قلت{لك|لك|لكم}! المصباح مابيغلطش! نلعبها تاني؟", "عرفتها! أفكار{ك|ك|كم} واضحة أوي! كمان مرة؟"],
    genieNot: ["لأ؟ طب استنى يا مصباح… لسه ما خلصتش! ", "ولا يهمني، هعرفها يعني هعرفها! "], genieWho: ["{غلبتيني|غلبتني|غلبتوني}! المصباح احتار! {قوليلي|قولي|قولولي}، كانت مين؟", "خلاص، {إنتي|إنت|إنتوا} أشطر من الجنية! كانت مين الشخصية دي؟"],
    genieSure: ["كانت #؟ صح كده؟"], genieFam: ["و# حد من العيلة أو {صحابك|صحابك|صحابكم}؟"], genieLearnt: ["حفظتها في المصباح! المرة الجاية هعرفها على طول! نلعب تاني؟"], genieKnew: ["#! أنا عارفاها، بس الأسئلة لخبطتني! المرة الجاية مش هتفلت مني! نلعب تاني؟"],
    genieHoly: ["دي سيرة غالية علينا أوي، ومابنلعبش بيها. {فكّري|فكّر|فكّروا} في شخصية تانية، و{قولي|قول|قولوا} جاهز!"], genieAgain: ["{قولي|قول|قولوا} أيوه، أو لأ، أو مش {عارفة|عارف|عارفين}: "],
  });
  const q0 = () => (X.state && X.state.id === "genie" ? X.state.q : null), nameOf = (id) => { const p = by(id); return p ? p.name : ""; }, sfx = (id, o) => { try { const F = W.FaridaSfx; if (F && F.play && !(F.no && F.no("asked"))) F.play(id, o); } catch (e) { oops(e); } };
  const picUrl = (p) => (!p || p.fam ? "" : "nas/farida/genie/pic?id=" + encodeURIComponent(p.id) + "&w=" + encodeURIComponent(p.wiki || "") + "&n=" + encodeURIComponent(p.name)), ahead = new Set();
  /** whom she suspects: his picture is on its way before she says the name */
  function fetchPics(ch) { if (!W.Image) return; for (const x of ch.slice(0, 2)) if (x.c > .25 && !ahead.has(x.p.id)) { const u = picUrl(x.p); if (!u) continue; ahead.add(x.p.id); const i = new W.Image(); i.onerror = () => ahead.delete(x.p.id); i.src = u; } }
  /** the next step after an answer: another question, a name, or she gives up */
  function step(lead) {
    const q = q0(), ch = chances(q.as, q.out), n = q.as.length; q.near = +near(ch).toFixed(3); fetchPics(ch);
    if (q.out.length >= GUESSES || (n >= LAST && q.out.length)) return lose();
    if (ripe(ch, n, n - (q.at || 0))) { q.st = "guess"; q.who = ch[0].p.id; q.k = ""; sfx("magic", { vol: .7 }); return K.join(lead, K.say("genieGuess", ch[0].p.name)); }
    q.st = "ask"; q.k = pick(ch, q.as, K.rnd); if (!q.k) return lose(); S.asked++; return K.join(lead, B.Q[q.k]);
  }
  function lose() { const q = q0(); q.st = "who"; q.k = ""; q.who = ""; S.lost++; sfx("droop", { vol: .6 }); return K.say("genieWho"); }
  const facts = (q) => Object.fromEntries(q.as.filter((x) => x[1] !== "dk").map(([k, a]) => [k, LV[a]]));
  /** it is over: «كمان؟» */
  function done(line, how) { const G = X.state; G.q.st = how; G.rounds++; X.S.done++; G.ask = true; return line; }
  function said(a) { const q = q0(); q.as.push([q.k, a]); q.n = q.as.length; sfx("ding", { vol: .3 }); return step(q.n % 4 === 1 && q.n > 1 ? K.say("genieHm") : ""); }
  function guessed(yes) {
    const q = q0(), p = by(q.who); if (yes) { S.won++; K.right(p.name); X.state.fx[1] = "won"; sfx("tada", { vol: .8 }); send({ op: "played", id: p.id, a: facts(q), won: 1 }); return done(K.say("genieWon"), "won"); }
    q.out.push(q.who); q.at = q.as.length; q.who = ""; if (q.out.length >= GUESSES) return lose(); return step(K.say("genieNot"));
  }
  /** she is told who it was */
  function told(n) {
    const q = q0(); if (HOLY.test(flat(n))) { fresh(); return K.say("genieHoly"); } if (/^(?:انا|انت|انتي|احنا)$/.test(flat(n).trim())) return K.own("إنتوا؟ {قوليلي|قولي|قولولي} الاسم بالظبط!"); const p = known(n, q.as); if (p) { send({ op: "played", id: p.id, a: facts(q), won: 0 }); q.who = p.id; return done(K.say("genieKnew", p.name), "knew"); }
    q.name = n.slice(0, 40); q.st = "sure"; return K.say("genieSure", q.name);
  }
  function learn(fam) { const q = q0(); S.learnt++; const id = "u" + Date.now().toString(36), x = { op: "learn", id, n: q.name, a: facts(q), fam: fam ? 1 : 0 }; own.push({ id, name: q.name, wiki: "", a: x.a, mine: 1, fam: x.fam }); q.who = id; send(x); return done(K.say("genieLearnt"), "learnt"); }
  function fresh() { X.state.q = { st: "think", as: [], out: [], at: 0, n: 0, k: "", who: "", near: .03 }; }
  const READY = / (?:جاهز\S*|خلاص|تمام|يلا|ابداي|ابدئي|ابدا|اسالي|فكرت|فكرنا|اخترت|اخترنا|ايوه|اه|ماشي|اوكي?|ok|ready|معايا واحد\S*) /, ordered = (t) => { try { return !!(X.talk && X.talk.ordered && X.talk.ordered(t)); } catch (e) { return false; } };
  /** what these words are here: {go} | {a} | {yes} | {name} | {back}, null = not the game's */
  function judge(t) {
    const q = q0(); if (!q || !t.trim()) return null; if (q.st === "think") return READY.test(t) && !(/ (?:مش|بلاش|كفايه|مع السلامه) /.test(t)) && !(K.out(t) && !/^ (?:(?:خلاص|يا|فريده) )+$/.test(t)) && !ordered(t) && !(K.asks(t) && K.asks(t) !== "genie") && LEN(t) <= 7 && !/ (?:مش جاهز\S*|لسه|استني) /.test(t) ? { go: 1 } : null;
    if (K.out(t) || ordered(t)) return null; if (BACK.test(t) && q.as.length && (q.st === "ask" || q.st === "guess")) return { back: 1 };
    if (q.st === "ask") { const a = answer1(t, q.k); return a ? { a } : null; } if (q.st === "guess" || q.st === "sure" || q.st === "fam") { if (HUH.test(t)) return null; const a = answer1(t, ""); return a === "y" || a === "py" ? { yes: 1 } : a === "n" || a === "pn" ? { yes: 0 } : null; }
    if (q.st === "who") { const n = nameIn(t); return n.length > 1 && n.split(" ").length <= 5 && !has(" " + n + " ", DK + "|مش هقول\\S*|سر|خمني|فكري") ? { name: n } : null; } return null;
  }
  function go(j) {
    const q = q0(); if (j.go) { load(); S.games++; return step(K.say("genieGo")); } if (j.back) { if (q.st === "guess") q.at = 0; q.as.pop(); q.st = "ask"; q.who = ""; q.n = q.as.length; const w = q.as.length ? "" : "نبدأ من الأول: "; return K.join(w, step("")); } if (j.a) return said(j.a); if (j.name) return told(j.name);
    if (q.st === "guess") return guessed(j.yes); if (q.st === "sure") { if (!j.yes) { q.st = "who"; q.name = ""; return K.own("طب {قوليها|قولها|قولوها} تاني على مهل{ك|ك|كم}؟"); } if (FAM.test(" " + q.name + " ")) return learn(1); q.st = "fam"; return K.say("genieFam", q.name); } return learn(j.yes);
  }
  const G1 = X.GAMES.genie = {
    title: "الجنية فريدة", can: () => B.P.length > 20, face: true,
    fresh, ask(first) { load(); return K.say(first === false ? "genieNext" : "genie"); }, again: () => K.say("genieNext"),
    first: (t) => !!judge(t), answer(t) { const j = judge(t); return j ? go(j) : null; }, miss: () => null, trouble: () => false,
    repeat() { const q = q0(); return q.st === "ask" ? B.Q[q.k] : q.st === "guess" ? nameOf(q.who) + "! صح؟" : q.st === "who" ? K.say("genieWho") : q.st === "sure" ? K.say("genieSure", q.name) : q.st === "fam" ? K.say("genieFam", q.name) : K.say("genieWait"); },
    /** she told them to think: that silence is theirs. A word of hers after half a minute, and the usual end only after a minute and a half */
    beat(t) { const q = q0(); if (W.FaridaMeet && W.FaridaMeet.on) { X.end("a meeting"); return true; } if (q.st !== "think" || X.state.ask) return false; if (!q.t0) q.t0 = t; if (t - q.t0 > 90000) return false; if (t - q.t0 > 32000 && !q.nag) { q.nag = 1; K.tell(K.say("genieWait")); } return true; },
    hint() { const q = q0(); return q.st === "ask" ? K.join(K.say("genieAgain"), B.Q[q.k]) : this.repeat(); }, give() { return this.repeat(); },
    fits(t) { return !!judge(t) || K.common(t); },
    waits: () => (X.state && X.state.ask ? 0 : q0() && q0().st === "think" ? 95000 : 45000),
    /** a finger on one of her buttons: "go" | y … n | "back" | "yes" | "no" */
    tap(what) { const q = q0(); if (!q) return ""; const j = what === "go" && q.st === "think" ? { go: 1 } : what === "back" && q.as.length && (q.st === "ask" || q.st === "guess") ? { back: 1 } : LV[what] != null && q.st === "ask" ? { a: what } : /^(?:yes|no)$/.test(what) && /^(?:guess|sure|fam)$/.test(q.st) ? { yes: what === "yes" ? 1 : 0 } : null; return j ? go(j) : ""; },
    look() { try { if (W.FaridaGenieView) W.FaridaGenieView.show(scene()); } catch (e) { oops(e); } return { eyes: null }; },
    over() { try { if (W.FaridaGenieView) W.FaridaGenieView.show(null); } catch (e) { oops(e); } },
  };
  /** what her screen shows now */
  function scene() { const q = q0(), p = q.who ? by(q.who) : null; return { st: q.st, n: q.n + (q.st === "ask" ? 1 : 0), most: MOST, near: q.near, k: q.k, q: q.k ? B.Q[q.k] : "", back: q.as.length > 0, name: p ? p.name : q.name || "", pic: picUrl(p), ask: !!X.state.ask, g: X.state.g }; }
  /** a finger on her screen, when the game is over too: again, or enough */
  function touch(what) { if (!q0()) return false; if (X.state.ask) { if (what === "more") { const l = X.start("genie"); if (l && X.talk) X.talk.tell(l); return true; } if (what === "stop") { X.end("his x"); return true; } return false; } return X.tap(what); }
  X.ORDER.splice(X.ORDER.indexOf("draw"), 0, "genie"); took(local());
  W.FaridaGenie = { wish, S, G1, chances, pick, ripe, near, answer1, nameIn, known, judge, touch, took, scene, HOLY, load, everybody, p1, hb: () => [S.games, S.won, S.lost, S.learnt, S.asked].join(".") };
})(typeof window === "undefined" ? globalThis : window);
