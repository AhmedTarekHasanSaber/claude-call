# التابلت: وشها وعينيها وحركاتها والرسم والأصوات

## من ««فريدة» on the tablet» في الدفتر القديم
- **She dresses for the moment, and a tie is for work only** (he said Dec 26 «فريده بتلبس جرافته بالغلط واحنا فالبيت او حتي بره البيت لكن مش فالشغل / المفروض تلبس اكسسوارات و تغير شكلها حسب الموقف و المكان و اللي بتكلمه و تبقي
  متجدده علي طول مع الحفاظ علي شخصيتها الرئيسيه»; build 128, 25.7, `wardrobe.js`). Why it was wrong: «not surely home» (`Office.away()`, which keeps the house's things safe) was taken for «at work». Now `Office.kind()`:
  WORK = a network he said it on («إحنا في الشغل») or one she was on for 90 minutes on three working days (Sunday-Thursday, 8-18; one long visit is not work, a phone's hotspot is never a place); on mobile data only when he says so, for 4 hours and till the connection changes; HOME also when the house answers from outside on his own
  Wi-Fi; else OUT. A tie, a bow tie, a badge: never at home or outside (`wardrobe_test.js` counts them). The rest by who is in front (a girl, a boy, him, family, a guest), the weather (outside and in the morning), night, a birthday, new year's
  night, the reading game; 40 minutes each, the one worn longest ago next, in its next colours. Her eyes, their colour and place are never touched; alone for 5 minutes = her own face; nothing on in a meeting, when ill, under a move or a game's face.
  By voice: «غيري لبسك»، «البسي طاقية»، «اقلعي اللي لابساه» (off for 2 hours), «إحنا مش في الشغل» (never work there again). She changes nothing in the middle of a talk, nor on half a sentence. The network's mark is ten letters made on the tablet, and never leaves it. This replaces «a tie at work» of build 10.
- Her eyes (`face.js`): one shape per eye drawn by us (a superellipse outline sampled across the eye, the lids and the
  happy ∩ morph on it; EMO's look, never Vector's code (DDL) or RoboEyes (GPL)), a soft glow (a blurred quarter-size
  copy), springs on every number, a blink every 3–10 s, quick darts, eye contact with short look-aways when the
  camera sees someone (`senses.js`, 1€ filter), sleepy then asleep when nobody is there (30 min by day, 2 min at
  night), dark + still = asleep; 24 expressions (happy / joy = ∩ arcs, a wink = one thin arc, sad blue, angry red,
  love = hearts, dizzy = spirals, …). `?face=<name>` holds one, `?demo` cycles them. Sounds only in her full face. Asleep in any way, any touch wakes her (24.72).
- Light: 23:00–06:00 the page dims and the brightness is .15; asleep .08 by day, .02 at night; otherwise the
  tablet's own setting (`FaridaNative.brightness(-1)` = `BRIGHTNESS_OVERRIDE_NONE`). Never the screen fully off.
- (اتغيّر: النور على الآخر دايماً حتى وهي نايمة، شوف «The screen is ALWAYS at full brightness» تحت.)
- **Farida is a living someone, her home is her face, her screens come when asked** (he said Dec 19, answering how to
  build Farida 2): «الزراير و الضغط علي حجات فالبرنامج بتاع فريده مش افضل اسلوب فبفكر اخليها زي نظام ال gadget فالساعه يعني
  كانها شاشات كتير كل شاشه لوظيفه و انا ممكن ابقي ارتبهم بعدين شاشه مثلا للكاميرات و شاشه للساعه و التاريخ و هكذا بس ال
  Home screen تفضل لفريده و حركاتها و لما اطلب منها حاجه تعمل animation لذيذ كانها بتجيب مثلا الشاشات دي عندها و بعدها
  اشوفها كامله. انا عايز احس انها شخص كامل عايش معايا و بيتفاعل يعني مثلا اول ماتشوفني تعرف اني انا … ال owner بتاعها و
  تناديني بالاسم اللي احبه مثلا و تفتكر الكلام و تسمعه و لو شافت حد جديد تساله انت مين و تعمل حركات تفاعليه بقه تتناسب مع
  المواقف يعني لو حد غريب تعمل نفسها بوليس و في سارينه و كده لحد ماتعرف اسمه و بعد كده لما تشوفه تسلم عليه هوا كمان. حد
  قالها هاتي بوسه تتكسف. قالها بحبك او اي حاجه كده مثلا تعمل عنيها قلوب و هكذا». So: (1) no buttons to drive her:
  her home screen is her face and her moves; every function is its own screen (a «gadget»: the clock and date, the
  weather, the cameras, …) that she brings in with a playful animation when he asks for it (by voice), shown full,
  in an order he can arrange later; (2) she knows people: she recognizes the owner on sight and calls him by the name
  he likes, remembers what was said; a new face gets «انت مين؟» with a playful police act (siren, flashing) until she
  learns the name, then greets that person by name next time; (3) her face answers the moment: «هاتي بوسة» → shy
  (blushing), «بحبك» → heart eyes, and so on. Tracked files never hold the real names she learns (they stay on the
  tablet / NAS).
  What she remembers goes under the person IN FRONT only (build 9, Dec 20; he takes her to work): a face she doesn't
  know is never taken for the owner, so «افتكري …» from a colleague files nothing under his name (`faces.js` `front()`:
  a known face, else nobody; with nobody in front the owner only if she saw him in the last 10 min). Test: `faces_ui.js`.
- **Her eyes always say her state** (he said Dec 19: «عايز تعابير العيون تفهمني الحاله بتاعتها»), `Face.mode`: asleep;
  idle (her own life); attentive = she heard her name (wide, a strong glow); thinking = waiting for Gemini (looking up
  and aside, drifting); speaking (the eyes lift with her voice); offline = something she needs is missing (no internet,
  no Gemini key, no NAS, no mic): GREY and tired, with one short line under them; quota = sad blue; silent stays ORANGE
  over all of them. When someone LOOKS at her (he said «ولما ابصلها المفروض تعبيراتها تختلف») her eyes find the face's
  box and follow it (mirrored), she perks up; his own face recognized = joy. Test: `wake_ui.js`.
- **The screen is ALWAYS at full brightness, even asleep** (he said Dec 19 «عايز الشاشه منوره علي اخرها علي طول حتي لو
  هيا نايمه»): `FaridaNative.brightness(1)` at start, on resume, every 10 min; the window at 1.0 and, as device owner,
  the system brightness 255 in manual mode; her window keeps the screen on. Nothing of hers dims it; sleep is DRAWN.
- **The lamp: she sleeps and wakes by its pull cord** (he said Dec 19 «ممكن تعمل انيميشن كده كان في لمبه بتشد منها خيط
  تنور و تطفي و بعد كده تتسحب فوق تاني و تختفي و يفضل وشها»): `lamp.js`. Sleep: a lit bulb comes down on its cord, her
  eyes look up at it, she tugs its string (a click), it flickers and goes out, the room turns night blue with a few stars
  (`#night`, `body.lightsout`), the bulb is pulled back up and gone, her sleeping face stays. Wake: the dark bulb comes
  down, a tug, it lights, the light spreads, her eyes open, the bulb goes back up. ~3 s each (`Lamp.last.steps`); woken
  while the bulb is still coming down = no dark at all. Every sleep / wake of hers goes through it (goodbye, her name, a
  tap, the room). `?nolamp` turns it off. Test `build8_ui.js` D.
- **The room's light puts her to sleep and wakes her** (he said Dec 19 «لما مستشعر النور يطفي المفروض تعمل انيميشن
  انها هتنام و تشد فتله اللمبه و تنام و لما النور يشتغل تعمل العكس من مستشعر الاضاءه»): the tablet's light sensor
  (`MainActivity`, `FaridaNative.lux()`, pushed each second to `onLux`) → `room.js`: dark = under 5 lux for 20 s → she
  sleeps with the lamp (never in a talk: after it; never while silent); light = over 25 lux for 5 s after the room was
  dark → she wakes with the lamp (from a goodbye's sleep too: the light coming on is the reverse of it going off; a light
  room that stays light never wakes her, her name does); 5-25 lux changes nothing; no reading for 2 min changes nothing.
  `lux` / `room` in her heartbeat. Offline is a colour over her sleep, not instead of it: asleep with no internet / key /
  NAS = shut and grey, the lamp still goes out. Test `build8_ui.js` E.
- **Skydive-like: she draws and plays with him** (he said Dec 19 «عايزها تبقي فيها من امكانيات sky dive زي انها ممكن
  ترسملي حجات عاشاشه و تتفاعل معايا»), `draw.js`, tools in `voice-tablet.js`: `draw` (she writes an SVG;
  `Draw.sanitize` keeps only shapes, paths, text and gradients: no script, events, links, images, styles, `url(`,
  foreignObject; ≤ 300 elements; drawn stroke by stroke beside her face, gone after 45 s or `clear_drawing`);
  `draw_with_me` (a pad for his finger; what he drew goes to her as ONE JPEG, at most every 4 s, through
  `GeminiLive.sendImage`, and she guesses / comments); `tictactoe` (X-O: he taps, she plays by the tool, by herself when
  the talk is over); `point_camera` («أنا فين؟»: the front camera big on HER screen with a ring on his face and a label;
  the picture never leaves the tablet, no camera frames to Gemini). Taps on the board / pad are never her double-tap
  silence (`[data-nodbl]`). Test `build8_ui.js` F.
- **Many animations** (he said Dec 19 «خليها تتعلم انيميشن متير عالشاشه»): `fx.js`, 21 on one canvas (yawn, stretch,
  look_around, wink, giggle, sneeze, dizzy, surprised, love, confetti, music, rain, sun, snow, stars, bubble, peek, bounce,
  shiver, sweat, sparkle), an animation loop only while one plays; tool `animate` (with what she says), «بحبك» = hearts;
  idle she does one by herself every 45-150 s (rain when it rains, music when the room is loud), never in a talk, silent
  or asleep. `?nofx` turns the idle ones off. Test `build8_ui.js` G.
- **Her eyes stay in place, never race** (he said Dec 19 «فريده عينها بتقعد تجري فالشاشه بسرعه كانها قطار بيعدي … صلح
  حركه العيون و حدودها», mostly after updates). The cause: her gaze springs (stiffness 520 / 380) were stepped once per
  frame with up to 50 ms; with frames ≥ ~37 ms apart (the tablet busy after an update: models loading, the WebView
  compiling) that step is unstable and the eyes swung wider every frame, across the screen. Now: ≤ 8 ms sub-steps, a frame
  counts 50 ms at most, every target clamped (gaze ≤ 1.15), NaN / Infinity ignored (a bad face box can't throw them), a
  speed limit, ONE animation loop (`window.__faridaEyesLoop`). Test `build8_ui.js` H (slow frames, a 2.5 s pause, NaN
  boxes, far targets: on the screen, a bounded move per frame, one loop).

### Build 10
- **Build 10 (Dec 20): a tie at work** (since build 128 `tie.js` is gone and «away» is not «work»: see «She dresses for the moment» below; he said «تعرف اللوكيشن بتاعها و لو انا فالشغل تعلق جرافته و لما نروح البيت تقلع
  الجرافته»): `tie.js`. office.js's "place" → "away" = a tie drops in under her eyes, she tightens the knot and bounces;
  "home" = she loosens it, it swings and falls, she looks relieved. Visual only, no sound; kept across a restart
  (`tieOn`); hidden while a screen covers her face. Home needs a FRESH LAN answer from the NAS (office.js), so the tie
  comes off a minute or so after the NAS answers on the house's Wi-Fi. Test `build9_ui.js` E.

(من طلباته مساء Dec 20 وهو في البيت، build 22-24:)

- «عايزها لما تكون سمعتني تعابير عينها تبقي مختلفه عشان اعرف انها تمام»: a distinct «I heard you» look the moment her
  name is confirmed (`Face.heard`), a softer «I hear a voice» while a check runs (`Face.perk`) (build 22).
- «لو ال connection واقع مثلا يبقي شكلها تعبانه او sick»: offline = a clearly SICK look, not just grey (build 22).
- «عايزها تبقي اذكي و تتعلم حركات جديده لوحدها … تتعرف عالشخصيات و تسلم عليهم و ترحب بيهم باللي يناسب بروفايلهم … و لو
  شافتني بعمل حركه الكاميرا بايدي او بقولها صوريني تاخدلي صوره بحركه الفلاش … عايز كل يوم تتعلم من نفسها حركات جديده
  كده»: (a) her greeting of a known person fits that person's profile (role, how to treat them, what she knows and wants
  to ask), several together in one greeting; (b) a «camera» hand gesture (his fingers framing a picture) or «صوريني» =
  she takes his photo with her flash look (the existing take_photo path: 3-2-1, flash, Gallery only); (c) every day
  she learns new moves by herself: a daily step (on the NAS, with the day's digest) composes new expressions /
  animations from her own building blocks (eyes, fx, draw), checked against limits (no new sound without his OK, never
  racing eyes, brightness rules) and kept as data she can use, with the new ones listed in the phone's «فريدة» tab.
Dec 28 (he said «زرارين المسح و النقل بياخدوا وقت طويل جدا»): delete / move act on the phone at once and ask the house with `lite`
(its answer carries no pictures); a refusal brings the list back. Same day («حطلي تحت كل صوره نسبه تعرف فريده منها عالشخصيه كام
فالميه و رتبهم من النسب الاقل للاعلي»): each picture shows the house's `pct` (amber < 40, green ≥ 70) or «شبه <like>» when it looks
more like another, in the house's order (lowest first, never re-sorted on the phone); the big view's line says it in words; no pct
(an older house) = nothing shown. Tests: `farida_pics_ui.js`, `pics_pct_ui.js`.


### Build 13
- **Build 13 (Dec 20): alive** (his ideas above, now built): `alive.js` (`FaridaAlive`, `window.Wave`): a wave of his
  hand (the palms faces-worker now returns with each hand look; ≥ 2 side-to-side turns of ≥ 4 % of the frame in 3 s) →
  Fx `byebye`; nobody talks to / touches her for 10 min → a bored act (Fx `puff` blows, `knock` taps the glass twice from
  inside, yawn, stretch, peek…, again every 8-12 min); nobody in front for 3 min then someone → Fx `welcome` (+ sparkle
  when it's him). «عرّفها عليّا» is kept across a crash (localStorage `facesEnrollPending`, ≤ 30 min) and its 3 minutes
  start when the face models are ready. Test: `build9_ui.js` F. Seen at 08:47 on 11: she reached the NAS over
  Tailscale from the office, but BOTH face runtimes crashed her WebView renderer while loading (models off for 6 h), and
  the name check now gets 429 from Google (its reason is in her report from 13).

### Build 15
- **Build 15 (Dec 20): he sees himself in her eyes.** He said «بدل ماتفتح الكاميرا ف window ممكن تخلي صورتي تنعكس
  فعنيها فابقي عارف انها شيفاني». The small camera window (`#campeek`, a `<video>` in the page) is gone: while she works
  out who someone is (an unknown face trying, or «عرّفها عليّا»), face.js paints the front camera, mirrored, INSIDE each
  eye's own shape (`mirror.js` `EyeMirror.paint`, clipped to the eye path so it follows lids, blinks and moods), tinted
  with her colour and a light on top; while she learns his face each eye has a gold ring. It fades in / out (~0.3 s),
  gone 3 s after the last unknown face. No `<video>` element is added, nothing leaves the tablet. Tests: `build9_ui.js`
  G (drawn, gold, gone, no window, no video), `wake_ui.js` 11.
  Her report of Dec 20 09:50 (build 14 running, `own:1` his face known at .66, models native): every name check failed
  with «429 gemini-flash-latest … exceeded your current quota» (`gok:0`): a 429 stopped at the model that said it and
  the reason named only the last model. Now a 429 tries the next model, and the reason lists each model's answer
  («2.5-flash-lite:429 … | flash-lite-latest:404 | …») so the next report says which quota is spent.

### Build 17
- **Build 17 (Dec 20): she smiles back** («المفروض لما اضحكلها تضحكلي»): `smile.js` (`SmileCore` + `Smile`). faces.js
  hands every tracked face to it (`Faces.on("face")` / `"gone"`) with YuNet's 5 points; a smile = the mouth wider against
  the eyes and its corners lifted, on the face's own axes, against THAT face's resting look (30th percentile of its
  recent resting looks; remembered per person while she knows him, so a smile counts at once on a new track), held 3 of
  4 looks within 1.6 s, face turned to her. Answer: joy + a bounce for him, happy for others; no sound; not while asleep
  or silent; once per smile, 20 s at least between two. Heartbeat `fc.sm` = how many today since start. Tests:
  `smile_test.js` (core), `build9_ui.js` H. Not measured yet on the MatePad's camera: the 0.085 threshold may need tuning
  from `sm` and what he says.

(من Build 22.1، ليلة Dec 20:)

- Drawing: the chain works (`build8_ui.js`); she drew nothing because no talk could open (the minutes).


### 24.4
- 24.4 (versionCode 34, Dec 21: «خلي farida تبقي متاثره بحراره الجو و يبقي الخلفيه عندها فيها effects خفيفه اوي بتدل عالجو
  / ليل نهار شمس قمر هلال سحب رياح تلج مطره رعد برق / و تتاثر بيهم و تغير شكل عيونها لحظه كده و ترجع تاني و التاثيرات
  تفضل فالخلفيه»): `sky.js` (`FaridaSky`), one canvas UNDER her eyes (z 1), only on her face, very faint (alpha ≤ ~.4),
  from the NAS weather (`FaridaUI.weather`, nothing to the internet): night = twinkling stars + the moon in today's
  real phase (crescent / half / full, from a known new moon); day = a warm sun glow along its arc (sunrise → sunset);
  clouds by cover (darker in a storm), fog bands, rain slanted by the wind, snow, wind streaks (≥ 20 km/h), a storm's
  faint lightning; hot (≥ 32°) a warm haze from below, cold (≤ 12°) a frosty blue edge. Her eyes react a moment and
  come back (Face.set with a time, NO sound): a weather change, a lightning flash (≤ 1 in 90 s), and every 30-45 min;
  never in a talk / drawing / lamp / fx / asleep. Stops drawing while she sleeps or the page is hidden; ~12 fps only
  when something falls, else ~6. Heartbeat `sky` = kind.reacts.flashes. Test `sky_ui.js` (in page_ui).

### 24.5
- 24.5 (versionCode 35, Dec 21: «ال animation لسه مفيهوش حركات كتير زي ماتوقعت انها تتعلمه لوحدها» and «لسه في مشاكل
  فالتواصل» → «كله مع بعض»: cut off mid-sentence, not answering her name, late / not understanding):
  (1) her learned moves never reached her since build 23: the page asked /farida/moves.json without her key (the NAS
  refused, «refused /farida/moves.json … not the paired tablet» in -diag); MainActivity now adds it. The NAS makes up
  to 3 a night (`MOVES_NIGHT`, 20 min apart) until 30; her idle picks a learned one 35% of the time (was 20%).
  (2) her name spotter (spot-core.js) CENTRES every embedding on the house's own sound (`mu`): raw speech embeddings
  all look alike, so on the tablet the line sat at 1 and recall 0 (never armed). A «not her» waits 10 s: a tap right
  after a voice at her (`near`) = a missed call, learnt as her name (`Spot.missed`, heartbeat spn 5th = miss). She keeps
  learning while silent (waking on it stays off while silent). (3) each cut of her voice says why (`cutw` = his turn
  still going . he talked over her . nothing of his sent), to fix the right one next. (4) his phone: an unnamed face
  gets a picker of known names (+ «اسم جديد»); picking one joins them (asked of the farida-mobile thread; the tablet's
  `takeInfo` join is from 24.1). (5) the NAS's memory digest tries the next model when one is too slow.

### 24.24
24.24 (versionCode 46, night of Dec 21, the night thread; he asked 22:40 «ركز علي التفاعل علي الشاشه … و سرعه الرد»):
(1) a «hang» told apart (talk.js `hangKind`): his words' transcript that came within 1.5 s of her turn's end (or while
her voice still played) is LATE, not a hang; a REAL hang (he spoke after she was done, ≥ 2 words, 8 s and nothing)
gets ONE text nudge «ردي عليه دلوقتي … بالمصري وباختصار» (never silent / asleep). Heartbeat tk `hgk` =
real.late.nudged.saved. Test build9_ui I15. (2) more touches on her full face, looks only, no new sound (face.js):
a poke in one eye shuts that eye (`ouchL/ouchR`; 3 pokes in 10 s = cross a moment, then a wink); his palm (3+
fingers or one touch wider than ~70 px) = peekaboo: eyes held shut while it stays, «بخ!» surprised → joy when it
goes; two fingers spread = awe, pinched = squint; a finger circling her 1½ turns = dizzy. A palm / two fingers are
never her «silent» double tap (shush.js). Heartbeat fc `tch` = head/tickle/knock/eye/peek/pinch/spin. Test touch_ui.js.
(3) the house answers more by itself with no internet (agent.py `_farida_rule_more`): good morning / evening, «السلام
عليكم», thanks, how she is, who she is, good night, a sum for the kids (digits, Arabic digits or number words), a
clean joke; her written answer waits for Google 15 s (8 s after a voice failure in the last 5 min) before the house.
Test test_farida2 `test_think_more_rules`. (4) his phone's «فريدة» tab, card «النهارده»: «سرعة ردها» (after his
words, first sound after her name, the hangs and the ones she came back from) and «لعبتوا معاها» (touches by kind,
only those above 0); `farida_insights` gives `lat_ms.after_him`, `hangs`, `touch`, and `of_talks` null (no cap
since 24.22: the phone said «(الحد 120)»). Test farida_ins_ui.js, test_farida2 `test_insights_numbers_only`.
(5) two unnamed people who are one guest are joined (faces.js `sameGuest`, in `mergeUnknowns`): two looks ≥ SAME
or one ≥ .45, the older kept (stricter than joining a known name). Test faces_ui.js «one guest kept twice».

### 24.25
24.25 (versionCode 47, night of Dec 21, his ask of Dec 20 «اللي برسمه بصباعي تفهمه»): one big clear stroke of his
finger on her full face is known ON the tablet, no internet (shapes.js: the $1 Unistroke Recognizer, Wobbrock et al.
2007, written from the paper; templates by maths, both ways round): heart = love eyes + the love show, star = awe +
sparkle, tick = happy, circle = surprised + bubble, smile = giggle. Pats / tickles stay (a drawing must be ≥ 260 px
long, ≥ 120 × 45 px; round shapes not flat); a spin now needs the finger at about one distance from her middle
(rMax/rMin < 1.8). Heartbeat fc `tch` gets an 8th number (drawings); his phone shows «رسمة فهمتها». Tests:
shapes_test.js, touch_ui.js 11, farida_ins_ui.js.
Also (alive.js `welcomeKind`): her welcome when he is back in front grows with his time away: < 30 min the
welcome, 30 min – 3 h the welcome then love eyes, ≥ 3 h balloons (looks only). Test build9_ui I16.
His phone's switches for the night's new things (tune `nudge`, `touch`, both on by default): «تفوق لوحدها لو سكتت»
(the hang nudge) and «ألعاب اللمس على وشها» (off = only the old tap / stroke / hold / knock). Tests farida_ins_ui,
touch_ui 12, build9_ui I15, test_farida2 tune.
Her greeting aloud by name fits the time of day and the first time today (faces.js `greetWhen`: morning /
afternoon / night; first today = صباح الخير / مساء الخير, again = «نورت»). Test faces_ui.js.
In an open talk a drawing is also told to her in words (face.js → `sayWhenFree(…, "drawn")`, one short word
about it); she never opens a talk for it (touch_ui 13). Review fixes (night 1, cycle 11): his words never carry
into the next talk (`close()` clears meAt / meWords, no stale nudge); a palm, two fingers or a drawing never open
a talk (`Face.gestureAt`, touch_ui 14); a lost pointerup never sticks (the first finger resets the counts, face.js
and shush.js); a stroke that travelled is never half of the «silent» double tap; smile / tick must be the right
way up (shapes.js `upright`, so a pat over her head is not a smile); two unnamed guests merge only on two
different looks each side and never while both are in front of her (faces_ui); the offline sum rounds (0.57 × 100
= 57), «نكتب» is not «نكتة», a compound number word («خمسه وعشرين») is left alone; `spl` splits on «/» only and
the insights show the spotter's line / top «not her» / middle «her name» (`spot.line/neg_top/pos_mid`).
His phone's «اسمها» row (faridaCards, learn) says, while her own spotter is not armed, why: her name clearer than
any other sound (pos_mid > neg_top: «ممكن تصحى عليه لو الحد نزل (محتاج موافقتك)») or still mixed up. Lowering the
line is HIS call (a false wake = her talking at night). Test farida_ins_ui.

### BUILD 163
BUILD 163, SHE REALLY DANCES (Dec 30, he said «فريدة لما بتسمع أغنية مش بترقص عليها»). Measured on real recordings at a room's
level: the detector below never danced (it wanted −38 dB AFTER the noise filter, which removes music) and never found the beat
of an Arabic or a children's song. Now (`beat.js`): the raw microphone in four bands per 20 ms (`ears.js` `bander`, event
`bands`), the rises go into an autocorrelation that fades over 14 s; a song = a lag whose 1-4 times agree and stand .2 over the
usual one for five looks (.35 = at once, from 8 s), under 31 % of holes (talk), 8 dB over the quiet room. NEVER TO THE QURAN OR
THE CALL TO PRAYER: 55 recordings gave none; it is why the line isn't lower, and a song with no clear beat gets no dance (13 of
26 songs did). Touch the line only with such recordings measured again (never in git). The dance: four figures of eight steps on the beat
(side to side, a step here and there, hops, a swing), her eyes in their place, as long as the song (4 min at most, 40 s rest).
The last 8 s alone must hold the beat too (`judge`, `fresh` .3): a recitation right after a song stops her within 8 s, she never starts on it. Never in the prayer's calm minutes. Heartbeat `bt` = dances . bpm . best score ×100 . why. Test beat_test.js, touch_ui 15.

