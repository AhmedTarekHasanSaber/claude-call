// node farida/tests/engine_test.js: how a talk with her goes, from her name to her goodbye, against a made-up room, Google
// and NAS on a fast clock (engine_fake.js), with the real talk.js, live.js, turn.js and voice-tablet.js.
// Dec 22, he said: «فريده بتتكلم من غير ماحد ينادي اسمها / ولما نناديها متردش او تتاخر فالرد / و سعات كتير ترد غلط / و بتقول
// مع السلامه كتير و متردش علي كلامنا»: each of the four has its rows here. Prints «no errors» and exits 0.
"use strict";
const { world } = require("./engine_fake.js");
const fails = []; let n = 0, name = "";
const ok = (c, what) => { n++; if (!c) fails.push(name + ": " + what); return !!c; };
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ": " + JSON.stringify(a) + " ≠ " + JSON.stringify(b));
const ALL = [], only = process.argv[2];
const it = (t, f) => { if (!only || t.includes(only)) ALL.push([t, f]); };
/** a room she lives in: her page is up, her settings came, a session is ready (somebody is in front) */
async function home(o) { const W = world(o); await W.run(9000); return W; }
/** he calls her; the NAS writes it down. sure: true = heard twice at once, else the second hearing says `again` */
function call(W, text, ms, db, x) { x = x || {}; W.N.hear = () => ({ text, name: true, sure: !!x.sure }); return W.say(text, ms, db == null ? -30 : db); }
const texts = (ws) => ws.sent.map((x) => x.m.clientContent ? x.m.clientContent.turns[0].parts.map((p) => p.text || "").join("") : (x.m.realtimeInput && x.m.realtimeInput.text) || "").filter(Boolean);

