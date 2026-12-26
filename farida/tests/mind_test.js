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
// build 124: birthdays, ages and how one talks with that age
{ const now = new Date(2026, 11, 26, 23, 30).getTime(), B = (d) => C.bday(d, now), j = (x) => JSON.stringify(x);
  ok(j(B("2017-03-05")) === j({ age: 9, days: 69, turns: 10, on: "5 مارس" }), "9, ten in 69 days: " + j(B("2017-03-05"))); ok(B("2017-12-26").days === 0 && B("2017-12-26").age === 9, "today"); ok(B("12-28").age === null && B("12-28").days === 2, "no year said"); ok(B("2016-02-29").days === 65, "29 February"); ok(B("") === null && B("x") === null, "no date");
  ok(/مريم عندها 9 سنين/.test(C.ageLine("مريم", "2017-03-05", 1, now)) && !/عيد ميلاد/.test(C.ageLine("مريم", "2017-03-05", 1, now)) && /زي صاحبتها/.test(C.ageLine("مريم", "2017-03-05", 1, now)), "her age and how: " + C.ageLine("مريم", "2017-03-05", 1, now));
  ok(/وعيد ميلاده بعد يومين وهيكمل 5 سنين/.test(C.ageLine("كريم", "2021-12-28", 0, now)) && /كلمات سهلة/.test(C.ageLine("كريم", "2021-12-28", 0, now)), "near: " + C.ageLine("كريم", "2021-12-28", 0, now)); ok(/النهارده عيد ميلادها، كمّلت 7 سنين/.test(C.ageLine("هدى", "2019-12-26", 1, now)), "today: " + C.ageLine("هدى", "2019-12-26", 1, now));
  ok(C.ageLine("سامي", "1980-05-01", 0, now) === "سامي عنده 46 سنة", "a grown-up: his age, no lesson in how: " + C.ageLine("سامي", "1980-05-01", 0, now)); ok(C.ageLine("سامي", "05-01", 0, now) === "" && /^سامي وعيد ميلاده بكرة$/.test(C.ageLine("سامي", "12-27", 0, now)), "no year, far / near: " + C.ageLine("سامي", "12-27", 0, now)); ok(C.ageLine("x", "", 0, now) === "", "nobody said: not a word");
  const l = C.days({ a: "2017-03-05", b: "12-28", gone: "2000-01-01" }, (i) => ({ a: "مريم", b: "كريم" })[i] || "", now); ok(l.map((x) => x.n).join() === "كريم,مريم" && C.dayText(l[0]) === "كريم يوم 28 ديسمبر (بعد يومين)", "the nearest first: " + l.map(C.dayText)); for (let a = 0; a < 90; a++) ok(typeof C.style(a, a % 2) === "string" && (a > 17) === !C.style(a, 1), "style " + a); }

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
