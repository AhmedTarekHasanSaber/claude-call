# التابلت: الألعاب والحكايات والأولاد

## من ««فريدة» on the tablet» في الدفتر القديم

### 24.27
24.27 (versionCode 49, night of Dec 21): her hand games with NO internet. /farida/think answers «حجرة ورقة مقص» /
«كام صباع» with {text: "", tool: rps | count_fingers}; the tablet (talk.js `LOCAL_TOOLS`) plays it on its own and
shows + says (the tablet's voice, never while silent) the game's own short line (`say` in rps.js results). Only
these local tools ever run from the house's answer. Tests test_farida2 think_games_offline, build9_ui I5b.
And «استغماية» (Gemini tool `hide_seek`, rps.js `hide`, also with no internet): her eyes shut while she counts to
ten big on her screen, «جاهز ولا لأ؟ جاية!», then she looks side to side up to 90 s; a face in front of her
(Faces.here) = «لقيتك!» (joy + confetti; told to her if the talk is still open), else «استخبيت حلو أوي!». Looks and
words on the screen only. Tests touch_ui 20, voice_ui (her tools), test_farida2.
Review fixes (cycle 23): an offline game leaves a plain model line in the written history (never a call with no
answer: Gemini refused the next ask); hide and seek stops quietly when she sleeps / the screen goes off / rps end,
finds him only after he was out of her sight («لسه شايفاك! استخبى بجد» if he never hid), and «لقيتك» goes only
into the same talk that asked for the game, never a gated one. Tests touch_ui 20, build9_ui I5b.
Cycle 25: she leans her head with his (gaze.js `roll` / `tfeed`, `Face.lean`): his head held leaning over 15° (3 of
4 looks in 1.6 s) = her whole face leans the mirror way (×0.8, at most .3 rad, eased), straight again when he
straightens or after 6 s; 10 s between two; looks only. `fc gz` = glances.leans, insights `lean`. touch_ui also
checks that every heartbeat key the NAS takes (_FARIDA_TK / _FARIDA_FC) is really sent: a «//» comment put in the
middle of a heartbeat line once hid all the keys after it. Tests gaze_test, touch_ui 16b.
Cycle 26 (the NAS, no internet and no Dynabook): «احكيلي حدوتة» = one of five short stories of hers (Egyptian,
«توتة توتة خلصت الحدوتة»); «فزورة» = a riddle; his next words: right = «برافو», «معرفش» = the answer, another
question = that question, wrong = «لأ، قربت» + the answer; «اه / يلا» after «عايز فزورة تانية؟» = the next one,
never the same twice. «احكيلي عن …» still goes to the model. test_farida2 think_stories_riddles.
Cycle 27 (build 50): his phone's switch «تقلّدك» (tune `mirror`, default on) stops her glances where he looks and
her head leans (Gaze.on). Tests touch_ui 16c, farida_ins_ui, test_farida2.
Cycle 28: «العبي معاهم» on his phone (farida_act `game`, arg hide | count): hide and seek or counting fingers starts
on her screen (looks and words, no talk opened); refused while she is asleep or a game is on. touch_ui 21.
Review fixes (cycle 29): after a riddle «لا / مش عايز / خلاص» = «ماشي»; his question («… كام؟») is that question,
never judged as an answer; «آه / أيوه» with their hamza work (`_farida_norm`); hide and seek also stops when she is
put to sleep (Talk.S.asleep), and a newer game ends the older one cleanly (`hideRun`).
Cycle 30: with no internet she answers by herself on the tablet (talk.js `localAnswer`): prayer times (prayer.js,
never sent to the house, it doesn't know them), and when the house doesn't answer either, the time and the date
(`oby` = tablet). Anything else still goes to the house. build9_ui I5c.
Cycle 31: one open palm held up in front of her (3 looks within 1.2 s each): her eyes follow it (Gaze.palms, from
the shush tick's palms; the image's left = the screen's right); two palms (a wave / peekaboo) or none: nothing.
Under «تقلّدك». `fc gz` = glances.leans.follows; insights `follow`. touch_ui 16d.
Cycle 32: «اعملي وشوش» with no internet = the house names make_faces and she does it (a LOCAL_TOOL). build9_ui I5b.
Cycle 33: «العبي معاهم» also has «حجرة ورقة مقص» (game rps: one round on her screen). touch_ui 21.
Cycle 34: the tablet held tilted (~20°, 0.6 s; devicemotion, mapped to the screen by its angle): her eyes slide to
the lower side, as if they had weight; upright on her stand nothing. Looks only. touch_ui 16e.
Cycle 35: his phone shows «ردّت من غير نت» (asked · answered · from the tablet itself · aloud): `tk ofl` =
asked.ok.said.mine, insights `offline`. farida_ins_ui, test_farida2.
Review fixes (cycle 36): a prayer word answers prayer times only alone or with a time cue (امتى / الساعة / فاضل /
أذان / صلاة / مواعيد; «للمغرب», «عالمغرب» read too), never «عاصمة المغرب» or «عملت العشا»; «كل» only as a word;
`ofl` «asked» counts in houseAsk; the tablet's tilt never moves her eyes while dozing, drawing or dancing.
Cycle 37 (build 52): her name spotter measures a DTW way in the SHADOW (spot-core.js `dtwShadow`, in the learning
worker only): each «her name» burst against the others and each «not her» against them, subsequence DTW; numbers
only (`tk spd` = pos_mid/neg_top/neg90, insights spot.dtw), it never wakes her. On Dec 22 03:59 the cosine way had
pos_mid .369 under neg_top .519 (lowering the line cannot help); if DTW separates them, it replaces the score with
his OK. spot_test, test_farida2. Dec 22 04:40: DTW had pos_mid .423 under neg90 .485 / neg_top .524, and the cosine way
kept 0 templates: the embedding itself doesn't tell her name apart; next is a real wake-word model on his recordings.
Cycle 38: his phone's «اسمها» row says what the DTW shadow found: «بتفرّق اسمك أحسن: ممكن نشغّلها (محتاج موافقتك)»
when its «her name» median is above the 90th «not her», else «لسه مش بتفرّق اسمك كفاية». farida_ins_ui.
Safety review (cycle 39, build 53): asleep (screen off, her drawn sleep, dozing) = a game shows no words and makes no
face or confetti (rps.js `asleep()` guards show / face / fx; a round or count that ends asleep returns no `say`); the
offline game path writes / says nothing if she fell asleep meanwhile; no thumbs-up while dozing; a dance stopped by
sleep doesn't move her eyes. touch_ui 22.
(What she adds to a drawing is no svg of her voice's any more: her pen draws it in his own lines, 24.72.)

### 24.87
24.87 (versionCode 108, Dec 26, the night's third round): A NEW GAME, «خمّن وشي», AND THREE NEW MOVES (his rule of every day: something new, and new shapes and moves).
  · The game (`games.js` `feel`): she makes a face and keeps it, the child says what she feels: glad, sad, angry, scared, surprised, sleepy, shy, dizzy, in love; nine different ones before one comes again. Beside her eyes
    what a small child knows it by: tears, puffs of steam, z z z, a tremble, marks of surprise. Right = why she feels so, in a sentence («عشان الآيس كريم بتاعي ساح»). Wrong or stuck = when WE make such a face, then two to
    choose from, then the answer. Close feelings both count (an angry face is «زعلانة» to a child).
  · KEEP: her face stays what the game shows whatever else asks for another expression (`Face.wear`, taken off by the game's end or by sleep). «خايفة» alone is an answer; «أنا خايفة» is a child who is afraid: the game ends and
    she talks with them. «بحبك» in the middle of it is never a wrong answer.
  · A guess is a feeling's name alone or beside small words («إنتي زعلانة؟»). What a child says of herself («أنا زعلانة عشان …», «أنا تعبانة») ends the game like «أنا خايفة»; «بابا زعلان مني», «ارسمي وش فرحان»,
    «هاتي الموبايل» are talk. (An independent reviewer read it: twelve findings, all handled; her sadness had been cheered as a right answer.)
  · It starts by «نلعب خمّن وشي», «لعبة المشاعر», «لعبة الوشوش», in its turn among her games, and from his phone's order `feel` (the house lets it; the phone has no button for it yet).
  · The moves (`moves-new.js`, where each night's new ones go): a turtle who hides in her shell from a noise, a penguin who slips and slides on the ice, a dragon who tries to breathe fire and blows bubbles. «اعملي سلحفاة / بطريق /
    تنين». 84 moves now; the test holds 80. Their sounds are ones she had already.
  Tests: `feel_test.js`, `feel_ui.js`, `engine_test.js` «build 108», `moves_test.js`, `sfx_test.js`.

### 24.88
24.88 (versionCode 109, Dec 26, the night's fourth round): «هاتيلي لون», A GAME AWAY FROM THE SCREEN (`game-hunt.js`, `hunt`).
  · She asks for a thing of a colour (red, yellow, green, blue, pink), a splash of it in both her eyes for who doesn't know its name yet. The child looks for one in the house («بس براحة، من غير جري») and holds it up. The TABLET
    sees the colour, in the small picture her eyes have anyway (64 × 48): nothing of it leaves the tablet. Three colours a round, three dots.
  · KEEP: a colour somebody wears or that hangs in the room now isn't asked for. «جبتها» and she sees nothing: «قربيها شوية», and the second time she believes the child («مش شايفاها كويس من هنا، بس أنا مصدقاكي»), never
    «غلط». «مش لاقية»: where to look, then another colour. Only safe things are named (a toy, a crayon, clothes). What they shout to each other on the way isn't said to her. Nobody back after 35 s: a word; after 70 s it is over.
  · A dark room or no camera: the game isn't offered.
  · Measured on 31 photos of rooms and people under five lights: a thing held up was seen 2611 times of 3100 (84 %), a child coming nearer was taken for one 3 times of 676. A look costs .08 ms here. The things were
    drawn onto the photos; not tried yet with a real child at the tablet.
  · Read by an independent reviewer before it shipped: ten things, all handled. The ones to keep: a child who is hurt, needs the toilet or wants to stop is NEVER told «قربيها»; «مالقيتش», «زهقت», another game's name are heard on
    the way too; «أهي!» as she sees it by herself is about that thing, not the next colour; her minute of waiting begins again when they come back; news («ماما جابت لعبة ألوان», «حاجة مهمة») is no wish for it.
  Tests: `hunt_test.js`, `hunt_ui.js`, `engine_test.js` «build 109».

### 24.90
24.90 (versionCode 111, Dec 26, the night's sixth round): A STORY THE CHILD LEADS (`game-saga.js`, id `saga`): «احكيلي حدوتة», «كملي الحدوتة», «حصل إيه لفلفل؟».
  · Four stories of four parts, written here and read by her as they are; her eyes show who the part is about, then the two ways it can go; a word or a finger chooses, and after what came of it «دلوقتي ولا بكرة؟».
  · KEEP: it goes on from the very same place (`farida.saga` on the tablet), whoever asks; a story told isn't told again before the others. «حدوتة عن الفيل», «ليلى والديب», «قبل النوم» stay hers to tell as before.
  · Measured on Google: 24 of 24 lines read to their end by their length (97 ms a letter; Google's own writing of them stops after a few words, the sound doesn't).
  · His «صوتك ده غريب كده ليه؟», «بتنطقي الحروف غلط» (Dec 25, 22:26; she had made up reasons): a true answer, and the voice, its gaps and the tablet's longest standstill of that moment beside the mark (`gripe-odd.v09.0.403.350`).
  Tests: `saga_test.js`, `saga_ui.js`, `sure_test.js`, `engine_test.js` «build 111».

### 24.92
24.92 (versionCode 113, Dec 26, the night's eighth round; his «العاب تعليميه تناسب KG2»): «نلعب التجربة» (`game-try.js`, id `try`): which of the two? The child guesses by word or finger, she says how it is and why in a small sentence, and what can be tried at home.
  · KEEP: a guess is never called wrong («تخمين حلو! بس اللي بيحصل بجد …»); what is to be tried is always «مع ماما أو بابا»; none comes again before the others.
  · A child she called who sits out of the camera, her voice surely known in the last minute, is «here»: her question is hers, not the room's talk (a real talk of Dec 24: a child's question about food got no answer).
  Tests: `try_test.js`, `try_ui.js`, `engine_test.js` «build 113».

### 24.94
24.94 (versionCode 115, Dec 26, the night's tenth round): two more stories in parts (now 6), six more questions of «التجربة» (now 20), and «هاتي مسابقة», «عايزة أكسب نجمة», «اسأليني أسئلة» begin the star game on the tablet (`game-read.js` STARQ; Dec 25 she only asked back, twice).
  · «هاتي لعبة» alone may be a toy: only «… جديدة / تانية» begins a game. Tests: `saga_test.js`, `try_test.js`, `read_test.js`.

### 24.95
24.95 (versionCode 116, Dec 26, the night's eleventh round): a tale to sleep on (`game-bed.js`): «احكيلي حدوتة قبل النوم», «نيميني» / «نيميها», and «مش عارفة أنام» from a child. One quiet tale, nothing asked, «تصبحي على خير» at its end; one more if asked, no third.
  · KEEP: her eyes get heavy with it and shut near its end (drawn: the screen stays at full brightness); it is no game (no pictures, no star); a plain «احكيلي حدوتة» is still the story they lead. Tests: `bed_test.js`, `bed_ui.js`, `engine_test.js` «build 116».

### 24.97
24.97 (versionCode 118, Dec 26, the night's last round): twelve more jokes and sixteen more facts in her book (`riddles-w.js`; his «ابقي قولي حجات مختلفه دايما»): 67 and 75, none twice before all are told. Test: `riddles_test.js`.

### 24.98
24.98 (versionCode 119, Dec 26): what an outside read of 115, 117 and 118 found: «كسبنا نجمة» and «أنا معايا مسابقة» are talk, «عايزة مسابقة» and its like begin the star game; a story asked for by its hero is that story, and the one they were in waits where it stood (`held` in the saga's memory); «المفتاح تقيل مش هيتحرك» and «الشمسية ماتبلش» are right answers; the owl looks behind her, no full turn (untrue); a few facts and jokes said better. Tests: `read_test.js`, `saga_test.js`, `try_test.js`.

### 24.99
24.99 (versionCode 120, Dec 26, his words: «الارقام تبقي كده مثلا 16 مش ١٦ / الاسئله تبقي 20 سؤال مش 10 / الاسئله اللي بتجاوب عليها صح ماتجيش تاني قريب / الاسئله اللي بتغلط فيها تتعاد عشان تحفظها /
  كلمات العربي اللي بتتسال فيها تبقي من غير تشكيل و متتكررش»): the reading game (24.80-24.82) is twenty questions, ten Arabic and ten English (`TEN`, `HALF`); digits 1…20; words with no marks (`t: w`).
  Right = not again before more than half of its kind, also between a child's own queue and the queue of a face she doesn't know (`lately`: that was how right ones came back at once); no word again
  before every word was asked (`line`). Wrong = three right answers owed: second or third of the round that begins, and once more in its second half (`LATER`). What stays: one mistake = from the start,
  no hints, 60 s. Eleven sentences that said «عشرة» were said again in her own voice («عشرين»). A star of the board says twenty, one won before this build says ten still (`farida_say.line`).
  Tests: `read_test.js` (his five points by name), `read_ui.js`, `engine_test.js` (build 101…), `test_farida_star.py`.

### 24.85
24.85 (versionCode 106, Dec 26, the night he left her to grow till six: «كل ماتخلص دوره تدخل فدوره تطوير جديده لحد الساعه ٦ الصبح»): THE LETTERS' GAME STARTS WITH NOBODY'S HELP, AND A POWER CUT IS SAID ALOUD.
  · FOUND by reading the evening of Dec 25: «شغلي لعبة الحروف يا فريدة» was no wish for the game («شغلي» belongs to songs and films), so Google was asked, and its live line broke (1011) on that very sentence
    each time it was said. MEASURED on the house's bench with her real setup: 6 of 6 broke, on both of her voices; the same with the tool's names changed, with free text in place of its lists and with a tool of
    its own for the game; a sum asked in the same way 6 of 6 fine, a line she only reads out 5 of 6. So the sentence itself is what breaks it, and nothing in the setup mends it.
  · NOW `game-read.js` `STARTS`: «شغلي / افتحي / ابدئي / هاتي لعبة الحروف …» is a wish; `hello()` says her hello from her kept sentences (`rd-hello`, `rd-only-w/l/n/e`, `rd-starnote`, recorded on the bench in the voice he chose);
    `talk.js` `lettersSaid` / `lettersNow` begin it on his final words and nothing goes to Google. A child with a pet name in front of her and a line that is well: the hello stays Google's, for the name in it.
    «ماشي» to her own offer of it («نلعب لعبة الحروف سوا؟») begins it too (`agreed`); an offer of two things doesn't.
  · A POWER CUT (he asked, Dec 25, 22:20, on the phone: «لما النور بيبقى قاطع انت بتعرفي تردي عليا ع الموبايل عادي جدا، لكن فريدة اللي ع التابلت ما بتعرفش، إيه السبب؟»). THE REASON: his phone has a mobile line of its
    own; the tablet has only the house's Wi-Fi, and with the router off she loses Google AND the house. It cannot be mended inside her: a battery for the router (the NAS already has one), his phone's hotspot (Android joins one it knows by itself), or a data SIM in
    the tablet (it is the LTE model). What she does now: touched, she SAYS it from a kept sentence (`net-out`, three of them; `noNetSaid`), with the way out («شغّلولي النت من الموبايل»). Never by herself. Called by name in a cut she
    still can't hear it (her name is heard by Google's ears or the house's); her own ears' model may (`spotWake`), with a face in front, once in three minutes.
  · Over a game nobody is welcomed aloud (Dec 25, 23:01: «نورت» fell into a child's question): a glad look (`faces.js` greet). «أو» written «0» by the pen is right for the letter O.
  · AFTER A GAME she asks «نلعبها تاني ولا لعبة تانية؟» ONCE (Dec 25, 23:07: three times running at a child who was telling her about her toy, and «ماشي، تيجي نعمل…» gave her ten new questions): a yes is
    an answer (`yesTo`: a few words), a talk is answered as a talk, the second one ends the game with no word of it.
  · Her voice out of order (written answers, not silent): what is said with no name gets an answer only within 8 s of her line, 15 s after a question of hers (`goesOn`; 23:49: a child's homework words each got one).
  · An independent reviewer read it (the advisor's own model had reached its limit that night, so it was another one): eight findings, all fixed: an order to the house in the same sentence was swallowed; a story of hers
    wasn't stopped by the game; «عجبتك لعبة الحروف؟» was taken for an offer; another kind asked for over the hello was lost; the wish said again over a question went to Google; one failed connection was called «no
    internet» (Google is looked at first now); her own ears passed his switches; a wish heard before her name was sure.
  Tests: `engine_test.js` «build 106» (six), `games_test.js` (once), `read_test.js` (the wishes and what is no wish), `faces_ui.js`. NOT KNOWN: not heard on the real tablet; a real power cut was not tried (made up in the tests).

### 24.81
24.81 (versionCode 103, Dec 25): THE READING GAME AS HE SAID IT: SHE ASKS AND WAITS, TEN VARIED RIGHT ANSWERS = A STAR, ONE MISTAKE = THE TEN AGAIN, NO HINTS, A MINUTE A QUESTION WITH A ROUND CLOCK, ALL ON HER OWN FACE.
  He said (Dec 24, 22:03): «العبي مع [بنته] العبا تعليميه تناسب KG2 / يعني مثلا وريها حروف بسيطه او كلمات سهله زي / بابا / ماما / [اسمها] / نمله / فيل / وهكذا و هيا تنطقها وتتعرف عليها لوحدها / و الارقام برضو»; (22:15): «وحلي في كمان حروف انجليزي فقط مت غير كلمات /
  و اعكلي معاها لعبه لو جاوبت ١٠ اسئله ٥ عربي و ٥ انجليزي تاخد نجمه / و دايما تركزي عالحجات اللي بتغلط فيها و تعديها / ولو غلطت غلطه واحده من ١٠ اسئله النجمه تضيع و تعيد م الاول / و كل ماتتحسن معايا و تجاوب صح تغيرلها الاسئله»; (Dec 25, 8:33): «المفروض انا قايلك
  فوق تلعبي مع [بنته] العاب تعليميه زي الحروف و الارقام عشان تتعلم / عملت فيها حاجه ؟»; (8:50): «[بنته] اخدت الحروف العربيه كلها / و كلمات بسيطه من ٣ حروف زي / ملح . اب . ام . اخت . باب . نمل / و اخدت الحروف الانجليزي كلها بس من غير كلمات / و اخدت الارقام لحد ٢٠ /
  عايزك تطوري لعبه تلعبيها معاها علي الشاشه و تساليها و تستني منها اجابه / ولما تجاوب صح ١٠ اسئله متنوعه تديها نجمه / و لو جاوبت سؤال واحد غلط تعيد م الاول ال ١٠ اسئله / و الاسئله اللي تجاوبها صح تبقي فاخر ال Q و متتعادش قريب / و تعيدي ليها الحجات اللي بتغلط فيها
  باستمرار عشان تتعلم / و اهم حاجه متديهاش hints عشان متخربش من الحفظ و تحاول تعرف الاجابه . و كل سؤال يبقي ليه وقت اقصي ٦٠ ث مثلا تجاوب فيهم الاجابه الصح / و تبقي مطلعالها دايره ساعه كده بتنقص فالوقت عشان تعرف الوقت الباقي . / و الاهم ان كل ده علي شاشه فريده
  الاساسيه مع التفاعل معاها بعنيكي و بحركات و اصوات لما تحل صح او غلط»; (15:30, a reminder): «متنساش الالعاب التعليميه التفاعليه اللي قولتلك عليها فوق». (The first draft, of Dec 24, never went out: it helped her with pictures, first sounds and «قولي ورايا», which his words of Dec 25 forbid.)
· (اتغيّر: بقت 20 سؤال مش 10، شوف 24.99 في `tablet/games.md`.)
  · WHAT IS ASKED is what she has learnt: the 28 Arabic letters, the 26 English capitals (never an English word), the numbers 1-20, the short words (his six among them: ملح، أب، أم، أخت، باب، نمل) and her own name, the first word she is shown. Longer words wait till every short one was read right, the small
    English letters till the capitals are known. A card shows the thing alone: no picture, nothing to count.
  · THE TEN. «يا فريدة نلعب حروف» (or «نلعب على النجمة», «حروف وكلمات») = the star's ten: five English letters and five Arabic ones (a letter, a word and a number at least), mixed, never three of a tongue running. Ten right one after another = the star: confetti on her face, and on the stars board when the
    house takes it (`POST /farida/star`, five a day; refused, she says the star stays with her and why). ONE mistake = «النجمة طارت», she shows and says the right one once, and a new ten begins (since build 133 she puts it right FIRST and twice: he said Dec 26 «لما [بنته] تلعب … و تغلط، غير ان هي هتعيد من الاول … المفروض فريدة تصلح لها الغلط وتقول لها ايه الصح»: «لأ مش دي! هقولك الصح! ده حرف الشين! كمان مرة عشان نفتكرها! ده حرف الشين!», then what became of the star; never «غلط»; `no()` in `game-read.js`, `read_test.js`). A kind named alone («نلعب أرقام», «حروف إنجليزي بس») = ten of it for practice, no star. A ten is one child's (the one
    her camera saw most while it was played).
  · THE LINES (one of each kind for each child, by the child's number, on the tablet only). Right: the card goes to the end of its line, and is not seen again before the others had their turn. Missed (a wrong answer or the time): she owes it three right answers running (`OWED`); it comes back among the first
    questions of the ten that begins, before anything new, its kind gets the free places of that ten, and it stays third in its line till they are paid.
  · NO HINTS («اهم حاجه»). While a question waits nothing is shown or said of it. «مش عارفة» once: she is only waited for («مستنياكي يا بطلة»), twice: she is told, and the ten restarts. One of a card's family said for it (ب ت ث، سبعة وتسعة، كلب وقلب) is asked once more, for an ear may be wrong. Heard so
    again, whichever of them, nobody can know (her pen wrote a true «خ» as «ق», an «إف» as «ار»): NO mistake and nothing told (a third asking would tell her it is neither), another card is asked, and this one COMES BACK FOR HER FINGER («فين حرف…؟», three cards: the two others look like the right one and
    never sound like it), which no pen judges: right there counts, wrong there is a mistake and she is taught. So does every card three tries or a whole minute of her words left unknown; and the card just before being this one's look-alike changes nothing of it (the F right after the R: «ار» was passed over in
    silence as «the one she was just told, said back», and her minute ended as a mistake). Otherwise the finger comes only when her ears are no use (her pen is down, the room is loud, nobody was heard twice
    running); a finger counts only once she has said which one she asks for. The one she was just told, said back, is no answer to the next card. Every English letter is asked with the same words, and her own name with «دي كلمة إيه؟» only.
  · WHAT COUNTS AS AN ANSWER. The card's name said as one: alone, in the words an answer is given in («ده حرف الباء», «أنا عارفة دي باء», «أكيد باء»), said again, in the words she was asked with («حرف ب», «مكتوب هنا باب»), with whom she says it to after it («خمسة يا ماما», «باب يا بابا»), after a word that buys her a moment («استني.. باب»), or as the LAST of several of its kind
    («تاء.. لأ، باء»; «باء تاء ثاء» is right on ث only). The same name in a sentence about something else is none («بابا في الشغل» on ف, «هو الفيل بياكل إيه» on A, «اقفل الباب», «الساعة خمسة», «يا ماما!», «ماما استني», «مش بابا», «بيت بابا», «يا قمر» on ق, her name called by her sister): one other word
    beside it and she is asked again, two and it is a talk. A right word counts only once she has finished what she says («ماما», then «ماما عايزة أشرب», is a talk), and her pen's first thought counts only when its word is gone or changed, not when it only grew («باب» → «بابا جه», «خمسة» → «خمستاشر»). A name
    that is a little word of every day too («في», «إيه», «هو», «ده») is her answer only quite alone (or pointed at: «دي في»); on the A's own card her question said back («ده إيه») may be her answer «ده A»: she is asked with other words. A word of every day that only sounds like a card's short word is never
    right (بلح / ملح، أخ / أخت، «با», «مش», «إيه» on عين, «انتي» on أخت); her own way of saying a word is («ثمك», «خلوف», «أمر» for قمر). Her name's card: the name as a pen writes it, one word (a short name's soft last letter or a letter said long too: «ندا» for «ندى», «نوور» for «نور»). «خمسة بس», «ماما كده» are a house's talk: asked again. «باي باي» is a goodbye, on the B too. A mistake is only: another card's own name said alone and clearly (no
    look-alike of this card's), a finger on the wrong card, «مش عارفة» twice, the clock.
  · THE MINUTE. Sixty seconds a question (`LIMIT`), from the moment her question is over; a round clock beside the card empties (`read/view.js` `.rdk`). A talk about something else stops it, and it goes on from where it stood (it is not filled again); a page that stood still costs nothing. The time over = a
    mistake, but not when she was still trying in its last 15 s (`TRY`) and nobody heard her well: then the card goes back third in its line and another is asked. Over a ten the talk is not closed for silence before 80 s, nor at its twentieth minute (`talk.js`, cap x4).
  · UNDER A NEW STAR'S BOARD. A new star or X from his phone comes up over a game too (24.80: «لو اي حاجه شغاله على التابلت المفروض تقف واللوحه دي تطلع … وبعدين ترجع تاني»). The game stands still under it and does not end (`games.js` tick: `G.star0`; every game of hers, two minutes at the most): nothing is
    asked, no hint, a question's minute stops where it is, and nothing said then is an answer, right or wrong (nobody reads a card that isn't there). Her face back: she asks the question again and what was left of its minute goes on (`held`). A board that stays up after its star was shown ends the game as any
    other screen does; one arrival never holds a game more than two minutes, nor twice (`G.starMax`). Her OWN star's board still saying its reason when she says «كمان»: the next ten waits for it (30 s at the most) and asks its first question once.
  · ON HER OWN FACE: her eyes stay, smaller, over the card; ten marks and the star under it; a right answer = one of her happy moves with its sound, another each time; a wrong one or the clock = an «oops» move and the soft sound; a wish for another kind, «كفاية», «مع السلامة» or silence ends it.
  · KEPT ON PURPOSE, AND TOLD HIM: names no ear tells apart count for each other (ت/ط، ح/ه، ق/ك، B/P، A/E/I when the pen writes «اي», G/J); a right answer heard from far is taken (a soft voice is not punished) while far wrong words are nothing; three tries nobody understood swap the card with no mistake; English is
    five of the ten (his words of Dec 24); no button to leave it (her voice, or silence); a card's name said quite alone is right even when it is a word of every day («إيه» on A, «في» on ف, «بابا» on ب: the pen writes the letter so), and so is the thing a letter was taught with («قمر» for ق); the finger question
    of a card her pen couldn't judge is a choice of three (a guess is right one time in three): that is what is left where no ear can decide.
  · NOT DONE / NOT KNOWN: 15 of her sentences had no kept sound in build 103 (the five newest words, «ناخد سؤال تاني», «مستنياكي يا بطلة», the two of the time: her live voice said them, a second or two later): recorded in build 104 (24.82); the judge is measured on made-up and synthetic voices only (read_test: of 212 true answers 206 right, 6 asked
    again, none a mistake; of 9,451 answers of ANOTHER card 39 taken; of some 330 sentences of every day tried against every card 217 were «right» somewhere before the last review and 126 after, all of them a card's own name said alone; a made-up child who knows every card and whose pen writes one of her letters
    as its neighbour: 71 stars of 192 before the last review, 192 after; the pen's own writings of true answers put into the phrases an answer comes in: 298 of 2,308 are asked again, none is a mistake): the real tablet with the real child is not tried yet; a star from his phone over a real game is tried in the tests only; «she offers to learn a voice herself» is NOT in this build.
  · Files: `game-read.js` (the judge, the lines, the plan of a ten, the clock, the finger, `held`; pure), `read/book.js` (cards and her sentences), `read/view.js` (the card, the clock, the marks on her face), `games.js` (`asksFor`, the stand-still under a board in `tick`), `talk.js` (`gameWaits()`), the house's
    `farida_board.earn`. Tests: `farida/tests/read_test.js` (18,459 checks since build 104: every rule above; each of the 66 fixes of the three reviews and the re-check was taken out again and a check failed each time), `farida/tests/engine_test.js` («build 101: …» and «build 103: …», 16 talks with her whole talk engine),
    `farida/tests/read_ui.js` (the page: the card under her eyes, the clock, no picture beside a question that waits). The child's own name is never in the code, a test or a paper.

### 24.74
24.74 (versionCode 97, Dec 24): HIDE AND SEEK WITH HER CAMERA. He said (10:45): «فلعبه استغمايه المفروض فريده تغمض عنيها عالتابلت )انيميشن( / لكن فالحقيقه الكاميرا شغاله و بترصد الاطفال فين استخبوا و تقولهم». Till then (24.62) she shut her eyes and only guessed places at random.
  · ON HER SCREEN her two hands lie over her shut eyes while she counts aloud, each number in a ring between them in the moment it is said (`seek-view.js`, `seek-pics.js`, canvas `#seek`); they never open before the count is over. «خلاويص؟», then 2.2 s for «لسه!» (six while somebody still speaks): she counts five more, three times at the
    most, up to twenty. «عدي لحد عشرين» says how far she counts (3 to 20). «ما تبصيش يا فريدة» gets «مغمّضة أهو!». What they shout to each other meanwhile is no question of hers; her name with a question is answered, and she counts on from there.
  · IN TRUTH HER FRONT CAMERA LOOKS ON (`seek.js`, `FaridaSeek`): who moves, eight times a second, and about once a second a small model that knows a room's things (`vendor/room-w8.onnx`, EfficientViT-Seg B1, Apache 2.0) says what stands where. When she has counted she says where they went, her finger on the place: «أهو! شايفة حد مستخبي ورا
    الستارة!» only when it is sure (≥ .6), else «أنا حاسة إن في حد …»; out at a side = «جري الناحية دي»; two children, two places; whoever still stands before her makes her laugh and count again. «لأ» = her next place (six at the most, then she gives up and asks). Somebody who sat there before the game, a television that is on, a light that goes on or off are not
    the one who hid. She never names a window, a kitchen, stairs, a balcony, and sends whoever hides there back at once (as in 24.62).
  · NO PICTURE LEAVES THE TABLET and none is kept, neither at Google nor in the house; the way they went is numbers that are gone with the round; logs and the heartbeat hold counts only. What stays is her sentence («… ورا الستارة»), as of any talk; when no kept sentence can be said, her Google voice is given that sentence.
  · «لقيتك!» BY ITSELF only when one more face comes before her than stood there while the others hid; not for whoever sat there all along and turned their head, nor for a grown-up she knows who comes to look (unless it was grown-ups alone who began to play). A guess is never said as «شايفة حد»: somebody who sat there from the start (grandma, a coat, a picture on the
    wall) is «أنا حاسة إن …». Her camera follows nobody for longer than three minutes, whatever happened to the game; a tablet too slow for the map of the room (two looks of more than 3 s) or whose models run in the page itself goes on by who moves alone.
  · HER COUNT AND HER SENTENCES ARE HER OWN VOICE, kept on the tablet (87 sentences, `kept/book.js`, made by `farida/tools/songs/kept.py`): in time with the numbers, said at once, also when the line is slow. No camera, a dark room, no memory for the model = the same game, and she guesses. No kept sentence can be said for 8 s = the old way (24.62).
  · MEASURED on 180 made-up rounds (people walking through pictures of real rooms, never used while it was made): the way they went right in 96 of 100, the thing named right at once in 72, within two guesses in 83; when she says it surely it is right in 88. A real round in his room wasn't seen yet: `hid` in the heartbeat = counts . «لسه!» . counts by her old voice . looks at the room . ms of one . rounds somebody
    was seen to go . places said for sure . why it couldn't look (cam, dark, mem, slow, err); `house farida selftest room` = five looks at the map of the room now (how long each takes, the names of the things).
  Tests: `seek_test.js` (the eye, in numbers), `hide_test.js` (the game), «build 97» in `engine_test.js`, `seek_ui.js` (whole rounds on her page with a made-up camera), `line_ui.js` line.

### 24.62
24.62 (versionCode 83, Dec 23, 22:20-22:26, the girls in front of her): GAMES, ANOTHER ONE EACH TIME. «و دايما غيري الالعاب غير اكس او / اي حجات جديده / فزوره . لعبه .
  قوللها تستخبي فالقوضه و انتي تخمني مكانها . العاب اطفال كده / طلعلها صورتين فعنيكي و قوللها طلعي اختلافات و هيا تقولها بالصوت». And «مهم جدا يوميا تتعلم اشكال و حركات
  جديده عالشاشه عشان ميزهقوش».
  · THE TABLET IS THE JUDGE, NOT GOOGLE (`games.js`): it chooses the game (the one played longest ago, never the last one, never X-O by itself), keeps the round, hears the
    answer in the child's own words, and hands her one exact line to say («قولي بصوتك الجملة دي زي ما هي …»: 8 of 8 measured); Google decides nothing, so a right answer is
    never wrong. Eleven games: الاختلافات (two pictures in her eyes, three differences out of eight scenes), استغماية (with her camera since build 97: 24.74; before, she shut her eyes and counted to ten, then guessed places in
    the room, six at most, never a dangerous one, no camera in it), فوازير, إيه اللي اختفى؟, صوت مين؟, ضل مين ده؟, حجرة ورقة مقص, مين الغريب؟, كام واحدة؟, ارسمي معايا, كام صباع.
  · HER EYES ARE THE WINDOWS (`game-view.js`): they grow into two pictures and shrink back into eyes; nothing is drawn while nothing moves; a found difference gets its ring on both;
    a finger on a picture is as good as a word; a small ear beside the game's name is lit when she waits for a word. Her build number and the minutes stay in sight.
  · A wrong guess gets a warm line and a hint; ~9 s of silence a hint, then another, then the answer; a question nobody answers at all ends the game; «كفاية» ends it at once; after three
    rounds «كمان ولا لعبة تانية؟». Talk in the middle of a game is answered as a friend's, and she comes back to the game. Hurt, crying, a goodbye end it. Silent, asleep, the clock or
    the cameras on her screen end it. His phone's «ألعاب» start one too (`game` = next or its id; the house lets through `FARIDA_GAMES` in agent.py, which is the tablet's own list: Dec 25 it still knew four games of twelve and eight of
    the phone's buttons answered with an error; `test_farida2` and `games_test.js` each read the other side's file, so a game added on one side only fails a suite). A game that is on may go on for 20 minutes, not 10.
  · WHAT DOES NOT START A GAME, AND WHAT IS NO ANSWER (Fable's 12 points before it shipped): the house's own talk starts none («الغاز خلص»، «العيال بيلعبوا»، «نلعب بعد الأكل»: `asksFor` in
    games.js, 107 sentences in the tests); «بتعرفي تلعبي إيه؟» = she tells her games and the next word chooses; a bored child is asked which one. In a game: talk at the other end of the room, a
    television, a word that is no thing on the pictures is never a wrong guess and is not hers (`fits`, `farOff`); the same right word once more changes nothing (`echo`); a line that breaks
    goes on with the same picture; she never sends a child to a dangerous place (balcony, kitchen, stairs, cupboards that lock, water: `DANGER`); a game begun on a first guess of his words and
    gone with the whole ones leaves nothing on her eyes. An animal that only looks the other way is no difference (a four-year-old can't say it).
  · THREE NEW SHAPES OF HER EYES EVERY DAY, BY THEMSELVES, FOR EVER (`moves-daily.js`): put together from shapes, motions, things to wear and colours by the day's number, no internet, nothing
    kept; the same one never comes back within 60 days, with their own two lines and words. A new day's three come first everywhere (idle life, a chat, «اعملي حركات بوشك»); «وريني الأشكال الجديدة»،
    «اتعلمتي إيه النهارده؟» = all three; she calls a child to see them. The nightly drawn moves (24.61 b) go on beside them.
  · A GIRL WAS A BOY FOR HER (`_kid_girl` in agent.py): words about her family had decided («ابوها»، «اخواتها»، «ولدت»). Now the word that says who somebody IS, then «دلعها / دلعه»، «بتحب /
    بيحب»; `house farida kid` shows what it was read from (family words only, never a name) and `house farida kid <name or id>=girl` settles it.
  · THREE THINGS SEEN IN THE EVENING'S TALKS: (1) what she only has to know about who is in front was sent again with every face lost and found, and she read it aloud («(قدامك: …)»): each
    known face is told once a talk (`toldWho`), and again only with words that ask who is there; read aloud all the same it is cut (`NOTE` in tail.js). (2) What he types on his phone
    («قولي حاجة بصوتها») is said word for word like a game's line; two in a row are both said; an order in it («قولي لماما …») is done in her own words, never answered «حاضر». (3) A talk of more
    than 240 marks shows how many of its middle are not kept (`more-57`): it had read like four silent minutes.
  Tests: `games_test.js` (the judge), `games_ui.js` (the real page: only the three differences really differ, dot by dot, in all eight scenes), `scenes_test.js`, `pics_test.js`, `daily_test.js`,
  twelve rows in `engine_test.js`, `moves_test.js`, `pals_test.js`, `test_who_is_a_child`, `test_she_is_told_who_is_a_girl`. Heartbeat `gam` = begun . right . wrong . hints . the last one.

### 24.53
24.53 (versionCode 78, Dec 23, his «الاولاد بيعدوا من قدام التابلت و مع ذلك فريده مش بتنادي عليهم و تصاحبهم ة ترغي معاهم»): SHE CALLS THE CHILDREN WHO PASS, by name
  and aloud, and chats with them as a friend (`pals.js`): his second exception to «she speaks only when called». Why she never did: my rule of 30 minutes away before a
  greeting, and a bug of mine in the engine: with a TV or any noise on, a hello of her own was never heard and an empty answer to it was never asked again. A child of
  hers (`mind.json` `kids`, by the phone's page) seen for a moment = called with one short question on her mind (their own news first, then draw, a riddle, a story, a
  game, a move …), again after 10 min if they chatted, 20 if they didn't answer, an hour after two calls with no answer, never while anybody talks with her, in silence,
  in the prayer's calm, asleep, over the cameras. What the child says is answered as a friend: a yes starts the thing, «كمان» gives another, an order is done with its
  tool, «مش عايزة» / «عايز أروح ألعب» is let go with love, a hurt or a secret = comfort and «قولي لماما أو بابا». A call that stopped at the name is finished with its
  question (`rest-call`). Measured on her real voice with made-up names: 12 of 12 calls with a real question (4 of 12 with the first wording), 16 whole talks read.
  Tests: `pals_test.js`, the rows «own asks» in `engine_test.js`. Heartbeat `pal` = calls.answered.unanswered.held back, `pas` = passes.known.children.too short.

## من «فريدة in the car» في الدفتر القديم
- **All her games beside the apps, on one screen (Dec 31, he said «ضيفلي اوبشن ايكون فيه كل العاب فريده … بس صغر الايكونات شويه بحيث الالعاب و البرامج كلها تبقي فشاشه واحده»):** `apps.js` `GI` / `game()`: a tile for each game of `games.js` (a new game there = a tile here, the test asks for it) and X-O (by a finger only: she still never offers it); nothing scrolls. A tap = her face and the game begins; silent or a shut mic is said, never a dead tap. On a person's phone what his switch shuts has no tile. Test: `apps_ui.js` A.
· THE GENIE GAME (Dec 29, build 154; he said «انسخ نفس طريقه الموقع ده … بس بطريقه فريده بحيث تلعب مع اللي فالبيت و تخمن الشخصيات … و خلي الشاشه تتحول زي جني طالع من مصباح سحري علي شكل فريده … و طلعلهم
  صور الشخصيات فالاخر»): `game-genie.js` (the guessing), `game-genie-w.js` (our own book: 344 characters, 149 questions), `genie-view.js` (the lamp, the genie with her REAL eyes, the card, the picture). Our own words and
  drawings, nothing of the site's. Never a prophet or a companion. What the house teaches her stays at home (`farida_genie.py`, mode 600, counts only in logs); a name of the family is never looked for outside. Pictures: Wikipedia,
  fetched once by the house, never in git. The ✕, the build number and the rings stay on the screen. Tests: `genie_test.js`, `genie_ui.js`, `test_farida_genie.py`; `house farida genie`.
