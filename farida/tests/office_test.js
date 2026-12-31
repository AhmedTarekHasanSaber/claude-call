"use strict";
// TZ=Africa/Cairo node test.js: office.js's logic in a bare context (no page): plug.js + office.js in a fake window, a fake
// localStorage, a fake FaridaNative (its diag() is the feed), a test clock (FaridaPlug.clock). The place state machine, every
// guard decision, the police / namecheck / sounds policies, the hello once per person per day, the data counter's day
// rollover, the prompt's fact. Prints "no errors" and exits 0.
// After the integration: PLUG_JS=<assets>/plug.js OFFICE_JS=<assets>/office.js TZ=Africa/Cairo node test.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const PLUG = fs.readFileSync(process.env.PLUG_JS || path.join(__dirname, "..", "app", "src", "main", "assets", "plug.js"), "utf8");
const FILE = process.env.OFFICE_JS || path.join(__dirname, "..", "app", "src", "main", "assets", "office.js");
const SRC = fs.readFileSync(FILE, "utf8");

let fails = 0, passes = 0;
function ok(cond, what) { if (cond) passes++; else { fails++; console.log("FAIL: " + what); } }
function eq(a, b, what) {
  const sa = JSON.stringify(a), sb = JSON.stringify(b);
  ok(sa === sb, what + (sa === sb ? "" : "\n      got  " + sa + "\n      want " + sb));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const S = 1000, M = 60000, H = 3600000;
const MB = 1048576;
const NAME = "يوسف";   // a placeholder name (fixtures never carry a real one)

function makeLS(init) {
  const m = new Map(Object.entries(init || {}));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, _m: m };
}
// Sunday 20 Dec 2026, 14:35 in Cairo (UTC+2 in winter)
const T0 = Date.UTC(2026, 11, 20, 12, 35, 0);
const cairo = (y, mo, d, h, mi, s) => Date.UTC(y, mo - 1, d, h - 2, mi, s || 0);

/** one start of her page: plug.js then office.js in a fresh context. opts: ls, faces, face, raw (the feed), t, before(win) */
function load(opts) {
  opts = opts || {};
  const win = opts.win || {};
  win.window = win;
  win.console = { log() {}, warn() {}, error() {} };
  win.setTimeout = setTimeout; win.clearTimeout = clearTimeout; win.setInterval = setInterval; win.clearInterval = clearInterval;
  if (!Object.getOwnPropertyDescriptor(win, "localStorage")) win.localStorage = opts.ls || makeLS();
  const clock = { t: opts.t || T0 };
  const feedBox = { raw: opts.raw || null };
  win.FaridaNative = { version: () => 9, diag: () => (feedBox.raw ? JSON.stringify(feedBox.raw) : "{}"), log() {} };
  if (opts.faces) win.Faces = opts.faces;
  if (opts.face) win.Face = opts.face;
  if (opts.before) opts.before(win);
  vm.createContext(win);
  vm.runInContext(PLUG, win, { filename: "plug.js" });
  const P = win.FaridaPlug;
  if (P && P.stop) P.stop();
  if (P && !P.stub) P.clock = () => new Date(clock.t);
  vm.runInContext(SRC, win, { filename: "office.js" });
  const O = win.Office;
  const events = [];
  if (P && P.on) P.on("place", (d) => events.push(JSON.parse(JSON.stringify(d))));
  const cards = [];
  if (P && !P.stub) P.card = (o) => { cards.push(JSON.parse(JSON.stringify(o))); return null; };
  let mob = 1000;
  /** a reading through plug's "native" event (as the tablet does it); net = "cell/ts" | "wifi/lan" …; extra: {at, h24, mob, t} */
  function feed(net, extra) {
    extra = extra || {};
    const [type, via] = net.split("/");
    const n = { type: type === "cell" ? "cell" : type, via: via };
    if (extra.at != null) n.at = extra.at;
    if (extra.h24 != null) n.h24 = extra.h24;
    mob = extra.mob != null ? extra.mob : mob + 1;   // a new value each time (plug passes the same feed on only once a minute)
    feedBox.raw = { bat: { level: 70, charging: true, plugged: "ac", temp: 30 }, net: n, mob: mob, all: extra.all, lux: 40, t: extra.t != null ? extra.t : 0 };
    P.emit("native", feedBox.raw);
    return O.place();
  }
  const at = (t) => { clock.t = t; };
  const tick = (ms) => { clock.t += ms; return clock.t; };
  let ls = null;
  try { ls = win.localStorage; } catch (e) { ls = null; }
  return { win, P, O, clock, feed, at, tick, events, cards, ls };
}

