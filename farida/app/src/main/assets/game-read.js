// Reading with a small child (build 101; rebuilt to his words of Dec 25). He said, Dec 24: «العبي مع … العبا تعليميه تناسب KG2 … و هيا تنطقها وتتعرف عليها لوحدها / و الارقام برضو», «وخلي في كمان
// حروف انجليزي فقط من غير كلمات / … ١٠ اسئله ٥ عربي و ٥ انجليزي تاخد نجمه», and Dec 25, 8:50: «… اخدت الحروف العربيه كلها / و كلمات بسيطه من ٣ حروف زي ملح . اب . ام . اخت . باب . نمل / و اخدت
// الحروف الانجليزي كلها بس من غير كلمات / و اخدت الارقام لحد ٢٠ / عايزك تطوري لعبه تلعبيها معاها علي الشاشه و تساليها و تستني منها اجابه / ولما تجاوب صح ١٠ اسئله متنوعه تديها نجمه / و لو
// جاوبت سؤال واحد غلط تعيد م الاول ال ١٠ اسئله / و الاسئله اللي تجاوبها صح تبقي فاخر ال Q و متتعادش قريب / و تعيدي ليها الحجات اللي بتغلط فيها باستمرار عشان تتعلم / و اهم حاجه متديهاش
// hints عشان متخربش من الحفظ و تحاول تعرف الاجابه . و كل سؤال يبقي ليه وقت اقصي ٦٠ ث … / و تبقي مطلعالها دايره ساعه كده بتنقص فالوقت … / … مع التفاعل معاها بعنيكي و بحركات و اصوات لما
// تحل صح او غلط».
//   the cards        from the first day: the 28 Arabic letters, the 26 English ones (capitals; never an English word), the numbers 1-20 and the words of two or three letters. Longer words wait
//                    in the book till she has read every short one right; the small English letters till she knows the capitals
//   the queue        one of each kind for each child (by the child's number, never a name), kept on this tablet. A question is the head of its kind's queue. Right: it goes to the tail.
//                    Wrong, or the time ran out on her silence: she owes it three right answers running: it is first in line, comes back among the next three questions, and stays near the
//                    head (third in line) till they are paid
//   the star round   ten questions: five Arabic (a letter, a word and a number at least) and five English letters, mixed. All ten right = the star, on the stars board too (board.js .earn).
//                    ONE mistake = the star flies off, she shows and says the right one once, and ten others begin with the missed one second or third. Practice of one kind («أرقام بس»): no star
//   no hints         while a question waits nothing helps: no picture, nothing to count, no first sound, no «قولي ورايا», no second ask that gives more. The picture and the thing's own sound
//                    come after the answer. «فين حرف …؟» (three cards, the finger) is a question of its own, on a card she wasn't shown just before
//   the time         a minute for each question (LIMIT), from the moment her asking is over: scene().clock, and read/view.js draws it. In it she may try again when she wasn't heard well, and
//                    hears one «مستنياكي يا بطلة» at half of it. A clear wrong answer ends the question at once. The time ran out on not a word of hers = a mistake; on words nobody heard
//                    well = none: the card goes back (third in line) and another one is asked, by the finger when it happens twice running
//   a mistake        is only: another card's own name said alone and clearly, a finger on the wrong card, «مش عارفة», the clock with not a word from her. What an ear can't tell apart (SAME, MIXED),
//                    a word inside a sentence, a noise, a grown-up's order for the house: never
//   her face         a right answer: one of her happy moves with the game's sounds; a wrong one or the clock: an «oops» move and the soft sound; never the same move twice running; the star: confetti
// The judge, the queue and the plan are pure (read_test.js); the card is read/view.js, the things read/book.js (tools/read/make.py), her sentences are kept ones (kept.js: said at once) and her
// voice from Google says what is missing among them, whatever has the child's name in it, and all of it when her pen is down (then every question is for the finger). One of games.js's games.
(function (W) {
  "use strict";
  const X = W.FaridaGames, B = W.FaridaReadBook; if (!X || !X.kit || !B) return;
  const K = X.kit, flat = X.flat, KEY = "faridaRead", DAY = 86400000, TEN = 10, HALF = 5, LIVE = 15000;
  /** his numbers (Dec 25). LIMIT: a question waits a minute at the most. OWED: what was missed must be right three times running. BACK: where it waits meanwhile (third in line). WON: so long for the board's word */
  const LIMIT = 60000, GRACE = 4000, OWED = 3, BACK = 2, WON = 23000, BOARD = 3600;   // (BOARD: board.js shows a new star's board 2.5 s after the house said yes: so long it may still come up)
  const now = () => (X.now ? X.now() : Date.now()), AR = (n) => String(n).replace(/\d/g, (c) => "٠١٢٣٤٥٦٧٨٩"[+c]), oops = (e) => { try { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("reading", e); } catch (x) {} };

  // ---- the things: w = a word (lv 1 = two or three letters), l = an Arabic letter, n = a number, e = an English letter (capitals first, the small ones when she knows those)
  const I = {}, L = { w: [], l: [], n: [], e: [] }, put = (k, x) => { x.k = k; I[x.id] = x; L[k].push(x.id); };
  B.words.forEach(([id, w, t, lv, said, pic]) => put("w", { id: "w-" + id, t, w: flat(w).trim(), lv, kept: "w-" + id, seek: "fw-" + id, say: "دي كلمة " + said + "!", find: "فين كلمة " + said + "؟", pic }));
  B.letters.forEach(([id, t, the, name, of, pic]) => put("l", { id: "l-" + id, t, w: flat(t).trim(), c: id, kept: "l-" + id, seek: "fl-" + id, like: "lz-" + id, say: "ده حرف " + the + "!", find: "فين حرف " + the + "؟", of: name + "، زي " + of + "!", pic }));
  B.numbers.forEach((w, i) => put("n", { id: "n-" + (i + 1), t: AR(i + 1), n: i + 1, kept: "n-" + (i + 1), seek: "fn-" + (i + 1), say: "ده رقم " + w + "!", find: "فين رقم " + w + "؟" }));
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
    l: "l|ال|ايل|الل|اال|~ل", m: "m|ام|ايم|اام|~م|~اممم|~امم", n: "n|ان|اين|انن|اان|end|~ن", o: "o|oh|او|اوو|اوه|اووه|ووو|هو", p: "p|pee|بي|بيي|به|بيه|باي", q: "q|queue|cue|كيو|كيوو|قيو|كيوي", r: "r|are|ار|ارر|اار|عار|~ر", s: "s|اس|ايس|اسس|ااس|~س", t: "t|tea|تي|تيي|تيه|طي|~ته|~ت", u: "u|you|يو|يوو|يوه", v: "v|vee|في|فيي|ڤي|فيه",
    w: "w|دبليو|دابليو|دبل يو|دابل يو|دابليوو|دبيليو|double u|double you|دبلي", x: "x|ex|اكس|ايكس|اكسس|اكث|اقس|~x", y: "y|why|واي|وااي|وايي|وى", z: "z|zed|zee|زد|زيد|زيي|زت|زاد|~زي|~ز",
  };
  // SAME: an ear (or a child of five) doesn't tell these two names apart: said for each other they are right.   MIXED: they sound alike, or the pen took one for the other: asked again, never a mistake
  const SAME = { l: ["teh tah", "hah heh", "qaf kaf"], e: ["b p"] };
  // (the families of names that end or begin alike: a small high voice's «إف» was written «ار», its «خ» «ق»)
  const MIXED = { l: ["beh teh theh hah khah reh tah zah feh heh yeh", "sin shin zein ain ghain nun", "sin shin sad theh zal zein", "sad dad dal zal zah zein", "qaf kaf alef feh khah ghain", "lam mim nun gim", "ain ghain alef", "gim hah khah", "kaf lam", "waw beh"], e: ["a e i y", "a h j k", "g j", "b c d e g p t v z", "c z s x", "f l m n r s x", "f v", "h x s", "q k u w", "o u w", "o l", "i r y"] };
  const pairs = (l) => { const o = {}; l.forEach((g) => { const a = g.split(" "); a.forEach((x) => a.forEach((y) => { if (x !== y) o[x + " " + y] = 1; })); }); return o; }, SAMEP = { l: pairs(SAME.l), e: pairs(SAME.e) }, MIXP = { l: pairs(MIXED.l), e: pairs(MIXED.e) };
  const table = (o, weak) => { const m = {}; for (const id in o) for (const f of o[id].split("|")) { if (f[0] === "~" && !weak) continue; const k = flat(f.replace("~", "")).trim(); (m[k] = m[k] || []).push(id); } return m; }, NAMED = { l: table(NAMES), e: table(ENG) }, WEAK = { l: table(NAMES, 1), e: table(ENG, 1) };   // («~كام»: enough on its own card, no proof of it on another)
  // PROPER: the one way of saying a letter that surely is that letter and nothing else: its name at school, or the letter itself as the pen writes it. Only these, said alone, are another card's answer
  // (the reviewer's point 1: «قف», «طه», «في», «دي», «كف» are words of every day that the pen also wrote for a letter: on another card they are asked again, never a mistake; «واو» is also «wow!»)
  const SURE = { b: "بي", c: "سي", g: "جي", h: "اتش|ايتش", j: "جيه|جاي", k: "كي|كيه", p: "بي", q: "كيو", r: "ار", s: "اس", t: "تي", u: "يو", w: "دبليو|دابليو", x: "اكس|ايكس", y: "واي", z: "زد|زيد" };
  const PROPER = { l: {}, e: {} }; for (const id in NAMES) PROPER.l[id] = id === "waw" ? [] : [flat(NAMES[id].split("|")[0]).trim(), I["l-" + id].w].concat(id === "zein" ? ["زاي"] : []); for (const c in ENG) PROPER.e[c] = [c].concat(SURE[c] ? SURE[c].split("|") : []);
  const FORMS = {   // a word's other ways
    "w-kora": "كوره|كره|كوورا|كورا", "w-lamoun": "ليمون|لمون|ليمونه|لمونه", "w-yad": "يد|ايد|اليد|الايد|يده|يدد", "w-rozz": "رز|ارز|روز|الرز", "w-ward": "ورد|ورده|ورده|وردي", "w-moz": "موز|موزه|موس|mozz", "w-samak": "سمك|سمكه", "w-enab": "عنب|عنبه|عناب", "w-bent": "بنت|بنوته|البنت|بند|بنتي", "w-walad": "ولد|واد|الولد|ولاد", "w-arabeya": "عربيه|عربيات|سياره|عربي", "w-tayara": "طياره|طائره|طيار", "w-otta": "قطه|بسه|اطه|عطه|قطتي",
    "w-shagara": "شجره|شجر|سجره", "w-negma": "نجمه|نجم|نجمتي", "w-gazar": "جزر|جزره", "w-toffaha": "تفاحه|تفاح|تفاحتي", "w-beida": "بيضه|بيض", "w-gebna": "جبنه|جبن", "w-asfour": "عصفور|عصفوره|عسفور|عصافير", "w-alb": "قلب|الب|قلبي|القلب", "w-alam": "قلم|الم|القلم|قلمي|علم", "w-amar": "قمر|امر|القمر|عمر", "w-erd": "قرد|ارد|القرد|كرد|أرض", "w-dobb": "دب|دوب|الدب|دبه|دوبه", "w-beit": "بيت|البيت|بيتي", "w-dik": "ديك|الديك|دي كه", "w-tag": "تاج|التاج|داج|تاك",
    "w-hout": "حوت|الحوت|هوت|حود", "w-ein": "عين|العين|عيني|عينين", "w-nar": "نار|النار", "w-bab": "باب|الباب|بااب", "w-fil": "فيل|الفيل|فييل|فيلم|في ل|فيلل", "w-saa": "ساعه|الساعه|صاعه", "w-serir": "سرير|السرير|سلير", "w-korsi": "كرسي|الكرسي|كلسي", "w-baara": "بقره|بقر|بأره|باره|بعره", "w-battikh": "بطيخ|بطيخه|البطيخ", "w-asad": "اسد|الاسد|أسد", "w-kalb": "كلب|كلبه|الكلب|كالب", "w-laban": "لبن|اللبن|لبان", "w-bahr": "بحر|البحر|بهر", "w-matar": "مطر|مطره|المطر|متر", "w-garas": "جرس|الجرس|جرص", "w-eish": "عيش|العيش|ايش",
    "w-namla": "نمله|النمله", "w-nahla": "نحله|نحل|النحله", "w-batta": "بطه|بط|البطه|باته", "w-baba": "بابا|بابي|باب ا", "w-mama": "ماما|مامي|مام ا|مامه", "w-shams": "شمس|الشمس|سمس", "w-gamal": "جمل|الجمل|جميل",
    "w-malh": "ملح|الملح", "w-ab": "اب|الاب", "w-omm": "ام|الام", "w-okht": "اخت|الاخت|اختي", "w-naml": "نمل|النمل",
  };
  const FILL = /^(?:يا|فريده|فريد|ده|دا|دي|هي|هو|هيا|اه|اها|ايوه|ايوا|يعني|طب|طيب|بس|كلمه|الكلمه|حرف|الحرف|رقم|الرقم|مكتوب|مكتوبه|اسمه|اسمها|بقي|انا|عارفه|عارف|عارفاه|كده|اهو|اهي|اهه|ام+|م+|ه+م+|خلاص|صح|انجليزي|بالانجليزي|الانجليزي|عربي|بالعربي|بتاع|بتاعت|الـ|ال|زي|و|هنا|دلوقتي|تبقي|يبقي|عايز|عايزه|اقول|بقول|قلت|قولت|كمان|هيه|هييه|ياي|استني|استنوا|اصبري)$/;
  // PLAIN: the words an answer is given in («ده حرف الميم», «رقم خمسة»). Anything else beside it («عايزة خمسة», «الساعة تمانية», «هاتي اتنين») and it is a sentence about something, never a clear answer
  const PLAIN = /^(?:يا|فريده|فريد|ده|دا|دي|هي|هو|اه|ايوه|ايوا|يعني|طب|طيب|كلمه|الكلمه|حرف|الحرف|رقم|الرقم|مكتوب|مكتوبه|اسمه|اسمها|انجليزي|بالانجليزي|الانجليزي|عربي|بالعربي|الـ|ال)$/;
  const LOST = / (?:مش (?:عارف\S*|فاكر\S*|فاهم\S*)|معرفش|ماعرفش|ما اعرفش|معرفوش|ماعرفوش|معرفهوش|معرفهاش|ناسي\S*|نسيت\S*|نسيتها|نسيته|قوليلي انتي|قولي انتي|قوليها انتي|قوليه انتي|ساعديني|ساعدينا|صعب|صعبه|صعبه اوي|غلبتيني) /;
  // she hums while she thinks («اممم»), sighs, laughs: no answer.   SMALL: a letter's name that is also a little word of every day: alone it is never a sure other answer
  const HUM = /^(?:ا?م{2,}|ه+م+|اه+|ا{2,}|هه+|اهه+|اوف+)$/, SMALL = /^(?:با|تا|ثا|خا|را|طا|ظا|فا|ا|اه|اي|ايي|ايه|اييه|يي|يه|ييه|ي|يا|هي|هيه|ها|هه|ه|هو|او|اوو|اوه|اووه|و|وا|وو|ووو|لا|ال|ان|انن|اان|ام|في|فيه|فيي|ف|ده|دي|ديه|به|ب|ته|ت|م|ن|ل|ر|ع|ح|حا|حه|خه|ره|hi|hey|you|oh|are|end|be|i|a|see|why|okay|1000)$/;
  const AGAIN = / (?:(?:ده|دي|دا) ايه|ايه (?:ده|دي|دا)|عيدي|قولي تاني|قوليها تاني|مسمعتش|ماسمعتش|مش سامع\S*|بتقولي ايه|اعمل ايه|نعمل ايه) |^ (?:(?:يا|فريده) )*(?:نعم|ها) $/;
  // her own question said back to her («ده حرف إيه؟», «إيه ده؟»): on the card of the A, the E or the I its «إيه» sounds like the answer, and is none (the reviewer's point 4)
  const ASKS = / (?:ده|دي|دا|حرف|الحرف|اسمه|اسمها|رقم|كلمه) (?:\S+ )?ايه | ايه (?:ده|دي|دا|هو|هي|الحرف|اسمه|اسمها) /;
  const baby = (w) => w.replace(/^(?:ال)(?=\S{2})/, "").replace(/[شصث]/g, "س").replace(/[رغ]/g, "ل").replace(/[قكءعا]/g, "ا").replace(/[ذظضز]/g, "د").replace(/ط/g, "ت").replace(/[حخ]/g, "ه").replace(/(.)\1+/g, "$1");
  function off(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; let r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const s = [i]; for (let k = 1; k <= b.length; k++) s[k] = Math.min(r[k] + 1, s[k - 1] + 1, r[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); r = s; } return r[b.length]; }
  const formsOf = (id) => (FORMS[id] ? FORMS[id].split("|").map((x) => flat(x).trim()) : [I[id].w, "ال" + I[id].w]);
  // WORDS: every way of every word → its card.   MAIN: the word as it is written on the card → its card: only that one, said alone, is another card's answer (the reviewer's point 2)
  const WORDS = {}, MAIN = {}; L.w.forEach((id) => { MAIN[I[id].w] = id; formsOf(id).forEach((f) => { if (!WORDS[f] || I[id].w === f) WORDS[f] = id; }); });
  const HOME = /^(?:ماما|بابا|بنت|ولد|بيت|باب|نار|يد|ايد|عين|نجمه|ساعه)$/;   // said all day in a house with children (and in this very game): heard alone they are no answer to another card
  const NUM = ["", "واحد|واحده|وحده|وحد|one|1", "اتنين|اثنين|اتنيين|تنين|two|2", "تلاته|ثلاثه|تلات|تلاتا|three|3", "اربعه|اربع|اربعا|four|4", "خمسه|خمس|خمسا|five|5", "سته|ست|ستا|six|6", "سبعه|سبع|سبعا|seven|7", "تمانيه|ثمانيه|تمنيه|تمانيا|تمن|تماني|eight|8", "تسعه|تسع|تسعا|nine|9", "عشره|عشر|عشرا|ten|10",
    "حداشر|احداشر|حضاشر|حداشره|احدي عشر|eleven|11", "اتناشر|اطناشر|اثناشر|اتناشره|اثني عشر|twelve|12", "تلتاشر|تلاتاشر|تلطاشر|ثلاثتاشر|تلتطاشر|تلاتاشره|thirteen|13", "اربعتاشر|اربعطاشر|اربتاشر|fourteen|14", "خمستاشر|خمسطاشر|خمساشر|fifteen|15", "ستاشر|سطاشر|سته عشر|sixteen|16", "سبعتاشر|سبعطاشر|سباعتاشر|seventeen|17", "تمنتاشر|تمانتاشر|تمنطاشر|تمنتاشره|eighteen|18", "تسعتاشر|تسعطاشر|nineteen|19", "عشرين|عشرون|العشرين|twenty|20"].map((x) => x.split("|"));
  // the number's English name is right too (she has them at school), also as the pen writes it in Arabic letters: enough on its own card, no proof of it on another
  const NUMEN = {}; ["", "ون|وان", "تو|توو", "ثري|سري|تري", "فور", "فايف", "سيكس|سكس", "سفن|سيفن", "ايت", "ناين", "تن", "اليفن|ايليفن|الفن", "تويلف|تولف", "ثيرتين|سيرتين|ثرتين", "فورتين", "فيفتين", "سيكستين|سكستين", "سفنتين|سيفنتين", "ايتين", "ناينتين", "توينتي|تونتي|توانتي"].forEach((x, i) => { if (x) x.split("|").forEach((f) => { NUMEN[f] = i; }); });
  const numOf = (w) => { w = w.replace(/[٠-٩]/g, (c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c)); for (let i = 1; i < NUM.length; i++) if (NUM[i].includes(w) || NUM[i].includes(w.replace(/^ال/, ""))) return i; return 0; };
  const NEAR = { 7: [9, 17], 9: [7, 19], 6: [16], 16: [6, 17, 18], 17: [7, 16, 18, 19], 18: [8, 16, 17, 19], 19: [9, 17, 18], 8: [18], 11: [12, 1], 12: [11, 2], 13: [3, 14], 14: [4, 13, 15], 15: [5, 14], 1: [11], 2: [12], 3: [13], 4: [14], 5: [15], 10: [20], 20: [10] };
  /** what is it, said by the child, to the card c = {id, name?}: {r: "right" | "clear" (surely another one: id) | "mixed" (another one, and an ear may be wrong: id) | "unsure" (a word, a noise: nobody knows) |
   *  "lost" | "again" | "think" | "talk" (it isn't an answer)}. whole = these are all the words (a letter's name is short: it is judged only then) */
  function judge(c, txt, whole) {
    const r = judge1(c, txt, whole), t = flat(txt); if (!whole) return r;
    if (r.r === "right" && !r.soft) return ASKS.test(t) ? { r: "again" } : r;
    return LOST.test(t) ? { r: "lost" } : AGAIN.test(t) || ASKS.test(t) ? { r: "again" } : r;
  }
  function judge1(c, txt, whole) {
    // «ثانية واحدة» is no «واحد»
    const t = flat(txt).replace(/ (?:ثانيه|دقيقه|لحظه|مره|واحده|كل|ولا|حاجه|اي) (?:واحده?)(?= )/g, " طيب"), all = t.trim().split(" ").filter(Boolean); if (!all.length) return { r: "" };
    const k = c.id === ME ? "me" : I[c.id].k, short = all.length <= 4, mine = k === "w" ? formsOf(c.id) : [], w = all.filter((x) => !FILL.test(x) || mine.includes(x));   // («أم» is a hum everywhere but on its own card)
    /** nothing but the answer was said: one word, and the words an answer is given in */
    const bare = all.filter((x, i) => !PLAIN.test(x) && !HUM.test(x) && x !== all[i - 1]).length === 1;
    if (k === "me" && all.length < 4 && !all.includes("ايه") && all.includes(flat(c.name || "").trim())) return { r: "right" };   // (a name can be a little word too: «هنا», «نور», «ملك»)
    if (k === "me" || k === "w" || k === "n") { if (!w.length || w.every((x) => HUM.test(x))) return { r: whole ? "think" : "" }; }
    if (k === "me") return own(c, t, w, whole, bare);
    if (k === "n") {
      const l = w.flatMap((x) => (/^(?:1?234?5?6?7?8?9?|١?٢٣٤?٥?٦?٧?٨?٩?)$/.test(x) && x.length > 2 ? [...x] : [x])).map(numOf).filter(Boolean), n = I[c.id].n, last = l[l.length - 1]; if (last === n && (whole || n > 10 || l.length > 1)) return { r: "right" }; if (!whole) return { r: "" };
      if (!l.length && w.length <= 2 && w.some((x) => NUMEN[x] === n)) return { r: "right" }; if (n > 9 && w.length === 1 && /^\d{3,}$/.test(w[0]) && w[0].endsWith(String(n))) return { r: "right", soft: 1 };   // («519»: the number before it, and this one)
      // (the reviewer's point 3: one number in a sentence, «هاتي اتنين», «الساعة تمانية», «عايزة خمسة», is a talk about something: only the number alone is an answer)
      if (l.length && w.length - l.length <= 2) return l.length > 1 && l.every((x, i) => x === i + 1) && last < n ? { r: "think" } : l.includes(n) || l.length > 1 || !bare ? { r: "unsure" } : (NEAR[n] || []).includes(last) ? { r: "mixed", id: "n-" + last } : { r: "clear", id: "n-" + last };
    } else if (k === "w") {
      const f = mine, j = w.join(""), hit = (x) => f.includes(x) || f.includes(x.replace(/^و?(?:ال|بال|لل|ل)?(?=\S{2})/, "")); if (w.some(hit) || (w.length > 1 && w.length < 5 && f.includes(j))) return { r: "right" }; if (!whole) return { r: "" };
      const me = baby(I[c.id].w), d = (x) => Math.min(...f.map((y) => off(baby(x), baby(y)))), near = w.length <= 3 ? Math.min(9, ...w.concat(j).filter((x) => x.length > 1).map(d)) : 9, other = w.map((x) => WORDS[x] || WORDS[x.replace(/^ال/, "")]).filter((id) => id && id !== c.id);
      // another card's word: a mistake only when it is that card's own word, alone («سمكة», «عمر», «جميل» are near it or names of every day: asked again), and a word of three letters at
      // least («أب», «دب», «رز»: the pen writes two letters for many a little noise)
      if (other.length === 1 && w.length === 1) { const o = other[0]; return HOME.test(I[o].w) || I[o].w.length < 3 || MAIN[w[0].replace(/^ال(?=\S{2})/, "")] !== o || !bare ? { r: "unsure" } : off(baby(I[o].w), me) <= 1 ? { r: "mixed", id: o } : { r: "clear", id: o }; }
      if (!other.length && near <= (me.length > 3 ? 1 : me.length > 2 ? .5 : 0)) return { r: "right" }; if (!other.length && w.length === 1 && near <= 1 && me.length > 2) return { r: "right", soft: 1 };
    } else {
      const e = k === "e", P = e ? "e" : "l", T = NAMED[P], me = I[c.id].c, x = !w.length || (e && all.join(" ") === "ده") ? all.filter((y) => !/^(?:يا|فريده|حرف|الحرف|كلمه)$/.test(y)) : w, one = x.filter((y, i) => y !== x[i - 1]), j = [one.join(" "), one.join(""), ...(one.length > 1 && one.length < 4 ? one : [])];
      const own1 = [...one, ...j].some((y) => (WEAK[P][y] || WEAK[P][y.replace(/^ال(?=\S{2})/, "")] || []).includes(me)); if (own1 && x.length < 5 && (whole || (one.length === 1 && one[0].length > 3))) return { r: "right" };
      if (!e) { const says = w.map((y) => WORDS[y] || WORDS[y.replace(/^ال/, "")]).filter(Boolean), by = B.letters.find((l) => l[0] === me); if (w.some((y) => flat(by[4]).trim() === y || "ال" + flat(by[4]).trim() === y)) return { r: "right" }; if (says.length && w.length <= 2 && !HOME.test(I[says[0]].w) && !T[w[0]]) return I[says[0]].w[0] === I[c.id].w ? { r: "right" } : whole ? { r: "unsure" } : { r: "" }; }
      const lk = (y) => T[y] || T[y.replace(/^ال(?=\S{2})/, "")], inside = j.map(lk).filter(Boolean), alone = j.slice(0, 2).map(lk).filter(Boolean); if (!whole) return { r: "" };
      if (x.every((y) => HUM.test(y)) || (one.length > 1 && one.every((y) => /^[مهاوآ]+$/.test(y)))) return { r: "think" };
      // (the reviewer's point 1: a letter's name inside other words, «في المطبخ», «تي شيرت», «ده واو»: nobody knows; another letter's is a mistake only as its proper name, alone)
      if (alone.length && w.length <= 3) {
        const h = alone[0], pre = e ? (I[c.id].small ? "s-" : "e-") : "l-", said = one.join("").replace(/^ال(?=\S{2})/, ""); if (h.some((o) => SAMEP[P][o + " " + me])) return { r: "right", soft: 1 };
        const o = h.find((q) => MIXP[P][q + " " + me]), sure = h.find((q) => PROPER[P][q].includes(said)), thing = e && all.length > 1 && all[all.length - 1] !== said && !!T[all[all.length - 1]];   // («اتش دي», «سي دي»: a thing's name, not «دي اتش»)
        return o || !sure || !bare || thing || x.every((y) => SMALL.test(y)) ? { r: "mixed", id: pre + (o || h[0]) } : { r: "clear", id: pre + sure };
      }
      if (inside.length && w.length <= 3) return { r: "unsure" };
    }
    return short && w.length <= 2 && !(all.length > 2 && w.every((x) => x.length > 2) && w.length > 1) ? { r: "unsure" } : { r: "talk" };   // («عايزة أشرب مية» is no answer at all)
  }
  /** her own name: any way of writing it that is near enough; «ده اسمي», «أنا» are right too */
  function own(c, t, w, whole, bare) {
    const n = flat(c.name || "").trim(), f = baby(n); if (/ (?:اسمي|ده انا|دي انا) /.test(t) || w.some((x) => x === n || x === "ال" + n) || w.join("") === n.replace(/ /g, "")) return { r: "right" }; if (!whole) return { r: "" };
    const d = Math.min(9, ...w.concat(w.join("")).map((x) => off(baby(x), f))); if (w.length <= 3 && d <= Math.max(1, Math.floor(f.length / 2))) return { r: "right", soft: 1 };
    const o = w.length === 1 && MAIN[w[0].replace(/^ال(?=\S{2})/, "")]; if (o && bare && !HOME.test(I[o].w) && I[o].w.length > 2) return { r: "clear", id: o }; return w.length <= 2 ? { r: "unsure" } : { r: "talk" };
  }

  // ---- what each child knows, on this tablet only (the page's own store: it outlives her updates), by the child's number and never a name:
  //      {v: 2, note, p: {pid: {n: rounds begun, d: the day of the last one, q: {l, w, n, e: the queue of that kind, its head first}, k: {id: [times right, right answers still owed]}}}}
  let M = { v: 2, p: {} }; const today = () => Math.floor((now() + 2 * 3600000) / DAY), KINDS = ["l", "w", "n", "e"];
  /** what build 101 kept ({pid: {n, k: {id: [right, round, rests till, missed]}}}) is read once: what she had right is behind, what she had missed is owed */
  function old(o) { const m = { v: 2, p: {} }; if (!o || typeof o !== "object") return m; for (const pid in o) { const x = o[pid]; if (!x || typeof x !== "object" || !x.k || typeof x.k !== "object") continue; const k = {}; for (const id in x.k) { const a = x.k[id]; if ((I[id] || id === ME) && Array.isArray(a)) k[id] = [Math.max(0, +a[0] || 0), a[3] ? OWED : 0]; } m.p[pid] = { n: +x.n || 0, d: 0, q: {}, k }; } return m; }
  const load = () => { let o = null; try { o = JSON.parse(W.localStorage.getItem(KEY) || "null"); } catch (e) {} M = o && typeof o === "object" && o.v === 2 && o.p && typeof o.p === "object" ? o : old(o); }, save = () => { try { W.localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) {} };
  const of = (pid) => { const p = pid || "-", m = M.p[p] && typeof M.p[p] === "object" ? M.p[p] : (M.p[p] = { n: 0, d: 0, q: {}, k: {} }); if (!m.k || typeof m.k !== "object") m.k = {}; if (!m.q || typeof m.q !== "object") m.q = {}; m.n = Math.max(0, Math.floor(+m.n || 0)); m.d = +m.d || 0; return m; };
  const had = (m, id) => !!(m.k[id] && m.k[id][0] > 0), owes = (m, id) => (m.k[id] ? +m.k[id][1] || 0 : 0), played = (pid) => { const m = M.p[pid || "-"]; return !!m && m.d === today(); };
  /** what is in play for this child. From the first day: every Arabic letter, every number (a child of the first year: to ten), the English capitals, the words of two or three letters.
   *  The small English letters when she has had 22 capitals right; the longer words when she has had every short one right. Her own name is one of the words, with those of its length */
  function deck(m, k, kg, name) {
    if (k === "l") return L.l.slice(); if (k === "n") return L.n.filter((id) => !(kg === 1 && I[id].n > 10));
    if (k === "e") { const big = L.e.filter((id) => !I[id].small); return big.filter((id) => had(m, id)).length >= 22 ? L.e.slice() : big; }
    const n = flat(name || "").trim(), no1 = n ? MAIN[n] || "" : "", short = L.w.filter((id) => I[id].lv === 1 && id !== no1), all = short.every((id) => had(m, id)), few = n.length <= 3;   // (a child called by one of the words has that word once: as her name)
    return (n && few ? [ME] : []).concat(short, all ? (n && !few ? [ME] : []).concat(L.w.filter((id) => I[id].lv !== 1 && id !== no1)) : []);
  }
  /** the queue of one kind, its head first, as it stands now. What is in play and not in it yet comes in among the first ones, one new and one old, behind what she owes (it was never asked:
   *  it isn't behind what she has had right) */
  function line(m, k, kg, name) {
    const d = deck(m, k, kg, name), was = (Array.isArray(m.q[k]) ? m.q[k] : []).filter((id, i, a) => d.includes(id) && a.indexOf(id) === i), fresh = K.shuffle(d.filter((id) => !was.includes(id)));
    if (!was.length) { const rank = (id) => (owes(m, id) ? 0 : had(m, id) ? 2 : 1); return (m.q[k] = fresh.map((id, i) => [id, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map((x) => x[0])); }
    let at = 0; was.forEach((id, i) => { if (owes(m, id)) at = i + 1; }); const out = was.slice(0, at), rest = was.slice(at); while (fresh.length || rest.length) { if (fresh.length) out.push(fresh.shift()); if (rest.length) out.push(rest.shift()); } return (m.q[k] = out);
  }
  /** the queue after an answer. right: to the tail; what she owes: one less, and third in line till all three are paid. wrong (or the clock on her silence): she owes three, and it is first in
   *  line. back (nobody heard her): third in line, and nothing else changes */
  function settle(m, id, how) {
    const k = kindOf(id), l = Array.isArray(m.q[k]) ? m.q[k] : (m.q[k] = []), i = l.indexOf(id), a = Array.isArray(m.k[id]) ? m.k[id] : (m.k[id] = [0, 0]); if (i >= 0) l.splice(i, 1);
    if (how === "wrong") { a[1] = OWED; l.unshift(id); } else if (how === "right") { a[0] = Math.min(9999, (+a[0] || 0) + 1); a[1] = Math.max(0, (+a[1] || 0) - 1); if (a[1] > 0) l.splice(Math.min(BACK, l.length), 0, id); else l.push(id); } else l.splice(Math.min(BACK, l.length), 0, id);
  }
  /** the first in line of this kind that may come now: not one of these already (an English letter: neither big nor small), her name only when it can stand on a card */
  function first1(m, k, used, kg, name) {
    const same = (id) => used.some((o) => o === id || (o !== ME && id !== ME && I[o].k === "e" && I[id].k === "e" && I[o].c === I[id].c)), ok = (id) => !same(id) && (id !== ME || !!name);
    return (Array.isArray(m.q[k]) ? m.q[k] : []).find((id) => (I[id] || id === ME) && ok(id)) || deck(m, k, kg, name).find(ok) || "";
  }
  const MIX = [{ w: 2, l: 2, n: 1 }, { w: 2, l: 1, n: 2 }, { w: 1, l: 2, n: 2 }];
  /** the ten questions of a round. kind "" = the star round: five Arabic (a letter, a word and a number at least) and five English letters, mixed, never three of one tongue running; "ll" = the
   *  same with letters only; "w" | "l" | "n" | "e" = practice of one kind. Each one is the head of its kind's queue. first = the one she has just missed: second or third, never the very next */
  function plan(pid, kind, name, first, kg) {
    const m = of(pid), star = !kind || kind === "ll", eng = (k) => k === "e"; KINDS.forEach((k) => line(m, k, kg, name)); if (first && !(first === ME ? !!name : !!I[first]) ) first = "";
    const kf = first ? kindOf(first) : "", mix = kind === "ll" ? { l: HALF } : MIX[m.n % MIX.length]; let s = star ? KINDS.flatMap((k) => Array(eng(k) ? HALF : mix[k] || 0).fill(k)) : Array(TEN).fill(kind);
    if (star) for (let i = 0; i < 600; i++) { s = K.shuffle(s); if (s.some((k, j) => j > 1 && eng(k) === eng(s[j - 1]) && eng(k) === eng(s[j - 2]))) continue; if (!kf || !s.includes(kf) || (s[0] !== kf && (s[1] === kf || s[2] === kf))) break; }
    const at = !kf || !s.includes(kf) ? -1 : !star ? 1 + K.int(2) : s[1] === kf ? 1 : s[2] === kf ? 2 : s.indexOf(kf), out = [];
    s.forEach((k, j) => { const used = out.concat(at >= 0 ? [first] : []); out.push(j === at ? first : first1(m, k, used, kg, name) || L[k].find((id) => !used.includes(id)) || L[k][0]); }); return out;
  }
  /** three cards for the finger: the one asked for and two of its kind that neither sound nor look like it */
  function three(id, m, kg, name) {
    if (id === ME) return K.shuffle([ME].concat(K.shuffle(deck(m, "w", kg, name).filter((o) => o !== ME)).slice(0, 2)));
    const x = I[id], P = SAMEP[x.k], alike = (o) => (x.k === "l" || x.k === "e" ? !!P[I[o].c + " " + x.c] || I[o].c === x.c || (x.k === "e" && !!MIXP.e[I[o].c + " " + x.c]) : x.k === "n" ? (NEAR[x.n] || []).includes(I[o].n) : off(baby(I[o].w), baby(x.w)) <= 1);
    const pool = K.shuffle(deck(m, x.k, kg, name).filter((o) => o !== id && o !== ME && I[o].small === x.small)), more = K.shuffle(L[x.k].filter((o) => o !== id && I[o].small === x.small)), out = [];
    for (const o of pool.concat(more)) { if (out.length >= 2) break; if (!out.includes(o) && !alike(o) && out.every((q) => I[q].c === undefined || I[q].c !== I[o].c)) out.push(o); } return K.shuffle([id].concat(out));
  }
  load();

  // ---- the wish for it, in their words: → {k: "" the star round | "ll" the letters of both | "w" | "l" | "n" | "e" practice of one kind} or null. (Its patterns are made once: the reviewer's note)
  const alt = (l) => "(?:" + l.join("|") + ")", PLAY = "(?:نلعب|العب|العبي|تلعب|تلعبي|لعبه|العاب|نلعبها|يلا|تعالي|هيا)";
  // asked of her for somebody · said of oneself («اتعلم») · «وريني» (said of everything). «خلي» is one of them only when somebody is to say or read («خلي البنت تقرا»): «خلي بالك من الأرقام» is none
  const T_HER = "علميني|علمينا|علميها|علميه|علميهم|علمي|تعلميني|تعلمينا|تعلمي|نتعلم|تتعلم|ذاكري|ذاكريلي|ذاكريلها|ذاكريله|نذاكر|تذاكري|سمعيلي|سمعيلنا|سمعيلها|سمعيله|سمعي|تسمعيلي|اسالينا|اساليني|اساليها|اساليه|اسالي|اختبريني|اختبريها|اختبريه|امتحنيني|امتحنيها|امتحنيه|راجعي|راجعيلي|راجعيلها|نراجع|وريها|وريه|وريهم|طلعيلي|هاتيلي|خليها|خليه|خليهم|راجعيلهم|سمعيلهم|اساليهم|ذاكريلهم".split("|"), T_ME = ["اتعلم", "اذاكر"], T_SHOW = ["وريني", "ورينا", "وري"], TEACH = alt(T_HER.concat(T_ME, T_SHOW));
  const LETS = / خلي (?=(?:\S+ ){0,2}?(?:ه|ح|ب)?[تي](?:قرا|قول|تعلم|ذاكر|عرف|نطق|جاوب|لعب))/g;
  // … and a grown-up who asks for the child («هات الحروف بالإنجليزي وهي تقول لك اسم الحرف», Dec 24, 22:02: nothing began, and she only talked of it). «هات» is said of everything: only with the letters
  // («حروف» is hardly ever said of anything else), or when it is told that a child will say them, or that they are easy ones. BARE: nothing but the things themselves («الحروف والصور»)
  const FETCH = "(?:هات(?:ي|لها|له|لهم|لنا|يلها|يله|يلهم|يلنا)?|طلعي?(?:لها|له|لهم|لنا)?|اعرضي?(?:لها|له|لهم|لنا)?|افتحي?(?:لها|له|لهم|لنا)|شغلي?(?:لها|له|لهم|لنا)|حطي?(?:لها|له|لهم|لنا)|قولي?(?:لها|له|لهم)|ابد[اي]\\S{0,2}|نبد[اي]|جربي?|نجرب)";
  const KID = / (?:و)?(?:هي|هو|هم|هما|هيا|البنت|البنات|الولد|الواد|العيال|الاولاد|الاطفال) (?:ه|ح)?[تي](?:قول|قرا|نطق|رد|جاوب|عرف|كرر|سمع)\S* | (?:معاها|معاه|معاهم) | (?:ال)?(?:كلمات|حروف|ارقام) (?:ال)?(?:سهل\S*|بسيط\S*|صغير\S*|اطفال|للاطفال|للعيال|عيال) /;
  const BARE = /^ (?:(?:يا|فريده|طب|طيب|يلا|بقي|كمان|لو|سمحتي|من|فضلك|عايزين|عايزه|عايز|سوا|دلوقتي|ممكن) )*(?:ال)?(?:حروف|ابجديه)(?: (?:و?(?:ال)?(?:حروف|كلمات|ارقام|صور|انجليزي|عربي|ابجديه)|بال(?:صور|انجليزي|عربي|كلمات|ارقام)|يا|فريده|بقي|كمان|لو|سمحتي|من|فضلك|سوا|دلوقتي|بس|سهله|السهله|يلا|طب))* $|^ (?:(?:يا|فريده|طب|يلا) )*(?:ال)?(?:كلمات|ارقام|صور) و(?:ال)?حروف(?: (?:و?(?:ال)?(?:كلمات|ارقام|صور)|يا|فريده|بقي|لو|سمحتي))* $/;
  const THING = [["l", "(?:ال)?(?:حروف|ابجديه|هجاء|الف باء)|(?:ال)?حرف(?! الجر)"], ["w", "(?:ال)?(?:كلمات|كلمه)"], ["n", "(?:ال)?(?:ارقام|نمر)|(?:ال)?رقم(?! )"], ["r", "(?:ال)?(?:قرايه|قراءه)|(?:ا|ن|ت|ي)قرا\\S{0,2}|(?:ال)?تعليمي\\S*|kg ?2?|كي جي"], ["e", "(?:ال|بال)?(?:انجليزي|انجليش|انجلش)|abc|a b c|english"], ["s", "(?:ال)?عشر(?:ه)? (?:اسئله|اساله)|(?:علي )?(?:ال)?نجمه"]];
  const pre = (w) => new RegExp(" (?:و|ب|ف|في )?(?:" + w + ")(?= )"), THINGS_RE = THING.map(([k, r]) => [k, pre(r)]), PLAY_RE = pre(PLAY), HER_RE = pre(alt(T_HER)), ME_RE = pre(alt(T_ME)), SHOW_RE = pre(alt(T_SHOW));
  const FETCH_RE = new RegExp(" (?:و)?" + FETCH + "(?: \\S+){0,4}? (?:و|ب|ف|في )?(?:ال)?(?:حروف|كلمات|ارقام)(?= )"), NEAR_RE = new RegExp(" (?:" + PLAY + "|" + TEACH + ")(?: \\S+){0,5}? (?:و|ب|ف|في )?(?:" + THING.map((x) => x[1]).join("|") + ")(?= )");   // («العبي مع … حروف»، «علمي البنت تقرا»: the thing comes right after the asking, or a name between them)
  // (English WORDS are not this game: «نتعلم كلمات إنجليزي جديدة» is a talk with her)
  const NOWISH = / (?:مش (?:عايز\S*|عاوز\S*|واضح\S*|فاهم\S*)|بلاش|كفايه|كان|كانت|كانوا|كنت|كنا|امبارح|زمان|بعدين|بكره|بعد|قبل|لما|رساله|رسايل|الرساله|الرسايل|واتساب|ايميل|تليفون|التليفون|موبايل|الموبايل|باسورد|السر|سر|جريده|الجريده|جرايد|الجرايد|قران|القران|الخبر|خبر|اخبار|الاخبار|قصه|القصه|حدوته|كتابي|الكتاب|المدرسه|مدرسه|الحضانه|كيبورد|الكيبورد|حساب|الحساب|معني|معناها|ترجم\S*|اكتب\S*|تكتب\S*|ابعت\S*|اغنيه|اغاني|غني\S*|نغني|شغلي|فيلم|كرتون|الشغل|مبيعات|المبيعات|عربيه|العربيه|كهربا|عداد|فاتوره|اتصل\S*|كلم(?:ي|ها|ه|هم|ني)|عليها النجمه|اديني|اديها|اديله|لوحه|اللوحه|كام نجمه|شطبي|امسحي|(?:ال)?(?:كلمات|كلمه|كلام|جمل|جمله) (?:بال|ال)?انجليزي) /;
  function wish(txt, near1) {
    const t = flat(txt).replace(/ (?:ال)?انجلي?زيه? /g, " انجليزي ").replace(LETS, " خليها "), w = t.trim().split(" "); if ((w.length < 2 && !near1) || w.length > 16 || NOWISH.test(t)) return null; const tongue = / (?:عربي|العربي|بالعربي) /.test(t);
    const h = {}; for (const [k, r] of THINGS_RE) if (r.test(t)) h[k] = 1; const n = ["l", "w", "n"].filter((k) => h[k]).length, play = PLAY_RE.test(t), her = HER_RE.test(t), me = ME_RE.test(t), show = SHOW_RE.test(t), teach = her || me || show, want = / (?:عايز\S*|عاوز\S*|عيز\S*|نفسي|ممكن) /.test(t); if (!Object.keys(h).length) return null;
    const kinds = () => (h.e ? { k: h.w || h.n || (h.r && !h.l) || tongue ? (h.l && !h.w && !h.n ? "ll" : "") : "e" } : n > 1 ? { k: "" } : { k: h.l ? (tongue ? "l" : "ll") : h.w ? "w" : h.n ? "n" : "" });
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
  const sees = (q) => { const id = who(); if (id) q.saw[id] = (q.saw[id] || 0) + 1; }, pidOf = (q) => Object.keys(q.saw).sort((a, b) => q.saw[b] - q.saw[a])[0] || q.pid;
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
  /** the last two answers, said once more: no answer to this card */
  const before = (q, txt) => q.l.slice(Math.max(0, q.i - 2), Math.max(0, q.i)).some((c) => judge(named(q, c), txt, true).r === "right"), named = (q, c) => (c.id === ME ? { id: ME, name: q.name } : c);
  /** ten questions: which, in what order, and which of them are for the finger from the start (two, three in practice: never the first, never the one she missed or still owes: those she says) */
  function deal(q, first) {
    const pid = pidOf(q), m = of(pid), l = plan(pid, q.kind, q.name, first, q.kg).map((id) => ({ id }));
    K.shuffle(l.slice(1).filter((c) => c.id !== first && !owes(m, c.id))).slice(0, q.star ? 2 : 3).forEach((c) => { c.way = "find"; }); q.l = l; q.i = -1; q.got = 0; q.back = 0; q.put = []; save();
  }
  function begin() { const q = q0(), m = of(pidOf(q)); m.n++; m.d = today(); q.n = m.n; save(); S.rounds++; ask(0); }
  function ask(i) {
    const g = X.state, q = g.q, c = q.l[i]; q.i = i; q.st = "ask"; q.qn = (q.qn || 0) + 1; q.un = q.back = q.loud1 = q.v0 = q.v1 = q.t0 = q.nudged = q.spoke = q.pic = q.dots = 0; q.hit = q.bad = q.part = ""; q.at = g.good = g.at = now(); q.over = T().his && T().his() ? 1 : 0; sees(q);
    if (!c.way) c.way = "say"; if (deaf() || q.noisy > 1 || q.deaf > 1) c.way = "find"; if (c.way === "find" && !c.three) c.three = three(c.id, of(pidOf(q)), q.kg, q.name); step(asking(q)); paint();
    const nx = q.l[i + 1]; if (nx && nx.id !== ME) warm([I[c.id === ME ? nx.id : c.id].kept, I[nx.id].kept, I[nx.id].like || "", nx.way === "find" ? I[nx.id].seek : ""].filter(Boolean));
  }
  const asking = (q) => { const c = card(q); if (c.way === "find") return [c.id === ME ? whereHer(q) : seek(c.id)]; const k = c.id === ME ? "w" : I[c.id].k; return [k === "e" && /^[aei]$/.test(I[c.id].c) ? say("q-a", 1) : q.i ? say("q-" + k) : say("q-" + k, k === "e" ? 2 : 1)]; };
  const THINGS = { fil: "elephant", asad: "roar", otta: "meow", kalb: "bark", batta: "duck", baara: "cow", kharouf: "sheep", hosan: "horse", erd: "monkey", dik: "rooster", asfour: "bird", dofda: "frog", nahla: "bee", nar: "fire", bahr: "waves", matar: "rain", garas: "doorbell", bab: "doorshut", saa: "ticktock", moftah: "keys", arabeya: "carpass", tayara: "plane", alb: "heartbeat", samak: "splash", hout: "splash", toffaha: "crunch", gazar: "crunch", alam: "pencil", kora: "bounce", eish: "crunch" };
  /** that is it: at once, before a word of hers: the mark, the star, a sound, a happy move of her face, and now the picture and the thing's own sound; then her «برافو» and what it is */
  function yes(by) {
    const g = X.state, q = g.q, c = card(q), x = I[c.id]; q.st = "yes"; q.hit = c.id; q.pic = 1; q.dots = x && x.k === "n" && x.n <= 10 ? 1 : 0; q.got++; q.mute = q.dull = 0; q.undo = null; q.deaf = by === "voice" ? 0 : Math.min(q.deaf || 0, 1); S.right++; if (by === "finger") S.touch++; K.right(""); g.good = g.at = now();
    settle(of(pidOf(q)), c.id, "right"); save(); sfx(q.got % 5 ? "ding" : "twinkle", { vol: .8 }); const own1 = x && x.k === "w" && THINGS[c.id.slice(2)]; if (own1) sfx(own1, { vol: .5, ms: 1600, at: now() + 420 }); react("yes");
    const l = c.id === ME ? [sex() === 2 ? bravo() : fm("name")] : [bravo(), x.like ? [x.like, x.of] : it(c.id)]; if (q.star && q.got === HALF) l.push(say("half")); else if (q.star && q.got === TEN - 1) l.push(say("one")); step(l); paint();
  }
  /** that is not it, for sure: another card's name, a finger on another card, «مش عارفة», or the minute over on not a word (why = "time"). The star flies off, she shows and says the right one
   *  once, and ten others begin with it second or third. In practice nothing is lost: it comes back three questions later. The minute over on silence twice running: nobody is there any
   *  more: the game ends, and what the queue was told of the first of the two is taken back (she walked away: she didn't miss it; the reviewer's point 5) */
  function no(id, why) {
    const g = X.state, q = g.q, c = card(q), x = I[c.id], pid = pidOf(q), m = of(pid), k = kindOf(c.id), silent = why === "time";
    if (silent && q.mute) { const u = q.undo; if (u) { const o = of(u.pid); o.q[u.k] = u.line; if (u.was) o.k[u.id] = u.was; else delete o.k[u.id]; save(); } S.mute++; const l = K.say("quiet"); X.end("nobody answers"); if (l) T().tell && T().tell(l); return; }
    q.undo = silent ? { pid, k, id: c.id, line: (Array.isArray(m.q[k]) ? m.q[k] : []).slice(), was: m.k[c.id] ? m.k[c.id].slice() : null } : null; q.mute = silent ? 1 : 0; q.dull = 0; if (why === "said") q.deaf = 0; if (silent) S.late++; else g.good = now();
    q.st = "no"; q.bad = id || ""; q.hit = c.id; q.pic = 1; q.dots = x && x.k === "n" && x.n <= 10 ? 1 : 0; g.at = now(); S.wrong++; settle(m, c.id, "wrong"); save(); K.wrong(); react("no");
    const what = c.id === ME ? isHer(q) : [it(c.id)]; if (q.star) { q.lost++; S.lost++; q.got = 0; sfx("whoosh", { vol: .6 }); sfx("aww", { vol: .45, at: now() + 380 }); step([say(silent ? "late" : "lost"), ...what]); } else { if (!c.again) q.l.splice(Math.min(q.i + 3, q.l.length), 0, { id: c.id, again: 1 }); sfx("bloop", { vol: .5 }); step([say(silent ? "late-ok" : "ok"), ...what]); }
    paint();
  }
  function restart() { const q = q0(), c = card(q); deal(q, c.id); q.hit = q.bad = ""; q.pic = q.dots = 0; q.st = "redo"; q.at = now(); step([say("restart")]); paint(); }
  function next() { const q = q0(); if (q.star ? q.got >= TEN : q.i >= q.l.length - 1) return q.star ? won() : done(); ask(q.i + 1); }
  /** not heard well: «ماسمعتش كويس، تاني كده؟», the same card, nothing more of it shown or said: twice; the third time it is put back */
  function unsure() { const q = q0(); S.unsure++; q.un++; q.spoke = 1; if (q.un > 2) return unheard("voice"); step([/^(?:[es]-[aei]|l-heh)$/.test(card(q).id) ? say("hear", 1) : say("hear")]); }
  /** nobody could hear what she said (three tries, or the minute ran out on her words), her pen went down, the room is too loud: no mistake and nothing lost. The card goes back, third in line,
   *  and another one of its kind is asked in its place: by the finger when it is the second time running or her ears are no use now. Three minutes run out like this: the game ends kindly */
  function unheard(why) {
    const g = X.state, q = g.q, c = card(q), m = of(pidOf(q)), k = kindOf(c.id), ears = why === "voice" || why === "time"; S.unheard++; q.mute = 0; q.undo = null; if (ears) q.deaf = (q.deaf || 0) + 1; q.dull = (q.dull || 0) + (why === "time" ? 1 : 0);
    if (q.dull > 2) { const l = K.say("quiet"); X.end("nobody is heard"); if (l) T().tell && T().tell(l); return; }
    settle(m, c.id, "back"); save(); q.put = (q.put || []).concat(c.id).slice(-6); const id = first1(m, k, q.l.map((x) => x.id).concat(q.put), q.kg, q.name) || first1(m, k, q.l.map((x) => x.id), q.kg, q.name) || c.id,   // (never one that was shown a moment ago: a card for the finger is one she hasn't just looked at)
       nw = { id, way: !ears || q.deaf > 1 ? "find" : "say" }; if (c.again) nw.again = 1; q.l[q.i] = nw;
    q.st = "swap"; q.hit = q.bad = ""; q.t0 = 0; g.good = g.at = q.at = now(); step([say("other")]); paint();
  }
  async function won() {
    const g = X.state, q = g.q, pid = pidOf(q); q.st = "won"; q.at = now(); S.stars++; X.S.done++; g.rounds++; sfx("fanfare", { vol: .8 }); sfx("yay", { vol: .7, at: now() + 900 }); step([say("won")]); paint(); try { W.Face && W.Face.set && W.Face.set("joy", 6000); if (W.Fx && W.Fx.play && W.Fx.play("confetti", { tool: true, why: "game" })) moved = "confetti"; } catch (e) {}
    let r = ""; try { const F = W.FaridaBoard; if (F && F.earn) r = String((await F.earn({ pid: pid || null, game: "read" })) || ""); } catch (e) { oops(e); } if (q0() === q) { q.star1 = r || "none"; if (r === "added") q.board = now() + BOARD; K.fire(); }
  }
  /** what became of her star, and once more? A child whose face she doesn't know has no board: «قولوا لبابا» (the reviewer's point 9) */
  function tail(q) { const g = sex(), r = q.star1, k = r === "added" ? "added" : pidOf(q) && (r === "other" || r === "enough") ? "mine" : "tell"; q.st = "asked"; X.state.ask = true; X.state.good = X.state.at = now(); step([g === 2 ? ["", K.own(k === "added" ? "النجمة نزلت على لوحتكم!" : k === "mine" ? "كسبتوا نجمة معايا!" : "قولوا لبابا إنكم كسبتوا نجمة، عشان يحطها على اللوحة!")] : fm(k), say("end")]); }
  function done() { const q = q0(), n = q.l.filter((c) => c.ok1).length; q.st = "asked"; X.S.done++; X.state.rounds++; X.state.ask = true; X.state.good = X.state.at = now(); sfx("tada", { vol: .8 }); step(n >= TEN ? [say("ten"), say("end")] : [["", K.own("{قريتي|قريت|قريتوا} " + (["", "واحدة", "اتنين", "تلاتة", "أربعة", "خمسة", "ستة", "سبعة", "تمانية", "تسعة"][n] || "شوية") + " من عشرة! {شاطرة|شاطر|شاطرين} أوي!")], say("end")]); paint(); }

  const HELLO = ["يلا# نلعب على النجمة! عشر أسئلة، عربي وإنجليزي، ولو {جاوبتي|جاوبت|جاوبتوا} عليهم كلهم صح النجمة {ليكي|ليك|ليكم}!", "عندي لعبة حلوة أوي#! عشر أسئلة، {جاوبيهم|جاوبهم|جاوبوهم} كلهم صح {تكسبي|تكسب|تكسبوا} نجمة! يلا!"], ONLY = { w: "يلا# نقرا كلمات سوا! عشر كلمات ورا بعض!", l: "يلا# نتعلم الحروف العربي! عشر حروف ورا بعض!", n: "يلا# نتعلم الأرقام! عشر أرقام ورا بعض!", e: "يلا# نتعلم الحروف الإنجليزي! عشر حروف ورا بعض!" }, NOTE = " والنجمة في لعبة العربي والإنجليزي مع بعض!";
  const G1 = X.GAMES.read = {
    title: "نقرا سوا", can: () => true, face: true,
    fresh() {
      const g = X.state, old1 = g.q || {}, w = wish(K.said()), f = friend(), pid = who() || old1.pid || "", kd = kid(pid) || {}; row = null; going = 0; goes++;
      const kind = w ? w.k : old1.kind || "", q = g.q = { kind, star: !kind || kind === "ll" ? 1 : 0, pid, saw: {}, kg: kd.kg || 0, name: f && f.many ? "" : onCard(nameOf(pid) || (f && f.name) || ""), st: "hello", l: [], i: -1, got: 0, lost: 0, mute: 0, dull: 0, deaf: 0, noisy: 0, n: 0, qn: 0, from: now(), at: now(), live: 1 };
      if (pid) q.saw[pid] = 1; deal(q, ""); warm(["rd-yes", "rd-yes-f", "rd-q-w", "rd-q-l", "rd-q-n", "rd-q-e", "rd-hear", "rd-lost", "rd-other", "rd-late"]);
    },
    /** her first line is her voice's own (the child's name is in it): the first card comes when it is over */
    ask(first) { const q = X.state.q, f = friend(), nick = f && !f.many && f.nick ? " يا " + f.nick : "", d = today(); q.st = "hello"; q.live = 1; q.from = now(); if (first === false) return K.own("يلا من الأول! عشر أسئلة جداد!"); const note = !q.star && M.note !== d ? NOTE : ""; if (note) { M.note = d; save(); } return K.own((q.star ? HELLO[K.int(HELLO.length)] : ONLY[q.kind]).replace("#", nick)) + note; },
    again() { return this.ask(false); },
    look() { const q = X.state.q, U = W.FaridaUI, v = V(); try { if (v) v.show(U && U.mode && U.mode !== "face" ? null : scene(q)); } catch (e) { oops(e); } return { eyes: null, dots: null }; },
    over() { cut(); try { if (V()) V().show(null); if (W.Face && W.Face.look) W.Face.look(0, 0, 200); } catch (e) { oops(e); } },
    /** her star goes to its board: the board may stand over the game for a moment */
    away: () => { const q = q0(); return !!q && (q.st === "won" || q.st === "asked" || (q.st === "redo" && !!q.board)); },
    /** so long may a talk stand still while a question waits for its answer (talk.js: its own clock would close it after 45 s) */
    waits: () => { const q = q0(); return q && q.st === "ask" ? LIMIT + 20000 : 0; },
    // ---- the child's words, before anybody else gets them (talk.js): → what was done with them, "wait" = not whole yet, null = the ordinary way
    own(txt, whole, toHer, near) {
      const g = X.state, q = g.q, t = flat(txt), n = t.trim().split(" ").length; if (!t.trim()) return "wait"; near = near !== false; q.wordAt = now();
      if (g.ask) { if (!whole) return "wait"; if (!K.yes(t) || !near) return null; try { if (W.FaridaUI && W.FaridaUI.mode && W.FaridaUI.mode !== "face") W.FaridaUI.go("face"); } catch (e) { oops(e); } const board = q.board || 0; g.ask = false; g.idle = 0; g.fresh1 = 0; this.fresh(); g.q.st = "redo"; if (board > now()) g.q.board = board; step([say("redo")]); paint(); return "again"; }
      if (q.st === "ask" && card(q)) {
        const c = card(q), touchy = c.way === "find", r = judge(named(q, c), txt, whole);
        if (r.r === "right" && !touchy) { if (!(q.over && !whole)) { yes("voice"); return "yes"; } }
        if (K.out(t) && r.r !== "right") { if (!whole) return "wait"; if (toHer || near) cut(); return null; }   // «مع السلامة»، «وقعت»، «كفاية»، «لعبة تانية»: leaving costs nothing
        // (the pen writes a letter as it hears it and then sometimes makes a word of it, «تي» → «e g g»: what it heard first counts)
        if (!whole) { if (!touchy && !t.trim().split(" ").every((x) => SMALL.test(x)) && judge(named(q, c), txt, true).r === "right") q.part = c.id; return "wait"; }
        const first = q.over, part = q.part === c.id; q.over = 0; q.part = ""; if (r.r === "right" || (part && !touchy && /^(?:clear|mixed|unsure)$/.test(r.r))) { if (touchy) { if (near) q.spoke = 1; return "pass"; } yes("voice"); return "yes"; }
        if (ordered(txt)) return null;   // a grown-up's «اقفلي النور» in the middle of a question is the house's, not an answer nobody heard well
        if (r.r === "talk") { if (wish(txt) || toHer || n > 3) return null; if (near) q.spoke = 1; return "pass"; } if (!near || r.r === "think" || !r.r) return "pass";
        q.spoke = 1;   // (a word of hers, near enough: the clock will not call it a mistake)
        if (r.r === "again") { step(asking(q)); return "again"; } if (first) return "pass";   // (words that began before this card came)
        if (r.r === "lost") { no("", "lost"); return "no"; }   // «مش عارفة»: she is told, and it comes back; nothing of it is given her first
        if (touchy || before(q, txt)) return "pass";   // (three cards: only the finger is judged)
        if (r.r === "clear") { no(r.id, "said"); return "no"; }
        unsure(); return "unsure";
      }
      if (K.out(t) || wish(txt)) { if (!whole) return "wait"; if (toHer || near) cut(); return null; } if (!whole) return "wait"; return toHer && n > 3 ? null : "pass";   // (her «برافو», the star that flies: what they shout meanwhile is no question of theirs)
    },
    /** words that are no answer: another kind of it is asked for, or a talk of something else (she answers as a friend, and asks her question again) */
    answer(t) { const q = q0(), w = wish(t); if (w && w.k !== q.kind) { cut(); this.fresh(); return this.ask(true); } q.back = 1; return null; },
    miss: () => null, hint: () => "", give: () => "", repeat() { const q = q0(); if (q.st === "ask") step(asking(q)); return ""; },
    fits(t) { const q = q0(); return !!q && q.st === "ask" && /^(?:right|lost|again)$/.test(judge(named(q, card(q)), t, true).r); },
    /** a finger on the card at this place: one of three, or the only one (it wobbles) */
    tapCard(i) {
      const g = X.state, q = q0(); if (!q || g.ask || q.st !== "ask" || now() - q.at < 500) return ""; const c = card(q); g.good = g.at = now(); g.idle = g.notes = 0; if (c.way !== "find") return "one"; const id = c.three[i]; if (!id) return "";
      if (id === c.id) { yes("finger"); return "yes"; } S.touch++; no(id, "finger"); return "no";
    },
    /** four times a second: → true = nothing else is due now */
    beat(t) {
      const g = X.state, q = g.q; if (!q || q.st === "asked") { if (q && q.step && !going && t >= q.step.at) go(); if (q && !over(q, t)) g.at = t; return !!(q && (q.step || going || !over(q, t))); } if (t - (g.good || t) > LIMIT + 40000) { X.end("nobody plays"); return true; }
      if (going) { if (t - going < 4000) return true; going = 0; goes++; } const his = !!(T().his && T().his()); if (q.step && t >= q.step.at) go();
      const v = V(), done1 = over(q, t), c = card(q); if (v && v.ear) v.ear(q.st === "ask" && !!c && c.way === "say" && done1);
      if (q.st === "hello") { const a = T().overAt ? T().overAt(q.from) : t; if (a ? t - a > 200 : t - q.from > 15000) begin(); return true; }
      if (q.step || going) return true;
      if (q.st === "yes") { if (done1 && t >= (q.till || 0)) { if (c && !c.again) c.ok1 = 1; next(); } return true; }   // (her «برافو» and her move are over)
      if (q.st === "no") { if (done1 && t >= (q.till || 0)) { if (q.star) restart(); else next(); } return true; }   // (she has said the right one, once)
      if (q.st === "swap") { if (done1) ask(q.i); return true; }
      if (q.st === "redo") { if (q.board) { if (t < q.board) return true; q.board = 0; try { const U = W.FaridaUI; if (U && U.mode && U.mode !== "face" && U.go) U.go("face"); } catch (e) { oops(e); } } if (done1) begin(); return true; }   // («كمان» said before her star's board came up: it has been seen, her face comes back)
      if (q.st === "won") { if (done1 && (q.star1 || t - q.at > WON)) tail(q); return true; }   // (the board tries three times, 7.5 s each: the reviewer's point 10)
      if (q.st === "ask") {
        if (row && !row.on() && t < row.end - 500 && !his) { step(asking(q)); return true; } if (!done1) { q.v0 = q.v1 = 0; return true; }
        if (!q.t0 && !q.back) { q.t0 = t; paint(); }   // her asking is over: the question's minute begins (and its clock on the screen)
        if (c.way === "say" && deaf()) { unheard("pen"); return true; }   // (her pen went down in the middle of it: another one, for the finger. Never the same card: her «فين حرف …؟» would say its name)
        // somebody spoke, near enough for her ears, and not a word of it was written (a letter said alone, now and then): she asks again at once, she doesn't wait for the silence
        if (his) { q.v1 = 0; if (!q.v0) q.v0 = t; } else if (q.v0) { const v0 = q.v0; if (t - (q.v1 || (q.v1 = t)) < 500) return true; q.v0 = q.v1 = 0; if ((q.wordAt || 0) < v0 && !q.back) { q.spoke = 1; if (c.way === "say") { S.dumb++; unsure(); return true; } } }
        const quiet = T().quiet ? T().quiet() : 0; if (q.back) { if (quiet > 900) { q.back = 0; q.t0 = 0; step(asking(q)); paint(); } return true; }   // (a talk of something else is over: her question again, and its whole minute)
        const left = q.t0 + LIMIT - t;
        if (left <= 0) { if ((his || quiet < 1200) && left > -GRACE) return true; if (q.spoke) unheard("time"); else no("", "time"); return true; }   // (somebody is saying something this very moment: its words may still come)
        if (!q.nudged && left <= LIMIT / 2 && quiet > 2000) { q.nudged = 1; step([sex() === 2 ? ["", K.own("مستنياكم يا أبطال!")] : fm("nudge")]); return true; }   // (half of it is gone: a word that says nothing of the card)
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
      ten: q.star ? q.l.slice(0, TEN).map((x, i) => ({ e: english(x.id) ? 1 : 0, on: i < q.got ? 1 : 0 })) : Array.from({ length: TEN }, (_, i) => ({ e: q.kind === "e" ? 1 : 0, on: i < q.l.filter((x) => x.ok1).length ? 1 : 0 })), star: q.star ? { n: q.got, lost: q.lost, big: q.st === "won" || (q.st === "asked" && q.star) ? 1 : 0 } : null };
  }
  W.FaridaRead = { S, I, L, ME, SAME, MIXED, THINGS, MOVES, LIMIT, OWED, BACK, judge, plan, three, wish, deck: (pid, k, kg, name) => deck(of(pid), k, kg, name), line: (pid, k, kg, name) => line(of(pid), k, kg, name).slice(), settle: (pid, id, how) => { settle(of(pid), id, how); save(); }, owes: (pid, id) => owes(of(pid), id), played,
    scene: () => { const q = q0(); return q ? scene(q) : null; }, tap: (i) => (X.on === "read" ? G1.tapCard(i) : ""), numWord: (n) => NUM[n][0], nameOf: (id) => (I[id].k === "e" ? ENG : NAMES)[I[id].c].split("|")[I[id].k === "e" ? 1 : 0], formsOf, onCard, who, load, save, reset: () => { M = { v: 2, p: {} }; row = null; going = 0; moved = ""; }, get memory() { return M; }, get row() { return row; },
    /** heartbeat: rounds . stars . lost . right . wrong . not heard well (of them: a voice and not a word written) . by the finger . by her voice from Google . the minute over: on silence / on words nobody heard */
    hb: () => [S.rounds, S.stars, S.lost, S.right, S.wrong, S.unsure + "/" + S.dumb, S.touch, S.live, S.late + "/" + S.unheard].join(".") };
})(typeof window === "undefined" ? globalThis : window);
