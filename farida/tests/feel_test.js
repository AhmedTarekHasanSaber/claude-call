// build 108: «خمّن وشي» (games.js feel): she makes a face and keeps it, the child says what she feels. Her face is held (face.js wear) whatever else asks for another one; a feeling's name is an
// answer («خايفة»), a child who IS afraid («أنا خايفة») ends the game as ever. node farida/tests/feel_test.js
"use strict";
const fs = require("fs"), vm = require("vm"), path = require("path"), A = path.join(__dirname, "../app/src/main/assets/");
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("BAD: " + m); } };
const FACES = ["joy", "sad", "furious", "scared", "surprised", "sleepy", "shy", "dizzy", "love"], WORD = { joy: "فرحانة", sad: "زعلانة", furious: "متعصبة", scared: "خايفة", surprised: "متفاجئة", sleepy: "نعسانة", shy: "مكسوفة", dizzy: "دايخة", love: "بتحبي" };
const KID = { joy: ["مبسوطة", "إنتي فرحانة", "فرحان", "بتضحكي"], sad: ["بتعيطي", "حزينة", "زعلان"], furious: ["زعلانة", "عصبية", "متنرفزة"], scared: ["خايفه", "مرعوبة", "مخضوضة"], surprised: ["مستغربة", "مندهشة"], sleepy: ["نايمة", "عايزة تنامي", "تعبانة"], shy: ["متكسفة مكسوفة", "خجلانة"], dizzy: ["دوخة", "بتلف"], love: ["قلوب", "بتحبي", "قلب"] };
function house(o) {
  o = o || {}; const W = { localStorage: { m: {}, getItem(k) { return this.m[k] || null; }, setItem(k, v) { this.m[k] = String(v); } }, console, Math, Date, JSON, Intl, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {}, FaridaMoves: { k: {} } }; W.window = W; vm.createContext(W);
  W.FaridaPals = { friend: () => ({ name: "سلمى", g: o.g == null ? 1 : o.g, many: false }), agreed: () => "" }; W.worn = null; W.wears = []; W.Face = o.old ? {} : { wear: (m) => { if (m !== W.worn) W.wears.push(m); W.worn = m; } };
  for (const f of ["looks", "riddles-w", "riddles", "sure", "game-scenes", "game-pics", "games"]) vm.runInContext(fs.readFileSync(A + f + ".js", "utf8"), W, { filename: f });
  W.FaridaGameView = { show() {} }; const X = W.FaridaGames; let t = 1e12; const V = { on: 0, over: 0, told: [], q: 0 }; X.now = () => t; X.reset(); X.seed(o.seed || 7);
  X.talk = { tell: (l) => { V.told.push(l); V.on = t + 900; V.over = t + 3900; return true; }, live: () => null, open: () => true, doubt: () => !!V.doubt, onAt: (f) => (V.on > f && V.on <= t ? V.on : 0), overAt: (f) => (V.over > f && V.over <= t ? V.over : 0), quiet: () => (t > V.over ? t - V.over : 0) };
  V.say = (x) => { const r = X.hear(x, {}); t += 300; if (r) { V.on = t + 900; V.over = t + 3900; } return r; }; V.run = async (ms) => { for (let i = 0; i < ms; i += 250) { t += 250; X.tick(); await null; await null; } };
  return { W, X, V, q: () => X.state.q };
}
const clean = (l) => ok(l && !/[{}|#@«»]|undefined|null|\s{2}/.test(l), "a whole line: " + l);
(async () => {
  for (const s of ["نلعب خمن وشي", "لعبة خمني وشك", "خمن وشي", "لعبة المشاعر", "نلعب لعبة الأحاسيس", "لعبة الوشوش", "نلعب إنتي حاسة بإيه"]) { const h = house(), r = h.V.say(s); ok(r && r.say && h.X.on === "feel", s + " → " + h.X.on); if (r) clean(r.say); }
  for (const s of ["إنتي حاسة بإيه", "أنا زعلانة", "وشك حلو", "اعملي وش زعلان", "أنا خايفة", "إنتي زعلانة مني", "ماما متعصبة أوي", "اعملي وشوش", "بحبك"]) { const h = house(); h.V.say(s); ok(!h.X.busy, "no game: " + s + " → " + h.X.on); }
  for (const g of [0, 1, 2]) for (let seed = 1; seed <= 12; seed++) {
    const h = house({ g, seed: seed * 91 }); clean(h.V.say("نلعب خمن وشي").say); const seen = [];
    for (let i = 0; i < 9; i++) {
      const f = h.W.worn; ok(FACES.includes(f), "a face is on her: " + f); seen.push(f); const others = FACES.filter((x) => x !== f);
      let r = h.V.say(WORD[f]); ok(r && r.say && /أيوه، أنا/.test(r.say), f + " right: " + (r && (r.say || r.line))); clean(r.say); ok(h.X.S.right === i + 1, "counted");
      if (h.X.state.ask) { ok(h.W.worn === null, "three of them: her own face again"); ok(/ولا/.test(r.say), "another?"); clean(h.V.say("كمان").say); } else { ok(h.W.worn === "joy", "glad: " + h.W.worn); await h.V.run(6000); }
    }
    ok(new Set(seen).size === 9, "nine faces before one comes again: " + seen); const last = seen[8]; ok(h.W.worn, "…"); h.X.end("t"); ok(h.W.worn === null, "the end: her own face");
  }
  // each face with children's words, and a wrong one
  for (let i = 0; i < FACES.length; i++) for (const w of KID[FACES[i]]) { const h = house({ seed: 5 }); h.V.say("نلعب خمن وشي"); h.q().f = i; h.X.draw(); const r = h.V.say(w); ok(r && r.say && /أيوه، أنا/.test(r.say) && h.X.busy, FACES[i] + " «" + w + "» → " + (r && (r.say || r.line))); }
  for (const [i, w] of [[0, "زعلانة"], [1, "فرحانة"], [5, "خايفة"], [3, "نعسانة"], [8, "دايخة"]]) { const h = house({ seed: 5 }); h.V.say("نلعب خمن وشي"); h.q().f = i; h.X.draw(); let r = h.V.say(w); ok(r && r.say && h.X.S.wrong === 1 && !/أيوه/.test(r.say) && h.W.worn === FACES[i], FACES[i] + " isn't «" + w + "»: " + (r && r.say)); clean(r.say); r = h.V.say("مش عارفة"); ok(/ولا/.test(r.say), "two to choose from: " + r.say); clean(r.say); r = h.V.say("مش عارفة"); ok(/، (?:عشان)/.test(r.say) && h.W.worn && (h.W.worn !== "joy" || /فرحانة/.test(r.say)), "then she says it: " + r.say); clean(r.say); }
  // a child's own trouble is never an answer; her love isn't a wrong one
  for (const w of ["أنا خايفة", "أنا خايفة من الضلمة", "وقعت", "أنا جعانة", "باي"]) { const h = house(); h.V.say("نلعب خمن وشي"); h.q().f = 3; const r = h.V.say(w); ok(!h.X.busy && !(r && r.say && /أيوه/.test(r.say)) && h.W.worn === null, "her own trouble ends it: " + w); }
  for (const w of ["بحبك يا فريدة", "بتحبيني", "إنتي مش زعلانة", "ماما اشترت لي عروسة كبيرة"]) { const h = house(); h.V.say("نلعب خمن وشي"); h.q().f = 0; const r = h.V.say(w); ok(h.X.S.wrong === 0 && h.X.S.right === 0 && h.X.busy, "no guess: " + w + " → " + (r && (r.say || "talk"))); }
  // the review of build 108: what is said of oneself or of somebody else, an order, a word that only looks like one
  const at = (i, w) => { const h = house(); h.V.say("نلعب خمن وشي"); h.q().f = i; h.X.draw(); const r = h.V.say(w); return { h, r, judged: h.X.S.right + h.X.S.wrong }; };
  for (const w of ["أنا زعلانة عشان ماما زعقتلي", "أنا تعبانة وعايزة ماما", "أنا زعلانة", "هنام", "يلا هنام", "بعيط", "عيطت"]) for (const i of [0, 1, 5]) { const x = at(i, w); ok(!x.judged && !x.h.X.busy, "her own trouble, the game is over: «" + w + "» " + i); }
  for (const w of ["بابا زعلان مني", "ماما بتعيط", "ماما تعبانة", "أخويا نايم", "بتحبي الشوكولاتة", "اعملي وش زعلان", "ارسمي وش فرحان", "ارسمي قلب", "عندي مفاجأة", "هاتي الموبايل", "هاتي", "هادي", "مش زعلانة", "إنتي خايفة من إيه", "مش خايفة"]) for (const i of [0, 1, 3, 4, 8]) ok(!at(i, w).judged, "talk, no guess: «" + w + "» " + i);
  for (const w of ["إنتي خايفة من إيه", "مش خايفة", "خايفة مش كده"]) ok(at(0, w).h.X.busy, "asked of her face: it goes on: " + w);
  { const x = at(0, "هاتي لعبة تانية"); ok(x.h.X.state && x.h.X.state.id !== "feel", "another game is another game"); }
  { const x = at(3, "مش عارفة"); x.h.V.say("مش عارفة"); const r = x.h.V.say("مش عارفة"); ok(/أنا خايفة/.test(r.say) && x.h.W.worn === "scared", "she keeps the face she tells of: " + x.h.W.worn); x.h.V.say("خايفة"); ok(x.h.X.busy, "said after her: no trouble"); }
  { const h = house(); h.V.say("نلعب خمن وشي"); for (const w of ["مش عارفة", "كفاية", "لعبة تانية", "قولي تاني", "زعلانة"]) ok(h.X.fits(w), "soft, and still hers: " + w); ok(!h.X.fits("بابا جاي امتى"), "not hers"); }
  { const h = house(); h.V.say("نلعب خمن وشي"); h.W.Face.worn = null; const f = h.q().f; let put = 0; h.W.Face.wear = (m) => { put++; h.W.Face.worn = m; }; await h.V.run(500); ok(put === 1 && h.W.Face.worn === FACES[f], "she had none on (dozing when it began): put on"); }
  // nobody answers: a hint, two to choose from, the answer, the end; and maybe nobody called her: nothing shows
  { const h = house(); h.V.say("نلعب خمن وشي"); await h.V.run(130000); ok(!h.X.busy && h.V.told.length >= 3 && h.W.worn === null, "nobody plays: over, her face her own (" + h.V.told.length + " lines)"); h.V.told.forEach(clean); }
  { const h = house(); h.V.doubt = true; h.V.say("نلعب خمن وشي"); ok(!h.W.wears.some((x) => x), "not sure anybody called her: no face yet"); }
  { const h = house({ old: true }); ok(!h.X.GAMES.feel.can() && h.X.next() !== "feel", "a page without wear: no such game"); }
  // her face (face.js): held
  { const s = fs.readFileSync(A + "face.js", "utf8"); ok(/if \(st\.worn\) \{ if \(name === "asleep"\)/.test(s) && FACES.every((f) => new RegExp("\\n    " + f + ": +\\{").test(s)), "every face is one of hers"); }
  console.log(bad ? bad + " BAD of " + n : "no errors (" + n + " checks)"); process.exit(bad ? 1 : 0);
})();
