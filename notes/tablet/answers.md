# التابلت: ردودها بتبقى إيه وبتتعلم منين

## من ««فريدة» on the tablet» في الدفتر القديم

### Build 24
- Build 24 part 3 (versionCode 32, Dec 21, «كمّل الجزء التالت: تفهم وترد من غير نت»): with no internet (Gemini
  unreachable, `S.netDown`) and her NAS's ears on (home Wi-Fi), her name → a 2.5 s look whether Google answers again
  (`netProbe`); if not, her NAS's ears write his words and `houseAsk` → POST /farida/think: the NAS answers what it
  knows itself (`_farida_rule`: the time, the date, the weather it last read, the internet line, «سامعاني؟»), else the
  Dynabook's ollama (hosts.json «dynabook», qwen2.5 first, 25 s, `keep_alive` 10 m; never the NAS's ollama), else an
  honest line. Her answer: her written lines AND aloud by the tablet's own offline voice (`Speak.java`, Android
  TextToSpeech, Arabic when it has it; `tts` in her heartbeat says which). Nothing kept; no paid service; nothing
  leaves the house. Heartbeat `ofl` (woken.answered.said), `oby` (nas | dynabook | none); `house farida state`
  `think` {model, ok, fail, rule, none, ms}. Tests: test_farida2 `test_think_without_internet`, build9_ui I5.

### 24.6
- 24.6 (versionCode 37, Dec 21, from his main chat: «فريدة التابلت أضعف بكتير في كل حاجة من فريدة الموبايل … قارن نقطة نقطة
  وطوّرها لحد ما تبقى على الأقل في مستوى الموبايل»). The same Live engine, persona, prompt and models (live.js,
  voice-core.js, config.json are copied into the APK); what made her weaker was around them, in talk.js:
  (1) the mic went to Gemini only in local bursts, ended by a 1.2 s local tail + audioStreamEnd (a pause cut his turn,
  the answer waited for it): now, in a real talk, the mic streams ALL the time like the call, Gemini's VAD ends his
  turn (`pumpAll`); her own voice is still never sent (echo) unless he talks over her; the gated fallback is as before.
  (2) barge-in needed +18 dB held 0.7 s: now +12 dB, 0.45 s (`BARGE_DB`, `BARGE_MS`), his words from the start of it.
  (3) a dropped talk (1011 …) or a failed connect backed off 1-10 min: now it comes back once at once (1.5 s, the
  same context by her resume handle, «كمّل من مكان ما كنا»), a second within a minute backs off (`rty`).
  (4) IDLE 9 → 15 s; «no reply» counts from when she was ready, not from the start of a slow connect.
  (5) BUG since build 9: `S.ownerSaid = ""; S.sentCmds = []` sat inside a comment, so a request repeated in a later
  talk got «اتبعت قبل كده»: now reset each talk (not on a reconnect).
  (6) the phone's vibe() hello / goodbye for the call («ادخل بترحيب…») contradicted «answer at once» face to face:
  voice-tablet.js rewrites that line. Not done yet (next): the phone's betterWords re-transcription of his words,
  echo-mute after send_command, a warm connection while her name is checked. Tests: voice_ui (streams in the quiet),
  build9_ui I8 (reconnect, the reset), wake_ui (her echo still not sent).

