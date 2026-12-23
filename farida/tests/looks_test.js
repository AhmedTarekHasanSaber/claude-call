// node farida/tests/looks_test.js: what is asked of her face, understood on the tablet itself (looks.js, Dec 23): Google's voice
// broke its whole session when it wanted a tool for her face, so the tablet does the look and Google is only told so.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), A = path.join(__dirname, "..", "app", "src", "main", "assets");
const c = vm.createContext({}); c.window = c; vm.runInContext(fs.readFileSync(path.join(A, "looks.js"), "utf8"), c, { filename: "looks.js" });
const L = c.FaridaLooks, bad = []; let n = 0;
const is = (t, want, last) => { n++; const r = L.of(t, last), got = r ? r.style + (r.ask ? "" : "~") : "-"; if (got !== want) bad.push("«" + t + "»" + (last ? " after " + last : "") + ": " + got + ", not " + want); };
// he asks for a look
for (const [w, l] of Object.entries({
  giggle: ["اضحكي", "يا فريدة اضحكي بصوت عالي", "ممكن تضحكي يا فريدة"], wink: ["اغمزي", "اغمزيلي", "تعرفي تغمزي؟"], tongue: ["طلعي لسانك", "طلّعي لسانك يا فريدة", "اطلعي لسانك", "مد لسانك"],
  shy: ["بوسيني", "هاتي بوسة", "عايزة بوسة", "اتكسفي"], love: ["هاتي حضن", "اعملي قلب"], sad: ["ازعلي", "اعملي وش حزين", "عيّطي", "اعملي وش بيعيط", "اعملي وش عياط"], angry: ["اتعصبي", "اعملي وش غضبان"],
  scary: ["خوّفيني", "اعملي وش مرعب", "اعملي وش عفريت"], surprised: ["اتفاجئي", "اعملي وش مستغرب"], happy: ["ابتسمي", "اعملي وش فرحان"], sleepy: ["اعملي وش نعسان", "غمضي عينيكي"],
  bounce: ["نطي"], yawn: ["اتاوبي"], sneeze: ["اعطسي"], dizzy: ["دوخي", "لفي عينيكي"], balloons: ["هاتي بالونات"], fireworks: ["اعملي ألعاب نارية"], rainbow: ["هاتي قوس قزح"], bubbles: ["اعملي فقاعات"],
  confetti: ["اعملي كونفيتي", "ارمي ورق ملون"], music: ["اعملي موسيقى"], rain: ["نزلي مطر"], snow: ["نزلي تلج"], stars: ["اعملي نجوم"], party: ["رقصيني", "ارقصي", "طب ارقصي", "تقدري ترقصي؟"], copy: ["قلّديني"], curious: ["بصي فوق"], cute: ["اعملي وش قطة", "ممكن تعملي وش أسد", "اعملي زي الأرنب", "اعملي صوت كلب"],
  funny: ["العبي معايا أشكال بوشك", "العبي معايا اشكال بوشك يا فريدة", "ضحّكيني بقى", "اعملي زي المهرج", "اعملي حركات بعينيكي", "اعملي وش", "اعملي زي الروبوت"],
})) for (const t of l) is(t, w);
// what he says moves her
is("أنا بحبك", "love~"); is("بحبك أوي يا فريدة", "love~"); is("بتحبيني؟", "love~"); is("أنا زعلانة", "sad~"); is("أنا متضايق من الشغل", "sad~"); is("أنا مبسوطة أوي", "joy~");
// «كمان واحدة» right after a look
is("كمان واحدة", "silly", "funny"); is("تاني", "wink", "wink"); is("طب وش تاني", "crazy", "silly"); is("كمان", "-"); is("ههههه تاني تاني", "silly", "funny"); is("ههههه", "-", "funny"); is("نكتة كمان", "-", "funny"); is("ارسمي واحدة كمان", "-", "funny"); is("كمان شوية هنمشي", "-", "funny");
// not her face
for (const t of ["ارسميلي وش قطة", "ارسمي قلب", "صوريني وأنا بضحك", "خدي صورة", "عيني بتوجعني", "قولي نكتة تضحك", "إنتي زعلانة مني؟", "هو زعلان ليه؟", "شغلي بالونات على التلفزيون", "هات المفتاح وإنت طالع", "الجو حلو أوي", "ازاي اعمل بيتزا",
  "بلاش وش حزين", "نامي بقى", "الكلب بيقول ايه", "وريني الساعة", "قولي لياسمينا تشغل قرآن", "العبي معايا استغماية", "نلعب حجرة ورقة مقص", "كنت بناديكي بس", "هو صوت الاسد اسمه ايه", "ازاي قوس قزح بيتكون", "اشكال هندسية ايه هي", "ايه تعبيرات الصيف", "اعملي تعبير عن الام", "هاتي تعبير عن النظافة", "انا مش مبسوط", "انا مش فرحانة خالص", "انا مش زعلان", "انا مش بحبك", "غسلت بوشك ولا لأ", "الماية جت بوشك", "شغلي مزيكا", "", "يا فريدة"]) is(t, "-");
