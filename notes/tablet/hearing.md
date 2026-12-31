# التابلت: بتسمع اسمها إزاي

## من ««فريدة» on the tablet» في الدفتر القديم

(من طلباته مساء Dec 20 وهو في البيت، build 22-24:)

- She must answer her name EVERY time and fast (build 22: the wake pipeline is never deaf, single flight, the first
  window after ~2 s, a fuzzy name match, the office rule fixed; the NAS ears return raw words + their own name test).
- «عايزها تعتمد اكتر علي ال processing الداخلي عشان تبقي اسرع فالعمليات المتعلقه بالتفاعل زي التعرف عالوشوش و الكلام»
  and «انا مفضي التابلت ده تماما للمشروع ده فممكن تنزل عليه اي ai model يبقي local و يساعدك عالتابلت تبقي اسرع . و فحاله
  انقطاع الاتصال برضو هيبقي مفيد جدا»: the tablet is HERS; any local AI model may be installed on it (faces already run
  natively). Next: an on-device spotter for her name (no NAS / internet in the loop, learns his voice from the calls the
  NAS ears confirm), then local speech for short commands when the connection is down (build 24).


### Build 20
- **Build 20 (Dec 20): she hears her name on the NAS** («فريده بنادي عليها مش بتسمع اسمها»): Google's free name check
  was used up (generateContent 429 / 404 on every model, `gok 0`), so the gated Live fallback burned 39 of her 40
  sessions and she stopped answering. Now her EARS are on the NAS: `farida-ears`, a Docker container the agent starts by
  itself (`ears_ensure` / `ears_loop`, `EARS_RUN`: python:3.11-slim + faster-whisper 1.1.1 (MIT), model `small` int8 on
  the CPU, `--memory 1400m --cpus 3`, host network on 127.0.0.1:8977 only, everything under
  `/volume1/docker/claude-home/data/ears` (NVMe; the model downloads once), logs nothing). The tablet posts each speech
  burst (16 kHz PCM, base64) to `farida/hear` (`FaridaNative.nasPost` whitelist `hear`; LAN or Tailscale, the same gate);
  the NAS answers `{text, ms}` (~1.5-1.8 s for 3-5 s of speech, hot word «فريدة»); `Talk.nameIn` decides. No tokens, no
  Google quota, no daily cap on these; Gemini's check is only the fallback while the NAS's ears don't answer (2 min, or
  30 s on no answer) and only it counts to `CHECK.perDay`. An answer without `text` (an older NAS) = Gemini's check.
  `house farida` name "ears" / "ears start"; `state` → `ears` (up, model, heard, fails, ms_median); heartbeat `tk.hear` =
  ok/fail[off]. Tests: `test_hear_on_the_nas`, `wake_ui.js` 12 (`?nohear` keeps a page test on Google's check).
  Build 21 (same day; he saw on her screen «خلّصنا دقايق الكلام بتاعة النهارده، صوتي هيرجع بكرة» while her minutes were
  29 of 90): her real talks and the gated fallback have their own counts (`talkBudget` v2: `sessions` = talks opened by
  her name / a tap / the house, cap 120 a day; `gated` = the fallback's, cap 40, 10 kept for her name), so a day of
  refused checks can never again use up her talks (Dec 20 the fallback had all 40 by 13:00, `why: budget`). The minutes
  (90) stay the real limit. Her screen says which one is over: minutes = `budget` (that line), talks = `talks`
  («اتكلمنا كتير أوي النهارده، هرجع أرد عليك بكرة»). An older record is moved to `gated` once; heartbeat `gses`.
  The NAS takes a build only when its versionCode is higher (`_farida_apk_sync`): a rebuild with the same number never
  reaches her, so a fix after a push is a new build. `house farida` "ears log" = docker's view of her ears + its last
  lines. Test: `wake_ui.js` 12 (migration, which limit says what, a talk by her name counts as a real talk).

### Build 22
- **Build 22 (Dec 20 evening, at home): her name every time, her looks, a better line at home** (his asks above, first
  group): the wake pipeline is never deaf, one `farida/hear` in flight, the first window after ~2 s, sent as mu-law (`hf`
  u|p in her heartbeat; `vf` = her VAD floor in dB). She wakes ONLY on the NAS ears' verdict `name: true` when the answer
  has `v >= 2` (the body says `v: 2`); the raw words are for the log and the near-miss count `nm` only (a babble clip came
  back raw «فريدة» with name false and woke her before). An answer with no `v` (an older NAS) or Google's check keeps
  `Talk.nameIn(text)` (`talk.js` `heard`). Looks: `Face.heard` the moment her name is confirmed, `Face.perk` while a check
  runs, a SICK look when the connection is down. Hidden kill switch: a long press on her build number closes her app
  (`Quit.java`) until he opens her icon, the tablet restarts or an update installs. Person events from the cameras: a
  still away, the clip at home (`ClipActivity`). At home (`Nas.java`): a read timeout (-1) never counts as a Wi-Fi miss;
  after a real miss, while she is on the house's /24, `/cc/ping` to the Wi-Fi address every 60 s (one thread) clears the
  miss when it answers, so she is back on the Wi-Fi within a minute instead of 10 min on Tailscale. NAS: `_FARIDA_TK`
  keeps `hf`. Tests: `wake_ui.js` (raw «فريدة» + name false wakes nothing), `wake2_test.js`, `eyes_ui.js`, `quit_ui.js`,
  `seen_ui.js`, `test_heartbeat_build23_keys`.
- (اتغيّر: الضغط الطويل على رقم النسخة ما بيقفلش التطبيق، بيدوّر على تحديث بس، شوف BUILD 149 في `tablet/app.md`.)

### Build 22.1
- **Build 22.1 (versionCode 23, Dec 20 23:15, at home: «لسه مش بتسمع اسمها … لما بتشوف حد غريب مش بتميزه … حركه الايد
  اللي بتعمل باي باي القديمه الوحشه رجعت … اتاخرت تاني فالفهم و التفاعل»)**:

(من Build 22.1، ليلة Dec 20:)

- Out of minutes is never deaf: today's 90 min / 120 talks over, her ears on the NAS keep checking (Google's check
  does not); her name = `Face.heard` + the line «خلّصنا دقايق الكلام…», no talk (a tap is refused too: the minutes
  stay the limit), counted `oq` in her heartbeat (`talk.js` `useChecks` / `wakeByName`; test `wake_ui.js`).
- (اتغيّر: حد الدقايق اترفع، شوف 24.22 في `tablet/talk.md`.)
- The waste: Dec 20 she used 92 min in 72 talks (64 by her name, many from babble before build 22): talk in the room
  kept each one open up to 10 min. A talk where she said nothing for 40 s (`ROOM_MS`) while people talk ends.


### 22.2
- 22.2 (versionCode 24, Dec 21 00:30, read on 23: the NAS ears said «unsure» in 97 of 173 checks, `nm` 25 against 4
  wakes): her name in the raw words of an «unsure» answer wakes her only with a voice right at her (`near`) or a face
  in front; the TV's babble has neither (`talk.js` `heard`, counted `nu`; test `wake_ui.js`).

### Build 24
- Build 24 part 1 (versionCode 31, Dec 21, «عايزك تنزل local model عالتابلت … تتجاوب فجزء من الثانيه اول مايسمعوا
  اسمهم»; he chose on the phone «ابدأ بالاتنين»: her own name spotter + her «نعم؟»): faces were already on the tablet.
  · `spot.js` + `spot-core.js`: openWakeWord's mel + speech-embedding models (vendor/oww-*.onnx, Apache-2.0, ~2.4 MB)
    on her faces' runtime (faces-worker.js `spotFeed`, native ORT on the MatePad), only while someone speaks and no
    talk is open: one 96-number embedding every 80 ms. It LEARNS «فريدة» from every burst her NAS judged (her name /
    not her): templates = what her name bursts share and the others don't; the line sits over every «not her» burst;
    armed only with ≥ 6 names, ≥ 20 others and ≥ half of hers caught (leave-one-out). Kept: only these numbers, 1 byte
    each (localStorage "spotModel"); never sound or words. Learning runs in a Worker (the page in the fallback).
  · armed + two looks in a row over the line → `spotWake` opens the talk at once from the burst's start (~1 s after
    the word, not 3+); her NAS still checks that burst: «not her» = learnt at once (`spw`), «her name» = learnt.
  · «نعم؟» in her own voice: made once by Gemini's TTS in her call voice (localStorage "spotYes", needs no internet
    after), played only when he stops after her name; the talk is told she said it (a bare name → she waits).
  · heartbeat `sp` (names.others.templates.armed.yes), `spl` (line/catch share/ms a step), `spn` (hits.wakes.wrong.
    نعم said). Tests: `spot_test.js` (learning, arming, no false wakes, save/load, the real models), build9_ui I4.