### 24.9
24.9 (versionCode 39, same day: «كل ماحد يقولها اعملي حاجه او اتفاعلي معايا تقول (بعته) … عرضت تلعب اكس او و مظهرش
حاجه عالشاشه … بتنام كتير … مش عارفه تتفاعل و تعمل اشكال بوشها مع الاطفال»): she sent anything asked of her to the
house (send_command → «اتبعت»). Now her tablet tools are declared FIRST, send_command's description says «للبيت بس»,
the footer says her face / screen / games / drawings / photo are hers to do, and a send_command whose text is about
them (`tabletAsk`: إكس أو → tictactoe, ارسم → draw, صوريني → take_photo, وش / اتفاعل / اطفال → make_faces, الساعة / الجو
→ show_screen; anything with التلفزيون stays the house's) is NOT posted: she is told the tool to call (`nsc`). A new
tool `make_faces` (funny / cute / surprised / scary / crazy / copy: ~5 s of eye moods + animations, `mfc`) and a
footer rule to play with children. After a talk her eyes close only when nobody was seen in the last 2 min, and open
again when someone comes in front. Tests: build9_ui I11, faces_test (guests learn ≥ .44 below 8 looks).

### 24.40
24.40 (versionCode 65, the same night, Dec 23; he said «عايز حل نهائي لمشكله التواصل دي / ركز عليها واسهر عليها طول الليل و
طورها … كل ما دوره تطوير تخلص افتح دوره جديده وحسن فالصوت و سرعه الرد و جوده المحادثات»):
· HER INSTRUCTIONS are written to the model in English and every word she says stays Cairo Egyptian (`voice-tablet.js`
  `prompt`, `TABLET_TOOLS`, `SAY`; `missing()` tells when the phone's file changes a line they were written from). Why: the
  phone's voice followed the same rules in Arabic only half the time (offers, promised reminders, «بعته» with no tool).
  Measured with that voice on whole made-up talks, every line graded: build 64's Arabic 67 of 89 right, 4 left
  silent, first sound 1.7 s (worst tenth 2.5); this one 85 of 96 and 70 of 77 on a second set (two runs each), no silence that
  wasn't asked again, not one goodbye, first sound 1.2-1.5 s (2.0-2.6).
· HER FACE IS DONE BY THE TABLET ITSELF (`looks.js`; test `looks_test.js`): «اضحكي»، «اغمزي»، «هاتي بوسة»، «اعملي وش حزين»،
  «العبي معايا أشكال بوشك»، «تاني» right after … her eyes move the moment his words are in, and Google's voice is only told
  so in brackets. It has NO tool for her face, never give it one back: wanting that tool broke Google's whole session
  («1011 Internal error»), 20 of 24 such sentences, the same words every time (renamed, shorter, no lists, one tool instead of
  two, thinking on: 2 to 20 of 24 still broke). That was his daughter's «العبي معايا اشكال بوشك» with no answer. With no tool:
  1 of 47. Never write a call the way code looks («show_screen(name=…)») in her instructions or tools: she reads it aloud.
· WHAT THE TABLET KNOWS FOR CERTAIN GOES BESIDE HIS QUESTION (`sure.js`; test `sure_test.js`): the time as it is said
  («تسعة ونص وخمسة بالليل»), the days left to Ramadan and the feasts (she said 307 for 48), and one line of what to do for the
  few asks that went wrong again and again (a game with no name gets one; a reminder, a message, a phone call: she can't, and
  says so; a name said, «افتكري …»، «انسي …» = the tool now; sing = sing; a film with no name = the house picks). The same 24
  asks: 11 right without the line, 17 with it by Google's own written copy, which drops the numbers (by ear: 13 of the first 16). A new ask that keeps going wrong gets its line here, not another rule in her instructions.
  Also from the tablet: the day and the date, the prayers to the minute, the weather now / tomorrow / a weekday (it says when it
  has none), and «متأكد؟» first for what cuts the whole house off (the router, the NAS, the internet; «ده بيأثر على البيت كله»).
  The weather and the prayers are also in her context line every talk (they weren't: she guessed them).
· HER WORDS ARE READ BEFORE THEY ARE HEARD (`tail.js`; test `tail_test.js`, `engine_test.js`, `engine_soak.js`): Google sends the text
  of a sentence 0.4 to 1 s before its sound. «مع السلامة» that nobody said to her, and an offer at the end («تحب أعملك حاجة؟»،
  «قوليلي لو احتجت حاجة»), are cut in the quiet place before them and never heard; when that is all she had to say, not a sound
  comes out and she is asked again at once with his own words (`reads`, `cutTail`, `BACK`; twice at most, an offer once). Left alone: after
  HIS goodbye or when he is leaving (`LEAVES`), what somebody says in a story or a joke (`SAYS`, `TALE`), a game (`PLAY`), a tool's
  list. He said «بتقول مع السلامه كتير و متردش علي كلامنا»: this is the lock on it, whatever the voice does. Log `not heard:` /
  `its end not heard:`, timeline `tail-bye` / `tail-offer`.
· SILENT IS ONLY WITHOUT A SOUND: her face still does what is asked of it.
· THE RULES ONCE MORE AT THE VERY END, after all she knows about the people (`LAST`): behind a full memory she offered and
  asked back again.
· NOTHING STAYS UNANSWERED: an EMPTY turn of Google's (no word, no tool, over in 0.5 s; mostly after answers of one word, so
  she never answers with one bare word) is asked again in two other forms (`blank`, `AGAIN`: the same words again came back
  empty too); words that break Google's line break it EVERY time for a while, so they are asked again in another form, with
  the same voice, at once (`S.brokeOn`); said-but-not-done («بعته» / «حاضر» and no tool called) is told to call it
  (`emptyPromise`, `DOIT`); what a tool answered with not a word from her is told (`owed`). Heartbeat `prm` =
  owed.empty.blank.falseCuts.quieter.blankOk.looks.sures.
· HER VOICE on the tablet's speakers (`speakerChain`): evened out, clearer letters (3 kHz), no rattle, 4-5 dB louder with a
  ceiling (Google's sound comes at -18 to -21 LUFS with peaks at the top: it couldn't just be turned up). It turns itself down
  by 1.5 dB when it stops her for nothing twice in a talk (her own voice in her mic). Her report says the tablet's volume (`vol`).
· A new build never installs in the middle of a talk (90 s after one, 20 min at most) and never lights a dark screen; her
  report comes 0.4 s after the screen goes on / off (`on`), and 2.5 s after a crash.
· The NAS's orders to her go on from the clock after a NAS restart (they were taken for old ones); `house farida ping` =
  is the tablet awake and when did she last ask.
· Tools for the next time: `node farida/tests/engine_soak.js [seed] [evenings] [minutes]` = made-up evenings (calls, others
  talking, coughs, net drops, broken lines, empty turns) with the rules checked on each line: «he waited 5.5 s for nothing» was
  43 of 1118 with build 64 and 3 of 1151 now; `farida/tests/bench/` + `house farida bench <branch>/<job>` = whole talks graded
  line by line (`ok`, `no`, `words`), a listener that writes down what was really said (`hear`: Google's own copy drops the
  numbers), one that compares two recordings (`judge`). Google answers the same words the same way for a while: one sentence is
  ONE sample however often it is run; use many sentences.

### 24.64
24.64 (versionCode 86, the night of Dec 23-24): THE MISTAKES OF YESTERDAY'S REAL TALKS (all 53 of them were read, as he asked: «لازم تقرا كل محادثه باستمرار … لتحسين رد المودل»).
  a) «نادي على … بصوت عالي» (six times at 15:52: refused, or she asked who calls): she calls out, an exact line, in one of three ways; «تاني» / «مجاش» = the same one, another way; «… وقوليله العشا جاهز» has
     the message in it. `sure.js` `callOut`, `talk.js` `beside()` (`u.exact`). Silent = one written line that says how her voice comes back.
  b) «ما تعمليش صوت عشان بسجل», «اسكتي», «ششش»: she is quiet AT ONCE and says NOTHING about it (she had answered aloud five times): the talk closes, a line under her eyes («حاضر، ساكتة. ناديني لما تعوزني.»)
     and for ten minutes she starts no talk by herself; her name or a tap brings her back. An order or a question beside it («خلاص اسكتي قوليلي الساعة كام») is answered as before; said to somebody else
     («يا ماما اسكتي») isn't hers, nor is a story, a condition («لما أنام اسكتي») or «اسكتي مش هتصدقي اللي حصل»: the whole sentence must be the order, with a reason beside it or not («بابا نايم»). In writing too
     (silent): no answer at all, and nothing begun for ten minutes. Never confuse it with the silent mode of his double tap (orange eyes, till he taps twice again) nor with a meeting (24.56). `sure.js` `quiet`, `talk.js` `hushSaid` / `hushNow`.
  c) «اعملي أي صوت», «فين صوتك» (four times «لأ»): a merry sound of hers, word for word (`voice`).
  d) What is new in her build is told by voice ONLY with her answer to a grown-up's plain hello, one line (the FIRST of `WHATS_NEW[build]`: write it short, a sentence she can say), once; never in the middle of an
     order, never to a child (a grown-up she knows was in front of her in the last minute: a voice from the dark hears none), never in a game. The gift on her screen shows all of it as before (`newsLine`, `FaridaWhatsNew.line/heard`).
  e) A line she was given to say (what he types on his phone, a game's line, a call) and she «stays quiet» on it: refused once, then she says it.
  f) HER PHOTO ALBUM. «وريني الصور» / «هاتي الصور وانا امسحها» / «امسحي صورتك دي» at 22:22, and she said «وريتك الصور أهي» with nothing on her screen. `album.js` + `Photos.java`: the photos she took
     (Pictures/Farida, hers only: another app's pictures are never listed), the newest first; a tap = big, a finger slides; by voice too: «وريني الصور», «وريني الصورة» right after one was taken, «اللي بعدها»,
     «امسحي الصورة دي», «رجّعيها», «اقفلي الصور». Doors: her words, the square «صورنا» among the apps, the frame of a photo just taken. RULES: a photo goes only after her question and a yes, one at a time,
     never all of them; a whole copy stays 30 days in the app's own files; the photos never leave the tablet; away from home the album opens only with his face in front, and the small ones go when he goes.
     What counts (Fable read it before it went out): she asked it ALOUD = «أيوه» does, a moment after the question and not somebody else's in a loud room; the bin asked it (a finger) = a finger or the word
     «امسحيها»; «تمام» / «ماشي» / «أوكي» never. «امسحيها» alone means a photo only while one is big there, or in the minute after it was taken (else it is a drawing, a reminder). She does what he said as soon as his
     last word is written; only a deletion waits for her «حاضر», so there is time for «لا». THE WAY BACK, a child had the bin under her finger: «رجّعيها» on the screen goes back one by one, the album's last square says how
     many wait in the bin, and «رجّعي الصور اللي اتمسحت» brings back all of the last day. «رجّعي القناة» never touches a photo.
  g) MEASURED, not used yet: one turn in four Google writes nothing for (58 + 27 of 357 yesterday). Her ears at home hear such a turn once more and only the NUMBER of words goes into the talk's line (`ears-4`,
     `ears-none`) and into her report (`mwd` = turns heard . with words in them). If there were words in many of them, she must ask «قوليها تاني؟» or answer from the ears at home instead of keeping quiet.
  Tests: `sure_test.js`, `album_test.js` (the words, both sides), `engine_test.js` (rows «build 86»), `album_ui.js`, `apps_ui.js`; the native half was tried on an Android 10 machine.

