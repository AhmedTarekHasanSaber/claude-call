# قواعد البيت (كلامه هو، منقول بالحرف من CLAUDE.md)

قاعدة جديدة للجزء ده تتكتب هنا على طول. القواعد العامة في CLAUDE.md بتمشي هنا كمان.

- The house without internet keeps working inside: `/cc/` on the NAS's LAN door, the app talks to it first; inside the
  house nothing goes out (ntfy only when he is away or the phone didn't read it; -diag still goes out).
- ntfy: 250 posts a day per address; `ntfy.publish` counts them and keeps each topic under its share (`ntfy.SPARE`).
- Outside access is Tailscale (phone, NAS, Farida); the outside door `OUT_PORT` 8974 serves /cc/ only.

- The NAS: Python 3.11, ships only *.py, updates itself from GitHub (compile + import check, rollback, rescue copy);
  keep writes off the NVMe (RAM, batched, rare); the HDDs stay idle when nobody watches.

- **ألبوم الصور أهم من راحة الهاردات** (قراره Dec 31: «البوم الصور اهم م الراحه»): الألبوم على `/volume2/Memories`، وشاشة الصور والوشوش يقروا منه عادي. باقي الشغل لسه يسيب الهاردات ترتاح.

- **تنبيه إن الـ NAS وقع = مكالمة، زي ما هو** (قال Dec 31 «شوف المناسب واعمله»): `cc-watch.sh` على الراوتر بيبعته في طابور المكالمات (`-q`)، مش رسالة. ده الاستثناء الوحيد اللي بيعدّي على ntfy والـ NAS واقع، لأنه مش هيقدر يتصل بنفسه. مرة لما يقع ومرة لما يرجع.
