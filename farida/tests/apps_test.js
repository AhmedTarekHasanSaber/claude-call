// node farida/tests/apps_test.js: which words open an app of the tablet (apps.js, build 84). He said, Dec 23: «نزل plex علي التابلت عشان لو
// العيال عايزه تتفرج علي فيلم عليه و شوف البرامج المهمه نزلها برضو». The pages (tiles, resting, coming back) are in apps_ui.js.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), A = path.join(__dirname, "..", "app", "src", "main", "assets");
const bad = []; let n = 0; const ok = (x, t) => { n++; if (!x) bad.push(t); };
const LIST = { v: "7.0", why: "", apps: [["plex", "بليكس", "on"], ["youtube", "يوتيوب", "on"], ["shahid", "شاهد", "get", 40], ["prime", "برايم فيديو", "no"], ["games", "ألعاب وتعليم", "on"], ["vlc", "VLC", "gone"]].map(([id, name, state, pct]) => ({ id, name, state, pct })) };
function tablet(o) {
  const H = { t: 1e6, timers: [], opened: [], shown: [], toast: [], back: 0, look: [], answer: "ok", tools: {}, subs: { on: [], app: [] } };
  const el = () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, addEventListener() {}, appendChild() {}, querySelector: () => null, dataset: {}, set innerHTML(v) {}, set textContent(v) {} });
  const grid = el(); Object.assign(grid, { querySelector: () => null });
  const w = { console: { log() {}, warn() {} }, setTimeout: (f, ms) => { H.timers.push([H.t + ms, f]); return H.timers.length; }, clearTimeout: (i) => { if (H.timers[i - 1]) H.timers[i - 1][1] = null; }, PH: {},
    document: { getElementById: () => null, createElement: () => Object.assign(el(), { querySelector: () => grid }), head: { appendChild() {} } }, toast: (t) => H.toast.push(t),
    FaridaNative: { apps: () => JSON.stringify(H.list || LIST), appOpen: (id, find) => { H.opened.push([id, find]); return H.answer; }, comeBack: () => { H.back++; }, appsLook: (v) => H.look.push(v), away: () => "" },
    FaridaPlug: { screen: () => {}, tool: (d, f) => { H.tools[d.name] = [d, f]; }, err: (e, x) => bad.push("error in " + x + ": " + (e.stack || e)) },
    FaridaUI: { show: (m) => H.shown.push(m), go: (m) => H.shown.push("go " + m), mode: "weather" }, Shush: { silent: false }, Talk: { S: { live: null }, WR: { busy: false } },
    FaridaScreen: { on: (f) => H.subs.on.push(f), app: (f) => H.subs.app.push(f), away: (o || {}).away || "", off: false }, Face: { restSound: () => { H.sound = 1; } } };
  w.window = w; vm.createContext(w); vm.runInContext("Date.now = () => __t()", Object.assign(w, { __t: () => H.t })); vm.runInContext(fs.readFileSync(path.join(A, "apps.js"), "utf8"), w, { filename: "apps.js" });
  H.w = w; H.A = w.FaridaApps;
  H.run = (ms) => { const end = H.t + ms; for (;;) { const i = H.timers.findIndex((x) => x[1] && x[0] <= end); if (i < 0) break; const f = H.timers[i][1]; H.t = Math.max(H.t, H.timers[i][0]); H.timers[i][1] = null; f(); } H.t = end; };
  return H;
}
{ const { A: X } = tablet(), a = (t, tv) => { const r = X.asked(t, tv); return r ? r.id + (r.find ? ":" + r.find : "") : ""; };
  // [his words, what opens on the tablet ("" = not the tablet's: the house, the TV, her own games, or only talk), the TV was spoken of]
  for (const [t, want, tv] of [
    ["افتحي بليكس", "plex"], ["يا فريدة افتحيلي بليكس على التابلت", "plex"], ["عايز أتفرج على فيلم على التابلت", "plex"], ["شغليلنا فيلم كارتون هنا", "plex"], ["ممكن تفتحي Plex؟", "plex"], ["عايزين نتفرج على فيلم عندك", "plex"],
    ["افتحي بليكس على التلفزيون", ""], ["شغلي فيلم على التلفزيون", ""], ["عايز أتفرج على فيلم", ""], ["شغلي بليكس", "", true], ["شغلي بليكس هنا", "plex", true], ["شغلي زوتوبيا", ""],
    ["شغلي يوتيوب", "youtube"], ["افتحي اليوتيوب يا فريدة", "youtube"], ["شغليلي أغنية البطة على يوتيوب", "youtube:أغنية البطة"], ["افتحي يوتيوب وهاتي توم وجيري", "youtube:توم وجيري"], ["عايز أتفرج على سبايدر مان على اليوتيوب", "youtube:سبايدر مان"],
    ["افتحي يوتيوب على التابلت", "youtube"], ["افتحيلي يوتيوب هنا على ماشا والدب", "youtube:ماشا والدب"], ["شغلي يوتيوب على التليفزيون", ""], ["عايزة أسمع قرآن من يوتيوب", "youtube:قرآن"], ["شغلي youtube", "youtube"],
    ["افتحي شاهد", "shahid"], ["شغلي شاهد على التلفزيون", ""], ["حد شاهد الماتش امبارح", ""], ["افتحي برايم", "prime"], ["افتحي برايم فيديو على التابلت", "prime"],
    ["افتحي برنامج الألعاب", "games"], ["افتحي الألعاب التعليمية", "games"], ["عايز ألعاب", ""], ["عايز ألعب", ""], ["افتحي الألعاب اللي على التابلت", "games"], ["افتحي ألعاب على التابلت", "games"], ["شغليلي جيكومبري", "games"], ["عايزة ألعب على التابلت", ""], ["افتحيلي لعبة على التابلت", ""], ["شغلي لعبة", ""],
    ["وريني البرامج", "apps"], ["افتحي التطبيقات", "apps"], ["فين البرامج اللي على التابلت؟", "apps"], ["إيه أحسن برامج الأطفال", ""],
    ["افتحي VLC", ""], ["اقفلي يوتيوب", ""], ["ليه بليكس مش بيفتح؟", ""], ["نزلي يوتيوب", ""], ["متفتحيش بليكس", ""], ["يعني ايه بليكس؟", ""], ["بليكس حلو أوي", ""], ["افتحي الشباك", ""], ["افتحي نتفليكس", ""],
    // the TV, whatever way it is written or said; «مش على التلفزيون» isn't it (Fable's look, Dec 23)
    ["شغلي يوتيوب على التلفيزيون", ""], ["افتحي بليكس على التليفيزيون", ""], ["شغلي يوتيوب على التلفاز", ""], ["افتحي يوتيوب عالتلفزيون", ""], ["شغلي يوتيوب عالتي في", ""], ["شغلي يوتيوب على ال tv", ""], ["افتحي يوتيوب على الشاشة", ""], ["افتحي بليكس على الشاشة الكبيرة", ""],
    ["افتحي بليكس على التابلت مش على التلفزيون", "plex"], ["افتحي يوتيوب مش عالتلفزيون", "youtube"], ["وريني شاشة البرامج", "apps"], ["افتحي بليكس على شاشة التابلت", "plex"],
    // «عايز / هاتي» only right before its name, or to watch / open it
    ["عايز أعرف إيه الجديد على شاهد", ""], ["هاتي الريموت بتاع بليكس", ""], ["عايز يوتيوب", "youtube"], ["هاتي بليكس", "plex"], ["عايزة برنامج شاهد", "shahid"], ["نفسي أفتح بليكس", "plex"], ["عايز أتفرج على بليكس", "plex"], ["هاتي توم وجيري على يوتيوب", "youtube:توم وجيري"],
    ["عايز حد شاهد الفيلم ده", ""], ["عاوز يوتيوب على التابلت", "youtube"], ["عايزين يوتيوب هنا", "youtube"], ["عايز أكلم بتاع بليكس", ""],
    // something by its name on Plex / Shahid / Prime is the house's TV, as it always was
    ["شغلي كرتون على بليكس", ""], ["شغلي زوتوبيا على بليكس", ""], ["شغلي مسلسل الكبير على شاهد", ""], ["افتحي بليكس للعيال يا فريدة لو سمحتي", "plex"], ["شغلي زوتوبيا على بليكس هنا", "plex"], ["افتحي بليكس بقى عشان الولاد", "plex"], ["عايز أتفرج على فيلم على بليكس", ""],
    ["عايز أتفرج على برامج الأطفال", ""], ["شغلي برامج الأطفال", ""], ["مين شاهد الماتش", ""], ["متشغليش يوتيوب", ""],
    ["عايز حد يفتحلي الباب", ""], ["هاتي المية يا ماما وتعالي نتفرج على حاجة في الأوضة التانية عشان التابلت بتاع أخوك وهو مش عايز يديهولنا خالص النهارده", ""],
  ]) ok(a(t, tv) === want, "«" + t + "»" + (tv ? " (after the TV)" : "") + ": " + JSON.stringify(a(t, tv)) + " instead of " + JSON.stringify(want));
  ok(X.here("شغلي يوتيوب") === null && (X.here("شغلي يوتيوب على التابلت") || {}).id === "youtube", "what Google sends to the house is the tablet's only when it says so");
  ok(/بيفتح هنا على التابلت/.test(X.line({ id: "plex" })) && /لسه ماجهزش.*بينزل ٤٠٪/.test(X.line({ id: "shahid" })) && /شاشة البرامج/.test(X.line({ id: "apps" })), "her lines: " + X.line({ id: "shahid" }));
  ok(["plex", "shahid", "apps"].every((id) => /^\(.*\)\n\n$/.test(X.line({ id })) && !/رسالة/.test(X.line({ id }))), "one line in brackets, right before his words"); }
{ const { A: X } = tablet(); X.took({ v: "", apps: [] }); ok(X.asked("افتحي بليكس") === null && X.hb() === null, "no list yet: the words go on as before (the house, the TV)"); }
// ---- opened after her word
{ const H = tablet(), L = { speaking: false, remainingMs: 0 }; H.w.Talk.S.live = L; H.A.go({ id: "youtube", find: "توم وجيري" }, "voice"); H.run(900); L.speaking = true; H.run(2000); ok(!H.opened.length, "not while she speaks"); L.speaking = false; L.remainingMs = 300; H.run(300); L.remainingMs = 0; H.run(200);
  ok(!H.opened.length, "not at her very last sound"); H.run(500); ok(JSON.stringify(H.opened) === '[["youtube","توم وجيري"]]', "then it opens on what he asked for: " + JSON.stringify(H.opened)); ok(H.A.hb() === "1.1.3.5", "counted: " + H.A.hb()); }
{ const H = tablet(); H.A.go({ id: "plex" }, "voice"); H.run(3300); ok(!H.opened.length, "she says nothing: a little patience"); H.run(600); ok(H.opened.length === 1, "then it opens anyway"); }
{ const H = tablet(); H.w.Talk.S.live = { speaking: true, remainingMs: 5000 }; H.A.go({ id: "plex" }, "voice"); H.run(9200); ok(H.opened.length === 1, "9 s at the very most"); }
{ const H = tablet(); H.w.Talk.WR.busy = true; H.A.go({ id: "plex" }, "voice"); H.run(2000); H.w.Talk.WR.busy = false; H.run(1200); ok(!H.opened.length, "written: time to read it"); H.run(700); ok(H.opened.length === 1, "written: then it opens"); }
{ const H = tablet(); H.A.go({ id: "shahid" }, "voice"); H.run(9000); ok(!H.opened.length && H.shown.join() === "apps", "not there yet: the screen that shows how far it is: " + H.shown); }
{ const H = tablet(); H.A.go({ id: "plex" }, "voice"); H.run(500); H.A.go({ id: "youtube", find: "" }, "voice"); H.run(5000); ok(H.opened.length === 1 && H.opened[0][0] === "youtube", "he changed his mind: only the last one"); }
// ---- he has the last word
{ const H = tablet(), T = H.w.Talk; T.S.cur = { n: 1 }; H.A.go({ id: "youtube" }, "voice"); H.run(600); T.S.live = { speaking: true }; H.run(1500); T.S.live = { speaking: false, remainingMs: 0 }; T.S.turn = {}; H.run(2500); ok(!H.opened.length, "he speaks: it waits");
  T.S.turn = null; T.S.waitAt = 1; H.run(1500); ok(!H.opened.length, "his words are on their way: it waits"); H.A.heard("لا خلاص مش عايز"); T.S.waitAt = 0; H.run(20000); ok(!H.opened.length, "«لا خلاص»: never opened"); }
{ const H = tablet(), T = H.w.Talk; T.S.cur = { n: 1 }; H.A.go({ id: "youtube" }, "voice"); H.run(500); T.S.turn = {}; H.run(1000); T.S.turn = null; T.S.cur = { n: 2 }; H.A.heard("شكرا يا فريدة"); T.S.live = { speaking: true }; H.run(9000); ok(!H.opened.length, "«شكرًا»: her answer to it first"); T.S.live.speaking = false; H.run(600); ok(H.opened.length === 1, "then it opens"); }
{ const H = tablet(), T = H.w.Talk; T.S.cur = { n: 1 }; H.A.go({ id: "youtube" }, "voice"); T.S.turn = {}; H.run(15200); ok(H.opened.length === 1, "a noise that never ends: 15 s at the very most"); }
{ const H = tablet(); H.A.go({ id: "youtube", find: "توم وجيري" }, "voice"); H.run(300); H.A.heard("لا على التلفزيون"); H.run(6000); ok(!H.opened.length, "«على التلفزيون»: not here");
  ok(H.A.other("لا على التلفزيون") === "افتح يوتيوب على التلفزيون وشغل توم وجيري" && H.A.other("على التلفزيون") === "", "the house is told the same, once");
  H.A.go({ id: "plex" }, "voice"); ok(H.A.other("شغلي التلفزيون") === "" && H.A.other("على التلفزيون صوته عالي") === "" && H.A.other("لا هنا") === "", "another request of the TV is that request"); ok(H.A.other("قصدي على التلفزيون يا فريدة") === "افتح بليكس على التلفزيون", "or the app alone");
  H.A.go({ id: "plex" }, "voice"); H.run(16000); ok(H.A.other("على التلفزيون") === "", "a quarter of a minute later it is about something else"); H.A.go({ id: "apps" }, "voice"); ok(H.A.other("على التلفزيون") === "", "the screen of apps has nothing to send"); }
{ const H = tablet(), [, f] = H.tools.open_app; H.w.Talk.S.cur = { asked: "شغلي يوتيوب على التليفزيون" }; ok(/send_command/.test(f({ app: "youtube" }).result), "her tool: not when he said the TV"); H.run(9000); ok(!H.opened.length);
  H.w.Talk.S.cur = { asked: "شغلي يوتيوب" }; f({ app: "youtube" }); H.run(5000); ok(H.opened.length === 1, "and as before otherwise"); ok(H.A.tv("افتحي على التلفيزيون") && !H.A.tv("مش على التلفزيون") && !H.A.tv("التابلت"), "the TV in words"); }
{ const H = tablet(); H.answer = "bad"; ok(H.A.open("plex", "tap") === "bad" && /مافتحش/.test(H.toast[0]) && H.A.hb() === "0.0.3.5", "one that doesn't open is said"); H.answer = "asleep"; H.toast.length = 0; H.A.open("plex", "tap"); ok(!H.toast.length, "his screen off: nothing"); ok(H.A.open("vlc", "tap") === "bad", "one he removed by hand isn't offered"); }
// ---- her tool, for the other ways of saying it
{ const H = tablet(), [d, f] = H.tools.open_app; ok(d.parameters.properties.app.enum.join() === "plex,youtube,shahid,prime,games,vlc,list", "her tool names them all");
  ok(/قصيرة/.test(f({ app: "plex" }).result), "it answers with what to say"); H.run(4000); ok(H.opened[0][0] === "plex", "opened by her tool"); f({ app: "youtube", find: "سبايدر مان" }); H.run(4000); ok(H.opened[1][1] === "سبايدر مان", "with what to look for");
  ok(/لسه|دوره|الطابور/.test(f({ app: "prime" }).result) && H.shown.includes("apps"), "not there yet: " + f({ app: "prime" }).result); ok(/ظهرت/.test(f({ app: "list" }).result) && /مش على التابلت/.test(f({ app: "netflix" }).result), "the list, and one there isn't"); }