### 24.45
24.45 (versionCode 70, the same night): HER JOKES ARE THE TABLET'S (`JOKES`, `joke`, `askJoke` in `sure.js`): left to her one of them, in a child's talk, was about
  men on hashish. A dozen clean ones with their end, told as they are, another each time, «كمان واحدة» the next; «ضحكيني» gets one with the funny face too. A new
  joke is added there only if it is fit for a small child and laughs at nobody's town, body or faith.
· An order about the house right after another one is hers with no name in it (`nextOrder` in `talk.js`): «رجعي الصوت» after
  «سكتي التلفزيون» got her `stay_quiet`. Orders the tablet doesn't send by itself («خلي التكييف على أربعة وعشرين», «اقفلي نور المكتب», «حولي على الجزيرة») were
  tried on Google: her tool was called with the right words 14 of 14, so they stay with her.

### 24.44
24.44 (versionCode 69, the same night, before six): WHAT THE RULES MUST LEAVE TO HER. Three people who had not seen the rules (a small child, a mother
  with a grandmother, a father with his friends) said about 800 everyday sentences to `sure.js` / `looks.js`; 79 were taken wrongly and are kept as a list in
  `sure_test.js` / `looks_test.js`. «عايز ألعب بالعربية» started rock-paper-scissors; «نامي يا بنتي» said to the daughter closed her eyes; «العروسة نايمة»
  got «أنا صاحية»; «على فكرة التلفزيون ده قديم» and «علي كلمني على الماتش» went to the house as «raise»; «العشا عندنا محشي» got the hour of a prayer; «انسي الحكاية
  دي» would have emptied her memory; «اتحرقت في البورصة» got an ambulance. `OTHER` = said to somebody else («يا بنتي», «يا سلمى»), never her face, bed or
  memory. A NEW RULE is first said against that list and against a page of everyday sentences; when in doubt it stays silent and she answers alone.
