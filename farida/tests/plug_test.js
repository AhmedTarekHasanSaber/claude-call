"use strict";
// TZ=Africa/Cairo node test.js: plug.js's logic, every function of the contract, in a bare context (no page): a fake
// window, a fake localStorage, a fake FaridaNative, a test clock (FaridaPlug.clock). Prints "no errors" and exits 0.
const fs = require("fs"), path = require("path"), vm = require("vm");
const FILE = process.env.PLUG_JS || path.join(__dirname, "..", "app", "src", "main", "assets", "plug.js");   // PLUG_JS=<the APK's copy> after integration
const SRC = fs.readFileSync(FILE, "utf8");
const FAIL = "حصلت مشكلة صغيرة ومقدرتش أعمل ده دلوقتي.";

let fails = 0, passes = 0;
const ctxErrors = [];
function ok(cond, what) { if (cond) passes++; else { fails++; console.log("FAIL: " + what); } }
function eq(a, b, what) {
  const sa = JSON.stringify(a), sb = JSON.stringify(b);
  ok(sa === sb, what + (sa === sb ? "" : "\n      got  " + sa + "\n      want " + sb));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function makeLS(init) {
  const m = new Map(Object.entries(init || {}));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, _m: m };
}
/** one start of the page: a fresh context with plug.js run in it. opts: ls (null = none), native, win, run (keep the tick) */
function load(opts) {
  opts = opts || {};
  const win = opts.win || {};
  win.window = win;
  win.console = { log() {}, warn() {}, error(...a) { ctxErrors.push(a.join(" ")); } };
  win.setTimeout = setTimeout; win.clearTimeout = clearTimeout; win.setInterval = setInterval; win.clearInterval = clearInterval;
  if (opts.ls !== null && !Object.getOwnPropertyDescriptor(win, "localStorage")) win.localStorage = opts.ls || makeLS();
  if (opts.native) win.FaridaNative = opts.native;
  if (!vm.isContext(win)) vm.createContext(win);
  vm.runInContext(SRC, win, { filename: "plug.js" });
  const P = win.FaridaPlug;
  if (!opts.run) P.stop();
  return { P, win };
}
const CAIRO_1435 = Date.UTC(2026, 11, 20, 12, 35, 0);   // Sunday 20 Dec 2026, 14:35 in Cairo (UTC+2 in winter)

