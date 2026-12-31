# «أماكني»

## من «The «الكاميرات» tab and Claude TV's clips» في الدفتر القديم
- «بابا وصل» on the TV (he asked Dec 26 through the car thread: «لما اوصل لاي مكان يتفتح خريطه علي ال TV … Pin بصورتي و
  فريده تتكلم»; the look of farida-car/arrive-mock.png): Claude TV 23 `ArriveActivity`, started by
  `tv arrive LAT LON SAY_BASE64 [TILES {z}/{x}/{y}] [PIC_URL] [AUDIO_URL]`: only while the TV is on (never wakes it),
  20 s, then finishes and the TV is back on what it showed; any key ends it at once. The light map is the NAS's own
  OSM tiles (none yet: the ground alone), his photo in a red pin, a white card with Farida's eyes and the sentence.
  The NAS side that calls it on a new arrival is the car thread's (`tv_note` / `farida_car.arrive()`). Claude TV 24:
  a tiles value ending in map.json is the house's own vector map (the tablet's arrive.js draw / words ported), with
  «© OpenStreetMap» on it.
- (اتغيّر: التلفزيون المقفول بيصحى للخريطة، شوف «A TV THAT IS OFF IS WOKEN FOR THE MAP» في الملف ده.)

## من ««فريدة» on the tablet» في الدفتر القديم

### BUILD 147
BUILD 147, HIS PLACES (Dec 28). He said of the tablet he carries «لما اكون بره ويديتكت اللوكيشنز من اللوكيشن المعروفة بتاعته، يعمل نفس التصرف ان يبعت على السكرين بتاعة البيت … بابا في الشغل، بابا بيشتري الطلبات»,
  «لما امشي من الشغل يقول لهم بابا مشي من الشغل»، «بصوت فريدة على التلفزيون»، «وعايز السيتنج بتاع الاماكن ديت موجوده عندي على فريده موبايل»: arriving AND leaving, from the tablet and the car alike (`HisPlaces.java`;
  the second of the two within half an hour says nothing). Only HIS places; the word sent is the place's id, never where he is; the map shows the place's own point. Two minutes inside = there, a minute outside = left;
  on the house's Wi-Fi no satellite is asked. She gives herself the location leave (device owner). The house: `farida_places.py` (one list, `farida_car.PLACES`, 600), each place's two lines recorded once in her
  voice (`farida_say.phrase`) and played by the TV with the map (`/arrive/<key>/say.ogg`); a TV that is off is never woken. His phone: op `farida_places` ({} | {set: {id?, name?, link | la+lo, on?}} | {del: id}; home
  Wi-Fi / Tailscale only; no point in the answer). `house farida arrive test <place> [go]`, `arrive shot`. Tests: `test_farida_car.py`, `places_test.js`.
  CAMERAS AWAY FROM HOME (he said «مفيش صور بتاعه الكاميرات بتظهر، وكمان مفيش زرار الاكس»): one picture at a time for each camera, fetched once (it was twice, every 4 s, whether the last had come or not); what is
  missing says why; a touch makes one big; the close button is big, on top. Why it was black: the house never made a picture (ffmpeg refuses a file
  named .tmp, and the last second of a piece has no keyframe) while the tests handed a made-up one over: `farida_still` + `FaridaStillReal`, a test with a real ffmpeg. `house farida stills` = does the house have the pictures. Test: `camkey_ui.js` C.
- (اتغيّر: المغادرة بقت دقيقتين كمان، شوف «TWO MINUTES, not four» تحت.)
- (اتغيّر: التلفزيون المقفول بيصحى للخريطة، شوف «A TV THAT IS OFF IS WOKEN FOR THE MAP» في الملف ده.)

