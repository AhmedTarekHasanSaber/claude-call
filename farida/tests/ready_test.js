// node farida/tests/ready_test.js: her word rules are made ready before anybody speaks (ready.js, build 91). Dec 24: on the tablet the first sentence after
// each start of hers waited 1.2-1.5 s for them, the second half a second. Here: every rule of the moves is made, once, in its own small step; the sentences it uses
// ask for nothing and mean nothing to any rule; what she keeps in mind stays; it goes on, in small steps, while somebody talks with her, and it comes to an end.
"use strict"; process.env.TZ = "Africa/Cairo";
const fs = require("fs"), path = require("path"), vm = require("vm"), A = path.join(__dirname, "..", "app", "src", "main", "assets"), bad = []; let n = 0;
const ok = (x, t) => { n++; if (!x) bad.push(t); }, src = (f) => fs.readFileSync(path.join(A, f), "utf8");
function world(files) {
  const store = {}, el = () => ({ style: {}, appendChild() {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, addEventListener() {}, querySelector() { return null; } }), later = [], logs = [];
  const c = vm.createContext({ console: { log: (x) => logs.push(String(x)), warn() {}, error() {} }, Intl, localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem() {} }, setTimeout: (f, ms) => { later.push([f, ms]); return later.length; }, clearTimeout() {}, setInterval() {}, clearInterval() {}, addEventListener() {},
    document: { addEventListener() {}, createElement: el, getElementById() { return null; }, querySelector() { return null; }, body: el(), head: el(), documentElement: el() } });
  c.window = c; c.performance = { now: () => Number(process.hrtime.bigint()) / 1e6 };
  c.FaridaSongBook = [{ id: "star-ar", lang: "ar", title: "نجمة نجمة إنتي إيه", ask: ["نجمة"], file: "songs/x.ogg", dur: 10, lines: [{ t: 0, e: 1, w: [["نجمة", 0]] }], cues: [] }];
  for (const f of files) vm.runInContext(src(f), c, { filename: f }); return { c, later, logs, store };
}
const FILES = ["looks.js", "plug.js", "prayer.js", "riddles-w.js", "riddles.js", "sure.js", "moves-daily.js", "moves-say.js", "songs.js", "ready.js"].filter((f) => fs.existsSync(path.join(A, f)));
const w = world(FILES), c = w.c, R = c.FaridaReady, M = c.FaridaMovesSay;
ok(R && M && M.one, "ready.js and the moves' rules, one at a time");

// ---- the sentences are nobody's: no rule knows them
const says = [...src("ready.js").match(/SAY = \[([^\]]+)\]/)[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]); ok(says.length >= 3 && says.some((t) => /^[a-z ]+$/i.test(t)), "three sentences at least, one of them English (the browser makes a pattern for each kind of letters)");
for (const t of says) {
  const f = c.FaridaLooks.flat(t);
  ok(c.FaridaLooks.of(t, "", true, false) === null, "no look: " + t); ok(M.topic(f, true) === null && M.ask(f) === null && !M.hersay(t), "no move: " + t);
  ok(c.FaridaSure.of(t) === "" && !c.FaridaSure.quiet(t, false) && !c.FaridaSure.callOut(t) && !c.FaridaSure.voice(t) && !c.FaridaSure.house(t), "nothing she knows for certain, no order: " + t);
  ok(!c.FaridaSongs || c.FaridaSongs.asked(t) === null, "no song: " + t);
}

// ---- all the rules, one a step, the same ones she uses afterwards
const l = R.list(), rows = l.filter((x) => /^move /.test(x[0])); ok(rows.length === M.T.length && M.T.length > 80, "a step for each of the " + M.T.length + " rows of moves: " + rows.length);
const before = JSON.stringify(w.store); let k = 0; while (R.step()) k++; ok(R.S.done && R.S.n === R.S.of && k + 1 === R.S.of, "it ends: " + JSON.stringify(R.S)); ok(JSON.stringify(w.store) === before, "nothing of hers is written down by it");
const made = new Set(M.T.map((x, i) => M.one(i))), all = M.rules().filter((r) => made.has(r)); ok(all.length === M.T.length && all.every((r, i) => r === M.one(i)), "her rules are the ones made then, in their order");
ok(/^ready: \d+ word rules in \d+ ms, the longest \d+/.test(w.logs.find((x) => /^ready/.test(x)) || ""), "how long it took goes to her log: " + w.logs.join(" / ")); ok(!R.step(), "and nothing is done twice");
ok(c.FaridaLooks.of("هاتي بوسة", "", false, false).style === "m:kiss" && M.topic(c.FaridaLooks.flat("شفت قطة"), true).style === "m:cat", "she still knows the words");

// ---- by itself, after the start; more slowly while somebody talks with her or makes a sound (never waiting for that to end: his first sentence came sooner than its end, Dec 24 12:28)
{ const x = world(FILES), T = x.c.FaridaReady.S; x.later.splice(0, x.later.length, ...x.later.filter((y) => y[0].name === "go" && y[1] === 1500));   // (the other files' own timers are not this test's)
  ok(x.later.length === 1, "it begins by itself, a little after the start"); x.c.Talk = { S: { state: "open" } };
  const turn = () => { const [f] = x.later.shift(); f(); }; turn(); ok(T.n === 1 && x.later.length === 1 && x.later[0][1] === 60, "somebody talks with her: it goes on, slowly: " + JSON.stringify([T.n, x.later.map((l) => l[1])])); x.c.Talk.S.state = "idle"; x.c.Ears = { speaking: true }; turn(); ok(T.n === 2 && x.later[0][1] === 60, "somebody makes a sound: the same");
  x.c.Ears.speaking = false; turn(); ok(T.n === 3 && x.later[0][1] === 25, "quiet: faster"); let g = 0; while (x.later.length && g++ < 3000) turn(); ok(T.done && !x.later.length, "to its end, and no timer is left: " + JSON.stringify(T)); }
// ---- in her page, after everything else
const html = src("index.html"); ok(html.indexOf('src="ready.js"') > html.indexOf('src="talk.js"') && html.indexOf('src="ready.js"') > html.indexOf('src="moves-say.js"'), "ready.js is loaded after her rules");
console.log(bad.length ? bad.join("\n") + "\n" + bad.length + " of " + n + " wrong" : n + " checks, no errors"); process.exit(bad.length ? 1 : 0);
