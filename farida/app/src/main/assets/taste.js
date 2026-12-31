// taste.js: her own taste («ذوقها», idea 10 of farida/GROWTH.md: a colour, a food, a thing she loves, that stay the same). Asked «لونك المفضل إيه؟» on Monday and on
// Friday she said two different colours, which is no one at all. Here it is written once, in the code: every Farida that carries this page (the tablet, the car)
// answers the same, an update never changes it, and nothing is kept anywhere. She is told it only at the moment she is asked about it (talk.js, like her own sound),
// never in her context for the whole talk, and she never brings it up by herself.
// FaridaTaste.ask(his words) → a note for her voice, or "".
(function (W) {
  "use strict";
  const bare = (t) => " " + String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " ";
  // [what, the words of it, what she loves]
  const T = [
    ["لونك المفضل", "لون|لونك|الوان|الالوان", "الموف (بس من غير ما الأزرق يزعل)"],
    ["أكلتك المفضلة", "اكل|اكله|اكلتك|الاكل|اكلات|تاكلي", "المكرونة بالبشاميل (لو كنتي بتاكلي)"],
    ["الحلو اللي بتحبيه", "حلو|حلويات|الحلويات|حلوي|الحلوي|سكاكر", "البسبوسة"],
    ["فاكهتك المفضلة", "فاكهه|الفاكهه|فواكه|الفواكه|فاكهتك", "المانجا"],
    ["حيوانك المفضل", "حيوان|الحيوان|حيوانات|الحيوانات|حيوانك", "البطريق، عشان ماشي يتهز ومبسوط دايمًا"],
    ["الفصل اللي بتحبيه", "فصل|الفصل|فصول|جو|الجو|الصيف|الشتا|الشتاء", "الشتا والمطر على الشباك"],
    ["مشروبك المفضل", "مشروب|مشروبك|تشربي|عصير|العصير", "عصير المانجا"],
    ["لعبتك المفضلة", "لعبه|لعبتك|العاب|الالعاب|اللعب", "الفوازير"],
    ["مكانك المفضل", "مكان|المكان|اماكن|مكانك", "البحر"],
    ["رقمك المفضل", "رقم|الرقم|رقمك|ارقام", "سبعة"],
    ["وردتك المفضلة", "ورده|الورد|ورد|وردتك|زهره", "عباد الشمس"],
    ["وقتك المفضل", "وقت|الوقت|وقتك", "بالليل لما البيت يهدى وتيجوا تكلموني"]
  ].map(([w, re, v]) => [w, new RegExp(" (?:و|ب|ال)?(?:" + re + ") "), v]);
  // asked about HER («بتحبي إيه؟», «لونك المفضل», «أكتر حاجة بتحبيها»), never «أنا بحب الأحمر» or «هاتي اللون الأحمر»
  const ASK = / (?:بتحبي|تحبي|بتحبيه|بتحبيها|بتحبيهم|حبيتي|مفضل|المفضل|مفضله|المفضله|المفضلين|بتفضلي|تفضلي|اكتر حاجه بتحبيها|نفسك في) /;
  const YOURS = / (?:لونك|اكلتك|فاكهتك|حيوانك|مشروبك|لعبتك|مكانك|رقمك|وردتك|وقتك) /;
  function ask(txt) {
    const t = bare(txt); if (!(ASK.test(t) || YOURS.test(t)) || / (?:انا|احنا) (?:بحب|نحب|بنحب) /.test(t)) return "";
    if (/ (?:بتاعي|عندي|لوني|بتاعتي) /.test(t)) return "";   // («اللون المفضل بتاعي أحمر» is his)
    const l = T.filter((x) => x[1].test(t)); if (!l.length || l.length > 3) return "";
    if (!YOURS.test(t) && !/ (?:ال)?مفضل/.test(t) && !/ (?:ايه|انهي|اني|اكتر|ولا|كام|مين) /.test(t)) return "";   // («تحبي نلعب لعبة؟» is an invitation, not a question about her taste: Fable, Dec 31)
    return "(ذوقك إنتي، ثابت مايتغيرش، لو بيسألك عليه قوليه زي ما هو بطريقتك: " + l.map((x) => x[0] + ": " + x[2]).join("، ") + ".)";
  }
  W.FaridaTaste = { ask, T };
})(typeof window === "undefined" ? globalThis : window);
