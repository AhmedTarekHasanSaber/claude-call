# مساعد البيت (Claude على الـ NAS)

بتكلّم البيت من التليفون: «ريستارت الراوتر»، «مين أكتر جهاز سحب نت النهارده؟»، «قول أهلاً في السماعة»، «اقفل الماك»...
الطلب بيروح للـ NAS متوقّع بمفتاح سري. Claude Code بينفّذه هناك، وبعدين بيتصل بيك يقولك النتيجة.
أي حاجة بتغيّر أو بتمسح أو بتعمل ريستارت، بيرن عليك الأول تقول «أيوه».

## التسطيب على UGREEN DXP4800 Plus
1. **SSH على الـ NAS:** من UGOS افتح Control Panel، وبعدين Terminal، وفعّل SSH.
2. من الماك:
   ```bash
   ssh <user>@192.168.3.123
   sudo -i
   cd /volume1/docker && git clone https://github.com/AhmedTarekHasanSaber/claude-call && cd claude-call/home-agent
   cp .env.example .env && nano .env
   ```
   - السطور الـ 3 الأولى من التطبيق: الإعدادات، ثم مساعد البيت، ثم «انسخ إعدادات الـ NAS».
   - التوكن: على الماك شغّل `claude setup-token` وحط الناتج في `CLAUDE_CODE_OAUTH_TOKEN`.
3. شغّل وشوف المفتاح العام:
   ```bash
   docker compose up -d --build
   docker logs claude-home | grep ssh-ed25519
   ```
4. **إدّي المساعد صلاحية على الأجهزة.** حط المفتاح العام ده (سطر واحد) في:
   - **الراوتر ASUS RT-AC68U:** من Administration، ثم System، خلّي Enable SSH = LAN only، والصق المفتاح في Authorized Keys.
   - **الـ NAS نفسه:** في `/root/.ssh/authorized_keys`.
   - **الماك:** System Settings، ثم General، ثم Sharing، وشغّل Remote Login. بعدين ضيف المفتاح في `~/.ssh/authorized_keys`.
   - **الـ Dynabook (ويندوز):** من Settings، ثم Optional features، سطّب OpenSSH Server وشغّل الخدمة. بعدين ضيف المفتاح في `C:\ProgramData\ssh\administrators_authorized_keys`.
5. عدّل أسماء المستخدمين والعناوين في `data/ssh/config` (فيها `CHANGE_ME`)، وبعدين `docker restart claude-home`.
6. **الاستهلاك اليومي:** فعّل Traffic Analyzer في الراوتر (Traffic Analyzer، ثم Statistic، ثم Enable).

## الأمان
- من غير المفتاح السري محدش يقدر يبعت أوامر حتى لو عرف القناة.
- الأوامر اللي بتقرا بس (ping، `nvram get`، قراية الـ logs) بتتنفذ على طول.
- غير كده لازم موافقتك بالتليفون في خلال 3 دقايق، وإلا الأمر بيترفض.
- لو حسيت إن المفتاح اتسرّب: من التطبيق اختار «غيّر مفتاح البيت»، وبعدين حدّث `.env` واعمل `docker compose up -d`.
