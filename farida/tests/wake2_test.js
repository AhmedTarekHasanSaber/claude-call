// node farida/tests/wake2_test.js: talk.js's wake pipeline pieces in a bare context (no browser, no page): her name in
// what the NAS's ears write (fuzzy after «يا», bare words out), G.711 mu-law, the window without its silence, the NAS's
// bridge answers (contract B: -1 / 0 / HTTP, the old 3-arg call, the page's own last-resort timer), the models from the
// NAS's conf and the day's skip list, the one-time fix of the fallback's count, the heartbeat's new keys.
// Build 23 (Dec 20, «بنادي عليها مش بتسمع»). Prints «no errors» and exits 0.
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const SRC = fs.readFileSync(process.env.TALK_JS || path.join(__dirname, "..", "app", "src", "main", "assets", "talk.js"), "utf8");
const fails = []; let n = 0;
const ok = (c, what) => { n++; if (!c) fails.push(what); };

function makeLS() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, _m: m };
}
/** one start of talk.js in a fresh context; timers are held (run by hand), nothing reaches a network */
function load(opts) {
  opts = opts || {};
  const timers = [];
  const win = {
    console: { log() {}, warn() {}, error() {} },
    localStorage: opts.ls || makeLS(),
    location: { search: opts.search || "?nohear" },
    navigator: { onLine: true },
    document: { getElementById: () => null },
    performance: { now: () => Date.now() },
    setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; },
    clearTimeout: (id) => { if (timers[id - 1]) timers[id - 1].f = null; },
    setInterval: () => 0, clearInterval: () => {}, addEventListener: () => {},
    fetch: () => Promise.reject(new Error("no network in this test")),
    AbortController, Intl, Date, Math, JSON, Promise, Uint8Array, Int16Array, ArrayBuffer, DataView, Float32Array, Object, Array, String, Number, Error, RegExp, Set, Map,
    btoa: (s) => Buffer.from(s, "binary").toString("base64"),
  };
  win.window = win;
  if (opts.native) win.FaridaNative = opts.native;
  if (opts.before) opts.before(win);
  vm.createContext(win);
  vm.runInContext(SRC, win, { filename: "talk.js" });
  return { win, T: win.Talk, timers, run: (pred) => { timers.forEach((t) => { if (t.f && (!pred || pred(t))) { const f = t.f; t.f = null; f(); } }); } };
}
const flush = () => new Promise((r) => setImmediate(r));

