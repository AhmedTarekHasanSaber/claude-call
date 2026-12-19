// The house logbook in English (he said Dec 17: «الكلام اللي فالسجل هوا كمان يبقي انجليزي»): real lines the NAS wrote
// must come out in English from the dictionary alone (no Gemini). Run: node web/tests/i18n_lines_ui.js
const fs = require('fs'), path = require('path');
global.window = global;
const el = { setAttribute() {}, querySelectorAll() { return []; }, childNodes: [] };
global.document = { documentElement: el, body: el, readyState: 'complete', addEventListener() {}, createTreeWalker() { return { nextNode() { return null; } }; } };
global.NodeFilter = { SHOW_TEXT: 4, SHOW_ELEMENT: 1 }; global.MutationObserver = function () { this.observe = () => {}; };
global.localStorage = { s: { lang: 'en' }, getItem(k) { return this.s[k] ?? null; }, setItem(k, v) { this.s[k] = v; } };
const app = path.join(__dirname, '..', 'app');
eval(fs.readFileSync(path.join(app, 'i18n.js'), 'utf8') + '\n' + fs.readFileSync(path.join(app, 'en.js'), 'utf8'));
window.I18N.AI.ask = () => {};
const LINES = [
"صاحبها · 4 صور · فاكرة 3 حاجة عنه · آخر مرة شافته Saturday 14:38", "فريدة تعرف 2 (دوس تاني عشان تحدّث)", "بص للتابلت دلوقتي: في خلال ٣ دقايق هتحفظ وشّك", "✓ فريدة هتنساه",
"Mac-Air بيسحب نت جامد: 170 ميجا في آخر ربع ساعة (حوالي 1.5 ميجابت في الثانية)، ده 27 أضعاف العادي بتاعه. أكتر حاجة: Claude 145 ميجا. لو انت عارف قولّي أو اقفل المكالمة، ومش هكلمك عليه تاني ست ساعات.",
"Guest-HP بيسحب نت جامد: 137 ميجا في آخر ربع ساعة (حوالي 1.2 ميجابت في الثانية). أكتر حاجة: Google (حاجات تانية) 69 ميجا، WhatsApp 43 ميجا. لو انت عارف قولّي أو اقفل المكالمة، ومش هكلمك عليه تاني ست ساعات.",
"مراقبة Home AI Brain",
"مراجعة الـ connectivity",
"مراقب Home AI Brain",
"فحص الـ NAS",
"3 حاجات في النت",
"آخر فحص 15/12 00:30",
"أيوه اعملها",
"Dynabook استهلك النهارده لحد دلوقتي 2.3 جيجا، والطبيعي بتاعه حوالي 800 ميجا في اليوم (متوسط آخر 7 أيام)، يعني 2.9 أضعاف. أكتر حاجة: Claude 1.2 جيجا.",
"إضافات الـ Dynabook","Elephant-Goldfish و Superpowers","الوظايف","نقل TarekAIBrain","ملخص الصبح",
"لغة التطبيق بقت الإنجليزي",
"حركة على Outdoor (74 ثانية)",
"حركة على Indoor وOutdoor (60 ثانية)",
"خط الـ 140 جيجا فصل",
"Mac-Air سحب 170 ميجا في ربع ساعة (Claude 145 ميجا)",
"الـ NAS اتحدّث لنسخة جديدة",
"اتعرف إيه هي: Zenlayer (مش واضح)",
"ChatGPT رجع على كل البيت",
"Guest-HP سحب 137 ميجا في ربع ساعة (Google (حاجات تانية) 69 ميجا، WhatsApp 43 ميجا)",
"اتحلت: في كليبات مش بتشتغل على التلفزيون",
"في كليبات مش بتشتغل على التلفزيون",
"اتعرف إيه هي: M247 (سيرفر VPN غالباً)",
"Phone-S24 سحب 315 ميجا في ربع ساعة (مش معروف (M247-LTD-London) 315 ميجا)",
"خط الـ 225 جيجا رجع شغال",
"النور قطع 2 دقيقة",
"اتعرف إيه هي: NET-162-141-119-0-24 (مش واضح)، CDN77 (شبكة توزيع محتوى)، Zenlayer (سيرفر في أمريكا)",
"المكتب راح لـ90 سم",
"المكتب راح لـ106.5 سم",
"المكتب راح لـالوصول",
"التلفزيون رجع على الشبكة بعد 27 دقيقة",
"اتحلت: التلفزيون مش على الشبكة",
"التلفزيون مش على الشبكة",
"التلفزيون فصل من الشبكة",
"كليبات الحركة على التلفزيون كانت اتقفلت من غيرك، رجّعتها تشتغل",
"اتعرف إيه هي: Lasheen Muhammad على اتصالات (مش واضح)",
"NAS-Server سحب 406 ميجا في ربع ساعة (Amazon / AWS (مواقع كتير) 396 ميجا، Microsoft (حاجات تانية) 53 ميجا)",
"النور قطع 1 ساعة و5 دقيقة",
"لغة التطبيق بقت العربي",
"المكتب راح لـالشغل",
"فريدة اتنزّلت على التابلت (نسخة 1)",
"فريدة اتحدّثت على التابلت لنسخة 2",
"فريدة بقت صاحبة التابلت",
"التابلت متوصّل بالـ NAS بس مش مسموحلي أكلّمه. على التابلت دوس «السماح» على رسالة تصحيح USB، ولو مفيش رسالة: الإعدادات، النظام والتحديثات، خيارات المطور، وشغّل «تصحيح USB» و«السماح بتصحيح ADB في وضع الشحن فقط». وأنا هحاول تاني لوحدي.",
"على التابلت ظهرت رسالة «السماح بتصحيح USB؟». دوس «السماح دايمًا من الكمبيوتر ده» وبعدين «موافق»، وأنا هنزّل فريدة لوحدي.",
"حاولت أنزّل فريدة على التابلت وهواوي وقّفت التثبيت. بص على شاشة التابلت: لو بيسألك تثبّت دوس «تثبيت»، ولو بيقول «الوضع النقي» اقفل «الحماية المحسّنة» من الإعدادات، النظام والتحديثات، الوضع النقي. وأنا هجرّب تاني لوحدي بعد ربع ساعة."
];
const errs = [];
for (const l of LINES) { const t = window.I18N.tr(l); if (/[\u0600-\u06FF]/.test(t)) errs.push('not English: ' + l); }
const want = { 'حركة على Indoor وOutdoor (60 ثانية)': 'Motion on Indoor and Outdoor (60 s)', 'خط الـ 140 جيجا فصل': 'The 140 GB line went down',
  'فريدة اتنزّلت على التابلت (نسخة 1)': 'Farida was installed on the tablet (build 1)' };
for (const [a, b] of Object.entries(want)) if (window.I18N.tr(a) !== b) errs.push(a + ' => ' + window.I18N.tr(a));
console.log(errs.length ? errs.join('\n') : 'no errors');
