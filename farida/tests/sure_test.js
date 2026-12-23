// node farida/tests/sure_test.js: what the tablet knows for certain goes beside his question (sure.js, Dec 23): the time and the
// feasts said right, and one line of what to do for the asks Google's voice kept getting wrong. Everything else gets no line.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), A = path.join(__dirname, "..", "app", "src", "main", "assets");
const el = () => ({ style: {}, appendChild() {}, classList: { add() {} }, setAttribute() {}, querySelector() { return null; } }), c = vm.createContext({ console: { log() {}, warn() {}, error() {} }, Intl, Date, Math, JSON, localStorage: { getItem() { return null; }, setItem() {} }, setInterval() {}, setTimeout() {}, clearTimeout() {}, navigator: {}, addEventListener() {},
  document: { addEventListener() {}, createElement: el, getElementById() { return null; }, querySelector() { return null; }, body: el(), head: el(), documentElement: el() } });
c.window = c; for (const f of ["looks.js", "plug.js", "prayer.js", "sure.js"]) vm.runInContext(fs.readFileSync(path.join(A, f), "utf8"), c, { filename: f });
const S = c.FaridaSure, bad = []; let n = 0; const T0 = new Date(2026, 11, 22, 21, 35);
const has = (t, re, at) => { n++; const l = S.of(t, at || T0); if (re ? !re.test(l) : l) bad.push("«" + t + "»: " + (l || "nothing") + (re ? ", not " + re : ", wanted nothing")); };
// the time, as it is said, to the nearest five minutes, only when it is what he asks
for (const t of ["يا فريدة الساعة كام؟", "هي الساعة كام دلوقتي", "الوقت كام", "طب الساعة كام بقى", "فريدة لو سمحتي الساعة كام"]) has(t, /^\(الساعة دلوقتي تسعة ونص وخمسة بالليل\. قوليهاله كده بالظبط\.\)$/);
has("الساعة كام", /أربعة إلا تلت الضهر|أربعة إلا تلت العصر/, new Date(2026, 11, 23, 15, 41)); has("الساعة كام", /اتناشر بالظبط/, new Date(2026, 11, 23, 0, 0));
has("هو الماتش بكرة الساعة كام؟"); has("الساعة بتاعتي ضاعت"); has("المغرب الساعة كام؟");
// the feasts
has("كام يوم فاضل على رمضان؟", /فاضل على رمضان تمانية وأربعين يوم، يعني يوم الاتنين تمانية فبراير/); has("رمضان إمتى؟", /رمضان تمانية وأربعين يوم/); has("العيد إمتى", /العيد الصغير سبعة وسبعين يوم/);
has("العيد الكبير بعد كام يوم", /العيد الكبير/); has("فاضل كام على راس السنة", /راس السنة عشر أيام، يعني يوم الجمعة أول يناير/); has("رمضان إمتى", /بكرة/, new Date(2027, 1, 7, 12)); has("كام يوم فاضل على رمضان", /إحنا في رمضان، والنهارده/, new Date(2027, 1, 20, 12));
has("رمضان كريم"); has("كل سنة وإنتي طيبة العيد جه");
n++; if (S.days(1) !== "يوم واحد" || S.days(2) !== "يومين" || S.days(3) !== "تلات أيام" || S.days(10) !== "عشر أيام" || S.days(11) !== "حداشر يوم" || S.num(307) !== "تلتمية وسبعة" || S.num(121) !== "مية وواحد وعشرين" || S.num(200) !== "ميتين") bad.push("numbers: " + [1, 2, 3, 10, 11].map(S.days) + " " + [307, 121, 200].map(S.num));
// what kept going wrong
for (const t of ["عيزه العب معاكي لعبه", "تعالي نلعب", "أنا زهقان عايز ألعب", "نلعب مع بعض؟", "العبي معايا"]) has(t, /ابدئي معاه «[^»]+» دلوقتي/);
for (const t of ["نلعب إكس أو", "العب بعيد يا ولد", "كنت بلعب كورة", "بطلي لعب", "العب مع أختك"]) has(t);
n++; { S.reset(); const g = (s) => (S.of("تعالي نلعب", new Date(+T0 + s * 1000)).match(/«[^»]+»/) || [""])[0], a = g(0), b = g(2), d = g(60), e = g(120), f = g(180); if (a !== b || new Set([a, d, e]).size !== 3 || f !== a) bad.push("another game each time, the same one while his words grow: " + [a, b, d, e, f]); }
for (const t of ["فكريني بكرة الصبح أكلم المدرسة", "صحيني الساعة ستة", "اعملي منبه الساعة سبعة"]) has(t, /مابتعرفيش تفكّري حد/); for (const t of ["ابعتي رسالة لأحمد إني هتأخر", "اتصلي بماما"]) has(t, /ولا تتصلي بحد/); has("ابعتي رسالة لياسمينا"); 
has("غنيلي", /غنّي بصوتك/); has("غنيلي أغنية النوم", /نام نام/); has("شغلي أغنية على يوتيوب"); has("غنيلي على يوتيوب شغل");
for (const t of ["دي أختي ليلى", "ده صاحبي كريم", "أنا اسمي نور"]) has(t, /سجّليه عندك بالأداة/); for (const t of ["أنا اسمي إيه؟", "دي أختي زعلانة مني", "ده بابا"]) has(t);
has("افتكري إني بحب القهوة من غير سكر", /احفظي ده/); has("انسي موضوع القهوة", /امسحي ده/); has("نسيت المفتاح"); has("عايزين نتفرج على فيلم كوميدي", /ده طلب للبيت: ابعتيه/); has("شغلي فيلم موانا"); has("الفيلم ده حلو");
for (const t of ["", "يا فريدة", "احكيلي حدوتة", "بابا في الشغل", "الجو عامل إيه", "ارسمي قطة", "اطفي النور", "ازيك"]) has(t);
for (const b of bad) console.log(" - " + b);
console.log(bad.length ? bad.length + " of " + n + " failed" : "no errors (" + n + " checks)"); process.exit(bad.length ? 1 : 0);
