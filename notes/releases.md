# النسخ والـ APK والتحديث (قواعده هو، منقولة بالحرف من CLAUDE.md)

(تحت «Shipping a new APK» في CLAUDE.md: ممنوع ملف APK في الشات.)

- Every Farida app installs its own new version from inside itself, with no file from Claude: the phone app
  (`dist/claude-call.apk` + `dist/version.json`, its own updater; `CLAUDE_CALL_CHANNEL=<channel> ./tools-push-update.sh`
  pings it), the tablet (`dist/farida*`, the house installs it with no tap), the car box (`dist/farida-car*`), Heba's
  app (hourly, no tap), the TVs (`photos_tv_loop`). Build with a HIGHER versionCode, update its dist files, push; the
  app does the rest. Check it arrived (its version in the NAS's state / -diag), never ask him to install.
- An app that can't yet install itself: fix its updater first (a build he installs ONCE by himself, said in words, not sent).
- FEW APKs (he said Dec 29 «خلاص تمام قلل»): every new APK of the phone app brings him Google's Play Protect «scan» card (an
  app not from the store; the app can't skip it, and we never try to). So: whatever can be done in the web UI is done there (it
  reaches him silently); native changes are gathered into ONE APK every few days, not one per change; an urgent one only when
  he says «مستعجل» or after telling him. A new APK adds broad native abilities at once, so the next asks need no APK.
  Dec 30 (he said «نزّلها دلوقتي، ومتسألنيش تاني» when asked about an APK for a feature HE asked for): a native change for something he asked
  for ships without asking him again (still gathered with what is waiting); only our own ideas are asked first (rule 7).
- (اتغيّر: «كل كام يوم» قديمة، دلوقتي نسخة كل ساعة لو فيه جديد نيتف، شوف «HOURLY releases» تحت.)

- **(Jan 1, 2027: «apk واحد لكل الاجهزه»)** `dist/farida.apk` = فريدة الواحدة (`farida/ship-kid.sh phone N`)، للتابلت ولكل موبايل. `farida-phone` و`layan` و`koky` واقفين على 176 بقصد، وما يتبنوش تاني. التفاصيل والرجوع: `devices/one-apk-built.md`. **من 182** تلات ملفات لنفس الرقم (قراره 1 يناير 23:20): `farida.apk` (كل موبايل والتابلت والعربية) و`farida-32.apk` (التلفزيون) من السكريبت ده، و`claude-call.apk` لموبايله. ولا واحد من أول اتنين فيه accessibility أو سماع إشعارات. للتجربة من غير نشر: `OUT=<فولدر> farida/ship-kid.sh phone N`. التفاصيل: `devices/mega.md`.

