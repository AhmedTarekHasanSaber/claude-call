// node farida/tests/sing_test.js: a wish for a song, from her name to «نغني واحدة تانية؟» (build 91; he said, Dec 23: «عايز فريده تابلت … تتعلم تغني مقاطع من اغاني … للاطفال»).
// The real talk.js, songs.js and kept.js against the made-up room, Google and NAS of engine_fake.js. What a wish sounds like is songs_test.js's; what is on the screen, songs_ui.js's.
// Prints «no errors» and exits 0.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), { world } = require("./engine_fake.js"), A = path.join(__dirname, "../app/src/main/assets/");
const SONGS = fs.readFileSync(process.env.SONGS_JS || A + "songs.js", "utf8"), KEPT = fs.readFileSync(A + "kept.js", "utf8");
const fails = []; let n = 0, name = ""; const ok = (c, what) => { n++; if (!c) fails.push(name + ": " + what); return !!c; }, same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ": " + JSON.stringify(a) + " ≠ " + JSON.stringify(b));
const ALL = [], only = process.argv[2], it = (t, f, ways) => { if (!only || t.includes(only)) for (const w of ways || ["words"]) ALL.push([t, f, w]); };
const song = (id, title, ask) => ({ id, lang: id.slice(-2), title, ask, file: "songs/" + id + ".ogg", dur: 20, bpm: 120, beat: .5, bar: 4, at0: 1, lines: [{ t: 2, e: 6, w: [[title, 2]] }, { t: 7, e: 18, w: [[title, 7]] }], cues: [] });
const BOOK = () => [song("star-ar", "نجمة نجمة إنتي إيه", ["نجمه", "نجوم"]), song("fox-ar", "التعلب فات فات", ["التعلب", "تعلب"]), song("baba-ar", "بابا جه من الشغل جه", ["بابا جه"]), song("happy-en", "If you're happy and you know it", ["happy", "هابي"])];
const HERE = [{ id: "here1", t: "أيوه؟ أنا هنا.", file: "kept/here1.ogg", dur: 1 }, { id: "here2", t: "نعم؟ أنا سامعة أهو.", file: "kept/here2.ogg", dur: 1 }];
const LINES = { sing: [{ id: "sing1", t: "يلا نغني سوا!", file: "kept/sing1.ogg", dur: .9 }], more: [{ id: "more1", t: "نغني واحدة تانية؟", file: "kept/more1.ogg", dur: 1 }, { id: "more2", t: "حلوة؟ نغني كمان واحدة؟", file: "kept/more2.ogg", dur: 1 }] };
/** her house, a session ready, with her songs in it: W.sung = what the speaker got, [song or sentence, when]; the songs' clock is the room's */
async function home(o) {
  const W = world(Object.assign({}, o, { before: (win, W) => {
    if (o && o.gone) W.lost = o.gone;
    W.sung = []; const secs = (f) => (/^songs/.test(f) ? 20 : 1), sil = (f) => ({ duration: secs(f), file: f, getChannelData: () => new Float32Array(24000 * secs(f)).fill(.1) });
    const from = new WeakMap(); class Off { async decodeAudioData(b) { return sil(from.get(b) || "?"); } }   // (each sound knows the file it came from)
    class Speaker { constructor() { this.state = "running"; this.destination = {}; } get currentTime() { return W.now / 1000; } async resume() {} async close() { this.state = "closed"; for (const s of this.l || []) if (s.to > W.now) s.to = W.now; }
      createGain() { const c = this; return { gain: { value: 1, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, c }; }
      createBufferSource() { const c = this; return { connect() {}, disconnect() {}, start(t) { const s = { f: this.buffer.file, at: Math.round(t * 1000), to: Math.round(t * 1000 + this.buffer.duration * 1000) }; (c.l = c.l || []).push(s); W.sung.push(s); } }; } }
    const w = { document: null, console: win.console, performance: win.performance, setTimeout: win.setTimeout, clearTimeout: win.clearTimeout, localStorage: win.localStorage, AudioContext: Speaker, OfflineAudioContext: Off, Date: win.Date, get Talk() { return win.Talk; }, get Shush() { return win.Shush; }, get FaridaPals() { return win.FaridaPals; },
      fetch: async (f) => { if (W.lost && f.includes(W.lost)) return { ok: false, status: 404 }; return { ok: true, arrayBuffer: async () => { const b = new ArrayBuffer(8); from.set(b, f); return b; } }; }, FaridaPlug: { policy: () => !W.calm, on() {} }, FaridaDiag: { add: (k, e, x) => W.logs.push("DIAG " + k + " " + (e && e.message || e) + " " + (x || "")) } };
    if (!(o && o.none)) w.FaridaSongBook = BOOK(); if (!(o && o.mute)) w.FaridaKeptBook = o && o.here ? Object.assign({ here: HERE }, LINES) : LINES; w.window = w; vm.createContext(w); vm.runInContext(SONGS, w, { filename: "songs.js" }); vm.runInContext(KEPT, w, { filename: "kept.js" }); w.FaridaSongs.clock = () => W.now;
    win.FaridaSongs = w.FaridaSongs; win.FaridaKept = w.FaridaKept; W.F = w.FaridaSongs; if (o && o.with) o.with(win, W);
  } })); await W.run(9000); return W;
}
const call = (W, text, ms, db, x) => { x = x || {}; W.N.hear = () => ({ text, name: true, sure: !!x.sure }); return W.say(text, ms, db == null ? -30 : db); };
/** a noise of ms, that long from now */
const segAt = (W, wait, ms, db) => { const s = W.say("", ms, db); s.from += wait; s.to += wait; };
const songsOf = (W, from) => W.sung.filter((s) => /^songs/.test(s.f) && s.at >= (from || 0)), clips = (W) => W.sung.filter((s) => /^kept/.test(s.f));
/** everything asked of her voice at Google */
const asked = (W, from) => W.G.voices.flatMap((ws) => ws.sent.filter((x) => x.at >= (from || 0) && !x.m.setup)).map((x) => JSON.stringify(x.m)).filter((t) => /"text":/.test(t));

it("«فريدة غنيلي أغنية»: the song itself, at once, with «يلا نغني سوا» over its first notes; nothing is asked of Google", async () => {
  const W = await home(), s = call(W, "فريدة غنيلي أغنية", 1500); await W.run(5000); const l = songsOf(W);
  same(l.map((x) => x.f), ["songs/star-ar.ogg"], "one song, an Arabic one: " + W.S.logs.slice(-8).join(" | ")); ok(l[0] && l[0].at - s.to < 2300, "his last word → its first note: " + (l[0] && l[0].at - s.to) + " ms"); same(asked(W), [], "not a word to Google's voice");
  same(clips(W).map((x) => x.f), ["kept/sing1.ogg"], "her sentence"); ok(clips(W)[0].to <= l[0].at + 2000, "over before the first sung word"); same([W.S.state, W.F.on, W.S.lastEnd, W.S.asleep], ["idle", true, "sings", false], "the talk is closed, her eyes are open");
  ok(W.mind.length === 1 && W.mind[0].lines.some((x) => /غنّت أغنية «نجمة/.test(x.t)) && W.mind[0].lines.some((x) => x.r === "he"), "she remembers what she sang: " + JSON.stringify(W.mind.map((m) => m.lines))); ok(/ sing/.test(W.mind[0].log.join(" ")), "marked");
});
it("sung to its end: «نغني واحدة تانية؟» in her own kept voice, and she listens; «أيوه» = another one; three in a row, then she only listens", async () => {
  const W = await home(); call(W, "فريدة غنيلي أغنية", 1500); await W.run(5000); const end = () => W.until(() => !W.F.on, 40000);
  for (let i = 1; i <= 4; i++) {
    await end(); const t0 = W.now; await W.run(3200); same([W.S.state, W.S.openWhy], ["open", "song"], i + ": she listens"); const a = W.aloud(t0); if (i < 4) { ok(a.n > 0 && a.last - a.first > 800 && a.last - a.first < 1200, i + ": her question is heard: " + JSON.stringify(a)); ok(/؟$/.test(W.S.herLast), "she knows what she asked: " + W.S.herLast); } else same(a.n, 0, "the fourth time not a word");
    same(asked(W), [], "Google wasn't needed"); const k = songsOf(W).length; W.say(i < 4 ? "أيوه" : "غني التعلب", 700, -28); await W.run(3500); same(songsOf(W).length, k + 1, i + ": another song: " + W.S.logs.slice(-6).join(" | "));
  }
  const f = songsOf(W).map((x) => x.f); ok(new Set(f.slice(0, 4)).size === 4, "four different ones: " + f.join(" ")); same(f[4], "songs/fox-ar.ogg", "the one named");
});
it("nobody answers her offer: she is quiet again by herself, and it isn't counted as a call of nobody's", async () => {
  const W = await home(); call(W, "فريدة غني نجمة", 1500); await W.run(5000); await W.until(() => !W.F.on, 40000); const nr = W.S.nr, a = asked(W).length; await W.run(16000); same([W.S.state, W.S.lastEnd, W.S.nr - nr, asked(W).length - a], ["idle", "no reply", 0, 0], "closed"); W.N.hear = () => ({ text: "أيوه", name: false }); W.say("أيوه", 700, -28); await W.run(4000); same(songsOf(W).length, 1, "«أيوه» to somebody else, later: nothing");
});
it("«لأ كفاية» to her offer, or anything else: her own voice answers, knowing what she sang and asked", async () => {
  const W = await home(); W.G.answer = () => ({ words: "ماشي يا قمر، وقت ما تحبي", ms: 700, sec: 1.5 }); call(W, "فريدة غني التعلب", 1500); await W.run(5000); await W.until(() => !W.F.on, 40000); await W.run(3000); W.say("لأ شكرا عايزة أشرب", 1100, -28); await W.run(5000);
  const q = W.G.turns.map((t) => t.all); ok(q.length >= 1 && /لسه مغنية لهم بصوتك أغنية «التعلب/.test(q[0]) && /وسألتيهم: «/.test(q[0]) && /عايزة أشرب$/.test(q[0]), "asked with it: " + q.join(" | ")); ok(W.aloud().n > 0 && songsOf(W).length === 1, "she answers");
});
it("«بتعرفي أغاني إيه؟»: her line with three of them, word for word; then the name of one is enough", async () => {
  const W = await home(); W.G.answer = (q) => ({ words: (/«([^]*)»$/.exec(q) || [0, "طيب"])[1], ms: 700, sec: 4 }); call(W, "فريدة بتعرفي أغاني إيه", 1700); await W.run(9000);
  const t = W.G.turns[W.G.turns.length - 1].all; ok(/^قولي بصوتك الجملة دي زي ما هي يا فريدة: «بعرف أغاني كتير! نجمة نجمة إنتي إيه، والتعلب فات فات، وبابا جه من الشغل جه\. أغنيلكم أنهي واحدة؟»$/.test(t), t); same(songsOf(W).length, 0, "nothing sung yet"); W.say("التعلب", 800, -28); await W.run(4000); same(songsOf(W).map((x) => x.f), ["songs/fox-ar.ogg"], "that one");
});
it("in a talk that is on: a joke, then «كمان واحدة» is another joke; «غنيلي» stops what she is saying and she sings", async () => {
  const W = await home(); W.G.answer = () => ({ words: "مرة واحد راح للدكتور", ms: 700, sec: 6 }); call(W, "فريدة غني نجمة", 1500); await W.run(5000); await W.until(() => !W.F.on, 40000); await W.run(3000); W.say("قوليلي نكتة", 1000, -28); await W.run(9500); const k = W.G.turns.length; ok(k >= 1, "the joke is asked"); W.say("كمان واحدة", 900, -28); await W.run(3000); ok(W.G.turns.length > k && songsOf(W).length === 1, "one more joke: " + W.G.turns.slice(-1)[0].all);
  W.say("بس خلاص غنيلي أغنية", 1300, -14); let under = 0; for (let i = 0; i < 90; i++) { await W.run(50); if (W.aloudNow() && W.F.on) under += 50; } same(songsOf(W).length, 2, "she sings: " + W.S.tl.slice(-8).join(" ")); same(under, 0, "nothing of the joke is heard under the song");
});
it("her name in the middle of a song: it ends and she listens; «كفاية» needs no name; a hello of her own waits", async () => {
  const W = await home(); W.G.answer = () => ({ words: "أيوه يا حبيبتي", ms: 600, sec: 1 }); W.G.kick = W.G.answer; call(W, "فريدة غني نجمة", 1500); await W.run(7000); ok(W.F.on, "on"); W.N.hear = () => ({ text: "نجمه نجمه انتي ايه", name: false });
  same(await W.T.hello({ text: "(سلمي على هنا)" }), false, "nobody is greeted over it"); ok(W.F.on && W.S.state === "idle", "it goes on"); const s = call(W, "فريدة الساعة كام", 1400, -14); await W.run(3500); ok(!W.F.on && W.S.state === "open", "her name ended it: " + W.S.state + " " + W.S.logs.slice(-5).join(" | ")); ok(songsOf(W)[0].to < s.to + 2000, "at once"); await W.run(3000); ok(asked(W).some((x) => /الساعة كام/.test(x)), "and she answers it"); same(W.S.openWhy, "her name", "a talk like any other");
  W.T.close("test"); W.N.hear = () => ({ text: "", name: false }); await W.run(30000); call(W, "فريدة غني التعلب", 1500); await W.run(6000); ok(W.F.on, "again on"); W.N.hear = () => ({ text: "كفاية", name: false }); W.say("كفاية", 900, -14); await W.run(3500); same([W.F.on, W.S.state], [false, "idle"], "«كفاية» ends it, no talk opens: " + W.S.logs.slice(-4).join(" | "));
});
it("maybe her name (heard once): the song waits for the second hearing; it says no: not a note", async () => {
  let W = await home(); W.N.again = { name: true, ms: 1500 }; call(W, "فريدة غنيلي أغنية", 1500, -30); await W.run(6000); same(songsOf(W).length, 1, "yes: she sings");
  W = await home(); W.N.again = { name: false, ms: 1200 }; W.N.hear = () => ({ text: "فريدة", name: true, sure: false }); W.say("عايزين أغنية حلوة في العربية", 1800, -36); await W.run(9000); same([songsOf(W).length, W.S.state], [0, "idle"], "no: nothing");
});
it("a prayer's calm minutes: she answers him as she always did; silent: in writing, how to bring her voice back; a lost sound: her own voice", async () => {
  let W = await home(); W.calm = true; call(W, "فريدة غنيلي أغنية", 1500); await W.run(6000); ok(songsOf(W).length === 0 && W.G.turns.length >= 1 && /غنيلي أغنية$/.test(W.G.turns[0].all), "asked: " + W.G.turns.map((t) => t.all).join("|"));
  W = await home(); W.win.Shush = { silent: true, since: 1 }; await W.T.writeTalk("فريدة غنيلي أغنية", true); await W.run(1500); same(songsOf(W).length, 0, "not a sound"); ok(W.S.logs.some((l) => /her voice was asked for/.test(l)), "told: " + W.S.logs.slice(-3).join(" | "));
  W = await home(); W.lost = "songs/"; call(W, "فريدة غنيلي أغنية", 1500); await W.run(9000); ok(songsOf(W).length === 0 && asked(W).some((x) => /غنيلي أغنية/.test(x)), "no such file: " + W.S.logs.slice(-5).join(" | "));
});
it("her voice is used up for today, or there is no internet: a song needs neither", async () => {
  const W = await home(); await W.T.writeTalk("غنيلي أغنية التعلب", true); await W.run(1500); same(songsOf(W).map((x) => x.f), ["songs/fox-ar.ogg"], "sung: " + W.S.logs.slice(-3).join(" | ")); ok(!W.T.writing(), "nothing is written about it");
});
it("Google's voice calls the tool by itself: her sentence first, then the song; what he says meanwhile wins", async () => {
  let W = await home(), back = ""; W.G.answer = () => ({ ms: 500, tools: [{ name: "play", args: { game: "song" } }], sec: 0 }); W.G.toolBack = (fr) => { back = JSON.stringify(fr); return { words: "يلا نغني سوا!", ms: 500, sec: 1.4 }; };
  call(W, "فريدة هو انتي صوتك حلو في الغنا", 1900); await W.run(9000); ok(/الأغنية هتبدأ لوحدها/.test(back), "told: " + back); const a = W.aloud(), s = songsOf(W)[0]; ok(s && a.n > 0 && s.at >= a.last, "after her sentence: " + JSON.stringify([a.last, s && s.at])); ok(s && s.at - a.last < 2500, "soon after it: " + (s && s.at - a.last));
  W = await home(); W.G.answer = (q) => (/صوتك حلو/.test(q) ? { ms: 500, tools: [{ name: "play", args: { game: "song" } }], sec: 0 } : { words: "حاضر، مش هغني", ms: 500, sec: 1 }); W.G.toolBack = () => ({ words: "يلا نغني سوا! أنا بحب الأغاني أوي", ms: 500, sec: 3 }); call(W, "فريدة هو انتي صوتك حلو في الغنا", 1900); await W.run(3300); W.say("لأ مش عايزة أغاني دلوقتي", 1400, -12); await W.run(7000);
  same(songsOf(W).length, 0, "he changed his mind: " + W.S.tl.slice(-10).join(" "));
});
it("no songs in the house (or none of her kept sentences): everything as before", async () => {
  let W = await home({ none: true }); call(W, "فريدة غنيلي أغنية", 1500); await W.run(6000); ok(W.G.turns.length >= 1 && /غنيلي أغنية$/.test(W.G.turns[0].all), "asked as before"); same(W.sung.length, 0, "nothing sung");
  W = await home({ mute: true }); call(W, "فريدة غنيلي أغنية", 1500); await W.run(5000); same([songsOf(W).length, clips(W).length], [1, 0], "a song without her sentence"); await W.until(() => !W.F.on, 40000); await W.run(3000); same([W.S.state, W.S.openWhy], ["open", "song"], "she listens after it"); W.say("كمان واحدة", 800, -28); await W.run(3500); same(songsOf(W).length, 2, "one more");
});
it("she called a child to sing: «أيوه» and she sings", async () => {
  const W = await home({ with: (win) => { win.FaridaPals = { friend: () => ({ name: "هنا", g: 1 }), line: () => "", unfinished: () => "", near: () => true, calm: () => false, agreed: (t) => (/^\s*(?:ايوه|أيوه)/.test(t) ? "song" : "") }; } }); W.G.kick = () => ({ words: "هنا! اتعلمت أغنية جديدة، تيجي تغنيها معايا؟", ms: 700, sec: 2.5 });
  const ok1 = await W.T.hello({ text: "قولي", call: true, line: "هنا! اتعلمت أغنية جديدة، تيجي تغنيها معايا؟" }, { wait: 15000, pal: { ids: ["p1"], th: "song" } }); ok(ok1, "she called"); await W.run(5000); W.say("أيوه", 700, -28); await W.run(4000); same(songsOf(W).length, 1, "she sings: " + W.S.tl.join(" "));
});
// ---- build 91: only her name was said: «أيوه؟ أنا هنا.» at once, a kept sentence of hers (he said, Dec 23: «لما نناديها متردش او تتاخر فالرد»)
const HEREW = /ناداكي باسمك ورديتي عليه خلاص: «(?:أيوه|نعم)؟/;
it("«فريدة» and no more: «أيوه؟ أنا هنا.» at once and nobody at Google is asked; what he says then is, with a word that she has answered him", async () => {
  const W = await home({ here: true }); W.G.answer = () => ({ words: "الساعة تسعة", ms: 900, sec: 1.2 }); const s = call(W, "فريدة", 700, -30, { sure: true }); await W.until(() => W.S.state === "open", 6000); const t0 = W.now; await W.run(1500);
  const a = W.aloud(); ok(a.n > 0 && a.first - t0 < 350, "her talk is open → her voice: " + (a.first - t0) + " ms"); ok(a.last - a.first > 800 && a.last - a.first < 1200, "the whole sentence: " + JSON.stringify(a)); same(asked(W), [], "Google wasn't asked"); ok(/^(?:أيوه|نعم)؟/.test(W.S.herLast), "she knows what she said: " + W.S.herLast); ok(W.S.tl.some((x) => /end-name/.test(x)) && W.S.tl.some((x) => / kept/.test(x)) && W.S.tl.some((x) => / aloud/.test(x)), "marked: " + W.S.tl.join(" ")); void s;
  W.say("الساعة كام دلوقتي", 1300, -30); await W.run(5500); const q = W.G.turns.map((t) => t.all); same(q.length, 1, "one ask: " + q.join(" | ")); ok(HEREW.test(q[0]) && /الساعة كام دلوقتي$/.test(q[0]), "with the word: " + q[0]); ok(W.aloud(t0 + 2600).n > 0, "and she answers");
  await W.until(() => W.S.state === "idle", 40000); ok(W.mind.length === 1 && W.mind[0].lines.filter((x) => x.r === "she").length === 2, "both answers of hers are remembered: " + JSON.stringify(W.mind.map((m) => m.lines.map((x) => x.r + ":" + x.t))));
});
it("her name and what he wants behind a breath, or in the same breath: he is answered, no word of his is lost", async () => {
  for (const gap of [200, 500, 900, 1400, 2200]) { const W = await home({ here: true }); W.G.answer = () => ({ words: "الساعة تسعة", ms: 900, sec: 1.2 }); call(W, "فريدة", 700, -30, { sure: true }); await W.run(gap); W.say("الساعة كام دلوقتي", 1300, -30); await W.run(9000); const q = W.G.turns.map((t) => t.all); ok(q.length && /الساعة كام دلوقتي$/.test(q[q.length - 1]), gap + " ms: asked with his words: " + q.join(" | ") + " // " + W.S.tl.join(" ")); ok(W.aloudNow() || W.aloud().n > 1, gap + ": answered"); same(W.S.lastEnd === "no reply", false, gap + ": the talk goes on"); }
  const W = await home({ here: true }); W.G.answer = () => ({ words: "الساعة تسعة", ms: 900, sec: 1.2 }); call(W, "فريدة الساعة كام", 1500, -30, { sure: true }); await W.run(6000); ok(!W.S.tl.some((x) => / kept/.test(x)) && W.G.turns.length >= 1, "all in one breath: no «أيوه؟» before the answer: " + W.S.tl.join(" "));
});
it("maybe her name: not a word before the second hearing; it says no: silence. A name with no sound of the sentence: Google's voice as before", async () => {
  let W = await home({ here: true }); W.N.again = { name: false, ms: 1500 }; W.N.hear = () => ({ text: "فريدة", name: true, sure: false }); W.say("شيلي الزبالة", 800, -34); await W.run(9000); same([W.aloud().n, W.S.state], [0, "idle"], "not her name: nothing is heard: " + W.S.tl.join(" "));
  W = await home({ here: true }); W.N.again = { name: true, ms: 1500 }; W.G.answer = () => ({ words: "أيوه، أنا معاك أهو", ms: 900, sec: 1.2 }); W.N.hear = () => ({ text: "فريدة", name: true, sure: false }); W.say("فريدة", 700, -34); await W.run(9000); ok(W.aloud().n > 0, "sure in the end: she answers: " + W.S.tl.join(" "));
  W = await home({ here: true, gone: "kept/here" }); W.G.answer = () => ({ words: "أيوه، أنا معاك أهو", ms: 900, sec: 1.2 }); call(W, "فريدة", 700, -30, { sure: true }); await W.run(7000); ok(W.G.turns.length >= 1 && /فريدة$/.test(W.G.turns[0].all) && W.aloud().n > 0, "no such file: asked of Google: " + W.G.turns.map((t) => t.all).join(" | ") + " " + W.S.tl.join(" "));
});
it("he touches her: the same sentence at once; the next words go with a word about it; silent or asleep: nothing of it", async () => {
  let W = await home({ here: true }); W.G.answer = () => ({ words: "الساعة تسعة", ms: 900, sec: 1.2 }); const t0 = W.now; W.T.open(null, W.T.TAP || "(لمسك وبصلك. قول «أيوه؟» أو كلمة ترحيب قصيرة بس واستنى)", "tap"); await W.run(1800); const a = W.aloud(); ok(a.n > 0 && a.first - t0 < 900, "touch → her voice: " + (a.first - t0) + " ms " + W.S.tl.join(" ")); same(asked(W), [], "Google wasn't asked"); W.say("الساعة كام", 1100, -30); await W.run(5000); ok(/لمسك ورديتي عليه خلاص/.test(W.G.turns[0].all) && /الساعة كام$/.test(W.G.turns[0].all), "with the word: " + W.G.turns.map((t) => t.all).join(" | "));
  W = await home({ here: true, gone: "kept/here" }); W.G.kick = () => ({ words: "أيوه؟", ms: 700, sec: 1 }); W.G.answer = W.G.kick; W.T.open(null, "(لمسك وبصلك. قول «أيوه؟» أو كلمة ترحيب قصيرة بس واستنى)", "tap"); await W.run(5000); ok(W.G.turns.length >= 1 && /يا فريدة$/.test(W.G.turns[0].all) && W.aloud().n > 0, "no such file: asked of Google: " + W.S.tl.join(" "));
});
it("he goes on while she says «أيوه؟»: softly, in a loud room, or with her sentence in the middle of his: he is answered, no word of his is lost", async () => {
  const more = async (nm, db, gap, flat) => { const W = await home({ here: true }); W.G.split = true; W.G.answer = () => ({ words: "الساعة تسعة", ms: 900, sec: 1.2 });
    if (flat) W.say("", 24000, nm, { flat: 1 }); else if (nm > -60) for (let k = 0; k < 40; k++) segAt(W, k * 560, 200 + (k * 97) % 260, nm + ((k * 5) % 7) - 3);
    await W.run(6000); call(W, "فريدة", 700, db, { sure: true }); await W.run(700 + gap); const b = W.say("الساعة كام دلوقتي", 1300, db); await W.run(1300); W.N.hear = () => ({ text: "الساعة كام دلوقتي", name: false }); await W.run(8000);
    const what = "room " + nm + ", he " + db + ", " + gap + " ms after her name", q = W.G.turns.filter((x) => /الساعة كام دلوقتي/.test(x.all)), a = W.aloud(b.to + 300); ok(q.length, what + ": asked with all of it: " + JSON.stringify(W.G.turns.map((x) => x.text)) + " " + W.S.tl.join(" ")); ok(a.n && a.first - b.to < 4500, what + ": answered " + (a.n ? a.first - b.to + " ms after him" : "never")); };
  for (const x of [[-60, -38, 1100], [-60, -38, 1700], [-60, -43, 1400], [-40, -30, 1100, 1], [-34, -30, 500, 1], [-34, -30, 650, 1], [-30, -30, 1700, 1], [-34, -30, 950], [-40, -30, 2000]]) await more(...x);
});
it("her own «أيوه؟» comes back through the room and is written: it is nobody's; his words behind it are asked without it", async () => {
  const W = await home({ here: true }); call(W, "فريدة", 700, -30, { sure: true }); await W.until(() => / kept/.test(W.S.tl.join(" ")), 6000); W.say(W.S.aiTurn, 900, -40, { who: "her" }); await W.run(5000); same(W.G.turns.length, 0, "nothing is asked: " + W.S.tl.join(" ")); same(W.S.state, "open", "she waits");
  const X = await home({ here: true }); X.G.answer = () => ({ words: "الجو حلو", ms: 900, sec: 1.2 }); call(X, "فريدة", 700, -30, { sure: true }); await X.until(() => / kept/.test(X.S.tl.join(" ")), 6000); X.say(X.S.aiTurn, 900, -40, { who: "her" }); await X.run(1000); X.say("الجو عامل إيه بكرة", 1300, -36); await X.run(6000);
  ok(X.G.turns.length && X.G.turns.every((x) => !/أنا/.test(x.text)) && /الجو عامل إيه بكرة/.test(X.G.turns[X.G.turns.length - 1].text), "his words alone: " + JSON.stringify(X.G.turns.map((x) => x.text)));
});
it("a television as loud as a room, children behind him: her name is still answered with it, and only once", async () => {
  const W = await home({ here: true }); W.G.answer = () => ({ words: "الساعة تسعة", ms: 900, sec: 1.2 }); W.say("", 14000, -46, { flat: 1 }); await W.run(4500); call(W, "فريدة", 700, -28, { sure: true }); await W.run(6000); const k = W.S.tl.filter((x) => / kept/.test(x)).length; same(k, 1, "once: " + W.S.tl.join(" ")); ok(W.aloud().n > 0, "heard");
});
// ---- what the advisor found before it shipped (Dec 24)
/** he says it in one breath and her ears at home write only that much of it */
const onlyHeard = (W, heard, text, ms, db) => { W.N.hear = () => ({ text: heard, name: true, sure: true }); return W.say(text, ms, db == null ? -30 : db); };
it("one word is enough for a wish: «فريدة غني», «فريدة شكرا», «فريدة اسكتي» are no bare name, whatever her ears at home wrote of them", async () => {
  for (const heard of ["", "فريدة"]) for (const [text, ms] of [["فريدة غني", 950], ["فريدة غنيلي", 1100]]) { const W = await home({ here: true }); W.G.answer = () => ({ words: "طيب", ms: 700, sec: 1 }); onlyHeard(W, heard || text, text, ms); await W.run(7000); same(songsOf(W).length, 1, text + " (heard as «" + (heard || text) + "»): she sings: " + W.S.tl.join(" ")); if (!heard) ok(!/ kept/.test(W.S.tl.join(" ")), text + ": no «أيوه؟» first"); }
  for (const heard of ["", "فريدة"]) for (const text of ["فريدة شكرا", "فريدة باي"]) { const W = await home({ here: true }); W.G.answer = () => ({ words: "العفو يا جميل", ms: 700, sec: 1 }); onlyHeard(W, heard || text, text, 1000); await W.run(7000); const q = W.G.turns.map((x) => x.all); ok(q.length && q[q.length - 1].endsWith(text), text + " (heard as «" + (heard || text) + "») is asked: " + q.join(" | ") + " " + W.S.tl.join(" ")); }
  const W = await home({ here: true }); call(W, "فريدة اسكتي", 1000, -30, { sure: true }); await W.run(7000); same([W.aloud().n, clips(W).length, W.S.state, W.S.lastEnd], [0, 0, "idle", "told to be quiet"], "«اسكتي»: not a sound: " + W.S.tl.join(" "));
});
it("a long sentence in one breath, of which her ears at home wrote the name alone and her pen is late: no «أيوه؟» over it, all of it is asked", async () => {
  const LONG = "فريدة عايز أعرف الساعة كام دلوقتي لو سمحتي عشان عندي معاد";
  for (const [nm, late, db] of [[-60, 1200, -30], [-60, 2400, -38], [-40, 1200, -30], [-36, 2400, -28]]) { const W = await home({ here: true }); W.G.split = true; W.G.hintMs = late; W.G.answer = () => ({ words: "الساعة تسعة", ms: 900, sec: 1.2 }); if (nm > -60) W.say("", 24000, nm, { flat: 1 }); await W.run(6000);
    const s = onlyHeard(W, "فريدة", LONG, 4200, db); await W.run(14000); const q = W.G.turns.map((x) => x.all), a = W.aloud(); ok(q.length && q[q.length - 1].endsWith(LONG), nm + "/" + late + ": asked with all of it: " + q.join(" | ") + " // " + W.S.tl.join(" ")); ok(!a.n || a.first >= s.to, nm + "/" + late + ": not a sound of hers over him: " + (a.first - s.to)); }
});
it("her name in a room where something bangs or somebody talks now and then (a noise in bursts, softer than he is or as loud): answered at once; what he says after it is asked whole", async () => {
  for (const [nm, gap] of [[-40, 0], [-34, 0], [-30, 0], [-40, 1100], [-40, 2000], [-34, 1100]]) { const W = await home({ here: true }); W.G.split = true; W.G.answer = () => ({ words: "الساعة تسعة", ms: 900, sec: 1.2 }); const Z = [], run0 = W.run; W.run = async (n) => { const end = W.now + n; while (W.now < end) { for (let i = Z.length - 1; i >= 0; i--) if (Z[i][0] <= W.now) Z.splice(i, 1)[0][1](); await run0(Math.min(40, end - W.now)); } };
    const n0 = W.now; for (let k = 0; k < 36; k++) Z.push([n0 + k * 560, () => W.say("", 200 + (k * 97) % 260, nm + ((k * 5) % 7) - 3)]); await W.run(6000); const s = call(W, "فريدة", 700, -30, { sure: true }); await W.run(700 + (gap || 2500)); const a = W.aloud(), what = "bursts at " + nm + (gap ? ", he goes on after " + gap : "");
    if (!gap) { ok(a.n && a.first - s.to < 1400 && a.first >= s.to, what + ": her voice " + (a.n ? a.first - s.to : "never") + " ms after her name: " + W.S.tl.join(" ")); same(asked(W), [], what + ": Google wasn't asked"); continue; }
    W.say("الساعة كام دلوقتي", 1300, -30); await W.run(1300); W.N.hear = () => ({ text: "الساعة كام دلوقتي", name: false }); await W.run(7000); const q = W.G.turns.map((x) => x.all); ok(q.some((x) => /الساعة كام دلوقتي$/.test(x)), what + ": all of it is asked: " + q.join(" | ") + " " + W.S.tl.join(" ")); }
});
it("he only called her in a room with a television as loud as he is: answered; the sentence of hers that comes right after her «أيوه؟» is not heard as his", async () => {
  let W = await home({ here: true }); W.say("", 24000, -30, { flat: 1 }); await W.run(6000); const s = call(W, "فريدة", 700, -29, { sure: true }); await W.run(7000); const a = W.aloud(); ok(a.n && a.first - s.to < 2600, "as loud as he is: " + (a.n ? a.first - s.to : "never") + " " + W.S.tl.join(" "));
  for (const after of [200, 400]) { W = await home({ here: true }); W.G.kick = () => ({ words: "على فكرة الجو برد النهارده", ms: 0, sec: 2 }); W.G.answer = W.G.kick; call(W, "فريدة", 700, -30, { sure: true }); await W.until(() => / kept/.test(W.S.tl.join(" ")), 6000); await W.run(1000 + after); W.T.tell("قولي إن الجو برد", "weather"); await W.until(() => W.aloudNow() && W.S.aiTurn && !/^(?:أيوه|نعم)؟/.test(W.S.aiTurn), 4000); W.say("على فكرة الجو برد النهارده", 1800, -40, { who: "her" }); await W.run(6000);
    ok(!W.G.turns.some((x) => /على فكرة الجو/.test(x.text)) && !/ he /.test(W.S.tl.join(" ").split(" kept")[1] || ""), after + " ms after it: her own words aren't his: " + JSON.stringify(W.G.turns.map((x) => x.text)) + " " + W.S.tl.join(" ")); }
});
it("a song whose sound can't be had: she sings two lines herself, told so; the tool isn't tricked a second time, and she doesn't believe she has sung", async () => {
  const W = await home(); W.lost = "songs/"; W.G.kick = () => ({ ms: 500, tools: [{ name: "play", args: { game: "song" } }], sec: 0 }); W.G.answer = W.G.kick; let back = ""; W.G.toolBack = (fr) => { back = JSON.stringify(fr); return { words: "نجمة نجمة إنتي إيه", ms: 500, sec: 2 }; }; call(W, "فريدة غنيلي أغنية", 1500); await W.run(14000);
  same(songsOf(W).length, 0, "no song"); ok(/غنّي إنتي سطرين/.test(back), "the tool says so: " + back); ok(W.aloud().n > 0, "she is heard: " + W.S.tl.join(" ")); same(W.S.state, "open", "and listens"); ok(!asked(W).some((x) => /غنّت أغنية/.test(x)), "nobody told her that she has sung");
});
it("the tool's song, and he goes on in the same breath: «لأ مش عايزة»: no song. An offer of hers ends with its talk", async () => {
  let W = await home(); W.G.answer = (q) => (/مش عايزة/.test(q) ? { words: "حاضر، مش هغني", ms: 500, sec: 1 } : { ms: 100, tools: [{ name: "play", args: { game: "song" } }], sec: 0 }); W.G.toolBack = () => ({ words: "", ms: 4000, sec: 0 }); call(W, "فريدة هو انتي صوتك حلو في الغنا", 1900); await W.until(() => W.S.toSing, 6000); ok(W.S.toSing, "the tool was called"); W.say("لأ مش عايزة أغاني دلوقتي", 1400, -28); await W.run(8000); same(songsOf(W).length, 0, "he changed his mind: " + W.S.tl.join(" "));
  W = await home(); W.G.answer = () => ({ words: "قول يا جميل", ms: 500, sec: 1 }); call(W, "فريدة غني نجمة", 1500); await W.run(5000); await W.until(() => !W.F.on, 40000); await W.run(2500); ok(W.S.songOffer > 0, "she offers one more"); await W.until(() => W.S.state === "idle", 20000); same(W.S.songOffer, 0, "nobody answered: over"); call(W, "فريدة ماشي يلا", 1100); await W.run(5000); same(songsOf(W).length, 1, "«ماشي يلا» in a new talk is no song: " + W.S.tl.join(" "));
});
it("a voice that hears him by itself: his words come in pieces, what she began to say is not heard, she sings", async () => {
  const W = await home({ conf: { talk: { models: ["gemini-4-live"] } } }); W.G.answer = () => ({ words: "حاضر هغنيلك", ms: 300, sec: 2 }); call(W, "فريدة غنيلي أغنية", 1500, -30, { sure: true }); await W.run(7000); same(songsOf(W).length, 1, "sung: " + W.S.tl.join(" ") + W.S.logs.slice(-4).join(" | ")); ok(!W.aloud(songsOf(W)[0] ? songsOf(W)[0].at : 0).n, "her own voice is quiet under it");
}, ["sound"]);

(async () => {
  for (const [t, f] of ALL) { name = t; try { await f(); } catch (e) { fails.push(t + ": " + (e && e.stack || e)); } }
  console.log(fails.length ? fails.join("\n") + "\n" + fails.length + " errors of " + n : "no errors (" + n + " checks, " + ALL.length + " talks)"); process.exit(fails.length ? 1 : 0);
})();
