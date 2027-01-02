# فريدة الواحدة على موبايلات العيلة والمفاتيح

## من ««فريدة» on the tablet» في الدفتر القديم
- **Six more switches under each person (Dec 30, 23:20, page 15)**: drawing on the screen, riddles, jokes, stories, the 20 questions with the star, the other
  games (`draw riddle joke story q20 games`, `farida_places.SW`, open unless he closes them; an older house that sends none = open). Shut (`FaridaKid.shut`) = no tool,
  no door of his words, no finger's drawing, nothing she offers by herself, and she says kindly that it is closed on this phone. Never on the tablet. Tests: `kid_ui.js`
  («fun»), `test_farida_kid.py`.
- **(اتغيّر Jan 1, 2027)** `-Pphone` بقى `com.claudecall.farida` في `dist/farida.apk`، للتابلت كمان: `notes/devices/one-apk-built.md`. اللي تحت عن `faridaphone` وصف التطبيق القديم.
- **One phone APK for anybody (Dec 30, build 170, «نفس ال apk»)**: `-Pphone` = com.claudecall.faridaphone, dist/farida-phone.*; no name in it, who the
  holder is = her code in «أماكني». Before his switches come it has no board, clock, weather or cameras. The apps of before (layan, koky) offer it once the
  house holds it, only on a tap, home Wi-Fi only, sha256 + the same signature as themselves (`Kid.ours`), then Android's own question to remove them
  (`Kid.move`, `Kid.bye`). Her row's switches stay; a new code puts the old key out. Tests: `kid_ui.js`, `test_farida_kid.py`. One download
  at a time (`Updater.claim`): two taps on a slow Wi-Fi wrote two into one file and it broke at its end (Layan's phone, 167).
- **Koky's phone is the tablet's Farida too (he asked Dec 30: «عايزه عامل زي التابلت بالضبط … ما عدا الحاجات اللي بتحتاج أدمن … مش عايز الكاميرات … ولا اللوحة بتاعة النجوم والإكس … ولا الطقس ولا
  الساعة … الشخصية بتاعة التابلت بالضبط … الوش اللي بيأكسس الكاميرا … نفس الذاكرة … مش عايز مايك لازم تدوس عليه»)**: the same build as Layan's, `-Pkoky` (com.claudecall.koky over her app, the same key,
  her link / place / Tailscale kept: prefs "board", node «farida-koky»). This replaces the Dec 29 rules for her app (no camera, mic by a tap, no games). `Kid.who` says whose phone it is, `kid.js`
  `FaridaKid.off(name)` what it doesn't have: both have no weather and no house cameras, Koky's also no stars board (no part, no button, no word, no star «on the board» after the reading game) and no clock.
  At home both are role «kid» (`farida_kidapp.py`). Built by `farida/ship-kid.sh koky N`; her icon keeps its place (the launcher entry is com.claudecall.<girl>.Farida). Test: `kid_ui.js` (its koky part).
· THE GIRLS' OLD SMALL APPS (Dec 30, «نزل دلوقتي»): up to 165 (Koky) / 164 (Layan) they can't take a file over 40 MB, so the house gives such a phone the bridge first and the whole app
  once it says it has it (`KID_BRIDGE`, `kid_app_seen`, `_bridge_file` in agent.py); one that never said its build is offered the two in turn, an hour each. Test: `test_dist.py`.

