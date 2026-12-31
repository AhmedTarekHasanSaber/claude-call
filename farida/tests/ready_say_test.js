// node farida/tests/ready_say_test.js: a sentence of hers that is ready as sound is heard the moment a star is touched (build 100; he said, Dec 24 at 21:29: «لما بنضغط عالنجوم او
// الاكس فالتابلت تبقي اسرع فشرح السبب»). The real talk.js against the made-up room, Google and NAS of engine_fake.js. What the board does with it: board_ui.js. Prints «no errors», exits 0.
"use strict";
const { world } = require("./engine_fake.js");
const fails = []; let n = 0, name = ""; const ok = (c, what) => { n++; if (!c) fails.push(name + ": " + what); return !!c; }, same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), what + ": " + JSON.stringify(a) + " ≠ " + JSON.stringify(b));
const ALL = [], only = process.argv[2], it = (t, f) => { if (!only || t.includes(only)) ALL.push([t, f]); };
const A = 7000, B = 9000, star = (W, o) => Object.assign({ t: "النجمة دي عشان رتبت أوضتها. كان موقف حلو أوي، برافو عليكي!", pcm: new Int16Array(24000 * 4).fill(A), at: W.now, note: "(لمسوا نجمة على لوحة النجوم، وقلتي سببها خلاص بصوتك: «النجمة دي عشان رتبت أوضتها»)" }, o || {});
const other = (W, o) => star(W, Object.assign({ t: "الإكس دي عشان زعقت. المرة الجاية هتعملي أحسن، صح؟", pcm: new Int16Array(24000 * 3).fill(B) }, o || {}));
// (a finger: the page's pointer events, and its knock at the mic, 60 ms later, for a fifth of a second)
const home = async (o) => { const H = {}, W = world(Object.assign({ before: (win) => { win.addEventListener = (e, f) => (H[e] = H[e] || []).push(f); } }, o || {})); W.finger = (type) => (H["pointer" + type] || []).forEach((f) => f({ type: "pointer" + type, pointerId: 1, isPrimary: true })); await W.run(9000); return W; };
const knock = (W, db) => { W.finger("down"); W.later(() => W.finger("up"), 85); return W.say("", 200, db == null ? -26 : db, { from: W.now + 60, to: W.now + 260 }); };
const call = (W, text, ms, db) => { W.N.hear = () => ({ text, name: true, sure: true }); return W.say(text, ms, db == null ? -30 : db); };
/** a touch: the finger's knock, and the sentence asked for when it lifts, 90 ms later */
const touch = async (W, x) => { knock(W); await W.run(90); const t0 = W.now, r = { how: null, at: t0 }; W.T.sayReady(Object.assign(x(W), { at: t0 })).then((h) => { r.how = h; }, (e) => { r.how = "threw " + e.message; }); return r; };
const of = (W, tag, from) => W.heardAloud.filter((s) => s.tag === tag && s.t0 >= (from || 0) && s.t1 > s.t0), ms = (l) => Math.round(l.reduce((a, s) => a + s.t1 - s.t0, 0)), asked = (W, from) => W.G.turns.slice(from || 0).map((t) => t.all);

