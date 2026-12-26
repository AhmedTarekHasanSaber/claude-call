// build 111: «حدوتة كل يوم» (game-saga.js): a story in four parts that the child leads, kept where it stopped. node farida/tests/saga_test.js
"use strict";
const fs = require("fs"), vm = require("vm"), path = require("path"), A = path.join(__dirname, "../app/src/main/assets/");
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("BAD: " + m); } };
const store = () => ({ m: {}, getItem(k) { return this.m[k] || null; }, setItem(k, v) { this.m[k] = String(v); } });
function house(o) {
  o = o || {}; const W = { localStorage: o.store || { m: {}, getItem(k) { return this.m[k] || null; }, setItem(k, v) { this.m[k] = String(v); } }, console, Math, Date, JSON, Intl, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {}, FaridaMoves: { k: {} } }; W.window = W.self = W.globalThis = W; vm.createContext(W);
  W.FaridaPals = { friend: () => ({ name: "سلمى", g: o.g == null ? 1 : o.g, many: false }), agreed: () => "" }; W.Face = { wear() {} };
  for (const f of ["looks", "riddles-w", "riddles", "sure", "game-scenes", "game-pics", "games", "read/book", "game-read", "game-hunt", "game-saga"]) vm.runInContext(fs.readFileSync(A + f + ".js", "utf8"), W, { filename: f });
  W.views = []; W.FaridaGameView = { show: (v) => W.views.push(v) }; const X = W.FaridaGames, H = W.FaridaHunt, Z = W.FaridaSaga; let t = 1e12; const V = { on: 0, over: 0, told: [], q: 0, see: o.see || [], lum: 120 }; X.now = () => t; X.reset(); X.seed(o.seed || 7);
  if (!o.blind) H.eye = () => ({ px: new Uint8ClampedArray(64 * 48 * 4), at: Math.floor(t / 500), lum: V.lum });
  X.talk = { tell: (l) => { V.told.push(l); V.on = t + 900; V.over = t + 3900; return true; }, live: () => null, open: () => true, doubt: () => false, onAt: (f) => (V.on > f && V.on <= t ? V.on : 0), overAt: (f) => (V.over > f && V.over <= t ? V.over : 0), quiet: () => (t > V.over && t > V.q ? t - Math.max(V.over, V.q) : 0) };
  V.say = (x) => { const r = X.hear(x, {}); t += 300; if (r) { V.on = t + 900; V.over = t + 3900; } return r; }; V.run = async (ms) => { for (let i = 0; i < ms; i += 250) { t += 250; X.tick(); await null; await null; } };
  return { W, X, H, V, Z, q: () => X.state && X.state.q };
}
const clean = (l) => ok(l && !/[{}|#@«»]|undefined|null|\\S/.test(l) && !/\s{2}/.test(l), "a whole line: " + l), views = (h) => h.W.views.slice(-1)[0];
(async () => {
  // which words begin it, which are somebody else's
  for (const s of ["احكيلي حدوتة", "يا فريدة احكيلي حدوتة", "عايزة حدوتة", "كملي الحدوتة", "نكمل حدوتة امبارح", "احكيلي حدوتة الأرنب فلفل", "أنا عايزة حدوتة", "احكيلي الحدوتة", "عايزة قصة", "احكيلي قصة", "هاتي حدوتة", "عايزة أسمع حدوتة", "احكيلي حدوتة صغيرة", "تعالي احكيلي حدوتة", "احكيلي حواديت", "عايزة أكمل الحدوتة", "كملي حدوتتنا", "حدوتة امبارح", "حصل إيه لفلفل", "ممكن تحكيلي حكاية"]) { const h = house(), r = h.V.say(s); ok(h.X.busy && h.X.state.id === "saga" && r && /كان ياما كان/.test(r.say), s + " → " + JSON.stringify(r)); if (r) clean(r.say); }
  for (const s of ["احكيلي حدوتة عن الفيل", "ماما حكتلي حدوتة", "احكيلي حكاية ليلى والديب", "كملي", "احكيلي حدوتة قبل النوم", "شغلي فيلم حدوتة", "مش عايزة حدوتة", "الحكاية إن أنا زعلان من الشغل", "إيه حكاية النت النهارده", "احكيلي عملتي إيه امبارح", "عايزين الحلقة الجديدة", "اتفرجت على آخر حلقة", "الحلقة الجاية امتى", "إيه حكاية امبارح دي", "قصة امبارح ضايقتني", "ما فهمتش آخر القصة", "كمل القصة يا أحمد", "باقي الحكاية هقولهالك بعدين", "إيه آخر حكاية الشغل", "الحكاية", "عايزة أقولك حكاية"]) { const h = house(); h.V.say(s); ok(!h.X.busy, "not this: " + s); }
  // every story, part by part, both ways, said and touched; every line whole for a girl, a boy, more
  for (const g of [0, 1, 2]) for (const way of [0, 1]) {
    const st = store(), h = house({ g, store: st, seed: 5 + way }), seen = [];
    for (let k = 0; k < h.Z.T.length; k++) {
      let r = h.V.say("احكيلي حدوتة"); clean(r.say); const id = h.q().id, T = h.Z.T.find((x) => x.id === id); ok(!seen.includes(id), "another story: " + id); seen.push(id);
      for (let p = 0; p < T.parts.length; p++) {
        const P = T.parts[p]; ok(h.q().part === p && r.say.includes(P.t) && r.say.endsWith(P.q), "part " + p + " of " + id + ": " + r.say); ok(views(h).eyes.map((e) => e.cells[0].p).join() === P.see.join(), "who it is about in her eyes"); ok(P.c.every((c) => h.W.FaridaPics.by[c[0]] && P.see.every((x) => h.W.FaridaPics.by[x])), "drawn");
        await h.V.run(9000); ok(views(h).eyes.map((e) => e.cells[0].p).join() === P.c.map((c) => c[0]).join(), "the two ways in her eyes"); ok(views(h).dots.join() === p + ",4", "where they are");
        // the question names both of them, in the order they stand in
        const names = P.c.map((c) => c), told = h.V.told.length; void names;
        if (g === 1) { ok(h.X.tap(way, 0, 0), "touched"); r = { say: h.V.told[told] }; } else r = h.V.say(h.W.FaridaPics.by[P.c[way][0]].name);
        ok(r && r.say.startsWith(P.c[way][2]), "what came of it: " + (r && r.say)); clean(r.say); ok(views(h).eyes[way].cells[0].hot === 1 && !views(h).eyes[1 - way].cells[0].hot, "the chosen one is lit"); await h.V.run(4500);
        if (p < 3) { ok(/دلوقتي، ولا بكرة؟$/.test(r.say), r.say); r = h.V.say(["آه", "دلوقتي", "كملي"][p]); ok(r && !/حدوتة جديدة/.test(r.say), "goes on"); clean(r.say); } else ok(/خلصت الحدوتة/.test(r.say), "the end");
      }
      ok(h.V.say("حلوة أوي") === null && !h.X.busy, "«حلوة ولا ملتوتة؟»: her answer to that is a talk");
    }
    ok(seen.length === h.Z.T.length, "all of them"); h.V.say("احكيلي حدوتة"); ok(h.q().id !== seen[seen.length - 1], "then from the beginning, not the last one again");
  }
  // tomorrow: from the very same place, also after her page began anew, with what was chosen
  { const st = store(), h = house({ store: st }); h.V.say("احكيلي حدوتة"); const T = h.Z.T.find((x) => x.id === h.q().id); await h.V.run(9000); h.V.say(h.W.FaridaPics.by[T.parts[0].c[1][0]].name); await h.V.run(4500); const b = h.V.say("لا بكرة"); ok(b && /بكرة/.test(b.say) && !h.X.busy, "till tomorrow: " + (b && b.say)); clean(b.say);
    const k = house({ store: st }), r = k.V.say("كملي الحدوتة"); ok(k.q().id === T.id && k.q().part === 1 && r.say.includes(T.parts[0].c[1][3]) && r.say.includes(T.hero) && r.say.includes(T.parts[1].t), "from the same place: " + r.say); clean(r.say); }
  // left in the middle of a part: that part again; the words of a choice that grow are one choice
  { const st = store(), h = house({ store: st }); h.V.say("احكيلي حدوتة"); const id = h.q().id; await h.V.run(3000); h.V.say("باي"); ok(!h.X.busy, "bye"); const k = house({ store: st }); k.V.say("احكيلي حدوتة"); ok(k.q().id === id && k.q().part === 0, "the same part"); }
  { const h = house(); h.V.say("احكيلي حدوتة"); await h.V.run(9000); const T = h.Z.T.find((x) => x.id === h.q().id), u = {}, a = h.W.FaridaPics.by[T.parts[0].c[0][0]].name; h.X.hear(a, u); h.X.hear(a + " يا فريدة", u); ok(h.Z.memory.part === 1 && h.q().st === "more", "one choice: " + JSON.stringify(h.Z.memory)); }
  // nobody answers: the question once more, then she chooses; and at «now or tomorrow?» it is tomorrow
  { const h = house(); h.V.say("احكيلي حدوتة"); await h.V.run(6000); h.V.q = 60000; const st0 = h.V.told.length; h.X.talk.quiet = () => 60000; await h.V.run(300); ok(/اختاري|اختار/.test(h.V.told[st0] || ""), "again: " + h.V.told.slice(st0)); await h.V.run(300); ok(/أنا اللي هختار/.test(h.V.told[st0 + 1] || ""), "she chooses: " + h.V.told[st0 + 1]); await h.V.run(300); ok(/بكرة/.test(h.V.told[st0 + 2] || "") && !h.X.busy, "tomorrow: " + h.V.told[st0 + 2]); h.V.told.forEach(clean); }
  // both named, neither, another talk, «say it again», trouble
  { const h = house(); h.V.say("احكيلي حدوتة"); await h.V.run(9000); const P = h.Z.T.find((x) => x.id === h.q().id).parts[0], N = P.c.map((c) => h.W.FaridaPics.by[c[0]].name); let r = h.V.say(N.join(" ولا ")); ok(r && r.say.endsWith(P.q) && h.q().got === 0, "both: " + (r && r.say)); r = h.V.say("قولي تاني"); ok(r && r.say.includes(P.t), "told again"); r = h.V.say("هو أنا عندي مدرسة بكرة"); ok(r && r.line && h.X.busy, "a talk: a friend's answer, and back"); ok(h.X.fits(N[0]) && !h.X.fits("الأهلي كسب"), "fits"); h.V.say("وقعت يا فريدة"); ok(!h.X.busy, "a hurt child"); }
  // the words that name a way: its own only
  { const h = house(); for (const T of h.Z.T) for (const [i, P] of T.parts.entries()) for (const w of [0, 1]) for (const x of [h.W.FaridaPics.by[P.c[w][0]].name].concat(P.c[w][1].split("|").filter((y) => !/\\/.test(y)))) { const l = P.c.map((c, k) => ({ words: h.W.FaridaPics.by[c[0]].words + "|" + c[1], k })), m = h.X.named(l, h.X.flat(x)); ok(m.length === 1 && m[0].k === w, T.id + i + " «" + x + "» → " + JSON.stringify(m.map((q) => q.k))); } }
  // the review (Dec 26): «not now» is not now, a refused way is the other one, a talk chooses nothing, a second touch waits, a story told again hurts nobody
  const at = async (id, p, st0) => { const st = store(); st.m["farida.saga"] = JSON.stringify({ id, part: p, was: p ? 0 : -1, done: [] }); const h = house({ store: st }); h.V.say("احكيلي حدوتة"); await h.V.run(3000); await h.V.run(9000); if (st0 === "more") { h.V.say(h.W.FaridaPics.by[h.Z.T.find((x) => x.id === id).parts[p].c[0][0]].name); await h.V.run(4500); } return h; };
  for (const s of ["مش دلوقتي", "لا مش دلوقتي", "نكمل بكرة", "كملي بكرة", "آه بكرة", "ماشي بكرة", "يلا بكرة", "عايزة أعرف بكرة", "مش عايزة أعرف", "بكرة الصبح", "بكرة نعرف", "عايزة أنام", "لا"]) { const h = await at("star", 0, "more"), r = h.V.say(s); ok(!h.X.busy && r && /بكرة/.test(r.say) && h.Z.memory.part === 1, "tomorrow: " + s + " " + JSON.stringify(r)); }
  for (const s of ["لا كملي", "آه", "وبعدين", "مش بكرة، دلوقتي", "لا نكمل"]) { const h = await at("star", 0, "more"); h.V.say(s); ok(h.X.busy && h.q().part === 1, "now: " + s); }
  for (const [id, p, s, w] of [["star", 0, "مش البالونة", 0], ["star", 0, "مش عايزة الصاروخ", 1], ["star", 0, "لا بلاش الصاروخ", 1], ["star", 0, "مش الصاروخ البالونة", 1], ["star", 0, "لا البالونة", 1], ["star", 1, "بوردة", 0], ["fly", 1, "بزلومته", 1], ["star", 2, "بالمفتاح", 0], ["fly", 3, "القمر", 1]]) { const h = await at(id, p); h.V.say(s); ok(h.q() && h.q().got === w + 1, "way of «" + s + "»: " + JSON.stringify(h.q())); }
  for (const [id, p, s] of [["star", 1, "نادي على كريم وقوليله الأكل جاهز"], ["star", 3, "نور جت"], ["star", 3, "اطفي النور يا ماما"], ["star", 2, "فين المفتاح بتاع العربية"], ["sun", 2, "بابا عايز شاي"], ["sun", 2, "عايزة لبن"], ["fly", 1, "انزل من على السلم يا ولد"], ["fly", 3, "يا قمر"], ["sea", 1, "إيه الحكاية"], ["sea", 1, "احكيلي حدوتة تانية"]]) { const h = await at(id, p); h.V.say(s); ok(!h.q() || h.q().got === 0, "a talk, not a choice: " + s); }
  { const h = await at("star", 0); h.X.tap(1, 0, 0); const k = h.V.told.length; h.X.tap(1, 0, 0); ok(h.q().st === "more" && h.V.told.length === k, "a second touch waits"); await h.V.run(9000); h.X.tap(1, 0, 0); ok(h.q().part === 1, "then it goes on"); }
  for (const s of ["النجمة وقعت", "هي وقعت ليه", "النجمة خايفة"]) { const h = await at("star", 0); h.V.say(s); ok(h.X.busy, "told again: " + s); } { const h = await at("star", 0); h.V.say("أنا وقعت"); ok(!h.X.busy, "but a child who fell"); }
  { const h = await at("star", 0), u = {}; h.X.hear("الصاروخ", u); h.X.hear("الصاروخ ولا البالونة", u); ok(h.Z.memory.part === 0 && h.q().got === 0, "taken back, the memory too"); }
  { const h = await at("star", 3), u = {}; h.X.hear("التورتة", u); h.X.hear("التورتة ولا الأباجورة", u); h.V.say("باي"); ok(h.Z.memory.id === "star" && h.Z.memory.part === 3, "its end isn't lost: " + JSON.stringify(h.Z.memory)); }
  for (const s of ["احكيلي حدوتة", "احكيلي حدوتة تانية", "كمان"]) { const h = await at("star", 3); h.V.say("التورتة"); await h.V.run(4500); const r = h.V.say(s); ok(r && h.X.busy && h.q().id !== "star" && h.q().part === 0, "another one: " + s + " " + JSON.stringify(r)); }
  for (const [s, y] of [["مش عايزة حدوتة", 0], ["عايزة أقولك حكاية", 0], ["عايزة حدوتة ليلى والديب", 0], ["كملي الحدوتة", 1], ["احكيلي حدوتة", 1]]) { const h = house(); h.V.say("فزورة"); h.V.say(s); ok(!!(h.X.state && h.X.state.id === "saga") === !!y, "in a riddle: " + s); }
  { const h = house(); ok(h.X.named1("حدوتة كل يوم") === "saga", "her phone's button finds it by name: " + h.X.named1("حدوتة كل يوم")); }
  // the review of 115: the hero he names; the one they were in the middle of waits
  for (const [s, id] of [["احكيلي حدوتة الضفدعة نطوطة", "frog"], ["احكيلي حدوتة الديك صياح", "clock"], ["عايزة حدوتة بطبوطة", "sun"], ["احكيلي حدوتة سمسمة", "sea"]]) for (const seed of [1, 2, 3]) { const h = house({ seed }); h.V.say(s); ok(h.q() && h.q().id === id && h.q().part === 0, s + " → " + (h.q() && h.q().id)); }
  { const h = await at("star", 2); h.X.end("t"); h.V.say("احكيلي حدوتة نطوطة"); ok(h.q().id === "frog" && h.q().part === 0, "another by its name"); h.X.end("t"); h.V.say("احكيلي حدوتة فلفل"); ok(h.q().id === "star" && h.q().part === 2, "and the first one from where it stood: " + JSON.stringify(h.Z.memory)); }
  // a broken memory is no memory
  { const st = store(); st.m["farida.saga"] = '{"id":"old","part":9}'; const h = house({ store: st }); ok(h.V.say("احكيلي حدوتة") && h.q().part === 0, "begun anew"); }
  console.log(bad ? bad + " of " + n + " failed" : "no errors (" + n + " checks)"); process.exit(bad ? 1 : 0);
})();