## من «فريدة in the car» في الدفتر القديم
- **The stars board on a person's phone, his switch 0 / 1 / 2 (he complained Dec 31, page 39)**: «مقفولة» = no board anywhere, off the screen at once; «يتفرج» = the tablet's own board (stars, X's, their reasons),
  whoever's name is on it, to look at; «يتحكم» = the same and Heba's control (`kid-board.js`: give a star / an X with a reason, take one away and put it back, change a reason). The writes go as
  `farida/star` with the board's `farida_board_…` op (the installed apps carry that path, so no APK); the house checks the switch at every one. Tests: `kid_ui.js` («board …»), `test_the_boards_three_values_over_the_door_itself`.
- **The cameras, the calendar, the bulletin and the meetings on a person's phone (Dec 31, he asked: «و الحجات المتاخره نزلها فالنسخه الجديده زي: الكاميرات، النتيجه، النشره، الاجتماعات», page 40)**: the four that
  said «قريب» in «أماكني» work now, each by his switch, shut till he opens it; shut = the house refuses it and the page has no way in. Cameras = the chip on her face, the home Wi-Fi alone; a switch only says
  «it is on this device», so HIS FACE stays the key (he answered Dec 31). Calendar (`kid-cal.js`) = a chip with today's number → the month, Saturday first, the Hijri day under each. Bulletin = only when asked («شغلي النشرة»), without his name, the
  house's part, the camera prints, 👍 👎 and share. Meetings = two fingers held, as the tablet, and the same
  meetings on every copy (one house); shut = the two fingers do nothing there and not a word of a meeting reaches it.
  Tests: `kid_ui.js` («four …»), `test_the_meetings_are_the_houses_on_every_copy`, `test_her_bulletin_has_nothing_of_his`.
- **A phone that refuses silent updates (175, Dec 31)**: Xiaomi's Android answers `INSTALL_FAILED_ABORTED: Permission denied` to an install with no question. After the first such answer `Updater.asks` is kept on that phone: Android asks, one tap, only while Farida is in front (`Updater.front` from onResume, once in 5 min); the downloaded file stays; a question nobody answered is asked again after 10 min. The tablet and the car are never in it. A phone still on 174 or older needs one update by hand. 176: Google's own scan refusing it (`VERIFICATION_FAILURE`) = the same: Android asks, the scan is never turned off or gone round; `src` in her line to the house says whether she may install and whether Android asks. He said Dec 31 «ممكن نبدأ نجرب في موبايل [بنته] بكابل؟ هو شاومي»: `house farida phone usb` (`farida_phone_usb.py`), only on that word: a Xiaomi with the one Farida on it, on the NAS's cable: the newest build, then her own helper AutoTap (her waiting update's install button only) is turned on; nothing of the phone is read, no port stays open, permissions stay as they are. Test: `test_farida_phone_usb.py`.
- **«الإفيهات والقفشات» is a switch per person (Dec 31, his words «زرار الإيفيهات والقفشات», page 52):** key `quip` in `farida_places.SW` (open by default, like `joke`); closed, `FaridaKid.shut("quip")` is true and she is told not to.
  Whoever makes her comebacks (rhyme-bait, film lines) asks `shut("quip")` before each; the insult answer («كده عيب») is not a quip. Tests: `kid_ui.js` «quip», `test_farida_kid.py`. Her instructions stay under 6000 letters (`build9_ui` I14).
- **Each app of a person's box is his switch (Dec 31, he said «افصصها عشان اقدر اتحكم انهي برنامج يظهر وانهي برنامج ما يظهرش»; page 46):** the switches are `app:<id>` (farida_apps.IDS) beside the old `apps`, which now means «any of them»; one he never touched goes as `apps` does. `FaridaKid.app(id)` decides on the phone (tile, voice, tool). The box itself was never seen on a person's phone: the app reads the list only where it may install, so the page asks for it there (`apps.js ask`); nothing is ever installed on a phone, one that isn't there says «مش متسطّب هنا»; her games keep the box when every app is off. Tests: `kid_ui.js` apps, `test_farida_kid.test_each_app_is_a_switch`.
- **A person's «الكاميرات» switch is one package (Dec 31, he said «فاوبشن الكاميرات كله باكج واحدة»):** open = the view (his face is the key) AND what the house's cameras catch comes up there by itself, on the home Wi-Fi; shut = neither (the page doesn't even ask, the house refuses). `farida_kidapp.NEED`, `_farida_events(tablet=False)`, seen.js `shutHere`; tests: test_farida_kid.py, kid_ui.js four.
- **A person's phone is that person's copy (Dec 31, he held a girl's linked phone and its card greeted him; page 43, `kid.js` `me()` / `call()`, `morning.js`, the house's `me` in her settings)**: the day's card, her prompt and her
  thinking use the name / pet name of the one the phone is linked to, whoever holds it, never his; until she is known: no name at all. Test: `kid_ui.js` (`ONLY=hers`), `test_farida_kid.py`.
- **أيقونات الركن على موبايل أي شخص (Jan 2، صورة موبايل منه):** «اول حاجه تحت التاريخ ومع الويذر، فوقيه الساعه، فوقيه خالص البرامج. وكبر الايقونات شويه». من تحت لفوق: التاريخ ومعاه الطقس، الساعة، النجوم، العد التنازلي، البرامج، الكاميرات (المقفول ما بيسيبش مكان). كل واحدة 44 بكسل على الأقل. الكود `FaridaKid.col` في `kid.js`؛ الطقس = `wx` في home.json (الدرجة وشكل السما بس، من غير مكان). الاختبار: «col» في `kid_ui.js`.
- **Every option of a person's Farida is a switch of his (Dec 31, his goal, CLAUDE.md rule 5; page 41)**: what ran on a person's phone with no switch has one now: `song` songs, `photo` photos, `apps` the apps (Plex …),
  `pray` prayer times, `sfx` sound effects, `dress` what she wears. Open by default (what the phones had); shut = her tools, her own doors and her chips for it. A new option ships with its key in `farida_places.SW`,
  its name in kid.js `MORE` and its row in his app («أماكني», the mobile thread). Tests: `kid_ui.js` («six …»), `test_farida_kid.py`.
· FARIDA TALKS ON THE YOUNG ONES' OWN PHONES (Dec 29, his words to their thread: «هيبقى خاص بيها هي … تتكلم معاها بشخصية حد كبير، ونفس الشخصية اللي على التابلت … الداتا دي كلها بتصب في مكان واحد …
  مش هيبقى عليه العاب او نجوم»; his yes on the phone the same evening): `farida/pal/` (one part for every such app; its README says what a shell adds) and `home-agent/farida_pal.py`. Each phone reads and
  writes the memory of its own one alone; no camera, no order to the house, no news, no internet info; the mic by a tap; she never hides that what they talk about is kept in the family's memory.
  Test: `farida/pal/tests/pal_ui.js`, `test_farida_pal.py`.

