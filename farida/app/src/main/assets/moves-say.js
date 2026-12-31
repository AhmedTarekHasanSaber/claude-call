// moves-say.js: which words start which of her moves (moves.js and its parts draw them; build 78).
// He said, Dec 23: «لما حد يقولها مثلا هاتي بوسه ترسم شفايف او تعمل مكسوفه و حركات كده كتير جدا مش اقل من ٥٠ حركه مختلفه».
// Three ways, all on the tablet, no call to Google (a call for her face broke its session, see looks.js):
//   asked      «هاتي بوسة»، «اعملي قرصانة»، «ارقصي»، «اعملي حركة»: the move at once, and one short line of her voice that goes with it
//   mentioned  «أنا كلت بيتزا»، «شفت فيل»: its move while she answers (once in a while, never on bad news)
//   told       a story of hers: the lion she speaks of shows when its word is heard
// One name can have a few moves («هاتي بوسة»: a kiss, shy behind her hands, a rain of kisses, one blown): the one shown longest ago comes.
(function (W) {
  "use strict";
  const KEY = "faridaMoves", flat = (t) => (W.FaridaLooks ? W.FaridaLooks.flat(t) : " " + String(t || "") + " ");
  // what she says with each, word for word (two of them, one after the other). Measured Dec 23: told only what her face was doing she made up her own, and it was
  // not for a child («بتعاكسني ولا إيه؟»); a sentence between «…» before his words is said as it is. Never one bare word (Google drops it), «you» = all of them
  const SAID = {
    kiss: "مواااه! دي أحلى بوسة عندي!|بوستي لزقت في الإزاز، مواااه!", shyhide: "يا لهوي، أنا اتكسفت خالص!|مش هبص، مش هبص، أنا مكسوفة!", kissrain: "مواه مواه مواه، بوس كتير أوي!|خدوا بوس لحد ما تشبعوا، مواه مواه!", blowkiss: "البوسة طايرة، مين هيمسكها؟|هوووب، بوسة طايرة جاية حالًا!", shades: "أنا النهارده روشة أوي!|النضارة دي عليا تحفة، صح؟",
    hug: "حضن كبييير أوي، أنا مبسوطة!|تعالوا كلكم في حضني!", hearthands: "القلب ده كله ليكم!|ده قلبي أنا، وكله حب!", highfive: "هوبا! كف جامد أوي!|كفي في كفك، إحنا فريق!", fistbump: "بوووم! إحنا أصحاب جامدين!|خبطة الأبطال، بوووم!", thumbsup: "لايك كبير أوي من فريدة!|تمام التمام، ده عجبني أوي!", clap: "هييييه! برافو برافو!|صقفة كبيرة أوي، برافو!", handshake: "اتشرفت بيكم، أنا فريدة!|سلام بالإيد زي الكبار!", pat: "يا سلام، الطبطبة دي حلوة أوي!|كمان شوية، أنا مبسوطة أوي!",
    tickle: "هههههه كفاية، بغير أوي!|لا لا لا، ههههه، بطني وجعتني من الضحك!", cheeks: "آي آي، خدودي يا ناس!|خدودي بقت حمرا خالص!", salute: "تمام يا فندم، فريدة في الخدمة!|انتباه! كله تمام يا فندم!", cryflood: "إهئ إهئ، دموعي غرّقت الدنيا!|واااء، هاتوا منديل بسرعة!", steam: "أنا متعصبة أوي، هطلّع دخان!|ابعدوا عني، أنا بغلي من جوه!", idea: "جاتلي فكرة عبقرية خالص!|لقيتها! عندي فكرة حلوة أوي!",
    moustache: "أنا بقيت جدو فريد، فين الجرنال؟|شنبي طويل أوي، صح؟", princess: "أنا الأميرة فريدة، أهلًا بيكم في قصري!|التاج ده تقيل أوي على راسي!", pirate: "أنا القرصانة فريدة، فين الكنز؟|هاتوا الخريطة، هندور على الكنز!", wizard: "أبرا كادابرا، طلع الأرنب!|بصوا كويس، السحر هيشتغل دلوقتي!", hero: "فريدة الخارقة وصلت، محدش يخاف!|أنا طايرة أنقذ الدنيا!", clown: "بيب بيب، مناخيري بتزمر!|مناخيري الحمرا شكلها إيه؟", robot: "بيب بوب، أنا روبوت فريدة!|بيب بوب بيب، البطارية مليانة!", chef: "هوبا! الفطيرة طارت في الهوا!|الشيف فريدة بتطبخ، مين جعان؟",
    doctor: "خدوا نفس كبييير، القلب زي الفل!|الدكتورة فريدة بتقول كله تمام!", detective: "امممم، لقيت آثار رجلين هنا!|المحققة فريدة هتلاقي الحرامي!", makeup: "شوية روج وأبقى قمر!|استنوا، لسه بتزوق!", cowboy: "يييهااا! مسكت النجمة بالحبل!|أنا راعية النجوم، يييهااا!", astronaut: "تلاتة، اتنين، واحد، أنا في الفضا!|الكواكب شكلها حلو أوي من هنا!", ghost: "بووووو! أنا عفريت صغنن!|بخخخ! خفتوا ولا لأ؟", pharaoh: "أنا الملكة فريدة، بنيت الهرم ده كله!|أهلًا بيكم في قصر الملكة!", sleepcap: "خروف، خروفين، تلاتة، نمت خالص!|عدوا معايا: خروف، خروفين!",
    owl: "هوو هوو! مين اللي ورايا؟|بصوا! راسي بتلف لحد ورا!", giraffe: "أنا طويلة أوي، شايفة كل حاجة!|ممم! ورقة الشجر دي طعمها حلو!", kangaroo: "نط نط نط! في حد في جيبي!|بصوا مين طلع من جيبي! ده البيبي!", rooster: "كوكوكووو! صباح الفل يا حلوين!|الشمس طلعت والديك صحّاني!", cow: "مووو! أنا بقرة وباكل برسيم!|هاتشي! الفراشة زغزغتني في مناخيري!", horse: "تيكتاك تيكتاك! الحصان جري بسرعة!|هيهيهي! الحصان وقف على رجليه!", octopus: "أهلًا أهلًا! أنا عندي تمن إيدين!|بسلّم عليكم بكل إيديا مرة واحدة!", parrot: "فريدة فريدة! الببغاء بيقلدني!|بصوا! بيعمل زيي بالظبط!", kite: "طيري طيري يا طيارة!|الهوا شالها لفوق خالص!",
    turtle: "يا مامي! ده كان صوت إيه؟ أنا مستخبية جوه!|على مهلي، على مهلي، أنا سلحفاة!", penguin: "الأرض بتزحلق أوي، ويييي!|كواك كواك، أنا بطريقة شيك!", dragon: "هطلّع نار! إيه ده؟ دي فقاقيع!|أنا التنينة فريدة، وناري كلها فقاقيع!",
    cat: "مياو مياو، عايزة لبن!|مياااو، بغسل وشي الأول!", bunny: "كرمش كرمش، الجزرة دي تحفة!|هوب هوب، أنا أرنوب!", lion: "رااااااو! أنا ملك الغابة!|رااااو! خفتوا مني؟", dog: "هو هو هو! العضمة دي بتاعتي!|هو هو! يلا نجري سوا!", elephant: "توووووت! مين عايز يستحمى؟|توووت! زلومتي طويلة أوي!", monkey: "أو أو أو آه آه! الموزة بتاعتي!|أنا قرد شقي، أو أو أو!", frog: "كوا كوا كوا! فين الدبانة؟|كوا كوا، كنت هصطادها!", chick: "صو صو صو! أنا طلعت من البيضة!|صو صو، فين ماما؟", fish: "بلوب بلوب، أنا تحت المية!|المية ساقعة، بلوب بلوب!", dino: "غرررر! أنا ديناصور كبير أوي!|دب دب دب، الديناصور جه!", unicorn: "أنا يونيكورن وبعمل قوس قزح!|قرني بينوّر، شايفينه؟",
    butterfly: "هششش، الفراشة وقفت على مناخيري!|الفراشة بتزغزغني، هههه!", bee: "ززززز، بلم العسل من الوردة!|زززز، خدوا بالكم أنا بقرص!", panda: "يم يم، الخيزران ده طري أوي!|أنا باندا كسلانة، يم يم!", duck: "كواك كواك، ولادي ورايا أهم!|كواك كواك كواك، يلا يا بطات!", sheep: "ماااء ماااء، الوردة طعمها حلو!|ماااء، حد يحلقلي صوفي!",
    pizza: "يم يم يم، الجبنة بتمط!|الحتة دي بتاعتي أنا!", icecream: "بررر، مخي اتلج خالص!|يم يم، آيس كريم بالفراولة!", juice: "سلررررب، العصير خلص بسرعة!|العصير ده منعش أوي، كمان كوباية!", cake: "هوووف! طفيت الشمع كله!|سنة حلوة يا جميل، هوووف!", gum: "بووووم! اللبانة لزقت في وشي!|البالونة بتكبر بتكبر، طاااخ!", chili: "ناااار! هاتوا مية بسرعة!|حرااااق! بقي ولّع خالص!", popcorn: "كرانش كرانش، الفيلم هيبدأ!|هششش، الفيلم ابتدا، هاتوا فشار!", toothbrush: "شيكا شيكا شيكا، سناني بتلمع!|فوق وتحت، سناني زي اللولي!", bath: "بطبط بطبط، المية حلوة أوي!|الصابون دخل في عيني، هههه!",
    gift: "يااااه! دبدوب! شكرًا أوي!|يا ترى الهدية فيها إيه؟", flower: "اممممم، ريحتها حلوة أوي!|الوردة دي ليكم إنتوا!", snowman: "بررر، راجل التلج بقى صاحبي!|هاتوا جزرة، ناقصه مناخير!", umbrella: "نقط نقط، الدنيا بتمطر!|الشمسية معايا، مش هتبل!", lantern: "وحوي يا وحوي، إياحا!|رمضان كريم، الفانوس نوّر!",
    rocket: "تلاتة، اتنين، واحد، طيراااان!|اربطوا الحزام، هنطلع الفضا!", car: "بيب بيب، وسّعوا السكة!|فرررروم! أنا أسرع واحدة!", train: "توت توت، القطر طالع!|توت توت توووت، مين هيركب؟", goal: "جوووول! أنا جبت جون!|شوطة جامدة، جوووول!", boxing: "هوب! هوب! أنا البطلة!|خدوا بالكم، بوكس بوكس!", weights: "هييييه! شايفين العضلات دي؟|يا خبر، ده تقيل أوي!", disco: "يلا كلنا نرقص، هييييه!|تك تك تك، ارقصوا معايا!", guitar: "ترن ترن ترن، أنا نجمة الروك!|اسمعوا العزف ده، ترن ترن!", tabla: "دوم تك تك دوم تك!|يلا صقفوا معايا، دوم تك!", flip: "هوووبا! دوخت خالص!|اتشقلبت، الدنيا بتلف بيا!",
    growbig: "أنا كبيرة أوي أوي، شايفيني؟|بقيت صغننة خالص، دوروا عليا!", jelly: "بوينج بوينج، أنا جيلي!|بتهز بتهز، مش عارفة أقف!", melt: "يا نهار، أنا بسيح خالص!|الدنيا حر، بقيت بركة مية!", vanish: "بف! أنا اختفيت، فين فريدة؟|محدش شايفني، هيهيهي!", swing: "هوووه، فوق وتحت، كمان زقة!|المرجيحة عالية أوي، يا سلام!", jumprope: "هوب هوب هوب، واحد اتنين تلاتة!|نطوا معايا: هوب هوب!",
  };
  // [ her moves (one shown at a time; «@x» = an older look, looks.js), what is said straight out, a thing asked for with a verb («اعملي …»، «هاتي …»),
  //   a thing anybody mentions, a thing only a child she chats with means as play ]   ·   «^» = only as the first word · «$» = and nothing after it («اختفى الريموت» is no wish)
  // «!» = somebody she is to be, a thing to ride: «خليكي دكتورة»، never «هاتي» / «وريني» («هاتي رقم الدكتور»، «وريني العربية» = the camera)
  const T = [
    ["blowkiss", "بوسة في الهوا|بوسة بالهوا|ابعتي بوسة|ابعتيلي بوسة|ابعتيله بوسة|ابعتيلها بوسة|ارمي بوسة"],
    ["kissrain", "بوسات|بوس كتير|بوسة كبيرة|بوسني كتير|بوسيني كتير"],
    ["kiss shyhide kissrain blowkiss", "بوسة|بوسيني|بوسني|بوسينا|بوسي|بوسيه|بوسيها|مواه"],
    ["shyhide", "اتكسفي|اتكسف|انكسفي|خبي وشك|غطي وشك", "", "انتي مكسوفة|شكلك مكسوفة"],
    ["shades", "البسي النضارة|البسي نضارة|خليكي روشة|اتروشني", "نضارة|روشة", "نضارة شمس|انتي روشة"],
    ["hug", "احضنيني|احضنني|احضنينا|احضني|خديني في حضنك|خدني في حضنك|عايز حضن|عايزة حضن|عاوز حضن|عاوزة حضن|حضن كبير", "حضن"],
    ["hearthands @love", "قلب بايدك|قلب بايديكي|قلب بصوابعك", "قلب|قلوب"],
    ["highfive", "هاي فايف|هاي فايڤ|كفك|اضربي كف|اضربي كفي|ضرب كف|هاتي خمسة|اديني خمسة", "كف"],
    ["fistbump", "قبضتك|بونية|فيست بامب|خبطي ايدي", "قبضة"],
    ["thumbsup", "لايك|صباعك الكبير|ثامز اب"],
    ["clap", "صقفي|صقفيلي|صقفيلنا|سقفي|سقفيلي|سقفيلنا|صفقي|صفقيلي|صفقيلنا|صقفة|سقفة|تصقيف|تسقيف", "", "نجحت|نجحنا|كسبت|كسبنا|طلعت الاول|طلعت الاولى|الدرجة النهائية|خلصت الواجب|عملت الواجب|خلصت المذاكرة"],
    ["handshake", "سلمي بايدك|سلمي عليا بايدك|هاتي ايدك|مدي ايدك|ايدك في ايدي|صافحيني|نتصافح|سلام بالايد"],
    ["pat", "هطبطب عليكي|بطبطب عليكي|اطبطب عليكي|طبطب عليكي", "", "برافو عليكي|برافو يا فريدة|شطورة يا فريدة|شاطرة يا فريدة|انتي شطورة|انتي شاطرة"],
    ["tickle", "زغزغي|هزغزغك|بزغزغك|ازغزغك|زغزغة|هدغدغك|ادغدغك|بدغدغك|دغدغة"],
    ["cheeks", "خدودك|هقرصك|اقرصك|بقرصك", "قرصة"],
    ["salute", "تعظيم سلام|تحية عسكرية|سلام سلاح|سلمي زي العساكر|حاضر يا فندم", "!ظابط|ضابط|عسكري|شرطي|شرطية|جندي", "", "ظابط|ضابط|عسكري|بوليس|شرطة"],
    ["cryflood", "عيطي|عيطيلي|ابكي|عيطيلنا|نزلي دموع"],
    ["steam @angry", "اتغاظي|طلعي دخان|اتنرفزي|اتعصبي|اغضبي"],
    ["ghost @scary", "خوفيني|خوفني|خوفينا|خوفيهم|خضيني|^بخ"],
    ["ghost", "", "!عفريت|شبح", "", "عفريت|شبح|عفاريت|اشباح"],
    ["idea", "", "", "عندي فكرة|جاتلي فكرة|جتلي فكرة|لقيت فكرة|عندك فكرة|فكري كويس|فكري كده"],
    ["moustache", "", "شنب|شوارب|جدو", "شنب|شنبات|شوارب"],
    ["princess", "خليكي اميرة", "!اميرة|برنسيسة|ملكة|تاج|سندريلا|السا", "انتي اميرة|برنسيسة|سندريلا|سنو وايت", "اميرة|اميرات|تاج|ملكة|السا"],
    ["pirate", "", "!قرصان|قرصانة|قراصنة|جاك سبارو", "قرصان|قراصنة|قرصانة|جاك سبارو", "كنز"],
    ["wizard", "خدعة سحرية|العاب سحرية|ابراكادابرا|ابرا كادابرا|وريني سحر|ورينا سحر", "!ساحر|ساحرة|سحر", "هاري بوتر|عصاية سحرية", "ساحر|ساحرة"],
    ["hero", "طيري زي سوبرمان", "!بطلة خارقة|بطل خارق|سوبرمان|سوبر مان|باتمان|سبايدرمان|سبايدر مان|سوبر هيرو", "سوبرمان|سوبر مان|باتمان|سبايدرمان|سبايدر مان|سوبر هيرو|بطل خارق|ابطال خارقين"],
    ["clown", "هاتي مهرج|وريني مهرج", "!مهرج|مهرجة|بلياتشو|اراجوز", "مهرج|بلياتشو|اراجوز|سيرك"],
    ["robot", "", "!روبوت|انسان الي", "روبوت|انسان الي"],
    ["chef", "اطبخي|اطبخيلي|اطبخيلنا|هتطبخي", "!شيف|طباخة|فطيرة|بانكيك", "شيف|بانكيك", "نطبخ|طباخ|فطير"],
    ["doctor", "اكشفي عليا|اكشفيلي|اسمعي قلبي|دقات قلبي", "!دكتورة|دكتور"],
    ["detective", "دوري بالعدسة", "!محقق|محققة|كونان|شرلوك|مفتش|مخبر", "كونان|شرلوك|شارلوك|محقق|بصمات"],
    ["makeup", "حطي روج|اتزوقي|اتمكيجي|حطي ميكاب|حطي مكياج", "روج|ميكاب|مكياج", "روج|ميكاب|مكياج|ميك اب"],
    ["cowboy", "", "!كاوبوي|كاو بوي|راعي بقر|رعاة بقر", "كاوبوي|كاو بوي|راعي بقر|رعاة بقر"],
    ["astronaut", "", "!رائد فضاء|رائدة فضاء|رائد فضا|رائدة فضا", "رائد فضاء|رواد فضاء|فضاء|فضا|كواكب|كوكب|مريخ|زحل"],
    ["pharaoh", "", "!فرعون|فرعونة|فراعنة|كليوباترا|نفرتيتي|توت عنخ امون", "فرعون|فراعنة|اهرامات|توت عنخ امون|كليوباترا|نفرتيتي|ابو الهول|مومياء", "هرم"],
    ["sleepcap", "عدي خرفان|عدي الخرفان|طاقية نوم", "", "مش عارف انام|مش عارفة انام|مش جايلي نوم|عايز انام|عايزة انام"],
    ["cat", "", "قطة|قطقوطة|قط|قطط|بسة|كيتي", "قطة|قطقوطة|قط|قطط|كيتي|مياو"],
    ["bunny", "", "ارنب|ارنوب|ارنبة|ارانب", "ارنب|ارنوب|ارنبة|ارانب", "جزرة"],
    ["lion", "", "اسد|لبؤة|سيمبا", "اسد|لبؤة|سيمبا"],
    ["dog", "", "كلب|كلبة|كلبوب|جرو", "كلب|كلبة|كلاب|كلبوب|جرو|هاو هاو"],
    ["elephant", "", "فيل|افيال", "فيل|افيال"],
    ["monkey", "", "قرد|قردة|قرود|شمبانزي|نسناس|غوريلا", "قرد|قردة|قرود|شمبانزي|نسناس|غوريلا", "موز|موزة"],
    ["frog", "", "ضفدع|ضفدعة|ضفادع", "ضفدع|ضفدعة|ضفادع"],
    ["chick", "", "كتكوت|كتكوتة|كتاكيت", "كتكوت|كتكوتة|كتاكيت", "بيضة"],
    ["fish", "", "سمكة|سمك|غواصة|نيمو|دولفين|حوت", "سمكة|سمك|غواصة|نيمو|دولفين|حوت", "بحر"],
    ["dino", "", "ديناصور|ديناصورات|دينو|تيركس|تي ركس", "ديناصور|ديناصورات|دينو|تيركس|تي ركس"],
    ["unicorn", "", "يونيكورن|يوني كورن|حصان وحيد القرن|حصان طاير", "يونيكورن|يوني كورن|حصان وحيد القرن|حصان طاير"],
    ["butterfly", "", "فراشة|فراشات", "فراشة|فراشات"],
    ["bee", "", "نحلة|نحل", "نحلة|نحل"],
    ["panda", "", "باندا|بندا", "باندا|بندا"],
    ["duck", "", "بطة|بطوط|بطوطة|وزة", "بطة|بطوط|بطوطة|وزة|بطات"],
    ["turtle", "", "سلحفاة|سلحفة|سلاحف|سلحفاية|ترسة", "سلحفاة|سلحفة|سلاحف|سلحفاية|ترسة"],
    ["penguin", "", "بطريق|بطاريق|بنجوين", "بطريق|بطاريق|بنجوين"],
    ["dragon", "", "تنين|تنينة|تنانين|دراجون", "تنين|تنينة|تنانين|دراجون"],
    ["owl", "", "بومة|بومات", "بومة|بومات"],
    ["giraffe", "", "زرافة|زراف|زرافات", "زرافة|زرافات"],
    ["kangaroo", "", "كنغر|كنجر|كانجارو|كنغرو", "كنغر|كنجر|كانجارو|كنغرو"],
    ["rooster", "", "الديك|ديوك", "الديك|ديوك"],
    ["cow", "", "بقرة|بقره|بقر|جاموسة", "بقرة|بقر|جاموسة"],
    ["horse", "", "حصان|احصنة|فرس", "حصان|احصنة"],
    ["octopus", "", "اخطبوط|اخطبوطة|اخطابيط", "اخطبوط|اخطابيط"],
    ["parrot", "", "ببغاء|ببغان|ببغاوات|بغبغان", "ببغاء|ببغان|بغبغان"],
    ["kite", "طيري طيارة|طيري الطيارة", "طيارة ورق|طياره ورق|طيارات ورق", "طيارة ورق|طيارات ورق"],
    ["sheep", "", "خروف|خرفان|نعجة|معزة", "خروف|خرفان|نعجة"],
    ["pizza", "", "بيتزا|بيتزاية|بيتسا", "بيتزا|بيتزاية|بيتسا"],
    ["icecream", "", "ايس كريم|ايسكريم|جيلاتي", "ايس كريم|ايسكريم|جيلاتي"],
    ["juice", "", "عصير|شفاطة", "عصير|شفاطة"],
    ["cake", "طفي الشمع|طفي شمع|سنة حلوة يا جميل|هابي بيرث داي", "تورتة|تورتاية|كيكة|كيك", "تورتة|تورتاية|كيكة|عيد ميلادي|عيد ميلادك|عيد ميلاد"],
    ["gum", "بالونة لبان", "لبان|لبانة|علكة", "لبان|لبانة|علكة"],
    ["chili", "", "شطة|فلفل حامي|فلفل حراق", "شطة|فلفل حامي|فلفل حراق|مشطشط|حراق|حراقة"],
    ["popcorn", "", "فشار|بوب كورن", "فشار|بوب كورن|سينما"],
    ["toothbrush", "اغسلي سنانك|اغسلي اسنانك|فرشي سنانك", "فرشة سنان|معجون سنان", "فرشة سنان|معجون سنان|معجون اسنان|اغسل سناني|غسلت سناني|هغسل سناني"],
    ["bath", "استحمي", "", "شامبو|بانيو|هستحمى|استحميت", "دش"],
    ["gift", "", "هدية|هدايا|مفاجأة", "هدية|هدايا", "مفاجأة"],
    ["flower", "", "وردة|ورد|زهرة|ورود", "وردة|ورد|زهرة|ورود|زهور"],
    ["snowman", "", "راجل تلج|رجل تلج|رجل ثلج", "راجل تلج|رجل تلج|رجل ثلج", "تلج"],
    ["umbrella", "", "شمسية|مظلة", "شمسية|مظلة|بتمطر|مطرت"],
    ["lantern", "وحوي يا وحوي|رمضان جانا", "فانوس|فوانيس", "فانوس|فوانيس|هلال رمضان|شهر رمضان"],
    ["rocket", "", "صاروخ|مركبة فضاء|سفينة فضاء", "مركبة فضاء|سفينة فضاء", "صاروخ|صواريخ"],
    ["car", "^سوقي|سوقي عربية|بيب بيب", "!عربية|عربية سباق|سيارة|فيراري", "عربية سباق|سباق عربيات|فيراري|لامبورجيني", "عربية|عربيات|سيارة"],
    ["train", "توت توت", "!قطر|قطار", "", "قطر|قطار"],
    ["goal", "شوطي|شوطي الكورة|هاتي جون", "جول|جون|كورة", "جول|كورة|ماتش|محمد صلاح|ميسي|رونالدو"],
    ["boxing", "لاكمي", "!بوكس|ملاكمة|ملاكم", "ملاكمة|ملاكم", "بوكس"],
    ["weights", "شيلي حديد|وريني عضلاتك|عضلاتك", "عضلات|اثقال|حديد", "عضلات|اثقال|في الجيم|رايح الجيم|رايحة الجيم|بلعب جيم"],
    ["disco @party tabla", "ارقصي|ارقص|ارقصيلي|ارقصيلنا|رقصة|نرقص|رقصيني", "ديسكو|رقص", "ديسكو"],
    ["guitar", "اعزفي|اعزفيلي|اعزفيلنا", "جيتار|جيطار", "جيتار|جيطار"],
    ["tabla", "طبلي|طبليلي|طبليلنا|رقص بلدي", "طبلة|تطبيل", "طبلة"],
    ["flip", "شقلبة|اتشقلبي|اتشقلب|شقلبي|شقلبيلي|اتدحرجي|اتقلبي"],
    ["growbig", "اكبري|كبري نفسك|صغري نفسك|ابقي كبيرة|ابقي صغيرة|خليكي كبيرة|خليكي صغيرة|كبري عينيكي|كبري عنيكي|كبري عيونك"],
    ["jelly", "اتهزي|هزي نفسك|اترعشي", "جيلي", "جيلي"],
    ["melt", "^دوبي$|^سيحي$|هتسيحي", "", "حر نار|حر موت|الحر ده|سايح من الحر|سايحة من الحر|سحت من الحر"],
    ["vanish", "^اختفي$|اختفي واظهري|اختفي وارجعي|اختفيلي"],
    ["swing", "اتمرجحي|مرجحيني", "مرجيحة|مراجيح", "مرجيحة|مراجيح|ملاهي"],
    ["jumprope", "نط الحبل|نطي الحبل|نطي حبل|نط حبل"],
  ];

  // ---- the phrases made into patterns: «ال»، «و»، «بـ» before a word and «ـي»، «ـنا»، «ـها» after it are the same word
  const PRE = "(?:[وبفل]?(?:ال)?|لل|ولل)", FIRST = "^(?: (?:يا|فريده|فاريتا|طب|طيب|يلا|بقي|لا|اه|ايوه|ممكن|كمان|لو سمحتي))*";
  const tail = (w) => (/ه$/.test(w) ? w.slice(0, -1) + "(?:ه|ت(?:ي|نا|ك|كي|ه|ها|هم|ين|ان))" : w + "(?:ي|نا|ك|كي|ها|هم|ين|ه)?");
  const noun = (p) => { const w = flat(p).trim().split(" "); return w.length > 1 ? PRE + w.map((x) => x.replace(/^ال/, "")).join(" (?:ال)?") : PRE + tail(w[0].replace(/^ال(?=\S{3})/, "")); };
  const LAST = "(?=(?: (?:يا|فريده|بقي|كده|دلوقتي|شويه|تاني|كمان|خالص|بسرعه|يلا|لو سمحتي))* $)";
  const said = (p) => { const at0 = p[0] === "^", end = p.slice(-1) === "$", w = flat(p.replace(/[\^$]/g, "")).trim(); return (at0 ? FIRST : "") + " " + w + (end ? LAST : ""); };
  // what may stand between the verb and the thing. Any other word there is what he really asks for («اعملي تايمر للكيكة»، «هاتي حدوتة الأرنب»، «وريني فيديو قطط»:
  // Fable's review: she would have made a cake's face, and the timer never)
  const MID = "(?: (?:لي|ليا|لينا|لنا|له|لها|لهم|للولاد|للاولاد|زي|زيي|كانك|انك|نفسك|انتي|بقي|كده|كدا|كمان|تاني|يلا|اي|واحد|واحده|احلي|اجمل|احسن|اكبر|اصغر|اجمد|احلا|كام|شويه|حبه|حته|طبق|علبه|كوبايه|كيس|بوكيه|وش|شكل|دور|شخصيه|حركه|حركات|رقصه|صوت|حاجه|معايا|معانا|معاه|معاها|معاهم|في|علي|من|ب|قدامي|قدامنا)){0,2}";
  const BE = "(?:" + FIRST + " (?:اعمل|قلد)| (?:اعملي|اعمليلي|اعمليلنا|اعمليله|اعمليلها|قلدي|قلديلي|قلديلنا|البسي|البسيلي|خليكي|ابقي|كوني|مثلي|مثليلي|العبي|اركبي|سوقي|كلي|اشربي|اعزفي|اتحولي|اتحولي ل|بقيتي))" + MID + " ";   // («اعمل» alone is also «I make»)
  const DO = "(?:" + BE.replace(/ $/, "") + "|(?:" + FIRST + " هات| (?:وريني|ورينا|هاتي|هاتيلي|هاتيلنا|اديني|ادينا))" + MID + ") ";
  const list = (s) => String(s || "").split("|").filter(Boolean);
  let R = null, RD = { day: -1, eyes: [], rest: [] };
  const made = ([m, v, n, t, c], key) => ({
    names: m.split(" "), key: key || m.split(" ")[0],
    v: list(v).length ? new RegExp("(?:" + list(v).map(said).join("|") + ") ") : null,
    n: list(n).length ? new RegExp((n[0] === "!" ? BE : DO) + "(?:" + list(n.replace("!", "")).map(noun).join("|") + ") ") : null,
    t: list(t).length ? new RegExp(" (?:" + list(t).map(noun).join("|") + ") ") : null,
    c: list(c).length ? new RegExp(" (?:" + list(c).map(noun).join("|") + ") ") : null,
  });
  /** build 83: her three new shapes of today (moves-daily.js; he said, Dec 23: «مهم جدا يوميا تتعلم اشكال و حركات جديده عالشاشه عشان ميزهقوش»), with their own words: all three
   *  («وريني الأشكال الجديدة»، «اتعلمتي إيه النهارده؟»), one by its eyes («عيون نجوم») before every other rule, by its name alone after them all («اعملي قطة» stays the cat) */
  // (Fable, Dec 23: «اتعلمتي ايه النهارده في المدرسة؟»، «الشكل الجديد للعربية»، «هاتي بيض من السوبر ماركت» on a day of eggs, «قلبي واجعني» on a day of hearts: each had brought them)
  const NEWER = "وريني الجديد$|ورينا الجديد$|اتعلمتي ايه النهارده$|اتعلمتي ايه جديد$|اتعلمتي ايه جديد النهارده$|اتعلمتي حاجه جديده$|اتعلمتي حاجه جديده النهارده$|اتعلمتي حاجات جديده$|اتعلمتي ايه$|ايه الجديد في وشك|ايه الجديد في عينيكي|وشك فيه جديد|عندك حاجه جديده في وشك";
  const EATEN = /بيتزا|بيض|فراول|بطيخ|برتقا|تفاح|دونات|مصاص|كابكيك|بونبون|بسكوت|سمك/;   // («اعمليلي بيض» is about breakfast: those only as «عيون بيض»)
  function dayRules() {
    const D = W.FaridaDaily; if (!D || !D.now || !D.now.length) return RD; if (RD.day === D.day) return RD; const eyes = [made([D.names.join(" "), NEWER], "new")], rest = [];
    for (const d of D.now) { const w = list(d.words); eyes.push(made([d.name, w.map((x) => ["عيون", "عينيكي", "عنيكي", "عينك", "عينين"].map((y) => y + " " + x).join("|")).join("|")])); if (!EATEN.test(d.words)) rest.push({ names: [d.name], key: d.name, v: new RegExp(" (?:اعملي|اعمليلي|اعمليلنا|قلدي|خليكي|ابقي|كوني|اتحولي)(?: (?:لي|لينا|لنا|زي|شكل|وش|تاني|كمان))* (?:ال)?(?:" + w.map((x) => flat(x).trim()).join("|") + ")" + LAST + " "), n: null, t: null, c: null }); }
    return (RD = { day: D.day, eyes, rest });
  }
  /** «اتعلمتي إيه النهارده؟»: a question, and her face is the answer (looks.js) */
  const newer = (t) => { const r = dayRules().eyes[0]; return !!(r && r.v.test(t)); };
  const MADE = [], one = (i) => MADE[i] || (MADE[i] = T[i] ? made(T[i]) : null);   // build 91: made one at a time before anybody speaks (ready.js): all of them together held his first sentence for 1.4 s
  const rules = () => { const d = dayRules(); return d.eyes.concat(R || (R = T.map((x, i) => one(i))), d.rest); };
  // build 81: «اعملي حركات بوشك»، «اعملي وشوش»، «وريني الحركات الجديدة»: several, one after another (talk.js moveShow). He asked for it on Dec 23 at 21:08, she
  // said «عملت لك وشوش حلوة أهي» and nothing of it was seen: «هي هي، ما فيش أي حاجة، نفس العينين»
  const SHOW_SAID = { show: "يلا بصوا على وشي، كل شوية حركة جديدة!|استنوا بقى، عندي حركات كتير أوي!", showsorry: "معاكم حق، ماكانتش باينة! بصوا كده دلوقتي!|طيب بصوا على وشي دلوقتي، حركة ورا حركة!", shownew: "النهارده اتعلمت تلات أشكال جديدة، بصوا على وشي!|دي الأشكال الجديدة بتاعة النهارده، بصوا كده!" };
  const NEWONES = / (?:ال)?(?:حركه|حركات|شكل|اشكال|وش|وشوش|حركاتك|اشكالك|وشوشك|شكلك) (?:ال)?(?:جديد|جديده|جداد|النهارده|بتاعه النهارده|بتاعت النهارده) | (?:تلات|تلاته|ثلاث) (?:حركات|اشكال|وشوش) جديده /;
  const NEWOF = / (?:ال)?(?:جديد|جديده|جداد) (?:بتاع(?!تك |ك |ه النهارده |ت النهارده )\S*|لل\S+|ل(?!ي |ينا |نا |يا |و )\S{3,}|(?:في|علي|من) (?!وش|عين|عني)\S+) /;   // (somebody else's new thing)
  const MANYN = "(?:(?:ال)?(?:حركات|وشوش|تعبيرات)|حركاتك|وشوشك|تعبيراتك)", MANY = new RegExp(" " + MANYN + " ");
  const NOTHERS = / (?:بيعمل|بتعمل|بيعملوا|بنعمل|عمل|عملت|رياضيه|رياضه|تمرين|تمارين|الجيم|الاعراب|السوق|المرور|البيع|الشطرنج|الكاراتيه|الناس|الاطفال|اصحابي|اصحابه|مجلد|صور) /;
  const SHOW = new RegExp(" (?:اعملي|اعمليلي|اعمليلنا|اعمليلهم|وريني|ورينا|وريهم|هاتي|هات|عايز|عايزه|عايزين|عاوز|عاوزه|عاوزين|نفسي|اشوف|نشوف|غيري|العبي|العب|نلعب|فين)(?: (?!اعمل |اتعلم |نعمل |اعرف )\\S+){0,3} (?:" + MANYN + "|(?:كذا|كام|كل|(?:ال)?(?:خمسين|ستين|سبعين|تمانين|ميه|الف|مليون|[0-9]+)) (?:ال)?حركه) "
    + "| (?:حركات|وشوش|اشكال) (?:\\S+ )?(?:بوشك|بعينيكي|بعنيكي|بعيونك) | (?:غيري|حركي|لعبي|قلبي|اتحكمي في)(?: شكل)? (?:وشك|عينيكي|عنيكي|عينك|عينيك|عيونك) ");
  // he sees nothing of it (only in a talk about her face: looks.js)
  const SAME = / نفس (?:ال)?(?:عين|عينين|عنين|عينيكي|عنيكي|وش|وشك|شكل|حركه|حركات|منظر) | هي هي | زي ما (?:هي|هو|انتي) | (?:ما ?اتغير\S*|متغير\S*ش|ماتغير\S*|ما ?اتحرك\S*|ماتحرك\S*|متحرك\S*ش|ما ?حصلش حاجه|محصلش حاجه|ما ?عملتيش|معملتيش) | (?:مش شايف|مش شايفه|مش شايفين|ما ?شفتش|مشفتش) (?:اي |ولا )?(?:حاجه|حركه|حركات|وش|وشوش) | (?:مفيش|ما ?فيش) (?:اي |ولا )?(?:حركه|حركات|وش|وشوش|تغيير) | (?:وريني|ورينا) (?:عملتي|هتعملي|بتعملي) /;
  // her own words that say her face is doing it now («أعملك وشوش»، «عملت لك حركات»، «بصوا على وشي»): it does (talk.js facesSaid). An offer («تحب أعملك وشوش؟») is none
  const HERS = / \S{0,3}(?:عملت ?ل(?:ك|كم|كو|يكم)|عملتلكم|اعملك|اعملكم|(?:ه|ب)?(?:ا)?عمل ?ل(?:ك|كم|كو|يكم)|(?:ه|ب)عملكم|(?:ه|ب)?(?:ا)?وري(?:ك|كم|كو))(?: \S+){0,3} (?:ال)?(?:وش|وشي|وشوش|حركه|حركات|تعبيرات) | (?:بص|بصوا|بصي|شوف|شوفي|شوفوا|اتفرج|اتفرجوا)(?: \S+){0,2} (?:وشي|عينيا|عنيا|حركاتي) /, OFFER = / (?:تحب|تحبي|تحبوا|عايز|عايزه|عايزين|عايزني|ممكن|لو) /;
  // moves that change her own face the most, and the funny ones among them
  const FACEY = "growbig clown shades cryflood flip moustache melt steam cat pirate kiss jelly robot ghost lion vanish princess tickle hero makeup monkey cheeks".split(" "), FUNNY = "clown growbig tickle flip moustache jelly monkey melt cheeks vanish chili duck".split(" ");
  // «اعملي حركة»، «حركة تانية»، «وريني حركاتك»: any of them, never the same one again until all were seen
  const ANY = new RegExp(" (?:اعملي|اعمل|اعمليلي|اعمليلنا|وريني|ورينا|هاتي|هات|عايز|عايزه|عايزين|كمان|العبي)" + MID + " (?:حركه|حركات|حركاتك) (?!ال(?!تانيه |جديده |حلوه |اخيره |مضحكه |لي ))"
    + "| (?:حركه|حركات) (?:تاني|تانيه|جديده|غيرها|كمان|مختلفه|حلوه|تضحك|مضحكه) | بتعرفي تعملي (?:ايه|حركات) (?:بوشك|بعينيكي|بعنيكي|كمان) ");
  // never a funny picture on bad news, on an insult, or on a name that only sounds like one
  const BAD = / (?:[وبفل]?(?:ال)?|لل)(?:مات|ماتت|ماتوا|موت|توفي|عضني|عضتني|عضه|خبطت|خبطته|حادثه|حادث|اتعور|اتعورت|وجع|وجعاني|بيوجع|بيوجعني|بتوجع|بتوجعني|تعبان|تعبانه|عيان|عيانه|مريض|مريضه|زعلان|زعلانه|بخاف|خايف|خايفه|حرب|ضربوا|قتل|حريق|حريقه|اتحرق|مستشفي|عمليه|عزا|جنازه|المرحوم|يرحمه|يرحمها|حقنه|دكتور|سرطان|محمد رمضان|اسعاف|اتخانقت|اطلبي|اطلبيلي|اطلبيلنا|دليفري) | (?:يا|ابن|ولاد|بنت) (?:ال)?(?:كلب|كلبه|كلاب|حمار|قرد) /;

  // ---- which one now: the one shown longest ago (kept on the tablet)
  let seen = {}; try { seen = JSON.parse(W.localStorage.getItem(KEY) || "{}") || {}; } catch (e) {}
  const have = (n) => n[0] === "@" || !!(W.FaridaMoves && W.FaridaMoves.list[n]);
  const keep = () => { try { W.localStorage.setItem(KEY, JSON.stringify(seen)); } catch (e) {} };
  function shown(name) { seen[name] = Date.now(); said1[name] = (said1[name] || 0) + 1; keep(); }
  function pick(names) { const l = names.filter(have); if (!l.length) return ""; let b = l[0]; for (const n of l) if ((seen[n] || 0) < (seen[b] || 0)) b = n; return b; }
  /** a new day: three others stand in their places, not shown yet: they come first everywhere (merry, any, a show) */
  function today() {
    const D = W.FaridaDaily; if (!D || !D.names) return false; const n = new Date(Date.now()), d = Math.round((Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) - Date.UTC(2026, 0, 1)) / 864e5);
    if (D.day !== d) D.refresh(d); if (seen._day === D.day) return false; for (const x of D.names) delete seen[x]; seen._day = D.day; keep(); return true;
  }
  const dayNames = () => { const D = W.FaridaDaily; return D && D.now && D.now.length ? D.names.filter(have) : []; };
  const oldest = (l) => { if (!l.length) return ""; const old = Math.min(...l.map((n) => seen[n] || 0)), c = l.filter((n) => (seen[n] || 0) <= old); return c[Math.floor(Math.random() * c.length)]; }, all = () => (W.FaridaMoves ? W.FaridaMoves.names : []);
  function any(not) { return oldest(all().filter((n) => n !== not)); }
  /** one that fits any moment, for when nobody asked: none that scares, cries, sleeps or waits for an answer (build 82: chosen out of all of them, the ones left out stayed
   *  «never shown», the oldest for ever: once the others had all been seen, she did nothing by herself any more). A new one is always the first */
  const LEFT = /^(?:ghost|cryflood|steam|melt|vanish|chili|sleepcap|handshake|pat|tickle|cheeks|highfive|fistbump|growbig|lantern)$/;
  function merry() { return oldest(all().filter((n) => !LEFT.test(n))); }

  const cryOf = (t) => { try { return W.FaridaSure && W.FaridaSure.cry ? W.FaridaSure.cry(t) : ""; } catch (e) { return ""; } };
  // the house's cameras, the net, a song, a timer, a story: its own way answers it
  const HOUSE = / (?:ال)?(?:تايمر|منبه|تذكير|فيديو|فيديوهات|حدوته|حواديت|حكايه|قصه|قصص|اخبار|رساله|نكته|مرور|كاميرا|كاميرات|شارع|جراج|باب|بره|نت|انترنت|جوجل|يوتيوب|صور|رقم|تليفون|غني|غنيلي|غنيلنا|نغني|تغني|تغنيلي|اغني|اغنيه|اغاني|نشيد) /;
  // words with a «يا» of their own that calls nobody
  const OWN = / (?:حلوه يا جميل|وحوي يا وحوي)(?= )/;
  /** what he asked her to do → {style: "m:<key>", names, ask: true} or null */
  /** (build 108's review) «بطريقة تانية» and «بطريق الغلط» are no penguin, «هاتي تنين», «واحد تنين تلاتة» a small child's two, «سلاحف النينجا» a cartoon */
  const LOOKALIKE = / بطريقه(?= )|(?: عن)? ب?طريق (?:الخطا|الغلط)(?= )| سلاحف (?:ال)?نينجا(?= )| (?:هاتي\S*|عايز\S*|عاوز\S*|معايا|معانا|عندي|واحد\S*|كمان) تنين(?= )| تنين (?:جنيه|تلات\S*|سندوتش\S*|بس|كمان)(?= )/g;
  function ask(t) {
    t = t.replace(LOOKALIKE, " ");
    const p = t.split(/ (?:و?بعدين|و?بعدها) /).find((x) => x.trim()); t = " " + (p || "").trim() + " ";   // «هاتي بوسة وبعدين احكيلي حدوتة»: the kiss is now, the rest is his words'
    if (HOUSE.test(t)) return null;
    const fresh = dayNames().length && !NOTHERS.test(t) && NEWONES.test(t) && !NEWOF.test(t) && (SHOW.test(t) || ANY.test(t) || / (?:وريني|ورينا|وريهم|فين|عايز|عايزه|عايزين|عاوز|عاوزه|اشوف|نشوف|اتعلمتي|هاتي|اعملي|اعمليلي|اعمليلنا|عندك) /.test(t));
    const r = fresh ? { key: "new", names: dayNames() } : rules().find((x) => (x.v && x.v.test(t)) || (x.n && x.n.test(t)));
    if (r && r.key === "new") return { style: "m:show", names: r.names, ask: true, line: "shownew" };
    if (r) return { style: "m:" + r.key, names: r.names, ask: true, cry: cryOf(t) };
    if ((SHOW.test(t) || (ANY.test(t) && MANY.test(t))) && !NOTHERS.test(t)) return { style: "m:show", names: null, ask: true };
    return ANY.test(t) && !NOTHERS.test(t) ? { style: "m:any", names: null, ask: true } : null;
  }
  // words that only look like one: «فقط» isn't «قط»، «الأكل فاسد» no lion، «بنحل الواجب» no bee
  const LOOKS = / (?:فقط|فاسد|فاسده|فاسدين|فورد|بنحل|هنحل|نحل (?:المشكله|المساله|المسائل|الواجب|اللغز|الفزوره|السؤال|الموضوع|ده|دي)|(?:عايز|عايزه|عايزين|عاوز|عاوزين|لازم|يلا|نقدر|ازاي|ممكن|تعالي|تعالوا|هنقدر) نحله?)(?= )/g;
  /** a thing he only speaks of → {style, names, ask: false, topic: true} or null; the last one he said wins («مش قطة، كلب») */
  function topic(t, kid) {
    if (BAD.test(t)) return null; t = t.replace(LOOKALIKE, " ").replace(LOOKS, " "); let b = null, at = -1;
    for (const x of rules()) for (const re of kid ? [x.t, x.c] : [x.t]) { const m = re && t.match(re); if (m && m.index > at) { at = m.index; b = x; } }
    return b ? { style: "m:" + b.key, names: b.names, ask: false, topic: true } : null;
  }
  /** «كمان واحدة»، «حركة تانية» right after one of these: the next of the same kind, or any other */
  const next = (last) => { if (last === "m:show") return { style: last, names: null, ask: true, more: true }; const r = rules().find((x) => "m:" + x.key === last); return r && r.names.length > 1 ? { style: last, names: r.names, ask: true, more: true } : { style: "m:any", names: null, ask: true, more: true, not: r ? r.key : "" }; };
  /** the line for Google's voice with it: the same one for the same move until it is shown again (his words come twice: early, and whole) */
  const said1 = {};
  const words = (name) => { const d = W.FaridaDaily && (W.FaridaDaily.now || []).find((x) => x.name === name), l = d ? d.say : (SAID[name] || SHOW_SAID[name] || "").split("|"); return l[((said1[name] || 1) - 1) % l.length]; };
  const line = (l, name) => "(وشك بيعملها دلوقتي لوحده. قولي بصوتك دلوقتي على طول: «" + (l.cry || words(name) || "أهي، إيه رأيكم؟") + "»" + (l.cry ? " وبعدها جملة صغيرة تضحّك.)" : " وبس.)");

  // is that all he said («يا فريدة هاتي بوسة»)? Then Google gets only her line to say, not his words. Measured Dec 23 (made-up asks): with «اعملي أرنب» beside
  // the line it drew one on the screen, «هاتي كفك» started the paper game, «هاتي آيس كريم» opened the cartoons: 12 of 24 wrong; without his words 8 of 8 right
  const FILL = /^(?:يا|فريده|فريد|ممكن|لو|سمحتي|سمحت|من|فضلك|طب|طيب|يلا|بقي|بقا|كده|كدا|كمان|تاني|تانيه|واحده|واحد|معايا|معانا|ليا|لينا|لي|لنا|انا|احنا|عايز|عايزه|عاوز|عاوزه|عايزين|عايزك|نفسي|بس|شويه|دلوقتي|بسرعه|كبير|كبيره|حلو|حلوه|جامد|جامده|اوي|قوي)$/;
  const MORETOO = / (?:و(?:بعدين|بعدها|قول|ارسم|احك|شغل|غن|هات|وري|افتح|اقفل|اطف|نور|اتصل|كلم)\S*|بعدين|بعدها|ليه|ازاي|امتي|فين) /;
  const bare = (txt) => { const t = " " + String(txt || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " "; return !MORETOO.test(t) && t.trim().split(" ").filter((x) => x && !FILL.test(x)).length <= 4; };
  /** her line alone, as something he asks her to say; again: the other way to ask for it (an empty answer) */
  const sayIt = (name) => "قولي بصوتك الجملة دي زي ما هي يا فريدة: «" + words(name) + "»";
  const again = (name) => "(قولي بصوتك دلوقتي على طول: «" + words(name) + "» وبس.)\n\nفريدة، قوليها!";

  // he asked for one certain look and saw nothing: that one again, as a big move («اعملي وش زعلان» … «نفس الوش»)
  const BIG = { sad: "cryflood", angry: "steam", scary: "ghost", surprised: "ghost", sleepy: "sleepcap", yawn: "sleepcap", happy: "clap", giggle: "tickle", shy: "shyhide", love: "hearthands kiss", party: "disco", bounce: "growbig", cute: "cat bunny" };
  function sorry(last) {
    const k = String(last || ""), r = rules().find((x) => "m:" + x.key === k), l = r ? r.names : BIG[k] ? BIG[k].split(" ") : null;
    return l ? { style: r ? k : "m:" + l[0], names: l, ask: true, more: true, sorry: true } : { style: "m:show", names: null, ask: true, sorry: true };
  }
  /** does she say that her face is doing it? */
  const hersay = (raw) => String(raw || "").split(/(?<=[.!؟?،\n])/).some((x) => { const t = flat(x); return HERS.test(t) && !OFFER.test(t) && !/[؟?]\s*$/.test(x); });
  try { today(); } catch (e) { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("daily", e); }
  W.FaridaMovesSay = { get FACEY() { return dayNames().concat(FACEY); }, FUNNY, today, dayNames, newer, SHOW, NOTHERS, SAME, sorry, hersay, ask, topic, next, line, bare, sayIt, again, pick, any, merry, shown, SAID, words, T, rules, one, get seen() { return seen; }, clear: () => { seen = {}; keep(); }, BAD, ANY, OWN };
})(typeof window === "undefined" ? globalThis : window);
