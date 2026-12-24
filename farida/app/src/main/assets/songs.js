// Farida sings with the children (he said, Dec 23: «تتعلم تغني مقاطع من اغاني زي if you haby and you know it و حجات كده للاطفال»).
// A song is one sound made at home (farida/tools/songs/make.py: her singing voice, the band, the claps on the beat) and its page in songs/book.js: when each
// word is sung, where the claps are, which picture belongs to which verse. Here a song is chosen and played, its words light up under her eyes, her hands clap.
//   FaridaSongs.asked(text)      what they want from her: null | {id} | {id: "", more} | {id, same} | {list} | {stop}
//                                (it hears every sentence, before the other parts: another wish after a song, a joke say, takes «كمان واحدة» with it)
//   FaridaSongs.start(id, why)   what she says before it, {id, title, line, dur}, while its sound is got ready; null when she can't (.no says why). why "asked" = by voice
//   FaridaSongs.go()             she sings it now → true when the sound has begun, false when nothing came of it (.no says why; nothing is left on the screen either)
//   FaridaSongs.play(id, why)    both · .stop(why) · .on · .now() · .list() · .ready · .hb() today: sung to the end . begun . asked for by voice
//   FaridaSongs.talk.over(id, full, why)   set by talk.js: once for every song that was heard, a moment after its end (never inside stop() itself)
// What is seen follows the sound's own clock, never a timer of its own: a page that stood still for a moment comes back in its right place.
(function (W) {
  "use strict";
  const D = W.document, P = W.FaridaPlug, KEY = "faridaSongs", AGAIN = 90000, IN = "cubic-bezier(.22,1,.36,1)", OUT = "cubic-bezier(.5,0,.75,0)";
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wait = (ms, v) => new Promise((ok) => setTimeout(() => ok(v), ms)), sec = () => W.performance.now() / 1000;
  const diag = (e, where) => { try { if (W.FaridaDiag && W.FaridaDiag.add) W.FaridaDiag.add("songs", e, where); } catch (x) { /* fine */ } };

  let next = null, cur = null, no = "", lastId = "", overAt = -1e12, askedAt = -1e12;   // got ready · being sung · why she can't · the last one, and when it was over
  const fingers = new Map(); let tillUp = 0;   // the touches that are the song's, not the page's (true: the page saw it come); and till when a new one is

  // ---- the book, and what she remembers: when each was sung last, how many today
  const good = (s) => !!(s && s.id && s.file && Array.isArray(s.lines) && s.lines.length && s.lines.every((l) => l && Array.isArray(l.w) && l.w.length));
  let from = null, songs = [], M = null;
  const book = () => { if (W.FaridaSongBook !== from) { from = W.FaridaSongBook; songs = (Array.isArray(from) ? from : []).filter(good); } return songs; };
  function mem() {
    if (M) return M; let m = null; try { m = JSON.parse(W.localStorage.getItem(KEY) || "null"); } catch (e) { /* a broken note: a new one */ }
    m = m && typeof m === "object" ? m : {}; return (M = { t: m.t || {}, v: +m.v || 0, day: m.day || "", n: Array.isArray(m.n) && m.n.length === 3 ? m.n : [0, 0, 0] });
  }
  const keep = () => { try { W.localStorage.setItem(KEY, JSON.stringify(mem())); } catch (e) { /* only for this time */ } };
  function today() { const d = new Date(X.clock()), k = d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(), m = mem(); if (m.day !== k) { m.day = k; m.n = [0, 0, 0]; } return m.n; }
  /** the one sung longest ago first; those never sung before all: the Arabic ones, in the order of the book */
  /** a song whose sound couldn't be had isn't tried again for ten minutes, two in a row and none is: her own voice sings two lines of it then (talk.js) */
  const LOST_MS = 10 * 60000, lost = {}; let miss = 0; const there = (s) => !(lost[s.id] > X.clock()) && !(miss > 1 && lost.all > X.clock());
  function order(all) { const t = mem().t; return book().filter((s) => all || there(s)).map((s, i) => [+t[s.id] || 0, s.lang === "ar" ? 0 : 1, i, s]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]).map((x) => x[3]); }

  /** what she says before it: another way each time; {one child|a few, or nobody she knows}, the title as it is */
  const SAY = ["يلا نغني سوا: {t}!", "{غني|غنوا} معايا: {t}!", "عندي أغنية حلوة أوي: {t}!", "واحد، اتنين، تلاتة: {t}!"];
  function say(s) {
    let f = null; try { f = W.FaridaPals && W.FaridaPals.friend ? W.FaridaPals.friend() : null; } catch (e) { /* nobody */ }
    const m = mem(), l = SAY[m.v % SAY.length], one = !!f && !f.many && f.g !== 2; m.v = (m.v + 1) % SAY.length; keep(); return l.replace(/\{([^|{}]*)\|([^|{}]*)\}/g, one ? "$1" : "$2").replace("{t}", s.title);
  }

  // ---- what do they want? (a child's words as Google writes them: no marks, all alefs and yaas one)
  const flat = (t) => " " + String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().replace(/(\p{L})\1{2,}/gu, "$1").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " ";
  const word = (s) => new RegExp("(?<= )(?:" + s + ")(?= )", "u"), whole = (s) => new RegExp("^ (?:" + s + ") $", "u");
  /** words that change nothing: her name, «يلا»، «ممكن»، «لو سمحتي»، «بعد إذنك» … */
  const FILL = / (?:يا (?:فريده|فريد|حبيبتي|حبيبه قلبي|قلبي|قمر|عسل|روحي)|فريده|فريد|farida|يلا|يالا|ياللا|طب|طيب|بقي|ممكن|لو سمحتي|لو سمحت|من فضلك|بعد اذنك|بليز|please|معلش|اوكي|ok|okay|ايوه|اه|hey)(?= )/gu;
  const bare = (t) => { const b = t.replace(FILL, ""); return b.trim() ? b : " "; };
  const SONG = "(?:اغنيه|اغنيا|اغنيتين|غنوه|اغاني|اغنيات|سونج|songs?)", WANT = "(?<!(?:مش|موش|مو|ما) )(?:عايز\\S*|عاوز\\S*|حابه|حابين|نفسي|محتاج\\S*)", KIDS = "(?: (?:للاطفال|اطفال|للعيال|عيال|للبنات|للولاد|بتاعه الاطفال|بتاعت الاطفال))";
  const GIVE = "(?:" + WANT + "|هاتي|هاتيلي|هاتيلنا|قولي|قوليلي|قوليلنا|سمعيني|سمعينا|سمعونا|اسمعيني|اسمعينا|سمعيلي|سمعيلنا|اديني|ادينا|اعمليلي|اعمليلنا|اختاري|اختاريلنا|بتعرفي|تعرفي|(?<=^ (?:هو )?(?:انتي )?)(?:حافظه|فاكره))";   // («أنا حافظة أغنية»: the child has one to sing)
  /** up to three words between «عايزة» and «أغنية», none of them something else to do with a song («عايزة أشغل أغنية»، «أكتب»، «أتعلم») */
  const TILL = "(?:(?!(?:[ان]شغل|[ان]نزل|[ان]حفظ|[ان]كتب|[ان]بعت|[ان]تعلم|[ان]سجل|[ان]غير|[ان]قفل|[ان]وطي|[ان]علي|[ان]دور|[ان]عمل|[ان]قول|اوريكي|الاقي|اشتري|اجيب) )\\S+ ){0,3}?", PLAY = "(?:شغلي|شغليلي|شغليلنا|شغل|افتحي|افتحيلي|حطي|حطيلي|play)";
  /** … and never before these: «غني أوي»، «غني ومبسوط»، «غني بالفيتامينات» */
  const RICH = "(?! (?:اوي|جدا|عن|عنده|بس مش|ولا فقير|و(?:فقير|عنده|معاه|مبسوط|سعيد|كريم|بخيل|طيب|مشهور|متكبر)|بال(?!انج|عربي|مصري|راحه)\\S+)(?= ))";
  const ASK = [
    // «غنيلي»، «هتغنيلنا»: to me, to us: nobody says it of himself («ماما هتغنيلي» is not to her). «غن لي»، «اغني لي» are Google's spellings of it
    word("(?:و|ف)?(?:غنيلي|غنيلنا|غنيلينا|غنيليا|اغنيلي|غنيلها|غنيله|غنيلهم|غنولي|غنولنا|غنيها|غنيهالي|غنيهالنا|(?:غن|اغني) (?:لي|ليا|لنا|لينا|معايا|معانا))"),
    word("(?<!ل?(?:ماما|بابا|تيته|جدو|خالتو|عمتو|طنط|المس|ميس|هي|اختي|البنت|هو) (?:\\S+ )?)(?:ما)?(?:تغنيلي|تغنيلنا|تغنيلينا|هتغنيلي|هتغنيلنا|هتغنيلينا|تغنيهالي|تغنيهالنا)"),
    // «غني» is also «rich»: only as the first word, or with what to sing after it
    new RegExp("^ (?:و|ف)?غني(?= )" + RICH, "u"),
    word("(?<!(?:هو|انا|ده|راجل|كان|واحد|عمو) )(?:و|ف)?غني (?:لي|ليا|لنا|لينا|ليها|معايا|معانا|حاجه|واحده|سوا|اي|" + SONG + ")"),
    // «يلا نغني»، «عايزاكي تغني»، «بتعرفي تغني»، «إيه رأيك نغني»، «عايزة أغني»
    /^ (?:انتي )?(?:(?:مش )?هتغني|تغني|نغني|هنغني)(?= )/u, word("(?:تقدري|بتقدري|تعرفي|بتعرفي|ينفع|تعالي|تعالوا|تحبي|رايك|ما|قومي|انتي مش) (?:\\S+ ){0,2}?(?:هتغني|تغني|نغني)"), word("(?:(?:وريني|ورينا|سمعيني|سمعينا)(?: (?:صوتك|ازاي|كده|انتي?|وانتي?))*|[ان]سمعك(?: وانتي?)?) ب?تغني"),
    word(WANT + " (?:\\S+ )?(?:اغني|نغني)"), word("(?<!(?:مش|موش) )(?:عايزاكي|عايزك|عاوزاكي|عاوزك|عايزينك|نفسي) (?:\\S+ )?تغني"),
    // «عايزة أغنية»، «سمعينا أغنية»، «قوليلي غنوة»، «أغنية»، «شغلي أغنية للأطفال» (without a word of children it is the house's music)
    word(GIVE + " " + TILL + "(?:" + SONG + "|غنيه)"), whole(SONG + "(?: (?:" + SONG + "|كمان|تانيه|واحده|حلوه|صغيره|قصيره|بس|سوا)|" + KIDS + ")*"), word(PLAY + " (?:\\S+ ){0,2}?" + SONG + KIDS),
    // «sing twinkle», «can you sing», «I want a song»; «سينج» as Google hears it in Arabic
    /^ (?:كان يو |ليتس |لتس )?(?:sing|سينج|سنج|سينغ)(?= )/u, word("(?:(?:can|could|will|would) (?:you|we)|you to|let (?:s|us|me)|i want to|i wanna) (?:\\S+ )?sing"), word("(?:want|give|another|one|need) (?:\\S+ ){0,2}?songs?"),
  ];
  // these ask only together with a song of hers: «شغلي أغنية النجمة»، «عايزة الأغنية بتاعة التعلب»، and «أنا زهقانة غني نجمة»: its name right after «غني» (not «راجل غني عنده غيط»، «عمو سالم غني»)
  const NAMED = [word("(?:" + PLAY + "|" + GIVE + ") " + TILL + "(?:ال)?" + SONG)], SING = word("(?:و|ف)?غني" + RICH), TITLED = new RegExp("^ (?:ال)?" + SONG + " ", "u");
  /** the TV's and the speaker's music, singers, talk about songs, another time: not hers to sing. For sleep she sings softly herself (sure.js) */
  const NEVER = word("(?:ال|لل|بال|عال)?(?:تلفزيون|تليفزيون|تلفاز|شاشه|يوتيوب|سبوتيفاي|انغامي|سماعه|سماعات|راديو|كاسيت|موبايل|نتفليكس)|[لب]?ياسمينا|بلكس|بليكس|tv|youtube|spotify|عمرو|دياب|كلثوم|منير|حماقي|تامر|انغام|شيرين|نانسي|عجرم|حليم|فيروز|ويجز|رمضان|مهرجان\\S*|شاكوش|اليسا|اصاله|راغب|كاظم|(?:ال)?(?:قران|مطرب\\S*|مغني|مغنيه|موسيقي|مزيكا)|سوره"
    + "|اسم|اسمها|كلمات|كلماتها|معني|معناها|مين|بيغني|بيغنوا|غنيت|(?:و|ف)?غنيتل\\S*|غنت|غنينا|غنوا|اغنيلك|هغني|هغنيلك|هيغني|اقولك|اسمعك(?! (?:وانتي? )?بتغني)|احكيلك|(?:الاغنيه|الغنوه) دي|وحشه|وحش|بكره|بعدين|بعد(?! اذنك)|لما|(?<!زي )امبارح|زمان|(?:ال)?نوم|نام|انام|ننام|تنام|ينام|هنام|فال(?:مدرسه|حضانه|فرح|حفله)|في (?:المدرسه|الحضانه|الفرح|الحفله|النادي|الفيلم|العربيه)");
  /** said to somebody else of the house («يا ماما غنيلي»، «بابا غني لنا»، «غنيلي يا تيتة»), unless her own name is in it */
  const KIN = "(?:ماما|بابا|مامي|بابي|مامتي|تيته|نانا|جدو|جدي|خالتو|خالو|عمتو|عمو|طنط|داده|ميس|ابله)", OTHER = new RegExp(" يا " + KIN + " |^ " + KIN + " (?:و|ف)?(?:غني|غنيلي|غنيلنا|اغنيلي|غن|اغني|ماتغنيلي|ماتغنيلنا|سمعيني|سمعينا|قوليلي|قوليلنا|هاتي|هاتيلي) ", "u"), HERS = / (?:فريده|فريد|farida) /;
  const STOP = /^(?: (?:لا|لاء|اه))* (?:كفايه|بس|خلاص|وقفي?|وقفيها|اقفي?|اسكتي?|سكتي|بطلي?|ا?قفلي?|ا?قفليها|بلاش|سكوت|ه?[سش]+|stop|enough|ستوب|مش (?:عايز|عاوز)\S*)(?: (?:كده|خلاص|كفايه|بس|دي|شويه|دلوقتي|اسمع|غنا|الغنا|اغاني|الاغاني|اغنيه|الاغنيه|تغني|عليها|it|now|the|song|singing))* $/u;
  const SAME = whole("(?:حلوه |جميله |اوي |غني |غنيها |غنيهالي |غنيهالنا |غنيلي |غنيلنا |عايز\\S* )*(?:(?:تاني ?)+|كمان مره|مره كمان|مره تانيه|تاني مره|نفسها|نفسها تاني|نفس الاغنيه|نفس الاغنيه تاني|الاغنيه دي تاني|دي تاني|الاغنيه تاني|عيديها|عيدي|عيدي الاغنيه|اعيديها|من الاول|من الاول تاني|من تاني|again|once more|one more time|do it again|sing it again|repeat)|غنيها");
  const MORE = whole("(?:حلوه |جميله |اوي |غني |غنيلي |غنيلنا |عايز\\S* |هاتي |قولي |سمعينا |سمعيني |sing |i want |let s |play |لا )*(?:(?:كمان ?)+|كمان (?:واحده|اغنيه|غنوه)|(?:واحده|اغنيه|غنوه|حاجه) (?:كمان|تانيه|تاني|غيرها|جديده)|واحده كمان تانيه|تانيه|غيرها|غير دي|مش دي|اللي بعدها|التانيه|another|another one|another song|one more|one more song|more|next|next one|next song)");
  const NICE = whole("(?:اغنيه|غنوه) (?:حلوه|جميله|تحفه|لطيفه)(?: (?:اوي|جدا|خالص))*");   // after a song it is praise («يلا أغنية حلوة» isn't)
  // «بتعرفي أغاني إيه»، «هتغنيلنا إيه»، «إيه الأغاني اللي عندك»، «قوليلي الأغاني اللي عندك»، «what songs do you know»
  const KNOW = word("بتعرفي|تعرفي|بتعرفيها|تعرفيها|عندك|حافظه|حافظاها|حفظاها|فاكره|know|have|can|نغني|هنغني|تغني|هتغني|(?<=^ (?:هو )?(?:انتي )?)بتغني|هتغنيلي|هتغنيلنا|تغنيلي|تغنيلنا"), WHAT = word("ايه|اي|انهي|انهو|what|which|(?:قوليلي|قوليلنا|وريني|ورينا|عديلي) (?:كل )?(?:ال)?(?:اغاني|اغنيات)"), ONES = word("(?:ال)?(?:اغاني|اغنيات)|اغنيه|songs?|sing|نغني|هنغني|تغني|هتغني|بتغني|هتغنيلي|هتغنيلنا|تغنيلي|تغنيلنا");
  const LIST = (b) => (KNOW.test(b) && ONES.test(b) && WHAT.test(b) && !/ (?:رايك|اي) /.test(b)) || whole("(?:بتعرفي|تعرفي|عندك|حافظه|فين|وريني|ورينا|قوليلي) (?:ال)?اغاني(?:ك)?" + KIDS + "?").test(b);

  // ---- which song is named: by the longest of its words in the book, and of a few that Google makes of the English ones («هابي بيرث داي» is not «هابي»)
  const ALSO = { birthday: ["happy birthday", "birthday", "هابي بيرث داي", "بيرث داي", "هابي بيرثداي", "بيرثداي", "هابي برث داي", "برث داي", "عيد ميلادي"], abc: ["اي بي سي", "حروف انجليزي"], happy: ["اف يور", "ايف يو"], star: ["تنكل", "توينكيل"], farm: ["ماكدونالدز", "mcdonald", "old mac", "اولد ماك"], spider: ["اتسي", "ايتسي", "بتسي"], row: ["رو يور بوت"] };
  /** everyday words: a song's name only when nothing else is asked («غني بابا»، not «غني أغنية بابا بيحبها») */
  const DAILY = /^(?:بابا|بابا جه|ماما|الشغل|كيك|قومي|اصحي|star|row)$/;
  /** what stands round a name and says nothing more */
  const ROUND = new RegExp("^(?:(?:ال)?" + SONG + "|(?:و|ف)?غني\\S*|بتاع\\S*|بتوع\\S*|عن|اللي|فيها|يا|انا|احنا|لا|لي|ليا|لنا|لينا|معايا|معانا|معاكي|سوا|حلوه|جميله|اوي|كمان|تاني|تانيه|دلوقتي|الاول|عربي|انجليزي|بالعربي|بالانجليزي|العربي|الانجليزي|بالمصري|(?:ال|لل)?(?:اطفال|عيال|ولاد|بنات)|(?:بال|ال)?انجلش|انجليزيه|جديده|(?:ال)?صغيره|صغيرين|صغنن\\S*|قصيره|طويله|تحفه|لطيفه|مضحكه|ب?تضحك|سريعه|هاديه|رقص|[تن]رقص|عليها|حركات|الاتنين|التلاته|واحده|حاجه|اي|شويه|بس|خالص|و?خلاص|كده|ازاي|اخر|مره|تعجبك|ب?تحبيها|كلنا|من|عندك|دي|غير|غيرها|اغنيتك|اغانيك\\S?|اسمع|عايز\\S*|عاوز\\S*|هاتي\\S*|سمعي\\S*|قولي\\S*|شغل\\S*|حطي\\S*|افتحي\\S*|تغني\\S*|نغني|بتعرفيه?ا?|تعرفيه?ا?|حافظه|حافظاها|فاكره|together|i|want|can|you|sing|songs?|it|nice|my|sister|brother|baby|kids|play|the|a|an|for|me|us|in|english|arabic|something|now|again)$", "u");
  /** what she is asked to sing is something she doesn't have («غني شخبط شخابيط»، «عايز أغنية الأهلي»): not hers to answer with another song. To whom, with whom, why and how don't count («وأنا»، «وأختي»، «ونرقص») */
  const strange = (t) => t.replace(/ (?:عشان|علشان|لحد|لغايه|وهي|و(?!احد)[ان]\S{2,}|ولا لا|علي ما|دلوقتي|النهارده|مع|قبل|زي\S*|غير|بصوت\S*|بسرعه|براحه|بالراحه|قدام|before|because|with|to) .*/u, " ").replace(/ يا \S+| (?:عربيه|مصريه)(?= )/gu, "").split(" ").some((w) => w && !ROUND.test(w) && !/^ل\S{3}/.test(w));
  let names = null, namesOf = null, listAt = -1e12;
  function named(t) {
    if (namesOf !== book()) { namesOf = book(); names = []; for (const s of namesOf) for (const a of [s.title].concat([2, 3].map((k) => flat(s.title).trim().split(" ").slice(0, k).join(" ")).filter((x) => x.length > 5), s.ask || [], ALSO[s.id.replace(/-\w+$/, "")] || [])) { const q = flat(a).trim(), w = q.split(" "); if (q) names.push({ s, q, n: w.length, day: DAILY.test(q), re: word("(?<!(?:(?:مش|مش عا[يو]ز\\S*|غير|بلاش)(?: (?:ال)?(?:اغنيه|غنوه))?(?: بتاعه| بتاعت)?" + (w.length > 1 ? "" : "|مع|عشان|علشان|زي|قدام") + ") )(?:و|ف|ب)?" + w.map((x) => "(?:ال)?" + (x.length > 4 ? x.replace(/^ال/, "") : x)).join(" ")) }); } names.sort((a, b) => b.q.length - a.q.length); }
    for (const x of names) { const m = x.re.exec(t); if (!m) continue; const left = (t.slice(0, m.index) + " " + t.slice(m.index + m[0].length)).split(" ").filter((w) => w && !ROUND.test(w)).length; if (!x.day || !left) return { s: x.s, n: x.n, day: x.day, left, at: m.index }; }
    return null;
  }
  /** the whole title, said alone: «التعلب فات فات!» (three words at least, and not what people say to each other: «سنة حلوة يا جميل» is the cake's move, «قومي يلا يا قمر» a mother's morning) */
  const titled = (t) => book().find((s) => { const q = flat(s.title); return q === t && q.trim().split(" ").length > 2 && q.length > 9 && !/^ (?:سنه حلوه|قومي) /.test(q); });
  /** «كمان واحدة»، «تاني»، «اللي بعدها» are about the last thing she did: the song only till another thing is asked for (a joke, a riddle, a photo, her loudness …) */
  const ELSE = word("(?:ال)?(?:نكت|نكته|لعبه|العاب|فزوره|فوازير|لغز|الغاز|حدوته|حواديت|قصه|حكايه|صوره|صور|البوم|رسمه|كرتون|كارتون|فيلم|مكتب|نور)|[نات]?(?:لعب|رسم|صور)(?:ي\\S*|ها|وا)?|(?:احكي|نادي|اندهي|اتصلي|كلمي|رني|افتحي|ا?قفلي|شغلي|شغليلي|شغليلنا|اطفي|ولعي|وطي|اوطي|هدي|ارفعي|نزلي)\\S*|علي (?:ال)?صوت\\S*|jokes?|riddles?|games?|story|draw|photos?|pictures?");
  const SINGS = word("(?:و|ف)?غن\\S*|(?:ال)?" + SONG + "|sing"); let elseAt = -1e12;
  const own = (t) => { const w = new Set(flat(cur.s.lines.map((l) => l.w.map((x) => x[0]).join(" ")).join(" ")).trim().split(" ")); return t.trim().split(" ").every((x) => w.has(x)); };

  function asked(text) { const r = hears(text), b = bare(flat(text)); if (!r && ELSE.test(b) && !SINGS.test(b)) elseAt = X.clock(); return r; }
  function hears(text) {
    const t = flat(text), b = bare(t), live = !!cur, now = X.clock(), near = !!lastId && (live || now - overAt < AGAIN), since = !live && (elseAt > overAt || !/^(?:|screen (?:clock|weather))$/.test(taken())), mine = near && (!since || SINGS.test(b)), has = (l) => l.map((r) => r.exec(b)).find((m) => m); if (!book().length || !b.trim() || b.split(" ").length > 15) return null;   // (a long story isn't a wish)
    if (live && own(t)) return null;   // her own song, back in her ears
    if (live && STOP.test(b)) return { stop: true };
    if (mine && SAME.test(b)) return { id: lastId, same: true };
    if (mine && MORE.test(b)) return { id: "", more: true };
    if ((near && NICE.test(t.replace(/ (?:يا )?فريده?(?= )/gu, ""))) || NEVER.test(t) || (OTHER.test(b) && !HERS.test(t))) return null;
    if (LIST(b) && !(live && / بتغني /.test(b))) { listAt = now; return { list: true }; }   // («بتغني إيه؟» in the middle of a song is about this one)
    const lang = / (?:بال|ال)?(?:انجليزي|انجليزيه|انجلش|english) | in english /.test(b) ? "en" : / (?:بال|ال)?(?:عربي|مصري|arabic) | (?:اغنيه|اغاني|غنوه) (?:عربيه|مصريه) /.test(b) ? "ar" : "", pick = (s) => (lang && s.lang !== lang ? book().find((x) => x.id === s.id.replace(/-\w+$/, "-" + lang)) : s);   // «غني نجمة بالإنجليزي»: its sister
    const ask = has(ASK), g = SING.exec(b); let n = named(b); if (n && n.day && n.n < 2 && ask && n.at < ask.index) n = null;   // («قومي غني لنا»: get up, not the song)
    const sing = !!n && !!g && n.at >= g.index + g[0].length && (g.index < 1 || b.slice(g.index + g[0].length, n.at).split(" ").every((w) => !w || ROUND.test(w)));
    // a name alone is a wish only for the whole title, after «أغنية»، or just after she told her songs (after a song: two words of it at least)
    const s = n && (ask || sing || has(NAMED) || (!n.left && ((TITLED.test(b) && !/ (?:حلوه|جميله|اوي) $/.test(b)) || (now - listAt < 45000 && (!n.day || n.n > 1)) || (mine && !live && !n.day && n.n > 1 && !/ غني /.test(b))))) ? n.s : titled(t);
    if (s) return (live && s === cur.s) || !pick(s) ? null : { id: pick(s).id }; if (!ask) return null;   // (no such song in that language: her own voice may know it)
    if (near && word("نفس|نفسها|تاني|again").test(b) && !new RegExp(SONG + " تاني ", "u").test(b)) return { id: lastId, same: true };
    if (near && word("تاني|تانيه|كمان|غيرها|جديده|another|more|next").test(b)) return { id: "", more: true };
    if (live || strange(b.slice(ask.index + ask[0].length))) return null;   // «يلا نغني» in the middle of a song: they sing with her
    if (lang) { const last = near && word("(?:و|ف)?غنيها|غنيهالي|غنيهالنا").test(b) && book().find((x) => x.id === lastId), l = last ? pick(last) : order().find((x) => x.lang === lang); if (l) return { id: l.id }; }
    return { id: "" };
  }

  // ---- may she sing? Not a sound when he said so, or when nobody is before her face
  /** "" or what holds her back */
  function held() {
    const F = W.Face, Sc = W.FaridaScreen || {}, m = W.FaridaMeet, T = W.Talk && W.Talk.S;
    if (W.Shush && W.Shush.silent) return "silent"; if (Sc.meet || (m && m.on)) return "meeting";
    if (T && Date.now() < (T.hushTill || 0)) return "quiet";   // «ما تعمليش صوت»: ten minutes, or till her name is called (talk.js, build 86; plug.js soundOk knows it, its policy below doesn't)
    if (Sc.away) return "app"; if (Sc.off || W.FaridaAsleep) return "screen"; if (D && D.hidden) return "hidden";
    if ((F && (F.sleeping || F.dozing)) || (W.Lamp && W.Lamp.dark)) return "asleep";
    // a prayer's calm minutes, the office. (After a meeting she is calm too, till a finger touches her: she calls nobody. But who comes then and asks for a song gets it)
    if (P && P.policy && !P.policy("sounds", { kind: "song" }) && !(m && m.still && !(W.Prayer && W.Prayer.quiet && W.Prayer.quiet(P.now ? new Date(+P.now()) : new Date())))) return "calm";
    return W.Rps && W.Rps.busy ? "game" : "";   // (a hand game counting its three: nothing stops it half way)
  }
  /** a finger that rests on the glass holds her sounds back too (it may be the long press of a meeting, meet.js), but only while it is there: she gets ready, and waits for it to go */
  const down = new Set(), pressed = () => down.size > 0 && held() === "calm";
  /** … and what ends a song that is on: also anything else that takes her screen */
  let drawing = () => false; const photo = () => !!(W.Photo && W.Photo.busy);
  function taken() {
    const U = W.FaridaUI, G = W.FaridaGames;
    if (U && U.mode && U.mode !== "face") return "screen " + U.mode; if (D && D.getElementById("stills")) return "cameras";
    if ((G && G.busy) || (W.Rps && W.Rps.hiding)) return "game"; if (drawing()) return "drawing"; if (W.Kids && W.Kids.open) return "posters"; return photo() ? "photo" : "";
  }
  const ends = () => held() || taken();
  /** the last wish wins: a drawing, a game, the posters, the clock, the cameras give way to a song that is asked for, as they do to a game (games.js) */
  function clear() {
    const U = W.FaridaUI, G = W.FaridaGames, b = D && D.getElementById("stills"); if (G && G.busy) G.end("a song"); if (drawing()) W.Draw.tool("clear_drawing", {}, null);
    if (W.Rps) W.Rps.hiding = false; if (W.Kids && W.Kids.open && W.Kids.hide) W.Kids.hide(); if (b && b.close) b.close(); if (U && U.mode && U.mode !== "face") U.go("face"); if (W.Fx && W.Fx.stop) W.Fx.stop("song");
  }

  // ---- the sound
  async function sound(s) {
    const r = await W.fetch(s.file); if (!r.ok) throw new Error(s.id + ": no sound (" + r.status + ")"); const b = await r.arrayBuffer(), O = W.OfflineAudioContext || W.webkitOfflineAudioContext;
    return await new O(1, 1, 48000).decodeAudioData(b);   // (a context that never sounds: the speaker is opened only when she sings)
  }
  /** where in the song the ear is now, in seconds. The speaker itself says which moment it was playing and when (getOutputTimestamp); where it doesn't, currentTime less the known delay
   *  (currentTime goes in steps, a buffer at a time: the smallest distance to the page's clock in the last second or two is the true one) */
  function heard() {
    const me = cur; if (!me || !me.ctx) return 0; const c = me.ctx, t = sec(), d = t - c.currentTime, k = me.k;
    if (t - k.at > 1) { k.was = k.min; k.min = d; k.at = t; } else k.min = Math.min(k.min, d); let off = Math.min(k.was, k.min); if (d - off > .15) off = k.was = k.min = d;
    let o = 0; try { const q = c.getOutputTimestamp(); if (q.contextTime > 0 && q.performanceTime > 0) o = q.performanceTime / 1000 - q.contextTime; } catch (e) { /* an old one */ }
    if (!(o - off > -.03 && o - off < 1)) o = off + (c.outputLatency > 0 ? c.outputLatency : c.baseLatency || 0);
    if (me.o == null || (Math.abs(o - me.o) > .1 && ++me.far > 2)) me.o = o; else if (Math.abs(o - me.o) <= .1) { me.o += (o - me.o) * .1; me.far = 0; }   // (one strange answer moves nothing; three: the sound itself had stopped for a moment)
    me.lag = me.o - off; return t - me.o - me.t0 - X.lag;
  }

  /** her line for the song she will sing, and its sound got ready meanwhile */
  function start(id, why) {
    const t = X.clock(); if (/ask|voice|said/.test(why || "") && t - askedAt > 4000) { askedAt = t; today()[2]++; keep(); }   // (the same words come twice: early, and when they are whole)
    no = pressed() ? "" : held(); if (no) return null; const s = id ? book().find((x) => x.id === id) : order()[0]; if (!s || !there(s)) { no = !book().length ? "no book" : s || !id ? "no sound" : "no such song"; return null; }
    if (!next || next.s !== s) { const n = (next = { s, buf: sound(s), hi: null }); n.buf.catch(() => {}); try { n.hi = X.hello ? Promise.resolve(X.hello()).catch(() => null) : null; } catch (e) { diag(e, "hello"); } clearTimeout(start.t); start.t = setTimeout(() => { if (next === n) next = null; }, 90000); }   // she never got to sing it: let it go
    next.why = why || ""; if (D) ready(s); return { id: s.id, title: s.title, line: say(s), dur: s.dur };
  }
  async function go() {
    const n = next; next = null; no = !n ? "nothing ready" : pressed() ? "" : held(); if (no) return false;
    const after = !!cur; if (after) stop("next"); for (const f of down) if (!fingers.has(f)) fingers.set(f, true); const s = n.s, me = cur = { s, why: n.why, i: 0, k: { at: 0, min: 1e9, was: 1e9 }, far: 0, w: [], late: 0, slip: 0 }; lastId = s.id;
    const fail = (e) => { if (cur === me) { cur = null; no = "no sound"; off(me); if (e) { lost[s.id] = X.clock() + LOST_MS; if (++miss > 1) lost.all = lost[s.id]; } } shut(me); if (e) diag(e); return false; };
    try { clear(); } catch (e) { diag(e, "clear"); } try { if (D) stage(me); } catch (e) { diag(e, "stage"); }
    try {
      const c = me.ctx = new (W.AudioContext || W.webkitAudioContext)({ latencyHint: "playback" });   // music: whole before quick; how late it comes is known (heard)
      if (c.state !== "running") await Promise.race([c.resume(), wait(2000)]); if (cur !== me) return fail(); if (c.state !== "running") return fail(new Error("the speaker didn't open: " + c.state));
      for (let i = 0; i < 120 && cur === me && (pressed() || photo()); i++) await wait(50); if (cur !== me) return fail();
      let e = ends(), b = null, t0 = c.currentTime + (after ? .32 : .12); if (e) { fail(); no = e; return false; }
      me.g = c.createGain(); me.g.connect(c.destination);
      const hi = n.hi ? await Promise.race([n.hi, wait(80, null)]) : null; if (cur !== me) return fail();
      if (hi) {   // «يلا نغني سوا!» at once and over the first notes: the song waits for its end when its bar of introduction is too short for it
        const q = c.createBufferSource(), at = Math.max(t0, c.currentTime + .1); q.buffer = hi; q.connect(me.g); q.start(at); t0 = Math.max(at, at + hi.duration + .12 - s.lines[0].t);
      }
      const got = n.buf.then((x) => { b = x; }); got.catch(() => {});   // (a long song takes the tablet a second or two to unpack: she has said her sentence meanwhile)
      for (let i = 0; !b; i++) { if (i > X.readyS * 10) return fail(new Error(s.id + ": not ready in " + X.readyS + " s")); await Promise.race([got, wait(100)]); if (cur !== me) return fail(); if ((e = ends())) { fail(); no = e; return false; } }
      me.src = c.createBufferSource(); me.src.buffer = b; me.src.connect(me.g); me.t0 = Math.max(t0, c.currentTime + .1); me.src.start(me.t0); me.dur = b.duration; miss = 0;
    } catch (e) { return cur === me ? fail(e) : fail(); }
    me.sung = true; me.plan = plan(me); mem().t[s.id] = X.clock(); today()[1]++; me.day = mem().day; keep(); step(); return true;
  }
  /** the speaker is closed, nothing decoded is kept */
  function shut(me) { clearTimeout(me.timer); try { if (me.src) { me.src.onended = null; me.src.disconnect(); me.src.buffer = null; } } catch (e) { /* fine */ } me.src = null; const c = me.ctx; me.ctx = null; try { if (c && c.state !== "closed") c.close().catch(() => {}); } catch (e) { /* fine */ } }
  /** .25 s and it is over; at once where not a sound may be heard */
  function stop(why) {
    const me = cur; if (!me) return false; why = why || "stop"; cur = null; clearTimeout(me.timer); overAt = X.clock(); off(me); if (!me.sung) { if (why !== "next") no = why; shut(me); return true; }
    const full = why === "end", f = full ? 0 : /^(?:silent|quiet|meeting|asleep|screen|app|hidden|pause|calm)$/.test(why) ? .03 : .25;
    try { const c = me.ctx, g = me.g.gain, t = c.currentTime; if (f) { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + f); } } catch (e) { /* it is closed below */ }
    if (full) { tillUp = Date.now() + 600; const t = today(); if (mem().day === me.day) { t[0]++; keep(); } }   // (one begun before midnight isn't counted as sung on the day after it)
    try { const F = W.Face; if (F && !held() && F.expression === "happy") F.set(full ? "joy" : "happy", full ? 1500 : 500); } catch (e) { /* fine */ }
    // (one line for the tablet's own log: how late the page was at worst, how late the speaker says it is. The only way to see it on the tablet itself)
    try { const N = W.FaridaNative; if (N && N.log) N.log("songs: " + me.s.id + " over (" + why + ") at " + Math.max(0, me.seen || 0).toFixed(1) + " of " + me.dur.toFixed(1) + " s, the page " + Math.round(me.late * 1000) + " ms late at most, the speaker " + Math.round((me.lag || 0) * 1000) + " ms"); } catch (e) { /* fine */ }
    setTimeout(() => { shut(me); try { if (X.talk.over) X.talk.over(me.s.id, full, why); } catch (e) { diag(e, "over"); } }, f * 1000 + 60); return true;
  }

  // ---- the song's own clock work: everything that happens, second by second
  const AHEAD = .28;   // a move is given to the screen a little before its beat: it lands exactly on it however busy the page is
  function plan(me) {
    const s = me.s, L = s.lines, l = [], beat = s.beat || 60 / (s.bpm || 100), bar = beat * (s.bar || 4), c = (s.cues || []).slice().sort((a, b) => a[0] - b[0]);
    me.at = L.map((x, i) => (i ? Math.min(x.t - .16, Math.max(L[i - 1].e + .1, x.t - 1)) : 0));   // when each line comes under her eyes: a second before it is sung, never before the last one is over
    L.forEach((x, i) => { if (i) l.push([me.at[i], line, i]); x.w.forEach((w, j) => l.push([w[1], light, i, j])); l.push([x.e, sung, i]); });
    c.forEach((q, i) => { const p = c[i - 1], n = c[i + 1], same = (z) => z && z[1] === q[1]; l.push([q[0] - AHEAD, cue, q[1], q[0], Math.min(1, (same(p) ? q[0] - p[0] : 9) / .4, (same(n) ? n[0] - q[0] : 9) / .4)]); });
    ACTS.forEach((a) => { const at = c.filter((q) => q[1] === a).map((q) => q[0]); at.forEach((t, i) => { const w = Math.max(-9, ...c.filter((q) => q[1] !== a && q[0] < t).map((q) => q[0])); if ((!i || t - at[i - 1] > 3 || w > at[i - 1]) && w + .35 < t - AHEAD) l.push([Math.max(t - 1.1, w + .35), act, a, true]); if (i === at.length - 1 || at[i + 1] - t > 3) l.push([t + (a === "cheer" ? 1.1 : .75), act, a, false]); }); });   // her hands come a second before the claps and stay as long as claps go on; never over the beat of what was there before them (clap, stamp, clap …). Closer than that, the move itself brings them: cue()
    for (let t = +s.at0 || 0, k = 0; t < me.dur - .2; t += bar, k++) l.push([t, onBar, k]); l.push([me.dur, () => stop("end")]);
    return l.sort((a, b) => a[0] - b[0]);
  }
  function step() {
    const me = cur; if (!me || !me.sung) return; const e = ends(); if (e) return void stop(e); if (me.acts) beside(me);
    if (me.due) me.slip += (clamp(sec() - me.due, 0, .16) - me.slip) * .2;   // (a slow page looks late: so it is asked to look as much earlier as it was late of late. The words then light round their moment, not all after it)
    let t = heard(); if (!(t <= me.seen)) { me.seen = t; me.seenAt = sec(); } else if (sec() - me.seenAt > 3) { diag(new Error(me.s.id + ": the sound stood still at " + t.toFixed(1))); return void stop("stuck"); }
    while (cur === me && me.i < me.plan.length && me.plan[me.i][0] <= t + .012 + me.slip * .5) { const p = me.plan[me.i++]; me.late = Math.max(me.late, t - p[0]); try { p[1](me, p[2], p[3], p[4], t); } catch (x) { diag(x, "step"); } }
    if (cur !== me) return; const n = me.plan[me.i], d = n ? clamp((n[0] - heard() - me.slip) * 1000, 1, 100) : 100; me.due = sec() + d / 1000; me.timer = setTimeout(step, d);   // (at least ten looks a second at what may end it)
  }

  // ======== the screen: a stage of its own for each song, over her face, under a finger's way (it takes none), gone with it
  const CSS = `
.song { position: fixed; left: 50%; top: 50%; width: 1280px; height: 800px; margin: -400px 0 0 -640px; z-index: 7; pointer-events: none; opacity: 0; color: #ededed; font: 700 60px/1.24 Manrope, sans-serif; transition: opacity .32s ${OUT}; }
.song.on { opacity: 1; transition: opacity .42s ${IN}; }
.song i { position: absolute; display: block; }
.song .st { position: absolute; left: 50%; top: 24px; display: flex; align-items: center; gap: 10px; height: 42px; padding: 0 20px 0 14px; border-radius: 21px; background: rgba(60, 242, 230, .1); box-shadow: inset 0 0 0 1px rgba(60, 242, 230, .2); color: #bff7f2; font: 600 20px/42px Manrope, sans-serif; white-space: nowrap; transform: translateX(-50%); }
.song.rtl .st { padding: 0 14px 0 20px; }
.song .st span { max-width: 760px; overflow: hidden; text-overflow: ellipsis; }
.song .st svg { width: 23px; height: 23px; flex: none; fill: #3cf2e6; }
.song .sl, .song .sx { position: absolute; left: 0; width: 1280px; text-align: center; white-space: nowrap; }
.song .sl { opacity: 0; transform: translateY(104px) scale(.46); }
.song .sl.on { opacity: 1; transform: none; transition: opacity .42s ${IN}, transform .42s ${IN}; }
.song .sl.off { opacity: 0; transform: translateY(-26px) scale(.97); transition: opacity .32s ${OUT}, transform .32s ${OUT}; }
.song .sl b { display: inline-block; margin: 0 .025em; font-weight: 700; color: #a9adb3; }
.song .sl b.n { color: #3cf2e6; text-shadow: 0 0 26px rgba(60, 242, 230, .55); animation: songword .36s ${IN}; }
.song .sl b.s { color: #3cf2e6; }
@keyframes songword { 0% { transform: scale(1); } 32% { transform: translateY(-3px) scale(1.09); } 100% { transform: scale(1); } }
.song .sx { left: 190px; top: 740px; width: 900px; padding: 8px 0; overflow: hidden; text-overflow: ellipsis; font: 600 27px/34px Manrope, sans-serif; color: #7b8087; opacity: 0; transform: translateY(14px); }
.song .sx.on { opacity: 1; transform: none; transition: opacity .42s ${IN} .14s, transform .42s ${IN} .14s; }
.song .sx.off { opacity: 0; transition: opacity .12s; }
.song canvas { position: absolute; left: 0; top: 0; }
.song .act { top: 452px; width: 0; height: 0; opacity: 0; transform: translateY(40px) scale(.6); transition: opacity .32s ${OUT}, transform .32s ${OUT}; }
.song .act.on { opacity: 1; transform: none; transition: opacity .42s ${IN}, transform .42s ${IN}; }
.song .pic { width: 0; height: 0; top: 452px; opacity: 0; transform: translateY(26px) scale(.3); transition: opacity .32s ${OUT}, transform .32s ${OUT}; }
.song .pic.on { opacity: 1; transform: none; transition: opacity .2s linear, transform .42s cubic-bezier(.22,1.5,.36,1); }
.song.two .act, .song.two .pic { margin-top: -16px; }
.song .nt { opacity: 0; width: 46px; height: 46px; } .song .nt svg { width: 100%; height: 100%; display: block; }
body.singing .chip, body.singing #note, body.singing #status, body.singing #moSlot, body.singing #meetCard, body.singing #micoff, body.singing #ear.shut { opacity: 0 !important; pointer-events: none !important; }`;   // (a closed mic says so meanwhile on the minutes chip, in amber: its big button would lie on the words)
  const el = (tag, cls, up) => { const e = D.createElement(tag); if (cls) e.className = cls; if (up) up.appendChild(e); return e; };
  const text = (l) => l.w.map((x) => x[0]).join(" ");

  // ---- the words. As big as the longest line of the song lets them, in one row or two (cut after a comma where that is nearly as big)
  const COL = 1150, MID = 638, LH = 1.24; let ruler = null;
  function sizes(s) {
    if (!ruler) ruler = D.createElement("canvas").getContext("2d"); ruler.font = "700 100px Manrope, sans-serif"; const seen = {}, em = (w) => seen[w] || (seen[w] = ruler.measureText(w).width / 100), gap = em(" ") + .05;
    const l = s.lines.map((x) => {
      const w = x.w.map((q) => em(q[0])), n = w.length, sum = (a, b) => { let t = (b - a - 1) * gap; for (let i = a; i < b; i++) t += w[i]; return t; }, one = Math.min(86, COL / sum(0, n)); let cut = 0, two = 0, best = 0;
      for (let i = 1; i < n; i++) { const a = sum(0, i), b = sum(i, n), z = Math.min(70, COL / Math.max(a, b)), v = z * (/[،,.!؟?]$/.test(x.w[i - 1][0]) ? 1.12 : 1) - Math.abs(a - b) * .2; if (v > best) { best = v; two = z; cut = i; } }
      return n < 3 || one >= 60 || one >= two * .92 ? { size: one, cut: 0 } : { size: two, cut };
    });
    const low = Math.min(...l.map((x) => x.size)); l.forEach((x) => { x.size = Math.floor(Math.min(x.size, low * 1.22)); }); return l;   // (one song, nearly one size: the letters don't jump from line to line)
  }
  function big(me, i) {
    const f = me.fit[i], d = el("div", "sl", me.el); d.style.fontSize = f.size + "px"; d.style.top = Math.round(MID - (f.cut ? 1 : .5) * f.size * LH) + "px";
    me.w[i] = me.s.lines[i].w.map((x, j) => { if (j) d.appendChild(j === f.cut ? D.createElement("br") : D.createTextNode(" ")); const b = el("b", "", d); b.textContent = x[0]; return b; }); return d;
  }
  const small = (me, i) => { const l = me.s.lines[i]; if (!l) return null; const d = el("div", "sx", me.el); d.textContent = text(l); return d; };
  const away = (e, ms) => { if (!e) return; e.classList.remove("on"); e.classList.add("off"); setTimeout(() => e.remove(), ms || 360); };
  /** line i comes under her eyes, the one after it waits small below */
  function line(me, i) {
    if (!me.el) return; away(me.big); away(me.sm, 160); me.big = me.pre && me.pre.i === i ? me.pre.e : big(me, i); me.sm = small(me, i + 1); me.pre = null; void me.el.offsetWidth; me.big.classList.add("on"); if (me.sm) me.sm.classList.add("on");
    if (i + 1 < me.s.lines.length) setTimeout(() => { if (cur === me && !me.pre) me.pre = { i: i + 1, e: big(me, i + 1) }; }, 600);   // the next one is laid out now, not in the moment it is needed
    const to = me.at[i + 1] || me.dur || 9; if (me.pic && !(me.s.cues || []).some((q) => q[1] === me.pic.id && q[0] >= me.at[i] - .3 && q[0] < to)) picOff(me);
    happy(to - (me.at[i] || 0) + 1);
  }
  function light(me, i, j) { const w = me.w[i]; if (!w) return; for (let q = me.lit && me.lit[0] === i ? me.lit[1] : 0; q < j; q++) if (w[q].className !== "s") w[q].className = "s"; w[j].className = "n"; me.lit = [i, j]; }
  function sung(me, i) { const w = me.w[i]; if (!w) return; for (const b of w) if (b.className !== "s") b.className = "s"; if (W.Face) W.Face.blink(); }

  // ---- her face: happy, her eyes in their place, a blink at a line's end, a small lift on the first beat of a bar, a note rising beside her eyes
  function happy(s) { const F = W.Face; if (!F) return; F.set("happy", s * 1000); F.look(0, 0, Math.min(20000, s * 1000)); if (F.seen) F.seen(); }
  const TINT = ["60,242,230", "255,140,190", "255,214,92", "150,226,160"];
  function onBar(me, k, a, b, t) {
    const F = W.Face; if (F) { F.talk(.7); if (F.expression === "neutral") happy(8); } if (!me.notes || t - me.plan[me.i - 1][0] > .2 || ACTS.some((a) => me.acts[a] && me.acts[a].on)) return; const n = me.notes[k % me.notes.length], side = me.pic && me.pic.on ? -me.pic.side : k % 2 ? 1 : -1, x = side * (352 + k % 3 * 14), r = side * (6 + k % 3 * 5);
    n.style.left = 640 + x - 23 + "px"; n.style.top = "318px"; n.style.color = "rgb(" + TINT[k % TINT.length] + ")";
    n.animate([{ opacity: 0, transform: "translateY(26px) scale(.6)" }, { opacity: .85, transform: `translate(${side * 10}px, -14px) rotate(${r}deg) scale(1)`, offset: .22 }, { opacity: .8, transform: `translate(${-side * 6}px, -74px) rotate(${-r}deg) scale(1)`, offset: .62 }, { opacity: 0, transform: `translate(${side * 12}px, -132px) rotate(${r}deg) scale(.92)` }], { duration: 2400, easing: "linear" });
  }

  // ---- on the beat. Each move is given to the screen with its own start time, so its touch falls on the sound however late the page is
  const ACTS = ["clap", "stomp", "cheer"], SIDE = 490;   // (how far from the middle: between her eye, which ends at 325 of 1280 when she is happy and at 290 in a blink, and the edge of the glass)
  function act(me, a, on) { const h = me.acts && me.acts[a]; if (!h || h.on === on) return; if (on) { rest(me); if (me.pic) picOff(me); } h.on = on; sides(h, ear()); }
  const sides = (h, e) => h.box.forEach((b, i) => b.classList.toggle("on", h.on && !(i && e)));
  /** her ear came up in that place in the middle of it (somebody may have said her name), or is gone again */
  function beside(me) { const e = ear(); if (me.eared === e) return; me.eared = e; for (const h of Object.values(me.acts)) sides(h, e); if (e && me.pic && me.pic.side > 0) picOff(me); }
  const rest = (me) => ACTS.forEach((a) => act(me, a, false));   // one thing at a time in that place: hands, feet or a picture
  const ear = () => !!D.querySelector("#ear.on:not(.shut)");   // her ear stands beside her right eye while she listens
  /** e moves by keyframes, its moment «hit» (ms after its start) at second t of the song */
  function onBeat(e, frames, dur, hit, t) { if (!e || !e.animate) return null; const a = e.animate(frames, { duration: dur, easing: "linear" }); try { a.startTime = W.performance.now() + (t - heard()) * 1000 - hit; } catch (x) { /* it starts now, a frame late */ } return a; }
  function cue(me, what, t, q, now) {
    if (!me.el || now > t + .12) return; const h = me.acts && me.acts[what];   // (too late to be on the beat: better none)
    if (!h) return picture(me, what, t); if (!h.on) act(me, what, true); me.hits = (me.hits || 0) + 1;
    if (what === "clap") {
      const a = 170 * q, b = 190 * q;   // together, touch, and back a little slower
      h.hands.forEach((e, i) => { const d = i % 2 ? 1 : -1, far = `translateX(${d * 40}px) rotate(${d * 15}deg)`; onBeat(e, [{ transform: far, easing: "cubic-bezier(.55,0,.9,.6)" }, { transform: "translateX(0) rotate(0deg)", offset: a / (a + b), easing: "cubic-bezier(.1,.6,.3,1)" }, { transform: far }], a + b, a, t); });
      for (const r of h.rays) onBeat(r, [{ opacity: 1, transform: "scale(.62)" }, { opacity: 1, transform: "scale(1)", offset: .5 }, { opacity: 0, transform: "scale(1.12)" }], 300 * Math.max(.7, q), 0, t);
    } else if (what === "stomp") {
      const i = me.hits % 2, d = i ? 1 : -1, a = 230 * q, b = 170 * q;
      onBeat(h.feet[i], [{ transform: "none", easing: "cubic-bezier(.2,.7,.4,1)" }, { transform: `translateY(-52px) rotate(${-d * 13}deg)`, offset: a * .56 / (a + b), easing: "cubic-bezier(.6,0,1,.7)" }, { transform: "scale(1.07,.88)", offset: a / (a + b), easing: "ease-out" }, { transform: "none" }], a + b, a, t);
      onBeat(h.dust[i], [{ opacity: 1, transform: "scale(.6)" }, { opacity: 1, transform: "scale(1)", offset: .4 }, { opacity: 0, transform: "scale(1.14)" }], 360, 0, t);
    } else {
      h.hands.forEach((e, i) => { const d = i ? 1 : -1; onBeat(e, [{ transform: "none", easing: "cubic-bezier(.3,0,.3,1)" }, { transform: `translateY(-46px) rotate(${d * 9}deg) scale(1.06)`, offset: .2 }, { transform: `translateY(-38px) rotate(${-d * 9}deg) scale(1.04)`, offset: .42 }, { transform: `translateY(-42px) rotate(${d * 8}deg) scale(1.04)`, offset: .64 }, { transform: "none" }], 900, 180, t); });
      h.bits.forEach((e) => onBeat(e.e, [{ opacity: 1, transform: "scale(.3)" }, { opacity: 1, transform: `translate(${e.x}px, ${e.y}px) rotate(${e.r}deg) scale(1)`, offset: .55, easing: "ease-in" }, { opacity: 0, transform: `translate(${e.x * 1.12}px, ${e.y * 1.1 + 22}px) rotate(${e.r * 1.4}deg) scale(.8)` }], 850, 40, t));
      const F = W.Face; if (F && t - heard() < 1) setTimeout(() => { if (cur === me) { F.set("excited", 900); setTimeout(() => { if (cur === me) happy(6); }, 900); } }, Math.max(0, (t - heard()) * 1000 - 40));
    }
  }
  /** the verse's own picture: it pops up beside her face, hops on the beat each time it is sung about; another one comes on the other side */
  function picture(me, id, t) {
    const p = me.pics && me.pics[id]; if (!p) return; me.hits = (me.hits || 0) + 1; const ms = Math.max(0, (t - heard()) * 1000);
    if (me.pic === p && p.on) { onBeat(p.cv, [{ transform: "none", easing: "cubic-bezier(.2,.7,.4,1)" }, { transform: "translateY(-26px) scale(1.05)", offset: .46, easing: "cubic-bezier(.6,0,1,.7)" }, { transform: "scale(1.05,.94)", offset: .8, easing: "ease-out" }, { transform: "none" }], 420, 0, t); return; }
    rest(me); if (me.pic) picOff(me); p.side = me.side = ear() ? -1 : -(me.side || (me.s.lang === "ar" ? 1 : -1)); me.pic = p; p.box.style.left = 640 + p.side * SIDE + "px"; setTimeout(() => { if (cur === me && me.pic === p) { p.on = true; p.box.classList.add("on"); } }, Math.max(0, ms - 60));
  }
  function picOff(me) { const p = me.pic; me.pic = null; if (p) { p.on = false; p.box.classList.remove("on"); } }

  // ---- everything on, everything off
  function ready(s) { try { if (D.fonts && D.fonts.load) D.fonts.load("700 60px Manrope", "Aa"); } catch (e) { /* its own time */ } const l = needs(s); let i = 0; (function one() { if (i < l.length) { l[i++](); setTimeout(one, 30); } })(); }   // one picture at a time: she may still be talking
  function stage(me) {
    if (!D.getElementById("songStyle")) { const y = el("style"); y.id = "songStyle"; y.textContent = CSS; D.head.appendChild(y); }
    const s = me.s, rtl = s.lang === "ar", e = me.el = el("div", "song " + (rtl ? "rtl" : "ltr")), k = Math.min(W.innerWidth / 1280, W.innerHeight / 800); e.dir = rtl ? "rtl" : "ltr"; e.lang = s.lang; e.setAttribute("aria-hidden", "true"); if (Math.abs(k - 1) > .001) e.style.transform = "scale(" + k + ")";
    const st = el("div", "st", e), ph = (n) => '<svg viewBox="0 0 256 256" aria-hidden="true">' + ((W.PH && W.PH[n]) || "") + "</svg>"; st.innerHTML = ph("music-notes"); el("span", "", st).textContent = s.title;
    me.fit = sizes(s); if (me.fit.some((f) => f.cut)) e.classList.add("two");
    me.notes = ["music-note", "music-notes", "music-note"].map((n) => { const i = el("i", "nt", e); i.innerHTML = ph(n).replace("<svg", '<svg fill="currentColor"'); return i; });
    const has = new Set((s.cues || []).map((q) => q[1])), put = (a, up, x, y) => { const c = el("canvas", "", up), q = a && a.cv; if (!q) return c; c.width = q.width; c.height = q.height; c.style.width = a.w + "px"; c.style.height = a.h + "px"; c.style.left = x - a.w / 2 + "px"; c.style.top = y - a.h / 2 + "px"; c.getContext("2d").drawImage(q, 0, 0); return c; };
    me.pics = {}; for (const id of has) if (!ACTS.includes(id)) { const box = el("i", "pic", e); me.pics[id] = { id, box, cv: put(art("pic " + id), box, 0, 0), on: false, side: 0 }; }
    me.acts = {}; for (const a of ACTS) if (has.has(a)) {
      const box = [-1, 1].map((d) => { const b = el("i", "act", e); b.style.left = 640 + d * SIDE + "px"; return b; }), h = (me.acts[a] = { box, on: false });   // one on each side of her
      if (a === "clap") { h.rays = box.map((b) => { const c = put(art("rays"), b, 0, -78); c.style.opacity = 0; return c; }); h.hands = box.flatMap((b) => [put(art("left hand"), b, -34, 0), put(art("right hand"), b, 34, 0)]); h.hands.forEach((c, i) => { const d = i % 2 ? 1 : -1; c.style.transform = `translateX(${d * 40}px) rotate(${d * 15}deg)`; }); }
      if (a === "stomp") { h.dust = box.map((b) => { const c = put(art("dust"), b, 0, 54); c.style.opacity = 0; return c; }); h.feet = box.map((b, i) => put(art(i ? "right foot" : "left foot"), b, 0, 10)); }
      if (a === "cheer") { h.hands = box.map((b, i) => put(art(i ? "right up" : "left up"), b, 0, 12)); h.bits = []; for (let i = 0; i < 14; i++) { const d = i % 2 ? 1 : -1, j = i >> 1, w = -PI / 2 + d * (j * .42 - 1.05), r = 128 + j * 2 % 3 * 26, c = put(art("bit " + j % 4), box[i % 2], 0, -78); c.style.opacity = 0; h.bits.push({ e: c, x: cos(w) * r * .8, y: sin(w) * r * .86, r: d * 100 }); } }
    }
    me.at = s.lines.map(() => 0); D.body.appendChild(e); D.body.classList.add("singing"); void e.offsetWidth; e.classList.add("on"); line(me, 0);
  }
  function off(me) {
    const e = me.el; me.el = null; me.pre = null; if (!e) return; if (!cur) D.body.classList.remove("singing"); e.classList.remove("on"); for (const h of Object.values(me.acts || {})) for (const b of h.box) b.classList.remove("on"); if (me.pic) picOff(me); setTimeout(() => e.remove(), 340);
  }

  // ======== the pictures: painted once each (with moves.js's tools, on their canvas for a moment: nothing of it is seen), kept while the songs that need them come round
  const kept = new Map(), INK = "52,30,54", CREAM = "255,240,214", PINK = "255,140,160", HER = "60,242,230", NAVY = "52,76,150", sin = Math.sin, cos = Math.cos, PI = Math.PI; let K = null, g2 = null;
  function art(name) {
    const h = kept.get(name); if (h) return h; const a = ART[name] || (name.startsWith("pic ") ? { w: 236, h: 236, draw: () => thing(name.slice(4)) } : null); K = W.FaridaMoves && W.FaridaMoves.k; if (!a || !K || !K.ctx) return null;
    const q = Math.min(1.5, W.devicePixelRatio || 1), w = Math.round(a.w * q), v = Math.round(a.h * q), src = K.ctx.canvas; g2 = K.ctx; if (src.width < w) src.width = w; if (src.height < v) src.height = v;
    g2.save(); try { g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalAlpha = 1; g2.globalCompositeOperation = "source-over"; g2.shadowBlur = 0; g2.clearRect(0, 0, w, v); g2.setTransform(q, 0, 0, q, w / 2, v / 2); a.draw(); } catch (e) { diag(e, "picture " + name); } g2.restore();
    const o = { w: a.w, h: a.h, cv: D.createElement("canvas") }; o.cv.width = w; o.cv.height = v; const y = o.cv.getContext("2d"); if (a.dark) y.filter = "drop-shadow(0 0 " + 5 * q + "px #000) drop-shadow(0 0 " + 2 * q + "px #000)"; y.drawImage(src, 0, 0, w, v, 0, 0, w, v); g2.save(); g2.setTransform(1, 0, 0, 1, 0, 0); g2.clearRect(0, 0, w, v); g2.restore();
    if (kept.size > 20) kept.delete(kept.keys().next().value); kept.set(name, o); return o;
  }
  /** a thing round 0, 0, -50 … 50 as in game-pics.js: hers from there, the few it lacks from here */
  function thing(id) { const p = MINE[id] || (W.FaridaPics && W.FaridaPics.by[id] && ((ms) => W.FaridaPics.by[id].draw(K, ms))); if (!p) throw new Error("no picture: " + id); K.at(0, 0, 0, 2.24, () => p(700)); }
  function needs(s) {
    const l = new Set((s.cues || []).map((q) => q[1])), n = []; for (const c of l) n.push(...({ clap: ["left hand", "right hand", "rays"], stomp: ["left foot", "right foot", "dust"], cheer: ["left up", "right up", "bit 0", "bit 1", "bit 2", "bit 3"] }[c] || ["pic " + c]));
    return n.map((x) => () => art(x));
  }

  /** her flat hand seen from the side, fingers up, the palm to the right, in a navy cuff (the clap of moves-heart.js, standing) */
  function flatHand(d) {
    const c = HER, x = K.ctx, e = K.rgb(K.shade(c, .5)); K.at(-d * 8, 58, d * .06, [-d * 1.08, 1.08], () => K.at(0, 0, PI / 2, 1, () => {
      const g = x.createRadialGradient(-50, -26, 4, -44, 0, 90); g.addColorStop(0, K.rgb(K.light(c, .5))); g.addColorStop(.55, K.rgb(c)); g.addColorStop(1, K.rgb(K.shade(c, .3)));
      for (let i = 3; i >= 0; i--) { const L = [104, 112, 108, 94][i]; K.box(-L, -26 + i * 13.4, L - 30, 15, 7.5); K.fill(g); K.line(e, 2.2); }
      K.box(-62, -27, 66, 56, 22); K.fill(g); K.shape([[-22, -22], [-40, -44], [-62, -52], [-70, -43], [-58, -30], [-44, -16], [-30, -8]]); K.fill(g); K.line(e, 2.2); K.oval(-30, -12, 11, 9); K.fill(K.rgb(K.mix(c, "255,255,255", .18)));
      K.box(-8, -29, 24, 60, 10); K.fill(K.down(-29, 31, K.light(NAVY, .2), NAVY)); K.line(K.rgb(K.shade(NAVY, .5)), 2.2);
    }));
  }
  /** her open hand thrown up, d = -1 the left one: one outline round it all */
  function upHand(d) {
    const x = K.ctx, e = K.rgb(K.shade(HER, .5)), F = [[-25, -46, 17, 35, -.2], [-8.5, -50, 17.5, 43, -.06], [9, -50, 17.5, 41, .07], [26, -46, 16.5, 31, .22], [28, -17, 18, 33, .95]];
    K.at(0, 46, d * .1, [-d * 1.14, 1.14], () => {
      const g = x.createRadialGradient(-12, -62, 4, 0, -40, 92), all = (fn) => { for (const [a, b, w, h, r] of F) K.at(a, b, r, 1, () => { K.box(-w / 2, -h, w, h + w * .5, w / 2); fn(); }); K.box(-34, -56, 68, 60, 24); fn(); };
      g.addColorStop(0, K.rgb(K.light(HER, .5))); g.addColorStop(.6, K.rgb(HER)); g.addColorStop(1, K.rgb(K.shade(HER, .3))); all(() => K.line(e, 4.4)); all(() => K.fill(g));
      for (const [a, b] of [[-17, -53], [.2, -57], [17.6, -53]]) { K.curve(a, b - 7, a, b, a, b + 5); K.line(e, 2.2); } K.oval(-2, -26, 19, 14); K.fill(K.rgb(K.mix(HER, "255,255,255", .3), .5));
      K.box(-31, -8, 62, 26, 11); K.fill(K.down(-8, 18, K.light(NAVY, .2), NAVY)); K.line(K.rgb(K.shade(NAVY, .5)), 2.2);
    });
  }
  const foot = (d) => K.at(0, 0, 0, [d * 1.58, 1.58], () => W.FaridaPics.by.shoe.draw(K, 0));
  const spokes = (l, w, c) => { for (const [a, r0, r1] of l) { K.poly([[cos(a) * r0, sin(a) * r0], [cos(a) * r1, sin(a) * r1]], false); K.line(c, w); } };
  const ART = {
    "left hand": { w: 146, h: 192, dark: true, draw: () => K.at(0, 0, 0, 1.1, () => flatHand(-1)) }, "right hand": { w: 146, h: 192, dark: true, draw: () => K.at(0, 0, 0, 1.1, () => flatHand(1)) },   // (as big as the room beside her eyes: a child follows them from across the room)
    rays: { w: 230, h: 130, draw: () => K.at(0, 56, 0, 1.1, () => spokes([-2.62, -2.1, -PI / 2, -1.04, -.52].map((a, i) => [a, 48, i % 2 ? 78 : 90]), 7, K.rgb("255,214,92"))) },
    "left foot": { w: 172, h: 150, dark: true, draw: () => foot(1) }, "right foot": { w: 172, h: 150, dark: true, draw: () => foot(-1) },
    dust: { w: 250, h: 84, draw: () => K.at(0, 26, 0, 1, () => spokes([[PI + .06, 88, 116], [PI + .46, 88, 112], [-.06, 88, 116], [-.46, 88, 112]], 7.4, K.rgb("255,214,92"))) },
    "left up": { w: 196, h: 208, dark: true, draw: () => K.at(0, 0, 0, 1.15, () => upHand(-1)) }, "right up": { w: 196, h: 208, dark: true, draw: () => K.at(0, 0, 0, 1.15, () => upHand(1)) },
    "bit 0": { w: 56, h: 56, draw: () => K.star(0, 2, 24, K.rgb("255,214,92")) }, "bit 1": { w: 44, h: 44, draw: () => K.heart(0, 4, 17, K.rgb("255,120,160")) },
    "bit 2": { w: 48, h: 48, draw: () => K.star(0, 2, 20, K.rgb("120,232,170")) }, "bit 3": { w: 28, h: 28, draw: () => { K.oval(0, 0, 11, 11); K.fill(K.rgb("168,150,255")); } },
  };

  // ---- the five things game-pics.js doesn't have, in its manner: a warm light from the top left, a soft shade at the bottom right, a dark friendly outline, big eyes with a glint
  const dim = (c) => { const v = c.split(","), r = +v[0], g = +v[1], b = +v[2]; return Math.min(r, g, b) > 205 ? "120,96,170" : g > r && g >= b ? "14,74,92" : b > r ? "44,34,120" : "112,30,84"; };
  const li = (c, t) => K.mix(c, "255,250,226", t), dk = (c, t) => K.mix(c, dim(c), t), edge = (c) => K.rgb(K.mix(dk(c, .4), INK, .8)), path = (b, f) => { f.b = b; return f; };
  const boxOf = (p) => { const x = p.map((q) => q[q.length > 3 ? q.length - 2 : 0]), y = p.map((q) => q[q.length > 3 ? q.length - 1 : 1]); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };
  const oval = (x, y, rx, ry, rot) => { ry = ry == null ? rx : ry; rot = rot || 0; const c = cos(rot), s = sin(rot), w = Math.hypot(rx * c, ry * s), h = Math.hypot(rx * s, ry * c); return path([x - w, y - h, x + w, y + h], () => { g2.moveTo(x + rx * c, y + rx * s); g2.ellipse(x, y, rx, ry, rot, 0, PI * 2); g2.closePath(); }); };
  const rbox = (x, y, w, h, r) => path([x, y, x + w, y + h], () => { g2.moveTo(x + r, y); g2.arcTo(x + w, y, x + w, y + h, r); g2.arcTo(x + w, y + h, x, y + h, r); g2.arcTo(x, y + h, x, y, r); g2.arcTo(x, y, x + w, y, r); g2.closePath(); });
  const blob = (...p) => path(boxOf(p), () => { const n = p.length, at = (i) => p[(i + n) % n]; g2.moveTo(p[0][0], p[0][1]); for (let i = 0; i < n; i++) { const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); g2.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]); } g2.closePath(); });
  const way = (...p) => path(boxOf(p), () => { p.forEach((q, i) => (!i ? g2.moveTo(q[0], q[1]) : q.length < 3 ? g2.lineTo(q[0], q[1]) : q.length < 5 ? g2.quadraticCurveTo(q[0], q[1], q[2], q[3]) : g2.bezierCurveTo(q[0], q[1], q[2], q[3], q[4], q[5]))); g2.closePath(); });
  const paint = (s, c, o) => {
    o = o || {}; const a = Array.isArray(s) ? s : [s], x0 = Math.min(...a.map((f) => f.b[0])), y0 = Math.min(...a.map((f) => f.b[1])), w = Math.max(...a.map((f) => f.b[2])) - x0, h = Math.max(...a.map((f) => f.b[3])) - y0, go2 = () => { g2.beginPath(); for (const f of a) f(); }, d = Math.min(3.4, Math.min(w, h) * .09);
    go2(); K.line(edge(c), (o.w == null ? 1.5 : o.w) * 2); const g = g2.createRadialGradient(x0 + w * .3, y0 + h * .2, 0, x0 + w * .3, y0 + h * .2, Math.max(w, h)); g.addColorStop(0, K.rgb(li(c, .36))); g.addColorStop(.5, K.rgb(c)); g.addColorStop(1, K.rgb(dk(c, .1)));
    go2(); g2.save(); g2.clip(); g2.fillStyle = g; g2.fillRect(x0 - 24, y0 - 24, w + 48, h + 48); if (o.x) o.x();
    g2.translate(-d, -d * 1.1); a.forEach((f, i) => { g2.beginPath(); f(); g2.rect(x0 - 24, y0 - 24, w + 48, h + 48); if (i < a.length - 1) g2.clip("evenodd"); }); g2.fillStyle = K.rgb(dim(c), .24); g2.fill("evenodd"); g2.restore();
  };
  const patch = (s, c, a) => { g2.beginPath(); for (const f of Array.isArray(s) ? s : [s]) f(); K.fill(K.rgb(c, a)); }, both = (x, fn) => { for (const q of [-1, 1]) K.at(x, 0, 0, [q, 1], () => fn(q)); };
  const rope = (p, c, w) => { K.shape(p, true); K.line(edge(c), w + 3); K.shape(p, true); K.line(K.rgb(c), w); }, gleam = (x, y, rx, ry, rot, a) => { K.oval(x, y, rx, ry, rot || 0); K.fill("rgba(255,255,255," + (a || .6) + ")"); };
  const eye = (x, y, r) => { K.oval(x, y, r * .88, r * 1.1); K.fill(K.rgb(INK)); K.oval(x - r * .3, y - r * .42, r * .36, r * .4); K.fill("#fff"); K.oval(x + r * .3, y + r * .46, r * .17); K.fill("rgba(255,255,255,.8)"); };
  const cheek = (x, y, r) => { K.oval(x, y, r, r * .66); K.fill(K.rgb(PINK, .65)); }, smile = (x, y, w, th) => { K.curve(x - w / 2, y, x, y + w * .55, x + w / 2, y); K.line(K.rgb(INK), th || 1.6); };
  const MINE = {
    chicken() {
      const c = "255,246,232", red = "238,64,74", y = "255,176,56";
      for (const x of [-5, 9]) { g2.beginPath(); g2.moveTo(x, 26); g2.lineTo(x, 38); for (const d of [-8, -2, 5]) { g2.moveTo(x, 37); g2.lineTo(x + d, 41.6); } K.line(edge(y), 5.4); K.line(K.rgb(y), 2.6); }
      for (const p of [[[14, 12], [27, -6], [33, -24]], [[16, 14], [32, 0], [41, -14]], [[16, 16], [33, 9], [43, -1]]]) rope(p, "255,224,186", 8.4);
      paint([oval(-25.5, -34, 4.2, 5), oval(-18.6, -37.4, 4.8, 5.4), oval(-11.4, -34.4, 4.2, 4.8)], red);
      paint([blob([-22, 0], [-10, -6], [6, 2], [18, 3], [29, -1], [34, 9], [28, 23], [13, 30.5], [-5, 31], [-20, 26], [-27.5, 14]), blob([-19, -33.5], [-9, -31], [-4, -20], [-4, -6], [-10, 6], [-24, 6], [-30, -6], [-31.5, -20], [-28, -30])], c);
      paint(way([-29.5, -23], [-37, -21.5, -42, -16.5], [-36.5, -12.6, -28.6, -14]), y); K.curve(-40, -16.8, -35, -17.6, -30, -17); K.line(edge(y), 1.2); paint(blob([-29, -12.4], [-25.4, -12.4], [-24.4, -5.6], [-27.4, -2.4], [-30.6, -5.6]), red, { w: 1.3 });
      paint(way([-5, 9], [1, 2, 14, 5], [25, 8, 27, 15], [20, 15.4], [21, 21.6], [13, 19.6], [11, 25.4], [3, 21.6], [-7, 19, -5, 9]), "255,222,180"); K.curve(2, 11, 8, 14, 15, 11.6); K.line(edge("255,222,180"), 1.2); eye(-20.6, -20.4, 4.4); cheek(-13.6, -11.6, 4);
    },
    teeth() {
      const c = "255,252,246", b = "70,160,250";
      K.at(-9, 3, 0, 1, () => { paint(blob([0, -30], [13, -36], [26, -29], [30, -13], [26, 6], [22, 24], [15.5, 36], [8.4, 32], [5.4, 18], [0, 12.6], [-5.4, 18], [-8.4, 32], [-15.5, 36], [-22, 24], [-26, 6], [-30, -13], [-26, -29], [-13, -36]), c); eye(-10.4, -12, 4.6); eye(10.4, -12, 4.6); cheek(-19, -3.4, 4.6); cheek(19, -3.4, 4.6); smile(0, -4, 14, 1.8); gleam(-19, -23, 3, 6.4, .5, .95); });
      K.at(29, 8, .32, 1, () => { paint(rbox(-3.8, -10, 8.6, 48, 4.2), b, { x: () => patch(rbox(-5, 12, 12, 5, 0), "255,255,255", .8) }); paint(rbox(-12.6, -33, 11, 24, 2.4), "236,250,255", { w: 1.3, x: () => { for (const y of [-28, -22, -16]) { K.poly([[-14, y], [-2, y]], false); K.line("rgb(120,216,190)", 1.8); } } }); paint(rbox(-4.2, -35.4, 9.4, 28.6, 4.2), b); });
      for (const [x, y, r] of [[13.6, -34, 4.4], [21, -41, 2.8], [6, -41.6, 2.6]]) { K.oval(x, y, r, r); K.fill("rgba(214,244,255,.92)"); K.line("rgba(120,190,235,.9)", 1); gleam(x - r * .3, y - r * .35, r * .3, r * .24, 0, 1); }
      K.spark(-42, -30, 6.4, "rgb(255,255,255)"); K.spark(-37, 32, 4.4, "rgb(255,255,255)");
    },
    heart() {
      const c = "255,84,122", h = (x, y, s, q) => K.at(x, y, q, s, () => { paint(way([0, 9.4], [-3.6, 6.4, -10.4, 2.4, -10.4, -2.8], [-10.4, -8, -3.4, -9.6, 0, -4.6], [3.4, -9.6, 10.4, -8, 10.4, -2.8], [10.4, 2.4, 3.6, 6.4, 0, 9.4]), "255,150,178", { w: 1.2 }); });
      paint(way([0, 40], [-14, 27, -43, 11, -43, -11], [-43, -34, -13, -40, 0, -19], [13, -40, 43, -34, 43, -11], [43, 11, 14, 27, 0, 40]), c); eye(-12.6, -7, 4.8); eye(12.6, -7, 4.8); cheek(-22.4, 2, 5); cheek(22.4, 2, 5); smile(0, 2, 15, 2); gleam(-26.6, -19.6, 4.6, 8, .62, .7); gleam(-33.4, -8.4, 1.9, 3, .3, .6); h(37, -36, .92, .3); h(-40, 30, .7, -.3);
    },
    fox() {
      const c = "255,140,56", w = "255,246,234", s = "104,60,66";
      const T = [[6, 35], [20, 39.6], [34, 34], [40.6, 20], [36, 6], [35, -6], [41, -17]], at = (z) => { const n = T.length - 1, i = Math.min(n - 1, Math.floor(z * n)), u = z * n - i, p = (j) => T[clamp(j, 0, n)], q = (k) => { const [a, b, c1, d] = [p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k]]; return .5 * (2 * b + (c1 - a) * u + (2 * a - 5 * b + 4 * c1 - d) * u * u + (3 * b - a - 3 * c1 + d) * u * u * u); }; return [q(0), q(1)]; };
      const N = 40, side = (z) => { const o = at(z), m = at(Math.min(1, z + .02)), l = at(Math.max(0, z - .02)), a = Math.atan2(m[1] - l[1], m[0] - l[0]), r = 3.4 + 7.8 * Math.pow(sin(PI * Math.pow(z, .72)), .8) * (z > .995 ? 0 : 1); return [o, a, z >= 1 ? .4 : r]; }, L = [], R = []; for (let i = 0; i <= N; i++) { const [o, a, r] = side(i / N); L.push([o[0] + sin(a) * r, o[1] - cos(a) * r]); R.unshift([o[0] - sin(a) * r, o[1] + cos(a) * r]); }
      paint(blob(...L, ...R), c, { x: () => { for (let i = 0; i < 7; i++) { const [o, a, r] = side(.2 + i * .085); K.at(o[0], o[1], a, 1, () => { K.curve(-1.6, -r - 1, 3.4, 0, -1.6, r + 1); K.line(K.rgb("255,214,160"), 2.3); }); } const [o, a] = side(.9); K.at(o[0], o[1], a, 1, () => patch(way([-4, -14], [-7.4, -4, -3, 0], [-7.4, 4, -4, 14], [16, 14], [16, -14]), w)); } });
      paint(blob([-10, -4], [2, 2], [10, 16], [11, 32], [3, 41.6], [-12, 41.8], [-25, 41], [-30, 31], [-28, 16], [-20, 2]), c, { x: () => patch(blob([-11, 0], [-2, 8], [-3, 22], [-10, 31], [-17, 22], [-19, 8]), w) }); for (const x of [-16.4, -3.6]) paint(rbox(x - 5.4, 20, 10.8, 22, 5.2), c, { w: 1.3, x: () => patch(rbox(x - 8, 32, 16, 12, 0), s) });
      both(-10, () => { paint(way([25.6, -13], [29, -33, 24.4, -42.4], [22.6, -45, 19.6, -42], [10.4, -34, 4, -29]), c); patch(way([25, -30], [27.4, -38, 24.4, -42.4], [22.6, -45, 19.6, -42], [17, -40, 15, -38]), s); patch(way([21.8, -21], [23.6, -28, 21.8, -33], [15.6, -28.6, 11, -25]), "255,214,196"); });
      paint(way([-10, -33], [4, -33, 14, -25, 17.4, -14], [15.4, -5, 4, -1], [-3, 3, -7, 8], [-10, 11, -13, 8], [-17, 3, -24, -1], [-35.4, -5, -37.4, -14], [-34, -25, -24, -33, -10, -33]), c, { x: () => both(-10, () => patch(way([30, -13], [17, -13, 10, -4], [6, 1, 0, 0.6], [0, 14], [30, 14]), w)) });
      eye(-20, -12.4, 4.6); eye(0, -12.4, 4.6); cheek(-26, -4, 3.8); cheek(6, -4, 3.8); K.oval(-10, 5.4, 3.7, 3); K.fill(K.rgb(INK)); gleam(-11.2, 4.4, 1.2, .8, -.3, .8);
    },
    spider() {
      const c = "164,120,250", d = "122,82,214", w = g2.createLinearGradient(0, -52, 0, -28); w.addColorStop(0, "rgba(214,222,240,0)"); w.addColorStop(1, "rgb(214,222,240)"); K.poly([[0, -52], [0, -18]], false); K.line(w, 2.2);
      for (const q of [-1, 1]) [[[14, -6], [27, -27], [38, -31], [43, -19]], [[17, 2], [33, -10], [43, -6], [46, 7]], [[17, 11], [33, 9], [41, 17], [41.6, 30]], [[13, 19], [25, 25], [30, 34], [27, 43]]].forEach((p) => { rope(p.map(([x, y]) => [x * q, y]), d, 4.4); const e = p[3]; K.oval(e[0] * q, e[1], 3.6, 3); K.fill(K.rgb(INK)); K.oval(e[0] * q, e[1] - .4, 2.6, 2.1); K.fill("rgb(255,150,186)"); });
      paint(oval(0, 6, 24.5, 23), c, { x: () => { for (const [x, y, r] of [[-9, -13.4, 2.6], [0, -15, 3.2], [9, -13.4, 2.6]]) patch(oval(x, y, r), "255,206,92"); } }); eye(-9, 2.6, 6.4); eye(9, 2.6, 6.4); cheek(-17, 12, 4.4); cheek(17, 12, 4.4); smile(0, 12, 12, 1.9); gleam(-14.6, -7.6, 3.6, 2.2, -.7, .6);
    },
  };

  // ======== a finger ends it, and only that: the page under it never gets this touch (no talk opens, no chip, no drawing). Two quick taps are still «silent» and a long press
  // still a meeting: shush.js and meet.js listen where this one does, before the page. A touch that comes just after a song's last note was meant for the song too (tillUp)
  function finger(e) {
    const t = Date.now(), id = e.pointerId;
    if (e.type === "pointerdown") { if (e.isPrimary) { down.clear(); fingers.clear(); } down.add(id); if (cur) stop("finger"); else if (t >= tillUp) return; fingers.set(id, false); tillUp = t + 700; return void e.stopPropagation(); }
    if (e.type === "click") { if (t < tillUp) e.stopPropagation(); return; } const mine = fingers.get(id), up = e.type !== "pointermove"; if (up) { down.delete(id); fingers.delete(id); } if (mine == null || e.type === "pointercancel") return;
    e.stopPropagation(); if (!up) return; tillUp = Math.max(tillUp, t + 420); if (mine && e.target) e.target.dispatchEvent(new W.PointerEvent("pointercancel", { pointerId: id, pointerType: e.pointerType, isPrimary: e.isPrimary, bubbles: true }));   // (it was down before she began: for the page it ends here, and was no tap)
  }
  // ======== while she sings she is busy, for everyone who asks: the parts that have ideas of their own (alive, gaze, beat, moments, sky, morning, pals …) all ask Draw.busy before
  // they act, and an animation of hers that nobody asked for doesn't start in the middle of a song
  function hook() {
    const d = W.Draw, g = d && Object.getOwnPropertyDescriptor(d, "busy"); if (g && g.get && g.configurable) { drawing = () => !!g.get.call(d); Object.defineProperty(d, "busy", { configurable: true, enumerable: g.enumerable, get: () => !!cur || drawing() }); }
    const f = W.Fx, play0 = f && f.play; if (play0) f.play = function (name, o) { return cur && !(o && o.tool) ? false : play0.apply(this, arguments); };
    for (const k of ["pointerdown", "pointermove", "pointerup", "pointercancel", "click"]) W.addEventListener(k, finger, true);
    const S = W.FaridaScreen; if (S && S.on) S.on((awake) => { if (!awake) stop(held() || "screen"); }); if (S && S.app) S.app((id) => { if (id) stop(id === "meet" ? "meeting" : "app"); });
    if (P && P.on) P.on("pause", () => stop("pause")); D.addEventListener("visibilitychange", () => { if (D.hidden) stop("hidden"); });
  }

  const X = W.FaridaSongs = {
    get till() { return tillUp; },   // build 94: until then a touch is the song's (talk.js: the finger that ends one doesn't open a talk)
    hello: null,   // set by talk.js: → a promise of a small spoken sound of hers for its first notes, or null
    get ready() { return book().length > 0; }, get on() { return !!cur; }, get no() { return no; }, talk: { over: null }, clock: () => Date.now(), readyS: 10,   // (so long its sound is waited for)
   
    lag: 0,   // seconds more, for a speaker that is later than it says (one on Bluetooth): the words and the hands wait for it
    list: () => order(true).map((s) => ({ id: s.id, title: s.title, lang: s.lang, dur: s.dur })), asked, start, go, stop, play: (id, why) => (start(id, why) ? go() : Promise.resolve(false)),
    now: () => (cur ? { id: cur.s.id, t: Math.max(0, Math.round((cur.sung ? heard() : 0) * 1000) / 1000), dur: cur.s.dur } : null), hb: () => today().join(".").slice(0, 24),
    held, reload: () => { M = null; next = null; lastId = ""; miss = 0; for (const k in lost) delete lost[k]; overAt = askedAt = listAt = -1e12; }, S: { get cur() { return cur; }, get next() { return next; }, art, MINE, sizes, big, heard },   // (for the tests)
  };
  if (D && D.addEventListener) { try { hook(); } catch (e) { diag(e, "hook"); } }
})(typeof window === "undefined" ? globalThis : window);
