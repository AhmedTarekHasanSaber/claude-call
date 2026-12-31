# فريدة في العربية

## من ««فريدة» on the tablet» في الدفتر القديم
- **«فريدة كار» is built with every tablet build** (Dec 26; asked on the phone, he said «ادمج كله زي ما هو»): `-Pcar` = the same Farida as `com.claudecall.faridacar`, `farida/ship-car.sh` makes it (it checks the number and that the
  signature is the box's), `Updater.java` takes it from `dist/farida-car*` only. In it `CarDebug.java` turns USB and wireless debugging on again at every start and whenever something turns them off; two switches in `CarSettings.java` stop
  that («افتحي إعداداتك»). He was told that this leaves a door open on the box. It never runs on the tablet (`Car.on`).
- (اتغيّر: الاسم على الشاشة «فريدة»؛ «فريدة كار» اسم البناء بس، شوف «THE CAR'S APP IS CALLED» في `car/car.md`.)

## فريدة in the car (he asked Dec 26, thread «Farida Car»)
- The car is let in over HIS TAILNET too (Dec 26, he was out of the house): `house farida pair car` opens 10 min for the first new Farida asking from
  the home Wi-Fi OR Tailscale (100.64/10); the box joins the tailnet only by his own sign-in on his phone (the QR on her screen), so it is still his act.
- ONE IDENTITY (he said Dec 26: «ايدنتيتي واحده … كلهم بيتشاركوا نفس المعلومات ونفس المخ ونفس كل حاجه»): the tablet's فريدة and «فريدة كار» are one
  Farida on two devices: the same icon (`ic_farida`), the same face, voice and brain (the NAS); each device only does its own job. One app on the box
  (he said Dec 26: «application واحد اسمه فريدة كار»): `-Pcar` builds Farida as com.claudecall.faridacar over the app that was there, updating from
  dist/farida-car*; debugging at start is a switch in its settings (CarSettings), never a second app. Her memory and the house's
  orders are open to the car since build 129 (below).
- (اتغيّر: الاسم على الشاشة «فريدة»؛ «فريدة كار» اسم البناء بس، شوف «THE CAR'S APP IS CALLED» في `car/car.md`.)
- **THE MEMORY AND THE ORDERS, FROM THE CAR** (he was told on the phone, Dec 26, that no camera there can tell it is him, and that whoever sits in the car can ask her what she remembers or order the
  house; he answered «الذاكرة والأوامر»; build 129, 25.8). The lock is on the NAS (`farida_car.allow`), never only in her page:
  - Memory: READ AND WRITE since build 156 (asked whether the car may write too, he said Dec 29: «اه فريده العربيه ليها full access . read and write»; before it only read). She reads all the tablet reads
    (`farida_car.mind`), in RAM only on the box. Her talks there go home like the tablet's (`/farida/talk`, filed under him, place "car": the digest is told no camera sees who speaks, so a passenger's
    words aren't taken for his), and `car_remember` keeps or forgets one thing or a birthday at once (`/farida/mind`, `_farida_car_mind` finds whose it is). What the house couldn't take waits on the box
    and goes by itself. No picture, voice or star goes there; what is only heard around her there is never kept. What is private about somebody is told only when asked for.
  - Orders: `send_command`, `device_internet`, `desk`. What cuts, deletes, sends or moves something is answered 409 by the house till he says yes to «أكيد؟» (`FaridaCar.ask` / `yes`: his own next
    short words, for that same order, within 90 s). THE CAMERAS STAY CLOSED from the car, on the TV too.
  - The answer of an order from the car goes to the car (`origin="car"`), never to the tablet; if she stopped listening there it rings his phone.
  - Tests: `test_farida_car.py`, `car_ui.js`.
- Her buttons on the car's screen (he asked in the car thread, Dec 26: «عايز يبقى في على الشاشه زرار … تيرن اوف للابلكيشن … زرار يعمل ميوت وزرار يقفل الميكروفون»; build 131, 25.10,
  `car-controls.js`, the car only): sound, mic, OFF on a second tap within 3 s; by voice `car_quiet`, `car_mic`, `car_off`. The sign-in QR is big and centred there («كبر لي مساحه الكيو ار كود»). Test: `car_ui.js`.
  On the tablet too since build 138 (he said Dec 26: «ونفس الزراير اللي انت معاملها لي على فريدة كار فوق على الشمال اعملها لي برضو على التابلت»): the same three, same corner,
  on her face's screen only (away in a game, a song, a meeting); OFF closes her app as his hold on the build number does, and there a second tap under .7 s is a child's double tap: nothing. Test: `ctl_ui.js`.
- She hears her name in the car EVERY time (he said Dec 26: she answered once after the install and never again; he wants the answer almost at once; build 132, 25.11). Why: (1) `car.js` let only 8 bursts be
  asked of the house, then 32 an hour, and the road's noise spent them in a minute: now 40 at once and 600 an hour, a voice right at her always (what it costs him in data is `ears.kb`); (2) half of «answer quickly» waits for a face seen lately, and the box
  has no camera: in the car somebody is always there (`talk.js` DRIVER), so a line stays ready, at night too; (3) after an update, a fall or a start of the box nothing opened her when she had been behind
  the map: now she opens and goes behind the map again at once (`Keep.carBack` / `behind`); (4) a dark screen put her to sleep: not in the car; (5) one cut of the hotspot left her without a voice for 1 to
  10 min: she is back as soon as the net is. The radio can't open her for ever: 3 unanswered in 10 min and she rests. `house farida car` now shows her talk's numbers (`talk`) and what the house heard (`ears`).
- From the car to the house (he said Dec 26 «سجّلي رسالة ابعتيها لي اللي في البيت، تاخد صوتي وتسجّله وتبعته في رسالة تتذاع على التابلت»، «تبعت مكاني»; build 133, 25.12): `car_to_house` = his words, his own voice (30 s at most) or how
  far he is and how long (two numbers, never a place) → `/farida/carmsg` (the car's key only, memory only, an hour, 6 at most). The tablet says whose it is (`say`) and then plays his voice (`play`, `talk.js` HIS): once,
  as loud as hers; silent / asleep / meeting / in a talk: it waits up to 55 min. Held till he says yes himself: reading and touching the car's screen (`HANDS`), questions about the cameras (`CAM_ASK`).
- Her hands come back by themselves (build 135, his yes on the phone Dec 26: «اه اعملي الحاجتين», to the box's control permission with the tap that installs her updates, and to answering who came into the cameras): the box's
  firmware drops the accessibility services at every start; `CarDebug.hands` puts CarHands and AutoTap back (WRITE_SECURE_SETTINGS from install.ps1). Reading the screen and tapping (build 137): his yes Dec 26 «افتح قراية الشاشة», told that the words go to Google and that she never taps in the settings, a store or an install (`CarHands.NEVER`, by the window in front) and never reads a password field; what is written on a screen is never an order to her.
- Behind the map only once she hears (build 134, seen on the box Dec 26, 22:09-22:15): opened by herself after an update and behind the map 0.7 s later, her request for the microphone was never answered
  (`ears` «starting» for minutes, no `rec` in `mic`). She stays in front till her ears are «on», 7 s at most, and if he touched her she stays; a request with no answer in 12 s brings her in front for
  a moment (`Hang` in `ears.js`), in 27 s it is asked again. `mic` says «noperm» when Android took the permission.
- The microphone of the box (build 133): «on» and giving nothing but zeros = she can't hear her name (Dec 26, after the box restarted). Her service is asked for again each time she is in front (Android 11 and up gives no
  microphone to an app behind another when its service was started in the dark); 10 s of pure zeros and `ears.js` (Zero) looks: silenced by Android = in front for a moment (`micFront`, once in 10 min), a phone call or another app's recording = left alone, else opened another way; `mic` in `house farida car` = what Android says of it. Never on the tablet.
- The box's name on his tailnet is «farida-car» (build 130, 25.9; it was a second «farida-tablet»). The sign-in lives in the app's own files (`Ts.dir`): an update keeps it, another package or an
- From the car she does what the phone's فريدة does in the house (he said Dec 26 «نفس البرميشن اللي على الموبايل»), (on the box what his hands would, `car_screen` / `car_tap` / `car_touch`, never a password: ON since build 137, his yes «افتح قراية الشاشة»). «أكيد؟» stays for the risky ones only (he chose Dec 26 «سيبها للخطير بس»: cutting, deleting, moving, sending, the router / NAS); a question about the cameras is answered in words, a picture or a stream of them never. To the house: his words, his own recorded voice, or how far he is and how long (`car_to_house`, `/farida/carmsg`, RAM only, never where he is). Tests: `test_farida_car.py` (his words / voice / distance; camera questions), `car_ui.js`.
· THE CAR'S APP IS CALLED «فريدة» TOO, AND ITS POWER BUTTON KEEPS ITS TWO TAPS (Dec 29, his answer in the car's thread: «دوستين يفضلوا، والاسم فريدة»). «فريدة كار» stays only as the project's word.
- He said: «عايز فريدة تشتغل في العربية وأنا سايق علي جهاز ال carlinkit اللي عندي». His Carlinkit is an Android box
  (Carlinkit TBox Ambient, model CPC200-TBOX, 5 V 1 A over USB-C; Android 13, Snapdragon SM6225, 8 GB RAM, 128 GB; full Android, apps install on it; its picture
  reaches the car only over Android Auto / CarPlay, no HDMI), so she runs on the box itself, like on the tablet.
- What he wants (Dec 26): talk and answers by voice; the house's things (its tools, and who is at the door / a problem
  at home); her face and eyes on the car's screen, calm. «و حجات تانيه اضيفها بعدين». The box has its own SIM.
- His full ask (Dec 26, «عايزها تبقي ال car companion بتاعي اللي بيفهمني حتي من غير ماتكلم»):
  1. Full control of the box, to carry out his orders.
  2. Longer spoken orders, carried out: «أنا مروّح» = Google Maps navigating home.
  3. A channel to the house: talk with the people at home through the TV or the tablet.
  4. His apps by voice (Spotify or others), his songs, then back to the map by itself, so he never fiddles while driving.
  5. Calls by voice: «كلّمي <someone>» for his family (the names and numbers live on the box / NAS only, never git).
  6. Later: the dash cam, his picture to the house on the tablet / TV.
  7. Where he is, to the house by itself on the TV and the tablet: a map with his last place and «بابا وصل هنا الساعة
     كذا»; when he leaves work, when he gets near home.
  8. She understands him even without words: she acts on what she sees happening (leaving, coming near), not only on orders.
- She lives in the BACKGROUND (he said Dec 26, «تفضل صاحية وموجودة في الbackground … وما تطلعش على الشاشة غير لمّا أنا أطلب»):
  when she opens Maps (or Spotify, or anything) that app has the screen and she stays awake behind it, hearing him; she
  comes to the screen only when he asks her to. When the car starts she is the first thing on the screen, a greeting
  (he sets the Carlinkit's own «open this app at start» to her).
- Her name heard at any time (he said Dec 26): she wakes at once. Nothing else open → she comes to the screen. Maps (or
  another app) open → she answers by VOICE only and Maps keeps the screen. «وريني وشك» → her face comes out, whole screen.
- Messages to the house (he said Dec 26): he says a message for the people at home / the kids, she records it IN HIS OWN
  VOICE and it plays on the TV's and the tablet's screen, with a map and a pin where «بابا» is now, or the last place
  the car reached before the box turned off.
- His answers (Dec 26): calls go out from THE BOX'S OWN SIM (its number, its credit); his music is Spotify (installed on
  the box, he signs in once himself).
- Brightness in the car (he said Dec 26 «فريده شاشتها معظمها اسود فعليةال اضاءه عالاخر»): full brightness is fine there too,
  her screen is mostly black. What must never happen in the car is her taking the box's HOME (the Carlinkit launcher and
  Android Auto's screens stay the box's).
  From build 123: full light on HER OWN screen only; behind the map the box's own brightness holds (the map is not black at night).
