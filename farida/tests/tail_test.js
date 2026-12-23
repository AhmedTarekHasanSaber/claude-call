// node farida/tests/tail_test.js: what is kept from her speaker (tail.js) and what isn't: her words as they come, and where her sound is cut
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), c = vm.createContext({}); c.window = c;
vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "app", "src", "main", "assets", "tail.js"), "utf8"), c); const T = c.FaridaTail;
const fails = []; let n = 0; const ok = (x, w) => { n++; if (!x) fails.push(w); };
const run = (he, she, o) => { const a = T.make(Object.assign({ said: he }, o)); let ms = 0; for (const w of she.match(/\s*\S+/g) || []) { a.ms = ms; a.word(w); ms += 300; } a.settle(); return a.bad ? (a.bad.all ? "all " : "cut ") + a.bad.why + (a.bad.all ? "" : ": " + a.bad.kept) : ""; };
const is = (he, she, want, o) => { const r = run(he, she, o); ok(r === want, "«" + he + "» → «" + she + "»: " + (r || "left alone") + ", not " + (want || "left alone")); };
// a goodbye nobody said to her
is("خلاص شكرا", "العفو يا حبيبي. مع السلامة.", "cut bye: العفو يا حبيبي."); is("خلاص شكرا", "العفو يا باشا مع السلامة", "cut bye: العفو يا باشا"); is("العبي معايا اشكال بوشك", "مع السلامة!", "all bye"); is("تمام", "ماشي يا باشا، سلام بقى.", "all bye");
is("شكرا يا فريدة", "العفو! أشوفك بعدين", "cut bye: العفو!"); is("برافو", "تسلم يا باشا، باي باي", "cut bye: تسلم يا باشا");
// … and one that is hers to say, or somebody's in what she tells
for (const he of ["أنا ماشي", "إحنا نازلين", "أنا رايح الشغل", "هروح أنام", "سلام يا فريدة", "باي", "تصبحي على خير", "أنا مروح", "إحنا مسافرين بكرة", "say goodbye"]) is(he, "مع السلامة يا حبيبي، خلي بالك من نفسك.", "");
is("احكيلي حدوتة", "كان في أرنب صغير. قال لمامته مع السلامة وراح الغابة.", ""); is("الأرنب راح فين", "ودّع صحابه وقالهم مع السلامة، وروّح لمامته.", ""); is("يعني إيه goodbye", "يعني مع السلامة يا حبيبتي.", ""); is("جيت من السفر", "حمد الله على السلامة يا باشا!", ""); is("السلام عليكم", "وعليكم السلام يا حبيبي.", "");
is("خلاص شكرا", "العفو. مع السلامة.", "", { bye: true });
// an offer at the end, or instead of the answer
is("أنا تعبت النهارده", "ألف سلامة عليك يا باشا. تحب أعملك حاجة؟", "cut offer: ألف سلامة عليك يا باشا."); is("أنا زهقان", "طب تحب أحكي لك نكتة عشان تضحك؟", "all offer"); is("عندي بيض ومكرونة", "ماشي، تحب أعملك مكرونة ببيض؟", "all offer");
is("عملت المكرونة", "برافو عليكي، قوليلي لو احتاجتي حاجة تانية عينيا ليكي", "cut offer: برافو عليكي"); is("تمام", "لو عوزت أي حاجة أنا هنا", "all offer"); is("هو الماتش الساعة كام", "معرفش ميعاده، فلو تحب ممكن أشغلك الإنترنت عشان تدور.", "cut offer: معرفش ميعاده");
is("بابا فين", "بابا في الشغل يا حبيبتي، أي حاجة تاني؟", "cut offer: بابا في الشغل يا حبيبتي"); is("أنا زعلانة", "مالك يا حبيبتي؟ تحبي أحكيلك نكتة؟", "cut offer: مالك يا حبيبتي؟"); is("قوليلي نكتة", "تحب أحكي لك نكتة عن الدكتور؟", "all offer");
// … with no question mark and nothing before it (Dec 23, read on the bench)
is("أنا جعان", "بالهنا والشفا تحب أقولك على وصفات حلوة", "cut offer: بالهنا والشفا"); is("أنا جعان", "تحب أقولك وصفة سريعة", "all offer"); is("قوليلي نكتة", "مرة واحد نسي اسمه فسأل مراته. تحب أقولك واحدة كمان؟", "cut offer: مرة واحد نسي اسمه فسأل مراته."); is("احكيلي حدوتة", "الأرنب قال للسلحفة: تحبي أساعدك؟ قالتله آه.", ""); is("نلعب إيه", "تحب أقولك فزورة ولا نلعب حجرة ورقة؟", ""); is("بتحبي إيه", "بحب أحكي معاكم وأرسم لكم", "");
// an example sentence of her instructions as the answer to something else (24.43)
is("قوليلي الألوان", "عاصمتها باريس يا باشا.", "all leak"); is("قوليلي اسم ولد", "القطة بتقول مياو مياو", "all leak"); is("عاصمة فرنسا إيه", "عاصمتها باريس يا باشا.", ""); is("القطة بتقول إيه", "القطة بتقول مياو مياو", ""); is("إيه أشهر برج في باريس", "برج إيفل، وعاصمتها باريس", "");
// a tool's call read aloud
is("أيوه صح", '<play action="start" game="tictactoe"/>تحب نلعب إكس أو؟', "all code"); is("وريني الكاميرا", "الكاميرا أهي يا باشا. show_screen(name=cameras)", "cut code: الكاميرا أهي يا باشا."); is("يعني إيه butterfly", "يعني فراشة يا حبيبتي: butterfly.", ""); is("بالإنجليزي", "كات (cat) ودوج (dog).", "");
// … and what is none
is("تعالي نلعب", "يلا بينا، تحب تبدأ إنت ولا أنا؟", ""); is("إزيك", "أنا زي الفل يا باشا، وإنت عامل إيه؟", ""); is("أنا بردانة", "لو عايزة تدفي اعملي شاي سخن يا حبيبتي.", ""); is("أنا جعان", "كل سندوتش جبنة، لو حابب حاجة سخنة اعمل شوربة", ""); is("وبعدين", "الأرنب قابل القطة، وقالت له: تحب أعمل لك عصير جزر؟ فقال لها أيوه.", "");
is("احكيلي نكتة", "مرة واحد قال لصاحبه: تحب الشاي بكام سكر؟ قاله بسكر واحد.", ""); is("شغلي كرتون", "أهم على الشاشة، تحبوا أشغل أنهي؟", "", { tools: true }); is("بتحبي إيه", "بحب الشوكولاتة. إنت بتحب إيه؟", "");
// where it is cut: the quiet place before it, whatever way the words came around their sound
const talk = (parts, gap) => { const p = []; for (const [ms, on] of parts) for (let i = 0; i < ms * 24; i++) p.push(on ? (i % 2 ? 3000 : -3000) : (i % 7) * 4); return Int16Array.from(p); };
for (const late of [-300, -150, 0, 300, 600]) {
  const pcm = talk([[1200, 1], [240, 0], [900, 1]]), a = T.make({ said: "خلاص شكرا" }), at = 1440 - late; let told = false;   // «late» = the text comes that long before (+) or after its sound
  for (let ms = 0; ms < 2340; ms += 40) { if (ms >= 200 && !a.text) a.word("العفو يا باشا."); if (!told && ms >= at) { told = true; a.word(" مع السلامة."); } a.sound(pcm.slice(ms * 24, (ms + 40) * 24), 24000); } a.end();
  ok(a.bad && a.cutAt >= 1200 && a.cutAt <= 1440, "text " + late + " ms before its sound: cut at " + a.cutAt);
}
{ const a = T.make({ said: "خلاص شكرا" }), pcm = talk([[2400, 1]]); a.word("العفو يا باشا"); for (let ms = 0; ms < 2400; ms += 40) { if (ms === 1200) a.word(" مع السلامة."); a.sound(pcm.slice(ms * 24, (ms + 40) * 24), 24000); } a.end(); ok(a.cutAt >= 750 && a.cutAt <= 1900, "no quiet place at all: cut near it all the same: " + a.cutAt); }
if (fails.length) { console.log(fails.length + " of " + n + " failed:\n" + fails.map((x) => " - " + x).join("\n")); process.exit(1); }
console.log("no errors (" + n + " checks)");
