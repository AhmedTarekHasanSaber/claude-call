# قواعد التابلت (كلامه هو، منقول بالحرف من CLAUDE.md)

قاعدة جديدة للجزء ده تتكتب هنا على طول. القواعد العامة في CLAUDE.md بتمشي هنا كمان.

- Farida grows every night (he said Dec 23 «كل يوم بالليل… تقعد تطور في فريدة على قد ما تقدر» / «كأنها كائن حي بيتطور»): 1:00-6:00 Cairo, one
  measured fix of his open complaints + one new visible thing a night, from the ideas in `farida/GROWTH.md`, logged there with the build number.
  And EVERY DAY NEW SHAPES AND MOVES on her screen for the children (Dec 23, «مهم جدا يوميا تتعلم اشكال و حركات جديده عالشاشه عشان ميزهقوش»): at least 3 new
  drawn moves in every night's build (GROWTH.md «كل ليلة: أشكال جديدة»); the new ones come first the next day, THREE at a time, never all at once.
- (اتغيّر: المواعيد بقت 23:00-06:00 لكل التطبيقات، وكل تطبيق جوه دوره، شوف قاعدة 10 في CLAUDE.md.)
- The reading game is played his way (he said Dec 25, AGREEMENTS 24.81): she asks and waits for the answer; ten varied right answers one after another = a star, one mistake = the ten from the start; what
  was answered right goes to the end of the line, what was missed comes back till it is learnt; NO hints of any kind («اهم حاجه متديهاش hints»); a minute at most a question, with a round clock that
  empties; all of it on her own face, with her eyes, moves and sounds. A change to it keeps `farida/tests/read_test.js` green, and each rule there pinned by a check that fails without it.
- (اتغيّر: بقت 20 سؤال مش 10، شوف 24.99 في `tablet/games.md`.)
- The cameras on her screen open with HIS FACE only (he said Dec 25, AGREEMENTS 24.83: «كأن وشي هو المفتاح»; by voice too: «لازم وشي برضه»): their small icon on her face's screen is dim until her eyes see
  him and lit for ten seconds after her last sure look of him; what he opened stays until somebody closes it (no idle clock; away from home the stills: an hour). His own phone's button and a camera event's own view are not the key's. Any new way
  to the cameras on the tablet goes through `fetchIn`'s door (`camkey.js`); `farida/tests/camkey_test.js` and `camkey_ui.js` keep it.