async function main() {
  // ---- 0. the file itself: ES2017 at most (the tablet's old WebView), and it is even plain ES5
  try {
    const acorn = require(process.env.ACORN || "acorn");
    let e17 = null, e5 = null;
    try { acorn.parse(SRC, { ecmaVersion: 2017 }); } catch (e) { e17 = e; }
    try { acorn.parse(SRC, { ecmaVersion: 5 }); } catch (e) { e5 = e; }
    ok(!e17, "plug.js parses as ES2017" + (e17 ? ": " + e17.message : ""));
    ok(!e5, "plug.js parses as ES5" + (e5 ? ": " + e5.message : ""));
  } catch (e) { console.log("(acorn not found: the syntax check was skipped)"); }
  ok(!/\?\.|\?\?|=>|`|\bclass\b|\blet\b|\bconst\b/.test(SRC.replace(/\/\/.*$/gm, "").replace(/"(?:[^"\\]|\\.)*"/g, '""')), "no ?. ?? => ` class let const in plug.js");
  ok(new Date(CAIRO_1435).getHours() === 14, "the test runs in Cairo time (TZ=Africa/Cairo)");

  // ---- 1. loading: nothing around it
  {
    const { P } = load({ ls: null });
    ok(P.API === 1, "API is 1");
    ok(P.ver() === 0, "ver() is 0 without FaridaNative");
    ok(P.native("version") === null, "native() is null without FaridaNative");
    ok(P.updated === null, "no update without a version");
    eq(P.errors, [], "no errors at load");
    ok(P.toolMs === 6000, "a tool has 6 s by default");
    ok(typeof P.clock === "function" && typeof P.now().getTime === "function", "clock / now");
  }
  // a hostile WebView: localStorage throws, the bridge throws
  {
    const win = {};
    Object.defineProperty(win, "localStorage", { get() { throw new Error("SecurityError"); }, configurable: true });
    let threw = null, P = null;
    try { P = load({ win, native: { version() { throw new Error("bridge gone"); } } }).P; } catch (e) { threw = e; }
    ok(!threw && P && P.API === 1, "loading never throws (localStorage and the bridge throwing)");
    ok(P && P.ver() === 0, "ver() is 0 when the bridge throws");
    ok(P && P.later("x", "في الذاكرة") && P.peekLater()[0] === "في الذاكرة", "later() works in memory without localStorage");
  }
  // loaded twice: the first keeps its registrations
  {
    const { P, win } = load({});
    P.tool({ name: "keep_me", description: "تجربة" }, () => "ok");
    vm.runInContext(SRC, win, { filename: "plug.js" });
    ok(win.FaridaPlug === P && win.FaridaPlug.has("keep_me"), "a second load keeps the first FaridaPlug");
    win.FaridaPlug = { stub: true, API: 1 };   // index.html's stand-in: the real one replaces it
    vm.runInContext(SRC, win, { filename: "plug.js" });
    ok(win.FaridaPlug !== P && !win.FaridaPlug.stub && win.FaridaPlug.API === 1, "the real plug replaces a stub");
    win.FaridaPlug.stop();
  }

  // ---- 2. native()
  {
    const ls = makeLS();
    const N = {
      version: () => 9, word: () => "wifi", num: () => 7, nothing: () => undefined, empty: () => "",
      boom: () => { throw new Error("bridge down"); }, echo: (a, b, c) => JSON.stringify([a, b, c]), one: (a) => a,
      diag: () => JSON.stringify({ bat: { level: 55, charging: true, plugged: "ac", temp: 31.5 }, net: { type: "wifi", via: "lan" }, mob: 1234, lux: 80, t: 1 }),
    };
    const { P } = load({ ls, native: N });
    ok(P.native("version") === 9 && P.ver() === 9, "native('version') and ver()");
    eq(P.native("echo", 1, "x", true), [1, "x", true], "native() hands the arguments and parses a JSON string");
    eq(P.native("one", "يوسف"), "يوسف", "a string that isn't JSON comes back as it is");
    ok(P.native("word") === "wifi" && P.native("num") === 7, "plain values");
    ok(P.native("nothing") === null && P.native("missing") === null && P.native("") === null, "null for nothing / no such method");
    ok(P.native("empty") === "", "an empty string stays empty");
    ok(P.native("diag").bat.level === 55, "build 8's diag() parsed");
    ok(P.native("boom") === null, "a throwing method: null");
    ok(P.errors.length === 1 && /native boom: Error: bridge down/.test(P.errors[0]), "...and reported: " + P.errors.join(" | "));
    ok(ls.getItem("plugVer") === "9", "a fresh install keeps its version (plugVer)");
  }

  // ---- 3. update detection ("update" {from, to} once the page is ready)
  {
    const ls = makeLS({ plugVer: "8" });
    const { P } = load({ ls, native: { version: () => 9 } });
    const got = [];
    P.on("update", (u) => got.push(u));
    ok(got.length === 0, "not before the page is ready");
    await sleep(15);
    eq(got, [{ from: 8, to: 9 }], "update {from: 8, to: 9}");
    eq(P.updated, { from: 8, to: 9 }, "FaridaPlug.updated");
    ok(ls.getItem("plugVer") === "9", "plugVer moves to the new build when it is said");
    const late = [];
    P.on("update", (u) => late.push(u));
    await sleep(15);
    eq(late, [{ from: 8, to: 9 }], "a listener added later still gets it, once");
    const b = load({ ls, native: { version: () => 9 } });
    const got2 = [];
    b.P.on("update", (u) => got2.push(u));
    await sleep(15);
    eq(got2, [], "no update on the next start of the same build");
    const c = load({ ls: makeLS({ faridaHome: "{\"weather\":{}}" }), native: { version: () => 9 } });
    const got3 = [];
    c.P.on("update", (u) => got3.push(u));
    await sleep(15);
    eq(got3, [{ from: 0, to: 9 }], "from a build before plug.js (it left faridaHome): from 0");
    const ls4 = makeLS();
    const d = load({ ls: ls4, native: { version: () => 9 } });
    const got4 = [];
    d.P.on("update", (u) => got4.push(u));
    await sleep(15);
    eq(got4, [], "a fresh install is no update");
    ok(ls4.getItem("plugVer") === "9", "...but its version is kept");
    const e = load({ ls: makeLS({ plugVer: "10" }), native: { version: () => 9 } });
    const got5 = [];
    e.P.on("update", (u) => got5.push(u));
    await sleep(15);
    eq(got5, [{ from: 10, to: 9 }], "a step back is a change too");
    const f = load({ ls: makeLS({ plugVer: "8" }) });
    ok(f.P.updated === null, "no FaridaNative: no update");
  }

  // ---- 4. later() / takeLater() / peekLater() / dropLater()
  {
    const ls = makeLS();
    const { P } = load({ ls });
    const T0 = CAIRO_1435;
    let T = T0;
    P.clock = () => new Date(T);
    ok(P.later("a", "أول حاجة") === true, "later() queues");
    eq(P.peekLater(), ["أول حاجة"], "peekLater() shows it");
    eq(P.peekLater(), ["أول حاجة"], "peekLater() doesn't take it");
    const raw = JSON.parse(ls.getItem("plugLater"));
    ok(raw.length === 1 && raw[0].k === "a" && raw[0].exp === T0 + 12 * 3600000, "kept in localStorage plugLater, 12 h by default");
    const b = load({ ls });
    b.P.clock = () => new Date(T);
    eq(b.P.peekLater(), ["أول حاجة"], "a restart keeps it");
    P.later("b", "تانية");
    P.later("a", "أول حاجة تاني");
    eq(P.peekLater(), ["تانية", "أول حاجة تاني"], "the same key replaces (and goes last)");
    P.later("c", "قصيرة", 1000);
    T += 2000;
    eq(P.peekLater(), ["تانية", "أول حاجة تاني"], "an expired one is gone");
    T = T0 + 12 * 3600000 - 60000;
    eq(P.peekLater().length, 2, "still there a minute before 12 h");
    T = T0 + 12 * 3600000 + 60000;
    eq(P.peekLater(), [], "gone after 12 h");
    T = T0;
    for (let i = 0; i < 10; i++) P.later("k" + i, "رسالة " + i);
    eq(P.peekLater(), ["رسالة 2", "رسالة 3", "رسالة 4", "رسالة 5", "رسالة 6", "رسالة 7", "رسالة 8", "رسالة 9"], "at most 8, the oldest go");
    ok(P.dropLater("k5") === true && P.peekLater().indexOf("رسالة 5") < 0, "dropLater(key)");
    ok(P.dropLater("nope") === false, "dropLater of nothing");
    const taken = P.takeLater();
    eq(taken, ["رسالة 2", "رسالة 3", "رسالة 4", "رسالة 6", "رسالة 7", "رسالة 8", "رسالة 9"], "takeLater() gives the texts in order");
    eq(P.peekLater(), [], "...and takes them");
    ok(ls.getItem("plugLater") === null, "...from localStorage too");
    eq(P.takeLater(), [], "takeLater() of nothing");
    P.later("x", "حاجة");
    P.later("x", "");
    eq(P.peekLater(), [], "an empty text drops its key");
    ok(P.later("", "بلا مفتاح") === false && P.later(null, "x") === false, "no key: refused");
    P.later("long", "ك".repeat(900));
    ok(P.peekLater()[0].length === 500, "a text is kept to 500 characters");
    P.takeLater();
    P.later("w", "أسبوعين", 14 * 86400000);
    ok(P.peekLater(true)[0].exp === T0 + 14 * 86400000, "a ttl of its own");
    P.takeLater();
    ls.setItem("plugLater", "{broken");
    eq(P.peekLater(), [], "a broken store reads as empty");
    ok(P.later("y", "تمام") && P.peekLater()[0] === "تمام", "...and works again");
    P.takeLater();
    P.later("m", "رسالة م");
    const h = P.laterHint();
    ok(h.n === 1 && h.text.indexOf("\n\n(") === 0 && h.text.indexOf("رسالة م") > 0, "laterHint() holds the queue as a hint");
    eq(P.peekLater(), ["رسالة م"], "...without taking it");
    T += 1000;
    P.later("m", "رسالة م الجديدة");
    h.done();
    eq(P.peekLater(), ["رسالة م الجديدة"], "done() takes only what the hint held");
    eq(P.peekLater(true).map((x) => Object.keys(x).sort().join(",")), ["at,exp,k,t"], "peekLater(true): the items");
    ok(P.laterHint().text !== "" && (P.takeLater(), P.laterHint().text === ""), "an empty queue: no hint");
  }

  // ---- 5. contextLine() and the built-in "time"
  {
    const { P } = load({});
    P.clock = () => new Date(CAIRO_1435);
    eq(P.contextLine(), "\n\n(دلوقتي: الأحد ٢٠ ديسمبر ٢٠٢٦، الساعة ٢:٣٥ الضهر («اتنين ونص وخمسة الضهر»). دي معلومة ليكي مش كلام تقوليه)", "the time line (Cairo), and how it is said");
    // Dec 22 («و سعات كتير ترد غلط»: she read ٢:٣٥ out as another time): the hour as an Egyptian says it, to the nearest 5 min
    const say = (h, m) => P.timeSay(new Date(Date.UTC(2026, 11, 22, h - 2, m)));
    eq([say(9, 0), say(9, 5), say(9, 10), say(9, 15), say(9, 20), say(9, 25), say(9, 30), say(9, 35), say(9, 40), say(9, 45), say(9, 50), say(9, 55), say(9, 58)].map((x) => x.replace(/ الصبح$/, "")),
      ["تسعة بالظبط", "تسعة وخمسة", "تسعة وعشرة", "تسعة وربع", "تسعة وتلت", "تسعة ونص إلا خمسة", "تسعة ونص", "تسعة ونص وخمسة", "عشرة إلا تلت", "عشرة إلا ربع", "عشرة إلا عشرة", "عشرة إلا خمسة", "عشرة"], "the hour in words");
    eq([say(0 + 2, 0), say(13, 0), say(16, 30), say(19, 0), say(23, 45)].map((x) => x.split(" ").pop()), ["الليل", "الضهر", "العصر", "المسا", "بالليل"], "and its part of the day (بعد نص الليل … بالليل)");
    P.context("weather", () => "الجو ١٨° شوية سحاب", 20);
    P.context("prayer", () => "الصلاة الجاية العصر ٢:٤٠.", 10);
    P.context("empty", () => "", 5);
    P.context("boom", () => { throw new Error("no data"); }, 6);
    P.context("nil", () => null, 7);
    P.context("z1", () => "زد١");
    P.context("z2", () => "  زد٢  ");
    eq(P.contextFacts(), ["الأحد ٢٠ ديسمبر ٢٠٢٦، الساعة ٢:٣٥ الضهر («اتنين ونص وخمسة الضهر»)", "الصلاة الجاية العصر ٢:٤٠", "الجو ١٨° شوية سحاب", "زد١", "زد٢"],
      "lower order first; empty / null / throwing skipped; 50 by default; trimmed");
    ok(P.contextLine().indexOf("الضهر»)، الصلاة الجاية العصر ٢:٤٠، الجو") > 0, "facts joined by «، »");
    ok(P.errors.some((e) => /context boom: Error: no data/.test(e)), "a throwing provider is reported");
    P.context("weather", () => "الجو حلو", 20);
    ok(P.contextFacts()[2] === "الجو حلو", "the same key replaces");
    ok(P.context("bad", "not a function") === false && P.context("", () => "x") === false, "bad providers refused");
    ["time", "weather", "prayer", "empty", "boom", "nil", "z1", "z2"].forEach((k) => P.context(k, null));
    eq(P.contextLine(), "", "no facts: an empty string");
    const at = (y, mo, d, h, mi) => P.timeText(new Date(y, mo, d, h, mi));
    eq(at(2026, 11, 20, 0, 5), "الأحد ٢٠ ديسمبر ٢٠٢٦، الساعة ١٢:٠٥ بالليل", "00:05");
    eq(at(2026, 11, 20, 1, 30).split("الساعة ")[1], "١:٣٠ بعد نص الليل", "01:30");
    eq(at(2026, 11, 20, 5, 10).split("الساعة ")[1], "٥:١٠ الفجر", "05:10");
    eq(at(2026, 11, 20, 9, 0).split("الساعة ")[1], "٩:٠٠ الصبح", "09:00");
    eq(at(2026, 11, 20, 12, 0).split("الساعة ")[1], "١٢:٠٠ الضهر", "12:00");
    eq(at(2026, 11, 20, 15, 45).split("الساعة ")[1], "٣:٤٥ العصر", "15:45");
    eq(at(2026, 11, 20, 18, 20).split("الساعة ")[1], "٦:٢٠ المسا", "18:20");
    eq(at(2026, 11, 20, 21, 0).split("الساعة ")[1], "٩:٠٠ بالليل", "21:00");
    const days = [];
    for (let i = 0; i < 7; i++) days.push(at(2026, 11, 20 + i, 10, 0).split(" ")[0]);
    eq(days, ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"], "the week in Egyptian");
    const months = [];
    for (let m = 0; m < 12; m++) months.push(at(2027, m, 3, 10, 0).split(" ")[2]);
    eq(months, ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"], "the months");
    eq(P.timeText(new Date(Date.UTC(2026, 6, 1, 12, 0))).split("الساعة ")[1], "٣:٠٠ العصر", "Cairo summer time (UTC+3)");
  }

  // ---- 6. tools: tool / decls / has / run
  {
    const { P, win } = load({});
    P.toolMs = 200;
    const decl = { name: "set_timer", description: "اعملي تايمر لما يقول «فكريني بعد …».",
      parameters: { type: "object", properties: { minutes: { type: "integer", description: "كام دقيقة" }, label: { type: "string" },
        tags: { type: "array", items: { type: "string" } }, when: { type: "object", properties: { at: { type: "string", enum: ["now", "later"] } } } },
      required: ["minutes"] } };
    ok(P.tool(decl, (a) => ({ result: "ok: " + a.minutes, scheduling: "when_idle" })) === true, "tool() registers");
    ok(P.has("set_timer") && !P.has("face") && !P.has("nope") && !P.has(null), "has()");
    const ds = P.decls();
    ok(ds.length === 1 && ds[0].parameters.type === "OBJECT" && ds[0].parameters.properties.minutes.type === "INTEGER" &&
      ds[0].parameters.properties.tags.items.type === "STRING" && ds[0].parameters.properties.when.properties.at.type === "STRING", "UPPERCASE types, nested too");
    eq(ds[0].parameters.required, ["minutes"], "required kept");
    ok(decl.parameters.type === "object", "the part's own declaration is left as it was");
    ds[0].name = "changed";
    ok(P.decls()[0].name === "set_timer", "decls() hands copies");
    eq(await P.run({ name: "set_timer", args: { minutes: 5 } }), { result: "ok: 5", scheduling: "WHEN_IDLE" }, "run(): the handler's result");
    ok(P.run({ name: "face", args: {} }) === null && P.run({ name: "nope" }) === null && P.run(null) === null && P.run({}) === null, "run(): null for what isn't a plug tool");
    P.tool({ name: "say_hi", description: "سلّمي" }, () => "تمام");
    eq(await P.run({ name: "say_hi" }), { result: "تمام" }, "a string result is wrapped");
    P.tool({ name: "slow_ok", description: "بتاخد وقت" }, () => new Promise((r) => setTimeout(() => r({ result: "خلصت", scheduling: "INTERRUPT" }), 20)));
    eq(await P.run({ name: "slow_ok" }), { result: "خلصت", scheduling: "INTERRUPT" }, "a Promise result");
    P.tool({ name: "throws", description: "بتقع" }, () => { throw new Error("boom"); });
    eq(await P.run({ name: "throws" }), { result: FAIL }, "a throwing handler: the failure text");
    ok(P.errors.some((e) => /tool throws: Error: boom/.test(e)), "...reported");
    P.tool({ name: "rejects", description: "بترفض" }, () => Promise.reject(new Error("nope")));
    eq(await P.run({ name: "rejects" }), { result: FAIL }, "a refused Promise: the failure text");
    let late = false;
    P.tool({ name: "hangs", description: "بتعلّق" }, () => new Promise((r) => setTimeout(() => { late = true; r({ result: "متأخر" }); }, 400)));
    const t0 = Date.now();
    eq(await P.run({ name: "hangs" }), { result: FAIL }, "no answer in time: the failure text");
    ok(Date.now() - t0 < 380, "...without waiting for the handler");
    ok(P.errors.some((e) => /tool hangs/.test(e) && /no answer in 200 ms/.test(e)), "...reported");
    await sleep(320);
    ok(late, "the late answer comes and is ignored (no throw)");
    P.tool({ name: "sched_bad", description: "x" }, () => ({ result: "x", scheduling: "LATER" }));
    eq(await P.run({ name: "sched_bad" }), { result: "x" }, "an unknown scheduling is dropped");
    P.tool({ name: "obj", description: "x" }, () => ({ minutes: 3 }));
    eq(await P.run({ name: "obj" }), { result: "{\"minutes\":3}" }, "an object without result: as JSON");
    P.tool({ name: "nothing", description: "x" }, () => undefined);
    eq(await P.run({ name: "nothing" }), { result: "ok" }, "nothing returned: ok");
    let gotA = null, gotI = null;
    P.tool({ name: "peek", description: "x", parameters: { type: "OBJECT", properties: { x: { type: "NUMBER", minimum: 0, maximum: 9 } } } }, (a, i) => { gotA = a; gotI = i; return "ok"; });
    await P.run({ id: "c1", name: "peek", args: { x: 1 } });
    ok(gotA && gotA.x === 1 && gotI.name === "peek" && gotI.id === "c1" && gotI.house === false && gotI.fc.id === "c1", "handler(args, info)");
    await P.run({ name: "peek" });
    eq(gotA, {}, "no args: {}");
    eq(P.decls().filter((d) => d.name === "peek")[0].parameters.properties.x, { type: "NUMBER", minimum: 0, maximum: 9 }, "minimum / maximum kept");
    const before = P.decls().length, errs0 = P.errors.length;
    const refused = [
      [{ name: "desk", description: "x" }, "her own tool's name (desk)"],
      [{ name: "show_screen", description: "x" }, "her own tool's name (show_screen)"],
      [{ name: "end_call", description: "x" }, "her own tool's name (end_call)"],
      [{ name: "bad name", description: "x" }, "a bad name"],
      [{ name: "9lives", description: "x" }, "a name starting with a digit"],
      [{ name: "nodesc" }, "no description"],
      [{ name: "arr", description: "x", parameters: { type: "OBJECT", properties: { l: { type: "ARRAY" } } } }, "ARRAY without items"],
      [{ name: "req", description: "x", parameters: { type: "OBJECT", properties: { a: { type: "STRING" } }, required: ["b"] } }, "required not a property"],
      [{ name: "enumint", description: "x", parameters: { type: "OBJECT", properties: { n: { type: "INTEGER", enum: [1, 2] } } } }, "enum on an INTEGER"],
      [{ name: "weird", description: "x", parameters: { type: "OBJECT", properties: { n: { type: "THING" } } } }, "a bad type"],
      [{ name: "strparams", description: "x", parameters: { type: "STRING" } }, "parameters not an OBJECT"],
      [null, "no declaration"],
    ];
    for (const [d, what] of refused) ok(P.tool(d, () => "x") === false, "refused: " + what);
    ok(P.tool({ name: "nohandler", description: "x" }) === false, "refused: no handler");
    eq(P.decls().length, before, "refused tools are not declared");
    ok(P.errors.length > errs0, "refusals are reported");
    P.tool({ name: "extra_keys", description: "x", behavior: "NON_BLOCKING", response: { type: "STRING" },
      parameters: { type: "OBJECT", propertyOrdering: ["a"], properties: { a: { type: "STRING", format: "date-time", default: "x", nullable: true } } } }, () => "x");
    eq(P.decls().filter((d) => d.name === "extra_keys")[0], { name: "extra_keys", description: "x", parameters: { type: "OBJECT", properties: { a: { type: "STRING", nullable: true } } } },
      "keys Gemini might refuse are dropped (behavior is voice-tablet.js's to add)");
    ok(P.tool({ name: "empty_props", description: "x", parameters: { type: "OBJECT", properties: {} } }, () => "x"), "OBJECT with no properties (like who_is_here)");
    P.tool({ name: "say_hi", description: "سلّمي تاني" }, () => "تاني");
    ok(P.decls().filter((d) => d.name === "say_hi").length === 1, "the same name replaces, one declaration");
    eq(await P.run({ name: "say_hi" }), { result: "تاني" }, "...with the new handler");
    ok(P.untool("say_hi") && !P.has("say_hi") && P.untool("say_hi") === false, "untool()");
    P.tool({ name: "x_new", description: "x" }, () => "x");
    win.FaridaTablet = { TABLET_TOOLS: [{ name: "x_new" }] };
    ok(!P.has("x_new") && !P.decls().some((d) => d.name === "x_new") && P.run({ name: "x_new" }) === null, "a name voice-tablet.js declares wins");
    delete win.FaridaTablet;
    win.FaridaVoice = { DIAL_TOOLS: [{ functionDeclarations: [{ name: "x_new" }] }] };
    ok(!P.has("x_new"), "...and one voice-core.js declares");
    delete win.FaridaVoice;
    ok(P.has("x_new"), "...back when they don't");
    const P2 = load({}).P;
    ok(P2.toolMs === 6000, "6 s by default");
  }

  // ---- 7. guard / check / houseTools
  {
    const { P } = load({});
    eq(P.houseTools, ["send_command", "desk", "device_internet", "house_status"], "houseTools starts with the four");
    let called = 0;
    ok(P.tool({ name: "lamp_on", description: "نوّري نور الأوضة" }, () => { called++; return "اتنور"; }, { house: true }), "a house tool");
    ok(P.houseTools.indexOf("lamp_on") === 4, "tool(..., {house: true}) adds to houseTools");
    ok(P.isHouse("lamp_on") && P.isHouse("desk") && !P.isHouse("face"), "isHouse()");
    ok(P.check({ name: "desk", args: {} }) === null, "no guards: check() is null");
    const infos = [];
    const unT = P.guard(() => { throw new Error("guard bug"); });
    const unH = P.guard((fc, info) => { infos.push(info); return info.house ? { result: "(دي حاجات للبيت)", scheduling: "silent" } : null; });
    eq(P.check({ name: "desk", args: { go: "up" } }), { result: "(دي حاجات للبيت)", scheduling: "SILENT" }, "check() works on her own tools' names");
    ok(infos[0].name === "desk" && infos[0].house === true && infos[0].plug === false && infos[0].args.go === "up", "the guard's info {name, args, house, plug}");
    ok(P.check({ name: "face", args: { mood: "joy" } }) === null, "a tool that isn't the house's passes");
    ok(P.errors.some((e) => /guard: Error: guard bug/.test(e)), "a throwing guard is skipped and reported");
    eq(await P.run({ name: "lamp_on" }), { result: "(دي حاجات للبيت)", scheduling: "SILENT" }, "run() asks the guards first");
    ok(called === 0, "a blocked tool's handler never runs");
    ok(infos[infos.length - 1].plug === true, "info.plug for a part's tool");
    unH();
    const unS = P.guard((fc) => (fc.name === "send_command" ? "(مش هينفع دلوقتي)" : null));
    eq(P.check({ name: "send_command", args: {} }), { result: "(مش هينفع دلوقتي)" }, "a string block");
    unS();
    P.guard(() => false); P.guard(() => true); P.guard(() => ""); P.guard(() => undefined);
    ok(P.check({ name: "send_command" }) === null, "false / true / '' / undefined allow");
    const unO = P.guard(() => ({}));
    eq(P.check({ name: "desk" }), { result: "مش هينفع أعمل ده دلوقتي." }, "an object without result blocks with a plain line");
    unO(); unT();
    eq(await P.run({ name: "lamp_on" }), { result: "اتنور" }, "guards removed: it runs");
    ok(called === 1, "...once");
    ok(P.check(null) === null && P.check({}) === null, "check() of nothing");
    P.tool({ name: "lamp_on", description: "نوّري" }, () => "x");
    ok(P.houseTools.indexOf("lamp_on") < 0, "registered again without house: out of houseTools");
    P.untool("lamp_on");
    eq(P.houseTools, ["send_command", "desk", "device_internet", "house_status"], "the first four stay");
    ok(typeof P.guard("x") === "function", "guard() of a non-function: a no-op remover");
  }

  // ---- 8. events
  {
    const { P, win } = load({});
    let T = CAIRO_1435;
    P.clock = () => new Date(T);
    const got = [];
    P.on("x", () => { throw new Error("listener bug"); });
    const fb = (d) => got.push(d);
    P.on("x", fb);
    ok(P.emit("x", 1) === 2, "emit() reaches every listener");
    eq(got, [1], "a throwing listener never stops the others");
    ok(P.errors.some((e) => /on x: Error: listener bug/.test(e)), "...and is reported");
    ok(P.off("x", fb) === true, "off()");
    P.emit("x", 2);
    eq(got, [1], "...it no longer hears");
    const un = P.on("x", fb);
    un();
    P.emit("x", 3);
    eq(got, [1], "on() returns a remover");
    ok(P.emit("nobody", 1) === 0 && P.emit("", 1) === 0 && P.emit(null) === 0, "emit() with nobody listening");
    ok(typeof P.on("x", "not a function") === "function", "on() of a non-function: harmless");
    const order = [];
    const fa = () => { order.push("a"); P.off("y", fc2); }, fc2 = () => order.push("c");
    P.on("y", fa); P.on("y", fc2);
    P.emit("y");
    eq(order, ["a"], "a listener removed during an emit isn't called");

    // seen: once per 10 s per person; gone: 30 s after the last seen
    const T0 = T, seen = [], gone = [];
    P.on("seen", (d) => seen.push(d));
    P.on("gone", (d) => gone.push(d));
    P.emit("seen", { who: "owner", name: "يوسف", pid: "p1" });
    T = T0 + 5000; P.emit("seen", { who: "owner", name: "يوسف", pid: "p1" });
    T = T0 + 6000; P.emit("seen", { who: "known", name: "ليلى", pid: "p2" });
    T = T0 + 11000; P.emit("seen", { who: "owner", name: "يوسف", pid: "p1" });
    P.emit("seen", { who: "guest", pid: "p3" });
    P.emit("seen", { who: "robot" });
    P.emit("seen", null);
    eq(seen.map((d) => d.who + ":" + d.pid), ["owner:p1", "known:p2", "owner:p1", "known:p3"], "seen: at most once per 10 s per person");
    eq(seen[0], { who: "owner", name: "يوسف", pid: "p1" }, "the name reaches the listener (runtime only)");
    ok(P.lastSeen("owner") === T0 + 11000 && P.lastSeen("known") === T0 + 11000 && P.lastSeen("stranger") === 0, "lastSeen()");
    ok(P.present().length === 3 && !JSON.stringify(P.present()).includes("يوسف"), "present(): who, never a name");
    ok(P.emit("gone", { who: "owner", pid: "p1" }) === 0, "gone before 30 s: not yet");
    T = T0 + 36000; P.sweep();
    eq(gone, [{ who: "known", pid: "p2" }], "gone 30 s after the last seen");
    T = T0 + 41000; P.sweep();
    eq(gone, [{ who: "known", pid: "p2" }, { who: "owner", pid: "p1" }, { who: "known", pid: "p3" }], "...each once");
    P.sweep();
    ok(gone.length === 3 && P.emit("gone", { who: "owner", pid: "p1" }) === 0, "gone is said once");
    P.emit("seen", { who: "owner", pid: "p1" });
    ok(seen.length === 5, "seen again after gone: at once");
    T = T0 + 41000 + 31000;
    ok(P.emit("gone", { who: "owner", pid: "p1" }) === 1 && gone.length === 4, "an explicit gone after 30 s passes (faces.js may emit it)");
    P.sweep();
    ok(gone.length === 4, "...and the sweep doesn't say it again");
    P.emit("seen", { who: "stranger" });
    T += 31000; P.tick();
    eq(gone[gone.length - 1], { who: "stranger" }, "a stranger without pid; the tick sweeps");

    // minute: once per wall-clock minute (plug's tick, app.js's emit)
    const mins = [];
    P.on("minute", (d) => mins.push(d.now.getTime()));
    T = Date.UTC(2026, 11, 20, 12, 40, 5); P.tick();
    T += 20000; P.tick();
    P.emit("minute", { now: new Date(T) });
    T = Date.UTC(2026, 11, 20, 12, 41, 0); P.emit("minute", { now: new Date(T) });
    P.tick();
    T = Date.UTC(2026, 11, 20, 12, 42, 30); P.emit("minute");
    eq(mins, [Date.UTC(2026, 11, 20, 12, 40, 5), Date.UTC(2026, 11, 20, 12, 41, 0), Date.UTC(2026, 11, 20, 12, 42, 30)], "minute: once per minute, {now}");

    // open / close / speaking: only on a change
    const vo = [];
    ["open", "close", "speaking"].forEach((e) => P.on(e, (d) => vo.push(e + (d && d.on != null ? ":" + d.on : ""))));
    P.emit("close");
    P.emit("open", { why: "her name" }); P.emit("open");
    ok(P.open() === true, "open() from the events without Talk");
    P.emit("speaking", { on: true }); P.emit("speaking", { on: true });
    P.emit("close", { why: "quiet" });
    P.emit("speaking", { on: false });
    eq(vo, ["open", "speaking:true", "speaking:false", "close"], "open / speaking / close only on a change; close ends speaking");
    ok(P.open() === false, "open() false after close");

    // native: build 8's feed in the contract's shape, merged, on a change or once a minute
    const nats = [];
    P.on("native", (d) => nats.push(d));
    const feed = { bat: { level: 55.4, charging: true, plugged: "ac", temp: 31.47 }, net: { type: "cellular", via: "ts" }, mob: 123456, lux: 80, t: 1 };
    P.emit("native", feed);
    eq(nats[0], { battery: { level: 55, charging: true, plugged: "ac", temp: 31.5 }, net: { type: "cell", via: "ts" }, data: { rxtx: 123456 } }, "build 8's diag() feed → {battery, net, data}");
    T += 10000; P.emit("native", feed);
    ok(nats.length === 1, "the same within a minute: not again");
    T += 51000; P.emit("native", feed);
    ok(nats.length === 2, "the same after a minute: again");
    T += 1000; P.emit("native", { battery: { level: 54, charging: false, plugged: "none", temp: 31 } });
    eq(nats[2], { battery: { level: 54, charging: false, plugged: "", temp: 31 }, net: { type: "cell", via: "ts" }, data: { rxtx: 123456 } }, "a change: at once, merged with what was known");
    ok(P.emit("native", {}) === 0 && P.emit("native", "not json") === 0 && P.emit("native", null) === 0, "nothing usable: dropped");
    P.emit("native", JSON.stringify({ net: { type: "wifi", via: "lan" } }));
    eq(P.latest.native.net, { type: "wifi", via: "lan" }, "a JSON string works too; latest.native");
    P.emit("native", { data: { rxtx: 999 }, net: { type: "eth", via: "x" } });
    eq([P.latest.native.data, P.latest.native.net], [{ rxtx: 999 }, { type: "wifi", via: "none" }], "the contract's own shape; eth = wifi, unknown via = none");
    T += 1000; win.onNativeFeed({ bat: { level: 20, plugged: 2, temp: 30 }, net: { type: "none", via: "none" }, mob: -1 });
    eq(nats[nats.length - 1].battery, { level: 20, charging: true, plugged: "usb", temp: 30 }, "window.onNativeFeed (Java's push); charging follows plugged");
    ok(nats[nats.length - 1].net.type === "none" && nats[nats.length - 1].data.rxtx === 999, "mob -1 keeps the last data");
    T += 1000; P.emit("native", { mob: 0, all: 5000, net: { type: "wifi", via: "lan" } });
    eq(P.latest.native.data, { rxtx: 0, all: 5000 }, "build 18: all (Wi-Fi + mobile) rides next to the mobile count");
    const lateN = [];
    P.on("native", (d) => lateN.push(d));
    await sleep(10);
    ok(lateN.length === 1 && lateN[0].battery.level === 20, "a late listener gets the last native once");

    // home: sticky, no double delivery
    ok(P.emit("home", null) === 0, "home without a feed: dropped");
    P.emit("home", { weather: { now: { t: 18 } }, n: 1 });
    const hs = [], hs2 = [];
    P.on("home", (h) => hs.push(h.n));
    P.on("home", (h) => hs2.push(h.n));
    P.emit("home", { n: 2 });
    await sleep(10);
    eq([hs, hs2], [[2], [2]], "an emit before the replay: delivered once");
    const hs3 = [];
    P.on("home", (h) => hs3.push(h.n));
    await sleep(10);
    eq(hs3, [2], "a late listener gets the last home once");

    // pause / resume pass through
    const pr = [];
    P.on("pause", () => pr.push("pause")); P.on("resume", () => pr.push("resume"));
    P.emit("pause"); P.emit("resume");
    eq(pr, ["pause", "resume"], "pause / resume");
  }

  // ---- 9. the native feed by itself: FaridaNative.diag() read by the tick (every 10 s, at once on resume)
  {
    const feed = { bat: { level: 80, charging: true, plugged: "usb", temp: 30 }, net: { type: "wifi", via: "lan" }, mob: 0 };
    let reads = 0;
    const { P } = load({ native: { version: () => 0, diag: () => { reads++; return JSON.stringify(feed); } } });
    let T = CAIRO_1435;
    P.clock = () => new Date(T);
    const got = [];
    P.on("native", (d) => got.push(d.battery.level));
    P.tick();
    eq(got, [80], "the first tick reads FaridaNative.diag()");
    T += 5000; P.tick();
    ok(reads === 1, "not again within 10 s");
    T += 6000; P.tick();
    ok(reads === 2 && got.length === 1, "read again after 10 s; the same: not passed on");
    feed.bat.level = 79; T += 10000; P.tick();
    eq(got, [80, 79], "a change: passed on");
    feed.bat.level = 78;
    P.emit("resume");
    await sleep(10);
    eq(got, [80, 79, 78], "resume: read at once");
  }

  // ---- 10. policy()
  {
    const { P, win } = load({});
    ok(P.policy("police") === true, "no policy: true");
    P.policy("police", () => true);
    ok(P.policy("police") === true, "one true: true");
    let gotInfo = null;
    const un2 = P.policy("police", (i) => { gotInfo = i; return false; });
    ok(P.policy("police") === false, "the AND of all: one false = false");
    P.policy("police", { tid: 3 });
    ok(gotInfo && gotInfo.tid === 3, "policy(name, info) hands the info");
    P.policy("police");
    ok(gotInfo && typeof gotInfo === "object" && !("tid" in gotInfo), "policy(name): info {}");
    ok(typeof un2 === "function", "policy(name, fn) returns a remover");
    un2();
    ok(P.policy("police") === true, "...removed");
    P.policy("police", () => { throw new Error("policy bug"); });
    ok(P.policy("police") === true, "a throwing one is skipped");
    ok(P.errors.some((e) => /policy police: Error: policy bug/.test(e)), "...and reported");
    P.policy("police", () => undefined);
    ok(P.policy("police") === true, "only an explicit false says no");
    ok(P.policy("namecheck") === true && P.policy("sounds") === true, "each name on its own");
    const real = P.clock;
    win.Shush = { silent: true };
    ok(!P.soundOk("chirp") && !P.soundOk("alarm"), "soundOk: silent wins over everything, the alarm too");
    win.Shush.silent = false;
    P.clock = () => new Date(2026, 11, 20, 23, 30);
    ok(!P.soundOk("chirp") && P.soundOk("alarm"), "soundOk: at night only the alarm");
    P.clock = () => new Date(2026, 11, 20, 14, 0);
    ok(P.soundOk("chirp"), "soundOk: by day");
    P.policy("sounds", (i) => i.kind !== "chirp");
    ok(!P.soundOk("chirp") && P.soundOk("alarm"), "soundOk: policy('sounds', {kind})");
    P.clock = real;
  }

  // ---- 11. the helpers
  {
    const { P, win } = load({});
    const real = P.clock;
    ok(P.silent() === false, "silent() without Shush");
    win.Shush = { silent: true }; ok(P.silent() === true, "silent() = Shush.silent");
    win.Shush.silent = 0; ok(P.silent() === false, "...a boolean");
    delete win.Shush;
    ok(P.night(new Date(2026, 11, 20, 23, 0)) === true && P.night(new Date(2026, 11, 20, 22, 59)) === false, "night(now): from 23:00");
    ok(P.night(new Date(2026, 11, 21, 5, 59)) === true && P.night(new Date(2026, 11, 21, 6, 0)) === false, "night(now): until 06:00");
    ok(P.night(Date.UTC(2026, 11, 20, 21, 30)) === true, "night(ms): 23:30 in Cairo");
    P.clock = () => new Date(2026, 11, 20, 2, 0); ok(P.night() === true, "night(): the test clock");
    P.clock = () => new Date(2026, 11, 20, 12, 0); ok(P.night() === false, "...by day");
    P.clock = real;
    win.Talk = { night: () => true }; ok(P.night() === true, "night(): Talk.night() when present");
    win.Talk = { night: () => false }; ok(P.night() === false, "...false");
    win.Talk = { night: () => { throw new Error("x"); } };
    const h = new Date().getHours();
    ok(P.night() === (h >= 23 || h < 6), "...a throwing Talk.night(): the clock");
    delete win.Talk;
    win.location = { search: "?night" }; ok(P.night() === true, "?night");
    win.location = { search: "?day=1" }; ok(P.night() === false, "?day");
    delete win.location;
    win.Talk = { S: { state: "open", awake: true, gated: false, live: {} } };
    ok(P.open() === true, "open(): Talk.S open + awake + not gated + live");
    win.Talk.S.gated = true; ok(P.open() === false, "open(): a gated session is not open");
    win.Talk.S = { state: "opening", awake: true, gated: false, live: {} }; ok(P.open() === false, "open(): still opening");
    win.Talk.S = { state: "open", awake: false, gated: false, live: {} }; ok(P.open() === false, "open(): not awake");
    win.Talk.S = { state: "open", awake: true, gated: false, live: null }; ok(P.open() === false, "open(): no live");
    win.Talk = { S: { state: "idle" } }; P.emit("open"); ok(P.open() === false, "open(): Talk decides when it is there");
    delete win.Talk; ok(P.open() === true, "...the events without it");
    P.emit("close");
    eq(P.digits("12:05 2026"), "١٢:٠٥ ٢٠٢٦", "digits()");
    ok(P.digits(7) === "٧" && P.digits(null) === "" && P.digits("") === "" && P.digits("v9.1") === "v٩.١", "digits() of numbers / nothing / text");
    const diag = [];
    win.FaridaDiag = { add: (k, e, w) => { diag.push([k, e.message, w]); return true; } };
    for (let i = 0; i < 25; i++) P.err(new Error("bug " + i), "part");
    ok(P.errors.length === 20 && /part: Error: bug 24$/.test(P.errors[19]) && /bug 5$/.test(P.errors[0]), "errors: the last 20");
    ok(diag.length === 25 && diag[0][0] === "plug" && diag[0][1] === "Error: bug 0" && diag[0][2] === "part", "forwarded to FaridaDiag.add (build 8)");
    P.err(new Error("bug 24"), "part");
    ok(diag.length === 25, "the same again within a minute: said once");
    P.err(new Error("مفيش حد اسمه يوسف هنا, id 7"), "names");
    ok(!/يوسف/.test(P.errors.join(" ")) && !/يوسف/.test(JSON.stringify(diag)) && /…, id 7/.test(P.errors[19]), "Arabic words (a name) never reach a report");
    ok(P.err("a plain string", "x") === true && P.err(undefined) === true && P.err({}) === true, "err() of anything");
    delete win.FaridaDiag;
    let warned = 0;
    win.console.warn = () => warned++;
    P.err(new Error("no reporter"), "x");
    ok(warned === 1, "without FaridaDiag: console.warn");
    let ran = 0;
    P.ui(() => ran++);
    ok(ran === 1, "ui(): at once without a page to wait for");
    P.ui(() => { throw new Error("ui bug"); });
    ok(P.errors.some((e) => /ui: Error: ui bug/.test(e)), "ui(): a throwing fn is reported");
    ok(P.card({ title: "x" }) === null && P.closeCard() === false, "card() without a page: null, no throw");
    ok(P.screen("timer", { el: {} }) === false && P.screen("timer", null) === false, "screen() without an element: refused");
    eq([P.screens(), P.screenSpec("timer"), P.showScreen("timer"), P.hideScreen(), P.shown()], [[], null, false, "", ""], "screens without any");
    P.clock = () => { throw new Error("bad clock"); };
    ok(typeof P.now().getTime === "function", "now(): a throwing clock falls back");
    P.clock = () => "nonsense";
    ok(typeof P.now().getTime === "function", "now(): a clock giving nonsense falls back");
    P.clock = () => 1700000000000;
    ok(P.now().getTime() === 1700000000000, "now(): a clock may give ms");
    P.clock = real;
    const n0 = Date.now(), n1 = P.now().getTime();
    ok(Math.abs(n1 - n0) < 1000, "now() = the real clock by default");
  }

  // ---- 12. say(): inside a talk now, else at his next «فريدة»
  {
    const { P, win } = load({});
    ok(P.say("الكيكة جاهزة") === false, "no talk: it waits");
    eq(P.peekLater(true).map((x) => [x.k, x.t]), [["say", "الكيكة جاهزة"]], "...as later('say', text)");
    P.say("حاجة تانية", "timers");
    eq(P.peekLater(true).map((x) => x.k), ["say", "timers"], "say(text, key): its own key");
    const said = [];
    win.Talk = { S: { state: "open", awake: true, gated: false, live: { sayWhenFree: (t, k) => said.push(["live", t, k]) } } };
    P.sayHook = (t, k) => { said.push(["hook", t, k]); return true; };
    ok(P.say("دلوقتي", "x") === true && said.length === 1 && said[0][0] === "hook" && said[0][1] === "دلوقتي" && said[0][2] === "x", "a talk open: through sayHook");
    P.sayHook = () => false;
    ok(P.say("مش دلوقتي") === false && P.peekLater().indexOf("مش دلوقتي") >= 0, "the hook says no: it waits");
    P.sayHook = () => { throw new Error("hook bug"); };
    ok(P.say("هوك بايظ") === false && P.peekLater().indexOf("هوك بايظ") >= 0, "a throwing hook: it waits");
    P.sayHook = null;
    ok(P.say("من غير hook", "t") === true && said[said.length - 1][0] === "live" && said[said.length - 1][2] === "plug-t", "no hook: Talk's live.sayWhenFree");
    win.Shush = { silent: true };
    ok(P.say("ساكتة") === false && P.peekLater().indexOf("ساكتة") >= 0, "silent: never now");
    win.Shush.silent = false;
    win.Talk.S.gated = true;
    ok(P.say("مش صاحية") === false, "a gated session: never now");
    ok(P.say("") === false && P.say(null) === false && P.say("   ") === false, "nothing to say: nothing");
    delete win.Talk;
  }

  // ---- 13. the tick runs by itself (1 s): a seen person is gone 30 s later with no one calling sweep()
  {
    const { P } = load({ run: true });
    let T = CAIRO_1435;
    P.clock = () => new Date(T);
    const gone = [];
    P.on("gone", (d) => gone.push(d));
    P.emit("seen", { who: "owner", pid: "o" });
    T += 31000;
    await sleep(1300);
    eq(gone, [{ who: "owner", pid: "o" }], "the 1 s tick sweeps by itself");
    P.stop();
  }

  eq(ctxErrors, [], "nothing written to console.error");
  console.log(passes + " checks" + (fails ? ", " + fails + " FAILED" : ""));
  if (fails) process.exit(1);
  console.log("no errors");
  process.exit(0);
}

main().catch((e) => { console.log("FAIL: the test itself threw: " + (e && e.stack || e)); process.exit(1); });