(قاعدة 8 من قواعد كل التطبيقات في CLAUDE.md. «rule N» في الملف ده = القواعد دي.)

  8. A tap on the version number checks for an update AT ONCE in EVERY app (he said Dec 29 «سيبها زي تطبيق هبة …», then «ال برامج كلها لو ضغطت علي رقم النسخه يدور علي اخر اصدار»): «دي آخر نسخة ✓», or the newer one is downloaded and installed then and there (Heba's `Updater.res` / `upNow`).
     While a new build is coming down, EVERY app shows it on its screen (he said Dec 31, seeing the tablet's «فريدة الجديدة بتنزل 36%»: «تحفة … طبّقها على كل الـ apps»): the line «فريدة الجديدة بتنزل» with the live percent, a loading bar, the megabytes («12 من 75 ميجا») and an ETA worked out from the real download speed, then the install; the same words and look in every app (phone, tablet, car, TV, Heba's, Layan's, Koky's, the one Farida app).

(تحت قاعدة 11 في CLAUDE.md: رقم نسخة واحد لكل التطبيقات، ونسخة واحدة للكل.)

     - HOURLY releases (he said Dec 31, supersedes the gather / one-a-day rule): on the top of EVERY hour a release goes out to all the apps with whatever is READY on main, even if other work is still going; what isn't ready goes in the next hour's release. If NO app has a native change that hour there is no release (UI and house changes reach the devices by themselves, with no APK); if any app has one, ALL apps move to the same new number together (one number for all stays).
     - EVERY HOUR the main chat shows him a table of the number INSTALLED on each device (he said Dec 31 «بجدول كل ساعة كل موبايل وصله نسخة رقم كام»): his phone, the tablet, the car, the TV, Heba's, Layan's, Koky's, each with the build the HOUSE last saw on it and when, next to the number on main; read from the house's own lines, never guessed («لسه ما ظهرش» when the house hasn't seen it).
     - The MAIN chat keeps the release table itself (he said Dec 30): after every release it reads dist/*version.json on main and shows him the table (app → number) with its own reads, not relayed from another thread; a release is done only when every row shows the same number. No thread takes a number above the release being shipped: if one did, the release moves to that number for all.
     - (اتغيّر Jan 1: «Layan, Koky» مش بيتبنوا؛ التابلت وكل الموبايلات بناء واحد `farida/ship-kid.sh phone N`، شوف أول الصفحة.)
     - A release = EVERY app (phone, tablet, car, TV, Heba, Layan, Koky) built again with the SAME number N = `python3 tools/next_version.py`, as both versionCode and versionName, the apps with no change too. No app ships a number alone any more.
     - (اتغيّر: موبايلات البنات مفيش ليها APK جديد غير بطلبه، شوف CLAUDE.md «NO POPUP ON THE CHILDREN'S PHONES».)
     - The thread whose change starts a release posts N to every app thread (send_message «release N»); each one builds its app at N with whatever it has ready, pushes its dist files, and answers «N shipped». The release is done when all of dist/*version.json read N (`python3 tools/next_version.py` = N+1).
     - Because each APK brings Play Protect's card (rule 3, «APKs as rare as possible»), native changes are GATHERED and a release is made only when one is really needed (one a day at the very most, at the end of the night ≈06:00 Cairo, or one he calls urgent); NO release just to ship UI work. Web UI changes need no release.
     - (اتغيّر: «مرة في اليوم» و«06:00» قديمة، شوف «HOURLY releases» فوق.)
     - OVERRIDE (he said Dec 30 «لمّا أقول لك حدّث كل الapplications أو نزّل آخر إصدار على كل الapplications، يبقى تنزّلها immediate دلوقتي بالحاجات اللي موجودة عندهم … لكن في الطبيعي اتبع القاعدة الأساسية»): when he says «حدّث كل التطبيقات» / «نزّل آخر إصدار على كل التطبيقات» (or the like), the thread he said it to starts a release AT ONCE (N = next_version.py), posts «release N» to every app thread, and each builds NOW with whatever it has on main, and answers «N shipped». It is not gathered, not held for 06:00 and not counted against the one-a-day limit; he will update by hand on each device if needed. Otherwise the gathering rule above stands.

## فريدة الموبايلات مبنية لأندرويد 16 (Jan 1, 2027: «ابدا ابني كود نسخه حديثه … عشان مشكله ال updates مع google protect»)
- موبايله وهبة وفريدة الموبايلات (`-Pphone` / `-Playan` / `-Pkoky`): `targetSdk 36`. التابلت والعربية زي ما هم على 28. الجلسة اللي بتبني محتاجة `platforms;android-36` مع 34. الاختبار: `android/tests/test_target.py`.
- ليه: التطبيق بيحدّث نفسه من غير سؤال بس لو النسخة *الجديدة* مبنية لأندرويد حديث كفاية، والحد ده بيعلى (developer.android.com، `setRequireUserAction`). اتقاس على أجهزة تجريبية: أول أندرويد 17 (37.0) بيقبل 34، ومن تحديثه (37.1 و37.2) لازم 35. فمبنية لـ 34 كانت بتسأل («Update this app?»)، ولـ 36 بتنزل ساكتة من أول مرة.
- ليه مش 37: هناك الكلام مع البيت على الواي فاي بيطلب إذن جديد (`ACCESS_LOCAL_NETWORK`)، ورنة من خدمة قامت مع تشغيل الموبايل بتبقى صامتة.
- كارت Play Protect («App scan recommended») حاجة تانية: بيطلع لأي ملف جوجل ما شافتهوش قبل كده، والبناء الحديث ما بيضمنش إنه يختفي. ما بندوسوش وما بنلفّش حواليه.
- أندرويد بيسمح لنفس التطبيق يحدّث نفسه ساكت مرة كل 30 ثانية: نسختين ورا بعض، التانية بتسأل.
- **جاي في 2027:** جوجل هتوقف تسطيب *وتحديث* أي تطبيق مش متسجل باسم صاحبه، بالتدريج في كل البلاد من يناير (developer.android.com، developer verification FAQ). الحل حساب «limited distribution» مجاني لحد 50 جهاز، أو «advanced flow» على كل موبايل. الحساب هو اللي يفتحه.
- التجربة قبل أي تغيير في النيتف: `.github/workflows/phone-check.yml` (بيتشغل بإيدك من GitHub Actions، بمفتاح وهمي، ما بينشرش حاجة): بيبني قبل وبعد ويجرّب على أندرويد 17: التحديث، الرنة على القفل، الرجوع بعد القفل والريستارت، المكان، «رجوع»، الكيبورد.
- **نسخة 180 (Jan 1، اتنشرت 18:00-18:09):** أول نسخة فيها فريدة الواحدة بالأنواع (`kinds: 180`) ومعاها `dist/farida-32.apk` للتلفزيون. نشرتها أربع محادثات، كل واحدة تطبيقها (976fcbf، 4bbfcf2، 49108d1، b101f14)، واتراجعت بعدها من برّه: كل الملفات 180 بنفس شهادة التوقيع، والـ sha256 مطابق (التلفزيون القديم ملفه مالوش sha256)، و`farida-phone` و`layan` و`koky` على 176.
  - البيت شافها: التلفزيون 180 (18:06)، موبايله 180 («the last install: ok»). التابلت برّه الشبكة من 15:39 فما أخدهاش لحد 19:16، والعربية ما ظهرتش، ورقم موبايل هبة البيت ما بيقولوش.
  - الاختبارات خلصت **بعد** النشر: البيت 1058 سليمة (قبل آخر كوميت للعربية، اللي ما لمسش `home-agent/`). الصفحات وقع منها: `pal_ui` (‏`R.cap` اتشالت من `rings.js`؛ مش جوه أي تطبيق)، وصفحة ليان وصفحة كوكي (كانوا واقعين قبلها)، و`door_ui` و`glass_ui` (الاتنين بيقعوا بالليل على كود قبل 177 كمان، كل مرة، ونجحوا بالنهار؛ السبب لسه ما اتعرفش). ما اتشغلوش: الراوتر (ناقص busybox)، الأغاني والأصوات (ناقص soundfile)، و`farida/tests/page_ui.js` كله على بعضه.
- **نسخة 177 (Jan 1، اتنشرت 13:10):** أول نسخة فيها أندرويد 16 لموبايله وموبايل هبة، و`dist/farida.apk` = الواحدة. كل ملفات `dist/` على 177 بنفس شهادة التوقيع والـ sha256 مطابق لما موجود (التلفزيون ملفه مالوش sha256)، و`farida-phone` و`layan` و`koky` على 176 بقصد.
  - البيت شافها متسطبة: التابلت 177 (13:48، صفحة 57، صاحبة الجهاز والشاشة الرئيسية زي ما هم، Tailscale شغال)، موبايله 177 («the last install: ok»، 13:52)، التلفزيون 177 (13:44).
  - لسه ما ظهرش على البيت: هبة، والعربية (ملفها وصل البيت 13:44). `house farida board` ما بيقولش رقم تطبيق هبة، فما تعتمدش عليه.
  - رجوع التابلت: البناء العادي برقم 178 (أندرويد 9) اتجرب إنه بيتبني وبيتوقّع بنفس الشهادة، وما اتنشرش. لو احتجناه يتبني من جديد برقم أعلى من اللي على main (`devices/one-apk-built.md`، «الرجوع»).
  - لو Maven Central رد 429 وانت بتبني: ملف init لـ Gradle بمرايا جوجل (`maven-central.storage-download.googleapis.com/maven2`) في `pluginManagement` و`dependencyResolutionManagement` بتاعة الـ settings، مش في `allprojects.repositories` (ده بيخفي مخزن جوجل والبناء يقع).
  ما اتجربش: موبايل سامسونج حقيقي، الرد والكلام في المكالمة، مشاركة الشاشة، و‏Tailscale بره البيت.
