// node farida/tests/engine_test.js: how a talk with her goes, from her name to her goodbye, against a made-up room, Google
// and NAS on a fast clock (engine_fake.js), with the real talk.js, live.js, turn.js and voice-tablet.js.
// Dec 22, he said: «فريده بتتكلم من غير ماحد ينادي اسمها / ولما نناديها متردش او تتاخر فالرد / و سعات كتير ترد غلط / و بتقول
// مع السلامه كتير و متردش علي كلامنا»: each of the four has its rows here. Prints «no errors» and exits 0.
// Every talk runs twice: in WORDS (the phone's voice, the one he chose: scribe.js writes his turn down and she is asked in
// writing) and in SOUND (a voice that hears by itself gets his turn's sound between our own marks).
"use strict";
const { world } = require("./engine_fake.js");
const fails = []; let n = 0, name = "";
const ok = (c, what) => { n++; if (!c) fails.push(name + ": " + what); return !!c; };
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ": " + JSON.stringify(a) + " ≠ " + JSON.stringify(b));
const ALL = [], only = process.argv[2];
let way = "words"; const words = () => way === "words";
// WAY=words | sound: only that half (two processes at the same time take half as long)
const it = (t, f, ways) => { if (!only || t.includes(only)) for (const w of ways || ["words", "sound"]) if (!process.env.WAY || process.env.WAY === w) ALL.push([t, f, w]); };
/** a room she lives in: her page is up, her settings came, a session is ready (somebody is in front) */
async function home(o) { const W = world(at(o)); await W.run(9000); return W; }
const at = (o) => { o = Object.assign({}, o); if (!words()) o.conf = Object.assign({ talk: { models: ["gemini-4-live"] } }, o.conf); return o; };
/** his turns that were over: when, and which frames of the room went out for each */
const over = (W) => (words() ? W.G.written : W.G.turns);
/** he calls her; the NAS writes it down. sure: true = heard twice at once, else the second hearing says `again` */
function call(W, text, ms, db, x) { x = x || {}; W.N.hear = () => ({ text, name: true, sure: !!x.sure }); return W.say(text, ms, db == null ? -30 : db); }
const G0 = (W) => { W.G.answer = () => ({ words: "أهو", ms: 700, sec: 1 }); };
const texts = (ws) => ws.sent.map((x) => x.m.clientContent ? x.m.clientContent.turns[0].parts.map((p) => p.text || "").join("") : (x.m.realtimeInput && x.m.realtimeInput.text) || "").filter(Boolean);

