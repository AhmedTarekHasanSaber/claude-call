// node farida/tests/feelings_test.js: her feelings (feel.js, page 50): which feeling is in the words, none where there is none, one at a time with a pause, and only sounds of her own book.
const fs = require("fs"), path = require("path"), vm = require("vm");
const A = path.join(__dirname, "..", "app", "src", "main", "assets"), src = (f) => fs.readFileSync(path.join(A, f), "utf8"); let bad = 0;
const ok = (c, n) => { console.log((c ? "ok  " : "BAD ") + n); if (!c) bad++; };
const added = {}, names = [], plays = [], c = vm.createContext({ console }); c.window = c;
vm.runInContext(src("looks.js"), c); c.FaridaMoves = { names, k: { ctx: {}, C: {}, seg() {}, ease() {}, inOut() {} }, add(n, t, d) { added[n] = d; names.push(n); } }; c.Fx = { play(n, o) { plays.push(n); return true; } };
vm.runInContext(src("feel.js"), c); const F = c.FaridaFeel;
const h = (t) => (F.hers(t) || {}).n || "", g = (t) => (F.his(t) || {}).n || "";
for (const [t, n] of [["هههههه دي حلوة أوي", "laugh"], ["بقى كده؟ زعلت منك!", "angry"], ["أووووف، زهقت من السؤال ده", "bored"], ["يا خبر! بجد؟", "surprise"], ["كسفتني والله", "shy"], ["أنا نعسانة شوية", "sleepy"], ["وأنا كمان بحبك", "love"], ["برافو عليكي!", "proud"], ["ألف سلامة عليك", "sad"], ["خليني أفكر شوية", "think"], ["هقولك سر", "mischief"], ["خضتني!", "scared"], ["مبروك! خبر جميل", "excited"]]) ok(h(t) === n, "hers «" + t + "»: " + n + (h(t) === n ? "" : " but " + h(t)));
for (const t of ["الجو النهارده 20 درجة", "أنا مش زعلانة منك", "مش زهقانة خالص", "بعته للبيت", "صباح الخير يا فندم", "الأهلي كسب اتنين واحد", "الساعة خمسة ونص", "أوضة الأطفال نورها مقفول", "ما خضتنيش ولا حاجة"]) ok(!h(t), "nothing in «" + t + "»" + (h(t) ? " but " + h(t) : ""));
for (const [t, n] of [["إنتي غبية", "angry"], ["إنتي قمر يا فريدة", "shy"], ["ههههههه", "laugh"], ["أنا نجحت النهارده", "excited"], ["أنا متضايق", "sad"]]) ok(g(t) === n, "his «" + t + "»: " + n + (g(t) === n ? "" : " but " + g(t)));
for (const t of ["شغلي النور", "إنتي مش غبية", "الساعة كام؟", "افتحي الكاميرات", "الجو عامل إيه"]) ok(!g(t), "nothing in his «" + t + "»");
ok(names.length === 0 && Object.keys(added).length === 13 && F.NAMES.every((n) => added["f_" + n]), "13 feelings, none among the moves she picks by herself");
let now = 1e6; F.clock = () => now; ok(F.play("laugh") && plays[0] === "f_laugh", "it plays"); ok(!F.play("angry"), "not two on top of each other"); now += 9100; ok(F.play("angry"), "9 s later: another one"); now += 9100; ok(!F.play("angry"), "the same one not so soon"); now += 46000; ok(F.play("angry"), "and later again");
const ids = new Set([...src("sfx-cues.js").matchAll(/\b([a-z]+)\s+[.\d]/g)].map((m) => m[1])), used = Object.values(added).flatMap((d) => (d.snd || "").split(";").map((x) => x.trim().split(" ")[1]).filter(Boolean)); ok(used.length > 5 && used.every((s) => ids.has(s)), "only sounds of her book: " + used.join(" ")); ok(!used.some((s) => /laugh|giggle|cry|sob|gasp|yawn/.test(s)), "no other voice over hers"); ok(Object.values(added).every((d) => d.dur <= 4000), "none longer than 4 s");
ok(/feelSaid\(S\.live\)/.test(src("talk.js")) && /feelHis\(u, txt\)/.test(src("talk.js")) && src("index.html").indexOf('src="feel.js"') > src("index.html").indexOf('src="moves.js"'), "talk.js asks it, after moves.js");
console.log(bad ? bad + " BAD" : "no errors"); process.exit(bad ? 1 : 0);