### 24.26
24.26 (versionCode 48, night of Dec 21): a song in the room = she dances: her eyes bob on its beat for up to 45 s,
then 5 min rest (beat.js, looks only, NO sound, on the tablet only). The mic's 20 ms level (ears.js) → log envelope
→ onsets → each second the autocorrelation of the last 8 s over 60–176 BPM (Scheirer 1998 / Ellis 2007); the lag
must agree at twice itself too (score ≥ .3 for 4 s running). Speech / TV talk score under .1. Never while she
talks, sleeps / dozes, or her drawing pad is up; the old «music» notes (fx.js, loud room 25 s) skip while she
dances. Heartbeat tk `bt` = dances . last bpm → insights `dance` → his phone «رقصت على أغنية N مرة»; his switch
«ترقص لما تسمع أغنية» (tune `dance`, on). Tests beat_test.js, touch_ui 15, farida_ins_ui, test_farida2.
Also in 48 (gaze.js, joint attention, Breazeal & Scassellati 2000): when the face in front of her turns to one
side and holds it (yaw from YuNet's 5 points on the eyes' own axis ≥ .22, 3 looks in 1.6 s), she glances the same
way (his right = the screen's right as he sees it; the face frames are the raw camera image) with a curious look,
and looks back when he faces her again (< .1). 15 s at least between two; never asleep / dozing / drawing /
dancing. Looks only. Heartbeat fc `gz` → insights `gaze` → his phone «بصّت معاك ناحية ما بصيت N مرة». Tests
gaze_test.js, touch_ui 16. The side is from the maths, not seen on the tablet yet: if she looks the wrong way,
flip the return in GazeCore.feed.
Review fixes (cycle 15): a song must be loud (mean ≥ .012 rms) and full between its beats (30th percentile ≥
2.5 × the quiet room), so a clock's tick or a beeping device never makes her dance (beat_test); no new mic frames
(mic closed, asleep) or a moment she may not dance = the window starts again; she is put back on the beat every
second; the 15 s between two glances are for everyone (a face lost and found is a new track).
Also in 48 (hands-core `thumbUp`, the same hand models as «shh» / the camera gesture, on the tablet): a thumbs-up
held (3 of 5 looks over 0.5 s) = her eyes say «تمام» back (happy + sparkle); in an open talk a short word too;
20 s between two; never while asleep or silent. A thumb straight and up (≤ 40°), standing out past a fist of all
four fingers. Heartbeat fc `thb` → insights `thumbs` → his phone «ردّت على «تمام» بإيدك N مرة». Test thumb_test.js.
Also in 48: «حجرة ورقة مقص» (rps.js, Gemini tool `rps` play / end in voice-tablet.js; «حجرة ورقة» in a
send_command stays on the tablet): the three words count down big on her screen (no sound), then ~1.6 s of hand
looks (faces.js `handsOnce` → hands-core `rpsOf`: 4 fingers folded = rock, 4 straight = paper, index + middle =
scissors; the most seen wins); her pick random; her eyes win / lose / tie; the tool's answer gives both picks, who
won and the score so she says it. No hand seen = she says so. Heartbeat tk `rp` → insights `rps` → his phone
«حجرة ورقة مقص N دور». Tests thumb_test.js (rpsOf), touch_ui 17.
And «أنا رافع كام صباع؟» (Gemini tool `count_fingers`, rps.js `count`; «كام صباع» in a send_command stays on the
tablet): ~1.4 s of hand looks, hands-core `fingersUp` per hand (the four fingers straight + the thumb straight and
away from the index's root), both hands added, the most seen count shown big in Arabic digits and returned to her.
Tests thumb_test.js (fingersUp), touch_ui 18.
And her eyes while she talks (face.js, Andrist et al. HRI 2014 «Conversational Gaze Aversion»; Kendon 1967): her
turn starts with a short look away (planning), then back at him; while she speaks she looks away every ~3.5–6 s
(0.7–1.2 s), while she listens every ~5.5–9.5 s, as before. `Face.aversions` counts the turn starts. touch_ui 19.

### 24.32
24.32 (versionCode 59, Dec 22, he said: «لو القلم عايزه rainbow gollow with flying glator with a magical touch / كمان فريده
لازم تتفاعل مع الرسمه يعني يا اما تعلق عليها بالكلام و تتعرف ايه الرسمه دي يا اما ترسملي حاجه ردا علي رسمتي يا اما تكمل
علي رسمتي و تطورها وبعد مانخلص تختفي»):
· the pen: a rainbow (hue runs along the line, .55°/px, the next line goes on from it), a soft wide glow (butt ends:
  no beads), the colour, a thin white core; glitter (four-point stars, added light) flies off the fingertip, bursts
  where a line starts, twinkles on the lines while they stay and on hers; a last sparkle in the smoke. No sound.
· her answer, ONE of three (she is told to vary them): words (what it is), `ink_answer` mode reply (her SVG beside
  his drawing, on the emptier side, never over it), `ink_answer` mode extend (her SVG in the picture's own
  coordinates, viewBox 0 0 cw ch, laid exactly over his drawing: she continues it). Drawn line by line
  (Draw.animate, pulled out of Draw.show). The smoke waits for her lines + 3.5 s to look, then takes both.
· heartbeat `ink` adds .extended.replied. Test: touch_ui 24.32 (screenshots cc-farida-ink*.png).

### 24.68
24.68 (versionCode 90, Dec 24): WHAT IS DRAWN ON HER SCREEN COMES ALIVE. He said (05:33): «لما حد يرسملها حاجه عالشاشه تخدها تحركها كانها حيه / مش مجرد تحركها يمين و شمال لا الرسمه نفسها تبقي
  كان اتطبق عليها قوانين الفيزيرا و بقت حيه مش مجرد block / يعني مثلا ارسم نخله .. تفوم تهز جزعها وورقها / رسمت عربيه / يبقي تخليها تدور و تترجرج و تطلع دخان و تمشي / رسمت حيوان يبقي يتحرك بحركات
  تناسبه و تبقي قدر الامكان ال physics بتاعتها حقيقيه». THE RULE: his own lines bend, turn and carry one another; a drawing is never slid or shaken as one stiff picture (`living_test.js` measures it: what is left
  of a move once the turning and the sliding of the whole are taken away must be > 2 % of its size, for each of the 88 kinds).
  · WHEN: 3 s after the finger has left it stretches and wakes; a finger that draws on in that second has the lines back as he drew them, one that only taps it or rests on it pokes / holds it (no dot is added, she is told
    once); at 4 s it goes to her talk as before (24.31), and she is told that it woke. It lives 34 s, longer when it is touched or something is drawn beside it (at most 170 s), then it drives / walks / flies away, what stands goes in smoke. Several things in one drawing (a house, a sun, a tree) each live
    their own life, five at a time.
  · WHAT IT IS: `what.js`, a recogniser on the tablet itself (92 kinds in 34 ways of life; nothing goes out for it): 84.6 % right on 79,463 drawings it had never seen, the way of life 89.8 %; `farida/tools/draws/`
    makes it (trained on Google's Quick, Draw! dataset, CC BY 4.0). When it wasn't sure and she names it («دي عصفورة!»), it goes on as what she said (`X.heard`); her everyday words name nothing
    («يا قمر», «بقت حية», «شكله تعبان», «دي مش قطة، ده كلب» = a dog): `X.named`. She gets the tablet's guess as a guess (her own eyes have the picture), never «شخبطة» for a child's drawing. What is not known lives as jelly.
  · THE LAWS (`living.js`: gravity 1900 px/s², 120 steps a second, wind in gusts that cross the screen): stems and tails are jointed rods with springs, a body is matter that keeps its volume, wheels roll without slipping on
    their suspension, a standing foot stays where it stands, a hanging thing swings with the pendulum's own time, what is thrown flies with the finger's speed, falls and bounces. Ways: `living-ways.js`, `living-more.js`.
  · A FINGER ON IT is the thing's alone (`X.finger`, asked before everybody else who listens to the glass): a poke, a hold (it hangs from there), a throw. Never her «silent» double tap, never the meeting's long press. Beside
    it everything is as before.
  · Her lines on his drawing hang on it (`X.add`), her own drawing beside it wakes too (not one with words in it). A heart, a star, a ring in one line: her eyes answer as always, then they live, with no talk about them.
  · TWO CHILDREN DRAW AT THE SAME TIME, or one draws while the other holds what lives: every finger has its own line (`others` in ink.js; before, the second finger wiped the first one's line). The hand that draws and rests on
    the glass near its own line draws nothing and breaks nothing (`deaf`). Two or three pats on her head are no drawing (`pats`): the taps after them are taps, and two of them her «silent».
  · Whatever needs the screen takes it at once: a game, a photo, the clock, the cameras, a meeting, an app, a song, her posters, the lamp, her own shows, her sleep, the screen off (`busy`); her own little shows wait while a
    drawing lives (`FaridaLiving.busy`). Nothing runs when nothing is drawn, and its sheet is given back. One that breaks goes alone (`lost`), the others live on. No sound of its own (a new one needs his OK).
  · Found with it, wrong since 24.31: two dots drawn as eyes were taken for her «silent» double tap and left no mark (`Ink.mine`: beside lines being drawn a tap is a dot); a small quick ring opened a talk as a tap (`tapHook`);
    two pats within 4 s opened a talk about a drawing; a line drawn while the last drawing was still going in smoke was lost; a touch beside his drawing while she answered made hers stay for ever.
  · Two fingers put down in the same moment are one hand's (spread = «واو», pinched = her squint), never two children; the second one of another child comes a quarter of a second later at least.
  · Found while testing: since 88 (the net counter always in the corner) the button «المايك مقفول» lay over the top of her build number on the clock and the weather: it now sits right over the column of
    chips, however many there are, and it is the small one while a drawing is on the glass (`mic_ui.js`).
  · Fable read it before it went out (14 points, all mended; the worst: a drawing over half the screen that flies or swims stopped her whole page).
  Heartbeat `liv` = woken . touches . lines given back . renamed . frames a second . a frame's work in tenths of a ms . slow. Tests: `living_test.js`, `living_ui.js` (her real page), `what_test.js`, `touch_ui.js`.

### 24.71
24.71 (versionCode 93, Dec 24): HER MOVES AND THE DRAWINGS THAT LIVE HAVE THEIR SOUNDS. He said (09:53): «عايز sound effects كتير مع حركات الوشوش / يعني مثلا اخدت بالي ان في وش طلع رسم ضربات قلب و كان جميل بس من غير صوت /
  عايزك تحمل مكتبه sound effecrs كامله و ضخمه تساعدك لما تيجي تعمل وشوش او تحرك رسومات / زي صوت ريح مثلا و عربيات و دوشه و خبط اباب و حجات كتير كده و عصافير و صرصور الحقل / حجات كتير تخلي التجربه احلي». That is his OK for
  sounds of this sort («a new sound needs his OK» stays for the others: words of hers said at once, chimes, alarms).
  · THE LIBRARY: the branch `farida-sounds` (never on main, it is heavy): 2,792 ready sounds in 177 kinds with their list `BOX.tsv`; and in `farida/tools/sfx/` the index of the 19,873 free recordings they were chosen from. Only CC0 (this project is public):
    nothing with another licence goes in. In the app: 350 sounds in 240 kinds (`assets/sfx`, 4.8 MB), every one listed in `sounds.tsv` with where it came from. A new one: `find.py <words>`, `find.py --take ID --as NAME --what "…"`; `sfx/book.js` is
    made by the tools, never by hand; `check.py` hears them all again.
  · EVERY MOVE HAS A SOUND: `snd: "740 alarm .8, …"` in `FaridaMoves.add`, or its line in `sfx-cues.js` (`sfx_test.js` fails for a move with none). The number is the moment on the drawing, and the BLOW of the sound falls on it. The shapes of the day
    get theirs from what they are made of. A drawing that lives sounds by itself (`sfx-things.js`): a car's engine while it drives and its horn at a touch, a cat, birds, rain, the wind in a palm.
  · THEY GIVE WAY TO A VOICE: silent within a tenth of a second when somebody speaks to her, a third while somebody may be speaking, half under her own words. None in silence, a meeting, «ما تعمليش صوت», the prayer's calm, her sleep, under a song or an app; at night (23-6)
    only in a talk; what she does by herself sounds only with somebody near, never at work; at work half as loud.
  · THEY DON'T FOOL HER EARS: she knows what she plays to a fiftieth of a second, finds out how much of it comes back into her microphone, and while it sounds a voice has to be that much clearer, 8 dB at most; a speaker so loud that this isn't enough plays them softer,
    but only when it is surely her (what she hears falls or rises with what she plays): never because of a television or a child who shouts.
    Measured in made-up rooms: 90 s of an engine and bangs taken for somebody 0-1 times (17-22 before), a soft voice over them heard 10 times of 10.
  · How loud: his phone's setting `sounds` = off / soft / normal / loud (`conf.tune`; the NAS takes it since this build, the row in the app is the mobile thread's). Heartbeat `sfx` = sounds . moves heard . moves kept quiet and why . too late . how much comes
    back (−dB, empty = not known yet) . softer by . the speaker's delay in ms.
  Fable read it twice before it went out. Tests: `sfx_test.js`, `sfx_ui.js` (the real page and the real sounds), six rows «build 93» in `engine_test.js`, `farida/tools/sfx/test_sfx.py`; pictures at the moments of the sounds: `sfx_shots.js`.
  THE MEETING IS A HOLD OF TWO FINGERS (12:16, his «وضع الاجتماع يبقي hold بصباعين مش صباع واحد»; three had begun by themselves that morning from a finger that rested on her): two that come down together (within 0.6 s) and rest on her face start it (1.2 s when she sees a grown-up she knows and no
  child, 1.8 s when she can't tell who it is, 4 s with a child seen in the last 20 s, a grown-up beside them or not, or in a game), two anywhere on its screen end it (1.5 s). ONE finger never does either: its hold is her hearts again, whoever it is; in a meeting it only makes the line «دوسة طويلة بصباعين تقفله» stand out. Three fingers, a palm, a pinch, a stroke,
  a finger that comes beside one that has been resting there = nothing.
  `meet.js`; tests `meet_test.js`, `meet_ui.js` A, C, D.
  HIS FIRST SENTENCE AFTER A START (12:28: he opened her and spoke at once, and his first sentence waited 1.6 s): the rules about his words are made ready while she says hello too, in steps of a few hundredths of a second; before, they waited for the end of the talk (`ready.js`).

### 24.96
24.96 (versionCode 117, Dec 26, the night's twelfth round): three newly drawn moves (his «يوميا تتعلم اشكال و حركات جديده»): an owl whose head goes all the way round, a giraffe who eats a leaf high up, a kangaroo with a little one in her pocket (`moves-new.js`, their words in `moves-say.js`, sounds she had already in `sfx-cues.js`). Tests: `moves_test.js`, `sfx_test.js`.

### 24.72
24.72 (versionCode 94, Dec 24): ANY TOUCH WAKES HER, AND A CLEAR CALL; WHAT SHE ADDS TO A DRAWING IS IN HIS OWN LINES.
  HE SAID (14:59): «فريده نايمه و مش عايزه تصحي لما بنادي او المس الشاشه». WHAT WAS FOUND: her numbers of that minute (awake, her eyes shut, no touch counted) are what something that RESTS on the glass makes: it is a palm for her (the peekaboo of Dec 21), so
  her eyes stayed shut for as long as it lay there, and every other touch came as a second finger, which counts for nothing. Made again on the real page; what lay there (a cover, a cable, a hand) nobody saw, so this is the likely reason, not a proven one. The call: a loud clear
  «فريدة» was heard by the house and thrown away, because its second hearing (without the hot word) didn't write it and Google's pen was broken at that minute.
  · ANY TOUCH ON HER FACE WAKES HER, however she sleeps (by herself, after a goodbye, in the dark, «نامي» from his phone): her eyes open at once and a talk opens when the finger lifts, or after 0.6 s when it stays. Two fingers that stay = the meeting; in her silence only her eyes open. TWO QUICK TAPS
    ON A SLEEPING FACE WAKE HER, they never silence her, nor do eight in a row (silence = two taps on open eyes, as ever). The touch that woke her begins no game and no hearts. Before, only a short tap opened a talk: a press, a stroke or a palm opened her eyes and no more (`talk.js` `wakeTouch`,
    `Face.seen("touch")`). NOBODY SEEN FOR A MINUTE (a night, a dark room): her eyes open at any touch all the same, but her VOICE only at a short and narrow one, as a finger makes it, and after two of those unanswered within the hour not even then: a sleeve, a cat, a touch that the charger makes up doesn't
    make her talk to an empty room. The finger that ends a song is the song's.
  · WHAT LIES ON THE GLASS IS NO FINGER (`glass.js`, `FaridaGlass`): still for 5 s when it is wide (15 s with a face in front of her: his palm game; 15 s when narrow, 90 s when it holds a drawing that lives), or at once when another finger comes and it hasn't moved since it came (2.5 s at the edge, 5 s elsewhere; a finger that rests in the middle of its line isn't one): everybody is told that it is gone, and the fingers after it count as if it weren't there. After two
    minutes his phone says it under «المشاكل» («في حاجة ساندة على شاشتها»). Heartbeat `gls` = things . seconds one lies there now . where (l r t b m, w = wide) . fingers heard in spite of it . touches; `tap` = touches . talks they opened . woke her . did nothing . why.
  · Eyes shut for 12 s while she is awake (no game, no meeting) = they are opened, with a line in her log: nothing may hold them shut any more.
  · A CLEAR CALL COUNTS (`_ears_clear`, `EARS_CLEAR`; `hunchNow`): only her name, said clearly, when neither Google's words nor the second hearing can tell: seen within ten minutes = she answers; nobody seen = the second one within 12 s. Google's words that say another whole sentence win. The same when Google's pen has given up and rests (the talk opens in doubt then: `doubtNow`). MEASURED on
    1,896 clips: of 64 made-up calls the house hears 33, its second hearing confirms 11, now 15 count; of 1,652 pieces of real Egyptian talk not one lone name comes over the line. Words that rhyme with her name can («قريبة», «بعيدة»: 6 of 180). An
    empty room at night (540 made-up noises: fan, hum, rain, breath, a voice behind a wall): her name was written into 13 of them, not one of those clear.
  · His phone's «نامي» lights for her own sleep too, and one more tap there opens it.
  HE SAID (12:35): «لما حد يرسم و تحبي تكملي رسمته يبقي بنفس الخطوط مش تجيبي رسمه online». They WERE that: a voice model can't draw, it recites icons out of its memory, and they were painted flat over his glowing lines (24.32).
  · THE RULE: what she adds is drawn line by line by HIS pen (as wide, the same rainbow going on from where his ended, the same glow, a hand's shake), growing out of his drawing, at the place where it belongs, and it lives with it (a flag bends with its house). Never a ready picture. A second door or a
    second sun is never added; asked for one colour it is one colour.
  · The TABLET chooses and draws (`living-add.js`: 105 things and what suits each of the 92 drawings; the shapes are people's own doodles from «Quick, Draw!», CC BY 4.0; `living-pen.js`: the pen); her voice is told in one line what is being drawn and only talks about it. In turn, never the same way twice
    running: on it / on it and beside it / beside it / only words. In her silence her pen draws just the same, without a word.
  · ASKED FOR BY ITS NAME it is drawn at once, before any answer of Google's («ارسميلي قطة وكلب», «زوديلها شمس», «هاتي سمكة وفرخة يتحركوا», Santa, the Christmas tree; four at the most, big / small / a colour as he says), and it wakes and moves; «كمّلي إنتي الرسمة» / «زوّدي عليها حاجة من عندك» = her pen
    chooses by itself (`living-ask.js`; `drawAsked` in `talk.js`). What he drew himself is never added again, unless he asks for one more like it.
  · A TALK THAT A DRAWING OPENS BEGINS WITH THE DRAWING. Till now it began with «wait for the picture», and she never waited: she guessed aloud at a drawing she hadn't seen, and her words about the real one came 7 to 12 s after it (ten real talks of Dec 24). Measured at Google on 130 drawings: facts in brackets
    alone came back empty 5 times of 14; the same facts and then a small question as if his («بصي رسمت إيه!…») were answered 25 times of 26, in 1.2 to 4 s, with what he drew and what she adds.
  · A line, a circle or a wheel of a drawing is no message to her («رسمتلك دايرة» in the middle of a house): told to her voice only when it stayed alone. A snowman, a mushroom and a tent don't jump out of the screen any more.
  WHAT SHE WAS TAUGHT IS KEPT (Dec 24, 13:07: she was told what to answer to a question, and three minutes later, with somebody else in front, said the opposite): «لما حد يسألك … قولي …» goes with every talk at home for a day, whoever is there (`taught.js`), and the house's digest keeps it for good;
  «انسي الكلام ده» takes it back («انسيها» only what was just said). Never from a talk nobody was sure of, and nothing that hurts somebody.
  A page that stands still in a talk says who held it (`stall-<ms>.<name>` in `house farida talks`; nobody = the tablet itself was busy), and a models' line that goes silent says what it was at.
  Fable read it before it went out: ten points, all done (the empty room, a lift that got lost, the pen that rests, the finger that rests …). Tests: `glass_ui.js` (parts A to G on the real page), `living_ui.js` E, F, G, `adds_test.js`, `drawme_test.js`, `taught_test.js`, the rows «build 94» in `engine_test.js`, `test_a_clear_call_is_not_thrown_away` and `test_something_lies_on_her_glass`.

### 24.61
24.61 (versionCode 82, Dec 23, four messages of his between 22:18 and 22:26 while the girls played with her: «الوشوش الجديده و الانيميشن بتاعها عالشاشه جميل اوي بس
  متعرضهمش كلهم مره واحده ممكن ٣ اشكال كل مره … يكلموكي»; «و مهم جدا يوميا تتعلم اشكال و حركات جديده عالشاشه عشان ميزهقوش»; «و لما تشوف حد فيهم نادي عليهم، قولهم
  مثلا …»; «و دايما غيري الالعاب غير اكس او»): (a) THREE SHAPES A TIME: «اعملي حركات بوشك» = three big moves (`SHAPES` in talk.js), three others the next time; in a talk
  with a child three come by themselves, one with an answer of hers (`kidShape`; the one shown longest ago, so a new one first), none when the child is hurt or going, in
  a game or a drawing; a single move asked for always comes. (b) NEW ONES EVERY DAY: each night's build brings at least three new drawn moves (GROWTH.md), never seen =
  first. (c) SHE CALLS THEM IN HIS WORDS (`LINES` in pals.js, 28 of them, for a girl / a boy / a few): «إيه ده! …! يا صاحبتي وحشتيني، تعالي العبي معايا!»، «ماتسيبينيش
  وتمشي، إنتي وحشاني أوي!»، «تعالي يا قمر نلعب سوا، عشان أنا زهقانة من القعدة لوحدي!»; said word for word, the one said longest ago, none again within eight calls; «تعالي نلعب»
  is one call in three, and her «العب معايا» starts another game each time, never X-O unless a child asks for it by its name. (d) PET NAMES: the NAS keeps whose is whose (his own words about them first: «دلعها …», else `house farida nick
  <name>=<pet name>`), she uses it two times in three; a line of somebody's memory that calls them by another child's pet name is never sent to her (she had called one
  of them twice by the other's, and the child told her). Never in git, never in a log line. (e) «ابنتي» was read as «ابن»: a girl was a boy for her. Tests: `pals_test.js`,
  two rows in `engine_test.js`, `test_a_pet_name_is_one_childs`, `test_who_is_a_child`.

### 24.60
24.60 (versionCode 81, Dec 23, his talk with her at 21:08): WHAT SHE SAYS HER FACE DOES, IT DOES. He asked three times for moves with her face («اعملي حركات بوشك»,
  which Google wrote down as «عامل ايه حركات بوشك»; «وريني عملتي ايه»; «هي هي، ما فيش أي حاجة، نفس العينين، انا باقول لك اعملي وشوش على الشاشة»); she said «عملت لك
  وشوش حلوة أهي» and nothing was seen: the misheard verb started nothing, and «وشوش» was five little looks of a second each, over before her voice came. Now: (a) several
  asked for = A SHOW (`moveShow` in talk.js, `SHOW` in moves-say.js): three (five in build 81) of her big moves one after the other, each to its end, others each time; «اعملي حركة»
  is still one; «كفاية» stops it at once, another question after the move that plays, «حلوة أوي» leaves it. (b) «نفس العينين»، «هي هي»، «ما عملتيش حاجة» while they speak of
  her face (90 s) = she says they are right and does it big: the same one again after one certain look. (c) HER OWN WORDS COUNT (`facesSaid`): when she says her face does
  something and nothing on it moves, it does, with her voice («تحب أعملك وشوش؟» is only an offer). (d) His words that come after his turn's end are asked with when they
  have stood for half a second (`stoodWords`; that talk's first answer waited 2.6 s for Google's final ones). (e) «في إيه؟»، «مش فاهمك»، «ليه؟» are clear words: she
  answers them and never says «مش سامعة حاجة واضحة» (20:08 that night, three times in a row, by my own rule 5; measured on her real voice: asked to repeat 5 of 25 short
  sentences before, none of 18 after, the graded talks the same). Tests: `moves_test.js`, five rows in `engine_test.js`.

### 24.54
24.54 (versionCode 78, Dec 23, his «لما حد يقولها مثلا هاتي بوسه ترسم شفايف او تعمل مكسوفه و حركات كده كتير جدا مش اقل من ٥٠ حركه مختلفه»): 81 MOVES, NEVER FEWER THAN
  50. Drawn in `moves.js` + `moves-heart / dress / animals / food / play.js` (kiss, hug, high five, princess, pirate, robot, cat, lion, dino, pizza, ice cream, rocket,
  goal, melting …), found in the words by `moves-say.js` (Egyptian, with guards: orders about the house, bad news, doctors, cameras). Asked for («هاتي بوسة»، «اعملي
  أرنب»، «كمان واحدة»، «اعملي حركة تضحك») = at once, the one not shown longest; spoken of («كلت بيتزا») = it comes with her answer, one in 12 s, not the same within 4
  min; in a story of her own = when its word is heard; by herself now and then for a child or somebody she knows, without a sound. Never over a drawing, a game, the
  posters, the cameras. Each has two lines of hers (`SAID`). When the move is ALL he asked for, only her line goes to Google («قولي بصوتك الجملة دي زي ما هي …»): with
  his words beside it Google drew a rabbit, started the paper game and opened the cartoons (12 of 24 wrong, 8 of 8 right without them), and a tool it starts by itself
  then does nothing. A new move = its drawing, its row in `T`, its two lines, and `moves_test.js` (which holds the 50). Heartbeat `mov` = asked.spoken of.in her stories.

### 24.31
24.31 (versionCode 58, Dec 22, he said: «عايز لما المس الشاشه صباعي يبقي زي القلم اقدر ارسم بيه عالشاشه حجات فريده
تفهمها و تتفاعل معاها و طبعا بعد ماشيل ايدي ب ٤ ثواني مثلا تاخد الرسمه تتفاعل معاها و بعد ماتخلص الرسمه تعمل دخان و
تختفي / بس طلعا فريده تفضل فاكره الحوار / و خليها هيا كمان تعرف ترسم عالشاشه»):
· ink.js: one finger on her full face leaves a glowing line in her eye colour (#ink, z 6, never takes a touch); her
  touch games stay (pat / tickles / spin / shapes / two fingers / palm); a tap leaves nothing.
· 4 s after the last stroke: a real drawing (strokes she didn't already answer as a game, ≥ 250 px, two strokes or
  one with height and width) goes to her live talk as a small JPEG (sendImage) + «guess it, answer, draw back with
  draw if you like»; no talk → one opens like a tap and gets it; silent / asleep / no minutes → a curious look.
· after her answer (her voice came and went quiet 1.2 s; 2.5-15 s) the drawing goes up in smoke (grey puffs from
  its lines, no sound). Her own drawing (draw.js clear) goes in smoke too.
· memory: «رسم بصباعه على شاشتها» joins the talk's lines (MindCore, with her answer), so later talks remember it.
· heartbeat `ink` = strokes.drawings.sent.talks-opened.smokes. Test: touch_ui 24.31.

### 24.19
24.19 (versionCode 44, Dec 21, he said: «شكل العدسه مش حلو اوي ظبط الوانها»): the detective lens is polished silver
(light from the top left) with a graphite handle and a silver collar, a thin inner line in her own eye colour, cool
clear glass (her tint .1 inside it, so the face keeps its own colours), a cool white sweep; found = a soft green
glow (green = fine), no more brown / gold. `mirror.js`; test: build9_ui I16 (lens drawn).
- **She knows where she is and acts the part** (he said Dec 20 night: «المفروض يعرف اللوكيشن لوحده و علي اساسه يلبس
  جرافته ويعرف انه بيقابل زملاء شغل او يبقي فالبيت مع العيال مثلا عندي و يهزر»): she finds home vs work by herself
  (the house's network / `net.at`, never asking him). At work she wears a tie drawn under her eyes, is polite and
  short with his colleagues, and keeps the work rules (house tools only with HIS face). At home there's no tie; she is
  playful and jokes with him and the kids, in a kid-safe way. The look changes with a move when the place changes.
- **The tablet's wallpaper = her two glowing cyan eyes on black** (he sent the picture Dec 20 night: «لما تخلص كل اللي
  فوق ابقي حط دي خلفيه عالتابلت»): `farida/app/src/main/res/drawable-nodpi/farida_wallpaper.png`, set as the home AND
  lock wallpaper by the app itself (WallpaperManager, SET_WALLPAPER) once, after the asks above ship.

## من «فريدة in the car» في الدفتر القديم
- **The button's light is the only sign (Dec 31, his rule, page 51):** no «من ٩٠ دقيقة» under the minutes ring (the internet ring keeps its line); the mic, the sound or the camera
  closed / opened by its button at the top left shows nothing else: no crossed ear, no big button, no line, no small speaker, over a restart too (`Talk.micByBtn`, `faridaMicBy`, `shushBy`),
  and she doesn't ask aloud for the mic to be opened. Closed by his phone, a voice or two taps: seen as before. With the mic closed by its button, a touch on her face shows the crossed ear for
  5 s. Test: `ctl_ui.js`.
- **Farida shows her feelings (Dec 31, his rule: «تضيق عنيها وتتهز وهي بتضحك، أو عنيها تحمر وتنور وتطلع دخان لما تزعل، أو عنيها تتقفل نص قفلة وتنزل لتحت لما تزهق وتنفخ، وحاجات كده أكتر»):** page 50,
  `feel.js`: 13 short feelings on her own eyes (laugh, angry with smoke, bored with a puff, surprise, shy, sleepy, love, proud, sad, think, mischief, scared, excited; 2-4 s, then her face again). They come from
  HER words as they are heard («هههه», «زعلت منك», «أوووف»), else from what he said to her («إنتي غبية» = red); «مش زعلانة» is none. Never over a move he asked for, a game, a drawing, silent, asleep; 9 s apart,
  two in one answer, the same one not again for 45 s (a laugh 20 s). Her voice does its own laugh / sigh (voice-tablet.js «YOUR VOICE HAS FEELINGS»), so no other voice is played over it. `feelings_test.js`, engine_test «her feelings».
  The car keeps its calm face for now (`Car.KEEP`).