// every look is one her page can really do (talk.js FACES, face.js moods, fx.js moves)
// said to somebody else, or about something: not her face (Dec 23, build 69)
for (const t of ["الواد عيط طول الليل", "ازعل منك لو ما جيتيش", "اعملي زي ما قلتلك", "ضحكتك حلوة يا بنتي", "ارقص يا واد في الفرح", "نط من على السرير تاني وشوف", "غمضي عينيك ونام", "غمضي عينك وعدي لعشرة", "نرقص في الفرح يوم الخميس", "ده زي القرد", "الكود فيه بج زي الفار", "شكل الحصان في العربية دي", "الراجل ده ضحكني أوي", "ضحكني الموقف ده", "ده وش غضبان", "هات بوسة للولد", "وريني النجوم في الضهر", "اضحكي يا بنتي", "اعملي وش حلو يا سلمى"]) { n++; const l = L.of(t); if (l && l.ask) bad.push("not for her face: «" + t + "» " + l.style); }
for (const [t, st] of [["اعملي وش قرد", "cute"], ["وش قطة", "cute"], ["عايز وش أرنب", "cute"], ["زي القرد", "cute"], ["يا فريدة اعملي زي الأسد", "cute"], ["غمضي عينك", "sleepy"], ["ضحكيني", "funny"], ["ضحكني يا فريدة", "funny"], ["عيطي", "sad"], ["ازعلي", "sad"], ["يلا ازعل", "sad"], ["هاتي بوسة", "shy"], ["ارقصي", "party"], ["اضحكي يا فريدة", ""], ["اعملي وش حلو يا قمر", ""]]) { n++; const l = L.of(t); if (!l || !l.ask || (st && l.style !== st)) bad.push("still her face: «" + t + "» " + (l ? l.style : "-")); }
const src = (f) => fs.readFileSync(path.join(A, f), "utf8"), talk = src("talk.js"), face = src("face.js"), fx = src("fx.js");
const runs = talk.slice(talk.indexOf("  const FACES = {"), talk.indexOf("  };", talk.indexOf("  const FACES = {")));
for (const s of L.styles) { n++; if (!new RegExp("\\b" + s + ": \\[").test(runs) && !new RegExp("\\b" + s + "\\b\\s*[:(\"]").test(face) && !new RegExp("\\b" + s + "\\b\\s*[:(\"]").test(fx)) bad.push("no page knows the look «" + s + "»"); }
n++; if (!/إنتي بتضحكي/.test(L.note(L.of("اضحكي"))) || !/إنتي زعلانة/.test(L.note(L.of("اعملي وش زعلان"))) || !/لوحده/.test(L.note(L.of("اغمزي"))) || !/نكتة/.test(L.note(L.of("ضحكيني"))) || !/حاسس/.test(L.note(L.of("أنا زعلانة"))) || L.note(null) !== "") bad.push("the line for Google");
for (const b of bad) console.log(" - " + b);
console.log(bad.length ? bad.length + " of " + n + " failed" : "no errors (" + n + " checks)"); process.exit(bad.length ? 1 : 0);
