// node farida/tests/teen_test.js: a big one of the house (build 126). He said, Dec 26: «بنته الكبيرة واحدة كبيرة تينيجر عندها 12-13 سنة … ما ينفعش تكلمها
// زي الصغيرة … لازم تديها فوازير صعبة بجد … تشالنج لعقلها … لازم تكلميها كأنها حد كبير». Made-up names only.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), A = path.join(__dirname, "..", "app", "src", "main", "assets");
const code = fs.readFileSync(path.join(A, "pals.js"), "utf8"), teen = fs.readFileSync(path.join(A, "teen.js"), "utf8");
const bad = []; let n = 0; const ok = (x, t) => { n++; if (!x) bad.push(t); };
const MIN = 60000;
const BABY = /يا قمر|زهقانة|القعدة لوحدي|حروف|أرقام سهلة|الصغيرة|حلوين|نجمة مستنيا|صوت مين|أغنية/;
/** a house: Maryam (a girl) and Ziad (a boy) are children, Hany is grown up */
function house(store) {
  const H = { t: Date.parse("2026-12-24T15:00:00Z"), timers: [], on: {}, hello: [], says: true, policy: true, night: false, place: "home", health: "", mode: "face", tune: {}, asks: {}, store: store || {}, err: 0 };
  const KIDS = { ma: { g: 1 }, zi: { g: 0 }, ka: { g: 0 }, mk: { g: 1, big: 1 } };
  const w = {
    localStorage: { getItem: (k) => (k in H.store ? H.store[k] : null), setItem: (k, v) => { H.store[k] = String(v); } }, setTimeout: (f, ms) => { H.timers.push([H.t + ms, f]); return H.timers.length; }, clearTimeout() {}, console,
    FaridaPlug: { clock: () => new Date(H.t), night: () => H.night, policy: () => H.policy, on: (e, f) => { (H.on[e] = H.on[e] || []).push(f); }, err: () => { H.err++; } },
    Mind: { kid: (p) => (KIDS[p] ? { g: KIDS[p].g, nick: (H.nick || {})[p] || "", kg: (H.kg || {})[p] || 0, big: KIDS[p].big || 0 } : null), asks: (p) => H.asks[p] || [], place: () => H.place }, FaridaUI: { get mode() { return H.mode; } }, Shush: { silent: false },
    Talk: { S: { tune: H.tune, answers: 0, answers0: 0, openO: null, endAt: 0, trWho: [] }, state: "idle", health: () => H.health, writing: () => false,
      hello: (x, o) => { H.hello.push([x, o]); if (!H.says) return false; w.Talk.state = "open"; w.Talk.S.openO = o; w.Talk.S.answers = w.Talk.S.answers0 = 0; return true; }, anyMove: () => { H.moves = (H.moves || 0) + 1; } },
    FaridaMoves: {}, FaridaMovesSay: {}, Rps: {}, Faces: { S: { greetQ: [] }, people: [{ id: "ma" }, { id: "zi" }, { id: "ha" }] },
  };
  w.window = w; vm.createContext(w); vm.runInContext("Date.now = () => __t()", Object.assign(w, { __t: () => H.t })); vm.runInContext(teen, w, { filename: "teen.js" }); vm.runInContext(code, w, { filename: "pals.js" });
  H.w = w; H.P = w.FaridaPals;
  H.run = async (ms) => { const end = H.t + ms; for (;;) { const i = H.timers.findIndex((x) => x[0] <= end); if (i < 0) break; const [at, f] = H.timers.splice(i, 1)[0]; H.t = Math.max(H.t, at); f(); await null; await null; await null; } H.t = end; await null; };
  H.emit = (e, x) => { for (const f of H.on[e] || []) f(x); };
  H.see = (id, name) => H.emit("seen", { who: "known", pid: id, name });
  H.pass = async (id, name) => { H.see(id, name); await H.run(300); H.see(id, name); await H.run(1200); };
  /** the talk ends: the child answered (real) or not; heard = she really spoke */
  H.end = (real, heard) => { w.Talk.state = "idle"; H.emit("close", { why: "no answer", real: !!real, heard: heard !== false }); w.Talk.S.openO = null; w.Talk.S.endAt = H.t; };
  return H;
}
(async () => {
  // 1. she calls a big one as a friend of her age, many times over: never a baby's line
  { const H = house(); const seenTh = new Set();
    for (let i = 0; i < 24; i++) { await H.pass("mk", "سلمى"); const x = H.hello[H.hello.length - 1]; if (!x) { ok(false, "no call " + i); break; }
      const [c, o] = x; seenTh.add(o.pal.th); ok(/^t/.test(o.pal.th), "a teen's theme: " + o.pal.th); ok(!BABY.test(c.line || c.text), "no baby words: " + (c.line || c.text));
      ok(/سلمى/.test(c.line || c.text), "her name"); H.end(true); await H.run(11 * MIN); }
    ok(seenTh.has("tchal") && seenTh.size >= 4, "several of her themes, a challenge among them: " + [...seenTh].join()); }
  // 2. a small one is still called as before
  { const H = house(); await H.pass("ma", "مريم"); const [, o] = H.hello[0]; ok(!/^t/.test(o.pal.th), "a small one keeps hers: " + o.pal.th); }
  // 3. in the talk: every word of hers goes with «she is no little child»
  { const H = house(); await H.pass("mk", "سلمى"); H.w.Talk.S.answers = 2; const l = H.P.line("كنت في المدرسة");
    ok(/مش طفلة صغيرة/.test(l) && !/الصغيرة/.test(l) && /صاحبة في نفس السن/.test(l), "a friend her age: " + l);
    const c = H.P.line("عايزة تحدي"); ok(/تحدي/.test(c) && /الإجابة الصح/.test(c) && /ماتقوليهاش/.test(c), "a challenge with its answer, for Google to judge: " + c.slice(0, 200));
    const c2 = H.P.line("عايزة تحدي تاني"); ok(c2 !== c, "another one the next time");
    const r = H.P.line("لو تختاري"); ok(/لو/.test(r) && /رأيك|اختيار/.test(r), "a «would you rather»: " + r.slice(0, 160));
    const f = H.P.friend(); ok(f && f.big === true, "friend() knows she is big"); }
  // 4. her call's theme says yes: the challenge comes
  { const H = house(); let got = null; for (let i = 0; i < 12 && !got; i++) { await H.pass("mk", "سلمى"); const o = H.hello[H.hello.length - 1][1]; if (o.pal.th === "tchal") got = o; else { H.end(true); await H.run(11 * MIN); } }
    ok(!!got, "a challenge call"); if (got) { H.w.Talk.S.answers = 1; const l = H.P.line("ماشي"); ok(/الإجابة الصح/.test(l), "«ماشي»: the challenge itself: " + l.slice(0, 160)); } }
  // 5. teen.js alone: all the challenges come before any comes again; «wants»
  { const w = { localStorage: { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = v; } } }; w.window = w; vm.createContext(w); vm.runInContext(teen, w);
    const T = w.FaridaTeen, seen = new Set(); for (let i = 0; i < T.CH.length; i++) { const x = T.challenge(); seen.add(x); }
    ok(seen.size === T.CH.length, "every challenge once before any again: " + seen.size + "/" + T.CH.length);
    ok(T.CH.every((c) => c[0].length < 260 && c[1] && c[2]), "each has its answer and why");
    ok(T.wants("يلا اديني تحدي") === "challenge" && T.wants("عايزة لغز صعب") === "challenge" && T.wants("لو تختاري") === "rather" && T.wants("انا جعانة") === "", "her words");
    ok(!T.CH.some((c) => BABY.test(c[0])), "no baby words in the book"); }
  // 6. riddles.js: a big one in front: only the hard ones
  { const w = { localStorage: { s: {}, getItem(k) { return this.s[k] || null; }, setItem(k, v) { this.s[k] = v; } } }; w.window = w; vm.createContext(w);
    for (const f of ["riddles-w.js", "teen.js", "riddles.js"]) vm.runInContext(fs.readFileSync(path.join(A, f), "utf8"), w, { filename: f });
    let here = ["mk"]; w.Faces = { presentIds: () => here }; w.Mind = { kid: (p) => (p === "mk" ? { g: 1, big: 1, kg: 0 } : p === "ma" ? { g: 1, big: 0, kg: 2 } : null) };
    const R = w.FaridaRiddles, first = []; let hard = 0; for (let i = 0; i < 40; i++) { const k = R.riddle(null, "قولي فزورة"); first.push(k); if (R.rows[k][5]) hard++; }
    ok(hard === 40, "a big one: 40 hard riddles of 40: " + hard);
    here = ["mk", "ma"]; let easy = 0; for (let i = 0; i < 20; i++) { const k = R.riddle(null, "قولي فزورة"); if (!R.rows[k][5]) easy++; } ok(easy === 20, "a small one with her: the easy ones: " + easy);
    // ticket #16 (Dec 30 night, «خلي الفوازير بتاعه اصعب و النكت كمان مش اطفالي»): the grown ones (2) first for her, and her own jokes
    const N2 = R.rows.filter((r) => r[5] === 2).length; ok(N2 >= 19 && first.slice(0, N2).every((k) => R.rows[k][5] === 2), "a big one: the hardest ones come first: " + N2);
    here = ["mk"]; let t0 = Date.now(); vm.runInContext("Date", w).now = () => (t0 += 60000); const B = w.FaridaBook, J = new Set(); for (let i = 0; i < 6; i++) J.add(R.joke()); ok(B.jokesTeen.length >= 15 && [...J].every((t) => B.jokesTeen.includes(t)) && !B.jokesTeen.some((t) => B.jokes.includes(t)), "a big one: a big one's jokes, none of a child's: " + J.size);
    here = ["mk", "ma"]; ok(B.jokes.includes(R.joke()), "a small one with her: a child's joke");
    // Dec 31 night: a big one's facts (science, space, history), never the small ones'; with a small one: the small ones'
    here = ["mk"]; const FF = new Set(); for (let i = 0; i < 6; i++) FF.add(R.fact()); ok(B.factsTeen.length >= 12 && [...FF].every((t) => B.factsTeen.includes(t)) && !B.factsTeen.some((t) => B.facts.includes(t)), "a big one: a big one's facts: " + FF.size);
    here = ["mk", "ma"]; ok(B.facts.includes(R.fact()), "a small one with her: a child's fact");
    // Dec 30, 18:54 (his words to her: «الأسئلة دي عبيطة… قولي فوازير صعبة»): nobody known in front, asked for hard ones = the thinking ones (2); a small one with her: never those
    here = []; let g2 = 0; for (let i = 0; i < 6; i++) { const k = R.riddle(null, i % 2 ? "قولي فوازير صعبة يلا" : "الأسئلة دي عبيطة قوي قولي حاجة اصعب"); if (R.rows[k][5] === 2) g2++; } ok(g2 === 6, "asked for hard ones, nobody known: the thinking ones: " + g2);
    here = ["ma"]; let k2 = 0; for (let i = 0; i < 6; i++) { const k = R.riddle(null, "قولي فزورة صعبة"); if (R.rows[k][5] === 2) k2++; } ok(k2 === 0, "a small one in front, even asked for hard: none of the grown ones: " + k2);
    here = []; let e2 = 0; for (let i = 0; i < 6; i++) { const k = R.riddle(null, "قولي فزورة سهلة"); if (R.rows[k][5] === 2) e2++; } ok(e2 === 0, "asked for an easy one: none of the grown ones: " + e2);
    // Fable, Dec 31: a child of the house of 8 (no KG, not big) asking for hard ones: none of the grown ones (a shroud, a death are in them); «مش صعبة», «فزورة عبيطة»: none either
    w.Mind.child = (p) => (p === "s8" ? 1 : 0); here = ["s8"]; let c2 = 0; for (let i = 0; i < 6; i++) { const k = R.riddle(null, "قولي فزورة صعبة"); if (R.rows[k][5] === 2) c2++; } ok(c2 === 0, "a child of 8 asked for hard: none of the grown ones: " + c2);
    here = []; let n2 = 0; for (let i = 0; i < 6; i++) { const k = R.riddle(null, i % 2 ? "قولي فزورة مش صعبة" : "قولي فزورة عبيطة"); if (R.rows[k][5] === 2) n2++; } ok(n2 === 0, "«مش صعبة» / «فزورة عبيطة»: none of the grown ones: " + n2); delete w.Mind.child; }
  console.log(bad.length ? bad.slice(0, 12).map((x) => " - " + x).join("\n") + "\n" + bad.length + " of " + n + " failed" : "no errors (" + n + " checks)");
  process.exitCode = bad.length ? 1 : 0;
})();