- She asks for a voice herself (build 104, AGREEMENTS 24.82; built on his rules, the design is mine): only in a talk he opened, once a day for each one, never with an order or in the minute after one; it
  counts as asked only when her own answer said it; a no (a child's too) ends it without a word; a child learns by «قولي ورايا»; she never says a voice is learnt that the house doesn't have; a lesson's
  turn needs a face compared while he spoke (sisters). A change to it keeps the «build 104» tests of `farida/tests/engine_test.js` and `farida/tests/voices_test.js` green.

- فريدة (the tablet, Dec 19, AGREEMENTS «فريدة on the tablet», build 8): her screen is ALWAYS at full brightness, even
  asleep (her sleep is drawn: the lamp's pull cord, also when the room's light goes off / on); her eyes stay in place and
  never race; her build number and what the tablet used of the INTERNET today (never the Wi-Fi traffic, amber above its usual day) always show (24.66, 24.67); she sees people with the FRONT camera only, never the back one unless
  asked (Dec 21, `senses.js` frontStream, heartbeat `cf`); the mic button is at the top left (`Ears.muted`; Dec 28: the minutes and the internet at the bottom left are two rings that only show); «فريدة ميوت» / «انميوت» by voice = her two taps (Dec 28); any failure of hers reaches the NAS by itself (`house farida state`
  `page_errors`); she works away from home on mobile data (Tailscale, her settings kept on the tablet).

- Farida (the tablet): full brightness always; her build number always shows; her failures reach the NAS by themselves
  (`house farida state` `page_errors`); she speaks only when called «فريدة» or tapped (his exception of Dec 28: his morning brief and the news, once a day at the first sight of HIS face after his sleep, `news.js` / `farida_news.py`; greeting people she knows aloud
  by name is his exception, build 23; and since Dec 23 the children who pass: she calls them by name and chats, build 78); a double tap = silent (no sound only: she still hears her name and answers in writing, 24.3); her updates go to the tablet directly (dist/farida.apk +
  dist/farida-version.json, a HIGHER versionCode), install with no tap; her settings live in his phone app only, the
  same Gemini key as the calls; at work the house's tools and cameras only with HIS face in front in the last 60 s;
  his places (Dec 28): the tablet he carries and the car tell the house when he reaches or leaves one («بابا وصل الشغل» / «بابا مشي من الشغل», her voice + map on a TV that is on); the list is set from his phone;
  names she learns never in git or logs (counts only), nor anything of a voice (24.75: she knows people by their voices, at home only, by her eyes only; nothing that must be safe hangs on a voice); a new sound needs his OK; each idea of his = a `FaridaPlug` part
  + `WHATS_NEW[versionCode]` + a test + AGREEMENTS. Talking to the tablet = talking to the call's فريدة (same tools).
  The house's news, internet, network and devices are told to HIM alone (he said Dec 27: «المفروض الحجات دي لطارق … و اي حد تاني مش من حقه تقوله المعلومات دي»):
  his voice, or his face in front with nobody else there; never in a game, never to a child; the internet's orders too (off, on, the router; «خلي أوامر النت كمان ليا انا بس», build 142); any new thing that speaks of the house on the tablet asks `FaridaHis` first (`his.js`, build 141).
  His rules of Dec 23: at least 50 different moves of her face on what is said (`moves_test.js` keeps it), and she sings for the children;
  A LONG PRESS OF TWO FINGERS ON HER SCREEN = MEETING MODE (Dec 24 «وضع الاجتماع يبقي hold بصباعين مش صباع واحد»; two fingers end it too, one finger = the hearts): not a sound whatever happens,
  the whole talk is written down at home (never by Google / Gemini), a summary after it (24.56, 24.71); her name heard = an ear with a hand behind it beside her eyes, till he has said his words (`ear.js`); a closed mic is never a riddle: a crossed
  ear and a big button on her screen, on his phone and in «المشاكل» (24.58; «she doesn't hear me» = look at `mut` first); while her app is open the tablet's Wi-Fi is ON: closed by anybody she opens it again,
  closed herself she leaves it (24.59; `targetSdk` stays 28 for it); the phone's quick buttons
  are ON / OFF and light with her real state (one tap brings the clock / the cameras and they stay, the next brings her face back), problems are in plain words behind «المشاكل», solved or not,
  with the app's icons, and all the statistics of «النهارده» are behind one button; what she says her face does it really does: «اعملي حركات بوشك» = three big moves
  one after another, three others the next time (Dec 23, 22:20 «متعرضهمش كلهم مره واحده ممكن ٣ اشكال كل مره … يكلموكي»); she calls the children in HIS words and by the
  pet name he uses («يا صاحبتي وحشتيني تعالي العبي معايا», the lines are `LINES` in pals.js; pet names live on the NAS only: `house farida nick`, never git);
  games: ALWAYS OTHERS, not X-O (22:26 «دايما غيري الالعاب غير اكس او»): eleven of them (`games.js`), the tablet is the judge, her eyes grow into the two pictures,
  the child answers by voice; three NEW shapes of her eyes every day by themselves (`moves-daily.js`); the tablet's other apps (Plex …) come from their makers' own files, signature checked, she rests under
  them, the home button = her face and the film stops; told «ما تعمليش صوت» she is quiet at once, without a word, till her name; her photo album («وريني الصور»): a photo goes only after her question, one at a time,
  and can come back for 30 days (AGREEMENTS 24.53-24.65). His rule of Dec 24: WHAT IS DRAWN ON HER SCREEN COMES ALIVE by the laws of physics, its own lines bending (a palm its stem and fronds, a car its wheels, springs and
  smoke, an animal its own gait), never the picture moved about as a block (`living*.js`, 24.68). MANY SOUND EFFECTS (Dec 24 «عايز sound effects كتير مع حركات الوشوش … عايزك تحمل مكتبه … كامله و ضخمه»): every move of her
  face and every living drawing has its sound, in time with it (a new one takes its own from the library: `farida/tools/sfx/find.py`, CC0 only, branch `farida-sounds`); they give way to any voice at once (24.71).
  WHAT SHE ADDS TO A DRAWING IS IN HIS OWN LINES (Dec 24 «بنفس الخطوط مش تجيبي رسمه online»): the tablet's own pen, never a model's picture. ANY TOUCH WAKES HER, two quick taps too, and a clear call (Dec 24 «نايمه و مش عايزه تصحي لما
  بنادي او المس الشاشه»); what rests on the glass is no finger; nothing may keep her eyes shut or eat a touch; with nobody seen only a finger's touch opens her voice (24.72).
  THE STARS BOARD is changed from his phone only (its page, or a call with the phone's فريدة); a touch on a star or an X says its reason AT ONCE in her own voice (made at home when he gives it, `farida_say.py`); the one way in from the tablet is his word of Dec 24 («لو جاوبت ١٠ اسئله … تاخد نجمه»): a star won in the reading
  game, put there by the house for a child her eyes know, 5 a day at most. A FINGER ON THE GLASS IS A KNOCK AT THE MIC, nobody's voice: it never stops her words. VOICES: SHE NEVER SAYS SHE KNOWS OR HAS LEARNT A VOICE THE HOUSE DOESN'T REALLY HAVE (Dec 24 «حتي لما بتقولي حفظت الصوت بترجع تنساه»: it had never been learnt), a lesson
  begins by any wording, and one failed hearing never closes the voices. THE VOICES' LAB (Dec 25, `farida_lab.py`, `house farida voices lab`): the house keeps the NUMBERS of what she heard (RAM, a day and a half; on the disk only while the program is stopped), people as #1, #2: the limits are set from his own house. RIDDLES, JOKES, STORIES: ALWAYS SOMETHING ELSE (Dec 24 «ابقي قولي حجات مختلفه دايما»): one book, one memory that outlives her updates, a solved riddle rests 45 days, new ones every night (24.77).
  A tie only at his real work, never at home or just outside; she dresses by place, weather and who is in front, always something new, and her eyes stay hers (Dec 26, AGREEMENTS 25.7).
- (اتغيّر: علامة المايك المقفول (24.58): لو اتقفل من زراره، نور الزرار بس، شوف `tablet/face.md` «The button's light is the only sign».)
- (اتغيّر: اللوحة: هبة بتغيّرها زيه (`family/heba.md`)، ولكل شخص مفتاح 0/1/2 (`family/one-app.md`).)

(تحت قاعدة 5 في CLAUDE.md:)

     - The bulletin's night camera events (he said Dec 31): when Farida's news says there was motion on the cameras while he slept, she SHOWS one picture per event, chosen so the event itself is clear (for a person passing: the clearest frame of that person, sharp, face/body visible; never just any frame), each laid out like an instant-camera (Polaroid) print with the event's time written in the white strip under the picture.

(تحت قاعدة 5 في CLAUDE.md:)

     - The bulletin ON THE TV (he said Dec 31): by default the news plays on the tablet only, at his own volume (so the house isn't disturbed); when he says «شغّليها على التلفزيون» (before or during it) the bulletin opens on the TV, picture and sound, for the whole house to hear, and the tablet goes quiet. Never on the TV by itself.

(تحت قاعدة 6 في CLAUDE.md: ذاكرة واحدة وشخصية واحدة لكل التطبيقات.)

     FARIDA KNOWS FARIDA (he said Dec 31): when a Farida app SEES another Farida on another device (her face on a screen in front of its camera) or HEARS her voice from another device, it knows it is herself, the same one house Farida, and never treats her as a stranger, a person to learn, or speech to answer (no echo talks between two devices); she may notice it warmly («دي أنا على التابلت») but one device answers, the others stay quiet. The house knows which device is speaking, so the others can tell her voice from a person's.
     FARIDA SHOWS HER FEELINGS (he said Dec 31): more emotion in her VOICE and her FACE, like emoji come alive, in every app with her face: laughing = her eyes narrow and she shakes; angry = her eyes go red and glow and smoke comes out; bored = her eyes half close and drop down and she puffs; «وحاجات كده أكتر» (surprise, shy, sleepy, love, proud, sad, thinking...). The feeling comes from what is said and what happens, matches her voice at that moment, and passes; one personality, the same on every device.
     FARIDA IS NATURAL AND FUNNY, AND GROWS DAILY (he said Dec 31; its own thread «تطوير شخصية فريدة»): if someone insults her she is upset, shows the angry feeling and says «كده عيب. ربنا يسامحك»; she answers rhyme-bait the Egyptian way («آه» → «الشارع اللي وراه»; «إيه» → one of «كلبظ بجنيه» / «شيبسي وكاراتيه» / «اشرب نيسكافيه»; «what» → «ازغط بط»); when someone doesn't understand her she sometimes (randomly, not every time) says «هي الشغلانة خدت هوا ولا إيه»; she learns إفيهات from Egyptian films and uses them in place. This must grow EVERY DAY so her personality develops with whoever talks to her and she feels real.

(تحت قاعدة 9 في CLAUDE.md: نفس زراير التابلت في كل تطبيق فيه وشها، المايك فوق شمال والحلقتين تحت شمال.)

     (he said Dec 31) under the minutes ring NO «من ٩٠ دقيقة» line; a tap on a top-left button (mic, speaker, camera) shows NO other notice anywhere (bottom right…): the button's own light is the only sign.
     THE BEST MIC, on EVERY phone (he said Dec 31, Layan's phone: its speaker-side mic is weak, the ear one is fine, and Farida often can't hear her): every Farida app tries ALL the
     phone's microphones (each mic / audio source the phone has), measures which hears best, switches to it by itself and keeps checking; never stuck on a weak or broken one.

- The evening bulletin (he said Dec 31): «إيه الأخبار» in the evening (mostly about 7) = another bulletin than the morning's, mostly the Egyptian news that really matters, chosen the way Amr Adib's «الحكاية» and
  Sherif Amer's «يحدث في مصر» choose; never by itself, only when he asks.

- Farida (the tablet), Dec 28: WHATEVER opens over her face has ONE ✕ at the very top right, and her eyes always stay on the screen (his rule, «أي حاجة تفتح … زرار فوق على اليمين خالص X …
  لازم عينيها تفضل موجودة»): `door.js` / `Door.java`, kept by `farida/tests/door_ui.js`; a new thing that opens goes in its LIST (AGREEMENTS «BUILD 148»).
- What he tells her is wrong must ARRIVE (he said Dec 28 «ببلغها … ما بتبعتهاش», «عايز حد يراقب الحوار بتاعي معاها كل ساعة»): the house keeps his reports and reads her talks every hour;
  whoever works on her starts with `house farida review` and `house farida tickets`: everything he tells her has a NUMBER there (Dec 28), and whoever repairs it
  sets its state (`tickets set <n> doing` / `done v<build> <how>`), so his table is always true (AGREEMENTS build 150). No photo, word or answer of hers that nobody asked for (AGREEMENTS build 149).

- **جزء البيت وصور كاميرات الليل في نشرة التلفزيون لأهل البيت بس، مش الضيوف** (قراره Dec 31: «مسموحه لاهل البيت فقط مش الضيوف»). لو فيه ضيف: الأخبار بس. لسه ما اتبناش: النشرة على التلفزيون دلوقتي بتعرضهم من غير ما تبص مين موجود.

- **وشه بيفتح الكاميرات 60 ثانية بعد آخر مرة شافته، في البيت وبره** (قراره Dec 31: «٦٠ ث»)، بدل 10 ثواني في 24.83. لسه: `KEY_MS` في `farida/app/src/main/assets/camkey.js` على 10000، ومعاه أي فحص تاني للعشر ثواني واختباراته (`camkey_test.js`، `camkey_ui.js`).
