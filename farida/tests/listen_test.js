"use strict";
// node listen_test.js: 24.28, her Whisper (listen.js). Every piece of speech her ears cut (≥ 0.7 s) goes to the tablet's
// Whisper (FaridaNative.hearPut, PCM16 base64 + who was in front), long ones in 28 s pieces; nothing is kept with his mic
// chip closed, in «شششش», at work, in a talk, or with his phone's switch off; her Whisper works only when she's idle
// (20 s of quiet, no talk); the words written down go to the NAS (/farida/heard) and wait on the tablet while the NAS is
// out of reach; the model is asked for from the NAS while she has none; her heartbeat `lsn` is short, no words.
// Prints "no errors".
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = fs.readFileSync(path.join(__dirname, "..", "app", "src", "main", "assets", "listen.js"), "utf8");
let fails = 0;
const ok = (c, w) => { if (!c) { fails++; console.log("FAIL: " + w); } };

function make(o) {
  o = o || {};
  const subs = {}, puts = [], idles = [], posts = [], timers = [];
  let now = 1_000_000, took = [], fetches = 0, model = o.model || "ready.0.0.0.0.-1", nasUp = true;
  const store = {};
  const D = function () { return new Date(now); }; D.now = () => now;
  const w = {
    Date: D, Math, JSON, String, Promise, Uint8Array, Int16Array, console,
    btoa: (s) => Buffer.from(s, "binary").toString("base64"),
    setTimeout: (f, ms) => { timers.push({ f, at: now + ms, every: 0 }); return timers.length; },
    setInterval: (f, ms) => { timers.push({ f, at: now + ms, every: ms }); return timers.length; },
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    Ears: { n: 5000, muted: false, speaking: false, on: (e, f) => (subs[e] = subs[e] || []).push(f),
      frames: (a, b) => { const x = new Int16Array((b - a) * 320); for (let i = 0; i < x.length; i++) x[i] = (i % 50) - 25; return x; } },
    Talk: { S: { state: "idle", tune: { listen: true } },
      nasPost: (p, body) => { posts.push({ p, body }); return nasUp ? Promise.resolve({ ok: true }) : Promise.reject(new Error("no NAS")); } },
    Mind: { place: () => "home", whoIds: () => ["p1", "p2"] },
    Shush: { silent: false },
    FaridaNative: { hearPut: (b64, who, at) => { puts.push({ n: Buffer.from(b64, "base64").length / 2, who, at }); return true; },
      hearIdle: (on) => idles.push(on), hearTake: () => { const t = JSON.stringify(took); took = []; return t; },
      hearFetch: () => { fetches++; }, hearState: () => model }
  };
  w.window = w; vm.createContext(w); vm.runInContext(SRC, w);
  const T = {
    w, puts, idles, posts, subs, store,
    emit: (e, a) => (subs[e] || []).forEach((f) => f(a)),
    advance: (ms) => { const end = now + ms; for (;;) { const t = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!t) break; now = t.at; if (t.every) t.at += t.every; else t.at = Infinity; t.f(); } now = end; },
    set took(v) { took = v; }, get fetches() { return fetches; }, set model(v) { model = v; }, set nasUp(v) { nasUp = v; }
  };
  T.advance(2100);   // start() subscribes at once; nothing else needed
  return T;
}
const flush = () => new Promise((r) => setImmediate(r));

