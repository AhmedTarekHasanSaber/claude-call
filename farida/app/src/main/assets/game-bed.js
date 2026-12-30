// game-bed.js (build 116, Dec 26): a story to sleep on. «احكيلي حدوتة قبل النوم», «نيميني», «مش عارفة أنام» (a child): one short quiet tale, a breath before it and «تصبحي على خير» after it; nothing is
// asked, nothing moves, her eyes grow heavy with it and are shut at its end. One more if they ask for it, then no more. It is no game: nothing is on her eyes, no round, no star.
// The tales are written here: one that was told comes back only after all the others (localStorage "bedTold", numbers only).
(function () {
  "use strict"; const W = window, X = W.FaridaGames, K = X && X.kit; if (!K) return;
  const now = () => (X.now ? X.now() : Date.now());
  const T = [
    ["star", "في نجمة صغيرة ماكانتش عايزة تنام. سألت القمر: لو نمت، السما هتضلم؟ القمر ابتسم وقالها: لأ، أنا سهران وواخد بالي من الكل. النجمة غمّضت عين، وبعدين عين، ونامت وهي منوّرة."],
    ["cat", "في قطة صغيرة بتدوّر على أحسن حتة تنام فيها. جرّبت الكرسي، ناشف. جرّبت السلم، بارد. وبعدين راحت في حضن مامتها، ولقت الحتة الدافية. قالت مياو صغيرة، ونامت."],
    ["boat", "في مركب صغيرة لعبت مع الموج طول النهار. الشمس نزلت، والموج هدي، وبقى يهزّها براحة. كده... وكده... والمركب رجعت جنب الشط، ونامت."],
    ["elephant", "في فيل صغير لعب كتير، وقال: أنا مش نعسان! قعد يعدّ النجوم: واحدة... اتنين... تلاتة... وقبل الأربعة، خرطومه نزل، وعينيه قفلت، ونام."],
    ["bird", "في عصفورة طارت طول النهار، وشافت البحر والشجر. بالليل رجعت لعشها، وحكت لمامتها كل حاجة بصوت واطي. مامتها غطّتها بجناحها، ونامت تحت الريش الدافي."],
    ["flower", "في وردة في الجنينة، كل ليلة بتقفل ورقها ورقة ورقة، زي اللحاف. والهوا يقولها براحة: نامي يا وردة، بكرة الشمس جاية. والوردة نامت، وحلمت بالفراشات."],
    ["train", "في قطر صغير وصّل ناس كتير طول النهار. بالليل مشي براحة، ودخل المحطة، وطفّى نوره، وقال: كل الناس وصلت بيتها. ونام وهو مبسوط."],
    ["turtle", "في سلحفاة صغيرة ماشية براحة براحة. كل أصحابها راحوا السرير، وهي قالت: أنا بيتي معايا! دخّلت رجليها، وبعدين راسها، وقالت من جوه: تصبحوا على خير. ونامت."],
  ];
  const TALE = "(?:ال)?(?:حدوته|حدوتا|حواديت|حكايه|قصه)", SLEEP = "(?:ال)?(?:نوم|(?:ا|ن|ت|ي)نام\\S{0,2})";
  const HI = "^ (?:(?:يا فريده|فريده|طب|طيب|يلا|ممكن|لو سمحتي|من فضلك|بقي|انا|لسه|اه) )*", BYE = "(?: (?:يا فريده|فريده|بقي|لو سمحتي|من فضلك|دلوقتي|خالص|اوي|كده))* $";
  const FOR = new RegExp(" " + TALE + "(?: \\S+){0,3}? (?:قبل|عشان|علشان|لل?|بتاعه|بتاعت|وقت)? ?(?:ما )?(?:ل|لل)?" + SLEEP + " "), ASK = new RegExp(" (?:ت?احك\\S*|ت?حكي\\S*|قوليلي|قوليلنا|قولي|هاتي\\S*|عايز\\S*|عاوز\\S*|نفسي|اسمع|نسمع|ممكن|يلا) |" + HI + TALE + " ");
  const CANT0 = "(?:(?:مش|مانيش|مني?ش) (?:عارف|عارفه|عارفين|بعرف|قادر|قادره|جايلي|جاي لي|جايلنا) (?:(?:ا|ن)نام|نوم)|(?:مش )?(?:جايلي|جاي لي) نوم|النوم مش (?:جايلي|جاي لي|جاي|جايلنا))";
  const PUT = new RegExp(HI + "ت?نيمي(?:ني|نا|ها|ه|هم)(?: (?:انا )?(?:عايز\\S*|عاوز\\S*) (?:ا|ن|ت|ي)نام\\S?)?(?: ب?" + TALE + ")?" + BYE), CANT = new RegExp(HI + CANT0 + BYE), CANT2 = new RegExp(HI + CANT0 + "(?: خالص)? (?:ممكن )?(?:ت?احك\\S*|ت?حكي\\S*|قوليلي|عايز\\S*|هاتي\\S*)(?: لي| لنا)? " + TALE + BYE);
  const NOT = / (?:مش عايز\S*|مش عاوز\S*|بلاش|كفايه|كان|كانت|كنت|كنا|امبارح|بعدين|حكت\S*|حكيت\S*|حكالي|قالت|قال|ليه|ازاي|فيلم|كرتون|كتاب|لازم|احكيل(?:ك|كم)|احكي (?:لك|لكم|لهم|لها)|(?:ي|ن|بي|بن|بت)حكي\S*|اشتري|نشتري|مفيد\S*|ولا) | م(?!انيش )\S{2,}(?:يش|يني|يناش|ينيش) (?=\S)| ما ?ت\S+ش | (?:بكره|بعدين) $| يا (?!(?:فريده|حبيبتي|قمر|روحي|عسل) )\S/;
  const MORE = new RegExp("^ (?:(?:يا|فريده|طب|ممكن|عايز\\S*|هاتي|احكي\\S*|قولي\\S*) )*(?:كمان|واحده كمان|كمان واحده|كمان مره|" + TALE + " (?:كمان|تانيه|غيرها)|كمان " + TALE + "|واحده تانيه|تاني)(?: (?:يا|فريده|بقي|بس|من|فضلك|لو|سمحتي))* $");
  let told = [], pend = null, last = null, timer = 0, worn = 0, from = 0; try { told = JSON.parse(localStorage.getItem("bedTold") || "[]").filter((i) => T.some((x) => x[0] === i)); } catch (e) {}
  const keep = () => { try { localStorage.setItem("bedTold", JSON.stringify(told)); } catch (e) {} };
  /** the last breaths of his sentence may change it: the same tale all the while */
  function tale(t, n) {
    if (!(pend && now() - pend.at < 9000 && pend.n === n)) { const x = T.slice().sort((a, b) => told.lastIndexOf(a[0]) - told.lastIndexOf(b[0]))[0]; pend = { id: x[0], n }; } pend.at = now();
    const many = / (?:ت?نيميهم|ت?نيمينا|للبنات|للولاد|للاولاد|للعيال|للاطفال|ننام|ينامو\S*|تنامو\S*|ت?ا?حكي(?:لنا|لهم)|قوليلنا|هاتيلنا|عايزين|عاوزين) | حكي\S* (?:لنا|لهم) | احكي (?:لنا|لهم) /.test(t), k = / (?:ت?نيميها|ت?ا?حكيلها) /.test(t) ? 1 : / (?:ت?نيميه|ت?ا?حكيله) /.test(t) ? 0 : many ? 2 : -1, own = (s) => (k < 0 ? K.own(s) : s.replace(/\{([^|}]*)\|([^|}]*)\|([^}]*)\}/g, (_, f, m, l) => [m, f, l][k]));
    const x = T.find((y) => y[0] === pend.id); watch();
    return { say: K.join(own(n > 1 ? "واحدة كمان، وبعدها ننام. " : "{غمّضي|غمّض|غمّضوا} {عينيكي|عينيك|عينيكم}، و{خدي|خد|خدوا} نفس طويل... براحة. "), x[1], own("و{إنتي|إنت|إنتوا} كمان... {تصبحي|تصبح|تصبحوا} على خير.")), how: "بصوت واطي وهادي وبطيء، كأنك بتنيّمي طفل، ومن غير ضحك" };
  }
  const stop = () => { clearInterval(timer); timer = 0; const F = W.Face; if (worn && F && F.wear) { worn = 0; if (!X.busy && (F.worn === "sleepy" || F.worn === undefined)) F.wear(null); } };
  /** her eyes: heavy from her first word, shut from the last third of it and a little after. (Another screen up, the clock: the tale is told and counted all the same, only her face is left alone) */
  function watch() {
    from = now(); if (timer || !X.talk || !X.talk.onAt) return; let on = 0, len = 0;
    timer = setInterval(() => { try {
      const t = now(), F = W.Face, up = !(W.FaridaUI && W.FaridaUI.mode && W.FaridaUI.mode !== "face"); if (X.busy) { pend = last = null; return stop(); }   // (a game's face is its own)
      if (on && X.talk.onAt(on + 1)) { if (!pend) return stop(); on = 0; }   // (her voice began again: the next tale, or something else)
      if (!on && pend) { on = X.talk.onAt(pend.at); if (!on) { if (t - from > 20000) { pend = null; stop(); } return; } const x = T.find((y) => y[0] === pend.id); len = (x[1].length + 75) * 108; told = told.filter((i) => i !== x[0]).concat(x[0]); keep(); last = { n: pend.n, at: t }; pend = null; }
      if (!on) return stop(); const over = X.talk.overAt(on), mine = !X.talk.open || X.talk.open(); last.at = t; if (!mine || (!pend && ((over && t - over > 3000) || t - on > 60000))) { stop(); if (up && F && F.set && over) F.set("sleepy", 6000); return; }
      if (!up) return; if (F && F.wear && !worn) { worn = 1; F.wear("sleepy"); } if (!pend && F && F.holdShut && (over || t - on > len * .66)) F.holdShut(700);
    } catch (e) { stop(); W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("bed", e); } }, 250);
  }
  const kid = () => { try { return !!(W.FaridaPals && W.FaridaPals.friend && W.FaridaPals.friend()); } catch (e) { return false; } };
  W.FaridaBed = { T, get last() { return last; },
    /** his words (games.js flat): the tale, or null */
    line(t) {
      if (!on() || t.trim().split(" ").length > 12) { pend = null; return null; }
      if (last && !X.busy && now() - last.at < 60000 && MORE.test(t)) return last.n > 1 ? { say: K.own("كفاية كده النهارده، {عينيكي|عينيك|عينيكم} تعبت. بكرة أحكي{لك|لك|لكم} واحدة جديدة، {تصبحي|تصبح|تصبحوا} على خير."), how: "بصوت واطي وهادي" } : tale(t, 2);
      if (!NOT.test(t) && ((FOR.test(t) && ASK.test(t)) || PUT.test(t) || CANT2.test(t) || (CANT.test(t) && kid()))) return tale(t, 1);
      if (pend && now() - pend.at < 9000) pend = null; return null;
    } };
  function on() { return (!W.FaridaMeet || !W.FaridaMeet.on) && !(W.FaridaKid && W.FaridaKid.shut && W.FaridaKid.shut("story")); }
})();
