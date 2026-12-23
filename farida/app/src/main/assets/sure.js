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
  const DATE = /^(?:النهارده|النهاردا|انهارده|بكره|بكرا|يوم|ايه|كام|في|الشهر|الايام|تاريخ|التاريخ|هجري|الهجري|بالهجري|ميلادي)$/;
  function date(t, now) {
    const w = rest(t); if (!all(w, DATE) || !/ (?:ايه|كام|تاريخ|التاريخ) /.test(t) || !/ (?:النهارده|النهاردا|انهارده|بكره|بكرا|الشهر|تاريخ|التاريخ) /.test(t)) return "";
    const tom = / بكر[ها] /.test(t), d = plus(now, tom ? 1 : 0), k = tom ? "بكرة " : "النهارده ";
    if (/ (?:ال|بال)?هجري /.test(t)) { const h = W.Prayer && W.Prayer.hijri && W.Prayer.hijri(d), m = h && /^\S+ (.+) \S+$/.exec(h.text || ""); return m ? k + (h.d === 1 ? "أول" : num(h.d)) + " " + m[1] + ". قوليهاله كده بالظبط." : ""; }
    return k + DAY[d.getDay()] + " " + dayOf(d) + ". قوليهاله كده بالظبط.";
  }

  // ---- the prayers, to the minute (prayer.js works them out on the tablet): only when that is all he asks («العشا ايه النهارده؟» is supper)
  const PRAY = [["fajr", "الفجر", /^(?:ال|لل|عال)?فجر$/], ["sunrise", "الشروق", /^(?:ال|لل)?شروق$/], ["dhuhr", "الضهر", /^(?:ال|لل|عال)?[ضظ]هر$/], ["asr", "العصر", /^(?:ال|لل|عال)?عصر$/], ["maghrib", "المغرب", /^(?:ال|لل|عال)?مغرب$/], ["isha", "العشا", /^(?:ال|لل|عال)?عشاء?$/]];
  const PWORD = /^(?:اذان|الاذان|صلاه|الصلاه|للصلاه|ميعاد|مواعيد|اذن|اذنت|بياذن|هياذن|ياذن|بتاذن|هتاذن|امتي|الساعه|كام|فاضل|باقي|قد|ايه|علي|لسه|النهارده|بكره|الجايه|وقت|ولا|ولسه|ده)$/;
  function prayer(t, now) {
    const w = rest(t), P = W.Prayer; if (!P || !P.times || !w.length) return "";
    const k = PRAY.find((x) => w.some((y) => x[2].test(y))), sal = / (?:ل|ال|لل)?(?:صلاه|اذان) /.test(t), any = / (?:الصلاه|صلاه|اذان|الاذان) /.test(t);
    if (!w.every((x) => PWORD.test(x) || (k && k[2].test(x)))) return "";
    if (!/ (?:امتي|كام|فاضل|باقي|اذن|اذنت|بياذن|هياذن|ياذن|بتاذن|هتاذن|مواعيد) /.test(t) || (k && k[0] === "isha" && !sal && !/اذن/.test(t)) || (!k && !any)) return "";
    const tom = / بكره /.test(t), at = (i, x) => (P.times(plus(now, i)) || {})[x], five = PRAY.filter((x) => x[0] !== "sunrise");
    if (!k && / مواعيد /.test(t)) { const l = five.map((x) => { const d = at(tom ? 1 : 0, x[0]); return d ? x[1] + " " + clock(d) : ""; }).filter(Boolean); return l.length ? (tom ? "بكرة: " : "النهارده: ") + l.join("، ") + ". قوليهاله كده بالظبط." : ""; }
    let name, d;
    if (k) { name = k[1]; d = at(tom ? 1 : 0, k[0]); if (!d) return ""; }
    else { const n = five.map((x) => [x[1], at(0, x[0])]).concat(five.map((x) => [x[1], at(1, x[0])])).find((x) => x[1] && x[1] > now); if (!n) return ""; name = "الصلاة الجاية " + n[0]; d = n[1]; }
    let ms = d - now, day = tom || d.getDate() !== now.getDate() ? "بكرة " : "", s;
    if (ms <= 0 && -ms < 3 * 60000) return name + " بيأذّن دلوقتي. قوليهاله كده.";
    if (ms <= 0 && -ms > 3 * 3600000) { d = at(1, k[0]) || d; ms = d - now; day = "بكرة "; }
    if (ms <= 0) s = name + " أذّن " + clock(d) + "، من " + left(-ms) + ".";
    else s = name + " " + day + clock(d) + (tom ? "" : "، يعني بعد " + left(ms)) + "." + (/المغرب/.test(name) && P.hijri && P.hijri(d).m === 9 ? " وده ميعاد الفطار." : "");
    return s + " قوليهاله كده بالظبط.";
  }

  // ---- the weather (the NAS's, the same her weather screen shows): now, the day he asks about, the rain
  const SKY = { clear: "صافي", clearnight: "صافي", partly: "شوية سحاب", partlynight: "شوية سحاب", cloudy: "غيوم", fog: "شبورة", rain: "مطر", storm: "مطر ورعد", snow: "تلج" };
  const wx = () => { const x = W.FaridaUI && W.FaridaUI.weather; return x && x.now && x.now.t != null ? x : null; };
  const fresh = (x, now) => { const a = Date.parse(x.now.time || ""); return !isFinite(a) || Math.abs(now - a) < 3 * 3600000; }, iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const WASK = [/ (?:ال|لل)?(?:جو|طقس) (?:\S+ ){0,3}(?:ايه|عامل|عامله|ازاي|ازيه|اخباره|ولا|كام|هيبقي|هيكون) /, / (?:اخبار|شكل) (?:ال)?(?:جو|طقس) /, / (?:درجه )?(?:ال)?حراره (?:\S+ ){0,2}(?:كام|ايه|قد ايه) /, / (?:هتمطر|بتمطر|هيمطر|بيمطر|الدنيا مطر|في مطر|فيه مطر|هينزل مطر|المطر هينزل) /, / (?:البس|نلبس|تلبس|يلبسوا) (?:\S+ ){0,3}(?:ايه|تقيل|خفيف|جاكيت) /, / (?:برد|حر) (?:بره )?(?:ولا|والا) (?:لا|حر|برد|ايه) /];
  function weather(t, now) {
    if (!WASK.some((x) => x.test(t)) || / (?:وريني|ورينا|شاشه|افتحي|هاتي|ارسمي|ارسميلي|ياسمينا|عيان|سخن|سخنه|تكييف|التكييف) /.test(t)) return "";
    const x = wx(); if (!x) return W.FaridaUI ? "الجو مش واصلك دلوقتي. قوليهاله بصراحة في جملة، وماتقوليش أرقام." : "";
    let i = / بعد بكره /.test(t) ? 2 : / بكره /.test(t) ? 1 : 0; const wd = DAY.findIndex((d) => t.indexOf(" " + flat(d).trim() + " ") >= 0 || t.indexOf(" يوم " + flat(d).trim().replace(/^ال/, "") + " ") >= 0);
    if (!i && wd >= 0) i = (wd - now.getDay() + 7) % 7;
    const of_ = (j) => (x.days || []).find((d) => d.d === iso(plus(now, j))), rain = (d) => d.pop >= 20 ? "، واحتمال المطر " + num(d.pop) + " في المية" : "، ومفيش مطر", span = (d) => "من " + num(d.lo) + " ل" + degs(d.hi);
    if (i) { const d = of_(i); return d && d.hi != null ? (i === 1 ? "بكرة" : "يوم " + DAY[plus(now, i).getDay()]) + " " + span(d) + "، " + (SKY[d.kind] || "") + rain(d) + ". قوليهاله ببساطة." : "الجو في اليوم ده مش عندك. قوليهاله بصراحة، وماتقوليش أرقام."; }
    const j = now.getHours() >= 18 ? 1 : 0, d = of_(j), a = [];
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
  const NOFEAST = / (?:اللي فات|فات|كان|كانت|فكريني|فكرني|ركعه|ركعات|صلاه|اغنيه|غنيلي|غني|نلعب|العب|هنروح|هنعمل|هتلبس|هلبس|البس|كحك|فانوس|هديه) /;
  function feast(t, now) {
    const f = FEASTS.find((x) => x[0].test(t)); if (!f || NOFEAST.test(t) || !WHEN.some((x) => x.test(t)) || !W.Prayer || !W.Prayer.hijri) return "";
    if (f[3]) { const x = f[3](W.Prayer.hijri(plus(now, 0))); if (x) return x + ". قوليهاله ببساطة زي ما هي."; }
    for (let i = 0; i <= 385; i++) {
      const d = plus(now, i), hit = f[2](W.Prayer.hijri(d), d); if (!hit) continue; const name = f[1] || hit;
      return (i === 0 ? name + " النهارده." : i === 1 ? name + " بكرة." : "فاضل على " + name + " " + days(i) + "، يعني يوم " + DAY[d.getDay()] + " " + dayOf(d) + ".") + " قوليهاله ببساطة زي ما هي.";
    }
    return "";
  }

  // ---- the asks that kept going wrong: one line of what to do now
  const GAMES = ["«حجرة ورقة مقص»", "«إكس أو»", "«أنا رافع كام صباع»"]; let turn = -1, at = 0;   // another game each time (the same ask, sent again as his words grow, keeps its game)
  const PLAY = [/ (?:نلعب|تلعبي|العبي|نلاعب|تلاعبيني|لاعبيني|تلاعبينا) /, / (?:العب|لعبه) (?:\S+ )*(?:معاكي|معايا|معانا|سوا) /, / (?:عايز|عايزه|عاوز|عاوزه|عيز|عيزه|عايزين|نفسي|زهقان|زهقانه|زهقت|ممكن|يلا|تعالي|هاتي|اختاري|عندك|نعمل|اعملي|اعمليلي|قوليلي) (?:\S+ ){0,2}(?:العب|لعبه|العاب) /];
  const NAMED = / (?:اكس|حجره|ورقه|مقص|استغمايه|صباع|صوابع|نرسم|رسم|ارسمي|ارسم|كوره|شطرنج|موبايل|الموبايل|ببجي|فيفا|بلايستيشن|تلفزيون|التلفزيون|بلاش|كفايه|خلاص|مش|بطلي|وقفي|لعبت|لعبنا|بعيد|بره|لوحدك|لوحدكم|بهدوء|روح|روحي|سيبني|سيبيني|اوضتك|اوضتي|ماما|بابا|بحب|بيحب|بتحب|خلصت|جديده|اشتريت|اشتري|جبتلي|هاتلي|المطبخ|عروسه|عربيه|بعد|لما|بكره|امبارح) | مع (?!بعض)/;
  // somebody says a name: «دي أختي ليلى»، «ده ابني اسمه كريم»، «اسمي نور»: the name is one word and nothing but a greeting comes after it
  const REL = "(?:اختي|اخويا|اخوي|صاحبي|صاحبتي|ابني|بنتي|مراتي|جوزي|امي|ابويا|عمي|خالي|خالتي|عمتي|جدي|جدتي|جاري|جارنا|جارتنا|زميلي|زميلتي|(?:ابن|بنت) (?:اختي|اخويا|عمي|عمتي|خالي|خالتي|جارنا))";
  const NOTNAME = "(?!(?:ال(?!سيد )\\S+|بت\\S+|بي\\S+|هي\\S+|هت\\S+|مش|في|علي|عند|من|مع|و\\S*|يا|حلو|حلوه|جه|جت|هنا|اهو|اهي|برضه|برضو|كمان|بس|اوي|قوي|جدا|صغير|صغيره|كبير|كبيره|جديد|جديده|زعلان|زعلانه|تعبان|تعبانه|نايم|نايمه|عيان|عيانه|جعان|جعانه|مسافر|مسافره|مكتوب|غلط|صعب|ايه|كام|عارف|عارفه|فاكره|اللي|لسه|راح|راحت|قال|قالت|عمل|عملت|حبيبي|حبيبتي|دكتور|دكتوره|مهندس|مهندسه|مدرس|مدرسه) )", GREET = "(?:(?:يا فريده|سلمي\\S*|قولي\\S*|رحبي\\S*|عرفي\\S*|سجلي\\S*|احفظي\\S*|اهو|اهي|معانا|معايا|جنبي|وده|ودي|و\\S+) )?";
  const MEET = [new RegExp(" (?:دي|ده|دول) " + REL + " (?:اسم(?:ه|ها) )?" + NOTNAME + "\\S+ (?:" + GREET + "$|(?:يا فريده|سلمي|قولي|رحبي|اسمه|اسمها|وده|ودي) )"), new RegExp(" اسم(?:ه|ها) " + NOTNAME + "\\S+ (?:سلمي|قولي|رحبي|احفظي|سجلي)"), new RegExp("^(?: (?:يا|فريده|انا|طب|بصي|بس))* اسمي " + NOTNAME + "\\S+ ")];
  // turning off or restarting what the whole house hangs on: the one thing that needs his «أيوه» first
  const OFF = / (?:اقفلي|اقفل|اقفليلي|قفلي|طفي|اطفي|طفيلي|افصلي|افصل|وقفي|اقطعي|رستري|رستارت|ريستارت|رستر) /, BIG = / (?:ال|لل|عال)?(?:راوتر|روتر|راوتير|سيرفر|nas|ناس) /, NET = / (?:ال|لل)?(?:نت|انترنت|واي فاي|وايفاي) /, ONE = / (?:عن|علي|من|بتاع|بتاعت|موبايل|تابلت|لابتوب|تلفون|جهاز|شاشه|تلفزيون|التلفزيون|لعبه) /;
  const DO = [
    [(t) => OFF.test(t) && (BIG.test(t) || (NET.test(t) && !ONE.test(t)) || (/ر[يس]?ستارت|رستر/.test(t) && / (?:ال|لل)?كاميرات /.test(t))), () => "ده بيأثر على البيت كله: اسأليه «متأكد؟» بس دلوقتي وماتبعتيش حاجة، ولما يقول أيوه ابعتيه للبيت."],
    [(t, w) => w.length <= 9 && PLAY.some((x) => x.test(t)) && !NAMED.test(t), (t, now) => { if (Math.abs(now - at) > 8000) turn++; at = +now; return "ابدئي معاه " + GAMES[turn % GAMES.length] + " دلوقتي على طول، من غير ما تسأليه."; }],
    [(t) => / (?:فكريني|فكرني|فكرينا|تفكريني) (?!كنا|كنت|قلنا|قلت|احنا|هو|هي|مين|ايه|اسم|باسم)/.test(t) || / (?:صحيني|تصحيني) /.test(t) || / صحينا (?:\S+ )*بكره /.test(t) || / (?:اظبطي|ظبطي|اضبطي|حطي|اعملي) (?:لي |ليا )?(?:ال)?منبه /.test(t), () => "مابتعرفيش تفكّري حد بميعاد ولا تصحّيه. قوليهاله بصراحة في جملة صغيرة، وإن منبه الموبايل يقدر، وماتوعديش بحاجة."],
    [(t) => (/ (?:ابعتي|ابعت|ابعتيله|ابعتيلها|ابعتيلي) (?:له |لها )?(?:رساله|واتس|واتساب|مسج) /.test(t) || / (?:اتصلي|رني|كلميلي|اتصليلي) |^ (?:يا )?فريده اتصل /.test(t)) && !/ [لب]?ياسمينا /.test(t), () => "مابتعرفيش تبعتي رسايل لحد ولا تتصلي بحد. قوليهاله بصراحة في جملة صغيرة."],
    [(t) => (/ (?:غنيلي|غنيلنا|غنيلها|غنيله|تغنيلي|تغنيلنا|تغني) /.test(t) || /^ (?:(?:يا )?فريده )?(?:يلا |طب |طيب |ممكن )*غني (?!ولا|اوي|جدا|قوي)| (?:يلا|طب|طيب|ممكن) غني | غني (?:لي|ليا|معايا|لنا|حاجه|اغنيه) /.test(t)) && !/ (?:شغلي|شغل|يوتيوب|هو|هي|راجل) /.test(t), (t) => / (?:نوم|النوم|انام|تنام|ينام|هنام|نام) /.test(t) ? "غنّي بصوتك إنتي دلوقتي سطرين هاديين من «نام نام وأدبحلك جوزين حمام»، من غير ما تسألي." : "غنّي بصوتك إنتي دلوقتي سطرين صغيرين من عندك، من غير ما تسألي."],
    [(t) => MEET.some((x) => x.test(t)), () => "حد بيقولك اسمه: سجّليه عندك بالأداة دلوقتي، وبعدين رحّبي بيه في كلمة."],
    [(t) => / (?:افتكري|افتكريلي|احفظي|خليكي فاكره) (?:ان|اني|انه|انها|اننا|كويس|دي|ده)/.test(t), () => "احفظي ده عندك بالأداة دلوقتي، وبعدين قوليله إنك فاكراه."],
    [(t) => / انسي (?!انك|اني|الموضوع|موضوعه|خالص|بقي|بقا|يا|خلاص|ده $|اللي فات)\S/.test(t), () => "امسحي ده من اللي فاكراه بالأداة دلوقتي، وبعدين قوليله إنك نسيتيه."],
    [(t) => / (?:فيلم|مسلسل|افلام) (?:\S+ )?(?:كوميدي|اكشن|رعب|رومانسي|عربي|اجنبي|حلو|جديد|قديم|هندي|مصري) /.test(t) && / (?:عايز|عايزه|عايزين|نفسي|نفسنا|شغلي|شغل|شغليلنا|شغليلي|هاتي|هات|نتفرج|اتفرج) /.test(t), () => "ده مش كرتون، ده طلب للبيت: ابعتيه زي ما هو دلوقتي، والبيت هو اللي هيختار. ماتسأليش."],
    [(t) => / (?:عندي كام سنه|عمري كام|عمري قد ايه|سني كام) /.test(t) && !(W.Mind && W.Mind.note && /سن[ةه]|مواليد|ميلاد/.test(W.Mind.note())), () => "ماتعرفيش عنده كام سنة: ماتخمّنيش رقم. قوليهاله بهزار في جملة صغيرة."],
  ];

  function of(text, when) {
    const t = flat(text), w = t.trim().split(" "), now = when || new Date(); if (!w[0]) return "";
    let s = "";
    try { s = time(t, now) || date(t, now) || prayer(t, now) || weather(t, now) || feast(t, now); if (!s) { const d = DO.find((x) => x[0](t, w)); if (d) s = d[1](t, now); } } catch (e) { s = ""; }
    return s ? "(" + s + ")" : "";
  }
  W.FaridaSure = { of, num, days, clock, left, reset: () => { turn = -1; at = 0; } };

  // ---- and in the line she starts a talk with («دلوقتي: …»): the weather and all of today's prayers (her instructions say they are there)
  const ar = (n) => String(n).replace(/\d/g, (x) => "٠١٢٣٤٥٦٧٨٩"[x]), hm = (d) => ar((d.getHours() % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0"));
  try {
    const P = W.FaridaPlug; if (P && P.context) {
      P.context("weather", () => { const x = wx(), now = new Date(); if (!x) return ""; const d = (x.days || []).find((y) => y.d === iso(plus(now, 1))); return (fresh(x, now) ? "الجو " + ar(x.now.t) + " درجة و" + (SKY[x.now.kind] || "هادي") : "") + (d && d.hi != null ? (fresh(x, now) ? " و" : "الجو ") + "بكرة من " + ar(d.lo) + " لـ " + ar(d.hi) + (d.pop >= 20 ? " واحتمال المطر " + ar(d.pop) + "٪" : " ومفيش مطر") : ""); }, 15);
      P.context("prayers", () => { const t = W.Prayer && W.Prayer.times && W.Prayer.times(new Date()); return t ? "صلوات النهارده: " + PRAY.filter((x) => x[0] !== "sunrise" && t[x[0]]).map((x) => x[1] + " " + hm(t[x[0]])).join(" و") : ""; }, 31);
    }
  } catch (e) {}
})(typeof window === "undefined" ? globalThis : window);