async function main() {
  // ---- 0. the file: ES2017 at most (her old WebView), plain ES5 in fact, one IIFE, "use strict"
  try {
    const acorn = require(process.env.ACORN || "acorn");
    let e17 = null, e5 = null;
    try { acorn.parse(SRC, { ecmaVersion: 2017 }); } catch (e) { e17 = e; }
    try { acorn.parse(SRC, { ecmaVersion: 5 }); } catch (e) { e5 = e; }
    ok(!e17, "office.js parses as ES2017" + (e17 ? ": " + e17.message : ""));
    ok(!e5, "office.js parses as ES5" + (e5 ? ": " + e5.message : ""));
  } catch (e) { console.log("(acorn not found: the syntax check was skipped)"); }
  const code = SRC.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "").replace(/"(?:[^"\\]|\\.)*"/g, '""');
  ok(!/\?\.|\?\?|=>|`|\bclass\b|\blet\b|\bconst\b|\bgap\s*:/.test(code), "no ?. ?? => ` class let const (and no CSS gap) in office.js");
  ok(/^\(function \(\) \{\n  "use strict";/m.test(SRC) && (SRC.match(/^\(function/mg) || []).length === 1, "one IIFE, \"use strict\"");
  ok((SRC.match(/setInterval\(/g) || []).length === 0, "no interval of its own (plug's events drive it)");
  ok(!/\binset\s*:|aspect-ratio|backdrop-filter|:is\(|:where\(/.test(SRC), "no CSS Chrome 61 lacks");
  ok(!/fetch\(|XMLHttpRequest|WebSocket|sendBeacon|nasPost|nasGet/.test(code), "office.js talks to no network");
  ok(!/console\.(log|warn|info)/.test(code), "office.js logs nothing (no name can reach a log)");
  ok(new Date(T0).getHours() === 14, "the test runs in Cairo time (TZ=Africa/Cairo)");

  // ---- 1. loading: home by default, the API, the fact for her prompt
  {
    const { P, O } = load();
    ok(O && O.API === 1, "window.Office exists");
    ["place", "away", "ownerSeenAgo", "houseOk", "dataToday", "dataText"].forEach((f) => ok(typeof O[f] === "function", "Office." + f + "()"));
    eq([O.place(), O.away()], ["home", false], "a first start is home");
    ok(O.ownerSeenAgo() === Infinity, "his face: not seen yet = Infinity");
    eq(P.errors, [], "no plug errors at load");
    const facts = P.contextFacts();
    ok(facts.filter((f) => !/^رقم نسختك/.test(f)).length === 2 && facts[1] === "إنتي في البيت، مع صاحب البيت وأهله وممكن العيال: خليكي فرفوشة وهزّري وخفّي دمك، بكلام يناسب الأطفال دايمًا (من غير ألفاظ ولا حاجة تخوّف)", "the prompt's facts: the time, then «إنتي في البيت»: " + JSON.stringify(facts));
    ok(P.contextLine().indexOf("إنتي في البيت") > 0, "and the context line has it");
  }
  // a hostile WebView: localStorage throws; no plug at all; plug's stand-in
  {
    const win = {};
    Object.defineProperty(win, "localStorage", { get() { throw new Error("SecurityError"); }, configurable: true });
    let threw = null, r = null;
    try { r = load({ win }); } catch (e) { threw = e; }
    ok(!threw && r && r.O.place() === "home", "loading never throws (localStorage throwing)");
    r.feed("cell/ts"); r.tick(30 * S); r.feed("cell/ts");
    ok(r.O.away(), "and the place still works in memory");
  }
  {
    const win = { window: null };
    win.window = win; win.console = console; win.localStorage = makeLS();
    vm.createContext(win);
    let threw = null;
    try { vm.runInContext(SRC, win, { filename: "office.js" }); } catch (e) { threw = e; }
    ok(!threw && win.Office && win.Office.place() === "home" && win.Office.away() === false, "without plug.js: no throw, home");
    ok(win.Office.feed({ net: { type: "cell", via: "ts" } }) === "home" && win.Office.away() === false, "without plug.js: office mode stays off");
  }
  {
    const stubWin = {};
    const stub = { stub: true, API: 1, policy: (n, f) => (typeof f === "function" ? () => {} : true), on: () => () => {}, guard: () => () => {},
      context: () => false, ui: (f) => f(), now: () => new Date(), lastSeen: () => 0, err() {} };
    stubWin.window = stubWin; stubWin.FaridaPlug = stub; stubWin.localStorage = makeLS({ officePlace: JSON.stringify({ place: "away" }) });
    vm.createContext(stubWin);
    vm.runInContext(SRC, stubWin, { filename: "office.js" });
    eq([stubWin.Office.place(), stubWin.Office.away()], ["home", false], "with plug's stand-in: home (her old behaviour), whatever was kept");
  }
  // loaded twice: the first stays
  {
    const { win, O } = load();
    vm.runInContext(SRC, win, { filename: "office.js" });
    ok(win.Office === O, "a second load keeps the first Office");
  }

  // ---- 2. the place
  {   // mobile data: two readings ≥ 5 s apart; the event once; kept
    const { O, feed, tick, events, ls, cards } = load();
    eq(feed("wifi/lan"), "home", "wifi + the NAS on the LAN: home");
    tick(30 * S);
    eq(feed("cell/ts"), "home", "one mobile-data reading: not yet");
    tick(2 * S);
    eq(feed("cell/ts"), "home", "a second one 2 s later counts as the same reading");
    tick(5 * S);
    eq(feed("cell/ts"), "away", "a reading ≥ 5 s later: away");
    ok(O.away(), "away() on mobile data");
    eq(events, [{ place: "away", from: "home", away: true }], "plug's \"place\" event, once");
    tick(30 * S); feed("cell/ts"); tick(30 * S); feed("cell/ts");
    eq(events.length, 1, "no event while it stays");
    eq(JSON.parse(ls.getItem("officePlace")).place, "away", "the place is kept (officePlace)");
    ok(cards.length === 1 && cards[0].title === "إحنا برّه البيت", "a card says she switched (by day): " + JSON.stringify(cards.map((c) => c.title)));
  }
  {   // flapping: readings that disagree never move her
    const { O, feed, tick, events } = load();
    feed("wifi/lan", { at: T0 - 5 * S });
    for (let i = 0; i < 6; i++) { tick(30 * S); feed(i % 2 ? "wifi/lan" : "cell/ts", { at: i % 2 ? T0 + (i + 1) * 30 * S - 2 * S : undefined }); }
    eq([O.place(), events.length], ["home", 0], "home ↔ mobile data every 30 s: she stays home");
    tick(30 * S); feed("cell/ts"); tick(30 * S); feed("cell/ts");
    eq(O.place(), "away", "then two mobile readings in a row: away");
    const t = O.state().lastAt;
    for (let i = 0; i < 6; i++) { tick(30 * S); feed(i % 2 ? "cell/ts" : "wifi/lan", { at: i % 2 ? undefined : t + (i + 1) * 30 * S - S }); }
    eq([O.place(), events.length], ["away", 1], "away ↔ the LAN every 30 s: she stays away");
  }
  {   // offline: no NAS. Where she was decides away(); mobile data without a NAS is out of the house
    let r = load();
    r.feed("wifi/lan"); r.tick(30 * S); r.feed("wifi/none"); r.tick(30 * S); r.feed("wifi/none");
    eq([r.O.place(), r.O.away()], ["offline", false], "at home, the NAS stops answering: offline, not away");
    r.tick(30 * S); r.feed("none/none"); r.tick(30 * S); r.feed("none/none");
    eq([r.O.place(), r.O.away()], ["offline", false], "no network at all, last seen home: offline, not away");
    r = load();
    r.feed("cell/ts"); r.tick(30 * S); r.feed("cell/ts");
    r.tick(30 * S); r.feed("wifi/none"); r.tick(30 * S); r.feed("wifi/none");
    eq([r.O.place(), r.O.away()], ["offline", true], "away, then no NAS: offline and still away");
    eq(r.events.map((e) => e.place), ["away", "offline"], "events: away, offline");
    r = load();
    r.feed("cell/none"); r.tick(30 * S); r.feed("cell/none");
    eq([r.O.place(), r.O.away()], ["offline", true], "mobile data without any NAS: offline, away");
  }
  {   // back home: the LAN answered after she was out (Java gives the answer's time: at once)
    const { O, feed, tick, at, events } = load();
    feed("cell/ts"); tick(30 * S); feed("cell/ts");
    tick(10 * M); feed("wifi/ts"); tick(30 * S); feed("wifi/ts");
    eq(O.place(), "away", "the office Wi-Fi with the NAS over Tailscale: away");
    let t = tick(8 * H);
    feed("wifi/lan", { at: t - 2 * S });
    eq(O.place(), "away", "one fresh LAN reading: not yet");
    t = tick(30 * S); feed("wifi/lan", { at: t - S });
    eq(O.place(), "home", "two fresh LAN readings: home");
    eq(events[events.length - 1], { place: "home", from: "away", away: false }, "the event says home");
  }
  {   // back home after a pause, without the answer's time (build 8's feed): the LAN has to hold 3 min
    const { O, feed, tick } = load();
    feed("cell/ts"); tick(30 * S); feed("cell/ts");
    tick(2 * H);   // asleep in his bag
    feed("wifi/lan");
    tick(30 * S); feed("wifi/lan"); tick(60 * S); feed("wifi/lan");
    eq(O.place(), "away", "after a pause, the LAN for 1.5 min: maybe the house's old word, still away");
    tick(90 * S); feed("wifi/lan");
    tick(30 * S); feed("wifi/lan");
    eq(O.place(), "home", "the LAN held 3 min: home");
  }
  {   // carried to the office asleep: the house's old LAN word, then Tailscale: away at once (a pause = she may have moved)
    const { O, feed, tick, events } = load();
    feed("wifi/lan"); tick(30 * S); feed("wifi/lan");
    tick(90 * M);   // the commute, asleep
    feed("wifi/lan"); tick(20 * S); feed("wifi/lan");
    eq(O.place(), "home", "after the pause the house's old LAN word: no change");
    tick(20 * S); feed("wifi/ts"); tick(30 * S); feed("wifi/ts");
    eq([O.place(), events.length], ["away", 1], "then Tailscale twice: away (she was carried)");
  }
  {   // a LAN hiccup at home: Tailscale for ≤ 10 min (Nas.lanFailed) is not a move
    const { O, feed, tick, events } = load();
    for (let i = 0; i < 8; i++) { feed("wifi/lan"); tick(30 * S); }   // her first minutes at home: the LAN held 3 min
    ok(O.state().lanSureAt > 0 && !O.state().unsure, "the LAN held 3 min after her start: sure she's home");
    for (let i = 0; i < 20; i++) { tick(30 * S); feed("wifi/ts"); }
    eq([O.place(), events.length], ["home", 0], "Tailscale for 10 min at home with no other sign: still home");
    tick(30 * S); feed("wifi/lan"); tick(30 * S); feed("wifi/lan");
    eq([O.place(), events.length], ["home", 0], "the LAN is back: nothing happened");
    for (let i = 0; i < 26; i++) { tick(30 * S); feed("wifi/ts"); }
    eq(O.place(), "away", "the NAS only over Tailscale for 13 min: away (another Wi-Fi)");
  }
  {   // the Wi-Fi went away for a while (no network = she may have been carried), then another Wi-Fi + Tailscale
    const { O, feed, tick } = load();
    feed("wifi/lan"); tick(30 * S); feed("wifi/lan");
    tick(30 * S); feed("none/none"); tick(30 * S); feed("none/none");
    eq([O.place(), O.away()], ["offline", false], "no network: offline (she was home)");
    tick(4 * M); feed("wifi/ts"); tick(30 * S); feed("wifi/ts");
    eq(O.place(), "away", "then a Wi-Fi with the NAS only over Tailscale: away");
  }
  {   // Java's optional fields: not on the house's numbers (h24 false) = never home, at once; a stale LAN time
    let r = load();
    r.feed("wifi/lan"); r.tick(30 * S); r.feed("wifi/lan");
    r.tick(30 * S); r.feed("wifi/ts", { h24: false }); r.tick(30 * S); r.feed("wifi/ts", { h24: false });
    eq(r.O.place(), "away", "a Wi-Fi without the house's numbers: away after two readings");
    r.tick(30 * S); r.feed("wifi/lan", { at: T0 }); r.tick(30 * S); r.feed("wifi/lan", { at: T0 });
    eq(r.O.place(), "away", "a LAN word whose answer is older than her last time out: stale, still away");
    const t = r.tick(30 * S); r.feed("wifi/lan", { at: t - S, h24: true }); r.tick(30 * S); r.feed("wifi/lan", { at: t + 29 * S, h24: true });
    eq(r.O.place(), "home", "fresh LAN answers on the house's numbers: home");
    r = load();
    let t2 = r.clock.t;
    r.feed("wifi/lan", { at: t2 - S, h24: true }); t2 = r.tick(30 * S); r.feed("wifi/lan", { at: t2 - S, h24: true });
    r.tick(30 * S); r.feed("wifi/ts", { h24: true }); r.tick(30 * S); r.feed("wifi/ts", { h24: true });
    eq(r.O.place(), "home", "the house's numbers + Tailscale with no other sign: a LAN hiccup, home");
  }
  {   // build 22.1: at home her requests went over Tailscale all evening (she took the house for the office); Java's net.at
      // (the house's Wi-Fi address answered, the comeback ping) keeps her home however long; with no fresh answer: away
    const r = load();
    r.feed("wifi/lan"); r.tick(30 * S); r.feed("wifi/lan");
    for (let i = 0; i < 50; i++) { const t = r.tick(30 * S); r.feed("wifi/ts", { at: t - 50 * S }); }
    eq([r.O.place(), r.events.length], ["home", 0], "25 min over Tailscale while the house's Wi-Fi address answers: home");
    for (let i = 0; i < 30; i++) { r.tick(30 * S); r.feed("wifi/ts", { at: T0 }); }
    eq(r.O.place(), "away", "the Wi-Fi address stopped answering, Tailscale only for 15 min: away");
  }
  {   // a brand-new install that never saw the house's LAN, on a Wi-Fi with Tailscale: away; a reload keeps the place
    const ls = makeLS();
    let r = load({ ls });
    r.feed("wifi/ts"); r.tick(30 * S); r.feed("wifi/ts");
    eq(r.O.place(), "away", "never seen the house's LAN, Tailscale only: away");
    r = load({ ls, t: r.clock.t + 2 * M });
    eq([r.O.place(), r.O.away()], ["away", true], "a restart keeps the place");
    r.feed("wifi/lan", { at: r.clock.t - S }); r.tick(30 * S); r.feed("wifi/lan", { at: r.clock.t - S });
    eq(r.O.place(), "home", "and leaves it for fresh LAN answers");
  }

  // ---- 3. the house is his: the guard (send_command, desk, device_internet, house_status, {house: true}, cameras)
  {
    const { P, O, feed, tick, at, ls, cards } = load();
    let ran = 0;
    ok(O.houseOk(), "home: houseOk() with nobody in front");
    P.tool({ name: "garage_door", description: "افتحي باب الجراج" }, () => { ran++; return "تمام"; }, { house: true });
    P.tool({ name: "fun_fact", description: "معلومة لطيفة" }, () => "معلومة");
    const HOUSE = [{ name: "send_command", args: { command: "اطفي النور" } }, { name: "desk", args: { op: "up" } }, { name: "device_internet", args: { device: "x" } },
      { name: "house_status", args: {} }, { name: "show_screen", args: { name: "cameras" } }, { name: "show", args: { what: "camera" } }, { name: "garage_door", args: {} }];
    const OTHER = [{ name: "face", args: { mood: "happy" } }, { name: "show_screen", args: { name: "clock" } }, { name: "take_photo", args: {} }, { name: "fun_fact", args: {} }, { name: "remember", args: { fact: "x" } }];
    // home: everything as always, nobody in front
    ok(HOUSE.concat(OTHER).every((fc) => P.check(fc) === null), "home: no tool is blocked (nobody in front)");
    feed("cell/ts"); tick(30 * S); feed("cell/ts");
    ok(O.away(), "now away");
    // away, nobody ever seen
    let b = HOUSE.map((fc) => P.check(fc));
    ok(b.every((x) => x && /بعملها لصاحب البيت بس/.test(x.result) && !x.scheduling), "away, nobody seen: every house tool is blocked (she says it: no scheduling)");
    ok(OTHER.every((fc) => P.check(fc) === null), "away: her other tools run");
    const r = await P.run({ name: "garage_door", args: {} });
    ok(ran === 0 && /بعملها/.test(r.result), "a part's {house: true} tool: blocked before its handler runs");
    ok((await P.run({ name: "fun_fact", args: {} })).result === "معلومة", "a part's other tool runs");
    // a stranger in front: still blocked
    P.emit("seen", { who: "stranger", pid: "t7" });
    ok(/بعملها/.test(P.check(HOUSE[0]).result), "a stranger in front: blocked");
    P.emit("seen", { who: "known", name: "كريم", pid: "p2" });
    ok(/بعملها/.test(P.check(HOUSE[1]).result), "a colleague she knows in front: blocked");
    // his face
    P.emit("seen", { who: "owner", name: NAME, pid: "p1" });
    ok(HOUSE.every((fc) => P.check(fc) === null), "his face now: allowed");
    tick(30 * S);
    ok(HOUSE.every((fc) => P.check(fc) === null) && O.houseOk(), "his face 30 s ago: allowed");
    ok(O.ownerSeenAgo() === 30 * S, "ownerSeenAgo() = 30 s");
    tick(30 * S);
    ok(P.check(HOUSE[0]) === null, "60 s ago: still allowed");
    tick(30 * S);
    b = P.check(HOUSE[0]);
    ok(b && b.result.indexOf("بعملها لـ" + NAME + " بس") > 0 && !O.houseOk(), "90 s ago: blocked, in his chosen name: " + (b && b.result));
    ok(/اعتذري بلطف في جملة واحدة قصيرة/.test(b.result) && /يبصّلك ثانية/.test(b.result), "she apologises in one short sentence; he can look at her and ask again");
    eq(await P.run({ name: "garage_door", args: {} }), b, "the same block through run()");
    ok(ran === 0, "the handler never ran");
    // the clock page's «Cameras» button (app.js asks Office.houseOk() first): a card says why
    const nCards = cards.length;
    ok(O.camsNo() === true && cards.length === nCards + 1, "camsNo(): a card");
    const cc = cards[cards.length - 1];
    ok(cc.title === "الكاميرات لصاحب البيت بس" && /بُصّ لي ثانية/.test(cc.lines[0]) && /<svg/.test(cc.icon) && JSON.stringify(cc).indexOf(NAME) < 0,
      "«الكاميرات لصاحب البيت بس», no name on the screen: " + JSON.stringify([cc.title, cc.lines]));
    // back home: allowed again without a face
    const t = tick(30 * S); feed("wifi/lan", { at: t - S }); tick(30 * S); feed("wifi/lan", { at: t + 29 * S });
    ok(!O.away() && HOUSE.every((fc) => P.check(fc) === null), "home again: allowed without his face");
    // his name: memory only
    let all = ""; ls._m.forEach((v, k) => { all += k + "=" + v + "\n"; });
    ok(all.indexOf(NAME) < 0 && all.indexOf("كريم") < 0, "no name in localStorage");
    ok(P.errors.join("\n").indexOf(NAME) < 0, "no name in plug's errors");
  }

  // ---- 4. a new face away (build 16): the playful police act once per person a day, the siren short
  {
    const look = (i) => { const a = new Array(128).fill(0); a[i] = 1; a[(i + 1) % 128] = 0.2; return a; };
    const tracks = [];
    const faces = { state: "on", here: 0, S: { tracks }, C: { SAME: 0.363, cosine(a, b) { let d = 0, na = 0, nb = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]; } return d / Math.sqrt(na * nb); } } };
    const secs = [];
    const face = { sirens: 0, expression: "neutral", set(n) { this.expression = n; }, bounce() {}, siren(sec) { secs.push(sec); } };
    const ls = makeLS();
    const { P, O, feed, tick, at, win } = load({ faces, face, ls });
    ok(win.Face.siren !== face.siren || win.Face.siren.office, "Face.siren is wrapped");
    ok(P.policy("police", { tid: 1 }) === true, "home: the police act goes on (R22)");
    win.Face.siren(3.5);
    eq(secs, [3.5], "home: the siren as always");
    feed("cell/ts"); tick(30 * S); feed("cell/ts");
    tracks.push({ tid: 5, embs: [look(3)] });
    ok(P.policy("police", { tid: 5 }) === true, "away: a new face gets the police act");
    win.Face.siren(3.5);
    eq(secs[1], 1.8, "away: the siren is short (1.8 s)");
    ok(P.policy("police", { tid: 5 }) === false, "the same face again: no second act");
    tick(3 * M);
    tracks.push({ tid: 9, embs: [look(40), look(3).map((v) => v * 0.9 + 0.01)] });
    ok(P.policy("police", { tid: 9 }) === false, "the same person back later today (a new track): no act");
    tracks.push({ tid: 10, embs: [look(70)] });
    ok(P.policy("police", { tid: 10 }) === true, "another new face: its act");
    tracks.push({ tid: 11, embs: [look(90)] });
    tick(30 * S);
    ok(P.policy("police", { tid: 11 }) === false, "a third new face 30 s later: none (one per 2 min)");
    tick(3 * M);
    tracks.push({ tid: 12, embs: [look(90)] });
    ok(P.policy("police", { tid: 12 }) === true, "that face back 3 min later: its act");
    at(cairo(2026, 12, 21, 9, 30));
    tracks.push({ tid: 13, embs: [look(3)] });
    ok(P.policy("police", { tid: 13 }) === true, "the next day: again");
    win.Shush = { silent: true };
    tick(5 * M); tracks.push({ tid: 14, embs: [look(110)] });
    ok(P.policy("police", { tid: 14 }) === false, "silent: no police");
    win.Shush = { silent: false };
    let all = ""; ls._m.forEach((v, k) => { all += k + "=" + v + "\n"; });
    ok(all.indexOf(NAME) < 0, "no name kept");
  }

  // ---- 5. name checks: someone around (a face in the last 2 min, or a voice right at her), one token per burst, ≤ 40 an
  //      hour on mobile data (150 on a Wi-Fi); the gated fallback only with his face
  {
    const faces = { state: "on", here: 0 };
    const { P, O, feed, tick, cards, win } = load({ faces });
    ok(P.policy("namecheck", { gated: false }) && P.policy("namecheck", { gated: true }), "home: name checks and the gated fallback as always");
    for (let i = 0; i < 50; i++) ok(P.policy("namecheck", { gated: false }), i === 49 ? "home: no cap (50 in a row)" : "");
    feed("cell/ts"); tick(30 * S); feed("cell/ts");
    ok(P.policy("namecheck", { gated: false }) === false, "away, nobody in front: no name check");
    ok(P.policy("namecheck", { gated: true }) === false, "away, nobody in front: no gated session");
    P.emit("seen", { who: "stranger", pid: "t3" });
    tick(10 * S);
    ok(P.policy("namecheck", { gated: false }) === true, "a face 10 s ago: a check");
    ok(P.policy("namecheck", { gated: true }) === false, "but no gated session (not his face)");
    tick(15 * S);
    ok(P.policy("namecheck", { gated: false }) === true, "25 s ago: still a check (someone around in the last 2 min)");
    tick(100 * S);
    ok(P.policy("namecheck", { gated: false }) === false, "2 min 5 s ago: no check");
    ok(P.policy("namecheck", { gated: false, near: true }) === true, "but a voice right at her (near-field burst): a check");
    faces.here = 1;
    ok(P.policy("namecheck", { gated: false }) === true, "a face in front right now (Faces.here): a check");
    faces.here = 0;
    // the cap: 8 at once, then one every 112.5 s; never more than 40 in any hour
    P.emit("seen", { who: "stranger", pid: "t4" });
    let n = 0;
    for (let i = 0; i < 20; i++) if (P.policy("namecheck", { gated: false })) n++;
    ok(n >= 3 && n <= 5, "a burst: the rest of the 8 (" + n + ", 4 were used above)");
    ok(/^nf\d+\.nt\d+$/.test(O.pol()) && /^nf4\./.test(O.pol()) && +O.pol().split(".nt")[1] >= 15, "refusals counted by reason for her heartbeat: " + O.pol());
    tick(60 * S); P.emit("seen", { who: "stranger", pid: "t4" });
    ok(P.policy("namecheck", { gated: false }) === false, "60 s later: still none");
    tick(60 * S); P.emit("seen", { who: "stranger", pid: "t4" });
    ok(P.policy("namecheck", { gated: false }) === true, "~2 min later: one more");
    {   // 3 hours of chatter with a face in front, a try every 10 s: count every 60-min window
      const r = load({ faces });
      r.feed("cell/ts"); r.tick(30 * S); r.feed("cell/ts");
      const okAt = [];
      for (let i = 0; i < 3 * 360; i++) {
        r.tick(10 * S);
        if (i % 2 === 0) r.P.emit("seen", { who: "stranger", pid: "t9" });
        if (r.P.policy("namecheck", { gated: false })) okAt.push(r.clock.t);
      }
      let worst = 0;
      okAt.forEach((t0, i) => { let k = 0; for (let j = i; j < okAt.length && okAt[j] < t0 + H; j++) k++; worst = Math.max(worst, k); });
      ok(worst <= 40 && worst >= 38, "≤ 40 name checks in any hour of chatter (the worst hour: " + worst + ")");
      ok(okAt.length >= 100 && okAt.length <= 112, "and she never goes deaf: " + okAt.length + " checks in 3 h");
      ok(r.cards.filter((c) => c.title === "الكلام كتير حواليّا").length === 0, "no card for colleagues' chatter (he wasn't in front)");
    }
    // the gated fallback: his face in the last 20 s, ≤ 2 an hour
    P.emit("seen", { who: "owner", name: NAME, pid: "p1" });
    tick(10 * S);
    ok(P.policy("namecheck", { gated: true }) === true, "his face 10 s ago: one gated session");
    ok(P.policy("namecheck", { gated: true }) === false, "a second at once: no");
    tick(25 * M); P.emit("seen", { who: "owner", name: NAME, pid: "p1" });
    ok(P.policy("namecheck", { gated: true }) === false, "25 min later: still no (≤ 2 an hour)");
    tick(36 * M); P.emit("seen", { who: "owner", name: NAME, pid: "p1" });
    ok(P.policy("namecheck", { gated: true }) === true, "an hour after the first: one more");
    tick(25 * S);
    ok(P.policy("namecheck", { gated: true }) === false, "his face 25 s ago: no");
    // rationed while he is in front: one card, at most once per 30 min
    P.emit("seen", { who: "owner", name: NAME, pid: "p1" });
    for (let i = 0; i < 20; i++) P.policy("namecheck", { gated: false });
    const ch = cards.filter((c) => c.title === "الكلام كتير حواليّا");
    ok(ch.length === 1 && /المس وشّي/.test(ch[0].lines[0]), "the checks ran out with him in front: one card «الكلام كتير حواليّا» (a tap wakes her)");
    tick(10 * M); P.emit("seen", { who: "owner", name: NAME, pid: "p1" });
    for (let i = 0; i < 20; i++) P.policy("namecheck", { gated: false });
    eq(cards.filter((c) => c.title === "الكلام كتير حواليّا").length, 1, "not again within 30 min");
    // without her face pipeline (no camera): never deaf, the cap only
    delete win.Faces;
    const r2 = load();
    r2.feed("cell/ts"); r2.tick(30 * S); r2.feed("cell/ts");
    ok(r2.P.policy("namecheck", { gated: false }) === true, "no face pipeline: a check (within the cap)");
    ok(r2.P.policy("namecheck", { gated: true }) === false, "no face pipeline: no gated session");
  }
  // one token per burst: its first window takes it, its later windows ride on it, a burst never sent gets it back
  {
    const faces = { state: "on", here: 1 };
    const { P, O, feed, tick } = load({ faces });
    feed("cell/ts"); tick(30 * S); feed("cell/ts");
    ok(O.away(), "away on mobile data");
    let n = 0;
    for (let i = 0; i < 8; i++) if (P.policy("namecheck", { gated: false, burst: "b" + i, first: true, near: false })) n++;
    eq(n, 8, "8 bursts at once on mobile data");
    ok(P.policy("namecheck", { gated: false, burst: "b9", first: true }) === false, "a 9th burst: no token");
    ok(P.policy("namecheck", { gated: false, burst: "b3", first: false }) === true, "a later window of a burst that has its token: yes, no new token");
    ok(O.refund("b3") === true && O.refund("b3") === false, "a burst dropped unsent gives its token back, once");
    ok(O.refund("nope") === false, "an unknown burst gives nothing back");
    ok(P.policy("namecheck", { gated: false, burst: "b10", first: true }) === true, "the token given back is used by the next burst");
    ok(P.policy("namecheck", { gated: false, burst: "b11", first: true }) === false, "and only that one");
    ok(P.policy("namecheck", { gated: false, burst: "b11", first: false }) === false, "a later window of a burst that never got a token: asks the bucket (none)");
    // a Wi-Fi at the office: 15 at once, 150 an hour
    const r = load({ faces });
    r.feed("wifi/ts"); r.tick(30 * S); r.feed("wifi/ts"); r.tick(12 * M); r.feed("wifi/ts"); r.tick(1 * M); r.feed("wifi/ts");
    ok(r.O.away() && r.O.state().type === "wifi", "away on the office's Wi-Fi (Tailscale only): " + r.O.place() + " " + r.O.state().type);
    let w = 0;
    for (let i = 0; i < 30; i++) if (r.P.policy("namecheck", { gated: false, burst: "w" + i, first: true })) w++;
    eq(w, 15, "a Wi-Fi: 15 bursts at once");
    const okAt = [];
    for (let i = 0; i < 2 * 360; i++) { r.tick(10 * S); if (r.P.policy("namecheck", { gated: false, burst: "x" + i, first: true })) okAt.push(r.clock.t); }
    let worst = 0;
    okAt.forEach((t0, i) => { let k = 0; for (let j = i; j < okAt.length && okAt[j] < t0 + H; j++) k++; worst = Math.max(worst, k); });
    ok(worst <= 150 && worst >= 130, "≤ 150 bursts in any hour on a Wi-Fi (the worst hour: " + worst + ")");
  }

  // ---- 6. sounds: no siren / police / loud kinds away
  {
    const { P, O, feed, tick, at } = load();
    ok(P.soundOk("siren") && P.soundOk("police") && P.soundOk("mood"), "home (by day): every sound as always");
    feed("cell/ts"); tick(30 * S); feed("cell/ts");
    eq(["siren", "police", "loud", "Siren"].map((k) => P.soundOk(k)), [false, false, false, false], "away: no siren / police / loud");
    eq(["mood", "chirp", "touch", "alarm"].map((k) => P.soundOk(k)), [true, true, true, true], "away: soft mood sounds, touch and his alarm stay");
    eq(P.policy("sounds", { kind: "siren" }), false, "the policy itself says no");
    at(cairo(2026, 12, 20, 23, 30));
    ok(P.soundOk("alarm") && !P.soundOk("mood"), "at night: only his alarm (plug's rule, unchanged)");
  }

  // ---- 7. mobile data today: per day, the rollover, the words
  {
    const ls = makeLS();
    let r = load({ ls });
    const { O } = r;
    eq([O.mbText(0), O.mbText(89128960), O.mbText(2.4 * MB), O.mbText(9.96 * MB), O.mbText(150.4 * MB), O.mbText(1.2 * 1024 * MB)],
      ["٠ ميجا", "٨٥ ميجا", "٢٫٤ ميجا", "١٠ ميجا", "١٥٠ ميجا", "١٫٢ جيجا"], "the words: ٠ / ٨٥ / ٢٫٤ / ١٠ / ١٥٠ ميجا, ١٫٢ جيجا");
    r.feed("cell/ts", { mob: 89128960 });
    eq([O.dataToday(), O.dataText()], [89128960, "نت النهارده: ٨٥ ميجا"], "dataToday() = 89128960 → «نت النهارده: ٨٥ ميجا»");
    // build 18: on the Wi-Fi the mobile count stays 0; what she used in all (Wi-Fi + mobile) is what shows
    { const r2 = load({ ls: makeLS() }); r2.feed("wifi/lan", { mob: 0, all: 150 * MB });
      eq([r2.O.dataToday(), r2.O.dataText()], [150 * MB, "نت النهارده: —"], "at home her own count has the house's traffic in it: it never stands for the internet"); }
    // 24.66 (Dec 24 «السحب ده المفروض استهلاك انترنت مش wifi traffic»): at home the router's number (home.json `net`); out, the SIM's and somebody else's Wi-Fi
    // build 150: her biggest day is his internet month's: it goes on from day to day, and begins again on the 15th
    { const l4 = makeLS(), top = () => Math.round(JSON.parse(l4.getItem("officeNet")).top / MB), go = (y, m, d, mb, tp) => { const q = load({ ls: l4, t: cairo(y, m, d, 12, 0) }); q.P.emit("home", { t: 1, net: Object.assign({ mb, day: y + "-" + String(m).padStart(2, "0") + "-" + String(d).padStart(2, "0"), usual: 0 }, tp == null ? {} : { top: tp }) }); return top(); };
      eq([go(2027, 1, 13, 700, 500), go(2027, 1, 14, 100), go(2027, 1, 15, 50, 0), go(2027, 1, 16, 10)], [500, 700, 0, 50], "the biggest day of the month, new on the 15th"); }
    { const l3 = makeLS(); let q = load({ ls: l3 }); const day = "2026-12-20", home = (mb, usual, d) => q.P.emit("home", { t: 1, net: { mb, day: d || day, usual } });
      q.feed("wifi/lan", { mob: 0, all: 900 * MB }); home(120.4, 300); eq([q.O.dataText(), q.O.netToday() / MB], ["نت النهارده: ١٢٠ ميجا", 120.4], "at home: the router's number, not the 900 MB of Wi-Fi traffic");
      home(77, 300, "2026-12-19"); home(-1, 300); q.P.emit("home", { t: 2, net: null }); q.P.emit("home", { t: 3 }); eq(q.O.netToday() / MB, 120.4, "another day's number, or none: nothing changes");
      q.tick(30 * S); q.feed("cell/ts", { mob: 5 * MB, all: 910 * MB }); q.tick(30 * S); q.feed("cell/ts", { mob: 50 * MB, all: 950 * MB }); ok(q.O.away() && q.O.netToday() === (120.4 + 50) * MB, "out on the SIM: Android's count of it on top: " + q.O.netToday() / MB);
      q.tick(30 * S); q.feed("wifi/ts", { mob: 50 * MB, all: 960 * MB }); q.tick(30 * S); q.feed("wifi/ts", { mob: 50 * MB, all: 990 * MB }); q.tick(30 * S); q.feed("wifi/ts", { mob: 50 * MB, all: 1000 * MB });
      const ext = q.O.netToday() / MB - 170.4; ok(ext >= 10 && ext <= 50.01, "somebody else's Wi-Fi: what she used on it: " + ext.toFixed(0));
      q = load({ ls: l3, t: T0 + 10 * 60000 }); ok(Math.abs(q.O.netToday() / MB - 170.4 - ext) < .1 || q.O.netToday() / MB > 170, "a restart keeps it: " + (q.O.netToday() / MB).toFixed(0)); }
    ok(r.P.contextFacts()[1] === "إنتي في البيت، مع صاحب البيت وأهله وممكن العيال: خليكي فرفوشة وهزّري وخفّي دمك، بكلام يناسب الأطفال دايمًا (من غير ألفاظ ولا حاجة تخوّف)", "one reading: still home");
    r.tick(30 * S); r.feed("cell/ts", { mob: 89128960 + MB });
    ok(/^إنتي مع صاحبك برا البيت، وصرفنا ٨٦ ميجا نت النهارده، ومش في الشغل/.test(r.P.contextFacts()[1]) && r.O.setWork(true) && /^إنتي في الشغل على الموبايل داتا، وصرفنا ٨٦ ميجا نت النهارده، وحواليكي زمايله/.test(r.P.contextFacts()[1]), "her prompt: «إنتي في الشغل على الموبايل داتا» + today's data: " + r.P.contextFacts()[1]);
    // the day rolls over: a feed made before midnight (no feed time) is yesterday's; then the native count starts again
    r.at(cairo(2026, 12, 20, 23, 59, 30)); r.feed("cell/ts", { mob: 100 * MB });
    r.at(cairo(2026, 12, 21, 0, 0, 40)); r.feed("cell/ts", { mob: 100 * MB + 5 });
    eq([O.dataToday(), O.dataDays()["2026-12-20"]], [0, 100 * MB + 5], "00:00:40, the count didn't drop: still yesterday's (today 0)");
    r.at(cairo(2026, 12, 21, 0, 1, 10)); r.feed("cell/ts", { mob: 1 * MB });
    eq([O.dataToday(), O.dataDays()["2026-12-20"], O.dataDays()["2026-12-21"]], [MB, 100 * MB + 5, MB], "00:01:10, the count began again: today 1 MB, yesterday 100 MB");
    // with the feed's own time (Java's t): a reading made at 23:59:50 that arrives after midnight is yesterday's
    r.at(cairo(2026, 12, 21, 23, 59, 40)); r.feed("cell/ts", { mob: 40 * MB });
    r.at(cairo(2026, 12, 22, 0, 0, 20)); r.feed("cell/ts", { mob: 41 * MB, t: cairo(2026, 12, 21, 23, 59, 50) });
    eq([O.dataDays()["2026-12-21"], O.dataToday()], [41 * MB, 0], "a feed made at 23:59:50 (its own time) counts for that day");
    r.at(cairo(2026, 12, 22, 0, 0, 50)); r.feed("cell/ts", { mob: 2 * MB, t: cairo(2026, 12, 22, 0, 0, 45) });
    eq(O.dataToday(), 2 * MB, "and the new day's feed for the new day");
    // the native count dropped in the middle of the day: what was used stays
    r.at(cairo(2026, 12, 22, 12, 0)); r.feed("cell/ts", { mob: 50 * MB });
    r.at(cairo(2026, 12, 22, 12, 1)); r.feed("cell/ts", { mob: 10 * MB });
    eq(O.dataToday(), 60 * MB, "a drop mid-day (the counter began again): 50 + 10");
    // the minute event at midnight with no new reading: today shows ٠
    r.at(cairo(2026, 12, 23, 0, 0, 5)); r.P.emit("minute", { now: new Date(r.clock.t) });
    eq([O.dataToday(), O.dataText()], [0, "نت النهارده: ٠ ميجا"], "a new day with no reading yet: ٠");
    // kept on the tablet: a restart gives back today's count and the days
    r.at(cairo(2026, 12, 23, 9, 0)); r.feed("cell/ts", { mob: 3 * MB });
    r.at(cairo(2026, 12, 23, 9, 0, 30)); r.feed("cell/ts", { mob: 3 * MB + 1 });
    r = load({ ls, t: cairo(2026, 12, 23, 9, 1, 30) });
    eq(r.O.dataToday(), 3 * MB, "a restart: today's count is back (officeData, saved at least once a minute)");
    ok(r.O.dataDays()["2026-12-20"] === 100 * MB + 5 && r.O.dataDays()["2026-12-22"] === 60 * MB, "and the earlier days");
    // 14 days kept
    for (let d = 0; d < 20; d++) { r.at(cairo(2027, 1, 1 + d, 10, 0)); r.feed("cell/ts", { mob: (d + 1) * MB }); }
    const days = Object.keys(r.O.dataDays()).sort();
    eq([days.length, days[0], days[13]], [14, "2027-01-07", "2027-01-20"], "the last 14 days are kept");
    // a clock that was days ahead for a while (a flat battery, a wrong date): the count goes on today, not at ٠ till that day comes
    { const r3 = load({ ls: makeLS(), t: cairo(2027, 3, 1, 9, 0) }); r3.feed("wifi/lan", { all: 5 * MB }); eq(r3.O.dataToday(), 5 * MB, "the clock ahead: counted"); r3.at(cairo(2026, 12, 24, 9, 0)); r3.feed("wifi/lan", { all: 7 * MB }); eq([r3.O.dataToday(), Object.keys(r3.O.dataDays())], [7 * MB, ["2026-12-24"]], "the clock right again: today's count shows"); }
    const kept = JSON.parse(ls.getItem("officeData"));
    ok(Object.keys(kept).sort().join() === "at,carry,day,days,last", "officeData keeps numbers only: " + Object.keys(kept).join());
  }

  // ---- 7b. build 128 (Dec 26 «بتلبس جرافته بالغلط واحنا فالبيت او حتي بره البيت لكن مش فالشغل»): home, his work, or just out
  {
    const ls = makeLS(), at = (y, m, d, h) => cairo(y, m, d, h, 0);
    let r = load({ ls, t: at(2026, 12, 25, 11) }); const go = (via, id, n, ms) => { for (let i = 0; i < n; i++) { r.tick(ms || 60 * S); r.O.feed({ net: { type: "wifi", via } }, { net: Object.assign({ id }, via === "lan" ? { at: r.P.now().getTime() } : {}) }); } };
    go("lan", "home1", 3); eq(r.O.kind(), "home", "at home"); go("ts", "home1", 20); eq([r.O.away(), r.O.kind()], [true, "home"], "his own Wi-Fi while the house answers from outside: careful as away, but home for what she wears");
    go("ts", "cafe", 200); eq([r.O.away(), r.O.kind()], [true, "out"], "a Friday in a café, three hours of it: out, never work");
    for (const day of [27, 28]) { r = load({ ls, t: at(2026, 12, day, 9) }); go("ts", "office", 200); eq(r.O.kind(), "out", "a long visit on a working day, " + (day - 26) + " of them: not work yet (grandma's, a clinic, a club)"); }
    r = load({ ls, t: at(2026, 12, 29, 9) }); go("ts", "office", 40); eq(r.O.kind(), "out", "the third day: not at once"); go("ts", "office", 60); eq(r.O.kind(), "work", "an hour and a half of the third day: his work");
    r = load({ ls, t: at(2026, 12, 30, 9) }); go("ts", "office", 3); eq(r.O.kind(), "work", "known the next day at once"); go("ts", "cafe", 3); eq(r.O.kind(), "out", "and another place is not it");
    ok(r.O.setWork(true) && r.O.kind() === "work", "he said so: work"); r.O.feed({ net: { type: "cell", via: "ts" } }, null); eq(r.O.kind(), "out", "on his way out, on mobile data: not work any more"); go("ts", "cafe3", 2); eq(r.O.kind(), "out", "nor in the next place"); go("ts", "cafe", 2); eq(r.O.kind(), "work", "back there: work");
    ok(r.O.setWork(false) && r.O.kind() === "out", "he said it isn't: out"); go("ts", "cafe", 150); eq(r.O.kind(), "out", "and it isn't learned again");
    go("lan", "home1", 3); eq([r.O.kind(), r.O.setWork(true)], ["home", false], "at home nothing said makes it work");
    { const r2 = load({ ls, t: at(2026, 12, 31, 9) }); r = r2; go("ts", "home1", 5); eq([r.O.kind(), r.O.setWork(true), r.O.kind()], ["home", true, "work"], "a router just like the house's: his word counts"); go("ts", "cafe", 2); eq(r.O.kind(), "out", "for that stay only"); go("ts", "home1", 2); eq(r.O.kind(), "home", "and the house stays the house"); }
    r = load({ t: at(2026, 12, 28, 9) }); for (let i = 0; i < 150; i++) { r.tick(60 * S); r.O.feed({ net: { type: "cell", via: "ts" } }, null); } eq(r.O.kind(), "out", "on mobile data nobody can know: no work till he says it"); ok(r.O.setWork(true) && r.O.kind() === "work", "… and then it is"); r.tick(5 * 3600 * S); eq(r.O.kind(), "out", "for four hours");
  }

  // ---- 8. the prompt's fact in each place; the heartbeat word
  {
    const { P, O, feed, tick } = load();
    feed("wifi/lan"); eq([P.contextFacts()[1], O.hb()], ["إنتي في البيت، مع صاحب البيت وأهله وممكن العيال: خليكي فرفوشة وهزّري وخفّي دمك، بكلام يناسب الأطفال دايمًا (من غير ألفاظ ولا حاجة تخوّف)", "home"], "home");
    tick(30 * S); feed("wifi/none"); tick(30 * S); feed("wifi/none");
    eq([P.contextFacts()[1], O.hb()], ["إنتي في البيت بس مش واصلة لجهاز البيت دلوقتي، مع صاحب البيت وأهله وممكن العيال: خليكي فرفوشة وهزّري وخفّي دمك، بكلام يناسب الأطفال دايمًا (من غير ألفاظ ولا حاجة تخوّف)", "offline"], "home, the NAS doesn't answer");
    tick(30 * S); feed("cell/none"); tick(30 * S); feed("cell/none");
    ok(/^إنتي برا البيت ومش واصلة لجهاز البيت دلوقتي، وصرفنا [٠-٩]+ ميجا نت النهارده، ومش في الشغل/.test(P.contextFacts()[1]) && O.hb() === "offline-out", "out, no NAS: " + P.contextFacts()[1]);
    tick(30 * S); feed("wifi/ts"); tick(30 * S); feed("wifi/ts");
    O.setWork(true);
    ok(/^إنتي في الشغل على واي فاي هناك، وحواليكي زمايله: خليكي هادية ومؤدبة وردودك قصيرة ومحترمة، من غير هزار تقيل، وحاجات البيت ليه هو بس$/.test(P.contextFacts()[1]) && O.hb() === "away", "the office Wi-Fi: " + P.contextFacts()[1]);
    ok(P.contextLine().indexOf("دي معلومة ليكي مش كلام تقوليه") > 0, "inside plug's context line");
  }

  // ---- 9. a sticky "native" that came before office.js loaded is read once
  {
    const ls = makeLS();
    const r = load({ ls, before(win) {} });
    // a fresh page where Java pushed the feed before office.js ran
    const win = { window: null };
    win.window = win; win.console = { log() {}, warn() {}, error() {} };
    win.setTimeout = setTimeout; win.clearTimeout = clearTimeout; win.setInterval = setInterval; win.clearInterval = clearInterval;
    win.localStorage = makeLS();
    win.FaridaNative = { version: () => 9, diag: () => JSON.stringify({ net: { type: "cell", via: "ts" }, mob: 5 * MB, t: 0 }) };
    vm.createContext(win);
    vm.runInContext(PLUG, win, { filename: "plug.js" });
    win.FaridaPlug.stop();
    win.FaridaPlug.emit("native", { net: { type: "cell", via: "ts" }, mob: 5 * MB });
    vm.runInContext(SRC, win, { filename: "office.js" });
    await sleep(10);
    eq(win.Office.dataToday(), 5 * MB, "the sticky feed reaches office.js once (the data count)");
    eq(win.Office.state().candN, 1, "and counts as one reading");
    ok(r.O.place() === "home", "(the other page is untouched)");
  }

  {   // build 22.1 (Dec 20 «حركه الايد اللي بتعمل باي باي القديمه الوحشه رجعت»): the agreed wave back is build 16's hand in
      // HER colour (fx.js byebye: herColor + handPath), never build 13's gold cartoon hand; at home she is never "away", so
      // the office's waving-hand card (office.js hello) never greets a stranger there
    const fx = fs.readFileSync(path.join(__dirname, "..", "app", "src", "main", "assets", "fx.js"), "utf8");
    const bb = (fx.match(/byebye: \{[\s\S]*?\} \},/) || [""])[0];
    ok(/herColor\(\)/.test(bb) && /handPath\(s\)/.test(bb) && !/GOLD/.test(bb), "the wave back is her own hand in her colour (build 16), not the gold one");
  }
  console.log(fails ? fails + " failed, " + passes + " passed" : "no errors (" + passes + " checks)");
  process.exit(fails ? 1 : 0);
}
main().catch((e) => { console.log("FAIL: " + (e && e.stack || e)); process.exit(1); });