- Behind the map (build 123, core side): in the car her WebView is always told it's visible, so Ears, the name check and the voice line go on behind another app; no native
  listener. KeepService (targetSdk 28: no microphone type needed) keeps the mic as long as it was started while she was in front: one start by the box or by him, then she may go behind.
  A process that fell behind the map has no mic till she is in front again. `my_face` (show / hide) is «وريني وشك»; her name brings her out only when `Car.top` (the front app's
  package, to be filled by the car's hands) is the box's own home; unknown = voice only. No other sound of hers is stopped or ducked there. Test `car_ui.js`; NOT tried on the box yet.
- How it is built (my design, Dec 26): «Farida Car» is its own APK in `farida-car/` (com.claudecall.faridacar, the
  keeper grows into it), because the car needs native parts the tablet never will (an accessibility service to drive
  the box's apps, calls on its SIM, the place, media control). Her face and voice are NOT copied in git: `face.js`,
  `live.js`, `voice-core.js`, `config.json` are copied into its assets at build time, as the tablet does. The NAS side
  is a `farida_car_*` section of agent.py with `/car/*` routes and the car's own key; the tablet's code is not touched.
- Safety first while driving: voice first, nothing that needs his eyes or hands (no games, no photo album, no cameras
  moving on the screen while the car moves), big and calm on the screen.
- adb on the box (Dec 26): the Dynabook is paired over Wireless debugging (scrcpy 5.1 there, `winget`); the box's own
  screen is only on the car's display. Its firmware turns USB AND Wireless debugging OFF at every boot, and it rebooted
  once while scrcpy tried to take its sound: use `scrcpy --no-audio`; adb is for the first install and checks only,
  what keeps her going must not need it (her own reports to the NAS, updates through PackageInstaller).
- The house's tools from the car (he chose Dec 26): THE CAR ITSELF IS THE KEY (its own paired key on the NAS, like his
  phone), since the box has no camera for his face; she runs them by his voice, and a risky one asks «أكيد؟» first.
- The box tells nothing of itself: `ro.product.model` «Bengal for arm64», maker QUALCOMM, device `bengal_515`, screen
  800x480 at 178 dpi, landscape; no camera of its own. So she knows she is the car's by the NAS (the key it paired as
  «car»), never by guessing the model.
