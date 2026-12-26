// «التجربة» (build 113, GROWTH.md's bank: «مستكشفة اليوم»): which of the two? The child guesses, she says how it is and why in a small sentence, and what of it can be tried at home with mum or
// dad. A guess is never «wrong» here: it is what one does before one tries. Pure words: the pictures are the games' own (game-pics.js), the engine games.js.
(function (W) {
  "use strict";
  const X = W.FaridaGames; if (!X || !X.kit) return; const K = X.kit, pic = (id) => W.FaridaPics.by[id];
  /** id, the two pictures (what she names first stands in the first eye), the question, which of them, why, what they can try (always with a grown-up beside them) */
  const L = [
    ["float", "key", "balloon", "لو حطينا المفتاح والبالونة في المية، مين فيهم اللي هيعوم؟", 1, "البالونة هتعوم! عشان جواها هوا والهوا خفيف، والمفتاح حديد مليان، تقيل على حجمه، فينزل تحت.", "طبق مية كبير، وشوفوا مين يعوم ومين يغرق"],
    ["melt", "icecream", "banana", "لو سيبنا الآيس كريم والموزة على الترابيزة، مين فيهم اللي هيسيح؟", 0, "الآيس كريم هيسيح! عشان هو مية ولبن متلجين، ولما يدفى يرجع سايل تاني.", "حتة تلج في طبق، وشوفوا بتسيح في قد إيه"],
    ["big", "sun", "moon", "مين أكبر بجد؟ الشمس ولا القمر؟", 0, "الشمس أكبر بكتير أوي! بس هي بعيدة خالص، والحاجة البعيدة بتبان صغيرة.", ""],
    ["light", "moon", "sun", "مين فيهم بينوّر لوحده؟ القمر ولا الشمس؟", 1, "الشمس! هي اللي بتنوّر، والقمر بياخد نورها ويرجّعهولنا زي المراية.", "مراية صغيرة قدام نور الشباك، وخلّوا النور ينط على الحيطة"],
    ["egg", "cat", "duck", "مين فيهم بتبيض؟ القطة ولا البطة؟", 1, "البطة! بتقعد على البيض تدفّيه، لحد ما الكتكوت يكسره ويطلع. والقطة بتولد قطط صغيرة على طول.", ""],
    ["seed", "banana", "watermelon", "مين جواه بذر أكبر؟ الموزة ولا البطيخة؟", 1, "البطيخة! بذرها كبير ولونه غامق، ولو اتزرعت بذرة منه تطلع بطيخة جديدة.", "تفاحة تتقطع بالعرض، ودوّروا على النجمة اللي جواها"],
    ["dark", "cat", "rooster", "مين بيشوف أحسن بالليل؟ القطة ولا الديك؟", 0, "القطة! عينيها بتوسع أوي في الضلمة، عشان تلم أي نور صغير.", "بصّوا في المراية لنص عينيكم الأسود، في أوضة ضلمة شوية، وبعدين نوّروا نور الأوضة وشوفوه بيصغر"],
    ["water", "duck", "fish", "مين بيتنفس تحت المية؟ البطة ولا السمكة؟", 1, "السمكة! عندها خياشيم بتاخد الهوا من المية نفسها. والبطة لازم تطلع راسها عشان تتنفس.", ""],
    ["roll", "ball", "book", "لو حطينا الكورة والكتاب على حاجة مايلة، مين هيجري لتحت أسرع؟", 0, "الكورة! عشان مدوّرة، فبتلف وتجري. والكتاب بيزحف على وشه، فبيقف.", "كتاب كبير مسنود زي الزحليقة، ودحرجوا عليه حاجات"],
    ["soak", "cup", "sock", "لو وقعت مية، مين فيهم يشربها؟ الكوباية ولا الشُراب؟", 1, "الشُراب! القماش فيه خروم صغننة أوي، والمية بتستخبى جواها.", "نقطة مية على منديل، ونقطة على طبق، وشوفوا الفرق"],
    ["stand", "monkey", "horse", "مين بيعرف ينام وهو واقف؟ القرد ولا الحصان؟", 1, "الحصان! ركبته بتقفل لوحدها، فمابيقعش وهو نايم.", "اقفوا على رجل واحدة وعدّوا لحد عشرة"],
    ["worm", "butterfly", "frog", "مين فيهم كان دودة لما كان صغير؟ الفراشة ولا الضفدعة؟", 0, "الفراشة! كانت دودة، ونامت في بيت صغير عملته بنفسها، وصحيت لقت عندها جناحات.", ""],
    ["brown", "orange", "apple", "لو قطعناهم وسبناهم شوية، مين لونه هيتغير؟ البرتقانة ولا التفاحة؟", 1, "التفاحة! الهوا لما بيلمسها من جوه بيخلّي لونها بني.", "حتة تفاحة عليها لمون وحتة من غير، وشوفوا مين يغمق الأول"],
    ["fast", "train", "plane", "مين أسرع؟ القطر ولا الطيارة؟", 1, "الطيارة! فوق مفيش زحمة ولا محطات، والهوا هناك خفيف مابيزقهاش كتير.", "ورقة تتطبق على شكل طيارة، وارموها جوه الأوضة وشوفوا بتوصل لحد فين"],
    ["shade", "umbrella", "glasses", "لو الدنيا بتمطر، مين فيهم يخلّينا مانتبلّش؟ الشمسية ولا النضارة؟", 0, "الشمسية! قماشها مابيشربش المية، فالمية بتتزحلق عليه وتنزل بعيد.", "شمسية تحت الدش، وشوفوا المية بتجري فين"],
    ["shell", "egg", "ball", "لو وقعوا على الأرض، مين فيهم هينط؟ البيضة ولا الكورة؟", 1, "الكورة! جواها هوا مضغوط بيزقّها لفوق. والبيضة قشرتها رفيعة، فبتتكسر.", "كورتين مختلفتين من نفس العلو، وشوفوا مين تنط أعلى"],
    ["grow", "tree", "car", "مين فيهم بيكبر لوحده كل سنة؟ الشجرة ولا العربية؟", 0, "الشجرة! هي كائن حي، بتشرب مية وتاخد نور، وتكبر حبة حبة.", "فولة على قطنة مبلولة، واستنوها كام يوم"],
    ["milk", "cow", "rooster", "اللبن بييجي من مين؟ البقرة ولا الديك؟", 0, "البقرة! بتاكل حشيش، وجسمها بيعمل منه لبن لابنها، وإحنا بنشرب منه.", ""],
    ["heavy", "elephant", "bird", "مين فيهم أتقل؟ الفيل ولا العصفورة؟", 0, "الفيل! وزنه قد أربع عربيات. والعصفورة خفيفة أوي، وده بيساعدها تطير.", "غمّضوا عينيكم وشيلوا حاجتين، وخمّنوا مين أتقل"],
    ["wind", "flower", "key", "لو نفخنا جامد، مين فيهم هيتحرك؟ الوردة ولا المفتاح؟", 0, "الوردة! خفيفة والهوا يزقّها بسهولة. والمفتاح تقيل على حجمه، فبيفضل مكانه.", "ريشة أو ورقة على الترابيزة، ومعاها معلقة، وانفخوا عليهم"],
  ], by = Object.fromEntries(L.map((x) => [x[0], x])), ms = (l) => 1200 + l.length * 95;   // (her voice: 97 ms a letter, measured Dec 26)
  Object.assign(X.LINES, {
    try: ["{خمّني|خمّن|خمّنوا} معايا الأول، وبعدين أقول{لك|لك|لكم} ليه! ", "يلا نفكّر زي العلما! "], tryNext: ["طب واللي بعدها! ", "وسؤال كمان! "], tryYes: ["برافو! تخمين{ك|ك|كم} صح! ", "أيوه! {فكّرتي|فكّرت|فكّرتوا} صح! "], tryNo: ["تخمين حلو! بس اللي بيحصل بجد: ", "كنت هقول زي{ك|ك|كم}! بس اللي بيحصل بجد: "],
  });
  // what is said of the right one, and of the other one («المفتاح هيغرق» = the balloon floats)
  const SAY = { float: ["[تيه]?ا?عوم|عايم\\S*|فوق", "غرق\\S*|نزل\\S*|تحت|تقيل\\S*"], melt: ["سيح|دوب|تسيح|تدوب", "تفضل|يفضل"], big: ["اكبر|كبير\\S*", "اصغر|صغير\\S*"], light: ["نور", "ضلمه|تاخد|ياخد"], egg: ["بيض", "ولد"], seed: ["اكبر|كبير\\S*", "اصغر|صغير\\S*"], dark: ["شوف", "نام"], water: ["تنفس", "غرق|تطلع|يطلع"], roll: ["اسرع|جري|لف|تدحرج", "ابطا|وقف|قف|زحف"], soak: ["شرب|بل|تبل", "بتزحلق"], stand: ["نام|نايم|واقف", "قعد"], worm: ["دوده|دود", ""], brown: ["تغير|غمق|بني", "زي ما هي"], fast: ["اسرع|سبق", "ابطا"], shade: ["تحمي|يحمي|حمينا|حميني|تغطي", "بلنا|بلني|تبل"], shell: ["نط|تنط", "كسر\\S*|تكسر\\S*|فرقع|تفرقع"], grow: ["كبر|تكبر|طول", "صغر"], milk: ["لبن|حليب", ""], heavy: ["اتقل|تقيل\\S*", "اخف|خفيف\\S*"], wind: ["تحرك|يتحرك|طير|تطير|خفيف\\S*", "تقيل\\S*|ثابت\\S*|يفضل|تفضل|مكانه|مكانها"] };
  const say1 = (s) => (s ? new RegExp(" (?:[بهوف]?[بهتين]{0,3})?(?:" + s + ") ") : /$^/), HOW = Object.fromEntries(Object.keys(SAY).map((k) => [k, SAY[k].map(say1)])), NEG = / (?:مش|بلاش|لا|لاء|لأ|لاا|مفيش|م\S{2,}ش) /;
  const AWAY = / (?:فين|جت|جه|نادي\S*|اطفي|افتحي|ولعي|انزل\S*|احك\S*|حدوته|ايه|ليه|مين|بتاع|بتاعه|بتاعت|جاهز|عندي|عندنا|امبارح) | يا (?!(?:فريده|حبيبتي|روحي|عسل|قمر|ماما|بابا|تيته) )\S/;
  /** which of the two does he mean? [] = neither (it is talk), both = nobody can tell. A whole sentence is judged by what it says of each: «المفتاح مش بيعوم», «الشمس أكبر من القمر», «البطة بتبيض والقطة لأ» */
  function which(q, t) {
    let f = t.replace(/ (?:عشان|علشان|لان\S*) .*$/, " "); if (AWAY.test(f)) return []; if (q.id === "shade") f = f.replace(/ (?:ما\S*بل\S*ش|مش \S*تبل)(?= )/g, " تحمي "); f = f.replace(/ يا قمر(?= )/g, " ").replace(/ (?:يا )?(?:ماما|بابا|تيته|فريده)(?: (?:قالت|قال|بتقول|بيقول)\S*)?(?= )/g, " ").replace(/ يا(?= )/g, " ");
    const w = f.trim().split(" ").filter(Boolean), l = ways(q), H = HOW[q.id], one = (x) => { const a = X.named(l, " " + x + " "), b = a.length ? a : /^[بو]\S{3}/.test(x) ? X.named(l, " " + x.slice(1) + " ") : []; return b.length === 1 ? b[0].i : -1; };
    if (w.length > 12) return []; const at = []; w.forEach((x, k) => { let i = one(x); if (i < 0 && w[k + 1]) { const two = X.named(l, " " + x + " " + w[k + 1] + " "); if (two.length === 1 && one(w[k + 1]) < 0) i = two[0].i; } if (i >= 0 && !at.some((y) => y.i === i)) at.push({ i, k }); });
    if (!at.length) { if (w.length > 4) return []; if (/ (?:الاتنين|ولا واحد|ولا واحده|كلهم) /.test(f)) return l; const o = / (?:الاول|الاولي|الاولاني\S*|اول واحد\S*) /.test(f) ? 0 : / (?:التاني|التانيه|الاخير\S*|الاخراني\S*) /.test(f) ? 1 : -1; return o < 0 ? [] : [l[o]]; }
    const says = H[0].test(f) || H[1].test(f); if (!says && (w.length > 7 || (/ (?:كان|كانت) /.test(f) && q.id !== "worm"))) return [];
    at.forEach((a, n) => { const to = at[n + 1] ? at[n + 1].k : w.length, c = w.slice(a.k + 1, to), from = n ? at[n - 1].k + 1 : 0; if (n + 1 < at.length && /^(?:مش|بلاش)$/.test(c[c.length - 1] || "")) c.pop(); a.than = n + 1 < at.length && c[c.length - 1] === "من";
      const s = " " + c.join(" ") + " ", b = " " + w.slice(from, a.k).join(" ") + " ", lead = !n && at.length === 1 ? b : / (?:مش|بلاش) $/.test(b) ? " مش " : " "; const no = NEG.test(s) || (lead !== " " && NEG.test(lead)), bad = H[1].test(s) || (!n && at.length === 1 && H[1].test(b)); a.no = no && bad ? H[0].test(s) : no !== bad; });   // («تقيل مش هيتحرك»: both say the same; «مش تقيلة» says the other)
    if (at.length === 1) return [l[at[0].no ? 1 - at[0].i : at[0].i]]; const [a, b] = at; if (a.than) return [l[a.no ? b.i : a.i]]; return a.no === b.no ? l : [l[a.no ? b.i : a.i]];
  }
  const q0 = () => (X.state && X.state.id === "try" ? X.state.q : null), ways = (q) => [by[q.id][1], by[q.id][2]].map((id, i) => ({ words: pic(id).words, i }));
  const G1 = X.GAMES.try = {
    title: "التجربة", can: () => !!W.FaridaPics && L.every((x) => pic(x[1]) && pic(x[2])),
    fresh() { const M = X.memory, had = q0() && q0().id, l = K.shuffle(L.map((x) => x[0])).filter((id) => !had || !by[id].slice(1, 3).some((p) => by[had].includes(p))).sort((a, b) => (M.s["y:" + a] || 0) - (M.s["y:" + b] || 0)); M.s["y:" + l[0]] = ++M.n; X.state.q = { id: l[0], got: 0 }; },
    ask() { return K.join(K.say("try"), by[q0().id][3]); }, again: (k, q) => K.join(K.say("tryNext"), by[(q || q0()).id][3]),
    /** how it is, why, and what to try */
    tell(lead) { const q = q0(), x = by[q.id]; q.got = 1; const l = K.join(lead, x[5], x[6] ? K.own("{جرّبيها|جرّبها|جرّبوها} مع ماما أو بابا: ") + x[6] + "!" : ""); return K.then(l, "", ms(l)); },
    answer(t) { const q = q0(); if (q.got) return null; const l = which(q, t); if (l.length !== 1) return l.length ? (q.two = (q.two || 0) + 1) > 2 ? this.give() : K.join(K.own("{اختاري|اختار|اختاروا} واحد بس! "), by[q.id][3]) : null; const x = by[q.id], yes = l[0].i === x[4]; if (yes) K.right(pic(x[1 + x[4]]).words); return this.tell(K.say(yes ? "tryYes" : "tryNo")); },
    /** a word while she still tells the one before: it is about that one. The next question, which he cut, is asked after it */
    early(q) { const x = by[q.id]; return { line: "(إنتوا في لعبة «التجربة» وكنتي لسه بتقولي: «" + x[5] + "» والكلام ده عليها. ردّي عليه بجملة قصيرة، وبعدها اسألي السؤال ده زي ما هو ومن غير إجابته: «" + by[q0().id][3] + "» ماتناديش أداة.)\n\n" }; },
    miss: () => null, repeat() { return by[q0().id][3]; },
    hint() { const q = q0(); q.h = (q.h || 0) + 1; return q.h > 1 ? this.give() : K.join(K.own("{قولي|قول|قولوا} أي حاجة، ده تخمين! "), by[q.id][3]); },
    give() { return this.tell(K.own("أقول{لك|لك|لكم} أنا! ")); },
    fits(t) { const q = q0(); return !!q && (K.common(t) || (!q.got && which(q, t).length > 0)); },
    tap(eye) { const q = q0(); if (!q || q.got) return ""; const x = by[q.id], yes = (eye ? 1 : 0) === x[4]; if (yes) K.right(pic(x[1 + x[4]]).words); return this.tell(K.say(yes ? "tryYes" : "tryNo")); },
    look() { const q = q0(), x = by[q.id]; return { eyes: [x[1], x[2]].map((id, i) => ({ cells: [{ p: id, hot: q.got && i === x[4] ? 1 : 0, dim: q.got && i !== x[4] ? 1 : 0 }] })), dots: [Math.min(3, X.state.ask ? 3 : X.state.rounds % 3), 3] }; },
  };
  X.ORDER.splice(X.ORDER.indexOf("draw"), 0, "try"); W.FaridaTry = { L, by, G1, which };
})(typeof window === "undefined" ? globalThis : window);
