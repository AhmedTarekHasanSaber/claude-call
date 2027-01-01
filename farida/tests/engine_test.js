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
  same(W.aloud().n, 0, "her answer to it never comes out"); same(W.mind.length, 0, "the room's words don't go to her memory"); ok(!W.S.asleep, "her eyes stay as they were with somebody in front");
  if (words()) { same([W.S.state, W.S.openedAt, W.G.turns.length], ["idle", 0, 0], "nothing opened, nobody was asked"); ok(W.S.dbt.no >= 1 && !W.S.dbt.yes, "counted"); same(W.G.voices.length, 1, "the ready session is still there"); ok(W.G.pens.length <= 2, "and her pen's line (the same sentence looked at twice = a new one): " + W.G.pens.length); }
  else same([W.S.state, W.S.lastEnd, W.S.dbt.no], ["idle", "not her name", 1], "the talk closes");
  await W.run(6000); ok(W.S.warm && W.S.warm.ok, "a session waits");
});
it("the second hearing is late: Google's own words say her name", async () => {
  const W = await home(); W.N.again = { name: null, ms: 6000 }; const s = call(W, "فريدة قوليلي نكتة", 1500); await W.run(5000);
  same([W.S.sureBy, W.S.dbt.yes], ["google", 1], "sure by Google's words"); ok(W.aloud().first - s.to < 2300, "no wait for the NAS: " + (W.aloud().first - s.to));
});
it("nobody can tell: the first hearing counts, a little later", async () => {
  const W = await home(); W.N.again = () => null; W.G.pen = () => null; W.G.hints = false; W.G.answer = () => ({ words: "أيوه", ms: 600, sec: 1, wrote: "" }); const s = call(W, "فريدة قوليلي نكتة", 1500); await W.run(8000);
  if (words()) return same([W.S.state, W.S.openedAt, W.aloud().n], ["idle", 0, 0], "in writing: the ears at Google heard nobody and the NAS can't say: nothing opens");
  same([W.S.sureBy, W.S.dbt.trust], ["trust", 1], "trusted"); const d = W.aloud().first - s.to; ok(d > 2500 && d < 5200, "held until then: " + d);
});
/** build 94: her pen's line is broken (Google gives no words at all), the NAS without the hint says no: his loud, sure «فريدة» of 14:59:46 */
const pendown = (W) => { W.G.pen = () => null; W.G.hints = false; W.N.again = { name: false, ms: 700 }; };
it("build 94 (Dec 24 «مش عايزه تصحي لما بنادي»): a clear call counts when nobody else can tell, an unsure one doesn't", async () => {
  const W = await home(); pendown(W); W.N.hear = () => ({ text: "فريدة", name: true, sure: false, clear: true }); W.G.answer = () => ({ words: "أيوه", ms: 500, sec: 1 });
  const s = W.say("فريدة", 900, -18); await W.run(8000); same([W.S.sureBy, W.S.openWhy], ["clear", "her name"], "she comes"); ok(W.aloud(s.to).n > 0 && W.aloud(s.to).first - s.to < 5200, "and answers: " + (W.aloud(s.to).first - s.to)); ok(W.S.tl.some((k) => /sure-clear/.test(k)), "the talk says why it opened: " + W.S.tl.join("|"));
  const V = await home(); pendown(V); V.N.hear = () => ({ text: "فريدة", name: true, sure: false }); V.say("صوت من بعيد", 900, -33); await V.run(9000); same([V.S.state, V.S.openedAt, V.aloud().n], ["idle", 0, 0], "the same without «clear»: nothing opens");
}, ["words"]);
/** the line gave up: two failures, and it rests (scribe.js `down`): no hunch can be made of a name then, the talk opens in doubt */
const penrest = (W) => { pendown(W); W.S.pen.fails = 3; W.S.pen.restTo = W.now + 600000; };
it("build 94 (Fable): her pen has given up and rests: a clear call is answered all the same; an unsure one, one with nobody seen for long, or her silence: not a sound", async () => {
  const clear = () => ({ text: "فريدة", name: true, sure: false, clear: true }), W = await home(); penrest(W); W.N.hear = clear; W.G.answer = () => ({ words: "أيوه", ms: 500, sec: 1, wrote: "" });
  const s = W.say("فريدة", 900, -18); await W.run(9000); same([W.S.sureBy, W.S.openWhy], ["clear", "her name"], "she comes: " + W.S.tl.join("|")); ok(W.aloud(s.to).n > 0 && W.aloud(s.to).first - s.to < 5600, "and answers: " + (W.aloud(s.to).first - s.to));
  const V = await home(); penrest(V); V.N.hear = () => ({ text: "فريدة", name: true, sure: false }); V.say("فريدة", 900, -18); await V.run(9000); same([V.aloud().n, V.S.lastEnd], [0, "not her name"], "the same without «clear»: nobody's");
  const U = await home(); U.face = false; U.seenAt = null; penrest(U); U.N.hear = clear; U.G.answer = () => ({ words: "أيوه", ms: 500, sec: 1, wrote: "" });   // (nor do Google's own ears write it)
   U.say("فريدة", 900, -20); await U.run(7000); same([U.aloud().n, U.S.state], [0, "idle"], "nobody seen for long: not at once"); const s2 = U.say("فريدة", 900, -20); await U.run(8000); same(U.S.sureBy, "clear", "called again: she comes"); ok(U.aloud(s2.to).n > 0, "and answers");
  const Z = await home(); penrest(Z); Z.win.Shush = { silent: true, on() {}, off() {} }; Z.T.hush(); Z.N.hear = clear; Z.say("فريدة", 900, -18); await Z.run(9000); same([Z.aloud().n, Z.S.silw], [0, 0], "silent: nothing");
}, ["words"]);
it("build 94: a clear call that Google writes as another whole sentence is the TV's: nothing opens", async () => {
  const W = await home(); W.N.again = { name: false, ms: 700 }; W.N.hear = () => ({ text: "فريدة", name: true, sure: false, clear: true });
  W.say("الحلقة الجديدة بعيدة عن التوقعات", 2300, -30); await W.run(9000); same([W.S.state, W.S.openedAt, W.aloud().n], ["idle", 0, 0], "its words win"); ok(W.S.dbt.no >= 1, "counted");
}, ["words"]);
it("build 94: nobody seen for long: the second clear call within 12 s opens, the first alone doesn't", async () => {
  const W = await home(); W.face = false; W.seenAt = null; pendown(W); W.N.hear = () => ({ text: "فريدة", name: true, sure: false, clear: true }); W.G.answer = () => ({ words: "أيوه", ms: 500, sec: 1 });
  W.say("فريدة", 900, -20); await W.run(6000); same([W.S.state, W.S.openedAt], ["idle", 0], "once: not yet"); const s = W.say("فريدة", 900, -20); await W.run(7000); same(W.S.sureBy, "clear", "twice: she comes"); ok(W.aloud(s.to).n > 0, "and answers");
  const V = await home(); V.face = false; V.seenAt = null; pendown(V); V.N.hear = W.N.hear; V.say("فريدة", 900, -20); await V.run(20000); V.say("فريدة", 900, -20); await V.run(7000); same([V.S.state, V.S.openedAt], ["idle", 0], "twenty seconds apart: two things of the room");
}, ["words"]);
it("build 94: silent, a clear hearing alone writes nothing on her screen", async () => {
  const W = await home(); pendown(W); W.win.Shush = { silent: true, on() {}, off() {} }; W.T.hush(); W.N.hear = () => ({ text: "فريدة", name: true, sure: false, clear: true }); W.say("فريدة", 900, -18); await W.run(9000); same([W.S.state, W.S.silw, W.aloud().n], ["idle", 0, 0], "nothing");
}, ["words"]);
it("a TV that goes on and isn't her name: the turn is forced to an end and closed silently", async () => {
  const W = await home(); W.N.again = { name: false, ms: 900 }; W.N.hear = () => ({ text: "يا فريدة", name: true, sure: false });
  W.say("نشرة الأخبار من القاهرة وفيها", 30000, -34); await W.run(9500);
  same([W.S.dbt.no, W.S.lastEnd, W.aloud().n], [1, "not her name", 0], "closed within seconds"); same(W.S.turns, 1, "one look at it, no more");
}, ["sound"]);
/** how often her eyes said «I heard», and how many times her microphone's way was turned over to a talk */
const eyes = (o) => { const c = { heard: 0, talk: 0 }; return [c, Object.assign({ before: (win) => { const f = { talk() {}, heard() { c.heard++; }, MOODS: [], moods: () => [], names: [], mode: "" }; win.Face = new Proxy(f, { get: (t, k) => (k in t ? t[k] : () => undefined) }); } }, o || {})]; };
it("build 148 («مش بتسمع او بتطلع علامه الودان»): after a TV's many wrong ones, a likely name shows her ear at once, silent too; an unlikely one nothing; a sure one opens with no second hearing", async () => {
  const [c, o] = eyes(), W = await home(o); W.N.again = { name: false, ms: 900 }; W.N.hear = () => ({ text: "يا فريدة", name: true, sure: false }); for (let i = 0; i < 4; i++) { W.say("خبر رقم " + i + " من القاهرة", 2400, -34); await W.run(6000); }
  const n = c.heard; W.N.hear = () => ({ text: "يا فريدة", name: true, sure: false, maybe: true }); W.say("فرصة سعيدة", 900, -22); await W.run(2200); same(c.heard, n + 1, "her ear, at once"); await W.run(9000); same(W.S.openedAt, 0, "not her name after all: nothing opens");
  W.N.hear = () => ({ text: "فريدة", name: true, sure: true }); W.G.answer = () => ({ words: "أيوه", ms: 500, sec: 1 }); const s = W.say("فريدة", 900, -18); await W.run(6000); ok(W.S.openedAt && W.aloud(s.to).n > 0 && W.S.hunches === 5, "sure: she answers, no hunch of it: " + W.S.hunches);
  const [d, p] = eyes(), Z = await home(p); Z.win.Shush = { silent: true, on() {}, off() {} }; Z.T.hush(); Z.N.again = { name: false, ms: 900 }; Z.N.hear = () => ({ text: "فريدة", name: true, sure: false, maybe: true }); Z.say("فرصة", 900, -22); await Z.run(2200); same([d.heard, Z.aloud().n], [1, 0], "silent: the ear, no sound");
}, ["words"]);
it("a TV that says something like her name all day long (Dec 23: 122 of 124): nothing opens, her eyes stay, and who really calls her in the middle of it is answered", async () => {
  const [c, o] = eyes(), W = await home(o); W.N.again = { name: false, ms: 900 }; W.N.hear = () => ({ text: "يا فريدة", name: true, sure: false });
  for (let i = 0; i < 12; i++) { W.say("خبر رقم " + i + " من القاهرة", 2400, -34); await W.run(6000); ok(W.S.state === "idle", "nothing opens"); }
  same([W.S.openedAt, W.G.turns.length, W.aloud().n, W.S.called, W.mind.length], [0, 0, 0, 0, 0], "no talk, no word, no sound"); ok(W.S.dbt.no >= 10, "each is looked at: " + W.S.dbt.no); same(c.heard, 2, "her eyes answered the first two only");
  same(W.G.voices.filter((v) => v.readyState === 1).length, 1, "the ready session waits all along"); ok(W.G.voices.length <= 2 && W.G.pens.length <= 3, "no session used up by it: " + [W.G.voices.length, W.G.pens.length]);
  // the TV goes on; he calls her while that moment is still being looked at
  W.say("خبر تاني من أسوان", 1500, -36); ok(await W.until(() => W.S.hunch, 5000), "it looks at the TV's words"); W.N.hear = () => ({ text: "فريدة الساعة كام", name: true, sure: false }); W.N.again = { name: true, ms: 900 };
  const s = W.say("فريدة الساعة كام", 1500, -26); await W.run(7000); same(W.S.state, "open", "he is heard"); ok(/الساعة كام$/.test((W.G.turns[0] || {}).text || ""), "with his words: " + (W.G.turns[0] || {}).text); ok(W.aloud().n > 0 && W.aloud().first - s.to < 3000, "answered in " + (W.aloud().first - s.to)); ok(c.heard >= 3, "and her eyes say so");
}, ["words"]);
it("a voice from far away: its words come after 2.5 s, and her NAS had said no: she is heard all the same", async () => {
  const W = await home(); W.G.hintMs = 2100; W.N.again = { name: false, ms: 900 }; const s = call(W, "فريدة الساعة كام دلوقتي", 1700, -40); await W.run(9000); same(W.S.state, "open", "she opens"); ok(W.aloud().n > 0 && W.aloud().first - s.to < 5200, "answered in " + (W.aloud().first - s.to));
}, ["words"]);
it("the ready session is dead when her name takes it, and the next one won't open at once: his words are written once and wait for it", async () => {
  const W = await home(); let k = 0; W.G.refuse = (m) => (!/transcribe/.test(m) && ++k <= 1 ? { code: 1011, reason: "internal" } : null); if (W.S.warm) W.S.warm.live.ws.drop(1011, "internal"); await W.run(300); const s = call(W, "فريدة الساعة كام دلوقتي", 1700, -30, { sure: true }); await W.run(12000);
  ok(W.aloud().n > 0 && W.aloud().first - s.to < 6500, "answered in " + (W.aloud().first - s.to)); ok(/الساعة كام دلوقتي$/.test((W.G.turns.slice(-1)[0] || {}).text || ""), "his words"); same(W.G.pens.reduce((a, p) => a + (p.frames.length !== new Set(p.frames).size ? 1 : 0), 0), 0, "no frame of his went to her pen twice");
}, ["words"]);
it("called from where nobody was seen: a session is made ready while it is looked at", async () => {
  const W = world({ face: 0 }); await W.run(12000); same(W.G.voices.length, 0, "nobody: none"); W.N.again = { name: true, ms: 1000 }; const s = call(W, "فريدة الساعة كام دلوقتي", 1700); await W.run(7000);
  ok(W.aloud().n > 0 && W.aloud().first - s.to < 3000, "answered in " + (W.aloud().first - s.to)); same(W.G.voices.length, 1, "by that one");
  const V = world({ face: 0 }); await V.run(12000); V.N.again = { name: false, ms: 1000 }; V.N.hear = () => ({ text: "فريدة", name: true, sure: false }); V.say("خبر من القاهرة", 1700, -46, { flat: 1 }); await V.run(4500); same([V.S.openedAt, V.aloud().n], [0, 0], "not her name: nothing"); await V.run(14000); ok(!V.S.warm, "and the session goes, nobody is there");
}, ["words"]);
it("a noise in the room when he touches her (Dec 23: his first talk of the morning, 6 s): her hello comes all the same, and it goes on behind her", async () => {
  const W = await home(); W.say("", 12000, -33, { flat: 1 }); await W.run(1500); const t = W.now; W.T.open(null, "(لمسك)", "tap"); await W.run(6000); const a = W.aloud(t); ok(a.n > 0 && a.first - t < 2600, "her hello in " + (a.first - t)); ok(!a.cut, "whole"); same(W.S.hums, 1, "known for a noise once");
  const s = W.say("شغليلي قرآن", 1200, -24); await W.run(5000); ok(W.G.turns.some((x) => /شغليلي قرآن/.test(x.text)), "what he says over the noise is heard"); ok(W.aloud(s.to).n > 0 && W.aloud(s.to).first - s.to < 3200, "and answered in " + (W.aloud(s.to).first - s.to));
}, ["words"]);
it("a noise that goes on while she talks: she speaks softer for a moment only, never stops, and not again for the same noise", async () => {
  const W = await home({ echo: -42 }); W.G.answer = () => ({ words: "حكاية طويلة", ms: 700, sec: 12 }); call(W, "فريدة احكيلي حكاية", 1500, -30); await W.run(6500); ok(W.aloudNow(), "she is telling it");
  const s = W.say("", 7000, -22, { flat: 1 }); let quiet = 0, runs = 0, was = true; for (let t = 0; t < 7500; t += 50) { await W.run(50); const on = W.aloudNow(); if (!on) quiet += 50; if (was && !on) runs++; was = on; }
  same([quiet, runs], [0, 0], "never silent"); same(W.S.tl.filter((x) => / low$/.test(x)).length, 1, "softer once"); same([W.G.turns.length, W.S.cuts], [1, 0], "nothing was asked, nothing of hers cut"); await W.run(12000);
  const all = W.heardAloud.reduce((x, y) => x + (y.t1 - y.t0 - (y.held || 0)), 0); ok(Math.abs(all - 12000) < 300, "all of it was heard: " + Math.round(all)); void s;
}, ["words"]);
it("he speaks over a noise she had taken for nothing: his words stop her, and are answered", async () => {
  const W = await home({ echo: -42 }); W.G.answer = (t) => (/حكاية/.test(t) ? { words: "حكاية طويلة", ms: 700, sec: 14 } : { words: "تسعة", ms: 700, sec: 1 }); call(W, "فريدة احكيلي حكاية", 1500, -30); await W.run(6500); W.say("", 9000, -24, { flat: 1 }); await W.run(3500); ok(W.aloudNow() && W.S.hum, "she goes on over it");
  const s = W.say("استني الساعة كام دلوقتي", 1500, -17); await W.run(7000); ok(W.G.turns.some((x) => /الساعة كام دلوقتي/.test(x.text)), "heard: " + JSON.stringify(W.G.turns.map((x) => x.text))); const a = W.aloud(s.to + 300); ok(a.n > 0 && a.first - s.to < 3500, "answered in " + (a.first - s.to));
}, ["words"]);
it("a room as loud as he is, all the time: he is answered by his words, the noise's end isn't waited for", async () => {
  const W = await home(); W.say("", 25000, -31, { flat: 1 }); await W.run(400); const s = call(W, "فريدة الساعة كام دلوقتي", 1700, -30, { sure: true }); await W.run(8000);
  same(W.G.turns.map((t) => t.text), ["فريدة الساعة كام دلوقتي"], "asked once"); ok(W.aloud().n > 0 && W.aloud().first - s.to < 3600, "answered in " + (W.aloud().first - s.to)); same(W.S.caps, 0, "no 12 s of waiting");
}, ["words"]);
it("the same question twice, one after the other: answered both times, as fast", async () => {
  const W = await home(); W.G.answer = () => ({ words: "تسعة", ms: 700, sec: 1 }); call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(6500);
  for (let i = 0; i < 3; i++) { const s = W.say("الساعة كام", 1000, -30); await W.run(6500); const a = W.aloud(s.to); ok(a.n > 0 && a.first - s.to < 2300, "time " + (i + 2) + ": " + (a.first - s.to)); } same(W.G.turns.length, 4, "asked once each");
}, ["words"]);
it("the final words are late (Google is slow today): she is asked with the ones known 1.3 s after him; if others come after all, she is asked again", async () => {
  const W = await home(); W.G.penMs = 1500; W.G.answer = () => ({ words: "حر", ms: 1700, sec: 1 }); const s = call(W, "فريدة الجو عامل ايه", 1500, -30, { sure: true }); await W.run(8000);
  same(W.G.turns.length, 1, "asked once"); ok(W.aloud().first - s.to < 3300, "answered in " + (W.aloud().first - s.to));
  const V = await home(); V.G.penMs = 1500; V.G.pen = (t) => t.replace("ايه", "بكرة في اسكندرية"); V.G.answer = () => ({ words: "حر", ms: 2600, sec: 1 }); call(V, "فريدة الجو عامل ايه", 1500, -30, { sure: true }); await V.run(9000); ok(/اسكندرية/.test(V.G.turns[V.G.turns.length - 1].text), "more words: asked with them"); same(V.aloud().ids.length, 1, "one answer is heard");
}, ["words"]);
// ---- Dec 23 noon, his talks on build 73: an answer 6 s after him. The words that come while he speaks lack his last one for a second (24 real
//      phrases at Google's), so she was asked twice; closed at his breath they came back whole in 0.25-0.5 s
it("the words that come while he speaks lack his last ones: she is asked once, with all of them, and soon", async () => {
  for (const hm of [600, 1000, 1400]) {
    const W = await home(); W.G.hintMs = hm; G0(W); call(W, "فريدة الساعة كام دلوقتي", 1500, -30, { sure: true }); await W.run(7000); const s = W.say("طب والجو عامل ايه بكرة في اسكندرية", 2200, -30); await W.run(7000);
    same(W.G.turns.slice(1).map((t) => t.text), ["طب والجو عامل ايه بكرة في اسكندرية"], hm + " ms: asked once, whole"); ok(W.aloud(s.to).first - s.to < 1900, hm + " ms: answered in " + (W.aloud(s.to).first - s.to));
  }
}, ["words"]);
it("a breath in the middle of his sentence: she waits for the rest and one answer is heard, to all of it", async () => {
  for (const gap of [420, 600, 780]) {
    const W = await home(); W.G.answer = (t) => ({ words: /لندن/.test(t) ? "تمانية" : "نص جواب", ms: 1100, sec: 1 }); call(W, "فريدة عايز اعرف", 1200, -30, { sure: true }); await W.run(1200 + gap); const s = W.say("الساعة كام في لندن", 1400, -30); await W.run(7000);
    same(W.G.turns[W.G.turns.length - 1].text, "فريدة عايز اعرف الساعة كام في لندن", gap + " ms: asked with all of it"); same(W.aloud().ids.length, 1, gap + " ms: one answer"); ok(W.aloud().first > s.to && W.aloud().first - s.to < 2600, gap + " ms: " + (W.aloud().first - s.to));
  }
}, ["words"]);
it("a breath in an order for the house: nothing moves before he is done", async () => {
  const W = await home(); W.G.answer = () => ({ ms: 700, tools: [{ name: "send_command", args: { command: "شغّلي المروحة" } }], sec: 0 }); call(W, "فريدة شغلي المروحة", 1300, -30, { sure: true }); await W.run(1300 + 700); const s = W.say("بس بعد ساعة", 900, -30), k = W.N.posts.filter((p) => /farida\/cmd/.test(p.u)).length; same(k, 0, "nothing at the breath"); await W.run(700);
  same(W.N.posts.filter((p) => /farida\/cmd/.test(p.u)).length, 0, "nor while he goes on"); await W.run(6000); ok(/بعد ساعة/.test(W.G.turns[W.G.turns.length - 1].text), "asked with all of it"); ok(s.to < W.now, "done");
}, ["words"]);
it("something falls right after his words: she isn't much later for it", async () => {
  const W = await home(); G0(W); call(W, "فريدة الساعة كام", 1300, -30, { sure: true }); await W.run(7000); const s = W.say("طب والجو عامل ايه", 1300, -30); await W.run(1300 + 500); W.say("", 80, -22, { flat: 1 }); await W.run(6000);
  same(W.G.turns.length, 2, "asked once"); const a = W.aloud(s.to); ok(a.n > 0 && a.first - s.to < 2700, "answered in " + (a.first - s.to));
}, ["words"]);
it("a talk closes while the TV goes on without a pause: her name over it is heard, not only once the room is quiet", async () => {
  const W = await home({ face: 0 }); G0(W); const news = Array.from({ length: 60 }, (_, i) => "خبر" + i).join(" "); W.say(news, 60000, -42, { who: "tv" }); call(W, "فريدة الساعة كام", 1400, -28, { sure: true });
  ok(await W.until(() => W.S.state === "open", 8000), "a talk"); W.N.hear = () => ({ text: "خبر", name: false }); ok(await W.until(() => W.S.state === "idle", 30000), "it closes over the TV"); await W.run(3000); const s = call(W, "فريدة الجو عامل ايه", 1500, -28, { sure: true }); await W.run(9000); ok(W.aloud(s.from).n > 0, "answered over the TV");
});
it("he raised his voice over hers, then says something in his usual one before she answers: it is him, answered", async () => {
  const W = await home({ echo: -42 }); W.G.answer = (t) => (/احكيلي/.test(t) ? { words: "حكاية", ms: 700, sec: 14 } : { words: "رد", ms: 1900, sec: 1 }); call(W, "فريدة احكيلي حكاية", 1500, -32, { sure: true }); await W.run(7000); ok(W.aloudNow(), "she tells it");
  const o = W.say("لا استني قوليلي عاصمة فرنسا ايه", 1700, -23); await W.run(1700 + 1500); const s = W.say("يعني ايه كسوف", 1200, -33); await W.run(8000); ok(s.from - o.to < 2000, "right after it"); ok(/كسوف/.test(W.G.turns[W.G.turns.length - 1].text), "asked: " + W.G.turns.slice(-1)[0].text); ok(W.aloud(s.to).n > 0, "answered");
}, ["words"]);
it("the voice's line breaks at his breath: his words go to the next one, once", async () => {
  const W = await home(); W.G.answer = () => ({ words: "تسعة", ms: 900, sec: 1 }); call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.until(() => W.S.turn && W.S.turn.shut, 4000); W.G.voices[0].drop(1011, "internal"); await W.run(9000);
  ok(W.aloud().n > 0, "answered"); same(W.aloud().ids.length, 1, "once"); ok(W.G.turns.every((t) => t.text === "فريدة الساعة كام"), "with his words: " + W.G.turns.map((t) => t.text).join(" / "));
}, ["words"]);
it("Google's line writes its own thoughts after his words (twice in one talk of Dec 23, she read them out): only his words reach her", async () => {
  const W = await home(); G0(W); W.G.pen = (t) => t + " * *Context:* The user is asking for a joke. * *Constraint:* The"; call(W, "فريدة قولي نكتة عن قطة", 1700, -30, { sure: true }); await W.run(7000); same(W.G.turns.map((t) => t.text), ["فريدة قولي نكتة عن قطة"], "his words alone");
}, ["words"]);
// ---- the review of build 74 (Dec 23): each fault it reproduced has its row
it("a TV sounds like her name, it is looked at and dropped; he calls right after it: answered every time", async () => {
  for (const againMs of [900, 1500]) for (const gap of [-800, 100, 700]) {
    const W = await home(), tv = W.say("نشرة الأخبار من القاهرة وفيها كلام كتير قوي", 3000, -34, { flat: 1, who: "tv" }), from = tv.to + gap, s = W.say("يا فريدة", 700, -28, { from, to: from + 700 }); W.G.hintMs = 900;
    W.N.hear = () => ({ text: "يا فريدة", name: true, sure: false }); W.N.again = () => ({ name: W.now > s.from + 400, ms: againMs }); await W.run(11000); ok(W.aloud(s.from).n > 0, "again " + againMs + " ms, " + gap + " ms after it");
  }
}, ["words"]);
it("he talks over her and Google's first word of it is slow: all he said is written", async () => {
  const W = await home({ echo: -42 }); W.G.answer = (t) => (/احكيلي/.test(t) ? { words: "حكاية", ms: 700, sec: 20 } : { words: "تسعة", ms: 700, sec: 1 }); call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.run(6500); W.G.hintMs = 2100; const n = W.G.written.length;
  const s = W.say("استني عايز اعرف الساعة كام", 2600, -24); await W.run(12000); const got = new Set(W.G.written.slice(n).flatMap((x) => x.frames)); let miss = 0; for (let t = s.from; t < s.to; t += 20) if (!got.has(W.frameAt(t))) miss++;
  ok(miss <= 5, "not sent: " + miss * 20 + " ms"); same(W.G.turns[W.G.turns.length - 1].text, "استني عايز اعرف الساعة كام", "asked with all of it");
}, ["words"]);
it("he says her voice cuts: the truth in one set sentence, and a mark for who repairs her", async () => {
  const W = await home(); if (!words()) return; const s = call(W, "فريدة صوتك بيقطع جامد", 1500, -30, { sure: true }); await W.run(9000);
  ok(/بيقطع\. (?:العيب عندي|ده مني) أنا/.test(W.G.turns[0].all), "she is handed what to say: " + String(W.G.turns[0].all).slice(0, 160)); ok(W.S.tl.filter((x) => /gripe-cut/.test(x)).length === 1, "one mark, though the words come twice: " + W.S.tl.join("|")); ok(W.aloud(s.to).n > 0, "she says it");
});
it("a loud room and she tells a story: he talks over her, she stops and answers him", async () => {
  for (const db of [-22, -14]) { const W = await home({ echo: -42 }); W.G.answer = (t) => (/احكيلي/.test(t) ? { words: "حكاية", ms: 700, sec: 14 } : { words: "تسعة", ms: 700, sec: 1 }); W.say("", 30000, -31, { flat: 1 }); await W.run(400);
    call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.run(8000); ok(W.aloudNow(), db + ": she tells it"); W.say("لا خلاص اسكتي قوليلي الساعة كام", 2500, db); await W.run(2600); ok(!W.aloudNow(), db + ": she stopped"); await W.run(5000); ok(/الساعة كام/.test(W.G.turns[W.G.turns.length - 1].text), db + ": asked"); }
}, ["words"]);
it("«امممم» in a quiet room is him: she waits for what he wants to say", async () => {
  const W = await home(); W.G.answer = () => ({ words: "جواب", ms: 900, sec: 2 }); call(W, "فريدة عايز اسألك", 1500, -30, { sure: true }); await W.run(1540); W.say("", 2200, -30, { flat: 1 }); await W.run(2200); W.say("هي مصر فين", 1500, -30); await W.run(9000);
  same(W.G.turns[W.G.turns.length - 1].text, "فريدة عايز اسألك هي مصر فين", "asked with all of it"); same(W.aloud().ids.length, 1, "one answer");
}, ["words"]);
it("a TV as loud as he is in a loud room: a few of its sentences at most are answered; her name again and she answers", async () => {
  for (const face of [0, 1]) { const W = await home({ face }); W.G.answer = (t, w, k) => ({ words: "رد " + k, ms: 700, sec: 2 }); W.say("", 100000, -31, { flat: 1 }); await W.run(400); call(W, "فريدة الساعة كام دلوقتي", 1700, -30, { sure: true }); await W.run(3000); W.N.hear = () => ({ text: "خبر من القاهرة", name: false });
    for (let i = 0; i < 9; i++) { W.say("خبر رقم " + i + " من القاهرة النهارده", 2500, -34, { who: "tv" }); await W.run(5000); } ok(W.G.turns.length <= (face ? 5 : 3), (face ? "a face in front: " : "nobody in front: ") + W.G.turns.length); if (!face) same(W.S.state, "idle", "the talk is over");
    const s = call(W, "فريدة الجو عامل ايه", 1500, -28, { sure: true }); await W.run(9000); ok(W.aloud(s.from).n > 0, "her name: answered"); }
}, ["words"]);
it("the line breaks while he speaks and he silences her, or closes the screen: nothing of the room goes on to Google", async () => {
  const sec = (W, t) => W.G.pens.flatMap((w) => w.sent).filter((x) => x.at >= t && x.m.realtimeInput && x.m.realtimeInput.audio).reduce((a, x) => a + x.m.realtimeInput.audio.data.length * .75 / 32000, 0);
  for (const how of ["hush", "screen"]) { const W = await home(); G0(W); call(W, "فريدة احكيلي حكاية طويلة عن القطة اللي في الشباك", 5000, -30, { sure: true }); await W.until(() => W.S.state === "open" && W.S.turn, 8000); await W.run(600); W.G.voices[W.G.voices.length - 1].drop(1006, ""); await W.run(100);
    if (how === "hush") { W.win.Shush = { silent: true, on() {}, off() {} }; W.T.hush(); } else W.win.FaridaAsleep = true; await W.run(2000); W.N.hear = () => ({ text: "", name: false }); await W.run(3000); const t = W.now; for (let i = 0; i < 5; i++) { W.say("كلام العيلة في الاوضة " + i, 4000, -32); await W.run(8000); } ok(sec(W, t) < 1, how + ": " + sec(W, t).toFixed(1) + " s went"); }
}, ["words"]);
// ---- a TV behind him (Dec 23: 110 real sentences mixed with one)
it("a TV goes on behind him: his turn is over with him, not with its news", async () => {
  const news = Array.from({ length: 40 }, (_, i) => ["نشرة", "الأخبار", "القاهرة", "الجو", "المرور"][i % 5] + i).join(" ");
  for (const [tv, him] of [[-36, -26], [-40, -28]]) { const W = await home(); G0(W); W.say(news, 40000, tv, { who: "tv" }); W.N.hear = () => ({ text: "", name: false }); await W.run(6000); const s = W.say("فريدة الساعة كام دلوقتي", 1800, him);
    W.N.hear = () => (W.now > s.from + 700 && W.now < s.to + 4500 ? { text: "يا فريدة", name: true, sure: false } : { text: "", name: false }); W.N.again = () => ({ name: W.now > s.from + 500 && W.now < s.to + 4500, ms: 900 }); await W.run(14000);
    const a = W.aloud(s.from); ok(a.n > 0 && a.first - s.to < 5000, "TV " + tv + ", he " + him + ": " + (a.first - s.to)); ok(/الساعة كام/.test(W.G.turns[0].text), "his words are in it"); }
}, ["words"]);
it("silent (he is with people): written only when it is her name for sure, his whole sentence, and no more without it (Dec 23: 52 answers nobody asked for)", async () => {
  const W = await home(); W.win.Shush = { silent: true, on() {}, off() {} }; W.G.write = () => ({ candidates: [{ content: { role: "model", parts: [{ text: "الساعة تسعة." }] } }] }); await W.run(4000); const asks = () => (W.asks || []).length, last = () => JSON.stringify(((W.asks || []).slice(-1)[0] || {}).contents || "");
  W.N.again = { name: false, ms: 900 }; W.N.hear = () => ({ text: "فريدة", name: true, sure: false }); for (let i = 0; i < 4; i++) { W.say("خبر رقم " + i + " من القاهرة", 2000, -34); await W.run(5000); } same([asks(), W.S.state, W.S.wrote || 0], [0, "idle", 0], "the TV: not a word");
  W.N.again = { name: true, ms: 900 }; call(W, "فريدة الساعة كام في لندن دلوقتي", 2600, -30); await W.run(7000); same(asks(), 1, "called: once"); ok(/في لندن دلوقتي/.test(last()), "with his whole sentence"); same([W.S.silw, W.S.state, W.aloud().n, W.S.openedAt], [1, "idle", 0, 0], "in writing, no talk, no sound");
  W.N.hear = () => ({ text: "هات المية من جوه", name: false }); for (let i = 0; i < 3; i++) { W.say("هات المية من جوه", 1400, -30); await W.run(4500); } same(asks(), 1, "what they say among themselves is not for her");
  W.G.write = () => ({ candidates: [{ content: { role: "model", parts: [{ text: "أصحّيك الساعة كام؟" }] } }] }); W.N.hear = () => ({ text: "فريدة صحيني بدري", name: true, sure: true }); W.say("فريدة صحيني بدري", 1500, -30); await W.run(6000); same(asks(), 2, "she asks him something"); W.N.hear = () => ({ text: "الساعة سبعة", name: false }); W.say("الساعة سبعة", 1000, -30); await W.run(4500); same(asks(), 3, "his answer to it needs no name"); same(W.aloud().n, 0, "and never a sound");
  same(W.win.Shush.told, 1, "who calls her is told once that she is silent, and how her voice comes back"); W.win.Shush.since = 5; call(W, "فريدة الجو عامل ايه", 1500, -30); await W.run(7000); same(W.win.Shush.told, 2, "silent again later: told again");
}, ["words"]);
it("build 79: her mic is closed by hand: she asks nothing nobody can answer, calls no child, and says once that she hears nobody", async () => {
  const W = await home(); let shown = 0; W.win.EarSign = { S: { shown: 2, crossed: 1 }, look: (c) => { if (!c) shown++; }, nudge() {} }; const said = []; W.G.kick = (q) => { said.push(String(q)); return { words: "أهلا يا باشا", ms: 900, sec: 1 }; }; const HE = "(حد من البيت عدّى قدامك دلوقتي: سلّمي عليه بالاسم في جملة قصيرة، واسأليه عامل إيه.)";
  ok(W.T.micMute(true) && W.Ears.muted && shown > 0, "closed, and her ear knows at once"); same([W.T.hb().mut, W.T.hb().ear], ["1.1.0", "2.1"], "in her report");
  same(await W.T.hello({ text: "(هنا قدامك: نادي عليها)", again: ["(تاني)"], call: true }, { wait: 15000 }), false, "no child is called"); await W.run(3000); same([W.S.state, said.length], ["idle", 0], "nothing went to Google");
  W.T.hello({ text: HE, again: [HE + " "] }); await W.run(6000); const a = said.join(" | "); ok(/المايك بتاعك مقفول/.test(a) && /ماتسأليش أي سؤال/.test(a), "greeted, no question: " + a.slice(-300)); ok(!/يلمسوا الودن/.test(a), "closed a moment ago: he knows it"); W.T.close("test"); await W.run(1500);
  W.now += 11 * 60000; await W.run(500); const n = said.length; W.T.hello(HE); await W.run(6000); ok(/يلمسوا الودن/.test(said.slice(n).join(" ")), "closed for eleven minutes: she asks for it to be opened"); W.T.close("test"); await W.run(1500);
  const n2 = said.length; W.T.hello(HE); await W.run(6000); ok(said.length > n2 && !/يلمسوا الودن/.test(said.slice(n2).join(" ")), "once for each time it is closed"); W.T.close("test"); await W.run(1500);
  same(W.T.hb().mut.split(".").length, 3, "minutes in her report"); ok(+W.T.hb().mut.split(".")[2] >= 11, W.T.hb().mut);
  W.T.micMute(false); same([W.Ears.muted, W.T.hb().mut], [false, "0.2"], "opened"); const s = call(W, "فريدة الساعة كام", 1500); await W.run(6000); ok(W.aloud(s.to).n > 0, "and she hears her name again");
}, ["words"]);
it("he closes her screen or her mic, or silences her, while it is being looked at: nothing comes of it", async () => {
  for (const k of ["mic", "screen", "shush"]) { const W = await home(); W.N.again = { name: true, ms: 2500 }; call(W, "فريدة الساعة كام دلوقتي", 1700); W.G.pen = () => null; W.G.hints = false; ok(await W.until(() => W.S.hunch, 5000), k + ": it is looked at");
    if (k === "mic") W.Ears.muted = true; else if (k === "screen") W.win.FaridaAsleep = true; else W.T.hush(); await W.run(6000); same([W.S.state, !!W.S.hunch, W.aloud().n, W.G.turns.length], ["idle", false, 0, 0], k + ": nothing opens"); }
}, ["words"]);
it("a TV behind him: his turn ends with him, nothing of the TV goes on", async () => {
  const W = await home({ room: -47 }); const s = call(W, "فريدة شغلي النور", 1600, -27); await W.run(4500);
  same(W.G.turns.length, 1, "one turn"); ok(W.G.turns[0].at - s.to < 1000, "over " + (W.G.turns[0].at - s.to) + " ms after his last word, whatever the TV says");
  const at = W.now; W.N.hear = () => ({ text: "كلام التلفزيون", name: false }); W.say("كلام التلفزيون كتير قوي هنا", 9000, -43); await W.run(9000);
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
  W.say("النت عامل ايه", 1200, -31); await W.run(8000); same(W.G.turns.filter((t) => /^\(الـ NAS/.test(t.all)).length, 1, "what he asked to know is told all the same, once"); same(W.S.state, "open", "and the talk goes on");
}, ["words"]);
it("she says it is done and called nothing: told to do it, once; a question back, a joke or a talk about it: never", async () => {
  const W = await home(); W.S.tune = Object.assign({}, W.S.tune, { house: false }); W.N.conf.tune = { house: false }; let k = 0; const said = ["بعته أشغل يوتيوب على الماك", null, "حاضر", "حاضر", "بعته من شوية ولسه مردش", "أقفل الراوتر كمان؟"]; W.G.toolBack = () => ({ ms: 400, sec: 0 });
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
it("build 80: the Wi-Fi comes back: she hears and talks at once, no wait of the dead line is left", async () => {
  // Dec 23, 20:01: he opened her with the tablet's Wi-Fi off; it came back at 20:04:47 and at 20:05:55 he closed and opened her by hand, still not heard
  const W = world(); let bad = true; W.G.refuse = () => bad ? { code: 1006, reason: "" } : null; W.net = false; await W.run(20000);
  for (let i = 0; i < 3; i++) { W.T.open(null, "(لمسك)", "tap"); await W.run(5000); }
  W.T.EARS.offUntil = W.now + 110000; W.T.EARS.unreach = 1; W.T.EARS.offNet = true; W.S.checkErr = "0"; W.S.checkOff = W.now + 600000;
  ok(W.S.netDown && W.S.offUntil > W.now + 30000 && W.S.offWhy === "backoff", "what the dead line left her: a wait of " + Math.round((W.S.offUntil - W.now) / 1000) + " s");
  W.net = true; bad = false; W.win.onWifi("back", 4); await W.run(6000); same([W.S.netDown, W.S.offUntil, W.S.offWhy, W.T.EARS.offUntil, W.S.checkOff], [false, 0, "", 0, 0], "six seconds later none of its waits is left"); await W.run(4000); ok(W.S.warm && W.S.warm.ok, "and a session waits ready: " + W.S.warmWhy);
  // what Google itself refused is no wait of the line's
  W.S.offUntil = W.now + 3600000; W.S.offWhy = "day"; W.win.onWifi("", 2); await W.run(6000); ok(W.S.offWhy === "day" && W.S.offUntil > W.now, "today's share stays used up");
  // (review of 80: a browser says «1006» for a refused handshake too: Google answers the look, and refuses her: the longer and longer waits stay)
  const V = world(); V.net = true; V.G.refuse = () => ({ code: 1006, reason: "" }); await V.run(20000); V.T.open(null, "(لمسك)", "tap"); await V.run(30000); ok(!V.S.netDown && V.S.offWhy === "backoff" && V.S.offUntil > V.now, "Google there and refusing: she still waits " + Math.round((V.S.offUntil - V.now) / 1000) + " s");
  // the NAS's own refusal is no wait of the line's either; a line that comes and goes ten times in two seconds = one new start
  const E = V.T.EARS; E.offUntil = V.now + 60000; E.offNet = false; E.unreach = 0; const until = E.offUntil; let n = 0, c = V.N.conf; Object.defineProperty(V.N, "conf", { get: () => (n++, c) });
  for (let i = 0; i < 10; i++) { V.win.onWifi("", 1); await V.run(300); } await V.run(4000); same(E.offUntil, until, "her NAS said «not now»: kept"); ok(n >= 1 && n <= 2, "ten words of it in three seconds: her settings are read " + n + " times");
}, ["words"]);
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
  const W = await home(); W.G.answer = (t, ws, k) => k === 1 ? { silent: 1, wrote: "فريدة بقولك ايه" } : { words: "فهمت", ms: 600, sec: 1 }; call(W, "فريدة بقولك ايه انا النهارده كنت " + Array.from({ length: 40 }, (_, i) => "كلمة" + i).join(" "), 14500, -29); await W.run(20000);
  same(W.S.caps, 1, "one cap"); const f = words() ? W.G.pens[0].frames : [].concat(...W.G.turns.map((t) => t.frames)), u = new Set(f); same(u.size, f.length, "no frame twice"); const miss = f[f.length - 1] - f[0] + 1 - u.size; ok(miss >= 0 && miss < 40, "hardly a frame lost between the two: " + miss); ok(W.aloud().n > 0, "answered");
});
it("a room with no name in it opens nothing", async () => {
  const W = await home(); W.N.hear = () => ({ text: "الجو حلو النهارده", name: false }); for (let i = 0; i < 6; i++) { W.say("كلام كتير", 3000, -32); await W.run(5000); }
  same([W.S.state, W.G.turns.length, W.aloud().n, W.S.turns], ["idle", 0, 0, 0], "silent"); same(W.kinds(W.G.voices[0]).filter((k) => k !== "setup" && k !== "audio"), [], "nothing but a tick of silence goes to the ready session"); same(W.G.voices[0].frames.length, 0, "never a frame of the room");
});
it("the ready session: only with somebody around, kept alive, renewed, gone when she must be silent", async () => {
  const W = world(at({ face: 0 })); await W.run(20000); same(W.G.voices.length, 0, "nobody: none"); W.face = 1; await W.run(6000); same(W.G.voices.length, 1, "a face: one");
  await W.run(110000); same(W.kinds(W.G.voices[0]).filter((k) => k === "audio").length, 2, "a tick each 50 s"); await W.run(12 * 60000); same(W.G.voices.length, words() ? 4 : 2, "renewed (the phone's voice after 4 min, the others after 12)"); if (words()) same([W.G.pens.length, W.G.pens.filter((x) => x.readyState === 1).length], [2, 1], "her ears at Google: renewed after 8 min, one at a time"); ok(W.S.warm.ok, "ready");
  W.win.Shush = { silent: true }; await W.run(6000); ok(!W.S.warm && !W.G.voices.some((x) => x.readyState === 1), "silent: closed"); { const p = W.G.pens.filter((x) => x.readyState === 1); ok(p.length === 1 && !p[0].frames.length, "her pen's line waits (she answers in writing then), nothing of the room goes to it"); } W.win.Shush.silent = false; await W.run(8000); ok(W.S.warm && W.S.warm.ok, "back"); W.Ears.muted = true; await W.run(3000); ok(!W.S.warm, "mic closed: closed");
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
it("a cough or a door while she talks: her voice is softer for a moment and never stops (his complaint of Dec 23: «صوتها بيقطع في نص الكلمة ويرجع»)", async () => {
  const W = await home({ echo: -42 }); W.G.answer = () => ({ words: "حكاية طويلة", ms: 700, sec: 10 }); call(W, "فريدة احكيلي حكاية", 1500, -30); await W.run(6500); ok(W.aloudNow(), "she is telling it");
  const s = W.say("", 700, -22, { flat: 1 }); await W.run(1100); ok(W.aloudNow() && W.S.soft && W.S.live.outGain.gain.value < .5, "softer, not silent"); await W.run(2600); ok(W.aloudNow() && !W.S.paused && W.S.live.outGain.gain.value === 1, "and as loud as before"); same([W.G.turns.length, W.S.cuts], [1, 0], "nothing was asked, nothing of hers cut"); await W.run(9000);
  const l = W.aloud().last, all = W.heardAloud.reduce((a, x) => a + (x.t1 - x.t0 - (x.held || 0)), 0); ok(Math.abs(all - 10000) < 250, "all of her 10 s were heard: " + Math.round(all)); void s; void l;
}, ["words"]);
it("page 53: an answer that begins a second after the last one ended is no hole in her sound: she doesn't wait longer before the next ones; a late piece in the middle of one still is", async () => {
  const W = await home(); W.G.answer = () => ({ words: "تسعة", ms: 500, sec: 1 }); const s = call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.until(() => W.aloud(s.to).n > 0, 9000); const L = W.S.live, c0 = L.cushion, one = () => L._playPcm(new Int16Array(4800).fill(900));
  await W.until(() => !W.aloudNow(), 9000); for (let i = 0; i < 4; i++) { await W.run(700); L.ans = null; L.ansOver = false; L.outMs = 0; one(); one(); await W.until(() => !W.aloudNow() && L.remainingMs <= 0, 4000); }
  same([L.gaps || 0, L.cushion], [0, c0], "four answers in a row, no hole"); await W.run(300); one(); same([L.gaps, W.S.tl.filter((x) => / hole-/.test(x)).length], [1, 1], "a piece that came late in the middle of one is");
}, ["words"]);
it("page 53: words said over her: she is softer at once and stops when the first of them is written; her tune can bring the old way back", async () => {
  for (const old of [false, true]) {
    const W = await home(old ? { conf: { tune: { soften: false } } } : {}); W.G.answer = (q) => (/حكاية/.test(q) ? STORY : { words: "تسعة", ms: 700, sec: 1 }); const s = call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(2500);
    const q = W.say("استني الساعة كام دلوقتي", 1700, -22, { over: true }); let low = 0, stop = 0; for (let t = 0; t < 1700 && !stop; t += 20) { await W.run(20); if (!low && W.S.paused) low = W.now - q.from; if (!W.aloudNow()) stop = W.now - q.from; }
    ok(low > 0 && low < 800, "she gives way in " + low + " (" + old + ")"); ok(old ? stop === low : stop > low && stop < 1700, "and is silent in " + stop + " (" + old + ")"); await W.run(6500);
    ok(W.G.turns.some((x) => /الساعة كام دلوقتي$/.test(x.text)), "asked (" + old + ")"); ok(W.heardAloud.some((x) => x.t0 > q.to && x.tag > 1 && x.t1 > x.t0) && W.S.live.outGain.gain.value === 1, "answered, as loud as ever (" + old + ")");
  }
}, ["words"]);
it("page 53 (Jan 1, the advisor): a short «فريدة استني» whose turn ends before its first word is written still stops her the moment that word comes", async () => {
  const W = await home(); W.G.hintMs = 1300; W.G.penMs = 1500; W.G.answer = (q) => (/حكاية/.test(q) ? STORY : { words: "حاضر", ms: 600, sec: 1 }); const s = call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.until(() => W.aloud(s.to).n > 0, 12000); await W.run(2500);
  const q = W.say("فريدة استني", 700, -22, { over: true }); let stop = 0; for (let t = 0; t < 4000 && !stop; t += 20) { await W.run(20); if (!W.aloudNow()) stop = W.now - q.from; }
  ok(stop > 0 && stop < 2300, "silent in " + stop + " ms (2600 before: she spoke on softly till the final words)");
}, ["words"]);
it("page 53: the tablet first: a noise over her story makes her softer there; on a phone or in the car she is as she was", async () => {
  for (const [where, on] of [["the tablet", null], ["a phone", "FaridaKid"], ["the car", "FaridaCar"]]) {
    const W = await home(); W.G.answer = () => STORY; const s = call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(2500);
    if (on) W.win[on] = { on: true }; W.say("", 500, -22, { flat: 1 }); await W.run(700); if (on) delete W.win[on];
    same([!!W.S.paused, !!W.S.soft], [true, !on], where);
  }
}, ["words"]);
it("page 53: while she speaks on softly her own words that come back through the room are nobody's, and a child's one word that is hers too is the child's", async () => {
  let W = await home(); W.G.answer = () => STORY; let s = call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(2500);
  W.say("كان فيه أرنوب صغير عايش", 1500, -24, { over: true }); const l = await stills(W, 7000); same(l, [], "she isn't stopped by herself: " + W.S.tl.slice(-14).join(" ")); same(W.G.turns.length, 1, "nor asked with her own words"); ok(W.aloudNow() && !W.S.paused, "the story goes on");
  W = await home(); W.G.answer = (q) => (/حكاية/.test(q) ? STORY : { words: "برافو", ms: 700, sec: 1 }); s = call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(2500);
  W.say("أرنوب", 700, -22, { over: true }); await W.run(6000); ok(W.G.turns.some((x) => /أرنوب$/.test(x.text)), "«أرنوب» is heard: " + JSON.stringify(W.G.turns.map((x) => x.text)));
}, ["words"]);
it("she is asked in his first breath: her answer is there when his turn is over", async () => {
  const W = await home(); W.G.answer = () => ({ words: "تلاتة", ms: 1200, sec: 1 }); const s = call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(1500); await W.run(5000);
  W.G.answer = () => ({ words: "حر", ms: 1200, sec: 1 }); const q = W.say("طب والجو عامل ايه", 1300, -31); await W.run(6000); const a = W.aloud(q.to).first - q.to; ok(a < 2000, "Google's 1.2 s, her cushion and 0.4 s: " + a); same(W.G.turns.map((t) => t.text), ["فريدة الساعة كام", "طب والجو عامل ايه"], "asked once each"); void s;
}, ["words"]);
it("her answer was already there when his turn ended: no cushion on top of it", async () => {
  const W = await home(); W.G.answer = () => ({ words: "تلاتة", ms: 300, sec: 1 }); call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(6500);
  const q = W.say("طب والجو عامل ايه", 1300, -31); await W.run(5000); const a = W.aloud(q.to).first - q.to; ok(a > 850 && a < 1350, "at the end of his turn (0.9 s after his last word), or once his final words are here: " + a);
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
  const W = await home(); W.N.again = { name: null, ms: 6000 }; W.N.hear = () => ({ text: "فريدة صوّريني", name: true, sure: false }); const s = W.say("يا فايدة صوّريني", 1300, -30); await W.run(5000);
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
  let k = 0; W.G.answer = (t, ws) => { if (/احمد/.test(t) && ++k === 1) { W.later(() => ws.drop(1011, "internal"), 200); return { silent: 1, wrote: "" }; } return k ? { words: "بيرن أهو", ms: 500, sec: 1 } : { silent: 1, wrote: "" }; };
  W.say("ارفعي الصوت شوية", 1000, -31); await W.run(3400); W.say("وبعدين كلمي احمد", 1000, -31); await W.run(8000);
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
  same(m.lines.map((l) => l.r), ["he", "she"], "both sides"); ok(m.log.some((x) => / her$/.test(x)) && m.log.every((x) => /^\d+ [A-Za-z0-9.-]+$/.test(x)), "codes only: " + m.log.join(","));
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
it("build 153: her sound runs dry for a moment: marked in the talk's line with its length; a new sentence later isn't a hole", async () => {
  const W = await home(); W.G.answer = () => ({ ms: 1000, say: [["القمر بعيد أوي يا باشا.", 2600]] });
  call(W, "فريدة هو القمر بعيد", 1300, -30, { sure: true }); await W.run(4500); const live = W.S.live; ok(live, "a talk"); ok(!W.S.tl.some((x) => /hole-/.test(x)), "none in a whole answer: " + W.S.tl.join("|"));
  const pcm = () => new Int16Array(12000), dry = async (ms) => { live.outCtx.resume(); live._playPcm(pcm()); await W.run(Math.round(live.remainingMs) + ms); live._playPcm(pcm()); return W.S.tl.filter((x) => /hole-/.test(x)); };
  let h = await dry(400); same(h.length, 1, "one hole: " + h); const ms = +/hole-(\d+)/.exec(h[0])[1]; ok(ms >= 380 && ms <= 440, "0.4 s long: " + ms); h = await dry(1700); same(h.length, 1, "1.7 s of quiet is no hole: " + h);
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
  const n = W.G.turns.length, row = W.win.FaridaBook.riddles.find((r) => W.G.turns.some((x) => x.all.includes("«" + r[0] + "»"))); W.say(row[1], 700, -31); await W.run(5000); ok(W.G.turns.length > n && W.G.turns[W.G.turns.length - 1].all.includes("الحل «" + row[1] + "»"), "his answer: " + (W.G.turns[W.G.turns.length - 1] || {}).all); await W.run(26000); same(W.S.state, "idle", "and with no riddle open it closes as always");
}, ["words"]);
it("build 146: «قوليلي الأخبار» is her bulletin: the talk closes and it plays; not ready = she answers; her name over it: it waits", async () => {
  const W = await home(), did = [], N = (W.win.FaridaNews = { on: false, open: false, rdy: true, ready: () => N.rdy, held: () => "", asked: (t) => (/قوليلي ال.خبار/.test(t) ? { play: true } : null), act: (q) => did.push(JSON.stringify(q)), go: async (w) => { did.push("go " + w); N.on = N.open = true; return true; }, wait: (w) => { did.push("wait " + w); N.on = false; }, no: "" });
  W.G.answer = () => ({ words: "حاضر يا فندم.", ms: 900, sec: 1.4 }); let s = call(W, "يا فريدة قوليلي الأخبار", 1300, -30, { sure: true }); await W.run(6500); same(did.join("|"), "go voice", "it plays"); same(W.S.state, "idle", "the talk is closed"); same(W.aloud(s.to).n, 0, "not a word of Google's over it");
  s = call(W, "يا فريدة الساعة كام", 1300, -30, { sure: true }); await W.run(6500); ok(did.includes("wait talk"), "her name over it: it waits: " + did); ok(W.aloud(s.to).n > 0, "and she answers");
  const V = await home(), M = (V.win.FaridaNews = Object.assign({}, N, { on: false, open: false, ready: () => false, go: async () => { did.push("wrong"); return false; } })); V.G.answer = W.G.answer; s = call(V, "يا فريدة قوليلي الأخبار", 1300, -30, { sure: true }); await V.run(6500); ok(V.aloud(s.to).n > 0 && !did.includes("wrong") && M, "not ready: she answers him herself");
}, ["words"]);
it("build 146: «انميوت» brings her voice back with no name, «فريدة اتكلمي» with it, «فريدة ميوت» takes it; what they say to each other does nothing", async () => {
  const sh = (W, on) => (W.win.Shush = { silent: on, since: 1, on(w) { this.silent = true; this.by = w; W.T.hush(); return true; }, off(w) { this.silent = false; this.by = w; return true; } });
  for (const [t, name, want] of [["انميوت", false, false], ["اعملي انميوت", false, false], ["فريدة اتكلمي", true, false], ["يا فريدة رجعي صوتك", true, false], ["unmute", false, false], ["اتكلم", false, true], ["اتكلم معايا في الموضوع ده", false, true], ["فريدة الميوت ده بيشتغل ازاي", true, true]]) {
    const W = await home(), H = sh(W, true); W.N.again = { name, ms: 900 }; W.N.hear = () => ({ text: t, name, sure: name }); const n = (W.asks || []).length; W.say(t, 1100, -30); await W.run(3000); same(H.silent, want, t); if (!want) { same(H.by, "voice", "by voice"); same((W.asks || []).length, n, "Google isn't asked"); same(W.aloud().n, 0, "not a sound"); } }
  for (const [t, want] of [["فريدة ميوت", true], ["فريدة اعملي ميوت", true], ["فريدة اعملي ميوت لنفسك", true], ["فريدة اعملي نفسك ميوت", true], ["فريدة ميوط", true], ["ميوت يا فريدة ميوت", true], ["فريدة ميوت ميوت", true], ["فريدة اعملي ميوت للتلفزيون", false]]) { const W = await home(), H = sh(W, false); W.G.answer = () => ({ words: "حاضر", ms: 700, sec: 1 }); call(W, t, 1300, -30, { sure: true }); await W.run(6500); same(H.silent, want, t); if (want) same(W.aloud().n, 0, "not a word"); }
  const V = await home(), H = sh(V, false); V.G.answer = () => ({ words: "الجو حلو", ms: 700, sec: 1 }); call(V, "فريدة الجو عامل ايه", 1500, -30, { sure: true }); await V.run(6500); V.say("اعملي ميوت", 900, -30); await V.run(4000); same([H.silent, V.S.state], [true, "idle"], "in the middle of a talk too");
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
it("build 86: a loud turn Google wrote nothing for: her ears at home say how many words were in it, a number in the talk's line; not a word of it is kept, asked or answered", async () => {
  const W = await home(); call(W, "فريدة عاملة ايه", 1500, -30, { sure: true }); await W.run(9000); const n = W.N.asked.length, t = W.G.turns.length, h = () => W.N.asked.slice(n).filter((p) => /farida\/hear/.test(p.u)); ok(W.S.state === "open", "a talk is open");
  W.N.hear = () => ({ text: "عايزة أتفرج على فيلم", name: false }); W.G.pen = () => null; W.G.hints = false; W.say("عايزة أتفرج على فيلم دلوقتي", 1800, -30); await W.run(6000); same([h().length, W.S.tl.filter((x) => / ears-4$/.test(x)).length], [1, 1], "asked once, four words: " + W.S.tl.slice(-8).join(" | ")); const b = (h()[0] || {}).body || {}; same([b.keep, b.hot, b.strict, (b.who || []).length], [false, "", true, 0], "nothing of it is kept at home");
  ok(!W.G.turns.slice(t).some((x) => /فيلم/.test(x.all || "")), "and nobody is asked with them: " + W.G.turns.slice(t).map((x) => x.all).join(" | ")); W.N.hear = () => ({ text: "", why: "none", name: false }); W.say("طخ طخ طخ", 1200, -30); await W.run(9000); same([W.S.earsT, W.S.earsW], [2, 1], "a chair, counted though the talk was over by then: " + W.S.tl.slice(-6).join(" | "));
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

// ---- the second review of build 74 (Dec 23): each fault was shown by a script of its own on the code as it was; these are the shortest of each
it("a breath, then two short words: her answer to the first half waits for the words of the second", async () => {
  for (const [pen, hint, ms2] of [[537, 1203, 503], [837, 803, 903], [2037, 603, 903]]) {
    const W = await home(); W.G.penMs = pen; W.G.hintMs = hint; W.G.answer = () => ({ words: "تمام", ms: 900, sec: 1.2 }); call(W, "فريدة احكيلي حكاية", 1300, -30, { sure: true }); await W.run(1340 + 560); const s = W.say("عن القطط", ms2, -30); await W.run(13000);
    const l = W.G.turns.map((t) => t.text); same([l[l.length - 1], W.aloud().ids.length], ["فريدة احكيلي حكاية عن القطط", 1], "asked with all of it and one answer is heard " + [pen, hint, ms2]); ok(W.aloud().first - s.to < 5200, "in " + (W.aloud().first - s.to));
  }
}, ["words"]);
it("«شغلي المروحة» … a breath … «بس بعد ساعة» on a slow line: the house never gets the half", async () => {
  for (const [pen, hint, gap, ms2] of [[237, 1203, 603, 903], [837, 403, 453, 503], [537, 937, 807, 1403]]) {
    const W = await home(); W.G.penMs = pen; W.G.hintMs = hint; W.G.answer = (q) => ({ ms: 700, sec: 0, tools: [{ name: "send_command", args: { command: q } }] }); call(W, "فريدة شغلي المروحة", 1300, -30, { sure: true }); await W.run(1300 + gap); W.say("بس بعد ساعة", ms2, -30); await W.run(12000);
    const c = W.N.posts.filter((p) => /farida\/cmd/.test(p.u)).map((p) => p.body.text); ok(c.length && c.every((t) => /بعد ساعة/.test(t)), "all of it or nothing " + [pen, hint, gap, ms2] + ": " + JSON.stringify(c));
  }
}, ["words"]);
it("her voice's line breaks while his words are being written: they go to the next one, and the order to the house", async () => {
  for (const two of [0, 1]) for (const at of two ? [1850, 2450, 2900, 3300] : [1750, 2150, 2700]) {
    const W = await home(); W.G.penMs = 537; W.G.answer = () => ({ words: "بعته", ms: 900, sec: 1 }); W.later(() => { const l = W.S.live && W.S.live.ws; if (l) l.drop(1011, "Internal error"); }, at);
    call(W, two ? "فريدة شغلي المروحة" : "فريدة شغلي المروحة اللي في الصالة", two ? 1300 : 1700, -30, { sure: true }); if (two) { await W.run(1300 + 450); W.say("اللي في الصالة", 1000, -30); } await W.run(16000);
    const l = W.G.turns.map((t) => t.text), c = W.N.posts.filter((p) => /farida\/cmd/.test(p.u)).map((p) => p.body.text); ok(/المروحة اللي في الصالة$/.test(l[l.length - 1] || ""), "asked with all of it (" + two + ", " + at + "): " + JSON.stringify(l)); same(c, ["شغلي المروحة اللي في الصالة"], "the house gets it, once"); ok(W.aloud().n > 0, "and she says so");
  }
}, ["words"]);
it("the last word comes only with the final ones («… لأ»، «… بكرة»): never «the same words»", async () => {
  for (const [q, ms] of [["فريدة وطي صوت التلفزيون شوية لأ", 2503], ["فريدة شوفيلي الماتش الساعة كام على قناة سي", 2503]]) for (const [pen, hint] of [[437, 1203], [837, 1203], [837, 1453]]) {
    const W = await home(); W.G.penMs = pen; W.G.hintMs = hint; W.G.answer = () => ({ words: "أهو", ms: 1100, sec: 1 }); call(W, q, ms, -30, { sure: true }); await W.run(9000);
    const l = W.G.turns.map((t) => t.text); same([l[l.length - 1], W.aloud().ids.length], [q, 1], "asked with it, one answer heard (" + [pen, hint] + ")"); const c = W.N.posts.filter((p) => /farida\/cmd/.test(p.u)).map((p) => p.body.text); ok(!c.includes("وطي صوت التلفزيون شوية"), "and the house never gets it without: " + JSON.stringify(c));
  }
}, ["words"]);
it("a quarter of a second of him after a breath («تاني») is a word, not a knock", async () => {
  const W = await home(); W.G.hintMs = 900; W.G.answer = () => ({ words: "أهو", ms: 900, sec: 1 }); call(W, "فريدة احكيلي نكتة", 1300, -30, { sure: true }); await W.run(1300 + 540); W.say("تاني", 260, -30); await W.run(9000);
  const l = W.G.turns.map((t) => t.text); same(l[l.length - 1], "فريدة احكيلي نكتة تاني", "it is in the ask"); same(W.aloud().ids.length, 1, "one answer");
}, ["words"]);
it("her voice's line breaks while she speaks: what is here is heard to its end, then she goes on, or starts again when hardly anything was heard", async () => {
  const W = await home(); W.G.answer = (t) => ({ words: /كمّلي/.test(t) ? "والأرنب نام." : "كان فيه أرنب صغير بيحب الجزر أوي وراح لصاحبته السلحفاة", ms: 900, sec: /كمّلي/.test(t) ? 1.5 : 8, slow: !/كمّلي/.test(t) }); const s = call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true });
  await W.until(() => W.S.live && W.S.live.speaking, 9000); await W.run(4200); W.S.live.ws.drop(1006, ""); await W.run(9000);
  const a = W.heardAloud.filter((x) => x.t0 > s.to); ok(!a.some((x) => x.cut), "nothing of what had come is cut"); const l = texts(W.G.voices[W.G.voices.length - 1]); ok(/كمّلي/.test(l[0] || "") && /السلحفاة/.test(l[0]), "the new line: go on from there: " + (l[0] || "").slice(-90)); same(W.aloud(s.to).ids.length, 2, "and the rest is heard");
  const V = await home(); V.G.answer = () => ({ words: "النهارده الجو حلو", ms: 900, sec: 3, slow: 1 }); const r = call(V, "فريدة الجو عامل ايه", 1500, -30, { sure: true }); await V.until(() => V.S.live && V.S.live.speaking, 9000); await V.run(250); V.S.live.ws.drop(1011, "Internal error"); await V.run(9000);
  same(V.G.turns.map((t) => t.text), ["فريدة الجو عامل ايه", "فريدة الجو عامل ايه"], "asked the same again"); const h = V.heardAloud.filter((x) => x.t0 > r.to), last = h[h.length - 1]; ok(last && last.t0 - r.to > 2000, "and the whole answer is heard");
  const Q = await home(); Q.G.answer = () => ({ words: "الساعة تلاتة وربع يا باشا", ms: 900, sec: 2.6 }); call(Q, "فريدة الساعة كام", 1300, -30, { sure: true }); await Q.until(() => Q.S.live && Q.S.live.speaking, 9000); await Q.run(1000); Q.S.live.ws.drop(1006, ""); await Q.run(6000);
  const B = await home(); B.G.answer = () => ({ words: "مع السلامة يا باشا نورتنا", ms: 900, sec: 2.6 }); call(B, "فريدة مع السلامة", 1300, -30, { sure: true }); await B.until(() => B.S.live && B.S.live.speaking, 9000); await B.run(1000); B.S.live.ws.drop(1006, ""); await B.run(3500); same([B.S.state, B.S.lastEnd], ["idle", "goodbye"], "after his goodbye the talk is over all the same");
  ok(!Q.heardAloud.some((x) => x.cut), "a whole answer that is here is heard whole"); same([Q.G.turns.length, texts(Q.G.voices[Q.G.voices.length - 1]).length, Q.S.state], [1, 0, "open"], "nothing is asked again, the talk goes on");
}, ["words"]);

it("somebody else says something far softer: his own next words, softer than his call, are heard at the first try", async () => {
  const W = await home({ face: 1 }); G0(W); call(W, "فريدة الساعة كام", 1600, -20, { sure: true }); await W.run(6500); W.say("العيل بيقول حاجة لوحده كده", 2000, -38); await W.run(3200);
  for (let i = 1; i <= 2; i++) { const s = W.say("سؤال " + i + " الجو عامل ايه", 1600, -31); await W.run(6500); ok(W.G.turns.some((t) => t.text.includes("سؤال " + i)) && W.aloud(s.to).first - s.to < 3500, i + ": answered in " + (W.aloud(s.to).first - s.to)); }
}, ["words"]);
it("a TV that never pauses: he talks over her and is heard all the same", async () => {
  for (const tv of [-34, -38]) {
    const W = await home({ face: 1 }); for (let t = 40, k = 0; t < 60000; k++) { const d = 2200 + ((k * 731) % 900); W.say("خبر" + k + " من القاهرة", d, tv + ((k * 37) % 3) - 1, { who: "tv", from: W.now + t, to: W.now + t + d }); t += d + 150; }
    await W.run(8000); W.G.answer = (x) => (/كام/.test(x) ? { words: "تسعة", ms: 700, sec: 1 } : { words: "حكاية طويلة", ms: 700, sec: 9 }); call(W, "فريدة احكيلي حكاية", 1600, -22, { sure: true }); await W.run(5600); ok(W.aloudNow(), "she tells it");
    W.say("لا استني الساعة كام دلوقتي", 1600, -22); await W.run(9000); ok(W.G.turns.some((x) => /الساعة كام/.test(x.text)), "TV at " + tv + ": he is heard over her");
  }
}, ["words"]);
it("silent, and a breath in his question: the written answer is to all of it", async () => {
  for (const [hint, pen] of [[900, 400], [1250, 700]]) {
    const W = world({ face: 1 }), wrote = []; W.G.hintMs = hint; W.G.penMs = pen; W.win.Shush = { silent: true, on() {}, off() {} }; W.G.write = (b) => { wrote.push(JSON.stringify(b.contents)); return { candidates: [{ content: { role: "model", parts: [{ text: "تمام" }] } }] }; }; await W.run(9000);
    W.N.again = { name: true, ms: 900 }; const s = call(W, "فريدة قوليلي", 1100, -30, { sure: true }); W.say("الساعة كام في لندن", 1400, -30, { from: s.to + 600, to: s.to + 2000 }); await W.run(14000); ok(wrote.length && /في لندن/.test(wrote[wrote.length - 1]), "all of it (" + hint + "): " + (wrote[wrote.length - 1] || "").slice(-60)); same(W.aloud().n, 0, "not a sound");
  }
}, ["words"]);
it("a cough or a chair right after his sentence, while its last word is being written: asked with the last word too", async () => {
  for (const [hint, pen, gap, nms, ms] of [[930, 800, 900, 400, 1500], [930, 800, 900, 1300, 1500], [1200, 550, 1100, 800, 900]]) {
    const W = await home({ echo: -46 }); W.G.hintMs = hint; W.G.penMs = pen; G0(W); call(W, "فريدة صباح الخير", 1200, -30, { sure: true }); await W.run(7000); const k = W.G.turns.length; W.say("طب والجو عامل ايه بكرة", ms, -30); await W.run(ms + gap); W.say("", nms, -34, { flat: 1 }); await W.run(9000);
    const l = W.G.turns.slice(k).map((t) => t.text); ok(/والجو عامل ايه بكرة/.test(l[l.length - 1] || ""), "all of it " + [hint, pen, gap, nms, ms] + ": " + JSON.stringify(l));
  }
}, ["words"]);
it("her pen's line breaks between his two halves: she is asked when both are written, never with the first alone", async () => {
  for (const off of [1950, 2080, 3640]) {
    const W = await home(); W.G.penMs = 600; W.G.hintMs = 930; G0(W); call(W, "فريدة صباح الخير", 1200, -30, { sure: true }); await W.run(6000); const k = W.G.turns.length; W.say("طب قوليلي", 1000, -30); const s = W.say("الساعة كام في لندن", 1400, -30, { from: W.now + 1460, to: W.now + 2860 });
    await W.run(off); W.G.pens.filter((x) => x.readyState === 1).forEach((x) => x.drop(1006, "")); await W.run(14000); const l = W.G.turns.slice(k).map((t) => t.text); same(l[l.length - 1], "طب قوليلي الساعة كام في لندن", "line down at " + off); ok(W.aloud(s.to).first - s.to < 4500, "in " + (W.aloud(s.to).first - s.to));
  }
}, ["words"]);
it("a question that starts like the one before it, on a slow line: its own last words are waited for", async () => {
  for (const [a, b, hint, pen] of [["الساعة كام في لندن دلوقتي", "الساعة كام في طوكيو دلوقتي", 1460, 830], ["ايه رأيك في الأحمر", "ايه رأيك في الأزرق ده", 1460, 750]]) {
    const W = await home(); W.G.hintMs = hint; W.G.penMs = pen; G0(W); call(W, "فريدة صباح الخير", 1200, -30, { sure: true }); await W.run(6000); W.say(a, 1900, -30); await W.run(8000); const k = W.G.turns.length; W.say(b, 1900, -30); await W.run(9000); const l = W.G.turns.slice(k).map((t) => t.text); same(l[l.length - 1], b, "whole");
  }
}, ["words"]);
it("nobody in front and her pen's line takes 4 s to be ready: his question waits, it isn't thrown away for «ردّي عليا»", async () => {
  for (const len of [900, 1700, 2500]) {
    const W = world({ face: 0 }), send = W.win.WebSocket.prototype.send; W.win.WebSocket.prototype.send = function (x) { if (/transcribe/.test(x) && x.includes('"setup"')) { this.setup = JSON.parse(x).setup; return W.later(() => send.call(this, x), 4300); } return send.call(this, x); };
    await W.run(9000); G0(W); call(W, "فريدة الساعة كام دلوقتي", len, -30, { sure: true }); await W.run(15000); ok(W.G.turns.some((g) => /الساعة كام/.test(g.text)), "his question is asked (" + len + "): " + JSON.stringify(W.G.turns.map((t) => t.text)));
  }
}, ["words"]);
it("he calls loudly with a TV on and goes on in his usual voice, 10 dB softer: every sentence is answered", async () => {
  for (const [tv, him, face] of [[-40, -22, 1], [-46, -26, 0]]) {
    const W = await home({ face }); for (let t = 40, k = 0; t < 90000; k++) { const d = 1800 + ((k * 731) % 1300); W.say("خبر" + k + " من القاهرة", d, tv + ((k * 37) % 3) - 1, { who: "tv", from: W.now + t, to: W.now + t + d }); t += d + 500; }
    await W.run(8000); G0(W); call(W, "فريدة الساعة كام", 1600, him, { sure: true }); await W.run(8600); for (let i = 1; i <= 3; i++) { W.say("سؤال" + i + " الجو عامل ايه", 1600, him - 10); await W.run(8600); }
    const l = W.G.turns.map((t) => t.text); same([1, 2, 3].filter((i) => l.some((t) => t.includes("سؤال" + i))), [1, 2, 3], "TV " + tv + ", he " + him);
  }
}, ["words"]);
it("a written talk isn't fed by the room for ever, and it is told like any other (Dec 23: 273 written answers in one morning, films put on her screen, not a line in the talks' list)", async () => {
  for (const quiet of [1, 0]) {
    const W = await home(); if (quiet) W.win.Shush = { silent: true, on() {}, off() {} }; const asks = () => (W.asks || []).length;
    W.G.write = () => ({ candidates: [{ content: { role: "model", parts: [{ text: "تمام، عايزين حاجة تانية؟" }] } }] }); await W.run(4000);
    if (!quiet) W.S.netDown = false, W.S.offUntil = 0;
    const w = W.T.writeTalk("فريدة الساعة كام", true); await W.run(3000); await w; same(asks(), 1, "asked by her name");
    W.N.hear = () => ({ text: "نشرة الأخبار من القاهرة", name: false }); if (!quiet) W.T.why = () => "quota";
    for (let i = 0; i < 12; i++) { W.say("نشرة الأخبار من القاهرة", 1500, -31); await W.run(4600); }
    if (process.env.SHOW) console.log(quiet, asks()); ok(asks() > 1 && asks() <= (quiet ? 3 : 4), (quiet ? "silent" : "no voice") + ": the TV went on for a minute, asked " + asks());
    await W.run(60000); same(W.mind.length, 1, "told once"); const m = W.mind[0]; ok(/^0 open-written/.test(m.log[0]) && m.log.some((x) => /named-3$/.test(x)) && m.log.some((x) => /wrote-\d+$/.test(x)), JSON.stringify(m.log));
    same(m.lines.length > 0, !quiet, "silent: when, never a word");
  }
}, ["words"]);
// ---- what she says by herself (build 78, Dec 23 «الاولاد بيعدوا من قدام التابلت و مع ذلك فريده مش بتنادي عليهم»): a hello, her call to a child who
//      passes, the house's news. Each is an ask like his words are: never lost to an empty turn, a noise, a dead line
const HI = "(هنا لسه ظهرت قدامك. رحّبي بيها.)", HI2 = "(هنا مستنية ترحيبك.)", mineOf = (W, i) => texts(W.G.voices[i || 0]).map((t) => t.split("\n\n").slice(-1)[0]);
const greets = (l) => { let k = 0; return () => l[Math.min(k++, l.length - 1)]; }, YES = { words: "أهلا يا هنا نورتي", ms: 900, sec: 1 };
it("her hello comes back empty (2 of 6 measured): asked for again in other words", async () => {
  const W = await home(); W.G.kick = greets([{ silent: 1 }, YES]); const t = W.now; W.T.hello({ text: HI, again: [HI2] }); await W.run(4000);
  same(mineOf(W), [HI, HI2], "two wordings"); ok(W.aloud(t).n > 0 && W.aloud(t).first - t < 2600, "heard: " + (W.aloud(t).first - t)); same([W.S.blankN, W.S.quiets, W.S.noAns], [1, 0, 0], "counted as what it is");
  await W.run(9000); same([W.S.state, W.S.lastEnd], ["idle", "no reply"], "nobody answered it: closed");
}, ["words"]);
it("a noise from the first moment (Dec 23, 16:06): her hello is heard as soon as it is there, and nobody's words are looked for in it", async () => {
  const W = await home(); W.G.kick = () => YES; const t = W.now; W.T.hello({ text: HI, again: [HI2] }); await W.run(80); W.say("", 5000, -36); await W.run(3000);
  ok(W.aloud(t).n > 0 && W.aloud(t).first - t < 1900, "heard over it: " + (W.aloud(t).first - t)); same(mineOf(W), [HI], "asked once"); ok(W.S.tl.some((x) => / hum/.test(x)), "the noise is set aside: " + W.S.tl.join(" "));
}, ["words"]);
it("a noise over it, and the hello comes back empty: the noise wipes nothing out", async () => {
  const W = await home(); W.G.kick = greets([{ silent: 1 }, YES]); const t = W.now; W.T.hello({ text: HI, again: [HI2] }); await W.run(80); W.say("", 3200, -34); await W.run(4500);
  same(mineOf(W), [HI, HI2], "asked again while it goes on"); ok(W.aloud(t).n > 0 && W.aloud(t).first - t < 3400, "heard: " + (W.aloud(t).first - t));
}, ["words"]);
it("not a word from Google for her hello: said on a new line", async () => {
  const W = await home(); W.G.kick = greets([null, YES]); const t = W.now; W.T.hello({ text: HI, again: [HI2] }); await W.run(9500);
  ok(W.aloud(t).n > 0 && W.aloud(t).first - t < 8500, "heard after all: " + (W.aloud(t).first - t)); same(W.asks || [], [], "never an answer in writing to her own text");
}, ["words"]);
it("he speaks to her while her hello is on its way: one answer to both", async () => {
  const W = await home(); W.G.kick = () => Object.assign({}, YES, { ms: 2600 }); W.G.answer = () => ({ words: "أهلا يا هنا، الساعة تلاتة", ms: 800, sec: 1.4 }); const t = W.now; W.T.hello({ text: HI, again: [HI2] }); await W.run(500);
  const s = W.say("فريدة الساعة كام دلوقتي", 1500, -28); await W.run(5000); const l = texts(W.G.voices[0]).slice(-1)[0];
  ok(l.includes(HI) && /الساعة كام دلوقتي$/.test(l), "his words go with it: " + l); ok(W.aloud(t).n > 0 && W.aloud(t).first - s.to < 2600, "answered: " + (W.aloud(t).first - s.to)); ok(W.S.real, "a real talk now");
}, ["words"]);
it("a TV talks while her hello is on its way: she is heard first, and its words aren't answered", async () => {
  const W = await home(); W.G.kick = () => Object.assign({}, YES, { ms: 1700 }); const t = W.now; W.S.talkAt.push(t - 60000, t - 30000); W.T.hello({ text: HI, again: [HI2] }); await W.run(60); W.say("نشرة الأخبار من القاهرة وفيها أهم الأنباء وبعدها حالة الجو غدا", 9000, -34); await W.run(4000);
  ok(W.aloud(t).n > 0 && W.aloud(t).first - t < 2800, "heard: " + (W.aloud(t).first - t)); ok(!texts(W.G.voices[0]).some((x) => /الأخبار/.test(x) && x.includes(HI)), "its words don't go with her hello");
}, ["words"]);
it("a word in the noise after she was heard is a new ask of his, never lost", async () => {
  const W = await home(); W.G.kick = () => YES; W.G.answer = () => ({ words: "الحمد لله، وإنتي؟", ms: 700, sec: 1 }); const t = W.now; W.T.hello({ text: HI, again: [HI2] }); await W.run(80); W.say("", 2600, -36); ok(await W.until(() => W.aloud(t).n > 0, 4000), "greeted over the noise");
  await W.run(1500); W.say("إزيك يا فريدة عاملة إيه", 1600, -28); await W.run(5000); ok(W.G.turns.some((x) => /عاملة إيه$/.test(x.text)), "asked with it: " + W.G.turns.map((x) => x.text).join(" | ")); ok(W.S.answers >= 2, "answered: " + W.S.answers);
}, ["words"]);
it("she calls a child who runs past: no noise of theirs holds it, she waits longer for the answer, and what the child says is answered", async () => {
  const W = await home(); W.G.kick = () => ({ words: "يا هنا! يا هنا! تيجي نلعب؟", ms: 1100, sec: 1.6 }); W.G.answer = () => ({ words: "يلا بينا", ms: 700, sec: 1 }); const t = W.now; W.T.hello({ text: HI, again: [HI2], call: true }, { wait: 15000 }); await W.run(60); W.say("هيه هيه يا يا", 2500, -30); await W.run(2600);
  ok(W.aloud(t).n > 0 && W.aloud(t).first - t < 1700, "called while they shout: " + (W.aloud(t).first - t)); same(mineOf(W), [HI], "nothing of the shouting goes with it");
  await W.run(9000); same(W.S.state, "open", "still waiting 9 s later"); W.say("أيوه عايزة ألعب", 1200, -30); await W.run(4000); ok(W.G.turns.some((x) => /عايزة ألعب$/.test(x.text)), "her words are asked"); ok(W.S.real && W.S.state === "open", "a real talk");
}, ["words"]);
it("a child who doesn't answer: closed after its wait, as nobody's reply", async () => {
  const W = await home(); W.G.kick = () => ({ words: "يا هنا! يا هنا! تيجي نلعب؟", ms: 1100, sec: 1.6 }); const ends = []; W.win.FaridaPlug = { on() {}, emit: (n, x) => { if (n === "close") ends.push(x); }, laterHint: () => null, contextLine: () => "" }; W.T.hello({ text: HI, again: [HI2], call: true }, { wait: 15000 });
  await W.run(14000); same(W.S.state, "open", "she waits"); await W.run(6000); same([W.S.state, W.S.lastEnd], ["idle", "no reply"], "then it closes"); same(ends.map((x) => [x.why, x.real, x.heard]), [["no reply", false, true]], "and the parts are told: she was heard, nobody answered");
}, ["words"]);
it("the house's news comes back empty: told again, once; with a noise over it too", async () => {
  const W = await home(); call(W, "فريدة الساعة كام", 1400); await W.run(6000); W.G.kick = () => ({ silent: 1 }); W.G.answer = (q) => (/مستنيك تردي/.test(q) ? { words: "الأكل جاهز", ms: 600, sec: 1 } : { words: "أهو", ms: 700, sec: 1 }); const t = W.now; W.T.tell("(البيت بيقول: الأكل جاهز)", "house"); await W.run(150); W.say("", 1200, -36); await W.run(5000);
  ok(W.aloud(t).n > 0, "heard: " + W.S.tl.slice(-14).join(" "));
}, ["words"]);
it("a noise over what he asked, and the answer came back empty under it: asked again, not forgotten", async () => {
  const W = await home(); let k = 0; W.G.answer = (q) => (k++ ? { words: "تلاتة", ms: 600, sec: 1 } : { silent: 1 }); const s = call(W, "فريدة الساعة كام دلوقتي", 1600); await W.run(s.to - W.now + 950); W.say("", 2600, -34); await W.run(6000);
  ok(k >= 2, "asked again"); ok(W.aloud(s.to).n > 0, "answered: " + W.S.tl.join(" "));
}, ["words"]);
it("what she was told to say isn't his wish: no camera goes on for a word of hers", async () => {
  const W = await home(); call(W, "فريدة الساعة كام", 1400); await W.run(6000); W.G.kick = () => ({ words: "حد عند الباب", ms: 500, sec: 1, tools: [{ name: "tv", args: { do: "cameras_on" } }] }); W.T.tell("(الكاميرات شافت حد عند الباب)", "cam"); await W.run(5000);
  same(W.N.posts.filter((x) => /devices|cmd/.test(x.u) && /camera|كامير/.test(JSON.stringify(x.body))).length, 0, "nothing sent"); ok(W.S.unasked >= 1, "left: nobody asked for it");
}, ["words"]);
it("his touch is an ask too: «أيوه؟» comes though it came back empty, and his words after it are his", async () => {
  const W = await home(); let k = 0; W.G.answer = (q) => (/يا فريدة/.test(q) && !k++ ? { silent: 1 } : { words: "أيوه؟", ms: 500, sec: .7 }); W.G.kick = () => ({ words: "أيوه؟", ms: 500, sec: .7 }); const t = W.now; W.T.tapped ? W.T.tapped() : W.T.open(null, "(لمسك وبصلك. قول «أيوه؟» أو كلمة ترحيب قصيرة بس واستنى)", "tap"); await W.run(3500);
  ok(W.aloud(t).n > 0, "heard: " + W.S.tl.join(" ")); W.say("احكيلي عن يومك", 1300, -30); await W.run(3500); ok(W.G.turns.some((x) => x.text === "احكيلي عن يومك"), "his words alone: " + W.G.turns.map((x) => x.text).join(" | "));
}, ["words"]);

// ---- her moves (build 78, moves-say.js): the words start them on the tablet, Google only hears what she is doing
const MOVES_JS = require("fs").readFileSync(require("path").join(__dirname, "..", "app", "src", "main", "assets", "moves-say.js"), "utf8");
function moves(W) {
  require("vm").runInContext(MOVES_JS, W.win, { filename: "moves-say.js" }); const names = Object.keys(W.win.FaridaMovesSay.SAID); W.plays = [];
  W.win.FaridaMoves = { names, list: Object.fromEntries(names.map((x) => [x, {}])) }; W.win.Fx = { get playing() { return W.plays.filter((x) => !x[3] && W.now - x[2] < 4400).slice(-1).map((x) => ({ name: x[0], def: { move: true } })); }, stop() { W.plays.forEach((x) => { x[3] = 1; }); W.stopped = W.now; }, play: (m, o) => { W.plays.push([m, o.why, W.now]); return true; } }; W.win.FaridaUI = { mode: "face", show() {} }; W.win.Face.stub = false; return W;
}
it("«هاتي بوسة»: her lips at once, one move for the words said twice (early, whole), and Google is told what she is doing", async () => {
  const W = moves(await home()); call(W, "فريدة الساعة كام", 1400); await W.run(6000); const s = W.say("هاتي بوسة", 900, -28); await W.run(4500); const l = W.G.turns.slice(-1)[0].all || W.G.turns.slice(-1)[0].text;
  same(W.plays.map((x) => x.slice(0, 2)), [["kiss", "asked"]], "one move"); ok(W.plays[0][2] - s.to < 1500, "soon: " + (W.plays[0][2] - s.to)); ok(l === "قولي بصوتك الجملة دي زي ما هي يا فريدة: «مواااه! دي أحلى بوسة عندي!»", "and what Google is asked: her line alone (with his words beside it, it drew and started games): " + l);
  W.say("كمان واحدة", 900, -28); await W.run(4500); W.say("بوسة تانية", 900, -28); await W.run(4500); same(new Set(W.plays.map((x) => x[0])).size, 3, "three kisses, three different ones: " + W.plays.map((x) => x[0])); same(W.S.movesN, 3, "counted");
}, ["words"]);
// ---- page 50 (feel.js, he said Dec 31 «مشاعر اكتر في صوتها ووشها»)
it("her feelings: «ههههه» in her answer shows as it is heard, his «إنتي غبية» makes her red, a plain answer nothing", async () => {
  for (const [q, a, want] of [["قوليلي نكتة", "واحد بلدياتنا راح السينما، ههههههه، دي بتضحكني كل مرة", ["f_laugh"]], ["الساعة كام", "الساعة خمسة ونص يا باشا", []], ["إنتي غبية", "كده برضه؟ طيب", ["f_angry"]]]) {
    const W = moves(await home()), list = W.win.FaridaMoves; list.k = { ctx: {}, C: {}, seg() {}, ease() {}, inOut() {} }; list.add = (n) => { list.names.push(n); list.list[n] = {}; }; require("vm").runInContext(require("fs").readFileSync(require("path").join(__dirname, "..", "app", "src", "main", "assets", "feel.js"), "utf8"), W.win, { filename: "feel.js" }); W.win.FaridaFeel.clock = () => W.now;
    W.G.answer = (x) => (x.includes(q) || /زي ما هي/.test(x) ? { words: a, ms: 900, sec: 3 } : { words: "أهلا يا باشا", ms: 600, sec: 1 }); call(W, "فريدة ازيك", 1400); await W.run(6000); const t = W.now; W.say(q, 1000, -28); await W.run(9000);
    same(kinds2(W), want, "«" + q + "» / «" + a + "»: " + W.S.tl.slice(-12).join(" ")); if (want[0] === "f_laugh") ok(W.plays[0][2] >= W.aloud(t).first - 300 && W.plays[0][2] - W.aloud(t).first < 3000, "with her voice: " + (W.plays[0][2] - W.aloud(t).first));
  }
}, ["words"]);
const kinds2 = (W) => W.plays.map((x) => x[0]).filter((n) => n.startsWith("f_"));
// ---- build 81: his talk with her of Dec 23, 21:08 (his words as Google wrote them down): she said «عملت لك وشوش» twice and nothing on her screen moved
const kinds = (W, n) => W.plays.slice(n || 0).map((x) => x[0]);
it("«عامل ايه حركات بوشك كده» (= «اعملي»): three big moves one after another, each to its end; «هي هي، نفس العينين»: three others, and she says he is right", async () => {
  const W = moves(await home()); call(W, "فريدة ازيك", 1400); await W.run(6000); const s = W.say("عامل ايه حركات بوشك كده", 1600, -28); await W.run(5000);
  ok(W.plays.length && W.plays[0][2] - s.to < 1500, "soon: " + JSON.stringify(W.plays[0]) + " he ended " + s.to); const l = W.G.turns.slice(-1)[0].all || W.G.turns.slice(-1)[0].text; ok(l === "قولي بصوتك الجملة دي زي ما هي يا فريدة: «يلا بصوا على وشي، كل شوية حركة جديدة!»", "her line alone: " + l);
  await W.run(24000); same([W.plays.length, new Set(kinds(W)).size, W.S.shows, W.S.movesN, !!W.S.show], [3, 3, 1, 1, false], "three different ones (Dec 23 at 22:20: «متعرضهمش كلهم مره واحده ممكن ٣ اشكال»), then it is over: " + kinds(W)); const d = W.plays.slice(1).map((x, i) => x[2] - W.plays[i][2]); ok(d.every((x) => x >= 4400 && x < 5400), "one after another, none cut: " + d);
  W.say("ولا هي هي ما فيش أي حاجة نفس العينين انا باقول لك اعملي وشوش على الشاشة", 4200, -28); await W.run(7000); const m = W.G.turns.slice(-1)[0].all || W.G.turns.slice(-1)[0].text; ok(/معاكم حق، ماكانتش باينة!/.test(m), "she says he is right: " + m);
  await W.run(22000); same([W.plays.length, new Set(kinds(W)).size], [6, 6], "three others: " + kinds(W, 3));
}, ["words"]);
it("the show makes room: «كفاية» stops it at once, another question after the move that plays, «حلوة أوي» leaves it", async () => {
  for (const [t, n, off] of [["كفاية بقى", 2, true], ["قوليلي الساعة كام دلوقتي", 2, false], ["حلوة أوي", 3, false]]) {
    const W = moves(await home()); call(W, "فريدة ازيك", 1400); await W.run(6000); W.say("اعملي حركات بوشك", 1100, -28); await W.run(6600); same(W.plays.length, 2, "the second plays"); const at = W.now; W.say(t, 1000, -28); await W.run(22000);
    same([W.plays.length, !!W.stopped], [n, off], "«" + t + "»: " + JSON.stringify(W.plays.map((x) => [x[0], x[2] - at])));
  }
}, ["words"]);
it("she says her face does it and nothing on it moves (his words came wrong): it does, with her voice; an offer, or a look he just got: nothing more", async () => {
  for (const [q, a, n] of [["وريني الجديد", "حاضر يا باشا، أعملك وشوش حلوة على الشاشة دلوقتي.", 3], ["وريني الجديد", "تحب أعملك وشوش حلوة؟", 0], ["وريني الجديد", "عملت لك تايمر عشر دقايق.", 0], ["اعملي وش زعلان", "أنا زعلانة خالص، بصوا على وشي كده.", 0]]) {
    const W = moves(await home()); W.win.Face.moods = () => []; W.G.answer = (x) => (/الجديد|زعلان|زي ما هي/.test(x) ? { words: a, ms: 900, sec: 2.4 } : { words: "أهلا يا باشا", ms: 600, sec: 1 }); call(W, "فريدة ازيك", 1400); await W.run(6000); const t = W.now; W.say(q, 1000, -28); await W.run(24000);
    same(W.plays.length, n, "«" + a + "»: " + kinds(W)); if (n) { ok(Math.abs(W.plays[0][2] - W.aloud(t).first) < 1300, "with her voice: " + (W.plays[0][2] - W.aloud(t).first)); same(W.S.showSaid, 1, "counted"); }
  }
}, ["words"]);
it("his words come late, after his turn's end, and the final ones never: she is asked when they have stood for half a second, not after 2.6 s of waiting", async () => {
  const W = await home(); call(W, "فريدة ازيك", 1400); await W.run(6000); W.G.hintMs = 1900; W.G.pen = () => null; const n = W.G.turns.length, s = W.say("ازيك يا فريدة", 900, -28); await W.run(6000);
  const t = W.G.turns[n]; ok(t && /ازيك يا فريدة/.test(t.text), "asked: " + (t && t.text)); ok(W.S.stood === 1 && t.at - s.to < 2600 + 700 - 500, "without waiting for the final ones: " + (t && t.at - s.to) + " ms after he ended, stood " + W.S.stood); same(W.G.turns.length, n + 1, "once");
}, ["words"]);
it("a move and more in one breath: his words go too; a move alone: a game Google starts by itself does nothing, and she is told her line", async () => {
  const W = moves(await home()); call(W, "فريدة الساعة كام", 1400); await W.run(6000); W.say("هاتي بوسة وبعدين احكيلي حدوتة قصيرة", 2200, -28); await W.run(6500); const l = W.G.turns.slice(-1)[0].all || W.G.turns.slice(-1)[0].text;
  ok(/وشك بيعملها دلوقتي لوحده/.test(l) && /احكيلي حدوتة قصيرة$/.test(l), "both: " + l); await W.run(4000);
  let back = ""; W.G.answer = () => ({ ms: 500, tools: [{ name: "play", args: { game: "rps", action: "start" } }], sec: 0 }); W.G.toolBack = (fr) => { back = JSON.stringify(fr); return { words: "هوبا! كف جامد أوي!", ms: 500, sec: 1.5 }; };
  W.say("هاتي كفك", 900, -28); await W.run(6000); same([W.S.unasked, W.plays.slice(-1)[0][0]], [1, "highfive"], "the game isn't started, the high five is"); ok(/هوبا! كف جامد أوي/.test(back), "she is told her line: " + back);
}, ["words"]);
it("«أنا كلت بيتزا»: its picture with her answer, nothing more for Google; not on bad news, not again a minute later", async () => {
  const W = moves(await home()); call(W, "فريدة الساعة كام", 1400); await W.run(6000); W.say("أنا كلت بيتزا النهارده", 1300, -28); await W.run(5000); same(W.plays.map((x) => x.slice(0, 2)), [["pizza", "topic"]], "the pizza"); same(W.G.turns.slice(-1)[0].text, "أنا كلت بيتزا النهارده", "his words alone go");
  await W.run(14000); W.say("البيتزا كانت حلوة أوي", 1300, -28); await W.run(5000); W.say("القطة بتاعتنا ماتت", 1300, -28); await W.run(5000); same(W.plays.length, 1, "nothing more: " + JSON.stringify(W.plays)); same(W.S.topics, 1, "counted");
}, ["words"]);
it("a story of hers: the lion shows when its word is heard, not when it is written", async () => {
  const W = moves(await home()); W.G.answer = (q) => (/حدوتة/.test(q) ? { words: "كان يا ما كان في سالف العصر والأوان كان فيه ولد شجاع ماشي في الغابة لوحده وفجأة طلع له أسد كبير أوي وقاله إنت رايح فين", ms: 700, sec: 9 } : { words: "تمام", ms: 500, sec: 1 });
  call(W, "فريدة احكيلي حدوتة", 1500); const t = W.now; await W.run(16000); same(W.plays.map((x) => x.slice(0, 2)), [["lion", "tale"]], "the lion: " + JSON.stringify(W.plays)); ok(W.plays[0] && W.plays[0][2] - W.aloud(t).first > -400, "while she tells it: " + (W.plays[0] && W.plays[0][2] - W.aloud(t).first));
}, ["words"]);
it("build 82: a chat with a child: three of her shapes come by themselves, one with an answer, all different; none when she is hurt; «اعملي حركات» still gives three more", async () => {
  const W = moves(await home()); W.win.FaridaPals = { friend: () => (W.kid === false ? null : { name: "هنا", g: 1 }), line: () => "", unfinished: () => "", near: () => true, calm: (t) => /وقعت/.test(t) }; W.G.answer = () => ({ words: "بجد يا هنا؟ وبعدين حصل إيه؟", ms: 700, sec: 2 });
  call(W, "فريدة ازيك", 1400); await W.run(9000); same(W.plays.length, 1, "one with her answer: " + kinds(W)); ok(W.plays[0][1] === "kid", "by herself");
  W.say("وقعت على رجلي", 1100, -28); await W.run(9000); same(W.plays.length, 1, "she is hurt: nothing funny");
  for (const t of ["كنت بلعب مع صاحبتي", "وبعدين رجعنا البيت", "وكلنا ونمنا شوية", "والصبح رحنا النادي"]) { W.say(t, 1300, -28); await W.run(9000); } same([W.plays.length, new Set(kinds(W)).size, W.S.kidShapes], [3, 3, 3], "three in the talk, three different ones: " + kinds(W));
  W.say("اعملي حركات بوشك", 1100, -28); await W.run(17000); same([W.plays.length, new Set(kinds(W)).size], [6, 6], "asked for: three more, others: " + kinds(W));
}, ["words"]);
it("build 82: a grown-up's talk stays plain: no shape by itself", async () => {
  const W = moves(await home()); W.win.FaridaPals = { friend: () => null, line: () => "", unfinished: () => "", near: () => false, calm: () => false }; call(W, "فريدة ازيك", 1400); await W.run(8000); W.say("عامل ايه النهارده", 1200, -28); await W.run(8000); same(W.plays.length, 0, "none: " + kinds(W));
}, ["words"]);
it("her call stops at the child's name («زياد زياد،» 4 times in 24): the rest of it is asked for once, a whole one never", async () => {
  for (const [first, more] of [["هنا هنا،", 1], ["يا هنا! تيجي نلعب؟", 0]]) {
    const W = await home(); W.win.FaridaPals = { friend: () => null, line: () => "", unfinished: (x) => (/؟/.test(x) ? "" : "(هنا وقفت وبصتلك: اسأليها.)") }; W.G.kick = (q) => (/اسأليها/.test(q) ? { words: "تيجي نلعب؟", ms: 600, sec: 1 } : { words: first, ms: 900, sec: 1 });
    W.T.hello({ text: HI, again: [HI2], call: true }, { wait: 15000, pal: { ids: ["ma"], th: "rps" } }); await W.run(7000); same(mineOf(W).length, 1 + more, first + ": " + mineOf(W).join(" | ")); same(W.S.state, "open", "still waiting for the child"); same(W.S.calls || 0, more, "counted");
  }
}, ["words"]);
it("her ear (Dec 23 «لما فريده تسمع اسمها تعمل علامه ودن»): told the moment her name is heard, silent too; a talk nobody called her in doesn't", async () => {
  for (const quiet of [false, true]) {
    const W = await home(), ear = []; W.win.EarSign = { look: (c) => { if (c) ear.push(W.now); } }; if (quiet) W.win.Shush = { silent: true, since: 1 }; const c = call(W, "فريدة الساعة كام", 1400); await W.run(6000);
    ok(ear.length >= 1 && ear[0] - c.from < 2600, (quiet ? "silent" : "aloud") + ": " + JSON.stringify(ear.map((x) => x - c.from)));
  }
}, ["words"]);
it("Fable's review: a TV that talks after her call to a child who is gone is no answer to it; the child who is there is answered", async () => {
  for (const [here, want] of [[false, 0], [true, 1]]) {
    const W = await home(); W.win.FaridaPals = { friend: () => null, line: () => "", unfinished: () => "", near: () => here }; W.G.kick = () => ({ words: "يا هنا! تيجي نلعب؟", ms: 900, sec: 1 });
    W.T.hello({ text: HI, again: [HI2], call: true }, { wait: 15000, pal: { ids: ["ma"], th: "rps" } }); await W.run(6000); const n0 = W.G.turns.length;
    for (const x of ["وقد أعلنت الوزارة عن خطة جديدة للطرق السريعة", "وسوف يبدأ العمل بها من أول الشهر القادم", "وقال المتحدث الرسمي إن الخطة تشمل عدة محافظات"]) { W.say(x, 2600, -34); await W.run(5200); }
    const got = W.G.turns.slice(n0).length; ok(want ? got >= 1 : got === 0, (here ? "the child is there" : "nobody there") + ": asked " + got + " times: " + W.G.turns.slice(n0).map((x) => x.text).join(" | ")); if (!here) same(W.S.state, "idle", "and the talk closes by itself: " + W.S.tl.slice(-8).join(" "));
  }
}, ["words"]);
it("build 113: the child she called is out of the camera and her voice is surely known: she is answered; by a voice that isn't hers, not", async () => {
  for (const [known, want] of [["ma", 1], ["", 0], ["so", 0]]) {
    const W = await home(); W.win.FaridaPals = { friend: () => null, line: () => "", unfinished: () => "", near: () => false }; W.G.kick = () => ({ words: "يا هنا! تيجي نلعب؟", ms: 900, sec: 1 }); const V = W.win.FaridaVoices; if (V) V.near = (ids) => ids.includes(known); else W.win.FaridaVoices = { near: (ids) => ids.includes(known), turn() {}, begin() {}, off: () => true };
    W.T.hello({ text: HI, again: [HI2], call: true }, { wait: 15000, pal: { ids: ["ma"], th: "rps" } }); await W.run(6000); const n0 = W.G.turns.length; W.say("هي هي البطاطس والبطاطا قرايب", 1900, -30); await W.run(6000);
    same(Math.min(1, W.G.turns.length - n0), want, known + ": " + W.S.tl.slice(-8).join(" "));
  }
}, ["words"]);
it("Fable's review: a move that can't play now (a drawing is open) is neither shown nor told of: his words go alone", async () => {
  const W = moves(await home()); call(W, "فريدة الساعة كام", 1400); await W.run(6000); W.win.Draw = { busy: true }; W.say("اعملي أرنب", 900, -28); await W.run(4500); const l = W.G.turns.slice(-1)[0].all || W.G.turns.slice(-1)[0].text;
  same(W.plays.length, 0, "nothing shown over the drawing"); ok(/اعملي أرنب$/.test(l) && !/وشك بيعملها/.test(l) && !/زي ما هي/.test(l), "his words alone: " + l);
}, ["words"]);

// ---- build 83: her games (games.js) in a real talk: he said Dec 23 «و دايما غيري الالعاب … و هيا تقولها بالصوت»
const BOOK_JS = require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets/kept/book.js"), "utf8"), KEPT_JS = require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets/kept.js"), "utf8");
const GAME_JS = ["riddles-w.js", "riddles.js", "game-scenes.js", "game-pics.js", "games.js"].map((f) => [f, require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets", f), "utf8")]);
/** her house with the games in it and a child (made up) in front of her; W.views = what her eyes showed */
async function play(o) {
  const W = await home(Object.assign({ before: (win, W) => {
    const vm = require("vm"); vm.createContext(win); W.views = []; W.child = { name: "هنا", g: 1 }; win.FaridaMoves = { k: {}, list: {} }; win.FaridaPals = { friend: () => W.child, line: () => "", unfinished: () => "", near: () => true, calm: () => false, agreed: () => W.yes || "" };
    win.FaridaGameView = { show: (v) => W.views.push(v), cellAt: () => 0 }; for (const [f, s] of GAME_JS) vm.runInContext(s, win, { filename: f }); win.FaridaGames.seed(5);
    if (!(o && o.kept)) return;   // build 97: her kept sentences, as long as the real ones, and a camera that saw what W.places says
    const net = win.fetch, book = win.FaridaKeptBook = {}, of = {}; vm.runInContext(BOOK_JS, win, { filename: "book.js" }); for (const k of Object.keys(win.FaridaKeptBook)) for (const x of win.FaridaKeptBook[k]) of[x.file] = x.dur; void book;
    win.fetch = (u, q) => (/^kept\//.test(String(u)) ? Promise.resolve({ ok: true, status: 200, arrayBuffer: async () => ({ f: String(u) }) }) : net(u, q)); win.OfflineAudioContext = class { async decodeAudioData(b) { const d = of[b.f]; if (!d) throw new Error("no sound " + b.f); return { duration: d, getChannelData: () => new Float32Array(Math.round(24000 * d)).fill(.1) }; } };
    vm.runInContext(KEPT_JS, win, { filename: "kept.js" }); W.places = [{ k: "curtain", side: "", x: .7, y: 0, sure: .8, who: "w0" }, { k: "sofa", side: "", x: -.4, y: .2, sure: .3, who: "w0" }]; W.seek = []; win.FaridaSeek = { watch: () => W.seek.push("watch"), look: () => { W.seek.push("look"); return { l: W.places, cam: true, map: true }; }, done: () => W.seek.push("done") };
    win.FaridaSeekView = { show: (v) => { W.scene = v; } };
  } }, o)); W.F = W.win.FaridaGames; W.shut = []; W.win.Face.holdShut = () => W.shut.push(W.now); W.G.answer = (q) => ({ words: (/«([^]*)»$/.exec(q) || [0, "طيب"])[1], ms: 700, sec: 3 }); W.eyes = () => { const v = W.views[W.views.length - 1]; return v && v.eyes; };
  W.asked = (n) => { const x = W.G.turns.slice(n == null ? -1 : n)[0]; return x ? x.all || x.text : ""; }; return W;
}
const EXACT = /^قولي بصوتك الجملة دي زي ما هي يا فريدة: «([^»]+)»$/;
it("build 83 «نلعب لعبة»: two pictures in her eyes with her first word, her line word for word; what the child finds gets its ring before her voice; a game Google starts by itself does nothing", async () => {
  const W = await play(); call(W, "فريدة يلا نلعب لعبة", 1500); await W.run(7000); const l = EXACT.exec(W.asked()); ok(l && /صور/.test(l[1]), "asked: " + W.asked()); same([W.F.on, W.eyes() && W.eyes().length], ["spot", 2], "the differences"); ok(W.S.tl.join(" ").includes("open") && !W.S.unasked, "no tool needed");
  const st = W.F.state, sc = W.win.FaridaScenes.list.find((x) => x.id === st.q.sc), p = sc.parts[st.q.d[0].i], word = p.words.split("|")[0]; const n = W.G.turns.length, t0 = W.now, s = W.say(word, 900, -28); await W.run(6500);
  const r = EXACT.exec(W.asked()); ok(r && r[1].includes(p.tell[st.q.d[0].v]), "«" + word + "»: " + W.asked()); same(W.eyes()[0].rings.length, 1, "its ring"); ok(W.G.turns.length - n <= 2 && W.aloud(t0).n > 0, "asked once (or early and whole): " + (W.G.turns.length - n)); same(W.F.S.right, 1, "counted once"); void s;
  let back = ""; W.G.answer = () => ({ ms: 500, tools: [{ name: "play", args: { game: "tictactoe", action: "start" } }], sec: 0 }); W.G.toolBack = (fr) => { back = JSON.stringify(fr); return { words: "برافو", ms: 500, sec: 1 }; };
  const q = sc.parts[W.F.state.q.d.find((d) => !W.F.state.q.got.includes(d.i)).i]; W.say(q.words.split("|")[0], 900, -28); await W.run(6500); same([W.S.unasked, W.F.on, W.F.state.q.got.length], [1, "spot", 2], "X-O isn't started, the game goes on"); ok(back.includes("قولي بصوتك دلوقتي على طول"), "she is told her line: " + back.slice(0, 160));
}, ["words"]);
it("build 83: nobody answers: a hint of hers, once more, then the game is over and the talk closes by itself", async () => {
  const W = await play(); call(W, "فريدة يلا نلعب لعبة", 1500); await W.run(7000); const n = W.G.turns.length; await W.run(13000); same(W.G.turns.length, n + 1, "a hint: " + W.asked()); ok(EXACT.test(W.asked()), "word for word: " + W.asked()); await W.run(120000); same([W.F.busy, W.S.state], [false, "idle"], "over: " + W.S.tl.slice(-6).join(" ")); ok(W.G.turns.length - n <= 5, "a few words only: " + (W.G.turns.length - n)); same(W.views[W.views.length - 1], null, "her own eyes again");
}, ["words"]);
it("build 83 «استغماية»: she counts aloud with her eyes shut, then guesses; «لأ» = another place; goodbye ends it", async () => {
  const W = await play(); call(W, "فريدة يلا نلعب استغماية", 1700); await W.run(7000); same(W.F.on, "hide", "hide"); ok(/استخب/.test(W.asked()), W.asked()); await W.until(() => /«واحد… اتنين.*عشرة!»$/.test(W.asked()), 6000); ok(/«واحد… اتنين.*عشرة!»$/.test(W.asked()), "counts: " + W.asked()); await W.run(1500); const k = W.shut.length; ok(k > 3, "her eyes are shut: " + k); await W.until(() => W.F.state.q.st === "guess", 8000); ok(/؟»$/.test(W.asked()) && W.F.state.q.st === "guess", "the first guess: " + W.asked()); await W.run(300); const place = W.F.GAMES.hide.place(), k2 = W.shut.length; await W.run(1500); same(W.shut.length, k2, "open now");
  W.say("لا لا", 700, -28); await W.run(5500); ok(W.F.GAMES.hide.place() !== place && W.asked().includes(W.F.GAMES.hide.place()), "another place: " + W.asked()); W.say("مع السلامة يا فريدة", 1300, -28); await W.run(6000); same(W.F.busy, false, "over"); ok(!EXACT.test(W.asked()), "the goodbye is hers: " + W.asked());
}, ["words"]);
// ---- build 97, hide and seek with her camera (he said, Dec 24: «فريده تغمض عنيها عالتابلت … لكن فالحقيقه الكاميرا شغاله و بترصد الاطفال فين استخبوا و تقولهم»): hide_test.js has the game; here it is in a real talk
/** «فريدة يلا نلعب استغماية», till she has counted `n` numbers */
const hiding = async (W, n) => { call(W, "فريدة يلا نلعب استغماية", 1700); ok(await W.until(() => W.F.state && W.F.state.q.st === "count", 16000), "she counts: " + W.S.tl.slice(-8).join(" | ")); W.c0 = W.now; if (n) await W.until(() => (W.F.state.q.c || 0) >= n, 20000); };
const row = (W) => W.S.tl.map((x) => x.split(" ")[1]).filter((x) => /^(count|kept|off|more|pass|go|shut)$/.test(x));
it("build 97: her count is hers alone: nothing asked of Google from her line to the places; on one breath, however loud they shout; her pen hears it all, and what they shout to each other isn't answered", async () => {
  const W = await play({ kept: true }); await hiding(W); const n = W.G.turns.length; ok(/استخب/.test(W.asked()), "her line: " + W.asked()); same(W.seek, ["watch"], "her camera looks on"); const t0 = W.c0;
  await W.run(1500); for (let i = 0; i < 6; i++) { W.say(["يلا بسرعة", "استخبي هنا", "لا مش هنا", "تعالي ورا الكنبة", "بسرعة بسرعة", "هششش"][i], 700, [-24, -32, -20, -36, -26, -30][i]); await W.run(1700); }
  ok(await W.until(() => W.F.state.q.st === "call", 9000), "one … ten, «خلاويص؟»: " + row(W)); const a = W.aloud(t0 - 600); ok(!a.cut && a.last - a.first > 9500 && a.last - a.first < 13500, "on one breath: " + JSON.stringify([a.last - a.first, a.cut])); same(W.S.paused, false, "never paused"); same(W.G.turns.length, n, "Google isn't asked for anything: " + W.G.turns.slice(n).map((x) => x.text));
  ok(row(W).filter((x) => x === "pass").length >= 3, "their words were heard and let go: " + row(W)); ok(await W.until(() => W.F.state.q.st === "open", 6000), "her eyes open"); same(W.seek, ["watch", "look"], "where they went"); const at = W.now; ok(await W.until(() => W.G.turns.length === n + 1, 6000), "then a word of her own"); ok(EXACT.test(W.asked()) && /هنا|حبيبتي|قمر|شا[طي]/.test(W.asked()) || EXACT.test(W.asked()), W.asked()); await W.run(4500);
  const p = W.heardAloud.filter((s) => s.t0 >= at - 600).sort((x, y) => x.t0 - y.t0); let gap = 0; for (let i = 1; i < p.length; i++) gap = Math.max(gap, p[i].t0 - p[i - 1].t1); ok(gap < 1100, "right behind the kept one, no hole to wonder in: " + gap); same(W.F.state.q.st, "guess", "she waits for a yes"); same(W.scene.st, "open", "(the picture)");
}, ["words"]);
it("build 97: «لسه!», as softly as a child says it from behind the sofa: she stops and counts on from the next number; «خلاويص؟» «خلاص» = she opens her eyes", async () => {
  for (const db of [-26, -34, -39]) { const W = await play({ kept: true }); W.win.Ears.floorDb = -58; await hiding(W, 4); const c = W.F.state.q.c, s = W.say("لسه لسه", 700, db); ok(await W.until(() => row(W).includes("off"), 4000), db + " dB: heard: " + row(W) + " | " + W.S.tl.slice(-6)); ok(W.now - s.to < 1900, db + " dB: she stops " + (W.now - s.to) + " ms after it"); await W.run(900); const q = W.F.state.q; ok(q.st === "count" && q.from > c && q.from <= c + 4 && q.n === 15, db + " dB: on from " + q.from + " to " + q.n + " (she was at " + c + ")"); same(W.G.turns.length, 1, "Google wasn't asked");
    await W.run(2500); W.say("خلاص استخبينا", 1000, db); await W.run(4600); ok(W.F.state.q.st === "count" && row(W).slice(-1)[0] === "pass", db + " dB: «خلاص» in the middle of it: she counts to the end: " + row(W)); ok(await W.until(() => W.F.state.q.st === "call", 16000), db + " dB: «خلاويص؟»"); const e = W.say("خلاص", 500, db); ok(await W.until(() => W.F.state.q.st === "open", 5000), db + " dB: «خلاص»: her eyes open: " + row(W)); ok(W.now - e.to < 2600, db + " dB: at once: " + (W.now - e.to)); }
}, ["words"]);
it("build 97: a question with her name while she counts gets its answer, and she counts on; a line of Google's that breaks in the middle of it is made again and she goes on", async () => {
  const W = await play({ kept: true }); await hiding(W, 3); W.G.answer = () => ({ words: "الساعة تلاتة ونص", ms: 700, sec: 1.6 }); const n = W.G.turns.length; W.say("فريدة هي الساعة كام", 1300, -26); ok(await W.until(() => W.G.turns.length > n, 5000), "asked: " + row(W)); ok(/الساعة/.test(W.asked()), W.asked()); const c = W.F.state.q.c; ok(await W.until(() => W.F.state.q.st === "count", 9000), "she counts on"); ok(W.F.state.q.from === c + 1, "from the next number: " + W.F.state.q.from + " after " + c);
  await W.run(2600); const c2 = W.F.state.q.c; W.S.live.ws.drop(1011, "internal"); await W.run(9000); ok(W.F.on === "hide" || W.S.state === "idle", "no half game: " + W.F.on + " " + W.S.state); if (W.F.on === "hide") ok(W.F.state.q.c >= c2, "she went on: " + c2 + " → " + W.F.state.q.c); same(W.errors, [], "nothing failed");
}, ["words"]);
it("build 97: Google's own voice begins the game with its tool: with the words the child said («لحد خمسة»), and asked for once more a moment later nothing begins again", async () => {
  const W = await play({ kept: true }); let back = "", k = 0; W.G.answer = (q) => (/قولي بصوتك/.test(q) ? { words: (/«([^]*)»$/.exec(q) || [0, "طيب"])[1], ms: 700, sec: 2 } : k++ ? { words: "طيب", ms: 500, sec: 1 } : { ms: 500, tools: [{ name: "play", args: { game: "hide_seek", action: "start" } }], sec: 0 }); W.G.toolBack = (fr) => { back = JSON.stringify(fr); return { words: "يلا استخبي", ms: 500, sec: 2 }; };
  call(W, "فريدة أنا عايزة أستخبى منك جوه البيت كله وانتي تفضلي واقفة هنا تعدي لحد خمسة", 3600); ok(await W.until(() => W.F.on === "hide", 12000), "begun by the tool: " + W.S.tl.slice(-8).join(" | ")); ok(/خمسة/.test(back), "its line says how far: " + back.slice(0, 260)); ok(await W.until(() => W.F.state && W.F.state.q.st === "count", 12000), "she counts"); same(W.F.state.q.n, 5, "to five");
  const W2 = await play({ kept: true }); let b2 = ""; W2.G.toolBack = (fr) => { b2 = JSON.stringify(fr); return { words: "يلا", ms: 400, sec: 1 }; }; W2.G.answer = (q) => ({ ms: 700, words: (/«([^]*)»$/.exec(q) || [0, "طيب"])[1], sec: 2, tools: [{ name: "play", args: { game: "hide_seek", action: "start" } }] }); call(W2, "فريدة يلا نلعب استغماية", 1700); await W2.until(() => b2, 9000); ok(/استغماية!|بدأت خلاص/.test(b2) && !/مش هتنفع/.test(b2), "she says the line of the game that is on: " + b2.slice(0, 200)); await W2.run(3000); same([W2.F.S.n, W2.F.on], [1, "hide"], "one game");
}, ["words"]);
it("build 97: «نلعب استغماية وعدي لحد عشرين» begins it by itself, and she counts to twenty", async () => {
  const W = await play({ kept: true }); call(W, "فريدة يلا نلعب استغماية وعدي لحد عشرين", 2900); ok(await W.until(() => W.F.state && W.F.state.q.st === "count", 16000), "she counts: " + W.S.tl.slice(-8).join(" | ")); same([W.F.on, W.F.state.q.n], ["hide", 20], "to twenty"); ok(/عشرين/.test(W.asked()), "and says so: " + W.asked());
}, ["words"]);
it("build 97 (the review): her talk ends in the middle of the count: her camera rests, not a sound more, and in the next talk she stops for him as ever", async () => {
  const W = await play({ kept: true }); await hiding(W, 3); ok(W.S.steady > W.now + 3000, "nothing stops a count: " + (W.S.steady - W.now)); W.T.close("test"); const at = W.now; await W.run(1500); same([W.S.state, W.F.busy, W.seek.slice(-1)[0]], ["idle", false, "done"], "over"); ok(W.aloud(at + 300).n === 0, "not a sound more: " + JSON.stringify(W.aloud(at + 300)));
  W.G.answer = () => ({ words: "طبعا يا حبيبي هحكيلك دلوقتي حكاية طويلة أوي عن القمر والنجوم", ms: 600, sec: 9 }); call(W, "فريدة احكيلي حكاية", 1500); ok(await W.until(() => W.S.live && W.S.live.speaking && W.aloud(at + 1500).n > 0, 9000), "she tells"); same([W.S.steady, W.S.hearTill], [0, 0], "nothing of the count is left"); await W.run(1500); W.say("استني يا فريدة عايز أقولك حاجة", 1500, -18); ok(await W.until(() => W.S.paused || !W.S.live || !W.S.live.speaking, 2500), "she stops for him");
}, ["words"]);
it("build 97: found: «أيوه» ends the round and she offers another; goodbye while she counts closes her mouth and the game", async () => {
  const W = await play({ kept: true }); await hiding(W); ok(await W.until(() => W.F.state.q.st === "guess", 24000), "she has looked"); await W.until(() => !W.S.live.remainingMs && !W.S.waitAt, 8000); await W.run(1200); W.say("أيوه", 600, -28); ok(await W.until(() => W.F.state.ask, 5000), "found: " + W.S.tl.slice(-6)); await W.run(5000); ok(EXACT.test(W.asked()), W.asked());
  W.say("تاني", 500, -28); ok(await W.until(() => W.F.state && W.F.state.q.st === "count", 12000), "again: " + (W.F.state && W.F.state.q.st) + " " + W.S.tl.slice(-14).join(" | ")); await W.run(3000); W.G.answer = () => ({ words: "مع السلامة يا قمر", ms: 700, sec: 1.2 }); W.say("مع السلامة يا فريدة", 1300, -26); await W.run(7000); same([W.F.busy, W.S.state], [false, "idle"], "over"); same(W.seek.slice(-1), ["done"], "her camera follows nobody");
}, ["words"]);
// ---- build 98 (he said, Dec 24: «عايز فريده … تتعرف علي اصوات اللي بيكلموها و تربطهم بشخصياتهم / ولو العيال حاولوا يضحكوا عليها … تقولهم لا مش هتعرفوا تضحكوا عليا انت فلان مثلا و انا عارفاك كويس»): voices_test.js has the rules; here it is in a real talk
/** a family (made up): `W.voice(pid, chance)` = whose voice the house hears from now on; `W.stand(ids)` = who stands in front of her */
async function family(o) {
  const P = [{ id: "k", name: "كريم", role: "owner" }, { id: "h", name: "هدى", role: "family" }, { id: "m", name: "مريم", role: "family" }, { id: "s", name: "سلمى", role: "family" }], KID = { m: 1, s: 1 }, GIRL = { m: 1, s: 1, h: 1 };
  o = Object.assign({}, o); const F = { S: { tracks: [] }, people: P, presentIds: () => F.S.tracks.map((x) => x.pid).filter(Boolean) }; o.before = (win) => { win.Faces = new Proxy(win.Faces, { get: (t, k) => (k in F ? F[k] : t[k]) }); Object.assign(win.Mind, {}); win.Mind = new Proxy(win.Mind, { get: (t, k) => ({ kid: (i) => (KID[i] ? { g: 1, nick: "" } : null), girl: (i) => (GIRL[i] == null ? null : 1), nick: (i) => (i === "s" ? "سوسو" : ""), about: () => [], whoIds: () => F.S.tracks.map((x) => x.pid).filter(Boolean) }[k] || t[k]) }); };
  const W = await home(o); let who = ["", 0]; W.voice = (pid, p) => { who = [pid, p == null ? .97 : p]; }; W.stand = (...l) => { F.S.tracks = l.map((pid) => ({ pid, top: .7 })); };
  W.N.voice = (x) => (x.body.eyes ? { got: "his", k: 4 } : (() => { const l = who[0] ? [[who[0], who[1]]] : []; return { l, g: 0, j: l, jg: 0, n: 1, s: 2, o: l, v: { k: 9, h: 9, m: 9, s: 9 }, k: 4, kid: !who[0] ? 0 : KID[who[0]] ? 1.2 : -1.6, hz: who[0] === "k" ? 125 : 255, sec: 2, ms: 300 }; })());
  // (the line that asks for a voice: her voice says it, as Google mostly does; W.deaf: it answers him and leaves it out; W.vague: only the «…» of it; W.own: in words of its own)
  W.G.answer = (q, ws, n, t) => { const all = (t && t.all) || q; return /قولي بصوتك/.test(q) ? { words: (/«([^]*)»$/.exec(q) || [0, "طيب"])[1], ms: 600, sec: 2 } : /معلومة من عينيكي: [^(]* لسه مش محفوظ عندك/.test(all) && !W.deaf ? { words: W.own || "ماشي يا قمر. " + (W.vague ? "" : "صوتك لسه مش محفوظ عندي وعايزة أحفظه. ") + (/«([^«»]+)»/.exec(all) || [0, ""])[1], ms: 700, sec: 3 } : { words: "ماشي يا قمر", ms: 700, sec: 1.4 }; }; W.asked = () => { const t = W.G.turns[W.G.turns.length - 1]; return t ? t.all || t.text : ""; }; W.marks = () => W.S.tl.map((x) => x.split(" ")[1]); return W;
}
it("build 98: «فريدة أنا ماما» in her daughter's voice: she laughs and says who it is, word for word, once, no later than any answer; the truth is answered as ever", async () => {
  const W = await family(); W.stand("m"); await W.run(1500); W.voice("m"); const s = call(W, "فريدة أنا ماما وعايزة أسمع أغنية", 2400); await W.run(9000); ok(/قولي بصوتك الجملة دي زي ما هي يا فريدة: «لا مش هتعرفي تضحكي عليا! إنتي مريم وأنا عارفاكي كويس!»/.test(W.asked()), "her words: " + W.asked()); same(W.G.turns.length, 1, "asked once: " + W.G.turns.map((t) => t.all || t.text).join(" | ")); ok(W.aloud(s.to).n > 0 && W.aloud(s.to).first - s.to < 2700, "no later than any other answer: " + (W.aloud(s.to).first - s.to)); ok(W.marks().includes("vox-trick") && W.marks().includes("trick"), "marked: " + W.marks().slice(-12));
  same(W.N.voices.filter((v) => !v.eyes).map((v) => [v.near.join(), v.strange, !!v.ulaw || !!v.pcm]), [["m", false, true]], "one sound went home, with who stands there"); ok(!/مريم|m-|هدى/.test(W.S.tl.join(" ") + W.logs.join(" ")), "no name in the marks nor in the log");
  W.say("طيب احكيلي عن الزرافة", 1300, -28); await W.run(8000); ok(/الزرافة$/.test(W.asked()) && !/زي ما هي/.test(W.asked()), "and then as always: " + W.asked());
  const V = await family(); V.stand("h"); await V.run(1500); V.voice("h"); call(V, "فريدة أنا ماما وعايزة أسمع أخبار البيت", 2400); await V.run(9000); ok(!/زي ما هي/.test(V.asked()) && /أنا ماما/.test(V.asked()), "it is she: " + V.asked()); ok(!V.marks().includes("vox-trick"), "nobody is doubted");
}, ["words"]);
it("build 98: «أنا مين؟»: by the voice, though nobody is seen; no idea = her eyes answer, and she offers to learn it (build 100)", async () => {
  const W = await family(); W.voice("s"); const s = call(W, "فريدة أنا مين", 1300); await W.run(8000); ok(/«إنتي سلمى! عرفتك من صوتك على طول!»/.test(W.asked()), W.asked()); ok(W.aloud(s.to).first - s.to < 2700, "at once: " + (W.aloud(s.to).first - s.to));
  const V = await family(); V.voice("", 0); V.stand("m"); await V.run(1500); call(V, "فريدة أنا مين", 1300); await V.run(8000); ok(/«إنتي مريم! (?:عرفتك من وشك[،.]|شايفاكي قدامي أهو!)/.test(V.asked()), "her eyes know her: " + V.asked());
}, ["words"]);
it("build 98: the voice's answer comes late: his words wait a second at most, and an ordinary ask not at all; the house isn't ready: nothing waits, nothing is asked again for five minutes", async () => {
  const W = await family(); W.voice("m"); W.N.voiceMs = 5000; const s = call(W, "فريدة أنا ماما", 1300); await W.run(9000); ok(!/زي ما هي/.test(W.asked()), "no answer in time: she goes on: " + W.asked()); const d = W.aloud(s.to).first - s.to; ok(d < 3900, "a second later than usual: " + d);
  const U = await family(); U.voice("m"); U.N.voiceMs = 5000; const a = call(U, "فريدة قوليلي نكتة", 1500); await U.run(9000); ok(U.aloud(a.to).first - a.to < 2400, "an ordinary ask doesn't wait: " + (U.aloud(a.to).first - a.to));
  const V = await family(); V.N.voice = () => null; const b = call(V, "فريدة أنا ماما", 1300); await V.run(9000); ok(V.aloud(b.to).first - b.to < 2700, "the house isn't ready: " + (V.aloud(b.to).first - b.to)); const n = V.N.voices.length; V.say("احكيلي حكاية قصيرة", 1500, -28); await V.run(8000); ok(n === 1 && V.N.voices.length === 2, "a moment's rest, and the next turn asks again (build 100: it was five minutes without any voice): " + [n, V.N.voices.length]); ok(V.marks().some((m) => /^vox-no/.test(m)), "and says so");
}, ["words"]);
it("build 98: who talks from behind her is told to her once, with his words; her memory gets who said what", async () => {
  const W = await family(); W.stand("m"); await W.run(1500); W.voice("k"); call(W, "فريدة عاملة إيه النهارده", 1700); await W.run(8000); W.say("طب إيه أخبار الجو برا", 1500, -28); await W.run(8000); const l = W.G.turns.map((t) => t.all || t.text), k = l.filter((x) => /من ودانك، معلومة بس/.test(x)); same(k.length, 1, "told once: " + l.join(" | ")); ok(/ باشا، إنتي عارفاه من صوته\)/.test(k[0]), "by the name he wants: " + k[0]);
  W.T.close("test"); await W.run(500); const m = W.mind[W.mind.length - 1]; same(m.lines.filter((x) => x.r === "he").map((x) => x.w), ["k", "k"], "his lines are his"); ok(m.who.includes("m") && m.who.includes("k"), "seen and heard: " + m.who);
}, ["words"]);
it("build 98: alone in front of her, near, with words in it: the voice is hers (no sound sent for it); from across the room or over her own voice it isn't", async () => {
  const W = await family(); W.stand("m"); await W.run(1500); W.voice("", 0); call(W, "فريدة عندي حكاية حلوة", 1800); await W.run(8000); const e = W.N.voices.filter((v) => v.eyes); same(e.map((v) => [v.eyes, "ulaw" in v || "pcm" in v]), [["m", false]], "learnt: " + JSON.stringify(W.N.voices.map((v) => Object.keys(v))));
  const V = await family(); V.stand("m"); await V.run(1500); V.voice("", 0); call(V, "فريدة عندي حكاية حلوة", 1800, -44); await V.run(8000); same(V.N.voices.filter((v) => v.eyes).length, 0, "from across the room");
}, ["words"]);
it("build 98: before she knows any voice: two children in front and one of them is «بابا»; her father from behind them is believed; «احفظي صوتي»: small questions till she knows it, and an order in the middle of it is an order", async () => {
  const none = (W, x) => { W.N.voice = (y) => (y.body.eyes ? { got: W.got || "wait", k: 0 } : Object.assign({ l: [], g: 1, j: [], jg: 1, n: 1, s: 2, o: [], v: {}, k: 0, sec: 2, hz: 290, kid: 1.2, ms: 300 }, x)); };
  const W = await family(); none(W); W.stand("m", "s"); await W.run(1500); call(W, "فريدة أنا بابا", 1400); await W.run(8000); ok(/«لا مش هتعرفوا تضحكوا عليا! أنا شايفاكم قدامي أهو: مريم وسلمى، ومفيش بابا هنا خالص!»/.test(W.asked()), W.asked()); ok(W.marks().includes("trick"), "her face laughs too");
  const V = await family(); none(V, { hz: 125, kid: -2 }); V.stand("m", "s"); await V.run(1500); call(V, "فريدة أنا بابا", 1400); await V.run(8000); ok(!/زي ما هي/.test(V.asked()), "a man's voice: " + V.asked());
  const U = await family(); none(U, { hz: 262, kid: -1.4 }); U.stand("m"); await U.run(1500); call(U, "فريدة أنا ماما", 1400); await U.run(8000); ok(!/زي ما هي/.test(U.asked()) && /أنا ماما$/.test(U.asked()), "her mother from beside her, as high as a child: " + U.asked()); ok(!U.marks().some((m) => /vox-(trick|odd)/.test(m)), "nobody is doubted");
  const D = await family(); D.N.voice = () => null; D.stand("m"); await D.run(1500); call(D, "فريدة أنا ماما", 1400); await D.run(8000); ok(!/زي ما هي/.test(D.asked()), "the house doesn't answer: her eyes alone accuse nobody: " + D.asked());
  const L = await family(); none(L); L.stand("m"); await L.run(1500); call(L, "فريدة احفظي صوتي", 1500); await L.run(8000); ok(/«حاضر يا مريم! خليكي قدامي واحكيلي: /.test(L.asked()), "she begins: " + L.asked()); L.say("بحب المكرونة عشان طعمها حلو أوي", 2200, -28); await L.run(8000); ok(/^\(إنتي بتحفظي صوت مريم دلوقتي[^()]*اسأليها السؤال ده بالظبط: «[^»]+» من غير أدوات\.\)\s+بحب المكرونة عشان طعمها حلو أوي$/.test(L.asked()), "she answers what was said, and asks on: " + L.asked()); same(L.N.voices.filter((v) => v.eyes).map((v) => !!v.lesson), [true, true], "the house knows that it is a lesson, from the words that asked for it on"); L.say("انتي بتحبي المكرونة", 1500, -28); await L.run(8000); ok(!/زي ما هي/.test(L.asked()) && /انتي بتحبي المكرونة/.test(L.asked()) && L.win.FaridaVoices.lesson(), "what she asks is answered as always: " + L.asked()); L.got = "known"; const s = L.say("رحت المدرسة ولعبت مع صاحبتي في الفسحة", 2400, -28); await L.run(9000); ok(/«خلاص يا مريم، حفظت صوتك!/.test(L.asked()), "she knows it: " + L.asked()); ok(L.aloud(s.to).first - s.to < 3300, "in time: " + (L.aloud(s.to).first - s.to)); same(L.N.voices.filter((v) => v.eyes).length, 4, "four turns, each once");
  const E = await family(); none(E); E.stand("m"); await E.run(1500); call(E, "فريدة احفظي صوتي", 1500); await E.run(8000); const old = E.G.answer; let empty = 1; E.G.silentMs = 400; E.G.answer = (q, ...x) => (/المكرونة/.test(q) && empty-- > 0 ? { silent: 1 } : old ? old(q, ...x) : undefined); E.say("بحب المكرونة عشان طعمها حلو أوي", 2200, -28); await E.run(9000);
  ok(E.marks().includes("blank") && /قولي بصوتك دلوقتي على طول: «عملتي إيه النهارده من أول ما صحيتي؟»/.test(E.asked()) && !/مستنيك تردي|بتحفظي صوت/.test(E.asked()), "an empty turn of hers in a lesson: she asks the next question all the same: " + E.asked() + " | " + E.marks().slice(-14));
  const O = await family(); none(O); O.stand("m"); await O.run(1500); call(O, "فريدة احفظي صوتي", 1500); await O.run(8000); O.say("اطفي النور لو سمحتي", 1500, -28); await O.run(8000); ok(!/زي ما هي/.test(O.asked()) && /اطفي النور/.test(O.asked()), "an order: " + O.asked()); same(O.win.FaridaVoices.lesson(), false, "the lesson is over");
  const H = await family(); none(H); H.win.FaridaPals = { calm: (t) => /بتوجعني/.test(t), friend: () => null, near: () => true, unfinished: () => "", line: () => "" }; H.stand("m"); await H.run(1500); call(H, "فريدة احفظي صوتي", 1500); await H.run(8000); H.say("بطني بتوجعني أوي", 1500, -28); await H.run(8000); ok(/بتوجعني أوي$/.test(H.asked()) && !/بتحفظي صوت/.test(H.asked()), "what hurts comes first: " + H.asked()); same(H.win.FaridaVoices.lesson(), false, "the lesson is over");
}, ["words"]);
it("build 100: his own words of Dec 24, 21:52: «عايزك تفتكري صوتي» begins a lesson, «ده صوت مين؟» is never a guess, and she claims no voice she doesn't know", async () => {
  const none = (W, x) => { W.N.voice = (y) => (y.body.eyes ? { got: W.got || "wait", k: 0 } : Object.assign({ l: [], g: 1, j: [], jg: 1, n: 1, s: 2, o: [], v: {}, k: 0, sec: 2, hz: 125, kid: -2, ms: 300 }, x)); };
  for (const t of ["فريدة عايزك تفتكري صوتي", "فريدة سجلي صوتي عندك", "فريدة احفظي نبرة صوتي كويس"]) {
    const W = await family(); none(W); W.stand("k"); await W.run(1500); call(W, t, 1700); await W.run(8000); ok(/«حاضر يا (?:كريم|باشا)! خليك قدامي واحكيلي: /.test(W.asked()), "she really begins: " + t + " → " + W.asked()); ok(W.win.FaridaVoices.lesson(), "a lesson");
    W.say("أنا كريم يا فريدة وبحب القهوة أوي", 2200, -28); await W.run(8000); ok(/بتحفظي صوت (?:كريم|باشا) دلوقتي/.test(W.asked()) && !/بتضحك عليا/.test(W.asked()), "«أنا كريم» in his lesson is a turn of it: " + W.asked()); same(W.N.voices.filter((v) => v.eyes === "k").length, 2, "both turns are his");
  }
  const V = await family(); none(V); V.stand("k", "h"); await V.run(1500); call(V, "فريدة ده صوت مين", 1500); await V.run(8000); ok(/لسه مابفرّقش بين أصواتكم! مين فيكم اللي بيكلمني؟»/.test(V.asked()), "two in front and no voice known: she asks: " + V.asked());
  const U = await family(); none(U); call(U, "فريدة أنا مين", 1400); await U.run(8000); ok(/«الصوت ده لسه مش حافظاه! مين اللي بيكلمني؟»/.test(U.asked()), "nobody in sight: she says so: " + U.asked());
  const K = await family(); none(K); K.stand("k"); await K.run(1500); call(K, "فريدة تعرفي تميزي صوتي", 1700); await K.run(8000); ok(/لسه بتعلمه|ماحفظتوش/.test(K.asked()) && !/أيوه، حافظة/.test(K.asked()), "no voice known: she doesn't say she knows it: " + K.asked());
  const T2 = await family(); none(T2); T2.stand("m", "s"); await T2.run(1500); call(T2, "فريدة عاملة إيه النهارده", 1700); await T2.run(8000); ok(/مش باين مين فيهم اللي بيكلمك/.test(T2.G.turns.map((t) => t.all || t.text).join(" ")) || T2.marks().includes("vox-un.two"), "two in front, one talks: she isn't given one of their names: " + T2.asked());
}, ["words"]);
it("build 100: his talk of 23:37: «بقيتي تعرفي الأصوات ولا لسه؟» gets what is true; «أنا مين؟» alone asks for a longer sentence, and that one is the test; «نجرب تاني» is the test too", async () => {
  const one = (W, x) => { W.N.voice = (y) => (y.body.eyes ? { got: "wait", k: 1 } : Object.assign({ l: [], g: 1, j: [], jg: 1, n: 1, s: 2, o: [], v: { k: 9 }, k: 1, sec: .6, hz: 125, kid: -2, ms: 300 }, x)); }, his = { l: [["k", .97]], j: [["k", .97]], o: [["k", .97]], g: 0, jg: 0, sec: 2.4 };
  const W = await family(); one(W); call(W, "فريدة أنا مين", 1300); await W.run(8000); ok(/«الجملة دي قصيرة أوي! عايزة أسمع جملة أطول شوية، وساعتها أقول مين اللي بيكلمني\.»/.test(W.asked()), "half a second of a voice she has: not «مش حافظاه»: " + W.asked()); ok(W.marks().includes("vox-more"), "marked: " + W.marks().slice(-8));
  one(W, his); W.say("أنا بحب القهوة الصبح أوي يا فريدة", 2400, -28); await W.run(8000); ok(/«إنت (?:كريم|باشا)! عرفتك من صوتك على طول!»/.test(W.asked()), "the longer sentence is the test: " + W.asked()); ok(W.marks().includes("vox-who"), "by his voice");
  W.say("طب افتحي النور", 1500, -28); await W.run(8000); ok(!/زي ما هي/.test(W.asked()) && /افتحي النور/.test(W.asked()), "and then as always: " + W.asked());
  const V = await family(); one(V, { sec: 2 }); call(V, "فريدة بقيتي تعرفي الأصوات ولا لسه", 2000); await V.run(8000); ok(/«حافظة صوت (?:كريم|باشا) بس! واللي عايزني أحفظ صوته يقف قدامي لوحده ويقول: احفظي صوتي\.»/.test(V.asked()), "what is true, word for word: " + V.asked());
  one(V, his); V.say("طب يعني نجرب تاني ولا هتكسفينا", 2300, -28); await V.run(8000); ok(/«(?:إنت (?:كريم|باشا)! عرفتك من صوتك على طول!|(?:كريم|باشا) طبعًا! ده أنا حافظة صوتك!|يا (?:كريم|باشا)، هو أنا ممكن أنسى صوتك؟)»/.test(V.asked()), "«نجرب تاني» right after it: she says who he is, by his voice: " + V.asked());
  const U = await family(); one(U, { v: {}, k: 0, sec: 2 }); U.stand("k"); await U.run(1500); call(U, "فريدة عايزك تتعلمي صوتي عشان محدش يضحك عليكي يقول لك أنا بابا", 3600); await U.run(9000); ok(/«حاضر يا (?:كريم|باشا)! خليك قدامي واحكيلي: /.test(U.asked()) && U.win.FaridaVoices.lesson(), "his own long sentence begins the lesson: " + U.asked());
  ok(/ومابتحفظيش صوت بأي طريقة تانية: ماتقوليش لحد إنك حفظتي صوته أو إنك بتتعلمي الأصوات من نفسك/.test(U.win.FaridaVoices.fact()), "and Google always has what is true: " + U.win.FaridaVoices.fact());
}, ["words"]);
// ---- build 104, Dec 25 (the review: the line that asks for his voice never reached her, and the lesson had begun all the same). She asks with his NEXT turn, it counts only when it is said, and what
//      he says then begins the lesson or drops it without a word. voices_test.js has each rule; here they are in real talks. `lone`: the house knows the father's voice only
const lone = (W, x) => { W.N.voice = (y) => (y.body.eyes ? { got: W.got || "wait", k: 1 } : Object.assign({ l: [], g: 1, j: [], jg: 1, n: 1, s: 2, o: [], v: { k: 9 }, k: 1, sec: 2, hz: 255, kid: -1.4, ms: 300 }, typeof x === "function" ? x(y) : x)); };
const puts = (W) => W.G.turns.map((t) => t.all || t.text), VX = (W) => W.win.FaridaVoices, voxMarks = (W) => W.marks().filter((m) => /^vox-(?:ask|unask|unheard|les)$/.test(m)).join(" "), eyesHome = (W) => W.N.voices.filter((v) => v.eyes).map((v) => v.lesson || 0), EYES = /معلومة من عينيكي/;
/** her mother stands there alone and talks to her, two turns: she is asked for her voice with the second (`then`: what is set between the two) */
async function asked2(x, then, o) { const W = await family(o); lone(W, x); W.stand("h"); await W.run(1500); call(W, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await W.run(8000); if (then) await then(W); W.say("الحمد لله كويسة وإنتي عاملة إيه", 1900, -28); await W.run(8000); return W; }
it("build 104 (Dec 25): she asks for a voice with his NEXT turn, only then is it stamped, and a four-word answer is the lesson's first turn at home", async () => {
  const W = await family(); lone(W); W.stand("h"); await W.run(1500); call(W, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await W.run(8000); const V = VX(W);
  same([puts(W).length, EYES.test(puts(W).join(" ")), voxMarks(W), Object.keys(V.S.asks), V.S.offd, V.lesson(), (V.S.due || {}).id, eyesHome(W)], [1, false, "", [], 0, false, "h", [0]], "turn 1: not a word about her voice, nothing stamped, no lesson; she is only one to ask: " + puts(W));
  const s = W.say("الحمد لله كويسة وإنتي عاملة إيه", 1900, -28); await W.run(8000);
  ok(/^\(معلومة من عينيكي: هدى واقفة قدامك لوحدها دلوقتي، وصوتها لسه مش محفوظ عندك\. ردّي الأول على اللي اتقال زي كل مرة وباختصار، وبعدها على طول قولي لهدى إن صوتها لسه مش محفوظ عندك وإنك عايزة تحفظيه عشان تعرفيها من غير ما تشوفيها، واسأليها السؤال ده بالظبط: «[^«»]+»\)\n\nالحمد لله كويسة وإنتي عاملة إيه$/.test(W.asked()), "turn 2: what is asked of Google carries the line, before her words: " + W.asked());
  same([puts(W).length, voxMarks(W), Object.keys(V.S.asks), V.S.offd, V.lesson(), V.awaits(), eyesHome(W)], [2, "vox-ask", ["h"], 1, false, true, [0, 0]], "… and only now is it stamped; no lesson yet, her answer is awaited"); ok(W.aloud(s.to).first - s.to < 2400, "… no later than any answer: " + (W.aloud(s.to).first - s.to));
  W.say("بحب المحشي أوي والله", 1700, -28); await W.run(8000);
  ok(/^\(إنتي بتحفظي صوت هدى دلوقتي، وبتسأليها أسئلة صغيرة\. .*اسأليها السؤال ده بالظبط: «[^«»]+»\.?\)\n\nبحب المحشي أوي والله$/.test(W.asked()) && !/من غير أدوات/.test(W.asked()), "turn 3: her answer begins the lesson, and she asks on: " + W.asked());
  same([V.lesson(), !!(V.S.les && V.S.les.own), voxMarks(W), eyesHome(W), V.awaits()], [true, true, "vox-ask vox-les", [0, 0, true], false], "… a lesson of her own asking, and that very turn went home as its first");
  W.got = "known"; W.say("النهارده رحت الشغل ورجعت تعبانة", 2000, -28); await W.run(8000); ok(/«خلاص يا هدى، حفظت صوتك!/.test(W.asked()), "the house has her voice: she says so: " + W.asked()); same([V.lesson(), eyesHome(W)], [false, [0, 0, true, true]], "over");
  // «أنا هدى» (true) on her second turn: such words wait for their end and for the voice, and go with one put. The line goes with it, and is said
  const I = await family(); lone(I); I.stand("h"); await I.run(1500); call(I, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await I.run(8000); I.say("أنا هدى يا فريدة وجيت من الشغل", 2000, -28); await I.run(8000);
  same([/^\(معلومة من عينيكي[^\n]*\)\n\nأنا هدى يا فريدة وجيت من الشغل$/.test(I.asked()), voxMarks(I), Object.keys(VX(I).S.asks), VX(I).awaits()], [true, "vox-ask", ["h"], true], "she says who she is, and it is she: asked with that one put, and stamped: " + I.asked());
}, ["words"]);
it("build 104 (Dec 25): an order comes first, and what follows it up too: no word about his voice with it, nothing stamped, and it is done", async () => {
  // an order on the turn that would have asked
  const W = await asked2(null, null); const V = VX(W); ok(V.awaits(), "(asked: " + voxMarks(W) + ")");
  const O = await family(); lone(O); O.stand("h"); await O.run(1500); call(O, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await O.run(8000); O.say("شغلي التكييف", 1300, -28); await O.run(8000);
  same([EYES.test(puts(O).join(" ")), voxMarks(O), Object.keys(VX(O).S.asks), VX(O).S.offd, /شغلي التكييف$/.test(O.asked())], [false, "", [], 0, true], "an order on her second turn: it goes as an order, and not a word about her voice with it: " + O.asked());
  // his words of the review (follow.js): an order, thanks, and the order followed up. It went to nobody, and a lesson had begun on it
  for (const third of ["وطيه شوية كمان"]) { const F = await family(); lone(F); F.stand("h"); await F.run(1500); call(F, "فريدة شغلي التكييف", 1500); await F.run(8000); F.say("شكرا يا حبيبتي تسلمي", 1700, -28); await F.run(8000); F.say(third, 1400, -28); await F.run(9000);
    same([(F.S.sentCmds || []).length, EYES.test(puts(F).join(" ")), voxMarks(F), VX(F).lesson(), Object.keys(VX(F).S.asks)], [2, false, "", false, []], "«" + third + "» after an order and thanks: it goes to the house, no lesson, nothing asked: " + JSON.stringify(F.S.sentCmds) + " | " + puts(F).slice(-1)); }
  // … and as his answer to her asking
  W.say("شغلي التكييف", 1300, -28); await W.run(8000); same([/شغلي التكييف$/.test(W.asked()), V.lesson(), V.awaits(), voxMarks(W), /بتحفظي صوت/.test(W.asked()), eyesHome(W).slice(-1)], [true, false, false, "vox-ask", false, [0]], "she asked, and he gives an order: it goes as an order, the asking is dropped without a word: " + W.asked());
  W.say("وطيه شوية كمان", 1400, -28); await W.run(9000); same([W.S.sentCmds || [], V.lesson(), EYES.test(W.asked())], [["وطي التكييف شوية كمان"], false, false], "… and followed up: it goes to the house");
  // … and nobody is found on it either
  const F0 = await family(); lone(F0); F0.stand("h"); await F0.run(1500); call(F0, "فريدة شغلي التكييف", 1500); await F0.run(8000); F0.say("وطيه شوية كمان", 1400, -28); await F0.run(9000); same([(F0.S.sentCmds || []).length, VX(F0).S.due], [2, null], "an order and its follow-up: nobody is looked for on them");
  // … said as the very answer to her asking (it was a lesson's first turn, and went to nobody)
  const A = await family(); lone(A); A.stand("h"); await A.run(1500); call(A, "فريدة شغلي التكييف", 1500); await A.run(8000); A.say("شكرا يا حبيبتي تسلمي", 1700, -28); await A.run(8000); A.say("أنا لسه راجعة من الشغل دلوقتي", 1900, -28); await A.run(8000); same([VX(A).awaits(), EYES.test(puts(A).join(" ")), VX(A).S.due], [false, false, null], "for a minute after an order she asks for no voice and looks for nobody to ask (the second review: what follows an order up may be an order that no rule of hers knows): " + A.asked()); A.say("وطيه شوية كمان", 1400, -28); await A.run(9000);
  same([A.S.sentCmds, VX(A).lesson(), VX(A).awaits(), /بتحفظي صوت/.test(A.asked()), eyesHome(A).filter(Boolean).length], [["شغلي التكييف", "وطي التكييف شوية كمان"], false, false, false, 0], "«وطيه شوية كمان» where her asking would have been: it goes to the house, and no lesson begins: " + A.asked()); await A.run(62000); call(A, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await A.run(8000); A.say("الحمد لله كويسة وإنتي عاملة إيه", 1900, -28); await A.run(8000); ok(VX(A).awaits() && EYES.test(A.asked()), "… a minute after the last order she asks as always: " + A.asked());
  // one turn in two pieces, and the second is an order: the line went with the first, and is taken back with it (she never said it)
  const R = await family(); lone(R); R.stand("h"); await R.run(1500); call(R, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await R.run(8000); R.say("الحمد لله كويسة النهارده", 1500, -28); await R.run(1500 + 700); R.say("شغلي التكييف", 1300, -28); await R.run(9000);
  same([Object.keys(VX(R).S.asks), VX(R).S.offd, VX(R).awaits(), EYES.test(R.asked()), /شغلي التكييف$/.test(R.asked())], [[], 0, false, false, true], "she went on with an order before a word of the asking was heard: nothing of it stays: " + voxMarks(R) + " | " + puts(R).join(" | "));
  R.say("شكرا يا حبيبتي تسلمي", 1700, -28); await R.run(8000); same([EYES.test(R.asked()), Object.keys(VX(R).S.asks)], [false, []], "… nor with her next turn: an order was given less than a minute ago"); await R.run(62000); call(R, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await R.run(8000); R.say("الحمد لله كويسة وإنتي عاملة إيه", 1900, -28); await R.run(8000); same([EYES.test(R.asked()), Object.keys(VX(R).S.asks), voxMarks(R).split(" ").pop()], [true, ["h"], "vox-ask"], "… a minute later it goes: " + R.asked());
  // … the same when the first piece was already put whole (she had not opened her mouth yet): what was stamped is taken back
  const R2 = await family(); lone(R2); R2.stand("h"); await R2.run(1500); call(R2, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await R2.run(8000); R2.say("الحمد لله كويسة النهارده", 1500, -28); await R2.run(1500 + 1000); R2.say("شغلي التكييف", 1300, -28); await R2.run(9000);
  same([Object.keys(VX(R2).S.asks), VX(R2).S.offd, VX(R2).awaits(), voxMarks(R2)], [[], 0, false, "vox-ask vox-unask"], "… a second apart: " + puts(R2).join(" | ")); R2.say("شكرا يا حبيبتي تسلمي", 1700, -28); await R2.run(8000); same([EYES.test(R2.asked()), Object.keys(VX(R2).S.asks), voxMarks(R2)], [false, [], "vox-ask vox-unask"], "… not with her next turn (the order)"); await R2.run(62000); call(R2, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await R2.run(8000); R2.say("الحمد لله كويسة وإنتي عاملة إيه", 1900, -28); await R2.run(8000); same([EYES.test(R2.asked()), Object.keys(VX(R2).S.asks), voxMarks(R2).split(" ").pop()], [true, ["h"], "vox-ask"], "… a minute later she asks");
  // … and two pieces that are no order: the line goes with the whole of it, and is said
  const R3 = await family(); lone(R3); R3.stand("h"); await R3.run(1500); call(R3, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await R3.run(8000); R3.say("الحمد لله كويسة النهارده", 1500, -28); await R3.run(1500 + 700); R3.say("وإنتي عاملة إيه يا قمر", 1500, -28); await R3.run(9000);
  same([Object.keys(VX(R3).S.asks), voxMarks(R3), /^\(معلومة من عينيكي[^\n]*\)\n\nالحمد لله كويسة النهارده وإنتي عاملة إيه يا قمر$/.test(R3.asked())], [["h"], "vox-ask", true], "her second turn in two pieces: one line, before the whole of it: " + R3.asked());
  // one word is no turn to ask with: the one after it
  const B = await family(); lone(B); B.stand("h"); await B.run(1500); call(B, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await B.run(8000); B.say("تمام", 600, -28); await B.run(8000); same([EYES.test(puts(B).join(" ")), voxMarks(B)], [false, ""], "«تمام»: not with one word: " + B.asked()); B.say("أنا لسه راجعة من الشغل دلوقتي", 1900, -28); await B.run(8000); same([EYES.test(B.asked()), voxMarks(B)], [true, "vox-ask"], "… with the next one");
  // in a lesson he asked for himself: what follows an order up ends it as the order did
  const L = await family(); lone(L, { kid: 1.2, hz: 290 }); L.stand("m"); await L.run(1500); call(L, "فريدة شغلي التكييف", 1500); await L.run(8000); L.say("احفظي صوتي يا فريدة", 1500, -28); await L.run(8000); ok(VX(L).lesson(), "(her own «احفظي صوتي»: " + L.asked() + ")"); L.say("وطيه شوية كمان", 1400, -28); await L.run(9000);
  same([(L.S.sentCmds || []).length, VX(L).lesson(), /بتحفظي صوت/.test(L.asked())], [2, false, false], "«وطيه شوية كمان» in a lesson: the order is done and the lesson is over: " + JSON.stringify(L.S.sentCmds) + " | " + L.asked());
}, ["words"]);
it("build 104 (Dec 25): «لا», a question, another face, somebody else's voice: her asking is dropped without a word, and he is answered as always", async () => {
  for (const [what, his, set, x] of [["«لا»", "لا", null], ["«لا مش عايزة دلوقتي»", "لا مش عايزة دلوقتي", null], ["a question of hers", "هو الجو عامل إيه برا؟", null], ["a song is asked for", "عايزة أغنية حلوة دلوقتي", null], ["«خلاص كفاية كده النهارده»", "خلاص كفاية كده النهارده", null], ["her daughter stands there now", "بحب المحشي أوي والله", (W) => W.stand("m")], ["nobody stands there", "بحب المحشي أوي والله", (W) => W.stand()], ["two words of a grown-up", "مش عارفة", null],
    ["the house says it is surely her husband's voice", "بحب المحشي أوي والله", (W) => lone(W, { o: [["k", .97]], l: [["k", .97]], j: [["k", .97]], kid: -1.6, hz: 125 })],
    ["… and says so late (700 ms): his answer waits for it", "بحب المحشي أوي والله", (W) => { lone(W, { o: [["k", .97]], l: [["k", .97]], j: [["k", .97]], kid: -1.6, hz: 125 }); W.N.voiceMs = 700; }]]) {
    const W = await asked2(null, null), V = VX(W); ok(V.awaits(), "(asked)"); if (set) { set(W); await W.run(1500); } W.say(his, his.split(" ").length < 3 ? 700 : 1800, -28); await W.run(8000);
    same([V.lesson(), V.awaits(), voxMarks(W), eyesHome(W).filter(Boolean).length, /بتحفظي صوت|معلومة من عينيكي/.test(W.asked()), W.asked().endsWith(his), Object.keys(V.S.asks)], [false, false, "vox-ask", 0, false, true, ["h"]], what + ": dropped, not a word about it: " + W.asked());
    W.say("طيب احكيلي عملتي إيه النهارده", 1900, -28); await W.run(8000); same([EYES.test(W.asked()), V.lesson(), voxMarks(W)], [false, false, "vox-ask"], "… and she doesn't ask again in this talk"); }
}, ["words"]);
it("build 104 (Dec 25): never in a talk she opened herself, after what hurts, by the first piece of a sentence, or on a slow house's old word", async () => {
  // her own hello: he answers it twice, and nothing is asked
  const G = await family(); lone(G); G.stand("h"); await G.run(1500); G.T.hello({ text: "(سلمي على هدى)", again: ["(سلمي على هدى )"] }); await G.run(6000); G.say("أهلا يا فريدة عاملة إيه النهارده", 1900, -28); await G.run(8000); G.say("الحمد لله كويسة وإنتي عاملة إيه", 1900, -28); await G.run(8000);
  same([G.S.openWhy, puts(G).length >= 2, EYES.test(puts(G).join(" ")), voxMarks(G), VX(G).S.due, Object.keys(VX(G).S.asks)], ["greet", true, false, "", null, []], "a talk she opened: she asks for nothing in it: " + puts(G).join(" | "));
  // what hurts: asked for nothing in the whole talk
  const H = await family(); lone(H, { kid: 1.2, hz: 290 }); H.win.FaridaPals = { calm: (t) => /زعلانة/.test(t), friend: () => null, near: () => true, unfinished: () => "", line: () => "" }; H.stand("m"); await H.run(1500); call(H, "فريدة أنا زعلانة أوي النهارده", 1900); await H.run(8000); H.say("عشان سلمى خدت العروسة بتاعتي", 2200, -28); await H.run(9000); H.say("وأنا كنت بلعب بيها الأول", 2000, -28); await H.run(9000);
  same([puts(H).length, EYES.test(puts(H).join(" ")), voxMarks(H), VX(H).S.due, VX(H).S.offd, Object.keys(VX(H).S.asks)], [3, false, "", null, 1, []], "a child who is upset is asked for nothing, on the next turns too: " + puts(H).join(" | "));
  // his words in two pieces (two_pieces.js): one turn, so the line can't go with its second piece
  for (const gap of [700, 1100, 1500]) { const W = await family(); lone(W); W.stand("h"); await W.run(1500); call(W, "فريدة عاملة إيه", 1500); await W.run(1500 + gap); W.say("النهارده يا حبيبتي أنا جيت", 1800, -28); await W.run(9000);
    same([EYES.test(puts(W).join(" ")), voxMarks(W), Object.keys(VX(W).S.asks), VX(W).lesson()], [false, "", [], false], "her first words in two pieces, " + gap + " ms apart: nothing is asked with the second: " + puts(W).join(" | ")); }
  // a slow house (stale.js): its word on the first piece («nobody's») is no word on the sentence. Her husband speaks from behind her lone face
  for (const [gap, lag] of [[450, 900], [550, 900]]) { const W = await family(); let n = 0; lone(W, () => (++n > 1 ? { o: [["k", .97]], l: [["k", .97]], j: [["k", .97]], kid: -1.6, hz: 125 } : {})); W.N.voiceMs = lag; W.stand("h"); await W.run(1500); call(W, "فريدة يا حبيبتي أنا جيت", 1700); await W.run(8000); n = 0; W.say("النهارده كان يوم طويل", 1500, -28); await W.run(1500 + gap); W.say("أوي في الشغل والله", 1500, -28); await W.run(9000);
    W.say("وإنتي عاملة إيه النهارده", 1700, -28); await W.run(9000); same([EYES.test(puts(W).join(" ")), voxMarks(W), Object.keys(VX(W).S.asks), VX(W).lesson(), eyesHome(W).filter(Boolean).length], [false, "", [], false, 0], "the house answers in " + lag + " ms, a breath of " + gap + ": the whole sentence is her husband's, nobody is asked: " + puts(W).slice(-2).join(" | ")); }
  // two taps = silent; away from home; at night
  const S = await asked2(null, (W) => { W.win.Shush = { silent: true }; }); same([EYES.test(puts(S).join(" ")), voxMarks(S)], [false, ""], "she is silent: she asks for nothing");
}, ["words"]);
// ---- build 104, Dec 25 (the second review). Did she really SAY the line? Only her own answer says so. A child's no in the ways children say it. An order after her asking is as fast as ever.
//      And a lesson she asked for that ends without the voice: her Google voice is told so, once, never with an order
it("build 104 (Dec 25, the second review): a lesson begins only when her own answer said the line; a child's no is a no; an order after her asking is as fast as ever; what a lesson without a voice owes", async () => {
  const D = await family(); lone(D); D.deaf = true; { const a0 = D.G.answer; let k = 0; D.G.answer = (q, ws, n, t) => (++k === 1 ? { words: "أنا كويسة يا قمر، وصوتك الحلو محفوظ في قلبي", ms: 700, sec: 2.5 } : a0(q, ws, n, t)); }   // (what she said BEFORE the put that carried the line is no saying of it)
  D.stand("h"); await D.run(1500); call(D, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await D.run(8000); D.say("الحمد لله كويسة وإنتي عاملة إيه", 1900, -28); await D.run(8000); const V = VX(D);
  same([EYES.test(D.asked()), V.awaits(), voxMarks(D)], [true, true, "vox-ask"], "(the line went with her second turn, and Google answered «ماشي يا قمر» without it)");
  D.say("أنا رايحة أعمل الأكل دلوقتي", 1900, -28); await D.run(8000);
  same([V.lesson(), /بتحفظي صوت/.test(D.asked()), eyesHome(D).filter(Boolean).length, voxMarks(D), EYES.test(D.asked())], [false, false, 0, "vox-ask vox-unheard vox-ask", true], "her next sentence begins no lesson: the line was never said. It goes once more, with this turn: " + D.asked());
  D.say("وهنزل أجيب العيال من النادي كمان", 2100, -28); await D.run(8000);
  same([V.lesson(), EYES.test(D.asked()), voxMarks(D), Object.keys(V.S.asks), V.S.offd], [false, false, "vox-ask vox-unheard vox-ask vox-unheard", ["h"], 1], "left out again: not a third time in this talk, no lesson, and asked for today (the third review): " + D.asked());
  D.say("والنهارده الجو كان حلو أوي", 1900, -28); await D.run(8000); same([EYES.test(D.asked()), V.lesson(), voxMarks(D).split(" ").length], [false, false, 4], "… and nothing more about it");
  // only the «…» of it was said, not a word about her voice: three words in a row of it are enough
  const G1 = await asked2(null, async (W) => { W.vague = true; }); ok(VX(G1).awaits(), "(asked: Google said the question only)"); G1.say("بحب المحشي أوي والله العظيم", 2100, -28); await G1.run(8000); same([VX(G1).lesson(), /بتحفظي صوت هدى/.test(G1.asked()), voxMarks(G1)], [true, true, "vox-ask vox-les"], "the question was said: her answer begins the lesson: " + G1.asked());
  // … in words of her own, the question too: «صوت» and «محفوظ» in her answer are a saying of it; and for a child «قولي ورايا», whatever the sentence
  const H1 = await asked2(null, async (W) => { W.own = "ماشي يا قمر. صوتك لسه مش محفوظ عندي وعايزة أحفظه. قوليلي بتحبي تاكلي إيه؟"; }); ok(VX(H1).awaits(), "(asked in her own words)"); H1.say("بحب المحشي أوي والله العظيم", 2100, -28); await H1.run(8000); same([VX(H1).lesson(), voxMarks(H1)], [true, "vox-ask vox-les"], "she said that the voice isn't saved yet, in her own words: the answer begins the lesson");
  const H2 = await family(); lone(H2, { kid: 1.2, hz: 290 }); H2.own = "ماشي يا قمر. تعالي نلعب لعبة قولي ورايا: الشمس طالعة والدنيا حلوة"; H2.stand("m"); await H2.run(1500); call(H2, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await H2.run(8000); H2.say("أنا كويسة ورحت المدرسة النهارده", 1900, -28); await H2.run(8000); ok(VX(H2).awaits(), "(a child, asked in her own words)"); H2.say("ماشي", 600, -28); await H2.run(8000);
  same([VX(H2).lesson(), /قولي ورايا/.test(H2.asked())], [true, true], "«قولي ورايا» was said, with a sentence of her own: the child's «ماشي» begins the game: " + H2.asked());
  // an order right after her asking: asked of Google as soon as an order always is, and her asking is dropped
  const O1 = await family(); lone(O1); O1.stand("h"); await O1.run(1500); call(O1, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await O1.run(8000); const s0 = O1.say("افتحي النور", 1300, -28); await O1.run(8000); const d0 = O1.G.turns[O1.G.turns.length - 1].at - s0.to;
  const O2 = await asked2(null, null); ok(VX(O2).awaits(), "(asked)"); const s1 = O2.say("افتحي النور", 1300, -28); await O2.run(8000); const d1 = O2.G.turns[O2.G.turns.length - 1].at - s1.to;
  ok(/افتحي النور$/.test(O1.asked()) && /افتحي النور$/.test(O2.asked()) && Math.abs(d1 - d0) <= 60, "«افتحي النور» after her asking is asked of Google as soon as without it: " + d1 + " ms, and " + d0 + " ms without"); same([VX(O2).lesson(), VX(O2).awaits()], [false, false], "… and her asking is dropped without a word");
  // he gives an order over her voice while she is saying the line (the second review, by reading: «the stamp is undone and she asks again next turn»). His words over her voice are a NEW turn:
  // the asking stays said (he heard it and chose an order), the order is done, and nothing is asked again today
  for (const at of [900, 2200]) { const B = await family(); lone(B); B.stand("h"); await B.run(1500); call(B, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await B.run(8000); const s2 = B.say("الحمد لله كويسة وإنتي عاملة إيه", 1900, -28); await B.until(() => B.aloud(s2.to).n > 0, 9000); await B.run(at); const said = String(B.S.aiTurn || ""); B.say("شغلي التكييف", 1300, -26); await B.run(9000);
    same([/محفوظ/.test(said), voxMarks(B), Object.keys(VX(B).S.asks), VX(B).lesson(), VX(B).awaits(), /شغلي التكييف$/.test(B.asked()), EYES.test(B.asked())], [true, "vox-ask", ["h"], false, false, true, false], "an order over her voice " + at + " ms into her asking: it goes as an order, the asking stays said and is dropped without a word: " + B.asked().slice(-60));
    await B.run(62000); call(B, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await B.run(8000); B.say("الحمد لله كويسة وإنتي عاملة إيه", 1900, -28); await B.run(8000); same([EYES.test(puts(B).slice(-2).join(" ")), Object.keys(VX(B).S.asks), voxMarks(B)], [false, ["h"], ""], "… and in the next talk she isn't asked again: once a day"); }
  // an order went out by another way a moment before his answer (a tool her voice called, a button): what he says now may be its follow-up, and no lesson begins on it
  const Q = await asked2(null, null); ok(VX(Q).awaits(), "(asked)"); Q.S.orderAt = Date.now(); Q.say("خليه على عشرين لو سمحتي", 1700, -28); await Q.run(8000); same([VX(Q).lesson(), VX(Q).awaits(), /بتحفظي صوت/.test(Q.asked()), /خليه على عشرين لو سمحتي$/.test(Q.asked())], [false, false, false, true], "«خليه على عشرين» less than a minute after an order: it is answered as always, no lesson: " + Q.asked());
  // a child's no, the ways children say it
  for (const no of ["لأه", "بلاش", "لا بلاش", "مش هقول", "تؤ"]) { const X = await family(); lone(X, { kid: 1.2, hz: 290 }); X.stand("m"); await X.run(1500); call(X, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await X.run(8000); X.say("أنا كويسة ورحت المدرسة النهارده", 1900, -28); await X.run(8000); ok(VX(X).awaits(), "(asked)"); X.say(no, no.split(" ").length > 1 ? 800 : 500, -28); await X.run(8000);
    same([VX(X).lesson(), VX(X).awaits(), /قولي ورايا|بتلعبي مع/.test(X.asked()), eyesHome(X).filter(Boolean).length], [false, false, false, 0], "a child's «" + no + "» to the game: dropped, not a word: " + X.asked()); }
  // a lesson she asked for herself ends without the voice (two short answers): with that very put her Google voice is told that it isn't learnt, once
  const OWE = /^\(معلومة بس، مش كلام تقوليه: صوت مريم لسه مش محفوظ عندك\. ماتقوليش إنك حفظتيه ولا إنك هتعرفيها من صوتها، وماتجيبيش سيرة الصوت من نفسك\. ردّي على اللي اتقال دلوقتي زي كل مرة\.\)$/m;
  const K = await family(); lone(K, { kid: 1.2, hz: 290 }); K.stand("m"); await K.run(1500); call(K, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await K.run(8000); K.say("أنا كويسة ورحت المدرسة النهارده", 1900, -28); await K.run(8000); K.say("ماشي", 600, -28); await K.run(8000); ok(VX(K).lesson(), "(the game began)"); K.say("مش عارفة", 700, -28); await K.run(8000);
  same([VX(K).lesson(), OWE.test(K.asked()), K.asked().endsWith("مش عارفة")], [false, true, true], "she lets a shy child go, and her voice is told that it didn't learn hers: " + K.asked()); K.say("أنا عندي قطة صغيرة في البيت", 2100, -28); await K.run(8000); same(/معلومة بس/.test(K.asked()), false, "… once");
  // … ended by an order: the order goes clean, and the word goes with the next put that is none
  const P = await asked2(null, null); P.say("بحب المحشي أوي والله العظيم", 2100, -28); await P.run(8000); ok(VX(P).lesson() && VX(P).S.les.own, "(her own lesson)"); P.say("شغلي التكييف", 1300, -28); await P.run(8000); same([VX(P).lesson(), /معلومة بس/.test(P.asked()), /شغلي التكييف$/.test(P.asked())], [false, false, true], "an order ends her lesson: nothing goes with the order: " + P.asked());
  P.say("شكرا يا حبيبتي تسلمي", 1700, -28); await P.run(8000); same(/معلومة بس/.test(P.asked()), false, "… nor in the minute after it"); await P.run(62000); call(P, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await P.run(8000); same(/معلومة بس/.test(puts(P).join(" ")), false, "… and a new talk says what she knows at its start: nothing is owed in it");
}, ["words"]);
// ---- build 104, Dec 25 (the third review). Her own words for it («مش حافظة صوتك», «عايزة أتعلم صوتك», «قولي بعدي»); a child's «مش لاعبة» / «عايزة ماما»; a no right after an asking that her own answer
//      can't prove is a no to it all the same; twice unheard = asked for today; and a long sentence with «بعدين» in it is her answer. (The engine's world has no pals.js: its own lists are read from the file here)
const realPals = () => { const src = require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets/pals.js"), "utf8"), get = (k) => new Function("return " + new RegExp("\\n  const " + k + " = (/[^\\n]+?/u?);").exec(src)[1])(), norm = new Function("return " + /\n  const norm = ([^\n]+?);\n/.exec(src)[1])(), NO = get("NO"), HURT = get("HURT");
  return { calm: (t) => HURT.test(norm(t)) || NO.test(norm(t)), hurt: (t) => HURT.test(norm(t)), friend: () => null, near: () => true, unfinished: () => "", line: () => "" }; };
it("build 104 (Dec 25, the third review): she said it in words of her own; a child's other no's; a no after an asking she can't prove; twice unheard is asked for today; a long answer is an answer", async () => {
  { const P = realPals(); same([P.calm("سيبيني"), P.hurt("سيبيني"), P.calm("رحت الشغل بعدين رجعت البيت وطبخت"), P.hurt("رحت الشغل بعدين رجعت البيت وطبخت"), P.hurt("رجلي بتوجعني أوي")], [true, false, true, false, true], "(pals.js's own lists are read)"); }
  // her Google voice words the line its own way
  for (const own of ["أنا لسه مش حافظة صوتك يا هدى، ممكن تحكيلي عن يومك؟", "ماشي يا حبيبتي. عايزة أتعلم صوتك عشان أعرفك، احكيلي عملتي إيه النهارده؟"]) { const W = await asked2(null, async (W) => { W.own = own; }); ok(VX(W).awaits(), "(asked: " + own.slice(0, 24) + ")"); W.say("بحب المحشي أوي والله العظيم", 2100, -28); await W.run(8000);
    same([VX(W).lesson(), voxMarks(W)], [true, "vox-ask vox-les"], "she asked for the voice in her own words («" + own.slice(0, 28) + "…»): the answer begins the lesson"); }
  { const W = await family(); lone(W, { kid: 1.2, hz: 290 }); W.own = "ماشي يا قمر. يلا نلعب: قولي بعدي: الشمس طالعة والدنيا حلوة"; W.stand("m"); await W.run(1500); call(W, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await W.run(8000); W.say("أنا كويسة ورحت المدرسة النهارده", 1900, -28); await W.run(8000); ok(VX(W).awaits(), "(a child, invited with «قولي بعدي»)"); W.say("ماشي", 600, -28); await W.run(8000);
    same([VX(W).lesson(), voxMarks(W)], [true, "vox-ask vox-les"], "«قولي بعدي» is the game's invitation too: the child's «ماشي» begins it"); }
  // a child's other no's, with what hurts read as on the page
  for (const no of ["مش لاعبة", "عايزة ماما", "سيبيني", "لا يا فريدة أنا مش عايزة ألعب دلوقتي"]) { const X = await family(); X.win.FaridaPals = realPals(); lone(X, { kid: 1.2, hz: 290 }); X.stand("m"); await X.run(1500); call(X, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await X.run(8000); X.say("أنا كويسة ورحت المدرسة النهارده", 1900, -28); await X.run(8000); ok(VX(X).awaits(), "(asked)"); X.say(no, no.split(" ").length > 2 ? 2100 : 800, -28); await X.run(8000);
    same([VX(X).lesson(), VX(X).awaits(), /قولي ورايا|بتلعبي مع/.test(X.asked()), eyesHome(X).filter(Boolean).length, Object.keys(VX(X).S.asks)], [false, false, false, 0, ["m"]], "a child's «" + no + "» to the game: dropped, not a word, and not again today: " + X.asked());
    X.say("أنا عندي قطة صغيرة في البيت", 2100, -28); await X.run(8000); same([EYES.test(X.asked()), VX(X).lesson()], [false, false], "… and nothing more about it in this talk"); }
  // her answer can't prove that she said it (she worded it in a way no rule knows, or left it out), and the child says no: a no to it all the same
  { const U = await family(); lone(U, { kid: 1.2, hz: 290 }); U.deaf = true; U.stand("m"); await U.run(1500); call(U, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await U.run(8000); U.say("أنا كويسة ورحت المدرسة النهارده", 1900, -28); await U.run(8000); ok(VX(U).awaits(), "(the line went with her turn)"); U.say("لأ مش عايزة", 800, -28); await U.run(8000);
    same([VX(U).lesson(), VX(U).awaits(), voxMarks(U), Object.keys(VX(U).S.asks), VX(U).S.offd, EYES.test(U.asked())], [false, false, "vox-ask", ["m"], 1, false], "a «لأ» right after the put that carried the line: dropped, asked for today, and the invitation doesn't go again with her no: " + U.asked());
    U.say("أنا عندي قطة صغيرة في البيت", 2100, -28); await U.run(8000); same([EYES.test(U.asked()), VX(U).lesson()], [false, false], "… nor with her next sentence"); }
  // twice unheard: asked for today (a new talk doesn't begin it all again)
  { const D = await family(); lone(D); D.deaf = true; D.stand("h"); await D.run(1500); call(D, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await D.run(8000); D.say("الحمد لله كويسة وإنتي عاملة إيه", 1900, -28); await D.run(8000); D.say("أنا رايحة أعمل الأكل دلوقتي", 1900, -28); await D.run(8000); D.say("وهنزل أجيب العيال من النادي كمان", 2100, -28); await D.run(8000);
    same([voxMarks(D), Object.keys(VX(D).S.asks)], ["vox-ask vox-unheard vox-ask vox-unheard", ["h"]], "(left out twice in one talk)"); await D.run(70000); call(D, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await D.run(8000); D.say("الحمد لله كويسة وإنتي عاملة إيه", 1900, -28); await D.run(8000); D.say("أنا رايحة أعمل الأكل دلوقتي", 1900, -28); await D.run(8000);
    same([EYES.test(puts(D).slice(-3).join(" ")), voxMarks(D)], [false, ""], "… the next talk of the day doesn't ask again"); }
  // a long sentence with «بعدين» / «بلاش» in it is her answer; what hurts is still what hurts, at any length
  for (const [his, les] of [["رحت الشغل بعدين رجعت البيت وطبخت", true], ["بحب المكرونة بس بلاش الصلصة الحمرا", true], ["أنا وقعت النهارده في الشغل ورجلي بتوجعني أوي", false], ["بعدين يا فريدة", false]]) { const W = await asked2(null, async (W) => { W.win.FaridaPals = realPals(); }); ok(VX(W).awaits(), "(asked)"); W.say(his, his.split(" ").length < 4 ? 900 : 2300, -28); await W.run(8000);
    same([VX(W).lesson(), VX(W).awaits(), /بتحفظي صوت/.test(W.asked())], [les, false, les], "«" + his + "» after her asking: " + (les ? "her answer, the lesson begins" : "no answer to it, dropped without a word") + ": " + W.asked().slice(0, 90)); }
}, ["words"]);
it("build 104 (Dec 25): a child is asked to say a sentence after her; two said, the house knows the voice, and she says «خلاص»; a shy child is let go", async () => {
  const W = await family(); lone(W, { kid: 1.2, hz: 290 }); W.stand("m"); await W.run(1500); call(W, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await W.run(8000); const V = VX(W); same([EYES.test(puts(W).join(" ")), (V.S.due || {}).id], [false, "m"], "turn 1: nothing"); W.say("أنا كويسة ورحت المدرسة النهارده", 1900, -28); await W.run(8000);
  const m = /^\(معلومة من عينيكي: مريم واقفة قدامك لوحدها دلوقتي، وصوتها لسه مش محفوظ عندك\. .*لعبة قولي ورايا.*قولي الجملة دي بالظبط: «قولي ورايا: ([^«»]+)»\)\n\nأنا كويسة ورحت المدرسة النهارده$/.exec(W.asked()); ok(m && V.REPEAT.includes(m[1]), "turn 2: she asks her to say a sentence of the list after her: " + W.asked()); same([voxMarks(W), V.lesson()], ["vox-ask", false], "… stamped, no lesson yet");
  W.say(m ? m[1] : "ماشي", 2600, -28); await W.run(8000); const m2 = /^\(إنتي بتلعبي مع مريم لعبة قولي ورايا عشان تحفظي صوتها\. .*قولي الجملة دي بالظبط: «قولي ورايا: ([^«»]+)»\)\n\n/.exec(W.asked()); ok(m2 && V.REPEAT.includes(m2[1]) && m2[1] !== m[1], "she said it: the lesson is on, and the next sentence comes: " + W.asked()); same([V.lesson(), V.S.les && V.S.les.own, eyesHome(W)], [true, true, [0, 0, true]], "… her first sentence is the lesson's first turn");
  W.got = "known"; W.say(m2 ? m2[1] : "ماشي", 2600, -28); await W.run(8000); ok(/«خلاص يا مريم، حفظت صوتك! جربي تقولي إنك حد تاني، وشوفي هعرفك ولا لأ!»/.test(W.asked()), "two sentences, and the house knows her voice: " + W.asked()); same([V.lesson(), eyesHome(W)], [false, [0, 0, true, true]], "over");
  // a shy one: «ماشي» begins it, one more short answer and she is let go, not a word
  const K = await family(); lone(K, { kid: 1.2, hz: 290 }); K.stand("m"); await K.run(1500); call(K, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await K.run(8000); K.say("أنا كويسة ورحت المدرسة النهارده", 1900, -28); await K.run(8000); ok(VX(K).awaits(), "(asked)"); K.say("ماشي", 600, -28); await K.run(8000); ok(VX(K).lesson() && /قولي ورايا/.test(K.asked()), "«ماشي»: the game begins: " + K.asked());
  K.say("مش عارفة", 700, -28); await K.run(8000); same([VX(K).lesson(), /قولي ورايا|بتحفظي|بتلعبي مع/.test(K.asked()), K.asked().endsWith("مش عارفة")], [false, false, true], "two short answers: she doesn't press, and answers as always: " + K.asked());
  // «لا» to her asking: nothing begins (one word of a child is an answer, this one is not)
  const X = await family(); lone(X, { kid: 1.2, hz: 290 }); X.stand("m"); await X.run(1500); call(X, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await X.run(8000); X.say("أنا كويسة ورحت المدرسة النهارده", 1900, -28); await X.run(8000); ok(VX(X).awaits(), "(asked)"); X.say("لا", 500, -28); await X.run(8000);
  same([VX(X).lesson(), VX(X).awaits(), /قولي ورايا|بتلعبي مع/.test(X.asked()), eyesHome(X).filter(Boolean).length], [false, false, false, 0], "a child's «لا» to the game: dropped, not a word: " + X.asked());
  // … and «لا» in the middle of it ends it at once
  const N = await family(); lone(N, { kid: 1.2, hz: 290 }); N.stand("m"); await N.run(1500); call(N, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await N.run(8000); N.say("أنا كويسة ورحت المدرسة النهارده", 1900, -28); await N.run(8000); N.say("القطة الصغيرة بتحب تشرب اللبن", 2400, -28); await N.run(8000); ok(VX(N).lesson(), "(begun)"); N.say("لا", 500, -28); await N.run(8000);
  same([VX(N).lesson(), /قولي ورايا|بتلعبي مع/.test(N.asked())], [false, false], "«لا» in her own lesson: over, not a word: " + N.asked());
  const E = await family(); lone(E, { kid: 1.2, hz: 290 }); E.stand("m"); await E.run(1500); call(E, "فريدة عاملة إيه النهارده يا حبيبتي", 1900); await E.run(8000); E.say("أنا كويسة ورحت المدرسة النهارده", 1900, -28); await E.run(8000); E.say("القطة الصغيرة بتحب تشرب اللبن", 2400, -28); await E.run(8000); ok(VX(E).lesson(), "(begun)"); E.say("خلاص كفاية كده", 1200, -28); await E.run(8000);
  same([VX(E).lesson(), /قولي ورايا|بتلعبي مع/.test(E.asked())], [false, false], "… and so does «خلاص كفاية كده»: " + E.asked());
}, ["words"]);
it("build 98 (the review): two small words are sent when his words need the voice; an order in the same sentence is done, whoever says it; «أنا ماما» in two pieces: one laugh", async () => {
  const W = await family(); W.stand("m"); await W.run(1500); W.voice("m"); call(W, "فريدة", 700); await W.run(5000); const n = W.N.voices.length; W.say("أنا ماما", 560, -28); await W.run(8000); same(W.N.voices.slice(n).filter((v) => !v.eyes).length, 1, "sent: " + JSON.stringify(W.N.voices.map((v) => Object.keys(v).length))); ok(/إنتي مريم/.test(W.asked()) && /زي ما هي/.test(W.asked()), "and she knows: " + W.asked());
  const O = await family(); O.stand("m"); await O.run(1500); O.voice("m"); call(O, "فريدة أنا بابا اطفي النور", 2200); await O.run(8000); ok(/اطفي النور/.test(O.asked()) && !/زي ما هي/.test(O.asked()), "an order is an order: " + O.asked()); same(O.N.voices.filter((v) => v.eyes).length, 0, "and that turn teaches her nothing");
}, ["words"]);
it("build 98: «أنا ماما» said over her own story: the house gets the sound from where she is silent, she laughs all the same, and that turn teaches her nothing", async () => {
  const W = await family(); W.stand("m"); W.voice("m", .97); W.G.answer = (q) => (/حكاية/.test(q) ? { words: "كان يا ما كان في مرة قطة صغيرة بتحب تلعب في الجنينة كل يوم", ms: 700, sec: 14 } : { words: "أيوه", ms: 700, sec: 1.2 }); await W.run(1500);
  call(W, "فريدة احكيلي حكاية", 1700); await W.run(6500); ok(W.S.live.speaking || W.S.live.remainingMs > 0, "she tells it"); const n = W.N.voices.length, s = W.say("بصي أنا ماما", 2300, -14); await W.run(9000); ok(/«[^»]*مريم[^»]*»/.test(W.asked()) && /زي ما هي/.test(W.asked()), "she laughs: " + W.asked());
  const l = W.N.voices.slice(n).filter((v) => !v.eyes), sec = (v) => (v.ulaw || v.pcm || "").length * .75 / (v.ulaw ? 16000 : 32000); ok(l.length > 0 && l.every((v) => sec(v) <= 1.95 && sec(v) >= .6), "without the first 0.8 s: " + l.map(sec).map((x) => x.toFixed(2))); same(W.N.voices.slice(n).filter((v) => v.eyes).length, 0, "and it teaches her nothing");
}, ["words"]);
it("build 83 (the review): the grown-ups talk at the other end of the room in the middle of a game: not hers; the same answer once more, from her sister: her «برافو» goes on", async () => {
  const W = await play(); call(W, "فريدة يلا نلعب لعبة", 1500); await W.run(7000); const F = W.F, sc = W.win.FaridaScenes.list.find((x) => x.id === F.state.q.sc), word = (i) => sc.parts[F.state.q.d[i].i].words.split("|")[0]; let n = W.G.turns.length;
  for (const q of ["الاهلي كسب الماتش امبارح", "هو الريموت راح فين", "بكره عندنا شغل بدري"]) { W.say(q, 1500, -44); await W.run(4000); } same([W.G.turns.filter((t) => /الاهلي|الريموت|بكره/.test(t.all)).length, F.S.wrong, F.busy, F.state.notes || 0], [0, 0, true, 0], "none of it is asked, none is an answer: " + W.S.tl.slice(-12).join(" "));
  n = W.G.turns.length; W.say(word(0), 900, -28); await W.run(3000); same(W.G.turns.length, n + 1, "the answer"); ok(W.S.live.speaking, "her «برافو» is on"); W.say(word(0), 700, -28); await W.run(5000); same([W.G.turns.length, F.S.right, F.S.wrong, F.state.q.got.length], [n + 1, 1, 0, 1], "the same word again: nothing is asked"); ok(/ echo/.test(W.S.tl.join(" ")), "marked: " + W.S.tl.slice(-8).join(" "));
  W.say("مش عارفة", 800, -42); await W.run(7500); ok(W.G.turns.length === n + 2, "«مش عارفة» as soft as it is: a hint: " + W.asked()); W.say(word(1), 800, -42); await W.run(5000); same(F.S.right, 2, "a soft answer is an answer");
}, ["words"]);
it("build 83 (the review): a game begun on the first guess of his words and gone with the whole ones leaves nothing on her eyes; a line that breaks in the middle keeps the game", async () => {
  const W = await play(); call(W, "فريدة يلا نلعب لعبة", 1500); await W.run(7000); const F = W.F, id = F.state.q.sc; same(F.on, "spot", "on"); W.S.live.ws.drop(1011, "internal"); await W.run(400); same(F.busy, true, "the line broke: the game waits (" + W.S.state + ")"); await W.run(4000); ok(F.busy && F.state.q.sc === id, "… and goes on with the same picture: " + W.S.tl.slice(-8).join(" "));
}, ["words"]);
it("build 83: who is in front is told once for each of them, never again with every look; asked «شايفة مين؟» it goes with the words", async () => {
  const W = await home(); let who = "اللي قدامك دلوقتي: هنا (من البيت)"; W.win.Faces = new Proxy(W.win.Faces, { get: (t, k) => k === "context" ? () => who : t[k] }); const eyes = (x) => { who = x; for (const f of W.hereCb) f(x); };
  call(W, "فريدة قوليلي حاجة", 1500); await W.run(9000); same([...W.S.toldWho], ["هنا"], "she knows from the start"); const n = W.G.turns.length;
  eyes(""); eyes("اللي قدامك دلوقتي: هنا (من البيت)"); eyes("قدامك حد إنتي مش عارفاه"); eyes("اللي قدامك دلوقتي: هنا (من البيت)\nومعاه حد إنتي مش عارفاه"); W.say("طب حاجة تانية عن الزرافة", 1300, -28); await W.run(8000);
  const l = W.G.turns.slice(n).map((t) => t.all || t.text); ok(l.length && l.every((x) => !/قدامك/.test(x)), "lost and found again: nothing is told: " + l.join(" | "));
  eyes("اللي قدامك دلوقتي: هنا (من البيت)\nاللي قدامك دلوقتي: سما (من البيت)"); const n2 = W.G.turns.length; W.say("وحاجة عن الفيل كمان", 1200, -28); await W.run(8000); ok(W.G.turns.slice(n2).some((t) => /معلومة بس[\s\S]*سما/.test(t.all || t.text)), "somebody else she knows: once");
  who = "اللي قدامك دلوقتي: سما (من البيت)"; const n3 = W.G.turns.length; W.say("انتي شايفة مين دلوقتي", 1200, -28); await W.run(8000); ok(W.G.turns.slice(n3).every((t) => /معلومة بس[\s\S]*سما/.test(t.all || t.text)) && W.G.turns.length > n3, "asked: who is there now: " + W.asked1);
}, ["words"]);
it("build 83: what he types on his phone is said word for word; two in a row are both said; an order in it is done, not answered; what she only has to know waits", async () => {
  const W = await home(), said = () => W.G.turns.map((t) => t.all || t.text); W.G.answer = (q) => ({ words: (/«([^«»]*)»[^«»]*$/.exec(q) || [0, "طيب"])[1], ms: 900, sec: 3 });
  ok(W.T.doAct("say", "تعرفي قلب الجمبري فين؟") !== false, "idle: a talk for it"); ok(W.T.doAct("say", "في راسه يا هنا") !== false, "the second one right after it"); await W.run(12000);
  same(said().slice(0, 2), ["قولي بصوتك الجملة دي زي ما هي يا فريدة: «تعرفي قلب الجمبري فين؟»", "قولي بصوتك الجملة دي زي ما هي يا فريدة: «في راسه يا هنا»"], "both, alone, in their order");
  let o = ""; W.G.kick = (t) => { o = t; return { words: "يا ماما، العشا جاهز!", ms: 800, sec: 1.5 }; }; ok(W.T.doAct("say", "قوليلها تنام بقى") !== false, "in a talk"); await W.run(5000); ok(/كاتبلك ده من موبايله/.test(o) && /اعمليه إنتي/.test(o) && !/زي ما هي/.test(o), "an order: " + o);
  ok(W.T.doAct("say", "قولي لماما العشا جاهز") !== false, "build 100: said to her"); await W.run(5000); same(said().slice(-1)[0], "قولي بصوتك الجملة دي زي ما هي يا فريدة: «يا ماما، العشا جاهز!»", "to her mother, as he wrote it");
  const V = await family(), to = (t) => V.T.toThem(t); V.stand("m"); await V.run(1500);
  for (const [t, want] of [["قوليلها كلمي بابا", "يا مريم، كلمي بابا!"], ["قوليله كلمي بابا", "كلمي بابا!"], ["يا فريدة قوليلها إن الأكل جاهز", "يا مريم، الأكل جاهز!"], ["قولي لسلمى يلا ننام", "يا سلمى، يلا ننام!"], ["قولي لسوسو تصبحي على خير", "يا سوسو، تصبحي على خير!"], ["قولي للعيال يلا على السرير", "يا ولاد، يلا على السرير!"], ["قوليلهم يا ولاد وطوا الصوت", "يا ولاد وطوا الصوت!"], ["قوليلها عاملة إيه", "يا مريم، عاملة إيه؟"], ["قولي لتيتا كل سنة وإنتي طيبة", "يا تيتا، كل سنة وإنتي طيبة!"],
    ["قوليلها تنام", ""], ["قوليلها تكلم بابا", ""], ["قولي لماما إني هتأخر", ""], ["قوليلها وحشتيني", ""], ["قوليلها أنا جاي", ""], ["قوليلها نكتة", ""], ["قوليلها الساعة كام", ""], ["قولي صباح الخير يا ولاد", ""], ["قولي نكتة", ""], ["قولي للجيران يسكتوا", ""], ["قولي ليه", ""], ["العشا جاهز", ""], ["قوليلها إنها شاطرة", ""], ["قوليلها", ""], ["نادي على سلمى", ""]]) same(to(t), want, "typed: " + t);
  V.stand("m", "s"); await V.run(1500); same(to("قوليلها كلمي بابا"), "كلمي بابا!", "two of them in front: no name");
  call(V, "فريدة عاملة إيه", 1300); await V.run(4000); const set = JSON.stringify(V.G.pens[0].setup || V.G.pens[0].frames || ""); for (const x of ["مريم", "سلمى", "سوسو", "كريم"]) ok(set.includes(x), "her ears at Google are told the names of the house (till build 99 they never were): " + x + " " + set.slice(0, 200));
}, ["words"]);
it("build 83: a very long talk: its marks say how many of the middle are not kept", async () => {
  const W = await home(); for (let i = 0; i < 300; i++) W.T.tl ? W.T.tl("x" + i) : 0; if (!W.T.tl) return; const l = W.S.tl; same([l.length, l[59].split(" ")[1], / more-(\d+)$/.exec(l[60])[1], l[61].split(" ")[1], l[239].split(" ")[1]], [240, "x59", "61", "x121", "x299"], "240 kept, 61 told of");
}, ["words"]);
it("build 83: what she only has to know waits, a game's line goes alone; an empty answer to it is asked for again in other words", async () => {
  const W = await play(); call(W, "فريدة يلا نلعب لعبة", 1500); await W.run(7000); W.T.know("(معلومة: الغسالة خلصت.)", "wash"); let k = 0; const l = []; W.G.answer = (q, ws, n, t) => { l.push(t.all); return k++ ? { words: "أهو", ms: 500, sec: 1 } : { silent: true }; }; W.G.kick = (all) => { l.push(all); return { words: "أهو", ms: 500, sec: 1 }; };
  W.say("مش عارفة", 900, -28); await W.run(8000); ok(EXACT.test(l[0]), "alone: " + l[0]); ok(l.length >= 2 && /^\(قولي بصوتك دلوقتي على طول: «[^»]+» وبس\.\)/.test(l[1]), "again: " + l[1]); W.F.end("t"); W.say("ماما فين دلوقتي", 1200, -28); await W.run(6000); ok(/الغسالة خلصت/.test(W.asked()), "and now she is told: " + W.asked());
}, ["words"]);
it("build 83: a game from his phone («ألعاب»): she says its first line by herself, awake or in a talk; asleep or silent: nothing", async () => {
  const W = await play(); same(W.T.doAct("game", "next"), true, "taken"); await W.run(6000); same([W.S.state, W.F.on], ["open", "spot"], "a talk with the game in it"); ok(W.G.turns.concat([]).length >= 0 && W.aloud().n > 0, "she says it"); await W.run(4000); same(W.T.doAct("game", "riddle"), true, "another one in the talk"); await W.run(5000); same(W.F.on, "riddle", "a riddle: " + W.asked()); ok(EXACT.test(W.asked()), W.asked());
  const M = await play(); same(M.T.doAct("game", "many"), true, "«كام واحدة؟» from his phone"); await M.run(6000); same(M.F.on, "count", "the pictures are counted, not the fingers"); const C = await play(); C.T.doAct("game", "count"); await C.run(3000); ok(C.F.on !== "count", "his phone's old «count» stays the fingers game: " + C.F.on);
  const P = await play(); same([!!P.T.doAct("game", "constructor"), !!P.T.doAct("game", "toString"), P.F.busy], [false, false, false], "a name that is no game of hers is no game");
  const Q = await play(); Q.win.Shush = { silent: true, since: 1 }; same([!!Q.T.doAct("game", "next"), Q.F.busy], [false, false], "silent"); const A = await play(); A.S.asleep = true; same([!!A.T.doAct("game", "spot"), A.F.busy], [false, false], "asleep");
}, ["words"]);
it("build 83: Google asks for a game itself (the child's words were none the tablet knows): the tablet plays it and gives her the line", async () => {
  const W = await play(); let back = ""; W.G.answer = (q, ws, n) => ({ ms: 500, tools: [{ name: "play", args: { game: "riddle", action: "start" } }], sec: 0 }); W.G.toolBack = (fr) => { back = JSON.stringify(fr); return { words: "فزورة", ms: 500, sec: 2 }; }; call(W, "فريدة سليني شوية", 1500); await W.run(7000);
  same(W.F.on, "riddle", "a riddle"); ok(back.includes("زي ما هي وبس: «") && back.includes(W.F.RIDDLES[W.F.state.q.i][0].slice(0, 12)), "her line: " + back.slice(0, 300)); ok(W.S.tl.includes("unasked") === false, "not left");
}, ["words"]);
it("build 83: a talk in the middle of a game: a friend's answer, no move over the pictures, and the game stays; no games for «ازيك»", async () => {
  const W = moves(await play()); W.win.FaridaMoves.k = {}; call(W, "فريدة يلا نلعب لعبة", 1500); await W.run(7000); W.say("ماما جابتلي شنطة عليها أسد كبير", 1600, -28); await W.run(6500); ok(/نص لعبة «الاختلافات»/.test(W.asked()) && /أسد كبير$/.test(W.asked()), "her friend's words with a note: " + W.asked()); same([W.plays.length, W.F.on], [0, "spot"], "no lion over the pictures");
  const Z = await play(); call(Z, "فريدة ازيك", 1400); await Z.run(6000); same([Z.F.busy, Z.views.length], [false, 0], "no game"); ok(!/لعبة/.test(Z.asked()), Z.asked());
}, ["words"]);

// ---- the tablet's own apps (build 84, apps.js: «نزل plex علي التابلت عشان لو العيال عايزه تتفرج علي فيلم عليه و شوف البرامج المهمه نزلها برضو»)
const APPS_JS = require("fs").readFileSync(require("path").join(__dirname, "..", "app", "src", "main", "assets", "apps.js"), "utf8");
function apps(W) {
  W.opened = []; W.backs = 0; const list = [["plex", "بليكس", "on"], ["youtube", "يوتيوب", "on"], ["shahid", "شاهد", "get", 40]].map(([id, name, state, pct]) => ({ id, name, state, pct }));
  W.win.FaridaUI = { mode: "face", show(m) { this.mode = m; }, go() {} }; Object.assign(W.win.FaridaNative = W.win.FaridaNative || {}, { apps: () => JSON.stringify({ v: "1", apps: list, why: "" }), appOpen: (id, find) => { W.opened.push([id, find, W.now]); return "ok"; }, comeBack: () => { W.backs++; }, away: () => "" });
  require("vm").runInContext(APPS_JS, W.win, { filename: "apps.js" }); W.win.FaridaApps.took({ v: "1", apps: list, why: "" }); return W;
}
it("the tablet's own apps: «افتحي بليكس على التابلت»: she says one short word, then it opens; the house and the TV hear nothing of it", async () => {
  const W = apps(await home()); W.G.answer = () => ({ words: "حاضر، أهو بيفتح", ms: 700, sec: 1.2 }); const s = call(W, "فريدة افتحي بليكس على التابلت", 1900, -30, { sure: true }); await W.run(7000);
  const l = W.G.turns.slice(-1)[0].all || W.G.turns.slice(-1)[0].text; same(W.opened.map((x) => x.slice(0, 2)), [["plex", ""]], "opened once"); same(W.N.posts.length, 0, "nothing sent to the house: " + JSON.stringify(W.N.posts)); ok(/بيفتح هنا على التابلت/.test(l) && /افتحي بليكس على التابلت$/.test(l), "Google is told it opens by itself: " + l);
  const end = W.aloud(s.to).last; ok(W.opened[0] && W.opened[0][2] >= end - 60 && W.opened[0][2] - s.to < 5000, "after her word, not over it: " + (W.opened[0] && W.opened[0][2] - end) + " / " + (W.opened[0] && W.opened[0][2] - s.to)); ok(W.S.tl.some((x) => /app/.test(String(x))), "in its time line");
}, ["words"]);
it("«ايه الصوت ده؟» right after a sound of hers: she is told at that moment it is hers (Dec 30, 21:34 «موتوسيكل معدي من الشارع»)", async () => {
  const W = await home(); W.win.FaridaSfx = Object.assign(W.win.FaridaSfx || {}, { mine: () => "من ٥ ثانية طلع منك إنتي صوت: بتاعك" }); call(W, "فريدة ايه الصوت ده", 1500, -30, { sure: true }); await W.run(6000);
  ok(W.G.turns.some((x) => /طلع منك إنتي صوت/.test(x.all || x.text)), "told: " + JSON.stringify(W.G.turns.map((x) => x.all || x.text)));
  const V = await home(); V.win.FaridaSfx = Object.assign(V.win.FaridaSfx || {}, { mine: () => "من ٥ ثانية طلع منك إنتي صوت: بتاعك" }); call(V, "فريدة الساعة كام", 1500, -30, { sure: true }); await V.run(6000); ok(!V.G.turns.some((x) => /طلع منك/.test(x.all || x.text)), "another ask: not a word of it");
}, ["words"]);
it("her taste is one taste: «لونك المفضل إيه؟» brings her own, told at that moment (idea 10, Dec 31)", async () => {
  const W = await home(); require("vm").runInContext(require("fs").readFileSync(require("path").join(__dirname, "..", "app", "src", "main", "assets", "taste.js"), "utf8"), W.win, { filename: "taste.js" }); call(W, "فريدة لونك المفضل ايه", 1500, -30, { sure: true }); await W.run(6000);
  ok(W.G.turns.some((x) => /الموف/.test(x.all || x.text)), "told: " + JSON.stringify(W.G.turns.map((x) => x.all || x.text)));
}, ["words"]);
it("the tablet's own apps: a tap, then «بليكس» alone opens Plex (Dec 30, 21:37 it got «مش قادرة أفتح»)", async () => {
  const W = apps(await home()); W.G.answer = () => ({ words: "حاضر، أهو بيفتح", ms: 700, sec: 1.2 }); W.T.open(null, "(لمسك)", "tap"); await W.run(4000); W.N.hear = () => ({ text: "بليكس", name: false, sure: false }); W.say("بليكس", 900, -26); await W.run(7000);
  same(W.opened.map((x) => x.slice(0, 2)), [["plex", ""]], "opened once: " + W.S.tl.slice(-12).join("|") + " :: " + JSON.stringify(W.G.turns.map((x) => x.text))); same(W.N.posts.length, 0, "nothing sent to the house");
}, ["words"]);
it("the tablet's own apps: a film on YouTube by its name; «على التلفزيون» is the house's; one not there yet opens nothing and she says so", async () => {
  let W = apps(await home()); call(W, "فريدة شغليلي توم وجيري على يوتيوب", 2100, -30, { sure: true }); await W.run(7000); same(W.opened.map((x) => x.slice(0, 2)), [["youtube", "توم وجيري"]], "YouTube on what he asked for");
  W = apps(await home()); let sent = 0; W.G.answer = () => ({ ms: 500, tools: [{ name: "send_command", args: { command: "شغلي بليكس على التلفزيون" } }], sec: 0 }); W.G.toolBack = () => { sent++; return { words: "بيشتغل على التلفزيون", ms: 500, sec: 1 }; }; call(W, "فريدة شغلي بليكس على التلفزيون", 2100, -30, { sure: true }); await W.run(8000); same([W.opened.length, sent > 0], [0, true], "the TV's stays the house's");
  W = apps(await home()); call(W, "فريدة افتحي شاهد", 1300, -30, { sure: true }); await W.run(7000); const l = W.G.turns.slice(-1)[0].all || ""; same([W.opened.length, W.win.FaridaUI.mode], [0, "apps"], "nothing opens, the screen shows how far it is"); ok(/بينزل ٤٠٪/.test(l), "and she can say it: " + l);
}, ["words"]);
it("the tablet's own apps: another way of saying it goes by Google: the house's tool with «التابلت» in it is done here", async () => {
  const W = apps(await home()); let back = "", k = 0; W.G.answer = () => (++k === 1 ? { ms: 600, tools: [{ name: "send_command", args: { command: "افتحي بليكس على التابلت" } }], sec: 0 } : { words: "تمام", ms: 500, sec: 1 }); W.G.toolBack = (fr) => { back = JSON.stringify(fr); return { words: "أهو بيفتح", ms: 500, sec: 1 }; };
  call(W, "فريدة الولاد زهقانين وعايزين البتاع اللي فيه الأفلام", 2600, -30, { sure: true }); await W.run(9000); same(W.opened.map((x) => x[0]), ["plex"], "opened on the tablet"); ok(/بيفتح/.test(back) && !/بعت/.test(back), "Google is told so at once: " + back);
}, ["words"]);
it("the tablet's own apps: silent, she writes one line and it opens; the TV's talk about YouTube opens nothing", async () => {
  let W = apps(await home()); W.win.Shush = { silent: true, since: 1 }; call(W, "فريدة افتحي يوتيوب", 1400, -30, { sure: true }); await W.run(9000); same([W.opened.map((x) => x[0]).join(), W.aloud().n], ["youtube", 0], "in writing, not a sound: " + W.S.tl.join(" "));
  W = apps(await home()); call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(5000); W.say("وتابعوا الحلقة كاملة على يوتيوب", 2000, -34); await W.run(6000); W.say("افتحوا يوتيوب وشوفوا الفيديو", 2000, -34); await W.run(6000); same(W.opened.length, 0, "words of the room that don't call her");
}, ["words"]);
it("the tablet's own apps: her name was heard but it wasn't hers: nothing opens", async () => {
  const W = apps(await home()); W.N.again = { name: false, ms: 900 }; W.N.hear = () => ({ text: "فريدة", name: true, sure: false }); W.say("افتحي يوتيوب يا ماما", 1600, -34); await W.run(9000); same(W.opened.length, 0, "nothing opened: " + W.S.tl.join(" "));
}, ["words"]);
it("the tablet's own apps: an order of his phone under a film brings her back first, then it is done", async () => {
  const W = apps(await home()); W.win.FaridaScreen = { away: "plex", off: false, on() {}, app() {} }; ok(W.T.doAct("say", "يلا العشا جاهز") !== false, "taken"); await W.run(3000); same([W.backs, W.aloud().n], [1, 0], "she is asked back; not a word under the film");
}, ["words"]);

// ---- build 86: what went wrong in yesterday's real talks (Dec 23): «نادي على …» six times, «ما تعمليش صوت عشان بسجل», her build's news in the middle of an order
/** her build's news, waiting (whatsnew.js) */
const news = (W, l) => { W.told = []; W.win.FaridaWhatsNew = { line: () => (W.told.length ? "" : l || "بقيت أنادي على أي حد في البيت: قولولي «نادي على ماما»"), heard: (y) => W.told.push(y) }; return W; };
it("build 86 «نادي على كريم بصوت عالي»: she calls him, word for word; his words don't go with it, her loudness stays, one call for his first words and all of them", async () => {
  const W = await home(); W.G.answer = (q) => ({ words: (EXACT.exec(q) || [0, "طيب"])[1], ms: 700, sec: 2 }); const was = W.S.louder, s = call(W, "فريدة نادي على كريم بصوت عالي", 1900, -30, { sure: true }); await W.run(7000); const l = EXACT.exec(W.G.turns.slice(-1)[0].all || "");
  ok(l && l[1] === "يا كريم! يا كريم! يلا هنا، عايزينك!", "her line, alone: " + W.G.turns.map((t) => t.all).join(" | ")); same([W.S.shouts, W.S.louder, W.G.turns.every((t) => EXACT.test(t.all))], [1, was, true], "one call"); ok(W.aloud(s.to).n > 0, "heard");
  W.say("مجاش، نادي عليه تاني", 1400, -30); await W.run(6500); const m = EXACT.exec(W.G.turns.slice(-1)[0].all || ""); ok(m && /^يا كريم! يا كريم! يا كريم! كلنا/.test(m[1]), "again, another way: " + (W.G.turns.slice(-1)[0].all)); W.say("طب والجو عامل إيه بكرة", 1500, -30); await W.run(6500); ok(!/كريم/.test(W.G.turns.slice(-1)[0].all), "and it is over: " + W.G.turns.slice(-1)[0].all);
}, ["words"]);
it("build 86: a call to somebody while her name isn't sure yet: written, held, heard once it is sure; not her name: nothing", async () => {
  let W = await home(); W.N.again = { name: true, ms: 1500 }; W.G.answer = (q) => ({ words: (EXACT.exec(q) || [0, "طيب"])[1], ms: 500, sec: 2 }); let s = call(W, "فريدة نادي على كريم", 1500); await W.run(8000); ok(W.G.turns.length && W.G.turns.every((t) => EXACT.test(t.all)), "the call: " + W.G.turns.map((t) => t.all).join(" | ")); ok(W.aloud(s.to).n > 0, "heard");
  W = await home(); W.N.again = { name: false, ms: 900 }; W.N.hear = () => ({ text: "فريدة", name: true, sure: false }); W.say("نادي على كريم يا ماما", 1600, -34); await W.run(8000); same([W.aloud().n, W.S.shouts || 0], [0, 0], "said to somebody else");
}, ["words"]);
it("build 86 «ما تعمليش صوت عشان بسجل»: not a word: the talk is over, she starts none for ten minutes, her name brings her back; the next talk doesn't begin with it", async () => {
  const W = await home(); W.G.answer = () => ({ words: "حاضر مش هعمل أي صوت", ms: 900, sec: 2 }); const s = call(W, "فريدة لو سمحتي ما تعمليش صوت عشان بسجل", 2600, -30, { sure: true }); await W.run(7000);
  same([W.S.state, W.S.lastEnd, W.aloud(s.from).n, W.S.hushN], ["idle", "told to be quiet", 0, 1], "silently: " + W.S.tl.slice(-6).join(" ")); ok(/ hush/.test(W.S.tl.join(" ")), "marked"); same(await W.T.hello("(سلمي عليه)", {}), false, "no greeting now");
  await W.run(4 * 60000); same(await W.T.hello("(سلمي عليه)", {}), false, "nor four minutes later"); W.G.answer = () => ({ words: "الساعة تلاتة", ms: 900, sec: 1 }); const c = call(W, "فريدة الساعة كام", 1500, -30, { sure: true }); await W.run(7000); ok(W.aloud(c.to).n > 0, "called: she answers"); ok(W.G.turns.slice(-1)[0].all && !/بسجل/.test(W.G.turns.slice(-1)[0].all), "and what he said before isn't brought up: " + W.G.turns.slice(-1)[0].all); same(W.S.hushTill, 0, "free again");
}, ["words"]);
it("build 86: told to be quiet in the middle of her talk she stops there; after ten minutes she may greet again; «شغلي الكاميرات من غير صوت» is an order", async () => {
  const W = await home(); W.G.answer = () => ({ words: "كان يا ما كان أرنب صغير بيحب الجزر", ms: 700, sec: 9 }); call(W, "فريدة احكيلي حدوتة", 1500, -30, { sure: true }); await W.run(4500); ok(W.S.live && W.S.live.speaking, "telling"); const s = W.say("بس اسكتي بقى", 900, -26); while (W.now < s.to + 1500) await W.run(100); same([W.S.state, W.S.live, W.S.lastEnd], ["idle", null, "told to be quiet"], "over a second and a half after his words: " + W.S.tl.slice(-8).join(" "));
  await W.run(10 * 60000 + 2000); W.G.kick = () => ({ words: "أهلا", ms: 700, sec: 1 }); same(await Promise.race([W.T.hello("(سلمي عليه)", {}), W.run(5000).then(() => "late")]) !== false, true, "ten minutes later she may");
  const Z = await home(); Z.G.answer = () => ({ words: "حاضر", ms: 700, sec: 1 }); call(Z, "فريدة شغلي الكاميرات على التلفزيون من غير صوت", 2500, -30, { sure: true }); await Z.run(7000); ok(Z.S.lastEnd !== "told to be quiet" && Z.aloud().n > 0, "an order, answered");
}, ["words"]);
it("build 86 «اعملي أي صوت» (four times, and four times «لأ»): a merry sound of hers, word for word", async () => {
  const W = await home(); W.G.answer = (q) => ({ words: (EXACT.exec(q) || [0, "طيب"])[1], ms: 700, sec: 2 }); const s = call(W, "فريدة اعملي أي صوت", 1500, -30, { sure: true }); await W.run(7000); const l = EXACT.exec(W.G.turns.slice(-1)[0].all || ""); ok(l && /^(?:أهو|لالا)/.test(l[1]), "asked: " + W.G.turns.slice(-1)[0].all); ok(W.aloud(s.to).n > 0, "heard");
}, ["words"]);
it("build 86: her build's news comes with her answer to a plain hello, once; never with an order, to a child, or on his first words only", async () => {
  let W = news(await home()); call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(9000); same([W.told.length, /اتعلمتي/.test(W.G.turns.map((t) => t.all).join(" "))], [0, false], "a question: not a word of it"); W.say("شكرا يا فريدة", 900, -30); await W.run(6000); same(W.told.length, 0, "nor after it");
  W = news(await home()); call(W, "إزيك يا فريدة", 1300, -30, { sure: true }); await W.run(7000); const l = W.G.turns.slice(-1)[0].all || ""; ok(/^\(ردّي على سلامه[^]*بقيت أنادي على أي حد في البيت: قولولي نادي على ماما»/.test(l.slice(l.indexOf("(ردّي"))) && /إزيك[^\n]*$/.test(l), "with the hello: " + l); same(W.told, ["after a hello"], "told once"); W.say("عاملة إيه", 900, -30); await W.run(6000); ok(!/اتعلمتي/.test(W.G.turns.slice(-1)[0].all || ""), "not again");
  W = news(await play()); call(W, "إزيك يا فريدة", 1300, -30, { sure: true }); await W.run(7000); same([W.told.length, /اتعلمتي/.test(W.G.turns.map((t) => t.all).join(" "))], [0, false], "a child");
  W = news(await home()); call(W, "إزيك يا فريدة شغلي التلفزيون", 2100, -30, { sure: true }); await W.run(7000); same(W.told.length, 0, "a hello with an order: " + (W.G.turns.slice(-1)[0].all || "").slice(-60));
  for (const seen of [false, true]) { W = news(await home()); W.win.FaridaMeet = { asked: () => "", grown: (ms) => seen && ms === 60000 }; call(W, "إزيك يا فريدة", 1300, -30, { sure: true }); await W.run(7000); same(W.told.length, seen ? 1 : 0, "a grown-up she knows was in front: " + seen); }
}, ["words"]);
it("build 86: «stay quiet» on a line she was given (what he types, a game's) is refused once, then she says it; the second time it is let be", async () => {
  let W = await home(); let k = 0; W.G.answer = () => ({ ms: 500, tools: [{ name: "stay_quiet", args: {} }], sec: 0 }); W.G.toolBack = (fr) => { W.back = JSON.stringify(fr); k++; return { words: "العشا جاهز يا حلوين", ms: 500, sec: 1.4 }; }; W.G.kick = () => ({ ms: 500, tools: [{ name: "stay_quiet", args: {} }], sec: 0 });
  ok(W.T.doAct("say", "العشا جاهز يا حلوين") !== false, "taken"); await W.run(9000); ok(/قولي بصوتك دلوقتي على طول: «العشا جاهز يا حلوين»/.test(W.back || ""), "told her line again: " + W.back); ok(W.aloud().n > 0 && k === 1, "heard, " + k);
  W = await home(); k = 0; W.G.kick = W.G.answer = () => ({ ms: 500, tools: [{ name: "stay_quiet", args: {} }], sec: 0 }); W.G.toolBack = () => { k++; return { ms: 300, tools: k < 2 ? [{ name: "stay_quiet", args: {} }] : [], sec: 0 }; }; W.T.doAct("say", "العشا جاهز يا حلوين"); await W.run(20000); same(W.S.tl.filter((x) => / noquiet/.test(x)).length, 1, "refused once, no circle: " + W.S.tl.slice(-10).join(" "));
}, ["words"]);
/** her photo album (album.js), pretended: what was asked of it and done, in W.al */
const album = (W, o) => { o = o || {}; W.al = []; let q = false; W.win.FaridaAlbum = { get asking() { return q; }, asked: (t) => (/وريني الصور/.test(t) ? { show: true } : /امسحي/.test(t) && !q ? { del: true } : q && /أيوه/.test(t) ? { yes: true, bare: true } : null),
  line: (x) => (x.more ? "لو عايزين تمسحوها قولوا امسحيها." : x.show ? "أهي صورنا! دوسوا على أي صورة تكبر." : x.del ? "أمسح الصورة دي؟ قولولي أيوه أو لأ." : "حاضر، بمسحها أهو."), go: (x, by) => { W.al.push([Object.keys(x)[0], by, Math.round(W.now)]); q = !!x.del; return x.yes && o.no ? "ماعرفتش أمسحها، هي لسه مكانها." : ""; } }; return W; };
it("build 86 «وريني الصور», «امسحي الصورة دي», «أيوه»: the tablet does it as her voice begins, once, and she says the true line; what couldn't be done she says too; in a game or in doubt nothing", async () => {
  let W = album(await home()); W.G.answer = (x) => ({ words: (EXACT.exec(x) || [0, "طيب"])[1], ms: 700, sec: 2 }); let s = call(W, "فريدة وريني الصور", 1700, -30, { sure: true }); await W.run(7000); const l = () => (EXACT.exec(W.G.turns.slice(-1)[0].all || "") || [])[1] || W.G.turns.slice(-1)[0].all;
  same([l(), W.al.map((x) => x.slice(0, 2).join())], ["أهي صورنا! دوسوا على أي صورة تكبر.", ["show,voice"]], "shown: " + JSON.stringify(W.al)); ok(W.al[0][2] >= s.to && W.al[0][2] - s.to < 1700 && W.al[0][2] < W.aloud(s.to).first, "as soon as his last word was written, before her voice: " + JSON.stringify([W.al, s.to, W.aloud(s.to).first]));
  W.say("امسحي الصورة دي", 1200, -30); await W.run(6500); same([l(), W.al.length], ["أمسح الصورة دي؟ قولولي أيوه أو لأ.", 2], "she asks first"); const y = W.say("أيوه", 700, -30); await W.run(6500); same([l(), W.al.map((x) => x[0]).join()], ["حاضر، بمسحها أهو.", "show,del,yes"], "and then"); ok(W.al[2][2] >= W.aloud(y.to).first - 200 || W.al[2][2] - y.to > 2000, "it goes with her «حاضر», not before: " + JSON.stringify([W.al[2], y.to, W.aloud(y.to).first])); W.say("الساعة كام دلوقتي", 1300, -30); await W.run(6000); same(W.al.length, 3, "nothing more");
  W = album(await home(), { no: true }); W.G.answer = (x) => ({ words: (EXACT.exec(x) || [0, "طيب"])[1], ms: 600, sec: 1.5 }); W.G.kick = W.G.answer; call(W, "فريدة امسحي الصورة دي", 1700, -30, { sure: true }); await W.run(6500); W.say("أيوه", 700, -30); await W.run(9000); ok(W.G.turns.some((t) => /ماعرفتش أمسحها، هي لسه مكانها/.test(t.all || "")), "not done: she says so: " + W.G.turns.map((t) => t.all).join(" | "));
  W = album(await home()); W.N.again = { name: false, ms: 900 }; W.N.hear = () => ({ text: "فريدة", name: true, sure: false }); W.say("وريني الصور يا ماما", 1500, -34); await W.run(8000); same([W.al.length, W.aloud().n], [0, 0], "nobody called her: nothing opens, nothing is heard");
  W = album(await home()); W.N.again = { name: true, ms: 1500 }; W.G.answer = (x) => ({ words: (EXACT.exec(x) || [0, "وريتك الصور أهي"])[1], ms: 500, sec: 2 }); s = call(W, "فريدة وريني الصور", 1700); await W.run(9000); same(W.al.map((x) => x.slice(0, 2).join()), ["show,voice"], "her name sure a moment later: it opens then, once: " + W.S.tl.join(" ")); ok(W.G.turns.every((t) => EXACT.test(t.all)) && W.aloud(s.to).n > 0, "and she says what is true: " + W.G.turns.map((t) => t.all).join(" | "));
  // «أيوه» in a room where others talk, nobody in front: hers? she asks for the word itself
  W = album(await home({ face: 0 })); W.G.answer = (x) => ({ words: (EXACT.exec(x) || [0, "طيب"])[1], ms: 600, sec: 1.5 }); call(W, "فريدة امسحي الصورة دي", 1700, -30, { sure: true }); await W.run(6500); W.S.noisy = true; W.say("أيوه", 700, -32); await W.run(6500); same([l(), W.al.map((x) => x[0]).join()], ["لو عايزين تمسحوها قولوا امسحيها.", "del,more"], "somebody's yes in a loud room");
}, ["words"]);
it("build 86, a voice that hears by itself: «اسكتي» and no more = quiet; «اسكتي… لأ استني، قوليلي الساعة كام» is answered; what she had begun to say is heard then", async () => {
  let W = await home(); W.G.answer = () => ({ words: "حاضر مش هتكلم", ms: 700, sec: 2 }); let s = call(W, "فريدة اسكتي شوية", 1300, -30, { sure: true }); await W.run(8000); same([W.S.lastEnd, W.aloud(s.to).n], ["told to be quiet", 0], "quiet, unheard: " + W.S.tl.slice(-8).join(" | "));
  W = await home(); W.G.answer = () => ({ words: "الساعة تلاتة ونص", ms: 700, sec: 2 }); s = call(W, "فريدة اسكتي لا استني قوليلي الساعة كام دلوقتي", 4200, -30, { sure: true }); await W.run(9000); ok(W.S.lastEnd !== "told to be quiet" && W.aloud(s.to).n > 0, "answered: " + W.S.tl.slice(-8).join(" | "));
}, ["sound"]);
it("build 86: silent, «وريني الصور»: the album comes and the line is written, nobody is asked", async () => {
  const W = album(await home()); W.win.Shush = { silent: true, on() {}, off() {}, since: 1 }; await W.run(3000); const a = (W.asks || []).length; await W.T.writeTalk("فريدة وريني الصور", true); await W.run(1500); same([W.al.map((x) => x[0]).join(), (W.asks || []).length - a, W.aloud().n], ["show", 0, 0], "done, unasked, without a sound"); ok(/her album/.test(W.S.logs.slice(-4).join(" | ")), W.S.logs.slice(-4).join(" | "));
}, ["words"]);
it("build 86: silent, «نادي على كريم» / «اعملي صوت»: a line says how her voice comes back, nobody is asked; «اسكتي»: nothing at all", async () => {
  const W = await home(); W.win.Shush = { silent: true, on() {}, off() {}, since: 1 }; await W.run(3000); const said = async (t) => { const n = W.S.logs.length, a = (W.asks || []).length; await W.T.writeTalk(t, true); await W.run(1500); return [W.S.logs.slice(-3).join(" | "), (W.asks || []).length - a, n]; };
  let r = await said("فريدة نادي على كريم"); ok(/her voice was asked for/.test(r[0]) && r[1] === 0, "a call: " + r); r = await said("فريدة اعملي صوت"); ok(/her voice was asked for/.test(r[0]) && r[1] === 0, "a sound: " + r); r = await said("اسكتي"); ok(/told to be quiet/.test(r[0]) && r[1] === 0, "quiet: " + r); same(W.aloud().n, 0, "not a sound"); ok(W.S.hushTill > W.now + 9 * 60000 && W.S.hushN === 1, "nor does she begin one: " + (W.S.hushTill - W.now)); W.win.Shush.silent = false; same(await W.T.hello("(سلمي عليه)", {}), false, "her voice is back, and she waits all the same"); W.T.unhush(); same(W.S.hushTill, 0, "his double tap on her face takes it off");
}, ["words"]);

// ---- build 87: a room with children in it (Dec 23, his real talks: thirty times she stood still in the middle of a word for a noise nobody had said a word in, ten of them for 4-10 s;
//      an ask with a noise behind it waited 3-8 s). All in bursts, as children are: a noise of its own each time, short breaths between
const KID = (W, from, to, db, o) => { o = o || {}; let at = from, k = o.k || 0; const l = []; while (at < to) { const d = [420, 900, 300, 1250, 650, 380, 1100][k % 7], s = { text: "", from: at, to: Math.min(to, at + d), db: db + [0, 2, -2, 1, -3, 3, -1][k % 7], who: "kid" }; W.segs.push(s); l.push(s); at += d + [250, 480, 180, 620, 300, 420, 150][k % 7]; k++; } return l; };
/** how long she stood still each time (ms), from the moment her voice stopped */
const stills = async (W, ms) => { const l = []; let t = 0; const end = W.now + ms; while (W.now < end) { await W.run(20); if (W.S.paused && !W.S.soft) { if (!t) t = W.now; } else if (t) { l.push(W.now - t); t = 0; } } if (t) l.push(W.now - t); return l; };
const STORY = { words: "كان يا ما كان، كان فيه أرنوب صغير عايش في الغابة", ms: 900, sec: 22 };
it("build 87: children make a noise over her story, in bursts: she stands still for as long as a word takes to be written and no longer, goes on from the same word, and the same noise doesn't stop her again and again", async () => {
  for (const [db, cap] of [[-28, 1750], [-36, 2400]]) for (const slow of [0, 1, 2]) {
    const W = await home(); W.G.answer = () => STORY; if (slow === 1) W.G.penMs = 1700; if (slow === 2) W.G.hintMs = 1250;
    const s = call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(2500); KID(W, W.now + 60, W.now + 15000, db, { k: slow });
    const l = await stills(W, 20000), all = l.reduce((a, b) => a + b, 0); ok(!l.length || Math.max(...l) <= cap, "she stands still " + l + " (" + [db, slow] + ")"); ok(l.length <= 3 && all <= 5200, "in all " + l + " (" + [db, slow] + "): " + W.S.tl.slice(-20).join(" "));
    await W.run(9000); same([W.G.turns.length, W.aloud(s.to).ids.length], [1, 1], "nobody was asked anything, one story, to its end (" + [db, slow] + ")"); ok(W.heardAloud.filter((x) => x.t1 > x.t0).reduce((a, x) => a + (x.t1 - x.t0), 0) > 21000, "all of it");
  }
}, ["words"]);
it("build 87: the piece of a noise that was closed at a breath goes on: what he says into it is written, she stops and he is answered", async () => {
  for (const at of [1900, 2600, 3600, 5200]) {
    const W = await home(); W.G.answer = (q) => (/حكاية/.test(q) ? STORY : { words: "الساعة تلاتة", ms: 800, sec: 1 }); const s = call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(2500); const t = W.now; KID(W, t + 60, t + 9000, -29);
    await W.run(at); const q = W.say("استني الساعة كام دلوقتي", 1900, -22, { over: true }); await W.run(1900 + 6000); ok(W.G.turns.some((x) => /الساعة كام دلوقتي$/.test(x.text)), "asked (" + at + "): " + JSON.stringify(W.G.turns.map((x) => x.text)) + " " + W.S.tl.slice(-16).join(" "));
    ok(W.heardAloud.some((x) => x.t0 > q.to && x.t1 > x.t0 && x.tag > 1), "and answered (" + at + ")");
  }
}, ["words"]);
it("build 87: a noise in bursts right behind his words: she is asked once, with all of them, and answers while it goes on", async () => {
  for (const db of [-38, -29, -26]) for (const gap of [120, 420, 800]) {
    const W = await home(); W.G.answer = () => ({ words: "باريس يا جميل", ms: 1100, sec: 2 }); call(W, "فريدة ازيك", 1000, -30, { sure: true }); await W.run(8000); const n = W.G.turns.length, q = W.say("قوليلي عاصمة فرنسا", 1500, -30); KID(W, q.to + gap, q.to + gap + 9000, db);
    await W.run(1500 + 6500); const l = W.G.turns.slice(n).map((x) => x.text), a = W.aloud(q.to); same(l, ["قوليلي عاصمة فرنسا"], "asked (" + [db, gap] + ")"); ok(a.n > 0 && a.first - q.to < 4600, "answered in " + (a.first - q.to) + " (" + [db, gap] + "): " + W.S.tl.slice(-14).join(" "));
  }
}, ["words"]);
it("build 87: what he asked is known and a noise is taken for nothing behind it: it is asked, never dropped with the noise", async () => {
  const W = await home(); W.G.answer = (q) => (/حكاية/.test(q) ? STORY : { words: "أهو", ms: 900, sec: 1 }); const s = call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(2000);
  const q = W.say("طب والقطة فين", 900, -26, { over: true }); KID(W, q.to + 200, q.to + 7000, -29); await W.run(900 + 6500); ok(W.G.turns.some((x) => /القطة فين$/.test(x.text)), "asked: " + JSON.stringify(W.G.turns.map((x) => x.text)) + " " + W.S.tl.slice(-14).join(" ")); ok(W.heardAloud.some((x) => x.t0 > q.to && x.tag > 1 && x.t1 > x.t0), "and answered");
}, ["words"]);
it("build 87: a noise that was on before she began doesn't stop her at her first word; words that weren't said to her don't leave her standing still", async () => {
  let W = await home(); W.G.answer = () => ({ words: "الجو حلو النهارده يا جميل", ms: 1500, sec: 4 }); let s = call(W, "فريدة الجو عامل ايه", 1500, -30, { sure: true }); W.segs.push({ text: "", from: s.to + 900, to: s.to + 9000, db: -34, who: "kid", flat: 1 }); await W.run(1500 + 3500); const f = W.aloud(s.to).first; ok(f > 0, "she answers: " + W.S.tl.join(" ")); const l = await stills(W, 4000); ok(!l.length || l[0] <= 1750, "stands still " + l);
  W = await home({ face: 0 }); W.G.answer = () => STORY; s = call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(1500); W.S.noisy = true; W.S.loose = 5;
  W.say("هات المفتاح من فوق الترابيزة", 1800, -32, { over: true }); const p = await stills(W, 9000); ok((p.length || W.S.tl.some((x) => / low$/.test(x))) && p.every((x) => x < 4500) && !W.S.paused, "she gave way to others' words (silent or softer) and goes on by herself: " + p + " " + W.S.tl.slice(-12).join(" ")); same(W.G.turns.length, 1, "nothing was asked with them");
}, ["words"]);
it("build 87: his words of a moment ago, in the same burst as the noise that goes on, aren't sent and asked a second time", async () => {
  const W = await home(); W.G.answer = () => ({ words: "باريس", ms: 1700, sec: 3 }); call(W, "فريدة ازيك", 1000, -30, { sure: true }); await W.run(8000); const n = W.G.turns.length, q = W.say("قوليلي عاصمة فرنسا", 1500, -30); W.segs.push({ text: "", from: q.to - 40, to: q.to + 12000, db: -30, who: "kid", flat: 1 }); await W.run(1500 + 9000);
  same(W.G.turns.slice(n).map((x) => x.text), ["قوليلي عاصمة فرنسا"], "once: " + W.S.tl.slice(-14).join(" ")); ok(W.aloud(q.to).n > 0, "answered");
}, ["words"]);
it("build 87: final words that only say less than she was asked with aren't asked again; what the house is to do is", async () => {
  let W = await home(); W.G.answer = () => ({ words: "الساعة تلاتة ونص", ms: 1500, sec: 1.5 }); W.G.pen = (t) => t.replace(/ دلوقتي$/, ""); W.G.penMs = 900; call(W, "فريدة الساعة كام دلوقتي", 1700, -30, { sure: true }); await W.run(9000); ok(W.G.turns.length === 1, "one ask: " + JSON.stringify(W.G.turns.map((x) => x.text))); same(W.aloud().ids.length, 1, "one answer");
  W = await home(); W.G.answer = (q) => ({ ms: 1200, sec: 0, tools: [{ name: "send_command", args: { command: q } }] }); W.G.pen = (t) => t.replace(/ بكرة$/, ""); W.G.penMs = 900; call(W, "فريدة شغلي المروحة بكرة", 1700, -30, { sure: true }); await W.run(9000); const c = W.N.posts.filter((p) => /farida\/cmd/.test(p.u)).map((p) => p.body.text); ok(c.length && c.every((t) => /شغلي المروحة$/.test(t)), "the house gets his final words: " + JSON.stringify(c));
}, ["words"]);

it("build 87 (Fable): a child across the room whose words are written slowly: «شغلي المروحة … بس بعد ساعة» reaches the house whole, never its second half alone", async () => {
  for (const h of [600, 1500, 2500]) for (const noise of [0, 1]) {
    const W = await home({ echo: -60 }); W.G.hintMs = h; W.G.answer = (q) => ({ ms: 700, sec: 0, tools: [{ name: "send_command", args: { command: q } }] }); W.G.toolBack = () => ({ words: "حاضر", ms: 500, sec: 1 });
    const s = call(W, "فريدة شغلي المروحة", 1500, -38, { sure: true }); W.say("بس بعد ساعة", 1100, -38, { from: s.to + 700, to: s.to + 1800 }); if (noise) KID(W, s.to + 1900, s.to + 9000, -40); await W.run(14000);
    const l = W.G.turns.map((x) => x.text); ok(/شغلي المروحة بس بعد ساعة$/.test(l[l.length - 1]), "asked with all of it (" + [h, noise] + "): " + JSON.stringify(l) + " " + W.S.tl.join(" "));
  }
}, ["words"]);
it("build 87 (Fable): somebody taken for a noise because his words came late counts for no false stop: the next one isn't made to speak louder", async () => {
  const W = await home(); W.G.answer = (q) => (/حكاية/.test(q) ? STORY : { words: "أهو", ms: 900, sec: 14 }); const s = call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(1500);
  W.G.hintMs = 2100; const q = W.say("طب والقطة راحت فين", 1500, -26, { over: true }); await W.run(1500 + 5000); ok(W.G.turns.some((x) => /القطة راحت فين$/.test(x.text)), "asked: " + JSON.stringify(W.G.turns.map((x) => x.text)) + " " + W.S.tl.slice(-12).join(" ")); same([W.S.falseAt.length, W.S.humAt], [0, 0], "no false stop is remembered");
}, ["words"]);

// ---- build 93 (Dec 24: «عايز sound effects كتير مع حركات الوشوش»): her sound effects in the room, played by the real sfx.js. None of them is ever somebody's voice, and whoever speaks is heard as if
//      they weren't there: they are gone the moment he speaks to her
const din = async (W, X, sec) => { const go = X.play("engine", { loop: true }), t = W.now; for (const id of ["bark", "horn", "bonk", "thunder", "meow", "clap1", "skid"]) { X.play(id, {}); await W.run(sec * 1000 / 7); } go.stop(); await W.run(900); return t; };
// ---- build 94 (Dec 24, 13:39: a fish and a hen asked for on the screen, moving; her voice refused the hen for a minute and a half): what is asked for by its name her own pen draws, on the tablet
/** her pen, made up: W.drew = [[its names, when]…]; the words and what she can draw are the real ones */
function pen(W, o) {
  const A = require("path").join(__dirname, "../app/src/main/assets/"); for (const f of ["living", "what-w", "what", "living-ways", "living-more", "living-hand", "adds-w", "living-add", "living-ask"]) require("vm").runInContext(require("fs").readFileSync(A + f + ".js", "utf8"), W.win, { filename: f + ".js" });
  W.drew = []; W.there = false; W.room1 = true; W.win.FaridaUI = { mode: "face", show(m) { W.later(() => { if (this.mode !== m) W.shown = (W.shown || 0) + 1; this.mode = m; }, 450); }, go() {} }; W.win.Ink = Object.assign({ busy: () => false, can: () => W.room1 && W.win.FaridaUI.mode === "face", there: () => W.there, wish: (q) => { W.wish = q; W.drew.push([q.names.join(" ") + (q.put ? "!" : ""), W.now]); W.there = true; return o && o.none ? "" : "أهو"; } }); return W;
}
const drewNote = (t) => (/بترسمي دلوقتي بقلمك على الشاشة قدامه: ([^،]+)، وأول/.exec(t || "") || [0, ""])[1];
it("build 94 «ارسميلي قطة وكلب»: her pen draws them at once and once, her voice is told so before his words and only talks; a drawing of hers asked for by Google itself isn't drawn over it", async () => {
  const W = pen(await home()); let k = 0; W.G.answer = () => (++k === 1 ? { ms: 700, tools: [{ name: "draw", args: { add: "cat" } }], sec: 0 } : { words: "أهي القطة", ms: 600, sec: 1.2 }); const n0 = W.S.tl.length; let s = call(W, "فريدة ارسميلي قطة وكلب", 1700, -30, { sure: true }); await W.run(7000);
  same(W.drew.map((x) => x[0]), ["cat dog"], "both, once"); ok(W.drew[0][1] - s.to < (words() ? 2600 : 3600), "begun " + (W.drew[0][1] - s.to) + " ms after his last word"); if (words()) same(drewNote(W.G.turns[0].all), "قطة وكلب", "told before his words: " + W.G.turns[0].all.slice(0, 160)); ok(W.aloud(s.to).n > 0, "she says something with it"); ok(W.S.tl.some((x) => / draw$/.test(x)), "its mark: " + W.S.tl.slice(n0).join("|")); ok(W.S.tl.some((x) => / noextra$/.test(x)), "Google's own draw is answered: it is being drawn");
  W.G.answer = () => ({ words: "حاضر", ms: 600, sec: 1 }); W.say("وكمان فيل", 900, -30); await W.run(6000); same(W.drew.map((x) => x[0]), ["cat dog", "elephant"], "«وكمان فيل»: the elephant alone"); W.say("تاني", 500, -30); await W.run(6000); same(W.drew.length, 3, "«تاني»: once more"); W.say("هو الفيل بياكل إيه", 1300, -30); await W.run(6000); same(W.drew.length, 3, "a question about it draws nothing"); if (words()) same(drewNote(W.G.turns.slice(-1)[0].all), "", "and is only his words");
}, ["words"]);
it("build 94 «كمّلي إنتي الرسمة»: her pen goes on with it at once and once, and chooses by itself; «كمان» = more of it; with no drawing there it is only her voice's", async () => {
  const W = pen(await home()); let k = 0; W.there = true; W.G.answer = () => (++k === 1 ? { ms: 700, tools: [{ name: "draw", args: { add: "house beside", where: "beside" } }], sec: 0 } : { words: "بكمّلها أهو", ms: 600, sec: 1 }); let s = call(W, "فريدة كمّلي إنتي الرسمة", 1700, -30, { sure: true }); await W.run(7000);
  same([W.drew.length, W.wish && W.wish.free, W.wish && W.wish.names.length], [1, "on", 0], "once, chosen by her pen"); ok(W.drew[0][1] - s.to < 2600, "begun " + (W.drew[0][1] - s.to) + " ms after his last word"); ok(/بتكمّلي رسمته دلوقتي/.test(W.G.turns[0].all), "told before his words"); ok(W.aloud(s.to).n > 0, "she says something with it");
  W.G.answer = () => ({ words: "حاضر", ms: 600, sec: 1 }); W.say("كمان", 500, -30); await W.run(6000); same([W.drew.length, W.wish.free], [2, "on"], "«كمان»"); const V = pen(await home()); G0(V); V.there = false; call(V, "فريدة كمّلي إنتي الرسمة", 1700, -30, { sure: true }); await V.run(6000); same([V.drew.length, V.aloud().n > 0], [0, true], "no drawing there");
}, ["words"]);
it("build 94: his words come early and then whole: what the whole ones add is drawn too, nothing twice; a clock on her screen gives way; nothing can be drawn now = her voice alone, and a pen that finds no place is told of", async () => {
  let W = pen(await home()); G0(W); W.win.FaridaUI.mode = "clock"; call(W, "فريدة ارسميلي قطة", 1300, -30, { sure: true }); await W.run(1300 + 900); W.say("ومعاها كلب", 800, -30); await W.run(8000); same(W.drew.map((x) => x[0]).join(" ").split(" ").sort(), ["cat", "dog"], "a cat and a dog: " + JSON.stringify(W.drew)); same([W.win.FaridaUI.mode, W.shown], ["face", 1], "her face is back for it");
  W = pen(await home()); G0(W); W.room1 = false; call(W, "فريدة ارسميلي قطة", 1300, -30, { sure: true }); await W.run(6000); same([W.drew.length, drewNote(W.G.turns[0].all)], [0, ""], "a game is on: his words go as before"); ok(W.aloud().n > 0, "answered");
  W = pen(await home(), { none: true }); G0(W); call(W, "فريدة ارسميلي قطة", 1300, -30, { sure: true }); await W.run(9000); same(texts(W.G.voices[0]).filter((t) => /مالهوش مكان على الشاشة/.test(t)).length, 1, "no place: she says so, once");
}, ["words"]);
it("build 99: how stars and X's are given: from his phone, word for word, with no tool; how many there are: counted on the board; in a drawing or a game the same words are theirs", async () => {
  let W = pen(await home()); G0(W); W.win.FaridaBoard = { v: { star: 3, x: 1, name: "Kid", items: [{ why: "سر" }] } }; call(W, "فريدة إزيك", 900, -30, { sure: true }); await W.run(6000); let n = W.G.turns.length; W.say("ازاي أزود نجوم أو إكسات", 1500, -28); await W.run(8000);
  let l = W.G.turns.slice(n); same(l.length, 1, "asked once: " + l.map((t) => t.text).join(" | ")); ok(/الجملة دي زي ما هي/.test(l[0].text) && /من برنامجي على الموبايل بس: كلمني هناك وقول لي ادي نجمة عشان كذا، أو من تاب فريدة، لوحة النجوم/.test(l[0].text), "the truth, to be said as it is: " + l[0].text); same(W.S.tl.filter((x) => /how-/.test(x)).map((x) => x.split(" ")[1]), ["how-how"], "marked once"); ok(!W.S.tl.some((x) => /tool-/.test(x)), "no tool");
  n = W.G.turns.length; W.say("طب هي عندها كام نجمة", 1300, -28); await W.run(8000); l = W.G.turns.slice(n); ok(l.length === 1 && /تلات نجوم وإكس واحد/.test(l[0].text) && !/Kid|سر/.test(l[0].text), "the count, and only the count: " + l.map((t) => t.text).join(" | "));
  n = W.G.turns.length; W.say("قوليلي حاجة حلوة أديها عليها نجمة", 1700, -28); await W.run(8000); l = W.G.turns.slice(n); ok(l.length === 1 && !/الجملة دي زي ما هي/.test(l[0].text), "said to her as ever: " + l.map((t) => t.text).join(" | "));
}, ["words"]);
it("build 94: while her name isn't sure nothing is drawn and the clock stays; sure = drawn; not her name = nothing at all; and what one of her moves shows stays her move", async () => {
  let W = pen(await home()); G0(W); call(W, "فريدة إزيك", 900, -30, { sure: true }); await W.run(5000); W.win.FaridaUI.mode = "clock"; W.S.doubt = true; W.S.sureBy = ""; W.say("ارسميلي بيت", 1000, -30); await W.run(3300); same([W.drew.length, W.win.FaridaUI.mode, !!(W.S.cur && W.S.cur.toDraw)], [0, "clock", true], "in doubt it waits"); W.T.sure("nas"); await W.run(1500); same([W.drew.map((x) => x[0]), W.win.FaridaUI.mode], [["house"], "face"], "her name after all: drawn");
  W = pen(await home()); G0(W); W.win.FaridaUI.mode = "clock"; W.N.again = { name: false, ms: 900 }; W.N.hear = () => ({ text: "فريدة", name: true, sure: false }); W.say("ارسميلي بيت يا بابا", 1500, -34); await W.run(8000); same([W.drew.length, W.win.FaridaUI.mode, W.aloud().n], [0, "clock", 0], "said to somebody else");
}, ["words"]);
const DREW = () => ({ text: "(دي رسمة رسمها بصباعه على شاشتك دلوقتي. افتكري إنه رسم ده.)\n\nيا فريدة، بصي رسمت إيه! هي إيه الرسمة دي، وإيه رأيك فيها؟", img: { data: "QUJD", mime: "image/jpeg" }, again: ["يا فريدة، بصي على رسمتي! إيه رأيك فيها؟"] });
const PIC = (t) => t && t.img && /رسمها بصباعه/.test(t.all) && /بصي رسمت إيه/.test(t.text);
it("build 94: a talk that a drawing opens begins with the drawing: the picture and its words are the first thing she is asked, and nothing before; what waited for her comes after", async () => {
  const W = await home(); W.G.answer = () => ({ words: "الله، ده بيت", ms: 1600, sec: 1.4 }); W.S.onWake.push({ kick: "(البيت رد: النور اتطفى)", key: "x", at: W.now }); const t0 = W.now; W.T.open(null, DREW(), "ink"); await W.run(4500);
  const v = W.G.voices.find((x) => W.G.turns[0] && W.G.turns[0].ws === x); ok(PIC(W.G.turns[0]), "her first turn is the drawing: " + JSON.stringify(W.G.turns.map((t) => [!!t.img, t.all.slice(0, 40)]))); ok(W.G.turns[0].at - t0 < 1500, "at once: " + (W.G.turns[0].at - t0) + " ms"); ok(!texts(v).slice(0, texts(v).findIndex((t) => /رسمها بصباعه/.test(t))).some((t) => /النور|استني/.test(t)), "nothing before it: " + JSON.stringify(texts(v).map((t) => t.slice(0, 40)))); const a = W.aloud(t0); ok(a.ids.length === 1 && a.first - t0 < 4000, "her voice " + (a.first - t0) + " ms after it opened, once: " + JSON.stringify(a)); await W.run(5000); ok(texts(v).some((t) => /النور اتطفى/.test(t)), "what waited comes after it");
}, ["words"]);
it("build 94: the line breaks before she has answered a drawing: the new one gets the picture again; an empty turn is asked again about it", async () => {
  let W = await home(), k = 0; W.G.answer = (t, ws) => { if (++k === 1) { W.later(() => ws.drop(1011, "internal"), 300); return { silent: 1, wrote: "" }; } return { words: "ده بيت", ms: 900, sec: 1 }; }; W.T.open(null, DREW(), "ink"); await W.run(8000); same(W.G.turns.map((t) => [!!t.img, /رسمها بصباعه/.test(t.all), /بصي على رسمتي/.test(t.all)]), [[true, true, false], [true, false, true]], "twice, each time with the picture, the second time in other words (the very same ones break the line again): " + JSON.stringify(W.G.turns.map((t) => [!!t.img, t.all.slice(0, 60)]))); ok(W.G.turns[1].ws !== W.G.turns[0].ws && W.aloud().ids.length === 1, "on a new line, answered once");
  W = await home(); k = 0; G0(W); call(W, "فريدة إزيك", 900, -30, { sure: true }); await W.run(5000); k = 0; W.G.answer = () => (++k === 1 ? { silent: 1, wrote: "" } : { words: "ده بيت", ms: 900, sec: 1 }); const n0 = W.G.turns.length, D = DREW(); W.S.live.sendImage(D.img.data, D.img.mime); W.S.live.sayWhenFree(D.text, "ink", { again: D.again }); await W.run(6000); const l = W.G.turns.slice(n0); same(l.map((t) => [!!t.img, /بصي على رسمتي/.test(t.all)]), [[true, false], [false, true]], "in a talk that is open: with the picture, and once more in other words: " + JSON.stringify(l.map((t) => t.all.slice(0, 50)))); ok(W.aloud(l[1].at).ids.length === 1, "she answers");
}, ["words"]);
it("build 94 (Dec 24, 13:07): what she was asked to keep is known in the next talk whoever is in front, for a day; an ordinary talk leaves nothing; «انسي الكلام ده» takes it back", async () => {
  const W = await home(); require("vm").runInContext(require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets/taught.js"), "utf8"), W.win, { filename: "taught.js" }); W.G.answer = () => ({ words: "حاضر هقول أحمد", ms: 600, sec: 1 }); const sentOf = (n) => { const x = W.G.turns.slice(n)[0]; return x ? (x.ws.sent.map((q) => JSON.stringify(q.m)).join(" ") + x.all) : ""; };
  call(W, "فريدة لما حد يسألك مين أحسن لاعب قولي أحمد", 2600, -30, { sure: true }); await W.run(9000); await W.run(26000); ok(W.S.state === "idle", "over"); W.win.Mind.whoIds = () => ["p2"]; let at = W.G.turns.length; call(W, "فريدة مين أحسن لاعب", 1400, -30, { sure: true }); await W.run(6000); let t = sentOf(at); ok(/حاجات اتعلمتيها في كلام فات/.test(t) && /لما حد يسألك مين أحسن لاعب قولي أحمد/.test(t) && !/خلصتوا كلام/.test(t), "somebody else asks: she knows it");
  await W.run(30000); at = W.G.turns.length; call(W, "فريدة انسي الكلام ده", 1300, -30, { sure: true }); await W.run(9000); await W.run(26000); at = W.G.turns.length; call(W, "فريدة الساعة كام", 1300, -30, { sure: true }); await W.run(6000); ok(!/حاجات اتعلمتيها/.test(sentOf(at)), "taken back");
  W.S.sureBy = ""; const K = W.win.FaridaTaught, keep = K.keep; let n = 0; K.keep = (...a) => { n++; return keep(...a); }; await W.run(30000); n = 0; call(W, "فريدة لما حد يسألك مين أحسن لاعب قولي حد تاني", 2600, -30, { sure: true }); await W.run(7000); ok(W.S.state === "open", "a talk is on"); W.S.sureBy = "trust"; await W.run(40000); same([W.S.state, n], ["idle", 0], "a talk nobody was sure of teaches her nothing");
});
it("build 93: an engine, a dog, bangs of her own in an open talk are nobody: no turn, nothing sent, nothing asked", async () => {
  const W = await home(), X = W.effects(-46); G0(W); const s = call(W, "فريدة الساعة كام", 1500); await W.run(5200); ok(W.aloud(s.to).n > 0, "a talk is on"); W.S.lastAct = W.now; const q = [over(W).length, W.G.turns.length], n = X.n; await din(W, X, 8);
  ok(X.n >= n + 8, "they sound: " + (X.n - n)); same([over(W).length, W.G.turns.length], q, "nobody spoke"); ok(!W.S.tl.some((x) => /gripe|not-her/.test(x)), "nothing is held against anybody: " + W.S.tl.join(" "));
});
it("build 93: what he says over them is heard whole, and they are gone while he speaks", async () => {
  const W = await home(), X = W.effects(-44); G0(W); const s0 = call(W, "فريدة إزيك", 1300); await W.run(5200); ok(W.aloud(s0.to).n > 0, "a talk is on"); const go = X.play("engine", { loop: true }); await W.run(1500); const lv = [];
  const s = W.say("طب احكيلي عن القمر", 1700, -32); await W.run(500); const t0 = W.now; while (W.now < s.to) { await W.run(60); lv.push(go.dead ? -99 : W.T.air()); } ok(lv.filter((x) => x === "his").length >= lv.length - 2, "silent while he speaks: " + lv.join(" ")); await W.run(6000); ok(over(W).some((x) => /احكيلي عن القمر$/.test(x.text)), "all his words: " + JSON.stringify(over(W).map((x) => x.text))); ok(W.aloud(s.to).n > 0 && W.aloud(s.to).first - s.to < 3600, "answered as ever: " + (W.aloud(s.to).first - s.to)); go.stop();
});
it("build 93: with nobody talking to her they wake nothing: no talk, next to nothing asked of her ears at home; her name over them opens one", async () => {
  const W = await home(), X = W.effects(-46); G0(W); W.N.hear = () => ({ text: "", name: false }); const a = () => W.N.asked.filter((x) => /farida\/hear/.test(x.u)).length, a0 = a(); await din(W, X, 12); ok(a() - a0 <= 1 && W.S.state === "idle", "asked " + (a() - a0) + ", " + W.S.state);
  const go = X.play("engine", { loop: true }); await W.run(1500); const s = call(W, "فريدة تعالي", 1300, -31, { sure: true }); await W.run(5000); ok(W.S.state === "open" || W.aloud(s.to).n > 0, "called over an engine of her own: " + W.S.state); ok(W.aloud(s.to).n > 0 && W.aloud(s.to).first - s.to < 4500, "she answers: " + (W.aloud(s.to).first - s.to)); go.stop();
});
it("build 93: over her own voice they are soft and stop nothing", async () => {
  const W = await home(), X = W.effects(-42); W.G.answer = () => ({ words: "كان يا ما كان قطة صغيرة", ms: 6000, sec: 9 }); const s = call(W, "فريدة احكيلي حكاية", 1500, -30, { sure: true }); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(500); const n = W.S.falseAt ? W.S.falseAt.length : 0, b = W.S.tl.filter((x) => /cut-|hum/.test(x)).length; const go = X.play("train", { loop: true }); await W.run(300); ok(W.T.air() === "hers", "under her voice: " + W.T.air()); X.play("trainwhistle", {}); await W.run(3500); ok(W.S.tl.filter((x) => /cut-|hum/.test(x)).length === b, "her story goes on: " + W.S.tl.slice(-8).join(" ")); go.stop();
});
it("build 93: a soft or a far voice isn't lost over a car that a child has drawn: her name in the room, and his words in a talk", async () => {
  for (const [db, v] of [[-60, -43], [-54, -42]]) {   // (how loud a usual one comes back · how loud he is; the room is at -62)
    const W = await home(), X = W.effects(db); G0(W); const go = X.play("engine", { loop: true }); await W.run(3500); const a0 = W.N.asked.filter((x) => /farida\/hear/.test(x.u)).length; const s = call(W, "فريدة تعالي هنا", 1500, v, { sure: true }); await W.run(6500);
    ok(W.N.asked.filter((x) => /farida\/hear/.test(x.u)).length > a0, v + " over " + db + ": her ears at home are asked (boost " + W.win.Ears.boost + ")"); ok(W.aloud(s.to).n > 0, v + " over " + db + ": called, she answers: " + W.S.state);
    const s2 = W.say("احكيلي عن الفيل الصغير", 1700, v); await W.run(7000); ok(over(W).some((x) => /احكيلي عن الفيل الصغير$/.test(x.text)), v + " over " + db + ": his words: " + JSON.stringify(over(W).map((x) => x.text)) + " " + W.S.tl.join(" ")); ok(W.aloud(s2.to).n > 0, "answered"); go.stop();
  }
});
it("build 93: a speaker so loud in her ears that she takes a sound of hers for a voice: she finds it out, learns it and plays them softer; his voice is never taken for one of them", async () => {
  const back = (db) => db + 22.2, K = (X) => (X.K(0, 0) > -90 ? X.K(0, 0) : X.K(1, 0));   // (a usual one is played at -22.2 dB)
  for (const db of [-46, -40, -34, -28]) {
    const W = await home(), X = W.effects(db); G0(W); const s = call(W, "فريدة الساعة كام", 1500); await W.run(5200); ok(W.aloud(s.to).n > 0, "a talk is on"); const b = () => W.S.tl.filter((x) => /^(he|hum)/.test(x)).length; let k = 0, b1 = 0;
    for (let i = 0; i < 14; i++) { if (i === 8) b1 = b(); const h = X.play("engine", { loop: true, fade: .01 }); await W.run(2600); h.stop(); await W.run(1500); W.S.lastAct = W.now; } ok(b() === b1, db + ": after the first ones nobody «speaks» any more: " + b1 + " then " + b() + ", softer by " + X.trim); ok(Math.abs(K(X) - back(db)) < 5, db + ": she knows how much comes back: " + K(X) + ", right is " + back(db)); ok(db < -36 || X.trim < -9, db + ": softer: " + X.trim);
  }
  const W2 = await home(), Y = W2.effects(-46); G0(W2); const s2 = call(W2, "فريدة إزيك", 1300); await W2.run(5200); for (let i = 0; i < 6; i++) { const h = Y.play("engine", { loop: true }); await W2.run(900 + i * 70); W2.say(["قوليلي حاجة عن البحر", "وعن السمك", "طب والقمر", "احكيلي عن القطط", "وبعدين", "وعن الشمس"][i], [1500, 900, 700, 1300, 420, 800][i], -30); await W2.run(6500); h.stop(); await W2.run(400); } ok(Math.abs(K(Y) - back(-46)) < 5, "his words over them are not hers: " + K(Y) + ", right is " + back(-46));
});

// ---- build 101 (he said, Dec 24: «العبي مع … العبا تعليميه تناسب KG2 … و هيا تنطقها وتتعرف عليها لوحدها», «لو جاوبت ١٠ اسئله ٥ عربي و ٥ انجليزي تاخد نجمه … ولو غلطت غلطه واحده … تعيد م الاول»);
// and Dec 25: «… متديهاش hints …», «كل سؤال يبقي ليه وقت اقصي ٦٠ ث», «الاسئله اللي تجاوبها صح تبقي فاخر ال Q», «… بعنيكي و بحركات و اصوات لما تحل صح او غلط»):
// reading with a child in a real talk: her kept sentences, what Google writes of the child, the finger (game-read.js; its judge, its plan and its memory: read_test.js)
const READ_JS = ["read/book.js", "game-read.js"].map((f) => [f, require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets", f), "utf8")]);
async function reading(o) {
  const W = await play(Object.assign({ kept: true }, o)); for (const [f, s] of READ_JS) require("vm").runInContext(s, W.win, { filename: f });
  W.card = null; W.earned = []; W.win.FaridaReadView = { show: (v) => { W.card = v; }, ear: () => {} }; W.win.FaridaBoard = { earn: async (x) => { W.earned.push(x); return (o && o.board) || "added"; } }; W.R = W.win.FaridaRead; W.q = () => (W.F.on === "read" ? W.F.state.q : null);
  W.moves = []; W.win.Fx = { play: (name) => { W.moves.push(name); return true; }, get playing() { return []; }, stop() {} };   // her moves (fx.js): what the game asked of them
  W.open = () => { const q = W.q(); return !!q && q.st === "ask" && !q.step && (!W.R.row || !W.R.row.on()) && W.now - q.at > 400 && !W.S.live.remainingMs; };   // her question is over, it is the child's turn
  W.now1 = () => W.q().l[W.q().i]; W.name = (id) => (id === "me" ? W.child.name : W.R.I[id].k === "w" ? W.R.I[id].w : W.R.I[id].k === "n" ? W.R.numWord(W.R.I[id].n) : W.R.nameOf(id)); return W;
}
/** the child who plays, by her number · how many of these cards have no kept sound of their own yet (her other voice says those) */
const pidOf = (W) => Object.keys(W.R.memory.p)[0], unkept = (W, ids) => ids.filter((id) => id !== "me" && !W.win.FaridaKept.one(W.R.I[id].kept)).length;
const asksCard = (W, ms) => W.until(() => W.open(), ms || 16000), tl = (W, k) => W.S.tl.slice(-(k || 14)).join(" | ");
/** the child answers the question on the card (0.8 s after it), the finger where three are shown: → [how long until she knew, what became of it] */
async function says(W, text, ms, db) {
  await W.run(800); const c = W.now1(), i = W.q().i, n = W.q().n, h = W.q().help, un = W.q().un; if (c.way === "find" && text == null) { await W.until(() => W.q().t0 > 0, 12000); await W.run(200); ok(!!W.R.tap(c.three.indexOf(c.id)), "a finger on it"); return [0, W.q().st]; }
  const s = W.say(text == null ? W.name(c.id) : text, ms || 650, db == null ? -30 : db); await W.until(() => !W.q() || W.q().st !== "ask" || W.q().i !== i || W.q().n !== n || W.q().help !== h || W.q().un !== un || c.way !== "say", 6000); return [W.now - s.to, W.q() ? W.q().st : ""];
}
const hers1 = (W) => W.S.tr.filter((x) => x.r === "she").map((x) => x.t);
const begins = async (W, t, ms) => { call(W, t || "فريدة يلا نلعب حروف وكلمات", ms || 2000); ok(await W.until(() => W.F.on === "read", 9000), "it begins: " + tl(W)); return ok(await asksCard(W, 24000), "her first question: " + (W.q() && W.q().st) + " " + tl(W)); };
it("build 101: ten right answers one after another: at once each time, nothing asked of Google but her first line, a happy move of her face on each, the star on the board of the child in front, «نلعب كمان؟»", async () => {
  const W = await reading(); W.child.nick = "مشمشة"; await begins(W); const g0 = W.G.turns.length, waits = [], ten = W.q().l.map((c) => c.id); ok(EXACT.test(W.asked()) && /عشرين سؤال/.test(W.asked()), "her line, word for word: " + W.asked()); same(ten.filter((id) => /^[es]-/.test(id)).length, 10, "ten English");
  for (let i = 0; i < 20; i++) {
    if (!ok(await asksCard(W), "question " + (i + 1) + ": " + JSON.stringify([W.q() && W.q().st, W.q() && W.q().i]) + " " + tl(W))) return; same(W.q().i, i, "one after another"); await W.run(400); const k = W.card && W.card.clock; ok(k && k.ms === 60000 && W.card.pic === 0 && W.card.dots === 0 && W.card.lit === 0, "its minute is on the card, and nothing that helps: " + JSON.stringify(W.card && [W.card.clock, W.card.pic, W.card.dots]));
    const c = W.now1(), r = await says(W); ok(/yes|won/.test(r[1]), c.id + " «" + W.name(c.id) + "» " + c.way + ": " + r[1] + " " + tl(W)); same(W.card.clock, null, "answered: no clock"); if (c.way === "say") waits.push(r[0]);
  }
  ok(await W.until(() => W.q() && W.q().st === "asked", 14000), "won: " + (W.q() && W.q().st)); same([W.R.S.stars, W.R.S.lost, W.earned.length, W.earned[0] && W.earned[0].game], [1, 0, 1, "read"], "one star"); ok(Math.max(...waits) < 1900 && waits.filter((x) => x < 1600).length >= 19, "she knows it at once: " + waits.join(" "));
  ok(W.G.turns.length - g0 === W.R.S.live && W.R.S.live <= 2 * unkept(W, ten), "her kept sentences, nothing of Google's (but a word that has no kept sound yet): " + [W.G.turns.length - g0, W.R.S.live, unkept(W, ten)]);
  const mv = W.moves.filter((x) => x !== "confetti"); ok(mv.length === 20 && !mv.some((x, i) => i && x === mv[i - 1]) && W.moves.includes("confetti"), "a happy move on each, never the same twice running, and her confetti on the star: " + W.moves);
  await W.run(6000); ok(W.F.state && W.F.state.ask, "she asks for another"); W.say("أيوه", 500, -28); ok(await W.until(() => W.q() && W.q().st === "ask", 9000), "and it begins again: " + (W.q() && W.q().st) + tl(W)); ok(!W.q().l.some((c) => ten.includes(c.id)), "ten others: what she had right is at the end of its queue: " + W.q().l.map((c) => c.id));
}, ["words"]);
/** she plays on till a question that is said aloud (the finger's ones are answered) */
const spoken = async (W, k) => { for (let i = 0; i < 9; i++) { if (!(await asksCard(W))) return null; const c = W.now1(); if (c.way === "say" && (!k || k.test(c.id))) return c; await says(W); } return null; };
it("build 101: one clear mistake: the star flies off, she says the right one once, and ten others begin at once with the missed one second or third; no «غلط», no «قولي ورايا», nothing asked of Google", async () => {
  const W = await reading(); await begins(W); const g0 = W.G.turns.length, c = await spoken(W, /^(?:n|l)-/); ok(c, "a letter or a number"); if (!c) return; const done = W.q().l.slice(0, W.q().i).map((x) => x.id), other = W.R.L[c.id[0]].find((id) => W.R.judge(c, W.name(id), true).r === "clear"), live = W.R.S.live;
  const r = await says(W, W.name(other), 750); same(r[1], "no", c.id + " read as " + other + ": " + tl(W)); same([W.q().lost, W.q().got, W.card.star.lost, W.card.clock, W.card.hit], [1, 0, 1, null, c.id], "the star is gone, the right one shows"); same(W.R.owes(pidOf(W), c.id), 3, "she owes it three right answers");
  ok(await asksCard(W, 22000), "ten others begin by themselves: " + (W.q() && W.q().st) + " " + tl(W)); const l = W.q().l.map((x) => x.id); same([W.q().i, W.q().got, l.length], [0, 0, 20], "from the first question"); ok(l.indexOf(c.id) === 1 || l.indexOf(c.id) === 2, "the missed one second or third: " + l.indexOf(c.id)); ok(!l.some((x) => done.includes(x)), "what she had right is not asked again: " + l.filter((x) => done.includes(x)));
  same([W.R.S.live - live, W.G.turns.length - g0 - W.R.S.live, W.earned.length], [0, 0, 0], "her kept sentences did it all"); ok(!/غلط|ورايا|سوا/.test(W.heardAloud.map((x) => x.text || x.words || "").join(" ")), "never «غلط», never «قولي ورايا»"); ok(W.moves.some((x) => /^(?:sweat|dizzy|surprised)$/.test(x)), "an «oops» of her face: " + W.moves);
}, ["words"]);
it("build 101: a question waits sixty seconds: answered at second 50 it is right, the talk never closed meanwhile, one «مستنياكي يا بطلة» at half of it and not a word about the card", async () => {
  const W = await reading(); await begins(W); const c = await spoken(W, /^(?:n|l|e|s)-/); if (!ok(c, "a question")) return; await W.run(600); const aloud = () => W.S.tl.filter((x) => / aloud$/.test(x)).length, kept = () => W.S.tl.filter((x) => / (?:kept|count)$/.test(x)).length, k = W.card.clock, g0 = W.G.turns.length, a0 = aloud(), k0 = kept(); ok(k && k.ms === 60000 && W.now >= k.t0 && W.now - k.t0 < 2500, "its clock, from the end of her question: " + JSON.stringify(k) + " at " + W.now);
  await W.run(26000); same([W.q().st, W.S.state, aloud() - a0, kept() - k0, W.q().nudged], ["ask", "open", 0, 0, 0], "second 27: she waits, and says nothing"); await W.run(9000); same(W.q().nudged, 1, "half of it: her one word"); ok(W.G.turns.length - g0 <= 1 && (W.G.turns.length === g0 || /مستنياكي يا بطلة/.test(W.asked())), "«مستنياكي يا بطلة»: " + W.asked());
  await W.run(14000); same([W.q().st, W.now1().id, W.S.state, W.card.clock && W.card.clock.t0, W.R.S.lost, W.card.pic], ["ask", c.id, "open", k.t0, 0, 0], "second 50: she waits still, the talk is open, the same clock, nothing more on the card: " + tl(W)); same([aloud() - a0, kept() - k0, W.G.turns.length - g0], [0, 1, 0], "and she said no more than that: the one sentence, in her kept voice (build 104: nothing of it is asked of Google): " + tl(W));
  const r = await says(W); same(r[1], "yes", "right at second 50: " + tl(W)); same([W.card.clock, W.R.S.lost, W.R.S.late], [null, 0, 0], "the clock is gone"); ok(await asksCard(W, 12000), "the next one"); await W.run(600); ok(W.card.clock && W.card.clock.t0 > k.t0 + 50000, "with a minute of its own");
}, ["words"]);
it("build 101: nobody answers: after sixty seconds the star is lost and she says the right one; the second minute of silence ends the game, takes the first mistake back (she walked away), and the talk closes by itself", async () => {
  const W = await reading(); await begins(W); const c = W.now1(), t0 = W.now; same(W.F.waits() >= 75000, true, "the talk is told how long a question may wait: " + W.F.waits()); W.q().nudged = 1;   // (her «مستنياكي» couldn't be said: not a word of hers for a whole minute, and the talk's own 45 s must not close it)
  await W.run(55000); same([W.q().st, W.q().i, W.S.state, W.R.S.wrong], ["ask", 0, "open", 0], "second 55: she waits, the talk is open: " + tl(W));
  ok(await W.until(() => !W.q() || W.q().st === "no", 12000), "the minute is over: " + (W.q() && W.q().st)); ok(W.now - t0 > 58000 && W.now - t0 < 67000, "after sixty seconds: " + (W.now - t0)); same([W.R.S.wrong, W.R.S.late, W.R.S.lost, W.R.S.mute, W.R.owes(pidOf(W), c.id)], [1, 1, 1, 0, 3], "a mistake: the star is lost, the card is owed");
  ok(await W.until(() => !W.q(), 110000), "the game is over: " + JSON.stringify(W.q() && [W.q().st, W.q().i, W.q().mute])); same([W.R.S.mute, W.R.S.late, W.R.owes(pidOf(W), c.id)], [1, 1, 0], "nobody answers: and nothing is owed for it"); ok(await W.until(() => W.S.state === "idle", 60000), "the talk closes: " + W.S.state + " " + tl(W));
}, ["words"]);
it("build 103: «مش عارفة» once = she is waited for, and nothing of the card is said (he said «تحاول تعرف الاجابه»); said again = she is told the right one, and the star is lost; the card comes back second or third", async () => {
  const W = await reading(); await begins(W); const c = await spoken(W, /^(?:n|l|e|s)-/); ok(c, "a question"); if (!c) return; const g0 = W.G.turns.length; let r = await says(W, "مش عارفة", 800); same([r[1], W.q().lost, W.q().gave, W.now1().id, W.card.hit, W.G.turns.slice(g0).filter((x) => !/قولي بصوتك/.test(x.all || x.text || "")).length], ["ask", 0, 1, c.id, "", 0], "once: she is waited for, the card stays, nothing asked of Google but her own line: " + tl(W)); ok(/مستني/.test(W.heardAloud.map((x) => x.text || x.words || "").slice(-1)[0] || "مستني"), "«مستنياكي يا بطلة»");
  await asksCard(W, 9000); r = await says(W, "مش عارفة", 800); same([r[1], W.q().lost, W.card.hit, W.R.owes(pidOf(W), c.id)], ["no", 1, c.id, 3], "said again: told, and owed: " + tl(W));
  ok(await asksCard(W, 22000), "ten others: " + (W.q() && W.q().st) + " " + tl(W)); const l = W.q().l.map((x) => x.id); ok(l.indexOf(c.id) === 1 || l.indexOf(c.id) === 2, "second or third: " + l.indexOf(c.id)); ok(!/أول حرف|بتبدأ|ورايا/.test(W.heardAloud.map((x) => x.text || x.words || "").join(" ")), "no help was said");
}, ["words"]);
it("build 101: a voice and not a word written of it: «ماسمعتش كويس»، twice at the most, then ANOTHER card in its place; the second time running the next one is for the finger; never a mistake, never the card she was shown", async () => {
  const W = await reading(); await begins(W); const c = await spoken(W); ok(c, "a question"); if (!c) return; const pen = W.G.pen; W.G.pen = () => null; W.G.hints = false; const lost = W.q().lost, i = W.q().i, got = W.q().got;
  const mum = async (id) => { for (let k = 0; k < 4; k++) { if (!(await W.until(() => W.open() || (W.q() && W.now1() && W.now1().id !== id), 9000)) || W.now1().id !== id) break; await W.run(700); W.say("مم", 420, -30); await W.run(4200); } };
  await mum(c.id); ok(await asksCard(W, 14000), "asked: " + (W.q() && W.q().st)); const d = W.now1(); same([d.id !== c.id, d.way, W.q().i, W.q().got, W.q().lost, W.R.S.unheard, W.R.S.wrong], [true, "say", i, got, lost, 1, 0], "another one in its place, nothing lost: " + JSON.stringify(W.R.S) + " " + tl(W, 24)); same(W.R.owes(pidOf(W), c.id), 0, "and nothing owed");
  await mum(d.id); W.G.pen = pen; W.G.hints = true; ok(await asksCard(W, 14000), "asked: " + (W.q() && W.q().st)); const f = W.now1(); same([f.way, f.id !== c.id && f.id !== d.id, W.q().lost, W.R.S.unheard, W.R.S.wrong], ["find", true, lost, 2, 0], "twice running: one for the finger, on a card she wasn't shown: " + f.id + " " + tl(W, 24));
  await W.run(700); W.R.tap(f.three.indexOf(f.id)); same([W.q().st, W.R.S.wrong], ["yes", 0], "and it is right");
}, ["words"]);
it("build 101: a question of theirs in the middle of it, with her name: answered by Google as ever, and her question comes again; what the sisters say to each other isn't answered", async () => {
  const W = await reading(); await begins(W); const c = await spoken(W); ok(c, "a question"); if (!c) return; W.G.answer = (q) => (/قولي بصوتك/.test(q) ? { words: (/«([^]*)»$/.exec(q) || [0, "طيب"])[1], ms: 700, sec: 2 } : { words: "الفيل بياكل ورق الشجر", ms: 700, sec: 1.8 }); const g0 = W.G.turns.length;
  await W.run(700); W.say("فريدة هو الفيل بياكل إيه", 1500, -28); ok(await W.until(() => W.G.turns.length > g0, 6000), "asked of Google: " + tl(W)); ok(/الفيل بياكل إيه$/.test(W.asked()), W.asked()); await W.run(6500); ok(W.q() && W.q().st === "ask" && W.now1().id === c.id && !W.q().back, "the same question again: " + JSON.stringify(W.q() && [W.q().st, W.q().back]) + tl(W)); ok(await asksCard(W, 6000), "asked");
  const n = W.G.turns.length; W.say("هاتي القلم بتاعي يا بت من على الكنبة", 1700, -52); await W.run(4000); same([W.G.turns.length - n, W.q() && W.q().st, W.q() && W.q().lost], [0, "ask", 0], "not hers: " + tl(W)); await asksCard(W, 9000); const r = await says(W); same(r[1], "yes", tl(W));
}, ["words"]);
it("build 103: ten questions of the reading game are not ended at their twentieth minute: over a ten the talk is closed only after sixty", async () => {
  const W = await reading(); await begins(W); W.S.openedAt -= 25 * 60000; await W.run(3000); ok(W.S.state !== "idle" && W.q() && W.q().st === "ask", "25 minutes in: the ten goes on: " + W.S.state + tl(W));
  W.S.openedAt -= 25 * 60000; await W.run(3000); ok(W.S.state !== "idle", "50 minutes in: twenty questions go on"); W.S.openedAt -= 15 * 60000; await W.run(3000); same(W.S.state, "idle", "65 minutes in: closed: " + tl(W));
}, ["words"]);
it("build 101: her pen is down: every question is for the finger, her own voice says them, and the star can be won", async () => {
  const W = await reading(); await begins(W); W.S.live.words = false; ok(await W.until(() => W.now1().way === "find", 1500), "the one on her screen becomes one for the finger"); for (let i = 0; i < 24 && W.q() && W.q().st !== "won" && W.q().st !== "asked"; i++) { if (!(await asksCard(W, 20000))) break; await W.run(600); const c = W.now1(); if (!ok(c.way === "find", "for the finger: " + c.id)) break; if (!i) same([W.R.tap(c.three.indexOf(c.id)), W.q().st], ["", "ask"], "a finger before she has said which one she asks for counts for nothing"); await W.until(() => W.q().t0 > 0, 12000); await W.run(300); W.R.tap(c.three.indexOf(c.id)); await W.until(() => W.q().st !== "ask", 1500); }
  ok(await W.until(() => W.q() && W.q().st === "asked", 20000), "won with the finger alone: " + JSON.stringify([W.q() && W.q().st, W.R.S]) + tl(W)); same(W.R.S.stars, 1, "a star");
}, ["words"]);
it("build 101: «مع السلامة» in the middle of it ends the game and the talk; «كفاية» ends the game alone", async () => {
  for (const [t, idle] of [["مع السلامة يا فريدة", true], ["كفاية بقى عايزة ألعب حاجة تانية", false]]) { const W = await reading(); await begins(W); const c = await spoken(W); if (!ok(c, "a question")) return; W.G.answer = (q) => ({ words: idle ? "مع السلامة يا قمر" : (/«([^]*)»$/.exec(q) || [0, "ماشي"])[1], ms: 600, sec: 1.2 }); await W.run(700); W.say(t, 1300, -28); await W.run(12000); ok(W.F.on !== "read", t + ": over: " + W.F.on + " " + tl(W)); if (idle) same(W.S.state, "idle", "closed"); }
}, ["words"]);
it("build 101: begun from his phone, and by Google's own play tool", async () => {
  const W = await reading(); same(W.T.doAct("game", "read"), true, "his phone"); ok(await W.until(() => W.F.on === "read", 9000), "it begins: " + tl(W)); ok(await asksCard(W, 24000), "a question");
  const V = await reading(); let k = 0; V.G.answer = (q) => (/قولي بصوتك/.test(q) ? { words: (/«([^]*)»$/.exec(q) || [0, "طيب"])[1], ms: 700, sec: 2 } : k++ ? { words: "طيب", ms: 500, sec: 1 } : { ms: 500, tools: [{ name: "play", args: { game: "read", action: "start" } }], sec: 0 }); V.G.toolBack = (fr) => ({ words: (/«([^»]+)»/.exec(JSON.stringify(fr)) || [0, "يلا"])[1], ms: 500, sec: 3 }); call(V, "فريدة عايزين حاجة نتعلم منها سوا", 2200); ok(await V.until(() => V.F.on === "read", 12000), "by the tool: " + tl(V)); ok(await asksCard(V, 24000), "a question: " + tl(V));
}, ["words"]);
it("build 101: a child who is quicker than her question: said over «دي كلمة إيه؟» it is heard and it is right; two answers one after the other are one", async () => {
  const W = await reading(); await begins(W); for (let i = 0, k = 0; i < 9 && k < 3; i++) {
    if (!(await W.until(() => W.q() && W.q().st === "ask" && W.q().i === i, 12000))) { ok(false, "question " + (i + 1) + " " + tl(W)); return; } const c = W.now1(); if (c.way === "find") { await asksCard(W); await says(W); continue; }
    k++; await W.until(() => W.R.row && W.R.row.on(), 3000); await W.run(k === 1 ? 120 : 350); const n = W.q().n; W.say(W.name(c.id) + (k === 2 ? " " + W.name(c.id) : ""), k === 2 ? 1100 : 650, -26); await W.until(() => W.q().st !== "ask", 7000); same([W.q().st, W.q().i, W.q().n], ["yes", i, n], c.id + " over her question: " + tl(W));
  }
  same([W.R.S.wrong, W.R.S.lost], [0, 0], "no mistake");
}, ["words"]);
it("build 101 (Dec 24, 22:02, a grown-up for the child: nothing began, she only talked of it): «قومي وريها الحروف وهي تقول لك اسم الحرف» begins it; then «هات الحروف بالإنجليزي …» the English ones, with no star to lose", async () => {
  const W = await reading(); await begins(W, "قومي يا فريدة وريها الحروف وهي تقول لك اسم الحرف", 3200); same([W.q().kind, W.q().star], ["", 1], "«الحروف» alone, and no tongue named: the star's ten of every kind"); await W.run(3000);   // (after her question and its echo: words of his that are her own question's, said over it, are taken for hers)
  W.say("هات الحروف بالإنجليزي وهي تقول لك اسم الحرف", 2600, -30); ok(await W.until(() => W.q() && W.q().kind === "e", 7000), "the English ones: " + JSON.stringify(W.q() && W.q().kind) + tl(W)); ok(await asksCard(W, 24000), "a question: " + tl(W)); ok(W.q().l.every((c) => /^[es]-/.test(c.id)) && !W.q().star, "English letters only, practice"); ok(/عشرين حرف/.test(hers1(W).join(" ")), hers1(W).join(" "));
  const V = await reading(); await begins(V, "فريدة وريها كلمات سهلة وهي تقراها", 2400); same(V.q().kind, "w", "words"); const U = await reading(); await begins(U, "فريدة هات الحروف بالإنجليزي وهي تقول لك اسم الحرف", 3000); same(U.q().kind, "e", "and from nothing: English letters");
}, ["words"]);

// ---- build 106 (Dec 25, 23:13-23:46: «شغلي لعبة الحروف يا فريدة» broke Google's line every time it was said; and 22:20: «لما النور بيبقى قاطع … فريدة اللي ع التابلت ما بتعرفش [ترد]»)
it("build 106: «شغلي لعبة الحروف يا فريدة»: her own hello at once, not one word to Google, and the first question", async () => {
  const W = await reading(); const g0 = W.G.turns.length, s = call(W, "شغلي لعبة الحروف يا فريدة", 1700); ok(await W.until(() => W.F.on === "read" && W.aloud(s.to).n > 0, 9000), "it begins: " + tl(W)); ok(W.aloud(s.to).first - s.to < 1600, "at once: " + (W.aloud(s.to).first - s.to) + " " + tl(W));
  ok(/عشرين سؤال/.test(hers1(W).join(" ")), "her hello: " + hers1(W)); ok(await asksCard(W, 24000), "a question: " + tl(W)); same(W.G.turns.length, g0, "nothing asked of Google: " + W.asked()); ok(W.S.tl.join(" ").includes("letters"), tl(W));
}, ["words"]);
it("build 106: a child with a pet name in front: the hello is Google's (the name is in it); its line breaks on it: she says her own, once, and the game goes on", async () => {
  const W = await reading(); W.child.nick = "مشمشة"; await begins(W, "فريدة شغلي لعبة الحروف", 1600); ok(/مشمشة/.test(W.asked()), "the name: " + W.asked());
  const V = await reading(); V.child.nick = "مشمشة"; let k = 0; V.G.answer = (q, ws) => { k++; V.later(() => ws.drop(1011, "Internal error occurred."), 200); return { silent: 1, wrote: "" }; };
  call(V, "فريدة شغلي لعبة الحروف", 1600); ok(await V.until(() => V.F.on === "read", 9000), "it begins: " + tl(V)); ok(await asksCard(V, 24000), "her first question all the same: " + tl(V, 24)); same(k, 1, "Google was asked once"); same(hers1(V).filter((x) => /عشرين سؤال/.test(x)).length, 1, "one hello: " + JSON.stringify(hers1(V))); ok(!(V.S.wrote > 0), "no answer in writing");
}, ["words"]);
it("build 106: she offered it herself («نلعب لعبة الحروف سوا؟»): «ماشي» begins it with nobody's help; two things in one question, or a «ماشي» to something else, don't", async () => {
  for (const [her, his, on] of [["زهقانة ليه بس؟ نلعب لعبة الحروف سوا؟", "ماشي", "read"], ["نلعب لعبة الحروف ولا استغماية؟", "ماشي", ""], ["أعملك وش مضحك؟", "ماشي", ""], ["نلعب لعبة الحروف سوا؟", "لا مش عايزة", ""]]) {
    const W = await reading(); W.G.answer = () => ({ words: her, ms: 700, sec: 2 }); call(W, "فريدة أنا زعلانة شوية", 1500); await W.run(8500); const g0 = W.G.turns.length; W.G.answer = () => ({ words: "طيب يا قمر", ms: 700, sec: 1 }); W.say(his, 700, -28); await W.run(6000);
    same(W.F.on === "read" ? "read" : "", on, her + " «" + his + "»: " + W.F.on + " " + tl(W)); if (on) same(W.G.turns.length, g0, "nothing asked of Google");
  }
}, ["words"]);
it("build 106: the power is off (no Google, no house): touched, she says why, aloud, in her own kept voice; not twice in a breath; nobody touches her: not a sound; the house alone still there: she doesn't say it", async () => {
  const cut = async (house) => { const W = await play({ kept: true }); W.net = false; W.G.refuse = () => ({ code: 1006, reason: "" }); W.G.voices.concat(W.G.pens).filter((x) => x.readyState === 1).forEach((x) => x.drop(1006, "")); if (!house) W.win.navigator.onLine = false; await W.run(20000); W.T.EARS.offUntil = house ? 0 : W.now + 1e9; return W; };
  const W = await cut(false); same(W.S.netSays || 0, 0, "nobody asked: not a word"); W.T.touchOpens(); await W.run(1500); same(W.S.netSays, 1, "she says it: " + W.logs.slice(-6).join(" | ")); same(W.T.READY.solo, 1, "aloud, with no talk"); W.T.touchOpens(); await W.run(1500); same(W.S.netSays, 1, "not twice in a breath"); await W.run(20000); W.T.touchOpens(); await W.run(1500); same(W.S.netSays, 2, "later again");
  W.win.Shush = { silent: true }; await W.run(20000); W.T.touchOpens(); await W.run(1500); same(W.S.netSays, 2, "silent: not a sound");
  const V = await cut(true); V.T.touchOpens(); await V.run(9000); same(V.S.netSays || 0, 0, "the house answers for her");
}, ["words"]);
it("build 106, the review: an order to the house in the same sentence is still sent; asked over a story of hers: the story stops for the game; asked again, or for another kind of it, while she says hello or asks", async () => {
  let W = await reading(); call(W, "فريدة اقفلي نور الصالة ونلعب لعبة الحروف", 2600); await W.run(9000); ok(!W.S.tl.join(" ").includes(" letters"), "the house's order isn't swallowed: " + tl(W, 20));
  W = await reading(); W.G.answer = () => STORY; let s = call(W, "فريدة احكيلي حكاية", 1500); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(1500); let g0 = W.G.turns.length; s = W.say("شغلي لعبة الحروف", 1500, -20);
  ok(await W.until(() => W.F.on === "read" && /letters/.test(W.S.tl.join(" ")), 9000), "over her story: it begins: " + tl(W, 20)); ok(await asksCard(W, 16000), "and her question comes, not the rest of the story: " + tl(W, 20)); same(W.G.turns.length, g0, "nothing asked of Google");
  W = await reading(); s = call(W, "شغلي لعبة الحروف يا فريدة", 1700); await W.until(() => W.F.on === "read" && W.aloud(s.to).n > 0, 9000); g0 = W.G.turns.length; W.say("لأ نلعب أرقام", 1200, -20); await W.until(() => W.F.state.q.kind === "n", 6000); same(W.F.state.q.kind, "n", "numbers, then: " + tl(W, 20)); ok(await asksCard(W, 24000), "their first question"); same(W.G.turns.length, g0, "by herself");
  W.say("نلعب لعبة أرقام", 1200, -20); await W.run(7000); same([W.F.on, W.G.turns.length], ["read", g0], "the same wish over a question: Google isn't asked: " + tl(W, 20));
}, ["words"]);
it("build 106, the review: one connection that failed is no power cut: Google is looked at first; a question about the game offers nothing", async () => {
  const W = await play({ kept: true }); W.S.netDown = true; W.T.EARS.offUntil = W.now + 1e9; W.T.noNetSaid(); await W.run(1500); same([W.S.netDown, W.S.netSays], [false, 0], "Google is there: not a word");
  for (const her of ["عجبتك لعبة الحروف؟", "لعبتي لعبة الحروف النهارده؟"]) { const V = await reading(); V.G.answer = () => ({ words: her, ms: 700, sec: 2 }); call(V, "فريدة أنا مبسوطة", 1500); await V.run(8500); V.G.answer = () => ({ words: "طيب يا قمر", ms: 700, sec: 1 }); V.say("أيوه", 700, -28); await V.run(6000); ok(V.F.on !== "read", her); }
}, ["words"]);
it("build 107: her line breaks on words that want a game: the one that opens for the same words has no games' tool, and says so to her; the next talk has it again", async () => {
  const has = (ws) => JSON.stringify(ws.setup.tools || []).includes('"play"'), W = await reading(); let k = 0; W.G.answer = (q, ws) => { if (has(ws)) { k++; W.later(() => ws.drop(1011, "Internal error occurred."), 200); return { silent: 1, wrote: "" }; } return { words: "تحبي فزورة ولا استغماية؟", ms: 700, sec: 1.5 }; };
  const s = call(W, "فريدة شوفيلنا حاجة نتسلى بيها كده", 1900); ok(await W.until(() => W.aloud(s.to).n > 0, 12000), "answered: " + tl(W, 20)); same(k, 1, "it broke once"); ok(!(W.S.wrote > 0), "aloud, not in writing");
  const last = W.G.voices.filter((x) => x.setup).slice(-1)[0]; ok(!has(last) && /أداة الألعاب والأغاني مش معاكي/.test(JSON.stringify(last.setup.systemInstruction)) && JSON.stringify(last.setup.tools).includes("send_command"), "no games' tool, the others are there");
  await W.run(90000); W.T.close("test"); await W.run(3000); W.G.answer = () => ({ words: "أيوه", ms: 500, sec: 1 }); call(W, "فريدة إزيك", 1000); await W.run(6000); const z = W.G.voices.filter((x) => x.setup).slice(-1)[0]; ok(has(z), "the next talk: as ever");
}, ["words"]);

it("build 116: «احكيلي حدوتة قبل النوم»: one quiet tale, word for word, and no game on her eyes", async () => {
  const W = await reading(); require("vm").runInContext(require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets/game-bed.js"), "utf8"), W.win, { filename: "game-bed.js" }); const s = call(W, "فريدة احكيلي حدوتة قبل النوم", 1900); ok(await W.until(() => W.aloud(s.to).n > 0, 9000), "told: " + tl(W)); ok(/بصوت واطي وهادي/.test(W.asked()) && /على خير/.test(W.asked()), "quiet: " + W.asked()); ok(!W.F.on, "no game");
}, ["words"]);

it("build 115: «هاتي مسابقة أكسب فيها» begins the star game on the tablet, not one word to Google", async () => {
  const W = await reading(), g0 = W.G.turns.length, s = call(W, "فريدة هاتي مسابقة أكسب فيها", 1900); ok(await W.until(() => W.F.on === "read" && W.aloud(s.to).n > 0, 9000), "it begins: " + tl(W)); same(W.G.turns.length, g0 + 0, "Google wasn't asked");
}, ["words"]);

it("build 107: her tools as Google holds them best: one free field for the games, a tool for each thing about people, no field called required; her second voice keeps its one tool for people; and the words are found their game", async () => {
  const W = await reading(), T = W.win.FaridaTablet, A = (m) => T.tools(m)[0].functionDeclarations, names = (m) => A(m).map((d) => d.name), v1 = "gemini-2.5-flash-native-audio-preview-09-2025", v2 = "gemini-2.5-flash-native-audio-preview-12-2025", v3 = "gemini-4-live";
  for (const m of [v1, v2, v3]) { const s = JSON.parse(JSON.stringify(A(m))); ok(!/"required"/.test(JSON.stringify(s)), "nothing required: " + m); same(Object.keys(s.find((d) => d.name === "play").parameters.properties).join(), "game", "one field: " + m); ok(!s.find((d) => d.name === "play").parameters.properties.game.enum, "a free one"); same(new Set(names(m)).size, names(m).length, "each once"); }
  ok(["people", "meet", "remember", "forget"].every((n) => names(v1).includes(n)) && !A(v1).find((d) => d.name === "people").parameters, "a tool for each"); ok(names(v2).includes("people") && !names(v2).includes("remember") && A(v2).find((d) => d.name === "people").parameters.properties.do, "the second voice: the one");
  const say = (x) => { const r = T.unfold({ name: "play", args: { game: x } }), g = r.args || {}; return r.name === "game" ? g.id : r.name + (r.name === "tictactoe" ? "/" + g.action : ""); };
  for (const [x, y] of [["لعبة الحروف", "read"], ["لعبة الأرقام", "read"], ["مسابقة أكسب فيها", "read"], ["فزورة", "riddle"], ["استغماية", "hide"], ["الاختلافات", "spot"], ["إيه اللي اختفى", "gone"], ["ضل مين", "shadow"], ["مين الغريب", "odd"], ["كام واحدة", "count"], ["صوت مين", "cry"], ["حجرة ورقة مقص", "rps"], ["كام صباع", "fingers"], ["نرسم سوا", "draw"], ["أغاني أطفال", "sing"], ["أغنية", "sing"], ["إكس أو", "tictactoe/start"], ["xo", "tictactoe/start"], ["لعبة تانية", "next"], ["", "next"], [undefined, "next"], ["خلاص", "end"], ["riddle", "riddle"], ["hide and seek", "hide"], ["hide_seek", "hide"], ["song", "sing"], ["letters game", "read"],
    ["خلاص.", "end"], ["يا فريدة خلاص", "end"], ["مش عايز ألعب", "end"], ["زهقت", "end"], ["وقف اللعبة", "end"], ["stop.", "end"], ["إكس أو خلاص", "end"], ["بلاش فوازير", "end"], ["خلاص نلعب استغماية", "hide"], ["كفاية فوازير، نلعب استغماية", "hide"], ["خلاص لعبة تانية", "next"],
    ["start a game", "next"], ["restart", "next"], ["already", "no_game"], ["bread", "no_game"], ["حدوتة", "no_game"], ["نكتة", "no_game"], ["أي لعبة", "next"], ["what's missing", "gone"], ["استغماية ونكسب نجمة", "hide"], ["مسابقة فوازير", "riddle"], ["ارسمي قطة", "draw"], ["ارسمي معايا", "draw"], ["إكس-أو", "tictactoe/start"]]) same(say(x), y, "«" + x + "»");
  const xo = (x) => T.unfold({ name: "play", args: { game: x } }).args; ok(xo("إكس أو").keep && !xo("نعيد إكس أو").keep && !xo("إكس أو جديدة").keep && xo("إكس أو وإنتي ابدئي").first === "me" && !xo("إكس أو").first, "the board of now, a new one, who begins");
  for (const args of [{ device: "التلفزيون" }, { device: "التلفزيون", from: "22:00", until: "07:00" }, {}]) { const n0 = W.posts ? W.posts.length : 0, r = await W.T.tool({ name: "device_internet", args }); ok(/ماعملتش حاجة/.test(JSON.stringify(r)), "no action: nothing is cut"); if (W.posts) same(W.posts.length, n0, "and nothing sent"); }
  same(JSON.stringify([T.unfold({ name: "people", args: {} }).name, T.unfold({ name: "people", args: { do: "remember", text: "س" } }), T.unfold({ name: "remember", args: { fact: "س" } })]), JSON.stringify(["who_is_here", { name: "remember", args: { fact: "س" } }, { name: "remember", args: { fact: "س" } }]), "people");
}, ["words"]);

// ---- build 108: «خمّن وشي» (games.js feel; feel_test.js has the game, feel_ui.js her face) in a real talk: a feeling's name is an answer there, not a thing to comfort
it("build 108 «نلعب خمن وشي»: her face is on before her first word, «زعلانة» and «خايفة» are answers, «أنا خايفة» is a child who is afraid", async () => {
  const W = await play(); W.worn = []; let w = null; W.win.Face.wear = (m) => { if (m !== w) { w = m; W.worn.push(m); } }; const set = (i) => { W.F.state.q = { f: i }; W.F.state.cue = null; W.F.draw(); };
  const s = call(W, "فريدة يلا نلعب خمن وشي", 1700); await W.run(7000); same(W.F.on, "feel", "it is on: " + W.S.tl.slice(-6).join(" ")); ok(W.worn[0], "a face: " + W.worn); ok(/بإيه/.test(W.asked()) && EXACT.test(W.asked()), W.asked()); void s;
  for (const [i, x] of [[1, "زعلانة"], [3, "خايفة"], [5, "عايزة تنامي"]]) { if (W.F.state.ask) { W.say("كمان", 600, -28); await W.run(6000); } set(i); const n = W.F.S.right; W.say(x, 900, -28); await W.run(3200); const r = EXACT.exec(W.asked()); ok(r && /أيوه، أنا/.test(r[1]), x + ": " + W.asked()); same(W.F.S.right, n + 1, x + ": counted once"); await W.run(4500); }
  if (W.F.state.ask) { W.say("كمان", 600, -28); await W.run(6000); } set(0); W.G.answer = () => ({ words: "ماتخافيش يا حبيبتي أنا معاكي", ms: 700, sec: 2 }); W.say("أنا خايفة من الضلمة", 1400, -28); await W.run(6000); ok(!W.F.busy && w === null && !EXACT.test(W.asked()), "her fear is talked about: " + W.F.on + " " + W.asked());
  same(W.win.FaridaTablet.unfold({ name: "play", args: { game: "خمن وشي" } }).args.id, "feel", "Google's own play"); same(W.errors, [], "nothing failed");
}, ["words"]);

// ---- build 109: «هاتيلي لون» (game-hunt.js; hunt_test.js has the game, hunt_ui.js the picture) in a real talk: the child goes away for a minute and the talk waits; what is shouted on the way isn't hers; the thing is seen without a word
it("build 109 «نلعب لعبة الألوان»: she waits while the child looks for it, sees it by herself, and a child who is hurt isn't told «closer»", async () => {
  const W = await play(); for (const f of ["game-pics.js", "game-hunt.js"]) require("vm").runInContext(require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets", f), "utf8"), W.win, { filename: f });
  const H = W.win.FaridaHunt, RGB = { red: [205, 40, 45], yellow: [245, 205, 50], green: [60, 160, 70], blue: [35, 90, 200], pink: [235, 100, 165] }; let hold = ""; ok(H, "it is there");
  H.eye = () => { const px = new Uint8ClampedArray(64 * 48 * 4); for (let i = 0; i < 64 * 48; i++) { const c = hold && i % 64 < 16 && i > 64 * 24 && i < 64 * 44 ? RGB[hold] : [178, 172, 164]; px.set([c[0], c[1], c[2], 255], i * 4); } return { px, at: Math.floor(W.win.Date.now() / 500), lum: 120 }; };
  call(W, "فريدة يلا نلعب لعبة الألوان", 1700); await W.run(9000); same(W.F.on, "hunt", "it is on: " + W.S.tl.slice(-6).join(" ")); ok(/لونها/.test(W.asked()) && EXACT.test(W.asked()), W.asked());
  const k = W.asked(); W.say("تعالي ندور في الأوضة التانية", 1500, -30); await W.run(22000); ok(W.F.on === "hunt" && W.S.state === "open" && W.asked() === k, "the talk waits, and their own words are theirs: " + W.S.state + " " + W.asked());
  hold = W.F.state.q.c; await W.run(4000); same(W.F.S.right, 1, "seen, nobody said a word"); ok(/شايفة|أهي/.test(W.asked()), W.asked()); hold = ""; await W.run(9000);
  W.G.answer = () => ({ words: "يا حبيبتي، ألف سلامة عليكي", ms: 700, sec: 2 }); W.say("بصي أنا وقعت", 1300, -26); await W.run(6000); ok(!W.F.busy && !/قرب|ارفع/.test(W.asked()), "she fell: " + W.F.on + " " + W.asked());
  same(W.win.FaridaTablet.unfold({ name: "play", args: { game: "colour hunt" } }).args.id, "hunt", "Google's own play"); same(W.win.FaridaTablet.unfold({ name: "play", args: { game: "draw with colors" } }).args.id, "draw", "drawing stays drawing"); same(W.errors, [], "nothing failed");
}, ["words"]);

// ---- build 111: «حدوتة كل يوم» (game-saga.js; saga_test.js plays every story) in a real talk: a long part is read to its end, the child's word leads it, tomorrow is a bye
it("build 111 «احكيلي حدوتة»: a part of the story as it is written, a word of the child's, what came of it, and «بكرة»", async () => {
  const W = await play(); for (const f of ["game-pics.js", "game-saga.js"]) require("vm").runInContext(require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets", f), "utf8"), W.win, { filename: f });
  const Z = W.win.FaridaSaga; W.G.answer = () => ({ words: "حدوتة جديدة،", ms: 900, sec: 18 }); call(W, "فريدة احكيلي حدوتة", 1500); await W.run(12000); same(W.F.on, "saga", "it is on: " + W.S.tl.slice(-6).join(" ")); const T = Z.T.find((x) => x.id === W.F.state.q.id), P = T.parts[0]; ok(EXACT.test(W.asked()) && W.asked().includes(P.t), W.asked()); ok(W.S.live && W.F.state.q.st === "tell", "still told");
  await W.run(12000); same(W.F.state.q.st, "pick", "the two ways are up"); const n = W.G.turns.length; W.G.answer = () => ({ words: "", ms: 700, sec: 6 }); W.say(W.win.FaridaPics.by[P.c[1][0]].name, 700, -26); await W.run(4500); ok(W.asked().includes(P.c[1][2]) && W.G.turns.length === n + 1, "what came of it, once: " + W.asked()); await W.run(6000);
  W.say("لا بكرة", 700, -26); await W.run(6000); ok(!W.F.busy && /بكرة، عشان/.test(W.asked()), "till tomorrow: " + W.asked()); same([Z.memory.id, Z.memory.part, Z.memory.was], [T.id, 1, 1], "kept"); same(W.win.FaridaTablet.unfold({ name: "play", args: { game: "saga" } }).args.id, "saga", "Google's own play"); same(W.errors, [], "nothing failed");
}, ["words"]);

// ---- build 110: «قولي لماما لما تيجي …» (carry.js; carry_test.js has the sentences) in real talks: promised word for word, kept when the talk is over, said when that face comes, once
it("build 110 «قولي لكريم لما ييجي إني مستنياه»: she promises, the talk ends, he comes: said to him with who sent it; then never again, and «قلتي لكريم؟» gets the truth", async () => {
  const W = await family(); require("vm").runInContext(require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets/carry.js"), "utf8"), W.win, { filename: "carry.js" }); const C = W.win.FaridaCarry; W.win.FaridaPlug = new Proxy({ emit: (k, x) => { if (k === "close") C.closed(x); void x; }, policy: () => true, decls: () => [], screenDecl: (d) => d, contextLine: () => "" }, { get: (t, k) => (k in t ? t[k] : () => undefined) });
  W.stand("m"); W.voice("m"); await W.run(1500); call(W, "فريدة قولي لكريم لما ييجي إني مستنياه نلعب", 2600); await W.run(9000); ok(/«حاضر! أول ما أشوف كريم هوصّل الرسالة\.»/.test(W.asked()), W.asked()); same(W.G.turns.length, 1, "asked once: " + W.G.turns.map((t) => t.text).join(" | ")); same(C.list().length, 1, "kept as she promises it");
  ok(await W.until(() => W.S.state === "idle", 60000), "over"); same(C.list().map((x) => [x.to, x.from, x.t]), [["k", "m", "إني مستنياه نلعب"]], "kept"); ok(!/كريم|مستنياه/.test(W.S.tl.join(" ") + W.logs.join(" ")), "not in the marks nor in the log");
  W.stand("m"); await W.run(20000); const kicks = []; W.G.kick = (t) => { kicks.push(String((t && t.text) || t)); return { words: "يا كريم، مريم بتقولك إنها مستنياك تلعبوا", ms: 700, sec: 3 }; }; await C.look(); await W.run(3000); same(kicks.length, 0, "she is no Karim"); W.stand("k"); ok(await W.until(() => kicks.length, 9000), "he comes: " + C.why); await W.run(5000);
  ok(/مريم asked you before: «قولي لكريم إني مستنياه نلعب»/.test(kicks[0]), kicks[0]); ok(await W.until(() => W.S.state === "idle", 60000), "and that talk is over"); await W.run(20000); await C.look(); await W.run(3000); same(kicks.length, 1, "once"); same(C.due("k"), false, "said");
  W.stand("m"); W.G.answer = (q) => ({ words: (/«([^]*)»$/.exec(q) || [0, "طيب"])[1], ms: 600, sec: 2 }); call(W, "فريدة قلتي لكريم الرسالة", 1500); await W.run(8000); ok(/أيوه، قلتها لكريم من/.test(W.asked()), W.asked()); same(W.errors, [], "nothing failed");
}, ["words"]);
it("build 110: somebody she doesn't know: she says so and promises nothing; he stands there: said now, as ever", async () => {
  const load = (W) => require("vm").runInContext(require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets/carry.js"), "utf8"), W.win, { filename: "carry.js" }); let W = await family(); load(W); W.stand("m"); await W.run(1500); call(W, "فريدة قولي لأحمد لما ييجي إني مستنياه", 2300); await W.run(9000); ok(/لسه ماعرفش وش أحمد/.test(W.asked()), W.asked()); await W.until(() => W.S.state === "idle", 60000); same(W.win.FaridaCarry.list().length, 0, "nothing kept");
  W = await family(); load(W); W.stand("m", "k"); await W.run(1500); call(W, "فريدة قولي لكريم لما ييجي إني مستنياه", 2300); await W.run(9000); ok(!/زي ما هي/.test(W.asked()), "he is there: " + W.asked());
}, ["words"]);

// ---- build 112: «فكريني …» (carry.js; remind_test.js has the sentences): promised as it is, said to that one when seen after it, once
it("build 114 «قوليلها حاضر»: he heard her message and answers it in the same talk: kept, and said to her when she comes back", async () => {
  const W = await family(); require("vm").runInContext(require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets/carry.js"), "utf8"), W.win, { filename: "carry.js" }); const C = W.win.FaridaCarry; W.win.FaridaPlug = new Proxy({ emit: (k, x) => { if (k === "close") C.closed(x); }, policy: () => true, decls: () => [], screenDecl: (d) => d, contextLine: () => "" }, { get: (t, k) => (k in t ? t[k] : () => undefined) });
  C.put("t0", [{ to: "k", said: "كريم", t: "إني مستنياه نلعب" }], ["m"]); await W.run(20000); const kicks = []; W.G.kick = (t) => { kicks.push(String((t && t.text) || t)); return { words: "يا كريم، مريم بتقولك إنها مستنياك تلعبوا", ms: 700, sec: 3 }; };
  W.stand("k"); W.voice("k"); ok(await W.until(() => kicks.length && C.back, 12000), "told, and it can be answered"); const n0 = W.G.turns.length; W.stand("k"); W.say("قوليلها بعد ما أخلص الواجب", 1900, -28); await W.run(7000); ok(/«حاضر! أول ما أشوف مريم /.test(W.asked()), W.asked()); same(W.G.turns.length, n0 + 1, "asked once");
  same(C.list().filter((x) => !x.done).map((x) => [x.to, x.from, x.t]), [["m", "k", "بعد ما أخلص الواجب"]], "kept for her"); ok(await W.until(() => W.S.state === "idle", 60000), "over"); ok(!/الواجب|مريم/.test(W.S.tl.join(" ") + W.logs.join(" ")), "in no log");
  await W.run(20000); W.stand("m"); await C.look(); ok(await W.until(() => kicks.length > 1, 9000), "she comes: " + C.why); ok(/مريم had asked you to tell كريم: «إني مستنياه نلعب», and you did\. كريم answers: «بعد ما أخلص الواجب»/.test(kicks[1]), kicks[1]); same(W.errors, [], "nothing failed");
}, ["words"]);
it("build 112 «فكريني بعد عشر دقايق أكلم المدرسة»: promised; nothing before; then said to her, once; and never kept from «ماتفكرينيش»", async () => {
  const W = await family(); require("vm").runInContext(require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/assets/carry.js"), "utf8"), W.win, { filename: "carry.js" }); const C = W.win.FaridaCarry; W.win.FaridaPlug = new Proxy({ emit: (k, x) => { if (k === "close") C.closed(x); }, policy: () => true, decls: () => [], screenDecl: (d) => d, contextLine: () => "" }, { get: (t, k) => (k in t ? t[k] : () => undefined) });
  W.stand("m"); W.voice("m"); await W.run(1500); call(W, "فريدة فكريني بعد عشر دقايق أكلم المدرسة", 2600); await W.run(9000); ok(/«حاضر! أول ما أشوفك بعد عشر دقايق هفكّرك\.»/.test(W.asked()), W.asked()); same(W.G.turns.length, 1, "once"); ok(await W.until(() => W.S.state === "idle", 60000), "over"); same(C.list().map((x) => [x.to, x.t, x.self]), [["m", "أكلم المدرسة", 1]], "kept"); ok(!/المدرسة/.test(W.S.tl.join(" ") + W.logs.join(" ")), "its words are in no log");
  const said = () => W.G.turns.map((t) => String(t.text)).filter((t) => /asked you to remind her/.test(t)); await W.run(120000); W.stand("m"); await C.look(); await W.run(3000); same(said().length, 0, "too early"); for (let i = 0; i < 9; i++) { W.stand("m"); await W.run(60000); }
  ok(await W.until(() => said().length, 9000), "the ten minutes"); ok(/«فريدة فكريني بعد عشر دقايق أكلم المدرسة»/.test(said()[0]), said()[0]); ok(await W.until(() => W.S.state === "idle", 60000), "over"); same(C.list().map((x) => [x.t, !!x.done]), [["-", true]], "said, and its words are gone");
  await W.run(20000); W.stand("m"); await C.look(); await W.run(3000); same(said().length, 1, "never twice"); same(W.errors, [], "nothing failed");
}, ["words"]);

// ---- build 149 (Dec 28): what he says is wrong goes to the house, a photo only when it is asked for, the house's news once, and she stays out of what isn't hers
const shots = (W) => { const l = []; W.win.Photo = { busy: false, counting: false, take: () => { l.push(W.now); return Promise.resolve({ ok: true, say: "اتصورت" }); }, cancel: () => true }; return l; };
it("build 149: one piece of the house's news is told once, however often the house is asked, and the talk ends", async () => {
  const W = await home(); call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(6000); const told = () => W.S.tl.filter((x) => /tell\.house/.test(x)).length, t = W.win.Date.now() / 1000 + .00031234;
  W.N.outKept = []; W.N.outKept.push({ id: "", kind: "note", t, text: "الغسالة خلصت" }); await W.run(20000); same(told(), 1, "told once: " + W.S.tl.join("|"));
  W.N.outKept.push({ id: "", kind: "note", t: W.win.Date.now() / 1000, text: "الغسالة خلصت" }); await W.run(9000); same(told(), 1, "the same words again: not told"); await W.run(90000); same(W.S.state, "idle", "over");
});
it("build 149: «بتصوريني من غير ما اطلب» takes no photo and goes to the house; «صوريني» takes one", async () => {
  let W = await home(), l = shots(W); call(W, "فريدة انتي بتصوريني من غير ما اطلب منك", 2200, -30, { sure: true }); await W.run(9000); same(l.length, 0, "no photo");
  const p = W.N.posts.filter((x) => /farida\/report/.test(x.u || x.url || "")); if (words()) { same(p.length, 1, "one report: " + W.S.tl.join("|")); ok(/ببلّغ|ببعت البلاغ/.test(W.G.turns[0].all), String(W.G.turns[0].all).slice(0, 200)); }
  W = await home(); l = shots(W); call(W, "فريدة صوريني", 1100, -30, { sure: true }); await W.run(9000); same(l.length, 1, "one photo");
});
it("build 149: her tool takes no photo of the television, nor one nobody asked for", async () => {
  if (!words()) return; const W = await home(), l = shots(W); W.G.answer = (x) => /ماتصورتش/.test(x) ? { words: "كاميرتي شايفاك إنت بس", ms: 500, sec: 2 } : { ms: 300, done: false, tools: [{ name: "take_photo", args: {} }], sec: 0 };
  call(W, "فريدة هاتيلي صورة للتلفزيون دلوقتي", 2000, -30, { sure: true }); await W.run(9000); same(l.length, 0, "none"); ok(W.S.tl.some((x) => /no-photo/.test(x)), W.S.tl.join("|"));
});
it("his words came back in letters nobody in the house speaks: she asks him again, guesses nothing (Dec 30, 15:38 «כל כבוד וכן» → «سعر البلينك»)", async () => {
  const W = await home(); W.N.hear = () => ({ text: "فريدة", name: true, sure: true }); W.say("فريدة", 700, -30); await W.run(4000); W.N.hear = () => ({ text: "כל כבוד וכן", name: false, sure: false }); W.say("כל כבוד וכן", 1200, -28); await W.run(6000);
  const l = W.G.turns.slice(-1)[0]; ok(/ماسمعتش كويس، تاني/.test(l.all || l.text), "told to ask again: " + (l.all || l.text)); ok(W.S.tl.some((x) => /alien/.test(x)), "in her time line");
}, ["words"]);
it("one photo for one «صوريني»: her voice calling take_photo again and again on her own turns takes no more (Dec 30, 17:13: two asks, ten photos)", async () => {
  if (!words()) return; const W = await home(), l = shots(W); let k = 0; W.G.answer = () => ({ ms: 300, done: false, tools: [{ name: "take_photo", args: {} }], sec: 0 }); W.G.toolBack = () => (++k < 5 ? { ms: 300, done: false, tools: [{ name: "take_photo", args: {} }], sec: 0 } : { words: "أحلى صورة!", ms: 500, sec: 1 });
  call(W, "فريدة صوريني", 1100, -30, { sure: true }); await W.run(30000); same(l.length, 1, "one photo: " + W.S.tl.join("|")); ok(W.S.tl.some((x) => /photo-again/.test(x)), "the others were refused");
  await W.run(30000); call(W, "فريدة صوريني", 1100, -30, { sure: true }); await W.run(30000); same(l.length, 2, "asked again: one more: " + W.S.tl.join("|"));
});
it("build 149: «محدش كلمك» closes the talk without a word", async () => {
  if (!words()) return; const W = await home(); call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(8000); const s = W.say("محدش كلمك يا بنتي", 1400, -30); await W.run(5000); same([W.S.state, W.aloud(s.to).n], ["idle", 0], W.S.tl.join("|"));
});
it("build 149: his wife is called by name in the middle of a talk: not hers", async () => {
  if (!words()) return; const W = await home(); call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(8000); const n = W.G.turns.length; W.say("يا ماما هات المفتاح وانت طالع", 1900, -30); await W.run(5000); same(W.G.turns.length, n, "not asked: " + W.S.tl.join("|"));
});
it("build 149: he is on the phone with her: her name is his phone's; said twice, the tablet answers", async () => {
  const W = await home(); W.N.hear = () => ({ text: "فريدة الساعة كام", name: true, sure: true, oncall: true }); W.say("فريدة الساعة كام", 1400, -30); await W.run(9000); same([W.S.state, W.aloud().n], ["idle", 0], "the phone answers: " + W.S.tl.join("|") + W.S.openWhy);
  W.say("فريدة الساعة كام", 1400, -30); await W.run(9000); ok(W.aloud().n > 0, "called again: she is here");
});
it("Dec 31, Farida knows Farida: another of her devices answers his call: this one makes no sound and shows nothing", async () => {
  for (const why of ["other", "self"]) { const W = await home(); W.N.hear = () => ({ text: "", name: false, why }); W.say("فريدة الساعة كام", 1400, -30); await W.run(9000); same([W.S.state, W.aloud().n, W.S.hunch], ["idle", 0, null], why + ": " + W.S.tl.join("|"));
    call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(9000); ok(W.aloud().n > 0, "called by himself after it: she answers"); same(W.N.says || [], [], "no name of hers in the answer: nothing told"); }
});
it("Dec 31: she says her own name: the house knows for how long, once a sentence, and never in her silence", async () => {
  const W = await home(); W.G.answer = () => ({ words: "أنا فريدة يا باشا وبحبك قوي", ms: 500, sec: 2 }); call(W, "فريدة انتي مين", 1400, -30, { sure: true }); await W.run(9000); const s = W.N.says || []; ok(s.length === 1 && s[0] >= 3000 && s[0] <= 15000, "told once: " + JSON.stringify(s) + W.S.tl.join("|"));
  W.say("طيب انتي اسمك ايه تاني", 1500, -30); await W.run(9000); same((W.N.says || []).length, 2, "her next answer tells it again"); W.say("مع السلامة يا فريدة", 1300, -30); await W.run(9000); const e = W.N.says; ok(W.S.state !== "idle" || e[e.length - 1] === 0, "closed: " + JSON.stringify(e));
});
it("build 149: a phone call's word that is old closes nothing", async () => {
  const W = await home(); W.N.outKept = [{ id: "", kind: "oncall", t: W.win.Date.now() / 1000 - 300, text: "on" }]; call(W, "فريدة الساعة كام دلوقتي", 1500, -30, { sure: true }); await W.run(9000); ok(W.aloud().n > 0, "she answers: " + W.S.tl.join("|"));
});
it("build 149: a story with «بكلم حد» in it, said to her by name, is answered; a message to mama is no report", async () => {
  if (!words()) return; for (const t of ["فريدة انا كنت بكلم حد عن الماتش هو الاهلي كسب", "فريدة محدش نادى عليا وانا نايم", "فريدة ابعتي رسالة لماما قوليلها ان في مشكلة في العربية", "فريدة ما تصورينيش دلوقتي"]) {
    const W = await home(); shots(W); call(W, t, 2600, -30, { sure: true }); await W.run(10000); ok(W.G.turns.length > 0 && W.aloud().n > 0, t + ": " + W.S.tl.join("|")); same(W.N.posts.filter((x) => /farida\/report/.test(x.u || x.url || "")).length, 0, "no report: " + t); }
});
it("build 149: one «يا ماما …» doesn't make her strict with him", async () => {
  if (!words()) return; const W = await home(); call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(8000); W.say("يا ماما هات المفتاح وانت طالع", 1900, -30); await W.run(5000); same(W.S.talkAt.length, 1, "counted once");
});

(async () => {
  const t0 = Date.now();
  for (const [t, f, w] of ALL) { way = w; name = "[" + w + "] " + t.split(":")[0]; const k = fails.length; try { await f(); } catch (e) { fails.push(name + ": " + (e && e.stack || e)); } if (process.argv[3] || only) console.log((fails.length === k ? "ok   " : "FAIL ") + "[" + w + "] " + t); }
  if (fails.length) { console.log(fails.length + " of " + n + " failed:\n" + fails.map((x) => " - " + x).join("\n")); process.exit(1); }
  console.log("no errors (" + n + " checks, " + ALL.length + " talks, " + (Date.now() - t0) + " ms)");
})();
