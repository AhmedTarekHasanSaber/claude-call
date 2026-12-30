// riddles-w.js + riddles.js (build 100): always something else. He said, Dec 24 at 22:56: «لما تقوليلها فازوره و تحلها ماتقوليهاش تاني كتير لانها بتزهق . ابقي قولي حجات مختلفه دايما /
// زي فازوره المشط اللي ليه سنان ده اللي قولتيها اكتر من مره».
//   node farida/tests/riddles_test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), A = path.join(__dirname, "..", "app", "src", "main", "assets"), bad = []; let n = 0;
const ok = (x, t) => { n++; if (!x) bad.push(t); return !!x; }, same = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), t + ": " + JSON.stringify(a) + ", wanted " + JSON.stringify(b)), src = (f) => fs.readFileSync(path.join(A, f), "utf8"), MIN = 60000, DAY = 86400000;
const FILES = ["game-pics.js", "riddles-w.js", "riddles.js"], SRC = Object.fromEntries(FILES.concat("sure.js", "games.js", "game-scenes.js", "looks.js").map((f) => [f, src(f)]));
/** a page of hers: disk = what outlives an update, t = the clock */
function page(disk, o) {
  o = o || {}; const W = { console: { log() {}, warn() {}, error() {} }, Intl, clock: o.t || Date.UTC(2026, 11, 25, 9) }; W.window = W; W.setInterval = () => 1; W.clearInterval = W.clearTimeout = () => {}; W.setTimeout = () => 1; const c = vm.createContext(W); W.localStorage = { getItem: (k) => (k in disk ? disk[k] : null), setItem: (k, v) => { disk[k] = String(v); } };
  W.lines = []; W.Talk = { S: { tr: W.lines } }; W.facts = {}; W.FaridaPlug = { clock: () => new Date(W.clock), context: (k, f) => { W.facts[k] = f; }, on() {} }; vm.runInContext("Date.now = () => clock", c); if (o.kg) { W.Faces = { presentIds: () => ["a"] }; W.Mind = { kid: () => ({ g: 1, nick: "", kg: 2 }) }; }
  for (const f of FILES.concat(o.also || [])) vm.runInContext(SRC[f], c, { filename: f }); W.R = W.FaridaRiddles; W.she = (t) => { W.lines.push({ r: "she", t, at: W.clock }); }; W.he = (t) => { W.lines.push({ r: "he", t, at: W.clock }); }; return W;
}
const flat = (t) => " " + String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " ";

// ---- the book: every row whole, one answer, no two the same to a child, and nothing says itself
{ const W = page({}), B = W.FaridaBook, P = W.FaridaPics, seen = {}, SOUNDS = /^(?:الأسد|البقرة|الكلب|القطر|الساعة|التاني|عود الكبريت|كلمة غلط نفسها)$/;   // (their sound or name stands in them on purpose)
  ok(B.riddles.length >= 250 && B.jokes.length >= 67 && B.facts.length >= 75 && B.secrets.length >= 20, "a book: " + [B.riddles.length, B.jokes.length, B.facts.length, B.secrets.length]);
  for (const r of B.riddles) {
    const k = W.R.key(r); ok(!seen[k], "two riddles with one answer: " + r[1]); seen[k] = 1; ok(/؟$/.test(r[0]) && /[!؟]$/.test(r[3]) && r[0].length <= 88 && r[3].length <= 60, "a question, a hint, short enough to be said: " + r[1]);
    ok(!r[4] || P.by[r[4]], "its picture: " + r[1] + " " + r[4]); ok(!/[أإآةى]/.test(r[2]), "its words are written as they are heard (flat): " + r[2]); ok(W.R.is(r, flat(r[1])) && W.R.is(r, flat(r[1].replace(/^ال/, ""))), "its own answer is right, with and without «ال»: " + r[1]);
    if (!SOUNDS.test(r[1])) { ok(!W.R.is(r, flat(r[0])), "the question doesn't say it: " + r[1]); ok(!W.R.is(r, flat(r[3])), "nor does the hint: " + r[1]); } ok(r[5] === undefined || r[5] === 1 || r[5] === 2, "for the older ones or not: " + r[1]);
  }
  ok(!seen["مشط"], "the comb isn't in the book any more"); for (const [l, x] of [["jokes", 175], ["jokesBig", 175], ["facts", 95], ["secrets", 90]]) { ok(new Set(B[l]).size === B[l].length, l + ": none twice"); for (const t of B[l]) ok(t.length <= x && !/[«»(){}\[\]A-Za-z]/.test(t) && (l === "secrets" ? !/[.!؟]$/.test(t) : /[.!؟]$/.test(t)), l + ": can be said as it is: " + t); }
  ok(!B.secrets.some((t) => /بتسمع|سامع|شايف|بتشوفي|بتراقب/.test(t)), "no secret frightens: she neither listens nor watches"); }