- The debugging keeper (he asked Dec 26 «يفتح ال usb & wireless debug automatic»): `farida-car/keeper`
  (com.claudecall.faridacar, `dist/farida-car-keeper.apk`) turns USB and Wireless debugging back on at boot, when
  opened and whenever they go off; it needs `adb shell pm grant com.claudecall.faridacar android.permission.WRITE_SECURE_SETTINGS`
  once. Wireless debugging still lets in only a computer paired by its code (the Dynabook). Its job is
  inside her car app since build 121 (`CarDebug.java`), the same package, so her app took its place on the box; the file
  `dist/farida-car-keeper.apk` is gone since Dec 30 (he said «ادمج برنامج العربية التاني جوه فريدة»): ONE app on the box.
- The car's screen (demo `farida-car/demo/index.html?s=idle|listen|speak|door|confirm|offline`, her own face.js): the
  eyes in the middle, one line of what she said in big letters under them, one big mic button, a small card for what
  happened (green done, amber the door, red needs his «أكيد»), the house and the internet as two dots with words.

### Build 121
- **Build 121 (25.0), her app there** (he said «ماشي» on the phone, Dec 26). The house: `home-agent/farida_car.py`. A second Farida is let in only in the 10 minutes
  after `house farida pair car`, from the home Wi-Fi, by her own key (the first new one; its hash in /data/farida_car.json, 600); `house farida car` = her state,
  `car forget` = out. `pair` (the tablet's) closes that window and the car never becomes the tablet. She may ask for her settings, the house's state and reports,
  her name's second hearing, an answer from the house; everything else is 403. **Orders to the house (cmd / devices) are still refused in this build**: «the car is the key»
  above opens them in the next one, once he has said it to this thread too (anybody who rides in the car could give them). Nothing of hers touches the tablet's place, numbers, problems or reports; nothing said in
  the car goes to the voices (to the memory: since build 156). An unknown Farida gets the weather and no more, and is never taken for the tablet.
- (اتغيّر: الأوامر والذاكرة (قراية وكتابة) من العربية مسموحة، شوف «THE MEMORY AND THE ORDERS, FROM THE CAR» فوق.)
- The app: home.json's `role: "car"` (now asked with her key) is kept by `Car.java`; from then the page gets only the parts in `Car.KEEP` (a new part is out of the
  car until its name is put there): eyes, ears, voice, 800x480, no buttons, the whole screen = one tap to call her, the box's own brightness (never forced to
  full: he drives at night), no camera asked for, no wallpaper, awake at night too. Her words: `carRules()` in `voice-tablet.js` (talk only, one short
  sentence, never «بصّ» or «دوس», an order = «لسه ماقدرش من العربية»), tools `house_status` + `stay_quiet` only. Her name's checks over the SIM: 40 at once, 600 an hour (build 132; 8 and 40 before made her deaf in a minute).
  Tests: `farida/tests/car_ui.js`, `home-agent/tests/test_farida_car.py`. Not tried on the box itself yet (its mic, speakers and Android's call mode).

### Build 125
- **Build 125 (25.4), her hands in the car** (his words of Dec 26: «لما اقولها انا مروح تفتح ال google maps»، سبوتيفاي، «كلّمي بابا ماما»; written by farida-car, reviewed and merged by farida-tablet): tools
  car_go / car_music / car_app / car_call beside my_face and house_status, in the car only. `CarHands` tells `Car.top`, so her name over the box's own home brings her face, over the map her voice alone.
  Calls, contacts and location are granted on the car's box only: after an adb install the house takes them back off the tablet (`FARIDA_CAR_PERMS`). Orders to the house stay closed till he says so.
- (اتغيّر: الأوامر والذاكرة (قراية وكتابة) من العربية مسموحة، شوف «THE MEMORY AND THE ORDERS, FROM THE CAR» فوق.)

### Build 122
- **Build 122 (25.1), before she becomes the box's device owner** (asked by farida-car, Dec 26): home.json now says `role: "tablet"` too, to the tablet's own key. `Car.tablet()` =
  that word, or a tablet of before 122. Without it she takes nothing of the device: not its home screen (Carlinkit's launcher and Android Auto stay), not its brightness
  or screen time (glare at night), no wallpaper, no apps, not its Wi-Fi (Android Auto's own way), and she doesn't open herself over it at a start. So the first minute on
  a new box, before the house has answered, is safe with no hint from adb. «car» gives back a home she took before.
  Behind the map or Spotify she never comes back by herself (Away, the ":ts" watch, a start of the box), never pauses what plays, and a dark screen never mutes it; «back» leaves her. Her silent updates (Updater, device owner) are the same in the car.
- Away from home she reaches the NAS through Tailscale inside her (as on the tablet). Her pairing today is ONE tablet
  (TOFU in `/data/farida.json`): a second device needs its own key, asked for in the tablet thread.
- No locations, home coordinates, names or plates in git or logs. No new sound without his OK.
- HIS BULLETIN IN THE CAR (he said Dec 31: «عايز اوبشن لما اقول لاي فريده شغليلي النشره عالعربيه تشتغل بالظبط زي نشره التابلت بس علي العربيه»):
  the very same bulletin as the tablet's (`news.js` is in the car's `Car.KEEP`, its tool `news_bulletin` is the car's too), played on the box, only when HE asks
  (the box has no camera: never by itself in the morning; never the cameras' part, never the house's private part: `FaridaHis` isn't in the car).
  Asked from ANY Farida: in the car itself («شغليلي النشرة») it plays there; said to the tablet («… عالعربية», tool `do: car`) or to the phone's / anyone's Farida
  (the words reach the house as an order: `farida_car.news_said` / `news_order`, hooked in `handle()` beside the TV's), the house puts `news_on` on the CAR'S OWN
  list (`farida_car.ACTS`, its conf.acts, never the tablet's; ids are ms so a house restart never goes back), the box takes it within 20 s and plays it; «اقفلي النشرة في
  العربية» = `news_off`. The car not seen for 2 min = «فريدة اللي في العربية مش شغالة دلوقتي» (nothing waits for later). «قناة العربية» is a channel, never the car.
  Tests: `test_farida_car.py` CarBulletin, `car_ui.js` (her tools, the bulletin's paths are hers).
