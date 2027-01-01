# قواعد الموبايل (كلامه هو، منقول بالحرف من CLAUDE.md)

قاعدة جديدة للجزء ده تتكتب هنا على طول. القواعد العامة في CLAUDE.md بتمشي هنا كمان.

- A call rings only once Claude's greeting is ready («جمع الكلام الاول عالاقل ال greeting و بعد كده اتصل»): the call
  screen opens silent, Gemini makes the hello and holds it (`prime`), `Native.helloReady` starts the ring (APK 37,
  `ListenService.pendingRing`, 8 s at most); the hello plays the moment he answers. Never ring first and talk later. Dec 13: the WHOLE hello is held and checked
  to be real sound before the ring, and plays as one buffer (see AGREEMENTS, `hello_ui.js`).

- «رجوع» always lands where the page was opened from (he said Dec 12): a page opened from a home button through
  «الأجهزة» (`devicesSheet(then)`) closes «الأجهزة» with it (`sub._carrier`, `.carrier` hidden under it); a page opened
  inside another goes back to that one. Test: `back_ui.js`. Any new button that opens a page keeps this.
- He arranges the app his way (Dec 15): a long press makes tiles / cards shake like an iPhone, drag to move, the order is
  kept on the phone and the NAS (`Arrange`, see AGREEMENTS «The app»). Every new tile row or card list must be arrangeable.
- Tailscale is inside the app (APK 40, Dec 15, `android/tsn`, AGREEMENTS «Tailscale lives inside the app»): the app reaches the NAS from outside without the Tailscale app; keep the fallback to the Tailscale app address and ntfy.
- The app's tabs (Dec 16; «الأجهزة» became its own tab Dec 18): الرئيسية · السجل · الكاميرات · الشبكة · الأجهزة ·
  المتصلين · الإعدادات. Camera things go in «الكاميرات», network things (lines, usage, on the Wi-Fi, router, blocks) in
  «الشبكة»; «الأجهزة» (now a bottom-nav tab, rendered into `.home` by `devicesSheet(null, mount)`) keeps only the
  house's devices. The row in Settings is gone (Dec 18, he said «شيل ايكون الاجهزه من الاعدادات» — the tab replaced it);
  `devicesSheet()` still opens as an overlay sheet from the home card (`data-h="devs"`) and the home shortcuts
  (`devicesSheet("usage"/"clips"/…)`), so the carrier back-behavior keeps working. A tile tapped inside the tab opens its
  page as an overlay over the tab, and «رجوع» returns to the tab (`back_ui.js`); UI tests open the tab by
  `.nav [data-t=devs]`, not `#devs`.
- كل الإعدادات في تاب «الإعدادات» بس (1 يناير 2027: «نوحّد كل الـ setting … في حتّة واحدة، ويترتبوا ويتنظموا والحاجات المتكررة تتشال وكل حاجة related تبقى جنب بعض»): إعداد جديد، لفريدة أو للموبايل أو للبيت، يتحط جنب إخواته هناك ومرة واحدة، مش في تاب «فريدة». الترتيب في `notes/devices/mega.md`. «الأشخاص وأجهزتهم» هناك غير أجهزة البيت اللي شالها Dec 18. بالليل زوّد: «انا عايز اي configuration تبقي centralized فالزرار ده و تترتب و تبقي فشكل زراير كويسه»: أي إعداد في أي تاب (كاميرات، شبكة، أجهزة) ليه مربع هناك، والتابات للاستعمال اليومي.

- The app has an English mode (Dec 16, AGREEMENTS «The app in English»): every new Arabic text gets its English in
  `web/app/en.js` (`tools/i18n_extract.py` → `tools/i18n_build.py`), checked by `lang_ui.js` and the audit.

- Look: what he sends as a reference (the Etisalat video) is for the menu moves and page transitions; the colours
  stay ours unless he says so. White + big red was «مش لايق»: easy on the eye first.

- Calls: ring only once the hello is ready; the voice never says «سلام» alone or «وصلت»; every call is reviewed and
  lessons go into `STYLE_NOTES` in `web/app/voice-core.js`.

- «أماكني» (his places), a person or device that stops sending its location (he said Dec 30): it stays ON THE MAP at its LAST known place, never vanishes, with «آخر مكان من N ساعة» (minutes / hours / days, from the time that fix was taken), until a new fix arrives; the same everywhere it is shown (the phone, the TVs' map, the tablet, the car), for EVERY device and person.
- «أماكني» announcements (he said Dec 30): several people moving TO the same place or FROM the same place at about the same time get ONE announcement naming them all (and one card/map with all of them), never 3-4 separate ones. Every announcement, card and Farida sentence about a person uses the right GENDER («اتحرك/اتحركت»، «مشي/مشيت»، «وصل/وصلت»; plural «اتحركوا/وصلوا»). The places TEST lets him pick several people at once (multi-select) to try this.

- **آخر مكان ما يختفيش أبداً** (قراره Dec 31: «ميختفيش ابدا»)، لحد مكان جديد. بيتشال بس لو هو قفل الشخص أو مسحه، أو هي سحبت موافقتها. اتعمل: `SEEN_KEEP = None` في `home-agent/farida_places.py` (مفيش حد للعمر)، ونسخة القرص كل 30 دقيقة بالكتير زي ما هي، واختباره `test_never_gone_by_itself`.
