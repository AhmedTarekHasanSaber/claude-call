# موبايل ليان

## فريدة on Layan's phone (he asked Dec 29, thread «Farida Layan»)
He said (through the main chat): «اعمل لي ستريك جديدة منفصلة اسمها فريدة ليان … جهز لي الاي بي كي فايل اللي هيروح لموبايلاتهم … نفس شكل الايكون، نفس الاسم فريده، نفس
البوشنج ابديتس سيناريوز اللي احنا بنستعملها … التيلي سكيل يبقى امبيدد، استعمل معاهم نفس اللي احنا بنستعمله في كل الابس التانية».
- Its own app `layan-phone/` (com.claudecall.layan), made from Heba's (`board-phone/`, read, never changed): the same glossy Farida icon (`ic_farida.xml` = the
  phone app's `ic_launcher.xml`), the label «فريدة», the same signing key, minSdk 26, arm64.
- IT UPDATES ITSELF, NO TAP (like Heba's): `UpJob` hourly with the app closed + when she leaves it, never over her screen; dist/layan.apk + dist/layan-version.json
  (a HIGHER versionCode, its sha256). Build 3 (his general rules of Dec 29): on the home Wi-Fi the update comes from the HOUSE (build 4: `/dist/layan-version.json` / `/dist/layan.apk`
  on the LAN door, the NAS keeping every app's newest build), GitHub only away or while the house has no such door (404); no line under her stars (rule 7); build 5: a tap on its build number looks for an update at once
  (his rule 8, «زي تطبيق هبة»). Build 1 was sent ONCE in the chat (he asked for the file; the app had no updater on
  her phone yet); never again.
- ITS OWN TAILSCALE: the phone app's tsn.aar in `TsService` (":ts"), node «farida-layan», control port 47259 (phone 47219, tablet 47229, Heba 47239, Koky 47249); the house
  first on the home Wi-Fi (same /24), then its own forward, then the Tailscale app's 100.x. HIS one login: a QR on her screen he scans from his phone.
- LINKED WITH THE CODE OF HER ROW IN HIS «أماكني» (the place-only pairing, `only: "place"`); a stars-board code is refused on her screen (it would make it a board
  phone), and the key the house let in that way is thrown away (`newKey`: her place never goes under a board key, which the house would take for Heba's). Its calls carry
  `X-Board-App: layan`, and its pairing `kid: 1` (build 2: the house refuses a board code before it keeps any key, as for Koky's app). UNLINKED BY THE HOUSE (her row gone, a 403 on /board/fix): her yes forgotten, the place service stopped, the linking screen again.
- WHAT SHE SEES (build 1, before his answer of what more he wants): her place (the place-only phones' ONE yes for the place and the map, made with her
  father, the notice always shows) and HER STARS OF THE WEEK, READ ONLY (counts, the sun / the cloud, the week's reasons, newest first): the app's bridge lets
  only GET /board/v.json and POST /board/pair through, never a change. The stars show only when the house gives them to her key (a NAS change asked in «Farida
  Heba»: read only, and only when the board is hers); a 403 hides them and never unlinks her. No name kept on the phone, in git or a log. Test: `layan-phone/tests/page_ui.js`.
- HER COMPANION (he said Dec 29: «عايز ازود على التطبيق بتاع ليان الموديول اللي بيقعد يلعب مع ليان … التعليم والحروف والارقام … والنكت والهزار … كومبانيون او رفيق ليها
  … اللوكيشن بتاعها يبقى مدمج مع الموبايل بتاعي … تقدر تحصل على نجوم … من الابليكيشن بتاعها»; asked, he said «أيوه نفس مفتاح Gemini بتاع التابلت»): a copy of the tablet's
  play / teach / jokes part on her phone, her voice talk with THE SAME GEMINI KEY as the tablet (from the house, never in git). Asked of «فريدة · التابلت» as a `-Pkid`
  build of the same Farida (com.claudecall.layan, over this app, no house things: cameras, news, internet, TV, meeting). A star won in her reading game goes through
  `/board/earn` (made by this thread when the build is ready: her place-only key, her name from the house never the body, `farida_board.earn`'s 5 a day and name match).
  Her place on his map: already (her one yes). Koky's app gets none of it (he said so to «Farida Koky»).
- Built here with a Gradle init script that puts Google's mirror of Maven Central first (Maven Central answered 429), the SDK in the scratchpad.
- HER COMPANION, build 6 (Dec 29; his rule 9 from `farida/pal/`: off / mic / sound top left, her minutes and the internet rings bottom left, `net()` / `quit()`): the page is served
  under `https://farida.app/` from the assets (never file://, the voice's sound module is refused there); `farida/pal/` + face.js +
  live.js copied in at build time; the mic to its own page only, after Android's RECORD_AUDIO; GET `/pal/me.json`, POST `/pal/talk`,
  `/pal/note` with her key; no update installs while she talks. Once linked her face fills the screen; her stars are a chip at the
  top right (the tablet's buttons are at the left), a tap opens them, ✕ or back closes. Test: `layan-phone/tests/page_ui.js`.
- HER APP BECOMES THE TABLET'S FARIDA (he asked Dec 30: «المايك يكون شغال على طول … الشاشة تكون بالعرض … نفس الإمكانيات اللي موجودة على
  التابلت … متشال منها بس … الطقس والأخبار والكاميرا … زرار واحد بس اللي هو لوحة النجوم تتفرج عليه»; NO CAMERA, he said «من غير كاميرا تمام»):
  he then said «ابنيها انت على طول» and, the same hour, «عايز نفس الشكل … الديتكشن بتاع العيون … الاكسسوارز … حتى التعرف على الاشخاص … معظم
  الشخصيات … هو ليان نفسها»: so her EYES ARE THE PHONE'S FRONT CAMERA (faces, her picture in her eyes, accessories, knowing people), the house's cameras never.
  BUILT (build 165): `farida/ -Playan` = com.claudecall.layan, targetSdk 34 for it only (36 in the code since Jan 1, 2027, no new APK for her), a manifest generated from the tablet's without HOME / AutoTap /
  CarHands / Admin / calls; Kid.java + KidNas + KidPlace (163's prefs "board": her link, her place's yes, her Tailscale «farida-layan» stay); role «kid»
  (Car.role); kid.js hides the weather and cameras chips, keeps apps + the stars board (view), her link card («أماكني» code) and her place's one yes, her
  mic with the echo canceller and without noise suppression. On her phone she never takes HOME, never opens over her lock or over another app, never
  forces brightness, no meetings, never «his places». Updates: dist/layan*, on a Wi-Fi only (~80 MB). The house: `farida_kidapp.py`, her key = role «kid»:
  Dec 30 (his report #16: riddles and jokes «اصعب … مش اطفالي … ناضجه» for a grown-up of the house): `riddles.js grown()` = only people the house says are grown (or him) in front: rows with 2 and
  `jokesBig` first, never a child's joke; a child beside them, or an age nobody said, never one of these. Test: riddles_test.
  Dec 30 (one Farida for everybody, CLAUDE.md rule 5), the house's half: each row of «أماكني» has its switches `f` (board 0 / 1 look / 2 control, cams, cal, clock, news, meet, mic, spk, face,
  loc = the old «on») and `pid` = who it is of the faces she knows (never the owner). `farida_kidapp.gate` answers by them («off»: which one is closed), cameras' links on the home Wi-Fi alone,
  meetings not yet (`SOON`: they have no owner). Ops: farida_places {sw: {id,k,v}} · {tie: {id,pid}} · {adopt: id} (the old stars-board phone). A phone linked before keeps what it had (no `f` in its settings
  till a switch of its row was touched or its app said who it is). The page's half: `kid.js` keeps `f`, closes the mic / camera on the spot at the one door (getUserMedia), her voice = silent, the board and
  the clock leave the page, and it loads again when she isn't talking; nothing on the phone opens what he closed. «قريب» = meet, cams, news, cal (no screen on a person's phone yet). Tests: `Switches`, kid_ui.
  her memory only, ears, games, moves, people's faces (read), her own board; never cams / news / net / orders / the tablet's state; the house's words
  (weather, internet) are not hers in /farida/think. Tests: `farida/tests/kid_ui.js`, `test_farida_kid.py` (KidRole).
- His rule 11 (Dec 30): its number is the ONE number of all the apps (`tools/next_version.py`, versionCode = versionName); it shows
  only «الإصدار N», nothing beside it (his word Dec 30); a tap checks and installs (rule 8); every release rebuilds it at N.
- (اتغيّر: موبايلات البنات مفيش ليها APK جديد غير بطلبه، شوف CLAUDE.md «NO POPUP ON THE CHILDREN'S PHONES».)