it("her name and an ask: answered in seconds, by the ready session, only his words sent", async () => {
  const W = await home();
  ok(W.S.warm && W.S.warm.ok, "a session waits while somebody is in front"); same(W.kinds(W.G.sockets[0]), ["setup"], "nothing of the room goes to it");
  const s = call(W, "فريدة الساعة كام دلوقتي", 1700); await W.run(6000);
  const ws = W.G.sockets[0], a = W.aloud();
  same(W.kindsOf(ws).slice(0, 5), ["setup", "note", "start", "audio", "end"], "the time as a silent note, then his turn with our own marks");
  ok(!W.kinds(ws).includes("streamEnd") && !W.kinds(ws).includes("say"), "nothing else asks her to talk");
  same(W.G.turns.map((t) => t.text), ["فريدة الساعة كام دلوقتي"], "Google heard his whole sentence, once");
  const f = W.G.turns[0].frames; ok(f.every((x, i) => !i || x === f[i - 1] + 1), "every frame once, in order"); ok(f[0] <= W.frameAt(s.from), "from a little before his first word");
  ok(W.G.turns[0].at - s.to <= 900, "his turn is over 0.7 s after his last word: " + (W.G.turns[0].at - s.to));
  ok(a.first - s.to < 2300, "her voice comes " + Math.round(a.first - s.to) + " ms after his last word (Google's own 0.9 s in it)");
  same([W.S.dbt.yes, W.S.dbt.no, W.S.answers, W.S.turns], [1, 0, 1, 1], "counted"); ok(W.S.lat.r[0] > 1000 && W.S.lat.r[0] < 2600, "her heartbeat says how long he waited: " + W.S.lat.r[0]);
  ok(/no.*server|clientContent/.test("clientContent") && ws.sent[1].m.clientContent.turnComplete === false, "the note starts no turn");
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
  const W = await home(); W.N.again = () => null; W.G.answer = () => ({ words: "أيوه", ms: 600, sec: 1, wrote: "" }); const s = call(W, "فريدة قوليلي نكتة", 1500); await W.run(8000);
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
  same(W.G.turns.length, 1, "the TV starts no turn"); ok(!W.kinds(W.G.sockets[0], at).includes("audio"), "nothing of it is sent");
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
  const W = await home(); W.G.answer = () => ({ silent: 1, wrote: "" }); W.G.kick = (t) => ({ words: "أيوه؟", ms: 500, sec: .7 }); const s = call(W, "فريدة", 600, -30); await W.run(8500);
  same(texts(W.G.sockets[0]).filter((t) => /كان ليكي/.test(t)).length, 1, "one nudge"); ok(W.aloud().n > 0 && W.aloud().first - s.to < 6200, "she answered at " + (W.aloud().first - s.to)); same(W.G.sockets.filter((x) => x.n).length, 1, "on the same session");
});
it("tools: a face game before any word asks for a small word; after her words it stays silent, beside the answer", async () => {
  const W = await home(); let back = [];
  W.G.toolBack = (r) => { back.push(r); return r[0].scheduling === "SILENT" ? null : { words: "يلا!", ms: 400, sec: .6 }; };
  W.G.answer = (t, ws, k) => k === 1 ? { ms: 500, tools: [{ name: "make_faces", args: { style: "funny" } }], sec: 0 } : { words: "آه", ms: 400, sec: .6, tools: [{ name: "face", args: { mood: "love" } }], toolMs: 700 };
  const s = call(W, "فريدة العبي معايا أشكال بوشك", 1900); await W.run(6500);
  same(back.length, 1, "the game ran once"); ok(back[0] && back[0][0].scheduling === undefined && /كلمة/.test(back[0][0].response.result), "she is asked for a small word: " + JSON.stringify(back[0])); ok(W.aloud().n > 0 && W.aloud().first - s.to < 3000, "he hears her");
  same(W.S.state, "open", "no goodbye to a child who asks for a game"); W.say("حلو قوي يا حبيبتي", 1300, -31); await W.run(5000);
  ok(back[1] && back[1][0].scheduling === "SILENT" && !("scheduling" in back[1][0].response), "a face after her words: silent, said beside the answer: " + JSON.stringify(back[1]));
});
it("a tool Google took back is not answered", async () => {
  const W = await home(); let back = 0; W.G.toolBack = () => { back++; return null; }; W.N.hear = () => ({ text: "فريدة شغلي الدفاية", name: true, sure: true }); const post = W.win.fetch;
  W.win.fetch = (u, q) => /farida\/cmd/.test(u) ? new Promise((y) => W.later(() => post(u, q).then(y), 3000)) : post(u, q);
  W.G.answer = (t, ws) => { ws.back({ toolCallCancellation: { ids: ["f1-0"] } }, 1500); return { ms: 400, tools: [{ name: "send_command", args: { command: "شغل الدفاية" } }], sec: 0 }; };
  W.say("فريدة شغلي الدفاية", 1500, -30); await W.run(9000); same(back, 0, "no answer to a call that was taken back");
});
it("the house's answer waits for his words and hers", async () => {
  const W = await home(); W.G.answer = () => ({ words: "حاضر", ms: 600, sec: 2 }); W.G.kick = () => ({ words: "النور اتقفل", ms: 400, sec: 1 }); const s = call(W, "فريدة اقفلي النور", 1500); await W.until(() => W.G.turns.length); W.T.tell("(رد البيت: اتقفل)", "house"); await W.run(300);
  ok(!texts(W.G.sockets[0]).some((t) => /رد البيت/.test(t)), "not while he waits for his answer"); await W.run(6500);
  const i = W.G.sockets[0].sent.find((x) => JSON.stringify(x.m).includes("رد البيت")), a = W.aloud(); ok(i && i.at > s.to + 1500, "said in the gap after hers"); same(a.ids, [1, 2], "his answer first, then the house's"); ok(!a.cut, "nothing cut");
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
  same(W.S.offUntil, 0, "she is never «out»"); ok(!W.G.sockets.slice(-1)[0].model.includes("gemini-4"), "not asked again today");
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
  const W = await home(); W.G.sockets.forEach((x) => { x.dead = true; }); const s = call(W, "فريدة الساعة كام", 1400, -30, { sure: true }); await W.run(11000);
  same(W.G.turns.map((t) => t.text), ["فريدة الساعة كام"], "the new session heard it"); ok(W.aloud().n > 0 && W.aloud().first - s.to < 10500, "answered after all: " + (W.aloud().first - s.to));
});
it("he goes on for 14 s: cut at 12, the rest goes too", async () => {
  const W = await home(); W.G.answer = (t, ws, k) => k === 1 ? { silent: 1, wrote: "فريدة بقولك ايه" } : { words: "فهمت", ms: 600, sec: 1 }; call(W, "فريدة بقولك ايه انا النهارده كنت", 14500, -29); await W.run(20000);
  same(W.S.caps, 1, "one cap"); const f = [].concat(...W.G.turns.map((t) => t.frames)), u = new Set(f); same(u.size, f.length, "no frame twice"); const miss = f[f.length - 1] - f[0] + 1 - u.size; ok(miss >= 0 && miss < 40, "hardly a frame lost between the two: " + miss); ok(W.aloud().n > 0, "answered");
});
it("a room with no name in it opens nothing", async () => {
  const W = await home(); W.N.hear = () => ({ text: "الجو حلو النهارده", name: false }); for (let i = 0; i < 6; i++) { W.say("كلام كتير", 3000, -32); await W.run(5000); }
  same([W.S.state, W.G.turns.length, W.aloud().n, W.S.turns], ["idle", 0, 0, 0], "silent"); same(W.kinds(W.G.sockets[0]).filter((k) => k !== "setup" && k !== "audio"), [], "nothing but a tick of silence goes to the ready session"); same(W.G.sockets[0].frames.length, 0, "never a frame of the room");
});
it("the ready session: only with somebody around, kept alive, renewed, gone when she must be silent", async () => {
  const W = world({ face: 0 }); await W.run(20000); same(W.G.sockets.length, 0, "nobody: none"); W.face = 1; await W.run(6000); same(W.G.sockets.length, 1, "a face: one");
  await W.run(110000); same(W.kinds(W.G.sockets[0]).filter((k) => k === "audio").length, 2, "a tick each 50 s"); await W.run(12 * 60000); same(W.G.sockets.length, 2, "renewed after 12 min"); ok(W.S.warm.ok, "ready");
  W.win.Shush = { silent: true }; await W.run(3000); ok(!W.S.warm, "silent: closed"); W.win.Shush.silent = false; await W.run(8000); ok(W.S.warm && W.S.warm.ok, "back"); W.Ears.muted = true; await W.run(3000); ok(!W.S.warm, "mic closed: closed");
});
it("the older voice: no note in the middle, its sound rules", async () => {
  const W = await home({ conf: { talk: { models: ["gemini-2.5-flash-native-audio-preview-09-2025"] } } }); await W.run(4000);
  const ws = W.G.sockets.slice(-1)[0]; ok(/09-2025/.test(ws.model), "chosen from the house: " + ws.model); const s = call(W, "فريدة الساعة كام", 1400); await W.run(5000);
  const w2 = W.G.turns[0].ws; ok(!W.kinds(w2).includes("note"), "no silent note to it: " + W.kindsOf(w2).join(" ")); ok(W.aloud().first - s.to < 2400, "answered");
  same(w2.setup.realtimeInputConfig.automaticActivityDetection, { disabled: true }, "our own marks for it too"); ok(w2.setup.generationConfig.thinkingConfig && w2.setup.generationConfig.thinkingConfig.thinkingBudget === 0, "no thinking time");
});
it("a talk's review: her memory gets the words and the timeline's codes", async () => {
  const W = await home(); call(W, "فريدة الساعة كام", 1400); await W.run(25000); same(W.mind.length, 1, "one talk"); const m = W.mind[0] || { lines: [], log: [] };
  same(m.lines.map((l) => l.who), ["he", "she"], "both sides"); ok(m.log.some((x) => / her$/.test(x)) && m.log.every((x) => /^\d+ [A-Za-z0-9-]+$/.test(x)), "codes only: " + m.log.join(","));
});
it("what waited for her name is said after his first answer; a short talk gives it back", async () => {
  const W = await home(); W.T.social("(قولي لهم إن العشا جاهز)", "news"); W.G.kick = () => ({ words: "العشا جاهز", ms: 400, sec: 1 }); call(W, "فريدة الساعة كام", 1400); await W.run(9000);
  const ws = W.G.turns[0].ws, said = texts(ws).filter((t) => /العشا جاهز/.test(t)); same(said.length, 1, "said once"); ok(ws.sent.findIndex((x) => JSON.stringify(x.m).includes("العشا")) > ws.sent.findIndex((x) => x.m.realtimeInput && x.m.realtimeInput.activityEnd), "after his ask"); same(W.aloud().ids, [1, 2], "his answer first");
  const V = await home(); V.T.social("(خبر)", "news"); V.G.answer = () => ({ words: "سلام", ms: 500, sec: .6 }); call(V, "فريدة مع السلامة", 1300); await V.run(4200); same([V.S.state, V.S.lastEnd], ["idle", "goodbye"], "a short talk"); same(V.S.onWake.length, 1, "it waits for her next name");
});

(async () => {
  const t0 = Date.now();
  for (const [t, f] of ALL) { name = t.split(":")[0]; const k = fails.length; try { await f(); } catch (e) { fails.push(name + ": " + (e && e.stack || e)); } if (process.argv[3] || only) console.log((fails.length === k ? "ok   " : "FAIL ") + t); }
  if (fails.length) { console.log(fails.length + " of " + n + " failed:\n" + fails.map((x) => " - " + x).join("\n")); process.exit(1); }
  console.log("no errors (" + n + " checks, " + ALL.length + " talks, " + (Date.now() - t0) + " ms)");
})();
