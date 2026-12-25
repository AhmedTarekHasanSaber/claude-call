// Reading with a small child (build 101). He said, Dec 24, 22:03: «العبي مع … العبا تعليميه تناسب KG2 / يعني مثلا وريها حروف بسيطه او كلمات سهله … / وهكذا و هيا تنطقها وتتعرف عليها
// لوحدها / و الارقام برضو», and 22:15: «وخلي في كمان حروف انجليزي فقط من غير كلمات / و اعملي معاها لعبه لو جاوبت ١٠ اسئله ٥ عربي و ٥ انجليزي تاخد نجمه / و دايما تركزي عالحجات اللي بتغلط
// فيها و تعديها / ولو غلطت غلطه واحده من ١٠ اسئله النجمه تضيع و تعيد م الاول / و كل ماتتحسن معايا و تجاوب صح تغيرلها الاسئله».
//   the star round   ten questions, 5 Arabic (letters, easy words with the child's own name among them, numbers) and 5 English LETTERS (never an English word), mixed. The card is big in the
//                    middle, her small eyes look down at it, the child says what it is. All ten right = the star, on the stars board too (board.js .earn). One clear mistake = the star flies off,
//                    she shows and says the right one, they say it together, and ten OTHER questions begin at once with the missed one among the first three
//   practice         one kind only («أرقام بس»): ten too, no star to lose
//   a mistake        is only what surely is one: another letter's name, another word, another number, a finger on the wrong card, «مش عارفة» or silence after a second gentle ask. What wasn't heard
//                    well is asked again, twice at the most, then it is a question for the finger («فين حرف الباء؟», three cards); what an ear can't tell apart is never one (SAME, MIXED)
//   what each knows  on this tablet only, by the child's number, never a name: right in 3 different rounds = it rests for days and a new thing comes in; missed = it comes back till it was right 3 times
// The judge, the plan and the boxes are pure (read_test.js); the card is read/view.js, the things read/book.js, her sentences are kept ones (kept.js: said at once) and her voice from Google says
// what is missing among them, whatever has the child's name in it, and all of it when her pen is down (then every question is for the finger). It is one of games.js's games and lives in its clock.
(function (W) {
  "use strict";
  const X = W.FaridaGames, B = W.FaridaReadBook; if (!X || !X.kit || !B) return;
  const K = X.kit, flat = X.flat, KEY = "faridaRead", DAY = 86400000, TEN = 10, HALF = 5, SILENT = 7500, SAYS = 3400, LIVE = 15000;
  const now = () => (X.now ? X.now() : Date.now()), AR = (n) => String(n).replace(/\d/g, (c) => "٠١٢٣٤٥٦٧٨٩"[+c]), oops = (e) => { try { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("reading", e); } catch (x) {} };

  // ---- the things: w = a word, l = an Arabic letter, n = a number, e = an English letter (capitals first, the small ones when she knows those)
  const I = {}, L = { w: [], l: [], n: [], e: [] }, put = (k, x) => { x.k = k; I[x.id] = x; L[k].push(x.id); };
  B.words.forEach(([id, w, t, lv, said, pic]) => put("w", { id: "w-" + id, t, w: flat(w).trim(), kept: "w-" + id, seek: "fw-" + id, say: "دي كلمة " + said + "!", find: "فين كلمة " + said + "؟", pic }));
  B.letters.forEach(([id, t, the, name, of, pic]) => put("l", { id: "l-" + id, t, w: flat(t).trim(), c: id, kept: "l-" + id, seek: "fl-" + id, like: "lz-" + id, say: "ده حرف " + the + "!", find: "فين حرف " + the + "؟", of: name + "، زي " + of + "!", pic }));
  B.numbers.forEach((w, i) => put("n", { id: "n-" + (i + 1), t: AR(i + 1), n: i + 1, kept: "n-" + (i + 1), seek: "fn-" + (i + 1), say: "ده رقم " + w + "!", find: "فين رقم " + w + "؟" }));
  for (const small of [0, 1]) B.english.forEach((c) => put("e", { id: (small ? "s-" : "e-") + c.toLowerCase(), t: small ? c.toLowerCase() : c, c: c.toLowerCase(), small, kept: "e-" + c.toLowerCase(), seek: "fe-" + c.toLowerCase(), say: "ده حرف الـ " + c + "!", find: "فين حرف الـ " + c + "؟" }));
  const ME = "me", english = (id) => /^[es]-/.test(id);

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
  // SAME: an ear (or a child of five) doesn't tell these two names apart: said for each other they are right.   MIXED: they sound alike, or the pen took one for the other: asked again, then the finger says which
  const SAME = { l: ["teh tah", "hah heh", "qaf kaf"], e: ["b p"] };
  // (the families of names that end or begin alike: a small high voice's «إف» was written «ار», its «خ» «ق»)
  const MIXED = { l: ["beh teh theh hah khah reh tah zah feh heh yeh", "sin shin zein ain ghain nun", "sin shin sad theh zal zein", "sad dad dal zal zah zein", "qaf kaf alef feh khah ghain", "lam mim nun gim", "ain ghain alef", "gim hah khah", "kaf lam", "waw beh"], e: ["a e i y", "a h j k", "g j", "b c d e g p t v z", "c z s x", "f l m n r s x", "f v", "h x s", "q k u w", "o u w", "o l", "i r y"] };
  const pairs = (l) => { const o = {}; l.forEach((g) => { const a = g.split(" "); a.forEach((x) => a.forEach((y) => { if (x !== y) o[x + " " + y] = 1; })); }); return o; }, SAMEP = { l: pairs(SAME.l), e: pairs(SAME.e) }, MIXP = { l: pairs(MIXED.l), e: pairs(MIXED.e) };
  const table = (o, weak) => { const m = {}; for (const id in o) for (const f of o[id].split("|")) { if (f[0] === "~" && !weak) continue; const k = flat(f.replace("~", "")).trim(); (m[k] = m[k] || []).push(id); } return m; }, NAMED = { l: table(NAMES), e: table(ENG) }, WEAK = { l: table(NAMES, 1), e: table(ENG, 1) };   // («~كام»: enough on its own card, no proof of it on another)
  const FORMS = {   // a word's other ways
    "w-kora": "كوره|كره|كوورا|كورا", "w-lamoun": "ليمون|لمون|ليمونه|لمونه", "w-yad": "يد|ايد|اليد|الايد|يده|يدد", "w-rozz": "رز|ارز|روز|الرز", "w-ward": "ورد|ورده|ورده|وردي", "w-moz": "موز|موزه|موس|mozz", "w-samak": "سمك|سمكه", "w-enab": "عنب|عنبه|عناب", "w-bent": "بنت|بنوته|البنت|بند|بنتي", "w-walad": "ولد|واد|الولد|ولاد", "w-arabeya": "عربيه|عربيات|سياره|عربي", "w-tayara": "طياره|طائره|طيار", "w-otta": "قطه|بسه|اطه|عطه|قطتي",
    "w-shagara": "شجره|شجر|سجره", "w-negma": "نجمه|نجم|نجمتي", "w-gazar": "جزر|جزره", "w-toffaha": "تفاحه|تفاح|تفاحتي", "w-beida": "بيضه|بيض", "w-gebna": "جبنه|جبن", "w-asfour": "عصفور|عصفوره|عسفور|عصافير", "w-alb": "قلب|الب|قلبي|القلب", "w-alam": "قلم|الم|القلم|قلمي|علم", "w-amar": "قمر|امر|القمر|عمر", "w-erd": "قرد|ارد|القرد|كرد|أرض", "w-dobb": "دب|دوب|الدب|دبه|دوبه", "w-beit": "بيت|البيت|بيتي", "w-dik": "ديك|الديك|دي كه|ديه", "w-tag": "تاج|التاج|داج|تاك",
    "w-hout": "حوت|الحوت|هوت|حود", "w-ein": "عين|العين|عيني|عينين", "w-nar": "نار|النار", "w-bab": "باب|الباب|بااب", "w-fil": "فيل|الفيل|فييل|فيلم|في ل|فيلل", "w-saa": "ساعه|الساعه|صاعه", "w-serir": "سرير|السرير|سلير", "w-korsi": "كرسي|الكرسي|كلسي", "w-baara": "بقره|بقر|بأره|باره|بعره", "w-battikh": "بطيخ|بطيخه|البطيخ", "w-asad": "اسد|الاسد|أسد", "w-kalb": "كلب|كلبه|الكلب|كالب", "w-laban": "لبن|اللبن|لبان", "w-bahr": "بحر|البحر|بهر", "w-matar": "مطر|مطره|المطر|متر", "w-garas": "جرس|الجرس|جرص", "w-eish": "عيش|العيش|ايش",
    "w-namla": "نمله|نمل|النمله", "w-nahla": "نحله|نحل|النحله", "w-batta": "بطه|بط|البطه|باته", "w-baba": "بابا|بابي|باب ا", "w-mama": "ماما|مامي|مام ا|مامه", "w-shams": "شمس|الشمس|سمس", "w-gamal": "جمل|الجمل|جميل",
  };
  const FILL = /^(?:يا|فريده|فريد|ده|دا|دي|هي|هو|هيا|اه|اها|ايوه|ايوا|يعني|طب|طيب|بس|كلمه|الكلمه|حرف|الحرف|رقم|الرقم|مكتوب|مكتوبه|اسمه|اسمها|بقي|انا|عارفه|عارف|عارفاه|كده|اهو|اهي|اهه|ام+|م+|ه+م+|خلاص|صح|انجليزي|بالانجليزي|الانجليزي|عربي|بالعربي|بتاع|بتاعت|الـ|ال|زي|و|هنا|دلوقتي|تبقي|يبقي|عايز|عايزه|اقول|بقول|قلت|قولت|كمان|هيه|هييه|ياي|استني|استنوا|اصبري)$/;
  const LOST = / (?:مش (?:عارف\S*|فاكر\S*|فاهم\S*)|معرفش|ماعرفش|ما اعرفش|معرفوش|ماعرفوش|معرفهوش|معرفهاش|ناسي\S*|نسيت\S*|نسيتها|نسيته|قوليلي انتي|قولي انتي|قوليها انتي|قوليه انتي|ساعديني|ساعدينا|صعب|صعبه|صعبه اوي|غلبتيني) /;
  // she hums while she thinks («اممم»), sighs, laughs: no answer.   SMALL: a letter's name that is also a little word of every day: alone it is never a sure other answer
  const HUM = /^(?:ا?م{2,}|ه+م+|اه+|ا{2,}|هه+|اهه+|اوف+)$/, SMALL = /^(?:با|تا|ثا|خا|را|طا|ظا|فا|ا|اه|اي|ايي|ايه|اييه|يي|يه|ييه|ي|يا|هي|هيه|ها|هه|ه|هو|او|اوو|اوه|اووه|و|وا|وو|ووو|لا|ال|ان|انن|اان|ام|في|فيه|فيي|ف|ده|ديه|به|ب|ته|ت|م|ن|ل|ر|ع|ح|حا|حه|خه|ره|hi|hey|you|oh|are|end|be|i|a|see|why|okay|1000)$/;
  const AGAIN = / (?:(?:ده|دي|دا) ايه|ايه (?:ده|دي|دا)|عيدي|قولي تاني|قوليها تاني|مسمعتش|ماسمعتش|مش سامع\S*|بتقولي ايه|اعمل ايه|نعمل ايه) |^ (?:(?:يا|فريده) )*(?:نعم|ها) $/;
  const baby = (w) => w.replace(/^(?:ال)(?=\S{2})/, "").replace(/[شصث]/g, "س").replace(/[رغ]/g, "ل").replace(/[قكءعا]/g, "ا").replace(/[ذظضز]/g, "د").replace(/ط/g, "ت").replace(/[حخ]/g, "ه").replace(/(.)\1+/g, "$1");
  function off(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; let r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const s = [i]; for (let k = 1; k <= b.length; k++) s[k] = Math.min(r[k] + 1, s[k - 1] + 1, r[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); r = s; } return r[b.length]; }
  const formsOf = (id) => (FORMS[id] ? FORMS[id].split("|").map((x) => flat(x).trim()) : [I[id].w, "ال" + I[id].w]);
  const WORDS = {}; L.w.forEach((id) => formsOf(id).forEach((f) => { if (!WORDS[f] || I[id].w === f) WORDS[f] = id; }));
  const HOME = /^(?:ماما|بابا|بنت|ولد|بيت|باب|نار|يد|ايد|عين)$/;   // said all day in a house with children: heard alone they are no answer to another card
  const NUM = ["", "واحد|واحده|وحده|وحد|one|1", "اتنين|اثنين|اتنيين|تنين|two|2", "تلاته|ثلاثه|تلات|تلاتا|three|3", "اربعه|اربع|اربعا|four|4", "خمسه|خمس|خمسا|five|5", "سته|ست|ستا|six|6", "سبعه|سبع|سبعا|seven|7", "تمانيه|ثمانيه|تمنيه|تمانيا|تمن|تماني|eight|8", "تسعه|تسع|تسعا|nine|9", "عشره|عشر|عشرا|ten|10",
    "حداشر|احداشر|حضاشر|حداشره|احدي عشر|11", "اتناشر|اطناشر|اثناشر|اتناشره|اثني عشر|12", "تلتاشر|تلاتاشر|تلطاشر|ثلاثتاشر|تلتطاشر|تلاتاشره|13", "اربعتاشر|اربعطاشر|اربتاشر|14", "خمستاشر|خمسطاشر|خمساشر|15", "ستاشر|سطاشر|سته عشر|16", "سبعتاشر|سبعطاشر|سباعتاشر|17", "تمنتاشر|تمانتاشر|تمنطاشر|تمنتاشره|18", "تسعتاشر|تسعطاشر|19", "عشرين|عشرون|العشرين|20"].map((x) => x.split("|"));
  const numOf = (w) => { w = w.replace(/[٠-٩]/g, (c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c)); for (let i = 1; i < NUM.length; i++) if (NUM[i].includes(w) || NUM[i].includes(w.replace(/^ال/, ""))) return i; return 0; };
  const NEAR = { 7: [9, 17], 9: [7, 19], 6: [16], 16: [6, 17, 18], 17: [7, 16, 18, 19], 18: [8, 16, 17, 19], 19: [9, 17, 18], 8: [18], 11: [12, 1], 12: [11, 2], 13: [3, 14], 14: [4, 13, 15], 15: [5, 14], 1: [11], 2: [12], 3: [13], 4: [14], 5: [15], 10: [20], 20: [10] };
  /** what is it, said by the child, to the card c = {id, name?}: {r: "right" | "clear" (surely another one: id) | "mixed" (another one, and an ear may be wrong: id) | "unsure" (a word, a noise: nobody knows) |
   *  "lost" | "again" | "talk" (it isn't an answer)}. whole = these are all the words (a letter's name is short: it is judged only then) */
  function judge(c, txt, whole) { const r = judge1(c, txt, whole), t = flat(txt); if (!whole || (r.r === "right" && !r.soft)) return r; return LOST.test(t) ? { r: "lost" } : AGAIN.test(t) ? { r: "again" } : r; }
  function judge1(c, txt, whole) {
    // «ثانية واحدة» is no «واحد»
    const t = flat(txt).replace(/ (?:ثانيه|دقيقه|لحظه|مره|واحده|كل|ولا|حاجه|اي) (?:واحده?)(?= )/g, " طيب"), all = t.trim().split(" ").filter(Boolean); if (!all.length) return { r: "" }; let w = all.filter((x) => !FILL.test(x)); const k = c.id === ME ? "me" : I[c.id].k, short = all.length <= 4;
    if (k === "me" && all.length < 4 && !all.includes("ايه") && all.includes(flat(c.name || "").trim())) return { r: "right" };   // (a name can be a little word too: «هنا», «نور», «ملك»)
    if (k === "me" || k === "w" || k === "n") { if (!w.length || w.every((x) => HUM.test(x))) return { r: whole ? "think" : "" }; }
    if (k === "me") return own(c, t, w, whole);
    if (k === "n") {
      const l = w.flatMap((x) => (/^(?:1?234?5?6?7?8?9?|١?٢٣٤?٥?٦?٧?٨?٩?)$/.test(x) && x.length > 2 ? [...x] : [x])).map(numOf).filter(Boolean), n = I[c.id].n, last = l[l.length - 1]; if (last === n && (whole || n > 10 || l.length > 1)) return { r: "right" }; if (!whole) return { r: "" }; if (n > 9 && w.length === 1 && /^\d{3,}$/.test(w[0]) && w[0].endsWith(String(n))) return { r: "right", soft: 1 };   // («519»: the number before it, and this one)
      if (l.length && w.length - l.length <= 2) return l.length > 1 && l.every((x, i) => x === i + 1) && last < n ? { r: "think" } : l.includes(n) || l.length > 1 ? { r: "unsure" } : (NEAR[n] || []).includes(last) ? { r: "mixed", id: "n-" + last } : { r: "clear", id: "n-" + last };
    } else if (k === "w") {
      const f = formsOf(c.id), j = w.join(""), hit = (x) => f.includes(x) || f.includes(x.replace(/^و?(?:ال|بال|لل|ل)?(?=\S{2})/, "")); if (w.some(hit) || (w.length > 1 && w.length < 5 && f.includes(j))) return { r: "right" }; if (!whole) return { r: "" };
      const me = baby(I[c.id].w), d = (x) => Math.min(...f.map((y) => off(baby(x), baby(y)))), near = w.length <= 3 ? Math.min(9, ...w.concat(j).filter((x) => x.length > 1).map(d)) : 9, other = w.map((x) => WORDS[x] || WORDS[x.replace(/^ال/, "")]).filter((id) => id && id !== c.id);
      if (other.length === 1 && w.length === 1) { const o = other[0]; return HOME.test(I[o].w) ? { r: "unsure" } : off(baby(I[o].w), me) <= 1 ? { r: "mixed", id: o } : { r: "clear", id: o }; }
      if (!other.length && near <= (me.length > 3 ? 1 : me.length > 2 ? .5 : 0)) return { r: "right" }; if (!other.length && w.length === 1 && near <= 1 && me.length > 2) return { r: "right", soft: 1 };
    } else {
      const e = k === "e", T = e ? NAMED.e : NAMED.l, me = I[c.id].c, x = !w.length || (e && all.join(" ") === "ده") ? all.filter((y) => !/^(?:يا|فريده|حرف|الحرف|كلمه)$/.test(y)) : w, one = x.filter((y, i) => y !== x[i - 1]), j = [one.join(" "), one.join(""), ...(one.length > 1 && one.length < 4 ? one : [])];
      const mine = [...one, ...j].some((y) => (WEAK[e ? "e" : "l"][y] || WEAK[e ? "e" : "l"][y.replace(/^ال(?=\S{2})/, "")] || []).includes(me)); if (mine && x.length < 5 && (whole || (one.length === 1 && one[0].length > 3))) return { r: "right" };
      if (!e) { const says = w.map((y) => WORDS[y] || WORDS[y.replace(/^ال/, "")]).filter(Boolean), by = B.letters.find((l) => l[0] === me); if (w.some((y) => flat(by[4]).trim() === y || "ال" + flat(by[4]).trim() === y)) return { r: "right" }; if (says.length && w.length <= 2 && !HOME.test(I[says[0]].w) && !T[w[0]]) return I[says[0]].w[0] === I[c.id].w ? { r: "right" } : whole ? { r: "unsure" } : { r: "" }; }
      const heard = j.map((y) => T[y] || T[y.replace(/^ال(?=\S{2})/, "")]).filter(Boolean); if (!whole) return { r: "" };
      if (x.every((y) => HUM.test(y)) || (one.length > 1 && one.every((y) => /^[مهاوآ]+$/.test(y)))) return { r: "think" };
      if (heard.length && w.length <= 3) { const h = heard[0], P = e ? "e" : "l", pre = e ? (I[c.id].small ? "s-" : "e-") : "l-"; if (h.some((o) => SAMEP[P][o + " " + me])) return { r: "right", soft: 1 }; const o = h.find((q) => MIXP[P][q + " " + me]); return o || x.every((y) => SMALL.test(y)) ? { r: "mixed", id: pre + (o || h[0]) } : { r: "clear", id: pre + h[0] }; }
    }
    return short && w.length <= 2 && !(all.length > 2 && w.every((x) => x.length > 2) && w.length > 1) ? { r: "unsure" } : { r: "talk" };   // («عايزة أشرب مية» is no answer at all)
  }
  /** her own name: any way of writing it that is near enough; «ده اسمي», «أنا» are right too */
  function own(c, t, w, whole) {
    const n = flat(c.name || "").trim(), f = baby(n); if (/ (?:اسمي|ده انا|دي انا) /.test(t) || w.some((x) => x === n || x === "ال" + n) || w.join("") === n.replace(/ /g, "")) return { r: "right" }; if (!whole) return { r: "" };
    const d = Math.min(9, ...w.concat(w.join("")).map((x) => off(baby(x), f))); if (w.length <= 3 && d <= Math.max(1, Math.floor(f.length / 2))) return { r: "right", soft: 1 };
    const o = w.length === 1 && (WORDS[w[0]] || WORDS[w[0].replace(/^ال/, "")]); if (o && !HOME.test(I[o].w)) return { r: "clear", id: o }; return w.length <= 2 ? { r: "unsure" } : { r: "talk" };
  }

  // ---- what each child knows: {n: rounds begun, k: {id: [times right on different rounds since it was missed, the round it was right in, it rests till (day), missed]}, last: the ten of the last round}
  let M = {}; const REST = [0, 0, 0, 3, 7, 21], today = () => Math.floor((now() + 2 * 3600000) / DAY);
  const load = () => { try { const o = JSON.parse(W.localStorage.getItem(KEY) || "null"); M = o && typeof o === "object" ? o : {}; } catch (e) { M = {}; } }, save = () => { try { W.localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) {} };
  const of = (pid) => { const p = pid || "-", m = M[p] || (M[p] = { n: 0, k: {}, last: [] }); if (!m.k) m.k = {}; return m; };
  function knew(pid, id, n) { const m = of(pid), q = m.k[id] || [0, 0, 0, 0]; if (q[1] === n) return; q[0] = Math.min(5, q[0] + 1); q[1] = n; if (q[0] >= 3) { q[3] = 0; q[2] = today() + REST[q[0]]; } m.k[id] = q; save(); }
  function missed(pid, id) { const m = of(pid), q = m.k[id] || [0, 0, 0, 0]; m.k[id] = [0, q[1], 0, 1]; save(); }
  /** how much it is wanted now: what she missed first of all, then what is new or half known, then what has rested long enough; 0 = it rests */
  const want = (m, id) => { const q = m.k[id]; return !q ? 2 : q[3] ? 9 : q[0] < 3 ? 3 : q[2] <= today() ? 1 : 0; };
  /** what is open to this child: so many she hasn't had right yet, and a new one for each she has. The small English letters when she knows the big ones */
  const OPEN = { w: 9, l: 9, n: 6, e: 8 };
  function open(m, k, kg) { const l = L[k], ok = (id) => m.k[id] && m.k[id][0] > 0, had = l.filter(ok).length, big = k === "e" ? l.filter((id) => !I[id].small && ok(id)).length : 0; return l.slice(0, OPEN[k] + had).filter((id) => (!(k === "e" && I[id].small) || big >= 22) && !(kg === 1 && k === "n" && I[id].n > 10)); }
  const rnd = () => K.rnd(), draw1 = (l, f) => { let s = l.reduce((a, x) => a + f(x), 0) * rnd(); for (const x of l) { s -= f(x); if (s <= 0 && f(x) > 0) return x; } return l[l.length - 1]; };
  /** n of this kind for the next ten: not those of the last round (but what was missed), not two of the same thing */
  function some(m, k, n, had, kg, off1, ease, no1, hard) {
    const out = [], l = open(m, k, kg).filter((id) => id !== no1), same = (id) => out.concat(had).some((o) => o === id || (english(o) && english(id) && I[o].c === I[id].c)); let left = l.filter((id) => !same(id) && !off1.includes(id) && want(m, id) > 0);
    const take = (list, f) => { while (out.length < n) { const r = list.filter((id) => !same(id)); if (!r.length) break; out.push(draw1(r, f)); } };
    const bad = (id) => !!(m.k[id] || [])[3], h = hard || [9]; while (out.length < n && h[0] > 0) { const r = left.filter((id) => bad(id) && !same(id)); if (!r.length) break; out.push(draw1(r, () => 1)); h[0]--; } left = left.filter((id) => !bad(id));
    take(left, (id) => want(m, id) * (ease ? ((m.k[id] || [])[0] ? 3 : .4) : 1)); take(l.filter((id) => !off1.includes(id)).sort((a, b) => ((m.k[a] || [])[2] || 0) - ((m.k[b] || [])[2] || 0)).slice(0, n * 2), () => 1); take(l, () => 1); take(L[k].filter((id) => id !== no1), () => 1); return out;
  }
  /** the ten questions: kind "" = the star round (5 Arabic, 5 English letters), "ll" = the same with letters only, "w" | "l" | "n" | "e" = practice. first = the one she has just missed: among the first three.
   *  name = the child's own, in Arabic letters: one of the words till she has read it in three rounds, then now and then */
  function plan(pid, kind, name, first, kg, lost) {
    const m = of(pid), ease = lost > 1, no1 = name ? WORDS[flat(name).trim()] : "",   // (after two lost rounds: more of what she knows; a child called «نجمة» has that word once)
      last = (m.last || []).filter((id) => !(m.k[id] && m.k[id][3])), r = m.n, me = name && (want(m, ME) !== 0 || r % 3 === 0) && (!m.k[ME] || m.k[ME][0] < 3 || r % 3 === 0) ? 1 : 0, star = !kind || kind === "ll"; let a = [], e = [], got = first && first !== ME ? [first] : [];
    const less = (k, n) => Math.max(0, n - got.filter((id) => I[id].k === k).length), hard = { a: [(ease ? 1 : 2) - (first && !english(first) ? 1 : 0)], e: [(ease ? 1 : 2) - (english(first || "") ? 1 : 0)] }, pick = (k, n) => some(m, k, less(k, n), got, kg, last.filter((id) => id !== first), ease, no1, star ? hard[k === "e" ? "e" : "a"] : [4]);
    if (star) {
      const mix = kind === "ll" ? { w: 0, l: 5, n: 0 } : [{ w: 2, l: 2, n: 1 }, { w: 2, l: 1, n: 2 }, { w: 1, l: 2, n: 2 }, { w: 2, l: 2, n: 1 }][r % 4], nm = me && !kind ? 1 : 0;
      if (first && first !== ME && !english(first) && !mix[I[first].k]) { const k = Object.keys(mix).sort((x, y) => mix[y] - mix[x])[0]; mix[k]--; mix[I[first].k]++; }   // (what was missed is one of the five, whichever kinds were due)
      if (nm) { if (mix.w < 2) { mix.w++; mix[mix.l > mix.n ? "l" : "n"]--; if (first && I[first] && less(I[first].k, mix[I[first].k]) < 0) mix.w--; } a.push(ME); }
      a = a.concat(got.filter((id) => !english(id)), pick("w", mix.w - nm), pick("l", mix.l), pick("n", mix.n)).slice(0, HALF); let k = "l"; while (a.length < HALF) { const x = some(m, k, 1, a.filter((id) => id !== ME), kg, [], ease, no1); if (x.length) a.push(x[0]); k = k === "l" ? "n" : "l"; }
      e = got.filter(english).concat(pick("e", HALF)).slice(0, HALF);
    } else { a = got.concat(pick(kind, TEN)).slice(0, TEN); if (kind === "w" && me) a = [ME].concat(a.filter((id) => id !== ME)).slice(0, TEN); }
    // something she knows to begin with, else the easiest; the one she missed second or third; never three of one language in a row
    const all = K.shuffle(a.concat(e)), at = (id) => (id === ME || id === first ? 99 : L[I[id].k].indexOf(id)), sure = (id) => (id !== ME && id !== first && m.k[id] && m.k[id][0] > 0 && !m.k[id][3] ? 1 : 0), head = all.slice().sort((x, y) => sure(y) - sure(x) || at(x) - at(y))[0], rest = all.filter((id) => id !== head && id !== first);
    let l = all; for (let i = 0; i < 400; i++) { l = [head].concat(K.shuffle(rest)); if (first && all.includes(first)) l.splice(1 + Math.floor(rnd() * 2), 0, first); if (!star || !l.some((id, k) => k > 1 && english(id) === english(l[k - 1]) && english(id) === english(l[k - 2]))) break; } return l;
  }
  /** three cards for the finger: the one asked for and two of its kind that don't sound like it; what was heard in its place is one of them */
  function three(id, m, heard, kg, name) {
    if (id === ME) { const no1 = WORDS[flat(name || "").trim()], l = K.shuffle(open(m, "w", kg).filter((o) => o !== no1)).slice(0, 2); return K.shuffle([ME].concat(l)); }
    const x = I[id], P = SAMEP[x.k], alike = (o) => (x.k === "l" || x.k === "e" ? !!P[I[o].c + " " + x.c] || I[o].c === x.c || (x.k === "e" && !!MIXP.e[I[o].c + " " + x.c]) : x.k === "n" ? (NEAR[x.n] || []).includes(I[o].n) : off(baby(I[o].w), baby(x.w)) <= 1);
    const pool = K.shuffle(open(m, x.k, kg).filter((o) => o !== id && I[o].small === x.small)), more = K.shuffle(L[x.k].filter((o) => o !== id && I[o].small === x.small)), out = heard && I[heard] && I[heard].k === x.k && heard !== id && !(x.k === "e" && alike(heard)) && !(x.k !== "e" && P && P[I[heard].c + " " + x.c]) ? [heard] : [];
    for (const o of pool.concat(more)) { if (out.length >= 2) break; if (!out.includes(o) && !alike(o) && out.every((q) => I[q].c === undefined || I[q].c !== I[o].c)) out.push(o); } return K.shuffle([id].concat(out));
  }
  load();

  // ---- the wish for it, in their words: → {k: "" the star round | "ll" the letters of both | "w" | "l" | "n" | "e" practice of one kind} or null
  const PLAY = "(?:نلعب|العب|العبي|تلعب|تلعبي|لعبه|العاب|نلعبها|يلا|تعالي|هيا)", TEACH = "(?:علميني|علمينا|علميها|علميه|علميهم|علمي|تعلميني|تعلمينا|تعلمي|نتعلم|اتعلم|تتعلم|ذاكري|ذاكريلي|ذاكريلها|ذاكريله|نذاكر|اذاكر|تذاكري|سمعيلي|سمعيلنا|سمعيلها|سمعيله|سمعي|تسمعيلي|اسالينا|اساليني|اساليها|اساليه|اسالي|اختبريني|اختبريها|اختبريه|امتحنيني|امتحنيها|امتحنيه|راجعي|راجعيلي|راجعيلها|نراجع|وريني|ورينا|وريها|وريه|وريهم|طلعيلي|هاتيلي|خليها|خليه|خليهم|خلي|وري|راجعيلهم|سمعيلهم|اساليهم|ذاكريلهم)";
  // … and a grown-up who asks for the child («هات الحروف بالإنجليزي وهي تقول لك اسم الحرف», Dec 24, 22:02: nothing began, and she only talked of it). «هات» is said of everything: only with the letters
  // («حروف» is hardly ever said of anything else), or when it is told that a child will say them, or that they are easy ones. BARE: nothing but the things themselves («الحروف والصور»)
  const FETCH = "(?:هات(?:ي|لها|له|لهم|لنا|يلها|يله|يلهم|يلنا)?|طلعي?(?:لها|له|لهم|لنا)?|اعرضي?(?:لها|له|لهم|لنا)?|افتحي?(?:لها|له|لهم|لنا)|شغلي?(?:لها|له|لهم|لنا)|حطي?(?:لها|له|لهم|لنا)|قولي?(?:لها|له|لهم)|ابد[اي]\\S{0,2}|نبد[اي]|جربي?|نجرب)";
  const KID = / (?:و)?(?:هي|هو|هم|هما|هيا|البنت|البنات|الولد|الواد|العيال|الاولاد|الاطفال) (?:ه|ح)?[تي](?:قول|قرا|نطق|رد|جاوب|عرف|كرر|سمع)\S* | (?:معاها|معاه|معاهم) | (?:ال)?(?:كلمات|حروف|ارقام) (?:ال)?(?:سهل\S*|بسيط\S*|صغير\S*|اطفال|للاطفال|للعيال|عيال) /;
  const BARE = /^ (?:(?:يا|فريده|طب|طيب|يلا|بقي|كمان|لو|سمحتي|من|فضلك|عايزين|عايزه|عايز|سوا|دلوقتي|ممكن) )*(?:ال)?(?:حروف|ابجديه)(?: (?:و?(?:ال)?(?:حروف|كلمات|ارقام|صور|انجليزي|عربي|ابجديه)|بال(?:صور|انجليزي|عربي|كلمات|ارقام)|يا|فريده|بقي|كمان|لو|سمحتي|من|فضلك|سوا|دلوقتي|بس|سهله|السهله|يلا|طب))* $|^ (?:(?:يا|فريده|طب|يلا) )*(?:ال)?(?:كلمات|ارقام|صور) و(?:ال)?حروف(?: (?:و?(?:ال)?(?:كلمات|ارقام|صور)|يا|فريده|بقي|لو|سمحتي))* $/;
  const THING = [["l", "(?:ال)?(?:حروف|ابجديه|هجاء|الف باء)|(?:ال)?حرف(?! الجر)"], ["w", "(?:ال)?(?:كلمات|كلمه)"], ["n", "(?:ال)?(?:ارقام|نمر)|(?:ال)?رقم(?! )"], ["r", "(?:ال)?(?:قرايه|قراءه)|(?:ا|ن|ت|ي)قرا\\S{0,2}|(?:ال)?تعليمي\\S*|kg ?2?|كي جي"], ["e", "(?:ال|بال)?(?:انجليزي|انجليش|انجلش)|abc|a b c|english"], ["s", "(?:ال)?عشر(?:ه)? (?:اسئله|اساله)|(?:علي )?(?:ال)?نجمه"]];
  const has = (w, t) => new RegExp(" (?:و|ب|ف|في )?(?:" + w + ")(?= )").test(t);
  const NOWISH = / (?:مش (?:عايز\S*|عاوز\S*|واضح\S*|فاهم\S*)|بلاش|كفايه|كان|كانت|كانوا|كنت|كنا|امبارح|زمان|بعدين|بكره|بعد|قبل|لما|رساله|رسايل|الرساله|الرسايل|واتساب|ايميل|تليفون|التليفون|موبايل|الموبايل|باسورد|السر|سر|جريده|الجريده|جرايد|الجرايد|قران|القران|الخبر|خبر|اخبار|الاخبار|قصه|القصه|حدوته|كتابي|الكتاب|المدرسه|مدرسه|الحضانه|كيبورد|الكيبورد|حساب|الحساب|معني|معناها|ترجم\S*|اكتب\S*|تكتب\S*|ابعت\S*|اغنيه|اغاني|غني\S*|نغني|شغلي|فيلم|كرتون|الشغل|مبيعات|المبيعات|عربيه|العربيه|كهربا|عداد|فاتوره|اتصل\S*|كلم(?:ي|ها|ه|هم|ني)|عليها النجمه|اديني|اديها|اديله|لوحه|اللوحه|كام نجمه|شطبي|امسحي) /;
  function wish(txt, near1) {
    const t = flat(txt).replace(/ (?:ال)?انجلي?زيه? /g, " انجليزي "), w = t.trim().split(" "); if ((w.length < 2 && !near1) || w.length > 16 || NOWISH.test(t)) return null; const tongue = / (?:عربي|العربي|بالعربي) /.test(t);
    const h = {}; for (const [k, r] of THING) if (has(r, t)) h[k] = 1; const n = ["l", "w", "n"].filter((k) => h[k]).length, play = has(PLAY, t), teach = has(TEACH, t), want = / (?:عايز\S*|عاوز\S*|عيز\S*|نفسي|ممكن) /.test(t); if (!Object.keys(h).length) return null;
    const kinds = () => (h.e ? { k: h.w || h.n || (h.r && !h.l) || tongue ? (h.l && !h.w && !h.n ? "ll" : "") : "e" } : n > 1 ? { k: "" } : { k: h.l ? (tongue ? "l" : "ll") : h.w ? "w" : h.n ? "n" : "" });
    if (n && (w.length > 1 || near1) && BARE.test(t)) return kinds(); if (near1 && w.length < 5 && (n || h.r) && !/ (?:رقم|كلمه) /.test(t)) return kinds();   // (she has just told what she can play: the thing alone is the answer)
    if (!play && !teach && n && (h.l || KID.test(t)) && / (?:\S*حروف|\S*كلمات|\S*ارقام) /.test(t) && (new RegExp(" (?:و)?" + FETCH + "(?: \\S+){0,4}? (?:و|ب|ف|في )?(?:ال)?(?:حروف|كلمات|ارقام)(?= )").test(t) || /^ (?:(?:يا|فريده) )*(?:هي|البنت|هو|الولد) (?:ه|ح)?[تي](?:قول|قرا)\S* (?:(?:لك|ليكي) )?(?:ال)?(?:حروف|كلمات|ارقام) /.test(t))) return kinds();
    const near = new RegExp(" (?:" + PLAY + "|" + TEACH + ")(?: \\S+){0,5}? (?:و|ب|ف|في )?(?:" + THING.map((x) => x[1]).join("|") + ")(?= )").test(t);   // («العبي مع … حروف»، «علمي البنت تقرا»: the thing comes right after the asking, or a name between them)
    if (h.s && !n && !h.r && !h.e) return play && / (?:نلعب|العب|العبي|لعبه) /.test(t) && near ? { k: "" } : null;
    if (h.r && !n && !h.e && !play && !teach) return want && w.length <= 5 && / (?:ا|ن|ت|ي)قرا(?: |$)/.test(t.replace(/ $/, "  ")) ? { k: "" } : null;   // («عايزة أقرا»)
    if (h.r && !n && !h.e && teach && !play && !/ (?:علم|تعلم|نتعلم|اتعلم|تتعلم|ذاكر|نذاكر|اذاكر|تذاكر|خلي|اختبر|امتحن|راجع|نراجع)\S* /.test(t)) return null;   // («وريني القراءة»: the meter's)
    if (!near || (!play && !teach)) return null; if (/ (?:يلا|تعالي|هيا) /.test(t) && !/ (?:نلعب|العب|العبي|تلعب|تلعبي|لعبه|العاب|نلعبها) /.test(t) && !teach && !/ (?:نقرا|اقرا|حروف|الحروف|كلمات|الكلمات|ارقام|الارقام) /.test(t)) return null;
    if (/ (?:رقم|حرف|كلمه|الرقم|الحرف|الكلمه) /.test(t) && !/ (?:حروف|الحروف|كلمات|الكلمات|ارقام|الارقام|انجليزي|اقرا|نقرا|تقرا) /.test(t) && !/ (?:نلعب|العب|العبي|لعبه) /.test(t)) return null;   // («هاتيلي رقم المطعم»)
    return kinds();
  }

  // ---- the game itself. All that it knows is in G.q (plain: games.js can put it back); here only what is heard now
  let row = null, going = 0, goes = 0; const S = { rounds: 0, stars: 0, lost: 0, right: 0, wrong: 0, unsure: 0, dumb: 0, touch: 0, mute: 0, live: 0 };
  const T = () => X.talk || {}, V = () => W.FaridaReadView, q0 = () => (X.state && X.state.id === "read" ? X.state.q : null), sfx = (id, o) => { try { const F = W.FaridaSfx; return F && F.play && !(F.no && F.no("asked")) ? F.play(id, o) : null; } catch (e) { return null; } };
  const kid = (id) => { try { return W.Mind && W.Mind.kid ? W.Mind.kid(id) : null; } catch (e) { return null; } }, friend = () => { try { return (W.FaridaPals && W.FaridaPals.friend && W.FaridaPals.friend()) || null; } catch (e) { return null; } }, nameOf = (id) => { try { const p = W.Faces.people.find((x) => x.id === id); return p ? String(p.name || "") : ""; } catch (e) { return ""; } };
  /** who plays: the face of a child of this house in front of her (of two of them the one she talks with), "" = nobody she knows */
  function who() { let l = []; try { l = (W.Faces && W.Faces.presentIds ? W.Faces.presentIds() : []).filter(kid); } catch (e) { oops(e); } const f = friend(); if (l.length > 1 && f && f.name) l = l.filter((id) => nameOf(id) === f.name).concat(l); return l[0] || ""; }
  /** her name as it can stand on a card: the first word of it, in Arabic letters, short enough to read. It lives in this page's memory only */
  const onCard = (n) => { const w = String(n || "").replace(/[\u064B-\u0652\u0640]/g, "").trim().split(/\s+/)[0] || ""; return /^[\u0621-\u064A]{2,8}$/.test(w) ? w : ""; };
  const sees = (q) => { const id = who(); if (id) q.saw[id] = (q.saw[id] || 0) + 1; }, pidOf = (q) => Object.keys(q.saw).sort((a, b) => q.saw[b] - q.saw[a])[0] || q.pid;
  /** her pen is down (nothing is written of what they say): the finger answers */
  const deaf = () => { try { const l = T().live && T().live(); return !!l && !l.words; } catch (e) { return false; } };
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
    q.step = null; row = r; q.live = 0; q.from = now(); K.fire(); g.at = g.good = now();
  }
  const cut = () => { if (T().off) T().off(); const q = q0(); if (q) q.step = null; row = null; going = 0; goes++; };
  /** is what she says over? */
  const over = (q, t) => { if (q.step || going) return false; if (row) return t >= row.end || !row.on(); if (!q.live) return true; const a = T().overAt ? T().overAt(q.from) : t; return a ? t - a > 150 : t - q.from > 12000; };

  const paint = () => { try { X.draw(); } catch (e) { oops(e); } }, alone = (q) => !q.star, card = (q) => q.l[q.i];
  /** the last two answers, said once more: no answer to this card */
  const before = (q, txt) => q.l.slice(Math.max(0, q.i - 2), Math.max(0, q.i)).some((c) => judge(named(q, c), txt, true).r === "right"), named = (q, c) => (c.id === ME ? { id: ME, name: q.name } : c);
  /** ten questions: which, in what order, and which two of them are for the finger from the start (something new is easier to find than to name) */
  function deal(q, first) {
    const pid = pidOf(q), m = of(pid), ids = plan(pid, q.kind, q.name, first, q.kg, q.lost), l = ids.map((id) => ({ id })), fresh = K.shuffle(l.slice(1).filter((c) => c.id !== ME && c.id !== first && !m.k[c.id])), some1 = K.shuffle(l.slice(1).filter((c) => c.id !== ME && c.id !== first));
    fresh.concat(some1).filter((c, i, a) => a.indexOf(c) === i).slice(0, q.star ? 2 : 3).forEach((c) => { c.way = "find"; }); q.l = l; q.i = -1; q.got = 0; q.back = 0;
  }
  function begin() { const q = q0(), m = of(pidOf(q)); m.n++; m.last = []; q.n = m.n; save(); S.rounds++; ask(0); }
  function ask(i) {
    const g = X.state, q = g.q, c = q.l[i]; q.i = i; q.st = "ask"; q.un = q.help = q.lit = q.pic = q.dots = q.back = q.loud1 = q.v0 = q.v1 = 0; q.hit = q.bad = ""; q.at = g.good = g.at = now(); q.over = T().his && T().his() ? 1 : 0; sees(q);
    if (c.id !== ME) { of(pidOf(q)).last.push(c.id); save(); }   // (what she saw: the next ten are others)
    if (!c.way) c.way = "say"; if (deaf() || q.noisy > 1) c.way = "find"; if (c.way === "find" && !c.three) c.three = three(c.id, of(pidOf(q)), "", q.kg, q.name); step(asking(q)); paint();
    const nx = q.l[i + 1]; if (nx && nx.id !== ME) warm([I[c.id === ME ? nx.id : c.id].kept, I[nx.id].kept, I[nx.id].like || "", nx.way === "find" ? I[nx.id].seek : ""].filter(Boolean));
  }
  const asking = (q) => { const c = card(q); if (c.way === "find") return [c.id === ME ? whereHer(q) : seek(c.id)]; if (c.id === ME) return [say("name-q")]; const k = I[c.id].k; return [k === "e" && /^[aei]$/.test(I[c.id].c) ? say("q-a", 1) : q.i ? say("q-" + k) : say("q-" + k, k === "e" ? 2 : 1)]; };
  const THINGS = { fil: "elephant", asad: "roar", otta: "meow", kalb: "bark", batta: "duck", baara: "cow", kharouf: "sheep", hosan: "horse", erd: "monkey", dik: "rooster", asfour: "bird", dofda: "frog", nahla: "bee", nar: "fire", bahr: "waves", matar: "rain", garas: "doorbell", bab: "doorshut", saa: "ticktock", moftah: "keys", arabeya: "carpass", tayara: "plane", alb: "heartbeat", samak: "splash", hout: "splash", toffaha: "crunch", gazar: "crunch", alam: "pencil", kora: "bounce", eish: "crunch" };
  /** that is it: at once, before a word of hers: the mark, the star, a sound, the thing itself on the card; then her «برافو» and what it is */
  function yes(by) {
    const g = X.state, q = g.q, c = card(q), x = I[c.id], pid = pidOf(q); q.st = "yes"; q.hit = c.id; q.pic = 1; q.dots = x && x.k === "n" && x.n <= 10 ? 1 : 0; q.got++; q.mute = 0; S.right++; if (by === "finger") S.touch++; K.right(""); g.good = g.at = now(); if (!q.help) knew(pid, c.id, q.n); else if (!q.star) c.half = 1;
    sfx(q.got % 5 ? "ding" : "twinkle", { vol: .8 }); const own1 = x && x.k === "w" && THINGS[c.id.slice(2)]; if (own1) sfx(own1, { vol: .5, ms: 1600, at: now() + 420 });
    const l = c.id === ME ? [sex() === 2 ? bravo() : fm("name")] : [bravo(), x.like ? [x.like, x.of] : it(c.id)]; if (q.star && q.got === HALF) l.push(say("half")); else if (q.star && q.got === TEN - 1) l.push(say("one")); step(l); paint(); try { W.Face && W.Face.set && W.Face.set("joy", 2400); } catch (e) {}
  }
  /** that is not it, for sure (or nobody knew it, twice): the star flies off, she shows and says the right one, they say it together, and ten others begin with it among the first three. In practice
   *  nothing is lost: it comes back three questions later */
  function no(id, why) {
    const g = X.state, q = g.q, c = card(q), x = I[c.id]; q.st = "no"; q.bad = id || ""; q.hit = c.id; q.pic = 1; q.dots = x && x.k === "n" && x.n <= 10 ? 1 : 0; q.mute = why === "mute" ? q.mute + 1 : 0; g.at = now(); if (why !== "mute") g.good = now(); S.wrong++; missed(pidOf(q), c.id); K.wrong();
    if (q.mute > 1) { S.mute++; const l = K.say("quiet"); X.end("nobody answers"); if (l) T().tell && T().tell(l); return; }
    const what = c.id === ME ? isHer(q) : [it(c.id)]; if (q.star) { q.lost++; S.lost++; q.got = 0; sfx("whoosh", { vol: .6 }); sfx("aww", { vol: .45, at: now() + 380 }); step([say("lost"), ...what, say("with")]); } else { if (!c.again) q.l.splice(Math.min(q.i + 3, q.l.length), 0, { id: c.id, again: 1 }); sfx("bloop", { vol: .5 }); step([say("ok"), ...what, say("with")]); }
    paint(); try { W.Face && W.Face.set && W.Face.set(q.star ? "sad" : "kind", 1500); } catch (e) {}
  }
  function restart() { const q = q0(), c = card(q); deal(q, c.id); q.hit = q.bad = ""; q.pic = q.dots = 0; q.st = "redo"; q.at = now(); step([say("restart")]); paint(); }
  function next() { const q = q0(); if (q.star ? q.got >= TEN : q.i >= q.l.length - 1) return q.star ? won() : done(); ask(q.i + 1); }
  /** the first silence, the first «مش عارفة»: the first letter lights up; the picture of what begins with it; the things to count; a moment more */
  function help() {
    const q = q0(), c = card(q), x = I[c.id]; q.help = 1; X.S.hints++; if (c.way === "find") return void step(asking(q)); const w = c.id === ME ? flat(q.name).trim() : x.k === "w" ? x.w : "", l1 = w && L.l.find((id) => I[id].w === w[0]);
    if (l1) { q.lit = 1; step([say("first"), it(l1)]); } else if (x && x.k === "l") { q.pic = 2; step([say("letpic")]); } else if (x && x.k === "n" && x.n <= 10) { q.dots = 1; step([say("dots")]); } else step([say("wait")]); paint();
  }
  /** three cards, and the finger says it */
  function touch(id) { const q = q0(), c = card(q); c.way = "find"; c.three = three(c.id, of(pidOf(q)), id, q.kg, q.name); q.help = 0; q.lit = q.pic = q.dots = 0; q.at = now(); step([say("touch"), c.id === ME ? whereHer(q) : seek(c.id)]); paint(); }
  /** not heard well: again, twice at the most, then the finger. (Another letter was written, and an ear may be wrong about it: once) */
  function unsure(id) { const q = q0(); S.unsure++; q.un += id ? 2 : 1; q.heard1 = id || q.heard1 || ""; if (q.un > 2) return touch(q.heard1); step([/^(?:[es]-[aei]|l-heh)$/.test(card(q).id) ? say("hear", 1) : say("hear")]); }
  async function won() {
    const g = X.state, q = g.q, pid = pidOf(q); q.st = "won"; q.at = now(); S.stars++; X.S.done++; g.rounds++; sfx("fanfare", { vol: .8 }); sfx("yay", { vol: .7, at: now() + 900 }); step([say("won")]); paint(); try { W.Face && W.Face.set && W.Face.set("joy", 6000); W.Fx && W.Fx.play && W.Fx.play("confetti", { tool: true, why: "game" }); } catch (e) {}
    let r = ""; try { const F = W.FaridaBoard; if (F && F.earn) r = String((await F.earn({ pid: pid || null, game: "read" })) || ""); } catch (e) { oops(e); } if (q0() === q) { q.star1 = r || "none"; K.fire(); }
  }
  /** what became of her star, and once more? */
  function tail(q) { const g = sex(), r = q.star1, k = r === "added" ? "added" : r === "other" || r === "enough" ? "mine" : "tell"; q.st = "asked"; X.state.ask = true; X.state.good = X.state.at = now(); step([g === 2 ? ["", K.own(k === "added" ? "النجمة نزلت على لوحتكم!" : k === "mine" ? "كسبتوا نجمة معايا!" : "قولوا لبابا إنكم كسبتوا نجمة، عشان يحطها على اللوحة!")] : fm(k), say("end")]); }
  function done() { const q = q0(), n = q.l.filter((c) => c.ok1).length; q.st = "asked"; X.S.done++; X.state.rounds++; X.state.ask = true; X.state.good = X.state.at = now(); sfx("tada", { vol: .8 }); step(n >= TEN ? [say("ten"), say("end")] : [["", K.own("{قريتي|قريت|قريتوا} " + (["", "واحدة", "اتنين", "تلاتة", "أربعة", "خمسة", "ستة", "سبعة", "تمانية", "تسعة"][n] || "شوية") + " من عشرة! {شاطرة|شاطر|شاطرين} أوي!")], say("end")]); paint(); }

  const HELLO = ["يلا# نلعب على النجمة! عشر أسئلة، عربي وإنجليزي، ولو {جاوبتي|جاوبت|جاوبتوا} عليهم كلهم صح النجمة {ليكي|ليك|ليكم}!", "عندي لعبة حلوة أوي#! عشر أسئلة، {جاوبيهم|جاوبهم|جاوبوهم} كلهم صح {تكسبي|تكسب|تكسبوا} نجمة! يلا!"], ONLY = { w: "يلا# نقرا كلمات سوا! عشر كلمات ورا بعض!", l: "يلا# نتعلم الحروف العربي! عشر حروف ورا بعض!", n: "يلا# نتعلم الأرقام! عشر أرقام ورا بعض!", e: "يلا# نتعلم الحروف الإنجليزي! عشر حروف ورا بعض!" }, NOTE = " والنجمة في لعبة العربي والإنجليزي مع بعض!";
  const G1 = X.GAMES.read = {
    title: "نقرا سوا", can: () => true, face: true,
    fresh() {
      const g = X.state, old = g.q || {}, w = wish(K.said()), f = friend(), pid = who() || old.pid || "", kd = kid(pid) || {}; row = null; going = 0; goes++;
      const kind = w ? w.k : old.kind || "", q = g.q = { kind, star: !kind || kind === "ll" ? 1 : 0, pid, saw: {}, kg: kd.kg || 0, name: f && f.many ? "" : onCard(nameOf(pid) || (f && f.name) || ""), st: "hello", l: [], i: -1, got: 0, lost: 0, mute: 0, noisy: 0, n: 0, from: now(), at: now(), live: 1 };
      if (pid) q.saw[pid] = 1; deal(q, ""); warm(["rd-yes", "rd-yes-f", "rd-q-w", "rd-q-l", "rd-q-n", "rd-q-e", "rd-hear", "rd-lost", "rd-with"]);
    },
    /** her first line is her voice's own (the child's name is in it): the first card comes when it is over */
    ask(first) { const q = X.state.q, f = friend(), nick = f && !f.many && f.nick ? " يا " + f.nick : "", d = today(); q.st = "hello"; q.live = 1; q.from = now(); if (first === false) return K.own("يلا من الأول! عشر أسئلة جداد!"); const note = !q.star && M.note !== d ? NOTE : ""; if (note) { M.note = d; save(); } return K.own((q.star ? HELLO[K.int(HELLO.length)] : ONLY[q.kind]).replace("#", nick)) + note; },
    again() { return this.ask(false); },
    look() { const q = X.state.q, U = W.FaridaUI, v = V(); try { if (v) v.show(U && U.mode && U.mode !== "face" ? null : scene(q)); } catch (e) { oops(e); } return { eyes: null, dots: null }; },
    over() { cut(); try { if (V()) V().show(null); if (W.Face && W.Face.look) W.Face.look(0, 0, 200); } catch (e) { oops(e); } },
    /** her star goes to its board: the board may stand over the game for a moment */
    away: () => { const q = q0(); return !!q && (q.st === "won" || q.st === "asked"); },
    // ---- the child's words, before anybody else gets them (talk.js): → what was done with them, "wait" = not whole yet, null = the ordinary way
    own(txt, whole, toHer, near) {
      const g = X.state, q = g.q, t = flat(txt), n = t.trim().split(" ").length; if (!t.trim()) return "wait"; near = near !== false; q.wordAt = now();
      if (g.ask) { if (!whole) return "wait"; if (!K.yes(t) || !near) return null; try { if (W.FaridaUI && W.FaridaUI.mode && W.FaridaUI.mode !== "face") W.FaridaUI.go("face"); } catch (e) { oops(e); } g.ask = false; g.idle = 0; g.fresh1 = 0; this.fresh(); g.q.st = "redo"; step([say("redo")]); paint(); return "again"; }
      if (q.st === "ask" && card(q)) {
        const c = card(q), touchy = c.way === "find", r = judge(named(q, c), txt, whole);
        if (r.r === "right" && !touchy) { if (!(q.over && !whole)) { yes("voice"); return "yes"; } }
        if (K.out(t) && r.r !== "right") { if (!whole) return "wait"; if (toHer || near) cut(); return null; }   // «مع السلامة»، «وقعت»، «كفاية»، «لعبة تانية»
        // (the pen writes a letter as it hears it and then sometimes makes a word of it, «تي» → «e g g»: what it heard first counts)
        if (!whole) { if (!touchy && !t.trim().split(" ").every((x) => SMALL.test(x)) && judge(named(q, c), txt, true).r === "right") q.part = c.id; return "wait"; }
        const first = q.over, part = q.part === c.id; q.over = 0; q.part = ""; if (r.r === "right" || (part && !touchy && /^(?:clear|mixed|unsure)$/.test(r.r))) return touchy ? "pass" : (yes("voice"), "yes");
        if (r.r === "talk") return wish(txt) || toHer || n > 3 ? null : "pass"; if (!near) return "pass";
        if (r.r === "again") { step(asking(q)); return "again"; } if (r.r === "lost") { q.mute = 0; q.help ? no("", "lost") : help(); return "help"; }
        if (touchy || r.r === "think" || !r.r) return "pass";   // (three cards: only the finger is judged)
        if (r.r === "clear" || r.r === "mixed") { if (first || before(q, txt)) return "pass"; if (r.r === "clear") { no(r.id, "said"); return "no"; } unsure(r.id); return "unsure"; }   // (words that began before this card came)
        if (first || before(q, txt)) return "pass"; unsure(""); return "unsure";
      }
      if (K.out(t) || wish(txt)) { if (!whole) return "wait"; if (toHer || near) cut(); return null; } if (!whole) return "wait"; if (q.st === "with") q.heard = now(); return toHer && n > 3 ? null : "pass";   // (her «برافو», the star that flies: what they shout meanwhile is no question of theirs)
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
      const g = X.state, q = g.q; if (!q || q.st === "asked") { if (q && q.step && !going && t >= q.step.at) go(); if (q && !over(q, t)) g.at = t; return !!(q && (q.step || going || !over(q, t))); } if (t - (g.good || t) > 100000) { X.end("nobody plays"); return true; }
      if (going) { if (t - going < 4000) return true; going = 0; goes++; } const his = !!(T().his && T().his()); if (q.step && t >= q.step.at) go();
      const v = V(), done1 = over(q, t); if (v && v.ear) v.ear(q.st === "ask" && card(q) && card(q).way === "say" && done1);
      if (q.st === "hello") { const a = T().overAt ? T().overAt(q.from) : t; if (a ? t - a > 200 : t - q.from > 15000) begin(); return true; }
      if (q.step || going) return true;
      if (q.st === "yes") { if (done1) { if (card(q)) { if (!card(q).half && !card(q).again) card(q).ok1 = 1; } next(); } return true; }
      if (q.st === "no") { if (done1) { q.st = "with"; q.at = t; q.heard = 0; } return true; }
      if (q.st === "with") { if (his) q.heard = t; if (t - q.at > 8000 || (!his && (q.heard ? t - q.heard > 450 : t - q.at > SAYS))) { if (q.star) restart(); else next(); } return true; }   // (her pen leaves her own words out of what it writes, and the child says the same ones: that somebody spoke is enough)
      if (q.st === "redo") { if (done1) begin(); return true; }
      if (q.st === "won") { if (done1 && (q.star1 || t - q.at > 9000)) tail(q); return true; }
      if (q.st === "ask") {
        if (row && !row.on() && t < row.end - 500 && !his) { step(asking(q)); return true; } if (!done1) { q.v0 = q.v1 = 0; return true; }
        if (card(q).way === "say" && deaf()) { touch(""); return true; }   // (her pen went down in the middle of it: the finger says this one too)
        // somebody spoke, near enough for her ears, and not a word of it was written (a letter said alone, now and then): she asks again at once, she doesn't wait for the silence
        if (his) { q.v1 = 0; if (!q.v0) q.v0 = t; } else if (q.v0) { const v0 = q.v0; if (t - (q.v1 || (q.v1 = t)) < 500) return true; q.v0 = q.v1 = 0; if ((q.wordAt || 0) < v0 && card(q).way === "say" && !q.back) { S.dumb++; unsure(""); return true; } }
        const quiet = T().quiet ? T().quiet() : 0; if (q.back && quiet > 900) { q.back = 0; step(asking(q)); return true; }
        if (quiet > (q.help ? SILENT + 1500 : SILENT)) { if (q.help) no("", "mute"); else help(); return true; }
        if (quiet) q.loud1 = 0; else if (!q.loud1) q.loud1 = t; else if (t - q.loud1 > LIVE && card(q).way === "say") { q.noisy++; q.loud1 = 0; touch(""); }   // (a television, a full room: nobody can be heard here)
        return true;
      }
      return true;
    },
  };
  if (!X.ORDER.includes("read")) X.ORDER.push("read");
  // she tells of it when they ask what she can play, and to a child who is bored
  if (X.LINES && X.LINES.which && X.LINES.bored) { X.LINES.which.push("عندي لعبة النجمة: حروف وكلمات وأرقام! وعندي كمان استغماية، وفوازير، واختلافات بين صورتين! {تحبي|تحب|تحبوا} نلعب إيه؟"); X.LINES.bored.push("طب يلا لعبة جديدة! حروف وكلمات على النجمة، ولا فزورة، ولا استغماية؟"); }

  /** what is on her screen now (read/view.js) */
  function face(q, id) { if (id === ME) return { id, k: "me", t: q.name, pic: "heart" }; const x = I[id]; return { id, k: x.k, t: x.t, pic: x.pic || "", n: x.k === "n" ? x.n : 0 }; }
  function scene(q) {
    const c = card(q), show = c && !/^(?:hello|redo|asked|won)$/.test(q.st), l = !show ? [] : c.way === "find" && q.st === "ask" ? c.three : c.way === "find" && q.bad ? c.three : [c.id];
    return { st: q.st, key: q.n + "." + q.i + "." + (c && c.way) + "." + q.lost, cards: l.map((id) => face(q, id)), hit: q.hit, bad: q.bad, pic: q.pic, lit: q.lit, dots: q.dots, ten: q.star ? q.l.slice(0, TEN).map((x, i) => ({ e: english(x.id) ? 1 : 0, on: i < q.got ? 1 : 0 })) : Array.from({ length: TEN }, (_, i) => ({ e: q.kind === "e" ? 1 : 0, on: i < q.l.filter((x) => x.ok1 || x.half).length ? 1 : 0 })), star: q.star ? { n: q.got, lost: q.lost, big: q.st === "won" || (q.st === "asked" && q.star) ? 1 : 0 } : null };
  }
  W.FaridaRead = { S, I, L, ME, SAME, MIXED, THINGS, judge, plan, three, wish, want, knew, missed, open: (pid, k, kg) => open(of(pid), k, kg), scene: () => { const q = q0(); return q ? scene(q) : null; }, tap: (i) => (X.on === "read" ? G1.tapCard(i) : ""), numWord: (n) => NUM[n][0], nameOf: (id) => (I[id].k === "e" ? ENG : NAMES)[I[id].c].split("|")[I[id].k === "e" ? 1 : 0], formsOf, onCard, who, load, save, reset: () => { M = {}; row = null; going = 0; }, get memory() { return M; }, get row() { return row; },
    /** heartbeat: rounds . stars . lost . right . wrong . not heard well (of them: a voice and not a word written) . by the finger . by her voice from Google */
    hb: () => [S.rounds, S.stars, S.lost, S.right, S.wrong, S.unsure + "/" + S.dumb, S.touch, S.live].join(".") };
})(typeof window === "undefined" ? globalThis : window);