// ---- every riddle once before any comes again, through updates, whoever tells them; the solved ones not even then
{ const disk = {}; let W = page(disk), told = []; const N = W.R.rows.filter((r) => r[5] !== 2).length; same(W.R.left(), N - 9, "the first time: the ten of before are told (nine of them are in the book)");
  for (let i = 0; i < N; i++) { if (i % 40 === 39) W = page(disk, { t: W.clock + 5 * MIN }); W.clock += 3 * MIN; const k = W.R.riddle(); told.push(k); if (i % 3 === 0) W.R.solved(W.R.rows[k]); }
  same(new Set(told).size, N, "all of them, none twice, with six updates in between"); const last9 = told.slice(-9).map((i) => W.R.key(W.R.rows[i])); ok(last9.every((k) => ["بطيخه", "حفره", "سحابه", "ساعه", "شمعه", "ازازه", "بيضه", "خريطه", "جزمه"].includes(k)), "the old ones came last: " + last9);
  const again = []; for (let i = 0; i < 150; i++) { W.clock += 3 * MIN; again.push(W.R.riddle()); } const solved = new Set(told.filter((x, i) => i % 3 === 0)); ok(!again.some((i) => solved.has(i)), "the second time round: none she solved"); same(again.slice(0, 5), told.filter((x) => !solved.has(x)).slice(0, 5), "the one told longest ago comes first");
  W.clock += 46 * DAY; const later = []; for (let i = 0; i < N; i++) { W.clock += MIN; later.push(W.R.riddle()); } ok(later.some((i) => solved.has(i)), "after a month and a half a solved one may come back"); }

// ---- what the games told before this build counts; a broken memory is no memory
{ const disk = { faridaGames: JSON.stringify({ t: {}, s: { "r:0": 5, "r:1": 5, "r:4": 9, "x:1": 3 }, v: {}, n: 9 }) }, W = page(disk); ok(W.R.M.r[W.R.key(W.R.rows[0])] && W.R.M.r[W.R.key(W.R.rows[3])] && !W.R.M.r[W.R.key(W.R.rows[1])], "the riddles of the games' own memory are told"); const f = []; for (let i = 0; i < 200; i++) f.push(W.R.riddle()); ok(!f.includes(0) && !f.includes(3), "so others come first");
  for (const x of ["{", "null", "[]", JSON.stringify({ v: 9 }), JSON.stringify({ v: 1, r: 5 })]) { const V = page({ faridaBook: x }); ok(V.R.riddle() >= 0 && !!V.R.joke(), "a broken memory: " + x); }
  const V = page({}); V.localStorage.setItem = () => { throw new Error("full"); }; ok(V.R.riddle() >= 0, "no room to keep it: she still tells one"); }

// ---- Dec 30: grown people in front (nobody of the house's children): theirs first, never a child's joke; a child beside them, or a face she doesn't know, never one of theirs
{ const see = (kids) => { const W = page({}); W.Faces = { presentIds: () => Object.keys(kids) }; W.Mind = { kid: (i) => kids[i] || null, child: (i) => kids[i] ? 1 : kids[i] === null ? 0 : null }; const r = [], j = []; for (let i = 0; i < 9; i++) { W.clock += 2 * MIN; r.push(W.R.rows[W.R.riddle()][5]); j.push(W.FaridaBook.jokesBig.includes(W.R.joke())); } return [r, j]; };
  const g = see({ a: null }), k = see({ a: null, b: { kg: 1 } }), y = see({ b: { big: 1 } }), n = see({}), w = see({ c: undefined }); ok(g[0].every((x) => x === 2) && g[1].every(Boolean), "a grown one: " + g); for (const x of [k, y, n, w]) ok(!x[0].includes(2) && !x[1].includes(true), "not for a child, nor for nobody: " + x); }