// ---- build 100: a name in the air, and nobody in sight (Dec 24, 22:26: «ما طلبتش منك تفتحي يوتيوب»)
{ const H = tablet(), [, f] = H.tools.open_app, say = (t, app) => { H.w.Talk.S.cur = { asked: t }; const r = f({ app: app || "youtube" }).result; H.run(5000); return r; }; H.w.Faces = { here: 0 };
  ok(/اسأليه/.test(say("يوتيوب")) && !H.opened.length, "only the name, nobody there: she asks"); ok(/هيفتح/.test(say("أيوه")) && H.opened.length === 1, "his yes opens it"); ok(/اسأليه/.test(say("يا فريدة يوتيوب")) && H.opened.length === 1, "and later it is asked again"); H.run(50000); ok(/اسأليه/.test(say("يوتيوب")), "a yes that never came is forgotten");
  for (const t of ["افتحي يوتيوب", "عايز يوتيوب", "يوتيوب هنا", "وريني حاجة للعيال على اليوتيوب"]) { const n = H.opened.length; say(t); ok(H.opened.length === n + 1, "asked for: " + t); }
  const n = H.opened.length; H.w.Faces.here = 1; say("يوتيوب"); ok(H.opened.length === n + 1, "somebody in front: the name is enough"); H.w.Faces.here = 0; H.w.Talk.seenWithin = (ms) => ms >= 20000; say("يوتيوب"); ok(H.opened.length === n + 2, "or seen just now"); }
