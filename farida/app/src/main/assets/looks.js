// looks.js: what somebody asks of her FACE is done here, on the tablet, the moment his words are in («اضحكي»، «اغمزي»، «هاتي
// بوسة»، «اعملي وش حزين»، «العبي معايا أشكال بوشك»): her eyes move at once and she only says a little sentence with it.
// Why (measured Dec 23): asked for a look, Google's voice calls the tool for her face, and that call broke its whole session
// («1011 Internal error») 11 times of 20, the same words every time: no answer, a new line, another voice. A child's favourite
// game was the one thing that broke her. With no call there is nothing to break, and the look comes a second sooner.
// FaridaLooks.of(his words, the look before) → { style, ask: true } he asked for it · { style, ask: false } what he said moves her (love, sad …) · null
// Build 78: her 80 moves (moves.js, their words in moves-say.js) come the same way: { style: "m:pizza", names, ask } · topic: he only spoke of it
(function (W) {
  "use strict";
  const flat = (t) => " " + String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " ";
  // not her face: a drawing, a photo, the TV, the house, «don't»
  const NOT = / (ارسم|ارسمي|ارسميلي|ارسمولي|رسمه|نرسم|لوني|صوره|صوريني|صورني|صورينا|تلفزيون|التلفزيون|التليفزيون|ياسمينا|شغلي|شغل|اقفلي|افتحي|كرتون|كارتون|فيلم|بلاش|كفايه|بطلي|متعمليش|ماتعمليش|متضحكيش|ماتضحكيش|متزعليش|ماتزعليش|متعيطيش|ماتعيطيش) /;
  // said to somebody else («اضحكي يا بنتي»), about something («ده زي القرد»), «اعملي زي ما قلتلك»
  const OTHER = / يا (?!(?:فريده|سلام|رب|ربي|تري|عم|باشا|قمر|حلوه|عسل|سكر|لهوي|نهار|جماعه|ستي|ريت|شيخه|ساتر|ستار) )\S| زي ما | في (?:ال)?(?:فرح|ضهر|عربيه) | (?:للولد|للبنت|للصوره|السرير) |^ (?:ده|دي) (?!.* (?:اعملي|قلدي) )/;
  const FACE = "(?:وش|وشك|بوشك|تعبير|شكل)", IS = " " + FACE + " (?:واحد |واحده )?(?:ال|بي|بت)?";
  const ANIMAL = "(?:قط|قطه|قطقوطه|كلب|ارنب|اسد|قرد|بطه|فيل|دب|دبدوب|فار|عصفور|عصفوره|حصان|خروف|نمر|سمكه|ديك|فرخه|كتكوت|معزه|بقره|ضفدع|ضفدعه|سلحفاه|زرافه|تعلب|ديناصور|حيوان)";
  const ASK = [
    ["sad", new RegExp(" (?:ازعلي|عيطي|ابكي) |^(?: (?:يا|فريده|طب|يلا))* (?:ازعل|عيط) (?!منك)|" + IS + "(?:حزين|زعلان|عيط|عيطي|عياط|معيط) ")],
    ["angry", new RegExp(" (?:اتعصبي|اتنرفزي|اغضبي) |" + IS + "(?:غضبان|متعصب|عصبي|متنرفز) ")],
    ["scary", new RegExp(" (?:خوفيني|خوفني|خوفينا|خوفيهم|خضيني) |" + IS + "(?:مرعب|مخيف|خوف|يخوف|عفريت|وحش|شرير|زومبي) ")],
    ["surprised", new RegExp(" (?:اتفاجئي|اتفاجي|اتخضي|اندهشي) |" + IS + "(?:متفاجئ|متفاجي|مستغرب|مندهش|مخضوض) ")],
    ["sleepy", new RegExp(" (?:شخري|اشخري) | غمضي (?:عينك|عينيك|عينيكي|عنيكي|عيونك) (?!و(?:عد|نام|استخب|انا|هات))|" + IS + "(?:نعسان|نايم|تعبان) ")],
    ["happy", new RegExp(" (?:ابتسمي|ابتسم|ابتسميلي|صقفي|صفقي) |" + IS + "(?:فرحان|مبسوط|سعيد|ضحك|مبتسم) ")],
    ["giggle", / (?:اضحكي|اضحك|اضحكيلي|كركري|قهقهي|ضحكتك|ضحكه) /],
    ["wink", / (?:اغمزي|اغمز|اغمزيلي|غمزي|غمزيلي|غمزه) /],
    ["tongue", / (?:طلعي|اطلعي|طلع|طلعيلي|خرجي|مدي|مد|وريني) (?:لي |ليا )?(?:لسانك|لسانها) /],
    ["shy", / (?:بوسه|بوسيني|بوسني|بوسينا|اتكسفي|اتكسف|انكسفي) /],
    ["love", / (?:اعملي|هاتي|وريني|اعملىلي|اعمليلي|ارمي) (?:لي |ليا )?(?:قلب|قلوب|حضن) | احضنيني /],
    ["bounce", / (?:نطي|انطي|نط|اتنططي|نطيلي|طيري) /],
    ["curious", / بصي (?:فوق|تحت|يمين|شمال|وراكي|هناك|لفوق|لتحت) /],
    ["yawn", / (?:اتاوبي|اتاوب|اتثاوبي|تاوبي) /],
    ["sneeze", / (?:اعطسي|اعطس|عطسي) /],
    ["dizzy", / (?:دوخي|دوخ) | لفي (?:ب)?(?:عينك|عينيك|عينيكي|عنيكي|عيونك) /],
    ["balloons", / (?:هاتي|هات|اعملي|اعمليلي|وريني|طيري|ارمي) (?:لي |ليا )?(?:ال)?بالون(?:ه|ات)? /],
    ["fireworks", / (?:العاب ناريه|صواريخ العيد) /],
    ["rainbow", / قوس قزح /],
    ["bubbles", / (?:فقاع|فقاعات|فقاقيع) /],
    ["party", / (?:ارقصي|ارقص|ارقصيلي|رقصه|نرقص|رقصيني) /],
    ["confetti", / (?:كونفيتي|ورق ملون|زينه وورق) /],
    ["music", / (?:اعملي|اعمليلي|هاتي|طلعي|وريني) (?:لي |ليا )?(?:ال)?(?:مزيكا|موسيقي|نوت|نوته) /],
    ["snow", / (?:نزلي|اعملي|اعمليلي|هاتي|وريني) (?:لي |ليا )?(?:ال)?تلج /],
    ["rain", / (?:نزلي|اعملي|اعمليلي|هاتي|وريني) (?:لي |ليا )?(?:ال)?مطر(?:ه)? /],
    ["stars", / (?:اعملي|اعمليلي|هاتي|وريني) (?:لي |ليا )?(?:ال)?نجوم /],
    ["copy", / (?:قلديني|قلدني|قلدينا) /],
    ["peekaboo", / (?:بيكابو|غمضي وفتحي|استخبي واطلعي|استخبي وطلعي) /],
    ["cute", new RegExp(" (?:صوت|قلدي|قلديلي) (?:ال|صوت |صوت ال)?" + ANIMAL + " "), (t) => { const c = W.FaridaSure && W.FaridaSure.cry ? W.FaridaSure.cry(t) : ""; return c ? "(وشك بيعملها دلوقتي لوحده. قولي بصوتك دلوقتي على طول: «" + c + "» وبعدها جملة صغيرة تضحّك.)" : "(وشك بيعملها دلوقتي لوحده. قلّدي الصوت بصوتك إنتي دلوقتي مرتين تلاتة، في جملة صغيرة.)"; }],
    ["cute", new RegExp("(?:^(?: (?:يا|فريده|طب|طيب|يلا|لا|كمان|عايز|عايزه|عايزين|ممكن|بقي|ابقي|خليكي|هاتي|لي|ليا))*| (?:اعملي|اعمل|اعمليلي|قلدي|قلديلي|وريني|ورينا)(?: \\S+){0,2}) (?:وش|وشك|شكل|زي) (?:ال)?" + ANIMAL + " ")],
    ["funny", new RegExp(" (?:اشكال|وشوش|تعبيرات) | حركات (?:بوشك|بعينيكي|بعنيكي|بعيونك|مضحكه|حلوه) | (?:العبي|العب|نلعب|اعملي|اعمليلي|وريني|هاتي)(?: \\S+){0,3} (?:بوشك|بعينيكي|بعنيكي|بعيونك) | (?:ال)?مهرج |" + IS + "(?:مضحك|مجنون|غريب|اهبل|عبيط|هبل) ")],
    ["funny", / (?:ضحكيني|ضحكينا|اضحكيني) | ضحكني (?:$|يا فريده|شويه|بقي)/, () => "(وشك بيعمل حركات تضحك دلوقتي لوحده. قولي معاها " + (W.FaridaSure && W.FaridaSure.joke ? W.FaridaSure.joke() : "نكتة صغيرة.") + ")"],
    ["funny", / (?:اعملي|اعمل|اعمليلي|وريني|هاتي) (?:لي |ليا )?(?:وش|وشك|تعبير) | (?:اعملي|اعمليلي|قلدي) (?:لي |ليا )?زي /],
  ];
  const FEEL = [
    ["love", / (?:بحبك|بحبكم|بحبكي|بتحبيني|بموت فيكي|وحشتيني|احبك) /],
    ["sad", / (?:زعلان|زعلانه|متضايق|متضايقه|مضايق|مضايقه|مخنوق|مخنوقه|حزين|حزينه|بعيط) /],
    ["joy", / (?:مبسوط|مبسوطه|فرحان|فرحانه|نجحت) /],
  ];
  // «كمان واحدة»، «تاني» right after a look: the same again (a run of funny ones: the next kind, so a child gets a new one)
  const MORE = /(?:تاني|تانيه|كمان|غيرها|غيره|اعمليها)/, SMALL = /^(?:يا|فريده|فاريتا|كمان|تاني|تانيه|مره|واحد|واحده|اعمليها|اعمليه|اعملي|اعمليلي|وش|وشك|الوش|الاشكال|غيره|غيرها|طب|طيب|يلا|بقي|بقا|عايز|عايزه|ده|دي|عشان|خاطري|حاجه|لا|اه|و|حركه|حركات|جديده|جديد|وريني|هاتي)$/;
  const NEXT = { funny: "silly", silly: "crazy", crazy: "cute", cute: "funny" };
  function of(text, last, kid, face) {
    const l = asked(text, last, face); if (l || !W.FaridaMovesSay) return l; const t = flat(text); return t.length < 4 || NOT.test(t) ? null : W.FaridaMovesSay.topic(t, kid);
  }
  const LOVED = ["@love", "hearthands", "shyhide", "blowkiss", "hug"];   // «بحبك»: not the same hearts every time
  // «اعملي حركات بوشك» came out of Google's ears as «عامل ايه حركات بوشك» (Dec 23, 21:08): a question that nobody asks
  const HEARD = / (?:عامل ايه|عامله ايه|عاملين ايه|عاملي|عاملين|عمليلي|عملي|اعمل ايه|اعمل لي|اعملي ايه) (?=(?:شويه |كام |لي |ليا |لنا )?(?:ال)?(?:حركه|حركات|وش|وشوش) )/;
  function asked(text, last, face) {
    const M = W.FaridaMovesSay; let t = flat(text); if (t.length < 4 || NOT.test(t)) return null; t = t.replace(HEARD, " اعملي ");
    if (face && M && M.SAME.test(t)) return M.SHOW.test(t) ? { style: "m:show", names: null, ask: true, sorry: true } : M.sorry(last);   // they speak of her face, and he saw nothing move
    t = t.replace(/ (?:ممكن|تعرفي|تقدري|عايزك|عايزاكي|عاوزك|يلا) ت(\p{L}+)(?= )/u, " ا$1 $1");   // «ممكن تضحكي» = «اضحكي»
    const w = t.trim().split(" ").filter((x) => !/^ه+[اه]*$/.test(x)); if (last && w.length && w.length <= 6 && MORE.test(t) && w.every((x) => SMALL.test(x))) return last.slice(0, 2) === "m:" ? (M ? M.next(last) : null) : { style: NEXT[last] || last, ask: true, say: "(وشك بيعملها تاني دلوقتي لوحده. قولي معاها جملة صغيرة وبس.)" };
    if (/ (?:ايه|ازاي|ليه|هندسيه|موضوع|معني|كام|تعبير عن|تعبيرات) /.test(t) && !(M && (M.ANY.test(t) || M.SHOW.test(t) || (M.newer && M.newer(t)))) && !/ (?:اعملي|اعمليلي|قلدي|قلديلي|وريني|العبي) (?!تعبير عن|موضوع|ايه|ازاي)/.test(t) && !/ بحبك| بتحبيني/.test(t)) return null;   // homework, a question: her words answer it («صوت الأسد اسمه إيه؟»)
    if (/ تعبير عن /.test(t)) return null;
    const mv = M && !OTHER.test(t.replace(M.OWN, "")) ? M.ask(t) : null; if (mv) return mv;
    const a = !OTHER.test(t) && ASK.find((x) => x[1].test(t)); if (a && M && a[0] === "funny" && !a[2]) return M.NOTHERS.test(t) ? null : { style: "m:show", names: null, ask: true };   // build 81: a funny face = moves that are seen, not a wink
    if (a) return { style: a[0], ask: true, say: (typeof a[2] === "function" ? a[2](t) : a[2]) || "" };
    if (/ (?:انتي|انت|ليه|هو|هي|مين) /.test(t) && !/ بحبك| بتحبيني/.test(t)) return null;   // he asks about somebody's mood
    if (/ (?:مش|ولا|مكنتش|ماكنتش) (?:بحبك|بحبكم|مبسوط|مبسوطه|فرحان|فرحانه|زعلان|زعلانه|متضايق|متضايقه|مضايق|مضايقه|حزين|حزينه) /.test(t)) return null;   // «أنا مش زعلان»: not the look of it
    const f = FEEL.find((x) => x[1].test(t)); if (f && f[0] === "joy" && M && M.topic(t, false)) return null;   // «نجحت»: she claps
    return f ? Object.assign({ style: f[0], ask: false }, M && f[0] === "love" ? { names: LOVED } : null) : null;
  }
  /** what Google's voice is told with his words: her face does it by itself. A look that is a mood is said to be HERS: told only «your face is making it»
   *  she asked HIM «مالك زعلان ليه؟», «شكلك متعصب أوي» after «اعملي وش زعلان» (Dec 23: 5 of 5) */
  const ACT = { sad: "زعلانة", angry: "متعصبة", scary: "مرعبة", surprised: "متفاجئة", sleepy: "نعسانة", happy: "فرحانة", giggle: "بتضحكي", shy: "مكسوفة", yawn: "نعسانة", dizzy: "دايخة" };
  const note = (l, move) => (!l ? "" : move && l.ask && W.FaridaMovesSay ? W.FaridaMovesSay.line(l, move) : l.say ? l.say : l.ask && ACT[l.style] ? "(وشك إنتي اللي بيعملها دلوقتي وهو بيتفرج عليكي: إنتي " + ACT[l.style] + ". مثّليها بصوتك في جملة صغيرة عن نفسك.)" : l.ask ? "(وشك بيعملها دلوقتي لوحده. قولي معاها جملة صغيرة وبس.)" : "(وشك حاسس معاه لوحده. ردّي بالكلام وبس.)");
  W.FaridaLooks = { of, flat, note, styles: [...new Set(ASK.concat(FEEL).map((x) => x[0]))] };
})(typeof window === "undefined" ? globalThis : window);