// ---- the same words come twice (early, and whole): one step; what nobody asked for is taken back
{ const W = page({}), R = W.R, m = R.mark(), a = R.riddle(); R.back(m); same(R.riddle(), a, "taken back and asked again: the same one"); same(R.left(), R.rows.filter((r) => r[5] !== 2).length - 10, "and it counts once (beside the nine of before)"); const b = R.mark(); R.joke(); R.secret(); R.solved(R.rows[a]); R.back(b); ok(!R.M.r[R.key(R.rows[a])][1] && !Object.keys(R.M.j).length, "all of it undone"); R.back(null); R.back([999999, 5]); R.back([-1, 5]);
  const j = R.joke(); W.clock += 3000; same(R.joke(), j, "asked again within 8 s: the same joke"); W.clock += 9000; ok(R.joke() !== j, "later: another"); const s = new Set(); for (let i = 0; i < W.FaridaBook.jokes.length - 2; i++) { W.clock += MIN; s.add(R.joke()); } same(s.size, W.FaridaBook.jokes.length - 2, "every joke before one comes again"); ok(!s.has(j), "and the first of all waits longest"); }

// ---- build 100 (the review): a memory on the tablet that is broken never throws in the middle of a game, and what can be read of it stays
{ const disk = { faridaBook: JSON.stringify({ v: 1, r: ["x"], j: { a: "soon", b: 5, c: [1, "2"], d: [3, 4] }, s: 7, f: null, g: { 0: "x" }, w: {}, p: {}, t: {} }) }, W = page(disk); let how = "";
  try { ok(W.R.riddle() >= 0 && typeof W.R.joke() === "string", "she tells one all the same"); W.R.heard([{ r: "she", t: "إيه هو اللي بيمشي من غير رجلين وبيعدي على كل البيوت؟", at: W.clock }]); ok(typeof W.R.facts() === "string", "and her talk's fact is said"); } catch (e) { how = e.message; }
  same(how, "", "nothing throws"); const m = JSON.parse(disk.faridaBook); ok(m.v === 1 && Array.isArray(m.g) && !Array.isArray(m.r) && m.j.b === 5 && Array.isArray(m.j.d) && !("a" in m.j) && !("c" in m.j), "what could be read stays, the rest is gone: " + JSON.stringify(m).slice(0, 160)); }

// ---- small ones, and «فزورة صعبة»
{ const W = page({}, { kg: 1 }); for (let i = 0; i < 230; i++) { W.clock += MIN; const r = W.R.rows[W.R.riddle()]; ok(!r[5], "KG in front: none that needs thinking: " + r[1]); } const r = W.R.rows[W.R.riddle(null, "عايزة فزورة صعبة")]; ok(r[5] === 1, "unless she asks for a hard one: " + r[1]); const V = page({}); let h = 0; for (let i = 0; i < 6; i++) { V.clock += MIN; h += V.R.rows[V.R.riddle(null, "فزورة صعبة يا فريدة")][5] || 0; } same(h, 6, "«صعبة»: the hard ones first"); }

// ---- she offered one herself, and his words say yes: which kind
{ const W = page({}), T = [["تحبي أقولك فزورة حلوة؟", "قولي", "riddle"], ["عندي فزورة جديدة! تيجي تجربي؟", "آه قوليها", "riddle"], ["عندي فزورة محدش عرف يحلها", "إيه هي؟", "riddle"], ["أقولك نكتة تضحكك؟", "أيوه يا فريدة", "joke"], ["جاتلي حدوتة جديدة، تحب تسمعها؟", "يلا احكي", "story"], ["تحبي أقولك معلومة غريبة؟", "ماشي", "fact"], ["عندي سر صغير، أقولهولك؟", "قوليلي", "secret"],
    ["تحبي أقولك فزورة ولا نكتة؟", "أيوه", ""], ["عايزة تعرفي حل الفزورة؟", "آه", ""], ["تحب أقولك إجابة الفزورة؟", "قولي", ""], ["أديكي تلميح للفزورة؟", "أيوه", ""], ["عندي فزورة: إيه اللي له سنان ومابيعضش؟", "قولي", ""], ["عندي فزورة: مين اللي بيطير من غير جناحين؟", "إيه هو؟", ""], ["تحبي أقولك فزورة حلوة؟", "لأ", ""], ["تحبي أقولك فزورة حلوة؟", "أنا جعانة", ""], ["تحبي أقولك فزورة حلوة؟", "قولي لبابا ييجي", ""], ["إزيك يا قمر؟", "قولي", ""], ["الفزورة دي كانت سهلة أوي", "آه", ""], ["شاطرة! حليتي الفزورة بسرعة!", "كمان واحدة", "riddle"], ["عندي فزورة: إيه اللي له سنان ومابيعضش؟", "غيرها", "riddle"], ["شاطرة أوي!", "كمان واحدة", ""]];
  for (const [she, he, want] of T) { W.lines.length = 0; W.R.forget(); W.she(she); W.he(he); same(W.R.offers(he), want, "«" + she + "» / «" + he + "»"); } W.lines.length = 0; W.she("تحبي أقولك فزورة حلوة؟"); W.clock += 2 * MIN; same(W.R.offers("قولي"), "", "two minutes later it is no answer to it");
  W.lines.length = 0; W.R.forget(); W.R.joke(); W.clock += 20000; same(W.R.offers("كمان واحدة"), "joke", "after a joke: another one"); W.R.fact(); W.clock += 15000; same(W.R.offers("تاني يا فريدة هههه"), "fact", "after a fact: another one"); W.clock += 5 * MIN; same(W.R.offers("كمان واحدة"), "", "long after: whatever it means"); }

