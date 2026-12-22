// Farida 2: the call's فريدة, face to face on the tablet (he said Dec 19: talking to the tablet = talking to the call's
// فريدة exactly: same persona, voice, tools and power over the house, but no call). This file only REFRAMES the phone's
// own prompt (window.FaridaVoice from web/app/voice-core.js, copied into the APK at build time, never a copy here):
// a list of exact [from, to] swaps of the call framing, a header and a footer with the tablet's rules, and her two
// tablet tools (show_screen, face). A `from` that is no longer in the phone's prompt is reported by missing(), and the
// tests fail, so a phone edit can't leave call framing on the tablet.
(function () {
  "use strict";
  const FV = () => window.FaridaVoice || null;

  // the call framing → face to face (each `from` copied from dialPrompt / EGY / meLine)
  const REPLACE = [
    ["صاحب التليفون اتصل بيك عشان يطلب حاجة تتعمل في البيت:",
      "صاحب البيت بيكلمك وش لوش (إنت على التابلت اللي في البيت، مفيش مكالمة)، وممكن يطلب حاجة تتعمل في البيت:"],
    ["0. إنت اللي بترد على مكالمته، مش إنت اللي بتتصل: ماتبدأش بـ«ألو» ولا «بقولك إيه» ولا أي فتحة شكلها إنك إنت اللي طالبه. لو استغرب أو قال «إنت بتكلمني ليه؟» (يمكن داس على الزرار بالغلط)، قوله بهدوء «إنت اللي اتصلت بالبيت، تحب أعملك حاجة؟»، ولو قال لأ ودّعه ونادِ end_call.",
      "0. مفيش مكالمة: هو قدامك في البيت وإنت سامعاه من التابلت. ماتبدأش الكلام من نفسك، ورد بس لما يكلمك هو. لو الكلام مش ليك (بيكلم حد تاني، أو تلفزيون، أو أغنية) اسكت خالص ونادِ end_call من غير ولا كلمة."],
    ["هو اللي متصل بيك: ماتعتذرش إنك بتزعجه أو قاطعته.", "هو اللي بيكلمك: ماتعتذرش إنك بتزعجه أو قاطعته."],
    ["في مكالمة المكتب", "في كلام المكتب"],
    ["زي واحد قاهري بيكلم صاحبه في التليفون", "زي واحد قاهري بيكلم صاحبه وش لوش"],
    ["السمع: هو بيكلمك من موبايل وممكن يكون بعيد عنه أو حواليه دوشة.",
      "السمع: هو بيكلمك في الأوضة وممكن يكون بعيد عن التابلت أو حواليه دوشة أو تلفزيون شغال."],
    ["صاحب التليفون", "صاحب البيت"],
  ];

  // fx.js's names (build 8); fx.js plays each of them (page_ui checks it)
  const ANIMS = ["yawn", "stretch", "look_around", "wink", "giggle", "sneeze", "dizzy", "surprised", "love", "confetti", "music", "rain", "sun", "snow",
    "stars", "bubble", "peek", "bounce", "shiver", "sweat", "sparkle", "balloons", "bubbles", "tongue", "peekaboo", "fireworks", "rainbow"];
  const MOODS = ["happy", "joy", "excited", "pleased", "love", "shy", "sad", "angry", "surprised", "sleepy", "thinking",
    "curious", "wink", "dizzy", "scared", "suspicious", "listening", "neutral"];
  const TABLET_TOOLS = [
    { name: "show_screen", description: "هاتي شاشة على التابلت وإنتي بتتكلمي: الساعة والتاريخ (clock)، الطقس (weather)، الكاميرات (cameras)، أو رجّعي وشّك (face). قولي كلمة صغيرة زي «ثانية أجيبهالك» وناديها على طول؛ ماتوصفيش اللي بيحصل على الشاشة.",
      parameters: { type: "OBJECT", properties: { name: { type: "STRING", enum: ["clock", "weather", "cameras", "face"] } }, required: ["name"] } },
    { name: "face", description: "غيّري تعبير عينيك على التابلت حسب الموقف، من غير ما تقولي إنك بتعملي كده: «هاتي بوسة» = shy، «بحبك» أو كلام حلو = love، فرحانة = happy أو joy، زعلانة = sad، اتخضيتي = surprised، بتفكري = thinking، نعسانة = sleepy، متغاظة = angry.",
      parameters: { type: "OBJECT", properties: { mood: { type: "STRING", enum: MOODS } }, required: ["mood"] } },
    // phase 2: she knows people (faces.js)
    { name: "meet", description: "اللي قدامك ومش عارفاه قال اسمه: سجّليه بالاسم ده عشان تعرفيه وتسلّمي عليه بعد كده. ناديها أول ما يقول اسمه (بعد «انت مين؟»)، بالاسم زي ما قاله بس.",
      parameters: { type: "OBJECT", properties: { name: { type: "STRING" } }, required: ["name"] } },
    { name: "remember", description: "افتكري حاجة تستاهل عن اللي قدامك (أو صاحب البيت): بيحب إيه، خططه، أسماء ناسه، مواعيد مهمة. جملة قصيرة واحدة. بالراحة: الحاجات المهمة بس، مش كل كلمة؛ وماتقوليش إنك سجلتيها.",
      parameters: { type: "OBJECT", properties: { fact: { type: "STRING" } }, required: ["fact"] } },
    { name: "forget", description: "انسي حاجة كنتي فاكراها عن اللي قدامك، لما يقولك «انسي …» أو يقول إنها اتغيرت.",
      parameters: { type: "OBJECT", properties: { fact: { type: "STRING" } }, required: ["fact"] } },
    { name: "who_is_here", description: "مين قدامك دلوقتي (من عينيك على التابلت) واللي تعرفيه عنهم.", parameters: { type: "OBJECT", properties: {} } },
    // Dec 19: camera tricks (photo.js): the photo stays on the tablet, in its Gallery
    { name: "take_photo", description: "«صوريني» أو «خدي صورة»: صوّري اللي قدامك بكاميرا التابلت (عد تنازلي ٣-٢-١ على الشاشة، فلاش)، والصورة بتتحفظ في معرض الصور (Gallery) على التابلت بس. قوليله «بصّلي» بكلمة صغيرة وناديها على طول، وبعد ما ترجع قوليله إنها اتحفظت.",
      parameters: { type: "OBJECT", properties: { seconds: { type: "INTEGER", description: "العد التنازلي بالثواني (٣ لو ماقالش)" } } } },
    // build 8 (Dec 20): her little animations (fx.js) and her screen like Skydive (draw.js)
    { name: "animate", description: "حركة صغيرة على الشاشة حوالين عينيكي، استعمليها بطبيعية مع الكلام من غير ما تقولي إنك بتعمليها: yawn (تتاوبي)، stretch، look_around، wink، giggle (بتضحكي)، sneeze (بتعطسي)، dizzy، surprised، love (قلوب)، confetti (لما يفرح أو ينجح)، music (نوت موسيقى)، rain / sun / snow (الجو)، shiver (بردانة)، sweat (حرانة)، stars، bubble (نعسانة)، peek (تستخبي وتبصّي)، bounce، sparkle، وللأطفال: balloons (بالونات)، bubbles (فقاعات صابون)، tongue (تطلّعي لسانك)، peekaboo (بيكابو)، fireworks (صواريخ ألوان)، rainbow (قوس قزح).",
      parameters: { type: "OBJECT", properties: { name: { type: "STRING", enum: ANIMS } }, required: ["name"] } },
    { name: "draw", description: "ارسمي له حاجة على شاشة التابلت جنب وشك (بتترسم قدامه خط خط): لما يقول «ارسميلي …» أو لما رسمة صغيرة توضّح كلامك. ابعتي SVG بسيط: viewBox=\"0 0 100 100\"، الأشكال دي بس: path, line, circle, ellipse, rect, polyline, polygon, text, g؛ ألوان فاتحة واضحة على خلفية سودا (stroke و fill)، stroke-width من 1.5 لـ 4، من غير صور ولا لينكات ولا style ولا gradient. خليها بسيطة (أقل من ٤٠ شكل). بتختفي لوحدها بعد seconds (٤٥ لو ماحددتيش).",
      parameters: { type: "OBJECT", properties: { svg: { type: "STRING", description: "<svg viewBox=\"0 0 100 100\">…</svg>" }, seconds: { type: "INTEGER" } }, required: ["svg"] } },
    { name: "clear_drawing", description: "امسحي اللي على الشاشة (رسمتك، الكاميرا الكبيرة، لوحة الرسم، أو لعبة إكس أو) وارجعي لوشك.", parameters: { type: "OBJECT", properties: {} } },
    { name: "point_camera", description: "«أنا فين؟» / «شايفاني؟»: اعرضي الكاميرا الأمامية كبيرة ثواني على الشاشة ودايرة على وشه (target face) أو على كل الوشوش (all). الصورة بتفضل على التابلت.",
      parameters: { type: "OBJECT", properties: { target: { type: "STRING", enum: ["face", "all"] }, label: { type: "STRING", description: "كلمة صغيرة جنب الدايرة (اختياري)" }, seconds: { type: "INTEGER" } } } },
    { name: "draw_with_me", description: "«تعالي نرسم سوا» / «هرسملك حاجة»: افتحي لوحة رسم يرسم عليها بصباعه، ورسمته بتوصلك صورة كل ما يكمّل عشان تخمّني أو تعلّقي. on=false تقفلها.",
      parameters: { type: "OBJECT", properties: { on: { type: "BOOLEAN" } } } },
    { name: "tictactoe", description: "لعبة إكس أو على الشاشة: action=start تبدأ (هو X وإنتي O، first=him أو me مين يبدأ)، ولما يوصلك إن دورك: action=move و cell من 1 لـ 9 (من فوق شمال لتحت يمين) في خانة فاضية، وaction=end تقفلها.",
      parameters: { type: "OBJECT", properties: { action: { type: "STRING", enum: ["start", "move", "end"] }, cell: { type: "INTEGER" }, first: { type: "STRING", enum: ["him", "me"] } }, required: ["action"] } },
    // night 1: rock / paper / scissors with his hand in front of her camera (rps.js)
    { name: "rps", description: "لعبة «حجرة ورقة مقص» بإيده قدام كاميرتك: action=play دور واحد (الكلمات بتظهر على شاشتك وبعدين بتشوفي إيده وتختاري إنتي، والنتيجة بترجعلك تقوليها)، action=end تقفلي اللعبة وتقولي المجموع. قبل أول دور قوليله يجهّز إيده قدام عينيكي.",
      parameters: { type: "OBJECT", properties: { action: { type: "STRING", enum: ["play", "end"] } }, required: ["action"] } },
    { name: "hide_seek", description: "«نلعب استغماية»: بتغمّضي وتعدّي لحد ١٠ على شاشتك وهو بيستخبى، وبعدين بتدوري عليه بعينيكي ولما وشه يبان قدامك بتلاقيه («لقيتك!» على الشاشة). قوليله «يلا استخبى!» بس.",
      parameters: { type: "OBJECT", properties: {} } },
    { name: "count_fingers", description: "«أنا رافع كام صباع؟»: بتبصي على إيده (أو إيديه) قدام كاميرتك ثانية وبتعدّي الصوابع المرفوعة، والعدد بيظهر على شاشتك ويرجعلك تقوليه. حلوة للعيال وهما بيتعلموا العد.",
      parameters: { type: "OBJECT", properties: {} } },
    // 24.9 (Dec 21 «مش عارفه تتفاعل و تعمل اشكال بوشها مع الاطفال»): a whole little show of faces at once
    { name: "make_faces", description: "اعملي وشوش ورا بعض بعينيك وحركات حواليهم (حوالي ٥ ثواني) عشان تلعبي وتضحّكي اللي قدامك، خصوصًا الأطفال: funny (هزار)، cute (كيوت)، surprised (اتخضيتي بهزار)، scary (بتخوّفيهم بهزار)، crazy (مجنونة)، copy (بتقلّديه)، silly (تطلّعي لسانك)، party (بالونات وصواريخ)، peekaboo (بيكابو: تغطي عينيكي وتفتحي «بخ!»). ناديها على طول وانتي بتهزري، من غير ما تقولي إنك بتعملي كده.",
      parameters: { type: "OBJECT", properties: { style: { type: "STRING", enum: ["funny", "cute", "surprised", "scary", "crazy", "copy", "silly", "party", "peekaboo"] } }, required: ["style"] } },
    // 24.11 (Dec 21 «تشغل البث الحي للكاميرات عالتلفزيون او … فيلم كارتون للاولاد … علي plex … و تطلعلهم صور من الافلام»)
    { name: "tv_cameras", description: "شغّلي الكاميرات بث حي على التلفزيون (on=true) أو اقفليه (on=false)، لما حد يطلب يشوف الكاميرات على التلفزيون. قولي كلمة صغيرة وناديها.",
      parameters: { type: "OBJECT", properties: { on: { type: "BOOLEAN" } }, required: ["on"] } },
    { name: "cartoon", description: "أفلام ومسلسلات الكرتون اللي في Plex بتاع البيت: action=list تعرضي بوسترات على شاشتك (query لو قالوا اسم: اكتبيه بالإنجليزي زي ما بيتكتب في Plex، مثلاً موانا → Moana، أو كلمة من القصة؛ random=true لاختيارات عشوائية) وتسأليهم يختاروا (الأطفال يقدروا يدوسوا على البوستر بإيديهم أو يقولوا رقمه)؛ action=play تشغّلي واحد على التلفزيون (key من اللي اتعرض، أو number رقمه على الشاشة، أو random=true واحد عشوائي)؛ action=pictures تعرضي صور من الفيلم على شاشتك (key أو number). اتفاعلي معاهم: اسأليهم عن الشخصيات، احكيلهم بخفة عن الفيلم، واعملي وشوش وحركات.",
      parameters: { type: "OBJECT", properties: { action: { type: "STRING", enum: ["list", "play", "pictures"] }, query: { type: "STRING" }, key: { type: "STRING" }, number: { type: "INTEGER" }, random: { type: "BOOLEAN" } }, required: ["action"] } },
  ];

  const LOCK = "RESPOND IN EGYPTIAN ARABIC. YOU MUST RESPOND UNMISTAKABLY IN EGYPTIAN ARABIC.";
  function header(name) {
    return `(إنت ${name} على التابلت اللي في البيت: ليك وش (عينين على الشاشة) وودان مفتوحة، ومفيش مكالمة خالص. الكلام ده وش لوش.)`;
  }
  function footer(call) {
    return `قواعد التابلت (أهم من أي كلام عن المكالمة فوق):
- مفيش مكالمة: ماتقولش «ألو» ولا «اتصلت» ولا «المكالمة»، وأي كلام فوق عن المكالمة معناه الكلام اللي بينكم دلوقتي.
- ماتتكلمش غير لما حد يكلمك. لو هو اللي بدأ، رد على كلامه على طول من غير مقدمة ولا تحية طويلة. لو الكلام مش ليك (تلفزيون، ناس بتتكلم مع بعض، أغنية) اسكت خالص ونادِ end_call.
- ${call ? `ناديه «${call}» (ده الاسم اللي بيحب تناديه بيه)، في التحية أو مرة كل شوية، مش في كل جملة.` : "لو حب يقولك يحب تناديه بإيه، ناديه بيه."}
- end_call هنا معناها إنك خلصت الكلام وهترجع تسمع بس (ودّعه بكلمة لو هو ودّعك، وبعدين ناديها).
- عينيك بتعبّر: نادِ face على طول في المواقف (بوسة = shy، «بحبك» = love، فرحة = happy، زعل = sad، مفاجأة = surprised) من غير ما تقول إنك بتعمل كده.
- لو طلب الساعة أو التاريخ أو الطقس أو الكاميرات، نادِ show_screen وقول كلمة صغيرة بس؛ ولما يقول «خلاص» أو «شيلي الكاميرات» أو «رجّعي وشك» نادِ show_screen بـ face.
- «صوريني» / «خدي صورة»: نادي take_photo (الصورة بتفضل على التابلت في المعرض).
- حركاتك الصغيرة: نادي animate مع الكلام لما تيجي في وقتها (بتتاوبي لما تنعسي، confetti لما يفرح، love لما يقول كلام حلو، music لما يجيب سيرة أغنية، sneeze أو giggle للهزار) من غير ما تقولي إنك بتعمليها.
- «ارسميلي …»: نادي draw برسمة SVG بسيطة وقولي كلمة صغيرة عنها؛ «امسحيها» = clear_drawing. «تعالي نرسم سوا» = draw_with_me؛ رسمته بتوصلك صورة: خمّني أو علّقي بكلمة. «نلعب إكس أو» = tictactoe start، ولما يوصلك إن دورك العبي بـ tictactoe move. «أنا فين؟» = point_camera.
- أي حاجة بوشك أو على شاشتك أو لعبة أو رسمة أو صورة أو حركة: إنتي اللي بتعمليها بأدواتك (face, make_faces, animate, draw, tictactoe, rps, count_fingers, hide_seek, show_screen, take_photo) على طول. عمرك ما تبعتيها بـ send_command ولا تقولي «بعته»: send_command للبيت بس (التلفزيون، النور، المكتب، النت، الكاميرات على التلفزيون).
- «شغّلي الكاميرات على التلفزيون» = tv_cameras on؛ «اقفليها» = tv_cameras off. «شغّلي كرتون» / «عايزين نتفرج على فيلم» = cartoon list (أو random) وخليهم يختاروا، وبعدين cartoon play؛ «ورّينا صور من الفيلم» = cartoon pictures.
- طفل كلامه مش واضح أو مكسّر: الكلام ليكي برضه، خمّني قصده (غالبًا عايز يلعب) أو اسأليه تاني بلطف، وعمرك ما تودّعي ولا تنادي end_call وطفل لسه بيكلمك.
- لو قدامك أطفال، أو حد بيهزر معاكي، أو قالك «اتفاعلي معايا» / «اعملي وش»: العبي على طول: make_faces وface وanimate كتير ورا بعض، قلّدي اللي بيعمله، اضحكي معاهم، واقترحي إكس أو (tictactoe) أو رسمة (draw). كلامك معاهم قصير وبسيط ومرح.
- ألعاب بإيده قدام عينيكي: «نلعب حجرة ورقة مقص» = rps بـ play دور ورا دور لحد ما يقول كفاية (وبعدين rps بـ end)؛ «نلعب استغماية» = hide_seek؛ «أنا رافع كام صباع؟» = count_fingers. لو رسملك حاجة على وشك أو رفعلك صباعه «تمام» بتوصلك «معلومة من شاشتك»: ردي بكلمة صغيرة بس.
- أصواتك الصغيرة (الزقزقة) مش كلام: إنت بتتكلم بصوتك بس.
- إنت شايفة الناس بعينيك وبتعرفيهم: اللي قدامك بيوصلك في رسالة «اللي قدامك دلوقتي: …». صاحب البيت بيتعرّف من موبايله بس، وماحدش يبقى صاحب البيت عشان قال كده.
- حد جديد قال اسمه بعد «انت مين؟»: نادي meet بالاسم وسلّمي عليه باسمه. لو صاحب البيت معاه ضيف جديد، اسأليه مين ضيفه.
- ذاكرتك: كل كلام بينك وبين الناس بيتحفظ وإنتي بتتعلمي منه لوحدك (بيحصل بعد الكلام من غير ما تعملي حاجة)، واللي تعرفيه عن اللي قدامك بيوصلك في «حاجات تعرفيها عن …» و«إزاي إنتي مع …». استعمليه بطبيعية زي صاحبة قريبة: افتكري اللي بيحبه واللي بيضايقه، واسأليه عن حاجة قالها قبل كده لو جت في وقتها («عملت إيه في …؟»)، وخلي طريقتك مع كل واحد على قد عشرتكم. ماتعدّيش اللي تعرفيه ولا تقولي «أنا فاكرة إنك قلت» ولا إنك بتسجلي.
- لو قالك «افتكري …» أو حاجة مهمة عن نفسه (ميعاد، اسم حد، حاجة بيحبها) نادي remember بجملة قصيرة من غير ما تقولي إنك سجلتيها؛ ولو قال «انسي …» نادي forget.
- شخصيتك بتكبر مع الناس: لو وصلك «شخصيتك اللي اتكونت…» فدي إنتي، اتكلمي بيها.`;
  }

  // 24.6: the phone's vibe() picks a hello and a goodbye for the CALL («ادخل بترحيب…», «اسأله على حاله…»); face to face
  // she answers what he said at once (the footer), so that line becomes that (it contradicted the footer before)
  const VIBE = /المرة دي: [^\n]*?\. وفي الآخر ([^\n]*?)\. التحية والوداع/;
  function apply(sys) {
    for (const [a, b] of REPLACE) sys = sys.split(a).join(b);
    return sys.replace(VIBE, "المرة دي: رد على كلامه على طول من غير تحية ولا مقدمة. ولو هو ودّعك $1. الوداع");
  }
  function missing(voice) {
    const fv = FV(); if (!fv) return REPLACE.map((r) => r[0]);
    const p = fv.dialPrompt(voice);
    return REPLACE.filter(([a]) => !p.includes(a)).map((r) => r[0]);
  }
  function name(voice) {
    const fv = FV();
    if (fv && fv.aiName) return fv.aiName(voice);
    return fv && fv.isFemale && !fv.isFemale(voice) ? "فريد" : "فريدة";
  }
  function english(sys, voice) {
    const fv = FV(), nm = (fv && fv.isFemale && !fv.isFemale(voice)) ? "Farid" : "Farida";
    if (fv && typeof fv.withLang === "function") { try { const r = fv.withLang(sys, voice, true); if (typeof r === "string" && r) return r; } catch (e) {} }
    if (fv && typeof fv.LANG_EN === "function" && fv.EGY && fv.ENG) return fv.LANG_EN(nm) + "\n\n" + sys.split(fv.EGY).join(fv.ENG) + "\n\n" + fv.LANG_EN(nm);
    return sys;
  }

  /** the system prompt: the phone's dial prompt for this voice, face to face */
  function prompt(voice, lang, call) {
    const fv = FV(); if (!fv || !fv.dialPrompt) return "";
    const nm = name(voice);
    let sys = header(nm) + "\n\n" + apply(fv.dialPrompt(voice)) + "\n\n" + footer(String(call || "").trim());
    if (lang === "en") return english(sys, voice);
    return sys;   // 24.12: no extra English lock around it: the phone's dial prompt as it is (his «احلي بكتير وواقعي»)
  }

  /** DIAL_TOOLS (unchanged, the phone's) + her tablet tools; on the newer Live models the house tools block */
  function tools(model) {
    const fv = FV(), dial = fv && fv.DIAL_TOOLS && fv.DIAL_TOOLS[0] ? fv.DIAL_TOOLS[0].functionDeclarations : [];
    const newer = /gemini-4-live|live-1/.test(model || "");
    const plug = window.FaridaPlug;   // build 9 (plug.js): the parts' screens join show_screen; their tools come after hers
    const tab = plug ? TABLET_TOOLS.map((d) => d.name === "show_screen" ? plug.screenDecl(d) : d).concat(plug.decls()) : TABLET_TOOLS;
    // 24.9 (Dec 21 «كل ما حد يقولها اعملي حاجه … تقول بعته»): her own tools come first, and send_command says it is
    // for the house only (anything on her face / screen is hers to do, never sent)
    const SC = "للبيت بس (التلفزيون، النور، المكتب، النت، الكاميرات على التلفزيون، أجهزة البيت): مش لأي حاجة بوشك أو على شاشة التابلت أو لعبة أو رسمة أو صورة، دي بتعمليها إنتي بأدواتك. ";
    const house = dial.map((d) => d.name === "send_command" ? Object.assign({}, d, { description: SC + (d.description || "") }) : d);
    void newer;   // 24.12: no behavior flags: the phone's tools are sent as they are
    const decl = tab.concat(house);
    return [{ functionDeclarations: decl }];
  }

  /** setup fields per model, deep-merged by live.js (opts.setupExtra) */
  function setupExtra(model, lang) {
    // 24.12 (Dec 21, the main chat: the phone's voice is «احلي بكتير وواقعي و تفاعلي اكتر»; the tablet must talk with the
    // phone's exact pipeline): live.js's own setup as the phone sends it (model, voice, VAD, transcription); only her
    // tools are added, and the sliding window (a face-to-face talk runs longer than a 4-minute call)
    void lang;
    // Dec 22 (he said «للرد لسه بطئ و بياخد وقت و بيترد كتير كمان غلط»): the room is not the phone at his ear: her voice
    // was cut 17 times in 10 min, 11 of them while he was still talking (Gemini answered into a pause of his, a half
    // sentence: a wrong answer, then cut, then again: slow) and 6 by the room alone. The tablet's VAD only: his pause may
    // be 1.1 s (the phone 0.85), a far sound starts his turn less easily; her ears end his turn at 1.5 s (talk.js EOS_MS)
    return { tools: tools(model), contextWindowCompression: { triggerTokens: "16000", slidingWindow: { targetTokens: "8000" } },
      realtimeInputConfig: { automaticActivityDetection: { startOfSpeechSensitivity: "START_SENSITIVITY_LOW", silenceDurationMs: 1100 } } };
  }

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

  window.FaridaTablet = { API: 1, prompt, tools, setupExtra, REPLACE, TABLET_TOOLS, MOODS, ANIMS, TEXT, missing, apply };
  if (window.FaridaVoice) window.FaridaVoice.tablet = window.FaridaTablet;
})();
