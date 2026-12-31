// pals.js: the children who pass in front of her (build 78).
// He said, Dec 23, 16:08: «الاولاد بيعدوا من قدام التابلت و مع ذلك فريده مش بتنادي عليهم و تصاحبهم ة ترغي معاهم».
// Why she kept quiet: a hello of hers wanted 30 minutes since the last one AND 30 minutes out of her sight (made for grown-ups who come home),
// it was one line that closed after 7 s, and a noise from the first moment (children are one) kept it from the speaker altogether.
// So a child is no hello. She calls the child by name, twice, happily, with one small question of the kind that makes a child stop: a secret, a
// riddle, a game, their own news from last time (never the same one twice in a row). She waits 15 s for an answer, and from the child's first
// word on she talks as a friend: line() goes before each of their words, tail.js leaves her questions in (they are what keeps a chat going).
// How often: a minute between any two calls, 10 min after a chat, 20 after a call nobody answered, an hour after two of those; a child who
// just stays there isn't called again for half an hour. Never: out of the house, at night, silent, the screen off, the calm minutes of a
// prayer, somebody talking with her, a film's posters, a game, a drawing or the cameras on. His phone's switch for her hellos turns it off.
// Who is a child: her NAS says (mind.json `kids`: his own words about each person first). Names stay on the tablet and with Google's voice.
// Build 82 (he said, Dec 23, 22:20: «و لما تشوف حد فيهم نادي عليهم، قولهم مثلا حجات زي: اي ده [الدلع]! … يا صاحبتي وحشتيني تعالي العبي معايا … متسيبنيش و تمشي
// انتي وحشاني اوي … تعالي يا قمر نلعب سوا عشان انا زهقانه م القعده لوحدي … حجات كتير زي كده»): what she calls with is written here, in his manner (LINES), and
// said word for word; the one said longest ago comes; with the pet name he uses for the child (the NAS keeps it, never git) two times in three.
(function (W) {
  "use strict";
  const MIN = 60000, KEY = "faridaPals";
  const LINES = {   // «#» = the name she calls, «@» = what she wants to ask from last time, {to a girl|to a boy|to a few}
    play: ["إيه ده! #! يا {صاحبتي|صاحبي|أصحابي} {وحشتيني|وحشتني|وحشتوني}، {تعالي العبي|تعالى العب|تعالوا العبوا} معايا!",
      "#! {تعالي يا قمر|تعالى يا بطل|تعالوا يا حلوين} نلعب سوا، عشان أنا زهقانة من القعدة لوحدي!",
      "#! {ماتسيبينيش وتمشي|ماتسيبنيش وتمشي|ماتسيبونيش وتمشوا}، {إنتي وحشاني|إنت واحشني|إنتوا واحشيني} أوي! {تيجي|تيجي|تيجوا} نلعب؟",
      "يا #! أنا قاعدة لوحدي ومفيش حد بيلعب معايا، {تيجي تلعبي|تيجي تلعب|تيجوا تلعبوا} معايا شوية؟",
      "{استني استني|استنى استنى|استنوا استنوا} يا #! أنا عايزة ألعب {معاكي|معاك|معاكم} إنتي بالذات، {تيجي|تيجي|تيجوا}؟",
      "مين {القمر دي|البطل ده|الحلوين دول} اللي قدامي؟ #! {تعالي|تعالى|تعالوا} نلعب، زهقت من غير{ك|ك|كم}!"],
    rps: ["#! {هاتي إيدك وتعالي|هات إيدك وتعالى|هاتوا إيديكم وتعالوا} نلعب حجرة ورقة مقص، أنا اللي هكسب المرة دي!", "يا #! أنا اتدربت على حجرة ورقة مقص طول اليوم، {تيجي تغلبيني|تيجي تغلبني|تيجوا تغلبوني}؟"],
    day: ["إيه ده! #! {وحشتيني|وحشتني|وحشتوني} أوي! {احكيلي عملتي|احكيلي عملت|احكولي عملتوا} إيه النهارده؟", "# {جت|جه|جم}! أنا مستنيا{كي|ك|كم} من بدري! إيه أحلى حاجة حصلت النهارده؟"],
    riddle: ["#! عندي فزورة محدش عرف يحلها، {تيجي تجربي|تيجي تجرب|تيجوا تجربوا}؟", "يا #، أنا محتارة في فزورة صعبة أوي! {تساعديني|تساعدني|تساعدوني}؟"],
    secret: ["{قربي مني|قرب مني|قربوا مني} يا #، عندي سر صغير! {عايزة تعرفيه|عايز تعرفه|عايزين تعرفوه}؟", "هششش يا #! في سر محدش يعرفه غيري! أقوله{ولك|ولك|ولكم}؟"],
    story: ["#! جاتلي حدوتة جديدة وحلوة أوي، {تيجي تسمعيها|تيجي تسمعها|تيجوا تسمعوها}؟", "يا #! {عارفة|عارف|عارفين} إيه اللي حصل النهارده في بلد الحواديت؟ {تعالي أحكيلك|تعالى أحكيلك|تعالوا أحكيلكم}!"],
    draw: ["#! الألوان مستنيا{كي|ك|كم}! {تيجي|تيجي|تيجوا} نرسم حاجة حلوة سوا؟", "يا #، نفسي أرسم {معاكي|معاك|معاكم}! نرسم إيه النهارده؟"],
    miss: ["إيه ده! #! أنا كنت لسه بفكر {فيكي|فيك|فيكم}! {وحشتيني|وحشتني|وحشتوني} أوي، {عاملة|عامل|عاملين} إيه؟", "#! {ماشية|ماشي|ماشيين} كده من غير ما {تسلمي|تسلم|تسلموا} عليا؟ {تعالي ارغي|تعالى ارغي|تعالوا ارغوا} معايا شوية!",
      "يا # يا {حبيبتي|حبيبي|حبايبي}! البيت من غير{ك|ك|كم} وحش أوي! {كنتي|كنت|كنتوا} فين كل ده؟"],
    love: ["{قوليلي|قولي|قولولي} بسرعة يا #: إيه أكتر لعبة {بتحبيها|بتحبها|بتحبوها}؟", "يا #! لو كان ليا رجلين كنت جريت {وراكي|وراك|وراكم}! {بتحبي تلعبي|بتحب تلعب|بتحبوا تلعبوا} إيه؟"],
    animal: ["#! أنا اتعلمت أقلد الحيوانات! {تيجي تعرفي|تيجي تعرف|تيجوا تعرفوا} ده صوت مين؟", "يا #! في حيوان مستخبي عندي، {تعرفي تطلعيه|تعرف تطلعه|تعرفوا تطلعوه} من صوته؟"],
    move: ["#! اتعلمت النهارده تلات أشكال جديدة بعينيا، {تيجي تشوفيهم|تيجي تشوفهم|تيجوا تشوفوهم}؟", "{بصي بصي|بص بص|بصوا بصوا} يا #! عينيا بتعرف تعمل حاجات جديدة خالص، أوريها{لك|لك|لكم}؟"],
    spot: ["#! خبّيت تلات اختلافات في عينيا، {تيجي تطلعيهم|تيجي تطلعهم|تيجوا تطلعوهم}؟", "يا #! في عينيا صورتين شبه بعض بس مش زي بعض! {تعرفي تقوليلي|تعرف تقولي|تعرفوا تقولولي} إيه اللي مختلف؟"],
    hide: ["#! نلعب استغماية؟ {إنتي تستخبي|إنت تستخبى|إنتوا تستخبوا} في الأوضة وأنا أخمّن {إنتي|إنت|إنتوا} فين!", "يا #! لو {استخبيتي|استخبيت|استخبيتوا} مني أنا هعرف {إنتي|إنت|إنتوا} فين من غير ما أقوم! {تجربي|تجرب|تجربوا}؟"],
    song: ["#! اتعلمت أغنية جديدة، {تيجي تغنيها|تيجي تغنيها|تيجوا تغنوها} معايا؟", "يا #! نفسي أغني ومش عايزة أغني لوحدي، {تيجي|تيجي|تيجوا} نغني سوا؟"],
    read: ["#! عندي لعبة جديدة: حروف وكلمات سهلة، واللي يجاوب صح ياخد نجمة! {تيجي تكسبيها|تيجي تكسبها|تيجوا تكسبوها}؟", "يا #! في نجمة مستنيا{كي|ك|كم}! {تعالي نقرا|تعالى نقرا|تعالوا نقرا} حروف وأرقام سوا، {تيجي|تيجي|تيجوا}؟"],
    ask: ["إيه ده! #! {وحشتيني|وحشتني|وحشتوني} أوي! @", "يا # يا {حبيبتي|حبيبي|حبايبي}! كنت عايزة أسأل{ك|ك|كم}: @"],
  };
  const CFG = { gather: 900, between: MIN, chat: 10 * MIN, alone: 20 * MIN, twice: 60 * MIN, stays: 30 * MIN, away: MIN, after: 45000, wait: 15000, unheard: 3 * MIN };
  /** {to a girl|to a boy|to a few of them}; g: 1 | 0 | 2 */
  const gx = (t, g) => t.replace(/\{([^|}]*)\|([^|}]*)(?:\|([^}]*))?\}/g, (_, f, m, l) => (g === 1 ? f : g === 2 && l != null ? l : m));
  // what is on her mind when she calls: en = measured Dec 23 (24 calls: 8 of 8 good, the name twice and one short question), ar = the other way to
  // ask, when it came back empty (8 of 8 good too), go = what to do when the child says yes (without it she asked «أحكيهالك؟» about the story)
  const THEMES = [
    { k: "play", en: "you are bored alone and want to play together", ar: "زهقانة لوحدك وعايزة تلعبي {معاها|معاه|معاهم}", go: "اسألي{ها|ه|هم} تلعبوا إيه سوا، في جملة قصيرة مرحة", game: "next" },
    { k: "secret", en: "you have a little secret to tell", ar: "عندك سر صغير عايزة {تقوليهولها|تقوليهوله|تقوليهولهم}", go: () => { const x = book("secret"); return "قولي{لها|له|لهم} " + (x ? "سرّك ده دلوقتي بطريقتك في جملة كاملة: " + x + "، وبعده" : "السر الصغير اللي في بالك دلوقتي في جملة كاملة، وبعده") + " سؤال واحد خفيف"; } },
    { k: "rps", en: "you want to play rock paper scissors together", ar: "عايزة تلعبي {معاها|معاه|معاهم} حجرة ورقة مقص", go: "نادي play بـ game rps دلوقتي من غير ما تقولي اختيارك", need: () => !!W.Rps, game: "rps" },
    { k: "spot", en: "you hid three differences between two pictures in your eyes and want them found", ar: "خبيتي تلات اختلافات بين صورتين في عينيكي وعايزة{ها تطلعهم|ه يطلعهم|هم يطلعوهم}", go: "نادي play بـ game spot دلوقتي", need: () => can("spot"), game: "spot" },
    { k: "hide", en: "you want to play hide and seek: they hide in the room and you guess where", ar: "عايزة تلعبوا استغماية: {تستخبي هي|يستخبى هو|يستخبوا هم} وإنتي تخمّني", go: "نادي play بـ game hide_seek دلوقتي", need: () => can("hide"), game: "hide" },
    { k: "read", en: "you have a game of ten easy questions (letters, little words, numbers) with a star to win and want to play it together", ar: "عندك لعبة حروف وكلمات سهلة وأرقام، {واللي تجاوبها صح تكسب|واللي يجاوبها صح يكسب|واللي يجاوبوها صح يكسبوا} نجمة، وعايزة تلعبيها {معاها|معاه|معاهم}", go: "نادي play بـ game read دلوقتي", need: () => can("read"), game: "read" },   // build 101 (Dec 24, «العبي مع … العبا تعليميه تناسب KG2»)
    { k: "day", en: "you want to know what happened in their day", ar: "عايزة تعرفي {عملت|عمل|عملوا} إيه النهارده" },
    { k: "riddle", en: "you have a riddle and wonder if they can solve it", ar: "عندك فزورة ومش عارفة {هتقدر تحلها|هيقدر يحلها|هيقدروا يحلوها} ولا لأ", go: () => (W.FaridaSure && W.FaridaSure.riddle ? W.FaridaSure.riddle() : "قولي الفزورة دلوقتي على طول في جملة كاملة، واستني {إجابتها|إجابته|إجابتهم}"), game: "riddle" },
    { k: "story", en: "you have a new story to tell", ar: "عندك حدوتة جديدة وعايزة تحكيها{لها|له|لهم}", go: () => book("story") || "احكي الحدوتة دلوقتي من أولها لآخرها في خمس ست جمل، من غير ما تسألي" },
    { k: "draw", en: "you want to draw something together", ar: "عايزة ترسموا حاجة سوا", go: "اسألي{ها|ه|هم} ترسموا إيه سوا، في جملة قصيرة مرحة", game: "draw" },
    { k: "miss", en: "you missed them and want to chat a little", ar: "{وحشتك|وحشك|وحشوكي} وعايزة ترغي {معاها|معاه|معاهم} شوية" },
    { k: "love", en: "you want to know what they love to play", ar: "عايزة تعرفي {بتحب تلعب|بيحب يلعب|بيحبوا يلعبوا} إيه" },
    { k: "animal", en: "you want them to guess which animal makes a sound", ar: "عايزة {تعرف|يعرف|يعرفوا} صوت حيوان هتقلديه", go: "قلّدي صوت حيوان دلوقتي في جملة، واسألي{ها|ه|هم} ده صوت مين", game: "cry" },
    { k: "song", en: "you learned a little song and want to sing it together", ar: "اتعلمتي أغنية وعايزة تغنوها سوا", go: "نادي play بـ game song دلوقتي", need: () => !!(W.FaridaSongs && W.FaridaSongs.ready), game: "song" },   // (a plain yes: talk.js sings at once)
    { k: "move", en: "you learned three new shapes of your eyes today and want to show them", ar: "اتعلمتي النهارده تلات أشكال جديدة بعينيكي وعايزة توريها{لها|له|لهم}", go: "وشك بيعمل الأشكال الجديدة واحد ورا التاني قدام{ها|ه|هم} دلوقتي لوحده: اسألي{ها|ه|هم} عن رأي{ها|ه|هم} فيها في جملة قصيرة مرحة", need: () => !!(W.FaridaMovesSay && W.FaridaMoves && W.Talk && W.Talk.anyMove), run: () => (W.Talk.newShapes ? W.Talk.newShapes() : W.Talk.anyMove("asked")) },
  ];

  // build 126 (Dec 26, he said: «بنته الكبيرة واحدة كبيرة تينيجر عندها 12-13 سنة … ما ينفعش تكلمها زي الصغيرة … لازم تكلميها كأنها حد كبير»): a BIG one
  // (10+, the NAS's kids[pid][2] == 3) is called as a friend of her age: a challenge for her mind, a riddle that needs thinking, a question to argue
  // about, her day. Never «يا قمر»، «زهقانة لوحدي»، letters, numbers, animals' sounds or children's songs.
  const TEEN_LINES = {
    tchal: ["#! عندي تحدي لعقل{ك|ك|كم} محدش في البيت عرف يحله، {تقبليه|تقبله|تقبلوه}؟", "يا #، لقيت مسألة ذكاء جامدة أوي، عايزة أشوف {هتحليها|هتحلها|هتحلوها} في قد إيه. {جاهزة|جاهز|جاهزين}؟",
      "#! أراهن{ك|ك|كم} إن التحدي ده هيوقّف{ك|ك|كم} شوية، {تجربي|تجرب|تجربوا}؟"],
    triddle: ["يا #، عندي لغز صعب بجد، مش من بتوع الصغيرين. {مستعدة|مستعد|مستعدين}؟", "#! فيه لغز قعدت أفكر فيه، {تيجي تشوفي|تيجي تشوف|تيجوا تشوفوا} {هتعرفيه|هتعرفه|هتعرفوه} ولا لأ؟"],
    trather: ["#! عندي سؤال محيرني ومحتاجة رأي{ك|ك|كم} {إنتي|إنت|إنتوا} بالذات، {تسمعيه|تسمعه|تسمعوه}؟", "يا #، سؤال سريع محدش جاوبني عليه إجابة تقنعني، {تجربي|تجرب|تجربوا}؟"],
    tday: ["أهلاً يا #! إيه أخبار يوم{ك|ك|كم}؟ حصل حاجة حلوة في المدرسة؟", "#! إيه أكتر حاجة شغلت دماغ{ك|ك|كم} النهارده؟"],
    tmiss: ["#! بقالي فترة مشفتكيش، أخبار{ك|ك|كم} إيه؟ {احكيلي|احكيلي|احكولي} إيه الجديد.", "أهلاً يا #! كنت عايزة أعرف رأي{ك|ك|كم} في حاجة، {فاضية|فاضي|فاضيين} دقيقة؟"],
    trps: ["#! ماتش حجرة ورقة مقص؟ المرة دي أنا ناوية أكسب{ك|ك|كم} بجد.", "يا #، أنا بقيت بلعب حجرة ورقة مقص بخطة، {تيجي تكشفيها|تيجي تكشفها|تيجوا تكشفوها}؟"],
    tdraw: ["#! {تيجي|تيجي|تيجوا} نرسم حاجة سوا؟ {إنتي تختاري|إنت تختار|إنتوا تختاروا} الفكرة وأنا أكمّل.", "يا #، نفسي نعمل رسمة مع بعض، الفكرة علي{كي|ك|كم}."],
  };
  const teen = (k) => () => (W.FaridaTeen ? W.FaridaTeen[k]() : "");
  const TEEN_THEMES = [
    { k: "tchal", big: 1, en: "you have a real challenge for her mind (a logic or maths puzzle for her age) and dare her to solve it", ar: "عندك تحدي لعقل{ها|ه|هم} على قد سن{ها|ه|هم} وعايزة {تتحديها|تتحداه|تتحديهم}", go: teen("challenge"), need: () => !!W.FaridaTeen },
    { k: "triddle", big: 1, en: "you have a hard riddle that needs real thinking", ar: "عندك لغز صعب بجد ومحتاج تفكير", go: () => (W.FaridaSure && W.FaridaSure.riddle ? W.FaridaSure.riddle() : "قولي لغز صعب يحتاج تفكير دلوقتي على طول، من غير ما تسألي") },
    { k: "trather", big: 1, en: "you want her opinion on a «would you rather» question, as a friend of her age", ar: "عايزة رأي{ها|ه|هم} في سؤال «لو تختاري»", go: teen("rather"), need: () => !!W.FaridaTeen },
    { k: "tday", big: 1, en: "you want to hear how her day and school went, like a friend her age", ar: "عايزة تعرفي يوم{ها|ه|هم} والمدرسة كانوا عاملين إزاي" },
    { k: "tmiss", big: 1, en: "you haven't seen her for a while and want her news", ar: "عايزة تعرفي أخبار{ها|ه|هم}" },
    { k: "trps", big: 1, en: "you want a rock paper scissors match", ar: "عايزة ماتش حجرة ورقة مقص", go: "نادي play بـ game rps دلوقتي من غير ما تقولي اختيارك", need: () => !!W.Rps, game: "rps" },
    { k: "tdraw", big: 1, en: "you want to draw something together, her idea", ar: "عايزة ترسموا حاجة سوا من فكرت{ها|ه|هم}", go: "اسألي{ها|ه|هم} ترسموا إيه، في جملة قصيرة", game: "draw" },
  ];
  /** a person's phone: what is closed from his (kid.js) is never what she calls with */
  const KIND = { story: "story", riddle: "riddle", triddle: "riddle", draw: "draw", tdraw: "draw", read: "q20", rps: "games", trps: "games", spot: "games", hide: "games", play: "games", song: "song" };
  const may = (x) => !(KIND[x.k] && W.FaridaKid && W.FaridaKid.shut && W.FaridaKid.shut(KIND[x.k])) && (!x.need || x.need());
  const ALL_THEMES = THEMES.concat(TEEN_THEMES), thOf = (k) => ALL_THEMES.find((x) => x.k === k);
  /** a big one (10+): talked to as a grown-up friend, never like a small child */
  const bigOf = (pid) => { const k = kidOf(pid); return !!(k && k.big); };
  const GROWN = " هي مش طفلة صغيرة: كلميها زي صاحبة في سنها وبتحترميها، من غير دلع ولا كلام أطفال ولا «يا قمر» ولا حروف وأرقام.";
  const norm = (t) => " " + String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " ";
  const YES = /^ (?:ا?يوه|ايوا|اه+|ماشي|اوكي?|يلا|طبعا|اكيد|موافق\S*|عايز\S*|عاوز\S*|قولي\S*|قوليل\S*|احكي\S*|وريني\S*|غني\S*|ايه|هو ايه|ايه هو|ايه هي|هي ايه|بجد|نعم|يا سلام|طب|طيب) /;
  // build 83: «يلا»، «ماشي»، «عايزة ألعب» and nothing else in it: her game begins at once («عايزة ماما»، «طب أنا جعانة»، «إيه؟» are answered)
  const AGREE = /^ (?:(?:يا|فريده|طب|طيب|ياي|هييه) )*(?:ا?يوه|ايوا|اه+|ماشي|اوكي?|يلا|طبعا|اكيد|موافق\S*|حاضر|عايز\S*|عاوز\S*|نلعب|العب|هلعب|هنلعب)(?: (?:يلا|نلعب|العب|بينا|يا|فريده|ماشي|معاكي|سوا|اللعبه|دي|بقي|اه|ايوه|اوي))* $/;
  // build 100: «عندي فزورة، تيجي تجربي؟»: «قولي»، «آه قوليها»، «إيه هي؟» are a yes as good as «آه» (they were left to Google: the comb again); a yes to the rest («عايزة ألعب»: «قولي») isn't
  const TELL = /^ (?:(?:يا|فريده|طب|طيب|ياي|هييه|ها|اه+|ا?يوه|ايوا|يلا|ماشي|حاضر) )*(?:قولي|قوليها|قوليه|قوليلي|قوليلنا|قوليهالي|قوليهالنا|هاتي|هاتيها|سمعيني|سمعينا|وريني|ورينا|(?:ايه|مين) (?:هي|هو)|(?:هي|هو) (?:ايه|مين))(?: (?:يا|فريده|بقي|يلا|دلوقتي|بسرعه|كده|سامعاكي|سامعك|واحده|حلوه))* $/, TOLD = /^(?:riddle|spot|animal)$/;
  const book = (k) => { try { return W.FaridaRiddles ? W.FaridaRiddles[k]() : ""; } catch (e) { return ""; } };
  const NO = / (?:مش (?:عايز\S*|عاوز\S*|فاضي\S*|دلوقتي|وقته)|بعدين|مشغول\S*|مستعجل\S*|ورايا|ماشي(?:ه)? (?:عشان|علشان)|سيبيني|بس بقي|(?:عايز\S*|عاوز\S*|لازم|هقوم|قايم\S*) (?:اروح|هروح|نروح|هنروح|امشي|همشي|نمشي|انزل|هنزل|ننزل|اطلع|هطلع|ادخل|هدخل|رايح|رايحه|رايحين|نازل|نازله|نازلين)|(?:اروح|هروح|نروح|هنروح|امشي|همشي|نمشي|انزل|هنزل|ننزل|اطلع|هطلع|ادخل|هدخل|رايح|رايحه|رايحين|نازل|نازله|نازلين) (?:العب|نلعب|اكل|ناكل|انام|ننام|اذاكر|المدرسه|الحمام|عند|لماما|لبابا)) /;
  const MORE = /^ (?:(?:يا|فريده|طب|طيب|يلا|لا|اه|ايوه|هيه|ياي) )*(?:كمان|تاني|غيرها|غيره|واحده (?:تانيه|كمان)|مره (?:تانيه|كمان)|عايز\S* (?:كمان|تاني)|كملي) /;   // «كمان واحدة»: the same again (told to chat, she had nothing to say: an empty turn)
  // something she is to do with a tool, or a story to tell: told to chat, she talked about the dinosaur and drew none
  const ORDER = / (?:ارسم\S*|نرسم|لوني|شغل\S*|هات(?:ي|يلي|يلنا)?|العب\S*|نلعب|غن(?:ي|يلي|يلنا)|نغني|احك\S*|حكايه|حدوته|صور(?:يني|ينا|ي)|افتح\S*|اقفل\S*|وريني|ورينا|اعمل\S*|قلد\S*|فزوره|نكته|كرتون|كارتون|فيلم|اتفرج|قولي(?:لي|لنا)) /;
  const HURT = / (?:وقعت|اتعور\S*|متعور\S*|بيوجع\S*|بتوجع\S*|وجعان\S*|واجعن\S*|تعبان\S*|ضرب(?:ني|وني|تني)|زعق\S*|زعلان\S*|بعيط|عيطت|خايف\S*|كسرت|اتكسر\S*|ما?تقوليش|متقوليش|ماما هتزعل|بابا هيزعل|محدش يعرف) /;

  const P = W.FaridaPlug, S = { kids: {}, last: 0, grownAt: 0, q: [], qT: null, th: {}, ln: {}, nn: 0, nc: 0, under: false, day: "", n: null, why: "", cfg: CFG };
  const now = () => (P && P.clock ? P.clock().getTime() : Date.now()), can = (id) => { try { return !!(W.FaridaGames && W.FaridaGames.GAMES[id].can()); } catch (e) { return false; } };
  function counts() { const d = new Date(now()).toDateString(); if (S.day !== d || !S.n) { S.day = d; S.n = { c: 0, a: 0, u: 0, h: 0, all: 0, known: 0, kid: 0, brief: 0, who: 0 }; } return S.n; }
  function load() { try { const o = JSON.parse(W.localStorage.getItem(KEY) || "null"); if (o) { S.kids = o.kids || {}; S.th = o.th || {}; S.ln = o.ln || {}; S.nn = o.nn || 0; S.nc = o.nc || 0; S.day = o.day || ""; S.n = o.n || null; for (const k in S.kids) S.kids[k].seen = S.kids[k].seen || 0; } } catch (e) {} }
  function save() { try { const k = {}; for (const id in S.kids) { const x = S.kids[id]; k[id] = { next: x.next || 0, un: x.un || 0, at: x.at || 0, seen: x.seen || 0, asked: (x.asked || []).slice(-6), bdDay: x.bdDay }; } W.localStorage.setItem(KEY, JSON.stringify({ kids: k, th: S.th, ln: S.ln, nn: S.nn, nc: S.nc, day: S.day, n: S.n })); } catch (e) {} }
  const kidOf = (pid) => { try { return W.Mind && W.Mind.kid ? W.Mind.kid(pid) : null; } catch (e) { return null; } };
  const T = () => W.Talk || {}, st = () => T().S || {};

  /** may she call now? → "" or what holds her back */
  function held(k, t) {
    const s = st(), tune = s.tune || {}, ui = W.FaridaUI;
    if (tune.greet === false || tune.pals === false) return "off";
    if (W.Shush && W.Shush.silent) return "silent"; if (W.Ears && W.Ears.muted) return "mic"; if (W.FaridaAsleep) return "screen off"; if (P.night && P.night()) return "night";
    if (W.Mind && W.Mind.place && W.Mind.place() !== "home") return "away";
    if (!P.policy("greet", { role: "family", kind: "pals" })) return "calm";
    if (s.test || W.FaridaRec) return "test"; if (s.asleep && s.sleepWhy !== "talk over") return "asleep";   // (his phone's «نامي», the light off: her sleep is his)
    if (!T().hello || (T().state && T().state !== "idle") || s.hunch || (T().writing && T().writing())) return "talk";
    if (t - (s.endAt || 0) < CFG.after && s.endAt) return "just talked";
    if (S.under || (ui && ui.mode && !/^(?:face|clock|weather)$/.test(ui.mode))) return "screen";
    if ((W.Rps && (W.Rps.busy || W.Rps.hiding)) || (W.Draw && W.Draw.busy) || (W.Photo && W.Photo.busy) || (W.Kids && W.Kids.open)) return "busy";
    if (T().health && T().health()) return "voice";
    if (W.FaridaCarry && W.FaridaCarry.due()) return "a message";   // build 110: first what was left with her for who stands there
    if (t - S.last < CFG.between) return "a minute";
    if (t < (k.next || 0)) return "later";
    if (k.called && t - (k.at || 0) < CFG.stays) return "stays";
    return "";
  }
  /** somebody she knows is in front (each look of hers) */
  function seen(e) {
    if (!e) return; const t = now();
    if (e.who === "owner") { S.grownAt = t; return; }
    if (e.who !== "known") return; const kid = kidOf(e.pid); if (!kid) { S.grownAt = t; return; }
    const k = S.kids[e.pid] || (S.kids[e.pid] = { next: 0, un: 0, at: 0, seen: 0 });
    if (!(t - k.seen < CFG.away)) { k.called = false; counts().kid++; k.held = false; }
    k.seen = t; k.name = e.name; k.g = kid.g; k.nick = kid.nick || ""; k.big = kid.big ? 1 : 0;
    const why = held(k, t); if (why) { S.why = why; if (!k.held && !k.called && !/^(?:stays|later)$/.test(why)) { k.held = true; counts().h++; } return; }
    if (!S.q.includes(e.pid)) S.q.push(e.pid);
    if (S.qT) return; S.qT = setTimeout(() => { S.qT = null; callNow(); }, CFG.gather);
    try { if (W.Face && !W.Face.sleeping) { W.Face.set("joy", 2600); W.Face.bounce(); } } catch (x) {}   // her face knows the child at once
  }
  /** what she calls with: the child's own news first (what the last chats left her to ask), then the one used longest ago */
  const readToday = (id) => { try { return !!(W.FaridaRead && W.FaridaRead.played && W.FaridaRead.played(id)); } catch (e) { return false; } };
  /** build 124: today is the child's own day and she hasn't said it yet: that comes before anything, by name */
  function bdayOf(ids) {
    const day = new Date().toDateString(), i = ids.find((x) => { const b = S.kids[x].bdDay !== day && W.Mind && W.Mind.bday && W.Mind.bday(x); return b && !b.days; }); if (!i) return null;
    const k = S.kids[i], n = k.nick || k.name; return { k: "bday", id: i, day, line: gx("كل سنة و{إنتي طيبة|إنت طيب|إنتوا طيبين} يا # ! النهارده عيد ميلادك، نفسك في إيه؟", k.g === 1 ? 1 : 0).replace("# ", n), en: "today is " + k.name + "'s birthday: congratulate and ask for a wish", ar: "النهارده عيد ميلاد " + k.name + ": هنّي وغنّي لو حب" };
  }
  function theme(k, id) {
    const asks = ((W.Mind && W.Mind.asks && W.Mind.asks(id)) || []).filter((a) => a && !(k.asked || []).includes(a));
    if (asks.length && k.lastTh !== "ask") return { k: "ask", ask: asks[0], en: "you want to ask: «" + asks[0] + "»", ar: "عايزة تسألي: «" + asks[0] + "»" };
    // a child of the kindergarten: his wish of Dec 24, once a visit (two hours): after the child's own news, and not on a day she has played a round of it already (then the others as ever)
    if (k.big || bigOf(id)) {   // build 126: a big one: her own themes, a challenge one call in three
      S.nc = (S.nc || 0) + 1; if (S.nc % 3 === 1 && k.lastTh !== "tchal" && W.FaridaTeen) return TEEN_THEMES[0];
      const l = TEEN_THEMES.filter((x) => may(x) && x.k !== k.lastTh), top = Math.min(...l.map((x) => S.th[x.k] || 0)), old = l.filter((x) => (S.th[x.k] || 0) === top);
      return old[Math.floor(Math.random() * old.length)];
    }
    const y = W.Mind && W.Mind.kid && W.Mind.kid(id); if (y && y.kg && can("read") && k.lastTh !== "read" && !(now() - (k.readAt || -1e12) < 120 * MIN) && !readToday(id)) { k.readAt = now(); return THEMES.find((x) => x.k === "read"); }
    S.nc = (S.nc || 0) + 1; if (S.nc % 3 === 1 && k.lastTh !== "play" && may({ k: "play" })) return THEMES.find((x) => x.k === "play");   // «تعالي العبي معايا»: his own words, one call in three
    const l = THEMES.filter((x) => may(x) && x.k !== k.lastTh && x.k !== "play"), top = Math.min(...l.map((x) => S.th[x.k] || 0)), old = l.filter((x) => (S.th[x.k] || 0) === top);
    return old[Math.floor(Math.random() * old.length)];
  }
  /** measured Dec 23 on her voice (68 calls, made-up names): «two little sentences, the second one is the question» 12 of 12 for one child («… عاملة إيه؟ تيجي نرسم
   *  سوا حاجة حلوة؟»; «call the name twice and in the same breath …» stopped after the name 4 times in 12); for a few of them the other way round: 4 of 4 and 1 of 4 */
  function textOf(ids, th) {
    const l = ids.map((i) => S.kids[i]), n = l.map((k) => k.name), many = l.length > 1, g = many ? 2 : l[0].g === 1 ? 1 : l[0].g === 0 ? 0 : null, x = g === 1 ? "her" : g === 0 ? "him" : "them", he = g === 1 ? "she stops and chats" : g === 0 ? "he stops and chats" : "they stop and chat";
    const mind = " What is on your mind: " + th.en + ". No tool, just say it.)";
    const big = l.every((k) => k.big), mind2 = big ? mind.replace(" No tool", GROWN_EN + " No tool") : mind;
    if (big) { const mine = th.line || (g == null ? "" : lineOf(l, th, g)); if (mine) return { call: true, line: mine, text: "قولي بصوتك الجملة دي زي ما هي يا فريدة: «" + mine + "»", again: ["(قولي بصوتك دلوقتي على طول: «" + mine + "» وبس.)\n\nفريدة، قوليها!", bigText(n, x, many, th, mind2).text] }; return bigText(n, x, many, th, mind2); }
    const mine = th.line || (g == null ? "" : lineOf(l, th, g)); if (mine) { const y = freeText(n, x, he, many, th, mind); return { call: true, line: mine, text: "قولي بصوتك الجملة دي زي ما هي يا فريدة: «" + mine + "»", again: ["(قولي بصوتك دلوقتي على طول: «" + mine + "» وبس.)\n\nفريدة، قوليها!", y.text] }; }
    return freeText(n, x, he, many, th, mind);
  }
  /** what she calls with, whole: the line of this theme said longest ago, with the child's pet name two times in three */
  function lineOf(l, th, g) {
    const all = LINES[th.k] || TEEN_LINES[th.k]; if (!all) return ""; let b = 0; all.forEach((_, i) => { if ((S.ln[th.k + i] || 0) < (S.ln[th.k + b] || 0)) b = i; }); S.ln[th.k + b] = now(); S.nn = (S.nn + 1) % 3000;
    const who = l.map((k) => (k.nick && S.nn % 3 ? k.nick : k.name)).join(" و"); return gx(all[b], g).replace(/#/g, who).replace("@", th.ask || "").trim();
  }
  const GROWN_EN = " She is no little child: talk to her as a friend of her own age whom you respect, never baby talk, pet words like «يا قمر», letters or numbers.";
  /** build 126: a big one's call in her own words */
  function bigText(n, x, many, th, mind) {
    return { call: true, text: "(" + n.join(" and ") + (many ? ", the older children of this house and your friends, are" : ", an older child of this house (about 12) and your friend, is") + " walking past you right now. Greet " + x + " by name like a friend of the same age, in one easy sentence, and ask " + x + " one short question that a teenager likes to answer." + mind,
      again: ["(" + n.join(" و") + " معدّي" + (many ? "ين" : "") + " من قدامك دلوقتي. سلّمي بالاسم زي صاحبة في نفس السن، وكمّلي على طول بسؤال قصير يحب يرد عليه حد في سن" + (many ? "هم" : "ها") + "." + GROWN + ")"] };
  }
  /** her own words for it (nobody said whether it is a girl or a boy; or the line above came back empty twice) */
  function freeText(n, x, he, many, th, mind) {
    if (many) return { call: true, text: "(" + n.join(" and ") + ", children of this house and your little friends, are walking past you right now. Call out to them happily by their names, and in the same breath one short question that makes them stop and chat with you." + mind,
      again: ["(" + n.join(" و") + " من ولاد البيت معدّيين من قدامك دلوقتي. نادي أساميهم بفرحة، وكمّلي على طول بسؤال صغير يخليهم ييجوا يرغوا معاكي. اللي في بالك: " + gx(th.ar, 2) + ".)"] };
    return { call: true, text: "(" + n[0] + ", a child of this house and your little friend, is walking past you right now and will be gone in a moment. Call " + x + " by the name «" + n[0] + "», happily, and ask " + x + " something short right away so that " + he + " with you: two little sentences in Egyptian, and the second one is the question." + mind,
      again: ["(" + n[0] + ", a child of this house and your little friend, is walking past you right now. Say one whole happy sentence that begins with calling " + x + " «يا " + n[0] + "» and goes on, without a stop, to a short question that makes " + x + " come and chat with you." + mind] };
  }
  /** her call said the name and stopped there («زياد زياد،»): what she is told to say next; "" when it was whole */
  function unfinished(said) {
    const s = st(), o = s.openO && s.openO.pal, w = String(said || "").replace(/[^\p{L}\p{M}\p{N}\s؟?]/gu, " ").trim(); if (!o || !w || /[؟?]/.test(w) || w.split(/\s+/).length > 4) return "";
    const th = thOf(o.th), l = o.ids.map((i) => S.kids[i]).filter(Boolean), g = l.length > 1 ? 2 : l[0] && l[0].g === 1 ? 1 : l[0] && l[0].g === 0 ? 0 : 2;
    return "(" + (l.map((k) => k.name).join(" و") + gx(" {وقفت وبصتلك|وقف وبصلك|وقفوا وبصولك}: اسألي{ها|ه|هم} دلوقتي على طول سؤال صغير {ترد|يرد|يردوا} علي{ها|ه|ه}، في جملة كاملة.", g)) + (th ? " اللي في بالك: " + gx(th.ar, g) + "." : "") + (l.length && l.every((k) => k.big) ? GROWN : "") + ")";
  }
  async function callNow() {
    const t = now(), ids = S.q.splice(0).filter((i) => S.kids[i] && !held(S.kids[i], t)).slice(0, 3); if (!ids.length) return false;
    const F = W.Faces, q = F && F.S && F.S.greetQ;
    if (q && q.length) {   // a grown-up came in with them and is about to be greeted: one hello to all of them
      for (const i of ids) { const p = (F.people || []).find((x) => x.id === i), k = S.kids[i]; if (p && !q.includes(p)) q.push(p); k.called = true; k.at = t; k.next = t + CFG.chat; } S.last = t; save(); return true;
    }
    const k0 = S.kids[ids[0]], th = bdayOf(ids) || theme(k0, ids[0]), x = textOf(ids, th); S.last = t; for (const i of ids) { const k = S.kids[i]; k.called = true; k.at = t; k.was = k.next || 0; k.next = t + CFG.alone; } save();
    let ok = false; try { ok = await T().hello(x, { wait: CFG.wait, pal: { ids, th: th.k } }); } catch (e) { P.err && P.err(e, "pals"); }
    if (!ok) { counts().h++; S.last = t - CFG.between + 15000; for (const i of ids) { S.kids[i].called = false; S.kids[i].next = S.kids[i].was; } save(); return false; }
    counts().c++; S.th[th.k] = t; k0.lastTh = th.k; if (th.day) S.kids[th.id].bdDay = th.day; if (th.ask) k0.asked = (k0.asked || []).concat(th.ask).slice(-6); save();
    try { W.FaridaDiag && W.FaridaDiag.log && W.FaridaDiag.log("pals: called (" + ids.length + ", " + th.k + ")"); } catch (e) {}
    return true;
  }
  /** build 98: who was in this talk: whom she saw, and whom she was sure to hear (voices.js), seen or not */
  const inTalk = (s) => { let h = []; try { h = W.FaridaVoices ? W.FaridaVoices.heard() : []; } catch (e) {} return (s.trWho || []).concat(h); };
  /** a talk is over: did the child answer? */
  function closed(e) {
    const s = st(), t = now(), o = s.openO && s.openO.pal, why = (e && e.why) || "";
    if (o) {
      for (const i of o.ids) { const k = S.kids[i]; if (!k) continue; k.un = e.real ? 0 : e.heard ? (k.un || 0) + 1 : k.un || 0; k.next = t + (e.real ? CFG.chat : !e.heard ? CFG.unheard : k.un >= 2 ? CFG.twice : CFG.alone); if (!e.heard && !e.real) k.called = false; }
      const n = counts(); if (e.real) n.a++; else if (e.heard) n.u++; else n.h++; save(); return;
    }
    if (why === "not her name" || !e || !e.real) return;
    for (const i of inTalk(s)) if (kidOf(i)) { const k = S.kids[i] || (S.kids[i] = { seen: 0, at: 0 }); k.un = 0; k.called = true; k.at = t; k.next = Math.max(k.next || 0, t + CFG.chat); }   // a child who called her and had a chat
  }
  /** a face left: how many pass, how many she knew, how many were too short or not clear (heartbeat `pas`: is it she who is slow, or nobody passed?) */
  function passed(e) { const n = counts(); n.all++; if (e.pid) n.known++; else if (!e.n || e.ms < 700) { n.brief++; const k = e.ms < 700 ? "quick" : e.w && e.w < 40 ? "small" : "turned"; n[k] = (n[k] || 0) + 1; } else n.who++; }
  /** page 53: the «too short or not clear» ones, by why (heartbeat `pab`): gone in under .7 s . small, so far away . near and turned away or dark. What a fix must move: each has another cure */
  const brief = () => { const n = counts(); return [n.quick || 0, n.small || 0, n.turned || 0].join("."); };

  /** the child she is chatting with → {name, g, many} or null. In a talk she opened by calling a child: that child, a grown-up beside them or not;
   *  in any other: only a child she sees right now, with no grown-up seen for a minute nor in this talk (their father calls her from the sofa) */
  function friend() {
    const s = st(), t = now(), o = s.openO && s.openO.pal; if (!P || (T().state || "idle") === "idle") return null;
    const l = Object.keys(S.kids).filter((i) => S.kids[i].name && kidOf(i)), near = (i, ms) => t - S.kids[i].seen < ms; let who = l.filter((i) => near(i, MIN));
    if (!o) { if (t - S.grownAt < MIN || inTalk(s).some((i) => !kidOf(i))) return null; who = who.filter((i) => near(i, 8000)); }
    else if (t - S.grownAt < 10000) { if (!o.ids.some((i) => l.includes(i) && near(i, 20000))) return null; who = who.filter((i) => o.ids.includes(i) || near(i, 5000)); }
    if (!who.length) return null; const k = who.map((i) => S.kids[i]);
    return { name: k.map((x) => x.name).slice(0, 3).join(" و"), nick: k.length === 1 ? k[0].nick || "" : "", g: k.length > 1 ? 2 : k[0].g === 1 ? 1 : k[0].g === 0 ? 0 : 2, many: k.length > 1, big: who.every((i) => !!S.kids[i].big || bigOf(i)) };
  }
  /** build 83: she called them to play and the child's first words say yes: the game she called with ("next" = whichever's turn it is), "" = no game (games.js wants()) */
  function agreed(txt) {
    const s = st(), o = s.openO && s.openO.pal, th = o && thOf(o.th), t = norm(txt); if (!th || !th.game || !friend() || HURT.test(t) || NO.test(t)) return "";
    if (o.played || o.did || (s.answers || 0) - (s.answers0 || 0) > 2 || !(AGREE.test(t) || (TOLD.test(th.k) && TELL.test(t)))) return ""; return th.game;
  }
  /** the line before a child's words (20 whole talks on Google, Dec 23: a friend's short answer and one light question kept the chat going; told nothing
   *  she ended with «مع السلامة» or answered like a clerk). «» = she needs none: something to do is told as such, by sure.js or by her tools */
  function line(txt) {
    const f = friend(); if (!f) return ""; const t = norm(txt), s = st(), o = s.openO && s.openO.pal, th = o ? thOf(o.th) : null, first = o && (s.answers || 0) - (s.answers0 || 0) <= 1;   // (his first words after her call; asked twice for the same words: early, and when they are whole)
    const who = f.name + (f.nick && !f.big ? " (دلع" + (f.g === 1 ? "ها " : "ه ") + f.nick + ")" : f.big ? "" : gx(" {الصغيرة|الصغير|}", f.g)), say = (x) => "(" + (who + gx(x, f.g)).replace(/ +/g, " ") + (f.big ? GROWN : "") + ")\n\n";   // (build 126: a big one: no pet name, no «الصغيرة»)
    if (HURT.test(t)) return say(" {زعلانة أو حصلها|زعلان أو حصله|زعلانين أو حصلهم} حاجة: طبطبي علي{ها|ه|هم} بحنان في جملة، وقولي{لها تقول|له يقول|لهم يقولوا} لماما أو بابا.");
    if (NO.test(t)) return say(" مش {فاضية|فاضي|فاضيين} دلوقتي: قولي{لها|له|لهم} ماشي بحب في جملة كاملة وإنك {مستنياها|مستنياه|مستنياهم}، من غير سؤال.");
    if (th && th.go && (first && YES.test(t) || o.did && MORE.test(t))) { const again = o.did && !first; o.did = true; if (th.run && o.ran !== t) { o.ran = t; try { th.run(); } catch (e) {} } return say((again ? " {عايزة|عايز|عايزين} كمان: " : " {موافقة|موافق|موافقين}: ") + (typeof th.go === "function" ? th.go() : th.go) + "."); }
    const tw = f.big && W.FaridaTeen ? W.FaridaTeen.wants(txt) : "";   // build 126: «عايزة تحدي»، «لو تختاري…»: one from her own book, with its answer for Google to judge
    if (tw) return say(" {عايزة|عايز|عايزين} " + (tw === "challenge" ? "تحدي لعقل{ها|ه|هم}: " : "سؤال ترغوا فيه: ") + W.FaridaTeen[tw]() );
    if (ORDER.test(t)) return say(" {بتطلب|بيطلب|بيطلبوا} منك حاجة: اعمليها دلوقتي على طول، بالأداة بتاعتها لو ليها أداة، وقولي معاها جملة قصيرة مرحة.");
    if (f.big) return say(" {بتكلمك|بيكلمك|بيكلموكي}: ردّي زي صاحبة في نفس السن، بجملة قصيرة ذكية فيها رأيك، وبعدها سؤال واحد يحب يرد عليه حد في سن{ها|ه|هم}.");
    return say(" {بتكلمك|بيكلمك|بيكلموكي}: ردّي زي {صاحبتها|صاحبه|صاحبتهم} بجملة قصيرة مرحة، وبعدها سؤال واحد خفيف عشان تفضلوا ترغوا.");
  }

  const mine = (pid) => !!(P && !P.stub && kidOf(pid));   // faces.js: this one is a child, no hello of 30 minutes
  const hb = () => { const n = counts(); return [n.c, n.a, n.u, n.h].join("."); }, passes = () => { const n = counts(); return [n.all, n.known, n.kid, n.brief, n.who].join("."); };
  /** a child of the house in front of her now? (fx.js: her own little moves) */
  const near = (ms) => { const t = now(); return Object.keys(S.kids).some((i) => t - S.kids[i].seen < ms && kidOf(i)); };
  /** a child who is hurt or sad, or wants to go: no funny shape now (talk.js kidShape) */
  const calm = (txt) => { const t = norm(txt); return HURT.test(t) || NO.test(t); }, hurt = (txt) => HURT.test(norm(txt));   // (hurt: what hurts only, without the no's: a long sentence with «بعدين» in it is no «leave me», talk.js hurts())
  W.FaridaPals = { S, THEMES, LINES, TEEN_THEMES, TEEN_LINES, calm, hurt, friend, line, agreed, unfinished, mine, near, hb, passes, brief, held, seen, closed, passed, callNow, textOf, cfg: CFG, reload: load };
  if (!P || P.stub) return;
  load();
  P.on("seen", seen); P.on("close", closed); P.on("passed", passed);
  P.on("pause", () => { S.under = true; }); P.on("resume", () => { S.under = false; });
})(typeof window === "undefined" ? globalThis : window);