it("a line waits since the board was opened: the star's sentence is heard at once, whole, with nothing asked of Google; then what the child says is heard and answered, and Google knows what was said", async () => {
  const W = await home(); W.T.near(); await W.run(3500); ok(W.S.warm && W.S.warm.ok, "a line waits"); const r = await touch(W, star); await W.run(1200); let l = of(W, A);
  ok(l.length && l[0].t0 - r.at < 180, "her voice after " + (l.length ? l[0].t0 - r.at : "never") + " ms"); same([r.how, W.S.state, W.S.openWhy], ["talk", "open", "board"], "a talk opened with it"); await W.run(4500); l = of(W, A); ok(ms(l) > 3950 && ms(l) < 4050, "the whole of it is heard: " + ms(l)); ok(l[l.length - 1].t1 - l[0].t0 < 4080, "in one piece, the knock stopped nothing: " + (l[l.length - 1].t1 - l[0].t0)); same(asked(W), [], "Google was asked nothing");
  W.G.answer = () => ({ words: "حاضر يا قمر", ms: 600, sec: 1 }); const s = W.say("طب عايزة نجمة كمان", 1300, -29); await W.run(6000); const q = asked(W); same(q.length, 1, "her words are asked once: " + q.join(" | ")); ok(/وقلتي سببها خلاص بصوتك/.test(q[0]) && /عايزة نجمة كمان$/.test(q[0]), "with what was said: " + q[0]); ok(W.aloud(s.to).n > 0, "answered"); ok(W.S.tl.some((x) => / star$/.test(x)), "marked");
});
it("nobody says a word after it: the talk closes by itself, not a word more", async () => {
  const W = await home(); W.T.near(); await W.run(3500); await touch(W, star); await W.run(4500); const t0 = W.now; await W.run(30000); same([W.S.state, W.aloud(t0).n, asked(W).length], ["idle", 0, 0], "closed in silence: " + W.S.logs.slice(-4).join(" | "));
});
it("one star after the other: the first stops where it is, the next is heard at once; the last of three quick ones is the one that is said", async () => {
  const W = await home(); W.T.near(); await W.run(3500); await touch(W, star); await W.run(1500); const r = await touch(W, other); await W.run(4500); const a = of(W, A), b = of(W, B); ok(b.length && b[0].t0 - r.at < 180, "the second after " + (b.length ? b[0].t0 - r.at : "never") + " ms"); ok(a[a.length - 1].t1 <= b[0].t0 + 5, "never two at once"); ok(ms(b) > 2950, "whole: " + ms(b)); same(asked(W), [], "nothing asked");
  const V = await home(); V.T.near(); await V.run(3500); const l = [await touch(V, star), (await V.run(60), await touch(V, star)), (await V.run(60), await touch(V, other))]; await V.run(5000); ok(ms(of(V, B)) > 2950, "three quick touches: the last one is said whole: " + ms(of(V, B))); ok(ms(of(V, A)) < 400, "… and next to nothing of the others: " + ms(of(V, A))); same(l[2].how, "talk", "said");
});
it("in the middle of a story of hers: it stops, the star is heard at once, and nothing of the story comes back", async () => {
  const W = await home(); W.G.answer = () => ({ words: "كان يا ما كان قطة صغيرة في بيت كبير", ms: 5000, sec: 12 }); const s = call(W, "فريدة احكيلي حكاية", 1500); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(1800); const id = W.aloud(s.to).ids[0]; const r = await touch(W, star); await W.run(9000); const a = of(W, A, r.at - 100);
  ok(a.length && a[0].t0 - r.at < 180, "the star after " + (a.length ? a[0].t0 - r.at : "never") + " ms"); ok(ms(a) > 3950, "whole: " + ms(a)); const rest = W.heardAloud.filter((x) => x.tag === id && x.t1 > x.t0 && x.t1 > r.at + 200); same(rest.length, 0, "nothing more of the story: " + rest.length); W.G.answer = () => ({ words: "بابا يا قمر", ms: 500, sec: 1 }); const w = W.say("مين حطها", 900, -28); await W.run(6000); ok(W.aloud(w.to).n > 0, "she goes on listening"); ok(/مين حطها$/.test(asked(W).pop()), "his words are asked: " + asked(W).pop());
});
it("somebody is asking her something when a star is touched: he gets his answer first, whole, then the star", async () => {
  const W = await home(); W.G.answer = () => ({ words: "النهاردة الخميس", ms: 700, sec: 2 }); const s0 = call(W, "فريدة إزيك", 1000); await W.until(() => W.aloud(s0.to).n > 0, 9000); await W.run(3500); const s = W.say("طب النهاردة إيه", 1400, -28); await W.run(700); const r = await touch(W, star); await W.run(12000); const his = W.heardAloud.filter((x) => x.tag !== A && x.t1 > x.t0 && x.t0 > s.to), a = of(W, A);
  ok(his.length && ms(his) > 1900, "the answer is whole: " + ms(his)); ok(a.length && a[0].t0 >= his[his.length - 1].t1 - 5, "then the star"); ok(ms(a) > 3950, "whole: " + ms(a)); same(r.how, "talk", "said");
});
it("no line (no internet, a closed mic, the first second after the board opened): the tablet says it by itself, at once; no talk opens; silence, a talk and another star stop it", async () => {
  let W = await home(); W.G.refuse = () => true; W.T.dropWarm && W.T.dropWarm("test"); const k = W.G.sockets.length, r = await touch(W, star); await W.run(1000); ok(!W.S.warm || !W.S.warm.ok, "no line"); let a = of(W, A); ok(a.length === 1 && a[0].t0 - r.at < 120, "her voice after " + (a.length ? a[0].t0 - r.at : "never") + " ms: " + W.S.logs.slice(-4).join(" | ")); same([r.how, W.S.state], ["alone", "idle"], "alone"); await W.run(4000); a = of(W, A); ok(ms(a) > 3950, "whole: " + ms(a)); same(asked(W).length, 0, "nothing asked"); void k;
  await touch(W, star); await W.run(800); await touch(W, other); await W.run(500); a = of(W, A).pop(); let b = of(W, B); ok(b.length === 1 && a.t1 <= b[0].t0 + 70, "another star stops it"); W.win.Shush = { silent: true, since: 1 }; await W.run(250); b = of(W, B); ok(b[0].t1 <= W.now && b[0].t1 - b[0].t0 < 1300, "silent: it stops: " + (b[0].t1 - b[0].t0)); const h = await touch(W, star); await W.run(500); same(h.how, "no", "silent: not a sound"); same(of(W, A, W.now - 600).length, 0, "none");
  W = await home(); W.T.dropWarm && W.T.dropWarm("test"); await touch(W, star); await W.run(1200); W.G.answer = () => ({ words: "أيوه يا باشا", ms: 500, sec: 1 }); const s = call(W, "فريدة الساعة كام", 1500, -14); await W.run(6000); a = of(W, A)[0]; ok(a.t1 < s.to + 1500, "her name over it: it ends: " + (a.t1 - s.to)); ok(W.S.state === "open" && W.aloud(s.to).n > 0, "and she answers him: " + W.S.state);
});
it("a talk that is just opening takes it; asleep or in a meeting nothing is heard", async () => {
  let W = await home(); W.T.dropWarm && W.T.dropWarm("test"); W.T.open(null, "(سلمي عليهم)", "greet"); await W.run(60); same(W.S.state, "opening", "opening"); const r = await touch(W, star); await W.run(9000); same(r.how, "talk", "said in it"); ok(ms(of(W, A)) > 3950, "whole: " + ms(of(W, A)));
  for (const f of [(w) => { w.FaridaAsleep = true; }, (w) => { w.FaridaMeet = { on: true }; }]) { W = await home(); f(W.win); const h = await touch(W, star); await W.run(1500); same([h.how, of(W, A).length], ["no", 0], "not a sound"); }
});
it("the child speaks over it: she stops and listens, as over any sentence of hers", async () => {
  const W = await home(); W.T.near(); await W.run(3500); await touch(W, star); await W.run(1500); W.G.answer = () => ({ words: "حاضر", ms: 500, sec: 1 }); const s = W.say("فريدة استني عايزة الإكس", 1500, -14); await W.run(700); ok(W.S.soft && W.S.live.outGain.gain.value < .5, "page 53: softer at once"); await W.run(6300); const a = of(W, A), end = a[a.length - 1].t1; ok(end < s.from + 1400, "she stopped " + (end - s.from) + " ms after the child began"); ok(asked(W).some((t) => /عايزة الإكس$/.test(t)), "and heard: " + asked(W).join(" | ")); ok(W.aloud(s.to).n > 0, "answered");
});

