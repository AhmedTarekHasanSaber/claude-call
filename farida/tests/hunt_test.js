// build 109: «هاتيلي حاجة لونها أحمر» (game-hunt.js): she asks for a colour, the child brings a thing, the tablet sees it in its own small picture. node farida/tests/hunt_test.js
"use strict";
const fs = require("fs"), vm = require("vm"), path = require("path"), A = path.join(__dirname, "../app/src/main/assets/");
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("BAD: " + m); } };
const RGB = { red: [205, 40, 45], yellow: [245, 205, 50], green: [60, 160, 70], blue: [35, 90, 200], pink: [235, 100, 165] }, WALL = [178, 172, 164], SKIN = [214, 168, 142];
/** her small picture: a wall, somebody's face, and what is held up: [colour, how much of the picture] */
function pic(things, light) { const px = new Uint8ClampedArray(64 * 48 * 4), k = light || 1, put = (x, y, c) => { const j = (y * 64 + x) * 4; for (let i = 0; i < 3; i++) px[j + i] = c[i] * k; px[j + 3] = 255; };
  for (let y = 0; y < 48; y++) for (let x = 0; x < 64; x++) put(x, y, Math.hypot(x - 32, (y - 16) * .8) < 9 ? SKIN : WALL);
  (things || []).forEach(([c, share, x0], i) => { const w = Math.round(Math.sqrt(share * 64 * 48)); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) put(Math.min(63, (x0 == null ? 4 + i * 24 : x0) + x), Math.min(47, 26 + y - Math.max(0, w - 20)), RGB[c]); }); return px; }
