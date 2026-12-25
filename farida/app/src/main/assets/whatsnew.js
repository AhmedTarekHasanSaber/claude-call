// whatsnew.js: «اتعلمت حاجات جديدة!», the what's-new moment after every update (build 9, ideas.md #1).
// plug.js says "update" {from, to} once per version change. Then, the first time any face is in front ("seen": the owner,
// someone she knows or a stranger), a gift box drops beside her eyes with a bounce, she gets excited, the lid pops with
// sparkles and it opens into the card «اتعلمت حاجات جديدة!»: what this version taught her (WHATS_NEW below, by
// versionCode; builds he missed are merged, newest first, 6 lines at most). The card goes back into her eyes after 25 s
// or a tap. What she SAYS waits for his next «فريدة» (FaridaPlug.later "whatsnew", R1): one or two happy lines. Her
// tool whats_new {} gives her the list. A downgrade, a fresh install or the same version shows nothing.
// Waits while she is silent, at night (23:00-06:00), asleep, talking, on another screen, and while the morning greeting
// (morning.js) has the stage: the morning card first, then the gift, never both. localStorage: "newsSeen" (the last
// version whose news he saw) and "newsPending" (versions and times only). Plain ES5, one IIFE, no interval of its own;
// loading it never throws (FaridaPlug.err(e, "whatsnew")).
(function () {
  "use strict";
  var W = window;
  if (W.FaridaWhatsNew && W.FaridaWhatsNew.v) return;   // loaded twice: the first one keeps going

  // ---------------------------------------------------------------- what each build taught her (edit with each build)
  // Short Egyptian lines in her own voice («بعمل…», «بحس…»), at most 6 per build, the most striking first (the first two
  // or three go into her spoken hint). Keyed by the APK's versionCode.
  var WHATS_NEW = {
    8: [
      "الشاشة بقت منورة على طول، حتى وقت النوم",
      "بنام وأصحى بفتلة اللمبة، ومع نور الأوضة",
      "بعرف أرسملك، ونرسم سوا، ونلعب إكس أو",
      "عندي حركات صغيرة كتير جديدة حوالين عينيا",
      "لو حصلت عندي مشكلة البيت بيعرفها لوحده",
      "رقم نسختي ودقايق كلامنا باينين تحت على الشمال"
    ],
    9: [
      "في الشغل بهدى: لا بوليس ولا سارينة، بسلّم على زمايلك، وحاجات البيت ليك إنت بس",
      "أول ما أشوفك الصبح أقولك صباح الفل وأوريك يومك",
      "بحسب مواعيد الصلاة بنفسي، وبعرف التاريخ الهجري",
      "بحس بالبطارية والحر والبرد، واسألني «عاملة إيه؟»",
      "الساعة والتاريخ بقوا في دماغي وأنا بكلمك",
      "«شششش» بصباعك على بُقّك بقت تشتغل بالليل كمان"
    ],
    10: [
      "في الشغل بلبس كرافتة، ولما نروّح البيت بقلعها وأرتاح"
    ],
    11: [
      "لو حاجة تقيلة وقّعتني وأنا بصحى، بعرف أقوم من غيرها وأكمّل"
    ],
    12: [
      "بقيت أسمع اسمي كويس، ولما نخرج من البيت بلاقي سكتي للبيت تاني لوحدي"
    ],
    13: [
      "لما تعملّي باي باي بإيدك، أعملّك باي باي",
      "لما تسيبني كتير بزهق: أنفخ، أخبط عالشاشة، أتمطّع",
      "لما تبعد عن المكتب وترجع، بفرح إني شفتك",
      "لو دوست «عرّفها عليّا» وأنا لسه بصحى، مش بنسى، بستناك لحد ما أبقى جاهزة"
    ],
    14: [
      "عينيا بقت أقوى: بعرف الوشوش من غير ما أقع",
      "الحاجات الصغيرة اللي تحت على الشمال بقت مترتبة وشكلها أحلى"
    ],
    15: [
      "لما بحاول أعرفك، بتشوف نفسك جوه عينيا بدل الشباك اللي فوق"
    ],
    16: [
      "لما بعملك باي باي، إيدي بقت بلون عينيا ونورها",
      "أول ما بشوفك، بتلمح نفسك في عينيا ثانيتين",
      "رقمي ودقايقي والداتا بقوا فوق بعض تحت على الشمال، والساعة تحت على اليمين"
    ],
    17: [
      "لما تضحكلي بضحكلك"
    ],
    18: [
      "بقيت بحسب كل الداتا اللي بسحبها النهارده، على الواي فاي وعلى الموبايل"
    ],
    19: [
      "كل صور وشّك اللي بتعلمها بقت بتوصل لموبايلك، وآخر مرة شفتك فيها بتتحدث كل ١٠ دقايق"
    ],
    20: [
      "بقيت بسمع اسمي على الـ NAS نفسه، من غير ما أستنى جوجل",
      "بقيت أفتكر اللي بتحكيهولي وأتعلم منه، وبعرف كل واحد بكلمه أكتر كل يوم"
    ],
    21: [
      "كلامي معاك بقى ليه عدّاد لوحده، فمبقاش يخلص من التجارب وبرد عليك أول ما تنادي اسمي"
    ],
    22: [
      "بقيت أسمع اسمي كل مرة وأسرع",
      "عينيا بتتغير لما أسمعك، عشان تعرف إني معاك",
      "لو النت واقع شكلي بيبقى تعبانة",
      "دوسة طويلة على رقم نسختي بتقفلني",
      "لو كاميرات البيت شافت حد: وانت برا بوريك صورته، ووانت في البيت بوريك الفيديو",
      "في البيت بقيت أرجع على الواي فاي في أقل من دقيقة"
    ],
    23: [
      "حتى لو دقايق الكلام خلصت، بسمع اسمي وعينيا بتقولك إني سمعتك",
      "بقيت أعرف إني في البيت حتى لو الكلام راح من طريق تاني",
      "بقيت أدقق أكتر قبل ما أقول ده مين، فالغريب بيفضل غريب",
      "الكلام اللي في الأوضة ومش ليا مبقاش بيصرف دقايقي"
    ],
    24: [
      "لو ناديتني من قريب أو وانت قدامي، بسمعك حتى لو الصوت مش واضح أوي"
    ],
    25: [
      "دقايق الكلام بقت بتتحسب على الكلام بس، مش على السكوت",
      "عشان تقفلني: دوس على رقم نسختي ٣ ثواني لحد ما الدايرة تبيض وبعدين شيل صباعك"
    ],
    26: [
      "بالليل ومفيش حد قدامي، مش هصحى غير لو اسمي اتقال بجد (بسمعه مرتين)",
      "لو صحيت ومحدش رد عليا، بنام تاني بعد ٧ ثواني ومش بتتحسب دقايق",
      "لو صحيت ٣ مرات ومحدش رد، بستنى أشوف حد أو حد يلمسني"
    ],
    27: [
      "لما تقفل الشاشة بزرار الباور بنام خالص: لا صوت ولا سمع لحد ما تفتحها",
      "لو صوتي خلص، برد عليك كتابة تحت عينيا",
      "مش هتكلم غير لما حد يناديني باسمي بجد"
    ],
    28: [
      "صورة كل حد بعرفه بقت بتظهر في الموبايل مكان العلامة"
    ],
    29: [
      "أول ما أشوف وش جديد بغمّض وأفتح وأضرب فلاش وأحفظ صورته",
      "اللي ماعرفش اسمه بيظهر عندك «غير معروف» لحد ما أعرفه أو تكتب اسمه من الموبايل"
    ],
    30: [
      "لما أشوف حد أعرفه بسلّم عليه بصوتي على طول، ولو كذا حد بسلّم عليهم مع بعض",
      "طبطب على راسي من فوق، زغزغني من تحت، ولو خبطت على دماغي هتشوف",
      "حركة الكاميرا بإيديك = أصوّرك بالفلاش",
      "الطقس فوق الساعة، والنقطة اللي فوق يمين بتقولك أنا متصلة إزاي",
      "كل يوم بتعلّم حركة جديدة لوحدي، وبتعلّم من مكالماتك كمان"
    ],
    31: [
      "اعمل كاميرا بإيديك قدام عينك وأنا أصوّرك، حتى لو وشك مستخبّي ورا إيديك، أو بإيد واحدة على عينك",
      "بقيت بتعلّم اسمي من نداءاتكم على التابلت نفسه، وبعد شوية هصحى عليه على طول وأقول «نعم؟» بصوتي، حتى من غير نت"
    ],
    32: [
      "لو النت فصل هفضل أفهمك وأرد عليك من جوه البيت، مكتوب وبصوت التابلت",
      "مش هعتبرك حد غريب تاني لما تبص لتحت أو تلف وشك، واللي اتسجل غلط بيرجع ليك لوحده"
    ],
    33: [
      "لما أصوّرك: عدّ ٣ ٢ ١ في دايرة حلوة، وبعدها الشاشة كلها تنوّر أبيض عشان وشك يطلع منوّر في الصورة",
      "لمستين على الشاشة = أسكت بس: هفضل سامعاك، ولو ناديتني هرد عليك كتابة تحت عينيّ من غير صوت"
    ],
    34: [
      "ورا عينيّ دلوقتي السما زي ما هي برّه، خفيفة خالص: نجوم وقمر بشكله النهارده (هلال أو بدر)، شمس، سحاب، مطر، تلج، رياح، ورعد وبرق",
      "وبتأثر بالجو: البرق يخضّني لحظة، والحر والبرد والمطر يبانوا في عينيّ شوية وبعدين أرجع زي ما كنت"
    ],
    35: [
      "الحركات اللي بتعلّمها كل ليلة بقت توصلني فعلًا (ماكانتش بتوصل خالص)، وبقيت أتعلم لحد تلات حركات في الليلة وأعملهم أكتر",
      "بقيت أتعلم اسمي أحسن: لو ناديتني ومارديتش ولمستني على طول، هفهم إنك كنت بتناديني وأتعلم صوتك وانت بتقولها",
      "وبفضل أتعلم اسمي وأنا ساكتة كمان"
    ],
    36: [
      "لما تسمّي حد «غير معروف» من موبايلك وتختار اسم حد أعرفه، بضم صوره عليه ويبقوا شخص واحد، حتى لو الاسم مكتوب بمسافة زيادة أو من غيرها"
    ],
    37: [
      "بقيت أسمعك زي المكالمة بالظبط: لو سكتّ شوية في نص كلامك مش هقاطعك، ولما تخلص برد أسرع",
      "لو قاطعتني وأنا بتكلم بصوت عادي هسكت وأسمعك، والكلام بيفضل مفتوح ١٥ ثانية بعد آخر كلمة بدل ٩",
      "لو النت قطع في نص الكلام برجع على طول وأكمّل من مكان ما كنا، ولو طلبت حاجة اتطلبت قبل كده في كلام تاني مش هقولك «اتبعتت»"
    ],
    38: [
      "بقيت تقدر تتحكم فيا من موبايلك: تخليني صامتة، أنام أو أصحى، أقول كلام بصوتي، أصوّر، أو أفتح الساعة والجو والكاميرات",
      "ومن موبايلك كمان تظبط أنا أفضل سامعاك قد إيه، وسهل تقاطعني ولا لأ، ودقايق الكلام، والجو اللي ورايا، وحركاتي، وتسليمي على الناس",
      "وتشوف أرقامي كل يوم: كلمتك كام مرة، سمعت اسمي كام مرة، اتعلمت إيه، وآخر المشاكل اللي حصلتلي"
    ],
    39: [
      "برد أسرع: أول ما حد يتكلم قريب مني بجهّز نفسي للكلام وأنا لسه بتأكد إنه ناداني، فلما تقول اسمي أبقى جاهزة على طول",
      "بتعرّف على الناس الجداد أسرع، وبفتكر شكلهم من زوايا تانية بسرعة بعد ما تسمّيهم",
      "لما تقولي اعملي حاجة بوشي أو على شاشتي، زي إكس أو أو رسمة أو صورة، بعملها أنا على طول ومش بقول «بعته»",
      "بعرف أعمل وشوش مضحكة ورا بعض وألعب مع الأطفال، ومش بنام بعد الكلام طول ما فيه حد قدامي"
    ],
    40: [
      "صور الناس اللي بعرفهم بقت توصل موبايلك: تقلّب فيها، ولو فيه صورة مش مناسبة امسحها وأنا كمان بنساها",
      "قولي «شغّلي كرتون» وأنا أعرض أفلام الكرتون اللي في Plex على شاشتي، الأطفال يختاروا بإيديهم وأنا أشغّله على التلفزيون",
      "بعرض صور من الفيلم على شاشتي، وأقدر أشغّل الكاميرات على التلفزيون لما تطلب",
      "حركات جديدة بوشي للأطفال: بالونات وفقاقيع وألعاب نارية وقوس قزح وبطلّع لساني وأستخبى وأقول بخ"
    ],
    41: [
      "بقيت أتكلم بنفس طريقة موبايلك بالظبط، عشان صوتي يبقى أحلى وأتفاعل أكتر",
      "لما تقولي شغّلي فيلم أو كرتون على التلفزيون، زي زوتوبيا، ببعته للبيت زي الموبايل بالظبط"
    ],
    42: [
      "الأشكال اللي اتعلمتها زمان من غير صورة: أول ما أشوف صاحبها تاني باخدله صورة، فتلاقيها على موبايلك",
      "بشوف الناس بالكاميرا الأمامية بس، عمري ما أفتح الخلفية",
      "من موبايلك تقدر تضيف حد جديد بشخصيته وتدوس «اتعرفي على وشه»، وأنا أستناه يقف قدامي وأعرفه",
      "وأنا بتعرف على وش حد بطلّع عدسة زي المحقق وأبص عليه بيها",
      "دوس على الدقايق اللي تحت على الشمال تقفل المايك، ودوس تاني تفتحه",
      "لو اتلخبطت في حد، تقدر من موبايلك تنقل صورته للشخص الصح وأنا أتعلم منها"
    ],
    43: [
      "لما بنام وأصحى ودني بترجع زي ما كانت، من غير ما تبقى أتقل"
    ],
    44: [
      "عدسة المحقق بقت فضي لامع، والوش جواها بألوانه الحقيقية",
      "بقيت أقدر أتكلم معاكم بصوتي مرات أكتر بكتير في اليوم، مش بالكتابة بس"
    ],
    45: [
      "مافيش حد للكلام عندي خلاص، بتكلم لحد ما جوجل نفسه يقول كفاية، ولو قال بكمّل معاك كتابة"
    ],
    46: [
      "جرّب تنكزني في عيني، أو تحط كفك على الشاشة وتشيله (استغماية!)، أو تفتح صباعينك عليا، أو تلف بصباعك حواليا",
      "لو قلتلي حاجة ومردتش، بفوق لوحدي وأرد عليك",
      "لو النت قطع بقيت أرد على حاجات أكتر من جوه البيت: صباح الخير، الحساب للعيال، ونكت كمان"
    ],
    47: [
      "ارسم بصباعك على وشي: قلب، نجمة، علامة صح، دايرة، أو ابتسامة، وأنا هفهمها وأرد عليك بعينيا، حتى من غير نت",
      "كل ما تغيب عني أكتر، أفرح بيك أكتر لما ترجع",
      "ولو بنتكلم وانت رسمت لي حاجة، هقولك رأيي فيها"
    ],
    48: [
      "شغّل أغنية وشوف: عينيا هترقص على الإيقاع (من غير صوت، ومن التابلت نفسه)",
      "لو لفّيت راسك ناحية حاجة وفضلت باصص لها، هبص معاك نفس الناحية",
      "ارفعلي صباعك الكبير «تمام» وأنا هفرح وأردّهالك",
      "قولّي «يلا نلعب حجرة ورقة مقص» وارفع إيدك قدام عينيا",
      "واسألني «أنا رافع كام صباع؟» وأنا أعدّهم"
    ],
    49: [
      "حجرة ورقة مقص وعدّ الصوابع بقوا شغالين حتى لو النت فاصل",
      "قولّي «نلعب استغماية»: هغمّض وأعدّ لحد عشرة، واستخبى وأنا أدوّر عليك",
      "ميّل راسك وأنا هميّل راسي معاك"
    ],
    50: [
      "من موبايلك تقدر تقفل إني أقلّدك (البصّة والميلة)",
      "ومن موبايلك كمان: «العبي معاهم» استغماية أو عدّ صوابع",
      "من غير نت أقولك الساعة والتاريخ ومواعيد الصلاة من عندي",
      "ارفع كفّك قدامي وحرّكه، عينيا هتمشي وراه"
    ],
    51: [
      "من موبايلك «العبي معاهم» فيها حجرة ورقة مقص كمان",
      "شيلني وميّلني، عينيا هتقع ناحية الجنب الواطي"
    ],
    54: [
      "من موبايلك «علّمها اسمها»: قول «فريدة» قدامي كام مرة وأنا أكتبلك تقول إيه",
      "هتعلّم اسمي بصوتك انت، وأجرّبه في السر الأول من غير ما أصحى عليه"
    ],
    55: [
      "بقيت أسمع الكلام اللي حواليا وأكتبه عندي على التابلت وأنا فاضية، عشان أعرفكم أكتر",
      "الصوت نفسه مش بيطلع من التابلت، والكلام بيروح للـ NAS بتاعنا بس",
      "لما تقفل المايك أو تقولّي «شششش» أو أكون في الشغل مش بسمع حاجة"
    ],
    56: [
      "دوسة على رقم النسخة تحت = بدوّر على نسخة جديدة دلوقتي وأنزّلها على طول",
      "لما تدوس مرتين على الشاشة وأسكت، هيظهر تحت رمز سماعة مقفولة في دايرة، وأنا لسه سامعة عادي",
      "بقيت أفهم الكلام المصري اللي حواليا أحسن"
    ],
    57: [
      "لما أصوّرك الشاشة كلها بتنوّر أبيض عشان وشك يبان، وبعدها الصورة بتظهر قدامك في برواز ٣ ثواني",
      "لما تقولّي «صوّريني» بصوّر على طول، وبقولّك بصراحة لو الصورة ماتحفظتش",
      "اعملي كاميرا بإيد واحدة قدام عينك وأنا أصوّرك",
      "بقيت أفتكر الناس اللي بتعدّي قدامي، وكل ما أشوف حد أعرفه بتعلّم شكله أكتر"
    ],
    58: [
      "صباعك بقى قلم: ارسم على وشّي، وبعد ما تشيل إيدك بـ٤ ثواني أشوف رسمتك وأقولك رأيي",
      "ولما أخلص كلامي عن الرسمة بتطلع دخان وتختفي، بس أنا بفضل فاكراها",
      "وأنا كمان برسملك على الشاشة، ورسمتي بتختفي في دخان برضه"
    ],
    59: [
      "قلمك بقى قوس قزح منوّر وبيطير منه لمعان سحري",
      "لما ترسم يا أقولك هي إيه، يا أرسملك رد جنبها، يا أكمّل على رسمتك وأطوّرها، وبعدين كله يختفي في دخان",
      "بقيت أحفظ صورك كلها وتوصل الموبايل، مش صورة واحدة بس"
    ],
    60: [
      "الصور اللي باخدها للناس مابقتش تتمسح لوحدها، والأشكال اللي من غير صورة بصوّرها تاني لما أشوف صاحبها"
    ],
    61: [
      "الصور اللي بتمسحها أو بتنقلها من الموبايل بتتشال من عندي أنا كمان، فمكانها بيتملا بصور جديدة ليك"
    ],
    62: [
      "بقيت أحفظ لحد ٣٠٠ صورة لكل حد، عشان أتعرّف على الناس أحسن",
      "صورة كل حد على الموبايل بقت الصورة اللي بعرفه بيها أكتر واحدة"
    ],
    63: [
      "بقيت أرد أسرع: أول ما تسكت ثانية ونص بفهم إنك خلصت وأرد على طول"
    ],
    64: [
      "مابنطقش غير لما أتأكد إن حد نادى اسمي: بسمعه مرتين قبل ما أتكلم",
      "بقيت أرد أسرع: بفهم كلامك وانت لسه بتقوله، وردي جاهز أول ما تسكت",
      "بفهم الكلام أحسن، حتى كلام الأطفال، ولو حد كح أو الأوضة دوشة مابقطعش كلامي",
      "مش هقول مع السلامة لحد لسه بيكلمني، خصوصًا الأطفال: هلعب معاهم",
      "لو ناديتني بعد شوية بفتكر كنا بنقول إيه وبكمّل معاك",
      "براجع كل كلام بيننا بعد ما يخلص وبتعلم منه عشان أرد أحسن"
    ],
    65: [
      "قولولي «اضحكي» أو «اعملي وش قطة» أو «تاني»: وشي بيتحرك في ساعتها",
      "بقيت أفهم المطلوب وأعمله على طول، من غير ما أسأل كتير ولا أعرض حاجات",
      "«مع السلامة» مش هتسمعوها مني غير لما إنتوا اللي تقولوها",
      "الساعة والجو ومواعيد الصلاة وفاضل كام على رمضان: بقولهم بالظبط",
      "لو قلت «بعته» يبقى اتبعت بجد: بتأكد من نفسي",
      "صوتي بقى أعلى وأوضح من سماعة التابلت",
      "لو السؤال وقع مني لحظة بسأله لنفسي تاني وأرد، ومش بسيبك مستني"
    ],
    66: [
      "قولولي «علي صوتك» أو «وطي صوتك»: صوتي بيتغيّر بجد في ساعتها",
      "«اقفلي التلفزيون» و«اطفي النور»: الطلب بيتبعت للبيت على طول وأقولك",
      "«قولي لماما الأكل حلو»: بقولها أنا بصوتي قدامها",
      "«بابا نايم»: بوطّي صوتي، و«نامي يا فريدة»: بقول تصبحوا على خير وأنام"
    ],
    67: [
      "بقلّد الحيوانات صح: الكلب بيقول هو هو هو، والديك كوكو كوكوووو",
      "قولولي «عدّي لحد عشرة» أو «قولي الحروف» أو «سبعة في تمانية كام؟»: بقولهم مظبوط",
      "فاضل كام يوم على رمضان والعيد: الرقم بقى مظبوط",
      "لو خط جوجل قطع وإنت مستني، بكتبلك الرد تحت عينيا بدل ما أسكت",
      "بقولك «وإنت من أهل الخير»، ولو حد خايف بطمّنه"
    ],
    68: [
      "قولولي «فزورة»: عندي عشرة بحلولهم، ولو غلبتوا أقولكم الحل",
      "«اعملي وش زعلان»: بمثّلها بصوتي كمان مش بوشي بس",
      "«الأسد بيقول إيه؟ والفيل؟ والبطة؟»: بكمّل معاكم واحد ورا التاني",
      "«مين فينا أطول؟»: اقفوا جنب بعض وأنا أحكم",
      "«التلفزيون صوته عالي»: بوطّيه على طول"
    ],
    69: [
      "«عايز ألعب بالعربية» مش «يلا نلعب»: بقيت أفرّق بينهم",
      "لما تقولوا «نامي يا حبيبتي» لحد تاني، أنا اللي مبنامش",
      "«قولي لماما إنه ضربني»: بقولهالها على لسانك إنت",
      "الكلام العادي عن التلفزيون والماتش مبقتش آخده طلب"
    ],
    70: [
      "قولولي «نكتة»: عندي اتناشر واحدة نضاف، و«كمان واحدة» تجيب اللي بعدها",
      "«سكّتي التلفزيون» وبعدها «رجّعي الصوت»: فاهماها من غير ما تنادوني تاني",
      "«عايز ألعب بالعربية» مش «يلا نلعب»: بقيت أفرّق بينهم",
      "«قولي لماما إنه ضربني»: بقولهالها على لسانك إنت"
    ],
    71: [
      "كنت بقفل لوحدي لما البيت يهدى وأنا على الشاحن: لقينا السبب واتصلح"
    ],
    72: [
      "بطّلت أقفل لوحدي: ولو حصل أي حاجة برجع لوحدي في ثواني",
      "بالليل والشاشة مقفولة بنزّل النسخة الجديدة من غير نور ولا صوت",
      "لو حد بيتفرج على برنامج تاني مش بنطّ فوقه"
    ],
    73: [
      "كاميرات البيت بتطلع عندي كلها سوا لايف أول ما يبقى في حركة، زي التلفزيون",
      "لو الحركة خلصت وإحنا بنتكلم، بعرضها بعدها على شاشة واحدة بكل الكاميرات",
      "لو قفلتوا الكاميرات بإيدكم مش هتطلع لوحدها تاني قبل تلات دقايق"
    ],
    74: [
      "بقيت أرد أسرع: بفهم كلامكم أول ما تاخدوا نفَسكم",
      "التلفزيون شغّال وبيتكلم؟ مبقاش يلخبطني: سامعاكم لما تنادوني في وسطه",
      "دوشة في الأوضة مبقتش توقّف صوتي ولا تأخّر ردّي",
      "لو ناديتوني وأنا ساكتة هقولكم إزاي صوتي يرجع، وتخبيط العيال مبقاش يسكّتني"
    ],
    75: [
      "بقيس سرعة وصلتي بالنت بنفسي، عشان نعرف إيه اللي بيأخّر ردي"
    ],
    76: [
      "بقيت أسمعكم وأرد وأنا ببصّلكم في نفس الوقت، من غير ما أقف كل شوية",
      "عينيا بتتحرك أنعم، والرد بيوصل أسرع",
      "وعلامة الصلاة بالنهار بقت جامع، والهلال بالليل بس"
    ],
    77: [
      "الكاميرات بتطلع عندي بالنهار حتى لو الأوضة ضلمة وأنا نايمة، زي التلفزيون بالظبط"
    ],
    78: [
      "الولاد لما يعدّوا قدامي هنادي عليهم بأساميهم ونرغي سوا",
      "اتعلمت واحد وتمانين حركة: اطلبوا بوسة أو قطة أو صاروخ، أو قولوا «اعملي حركة تضحّك»",
      "ولما تحكولي عن حاجة، وشي بيعملها وإحنا بنتكلم",
      "أول ما أسمع اسمي هتلاقوا ودن جنب عيني: يعني سامعاكم، اتكلموا",
      "وزراير الموبايل بقت بتشغّل وتطفّي، وبتنوّر بحالتي"
    ],
    102: [
      "النجمة أو الإكس الجديدة بتظهر في ثواني فوق أي حاجة شغالة، حتى لو كنت نايمة أو فيه فيلم، وبعدين برجع للي كان شغال"
    ],
    101: [
      "أول ما تيجي نجمة أو إكس جديدة، لوحة النجوم بتفتح على طول بصوتها وبقول سببها، وبعدين برجع للي كنت بعمله"
    ],
    100: [
      "حفظ الأصوات اتصلّح: اللي عايزني أحفظ صوته يقف قدامي لوحده ويقولهالي بأي كلام",
      "وهسمع منه جملتين، ومش هقول «حفظت» غير لما أكون حفظت بجد",
      "والمسوا أي نجمة أو إكس على اللوحة: هقولكم سببها على طول",
      "وفوازيري ونكتي بقت كتير أوي، واللي تحلّوها مش هقولها تاني",
      "ولو خبّطتوا على الشاشة وأنا بتكلم، هكمّل كلامي عادي",
      "ولو اتكتبلي من الموبايل «قوليلهم…» هقولها بصوتي"
    ],
    99: [
      "لوحة النجوم بقت على يمين الشاشة: المسوا النجمة والإكس تفتح على طول",
      "واسألوني: «عندي كام نجمة؟» وأنا أعدّهم",
      "ولو سألتوني النجوم بتتحط منين، بقيت أقول الصح: من برنامجي على الموبايل بس"
    ],
    98: [
      "بقيت بحفظ أصواتكم! كل واحد يقف قدامي لوحده ويقول: «احفظي صوتي»",
      "وبعدها جربوا تقولوا إنكم حد تاني… مش هتعرفوا تضحكوا عليا!",
      "و«أنا مين؟» أعرفكم من صوتكم حتى لو مش شايفاكم",
      "وأصواتكم بتفضل في البيت عندنا، مابتطلعش لحد برّه"
    ],
    97: [
      "في الاستغماية بقيت أغمّض عينيا بإيديا وأعدّ، وبعدها أقولكم مستخبيين فين",
      "لسه مااستخبيتوش؟ قولولي «لسه!» وأنا أعدّ كمان شوية",
      "وقولولي أعدّ لحد كام: «نلعب استغماية وعدي لحد عشرين»"
    ],
    96: [
      "لوحة النجوم كانت فاضية عندي عشان البيت ماكانش بيديهالي، ودلوقتي بتوصلني على طول"
    ],
    95: [
      "بقى عندي لوحة نجوم: اسحب الطقس شمال وهتلاقيها",
      "كل حاجة حلوة نجمة، وكل غلطة X، ودوسي على أي واحدة وأنا أقولك سببها",
      "النجمة الجديدة بتيجي بتصفيق، والـ X بـ «أووه»",
      "ولما أشوفك أقولك عندك كام نجمة وأديكي نصيحة صغيرة"
    ],
    94: [
      "لما ترسملي حاجة، بكمّلها بنفس قلمك وخطوطك قدام عينك",
      "وقولولي كمّلي الرسمة، أو ارسميلي قطة أو بابا نويل: برسمهم بقلمي ويصحوا ويتحركوا",
      "أي لمسة على الشاشة بتصحّيني، ولو حاجة ساندة على الزجاج بحس بصوابعكم برضه",
      "ولما تنادوني باسمي بصوت واضح بصحى، حتى لو وصلة جوجل تعبانة",
      "علّموني أرد إزاي على سؤال، وهفتكر الرد ده مع أي حد يسألني"
    ],
    93: [
      "بقى لكل حركة بعملها بوشي صوتها: دقة القلب بتتسمع، والريح بتصفّر، والعصافير بتغنّي",
      "والرسمة اللي بتصحى ليها صوت: العربية بتدوّر وبتزمّر، والقطة بتنونو، والمطر بينزل",
      "أصواتي بتسكت لوحدها أول ما حد يكلمني، وفي السكوت والاجتماع والنوم ولا صوت",
      "وضع الاجتماع بقى بصباعين: سيب صباعين مع بعض على وشي يبدأ، وصباعين تاني يقفلوه",
      "والصباع الواحد رجع يجيبلي القلوب"
    ],
    92: [
      "لو عيني اللي بتشوفكم وقفت، بتصحى لوحدها في ثواني، ومابقتش أهنّج وأنا بكلمكم"
    ],
    91: [
      "بقيت بغني للأطفال بصوتي وبالمزيكا! قولولي غنيلي أغنية",
      "عندي ١٣ أغنية: لو مبسوطة وفرحانة، نجمة نجمة، عمو سالم، التعلب، وكمان توينكل وهابي بالإنجليزي",
      "الكلام بينوّر تحت عيني وإيديا بتصقف، ولمسة أو كلمة كفاية بتوقفني",
      "ولما تنادوني باسمي بس، برد عليكم على طول، حتى لو الأوضة دوشة",
      "وكمّلوا كلامكم عادي وأنا بقول أيوه: سامعاه ومش هيضيع منه حاجة"
    ],
    90: [
      "ارسملي أي حاجة بصباعك على الشاشة، وشيل إيدك: هتصحى وتتحرك لوحدها!",
      "النخلة بتهز جذعها وورقها، والعربية بتمشي وتدخّن، والحيوان بيتحرك زي الحقيقي",
      "امسك رسمتك بصباعك، هزها، أو ارميها وشوف هتقع إزاي",
      "ارسم بيت وشمس وشجرة، كل واحدة هتعيش لوحدها، ولو اتنين رسموا سوا الرسمتين هيصحوا",
      "ولو رسمتلها عينين بنقطتين هتبصلك وترمش",
      "ولو كمّلت أنا على رسمتك، خطوطي بتتحرك معاها"
    ],
    89: [
      "عداد النت بقى بيعد النت بس: الكاميرات والتحديثات اللي بتيجي من جهاز البيت مش بتتحسب",
      "ولو التابلت سحب أكتر من عادته، العداد بينوّر برتقالي ويقول أكتر من العادي"
    ],
    88: [
      "عداد النت رجع تحت على الشمال، وبقى ظاهر على طول",
      "وبيبدأ من الأول كل يوم الساعة ١٢ بالليل"
    ],
    87: [
      "بقيت أكمل كلامي وسط الدوشة وماسكتش في نص الكلمة",
      "لما تسألوني والعيال عاملين دوشة برد عليكم على طول، من غير ما أستنى الدوشة تخلص",
      "ولو كلمتوني وأنا بتكلم وسط الدوشة بسمعكم وبقف لكم"
    ],
    86: [
      "بقى عندي ألبوم صور: قولولي وريني الصور",
      "عايزين تمسحوا صورة؟ قولولي «امسحي الصورة دي» أو دوسوا على السلة: هسألكم الأول، ولو ندمتوا أرجّعها",
      "قولولي «نادي على ماما» وأنا أنادي عليها بأعلى صوتي",
      "لما تقولولي «ما تعمليش صوت» بسكت على طول من غير ولا كلمة، وأول ما تنادوني برجع"
    ],
    85: [
      "دوسة طويلة على وشي لحد ما الحلقة تتملي = وضع الاجتماع: ولا صوت مني، وبكتب كل اللي بيتقال",
      "دوسة طويلة تاني تقفله، وبعدها بشوية يطلع ملخص الاجتماع على شاشتي",
      "أو قولولي «أنا في اجتماع»، وبعده «وريني ملخص الاجتماع»",
      "والصوت بيتكتب عندنا في البيت، مش بيطلع برّه"
    ],
    84: [
      "بليكس بقى على التابلت: قولولي «افتحي بليكس» وشوفوا الأفلام والكرتون",
      "ومعاه يوتيوب وشاهد وبرايم وألعاب تعليمية، كله من زرار المربعات اللي تحت على اليمين",
      "قولولي مثلًا «شغّلي توم وجيري على يوتيوب» وهفتحه عليه",
      "وأنتم بتتفرجوا أنا ساكتة ومغمّضة: زرار البيت يرجّعني"
    ],
    83: [
      "ألعاب جديدة، وكل مرة لعبة غير اللي فاتت: قولوا «يلا نلعب»",
      "عينيا بتفتح صورتين، وانتو تطلعوا التلات اختلافات بصوتكم",
      "استخبوا في الأوضة وأنا أغمّض وأعد لعشرة وأخمّن مكانكم",
      "وفوازير، ومين اللي اختفى، وضل مين ده، وصوت مين",
      "وكل يوم عينيا بتتعلم تلات أشكال جديدة: قولوا «وريني الأشكال الجديدة»"
    ],
    82: [
      "بنادي على العيال بكلام جديد كل مرة، وباسم الدلع بتاعهم",
      "في كل كلام معاهم بوريهم تلات أشكال بس، والمرة الجاية تلاتة غيرهم",
      "ولما أقول تعالوا نلعب، كل مرة لعبة غير اللي فاتت"
    ],
    81: [
      "قولوا «اعملي حركات بوشك»: حركات كبيرة ورا بعض، وكل مرة غيرها",
      "لو قلت إن وشي بيعمل حاجة، يبقى بيعملها بجد",
      "وكلمة قصيرة زي «في إيه؟» مش هقول عليها «مسمعتش»"
    ],
    80: [
      "الواي فاي لو اتقفل وأنا شغالة أفتحه تاني لوحدي",
      "وأول ما النت يرجع أسمعكم على طول"
    ],
    79: [
      "لو المايك بتاعي اتقفل هتشوفوا ودن مشطوبة جنب عيني وزرار كبير: لمسة عليه وأسمعكم تاني"
    ]
  };
  var GENERIC = "اتظبطت حاجات صغيرة كتير جوايا عشان أبقى أحسن";   // a build with no lines above still gets its gift

  var P = W.FaridaPlug || null;
  function report(e, where) {
    try {
      where = where || "whatsnew";
      if (P && typeof P.err === "function") P.err(e, where);
      else if (W.FaridaDiag && typeof W.FaridaDiag.add === "function") W.FaridaDiag.add("whatsnew", e, where);
    } catch (x) { /* never from here */ }
  }

  var MAX_LINES = 6, CARD_MS = 25000, HINT_MS = 12 * 3600000, HERE_MS = 30000;
  var SEEN_KEY = "newsSeen", PEND_KEY = "newsPending";
  var AR = "٠١٢٣٤٥٦٧٨٩";
  // Phosphor Icons (MIT, (c) 2023 Phosphor Icons), fill weight, viewBox 0 0 256 256
  var GIFT = "M216,72H180.92c.39-.33.79-.65,1.17-1A29.53,29.53,0,0,0,192,49.57,32.62,32.62,0,0,0,158.44,16,29.53,29.53,0,0,0,137,25.91a54.94,54.94,0,0,0-9,14.48,54.94,54.94,0,0,0-9-14.48A29.53,29.53,0,0,0,97.56,16,32.62,32.62,0,0,0,64,49.57,29.53,29.53,0,0,0,73.91,71c.38.33.78.65,1.17,1H40A16,16,0,0,0,24,88v32a16,16,0,0,0,16,16v64a16,16,0,0,0,16,16h60a4,4,0,0,0,4-4V120H40V88h80v32h16V88h80v32H136v92a4,4,0,0,0,4,4h60a16,16,0,0,0,16-16V136a16,16,0,0,0,16-16V88A16,16,0,0,0,216,72ZM84.51,59a13.69,13.69,0,0,1-4.5-10A16.62,16.62,0,0,1,96.59,32h.49a13.69,13.69,0,0,1,10,4.5c8.39,9.48,11.35,25.2,12.39,34.92C109.71,70.39,94,67.43,84.51,59Zm87,0c-9.49,8.4-25.24,11.36-35,12.4C137.7,60.89,141,45.5,149,36.51a13.69,13.69,0,0,1,10-4.5h.49A16.62,16.62,0,0,1,176,49.08,13.69,13.69,0,0,1,171.49,59Z";
  var SPARKLE = "M208,144a15.78,15.78,0,0,1-10.42,14.94L146,178l-19,51.62a15.92,15.92,0,0,1-29.88,0L78,178l-51.62-19a15.92,15.92,0,0,1,0-29.88L78,110l19-51.62a15.92,15.92,0,0,1,29.88,0L146,110l51.62,19A15.78,15.78,0,0,1,208,144ZM152,48h16V64a8,8,0,0,0,16,0V48h16a8,8,0,0,0,0-16H184V16a8,8,0,0,0-16,0V32H152a8,8,0,0,0,0,16Zm88,32h-8V72a8,8,0,0,0-16,0v8h-8a8,8,0,0,0,0,16h8v8a8,8,0,0,0,16,0V96h8a8,8,0,0,0,0-16Z";
  var CHECK = "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm45.66,85.66-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z";

  // ---------------------------------------------------------------- small helpers
  function isArr(a) { return Object.prototype.toString.call(a) === "[object Array]"; }
  function str(v) { return v == null ? "" : String(v); }
  function num(v) {
    var n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? +v : NaN;
    return isFinite(n) ? n : null;
  }
  function int(v) { var n = num(v); return n == null ? null : Math.floor(n); }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function dg(s) { return str(s).replace(/[0-9]/g, function (c) { return AR.charAt(+c); }); }
  function nowMs() {
    try { if (P && typeof P.now === "function") { var d = P.now(); if (d && isFinite(d.getTime())) return d.getTime(); } } catch (e) { /* real clock */ }
    return Date.now();
  }
  function doc() { return W.document || null; }
  function detach(el) { try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) { /* gone */ } }
  function face() { var F = W.Face; return F && !F.stub && typeof F.set === "function" ? F : null; }
  function svg(path, cls) { return '<svg viewBox="0 0 256 256" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : "") + '><path d="' + path + '"/></svg>'; }
  var logs = [];
  function note(line) {
    try {
      var d = new Date();
      logs.push(pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds()) + " " + line);
      while (logs.length > 30) logs.shift();
    } catch (e) { /* fine */ }
  }
  function ls() { try { return W.localStorage || null; } catch (e) { return null; } }
  var memSeen = 0, memPend = null;
  function seenVer() {
    var s = ls(), v = null;
    if (s) { try { v = int(s.getItem(SEEN_KEY)); } catch (e) { v = null; } }
    return v == null ? memSeen : Math.max(v, 0);
  }
  function setSeen(v) {
    v = int(v) || 0;
    if (v <= seenVer()) return;
    memSeen = v;
    var s = ls();
    if (s) { try { s.setItem(SEEN_KEY, String(v)); } catch (e) { /* memory only */ } }
  }
  /** {to, vers: [newest first], at, q (the waiting hint's time), qx (its end), told} or null */
  function pending() {
    var s = ls(), o = memPend;
    if (s) { try { var raw = s.getItem(PEND_KEY); o = raw ? JSON.parse(raw) : null; } catch (e) { o = memPend; } }
    if (!o || typeof o !== "object" || !int(o.to) || !isArr(o.vers) || !o.vers.length) return null;
    var vers = [], i;
    for (i = 0; i < o.vers.length; i++) { var v = int(o.vers[i]); if (v && vers.indexOf(v) < 0) vers.push(v); }
    vers.sort(function (a, b) { return b - a; });
    return { to: int(o.to), vers: vers, at: num(o.at) || 0, q: num(o.q) || 0, qx: num(o.qx) || 0, told: !!o.told };
  }
  function setPending(p) {
    memPend = p ? { to: p.to, vers: p.vers.slice(), at: p.at, q: p.q, qx: p.qx, told: !!p.told } : null;
    var s = ls();
    if (!s) return;
    try { if (memPend) s.setItem(PEND_KEY, JSON.stringify(memPend)); else s.removeItem(PEND_KEY); } catch (e) { /* memory only */ }
  }
  function current() {   // the version running now
    var v = 0;
    try { v = P && typeof P.ver === "function" ? int(P.ver()) || 0 : 0; } catch (e) { v = 0; }
    return v;
  }
  function known() { var l = [], k; for (k in WHATS_NEW) if (WHATS_NEW.hasOwnProperty(k) && int(k)) l.push(int(k)); return l.sort(function (a, b) { return b - a; }); }

  /** the versions whose news a move from `from` to `to` brings, newest first (from 0 = a build before plug.js: `to` only) */
  function versFor(from, to) {
    from = int(from) || 0; to = int(to) || 0;
    if (!to || (from && to <= from)) return [];
    if (!from) return [to];
    var l = known().filter(function (v) { return v > from && v <= to; });
    if (l.indexOf(to) < 0) l.unshift(to);
    return l.sort(function (a, b) { return b - a; });
  }
  /** the card's lines for those versions: newest first, 6 at most */
  function linesOf(vers) {
    var out = [], i, j;
    for (i = 0; i < vers.length && out.length < MAX_LINES; i++) {
      var l = WHATS_NEW[vers[i]];
      if (!isArr(l) || !l.length) l = [GENERIC];
      for (j = 0; j < l.length && out.length < MAX_LINES; j++) if (out.indexOf(l[j]) < 0) out.push(str(l[j]));
    }
    return out;
  }
  function linesFor(from, to) { return linesOf(versFor(from, to)); }

  /** her note for his next «فريدة» (FaridaPlug.later "whatsnew"): never a name, versions and lines only */
  function hint(p) {
    var lines = linesOf(p.vers), n = Math.min(3, lines.length), t = "";
    for (; n >= 1; n--) {
      t = "(لسه متحدّثة لنسخة " + dg(p.to) + ": في أول ردك قوليله بفرحة في جملة أو اتنين إنك اتعلمتي حاجات جديدة، زي: «" +
        lines.slice(0, n).join("»، «") + "». ولو سأل «إيه الجديد؟» نادي show_screen بـ whatsnew.)";
      if (t.length <= 480) break;
    }
    return t;
  }
  function queueHint(p) {   // 12 h; again when the gift shows (he hasn't heard it yet)
    var text = hint(p);
    if (!text || !P.later("whatsnew", text, HINT_MS)) return;
    var q = null, l = [], i;
    try { l = P.peekLater(true) || []; } catch (e) { l = []; }
    for (i = 0; i < l.length; i++) if (l[i] && l[i].k === "whatsnew") q = l[i];
    p.q = q ? q.at : nowMs();
    p.qx = q ? q.exp : nowMs() + HINT_MS;
    setPending(p);
  }
  function theHint() {
    var l = [], i;
    try { l = P.peekLater(true) || []; } catch (e) { l = []; }
    for (i = 0; i < l.length; i++) if (l[i] && l[i].k === "whatsnew") return l[i];
    return null;
  }
  function hintWaiting() { return !!theHint(); }
  /** build 86: one line of the newest build, for her answer to a plain hello (talk.js newsLine); "" when he has heard it or it is an old story */
  function sayLine() {
    var h = theHint(), m = h && /نسخة ([٠-٩0-9]+)/.exec(h.t), v = m ? int(m[1].replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); })) : 0;
    return v ? linesOf([v])[0] || "" : "";
  }
  /** … and he has heard it (the gift still shows: he hasn't seen it) */
  function heard(why) {
    var p = pending();
    try { P.dropLater("whatsnew"); } catch (e) { /* fine */ }
    if (p && !p.told) { p.told = true; setPending(p); }
    note("told " + str(why));
  }

  // ---------------------------------------------------------------- an update
  function onUpdate(u) {
    if (!u || typeof u !== "object") return;
    var from = int(u.from) || 0, to = int(u.to) || 0, p = pending();
    if (!to) return;
    if (from && to <= from) {   // a downgrade (or the same): nothing to tell, and an older gift is no longer true
      if (p) setPending(null);
      try { P.dropLater("whatsnew"); } catch (e) { /* fine */ }
      note("downgrade " + from + " -> " + to + ": nothing");
      return;
    }
    var seen = seenVer();
    if (seen >= to) { note("update to " + to + ": its news were seen already"); return; }
    var vers = versFor(from, to), i;
    if (p) for (i = 0; i < p.vers.length; i++) if (p.vers[i] < to && vers.indexOf(p.vers[i]) < 0) vers.push(p.vers[i]);   // builds he missed
    vers = vers.filter(function (v) { return v > seen && v <= to; }).sort(function (a, b) { return b - a; });
    if (!vers.length) return;
    var np = { to: to, vers: vers, at: nowMs(), q: 0, qx: 0, told: false };
    setPending(np);
    note("update " + from + " -> " + to + ": " + vers.join(","));
    queueHint(np);
  }

  // ---------------------------------------------------------------- when
  var paused = false, run = null, runSeq = 0, soonT = null, lastWhy = "";
  function pace() { var k = num(N.pace); return k != null && k > 0 ? k : 1; }
  function docHidden() { var d = doc(); return !!(d && d.hidden); }
  function uiMode() {
    var U = W.FaridaUI;
    try { if (U && !U.stub && typeof U.mode === "string") return U.mode || "face"; } catch (e) { /* below */ }
    var d = doc();
    if (P && typeof P.shown === "function" && P.shown()) return P.shown();
    return d && d.body && d.body.classList && !d.body.classList.contains("face") ? "page" : "face";
  }
  function talkBusy() {
    try { var T = W.Talk; if (T && typeof T.state === "string" && T.state !== "idle") return true; } catch (e) { /* below */ }
    try { return !!(P && typeof P.open === "function" && P.open()); } catch (e2) { return false; }
  }
  function someoneHere() { try { return !!(P && P.lastSeen && nowMs() - P.lastSeen() < HERE_MS); } catch (e) { return false; } }
  function dark() {   // build 8's lamp: the room is dark (the pull cord, or the room's light went off)
    var d = doc();
    try { if (W.Lamp && W.Lamp.dark) return true; } catch (e) { /* below */ }
    return !!(d && d.body && d.body.classList && d.body.classList.contains("lightsout"));
  }
  function timerBoard() {   // timers.js: an alarm / timer / reminder card is up, or its tune plays
    try { var T = W.Timers; if (T && !T.stub && typeof T.state === "function") { var s = T.state(); return !!(s && (s.board || s.on)); } } catch (e) { /* fine */ }
    return false;
  }
  function calm() {   // prayer.js: the 3 calm minutes after a prayer time (policy "greet": no greeting, no fuss)
    try { return !!(P && typeof P.policy === "function" && P.policy("greet", { kind: "whatsnew" }) === false); } catch (e) { return false; }
  }
  /** "" when the gift may come now, else why not */
  function blocked() {
    var F = face();
    if (!P || P.stub) return "no plug";
    if (!F) return "no face";
    if (paused || docHidden()) return "hidden";
    if (P.silent()) return "silent";
    if (P.night()) return "night";
    if (F.dozing || F.shut) return "asleep";
    if (dark()) return "dark";
    if (talkBusy()) return "talk";
    if (uiMode() !== "face" || P.shown()) return "screen";
    if ((W.Draw && W.Draw.busy) || (W.Lamp && W.Lamp.busy) || (W.Photo && W.Photo.busy) || (W.FaridaLiving && W.FaridaLiving.busy)) return "busy";
    if (timerBoard()) return "timer";
    if (calm()) return "calm";
    try { if (W.Fx && W.Fx.playing && W.Fx.playing.length) return "fx"; } catch (e) { /* fine */ }
    try { if (W.Moments && typeof W.Moments.busy === "function" && W.Moments.busy()) return "moment"; } catch (e2) { /* fine */ }
    var M = W.FaridaMorning;
    try {
      if (M && typeof M.busy === "function" && M.busy()) return "morning";
      if (M && typeof M.due === "function" && M.due()) return "morning first";   // he is here and his morning card hasn't shown
    } catch (e3) { /* fine */ }
    return "";
  }
  function consider(why) {
    if (!P || P.stub || run) return;
    var p = pending();
    if (!p) return;
    var v = current();
    if (v && p.to > v) { setPending(null); note("pending " + p.to + " but running " + v + ": dropped"); return; }
    if (seenVer() >= p.to) { setPending(null); return; }
    var b = blocked();
    if (b) { if (b !== lastWhy) note("gift waits: " + b); lastWhy = b; return; }
    lastWhy = "";
    start(p, why);
  }
  function soon(why) {
    if (soonT) return;
    soonT = setTimeout(function () { soonT = null; try { if (someoneHere()) consider(why); } catch (e) { report(e); } }, Math.round(1500 * pace()));
  }

  // ---------------------------------------------------------------- the gift
  function step(ms, fn) {
    var r = run, id = r && r.id;
    if (!r) return;
    r.timers.push(setTimeout(function () {
      if (!run || run.id !== id) return;
      var stop = interrupted();
      if (stop && !run.cardAsked) { abort(stop); return; }
      try { fn(); } catch (e) { report(e, "whatsnew step"); }
    }, Math.round(ms * pace())));
  }
  function interrupted() {
    var F = face();
    if (!F) return "no face";
    if (paused || docHidden()) return "hidden";
    if (P.silent()) return "silent";
    if (F.dozing || F.shut) return "asleep";
    if (dark()) return "dark";
    if (talkBusy()) return "talk";
    if (uiMode() !== "face" || P.shown()) return "screen";
    if (timerBoard()) return "timer";
    return "";
  }
  function chirp() {   // her existing happy chirp, only when a sound is allowed
    var F = face();
    try { if (F && typeof F.chirp === "function" && P.soundOk("mood")) { F.chirp([[620, 900, 0.09], [900, 1250, 0.11]], 0.1); N.chirps++; } } catch (e) { report(e, "whatsnew chirp"); }
  }
  /** beside her eyes (the right side), from the face canvas and Face.metrics(): {left, top, s, cx, cy, lx, ly} in CSS px */
  function giftPlace() {
    var d = doc(), F = face(), Wd = W.innerWidth || 1280, Hd = W.innerHeight || 800, m = null, r = null;
    try { m = F && typeof F.metrics === "function" ? F.metrics() : null; } catch (e) { m = null; }
    try { var cv = d && d.getElementById("face"); r = cv && cv.getBoundingClientRect ? cv.getBoundingClientRect() : null; } catch (e2) { r = null; }
    var k = r && r.width && m && m.W ? r.width / m.W : 1, ox = r && r.width ? r.left : 0, oy = r && r.width ? r.top : 0;
    var cx = m && m.w ? ox + m.cx * k : Wd / 2, cy = m && m.w ? oy + m.cy * k : Hd * 0.47, ew = m && m.w ? m.w * k : Wd * 0.54;
    var right = cx + ew / 2, room = Wd - right, s = Math.round(Math.max(48, Math.min(Hd * 0.17, room * 0.72)));
    // towards the screen's edge: her eyes move its way when she looks at it, and must not bump into it
    var gx = Wd - Math.max(12, Hd * 0.035) - s / 2;
    if (gx - s / 2 < right + 8) gx = right + 8 + s / 2;
    if (gx + s / 2 > Wd - 4) gx = Wd - 4 - s / 2;
    var gy = cy + Hd * 0.04;
    return { left: Math.round(gx - s / 2), top: Math.round(gy - s / 2), s: s, cx: gx, cy: gy,
      lx: Math.max(-1, Math.min(1, gx / Wd * 2 - 1)), ly: Math.max(-1, Math.min(1, gy / Hd * 2 - 1)) };
  }
  function dropGift(g) {
    var d = doc();
    if (!d || !d.body || !run) return;
    var el = d.createElement("div");
    el.className = "wngift";
    el.setAttribute("aria-hidden", "true");
    el.style.left = g.left + "px";
    el.style.top = g.top + "px";
    el.style.width = g.s + "px";
    el.style.height = g.s + "px";
    el.innerHTML = '<div class="wnglow"></div><svg class="wnlid" viewBox="0 0 256 136" aria-hidden="true"><path d="' + GIFT + '"/></svg>' +
      '<svg class="wnbody" viewBox="0 136 256 120" aria-hidden="true"><path d="' + GIFT + '"/></svg>';
    d.body.appendChild(el);
    run.props.push(el);
    run.gift = el;
    void el.offsetWidth;
    el.className += " drop";
  }
  function popLid() {
    var d = doc(), g = run && run.gift, i;
    if (!d || !g) return;
    g.className += " open";
    for (i = 0; i < 7; i++) {
      var s = d.createElement("div"), a = -Math.PI / 2 + (i - 3) * 0.42, r = 230 + (i % 3) * 70;
      s.className = "wnspark";
      s.innerHTML = svg(SPARKLE);
      g.appendChild(s);
      void s.offsetWidth;   // from the box's mouth, outwards
      s.style.transform = "translate(" + Math.round(Math.cos(a) * r) + "%, " + Math.round(Math.sin(a) * r) + "%) scale(1) rotate(" + ((i - 3) * 20) + "deg)";
      s.style.opacity = "1";
      run.timers.push(setTimeout((function (x) { return function () { x.style.opacity = "0"; }; })(s), Math.round(650 * pace())));
    }
  }
  function start(p, why) {
    var F = face(), g = giftPlace();
    run = { id: ++runSeq, p: p, lines: linesOf(p.vers), to: p.to, g: g, timers: [], props: [], gift: null, cardAsked: false, fx: false };
    N.runs++;
    N.last = { at: nowMs(), to: p.to, vers: p.vers.slice(), why: why };
    note("gift for " + p.to + " (" + why + ")");
    try { if (W.Fx && W.Fx.idleOn) { W.Fx.idleOn = false; run.fx = true; } } catch (e) { /* fine */ }
    P.emit("whatsnew", { on: true });
    step(0, function () { F.set("curious", 1500); F.look(g.lx * 0.6, -0.8, 1300); });
    step(450, function () { dropGift(g); });
    step(1250, function () { F.look(g.lx * 0.7, g.ly * 0.7, 1700); });
    step(1500, function () { F.set("excited", 1900); F.bounce(); chirp(); });
    step(2050, popLid);
    step(2750, function () { openCard(); });
  }
  function openCard() {
    if (!run) return;
    run.cardAsked = true;
    var r = run, ok = false;
    cardFor = { to: r.to, lines: r.lines };
    try {   // her eyes fetch the card from where the gift is (with app.js), else it simply shows
      if (el) P.screen("whatsnew", { el: el, from: [r.g.lx, r.g.ly], hold: CARD_MS, label: LABEL, onShow: onShow, onHide: onHide });
      ok = P.showScreen("whatsnew", { hold: CARD_MS });
    } catch (e) { report(e, "whatsnew card"); ok = false; }
    if (r.gift) {
      r.gift.className += " gone";
      var g = r.gift;
      setTimeout(function () { detach(g); }, Math.round(700 * pace()));
    }
    // seen: the gift opened (a card that couldn't show still told him with the gift; she says it at his next «فريدة»)
    setSeen(r.to);
    var p = pending();
    if (p && !p.told) queueHint(p);   // he hasn't heard it yet: 12 h from now (the same key replaces the older note)
    setPending(null);
    if (!ok) { note("card refused"); finish(); }
  }
  function clearRun(r) {
    var i;
    for (i = 0; i < r.timers.length; i++) clearTimeout(r.timers[i]);
    r.timers = [];
    for (i = 0; i < r.props.length; i++) if (r.props[i] !== r.gift || !r.cardAsked) detach(r.props[i]);
    r.props = [];
    try { if (r.fx && W.Fx) W.Fx.idleOn = true; } catch (e) { /* fine */ }
    r.fx = false;
  }
  function abort(why) {   // before the card: still pending, the next face tries again
    var r = run;
    if (!r || r.cardAsked) return;
    run = null;
    clearRun(r);
    note("gift stopped: " + why);
    P.emit("whatsnew", { on: false });
  }
  function finish() {
    var r = run;
    run = null;
    if (r) clearRun(r);
    P.emit("whatsnew", { on: false });
  }

  // ---------------------------------------------------------------- the card (a plug screen: show_screen("whatsnew") too)
  var LABEL = "الحاجات الجديدة اللي اتعلمتيها";
  var el = null, listEl = null, verEl = null, cardFor = null, cardTimers = [];
  function fill() {
    var d = doc(), data = cardFor, i;
    if (!data) {   // by voice: this version's news (and the one before it, when there's room)
      var v = current() || known()[0] || 0, prev = known().filter(function (x) { return x < v; })[0];
      data = { to: v, lines: linesOf(prev ? [v, prev] : [v]) };
    }
    verEl.textContent = data.to ? "نسخة " + dg(data.to) : "";
    while (listEl.firstChild) listEl.removeChild(listEl.firstChild);
    for (i = 0; i < data.lines.length; i++) {
      var it = d.createElement("div"), ic = d.createElement("i"), tx = d.createElement("span");
      it.className = "wnitem";
      ic.className = "wnck";
      ic.innerHTML = svg(CHECK);
      tx.className = "wntx";
      tx.textContent = data.lines[i];
      it.appendChild(ic);
      it.appendChild(tx);
      it.style.transitionDelay = Math.round((450 + i * 260) * pace()) + "ms";
      listEl.appendChild(it);
    }
    return data.lines.length;
  }
  function onShow() {
    var F = face(), n = 0, i;
    el.classList.remove("go");
    try { n = fill(); } catch (e) { report(e, "whatsnew fill"); }
    void el.offsetWidth;
    el.classList.add("go");
    N.shows++;
    if (!run) P.emit("whatsnew", { on: true });
    if (F && !talkBusy()) {   // pleased, glancing at each line as it comes
      try { F.set("pleased", 3000); } catch (e) { /* fine */ }
      for (i = 0; i < n; i++) cardTimers.push(setTimeout(function () { try { if (!talkBusy()) F.look(0.2, 0.85, 900); } catch (e) { /* fine */ } }, Math.round((500 + i * 260) * pace())));
    }
  }
  function onHide() {
    for (var i = 0; i < cardTimers.length; i++) clearTimeout(cardTimers[i]);
    cardTimers = [];
    el.classList.remove("go");
    cardFor = null;
    finish();
  }
  var CSS = [
    ".wngift{position:fixed;z-index:6;pointer-events:none;opacity:0}",
    ".wngift.drop{opacity:1;-webkit-animation:wnDrop .9s cubic-bezier(.3,.7,.4,1) both;animation:wnDrop .9s cubic-bezier(.3,.7,.4,1) both}",
    ".wngift.gone{opacity:0;-webkit-transition:opacity .5s ease;transition:opacity .5s ease}",
    ".wngift svg{position:absolute;left:0;width:100%;display:block;fill:#3cf2e6;filter:drop-shadow(0 0 1.4vh rgba(60,242,230,.6))}",
    ".wngift .wnlid{top:0;height:53.125%;-webkit-transform-origin:12% 100%;transform-origin:12% 100%;",
    "-webkit-transition:-webkit-transform .55s cubic-bezier(.2,.8,.3,1.2),opacity .5s ease .25s;transition:transform .55s cubic-bezier(.2,.8,.3,1.2),opacity .5s ease .25s}",
    ".wngift .wnbody{top:53.125%;height:46.875%}",
    ".wngift.open .wnlid{-webkit-transform:translate(-14%,-62%) rotate(-28deg);transform:translate(-14%,-62%) rotate(-28deg);opacity:0}",
    ".wngift .wnglow{position:absolute;left:-40%;top:-40%;width:180%;height:180%;border-radius:50%;opacity:0;",
    "background:radial-gradient(circle closest-side,rgba(255,224,138,.55),rgba(60,242,230,.15) 55%,rgba(0,0,0,0) 100%);-webkit-transition:opacity .4s ease;transition:opacity .4s ease}",
    ".wngift.open .wnglow{opacity:1}",
    ".wnspark{position:absolute;left:40%;top:38%;width:20%;height:20%;opacity:0;-webkit-transform:scale(.2);transform:scale(.2);",
    "-webkit-transition:-webkit-transform .8s cubic-bezier(.2,.8,.3,1),opacity .45s ease;transition:transform .8s cubic-bezier(.2,.8,.3,1),opacity .45s ease}",
    ".wnspark svg{position:static;width:100%;height:100%;fill:#ffe08a;filter:drop-shadow(0 0 .8vh rgba(255,214,102,.85))}",
    "@-webkit-keyframes wnDrop{0%{-webkit-transform:translateY(-75vh)}55%{-webkit-transform:translateY(0)}70%{-webkit-transform:translateY(-5vh)}",
    "84%{-webkit-transform:translateY(0)}92%{-webkit-transform:translateY(-1.2vh)}100%{-webkit-transform:translateY(0)}}",
    "@keyframes wnDrop{0%{transform:translateY(-75vh)}55%{transform:translateY(0)}70%{transform:translateY(-5vh)}",
    "84%{transform:translateY(0)}92%{transform:translateY(-1.2vh)}100%{transform:translateY(0)}}",
    "#screen-whatsnew .wncard{position:absolute;left:8vw;right:8vw;top:15.5vh;max-height:72vh;box-sizing:border-box;padding:3vh 4vw 3vh;",
    "border-radius:4vh;background:radial-gradient(circle at 80% 18%,#20403e,#0b1514 72%);border:1px solid rgba(60,242,230,.25);",
    "box-shadow:0 0 6vh rgba(60,242,230,.22),0 1.2vh 4vh rgba(0,0,0,.6);text-align:center;overflow:hidden;direction:rtl}",
    "#screen-whatsnew .wnhead{display:flex;flex-direction:row;align-items:center;justify-content:center}",
    "#screen-whatsnew .wnic{flex:none;display:block;width:7vh;height:7vh;margin-left:2.2vh}",
    "#screen-whatsnew .wnic svg{display:block;width:100%;height:100%;fill:#ffc23a;filter:drop-shadow(0 0 1.4vh rgba(255,194,58,.55))}",
    "#screen-whatsnew .wnt{font:700 6.2vh/1.25 Manrope,system-ui,sans-serif;color:#fff;text-shadow:0 0 3vh rgba(60,242,230,.55);white-space:nowrap}",
    "#screen-whatsnew .wnv{flex:none;margin-right:2.2vh;padding:.4vh 1.8vh;border-radius:3vh;border:1px solid rgba(60,242,230,.45);",
    "background:rgba(60,242,230,.12);color:#3cf2e6;font:700 3vh/1.3 Manrope,system-ui,sans-serif}",
    "#screen-whatsnew .wnlist{display:inline-block;text-align:right;margin-top:2vh;max-width:100%}",
    "#screen-whatsnew .wnitem{display:flex;flex-direction:row;align-items:center;margin:1.1vh 0;opacity:0;-webkit-transform:translateX(-3vh);transform:translateX(-3vh);",
    "-webkit-transition:opacity .45s ease,-webkit-transform .55s cubic-bezier(.22,1,.36,1);transition:opacity .45s ease,transform .55s cubic-bezier(.22,1,.36,1)}",
    "#screen-whatsnew.go .wnitem{opacity:1;-webkit-transform:none;transform:none}",
    "#screen-whatsnew .wnck{flex:none;display:block;width:4.8vh;height:4.8vh;margin-left:2vh}",
    "#screen-whatsnew .wnck svg{display:block;width:100%;height:100%;fill:#3cf2e6;filter:drop-shadow(0 0 1vh rgba(60,242,230,.45))}",
    "#screen-whatsnew .wntx{font:500 3.9vh/1.3 Manrope,system-ui,sans-serif;color:#ededed}"
  ].join("");
  function css() {
    var d = doc();
    if (!d || d.getElementById("whatsnewStyle")) return;
    var st = d.createElement("style");
    st.id = "whatsnewStyle";
    st.textContent = CSS;
    (d.head || d.documentElement).appendChild(st);
  }
  function build() {
    var d = doc();
    if (!d || !d.body || el) return;
    css();
    el = d.createElement("section");
    el.id = "screen-whatsnew";
    el.setAttribute("dir", "rtl");
    var card = d.createElement("div"), head = d.createElement("div"), ic = d.createElement("i"), t = d.createElement("span");
    card.className = "wncard";
    head.className = "wnhead";
    ic.className = "wnic";
    ic.innerHTML = svg(GIFT);
    t.className = "wnt";
    t.textContent = "اتعلمت حاجات جديدة!";
    verEl = d.createElement("span");
    verEl.className = "wnv";
    listEl = d.createElement("div");
    listEl.className = "wnlist";
    head.appendChild(ic);
    head.appendChild(t);
    head.appendChild(verEl);
    card.appendChild(head);
    card.appendChild(listEl);
    el.appendChild(card);
    var waiting = false;
    el.addEventListener("click", function (e) {   // a tap: back into her eyes (not a double tap: her «silent»)
      if (e && e.target && e.target.closest && e.target.closest(".eyespot")) return;   // app.js takes her eyes' tap
      if (waiting) return;
      waiting = true;
      setTimeout(function () {
        waiting = false;
        try {
          if (W.Shush && typeof W.Shush.doubleSoon === "function" && W.Shush.doubleSoon()) return;
          if (P.shown() === "whatsnew") P.hideScreen();
        } catch (x) { report(x, "whatsnew tap"); }
      }, 380);
    });
    P.screen("whatsnew", { el: el, from: [0.75, -0.2], hold: CARD_MS, label: LABEL, onShow: onShow, onHide: onHide });
  }

  // ---------------------------------------------------------------- her tool
  function toolText() {
    var v = current() || known()[0] || 0, prev = known().filter(function (x) { return x < v; })[0], a = linesOf([v]), b = prev ? linesOf([prev]) : [], i, t;
    t = "نسختي دلوقتي " + dg(v) + ". الجديد فيها:";
    for (i = 0; i < a.length; i++) t += " " + dg(i + 1) + ") " + a[i] + (i < a.length - 1 ? "؛" : ".");
    if (b.length) {
      t += " وقبلها في نسخة " + dg(prev) + ":";
      for (i = 0; i < b.length; i++) t += " " + b[i] + (i < b.length - 1 ? "؛" : ".");
    }
    return t + " (قوليله أهمهم بفرحة في جملة أو اتنين بكلامك إنتي؛ ولو عايز يشوفهم: show_screen بـ whatsnew.)";
  }
  function onTool() {
    var v = current() || known()[0] || 0, p = pending();
    if (v) setSeen(v);
    if (p) setPending(null);   // he asked and hears it now: no gift after that
    try { P.dropLater("whatsnew"); } catch (e) { /* fine */ }
    note("whats_new asked");
    return { result: toolText() };
  }

  // ---------------------------------------------------------------- the part
  var N = W.FaridaWhatsNew = {
    v: 1,
    pace: 1,                 // tests: 0.05 plays it 20 times faster
    table: WHATS_NEW,
    runs: 0, shows: 0, chirps: 0, last: null,
    versFor: versFor,
    linesFor: linesFor,
    pending: pending,
    seen: seenVer,
    hint: function () { var p = pending(); return p ? hint(p) : ""; },
    line: sayLine,
    heard: heard,
    toolText: toolText,
    blocked: blocked,
    busy: function () { return !!run || (P && typeof P.shown === "function" && P.shown() === "whatsnew"); },
    consider: function (why) { consider(why || "call"); },
    stop: function () { if (run && !run.cardAsked) abort("stop"); },
    get log() { return logs.slice(); },
    get running() { return !!run; }
  };

  try {
    if (!P) throw new Error("no FaridaPlug");
    var p0 = pending(), v0 = current();
    if (p0 && v0 && p0.to > v0) setPending(null);   // a newer build's gift, and this one is older: not true any more
    P.on("update", onUpdate);
    P.on("seen", function (d) { if (d && d.who) consider("seen " + d.who); });   // any face: him, someone she knows, a stranger
    P.on("minute", function () { if (someoneHere()) consider("minute"); });
    P.on("open", function () {   // a talk opened by her name took the waiting hint (talk.js takes it before "open")
      var p = pending();
      if (p && p.q && !p.told && nowMs() < p.qx && !hintWaiting()) { p.told = true; setPending(p); note("told in a talk"); }
      if (run && !run.cardAsked) abort("talk");
    });
    P.on("close", function () { soon("talk over"); });
    P.on("morning", function (s) { if (s && !s.on) soon("morning over"); });
    P.on("screen", function (s) { if (s && !s.on && s.name !== "whatsnew") soon("screen gone"); });
    P.on("pause", function () { paused = true; if (run && !run.cardAsked) abort("paused"); });
    P.on("resume", function () { paused = false; soon("resume"); });
    var d0 = doc();
    if (d0 && typeof d0.addEventListener === "function") d0.addEventListener("visibilitychange", function () { if (d0.hidden && run && !run.cardAsked) abort("hidden"); });
    P.tool({
      name: "whats_new",
      description: "«إيه الجديد؟» / «اتعلمتي إيه جديد؟» / «إيه اللي اتغير فيكي؟»: الحاجات الجديدة اللي اتعلمتيها في آخر تحديث ليكي (واللي قبله). " +
        "قوليله أهمهم بفرحة في جملة أو اتنين بكلامك إنتي، من غير ما تقري الليستة كلها. ولو عايز يشوفهم نادي show_screen بـ whatsnew.",
      parameters: { type: "OBJECT", properties: {} }
    }, onTool);
    P.ui(function () { try { build(); } catch (e) { report(e, "whatsnew build"); } });
  } catch (e) { report(e, "whatsnew"); }
})();