### 24.58
24.58 (versionCode 79, Dec 23, his «فريده بتسمع اسمها كتير جدا و مش بتطلع علامه الودان / معني كده انها لسه مش بتميز اسمها او بتهنج او في مشكله»): A CLOSED MIC
  IS NEVER A RIDDLE. The proof: her mic had been closed since 16:40 by one touch of the minutes chip (24.16), kept over a restart and over the update to 78, and in
  three hours nothing said so: she greeted people, asked them questions and heard nobody; my own readings showed it (`mut 1.1`) and I read the number wrong. The touch
  stays as he asked (one tap closes, one opens; it never opens by itself), and now: (a) closed = a crossed-out ear beside her eyes and a big button «المايك مقفول ومش
  سامعة حد / المس هنا أفتحه وأسمعك» on every screen of hers (small in the corner on the clock / the weather, or while a written line of hers has its place), asleep by day
  too (not in the dark of her sleep, not with her screen off; it comes back by itself after them); a touch on either opens it; a touch on her face opens no talk with
  nobody listening, the ear shakes its «no»; (b) the chip no longer takes the lower edge of her build number (a tap to look for an update could
  close her mic); (c) his phone opens / closes it (`mic_on` / `mic_off`), knows it within 2.5 s (`now.mic`), and so does `house farida mic on|off`; (d) closed for 5
  minutes = a line in «المشاكل», with how long; (e) somebody in front of her for half an hour, the mic open, and it gives nothing, not even the room's hum = a line too: a deaf
  tablet is never found by him first; (f) closed, she calls no child and asks nothing, and once each time it is closed (after 10 minutes) she asks for it to be
  opened; (g) a mic closed by a build before 79 was opened once. Heartbeat: `mut` = closed now (1/0) . taps . minutes closed, `ear` = times her ear came out . times it was
  crossed out. Tests: `mic_ui.js` (the real page), `ear_test.js`, rows in `engine_test.js` / `seen_test.js`, two in `test_farida2`.
