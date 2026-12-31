// Reading with a small child (build 103; its first draft, of Dec 24, never went out). He said, Dec 24: «العبي مع … العبا تعليميه تناسب KG2 … و هيا تنطقها وتتعرف عليها لوحدها / و الارقام برضو», «وخلي في كمان
// حروف انجليزي فقط من غير كلمات / … ١٠ اسئله ٥ عربي و ٥ انجليزي تاخد نجمه», and Dec 25, 8:50: «… اخدت الحروف العربيه كلها / و كلمات بسيطه من ٣ حروف زي ملح . اب . ام . اخت . باب . نمل / و اخدت
// الحروف الانجليزي كلها بس من غير كلمات / و اخدت الارقام لحد ٢٠ / عايزك تطوري لعبه تلعبيها معاها علي الشاشه و تساليها و تستني منها اجابه / ولما تجاوب صح ١٠ اسئله متنوعه تديها نجمه / و لو
// جاوبت سؤال واحد غلط تعيد م الاول ال ١٠ اسئله / و الاسئله اللي تجاوبها صح تبقي فاخر ال Q و متتعادش قريب / و تعيدي ليها الحجات اللي بتغلط فيها باستمرار عشان تتعلم / و اهم حاجه متديهاش
// hints عشان متخربش من الحفظ و تحاول تعرف الاجابه . و كل سؤال يبقي ليه وقت اقصي ٦٠ ث … / و تبقي مطلعالها دايره ساعه كده بتنقص فالوقت … / … مع التفاعل معاها بعنيكي و بحركات و اصوات لما
// تحل صح او غلط». And Dec 26 (build 120): «الارقام تبقي كده مثلا 16 مش ١٦ / الاسئله تبقي 20 سؤال مش 10 / الاسئله اللي بتجاوب عليها صح ماتجيش تاني قريب / الاسئله اللي بتغلط فيها تتعاد عشان
// تحفظها / كلمات العربي اللي بتتسال فيها تبقي من غير تشكيل و متتكررش».
//   the cards        from the first day: the 28 Arabic letters, the 26 English ones (capitals; never an English word), the numbers 1-20 and the words of two or three letters. Longer words wait
//                    in the book till she has read every short one right; the small English letters till she knows the capitals. Her own name is one of the words: the first of her first round
//   the queue        one of each kind for each child (by the child's number, never a name), kept on this tablet. A question is the head of its kind's queue. Right: it goes to the tail,
//                    and waits there on every queue, the one of a face she doesn't know too (lately): more than half of its kind comes before it. No word again before every word was asked.
//                    Wrong, or the time ran out: she owes it three right answers running: it is first in line, comes back among the first questions of the round that begins (plan: what is
//                    owed comes as early as the order allows), and stays near the
//                    head (third in line) till they are paid
//   the star round   twenty questions: ten Arabic (words, letters and numbers, three or four of each) and ten English letters, mixed. All twenty right = the star, on the stars board too (board.js .earn).
//                    ONE mistake = the star flies off, she says it isn't that one, shows and says the right one, twice (build 133), then that the star flew, and twenty others begin with the missed one second or third, and once more in their second half. Practice of one kind («أرقام بس»): no star
//   no hints         while a question waits nothing helps: no picture, nothing to count, no first sound, no «قولي ورايا», no second ask that gives more. The picture and the thing's own sound
//                    come after the answer. Every English letter is asked with the same words. «فين حرف …؟» (three cards, the finger) is a question of its own, on a card she wasn't shown
//                    just before, beside two that look like it: on the star only when her ears are no use (her pen is down, the room is loud, she wasn't heard twice running)
//   the time         a minute for each question (LIMIT), from the moment her asking is over: scene().clock, and read/view.js draws it. In it she may try again when she wasn't heard well, and
//                    hears one «مستنياكي يا بطلة» at half of it, or when she says she doesn't know (she is to try). A clear wrong answer ends the question at once. The time ran out =
//                    a mistake; only on words of hers that nobody heard well in its last quarter = none: the card goes back (third in line) and another one is asked, by the finger when
//                    it happens twice running. A talk of something else stops her clock, and it goes on from where it stood
//   a mistake        is only: another card's own name said alone and clearly, a finger on the wrong card, «مش عارفة» said twice, the clock. What an ear can't tell apart at all (SAME), a word
//                    inside a sentence, a noise, a grown-up's order for the house: never. One an ear MAY take for this card's own (MIXED: the pen wrote a true «خ» as «ق»): asked once more;
//                    heard so twice, nobody can know: no mistake, nothing told, the card is put back and comes again for her FINGER (so does any card her pen couldn't judge)
//   an answer        is the card's name said as one: alone, in the words an answer is given in («ده حرف الباء»), said again, or as the last of several of its kind («تاء.. لأ، باء»). The same name in
//                    a sentence about something else («بابا في الشغل» on ف, «اقفل الباب», «الساعة خمسة», «يا ماما!», «ماما استني») is none: a house talks all day, and its words are no reading of a card
//   under a board    a new star or X from his phone comes up over the game too (board.js, build 102): the game stands still under it (games.js tick, held below), a question's minute too
//   her face         a right answer: one of her happy moves with the game's sounds; a wrong one or the clock: an «oops» move and the soft sound; never the same move twice running; the star: confetti
// The judge, the queue and the plan are pure (read_test.js); the card is read/view.js, the things read/book.js (tools/read/make.py), her sentences are kept ones (kept.js: said at once) and her
// voice from Google says what is missing among them, whatever has the child's name in it, and all of it when her pen is down (then every question is for the finger). One of games.js's games.
(function (W) {
  "use strict";
  const X = W.FaridaGames, B = W.FaridaReadBook; if (!X || !X.kit || !B) return;
  const K = X.kit, flat = X.flat, KEY = "faridaRead", DAY = 86400000, TEN = 20, HALF = 10, LIVE = 15000;   // (TEN: how many questions a round has: ten till build 119; he said, Dec 26: «الاسئله تبقي 20 سؤال مش 10»)
  /** his numbers (Dec 25). LIMIT: a question waits a minute at the most. TRY: the end of it, in which words nobody heard well still save her. OWED: what was missed must be right three times running. BACK: where it waits meanwhile (third in line). WON: so long for the board's word */
  const LIMIT = 60000, GRACE = 4000, TRY = 15000, OWED = 3, BACK = 2, AWAY = 8, LATER = 9, WON = 23000, BOARD = 3600;   // (BOARD: board.js shows a new star's board 2.5 s after the house said yes: so long it may still come up)
  const now = () => (X.now ? X.now() : Date.now()), oops = (e) => { try { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("reading", e); } catch (x) {} };

  // ---- the things: w = a word (lv 1 = two or three letters), l = an Arabic letter, n = a number, e = an English letter (capitals first, the small ones when she knows those)
  const I = {}, L = { w: [], l: [], n: [], e: [] }, put = (k, x) => { x.k = k; I[x.id] = x; L[k].push(x.id); };
  B.words.forEach(([id, w, t, lv, said, pic]) => put("w", { id: "w-" + id, t: w, w: flat(w).trim(), lv, kept: "w-" + id, seek: "fw-" + id, say: "دي كلمة " + said + "!", find: "فين كلمة " + said + "؟", pic }));
  B.letters.forEach(([id, t, the, name, of, pic]) => put("l", { id: "l-" + id, t, w: flat(t).trim(), c: id, kept: "l-" + id, seek: "fl-" + id, like: "lz-" + id, say: "ده حرف " + the + "!", find: "فين حرف " + the + "؟", of: name + "، زي " + of + "!", pic }));
  B.numbers.forEach((w, i) => put("n", { id: "n-" + (i + 1), t: String(i + 1), n: i + 1, kept: "n-" + (i + 1), seek: "fn-" + (i + 1), say: "ده رقم " + w + "!", find: "فين رقم " + w + "؟" }));
  for (const small of [0, 1]) B.english.forEach((c) => put("e", { id: (small ? "s-" : "e-") + c.toLowerCase(), t: small ? c.toLowerCase() : c, c: c.toLowerCase(), small, kept: "e-" + c.toLowerCase(), seek: "fe-" + c.toLowerCase(), say: "ده حرف الـ " + c + "!", find: "فين حرف الـ " + c + "؟" }));
  const ME = "me", english = (id) => /^[es]-/.test(id), kindOf = (id) => (id === ME ? "w" : I[id].k);

  // ---- the judge: what did the child say, and is it that? Her pen (Google's, set to Egyptian) writes a letter said alone in many ways: these are the ones it really wrote (farida/tests/bench/, r101…)
  const NAMES = {
    alef: "الف|الالف|اليف|ا|اه|اا|1000|١٠٠٠|~a", beh: "باء|با|ب|بب|باا|~به|~بيه|~بي|~بابا|~b", teh: "تاء|تا|ته|تيه|تي|ت|تاا|~t", theh: "ثاء|ثا|ثه|ثيه|ثي|ث", gim: "جيم|جم|ج|جييم|gym|جيمي|~جي|~g|~j", hah: "حاء|حا|حه|حيه|ح|حاا", khah: "خاء|خا|خه|خيه|خ", dal: "دال|دل|د|دا ل|~d", zal: "ذال|ذل|ذ|زال|~ظال|~ضال|~z",
    reh: "راء|را|ره|ريه|ر|راي|~r", zein: "زين|زاي|زا|ز|زيين|زاين|~زي|~زال|~زن|~z", sin: "سين|س|سيين|سن|~s|~c", shin: "شين|ش|شيين|شن", sad: "صاد|ص|صد", dad: "ضاد|ض|ضد", tah: "طاء|طا|طه|ط", zah: "ظاء|ظا|ظه|ظ", ain: "عين|ع|عيين|عاين", ghain: "غين|غ|غيين|غاين", feh: "فاء|فا|فه|فيه|في|ف|~f", qaf: "قاف|ق|قف|قا ف|~q", kaf: "كاف|ك|كف|كا ف|~كام|~كافي|~k",
    lam: "لام|ل|لم|لا م|~l", mim: "ميم|م|مم|مييم|~m", nun: "نون|ن|نوون|نو ن|~n|~noon", heh: "هاء|ها|هه|هيه|هي|ه|~h", waw: "واو|و|وا|وو|wow|واوو|~w|~o", yeh: "ياء|يا|يه|يي|ي|ييه|ييا|~y|~e",
  };
  const ENG = {
    a: "a|ay|hey|اي|ايه|ا|ايي|اييه|يي", b: "b|bee|be|بي|بيي|به|بيه|باي", c: "c|see|sea|سي|سيي|سه|~س", d: "d|dee|دي|ديي|ديه|~ده|~د", e: "e|اي|ايي|يي|~ي|~ie", f: "f|اف|افف|ايف|~ف", g: "g|gee|جي|جيي|جيه|دجي|~ج", h: "h|اتش|ايتش|اتشي|هتش|ايش|اتس|hatch|عطش|~ه", i: "i|eye|اي|اااي|ايي|عاي|ا اي|hi|هاي", j: "j|jay|جي|جيه|جاي|جيي|دجيه|دجاي|~ج", k: "k|kay|كي|كيه|كيي|كاي|okay|~ك",
    l: "l|ال|ايل|الل|اال|~ل", m: "m|ام|ايم|اام|~م|~اممم|~امم", n: "n|ان|اين|انن|اان|end|~ن", o: "o|oh|0|او|اوو|اوه|اووه|ووو|هو", p: "p|pee|بي|بيي|به|بيه|باي", q: "q|queue|cue|كيو|كيوو|قيو|كيوي", r: "r|are|ار|ارر|اار|عار|~ر", s: "s|اس|ايس|اسس|ااس|~س", t: "t|tea|تي|تيي|تيه|طي|~ته|~ت", u: "u|you|يو|يوو|يوه", v: "v|vee|في|فيي|ڤي|فيه",
    w: "w|دبليو|دابليو|دبل يو|دابل يو|دابليوو|دبيليو|double u|double you|دبلي", x: "x|ex|اكس|ايكس|اكسس|اكث|اقس|~x", y: "y|why|واي|وااي|وايي|وى", z: "z|zed|zee|زد|زيد|زيي|زت|زاد|~زي|~ز",
  };
  // SAME: an ear (or a child of five) doesn't tell these two names apart: said for each other they are right.   MIXED: they sound alike, or the pen took one for the other: asked again, never a mistake
  const SAME = { l: ["teh tah", "hah heh", "qaf kaf"], e: ["b p"] };
  // (the families of names that end or begin alike: a small high voice's «إف» was written «ار», its «خ» «ق»)
  const MIXED = { l: ["beh teh theh hah khah reh tah zah feh heh yeh", "sin shin zein ain ghain nun", "sin shin sad theh zal zein", "sad dad dal zal zah zein", "qaf kaf alef feh khah ghain", "lam mim nun gim", "ain ghain alef", "gim hah khah", "kaf lam", "waw beh"], e: ["a e i y", "a h j k", "g j", "b c d e g p t v z", "c z s x", "f l m n r s x", "f v", "h x s", "q k u w", "o u w", "o l", "i r y"] };
  const pairs = (l) => { const o = {}; l.forEach((g) => { const a = g.split(" "); a.forEach((x) => a.forEach((y) => { if (x !== y) o[x + " " + y] = 1; })); }); return o; }, SAMEP = { l: pairs(SAME.l), e: pairs(SAME.e) }, MIXP = { l: pairs(MIXED.l), e: pairs(MIXED.e) };
  // LOOK: what looks alike on a card (one body with other dots, a mirror): these stand beside the one the finger is asked for. HEAR: names a small speaker doesn't keep apart: never beside each other
  const LOOK = { l: pairs(["beh teh theh nun", "beh yeh", "gim hah khah", "dal zal reh zein", "reh waw", "sin shin sad dad", "tah zah", "ain ghain", "feh qaf", "kaf lam alef", "mim heh"]), e: pairs(["b d p r", "c g o q", "e f", "i l t j", "m n w", "u v y", "k x", "s z", "a h"]), s: pairs(["b d p q", "c e o a", "i l j t f", "m n u h r", "v w y", "k x", "s z", "g q y"]) };
  const HEAR = pairs(["teh theh tah", "theh sin sad", "zal zein zah", "dal dad", "hah heh", "qaf kaf"]), LOOKN = { 1: [7], 7: [1], 6: [9, 8], 9: [6], 3: [8], 8: [3, 6], 2: [5], 5: [2], 10: [1], 11: [17], 17: [11], 12: [15], 15: [12], 13: [18], 18: [13], 16: [19], 19: [16], 20: [2] };
  const table = (o, weak) => { const m = {}; for (const id in o) for (const f of o[id].split("|")) { if (f[0] === "~" && !weak) continue; const k = flat(f.replace("~", "")).trim(); (m[k] = m[k] || []).push(id); } return m; }, NAMED = { l: table(NAMES), e: table(ENG) }, WEAK = { l: table(NAMES, 1), e: table(ENG, 1) };   // («~كام»: enough on its own card, no proof of it on another)
  // PROPER: the one way of saying a letter that surely is that letter and nothing else: its name at school, or the letter itself as the pen writes it. Only these, said alone, are another card's answer
  // (the reviewer's point 1: «قف», «طه», «في», «دي», «كف» are words of every day that the pen also wrote for a letter: on another card they are asked again, never a mistake; «واو» is also «wow!»)
  const SURE = { b: "بي", c: "سي", g: "جي", h: "اتش|ايتش", j: "جيه|جاي", k: "كي|كيه", p: "بي", q: "كيو", r: "ار", s: "اس", t: "تي", u: "يو", w: "دبليو|دابليو", x: "اكس|ايكس", y: "واي", z: "زد|زيد" };
  const PROPER = { l: {}, e: {} }; for (const id in NAMES) PROPER.l[id] = id === "waw" ? [] : [flat(NAMES[id].split("|")[0]).trim(), I["l-" + id].w].concat(id === "zein" ? ["زاي"] : []); for (const c in ENG) PROPER.e[c] = [c].concat(SURE[c] ? SURE[c].split("|") : []);
  const FORMS = {   // a word's other ways
    "w-kora": "كوره|كره|كوورا|كورا", "w-lamoun": "ليمون|لمون|ليمونه|لمونه", "w-yad": "يد|ايد|اليد|الايد|يده|يدد", "w-rozz": "رز|ارز|روز|الرز", "w-ward": "ورد|ورده|ورده|وردي", "w-moz": "موز|موزه|موس|mozz", "w-samak": "سمك|سمكه", "w-enab": "عنب|عنبه|عناب", "w-bent": "بنت|بنوته|البنت|بند|بنتي", "w-walad": "ولد|واد|الولد|ولاد", "w-arabeya": "عربيه|عربيات|سياره|عربي", "w-tayara": "طياره|طائره|طيار", "w-otta": "قطه|بسه|اطه|عطه|قطتي",
    "w-shagara": "شجره|شجر|سجره", "w-negma": "نجمه|نجم|نجمتي", "w-gazar": "جزر|جزره", "w-toffaha": "تفاحه|تفاح|تفاحتي", "w-beida": "بيضه|بيض", "w-gebna": "جبنه|جبن", "w-asfour": "عصفور|عصفوره|عسفور|عصافير", "w-alb": "قلب|الب|قلبي|القلب", "w-alam": "قلم|الم|القلم|قلمي|علم", "w-amar": "قمر|امر|القمر|عمر", "w-erd": "قرد|ارد|القرد|كرد|أرض", "w-dobb": "دب|دوب|الدب|دبه|دوبه", "w-beit": "بيت|البيت|بيتي", "w-dik": "ديك|الديك|دي كه", "w-tag": "تاج|التاج|داج|تاك",
    "w-hout": "حوت|الحوت|هوت|حود", "w-ein": "عين|العين|عيني|عينين|eye|i", "w-nar": "نار|النار", "w-bab": "باب|الباب|بااب", "w-fil": "فيل|الفيل|فييل|فيلم|في ل|فيلل", "w-saa": "ساعه|الساعه|صاعه", "w-serir": "سرير|السرير|سلير", "w-korsi": "كرسي|الكرسي|كلسي", "w-baara": "بقره|بقر|بأره|باره|بعره", "w-battikh": "بطيخ|بطيخه|البطيخ", "w-asad": "اسد|الاسد|أسد", "w-kalb": "كلب|كلبه|الكلب|كالب", "w-laban": "لبن|اللبن|لبان", "w-bahr": "بحر|البحر|بهر", "w-matar": "مطر|مطره|المطر|متر", "w-garas": "جرس|الجرس|جرص", "w-eish": "عيش|العيش|ايش",
    "w-namla": "نمله|النمله", "w-nahla": "نحله|نحل|النحله", "w-batta": "بطه|بط|البطه|باته", "w-baba": "بابا|بابي|باب ا", "w-mama": "ماما|مامي|مام ا|مامه", "w-shams": "شمس|الشمس|سمس", "w-gamal": "جمل|الجمل|جميل",
    "w-malh": "ملح|الملح", "w-ab": "اب|الاب", "w-omm": "ام|الام|امم", "w-okht": "اخت|الاخت|اختي", "w-naml": "نمل|النمل",
  };
  const FILL = /^(?:يا|فريده|فريد|ده|دا|دي|هي|هو|هيا|اه|اها|ايوه|ايوا|يعني|طب|طيب|بس|كلمه|الكلمه|حرف|الحرف|رقم|الرقم|مكتوب|مكتوبه|اسمه|اسمها|بقي|انا|عارفه|عارف|عارفاه|كده|اهو|اهي|اهه|ام+|م+|ه+م+|خلاص|صح|انجليزي|بالانجليزي|الانجليزي|عربي|بالعربي|بتاع|بتاعت|الـ|ال|زي|و|هنا|دلوقتي|تبقي|يبقي|عايز|عايزه|اقول|بقول|قلت|قولت|كمان|هيه|هييه|ياي|استني|استنوا|اصبري)$/;
  // PLAIN: the words an answer is given in («ده حرف الميم», «رقم خمسة»). Anything else beside it («عايزة خمسة», «الساعة تمانية», «هاتي اتنين») and it is a sentence about something, never a clear answer
  const PLAIN = /^(?:يا|فريده|فريد|ده|دا|دي|هي|هو|اه|ايوه|ايوا|يعني|طب|طيب|كلمه|الكلمه|حرف|الحرف|رقم|الرقم|مكتوب|مكتوبه|اسمه|اسمها|انجليزي|بالانجليزي|الانجليزي|عربي|بالعربي|الـ|ال)$/;
  const LOST = / (?:مش (?:عارف\S*|فاكر\S*|فاهم\S*)|معرفش|ماعرفش|ما اعرفش|معرفوش|ماعرفوش|معرفهوش|معرفهاش|ناسي\S*|نسيت\S*|نسيتها|نسيته|قوليلي انتي|قولي انتي|قوليها انتي|قوليه انتي|ساعديني|ساعدينا|صعب|صعبه|صعبه اوي|غلبتيني) /;
  // she hums while she thinks («اممم»), sighs, laughs: no answer.   SMALL: a letter's name that is also a little word of every day: alone it is never a sure other answer
  const HUM = /^(?:ا?م{2,}|ه+م+|اه+|ا{2,}|هه+|اهه+|اوف+)$/, SMALL = /^(?:با|تا|ثا|خا|را|طا|ظا|فا|ا|اه|اي|ايي|ايه|اييه|يي|يه|ييه|ي|يا|هي|هيه|ها|هه|ه|هو|او|اوو|اوه|اووه|و|وا|وو|ووو|لا|ال|ان|انن|اان|ام|في|فيه|فيي|ف|ده|دي|ديه|به|ب|ته|ت|م|ن|ل|ر|ع|ح|حا|حه|خه|ره|هاي|باي|hi|hey|you|oh|are|end|be|i|a|see|why|okay|1000)$/;
  const AGAIN = / (?:(?:ده|دي|دا) ايه|ايه (?:ده|دي|دا)|عيدي|قولي تاني|قوليها تاني|مسمعتش|ماسمعتش|مش سامع\S*|بتقولي ايه|اعمل ايه|نعمل ايه) |^ (?:(?:يا|فريده) )*(?:نعم|ها) $/;
  // her own question said back to her («ده حرف إيه؟», «إيه ده؟»): on the card of the A, the E or the I its «إيه» sounds like the answer, and is none (the reviewer's point 4)
  const ASKS = / (?:ده|دي|دا|حرف|الحرف|اسمه|اسمها|رقم|كلمه) (?:\S+ )?ايه | ايه (?:ده|دي|دا|هو|هي|الحرف|اسمه|اسمها) | يعني ايه | (?:هو|هي) ايه | ايه يا /;
  const baby = (w) => w.replace(/^(?:ال)(?=\S{2})/, "").replace(/[شصث]/g, "س").replace(/[رغ]/g, "ل").replace(/[قكءعا]/g, "ا").replace(/[ذظضز]/g, "د").replace(/ط/g, "ت").replace(/[حخ]/g, "ه").replace(/(.)\1+/g, "$1");
  function off(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; let r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const s = [i]; for (let k = 1; k <= b.length; k++) s[k] = Math.min(r[k] + 1, s[k - 1] + 1, r[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); r = s; } return r[b.length]; }
  const formsOf = (id) => (FORMS[id] ? FORMS[id].split("|").map((x) => flat(x).trim()) : [I[id].w, "ال" + I[id].w]);
  // WORDS: every way of every word → its card.   MAIN: the word as it is written on the card → its card: only that one, said alone, is another card's answer (the reviewer's point 2)
  const WORDS = {}, MAIN = {}; L.w.forEach((id) => { MAIN[I[id].w] = id; formsOf(id).forEach((f) => { if (!WORDS[f] || I[id].w === f) WORDS[f] = id; }); });
  const HOME = /^(?:ماما|بابا|بنت|ولد|بيت|باب|نار|يد|ايد|عين|نجمه|ساعه)$/;   // said all day in a house with children (and in this very game): heard alone they are no answer to another card
  // NOT: other words of every day one small step from a card's word («أخ» from «أخت», «نمر» from «نمل», «بلح» from «ملح», «فين» from «فيل»): never taken for it. Said alone: asked again, and a
  // mistake when it is said twice (the review of build 103: a child who guessed a word from its first letters had read it «right»). What a small child's tongue makes of the card's own word
  // («أمل» of «قمر», «كُلة» of «كرة») is not in it
  const NOT = {}; Object.entries({ malh: "بلح|ملك|مالح|فلح|صلح", ab: "كب|قب|العب|لعب|عب", omm: "كم|قم|كام", okht: "اخ|اخد|احد|اخر|انتي|انت", bab: "ناب|تاب|بات|بان|باع|جاب|ساب|شاب|غاب|باس|بال|بار", naml: "نمر|امل|عمل|نمت|حمل|كمل|نزل", fil: "فين|ليل|نيل|ميل|فول|قيل|كيل|ديل|خيل",
    beit: "بيض|بين|بيع|زيت|ميت|بات|ليت|بيك", dik: "ديب|ديل|دين|ليك|بيك", moz: "لوز|جوز|موت|موج|فوز|كوز|مول", tag: "حاج|تاب|تاجر|راج|هاج|تاه", nar: "نام|ناس|جار|فار|دار|حار|نور|بار|طار|غار|ناي", hout: "صوت|توت|موت|قوت|بوت|حوش|فوت|حول",
    ein: "مين|فين|تين|زين|دين|لين|عيد|سين|شين|عيل|عيب", shams: "خمس|همس|لمس|امس|شمع", amar: "اكل|حمل|كمل|شمل|اهل|تمر|سمر|نمر", samak: "شمع|سلك|سمن|سمر", kalb: "طلب|جلب|حلب|غلب|كلم|كله", asad: "اسم|جسد|حسد|اسف|اسر", batta: "بطل|بطن",
    otta: "حته|شطه|نطه|خطه|قطر|قطن", ward: "برد|فرد|ورق|ورا|وعد", bent: "انت|انتي|كنت|بنك|بنات|بنا", walad: "بلد|وعد|جلد|ولع|والد", gamal: "جبل|حمل|امل|عمل|جمع|رمل|كمل|شمل|جمر", erd: "برد|فرد|عرض|قرض|قرش|قرن|قرا", alb: "طلب|حلب|غلب|قلت|قلع",
    alam: "حلم|كلم|ظلم|سلم|فلم|الف", enab: "كنب|جنب|ذنب|عند|عنف", laban: "لبس|ابن|لبه|لحن|لون", gazar: "جزم|جسر|جزء|حذر", bahr: "نهر|شهر|سحر|ظهر|بحث|مهر", matar: "مثل|قطر|مطار|مطب|خطر|عطر|سطر|متي", garas: "درس|حرس|فرس|جرح|جري|ترس",
    eish: "كيس|ريش|جيش|عيد|ليس|عيب|عيل", kora: "بكره|صوره|سوره|ثوره" }).forEach(([id, l]) => { NOT["w-" + id] = l.split("|").map((x) => flat(x).trim()); });
  const NUM = ["", "واحد|واحده|وحده|وحد|one|1", "اتنين|اثنين|اتنيين|تنين|اثنان|اتنان|two|2", "تلاته|ثلاثه|تلات|تلاتا|ثلاث|three|3", "اربعه|اربع|اربعا|four|4", "خمسه|خمس|خمسا|five|5", "سته|ست|ستا|six|6", "سبعه|سبع|سبعا|seven|7", "تمانيه|ثمانيه|تمنيه|تمانيا|تمن|تماني|ثمان|ثماني|eight|8", "تسعه|تسع|تسعا|nine|9", "عشره|عشر|عشرا|ten|10",
    "حداشر|احداشر|حضاشر|حداشره|احدي عشر|eleven|11", "اتناشر|اطناشر|اثناشر|اتناشره|اثني عشر|twelve|12", "تلتاشر|تلاتاشر|تلطاشر|ثلاثتاشر|تلتطاشر|تلاتاشره|thirteen|13", "اربعتاشر|اربعطاشر|اربتاشر|fourteen|14", "خمستاشر|خمسطاشر|خمساشر|fifteen|15", "ستاشر|سطاشر|سته عشر|sixteen|16", "سبعتاشر|سبعطاشر|سباعتاشر|seventeen|17", "تمنتاشر|تمانتاشر|تمنطاشر|تمنتاشره|eighteen|18", "تسعتاشر|تسعطاشر|nineteen|19", "عشرين|عشرون|العشرين|twenty|20"].map((x) => x.split("|"));
  // the number's English name is right too (she has them at school), also as the pen writes it in Arabic letters: enough on its own card, no proof of it on another
  const NUMEN = {}; ["", "ون|وان", "تو|توو", "ثري|سري|تري", "فور", "فايف", "سيكس|سكس", "سفن|سيفن", "ايت", "ناين", "تن", "اليفن|ايليفن|الفن", "تويلف|تولف", "ثيرتين|سيرتين|ثرتين", "فورتين", "فيفتين", "سيكستين|سكستين", "سفنتين|سيفنتين", "ايتين", "ناينتين", "توينتي|تونتي|توانتي"].forEach((x, i) => { if (x) x.split("|").forEach((f) => { NUMEN[f] = i; }); });
  const numOf = (w) => { w = w.replace(/[٠-٩]/g, (c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c)); for (let i = 1; i < NUM.length; i++) if (NUM[i].includes(w) || NUM[i].includes(w.replace(/^ال/, ""))) return i; return 0; };
  const NEAR = { 7: [9, 17], 9: [7, 19], 6: [16], 16: [6, 17, 18], 17: [7, 16, 18, 19], 18: [8, 16, 17, 19], 19: [9, 17, 18], 8: [18], 11: [12, 1], 12: [11, 2], 13: [3, 14], 14: [4, 13, 15], 15: [5, 14], 1: [11], 2: [12], 3: [13], 4: [14], 5: [15], 10: [20], 20: [10] };
  // the numbers as the school books say them: «ثلاثة عشر», «أحد عشر», «اثنا عشر» are one number («تسعة، عشرة» of a child who counts are two)
  const TEEN = { احد: 11, احدي: 11, حدي: 11, اثنا: 12, اثني: 12, اتنا: 12, اتني: 12 }, teen = (m, a, b) => { const x = numOf(a), n = TEEN[a] || (x > 2 && x < 10 && !(b === "عشره" && /ه$/.test(a)) ? 10 + x : 0); return n ? " " + NUM[n][0] : m; };
  /** what is it, said by the child, to the card c = {id, name?}: {r: "right" | "clear" (surely another one: id) | "mixed" (another one, and an ear may be wrong: id; sure = it was that one's own name, alone) | "unsure" (a word, a noise: nobody knows) |
   *  "lost" | "again" | "think" | "talk" (it isn't an answer)}. whole = these are all the words (a letter's name is short: it is judged only then) */
  // (the review of build 103: a card's own name is a word of every day too: «في», «إيه», «دي», «باب», «ماما», «خمسة». It is the answer when it is said as one: alone, in the words an answer is given
  // in, said again, or beside others of its kind («تاء.. لأ، باء»). In a sentence about something else, «بابا في الشغل», «هو الفيل بياكل إيه», «اقفل الباب», «الساعة خمسة», it is none: one other word
  // beside it and nobody knows (asked again), two and it is a talk. «يا ماما!» calls somebody: no reading of the card either)
  // (the last review of build 103: «ماما استني», «بابا خلاص», «واحد كمان», «أنا وماما» were answers too.) The words an answer is given in are few: PLAIN, «عارفة», «أهو», «صح», «تبقى»,
  // «بقول», «سهلة», «طبعا», «أكيد», a hum, «لأ»; and whom she says it to, once it is said («خمسة يا ماما»). «مش» right before the card's own word says it is not that one, «يا» before it
  // calls somebody: nobody read the card. own = the card's own word was in it (so it is not her question said back to her)
  const SAYS = /^(?:عارفه|عارف|عارفاه|عارفاها|اهو|اهي|اهه|صح|تبقي|يبقي|اقول|بقول|قلت|قولت|سهل|سهله|طبعا|اكيد|يمكن|ميس|مس)$/, ANS = (y) => PLAIN.test(y) || SAYS.test(y) || HUM.test(y) || /^(?:لا|لاء|مش)$/.test(y);
  const beside = (more, own) => (own ? { r: more.length > 1 ? "talk" : "unsure", own: 1 } : { r: more.length > 1 ? "talk" : "unsure" });
  /** the words that make a sentence of an answer: all of them but the card's own (mine says which), the words an answer is given in, and whom she says it to after it. me1: on her name's card «أنا» is one of them */
  // («استني.. باب» buys her a moment and is her answer; «ماما استني», «بابا خلاص» call somebody: such words count only BEFORE the card's own)
  const STALL = /^(?:استني|استنوا|اصبري|اصبر|خلاص|بقي|هيا|اها|ياي|هيه|هييه|و)$/;
  function extra(all, mine, me1) { const at = all.findIndex((x) => mine(x)); return all.filter((x, i) => !mine(x) && !ANS(x) && !(at >= 0 && i < at && STALL.test(x)) && !(all[i - 1] === "يا" && at >= 0 && i > at) && !(x === "هنا" && /^مكتوبه?$/.test(all[i - 1] || "")) && !(x === "انا" && (me1 || SAYS.test(all[i + 1] || "")))); }
  const called = (all, mine) => all.some((x, i) => (x === "يا" || x === "مش") && mine(all[i + 1] || ""));
  /** what the pen puts beside a word or a number now and then: a letter alone, a letter's school name («لام زرافة», «ذال 17», «فاء يد»): no word of a sentence */
  const JUNK = {}; for (const id in NAMES) if (id !== "alef" && id !== "ain" && id !== "waw") JUNK[flat(NAMES[id].split("|")[0]).trim()] = 1; const junk = (y) => (/^[\u0621-\u064A]$/.test(y) && y !== "و") || JUNK[y] === 1;
  /** her own way of saying a word, or the pen's of writing it: the same word in a small child's mouth (baby) and as long (a longer word: a letter more or less), or a longer word one letter off as
   *  it is written. Never a letter's name, a number, a little word of every day: «با», «لأ», «مش», «إيه», «في», «ار», «باي», «ستة» were «right» on words of three letters, and «حلوة» on
   *  «خروف» (the last review of build 103) */
  const wordy = (x) => x.length > 1 && !(WEAK.l[x] || WEAK.e[x] || numOf(x) || NUMEN[x] !== undefined || /^[\d٠-٩]+$/.test(x) || SMALL.test(x) || FILL.test(x));
  function like(x, forms, min) { const cut1 = (y) => y.replace(/^ال(?=\S{3})/, ""); x = cut1(x); return wordy(x) && forms.some((y) => { y = cut1(y); return (baby(x) === baby(y) && (x.length === y.length || (y.length > 3 && Math.abs(x.length - y.length) < 2))) || (y.length >= (min || 5) && x.length > 2 && off(x, y) <= 1); }); }   // («انتي» was «أختي», «العب» was «أب»)
  function judge(c, txt, whole) {
    const r = judge1(c, txt, whole), t = flat(txt); if (!whole) return r;
    if (r.r === "right" && !r.soft) return ASKS.test(t) ? { r: "again" } : r;
    // (the card's own name was in it, «ده ايه» on the A: it may be her answer as well as her question. Nobody knows: asked again, and her minute doesn't end as a silence: the last review)
    return LOST.test(t) ? { r: "lost" } : r.own && r.r === "unsure" && !/ يعني ايه /.test(t) ? r : AGAIN.test(t) || ASKS.test(t) ? { r: "again" } : r;
  }
  function judge1(c, txt, whole) {
    // «ثانية واحدة» is no «واحد»
    const t = flat(txt).replace(c.id === "n-1" ? / (?:ثانيه|دقيقه|لحظه|مره|كل|ولا|حاجه|اي) (?:واحده?)(?= )/g : / (?:ثانيه|دقيقه|لحظه|مره|واحده|كل|ولا|حاجه|اي) (?:واحده?)(?= )/g, " طيب").replace(/ (\S+) (عشره?)(?= )/g, teen), all = t.trim().split(" ").filter(Boolean); if (!all.length) return { r: "" };
    const k = c.id === ME ? "me" : I[c.id].k, short = all.length <= 4, mine = k === "w" ? formsOf(c.id) : [], w = all.filter((x) => !FILL.test(x) || mine.includes(x));   // («أم» is a hum everywhere but on its own card)
    /** nothing but the answer was said: one word, and the words an answer is given in */
    const bare = all.filter((x, i) => !PLAIN.test(x) && !HUM.test(x) && x !== all[i - 1]).length === 1;
    const myName = flat(c.name || "").trim(), isMe = (x) => x === myName || x === "ال" + myName, sent = k === "me" ? extra(all, (x) => isMe(x) || x === "اسمي", 1) : [], hailed = k === "me" && called(all, isMe);
    if (k === "me" && all.length < 4 && !all.includes("ايه") && all.includes(myName) && !sent.length && !hailed) return { r: "right" };   // (a name can be a little word too: «هنا», «نور», «ملك»)
    if (k === "me" && all.includes(myName) && (sent.length || hailed)) return !whole ? { r: "" } : sent.length ? beside(sent, 1) : { r: "unsure", own: 1 };   // («يا …، تعالي»: her sister calls her; nobody read the card)
    // (a hum is no answer; but on the card «أم» nobody can tell her «امممم» from its word: she is asked again, and its time doesn't run out on a silence. The review of build 103)
    if (k === "me" || k === "w" || k === "n") { if (!w.length || w.every((x) => HUM.test(x) && !mine.includes(x))) return { r: !whole ? "" : mine.includes("ام") && all.some((x) => /^ا?م{3,}$/.test(x)) ? "unsure" : "think" }; }
    if (k === "me") return own(c, t, w, whole, bare, all);
    if (k === "n") {
      const l = w.flatMap((x) => (/^(?:1?234?5?6?7?8?9?|١?٢٣٤?٥?٦?٧?٨?٩?)$/.test(x) && x.length > 2 ? [...x] : [x])).map(numOf).filter(Boolean), n = I[c.id].n, last = l[l.length - 1], num = (x) => !!numOf(x) || /^[\d٠-٩]+$/.test(x) || NUMEN[x] !== undefined, isN = (x) => numOf(x) === n || NUMEN[x] === n, more = extra(all, (x) => num(x) || junk(x)), hail = called(all, isN);
      if (last === n && (more.length || hail)) return !whole ? { r: "" } : more.length ? beside(more, 1) : { r: "unsure", own: 1 }; if (last === n && (whole || n > 10 || l.length > 1)) return { r: "right" }; if (!whole) return { r: "" };
      if (!l.length && w.length <= 2 && w.some((x) => NUMEN[x] === n)) return more.length || hail ? beside(more.concat(""), 1) : { r: "right" }; if (n > 9 && w.length === 1 && /^\d{3,}$/.test(w[0]) && w[0].endsWith(String(n))) return { r: "right", soft: 1 };   // («519»: the number before it, and this one)
      // (the reviewer's point 3: one number in a sentence, «هاتي اتنين», «الساعة تمانية», «عايزة خمسة», is a talk about something: only the number alone is an answer)
      if (l.length && w.length - l.length <= 2) return l.length > 1 && l.every((x, i) => x === i + 1) && last < n ? { r: "think" } : l.includes(n) || l.length > 1 || !bare ? { r: "unsure" } : (NEAR[n] || []).includes(last) ? { r: "mixed", id: "n-" + last, sure: 1 } : { r: "clear", id: "n-" + last };
    } else if (k === "w") {
      const f = mine, j = w.join(""), hit = (x) => f.includes(x) || f.includes(x.replace(/^و?(?:ال|بال|لل|ل)?(?=\S{2})/, "")), joined = w.length > 1 && w.length < 5 && f.includes(j), isW = (x) => !!(WORDS[x] || WORDS[x.replace(/^ال/, "")]);
      if (w.some(hit) || joined) {
        // (another card's word beside it makes a sentence of it, «بيت بابا», «ماما فيلم»; but for her own «كلب.. لأ، قلب»: then the last one she says is her answer. The last review)
        const fix = all.some((x) => /^(?:لا|لاء|مش)$/.test(x)), at = all.findIndex(hit), cards = all.filter((x, i) => (hit(x) || isW(x)) && !(all[i - 1] === "يا" && at >= 0 && i > at)), more = joined ? [] : extra(all, (x) => hit(x) || (fix && isW(x)) || junk(x)), hailed = called(all, hit);
        if (!more.length && !hailed && (joined || hit(cards[cards.length - 1]))) return { r: "right" }; return !whole ? { r: "" } : more.length ? beside(more, 1) : { r: "unsure", own: 1 };
      }
      if (!whole) return { r: "" };
      const me = baby(I[c.id].w), other = w.map((x) => WORDS[x] || WORDS[x.replace(/^ال/, "")]).filter((id) => id && id !== c.id);
      // another card's word: a mistake only when it is that card's own word, alone («سمكة», «عمر», «جميل» are near it or names of every day: asked again), and a word of three letters at
      // least («أب», «دب», «رز»: the pen writes two letters for many a little noise)
      if (other.length === 1 && w.length === 1) { const o = other[0]; return HOME.test(I[o].w) || I[o].w.length < 3 || MAIN[w[0].replace(/^ال(?=\S{2})/, "")] !== o || !bare ? { r: "unsure" } : off(baby(I[o].w), me) <= 1 ? { r: "mixed", id: o, sure: 1 } : { r: "clear", id: o }; }
      const not = NOT[c.id] || []; if (!other.length && w.some((x) => not.includes(x) || not.includes(x.replace(/^ال(?=\S{2})/, "")))) return w.length === 1 && bare ? { r: "mixed", id: "", sure: 1 } : { r: "unsure" };
      if (!other.length && w.length === 1 && bare && (like(w[0], f, 5) || like(w[0], [I[c.id].w], 4))) return { r: "right", soft: 1 };   // (her own way of saying it: like, above. A letter off: only on the card's own word of four letters, or a longer way of it)
    } else {
      const e = k === "e", P = e ? "e" : "l", T = NAMED[P], me = I[c.id].c, ya = !e && me === "yeh" && all.includes("يا") && all.every((y) => /^(?:يا|حرف|الحرف|ده|دا|دي)$/.test(y)),   // («يا» is how she is called, and the name of this one letter: alone on its card it is the answer)
        x = ya ? ["يا"] : !w.length || (e && all.join(" ") === "ده") ? all.filter((y) => !/^(?:يا|فريده|حرف|الحرف|كلمه)$/.test(y)) : w, one = x.filter((y, i) => y !== x[i - 1]), j = [one.join(" "), one.join(""), ...(one.length > 1 && one.length < 4 ? one : [])];
      const pic = e ? "" : flat((B.letters.find((l) => l[0] === me) || [])[4] || "").trim(), isPic = (y) => !!pic && (y === pic || y === "ال" + pic);
      const nm = (y) => WEAK[P][y] || WEAK[P][y.replace(/^ال(?=\S{2})/, "")] || [], sure1 = (y) => T[y] || T[y.replace(/^ال(?=\S{2})/, "")] || [], more = one.filter((y) => !nm(y).length && !ANS(y) && !isPic(y));
      // (the last review of build 103) all of it is the card's name («دبل يو», «قا ف»), or the LAST name she says is it («تاء.. لأ، باء»; «باء تاء ثاء» was right on all three of them). A name
      // that is a little word of every day too («في», «إيه», «دي», «هو», «بابا» as the pen once wrote a «باء») is her answer only quite alone: «في إيه», «هو ده», «ده بابا», «إيه يا فريدة» are
      // what a house says all day. Beside it only the words an answer is given in, another letter's own name (she corrects herself), «زي» and the thing the letter was taught with
      const whole1 = one.length > 1 && j.slice(0, 2).some((y) => nm(y).includes(me)), n0 = all.findIndex((y) => nm(y).length > 0), voc = all.filter((y, i) => all[i - 1] === "يا" && n0 >= 0 && i - 1 > n0), names = one.filter((y) => nm(y).length && !voc.includes(y)), tok = names[names.length - 1] || "", mine1 = !whole1 && !!tok && nm(tok).includes(me);
      if ((whole1 || mine1) && x.length < 5 && (whole || (one.length === 1 && one[0].length > 3))) {
        const isTok = (y) => (whole1 ? one.includes(y) : y === tok), withPic = all.some(isPic), little = !whole1 && !ya && /[\u0600-\u06FF]/.test(tok) && (SMALL.test(tok) || FILL.test(tok) || !sure1(tok).includes(me));
        const sent = extra(all, (y) => isTok(y) || isPic(y) || (y === "زي" && withPic) || (sure1(y).length > 0 && !SMALL.test(y) && !FILL.test(y)));
        const shown1 = little && SMALL.test(tok) && !/^(?:ايه|اييه|اي|ايي|يي|هو|هي|ده|دي|دا)$/.test(tok) && all.every((y, i) => isTok(y) || (/^(?:ده|دي|دا|حرف|الحرف|اسمه|اسمها|ال|الـ)$/.test(y) && i < all.indexOf(tok)));   // («دي في»: she points at it and names it; «في ده», «زي ده», «ده بابا» are what a house says)
        if ((!ya && !whole1 && called(all, isTok)) || (little && !withPic && !all.every(isTok) && !shown1)) return !whole ? { r: "" } : sent.length > 1 ? { r: "talk", own: 1 } : { r: "unsure", own: 1 };
        return !sent.length ? { r: "right" } : whole ? beside(sent, 1) : { r: "" };
      }
      // (a word that begins with the letter is not the letter's name: «عايزة جبنة» was a «جيم», «يا قلبي» a «قاف». Only the thing it was taught with, said alone: «بطة»)
      if (!e) { const says = w.map((y) => WORDS[y] || WORDS[y.replace(/^ال/, "")]).filter(Boolean); if (w.some(isPic)) { const sent = extra(all, (y) => isPic(y) || y === "زي"); return !sent.length && !called(all, isPic) ? { r: "right" } : whole ? beside(sent.length ? sent : [""]) : { r: "" }; }   // («يا قمر», «أنا قمر» are no «قاف»)
        if (says.length && w.length <= 2 && !HOME.test(I[says[0]].w) && !T[w[0]]) return whole ? { r: "unsure" } : { r: "" }; }
      const lk = (y) => T[y] || T[y.replace(/^ال(?=\S{2})/, "")], inside = j.map(lk).filter(Boolean), alone = j.slice(0, 2).map(lk).filter(Boolean); if (!whole) return { r: "" };
      if (x.every((y) => HUM.test(y)) || (one.length > 1 && one.every((y) => /^[مهاوآ]+$/.test(y)))) return { r: "think" };
      // (the reviewer's point 1: a letter's name inside other words, «في المطبخ», «تي شيرت», «ده واو»: nobody knows; another letter's is a mistake only as its proper name, alone)
      if (alone.length && w.length <= 3) {
        const h = alone[0], pre = e ? (I[c.id].small ? "s-" : "e-") : "l-", said = one.join("").replace(/^ال(?=\S{2})/, ""); if (h.some((o) => SAMEP[P][o + " " + me])) return { r: "right", soft: 1 };
        const o = h.find((q) => MIXP[P][q + " " + me]), sure = h.find((q) => PROPER[P][q].includes(said)), thing = e && all.length > 1 && all[all.length - 1] !== said && !!T[all[all.length - 1]];   // («اتش دي», «سي دي»: a thing's name, not «دي اتش»)
        const weak = !sure || !bare || thing || x.every((y) => SMALL.test(y)); return weak ? { r: "mixed", id: pre + (o || h[0]) } : o ? { r: "mixed", id: pre + sure, sure: 1 } : { r: "clear", id: pre + sure };
      }
      if (inside.length && w.length <= 3) return beside(more);   // («هو الفيل بياكل إيه» is a talk on every card; «في المطبخ», «تي شيرت»: nobody knows)
    }
    return short && w.length <= 2 && !(all.length > 2 && w.every((x) => x.length > 2) && w.length > 1) ? { r: "unsure" } : { r: "talk" };   // («عايزة أشرب مية» is no answer at all)
  }
  /** a short name as the pen writes it another way: its last soft letter (ا ى ه ة اء) or a letter said long («ندا» for «ندى», «هناء» for «هنا», «نوور» for «نور»): `like` wants a name of
   *  three letters letter for letter, and her name is the first card of her first round (the reviewer's re-check) */
  const short1 = (s) => s.replace(/(.)\1+/g, "$1").replace(/(?:اء|[ايهء])$/, ""), sameName = (x, n) => n.length > 2 && x.length > 2 && short1(n).length > 1 && short1(x) === short1(n) && wordy(x);
  /** her own name: any way of writing it that is near enough; «ده اسمي», «أنا» are right too */
  function own(c, t, w, whole, bare, all) {
    const n = flat(c.name || "").trim(); if (/ (?:اسمي|ده انا|دي انا) /.test(t) || w.some((x) => x === n || x === "ال" + n) || w.join("") === n.replace(/ /g, "")) return { r: "right" }; if (!whole) return { r: "" };
    // (her name as the pen writes it, or as she says it: one word, and near, as a word is (like). Half of its letters were enough: «بابا في الشغل» was «right» on a name of four: the last review)
    if (w.length === 1 && bare && (like(w[0], [n], 4) || sameName(w[0], n))) return { r: "right", soft: 1 };
    const o = w.length === 1 && MAIN[w[0].replace(/^ال(?=\S{2})/, "")]; if (o && bare && !HOME.test(I[o].w) && I[o].w.length > 2) return { r: "clear", id: o }; return all.length <= 4 && w.length <= 2 && !(all.length > 2 && w.every((x) => x.length > 2) && w.length > 1) ? { r: "unsure" } : { r: "talk" };   // («هو الفيل بياكل إيه؟» is a talk on this card too)
  }

  // ---- what each child knows, on this tablet only (the page's own store: it outlives her updates), by the child's number and never a name:
  //      {v: 2, note, p: {pid: {n: rounds begun, d: the day of the last one, q: {l, w, n, e: the queue of that kind, its head first}, k: {id: [times right, right answers still owed, 1 = the next time by the finger]}}}}
  let M = { v: 2, p: {} }; const today = () => Math.floor((now() + 2 * 3600000) / DAY), KINDS = ["l", "w", "n", "e"];
  /** what the first draft kept ({pid: {n, k: {id: [right, round, rests till, missed]}}}) is read once: what she had right is behind, what she had missed is owed */
  function old(o) { const m = { v: 2, p: {} }; if (!o || typeof o !== "object") return m; for (const pid in o) { const x = o[pid]; if (!x || typeof x !== "object" || !x.k || typeof x.k !== "object") continue; const k = {}; for (const id in x.k) { const a = x.k[id]; if ((I[id] || id === ME) && Array.isArray(a)) k[id] = [Math.max(0, +a[0] || 0), a[3] ? OWED : 0]; } m.p[pid] = { n: +x.n || 0, d: 0, q: {}, k }; } return m; }
  const load = () => { let o = null; try { o = JSON.parse(W.localStorage.getItem(KEY) || "null"); } catch (e) {} M = o && typeof o === "object" && o.v === 2 && o.p && typeof o.p === "object" ? o : old(o); }, save = () => { try { W.localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) {} };
  const of = (pid) => { const p = pid || "-", m = M.p[p] && typeof M.p[p] === "object" ? M.p[p] : (M.p[p] = { n: 0, d: 0, q: {}, k: {} }); if (!m.k || typeof m.k !== "object") m.k = {}; if (!m.q || typeof m.q !== "object") m.q = {}; m.n = Math.max(0, Math.floor(+m.n || 0)); m.d = +m.d || 0; return m; };
  const had = (m, id) => !!(m.k[id] && m.k[id][0] > 0), owes = (m, id) => (m.k[id] ? +m.k[id][1] || 0 : 0), played = (pid) => { const m = M.p[pid || "-"]; return !!m && m.d === today(); };
  /** what is in play for this child. From the first day: every Arabic letter, every number (a child of the first year: to ten), the English capitals, the words of two or three letters.
   *  The small English letters when she has had 22 capitals right; the longer words when she has had every short one right. Her own name is one of the words from the first day, whatever its length (he said, Dec 24: her own name is one of the words she reads) */
  function deck(m, k, kg, name) {
    if (k === "l") return L.l.slice(); if (k === "n") return L.n.filter((id) => !(kg === 1 && I[id].n > 10));
    if (k === "e") { const big = L.e.filter((id) => !I[id].small); return big.filter((id) => had(m, id)).length >= 22 ? L.e.slice() : big; }
    const n = flat(name || "").trim(), no1 = n ? MAIN[n] || "" : "", short = L.w.filter((id) => I[id].lv === 1 && id !== no1), all = short.every((id) => had(m, id));   // (a child called by one of the words has that word once: as her name)
    return (n ? [ME] : []).concat(short, all ? L.w.filter((id) => I[id].lv !== 1 && id !== no1) : []);
  }
  /** the queue of one kind, its head first, as it stands now. What is in play and not in it yet comes in among the first ones, one new and one old, behind what she owes (it was never asked:
   *  it isn't behind what she has had right). Her own name is the first of what is new: the first word of her first round */
  function line(m, k, kg, name) {
    const d = deck(m, k, kg, name), was = (Array.isArray(m.q[k]) ? m.q[k] : []).filter((id, i, a) => d.includes(id) && a.indexOf(id) === i), fresh = K.shuffle(d.filter((id) => !was.includes(id))).sort((a, b) => (b === ME) - (a === ME));
    if (!was.length) { const rank = (id) => (owes(m, id) ? 0 : id === ME ? 1 : had(m, id) ? 3 : 2); return (m.q[k] = fresh.map((id, i) => [id, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0])); }
    let at = 0; was.forEach((id, i) => { if (owes(m, id)) at = i + 1; }); const out = was.slice(0, at), rest = was.slice(at); if (k === "w") return (m.q[k] = out.concat(fresh, rest));   // (Dec 26: «كلمات العربي … متتكررش»: no word again while there is one she was never asked)
    while (fresh.length || rest.length) { if (fresh.length) out.push(fresh.shift()); if (rest.length) out.push(rest.shift()); } return (m.q[k] = out);
  }
  /** the queue after an answer. right: to the tail; what she owes: one less, and third in line till all three are paid. wrong (or the clock on her silence): she owes three, and it is first in
   *  line. back (nobody heard her): it waits a round or two (Dec 26: «متتكررش»), what she owes third in line, and nothing else changes */
  const lately = (k) => { if (!M.o || typeof M.o !== "object" || Array.isArray(M.o)) M.o = {}; return Array.isArray(M.o[k]) ? M.o[k] : []; };
  function settle(m, id, how) {
    const k = kindOf(id), l = Array.isArray(m.q[k]) ? m.q[k] : (m.q[k] = []), i = l.indexOf(id), a = Array.isArray(m.k[id]) ? m.k[id] : (m.k[id] = [0, 0]); if (i >= 0) l.splice(i, 1);
    if (how === "wrong") { a[1] = OWED; l.unshift(id); } else if (how === "right") { a[0] = Math.min(9999, (+a[0] || 0) + 1); a[1] = Math.max(0, (+a[1] || 0) - 1); if (a[1] > 0) l.splice(Math.min(BACK, l.length), 0, id); else l.push(id); } else l.splice(Math.min(a[1] > 0 ? BACK : AWAY, l.length), 0, id);
    if (how === "right") { const o = lately(k).filter((x) => x !== id); o.push(id); M.o[k] = o.slice(-40); }
  }
  /** the first in line of this kind that may come now: not one of these already (an English letter: neither big nor small), her name only when it can stand on a card */
  function first1(m, k, used, kg, name) {
    // (Dec 26: «الاسئله اللي بتجاوب عليها صح ماتجيش تاني قريب». Each child has a queue of her own, and a face that isn't known has another: what was right in one of them came again in the other one
    //  at once. What anybody has just had right waits, on every queue: more than half of its kind comes before it; what a child owes comes all the same)
    const size = deck(m, k, kg, name).length, late = lately(k).slice(-Math.floor(size * .6)), rest = (id) => late.includes(id) && !owes(m, id);
    const same = (id) => used.some((o) => o === id || (o !== ME && id !== ME && I[o].k === "e" && I[id].k === "e" && I[o].c === I[id].c)), ok = (id) => !same(id) && (id !== ME || !!name);
    return (Array.isArray(m.q[k]) ? m.q[k] : []).filter((id) => (I[id] || id === ME) && ok(id)).sort((a, b) => rest(a) - rest(b))[0] || deck(m, k, kg, name).find(ok) || "";
  }
  const MIX = [{ w: 4, l: 3, n: 3 }, { w: 3, l: 4, n: 3 }, { w: 3, l: 3, n: 4 }];
  /** the twenty questions of a round (ten till build 119). kind "" = the star round: ten Arabic (a letter, a word and a number at least) and ten English letters, mixed, never three of one tongue running; "w" | "l" |
   *  "n" | "e" = practice of one kind. Each one is the head of its kind's queue. first = the one she has just missed: second or third, never the very next. What she still owes from before comes
   *  as early as that order allows (he said: «تعيدي ليها الحجات اللي بتغلط فيها باستمرار»; the review of build 103: a card missed before another one waited up to thirty questions) */
  function plan(pid, kind, name, first, kg) {
    const m = of(pid), star = !kind, eng = (k) => k === "e"; KINDS.forEach((k) => line(m, k, kg, name)); if (first && !(first === ME ? !!name : !!I[first])) first = "";
    const kf = first ? kindOf(first) : "", mix0 = MIX[m.n % MIX.length], AR3 = ["l", "w", "n"], due = {}; AR3.forEach((k) => { due[k] = m.q[k].filter((id) => id !== first && owes(m, id) > 0).length + (kf === k ? 1 : 0); });
    // (the ten Arabic ones: a letter, a word and a number at least; the others go to the kinds of what she owes, else as the rounds take their turns)
    let mix = mix0; if (star && AR3.some((k) => due[k] > mix0[k])) { mix = { l: 1, w: 1, n: 1 }; for (let i = 0; i < HALF - 3; i++) mix[AR3.slice().sort((a, b) => Math.max(0, due[b] - mix[b]) - Math.max(0, due[a] - mix[a]) || (mix0[b] - mix[b]) - (mix0[a] - mix[a]))[0]]++; }
    const base = star ? KINDS.flatMap((k) => Array(eng(k) ? HALF : mix[k] || 0).fill(k)) : Array(Math.min(TEN, deck(m, kind, kg, name).length)).fill(kind), run3 = (s, j, k) => j > 1 && eng(k) === eng(s[j - 1]) && eng(k) === eng(s[j - 2]);
    const put = (s) => { const at = !kf || !s.includes(kf) ? -1 : !star ? 1 + K.int(2) : s[1] === kf ? 1 : s[2] === kf ? 2 : s.indexOf(kf), out = []; s.forEach((k, j) => { const used = out.concat(at >= 0 ? [first] : []); out.push(j === at ? first : first1(m, k, used, kg, name) || L[k].find((id) => !used.includes(id)) || L[k][0]); }); if (star && first && at >= 0) { const late = out.map((id, i) => i).filter((i) => i >= at + LATER && eng(kindOf(out[i])) === eng(kf) && (kindOf(out[i]) === kf || out.filter((o) => kindOf(o) === kindOf(out[i])).length > 1)), rank = (i) => (owes(m, out[i]) ? 2 : 0) + (kindOf(out[i]) === kf ? 0 : 1); late.sort((a, b) => rank(a) - rank(b) || b - a); if (late.length) out[late[0]] = first; } return out; };   // (what she has just missed comes once more in the second half: «تتعاد عشان تحفظها»: in the place of a card of its tongue that isn't owed, if there is one)
    if (!star) return put(base);
    // she owes something: of many orders that may be, one of those in which it comes earliest
    const ow = {}; KINDS.forEach((k) => { ow[k] = m.q[k].filter((id) => id !== first).map((id) => owes(m, id) > 0); });
    if (KINDS.some((k) => ow[k].slice(0, eng(k) ? HALF : mix[k] || 0).some(Boolean))) {
      const cost = (s) => { const at = kf ? (s[1] === kf ? 1 : 2) : -1, nth = {}; let c = 0; s.forEach((k, j) => { if (j !== at && ow[k][(nth[k] = (nth[k] || 0) + 1) - 1]) c += j; }); return c; };
      // (of ten questions every order was looked at; of twenty there are far too many: some hundreds are dealt, each with a kind that still owes first, wherever it may stand)
      const deal1 = () => {
        const left = {}, nth = {}, out = []; base.forEach((k) => { left[k] = (left[k] || 0) + 1; }); const arab = () => AR3.reduce((n, k) => n + (left[k] || 0), 0);
        for (let j = 0; j < TEN; j++) {
          const may = K.shuffle(KINDS.filter((k) => { if (!left[k] || run3(out, j, k) || (kf && ((!j && k === kf) || (j === 2 && out[1] !== kf && k !== kf)))) return false; const e = left.e - eng(k), a = arab() - !eng(k), n = eng(k) ? e : a, o = eng(k) ? a : e, run = out.length && eng(out[j - 1]) === eng(k) ? 2 : 1; return n <= 2 * o + (2 - run) && o <= 2 * (n + 1); }));
          if (!may.length) return null; const due1 = (k) => (ow[k].slice(nth[k] || 0, (nth[k] || 0) + left[k]).some(Boolean) ? ow[k].slice(nth[k] || 0).indexOf(true) : 99), k = may.sort((a, b) => due1(a) - due1(b))[0]; out.push(k); left[k]--; nth[k] = (nth[k] || 0) + 1;
        } return out;
      };
      let pick = null, least = 1e9; for (let i = 0; i < 200; i++) { const o = deal1(); if (!o) continue; const c = cost(o); if (c < least) { least = c; pick = o; } }
      if (pick) return put(pick);
    }
    let s = base; for (let i = 0; i < 4000; i++) { s = K.shuffle(base); if (s.some((k, j) => run3(s, j, k))) continue; if (!kf || (s[0] !== kf && (s[1] === kf || s[2] === kf))) break; } return put(s);
  }
  /** three cards for the finger: the one asked for and two of its kind, of those in play first. The two look like it when they can (the same body with other dots, a mirror, a word that begins
   *  alike): knowing a letter is knowing it from those. Never one whose name sounds like its own from her speaker (the review of build 103: by chance the easy ones stood there, or the hard) */
  function three(id, m, kg, name) {
    if (id === ME) return K.shuffle([ME].concat(K.shuffle(deck(m, "w", kg, name).filter((o) => o !== ME)).slice(0, 2)));
    const x = I[id], k = x.k, key = (o) => I[o].c + " " + x.c, hear = (o) => (k === "l" ? !!(SAMEP.l[key(o)] || HEAR[key(o)]) : k === "e" ? I[o].c === x.c || !!SAMEP.e[key(o)] || !!MIXP.e[key(o)] : k === "n" ? (NEAR[x.n] || []).includes(I[o].n) : off(baby(I[o].w), baby(x.w)) <= 1);
    const looks = (o) => (k === "l" ? !!LOOK.l[key(o)] : k === "e" ? !!(x.small ? LOOK.s : LOOK.e)[key(o)] : k === "n" ? (LOOKN[x.n] || []).includes(I[o].n) : I[o].w[0] === x.w[0]), fit = (o) => o !== id && o !== ME && I[o].small === x.small && !hear(o);
    const mine = K.shuffle(deck(m, k, kg, name).filter(fit)), rest = K.shuffle(L[k].filter((o) => fit(o) && !mine.includes(o))), out = [];
    for (const o of mine.filter(looks).concat(mine.filter((o) => !looks(o)), rest.filter(looks), rest.filter((o) => !looks(o)))) { if (out.length >= 2) break; if (out.every((q) => I[q].c === undefined || I[q].c !== I[o].c)) out.push(o); } return K.shuffle([id].concat(out));
  }
  load();

  // ---- the wish for it, in their words: → {k: "" the star round («حروف» alone is the whole game: the star is for ten of every kind) | "w" | "l" | "n" | "e" practice of one kind} or null. (Its patterns are made once: the reviewer's note)
  const alt = (l) => "(?:" + l.join("|") + ")", PLAY = "(?:نلعب|العب|العبي|تلعب|تلعبي|لعبه|العاب|نلعبها|يلا|تعالي|هيا)";
  // asked of her for somebody · said of oneself («اتعلم») · «وريني» (said of everything). «خلي» is one of them only when somebody is to say or read («خلي البنت تقرا»): «خلي بالك من الأرقام» is none
  const T_HER = "علميني|علمينا|علميها|علميه|علميهم|علمي|تعلميني|تعلمينا|تعلمي|نتعلم|تتعلم|ذاكري|ذاكريلي|ذاكريلها|ذاكريله|نذاكر|تذاكري|سمعيلي|سمعيلنا|سمعيلها|سمعيله|سمعي|تسمعيلي|اسالينا|اساليني|اساليها|اساليه|اسالي|اختبريني|اختبريها|اختبريه|امتحنيني|امتحنيها|امتحنيه|راجعي|راجعيلي|راجعيلها|نراجع|وريها|وريه|وريهم|طلعيلي|هاتيلي|خليها|خليه|خليهم|راجعيلهم|سمعيلهم|اساليهم|ذاكريلهم".split("|"), T_ME = ["اتعلم", "اذاكر"], T_SHOW = ["وريني", "ورينا", "وري"], TEACH = alt(T_HER.concat(T_ME, T_SHOW));
  const LETS = / خلي (?=(?:\S+ ){0,2}?(?:ه|ح|ب)?[تي](?:قرا|قول|تعلم|ذاكر|عرف|نطق|جاوب|لعب))/g;
  // … and a grown-up who asks for the child («هات الحروف بالإنجليزي وهي تقول لك اسم الحرف», Dec 24, 22:02: nothing began, and she only talked of it). «هات» is said of everything: only with the letters
  // («حروف» is hardly ever said of anything else), or when it is told that a child will say them, or that they are easy ones. BARE: nothing but the things themselves («الحروف والصور»)
  const FETCH = "(?:هات(?:ي|لها|له|لهم|لنا|يلها|يله|يلهم|يلنا)?|طلعي?(?:لها|له|لهم|لنا)?|اعرضي?(?:لها|له|لهم|لنا)?|افتحي?(?:لها|له|لهم|لنا)|شغلي?(?:لها|له|لهم|لنا)|حطي?(?:لها|له|لهم|لنا)|قولي?(?:لها|له|لهم)|ابد[اي]\\S{0,2}|نبد[اي]|جربي?|نجرب)";
  const KID = / (?:و)?(?:هي|هو|هم|هما|هيا|البنت|البنات|الولد|الواد|العيال|الاولاد|الاطفال) (?:ه|ح)?[تي](?:قول|قرا|نطق|رد|جاوب|عرف|كرر|سمع)\S* | (?:معاها|معاه|معاهم) | (?:ال)?(?:كلمات|حروف|ارقام) (?:ال)?(?:سهل\S*|بسيط\S*|صغير\S*|اطفال|للاطفال|للعيال|عيال) /;
  const BARE = /^ (?:(?:يا|فريده|طب|طيب|يلا|بقي|كمان|لو|سمحتي|من|فضلك|عايزين|عايزه|عايز|سوا|دلوقتي|ممكن) )*(?:ال)?(?:حروف|ابجديه)(?: (?:و?(?:ال)?(?:حروف|كلمات|ارقام|صور|انجليزي|عربي|ابجديه)|بال(?:صور|انجليزي|عربي|كلمات|ارقام)|يا|فريده|بقي|كمان|لو|سمحتي|من|فضلك|سوا|دلوقتي|بس|سهله|السهله|يلا|طب))* $|^ (?:(?:يا|فريده|طب|يلا) )*(?:ال)?(?:كلمات|ارقام|صور) و(?:ال)?حروف(?: (?:و?(?:ال)?(?:كلمات|ارقام|صور)|يا|فريده|بقي|لو|سمحتي))* $/;
  const THING = [["l", "(?:ال)?(?:حروف|ابجديه|هجاء|الف باء)|(?:ال)?حرف(?! الجر)"], ["w", "(?:ال)?(?:كلمات|كلمه)"], ["n", "(?:ال)?(?:ارقام|نمر)|(?:ال)?رقم(?! )"], ["r", "(?:ال)?(?:قرايه|قراءه)|(?:ا|ن|ت|ي)قرا\\S{0,2}|(?:ال)?تعليمي\\S*|kg ?2?|كي جي"], ["e", "(?:ال|بال)?(?:انجليزي|انجليش|انجلش)|abc|a b c|english"], ["s", "(?:ال)?عشر(?:ه)? (?:اسئله|اساله)|(?:ال)?(?:عشرين|20) (?:سؤال|سوال)|(?:علي )?(?:ال)?نجمه"]];
  const pre = (w) => new RegExp(" (?:و|ب|ف|في )?(?:" + w + ")(?= )"), THINGS_RE = THING.map(([k, r]) => [k, pre(r)]), PLAY_RE = pre(PLAY), HER_RE = pre(alt(T_HER)), ME_RE = pre(alt(T_ME)), SHOW_RE = pre(alt(T_SHOW));
  const FETCH_RE = new RegExp(" (?:و)?" + FETCH + "(?: \\S+){0,4}? (?:و|ب|ف|في )?(?:ال)?(?:حروف|كلمات|ارقام)(?= )"), NEAR_RE = new RegExp(" (?:" + PLAY + "|" + TEACH + ")(?: \\S+){0,5}? (?:و|ب|ف|في )?(?:" + THING.map((x) => x[1]).join("|") + ")(?= )");   // («العبي مع … حروف»، «علمي البنت تقرا»: the thing comes right after the asking, or a name between them)
  // (English WORDS are not this game: «نتعلم كلمات إنجليزي جديدة» is a talk with her)
  const NOWISH = / (?:مش (?:عايز\S*|عاوز\S*|واضح\S*|فاهم\S*)|بلاش|كفايه|كان|كانت|كانوا|كنت|كنا|امبارح|زمان|بعدين|بكره|بعد|قبل|لما|رساله|رسايل|الرساله|الرسايل|واتساب|ايميل|تليفون|التليفون|موبايل|الموبايل|باسورد|السر|سر|جريده|الجريده|جرايد|الجرايد|قران|القران|الخبر|خبر|اخبار|الاخبار|قصه|القصه|حدوته|كتابي|الكتاب|المدرسه|مدرسه|الحضانه|كيبورد|الكيبورد|حساب|الحساب|معني|معناها|ترجم\S*|اكتب\S*|تكتب\S*|ابعت\S*|اغنيه|اغاني|غني\S*|نغني|شغلي|فيلم|كرتون|الشغل|مبيعات|المبيعات|عربيه|العربيه|كهربا|عداد|فاتوره|اتصل\S*|كلم(?:ي|ها|ه|هم|ني)|عليها النجمه|اديني|اديها|اديله|لوحه|اللوحه|كام نجمه|شطبي|امسحي|(?:ال)?(?:كلمات|كلمه|كلام|جمل|جمله) (?:بال|ال)?انجليزي) /;
  // … «شغلي لعبة الحروف يا فريدة»، «افتحي لعبة الأرقام» (Dec 25, 23:13: «شغلي» is said of songs and films, so it was no wish; Google was asked, and that very sentence broke its line each time)
  const STARTS = / (?:و|ف)?(?:ا?فتحي?|شغلي?|ابد[اي]ي?|نبد[اي]|هات(?:ي)?|رجعي?|طلعي?|حطي?|تشغلي|تفتحي|تبد[اي]ي?)(?:لي|لنا|لينا|لها|له|لهم)? (?=(?:(?:لي|لنا|لينا|لها|له|لهم|بقي|كده|تاني) )?(?:ال)?لعبه )/;
  // build 115 (Dec 25, 23:13: «هاتي مسابقة تكسبني نجوم», and she only asked back, twice): a competition, questions, or the winning of a star, said alone
  // (the review: «كسبنا نجمة» is good news, «أنا معايا مسابقة» is a talk)
  const FW = "(?:يا|فريده|طب|طيب|يلا|انا|احنا|ممكن|لو|سمحتي|بقي|عايز|عايزه|عايزين|عاوز|عاوزه|عاوزين|نفسي|تعالي|لي|لنا|لينا|معايا|معانا|معاكي)", Q0 = "^ (?:" + FW + " )*", Q1 = "(?: (?:يا|فريده|بقي|لو|سمحتي|دلوقتي|سوا|معاكي|تاني|تانيه|حلوه|جديده|كمان|كتير|صعبه|سهله))* $";
  const DO = "(?:نلعب|العب|العبي|هاتي?(?: ?(?:لي|لنا|لينا))?|اعمل|اعملي|اعمليلي|اعمليلنا|نعمل|لعبه)", STARQ = [Q0 + "(?:" + DO + "|يلا|عايز|عايزه|عايزين|عاوز|عاوزه|عاوزين) (?:(?:" + FW + "|" + DO + ") )*(?:ال)?مسابقه(?: (?:ال)?(?:نجوم|نجمه|اسئله|حروف))?(?: (?:ت|ا|ن)?كسب\\S*(?: فيها)?(?: (?:ال)?(?:نجمه|نجوم))?)?" + Q1, "^ (?:يا فريده )?مسابقه يا فريده $", Q0 + "(?:(?:" + DO + "|حاجه) )*(?:(?:ا|ن)كسب|تكسب(?:ني|نا))(?: فيها)? (?:ال)?(?:نجمه|نجوم)" + Q1, Q0 + "(?:عايز|عايزه|عايزين|عاوز|عاوزه|عاوزين|نفسي) (?:اخد|ناخد) (?:ال)?(?:نجمه|نجوم)" + Q1, Q0 + "(?:(?:نلعب|العب|العبي|لعبه) )*(?:(?:ا|ت)سالي(?:ني|نا)|لعبه)(?: (?:في|عن))? (?:ال)?اسئله" + Q1].map((x) => new RegExp(x));
  function wish(txt, near1) {
    const t = flat(txt).replace(/ (?:ال)?انجلي?زيه? /g, " انجليزي ").replace(LETS, " خليها ").replace(STARTS, " العبي "), w = t.trim().split(" "); if ((w.length < 2 && !near1) || w.length > 16 || NOWISH.test(t)) return null; if (STARQ.some((r) => r.test(t))) return { k: "" }; const tongue = / (?:عربي|العربي|بالعربي) /.test(t);
    const h = {}; for (const [k, r] of THINGS_RE) if (r.test(t)) h[k] = 1; const n = ["l", "w", "n"].filter((k) => h[k]).length, play = PLAY_RE.test(t), her = HER_RE.test(t), me = ME_RE.test(t), show = SHOW_RE.test(t), teach = her || me || show, want = / (?:عايز\S*|عاوز\S*|عيز\S*|نفسي|ممكن) /.test(t); if (!Object.keys(h).length) return null;
    const kinds = () => (h.e ? { k: h.w || h.n || (h.r && !h.l) || tongue ? "" : "e" } : n > 1 ? { k: "" } : { k: h.l ? (tongue ? "l" : "") : h.w ? "w" : h.n ? "n" : "" });
    if (n && (w.length > 1 || near1) && BARE.test(t)) return kinds(); if (near1 && w.length < 5 && (n || h.r) && !/ (?:رقم|كلمه) /.test(t)) return kinds();   // (she has just told what she can play: the thing alone is the answer)
    if (!play && !teach && n && (h.l || KID.test(t)) && / (?:\S*حروف|\S*كلمات|\S*ارقام) /.test(t) && (FETCH_RE.test(t) || /^ (?:(?:يا|فريده) )*(?:هي|البنت|هو|الولد) (?:ه|ح)?[تي](?:قول|قرا)\S* (?:(?:لك|ليكي) )?(?:ال)?(?:حروف|كلمات|ارقام) /.test(t))) return kinds();
    const near = NEAR_RE.test(t);
    if (h.s && !n && !h.r && !h.e) return play && / (?:نلعب|العب|العبي|لعبه) /.test(t) && near ? { k: "" } : null;
    if (h.r && !n && !h.e && !play && !teach) return want && w.length <= 5 && / (?:ا|ن|ت|ي)قرا(?: |$)/.test(t.replace(/ $/, "  ")) && !grown() ? { k: "" } : null;   // («عايزة أقرا»: a child's wish. From him, with no child there, it is his own reading)
    if (h.r && !n && !h.e && teach && !play && !/ (?:علم|تعلم|نتعلم|اتعلم|تتعلم|ذاكر|نذاكر|اذاكر|تذاكر|خلي|اختبر|امتحن|راجع|نراجع)\S* /.test(t)) return null;   // («وريني القراءة»: the meter's)
    if (!near || (!play && !teach)) return null; if (/ (?:يلا|تعالي|هيا) /.test(t) && !/ (?:نلعب|العب|العبي|تلعب|تلعبي|لعبه|العاب|نلعبها) /.test(t) && !teach && !/ (?:نقرا|اقرا|حروف|الحروف|كلمات|الكلمات|ارقام|الارقام) /.test(t)) return null;
    if (/ (?:رقم|حرف|كلمه|الرقم|الحرف|الكلمه) /.test(t) && !/ (?:حروف|الحروف|كلمات|الكلمات|ارقام|الارقام|انجليزي|اقرا|نقرا|تقرا) /.test(t) && !/ (?:نلعب|العب|العبي|لعبه) /.test(t)) return null;   // («هاتيلي رقم المطعم»)
    // (the reviewer's point 7) nothing but «وريني» / «اتعلم» asks for it: «وريني الأرقام» is the game's only with the letters, with a child who is to say them, or with a child of the house in
    // front; «أنا عايز اتعلم إنجليزي» from him, and no child there, is a talk with her
    if (!play && !her) { if (show && !me && !h.l && !h.r && !KID.test(t) && !who()) return null; if (grown()) return null; }
    return kinds();
  }

  // ---- the game itself. All that it knows is in G.q (plain: games.js can put it back); here only what is heard now
  let row = null, going = 0, goes = 0, moved = ""; const S = { rounds: 0, stars: 0, lost: 0, right: 0, wrong: 0, unsure: 0, dumb: 0, touch: 0, mute: 0, live: 0, late: 0, unheard: 0, moves: 0 };
  const T = () => X.talk || {}, V = () => W.FaridaReadView, q0 = () => (X.state && X.state.id === "read" ? X.state.q : null), sfx = (id, o) => { try { const F = W.FaridaSfx; return F && F.play && !(F.no && F.no("asked")) ? F.play(id, o) : null; } catch (e) { return null; } };
  const kid = (id) => { try { return W.Mind && W.Mind.kid ? W.Mind.kid(id) : null; } catch (e) { return null; } }, friend = () => { try { return (W.FaridaPals && W.FaridaPals.friend && W.FaridaPals.friend()) || null; } catch (e) { return null; } }, nameOf = (id) => { try { const p = W.Faces.people.find((x) => x.id === id); return p ? String(p.name || "") : ""; } catch (e) { return ""; } };
  /** who plays: the face of a child of this house in front of her (of two of them the one she talks with), "" = nobody she knows */
  function who() { let l = []; try { l = (W.Faces && W.Faces.presentIds ? W.Faces.presentIds() : []).filter(kid); } catch (e) { oops(e); } const f = friend(); if (l.length > 1 && f && f.name) l = l.filter((id) => nameOf(id) === f.name).concat(l); return l[0] || ""; }
  /** he is the one in front of her (seen in the last minute), and no child of the house is */
  function grown() { try { const F = W.Faces, t = F && F.S && F.S.ownerSeenAt; return !!t && now() - t < 60000 && !who(); } catch (e) { return false; } }
  /** what the house is to do, said with no name of hers («اقفلي النور», «وطي الصوت»): talk.js's own test (the reviewer's point 6) */
  const ordered = (txt) => { try { return T().ordered ? !!T().ordered(txt) : !!(W.FaridaSure && W.FaridaSure.house && W.FaridaSure.house(txt)); } catch (e) { return false; } };
  /** her name as it can stand on a card: the first word of it, in Arabic letters, short enough to read. It lives in this page's memory only */
  const onCard = (n) => { const w = String(n || "").replace(/[\u064B-\u0652\u0640]/g, "").trim().split(/\s+/)[0] || ""; return /^[\u0621-\u064A]{2,8}$/.test(w) ? w : ""; };
  /** whose ten this is: the child in front of her when it was dealt (of several: the one seen most till then). Its queue, what is owed and its star stay hers to its end, whoever comes to stand
   *  there meanwhile (the review of build 103: the star went to one sister and what was answered was kept for the other). Nobody she knew was there: the first child she sees takes it, with
   *  all that was answered in it so far (mark keeps that) */
  const most = (q) => Object.keys(q.saw).sort((a, b) => q.saw[b] - q.saw[a])[0] || q.pid || "", pidOf = (q) => (typeof q.mem === "string" ? q.mem : most(q));
  function sees(q) {
    const id = who(); if (!id) return; q.saw[id] = (q.saw[id] || 0) + 1; if (q.mem !== "") return;
    const m = of(id), f = friend(); if (!q.kg) q.kg = (kid(id) || {}).kg || 0; if (!q.name && !(f && f.many)) q.name = onCard(nameOf(id)); KINDS.forEach((k) => line(m, k, q.kg, q.name)); (q.log || []).forEach((x) => settle(m, x[0], x[1])); m.n++; m.d = today(); q.mem = id; q.undo = null; save();
  }
  const mark = (q, id, how) => { settle(of(pidOf(q)), id, how); (q.log || (q.log = [])).push([id, how]); q.log = q.log.slice(-80); save(); };
  /** her pen is down (nothing is written of what they say), or her mic was closed by a tap in the middle of it (she respects it: she doesn't listen): the finger answers */
  const deaf = () => { try { if (W.Ears && W.Ears.muted) return true; const l = T().live && T().live(); return !!l && !l.words; } catch (e) { return false; } };
  const kept = (id) => !!(W.FaridaKept && (W.FaridaKept.has(id) || (W.FaridaKept.one && W.FaridaKept.one(id)))), warm = (ids) => { try { const F = W.FaridaKept; if (F && F.one) ids.forEach((id) => { const x = F.one(id); if (x) F.buf(x, 24000).catch(() => 0); else F.warm(id); }); } catch (e) { oops(e); } };
  // her sentences: [what it is called in kept/book.js, its words]
  const say = (k, i) => ["rd-" + k + (i ? "-" + i : ""), (B.say[k] || [""])[(i || 1) - 1] || ""], it = (id) => [I[id].kept, I[id].say], seek = (id) => [I[id].seek, I[id].find], sex = () => K.sex(), fm = (k) => say(k + (sex() === 0 ? "-m" : "-f"));
  const bravo = () => { const g = sex(); return say(["yes", g === 1 ? "yes-f" : g === 0 ? "yes-m" : "yes"][K.int(2)]); };
  const isHer = (q) => (sex() === 2 ? [] : [fm("name-is")]), whereHer = (q) => (sex() === 2 ? ["", K.own("فين اسمك؟")] : fm("find-me"));

  /** she says these, one after the other: kept sentences, the moment nobody speaks. One of them isn't there, her pen is down, or they can't be said for 8 s: her voice from Google says it all */
  function step(l) { const q = q0(); if (T().off) T().off(); row = null; goes++; going = 0; q.live = 0; q.step = { l: l.filter((x) => x && (x[0] || x[1])), since: now(), at: 0 }; K.fire(); go(); }
  async function go() {
    const g = X.state, q = q0(), s = q && q.step, id = ++goes, t = now(); if (!s) return;
    if (deaf() || !s.l.every((x) => x[0] && kept(x[0])) || t - s.since > 8000) { q.step = null; row = null; q.live = 1; q.from = t; S.live++; K.fire(); K.tell(s.l.map((x) => x[1]).join(" ")); return; }
    going = t; let r = null; try { r = T().say ? await T().say(s.l.map((x, i) => [x[0], null, i ? .16 : 0]), { steady: true, hear: 2600, line: s.l.map((x) => x[1]).join(" ") }) : null; } catch (e) { oops(e); }
    if (goes === id) going = 0; if (X.state !== g || !q0() || q0().step !== s) return; if (!r) { s.at = now() + 240; return; }
    q.step = null; row = r; q.live = 0; q.from = now(); K.fire(); g.at = now();
  }
  const cut = () => { if (T().off) T().off(); const q = q0(); if (q) q.step = null; row = null; going = 0; goes++; };
  /** is what she says over? */
  const over = (q, t) => { if (q.step || going) return false; if (row) return t >= row.end || !row.on(); if (!q.live) return true; const a = T().overAt ? T().overAt(q.from) : t; return a ? t - a > 150 : t - q.from > 12000; };

  // her face on an answer: moves of her own library (fx.js, moves-heart.js), each with its own sounds (sfx-cues.js): [its name, how long it takes]. A wrong answer gets a short «oops», never
  // a show that is worth missing for
  const MOVES = { yes: [["thumbsup", 4000], ["clap", 4300], ["giggle", 1900], ["sparkle", 1600], ["bounce", 1200]], no: [["sweat", 2700], ["dizzy", 2800], ["surprised", 1300]] };
  /** one of them, never the one she made last: the card waits till it is over */
  function react(k) {
    const q = q0(); let ms = 0; for (const [name, dur] of K.shuffle(MOVES[k].filter((x) => x[0] !== moved))) { let on = false; try { on = !!(W.Fx && W.Fx.play && W.Fx.play(name, { tool: true, why: "game" })); } catch (e) { oops(e); } if (on) { moved = name; S.moves++; ms = Math.min(dur, 4400); break; } }
    if (!ms) try { W.Face && W.Face.set && W.Face.set(k === "yes" ? "joy" : "sad", k === "yes" ? 2400 : 1500); } catch (e) {}   // (her moves can't be made now: her eyes alone)
    if (q) { q.move = ms ? moved : ""; q.till = now() + (ms || 1200); }
  }

  const paint = () => { try { X.draw(); } catch (e) { oops(e); } }, card = (q) => q.l[q.i];
  /** the pen's later words are its first ones with more: the same ones among others, or one of them grown longer */
  const grew = (a, b) => { const A = a.split(" ").filter(Boolean), Bw = b.split(" ").filter(Boolean); return (" " + b + " ").includes(" " + a + " ") || A.some((p) => Bw.some((f) => f !== p && (f.startsWith(p) || f.endsWith(p) || (p.length > 3 && f.startsWith(p.slice(0, -1)))))); };
  /** the last two answers, said once more (also the one she was told when the star flew: the review of build 103): no answer to this card */
  const before = (q, txt) => (q.last || []).some((id) => judge(named(q, { id }), txt, true).r === "right"), named = (q, c) => (c.id === ME ? { id: ME, name: q.name } : c);
  /** ten questions: whose they are, which, in what order. On the star every one is to be said (the review of build 103: two of ten were one of three for the finger, a third of a guess); in
   *  practice three are for the finger from the start: never the first, never the one she missed or still owes: those she says */
  function deal(q, first) {
    q.mem = most(q); q.log = []; const pid = pidOf(q), m = of(pid), l = plan(pid, q.kind, q.name, first, q.kg).map((id) => ({ id }));
    if (!q.star) K.shuffle(l.slice(1).filter((c) => c.id !== first && !owes(m, c.id))).slice(0, 3).forEach((c) => { c.way = "find"; }); q.l = l; q.i = -1; q.got = 0; q.back = 0; q.put = []; save();
  }
  function begin() { const q = q0(), m = of(pidOf(q)); m.n++; m.d = today(); q.n = m.n; save(); S.rounds++; ask(0); }
  function ask(i) {
    const g = X.state, q = g.q, c = q.l[i]; q.i = i; q.st = "ask"; q.qn = (q.qn || 0) + 1; q.un = q.back = q.loud1 = q.v0 = q.v1 = q.t0 = q.nudged = q.spoke = q.pic = q.dots = q.mix = q.gave = q.used = q.tk = 0; q.hit = q.bad = q.part = ""; q.at = g.good = g.at = now(); q.over = T().his && T().his() ? 1 : 0; sees(q);
    if (!c.way) c.way = "say"; if (deaf() || q.noisy > 1 || q.deaf > 1) c.way = "find";
    { const a = of(pidOf(q)).k[c.id]; if (a && a[2]) { a[2] = 0; c.way = "find"; save(); } }   // (the last time her pen couldn't tell what she said of it: now it is for her finger, on the star too)
    if (c.way === "find" && !c.three) c.three = three(c.id, of(pidOf(q)), q.kg, q.name); step(asking(q)); paint();
    const nx = q.l[i + 1]; if (nx && nx.id !== ME) warm([I[c.id === ME ? nx.id : c.id].kept, I[nx.id].kept, I[nx.id].like || "", nx.way === "find" ? I[nx.id].seek : ""].filter(Boolean));
  }
  // (every English letter is asked with the same words, and they have no «إيه» in them: said back by her own voice it sounds like the A, the E and the I. A sentence of its own for those
  // three told her it was one of them: the review of build 103. Her own name: always «دي كلمة إيه؟»: «مكتوب هنا إيه؟» has a word in it that is a girl's name, and her ears take her own words
  // out of what they hear)
  const asking = (q) => { const c = card(q); if (c.way === "find") return [c.id === ME ? whereHer(q) : seek(c.id)]; const k = c.id === ME ? "w" : I[c.id].k; return [k === "e" ? say("q-a", 1) : q.i && c.id !== ME ? say("q-" + k) : say("q-" + k, 1)]; }, nudge = () => (sex() === 2 ? ["", K.own("مستنياكم يا أبطال!")] : fm("nudge"));
  const THINGS = { fil: "elephant", asad: "roar", otta: "meow", kalb: "bark", batta: "duck", baara: "cow", kharouf: "sheep", hosan: "horse", erd: "monkey", dik: "rooster", asfour: "bird", dofda: "frog", nahla: "bee", nar: "fire", bahr: "waves", matar: "rain", garas: "doorbell", bab: "doorshut", saa: "ticktock", moftah: "keys", arabeya: "carpass", tayara: "plane", alb: "heartbeat", samak: "splash", hout: "splash", toffaha: "crunch", gazar: "crunch", alam: "pencil", kora: "bounce", eish: "crunch" };
  /** that is it: at once, before a word of hers: the mark, the star, a sound, a happy move of her face, and now the picture and the thing's own sound; then her «برافو» and what it is */
  function yes(by) {
    const g = X.state, q = g.q, c = card(q), x = I[c.id]; q.st = "yes"; q.hit = c.id; q.pic = 1; q.dots = x && x.k === "n" && x.n <= 10 ? 1 : 0; q.got++; q.mute = q.dull = 0; q.undo = null; q.deaf = by === "voice" ? 0 : Math.min(q.deaf || 0, 1); S.right++; if (by === "finger") S.touch++; K.right(""); g.good = g.at = now();
    mark(q, c.id, "right"); q.last = (q.last || []).concat(c.id).slice(-2); sfx(q.got % 5 ? "ding" : "twinkle", { vol: .8 }); const own1 = x && x.k === "w" && THINGS[c.id.slice(2)]; if (own1) sfx(own1, { vol: .5, ms: 1600, at: now() + 420 }); react("yes");
    const l = c.id === ME ? [sex() === 2 ? bravo() : fm("name")] : [bravo(), x.like ? [x.like, x.of] : it(c.id)]; if (q.star && q.got === HALF) l.push(say("half")); else if (q.star && q.got === TEN - 1) l.push(say("one")); step(l); paint();
  }
  /** that is not it, for sure: another card's name, a finger on another card, «مش عارفة» said twice, or the minute over (why = "time"). The star flies off, she shows and says the right one
   *  first and twice, and twenty others begin with it second or third. In practice nothing is lost: it comes back three questions later. The minute over on silence twice running: nobody is there any
   *  more: the game ends, and what the queue was told of the first of the two is taken back (she walked away: she didn't miss it; the reviewer's point 5) */
  function no(id, why) {
    const g = X.state, q = g.q, c = card(q), x = I[c.id], pid = pidOf(q), m = of(pid), k = kindOf(c.id), silent = why === "time";
    if (silent && q.mute) { const u = q.undo; if (u) { const o = of(u.pid); o.q[u.k] = u.line; if (u.was) o.k[u.id] = u.was; else delete o.k[u.id]; save(); } S.mute++; const l = K.say("quiet"); X.end("nobody answers"); if (l) T().tell && T().tell(l); return; }
    q.undo = silent ? { pid, k, id: c.id, line: (Array.isArray(m.q[k]) ? m.q[k] : []).slice(), was: m.k[c.id] ? m.k[c.id].slice() : null } : null; q.mute = silent ? 1 : 0; q.dull = 0; if (why === "said") q.deaf = 0; if (silent) S.late++; else g.good = now();
    q.st = "no"; q.bad = id || ""; q.hit = c.id; q.pic = 1; q.dots = x && x.k === "n" && x.n <= 10 ? 1 : 0; g.at = now(); S.wrong++; mark(q, c.id, "wrong"); q.last = (q.last || []).concat(c.id).slice(-2); K.wrong(); react("no");
    // build 133 (his words, Dec 26: «لما … تغلط … المفروض فريده تصلحلها الغلط و تقولها ايه الصح»): the right one comes FIRST, in so many words, and a second time to be kept; only then what became of the star. (It was said
    // once, after «النجمة طارت»: a sad child heard no more.) The card with its picture stays up all the while
    const is = c.id === ME ? isHer(q) : [it(c.id)], what = [say(id ? "fix" : "tell"), ...is, say("again"), ...is]; if (q.star) { q.lost++; S.lost++; q.got = 0; sfx("whoosh", { vol: .6 }); sfx("aww", { vol: .45, at: now() + 380 }); step([...(silent ? [say("late-ok")] : []), ...what, say("lost")]); } else { if (!c.again) q.l.splice(Math.min(q.i + 3, q.l.length), 0, { id: c.id, again: 1 }); sfx("bloop", { vol: .5 }); step([say(silent ? "late-ok" : "ok"), ...what]); }
    paint();
  }
  function restart() { const q = q0(), c = card(q); deal(q, c.id); q.hit = q.bad = ""; q.pic = q.dots = 0; q.st = "redo"; q.at = now(); step([say("restart")]); paint(); }
  function next() { const q = q0(); if (q.star ? q.got >= TEN : q.i >= q.l.length - 1) return q.star ? won() : done(); ask(q.i + 1); }
  /** not heard well: «ماسمعتش كويس، تاني كده؟», the same card, nothing more of it shown or said: twice; the third time it is put back */
  function unsure() { const q = q0(), k = kindOf(card(q).id); S.unsure++; q.un++; q.spoke = now(); if (q.un > (q.deaf ? 1 : 2)) return unheard("voice");   /* (Dec 30, 22:06: three «ماسمعتش» on every card while her ears didn't catch the child: once a card went unheard, one is enough) */ step([k === "l" || k === "e" ? say("hear", 1) : say("hear")]); }   // (a letter: always the words with no «إيه» in them, whichever letter it is)
  /** nobody could hear what she said (three tries, or the minute ran out on her words), her pen went down, the room is too loud: no mistake and nothing lost. The card goes back, third in line,
   *  and another one of its kind is asked in its place: by the finger when it is the second time running or her ears are no use now. Three minutes run out like this: the game ends kindly */
  function unheard(why) {
    const g = X.state, q = g.q, c = card(q), m = of(pidOf(q)), k = kindOf(c.id), ears = why === "voice" || why === "time"; S.unheard++; q.mute = 0; q.undo = null; if (ears) q.deaf = (q.deaf || 0) + 1; q.dull = (q.dull || 0) + (why === "time" ? 1 : 0);
    if (q.dull > 2) { const l = K.say("quiet"); X.end("nobody is heard"); if (l) T().tell && T().tell(l); return; }
    if (ears) { const a = Array.isArray(m.k[c.id]) ? m.k[c.id] : (m.k[c.id] = [0, 0]); a[2] = 1; }   // (her pen couldn't tell what she said of this card: the next time it comes, her finger says it)
    mark(q, c.id, "back"); q.put = (q.put || []).concat(c.id).slice(-6); let id = first1(m, k, q.l.map((x) => x.id).concat(q.put), q.kg, q.name) || first1(m, k, q.l.map((x) => x.id), q.kg, q.name);   // (never one that was shown a moment ago: a card for the finger is one she hasn't just looked at)
    // (practice of the numbers has all of them in it: there is no other one. It changes places with the last of the round; the last one itself, with one she has said: «ناخد سؤال تاني» and the same card was its answer told)
    if (!id) { const j = q.l.length - 1; if (j > q.i) { id = q.l[j].id; q.l[j] = Object.assign({ id: c.id, way: "find" }, c.again ? { again: 1 } : {}); } else id = (K.shuffle(q.l.slice(0, q.i).filter((x) => x.id !== c.id))[0] || c).id; }
    const nw = { id, way: !ears || q.deaf > 1 ? "find" : "say" }; if (c.again) nw.again = 1; q.l[q.i] = nw;
    q.st = "swap"; q.hit = q.bad = ""; q.t0 = q.used = 0; g.good = g.at = q.at = now(); step([say("other")]); paint();
  }
  async function won() {
    const g = X.state, q = g.q, pid = pidOf(q); q.st = "won"; q.at = now(); S.stars++; X.S.done++; g.rounds++; sfx("fanfare", { vol: .8 }); sfx("yay", { vol: .7, at: now() + 900 }); step([say("won")]); paint(); try { W.Face && W.Face.set && W.Face.set("joy", 6000); if (W.Fx && W.Fx.play && W.Fx.play("confetti", { tool: true, why: "game" })) moved = "confetti"; } catch (e) {}
    let r = ""; try { const F = W.FaridaBoard; if (F && F.earn) r = String((await F.earn({ pid: pid || null, game: "read" })) || ""); } catch (e) { oops(e); } if (q0() === q) { q.star1 = r || "none"; if (r === "added") q.board = now() + BOARD; K.fire(); }
  }
  /** what became of her star, and once more? A child whose face she doesn't know has no board: «قولوا لبابا» (the reviewer's point 9) */
  function tail(q) {
    if (W.FaridaKid && W.FaridaKid.off && W.FaridaKid.off("board.js")) { q.st = "asked"; X.state.ask = true; X.state.good = X.state.at = now(); return step([["", K.own("كلهم صح! النجمة دي بتاعت{ك|ك|كم}!")], say("end")]); }   // (no stars board on her phone: nothing is said of one)
    const g = sex(), r = q.star1, k = r === "added" ? "added" : pidOf(q) && (r === "other" || r === "enough") ? "mine" : "tell"; q.st = "asked"; X.state.ask = true; X.state.good = X.state.at = now();
    // (the board has had its stars of today: she says so; the review of build 103: «كسبتي نجمة معايا» alone, and no star on the board, was a riddle)
    if (k === "mine" && r === "enough") return step([["", K.own("{كسبتي|كسبت|كسبتوا} نجمة معايا! لوحة النجوم خدت نجوم النهارده كلها، فالنجمة دي هتفضل معايا أنا!")], say("end")]);
    step([g === 2 ? ["", K.own(k === "added" ? "النجمة نزلت على لوحتكم!" : k === "mine" ? "كسبتوا نجمة معايا!" : "قولوا لبابا إنكم كسبتوا نجمة، عشان يحطها على اللوحة!")] : fm(k), say("end")]);
  }
  function done() { const q = q0(), n = q.l.filter((c) => c.ok1).length, all = q.l.filter((c) => !c.again).length; q.st = "asked"; X.S.done++; X.state.rounds++; X.state.ask = true; X.state.good = X.state.at = now(); sfx("tada", { vol: .8 }); step(n >= TEN ? [say("ten"), say("end")] : n >= all ? [["", K.own("كلهم صح! {شاطرة|شاطر|شاطرين} أوي!")], say("end")] : [["", K.own("{قريتي|قريت|قريتوا} " + (["", "واحدة", "اتنين", "تلاتة", "أربعة", "خمسة", "ستة", "سبعة", "تمانية", "تسعة", "عشرة", "حداشر", "اتناشر", "تلتاشر", "أربعتاشر", "خمستاشر", "ستاشر", "سبعتاشر", "تمنتاشر", "تسعتاشر"][n] || "شوية") + " من " + (all === 10 ? "عشرة" : all === TEN ? "عشرين" : all) + "! {شاطرة|شاطر|شاطرين} أوي!")], say("end")]); paint(); }

  /** build 106: she can say her hello with nobody's help: a kept one (tools/read/make.py: hello, only-w …). Google's says a child's name too, so it stays the first choice while its line is well */
  const opens = (q) => [say(q.star ? "hello" : "only-" + q.kind, q.star ? 1 + K.int((B.say.hello || [""]).length) : 0)].concat(q.note ? [say("starnote")] : []), sayable = (l) => l.every((x) => x[1] && kept(x[0]));
  function hello() { const q = q0(); if (!q || q.st !== "hello" || q.step || deaf()) return false; const l = opens(q); if (!sayable(l)) return false; q.at = now(); step(l); return true; }
  /** is a kept sentence of hers on its way or being said? */
  const saying = () => { const q = q0(); return !!(q && (q.step || going || (row && row.on && row.on()))); };
  /** does the hello have a child's name in it? */
  const nicked = () => { const f = friend(); return !!(f && !f.many && f.nick); };
  /** she offered it in her last line («نلعب لعبة الحروف سوا؟», Google's own words), and this is a yes: → his wish in plain words, or "" (two things in one question: he has to say which) */
  function agreed(txt, hers) {
    const t = flat(txt), l = String(hers || "").trim(); if (!/[؟?]\s*$/.test(l) || t.trim().split(" ").length > 5 || !K.yes(t) || wish(txt)) return ""; const q = l.replace(/[؟?]\s*$/, "").split(/[؟?!.…]+/).pop(); if (/ (?:ولا|او|والا) /.test(flat(q))) return "";
    if (!/ (?:[نت]لعب\S*|العب\S*|يلا|ا?شغل\S*|نبدا\S*|نجرب\S*|نقرا\S*|نكمل\S*|تحب\S*|عايز\S*|تيجي\S*) /.test(flat(q))) return "";   // («عجبتك لعبة الحروف؟» offers nothing)
    const w = wish(q); return !w ? "" : { "": "نلعب حروف وأرقام", w: "نلعب كلمات", n: "نلعب أرقام", l: "نلعب حروف عربي", e: "نلعب حروف إنجليزي بس" }[w.k] || "";
  }
  const HELLO = ["يلا# نلعب على النجمة! عشرين سؤال، عربي وإنجليزي، ولو {جاوبتي|جاوبت|جاوبتوا} عليهم كلهم صح النجمة {ليكي|ليك|ليكم}!", "عندي لعبة حلوة أوي#! عشرين سؤال، {جاوبيهم|جاوبهم|جاوبوهم} كلهم صح {تكسبي|تكسب|تكسبوا} نجمة! يلا!"], ONLY = { w: "يلا# نقرا كلمات سوا! عشرين كلمة ورا بعض!", l: "يلا# نتعلم الحروف العربي! عشرين حرف ورا بعض!", n: "يلا# نتعلم الأرقام! رقم ورا رقم!", e: "يلا# نتعلم الحروف الإنجليزي! عشرين حرف ورا بعض!" }, NOTE = " والنجمة في لعبة العربي والإنجليزي مع بعض!";
  const G1 = X.GAMES.read = {
    title: "نقرا سوا", can: () => true, face: true,
    fresh() {
      const g = X.state, old1 = g.q || {}, w = wish(K.said()), f = friend(), pid = who() || old1.pid || "", kd = kid(pid) || {}; row = null; going = 0; goes++;
      const kind = w ? w.k : old1.kind || "", q = g.q = { kind, star: kind ? 0 : 1, pid, saw: {}, kg: kd.kg || 0, name: f && f.many ? "" : onCard(nameOf(pid) || (f && f.name) || ""), st: "hello", l: [], i: -1, got: 0, lost: 0, mute: 0, dull: 0, deaf: 0, noisy: 0, n: 0, qn: 0, from: now(), at: now(), live: 1, last: [] };
      if (pid) q.saw[pid] = 1; deal(q, ""); warm(["rd-yes", "rd-yes-f", "rd-q-w", "rd-q-l", "rd-q-n", "rd-q-e", "rd-hear", "rd-lost", "rd-other", "rd-late"]);
    },
    /** her first line is her voice's own (the child's name is in it): the first card comes when it is over */
    ask(first) { const q = X.state.q, f = friend(), nick = f && !f.many && f.nick ? " يا " + f.nick : "", d = today(); q.st = "hello"; q.live = 1; q.from = now(); if (first === false) return K.own("يلا من الأول! عشرين سؤال جديد!"); const note = !q.star && M.note !== d ? NOTE : ""; q.note = note ? 1 : 0; if (note) { M.note = d; save(); } return K.own((q.star ? HELLO[K.int(HELLO.length)] : ONLY[q.kind]).replace("#", nick)) + note; },
    again() { return this.ask(false); },
    look() { const q = X.state.q, U = W.FaridaUI, v = V(); try { if (v) v.show(U && U.mode && U.mode !== "face" ? null : scene(q)); } catch (e) { oops(e); } return { eyes: null, dots: null }; },
    over() { cut(); try { if (V()) V().show(null); if (W.Face && W.Face.look) W.Face.look(0, 0, 200); } catch (e) { oops(e); } },
    /** her star goes to its board: the board may stand over the game for a moment */
    away: () => { const q = q0(); return !!q && (q.st === "won" || q.st === "asked" || (q.st === "redo" && !!q.board)); },
    /** a new star or X from his phone stands over the game (games.js tick; board.js comes up over anything since build 102): on = it came, the question's minute stops where it is; off = her face
     *  is back, she asks her question again and what was left of its minute goes on (as after a talk of something else) */
    held(on) { const q = q0(), t = now(); if (!q) return; if (on) { if (q.st === "ask") { if (q.t0) { q.used = Math.max(0, Math.min(t, q.tk || t) - q.t0); q.t0 = 0; } q.back = 1; } } else { q.tk = t; X.state.good = t; } paint(); },
    /** so long may a talk stand still while ten questions are on (talk.js: its own clock would close it after 45 s; and it doesn't end a ten at its twentieth minute) */
    waits: () => { const q = q0(); return q && q.st !== "asked" ? LIMIT + 20000 : 0; },
    // ---- the child's words, before anybody else gets them (talk.js): → what was done with them, "wait" = not whole yet, null = the ordinary way
    own(txt, whole, toHer, near) {
      const g = X.state, q = g.q, t = flat(txt), n = t.trim().split(" ").length; if (!t.trim()) return "wait"; near = near !== false; q.wordAt = now();
      if (g.ask) { if (!whole) return "wait"; if (!K.yes(t) || !K.yesTo(t) || !near) return null; try { if (W.FaridaUI && W.FaridaUI.mode && W.FaridaUI.mode !== "face") W.FaridaUI.go("face"); } catch (e) { oops(e); } const board = q.board || 0; g.ask = false; g.idle = 0; g.fresh1 = 0; this.fresh(); g.q.st = "redo"; if (board > now()) g.q.board = board; step([say("redo")]); paint(); return "again"; }
      if (q.st === "ask" && card(q) && !g.star0 && !(W.FaridaBoard && W.FaridaBoard.arriving && !g.starMax)) {   // (under a new star's board nobody reads the card: what is said then is no answer, right or wrong)
        const c = card(q), touchy = c.way === "find", r = judge(named(q, c), txt, whole), bye = n > 1 && K.out(t);   // («باي باي» is no B said twice: she is leaving. The last review)
        if (r.r === "right" && !touchy && whole && !bye) { yes("voice"); return "yes"; }
        if (K.out(t) && (r.r !== "right" || bye)) { if (!whole) return "wait"; if (toHer || near) cut(); return null; }   // «مع السلامة»، «وقعت»، «كفاية»، «لعبة تانية»: leaving costs nothing
        // (a right word counts once she has said all she had to say: «ماما» is the card's word, «ماما عايزة أشرب» is a talk: the review of build 103. And the pen writes a letter as it hears it
        // and then sometimes makes another word of it, «تي» → «e g g»: what it heard first counts then; not when its first words are still there with more around them, nor when they only grew: «باب» → «بابا جه», «5» → «15», «خمسة» → «خمستاشر»)
        if (!whole) { if (!touchy && (r.r === "right" || (!t.trim().split(" ").every((x) => SMALL.test(x)) && judge(named(q, c), txt, true).r === "right"))) { q.part = c.id; q.partT = t.trim(); } return "wait"; }
        if (touchy && near && /^(?:right|unsure|mixed|clear)$/.test(r.r)) q.spoke = now();   // (three cards, for her ears are no use now: what is said over them is no answer, and no silence either)
        const first = q.over, part = q.part === c.id && !grew(q.partT || "", t.trim()); q.over = 0; q.part = ""; if (r.r === "right" || (part && !touchy && /^(?:clear|mixed|unsure)$/.test(r.r))) { if (touchy) return "pass"; yes("voice"); return "yes"; }
        if (ordered(txt)) return null;   // a grown-up's «اقفلي النور» in the middle of a question is the house's, not an answer nobody heard well
        if (wish(txt)) return null;   // («نلعب أرقام» in the middle of a question asks for another round of it: two words of it got a «ماسمعتش كويس»)
        if (r.r === "talk") return wish(txt) || toHer || n > 3 ? null : "pass";
        // what may have been an answer (a word, another card's name; not a hum, not a talk, not «مش عارفة»): q.spoke = when. The clock doesn't call its last seconds a silence then
        const tried = !touchy && /^(?:unsure|mixed|clear)$/.test(r.r); if (!near || r.r === "think" || !r.r) { if (tried) q.spoke = now(); return "pass"; }
        if (r.r === "again") { step(asking(q)); return "again"; } if (first) return "pass";   // (words that began before this card came)
        // «مش عارفة»، «صعبة»: he said «تحاول تعرف الاجابه»: once she is only waited for (nothing of the card is said), her time goes on; said again she has given up: she is told, it comes back
        if (r.r === "lost") { if (q.gave) { no("", "lost"); return "no"; } q.gave = q.nudged = 1; step([nudge()]); return "again"; }
        // (three cards: only the finger is judged. The one she was just told, said back, is no answer to this card. But one of THIS card's own family may be her true answer as her pen
        // writes it («ار» for the F that comes right after the R): the family's way below, never a minute of silence that ends as a mistake: the reviewer's re-check)
        if (touchy) return "pass"; if (before(q, txt) && !(r.r === "mixed" && r.sure)) { if (r.r === "mixed") q.spoke = now(); return "pass"; }
        q.spoke = now();
        // another card's own name. One no ear takes for this card's: a mistake. One of its family (ب ت ث، سبعة وتسعة، كلب وقلب): the pen may have written her right answer so (a true «خ» was
        // written «ق», an «إف» «ار»): asked once more. Heard so a second time, the same one or another of them, nobody can know: no mistake, nothing told (a third asking would tell her it
        // is neither: the review of build 103), the card is put back and comes again for her FINGER: that her pen doesn't judge. (The last review: said twice it was a mistake, and a child
        // who knew her «خ» lost her star on it every time)
        if (r.r === "clear") { no(r.id, "said"); return "no"; } if (r.r === "mixed" && r.sure) { if (q.mix) { S.unsure++; unheard("voice"); return "unsure"; } q.mix = 1; }
        unsure(); return "unsure";
      }
      if (K.out(t) || wish(txt)) { if (!whole) return "wait"; if (toHer || near) cut(); return null; } if (!whole) return "wait"; return toHer && n > 3 ? null : "pass";   // (her «برافو», the star that flies: what they shout meanwhile is no question of theirs)
    },
    /** words that are no answer: another kind of it is asked for, or a talk of something else (she answers as a friend, and asks her question again) */
    answer(t) {
      const q = q0(), w = wish(t); if (w && w.k !== q.kind) { cut(); this.fresh(); return this.ask(true); }
      if (q.st === "ask" && q.t0) { q.used = now() - q.t0; q.t0 = 0; }   // (her clock stands still while they talk of something else, and goes on from there: the review of build 103: «عايزة أشرب» gave a new minute)
      q.back = 1; X.state.good = now(); paint(); return null;
    },
    miss: () => null, hint: () => "", give: () => "", repeat() { const q = q0(); if (q.st === "ask") step(asking(q)); return ""; },
    fits(t) { const q = q0(); return !!q && q.st === "ask" && /^(?:right|lost|again)$/.test(judge(named(q, card(q)), t, true).r); },
    /** a finger on the card at this place: one of three, or the only one (it wobbles) */
    tapCard(i) {
      const g = X.state, q = q0(); if (!q || g.ask || q.st !== "ask" || now() - q.at < 500) return ""; const c = card(q); g.idle = g.notes = 0; if (c.way !== "find") { g.good = g.at = now(); return "one"; }
      if (!q.t0 && !q.back && over(q, now())) q.t0 = now() - (q.used || 0);   // (a quick child: she has said it, the next beat is up to a quarter of a second away)
      if (!q.t0 || q.back) return "";   // (she hasn't said yet which one she asks for: a finger now is a guess, and counts for nothing)
      const id = c.three[i]; if (!id) return ""; g.good = g.at = now();
      if (id === c.id) { yes("finger"); return "yes"; } S.touch++; no(id, "finger"); return "no";
    },
    /** four times a second: → true = nothing else is due now */
    beat(t) {
      const g = X.state, q = g.q; if (!q || q.st === "asked") { if (q && q.step && !going && t >= q.step.at) go(); if (q && !over(q, t)) g.at = t; return !!(q && (q.step || going || !over(q, t))); } if (t - (g.good || t) > LIMIT + 40000) { X.end("nobody plays"); return true; }
      if (q.tk && t - q.tk > 5000) { const d = t - q.tk - 250; if (q.t0) { q.t0 += d; paint(); } if (g.good) g.good += d; }   // (her page stood still: that time is nobody's)
      q.tk = t;
      if (going) { if (t - going < 4000) return true; going = 0; goes++; } const his = !!(T().his && T().his()); if (q.step && t >= q.step.at) go();
      const v = V(), done1 = over(q, t), c = card(q); if (v && v.ear) v.ear(q.st === "ask" && !!c && c.way === "say" && done1);
      if (q.st === "hello" && (q.step || going || row)) { if (over(q, t) && t - q.from > 200) begin(); return true; }   // (her own hello, a kept one)
      if (q.st === "hello") { const a = T().overAt ? T().overAt(q.from) : t; if (a ? t - a > 200 : t - q.from > 15000) begin(); return true; }
      if (q.step || going) return true;
      if (q.st === "yes") { if (done1 && t >= (q.till || 0)) { if (c && !c.again) c.ok1 = 1; next(); } return true; }   // (her «برافو» and her move are over)
      if (q.st === "no") { if (done1 && t >= (q.till || 0)) { if (q.star) restart(); else next(); } return true; }   // (she has said the right one, twice)
      if (q.st === "swap") { if (done1) ask(q.i); return true; }
      if (q.st === "redo") { if (q.board) { if (t < q.board || (W.FaridaBoard && W.FaridaBoard.arriving && t < q.board + 30000)) return true; q.board = 0; try { const U = W.FaridaUI; if (U && U.mode && U.mode !== "face" && U.go) U.go("face"); } catch (e) { oops(e); } } if (done1) begin(); return true; }   // («كمان» said before her star's board came up: it has been seen, her face comes back)
      if (q.st === "won") { if (done1 && (q.star1 || t - q.at > WON)) tail(q); return true; }   // (the board tries three times, 7.5 s each: the reviewer's point 10)
      if (q.st === "ask") {
        if (row && !row.on() && t < row.end - 500 && !his) { step(asking(q)); return true; } if (!done1) { q.v0 = q.v1 = 0; return true; }
        if (!q.t0 && !q.back) { q.t0 = t - (q.used || 0); paint(); }   // her asking is over: the question's minute begins, or goes on (and its clock on the screen)
        if (c.way === "say" && deaf()) { unheard("pen"); return true; }   // (her pen went down in the middle of it: another one, for the finger. Never the same card: her «فين حرف …؟» would say its name)
        // somebody spoke, near enough for her ears, and not a word of it was written (a letter said alone, now and then): she asks again at once, she doesn't wait for the silence
        if (his) { q.v1 = 0; if (!q.v0) q.v0 = t; } else if (q.v0) { const v0 = q.v0; if (t - (q.v1 || (q.v1 = t)) < 500) return true; q.v0 = q.v1 = 0; if ((q.wordAt || 0) < v0 && !q.back) { q.spoke = now(); if (c.way === "say") { S.dumb++; unsure(); return true; } } }
        const quiet = T().quiet ? T().quiet() : 0; if (q.back) { if (quiet > 900) { q.back = 0; g.good = t; step(asking(q)); paint(); } return true; }   // (a talk of something else is over: her question again, and what was left of its minute)
        const left = q.t0 + LIMIT - t;
        if (left <= 0) { if ((his || quiet < 1200) && left > -GRACE) return true; if (q.spoke && q.spoke > q.t0 + LIMIT - TRY) unheard("time"); else no("", "time"); return true; }   // (somebody is saying something this very moment: its words may still come. One word and then a long silence saves nobody: the review of build 103)
        if (!q.nudged && left <= LIMIT / 2 && quiet > 2000) { q.nudged = 1; step([nudge()]); return true; }   // (half of it is gone: a word that says nothing of the card)
        if (quiet) q.loud1 = 0; else if (!q.loud1) q.loud1 = t; else if (t - q.loud1 > LIVE && c.way === "say") { q.noisy++; q.loud1 = 0; unheard("noisy"); }   // (a television, a full room: nobody can be heard here)
        return true;
      }
      return true;
    },
  };
  if (!X.ORDER.includes("read")) X.ORDER.push("read");
  // she tells of it when they ask what she can play, and to a child who is bored
  if (X.LINES && X.LINES.which && X.LINES.bored) { X.LINES.which.push("عندي لعبة النجمة: حروف وكلمات وأرقام! وعندي كمان استغماية، وفوازير، واختلافات بين صورتين! {تحبي|تحب|تحبوا} نلعب إيه؟"); X.LINES.bored.push("طب يلا لعبة جديدة! حروف وكلمات على النجمة، ولا فزورة، ولا استغماية؟"); }

  /** what is on her screen now (read/view.js). While a question waits nothing but the card itself goes out: no picture, nothing lit, nothing to count; `clock` = its minute, from the moment
   *  her asking was over (null at every other moment: while she asks, after the answer, between two questions, on the star) */
  function face(q, id) { if (id === ME) return { id, k: "me", t: q.name, pic: "heart" }; const x = I[id]; return { id, k: x.k, t: x.t, pic: x.pic || "", n: x.k === "n" ? x.n : 0 }; }
  function scene(q) {
    const c = card(q), open = q.st === "ask", show = c && !/^(?:hello|redo|swap|asked|won)$/.test(q.st), l = !show ? [] : c.way === "find" && (open || q.bad) ? c.three : [c.id];
    return { st: q.st === "swap" ? "redo" : q.st, key: [q.n, q.i, c && c.way, q.lost, q.qn].join("."), cards: l.map((id) => face(q, id)), hit: open ? "" : q.hit, bad: open ? "" : q.bad, pic: open ? 0 : q.pic, lit: 0, dots: open ? 0 : q.dots, clock: open && q.t0 && !q.back ? { t0: q.t0, ms: LIMIT } : null,
      ten: q.star ? q.l.slice(0, TEN).map((x, i) => ({ e: english(x.id) ? 1 : 0, on: i < q.got ? 1 : 0 })) : Array.from({ length: q.l.filter((x) => !x.again).length || TEN }, (_, i) => ({ e: q.kind === "e" ? 1 : 0, on: i < q.l.filter((x) => x.ok1).length ? 1 : 0 })), star: q.star ? { n: q.got, lost: q.lost, big: q.st === "won" || (q.st === "asked" && q.star) ? 1 : 0 } : null };
  }
  W.FaridaRead = { S, I, L, unheard, ME, SAME, MIXED, LOOK, NOT, THINGS, MOVES, LIMIT, TRY, OWED, BACK, judge, plan, three, wish, agreed, hello, saying, nicked, deck: (pid, k, kg, name) => deck(of(pid), k, kg, name), line: (pid, k, kg, name) => line(of(pid), k, kg, name).slice(), settle: (pid, id, how) => { settle(of(pid), id, how); save(); }, owes: (pid, id) => owes(of(pid), id), played,
    scene: () => { const q = q0(); return q ? scene(q) : null; }, tap: (i) => (X.on === "read" ? G1.tapCard(i) : ""), numWord: (n) => NUM[n][0], nameOf: (id) => (I[id].k === "e" ? ENG : NAMES)[I[id].c].split("|")[I[id].k === "e" ? 1 : 0], formsOf, onCard, who, load, save, reset: () => { M = { v: 2, p: {} }; row = null; going = 0; moved = ""; }, get memory() { return M; }, get row() { return row; },
    /** heartbeat: rounds . stars . lost . right . wrong . not heard well (of them: a voice and not a word written) . by the finger . by her voice from Google . the minute over: on silence / on words nobody heard */
    hb: () => [S.rounds, S.stars, S.lost, S.right, S.wrong, S.unsure + "/" + S.dumb, S.touch, S.live, S.late + "/" + S.unheard].join(".") };
})(typeof window === "undefined" ? globalThis : window);
