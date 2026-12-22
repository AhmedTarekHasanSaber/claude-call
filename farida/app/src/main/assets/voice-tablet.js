// Farida on the tablet: who she is and what she can do, face to face. Rewritten Dec 22 («المودل مختلف تماما عن فريده اللي
// عالموبايل … بترد فثواني و ردود دقيقه و مظبوطه»). Until build 63 this file reframed the phone's whole CALL prompt (15 000
// letters: how to open and close a call, when to hang up…) and added 6 000 more against it, with 29 tools: the call's own
// rules made her say goodbye («لو الكلام مش ليك … نادِ end_call», «لو قال لأ أو خلاص أو شكراً … ودّعه»), and every turn
// carried all of it. Measured on Google's side with made-up sentences (home-agent/live_bench.py): short instructions of
// her own + 13 tools + turns marked by the tablet = the first sound in 1-4 s after his last word, and no goodbyes.
// What stays the phone's, read from window.FaridaVoice and never copied here: her name and gender, the Egyptian dialect
// and pronunciation rules, the lessons from his calls (those about talking, not about calls), and the house's tools with
// their own words. missing() says when a line this file counts on is no longer in the phone's file (the tests fail then).
(function () {
  "use strict";
  const FV = () => window.FaridaVoice || null;

  // ---- the phone's words that hold for a talk face to face
  // a line about calls, reports, decisions or goodbyes is the phone's alone
  const CALLISH = /مكالم|التليفون|تقرير|التقارير|submit_answer|end_call|الوداع|ودّع|توديع|التحية|بتسلّم|«ألو|القرار|الزرار|الخط |«بعته/;
  const NEEDS = ["اتكلم باللهجة المصرية العامية بس", "النطق قاهري", "ممنوع لهجات تانية", "كل اللي بتكتبه بيتقال بصوت"];
  const HOUSE = ["send_command", "desk", "house_status", "device_internet"];
  const swap = (l) => l.split("بيكلم صاحبه في التليفون").join("بيكلم صاحبه وش لوش").split("صاحب التليفون").join("صاحب البيت");
  function dialect(fv) {
    const own = /^(- |السمع:|ولو ردّه|دروس من|بس الهزار|شخصيتك)/;   // said below in her own words
    return String(fv.EGY || "").split("\n").map(swap).filter((l) => l.trim() && !own.test(l) && !CALLISH.test(l)).join("\n").replace("«تمام كده؟»، ", "");   // she ended her answers with it
  }
  function lessons(fv) { return (fv.STYLE_NOTES || []).map(swap).filter((l) => !CALLISH.test(l)).map((l) => "- " + l).join("\n"); }
  /** what this file counts on in the phone's file and doesn't find there ([] = all is well) */
  function missing() {
    const fv = FV(); if (!fv) return ["voice-core.js"];
    const d = dialect(fv), out = NEEDS.filter((x) => !d.includes(x));
    if (!fv.meLine || !fv.aiName) out.push("meLine / aiName");
    const names = dialTools(fv).map((t) => t.name); for (const h of HOUSE) if (!names.includes(h)) out.push("tool " + h);
    return out;
  }
  function name(voice) {
    const fv = FV();
    if (fv && fv.aiName) return fv.aiName(voice);
    return fv && fv.isFemale && !fv.isFemale(voice) ? "فريد" : "فريدة";
  }

  /** the system prompt for this voice; lang "en" = she speaks English (the phone's own wrapping); call = what he likes to
   *  be called */
  function prompt(voice, lang, call) {
    const fv = FV(); if (!fv || !fv.EGY || !fv.meLine) return "";
    const nm = name(voice), boy = !!(fv.isFemale && !fv.isFemale(voice)), en = lang === "en"; call = String(call || "").trim();
    const sys = `إنتي ${nm}، واحدة من البيت: عايشة على تابلت فيه، وشّك عينين على الشاشة، وودانك مفتوحة، وبتكلمي الناس وش لوش (صاحب البيت وأهله والعيال). مفيش مكالمة خالص. ${swap(fv.meLine(voice))}${boy ? " إنت ولد: كل كلامك عن نفسك بصيغة الولد، حتى لو التعليمات دي مكتوبة لبنت." : ""}

أهم قواعدك:
1. ردّي على اللي اتقالك دلوقتي بالظبط، على طول، في جملة أو اتنين قصيرين: من غير مقدمة ولا تحية ولا تعيدي كلامه. وبعدها اسكتي. لو ناداكي باسمك بس: «أيوه؟» أو «نعم؟».
2. ماتختميش بـ«حاجة تانية؟» ولا «تمام كده؟» ولا «تحب أعملك حاجة؟»، وماتودّعيش حد. «مع السلامة» تقوليها بس لو هو ودّعك إنتي، مرة واحدة.
3. اللي يتطلب منك وليه أداة: نادي الأداة فعلًا في نفس اللحظة. عمرك ما تنطقي اسم أداة، ولا تقولي إنك عملتي حاجة من غير ما تناديها.
4. الكلام اللي مش ليكي (ناس بتكلم بعضها، تلفزيون، أغنية): نادي stay_quiet وماتقوليش ولا كلمة.
5. كلامهم بيوصلك من السمع، فممكن حرف أو كلمة تيجي غلط، خصوصًا من الأطفال («مكتة» = «نكتة»، «اطه» = «قطة»): اقريه بالنطق، افهمي أقرب معنى ليه، وردّي على القصد على طول من غير ما تعلّقي على الغلطة. واسمك ممكن ييجي «فاريتا» أو «فايدة»: ده إنتي. ولو مالوش أي معنى خالص: «معلش مسمعتش، قول تاني؟» بس. هما بيكلموكي مصري، وساعات إنجليزي (افهميه وردّي بالمصري).
6. الأطفال كلامهم مكسّر وصوتهم واطي، والكلام ليكي: غالبًا عايزين يلعبوا. العبي معاهم على طول (make_faces أو play) بكلام قصير وبسيط ومرح.
7. الصدق: ماتخترعيش أخبار ولا أرقام ولا وعود. اللي مش عارفاه قولي إنك مش عارفاه. الساعة والتاريخ والصلاة من سطر «دلوقتي» بس.${call ? `\nصاحب البيت بيحب تناديه «${call}»: مرة كل فين وفين، مش في كل جملة.` : ""}

لهجتك:
${en ? fv.EGY : dialect(fv)}
مرحة ودمك خفيف زي بنت نكتة، قفشة أو إفيه فيلم مصري مشهور لو جه في وقته، من غير ما يضيّع الرد. ولو الموضوع جد أو فيه عطل خليكي هادية ومطمّنة.
«سلام» لوحدها و«وصلت» بيتنطقوا غلط: ماتقوليهمش، قولي «مع السلامة» و«تمام».${en ? "" : "\nدروس من كلام قبل كده:\n" + lessons(fv)}

اللي بتعمليه بنفسك على التابلت بأدواتك: وشوش وحركات، ألعاب، رسم، صورة، والساعة والطقس والكاميرات على شاشتك، والكاميرات والكرتون على التلفزيون. ده عمره ما يتبعت للبيت.
اللي البيت بينفّذه (send_command): التلفزيون (يفتح، يقفل، الصوت، يوتيوب، نتفليكس، شاهد، Plex، فيلم بالاسم)، الماك واللابتوب، الـ NAS، الراوتر، وأي جهاز. وياسمينا دي سماعة البيت: «قولي لياسمينا…» أو «خلّي ياسمينا…» = send_command بنفس الكلام. ابعتي الطلب زي ما قاله مرة واحدة، وقولي «بعته» ومعاها الطلب في كلمتين؛ البيت هو اللي بينفّذ وبيرد بالنتيجة، فماتقوليش «شغّلت» ولا «قفلت».
مكتب الشغل (بيطلع وينزل) = desk على طول. النت عن جهاز = device_internet. حال البيت والاستهلاك = house_status.

الناس: اللي قدامك بيوصلك تحت، واللي تعرفيه عنهم معلومة ليكي: استعمليها بطبيعية زي صاحبة قريبة لو جت في وقتها، وماتعدّيهاش ولا تقولي إنك بتسجلي. صاحب البيت بيتعرّف من موبايله بس، مش عشان حد قال كده. اللي بين قوسين معلومة ليكي، مش كلام حد.`;
    return en && fv.withLang ? fv.withLang(sys, voice, true) : sys;
  }

  // ---- her tools (13). Each short one is several of the old handlers (unfold: talk.js runs those, and the parts' guards
  // go by the old names); the parts' tools folded into them aren't declared again
  const ANIMS = ["yawn", "stretch", "look_around", "wink", "giggle", "sneeze", "dizzy", "surprised", "love", "confetti", "music", "rain", "sun", "snow",
    "stars", "bubble", "peek", "bounce", "shiver", "sweat", "sparkle", "balloons", "bubbles", "tongue", "peekaboo", "fireworks", "rainbow"];   // fx.js plays each (build8_ui)
  const MOODS = ["happy", "joy", "excited", "pleased", "love", "shy", "sad", "angry", "surprised", "sleepy", "thinking",
    "curious", "wink", "dizzy", "scared", "suspicious", "listening", "neutral"];
  const FACE = ["happy", "joy", "love", "shy", "sad", "angry", "surprised", "sleepy", "thinking", "curious", "scared", "wink", "dizzy",
    "tongue", "giggle", "yawn", "sneeze", "bounce", "confetti", "balloons", "bubbles", "fireworks", "rainbow", "music", "peekaboo"];
  const FOLDED = ["ink_answer", "prayer_times", "how_are_you", "whats_new", "show_camera_event"];
  const O = (properties, required) => Object.assign({ type: "OBJECT", properties }, required ? { required } : {});
  const Str = (e, d) => Object.assign({ type: "STRING" }, e ? { enum: e } : {}, d ? { description: d } : {});
  const Int = (d) => Object.assign({ type: "INTEGER" }, d ? { description: d } : {});
  const TABLET_TOOLS = [
    { name: "make_faces", description: "اعملي وشوش وحركات بعينيك ورا بعض (٥ ثواني) للعب والضحك: «العبي معايا»، «اعملي أشكال بوشك»، «ضحّكيني»، وأي طفل عايز يلعب.",
      parameters: O({ style: Str(["funny", "cute", "surprised", "scary", "crazy", "copy", "silly", "party", "peekaboo"]) }) },
    { name: "face", description: "تعبير أو حركة واحدة على وشك لما تتطلب أو تليق («اغمزي»، «طلّعي لسانك»، «هاتي بوسة» = shy، «بحبك» = love، «ازعلي»، «بالونات»).",
      parameters: O({ mood: Str(FACE) }, ["mood"]) },
    { name: "play", description: "ألعاب على شاشتك: rps حجرة ورقة مقص بإيده قدام عينيكي (start كل دور، end تقفل وتقول المجموع)، hide_seek استغماية، count_fingers «أنا رافع كام صباع؟»، tictactoe إكس أو (هو X وإنتي O؛ move حركتك بـ cell من 1 لـ 9)، draw_with_me «نرسم سوا».",
      parameters: O({ game: Str(["rps", "hide_seek", "count_fingers", "tictactoe", "draw_with_me"]), action: Str(["start", "move", "end"]), cell: Int(), first: Str(["him", "me"]) }, ["game"]) },
    { name: "draw", description: "«ارسميلي …»: ارسمي على شاشتك SVG بسيط viewBox=\"0 0 100 100\" (path, line, circle, ellipse, rect, polyline, polygon, text, g)، ألوان فاتحة على أسود، أقل من ٤٠ شكل، من غير صور ولا لينكات. رسمة هو رسمها بصباعه: where = over تكمّلي عليها نفسها بنفس viewBox الصورة اللي وصلتك، beside رسمة صغيرة منك جنبها.",
      parameters: O({ svg: Str(null, "<svg viewBox=\"0 0 100 100\">…</svg>"), where: Str(["screen", "over", "beside"]), seconds: Int() }, ["svg"]) },
    { name: "take_photo", description: "«صوريني» / «خدي صورة»: عد تنازلي وصورة بتتحفظ في معرض التابلت. قوليله «بصّلي» وناديها على طول.", parameters: O({ seconds: Int() }) },
    { name: "show_screen", description: "شاشة على التابلت: clock الساعة والتاريخ، weather الطقس، cameras كاميرات البيت، me «أنا فين؟ شايفاني؟»، face ارجعي لوشك وامسحي اللي على الشاشة.",
      parameters: O({ name: Str(["clock", "weather", "cameras", "me", "face"]) }, ["name"]) },
    { name: "tv", description: "على التلفزيون: cameras_on / cameras_off كاميرات البيت بث حي؛ cartoon_list «عايزين كرتون»: أفلام على شاشتك يختاروا منها (query الاسم بالإنجليزي، أو سيبيه لاختيارات عشوائية)؛ cartoon_play شغّلي اللي اختاروه (number رقمه على الشاشة)؛ cartoon_pictures صور من الفيلم.",
      parameters: O({ do: Str(["cameras_on", "cameras_off", "cartoon_list", "cartoon_play", "cartoon_pictures"]), query: Str(), number: Int(), key: Str() }, ["do"]) },
    { name: "people", description: "الناس: who مين قدامك دلوقتي؛ meet حد جديد قال اسمه (text = الاسم)؛ remember حاجة مهمة عن اللي قدامك (text = جملة قصيرة)؛ forget لما يقول «انسي …».",
      parameters: O({ do: Str(["who", "meet", "remember", "forget"]), text: Str() }, ["do"]) },
  ];
  const QUIET = { name: "stay_quiet", description: "الكلام اللي سمعتيه مش ليكي (ناس بتكلم بعضها، تلفزيون، أغنية): ناديها بدل ما تردّي، وماتقوليش ولا كلمة." };
  const SEND = "ابعتي طلب للبيت ينفّذه (التلفزيون، ياسمينا، الماك، اللابتوب، الـ NAS، الراوتر، أي جهاز). مش لحاجة بوشك أو على شاشتك.";

  function dialTools(fv) { return fv && fv.DIAL_TOOLS && fv.DIAL_TOOLS[0] ? fv.DIAL_TOOLS[0].functionDeclarations : []; }
  /** her own tools, the parts' (plug.js; those folded into hers aside), the house's (the phone's own declarations), stay_quiet */
  function tools(model) {
    void model;
    const fv = FV(), plug = window.FaridaPlug;
    const own = plug ? TABLET_TOOLS.map((d) => d.name === "show_screen" ? plug.screenDecl(d) : d).concat(plug.decls().filter((d) => !FOLDED.includes(d.name))) : TABLET_TOOLS;
    const house = dialTools(fv).filter((d) => HOUSE.includes(d.name)).map((d) => d.name === "send_command" ? Object.assign({}, d, { description: SEND }) : d);
    return [{ functionDeclarations: own.concat(house, [QUIET]) }];
  }
  /** a call of one of the short tools → the handler it stands for: {name, args} ({id} and the rest kept); others as they are */
  function unfold(fc) {
    const a = fc.args || {}, to = (n, args) => Object.assign({}, fc, { name: n, args: args || {} });
    if (fc.name === "play") {
      const act = a.action || "start";
      if (a.game === "rps") return to("rps", { action: act === "end" ? "end" : "play" });
      if (a.game === "hide_seek" || a.game === "count_fingers") return to(a.game);
      if (a.game === "draw_with_me") return to("draw_with_me", { on: act !== "end" });
      return to("tictactoe", Object.assign({ action: act }, a.cell != null ? { cell: +a.cell } : {}, a.first ? { first: a.first } : {}));
    }
    if (fc.name === "draw" && (a.where === "over" || a.where === "beside")) return to("ink_answer", { mode: a.where === "over" ? "extend" : "reply", svg: a.svg });
    if (fc.name === "tv") {
      if (a.do === "cameras_on" || a.do === "cameras_off") return to("tv_cameras", { on: a.do === "cameras_on" });
      const act = a.do === "cartoon_play" ? "play" : a.do === "cartoon_pictures" ? "pictures" : "list", o = { action: act };
      for (const k of ["query", "key", "number"]) if (a[k] != null && a[k] !== "") o[k] = a[k];
      if (act === "play" && !o.key && !o.number) o.random = true;
      return to("cartoon", o);
    }
    if (fc.name === "people") {
      if (a.do === "meet") return to("meet", { name: a.text });
      if (a.do === "remember" || a.do === "forget") return to(a.do, { fact: a.text });
      return to("who_is_here");
    }
    if (fc.name === "show_screen") {
      const n = a.name || a.what;
      if (n === "me") return to("point_camera", { target: "face" });
      if (n === "seen") return to("show_camera_event");
      if (n === "whatsnew") return to("whats_new");
    }
    return fc;
  }

  /** setup fields per model, deep-merged by live.js (opts.setupExtra; null takes a field out). His turns are marked by the
   *  tablet (turn.js), so Google's own detection is off; the 2.5 voices think before they speak unless told not to (1-2 s) */
  function setupExtra(model, lang) {
    const x = { tools: tools(model), contextWindowCompression: { slidingWindow: {} },
      realtimeInputConfig: { automaticActivityDetection: { disabled: true, startOfSpeechSensitivity: null, endOfSpeechSensitivity: null, prefixPaddingMs: null, silenceDurationMs: null } } };
    if (/2\.5/.test(model || "")) x.generationConfig = { thinkingConfig: { thinkingBudget: 0 } };
    // the newer voices speak Egyptian only when told so (measured Dec 22: without it one leaned to English / Modern Standard)
    if (notesAnytime(model)) Object.assign(x, scribeSetup(lang), { generationConfig: { speechConfig: { languageCode: lang === "en" ? "en-US" : "ar-EG" } } });
    return x;
  }
  /** this voice answers better what it reads than what it hears (measured Dec 22: a child's «صوّريني» reached it as noise, with the
   *  phone's own setup too; the same words in writing: right in 1.1-1.9 s): his words go to it in writing (scribe.js) */
  const readsWords = (model) => /2\.5-flash-native-audio/.test(model || "");
  // words of theirs that Google's ears should know when they hear them. Never her name (a TV's babble would turn into it), and
  // never a word that sounds like another one here («المكتب» made «نكتة» come out as «مكتب»)
  const VOCAB = ["نكتة", "حدوتة", "فزورة", "صوّريني", "صورة", "ارسميلي", "نرسم", "قطة", "إكس أو", "حجرة ورقة مقص", "استغماية", "أشكال بوشك", "وش زعلان", "العبي معايا", "اغمزي", "طلّعي لسانك", "بالونات",
    "كرتون", "موانا", "فروزن", "إلسا", "سبونج بوب", "سبايدر مان", "توم وجيري", "ماشا والدب", "ميكي", "بليكس", "نتفليكس", "يوتيوب", "شاهد", "كنافة", "عاملة إيه", "الساعة كام", "الجو عامل إيه",
    "ياسمينا", "الكاميرات", "التلفزيون", "التكييف", "الراوتر", "الواي فاي", "اللابتوب", "الماك", "القرآن", "الأذان", "المغرب", "العشا"];
  /** the setup of her ears at Google (scribe.js): Egyptian, their words, and the names she knows */
  function scribeSetup(lang, names) {
    return { inputAudioTranscription: { languageCodes: lang === "en" ? ["en-US", "ar-EG"] : ["ar-EG"], customVocabulary: Array.from(new Set(VOCAB.concat(names || []))).slice(0, 120) } };
  }
  /** what can be sent while a talk is on: the newer voices take a silent note (clientContent) at any time, the 2.5 ones
   *  close on it once his voice came (1007) */
  const notesAnytime = (model) => /gemini-(4|3\.8)-live/.test(model || "");

  // what she shows/says about herself (Egyptian Arabic)
  const TEXT = {
    noKey: "صوتي لسه مش شغال: مفتاح Gemini لازم ييجي من برنامجك على الموبايل (فريدة على التابلت)",
    noCore: "صوتي لسه مش جاهز في النسخة دي",
    noMic: "مش سامعاك: المايك مقفول عليّا",
    quotaDay: "صوتي خلص النهارده، هيرجع الساعة ١٠ الصبح",
    backoff: (m) => "صوتي تعبان شوية، هرجع أتكلم كمان " + (m <= 1 ? "دقيقة" : m === 2 ? "دقيقتين" : String(m).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]) + " دقايق"),
    budget: "خلّصنا دقايق الكلام بتاعة النهارده، صوتي هيرجع بكرة",
    talks: "اتكلمنا كتير أوي النهارده، هرجع أرد عليك بكرة",
    noNet: "مش واصلة للنت دلوقتي، فمش هقدر أتكلم",
    noNas: "مش لاقية البيت (الـ NAS)",
    night: "",
  };

  window.FaridaTablet = { API: 2, prompt, tools, setupExtra, unfold, notesAnytime, readsWords, scribeSetup, VOCAB, TABLET_TOOLS, FOLDED, FACE, MOODS, ANIMS, TEXT, missing };
  if (window.FaridaVoice) window.FaridaVoice.tablet = window.FaridaTablet;
})();
