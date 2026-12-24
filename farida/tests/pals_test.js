// node farida/tests/pals_test.js: the children who pass in front of her (pals.js, build 78). He said, Dec 23: «الاولاد بيعدوا من قدام
// التابلت و مع ذلك فريده مش بتنادي عليهم و تصاحبهم ة ترغي معاهم». Made-up names only.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), A = path.join(__dirname, "..", "app", "src", "main", "assets"), code = fs.readFileSync(path.join(A, "pals.js"), "utf8");
const bad = []; let n = 0; const ok = (x, t) => { n++; if (!x) bad.push(t); };
const MIN = 60000;
/** a house: Maryam (a girl) and Ziad (a boy) are children, Hany is grown up */
function house(store) {
  const H = { t: Date.parse("2026-12-24T15:00:00Z"), timers: [], on: {}, hello: [], says: true, policy: true, night: false, place: "home", health: "", mode: "face", tune: {}, asks: {}, store: store || {}, err: 0 };
  const KIDS = { ma: { g: 1 }, zi: { g: 0 }, ka: { g: 0 } };
  const w = {
    localStorage: { getItem: (k) => (k in H.store ? H.store[k] : null), setItem: (k, v) => { H.store[k] = String(v); } }, setTimeout: (f, ms) => { H.timers.push([H.t + ms, f]); return H.timers.length; }, clearTimeout() {}, console,
    FaridaPlug: { clock: () => new Date(H.t), night: () => H.night, policy: () => H.policy, on: (e, f) => { (H.on[e] = H.on[e] || []).push(f); }, err: () => { H.err++; } },
    Mind: { kid: (p) => (KIDS[p] ? { g: KIDS[p].g, nick: (H.nick || {})[p] || "" } : null), asks: (p) => H.asks[p] || [], place: () => H.place }, FaridaUI: { get mode() { return H.mode; } }, Shush: { silent: false },
    Talk: { S: { tune: H.tune, answers: 0, answers0: 0, openO: null, endAt: 0, trWho: [] }, state: "idle", health: () => H.health, writing: () => false,
      hello: (x, o) => { H.hello.push([x, o]); if (!H.says) return false; w.Talk.state = "open"; w.Talk.S.openO = o; w.Talk.S.answers = w.Talk.S.answers0 = 0; return true; }, anyMove: () => { H.moves = (H.moves || 0) + 1; } },
    FaridaMoves: {}, FaridaMovesSay: {}, Rps: {}, Faces: { S: { greetQ: [] }, people: [{ id: "ma" }, { id: "zi" }, { id: "ha" }] },
  };
  w.window = w; vm.createContext(w); vm.runInContext("Date.now = () => __t()", Object.assign(w, { __t: () => H.t })); vm.runInContext(code, w, { filename: "pals.js" });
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
  { const H = house(); await H.pass("ma", "مريم"); const [x, o] = H.hello[0] || [{}, {}];
    ok(H.hello.length === 1 && x.line && x.text === "قولي بصوتك الجملة دي زي ما هي يا فريدة: «" + x.line + "»" && /مريم/.test(x.line) && x.call === true, "a child passes: she calls her by name once: " + JSON.stringify(H.hello).slice(0, 200));
    ok(o && o.wait === 15000 && o.pal.ids.join() === "ma" && x.again.length === 2 && x.again[0].includes(x.line) && /two little sentences in Egyptian, and the second one is the question/.test(x.again[1]), "she waits 15 s, and has two other ways to ask"); ok(/she stops/.test(x.again[1]) && !/(?:تعالى|صاحبي|حبيبي|وحشتني) /.test(x.line), "a girl is «she»: " + x.line);
    await H.run(30000); H.see("ma", "مريم"); await H.run(2000); ok(H.hello.length === 1, "not again while they talk");
    H.end(true); await H.run(2 * MIN); await H.pass("ma", "مريم"); ok(H.hello.length === 1, "not again 2 min after a chat"); await H.run(9 * MIN); await H.pass("ma", "مريم"); ok(H.hello.length === 2, "again after 10 min");
    ok(H.P.hb() === "2.1.0.0" && H.P.passes().split(".")[2] === "3", "counted: " + H.P.hb() + " " + H.P.passes()); }
  { const H = house(); await H.pass("zi", "زياد"); H.end(false); ok(/he stops/.test(H.hello[0][0].again[1]) && !/(?:تعالي|صاحبتي|حبيبتي|وحشتيني) /.test(H.hello[0][0].line), "a boy is «he»: " + H.hello[0][0].line); await H.run(15 * MIN); await H.pass("zi", "زياد"); ok(H.hello.length === 1, "nobody answered: 20 min"); await H.run(6 * MIN); await H.pass("zi", "زياد"); ok(H.hello.length === 2, "then again");
    H.end(false); await H.run(40 * MIN); await H.pass("zi", "زياد"); ok(H.hello.length === 2, "two without an answer: an hour"); await H.run(21 * MIN); await H.pass("zi", "زياد"); ok(H.hello.length === 3 && H.P.hb() === "3.0.2.0", "then again: " + H.P.hb());
    H.end(false, false); await H.run(4 * MIN); await H.pass("zi", "زياد"); ok(H.hello.length === 4, "she was not even heard (a line that broke): 3 min"); }
  { const H = house(); await H.pass("ma", "مريم"); H.end(false); for (let i = 0; i < 50; i++) { await H.run(30000); H.see("ma", "مريم"); } await H.run(2000); ok(H.hello.length === 1, "a child who stays there isn't called every 20 min: " + H.hello.length); }
  { const H = house(); await H.pass("ha", "هاني"); H.emit("seen", { who: "owner", pid: "ow" }); await H.run(3000); ok(!H.hello.length && !H.P.mine("ha") && H.P.mine("ma"), "a grown-up is not hers to call"); }
  // what holds her back
  for (const [name, f] of [["silent", (H) => { H.w.Shush.silent = true; }], ["screen off", (H) => { H.w.FaridaAsleep = true; }], ["night", (H) => { H.night = true; }], ["away", (H) => { H.place = "office"; }], ["calm", (H) => { H.policy = false; }], ["talk", (H) => { H.w.Talk.state = "open"; }],
    ["just talked", (H) => { H.w.Talk.S.endAt = H.t - 20000; }], ["screen", (H) => { H.mode = "cartoon"; }], ["screen", (H) => { H.emit("pause"); }], ["busy", (H) => { H.w.Rps.busy = true; }], ["voice", (H) => { H.health = "budget"; }], ["off", (H) => { H.tune.greet = false; }], ["off", (H) => { H.tune.pals = false; }],
    ["asleep", (H) => { H.w.Talk.S.asleep = true; H.w.Talk.S.sleepWhy = "phone"; }], ["asleep", (H) => { H.w.Talk.S.asleep = true; H.w.Talk.S.sleepWhy = "dark"; }], ["test", (H) => { H.w.Talk.S.test = { t0: 1 }; }], ["test", (H) => { H.w.FaridaRec = {}; }]]) {
    const H = house(); f(H); await H.pass("ma", "مريم"); ok(!H.hello.length && H.P.S.why === name && H.P.hb() === "0.0.0.1", "held back (" + name + "): " + H.hello.length + " " + H.P.S.why + " " + H.P.hb());
  }
  { const H = house(); H.w.Talk.S.asleep = true; H.w.Talk.S.sleepWhy = "talk over"; await H.pass("ma", "مريم"); ok(H.hello.length === 1, "her eyes closed by themselves after a talk: a child who passes is called"); }
  { const H = house(); H.emit("pause"); await H.pass("ma", "مريم"); H.emit("resume"); H.see("ma", "مريم"); await H.run(1500); ok(H.hello.length === 1, "the cameras went away while the child is still there: called then"); }
  // a few of them; a grown-up beside them
  { const H = house(); H.see("ma", "مريم"); await H.run(400); H.see("zi", "زياد"); await H.run(1500); const x = (H.hello[0] || [{}])[0]; ok(H.hello.length === 1 && /مريم وزياد/.test(x.line) && /مريم and زياد/.test(x.again[1]) && !/[{|}#@]/.test(x.text + x.again.join("")), "two of them: one call to both: " + (x.text || "").slice(0, 80)); }
  { const H = house(); H.w.Faces.S.greetQ.push({ id: "ha" }); await H.pass("ma", "مريم"); ok(!H.hello.length && H.w.Faces.S.greetQ.length === 2, "came in with a grown-up who is about to be greeted: one hello to both"); }
  // her thoughts: none twice in a row, the child's own news first
  { const H = house(), th = []; for (let i = 0; i < 12; i++) { await H.pass("ma", "مريم"); th.push(H.hello[H.hello.length - 1][1].pal.th); H.end(true); await H.run(11 * MIN); } ok(new Set(th).size >= 8 && th.every((x, i) => x !== th[i - 1]), "twelve calls, many things on her mind, none twice in a row: " + th); ok(th.filter((x) => x === "play").length >= 2, "«تعالي العبي معايا» (he asked for it himself) comes more often: " + th); ok(!th.includes("song"), "no song before she has songs"); }
  // build 82: his own words («يا صاحبتي وحشتيني تعالي العبي معايا»، «متسيبنيش و تمشي»، «تعالي يا قمر نلعب سوا عشان انا زهقانه م القعده لوحدي»)
  { const H = house(), L = H.P.LINES, G = ["girl", "boy", "few"], all = []; let k = 0; const seen = {};
    for (const th of Object.keys(L)) { ok(th === "ask" || H.P.THEMES.some((x) => x.k === th), "a theme of hers: " + th); for (const t of L[th]) { k++; ok(/#/.test(t), "calls by name: " + t); ok((t.match(/\{[^{}]*\}/g) || []).every((x) => x.split("|").length === 3) && !/[{}]/.test(t.replace(/\{[^{}]*\}/g, "")), "three forms each: " + t); ok(t.replace(/\{[^{}]*\}/g, "س").split(/\s+/).length >= 5, "a whole sentence: " + t); } }
    ok(k >= 26 && L.play.length >= 6, k + " ways to call");
    for (const t of ["يا صاحبتي وحشتيني، تعالي العبي معايا!", "تعالي يا قمر نلعب سوا، عشان أنا زهقانة من القعدة لوحدي!", "ماتسيبينيش وتمشي، إنتي وحشاني أوي!"]) ok(L.play.some((x) => x.replace(/\{([^{}|]*)\|[^{}]*\}/g, "$1").includes(t)), "his own: " + t);
    for (const x of H.P.THEMES) if (x.k !== "song") ok(L[x.k], "every theme has its lines: " + x.k);
    H.asks.ma = []; const lines = []; for (let i = 0; i < 60; i++) { await H.pass("ma", "مريم"); lines.push(H.hello[H.hello.length - 1][0].line); H.end(true); await H.run(11 * MIN); } ok(lines.every((x) => x && /مريم/.test(x) && !/[{|}#@]/.test(x)), "sixty calls, all whole: " + lines.find((x) => !x || !/مريم/.test(x)));
    ok(new Set(lines).size >= 24, "of sixty calls " + new Set(lines).size + " different ones"); ok(lines.every((x, i) => lines.slice(Math.max(0, i - 8), i).every((y) => y !== x)), "none again within eight"); }
  { const H = house(); H.nick = { ma: "ميمو" }; const l = []; for (let i = 0; i < 30; i++) { await H.pass("ma", "مريم"); l.push(H.hello[H.hello.length - 1][0].line); H.end(true); await H.run(11 * MIN); } const n = l.filter((x) => /ميمو/.test(x)).length; ok(n === 20 && l.filter((x) => /مريم/.test(x)).length === 10, "her pet name two times in three, her name the third: " + n);
    await H.pass("zi", "زياد"); ok(!/ميمو/.test(H.hello[H.hello.length - 1][0].line), "never another child's: " + H.hello[H.hello.length - 1][0].line); }
  { const H = house(); H.nick = { ma: "ميمو" }; await H.pass("ma", "مريم"); H.w.Talk.S.answers = 2; ok(/^\(مريم \(دلعها ميمو\) بتكلمك/.test(H.P.line("كنت بلعب")), "she knows it while they chat: " + H.P.line("كنت بلعب")); ok(H.P.calm("وقعت على رجلي") && H.P.calm("لا مش عايزة") && !H.P.calm("كنت بلعب"), "hurt or going: no funny shape"); }
  // build 83: she called them to play and the child says yes: which game (games.js plays it)
  { const H = house(), got = {}; H.w.FaridaGames = { busy: false, GAMES: { spot: { can: () => true }, hide: { can: () => true } } }; for (let i = 0; i < 120; i++) { await H.pass("ma", "مريم"); const o = H.hello[H.hello.length - 1][1].pal; H.w.Talk.S.answers = 1; const a = H.P.agreed("ماشي يلا"); ok(H.P.agreed("ماشي يلا نلعب") === a, "the same game for the same yes"); got[o.th] = a;
      for (const q of ["عايزة ماما", "طب أنا جعانة", "إيه؟", "بجد؟", "عايزة أنام", "يا سلام", "قوليلي إنتي مين", "احكيلي حدوتة", "أيوه أنا شفت القطة", "عايزة الموبايل"]) ok(H.P.agreed(q) === "", "no yes to a game: " + q); for (const q of ["أيوه", "يلا", "ماشي يا فريدة", "طب يلا نلعب", "عايزة ألعب", "أوكي", "آه يلا بينا"]) ok(H.P.agreed(q) === a, "a yes: " + q);
      ok(H.P.agreed("لأ مش عايزة") === "" && H.P.agreed("أيوه بس أنا وقعت") === "" && H.P.agreed("كنت عند تيتا") === "", "no, hurt, something else: no game"); H.w.Talk.S.answers = 5; ok(H.P.agreed("ماشي يلا") === "", "a yes to something later is no yes to the game"); H.end(true); ok(H.P.agreed("ماشي يلا") === "", "nobody she called: no game"); await H.run(11 * MIN); }
    ok(got.play === "next" && got.spot === "spot" && got.hide === "hide" && got.riddle === "riddle" && got.rps === "rps" && got.draw === "draw" && got.animal === "cry", "each call to play has its game: " + JSON.stringify(got)); ok(["love", "miss", "day", "secret", "story"].every((x) => !got[x]), "the others have none: " + JSON.stringify(got)); }
  { const H = house(); let n = 0; for (let i = 0; i < 60; i++) { await H.pass("ma", "مريم"); if (/^(?:spot|hide)$/.test(H.hello[H.hello.length - 1][1].pal.th)) n++; H.end(true); await H.run(11 * MIN); } ok(!n, "no engine: she never calls for a game it can't play"); }
  { const H = house(); H.asks.ma = ["عملتي إيه في الرسم؟"]; await H.pass("ma", "مريم"); ok(/عملتي إيه في الرسم؟»$/.test(H.hello[0][0].text), "what she wanted to ask her from last time comes first"); H.end(true); await H.run(11 * MIN); await H.pass("ma", "مريم"); ok(!/عملتي إيه في الرسم/.test(H.hello[1][0].text), "and only once"); }
  // the friend's line before a child's words
  { const H = house(); await H.pass("ma", "مريم"); H.w.Talk.S.openO.pal.th = "riddle"; const L = (t) => H.P.line(t);
    ok(H.P.friend().name === "مريم" && H.P.friend().g === 1, "she is talking with her friend"); H.w.Talk.S.answers = 1; H.w.FaridaGames = { busy: false, GAMES: { spot: { can: () => true }, hide: { can: () => true } } }; for (const t of ["قولي", "آه قولي", "قوليها يا فريدة", "إيه هي؟", "طب هاتي", "يلا قولي"]) ok(H.P.agreed(t) === "riddle", "her riddle, and «" + t + "»: the tablet's own game (Dec 24: left to Google it was the comb each time)"); for (const t of ["قوليلي إنتي مين", "إيه؟", "قولي لبابا ييجي"]) ok(H.P.agreed(t) === "", "no yes to it: " + t); H.w.Talk.S.openO.pal.th = "play"; ok(H.P.agreed("قولي") === "", "«قولي» to «نلعب سوا؟» is no game"); H.w.Talk.S.openO.pal.th = "riddle"; delete H.w.FaridaGames;
    ok(/موافقة: قولي الفزورة/.test(L("آه قولي")) && /موافقة: قولي الفزورة/.test(L("آه قولي يا فريدة")), "«آه قولي»: the riddle, not «أقولهالك؟» (asked twice for the same words): " + L("آه قولي")); H.w.Talk.S.answers = 3;
    ok(/عايزة كمان: قولي الفزورة/.test(L("كمان واحدة")), "«كمان واحدة»: another one: " + L("كمان واحدة")); ok(/صاحبتها/.test(L("النهارده لعبنا في الجنينة")) && /سؤال واحد/.test(L("النهارده لعبنا في الجنينة")), "a chat: as a friend, with a question: " + L("النهارده لعبنا في الجنينة"));
    ok(/بالأداة/.test(L("ارسمي ديناصور")) && /بالأداة/.test(L("شغليلي كرتون")) && /بالأداة/.test(L("نلعب استغماية")), "something to do: she does it: " + L("ارسمي ديناصور")); ok(/ماشي بحب/.test(L("لا أنا مستعجلة")) && /من غير سؤال/.test(L("مش عايزة")), "not now: let go with love"); for (const t of ["عايزة أروح ألعب", "عايزة أمشي", "هروح أنام", "أنا رايحة ألعب مع أخويا", "لازم أنزل المدرسة"]) ok(/ماشي بحب/.test(L(t)), "she wants to go: let go too, no game and no question: " + t + " → " + L(t)); ok(!/ماشي بحب/.test(L("رحت المدرسة النهارده")) && !/ماشي بحب/.test(L("عايزة ألعب معاكي")), "and these aren't goodbyes"); ok(/لماما أو بابا/.test(L("وقعت ورجلي بتوجعني")) && /لماما أو بابا/.test(L("متقوليش لماما")), "hurt, or a secret from mum: comfort, and tell mum or dad");
    ok(!/[{|}]/.test(["آه", "كمان", "ارسمي قطة", "مش عايزة", "وقعت", "ازيك"].map(L).join("")), "no forms left in the text"); }
  { const H = house(); await H.pass("zi", "زياد"); H.w.Talk.S.answers = 2; ok(/صاحبه/.test(H.P.line("كنت بلعب")) && /بيكلمك/.test(H.P.line("كنت بلعب")), "a boy's forms: " + H.P.line("كنت بلعب")); H.emit("seen", { who: "owner", pid: "ow" }); ok(H.P.friend() && H.P.friend().name === "زياد", "his father comes near in a talk she opened for the child: still the child's"); H.w.Talk.S.openO = null; ok(!H.P.friend(), "a talk somebody else opened, his father in front: not the child's"); await H.run(61000); H.see("zi", "زياد"); ok(!!H.P.friend(), "nobody but the child in front for a minute: the child's"); }
  { const H = house(); await H.pass("ma", "مريم"); H.w.Talk.S.openO.pal.th = "move"; H.w.Talk.S.answers = 1; const a = H.P.line("آه وريني"); H.P.line("آه وريني"); ok(H.moves === 1 && /الأشكال الجديدة/.test(a), "the new move is shown once for one yes: " + H.moves + " " + a); }
  { const H = house(); ok(H.P.friend() === null && H.P.line("ازيك") === "", "no talk: no friend's line"); }
  // Fable's review: whose friend is she in a talk somebody opened by her name?
  { const H = house(), S = H.w.Talk.S; H.see("ma", "مريم"); await H.run(3000); H.w.Talk.state = "open"; S.openO = {}; ok(H.P.friend() && H.P.friend().name === "مريم", "a child in front calls her by her name: a friend's talk");
    H.emit("seen", { who: "owner", pid: "ow" }); await H.run(12000); H.see("ma", "مريم"); ok(H.P.friend() === null && H.P.line("احكيلي عن الشغل") === "", "her father was here a moment ago: a grown-up's talk"); await H.run(50000); H.see("ma", "مريم"); ok(H.P.friend() !== null, "a minute later, the child alone: hers again");
    S.trWho = ["ma", "ow"]; ok(H.P.friend() === null, "her father is in this talk: a grown-up's"); S.trWho = ["ma"]; ok(H.P.friend() !== null, "only the child in it"); await H.run(10000); ok(H.P.friend() === null, "the child is gone for 10 s: whoever calls her from the sofa is no child"); }
  { const H = house(); await H.pass("zi", "زياد"); ok(H.P.friend() !== null, "the child she called"); await H.run(70000); ok(H.P.friend() === null && !H.P.near(20000), "gone for a minute: nobody's friend (a TV talks on)"); }
  // a call nobody could hear is no call: the child who still stands there is called again after 3 min; a page that begins again in the middle of one doesn't call twice
  { const H = house(); await H.pass("ma", "مريم"); H.end(false, false); for (let i = 0; i < 8; i++) { await H.run(30000); H.see("ma", "مريم"); } await H.run(1500); ok(H.hello.length === 2, "not heard, still there: called again after 3 min: " + H.hello.length); }
  { const H = house(); await H.pass("ma", "مريم"); const H2 = house(H.store); H2.t = H.t + 5000; await H2.pass("ma", "مريم"); ok(!H2.hello.length, "her page began again in the middle of a call: not twice"); }
  // a call that stops at the name
  { const H = house(); await H.pass("zi", "زياد"); const u = H.P.unfinished; ok(/زياد وقف وبصلك: اسأليه/.test(u("زياد زياد،")) && !/[{|}]/.test(u("زياد زياد،")), "«زياد زياد،»: the rest: " + u("زياد زياد،")); ok(!u("آدم عامل إيه؟") && !u("يا زياد يا حبيبي وحشتني أوي النهارده") && !u(""), "a whole one: nothing more"); H.end(true); ok(!u("زياد زياد،"), "not in another talk"); }
  // kept over a restart
  { const H = house(); await H.pass("ma", "مريم"); H.end(true); const H2 = house(H.store); H2.t = H.t + 2 * MIN; await H2.pass("ma", "مريم"); ok(!H2.hello.length, "her app came back: still 10 min after the chat"); H2.t += 9 * MIN; await H2.pass("ma", "مريم"); ok(H2.hello.length === 1, "then she calls"); ok(!/مريم/.test(JSON.stringify(H.store)), "no name is kept in her memory of calls"); }
  { const H = house(); H.says = false; await H.pass("ma", "مريم"); ok(H.P.hb() === "0.0.0.1", "her voice couldn't: not counted as a call: " + H.P.hb()); H.says = true; await H.run(20000); H.see("ma", "مريم"); await H.run(1500); ok(H.hello.length === 2, "tried again soon"); ok(!H.err, "no errors inside"); }
  { const H = house(); H.emit("passed", { pid: "ma", ms: 2000, n: 3 }); H.emit("passed", { pid: "", ms: 300, n: 0 }); H.emit("passed", { pid: "", ms: 2000, n: 4 }); ok(H.P.passes() === "3.1.0.1.1", "passes counted: " + H.P.passes()); }
  for (const b of bad) console.log(" - " + b);
  console.log(bad.length ? bad.length + " of " + n + " failed" : "no errors (" + n + " checks)"); process.exit(bad.length ? 1 : 0);
})();
