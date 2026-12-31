# التلفزيونات وشاشة الصور: الحالة

مكتوبة Dec 31 من الدفتر و`STATUS.md` القديم، مش من تجربة على الأجهزة. اللي يخلّص حاجة يحدّثها هنا.

اقرا كمان: `rules.md`، وبعده `haier.md` أو `lg.md` أو `screensaver.md`.

## شغال دلوقتي
- ‏Haier: المنيو والبرامج والصوت وتكملة Plex (`haier.md`).
- ‏Farida TV: الكاميرات، الكليبات، الوصول، النشرة.
- شاشة الصور من الألبوم، ومراقبة بتصلّح نفسها (`screensaver.md`).
- التلفزيون بيرجع زي ما كان.
- ‏LG: ‏DLNA و`/tv` و`/tv2` (`lg.md`).

## المفتوح
- `/tv2` ما اتجربتش على الشاشة نفسها (`STATUS.md` «Next: test /tv2»).
- توقيت دقيقتين / ربع ساعة محتاج عينه (`screensaver.md`).
- مفيش زرار يرجّع صورة اتخبّت (`screensaver.md`).
- تكملة Prime: لسه بحث بس (`haier.md`).

## ما يتكسرش، والاختبار اللي بيحميه
| القاعدة | الاختبار |
|---|---|
| الكاميرات ما تتفتحش على التلفزيون كتجربة | `LiveTvNeverFromClaude` |
| التلفزيون يرجع زي ما كان | `TvBackAsItWas` |
| شاشة الصور | `PhotosScreensaver` |
| ريستارت الـ NAS ما يفضّيش الألبوم | `test_a_nas_restart_doesnt_blank_the_album` |
| كل الفولدرات بتظهر | `test_every_folder_comes_and_none_is_cut` |
| الـ LG | `LgTvPortal`، `LgTvDlnaDiscovery` |
| النشرة على التلفزيون بطلبه بس | `test_farida_news_tv.py` |

## الخطوة الجاية
تجربة `/tv2` على الـ LG، وبعدها `/` تروح عليها (`STATUS.md`).