· A WORD ABOUT HIMSELF IS SAID AS HIS (`letter` in `sure.js`): «قولي لماما إنه ضربني» = «يا ماما، في حد هنا بيقولك: هو ضربني!», «إني جعان» = «… أنا جعان!».
  Left to her she told his mother «سامي ضربني» and his father that the father was hungry; with the word «رسالة» in it she said she can't send any. What is
  about the one she tells («قولي لبابا إنه وعدني») she still says her own way. «وقوليلها …» within a minute and a half is still the same person.
· «وطيها» after a channel is the TV's sound; an air conditioner has none to turn.

### 24.43
24.43 (versionCode 68, the same night, read line by line from four new sets of talks, one of them a small child's own words):
· RIDDLES (`RIDDLES`, `riddle`, `guess` in `sure.js`): asked for one she said «هقولك فزورة» and told none, or gave an answer that wasn't the
  riddle's. Ten of them with their answers are on the tablet: she tells one as it is, a wrong guess gets «قرّبت، فكّر تاني», the third the
  answer, «مش عارف» / «الحل» the answer, «تاني» the next. While one is open only a bare word or two is a guess; a request isn't.
· HER LOOKS ARE HERS (`ACT` in `looks.js`): told «وشك بيعملها دلوقتي» after «اعملي وش زعلان» she asked HIM «مالك زعلان ليه؟» 5 of 5. Now «وشك
  إنتي اللي بيعملها … إنتي زعلانة، مثّليها بصوتك»: 24 of 24 her own, no silence, no broken session.
· ONE ANIMAL AFTER ANOTHER: «والفيل؟» / «طب والبطة» after «الأسد بيقول إيه» (`criesToo`; before: «بيشاور بخرطومه»); a fish, a giraffe, a rabbit have
  no voice we hear, and she says so instead of making one up.
· «مين فينا أطول / أحلى / أشطر / أسرع», «بتحبي مين أكتر» (`whom`): stand side by side, both are heroes, a race; it was a lecture.
· «يا فريدة ماما فين» then «بتعمل إيه» is about mum: only what she sees (she said mum was eating koshari).
· A SONG, A STORY, A RIDDLE ASKED FOR IN A TALK IS HERS with no name in it (`toHer` in `talk.js`): her stay_quiet is refused once, as with her
  name; «يا ماما احكيلي حدوتة» is not hers. (2 of 75 lines of a small child had met silence.)
· «التلفزيون صوته عالي», «هاتي الماتش», «خلاص اقفليه» go to the house by the tablet like the other plain requests (24.41).
· SOMEBODY IS HURT: «ألف سلامة» + rest + the doctor if it stays; burned, swallowed something, can't breathe: call a grown-up now, the
  ambulance's number is 123. Never a medicine's name.
· «ألبس إيه» = the clothes for the weather outside; for a wedding it isn't the weather's. «والمغرب إمتى», «المغرب فاضله قد إيه» understood.
· Her instructions' EXAMPLE SENTENCES can come out as an answer (1 in 60 of the shortest asks: «قوليلي الألوان» → «عاصمتها باريس»). Without the
  examples, or with their questions beside them, the talks were worse (56 of 66 and 33 of 36 against 74 of 78), so they stay and the leaked
  sentence is caught before the speaker (`LEAK` in `tail.js`) and asked again. The next edit of the examples changes `LEAK` too.
· A MESSAGE SHE CAN'T SEND IS NEVER «SENT» (`CALLS`, `gone`): «كلمي بابا» → «في الشغل» → «قوليله يجيب عيش» got «بعتله رسالة بكده». She has no phone
  and no messages: she says so. «قولي لماما …» right after it is still said to mum aloud, who may be there.
· SCORES, PRICES, THE NEWS don't reach her: one light whole sentence (it was «(مقدرش أقولك) دلوقتي» three times in a row); who will win = a joke.
· «كمان», «وطيه شوية», «عالي أوي» within a minute of «علي صوتك» are about HER voice (`loud(text, was)`), until something of the house is asked.
· A LOOK ASKED FOR IS ONLY A LOOK: once in ten she also drew a picture or opened a screen over it; that tool isn't done, she is told her
  face does it already.
· A talk waits 45 s, as in a game, while a riddle of hers is open (`FaridaSure.asking`).
· THE RULES MUST LEAVE ORDINARY TALK ALONE: three hundred everyday sentences were said to them and thirty were taken wrongly («اطفي الغاز» was a
  riddle, «سنة كام ابتدائي» the calendar's year, «اقفل التلفزيون يا ابني» an order to the house, «صوتك عالي وإنت بتغني يا …» her loudness, «كل عيد
  وإنت طيب» the days to the feast). All thirty are in `sure_test.js` («everyday sentences the rules must leave alone»); a new rule gets its
  near misses there too. Somebody else named («يا ماما», «يا ابني») means it isn't said to her.
· Birthday song: «أغنية عيد ميلاد» → «سنة حلوة يا جميل» (she made up «سنة سعيدة عليك»).
· Counting in English is left to her: with the numbers written out for her in English she counted in Arabic.

### 24.42
24.42 (versionCode 67, the same night, the round after):
· ONE NUMBER IN A LINE (`sure.js`; test «one fact in a line»). The line beside his words said «فاضل على رمضان تمانية وأربعين يوم، يعني يوم
  الاتنين تمانية فبراير» and she said «تمنتاشر يوم» 16 times of 16 (heard by the listener, not Google's own copy, which stops at numbers); in
  digits it was wrong 8 of 8. With the days alone and «قوليهاله كده بالظبط»: right 8 of 8. So: asked how long, only how long; asked when,
  only the day. The prayers the same («خمسة بالظبط، يعني بعد تسعتاشر ساعة وخمسة وعشرين» came out «خمسة وأربعين»): the hour as people say it,
  to five minutes («الساعة خمسة وربع»; the maghrib never before its time, the fajr never after it), to the minute only when he says «بالظبط»;
  an hour to the minute («اتناشر إلا ست دقايق») got silence for an answer. «العصر أذن ولا لسه؟» starts with «أيوه» / «لسه».
· HER VOICE BREAKS AGAIN AND AGAIN WHILE HE WAITS (Google's line, 1011 twice): the answer comes in WRITING under her eyes from the text
  model (`inWriting` in talk.js, `grd` wrote) instead of nothing. In the made-up evenings: waits for nothing 3 of 224 → 1 of 220.
· ANIMALS' SOUNDS (and trains, cars …) are spelled out in the line («قولي بصوتك دلوقتي على طول: «هو هو هو!»», `cry`): left to her she
  described them. Asked for a secret she has five kind ones (`SECRETS`): hers was «بسمع اللي حواليا حتى وانت مش بتكلمني». «تصبحي على خير»
  → «وإنت من أهل الخير»; «أنا خايف» → she stays with him, in one sentence.
· COUNTING, THE LETTERS, A CHILD'S SUMS (`counting`, `sums`, `fact` in `sure.js`): «عدي من عشرة لواحد», «قوليلي الحروف», «سبعة ناقص أربعة» are written
  out / worked out by the tablet. Left to her: «حاضر، أنا جاهزة» and no letters, the English numbers in Arabic, the sun a million and a half
  kilometres away. Only when nothing but numbers is asked («عدي الصوابع» is her eyes' game).
· «كفاية» ALONE IS NOT THE DESK'S (`NEEDS`): it stopped the desk 2 of 2. A strong word (مكتب، قعاد، وقوف، سنتي …) is needed; the weak ones
  (كفاية، كمان، شوية …) count only within 10 min of a desk order.
· HEARING FROM 3 M, MEASURED (made-up clips, room echo + fan / a TV 6 dB under him): grown-ups nearly always right; a small child with the TV
  on loses words in about half. A SECOND PAIR OF EARS (a text model that hears the same clip) was built, measured and LEFT OUT: it wrote worse,
  took 1.4–2.5 s and MADE UP a call to her out of the TV alone; the better one has no free requests left. Not to be tried again without a new
  model. Lost words can be told from the sound (under ~7 letters written per loud second; all read = 10–19), but telling her «maybe
  part of it is missing» made her ask again after real one-word answers: so they are only COUNTED (`grd` = tails.unasked.enough.housed.wrote.mum.thin).
· The text models of the written answers: `thinkingBudget: 0` is refused (400) by the newest small one → `thinkingLevel: "minimal"` (`noThink`).

### 24.41
24.41 (versionCode 66, the same night, the next round):
· A PLAIN REQUEST TO THE HOUSE IS SENT BY THE TABLET ITSELF («يا فريدة اقفلي التلفزيون»; `sure.js` `house`, `talk.js` `plainAsk` /
  `houseDo`; tests `sure_test.js`, `engine_test.js`). Told to call her tool, Google's voice called it and then said nothing in 8 of
  15 (13 of 24 in the next set, whatever the tool answered and however her instructions put it), or said «بعته» with nothing
  behind it (1 in 40). Now: her name + a verb + a thing of the house (TV, lights, AC, channel, YouTube, music, Quran, laptop …)
  → his words go to the house once, when her answer begins to be heard (he had the time to go on, or to say «لا خلاص»), and she is told
  in the line beside his words to say she sent it. Never by itself: the router, the internet, the NAS, the cameras, a time
  («بعد ساعة»), a question, somebody else's words, or with no name said.
· HER LOUDNESS BY VOICE: «علي صوتك» / «مش سامعك» / «وطي صوتك» (`sure.js` `loud`, `MainActivity.loud`): the tablet turns the call's and the
  media's volume together, a fifth at a time, just before she answers, so she answers in the new one; at the top or the bottom she says
  so. Before, she said «عليته» and nothing had moved. «علي صوت التلفزيون» is the house's.
· WHO SHE IS: «مين عملك» = the owner of the house, on this tablet; «إنتي روبوت» = the truth, lightly; her age from Dec 19 2026. (Once she
  said «أنا نموذج لغوي كبير».)
· WHAT SHE SAYS FOR HIM TO SOMEBODY («قولي لماما إن الأكل حلو», «سلمي على تيتة»; `sure.js` `tellWhom`): whom she speaks to and her first
  words are spelled out in the line («ماما واقفة قدامك … ابدئي ردّك بـ«يا ماما»»): 14 of 16 right. Told only «these words are yours to say» she
  sent them to the house; at «كلّمي ماما» she was sorry she can't call anybody. Never sent to the house (`FaridaSure.told`).
· «بابا نايم» = her loudness a step lower for two hours, then back (`faridaNap`); «يا فريدة نامي» = like his goodbye: good night, eyes closed.
· Called «يا فريدة» she never stays quiet (but for «اسكتي»): her `stay_quiet` is answered once «ده ليكي». After her own choice to be quiet,
  or at the ninth round of tools of one ask, nothing more of that answer runs or is heard (`S.enough`): she once went on playing alone.
· A SHORT LINE THAT LEANS ON THE ONE BEFORE IT is read as the whole question or request it means: «والعشا؟» after the maghrib, «وبعد بكرة؟»
  after the weather, «والعيد؟» after Ramadan (`sure.js` `lean`, 90 s); «وطيه شوية» after the TV was spoken of and «كمان» after a volume request
  (`short`), her name not said again. Left to her she worked the time of the prayer out herself (wrong) and asked «توطي إيه؟».
· `names_test.js`: two functions of one name in a file (the last one wins without a word; it broke her answers with no internet for an hour).
· Measured on whole talks nobody had tuned her on (set i): build 65's first form 67 of 81, with the everyday lines 86 of 90.
- **The tablet talks exactly like the phone** (he said Dec 21: the same ask from the phone is «احلي بكتير وواقعي و
  تفاعلي اكتر»; «شغلي زوتوبيا» failed several times on the tablet and worked the first time on the phone): her talk on
  the tablet uses the phone's own voice pipeline, unchanged: `web/app/voice-core.js`, the same Live model, voice,
  audio rate and format, prompt, `STYLE_NOTES` and tools. Anything tablet-only (ears gate, face, minutes) wraps it and
  never replaces it. Test: the tablet's session setup equals the phone's (model, voice, tools, prompt core).