## العد التنازلي (2 يناير 2027)
- **«العد التنازلي» لأي حد، بمفتاح `count` (2 يناير، بعت صورة مكعب تايمر وقال «ضيفلي ميزه جديده count down فالمميزات عشان لو حد عايز يستعملها … استعمل نفس ال theme دي انالوج و ديجيتال مع بعض مع التنبيهات الصوتيه بصوت فريده»)**:
  `farida/app/src/main/assets/countdown.js`: مكعب أسود، 60 شرطة برتقالي بتفضى من 12 بالعكس، وأرقام بيضا `MM SS` من غير نقطتين. بيتفتح من أيقونة على وشها (بتعرض الباقي وهو شغال) أو بالكلام («عدّي عشر دقايق»، أداة `countdown`). لحد 99 دقيقة. مش في العربية.
  المفتاح مفتوح لوحده زي `joke`؛ مقفول = لا أيقونة ولا أداة ولا شاشة، وهي عارفة إنه مقفول.
  - التنبيهات: بدأ (لو بالإيد)، النص (من دقيقتين)، فاضل خمسة (من عشرة)، فاضل دقيقة، عشر ثواني، الخمسة الأخيرة رقم رقم، خلص. في نص كلامها مع حد: المهم بس. بالليل وفوق النشرة: «خلص» بس. الصمت و«ما تعمليش صوت» والاجتماع والشاشة المقفولة أقوى منه؛ والرنة بتستنى لحد ما الشاشة تفتح (لحد عشر دقايق).
  - مراجعة Fable قبل الرفع: التنبيه عمره ما يفتح كلام مع جوجل (`sayReady` بـ `solo`)، و«تمام» أو «وقّف» بتلغي الجملة اللي في الطريق.
  - صوتها: سبع جمل بتتسجل مرة واحدة في البيت (`farida_say.COUNT`، في `/data/farida_say/p`)، بتتبعت من مسار النجوم `/farida/board/<key>.ogg` عشان التطبيقات اللي متسطبة بتعدّيه، وبيمشي عليها مفتاح `count` مش `board`. الجهاز بيحتفظ بيها وتشتغل من غير نت. لسه ما جهزتش = صوت الجهاز للدقيقة الأخيرة والنهاية بس.
  - حدوده: شغل الصفحة. لو التطبيق مقفول أو ورا برنامج تاني مفيش صوت؛ أول ما يرجع (لحد عشر دقايق) يقول إنه خلص. منبه أندرويد حقيقي محتاج نيتف.
  - الاختبارات: `farida/tests/countdown_ui.js`، `test_farida_say.py`، `test_farida_kid.py`.
