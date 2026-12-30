// build 99 (Dec 24, 20:59: he asked her how stars and X's are added to the naughty board, and she made the answer up: «you press on it where you want»): how a thing of hers is
// used, said as it really is, word for word. The board is only looked at on her tablet; stars and X's are given and taken back from his phone alone (his rule, board.js), so she never
// says that she put one. Asked how many there are, she counts them on the board itself (counts only: never a name, never a reason). Everything else gets no line.
// build 100 (Dec 24, 21:22: «وريني بس معاكي كام نجمة؟» and she said five where the board held two; «وريني النوتي بورد» and she said that she had no such thing): the board opens by
// itself for who asks to see it (`show`), what each star is for is read from the board («ليه خدت النجمة؟»), and how one is given or taken back is said as his phone does it since then:
// a call with her there («ادي نجمة عشان …»), or the board's page, «امسح» beside each one.
(function (W) {
  "use strict";
  const flat = (t) => " " + String(t || "").toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ";
  const STAR = "(?:و|ب|ل)?(?:ال|لل)?(?:نجمه|نجمتين|نجمات|نجوم|نجومي|نجمتي|نجومها|نجومه|اكس|اكسات|اكسين|اكسس|x|xs|x s)", BOARD = "(?:(?:ال)?(?:نوتي|ناوتي|نوطي|naughty) ?(?:بورد|board)?|(?:ال|لل|عال)?(?:بورد|board)|(?:ال)?لوحه (?:ال)?نجوم|(?:ال|ل|عال|بال)?لوحه|لوحتي)";
  const any = (w) => new RegExp(" (?:" + w + ") "), star = any(STAR), board = any(BOARD), OURS = / (?:(?:ال)?(?:نوتي|ناوتي|نوطي|naughty)|لوحه (?:ال)?نجوم) /, HOW = / (?:ازاي|ازي|كيف|منين|بايه|(?:اعمل|نعمل|يعمل|تعمل) ايه عشان|عشان (?:\S+ ){1,4}(?:اعمل|نعمل) ايه|(?:ايه )?(?:ال)?طريقه) /;
  const ADD = any("[اينتبه]{0,3}(?:زود|زوود|ضيف|ضاف|حط)\\S*|(?:ا|ن|ب|بن|ت|ي)دي(?:ها|له|لها|هم|لهم)?|(?:ا|ن|ب|بن)سجل\\S*|(?:ا|ن|ب|بن)كتب\\S*");
  const DEL = any("(?:ا|ن|ب|بن|ي|ت|ه)?شيل\\S*|(?:ا|ن|ب|بن|ي|ت|ه)مسح\\S*|[يتب]\\S*تمسح\\S*|(?:ا|ن|ب|بن)لغي\\S*|(?:ا|ن|ب|بن|ي)غير\\S*|(?:ا|ن|ب|بن)نقص\\S*");
  const GET = any("(?:ا|ن|ب|بن)?(?:اخد|خد|جيب|كسب|جمع|لم)|ناخد|اجيب|يبقي (?:عندي|معايا)|تبقي (?:عندي|معايا)|اكسب|اجمع");
  const OPEN = any("(?:ا|ن|ب|بن)(?:فتح|شوف|وصل|تفرج|رجع)\\S*|اتفرج|نتفرج"), WHEN = / (?:امتي|يوم ايه|انهي يوم|كل قد ايه) /, FRESH = any("(?:ب|ه)?(?:ت|ي)?(?:ت)?(?:فضي|فضا|مسح|بدا|بدأ|صفر|صفي)\\S*|ريست|من الاول");
  // an order to her, at the head of what is said: «زودي نجمة»، «يا فريدة ممكن تحطي إكس»، «اديني نجمة»
  const ORDER = new RegExp("^(?: (?:يا|فريده|لو|سمحتي|سمحت|من|فضلك|بليز|ممكن|طب|طيب|يلا|بقي|بقا|معلش|حبيبتي|عايزك|عاوزك|عايزاكي|عاوزاكي|تعالي|بصي))* (?:(?:ت)?(?:زودي|ضيفي|حطي|سجلي|كتبي|شيلي|مسحي)(?:لي|لها|له|لنا|لهم|هم|ها)?|اكتبي(?:لي|لها|له)?|امسحي(?:لي|لها|له|ها)?|الغي|اديني|ادينا|اديها|اديله|اديلها|اديهم|تديني|تدينا|تديها|تديله) (?:\\S+ ){0,3}?(?:" + STAR + ") ");
  const COUNT = [new RegExp(" (?:معايا|معاها|معاه|معانا|معاكي|معاك|عندي|عندها|عنده|عندنا|عندك|عندكي|اخدت|خدت|جبت|ليا|ليها|جمعت|كسبت|فيها|فيه|هناك) (?:\\S+ )?كام (?:" + STAR + ") "), new RegExp(" كام (?:" + STAR + ") (?:\\S+ ){0,2}?(?:معايا|معاها|معاه|معانا|معاكي|معاك|عندي|عندها|عنده|عندنا|عندك|ليا|ليها|الاسبوع|النهارده|دلوقتي|في " + BOARD + "|علي " + BOARD + "|" + BOARD + ") "),
    / (?:في|فيه|فاضل|باقي|لسه|مابقاش|مبقاش|بقي) (?:في |فيه )?(?:اي )?(?:اكس|اكسات|اكسين)(?: تاني)?(?: علي اللوحه| عاللوحه)?(?: دلوقتي)?(?: ولا لا| ولا لء)? $/];
  // to see it: «وريني النوتي بورد»، «افتحي لوحة النجوم»، «فين نجومي؟». «وريني نجوم» with no «ال» is about her eyes (looks.js)
  const SEEW = "و?ري(?:ني|نا|ها|ه|هم|هالي|هالنا)|افتحي(?:لي|لنا|ها|هالي|هالنا)?|هاتي(?:لي|لنا|ها|هالي)?|طلعي(?:لي|لنا|ها|هالي)?|اعرضي(?:لي|لنا|ها)?|جيبي(?:لي|لنا|ها)?|فرجيني|فرجينا|(?:ا|ن|ت|ي|ب|بن)شوف|(?:ا|ن|ت|ي)تفرج|(?:ا|ن)فتح", SEE = any(SEEW), NOSEE = new RegExp(" (?:مش|موش|بلاش|اوعي) (?:\\S+ ){0,2}(?:" + SEEW + ") ");
  const MINE = " (?:نجومي|نجمتي|نجومها|نجومه|النجوم (?:بتاعتي|بتاعتها|بتوعي|بتوعها)) ", THE = new RegExp(" (?:ال|لل)(?:نجوم|نجمات|اكس|اكسات|اكسين|x|xs) |" + MINE), FIND = / فين /, OURSTAR = new RegExp(MINE);
  // what for: «ليه عندي إكس؟»، «كل نجمة عشان إيه؟»
  const WHY = / (?:ليه|(?:عشان|علشان) ايه|سببها|سببه|سببهم|اسباب|السبب|بسبب ايه) /, HERS = / (?:خدت\S*|اخدت\S*|خد|اخد|معايا|معاها|معاه|معاكي|عندي|عندها|عنده|اديت\S*|ادت\S*|ادا\S*|حط\S*|جبت|كسبت|دي|ده|دول|كل|اخر|اللي|اسباب) /, SKY = / (?:[بت]\S*(?:لمع|نور|طلع|قع|قرب|دور|تحرك)\S*|بعيده|كبيره|صغيره) /, XO = / (?:ال)?(?:اكس|x) ?(?:او|اوه|o|0) /;
  const OTHER = / (?:(?:ال|لل|ب|في ?)?رسم\S*|(?:ال|لل)?صوره|(?:ال)?سما|(?:ال)?فضاء|(?:ال)?بحر|(?:ال)?لعبه|(?:ال)?سينما|(?:ال)?فيلم|(?:ال)?تلفزيون|بوكس|بلايستيشن|بلاي ستيشن|xbox|(?:ال)?فندق|عينيكي|عينيك|وشك|(?:ال)?ايفون|iphone|(?:ال)?(?:كي|داش|مازر|مذر|سكيت) ?بورد) /;
  const num = (n) => (W.FaridaSure && W.FaridaSure.num ? W.FaridaSure.num(n) : String(n));
  const stars = (n) => (n === 0 ? "ولا نجمة" : n === 1 ? "نجمة واحدة" : n === 2 ? "نجمتين" : n <= 10 ? ["تلات", "أربع", "خمس", "ست", "سبع", "تمن", "تسع", "عشر"][n - 3] + " نجوم" : num(n) + " نجمة"), exes = (n) => (n === 0 ? "ولا إكس" : n === 1 ? "إكس واحد" : num(n) + " إكس");
  function count(v) {
    const s = +v.star || 0, x = +v.x || 0; if (!s && !x) return "لسه مفيش ولا نجمة ولا إكس الأسبوع ده. أول نجمة جاية!";
    return "الأسبوع ده على اللوحة " + (s ? stars(s) : "") + (s && x ? " و" : "") + (x ? exes(x) : "") + (!x ? "، ومفيش ولا إكس. برافو!" : !s ? "، ولسه مفيش ولا نجمة. أول نجمة جاية!" : ".");
  }
  /** what the newest three are for (kind: star | x | "" both) */
  function whyOf(v, kind) {
    const all = (v.items || []).filter((i) => i && (!kind || i.k === kind)), l = all.slice(-3).reverse(), B = W.FaridaBoard, clean = B && B.reason ? B.reason : (w) => String(w || "").trim();
    if (!l.length) return kind === "x" ? "مفيش ولا إكس على اللوحة الأسبوع ده. برافو!" : kind ? "لسه مفيش ولا نجمة الأسبوع ده. أول نجمة جاية!" : count(v);
    const one = (i, n) => { const w = clean(i.why), s = i.k === "star"; return (!n ? (s ? "آخر نجمة" : "آخر إكس") : kind ? (s ? "واللي قبلها" : "واللي قبله") : s ? "وقبلها نجمة" : "وقبلها إكس") + (w ? " عشان " + w : " من غير سبب مكتوب"); };
    return l.map(one).join("، ") + "." + (all.length > l.length ? " والباقي المسوه على اللوحة وأنا أقول سببه." : "");
  }
  const g3 = (a, b, c, g) => (g === 1 ? a : g === 0 ? b : c);
  /** his words → {k: how | del | get | order | open | week | count | show | why, say: her sentence, show: the board opens with it}, or null. o.kid: the child she chats with ({g: 1 a girl, 0 a boy, 2 a few}); o.v: the board; o.away: not at home */
  function of(text, o) {
    const t = flat(text), w = t.trim().split(" "), x = o || {}, kid = x.kid; if (w.length < 2 || w.length > 18) return null;
    const S = star.test(t), B = board.test(t); if ((!S && !B) || ((OTHER.test(t) || XO.test(t)) && !OURS.test(t))) return null;
    const out = (k, say, show) => (show ? { k, say, show: true } : { k, say }), see = SEE.test(t) && !NOSEE.test(t), gone = "اللوحة مش واصلالي من البيت دلوقتي، اسألوني كمان شوية.", g = kid ? kid.g : 2, good = g3("اعملي حاجة حلوة، رتّبي أوضتك مثلا، وهتاخدي نجمة!", "اعمل حاجة حلوة، رتّب أوضتك مثلا، وهتاخد نجمة!", "اعملوا حاجة حلوة، رتّبوا أوضتكم مثلا، وهتاخدوا نجمة!", g) + (W.FaridaRead && !x.away ? g3(" أو تعالي نلعب لعبة الحروف: عشرين سؤال صح وتكسبي نجمة!", " أو تعالى نلعب لعبة الحروف: عشرين سؤال صح وتكسب نجمة!", " أو تعالوا نلعب لعبة الحروف: عشرين سؤال صح وتكسبوا نجمة!", g) : "");   // (build 101: his word of 22:15, the game's star)
    if (S && COUNT.some((r) => r.test(t))) return x.away ? null : out("count", x.v ? count(x.v) : gone, see && !!x.v);
    if (ORDER.test(t)) return out("order", kid ? "أنا ماقدرش أحط نجوم ولا إكس، دول بييجوا من موبايل بابا بس. " + good : "ماقدرش أعملها من هنا، دي من الموبايل بس: كلمني هناك وقول لي " + (DEL.test(t) ? "أشيل أنهي واحدة، أو من تاب فريدة، لوحة النجوم، كلمة امسح جنب كل واحدة." : "ادي نجمة وعشان إيه، أو من تاب فريدة، لوحة النجوم."));
    if (WHEN.test(t) && FRESH.test(t)) return out("week", "اللوحة بتبدأ من الأول كل أسبوع، يوم السبت الساعة اتناشر بالليل.");
    if (!HOW.test(t)) {
      if (x.away) return null; const xs = / (?:و|ب|ل)?(?:ال|لل)?(?:اكس\S*|x|xs) /.test(t), st = / (?:و|ب|ل)?(?:ال|لل)?(?:نجم\S*|نجوم\S*) /.test(t);
      if (S && WHY.test(t) && HERS.test(t) && !SKY.test(t)) return x.v ? out("why", whyOf(x.v, xs && !st ? "x" : st && !xs ? "star" : ""), true) : out("why", gone);
      if ((see && (B || THE.test(t))) || (FIND.test(t) && (B || OURSTAR.test(t)))) return x.v ? out("show", "أهي لوحة النجوم! " + count(x.v), true) : out("show", gone);
      return null;
    }
    if (S && DEL.test(t)) return out("del", kid ? "بابا بس اللي بيغيّر اللوحة، من موبايله. " + good : "من برنامجي على الموبايل بس: تاب فريدة، وبعدها لوحة النجوم، وجنب كل واحدة كلمة امسح. أو كلمني من هناك وقول لي أشيل أنهي واحدة.");
    if (S && ADD.test(t)) return out("how", kid ? "بابا هو اللي بيحط النجوم والإكس، من موبايله. " + good : "من برنامجي على الموبايل بس: كلمني هناك وقول لي ادي نجمة عشان كذا، أو من تاب فريدة، لوحة النجوم، نكتب السبب وندوس نجمة أو إكس. هنا على التابلت اللوحة للفرجة، وأي نجمة نلمسها أقول سببها.");
    if (S && GET.test(t)) return out("get", kid ? "بابا بيحط النجمة من موبايله لما يحصل حاجة حلوة. " + good : "النجمة بتتحط من برنامجي على الموبايل لما يحصل حاجة حلوة: تاب فريدة، وبعدها لوحة النجوم.");
    if (B && ADD.test(t)) return out("how", kid ? "بابا هو اللي بيحط النجوم والإكس، من موبايله. " + good : "من برنامجي على الموبايل بس: كلمني هناك وقول لي ادي نجمة عشان كذا، أو من تاب فريدة، لوحة النجوم، نكتب السبب وندوس نجمة أو إكس.");
    if (B && OPEN.test(t)) return out("open", "النجمة والإكس اللي على يمين الشاشة بيفتحوا لوحة النجوم على طول. أو قولوا لي: وريني لوحة النجوم.");
    return null;
  }
  W.FaridaHow = { of, count, stars, exes, whyOf,
    /** with what is true now: who is in front, the board as it stands, where she is */
    line: (text) => { if (W.FaridaKid && W.FaridaKid.off && W.FaridaKid.off("board.js")) return null; const P = W.FaridaPals, B = W.FaridaBoard, O = W.Office; let kid = null, away = false; try { kid = P && P.friend ? P.friend() : null; away = !!(O && O.place && O.place() !== "home"); } catch (e) { /* as if nobody were known */ } return of(text, { kid, v: B && B.v, away }); } };
})(window);