it("her name and an ask: answered in seconds, by the ready session, only his words sent", async () => {
  const W = await home();
  ok(W.S.warm && W.S.warm.ok, "a session waits while somebody is in front"); same(W.kinds(W.G.voices[0]), ["setup"], "nothing of the room goes to it");
  W.mindNote = "(معلومة: الساعة تلاتة)"; const s = call(W, "فريدة الساعة كام دلوقتي", 1700); await W.run(6000);
  const ws = W.G.voices[0], a = W.aloud();
  if (words()) { same(W.kindsOf(ws), ["setup", "say"], "asked once, in writing"); same(W.kindsOf(W.G.pens[0]).slice(0, 4), ["setup", "start", "audio", "end"], "his turn goes to the ears, with our own marks"); ok(/الساعة كام دلوقتي$/.test(texts(ws)[0]) && texts(ws)[0].split("\n\n").length > 1, "the time and his words in one message"); }
  else { same(W.kindsOf(ws).slice(0, 5), ["setup", "note", "start", "audio", "end"], "the time as a silent note, then his turn with our own marks"); ok(ws.sent[1].m.clientContent.turnComplete === false, "the note starts no turn");
    ok(!W.kinds(ws).includes("streamEnd") && !W.kinds(ws).includes("say"), "nothing else asks her to talk"); }
  same(W.G.turns.map((t) => t.text), ["فريدة الساعة كام دلوقتي"], "Google heard his whole sentence, once");
  const f = over(W)[0].frames; ok(f.every((x, i) => !i || x === f[i - 1] + 1), "every frame once, in order"); ok(f[0] <= W.frameAt(s.from), "from a little before his first word");
  ok(over(W)[0].at - s.to <= 900 && W.G.turns[0].at - s.to <= 1300, "his turn is over 0.7 s after his last word: " + (over(W)[0].at - s.to) + ", asked at " + (W.G.turns[0].at - s.to));
  ok(a.first - s.to < 2300, "her voice comes " + Math.round(a.first - s.to) + " ms after his last word (Google's own 0.9 s in it)");
  same([W.S.dbt.yes, W.S.dbt.no, W.S.answers, W.S.turns], [1, 0, 1, 1], "counted"); ok(W.S.lat.r[0] > 1000 && W.S.lat.r[0] < 2600, "her heartbeat says how long he waited: " + W.S.lat.r[0]);
  void 0;
});
it("not her name after all: not a sound, not a word kept", async () => {
  const W = await home(); W.N.again = { name: false, ms: 1200 }; W.G.answer = () => ({ words: "أهلا", ms: 300, sec: 1 });
  W.N.hear = () => ({ text: "فريدة", name: true, sure: false }); W.say("الجو النهارده حلو قوي", 2200, -36);
  await W.run(9000);
  same([W.S.state, W.S.lastEnd, W.S.dbt.no], ["idle", "not her name", 1], "the talk closes"); same(W.aloud().n, 0, "her answer to it never comes out");
  same(W.mind.length, 0, "the room's words don't go to her memory"); ok(!W.S.asleep, "her eyes stay as they were with somebody in front");
  await W.run(6000); ok(W.S.warm && W.S.warm.ok, "a session waits again");
});
it("the second hearing is late: Google's own words say her name", async () => {
  const W = await home(); W.N.again = { name: null, ms: 6000 }; const s = call(W, "فريدة قوليلي نكتة", 1500); await W.run(5000);
  same([W.S.sureBy, W.S.dbt.yes], ["google", 1], "sure by Google's words"); ok(W.aloud().first - s.to < 2300, "no wait for the NAS: " + (W.aloud().first - s.to));
});
it("nobody can tell: the first hearing counts, a little later", async () => {
  const W = await home(); W.N.again = () => null; W.G.pen = () => null; W.G.hints = false; W.G.answer = () => ({ words: "أيوه", ms: 600, sec: 1, wrote: "" }); const s = call(W, "فريدة قوليلي نكتة", 1500); await W.run(8000);
  if (words()) return same([W.S.state, W.S.lastEnd, W.aloud().n], ["idle", "not her name", 0], "in writing: the ears at Google heard nobody and the NAS can't say: not a sound");
  same([W.S.sureBy, W.S.dbt.trust], ["trust", 1], "trusted"); const d = W.aloud().first - s.to; ok(d > 2500 && d < 5200, "held until then: " + d);
});
it("a TV that goes on and isn't her name: the turn is forced to an end and closed silently", async () => {
  const W = await home(); W.N.again = { name: false, ms: 900 }; W.N.hear = () => ({ text: "يا فريدة", name: true, sure: false });
  W.say("نشرة الأخبار من القاهرة وفيها", 30000, -34); await W.run(9500);
  same([W.S.dbt.no, W.S.lastEnd, W.aloud().n], [1, "not her name", 0], "closed within seconds"); same(W.S.turns, 1, "one look at it, no more");
  const V = await home(); V.N.again = () => null; V.N.hear = W.N.hear; for (let i = 0; i < 9; i++) V.later(() => V.say("وفي أسوان الجو حار جدا", 2900, -34), i * 3000); await V.run(13000); same([V.S.dbt.no, V.S.dbt.trust, V.S.turns, V.aloud().n], [1, 0, 1, 0], "the NAS busy: Google's words close it");
});
it("a TV behind him: his turn ends with him, nothing of the TV goes on", async () => {
  const W = await home({ room: -47 }); const s = call(W, "فريدة شغلي النور", 1600, -27); await W.run(4500);
  same(W.G.turns.length, 1, "one turn"); ok(W.G.turns[0].at - s.to < 1000, "over " + (W.G.turns[0].at - s.to) + " ms after his last word, whatever the TV says");
  const at = W.now; W.say("كلام التلفزيون كتير قوي هنا", 9000, -43); await W.run(9000);
  same(W.G.turns.length, 1, "the TV starts no turn"); ok(!W.kinds(W.G.voices[0], at).includes("audio"), "nothing of it is sent");
  await W.run(9000); same(W.S.state, "idle", "and it doesn't keep the talk open"); same(W.S.lastEnd, "quiet", "closed on her side's quiet");
});
it("a second ask needs no name; her own echo is no ask", async () => {
  const W = await home({ echo: -40 }); call(W, "فريدة الجو ايه", 1300, -28); W.G.answer = (t, ws, k) => ({ words: "رد " + k, ms: 700, sec: 3 }); await W.run(7600);
  same(W.G.turns.length, 1, "her voice coming back through the mic starts nothing"); ok(W.S.state === "open", "she listens on");
  const s = W.say("طب وبكرة هتبقى ايه", 1400, -31); await W.run(5500);
  same(W.G.turns.map((t) => t.text), ["فريدة الجو ايه", "طب وبكرة هتبقى ايه"], "his second ask, whole"); ok(W.aloud(s.to).first - s.to < 2200, "answered in " + (W.aloud(s.to).first - s.to));
});
it("he talks over her: she stops, the rest of that answer never comes back, the new ask is answered", async () => {
  const W = await home({ echo: -42 }); W.G.answer = (t, ws, k) => ({ words: "حكاية طويلة", ms: 700, sec: k === 1 ? 12 : 1 }); call(W, "فريدة احكيلي حكاية", 1500, -30); await W.run(6500);
  ok(W.aloudNow(), "she is telling it"); const s = W.say("لا خلاص قوليلي الساعة كام", 1800, -24); await W.run(1500);
  ok(!W.aloudNow(), "she stopped for him"); await W.run(5000); const a = W.aloud(s.from + 1400);
  same(a.ids, [2], "only the new answer is heard after that"); same(W.S.cuts, 1, "one cut"); same(W.G.turns[1] && W.G.turns[1].text, "لا خلاص قوليلي الساعة كام", "his words over her, whole");
});
it("not for her: the newer voice says nothing at all; twice in a row ends the talk, without a goodbye", async () => {
  const W = await home(); call(W, "فريدة الساعة كام", 1400); await W.run(6500); W.G.answer = () => ({ silent: 1 });
  W.say("يا ماما فين الجزمة بتاعتي", 1500, -31); await W.run(7600); same([W.S.state, W.S.quiets], ["open", 1], "she kept quiet once: still open"); ok(W.S.answers === 1, "not an answer");
  const at = W.now; W.say("شوفي تحت السرير هناك", 1500, -31); await W.run(7600); same([W.S.state, W.S.lastEnd], ["idle", "not for her"], "closed after the second"); same(W.aloud(at).n, 0, "silently");
});
it("only her name: «أيوه؟», then what he wants", async () => {
  const W = await home(); W.G.answer = (t) => /كام/.test(t) ? { words: "تلاتة", ms: 800, sec: 1 } : { words: "أيوه؟", ms: 600, sec: .6 }; const s = call(W, "فريدة", 600); await W.run(4300);
  ok(W.aloud().n > 0 && W.aloud().first - s.to < 3600, "she answers her name: " + (W.aloud().first - s.to)); const q = W.say("الساعة كام", 1000, -31); await W.run(3500);
  same(W.G.turns.map((t) => t.text), ["فريدة", "الساعة كام"], "two turns"); ok(W.aloud(q.to).first - q.to < 2300, "answered: " + (W.aloud(q.to).first - q.to));
});
it("her name and a breath before the ask: one turn", async () => {
  const W = await home(); call(W, "فريدة", 550); W.later(() => W.say("شغليلي قرآن", 1100, -31), 1350); await W.run(7000);
  same(W.G.turns.map((t) => t.text), ["فريدة شغليلي قرآن"], "the pause after her name doesn't cut it");
});
it("her name was sure and Google said nothing: told once more, and she answers", async () => {
  const W = await home(); W.G.answer = (t) => /ردّي عليا|مستنيك/.test(t) ? { words: "أيوه؟", ms: 500, sec: .7 } : { silent: 1, wrote: "" }; W.G.kick = (t) => ({ words: "أيوه؟", ms: 500, sec: .7 }); const s = call(W, "فريدة", 600, -30); await W.run(8500);
  same(texts(W.G.voices[0]).filter((t) => /كان ليكي|ردّي عليا|مستنيك/.test(t)).length, 1, "one nudge"); ok(W.aloud().n > 0 && W.aloud().first - s.to < 6200, "she answered at " + (W.aloud().first - s.to)); same(W.G.voices.filter((x) => x.n).length, 1, "on the same session");
});
it("a look is done by the tablet itself, at once: Google has no tool for her face and is only told so (its session broke on it 20 times of 24)", async () => {
  const seen = [], face = { talk() {}, get mode() { return ""; }, moods: () => ["love", "happy", "wink", "sad", "shy", "joy", "dizzy", "surprised"], set: (m) => seen.push(m), bounce() {} }, W = await home({ before: (win) => { win.Face = new Proxy(face, { get: (t, k) => (k in t ? t[k] : () => undefined) }); } });
  W.G.answer = () => ({ words: "أهو يا باشا", ms: 700, sec: 1 }); const names = ((W.G.voices[0].setup.tools || [{}])[0].functionDeclarations || []).map((d) => d.name);
  ok(!names.some((x) => /face/.test(x)) && names.length >= 11, "no tool for her face: " + names); ok(/YOUR FACE moves by itself/.test(JSON.stringify(W.G.voices[0].setup.systemInstruction)), "her instructions say so");
  const s = call(W, "فريدة اغمزي", 1000, -30, { sure: true }), n0 = seen.length; await W.until(() => seen.length > n0, 4000); ok(W.now - s.to < (words() ? 1500 : 2500), "her eye winks " + (W.now - s.to) + " ms after his last word"); await W.run(5000);
  same([seen.filter((m) => m === "wink").length, W.S.looks], [1, 1], "once"); ok(W.aloud().n > 0, "and she says something with it");
  if (words()) ok(/\(وشك بيعملها دلوقتي لوحده\. قولي معاها جملة صغيرة وبس\.\)\n\n/.test(W.G.turns[0].all), "Google is told: " + W.G.turns[0].all.slice(-120));
  W.say("تاني", 500, -30); await W.run(6000); same(seen.filter((m) => m === "wink").length, 2, "«تاني»: once more");
  W.say("الساعة كام دلوقتي", 1300, -30); await W.run(6000); W.say("تاني", 500, -30); await W.run(6000); same(seen.filter((m) => m === "wink").length, 2, "«تاني» after something else isn't her face");
});
it("what the tablet knows for certain is written beside his question: the time as it is said; a game with no name gets one", async () => {
  if (!words()) return; const W = await home(); W.win.FaridaPlug = new Proxy({ timeSay: () => "تسعة ونص وخمسة بالليل", policy: () => true, decls: () => [], screenDecl: (d) => d, contextLine: () => "" }, { get: (t, k) => (k in t ? t[k] : () => undefined) }); W.G.answer = () => ({ words: "الساعة تسعة ونص وخمسة بالليل", ms: 700, sec: 1.4 });
  call(W, "فريدة الساعة كام دلوقتي", 1400, -30, { sure: true }); await W.run(6000); const all = () => W.G.turns.map((x) => x.all).join(" ¶ ");
  ok(/\(الساعة دلوقتي تسعة ونص وخمسة بالليل\. قوليهاله كده بالظبط\.\)\n\n/.test(all()), "the time beside it: " + all().slice(-200));
  W.say("تعالي نلعب", 900, -30); await W.run(6000); ok(/ابدئي معاه «[^»]+» دلوقتي/.test(W.G.turns.slice(-1)[0].all), "a game is named: " + W.G.turns.slice(-1)[0].all.slice(-120));
  W.say("النهارده كان يوم طويل", 1300, -30); await W.run(6000); ok(!/\((?:ابدئي|الساعة)/.test(W.G.turns.slice(-1)[0].all), "nothing beside the rest: " + W.G.turns.slice(-1)[0].all.slice(-120));
});
it("a look in a talk that isn't sure to be hers waits for her name", async () => {
  const seen = [], face = { talk() {}, get mode() { return ""; }, moods: () => ["wink"], set: (m) => seen.push(m), bounce() {} }, W = await home({ before: (win) => { win.Face = new Proxy(face, { get: (t, k) => (k in t ? t[k] : () => undefined) }); } });
  W.N.again = { name: false, ms: 1500 }; G0(W); call(W, "اغمزي يا مجيدة", 1000, -30); await W.run(7000); same([seen.filter((m) => m === "wink").length, W.aloud().n], [0, 0], "not her name after all: her eyes do nothing");
  const V = await home({ before: (win) => { win.Face = new Proxy(face, { get: (t, k) => (k in t ? t[k] : () => undefined) }); } }); V.N.again = { name: true, ms: 1500 }; call(V, "فريدة اغمزي", 1000, -30); await V.run(7000); same(seen.filter((m) => m === "wink").length, 1, "hers: the look comes when it is sure");
});
it("tools: a game before any word asks for a small word; after her words it stays silent, beside the answer", async () => {
  const W = await home(); let back = [];
  W.G.toolBack = (r) => { back.push(r); return r[0].scheduling === "SILENT" ? null : { words: "يلا!", ms: 400, sec: .6 }; };
  W.G.answer = (t, ws, k) => k === 1 ? { ms: 500, tools: [{ name: "make_faces", args: { style: "funny" } }], sec: 0 } : { words: "آه", ms: 400, sec: .6, tools: [{ name: "face", args: { mood: "love" } }], toolMs: 700 };
  const s = call(W, "فريدة العبي معايا يا حبيبتي", 1900); await W.run(6500);
  same(back.length, 1, "the game ran once"); ok(back[0] && back[0][0].scheduling === undefined && /كلمة/.test(back[0][0].response.result), "she is asked for a small word: " + JSON.stringify(back[0])); ok(W.aloud().n > 0 && W.aloud().first - s.to < 3000, "he hears her");
  same(W.S.state, "open", "no goodbye to a child who asks for a game"); W.say("حلو قوي يا حبيبتي", 1300, -31); await W.run(5000);
  ok(back[1] && back[1][0].scheduling === "SILENT" && !("scheduling" in back[1][0].response), "a face after her words: silent, said beside the answer: " + JSON.stringify(back[1]));
});
it("a tool answered and she said nothing: its answer again with his own words, once; after a word of hers only what was asked to know", async () => {
  const W = await home(); let k = 0; W.G.toolBack = () => ({ ms: 400, sec: 0 });
  W.G.answer = (t, ws, n, x) => (++k === 1 ? { ms: 500, tools: [{ name: "send_command", args: { command: "شغل الدفاية" } }], sec: 0 } : k === 2 ? { words: "بعته", ms: 500, sec: .8 } : { words: "ثانية أشوف", ms: 400, sec: .8, tools: [{ name: k === 3 ? "send_command" : "house_status", args: { command: "شغل المروحة" } }], toolMs: 700 });
  const s = call(W, "فريدة شغلي الدفاية", 1700); await W.run(8000);
  same(W.G.turns.length, 2, "asked again once"); const x = W.G.turns[1]; ok(x && /^\([\s\S]{3,}\)\n\n[\s\S]*شغلي الدفاية/.test(x.all), "the answer, then his words: " + (x && x.all.slice(0, 120))); ok(W.aloud().n > 0 && W.aloud().first - s.to < 5000, "he hears it at " + (W.aloud().first - s.to));
  W.say("شغلي المروحة كمان", 1300, -31); await W.run(8000); same(W.G.turns.length, 3, "a thing done after a word of hers: no more words");
  W.say("النت عامل ايه", 1200, -31); await W.run(8000); same(W.G.turns.length, 5, "what he asked to know is told all the same, once"); same(W.S.state, "open", "and the talk goes on");
}, ["words"]);
it("she says it is done and called nothing: told to do it, once; a question back, a joke or a talk about it: never", async () => {
  const W = await home(); W.S.tune = Object.assign({}, W.S.tune, { house: false }); let k = 0; const said = ["بعته أشغل يوتيوب على الماك", null, "حاضر", "حاضر", "بعته من شوية ولسه مردش", "أقفل الراوتر كمان؟"]; W.G.toolBack = () => ({ ms: 400, sec: 0 });
  W.G.answer = () => { const x = said[k++]; return x === null ? { ms: 500, tools: [{ name: "send_command", args: { command: "شغل يوتيوب" } }], sec: 0 } : { words: x, ms: 500, sec: .9 }; };
  const s = call(W, "فريدة شغلي يوتيوب على الماك", 1700); await W.run(8000);
  same(W.G.turns.length, 2, "told once"); const x = W.G.turns[1]; ok(x && /^\([\s\S]{3,}\)\n\n[\s\S]*شغلي يوتيوب على الماك/.test(x.all), "that nothing happened, then his words: " + (x && x.all.slice(0, 140))); same(W.N.posts.filter((q) => /farida\/cmd/.test(q.u)).length, 1, "and the house got it, once"); void s;
  W.say("اقفلي التلفزيون", 1200, -31); await W.run(9000); same(W.G.turns.length, 4, "«حاضر» alone is not doing it; and she is told once, not for ever");
  W.say("هو اشتغل", 1000, -31); await W.run(7000); same(W.G.turns.length, 5, "a talk about it is only a talk");
  W.say("اقفلي الراوتر", 1100, -31); await W.run(7000); same(W.G.turns.length, 6, "her question back is not a promise"); same(W.S.state, "open", "and the talk goes on"); same(W.S.empty, 2, "counted");
}, ["words"]);
it("an empty turn (no word, no tool) is a slip of Google's: asked again as anybody would, twice at most", async () => {
  const W = await home(); let k = 0; W.G.silentMs = 400; W.G.answer = () => (++k === 2 || k >= 4 ? { silent: 1 } : { words: k === 1 ? "أيوه" : "باريس", ms: 500, sec: .7 });
  call(W, "فريدة", 600, -30, { sure: true }); await W.run(4000); const s = W.say("عاصمة فرنسا ايه", 1300, -31); await W.run(6500);
  same(W.G.turns.length, 3, "asked again once"); ok(/مستنيك/.test(W.G.turns[2].all) && !/فرنسا/.test(W.G.turns[2].all), "without the words that came back empty: " + W.G.turns[2].all.slice(0, 90)); ok(W.aloud().n > 1, "and he hears the answer"); same([W.S.blankN, W.S.blankOk, W.S.quietN], [1, 1, 0], "counted, not as her silence"); void s;
  W.say("هات المفتاح من فوق", 1300, -31); await W.run(6500); same([W.G.turns.length, W.S.quietN, W.S.state], [6, 1, "open"], "empty three times: she keeps quiet, and it isn't asked for ever");
}, ["words"]);
it("a tool Google took back is not answered", async () => {
  const W = await home(); let back = 0; W.G.toolBack = () => { back++; return null; }; W.N.hear = () => ({ text: "فريدة شغلي الدفاية", name: true, sure: true }); const post = W.win.fetch;
  W.win.fetch = (u, q) => /farida\/cmd/.test(u) ? new Promise((y) => W.later(() => post(u, q).then(y), 3000)) : post(u, q);
  W.G.answer = (t, ws) => { ws.back({ toolCallCancellation: { ids: ["f1-0"] } }, 1500); return { ms: 400, tools: [{ name: "send_command", args: { command: "شغل الدفاية" } }], sec: 0 }; };
  W.say("فريدة شغلي الدفاية", 1500, -30); await W.run(9000); same(back, 0, "no answer to a call that was taken back");
});
it("the house's answer waits for his words and hers", async () => {
  const W = await home(); W.G.answer = () => ({ words: "أهو", ms: 600, sec: 2 }); W.G.kick = () => ({ words: "النور اتقفل", ms: 400, sec: 1 }); const s = call(W, "فريدة اقفلي النور", 1500); await W.until(() => W.G.turns.length); W.T.tell("(رد البيت: اتقفل)", "house"); await W.run(300);
  ok(!texts(W.G.voices[0]).some((t) => /رد البيت/.test(t)), "not while he waits for his answer"); await W.run(6500);
  const i = W.G.voices[0].sent.find((x) => JSON.stringify(x.m).includes("رد البيت")), a = W.aloud(); ok(i && i.at > s.to + 1500, "said in the gap after hers"); same(a.ids, [1, 2], "his answer first, then the house's"); ok(!a.cut, "nothing cut");
});
it("the line breaks while he waits: the same words go again, from their start", async () => {
  const W = await home(); let k = 0; W.G.answer = (t, ws) => { if (++k === 1) { W.later(() => ws.drop(1011, "internal"), 300); return { silent: 1, wrote: "" }; } return { words: "تمام", ms: 700, sec: 1 }; };
  const s = call(W, "فريدة قوليلي الجو ايه", 1700, -30, { sure: true }); await W.run(9000);
  same(W.G.turns.map((t) => t.text), ["فريدة قوليلي الجو ايه", "فريدة قوليلي الجو ايه"], "his sentence, whole, to the new session"); ok(W.aloud().n > 0 && W.aloud().first - s.to < 5500, "answered " + (W.aloud().first - s.to) + " ms after his last word");
  same(W.S.state, "open", "the talk goes on"); same(W.S.offUntil, 0, "no break of a minute");
});
it("a voice whose free share is used: the next one takes over at once, for the day", async () => {
  const W = world(); W.G.refuse = (m) => /gemini-4/.test(m) ? { code: 1011, reason: "Resource exhausted: quota per day" } : null; await W.run(12000);
  const s = call(W, "فريدة الساعة كام", 1500); await W.run(9000); ok(W.aloud().n > 0, "she still answers"); ok(/09-2025/.test(W.S.lastModel || ""), "with the phone's voice: " + W.S.lastModel);
  same(W.S.offUntil, 0, "she is never «out»"); ok(!W.G.voices.slice(-1)[0].model.includes("gemini-4"), "not asked again today");
  same(W.T.voices()[0], "gemini-2.5-flash-native-audio-preview-09-2025", "her order now");
});
it("one failed connection is not «no internet» for ever", async () => {
  const W = world(); let bad = true; W.G.refuse = () => bad ? { code: 1006, reason: "" } : null; W.net = false; await W.run(20000);
  W.T.open(null, "(لمسك)", "tap"); await W.run(9000); ok(W.S.netDown, "no internet: she knows"); ok(/^(net|off-backoff)$/.test(W.T.warmNo()), "and no session is tried: " + W.T.warmNo());
  W.net = true; bad = false; await W.run(62000); ok(!W.S.netDown, "it answers again: she finds out by herself within a minute"); await W.run(9000); ok(W.S.warm && W.S.warm.ok, "and a session waits again");
  W.S.netDown = true; W.win.Shush = { silent: true }; const wr = W.T.writeTalk("الساعة كام", true); await W.run(3000); await wr; ok((W.asks || []).length === 1 && !W.S.netDown, "silent, asked in writing: a look at the line first, then Google");
});
it("his goodbye is answered, then her eyes close; hers alone closes nothing", async () => {
  const W = await home(); W.G.answer = (t, ws, k) => ({ words: k === 1 ? "تلاتة ونص، مع السلامة" : "مع السلامة يا باشا", ms: 600, sec: 1 }); call(W, "فريدة الساعة كام", 1400); await W.run(6500); same(W.S.state, "open", "her «مع السلامة» ends nothing");
  const s = W.say("شكرا مع السلامة", 1300, -31); await W.run(5500); same([W.S.state, W.S.lastEnd, W.S.byes], ["idle", "goodbye", 1], "his does, once she said hers"); ok(W.aloud(s.to).n > 0 && !W.aloud(s.to).cut, "she is heard to the end"); ok(W.S.asleep, "her eyes close"); await W.run(9000); ok(W.S.asleep, "and stay closed while he is still there"); W.face = 0; await W.run(9000); W.face = 1; await W.run(2500); ok(!W.S.asleep, "somebody comes: they open");
});
it("nothing more from him: closed 15 s after her last word with a face, 10 s without", async () => {
  for (const [face, lo, hi] of [[1, 14500, 17500], [0, 9500, 12500]]) {
    const W = await home({ face: 1 }); call(W, "فريدة الساعة كام", 1400); await W.run(5000); W.face = face; W.seenAt = -1e9; const end = W.aloud().last; await W.until(() => W.S.state === "idle", 30000);
    ok(W.now - end > lo && W.now - end < hi, "face " + face + ": " + (W.now - end)); same(W.S.lastEnd, "quiet", "quietly");
  }
});
it("a dead ready session is found out in 5 s, his words go to a new one", async () => {
  const W = await home(); W.G.voices.forEach((x) => { x.dead = true; }); const s = call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(11000);
  same(W.G.turns.map((t) => t.text), ["فريدة الساعة كام"], "the new session heard it"); ok(W.aloud().n > 0 && W.aloud().first - s.to < 10500, "answered after all: " + (W.aloud().first - s.to));
});
it("he goes on for 14 s: cut at 12, the rest goes too", async () => {
  const W = await home(); W.G.answer = (t, ws, k) => k === 1 ? { silent: 1, wrote: "فريدة بقولك ايه" } : { words: "فهمت", ms: 600, sec: 1 }; call(W, "فريدة بقولك ايه انا النهارده كنت", 14500, -29); await W.run(20000);
  same(W.S.caps, 1, "one cap"); const f = words() ? W.G.pens[0].frames : [].concat(...W.G.turns.map((t) => t.frames)), u = new Set(f); same(u.size, f.length, "no frame twice"); const miss = f[f.length - 1] - f[0] + 1 - u.size; ok(miss >= 0 && miss < 40, "hardly a frame lost between the two: " + miss); ok(W.aloud().n > 0, "answered");
});
it("a room with no name in it opens nothing", async () => {
  const W = await home(); W.N.hear = () => ({ text: "الجو حلو النهارده", name: false }); for (let i = 0; i < 6; i++) { W.say("كلام كتير", 3000, -32); await W.run(5000); }
  same([W.S.state, W.G.turns.length, W.aloud().n, W.S.turns], ["idle", 0, 0, 0], "silent"); same(W.kinds(W.G.voices[0]).filter((k) => k !== "setup" && k !== "audio"), [], "nothing but a tick of silence goes to the ready session"); same(W.G.voices[0].frames.length, 0, "never a frame of the room");
});
it("the ready session: only with somebody around, kept alive, renewed, gone when she must be silent", async () => {
  const W = world(at({ face: 0 })); await W.run(20000); same(W.G.voices.length, 0, "nobody: none"); W.face = 1; await W.run(6000); same(W.G.voices.length, 1, "a face: one");
  await W.run(110000); same(W.kinds(W.G.voices[0]).filter((k) => k === "audio").length, 2, "a tick each 50 s"); await W.run(12 * 60000); same(W.G.voices.length, words() ? 4 : 2, "renewed (the phone's voice after 4 min, the others after 12)"); if (words()) same([W.G.pens.length, W.G.pens.filter((x) => x.readyState === 1).length], [2, 1], "her ears at Google: renewed after 8 min, one at a time"); ok(W.S.warm.ok, "ready");
  W.win.Shush = { silent: true }; await W.run(6000); ok(!W.S.warm && !W.G.pens.some((x) => x.readyState === 1), "silent: closed, her ears too"); W.win.Shush.silent = false; await W.run(8000); ok(W.S.warm && W.S.warm.ok, "back"); W.Ears.muted = true; await W.run(3000); ok(!W.S.warm, "mic closed: closed");
});
it("her ears at Google don't answer: the voice that hears by itself takes the talk over, with the same words", async () => {
  const W = await home(); W.G.refuse = (m) => (/transcribe/.test(m) ? { code: 1008, reason: "model not found" } : null); W.G.pens.forEach((x) => x.drop(1011, "internal")); await W.run(500);
  const s = call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(9000); const t = W.G.turns.slice(-1)[0];
  ok(t && /gemini-4/.test(t.ws.model), "a voice with ears of its own: " + (t && t.ws.model)); same(t && t.text, "فريدة الساعة كام", "his whole sentence, from her ring"); ok(W.aloud().n > 0 && W.aloud().first - s.to < 6000, "answered: " + (W.aloud().first - s.to)); ok(W.S.pen.down, "they rest"); same(W.S.netDown, false, "and it isn't «no internet»");
}, ["words"]);
it("a voice that answers «internal error» twice in a row rests, the next one takes over", async () => {
  const W = await home(); let k = 0; W.G.answer = (t, ws) => { if (/09-2025/.test(ws.model)) { k++; W.later(() => ws.drop(1011, "Internal error occurred."), 200); return { silent: 1, wrote: "" }; } return { words: "تلاتة", ms: 700, sec: 1 }; };
  const s = call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(7000); const t = W.G.turns.slice(-1)[0]; same(k, 2, "two tries on his voice"); ok(/12-2025/.test(t.ws.model), "then the one like it: " + t.ws.model); ok(W.aloud().n > 0 && W.aloud().first - s.to < 5000, "answered in " + (W.aloud().first - s.to)); same(t.text, "يا فريدة الساعة كام".slice(3), "the same words");
}, ["words"]);
it("words that break Google's line every time (Dec 23, 6 of 6): asked in another form at once, the same voice, as often as it happens", async () => {
  const W = await home(); W.G.answer = (t, ws, k, turn) => { if (!/الخط قطع/.test(turn.all)) { W.later(() => ws.drop(1011, "Internal error occurred."), 300); return { silent: 1, wrote: "" }; } return { words: "سلامتك يا حبيبتي", ms: 700, sec: 1 }; };
  let s = call(W, "فريدة انا زعلانه", 1400, -30, { sure: true }), n0 = 0; await W.run(7000); const f = W.aloud(); ok(f.n > 0 && f.first - s.to < 4600, "answered in " + (f.first - s.to));
  for (const x of ["صاحبتي مش عايزه تلعب معايا", "طب احكيلي حاجه تضحك", "انتي صاحبتي"]) { n0 = W.now; s = W.say(x, 1500, -30); await W.run(7000); const a = W.aloud(n0); ok(a.n > 0 && a.first - s.to < 4600, x + ": answered in " + (a.first - s.to)); }
  same([W.S.state, W.S.offUntil, new Set(W.G.voices.filter((w) => w.n).map((w) => w.model)).size], ["open", 0, 1], "one voice all along, no break"); same(W.G.turns.length, 8, "each asked twice, no more");
}, ["words"]);
it("every voice rests: her name still tries the one that rested longest, and never «no internet»", async () => {
  const W = await home(); W.S.models.forEach((m, i) => { W.S.aside[m] = W.now + 9 * 60000 - i * 60000; }); W.G.answer = () => ({ words: "تلاتة", ms: 700, sec: 1 });
  const s = call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(7000); ok(W.aloud().n > 0, "she answers"); same([W.S.netDown, W.S.offUntil > W.now], [false, false], "no «no internet», no back-off"); void s;
});
it("only the phone's voice and no ears at Google: its own ears, and a text is said between our marks", async () => {
  const W = world({ conf: { talk: { models: [] } } }); W.G.refuse = (m) => (/transcribe|gemini-4/.test(m) ? { code: 1008, reason: "no" } : null); await W.run(20000); const s = call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(12000);
  const t = W.G.turns.slice(-1)[0]; ok(t && /2\.5/.test(t.ws.model) && t.frames.length > 40, "his sound goes to it: " + (t && t.ws.model)); ok(W.aloud().n > 0, "answered"); W.G.kick = () => ({ words: "البيت بيقول", ms: 500, sec: .8 });
  const k = W.aloud().n; W.S.live.sayWhenFree("(البيت رد)", "house"); await W.run(5000); same(W.kindsOf(t.ws).slice(-3), ["start", "text", "end"], "the text between the marks"); ok(W.aloud().n > k, "and she says it");
}, ["words"]);
it("a cough or a door while she talks: her voice waits a moment and goes on from the same word", async () => {
  const W = await home({ echo: -42 }); W.G.answer = () => ({ words: "حكاية طويلة", ms: 700, sec: 10 }); call(W, "فريدة احكيلي حكاية", 1500, -30); await W.run(6500); ok(W.aloudNow(), "she is telling it");
  const s = W.say("", 700, -22, { flat: 1 }); await W.run(1100); ok(!W.aloudNow(), "she stops at once"); await W.run(2600); ok(W.aloudNow(), "and goes on"); same([W.G.turns.length, W.S.cuts], [1, 0], "nothing was asked, nothing of hers cut"); await W.run(9000);
  const l = W.aloud().last, all = W.heardAloud.reduce((a, x) => a + (x.t1 - x.t0 - (x.held || 0)), 0); ok(Math.abs(all - 10000) < 250, "all of her 10 s were heard: " + Math.round(all)); void s; void l;
}, ["words"]);
it("she is asked in his first breath: her answer is there when his turn is over", async () => {
  const W = await home(); W.G.answer = () => ({ words: "تلاتة", ms: 1200, sec: 1 }); const s = call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(1500); await W.run(5000);
  W.G.answer = () => ({ words: "حر", ms: 1200, sec: 1 }); const q = W.say("طب والجو عامل ايه", 1300, -31); await W.run(6000); const a = W.aloud(q.to).first - q.to; ok(a < 2000, "Google's 1.2 s, her cushion and 0.4 s: " + a); same(W.G.turns.map((t) => t.text), ["فريدة الساعة كام", "طب والجو عامل ايه"], "asked once each"); void s;
}, ["words"]);
it("her answer was already there when his turn ended: no cushion on top of it", async () => {
  const W = await home(); W.G.answer = () => ({ words: "تلاتة", ms: 300, sec: 1 }); call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(6500);
  const q = W.say("طب والجو عامل ايه", 1300, -31); await W.run(5000); const a = W.aloud(q.to).first - q.to; ok(a > 850 && a < 1120, "right at the end of his turn (0.9 s after his last word): " + a);
}, ["words"]);
it("he takes a breath in the middle of what he wants: one answer, to all of it, and no tool on half of it", async () => {
  const W = await home(); let ran = []; W.win.Fx = W.win.Fx || {}; W.G.answer = (t) => /النور/.test(t) ? { words: "أهو", ms: 900, sec: 1 } : { ms: 300, tools: [{ name: "send_command", args: { text: "شغل" } }], sec: 0 }; W.onPost = (p) => { if (/farida\/cmd/.test(p)) ran.push(p); };
  call(W, "فريدة شغليلي", 900, -30, { sure: true }); W.later(() => W.say("النور اللي في الصالة", 1500, -30), 900 + 700); await W.run(9000);
  const l = W.G.turns.map((t) => t.text); same(l[l.length - 1], "فريدة شغليلي النور اللي في الصالة", "all of it"); same(W.aloud().ids.length, 1, "one answer is heard"); same(W.S.sentCmds, ["شغليلي النور اللي في الصالة"], "the house gets the whole of it, once, never half a sentence");
}, ["words"]);
it("kept quiet before his turn was even over: it counts all the same", async () => {
  const W = await home(); W.G.answer = (t, ws, k) => (k === 1 ? { words: "تلاتة", ms: 600, sec: .8 } : { ms: 200, tools: [{ name: "stay_quiet", args: {} }], sec: 0 }); call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(5500);
  W.G.silentMs = 200; W.say("هات المفتاح من على الترابيزة", 1500, -31); await W.run(3500); same(W.S.quietN, 1, "once"); W.say("لا مش ده التاني", 1300, -31); await W.run(3500); same([W.S.state, W.S.lastEnd], ["idle", "not for her"], "twice: they talk to each other");
}, ["words"]);
it("a cough while she is thinking: her answer came meanwhile and is heard, once", async () => {
  const W = await home(); W.G.answer = () => ({ words: "تلاتة", ms: 900, sec: 1 }); const s = call(W, "فريدة الساعة كام", 1400); W.later(() => W.say("", 900, -24, { flat: 1 }), 1400 + 1000); await W.run(8000);
  same([W.G.turns.length, W.aloud().ids.length], [1, 1], "one ask, one answer"); const all = W.heardAloud.reduce((a, x) => a + (x.t1 - x.t0 - (x.held || 0)), 0); ok(Math.abs(all - 1000) < 150, "all of it heard: " + Math.round(all)); ok(W.aloud().first - s.to < 4200, "in " + (W.aloud().first - s.to));
}, ["words"]);
it("he says more over her while the rest of her answer still comes: not a word of it after him", async () => {
  const W = await home({ echo: -42 }); W.G.answer = (t, ws, k) => ({ words: "حكاية طويلة", ms: 700, sec: k === 1 ? 14 : 1, slow: k === 1 }); call(W, "فريدة احكيلي حكاية", 1500, -30); await W.run(4500); ok(W.aloudNow(), "she is telling it");
  const s = W.say("لا خلاص قوليلي الساعة كام", 1800, -24); await W.run(8000); const a = W.aloud(s.from + 1400); same(a.ids, [2], "only the new answer after him"); same(W.G.turns.map((t) => t.text).slice(1), ["لا خلاص قوليلي الساعة كام"], "asked once");
}, ["words"]);
it("the words that came while he spoke were wrong: the final ones ask again before she says a word", async () => {
  const W = await home(); W.G.pen = (t) => t.replace("نكتة", "حدوتة عن القمر الكبير"); const s = call(W, "فريدة قوليلي نكتة", 1500); await W.run(700); await W.run(6000);
  const t = W.G.turns.map((x) => x.text); ok(t.length <= 2 && /القمر/.test(t[t.length - 1]), "asked with the right words last: " + JSON.stringify(t)); same(W.aloud().ids.length, 1, "one answer is heard"); ok(W.aloud().first - s.to < 2600, "in " + (W.aloud().first - s.to));
}, ["words"]);
it("a child's «يا فايدة» is her name, and she is asked with it written right", async () => {
  const W = await home(); W.N.again = { name: null, ms: 6000 }; W.G.pen = (t) => t.replace("فريدة", "يا فايدة"); W.G.hints = false; const s = call(W, "فريدة صوّريني", 1300); await W.run(5000);
  same([W.S.sureBy, W.S.dbt.yes], ["google", 1], "sure"); same(W.G.turns.map((t) => t.text), ["يا فريدة صوّريني"], "her name right"); ok(W.aloud().n > 0 && W.aloud().first - s.to < 2600, "answered: " + (W.aloud().first - s.to));
}, ["words"]);
/** everything a session was told before his words: its prompt and the notes */
const told = (ws) => JSON.stringify(ws.sent.map((x) => x.m)).replace(/\\n/g, "\n");
it("the line breaks in the middle of a talk: the new session knows what was said, his last words once", async () => {
  const W = await home(); let k = 0; W.G.answer = (t, ws) => { if (++k === 2) { W.later(() => ws.drop(1011, "internal"), 300); return { silent: 1, wrote: "" }; } return { words: k === 1 ? "الساعة تسعة" : "بكرة شمس", ms: 700, sec: 1 }; };
  call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(4500); W.say("طب والجو بكرة ايه", 1300, -31); await W.run(9000);
  const t = told(W.G.turns[W.G.turns.length - 1].ws); ok(k >= 3, "asked again: " + k); ok(/إنتي: الساعة تسعة/.test(t), "her last answer is in it"); if (words()) ok(/هو: [^\n]*الساعة كام/.test(t), "and his first ask");
  same((t.match(/والجو بكرة/g) || []).length, words() ? 1 : 0, "what he asked now isn't told as past"); ok(W.aloud().n > 0, "answered");
});
it("two asks close together and the line breaks on the second: the first one isn't forgotten", async () => {
  const W = await home(); W.G.answer = () => ({ words: "أيوه", ms: 500, sec: .4 }); call(W, "فريدة", 600, -30, { sure: true }); await W.run(4500);
  let k = 0; W.G.answer = (t, ws) => { if (/احمد/.test(t) && ++k === 1) { W.later(() => ws.drop(1011, "internal"), 200); return { silent: 1, wrote: "" }; } return k ? { words: "تمام", ms: 500, sec: 1 } : { silent: 1, wrote: "" }; };
  W.say("ارفعي الصوت شوية", 1000, -31); await W.run(2100); W.say("وبعدين كلمي احمد", 1000, -31); await W.run(8000);
  const t = told(W.G.turns[W.G.turns.length - 1].ws); if (words()) { ok(/هو: [^\n]*ارفعي الصوت/.test(t), "the first is told as past"); same((t.match(/كلمي احمد/g) || []).length, 1, "the second once, as his ask"); } ok(W.aloud().n > 1, "answered");
});
it("he goes on with a talk that ended a minute ago: she knows what it was about; somebody else in front: not a word of it", async () => {
  const W = await home(); W.G.answer = () => ({ words: "اسمها موانا", ms: 700, sec: 1 }); call(W, "فريدة البنت اللي في البحر اسمها ايه", 2000, -30, { sure: true }); await W.run(26000); same(W.S.state, "idle", "the talk is over");
  await W.run(30000); const at0 = W.G.turns.length; call(W, "فريدة طب وعندها كام سنة", 1500, -30, { sure: true }); await W.run(5000);
  const mine = (n) => { const x = W.G.turns.slice(n)[0]; return x ? told(x.ws) : ""; }; let t = mine(at0); ok(/خلصتوا كلام/.test(t) && /إنتي: اسمها موانا/.test(t), "her last answer goes with his first words"); if (words()) ok(/هو: [^\n]*في البحر/.test(t), "and what he had asked");
  await W.run(26000); W.win.Mind.whoIds = () => ["p2"]; const at1 = W.G.turns.length; call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(5000); t = mine(at1); ok(t && !/خلصتوا كلام/.test(t), "another person: nothing of it");
});
it("his phone's switch «she wakes herself when she says nothing» off: not told once more", async () => {
  const W = await home({ conf: { tune: { nudge: false } } }); W.G.answer = () => ({ silent: 1, wrote: "" }); call(W, "فريدة", 600, -30); await W.run(8500); same(texts(W.G.voices[0]).filter((t) => /كان ليكي|ردّي عليا/.test(t)).length, 0, "no nudge");
});
it("a talk's review: her memory gets the words and the timeline's codes", async () => {
  const W = await home(); call(W, "فريدة الساعة كام", 1400); await W.run(25000); same(W.mind.length, 1, "one talk"); const m = W.mind[0] || { lines: [], log: [] };
  same(m.lines.map((l) => l.r), ["he", "she"], "both sides"); ok(m.log.some((x) => / her$/.test(x)) && m.log.every((x) => /^\d+ [A-Za-z0-9-]+$/.test(x)), "codes only: " + m.log.join(","));
});
it("what waited for her name is said after his first answer; a short talk gives it back", async () => {
  const W = await home(); W.T.social("(قولي لهم إن العشا جاهز)", "news"); W.G.kick = () => ({ words: "العشا جاهز", ms: 400, sec: 1 }); call(W, "فريدة الساعة كام", 1400); await W.run(9000);
  const ws = W.G.turns[0].ws, said = texts(ws).filter((t) => /العشا جاهز/.test(t)); same(said.length, 1, "said once"); ok(ws.sent.findIndex((x) => JSON.stringify(x.m).includes("العشا جاهز")) > ws.sent.findIndex((x) => x.m.realtimeInput && x.m.realtimeInput.activityEnd), "after his ask"); same(W.aloud().ids, [1, 2], "his answer first");
  const V = await home(); V.T.social("(خبر)", "news"); V.G.answer = () => ({ words: "سلام", ms: 500, sec: .6 }); call(V, "فريدة مع السلامة", 1300); await V.run(4200); same([V.S.state, V.S.lastEnd], ["idle", "goodbye"], "a short talk"); same(V.S.onWake.length, 1, "it waits for her next name");
});
// ---- found by reading build 65 before it shipped (Dec 23): each was shown by a run first
it("silent is only without a sound: her face still does what is asked of it", async () => {
  const seen = [], face = { set: (m) => seen.push(m), moods: () => ["wink", "happy"], bounce() {}, shake() {}, blink() {}, here: 1 };
  const W = await home({ before: (win) => { win.Face = new Proxy(face, { get: (t, k) => (k in t ? t[k] : () => undefined) }); } }); W.win.Shush = { silent: true, on() {}, off() {}, doubleSoon: () => false };
  call(W, "فريدة اغمزي", 1000, -30, { sure: true }); await W.run(9000); same(seen.filter((m) => m === "wink").length, 1, "she winks"); same(W.aloud().n, 0, "not a sound");
});
it("the line breaks while a tool runs and the next one brings an empty turn: asked again, not 15 s of silence", async () => {
  const W = await home(); let k = 0; W.win.Photo = { busy: false, take: () => new Promise((r) => W.later(() => r({ ok: true, say: "x" }), 900)) };
  W.G.answer = (t, ws) => { k++; if (k === 1) { W.later(() => ws.drop(1011, "internal"), 900); return { ms: 300, done: false, tools: [{ name: "take_photo", args: {} }], sec: 0 }; } return k === 2 ? { silent: 1, wrote: "" } : { words: "تمام يا باشا أهي", ms: 500, sec: 1 }; };
  const s = call(W, "فريدة خدي صورة للعيلة", 1500, -30, { sure: true }); await W.run(12000); if (!words()) return; ok(W.aloud(s.to).n > 0, "she answers: " + W.S.tl.join("|")); same(W.S.toolBusy, 0, "the old tool is not waited for");
});
it("«صوريني»: the tablet took the photo, so «حاضر» is no empty promise", async () => {
  const W = await home(); let shots = 0; W.win.Photo = { busy: false, take: () => { shots++; return Promise.resolve({ ok: true, say: "x" }); } }; W.G.answer = () => ({ words: "حاضر، ابتسم", ms: 500, sec: 1 });
  call(W, "فريدة صوريني", 1000, -30, { sure: true }); await W.run(9000); same([shots, W.S.empty || 0], [1, 0], "one photo, one answer"); same(W.G.turns.filter((t) => /ماناديتيش/.test(t.all)).length, 0, "not told she did nothing");
});

// ---- tail.js (Dec 23): her words are read before they are heard. He said: «بتقول مع السلامه كتير و متردش علي كلامنا»
const only2 = (o, f) => async () => { const W = await home(); W.keep = true; W.G.answer = o.length ? (t, ws, k) => ({ ms: 1200, say: o[Math.min(k, o.length) - 1] }) : o; const s = call(W, f.q || "فريدة خلاص شكرا", 1300, -30, { sure: true }); await W.run(f.run || 9000); f(W, s); };
const T = (q, f, run) => Object.assign(f, { q, run });
it("a goodbye nobody said to her is never heard, the rest of her answer is", only2([[["العفو يا باشا، على إيه بس.", 1500], [" مع السلامة.", 700]]], T("فريدة خلاص شكرا", (W, s) => {
  const h = W.partsHeard(s.to); ok(h[0] > 1450, "what comes before it is heard whole: " + h); ok(!h[1], "not a sound of the goodbye: " + h); same(W.S.tails, 1, "counted");
  same(W.S.live && W.S.live.sources.length, 0, "nothing left on the speaker"); same(W.S.tr.map((x) => x.r + ":" + String(x.t).trim()).slice(-1), ["she:العفو يا باشا، على إيه بس."], "and not kept as said: " + JSON.stringify(W.S.tr)); same(W.S.state, "open", "she stays with him"); ok(W.S.live && !W.S.live.busy, "her turn is over");
})), ["words"]);
it("a goodbye with no stop after it, and her turn is over at once: still not heard, asked again once", async () => {
  const W = await home(); W.keep = true; let k = 0; W.G.answer = () => { k++; return k === 1 ? { words: "مع السلامة", ms: 900, sec: .4 } : { ms: 900, say: [["العفو يا حبيبي.", 1100]] }; };
  const s = call(W, "فريدة خلاص شكرا", 1300, -30, { sure: true }); await W.run(9000); same(W.G.turns.length, 2, "asked twice, not three times: " + W.S.tl.join("|")); ok(!W.S.tr.some((x) => /مع السلامة/.test(x.t)), "not kept as said"); ok(W.partsHeard(s.to)[0] > 1000, "the second is heard"); same(W.S.waitAt, 0, "answered");
}, ["words"]);
it("the line beside his words: only her name, what she has to say for him, a feeling her face shows by itself", async () => {
  for (const [said, want] of [["يا فريدة", /باسمك بس/], ["يا فريدة قولي لماما الأكل حلو", /ابدئي ردّك بـ«يا ماما» وبعدها: الأكل حلو/], ["فريدة سلمي على تيتة", /ابدئي ردّك بـ«إزيك يا تيتة»/], ["فريدة قولي بحبك يا ماما", /قولي بصوتك دلوقتي على طول/], ["فريدة أنا زعلان النهارده", /وشك حاسس/], ["فريدة قلدي القطة", /«مياو مياو مياو!»/], ["فريدة هو القمر بعيد", null]]) {
    const W = await home(); call(W, said, 1300, -30, { sure: true }); await W.run(4000); const t = (W.G.turns[W.G.turns.length - 1] || {}).all || "";
    ok(want ? want.test(t) : !/وشك|بصوتك|باسمك بس/.test(t), "«" + said + "»: " + t.slice(-260));
  }
}, ["words"]);
it("«قولي لماما الأكل حلو» is hers to say: never sent to the house", async () => {
  const W = await home(); let k = 0; W.G.answer = () => (++k > 1 ? { words: "ماشي يا باشا أهو", ms: 500, sec: 1 } : { ms: 600, tools: [{ name: "send_command", args: { command: "قولي لماما إن الأكل حلو" } }], sec: 0 }); W.G.toolBack = (fr) => { W.back = JSON.stringify(fr); return { words: "يا ماما الأكل حلو أوي", ms: 500, sec: 1 }; };
  call(W, "فريدة قولي لماما إن الأكل حلو", 1500, -30, { sure: true }); await W.run(8000); same(W.N.posts.filter((p) => /farida\/cmd/.test(p.u)).length, 0, "not sent"); ok(/مش للبيت/.test(W.back || ""), "told: " + W.back); ok(W.aloud().n > 0, "she says it");
}, ["words"]);
it("«يا فريدة اقفلي التلفزيون»: the tablet sends it itself, once, and she says so at once", async () => {
  const cmds = (W) => W.N.posts.filter((p) => /farida\/cmd/.test(p.u)).map((p) => p.body.text);
  let W = await home(); W.G.answer = () => ({ words: "بعته للبيت يا باشا، التلفزيون هيقفل.", ms: 1100, sec: 1.8 });
  let s = call(W, "يا فريدة اقفلي التلفزيون", 1500, -30, { sure: true }); await W.run(8000); same(cmds(W).length, 1, "sent once: " + cmds(W)); ok(/اقفلي التلفزيون/.test(cmds(W)[0]) && !/فريدة/.test(cmds(W)[0]), "his words, without her name: " + cmds(W)[0]);
  ok(/التابلت بعته للبيت/.test(W.G.turns[0].all), "she is told it was sent"); same(W.G.turns.length, 1, "asked once: " + W.S.tl.join("|")); ok(W.aloud(s.to).n > 0, "she says so");
  // she calls her tool all the same: still once
  W = await home(); let k = 0; W.G.answer = () => (++k > 1 ? { words: "بعته يا باشا أهو", ms: 500, sec: 1 } : { ms: 1300, tools: [{ name: "send_command", args: { command: "اقفلي التلفزيون" } }], sec: 0 }); W.G.toolBack = () => ({ words: "بعته للبيت يا باشا.", ms: 400, sec: 1 });
  call(W, "يا فريدة اقفلي التلفزيون", 1500, -30, { sure: true }); await W.run(8000); same(cmds(W).length, 1, "her tool too: once all the same: " + cmds(W));
  // in the middle of a talk, her name not said: hers to judge, with her tool
  W = await home(); W.G.answer = () => ({ words: "أيوه يا باشا أنا معاك", ms: 900, sec: 1 }); call(W, "فريدة إزيك", 1100, -30, { sure: true }); await W.run(4500); W.say("اقفلي التلفزيون", 1200, -28); await W.run(5000);
  same(cmds(W).length, 0, "no name in it: not sent by the tablet"); ok(!/التابلت بعته/.test(W.G.turns[W.G.turns.length - 1].all), "and she isn't told it was");
  // the router: never by itself
  W = await home(); W.G.answer = () => ({ words: "متأكد يا باشا؟", ms: 900, sec: 1 }); call(W, "يا فريدة اقفلي الراوتر", 1300, -30, { sure: true }); await W.run(5000); same(cmds(W).length, 0, "the router: never");
}, ["words"]);
it("Google's first message is a second of her: she is heard as soon as it comes, no cushion before it", async () => {
  const W = await home(); W.G.answer = () => ({ ms: 1000, say: [["القمر بعيد أوي يا باشا.", 2600]] });
  const s = call(W, "فريدة هو القمر بعيد", 1300, -30, { sure: true }); await W.run(7500); const x = W.heardAloud.filter((y) => y.t0 >= s.to)[0], asked = W.G.turns[0].at;
  ok(x, "heard"); ok(x.t0 - asked <= 1000 + 160 + 80, "first sound " + Math.round(x.t0 - asked) + " ms after the ask (Google's own 1000, the speaker's 160)"); same(W.S.live.gaps || 0, 0, "and no gap");
}, ["words"]);
it("«علي صوتك»: the tablet turns her loudness itself, once, just before she is heard; at the top she says so", async () => {
  const W = await home(); let at = 40, calls = []; W.win.FaridaNative = Object.assign(W.win.FaridaNative || {}, { loud: (n) => { if (n) { const was = at; at = Math.max(10, Math.min(100, at + n * 20)); calls.push(n); return at + "/" + was; } return at + "/" + at; } });
  W.G.answer = () => ({ words: "حاضر، علّيت صوتي يا باشا.", ms: 1000, sec: 1.4 }); let s = call(W, "يا فريدة علي صوتك", 1200, -30, { sure: true }); await W.run(6000);
  same(calls, [1], "one step, once"); same(at, 60, "louder"); ok(W.G.turns.some((t) => /^\(صوتك بيعلى دلوقتي/.test(t.all)), "she is told: " + W.G.turns.map((t) => t.all.slice(0, 60)).join(" | ")); ok(W.aloud(s.to).n > 0, "and says so"); same(W.S.live.gaps || 0, 0, "no gap");
  at = 100; W.say("مش سامعك", 900, -28); await W.run(6000); ok(/على آخره/.test(W.G.turns[W.G.turns.length - 1].all), "at the top: the truth");
  W.say("وطي صوتك خالص", 1100, -28); await W.run(6000); same(at, 10, "all the way down, never silent");
  W.say("علي صوت التلفزيون", 1100, -28); await W.run(6000); same(at, 10, "the TV's: not hers");
  at = 60; calls = []; W.say("بابا نايم", 900, -28); await W.run(6000); same(calls, [-1], "somebody sleeps: a step lower"); ok(W.G.turns.some((t) => /حد نايم/.test(t.all)), "and a quiet word");
  W.say("ماما نايمة كمان", 1100, -28); await W.run(6000); same(calls, [-1], "once"); await W.run(125 * 60000); same(calls, [-1, 1], "two hours later: as it was");
}, ["words"]);
it("called «يا فريدة» she never stays quiet: told once to answer; with no name in it her silence stands", async () => {
  const W = await home(); W.G.answer = () => ({ ms: 700, tools: [{ name: "stay_quiet", args: {} }], sec: 0 }); W.G.toolBack = (fr) => { W.back = JSON.stringify(fr); return /ده ليكي/.test(W.back) ? { words: "حاضر، هوطّي صوتي عشان بابا.", ms: 400, sec: 1.4 } : { ms: 200, sec: 0 }; };
  const s = call(W, "يا فريدة بابا نايم", 1300, -30, { sure: true }); await W.run(6000); ok(/ده ليكي/.test(W.back || ""), "told: " + W.back); ok(W.aloud(s.to).n > 0, "she answers"); same(W.S.quietN || 0, 0, "not counted as quiet");
  const n = W.aloud(s.to).last; W.say("هات المفتاح من على الترابيزة", 1400, -31); await W.run(5000); same(W.aloud(n + 1).n, 0, "their own talk: her silence stands");
}, ["words"]);
it("«كمان» and «وطيه شوية» after «علي صوتك» turn her own voice, not the house's (24.43)", async () => {
  const W = await home(); let at = 40, calls = []; W.win.FaridaNative = Object.assign(W.win.FaridaNative || {}, { loud: (n) => { if (n) { const was = at; at = Math.max(10, Math.min(100, at + n * 20)); calls.push(n); return at + "/" + was; } return at + "/" + at; } });
  W.G.answer = () => ({ words: "حاضر، كده يا باشا.", ms: 900, sec: 1.2 }); call(W, "يا فريدة علي صوتك", 1200, -30, { sure: true }); await W.run(6000); same(calls, [1], "one step");
  W.say("كمان", 500, -28); await W.run(5000); same(calls, [1, 1], "and one more"); W.say("وطيه شوية", 700, -28); await W.run(5000); same(calls, [1, 1, -1], "back a step");
  const n = W.G.turns.length; W.say("كمان حدوتة", 800, -28); await W.run(5000); same(calls.length, 3, "a story isn't her loudness"); ok(W.G.turns.length > n, "asked");
}, ["words"]);
it("«اعملي وش زعلان»: a picture or a screen she opens over her own look isn't done; asked for a drawing it is (24.43)", async () => {
  const W = await home(); const drawn = []; W.win.Draw = Object.assign(W.win.Draw || {}, { tool: async (n) => { drawn.push(n); return { result: "ok: الرسمة بتترسم دلوقتي قدامه" }; } });
  W.G.answer = () => ({ tools: [{ name: "draw", args: { svg: "<svg></svg>" } }], toolMs: 700, ms: 700, sec: 0 });
  const back = []; W.G.toolBack = (r) => { back.push(JSON.stringify(r)); return { words: "أنا زعلانة خالص.", ms: 700, sec: 1.2 }; };
  const s = call(W, "يا فريدة اعملي وش زعلان", 1300, -30, { sure: true }); await W.run(7000); ok(back.some((x) => /وشك بيعملها خلاص/.test(x)), "refused: " + back.join(" | ").slice(0, 200)); same(drawn.length, 0, "nothing drawn over her face"); ok(W.aloud(s.to).n > 0, "and she says it");
}, ["words"]);
it("a riddle: the talk waits while he thinks, and his one word is taken as the answer (24.43)", async () => {
  const W = await home(); W.G.answer = () => ({ words: "إيه الحاجة اللي ليها سنان ومابتعضش؟", ms: 900, sec: 2.4 });
  const s = call(W, "يا فريدة قوليلي فزورة", 1300, -30, { sure: true }); await W.run(6500); ok(W.G.turns.some((x) => /الفزورة دي/.test(x.all)), "she is given one: " + W.G.turns.map((x) => x.all.slice(-90)).join(" | ")); ok(W.aloud(s.to).n > 0, "heard"); await W.run(24000); same(W.S.state, "open", "still open after 24 s of thinking");
  const n = W.G.turns.length; W.say("المشط", 700, -31); await W.run(5000); ok(W.G.turns.length > n && /الحل «المشط»/.test(W.G.turns[W.G.turns.length - 1].all), "his answer: " + (W.G.turns[W.G.turns.length - 1] || {}).all); await W.run(26000); same(W.S.state, "idle", "and with no riddle open it closes as always");
}, ["words"]);
it("a song, a story, a riddle asked for in a talk is hers with no name in it; «يا ماما احكيلي» isn't (24.43)", async () => {
  const W = await home(); W.G.answer = (t, ws, k) => (k ? { ms: 700, tools: [{ name: "stay_quiet", args: {} }], sec: 0 } : { words: "الشمس طلعت والجو حلو.", ms: 900, sec: 1.4 }); W.G.toolBack = (fr) => { W.back = JSON.stringify(fr); return /ده ليكي/.test(W.back) ? { words: "حاضر، نغني واحدة تانية.", ms: 400, sec: 1.4 } : { ms: 200, sec: 0 }; };
  const s = call(W, "يا فريدة غنيلي أغنية", 1300, -30, { sure: true }); await W.run(6500); let n = W.aloud(s.to).last; W.say("لأ أغنية ماما زمنها جاية", 1300, -31); await W.run(5500); ok(/بيكلموكي إنتي/.test(W.back || ""), "told: " + W.back); ok(W.aloud(n + 1).n > 0, "she answers");
  W.back = ""; n = W.aloud(s.to).last; W.say("يا ماما احكيلي حدوتة", 1300, -31); await W.run(5000); ok(!/ده ليكي/.test(W.back || ""), "to mum"); same(W.aloud(n + 1).n, 0, "to mum: her silence stands");
}, ["words"]);
it("«رجعي الصوت» right after an order for the TV is hers with no name in it; «هاتي المية» isn't (24.45)", async () => {
  const W = await home(); W.G.answer = (t, ws, k) => (k ? { ms: 700, tools: [{ name: "stay_quiet", args: {} }], sec: 0 } : { words: "حاضر يا باشا، بعته.", ms: 900, sec: 1.4 }); W.G.toolBack = (fr) => { W.back = JSON.stringify(fr); return /ده ليكي/.test(W.back) ? { words: "حاضر، هرجّعه.", ms: 400, sec: 1.4 } : { ms: 200, sec: 0 }; };
  const s = call(W, "يا فريدة اطفي التلفزيون", 1300, -30, { sure: true }); await W.run(6500); ok(W.S.sentCmds.length > 0, "an order went: " + W.S.sentCmds); let n = W.aloud(s.to).last; W.say("هاتي المية معاكي", 1300, -31); await W.run(5000); ok(!/ده ليكي/.test(W.back || ""), "water: not hers"); same(W.aloud(n + 1).n, 0, "water: her silence stands");
  W.back = ""; W.say("رجعي الصوت", 1100, -31); await W.run(5500); ok(/بيكلموكي إنتي/.test(W.back || ""), "told: " + W.back); ok(W.aloud(n + 1).n > 0, "she answers");
}, ["words"]);
it("«يا فريدة نامي»: she says good night and her eyes close; «اسكتي» = silence, not told to answer", async () => {
  let W = await home(); W.G.answer = () => ({ words: "تصبحوا على خير.", ms: 900, sec: 1.4 }); let s = call(W, "يا فريدة نامي", 1100, -30, { sure: true }); await W.run(9000);
  ok(W.aloud(s.to).n > 0, "good night"); same([W.S.state, W.S.asleep, W.S.lastEnd], ["idle", true, "goodbye"], "asleep");
  W = await home(); W.G.answer = () => ({ ms: 700, tools: [{ name: "stay_quiet", args: {} }], sec: 0 }); W.G.toolBack = (fr) => { W.back = JSON.stringify(fr); return { ms: 200, sec: 0 }; }; s = call(W, "يا فريدة اسكتي", 1100, -30, { sure: true }); await W.run(6000);
  ok(!/ده ليكي/.test(W.back || ""), "«اسكتي»: " + W.back); same(W.aloud(s.to).n, 0, "silence");
}, ["words"]);
it("a joke, then her stay_quiet, then a game nobody asked for: nothing after her choice runs or is heard; and tools never go round and round", async () => {
  let W = await home(), n = 0; const ran = []; W.win.Rps = { n: 0, start: () => { ran.push("rps"); return "ok"; }, on: () => false };
  W.G.answer = () => ({ words: "مرة واحد صعيدي قلع هدومه.", ms: 700, sec: 2, tools: [{ name: "stay_quiet", args: {} }], toolMs: 1500 }); W.G.toolBack = () => (++n < 6 ? { words: "ماشي، إكس عليك الدور.", ms: 300, sec: 1.2, tools: [{ name: "play", args: { game: "rps", action: "start" } }] } : { ms: 200, sec: 0 });
  let s = call(W, "فريدة قولي لصاحبي نكتة", 1500, -30, { sure: true }); await W.run(12000); const a = W.aloud(s.to); ok(a.n > 0 && a.last - a.first < 2600, "the joke, and not a word after it: " + Math.round(a.last - a.first)); same(ran.length, 0, "no game");
  W = await home(); n = 0; W.G.answer = () => ({ ms: 500, tools: [{ name: "house_status", args: {} }], sec: 0 }); W.G.toolBack = () => (++n < 14 ? { ms: 300, tools: [{ name: "house_status", args: {} }], sec: 0 } : { ms: 200, sec: 0 });
  s = call(W, "فريدة إيه أخبار البيت", 1400, -30, { sure: true }); await W.run(12000); ok(W.S.enough >= 1, "stopped: " + W.S.enough + " after " + n);
}, ["words"]);
it("words lost on the way are counted: a long loud turn with nothing written, or with a word or two of it", async () => {
  const W = await home(); call(W, "فريدة عاملة ايه", 1500, -30, { sure: true }); await W.run(9000); ok(W.S.state === "open", "a talk is open"); same([W.S.mum || 0, W.S.thin || 0].join(), "0,0", "his whole words were written");
  W.G.pen = () => "كفاية"; W.say("انا عايزة اتفرج على فيلم الأميرة والضفدع دلوقتي", 1800, -30); await W.run(9000); same(W.S.thin || 0, 1, "one word for 1.8 s of his voice"); W.G.pen = null;
}, ["words"]);
it("her voice breaks on his words again and again: the answer comes in writing, he never waits for nothing", async () => {
  const W = await home(); W.G.answer = (t, ws) => { W.later(() => ws.drop(1011, "Internal error occurred."), 300); return { silent: 1 }; };
  W.G.write = () => ({ candidates: [{ content: { role: "model", parts: [{ text: "عاصمتها باريس يا باشا." }] } }] });
  call(W, "فريدة عاصمة فرنسا إيه", 1500, -30, { sure: true }); await W.run(16000); const WR = W.win.Talk.WR;
  ok((WR.lines || 0) >= 1, "a line under her eyes: " + (WR.lines || 0)); const q = (W.asks || []).pop() || {}; ok(/فرنسا/.test(JSON.stringify(q.contents || "")), "with his own words"); same(W.S.wrote, 1, "once"); ok(W.S.state === "idle", W.S.state);
}, ["words"]);
it("«وطيه شوية» after the TV, then «كمان»: the whole request it means goes to the house, her name not said again", async () => {
  const cmds = (W) => W.N.posts.filter((p) => /farida\/cmd/.test(p.u)).map((p) => p.body.text), W = await home(); W.G.answer = () => ({ words: "حاضر يا باشا، بعته للبيت.", ms: 1000, sec: 1.6 });
  call(W, "فريدة إيه اللي شغال على التلفزيون", 1700, -30, { sure: true }); await W.run(6000); same(cmds(W), [], "a question: nothing");
  W.say("وطيه شوية", 900, -28); await W.run(6000); same(cmds(W), ["وطي التلفزيون شوية"], "it = the TV"); W.say("كمان", 600, -28); await W.run(6000); same(cmds(W), ["وطي التلفزيون شوية", "وطي التلفزيون شوية كمان"], "more of the same");
  W.say("اقفليه خلاص", 900, -28); await W.run(6000); same(cmds(W)[2], "اقفلي التلفزيون", "and off"); W.say("عليه عفريت", 900, -28); await W.run(6000); same(cmds(W).length, 3, "«عليه …» is a word of its own");
}, ["words"]);
it("nothing but goodbyes from her, three times: she isn't asked a fourth time, and his next words are answered at once", async () => {
  const W = await home(); W.keep = true; W.G.answer = () => ({ ms: 1100, say: [["مع السلامة", 600]] });
  const s = call(W, "فريدة العبي معايا أشكال بوشك", 1500, -30, { sure: true }); await W.run(9000); ok(W.partsHeard(s.to).every((x) => !x), "none of them is heard: " + JSON.stringify(W.partsHeard(s.to)) + " " + W.S.tl.join("|") + " " + W.G.turns.map((t) => t.text || JSON.stringify(t)).join(" ## ").slice(-700)); const n = W.G.turns.length;
  W.G.answer = () => ({ words: "أيوه يا باشا، القمر بعيد أوي.", ms: 900, sec: 1.4 }); const t = W.say("هو القمر بعيد", 1100, -28); await W.run(6000);
  ok(W.G.turns.length > n, "asked"); ok(W.aloud(t.to).n > 0, "and heard: " + W.S.tl.join("|")); same(W.S.waitAt, 0, "nothing is waited for");
}, ["words"]);
it("a goodbye after his own goodbye is hers to say", only2([[["مع السلامة يا باشا.", 1300]]], T("فريدة مع السلامة", (W, s) => { const h = W.partsHeard(s.to); ok(h[0] > 1200, "heard: " + h); same(W.S.tails || 0, 0, "nothing cut"); })), ["words"]);
it("nothing but a goodbye: not a sound, asked again at once with his own words", only2([[["مع السلامة!", 800]], [["العفو يا حبيبي.", 1100]]], T("فريدة خلاص شكرا", (W, s) => {
  const t = W.G.turns; same(t.length, 2, "asked twice: " + t.map((x) => x.all.slice(-60)).join(" | ")); ok(/ومحدش قال مع السلامة/.test(t[1].all) && /خلاص شكرا$/.test(t[1].all), "with why, and his words last");
  const h = W.partsHeard(s.to); ok(h[0] > 1050 && h[0] < 1150, "only the second answer is heard: " + h); ok(t[1].at - t[0].at < 1100, "before the first would have been heard: " + (t[1].at - t[0].at)); ok(W.S.waitAt === 0, "he is answered");
})), ["words"]);
it("an offer at the end is cut, an answer that is only an offer is asked again, once", async () => {
  await only2([[["ألف سلامة عليك يا باشا.", 1400], [" تحب أعملك حاجة؟", 1100]]], T("فريدة أنا تعبت النهارده", (W, s) => { const h = W.partsHeard(s.to); ok(h[0] > 1350 && !h[1], "the end is cut: " + h); }))();
  await only2([[["تحب أحكي لك نكتة عشان تضحك؟", 1800]], [["مرة واحد راح للدكتور قاله أنا بنسى.", 2200]]], T("فريدة أنا زهقان", (W, s) => { const h = W.partsHeard(s.to); same(W.G.turns.length, 2, "asked again"); ok(/جاوبيه إنتي دلوقتي/.test(W.G.turns[1].all), "told to answer herself"); ok(h[0] > 2100 && h[0] < 2300, "only the joke is heard: " + h); }))();
  await only2([[["تحب أحكي لك نكتة عشان تضحك؟", 1800]], [["تحب أحكي لك نكتة؟", 1200]]], T("فريدة أنا زهقان", (W, s) => { const h = W.partsHeard(s.to); same(W.G.turns.length, 2, "not a third time"); ok(h[0] > 1100 && h[0] < 1300, "better an offer than silence: " + h); }))();
}, ["words"]);
it("an example sentence of her instructions as the answer to something else: not heard, asked again (24.43)", async () => {
  await only2([[["عاصمتها باريس يا باشا.", 1500]], [["أحمر وأصفر وأخضر وأزرق.", 2100]]], T("فريدة قوليلي الألوان", (W, s) => { const h = W.partsHeard(s.to); same(W.G.turns.length, 2, "asked again"); ok(/ردّي على كلامه هو/.test(W.G.turns[1].all), "told what to answer"); ok(!/undefined/.test(W.G.turns[1].all), "a whole note"); ok(h[0] > 2000 && h[0] < 2250, "only the colours are heard: " + h); }))();
}, ["words"]);
it("her question belongs to a game or a tool: left alone", async () => {
  await only2([[["يلا بينا، تحب تبدأ إنت ولا أنا؟", 1900]]], T("فريدة تعالي نلعب", (W, s) => { ok(W.partsHeard(s.to)[0] > 1800, "a game"); same(W.G.turns.length, 1, "asked once"); }))();
  await only2([[["أيوه يا باشا، عامل إيه؟", 1500]]], T("يا فريدة", (W, s) => { ok(W.partsHeard(s.to)[0] > 1400, "how he is"); }))();
}, ["words"]);
it("the text of the goodbye comes late, half of its sound is on the speaker already: it stops where it begins", async () => {
  const W = await home(); W.keep = true; W.G.answer = () => ({ ms: 1200, shift: 500, say: [["العفو يا باشا.", 900], [" مع السلامة.", 900]] }); const s = call(W, "فريدة خلاص شكرا", 1300, -30, { sure: true }); await W.run(9000);
  const h = W.partsHeard(s.to); ok(h[0] > 850 && !h[1], "cut in the quiet place before it: " + h);
}, ["words"]);
it("he talks over an answer whose end was cut, and asks again after it: both answered", async () => {
  const W = await home(); W.keep = true; W.G.answer = (t, ws, k) => ({ ms: 1200, say: k === 1 ? [["العفو يا باشا، على إيه بس يا حبيبي.", 2500], [" مع السلامة.", 700]] : [["تلاتة بالظبط.", 1300]] }); const s = call(W, "فريدة خلاص شكرا", 1300, -30, { sure: true });
  await W.until(() => W.aloudNow()); await W.run(900); const z = W.say("الساعة كام دلوقتي", 1400, -26); await W.run(9000); same(W.G.turns.length, 2, "his next words are asked"); const h = W.partsHeard(z.to); ok(h[0] > 1200, "and answered: " + h);
}, ["words"]);

it("the house's cameras, internet and desk move only when he spoke of them", async () => {
  const calls = (W) => W.N.posts.filter((p) => /farida\/(cmd|devices|desk)/.test(p.u)).length;
  const go = async (said, tool, more) => { const W = await home(); let k = 0; W.G.answer = () => (++k > 1 && !more ? { words: "ماشي يا باشا أهو", ms: 500, sec: 1 } : { ms: 600, tools: [tool], sec: 0 }); W.G.toolBack = (fr) => { W.back = JSON.stringify(fr); return { words: "ربنا معاهم يا باشا", ms: 500, sec: 1 }; };
    call(W, "فريدة " + said, 1500, -30, { sure: true }); await W.run(9000); return W; };
  for (const [said, tool] of [["العيال اتأخروا على المدرسة", { name: "tv", args: { do: "cameras_on" } }], ["أنا زهقان النهارده", { name: "send_command", args: { command: "شغّلي الكاميرات على التلفزيون" } }], ["احكيلي حكاية", { name: "device_internet", args: { action: "pause", device: "تابلت" } }], ["قوليلي نكتة", { name: "desk", args: { action: "down" } }], ["كفاية", { name: "desk", args: { action: "stop" } }]]) {
    const W = await go(said, tool); same([calls(W), W.S.unasked], [0, 1], "«" + said + "» → " + tool.name + " isn't done"); ok(/محدش طلب ده/.test(W.back || ""), "she is told: " + W.back); ok(W.aloud().n > 0, "and answers him");
  }
  for (const [said, tool] of [["شغلي الكاميرات على التلفزيون", { name: "send_command", args: { command: "شغّلي الكاميرات على التلفزيون" } }], ["وريني الكميرات", { name: "send_command", args: { command: "افتحي الكاميرات" } }], ["نزلي المكتب", { name: "desk", args: { action: "down" } }], ["عايز اقف", { name: "desk", args: { action: "up" } }], ["شغلي التكييف", { name: "send_command", args: { command: "شغّلي التكييف" } }]]) { const W = await go(said, tool); same([calls(W) > 0, W.S.unasked || 0], [true, 0], "«" + said + "» is done"); }
  const W = await home(); let k = 0; W.G.answer = (t) => (/المكتب/.test(t) ? { ms: 600, tools: [{ name: "desk", args: { action: "up" } }], sec: 0 } : { ms: 600, tools: [{ name: "desk", args: { action: "stop" } }], sec: 0 }); W.G.toolBack = () => ({ words: "حاضر يا باشا أهو", ms: 500, sec: 1 });
  call(W, "فريدة ارفعي المكتب", 1300, -30, { sure: true }); await W.run(7000); const n0 = calls(W); W.say("كفاية", 700, -28); await W.run(7000); same([n0 > 0, calls(W) > n0, W.S.unasked || 0], [true, true, 0], "«كفاية» while it is the desk they talk about stops it: " + W.S.tl.join("|"));
}, ["words"]);
it("he changes his mind before she answers: what the answer that was cut wanted to do isn't done", async () => {
  const W = await home(); let k = 0; W.G.answer = () => (++k === 1 ? { ms: 1500, tools: [{ name: "send_command", args: { command: "شغّلي المروحة" } }], sec: 0 } : { words: "ماشي يا باشا مش هشغلها", ms: 600, sec: 1 });
  const s = call(W, "فريدة شغلي المروحة", 1300, -30, { sure: true }); await W.run(1300 + 900); W.say("لا خلاص سيبيها", 1100, -28); await W.run(9000);
  same(W.N.posts.filter((p) => /farida\/cmd/.test(p.u)).length, 0, "nothing was sent: " + W.S.tl.join("|")); ok(W.aloud(s.to).n > 0, "she answers what he said last");
}, ["words"]);

(async () => {
  const t0 = Date.now();
  for (const [t, f, w] of ALL) { way = w; name = "[" + w + "] " + t.split(":")[0]; const k = fails.length; try { await f(); } catch (e) { fails.push(name + ": " + (e && e.stack || e)); } if (process.argv[3] || only) console.log((fails.length === k ? "ok   " : "FAIL ") + "[" + w + "] " + t); }
  if (fails.length) { console.log(fails.length + " of " + n + " failed:\n" + fails.map((x) => " - " + x).join("\n")); process.exit(1); }
  console.log("no errors (" + n + " checks, " + ALL.length + " talks, " + (Date.now() - t0) + " ms)");
})();
