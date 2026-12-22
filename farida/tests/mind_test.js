"use strict";
// node mind_test.js: mind.js's core (MindCore): her facts about someone (her own notes + what the NAS learned, no
// repeats, without what he removed), the lines she gets about whoever is in front (facts, bond, things to ask, how long
// they've known each other), her personality and the house in her prompt, when her ears keep what they hear (home only,
// not at night, not silent), and how a talk's transcript is put together from the voice's word chunks. Prints "no errors".
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = fs.readFileSync(path.join(__dirname, "..", "app", "src", "main", "assets", "mind.js"), "utf8");
const ctx = { globalThis: null, Math, Date, JSON, console, Object, String }; ctx.globalThis = ctx; vm.createContext(ctx); vm.runInContext(SRC, ctx);
const C = ctx.MindCore;
let fails = 0;
const ok = (c, w) => { if (!c) { fails++; console.log("FAIL: " + w); } };

ok(C.same("بيحب القهوة من غير سكر", "بيحب القهوه من غير سكر"), "same: ة / ه");
ok(C.same("بيحب القهوة", "بيحب القهوة من غير سكر"), "same: one inside the other");
ok(!C.same("بيحب الشاي", "بيحب القهوة"), "not the same: tea / coffee");
ok(!C.same("", "x"), "empty is nothing");

const m = { facts: ["عنده اجتماع مهم يوم الخميس", "بيحب الكشري"], bond: ["بيحب الهزار"], ask: ["عمل إيه في الاجتماع"], talks: 12, mins: 40.4,
  first: Math.floor(Date.now() / 1000) - 3 * 86400 - 60 };
let f = C.facts(["بيحب الكشري", "بيحب الشاي بالنعناع"], m, ["بيحب الشاي بالنعناع"]);
ok(JSON.stringify(f) === JSON.stringify(["عنده اجتماع مهم يوم الخميس", "بيحب الكشري"]), "facts: merged, no repeats, minus what he removed: " + JSON.stringify(f));
f = C.facts(["بيحب الكشري"], null, []);
ok(f.length === 1, "facts: her notes alone when the NAS has nothing");

let l = C.about("سامي تجربة", ["بيحب الكشري"], m, [], Date.now());
ok(l[0] === "حاجات تعرفيها عن سامي تجربة: عنده اجتماع مهم يوم الخميس؛ بيحب الكشري", "about: facts line: " + l[0]);
ok(/^إزاي إنتي مع سامي تجربة/.test(l[1]) && /بيحب الهزار/.test(l[1]), "about: bond line");
ok(/عمل إيه في الاجتماع/.test(l[2]), "about: something to ask");
ok(/اتكلمتوا ١٢ مرة \(حوالي ٤٠ دقيقة\) من ٣ أيام/.test(l[3]), "about: how long they know each other: " + l[3]);
l = C.about("ضيف", [], null, [], Date.now());
ok(l.length === 0, "about: nothing known = no lines");
ok(C.rel({ talks: 1, mins: 0.5, first: Math.floor(Date.now() / 1000) }, Date.now()) === "إنتوا اتكلمتوا مرة واحدة من النهارده", "rel: the first talk");

let n = C.note({ self: ["بقيت بحب أشجّعه قبل الشغل"], house: ["العيلة بتتغدى سوا يوم الجمعة"] });
ok(/شخصيتك اللي اتكونت/.test(n) && /بقيت بحب أشجّعه/.test(n) && /العيلة بتتغدى/.test(n), "note: her personality and the house");
ok(C.note({ self: [], house: [] }) === "" && C.note(null) === "", "note: nothing yet = nothing");
ok(/دروس اتعلمتيها/.test(C.note({ lessons: ["درس: لما طفل يقول العبي معايا العبي"] })) && /لما طفل/.test(C.note({ lessons: ["درس: لما طفل يقول العبي معايا العبي"] })), "note: the lessons of her reviewed talks (Dec 22)");

ok(C.keep({ home: true, silent: false, night: false }), "keep: at home by day");
ok(!C.keep({ home: false, silent: false, night: false }), "keep: never at work");
ok(!C.keep({ home: true, silent: true, night: false }), "keep: never while «شششش» holds her");
ok(!C.keep({ home: true, silent: false, night: true }), "keep: never at night");

const tr = [];
C.addLine(tr, "he", "يا فريدة ", 1000); C.addLine(tr, "he", "عاملة إيه", 1500);
C.addLine(tr, "she", "الحمد لله ", 2500); C.addLine(tr, "she", "وإنت؟", 2700);
C.addLine(tr, "he", "تمام", 9000); C.addLine(tr, "he", "   ", 9100);
ok(tr.length === 3 && tr[0].t === "يا فريدة عاملة إيه" && tr[1].t === "الحمد لله وإنت؟" && tr[2].t.trim() === "تمام", "addLine: chunks joined per speaker: " + JSON.stringify(tr));
C.addLine(tr, "he", "كمان", 20000);
ok(tr.length === 4, "addLine: a long pause starts a new line");
ok(JSON.stringify(C.gone({ gone: [{ pid: "p1", t: "x" }, { pid: "p2", t: "y" }] }, "p1")) === '["x"]', "gone: his removals for one person");

console.log(fails ? fails + " errors" : "no errors");
process.exit(fails ? 1 : 0);