// ---- what Google told by itself is told; the ones they are tired of stand among the facts of a talk
{ const W = page({}), R = W.R, r = R.rows.find((x) => x[1] === "المقشة"); same(R.heard([{ r: "he", t: "قوليلي فزورة" }, { r: "she", t: "عندي فزورة: شعرها كتير وبتنضّف الأرض، والساحرة بتطير عليها في الحواديت، تبقى إيه؟" }]), 1, "one of the book's, in other words"); ok(!!R.M.r[R.key(r)], "… is told now"); same(R.heard([{ r: "she", t: "إزيك يا قمر؟ عاملة إيه النهارده؟" }, { r: "she", t: "شعرها حلو أوي" }]), 0, "a chat is no riddle");
  same(R.heard([{ r: "she", t: "طب خدي الفزورة دي: إيه اللي بيجري في الشقة وهو واقف في الركن؟" }]), 1, "one of its own"); ok(/بيجري في الشقة/.test(R.facts()), "… is named: " + R.facts()); const f = W.facts.riddles(); ok(/المشط اللي له سنان/.test(f) && /ماتتقالش تاني/.test(f) && /play/.test(f) && f.length <= 300, "the comb is never told again, and a new one comes from the game: " + f);
  for (let i = 0; i < 20; i++) { W.clock += MIN; R.solved(R.rows[i * 7]); } const g = W.facts.riddles(); ok(g.length <= 300 && g.includes(R.rows[133][1]) && !g.includes(R.rows[0][1] + "،") && /عندها جديد كل مرة$/.test(g), "the last ones solved, still short enough: " + g.length + " " + g); same(R.hb().split(".").length, 4, "the heartbeat: " + R.hb()); }

// ---- the games and sure.js tell from the same memory
{ const disk = {}, W = page(disk, { also: ["looks.js", "sure.js", "game-scenes.js", "games.js"] }), X = W.FaridaGames, F = W.FaridaSure, Q = {}; X.seed && X.seed(5); W.FaridaGameView = { show() {}, cellAt: () => 0 }; let twice = 0;
  for (let i = 0; i < 120; i++) { W.clock += 2 * MIN; let q = ""; if (i % 2) { const l = F.of("قوليلي فزورة", new Date(W.clock)); q = (l.match(/«(.+)»/) || [])[1]; } else { X.end("t"); X.hear("فزورة", {}); q = X.RIDDLES[X.state.q.i][0]; } ok(!!q, "a riddle: " + i); if (Q[q]) twice++; Q[q] = 1; } same(twice, 0, "from her game and from her own words by turns: 120 riddles, none twice");
  X.end("t"); W.clock += MIN; const u = {}, a = X.hear("فزو", u), l0 = W.R.left(); void a; X.hear("فزورة", u); const q1 = X.state && X.state.q.i; X.hear("فزورة يا فريدة", u); same(X.state.q.i, q1, "the same words, whole: the same riddle"); ok(l0 - W.R.left() <= 1, "told once"); const g = X.hear(X.RIDDLES[q1][1], {}); ok(g && /!/.test(g.say || "") && W.R.M.r[W.R.key(X.RIDDLES[q1])][1] > 0, "solved: it rests");
  X.end("t"); W.lines.length = 0; W.R.forget(); W.she("تحبي أقولك فزورة؟"); const o = X.hear("آه قولي", {}); ok(o && X.state && X.state.id === "riddle", "Google offered one, she says yes: the tablet's own game"); X.end("t"); W.lines.length = 0; W.R.forget(); ok(!X.hear("آه قولي", {}), "nothing was offered: nothing begins"); }

console.log(bad.length ? bad.slice(0, 25).map((x) => " - " + x).join("\n") + "\n" + bad.length + " of " + n + " failed" : "no errors (" + n + " checks)"); process.exit(bad.length ? 1 : 0);
