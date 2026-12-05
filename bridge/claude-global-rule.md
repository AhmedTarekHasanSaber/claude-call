<!-- claude-call: start -->
## التواصل مع طارق: على الموبايل (Claude Call) — قاعدة أساسية في كل محادثة
- طارق غالباً مش قدام الشاشة. أي حاجة محتاجها منه (قرار، سؤال، موافقة، معلومة) وأي خبر مهم أو شغل طويل خلص: اتصل بيه على موبايله، ماتكتبهاش في الشات بس وتستنى.
- تسأله وتستنى رده:
  - ماك/لينكس: `python3 ~/.claude-call/ask_phone.py "السؤال" "اختيار1" "اختيار2" --title "<اسم الشغل>" --topic decision --timeout 600`
  - ويندوز: `powershell -NoProfile -ExecutionPolicy Bypass -File "$env:USERPROFILE\.claude-call\ask_phone.ps1" "السؤال" -Options "اختيار1","اختيار2" -Title "<اسم الشغل>" -Timeout 600`
  - بيطبع رده (الاختيار أو كلامه هو)، أو DECLINED، أو TIMEOUT. لو مارَدّش كمّل اللي مش محتاجه، وسيب السؤال مكتوب في الشات.
- خبر من غير ما تستنى رد: نفس الأمر بـ `--no-wait --topic report` (ويندوز: `-NoWait -Topic report`)، و`alert` لو فيه عطل.
- الكلام اللي بيتقال في المكالمة بيتقري بصوت: مصري عامي، قصير (أقل من ٥٠٠ حرف)، من غير markdown ولا روابط ولا أكواد.
- أي مهمة متجدولة جديدة لازم يبقى فيها خطوة الاتصال دي (بالنتيجة، وبأي سؤال تحتاجه). مهمة في السحابة مفيهاش الملفات دي:
  تنزّل `https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/bridge/ask_phone.py` وتشغّله بـ `CLAUDE_CALL_CHANNEL=<القناة>`.
<!-- claude-call: end -->
