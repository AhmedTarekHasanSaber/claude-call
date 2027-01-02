# لوحة النجوم

## من «Internet lines and plans» في الدفتر القديم
- The stars board from his phone (Dec 24, 21:31 «عايز اعرف امسح نجوم او اكس بعينها … اضيف نجوم او اكسات من فريده موبايل»):
  in a call, the tool `stars_board` (add / remove / count, `FV.boardPlan` / `boardResult`): «اتضافت» only after the NAS
  answered, counts from the board itself, «عشان إيه؟» once (same kind, a minute), remove the last / of a kind / by its
  reason (a tie = ask which); a call that used it sends no words to -log (name and reasons stay home). The board page: a
  clear «امسح» on each, «رجّعها» after a delete, the count under «لوحة النجوم» follows any change (`FaridaTab.boardSeen`).
  Tests `board_voice_ui.js`, `board_ui.js`.

## من ««فريدة» on the tablet» في الدفتر القديم

### 24.80
24.80 (build 102, Dec 25, thread «Farida Naughty Board»): A NEW STAR / X BREAKS THROUGH ANYTHING, AT ONCE (15:10, he said again «لما بابا او ماما
  يدوها نجم … في ساعتها على طول اللوحه تتفتح ويعمل صوت التشجيع ويتقال لها سبب النجم او الاكس ايه، وترجع تاني للحاجه اللي هي عايزاها … لو اي حاجه شغاله على التابلت
  المفروض تقف»). Build 101 still waited while she was asleep (drawn sleep), under a film, a song, a game, the cameras, at night, and she asked only
  every 20 s. Now she asks every 4 s at home (`?sig=`: the house answers «same» in a few bytes; 20 s away; also by Away.java's tick under a film);
  a new one waits ONLY for the screen he turned off with its button and a meeting; otherwise her eyes open (silent too), a film is stopped her home
  button's way and its app opened again after (paused), a song stops, a game / a drawing / the cameras are covered and come back; at night (23-6)
  drawn and written, no sound. Heartbeat `brd` + shown . waiting . what it came over (app / cams / asleep / face …). Test `board_ui.js`.
· (اتغيّر: بالليل بقى بصوت، شوف «AT NIGHT ON THE TABLET TOO» تحت.)

### 24.76
24.76 (versionCode 99, Dec 24): THE NAUGHTY BOARD HAS ITS ICON. He said (21:05): «اعمل ايكون لل naughty board علي ياسمين بره» (= على اليمين بره); five minutes before he had asked her where it was. Until then it was two swipes away, behind the weather.
  · On her face's screen, right side, the uppermost of the small icons (clock, weather, apps, board): a gold star and an X like the board's own, the size of the others; it comes down a place for each one under it that isn't there. One touch = her eyes bring the board, not a word is said; her small eyes, or 90 s
    without a touch, bring her face back. Nothing of the board here yet (she has just started, the house is out of reach) = she says so on the screen and stays. Not shown at his work (it carries a child's name and the reasons). It opens the board and no more: stars and X's are given from his phone only.
  · TWO QUICK TOUCHES ON A SMALL ICON bring its screen once and are never her silence: until now the second one sent it back and fetched it again, and the two of them were the double tap that silences her (all four icons: `data-nodbl`, `FaridaUI.chip`).
  · HOW IT IS USED, SAID AS IT IS (20:59: «ازاي أزود نجوم أو إكسات؟», and she made up «بتدوس عليها في المكان اللي أنت عايزه»): `how.js` has the true sentence for how one is given / taken back / earned, how the board is opened, when it empties, and for an order to her («زودي نجمة»: she can't from here), said word for word,
    a child gets the child's one (dad gives them from his phone; do something nice). «عندي كام نجمة؟»: she counts them on the board itself (counts only, never a name or a reason; not away from home). In a drawing or a game the same words are theirs. Mark in a talk's line: `how-<how|del|get|order|open|week|count>`.
  `app.js` (`boardHere`, `FaridaUI.chip`), `style.css` `#faceBoard`, `how.js` (`FaridaHow`); tests `boardicon_ui.js`, `how_test.js`, `engine_test.js` «build 99».

### 24.73
24.73 (versionCode 96, Dec 24): THE STARS BOARD REACHES HER SCREEN. Build 95 asked the house for `farida/board.json` without her key (`MainActivity.MINE` lacked it), so it was refused («farida: refused /farida/board») and the board on
  the tablet stayed empty whatever he gave from his phone. The path is in the list now. `farida/tests/paths_test.js` had said it («goes without her key: the house refuses it»): a build ships only when every `*_test.js` passes, whoever makes it.

## فريدة's stars board (he asked Dec 24, thread «Farida Naughty Board»)
He said (by voice): «عايزك تعملي لي board على التابلت بتاع فريدة … لوحة كمان، تبقى بعد اللوحتين اللي موجودين بتوع الطقس والساعة … لما بتعمل حاجة صح
بادّيها نجمة، لما بتعمل حاجة غلط بادّيها X، ولما تدوس على كل نجمة أو X أنتِ تنطقي لها السبب … التحكم كله من الموبايل من عندي»; then «كل ما تاخد نجمة تعملي صوت
… تشجيع … كل ما تاخد اكس … زي كلمة يي كده»; «تقولي لها مثلا عملتي الموقف هنا حلو او موقف هنا وحش عشان تفكريها بس»; «ريست اسبوعي كل يوم سبت الساعة 12
بالليل»; «تأثير بيوضح التوتال اماونت: لو رايحة في اتجاه النجوم فرحة … ناحية الاكس زعل»; «كل ما التابلت يعمل detect لوشها يطلّع لها البورد ديّة، ويقول لها
الحصيلة … ويدّيها نصيحة … ويرجع تاني للشاشة بتاعة الوشوش».
- (اتغيّر: التصفير بقى السبت 8 بالليل، مش 12، شوف «empties by itself SATURDAY» تحت.)
- The board lives on the NAS (`home-agent/farida_board.py`, `/data/farida_board.json`, mode 600, written only on a change or a new week).
  The tablet only READS it (`GET /farida/board.json`, `_farida_gate`: home Wi-Fi + Tailscale); nothing on the tablet changes it: no
  button, no voice tool; the `farida_board*` devices ops refuse `_farida` (her own house tools) and anything not home Wi-Fi / Tailscale
  (the name and the reasons never go through ntfy). Test: `home-agent/tests/test_farida_board.py`.
- (اتغيّر: هبة بتغيّرها زيه (`family/heba.md`)، ولكل شخص مفتاح 0/1/2 (`family/one-app.md`).)
- The tablet (`farida/app/src/main/assets/board.js`, plug screen «board»): its icon on the right of her face's screen (build 99, 24.76) or a swipe left on the weather = the board, a swipe right = the
  weather back (app.js keeps clock ↔ weather). Stars (gold) and X (coral), the week's counts; the week's feeling: more stars = a smiling sun,
  warm light, falling star sparkles; more X = a grey cloud with rain, cold light; even = a sun half behind a cloud.
  A tap on a star / an X: the reason shows big and she says it in her voice, kindly, to remind her («… النجمة دي عشان … برافو» / «… الـ X
  دي عشان … المرة الجاية هتعملي أحسن»): Talk (her Gemini voice) when it can, else the tablet's own voice; silent mode = written only.
  A new one from his phone (Dec 25, he said «لما [بنته] تستقبل نجمة او اكس تفتح مباشره اللوحه علي التابلت و تعمل الصوت المناسب و تقول سبب النجمه او الاكس
  و تقفل تاني و تكمل اللي فريده كانت بتعمله»): the board comes AT ONCE, over the clock, the weather, another screen of hers or a talk; yay / aww, then she
  says each new one's reason (three at most; in the talk she is in if one is open), the board goes and what was on comes back (the same screen, kept if
  his phone kept it; her face). It waits only for the screen off, a meeting, an app or a song over her, a game in the middle, and the night; a second one
  that comes meanwhile follows the first (`arrive` / `now` / `back` in board.js, test `board_ui.js` «over the clock»). Before Dec 25:
  the board comes by itself (not in a meeting, a talk, another screen of hers or asleep: then when she is free),
  the new one pops in with its sound: `yay` (a happy yay) for a star, `aww` (an «awww») for an X — CC0 (`sfx/yay-1.ogg` freesound 162395,
  `sfx/aww-1.ogg` freesound 124996; he asked for both, Dec 24), her face joy / sad. Polls every 20 s while her screen is on.
  Her face seen (faces.js «seen», a known person whose name matches the board's name, ة/ه أ/ا alike): the board comes, she says the week's
  count and one small piece of advice (Talk with the reasons, else a fixed line with the tablet's voice), and her face is back after 22 s;
  at most once in 30 min, never at night, silent, in a meeting or a talk. Test: `farida/tests/board_ui.js`.
- The week: it empties by itself SATURDAY AT 8 IN THE EVENING, Cairo (Dec 26, he said «الساعه ٨ من كل يوم سبت النجوم و ال اكس يتمسحوا كلهم», 8 at night; before
  it was Saturday 12 at night; `week_start`, `RESET_DAY` / `RESET_HOUR`); last week's counts stay (`last`).
- His phone (tab «فريدة» → «لوحة النجوم», `web/app/app.js` `boardOpen`): the reason, then «نجمة» / «X»; his last reasons as chips; the
  week's list (newest first) with delete; the name on the board; «فضّي اللوحة دلوقتي». Test: `web/tests/board_ui.js`.
- Privacy: the child's name and the reasons are only on the NAS, his phone and the tablet's memory (the tablet keeps ids only); never git,
  never a log or a -diag line (`house farida board` = counts only).
- HER OWN LOOK AT EACH ONE (Jan 2, he said «مش عايز كل النجوم او الاكسات يترد عليها كان موقف حلو، برافو عليك … عايزك تحلل كل موقف وتديها عليه حكمة او حاجة
  تتعلمها او حاجة تعملها صح او حاجة ما تعملهاش. فكل موقف يبقى الرد بتاعه مختلف»): no «كان موقف حلو / برافو» for every star any more. Each star / X with a
  reason gets ITS OWN look, made once when it is put (`farida_say.lessons`: the Dynabook's model first, else Google's text model with her key; no name
  goes to it; what she said before is given so it is never said again; «برافو», «شاطرة», «كان موقف …» are refused), kept with it on the board (`lesson`,
  a new reason = a new look) and said right after its reason: «النجمة دي عشان <السبب> يا <اسمها>. <her look>». Tests: `test_farida_say` «each one gets its own look».
- AT NIGHT ON THE TABLET TOO (Dec 30, he said «خلي صوت اللوحة يشتغل بالليل على التابلت كمان»): a new star / X plays yay / aww and her reason is said at any
  hour (23-6 it was drawn and written only); board.js, `farida/tests/board_ui.js` «at night too». The daily recap of the board stays off at night.
- ON THE TV TOO, LIKE AN ANNOUNCEMENT (Dec 27, he said «عايز ال naughty board تظهر عالتلفزيون مع كل نجمه او x زياده زي مابتظهر عالتابلت بالظبط
  كانها announcment»): a new star / X opens Farida TV's board (`BoardActivity`, TV 25) like the tablet's: the week's stars and X, the sun / the rain
  cloud, the new one popping in with yay / aww (the tablet's files), then Farida's card saying its reason in her own voice, then the TV goes back.
  The NAS (`farida_board_tv.py`) WAKES A TV THAT IS OFF and puts it back to sleep after (Dec 27, he said «لو التلفزيون مطفي يشتغل»); AT ANY HOUR,
  WITH ITS SOUND («متعملش وقت من ١١ ل ٦ ميشتغلش فيه … اي وقت يتضاف نجوم او اكس تظهر فورا»: no quiet hours on the TV); a film is paused under it and
  goes on after («لو فيه فيلم شغال يقف و بعد عرض اللوحه يكمل تاني»); it waits behind a camera clip / the live cameras (3 min at most); several within
  5 s = one announcement (3 sentences at most), one at a time; any key = back at once. The TV's volume is 20 while it shows (Dec 27, he said
  «الصوت واطي … اتاكد انه علي ٢٠ مثلا عشان يبقي مسموع») and back as it was after (`VOL`). Nothing on the disk, no name or reason in any log. Test: `test_farida_board_tv.py`.