function house(o) {
  o = o || {}; const W = { localStorage: { m: {}, getItem(k) { return this.m[k] || null; }, setItem(k, v) { this.m[k] = String(v); } }, console, Math, Date, JSON, Intl, setTimeout, clearTimeout, setInterval: () => 1, clearInterval() {}, FaridaMoves: { k: {} } }; W.window = W.self = W.globalThis = W; vm.createContext(W);
  W.FaridaPals = { friend: () => ({ name: "سلمى", g: o.g == null ? 1 : o.g, many: false }), agreed: () => "" }; W.Face = { wear() {} };
  for (const f of ["looks", "riddles-w", "riddles", "sure", "game-scenes", "game-pics", "games", "read/book", "game-read", "game-hunt"]) vm.runInContext(fs.readFileSync(A + f + ".js", "utf8"), W, { filename: f });
  W.views = []; W.FaridaGameView = { show: (v) => W.views.push(v) }; const X = W.FaridaGames, H = W.FaridaHunt; let t = 1e12; const V = { on: 0, over: 0, told: [], q: 0, see: o.see || [], lum: 120 }; X.now = () => t; X.reset(); X.seed(o.seed || 7);
  if (!o.blind) H.eye = () => ({ px: pic(V.see, V.lum < 40 ? .3 : 1), at: Math.floor(t / 500), lum: V.lum });
  X.talk = { tell: (l) => { V.told.push(l); V.on = t + 900; V.over = t + 3900; return true; }, live: () => null, open: () => true, doubt: () => false, onAt: (f) => (V.on > f && V.on <= t ? V.on : 0), overAt: (f) => (V.over > f && V.over <= t ? V.over : 0), quiet: () => (t > V.over && t > V.q ? t - Math.max(V.over, V.q) : 0) };
  V.say = (x) => { const r = X.hear(x, {}); t += 300; if (r) { V.on = t + 900; V.over = t + 3900; } return r; }; V.run = async (ms) => { for (let i = 0; i < ms; i += 250) { t += 250; X.tick(); await null; await null; } };
  return { W, X, H, V, q: () => X.state && X.state.q };
}
const clean = (l) => ok(l && !/[{}|#@«»]|undefined|null|\s{2}/.test(l), "a whole line: " + l), ID = ["red", "yellow", "green", "blue", "pink"];
(async () => {
  for (const s of ["نلعب لعبة الألوان", "العبي معايا ألوان", "عايزة لعبة الألوان", "نلعب مهمة سرية"]) { const h = house(), r = h.V.say(s); ok(h.X.busy && h.X.state.id === "hunt" && r && /حاجة لونها/.test(r.say), "it begins: " + s + " " + (r && (r.say || r.line))); }
  for (const s of ["عايزة ألوان جديدة", "لوني القطة", "لون العربية إيه", "عندي مهمة في الشغل", "بابا جابلي علبة ألوان", "إيه لونك المفضل", "هاتي حاجة حلوة", "ارسمي بالألوان"]) { const h = house(); h.V.say(s); ok(!h.X.busy, "talk, no game: " + s); }
  for (const g of [0, 1, 2]) for (const L of ["hunt", "huntNext", "huntSeen", "huntNear", "huntTrust", "huntSlow", "huntSwap"]) { const h = house({ g }); for (let i = 0; i < 3; i++) clean(h.X.kit.say(L, "أحمر")); }
  // a whole round: three things of three colours held up, seen without a word
  for (const g of [0, 1, 2]) for (let seed = 1; seed <= 8; seed++) {
    const h = house({ g, seed: seed * 77 }), had = []; clean(h.V.say("نلعب لعبة الألوان").say);
    for (let i = 0; i < 3; i++) {
      const c = h.q().c; ok(!had.includes(c), "another colour each time"); had.push(c); const v = h.W.views.slice(-1)[0]; ok(v.eyes.every((e) => e.cells[0].p === "paint-" + c), "its splash in both eyes"); ok(h.W.FaridaPics.by["paint-" + c], "drawn");
      await h.V.run(9000); ok(!h.X.S.right || h.X.S.right === i, "not a thing yet: nothing counted"); h.V.see = [[ID.find((x) => x !== c), .08]]; const k = h.V.told.length; await h.V.run(3000); ok(h.V.told.length === k, "another colour held up: not it");
      h.V.see = [[c, .07]]; await h.V.run(2000); ok(h.X.S.right === i + 1 && h.V.told.length === k + 1 && /شايفة|أهي/.test(h.V.told[k]), "seen: " + h.V.told.slice(k)); clean(h.V.told[k]); ok(h.W.views.slice(-1)[0].eyes[0].cells[0].hot === 1, "a ring round it"); h.V.see = []; if (i < 2) await h.V.run(4000);
    }
    ok(h.X.state.ask && /ولا/.test(h.V.told.slice(-1)[0]), "three, and another?"); clean(h.V.say("كمان").say); ok(h.X.state.id === "hunt" && !h.X.state.ask, "once more");
  }
  // what somebody wears isn't asked for, and coming nearer in it isn't an answer
  for (let s = 1; s < 30; s++) { const h = house({ seed: s * 13, see: [["pink", .12, 6]] }); h.V.say("نلعب لعبة الألوان"); ok(h.q().c !== "pink", "a pink pyjama: pink isn't asked for"); }
  { const h = house({ see: [["pink", .015, 6]] }); h.V.say("نلعب لعبة الألوان"); h.q().c = "pink"; h.q().base = .015; await h.V.run(6000); h.V.see = [["pink", .03, 6]]; await h.V.run(3000); ok(!h.X.S.right, "a small thing a little nearer: no"); }
  // said, and not seen: closer; and the second time she believes it
  { const h = house(); h.V.say("نلعب لعبة الألوان"); await h.V.run(8000); const r = h.V.say("خلاص جبتها"); ok(r && /قرب|ارفع/.test(r.say) && h.X.busy, "«خلاص جبتها» is no «stop»: " + (r && r.say)); await h.V.run(1500); const r2 = h.V.say("أهي يا فريدة"); ok(/مصدقا/.test(r2.say) && h.X.S.right === 1 && h.H.S.trust === 1, "she believes it: " + r2.say); }
  { const h = house(); h.V.say("نلعب لعبة الألوان"); await h.V.run(8000); h.V.see = [[h.q().c, .05]]; const r = h.V.say("لقيتها"); ok(/شايفة|أهي/.test(r.say), "said and seen at once: " + r.say); }
  // on the way they talk to each other
  { const h = house(); h.V.say("نلعب لعبة الألوان"); await h.V.run(8000); for (const w of ["ماما فين الكورة بتاعتي", "تعالي ندور في الأوضة", "بابا شفت العربية"]) ok(h.X.own(w, true, false) === "pass" && h.X.own(w, false, false) === "wait", "not to her: " + w); for (const w of ["جبتها", "مش لاقية حاجة", "كفاية", "لعبة تانية", "يا فريدة لون إيه", "وقعت"]) ok(h.X.own(w, true, false) === null, "hers: " + w); ok(h.X.own("ماما فين الكورة", true, true) === null, "with her name: hers"); }
  // no luck: where to look, then another colour; trouble and «كفاية» end it
  { const h = house(); h.V.say("نلعب لعبة الألوان"); await h.V.run(6000); const c = h.q().c, r = h.V.say("مش لاقية"); ok(/ممكن تكون/.test(r.say) && h.q().c === c, "where to look: " + r.say); clean(r.say); const r2 = h.V.say("مش لاقية"); ok(/نغيّر/.test(r2.say), "another colour: " + r2.say); await h.V.run(4000); ok(h.q().c !== c && !h.X.S.right, "changed, nothing counted"); }
  for (const w of ["كفاية", "وقعت", "باي"]) { const h = house(); h.V.say("نلعب لعبة الألوان"); h.V.say(w); ok(!h.X.busy, "over: " + w); }
  // nobody comes back: one word, one more, the end; a talk may wait for them meanwhile
  { const h = house(); h.V.say("نلعب لعبة الألوان"); ok(h.X.waits() > 60000, "the talk waits"); await h.V.run(30000); ok(!h.V.told.length, "half a minute of peace"); await h.V.run(60000); ok(!h.X.busy && h.V.told.length === 2 && h.X.waits() === 0, "then it is over: " + h.V.told); h.V.told.forEach(clean); }
  // a dark room or no camera: the game isn't there
  { const h = house(); h.V.lum = 10; ok(!h.X.GAMES.hunt.can(), "dark: no such game"); const r = h.V.say("نلعب لعبة الألوان"); ok(!h.X.busy || h.X.state.id !== "hunt", "not begun"); void r; } { const h = house({ blind: true }); ok(!h.X.GAMES.hunt.can(), "no camera: no such game"); }
  // his board over it: that time isn't theirs
  { const h = house(); h.V.say("نلعب لعبة الألوان"); await h.V.run(8000); const o = h.q().over; h.X.GAMES.hunt.held(true); await h.V.run(0); h.X.GAMES.hunt.held(false); ok(h.q().over === o, "held for no time: nothing moved"); }
  // ---- the review of Dec 26
  const at8 = async (o) => { const h = house(o); h.V.say("نلعب لعبة الألوان"); await h.V.run(8000); return h; };
  for (const w of ["بصي أنا وقعت", "شوفي إيدي اتعورت", "بصي عايزة الحمام", "جعانة خدي", "كفاية كده", "كفاية كده يا فريدة", "يلا كفاية كده", "باي دي", "لعبة تانية دي", "خلاص كده", "بصي بطني وجعاني"]) { const h = await at8(); ok(h.X.own(w, true, false) == null, "heard, not passed over: " + w); const r = h.V.say(w); ok(!r || !/قرب|ارفع|مصدقا/.test(r.say || ""), "no «closer» for: " + w + " → " + (r && r.say)); }
  for (const w of ["بطني وجعاني", "أنا تعبانة", "عايزة أعمل بيبي", "مالقيتش", "ملقتش حاجة", "مفيش", "مفيش حاجة حمرا", "مش لقياها", "يعني إيه أحمر", "أحمر إيه", "لأ", "زهقت أوي", "العبي استغماية", "نلعب فزورة", "عايزة ألعب حجرة ورقة مقص"]) { const h = await at8(); ok(h.X.own(w, true, false) == null, "hers to answer: " + w); }
  for (const w of ["مالقيتش", "ملقتش حاجة", "مفيش", "مش لقياها"]) { const h = await at8(), r = h.V.say(w); ok(r && /ممكن تكون/.test(r.say), "where to look: " + w + " → " + (r && r.say)); }
  for (const [w, id] of [["العبي استغماية", "hide"], ["نلعب فزورة", "riddle"]]) { const h = await at8(); h.V.say(w); ok(h.X.busy && h.X.state.id !== "hunt", "another game: " + w); void id; }
  { const h = await at8(), c = h.q().c; h.V.see = [[c, .07]]; await h.V.run(1500); ok(h.X.S.right === 1, "seen"); for (let i = 0; i < 6; i++) { ok(h.X.own("أهي!", true, false) === "pass", "«أهي!» right after it is about the same thing (" + i + ")"); await h.V.run(500); } ok(h.X.S.right === 1, "one thing, one point"); h.V.see = []; await h.V.run(6000); ok(h.X.own("أهي!", true, false) == null, "and a while later it is the next one"); }
  { const h = await at8(); await h.V.run(59000); const r = h.V.say("جبتها"); ok(r && h.X.busy, "back after a minute"); h.V.see = [[h.q().c, .07]]; await h.V.run(9000); ok(h.X.S.right === 1, "and there is time to show it"); }
  { const h = await at8(); await h.V.run(59000); h.V.say("قولي تاني"); await h.V.run(12000); ok(h.X.busy, "«قولي تاني» after a minute: the game waits on"); }
  { const h = await at8(); h.X.talk.quiet = () => 0; await h.V.run(150000); ok(!h.X.busy, "a television that never stops: it ends all the same"); }
  for (const w of ["قوليلي حاجة مهمة", "عايزة أقولك حاجة مهمة", "عندك حاجة مهمة", "هاتي لون تاني"]) for (const g of ["نلعب فزورة", "لعبة العد"]) { const h = house(); h.V.say(g); const id = h.X.state && h.X.state.id; h.V.say(w); ok(!h.X.state || h.X.state.id !== "hunt", id + " isn't left for: " + w); }
  for (const w of ["دي لعبة مهمة أوي", "ماما جابت لعبة ألوان", "اشتريت لعبة الألوان", "بابا بيقول العبي لون", "ماما قالت دي حاجة مهمة"]) { const h = house(); h.V.say(w); ok(!h.X.busy, "no game begins: " + w); }
  { const h = await at8(); ok(!h.X.fits("الراجل ده جه من هناك") && h.X.fits("لقيتها أهي"), "a television's «ده» doesn't play"); }
  { const h = await at8(); h.V.say("جبتها"); h.V.see = [[h.q().c, .07]]; await h.V.run(1500); const r = h.X.S.right; h.V.say("جبتها أهي"); ok(r === 1 && h.X.S.right === 1, "the same words, whole now: won once"); }
  { const h = await at8(); h.V.see = [[h.q().c, .06]]; await h.V.run(500); h.V.see = []; await h.V.run(2000); ok(!h.X.S.right, "somebody walks by in that colour"); }
  for (let s = 1; s < 25; s++) { const h = house({ seed: s * 13, see: [["pink", .015, 6]] }); h.V.say("نلعب لعبة الألوان"); ok(h.q().c !== "pink", "a little pink on them: another colour, there are others"); }
  // the colours themselves: skin and a wall are none of them; under a yellow lamp too
  { const h = house(), lamp = (px) => { for (let j = 0; j < px.length; j += 4) { px[j] *= 1.05; px[j + 1] *= .92; px[j + 2] *= .72; } return px; }; for (const c of ID) { ok(h.H.patch(pic([]), c) < .005 && h.H.patch(lamp(pic([])), c) < .01, "an empty room has no " + c); for (const l of [(x) => x, lamp]) { const v = ID.map((x) => h.H.patch(l(pic([[c, .08]])), x)); ok(v[ID.indexOf(c)] > .06 && v.every((x, i) => ID[i] === c || x < .02), c + " is " + c + " alone: " + v.map((x) => x.toFixed(3))); } } }
  console.log(bad ? bad + " BAD of " + n : "no errors (" + n + " checks)"); process.exit(bad ? 1 : 0);
})();