// ---- under an app she rests, and is back
{ const H = tablet(), app = (id) => { H.w.FaridaScreen.away = id; H.subs.app.forEach((f) => f(id)); }; H.A.go({ id: "plex" }, "voice"); app("plex"); H.run(5000);
  ok(H.sound === 1 && H.shown.join() === "go face" && !H.opened.length, "under it: her sound rests, her face waits, nothing else opens: " + [H.shown, H.opened.length].join(" | "));
  let did = 0; ok(H.A.back(() => { did++; }) === true && H.back === 1, "an order of his phone brings her back first"); H.run(1000); ok(!did, "not before she is there"); app(""); H.run(500); ok(!did); H.run(400);
  ok(did === 1, "back: then the order: " + did);
  H.A.back(() => { did++; }); H.run(16000); app(""); H.run(2000); ok(did === 1, "an order nobody came back for is forgotten"); }
{ const H = tablet({ away: "plex" }); ok(H.sound === 1, "her page loaded again under a film: resting from the start"); }
{ const H = tablet(); H.A.conf("8.0"); H.A.conf(""); ok(H.look.join() === "8.0", "the list's version goes to the tablet"); H.A.took('{"v":"8.0","apps":[{"id":"plex","name":"بليكس","state":"inst"}],"why":""}'); ok(H.A.how(H.A.S.apps[0]) === "بيتسطّب…" && H.A.took("{") === undefined && H.A.S.apps.length === 1, "what the tablet says of them");
  H.A.took({ v: "8", apps: [{ id: "plex", state: "wait" }], why: "not on the house's Wi-Fi" }); ok(H.A.how(H.A.S.apps[0]) === "مستني واي فاي البيت", "why it waits"); H.A.took({ v: "8", apps: [{ id: "plex", state: "wait" }], why: "she is talking" }); ok(H.A.how(H.A.S.apps[0]) === "هيكمل بعد الكلام"); }
// Dec 30, 21:37: a tap, then «بليكس» alone: the app's name is all of his ask (alone = his first words after her name or a tap); not alone it stays nothing, and the TV's stays the TV's
{ const { A: X } = tablet(), id = (t, tv, al) => { const r = X.asked(t, tv, al); return r ? r.id : ""; }; ok(id("بليكس", "", true) === "plex", "«بليكس» alone opens Plex"); ok(id("فريدة يوتيوب", "", true) === "youtube", "«فريدة يوتيوب» alone"); ok(id("بليكس", "", false) === "", "said in the middle of a talk: nothing");
  ok(id("بليكس حلو", "", true) === "", "more words: the old rules"); ok(id("برنامج ال يوتيوب", "", true) === "youtube", "«برنامج ال يوتيوب»: both fillers go"); ok(id("بليكس", "tv", true) === "", "the TV they spoke of: the house's"); }
console.log(bad.length ? "FAILED\n" + bad.join("\n") : "no errors (" + n + " checks)"); process.exit(bad.length ? 1 : 0);