(async () => {
  // ---- 1. her name: «يا» + ف-ر-د as the NAS's ears may write it; a bare فرد / أفراد / فردة is not her name
  {
    const { T } = load();
    ["يا فريدة", "يا فريده", "يافريده", "يا فردة", "يا فرده", "يا فارده", "يا فاريدة", "فريدة تعالي", "فاريده", "Farida, hi", "ya freda", "Ya Fareeda", "yafarida", "فريد"]
      .forEach((t) => ok(T.nameIn(t), "her name: «" + t + "»"));
    ["فرد", "أفراد", "فردة", "كل فرد في البيت", "الفرد ده", "هدية فردة", "ديا فرد", "fried chicken", "free day", "الجو حلو النهارده", ""]
      .forEach((t) => ok(!T.nameIn(t), "not her name: «" + t + "»"));
    ok(T.nearMiss("كل فرد في البيت") && T.nearMiss("فردة") && T.nearMiss("أفراد") && !T.nearMiss("الجو حلو"), "a ف-ر-د shaped word is noticed (nm)");
  }
  // ---- 2. G.711 mu-law: the known codes, and the decoded value stays close
  {
    const { T } = load();
    const u = Array.from(T.ulaw(Int16Array.from([0, 32767, -32768, 1, -1, 1000, -1000, 8159, -8159])));
    ok(u[0] === 0xff && u[1] === 0x80 && u[2] === 0x00, "mu-law: 0 → 0xFF, 32767 → 0x80, -32768 → 0x00: " + JSON.stringify(u.slice(0, 3)));
    ok((u[5] ^ u[6]) === 0x80 && (u[7] ^ u[8]) === 0x80, "mu-law: a negative value differs only by the sign bit");
    const dec = (b) => { b = ~b & 0xff; const sign = b & 0x80, exp = (b >> 4) & 7, man = b & 15; const m = (((man << 3) + 0x84) << exp) - 0x84; return sign ? -m : m; };
    let worst = 0;
    for (let x = -32000; x <= 32000; x += 997) { const y = dec(T.ulaw(Int16Array.from([x]))[0]); worst = Math.max(worst, Math.abs(y - x) / Math.max(256, Math.abs(x))); }
    ok(worst < 0.07, "mu-law round trip within its step: " + worst.toFixed(3));
  }
  // ---- 3. the window without its clear silence (0.3 s margins, never under 1.5 s)
  {
    const frames = [];
    const loud = (k) => Int16Array.from({ length: 320 }, (_, i) => Math.round(6000 * Math.sin((k * 320 + i) * 0.07)));
    const quiet = () => Int16Array.from({ length: 320 }, () => Math.round((Math.random() - 0.5) * 20));
    for (let i = 0; i < 300; i++) frames.push(i >= 100 && i < 160 ? loud(i) : quiet());
    const Ears = { n: 300, floorDb: -64, on() {}, oldest: () => 0, frames(a, b) { const o = new Int16Array((b - a) * 320); for (let i = a; i < b; i++) o.set(frames[i], (i - a) * 320); return o; } };
    const { T } = load({ before: (w) => { w.Ears = Ears; } });
    const c = T.trimWin(0, 300);
    ok(c.from === 85 && c.to === 175 && c.pcm.length === 90 * 320, "60 frames of speech in 6 s: 0.3 s kept on each side: " + JSON.stringify({ from: c.from, to: c.to }));
    for (let i = 0; i < 300; i++) frames[i] = i >= 140 && i < 150 ? loud(i) : quiet();
    const d = T.trimWin(0, 300);
    ok(d.to - d.from === 75 && d.from <= 125 && d.to >= 165, "a short word: never under 1.5 s: " + JSON.stringify({ from: d.from, to: d.to }));
    const e = T.trimWin(250, 300);
    ok(e.from === 250 && e.to === 300, "a window of 1 s stays whole");
  }
  // ---- 4. the bridge's answers (contract B): -1 no answer in time, 0 never reached, an HTTP status, the old 3-arg call
  {
    const sent = [];
    const nat = { nasPost: (id, p, json) => sent.push({ id, p, json }) };
    const { win, T, run } = load({ native: nat });
    const res = [];
    const go = () => T.nasPost("farida/hear", { pcm: "" }, 8000, { grace: 1000 }).then((b) => res.push({ ok: b }), (e) => res.push({ code: e.code, kind: e.kind, why: e.why, msg: e.message }));
    go(); go(); go(); go(); go();
    win.__nasCb(sent[0].id, -1, "", "read timeout");
    win.__nasCb(sent[1].id, 0, "", "connect failed");
    win.__nasCb(sent[2].id, 503, '{"error":"her ears on the NAS are starting"}', "");
    win.__nasCb(sent[3].id, 200, '{"v":2,"text":"يا فريدة"}');   // the old 3-arg call
    await flush();
    ok(res[0] && res[0].code === -1 && res[0].kind === "timeout" && res[0].why === "read timeout", "-1 → a timeout: " + JSON.stringify(res[0]));
    ok(res[1] && res[1].code === 0 && res[1].kind === "unreachable", "0 → unreachable: " + JSON.stringify(res[1]));
    ok(res[2] && res[2].code === 503 && res[2].kind === "http" && /starting/.test(res[2].msg), "an HTTP status: e.code: " + JSON.stringify(res[2]));
    ok(res[3] && res[3].ok && res[3].ok.v === 2 && T.S.nasSeen > 0, "an answer (the old 3-arg call too): " + JSON.stringify(res[3]));
    run((t) => t.ms === 9000);   // the page's own last resort (8000 + 1000): the 5th never got an answer
    await flush();
    ok(res[4] && res[4].code === -1 && res[4].kind === "timeout", "the bridge never called back: the page gives up with -1: " + JSON.stringify(res[4]));
    T.S.nasSeen = 0;
    let late = null;
    T.nasPost("farida/hear", {}, 100, { grace: 0, late: (c) => { late = c; } }).catch(() => {});
    run((t) => t.ms === 100); await flush();
    win.__nasCb(sent[5].id, 200, "{}");
    ok(late === 200 && T.S.nasSeen > 0, "an answer after the page gave up: the NAS is alive (late)");
  }
  // the bridge is told how long the page waits (build 23 APK); an older APK's bridge has only 3 arguments: it still works
  {
    const got = [];
    const { T } = load({ native: { nasPost: function (id, p, json, w) { got.push(arguments.length + ":" + w); } } });
    T.nasPost("farida/hear", {}, 8000, { grace: 1500 }).catch(() => {});
    ok(got[0] === "4:9500", "the bridge hears the page's wait (8 s + 1.5 s): " + JSON.stringify(got));
    const old = [];
    const { win: w2, T: T2 } = load({ native: { nasPost: function (id, p, json) { if (arguments.length > 3) throw new Error("Error calling method on NPObject"); old.push(id); } } });
    const r2 = [];
    T2.nasPost("farida/cmd", { a: 1 }, 15000).then((b) => r2.push(b), (e) => r2.push(e.message));
    T2.nasPost("farida/cmd", { a: 2 }, 15000).then((b) => r2.push(b), (e) => r2.push(e.message));
    old.forEach((id) => w2.__nasCb(id, 200, '{"ok":true}'));
    await flush();
    ok(old.length === 2 && r2.length === 2 && r2.every((x) => x && x.ok === true), "an older APK (3 arguments only): the posts still go: " + JSON.stringify({ old: old.length, r2 }));
  }
  // ---- 5. the models: the NAS's conf names them (bad names dropped), Live = the phone's list + the conf's extras; the skip list is by day
  {
    const ls = makeLS();
    ls.setItem("faridaConf", JSON.stringify({ key: "test-key-not-real-0000", voice: "Kore", models: { check: ["gemini-x-lite", "Bad Name", "gemini-y"], live: ["live-extra-1", "live-extra-1", "../x"] } }));
    const { T } = load({ ls });
    T.applyModels();
    ok(JSON.stringify(T.CHECK.models) === JSON.stringify(["gemini-x-lite", "gemini-y"]), "the check's models from the conf: " + JSON.stringify(T.CHECK.models));
    ok(T.S.models[T.S.models.length - 1] === "live-extra-1" && T.S.models.filter((m) => m === "live-extra-1").length === 1 && !T.S.models.includes("../x"), "Live: the phone's list, then the conf's extras once: " + JSON.stringify(T.S.models));
    const day = T.localDay();
    ls.setItem("faridaSkip", JSON.stringify({ day, m: { "gemini-x-lite": "404" } }));
    ok(JSON.stringify(T.skipped()) === JSON.stringify({ "gemini-x-lite": "404" }) && T.googleOk() === true, "today's skip list: one model left, Google may still check");
    ls.setItem("faridaSkip", JSON.stringify({ day, m: { "gemini-x-lite": "404", "gemini-y": "400" } }));
    ok(T.googleOk() === false, "every model skipped today: no Google check");
    ls.setItem("faridaSkip", JSON.stringify({ day: "2026-01-01", m: { "gemini-x-lite": "404", "gemini-y": "400" } }));
    ok(Object.keys(T.skipped()).length === 0 && T.googleOk() === true, "another day: every model gets its chance again");
    T.S.conf.models = { check: ["BAD NAME"] }; T.applyModels();
    ok(T.CHECK.models[0] === "gemini-flash-lite-latest" && T.CHECK.models.length === 4, "no valid name in the conf: her own list (the «-latest» names first): " + JSON.stringify(T.CHECK.models));
  }
  // ---- 6. the fallback's count: a day that used all of it starts again ONCE (gfix); a new day carries the flag
  {
    const ls = makeLS();
    const { T } = load({ ls });
    const day = T.localDay();
    ls.setItem("talkBudget", JSON.stringify({ day, sessions: 3, gated: 40, audioMs: 0, openMs: 0, checks: 9, v: 2 }));
    const a = T.budget();
    ok(a.gated === 0 && a.gfix === 1 && a.sessions === 3 && JSON.parse(ls.getItem("talkBudget")).gfix === 1, "used up, no flag: the fallback's count starts again, saved: " + JSON.stringify(a));
    ls.setItem("talkBudget", JSON.stringify(Object.assign(a, { gated: 40 })));
    ok(T.budget().gated === 40, "once only: the same day used up again stays used up");
    ls.setItem("talkBudget", JSON.stringify({ day, sessions: 0, gated: 12, audioMs: 0, openMs: 0, checks: 0, v: 2 }));
    const c = T.budget();
    ok(c.gated === 12 && c.gfix === 1, "a count not used up is kept (and flagged)");
    ls.setItem("talkBudget", JSON.stringify({ day: "2026-01-01", sessions: 9, gated: 40, v: 2 }));
    const d = T.budget();
    ok(d.gated === 0 && d.sessions === 0 && d.gfix === 1, "a new day starts flagged");
  }
  // ---- 7. her heartbeat: the new keys, short plain values (the NAS keeps [A-Za-z0-9._/-], 24 chars)
  {
    const { win, T } = load({ before: (w) => { w.Office = { pol: () => "nf3.nt12" }; w.Shush = { silent: true }; } });
    T.S.conf = { key: "test-key-not-real-0000", voice: "Kore" };
    const h = T.hb();
    ["pol", "qd", "eto", "eer", "emx", "pup", "vf", "hf", "sil", "nm", "gate"].forEach((k) => ok(k in h && /^[A-Za-z0-9._\/-]{1,24}$/.test(String(h[k])), "hb " + k + ": " + h[k]));
    ok(h.pol === "nf3.nt12" && h.sil === 1 && h.hf === "p" && h.vf === -999 && h.gate === "google", "hb: the office's refusals, silent, pcm16 until the NAS shows v2, no VAD floor yet (no ears), Google while her ears are off (?nohear): " + JSON.stringify(h));
    T.S.conf.hear = { v: 2 };
    ok(T.hb().hf === "u", "the NAS's conf says hear v2: mu-law");
    win.Ears = { floorDb: -57.4, on() {} };
    ok(T.hb().vf === -57, "vf = her ears' VAD floor in dB (contract F): " + T.hb().vf);
    delete win.Ears;
    win.Shush.silent = false;
  }
  // ---- 8. review fixes (build 23): her name past a backoff keeps the day's minutes; away, her ears answering clear a
  //      «no internet» Google left; «shh» mid-burst gives the office's token back
  {
    const { win, T } = load({ search: "?x", before: (w) => { w.GeminiLive = function () {}; w.FaridaVoice = { dialPrompt: 1 }; w.FaridaTablet = { TEXT: {} }; w.Face = { mode() {}, set() {}, chirp() {} }; } });
    T.S.conf = { key: "test-key-not-real-0000" }; T.S.offUntil = Date.now() + 60000; T.S.offWhy = "backoff";
    const b = T.budget(); b.openMs = 91 * 60000; win.localStorage.setItem("talkBudget", JSON.stringify(b));
    const r = await T.open(0, null, "her name", { pastBackoff: true });
    ok(r === false && T.budget().sessions === 0 && T.S.state === "idle", "backing off with today's minutes used: her name opens nothing");
  }
  {
    const sent = [], fr = Int16Array.from({ length: 400 * 320 }, (_, i) => Math.round(3000 * Math.sin(i * .07)));
    const hs = {}, refunds = [];
    const Ears = { floorDb: -60, n: 400, speaking: true, on: (k, f) => { hs[k] = f; }, oldest: () => 0, frames: (a, b) => fr.subarray(a * 320, b * 320), near: () => true };
    const { win, T } = load({ search: "?x", native: { nasPost: (id) => sent.push(id) }, before: (w) => { w.Ears = Ears; w.Shush = { silent: false };
      w.Office = { place: () => "away", ownerSeenAgo: () => 1e9, refund: (id) => { refunds.push(id); return true; } };
      w.GeminiLive = function () {}; w.FaridaVoice = { dialPrompt: 1 }; w.FaridaTablet = { TEXT: {} }; w.Face = { mode() {}, set() {}, chirp() {} }; } });
    T.S.conf = { key: "test-key-not-real-0000" }; T.S.netDown = true;
    T.check(250, 400, { near: true }); await flush();
    ok(sent.length === 1 && T.Q.busy, "one window in flight");
    win.__nasCb(sent[0], 200, JSON.stringify({ v: 2, text: "الجو حلو", raw: "الجو حلو", name: false }), ""); await flush(); await flush();
    ok(T.S.netDown === false && T.health() !== "net", "away: her ears answered over the internet, «no internet» is over: " + T.health());
    T.check(250, 400, { near: true }); await flush();   // in flight again
    hs.start({ from: 300, at: 310 }); Ears.n = 420; hs.frame(420);   // a burst: its first window waits in the slot (the office's token taken)
    ok(T.Q.slot && T.Q.slot.c.token === true, "a burst's window waits with its token");
    T.hush();
    ok(refunds.filter((id) => /^b/.test(id)).length === 1 && T.Q.slot === null && T.S.cand === null, "«shh» mid-burst: the unsent window's token goes back to the office: " + JSON.stringify(refunds));
  }
  // ---- 9. "near" with no level before the chain (the raw tap couldn't be made): Ears.near is always false then, so
  // the window's own loud frames decide (an older ears.js's test), never "never near"
  {
    const loud = Int16Array.from({ length: 100 * 320 }, (_, i) => Math.round(8000 * Math.sin(i * .07)));
    const mk = (raw) => ({ on() {}, floorDb: -60, n: 100, rawFloor: raw ? -70 : null, frames: (a, b) => loud.subarray(a * 320, b * 320),
      rawDb: () => (raw ? raw : null), near: (a, b) => raw !== null && raw >= -55 });
    let L = load({ before: (w) => { w.Ears = mk(null); } });
    ok(L.T.nearOf(0, 100) === true, "no raw level: a loud window is still near (the old test)");
    L = load({ before: (w) => { w.Ears = mk(-80); } });
    ok(L.T.nearOf(0, 100) === false, "a raw level that's quiet: Ears.near decides (not near)");
    L = load({ before: (w) => { w.Ears = mk(-40); } });
    ok(L.T.nearOf(0, 100) === true, "a raw level 30 dB over the room: near");
  }
  if (fails.length) { console.log("FAIL\n- " + fails.join("\n- ")); process.exit(1); }
  console.log("no errors (" + n + " checks)");
})().catch((e) => { console.log("FAIL\n- " + (e && e.stack || e)); process.exit(1); });
