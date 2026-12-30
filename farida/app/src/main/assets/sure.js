// sure.js: what the tablet knows for certain goes to Google's voice right beside his question, worked out and said the way it is
// said here («تسعة ونص وخمسة»، «فاضل تمانية وأربعين يوم»), and the few asks it kept getting wrong get one line of what to do.
// Why (Dec 23, every graded talk of the night put together): most lines were right every time, and a few went wrong again and
// again, not by chance: «الساعة كام؟» (4 of 5: «تسعة», or it stopped before the number), the days left to Ramadan (307 instead of
// 48), «عايزة ألعب معاكي لعبة» answered by a question, «فكريني بكرة» by a promise nobody keeps. The tablet needs no guess there.
// Each rule is narrow on purpose: a line for a sentence that isn't that ask is worse than none (sure_test.js holds both sides).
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
  /** «يوم واحد»، «يومين»، «تلات أيام»، «تمانية وأربعين يوم» · the same for minutes, hours and degrees */
  const count = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n >= 3 && n <= 10 ? FEW[n] + " " + few : num(n) + " " + many;
  const days = (n) => count(n, "يوم واحد", "يومين", "أيام", "يوم"), mins = (n) => count(n, "دقيقة", "دقيقتين", "دقايق", "دقيقة"), hours = (n) => count(n, "ساعة", "ساعتين", "ساعات", "ساعة"), degs = (n) => n < 0 ? num(-n) + " تحت الصفر" : count(n, "درجة واحدة", "درجتين", "درجات", "درجة");
  // a time to the minute («خمسة بالظبط»، «ستة وتلاتة وعشرين دقيقة»، «اتناشر إلا سبع دقايق»), and how long is left («ساعتين وتلت»)
  const HOUR = ["اتناشر", "واحدة", "اتنين", "تلاتة", "أربعة", "خمسة", "ستة", "سبعة", "تمانية", "تسعة", "عشرة", "حداشر"];
  const SAID = { 0: " بالظبط", 5: " وخمسة", 10: " وعشرة", 15: " وربع", 20: " وتلت", 25: " ونص إلا خمسة", 30: " ونص", 35: " ونص وخمسة", 40: " إلا تلت", 45: " إلا ربع", 50: " إلا عشرة", 55: " إلا خمسة" };
  function clock(d) {
    const m = d.getMinutes(), late = m >= 40, h = HOUR[(d.getHours() + (late ? 1 : 0)) % 12];
    return h + (SAID[m] || (late ? " إلا " + mins(60 - m) : m > 30 ? " ونص و" + mins(m - 30) : " و" + mins(m)));
  }
  function left(ms) {
    const m = Math.max(1, Math.round(ms / 60000)), h = Math.floor(m / 60), r = m % 60, p = { 15: "ربع", 20: "تلت", 30: "نص" }[r] || "";
    return !h ? (p ? p + " ساعة" : mins(m)) : hours(h) + (r ? " و" + (p || mins(r)) : "");
  }
  const DAY = ["الحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"], MON = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  const plus = (now, i) => { const d = new Date(now.getTime()); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return d; }, dayOf = (d) => (d.getDate() === 1 ? "أول" : num(d.getDate())) + " " + MON[d.getMonth()];

  // ---- words that say nothing about what he asks («يا فريدة هو … دلوقتي لو سمحتي»)
  const SMALL = /^(?:يا|فريده|فاريتا|هي|هو|هيا|طب|طيب|لو|سمحتي|سمحت|قوليلي|قولي|قوللي|قوليلنا|تقوليلي|بصيلي|لي|لنا|دلوقتي|دلوقت|كده|بس|معاكي|معاكم|عندك|من|فضلك|بقي|بقت|و|حبيبتي|باشا|ماشي|اه|لا|تمام|بالظبط|ممكن|احنا|عايز|عايزه|عاوز|عاوزه|اعرف|نعرف|تري|يعني)$/;
  const rest = (t) => t.trim().split(" ").filter((x) => !SMALL.test(x)), all = (l, re) => l.length > 0 && l.every((x) => re.test(x));

  // ---- «الساعة كام؟» and nothing else in it (not «الماتش الساعة كام؟») · «النهارده إيه؟»، «بكرة كام في الشهر؟»
  const TIME = /^(?:الساعه كام|كام الساعه|الوقت كام|الوقت ايه|الساعه)$/;
  function time(t, now) { return TIME.test(rest(t).join(" ")) && W.FaridaPlug && W.FaridaPlug.timeSay ? "الساعة دلوقتي " + W.FaridaPlug.timeSay(now) + ". قوليهاله كده بالظبط." : ""; }
  const DATE = /^(?:النهارده|النهاردا|انهارده|بكره|بكرا|يوم|اليوم|ايه|كام|في|الشهر|الايام|تاريخ|التاريخ|هجري|الهجري|بالهجري|ميلادي)$/;
  function date(t, now) {
    const w = rest(t); if (/ (?:هي|هو|انتي|انت|انا) في (?:ال)?شهر /.test(t) || !all(w, DATE) || !/ (?:ايه|كام|تاريخ|التاريخ) /.test(t) || !/ (?:النهارده|النهاردا|انهارده|بكره|بكرا|الشهر|تاريخ|التاريخ) /.test(t)) return "";
    const tom = / بكر[ها] /.test(t), d = plus(now, tom ? 1 : 0), k = tom ? "بكرة " : "النهارده ";
    if (/ (?:ال|بال)?هجري /.test(t)) { const h = W.Prayer && W.Prayer.hijri && W.Prayer.hijri(d), m = h && /^\S+ (.+) \S+$/.exec(h.text || ""); return m ? k + (h.d === 1 ? "أول" : num(h.d)) + " " + m[1] + ". قوليهاله كده بالظبط." : ""; }
    return k + DAY[d.getDay()] + " " + dayOf(d) + ". قوليهاله كده بالظبط.";
  }

  // ---- the prayers, to the minute (prayer.js works them out on the tablet): only when that is all he asks («العشا ايه النهارده؟» is supper)
  const PRAY = [["fajr", "الفجر", /^(?:ال|لل|عال)?فجر$/], ["sunrise", "الشروق", /^(?:ال|لل)?شروق$/], ["dhuhr", "الضهر", /^(?:ال|لل|عال)?[ضظ]هر$/], ["asr", "العصر", /^(?:ال|لل|عال)?عصر$/], ["maghrib", "المغرب", /^(?:ال|لل|عال)?مغرب$/], ["isha", "العشا", /^(?:ال|لل|عال)?عشاء?$/]];
  const PWORD = /^(?:اذان|الاذان|صلاه|الصلاه|للصلاه|ميعاد|مواعيد|اذن|اذنت|بياذن|هياذن|ياذن|بتاذن|هتاذن|امتي|الساعه|كام|فاضل(?:ه|ها|لها|له|لنا|نا|و)?|باقي(?:له|لها|لنا)?|قد|ايه|علي|عليه|عليها|له|لها|لسه|النهارده|بكره|الجايه|وقت|ولا|ولسه|ده)$/;
  /** a prayer's hour as it is said, to five minutes: the maghrib never before its time, the fajr never after it */
  const hour = (d, k) => { const m = 5 * 60000, x = +d / m; return clock(new Date(m * (k === "maghrib" ? Math.ceil(x) : k === "fajr" ? Math.floor(x) : Math.round(x)))).replace(" بالظبط", ""); };
  function prayer(t, now) {
    const w = rest(t), P = W.Prayer; if (!P || !P.times || !w.length) return "";
    const k = PRAY.find((x) => w.some((y) => x[2].test(y))), sal = / (?:ل|ال|لل)?(?:صلاه|اذان) /.test(t), any = / (?:الصلاه|صلاه|اذان|الاذان) /.test(t);
    if (!w.every((x) => PWORD.test(x) || (k && k[2].test(x)))) return "";
    if (!/ (?:امتي|كام|فاضل\S{0,3}|باقي\S{0,3}|اذن|اذنت|بياذن|هياذن|ياذن|بتاذن|هتاذن|مواعيد) /.test(t) || (k && k[0] === "isha" && !sal && !/اذن/.test(t)) || (!k && !any)) return "";
    const tom = / بكره /.test(t), at = (i, x) => (P.times(plus(now, i)) || {})[x], five = PRAY.filter((x) => x[0] !== "sunrise");
    if (!k && / مواعيد /.test(t)) { const l = five.map((x) => { const d = at(tom ? 1 : 0, x[0]); return d ? x[1] + " " + hour(d, x[0]) : ""; }).filter(Boolean); return l.length ? (tom ? "بكرة: " : "النهارده: ") + l.join("، ") + ". قوليهاله كده بالظبط." : ""; }
    let name, d;
    if (k) { name = k[1]; d = at(tom ? 1 : 0, k[0]); if (!d) return ""; }
    else { const n = five.map((x) => [x[1], at(0, x[0])]).concat(five.map((x) => [x[1], at(1, x[0])])).find((x) => x[1] && x[1] > now); if (!n) return ""; name = "الصلاة الجاية " + n[0]; d = n[1]; }
    let ms = d - now, day = tom || d.getDate() !== now.getDate() ? "بكرة " : "", s;
    if (ms <= 0 && -ms < 3 * 60000) return name + " بيأذّن دلوقتي. قوليهاله كده.";
    if (ms <= 0 && -ms > 3 * 3600000) { d = at(1, k[0]) || d; ms = d - now; day = "بكرة "; }
    // one time in a line (see feast): how long is left when that is what he asks, else the hour. Dec 23, by ear: «خمسة بالظبط، يعني بعد تسعتاشر
    // ساعة …» came out «خمسة وأربعين», an hour to the minute («اتناشر إلا ست دقايق») as nothing at all; «الساعة خمسة وربع» right 14 of 16
    const long = / (?:فاضل\S{0,3}|باقي\S{0,3}|بعد|قد ايه) /.test(t), done = k && k[0] === "isha" ? " أذّنت " : " أذّن ", h = "الساعة " + (/ (?:بالظبط|بالدقيقه|بالدقيقة) /.test(t) ? clock(d) : hour(d, (k || PRAY.find((x) => name.endsWith(x[1])) || [])[0]));
    if (k && !tom && / (?:اذن|اذنت) /.test(t) && !/ (?:امتي|الساعه|كام|فاضل\S{0,3}|باقي\S{0,3}) /.test(t)) {   // «العصر أذن ولا لسه؟»
      const today = at(0, k[0]); if (today && today <= now) return "أيوه، " + name + done + "الساعة " + hour(today, k[0]) + ". قوليهاله كده بالظبط."; if (k[0] === "isha" && now.getHours() < 4) return "أيوه، العشا أذّنت من بدري. قوليهاله كده.";
      return "لسه، " + name + " " + h + ". قوليهاله كده بالظبط.";
    }
    if (ms <= 0) s = name + done + (long ? "من " + left(-ms) : h) + ".";
    else s = (long ? "فاضل على " + name + " " + left(ms) : name + " " + day + h) + "." + (/المغرب/.test(name) && P.hijri && P.hijri(d).m === 9 ? " وده ميعاد الفطار." : "");
    return s + " قوليهاله كده بالظبط.";
  }

  // ---- the weather (the NAS's, the same her weather screen shows): now, the day he asks about, the rain
  const SKY = { clear: "صافي", clearnight: "صافي", partly: "شوية سحاب", partlynight: "شوية سحاب", cloudy: "غيوم", fog: "شبورة", rain: "مطر", storm: "مطر ورعد", snow: "تلج" };
  const wx = () => { const x = W.FaridaUI && W.FaridaUI.weather; return x && x.now && x.now.t != null ? x : null; };
  const fresh = (x, now) => { const a = Date.parse(x.now.time || ""); return !isFinite(a) || Math.abs(now - a) < 3 * 3600000; }, iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const WASK = [/ (?:ال|لل)?(?:جو|طقس) (?:\S+ ){0,3}(?:ايه|عامل|عامله|ازاي|ازيه|اخباره|ولا|كام|هيبقي|هيكون) /, / (?:اخبار|شكل) (?:ال)?(?:جو|طقس) /, / (?:درجه )?(?:ال)?حراره (?:\S+ ){0,2}(?:كام|ايه|قد ايه) /, / (?:هتمطر|بتمطر|هيمطر|بيمطر|الدنيا مطر|في مطر|فيه مطر|هينزل مطر|المطر هينزل) /, / (?:البس|نلبس|تلبس|يلبسوا) (?:\S+ ){0,3}(?:ايه|تقيل|خفيف|جاكيت) /, / (?:برد|حر) (?:بره )?(?:ولا|والا) (?:لا|حر|برد|ايه) /];
  function weather(t, now) {
    if (!WASK.some((x) => x.test(t)) || / (?:وريني|ورينا|شاشه|افتحي|هاتي|ارسمي|ارسميلي|ياسمينا|عيان|سخن|سخنه|تكييف|التكييف) /.test(t) || (/ (?:البس|نلبس|تلبس|يلبسوا) /.test(t) && / (?:فرح|الفرح|حفله|الحفله|خطوبه|مقابله|عزومه|عيد|العيد|البحر|الجيم|النادي|عزا|سواريه|التمرين) /.test(t))) return "";
    const x = wx(); if (!x) return W.FaridaUI ? "الجو مش واصلك دلوقتي. قوليهاله بصراحة في جملة، وماتقوليش أرقام." : "";
    let i = / بعد بكره /.test(t) ? 2 : / بكره /.test(t) ? 1 : 0; const wd = DAY.findIndex((d) => t.indexOf(" " + flat(d).trim() + " ") >= 0 || t.indexOf(" يوم " + flat(d).trim().replace(/^ال/, "") + " ") >= 0);
    if (!i && wd >= 0) i = (wd - now.getDay() + 7) % 7;
    const of_ = (j) => (x.days || []).find((d) => d.d === iso(plus(now, j))), rain = (d) => d.pop >= 20 ? "، واحتمال المطر " + num(d.pop) + " في المية" : "، ومفيش مطر", span = (d) => "من " + num(d.lo) + " ل" + degs(d.hi);
    if (i) { const d = of_(i); return d && d.hi != null ? (i === 1 ? "بكرة" : "يوم " + DAY[plus(now, i).getDay()]) + " " + span(d) + "، " + (SKY[d.kind] || "") + rain(d) + ". قوليهاله ببساطة." : "الجو في اليوم ده مش عندك. قوليهاله بصراحة، وماتقوليش أرقام."; }
    const j = now.getHours() >= 18 ? 1 : 0, d = of_(j), a = [], wear = / (?:البس|نلبس|تلبس|يلبسوا|جاكيت) /.test(t);
    if (wear && fresh(x, now)) return "الجو بره دلوقتي " + degs(x.now.t) + (d && d.pop >= 20 ? " واحتمال مطر" : "") + ". قوليله يلبس إيه للجو ده، في جملة.";   // (it was the weather only, and what to wear left out)
    if (fresh(x, now)) a.push("الجو دلوقتي " + degs(x.now.t) + " و" + (SKY[x.now.kind] || "هادي"));
    if (d && d.hi != null) a.push((j ? "بكرة " : "النهارده ") + span(d) + rain(d));
    return a.length ? a.join("، و") + ". قوليهاله ببساطة." : "";
  }

  // ---- the feasts: how many days (prayer.js knows the Hijri date, with his own ±1 day), only when he asks how long or when
  const FEASTS = [
    [/ [لعو]?رمضان /, "رمضان", (h) => h.m === 9 && h.d === 1, (h) => h.m === 9 ? "إحنا في رمضان، والنهارده " + (h.d === 1 ? "أول" : num(h.d)) + " رمضان" : ""],
    [/عيد الصغير |عيد الفطر /, "العيد الصغير", (h) => h.m === 10 && h.d === 1], [/عيد الكبير |عيد الاضحي |عيد اللحمه /, "العيد الكبير", (h) => h.m === 12 && h.d === 10],
    [/ (?:ال|لل|عال)?مولد /, "المولد النبوي", (h) => h.m === 3 && h.d === 12], [/راس السنه الهجريه /, "راس السنة الهجرية", (h) => h.m === 1 && h.d === 1],
    [/ (?:ال|لل|عال)?عيد /, "", (h) => (h.m === 10 && h.d === 1 ? "العيد الصغير" : h.m === 12 && h.d === 10 ? "العيد الكبير" : "")],
    [/ ل?راس السنه /, "راس السنة", (h, d) => d.getMonth() === 0 && d.getDate() === 1],
  ], F = "(?:شهر )?(?:[لعو]?رمضان|(?:و?ال|لل|عال)?عيد(?: الصغير| الكبير| الفطر| الاضحي| اللحمه)?|(?:ال|لل|عال)?مولد(?: النبوي)?|ل?راس السنه(?: الهجريه)?)";
  const WHEN = [new RegExp(" (?:فاضل|فاضلنا|فاضله|باقي|قد ايه|كام يوم|كام شهر|كم يوم)(?: \\S+){0,3}? " + F + " "), new RegExp("^(?: (?:يا|فريده|هو|هي|طب|طيب|قوليلي|و))* " + F + "(?: (?:ده|دي|السنه|الجاي|الجايه|هييجي|بييجي|جاي|هيبقي|هيكون|يوم|اول|فاضل|باقي|عليه|له))*(?: (?:امتي|كام|كام يوم|ايه|قد ايه|بعد كام|بعد قد ايه|كمان كام|كمان قد ايه|بعد كام يوم|كمان كام يوم))+ "), new RegExp(" (?:امتي|يوم كام|يوم ايه) " + F + " ")];
  const NOFEAST = / (?:اللي فات|فات|كان|كانت|فكريني|فكرني|ركعه|ركعات|صلاه|اغنيه|غنيلي|غني|نلعب|العب|هنروح|هنعمل|هتلبس|هلبس|البس|كحك|فانوس|هديه|ميلاد|ميلادي|ميلادك|ميلاده|ميلادها|جواز|جوازنا) | كل (?:سنه|عيد|عام) /;
  function feast(t, now) {
    const f = FEASTS.find((x) => x[0].test(t)); if (!f || NOFEAST.test(t) || !WHEN.some((x) => x.test(t)) || !W.Prayer || !W.Prayer.hijri) return "";
    if (f[3]) { const x = f[3](W.Prayer.hijri(plus(now, 0))); if (x) return x + ". قوليهاله ببساطة زي ما هي."; }
    for (let i = 0; i <= 385; i++) {
      const d = plus(now, i), hit = f[2](W.Prayer.hijri(d), d); if (!hit) continue; const name = f[1] || hit;
      // one number in a line: told «فاضل … تمانية وأربعين يوم، يعني يوم الاتنين تمانية فبراير» she said «تمنتاشر يوم» 16 times of 16, and with only the days she said it right 8 of 8 (Dec 23, by ear)
      return (i === 0 ? name + " النهارده." : i === 1 ? name + " بكرة." : / (?:امتي|يوم ايه|انهي يوم|تاريخ|كام في الشهر) /.test(t) ? name + " يوم " + DAY[d.getDay()] + " " + dayOf(d) + "." : "فاضل على " + name + " " + days(i) + ".") + " قوليهاله كده بالظبط.";
    }
    return "";
  }

  // ---- the asks that kept going wrong: one line of what to do now
  const GAMES = ["«حجرة ورقة مقص»", "«استغماية»", "«أنا رافع كام صباع»", "«نرسم سوا»"];   // (Dec 23, 22:26: «دايما غيري الالعاب غير اكس او»: that one only when somebody asks for it by its name)
  let turn = -1, at = 0;   // another game each time (the same ask, sent again as his words grow, keeps its game)
  // «يا ماما», «يا ابني», «يا لولو»: it is said to somebody else («يا سلام», «يا باشا» are not somebody)
  const OTHER = / يا (?!(?:فريده|سلام|رب|ربي|تري|عم|باشا|قمر|حلوه|عسل|سكر|لهوي|نهار|جماعه|ستي|ريت|شيخه|ساتر|ستار) )\S/;
  const PLAY = [/ (?:نلعب|تلعبي|العبي|نلاعب|تلاعبيني|لاعبيني|تلاعبينا) /, / (?:العب|لعبه) (?:\S+ )*(?:معاكي|معايا|معانا|سوا) /, / (?:عايز|عايزه|عاوز|عاوزه|عيز|عيزه|عايزين|نفسي|زهقان|زهقانه|زهقت|ممكن|يلا|تعالي|هاتي|اختاري|عندك|نعمل|اعملي|اعمليلي|قوليلي) (?:\S+ ){0,2}(?:العب|لعبه|العاب) /];
  const NAMED = / (?:اكس|حجره|ورقه|مقص|استغمايه|صباع|صوابع|نرسم|رسم|ارسمي|ارسم|كوره|شطرنج|موبايل|الموبايل|ببجي|فيفا|بلايستيشن|تلفزيون|التلفزيون|بلاش|كفايه|خلاص|مش|بطلي|وقفي|لعبت|لعبنا|بعيد|بره|لوحدك|لوحدكم|بهدوء|روح|روحي|سيبني|سيبيني|اوضتك|اوضتي|ماما|بابا|بحب|بيحب|بتحب|خلصت|جديده|اشتريت|اشتري|جبتلي|هاتلي|المطبخ|عروسه|عربيه|بعد|لما|بكره|امبارح) | مع (?!بعض)/;
  /** «نلعب؟»، «عايز ألعب لعبة»: he wants to play and names no game (games.js chooses one, build 83) */
  // (Fable read it, Dec 23: «نلعب تنس»، «نفسي ألعب جيم»، «عندك ألعاب إيه؟»، «قوليلي اسم لعبة للأطفال» had each started a game of hers)
  const THEN = /^(?:معاكي|معايا|معانا|معاك|سوا|مع|لعبه|اللعبه|العاب|بقي|يا|فريده|تاني|تانيه|كمان|شويه|حاجه|اي|دلوقتي|كده|يلا|انا|احنا|و?انتي|حلوه|جديده|سهله|صغيره|مسليه|ولا|ايوه|اه|اوي|قوي|لو|عشان|بينا|نلعب|نلعبها|العب|غيرها|واحده|طيب|طب|ممكن|صح|زهقان\S*|زهقت|لا|مش|هه+|من|بحاجه)$/, PLAYV = /^(?:نلعب|العب|تلعبي|العبي|نلاعب|تلاعبيني|لاعبيني|تلاعبينا|لعبه|العاب)$/;
  const wantsPlay = (t, w) => w.length <= 9 && w.every((x, i) => !PLAYV.test(x) || i === w.length - 1 || THEN.test(w[i + 1])) && !/ (?:اسم|اسامي|سعر) | (?:عندك|تعرفي|بتعرفي) (?:ال)?العاب /.test(t) && (!/ هات(?:ي|يلي|يلنا) (?:ال)?(?:لعبه|العاب) /.test(t) || / لعبه (?:نلعبها|نلعب|تانيه|جديده|غيرها|معاكي|سوا) /.test(t)) && PLAY.some((x) => x.test(t)) && !NAMED.test(t) && !OTHER.test(t) && !/ (?:اروح|هروح|نروح|هنروح|امشي|همشي|نمشي|انزل|هنزل|ننزل|اطلع|هطلع|ادخل|هدخل|رايح|رايحه|رايحين|نازل|نازله|نازلين) (?:\S+ )?(?:العب|نلعب) /.test(t) && !/ (?:العب|نلعب|يلعب|تلعب) (?:ب(?!يكي |يها )\S{3,}|في|مدرسه|دكتور|بيت) | لعبه (?:زي|في|ل\S+|سبايدر|باتمان|اخوك|اخوكي|اختك|ابنك)/.test(t);
  // somebody says a name: «دي أختي ليلى»، «ده ابني اسمه كريم»، «اسمي نور»: the name is one word and nothing but a greeting comes after it
  const REL = "(?:اختي|اخويا|اخوي|صاحبي|صاحبتي|ابني|بنتي|مراتي|جوزي|امي|ابويا|عمي|خالي|خالتي|عمتي|جدي|جدتي|جاري|جارنا|جارتنا|زميلي|زميلتي|(?:ابن|بنت) (?:اختي|اخويا|عمي|عمتي|خالي|خالتي|جارنا))";
  const NOTNAME = "(?!(?:سوبرمان|سوبر|سبايدر\\S*|باتمان|بطل|بطله|اميره|ملكه|ملك|اسد|وحش|قطه|كلب|دبدوب|السا|ال(?!سيد )\\S+|بت\\S+|بي\\S+|هي\\S+|هت\\S+|مش|في|علي|عند|من|مع|و\\S*|يا|حلو|حلوه|جه|جت|هنا|اهو|اهي|برضه|برضو|كمان|بس|اوي|قوي|جدا|صغير|صغيره|كبير|كبيره|جديد|جديده|زعلان|زعلانه|تعبان|تعبانه|نايم|نايمه|عيان|عيانه|جعان|جعانه|مسافر|مسافره|مكتوب|غلط|صعب|ايه|كام|عارف|عارفه|فاكره|اللي|لسه|راح|راحت|قال|قالت|عمل|عملت|حبيبي|حبيبتي|دكتور|دكتوره|مهندس|مهندسه|مدرس|مدرسه) )", GREET = "(?:(?:يا فريده|سلمي\\S*|قولي\\S*|رحبي\\S*|عرفي\\S*|سجلي\\S*|احفظي\\S*|اهو|اهي|معانا|معايا|جنبي|وده|ودي|و\\S+) )?";
  const MEET = [new RegExp(" (?:دي|ده|دول) " + REL + " (?:اسم(?:ه|ها) )?" + NOTNAME + "\\S+ (?:" + GREET + "$|(?:يا فريده|سلمي|قولي|رحبي|اسمه|اسمها|وده|ودي) )"), new RegExp(" اسم(?:ه|ها) " + NOTNAME + "\\S+ (?:سلمي|قولي|رحبي|احفظي|سجلي)"), new RegExp("^(?: (?:يا|فريده|انا|طب|بصي|بس))* اسمي " + NOTNAME + "\\S+ ")];
  // turning off or restarting what the whole house hangs on: the one thing that needs his «أيوه» first
  const OFF = / (?:اقفلي|اقفل|اقفليلي|قفلي|طفي|اطفي|طفيلي|افصلي|افصل|وقفي|اقطعي|رستري|رستارت|ريستارت|رستر) /, BIG = / (?:ال|لل|عال)?(?:راوتر|روتر|راوتير|سيرفر|nas|ناس) /, NET = / (?:ال|لل)?(?:نت|انترنت|واي فاي|وايفاي) /, ONE = / (?:عن|علي|من|بتاع|بتاعت|موبايل|تابلت|لابتوب|تلفون|جهاز|شاشه|تلفزيون|التلفزيون|لعبه) /;
  // (Dec 23, a hundred everyday sentences read one by one: these were answered with «أيوه، أنا معاك أهو», with a question back, sent to the house, or with nothing)
  const ROOM = "(?:ماما|بابا|تيته|تيتا|جدو|جده|جدتي|عمو|عمي|خالو|خالي|خالتو|خالتي|طنط|عمتو|عمتي|اخويا|اخوي|اختي|اخواتي|ولاد\\S*|بنات\\S*|حبيبي|حبيبتي|صاحبي|صاحبتي|صحابي|ابني|بنتي|مراتي|جوزي|العيال|الولاد|البنات|الناس)";
  const TOLD = [new RegExp(" (?:قولي|قول) ل(?!ا |ي |نا |ينا |يا |ه |ها |هم |ل?بيت |ل?بيتنا |ياسمينا |ل?تلفزيون |ل?تليفزيون |ل?راوتر |ل?ماك |ل?لاب|ل?نور |كلود |كلاود )\\S+ "), / (?:و)?(?:قوليله|قوليلها|قوليلهم) (?!ايه |ليه |امتي |فين |مين )/, / (?:سلمي|سلميلي|سلمي لي|صبحي|مسي) (?:علي|ع) \S+ /, new RegExp(" (?:قولي|قول) (?:\\S+ ){1,6}(?:يا |ل)" + ROOM + " ")];
  let RAW = "";   // his words as they were written (the patterns read them flattened)
  const HIM = { "اخويا": "أخو", "اختي": "أخت", "اخواتي": "إخوات", "ابني": "ابن", "بنتي": "بنت", "مراتي": "مرات", "جوزي": "جوز", "صاحبي": "صاحب", "صاحبتي": "صاحبة", "صحابي": "صحاب", "عمي": "عم", "خالي": "خال", "خالتي": "خالة", "عمتي": "عمة", "جدتي": "جدة", "جدي": "جد" };
  const HERE = ["واقف قدامك وسامعك دلوقتي، والكلام ليه هو", "واقفة قدامك وسامعاكي دلوقتي، والكلام ليها هي", "واقفين قدامك وسامعينك دلوقتي، والكلام ليهم هم"], DEAR = ["يا حبيبي", "يا حبيبتي", "يا حلوين"];
  /** 0 a man, 1 a woman, 2 many */
  const sex = (x) => { const f = " " + flat(x).trim() + " "; return / (?:ماما|مامتي|تيته|تيتا|جدتي|خالتو|خالتي|طنط|عمتو|عمتي|اختي|بنتي|مراتي|حبيبتي|صاحبتي|الداده|المدام|عروستي|عروسه|قطتي) | ال\S{2,}(?<!جماع)ه $/.test(f) ? 1 : / (?:العيال|عيالي|الولاد|ولادي|البنات|بناتي|الناس|اخواتي|صحابي|الجماعه|الضيوف|الكل|كلهم) /.test(f) ? 2 : 0; };
  /** «قولي لماما إن الأكل حلو»: whom she speaks to and the first words of it, spelled out: left to «the words are yours to say», Google's voice sent them to
   *  the house or said nothing, and at «كلّمي ماما» she was sorry she can't call anybody (Dec 23) */
  // a word about himself is said as his («يا ماما، في حد هنا بيقولك: هو ضربني!»): left to her she told his mother «سامي ضربني», and his father that he himself was hungry; the word «رسالة» made her say she can't send any (Dec 23)
  const PRON = { "اني": "أنا", "اننا": "إحنا", "انه": "هو", "انها": "هي", "انهم": "هم" }, HARM = / (?:ضرب|بيضرب|بتضرب|وقع|زق|عض|شد|خد|اخد|خطف|كسر|ضايق|بيضايق|بتضايق|شتم|قرص|خبط|قطع|رم)\S* /;
  const letter = (conj, x, g, kin) => {
    const c = flat(conj || "").trim(), k = PRON[c]; if (!k) return ""; const me = c === "اني" || c === "اننا"; if (!me && !/\S{2,}(?:ني|تي)(?=\s|$)/.test(x)) return "";
    if (!me && (kin || ((c === "انها" ? 1 : c === "انهم" ? 2 : 0) === g && !HARM.test(" " + flat(x).trim() + " ")))) return "";   // «قولي لأختي إنها ضايقتني», «قولي لبابا إنه وعدني»: it is about the one she tells
    return "في حد هنا " + ["بيقولك", "بيقولك", "بيقولكم"][g] + ": " + k + " " + (me ? x.replace(/(من|بحب|مستني|عايز|وحشت)(ه|ها)(?=\s|$)/, (a, b, z) => ((z === "ها") === (g === 1) ? b + "ك" : a)) : x) + "!";
  };
  /** what is about the one she tells, or not about him: «إنه وعدني» → «إنه وعد اللي بيكلمك» */
  function about(conj, x) {
    const c = flat(conj || "").trim(); if (!/^(?:انه|انها|انهم)$/.test(c)) return x;
    const y = x.replace(/(\S{2,})ني(?=\s|$)/, "$1 اللي بيكلمك");
    const z = y !== x ? y : x.replace(/(\S{3,})تي(?=\s|$)/, (a, b) => (HIM[flat(a).trim()] ? a : b + "ة اللي بيكلمك")); return z !== x ? conj + " " + z : x;
  }
  let toldTo = "", toldAt = -1e12;   // «قولي لماما …» then «وقوليلها …»: still mum
  function tellWhom(t, now) {
    const r = RAW.replace(/[«»"؟?!.،,]/g, " ").replace(/\s+/g, " ").trim(), m = r.match(/(?:قولي|قول|قولى)\s+ل(\S+)\s+(?:(إن|ان|أن|إنه|انه|إنها|انها|إنهم|انهم|إني|اني|إننا|اننا)\s+)?(.+)$/), n = r.match(/قوليل(ه|ها|هم)\s+(?:(إن|ان|أن|إنه|انه|إنها|انها|إنهم|انهم|إني|اني|إننا|اننا)\s+)?(.+)$/), z = r.match(/(?:قولي|قول|قولى)\s+(.+?)\s+ل(\S+)$/), y = r.match(/(?:قولي|قول|قولى)\s+(.+\sيا\s+\S+(?:\s+\S+)?)$/);
    if (y) return "قولي بصوتك دلوقتي على طول: «" + y[1] + "»، من غير أدوات ومن غير «حاضر».";
    const to = (x, what, conj) => { toldTo = x; toldAt = +now; x = x.replace(/^ل(?=\S{3})/, "ال"); const h = HIM[flat(x).trim()], he = h ? h + " اللي بيكلمك" : x, g = sex(x), call = h || /^ال/.test(x) ? DEAR[g] : "يا " + x, l = letter(conj, what, g, h); if (l) return he + " " + HERE[g] + ". ابدئي ردّك بـ«" + call + "، " + l + "» وبعدها كلمة صغيرة حنينة."; what = about(conj, what); return he + " " + HERE[g] + ". ابدئي ردّك بـ«" + call + "» وبعدها: " + what + "، في جملة واحدة بطريقتك."; };
    if (m) return to(m[1], m[3], m[2]); if (z) return to(z[2], z[1]);
    if (n) { const g = n[1] === "ها" ? 1 : n[1] === "هم" ? 2 : 0; if (toldTo && now - toldAt < 90000 && sex(toldTo) === g) return to(toldTo, n[3], n[2]); const l = letter(n[2], n[3], g, ""); if (l) return ["اللي يقصده", "اللي يقصدها", "اللي يقصدهم"][g] + " " + HERE[g] + ". ابدئي ردّك بـ«" + DEAR[g] + "، " + l + "» وبعدها كلمة صغيرة حنينة."; n[2] = about(n[2], n[3]); return ["اللي يقصده", "اللي يقصدها", "اللي يقصدهم"][g] + " " + HERE[g] + ". ابدئي ردّك بـ«" + DEAR[g] + "» وبعدها: " + n[2] + "، في جملة واحدة بطريقتك."; }
    return "الكلام ده ليكي إنتي تقوليه بصوتك دلوقتي للي بيقصدوه، كأنه واقف قدامك وسامعك، في جملة واحدة.";
  }
  // jokes with their end, fit for a child: of those she made up one was about men on hashish, told in a child's talk (Dec 23)
  // (build 100: they are in riddles-w.js with her secrets, riddles, facts and what a story is about; riddles.js chooses: always something else)
  const R = W.FaridaRiddles || { rows: [], riddle: () => -1, joke: () => "", secret: () => "", fact: () => "", story: () => "", offers: () => "", solved() {}, is: () => false, mark: () => null, back() {} };
  const joke = (now) => { const x = R.joke(now); return x ? "النكتة دي دلوقتي زي ما هي وبس: «" + x + "»" : "نكتة مصرية قصيرة"; };
  const shut = (k) => (W.FaridaKid && W.FaridaKid.shut && W.FaridaKid.shut(k) ? W.FaridaKid.closed(k) : "");   // a person's phone: closed from his (kid.js)
  const tellJoke = (now) => shut("joke") || "قولي " + joke(now);
  const tellFact = (now) => { const x = R.fact(now); return x ? "قولي المعلومة دي دلوقتي زي ما هي وبس: «" + x + "»" : "قولي معلومة غريبة ومضحكة عن حيوان دلوقتي على طول، من غير ما تسأليه عايز إيه."; };
  /** she offered one herself («أقولك نكتة؟») and he says yes, or he wants another of the kind she told: → is it this kind? */
  let yesTo = null; const yes = (k, t, now) => (yesTo === null ? (yesTo = R.offers(t, now) || "") : yesTo) === k;
  const askJoke = (t, w, now) => w.length <= 8 && (/ (?:نكته|نكت|النكت|نكته تانيه) /.test(t) && / (?:قولي|قوليلي|قوليلنا|قولي لي|احكي|احكيلي|احكيلنا|عايز|عايزه|عايزين|هاتي|سمعيني|سمعينا|كمان|تاني|تانيه|واحده|عندك|تعرفي|بتعرفي|غيرها|يلا|ممكن|نفسي) /.test(t) && !/ (?:هقولك|اقولك|هقولكم|اقولكم|هحكيلك|احكيلك|قالي|قالتلي|امبارح|بلاش|كفايه|مش عايز|مش عايزه|بتاعتي|سمعت|هقول|ليه|عن|علي) /.test(t) && !OTHER.test(t) || yes("joke", t, now));
  // build 100. Asked for a story she only spoke of one and asked something (Dec 24, 22:48). «احكيلي حدوتة»، «حدوتة قبل النوم»، «حدوتة عن الفيل» → who, where and what happens are chosen
  // here, others each time. «حدوتة ليلى والديب»، «قصة سيدنا يوسف»: she knows them, they are hers to tell
  const TALE = /^(?:ال)?(?:حدوته|حواديت|حكايه|حكايات|قصه|قصص)$/, FACT = /^(?:ال)?(?:معلومه|معلومات)$/;
  const PLAINLY = /^(?:و|يا|فريده|طب|طيب|يلا|لا|اه|ايوه|ممكن|لو|سمحتي|من|فضلك|بقي|لي|لنا|انا|احنا|عايز\S*|عاوز\S*|نفسي|قولي|قوليلي|قوليلنا|تقولي|تقوليلي|تقوليلنا|احكي|احكيلي|احكيلنا|تحكي|تحكيلي|تحكيلنا|هاتي|هاتيلي|هاتيلنا|سمعيني|سمعينا|اسمع|نسمع|كمان|تاني|تانيه|غيرها|واحده|جديده|حلوه|صغيره|قصيره|طويله|ظريفه|لطيفه|مضحكه|تضحك|غريبه|عجيبه|مفيده|عامه|اي|قبل|النوم|للنوم|انام|ننام|عشان|علشان|للعيال|للاطفال|اطفال|عندك|معاكي|تعرفي|بتعرفي|دلوقتي|انتي|اوي|حبيبتي)$/;
  /** nothing but the asking for one of these (→ ""), or what it is to be about; null = something else */
  function plainly(t, w, noun) {
    if (w.length > 10 || !w.some((x) => noun.test(x)) || OTHER.test(t)) return null; const k = w.indexOf("عن"), l = k > 0 ? w.slice(0, k) : w; if (!l.every((x) => noun.test(x) || PLAINLY.test(x))) return null; if (k < 0) return "";
    const m = RAW.match(/(?:^|\s)عن\s+(.{2,40})$/); return !m || / (?:سيدنا|النبي|نبي|الانبيا|ربنا|الله|الرسول|القران|الصحابه|السيده|ستنا) /.test(t) ? null : m[1];
  }
  const askFact = (t, w) => plainly(t, w, FACT) === "";
  const LIVELY = [tellFact, (now) => (shut("joke") ? tellFact(now) : tellJoke(now)), tellFact, (now) => (shut("riddle") ? tellFact(now) : riddle(now))]; let lively = -1, livelyAt = 0;
  // (Dec 23: left to her a dog said «جو جو جو», and her «secret» was that she hears people when they don't talk to her, which isn't so and frightens)
  const ASKSOUND = / (?:قلدي|قلديلي|قلديلنا|تقلدي) | (?:اعملي|اعمليلي|اعمليلنا|تعملي|سمعيني|سمعينا|قولي) (?:لي |لنا )?صوت /, SAYS = / (?:بيعمل|بتعمل|بيقول|بتقول|بينادي|صوته|صوتها) (?:ايه|ازاي) | صوت (?:ال)?\S+ (?:ايه|ازاي) /;
  const CRY = [[/ (?:ال|لل|زي ال|ل)?(?:قط|قطه|قطقوطه|بسه|بسبس) /, "مياو مياو مياو!"], [/ (?:ال|لل|زي ال)?(?:كلب|كلبه|كلبوب) /, "هو هو هو!"], [/ (?:ال|لل)?(?:بقره|جاموسه) /, "مووووو مووووو!"], [/ (?:ال|لل)?(?:خروف|معزه|نعجه) /, "ماااء ماااء!"],
    [/ (?:ال|لل)?(?:اسد|نمر) /, "رااااااو رااااااو!"], [/ (?:ال|لل)?ديك /, "كوكو كوكوووو!"], [/ (?:ال|لل)?(?:فرخه|فراخ) /, "كاك كاك كاك كاااك!"], [/ (?:ال|لل)?(?:كتكوت|كتاكيت|عصفور|عصفوره|عصافير) /, "صو صو صو صو!"], [/ (?:ال|لل)?(?:بطه|بط) /, "كواك كواك كواك!"],
    [/ (?:ال|لل)?(?:حمار|حماره) /, "هاااق هاااق هاااق!"], [/ (?:ال|لل)?حصان /, "هيهيهيهيهي!"], [/ (?:ال|لل)?(?:ضفدع|ضفدعه) /, "كوا كوا كوا!"], [/ (?:ال|لل)?قرد /, "أو أو أو آه آه آه!"], [/ (?:ال|لل)?فيل /, "توووووت توووووت!"], [/ (?:ال|لل)?(?:نحله|نحل) /, "ززززززز!"],
    [/ (?:ال|لل)?(?:ديب|ذيب) /, "عوووووو عوووووو!"], [/ (?:ال|لل)?(?:فار|فاره) /, "سي سي سي سي!"]], THINGS = [[/ (?:ال|لل)?(?:تعبان|تعبانه) /, "سسسسسسس!"], [/ (?:ال|لل)?(?:قطر|قطار) /, "توت توت توووووت!"], [/ (?:ال|لل)?(?:عربيه|كلاكس) /, "بيب بيب بيييب!"], [/ (?:ال|لل)?(?:اسعاف|شرطه|بوليس|مطافي) /, "ويووو ويووو ويووو!"],
    [/ (?:ال|لل)?(?:تليفون|موبايل|جرس) /, "ترررن ترررن!"], [/ (?:ال|لل)?(?:شبح|عفريت) /, "بووووووو!"], [/ (?:ال|لل)?(?:ساعه|منبه) /, "تيك تاك، تيك تاك!"], [/ (?:ال|لل)?(?:بيبي|نونو) /, "واء واء واء!"]];
  /** the sound of the animal / thing his words name, spelled out for her; or "" */
  const cry = (t) => { const ask = ASKSOUND.test(t), x = (ask || SAYS.test(t)) && (CRY.find((c) => c[0].test(t)) || (ask && THINGS.find((c) => c[0].test(t)))); return x ? x[1] : ""; };
  // «والفيل؟» after «الأسد بيعمل إيه», and the ones that have no voice we hear (24.43)
  const MUTE = / (?:ال|لل)?(?:سمكه|سمك|زرافه|ارنب|ارنوب|سلحفه|سلحفاه|فراشه|نمله|نمل|دوده|حلزون|عنكبوت|قرش|اخطبوط) /;
  function criesToo(t) {
    const y = [].concat(CRY, THINGS, [[MUTE]]).find((c) => c[0].test(t)), l = y ? t.replace(y[0], " ").trim() : "-"; if (!/^(?:(?:يا|فريده|طب|طيب|و|كمان|وكمان|بقي|ايه|لا)(?: |$))*$/.test(l)) return "";   // nothing but its name
    const x = CRY.find((c) => c[0].test(t)) || THINGS.find((c) => c[0].test(t)); if (x) return "قولي بصوتك دلوقتي على طول: «" + x[1] + "» وبعدها جملة صغيرة تضحّك.";
    const m = t.match(MUTE); return m ? "قوليله بهزار في جملة إن " + (/^ ?ال/.test(m[0]) ? "" : "ال") + m[0].trim().replace(/^لل/, "ال").replace(/ه$/, "ة") + " صوتها واطي أوي ومحدش بيسمعه." : "";
  }
  // a riddle, its answer and his guess (24.43): left to her she said «أوكي هقولك فزورة» and told none, or gave another answer than the riddle's
  const rid = { i: -1, on: false, at: 0, tries: 0, done: 0 }, open = () => R.rows[rid.i]; let snap = { t: "", at: -1e12, rid: null, m: null };
  const riddle = (now) => { const no = shut("riddle"); if (no) return no; const i = R.riddle(null, RAW, now); if (i < 0) return "قولي فزورة سهلة دلوقتي على طول، من غير ما تسأليه حاجة."; rid.i = i; rid.tries = 0; rid.on = true; rid.at = +now; return "قولي الفزورة دي دلوقتي زي ما هي وبس: «" + open()[0] + "»"; };
  const ASKRID = (t) => (/ (?:فزوره|فزاير|فوازير|لغز|حزوره|حزر فزر) /.test(t) || / (?:قولي\S*|عندك|نلعب|تعرفي|بتعرفي|احكي\S*|بتحبي) (?:\S+ )?الغاز /.test(t) && !/ (?:البوتاجاز|ريحه|خلص|عداد|انبوبه|مفتوح|مقفول) /.test(t)) && !/ (?:حل|الحل|حلها|مش عارف|مش عارفه|بلاش|مش عايز|مش عايزه|كفايه|رمضان|كانت|كان|عندي|هقولك|اقولك) /.test(t);
  /** what he says while a riddle is open: the answer, a guess, he gives up, another one */
  function guess(t, w, now) {
    const again = w.length <= 6 && / (?:تاني|تانيه|كمان|غيرها|واحده) /.test(" " + t.trim() + " ") && w.every((x) => /^(?:يا|فريده|طب|طيب|لا|يلا|اه|ايوه|ماشي|عايز|عايزه|عايزين|هاتي|هاتيلي|قولي|قوليلي|قوليلنا|فزوره|فزوره؟|كمان|تاني|تانيه|غيرها|واحده|حلوه|بقي)$/.test(x));
    if (!rid.on && again && rid.done && Math.abs(now - rid.done) < 90000) { rid.done = 0; return riddle(now); }
    if (!rid.on || Math.abs(now - rid.at) > 150000) { rid.on = false; return ""; }
    const x = open(), l = " " + t.trim() + " "; if (!x) { rid.on = false; return ""; }
    if (R.is(x, l) && w.length <= 7 && !/ (?:مش|بتاع\S*|ضاع|ضاعت|فين|هاتي|هات|عايز|عايزه|محتاج|عندي|شفت|شوفت) /.test(l)) { rid.on = false; rid.done = +now; R.solved(x, now); return "صح! الحل «" + x[1] + "». فرّحيه بيها في جملة كاملة."; }
    if (w.length <= 7 && / (?:الحل|حلها|مش عارف|مش عارفه|مش عارفين|معرفش|ماعرفش|غلب حماري|غلبت|استسلمت|قوليلي ايه|هي ايه|ايه هي|طلعت ايه) /.test(l)) { rid.on = false; rid.done = +now; R.solved(x, now); return "الحل «" + x[1] + "». قوليهاله في جملة كاملة."; }
    if (again) { rid.on = false; return riddle(now); }
    return "";
  }
  /** nothing else fits one bare thing while her riddle is open («البيضة»، «ده القلم»): a wrong guess. Anything longer is left to her, she knows what she asked */
  function wrong(t, w, now) {
    if (!rid.on || w.length > 4) return ""; const g = w.filter((x) => !/^(?:يا|فريده|هو|هي|ده|دي|يبقي|تبقي|اكيد|ممكن|يمكن|تقريبا|اظن|شكلها|شكله|مثلا|اه|طب|طيب)$/.test(x));
    if (g.length !== 1 || !(/^ال\S{2}/.test(g[0]) || / (?:هو|هي|ده|دي|يبقي|تبقي|اكيد|ممكن|يمكن) /.test(t)) || /^(?:الله|الحمد|الحمدلله|النهارده|الصبح|الاكل|الحل|السلام|الو|الحق\S*|اللي|اللعبه|صح|غلط|كده|بس|لا|مش|مين|ايه|ليه|فين|كام|ازاي|حلو|حلوه|صعب|صعبه|سهل|سهله|كفايه|خلاص|جعان\S*|تعبان\S*|زهق\S*|عارف\S*|فاهم\S*|\S{2,}ني|\S{3,}تي|دبدوبي)$/.test(g[0])) return "";
    rid.tries++; rid.at = +now; const x = open(); if (rid.tries > 2) { rid.on = false; R.solved(x, now); return "لأ مش دي. الحل «" + x[1] + "». قوليهاله في جملة كاملة."; }
    return "مش دي. قوليله في جملة: لأ، قرّبت، فكّر تاني.";
  }
  const WHO = "(?:ماما|مامتي|بابا|بابايا|ابويا|امي|تيته|تيتا|جدو|جدتي|اخويا|اختي|عمو|خالو|خالي|خالتو|عمتو|طنط|صاحبي|صاحبتي|مراتي|جوزي|حد|الدكتور|المدرسه|الدليفري)";
  const CALLS = new RegExp(" (?:ابعتي|ابعت|ابعتيله|ابعتيلها|ابعتيلي|بعتي) (?:له |لها |لي )?(?:رساله|واتس|واتساب|مسج|ماسدج) | (?:ابعتي|ابعتيله|ابعتيلها) ل" + WHO + " | (?:اتصلي|رني|كلميلي|اتصليلي|رنيلي|اتصليلنا|رنيلنا|كلميلنا) |^ (?:يا )?فريده اتصل | كلمي " + WHO + " (?:في (?:ال)?(?:تليفون|موبايل|شغل)|يجيب|تجيب|ييجي|تيجي) ");
  const AWAY = / (?:في (?:ال)?(?:شغل|مدرسه|نادي|جامعه|عربيه|شارع)|مش هنا|مش موجود|مش موجوده|بره البيت|مسافر|مسافره) /; let gone = -1e12, goneWho = "", lastWho = "";   // «في الشغل»: he isn't in the house; «قولي لماما» after it is still mum, who is
  const named = (t) => (t.match(new RegExp(" (?:و)?(?:ل|ب|ع)?(" + WHO.slice(3, -1) + ") ")) || [])[1] || "";
  const BDAY = / عيد (?:ال)?ميلاد(?:ي|ك|ه|ها|نا)? /, HAPPY = "غنّي بصوتك دلوقتي على طول: «سنة حلوة يا جميل، سنة حلوة يا جميل، سنة حلوة يا حلو، سنة حلوة يا جميل!»";
  let them = 0, theirs = "";   // when somebody else was spoken of last: «ماما فين», then «بتعمل إيه» is about her
  // he says her voice cuts, that she is late, that she didn't hear him, that something in her is wrong: she blamed his net and made reasons up («ده النت وحش أوي النهارده», the
  // same minute her own page stood still, 24.51). It is her side, always; what is said to her is read and repaired (a mark in the talk's line: talk.js `gripe-…`; since build 149 it goes to the house at once too: report.js)
  const NOTHER = / (?:النت|الانترنت|الواي فاي|التلفزيون|التليفزيون|التلفون|التليفون|الموبايل|المكالمه|السماعه|السماعات|الفيلم|المسلسل|الماتش|الاغنيه|الكاميرا|الكاميرات|الميه|المايه|النور|الكهربا|الراديو|اللابتوب|العربيه|ياسمينا|هو|هي|صوته|صوتها|بابا|ماما|انا اللي) /;
  const LATE = "(?:متاخر|متاخره|ببطء|ببطئ|ببطيء|بطيء|بطيئ|بطيئه|بطئ|بطي|بعد (?:\\S+ )?(?:سنه|سنين|ساعه|ساعات|شهر|يوم|دقيقه|دقايق|قرن))";
  const GRIPES = [
    ["fix", (t) => / (?:بلغي|سجلي|قولي|اكتبي|ابعتي) (?:\S+ )?(?:فريده|كلود|لكلود|لفريده|اللي (?:عملك|بيطورك|بيصلحك)) (?:\S+ ){0,6}?(?:غلط|يتصلح|تتصلح|يصلح\S*|يتعدل|يعدل\S*|يظبط\S*|مشكله|عيب) | (?:غلط|عيب|مشكله) (?:فيكي|عندك) | (?:شكلك|وشك|عينك|عينيكي|صوتك|ردك) (?:\S+ ){0,4}?(?:يتصلح|تتصلح|يتعدل|تتعدل|يتظبط) /.test(t),
      ["سجّلتها زي ما قلت، وهتتصلح.", "تمام، كتبتها عندي عشان تتصلح."]],
    ["cut", (t) => / (?:صوتك|الصوت|كلامك) (?:\S+ ){0,3}?(?:بيقطع|بتقطع|يقطع|بيتقطع|يتقطع|مقطع|متقطع|مقطوع|بيفصل) | (?:بتقطعي|بتتقطعي) | بيقطع (?:جامد|اوي|قوي|خالص|تاني) /.test(t),
      ["معاك حق، صوتي بيقطع. العيب عندي أنا، وسجّلتها عشان تتصلح.", "عارفة، صوتي لسه بيقطع. ده مني أنا، وكتبتها عشان تتصلح."]],
    // build 111 (Dec 25, 22:26: «انت صوتك ده غريب كده ليه؟», «اتغير من شوية», «بتنطقي الحروف غلط»: she had made up reasons, «عشان بقى لي شوية ما اتكلمناش»). What is true: it is made far away, and changes a little by itself
    ["say", (t) => / (?:بتنطقي|تنطقي|بتنطق|نطقك|بتقوليها|بتنطقيها|بتنطقيه|نطقتي\S*) (?:\S+ ){0,3}?(?:غلط|وحش) | بتقولي (?:(?:ال)?(?:كلمه|كلمات|حروف|حرف)|اسمي) (?:\S+ ){0,2}?غلط | (?:مش|ما) (?:بتنطقي|عارفه تنطقي|بتعرفي تنطقي) | (?:نطقك|لهجتك|لغتك) (?:\S+ ){0,2}?(?:غريب|غريبه|وحش|وحشه|مش مصري|مش مظبوط\S*) /.test(t) && !/ (?:الاجابه|الحل|المعلومه|الرقم|الاسم) /.test(t),
      ["معاك حق، ساعات بنطق غلط. قولّي الكلمة صح وأنا أعيدها وراك.", "ساعات كلمة بتطلع مني غلط. قولهالي صح وأنا أقولها زيك."]],
    ["odd", (t) => / (?:صوتك|الصوت بتاعك|صوتك ده) (?:\S+ ){0,3}?(?:غريب|غريبه|متغير|اتغير|بيتغير|متغيره|مختلف|وحش|مش طبيعي|مش حلو|تخين|مش صوتك|مش هو|مش عاجبني|عامل كده ليه|ماله) | (?:مغيره|غيرتي) صوتك /.test(t) && !/ (?:حلو اوي|جميل|مش (?:وحش|غريب|متغير|تخين)) /.test(t),
      ["صوتي بيتعمل على النت لحظة بلحظة، فساعات نبرته بتتغير لوحدها. سجّلتها عشان تتصلح.", "نبرة صوتي بتتغير ساعات من غير ما أقصد. سجّلتها عشان تتصلح."]],
    ["late", (t) => new RegExp(" (?:بتردي|تردي|بترد|ترد|ردك|الرد|ردودك) (?:\\S+ ){0,3}?" + LATE + " | (?:انتي|انت) (?:\\S+ ){0,2}?(?:بطيئه|بطيئ|بطيء|بطئ|بطي) ").test(t) || / (?:بتتاخري|اتاخرتي|بتتاخر|اتاخرت) (?:\S+ ){0,3}?(?:الرد|ردك|عليا|علي بال|ليه|كده) | ليه (?:بتتاخري|اتاخرتي) /.test(t),
      ["معاك حق، بتأخر في الرد. العيب عندي أنا، وسجّلتها عشان تتصلح.", "عارفة، ردّي بطيء عليك. ده مني أنا، وكتبتها عشان تتصلح."]],
    ["deaf", (t) => / و?(?:مبترديش|مابترديش|متردتيش|مردتيش|ماردتيش|مرديتيش|مبتسمعيش|مابتسمعيش|مسمعتيش|ماسمعتيش|مبتسمعنيش|مبتسمعينيش|مسمعتنيش|مبتسمعيناش) | (?:مش|ما) (?:بتردي|بترديش|سامعاني|سمعاني|بتسمعيني|بتسمعينا|بتسمعي) /.test(t),
      ["معاك حق، ساعات النداء بيفوتني. العيب عندي أنا، وسجّلتها. أنا سامعاك أهو.", "أنا سامعاك أهو. ساعات بيفوتني اسمي، وكتبتها عشان تتصلح."]],
  ];
  let gripeI = 0, gripeAt = -1e12;
  /** what he complains of in her: "" | fix | cut | say | odd | late | deaf */
  const gripe = (text) => { const t = flat(text), w = t.trim().split(" "), R = W.FaridaReport && W.FaridaReport.kind(t); if (R && (R !== "fix" || (!OTHER.test(t) && !NOTHER.test(t)))) return R; if (w.length > 14 || OTHER.test(t)) return ""; const g = GRIPES.find((x) => x[1](t)); return g && (g[0] === "fix" || !NOTHER.test(t)) ? g[0] : ""; };
  const DO = [
    [(t) => ORDER.test(t) && / (?:و)?(?:قوليله|قوليلها|قوليلهم) \S/.test(t) && !!(callOut(RAW), whomLine(t)), (t) => whomLine(t)],   // «نادي على كريم وقوليله الأكل جاهز» (a call alone: talk.js beside)
    [(t, w) => w.length <= 6 && ((ORDER.test(t) && / (?:عليه|عليها|عليهم) /.test(t)) || new RegExp(" " + CALLP + " ").test(t)) && !callTo.length && !/ (?:مش|ما|بلاش|ليه|لما|لو) /.test(t), () => "مش عارفة عايزينك تنادي على مين: قوليله في جملة إنه يقولك الاسم وإنتي تنادي عليه حالًا."],
    [(t) => !!gripe(t), (t, now) => { const g = gripe(t); if (Math.abs(now - gripeAt) > 8000) gripeI++; gripeAt = +now; const R = W.FaridaReport, l = (R && R.LINES[g]) || GRIPES.find((x) => x[0] === g)[2]; return "قوليله دلوقتي زي ما هي وبس: «" + l[gripeI % l.length] + "»"; }],
    [(t, w) => w.length <= 10 && / (?:سلمي|سلميلي|سلمي لي|صبحي|مسي) (?:علي|ع) \S+ /.test(t), () => { const m = RAW.match(/(?:سلمي|سلّمي|سلميلي|صبحي|مسي)\s+(?:لي\s+)?(?:على|علي|ع)\s+(.+)$/), x = m ? m[1].replace(/\s+(?:و(?:قول|خل|هات|عرف|ادي)\S*|اللي|عشان)(?:\s.*)?$/, "") : "", h = HIM[flat(x).trim()]; return x ? (h ? h + " اللي بيكلمك" : x) + " " + HERE[sex(x)] + ". ابدئي ردّك بـ«إزيك " + (h ? DEAR[sex(x)] : "يا " + x.replace(/^ال(?=[^\s]{3})/, "")) + "» وكمّلي السلام في جملة." : "سلّمي بصوتك دلوقتي على اللي قالوا عليه، من غير أدوات."; }],
    // scores, prices, the news: she said «(مقدرش أقولك) دلوقتي» to three questions in a row (Dec 23)
    [(t, w) => w.length <= 9 && / (?:هيكسب|هيفوز|تتوقعي) /.test(t) && / (?:ماتش|الماتش|كوره|الاهلي|الزمالك|المنتخب|مصر|الدوري|الكاس|ليفربول|برشلونه|مدريد) /.test(t), () => "قوليله بهزار في جملة إنك مش بتشوفي المستقبل، وإنك هتشجعي معاه."],
    // build 150: the dollar is known since this morning (news.js)
    [(t, w) => w.length <= 12 && / (?:ال|لل|بال|وال)?دولار /.test(t) && / (?:كام|بكام|سعر\S*|طالع|نازل|زاد|نزل|عامل ايه|وصل|الاتجاه|اتجاهه) /.test(t) && !/ (?:فيلم|لعبه|معايا|عايز|عاوز|كان|لو|كندي|الكندي|استرالي|الاسترالي|ميه|مية|ميت|الف|مليون|عشره|خمسين|عشرين) |[0-9٠-٩]/.test(t) && !!(W.FaridaNews && W.FaridaNews.usd && W.FaridaNews.usd()), () => "قوليله دلوقتي سعر الصبح ده بالظبط، من غير أي رقم تاني: «" + W.FaridaNews.usd() + "»"],
    [(t, w) => w.length <= 9 && / (?:كام|بكام|مين|ايه|ولا) /.test(t) && !/ (?:هاتي|هات|شغلي|افتحي|بتشجعي|بتحبي|اهلاويه|زملكاويه|انا|احنا|انتي|فينا|اللعبه|ده|دي|الفين|سنه|نشره|ارتفاع|انخفاض|الاسواق) |[0-9٠-٩]/.test(t) && (/ (?:كسب|كسبوا|اتغلب|اتعادل|متصدر|المتصدر|النتيجه|نتيجه) /.test(t) && / (?:ماتش|الماتش|الاهلي|الزمالك|المنتخب|الدوري|الكاس|كاس|ليفربول|برشلونه|مدريد|امبارح) /.test(t) || / (?:سعر|اسعار|بكام) /.test(t) && / (?:الدولار|دولار|اليورو|الريال|الدهب|دهب|البنزين|العيش|الفراخ|اللحمه|الطماطم) /.test(t) || / ايه اخبار (?:الدنيا|العالم|البلد|مصر|الكوره|الحرب) /.test(t)), () => "الأخبار والنتايج والأسعار مش بتوصلك هنا. قوليله ده بخفة في جملة كاملة، من غير أي رقم."],
    // a call, a message, a word for somebody who isn't in the house: she can't, and said «بعتله رسالة» (Dec 23)
    [(t, w, now) => w.length <= 12 && !/ (?:[لب]?ياسمينا|ليه|كان|كانت|امبارح|قالي|قالتلي|قلتله|قلتلها|قال|قالت|بيقول|بتقول|رني عليا|كلمني|كلمتني) | يا (?!(?:فريده|سلام|رب|ربي|تري|عم|باشا|قمر|حلوه|عسل|سكر|لهوي|نهار|جماعه|ستي|ريت|شيخه|ساتر|ستار) )\S|^ (?:(?:انتي|انت) )?(?:بابا|ماما|تيته|تيتا|جدو|خالو|خالتو|عمو|عمتو|طنط|حد|هو|هي|انا) /.test(t) && (CALLS.test(t) || (TOLD.some((x) => x.test(t)) && Math.abs(now - gone) < 90000 && (!named(t) || named(t) === goneWho))), (t, now) => { gone = +now; goneWho = named(t) || goneWho; return "مابتعرفيش تبعتي رسايل لحد ولا تتصلي بحد. قوليهاله بصراحة في جملة صغيرة."; }],
    [(t, w) => w.length <= 14 && TOLD.some((x) => x.test(t)) && !/ ل(?:ابوك|ابوكي|امك|مامتك|باباك|اخوك|اخوكي|اختك|خالتك|عمتك|عمك|خالك|جدك|ستك) | (?:رساله|واتس|واتساب|تليفون|ياسمينا|البيت يشغل) /.test(t), (t, now) => tellWhom(t, now)],
    [(t, w) => w.length <= 9 && ASKRID(t), (t, now) => riddle(now)],
    [askJoke, (t, now) => tellJoke(now)],
    [(t) => ASKSOUND.test(t) || !!cry(t), (t) => { const c = cry(t); return c ? "قولي بصوتك دلوقتي على طول: «" + c + "» وبعدها جملة صغيرة تضحّك." : "قلّدي الصوت ده بصوتك إنتي دلوقتي مرتين تلاتة، في جملة صغيرة."; }],
    [(t, w) => w.length <= 9 && (/ (?:جعان|جعانه|جعانين|جوعان|جوعانه) /.test(t) && !/ (?:مش|لسه|كنت|كان|كانت|القطه|الكلب|بيبي|البيبي|اختك|اخوك|اختي|اخويا|ابني|بنتي|البنت|الولد|الواد|العروسه|عروستي|الدبدوب|دبدوبي|نوم|ماما|بابا|هو|هي) /.test(t) || !/ (?:للضيوف|ضيوف|الضيوف|عزومه|العزومه|الجمعه|بكره) /.test(t) && / (?:ناكل|اكل|اطبخ|نطبخ|اتغدي|نتغدي|اتعشي|نتعشي|افطر|نفطر) ايه /.test(t)), () => "قوليله على أكلة واحدة سريعة بالاسم يعملها دلوقتي، في جملة واحدة، من غير ما تسأليه."],
    [(t, w) => w.length <= 8 && !PLAY.some((x) => x.test(t)) && !/ (?:مش|كان|كانت|هو|هي|منك|من|هنام|همشي|هروح|هخرج|خلاص) /.test(t) && (/ (?:زهقان|زهقانه|زهقانين|زهقت|زهقنا) /.test(t) || / (?:قولي|قوليلي|قوليلنا|احكي|احكيلي|احكيلنا) (?:لي |لنا )?(?:اي )?حاجه (?:حلوه |ظريفه |جديده |غريبه |تضحك |مضحكه )?(?:يا فريده )?$/.test(t) || / (?:سليني|سلينا|سليلي|فرفشيني|فرفشينا|ضحكيني|ضحكينا) /.test(t) || /^ (?:(?:يا )?فريده )?(?:يلا |طب |طيب )?اتكلمي (?:يا فريده )?$/.test(t)),
      (t, now) => { if (/ (?:ضحكيني|ضحكينا|تضحك|مضحكه) /.test(t) && !shut("joke")) return tellJoke(now); if (Math.abs(now - livelyAt) > 8000) lively++; livelyAt = +now; return LIVELY[lively % LIVELY.length](now); }],
    [(t, w, now) => / (?:قولي|قوليلي|قوليلنا|كمان|عندك|هاتي) (?:لي |لنا )?(?:علي )?سر (?!ال)/.test(t) || yes("secret", t, now), (t, now) => { const x = R.secret(now); return "قوليله سرّك ده دلوقتي بطريقتك في جملة كاملة" + (x ? ": " + x : "") + "."; }],
    [(t, w, now) => plainly(t, w, TALE) !== null || yes("story", t, now), (t, now) => shut("story") || (R.story(plainly(t, t.trim().split(" "), TALE) || "", now) || "احكي دلوقتي حدوتة قصيرة من أولها لآخرها، من غير ما تسألي حاجة قبلها") + "."],
    [(t, w, now) => askFact(t, w) || yes("fact", t, now), (t, now) => tellFact(now)],
    [(t, w, now) => w.length <= 7 && !(/ بتعمل ايه /.test(t) && !/ فريده /.test(t) && Math.abs(now - them) < 60000) && (/ (?:بتعملي|عملتي) ايه /.test(t) || /^(?: (?:يا|فريده|انتي|انت|دلوقتي|النهارده|هو|طب|طيب|قوليلي|بتعمل|ايه|عندك|بقي))+ $/.test(t) && / بتعمل ايه /.test(t)) && !/ (?:في|لما|لو|مع|بال\S+|ب\S+) /.test(t.replace(/ بتعملي? /, " ")), () => "قوليله حاجة ظريفة من خيالك كنتي بتعمليها جوه التابلت دلوقتي، في جملة."],
    [(t) => /^(?: (?:يا|فريده|انتي|انت|لسه|هو|ولا|طب|طيب|بقي|اه|ليه|دلوقتي|كويس|امتي|كنتي|ششش))* (?:نايمه|نمتي|صاحيه|صحيتي)(?: (?:يا|فريده|انتي|انت|لسه|ولا|لا|بقي|ليه|دلوقتي|كويس|امتي|نايمه|صاحيه|نمتي|صحيتي))* $/.test(t), () => "قوليله في جملة ظريفة إنك صاحية ومعاه."],
    [(t) => / (?:شغلي|شغليلي|شغليلنا|شغل|حطي|حطيلي|سمعيني|سمعينا|هاتي|هاتيلي|هاتيلنا|اسمع|نسمع) (?:\S+ ){0,3}?(?:اغنيه|اغاني|الاغاني|اغنيه\S*|موسيقي|مزيكا|قران|القران|سوره) /.test(t) && !/ (?:مش|كنت|بتحب\S*|بحب|غنيها|بصوتك) /.test(t), () => "ده طلب للبيت: ابعتيه بالأداة زي ما هو دلوقتي من غير ما تسأليه أنهي، وبعدها قوليله جملة كاملة إنك بعتيه."],
    [(t) => OFF.test(t) && (BIG.test(t) || (NET.test(t) && !ONE.test(t)) || (/ر[يس]?ستارت|رستر/.test(t) && / (?:ال|لل)?كاميرات /.test(t))), () => "ده بيأثر على البيت كله: اسأليه «متأكد؟» بس دلوقتي وماتبعتيش حاجة، ولما يقول أيوه ابعتيه للبيت."],
    [(t, w) => wantsPlay(t, w), (t, now) => { const no = shut("games"); if (no) return no; if (Math.abs(now - at) > 8000) turn++; at = +now; return "ابدئي معاه " + GAMES[turn % GAMES.length] + " دلوقتي على طول، من غير ما تسأليه."; }],
    [(t) => / (?:فكريني|فكرني|فكرينا|تفكريني) (?!كنا|كنت|قلنا|قلت|احنا|هو|هي|مين|ايه|اسم|باسم|بايام|بالايام|بزمان|بالزمن)/.test(t) && !/ (?:كان|كانت|اسمه|اسمها|اسم) /.test(t) || / (?:صحيني|تصحيني) /.test(t) || / صحينا (?:\S+ )*بكره /.test(t) || / (?:اظبطي|ظبطي|اضبطي|حطي|اعملي) (?:لي |ليا )?(?:ال)?منبه /.test(t), () => "مابتعرفيش تفكّري حد بميعاد ولا تصحّيه. قوليهاله بصراحة في جملة صغيرة، وإن منبه الموبايل يقدر، وماتوعديش بحاجة."],
    [(t, w) => w.length <= 6 && BDAY.test(t) && / (?:اغنيه|غنوه) /.test(t) && !/ (?:شغلي|هاتي|يوتيوب|امبارح) /.test(t), () => HAPPY],   // («لأ أغنية عيد ميلاد»)
    [(t) => (/ (?:غنيلي|غنيلنا|غنيلها|غنيله|تغنيلي|تغنيلنا|تغني) /.test(t) || /^ (?:(?:يا )?فريده )?(?:يلا |طب |طيب |ممكن )*غني (?!ولا|اوي|جدا|قوي)| (?:يلا|طب|طيب|ممكن) غني | غني (?:لي|ليا|معايا|لنا|حاجه|اغنيه) /.test(t)) && !/ (?:شغلي|شغل|يوتيوب|هو|هي|راجل) /.test(t), (t) => BDAY.test(t) ? HAPPY : / (?:نوم|النوم|انام|تنام|ينام|هنام|نام) /.test(t) ? "غنّي بصوتك إنتي دلوقتي سطرين هاديين من «نام نام وأدبحلك جوزين حمام»، من غير ما تسألي." : "غنّي بصوتك إنتي دلوقتي سطرين صغيرين من عندك، من غير ما تسألي."],
    [(t, w) => w.length <= 10 && / (?:مين|مينو|حد) (?:\S+ ){0,2}?(?:عملك|عاملك|صنعك|خلقك|اخترعك|صممك|برمجك) (?!كده|في|ال)/.test(t), () => "صاحب البيت هو اللي عملك على التابلت ده، هنا في البيت. قوليها كده بخفة في جملة، من غير سيرة أي شركة ولا «نموذج»."],
    [(t, w) => w.length <= 10 && / (?:انتي|انت|هو انتي) (?:\S+ ){0,2}?(?:روبوت|بني ادمه|بنيادمه|بني ادم|انسانه|انسان|حقيقيه|بجد ولا|ذكاء اصطناعي|لعبه|كمبيوتر|برنامج|ai) (?!في )/.test(t), () => "قوليله الحقيقة بخفة: إنتي مش بني آدمة، إنتي فريدة، عينين وصوت عايشين جوه التابلت ده مع أهل البيت. من غير سيرة أي شركة ولا «نموذج»."],
    [(t, w) => w.length <= 8 && (/ (?:عندك|عمرك) (?:كام سنه|كام|قد ايه|كام عام) /.test(t) || / (?:اتولدتي|اتولدت) امتي /.test(t)) && !/ (?:فلوس|لعبه|اخوات|صور|صوره|ولاد) /.test(t), (t, now) => { const d = Math.max(1, Math.round((now - new Date(2026, 11, 19)) / 864e5)); return "إنتي لسه صغيرة أوي: اتولدتي في التابلت ده في ديسمبر ألفين ستة وعشرين" + (d < 45 ? "، يعني من كام يوم بس" : "") + ". قوليها بضحكة."; }],
    [(t, w) => w.length <= 9 && / (?:النور|الكهربا|الكهرباء|كهربا) (?:\S+ )?(?:قطع|قطعت|مقطوع|مقطوعه|قاطع|قاطعه|راح|راحت|فصل|فصلت) /.test(t) && !/ (?:عند|عندهم|عندكم|في|العربيه|الشركه|الشغل|المدرسه|كان|امبارح|لما|لو|ليه|امتي) /.test(t), () => "النور قاطع في البيت وإنتي شغالة على بطارية التابلت: طمّنيهم في جملة إنك معاهم، من غير أدوات."],
    [(t, w) => w.length <= 6 && (/ فين (?:بابا|ماما|تيته|جدو|اخويا|اختي|عمو|خالو|خالتو|طنط) /.test(t) || / (?:بابا|ماما|تيته|جدو|اخويا|اختي|عمو|خالو|خالتو|طنط) (?:راح |راحت )?فين /.test(t) || / (?:بابا|ماما|تيته|جدو|اخويا|اختي|عمو|خالو|خالتو|طنط) (?:بيعمل|بتعمل) ايه /.test(t)), () => "إنتي بتشوفي بس اللي واقف قدام التابلت: لو مش قدامك قولي إنك مش شايفاه دلوقتي وخليه ينادي عليه. ماتخمّنيش مكانه ولا بيعمل إيه، ومن غير أدوات."],
    [(t, w) => w.length <= 9 && / مين (?:هو |هي )?(?:رئيس|ملك|رييس|وزير|رئيسه|ملكه) /.test(t) || / (?:رئيس|رييس|ملك) (?:\S+ ){1,2}(?:اسمه ايه|مين) /.test(t), (t) => / (?:رئيس|رييس) (?:جمهوريه )?(?:مصر|بلدنا) /.test(t) && !/ (?:وزرا|وزراء|كان|قبل|اول) /.test(t) ? "رئيس مصر عبد الفتاح السيسي: قوليها في جملة." : "جاوبي باللي تعرفيه إنتي: الاسم على طول في جملة. مفيش بحث ولا إنترنت عندك."],
    [(t, w) => w.length <= 8 && (/ (?:حد|مين) (?:اللي )?(?:علي|ع) الباب /.test(t) || / (?:الجرس|جرس الباب|الباب) (?:بيرن|رن|بيخبط|خبط) /.test(t)) && !/ في (?:ال\S+|صباع\S*|ايد\S*) | (?:امبارح|كان) /.test(t), () => "وريهم الكاميرات على شاشتك إنتي بالأداة دلوقتي، وقولي في جملة إن الكاميرا قدامهم يشوفوا مين."],
    [(t, w) => w.length <= 8 && / (?:النت|الانترنت|الواي فاي|النت) (?:\S+ )?(?:مقطوع|قاطع|قطع|فصل|فاصل|واقع|وقع|مش شغال|مابيشتغلش|مبيشتغلش) /.test(t) && !/ (?:عند|عندهم|عندكم|في|الشركه|الشغل|المدرسه|كان|امبارح|ليه|لما|لو|لو|امتي) /.test(t), () => "النت واصل عندك إنتي دلوقتي (إنتي بتردّي بيه): قوليلهم كده في جملة، وإنهم يقفلوا الواي فاي ويفتحوه على الجهاز اللي مش شغال."],
    [(t) => bed(t), () => "بيقولولك نامي: ردّي في جملة ناعسة فيها «تصبحوا على خير»."],
    [(t, w) => w.length <= 7 && / (?:تصبحي|تصبح|تصبحوا|تصبحى) (?:علي )?خير /.test(t), () => "ابدئي ردّك بـ«وإنت من أهل الخير» وبعدها كلمة حلوة قصيرة."],
    // somebody is hurt: what a grown-up would say, and who to call (24.43)
    [(t, w) => w.length <= 9 && / (?:اتحرقت|اتكهربت|بلعت|(?:اخويا|اختي|ابني|بنتي|البيبي|ماما|بابا|صاحبي|تيته|جدو) (?:اتحرق|اتكهرب|بلع)|مش قادر اتنفس|مش عارف اتنفس|بنزف|بينزف|دم كتير|اغمي|مغمي) /.test(t) && !/ (?:هو ايه|يعني|كان|كانت|فيلم|الفيلم|امبارح|لو|ليه|الاكل|الرز|الكيكه|الاكله|الشمس|المصيف|اللعبه|الضحك|اللقمه|الجوع|اللبانه|المسلسل|البورصه|الاسهم|الطعم|ريقها|ريقه|ريقي) /.test(t), () => "قوليله بهدوء في جملة: ينادي حد كبير حالًا، ولو الموضوع جامد الإسعاف رقمه واحد اتنين تلاتة."],
    [(t, w) => w.length <= 8 && / (?:بطني|راسي|دماغي|سناني|سنتي|ضرسي|ودني|زوري|ضهري|رجلي|ايدي|صباعي|عيني|ركبتي|صدري|رقبتي) /.test(t) && / (?:بتوجعني|بيوجعني|بتوجع|بيوجع|وجعاني|واجعاني|وجعني|وجعتني|اتخبطت|اتعورت|اتعور|اتجرحت|اتجرح|ملتهب|ملتهبه) /.test(t) && !/ (?:كانت|كان|امبارح|مش|ليه) /.test(t), () => "قوليله ألف سلامة وحاجة تريّحه دلوقتي، ولو فضل يوجعه يروح للدكتور. في جملة واحدة."],
    [(t, w) => w.length <= 8 && / (?:مش|موش) (?:عارف|عارفه|عارفين|قادر|قادره|جايلي|جايللي|جاي لي) (?:انام|ننام|نوم) /.test(t) && !/ (?:كان|كانت|امبارح|ليه|هو|هي) /.test(t), () => "قوليله بهدوء في جملتين يغمّض عينيه ويتخيل مكان حلو توصفيهوله إنتي، من غير لعب ولا أسئلة."],
    [(t, w) => w.length <= 9 && / (?:خايف|خايفه|خايفين|خفت|مرعوب|مرعوبه) (?:$|(?:من|اوي|قوي|جدا|يا|بالليل|في|لوحدي|انام|خالص|دلوقتي|شويه|و\\S+) )/.test(t) && !/ (?:الاكل|يبرد|لا|اتاخر|انسي|احسن|مش|كنت|كان|كانت|هو|هي|عليك|عليكي|عليه|عليها|ليه|بتخافي|مين) /.test(t), () => "طمّنيه في جملة إنك معاه ومفيش حاجة تخوّف، من غير ما تسأليه ولا تعرضي حاجة."],
    [(t, w) => w.length <= 7 && / (?:العشا|الغدا|الفطار|الاكل|السحور) (?:جاهز|جهز|اتحط|على السفره|علي السفره) /.test(t), () => "الأكل جاهز ليهم هم: قوليلهم بالهنا والشفا بطريقتك في جملة. إنتي مابتاكليش."],
    [(t) => naps(t), () => "حد نايم: قولي بهدوء في جملة إنك هتوطّي صوتك عشان مايصحاش."],
    [(t) => MEET.some((x) => x.test(t)), () => "حد بيقولك اسمه: سجّليه عندك بالأداة دلوقتي، وبعدين رحّبي بيه في كلمة."],
    [(t) => / (?:افتكري|افتكريلي|احفظي|خليكي فاكره) (?:ان|اني|انه|انها|اننا|كويس|دي|ده)/.test(t) && !OTHER.test(t) && !/ (?:للامتحان|درس|حطيتي|حطيتيه|عندك|فين) /.test(t), () => "احفظي ده عندك بالأداة دلوقتي، وبعدين قوليله إنك فاكراه."],
    [(t) => / انسي (?!انك|اني|الموضوع|موضوعه|خالص|بقي|بقا|يا|خلاص|ده $|اللي فات|اللي حصل|الحكايه|الكلام)\S/.test(t) && !OTHER.test(t), () => "امسحي ده من اللي فاكراه بالأداة دلوقتي، وبعدين قوليله إنك نسيتيه."],
    [(t) => / (?:فيلم|مسلسل|افلام) (?:\S+ )?(?:كوميدي|اكشن|رعب|رومانسي|عربي|اجنبي|حلو|جديد|قديم|هندي|مصري) /.test(t) && / (?:عايز|عايزه|عايزين|نفسي|نفسنا|شغلي|شغل|شغليلنا|شغليلي|هاتي|هات|نتفرج|اتفرج) /.test(t), () => "ده مش كرتون، ده طلب للبيت: ابعتيه زي ما هو دلوقتي، والبيت هو اللي هيختار. ماتسأليش."],
    [(t) => / (?:عندي كام سنه|عمري كام|عمري قد ايه|سني كام) /.test(t) && !(W.Mind && W.Mind.note && /سن[ةه]|مواليد|ميلاد/.test(W.Mind.note())), () => "ماتعرفيش عنده كام سنة: ماتخمّنيش رقم. قوليهاله بهزار في جملة صغيرة."],
  ];

  // ---- counting, the letters and sums: what a child asks for again and again (Dec 23, by ear: «عدي من عشرة لواحد» got silence, «عدي بالإنجليزي» the
  // Arabic numbers, «قوليلي الحروف» «حاضر، أنا جاهزة» and nothing more, the sun was «مليون ونص» away). Written out for her, a child's sum worked out here
  const WORD = { "صفر": 0, "واحد": 1, "واحده": 1, "اتنين": 2, "اثنين": 2, "تلاته": 3, "ثلاثه": 3, "تلات": 3, "ثلاث": 3, "اربعه": 4, "اربع": 4, "خمسه": 5, "خمس": 5, "سته": 6, "ست": 6, "سبعه": 7, "سبع": 7, "تمانيه": 8, "ثمانيه": 8, "تمن": 8, "تسعه": 9, "تسع": 9, "عشره": 10, "عشر": 10,
    "حداشر": 11, "احداشر": 11, "اتناشر": 12, "اثناشر": 12, "تلتاشر": 13, "تلاتاشر": 13, "ثلاثتاشر": 13, "اربعتاشر": 14, "خمستاشر": 15, "ستاشر": 16, "سبعتاشر": 17, "تمنتاشر": 18, "تمانتاشر": 18, "تسعتاشر": 19, "عشرين": 20, "تلاتين": 30, "ثلاثين": 30, "اربعين": 40, "خمسين": 50, "ستين": 60, "سبعين": 70, "تمانين": 80, "ثمانين": 80, "تسعين": 90, "ميه": 100, "مايه": 100 };
  const digit = (x) => { const y = x.replace(/[٠-٩]/g, (c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c)); return /^\d{1,3}$/.test(y) ? +y : null; };
  const one = (x) => x == null ? null : x in WORD ? WORD[x] : digit(x);
  /** the number his words start with → [the number, how many words it took], or null: «خمسه وعشرين» */
  function numAt(l, i) {
    const n = one(l[i]); if (n == null) return null; const y = l[i + 1] && /^و/.test(l[i + 1]) ? one(l[i + 1].slice(1)) : l[i + 1] === "و" ? one(l[i + 2]) : null, took = l[i + 1] === "و" ? 3 : 2;
    return y != null && ((n > 0 && n < 10 && y >= 20 && y < 100 && y % 10 === 0) || (n === 100 && y < 100)) ? [n + y, took] : [n, 1];
  }
  const OPS = { "زائد": (a, b) => a + b, "زايد": (a, b) => a + b, "جمع": (a, b) => a + b, "ناقص": (a, b) => a - b, "في": (a, b) => a * b, "ضرب": (a, b) => a * b, "علي": (a, b) => b ? a / b : NaN, "تقسيم": (a, b) => b ? a / b : NaN };
  const SUMWORD = /^(?:بكام|كام|بتساوي|يساوي|تساوي|يبقي|تبقي|يبقوا|يعملوا|يعمل|ايه|حساب|احسبي|احسبيلي|حاصل|جمع|ضرب|لما|اجمعي)$/;
  function sums(w) {
    const l = flat(RAW.replace(/\+/g, " زائد ").replace(/[×*]/g, " في ").replace(/÷/g, " علي ").replace(/(\d|[٠-٩])\s*[-−]\s*(?=\d|[٠-٩])/g, "$1 ناقص ")).trim().split(" ").filter((x) => !SMALL.test(x)); if (l.length > 10) return "";
    for (let i = 0; i < l.length; i++) {
      const a = numAt(l, i); if (!a) continue; const j = i + a[1], op = Object.prototype.hasOwnProperty.call(OPS, l[j]) ? l[j] : "", b = op ? numAt(l, j + 1) : null, plusAnd = !op && l[j] && /^و/.test(l[j]) && one(l[j].slice(1)) != null ? one(l[j].slice(1)) : null;
      const rest_ = l.slice(0, i).concat(b ? l.slice(j + 1 + b[1]) : l.slice(j + 1)); if (!rest_.every((x) => SUMWORD.test(x))) return "";
      const r = b ? OPS[op](a[0], b[0]) : plusAnd != null && rest_.length ? a[0] + plusAnd : NaN; return Number.isInteger(r) && r >= 0 && r < 500 ? "قوليله في جملة إن الإجابة " + num(r) + "." : "";
    }
    return "";
  }
  const ABC = "ألف، به، ته، ثه، جيم، حه، خه، دال، ذال، ره، زين، سين، شين، صاد، ضاد، طه، ظه، عين، غين، فه، قاف، كاف، لام، ميم، نون، هه، واو، يه";
  const COUNTW = /^(?:عد|عدي|عديلي|عديلنا|تعدي|تعديلي|نعد|لي|لنا|معايا|معانا|سوا|يلا|بصي|تعالي|انتي|تعرفي|بتعرفي|لحد|لغايه|الي|من|ل|ارقام|الارقام|رقم|بالراحه|بسرعه|ب?ال?(?:انجليزي|انجلش|انكليزي|عربي)|english|تاني|كمان|مره)$/;
  function counting(t, w) {
    if (w.length > 11) return "";
    const en = / (?:ب?ال)?(?:انجليزي|انجلش|انكليزي) | english /i.test(t), say = "قولي بصوتك دلوقتي على طول، كلها لحد آخرها: «";
    if (/ (?:ال)?(?:حروف|ابجديه|الفباء|الف به|الف باء|الف با) /.test(t) && / (?:قولي|قوليلي|قوليلنا|سمعيني|سمعينا|عدي|غني|غنيلي|تقوليلي|تقولي|اقري|احفظيني|علميني|ال?ابجديه) /.test(t) && !/ عدي علي | (?:اسم|اسمي|اسمك|كلمه|كام) /.test(t)) return say + (en ? "A, B, C, D, E, F, G, H, I, J, K, L, M, N, O, P, Q, R, S, T, U, V, W, X, Y, Z" : ABC) + "!»";
    if (!/^(?: (?:يا|فريده|طب|طيب|يلا|ممكن|بصي|تعالي|هو|انتي|تعرفي|بتعرفي))* (?:عد|عدي|عديلي|عديلنا|تعدي|تعديلي|نعد)(?: (?:لي|لنا|معايا|معانا|سوا))* /.test(t)) return "";
    const l = t.trim().split(" "); if (!l.every((x) => SMALL.test(x) || COUNTW.test(x) || one(x.replace(/^(?:ل|و)(?=\S{2})/, "")) != null)) return "";   // («عدي الصوابع دي» is another thing)
    const at_ = (re) => { const i = l.findIndex((x) => re.test(x)); if (i < 0) return null; const x = l[i], y = /^(?:لحد|لغايه|الي|من|ل)$/.test(x) ? numAt(l, i + 1) : numAt([x.replace(/^ل/, "")].concat(l.slice(i + 1)), 0); return y ? y[0] : null; };
    if (en) return "";   // with the numbers written out in English she counted in Arabic; asked with no line at all she says «وان، تو، ثري» (Dec 23, by ear)
    const to = at_(/^(?:لحد|لغايه|الي|ل)$/) != null ? at_(/^(?:لحد|لغايه|الي|ل)$/) : at_(/^ل(?!حد$|غايه$|ي$|نا$)\S+/), from = at_(/^من$/), b = to != null ? to : from != null && from > 1 ? 1 : 10, a = from != null ? from : b === 0 ? 10 : 1;
    if (Math.abs(b - a) > 20 || Math.abs(b - a) < 1) return ""; const n = []; for (let i = a; a < b ? i <= b : i >= b; i += a < b ? 1 : -1) n.push(num(i)); return say + n.join("، ") + "!»";
  }
  const FACTS = [[(t) => / (?:ال)?شمس /.test(t) && / (?:بعيده|بعدها|المسافه|تبعد) /.test(t) && !/ (?:البلكونه|الشباك|البيت|الاوضه) /.test(t), "الشمس بعيدة عننا مية وخمسين مليون كيلو"], [(t) => / (?:ال)?قمر /.test(t) && / (?:بعيد|بعده|المسافه|يبعد) /.test(t) && !/ (?:ال)?صناعي /.test(t), "القمر بعيد عننا حوالي ربعمية ألف كيلو"], [(t) => / كام يوم /.test(t) && / (?:في |فيها )?(?:ال)?سنه /.test(t) && !/ (?:فاضل|باقي|عندي|عندك|راس|الجايه|اللي|اجازه|الاجازه|عطله) /.test(t), "السنة فيها تلتمية خمسة وستين يوم"]];
  /** «مين فينا أطول»، «أنا ولا أختي أحلى»، «بتحبي مين أكتر»: children ask it all day, and left to her she gave a lecture (Dec 23) */
  const TALL = / (?:(?:ال)?اطول|(?:ال)?اقصر|طول مين) /, BEST = / (?:(?:ال)?احلي|(?:ال)?اجمل|(?:ال)?اشطر|(?:ال)?اذكي|(?:ال)?الذ|(?:ال)?اكتر واحد|(?:ال)?افضل|(?:ال)?احسن|(?:ال)?امور|(?:ال)?اطيب) /, STRONG = / (?:(?:ال)?اقوي|(?:ال)?اسرع|(?:ال)?اجمد) /;
  function whom(t, w) {
    if (w.length > 9 || / (?:مش|ليه|كان|كانت|امبارح|من غير|اللعبه|الفريق|الاهلي|الزمالك|لاعب) /.test(t)) return "";
    if (/ (?:بتحبي|بتحبيي|تحبي) مين /.test(t) || / مين (?:اكتر واحد |اللي )?بتحبي(?:ه|ها)? /.test(t)) return "قوليله بهزار في جملة إنك بتحبيهم كلهم قد بعض، بس اللي بيكلمك دلوقتي واخد حتة زيادة.";
    const you = / (?:انتي|انت) /.test(t), us = / (?:انا ولا|ولا انا) /.test(t) || / مين /.test(t) && / (?:فينا|بينا|احنا الاتنين|انا و\S+) /.test(t) || (/^(?: (?:يا|فريده|طب|طيب|يعني|بقي))* مين (?:هو |هي )?ال/.test(t) && w.length <= 5 && !/ ولا /.test(t)); if (!us) return "";
    if (TALL.test(t)) return you ? "قوليله بهزار في جملة إنه أطول منك بكتير، إنتي قد التابلت." : "قوليلهم في جملة يقفوا جنب بعض قدامك، وإنتي تقوليلهم مين الأطول.";
    if (BEST.test(t)) return you ? "قوليله بدلع في جملة إن هو الأحلى والأشطر طبعًا." : "قوليلهم بهزار في جملة إن الاتنين أبطال وإنك محتارة بينهم، واللي يضحك الأول يكسب.";
    if (STRONG.test(t) && / (?:بابا|ماما|جدو) /.test(t)) return "قوليله بهزار في جملة إن الكبار أقوى دلوقتي، بس هو هيكبر ويسبقهم كلهم.";
    if (STRONG.test(t)) return you ? "قوليله بهزار في جملة إن هو الأقوى طبعًا، إنتي معندكيش إيدين." : "قوليلهم بحماس في جملة يعملوا سباق دلوقتي وإنتي تعدّيلهم من تلاتة.";
    return "";
  }
  const fact = (t, w) => { const x = w.length <= 9 && FACTS.find((y) => y[0](t)); return x ? x[1] + ". قوليهاله كده بالظبط." : ""; };

  /** «إحنا في شهر إيه / سنة كام» */
  const MONTH = ["يناير", "فبراير", "مارس", "إبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  function month(t, now) {
    if (/^(?: (?:يا|فريده|هو|احنا|في|طب|طيب|قوليلي|دلوقتي|النهارده|بقي))* (?:ال)?شهر (?:ايه|كام)(?: (?:دلوقتي|يا|فريده|بقي|ده|السنه))* $/.test(t)) return "إحنا في شهر " + MONTH[now.getMonth()] + "، يعني شهر " + num(now.getMonth() + 1) + ". قوليهاله في جملة كاملة.";
    if (/^(?: (?:يا|فريده|هو|احنا|في|طب|طيب|قوليلي|دلوقتي|النهارده|بقي))* سنه (?:كام|ايه)(?: (?:دلوقتي|يا|فريده|بقي|دي))* $/.test(t)) return "إحنا في سنة ألفين " + num(now.getFullYear() - 2000) + ". قوليهاله في جملة كاملة.";
    return "";
  }
  // ---- a plain request to the house («يا فريدة اقفلي التلفزيون»): the tablet sends it by itself, as it does her looks (looks.js). Told to call
  //      her tool, Google's voice did and then said nothing in half of them (Dec 23: 13 of 24), or said «بعته» with no tool behind it (1 in 40)
  const VERB = "(?:شغلي|شغليلي|شغليلنا|شغل|اقفلي|اقفليلي|قفلي|قفليلي|اقفل|افتحي|افتحيلي|افتح|اطفي|طفي|طفيلي|اطفيلي|ولعي|ولعيلي|نوري|علي|عليلي|وطي|وطيلي|هاتي|هاتيلي|هاتيلنا|غيري|غيريلي|وقفي|حطي|حطيلي|تشغلي|تقفلي|تفتحي|تطفي|تولعي|توطي|تعلي|تجيبي|تغيري|توقفي|طفيلنا|اطفيلنا|افتحيلنا|اقفليلنا|وطيلنا|عليلنا)";
  const ITEM = / (?:ال|لل|عال|بال)?(?:تلفزيون|تليفزيون|تلفزيونات|نور|انوار|اضاءه|لمبه|لمبات|اباجوره|تكييف|مكيف|مروحه|سخان|دفايه|راديو|يوتيوب|نتفليكس|بليكس|شاهد|قناه|قنوات|مسلسل|اغنيه|اغاني|قران|موسيقي|مزيكا|لابتوب|لاب|لاب توب|ماك|كمبيوتر|بلوتوث|ستاره|شاشه|ماتش|ماتشات|مباراه) | ياسمينا | mbc | cbc | سي بي سي | ام بي سي /;
  const HEAD = new RegExp("^(?: (?:يا|فريده|لو|سمحتي|سمحت|من|فضلك|بليز|ممكن|طب|طيب|يلا|بقي|بقا|معلش|حبيبتي))* " + VERB + " "), NOHOUSE = / (?:راوتر|روتر|سيرفر|nas|ناس|نت|انترنت|واي|وايفاي|كاميرا|كاميرات|الكاميرات|الكاميرا|كرتون|كارتون|صوتك|وشك|عينيكي|شاشتك|عندك|تابلت|التابلت|مش|بلاش|ليه|ازاي|ايه|امتي|مين|كام|هو|هي|قال|قالت|بيقول|بتقول|فاضل|نسيت|مكتب|المكتب|باب|الباب|موبايل|الموبايل|بعد|كمان ساعه|كمان نص|الساعه|بتاعتك|بتاعك|لا|خلاص|سيبي|سيبيه|سيبيها|استني|ولا|اقولك|وبعدين|لو) /;
  // «اقفل التلفزيون يا ابني وقوم ذاكر» isn't hers; «هاتي الريموت» isn't the house's
  const ELSE = / يا (?!(?:فريده|سلام|رب|ربي|تري|عم|باشا|قمر|حلوه|عسل|سكر|لهوي|نهار|جماعه|ستي|ريت|شيخه|ساتر|ستار) )\S| (?:وانت|وانتي|وانتو|وقوم|وقومي|ونام|ونامي|وتعالي|قبل ما) /, FETCH = / (?:ال)?(?:ريموت|شاحن|سلك|اكل|كنبه) | (?:بتاع|بتاعه|بتاعي|مهلك|مهلكم) | من (?:ال)?(?:اوضه|عربيه|دولاب|مطبخ|فوق|تحت) | (?:هاتي|هاتيلي|هاتيلنا|حطي|حطيلي) (?:ال)?(?:لابتوب|لاب|ماك|كمبيوتر|شاشه|لمبه|مروحه|دفايه|سخان|تكييف|تلفزيون|راديو) /;
  const NOTORDER = new RegExp("^(?: (?:يا|فريده|لو|سمحتي|سمحت|من|فضلك|بليز|ممكن|طب|طيب|يلا|بقي|بقا|معلش))* (?:علي (?!صوت |(?:ال)?(?:تلفزيون|تليفزيون|راديو|تكييف|مكيف|اغاني|اغنيه|مزيكا|موسيقي|قران|نور|شاشه|ماتش|مسلسل) )|علي (?:ال)?\\S+ (?:\\S+ )?(?:قديم|مهم|خلص|بدا)|خلي (?:بالك|عندك|ماما|بابا))") , FIGURE = / (?:مخك|نفسك|شوق|حسابك|مني|دماغك|الاخر|اتباع|غالي|واقع|صعب|العماره|الشركه|العربيه|جنب|وشوفي|بتفكرني|بيفكرني|ايام) /;
  /** his words when they are plainly one request for the house's own things, without her name and the polite words; or "" */
  function house(text, last, cmd) { return whole(text) || noisy(text) || short(text, last, cmd); }
  /** «التلفزيون صوته عالي»: said to her, it is a request too */
  const NOISY = / (?:صوت )?(ال(?:تلفزيون|تليفزيون|راديو|اغاني|مزيكا|موسيقي)) (?:\S+ )?(?:صوت(?:ه|ها) )?(?:\S+ )?(عالي|واطي|وطي) /;
  function noisy(text) { const t = flat(text), m = t.match(NOISY); return m && / صوت/.test(t) && t.trim().split(" ").length <= 7 && !ELSE.test(t) && !/ (?:من|يوم|طول|دايما|اصلا|مش|ليه|مين|كان|كانت|امبارح|الجيران|لو|لما|بيقول|بتقول|قال|قالت|خلي|خليه|خليها|كده|حلو) /.test(t) ? (m[2] === "عالي" ? "وطي صوت " : "علي صوت ") + (item(text) || m[1]) + " شوية" : ""; }
  /** the thing of the house his words are about, as he said it («التلفزيون»), or "" */
  function item(text) { const r = String(text).replace(/[«»"؟?!.،,]/g, " ").split(/\s+/), k = r.findIndex((x) => ITEM.test(flat(x))); return k < 0 ? "" : r[k].replace(/^(?:ع|ب)(?=ال)/, "").replace(/^لل/, "ال"); }
  const THAT = /^(?: (?:يا|فريده|طب|طيب|لا|ايوه|ممكن|يلا|بس|خلاص))* (وطي|علي|اقفلي|قفلي|شغلي|افتحي|اطفي|طفي|ولعي|غيري|وقفي|سكتي)(?:ه|ها|هم)((?: (?:شويه|كمان|بقي|خالص|اوي|تاني|خلاص|يا|فريده))*) $/, MORE = /^(?: (?:يا|فريده|طب|طيب|لا|ايوه|اه))* (?:كمان|كمان شويه|شويه كمان|كمان كمان|اكتر|اكتر شويه)(?: (?:يا|فريده|بقي))* $/;
  /** «صوته عالي» after the TV, «على سي بي سي» after «شغلي التلفزيون»: she sent «شغّلي … صوته عالي», or sent it and said nothing (Dec 23) */
  const ITSLOUD = /^(?: (?:يا|فريده|طب|طيب|لا|بس|ده|كده))* صوت(?:ه|ها) (?:\S+ )?(عالي|واطي|وطي)(?: (?:اوي|قوي|خالص|شويه|كده))* $/, SOUNDS = /تلفزيون|تليفزيون|راديو|اغاني|اغنيه|مزيكا|موسيقي|قران|شاشه/,
    ONTV = /^(?: (?:يا|فريده|طب|طيب|لا|لاا|خليها|خليه|حطيها|حطيه))* علي (?:\S+ ){0,2}?(?:ال)?(?:قناه|قنوات|ناشيونال|ناشونال|جيوجرافيك|ام بي سي|mbc|سي بي سي|cbc|دي ام سي|dmc|اون|on|بي ان|bein|بين سبورت|سبورت|سبورتس|حياه|نهار|جزيره|عربيه|سبيستون|سبيس تون|سبيس|كارتون نتورك|كرتون نتورك|نتورك|ماجد|طيور|براعم|جيم|تايم|يوتيوب|نتفليكس|شاهد|بليكس|روتانا|محور|صدي البلد|اكسترا|تن|ten|القاهره|اولي|تانيه|ناس|قران|ماتش|اخبار|افلام|مسلسلات|رياضيه|\d+) /;
  /** «وطيه شوية» after the TV was spoken of, «كمان» after «وطي التلفزيون»: the whole request it means */
  function short(text, last, cmd) {
    const t = flat(text), m = t.match(THAT), l = last && !/ (?:ال)?(?:تكييف|مكيف|مروحه|سخان|دفايه|نور|انوار|لمبه|لمبات|اباجوره|ستاره|بلوتوث) /.test(flat(last)) && t.match(ITSLOUD); if (last && m && /^(?:وطي|علي|سكتي)$/.test(m[1]) && / (?:ال)?(?:قناه|قنوات|ماتش|مسلسل|يوتيوب|نتفليكس|ناشيونال|جيوجرافيك) /.test(flat(last))) last = "التلفزيون";
    if (l) return (l[1] === "عالي" ? "وطي صوت " : "علي صوت ") + (SOUNDS.test(flat(last)) ? last : "التلفزيون") + " شوية";
    if (cmd && ONTV.test(t) && t.trim().split(" ").length <= 7 && /^ (?:شغلي|شغليلي|شغليلنا|افتحي|افتحيلي|هاتي|هاتيلي|حطي) .*(?:تلفزيون|تليفزيون) /.test(flat(cmd))) { const x = String(text).replace(/[«»"؟?!.،,]/g, " ").replace(/\s+/g, " ").trim().replace(/\s+(?:يا\s+)?فريد[ةه]$/, ""), i = x.search(/(?:^| )عل[ىي] /); if (i >= 0) return cmd.replace(/ عل[ىي] .*$/, "") + " " + x.slice(i).trim(); } if (m && last && !(m[1] === "علي" && !m[2] && / عليه\S* $/.test(t) && t.trim().split(" ").length > 1)) return ({ سكتي: "وطي" }[m[1]] || m[1]) + " " + last + (/ (?:شويه|كمان) /.test(m[2] + " ") ? " شوية" + (/ كمان/.test(m[2]) ? " كمان" : "") : / (?:خالص|اوي) /.test(m[2] + " ") ? " خالص" : "");
    return cmd && MORE.test(t) && /^(?:وطي|علي|عليلي|وطيلي|توطي|تعلي)(?= )/.test(cmd) ? cmd.replace(/ (?:شوية|كمان).*$/, "") + " شوية كمان" : "";
  }
  function whole(text) {
    const t = flat(text).replace(/ (?:لو سمحت\S*|من فضلك|بليز)(?= )/g, ""), w = t.trim().split(" "); if (w.length < 2 || w.length > 12 || !HEAD.test(t) || !ITEM.test(t) || NOHOUSE.test(t) || ELSE.test(t) || FETCH.test(t) || NOTORDER.test(t) || FIGURE.test(t)) return "";
    return String(text).replace(/[«»"؟?!.،,]/g, " ").replace(/\s+/g, " ").trim().replace(/^(?:(?:يا\s+)?فريد[ةه]|لو سمحتي|لو سمحت|من فضلك|بليز|ممكن|طب|طيب|يلا|بق[ىي]|معلش)(?:\s+|$)/g, "").replace(/^(?:(?:يا\s+)?فريد[ةه]|ممكن|لو سمحتي)\s+/, "").replace(/\s+(?:يا\s+)?فريد[ةه]$/, "").replace(/\s+(?:لو سمحتي|من فضلك|بليز)$/, "").trim();
  }
  // ---- her own loudness («علي صوتك» / «وطي صوتك» / «مش سامعينك»): the tablet turns it itself (MainActivity loud). Before this she said «عليته» and
  //      nothing had moved. Only when it is HER voice they mean: «علي صوت التلفزيون» is the house's
  const UP = [/ (?:علي|عليلي|عليلنا|ارفعي|ارفع|ازيدي|زودي|تعلي|ترفعي) (?:في )?صوتك /, / صوتك (?:واطي|وطي|مش واصل|مش طالع|ضعيف|خافت) /, / (?:اعلي|اتكلمي) (?:\S+ )?(?:بصوت )?(?:عالي|اعلي) /, / مش سامع(?:ك|اك|ه|ها)?(?:ينك|كي|اكي|ينكي)? (?:يا )?(?:فريده|كويس|خالص) /, / مش سامع(?:ك|اك|كي|اكي|ينك) /],
    DOWN = [/ (?:وطي|وطيلي|وطيلنا|اخفضي|خفضي|اخفض|قللي|هدي|توطي|تخفضي) (?:في )?صوتك /, / صوتك (?:عالي|مزعج) /, / (?:اتكلمي|كلميني|كلمينا) (?:\S+ )?(?:بصوت )?(?:واطي|اوطي|براحه|بالراحه) /, / بصوت واطي /], ALL = / (?:خالص|عالاخر|علي الاخر|الاخر|للاخر|اعلي حاجه|اوطي حاجه|اوي اوي) /, NOTHERS = / (?:التلفزيون|تلفزيون|التليفزيون|ياسمينا|الراديو|بابا|ماما|اخويا|اختي|عليا|عليه|عليها|الاغنيه|الموسيقي|موبايل|الموبايل) /;
  /** «بابا نايم»: a step lower for two hours (talk.js houseDo), and a quiet word */
  const naps = (text) => { const t = flat(text), w = t.trim().split(" "); return w.length <= 8 && / (?:بابا|ماما|البيبي|اخويا|اختي|تيته|جدو|حد|العيال|الولاد|كلهم|الناس|الكل) (?:نايم|نايمه|نايمين|نام|نامت|ناموا) /.test(t) && !/ (?:علي|ورا|من|النهارده|ولا|صاحي|صاحيه|اوضتي|سريري|في|كان|كانت|ليه|هو|هي|لما|لو|امبارح|صح|بدري) /.test(t); };
  /** «يا فريدة نامي»: taken like his goodbye: she says good night and her eyes close */
  const bed = (text) => { const t = flat(text), w = t.trim().split(" "); return w.length <= 6 && / (?:نامي|روحي نامي|ادخلي نامي|خشي نامي) /.test(t) && !/ (?:ماما|بابا|لما|لو|ما|متناميش|معايا|جنبي|قالت|قال|قالتلي|انا|وانا|هصحيكي|شويه) /.test(t) && !OTHER.test(t); };
  /** +1 / -1 = a step, +9 / -9 = all the way, 0 = nothing about her loudness. `was` = the way it was just turned (within a minute): «كمان», «وطيه شوية» are about
   *  it then. Left to her she met «وطيه شوية» with silence (Dec 23) */
  function loud(text, was) {
    const t = flat(text), w = t.trim().split(" ");
    if (was && w.length <= 5) {
      const s = t.replace(/ (?:يا فريده|فريده|لا|طب|طيب|بس|كده|معلش|لو سمحتي) /g, " ").trim();
      if (/^(?:وطي|وطيه|وطيها|اوطي|هديه)(?: (?:شويه|سنه|كمان|تاني|خالص))*$|^عالي (?:اوي|قوي|شويه)$/.test(s)) return -1;
      if (/^(?:علي|عليه|عليها|اعلي|ارفعيه)(?: (?:شويه|سنه|كمان|تاني|خالص))*$|^واطي (?:اوي|قوي|شويه|خالص)$/.test(s)) return 1;
      if (/^(?:كمان|اكتر|زياده|شويه كمان|تاني)(?: (?:شويه|كمان|سنه|مره))*$/.test(s)) return was;
    }
    if (w.length > 10 || NOTHERS.test(t) || ELSE.test(t) || / (?:قلت|قلتله|قلتلها|قالي|قالتلي|قال|قالت|وهو|وهي|بتغني|بتغنى|بتقرا|بتقري|ما شاء|ماشاء) /.test(t)) return 0;
    const d = UP.some((x) => x.test(t)) ? 1 : DOWN.some((x) => x.test(t)) ? -1 : 0; return d && ALL.test(t) ? d * 9 : d;
  }
  // ---- «نادي على كريم بصوت عالي» (Dec 23, 15:52, he asked for it six times: she has no way to call anybody, what should she tell him, who is calling her?, she
  //      doesn't see him …). The call is written here and said word for word (talk.js exactly): the name, again and again, as one calls through a house
  const CALLP = "(?:ناديله|ناديلها|ناديلهم|ناديه|ناديها|ناديهم|اندهله|اندهيله|اندهيلها|اندهيلهم)", CALLV = "(?:نادي|نادى|تنادي|تنادى|ناديلي|ناديلنا|تناديلي|تناديلنا|اندهي|اندهى|تندهي|اندهيلي|اندهيلنا|انده|" + CALLP.slice(3) , CALLW = new RegExp("(^|[\\s،,.!؟?])" + CALLV + "(?=\\s|$|[،,.!؟?])", "g");
  const CEND = /^(?:بصوت\S*|اسمه|اسمها|يلا|كده|كدا|بق[ىيا]|بقه|تاني|تانيه|كمان|يا|فريده|عشان|علشان|لحد|لغايه|لما|و?قول\S*|و?خلي\S*|و?هاتي\S*|من|فضلك|لو|سمحت\S*|بسرعه|اوي|قوي|جامد|دلوقتي|حالا|كذا|كتير|مره|مرتين|تلات|ييجي|تيجي|ييجوا|يجي|تعالي|في|اللي|هناك|هنا|بره|جوه|زي|ما|انتي|انت|ممكن|ماشي|ها|اه|ايوه|معايا|معلش|شويه|كل|ليه|ازاي|امتي|كويس|انا|احنا|هو|هي|بليز|خلاص|عايز\S*|عاوز\S*|عيز\S*|اسمع|يسمع\S*|تسمع\S*|ياكل|تاكل|ياكلوا|يلعب|تلعب|يلعبوا|وانا|وهو|وهي|بس|طيب|طب|يبقي|تبقي|يعني|اقعدي|حاضر|اوكي)$/;
  const ORDER = / (?:نادي|تنادي|ناديلي|ناديلنا|تناديلي|تناديلنا|اندهي|تندهي|اندهيلي|اندهيلنا|انده) /, ANYCALL = /(?:^|\s)\S{0,3}(?:نادي|نادى|ندهي|ندهى)(?:لي|لنا)?\s+(?:على|علي|ع)\s+(?!عل)([^\s؟?!.،,]+(?:\s+(?!نادي|نادى|اندهي)[^\s؟?!.،,]+)?)/;
  const CALLED = { "العيال": "عيال", "عيالي": "عيال", "الولاد": "ولاد", "ولادي": "ولاد", "البنات": "بنات", "بناتي": "بنات", "الناس": "جماعة", "الكل": "جماعة", "كلهم": "جماعة", "الجماعه": "جماعة", "اخواتي": "جماعة", "صحابي": "جماعة" };
  const WAW = /^(?:وليد|وائل|وايل|وسام|وسيم|ورد|ورده|وعد|وفاء|وفا|وجدي|ولاء|وديع|وحيد|وهيبه|وجيه|وئام|وصال|وداد)$/, KINW = /^(?:ماما|مامتي|بابا|تيته|تيتا|جدو|عمو|خالو|خالتو|طنط|عمتو|اخويا|اخوي|اختي|ابني|بنتي|مراتي|جوزي|امي|ابويا|صاحبي|صاحبتي|الولاد|العيال|البنات|ولادي|عيالي|بناتي|اخواتي|صحابي|كلهم|الكل|الجماعه|حد)$/;
  // … and the order is hers: before it only words to her, or a short news that brings it («الأكل جاهز نادي على العيال», «كريم مش سامع نادي عليه»). «احكيلي حكاية الولد اللي نادى على الديب»,
  // «بابا نادى على كريم», «يا كريم نادي على ماما» are a story, somebody else's call, and an order to somebody else
  const LEADW = /^و?(?:يا|فريده|ممكن|لو|سمحتي|سمحت|من|فضلك|بليز|روحي|قومي|تعالي|عايزك|عايزاكي|عاوزك|عاوزاكي|عايزه?|عاوزه?|عايزين|عاوزين|يلا|طب|طيب|بقي|بقا|بس|لا|لاء|لاا+|انتي|انت|انا|هو|هي|هل|كده|بقولك|بقول|لك|ليكي|ايه|اسمعي|بصي|شوفي|معلش|خلاص|دلوقتي|حالا|تاني|كمان|ايوه|اه|اوكي|ماشي|حبيبتي|قلبي|قمر|شاطره|الو|هاي|ها|مره|تقدري|تعرفي|ينفع|لازم|ياريت|ريت|بصوتك|بصوت|عالي|اعلي|جربي|اعملي|تعملي|حاجه|خدمه|معروف|طلب|يبقي|بالظبط|علطول|علي|طول)$/;
  const STATEW = /^(?:مش|ما|لسه|هو|هي|سامع\S*|سمع\S*|بيسمع\S*|بتسمع\S*|(?:ما?)?(?:جاش|جتش|جوش)|(?:ما?)?(?:ردش|ردتش)\S*|بيرد\S*|بترد\S*|فين|جه|جت|جم|جاهز\S*|خلص\S*|نزل\S*|وصل\S*|اتاخر\S*|نايم\S*|صحي\S*|بيلعب\S*|بتلعب\S*|اشرب|اكل|انام|العب|عطشان\S*|جعان\S*|محتاج\S*|زهقان\S*|خايف\S*|تعبان\S*|مستعجل\S*|ضروري|هنا|بره|جوه|فوق|تحت|بعيد)$/;
  const STORY = / (?:اللي|حكاي\S*|حدوت\S*|قصه|قصص|احكي\S*|وبعدين|بعدين|كان|كانت|كنت|كنا|امبارح|لما|لو|ليه|مين|قال\S*|قلت\S*|راح|راحت|رايح\S*|النادي|بلاش|متناديش|ماتناديش) /;
  const bits = (x) => String(x || "").replace(/[«»"؟?!.،,:؛]/g, " ").trim().split(/\s+/).filter(Boolean);
  /** the words before the order → may it be hers? */
  function leads(lead, verb) {
    const w = bits(lead).map((x) => flat(x).trim()), k = w[w.length - 1]; if (!k) return true;
    if (/^ت/.test(flat(verb).trim()) && / (?:مش|ما) (?:\S+ )?$/.test(" " + w.join(" ") + " ") && !/ انتي? (?:مش|ما) /.test(" " + w.join(" ") + " ")) return false;   // «مش عايزك تنادي على حد»
    return w.every((x) => LEADW.test(x)) || (/[،,.!؟?]\s*$/.test(lead) && w.length <= 12) || /(?:نادي|نادى|ندهي) (?:على|علي|ع) \S+(?: \S+)?\s*$/.test(lead) || (STATEW.test(k) && !/^(?:مش|ما|هو|هي)$/.test(k) && !/ى$/.test(verb));
  }
  /** «كريم مش سامع، نادي عليه» → [«كريم»] */
  function leadName(lead) { const w = bits(lead).filter((x) => !LEADW.test(flat(x).trim())), f = w.map((x) => flat(x).trim()), k = f.findIndex((x) => !STATEW.test(x)); return k === 0 && f.length > 1 && f.slice(1).every((x) => STATEW.test(x)) && (KINW.test(f[0]) || !/^ال|^\S$/.test(f[0])) ? [w[0]] : []; }
  /** said to somebody by name («نادي على ماما يا كريم»), or a story that goes on («… وقاله تعالى»): not hers */
  const notHers = (tail, names) => { const t = flat(tail).replace(/ (?:و)?(?:قولي|تقولي|قوليله|قوليلها) يا \S+/g, " "), m = / يا (?!(?:فريده|رب|سلام|ريت|حبيبتي|قلبي|قمر|ستي|بنتي|عسل|روحي|شاطره|جميله) )(\S+) /.exec(t); return (!!m && !names.some((x) => flat(x).trim().split(" ").includes(m[1]))) || / و?(?:قاله|قالها|قالهم|قالتله|قالتلها|راحله|راحلها) /.test(t); };
  // a child tries her with a bad word, or it is a brother of somebody in a story: not called through the house
  const NOCALL = /^(?:ال)?(?:حمار|حماره|غبي|غبيه|كلب|كلبه|حيوان|حيوانه|عبيط|عبيطه|اهبل|هبله|معفن|معفنه|خنزير|بقره|جاموسه|زباله|مجنون|مجنونه|تخين|تخينه|وسخ|وسخه|زفت|زفته|سخيف|سخيفه|رخم|رخمه|حقير|قليل|الادب|بيبي|كاكا|(?:اخو|ابو|ام|امه?|اخت|صاحب|صاحبت|بابا|مامت|جد|عم|خال|مرات|جوز|ولاد|عيال|بنات)(?:ه|ها|هم))$/;
  let callTo = [], callAt = -1e12, callN = -1, callSaid = "";
  /** the names after the verb: [«كريم», «عمو سمير»], [] none, null = this isn't a call («نادي الزمالك», «مش هنادي على حد») */
  function callNames(rest) {
    const w = rest.replace(/[«»"؟?!.،,:؛]/g, " ").trim().split(/\s+/).filter(Boolean); let prep = false; while (w.length && /^(?:لي|ليا|لنا|لينا|بق[ىيا]|يلا|كده|بصوت|عالي|اعلي|أعلى)$/.test(w[0])) w.shift();
    if (w.length && /^(?:على|علي|ع)$/.test(w[0])) { prep = true; w.shift(); } else if (w.length && /^ل(?:ماما|بابا|تيته|جدو|عمو|خالو|طنط)$/.test(flat(w[0]).trim())) { prep = true; w[0] = w[0].slice(1); } else if (w.length && /^عال\S/.test(w[0])) { prep = true; w[0] = w[0].slice(1); }
    if (prep && w.length > 1 && /^كل$/.test(w[0])) w.shift();   // «كل العيال»
    if (!w.length || /^(?:عليه|عليها|عليهم|عليا|علينا)$/.test(flat(w[0]).trim())) return [];
    const f0 = flat(w[0]).trim(); if (!prep && !KINW.test(f0) && (/^ال/.test(f0) || CEND.test(f0) || (w.length > 2 && !/^(?:ييجي|تيجي|يجي|ياكل|تاكل|يلعب|تلعب|هنا|بسرعه|حالا|يلا|بصوت|يا|عشان|علشان)$/.test(flat(w[1]).trim())))) return CEND.test(f0) ? [] : null;
    const a = []; let cur = []; const push = () => { if (cur.length) a.push(cur.join(" ")); cur = []; };
    for (const x of w) { const f = flat(x).trim(); if (cur.length && /^و\S{2}/.test(f) && !WAW.test(f)) { const y = flat(x.slice(1)).trim(); if (CEND.test(f) || CEND.test(y)) break; push(); cur.push(x.slice(1)); } else { if (CEND.test(f)) break; cur.push(x); } if (cur.length > 2) break; }
    push(); if (a.length && /^(?:حد|واحد|اي|البحر|النيل|الكورنيش|الطريق|الصوت|صوت)$/.test(flat(a[0]).trim().split(" ")[0])) return null; return a.slice(0, 3);
  }
  /** what she calls out for it, or "": the same words again (his first ones, then all of them) get the same call, another ask the next way to call */
  function callOut(text, when) {
    const now = +(when || new Date()), raw = String(text || ""), t = flat(raw), w = t.trim().split(" "); if (!w[0] || w.length > 26) return "";
    const more = now - callAt < 60000 && callTo.length && w.length <= 6 && w.every((x) => /^و?(?:يا|فريده|لا|لسه|تاني|تانيه|كمان|مره|مرتين|يلا|طب|طيب|بصوت|اعلي|عالي|جامد|بقي|ما|هو|هي|(?:ما?)?(?:جاش|جتش|جوش|ردش|ردتش|ردوش|سمعش|سمعتش|سمعوش)|مش|سامع|سامعه|سامعين|نادي|اندهي|عليه|عليها|عليهم|كده|اوي|قوي)$/.test(x)) && / (?:تاني|كمان|اعلي|(?:ما?)?(?:جاش|جتش|جوش|ردش|ردتش|ردوش|سمعش|سمعتش|سمعوش)|سامع|سامعه|سامعين|نادي|اندهي) /.test(t);
    let names = more ? callTo : null;
    if (!more) {
      const at = []; let m; CALLW.lastIndex = 0; while ((m = CALLW.exec(raw))) at.push([m.index + m[1].length, m.index + m[0].length]); if (!at.length) return "";
      const lead = raw.slice(0, at[0][0]), verb = raw.slice(at[0][0], at[0][1]), said = / (?:قولي|تقولي|تقعدي تقولي) يا (\S+)(?: |$)/.exec(t);
      if (STORY.test(flat(lead).replace(/ لو سمحت\S* /, " ").replace(/ (?:انتي|انت) اللي /, " ")) || OTHER.test(flat(lead)) || !(said || leads(lead, verb))) return "";
      for (let i = at.length - 1; i >= 0 && !(names && names.length); i--) { const l = new RegExp("^" + CALLP + "$").test(raw.slice(at[i][0], at[i][1])) ? [] : callNames(raw.slice(at[i][1], i + 1 < at.length ? at[i + 1][0] : undefined)); if (l === null) { if (!names) return ""; } else names = l; }   // («لا إنتي اللي بتنادي على كريم، نادي عليه»)
      if (!names.length && said && !/^(?:فريده|رب|سلام)$/.test(said[1])) names = [(raw.match(/يا\s+(\S+)/) || ["", said[1]])[1].replace(/[؟?!.،,]+$/, "")];
      if (!names.length) { const x = ANYCALL.exec(raw), l = x ? callNames("على " + x[1]) : null; if (l && l.length) names = l; }
      if (!names.length) names = leadName(lead);
      if (!names.length) { if (now - callAt < 180000 && callTo.length) names = callTo; else return ""; }   // «نادي عليه»: the one called last
      if (names.some((x) => flat(x).trim().split(" ").some((y) => NOCALL.test(y))) || notHers(raw.slice(at[at.length - 1][1]), names)) return "";
      if (/ (?:و)?(?:قوليله|قوليلها|قوليلهم) \S/.test(t)) { callTo = names; callAt = now; return ""; }   // a word to give with it: said her own way (whomLine)
    }
    if (!(callSaid && (t.startsWith(callSaid.trimEnd()) || callSaid.startsWith(t.trimEnd())) && now - callAt < 8000)) callN++;   // (his first words, then all of them: one call)
    callSaid = t; callTo = names; callAt = now;
    const one = (x) => { const f = flat(x).trim(); return "يا " + (CALLED[f] || (HIM[f] ? DEAR[sex(x)].replace(/^يا /, "") : x.replace(/^ال(?=[^\s]{3})/, ""))); }, l = names.map(one), many = l.length > 1 || names.some((x) => sex(x) === 2), you = many ? "عايزينكم" : "عايزينك", x = l[l.length - 1];
    if (l.length > 1) return l.join("! ") + "! " + ["يلا هنا، " + you + "!", l.join("! ") + "! " + you + " هنا بسرعة!"][callN % 2];
    return [x + "! " + x + "! يلا هنا، " + you + "!", x + "! " + x + "! " + x + "! كلنا " + (many ? "مستنيينكم!" : "مستنيينك!"), x + "! " + x + "! " + (many ? "سيبوا كل حاجة وتعالوا هنا!" : you + " هنا بسرعة!")][callN % 3];
  }
  // ---- told to be quiet (Dec 23, 22:24: «لو سمحتي ما تعمليش صوت عشان بسجل», and she said aloud that she won't make a sound; then «اعملي أي صوت» four times and four times
  //      no). Said to her: the television's sound, a child's, her loudness («وطي صوتك»), «شغلي الكاميرات من غير صوت» are other rules'
  // The whole sentence must be the order: words to her around it («بس بقى يا فريدة …»), and at most why («عشان بسجل», «البيبي نايم»). «اسكتي مش هتصدقي اللي حصل», «اسكتي ده أنا حصلي موقف»,
  // «اسكتي خليني أتكلم», «من غير كلام كتير الجو عامل إيه» want an answer
  const HFILL = "(?:و?(?:يا|فريده|حبيبتي|حبيبي|قلبي|روحي|قمر|عسل|ستي|بنتي|بقي|بقا|كده|يلا|دلوقتي|دلوقت|شويه|شويتين|سنه|خالص|نهائي|لو|سمحتي|سمحت|ممكن|بس|خلاص|من|فضلك|معلش|طيب|طب|انتي|انت|كمان|تاني|حالا|اوف|اف|يوه|ايه|ده|دي|الدوشه|الازعاج|الزن|الرغي|ماشي|اوكي|لحظه|دقيقه|ثانيه|ثواني|دقايق|بليز|ارجوكي|ها|لا|لاء|اه|عايزك|عايزاكي|عاوزك|عاوزاكي|لازم|معايا|معانا|عليا|علينا|ليا|طول|مره|الاول|واحده|فاهمه|سامعه|شاطره|كفايه))";
  const HUSHW = "(?:[هح]?تسكتي|اسكتي|اسكوتي|سكتي|سكوت|هدوء|اخرسي|(?:اقفلي|قفلي) (?:بقك|بوقك)|(?:بطلي|كفايه|بلاش|مش عا[ويئ]?ز\\S*) (?:اي |ولا )?(?:كلام|رغي|دوشه|صوت|اصوات|زن|حس|نفس)|(?:ما ?|م)?ت(?:عمل|طلع)\\S*ش (?:اي |ولا |ايها )?(?:صوت|اصوات|حس|كلام|نفس|دوشه)|(?:ما ?|م)?تت?كلميش|(?:ما ?|م)?تنطقيش|مش عا[ويئ]?ز\\S* (?:تت?كلمي|(?:اسمع|نسمع) (?:اي |ولا )?(?:صوت|صوتك|حس|كلام|نفس|دوشه))|من غير (?:اي |ولا )?(?:صوت|كلام|كلمه|نفس)|ولا (?:صوت|كلمه|حس|همسه|نفس)|(?:خليكي|اقعدي|افضلي|فضلي|تقعدي|تفضلي) (?:ساكته|هاديه)|(?:الزمي |عايز\\S* )?السكوت)";
  const BUSYW = "(?:نايم\\S*|نام|نامت|ناموا|هينام\\S*|هتنام|هنام|ننام|انام|بنام|تنام|ينام\\S*|مصدع\\S*|صداع|صدعت\\S*|دماغي|راسي|زهقت\\S*|بصلي|بنصلي|بيصلي|بتصلي|هصلي|اصلي|الصلاه|الاذان|القران|بذاكر|بيذاكر|بتذاكر|اذاكر|بسجل|بنسجل|هسجل|هنسجل|بيسجل\\S*|بصور|بنصور|هصور|هنصور|تسجيل|التسجيل|فيديو|الفيديو|بتكلم|بنتكلم|بكلم|بيتكلم|بتتكلم|مكالمه|المكالمه|التليفون|الموبايل|اجتماع|الاجتماع|ميتنج|مشغول\\S*|اركز|بركز|مركز\\S*|بشتغل|اشتغل|الفيلم|الماتش|المسلسل|الدرس|الحصه|المدرس\\S*|ضيوف|الضيوف)";
  const HUSH = new RegExp("^ (?:(?:(?!(?:لما|لو|كل|لحد|كان|كنت|كانت|قال|قالت|قالي|قالتلي) )\\S+ ){0,3}" + BUSYW + " )?(?:" + HFILL + " )*" + HUSHW + " (?:(?:" + HFILL + "|" + HUSHW + ") )*(?:(?:لحد|لغايه|لغايت|غير|الا|احسن|اصل|(?:عشان|علشان)(?! (?:\\S+ )?(?:اقول|احكي|اسال|اوري|تسمعي|اسمعك))) (?:\\S+ ){1,9}|(?:\\S+ ){0,3}" + BUSYW + " (?:\\S+ ){0,3})?$");
  const SHHH = /^(?:ا*ش{2,}|هش+|هس+|سس+)$/, ALSO = / (?:ليه|فين|كام|امتي|ازاي|مين|[وف]?(?:(?:شغل|افتح|هات|اعرض|ابعت|صور|قول|احك|غن|كمل|اكتب|شوف|جاوب|احسب|ترجم|دور)ي\S*|وريني|ورينا|حطي|سمعيني|سمعينا|نادي|ناديلي)) /;
  /** `game`: one is on: a child who whispers «ششش» from her hiding place isn't telling her anything */
  const quiet = (text, game) => { const t = flat(text), w = t.trim().split(" "); if (!w[0] || w.length > 15) return false; return (HUSH.test(t) && !ALSO.test(t)) || (!game && w.some((x) => SHHH.test(x)) && w.every((x) => SHHH.test(x) || /^(?:بس|يا|فريده)$/.test(x))); };
  // … and to be heard again: «اعملي أي صوت», «فين صوتك», «عايز أسمع صوتك»: one merry line that is nothing but her voice
  const REST = "(?: (?:يا|فريده|بقي|كده|يلا|دلوقتي|تاني|كمان|كان|بس|طيب|طب|لو|سمحتي|ممكن|ها|حلو|خلاص|عادي))*", MYVOICE = new RegExp("^" + REST + " (?:(?:اعملي|اعمليلي|اعمليلنا|تعملي|طلعي|طلعيلي|سمعيني|سمعينا|تسمعيني|تسمعينا)(?: لي| لنا)?(?: اي| ايها)? (?:صوت|صوتك)|فين صوتك|صوتك (?:راح )?فين|رجعي صوتك|شغلي صوتك|افتحي صوتك|(?:عا[ويئ]?ز(?:ه|ين)?|نفسي) (?:اسمع|نسمع) صوتك)" + REST + " $");
  const TALKUP = new RegExp("^" + REST + " (?:اتكلمي|اتكلم|انطقي|ردي|ردي عليا|ردي علينا)" + REST + "(?: (?:معايا|معانا|بصوتك|بصوت))?" + REST + " $");
  const HEARD = ["أهو صوتي! مياو، مياو!", "لالالا! أهو صوتي شغّال!", "أهو! هاو هاو! كاك كاك!"]; let heardI = -1, heardAt = -1e12;
  /** «اعملي أي صوت» → what she says for it, "" for anything else (the same words again, his first ones then all of them: the same line) */
  const voice = (text, when) => { if (!MYVOICE.test(flat(text))) return ""; const now = +(when || new Date()); if (now - heardAt > 8000) heardI++; heardAt = now; return HEARD[heardI % HEARD.length]; };
  /** she is silent and her voice is asked for */
  const aloud = (text) => { const t = flat(text); return MYVOICE.test(t) || TALKUP.test(t); };

  /** «نادي على كريم وقوليله الأكل جاهز»: the call, then his words to him her own way */
  function whomLine(t) {
    const m = t.match(/ (?:و)?(?:قوليله|قوليلها|قوليلهم) (.+)$/); if (!m || !callTo.length || !ORDER.test(t)) return ""; const x = callTo[callTo.length - 1], f = flat(x).trim(), n = "يا " + (CALLED[f] || (HIM[f] ? DEAR[sex(x)].replace(/^يا /, "") : x.replace(/^ال(?=[^\s]{3})/, "")));
    return "نادي دلوقتي بصوتك إنتي، زي ما بننادي على حد في الأوضة التانية: ابدئي ردّك بـ«" + n + "! " + n + "!» وقوليله على طول الكلام اللي طلبوه، في جملة، من غير «حاضر» ومن غير أدوات.";
  }

  // ---- a short line that leans on the one before it («والعشا؟» after «المغرب إمتى», «وبعد بكرة؟» after the weather, «والعيد؟» after Ramadan): asked as the
  //      whole question it means. Left to her she worked the prayer out herself and was wrong (Dec 23)
  let prev = { k: "", at: 0, key: "" };
  function lean(t, w, now) {
    if (!prev.k || Math.abs(now - prev.at) > 90000 || w.length > 6) return "";
    const bare = w.map((x) => x.replace(/^و(?=ال|لل|رمضان|عيد|بكره|بعد|يوم)/, ""));
    if (prev.k === "prayer" && !/ (?:عندنا|عندي|هنزل|هننزل|هخرج|نازل|نازله|كان|كانت|زحمه|معزومين|هنروح|هروح|محشي|مع) /.test(t)) {
      const p = PRAY.find((x) => bare.some((y) => x[2].test(y))); if (p && !/ (?:ايه|اكل|ناكل|ناكله|جاهز|جاهزه|عملتي) /.test(t)) return " " + flat(p[1]).trim() + " اذان الساعه كام" + (/ بكره /.test(t) ? " بكره " : " ");
      if (prev.key && / (?:فاضل|باقي) /.test(t)) return " فاضل كام علي اذان " + prev.key + " ";
    }
    if (prev.k === "weather" && bare.every((x) => /^(?:و|طب|طيب|يا|فريده|ايه|عامل|عامله|هيبقي|هتبقي|هيكون|هتكون|الجو|جو|يوم|بكره|بعد|ده|هي|هو|اخباره|كام|درجه|بالليل|الصبح|حر|برد|هتمطر|هيمطر|مطر|في|شكله|السبت|الحد|الاحد|الاتنين|الاثنين|التلات|الثلاثاء|الاربع|الاربعاء|الخميس|الجمعه)$/.test(x))) {
      const d = / بعد بكره /.test(" " + bare.join(" ") + " ") ? "بعد بكره" : bare.includes("بكره") ? "بكره" : (DAY.map((x) => flat(x).trim()).find((x) => bare.includes(x)) || ""); if (d) { prev.key = d; return " الجو " + d + " عامل ايه "; }
      if (prev.key && / (?:هتمطر|هيمطر|مطر|برد|حر) /.test(t) && w.length <= 3) return " الجو " + prev.key + " عامل ايه ";
    }
    if (prev.k === "feast" && !/ (?:ميلاد|ميلادي|ميلادك|الحب|الام|الزواج|جوازنا|كان|كانت|عندنا|هنروح|هروح|حلو|زحمه) | كل (?:سنه|عيد|عام) /.test(t)) { const m = (" " + bare.join(" ") + " ").match(new RegExp(" (" + F + ") ")); if (m && w.length <= 4) return " فاضل كام يوم علي " + m[1] + " "; }
    return "";
  }
  const KINDS = [["prayer", prayer], ["weather", weather], ["feast", feast]];
  function known(t, now) { for (const [k, f] of KINDS) { const s = f(t, now); if (s) { const p = k === "prayer" && PRAY.find((x) => t.split(" ").some((y) => y && x[2].test(y))); prev = { k, at: +now, key: p ? flat(p[1]).trim() : k === "weather" ? (/ بعد بكره /.test(t) ? "بعد بكره" : / بكره /.test(t) ? "بكره" : prev.k === "weather" ? prev.key : "") : "" }; return s; } } return ""; }
  /** «والمغرب إمتى», «وعيد الفطر بعد كام يوم»: the same without the «و» the line begins with */
  const LINKS = /^((?: (?:يا|فريده|طب|طيب|يعني))*) و(?=(?:ال(?!له |د |دي |دك |ده |دتي |دته |داي )\S|لل|رمضان |عيد |بكره |بعد |فاضل|راس |مين |امتي |كام |الساعه ))/;
  function of(text, when) {
    let t = flat(text).replace(LINKS, "$1 "); const now = when || new Date(); if (theirs && Math.abs(now - them) < 60000 && /^ (?:هو |هي |طب |طيب |و|يعني )*(?:بت|بي)عمل ايه (?:دلوقتي |هناك )*$/.test(t)) t = " " + theirs + " " + t.trim() + " ";   // «ماما فين», then «بتعمل إيه»: left to her, mum was «eating koshari» (Dec 23)
    const w = t.trim().split(" "); if (!w[0]) return "";
    // his words come twice (the first ones, then all of them): the second look at a riddle's state starts where the first one did
    if (snap.rid && Math.abs(now - snap.at) < 8000 && t.startsWith(snap.t.trimEnd())) { Object.assign(rid, snap.rid); R.back(snap.m); } else snap = { t, at: +now, rid: Object.assign({}, rid), m: R.mark() }; yesTo = null;
    let s = ""; RAW = String(text).replace(/^(?:يا\s+)?فريد[ةه][،,]?\s*/, "").replace(/\s+(?:يا\s+)?فريد[ةه][؟?.!]*$/, "");
    const day = prev.k === "weather" && (prev.key && w.length <= 3 && / (?:هتمطر|هيمطر|مطر) /.test(t) && !/ (?:دلوقتي|النهارده|بكره) /.test(t) || w.length <= 4 && / بكره /.test(t) && !/ (?:يوم|تاريخ|كام|امتي) /.test(t)) ? lean(t, w, now) : "";   // («طب وبكرة إيه» after the weather is the weather, not the date)
    try { s = (day && known(day, now)) || time(t, now) || month(t, now) || date(t, now) || known(t, now); if (!s) { const l = lean(t, w, now); if (l) s = known(l, now); } if (!s) s = guess(t, w, now) || counting(t, w) || sums(w) || fact(t, w) || whom(t, w); if (!s && prev.k === "cry" && Math.abs(now - prev.at) < 90000 && w.length <= 4) { s = criesToo(t); if (s) prev.at = +now; }
      if (!s) { const d = DO.find((x) => x[0](t, w, now)); if (d) { s = d[1](t, now); if (s && cry(t)) { prev = { k: "cry", at: +now, key: "" }; theirs = ""; } } }
      if (!s) s = wrong(t, w, now);
      const th = t.match(/ (ماما|بابا|تيته|جدو|اخويا|اختي|عمو|خالو|خالتو|طنط) /); if (th && / فين /.test(t)) { them = +now; theirs = th[1]; } if (named(t)) lastWho = named(t); if (AWAY.test(t) && w.length <= 7) { gone = +now; goneWho = lastWho; }
    } catch (e) { s = ""; }
    return s ? "(" + s + ")" : "";
  }
  W.FaridaSure = { callOut, quiet, voice, aloud, play: (t, w) => wantsPlay(t, w || t.trim().split(" ")), joke: () => joke(new Date()), riddle: () => riddle(new Date()), asking: () => rid.on && Date.now() - rid.at < 60000, cry, house, item, loud, bed, naps, told: (x) => { const t = flat(x); return TOLD.some((y) => y.test(t)); }, gripe, of, num, days, clock, left, reset: () => { if (R.forget) R.forget(); turn = lively = rid.i = -1; rid.on = false; rid.at = rid.tries = rid.done = 0; snap = { t: "", at: -1e12, rid: null, m: null }; at = livelyAt = them = 0; theirs = ""; gone = -1e12; goneWho = lastWho = toldTo = ""; toldAt = -1e12; prev = { k: "", at: 0, key: "" }; callTo = []; callAt = -1e12; callN = -1; callSaid = ""; } };

  // ---- and in the line she starts a talk with («دلوقتي: …»): the weather and all of today's prayers (her instructions say they are there)
  const ar = (n) => String(n).replace(/\d/g, (x) => "٠١٢٣٤٥٦٧٨٩"[x]), hm = (d) => ar((d.getHours() % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0"));
  try {
    const P = W.FaridaPlug; if (P && P.context) {
      P.context("weather", () => { const x = wx(), now = new Date(); if (!x) return ""; const d = (x.days || []).find((y) => y.d === iso(plus(now, 1))); return (fresh(x, now) ? "الجو " + ar(x.now.t) + " درجة و" + (SKY[x.now.kind] || "هادي") : "") + (d && d.hi != null ? (fresh(x, now) ? " و" : "الجو ") + "بكرة من " + ar(d.lo) + " لـ " + ar(d.hi) + (d.pop >= 20 ? " واحتمال المطر " + ar(d.pop) + "٪" : " ومفيش مطر") : ""); }, 15);
      P.context("prayers", () => { const t = W.Prayer && W.Prayer.times && W.Prayer.times(new Date()); return t ? "صلوات النهارده: " + PRAY.filter((x) => x[0] !== "sunrise" && t[x[0]]).map((x) => x[1] + " " + hm(t[x[0]])).join(" و") : ""; }, 31);
    }
  } catch (e) {}
})(typeof window === "undefined" ? globalThis : window);