- (اتغيّر: لو المايك اتقفل من زراره: نور الزرار بس، شوف «The button's light is the only sign» في `tablet/face.md`.)

### 24.57
24.57 (versionCode 78, Dec 23, his «لما فريده تسمع اسمها تعمل علامه ودن كانها بتحاول تسمع الكلام اللي هيتقالها»): HER EAR (`ear.js`). The moment her name is
  heard an ear comes out beside her eyes with her hand cupped behind it, and his words fly into it while he talks; he stops or she speaks = it goes. After her answer,
  while the talk is open, a small ear without the hand stays: go on, no need for her name. So ear = she is listening to you now, no ear = call her by name. Silent
  too, in orange (she hears and answers in writing). Not her name after all = it goes away in half a second; a TV that says it all day shows it only once it is sure.
  Drawn once, moved by CSS: nothing is drawn per frame while she catches his words. Tests: `ear_test.js`, `eyes_ui.js` 8, a row in `engine_test.js`.

### 24.29
24.29 (versionCode 56, Dec 22, he said: «جهّز الموديل المصري الأدق وحطه على التابلت / و خليني لما اضغط click علي ال
version يروح يدور عال update / لما بضغط double click عالشاشه المفروض يبقي في رمز speaker فدايره عليه / يعني مفيش اصوات
تشتغل و طبعا مش بياثر عالمايك هيا بتفضل تسمع عادي / و العكس ازرار الميكروفون بتبطل تسمع لكن تقدر تتكلم عادي / و كمان
شوف الصوت لانه مش شغال خالص»):
· her Whisper is the Egyptian fine-tune (IbrahimAmin/code-switched-egyptian-arabic-whisper-small, Apache-2.0),
  exported to k2-fsa's sherpa-onnx format, int8 (egy-encoder / egy-decoder / egy-tokens): 25 Egyptian clips = 44.7 %
  word errors vs 56.7 % for plain Whisper small (same WhisperCore). Kept in 45 MB parts on the repo's orphan branch
  `farida-whisper-egy` (pinned commit f6526400; releases can't be made from here); the NAS joins the parts, checks each
  file's sha256 (WHISPER_PARTS) and deletes an older model's files; the tablet (Hear.FILES) does the same.
· a short tap (< 350 ms) on her build number = look for an update now: home.json `upd=1` (the NAS looks at GitHub at
  once, at most once a minute), then up to 3 more asks 15 s apart; a newer build → FaridaNative.updateNow(v)
  (Updater.now: no 20-min wait, no «handed lately»); her words in the toast: «بدوّر على نسخة جديدة…» / «لقيت النسخة N،
  بتنزل…» / «أنا على أحدث نسخة (vN)» / «مش قادرة أوصل للـ NAS». The hold (3 s) is still the kill switch. quit_ui 7.
· (اتغيّر: الضغط الطويل على رقم النسخة ما بيقفلش التطبيق، بيدوّر على تحديث بس، شوف BUILD 149 في `tablet/app.md`.)
· silent (double tap) shows a round amber chip with Phosphor's speaker-slash (fill) under her minutes (#sil, shush.js
  badge), also after a restart; silent never closes her mic. His mic chip closes only her ears; her sound stays.
  quit_ui 6.
· «her voice doesn't work at all» (Dec 22 morning): her heartbeat said `sil:1`: she was in silent mode (a double tap)
  with only her orange eyes to show it: the new chip is the fix.

### 24.28
24.28 (Dec 22, he said: «عايزك تنزل whisper علي التابلت بحيث يلقط الكلام ٢٤ ساعه من مايك التابلت و يحوله ل text و
يطور بيه ال app لما يكون فاضي و مش بيعمل حاجه عشان فريده تتعلم من ال context اللي حواليها سواء و حد بيكلمها او لا و ده
حاجه منفصله عن الكلام و التفاعل خاصه بتطوير معلومات فريده عننا»): Whisper runs ON the tablet, apart from talking to
her. listen.js takes every piece of speech her ears cut out of the mic (ears.js «end», ≥ 0.7 s, long ones in 28 s
pieces) with who was in front, and hands it to Hear.java, which keeps it in her own files (hear/, ≤ 300 MB, oldest
dropped). Only while she is idle (20 s of quiet, no talk) AND on the charger, WhisperCore.java (pure Java on Android's
ONNX Runtime, the same one as her face models; k2-fsa's int8 Whisper small export; greedy, Arabic, 30 s windows,
pieces of the same people joined up to 28 s) writes it down, and the sound is deleted at once. The words go to the
NAS: POST /farida/heard {lines: [{at, t, who}]} → her memory's `heard` (RAM, ≤ 24 h, now up to 4000 lines) → the
next digest grows what she knows about each of us (mind.js reads it back). Day and night, at home only: never at
work, never with his mic chip closed, never in «شششش», never while she is in a talk (that already reaches her
memory), and his phone can turn it off (tune `listen`). The model (~360 MB) is kept by the NAS (/data/whisper,
fetched once from k2-fsa's Hugging Face export, a one-time write) and taken by the tablet over the house Wi-Fi only
(/farida/whisper/<file>, resumable, never Tailscale / mobile data). No sound leaves the tablet; no words or names in
logs (counts only). Heartbeat `lsn` = model state . queued s . pieces done . dropped . failed . ms per s . lines
sent. Accuracy measured on 25 Egyptian clips (Habibi EGY, 185 s): Whisper small int8 = 61% word errors (tiny 84%,
base 75%); IbrahimAmin/code-switched-egyptian-arabic-whisper-small (Apache 2.0) = 41%, the best small one; its
export to the tablet format is the next step. WhisperCore was checked on a desktop JVM against sherpa-onnx itself
(same words). Tests: listen_test.js (in page_ui), test_farida2 `test_her_whisper_*`.
Her own name model (build 54, Dec 22, he approved «ابدأ بتسجيلات اسمها من الموبايل» after the night showed the generic
spotter can't tell his call apart: her name .37 vs the top other .52, DTW .42 vs .52):
· his phone, «فريدة» tab, row «علّمها اسمها» (app.js `nameSheet`, `NameRec`; devices op `farida_name`, home Wi-Fi /
  Tailscale only, never ntfy): the TABLET's mic records (best: the mic that will listen) or the phone's (away from
  her: 2.5 s mu-law, ≤ 64 KB through /cc/in/cmd). The plan (farida_name.PLAN): 30 × «فريدة» (near, far, low, loud,
  fast, slow, 5 each) + 10 near misses («فريد», «جريدة», «بريدة», «فريق», «حديدة», «فرحة», «سعيدة», his normal talk ×3).
  A ring «N من ٤٠», the step to say, a tap on a done take = redo it, «وقّف». A take under -50 dBFS is asked again.
· the tablet (namem.js `Rec`): conf.json `name.rec` → her screen «قول «فريدة»» + the way, ٣ ٢ ١, a ring while her
  ears' ring gives 2.5 s (0.3 s before «دلوقتي»), POST farida/name {op: take}. TEXT ONLY, no new sound. Meanwhile
  `window.FaridaRec`: no burst becomes a talk, wakeByName refuses (talk.js). Never while asleep.
· storage: RAM, then the HDDs (`/volume2/farida-name/takes`, one tar per ≤ 10 takes through ssh): never the NVMe,
  never git, never a log (-diag has counts only). The tablet's old spotter «not her» embeddings (1 byte a number, no
  sound) go along as generic negatives (op negs).
· training (farida_name.train, after the session ends with ≥ 12 + 4 takes, or «اتعلّمي من التسجيلات تاني»): a
  throw-away container `farida-name-train` (python:3.11-slim, numpy + onnxruntime installed once on the HDDs, 900 MB
  capped, 2 CPUs, cpu-shares 256; only with ≥ 1100 MB RAM free) runs `farida_name_train.py`: the SAME mel + embedding
  models read out of /data/farida.apk (checked: the JS and Python embeddings agree to 1e-4), a burst from 0.6-1.0 s
  before the voice like spot.js; 8 augmented copies of each take (speed+pitch 0.88-1.12, a room, gain, white / pink /
  brown noise / mains hum, his near misses as background), his takes reversed + noise as negatives; head = the last
  10 embeddings → 32 → 1 (openWakeWord style, the normalisation folded in). 20 % held out: report `ta` (held-out
  accept), `fa` / `fa_h` / `neg_min` (false wakes over how many minutes of other sounds), the line = the lowest over
  every held-out other (≥ .5); then trained again on everything. `/volume2/farida-name/model.json`; served by
  POST farida/name {op: model} (her key). No public speech sets (on-prem; the house's own «not her» instead).
· SHADOW (namem-core.js `Head` / `Shadow`, spot.js feeds every embedding): per burst its best score vs what her NAS
  judged; heartbeat `nmd` = v/hers/others/her median %/top other %/caught/false/missed/woke; insights `namem`. It
  wakes her ONLY with his switch (tune `namem`, default off, his phone shows it once the shadow is clearly good:
  ≥ 5 of hers, ≥ 30 others, her median over the top other, no false one, ≥ 70 % caught; or after a day), never asleep,
  silent, recording or at night; her NAS's ears still check every such wake (spotVerify, `wrong` counted).
· LESSON (Dec 22): her app (MainActivity.java) refused GET/POST farida/name with 403 up to build 63, so no take from
  the real tablet ever reached the house; the fix is in 64 (by the tablet thread) with farida/tests/paths_test.js.
  Any new NAS path her page asks for goes into MainActivity's allowed lists (MINE / POSTS) in the same change.
Tests: test_farida2 `test_name_*`, test_farida_name_train (numpy + onnxruntime only), farida/tests/name_ui.js (in
page_ui), web/tests/farida_name_ui.js.

### 24.18
24.18 (versionCode 43, Dec 21): her ears' watchdog took the frames stopping while asleep (and, from 24.16, while his
tap closed her mic) for a dead worklet and moved her to the old ScriptProcessor for good (20:25 «on-script-warn»):
asleep / muted now reset it. Test: build9_ui I15 (16 s closed, the tap stays).

## من «فريدة in the car» في الدفتر القديم
- **Farida knows Farida (Dec 31, his rule, approved «ممتاز ابدأ نفّذ»):** several of her devices in the house hear one call: exactly ONE answers. The house decides, before any of them makes a sound (`home-agent/farida_one.py`): each `farida/hear` is a claim the moment it arrives; once her name is in it, it waits (1.2 s at most, and only while another device's burst is still being listened to; alone: not at all), then the best score wins: nearness (`near` = dB over the room's floor there) + 10 for a face in front + 15 for a name heard twice; the others get `name: false, why: other` for the whole of that burst (when it was SAID counts, not when it was sent: `ago`), and teach their own ears nothing from it. A device that says her name itself tells the house for how long (`farida/again?say=ms`, 12 s at most, 0 when that talk ends, never the words): another device that hears it gets `why: self`, but not a call that begins with her name from somebody right at it. Only devices on the house's Wi-Fi. Her eyes on another screen are no person: 750 made-up views of 15 of her faces through the face finder, best score .16 against the bar of .75 (real faces .66-.92), so nothing more was built for it. Tests: `test_farida_one.py`, `engine_test.js` «Dec 31».
- **How well each device hears (Dec 31, his rule «the best mic, on every phone», first step):** `house farida ears` has `one.devices`: per device how many bursts, names, unsure ones, the median certainty and nearness, and which mic Android gives (`micNow`). Numbers only, in RAM.
