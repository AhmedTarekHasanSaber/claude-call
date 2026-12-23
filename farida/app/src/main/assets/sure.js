// sure.js: what the tablet knows for certain goes to Google's voice right beside his question, worked out and said the way it is
// said here («تسعة ونص وخمسة»، «فاضل تمانية وأربعين يوم»), and the few asks it kept getting wrong get one line of what to do.
// Why (Dec 23, every graded talk of the night put together): most lines were right every time, and a few went wrong again and
// again, not by chance: «الساعة كام؟» (4 of 5: «تسعة», or it stopped before the number), the days left to Ramadan (307 instead of
// 48), «عايزة ألعب معاكي لعبة» answered by a question, «فكريني بكرة» by a promise nobody keeps. The tablet needs no guess there.
// FaridaSure.of(his words, now) → the line for Google, in brackets, or "" · plain ES5-ish, no timers, nothing leaves the tablet.
(function (W) {
  "use strict";
  const flat = (t) => W.FaridaLooks ? W.FaridaLooks.flat(t) : " " + String(t || "") + " ";
  // ---- numbers as they are said in Cairo
  const N = ["صفر", "واحد", "اتنين", "تلاتة", "أربعة", "خمسة", "ستة", "سبعة", "تمانية", "تسعة", "عشرة", "حداشر", "اتناشر", "تلتاشر", "أربعتاشر", "خمستاشر", "ستاشر", "سبعتاشر", "تمنتاشر", "تسعتاشر"];
  const T = ["", "", "عشرين", "تلاتين", "أربعين", "خمسين", "ستين", "سبعين", "تمانين", "تسعين"], H = ["", "مية", "ميتين", "تلتمية", "ربعمية"];
  const FEW = ["", "", "", "تلات", "أربع", "خمس", "ست", "سبع", "تمن", "تسع", "عشر"];
  function num(n) {
    const h = Math.floor(n / 100), r = n % 100, a = [];
    if (h) a.push(H[h]); if (r && r < 20) a.push(N[r]); else if (r) { if (r % 10) a.push(N[r % 10]); a.push(T[Math.floor(r / 10)]); }
    return a.length ? a.join(" و") : N[0];
  }
  /** «يوم واحد»، «يومين»، «تلات أيام»، «تمانية وأربعين يوم» */
  const days = (n) => n === 1 ? "يوم واحد" : n === 2 ? "يومين" : n >= 3 && n <= 10 ? FEW[n] + " أيام" : num(n) + " يوم";

  // ---- the feasts: how many days (prayer.js knows the Hijri date, with his own ±1 day)
  const FEASTS = [
    [/ رمضان /, "رمضان", (h) => h.m === 9 && h.d === 1, (h) => h.m === 9 ? "إحنا في رمضان، والنهارده " + (h.d === 1 ? "أول" : num(h.d)) + " رمضان" : ""],
    [/ (?:العيد الصغير|عيد الفطر) /, "العيد الصغير", (h) => h.m === 10 && h.d === 1], [/ (?:العيد الكبير|عيد الاضحي|عيد اللحمه) /, "العيد الكبير", (h) => h.m === 12 && h.d === 10],
    [/ (?:المولد|مولد النبي) /, "المولد النبوي", (h) => h.m === 3 && h.d === 12], [/ راس السنه الهجريه /, "راس السنة الهجرية", (h) => h.m === 1 && h.d === 1],
    [/ العيد /, "", (h) => (h.m === 10 && h.d === 1 ? "العيد الصغير" : h.m === 12 && h.d === 10 ? "العيد الكبير" : "")],
    [/ راس السنه /, "راس السنة", (h, d) => d.getMonth() === 0 && d.getDate() === 1],
  ], WHEN = / (?:كام|كم|امتي|فاضل|فاضلنا|باقي|بعد|قد ايه) /;
  const DAY = ["الحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"], MON = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  function feast(t, now) {
    const f = FEASTS.find((x) => x[0].test(t)); if (!f || !WHEN.test(t) || !W.Prayer || !W.Prayer.hijri) return "";
    const at = (i) => { const d = new Date(now.getTime()); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return d; };
    if (f[3]) { const x = f[3](W.Prayer.hijri(at(0))); if (x) return x + "."; }
    for (let i = 0; i <= 385; i++) {
      const d = at(i), hit = f[2](W.Prayer.hijri(d), d); if (!hit) continue; const name = f[1] || hit;
      return i === 0 ? name + " النهارده." : i === 1 ? name + " بكرة." : "فاضل على " + name + " " + days(i) + "، يعني يوم " + DAY[d.getDay()] + " " + (d.getDate() === 1 ? "أول" : num(d.getDate())) + " " + MON[d.getMonth()] + ".";
    }
    return "";
  }

  // ---- «الساعة كام؟» and nothing else in it (not «الماتش الساعة كام؟»)
  const SMALL = /^(?:يا|فريده|هي|هو|طب|طيب|لو|سمحتي|سمحت|قوليلي|قولي|قوللي|لي|دلوقتي|دلوقت|كده|بس|معاكي|معاكم|عندك|من|فضلك|بقي|بقت|و|حبيبتي|باشا|ماشي|اه|لا|تمام)$/;
  const only = (t) => t.trim().split(" ").filter((x) => !SMALL.test(x)).join(" "), TIME = /^(?:الساعه كام|كام الساعه|الوقت كام|الوقت ايه|الساعه)$/;

  // ---- the asks that kept going wrong: one line of what to do now
  const GAMES = ["«حجرة ورقة مقص»", "«إكس أو»", "«أنا رافع كام صباع»"]; let turn = -1, at = 0;   // another game each time (the same ask, sent again as his words grow, keeps its game)
  const NAMED = / (?:اكس|حجره|ورقه|مقص|استغمايه|صباع|صوابع|نرسم|رسم|ارسمي|ارسم|كوره|شطرنج|موبايل|الموبايل|ببجي|فيفا|بلايستيشن|تلفزيون|التلفزيون|بلاش|كفايه|خلاص|مش|بطلي|وقفي|لعبت|لعبنا|بعيد|بره|لوحدك|لوحدكم|بهدوء) | مع (?!بعض)/;
  const DO = [
    [(t, w) => w.length <= 9 && / (?:العب|نلعب|تلعبي|العبي|نلاعب|لعبه|نعمل لعبه) /.test(t) && !NAMED.test(t), (t, now) => { if (Math.abs(now - at) > 8000) turn++; at = +now; return "ابدئي معاه " + GAMES[turn % GAMES.length] + " دلوقتي على طول، من غير ما تسأليه."; }],
    [(t) => / (?:فكريني|فكرني|فكرينا|تفكريني|صحيني|صحيه|صحينا|تصحيني) /.test(t) || / (?:اظبطي|ظبطي|اضبطي|حطي|اعملي) (?:لي |ليا )?(?:ال)?منبه /.test(t), () => "مابتعرفيش تفكّري حد بميعاد ولا تصحّيه. قوليهاله بصراحة في جملة صغيرة، وإن منبه الموبايل يقدر، وماتوعديش بحاجة."],
    [(t) => (/ (?:ابعتي|ابعت|ابعتيله|ابعتيلها|ابعتيلي) (?:له |لها )?(?:رساله|واتس|واتساب|مسج) /.test(t) || / (?:اتصلي|اتصل|رني|كلميلي|اتصليلي) /.test(t)) && !/ [لب]?ياسمينا /.test(t), () => "مابتعرفيش تبعتي رسايل لحد ولا تتصلي بحد. قوليهاله بصراحة في جملة صغيرة."],
    [(t) => / (?:غني|غنيلي|غنيلنا|غنيلها|غنيله|تغنيلي|تغني) /.test(t) && !/ (?:شغلي|شغل|يوتيوب) /.test(t), (t) => / (?:نوم|النوم|انام|تنام|ينام|هنام|نام) /.test(t) ? "غنّي بصوتك إنتي دلوقتي سطرين هاديين من «نام نام وأدبحلك جوزين حمام»، من غير ما تسألي." : "غنّي بصوتك إنتي دلوقتي سطرين صغيرين من عندك، من غير ما تسألي."],
    [(t) => / (?:دي|ده|دول) (?:اختي|اخويا|اخوي|صاحبي|صاحبتي|ابني|بنتي|مراتي|جوزي|امي|ابويا|عمي|خالي|خالتي|عمتي|جدي|جدتي|جاري|جارنا|جارتنا|زميلي|زميلتي|ابن \S+|بنت \S+) (?!بت|بي|مش|زعلان|تعبان|نايم)\S+/.test(t) || / (?:انا )?اسمي \S+/.test(t) && !/ (?:ايه|كام|عارف|عارفه|فاكره) /.test(t), () => "حد بيقولك اسمه: سجّليه عندك بالأداة دلوقتي، وبعدين رحّبي بيه في كلمة."],
    [(t) => / (?:افتكري|افتكريلي|احفظي|خليكي فاكره) (?:ان|اني|انه|انها|اننا|كويس|دي|ده)/.test(t), () => "احفظي ده عندك بالأداة دلوقتي، وبعدين قوليله إنك فاكراه."],
    [(t) => / (?:انسي) (?!انك|اني)/.test(t), () => "امسحي ده من اللي فاكراه بالأداة دلوقتي، وبعدين قوليله إنك نسيتيه."],
    [(t) => / (?:فيلم|مسلسل|افلام) (?:\S+ )?(?:كوميدي|اكشن|رعب|رومانسي|عربي|اجنبي|حلو|جديد|قديم|هندي|مصري) /.test(t) && / (?:عايز|عايزه|عايزين|نفسي|نفسنا|شغلي|شغل|شغليلنا|شغليلي|هاتي|هات|نتفرج|اتفرج) /.test(t), () => "ده مش كرتون، ده طلب للبيت: ابعتيه زي ما هو دلوقتي، والبيت هو اللي هيختار. ماتسأليش."],
  ];

  function of(text, when) {
    const t = flat(text), w = t.trim().split(" "), now = when || new Date(); if (!w[0]) return "";
    let s = "";
    try {
      if (TIME.test(only(t)) && W.FaridaPlug && W.FaridaPlug.timeSay) s = "الساعة دلوقتي " + W.FaridaPlug.timeSay(now) + ". قوليهاله كده بالظبط.";
      else s = feast(t, now); if (s && !/قوليهاله/.test(s)) s += " قوليهاله ببساطة زي ما هي.";
      if (!s) { const d = DO.find((x) => x[0](t, w)); if (d) s = d[1](t, now); }
    } catch (e) { s = ""; }
    return s ? "(" + s + ")" : "";
  }
  W.FaridaSure = { of, num, days, reset: () => { turn = -1; at = 0; } };
})(typeof window === "undefined" ? globalThis : window);
