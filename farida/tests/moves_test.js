// node farida/tests/moves_test.js: her moves (moves.js + its five parts) and the words that start them (moves-say.js), build 78.
// He asked, Dec 23: «لما حد يقولها مثلا هاتي بوسه ترسم شفايف او تعمل مكسوفه و حركات كده كتير جدا مش اقل من ٥٠ حركه مختلفه».
// So: at least 50 different moves, each reached by what people really say; nothing starts on words that are not for her.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), A = path.join(__dirname, "..", "app", "src", "main", "assets");
const PARTS = ["moves.js", "moves-heart.js", "moves-dress.js", "moves-animals.js", "moves-food.js", "moves-play.js"], src = (f) => fs.readFileSync(path.join(A, f), "utf8");
const store = {}; let clock = Date.parse("2026-12-24T15:00:00Z");
const c = vm.createContext({ console, localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } } }); c.window = c;
vm.runInContext("Date.now = () => __now()", Object.assign(c, { __now: () => clock }));
for (const f of ["looks.js", "sure.js", "moves-say.js"]) vm.runInContext(src(f), c, { filename: f });
const names = []; for (const f of PARTS) for (const m of src(f).matchAll(/M\.add\("([a-z]+)", "([^"]+)"/g)) names.push(m[1]);
c.FaridaMoves = { names, list: Object.fromEntries(names.map((n) => [n, {}])) };
const L = c.FaridaLooks, S = c.FaridaMovesSay, bad = []; let n = 0; const ok = (x, t) => { n++; if (!x) bad.push(t); };
const show = (r) => (r ? r.style + (r.ask ? "" : r.topic ? "~~" : "~") + " [" + (r.names || []).join(" ") + "]" : "-");

ok(names.length >= 50 && new Set(names).size === names.length, "50 moves at least, no name twice: " + names.length);
ok(names.every((x) => S.SAID[x]) && Object.keys(S.SAID).every((x) => names.includes(x)), "each move has her words: " + names.filter((x) => !S.SAID[x]) + " / " + Object.keys(S.SAID).filter((x) => !names.includes(x)));
for (const [m, l] of Object.entries(S.SAID)) { const x = l.split("|"); ok(x.length === 2 && x[0] !== x[1] && x.every((y) => y.split(/\s+/).length >= 3 && y.length <= 48 && !/[«»()]/.test(y) && !/بتعاكس|بتحبني|جوازك|مراتك/.test(y)), "two short ones, never one bare word (Google drops it): " + m + " " + l); }
{ const used = new Set(S.T.flatMap((x) => x[0].split(" ")).filter((x) => x[0] !== "@")); ok(names.every((x) => used.has(x)) && [...used].every((x) => names.includes(x)), "each move is started by some words: " + names.filter((x) => !used.has(x)) + " / " + [...used].filter((x) => !names.includes(x))); }

// ---- what people say → the move it starts (at least three ways each)
const SAY = {
  kiss: ["هاتي بوسة", "بوسيني يا فريدة", "عايزة بوسة", "اديني بوسة بقى", "ممكن بوسة؟"], blowkiss: ["ابعتيلي بوسة", "بوسة في الهوا", "ارمي بوسة يا فريدة"], kissrain: ["هاتي بوسات كتير", "بوسيني كتير", "عايزة بوسة كبيرة"],
  shyhide: ["اتكسفي", "خبي وشك", "غطي وشك يا فريدة"], shades: ["البسي النضارة", "البسي نضارة شمس", "خليكي روشة"], hug: ["احضنيني", "هاتي حضن", "عايز حضن كبير", "خديني في حضنك"],
  hearthands: ["اعملي قلب بإيدك", "اعملي قلب", "هاتي قلب", "وريني قلب"], highfive: ["هاتي كفك", "هاي فايف", "اديني خمسة", "اضربي كف يا فريدة"], fistbump: ["هاتي قبضتك", "بونية يا فريدة", "خبطي إيدي"],
  thumbsup: ["اعملي لايك", "وريني صباعك الكبير", "لايك يا فريدة"], clap: ["صقفي", "سقفيلي يا فريدة", "صقفيلنا", "يلا صقفة"], handshake: ["سلمي عليا بإيدك", "هاتي إيدك", "مدي إيدك أسلم عليكي"],
  pat: ["هطبطب عليكي", "بطبطب عليكي أهو", "أطبطب عليكي؟"], tickle: ["هزغزغك", "هدغدغك يا فريدة", "زغزغة زغزغة"], cheeks: ["هقرصك من خدودك", "هاتي خدودك", "أقرصك؟"],
  salute: ["اعملي تعظيم سلام", "اضربي تعظيم سلام", "اعملي زي الظابط", "تحية عسكرية"], cryflood: ["عيطي", "ابكي يا فريدة", "نزلي دموع"], steam: ["اتعصبي", "اتنرفزي", "طلعي دخان من ودانك"],
  ghost: ["اعملي زي العفريت", "خوفيني", "اعملي شبح", "بخ!"], moustache: ["البسي شنب", "اعملي شنب", "اعملي زي جدو"], princess: ["خليكي أميرة", "البسي تاج", "اعملي زي سندريلا"],
  pirate: ["اعملي قرصانة", "خليكي قرصان", "العبي قراصنة"], wizard: ["اعملي سحر", "خليكي ساحرة", "وريني خدعة سحرية"], hero: ["خليكي سوبرمان", "اعملي زي سبايدرمان", "اعملي بطلة خارقة"],
  clown: ["اعملي زي المهرج", "خليكي بلياتشو", "اعملي أراجوز"], robot: ["اعملي زي الروبوت", "اعملي إنسان آلي", "قلدي الروبوت"], chef: ["اطبخيلي حاجة", "خليكي شيف", "اعملي فطيرة"],
  doctor: ["اكشفي عليا", "العبي دكتورة", "خليكي دكتورة", "اسمعي قلبي"], detective: ["خليكي محققة", "اعملي زي كونان", "العبي محقق"], makeup: ["حطي روج", "اتزوقي", "حطي ميكاب"],
  cowboy: ["اعملي كاوبوي", "خليكي كاوبوي", "قلدي الكاوبوي"], astronaut: ["خليكي رائدة فضاء", "اعملي رائد فضاء", "العبي رائد فضا"], pharaoh: ["خليكي فرعونة", "اعملي زي كليوباترا", "البسي زي الفراعنة"],
  sleepcap: ["عدي الخرفان", "البسي طاقية نوم", "عدي خرفان معايا"], cat: ["اعملي قطة", "قلدي القطة", "خليكي قطقوطة", "اعملي وش قطة"], bunny: ["اعملي أرنب", "خليكي أرنوب", "قلدي الأرنب"], lion: ["اعملي أسد", "قلدي الأسد", "اعملي زي الأسد"],
  dog: ["اعملي كلب", "اعملي صوت الكلب", "خليكي كلبوب"], elephant: ["اعملي فيل", "قلدي الفيل", "خليكي فيل"], monkey: ["اعملي قرد", "قلدي القرد", "اعملي زي القرد"], frog: ["اعملي ضفدعة", "قلدي الضفدع", "خليكي ضفدعة"],
  chick: ["اعملي كتكوت", "خليكي كتكوتة", "قلدي الكتكوت"], fish: ["اعملي سمكة", "قلدي السمكة", "خليكي سمكة"], dino: ["اعملي ديناصور", "قلدي الديناصور", "خليكي ديناصور"], unicorn: ["اعملي يونيكورن", "خليكي يونيكورن", "قلدي اليونيكورن"],
  butterfly: ["اعملي فراشة", "خليكي فراشة", "قلدي الفراشة"], bee: ["اعملي نحلة", "خليكي نحلة", "قلدي النحلة"], panda: ["اعملي باندا", "خليكي باندا", "قلدي الباندا"], duck: ["اعملي بطة", "قلدي البطة", "خليكي بطوطة"], sheep: ["اعملي خروف", "قلدي الخروف", "خليكي خروف"],
  pizza: ["كلي بيتزا", "هاتي حتة بيتزا", "اعمليلي بيتزا"], icecream: ["كلي آيس كريم", "هاتي آيس كريم", "اعمليلنا جيلاتي"], juice: ["اشربي عصير", "هاتي عصير", "اعمليلي عصير"], cake: ["طفي الشمع", "هاتي تورتة", "اعمليلي تورتة", "سنة حلوة يا جميل"],
  gum: ["كلي لبان", "اعملي بالونة لبان", "هاتي لبانة"], chili: ["كلي شطة", "كلي فلفل حامي", "هاتي شطة"], popcorn: ["كلي فشار", "هاتي فشار", "اعمليلنا فشار"], toothbrush: ["اغسلي سنانك", "اغسلي أسنانك يا فريدة", "فرشي سنانك"], bath: ["استحمي", "استحمي يا فريدة", "يلا استحمي بقى"],
  gift: ["هاتي هدية", "هاتيلي هدية", "وريني الهدية"], flower: ["هاتي وردة", "اعملي وردة", "هاتيلي ورد"], snowman: ["اعملي راجل تلج", "اعمليلنا رجل تلج", "وريني راجل التلج"], umbrella: ["هاتي الشمسية", "وريني الشمسية", "هاتي شمسية"], lantern: ["هاتي فانوس", "وريني الفانوس", "وحوي يا وحوي"],
  rocket: ["اعملي صاروخ", "اركبي صاروخ", "وريني صاروخ"], car: ["سوقي عربية", "اركبي العربية", "سوقي يا فريدة"], train: ["اعملي صوت القطر", "اركبي القطر", "اعملي قطر"], goal: ["شوطي الكورة", "هاتي جون", "هاتي جول", "العبي كورة"],
  boxing: ["العبي بوكس", "العبي ملاكمة", "خليكي ملاكمة"], weights: ["شيلي حديد", "وريني عضلاتك", "العبي حديد"], disco: ["ارقصي", "رقصيني", "ارقصيلي يا فريدة", "يلا نرقص"], guitar: ["اعزفي جيتار", "اعزفيلي", "العبي جيتار"], tabla: ["طبلي", "طبليلنا يا فريدة", "العبي طبلة"],
  flip: ["اتشقلبي", "اعملي شقلبة", "اتشقلب يا فريدة"], growbig: ["كبري نفسك", "اكبري", "صغري نفسك"], jelly: ["اتهزي", "اعملي زي الجيلي", "هزي نفسك"], melt: ["سيحي", "دوبي يا فريدة", "يلا سيحي"], vanish: ["اختفي", "اختفي يا فريدة", "اختفي واظهري"],
  swing: ["اتمرجحي", "مرجحيني", "اركبي المرجيحة"], jumprope: ["نطي الحبل", "العبي نط الحبل", "نط الحبل يا فريدة"],
};
const asked = new Set();
for (const [m, l] of Object.entries(SAY)) for (const t of l) { const r = L.of(t); ok(r && r.ask && r.names && r.names.includes(m), "«" + t + "» starts " + show(r) + ", not " + m); if (r && r.ask) for (const x of r.names || []) if (x[0] !== "@") asked.add(x); }
ok(asked.size >= 75, "moves reached by asking: " + asked.size);

// ---- what they only speak of: its picture, no line to Google, her answer stays the answer
const TELL = { pizza: ["أنا كلت بيتزا النهارده", "ازاي أعمل بيتزا"], lion: ["شفت أسد في الجنينة", "الأسد بيعمل إيه"], goal: ["كنت بلعب كورة مع صحابي", "محمد صلاح جاب جول"], cake: ["النهارده عيد ميلادي", "بكرة عيد ميلاد ماما"], pharaoh: ["رحنا الأهرامات", "عندي بحث عن الفراعنة"], butterfly: ["في فراشة على الشباك"],
  idea: ["عندي فكرة", "جاتلي فكرة حلوة"], clap: ["أنا نجحت", "خلصت الواجب", "طلعت الأول على الفصل"], pat: ["برافو عليكي يا فريدة", "شطورة يا فريدة"], umbrella: ["الدنيا بتمطر بره"], swing: ["رايحين الملاهي بكرة"], sleepcap: ["مش عارف أنام"], chili: ["الأكل مشطشط أوي", "الشيبسي ده حراق"], gift: ["بابا جابلي هدية"], dino: ["أنا بحب الديناصورات"] };
for (const [m, l] of Object.entries(TELL)) for (const t of l) { const r = L.of(t); ok(r && r.topic && !r.ask && r.names.includes(m), "«" + t + "» shows " + show(r) + ", not " + m); }
// a child's play words mean more than a grown-up's
for (const [t, m] of [["أنا ظابط", "salute"], ["في عفريت تحت السرير", "ghost"], ["عندي عربية صغيرة", "car"], ["أنا أميرة", "princess"], ["ركبت القطر", "train"], ["عايز أروح البحر", "fish"]]) { ok((L.of(t, "", true) || {}).names && L.of(t, "", true).names.includes(m), "a child: «" + t + "» shows " + show(L.of(t, "", true)) + ", not " + m); const g = L.of(t); ok(!g || !(g.names || []).includes(m), "a grown-up: «" + t + "» shows nothing: " + show(g)); }

// Fable's review of build 78: another thing between the verb and the picture is what he really asks for (with «bare» her tools are refused: the timer would never be set)
for (const t of ["اعملي تايمر للكيكة", "اعملي منبه للكورة الساعة تمانية", "هاتي حدوتة الأرنب والسلحفاة", "وريني فيديو قطط", "هاتي أخبار الكورة", "عايز أعرف حركة المرور", "ابعتي لماما رسالة هاتي عصير", "اعملي مكالمة للدكتور", "هاتي رقم بيتزا هت", "وريني صورة قطة", "هاتي كرتون السمكة",
  "هاتي فيلم نيمو", "اعملي قايمة طلبات عصير وبيتزا", "هاتي سعر الآيس كريم", "وريني مواعيد القطر", "هاتي وصفة الكيكة", "وريني عنوان محل الورد", "اعملي سيرش على ديناصورات", "وريني حركة الطيران", "السوق فيه حركة كتير", "هاتي نتيجة الماتش"]) { const r = L.of(t); ok(!r || !r.ask, "«" + t + "» is an order of its own: " + show(r)); }
for (const [t, m] of [["اعملي زي الأسد", "lion"], ["اعملي لنا أرنب", "bunny"], ["هاتي أحلى وردة", "flower"], ["هاتيلي كوباية عصير", "juice"], ["اعملي نفسك قطة", "cat"], ["قلدي صوت القطة", "cat"], ["العبي معايا كورة", "goal"], ["هاتي حتة بيتزا", "pizza"], ["اديني وردة", "flower"], ["هاتي قرصة", "cheeks"], ["اعملي حركة الأسد", "lion"]]) { const r = L.of(t); ok(r && r.ask && r.names.includes(m), "«" + t + "» starts " + show(r) + ", not " + m); }
// two things in one breath: the first is now, the second his words' («هاتي بوسة وبعدين احكيلي حدوتة»)
for (const [t, m] of [["هاتي بوسة وبعدين احكيلي حدوتة قصيرة", "kiss"], ["وبعدين اعملي أرنب", "bunny"], ["بعدين اعملي قطة", "cat"], ["شغلي الكاميرا وبعدين اعملي قطة", ""], ["احكيلي حدوتة وبعدين هاتي بوسة", ""]]) { const r = L.of(t); ok(m ? r && r.ask && r.names.includes(m) : !r || !(r.names || []).length, "«" + t + "» starts " + show(r) + ", not " + (m || "a move")); }
for (const t of ["وريني حركة", "اعملي حركة جديدة", "هاتي حركة تانية", "حركة جديدة يا فريدة", "وريني حركاتك", "اعملي أي حركة"].slice(0, 5)) { const r = L.of(t); ok(r && r.ask && r.style === "m:any", "«" + t + "» = any of them: " + show(r)); }
for (const t of ["عايز واحدة بس فقط", "الأكل فاسد", "بنحل الواجب", "عايزين نحله سوا", "نحل المشكلة دي", "عندي قرصة ناموسة"]) { const r = L.of(t, "", true); ok(!r || !r.names, "«" + t + "» only looks like one: " + show(r)); }

// ---- never: an insult, bad news, the house, homework, somebody else, words that only look like them
for (const t of ["يا ابن الكلب", "يا كلب", "الكلب عضني", "القطة ماتت", "عملنا حادثة بالعربية", "أنا تعبانة ورايحة للدكتور", "الدكتور قال إيه", "عندي وجع في سناني من الآيس كريم", "المحقق سألهم في القتل", "محمد رمضان نزل أغنية", "اطلبي بيتزا", "اطلبيلنا بيتزا", "شغلي فيلم سبايدرمان", "هاتي فيلم سوبرمان", "هاتي كارتون القطة", "افتحي التلفزيون على الماتش", "ارسمي قطة", "ارسميلي أميرة", "صوريني بالنضارة",
  "بلاش عياط", "اطفي النور", "الجو حر أوي النهارده", "الجو حلو", "عسل يا فريدة", "يا عسل", "يا قمر", "دولة قطر فين", "إنتي بطل", "أنا بطل العالم", "الحمام مشغول", "نامي", "تصبحي على خير", "مع السلامة", "اختفى الريموت", "الموبايل اختفى فين", "كل يوم بصحى بدري", "سلمي على ماما", "سلملي على بابا", "ماما بتسلم عليكي", "كلمي بابا", "الساعة كام", "أكبر من كده", "اكبر واحد فينا مين", "بيت كبير", "كبري الصوت",
  "علي الصوت", "وطي الصوت", "هات المفتاح", "اعمل إيه", "أعمل كيكة إزاي", "أنا بعمل الواجب", "وريني الكاميرات", "وريني الساعة", "هاتي الكاميرات", "وريني باب الشقة", "وريني العربية بره", "وريني العربية", "هاتي رقم الدكتور", "هاتي الدكتور", "غنيلي سنة حلوة يا جميل", "وصل بوكس من أمازون", "هاتي الظابط", "العبي معايا", "نلعب حجرة ورقة مقص", "يلا نلعب استغماية", "فكريني بكرة", "فكريني بالدوا", "الواد اتشقلب من على السرير واتعور", "طلعي الصورة", "قولي لبابا يجيب عصير", "ياسمينا شغلي قرآن"]) { const r = L.of(t), a = r && r.ask; ok(!a, "no order: «" + t + "» starts " + show(r)); }
for (const t of ["يا ابن الكلب", "يا كلب", "الكلب عضني", "القطة ماتت", "عملنا حادثة بالعربية", "أنا تعبانة ورايحة للدكتور", "المحقق سألهم في القتل", "محمد رمضان نزل أغنية", "اطلبيلنا بيتزا", "عسل يا فريدة", "يا قمر", "دولة قطر فين", "أنا بطل العالم", "الحمام مشغول", "نامي", "تصبحي على خير", "اختفى الريموت", "الجو حر أوي النهارده", "سلمي على ماما", "الساعة كام", "يا فريدة", "شغلي فيلم سبايدرمان", "هاتي كارتون القطة"]) { const r = L.of(t, "", false); ok(!r, "no picture: «" + t + "» shows " + show(r)); }

// ---- any of them, the next one, the one shown longest ago
for (const t of ["اعملي حركة", "اعملي حركة تانية", "وريني حركة جديدة", "وريني حركاتك", "عايز حركات تضحك", "بتعرفي تعملي إيه بوشك"]) { const r = L.of(t); ok(r && r.ask && (r.style === "m:any" || r.style === "funny"), "any: «" + t + "» " + show(r)); }
ok(L.of("كمان واحدة", "m:kiss").style === "m:kiss" && L.of("كمان واحدة", "m:kiss").more, "«كمان واحدة» after a kiss: the next kiss"); ok(L.of("حركة تانية", "m:pizza").style === "m:any" && L.of("تاني", "m:pizza").not === "pizza", "«تاني» after the pizza: another move"); ok(!L.of("كمان"), "«كمان» with nothing before it");
{
  S.clear(); const kisses = []; for (let i = 0; i < 4; i++) { const x = S.pick(L.of("هاتي بوسة").names); kisses.push(x); S.shown(x); clock += 1000; }
  ok(new Set(kisses).size === 4 && kisses[0] === "kiss", "four kisses, four different ones: " + kisses); ok(S.pick(L.of("هاتي بوسة").names) === "kiss", "then the first again");
  S.clear(); const all = []; for (let i = 0; i < names.length; i++) { const x = S.any(); all.push(x); S.shown(x); clock += 1000; } ok(new Set(all).size === names.length, "any: none twice before all were seen: " + new Set(all).size + " of " + names.length);
  ok(JSON.parse(store.faridaMoves)[all[0]] > 0, "kept on the tablet");
}
// ---- the line for Google: what she is doing, in brackets, one line; an animal's own cry
for (const [m, l] of Object.entries(SAY)) { const r = L.of(l[0]), t = L.note(r, S.pick(r.names)); ok(/^\(وشك بيعملها دلوقتي لوحده/.test(t) && /\)$/.test(t) && !/\n/.test(t) && t.length < 230, "the line for " + m + ": " + t); }
ok(/مياو مياو/.test(L.note(L.of("قلدي القطة"), "cat")) && /الجبنة بتمط/.test(L.note(L.of("كلي بيتزا"), "pizza")) && L.note(L.of("كلي بيتزا"), "pizza") === L.note(L.of("كلي بيتزا"), "pizza") && (S.shown("pizza"), /بتاعتي أنا/.test(L.note(L.of("كلي بيتزا"), "pizza"))) && L.note(L.of("هاتي بوسة"), "").length > 10, "the cat's cry, the pizza's words, a line without a move too");

for (const b of bad) console.log(" - " + b);
console.log(bad.length ? bad.length + " of " + n + " failed" : "no errors (" + n + " checks, " + names.length + " moves, " + asked.size + " of them by asking)"); process.exit(bad.length ? 1 : 0);
