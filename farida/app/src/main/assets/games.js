// Farida's games with the children (build 83). He said, Dec 23 at 22:26: «و دايما غيري الالعاب غير اكس او / اي حجات جديده / فزوره . لعبه .
// قوللها تستخبي فالقوضه و انتي تخمني مكانها . العاب اطفال كده / طلعلها صورتين فعنيكي و قوللها طلعي اختلافات و هيا تقولها بالصوت . حجات كده».
// The tablet itself plays: it chooses, shows, judges and hints; her voice only says the line it is given («قولي بصوتك الجملة دي زي ما هي»: 8 of 8
// right, measured; a game left to the voice loses count and gives the answer away). So the ring is on the picture the moment the word is
// written, before her voice comes.
//   spot   two pictures in her eyes, three things differ          riddle  a riddle, a hint, then the shadow of what it is
//   hide   the child hides in the room, her camera follows where to (seek.js), she says it    gone    four things, she blinks, one is gone
//   shadow whose shadow is it?                                     odd     three of a kind and a stranger
//   count  how many are there?                                     cry     who says «مياو»?
//   rps, fingers, draw = the ones she had (rps.js, draw.js), in the same round of games. X-O only when it is asked for by its name.
// Another game each time: the one played longest ago; the pictures and the riddles too.
//   hear(txt, u)  the child's words → {say: her line word for word} | {line: a note before the words} | null (not a game's matter). Asked twice for the
//                 same ask u (early, and when the words are whole): the second time starts from where the first one did
//   own(txt, whole, toHer)  hide and seek only: what is said while her eyes are shut (→ handled here; null = the ordinary way; "wait" = not whole yet)
//   start(id, his words), next(), end(why), tap(eye, x, y) (a finger on a picture), tick() (what waits for her voice, a child who is silent), busy, hb()
// Pure words and numbers here; the windows are game-view.js, the pictures game-scenes.js and game-pics.js, what is said to whom talk.js (X.talk).
(function (W) {
  "use strict";
  const KEY = "faridaGames", MIN = 60000;
  const flat = (t) => " " + String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " ";
  let G = null, M = { t: {}, s: {}, v: {}, n: 0 }, seed = 7, timer = 0;
  const S = { n: 0, right: 0, wrong: 0, done: 0, hints: 0, last: "", counts: 0, more: 0, old: 0 };
  const now = () => (X.now ? X.now() : Date.now());
  const load = () => { try { const o = JSON.parse(W.localStorage.getItem(KEY) || "null"); if (o && o.t) M = { t: o.t, s: o.s || {}, v: o.v || {}, n: o.n || 0 }; } catch (e) {} seed = (Date.now() % 2147483000) + 1; };
  const save = () => { try { W.localStorage.setItem(KEY, JSON.stringify(M)); } catch (e) {} };
  const rnd = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }, int = (n) => Math.floor(rnd() * n);
  const shuffle = (l) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = int(i + 1), x = l[i]; l[i] = l[j]; l[j] = x; } return l; };
  /** n of these, the ones used longest ago first (among equals: by lot), and they are used now */
  function fresh(kind, keys, n) {
    const l = shuffle(keys).sort((a, b) => (M.s[kind + a] || 0) - (M.s[kind + b] || 0)).slice(0, n || 1); M.n++; l.forEach((k, i) => { M.s[kind + k] = M.n + i / 100; }); return l;
  }
  // ---- how she talks: {to a girl|to a boy|to a few}; a line has more than one way, another one each time
  const papa = () => { const F = W.Faces, t = F && F.S && F.S.ownerSeenAt; return !!t && now() - t < 60000; };
  const sex = () => { let f = null; try { f = W.FaridaPals && W.FaridaPals.friend(); } catch (e) {} return f ? f.g : G ? G.g : papa() ? 0 : 2; };   // (a girl, a boy, a few or nobody known; he plays himself: a man)
  const gx = (t, g) => String(t).replace(/\{([^|}]*)\|([^|}]*)\|([^}]*)\}/g, (_, f, m, l) => (g === 1 ? f : g === 0 ? m : l));
  const LINES = {
    good: ["برافو {عليكي|عليك|عليكم}!", "{شاطرة|شاطر|شاطرين} أوي!", "أيوه بقى، صح كده!", "يا سلام {عليكي|عليك|عليكم}!", "هييه، صح!", "الله {عليكي|عليك|عليكم}، هي دي!"],
    again: ["كمان مرة ولا نلعب لعبة تانية؟", "نلعبها تاني ولا {عايزة|عايز|عايزين} لعبة غيرها؟"],
    bye: ["ماشي {يا قمر|يا بطل|يا حلوين}! لعبنا حلو أوي النهارده!", "طيب {يا حبيبتي|يا حبيبي|يا حبايبي}! اتبسطت أوي وأنا بلعب {معاكي|معاك|معاكم}!"],
    which: ["عندي ألعاب كتير! الجنية اللي بتقرا أفكار{ك|ك|كم}، واختلافات بين صورتين، واستغماية، وفوازير، وصوت مين، وخمّن وشي، وحجرة ورقة مقص! {تحبي|تحب|تحبوا} نلعب إيه؟", "بعرف ألعب فوازير، واستغماية، واختلافات بين صورتين، ومين اللي اختفى! {تختاري|تختار|تختاروا} إيه؟"],
    bored: ["{زهقانة|زهقان|زهقانين}؟ طب يلا نلعب! اختلافات بين صورتين، ولا استغماية، ولا فوازير؟", "لأ مفيش زهق وأنا هنا! {تحبي|تحب|تحبوا} فزورة، ولا استغماية، ولا اختلافات بين صورتين؟"],
    quiet: ["شكل{ك|ك|كم} {مشغولة|مشغول|مشغولين}! لما {تحبي تلعبي|تحب تلعب|تحبوا تلعبوا} تاني {ناديني|ناديني|نادوني}!"],
    spot: ["{بصي|بص|بصوا} في عينيا! في كل عين صورة، والاتنين شبه بعض إلا تلات حاجات! {قوليلي|قولي|قولولي} إيه اللي مختلف؟",
      "عندي صورتين في عينيا، شبه بعض بالظبط، بس مستخبي فيهم تلات اختلافات! {تعرفي تطلعيهم|تعرف تطلعهم|تعرفوا تطلعوهم}؟"],
    spotNext: ["يلا صورة جديدة! {طلعيلي|طلعلي|طلعولي} التلات اختلافات!", "وأدي صورتين تانيين! إيه اللي مختلف فيهم؟"],
    spotSeen: ["دي لقيناها خلاص! {دوري|دور|دوروا} على حاجة تانية!", "أيوه دي طلعناها! في غيرها، {بصي|بص|بصوا} كويس!"],
    spotSame: ["لأ، # هنا زي هنا بالظبط! {بصي|بص|بصوا} تاني!", "أممم… # زي بعض في الصورتين! {دوري|دور|دوروا} على غيرها!"],
    spotNo: ["أممم، لأ مش دي! {بصي|بص|بصوا} على الصورتين تاني!", "لأ مش دي! {قارني|قارن|قارنوا} بين عيني اليمين وعيني الشمال!"],
    help: ["أساعد{ك|ك|كم} شوية: ", "{خدي بالك|خد بالك|خدوا بالكم}: ", "هقول{لك|لك|لكم} حاجة تساعد: "],
    riddle: ["عندي فزورة حلوة! ", "{اسمعي|اسمع|اسمعوا} الفزورة دي! ", "فزورة جديدة! "],
    riddleNext: ["{خدي|خد|خدوا} دي كمان: ", "طب ودي: ", "والفزورة دي بقى: "],
    no: ["لأ مش دي! ", "قرب{تي|ت|توا}، بس لأ! ", "أممم لأ! "],
    think: ["{فكري|فكر|فكروا} على مهل{ك|ك|كم}… ", "لسه {بتفكري|بتفكر|بتفكروا}؟ "],
    lost: ["دي كانت صعبة! الإجابة: ", "{غلبتك|غلبتك|غلبتكم} المرة دي! الإجابة: "],
    hide: ["يلا نلعب استغماية! {استخبي|استخبى|استخبوا} في الأوضة بسرعة، وأنا هغمّض عينيا وأعد لحد #!", "استغماية؟ يلا بينا! {استخبي|استخبى|استخبوا} بسرعة، وأنا هغمّض عينيا وأعد لحد # وأدوّر علي{كي|ك|كم}!"],
    hideNext: ["يلا كمان مرة! {استخبي|استخبى|استخبوا} في حتة جديدة بسرعة، وأنا هغمّض وأعد لحد #!", "تاني؟ يلا! {غيّري|غيّر|غيّروا} المكان، وأنا هغمّض عينيا وأعد لحد #!"],
    surely: ["ها #؟ صح كده؟ {اطلعي|اطلع|اطلعوا} بقى!", "صح ولا لأ #؟ {قوليلي|قولي|قولولي}!", "ها #؟ أنا كده شفت{ك|ك|كم} ولا لسه؟"],
    peek: ["لقيت{ك|ك|كم} خلاص! نلعبها تاني ولا لعبة تانية؟", "أهو {طلعتي|طلعت|طلعتوا}! {تحبي|تحب|تحبوا} نلعبها تاني ولا لعبة غيرها؟"],
    hideCount: ["واحد… اتنين… تلاتة… أربعة… خمسة… ستة… سبعة… تمانية… تسعة… عشرة!"], hideWait: ["طيب طيب، هعدّ تاني على مهلي! واحد… اتنين… تلاتة… أربعة… خمسة… ستة… سبعة… تمانية… تسعة… عشرة!"],
    seek: ["خلاص، فتّحت عينيا! أممم… يا ترى {إنتي|إنت|إنتوا} #؟", "فتّحت! أنا جاية أدوّر علي{كي|ك|كم}… {إنتي|إنت|إنتوا} #؟"],
    guess: ["طب… {إنتي|إنت|إنتوا} #؟", "أممم… يبقى {إنتي|إنت|إنتوا} #! صح؟", "سامعة صوت ضحك! {إنتي|إنت|إنتوا} #؟", "عرفت عرفت! {إنتي|إنت|إنتوا} #؟"],
    found: ["هييه! لقيت{ك|ك|كم}! {كنتي|كنت|كنتوا} #! نلعبها تاني ولا لعبة تانية؟", "أيوه بقى! {كنتي|كنت|كنتوا} #! أنا شاطرة أوي! نلعب تاني ولا لعبة غيرها؟"],
    lostHide: ["{غلبتيني|غلبتني|غلبتوني}! أنا مش لاقيا{كي|ك|كم} خالص! {قوليلي إنتي|قولي إنت|قولولي إنتوا} فين؟"],
    beat: ["#! ماجاش في بالي خالص! {شاطرة|شاطر|شاطرين} أوي! نلعبها تاني ولا لعبة تانية؟"],
    danger: ["لأ لأ، هناك خطر! {اطلعي|اطلع|اطلعوا} بسرعة، و{استخبي|استخبى|استخبوا} في حتة أمان جوه الأوضة!"],
    gone: ["{بصي|بص|بصوا} كويس على الأربع صور دول و{احفظيهم|احفظهم|احفظوهم}! أنا هغمّض عينيا لحظة، وواحدة منهم هتختفي… يا ترى مين اللي اختفى؟"],
    goneNext: ["يلا أربعة جداد! {احفظيهم|احفظهم|احفظوهم} كويس… هغمّض… مين اللي اختفى؟", "وكمان مرة، {بصي|بص|بصوا} عليهم كويس… هوب! مين اللي اختفى؟"],
    shadow: ["{بصي|بص|بصوا} على الضل اللي في عيني! ده ضل مين؟ # ؟"], shadowNext: ["والضل ده بقى، ضل مين؟ # ؟"],
    odd: ["أربع حاجات في عينيا، تلاتة منهم صحاب، وواحدة غريبة مش زيهم! مين الغريبة؟"], oddNext: ["طب ودول؟ مين اللي مش زي الباقي؟", "وهنا؟ مين الغريب في وسطهم؟"],
    count: ["يلا {عدّي|عدّ|عدّوا} معايا! كام # في عينيا؟"], countNext: ["طب وهنا؟ كام #؟", "ودلوقتي؟ {عدّي|عدّ|عدّوا} كويس، كام #؟"],
    cry: ["{اسمعي|اسمع|اسمعوا} الصوت ده: # ده صوت مين فيهم؟"], cryNext: ["والصوت ده: # يبقى مين؟", "طب مين بيقول: # ؟"],
    rps: ["يلا حجرة ورقة مقص! {حضّري إيدك|حضّر إيدك|حضّروا إيديكم} قدام عينيا… حجرة، ورقة، مقص!"], rpsNext: ["يلا كمان دور! حجرة، ورقة، مقص!"],
    fingers: ["{ارفعي صوابعك|ارفع صوابعك|ارفعوا صوابعكم} قدام عينيا، وأنا أقول {رافعة|رافع|رافعين} كام صباع! يلا!"],
    feel: ["{بصي|بص|بصوا} على وشي كويس! أنا حاسة بإيه دلوقتي؟", "هعمل وش، و{إنتي|إنت|إنتوا} {تخمني|تخمن|تخمنوا} أنا حاسة بإيه! يلا، {بصي|بص|بصوا} في عينيا!"], feelNext: ["طب ودلوقتي؟ أنا حاسة بإيه؟", "والوش ده بقى؟ حاسة بإيه؟", "{بصي|بص|بصوا} تاني! أنا كده إيه؟"],
    draw: ["يلا نرسم سوا! {ارسمي بصباعك|ارسم بصباعك|ارسموا بصوابعكم} على الشاشة، وأنا أقول دي إيه!"],
  };
  const say = (k, put) => { const l = LINES[k], i = (M.v[k] = ((M.v[k] == null ? int(l.length) - 1 : M.v[k]) + 1) % l.length); return gx(l[i], G ? G.g : sex()).replace("#", put == null ? "" : put); };
  const own = (t) => gx(t, G ? G.g : sex()), join = (...l) => l.filter(Boolean).join(" ").replace(/\s+([؟!،:])/g, "$1").replace(/\s+/g, " ").trim();
  const LEFT = ["", "فاضل واحدة بس!", "فاضل اتنين!", "فاضل تلاتة!"], NUM = ["صفر", "واحد", "اتنين", "تلاتة", "أربعة", "خمسة", "ستة", "سبعة", "تمانية", "تسعة", "عشرة"];

  // ---- the child's words
  const PRE = "و?(?:ال|بال|لل|فال|عال)?";   // (a bare «بـ»، «لـ»، «فـ» made pictures of everyday words: «بكره» a ball, «لونه» a balloon, «فقط» a cat)
  const has = (words, t) => { try { return new RegExp(" " + PRE + "(?:" + words + ")(?= )").test(t); } catch (e) { return false; } };
  /** a small child's letters: ش for س, ل for ر … the same thing after this */
  const baby = (w) => w.replace(/^(?:و|ف)?(?:ال|بال|لل)(?=\S{3})/, "").replace(/[شصث]/g, "س").replace(/[رغ]/g, "ل").replace(/[قكء]/g, "ك").replace(/[ذظضز]/g, "د").replace(/ط/g, "ت").replace(/ح/g, "ه");
  function off(a, b) { if (Math.abs(a.length - b.length) > 1) return 9; let r = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const s = [i]; for (let k = 1; k <= b.length; k++) s[k] = Math.min(r[k] + 1, s[k - 1] + 1, r[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1)); r = s; } return r[b.length]; }
  /** which of these did the child name? l = [{words}] → the ones; when none fits letter for letter, the only one that nearly does */
  function named(l, t) {
    const hit = l.filter((x) => has(x.words, t)); if (hit.length) return hit;
    const ws = t.trim().split(" ").filter((w) => w.length >= 4 && !STOPS.test(w)).map(baby).filter((w) => w.length >= 3); if (!ws.length || t.trim().split(" ").length > 6) return [];
    const near = l.filter((x) => x.words.split("|").map((w) => w.replace(/\\S[*+]|\(\?:|[()\\*+?]/g, "")).filter((w) => w.length >= 4 && !w.includes(" ")).map(baby).some((w) => ws.some((v) => v[0] === w[0] && off(v, w) <= (w.length >= 4 ? 1 : 0)))); return near.length === 1 ? near : [];
  }
  const STOPS = /^(?:بكره|فكره|لونه|لونها|فيلم|قطع\S*|بيت\S{2,}|وحش[تان]\S+|فريده|عارف\S*|عايز\S*|عاوز\S*|مختلف\S*|موجود\S*|الصوره|الصورتين|اللي|اختفي|هناك|دلوقتي)$/;
  const FILL = /^(?:يا|فريده|فريد|هي|هو|دي|ده|دا|اه|ايوه|ايوا|طب|طيب|يعني|بس|كده|انا|احنا|اللي|في|فيه|علي|هنا|هناك|بتاع|بتاعه|و|يلا|صح|ممكن|اممم?|لا|مش|عشان)$/;
  const bare = (t) => t.trim().split(" ").filter((w) => w && !FILL.test(w));
  const YES = /^ (?:(?:يا|فريده|طب|طيب|هييه|ياي|هيه) )*(?:ا?يوه|ايوا|اه+|ايه|يس|ييس|صح|صحيح|ماشي|اوكي?|يلا|طبعا|اكيد|موافق\S*|برافو|عرفتي|لقيتيني|لقيتينا|شاطره) /, NO = / (?:لا|لاء|لاا+|نو|غلط|ابدا|مش هنا|مش صح|بارد|تؤ) /;
  const FOUND = /^ (?:(?:يا|فريده|طب|طيب|هييه|ياي|هيه) )*(?:ا?يوه|ايوا|اه+|يس|ييس|صح|صحيح|اكيد|برافو|عرفتي\S*|لقيتيني|لقيتينا|شاطره|انا (?:هنا|هناك) )/;   // (hide and seek: «يلا»، «ايه؟»، «ماما تعالي» had each been «أيوه»)
  const STOP = / (?:كفايه|زهقت من|بطلي|وقفي|بس بقي|نوقف|خلاص مش|مش (?:عايز\S*|عاوز\S*) (?:العب|نلعب|تاني|كمان|خلاص|اللعبه|لعب)|(?:مش )?هلعب تاني|مش هنلعب|خلصنا لعب) |^ (?:(?:يا|فريده|طب|طيب|لا) )*(?:خلاص|زهقت|مش (?:عايز\S*|عاوز\S*))(?: (?:يا|فريده|شكرا|بقي))* $/;
  const BYE = / (?:مع السلامه|باي|باي باي|تصبحي علي خير|تصبح علي خير|هنام|هروح انام) /, HURT = / (?:وقعت|اتعور\S*|بيوجع\S*|بتوجع\S*|ضربني|ضربتني|بعيط|عيطت|خايف\S*|الحمام|جعان\S*|عطشان\S*) /;
  const OTHER = / (?:لعبه (?:تانيه|تاني|غيرها|جديده|كمان|غير دي)|غير(?:ي|يها|ها) اللعبه|غيريها|العاب تانيه|حاجه تانيه|نلعب حاجه|اللي بعدها) /, MORE = / (?:كمان|تاني|تانيه|زيها|كملي|نكمل|منها) /;
  const LOST = / (?:مش عارف\S*|معرفش|ماعرفش|ما اعرفش|معرفتش|ماعرفتش|مش لاقي\S*|مش شايف\S*|قوليلي انتي|قولي انتي|قوليها انتي|ساعديني|ساعدينا|غلبتيني|صعب|صعبه|الاجابه|الحل|غلب حماري) |^ (?:(?:يا|فريده|طب|طيب) )*(?:فين|قولي|قوليلي|ايه هي|ايه هو|هي ايه|هو ايه|مين) $/;
  const WHAT = / (?:عيدي|قولي تاني|قوليها تاني|مسمعتش|ماسمعتش|مش سامع\S*|بتقولي ايه|نلعب ازاي|اعمل ايه|نعمل ايه|مش فاهم\S*) |^ (?:(?:يا|فريده) )*(?:نعم|ايه|ها) $/;
  // build 97, hide and seek while her eyes are shut: more time · we are ready · «you are looking!» · how far she counts («عدي لحد عشرين»)
  const DONE = /^ (?:(?:يا|فريده|طب|طيب|لا) )*(?:خلاص|كفايه)(?: (?:يا|فريده|شكرا|بقي|عد))* $/, MORETIME = / (?:ما ?تفتحيش|متفتحيش|اوعي تفتحي|م(?:ا ?ا?)?ستخب\S*ش|علي مهلك) /, LATER = / (?:لسه|استني|شويه|دقيقه|ثانيه|لحظه|بالراحه) /, READY = / (?:خلاص|خلاويص|كفايه|جاهز\S*|استخبيت|استخبينا|يلا|افتحي|فتحي|تعالي|دوري|اوكي?) /,
    PEEP = / (?:ما?تبصيش|بتبصي|تبصي|بصيتي|ما?تغشيش|بتغشي|تغشي|غشاشه|غش|شايفاني|شايفانا|مغمضه|غمضي|مفتحه|بتشوفي) /;
  const TILL = ["", "واحد|واحده", "اتنين", "تلاته|تلات", "اربعه", "خمسه", "سته", "سبعه", "تمانيه|تمنيه", "تسعه", "عشره", "ا?حداشر", "اتناشر|اطناشر|اثناشر", "تلا?تاشر|تلطاشر|ثلاثتاشر", "اربعت?[اط]\\S*شر", "خمست?[اط]\\S*شر", "ستاشر|سطاشر", "سبعت?[اط]\\S*شر", "تما?نت?[اط]\\S*شر", "تسعت?[اط]\\S*شر", "عشرين"].map((x) => new RegExp("^(?:" + x + ")$"));
  /** «عشرين»، «لعشرين»، «٢٠» → 20, no number → 0 or -1 */
  const numb = (x) => { const w = x.replace(/^ل(?=\S{3})/, "").replace(/[٠-٩]/g, (c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c)); return /^\d+$/.test(w) ? +w : TILL.findIndex((q, k) => k && q.test(w)); };
  function upto(t) { const m = / (?:لحد|لغايه|لغايت|لحديت|و?(?:ت?عدي|عد) حد|و?ت?عدي) (\S+)(?= )/g;   // («في حد واحد ورا الباب»: somebody, no number)
    let r, n = 0; while ((r = m.exec(t))) { const i = numb(r[1]); if (i > 0) n = Math.max(3, Math.min(20, i)); m.lastIndex = r.index + 1; } return n; }
  const COUNTS = "صفر واحد اتنين تلاتة أربعة خمسة ستة سبعة تمانية تسعة عشرة حداشر اتناشر تلتاشر أربعتاشر خمستاشر ستاشر سبعتاشر تمنتاشر تسعتاشر عشرين".split(" ");
  // which game do they ask for? (Fable read the first list, Dec 23: «الغاز خلص»، «صوت مين اللي في التلفزيون»، «في اختلاف كبير»، «كانوا بيلعبوا استغماية» had each started one, in
  // the place of her answer.) SURE = a word that is only a game's, all that is said or with a wish; CALLED = any other name, only right after «نلعب / لعبة»; NAME = everything a child
  // may call them, good enough in the middle of a game and right after she told which ones she has
  const PLAYED = "(?:نلعب|العب|العبي|لعبه|نلعبها)(?: (?:بقي|تاني|كمان|معاكي|معايا|معانا|سوا|لعبه|انا|وانتي))*", WISH = / (?:نلعب|العب|العبي|لعبه|عايز\S*|عاوز\S*|عيز\S*|يلا|هاتي|هاتيلي|هاتيلنا|قولي|قوليلي|قوليلنا|احكيلي|احكيلنا|عندك|تعالي|وريني|ورينا|طلعي|طلعيلي|اعملي|اعمليلي|كمان|تاني|تانيه|نعمل|تيجي|اساليني|اسالينا) /;
  const SURE = [["riddle", / (?:ال)?(?:فزوره|فزاير|فوازير|حزوره|حزازير|حزر فزر)(?= )| (?:قولي|قوليلي|قوليلنا|هاتي|هاتيلي|هاتيلنا|احكيلي|عندك) لغز(?= )/], ["hide", / (?:ال)?(?:استغمايه|غمايه|استخبايه)(?= )| خمني (?:انا |احنا )?(?:فين|مكاني|مكاننا)(?= )| (?:ا|ه|هن|ن)ستخب[ياه]\S* (?=.*(?:تدوري|دوري|تخمني|خمني|تعدي|عدي|تغمضي|غمضي|تلاقيني|لاقيني))/],
    ["spot", / (?:ال)?(?:اختلاف|اختلافات|فروق|فرق) (?:اللي )?(?:بين |ما بين |في )?(?:ال)?(?:صورتين|صور)(?= )| (?:ال)?اختلافات بتاع\S* (?:ال)?صور\S*(?= )/], ["rps", / (?:حجره|حجر) و?ورقه(?: و?مقص)?(?= )/], ["fingers", / (?:رافع|رافعه|رافعين) كام (?:صباع|صوابع|صابع)(?= )| كام (?:صباع|صوابع|صابع) (?:انا |احنا )?(?:رافع|رافعه|رافعين)(?= )/], ["gone", / (?:مين|ايه) اللي اختفي(?= )/], ["feel", / [اهن]?خمن(?:ي|لي|يلي)? وش(?:ي|ك)(?= )/], ["try", /^ (?:(?:يا|فريده|ممكن|طب|طيب|يلا|انا|احنا|نفسي|تعالي|بقي|لو|سمحتي) )*(?:(?:نعمل|هنعمل|اعمل|اعملي|اعمليلي|اعمليلنا|يلا|هاتي|هاتيلي|هاتيلنا|عايز|عايزه|عايزين|عاوز|عاوزه|عاوزين) ){1,3}(?:معايا |معاكي |معانا )?(?:لعبه )?(?:ال)?(?:تجربه|تجارب)(?: (?:جديده|تانيه|كمان|سوا|علميه|حلوه|مع|بعض|يا|فريده|بقي|من|فضلك|تاني|دلوقتي))* $/]];
  const CALLED = [["spot", "(?:ال)?(?:اختلاف|اختلافات|اختلافين|فروق|فروقات)"], ["riddle", "(?:ال)?(?:الغاز|لغز)"], ["hide", "(?:ا|ن|ه|هن)ستخب[ياه]\\S*"], ["gone", "(?:ايه|مين) (?:اللي )?اختف\\S*|(?:ال)?(?:ذاكره|اختفاء|حفظ)"], ["shadow", "(?:ال)?(?:ضل|ظل|خيال)"],
    ["odd", "مين (?:ال)?(?:غريب|غريبه|مختلف)|الغريب|الغريبه"], ["count", "(?:ال)?عد|نعد|كام واحده"], ["cry", "صوت مين|مين بيقول|(?:ال)?(?:اصوات|حيوانات)|اصوات (?:ال)?حيوانات"], ["fingers", "(?:كام )?(?:ال)?(?:صباع|صوابع|صابع)"], ["draw", "(?:ال)?رسم|نرسم"], ["feel", "(?:ال)?(?:مشاعر|احاسيس|احساس)|الوشوش|ا?خمن\\S* (?:ال)?وش\\S*|(?:انتي )?حاسه ب(?:ايه|اي)"], ["hunt", "(?:ال)?الوان|مهمه سريه"], ["try", "(?:ال)?(?:تجربه|تجارب)|مستكشف\\S*|(?:ال)?علماء?"]].map((x) => [x[0], new RegExp(" " + PLAYED + " (?:" + x[1] + ")(?= )")]);
  const NAME = [["try", /^ (?:(?:يا|فريده|ممكن|طب|طيب|يلا|انا|احنا|نفسي|تعالي|بقي|لو|سمحتي) )*(?:(?:نعمل|هنعمل|اعمل|اعملي|اعمليلي|اعمليلنا|يلا|هاتي|هاتيلي|هاتيلنا|عايز|عايزه|عايزين|عاوز|عاوزه|عاوزين) ){1,3}(?:معايا |معاكي |معانا )?(?:لعبه )?(?:ال)?(?:تجربه|تجارب)(?: (?:جديده|تانيه|كمان|سوا|علميه|حلوه|مع|بعض|يا|فريده|بقي|من|فضلك|تاني|دلوقتي))* $|^ (?:(?:يا|فريده|ممكن|طب|طيب|يلا|انا|احنا|نفسي|تعالي|بقي|لو|سمحتي) )*(?:(?:نلعب|العب|العبي|عايز\S*|عاوز\S*) )?(?:لعبه )?(?:ال)?(?:تجربه|تجارب)(?: (?:جديده|تانيه|كمان|سوا|علميه|حلوه|مع|بعض|يا|فريده|بقي|من|فضلك|تاني|دلوقتي))* $| (?:نلعب|لعبه) (?:ال)?(?:تجربه|تجارب|مستكشف\S*|علماء?)(?= )/], ["spot", /(?: |ال)(?:اختلاف|اختلافات|اختلافين|فروق|فروقات)(?= )| (?:الفرق|فرق) (?:بين|ما بين) (?:ال)?(?:صورتين|صور)(?= )| صورتين (?:في عين\S*|شبه)/], ["riddle", / (?:ال)?(?:فزوره|فزاير|فوازير|لغز|حزوره|حزازير|حزر فزر)(?= )/],
    ["hide", / (?:ال)?(?:استغمايه|غمايه|استخبي|استخبايه|تستخبي|هستخبي|نستخبي)(?= )| خمني (?:انا |احنا )?(?:فين|مكاني)/], ["gone", / (?:ايه|مين) (?:اللي )?اختف[ياه]| (?:ال)?(?:ذاكره|اختفاء)(?= )/], ["shadow", / (?:ال)?(?:ضل|ظل|خيال) (?:مين|ده|ايه)| لعبه (?:ال)?(?:ضل|ظل|خيال)(?= )/],
    ["odd", / (?:مين|ايه|لعبه) (?:ال)?(?:غريب|غريبه|مختلف)(?= )/], ["count", / (?:نعد|تعد|لعبه (?:ال)?عد|عدي معايا|كام واحده)(?= )/], ["cry", / (?:صوت مين|مين بيقول|اصوات (?:ال)?حيوانات|لعبه (?:ال)?(?:اصوات|حيوانات))(?= )/],
    ["rps", / (?:حجره|حجر) و?ورقه|ورقه مقص/], ["fingers", / كام (?:صباع|صوابع|صابع)(?= )/], ["feel", / (?:(?:ال)?(?:مشاعر|احاسيس)|الوشوش|[ان]?خمن\S* وش\S*|(?:انتي |انا )حاسه ب(?:ايه|اي))(?= )/], ["hunt", / (?:(?:نلعب|العبي?)(?: (?:معايا|معانا|معاكي|سوا|لعبه))* (?:ال)?الوان|لعبه الالوان|(?:ال)?مهمه (?:ال)?سريه|هات(?:ي|و)?لي لون(?= $))(?= )/]];
  const NOTNOW = / (?:مش (?:عايز\S*|عاوز\S*)|بلاش|كفايه|كان|كانت|كانوا|كنت|كنا|امبارح|زمان|بكره|بعدين|بعد|قبل|لما|حل|الحل|هقولك|اقولك|عندي|(?:ب[تين]?|ي)لعب(?!ي )\S*|لعبت\S*|لعبنا|لعبوا|اتفرج\S*|فيلم|كرتون|مسلسل|اغنيه|برنامج|رمضان|نيللي|شيريهان|فطوطه|(?:ال|عال)?تلفزيون|يوتيوب|(?:ال|عال)?موبايل|شغلي\S*|اسم|الشغل|الشغلانه|سعر|بكام|تحميل|نزلي|تنزلي) /;
  const PLAIN = /^(?:و|طب|طيب|يا|فريده|فريد|بقي|ممكن|لو|سمحتي|سمحت|شويه|معايا|معاكي|معانا|سوا|انا|احنا|انتي|كده|دي|ده|دلوقتي|حلوه|جديده|اي|في|بين|من|لي|لنا|اوي|قوي|حبيبتي|يلا|نلعبها|عشان|بحب|بحبها|بنحبها|اه|ايوه|واحده|واحد|بينا|علي|طول|الصورتين|صورتين|الصور|ها|بس|فين|مكاني|دوري|عليا|ايه|اللي|و?انتي|و?احنا|و?انا|و?(?:تلاقيني|لاقيني|تخمني|خمني|تدوري|تعدي|عدي|تغمضي|غمضي)\S*|عينيكي|عنيكي|حبه|نفسي|صعبه|سهله|حلوين|تانيين)$/;
  // «افتحيلي لعبة»، «شغلي لعبة الاختلافات»، «عايزة ألعب على التابلت»: the same asking, with the apps' verb or the place said too (build 84; the learning games' app is
  // «افتحي ألعاب على التابلت», apps.js looks first)
  const PLACE = / (?:(?:علي|في|من) (?:ال)?|عال|بال|ع)(?:تابلت|تابليت|تاب|شاشه)(?= )/, RUN = / (?:افتح|شغل|تفتح|تشغل)(?:ي|يلي|يلنا) (?=(?:(?:لي|لنا|لينا|اي) )?(?:ال)?(?:لعبه|العاب) )/, SOFT = "(?: (?:يا|فريده|ممكن|طب|طيب|يلا|لو|سمحتي|اي|لي|لنا|لينا|بقي|لا|كده|دلوقتي|تاني|كمان|جديده|تانيه|حلوه|غيرها|سوا|نلعبها|عايزه|عايز|عايزين|عاوز|عاوزه|عاوزين))*",
    ONE = new RegExp("^" + SOFT + " (?:ال)?لعبه" + SOFT + " $"), ALLOF = new RegExp("^" + SOFT + "(?: (?:وريني|ورينا|فين))? (?:ال)?العاب(?:ك)?" + SOFT + " $");
  /** the game these words ask for ("" = none). near = she has just told which ones she has */
  const BOUGHT = / (?:جاب\S*|جبت\S*|جبنا|اشتر\S*|بيقول\S*|بتقول\S*|قال|قالت|قالي|قالتلي|قاللي) /;   // «ماما جابت لعبة ألوان» is news, no wish (build 109)
  function asksFor(t, w, near) { const id = asksFor0(t, w, near); return id === "hunt" && BOUGHT.test(t) ? "" : id; }
  function asksFor0(t, w, near) {
    if (W.FaridaRead && W.FaridaRead.wish(t, near)) return "read";   // (build 103, game-read.js: letters, words, numbers)
    if (W.FaridaGenie && W.FaridaGenie.wish(t)) return "genie";   // (build 154, game-genie.js: «لعبة الجني», «خمّني أنا بفكر في مين»)
    if (W.FaridaSaga && W.FaridaSaga.wish(t)) return "saga";   // (build 111, game-saga.js: «احكيلي حدوتة», «كملي الحدوتة»)
    if (NOTNOW.test(t)) return ""; const c = CALLED.find((x) => x[1].test(t)); if (c && w.length <= 10) return c[0]; if (near && w.length <= 6) { const n = NAME.find((x) => x[1].test(t)); if (n) return n[0]; }
    const s = SURE.find((x) => x[1].test(t)); if (!s) return ""; const far = s[0] === "hide" && upto(t) > 0, rest = t.replace(s[1], " ").replace(new RegExp(WISH.source, "g"), " ").replace(new RegExp(WISH.source, "g"), " ").trim().split(" ").filter((x) => x && !PLAIN.test(x) && !(far && (/^(?:و?ت?عدي?|لحد|لغايه|لغايت|لحديت|حد)$/.test(x) || numb(x) > 0))); return rest.length <= (WISH.test(t) && s[0] !== "gone" ? 1 : 0) ? s[0] : "";
  }
  // «بتعرفي تلعبي ايه؟»، «عندك العاب ايه؟» (a child asked it on Dec 23 at 23:05, and then for the differences): she tells them, and the next word chooses
  const WHICH = / (?:(?:ال)?العاب ايه|ايه (?:هي )?(?:ال)?العاب|ب?تلعبي ايه|ه?نلعب ايه|العب ايه|(?:عندك|بتعرفي|تعرفي) (?:كام |اي )?(?:ال)?العاب|العابك|ايه العابك) /, ANYOF = / (?:اي حاجه|اي لعبه|اي واحده|انتي اختاري|اختاري انتي|علي مزاجك|كلهم|يلا) /;
  let offered = 0;

  // ---- what there is to play with
  const sc = () => (W.FaridaScenes && W.FaridaScenes.list) || [], pics = () => (W.FaridaPics && W.FaridaPics.list) || [], pic = (id) => (W.FaridaPics && W.FaridaPics.by[id]) || null;
  const KIND = { animal: "حيوانات", fruit: "فاكهة", ride: "حاجات بنركبها", wear: "حاجات بنلبسها", food: "أكل", nature: "حاجات بره البيت", thing: "حاجات البيت" };
  const WAS = { animal: "كان حيوان", fruit: "كانت فاكهة", ride: "كانت حاجة بنركبها", wear: "كانت حاجة بنلبسها", food: "كانت حاجة بناكلها", nature: "كانت حاجة بنشوفها بره البيت", thing: "كانت حاجة من حاجات البيت" };
  // words of the answer beside its picture's own, the riddle, two hints
  // (build 100: the riddles are in riddles-w.js, and what was told or solved already in riddles.js: one memory for everybody who tells one, which outlives her updates)
  const R = W.FaridaRiddles || null, RIDDLES = R ? R.rows : [];
  const PLACES = [["ورا الستارة", "ستاره|ستاير|ستاره\\S*"], ["تحت الترابيزة", "ترابيزه|طربيزه|طرابيزه|طاوله|سفره"], ["ورا الكنبة", "كنبه|انتريه|صالون|كنب"], ["ورا الباب", "باب"], ["تحت السرير", "سرير"], ["ورا الكرسي", "كرسي|كراسي|فوتيه"],
    ["تحت البطانية", "بطانيه|لحاف|غطا"], ["جنب المكتب", "مكتب"], ["ورا ماما", "ماما"], ["ورا المخدة", "مخده|مخدات"], ["في جيب بابا", "بابا|جيب"]];
  const DANGER = / (?:و|ف|ب)?(?:ال|بال|فال|عال|لل|ل)?(?:تلاجه|ديب فريزر|فريزر|غساله|فرن|بوتاجاز|مطبخ|حمام|بانيو|بلكونه|بلكون|شباك|شبابيك|سطوح|سطح|سخان|منور|سلم|سلالم|دولاب|درج|تلفزيون|شارع|جراج|جنينه|عربيه|اسانسير|سور|بير|بره)(?= )/, RETRY = 9000, TRIES = 3, ROUNDS = 3;

  // ---- the games: fresh(): a new round (its state in G.q); ask: her line for it; answer(t) → her line, null = these words aren't an answer; hint(), give() = the answer
  const cells = (ids, o) => ids.map((id) => Object.assign({ p: id }, o || {}));
  const two = (l) => { const h = Math.ceil(l.length / 2); return [l.slice(0, h), l.slice(h)]; };
  const over = (line) => { G.q.done = true; G.rounds++; S.done++; if (G.rounds % ROUNDS === 0) { G.ask = true; return join(line, say("again")); } return null; };
  /** a picture of a round is over: the next one of the same game in the same breath (its pictures come a moment later: her eyes blink) */
  const then = (line, k, ms) => { const end = over(line); if (end) return end; const was = G.q; GAMES[G.id].fresh(); const nq = G.q; G.q = was; cue("on", ms || 2100, "next", nq); return join(line, GAMES[G.id].again(k, nq)); };
  const right = (words, n) => { S.right++; G.was = { w: words || "", n: n || 0, at: now() }; G.fx = [(G.fx ? G.fx[0] : 0) + 1, "right"]; }, wrong = () => { S.wrong++; G.q.miss = (G.q.miss || 0) + 1; G.fx = [(G.fx ? G.fx[0] : 0) + 1, "wrong"]; };
  const the = (id) => pic(id).the, picks = (n, f) => fresh("p:", pics().filter(f || (() => true)).map((p) => p.id), n);
  /** [her face, the child's words for it, what she is, why, when we make such a face] */
  const FEELS = [
    ["joy", "فرحان\\S*|مبسوط\\S*|سعيد\\S*|فرح|فرحه|بتضحك\\S*|ضاحك\\S*|ضحك\\S*|مبتسم\\S*|هابي", "أنا فرحانة", "عشان بلعب مع{اكي|اك|اكم}", "لما حد يجيبلنا هدية"],
    ["sad", "زعلان\\S*|زعل|حزين\\S*|بتعيط\\S*|هتعيط\\S*|عياط|متضايق\\S*|مضايق\\S*|ساد", "أنا زعلانة", "عشان الآيس كريم بتاعي ساح", "لما لعبتنا تضيع"],
    ["furious", "متعصب\\S*|عصبي\\S*|غضبان\\S*|غاضب\\S*|متنرفز\\S*|متغاظ\\S*|متضايق\\S*|مضايق\\S*|زعلان\\S*|شرير\\S*|انجري", "أنا متعصبة", "عشان حد أكل الشوكولاتة بتاعتي", "لما حد ياخد لعبتنا من غير ما يستأذن"],
    ["scared", "خايف\\S*|خوف|خافت|مرعوب\\S*|مخضوض\\S*|اتخض\\S*|خواف\\S*", "أنا خايفة", "عشان سمعت صوت الرعد", "لما نسمع صوت عالي أوي في الضلمة"],
    ["surprised", "متفاج\\S*|مفاجاه|اتفاج\\S*|مندهش\\S*|مستغرب\\S*|مستعجب\\S*|متعجب\\S*|مصدوم\\S*|مذهول\\S*|مبهور\\S*|مخضوض\\S*|اتخض\\S*", "أنا متفاجئة", "عشان شفت فيل لابس نضارة", "لما حد يعملنا مفاجأة"],
    ["sleepy", "نعسان\\S*|نايم\\S*|نوم|النوم|تنام\\S*|هتنام\\S*|تعبان\\S*|سهران\\S*|مرهق\\S*", "أنا نعسانة", "عشان صحيت بدري أوي", "لما معاد النوم ييجي"],
    ["shy", "مكسوف\\S*|متكسف\\S*|كسوف|خجلان\\S*|خجول\\S*|محرج\\S*|بتتكسف\\S*", "أنا مكسوفة", "عشان {قلتيلي|قلتلي|قلتولي} إني حلوة", "لما حد يقولنا كلام حلو أوي قدام الناس"],
    ["dizzy", "دايخ\\S*|داخت|دوخه|دوخان|دايخه|بتلف|لافه|متلخبط\\S*", "أنا دايخة", "عشان قعدت ألف ألف ألف", "لما نلف حوالين نفسنا كتير"],
    ["love", "بتحبي|بتحب|بتحبنا|حب|الحب|قلب|قلوب|القلب|القلوب|قلبين|عاشق\\S*", "أنا بحب{ك|ك|كم} أوي", "عشان {إنتي قمر|إنت بطل|إنتوا قمرات}", "لما نشوف حد وحشنا أوي وناخده في حضننا"],
  ];
  const BESIDE = /^(?:يا|و|فريده|انتي|انت|شكلك|وشك|باين|اوي|قوي|خالص|جدا|يعني|عايزه?|ده|دي|كده|كدا|ممكن|يمكن|اه|ايوه|طب|طيب|هي|هو|بقي|حد|واحده?|ان|انك|حاسه|حسه|الوش|وش|اهي|اهو|بس|دلوقتي|بص|بصي)$/;
  const GAMES = {
    spot: {
      title: "الاختلافات", can: () => sc().length > 0,
      fresh() {
        const id = fresh("s:", sc().map((s) => s.id), 1)[0], s = sc().find((x) => x.id === id), l = [];
        for (const i of shuffle(s.parts.map((_, i) => i))) { const p = s.parts[i], b = p.b.filter((v) => v !== "right" && v !== "left"); if (!b.length) continue;   // (an animal that only looks the other way: a four-year-old neither finds nor says it)
          if (l.length < 3 && l.every((d) => Math.hypot(s.parts[d.i].at[0] - p.at[0], s.parts[d.i].at[1] - p.at[1]) > 24)) l.push({ i, v: b[int(b.length)], side: l.length === 2 ? 1 - l[0].side : int(2) }); }
        G.q = { sc: id, d: l, got: [] };
      },
      ask: (first) => say(first ? "spot" : "spotNext"), again: () => say("spotNext"),
      parts: () => sc().find((s) => s.id === G.q.sc).parts,
      open: () => G.q.d.filter((d) => !G.q.got.includes(d.i)),
      told(l) { const P = this.parts(); for (const d of l) G.q.got.push(d.i); return l.map((d) => P[d.i].tell[d.v]).join(" "); },
      finish(line) { G.q.done = true; G.rounds++; S.done++; G.ask = true; G.fx = [(G.fx ? G.fx[0] : 0) + 1, "won"]; return join(line, own("كده {لقيتي|لقيت|لقيتوا} التلاتة كلهم! صورة كمان ولا لعبة تانية؟")); },
      found(l) { const t = this.told(l), k = this.open().length; right(l.map((d) => this.parts()[d.i].words).join("|")); G.q.miss = 0; return k ? join(say("good"), t, LEFT[k]) : this.finish(join(say("good"), t)); },
      answer(t) {
        const P = this.parts(), l = named(P.map((p, i) => ({ words: p.words, i, name: p.name })), t); if (!l.length) return null;
        const hit = this.open().filter((d) => l.some((x) => x.i === d.i)); if (hit.length) return this.found(hit);
        if (l.some((x) => G.q.got.includes(x.i))) return say("spotSeen");
        wrong(); return say("spotSame", l[0].name);
      },
      miss() { wrong(); return G.q.miss % 2 ? say("spotNo") : this.hint(); },
      hint() { const d = this.open()[0]; if (!d) return ""; if (G.q.hinted === d.i) return this.give(); G.q.hinted = d.i; S.hints++; return join(say("help"), this.parts()[d.i].hint); },
      give() { const t = this.told([this.open()[0]]), k = this.open().length; G.q.miss = 0; return k ? join(own("{بصي|بص|بصوا}، أهي: "), t, LEFT[k]) : this.finish(join(own("{بصي|بص|بصوا}، أهي: "), t)); },
      tap(eye, x, y) { const P = this.parts(); let b = -1, d = 1e9; P.forEach((p, i) => { const q = Math.hypot(p.at[0] - x, p.at[1] - y); if (q < Math.max(13, p.at[2] * 1.25) && q < d) { d = q; b = i; } }); if (b < 0) return ""; const hit = this.open().filter((o) => o.i === b); if (hit.length) return this.found(hit); return G.q.got.includes(b) ? say("spotSeen") : (wrong(), say("spotSame", P[b].name)); },
      look() { const s = this.parts(), v = [{}, {}]; s.forEach((p) => { v[0][p.k] = v[1][p.k] = p.a; }); for (const d of G.q.d) v[d.side][s[d.i].k] = d.v; const rings = G.q.got.map((i) => s[i].at); return { eyes: v.map((x) => ({ scene: G.q.sc, v: x, rings })), dots: [G.q.got.length, 3] }; },
    },
    riddle: {
      title: "فزورة", can: () => RIDDLES.length > 0, face: true,
      fresh() { G.q = { i: R.riddle((r) => !r[4] || !!pic(r[4]), said) }; },
      r: (q) => RIDDLES[(q || G.q).i], words(q) { return R.words(this.r(q)); },
      ask(first) { return join(say("riddle"), this.r()[0]); }, again(k, q) { return join(say("riddleNext"), this.r(q)[0]); },
      answer(t) { if (!named([{ words: this.words() }], t).length) return null; R.solved(this.r()); right(this.words()); G.q.show = 1; return then(join(say("good"), this.r()[1] + "!")); },
      miss() { wrong(); return join(say("no"), this.hint()); },
      hint() { const r = this.r(), n = (G.q.h = (G.q.h || 0) + 1); S.hints++; const p = r[4] && pic(r[4]); if (n === 1) return join(say("think"), r[3]); if (n === 2 && p && p.shadow) { G.q.show = 2; return own("{بصي|بص|بصوا} على ") + (p.g ? "ضلها" : "ضله") + " في عينيا! يبقى إيه؟"; } return this.give(); },
      give() { const r = this.r(); R.solved(r); G.q.show = 1; return then(join(say("lost"), r[1] + "!")); },
      look() { const r = this.r(), p = r[4]; return G.q.show && p ? { eyes: [0, 1].map(() => ({ cells: [{ p, dark: G.q.show === 2 ? 1 : 0 }] })) } : { eyes: null }; },
    },
    // build 97. He said (Dec 24, 10:45): «فلعبه استغمايه المفروض فريده تغمض عنيها عالتابلت (انيميشن) / لكن فالحقيقه الكاميرا شغاله و بترصد الاطفال فين استخبوا و تقولهم».
    // She tells them to hide (her voice) → count: her hands over her eyes (seek-view.js), her kept numbers on an even beat, «خلاويص؟» → call: a moment for «لسه!» (then she counts on) →
    // open: «خلاص! فتّحت عينيا!» and where her camera saw them go (seek.js), her finger on it → guess: yes, no (the next place), or somebody comes out → again?
    // Kept sentences (kept.js) all of it: in time with the numbers on her screen, and said at once however slow the line is. None there, or they can't be said for 8 s = her voice counts and
    // guesses as in build 83 (q.old)
    hide: {
      title: "استغماية", can: () => true, face: true,
      fresh() { G.q = { st: "hide", l: fresh("h:", PLACES.map((p, i) => i), 7).map(Number), k: 0, n: upto(said) || 10, from: 1, c: 0, more: 0, w: null, old: false }; row = null; going = 0; goes++; if (able()) W.FaridaKept.warm(["num", "call", "wait", "open", "none", "think"]); this.eyes(); },
      /** from now on her camera follows who goes where */
      eyes() { try { if (W.FaridaSeek && W.FaridaSeek.watch) W.FaridaSeek.watch(); } catch (e) { oops("seek", e); } },
      ask(first) { cue("over", 900, "count"); return say(first === false ? "hideNext" : "hide", COUNTS[G.q.n]); }, again() { return this.ask(false); },
      place() { const q = G.q, p = q.w && q.w[q.k]; return p ? p.name : PLACES[q.l[Math.min(q.k, q.l.length - 1)]][0]; },
      // ---- in kept sentences
      count() { if (!able() || G.q.old) return this.count0(); G.q.st = "count"; this.go("count"); return ""; },
      /** where she looks for them: where her camera saw them go, then what else there is in this room, then the jokes; a room she saw nothing of = the places of build 83 */
      places() {
        const q = G.q, F = W.FaridaSeek; let r = { l: [], cam: false, map: false }; try { if (F && F.look) r = F.look(); } catch (e) { oops("seek", e); }
        const out = [], put = (p) => { if (p.name && !out.some((o) => o.name === p.name && (o.side || "") === (p.side || ""))) out.push(p); };
        r.l.forEach((o) => o.k === "front" && o.sure < .6 && r.l.some((x) => x.who != null && x.k !== "front") ? 0 : put({ k: o.k, name: SPOT[o.k], x: o.x, y: o.y, side: o.side, sure: o.sure, who: o.who == null ? "" : o.who }));
        q.l.forEach((i) => { const k = PKIND[i]; if (k && (r.map || out.some((o) => o.k === k))) return; put({ k, name: PLACES[i][0], x: (i * 7 % 5 - 2) * .4, y: (i * 3 % 3 - 1) * .3, side: "", sure: .1, who: "" }); });   // (a sofa that isn't in this room is no guess)
        q.saw = r.cam ? 1 : 0; return out;
      },
      /** one step of hers. Not now (somebody speaks, her line isn't over): again in a moment. Never for 8 s: her voice says it */
      async go(what) {
        const me = G, q = G.q, id = ++goes, t = now(), l = [], o = { steady: false, hear: 2500, line: "" }; let then = "open", pts = []; going = t; fired++; q.wait = null; if (q.what !== what) { q.what = what; q.since = t; }
        if (/^(?:count|wait|shut)$/.test(what)) {   // from the next number on; «لسه!» = five more
          if (what !== "count") l.push([what]); q.head = l.length; for (let i = q.from; i <= q.n; i++) l.push(["num-" + i, i > q.from ? (i > 11 ? BEAT2 : BEAT) : null, .35]); l.push(["call", null, .5]);
          then = "count"; o.steady = true; o.hear = 2600; o.line = (what === "count" ? "" : "ماشي! ") + (q.n >= q.from ? COUNTS[q.from] + "… " + COUNTS[q.n] + "… " : "") + "خلاويص؟";
        } else if (what === "open") {   // «فتّحت عينيا!», and where they are
          if (!q.w) q.w = this.places(); const a = q.w[0], b = q.w.find((p) => p !== a && p.who !== "" && a.who !== "" && p.who !== a.who && p.sure >= .6 && p.k !== "front"), front = !!a && a.k === "front"; l.push(["open"]); pts.push(null);
          if (front && !q.fronts) { l.push(["at-front", null, .6], ["again", null, .3]); pts.push(a, null); then = "front"; }
          else if (a && a.who !== "" && a.sure >= .3 && kind(a)) { l.push([kind(a), null, .8]); pts.push(a); a.said = 1; if (b && kind(b, true)) { l.push([kind(b, true), null, .25]); pts.push(b); b.said = 1; } }
          else { l.push([q.saw ? "none" : "think", null, .6]); pts.push(null); then = "none"; }
        } else if (what === "next") { const p = q.w[q.k]; l.push([kind(p)]); pts.push(p); p.said = 1; }
        else if (what === "peek") { l.push(["peek"]); pts.push(null); then = "peek"; }
        let r = null; try { r = await X.talk.say(l, o); } catch (e) { oops("games say", e); } if (goes === id) going = 0; if (G !== me || G.q !== q || goes !== id) return;
        if (!r) { if (now() - q.since > 8000) return this.voice(what); q.wait = { at: now() + 260, what }; return; }
        fired++; row = r; q.what = ""; q.len = l.length; q.pts = pts; q.st = then; G.at = G.good = now(); if (then === "count") { S.counts++; q.c = q.from - 1; } if (then === "open" || then === "none") q.fresh = what === "open"; if (then === "front") q.fronts = 1; draw();
      },
      /** as it was in build 83: her voice from Google */
      voice(what) {
        const q = G.q; q.old = true; row = null; S.old++; if (/^(?:count|wait|shut)$/.test(what)) { const l = this.count0(what === "wait"); draw(); return tell(l); } if (what === "open") { const l = this.seek(); draw(); return tell(l); }
        if (what === "next") { q.st = "guess"; draw(); return tell(say("guess", this.place())); } this.got(); draw(); return tell(say("peek"));
      },
      count0(wait) { G.q.st = "count"; cue("over", 150, "seek"); return say(wait ? "hideWait" : "hideCount"); },
      seek() { const q = G.q; q.st = "guess"; q.k = 0; q.w = this.places(); return say("seek", this.place()); },
      /** found: the round is over */
      got() { right(); G.q.st = "found"; G.q.wait = null; G.ask = true; G.rounds++; S.done++; },
      /** who stands before her: q.stay = how many stay there while the others hide (a face looked for in vain for 3 s is gone, a turned head isn't), q.more1 = since when there is one more: somebody came
       *  out. A grown-up she knows who comes to look at the screen isn't them, unless it was grown-ups alone who began to play */
      faces(q, t) {
        const F = W.Faces, all = (F && F.here) || 0, l = F && F.presentIds ? F.presentIds() : [], M1 = W.Mind, big = M1 && M1.kid ? l.filter((i) => { try { return !M1.kid(i); } catch (e) { return false; } }) : [], early = /^(?:hide|count|call)$/.test(q.st);
        if (q.st === "hide") { if (all > big.length) q.kids = 1; q.big = (q.big || []).concat(big.filter((i) => !(q.big || []).includes(i))); }
        const n = Math.max(0, all - big.filter((i) => q.kids || !(q.big || []).includes(i)).length); if (q.stay == null) { q.stay = n; q.stayAt = t; }
        if (n >= q.stay) { if (early) q.stay = n; q.stayAt = t; } else if (t - q.stayAt > 3000) { q.stay = n; q.stayAt = t; } if (n <= q.stay) q.more1 = 0; else if (!q.more1) q.more1 = t;
      },
      /** four times a second: → true = nothing else is due now */
      beat(t) {
        const q = G.q, T = X.talk; if (G.ask || !able() || q.old) return false; const i = row ? row.at() : -1;
        if (going) { if (t - going < 4000) return true; going = 0; goes++; }
        if (q.wait) { const w = q.wait; if (t >= w.at) { if (w.what === "first") { q.wait = null; this.next(); } else this.go(w.what); } return true; }
        if (q.st === "count") {
          if (!row) { this.go("count"); return true; } if (t < row.end - 400 && !row.on()) { q.from = q.c + 1; this.go("count"); return true; }   // (her line broke, or something else was said over it: from the next number)
          if (i >= q.head) q.c = Math.max(q.c, Math.min(q.n, q.from + i - q.head)); if (t >= row.end) { q.st = "call"; q.at = row.end; fired++; } G.at = G.good = t; return true;
        }
        if (q.st === "call") { G.good = t; if ((T.his && T.his() && t - q.at < 6000) || t - q.at < 2200) return true; this.go("open"); return true; }   // «خلاويص؟»: a moment for «لسه!»
        if (/^(?:open|none|front|peek)$/.test(q.st)) {
          const on = row && row.on() && t < row.end, st = q.st; if (q.fresh && (!on || i >= q.len - 1)) { q.fresh = false; if (st === "open") tell(say("surely", pet()).replace(/ +([؟!])/g, "$1"), { under: true }); }   // asked while «أهو! شايفة حد …» is still heard: a word with their name right behind it
          if (st === "peek" && (!on || i >= 0) && !q.told) { q.told = 1; tell(say("peek"), { under: true }); } if (on) return true; row = null; fired++; G.at = G.good = t;
          if (st === "peek") this.got(); else if (st === "front") { q.st = "hide"; q.w = null; q.from = 1; q.c = 0; this.eyes(); q.wait = { at: t + 1500, what: "count" }; } else { q.st = "guess"; q.at = t; if (st === "none") { q.wait = { at: t + 1800, what: "first" }; } }
          draw(); return true;
        }
        if (q.st === "guess" && q.more1 && t - q.more1 > 900 && !(T.his && T.his())) { this.go("peek"); return true; }   // somebody came out
        return false;
      },
      /** another place, in a kept sentence when there is one for it */
      next() {
        const q = G.q, i = q.w ? q.w.findIndex((p) => !p.said) : -1; q.wait = null; q.tries = (q.tries || 0) + 1; if (i < 0 || q.tries > 6) { q.st = "where"; fired++; draw(); return void tell(say("lostHide")); }
        q.k = i; q.w[i].said = 1; if (kind(q.w[i])) return void this.go("next"); q.st = "guess"; fired++; draw(); tell(say("guess", q.w[i].name));
      },
      /** «لسه!»: what she says stops, and she counts five more (three times at the most) */
      more() { const q = G.q; if (X.talk.off) X.talk.off(); row = null; S.more++; if (++q.more > 3) return void this.go("open"); if (q.c >= 20) { q.from = 1; q.n = 10; q.c = 0; } else { q.from = q.c + 1; q.n = Math.min(20, Math.max(q.n, q.c) + 5); } q.st = "count"; this.go("wait"); },
      /** what she says stops for their words; if the game goes on after her answer she counts on from there */
      halt() { const q = G.q; if (X.talk.off) X.talk.off(); row = null; going = 0; goes++; q.wait = null; q.from = q.c + 1; q.st = "hide"; fired++; cue("over", 700, "count"); },
      over() { if (row && X.talk && X.talk.off) X.talk.off(); row = null; going = 0; goes++; try { if (W.FaridaSeek && W.FaridaSeek.done) W.FaridaSeek.done(); if (W.Face && W.Face.holdShut) W.Face.holdShut(0); } catch (e) {} },
      // ---- their words
      spoken(t) { const i = PLACES.findIndex((p) => (/ماما|بابا/.test(p[0]) ? / (?:ورا|جنب|جمب|عند|مع|حضن|في جيب) (?:ماما|بابا)(?= )/.test(t) && has(p[1], t) : has(p[1], t))); return i < 0 ? "" : / (?:تحت|ورا|جوه|جنب|فوق|في|علي|عند) \S+ \S*/.test(t) || bare(t).length <= 3 ? PLACES[i][0] : ""; },
      answer(t) {
        const q = G.q, old = q.old || !able(); q.wait = null; if (DANGER.test(t)) { q.st = "hide"; q.from = 1; q.c = 0; q.w = null; this.eyes(); cue("over", 1500, "count"); return say("danger"); }
        if (q.st === "hide" || q.st === "count" || q.st === "call") return !old || q.quit ? null : / (?:لسه|استني|شويه) /.test(t) ? this.count0(true) : q.st === "hide" && / (?:خلاص|استخبيت|استخبينا|جاهز\S*|عدي|يلا) /.test(t) ? this.count0() : null;
        const p = this.spoken(t), yes = FOUND.test(t) && !NO.test(t), told = p && / (?:انا|احنا|كنت|كنا|كنتي) /.test(t);
        if (q.st === "where" || (NO.test(t) && told)) { G.ask = true; G.rounds++; S.done++; q.st = "found"; const m = t.match(/ (?:(?:تحت|ورا|جوه|جنب|فوق|في|علي|عند|بين) )(?:ال)?\S+/); return say("beat", p || (m ? "يااه" : "يا سلام")); }   // («لأ، أنا ورا الباب»)
        if (yes || (p && !NO.test(t))) { const w = p || (old || (q.w && q.w[q.k] && q.w[q.k].said) ? this.place() : ""); this.got(); return w ? say("found", w) : say("peek"); }
        if (NO.test(t) || / (?:سخن|قربتي|بعيد|برد) /.test(t)) return this.nextGuess();
        return null;
      },
      nextGuess() { const q = G.q; if (able() && !q.old) { this.next(); return null; } if (!q.w) q.w = this.places(); q.k++; if (q.k >= 6 || !q.w[q.k]) { q.st = "where"; return say("lostHide"); } return say("guess", this.place()); },
      miss() { return G.q.st === "guess" ? this.nextGuess() : null; }, hint() { return G.q.st === "guess" ? this.nextGuess() || "" : ""; }, give() { G.ask = true; G.q.st = "lost"; return own("طيب {اطلعي|اطلع|اطلعوا} بقى، {إنتي كسبتي|إنت كسبت|إنتوا كسبتوا}! نلعب تاني ولا لعبة تانية؟"); },
      look: () => ({ eyes: null }),
      /** what her face shows (seek-view.js) */
      scene() {
        const q = G.q, st = q.st, p = q.w && q.w[q.k], old = q.old || !able(), shut = /^(?:count|call)$/.test(st) || (st === "hide" && (!!q.wait || q.near)); if (G.ask || st === "found") return { st: st === "found" ? "found" : "look", n: G.rounds };
        return { st: shut ? "shut" : /^(?:open|none|front|peek|guess|where)$/.test(st) ? "open" : "look", at: () => (row ? row.at() : -1), head: q.head || 0, from: q.from, n: q.n, pts: row ? q.pts || [] : [p && (p.said || old) ? p : null], still: !row };   // (counted by her voice from Google: her hands, and no numbers)
      },
    },
    gone: {
      title: "إيه اللي اختفى؟", can: () => pics().length > 11,
      fresh() { const l = picks(4); G.q = { l, x: int(4), st: "see" }; },
      ask() { cue("over", 100, "blink"); return say("gone"); }, again() { return say("goneNext"); },
      blink() { G.q.st = "gone"; },
      hit() { return G.q.l[G.q.x]; },
      answer(t) {
        if (G.q.st === "see") return null;
        const l = named(G.q.l.map((id) => ({ words: pic(id).words, id })), t); if (!l.length) return null;
        if (l.some((x) => x.id === this.hit())) { const p = pic(this.hit()); right(p.words); G.q.st = "back"; return then(join(say("good"), p.the + (p.g ? " رجعت أهي!" : " رجع أهو!"))); }
        wrong(); const p = pic(l[0].id); return join(own("لأ، "), p.the + (p.g ? " لسه موجودة أهي!" : " لسه موجود أهو!"), own("{بصي|بص|بصوا} تاني!"));
      },
      miss() { wrong(); return join(say("no"), this.hint()); },
      hint() { if (G.q.st === "see") return ""; const n = (G.q.h = (G.q.h || 0) + 1); S.hints++; if (n >= TRIES) return this.give(); const p = pic(this.hit()); return n === 1 ? join(say("help"), WAS[p.kind] + "!") : (G.q.st = "dark", own("{بصي|بص|بصوا} على ") + (p.g ? "ضلها مكانها" : "ضله مكانه") + "! يبقى مين؟"); },
      give() { const p = pic(this.hit()); G.q.st = "back"; return then(join(own("{بصي|بص|بصوا}، "), (p.g ? "كانت " : "كان ") + p.the + "!")); },
      look() { const st = G.q.st, l = G.q.l.map((id, i) => ({ p: id, off: i === G.q.x && st === "gone" ? 1 : 0, dark: i === G.q.x && st === "dark" ? 1 : 0, hot: i === G.q.x && st === "back" ? 1 : 0 })); return { eyes: two(l).map((c) => ({ cells: c })) }; },
    },
    shadow: {
      title: "ضل مين ده؟", can: () => pics().filter((p) => p.shadow).length > 5,
      fresh() { const a = picks(1, (p) => p.shadow)[0], k = pic(a).kind, same = pics().filter((p) => p.id !== a && p.kind === k).map((p) => p.id), all = pics().filter((p) => p.id !== a && p.kind !== k).map((p) => p.id); G.q = { a, l: shuffle([a].concat(shuffle(same).slice(0, 1), shuffle(all)).slice(0, 3)) }; },
      list: (q) => { const l = q.l.map((id) => pic(id).name); return l[0] + " ولا " + l[1] + " ولا " + l[2]; },
      ask() { return say("shadow", this.list(G.q)); }, again(k, q) { return say("shadowNext", this.list(q)); },
      answer(t) { const l = named(G.q.l.map((id) => ({ words: pic(id).words, id })), t); if (!l.length) return null; if (l.length === 1 && l[0].id === G.q.a) { right(l[0].words); G.q.got = 1; return then(join(say("good"), the(G.q.a) + "!")); } if (l.length > 1) return null; wrong(); return join("لأ، مش " + the(l[0].id) + "!", own("{بصي|بص|بصوا} على الضل كويس!")); },
      miss() { wrong(); return join(say("no"), this.hint()); },
      hint() { const n = (G.q.h = (G.q.h || 0) + 1); S.hints++; if (n >= 2) return this.give(); const out = G.q.l.find((id) => id !== G.q.a); G.q.l = G.q.l.filter((id) => id !== out); return join(say("help"), "مش " + the(out) + "!"); },
      give() { G.q.got = 1; return then(join(own("{بصي|بص|بصوا}، "), (pic(G.q.a).g ? "دي " : "ده ") + the(G.q.a) + "!")); },
      look() { const got = !!G.q.got; return { eyes: [{ cells: [{ p: G.q.a, dark: got ? 0 : 1, hot: got ? 1 : 0 }] }, { cells: G.q.l.map((id) => ({ p: id, hot: got && id === G.q.a ? 1 : 0 })) }] }; },
    },
    odd: {
      title: "مين الغريب؟", can: () => pics().length > 11,
      fresh() { const k = fresh("k:", ["animal", "fruit", "ride", "wear"], 1)[0], far = { animal: ["fruit", "ride", "wear", "thing"], fruit: ["animal", "ride", "wear", "thing"], ride: ["animal", "fruit", "wear", "food"], wear: ["animal", "fruit", "ride", "food"] }[k], x = picks(1, (p) => far.includes(p.kind))[0], l = picks(3, (p) => p.kind === k && p.id !== x); G.q = { k, x, l: shuffle(l.concat(x)) }; },
      ask: () => say("odd"), again: () => say("oddNext"),
      why: () => "الباقي كلهم " + KIND[G.q.k] + "!",
      answer(t) { const l = named(G.q.l.map((id) => ({ words: pic(id).words, id })), t); if (!l.length) return null; if (l.some((x) => x.id === G.q.x)) { right(pic(G.q.x).words); G.q.got = 1; return then(join(say("good"), the(G.q.x) + "!", this.why())); } wrong(); return join("لأ، " + the(l[0].id), pic(l[0].id).g ? "مع صحابها!" : "مع صحابه!", own("{دوري|دور|دوروا} على اللي مش زيهم!")); },
      miss() { wrong(); return join(say("no"), this.hint()); },
      hint() { const n = (G.q.h = (G.q.h || 0) + 1); S.hints++; return n >= 2 ? this.give() : join(say("help"), "تلاتة منهم " + KIND[G.q.k] + "، والرابع لأ!"); },
      give() { G.q.got = 1; return then(join(own("{بصي|بص|بصوا}، "), the(G.q.x) + "!", this.why())); },
      look() { return { eyes: two(G.q.l.map((id) => ({ p: id, hot: G.q.got && id === G.q.x ? 1 : 0, dim: G.q.got && id !== G.q.x ? 1 : 0 }))).map((c) => ({ cells: c })) }; },
    },
    count: {
      title: "كام واحدة؟", can: () => pics().length > 11,
      fresh() { const r = G.rounds % ROUNDS; let n = 2 + r + int(3 + r); if (n === M.lastN) n = n > 3 ? n - 1 : n + 1; M.lastN = n; G.q = { p: picks(1, (p) => /^(?:animal|fruit|ride|food|nature)$/.test(p.kind) && !/^(?:sun|moon|cloud)$/.test(p.id))[0], n }; },
      ask: () => say("count", pic(G.q.p).name), again: (k, q) => say("countNext", pic(q.p).name),
      num(t) { let m = -1; const d = t.match(/ (?:[0-9]+|[٠-٩]+) /g); if (d) m = +d[d.length - 1].trim().replace(/[٠-٩]/g, (c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c)); const L = [, "واحد|واحده", "اتنين|اثنين|تنين", "تلاته|تلات|ثلاثه|تلاتا", "اربعه|اربع", "خمسه|خمس", "سته|ست", "سبعه|سبع", "تمانيه|تمن|ثمانيه|تمنيه", "تسعه|تسع", "عشره|عشر"]; for (const w of t.trim().split(" ")) for (let i = 1; i < 11; i++) if (new RegExp("^و?(?:" + L[i] + ")$").test(w)) m = i; return m; },   // (counted aloud: the last one is the answer)
      answer(t) { const n = this.num(t); if (n < 0) return null; if (n === G.q.n) { right("", n); G.q.got = 1; return then(join(say("good"), NUM[n] + " بالظبط!")); } wrong(); if (G.q.miss > 1) return this.give(); return join("لأ، مش " + (NUM[n] || "كده") + "!", own("{عدّي|عدّ|عدّوا} تاني على مهل{ك|ك|كم}!")); },
      miss() { return null; }, hint() { const n = (G.q.h = (G.q.h || 0) + 1); S.hints++; return n >= 2 ? this.give() : own("{عدّي|عدّ|عدّوا} معايا بصباع{ك|ك|كم} واحدة واحدة! طلعوا كام؟"); },
      give() { G.q.got = 1; const l = NUM.slice(1, G.q.n + 1).join("، "); return then(join(own("{تعالي|تعالى|تعالوا} نعدّهم سوا: "), l + "! طلعوا " + NUM[G.q.n] + "!")); },
      look() { const l = []; for (let i = 0; i < G.q.n; i++) l.push({ p: G.q.p, n: G.q.got ? i + 1 : 0 }); return { eyes: two(l).map((c) => ({ cells: c })) }; },
    },
    cry: {
      title: "صوت مين؟", can: () => pics().filter((p) => p.cry).length > 4,
      fresh() { const a = picks(1, (p) => p.cry)[0], l = shuffle(pics().filter((p) => p.kind === "animal" && p.id !== a).map((p) => p.id)).slice(0, 3); G.q = { a, l: shuffle(l.concat(a)) }; },
      ask: () => say("cry", pic(G.q.a).cry), again: (k, q) => say("cryNext", pic(q.a).cry),
      answer(t) { const l = named(G.q.l.map((id) => ({ words: pic(id).words, id })), t); if (!l.length) return null; if (l.some((x) => x.id === G.q.a)) { right(pic(G.q.a).words); G.q.got = 1; return then(join(say("good"), the(G.q.a) + "!")); } wrong(); const p = pic(l[0].id); return join("لأ، " + p.the, p.cry ? (p.g ? "بتقول " : "بيقول ") + p.cry : (p.g ? "مابتقولش كده!" : "مابيقولش كده!"), own("مين بقى اللي بيقول " + pic(G.q.a).cry.replace(/!$/, "") + "؟")); },
      miss() { wrong(); return join(say("no"), this.hint()); },
      hint() { const n = (G.q.h = (G.q.h || 0) + 1); S.hints++; if (n >= 2) return this.give(); const out = shuffle(G.q.l.filter((id) => id !== G.q.a)).slice(0, 2); G.q.l = G.q.l.filter((id) => !out.includes(id)); return own("واحد من الاتنين دول! {اسمعي|اسمع|اسمعوا}: ") + pic(G.q.a).cry + " مين؟"; },
      give() { G.q.got = 1; return then(join(own("{بصي|بص|بصوا}، ده صوت "), the(G.q.a) + "!")); },
      look() { return { eyes: two(G.q.l.map((id) => ({ p: id, hot: G.q.got && id === G.q.a ? 1 : 0, dim: G.q.got && id !== G.q.a ? 1 : 0 }))).map((c) => ({ cells: c })) }; },
    },
    // ---- the ones with her camera: the tablet runs the round, her voice says what came out
    rps: {
      title: "حجرة ورقة مقص", can: () => !!(W.Rps && W.Rps.tool && W.Faces && W.Faces.handsOnce), face: true,
      fresh() { G.q = {}; }, ask(first) { cue("on", first ? 2300 : 700, "round"); return say(first ? "rps" : "rpsNext"); }, again: () => say("rpsNext"),   // (her «حجرة، ورقة، مقص» and the three words on the screen together)
      async round() {
        const me = G, r = W.Rps, n = r.n; try { await r.tool({ action: "play" }); } catch (e) { return ""; } if (G !== me) return "";
        const AR = { rock: "حجرة", paper: "ورقة", scissors: "مقص" }; G.rounds++; G.ask = true; if (r.n === n || !r.read) return own("ماشفتش إيد{ك|ك|يكم}! {ارفعيها|ارفعها|ارفعوها} قدام عينيا أوضح! نجرب تاني؟");
        S.done++; return own("{إنتي|إنت|إنتوا} " + AR[r.read] + " وأنا " + AR[r.pick] + "… " + (r.last === "tie" ? "تعادل!" : r.last === "me" ? "كسبت{ك|ك|كم}!" : "{كسبتيني|كسبتني|كسبتوني}!") + (G.rounds % ROUNDS ? " كمان دور؟" : " كمان دور ولا لعبة تانية؟"));
      },
      answer: () => null, miss: () => null, hint: () => "", give: () => "", look: () => ({ eyes: null }),
    },
    // build 108 (GROWTH.md's bank: «خمّن وشي»): she makes a face and keeps it (face.js wear), the child says what she feels. Close feelings both count (a sad one is «متضايقة» to a child);
    // «خايفة» alone is an answer here, «أنا خايفة» is a child who is afraid: that ends the game as ever (first)
    feel: {
      title: "خمّن وشي", can: () => !!(W.Face && W.Face.wear), face: true,
      fresh() { G.q = { f: +fresh("f:", FEELS.map((_, i) => i), 1)[0] }; },
      ask: (first) => say(first ? "feel" : "feelNext"), again: () => say("feelNext"),
      wear: () => (G.ask || !G.q.f && G.q.f !== 0 ? null : G.q.got === 1 ? "joy" : FEELS[G.q.f][0]),
      /** a guess = a feeling's name (her own list, no near miss: «هاتي» isn't «هابي») and nothing beside it but her name and small words; «بابا زعلان مني», «ارسمي وش فرحان», «ماما تعبانة» are talk (the review: each had been judged) */
      guess(t) { const l = FEELS.filter((f) => has(f[1], t)); return l.length && t.trim().split(" ").every((w) => BESIDE.test(w) || FEELS.some((f) => has(f[1], " " + w + " "))) ? l : []; },
      first(t) { return this.guess(t).length > 0; },
      /** a child who says it of herself: her trouble comes before the game, and her joy is no guess */
      trouble: (t) => / (?:انا|احنا|عشان|علشان|مني|عليا|بطني|راسي|حاسس\S*) /.test(t) && !/ (?:انتي|انت) /.test(t) && [1, 2, 3, 5, 7].some((i) => has(FEELS[i][1], t)),
      /** «إنتي خايفة من إيه؟», «مش خايفة»: talk of her face, nobody is hurt */
      calm: (t) => GAMES.feel.guess(t).length > 0 || / (?:انتي|انت|مش|ولا) /.test(t) && !/ (?:انا|احنا) /.test(t) && !HURT.test(t.replace(/ خايف\S*/g, " ")),
      fits: (t) => GAMES.feel.guess(t).length > 0 || common(t),
      answer(t) {
        const f = FEELS[G.q.f], l = this.guess(t); if (!l.length || (!l.includes(f) && G.was && now() - G.was.at < 9000 && has(G.was.w, t))) return null;   // (the one she has just told, said after her)
        if (l.includes(f)) { G.q.got = 1; right(f[1]); return then(join(say("good"), "أيوه، " + own(f[2]) + "،", own(f[3]) + "!"), 0, 4600); }
        wrong(); return join(say("no"), this.hint());
      },
      miss: () => "",   // (a word that names no feeling is talk)
      hint() {
        const q = G.q, f = FEELS[q.f], n = (q.h = (q.h || 0) + 1); S.hints++; if (n === 1) return own("ده الوش اللي بنعمله " + f[4] + "! يبقى أنا إيه؟");
        if (n === 2) { const o = shuffle(FEELS.filter((x) => x !== f && !/^أنا بحب/.test(x[2])))[0], two = shuffle([f, o]).map((x) => own(x[2])); return "يا ترى " + two[0] + "، ولا " + two[1] + "؟"; } return this.give();
      },
      give() { const f = FEELS[G.q.f]; G.q.got = 2; G.was = { w: f[1], n: 0, at: now() }; return then(join(own("{بصي|بص|بصوا}، ") + own(f[2]) + "،", own(f[3]) + "!"), 0, 4600); },   // (2 = she keeps that face while she says why)
      look: () => ({ eyes: null }),
    },
    fingers: {
      title: "كام صباع؟", can: () => !!(W.Rps && W.Rps.count && W.Faces && W.Faces.handsOnce), face: true,
      fresh() { G.q = {}; }, ask() { cue("over", 900, "round"); return say("fingers"); }, again: () => say("fingers"),
      async round() { const me = G; let r = null; try { r = await W.Rps.count(); } catch (e) {} if (G !== me) return ""; G.rounds++; G.ask = true; const n = r && /رافع (\d+)/.exec(r.say || ""); S.done++; return n ? join(+n[1] ? NUM[+n[1]] || n[1] : "ولا صباع", "! صح؟ كمان مرة ولا لعبة تانية؟") : own("ماشفتش إيد{ك|ك|يكم}! {ارفعيها|ارفعها|ارفعوها} قدام عينيا أوضح! نجرب تاني؟"); },
      answer: () => null, miss: () => null, hint: () => "", give: () => "", look: () => ({ eyes: null }),
    },
    draw: {
      title: "نرسم سوا", can: () => !!(W.Draw && W.Draw.tool), face: true, last: true,   // the pad has its own life (draw.js): she sees the drawing and talks about it
      fresh() { G.q = {}; }, ask() { cue("on", 600, "pad"); return say("draw"); }, again: () => say("draw"),
      async round() { try { await W.Draw.tool("draw_with_me", { on: true }, X.talk && X.talk.live ? X.talk.live() : null); } catch (e) {} end("drawing"); return ""; },
      answer: () => null, miss: () => null, hint: () => "", give: () => "", look: () => ({ eyes: null }),
    },
  };
  const ORDER = ["spot", "hide", "riddle", "gone", "cry", "shadow", "rps", "odd", "count", "feel", "draw", "fingers"];

  // ---- hide and seek's own (build 97)
  let row = null, going = 0, goes = 0, said = "";   // her kept sentences that are heard now · since when a step of hers is on its way (its number) · the words that are being read now
  const BEAT = 1.04, BEAT2 = 1.12, SPOT = { curtain: "ورا الستارة", door: "ورا الباب", sofa: "ورا الكنبة", chair: "ورا الكرسي", table: "تحت الترابيزة", desk: "تحت المكتب", bed: "عند السرير", blanket: "تحت البطانية", plant: "ورا الزرعة", cabinet: "جنب الدولاب", side: "الناحية دي", near: "هنا جنبي", front: "قدامي", there: "هناك", spot: "هناك" };
  const PKIND = PLACES.map((p) => Object.keys(SPOT).find((k) => SPOT[k].split(" ")[1] === p[0].split(" ")[1]) || "");   // which of the room's things each of the old places is ("" = none: behind mum, under the pillow)
  const oops = (part, e) => { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add(part, e); }, kept = (k) => !!(W.FaridaKept && W.FaridaKept.has(k));
  const able = () => !!(X.talk && X.talk.say && ["num", "call", "open", "wait"].every(kept));
  /** her sentence about this place: «شايفة حد …» when she is sure, «أنا حاسة إن …» when not, «وكمان في حد …» for the second child */
  const kind = (p, more) => (p && p.k ? (more ? ["also-" + p.k, "also-spot"] : p.sure >= .6 ? ["at-" + p.k, "may-" + p.k, "may-spot"] : ["may-" + p.k, "may-spot"]).find(kept) || "" : "");
  /** the name she calls them by, when she knows who plays */
  const pet = () => { let f = null; try { f = W.FaridaPals && W.FaridaPals.friend(); } catch (e) {} return f && !f.many && f.nick ? "يا " + f.nick : gx("{يا قمر|يا بطل|يا حلوين}", G ? G.g : 2); };
  /** what is said while her eyes are shut, and yes / no after it: → what was done with it (nobody asks her voice then), "wait" = not whole yet, null = the ordinary way */
  function own1(txt, whole, toHer) {
    if (!G || G.id !== "hide" || G.ask || !able() || G.q.old) return null; const h = GAMES.hide, q = G.q, st = q.st, t = flat(txt), w = bare(t); if (!t.trim()) return "wait";
    const n = upto(t), stop = STOP.test(t.replace(/ كفايه(?= )/g, "")) && !DONE.test(t), out = BYE.test(t) || HURT.test(t) || DANGER.test(t) || stop;
    const wait = MORETIME.test(t) || (LATER.test(t) && (w.length <= 4 || toHer));   // (a television says «شوية» and «دقيقة» too)
    if (st === "hide") {   // her opening line, or a moment after it: «يلا!», «ماشي», «لسه!»: the count comes by itself
      if (out) return null; if (n) { q.n = n; return "pass"; } if (wait || READY.test(t) || /^ (?:ماشي|اه|ايوه|حاضر|طيب|هستخبي|هنستخبي|استخبي|انا هستخبي) $/.test(t)) return whole ? "pass" : "wait"; return null;
    }
    if (st === "count" || st === "call") {
      if (out) { if (!whole) return "wait"; h.halt(); q.quit = stop ? 1 : 0; return null; }
      if (n && n > q.c) { q.n = n; q.from = q.c + 1; if (X.talk.off) X.talk.off(); row = null; q.st = "count"; h.go("count"); return "more"; }
      if (wait || (st === "call" && /^ (?:(?:يا|فريده|لا|لاء|لاا+|نو|طب) )+$/.test(t) && NO.test(t))) { h.more(); return "more"; }
      if (toHer && PEEP.test(t) && kept("shut")) { if (!whole) return "wait"; if (X.talk.off) X.talk.off(); row = null; q.from = q.c + 1; q.st = "count"; h.go("shut"); return "shut"; }
      if (READY.test(t) && w.length <= 3 && (st === "call" || / كفايه | افتحي | فتحي /.test(t))) { if (X.talk.off) X.talk.off(); row = null; h.go("open"); return "go"; }
      if (!whole) return "wait"; if (toHer && w.length >= 2) { h.halt(); return null; }   // a question with her name gets its answer, and she counts on after it
      return "pass";   // they shout to each other: no question of hers
    }
    if (/^(?:open|none|front|guess)$/.test(st)) { if (out || h.spoken(t) || FOUND.test(t) || !(NO.test(t) || / (?:بعيد|برد) /.test(t)) || w.length > 3) { q.wait = null; return null; } if (!whole) return "wait"; if (st === "front") return "pass"; if (X.talk.off) X.talk.off(); row = null; q.st = "guess"; h.next(); return "next"; }
    return null;
  }

  /** what waits for her voice: at "on" (ms after she begins to be heard), "over" (ms after she is done) or "in" (ms from now) */
  let fired = 0;   // how many of them went off (an ask that comes again with its whole words: talk of a moment ago can't undo them)
  const cue = (at, ms, what, q) => { G.cue = { at, ms, what, q: q || null, from: now() }; };
  async function run(c) {
    const g = GAMES[G.id], me = G; let line = "";
    if (c.what === "next") { G.q = c.q; if (G.id === "gone") { const done = X.talk.overAt && X.talk.overAt(c.from); done ? cue("in", 2600, "blink") : cue("over", 100, "blink"); } }   // (her words were over already: long enough to look at them)
    else if (c.what === "blink") g.blink();
    else if (c.what === "count") line = g.count();
    else if (c.what === "seek") line = g.seek();
    else if (c.what === "round" || c.what === "pad") { G.run = true; G.runAt = now(); line = await g.round(); if (G === me) { G.run = false; G.good = now(); } }
    if (G !== me) return; draw(); if (line) tell(line);
  }
  const tell = (line, o) => { if (G) G.at = now(); return !!(X.talk && X.talk.tell && X.talk.tell(line, o)); };
  /** what her two eyes show now (game-view.js) */
  function draw() {
    if (!W.FaridaGameView) return; if (G && X.talk && X.talk.doubt && X.talk.doubt()) return void (G.hid = true);   // (maybe nobody called her at all: nothing of it shows till that is sure)
    if (W.Face && W.Face.wear) W.Face.wear(G && GAMES[G.id].wear ? GAMES[G.id].wear() : null);
    if (W.FaridaSeekView) W.FaridaSeekView.show(G && G.id === "hide" ? GAMES.hide.scene() : null);
    if (!G) return W.FaridaGameView.show(null); G.hid = false; if (G.first) { G.first = false; clear(); }
    const g = GAMES[G.id], l = g.look(); W.FaridaGameView.show({ id: G.id, title: g.title, eyes: l.eyes, dots: l.dots || (G.ask ? null : [G.rounds % ROUNDS, g.last || g.can && /^(?:rps|fingers|hide)$/.test(G.id) ? 0 : ROUNDS]), shut: l.shut || 0, fx: G.fx || null });
  }
  /** a game begins: the pad, the posters and any other screen give way to it */
  function clear() { try { if (W.Draw && W.Draw.busy) W.Draw.tool("clear_drawing", {}, null); if (W.Rps) W.Rps.hiding = false; if (W.Kids && W.Kids.open && W.Kids.hide) W.Kids.hide(); if (W.FaridaUI && W.FaridaUI.mode && W.FaridaUI.mode !== "face") W.FaridaUI.go("face"); } catch (e) {} }
  /** a game by its name, or the next one: → her first line, "" = it can't be played now. words = what the child said, when her tool began it (hide and seek: «لحد عشرين») */
  function start(id, words) {
    if (words) said = flat(words);
    if (!GAMES[id] || !GAMES[id].can()) id = next(); if (!id) return "";
    if (G && GAMES[G.id].over) GAMES[G.id].over(); const g0 = sex(), first = !G, m0 = G ? G.m0 : JSON.stringify(M), r0 = G ? G.r0 : R && R.mark(); G = { id, g: g0, born: now(), at: now(), good: now(), first, m0, r0, rounds: 0, q: {}, idle: 0, ask: false, cue: null, fx: null }; M.t[id] = now(); S.n++; S.last = id;
    GAMES[id].fresh(); const line = GAMES[id].ask(true); said = ""; live(); draw(); save(); return line;
  }
  /** the one played longest ago, never the last one */
  function next() { const last = G ? G.id : ORDER.slice().sort((a, b) => (M.t[b] || 0) - (M.t[a] || 0))[0], played = ORDER.some((id) => M.t[id]); return ORDER.filter((id) => GAMES[id].can() && !(played && id === last)).sort((a, b) => (M.t[a] || 0) - (M.t[b] || 0))[0] || ""; }
  function end(why) { if (!G) return; const id = G.id; if (G.hid && G.first && G.m0) { M = JSON.parse(G.m0); if (R) R.back(G.r0); S.n--; } G = null;   // (nobody had called her: it wasn't played)
    if (GAMES[id].over) GAMES[id].over();
    clearInterval(timer); timer = 0; draw(); save(); try { W.FaridaDiag && W.FaridaDiag.log && W.FaridaDiag.log("game over: " + id + " (" + why + ")"); } catch (e) {} if (X.onEnd) X.onEnd(why); }
  function live() { if (!timer && W.setInterval) timer = W.setInterval(() => { try { tick(); } catch (e) { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("games", e); } }, 250); }

  /** nobody plays: does he ask for a game? */
  const shut = (k) => !!(W.FaridaKid && W.FaridaKid.shut && W.FaridaKid.shut(k));   // a person's phone: closed from his (kid.js)
  function wants(t) {
    const run = RUN.test(t), here = PLACE.test(t); t = t.replace(PLACE, "").replace(RUN, " "); const w = t.trim().split(" "); if (w.length > 12) return null; const near = now() - offered < 30000, by = asksFor(t, w, near);
    if (by && GAMES[by].can()) { offered = 0; return start(by); }
    if (by && W.FaridaKid && W.FaridaKid.gameOf && shut(W.FaridaKid.gameOf(by))) return own("دي مقفولة على الموبايل ده دلوقتي. {تحبي|تحب|تحبوا} نعمل إيه تاني؟");
    if (NOTNOW.test(t)) return null; if (!shut("games") && w.length <= 8 && (WHICH.test(t) || ((run || / (?:وريني|ورينا|فين) /.test(t)) && ALLOF.test(t)))) { offered = now(); return say("which"); }
    if ((run || here || / (?:عايز|عايزه|عايزين|عاوز|عاوزه|عاوزين) /.test(t)) && ONE.test(t)) return start(next());
    if (/^ (?:(?:يا|فريده|طب|طيب|يلا|ممكن|بقي) )*(?:هاتي?(?: ?(?:لي|لنا|لينا))?|العبي) لعبه (?:تانيه|جديده|غيرها|غير دي|كمان)(?: (?:يا|فريده|بقي))* $/.test(t)) return start(next());   // build 115 («هاتي لعبة» alone may be a toy)
    if (near && w.length <= 5 && (ANYOF.test(t) || YES.test(t)) && !NO.test(t)) { offered = 0; return start(next()); }
    if (W.FaridaSure && W.FaridaSure.play && W.FaridaSure.play(t, w)) return start(next());
    const P = W.FaridaPals, id = P && P.agreed ? P.agreed(t) : ""; if (id && id !== "song") return start(id === "next" ? next() : id);   // a child says yes to what she called with (pals.js)
    if (GAMES.riddle.can() && R.offers(t) === "riddle") return start("riddle");   // build 100: Google offered one by itself («أقولك فزورة؟»), and «قولي»، «آه» or «كمان واحدة» had it make one up: always the comb
    if (!shut("games") && P && P.friend && P.friend() && /^ (?:(?:يا|فريده|انا|احنا|طب) )*(?:زهقان\S*|زهقت|زهقنا)(?: (?:اوي|قوي|يا|فريده|خالص|جدا|كده|بجد))* $/.test(t)) { offered = now(); return say("bored"); }   // a bored child: which game?, not a talk about it
    return null;
  }
  /** «كمان ولا لعبة تانية؟», and this is a yes to it: said as an answer, not a talk that begins with «ماشي» («ماشي، تيجي نعمل…», Dec 25: another ten questions fell on a
   *  child who was telling her about a toy) or has «تانية» somewhere in it. Build 107 */
  const yesTo = (t) => { const l = bare(t); return / (?:نلعب\S*|العب\S*|لعبه|جول\S*|مره) /.test(t) ? l.length <= 6 && (YES.test(t) || MORE.test(t)) : MORE.test(t) ? l.length <= 4 : YES.test(t) && (YES.test(" " + l.join(" ") + " ") ? l.slice(1) : l).filter((w) => !YES.test(" " + w + " ") && !/^(?:بينا|بقي|اوي|قوي|كده|جدا)$/.test(w)).length <= 1; };
  const quit = () => { const l = say("bye"); end("enough"); return l; };
  function again() { const g = GAMES[G.id]; G.ask = false; g.fresh(); G.cue = null; const l = g.ask(false); draw(); return l; }
  function inGame(t) {
    const g = GAMES[G.id], w = bare(t), by = W.FaridaRead && W.FaridaRead.wish(t) ? ["read"] : W.FaridaSaga && W.FaridaSaga.wish(t) ? ["saga"] : W.FaridaGenie && W.FaridaGenie.wish(t) ? ["genie"] : NAME.find((x) => x[1].test(t)), good = G.good, idle = G.idle, n = G.notes || 0; G.idle = 0; G.notes = 0; G.at = now(); G.g = sex();
    /** talk of something else: a friend's answer and back to the game; the fourth in a row: nobody plays any more */
    const note = (asked) => { G.idle = idle; G.notes = n + 1; if (G.notes > 3) { end("talk of other things"); return null; } return back(asked); };
    if (g.first && !G.ask && !(G.cue && G.cue.q) && g.first(t)) { const a = g.answer(t); if (a) { G.good = now(); return a; } }   // (a feeling's name is an answer here, before it is a trouble)
    if (BYE.test(t) || (HURT.test(t) && !(g.calm && g.calm(t))) || (g.trouble && g.trouble(t))) { end("something else"); return null; }
    if (STOP.test(t) && !/ يا (?!(?:فريده|حبيبتي|قمر|روحي|عسل) )\S/.test(t) && !(G.id === "hide" && /^(?:hide|count|call)$/.test(G.q.st) && !G.q.quit)) return quit();
    if (by && by[0] !== G.id && !(by[0] === "feel" && / حاسه ب/.test(t)) && (/^(?:read|saga|genie)$/.test(by[0]) || WISH.test(t)) && GAMES[by[0]].can()) return start(by[0]); G.good = now();
    if (OTHER.test(t) || (G.ask && w.length <= 4 && / (?:تانيه|غيرها|جديده) /.test(t) && !/ (?:صوره|فزوره|مره|واحده) /.test(t))) return start(next()) || quit();
    if (G.ask) {
      if (yesTo(t) || (by && by[0] === G.id)) return again();
      if (NO.test(t) || (W.FaridaSure && W.FaridaSure.play && W.FaridaSure.play(t, w))) return NO.test(t) && w.length < 2 ? quit() : start(next()) || quit();
      // build 107 (Dec 25, 23:07: three times running «نلعبها تاني ولا لعبة تانية؟» at a child who was telling her about her «سكوشي»): she has asked, once. A talk is answered as a talk,
      // and the second one ends the game with no word of it
      G.idle = idle; G.notes = n + 1; if (G.notes > 1) { end("talk of other things"); return null; } return { line: ASIDE };
    }
    if (g.early && G.cue && G.cue.what === "next" && G.cue.q) { const q = G.q; G.q = G.cue.q; G.cue = null; draw(); return g.early(q, t); }
    if (g.can && G.cue && G.cue.what === "next" && G.cue.q) { G.q = G.cue.q; G.cue = null; if (G.id === "gone") G.q.st = "gone"; }   // (the next picture was on its way: it is the one that is talked about)
    if (G.id === "gone" && G.q.st === "see") { G.cue = null; G.q.st = "gone"; draw(); return own("هوب! غمّضت وفتّحت! مين اللي اختفى؟"); }
    const a = g.answer(t); if (a) return a; if (!G) return null;
    if (WHAT.test(t)) return repeat();
    if (LOST.test(t)) return g.hint() || note();
    if (w.length <= 3 && w.length > 0 && !W0.test(t) && thing(w, t)) { const m = g.miss(t); if (m) return m; }
    G.good = good; return note();
  }
  const W0 = / (?:ليه|ازاي|انتي|انت|بحبك|حلو|حلوه|جميل\S*|هههه?|شكرا|استني|بابا|ماما|شوفي|بصي) /;
  /** a thing's name that isn't the answer («الدبدوب»): a wrong guess. «بتحبيني؟», «تعالي هنا» are talk */
  const VERBS = /^(?:(?:ب[تين]|ه[تين]|ما?[بتي])\S{2,}|\S+(?:ني|تي|لي|ها|تها|ته)|تعالي|روحي|استني|شوف|شوفي|جعان\S*|عطشان\S*|زهقان\S*|حلو\S*|وحش\S*|كبير\S*|صغير\S*|كتير|شويه|بره|هناك|اهو|اهي|لسه|تاني|يلا|ياه|واو|الله)$/;
  function thing(w, t) {
    if (pics().some((p) => has(p.words, t)) || RIDDLES.some((r, i) => (G.id === "riddle" ? !r[5] : i < 43) && R.is(r, t)) || sc().some((s) => s.parts.some((p) => has(p.words, t)))) return true;
    return w.length === 1 && t.trim().split(" ").length <= 3 && w[0].length > 2 && (/^(?:ال|لل)\S{2,}/.test(w[0]) || !VERBS.test(w[0]));   // (a word she doesn't know: only alone; «الأهلي كسب»، «فين الريموت» are talk)
  }
  /** the question again */
  function repeat() { const g = GAMES[G.id]; if (g.repeat) return g.repeat(); if (G.id === "hide") return G.q.st === "guess" ? own("بقول {إنتي|إنت|إنتوا} ") + g.place() + "؟" : G.q.st === "where" ? say("lostHide") : g.ask(); if (G.id === "spot") return own("في كل عين صورة، وفيهم حاجات مختلفة! ") + own("{قوليلي|قولي|قولولي} إيه اللي هنا ومش هنا؟"); if (G.id === "gone") return own("كان في أربع صور، وواحدة اختفت! مين هي؟"); return g.again ? g.again(0, G.q) : g.ask(); }
  /** the child talks of something else: a friend's answer, and back to the game */
  const ASIDE = "(اللعبة خلصت. ردّي على الكلام ده زي أي كلام، وماتسأليش عن اللعب تاني، وماتناديش أداة لعب.)\n\n";
  const back = (asked) => ({ line: "(إنتوا في نص لعبة «" + GAMES[G.id].title + "» على شاشتك، والتابلت هو اللي بيحكم فيها. ردّي على الكلام ده بجملة قصيرة مرحة" + (asked ? "، واسألي: نلعبها تاني ولا لعبة غيرها؟" : "، ورجّعي" + gx("{ها|ه|هم}", G.g) + " للعبة.") + " ماتقوليش الإجابة وماتناديش أداة.)\n\n" });

  const TIME = /^(?:at|idle|run|runAt|good|notes|hid)$/, snap = () => JSON.stringify([G, M, seed, R && R.mark()], (k, v) => (TIME.test(k) ? undefined : v));   // (what isn't put back: the clock, and a round of the camera that is on)
  function putBack(was) {
    const o = JSON.parse(was); M = o[1]; seed = o[2]; if (R) R.back(o[3]); if (G && GAMES[G.id].over && !(o[0] && o[0].id === G.id)) GAMES[G.id].over(); if (!o[0]) { G = null; clearInterval(timer); timer = 0; return; }
    if (!G || G.id !== o[0].id) G = Object.assign(o[0], { at: now(), good: now(), idle: 0 }); else { for (const k of Object.keys(G)) if (!TIME.test(k)) delete G[k]; Object.assign(G, o[0]); } if (GAMES[G.id].back) GAMES[G.id].back(); live();
  }
  function hear(txt, u) {
    const had = !!G; if (u) { if (!u.gameWas) { u.gameWas = snap(); u.gameN = fired; } else if (u.gameDid !== u.gameWas) { if (fired !== u.gameN) return u.gameSaid || null; putBack(u.gameWas); } }
    const t = said = flat(txt); if (!t.trim()) { if (had && !G) { draw(); save(); } return null; }
    let r = null; try { const b = W.FaridaBed && W.FaridaBed.line(t); if (b && G) end("bedtime"); r = b || (G ? inGame(t) : wants(t)); } catch (e) { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("games hear", e); end("error"); return null; }
    said = ""; if (G || had) { draw(); save(); } r = !r ? null : typeof r === "string" ? { say: r } : r; if (u) { u.gameDid = snap(); u.gameSaid = r; } return r;
  }
  /** the word that was right a moment ago, said once more (the same child, her sister): nothing new, and her «برافو» goes on */
  function echo(txt) { const x = G && G.was; if (!x || now() - x.at > 7000 || G.ask) return false; const t = flat(txt), w = bare(t); if (!w.length || w.length > 3) return false; return x.n ? w.length <= 2 && GAMES.count.num(t) === x.n : !!x.w && named([{ words: x.w }], t).length > 0; }
  const common = (t) => LOST.test(t) || WHAT.test(t) || STOP.test(t) || OTHER.test(t);
  /** do these words answer what is asked now? (as soft or as loud as they are: everybody else's talk isn't the game's) */
  function fits(txt) { if (!G) return false; const t = flat(txt); if (GAMES[G.id].fits && !G.ask) return GAMES[G.id].fits(t); if (common(t) || (G.ask && (YES.test(t) || NO.test(t) || MORE.test(t)))) return true; if (G.id === "hide") return FOUND.test(t) || NO.test(t) || !!GAMES.hide.spoken(t); if (G.id === "count") return GAMES.count.num(t) > 0; const l = G.id === "spot" ? GAMES.spot.parts().map((p) => p.words) : G.id === "riddle" ? [GAMES.riddle.words()] : G.q.l ? G.q.l.map((id) => pic(id).words) : []; return l.some((x) => has(x, t)); }
  /** a finger on a picture: as good as the word */
  function tap(eye, x, y) {
    if (!G || G.ask || G.run) return false; const g = GAMES[G.id]; G.idle = 0; G.notes = 0; G.good = now(); let l = "";
    if (g.tap) l = g.tap(eye, x, y);
    else if (G.q.l && !G.q.got && !(G.cue && G.cue.q) && /^(?:odd|cry|shadow)$/.test(G.id)) { const v = g.look().eyes[eye].cells, c = W.FaridaGameView && W.FaridaGameView.cellAt ? W.FaridaGameView.cellAt(v.length, x, y) : -1, id = v[c] && v[c].p; if (id && !(G.id === "shadow" && !eye)) l = g.answer(flat(pic(id).name)); }
    if (l) { draw(); save(); tell(l); } return !!l;
  }
  /** four times a second while a game is on: what waits for her voice, a child who doesn't answer */
  function tick() {
    if (!G || !X.talk) return; if (!X.talk.open()) return end("the talk is over"); if (X.talk.doubt && X.talk.doubt()) return;
    // a new star or X from his phone comes up over whatever is on, a game too (board.js arrive, build 102: «لو اي حاجه شغاله على التابلت المفروض تقف واللوحه دي تطلع … وبعدين ترجع تاني»): the game
    // stands still under its board (it doesn't end as «another screen»; nothing is asked, no hint, no clock) and goes on when her face is back: that time is nobody's. Not under the board of the
    // game's own star (away), and two minutes at the most for one arrival (starMax: then the game goes on, or ends if the board is still up; the same arrival never holds it a second time).
    // A game with a clock of its own is told (held: game-read.js)
    { const B = W.FaridaBoard, U = W.FaridaUI, t = now(), g = GAMES[G.id], on = !!(B && B.arriving); if (!on) G.starMax = 0; else if (G.star0 && t - G.star0 > 120000) G.starMax = 1;
      const star = on && !G.starMax && !(g.away && g.away());
      if (star || (G.star0 && !G.starMax && U && U.mode === "board" && t - (G.starAt || 0) < 4000)) { if (!G.star0) { G.star0 = t; if (g.held) try { g.held(true); } catch (e) { oops("held", e); } } if (star) G.starAt = t; return; }
      if (G.star0) { const d = t - G.star0; G.star0 = G.starAt = 0; G.at += d; if (G.good) G.good = t; if (G.cue) G.cue.from += d; if (G.runAt) G.runAt += d; if (g.held) try { g.held(false); } catch (e) { oops("held", e); } draw(); } }
    const V = W.FaridaGameView; if (G.hid) draw(); if (GAMES[G.id].wear && W.Face && W.Face.wear) { const f = GAMES[G.id].wear(); if (f && W.Face.worn !== f) W.Face.wear(f); }   // (it began from his phone while she dozed: she had put none on)
    if (W.FaridaUI && W.FaridaUI.mode && W.FaridaUI.mode !== "face" && !(GAMES[G.id].away && GAMES[G.id].away())) return end("another screen");   // (a star won: its board stands over the game for a moment)
    const q0 = X.talk.quiet ? X.talk.quiet() : 0; if (V && V.ear) V.ear(q0 > 0 && !G.run && !G.cue);
    const t = now(), c = G.cue, on = X.talk.onAt ? X.talk.onAt(c ? c.from : G.at) : 0, off0 = X.talk.overAt ? X.talk.overAt(c ? c.from : G.at) : 0;
    if (G.id === "hide") {   // (she promised: they stay shut till she has counted)
      const q = G.q; if (!G.ask) try { GAMES.hide.faces(q, t); } catch (e) { if (!q.bad) { q.bad = 1; oops("hide faces", e); } } const near = q.st === "hide" && !!(c ? off0 : q.wait); if (near !== !!q.near) { q.near = near; draw(); } if ((near || q.st === "count" || q.st === "call") && W.Face && W.Face.holdShut) W.Face.holdShut(900); if (!c && GAMES.hide.beat(t)) return;
    }
    if (G.id !== "hide" && GAMES[G.id].beat && GAMES[G.id].beat(t)) return;   // (a game with a clock of its own: game-read.js)
    if (c && !G.run) { const at = c.at === "in" ? c.from : c.at === "on" ? on : off0; if ((at && t - at >= c.ms) || t - c.from > 20000) { G.cue = null; fired++; run(c); } return; }
    if (G.run) { if (t - (G.runAt || 0) > 25000) G.run = false; return; } if (t - (G.good || t) > 120000) return end("nobody plays");   // (a television goes on and the children went away)
    const q = q0; if (q < RETRY + (G.idle || 0) * 2500) return;
    // nobody says anything: a hint, once more, then the answer; the second question nobody answers is the end of it
    G.idle = (G.idle || 0) + 1; const g = GAMES[G.id];
    if (G.ask || G.idle > 3) { const l = G.ask && G.idle < 2 ? say("again") : say("quiet"); if (!(G.ask && G.idle < 2)) end("nobody answers"); draw(); return void (l && X.talk.tell(l)); }
    const l = G.idle === 3 ? g.give() : g.hint(); draw(); if (l) tell(l);
  }

  /** which game a few words name, whoever wrote them (Google's own `play`: voice-tablet.js gameOf): «لعبة الحروف», «الاختلافات» */
  const named1 = (s) => { const t = flat(s), n = (x) => { const w = x.trim().split(" ").length; return w > 12 ? "" : asksFor(x, x.trim().split(" "), true); }; const m = NAME.find((x) => x[1].test(t)); if (m) return m[0]; if (W.FaridaRead && (W.FaridaRead.wish(s, true) || W.FaridaRead.wish("نلعب " + s, true))) return "read"; if (W.FaridaGenie && (W.FaridaGenie.wish(s) || W.FaridaGenie.wish("نلعب " + s))) return "genie"; return n(t) || n(" نلعب" + t) || (/ (?:نرسم|رسم|الرسم) /.test(t) ? "draw" : ""); };
  const X = W.FaridaGames = { S, LINES, named1, GAMES, ORDER, RIDDLES, PLACES, asksFor: (t) => asksFor(flat(t), flat(t).trim().split(" ")), echo, fits, own: (t, whole, toHer, near) => (G && GAMES[G.id].own ? GAMES[G.id].own(t, whole, toHer, near) : own1(t, whole, toHer)), upto: (t) => upto(flat(t)), hear, start, next, end, tap, tick, draw, flat, named, talk: null, now: null,
    /** what a game in a file of its own needs of this one (game-read.js). out: these words end the game or leave it; yes: «كمان» */
    kit: { asks: (t) => asksFor(t, t.trim().split(" "), false), common, own, join, then, say, tell, yesTo, right, wrong, shuffle, int, rnd, sex, said: () => said, fire: () => { fired++; }, out: (t) => BYE.test(t) || HURT.test(t) || OTHER.test(t) || (STOP.test(t) && !/ يا (?!(?:فريده|حبيبتي|قمر|روحي|عسل) )\S/.test(t)), yes: (t) => { const a = asksFor(t, t.trim().split(" "), true); return (MORE.test(t) || YES.test(t)) && !NO.test(t) && !OTHER.test(t) && (!a || a === "read"); } },
    /** ms since it began (her tool asks for the game the child's words have just begun: talk.js) */
    age: () => (G ? now() - G.born : 1e9),
    /** ms a talk may stand still now for the game's sake: a question of the reading game waits a minute for its answer (game-read.js, Dec 25); 0 = as ever */
    waits: () => { try { return G && GAMES[G.id].waits ? GAMES[G.id].waits() || 0 : 0; } catch (e) { return 0; } },
    get on() { return G ? G.id : ""; }, get busy() { return !!G; }, get state() { return G; }, get memory() { return M; }, reset: () => { G = null; M = { t: {}, s: {}, v: {}, n: 0 }; }, seed: (n) => { seed = n; },
    /** heartbeat `gms`: started . right . wrong . hints . the last one */
    hb: () => [S.n, S.right, S.wrong, S.hints, S.last || "-"].join("."),
    /** `hid`: counts . «لسه!» . by her old voice . then what her camera did (seek.js): looks at the room . ms of one . rounds she saw somebody go . places named for sure */
    hidHb: () => [S.counts, S.more, S.old].concat(W.FaridaSeek && W.FaridaSeek.hb ? W.FaridaSeek.hb() : "-").join(".") };
  load();
  const P = W.FaridaPlug; if (P && !P.stub) { P.on("close", () => end("the talk is over")); P.on("pause", () => end("something over her")); }
  if (W.FaridaScreen && W.FaridaScreen.on) W.FaridaScreen.on((on) => { if (!on) end("screen off"); });
})(typeof window === "undefined" ? globalThis : window);