// ---- what the review of build 100 found
it("she is busy with what he asked for (a tool of the house) when a star is touched: nine seconds later the star's sentence still throws nothing of his away: it is left to Google", async () => {
  const W = await home(); W.G.answer = () => ({ words: "النهاردة الخميس", ms: 700, sec: 2 }); const s0 = call(W, "فريدة إزيك", 1000); await W.until(() => W.aloud(s0.to).n > 0, 9000); await W.run(2500);
  W.S.toolBusy = 1; const cur = W.S.cur, r = await touch(W, star); await W.run(9800); same([r.how, of(W, A).length, W.S.cur === cur, W.S.state], ["", 0, true, "open"], "not said by itself, and his ask stays his: " + W.S.tl.slice(-5).join(" "));
  W.S.toolBusy = 0; const h = await touch(W, star); await W.run(600); same(h.how, "talk", "the tool is done: said at once");
});
it("the same star touched twice: the second one is said whole, and her turn isn't ended in the middle of it", async () => {
  const W = await home(); W.T.near(); await W.run(3500); await touch(W, star); await W.run(1500); const r = await touch(W, star), done = () => W.S.tl.filter((x) => / done$/.test(x)).length, n0 = done(); await W.run(2900);
  same(done(), n0, "the first one's clock doesn't end the second one's turn: " + W.S.tl.slice(-6).join(" ")); await W.run(2500); const a = of(W, A, r.at - 50); ok(ms(a) > 3950, "whole: " + ms(a)); same(done(), n0 + 1, "and then it ends, once: " + W.S.tl.slice(-6).join(" "));
});
it("alone she never says it over a song of hers", async () => {
  const W = await home(), song = (on) => { W.win.FaridaSongs = { on, stop() {}, asked: () => null, list: () => [] }; }; W.G.refuse = () => true; W.T.dropWarm && W.T.dropWarm("test"); song(true); let r = await touch(W, star); await W.run(800); same([r.how, of(W, A).length], ["no", 0], "a song is on: not a sound");
  song(false); r = await touch(W, star); await W.run(600); same(r.how, "alone", "the song is over: said"); song(true); await W.run(300); const a = of(W, A).pop(); ok(a && a.t1 <= W.now && a.t1 - a.t0 < 1200, "a song begins: it stops: " + (a ? a.t1 - a.t0 : "?"));
});

