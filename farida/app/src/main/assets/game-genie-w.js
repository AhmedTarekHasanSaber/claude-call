// «الجنية فريدة» (build 154): whom she knows, and what she asks. He said, Dec 29: «انسخ نفس طريقه الموقع ده … تلعب مع اللي فالبيت و تخمن الشخصيات من اسئلتهم». The way of playing is that of the guessing
// genies; the questions, the people and what is known of each were written here, for this house: nothing was taken from anybody's list. No prophet and nobody of their companions is in it, and she never
// guesses one (game-genie.js HOLY). No picture is kept here: the house brings it when it is needed (home-agent/farida_genie.py), by the article's name in the third place.
//   Q  key: the question: said and written word for word
//   P  id | the name she says | the article (en.wikipedia) | what is true of them (a key), «?key» = nobody can say. What isn't written isn't so
//   W  other names a child may give them
(function (W) {
  "use strict";
  const Q = {
    real: "الشخصية دي إنسان حقيقي، عاش أو عايش بجد؟", female: "هي بنت أو ست؟", human: "شكلها بني آدم؟", kid: "هي طفل أو طفلة؟", animal: "هي حيوان؟", alive: "عايشة لحد دلوقتي؟", eg: "الشخصية دي مصرية؟", arab: "هي من بلد عربي؟", us: "هي من أمريكا؟", eu: "هي من أوروبا؟",
    jp: "أصلها من اليابان؟", toon: "بنشوفها في كرتون؟", movie: "ليها فيلم مشهور؟", series: "بتظهر في مسلسل أو برنامج؟", tale: "أصلها من حكاية أو كتاب؟", game: "أصلها من لعبة فيديو؟", princess: "هي أميرة أو ملكة؟", ruler: "كانت بتحكم بلد؟", power: "عندها قوة خارقة؟", magic: "ليها علاقة بالسحر؟",
    villain: "هي شريرة؟", funny: "مشهورة إنها بتضحّك الناس؟", sing: "بتغني؟", act: "شغلها التمثيل؟", foot: "بتلعب كورة قدم؟", sport: "مشهورة بالرياضة؟", sci: "هي عالم أو مخترع؟", write: "بتكتب كتب أو شعر؟", war: "كانت بتقود جيش في الحروب؟", paint: "مشهورة بالرسم؟", space: "طلعت الفضاء؟",
    rich: "مشهورة بشركة كبيرة؟", old: "عاشت من أكتر من 100 سنة؟", anc: "من أكتر من ألف سنة؟", pharaoh: "من أيام الفراعنة؟", fly: "بتعرف تطير؟", yellow: "لونها أصفر؟", blue: "فيها لون أزرق باين؟", red: "بتلبس أحمر أو لونها أحمر؟", green: "فيها لون أخضر باين؟", pink: "فيها لون بمبي باين؟",
    black: "لونها أو لبسها أسود؟", white: "لونها أبيض؟", brown: "لونها بني؟", orange: "لونها برتقاني؟", blonde: "شعرها أصفر؟", beard: "عندها دقن أو شنب؟", glasses: "بتلبس نضارة؟", hat: "بتلبس حاجة على راسها؟", cape: "بتلبس عباية طايرة على ضهرها؟", mask: "بتلبس قناع؟", sword: "معاها سيف أو سلاح؟",
    robot: "هي روبوت؟", toy: "هي لعبة بتتحرك؟", car: "هي عربية؟", big: "حجمها كبير أوي؟", tiny: "حجمها صغير أوي؟", bald: "من غير شعر على راسها؟", sea: "عايشة في البحر؟", forest: "عايشة في الغابة؟", ice: "ليها علاقة بالتلج؟", duo: "ليها صاحب بيبقى معاها دايمًا؟", family: "بتظهر مع عيلتها؟",
    food: "مشهورة بأكلة بتحبها؟", dress: "بتلبس فستان؟", cat: "هي قطة أو من عيلة القطط؟", dog: "هي كلب؟", mouse: "هي فار؟", bird: "هي طائر؟", dino: "هي ديناصور أو تنين؟", bear: "هي دب؟", rabbit: "هي أرنب؟", pig: "هي خنزير؟", monster: "هي وحش أو كائن غريب؟", babies: "برنامجها للأطفال الصغيرين أوي؟",
    disney: "هي من أفلام ديزني؟", pixar: "من الأفلام اللي الألعاب والعربيات والأسماك بتتكلم فيها؟", hero: "بطل خارق بينقذ الناس؟", marvel: "من فريق أبطال مارفل؟", anime: "من كرتون أنمي؟", police: "بتحل ألغاز أو بتقبض على الحرامية؟", school: "بنشوفها في المدرسة؟", bw: "أفلامها أبيض وأسود؟",
    comedy: "بتمثل كوميدي؟", tv: "بتقدّم برامج؟", goalie: "بتقف في الجون؟", ahly: "لعبت في الأهلي؟", zamalek: "لعبت في الزمالك؟", barca: "لعبت في برشلونة؟", madrid: "لعبت في ريال مدريد؟", england: "لعبت في الدوري الإنجليزي؟", nobel: "خدت جايزة نوبل؟", twin: "ليها جناحات أو بتركب حاجة بتطير؟",
    lamp: "ليها علاقة بمصباح سحري أو بساط طاير؟", water: "بتقدر تعمل حاجات بالمية؟", hair: "مشهورة بشعرها الطويل أوي؟", shoe: "حكايتها فيها جزمة أو شبشب ضاع؟", sleep: "نامت نومة طويلة في الحكاية؟", nose: "مناخيرها مشهورة؟", ear: "ودانها كبيرة أوي؟", spin: "بتجري بسرعة رهيبة؟", web: "بتتسلق الحيطان؟",
    strong: "مشهورة إنها قوية أوي؟", lost: "حكايتها إنها تايهة أو بيدوّروا عليها؟", evil2: "بتحب تعمل مقالب؟", thief: "بتسرق؟", stage: "كانت بتغني على المسرح؟", modern: "أغانيها جديدة ومشهورة دلوقتي؟", trav: "مشهورة بالسفر والرحلات؟", puppet: "هي عروسة بيحركوها بالإيد؟", med: "دكتور؟",
    comp: "ليها علاقة بالكمبيوتر أو الموبايلات؟", light: "ليها علاقة بالكهربا؟", tenn: "بتلعب بالمضرب؟", box: "بتلعب ملاكمة أو مصارعة؟", swim: "بتسبح أو بتجري في الأولمبياد؟", bask: "بتلعب كورة سلة؟", dance: "مشهورة بالرقص؟", ninja: "نينجا أو بتتعارك بإيديها؟", star: "ليها نجمة أو علامة على صدرها؟",
    retired: "بطّلت لعب كورة خلاص؟", elder: "سنها أكبر من 60 سنة؟", oud: "بتعزف على العود؟", brazil: "من البرازيل؟", argent: "من الأرجنتين؟", france: "من فرنسا؟", action: "أفلامها أكشن وضرب؟", limby: "عملت شخصية اسمها اللمبي؟", saidi: "عملت دور صعيدي راح الجامعة الأمريكية؟", rizk: "مثلت في فيلم ولاد رزق؟", tito: "مثلت في فيلم تيتو؟", elephant: "مثلت في فيلم الفيل الأزرق؟", titanic: "مثلت في فيلم تايتانيك؟", face: "هي اللي عملت فيسبوك؟", ecar: "شركتها بتعمل عربيات كهربا؟", tatar: "كسبت التتار في عين جالوت؟", quds: "رجّعت القدس؟", pyramid: "بنت الهرم الأكبر؟", alexan: "إسكندرية متسمية على اسمها؟", rome: "كانت من روما؟", temple: "ليها معبد مشهور في الأقصر؟", bust: "مشهورة بتمثال لراسها بس؟", bird2: "بتجري ورا طائر سريع ومابتمسكوش؟", piano: "كانت بتعزف موسيقى من غير غُنا؟", deaf: "بقت مابتسمعش؟", rev19: "طالبت باستقلال مصر سنة 1919؟", lebanon: "من لبنان؟", hijab: "مشهورة بأدوار وأغاني من زمان، والبيت كله بيسمعها الصبح؟", rubber: "كسبت بطولة العالم في الإسكواش؟",
  };
  // («RE» = a real one of Egypt …: so nothing is written a hundred times)
  const SETS = { RE: "real human eg arab", RA: "real human arab", RU: "real human us", RW: "real human eu", R: "real human", T: "toon", TH: "toon human", TA: "toon animal", D: "toon movie disney", DH: "toon movie disney human tale", DP: "toon movie disney human tale female princess dress ?sing", X: "toon movie disney pixar", M: "movie human hero power marvel us ?toon" };
  const P = `
salah|محمد صلاح|Mohamed Salah|RE hair foot sport alive england beard rich?
hadary|عصام الحضري|Essam El Hadary|RE foot sport alive goalie ahly ?zamalek retired
aboutrika|محمد أبو تريكة|Mohamed Aboutrika|RE foot sport alive ahly ?tv retired
khatib|محمود الخطيب|Mahmoud El Khatib|RE foot sport alive ahly retired elder
shikabala|شيكابالا|Shikabala|RE foot sport alive zamalek
shenawy|محمد الشناوي|Mohamed El Shenawy|RE foot sport alive goalie ahly
zizo|زيزو|Ahmed Sayed Zizo|RE foot sport alive zamalek ahly
hossam|حسام حسن|Hossam Hassan|RE foot sport alive ahly zamalek family retired elder?
marmoush|عمر مرموش|Omar Marmoush|RE foot sport alive england
messi|ميسي|Lionel Messi|R foot sport alive barca beard argent
ronaldo|كريستيانو رونالدو|Cristiano Ronaldo|RW foot sport alive madrid england
neymar|نيمار|Neymar|R foot sport alive barca funny? brazil
mbappe|مبابي|Kylian Mbappé|RW foot sport alive madrid france
ramos|سيرجيو راموس|Sergio Ramos|RW foot sport alive madrid beard retired?
buffon|بوفون|Gianluigi Buffon|RW foot sport alive goalie retired
maradona|مارادونا|Diego Maradona|R foot sport barca retired argent
pele|بيليه|Pelé|R foot sport retired brazil
zidane|زين الدين زيدان|Zinedine Zidane|RW foot sport alive madrid bald retired france
haaland|هالاند|Erling Haaland|RW foot sport alive england blonde hair
clay|محمد علي كلاي|Muhammad Ali|RU sport box strong
tyson|مايك تايسون|Mike Tyson|RU sport box strong alive beard elder
jordan|مايكل جوردن|Michael Jordan|RU sport bask alive bald elder
lebron|ليبرون جيمس|LeBron James|RU sport bask alive beard
bolt|يوسين بولت|Usain Bolt|R sport swim spin alive
phelps|مايكل فيلبس|Michael Phelps|RU sport swim water? alive
federer|فيدرر|Roger Federer|RW sport tenn alive
serena|سيرينا ويليامز|Serena Williams|RU sport tenn female alive family strong
ons|أُنس جابر|Ons Jabeur|RA sport tenn female alive
sherbini|نور الشربيني|Nour El Sherbini|RE sport tenn female alive rubber
feryal|فريال أشرف|Feryal Abdelaziz|RE sport ninja female alive
rock|ذا روك|Dwayne Johnson|RU sport box act movie alive bald strong action
umm|أم كلثوم|Umm Kulthum|RE sing stage female dress glasses act? bw? elder oud?
halim|عبد الحليم حافظ|Abdel Halim Hafez|RE sing stage act movie bw
wahab|محمد عبد الوهاب|Mohammed Abdel Wahab|RE sing stage act movie bw glasses hat? elder oud piano?
fairuz|فيروز|Fairuz|RA sing stage female alive elder lebanon hijab
farid|فريد الأطرش|Farid al-Atrash|RE sing stage act movie bw oud
warda|وردة|Warda Al-Jazairia|RA sing stage female act?
diab|عمرو دياب|Amr Diab|RE sing alive modern elder
hamaki|محمد حماقي|Mohamed Hamaki|RE sing alive modern
tamer|تامر حسني|Tamer Hosny|RE sing alive modern act movie comedy
sherine|شيرين|Sherine|RE sing alive modern female
mounir|محمد منير|Mohamed Mounir|RE sing alive act? hair? elder
nancy|نانسي عجرم|Nancy Ajram|RA sing alive modern female dress lebanon
kadim|كاظم الساهر|Kadim Al Sahir|RA sing alive stage elder oud?
jackson|مايكل جاكسون|Michael Jackson|RU sing dance modern? hat
taylor|تايلور سويفت|Taylor Swift|RU sing female modern alive blonde dress
shakira|شاكيرا|Shakira|R sing female modern alive blonde dance
beyonce|بيونسيه|Beyoncé|RU sing female modern alive dance
bieber|جاستن بيبر|Justin Bieber|R sing modern alive
adele|أديل|Adele|RW sing female modern alive
bts|بي تي إس|BTS|R sing modern alive dance family?
adel|عادل إمام|Adel Emam|RE act alive movie series comedy funny stage? elder
ismail|إسماعيل ياسين|Ismail Yassine|RE act movie comedy funny bw nose? 
faten|فاتن حمامة|Faten Hamama|RE act movie bw female dress
soad|سعاد حسني|Soad Hosny|RE act movie female sing dance
sharif|عمر الشريف|Omar Sharif|RE act movie bw beard elder
zaki|أحمد زكي|Ahmed Zaki (actor)|RE act movie
moharram|فؤاد المهندس|Fouad el-Mohandes|RE act movie comedy funny bw glasses stage?
madbouly|عبد المنعم مدبولي|Abdel Moneim Madbouly|RE act movie comedy funny series elder
samir|سمير غانم|Samir Ghanem|RE act movie comedy funny series glasses family elder
donia|دنيا سمير غانم|Donia Samir Ghanem|RE act movie comedy series female sing alive family modern
yousra|يسرا|Youssra|RE act movie series female alive elder
mona|منى زكي|Mona Zaki|RE act movie series female alive
yasmin|ياسمين عبد العزيز|Yasmin Abdulaziz|RE act movie series female alive comedy funny
nelly|نيللي كريم|Nelly Karim|RE act movie series female alive dance elephant
helmy|أحمد حلمي|Ahmed Helmy|RE act movie alive comedy funny tv?
mekky|أحمد مكي|Ahmed Mekky (actor)|RE act movie series alive comedy funny sing hair
henedy|محمد هنيدي|Mohamed Henedi|RE act movie series alive comedy funny tiny? saidi
saad|محمد سعد|Mohamed Saad|RE act movie alive comedy funny limby
ezz|أحمد عز|Ahmed Ezz (actor)|RE act movie series alive action rizk
sakka|أحمد السقا|Ahmed El Sakka|RE act movie series alive ninja? action tito
karim|كريم عبد العزيز|Karim Abdel Aziz|RE act movie series alive action? elephant
ramadan|محمد رمضان|Mohamed Ramadan (actor)|RE act movie series alive sing modern action
yfakh|يحيى الفخراني|Yehia El-Fakharany|RE act series alive med elder
ramez|رامز جلال|Ramez Galal|RE act movie series alive tv evil2 comedy funny
youssef|باسم يوسف|Bassem Youssef|RE tv series alive med comedy funny
chaplin|شارلي شابلن|Charlie Chaplin|RW act movie comedy funny bw beard hat
bean|مستر بين|Mr. Bean|human eu series movie comedy funny act toon? toy? car?
laurel|لوريل وهاردي|Laurel and Hardy|RU act movie comedy funny bw duo hat
smith|ويل سميث|Will Smith|RU act movie series alive comedy sing
dicaprio|ليوناردو دي كابريو|Leonardo DiCaprio|RU act movie alive titanic
cruise|توم كروز|Tom Cruise|RU act movie alive twin? action
chan|جاكي شان|Jackie Chan|R act movie alive ninja comedy funny toon? elder action
brucelee|بروس لي|Bruce Lee|R act movie ninja sport? action
watson|إيما واتسون|Emma Watson|RW act movie female alive
naguib|نجيب محفوظ|Naguib Mahfouz|RE write nobel glasses elder
taha|طه حسين|Taha Hussein|RE write glasses elder
shawqi|أحمد شوقي|Ahmed Shawqi|RE write beard
tawfik|أحمد خالد توفيق|Ahmed Khaled Tawfik|RE write med glasses bald
hafiz|حافظ إبراهيم|Hafez Ibrahim|RE write beard hat
jahin|صلاح جاهين|Salah Jahin|RE write paint act?
zuweil|أحمد زويل|Ahmed Zewail|RE sci nobel
yacoub|مجدي يعقوب|Magdi Yacoub|RE med sci alive glasses elder
mosharafa|مصطفى مشرفة|Ali Moustafa Mosharafa|RE sci
mahmoud|مصطفى محمود|Mostafa Mahmoud|RE write med tv glasses series
sinai|ابن سينا|Avicenna|R sci med write old anc beard hat
haytham|ابن الهيثم|Ibn al-Haytham|RA sci write old anc beard hat
khwarizmi|الخوارزمي|Al-Khwarizmi|R sci write old anc beard hat comp?
battuta|ابن بطوطة|Ibn Battuta|RA trav write old beard hat
firnas|عباس بن فرناس|Abbas ibn Firnas|RA sci fly old anc beard twin
einstein|أينشتاين|Albert Einstein|RW sci nobel beard hair? us?
newton|نيوتن|Isaac Newton|RW sci old food hair
edison|إديسون|Thomas Edison|RU sci light rich?
tesla|نيكولا تسلا|Nikola Tesla|RW sci light beard
curie|ماري كوري|Marie Curie|RW sci nobel female france?
galileo|جاليليو|Galileo Galilei|RW sci old beard
davinci|ليوناردو دافنشي|Leonardo da Vinci|RW paint sci old beard hat
hawking|ستيفن هوكينج|Stephen Hawking|RW sci write glasses elder
darwin|داروين|Charles Darwin|RW sci write old beard trav
wright|الأخوين رايت|Wright brothers|RU sci fly twin duo family beard
vangogh|فان جوخ|Vincent van Gogh|RW paint old beard ear? 
picasso|بيكاسو|Pablo Picasso|RW paint bald
shakespeare|شكسبير|William Shakespeare|RW write old beard
rowling|جي كي رولينج|J. K. Rowling|RW write female alive magic?
mozart|موزارت|Wolfgang Amadeus Mozart|RW old hair kid? piano
beethoven|بيتهوفن|Ludwig van Beethoven|RW old hair piano deaf
gates|بيل جيتس|Bill Gates|RU rich comp alive glasses elder
jobs|ستيف جوبز|Steve Jobs|RU rich comp glasses beard
musk|إيلون ماسك|Elon Musk|RU rich comp? space? alive car? ecar
zuckerberg|مارك زوكربيرج|Mark Zuckerberg|RU rich comp alive face
disneyw|والت ديزني|Walt Disney|RU rich paint beard movie
armstrong|نيل أرمسترونج|Neil Armstrong|RU space
gagarin|يوري جاجارين|Yuri Gagarin|RW space
columbus|كريستوفر كولومبوس|Christopher Columbus|RW trav old hat sea?
nasser|جمال عبد الناصر|Gamal Abdel Nasser|RE ruler
sadat|أنور السادات|Anwar Sadat|RE ruler nobel beard war?
naguibm|محمد نجيب|Mohamed Naguib|RE ruler hat
zaghloul|سعد زغلول|Saad Zaghloul|RE hat beard old? rev19
farouk|الملك فاروق|Farouk of Egypt|RE ruler princess? hat beard
maali|محمد علي باشا|Muhammad Ali of Egypt|R eu ruler old beard hat war sword eg?
saladin|صلاح الدين الأيوبي|Saladin|R arab ruler war old sword beard hat movie series? quds
qutuz|قطز|Qutuz|R eg? arab? ruler war old sword beard hat movie tatar
shagar|شجر الدر|Shajar al-Durr|R eg? arab? ruler female princess old 
harun|هارون الرشيد|Harun al-Rashid|RA ruler old anc tale beard hat
cleopatra|كليوباترا|Cleopatra|RE ruler female princess old anc pharaoh dress movie arab?
tut|توت عنخ آمون|Tutankhamun|RE ruler old anc pharaoh kid hat mask arab?
ramses|رمسيس التاني|Ramesses II|RE ruler old anc pharaoh war hat big? temple
hatshepsut|حتشبسوت|Hatshepsut|RE ruler female princess old anc pharaoh hat temple
nefertiti|نفرتيتي|Nefertiti|RE female princess old anc pharaoh hat ?ruler bust
khufu|خوفو|Khufu|RE ruler old anc pharaoh hat? big? pyramid
akhenaten|إخناتون|Akhenaten|RE ruler old anc pharaoh hat family?
napoleon|نابليون|Napoleon|RW ruler war old hat sword tiny? france
alexander|الإسكندر الأكبر|Alexander the Great|RW ruler war old anc sword alexan
caesar|يوليوس قيصر|Julius Caesar|RW ruler war old anc sword rome
genghis|جنكيز خان|Genghis Khan|R ruler war old beard hat sword
gandhi|غاندي|Mahatma Gandhi|R bald glasses beard elder
mandela|نيلسون مانديلا|Nelson Mandela|R ruler nobel elder
elizabeth|الملكة إليزابيث|Elizabeth II|RW ruler female princess hat dress elder
diana|الأميرة ديانا|Diana, Princess of Wales|RW female princess blonde dress
lincoln|أبراهام لينكولن|Abraham Lincoln|RU ruler old beard hat
helenk|هيلين كيلر|Helen Keller|RU write female deaf
malala|ملالا|Malala Yousafzai|R female nobel write alive hat
antara|عنترة بن شداد|Antarah ibn Shaddad|RA war? write old anc sword strong tale
mutanabbi|المتنبي|Al-Mutanabbi|RA write old anc beard hat sword
juha|جحا|Nasreddin|human tale funny beard hat duo animal? toon? arab? old
bogy|بوجي|Bougy and Tamtam|puppet toon? series eg arab duo hat? funny ?human kid?
bakkar|بكار|Bakkar|TH kid eg arab series duo family school hat?
abla|أبلة فاهيتا|Abla Fahita|puppet eg arab female series tv funny family human? 
sinbad|سندباد|Sinbad the Sailor|human toon tale arab sea trav anime? hat sword series
aladdin|علاء الدين|Aladdin (Disney character)|DH arab magic? lamp duo hat? thief sing?
jasmine|ياسمين|Jasmine (Aladdin)|DP arab lamp cat? blue hair
genie|الجني|Genie (Disney)|toon movie disney tale magic power blue funny lamp fly big? beard monster?
jafar|جعفر|Jafar (Aladdin)|DH arab villain magic hat beard lamp? bird? red black
alibaba|علي بابا|Ali Baba and the Forty Thieves|human tale arab thief hat toon? movie?
shahrazad|شهرزاد|Scheherazade|human tale arab female princess dress
cinderella|سندريلا|Cinderella (Disney character)|DP shoe magic blue blonde mouse?
snow|بياض التلج|Snow White (Disney character)|DP sleep food magic? family? forest black?
aurora|الأميرة النايمة|Aurora (Sleeping Beauty)|DP sleep magic pink blonde
belle|بيل|Belle (Beauty and the Beast)|DP yellow? glasses? brown? france?
beast|الوحش|Beast (Beauty and the Beast)|D tale monster magic big strong brown princess?
ariel|أريل|Ariel (The Little Mermaid)|toon movie disney tale female princess sing sea red green water? human? swim? hair
rapunzel|رابونزل|Rapunzel (Tangled)|DP hair blonde magic power pink?
elsa|إلسا|Elsa (Frozen)|DP ice power magic blue blonde family ruler hair
anna|آنا|Anna (Frozen)|DP ice family red? orange? cape
olaf|أولاف|Olaf (Frozen)|D ice white funny nose sing? toy? 
moana|موانا|Moana (character)|toon movie disney human female princess sea water trav hair sing
mulan|مولان|Mulan (Disney character)|DH female war sword ninja princess? green? 
tiana|تيانا|Tiana (The Princess and the Frog)|DP green animal? food black?
merida|ميريدا|Merida (Brave)|DP red orange hair pixar? sword bear? family green
tinker|تينكر بيل|Tinker Bell|D tale female tiny fly magic twin green blonde dress human?
peter|بيتر بان|Peter Pan (character)|DH kid fly green hat sword magic
hook|كابتن هوك|Captain Hook|DH villain sword hat beard red sea thief
mickey|ميكي ماوس|Mickey Mouse|TA mouse disney ear black red funny duo series movie? babies?
minnie|ميني ماوس|Minnie Mouse|TA mouse disney ear female dress black red? pink? duo series
donald|بطوط|Donald Duck|TA bird disney white blue hat funny family series
goofy|بندق|Goofy|TA dog disney funny hat ear? series duo green? orange?
scrooge|عم دهب|Scrooge McDuck|TA bird disney rich glasses hat family white red? series
pluto|بلوتو|Pluto (Disney)|TA dog disney yellow orange? duo series
pooh|ويني الدبدوب|Winnie-the-Pooh (Disney character)|TA bear disney tale yellow red food toy forest duo movie series babies?
tigger|نمور|Tigger|TA cat disney tale orange toy forest duo
dumbo|دامبو|Dumbo|TA movie disney ear fly big? kid blue?
bambi|بامبي|Bambi (character)|TA movie disney tale forest kid brown
simba|سيمبا|Simba|TA movie disney cat ruler family forest? sing? orange yellow kid?
timon|تيمون|Timon (The Lion King)|TA movie disney duo funny food forest sing
pumba|بومبا|Pumbaa|TA movie disney duo pig funny food big brown forest
mowgli|ماوكلي|Mowgli|DH kid forest animal? hair black? anime?
baloo|بالو|Baloo|TA movie disney tale bear forest big funny sing
tarzan|طرزان|Tarzan|DH forest hair strong animal?
pinocchio|بينوكيو|Pinocchio (Disney character)|D tale nose kid toy puppet magic hat human?
stitch|ستيتش|Stitch (Lilo & Stitch)|D monster blue ear evil2 funny animal? space? duo family
maleficent|ماليفيسنت|Maleficent|DH female villain magic black fly twin? hat dress
cruella|كرويلا|Cruella de Vil|DH female villain black white thief dog? rich?
mirabel|ميرابيل|Mirabel Madrigal|D human female kid? glasses family magic dress sing green?
buzz|باز يطير|Buzz Lightyear|X toy space fly? twin duo green white human? hat star?
woody|وودي|Woody (Toy Story)|X toy hat duo human? brown? star yellow?
nemo|نيمو|Nemo (Finding Nemo)|X TA sea orange kid lost tiny family white
dory|دوري|Dory (Finding Nemo)|X TA sea blue female duo funny lost yellow?
mcqueen|برق بنزين|Lightning McQueen|X car red spin sport duo
mater|ماطر|Mater (Cars)|X car brown funny duo
sully|شلبي سوليفان|James P. Sullivan|X monster blue big duo green? 
mike|مارد وشوشني|Mike Wazowski|X monster green duo funny tiny? bald
remy|الفار الطباخ رمسي|Ratatouille (film)|X TA mouse food tiny blue? eu family? france
walle|وول إي|WALL-E (character)|X robot space yellow? duo
incred|مستر إنكريدبل|Mr. Incredible|X human hero power strong red family mask black? star big
joy|فرح من فيلم قلبًا وقالبًا|Joy (Inside Out)|X female yellow blue funny dress human? 
baymax|بيماكس|Baymax|D robot white big hero duo med red? fly
judy|جودي هوبس|Judy Hopps|TA movie disney rabbit police female duo ear blue
sponge|سبونج بوب|SpongeBob SquarePants (character)|T sea yellow funny food duo series movie brown? hat? 
patrick|بسيط|Patrick Star|T sea pink funny duo series animal? star? movie? bald
squid|شفيق|Squidward Tentacles|T sea green? blue? nose bald series animal? funny
krabs|مستر سلطع|Mr. Krabs|T sea red rich food series animal? 
tom|توم|Tom Cat|TA cat duo funny series blue? black? evil2
jerry|جيري|Jerry Mouse|TA mouse duo funny series tiny brown evil2 food
bugs|باجز باني|Bugs Bunny|TA rabbit funny food ear evil2 series white? 
tweety|تويتي|Tweety|TA bird yellow tiny funny series cat? duo
coyote|القيوط|Wile E. Coyote and the Road Runner|TA funny series brown spin? duo dog? food? bird2
panther|النمر الوردي|Pink Panther (character)|TA cat pink funny series police? evil2
scooby|سكوبي دو|Scooby-Doo (character)|TA dog brown police food duo funny series movie?
popeye|باباي|Popeye|TH strong food sea hat funny series power beard? 
garfield|جارفيلد|Garfield (character)|TA cat orange food funny series movie duo? tale?
doraemon|عبقور|Doraemon (character)|T anime jp robot cat blue series school duo movie? fly? 
pikachu|بيكاتشو|Pikachu|T anime jp game yellow light power monster tiny duo series movie? ear animal? mouse?
ash|آش|Ash Ketchum|TH anime jp kid hat duo series trav red? 
goku|جوكو|Goku|TH anime jp power fly strong ninja hair? orange hero? family series
naruto|ناروتو|Naruto Uzumaki|TH anime jp ninja power blonde orange food series kid? school?
conan|المحقق كونان|Conan Edogawa|TH anime jp police glasses kid blue red? school series
luffy|لوفي|Monkey D. Luffy|TH anime jp sea hat power red food series thief? trav
majid|كابتن ماجد|Captain Tsubasa|TH anime jp foot sport kid school series
grendizer|جرندايزر|UFO Robot Grendizer|T anime jp robot fly space big hero sword series twin
moon|سيلور مون|Sailor Moon (character)|TH anime jp female power magic hair blonde hero school series cat? 
heidi|هايدي|Heidi, Girl of the Alps|TH anime jp? female kid tale eu family series ice?
sally|سالي|Princess Sarah|TH anime jp female kid tale school dress series princess? rich?
totoro|توتورو|My Neighbor Totoro|T anime jp movie forest big monster ear animal? white?
kitty|هالو كيتي|Hello Kitty|TA jp cat female white red pink babies? series toy? 
mario|سوبر ماريو|Mario|human game jp hat beard red funny duo family movie toon? hero? blue
luigi|لويجي|Luigi|human game jp hat beard green duo family movie toon?
peach|الأميرة بيتش|Princess Peach|human game jp female princess pink blonde dress movie lost toon?
sonic|سونيك|Sonic the Hedgehog (character)|T game jp animal blue spin movie series hero? power
pacman|باك مان|Pac-Man (character)|game jp yellow food bald toon?
steve|ستيف بتاع ماينكرافت|Minecraft|game human blue sword movie? beard?
angry|الطيور الغاضبة|Angry Birds|T game bird red fly? movie animal eu bald?
peppa|بيبا بيج|Peppa Pig|TA pig female pink red family babies kid dress series eu
george|جورج أخو بيبا|George Pig|TA pig pink blue family babies kid series eu dino? tiny?
dora|دورا|Dora the Explorer (character)|TH female kid trav babies duo pink series animal?
boots|موزو القرد|Dora the Explorer|TA babies duo red series forest? trav
masha|ماشا|Masha and the Bear|TH female kid pink babies duo funny evil2 forest series eu hat tale? blonde?
bearm|الدب صاحب ماشا|Masha and the Bear|TA bear brown big babies duo forest series eu 
bluey|بلوي|Bluey (character)|TA dog blue female kid family babies series
chase|تشيس من فريق الدوريات|Chase (PAW Patrol)|TA dog police hat blue babies hero series movie kid? brown
barney|بارني|Barney (Barney & Friends)|dino babies sing puppet? series toy? big us animal
elmo|إلمو|Elmo|puppet red babies series monster us kid? toon?
teletub|تيليتابيز|Teletubbies|babies series tv? monster funny family? eu puppet? yellow? green? red?
tomthomas|توماس القطر|Thomas the Tank Engine|T blue babies series car? duo tale eu
caillou|كايو|Caillou|TH kid bald family babies yellow blue series
johnny|جوني|Johny Johny Yes Papa|TH kid family babies food sing
babyshark|بيبي شارك|Baby Shark|TA sea yellow sing family babies kid fish?
cocomelon|جي جي بتاع كوكوميلون|Cocomelon|TH kid sing family babies series blonde? 
ben10|بن تن|Ben Tennyson|TH kid power hero green monster? series us brown?
gumball|غامبول|The Amazing World of Gumball|TA cat blue funny family school series kid
simpson|هومر سيمبسون|Homer Simpson|TH yellow bald funny family food series movie us beard?
powerpuff|بلوسوم من فتيات القوة|Blossom (The Powerpuff Girls)|TH female kid power fly hero red orange pink family series hair school
bubbles|بابلز من فتيات القوة|Bubbles (The Powerpuff Girls)|TH female kid power fly hero blonde blue family series school
dexter|دكستر|Dexter's Laboratory|TH kid sci glasses orange family series robot?
johnnyb|جوني برافو|Johnny Bravo|TH blonde glasses black strong funny series
ladybug|الدعسوقة|Miraculous: Tales of Ladybug & Cat Noir|TH female hero power mask red black school series duo eu blue? magic france
catnoir|القط الأسود|Cat Noir|TH hero power mask black blonde school series duo eu cat? magic france
barbie|باربي|Barbie|human female toy blonde pink dress movie toon us princess?
minion|مينيون|Minions (Despicable Me)|T movie yellow funny glasses tiny food evil2 blue bald duo family?
gru|جرو|Gru|TH movie villain? bald nose black family funny thief
shrek|شريك|Shrek (character)|T movie tale green monster big funny duo strong bald family?
donkey|الحمار صاحب شريك|Donkey (Shrek)|TA movie tale funny duo ear sing
puss|القط أبو جزمة|Puss in Boots (Shrek)|TA cat movie tale hat sword orange funny shoe?
po|بو من كونغ فو باندا|Po (Kung Fu Panda)|TA bear movie ninja food big funny black white family?
alex|أليكس الأسد|Madagascar (2005 film)|TA cat movie duo dance orange funny
skipper|بطاريق مدغشقر|The Penguins of Madagascar|TA bird movie series black white funny ice? duo tiny evil2
manny|ماني الماموث|Ice Age (2002 film)|TA movie ice big brown family duo
scrat|السنجاب بتاع العصر الجليدي|Scrat|TA movie ice food tiny funny brown lost?
hiccup|توثلس التنين|Toothless (How to Train Your Dragon)|T movie tale dino fly twin black duo animal? green?
bossbaby|بيبي بوس|The Boss Baby|TH movie kid black tiny funny family blonde rich? 
smurf|سنفور|The Smurfs|T blue white hat tiny family forest series movie tale? magic? eu funny
smurfette|سنفورة|Smurfette|T blue white hat tiny female blonde dress family forest series movie eu
gargamel|شرشبيل|Gargamel|TH villain magic bald? black nose cat? series movie eu
turtles|سلاحف النينجا|Teenage Mutant Ninja Turtles|TA ninja green sword mask hero family food series movie strong
transform|أوبتيموس برايم|Optimus Prime|T robot car big red blue hero movie series strong sword
superman|سوبرمان|Superman|human hero power fly strong cape blue red star movie us toon? space?
batman|باتمان|Batman|human hero mask cape black movie us rich star police? car? toon? ninja?
robin|روبن صاحب باتمان|Robin (character)|human hero mask cape red green duo movie us toon? kid? star
joker|الجوكر|Joker (character)|human villain funny? green white movie us evil2 
wonder|ووندر وومان|Wonder Woman|human hero female power strong sword princess red blue movie us star? fly?
flash|فلاش|Flash (DC Comics character)|human hero power spin red mask movie series us star light?
aquaman|أكوامان|Aquaman|human hero power sea water hair beard ruler movie us green? orange? sword?
spider|سبايدر مان|Spider-Man|M web mask red blue school star
iron|أيرون مان|Iron Man|M fly mask red yellow rich sci beard robot? power?
hulk|هالك|Hulk|M green big strong monster sci?
captain|كابتن أمريكا|Captain America|M star strong blue red war? mask?
thor|ثور|Thor (Marvel Comics)|M fly light cape blonde hair beard strong sword? family red
widow|بلاك ويدو|Black Widow (Natasha Romanova)|movie human hero marvel female black red ninja us sword?
panther2|بلاك بانثر|Black Panther (character)|M mask black ruler cat? 
strange|دكتور سترينج|Doctor Strange|M magic cape red beard med fly
thanos|ثانوس|Thanos|movie marvel villain power big strong bald space monster? ?human
wolverine|وولفرين|Wolverine (character)|M strong beard yellow? sword? hair?
venom|فينوم|Venom (character)|movie marvel monster black big power web? villain? strong
harry|هاري بوتر|Harry Potter (character)|human movie tale magic glasses school kid eu fly? 
hermione|هيرميون|Hermione Granger|human movie tale magic school female kid eu hair?
voldemort|فولدمورت|Lord Voldemort|human? movie tale magic villain bald nose eu black
dumbledore|دمبلدور|Albus Dumbledore|human movie tale magic beard glasses hair hat school eu white
gandalf|جاندالف|Gandalf|human movie tale magic beard hat hair white sword
gollum|جولوم|Gollum|movie tale monster bald thief? tiny food? 
vader|دارث فيدر|Darth Vader|human movie villain mask cape black space sword power us hat
yoda|يودا|Yoda|movie green tiny space sword power ear monster us puppet? old?
jack|جاك سبارو|Jack Sparrow|human movie sea thief sword beard hat hair funny us disney?
bond|جيمس بوند|James Bond|human movie tale eu police? sword black? car? action
sherlock|شارلوك هولمز|Sherlock Holmes|human tale movie series police duo hat eu
indiana|إنديانا جونز|Indiana Jones (character)|human movie hat trav us brown? action
kingkong|كينج كونج|King Kong|movie animal monster big strong black forest us
godzilla|جودزيلا|Godzilla|movie dino monster big jp power green? black? animal? fire?
et|إي تي|E.T. the Extra-Terrestrial|movie monster space bald lost duo us brown fly?
kevin|كيفن من وحدي في المنزل|Kevin McCallister|human movie kid blonde funny evil2 lost us family ice?
wednesday|وينزداي|Wednesday Addams|human female kid series movie black school family us hair dress
eleven|إلفن من سترينجر ثينجز|Eleven (Stranger Things)|human female kid series power bald? school us
robinhood|روبن هود|Robin Hood|human tale movie thief green hat sword forest eu toon?
redhood|ليلى ذات الرداء الأحمر|Little Red Riding Hood|human tale female kid red hat forest cape food? toon?
wolf|الديب بتاع ليلى|Big Bad Wolf|animal tale villain forest dog? brown? food big? toon?
alice|أليس في بلاد العجايب|Alice (Alice's Adventures in Wonderland)|human tale female kid blonde dress blue movie disney? toon lost magic? eu
dracula|دراكولا|Count Dracula|human? tale movie villain monster cape black fly eu
frank|فرانكشتاين|Frankenstein's monster|tale movie monster green big strong eu
santa|بابا نويل|Santa Claus|human tale beard red white hat fly? ice big? twin
gulliver|جاليفر|Lemuel Gulliver|human tale big trav sea eu toon?
quixote|دون كيشوت|Don Quixote|human tale sword beard eu funny hat duo
hercules|هرقل|Hercules|human tale strong power hero? anc sword toon? movie beard? eu
zorro|زورو|Zorro|human movie mask black cape sword hat series hero? tale
dinot|تي ركس|Tyrannosaurus|animal dino big movie monster? strong old anc
laika|الكلبة لايكا|Laika|real animal dog space female 
sphinx|أبو الهول|Great Sphinx of Giza|eg arab? old anc pharaoh big cat? nose lost? human? 
`.trim().split("\n").map((l) => { const [id, name, wiki, tags] = l.split("|"), a = {}; for (const t of tags.trim().split(/\s+/)) for (const k of (SETS[t] || t).split(" ")) { const q = /\?/.test(k), key = k.replace("?", ""); if (!Q[key]) { if (key !== "fish" && key !== "fire") throw new Error("genie: " + id + " " + key); continue; } if (a[key] === 1) continue; a[key] = q ? .5 : 1; } return { id, name, wiki, a }; });
  // other names, as flat words
  const NAMES = { salah: "مو صلاح|صلاح", ronaldo: "رونالدو|كريستيانو", messi: "ليونيل ميسي", umm: "الست|ام كلثوم", halim: "عبد الحليم|العندليب", mickey: "ميكي", minnie: "ميني", sponge: "سبونج بوب", patrick: "باتريك|بسيط", snow: "سنو وايت|بياض الثلج", aurora: "الجميله النائمه|الاميره النائمه|اورورا", rapunzel: "ربانزل|روبانزل", elsa: "السا|ايلسا", anna: "انا اخت السا|انا من فروزن", mcqueen: "ماكوين|لايتنينج ماكوين", superman: "سوبر مان", batman: "بات مان|الرجل الوطواط", spider: "سبيدر مان|الرجل العنكبوت|سبايدرمان", mario: "ماريو", conan: "كونان", majid: "الكابتن ماجد", peppa: "بيبا", ladybug: "ليدي باج|مارينيت", catnoir: "كات نوار|ادريان", genie: "جني علاء الدين", sphinx: "ابو الهول", einstein: "اينشتاين|انشتاين", tut: "توت عنخ امون", pooh: "ويني ذا بو|الدب ويني", smurf: "السنافر|سنفور", minion: "المينيونز|مينيونز", hiccup: "توثلس", turtles: "سلحفاه النينجا", doraemon: "دورايمون", sully: "سولي|شلبي", mike: "مايك وازوسكي", remy: "ريمي|راتاتوي", robinhood: "روبن هود", redhood: "ليلي والديب|ذات الرداء الاحمر", skipper: "البطاريق", po: "كونغ فو باندا|كونج فو باندا", squid: "سكويدوارد", krabs: "مستر كرابس|سلطع", simba: "سيمبا|الاسد الملك", scrooge: "دهب", goofy: "جوفي", chase: "باو باترول|فريق الدوريات", moon: "سيلر مون", walle: "والي", sinbad: "السندباد", adel: "الزعيم", henedy: "هنيدي", helmy: "حلمي", mekky: "مكي|الكبير اوي", ramez: "رامز", simpson: "سيمبسون|هومر" };
  W.FaridaGenieBook = { Q, P, NAMES };
})(typeof window === "undefined" ? globalThis : window);
