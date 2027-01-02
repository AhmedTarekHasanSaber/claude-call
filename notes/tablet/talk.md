# التابلت: الكلام والرد والسكوت

## من ««فريدة» on the tablet» في الدفتر القديم
- **Talking to the tablet = talking to Farida, with no call** (he said Dec 19, on his phone's hotspot during a power cut:
  «ادخل عالواي فاي بتاع التابلت و سطبه. انا فضيلك التابلت بالكامل و عايزك عندك كامل التحكم عليه و عندك نفس القوه اللي عند
  فريده. المفروض لما اكلم التابلت كاني بكلم فريده بالظبط بس مش غير اتصال و بتفاعل اكتر و هيبقي عندها ودان شغاله طول م ال app
  مفتوح عالتابلت»). So: the tablet's voice is the call's فريدة exactly (the same persona, voice, Egyptian rules and
  lessons, the same tools and power over the house), but face to face: no ringing, no call screen, her ears on the
  whole time her app is open, more interactive (her eyes and face react, she can show things and look through the
  camera). The tablet is emptied for her: cloud Claude has full control of it (commands, updates, her screen), also
  while the NAS is off. Her persona and tools come from the same code as the call's, never a copy that drifts.
  He sharpened it the same day (photo of build 1 on the tablet): «عايزها تسمعني و تتفاعل معايا و لما اكلمها تتكلم زي
  فالمكالمات ب gemini api. اما الاصوات الحاليه فدي تعملها منها لنفسها او عند الحركات زي اللمس و الرج و الحجات دي». So
  her talk is Gemini Live (the call's API, model and voice); the little sounds she makes now are not speech: she keeps
  them only for her own moods and for touch, shake and the like, never in place of an answer.
- **She speaks only when called by her name** (he said Dec 19: «متتكلمش غير لما حد يرد عليها باسمها فريده»; his two exceptions:
  greeting people she knows aloud, build 23, and calling the children who pass, Dec 23, 24.53). Her ears
  listen all the time but nothing reaches Gemini Live until «فريدة» is heard (فريده / فاريدة / فريد with the male voice /
  Farida, `Talk.nameIn`). Kept by `talk.js`: each burst of speech (its first 3.5 s, then each next 3.5 s, at most 4) is
  written down by one short generateContent call on the same key (gemini-2.5-flash-lite, then flash-lite-latest,
  2.5-flash, flash-latest (build 9: the «latest» names keep her hearing when Google retires a model); a model that
  refuses a thinking budget of 0 is asked once more without it and remembered (`CHECK.plain`); ≤ 600 a day,
  1 a second, 1 per 6 s when nobody is in front of her; never a Live session); only her name opens a Live session, fed
  from that burst so it hears the name and the question. Why not a keyword model on the tablet: none exists for her name
  in Egyptian Arabic and there are no recordings of it to train one; this costs no Live session per voice in the room.
  When the check can't run (refused, no such model, 429, no internet to it) she falls back to a GATED Live session: her
  answers are held (never played), no tool runs, and what wasn't for her is dropped unless the live transcript holds
  her name; the last 10 sessions of the day are kept for her name. Once called, the talk goes on without the name.
  What she used to say on sight (a greeting by name, «انت مين؟», «خلاص عرفتك يا …», the house's late answers) shows on
  her screen and eyes and is SAID in her next talk (`Talk.social`, 10 min). Test: `wake_ui.js`.
- (اتغيّر: زاد على الاستثناءين: موجز الصبح (BUILD 146، `tablet/news.md`)، إعلان اللوحة (`board/board.md` 24.80)، الرسايل و«فكريني» (24.89 و24.91).)
- **Goodbye = her eyes close, her name = they open** (he said Dec 19: «لما تخلص كلام و تقول مع السلامه المفروض تغمض
  عنيها او تنام ولما تصحي تفتح»). A talk ends when HE says goodbye and she answered it (24.39: never on her own «مع السلامة»,
  end_call is no tool of hers any more), or ~9 s after her last word with nothing from him (he said «لما اسكت تقفل الكلام عشان توفر وقت دقايق الكلام»); the session closes and she sleeps
  (lids come down, slow breathing, z z z) and stays asleep — a face or a sound doesn't open them — until her name or a
  tap (any touch on her face since build 94, two quick taps too: 24.72). The next talk resumes the session's handle, so she keeps the context. Test: `wake_ui.js`.
- **A double tap = silent, another double tap = back** (he said Dec 19: «لما المس الشاشه لمستين تدخل silent mode لحد
  مالمسها مرتين تاني … ممكن اكون فاجتماع او مكالمه»). The same silence as «شششش» (orange, no sound, the session closed at
  once, her name ignored, kept over a restart). A single tap never ends it, and waits 330 ms so a double tap never opens
  a talk (`Shush.doubleSoon`). Two and no more since 24.49 (a child drumming on her isn't it). Tests: `shush_ui.js`, `wake_ui.js`.
- (اتغيّر: السكوت = من غير صوت بس، ولسه بتسمع اسمها وترد مكتوب، شوف 24.3؛ و«انميوت» بالصوت، BUILD 146.)
- **Her talk minutes, counted** (he asked Dec 19: «اعملها عداد بعدد دقايق الكلام عشان اعرف ممكن اكلمها كام دقيقه كل
  يوم»): the minutes Live sessions were open today (from local midnight), small by her build number «النهارده: ١٢ من ٩٠
  دقيقة» (`#mins`, hidden with her full face), in her heartbeat and `house farida state`. 90 min / 40 sessions a day is
  our own cap: Google publishes no free-tier Live minutes per key. Tests: `wake_ui.js`, `Farida2`.
- (اتغيّر: الحد ده اترفع، شوف 24.22 تحت.)
- **Her voice doesn't cut** (he said Dec 19 «الكلام اللي بيقطع»): her own voice in the mic made Gemini's barge-in cut
  her. While she speaks a burst goes to Gemini only if 18 dB over the room and held ≥ 0.7 s; her chunks start after a
  0.35 s cushion and play back to back on the AudioContext clock; the face checks slow down while she speaks; each cut
  is counted (`cut` in the heartbeat). Test: `wake_ui.js` (gap-free scheduling).
- **«شششش»: a finger on his lips = total silence, orange eyes** (he said Dec 19: «لما اعمل الحركة دي ... صباع علي بقي ...
  تسكتي تماما عشان ممكن اكون في اجتماع ... ولا تتكلمي نهائيا مهما كنتي بتقولي، وتعملي حركة زي شششش، زي سحاب بقك»; later the
  same day: «لما تسكتي ... لون عينك يتغير ... برتقالي ... عشان اعرف انك فهمتي»). Kept by `shush.js` (`window.Shush`),
  seen by `faces.js` (`shushTick`), judged by `hands-core.js`, drawn by `face.js` (`Face.silent`, the `shush` look, `zipper`).
- (اتغيّر: نفس السكوت بقى من غير صوت بس، شوف 24.3؛ وبيترجع بالصوت كمان، BUILD 146.)
  - Seen ON the tablet, no frame leaves it or is kept: MediaPipe's two hand models as OpenCV Zoo packs them (`vendor/hand-palm.onnx`
    3.9 MB + `vendor/hand-landmark.onnx` 4.1 MB, Apache-2.0, in `vendor/LICENSES`), run by the same onnxruntime-web worker as
    her faces (`faces-worker.js` op `shush`, loaded the first time it's needed, not at start-up). BlazePalm finds a hand in the
    frame, a palm near a face's mouth gets its 21 landmarks; `HandsCore.shush` judges them on the FACE'S axes (mouth width = 1,
    up = from the mouth to the eyes, so a tilted head or tablet doesn't matter): index straight and long, ≤ 40° off up,
    ≥ 2 of the other three folded, the tip between a little under the lips and half a mouth above the nose, the finger
    crossing the lip line within half a mouth width of the middle, a hand the size of a hand at that face. A hand on a chin or
    cheek, a phone at the ear, a spoon, an open palm, a fist, a finger pointing elsewhere: no. It must be HELD (`Holder`: ≥ 4 of
    the last 6 looks over ≥ 0.8 s, the fingertip within one mouth width): a flick doesn't count.
  - Cost: only while a face is in front of her and she isn't silent already, never in the dark / hidden / with nobody there;
    one look a second, 3.5 a second while a hand is near a face's mouth (day AND night), one per 1.5 s at night otherwise
    (node: palm 47 ms + landmarks 32 ms; the MatePad is slower, not measured). `?noshush` turns it off. Five failed looks in
    a row turn it off for the session. Fixed in build 9: at night (23:00-06:00) the 1.5 s cadence also applied with a hand
    near the mouth, and the Holder keeps only the last 3 s, so 4 looks never fit: the gesture could NOT work at night (found
    because `shush_ui.js` failed when run after 23:00; it now forces `?day` / `?night` per case and has night cases).
  - Checked on 60 real «mute» photos (HaGRID, CC BY-SA, tests/hands/SOURCES.txt): 82 % of single looks say yes (so a held
    gesture is certain within a second or two), and 0 of 170 photos of other hand poses (one, call, palm, fist, ok, like, peace,
    stop, dislike) say yes. Hard negatives with the hand AT the face (chin, eating) are held off by the geometry, not by photos.
  - Silent = her voice stops mid-word: the Gemini session is closed (`Talk.hush`: its socket and both audio contexts, so nothing
    queued plays and nothing pending is said), nothing she was about to say survives (the house's news, a greeting), no new
    session (`Talk.open` refuses; a voice, even a loud one, never wakes her), no greeting / «انت مين؟» / police act, no chirp,
    siren or reaction sound (`Face.muted`), and the native cameras' sound is off (`FaridaNative.silent`, `MainActivity.silent`).
    No «shh» sound at all, only the zipper sliding shut under her eyes (about 1 s, then it fades) and the eyes drawing in.
  - Eyes: `ORANGE` [255,138,0], used by nothing else (cyan normal, coral red = angry, red/blue = police, blue = sad, pink = love).
    `st.lock` overrides the colour every frame, so it survives blinks, every expression (hearts are drawn orange, police is
    orange), asleep, the small eyes over the clock, and a restart: it's kept in localStorage (`shushSince`) and orange from the first
    frame after the app starts. Test: `shush_ui.js`.
  - Resume = a DOUBLE TAP only (Dec 19, he changed it: a single tap no longer resumes her; a double tap also turns it on). Not his voice (he allowed
    a safer rule): a meeting is full of voices and her ears can't tell his from the room's; waking her on speech would defeat it.
    The tap doesn't open a talk («أيوه؟»): the orange goes, she smiles, a soft chirp, and she listens as before. Cloud Claude can
    end it by clearing `shushSince` and restarting her. No timeout: she stays silent until touched, as he asked.
  - Tests: `hands_test.js` (the anchors, the letterbox, the decoding, the upright crop and the way back, the pose on synthetic
    hands incl. a tilted head, the holding rule, the models' shapes + timing), `shush_ui.js` (A: the silence in the page; B: the
    chain on real photos). Both run from `page_ui.js`. Update to the hand models = change `vendor/*.onnx` and run both.

(من طلباته مساء Dec 20 وهو في البيت، build 22-24:)

- «عايزها تتعلم من نفس كلام farida mobile عشان تطور بسرعه»: her mind also learns from his calls with the phone app
  (the NAS's call logs) (build 23).


### 22.3
- 22.3 (versionCode 25, Dec 21 night): the minutes count ONLY real talk (his voice or hers, `talk.js` `countOpen`; the
  open time in all stays as `oall`), his ask «الدقايق تتحسب علي الكلام الحقيقي بس»; why each talk opened is in her
  heartbeat (`sw` n name / t tap / g gated / o other) to find the rest of the waste. The kill switch fired by accident
  4 times in 4 min: now a 3 s hold arms it (white ring, her eyes ask), only lifting the finger then quits; sliding away
  or resting 5 s more = nothing (`app.js`; test `quit_ui.js`).

### 22.4
- 22.4 (versionCode 26, Dec 21 morning, «انا كنت نايم، ازاي اتكلمت و انا نايم ٧٨ دقيقه»): overnight in a dark room
  the NAS ears wrote «فريدة» into the room's hum 475 times (the hot word prompts whisper), 38 talks opened. Now:
  (1) nobody seen in front for 10 min = `strict`: the NAS hears a name hit AGAIN without the hot word, and only a
  name heard both times wakes her (`agent.py` `farida_hear_in`, `strict_no` in `house farida ears`; a tablet that
  doesn't say is strict); the «unsure» rescue needs a face (or a near voice with someone seen in 2 min).
  (2) a talk nobody answers ends 7 s after her last word (`no reply`, heartbeat `nr`) and costs 0: the minutes count
  only a REAL talk: his first words hold more than her name, he answered her, or a tool ran (`S.real`).
  (3) 3 talks her name opened with no answer within the hour, nobody in front: her name opens nothing (`wc`) until a
  face or a touch. Tests: `wake_ui.js` (strict, no reply = 0 min, the cap, a real reply counts), NAS
  `test_hear_strict_night_noise` (a night of hum → no name).

### 24.3
- 24.3 (versionCode 33, Dec 21, he CHANGED the silence: «عايز لما بعمل double click عالشاشه يبقي معناه ان فريده تسكت لكن
  مش تبطل تسمع او حتي تكتب عالشاشه … كل الموضوع بس تبقي silent عشان لو انا فاجتماع»): silent (double tap, «shh») =
  NO SOUND only. Her NAS's ears still check her name while silent; her name → `wakeByName` answers in WRITING under her
  eyes (`writeTalk`, its note says she is silent for his meeting: no sound, no tool with sound unless he asks), never
  a Live session, never aloud (not the offline voice either). Orange eyes, a double tap to end it, kept over a restart:
  all as before. Heartbeat `silw` (names answered in writing while silent). Test build9_ui I6.

### 24.8
24.8 (versionCode 39, Dec 21, «فريده تابلت بترد ببطئ شديد و مش بتتعرف عالناس الجديده بسرعه»): (1) a warm Live
session: when a voice right at her (or a face in front) goes to her NAS's name check, the Live session connects at
the same time (her prompt for «her name»), so her name opens a talk already connected, like the phone's call that
connects while it rings (`warmUp` / `dropWarm`: unused = closed after 12 s, ≤ 1 per 15 s, ≤ 80 a day, never while
silent / asleep / at night / out of minutes, never when something waits to be said in her first answer). Heartbeat
`wrm` made.used.dropped and `lat` = medians: connect ms . her first sound after her name ms (insights warm / lat_ms).
(2) faces: a new face is kept after 3 clear looks / 2.5 s (was 4 / 4 s); a face she doesn't know is looked at every
0.55 s (was 0.9); someone with < 8 looks learns a sure look (≥ .44, was .5) every 30 s (was 2 min). The owner's
rules are unchanged. Tests: build9_ui I10, test_farida2 (insights).

### 24.65
24.65 (versionCode 87, the night of Dec 23-24): A ROOM WITH CHILDREN IN IT DOESN'T STOP HER VOICE. His words of these days: «عايز حل نهائي لمشكله التواصل دي», «ولما نناديها متردش او تتاخر فالرد».
  Read in the marks of Dec 23's 49 talks: THIRTY TIMES she stood still in the middle of a word for a noise nobody had said a word in, ten of them for 4 to 10.6 s (each burst of a noise made a piece of
  its own and each was waited for in its turn), and six asks waited up to 7.6 s for a last piece with nothing in it.
  a) HIS WORDS DECIDE, not how loud the room is: she stops for a sound at once as always, and with not a letter of it written in 1.6 s (2.2 s for a voice across the room) she goes on by herself. Never longer.
     What comes of it later is still his turn (`setAside`, `standsStill`).
  b) His words are here and the noise goes on behind them: she is asked with them, and doesn't wait for the noise to end (`wordsOver`, `dry` / `dryEnd`: as long as that voice's own words take to be written).
     What the house is to do waits longer (2.6 s, 3.3 s for a far voice), «شغلي المروحة … بس بعد ساعة» is one order.
  c) A noise that stopped her for nothing doesn't stop her again for 30 s unless it is clearly louder (4 dB, and 2 more each time); a voice whose words came late counts for none (`falseStop`, `wasHim`).
  d) A word said INTO a noise is heard: it was lost before (`setAside` opens its piece again); the same words written once more, or their beginning or end only, aren't asked twice (`sameAsk`).
  Measured on made-up rooms with children in them (`engine_soak.js`, `KIDS=1`: every voice at its own distance and with its own delay): 42 evenings; longest stand-still 15.9 s before, 2.3 s now; an answer with a
  loud noise right behind the question 8.2 s before, 3.6 s now; seventeen of ninety such questions got no answer before, none now. NOT solved: a voice only as loud as the noise itself (0 to 4 dB over it) isn't heard over
  her story, she hears it when she stops; and two people talking to each other near her while she tells one still make her stop.
  Fable read it before it went out (8 points; the worst: a far voice whose words are written slowly was answered on half of its question). Tests: `engine_test.js` (rows «build 87»), `scribe_test.js`, `engine_soak.js`.

### 24.69
24.69 (versionCode 91, Dec 24): SHE SINGS, AND HER NAME ALONE IS ANSWERED AT ONCE.
  1. THE SONGS. He said (Dec 23): «عايز فريده تابلت تتفاعل اكتر يعني تتعلم تغني مقاطع من اغاني زي if you haby and you know it و حجات كده للاطفال». Thirteen songs, 23 verses, seven in Egyptian and six in English:
     «لو مبسوطة وفرحانة», «نجمة نجمة إنتي إيه», «عمو سالم عنده غيط», «قومي يلا يا قمر», «بابا جه من الشغل جه», «سنة حلوة يا جميل», «التعلب فات فات»; If you're happy, Twinkle, Old MacDonald, Row your boat, A B C, The itsy bitsy
     spider. Only traditional / public-domain tunes with their old words, or words of our own («بابا جه», «عمو سالم» …): never a song that somebody owns.
  · IT IS HER VOICE (the phone's voice he chose, «Farida 1 phone / افضل»), and it really sings: each line sung by it on the bench, then put exactly on its notes at home, with a small band, claps and a second voice under it
    (`farida/tools/songs/`: `book.py` the songs, `make.py --takes … --out …`; a take that isn't sung, or whose words aren't heard, is refused and named). The sounds are in the app: a song needs no internet, no minutes of Google.
  · ASKED by anybody in her own words: «غنيلي», a song's name, «واحدة تانية», «تاني», «بتعرفي أغاني إيه», English too; `songs.js` `asked()` decides it on the tablet, before Google is asked (215 sentences that ask, 223 that don't:
    «بابا غني» is rich, «ماما هتغنيلي» isn't to her, a song «على التلفزيون» is the house's). Google's voice can start one too (`play` / song), and she may call a child to sing with her: only after a yes. She never sings by herself.
    One she has not sung for the longest comes first. A song she doesn't know («شخبط شخابيط»), a prayer's calm minutes, no sound of it = she sings two lines herself, as before.
  · SHE SAYS «يلا نغني سوا!» at once, the song follows (its sound is unpacked meanwhile). Her words light up one by one under her eyes, two hands clap / stamp on the beat, each verse has its picture; the screen follows the sound's own clock.
    Her eyes and her build number stay in sight. Nothing is asked of Google while she sings.
  · IT STOPS at a finger, at her name (she listens then), at «كفاية» / «بس خلاص» with no name; at once for the silent mode, a meeting, the screen off, an app, the cameras. After a whole one she asks once «نغني واحدة تانية؟» and listens a moment.
  2. HER NAME ALONE, OR A TOUCH: «أيوه؟ أنا هنا.» AT ONCE. He said: «لما نناديها متردش او تتاخر فالرد». Measured on the tablet that morning: 8.7 s and 10.6 s from her name to «أيوه» with a noise in the room, 5.2 s the middle of Dec 23: Google was
     asked to say it, after a wait for his words. Now nine little sentences of her own voice live on the tablet (`kept.js`, `kept/`, made by `farida/tools/songs/kept.py`): 0.9 s after the last of her name, when what goes on after it is 5 dB
     softer than he was (a room that never gets quiet: 1.6 s, a far voice 2.4 s, if it is as it was before he called and nobody has written a word of it), one of them is said and nobody is asked for it. Made-up rooms, the end of her name →
     her voice: 1.8-3.7 s before, 0.9-1.3 s now.
  · ONLY A BARE NAME: a word beside it («فريدة غني», «فريدة شكرا», «فريدة اسكتي») is a wish, and never while he goes on speaking: her ears at home AND her pen must have her name and no more (`bareName`, `onlyCalled`).
  · WHAT HE SAYS UNDER IT ISN'T LOST: her pen hears on through it, however softly he speaks (`hearOn`); her own sentence coming back through the room is taken out of what it writes (`scribe.js` `echo`). His words then go to her with
    «ناداكي باسمك ورديتي عليه خلاص», so she doesn't greet twice. 81 made-up calls in nine rooms: no word lost.
  · Found with it, older than today: a turn closed at Google and let go of before its words were here made the NEXT one unwritten (Google writes none that begins too early): `Scribe.leave` keeps its place in the line now.
  3. THE FIRST SENTENCE AFTER A START WAITS FOR NOTHING. Found in the marks of the real talks: her page stood still for 1.2-1.5 s at the very moment she was asked, and half a second more at the next sentence, 9 times since build 78, always the
     first ones after her page had started: every rule about his words is a pattern the browser makes at its first use, and the 81 moves have four long ones each. Now they are made one by one in the first quiet seconds after a start (`ready.js`).
     At a processor held back 7 times: 220-460 ms -> 20-36. Her log says «ready: N word rules in … ms»; rules that still hold her page for more than 0.12 s leave the mark `rules-<ms>` in the talk. A new list of long patterns belongs in ready.js.
  Fable read 1 and 2 before they went out (8 points, all mended; the worst: «فريدة غني» would have got «أيوه؟» and no song). Heartbeat `sng` = sung to the end . begun . asked by voice; in `house farida talks`: `sing`, `kept`, `end-name`, `no-sing`, and
  tools with their names (`tool-play.song`). Tests: `songs_test.js`, `sing_test.js`, `songs_ui.js`, `singtalk_ui.js`, `scribe_test.js`, `ready_test.js`, `farida/tools/songs/test_songs.py`.

### 24.86
24.86 (versionCode 107, Dec 26, the same night, its next round): HER LINE STOPPED BREAKING ON GAMES, SONGS, FILMS AND «افتكري»: IT WAS THE SHAPE OF HER TOOLS.
  · It corrects 24.85, which said that the sentence breaks the line whatever the setup is. Not so: the same sentences with no `play` tool never broke («Internal error», 1011), so the tools were looked at one by one on the
    house's bench (jobs r107a … r107i on the branch `farida-bench`, her real setup, her real voices, the words written as the tablet writes them).
  · FOUND: (1) `play` with its list of fifteen games, its actions and its cell: 7 of 12 broke. With ONE free text field and nothing else: 0 of 22. One number more in it: 2 of 10 again. (2) The word «required» on any
    tool's field: the same five sentences («افتكري إني …», «انسي …», «شغلي فيلم …») broke 6 times of 10 with it and twice without. (3) `people` with its «do»: a tool for each (`people`, `meet`, `remember`, `forget`)
    ended it on her main voice, and she really calls it, where before she promised and called nothing.
  · NOW, with the whole list exactly as the tablet sends it (taken out of her page, the apps' tool and all her screens in it): 23 of 24 different sentences answered on her main voice, 9 of 9 on the second. WHAT IS LEFT: a
    film or a cartoon by its name («هاتي سبونج بوب», «عايزة أتفرج على توم وجيري») still breaks the main voice now and then, in each of four shapes of the `tv` tool tried; the second voice, which takes over at once, answers them.
    On her SECOND voice (it takes over only when the first breaks) the four tools broke 3 of 5 and the one tool none of 5, so it keeps the one (`second(model)`); there
    «افتكري …» may still be promised with no call (`taught.js` keeps such a sentence by itself anyway).
  · KEEP: a tool of hers has as few fields as can be, free text before lists, never `required`, and a new one is measured on the bench on both voices before it ships.
  · Which game his words mean the tablet finds (`gameOf()` in `voice-tablet.js`, `FaridaGames.named1`): the names in Arabic or English, the old ids, a contest = the one with a star, none of them = another game, «خلاص» = stop.
  · An independent reviewer read it (the advisor's own model at its limit): twelve findings, all handled. The gravest: with nothing `required`, «رجّعي النت» sent without its action would have CUT the internet (`netPick`): the
    tablet refuses such a call now and asks for the action. Also «خلاص نلعب استغماية» only stopped, «start» was a star, a song's title or «حدوتة» began a random game (`none` → she tells it herself), an abandoned X-O board.
  · إكس أو: her cell was a number in that tool, so the tablet plays her move now (it did whenever she was late), 1.6 s after his, and her voice only says a word. The game named again in the middle doesn't wipe the board.
  · A second safety: a line that breaks all the same opens again WITHOUT the games' tool for that one talk (`makeLive(…, lean)`).
  Tests: `engine_test.js` «build 107» (two), `faces_ui.js`. NOT KNOWN: measured with written words and made-up answers of the tools; not heard yet from the family on the tablet.

### 24.89
24.89 (versionCode 110, Dec 26, the night's fifth round): A MESSAGE FOR SOMEBODY WHO ISN'T HERE (`carry.js`): «قولي لماما لما تيجي إني جعانة».
  · She promises it word for word («حاضر! أول ما أشوف ماما هقولها.»), keeps it when the talk is over, and says it, with who sent it, the moment that face is in front. Before it she said «حاضر» and nothing was kept.
  · KEEP: a face she doesn't know is never promised («أنا لسه ماعرفش وش أحمد»). Kept only when she promised. Not heard = again later (2, 5, 15 minutes, an hour), said = its words are wiped at once, two days at most.
    Never at work, at night, silent, in a meeting, a game, a song. Its words are on the tablet only, in no log; they go to Google when they are said, as her talks do. The board of stars isn't hers to change this way.
  · «قلتي لماما؟» gets the truth, «في رسالة ليا؟», «انسي الرسالة».
  · Measured on Google (24 calls, made-up names): asked in English 11 of 12 were passed on whole and one wasn't said (she asks again); in Arabic two came out cut and five had a made-up name for «ماما» / «بابا».
  · Read by an independent reviewer before it shipped: ten things, all handled. The ones to keep: «أوعي تقولي لماما …» is never told and never promised; it is kept at the promise itself, from his whole words, never guessed after the talk;
    «said» = that very answer was heard to its end; an unsaid one stays; a closed mic: her usual hello comes and the message waits.
  Tests: `carry_test.js`, `engine_test.js` «build 110».

### 24.91
24.91 (versionCode 112, Dec 26, the night's seventh round): «فكريني …» (`carry.js` mindLine / remind / time): kept for him who asks, said when SHE SEES HIM after it: «لما أرجع» = after ten minutes away, or after the day / the hour / «بعد نص ساعة» he named.
  · KEEP: she is no alarm and says so by her words («أول ما أشوفك … هفكّرك»); a medicine, an oven = «حط منبه على موبايلك كمان»; a time late at night = in the morning (she is silent at night); a time she can't keep = she says it, never a promise.
  · Only for one she sees alone, or whose voice she knows; its words are in no log and are wiped once said; «انسي التذكير» takes one of his own only. Kept on the tablet, at most two days after its time.
  · Measured on Google: 10 of 10 reminders said to the right one with the whole thing (once she guessed which match: now told not to).
  Tests: `remind_test.js`, `engine_test.js` «build 112».

### 24.93
24.93 (versionCode 114, Dec 26, the night's ninth round): who was just given a message answers it within a minute, «قوليله حاضر» / «ردي عليها إني جاية» (`carry.js` backLine): kept for the one who left it, said with what it answers. She never asks for an answer by herself.
  · KEEP: only the one who was told can answer, and only the sender gets it; the words are wiped once said, as every message's. Measured on Google: 8 of 8 brought back to the right one.
  · A touch where the «المايك مقفول» button stood a moment before (a written line moved it) opens the mic (`ear.js` meant()).
  Tests: `back_test.js`, `mic_ui.js`, `engine_test.js` «build 114».

### 24.51
24.51 (versionCode 76, Dec 23, his «ولما نناديها متردش او تتاخر فالرد»): HER PAGE STOOD STILL AT EVERY LOOK. Measured on the tablet by 24.50's probe: with somebody in
  front the page stopped for more than 0.1 s 155 times in 95 s, up to 1.4 s, and a small question to the NAS in the house took 0.1-0.9 s. The reason (mine, since build
  14): each model (a face, a hand, her name's sound) was asked by the page itself (`FaridaNative.onnxRun`), and a page that asks Java stands still till the answer comes;
  her ears, her answers and her voice wait in that same page.
· THE MODELS HAVE A LINE OF THEIR OWN (`Onnx.line`, `faces-worker.js` `lineOrt`): Java gives the page a message port, the page hands it to her worker, and from then on
  only the worker and Java talk: two threads there (what she sees; her name's sound, which never waits behind a face). The camera's frame goes over as a picture
  (`createImageBitmap`), checked once against the bytes the page reads itself (the check is written down first: twice never back on a build = no pictures). It falls back by itself to the old way: the line doesn't come in 45 s, can't load a model,
  three in a row not answered or refused (each of the two threads counted alone), or two starts in a row that never finished loading (then not tried for 6 h). Nothing
  that waited for it waits on. While her answer is on its way she looks at faces once in 1.5 s. `house farida state` → faces `ort: line`, `page: 0`.
· WHO KEEPS THE PAGE BUSY (`busy.js`, first of her files; `house farida selftest still`, then `selftest full`): 15 s as she is and 15 s with no looks: how often and how long
  the page stood still, her eyes' frames, and the time each timer / frame loop / message of hers took, by the line that started it («i talk:2711»: i a repeating timer,
  t a one-shot one, f a frame, m a message), beside the long tasks Android itself counts (`not` = those nothing of hers explains). Look there before guessing.
· Small ones: the day's name is made once, not several times a second; the sound kept ready before she is heard starts over (it had grown on a page that stood still) and
  is reported (`cus` = 1/100 s . holes in her sound). Advised by Fable (he asked for it Dec 23). Tests: `line_ui.js`, `selftest_ui.js`, `test_self_test.py`.
· NO CRESCENT IN DAYLIGHT (he told her Dec 23, just after Asr, that a crescent by day is wrong, and she made up a reason): the small sign over her eyes in a prayer's 3 calm minutes is a
  mosque from sunrise to Maghrib and the crescent only after dark (`Prayer.signOf`); her prompt says what the sign is while it is up and for 5 minutes after. Test: `prayer_test.js`.
· WHAT HE SAYS IS WRONG WITH HER IS HERS («بيقطع جامد», «انتي بتردي بعد 100 سنة», «بنادي عليكي ومبترديش», «بلّغي … إن ده غلط ومفروض يتصلح»): she had blamed his net and made reasons up
  while her own page stood still. Now one set sentence: it is her side and it is written down (`GRIPES` in `sure.js`); and it is: a mark in the talk's line (`gripe-cut|late|deaf|fix` in
  `house farida talks`) for who repairs her. Look for `gripe-` first when reading her talks. Tests: `sure_test.js`, `engine_test.js`.
· THE LIVE CAMERAS WAIT FOR NO PRAYER (his «بنفس الطريقه»): the first real event after 73 came at 14:43, in Asr's 3 calm minutes: the TV showed it live and she only had its split screen
  later. Live they are muted, so they come up in the calm minutes too, as on the TV; what is shown after an event still waits for them to end. Test: `seen_test.js` part 11.

### 24.50
24.50 (versionCode 75, Dec 23): WHERE THE REST OF THE DELAY GOES IS MEASURED ON THE TABLET ITSELF: the same ask takes 1-2.5 s to her first sound from the NAS and
  3.5-4.7 s from the tablet. `house farida selftest net [bare,hers,awake,blob]` (then `selftest full`): the way to the house, to Google, a bare session, one like a talk's,
  one with the Wi-Fi's radio held awake (`FaridaNative.wifiAwake`), one read the old way (Blob), the writing line, and how long the page stood still; the NAS does the same
  asks in the same minute (`here` in self_test.py). Nothing is heard, said or shown, so it runs while she is silent and with him there; only never in a talk.
  Heartbeat `cnx` = how long her lines take to open, ms: her voice's.the writing one's.the longest. Tests: selftest_ui, test_self_test.

### 24.49
24.49 (versionCode 74, Dec 23, his «ولما نناديها متردش او تتاخر فالرد» / «بتتكلم من غير ماحد ينادي اسمها» / «عايز حل نهائي لمشكله التواصل دي»): WHY SHE WAS
  STILL SLOW AND DEAF BY DAY, read off the tablet's first real morning with the words way: 122 of 124 «her name» of the quick hearing were the TV (one every 20 s), and
  each opened a talk: the ready session was gone and nobody could call her for 2-7 s; his first talk waited 3 s for a session, 4 s for a noise in the room, 2 s for
  Google's late final words; and a turn with nothing in it, closed at Google, spoiled the words of the next one (my own bug of build 64: measured 8 of 8).
· MAYBE HER NAME (`hunch` in talk.js) opens nothing: that moment goes to her pen (scribe.js) while her NAS hears it again. Her name in the words, or the NAS's yes → the
  talk opens with those words already written, by the session that is ready. Not there → nothing happened: no session used, no sound, no eyes (after two wrong ones in
  half an hour her eyes move only once it is sure). The room is heard on all the while, so who really calls her in the middle of the TV is heard.
· A NOISE IS NOT HIM (`setAside`, `S.hum`): a second and a half with not a word written and she goes on (her hello, her story, a tool); it goes on behind her, its turn
  still open at Google. The first word in it, or a voice clearly louder than it, makes it his turn. The same noise stops her once. A room as loud as he is: his words
  standing still for 1.6 s end his turn, not his loudness.
· HER PEN (`scribe.js`, measured Dec 23): a turn is closed at Google only when a word of it was written; else it stays open and the next one goes on in it. The same words
  twice get no final ones: the ones so far count. What Google leaves out of a repeated beginning is put back. A line that never wrote a word is tried with a word of
  ours (`word.js`, a computer's voice, never heard by anybody); twice dead → a voice with ears of its own hears him. Late final words that say no more: she isn't asked again.
· HIS SENTENCE IS CLOSED AT A BREATH (`early` / `closePiece` in talk.js). In his real talks of that day she was asked twice or three times: the words that come while he
  speaks lack his last one for 0.2-1.5 s (24 real Egyptian phrases, 17 speakers), so she was asked without it, then again. Closed 0.36 s after his voice the very same final
  words come (18 of 18), 0.6-0.9 s after his last word against 1.3-1.8. So: a breath closes the piece and she is asked once, with all of it; he goes on → another piece of the
  same ask, her answer to the half is never heard, and nothing goes to the house before he is done. Her name was heard in it for sure → closed at once. The answer still
  waits for the end of his turn (0.7 s of quiet): she never talks over him. Her answer, and what it does in the house, also wait till every piece has its final words
  (`owed`, 3 s at most: «شغّلي المروحة» … «بس بعد ساعة» is never done by half), and a word more at the end («… لأ»، «… بكرة») is never «the same words» (`saysMore`).
· HER VOICE'S LINE BREAKS (Dec 23: she was cut in the middle of a word and then nothing): what has come of her answer is heard to its end (`broke`), and on the new line she
  goes on from there (asked «وبعدين يا فريدة؟ كمّلي، كنتي بتقولي: «…»»: 5 of 5 at Google's; as a note in brackets 3 of 5 stayed quiet), or starts again when less than
  2.5 s were heard. His own words that were being written then are kept for the new line, and the order in them still goes to the house, once.
· HIM OR THE TV, by how loud: half way between his level and the TV's, 6 dB over the TV at most (`between`, when they are 5 dB apart: who calls loudly goes on 6-11 dB softer),
  the TV's learnt between the talks and from what talked before his first word (`before`), only from what goes on and on (`steady`: one sentence of somebody else was taken
  for a TV and he wasn't heard any more). Over a TV that never pauses he can still talk over her (`rises`: the room got louder; 78 of 212 lost before, none now). A TV that goes on behind him no longer holds his turn: 1.4 s after his last word (110 real sentences mixed with one: 1-2.7 s, before 1-9.5). Who
  is as loud as the one who called her is hers; what is as loud as the TV gets one answer at most, four with a face in front, then the talk closes (`forHer`).
  His voice raised over hers isn't taken for his usual one. A talk that closes in the middle of a noise: she listens for her name in it at once, not when the room is quiet.
· «امممم» in a quiet room is him: she waits. An everyday word is never a person's name (`realName` in faces-core.js). Google's own thoughts, written after his words now and
  then («* *Context:* The user is asking…»), are cut (`his` in scribe.js). Messages of both lines are read in the order they came, as bytes.
· To find the rest of the delay on the tablet itself: `lat` = calls.answers.… + ask → Google's first word back + last ask → her sound (10 ms units); `hgk` ends with the
  moments the tablet stood still (count.longest ms; `stall-` in a talk's marks); the end of `dev.vol` = the Wi-Fi's strength, speed and band; the self test's marks `ack-` and `rx-`.
· SILENT (24.3) she writes only when it is her name for sure, with his whole sentence. What they say among themselves gets no answer (52 written answers nobody had asked for, one
  morning, 273 on the next: a TV fed one written talk for hours, films were put on her screen and a command sent to the house); without her name only right after a question
  of hers, twice in a row at most (three times when she writes because her voice can't): `goesOn`.
  A written talk is told like the voice's (`WR.rec` → `Mind.talked`), so `house farida talks` shows every talk: silent, or with no word of his written down = its times only.
· SILENT WITHOUT ANYBODY KNOWING (Dec 23): 26 calls by her name that morning met a silent Farida, against 3 talks aloud; the day before he took it for a broken voice. His rule
  stays (two taps = silent, two taps = back, 24.3), but two and no more (shush.js): a third tap within .45 s = nothing, five in a row less than a second apart = a child
  drumming (she laughs, and is again what she was); in a talk two taps still hush her at once; taps on the posters never count. Who calls her while she is silent is told
  first, in writing: «صوتي مقفول دلوقتي، فهكتبلكم. دوستين ورا بعض على الشاشة ويرجع.» (`tellSilent`, once in 20 min). Heartbeat `shu` = on.off.drummings.minutes.told.
  Test: shush_ui, quit_ui, touch_ui 10, engine_test «silent …».
· THE POSTERS (Dec 23, a child tapped one 27 times in 50 s: 27 orders to the TV at once, none played): one film at a time, on her side (`Kids.go`, `kidPlay`) and on the
  NAS (`_kid_go`): the others go dim, «بفتحه على التلفزيون…», the same film again = the same answer, another one = after the first has landed, the last one chosen. Tests: engine_test (the rows «a TV that says something like her name all day long», «a noise in the room …», «silent …»), scribe_test.
  Two reviews by three readers each (Dec 23), every fault shown by a script first: the rows after «the second review of build 74» in engine_test. The same evenings made up at random
  (`engine_soak.js`, 11 seeds × 6 evenings): every call answered, 2.6-3 s in the middle.
  Heartbeat: `grd` ends with the noises set aside; `pen` ends with how long our own word took; `dbt` = names sure.wrong.trusted.

### BUILD 146
BUILD 146, HER VOICE OFF AND ON BY VOICE, TWO RINGS (Dec 28). He said «عايز التابلت يستجيب لأوامر الصوت بالميوت والانميوت … تقول له اتكلم او انميوت يعمل انميوت لنفسه»: «فريدة ميوت» = the silence of his
  two taps (orange eyes, she writes); «انميوت» (no name needed), «فريدة اتكلمي», «رجعي صوتك» bring her voice back (`voiceSwitch` in talk.js: the whole sentence must be that, heard by the house's ears, Google
  isn't asked). The two taps stay. A MIC closed by hand hears nothing, so only a finger or his phone opens it. He said «عايزِك تشيلي الميكروفون اللي موجود تحت على الشمال … تحوّلي عدد دقايق الكلام
  والإنترنت لدايرتين»: `rings.js`: minutes out of his phone's «أقصى كلام في اليوم» (tune `minutes`), internet out of the tablet's usual day; amber / red near the end; they take no touch. The mic's button is
  the one at the top left. Tests: `engine_test.js`, `mic_ui.js`, `build9_ui.js`.

### 24.39
24.39 (versionCode 64, the night of Dec 22; he said «فريده بتتكلم من غير ماحد ينادي اسمها / ولما نناديها متردش او تتاخر فالرد /
و سعات كتير ترد غلط / و بتقول مع السلامه كتير و متردش علي كلامنا … عايز حل نهائي لمشكله التواصل دي … اسهر عليها»): the
whole way of talking is new. Read this before touching her talk; every number was measured on Google's side from the NAS.
· CAUSES found in her talks and heartbeat: the whole room was streamed to the voice (a TV answered, half sentences, 17 cuts
  in 10 min), a talk opened on ONE hearing of her name (of 11 openings in one evening a second hearing confirmed none), notes were
  sent as turns, the old session was resumed with its old mistakes, 29 tools (the voice read their names aloud:
  «end_call»), and the phone's own call rules (goodbye, end_call) face to face.
· HIS TURN is marked by the tablet itself (`turn.js`): over 0.7 s after his last loud moment, 0.9 s when his words are
  written (`WORDS_TAIL`), 1.3 s after her name alone, whatever the TV says meanwhile. Google's own turn detection is off.
· HIS WORDS go to Google's live transcription (`scribe.js`, `gemini-transcribe-live-1`, ar-EG, a small vocabulary: never her
  own name, never «المكتب»: it turned «نكتة» into «مكتب»), only after her name was heard. His sound never reaches the voice.
  A turn with not a word in it stays OPEN there (closed empty, the next one's last words never come); a waiting session
  needs 100 ms of quiet every 50 s.
· SHE IS ASKED IN WRITING (`clientContent`: the notes, then his words). In his first breath (0.36 s) with his words whole
  she is asked already (`early`): her sound and her tools wait for the end of his turn. He went on: asked again with all of
  it BETWEEN our marks (activityStart, text, activityEnd): one answer, 1.2-2 s; two empty marks + a clientContent made her
  answer the OLD ask first (6 s). Never an early ask for a drawing (cut while it is made, the next ask got nothing, 3 of 3).
· A cough, a door, he starts to talk: her voice PAUSES (the speaker's clock), goes on when there was no word in it, is
  dropped when there was.
· HER NAME TWICE: the talk opens on the quick hearing but not a sound or a tool until a second hearing (the NAS without the
  hint, `farida/again`) or Google's own written words say it (`dbt` = yes.no.trust). No = closed without a trace.
· GOODBYE: end_call is gone; the talk closes when HE said goodbye and she answered it, never on her own word.
· Tools: 13 short ones of hers (`voice-tablet.js`), send_command for the house, stay_quiet for what isn't for her (twice =
  they talk to each other, the talk closes). A ready session waits when somebody is in front (`wrm`).
· Never silent: a voice that failed twice in 2 min (1011 comes in rows) rests 5 min and the next takes over (09-2025, 12-2025,
  then the fast one, which hears his sound itself: also when the transcription is down); all resting = the one that rested
  longest is tried; a dead line = the same words on a new one, once (6.5 s, a drawing 10 s).
· What was said < 10 min ago with the same people at the same place goes as a note with his first words (`justSaid`).
· App notices are his own words («يا فريدة، لقيتيني!»): the voice gave an EMPTY answer to bracketed ones.
· Tests: engine_test.js (62 made-up talks, both ways), scribe_test.js, turn_test.js, paths_test.js, voice_ui and the other
  page suites. Heartbeat: `lat` connect.first-answer.wait, `tn` turns.answers.quiets.noAns.caps.byes.garbled, `pen`
  sessions.broken.late.ms, `dbt`, `wrm`.
· SELF TEST (`selftest.js`, `home-agent/self_test.py`): `house farida selftest <branch>/<job> [steps] [force]`: made-up
  sentences replace her mic, the whole way runs for real on the tablet with her speaker at zero, no tool runs, nothing in
  her memory, the screen covered; `house farida selftest` = when each thing happened. Use it after every change of her talk.
  `house farida bench <branch>/<job>` measures Google alone from the NAS (`live_bench.py`, whole talks with `ask` steps).

### 24.38
24.38 (Dec 22, inside versionCode 64; he said «للرد لسه بطئ و بياخد وقت و بيترد كتير كمان غلط», «كل م .. بنتي الصغيره تقولها
العبي معايا اشكال بوشك تقولها مع السلامه», «لازم تقرا كل محادثه باستمرار و بدون توقف لتحسين رد المودل عالبني ادمين»):
· a child's unclear words are still for her, never a goodbye: she plays with them at once (rule 6 of her prompt).
· EVERY talk is reviewed on the NAS (the digest 90 s after a talk, ≥ 5 min apart, 40 a day; was 20 min / 12):
  her answers judged against what the person meant (a child's / far voice), what she missed, ended too soon, said
  too long...; `lessons` (≤ 25, «درس: …», ≤ 4 new each, drop the wrong ones) go into her prompt (Mind.note:
  «دروس اتعلمتيها …»). His phone can remove one (_mind_fact_del pid lessons). test_farida2, mind_test.

### 24.37
24.37 (versionCode 63, Dec 22, he said «لسه في مشكله ان ال response time فالتابلت فالرد بطئ جدااااا و بياخد وقت طويل
اوي عشان يرد عالناس»): her heartbeat had `lat` 2282.33372.2312 (connect / her FIRST sound after her name: 33 s median /
reply) and `hgk` 6 real hangs. Since 24.6 the mic streams on in the quiet and only Gemini's VAD ends his turn; in the
room (a fan, a TV, people far off) that VAD kept waiting. Now her own ears are the backstop: 1.5 s (EOS_MS) after his
last word with no sound of hers and no tool running, ONE audioStreamEnd ends his turn for Gemini, and the room's quiet
after it is held back until he speaks again (300 ms before his words go too). A pause inside his sentence (< 1.5 s)
still never cuts him (24.6 kept). Heartbeat talk `eos`. Test: voice_ui 2 (one end, quiet held, his voice back at once).

### 24.23
24.23 (Dec 21 22:55, NOT built yet; he said: «نسخه رقم ٤ افضل من الباقيين … اعتمدها مؤقتا و افضل حسن فيها»): her
house voice (for when Gemini can't) is Habibi-TTS (SWivid, Apache 2.0, F5-TTS) **Unified** model with dialect `EGY`,
cloning voice 4 = speaker 14 of the Habibi benchmark's EGY set (its clip «نخلي بالنا من إيه بقى…»). Unified+EGY
read a test sentence with 0 word errors (Whisper small) vs 20% for the EGY Specialized model; a longer two-clip
reference made it worse (the reference text leaked in). Rejected: Piper Kareem / Emirati, MMS-ara (robotic, male);
voices 1, 2, 3, 5. Speed: ~25 s of 4 CPU cores for a short sentence, so it needs a GPU: the Dynabook (the NAS has no
room: 7.7 GB RAM mostly used). Keep looking for a smoother voice. The samples live outside git.

### 24.22
24.22 (versionCode 45, Dec 21 22:15, he said: «ارفع الحد بتاع الصوت عالتابلت لحد ما جيميناي نفسه يرفض الرد بحيث نعرف
حد gemini»): no cap of ours (talks or minutes: `CAP = false` in talk.js); only Google's own quota refusal stops her
voice. Its first refusal of the day is kept (`faridaGQ`): heartbeat `gq` = real-talk min . open min . talks . code .
daily . HHMM . refusals. Google's daily refusal («day») now keeps her ears on the NAS and her written answers, like
the old caps did. The minutes chip shows «١٢ دقيقة كلام» (no «من ٩٠»). Test: wake_ui (900 talks / 300 min still talk; a
daily refusal kept).

### 24.21
24.21 (versionCode 44, Dec 21 21:45, he said: «فريده عالتابلت ملهاش صوت و بتكتب بس»): she wasn't broken: her own cap
of 120 talks a day was used by 21:00 (91 by her name, 23 taps) with only 38 of 90 minutes, so she answered in
writing (22.5), and the tablet's own voice has no Arabic. The cap is 400 now; the minutes (real talk only, 22.3)
stay the limit. shush_ui reads her colour from the eye that isn't the lens (24.19's clear glass).

### 24.16
24.16 (versionCode 42, Dec 21, he said: «لما ادوس علي اللي تحت الشمال تحت اللي فيه عدد الدقايق و المايك يعمل mute
للميكروفون بحيث فريده متسمعش حاجه … و كل مادوس تقفل او تفتح المايك»): a tap on #mins toggles `Ears.muted` (ears.js
drops every frame: no name, no talk, nothing to Gemini or the NAS), kept across a restart (`faridaMicOff`), an open
talk ends; the chip says «المايك مقفول» in amber with a crossed mic; the chip keeps its size (a wider tap area).
Heartbeat `mut` closed.taps. Test: build9_ui I15.

### 24.12
24.12 (versionCode 41, Dec 21, from the main chat, TOP PRIORITY: the phone's voice is «احلي بكتير وواقعي و تفاعلي
اكتر», «شغلي زوتوبيا» failed several times on the tablet and worked first time on the phone, «بيعلق كتير اوي»): the
tablet already ran the phone's live.js + voice-core.js (the same model list from config.json, the same voice from his
phone, the same dial prompt and DIAL_TOOLS); what differed was hers on top: her own VAD (silence 800 ms +
activityHandling), behavior flags on newer models, a speech languageCode, and an English «RESPOND IN EGYPTIAN ARABIC»
lock around the prompt. All gone: `setupExtra` = her tools + the sliding window only, so live.js's setup is the
phone's. «زوتوبيا»: 24.9's guard took every «كرتون» / cameras-on-TV command as hers and refused send_command (v39 had
no cartoon tool, so nothing happened); now those go to the house like from his phone (only her face / screen / games
stay hers). Hangs measured: heartbeat `hng` = hangs (his words, then 8 s with no sound of hers and no tool running)
. the Live model; `lat` gained a third number, her reply time after his last words. Test: build9_ui I14 (setup =
the phone's, «زوتوبيا» and the cameras reach farida/cmd), voice_ui (no lock).
- **When her voice can't (minutes used, Live down), she talks in writing** (he said Dec 21 morning, photo of «اتكلمنا كتير
  أوي النهارده، هرجع أرد عليك بكرة» left on her screen: «لو الصوت بايظ تكتبلي الكلام تحت بنفس الطريقه دي ك نوع تاني من
  التواصل بدل ماهي سايبه جمله كده شكلها وحش»): no stuck sentence on the screen. She still hears him (the NAS ears' words)
  and answers in written lines under her eyes, in the same subtitle style, from a text model (no voice minutes), with
  the same tools; the lines come and go like talk. Her voice comes back by itself when it can.
- **The tablet's talk engine since 24.39 (Dec 22 night)**: the VOICE stays the phone's (he compared three and said «Farida 1 phone /
  افضل»: `gemini-2.5-flash-native-audio-preview-09-2025`, Kore; another first voice only on his word), but it no longer hears
  the room: his words are written down by Google's ears (`scribe.js`) and she is asked in writing. All of it, with what was
  measured, is under 24.39 in the builds' list. The next line stays true for her voice, manner and house powers.

## من «فريدة in the car» في الدفتر القديم
· HER VOICE CUT BADLY (Dec 29, build 153; he said «فريده صوتها بيقطع جامد مؤخرا عالتابلت»): the sound kept for «بتسمع اللي حواليها» (nobody writes it down since Dec 23) had filled its
  300 MB, and the page had every one of those files listed and measured each 10 s and at each heartbeat, in the middle of her talk too: the page stood still 2.35 s (`stall-2352.listen-109`)
  and her voice ran dry (14 holes, 14 stalls that day). KEEP: nothing the page calls may walk through files; `Hear` counts once, on its own thread, and keeps the sum; `listen.js` does nothing in
  a talk. A hole in her sound is marked in the talk's line: `hole-<ms>[.<what held the page>]` (no name = the internet). Tests: `hear_java_test.js`, `listen_test.js` 7b, `engine_test.js`.
- **جوجل قال الحصة خلصت = كل التسجيل اللي محدش مستنيه يستريح (Jan 2):** 10 دقايق، بعدها 20، 40، 60؛ ومابيشتغلش وحد بيكلمها على التابلت ولا وصوت «المزيد» بيتسجل (`farida_say._spent`، `_resting`). قبلها 20 جملة اترفضت ورا بعض في 6 دقايق. اختبار `test_the_limit_of_google_and_no_key`.