## من «فريدة in the car» في الدفتر القديم
- His places, shared by all her apps (he said Dec 26: «تستخدمها مع كل ال apps و تبقي معلومات مشتركه فالعقل الرئيسي»: one copy, read with `farida_car.places()`) (build 136; he sent three links Dec 26: «هنا البيت»، «هنا الشغل»، «المكان اللي بشتري منه طلبات البيت»): kept on the NAS only (`/data/farida_places.json`, 600, `house farida place home|work|shop <lat>,<lon>|off`;
  the answer never says the point), carried only in the car's own `conf.json`, handed to the box (`FaridaCarPlaces` → `CarPlace.his`) and never kept in the page or given to her model. The newest word wins: a link, or «هنا البيت» said in the car.
  The phone (APK 47, UI 338): «فريدة تعرف إنت فين» in «الصلاحيات»; on the home Wi-Fi the word is home, else the phone's own fix goes as
  `farida_where` (home Wi-Fi / Tailscale only; the outside door and ntfy refused; no per-command diag) and `phone_where` answers ONLY
  the word (home 200 m, work 300 m, shop 120 m, + the fix's accuracy up to 150; vaguer than 800 m = no word). The phone keeps the word
  and its time in RAM (20 min), nothing of the place; the call's prompt gets `FV.placeNote(word)` only. Tests: `where_ui.js`,
  `PhoneWhereIsAWord`.
  The map from the phone's call (UI 339, he said Dec 26 «وصّل فريدة الموبايل بالأماكن كمان»): the dial call's tool `go_place`
  (home / work / shop: «أنا مروّح»، «رايح الشغل»، «رايح أجيب طلبات البيت») asks the house `farida_place_go` (home Wi-Fi / Tailscale
  only; the outside door, ntfy and the tablet refused; no diag), gets that one place in the answer, opens Google Maps driving there
  and forgets it; the model and the call's log get only the word (`FV.goResult`, `sentCmds` «map to home»). Tests: `where_ui.js`, `PhonePlaceGo`.
- HE IS TOLD OF BEFORE HE IS THERE (Dec 28, build 151 + the house; he said «المفروض قبل ما اوصل للمكان بمثلا 5 كيلو يأناونس إن أنا مثلا داخل على المكان أو خارج منه … كده الأناونسمنت بيطلع بعد ما بكون وصلت»):
· «بابا داخل على البيت» about 5 km before one of his places, once, when what he drives brings him straight nearer to it (`farida_places.coming`; the tablet's and the car's `HisPlaces.near` is the same); a place
  nearer than that to where he came from: when 60 % of the way to it is left. Then nothing at the door («بابا وصل …» is said only when nothing was said before, or when he wrote his own words for arriving).
  A shop on the road home isn't guessed: it is said when he stops there. «بابا خارج من الشغل»: one good fix 800 m away is enough (it was up to 7 minutes).
· His phone gives a fix each 2 minutes at most, so «5 km» is 5 to 3 on the road. `house farida arrive` says how long ago each phone spoke (never where).
· The map is ready before the TV is told («الخريطة تعمل لها بريبير الأول قبل ما تخش»), and wider: about 6 km across, it was 2.5 («الفيو أعلى من كده شوية»; `farida_map.FAR`, thin streets by `wide`); a Claude TV before 32 gets 4 km.
· HIS HOME IS ON THE MAP WITH THE PLACE (Dec 29, build 152 + Claude TV 33; he said «يظهر دايمًا location البيت فين بالنسبة للمكان بتاعه … الأولاد يبقوا عارفين بُعدي عن البيت … بحجم الشاشة الكبيرة … وينفع كمان يكتب ETA»):
  the picture is as near as the two let it (`farida_map.both`), the pin with a ring in the person's colour (him #5aa9ff, her #b48cff, as in «أماكني»), a green house with «البيت», a dotted line between them, and
  under the sentence «حوالي 13 كيلو من البيت، يعني تقريبًا 30 دقيقة بالعربية»: a guess from the distance and the hour, made at home, no service asked. Coming home = the pin is where he is now. Farther than about 80 km = the place alone and the words. The wide
  picture has its own small map (`house farida map get` once, 6 MB).
· MORE OF THE HOUSE IN «أماكني» (Dec 29; he said «ضيفلي شخصين كمان للاماكن», both with an Android phone): up to four people he adds from HIS app by a name he types (kept at home only, `farida_more.json`, mode 600; never in
  git or a log), each with his own switches for every place, said by name. Their phone is let in by a code from his page and reaches `/board/fix` ALONE: never the stars board or the house; the phone shows all the time that it sends.
  Tests: `test_farida_more.py`.
· HIS PICTURES OF THE PEOPLE AND THE PLACES ON THE SCREENS (Dec 29, build 154; he said «الصور اللي برفعها للشخصيات والاماكن مش بتظهر عالشاشه»: they stayed on his phone alone): his app sends each one home (op
  `farida_places` `pic`, the answer's `farida_pl_pics` says which are here, so old ones go by themselves), kept mode 600, at home only; the arrival card on the TV and the tablet draws whose it is in the pin, the place's logo on
  the card and the home's on its mark. A person or place he deletes takes its picture along. Tests: `test_farida_more.py`, `arrive_ui.js`.
· WHAT WAS ON GOES ON AFTER THE CARD (Dec 29, build 155; he said «لما بيتم التبليغ عن مكان علي الشاشه لو في حاجه شغاله مش بترجع تشتغل تاني»): the arrival card on the TV notes what plays, pauses it, and
  plays it again when the card is over (checked, up to three times); what he had paused himself stays paused, and nothing is touched when he opened something else. The card never covers a camera clip, the live cameras or
  the stars board: it waits, 3 minutes at most; a clip that comes over the card takes the film over and resumes it itself. On the tablet the page that was on comes back, and the cameras, the bulletin and the morning's
  brief aren't cut. Tests: `test_what_was_on_goes_on`, `arrive_ui.js`.
· THE REAL WAY, NOT A STRAIGHT LINE (Dec 29, build 155; he said «متعملش خط مستقيم بين 2 locations عالخريطه لكن ارسم path حقيقي بالوقت الحقيقي»): `farida_route.py` finds the quickest way on the streets of the house's own
  map (their kinds and one-way directions), in a process of its own; nobody outside is asked. It is on the TV, the tablet (`carmap.json` / `map.json` `way`) and his «أماكني» (`farida_where` people's `way`); km and minutes are the
  way's own, times the hour's crowd and what his real trips took (`farida_trips.json`, two numbers). It is not live traffic and never says so. A far place (Alexandria, the coast) has its way too: a wide band along the line, and far from both ends only the big roads; past 80 km the card shows the
  place alone and the words tell the road's km and time.
  THE CARD IS NEVER SILENT FOR SOMEBODY NEW (Dec 29, his try of one he had just added showed with no sound): everybody's lines are made ahead in her voice, whether their phone has spoken yet
  or not, and a line that is missing is made while the map is drawn (12 s at most); a card that still goes silent says so in the diag.
· A TV THAT IS OFF IS WOKEN FOR THE MAP (Dec 29; he said «المفروض تشغل التلفزيون لو مطفي», and asked for which: «في التجربة والحقيقي»): الوصول / المشي / قبلها بـ 5 كيلو / «جرّب»: the TV
  wakes, shows the card, and goes back to sleep after it; left on when somebody opened something or watches meanwhile; a clip, the cameras or the stars board on it are waited for; the
  photo screensaver = the TV is on, and stays. In «متزعجنيش» (his switch) a real one leaves it off, his try doesn't. `_tv_arrive_wake`, `_tv_arrive_back`. Test: `test_farida_car.py`.
· HIS TRY SAYS THE TRUTH (Dec 29, build 153; he said «تجربه الاماكن مش شغاله»: the tablet had shown it, the TV was off, and nothing told him which): the tablet tells the house that the
  map is on its screen or why not (`carplace.json?on=<id>&no=<why>`), and «جرّب» answers with that, waited for 12 s; no word from it = «مش مؤكد». Tests: `arrive_ui.js`, `test_farida_car.py`.
· WHERE THE TWO OF THEM ARE (Dec 29; he said «في التاب بتاع اماكني … شاشة بتوضح الخريطة والشخصيتين موجودين فين على الخريطة بالنسبة للبيت، وتجيب الكرنت لوكيشن
  بتاعهم واخر مرة جاب اللوكيشن من كام ساعة»): his app's «أماكني» asks `farida_places` `{where:{w,h}}` → `farida_where` {map, home, people} (`farida_places.where`, `farida_map.many`):
  dots on the house's own map, never a point. The house keeps ONE last place each, in RAM (600), two days at most; never a log, never ntfy, never the tablet. HERS only after a
  second yes on HER phone (`map: true` in her fix; her first yes was for the announcements), gone when she takes it back or his switch goes off. Test: `test_farida_where.py`.
· (Dec 31: «RAM … two days at most» اللي فوق قديمة: آخر مكان ما يختفيش أبداً، `rules.md`.)
· TWO MINUTES, not four (Dec 29: «وقت الوصول أو المغادرة بعد 4 دقايق كتير قوي، كفاية دقيقتين»): `farida_places.HOLD` / `HOLD_OUT` 120 s for both of them, by a timer (a minute more only when the phone had been silent for over a minute and a half: its next word may cancel it).
· On the home Wi-Fi he is at home whatever the phone's GPS says (Dec 29: he tried a made-up place from home and nothing was said). To try one: «جرّب» in «أماكني» (op `farida_place_test` {place, kind, who}): the real card and voice, on her tablet and on a TV that is on; nothing of where he is changes.
· HIS WIFE'S PHONE THE SAME (he said «نفس الابديت دوت … على الابلكيشن اللي على موبايل» hers «… لو دخلت مكان من الاماكن المتسجله او خرجت منه يعمل نفس الاناونسمنت بس لهبه»): the same places, «ماما داخلة على …» /
  «ماما خارجة من …», `farida_fix(obj, lan, "her")`; never his picture on her card. He controls all of it from his own app (he said «موبايلها مش بيتحكم فاي حاجه بخصوص الـ location … التحكم الكامل من farida mobile app»): «أماكني» op farida_places, `her_arrive_on` / `her_leave_on` / `her_*_text` per place, `{her: {on}}` for her phone as a whole (`farida_fix_her`). No setting on her phone; she agrees once on it and gives Android's permission herself, and it shows there while it runs. Tests: `test_farida_car.py`, `test_farida_map.py`, `places_test.js`.
- He arrives, the house shows it (he said Dec 26 «لما اوصل لاي مكان يتفتح خريطه علي ال TV و ال Tablet فيها Pin بصورتي و فريده تتكلم تقولهم … بابا فالبيت … بابا فالشغل … بابا بيشتري الطلبات»; the look he chose: Google Maps' light default view, HIS PHOTO in the pin, a white card «بابا وصل البيت» with her eyes): the box sees a drive of 1 km+ then 2 min standing (`CarArrive.java`), home / work («هنا البيت» / «هنا الشغل», kept on the box) or the place's name; the NAS keeps his last arrival in RAM only (6 h, `farida_car.arrive`, GET `/farida/carplace.json` for the paired tablet), her tablet says the line; the map on the tablet (act «map») and the TV are their threads'. The map is drawn at home from OpenStreetMap in Google's colours (no Google service, no paid API); his photo lives on the NAS only, never git. Test: `test_farida_car.py` (arrivals).
  Built in 139, on his own yes in the tablet's thread («شغّل خريطة الوصول»): the tablet's screen is `arrive.js` (act `map`; 20 s, then her face; the light day map drawn from lines, his
  picture in the pin, the white card with her eyes; she says the line; silent = the picture only; never asleep, in a meeting, or where the tablet is away with him). His three places come
  from the house's one copy (`CarPlace.at`), the shop says «بابا بيشتري الطلبات». The map is the house's own (`farida_map.py`: all of Egypt from OpenStreetMap, once, ≈ 90 MB in /data,
  `house farida map get` / `map`), so no map service learns where he is (only a place that isn't his gets its name from the box's own Geocoder). His picture: `house farida pin`, kept in
  /data (600), never in git or a log. The place itself stays in RAM 6 h. The TV (Dec 27): `farida_tv_arrive` calls `tv arrive` with /arrive/<a key for this arrival, 5 min>/map.json + pin.jpg (home Wi-Fi door only);
  the map's lines need Claude TV 24, before it the pin and the card alone. Tests: `arrive_ui.js`, `test_farida_map.py`, `test_farida_car.py`.
  uninstall loses it. The QR shows only where `tsOk` was never set, so a QR on a box he had signed in on = the app's data is new (the tablet's Farida was on it before «فريدة كار»): one more sign-in.
- Dec 28 «أماكني» on his phone (he said «عايز السيتنج بتاع الاماكن ديت موجوده عندي على فريده موبايل»): her settings card
  has the page (`placesOpen`, op `farida_places` of the tablet thread's `farida_places.py`): the list with her two lines, an on / off
  switch each (off with no point), add by a Google Maps link or «أنا هنا دلوقتي» (the phone's fix, < 150 m, < 10 min, goes straight
  to the house and is kept nowhere on the page), set the point of home / work / shop, rename and delete (asks first) only his own.
  Test: `web/tests/places_ui.js` (also checks no point stays on the page). The phone telling the house it arrived: later.
- Same day, later (he said «كل مكان يبقى عنده 3 اختيارات، اختيار وصول … واختيار أبلّغ عند المغادرة … واختيار أحط فيه اللينك … وكل
  option فيهم ليه رسالة … automatic … أو custom … اكتر حاجة صادقة في المكان هو الموبايل بتاعي، لو مش available يبقى بقية الحاجات»):
  each place: «أبلّغ لما أوصل» / «أبلّغ لما أمشي», each a switch + its own words (empty = automatic, shown as the placeholder), and
  its own link / «أنا هنا دلوقتي». APK 49 `PlaceWatch`: the phone sends `farida_fix` {src phone, la, lo, acc, age} by itself
  (moved 100 m / 2 min, or every 15 min; retries 30 s→8 min), to the house's Wi-Fi only while the house answers there, else
  Tailscale; never ntfy, kept nowhere. Needs «Allow all the time» (the page's «اسمح»); (Dec 29: the off switch REMOVED, his rule 7, his own example «a button to stop sharing the GPS»). The house
  (tablet thread) judges: the phone first, else the tablet, else Farida Car; one arrive / leave for all. Test `places_ui.js`.
- Dec 28 night «أماكني» for his wife too (he said «التحكم الكامل من farida mobile app»; her phone controls nothing of it): a
  switch «مكان موبايل هبة» with when her phone last spoke to the house, and per place her own arrive / leave switches and
  words beside his (`farida_her`, `her_arrive_on` … of the house); an older house without `farida_her` shows nothing.
  APK 51: the page says what HIS phone itself did (last location sent to the house, failures and why; no place shown),
  `getState.placeWatch`, and `farida_fix` carries `vc` / `inst` so the house knows which build runs. Test `places_ui.js`.
- APK 52 (Dec 28 night, the tablet thread: «بابا داخل على …» needs a fix every 2 minutes while he drives; APK 54, Dec 29: every 55 s moving, a fix asked each 30 s, since the house says «وصل» after 2 minutes): ListenService also
  takes the `location` FGS type (FOREGROUND_SERVICE_LOCATION) only with his switch and «Allow all the time» (`withPlace`,
  re-checked on the main thread when he allows it / opens the app); any refusal leaves it specialUse, so the calls never hang
  on it. With it PlaceWatch asks a fix a minute (balanced). Fable read it: nothing breaks the calls; its note that the
  throttling may be Doze / quality, not the type, is measured by `placeWatch.got` / `fg` on the «أماكني» line.
- Dec 28 «أماكني»: each person has his own colour (he said «خلي كل شخص فالاماكن ليه لون مختلف»): him blue #5aa9ff, Heba violet
  #b48cff (`.fplwho`, never red / green); a new person gets a new hue the same way.
- Dec 28 «أماكني» (he said «كل شخص ف اماكني ممكن ارفعله صوره و كمان ممكن اعدل اسم اللوكيشن»): a round photo for each person
  (a tap picks it from the gallery, a long press takes it away), kept ON THIS PHONE ONLY (`cc_pplpic`, 192 px), never sent to the
  house, git or the internet; APK 53 opens the gallery for the page (`onShowFileChooser`). Every place can be renamed, home /
  work / shop too (only his own added ones can be deleted). Test `places_ui.js`.
- (اتغيّر: الصور بقت بتروح البيت وتظهر على الشاشات (Dec 29)، شوف «HIS PICTURES OF THE PEOPLE AND THE PLACES».)
- Dec 29 «جرّب» in «أماكني» (his fake GPS from home could not show the news: the house trusts its own Wi-Fi): under each person,
  «داخل عليه / وصل / مشي» sends `farida_place_test {place, kind, who}` (the tablet thread's op): the same news on the TV and the
  tablet without moving; the house's answer shown as it is; one try each 75 s (the house's limit). Test `places_ui.js`.
- Dec 29 WHERE HE AND HEBA ARE, ON A MAP (he said «في التاب بتاع اماكني عايز يبقى فيه شاشة بتوضح الخريطة والشخصيتين بابا وهبة
  موجودين فين على الخريطة بالنسبة للبيت، وتجيب الكرنت لوكيشن بتاعهم واخر مرة جاب اللوكيشن من كام ساعة»): at the top of «أماكني» a map
  card (`#fplmap`, `PlaceMap`): the house's own map (its tiles, drawn like the tablet's arrival map), the home, «بابا» blue and «هبة»
  violet with their photos (`cc_pplpic`), a dotted line to the home from whoever is away; under it a line each: where (في البيت / في
  <place> / how far and how long by car) and «آخر مكان من … · من الموبايل/التابلت/العربية» (amber and grey pin after 3 h). A tap opens it
  full screen; ↻ and every minute while open. The house answers `farida_places {where: {w, h}}` with `farida_where {map, home, people}`
  in the PICTURE'S DOTS ONLY: no lat/lon ever reaches the phone (the house side is the tablet thread's: farida_places / farida_map).
  An older house sends nothing and the card stays hidden. Test: `places_ui.js`.
  His phone's own sender (PlaceWatch) has never reached the house («house answered 0 (Wi-Fi)», a connection error it doesn't name):
  until the next APK says why, the page sends the phone's fix itself (`FaridaTab.fixWord`, the way all its commands reach the house)
  when the app opens or comes back, every 2 min while «أماكني» is open, only with «allowed all the time» and his switch on; nothing kept.
  Dec 29 later (he said «مش لاقي مكان أغيّر منه صورة كل شخص على الخريطة … زرار جرّب … مش ظاهرة … مش شايف الخريطة» and «كل مكان …
  لوجو … بالضغط على الايكون»): the map card ALWAYS shows (an older house: «الخريطة هتظهر هنا أول ما البيت ياخد التحديث بتاعها»);
  each person's row has the photo (tap = upload, long press = off) and «غيّر الصورة»; EACH PLACE'S ICON is its logo (tap = upload,
  `cc_pplpic` "pl:<id>", on the phone only): the home's logo is the home pin on the map, a place's logo stands by whoever is in it.
  ONE «جرّب» card right under the map (place, who, «داخل عليه / وصل / مشي»); a place without a saved point says how to give it one.
  Dec 29 evening (he said «ضيفلي شخصين كمان للاماكن», the house's side by the tablet thread): «ناس تانية من البيت» card, up to four
  (k1..k4): a name (kept on the house only, never git / tests / logs), girl / boy, on / off, «كود الربط» (6 digits, 10 min, typed in
  their phone's app on the home Wi-Fi); on each place their two switches + words like Heba's (`k1_arrive_on` …); on the map their
  colours k1 #ff8fd0 · k2 #4fd6d2 · k3 #ffd166 · k4 #c7d2e8 and photo (on this phone only); «جرّب» takes them too.
  Dec 29 ~19:50 (he said «الصور اللي برفعها للشخصيات والأماكن مش بتظهر على الشاشة»): every photo / logo now ALSO goes to the house
  for the TV and the tablet (`{pic:{k, jpg}}`, through the home door / Tailscale only, never ntfy; 360×360 JPEG): what the house
  lacks (`farida_pl_pics`) goes one by one when «أماكني» opens, a change or removal at once («ظهرت على الشاشات» only on the house's
  result), a failed one waits in `cc_pplpic_dirty`; an older house gets nothing.