// ---- a finger on the glass is a knock at the mic itself, and nobody's voice
const story = async (o) => { const W = await home(o); W.G.answer = (t) => (/حكاية/.test(t) ? { words: "حكاية طويلة أوي", ms: 900, sec: 24 } : { words: "حاضر", ms: 700, sec: 1 }); const s = call(W, "فريدة احكيلي حكاية", 1500); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(1500); W.t1 = W.now; return W; };
const holes = (W, from, to) => { const l = W.heardAloud.filter((s) => s.t1 > s.t0 && s.t1 > from && s.t0 < to).sort((a, b) => a.t0 - b.t0); let e = from, h = 0; for (const s of l) { if (s.t0 > e) h = Math.max(h, s.t0 - e); e = Math.max(e, s.t1); } return Math.round(h); };
it("taps on her glass don't stop her story, however loud they are, and her voice isn't made softer for them; the review of the talk is told how loud they were", async () => {
  for (const db of [-34, -28, -22]) { const W = await story(); for (let i = 0; i < 6; i++) { knock(W, db); await W.run(700 + 130 * i); } const h = holes(W, W.t1, W.now); ok(h < 60, db + ": nothing stops her: " + h + " ms · " + W.S.tl.slice(-12).join(" ")); same([W.S.falseCut || 0, asked(W).length], [0, 1], db + ": nothing held against anybody, nothing asked"); const m = W.S.tl.map((x) => / tap(-\d+)\.(\d+)$/.exec(x)).filter(Boolean); ok(m.length >= 4 && m.every((x) => Math.abs(+x[1] - db) <= 5 && +x[2] >= 40 && +x[2] <= 300), db + ": marked: " + W.S.tl.filter((x) => / tap/.test(x)).join(" ")); }
});
it("who talks over her with a finger on the glass is heard as ever: every word, and she stops: a tap at his first word, a drawing all along, «بس» with no finger near", async () => {
  let W = await story(); knock(W, -24); let s = W.say("استني قوليلي الساعة كام دلوقتي", 1900, -28); await W.run(8000); ok(asked(W).some((t) => /استني قوليلي الساعة كام دلوقتي$/.test(t)), "a tap with it: " + asked(W).slice(1).join(" | ")); ok(W.aloud(s.to).n > 0, "answered");
  W = await story(); W.finger("down"); for (let m = 16; m < 3000; m += 16) W.later(() => W.finger("move"), m); s = W.say("فريدة بصي أنا برسم إيه", 1900, -28); const t0 = W.now; let stop = 0, low = 0; while (W.now < t0 + 8000) { await W.run(40); if (!low && W.S.soft) low = W.now - s.from; if (!stop && !W.aloudNow()) stop = W.now - s.from; } ok(low && low < 1300 && stop && stop < 1800, "he draws and talks: she is softer after " + low + " and stops after " + stop + " (page 53: when the first word is written; it was 1300 at the first sound)"); ok(asked(W).some((t) => /بصي أنا برسم إيه$/.test(t)), "all his words: " + asked(W).slice(1).join(" | "));
  W = await story(); s = W.say("بس", 280, -27); await W.run(300); await W.run(150); ok(W.S.soft && W.S.live.outGain.gain.value < .5, "«بس»: she is softer at once"); await W.run(1000); ok(!W.aloudNow(), "and silent a second later, when it is written"); await W.run(4000); ok(asked(W).some((t) => /بس$/.test(t)), "and hears it: " + asked(W).slice(1).join(" | "));
});
it("a tap while she thinks of her answer: she says it .6 s after the finger at the latest; a word said right with a tap in the quiet isn't lost", async () => {
  let W = await home(); W.G.answer = () => ({ words: "النهاردة الخميس", ms: 1500, sec: 2 }); let s = call(W, "فريدة إزيك", 1000); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(4500); s = W.say("طب النهاردة إيه", 1400, -28); await W.until(() => asked(W).length > 1, 5000); const q = W.G.turns[1].at; await W.until(() => W.now > q + 1250, 5000); knock(W, -25); const t0 = W.now; await W.run(5000); const a = W.heardAloud.filter((x) => x.t0 > q && x.t1 > x.t0)[0]; ok(a && a.t0 < Math.max(t0 + 700, q + 1700), "her answer " + (a ? a.t0 - t0 : "never") + " ms after the finger"); same(asked(W).length, 2, "asked once");
  W = await home(); W.G.answer = () => ({ words: "أيوه", ms: 600, sec: 1 }); s = call(W, "فريدة إزيك", 1000); await W.until(() => W.aloud(s.to).n > 0, 9000); await W.run(4500); knock(W, -25); W.say("أحمر", 420, -28, { from: W.now + 60, to: W.now + 480 }); await W.run(7000); ok(asked(W).some((t) => /أحمر$/.test(t)), "a word under the knock: " + asked(W).slice(1).join(" | "));
});

(async () => {
  for (const [t, f] of ALL) { name = t.slice(0, 60); const k = fails.length; try { await f(); } catch (e) { fails.push(name + ": " + (e && e.stack || e)); } if (only) console.log((fails.length === k ? "ok   " : "FAIL ") + t); }
  console.log(fails.length ? fails.length + " of " + n + " failed:\n" + fails.map((x) => " - " + x).join("\n") : "no errors (" + n + " checks, " + ALL.length + " rooms)"); process.exit(fails.length ? 1 : 0);
})();
