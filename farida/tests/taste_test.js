// taste.js (idea 10 of GROWTH.md, Dec 31): her taste is one taste: the same answer each time she is asked, only when she is asked about it
const vm = require("vm"), fs = require("fs"), path = require("path");
const W = {}; W.window = W; vm.createContext(W); vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "app", "src", "main", "assets", "taste.js"), "utf8"), W, { filename: "taste.js" });
const bad = []; let n = 0; const ok = (x, t) => { n++; if (!x) bad.push(t); };
const T = W.FaridaTaste;
for (const [q, w] of [["فريدة لونك المفضل إيه؟", "الموف"], ["بتحبي أنهي حيوان يا فريدة؟", "البطريق"], ["إيه أكتر فاكهة بتحبيها؟", "المانجا"], ["أكلتك المفضلة إيه؟", "البشاميل"], ["بتحبي الصيف ولا الشتا؟", "الشتا"], ["رقمك المفضل كام؟", "سبعة"]])
  ok(T.ask(q).includes(w), "asked «" + q + "»: " + T.ask(q));
ok(T.ask("فريدة لونك المفضل إيه؟") === T.ask("يا فريدة لونك المفضل ايه"), "the same each time");
for (const q of ["تحبي نلعب لعبة؟", "اللون المفضل بتاعي أحمر", "حبيتي اللعبة؟", "أنا بحب اللون الأحمر", "هاتي اللون الأحمر", "الساعة كام", "ارسمي بطريق", "قولي فزورة"]) ok(T.ask(q) === "", "not asked about her: «" + q + "»: " + T.ask(q));
ok(!/[a-z]/i.test(T.T.map((x) => x[0] + x[2]).join("")), "all of it in Arabic");
const src = fs.readFileSync(path.join(__dirname, "..", "app", "src", "main", "assets", "index.html"), "utf8"); ok(/src="taste\.js"/.test(src), "on her page");
const talk = fs.readFileSync(path.join(__dirname, "..", "app", "src", "main", "assets", "talk.js"), "utf8"); ok(/FaridaTaste\.ask\(txt\)[^\n]*know\(m, "taste"\)/.test(talk), "told at the moment of the ask (talk.js), not a context line");
console.log(bad.length ? "FAIL (" + bad.length + " of " + n + ")\n- " + bad.join("\n- ") : "no errors (" + n + " checks)"); process.exit(bad.length ? 1 : 0);
