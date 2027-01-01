// Build 105 (Dec 25; he said «طلع زرار الكاميرا بره مع بقيه الزراير … كأن وشي هو المفتاح … بمجرد ما فريده تشوفني ولمده 10 ثواني اقدر ادوس … مجرد ما وشي يبعد الزرار ده تاني يرجع دمد. وطالما شغلت
// الكاميرات … تفضل شغاله لغايه لما اطلع», and of asking by voice «لازم وشي برضه»): the cameras' key (camkey.js) in a made-up world: her eyes' tracks, a clock that is moved by hand, a fake screen.
// The key = his face, named, its newest compare not under .42, pictured in the last 60 s (Dec 31: it was 10); a touch without it asks for one fresh look; by voice the same; and the sources' own lines that keep it
// (app.js's gate, the native stay). Made-up people only. Run: node farida/tests/camkey_test.js («no errors (N checks)»)
const fs = require("fs"), path = require("path"), vm = require("vm");
const A = path.join(__dirname, "..", "app", "src", "main", "assets"), J = path.join(__dirname, "..", "app", "src", "main", "java", "com", "claudecall", "farida");
const read = (d, f) => fs.readFileSync(path.join(d, f), "utf8"), SRC = read(A, "camkey.js");
let fails = 0, n = 0; const ok = (c, w) => { n++; if (!c) { fails++; console.log(" - " + w); } }, same = (a, b, w) => ok(JSON.stringify(a) === JSON.stringify(b), w + ": " + JSON.stringify(a) + " instead of " + JSON.stringify(b));

function world(o) {
  // drift: the tablet's clock minus the clock nobody can set (her page began five seconds ago)
  o = o || {}; let now = 1.7e12, drift = 1.7e12 - 5000, seq = 0; const T = [], cls = new Set(), W = {};
  const chip = { innerHTML: "", classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle: (c, on) => { if (on) cls.add(c); else cls.delete(c); } }, addEventListener: (e, f) => { if (e === "click") W.tap = f; } };
  const x = { shows: [], cards: [], guards: [], closes: 0, note: null, agains: 0, onAgain: null, tracks: [], people: o.people || [{ id: "o", role: "owner" }, { id: "k", role: "family" }, { id: "w", role: "family" }], cls, chip,
    get now() { return now; }, set now(v) { drift += v - now; for (const t of T) t.at += v - now; now = v; }, get mono() { return now - drift; } };   // (the tablet's clock set by hand: the other clock doesn't move)
  Object.assign(W, { performance: o.nomono ? undefined : { now: () => now - drift }, FaridaNative: { camsUp: () => x.up || "" }, document: { get hidden() { return !!x.hidden; }, getElementById: (id) => (id === "faceCams" && !o.nochip ? chip : null) }, PH: { "video-camera": "<path d=\"M0 0\"/>" },
    Faces: o.noeyes ? null : { state: o.state || "fed", S: { get tracks() { return x.tracks; } }, get people() { return x.people; }, again() { x.agains++; if (x.onAgain) x.onAgain(); } },
    Senses: { lum: o.lum == null ? 120 : o.lum }, FaridaUI: { show: async (name, opts) => { x.shows.push(opts === undefined ? [name] : [name, opts]); return true; } }, Office: { camsNo: (l) => { x.cards.push(l); x.note = { on: true, parentNode: {}, classList: { contains: (c) => c === "on" && x.note.on } }; return x.note; } },
    FaridaPlug: { guard: (f) => { x.guards.push(f); }, closeCard: () => { x.closes++; if (x.note) x.note.on = false; } } });
  const box = { window: W, Date: { now: () => now }, Promise, Math, String, JSON, Number, Array, Object,
    setTimeout: (f, ms) => { T.push({ f, at: now + (ms || 0), id: ++seq }); return seq; }, setInterval: (f, ms) => { T.push({ f, at: now + ms, ev: ms, id: ++seq }); return seq; }, clearTimeout: () => {}, clearInterval: () => {} };
  vm.runInNewContext(SRC, box, { filename: "camkey.js" });
  x.K = W.FaridaCamKey; x.W = W;
  x.run = async (ms) => { const end = now + ms; for (;;) { T.sort((a, b) => a.at - b.at || a.id - b.id); const t = T[0]; if (!t || t.at > end) break; now = Math.max(now, t.at); if (t.ev) t.at += t.ev; else T.shift(); t.f(); for (let i = 0; i < 6; i++) await Promise.resolve(); } now = end; for (let i = 0; i < 6; i++) await Promise.resolve(); };
  /** her eyes compared a face now: named `pid`, this look's own score for that name `sc` */
  x.saw = (pid, sc, extra) => { x.tracks = x.tracks.filter((t) => t.tid !== 1).concat([Object.assign({ tid: 1, pid, sc, cmpAt: now, cmpM: now - drift, embAt: now, last: now }, extra || {})]); };
  x.lit = () => cls.has("key");
  return x;
}