(async () => {
  // 1. a 2 s piece at home: one put, 32000 samples, who was in front
  let T = make();
  ok(T.subs.end && T.subs.end.length === 1, "listens to her ears' «end»");
  T.emit("end", { from: 4800, to: 4900, ms: 2000, burst: true });
  ok(T.puts.length === 1 && T.puts[0].n === 100 * 320 && T.puts[0].who === "p1,p2", "a 2 s piece goes to her Whisper: " + JSON.stringify(T.puts));
  // too short: nothing
  T.emit("end", { from: 4900, to: 4930, ms: 500 });
  ok(T.puts.length === 1, "under 0.7 s: nothing kept");
  // 2. a 60 s talk: pieces of 28 s, 28 s, 4 s
  T.emit("end", { from: 1000, to: 4000, ms: 60000 });
  ok(T.puts.length === 4 && T.puts[1].n === 1400 * 320 && T.puts[2].n === 1400 * 320 && T.puts[3].n === 200 * 320, "a long talk in 28 s pieces: " + T.puts.map((p) => p.n).join(","));
  ok(T.puts[2].at - T.puts[1].at === 28000, "each piece keeps when it was said");

  // 3. never: his mic chip closed, «شششش», at work, in a talk, his switch off
  const cases = [["muted", (w) => { w.Ears.muted = true; }], ["shush", (w) => { w.Shush.silent = true; }], ["away", (w) => { w.Mind.place = () => "office"; }],
    ["talk", (w) => { w.Talk.S.state = "open"; }], ["off", (w) => { w.Talk.S.tune.listen = false; }], ["rec", (w) => { w.FaridaRec = {}; }]];
  for (const [why, set] of cases) {
    T = make(); set(T.w);
    T.emit("end", { from: 4800, to: 4900, ms: 2000 });
    ok(T.puts.length === 0 && T.w.Listen.allowed() === why, "nothing kept when " + why + ": " + T.puts.length + " " + T.w.Listen.allowed());
    ok(T.w.Listen.counts().skip === 1, "counted as skipped (" + why + ")");
  }

  // 4. her Whisper works only when she's idle: 20 s of quiet, no talk
  T = make();
  T.emit("start", {}); T.emit("end", { from: 4800, to: 4900, ms: 2000 });
  T.advance(10000);
  ok(T.idles[T.idles.length - 1] === false, "right after speech: not idle");
  T.advance(20000);
  ok(T.idles[T.idles.length - 1] === true, "20 s of quiet: idle");
  T.w.Talk.S.state = "open"; T.advance(10000);
  ok(T.idles[T.idles.length - 1] === false, "in a talk: not idle");
  T.w.Talk.S.state = "idle"; T.w.Ears.speaking = true; T.advance(10000);
  ok(T.idles[T.idles.length - 1] === false, "someone speaking: not idle");

  // 5. the words go to the NAS; kept on the tablet while it's out of reach
  T = make();
  T.took = [{ at: 1000, t: "بكرة عيد ميلاد مريم", who: ["p1"] }];
  T.nasUp = false; T.advance(60000); await flush(); await flush();
  ok(T.posts.length === 1 && T.posts[0].p === "farida/heard" && T.posts[0].body.lines.length === 1, "sent to farida/heard: " + JSON.stringify(T.posts));
  ok(T.w.Listen.counts().waiting === 1 && JSON.parse(T.store.faridaHeardQ).length === 1, "the NAS out of reach: the line waits on the tablet");
  T.took = [{ at: 2000, t: "هنروح النادي الجمعة", who: [] }];
  T.nasUp = true; T.advance(60000); await flush(); await flush();
  ok(T.posts[1].body.lines.length === 2 && T.w.Listen.counts().waiting === 0 && T.w.Listen.counts().sent === 2, "the NAS back: both lines sent, none waiting");
  // a restart keeps what was waiting
  T = make(); T.took = [{ at: 1, t: "كلام", who: [] }]; T.nasUp = false; T.advance(60000); await flush(); await flush();
  ok(JSON.parse(T.store.faridaHeardQ).length === 1, "what waits is in localStorage for after a restart");

  // 6. the model: asked for from the NAS while she has none, not while it comes, not again within 10 min
  T = make({ model: "none.0.0.0.0.-1" });
  T.advance(10000);
  ok(T.fetches === 1, "no model: asked for from the NAS: " + T.fetches);
  T.advance(5 * 60000);
  ok(T.fetches === 1, "not again within 10 min");
  T.model = "dl1/3-40.0.0.0.0.-1"; T.advance(20 * 60000);
  ok(T.fetches === 1, "not while it comes");
  T.model = "err.0.0.0.0.-1"; T.advance(10000);
  ok(T.fetches === 2, "a failure long after the last ask: asked again at once: " + T.fetches);
  T.advance(5 * 60000);
  ok(T.fetches === 2, "then not within 10 min: " + T.fetches);
  T.advance(6 * 60000);
  ok(T.fetches === 3, "and again after 10 min: " + T.fetches);
  T = make({ model: "none.0.0.0.0.-1" }); T.w.Talk.S.tune.listen = false; T.advance(60000);
  ok(T.fetches === 0, "his switch off: the model isn't taken");

  // 7. her heartbeat: short, only [A-Za-z0-9._/-]
  T = make({ model: "ready.5400.12345.3.0.2400" });
  const b = T.w.Listen.beat();
  ok(/^[A-Za-z0-9._\/-]{1,24}$/.test(b) && b.startsWith("ready."), "heartbeat lsn: " + b);

  // 7b. build 153 (Dec 29 «صوتها بيقطع جامد»): in the middle of a talk nothing of this runs (it held the page 2.3 s); after it, as before
  T = make(); { const n = T.w.FaridaNative, c = { s: 0, t: 0 }; for (const [f, k] of [["hearState", "s"], ["hearTake", "t"]]) { const f0 = n[f]; n[f] = function () { c[k]++; return f0.apply(n, arguments); }; }
    T.w.Talk.S.state = "open"; T.took = [{ at: 1, t: "x", who: [] }]; T.advance(130000); ok(!c.s && !c.t, "in a talk her page asks Whisper's side nothing: " + JSON.stringify(c));
    T.w.Talk.S.state = "idle"; T.advance(70000); await flush(); ok(c.s > 3 && c.t > 0 && T.posts.length === 1, "after the talk it goes on, the words not lost: " + JSON.stringify(c) + T.posts.length); }

  // 8. no bridge (an old build / the browser): loads and does nothing
  const w0 = { Date, Math, JSON, String, Promise, Uint8Array, setTimeout: () => 0, setInterval: () => 0, localStorage: { getItem: () => null, setItem() {} } };
  w0.window = w0; vm.createContext(w0);
  try { vm.runInContext(SRC, w0); ok(!!w0.Listen && w0.Listen.beat() === "none.0", "no bridge: " + w0.Listen.beat()); } catch (e) { ok(false, "no bridge threw: " + e); }

  console.log(fails ? fails + " failed" : "no errors");
  process.exit(fails ? 1 : 0);
})();
