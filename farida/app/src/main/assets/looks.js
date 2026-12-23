// looks.js: what somebody asks of her FACE is done here, on the tablet, the moment his words are in («اضحكي»، «اغمزي»، «هاتي
// بوسة»، «اعملي وش حزين»، «العبي معايا أشكال بوشك»): her eyes move at once and she only says a little sentence with it.
// Why (measured Dec 23): asked for a look, Google's voice calls the tool for her face, and that call broke its whole session
// («1011 Internal error») 11 times of 20, the same words every time: no answer, a new line, another voice. A child's favourite
// game was the one thing that broke her. With no call there is nothing to break, and the look comes a second sooner.
// FaridaLooks.of(his words, the look before) → { style, ask: true } he asked for it · { style, ask: false } what he said moves her (love, sad …) · null
(function (W) {
  "use strict";
  const flat = (t) => " " + String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " ";
  // not her face: a drawing, a photo, the TV, the house, «don't»
  const NOT = / (ارسم|ارسمي|ارسميلي|ارسمولي|رسمه|نرسم|لوني|صوره|صوريني|صورني|صورينا|تلفزيون|التلفزيون|التليفزيون|ياسمينا|شغلي|شغل|اقفلي|افتحي|كرتون|كارتون|فيلم|بلاش|كفايه|بطلي|متعمليش|ماتعمليش|متضحكيش|ماتضحكيش|متزعليش|ماتزعليش|متعيطيش|ماتعيطيش) /;
  const FACE = "(?:وش|وشك|بوشك|تعبير|شكل)", IS = " " + FACE + " (?:واحد |واحده )?(?:ال|بي|بت)?";
  const ANIMAL = "(?:قط|قطه|قطقوطه|كلب|ارنب|اسد|قرد|بطه|فيل|دب|دبدوب|فار|عصفور|عصفوره|حصان|خروف|نمر|سمكه|ديك|فرخه|كتكوت|معزه|بقره|ضفدع|ضفدعه|سلحفاه|زرافه|تعلب|ديناصور|حيوان)";
  const ASK = [
    ["sad", new RegExp(" (?:ازعلي|ازعل|عيطي|عيط|ابكي) |" + IS + "(?:حزين|زعلان|عيط|عيطي|معيط) ")],
    ["angry", new RegExp(" (?:اتعصبي|اتنرفزي|اغضبي) |" + IS + "(?:غضبان|متعصب|عصبي|متنرفز) ")],
    ["scary", new RegExp(" (?:خوفيني|خوفني|خوفينا|خوفيهم|خضيني) |" + IS + "(?:مرعب|مخيف|خوف|يخوف|عفريت|وحش|شرير|زومبي) ")],
    ["surprised", new RegExp(" (?:اتفاجئي|اتفاجي|اتخضي|اندهشي) |" + IS + "(?:متفاجئ|متفاجي|مستغرب|مندهش|مخضوض) ")],
    ["sleepy", new RegExp(" (?:شخري|اشخري) | غمضي (?:عينك|عينيك|عينيكي|عنيكي|عيونك) |" + IS + "(?:نعسان|نايم|تعبان) ")],
    ["happy", new RegExp(" (?:ابتسمي|ابتسم|ابتسميلي|صقفي|صفقي) |" + IS + "(?:فرحان|مبسوط|سعيد|ضحك|مبتسم) ")],
    ["giggle", / (?:اضحكي|اضحك|اضحكيلي|كركري|قهقهي|ضحكتك|ضحكه) /],
    ["wink", / (?:اغمزي|اغمز|اغمزيلي|غمزي|غمزيلي|غمزه) /],
    ["tongue", / (?:طلعي|طلع|طلعيلي|خرجي|مدي|وريني) (?:لي |ليا )?(?:لسانك|لسانها) /],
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
    ["party", / (?:ارقصي|ارقص|ارقصيلي|رقصه|نرقص) /],
    ["copy", / (?:قلديني|قلدني|قلدينا) /],
    ["peekaboo", / (?:بيكابو|غمضي وفتحي|استخبي واطلعي|استخبي وطلعي) /],
    ["cute", new RegExp(" (?:وش|وشك|شكل|زي|صوت|قلدي|قلديلي) (?:ال)?" + ANIMAL + " ")],
    ["funny", new RegExp(" (?:اشكال|وشوش|تعبيرات) | حركات (?:بوشك|بعينيكي|بعنيكي|بعيونك|مضحكه|حلوه) | (?:بوشك|بعينيكي|بعنيكي|بعيونك) | (?:ال)?مهرج |" + IS + "(?:مضحك|مجنون|غريب|اهبل|عبيط|هبل) ")],
    ["funny", / (?:ضحكيني|ضحكني|ضحكينا|اضحكيني) /, "(وشك بيعمل حركات تضحك دلوقتي لوحده. قولي معاها نكتة صغيرة.)"],
    ["funny", / (?:اعملي|اعمل|اعمليلي|وريني|هاتي) (?:لي |ليا )?(?:وش|وشك|تعبير) | (?:اعملي|اعمليلي|قلدي) (?:لي |ليا )?زي /],
  ];
  const FEEL = [
    ["love", / (?:بحبك|بحبكم|بحبكي|بتحبيني|بموت فيكي|وحشتيني|احبك) /],
    ["sad", / (?:زعلان|زعلانه|متضايق|متضايقه|مضايق|مضايقه|مخنوق|مخنوقه|حزين|حزينه|بعيط) /],
    ["joy", / (?:مبسوط|مبسوطه|فرحان|فرحانه|نجحت) /],
  ];
  // «كمان واحدة»، «تاني» right after a look: the same again (a run of funny ones: the next kind, so a child gets a new one)
  const MORE = /(?:تاني|تانيه|كمان|غيرها|غيره|اعمليها)/, SMALL = /^(?:يا|فريده|فاريتا|كمان|تاني|تانيه|مره|واحد|واحده|اعمليها|اعمليه|اعملي|اعمليلي|وش|وشك|الوش|الاشكال|غيره|غيرها|طب|طيب|يلا|بقي|بقا|عايز|عايزه|ده|دي|عشان|خاطري|حاجه|لا|اه|و)$/;
  const NEXT = { funny: "silly", silly: "crazy", crazy: "cute", cute: "funny" };
  function of(text, last) {
    let t = flat(text); if (t.length < 4 || NOT.test(t)) return null;
    t = t.replace(/ (?:ممكن|تعرفي|تقدري|عايزك|عايزاكي|عاوزك|يلا) ت(\p{L}+)(?= )/u, " ا$1 $1");   // «ممكن تضحكي» = «اضحكي»
    const w = t.trim().split(" ").filter((x) => !/^ه+[اه]*$/.test(x)); if (last && w.length && w.length <= 6 && MORE.test(t) && w.every((x) => SMALL.test(x))) return { style: NEXT[last] || last, ask: true, say: "(وشك بيعملها تاني دلوقتي لوحده. قولي معاها جملة صغيرة وبس.)" };
    const a = ASK.find((x) => x[1].test(t)); if (a) return { style: a[0], ask: true, say: a[2] || "" };
    if (/ (?:انتي|انت|ليه|هو|هي|مين) /.test(t) && !/ بحبك| بتحبيني/.test(t)) return null;   // he asks about somebody's mood
    const f = FEEL.find((x) => x[1].test(t)); return f ? { style: f[0], ask: false } : null;
  }
  /** what Google's voice is told with his words: her face does it by itself */
  const note = (l) => (!l ? "" : l.say ? l.say : l.ask ? "(وشك بيعملها دلوقتي لوحده. قولي معاها جملة صغيرة وبس.)" : "(وشك حاسس معاه لوحده. ردّي بالكلام وبس.)");
  W.FaridaLooks = { of, flat, note, styles: [...new Set(ASK.concat(FEEL).map((x) => x[0]))] };
})(typeof window === "undefined" ? globalThis : window);