(async () => {
  // ---- the refusal's note goes the moment the key turns (he did what it said); a card of another part is never closed by it
  { const x = world(); await x.run(300); x.W.tap(); await x.run(12300); same([x.cards.length, x.closes, x.lit()], [1, 0, false], "a refused touch: its note is up");
    x.saw("o", .7); await x.run(300); same([x.lit(), x.closes], [true, 1], "her eyes see him while the note is up: the note goes as the icon lights");
    x.tracks = []; await x.run(11000); x.saw("o", .7); await x.run(300); same([x.lit(), x.closes], [true, 1], "(lit again later, no note up: nothing is closed)"); }
  { const x = world(); await x.run(300); x.W.tap(); await x.run(12300); x.note.on = false; x.saw("o", .7); await x.run(300); same([x.lit(), x.closes], [true, 0], "another card took the note's place: the key closes nothing of another's"); }
  // ---- the key itself
  { const x = world(), K = x.K; await x.run(600);
    same([K.ok(), x.lit(), K.S.lit], [false, false, 0], "nobody there: no key, the icon dim");
    ok(/<svg/.test(x.chip.innerHTML) && typeof x.W.tap === "function" && x.guards.length === 1, "the icon has its picture, a touch is heard, her voice's guard is set");
    x.saw("o", .63); await x.run(300); same([K.ok(), x.lit(), K.S.lit], [true, true, 1], "her eyes saw him: the key, the icon lit within a moment");
    await x.run(59500); same([K.ok(), x.lit()], [true, true], "59.8 s after that picture: still");
    await x.run(500); same([K.ok(), x.lit()], [false, false], "60.3 s after it: dim again (sixty seconds, he said Dec 31)");
    x.saw("o", .63); await x.run(4900); x.saw("o", .7); await x.run(59900); same([K.ok(), K.S.lit], [true, 2], "a newer sure look renews it: 59.9 s after the second");
    await x.run(400); same(K.ok(), false, "and no longer than sixty seconds after the last");
    x.saw("o", .6); await x.run(5000); x.saw("o", .3); await x.run(54800); same(K.ok(), true, "an unsure look after a sure one: the first one's sixty seconds still run");
    await x.run(400); same([K.ok(), x.lit()], [false, false], "but it renews nothing: dim at sixty seconds from the sure one");
    for (const [sc, want] of [[.41, false], [.42, true], [.4199, false], [1, true]]) { const y = world(); y.saw("o", sc); await y.run(300); same(y.K.ok(), want, "named him, this look's own score " + sc); }
    for (const [pid, w] of [["k", "his daughter, surely her"], ["w", "another of the family"], [null, "a face without a name"], ["zz", "somebody she has no record of"]]) { const y = world(); y.saw(pid, .93); await y.run(300); same([y.K.ok(), y.lit()], [false, false], w + ": never the key"); }
    { const y = world(); y.tracks = [{ tid: 5, pid: "k", sc: .9, cmpAt: y.now, cmpM: y.mono }, { tid: 6, pid: "o", sc: .58, cmpAt: y.now, cmpM: y.mono }]; await y.run(300); same(y.K.ok(), true, "he stands behind his daughter: the key"); }
    { const y = world(); y.tracks = [{ tid: 5, pid: "o", sc: .58, embAt: y.now, cmpM: y.mono }]; await y.run(300); same(y.K.ok(), true, "(a track without the picture's own time: the compare's)"); }
    { const y = world(); y.saw("o", "0.9"); await y.run(300); same(y.K.ok(), false, "(a score that is no number turns nothing)"); }
    { const y = world(); y.saw("o", .8); await y.run(300); y.people = [{ id: "k", role: "family" }]; same(y.K.ok(), false, "he was taken off her memory: the key drops at once"); y.people = [{ id: "o2", role: "owner" }]; await y.run(300); same(y.K.ok(), false, "and another owner's record doesn't inherit it"); }
    { const y = world(); y.saw("o", .8); await y.run(300); y.now -= 3600000; same(y.K.ok(), false, "the tablet's clock set an hour back: never held open by it"); }
    { const y = world(); y.saw("o", .8); await y.run(300); await y.run(1800000); same(y.K.ok(), false, "(half an hour later: dim)"); y.now -= 1800000 - 3000; await y.run(300);
      same([y.K.ok(), y.lit()], [false, false], "the tablet's clock put back to the minute he stood there: nothing opens (the clock nobody can set says half an hour)"); }
    { const y = world(); y.saw("o", .8); await y.run(300); y.now -= 3600000; await y.run(300); same(y.K.ok(), false, "(the clock set an hour back: dim)"); y.saw("o", .8); await y.run(300);
      same([y.K.ok(), y.lit()], [true, true], "and after it a new look of him counts at once (not an hour later)"); await y.run(3600000); same(y.K.ok(), false, "and nothing lights by itself when the clock comes round to the old minute"); }
    { const y = world(); y.saw("o", .8); await y.run(300); y.now += 7200000; await y.run(300); same([y.K.ok(), y.lit()], [false, false], "the tablet slept two hours right after he stood there: nothing from before it holds"); }
    { const y = world(); y.tracks = [{ tid: 1, pid: "o", sc: .8, cmpAt: y.now + 3600000, cmpM: y.mono }, { tid: 2, pid: "o", sc: .7, cmpAt: y.now, cmpM: y.mono }]; await y.run(300); same(y.K.ok(), true, "(a face left over, dated an hour ahead, doesn't hide a fresh look of him)"); }
    { const y = world(); y.tracks = [{ tid: 5, pid: "o", sc: .9, cmpAt: y.now }]; await y.run(300); same(y.K.ok(), false, "(a look without the second clock's time turns nothing)"); }
    { const y = world({ nomono: true }); y.saw("o", .9); await y.run(300); same(y.K.ok(), false, "(no second clock on the page: no key at all)"); }
    { const y = world(); y.tracks = [{ tid: 1, pid: "o", sc: .8, cmpAt: y.now + 60000, cmpM: y.mono }]; await y.run(300); same(y.K.ok(), false, "(a picture dated in the future turns nothing)"); }
    { const y = world({ people: [{ id: "o", role: "owner", unk: true }] }); y.saw("o", .9); await y.run(300); same(y.K.ok(), false, "(a record she hasn't a name for is no owner)"); }
    for (const st of ["loading", "no (cam)", "off"]) { const y = world({ state: st }); y.saw("o", .9); await y.run(300); same(y.K.ok(), false, "her eyes don't work (" + st + "): no key"); }
    { const y = world({ noeyes: true }); await y.run(300); same(y.K.ok(), false, "no eyes at all: no key"); }
    { const y = world({ nochip: true }); y.saw("o", .9); await y.run(300); same(y.K.ok(), true, "(without the icon on the page the key still reads: her voice's guard)"); }
  }
  // ---- her eyes compare sooner only when the key is about to run out, or a fresh look was asked for
  { const x = world(), K = x.K; await x.run(300); same(K.keen(), false, "at rest: her eyes at their usual pace");
    x.saw("o", .6); await x.run(300); same(K.keen(), false, "just seen: the usual pace"); await x.run(5000); same(K.keen(), false, "5.3 s after: the usual compare is due anyway");
    await x.run(400); same(K.keen(), true, "5.7 s without a sure look: sooner"); await x.run(54000); same(K.keen(), true, "59.7 s: still"); await x.run(600); same([K.ok(), K.keen()], [false, false], "the key ran out: the usual pace again");
    K.look(); same([K.keen(), x.agains], [true, 1], "a fresh look was asked for: sooner, and her eyes were told"); await x.run(2500); same(K.keen(), false, "two and a half seconds on: no more");
  }
  // ---- a touch
  { const x = world(), K = x.K; x.saw("o", .7); await x.run(300); x.W.tap(); await x.run(50);
    same([x.shows, x.agains, x.cards.length], [[["cameras", { by: "touch" }]], 0, 0], "the icon lit, one touch: the cameras; no look asked, no card");
    x.W.tap(); await x.run(200); x.W.tap(); await x.run(900); same([x.shows.length, K.S.opens], [1, 1], "children touch twice and three times: once");
    await x.run(1000); x.saw("o", .7); x.W.tap(); await x.run(50); same(x.shows.length, 2, "two seconds later it is a new touch");
  }
  { const x = world(), K = x.K; await x.run(300); x.W.tap(); await x.run(100);
    same([x.agains, x.shows.length, x.cards.length, x.cls.has("ask")], [1, 0, 0, true], "the icon dim, a touch: her eyes look now; nothing opens yet, the icon shows she is looking");
    await x.run(11600); same([x.shows.length, x.cards.length, x.cls.has("ask")], [0, 0, true], "11.7 s: she is still looking (build 133: it was 2.4)"); await x.run(500);
    same([x.shows.length, x.cards, K.S.noes, x.cls.has("ask")], [0, ["مش شايفة وش حد قدامي: قرّب وبُصّ لي ودوس تاني"], 1, false], "nobody she takes for him: a written line, and nothing opens");
    x.W.tap(); await x.run(12300); same([x.cards.length, K.S.noes, x.agains, x.shows.length], [2, 2, 2, 0], "touched again: looked again, refused again; never the cameras");
  }
  { const x = world(), K = x.K; await x.run(300); x.W.tap(); await x.run(400); x.W.tap(); await x.run(300); x.W.tap(); await x.run(300);   // three touches while her eyes are still looking for him
    same([x.agains, K.S.asks], [1, 1], "touched again while she is still looking: one look, not three"); x.saw("o", .7); await x.run(600);
    same([x.shows, K.S.opens, x.cards.length], [[["cameras", { by: "touch" }]], 1, 0], "and when it is him the cameras come once, not once for each touch");
  }
  { const x = world(), K = x.K; await x.run(300); x.onAgain = () => { setTimeout(() => {}, 0); x.at = x.now; }; x.W.tap(); await x.run(600); x.saw("o", .55); await x.run(200);
    same([x.shows, x.cards.length, K.S.asks, x.lit()], [[["cameras", { by: "touch" }]], 0, 1, true], "the icon dim, he touches it and her fresh look says him: the cameras from that one touch, no card");
  }
  { const x = world(), K = x.K; await x.run(300); x.W.tap(); await x.run(600); x.saw("k", .9); await x.run(11600);
    same([x.shows.length, x.cards], [0, ["بصّيت ومش متأكدة إنه إنت: قرّب شوية وبُصّ لي من قدام ودوس تاني"]], "his daughter touches it and her look says her: the line says she looked and it wasn't him, nothing opens");
    x.W.tap(); await x.run(7000); x.saw("o", .5); await x.run(300); same([x.shows.length, x.cards.length], [1, 1], "he comes in front seven seconds into her look: the cameras open by themselves, no second touch");
  }
  { const x = world({ state: "loading" }); await x.run(300); x.W.tap(); await x.run(12300); same(x.cards, ["عينيا مش شغالة دلوقتي: افتحها من موبايلك"], "her eyes don't work and don't come back in twelve seconds: the line says so, and how he still opens them"); }
  { const x = world({ state: "loading" }); await x.run(300); x.W.tap(); await x.run(3000); x.W.Faces.state = "on"; x.saw("o", .6); await x.run(300); same([x.shows.length, x.cards.length], [1, 0], "her eyes were still loading: waited for"); }
  { const x = world({ people: [{ id: "k", role: "family" }] }); await x.run(300); x.W.tap(); await x.run(100); same(x.cards, ["لسه معرفش وشّه: سجّله من الموبايل"], "she has no face of his yet: the line says so"); }
  { const x = world({ lum: 4 }); await x.run(300); let re = 0; x.W.Senses.again = () => { re++; }; x.W.tap(); await x.run(12300); same([x.cards, x.agains, re], [["الدنيا ضلمة ومش شايفة: نوّر النور أو افتحها من موبايلك"], 1, 1], "a dark picture: she looks all the same, her camera opened again once; dark to the end: the line says so"); x.W.tap(); await x.run(3000); x.saw("o", .5); await x.run(300); same(x.shows.length, 1, "his face lit by the screen, seen in the dark: they open"); }
  { const x = world({ lum: 0 }); x.W.Senses.rgbAt = x.now - 1800000; await x.run(300); same(x.K.blind(), "", "Dec 26, 21:35: a black picture from before a sleep is no dark room now"); }
  { const x = world({ lum: -1 }); await x.run(300); x.W.tap(); await x.run(12300); same(x.cards, ["مش شايفة وش حد قدامي: قرّب وبُصّ لي ودوس تاني"], "(the light not measured yet is no dark room)"); }
  { const x = world(); x.saw("o", .8); await x.run(300); x.W.FaridaAsleep = true; x.W.tap(); await x.run(400); same([x.shows.length, x.cards.length], [0, 0], "her screen is off, an app is over her or a meeting is on: the icon does nothing at all"); x.W.FaridaAsleep = false; x.W.tap(); await x.run(100); same(x.shows.length, 1, "(and works again after it)"); }
  { const x = world(), K = x.K; await x.run(300); let r = null; K.fresh().then((v) => { r = v; }); await x.run(900); same(r, null, "fresh(): it waits for her look"); x.saw("o", .6); await x.run(200); same([r, x.agains], [true, 1], "and says yes the moment she sees him");
    r = null; K.fresh().then((v) => { r = v; }); await x.run(20); same([r, x.agains], [true, 1], "the key holds: yes at once, no look asked"); await x.run(60100); r = null; K.fresh().then((v) => { r = v; }); await x.run(2300); same(r, null, "(2.3 s: still waiting)"); await x.run(200); same(r, false, "nobody she takes for him in 2.4 s: no"); }
  // ---- by voice
  { const x = world(), K = x.K, g = x.guards[0]; await x.run(300);
    for (const fc of [{ name: "send_command", args: { command: "الكاميرات" } }, { name: "show_screen", args: { name: "clock" } }, { name: "show_screen", args: {} }, { name: "tv", args: { do: "cameras_on" } }, null, { name: "show_screen" }]) same(g(fc), null, "not the cameras on her screen: not this guard's (" + JSON.stringify(fc) + ")");
    for (const fc of [{ name: "show_screen", args: { name: "cameras" } }, { name: "show", args: { what: "camera" } }, { name: "show_screen", args: { name: " Cams " } }]) { const r = g(fc);
      ok(r && /بوش صاحب البيت بس/.test(r.result) && /ماتفتحيهاش/.test(r.result) && /ماتقوليش إنك فتحتيها/.test(r.result) && /يبصّلك ثانية ويطلبها تاني/.test(r.result), "«وريني الكاميرات» without his face: not done, and she is told what to say: " + JSON.stringify(fc)); }
    same([K.S.vno, x.agains, x.shows.length, x.cards.length], [3, 0, 0, 0], "nothing opened, no card over her answer, and no second look (talk.js asked for one before)");
    same([K.wants({ name: "show_screen", args: { name: "cameras" } }), K.wants({ name: "show", args: { what: "cams" } }), K.wants({ name: "show_screen", args: { name: "clock" } }), K.wants({ name: "tv", args: { do: "cameras_on" } }), K.wants(null)], [true, true, false, false, false], "wants(): the cameras on her own screen only");
    x.saw("o", .66); await x.run(300); same([g({ name: "show_screen", args: { name: "cameras" } }), K.S.vok], [null, 1], "with his face in front: let through");
    await x.run(60100); ok(!!g({ name: "show_screen", args: { name: "cameras" } }), "sixty-one seconds after her last sure look of him: refused again");
    Object.assign(K.S, { lit: 5000, opens: 500, noes: 500, vno: 500, vok: 500, asks: 5000 }); same([K.hb().slice(1), K.hb().length <= 24], [".999.99.99.99.99.999", true], "at its longest the house keeps it whole");
    same(K.hb().split(".").length, 7, "her heartbeat's part has its seven numbers: " + K.hb());
  }
  for (const [o, re, w] of [[{ state: "off" }, /عينيكي مش شغالة دلوقتي/, "her eyes don't work"], [{ people: [] }, /لسه ماتعرفيش وشّه/, "no face of his"], [{ lum: 3 }, /مش شايفة في الضلمة/, "a dark room"]]) {
    const x = world(o); await x.run(300); const r = x.guards[0]({ name: "show_screen", args: { name: "cameras" } });
    ok(r && re.test(r.result) && /ماتفتحيهاش وماتقوليش إنك فتحتيها/.test(r.result) && /موبايله/.test(r.result) && x.agains === 0, "by voice, " + w + ": not done, she says why and his way out, no useless look: " + (r && r.result)); }
  // ---- keen after a refusal by voice; under the cameras' own screen; the door shut on the way; another record of his; the clock moved meanwhile
  const CAMS = { name: "show_screen", args: { name: "cameras" } };
  { const x = world(), K = x.K; await x.run(300); x.guards[0](CAMS); same([K.keen(), x.agains], [true, 0], "by voice, refused: her eyes compare sooner for a moment"); }
  for (const u of ["stay", "on", "his"]) { const x = world(), K = x.K; x.up = u; x.hidden = true; await x.run(300); let r = null; K.fresh().then((v) => { r = v; }); await x.run(50); same(r, false, "under the cameras her eyes rest: no waiting (" + u + ")");
    const g = x.guards[0](CAMS); ok(g && /^ok/.test(g.result) && g.scheduling === "SILENT" && K.S.vno === 0, "they are up already: nothing refused, nothing said (" + u + ")"); }
  { const x = world(), K = x.K; x.up = "ev"; x.hidden = true; await x.run(300); const g = x.guards[0](CAMS); ok(g && /طلعت لوحدها/.test(g.result) && /ماتقوليش إنك فتحتيها/.test(g.result) && K.S.vno === 1, "an event's own view: she never says she opened or keeps it"); }
  { const x = world(); x.hidden = true; await x.run(300); x.W.tap(); await x.run(100); ok(/مغطية شاشتي/.test(x.cards[0]) && x.agains === 0, "something lies over her page: the line says so"); const g = x.guards[0](CAMS); ok(/مغطية شاشتك/.test(g.result), "by voice too"); }
  { const x = world(), K = x.K; x.saw("o", .7); await x.run(300); x.W.FaridaUI.show = async () => false; x.W.tap(); await x.run(50); same(K.S.opens, 0, "the door shut on the way: not counted as opened"); x.W.FaridaUI.show = async (n) => { x.shows.push(n); return true; }; x.W.tap(); await x.run(50); same([K.S.opens, x.shows.length], [1, 1], "and the next touch isn't held back by it"); }
  { const x = world({ people: [{ id: "o", role: "owner" }, { id: "p", role: "owner" }] }); x.saw("p", .7); await x.run(300); same(x.lit(), true, "a second record of his turns it too"); x.people = [{ id: "o", role: "owner" }]; await x.run(300); same(x.lit(), false, "that record deleted: the key drops, the other doesn't inherit it"); }
  for (const d of [-3600000, 3600000]) { const x = world(), K = x.K; await x.run(300); x.W.tap(); await x.run(500); x.now = x.now + d; await x.run(3000); same([K.S.busy, x.shows.length], [false, 0], "the clock moved during a look (" + d + "): it ends, nothing opens"); const n0 = x.cards.length;
    same([K.keen(), n0 > 0], [false, true], "no look is asked for ever"); await x.run(4100); x.W.tap(); await x.run(12300); ok(x.cards.length > n0, "the next refusal is written");
    x.saw("o", .7); await x.run(300); x.W.tap(); await x.run(50); same(x.shows.length, 1, "he opens them"); x.now = x.now + d; x.saw("o", .7); await x.run(1700); x.W.tap(); await x.run(50); same(x.shows.length, 2, "the clock moved after an opening: the icon isn't dead (" + d + ")"); }
  { const x = world(); x.saw("o", .7); await x.run(300); x.tracks = []; await x.run(60000); ok(!x.lit() && x.cls.has("out"), "it goes out by the shorter move"); await x.run(700); ok(!x.cls.has("out"), "and only for that move"); }
  // ---- the lines of the page and of the app that keep it
  { const agent = fs.readFileSync(path.join(__dirname, "..", "..", "home-agent", "agent.py"), "utf8"), a = agent.indexOf("_FARIDA_TK = ("), tk = agent.slice(a, agent.indexOf("\n\n", a)), face = read(A, "face.js"), J1 = read(J, "MainActivity.java"), J2 = read(J, "CamsActivity.java");
    ok(read(A, "app.js").includes('more("ck", ') && /^\s*"ck",/m.test(tk), "the key's counts reach the house, and it keeps them");
    ok(read(A, "faces.js").includes("(enrolling ? 1 : asked ? 4 : 2) : 0)"), "faces.js: a look asked for compares up to four faces");
    ok(read(A, "board.js").includes("if (was && was.cams && NAT && NAT.cams && shownNow()) {"), "board.js: only while the board is still up");
    ok(J1.includes("if (off) { CamsActivity cm = CamsActivity.live; if (cm != null) cm.off();") && J1.includes("if (screenOff || Meet.on()) return;"), "MainActivity: the screen off ends them; nothing opens then or in a meeting");
    ok(J2.includes("if (!isFinishing()) finish();") && /volatile boolean his;/.test(J2) && /volatile boolean on;/.test(J2) && J2.includes('.put("free", stay || on ? 1 : 0)'), "CamsActivity: off the screen they end; what had no idle clock says so");
    ok(face.includes('sensesT = setTimeout(() => { window.showSenses = false; Face.status(""); }, 120000)'), "face.js: the check lines (five taps in the corner) go by themselves after two minutes"); }
  { const app = read(A, "app.js"), html = read(A, "index.html"), talk = read(A, "talk.js"), faces = read(A, "faces.js"), css = read(A, "style.css"), main = read(J, "MainActivity.java"), cams = read(J, "CamsActivity.java");
    ok(app.includes('if (name === "cameras" && !his && !(K && K.ok())) { if (K) K.no(o && o.by === "touch" ? "touch" : "show"); return false; }'), "app.js: no cameras on her screen without the key, whoever asks (and none at all without the part)");
    ok(app.includes('if (!his && NAT.camsStay) NAT.camsStay(); else if (keep && NAT.camsOn) NAT.camsOn(); else NAT.cams();'), "app.js: what his face opened stays; his phone's as before");
    ok(app.includes("stills(keep, !his)") && app.includes("keep || stay ? 3600000 : 180000"), "app.js: away from home the stills his face opened stay an hour, not three minutes");
    ok(!/camsBtn|camIc/.test(app.replace(/\/\/[^\n]*/g, "")) && !/camsBtn|camIc/.test(html), "the clock page's button is gone, with its code");
    ok(/id="faceWx"[^>]*><\/button>\s*<button id="faceClock"[^>]*><\/button>\s*<button id="faceBoard"[^>]*><\/button><button id="faceApps"[^>]*><\/button><button id="faceCams" class="chip" data-nodbl="1"/.test(html), "the icons in his order of Jan 1, from the bottom up: the weather, the clock, the board, the apps, the cameras (each place is counted from those before it in the page)");
    ok(html.indexOf('src="camkey.js"') > html.indexOf('src="office.js"') && html.indexOf('src="office.js"') > html.indexOf('src="faces.js"') && html.includes('FaridaDiag.need("FaridaCamKey", "camkey.js")'), "camkey.js is loaded after her eyes and the office part, and its absence is reported");
    ok(talk.includes('UI.show(arg, arg === "face" ? { his: true } : { keep: true, his: true })'), "talk.js: his own phone's button is him");
    ok(app.includes("show: (o) => ((o && o.his) || (window.FaridaCamKey && FaridaCamKey.ok()) ? (stills(), true) : false)"), "app.js: the stills' own way in has the door too");
    ok(talk.includes("if (!ok && window.FaridaCamKey && FaridaCamKey.wants && FaridaCamKey.wants(fc)) return FaridaCamKey.guard(fc) || { result:"), "talk.js: a door that shut after her eyes' answer is never «the screen doesn't exist»");
    { const a = talk.indexOf("if (K && K.wants && K.wants(fc)) await K.fresh();"), b = talk.indexOf("const blocked = plug ? plug.check(fc) : null;"); ok(a > 0 && b > a && b - a < 600, "talk.js: her eyes take their fresh look before the guards answer"); }
    ok(faces.includes("(window.FaridaCamKey && FaridaCamKey.keen && FaridaCamKey.keen()) ? 1500 : 5000") && faces.includes("S.againLog.push(now); for (const t of S.tracks) t.embAt = 0; S.lastEmbed = 0; S.lastCheck = 0; S.againAt = now;"), "faces.js: the key's pace and the fresh look");
    ok(faces.includes("t.cmpAt = S.shotAt || now; t.cmpM = monoNow() - Math.min(60000, Math.max(0, now - t.cmpAt));") && faces.includes("const monoNow = () => { try { return performance.now(); } catch (e) { return NaN; } };"), "faces.js: each compare keeps when its picture was taken on the clock nobody can set, too");
    ok(faces.includes("const asked = now - (S.againAt || 0) < (S.againMs || 2500);") && faces.includes("if (!motion && !someone && !asked) return;") && faces.includes("const gap = asked ? 333 : held()") && faces.includes("const need = enrolling || asked || C.due(S.tracks, now, keen());"), "faces.js: a look asked for comes whatever her eyes' pace (she speaks, nobody moved, a talk is open)");
    const board = read(A, "board.js");
    ok(board.includes("if (NAT && NAT.camsUp) return String(NAT.camsUp() || \"\");") && board.includes("if (camsUp()) return true;") && board.includes("{ const up = !o.over && o.name === \"face\" && NAT && NAT.cams ? camsUp() : \"\"; if (up && up !== \"ev\") o.cams = up; }"), "board.js: only cameras that are really up come back after a star");
    ok(board.includes("if (was.cams === \"stay\" && NAT.camsStay) NAT.camsStay(); else if (was.cams === \"on\" && NAT.camsOn) NAT.camsOn(); else NAT.cams();"), "board.js: and as what they were");
    ok(board.includes("if (U && U.show) Promise.resolve(U.show(\"face\")).then(again, again); else again();"), "board.js: after her face is back (its fetch closes the cameras on its way)");
    ok(board.includes("if (up && up !== \"ev\") o.cams = up;"), "board.js: an event's own view is never put back as a plain one");
    ok(css.includes("body.face.gaming #faceCams, body.face.gaming #faceCams.key, body.face.gaming #faceCams.ask { opacity: 0; }"), "style.css: a game hides it like the other small icons");
    ok(/body\.singing \.chip,[^{]*\{ opacity: 0 !important; pointer-events: none !important; \}/.test(read(A, "songs.js")), "songs.js: a song hides every small icon, whatever its own rule says");
    ok(faces.includes("if (S.againLog.length >= 6) { S.againNo = (S.againNo || 0) + 1; return false; }"), "faces.js: six fresh looks a minute at most");
    ok(/#faceWx:empty ~ \.chip[^{]*\{ --w: 0vh; \}/.test(css) && /#faceApps:not\(\.on\) ~ \.chip[^{]*\{ --a: 0vh; \}/.test(css) && /#faceBoard:not\(\.on\) ~ \.chip[^{]*\{ --b: 0vh; \}/.test(css), "style.css: a place lower for each small icon that isn't there");
    ok(!/#faceCams[^{]*\{[^}]*(?:#[0-9a-f]*(?:2e7d32|4caf50|e53935|ff5252|ffb300))/i.test(css), "(its light is neither green, red nor amber: those mean the house's state)");
    ok(main.includes("@JavascriptInterface public void camsStay() { openCams(false, true); }") && main.includes("c.on |= on; c.stay |= stay; c.mine(); return;") && main.includes('.putExtra("on", on).putExtra("stay", stay)'), "MainActivity: the key's own way in, kept on a view already up");
    ok(main.includes("return c == null || c.isFinishing() ? \"\" : c.stay ? \"stay\" : c.on ? \"on\" : c.his || c.events.isEmpty() ? \"his\" : \"ev\";"), "MainActivity: the page can ask what is really up");
    ok(main.includes("@JavascriptInterface public void cams() { openCams(false, false); }") && main.includes("@JavascriptInterface public void camsOn() { openCams(true, false); }"), "MainActivity: the old ways in don't stay");
    ok(cams.includes('stay = getIntent() != null && getIntent().getBooleanExtra("stay", false);') && cams.includes("void poke() { h.removeCallbacks(idle); if (stay) return; h.postDelayed(idle,"), "CamsActivity: what his face opened has no idle clock");
    ok(cams.includes('if (fails > 1) m.addOption(":no-audio")') && cams.includes("t.p.setVolume(!no && (full < 0 ? t == one : t == tiles.get(full) && !(big != null && big.up)) ? t.vol : 0)") && cams.includes("boolean no = MainActivity.silent && !(full >= 0 && tapped);") && cams.includes('"farida/speaker", 3000, true)') && cams.includes("full < 0 && shown > 1 && !MainActivity.silent") && cams.includes("if (one == null && t.p != null && t.seen) one = t;") && cams.includes("full = k; tapped = true;") && cams.includes("full = -1; tapped = false;") && read(J, "MainActivity.java").includes("if (anew) c.tapped = false; c.sound();") && cams.includes("HW_MAX = 1") && cams.includes('o.optInt("vol", 100)') && cams.includes('o.optInt("wait", 0)') && cams.includes("!no && big.up ? big.t.vol : 0"), "CamsActivity: build 163: the grid plays one camera's sound, the one the house hears somebody at, at the house's level, one alone = that one, «silent» = none, but the one he enlarged himself; one hardware decoder, the house's volume and wait");
    ok(cams.includes('put("key", "camorder")') && cams.includes("onLongPress") && (cams.match(/big\(null\);\n\s+for \(Tile t : tiles\) t\.release\(\)/g) || []).length === 3, "CamsActivity: build 146: dragged = the house's order; the enlarged one ends with the others");
    ok(/volatile boolean stay;/.test(cams), "CamsActivity: (read from the page's thread)");
  }
  console.log(fails ? fails + " of " + n + " failed" : "no errors (" + n + " checks)"); process.exit(fails ? 1 : 0);
})();
