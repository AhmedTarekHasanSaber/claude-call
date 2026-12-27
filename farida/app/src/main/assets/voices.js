// voices.js: whose voice is it (build 98).
// He said, Dec 24, 10:07: «عايز فريده باستخدام wishper المحلي او اي اداه تانيه تتعرف علي اصوات اللي بيكلموها و تربطهم بشخصياتهم / ولو العيال حاولوا يضحكوا عليها و يقوللها انهم حد تاني
// تقولهم لا مش هتعرفوا تضحكوا عليا انت فلان مثلا و انا عارفاك كويس».
// At his first breath the sound of his turn goes home (POST nas/farida/voice: the home Wi-Fi only, never out of the house); the house turns it into numbers, keeps no sound, and says whose voice
// it is: this turn alone, and joined with those before it in this talk that sound the same (home-agent/farida_voice.py). What she does with it:
//  · somebody says he is somebody else («أنا ماما») and his voice says who he really is: she laughs and tells him, word for word (line());
//  · before she knows anybody's voice: «أنا ماما», «أنا بابا» in a child's voice (the house hears a child's from a grown-up's: farida_voice.py child()), a man who is «مريم»; who it is then say her eyes;
//  · «أنا مين؟», «عارفة صوتي؟», «أنا مريم ولا سلمى؟»: by the voice; «حافظة صوت مين؟»: the ones she knows;
//  · «احفظي صوتي», «عايزك تفتكري صوتي», «حللي الأصوات»: a small chat, one little question after the other, till she knows it (lesson(), about());
//  · who talks is told to her quietly when her eyes don't show it (note()), with what she knows of that person;
//  · before she knows a voice: of several faces in front the only one whose KIND of voice it is, a man's, a woman's, a child's (speaker(), build 100); nobody can tell = she calls nobody by name;
//  · «لأ، أنا أحمد مش مريم»: whoever stands there and can have that voice is believed, she is sorry and learns it at once (mends(), build 100);
//  · her memory learns who said what (`w` of a talk's lines): it isn't put down to whoever stood in front.
// How a voice gets its owner: by her EYES. One known face alone in front of her (or the only one there whose kind of voice it is) all through a near turn that had words in it (learn()), in two talks at
// least, or in a lesson: never by what somebody says he is alone, and
// nobody is asked for anything. A grown-up's voice before a child's face (his mother speaks for him) isn't his, nor the other way round (farida_voice.py fits()). Not sure = nobody is doubted: a brother's face taken for his brother's is her mistake, not his trick, so between two children only the voice may say it.
// No name, no word and no number of a voice goes into a log or a report: only counts.
(function (W) {
  "use strict";
  const SURE = .9, GOOD = .7, HALF = .5, LOW = .1, NOT = .0005, KID = .5, OLD = -.5;   // (KID, OLD: `kid` of the house's answer, over .5 surely a child's voice, under -.5 surely a grown-up's)
  // (voiceprint.py measured them: of 100 who say they are somebody else 88 are told who they are, of 100 who tell the truth 0.2 are doubted)
  const LOUD = 600, MORE = 900, LAST = 250, LONG = 300, WAIT = 1100, REST = 5 * 60000, FACE = .5, NOW = .42;   // ms of his voice worth a question, and so much more of it another one; frames (6 s); how long his words wait for the answer
  const S = { talk: "", turns: [], eyes: [], born: {}, uns: 0, lesAt: -1e12, busy: null, q: [], off: 0, told: "", tells: 0, tricks: 0, lines: [], day: "", n: null, ms: [], known: 0, v: null, vAt: 0, i: {}, why: "", slow: 0, bad: 0, les: null, saidAt: -1e12, pend: 0, pends: 0, offd: 0, asks: {}, due: null, reply: null, miss: 0, owe: null };
  const now = () => (W.FaridaPlug && W.FaridaPlug.clock ? W.FaridaPlug.clock().getTime() : Date.now());
  const list = () => { try { return (W.Faces && W.Faces.people) || []; } catch (e) { return []; } }, byId = (id) => list().find((p) => p.id === id), named = (id) => { const p = byId(id); return !!(p && !p.unk && String(p.name || "").trim()); };
  const kidOf = (id) => { try { return W.Mind && W.Mind.kid ? W.Mind.kid(id) : null; } catch (e) { return null; } }, nickOf = (id) => { try { return (W.Mind && W.Mind.nick && W.Mind.nick(id)) || ""; } catch (e) { return ""; } };
  const sexOf = (id) => { try { const g = W.Mind && W.Mind.girl ? W.Mind.girl(id) : null, p = byId(id); return g === 1 || g === 0 ? g : p && p.role === "owner" ? 0 : null; } catch (e) { return null; } };
  /** a man, a woman, a child? "" = nobody said */
  const kindOf = (id) => { const p = byId(id); if (kidOf(id)) return "kid"; let c = null; try { c = W.Mind && W.Mind.child ? W.Mind.child(id) : null; } catch (e) {} const g = sexOf(id); return p && p.role === "owner" ? (g === 1 ? "woman" : "man") : c === 0 && g != null ? (g ? "woman" : "man") : ""; };
  function counts() { const d = new Date(now()).toDateString(); if (S.day !== d || !S.n) { S.day = d; S.n = { heard: 0, sure: 0, maybe: 0, none: 0, trick: 0, who: 0, eyes: 0, new: 0 }; } return S.n; }
  const mark = (m) => { try { if (V.mark) V.mark(m); } catch (e) {} };

  // ---- his words: does he say who he is, or ask her who he is?
  const flat = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/([^\s])\1{2,}/gu, "$1").replace(/[^\p{L}\p{N}\s؟?]/gu, " ").replace(/[؟?]/g, " ؟ ").toLowerCase().replace(/\s+/g, " ").trim();
  const DAD = /^(?:بابا|باباكي|ابوكي|dad|daddy|baba)$/, MUM = /^(?:ماما|مامتك|امك|mom|mommy|mum|mummy|mama)$/, KIN = /^(?:تيته|تيتا|جدو|عمو|خالو|خالتو|طنط|عمتو|نانا)$/;
  /** what the people are called: [{id, w: [words]}], the longest first */
  function names() {
    const l = [], add = (id, t) => { const w = flat(t).split(" ").filter(Boolean); if (w.length && w[0].length > 1 && !l.some((x) => x.id === id && x.w.join(" ") === w.join(" "))) l.push({ id, w }); };
    for (const p of list()) { if (!named(p.id)) continue; add(p.id, p.name); const w = flat(p.name).split(" "); if (w.length > 1 && !/^(?:عبد|ابو|ام|ست|نور)$/.test(w[0])) add(p.id, w[0]); const n = nickOf(p.id); if (n) add(p.id, n); }
    return l.sort((a, b) => b.w.length - a.w.length);
  }
  const grown = (id) => !kidOf(id);
  /** the one of a kind in the house: «بابا» = its owner, «ماما» = the one called so, or its only grown-up woman */
  function kin(w) {
    const l = list().filter((p) => named(p.id) && grown(p.id));
    if (DAD.test(w)) { const o = l.filter((p) => p.role === "owner" && sexOf(p.id) !== 1); return o.length ? [o[0].id] : []; }
    if (MUM.test(w)) { const m = l.filter((p) => MUM.test(flat(p.name)) || MUM.test(flat(nickOf(p.id)))), f = l.filter((p) => p.role !== "guest" && sexOf(p.id) === 1); return m.length ? [m[0].id] : f.length === 1 ? [f[0].id] : []; }
    return [];
  }
  /** a name (or بابا, ماما, تيتة …) at this word → {ids, kin, len, said}, or null */
  function at(w, i, l) {
    if (i >= w.length) return null; const x = w[i];
    if (DAD.test(x) || MUM.test(x) || KIN.test(x)) { const m = l.filter((y) => y.w.length === 1 && y.w[0] === x); return { ids: m.length ? m.map((y) => y.id) : kin(x), kin: true, len: 1, said: x }; }
    for (const y of l) if (y.w.every((z, k) => w[i + k] === z || (k === y.w.length - 1 && w[i + k] && w[i + k].replace(/[اه]$/, "ه") === z.replace(/[اه]$/, "ه")))) { const n = y.w.length; return { ids: [...new Set(l.filter((q) => q.w.length === n && q.w.every((z, k) => y.w[k] === z)).map((q) => q.id))], kin: false, len: n, said: w.slice(i, i + n).join(" ") }; }
    return null;
  }
  const FILL = /^(?:اسمي|ابقي|اكون|هنا|بقي|بقا|اصلا|والله|بجد|طلعت|هو|هي|يعني|بس|اهو|انا)$/;
  // … «أنا مريم» and there it ends, or he goes on speaking of himself or to her. («أنا ماما قالتلي ألعب»، «أنا مريم ضربتني»: they tell her about somebody, that is no trick)
  const AFTER = /^(?:؟|يا|فريده|مش|لا|ولا|صدقيني|والله|بجد|اهو|اهي|هنا|جيت|جيتلك|رجعت|بكلمك|بتكلم|عارفاني|فاكراني|عرفتيني|انتي|انت|انا|ازيك|ازايك|عامله|اخبارك|عا[يو]ز\S*|نفسي|ممكن|قولي\S*|اللي|صاحبتك|صاحبك|حبيبتك|حبيبك|سلام|صباح|مساء|هاي|هالو|العبي\S*|احكي\S*|غني\S*|شغلي\S*|افتحي\S*|هاتي\S*|اطفي\S*|طفي\S*|اقفلي\S*|قفلي\S*|ولعي\S*|وطي|علي|ارفعي|نزلي\S*|وقفي\S*|ابعتي\S*|رجعي\S*|ارسمي\S*|صوريني|صورينا|اعملي\S*|وريني\S*|اسكتي|نامي|اصحي|تعالي|بصي|اسمعي\S*|خلي\S*|سيبي\S*|ساعديني|فكريني|وحشتيني|بحبك|بس|خلاص|طيب|طب|تمام|ايوه|اه|معاكي|كده|دلوقتي|النهارده|و(?:عا[يو]ز\S*|نفسي|جيت|انتي|انت|بحبك|وحشتيني|الله|دي|ده|انا|صوتي|مش))$/;
  // «احفظي صوتي» however he puts it, and «عارفة صوتي؟» (build 100. Dec 24, 21:17-21:37: «عايزك تفتكري صوتي» and «افتكري صوتي»: she promised, and nothing began; «تعرفي تميزي صوتي؟»: «أيوه طبعًا», and she
  // knew no voice at all). A verb of keeping or knowing near the word «صوت», and whether he wants it done or asks if it is
  const STEM = "(?:حفظي|تعلمي|سجلي|خزني|فتكري|عرفي|تعرفي|ميزي|فرقي|حللي|ركزي|درسي|دوني|لقطي|ضيفي|اخدي)", END = "(?:لي|لنا|ه|ها|هم)?$";
  const IMP = new RegExp("^[وف]?(?:ا?(?:حفظي|تعلمي|فتكري|عرفي|درسي|لقطي|ضيفي)|اتعرفي|سجلي|خزني|ميزي|فرقي|حللي|ركزي|دوني|خدي)" + END), PRE = new RegExp("^[وف]?ه?ت" + STEM + END), HAB = new RegExp("^[وف]?(?:بت" + STEM + "|عارفه|حافظه|فاكره|مميزه|(?:حفظ|عرف|ميز|سجل|خزن|اتعلم|اتعرف|افتكر|نسي)تي|ناسيه|بتنسي|هتنسي)" + END);
  const KEEP = /^[وف]?ه?ت(?:حفظي|تعلمي|سجلي|خزني|حللي|ركزي|درسي|دوني|لقطي|ضيفي|اخدي)/, WISH = /^[وف]?(?:عشان|علشان|عا[يو]زك|عا[يو]زاكي|عا[يو]زينك|نفسي|ياريت|ريت|ممكن|لازم|حاولي|المفروض|خليكي|ابقي|تبقي|يلا|ابتدي|ابدئي|ابداي|محتاجك|محتاجاكي)$/, WANT1 = /^(?:عا[يو]ز(?:ه|ين)?|حابب|حابه)$/, CAN = /^(?:هل|ينفع|(?:ب|ه)?(?:تقدري|تعرفي))$/;
  const TRY = /^[وف]?(?:ا?جرب(?:ي|وا)?|[نه]?نجرب|تجربي|ا?ختبر(?:ي|يني)?|[نه]?نختبر|تختبري|بنجرب|بنختبر)$/, MID = /^(?:علي|عل|في|ف|مع|بين|من|كويس|كويسه|كمان|بقي|بقا|برضو|برضه|بس|كل|لي|يا|فريده|دلوقتي|كده|ده|دي|دا|شويه|هو|ان|اكتر|الاول|طيب|تاني|اوي|جدا|خالص|بصمه|نبره|نبرات)$/, THEM = /^(?:العيال|عيالي|الاولاد|الولاد|ولادي|البنات|بناتي|كل|الكل|الناس|اللي|كمان|الموجودين|اخواتي|فينا)$/;
  /** the word «صوت…» at s → "save" (he wants her to keep it) | "know" (he asks whether she does) | "" */
  function about(w, s) {
    const vb = (x) => IMP.test(x) || PRE.test(x) || HAB.test(x) || TRY.test(x); let v = -1; for (let i = s - 1; i >= 0 && i >= s - 5; i--) { if (vb(w[i])) { v = i; break; } if (!MID.test(w[i])) break; }
    if (v < 0) for (let i = s + 1; i < w.length && i <= s + 4; i++) { if (vb(w[i]) && /(?:ه|ها|هم)$/.test(w[i]) && !HAB.test(w[i])) { v = i; break; } if (!MID.test(w[i])) break; }   // «صوتي ده احفظيه»
    if (v < 0) return ""; if (TRY.test(w[v])) return "know"; const x = w[v], b = w.slice(Math.max(0, v - 4), v), can = b.some((z) => CAN.test(z)), hab = HAB.test(x);
    if (!hab && !PRE.test(x)) return "save"; if (b.some((z) => WISH.test(z))) return "save"; if (hab) return "know"; if (b.slice(-2).some((z) => WANT1.test(z))) return "save"; return can || !KEEP.test(x) ? "know" : "save";   // («اعرفي صوتي» is an order, «تعرفي صوتي» a question, «عايزك تعرفي صوتي» an order)
  }
  // … and nothing else in the sentence: «عندي خرطوم طويل، أنا مين؟» is a riddle, «أنا مين في الصورة دي؟» is about a picture (build 100: she always answers this one herself now)
  const AGAINW = /^(?:ثاني|تاني|كمان|مره|المره|نشوف|ونشوف|يلا|ياللا|ماشي|اوكي|هتكسفينا|تكسفينا|هتعرفي|صوتي|الصوت|الاصوات|اصواتنا|علي|في|دي|ده)$/;
  const ASKW = /^[وف]?(?:ايه|مين|فين|امتي|ليه|ازاي|كام|هل|انهي|عايز\S{0,3}|عاوز\S{0,3}|نفسي|ممكن|ينفع|لو|سمحتي|احكي\S{0,6}|قولي\S{0,6}|غني\S{0,6}|عدي\S{0,4}|هاتي\S{0,4}|وريني|وريهم|ورينا|شوفي\S{0,4}|بصي\S{0,4}|روحي|تعالي|نامي|اصحي|قومي|كلمي\S{0,4}|نادي\S{0,4}|صوري\S{0,4}|طفي\S{0,4}|ولعي\S{0,4}|شغلي\S{0,4}|حطي\S{0,4}|شيلي\S{0,4}|جيبي\S{0,4}|افتحي\S{0,4}|اقفلي\S{0,4}|العبي\S{0,4}|ارسمي\S{0,4}|اعملي\S{0,4}|اسكتي|استني|اكتبي\S{0,4}|اضحكي|ارقصي|اتصلي\S{0,4}|ابعتي\S{0,4}|دوري\S{0,4}|عرفيني|فهميني|علميني|ساعديني|سمعيني|فكريني|صحيني|اشرحي\S{0,4}|ترجمي\S{0,4}|احسبي\S{0,4})$/;
  const ONLY = /^(?:؟|يا|فريده|طب|طيب|و|بقي|بقا|هو|هي|ده|دي|دا|قوليلي|قوليلنا|قولي|عارفه|تعرفي|بتعرفي|هتعرفي|فاكره|تفتكري|شوفي|خمني|بصي|بصيلي|دلوقتي|النهارده|كده|انا|مين|ابقي|اكون|تري|ياتري|ايه|اسمي|لو|من|غير|ما|تبصي|تشوفي|اسمعي|حاولي|تعرفيني|عرفتيني|عارفاني|فاكراني|هتعرفيني|اعرفيني|صح|انتي|عرفتي|اعرفي|بس|كمان|تاني|لسه|حد|مش|ولا|لا|اللي|بكلمك|بيكلمك|بيتكلم|بتكلم|معاكي|معاك|اهو|والله|يعني|طبعا|جاوبي|ردي|عليا|علي)$/;
  const WHO = /(?:^| )(?:انا (?:ابقي |اكون |ياتري |يا تري )?مين|مين (?:انا|بيكلمك|بيتكلم|اللي (?:بيكلمك|بيتكلم|معاكي)|معاكي|صاحب\S* الصوت)|صوت مين|من صوتي|اسمي ايه|(?:عارفاني|عرفتيني|فاكراني|تعرفيني|هتعرفيني|اعرفيني)(?= (?:؟|يا|انا|مين|ولا|من|لو|ايوه|لا)|$))(?: |$)/;
  const NO = /^(?:لا|لاا|غلط|غلطانه|غلطتي|اتلخبطتي|اوبس)$/;
  /** → {who: [ids], kin, said, not: [ids], fix} he says who he is (or who he isn't; fix: he puts her right) · {ask: true, of: [ids], voice} he asks her · {teach: true, of, all, me: [ids]} «احفظي صوتي» (all: everybody's, me: who he says he is) ·
   *  {has: [ids]} «حافظة صوت بابا؟», none = whose? · {voiceOf: [ids], not} «غلط، ده صوت بابا مش صوت مريم» · null */
  function asked(text, o) {
    const t = flat(text), w = t.split(" "); if (!w[0] || w.length > 40) return null; const game = !!(o && o.game), l = names();
    let c = null, no = null, q = null; const vo = /صوت|اصوات/.test(t);
    if (!game && w.length <= 40 && !/(?:^| )(?:شغلي|سمعي|ارفعي|وطي)\S*(?: |$)/.test(t)) for (let i = 0; i < w.length; i++) {   // (build 100, 23:37: «ما انت كل مرة تقولي لي ماشي ومش بتتعلميها، يعني انا عايزك تتعلمي صوتي عشان محدش يضحك عليكي…» is 25 words, and was left to Google)
      const y = /^(صوتي)$|^(صوتنا|اصواتنا|الاصوات|اصواتهم|صوتهم)$|^(صوتها|صوته|الصوت)$|^(صوت|اصوات)$/.exec(w[i]); if (!y) continue; const far = !!y[3] && w.some((q, j) => /^بتاع(?:ه)?$/.test(q) && w.slice(j).some((c) => /(?:ه|ها)$/.test(c) && (IMP.test(c) || (PRE.test(c) && KEEP.test(c))))), k = about(w, i) || (far ? "save" : ""), x = y[4] ? at(w, i + 1, l) || (w[i + 1] === "ال" ? at(w, i + 2, l) : null) : null, z = w[i + 1] || "";
      if (!k) { if (x && w.length <= 9 && (S.les || now() - S.lesAt < 60000) && !w.includes("؟")) return { teach: true, of: x.ids, all: false, me: [] }; continue; }   // («كمان صوت سلمى هتكلمك أهي», right after a lesson)
      if (k === "save" || (y[3] && (S.les || now() - S.lesAt < 60000 || w.some((q, j) => j && /^(?:هتكلمك|هيكلمك|هتتكلم|هيتكلم|بتكلمك|بيكلمك)$/.test(q))))) {   // («طيب هدى هتكلمك عشان تميزي صوتها», «الصوت ده بتاع كريم، احفظيه»)
        if (y[3]) { let d = null; for (let j = 0; j < w.length && !d; j++) d = at(w, j, l); return { teach: true, of: d ? d.ids : [], all: false, me: [] }; }
        if (y[4] && !x && z && z !== "؟" && !THEM.test(z)) continue; return { teach: true, of: x ? x.ids : [], all: !!y[2] || THEM.test(z) || w[i] === "اصوات", me: claims(w, l) }; }
      if (y[1]) return w.length <= 14 ? { ask: true, of: [], voice: true } : null; if (y[3]) continue; if (y[4] && !x && z && !/^(?:؟|مين|حد|كام)$/.test(z) && !THEM.test(z)) continue; return { has: x ? x.ids : [], any: !x };
    }
    if (!game && w.length <= 14) { const i = w.findIndex((x, k) => /^(?:ده|دا|دي|هو|هي)$/.test(x) && w[k + 1] === "صوت"), x = i < 0 ? null : at(w, i + 2, l); if (x && x.ids.length && !w.includes("؟")) { const k = i + 2 + x.len, n = w[k] === "مش" ? at(w, w[k + 1] === "صوت" ? k + 2 : k + 1, l) : null; if (n || w.slice(0, i).some((z) => NO.test(z))) return { voiceOf: x.ids, not: n ? n.ids : [] }; } }   // «غلط، ده صوت بابا مش صوت مريم»
    for (let i = 0; i < w.length; i++) {
      const me = w[i] === "انا" || w[i] === "im" || (w[i] === "i" && /^(?:m|am)$/.test(w[i + 1] || "")), by = /^(?:اسمي|معاكي|معاك)$/.test(w[i]) && (i === 0 || w[i - 1] !== "انا" || w[i] === "اسمي"); if (!me && !by) continue;
      let k = i + (w[i] === "i" ? 2 : 1), neg = false; for (let f = 0; f < 3 && FILL.test(w[k] || "") && !at(w, k, l); f++) k++;
      if (w[k] === "مش") { neg = true; k++; if (w[k] === "اسمي") k++; }
      const x = at(w, k, l); if (!x) continue; const rest = w.slice(k + x.len), a = rest[0] || "";
      if (!neg && (a === "ولا" || (a === "؟" && w[k + x.len + 1] === "ولا"))) { const y = at(w, k + x.len + (a === "؟" ? 2 : 1), l); if (y || !rest[1]) { q = { ask: true, of: x.ids.concat(y ? y.ids : []), voice: vo }; continue; } }   // «أنا مريم ولا سلمى؟»
      if (neg) { if (!rest.length || AFTER.test(a) || at(w, k + x.len, l)) no = (no || []).concat(x.ids); continue; }
      if (a === "؟" && !rest.slice(1).some((z) => z !== "؟")) { q = { ask: true, of: x.ids, voice: vo }; continue; }   // «أنا مريم؟»
      if (rest.length && !AFTER.test(a) && w[i] !== "اسمي" && w[k - 1] !== "اسمي") continue;
      if (a === "مش" && rest[1] && !at(rest, 1, l) && !FILL.test(rest[1])) continue;   // «أنا مريم مش بتلعب معايا»
      c = x;
    }
    if (c) return Object.assign({ who: c.ids, kin: c.kin, said: c.said, not: no || [] }, (no && no.length) || NO.test(w[0]) || (NO.test(w[1] || "") && /^(?:يا|طب|ده|انتي|فريده)$/.test(w[0])) ? { fix: true } : {}); if (q && !game) return q; if (no) return { who: [], kin: false, said: "", not: no };
    if (!game && w.length <= 12 && WHO.test(t) && (vo || w.every((x, i) => ONLY.test(x) || at(w, i, l)))) return { ask: true, of: [], voice: vo };
    // build 100 (23:37, after she had spoken of voices: «طب يعني نجرب ثاني ولا هتكسفينا؟» → «لاء خالص، نجرب تاني ونشوف», and nothing was tried): right after a word of hers about voices, «نجرب تاني» is the test itself
    //   (the review: only when that is all he says: «جربي تفتحي النور» two minutes after «أنا مين؟» is an order, not the test)
    if (!game && !S.les && w.length <= 10 && w.some((x) => TRY.test(x)) && w.every((x) => TRY.test(x) || ONLY.test(x) || AGAINW.test(x)) && now() - Math.max(S.saidAt, S.lesAt) < 120000) return { ask: true, of: [], voice: true, again: true };
    // … and after «عايزة أسمع جملة أطول»: what he SAYS next is that sentence (the review: a question or a wish of his is answered as always: «لا خلاص، الساعة كام؟» got «إنت …!» and no time)
    return !game && S.pend && now() - S.pend < 45000 && w.filter((x) => x !== "؟").length >= 3 && !w.some((x) => x === "؟" || ASKW.test(x)) ? { ask: true, of: [], voice: true, pend: true } : null;
  }
  /** «احفظي صوتي، أنا مريم»: who he says he is, in the same breath */
  function claims(w, l) { const say = w.findIndex((x) => /^[وفل]?(?:[به]?[يتن]قول|قال|قول[وي]?)\S*$/.test(x));   // («… عشان محدش يضحك عليكي يقول لك أنا بابا»: what others say, not who he is)
    for (let i = 0; i < w.length; i++) if (/^(?:انا|اسمي)$/.test(w[i]) && !(say >= 0 && i > say)) { let k = i + 1; for (let f = 0; f < 2 && FILL.test(w[k] || "") && !at(w, k, l); f++) k++; const x = at(w, k, l); if (x && (k + x.len >= w.length || AFTER.test(w[k + x.len]) || w[i] === "اسمي")) return x.ids; } return []; }

  // ---- her eyes, twice a second: who stands in front of her
  function look() {
    if (W.FaridaAsleep) return; const F = W.Faces, t = now(), l = (F && F.S && F.S.tracks) || [], ids = [], tr = []; let strange = 0, top = 0;   // (tr: each face of this look [which face her eyes follow, whose, surely nobody's of hers: faces.js newOk, without a name for more than a second])
    // Dec 25 (the two reviews: sisters): how sure she is of a face = the best of its last six compared looks under the name it bears (`best`, faces-core.js `noted`: it starts again when another
    // steps into its place and gets her own name, and a look-alike who keeps the name loses the first one's .7 after six looks; `top` when her eyes don't say it), and nothing at all once the last
    // compared look is no sure one for that name any more (`sc` under NOW). Not `sc` against FACE: the right face scores .40 to .50 at many of its looks, and a lesson would hardly ever begin.
    // `cmp`: when the picture of each one's last compare was taken (faces.js `cmpAt`): a lesson's turn needs one taken while he spoke (learn())
    const sc = (x) => (x.sc != null && +x.sc < NOW ? 0 : +(x.best != null ? x.best : x.top) || 0), tops = {}, cmp = {}; for (const x of l) if (x.pid && named(x.pid)) { if (!ids.includes(x.pid)) ids.push(x.pid); top = Math.max(top, sc(x)); tops[x.pid] = Math.max(tops[x.pid] || 0, sc(x)); const c = typeof x.cmpAt === "number" ? x.cmpAt : x.embAt; if (typeof c === "number") cmp[x.pid] = Math.max(cmp[x.pid] || 0, c); tr.push([x.tid, x.pid, 0]); }
      else { const b = x.tid == null ? 0 : S.born[x.tid] || (S.born[x.tid] = t); const old = t - b >= 1200; if (old) strange++; tr.push([x.tid, "", (x.farN == null ? (+x.top || -1) < .3 : x.farN >= 3 && (x.nearN || 0) * 3 <= x.farN) && (x.unknownN == null || x.unknownN >= 3) ? 1 : 0, old ? 1 : 0]); }   // (a face has no name in its first second, whoever it is: only one that stays so is a stranger, build 100)
    for (const k in S.born) if (!l.some((x) => String(x.tid) === k)) delete S.born[k];
    S.eyes.push({ at: t, ids, strange, top, tops, tr, cmp }); while (S.eyes.length > 120) S.eyes.shift();
  }
  const front = () => S.eyes[S.eyes.length - 1] || { at: 0, ids: [], strange: 0, top: 0, tops: {} };
  /** who stood in front of her all through that turn, only people she knows → {ids, top} or null */
  // build 104 (Dec 25, his «مش بتعرف تميز حد»: of 31 turns of a morning in his house her eyes gave 4 their owner, and a lone face she knows stood there in 19). Three things lost them:
  //  · the looks counted ran till a second and a half after his last word, when a child has turned away already: now the looks WHILE he spoke (a third of a second around it, 1.6 s at least);
  //  · a face that lost its name for a look (he turned his head) was «a stranger» and the whole turn nobody's, though her eyes follow a face from look to look (tid): it is whose face it was in this
  //    very turn: one name only, nobody else bears that name in the same look, it had its name twice as often as not, and the look lies BETWEEN two looks with its name (her eyes follow a
  //    face by where it is: somebody who steps into another one's place takes his face's number too, and is nobody she knows for the rest of the turn. Dec 25, the review: the looks AFTER
  //    its last name were taken for his as well, up to a third of the turn; those before its first name are a face in its first second, as ever);
  //  · a face that isn't made out yet (no three clear looks of it, or it looks like somebody) alone in front is a look that missed him, not a stranger: only a face that is surely nobody's of hers
  //    (as faces.js says it: newOk) is one. Beside a face she knows, any face without a name still means: not alone.
  function looks(r) {
    const end = r.at + Math.max(0, (r.n || r.id) - r.id) * 20, hi = Math.min(r.till + 700, Math.max(end + 300, r.at + 1300)), l = S.eyes.filter((e) => e.at >= r.at - 300 && e.at <= hi), who = {}, cnt = {};
    for (const e of l) for (const [t, p] of e.tr || []) if (t != null) { const c = cnt[t] || (cnt[t] = [0, 0, 0, 0]); if (p) { who[t] = who[t] && who[t] !== p ? "?" : p; if (!c[0]++) c[2] = e.at; c[3] = e.at; } else c[1]++; }   // (c: looks with its name, without, the first and the last with it)
    const same = (t, at) => { const w = t != null ? who[t] || "" : "", c = cnt[t]; return !w ? "" : w === "?" || c[1] * 2 > c[0] || at > c[3] ? "?" : at < c[2] ? "" : w; };
    return l.map((e) => {
      if (!e.tr || !e.tr.some((x) => !x[1])) return e; const ids = e.ids.slice(), was = []; let strange = 0, dim = 0;
      for (const [t, p, sure, old] of e.tr) if (!p) { const w = same(t, e.at); if (w && w !== "?" && !e.ids.includes(w) && !was.includes(w)) was.push(w); else if (w || (old && sure)) strange++; else if (old) dim++; }   // (a face she never named, in its first second: not counted, as ever)
      for (const w of was) ids.push(w); return Object.assign({}, e, { ids, strange: strange + (dim && ids.length ? dim : 0), dim });
    });
  }
  function stood(r) {
    const l = looks(r), gone = l.filter((e) => !e.ids.length).length; if (l.length - gone < 3 || l.some((e) => e.strange) || gone > Math.max(1, l.length / 5)) return null;   // (one look that missed him: he turned his head)
    const tops = {}, ids = [...new Set(l.flatMap((e) => e.ids))]; for (const e of l) for (const i in e.tops) tops[i] = e.tops[i];   // (how sure of each: by the turn's last look with his name, Dec 25)
    const cmp = {}; for (const e of l) for (const i in e.cmp || {}) cmp[i] = Math.max(cmp[i] || 0, e.cmp[i]);   // (the newest picture each one was compared from, as the turn's looks knew it)
    return { ids, top: Math.max(0, ...ids.map((i) => tops[i] || 0)), tops, cmp };
  }
  /** … and it was one alone → {id, top} or null */
  function alone(r) { const x = stood(r); return x && x.ids.length === 1 ? { id: x.ids[0], top: x.top } : null; }
  // ---- build 100: whose turn was that, of the ones who stand there, before she knows anybody's voice. (Dec 24, his house: of 30 turns two only were told by her eyes; two of them mostly stand there.) The house hears from the first
  // day whether a voice is a man's, a woman's or a child's. Measured, one turn in a room: a man (under 160 Hz, no child's) 75-85 of 100 men, 1 of 100 small children, 1-4 of 100 women; a child (KID) 74-90 of 100
  // children, 0-2 men, 5-15 women; a woman 31-72 of 100 women, 0-2 children, 4-5 men. loose: enough for a word in her ear, not for giving a voice its owner
  const nums = (a) => ({ y: a && a.kid != null ? +a.kid : NaN, hz: (a && a.sec >= .5 && a.hz) || 0 });
  function sounds(kind, others, a, loose) {
    const { y, hz } = nums(a), men = others.every((k) => k === "man"); if (!(y === y) || !hz) return false;
    if (kind === "man") return hz < (loose ? 165 : 160) && y <= (loose ? .5 : .25); if (kind === "kid") return (y >= KID && hz >= 170) || (!!loose && men && hz >= 200 && y > -1); return kind === "woman" && ((y <= OLD && hz >= 185) || (!!loose && men && hz >= 190 && y < KID));
  }
  /** can it be his voice at all? (a man's deep voice isn't the little girl's who stands there: somebody speaks from behind her) */
  function can(id, a) { const { y, hz } = nums(a), k = kindOf(id); return !(y === y) || !hz || !(k === "kid" ? (y <= OLD && hz < 150) || y <= -2 : k === "man" ? (hz > 230 && y >= .25) || y >= 1 : k === "woman" && (hz < 125 || y >= 1)); }
  /** → {id, top, by: "alone" | "kind", with: [the others there]} or null: nobody can tell */
  function speaker(r, loose) {
    const x = r && stood(r), a = r && r.ans; if (!x) return null; if (x.ids.length === 1) return can(x.ids[0], a) ? { id: x.ids[0], top: x.top, by: "alone", with: [], cmp: x.cmp[x.ids[0]] } : null;
    if (!a || !(a.sec >= (loose ? .5 : 1)) || x.ids.length > 5) return null; const no = (i) => (a.v || {})[i] && a.sec >= 1 && own(r, i) < .05, left = x.ids.filter((i) => !no(i));   // (whose voice she knows, and this isn't it: out)
    const l = left.filter((i) => { const o = left.filter((j) => j !== i).map(kindOf), k = kindOf(i); return !o.length ? can(i, a) : k && !o.includes("") && !o.includes(k) && sounds(k, o, a, loose); }); return l.length === 1 ? { id: l[0], top: x.tops[l[0]] || 0, by: "kind", with: x.ids.filter((i) => i !== l[0]), cmp: x.cmp[l[0]] } : null;
  }

  // ---- a turn of his: its sound goes home, the answer comes back
  function begin() { S.talk = Date.now().toString(36); S.turns = []; S.les = null; S.told = ""; S.tells = S.tricks = S.uns = S.pend = S.pends = 0; S.lines = []; S.q = []; S.offd = S.miss = 0; S.owe = null; }   // (who was found or asked in the talk before: `talk` in S.due / S.reply says it is over)
  const rests = () => Date.now() < S.off;
  /** talk.js, at his breath and at his turn's end: {from, n (frames), u: his ask, ms: how long he was loud in it, far, over: said over her own voice (then `clean`: from this frame on she is silent, and only that is sent), tv, end, sound(a, b) → {ulaw|pcm, fmt}} */
  function turn(o) {
    if (!S.talk || !V.post) return; let r = S.turns.find((x) => x.id === o.from);
    if (!r) { r = { id: o.from, at: now() - (o.now - o.from) * 20, sent: 0, ans: null, cbs: [] }; S.turns.push(r); if (S.turns.length > 12) S.turns.shift(); }
    Object.assign(r, { u: o.u, ms: Math.max(r.ms || 0, o.ms), far: !!o.far, over: r.over || !!o.over, tv: !!o.tv, end: r.end || !!o.end, till: now(), n: o.n, from: Math.max(r.id, o.clean || 0), sound: o.sound }); go(r);
  }
  // build 104 (Dec 25, his «مش بتعرف تميز حد»): a piece went again only when it had grown by 900 ms, so of «فريدة … أنا بابا» the house heard her name (0.7 s) and never the sentence: too short to learn from, and
  // the claim was judged by the name alone. Now what he said since his breath goes too at his turn's END (LAST: a quarter of a second more is worth it), once
  const wants = (r) => (r.ms >= LOUD && (!r.sent || r.ms >= r.sent + MORE || (r.end && r.ms >= r.sent + LAST))) || (r.must && !r.sent && r.ms >= 250);
  function go(r) {
    if (rests() || !wants(r)) return; if (S.busy) { if (!S.q.includes(r)) { S.q.push(r); if (S.q.length > 3) { const i = S.q.findIndex((x) => !x.must); if (i >= 0) S.q.splice(i, 1); } } return; }   // (build 104: three may wait. One only waited, and a turn that came meanwhile took its place: the end of the sentence before it never went home. Dec 25: the oldest goes, but never one whose words wait for its voice)
    const x = r.sound(Math.max(r.from, r.n - LONG), r.n); if (!x) return; const e = front(), talk = S.talk, t0 = Date.now(); r.sent = r.ms; S.busy = r;
    V.post("farida/voice", Object.assign(x, { talk, turn: String(r.id), near: e.ids.slice(0, 6), strange: e.strange > 0 }), 4000).then((a) => { S.slow = S.bad = 0; if (talk !== S.talk || !a || !Array.isArray(a.j)) return; S.ms = S.ms.concat(Date.now() - t0).slice(-21); got(r, a); },
      (er) => {   // not at home (403: the house's own Wi-Fi only): a rest of five minutes, and she goes on as without it. Only slow this time: half a minute, longer when it stays so.
        // build 100 (Dec 24, he said «حتي لما بتقولي حفظت الصوت بترجع تنساه كانه اول مره»): the house not ready for a moment (its own start, her ears made again) was five minutes without any voice
        // too, and she answered whoever spoke as if she knew nobody. Now: 4 s, then 8, 16, 32, a minute at most
        const c = er && er.code; S.slow = c === -1 ? S.slow + 1 : 0; S.bad = c === -1 ? 0 : S.bad + 1;
        S.off = Date.now() + (c === 403 || c === 404 ? REST : S.slow ? Math.min(REST, 15000 * 2 ** S.slow) : Math.min(60000, 4000 * 2 ** Math.min(4, S.bad - 1)));
        S.why = String((er && (er.code || er.message)) || "no").replace(/[^\w]/g, "").slice(0, 8); mark("vox-no" + (c > 0 ? "." + c : "")); })
      .then(() => { S.busy = null; S.q = S.q.filter((x) => S.turns.includes(x)); const n = (S.q.includes(r) && r) || S.q.find((x) => x.must && !x.sent) || S.q[S.q.length - 1]; if (n) { S.q.splice(S.q.indexOf(n), 1); go(n); } learn(r); if (S.busy !== r) { call(r); if (r.cand && !S.q.includes(r)) offer(r.cand); } });   // (of those that wait: the longer piece of this very turn first (Dec 25: the house keeps one entry a turn, and whoever waits for the voice waits for that one), then whose words need the voice, then the newest, her answer needs that one)
  }
  const call = (r) => { for (const f of r.cbs.splice(0)) try { f(); } catch (e) {} };
  const best = (l) => (l && l[0]) || ["", 0];
  /** one of these was surely heard (by the voice) in this talk, in the last `ms`: she is in the room though no camera sees her (build 113) */
  const near = (ids, ms) => S.turns.some((r) => r.ans && r.ans.is === "sure" && !r.over && now() - (r.till || 0) < ms && (ids || []).includes(best(r.ans.j)[0]));
  function got(r, a) {
    const n = counts(), b = best(a.j), was = r.ans; r.ans = a; S.known = a.k || 0; if (a.v) { S.v = a.v; S.vAt = now(); } if (was) { n[was.is]--; n.heard--; }
    a.is = b[1] >= SURE && named(b[0]) ? "sure" : b[1] >= HALF ? "maybe" : "none"; n.heard++; n[a.is]++; mark("vox-" + a.is + "." + (a.n || 0));
    if (a.is === "sure") for (const x of S.lines) if (x.u === r.u) owns(x.l, b[0]);
  }
  const of = (u) => { for (let i = S.turns.length - 1; i >= 0; i--) { const r = S.turns[i]; if (r.u === u || (u && (u.parts || []).some((j) => j.from >= r.id && j.from <= r.n))) return r; } return null; };
  /** his words need the voice and it is on its way (in a lesson: whether the house has learnt it now, too): how long they still wait (ms) */
  function wait(u) { const r = of(u); if (!r || rests()) return 0; if (!r.ans && !r.sent) { r.must = true; go(r); } if (!(S.busy === r || S.q.includes(r) || (S.les && r.learnt && r.got == null))) return 0; if (!u.voxAt) u.voxAt = Date.now(); return Math.max(0, WAIT - (Date.now() - u.voxAt)); }
  function then(u, ms, fn) { const r = of(u); let done = false; const f = () => { if (!done) { done = true; fn(); } }; if (r) r.cbs.push(f); setTimeout(f, ms); }

  // ---- how a voice gets its owner
  /** his final words are known: there were some in this ask (q: what asked() found in them). Whoever says he is somebody else than the one who stands there teaches her nothing */
  function words(u, n, q) { const w = !q && awaits(u); for (const r of S.turns) if (r.u === u) { if (w) r.hold = true; if (q && (q.who || q.not)) { r.claim = q.who && (q.who.length || q.kin) ? q.who : null; r.deny = q.voiceOf ? [] : q.not || []; } if (q && q.me && q.me.length) r.claim = q.me; if (q && q.teach && !(q.of && q.of.length)) r.ask = true; r.n2 = n; if (n >= 2) { r.words = true; learn(r); } } }   // (ask: the words that ask for his own lesson are its first turn: the house counts in a lesson only what was said IN it, Dec 25)
  /** why a turn taught her nothing, as a mark in the talk's line (build 100: of his first 30 turns 28 taught nothing, and nothing said why) */
  function nobody(r) { const l = looks(r); return !l.some((e) => e.ids.length || e.strange || e.dim) ? "noface" : l.some((e) => e.strange) ? "stranger" : new Set(l.flatMap((e) => e.ids)).size > 1 ? "two" : !l.some((e) => e.ids.length) ? "dim" : "left"; }
  function learn(r) {
    if (r.learnt || r.hold || !r.words || !r.end || !r.ans || S.busy === r || S.q.includes(r)) return; const no = (w) => { if (!r.un && S.uns++ < 6) mark("vox-un." + w); r.un = w; };
    if (r.trick) return; if (r.over || r.far || r.tv) return no(r.over ? "over" : r.far ? "far" : "tv"); if (!((r.ans.sec || 0) >= 1.2)) return no("short"); const e = speaker(r); if (!e) return no(nobody(r)); if (e.top < FACE) return no("face");   // (a face she is sure of: sisters look alike, and a voice must not get the other one's name)
    if ((r.claim && !r.claim.includes(e.id)) || (r.deny && r.deny.includes(e.id))) return no("claim"); r.by = e.id; if (r.ans.is !== "sure") for (const x of S.lines) if (x.u === r.u) owns(x.l, e.id); 
    // Dec 25 (the review): which turns are a lesson's. The lesson is this one's, and the turn came after the one it began in, or it IS that turn and its own words asked for it (`ask`: his «احفظي صوتي»,
    // or his answer to her asking). It was whichever of the two came first, the house's answer or his words: «احفظي صوت سلمى» said by her mother before her face went home as HER lesson's turn
    const L0 = S.les && S.les.id === e.id ? S.les : null, first = !!L0 && r.id === L0.from, L = L0 && (r.id > L0.from || (first && r.ask)) ? L0 : null; if (L && !first && alien(r, e.id)) L.odd++;   // (the turn it began in is in `odd` already: begins(); `ask` with no lesson of his yet: his «احفظي صوتي» went home before she answered it)
    // Dec 25 (the second review: sisters): a lesson's turn is the strongest word the house gets, so her eyes must have compared this face with the one it is named after from a picture taken WHILE he
    // spoke (faces.js compares every second and a half in a lesson). Without one (a sister stepped in between two compares) it goes home as any other turn that her eyes saw
    // (the tablet needs half a second for a compare: its answer may reach her eyes after the turn's last look. Every look since the turn began is asked what picture this face was last compared from)
    const end = r.at + Math.max(0, (r.n || r.id) - r.id) * 20, shots = S.eyes.filter((x) => x.at >= r.at - 300 && x.cmp && typeof x.cmp[e.id] === "number").map((x) => x.cmp[e.id]);
    const seen = shots.length ? shots.some((v) => v >= r.at - 300 && v <= end + 300) : e.cmp == null, les = L || (r.ask && !L0); if (les && !seen) mark("vox-stale");
    r.learnt = true; V.post("farida/voice", Object.assign({ talk: S.talk, turn: String(r.id), eyes: e.id }, e.with.length ? { with: e.with } : {}, !seen ? {} : L ? { lesson: L.had && L.odd > 1 ? "new" : true } : r.ask && !L0 ? { lesson: true } : {}), 4000).then((a) => { const n = counts(); n.eyes++; r.got = (a && a.got) || ""; r.whose = (a && a.of) || ""; if (r.got === "known") n.new++; if (a && a.k != null) S.known = a.k; }, () => { r.got = ""; }).then(() => call(r));
  }

  // ---- who said it, for her memory
  const owns = (l, id) => { l.w = l.w && l.w !== id ? "?" : id; };
  function said(u, l) { if (!l) return; S.lines.push({ u, l }); if (S.lines.length > 300) S.lines.shift(); const r = of(u), a = r && r.ans; if (a && a.is === "sure") owns(l, a.j[0][0]); else if (r && r.by) owns(l, r.by); }
  /** everybody she was sure to hear in this talk */
  const heard = () => [...new Set(S.lines.map((x) => x.l.w).filter((x) => x && x !== "?"))];

  // ---- what she says of it. «#» = who it really is, «@» = who he says he is, «$» = the ones in front of her, «+» = a question, {to a girl or a woman|to a boy or a man}
  const LINES = {
    trick: ["لا {مش هتعرفي تضحكي|مش هتعرف تضحك} عليا! {إنتي|إنت} # وأنا {عارفاكي|عارفاك} كويس!", "@؟ لا لا لا! ده صوت #، وأنا {عارفاكي|عارفاك} كويس!", "هاهاها! {بتضحكي|بتضحك} عليا يا #؟ ده أنا حافظة صوتك!", "يا # {يا شقية|يا شقي}! {فاكراني|فاكرني} مش هعرفك؟ أنا أعرفك من صوتك ولو وسط مليون واحد!"],
    many: ["لا مش هتعرفوا تضحكوا عليا! {إنتي|إنت} # وأنا {عارفاكي|عارفاك} كويس!"],
    seen: ["لا {مش هتعرفي تضحكي|مش هتعرف تضحك} عليا! {إنتي|إنت} #، وأنا {شايفاكي|شايفاك} قدامي أهو!", "هاهاها! {بتضحكي|بتضحك} عليا يا #؟ وشك قدام عيني أهو، وأنا {عارفاكي|عارفاك} كويس!"],
    few: ["لا مش هتعرفوا تضحكوا عليا! أنا شايفاكم قدامي أهو: $، ومفيش @ هنا خالص!", "هاهاها! @ مين بس؟ ده أنا شايفة $ قدامي، وعارفاكم كويس!"],
    man: ["@؟ هاهاها! صوت @ تخين، والصوت ده صغنن وحلو أوي! مين اللي بيضحك عليا؟", "لا مش هتعرفوا تضحكوا عليا! ده مش صوت @ خالص! مين الشقي اللي بيكلمني؟"],
    child: ["@؟ هاهاها! ده صوت صغنن وحلو أوي، مش صوت @! مين اللي بيضحك عليا؟", "لا مش هتعرفوا تضحكوا عليا! ده صوت حد صغنن خالص، مش @! مين الشقي اللي بيكلمني؟"],
    kid: ["@؟ هاهاها! صوت @ رفيع وحلو، وده صوت راجل كبير! مين اللي بيضحك عليا؟"],
    not: ["لا {مش هتعرفي تضحكي|مش هتعرف تضحك} عليا! {إنتي|إنت} # ونص، وأنا {عارفاكي|عارفاك} كويس!"],
    again: ["طيب يا @، بس صوتك هو هو صوت # بالظبط! {تحبي|تحب} نلعب إيه بقى؟", "ماشي ماشي، هعمل نفسي مصدقة إن ده @! نعمل إيه سوا دلوقتي؟"],
    odd: ["@ بجد؟ الصوت ده مش زي صوت @ خالص! مين اللي بيكلمني؟"],
    who: ["{إنتي|إنت} #! عرفتك من صوتك على طول!", "# طبعًا! ده أنا حافظة صوتك!", "يا #، هو أنا ممكن أنسى صوتك؟"],
    along: ["ماشي ماشي، هعمل نفسي مصدقة إن ده @! نعمل إيه سوا دلوقتي؟", "طيب يا @ يا قمر! نلعب إيه بقى؟"],
    maybe: ["صوتك زي صوت #! صح ولا أنا غلطانة؟", "أعتقد إن ده صوت #، صح كده؟"],
    // before she knows the voice: what is true, never a guess (build 100)
    eyes: ["{إنتي|إنت} #! {شايفاكي|شايفاك} قدامي أهو!", "# طبعًا! وشك قدام عيني أهو!"], offer: ["{إنتي|إنت} #! عرفتك من وشك. {قوليلي|قولي}: احفظي صوتي، وهعرفك وأنا مغمضة كمان!"],
    learn: ["{إنتي|إنت} #! عرفتك من وشك، بس صوتك لسه ماحفظتوش. {تعالي|تعالى} نحفظه دلوقتي: +"], which: ["شايفة $ قدامي، بس لسه مابفرّقش بين أصواتكم! مين فيكم اللي بيكلمني؟"],
    sorry: ["آسفة يا #، اتلخبطت! {خليكي|خليك} قدامي أحفظ صوتك عشان ماغلطش تاني: +"], sorry1: ["آسفة، اتلخبطت! {خليكي|خليك} قدامي لوحدك يا # دقيقة، وأنا أحفظ صوتك."], sorry2: ["آسفة يا #، اتلخبطت! صوتك حافظاه، بس المرة دي فاتني."],
    faint: ["{إنتي|إنت} #! عرفتك من وشك، صوتك مش باين أوي المرة دي."], none: ["الصوت ده لسه مش حافظاه! مين اللي بيكلمني؟"],
    // build 100: never «مش حافظاه» of a voice she has, only because the house didn't answer or the sound was half a second («أنا مين؟»): the truth, and what to do
    deaf: ["ثانية واحدة، مش قادرة أميز الأصوات دلوقتي! اسألوني تاني كمان شوية."], more: ["الجملة دي قصيرة أوي! عايزة أسمع جملة أطول شوية، وساعتها أقول مين اللي بيكلمني.", "عايزة أسمع الصوت ده أكتر! احكولي أي حاجة في جملة طويلة، وأقول مين اللي بيتكلم."],
    yes: ["أيوه، حافظة صوت #! أعرفه من بين مليون صوت."], no: ["صوت # لسه مش حافظاه. {خليها تقف|خليه يقف} قدامي {لوحدها وتقول|لوحده ويقول}: احفظي صوتي!"], list: ["حافظة صوت $ بس! واللي عايزني أحفظ صوته يقف قدامي لوحده ويقول: احفظي صوتي."], empty: ["لسه مش حافظة صوت حد! اللي عايزني أحفظ صوته يقف قدامي لوحده ويقول: احفظي صوتي."],
    // «احفظي صوتي» (chat, longer: for her Google voice, she answers what was said in her own words and asks on)
    start: ["حاضر يا #! {خليكي|خليك} قدامي واحكيلي: +"], sole: ["حاضر يا #! بس {خليكي|خليك} قدامي لوحدك دقيقة عشان ماتلخبطش، و{قوليلي|قولي}: أنا أهو!"], next: ["خلاص يا #، حفظت صوتك! مين اللي بعده؟ يقف قدامي لوحده ويقول: أنا أهو!"], after: ["{صوتك إنتي|صوتك إنت} حفظته يا #! مين اللي بعده؟ يقف قدامي لوحده."], bring: ["حاضر! {خليها تقف|خليه يقف} قدامي {لوحدها وتقول|لوحده ويقول}: أنا أهو!"], one: ["عشان أحفظ صوت حد، لازم يقف قدامي لوحده. مين هيبدأ؟"], 
    chat: ["(إنتي بتحفظي صوت # دلوقتي، وبتسأليه{ا|} أسئلة صغيرة. ردّي على اللي قال{ته|ه} بجملة قصيرة حلوة من قلبك، وبعدها على طول اسألي{ها|ه} السؤال ده بالظبط: «+» من غير أدوات.)"],
    longer: ["(إنتي بتحفظي صوت # دلوقتي، ومحتاجة تسمعي منه{ا|} جملة طويلة. ردّي على اللي قال{ته|ه} بكلمتين حلوين، وبعدها على طول قولي{لها|له} بالظبط: «*» من غير أدوات.)"],
    mix: ["أنا سامعة صوت @ كمان! عايزة أسمع صوتك {إنتي لوحدك|إنت لوحدك} يا #: +"],
    done: ["خلاص يا #، حفظت صوتك! {جربي تقولي إنك|جرب تقول إنك} حد تاني، و{شوفي هعرفك|شوف هعرفك} ولا لأ!"], have: ["ده أنا حافظة صوتك من زمان يا #! {جربي تقولي إنك|جرب تقول إنك} حد تاني، ومش {هتعرفي تضحكي|هتعرف تضحك} عليا!"],
    // build 104: she asks for it herself (offer()): a word to her Google voice, which answers what was said first. One «…» only: the question, or the sentence a child says after her
    askBig: ["(معلومة من عينيكي: # {واقفة|واقف} قدامك {لوحدها|لوحده} دلوقتي، و{صوتها|صوته} لسه مش محفوظ عندك. ردّي الأول على اللي اتقال زي كل مرة وباختصار، وبعدها على طول قولي ل# إن {صوتها|صوته} لسه مش محفوظ عندك وإنك عايزة تحفظيه عشان {تعرفيها|تعرفيه} من غير ما {تشوفيها|تشوفيه}، و{اسأليها|اسأليه} السؤال ده بالظبط: «+»)"],   // (the second review: not «اللي بيكلمك دلوقتي #»: her father may have spoken from behind her)
    // Dec 25 (the review): a small child answers a question with one word, and the house needs two turns and 4.5 s of speech: she was asked every day and never learnt. A sentence to say after her is long enough, whoever says it
    askKid: ["(معلومة من عينيكي: # {واقفة|واقف} قدامك {لوحدها|لوحده} دلوقتي، و{صوتها|صوته} لسه مش محفوظ عندك. ردّي الأول على اللي اتقال بجملة قصيرة، وبعدها على طول قولي ل# بفرحة إنك عايزة تلعبي {معاها|معاه} لعبة قولي ورايا عشان تحفظي {صوتها|صوته}: إنتي تقولي جملة و{هي تقولها|هو يقولها} وراكي بصوت عالي. وبعدها قولي الجملة دي بالظبط: «&»)"],   // (no «وبعد كده تعرفيه وإنتي مغمضة»: a promise nothing took back when the lesson ended without his voice)
    repeat: ["(إنتي بتلعبي مع # لعبة قولي ورايا عشان تحفظي {صوتها|صوته}. ردّي على اللي {قالته|قاله} بكلمتين حلوين، وبعدها على طول قولي الجملة دي بالظبط: «&»)"],
    unlearnt: ["(معلومة بس، مش كلام تقوليه: صوت # لسه مش محفوظ عندك. ماتقوليش إنك حفظتيه ولا إنك {هتعرفيها|هتعرفيه} من {صوتها|صوته}، وماتجيبيش سيرة الصوت من نفسك. ردّي على اللي اتقال دلوقتي زي كل مرة.)"],
    later: ["كفاية كده دلوقتي يا #. وكل ما {تكلميني|تكلمني} هعرف صوتك أكتر!"], rest: ["مش هعرف أحفظ أصوات دلوقتي، نجرب كمان شوية؟"],
  };
  const ASKS = ["إيه أكتر أكلة {بتحبيها|بتحبها}، وليه؟", "{عملتي|عملت} إيه النهارده من أول ما {صحيتي|صحيت}؟", "لو {معاكي|معاك} عصاية سحرية، أول حاجة {هتعمليها|هتعملها} إيه؟", "إيه أحلى مكان {روحتيه|روحته} في حياتك؟", "مين أكتر واحد بيضحكك، وبيعمل إيه؟", "نفسك {تعملي|تعمل} إيه الأسبوع ده؟", "إيه أحلى لعبة {بتحبي تلعبيها|بتحب تلعبها}، وبتتلعب إزاي؟", "إيه أكتر حاجة {فرحتي|فرحت} بيها قريب؟"];
  const TELL = ["احكيلي أكتر شوية بقى، عايزة أسمع صوتك كتير!", "{قوليلي|قولي} جملة طويلة أوي، زي حكاية صغيرة!", "{وصفيلي|وصفلي} أوضتك: فيها إيه؟"];
  // what a child says after her (D2): a child of five can say each, and it takes two seconds and a half or more
  const REPEAT = ["أنا بحب أشرب العصير الساقع في الصيف", "القطة الصغيرة بتشرب اللبن وبتنام على السرير", "أنا باكل فطاري كله وبشرب اللبن الصبح", "العصفورة الصغيرة بتطير فوق الشجرة كل يوم", "أنا بغسل إيدي بالصابون قبل ما آكل", "الشمس بتطلع الصبح والقمر بيطلع بالليل", "أنا عندي ألوان كتير حلوة في الشنطة", "الأرنب الأبيض بينط وبياكل جزر في الجنينة"];
  const gx = (t, g) => t.replace(/\{([^|}]*)\|([^|}]*)\}/g, (_, f, m) => (g === 1 ? f : m));
  const nameOf = (id) => { const p = byId(id); return !p ? "" : p.role === "owner" && V.call && V.call() ? V.call() : String(p.name).trim(); };
  const several = (ids) => { const l = ids.map(nameOf).filter(Boolean); return l.length < 2 ? l.join("") : l.slice(0, -1).join(" و") + " و" + l[l.length - 1]; };
  function say(kind, id, other, ids) {
    const l = LINES[kind], i = S.i[kind] = ((S.i[kind] == null ? -1 : S.i[kind]) + 1) % l.length, nick = kind === "trick" && i > 1 ? nickOf(id) : ""; let t = l[i];
    if (t.includes("+")) { S.i.ask = ((S.i.ask == null ? -1 : S.i.ask) + 1) % ASKS.length; t = t.replace("+", ASKS[S.i.ask]); }
    if (t.includes("*")) { S.i.tell = ((S.i.tell == null ? -1 : S.i.tell) + 1) % TELL.length; t = t.replace("*", TELL[S.i.tell]); }
    if (t.includes("&")) { S.i.rep = ((S.i.rep == null ? -1 : S.i.rep) + 1) % REPEAT.length; t = t.replace("&", "{قولي|قول} ورايا: " + REPEAT[S.i.rep]); }
    return gx(t, sexOf(id)).replace(/#/g, nick || nameOf(id)).replace(/@/g, other || "").replace(/\$/g, several(ids || [])).replace(/[«»]/g, t.startsWith("(") ? "$&" : "");
  }
  const KINS = { "تيته": "تيتة", "تيتا": "تيتة" }, MEN = /^(?:جدو|عمو|خالو)$/;   // (as it is written, for her voice)
  /** who it really is, against who he says he is → {id, by: "voice" | "not"} · {ids, by: "eyes"} the ones who stand there · {odd: "man" | "child" | "kid" | "odd"} surely not that one's voice, nor
   *  anybody's she knows · null: believed, or not sure. Nobody is ever doubted by her eyes alone: the voice must have been heard, and be a child's where a grown-up is claimed (how HIGH it lies says that of
   *  men only: women and children both speak around 250 Hz). So a mother who speaks from behind her children is believed.
   *  (measured on open recordings: of 5000 turns of grown-ups whose voice the house doesn't know yet none was taken for one of its children, .7 and a child's voice both; of its children who said they were
   *  their mother 98 of 100 were told who they are. kid over .5: no Egyptian woman, 6 of 100 other Arab women; over 1: 1 of 100. hz: men mostly 100-170, women 200-320, Egyptian children of 2-8 half of them
   *  over 250, 0.2 % under 160) */
  function trick(r, q) {
    const a = r && r.ans; if (!a) return null; const eye = stood(r), one = eye && eye.ids.length === 1 ? eye.ids[0] : "", C = q.who, v = a.v || {}, p = new Map(a.o || []), knows = (i) => (v[i] || 0) > 0, child = (i) => !!kidOf(i), hz = (a.sec >= .5 && a.hz) || 0, y = a.kid == null ? NaN : +a.kid;   // (o: by the voice alone. A face she took for his brother's must not speak against him)
    const guest = S.eyes.some((e) => e.at >= r.at - 700 && e.at <= r.till + 700 && e.strange), sure = guest ? .95 : GOOD;   // (somebody she doesn't know stands there: a visitor may have a voice like one of the house, or the same name)
    if (!C.length && !q.kin) { const b = (a.o || [])[0] || ["", 0]; return b[1] >= SURE && q.not.includes(b[0]) && !(one && !q.not.includes(one)) ? { id: b[0], by: "not" } : null; }   // «أنا مش مريم»
    if (one && C.includes(one)) return null; const own = Math.max(0, ...C.map((i) => p.get(i) || 0)); if (own >= HALF) return null;
    const b = (a.o || []).find(([i]) => !C.includes(i)) || ["", 0], some = C.some(knows), big = C.length ? C.every((i) => !child(i)) : q.kin, man = C.length ? C.every((i) => !child(i) && sexOf(i) === 0) : DAD.test(q.said) || MEN.test(q.said);
    if (b[1] >= sure && named(b[0]) && (some ? own <= LOW : (big && child(b[0]) && y >= 0) || (one === b[0] && eye.top >= FACE && b[1] >= .95 && a.n >= 2 && (a.z || 0) >= .8 && !guest && !r.far))) return { id: b[0], by: "voice" };   // (a child whose voice the house doesn't know yet may be a sister who sounds like this one: only when the face in front, alone, and two turns so near to her voice say the same)
    if (some && own > LOW) return null; if (guest) return null;
    const kids = big && y >= KID && eye && eye.ids.every(child), dad = !big && one && !child(one) && sexOf(one) === 0 && y <= OLD && hz && hz < 160;   // two children's faces are too near each other: only the voice may say it between them
    if ((kids || dad) && eye.top >= FACE && !r.far && (some || !(one && knows(one) && (p.get(one) || 0) < .3))) return { ids: eye.ids, by: "eyes" };
    if (big && (y >= 1 || (man && y >= 0 && hz >= 250))) return { odd: man ? "man" : "child" }; if (!big && y <= OLD && hz && hz < 150) return { odd: "kid" };
    return some && a.sec >= 1.5 && own <= NOT && b[1] < HALF && C.every((i) => (v[i] || 0) >= 5) ? { odd: "odd" } : null;
  }
  /** his final words → the sentence she answers with, word for word, or "" (she answers as always). His words may come in two pieces: the same thing said twice is answered with the same sentence */
  function line(u, q) { const k = q.teach ? "teach" : q.has ? "has" : q.ask ? "ask" : q.voiceOf ? "fix" : "who"; if (u.vox && u.vox.k === k) return u.vox.t; const t = line1(u, q); if (t) { u.vox = { k, t }; S.saidAt = now(); } return t; }
  /** a lesson begins: with him (id), or with whoever comes next */
  function begins(r, id, all) { const v = (r && r.ans && r.ans.v) || S.v || {}; S.les = { id: id || "", n: 0, miss: 0, had: !!(id && v[id]), odd: id && v[id] ? 1 : 0, fit: 0, mix: 0, all: !!all, did: all && S.les && S.les.did ? S.les.did : [], at: now(), from: r ? r.id : 0 }; S.lesAt = now(); mark("vox-les"); }   // (from: the turn it began in, learn())
  /** who speaks, by her eyes and the kind of his voice: → his id, "" = nobody can tell */
  function whom(r, f) { const s = r ? speaker(r) || speaker(r, true) : null; if (s) return s.top >= FACE || s.by === "alone" ? s.id : ""; const x = r && r.ans; return f.ids.length === 1 && !f.strange && can(f.ids[0], x) && !(r && stood(r)) ? f.ids[0] : ""; }
  /** «لأ، أنا أحمد مش مريم», «غلط، ده صوت بابا»: he stands there, he can have that voice, and it isn't another one's she knows for sure: he is believed, and she learns it now, so that it doesn't happen again. Two of a kind there: he
   *  comes alone first (a voice never gets its owner by what is said). → her sentence, "" = not so clear (a trick is looked for) */
  function mends(r, ids) {
    const a = r && r.ans, x = r && stood(r), y = x ? x.ids.filter((i) => ids.includes(i)) : []; if (y.length !== 1 || (x.tops[y[0]] || 0) < FACE) return ""; const id = y[0], b = best(a && a.o); if (b[0] && b[0] !== id && b[1] >= SURE && named(b[0])) return ""; if (a && !can(id, a)) return "";
    mark("vox-fix"); S.told = ""; if (rests()) return say("eyes", id); const v = (a && a.v) || S.v || {}; if (v[id] && !alien(r, id)) return say("sorry2", id); const s = speaker(r); if (x.ids.length > 1 && !(s && s.id === id)) { begins(r, ""); return say("sorry1", id); } begins(r, id); return say("sorry", id);
  }
  function line1(u, q) {
    const r = of(u), a = r && r.ans, f = front(), v = (a && a.v) || S.v;   // (v: whose voices the house knows. Two words are too short to be sent there: the last answer still says it)
    if (q.voiceOf) { const x = mends(r, q.voiceOf); if (x) return x; if (rests()) return ""; begins(r, "", false); return say("bring", q.voiceOf[0]); }   // (he speaks of somebody else's voice: that one comes and says a word)
    if (q.teach) {
      if (rests()) return say("rest"); const w = q.of[0], one = whom(r, f), me = q.me || []; if (me.length && a && !me.includes(one)) { const x = trick(r, { who: me, kin: false, said: nameOf(me[0]), not: [] }); if (x && x.id) { r.trick = true; counts().trick++; S.tricks++; mark("vox-trick"); u.trick = x.by; return say("trick", x.id, nameOf(me[0])); } }
      const i = me.length && !one ? f.ids.find((z) => me.includes(z)) : ""; begins(r, !w || w === one ? one : "", q.all); if (w && w !== one) return say("bring", w); if (i) return say("sole", i); if (!one) return say("one"); if ((v || {})[one] && !alien(r, one)) { if (!q.all) { S.les = null; return say("have", one); } S.les.id = ""; return say("one"); } return say("start", one);
    }
    if (q.has) { if (rests()) return say("deaf"); if (!v) return ""; const l = Object.keys(v).filter((i) => v[i] && named(i)); return q.any ? (l.length ? say("list", "", "", l) : say("empty")) : q.has.some((i) => v[i]) ? say("yes", q.has.find((i) => v[i])) : say("no", q.has[0]); }
    if (q.ask) {
      if (q.pend) S.pend = 0; const b = best(a && a.j), sure = named(b[0]) && (b[1] >= SURE || (b[1] >= .8 && a.n > 1)), may = named(b[0]) && b[1] >= HALF && (!q.of.length || q.of.includes(b[0]));
      if (sure || may) { counts().who++; mark("vox-who"); S.pends = 0; return say(sure ? "who" : "maybe", b[0]); }
      // never left to Google, who sees nobody and guesses (Dec 24, 21:23: «أنا مين؟» got the name of another one of the house): her eyes and the kind of the voice, or the truth: she doesn't know (build 100)
      const e = whom(r, f); counts().who++; mark(e ? "vox-eyes" : "vox-dunno"); if (e) { if (rests() || !v || S.les) return say("eyes", e); if (v[e]) return say(q.voice ? "faint" : "eyes", e); if (!q.voice) return say("offer", e); begins(r, e); return say("learn", e); }
      const x = (r && stood(r)) || f; if (x.ids.length > 1) return say("which", "", "", x.ids); if (rests() || !v) return say("deaf");
      if (Object.keys(v).some((i) => v[i] && named(i)) && !(a && a.sec >= 1.5) && S.pends < 2) { S.pends++; S.pend = now(); mark("vox-more"); return say("more"); }   // («أنا مين؟» alone is half a second of a voice: nobody is known by that. A longer sentence, and that one is the test)
      return say("none");
    }
    if (q.fix) { const x = mends(r, q.who); if (x) return x; }
    const x = trick(r, q); if (!x) return ""; const other = KINS[q.said] || (q.kin ? q.said : q.who.length ? nameOf(q.who[0]) : ""); r.trick = true; counts().trick++; S.tricks++;
    if (x.odd) { mark("vox-odd"); return S.tricks > 2 ? say("along", "", other) : say(x.odd, q.who[0], other); }
    mark("vox-trick"); u.trick = x.by; if (x.by === "eyes" && S.tricks > 1) return say("along", "", other);   // (by her eyes she says it once: whoever insists may be right)
    if (x.ids) { if (x.ids.length > 1) return say("few", "", other, x.ids); x.id = x.ids[0]; }
    if (S.tricks > 2 && x.by !== "not") return say("again", x.id, other); const kids = f.ids.filter((i) => kidOf(i)).length; return say(x.by === "not" ? "not" : x.by === "eyes" ? "seen" : S.tricks === 1 && kids > 1 ? "many" : "trick", x.id, other);
  }
  // ---- «احفظي صوتي»: the one who stands there tells her this and that, one small question after the other, till the house knows the voice (three turns, five seconds of speech)
  /** a voice she has for him, and this turn isn't it at all: hoarse, from far away, or it was somebody else's from the start (two such turns: he teaches her his own now) */
  const alien = (r, id) => { const a = r && r.ans, x = a && a.sec >= 1 && (a.o || []).find((y) => y[0] === id); return !!(a && a.sec >= 1 && (a.v || {})[id] && (x ? x[1] : 0) < .02); };
  const own = (r, id) => { const a = r && r.ans, x = a && a.sec >= 1 && (a.o || []).find((y) => y[0] === id); return x ? x[1] : 0; };
  /** a lesson is over without the house having his voice. One she asked for herself ends without a word: her voice was told that she is learning it, and nothing told it that she didn't
   *  (the second review, Dec 25) → `S.owe`: a word for its knowledge only goes with the next put that is no order (owed()) */
  const quit = () => { const L = S.les; if (L && L.own && L.id) S.owe = { id: L.id, talk: S.talk }; S.les = null; };
  const lesson = () => { if (S.les && now() - S.les.at > 90000) quit(); return !!S.les; };
  function teach(u) {
    if (!lesson()) return ""; const L = S.les, r = of(u), v = (r && r.ans && r.ans.v) || S.v || {}, f = front(), id = whom(r, f), there = ((r && stood(r)) || f).ids; L.at = S.lesAt = now();
    if (rests() || !r) { quit(); return ""; }
    if (L.id && ((!L.had && v[L.id]) || (/^(?:known|again|moved)$/.test(r.got || "") && (!r.by || r.by === L.id)))) { const i = L.id; if (L.all) { L.did.push(i); begins(r, "", true); return say("next", i); } S.les = null; return say("done", i); }   // (a new print, made in this lesson: only then. all: the next one's turn)
    if (L.own && id !== L.id) { quit(); return ""; }   // (she asked for it herself: he left, or somebody else stands there now. Not a word about it)
    if (!id) { if (++L.miss > 2) { S.les = null; return ""; } return L.id && there.length > 1 && there.includes(L.id) ? say("sole", L.id) : say("one"); }
    if (L.all && L.did.includes(id)) { if (++L.miss > 2) { S.les = null; return ""; } return say("after", id); }
    if (L.id !== id) { Object.assign(L, { id, n: 0, had: !!v[id], odd: v[id] ? 1 : 0, fit: 0, mix: 0, from: r.id }); if (v[id] && !alien(r, id)) { S.les = null; return say("have", id); } return say("start", id); }
    if (L.had && own(r, id) >= HALF && ++L.fit > 1) { S.les = null; return say("have", id); }   // (it was his voice all the same: the first turn was only an unclear one)
    if (r.got === "other") { if (++L.mix > 1) { S.les = null; return say("later", id); } if (r.whose && named(r.whose)) return say("mix", id, nameOf(r.whose)); }   // (his sister answers for him)
    const short = (r.n2 || 0) < 3;
    if (L.own) {   // she asked for it herself (Dec 25, the review): three questions of hers at most, the asking one too (eight wore a child out); two short answers in a row («مش عارف») and she lets
      // go, not a word about it; a child gets the next sentence to say after her, not a question; an order of his that she didn't make out as one still has her tools
      if (u.les === L) return { note: u.lesNote };   // (his words came in two pieces: the same line, counted once)
      L.shy = short ? L.shy + 1 : 0; if (L.shy > 1 || ++L.n > 2) { quit(); return ""; }
      u.les = L; return { note: (u.lesNote = say(kidOf(id) ? "repeat" : short || ((r.ans && r.ans.sec) || 0) < 1.2 ? "longer" : "chat", id).replace(" من غير أدوات", "")) };
    }
    if (++L.n > 7) { S.les = null; return say("later", id); } return { note: say(short || ((r.ans && r.ans.sec) || 0) < 1.2 ? "longer" : "chat", id) };   // (she answers what he said, in her own words, and asks on)
  }

  // ---- build 104 (Dec 25, his «مش بتعرف تميز حد و حتي لما بتقولي حفظت الصوت بترجع تنساه»): she asks for the voice HERSELF. In his house's first morning one voice was known, and nobody says
  //      «احفظي صوتي» by himself; in the measured houses the lesson decides everything (a week of talks with it: a voice given to another one 1-3 times in 120 houses, without it 26-84).
  //      Inside a talk that HE opened (her name, or a tap), once a day for each one she surely knows by face, who stands there alone, and has no voice at home
  //      (whom she asked is in her memory only, till her page starts again: nothing of the voices is kept on the tablet).
  //      Dec 25, the review (she had begun the lesson before a word of it was said, and whatever he said next was an answer to it): three steps, and none costs an ordinary turn any time.
  //       0 · offer(): his turn is over and the house has judged the whole sentence: he is one to ask. Nothing said, nothing stamped: only `S.due`;
  //       1 · asking(): his NEXT turn, the last of all that may go before his words: the line that asks (her answer to what he said comes first). It counts as said only once his final
  //           words are in and she answers the very put that carried it (offered(); else unsaid());
  //       2 · reply(): what he says then. An answer of the same lone face begins the lesson, and is its first turn; anything else drops it without a word
  const GAP = 20 * 3600000, DUE = 90000, REPLY = 45000;
  const fresh = (d) => !!d && d.talk === S.talk && now() - d.at <= DUE;
  /** talk.js, before it looks at his words (their rules cost, and her answers must not get slower): is there anybody to ask at all? Whoever stands alone in front of her now, without a voice at
   *  home, not asked today. In a house whose voices are all known this is never true */
  function may() { if (rests() || !S.v || S.les || S.offd || S.tricks || S.pend) return false; const f = front(), i = f.ids.length === 1 && !f.strange ? f.ids[0] : ""; return !!i && !S.v[i] && Date.now() - (S.asks[i] || 0) >= GAP; }
  /** talk.js (step 0), his final words that are no order, no game and nothing about voices → true: he may be asked on his next turn */
  function offer(u) {
    if (rests() || !S.v || S.les || S.offd || S.tricks || S.pend || !u) return false; const r = of(u); if (!r || r.trick || r.far || r.over || r.tv || r.claim || (r.deny && r.deny.length) || !((r.n2 || 0) >= 2)) return false;
    if (S.busy === r || S.q.includes(r) || !r.ans) { r.cand = u; return false; } r.cand = null;   // (the house hasn't said yet whose voice the WHOLE sentence is: the father from behind her lone face was «nobody's» by its first piece. When it has: go())
    const a = r.ans, s = a.sec >= 1 ? speaker(r) : null, p = s && byId(s.id), f = front(); if (!s || s.by !== "alone" || s.top < FACE || !named(s.id) || S.v[s.id] || !/^(?:owner|family)$/.test(p.role || "")) return false;   // (the house heard it, and it can be his voice; a visitor is asked for nothing)
    if ((a.o || []).some((x) => x[1] >= HALF && named(x[0])) || f.strange || f.ids.length !== 1 || f.ids[0] !== s.id) return false;   // (it sounds like somebody she knows: he speaks from behind this one; and he still stands there alone)
    if (Date.now() - (S.asks[s.id] || 0) < GAP) return false;
    if (!(fresh(S.due) && S.due.id === s.id)) S.due = { id: s.id, at: now(), talk: S.talk, u, note: "" }; return true;   // (u: the turn it was found in. She asks on the one after it)
  }
  /** talk.js (step 1), for every put of a turn, when nothing else of hers goes before his words → {id, note} or null. The same line for every put of the turn */
  function asking(u) {
    const p = S.reply && S.reply.u === u ? S.reply : null, d = p ? p.due : S.due;   // (p: it went with this turn's put before, and he went on: put again, it goes again)
    if (!fresh(d) || d.u === u || rests() || !S.v || S.v[d.id] || S.les || S.tricks || S.pend) return null;
    const f = front(); if (now() - f.at > 3000 || f.strange || f.ids.length !== 1 || f.ids[0] !== d.id || f.top < FACE || !named(d.id)) return null;   // (the same one, alone in front of her NOW)
    return { id: d.id, note: d.note || (d.note = say(kidOf(d.id) ? "askKid" : "askBig", d.id)) };
  }
  /** talk.js: his final words are in and she answers the put that carried the line: now it is said. Once a day for each one, once a talk; what he says next is his answer */
  function offered(id, u) {
    if (S.reply && S.reply.u === u) { S.reply.at = now(); return; } const m = S.asks, d = S.due && S.due.id === id ? S.due : null; for (const k in m) if (!byId(k)) delete m[k];
    S.reply = { id, at: now(), talk: S.talk, u, was: m[id] || 0, due: d, note: d ? d.note : "" }; m[id] = Date.now(); S.offd = 1; S.due = null; mark("vox-ask");
  }
  /** … he went on, and what she answers now doesn't carry it (an order came after all): it was never heard, so nothing of it stays */
  function unsaid(u) { const p = S.reply; if (!p || p.u !== u) return; if (p.was) S.asks[p.id] = p.was; else delete S.asks[p.id]; S.offd = 0; S.reply = null; S.due = p.due; mark("vox-unask"); }
  /** she has asked, and his answer hasn't come yet (three quarters of a minute; u: not the turn she asked in) */
  function awaits(u) { const p = S.reply; if (p && (p.talk !== S.talk || now() - p.at > REPLY)) S.reply = null; return !!S.reply && S.reply.u !== u; }
  const free = () => { for (const x of S.turns) if (x.hold) { x.hold = false; learn(x); } };   // (what waited for it goes home now, as a lesson's turn or as any other)
  /** talk.js (step 2), his final words after her asking. no: an order, a game, a goodbye, a question of his, «لا», something that hurts. → what teach() says: the lesson has begun with this very
   *  turn; or "": dropped, not a word about it, and he is answered as always */
  function reply(u, no) {
    const p = S.reply, r = of(u); if (!p || p.u === u) return ""; S.reply = null; const a = r && r.ans;
    if (r && !a && !no && !rests()) { if (p.was) S.asks[p.id] = p.was; else delete S.asks[p.id]; free(); mark("vox-slow"); return ""; }   // (the second review, Dec 25: the house is slow with its word on his answer: no lesson by a voice that nobody judged. The day's stamp goes back; not again in this talk)
    const s = r && !no && !rests() && !S.les && S.v && !S.v[p.id] && !r.far && !r.over && !r.tv ? speaker(r) : null;
    if (!s || s.id !== p.id || s.by !== "alone" || s.top < FACE || (a && (a.o || []).some((x) => x[1] >= HALF && named(x[0]))) || (!kidOf(p.id) && (r.n2 || 0) < 3)) { free(); return ""; }   // (the same lone face, and the house doesn't say it is somebody else's voice. A child's «ماشي» begins it too, as a short answer)
    begins(r, p.id); Object.assign(S.les, { own: true, shy: 0 }); r.ask = true; free(); return teach(u);
  }
  /** talk.js: what he said hurts (pals.js calm): he is asked for nothing in this talk */
  function spare() { S.offd = 1; S.due = null; if (S.reply) { S.reply = null; free(); } }
  /** talk.js: her answer to the put that carried the line never said it (her Google voice answered him and left it out: the second review, Dec 25: the mother's next sentence began a lesson
   *  nobody had announced). It was never heard: the day's stamp goes back, and what he says now is no answer to it. She tries once more in this talk, not a third time */
  function unheard() { const p = S.reply; if (!p) return; const again = ++S.miss < 2; if (again) { if (p.was) S.asks[p.id] = p.was; else delete S.asks[p.id]; } S.reply = null; S.offd = again ? 0 : 1; S.due = again ? p.due : null; free(); mark("vox-unheard"); }   // (the third review: the day's stamp goes back for the one retry only. Twice unheard = asked for today: when it is her wording that the rule misses, she said it twice and must not say it in every talk)
  /** talk.js, for every put (busy(): it is an order, a game, a word-for-word answer: then later): a lesson she asked for ended without his voice → the word for her voice's knowledge, once */
  function owed(busy) { const o = S.owe; if (!o) return ""; if (o.talk !== S.talk) { S.owe = null; return ""; } if (busy && busy()) return ""; S.owe = null; return (S.v || {})[o.id] || !named(o.id) ? "" : say("unlearnt", o.id); }
  /** faces.js: is a voice being asked for or learnt now? Then her eyes compare the face in front with its name every second and a half, not every five */
  const keen = () => !!(lesson() || (S.reply && S.reply.talk === S.talk && now() - S.reply.at <= REPLY) || fresh(S.due));

  /** who talks, for her to know and not to say: once for each one, when the voice is sure and her eyes don't show it. (This turn's voice isn't here yet: whose the sentence before it was) */
  function note(u) {
    let r = of(u), late = false; if (!r || !r.ans) { const i = r ? S.turns.indexOf(r) : S.turns.length, w = i > 0 && S.turns[i - 1]; if (w && w.ans && w.u !== u && now() - w.till < 60000) { r = w; late = true; } }
    const a = r && r.ans, e = front(), k0 = a && a.is === "sure" ? null : r && r.ans ? speaker(r, true) : null, kind = !!(k0 && k0.by === "kind"), id = a && a.is === "sure" ? a.j[0][0] : kind ? k0.id : "";
    if (!id) {   // two of them and more stand there and nobody can tell who speaks: then she calls none of them by name (Dec 24, 21:22: she called their father by his little girl's pet name; the names of all who stand there are in her setup, and Google takes one)
      const x = "?" + e.ids.slice().sort().join(); if (e.ids.length < 2 || e.strange || S.told === x || S.tells >= 8) return ""; S.told = x; S.tells++;
      return "(من عينيك، معلومة بس مش كلام تقوليه: قدامك " + several(e.ids) + "، ومش باين مين فيهم اللي بيكلمك. ماتناديش واحد منهم لوحده باسمه ولا باسم دلعه غير لما يقول هو مين)";
    }
    if (id === S.told) return ""; const p = byId(id); if (!p) return "";
    if (e.ids.length === 1 && e.ids[0] === id && !e.strange) { S.told = id; return ""; } if (++S.tells > 8) return ""; S.told = id;
    const g = sexOf(id), k = kidOf(id), nick = nickOf(id); let more = []; try { more = (W.Mind && W.Mind.about ? W.Mind.about(p, nameOf(id)) : []) || []; } catch (x) {}
    return "(من ودانك، معلومة بس مش كلام تقوليه: " + (late ? "اللي قال الجملة اللي قبل دي " : "اللي بيكلمك دلوقتي ") + nameOf(id) + (k ? (g === 1 ? "، بنت من ولاد البيت" : g === 0 ? "، ولد من ولاد البيت" : "، من ولاد البيت") : "") + "، إنتي " + (kind ? (g === 1 ? "شايفاها قدامك وسامعاها" : "شايفاه قدامك وسامعاه") : g === 1 ? "عارفاها من صوتها" : "عارفاه من صوته") + (nick ? "، واسم الدلع: " + nick : "") + (more.length ? ". " + more.slice(0, 4).join(". ") : "") + ")";
  }

  /** heartbeat `vox`: turns heard . sure . maybe . tricks caught . «أنا مين؟» . told by her eyes . voices she knows . ms there and back (middle), or why not */
  function hb() { const n = counts(), l = S.ms.slice().sort((a, b) => a - b); return [n.heard, n.sure, n.maybe, n.trick, n.who, n.eyes, S.known, rests() ? S.why || "no" : l.length ? l[l.length >> 1] : "-"].join(".").slice(0, 24); }
  /** his.js (build 141): whose voice this turn is ({id}), or a child's nobody can name ({kid: true}); {} = not known */
  function whose(u) {
    const r = u ? of(u) : S.turns[S.turns.length - 1], a = r && r.ans; if (!r || !S.talk || (!u && now() - (r.till || 0) > 60000)) return {}; if (a && a.is === "sure") return { id: best(a.j)[0] };
    if (a && (a.sec || 0) >= .5 && nums(a).y >= KID) return { kid: true }; const k = a ? speaker(r) : null; return k ? { id: k.id } : {};
  }
  /** ... and is the house's word on it still on its way? */
  const pending = (u) => { const r = of(u); return !!(r && !r.ans && !rests() && (S.busy === r || S.q.includes(r))); };
  const V = W.FaridaVoices = { S, whose, pending, LINES, ASKS, TELL, post: null, mark: null, call: null, begin, turn, wait, then, words, asked, line, lesson, teach, may, offer, asking, offered, unsaid, unheard, owed, keen, awaits, reply, spare, REPEAT, speaker, near, kindOf, endLesson: quit, note, said, heard, look, of, alone, hb, resolve: (w, i) => at(w, i, names()), off: () => rests() };
  /** what is true of the voices, for her whole talk (build 100: whatever he says of voices that asked() doesn't take, she must not promise or claim) */
  V.fact = () => {
    if (rests() || !S.v) return "مش قادرة تميزي الأصوات دلوقتي: ماتقوليش لحد إنك عارفاه من صوته، ولا إنك حفظتي صوته أو بتتعلميه"; const l = Object.keys(S.v).filter((i) => S.v[i] && named(i));   // (Dec 24, 23:37: «بقيت أميز الأصوات أكتر من الأول»، «أنا بتعلم طول الوقت»: Google's own words, with one voice known. Now it always has what is true)
    return (l.length ? "حافظة صوت " + several(l) + " بس، وأي حد تاني لسه مش حافظة صوته" : "لسه مش حافظة صوت أي حد، ومابتعرفيش حد من صوته") + "؛ عشان تحفظي صوت حد لازم يقف قدامك لوحده ويقول «احفظي صوتي»، أو تطلبيه إنتي منه لما معلومة من عينيكي تقولك كده، ومابتحفظيش صوت بأي طريقة تانية: ماتقوليش لحد إنك حفظتي صوته أو إنك بتتعلمي الأصوات من نفسك";
  };
  /** whose voices the house knows, from her settings (every 20 s): {id: sentences}. What a turn's own answer said within the last minute stays */
  V.have = (v) => { if (v && typeof v === "object" && !Array.isArray(v) && (!S.v || now() - S.vAt > 60000)) { S.v = v; S.known = Object.keys(v).length; } };
  try { if (W.FaridaPlug && W.FaridaPlug.context) W.FaridaPlug.context("voices", () => V.fact(), 70); } catch (e) {}
  if (typeof document !== "undefined") setInterval(() => { try { look(); } catch (e) {} }, 500);
})(typeof window !== "undefined" ? window : globalThis);
