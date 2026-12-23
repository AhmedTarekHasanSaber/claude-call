"use strict";
// TZ=Africa/Cairo node test.js: prayer.js's logic in a bare context (no page): plug.js + prayer.js in a fresh vm context
// with a fake window, a fake localStorage and a test clock (FaridaPlug.clock). Checks the EGAS times against the
// published Cairo timetables (to the minute), a summer date (UTC+3), after Isha → tomorrow's Fajr, the 3 calm minutes
// (policies), the Hijri date by Intl and by the tabular fallback (Intl forced away three ways), hijriAdjust, the place
// (home event, prayerLoc, Cairo), the tool's answers, her prompt facts, the clock line's words, and loading without
// plug.js / with its stand-in. Prints «no errors» and exits 0.
if (process.env.TZ !== "Africa/Cairo") process.env.TZ = "Africa/Cairo";   // the tablet's zone (Node re-reads TZ when it is set)
const fs = require("fs"), path = require("path"), vm = require("vm");
const HERE = __dirname;
const IN_REPO = path.join(HERE, "..", "app", "src", "main", "assets");   // when it runs as farida/tests/prayer_test.js
const pick = (env, own, repo) => process.env[env] || (fs.existsSync(own) ? own : repo);
const PLUG_FILE = pick("PLUG_JS", path.join(HERE, "..", "plug", "plug.js"), path.join(IN_REPO, "plug.js"));
const FILE = pick("PRAYER_JS", path.join(HERE, "prayer.js"), path.join(IN_REPO, "prayer.js"));   // PRAYER_JS=<the APK's copy>
const PLUG = fs.readFileSync(PLUG_FILE, "utf8");
const SRC = fs.readFileSync(FILE, "utf8");
const ACORN = process.env.ACORN || "acorn";

let fails = 0, passes = 0;
const ctxErrors = [];
function ok(cond, what) { if (cond) passes++; else { fails++; console.log("FAIL: " + what); } }
function eq(a, b, what) {
  const sa = JSON.stringify(a), sb = JSON.stringify(b);
  ok(sa === sb, what + (sa === sb ? "" : "\n      got  " + sa + "\n      want " + sb));
}
function has(s, sub, what) { ok(typeof s === "string" && s.indexOf(sub) >= 0, what + (typeof s === "string" && s.indexOf(sub) >= 0 ? "" : "\n      «" + sub + "» not in «" + s + "»")); }
function makeLS(init) {
  const m = new Map(Object.entries(init || {}));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)); }, removeItem: (k) => { m.delete(k); }, _m: m };
}
const AR = (s) => String(s).replace(/[0-9]/g, (c) => "٠١٢٣٤٥٦٧٨٩"[+c]);
const hm = (d) => (d ? String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") : null);
const six = (t) => ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"].map((k) => hm(t[k]));
const minutesOf = (s) => { const m = /^(\d+):(\d+)$/.exec(s); return +m[1] * 60 + +m[2]; };

/** one start of the page: a fresh context, plug.js (unless plug: false) then prayer.js. opts: ls, plug (false | "stub"),
 *  win (extra globals), face, intervals (a list that records setInterval instead of running it) */
function load(opts) {
  opts = opts || {};
  const win = Object.assign({}, opts.win || {});
  win.window = win;
  win.console = { log() {}, warn(...a) { ctxErrors.push("warn " + a.join(" ")); }, error(...a) { ctxErrors.push(a.join(" ")); } };
  win.setTimeout = setTimeout; win.clearTimeout = clearTimeout; win.clearInterval = clearInterval;
  let ivOn = false, ivId = 100;   // record only prayer.js's own intervals (plug.js has its 1 s one)
  win.setInterval = opts.intervals ? (f, ms) => { if (ivOn) opts.intervals.push(ms); return ++ivId; } : setInterval;
  win.localStorage = opts.ls || makeLS();
  if (opts.face) win.Face = opts.face;
  vm.createContext(win);
  if (opts.plug === "stub") win.FaridaPlug = stub();
  else if (opts.plug !== false) { vm.runInContext(PLUG, win, { filename: "plug.js" }); win.FaridaPlug.stop(); }
  ivOn = true;
  vm.runInContext(SRC, win, { filename: "prayer.js" });
  return { Pr: win.Prayer, P: win.FaridaPlug, win };
}
/** plug's stand-in when plug.js didn't load (index.html, plug's INTEGRATION html-1): everything a no-op */
function stub() {
  const no = () => false, nul = () => null, none = () => [], txt = () => "", rm = () => () => {};
  return { stub: true, API: 1, errors: [], houseTools: [], latest: {}, tool: no, untool: no, decls: none, has: no, run: nul, guard: rm,
    check: nul, screen: no, screens: none, screenSpec: nul, showScreen: no, hideScreen: txt, shown: txt, context: no, contextFacts: none,
    contextLine: txt, later: no, on: rm, off: no, emit: () => 0, policy: (n, f) => (typeof f === "function" ? () => {} : true),
    soundOk: () => true, silent: no, night: no, open: no, clock: () => new Date(), now: () => new Date(), err: no, ui: (f) => { try { f(); } catch (e) {} },
    card: nul, closeCard: no, digits: (s) => AR(s), say: no };
}
const at = (y, mo, d, h, mi, s) => new Date(y, mo - 1, d, h || 0, mi || 0, s || 0);

async function main() {
  if (new Date(2026, 11, 19, 12).getTimezoneOffset() !== -120 || new Date(2026, 5, 21, 12).getTimezoneOffset() !== -180) {
    console.log("FAIL: this Node has no Africa/Cairo zone with its summer time; run: TZ=Africa/Cairo node test.js");
    process.exit(1);
  }
  // ---------------------------------------------------------------- 0. the files: ES2017 at most (the tablet's old WebView)
  {
    let acorn = null;
    try { acorn = require(ACORN); } catch (e) { console.log("(acorn not found: the syntax check was skipped)"); }
    if (acorn) {
      for (const f of [FILE, __filename, path.join(HERE, "page_test.js")]) {
        if (!fs.existsSync(f)) continue;
        let e17 = null;
        try { acorn.parse(fs.readFileSync(f, "utf8"), { ecmaVersion: 2017 }); } catch (e) { e17 = e; }
        ok(!e17, path.basename(f) + " parses as ES2017" + (e17 ? ": " + e17.message : ""));
      }
      let e5 = null;
      try { acorn.parse(SRC, { ecmaVersion: 5 }); } catch (e) { e5 = e; }
      ok(!e5, "prayer.js is even plain ES5" + (e5 ? ": " + e5.message : ""));
    }
    ok((SRC.match(/setInterval\(/g) || []).length === 1, "one setInterval in prayer.js (only without plug.js)");
    ok(!/\b(gap|inset|aspect-ratio|backdrop-filter)\s*:/.test(SRC) && !/:is\(|:where\(/.test(SRC), "no CSS gap / inset / aspect-ratio / :is / :where / backdrop-filter");
    ok(!/\?\./.test(SRC) && !/\.replaceChildren|\.flatMap|\.flat\(|Object\.fromEntries|globalThis|queueMicrotask|\.finally\(/.test(SRC), "nothing newer than Chrome 61 without a check");
    ok(new Date(Date.UTC(2026, 11, 19, 12, 0)).getHours() === 14, "the test runs in Cairo time (TZ=Africa/Cairo)");
  }

  // ---------------------------------------------------------------- 1. EGAS's published Cairo times, to the minute
  {
    const { Pr, P } = load();
    // egypttelegraph.com (credits EGAS) and ideas.md #5's table
    const PUB = {
      "2026-12-13": ["05:09", "06:42", "11:49", "14:38", "16:56", "18:19"],
      "2026-12-19": ["05:13", "06:46", "11:52", "14:40", "16:59", "18:22"],
      "2026-12-20": ["05:13", "06:46", "11:53", "14:40", "16:59", "18:22"],
    };
    for (const d of Object.keys(PUB)) {
      const [y, m, dd] = d.split("-").map(Number), t = Pr.times(at(y, m, dd, 12));
      eq(six(t), PUB[d], d + ": the EGAS published times, to the minute");
      eq(t.date, d, d + ": the local date");
      eq(t.loc.from, "default", d + ": Cairo's centre by default");
    }
    // ideas.md's own low-precision row for 19 Dec (Maghrib a minute early there): within one minute
    const IDEAS = ["05:13", "06:46", "11:52", "14:40", "16:58", "18:22"], got = six(Pr.times(at(2026, 12, 19, 9)));
    ok(got.every((v, i) => Math.abs(minutesOf(v) - minutesOf(IDEAS[i])) <= 1), "2026-12-19 within 1 min of ideas.md's computed row");
    // the instants: winter Cairo is UTC+2
    eq(Pr.times(at(2026, 12, 19, 12)).dhuhr.getTime(), Date.UTC(2026, 11, 19, 9, 52), "Dhuhr 19 Dec = 09:52 UTC");
    const t13 = Pr.times(at(2026, 12, 13, 0, 5));
    eq(t13.list.map((x) => x.text), ["٥:٠٩", "٦:٤٢", "١١:٤٩", "٢:٣٨", "٤:٥٦", "٦:١٩"], "list: 12-hour Arabic-Indic times");
    eq(t13.list.map((x) => x.en12), ["5:09 AM", "6:42 AM", "11:49 AM", "2:38 PM", "4:56 PM", "6:19 PM"], "list: English 12-hour");
    eq(t13.list.map((x) => x.name), ["الفجر", "الشروق", "الضهر", "العصر", "المغرب", "العشا"], "list: the Egyptian names");
    eq(t13.list.map((x) => x.prayer), [true, false, true, true, true, true], "sunrise is not a prayer");
    eq(hm(t13.imsak), "04:59", "imsak = Fajr − 10 min");
    eq(P.errors, [], "no plug errors");
  }

  // ---------------------------------------------------------------- 2. summer (UTC+3) and the change days
  {
    const { Pr } = load();
    // newspapers (Al-Dostor / Akhbar El Yom, from EGAS) June 2026; their own rounding differs by a minute here and there
    const NEWS = {
      "2026-06-08": { fajr: "04:08", dhuhr: "12:54", asr: "16:30", maghrib: "19:55", isha: "21:28" },
      "2026-06-14": { fajr: "04:07", dhuhr: "12:55", asr: "16:31", maghrib: "19:57", isha: "21:31" },
      "2026-06-15": { fajr: "04:07", dhuhr: "12:55", asr: "16:31" },
      "2026-06-22": { fajr: "04:08" },
      "2026-06-29": { fajr: "04:11", sunrise: "05:57", dhuhr: "12:58", asr: "16:34", maghrib: "20:00", isha: "21:34" },
    };
    for (const d of Object.keys(NEWS)) {
      const [y, m, dd] = d.split("-").map(Number), t = Pr.times(at(y, m, dd, 12)), want = NEWS[d];
      ok(new Date(y, m - 1, dd, 12).getTimezoneOffset() === -180, d + ": the tablet's clock is on summer time (UTC+3)");
      for (const k of Object.keys(want)) ok(Math.abs(minutesOf(hm(t[k])) - minutesOf(want[k])) <= 1, d + " " + k + " " + hm(t[k]) + " within 1 min of " + want[k]);
    }
    eq(six(Pr.times(at(2026, 6, 8, 12))), ["04:08", "05:53", "12:54", "16:30", "19:55", "21:28"], "8 Jun 2026: the newspaper's times exactly");
    eq(six(Pr.times(at(2026, 6, 21, 12))), ["04:08", "05:54", "12:57", "16:32", "19:59", "21:33"], "21 Jun 2026 (summer solstice)");
    eq(Pr.times(at(2026, 6, 21, 12)).dhuhr.getTime(), Date.UTC(2026, 5, 21, 9, 57), "Dhuhr 21 Jun = 09:57 UTC (12:57 summer time)");
    // the change days: Friday 24 Apr 2026 (to +3 at midnight, 00:00 doesn't exist) and Thursday 29 Oct 2026 (back to +2)
    for (const [y, m, d] of [[2026, 4, 24], [2026, 4, 23], [2026, 10, 29], [2026, 10, 30]]) {
      const t = Pr.times(at(y, m, d, 12)), s = six(t);
      ok(s.every((v) => v) && s.every((v, i) => i === 0 || minutesOf(v) > minutesOf(s[i - 1])), y + "-" + m + "-" + d + ": six times in order " + s.join(" "));
      ok(t.dhuhr.getHours() === (new Date(y, m - 1, d, 12).getTimezoneOffset() === -180 ? 12 : 11), y + "-" + m + "-" + d + ": Dhuhr follows the clock's offset");
    }
    // a whole year: always six times in order, Dhuhr between 11:40 and 13:10 on the tablet's clock
    let bad = 0;
    for (let i = 0; i < 366; i++) {
      const t = Pr.times(new Date(2027, 0, 1 + i, 12)), s = six(t);
      if (!s.every((v) => v) || !s.every((v, j) => j === 0 || minutesOf(v) > minutesOf(s[j - 1])) || minutesOf(s[2]) < 690 || minutesOf(s[2]) > 790) bad++;
    }
    eq(bad, 0, "2027 day by day: six times in order, Dhuhr 11:30–13:10 (11:39 early Nov, 13:02 late Jul)");
    const t0 = Date.now();
    for (let i = 0; i < 500; i++) Pr.times(new Date(2030, 0, 1 + i, 12));
    ok(Date.now() - t0 < 1500, "500 new days take " + (Date.now() - t0) + " ms");
  }

  // ---------------------------------------------------------------- 3. next / prev / current (the calm minutes)
  {
    const { Pr } = load();
    let n = Pr.next(at(2026, 12, 19, 14, 0));
    eq([n.key, hm(n.at), n.mins, n.tomorrow, n.text, n.name], ["asr", "14:40", 40, false, "٢:٤٠", "العصر"], "14:00 → Asr 14:40 in 40 min");
    eq(Pr.next(at(2026, 12, 19, 13, 52)).mins, 48, "13:52 → 48 min (ideas.md's example)");
    n = Pr.next(at(2026, 12, 19, 14, 40)); eq([n.key, hm(n.at)], ["maghrib", "16:59"], "at 14:40:00 the next one is Maghrib");
    n = Pr.next(at(2026, 12, 19, 18, 21, 59)); eq([n.key, n.tomorrow], ["isha", false], "18:21:59 → Isha today");
    n = Pr.next(at(2026, 12, 19, 18, 22)); eq([n.key, n.tomorrow, n.at.getDate(), hm(n.at)], ["fajr", true, 20, "05:13"], "after Isha → tomorrow's Fajr");
    n = Pr.next(at(2026, 12, 19, 23, 59, 59)); eq([n.key, n.tomorrow, n.at.getDate()], ["fajr", true, 20], "23:59:59 → tomorrow's Fajr");
    n = Pr.next(at(2026, 12, 20, 0, 30)); eq([n.key, n.tomorrow, n.at.getDate(), hm(n.at)], ["fajr", false, 20, "05:13"], "00:30 → today's Fajr");
    n = Pr.next(at(2026, 12, 31, 20, 0)); eq([n.key, n.at.getFullYear(), n.at.getMonth(), n.at.getDate()], ["fajr", 2027, 0, 1], "New Year's Eve after Isha → Fajr on 1 Jan 2027");
    eq(Pr.next(at(2026, 12, 19, 6, 0), { sunrise: true }).key, "sunrise", "with {sunrise: true}: the sunrise counts");
    eq(Pr.next(at(2026, 12, 19, 6, 0)).key, "dhuhr", "the sunrise is no prayer: after Fajr comes Dhuhr");
    let p = Pr.prev(at(2026, 12, 19, 5, 0)); eq([p.key, p.day, p.at.getDate()], ["isha", -1, 18], "before Fajr the last prayer was yesterday's Isha");
    let c = Pr.current(at(2026, 12, 19, 14, 40)); eq([c.key, hm(c.until)], ["asr", "14:43"], "14:40:00: Asr's calm minutes, until 14:43");
    ok(!!Pr.current(at(2026, 12, 19, 14, 42, 59)), "14:42:59: still calm");
    ok(!Pr.current(at(2026, 12, 19, 14, 43, 0)), "14:43:00: over");
    ok(!Pr.current(at(2026, 12, 19, 14, 39, 59)), "14:39:59: not yet");
    ok(Pr.quiet(at(2026, 12, 19, 5, 14)) && !Pr.quiet(at(2026, 12, 19, 6, 46)), "Fajr is calm, the sunrise isn't");
    eq(Pr.PRAYERS.map((k) => Pr.quiet(Pr.times(at(2026, 12, 19, 12))[k])), [true, true, true, true, true], "each of the five starts calm minutes");
  }

  // ---------------------------------------------------------------- 4. the policies through plug.js (her sounds, the police act, greetings)
  {
    const { Pr, P } = load();
    let T = at(2026, 12, 19, 14, 41).getTime();
    P.clock = () => new Date(T);
    ok(P.policy("sounds", { kind: "chirp" }) === false, "14:41: policy sounds (chirp) says no");
    ok(P.policy("sounds", {}) === false, "14:41: policy sounds (any) says no");
    ok(P.policy("sounds", { kind: "alarm" }) === true, "14:41: an alarm he set himself still rings");
    ok(P.soundOk("chirp") === false && P.soundOk("siren") === false, "14:41: soundOk chirp / siren false");
    ok(P.soundOk("alarm") === true, "14:41: soundOk alarm true");
    ok(P.policy("police", { tid: 3 }) === false, "14:41: no police act");
    ok(P.policy("greet", { role: "owner" }) === false, "14:41: no greeting");
    T = at(2026, 12, 19, 14, 43).getTime();
    ok(P.policy("sounds", { kind: "chirp" }) && P.soundOk("chirp") && P.policy("police", { tid: 3 }) && P.policy("greet", {}), "14:43: all back");
    T = at(2026, 12, 19, 5, 14).getTime();
    ok(P.soundOk("chirp") === false && P.soundOk("alarm") === true && P.policy("police", {}) === false, "Fajr (also night): only an alarm");
    T = at(2026, 12, 19, 12, 0).getTime();
    ok(P.soundOk("chirp") === true, "noon: her chirps are fine");
    eq(Pr.state().moment, "", "no calm minutes on noon");
    eq(P.errors, [], "no plug errors");
  }

  // ---------------------------------------------------------------- 5. the Hijri date (Intl Umm al-Qura, the tabular fallback, the adjustment)
  {
    const ls = makeLS();
    const { Pr } = load({ ls });
    const h = Pr.hijri(at(2026, 12, 19, 9));
    eq([h.d, h.m, h.y, h.text, h.short, h.en, h.month, h.how, h.adjust], [10, 7, 1448, "١٠ رجب ١٤٤٨", "١٠ رجب", "10 Rajab 1448", "رجب", "intl", 0], "19 Dec 2026 = ١٠ رجب ١٤٤٨ (Intl, Umm al-Qura)");
    eq(Pr.hijri(at(2026, 12, 20, 23, 59)).text, "١١ رجب ١٤٤٨", "20 Dec 2026 = ١١ رجب");
    let r = Pr.hijri(at(2027, 2, 8, 12)); eq([r.d, r.m, r.month], [1, 9, "رمضان"], "8 Feb 2027 = 1 Ramadan 1448");
    const ram = Pr.ramadan(at(2027, 2, 8, 12));
    ok(ram && ram.day === 1 && ram.imsak.getTime() === Pr.times(at(2027, 2, 8, 12)).fajr.getTime() - 600000, "Ramadan: day 1, imsak = Fajr − 10 min, iftar = Maghrib");
    ok(ram && ram.iftar.getTime() === Pr.times(at(2027, 2, 8, 12)).maghrib.getTime(), "iftar = Maghrib");
    ok(Pr.ramadan(at(2027, 3, 9, 12)) === null, "9 Mar 2027 (1 Shawwal by Umm al-Qura): no longer Ramadan");
    r = Pr.hijri(at(2026, 6, 16, 12)); eq([r.d, r.m, r.y], [1, 1, 1448], "16 Jun 2026 = 1 Muharram 1448");
    eq(Pr.hijri(at(2026, 12, 19, 9)).month, "رجب", "Egyptian month names");
    // hijriAdjust: whole days, −2 … +2
    ls.setItem("hijriAdjust", "1"); eq([Pr.hijri(at(2026, 12, 19, 9)).text, Pr.adjust()], ["١١ رجب ١٤٤٨", 1], "hijriAdjust +1");
    ls.setItem("hijriAdjust", "-2"); eq(Pr.hijri(at(2026, 12, 19, 9)).d, 8, "hijriAdjust −2");
    ls.setItem("hijriAdjust", "7"); eq([Pr.adjust(), Pr.hijri(at(2026, 12, 19, 9)).d], [2, 12], "hijriAdjust 7 → +2 at most");
    ls.setItem("hijriAdjust", "-9"); eq(Pr.adjust(), -2, "hijriAdjust −9 → −2 at most");
    ls.setItem("hijriAdjust", "abc"); eq(Pr.adjust(), 0, "hijriAdjust that is no number → 0");
    ls.removeItem("hijriAdjust");
    // forced: Prayer.useIntl = false
    Pr.useIntl = false;
    r = Pr.hijri(at(2026, 12, 19, 9)); eq([r.d, r.m, r.y, r.text, r.how], [9, 7, 1448, "٩ رجب ١٤٤٨", "tabular"], "Intl switched off: the tabular calendar (a day off here, as expected)");
    ls.setItem("hijriAdjust", "1"); eq(Pr.hijri(at(2026, 12, 19, 9)).text, "١٠ رجب ١٤٤٨", "tabular + hijriAdjust 1 = Umm al-Qura's date");
    ls.removeItem("hijriAdjust");
    Pr.useIntl = true;
    eq(Pr.hijri(at(2026, 12, 19, 9)).how, "intl", "Intl back on");
    // the tabular calendar against Umm al-Qura (Node's ICU), 2020–2035: never more than 2 days apart
    const fmt = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric" });
    const idx = (y, m, d) => y * 354.367 + (m - 1) * 29.53 + d;
    let worst = 0, same = 0, days = 0;
    for (let t = new Date(2020, 0, 1, 12); t.getFullYear() < 2036; t = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1, 12)) {
      const o = {};
      fmt.formatToParts(t).forEach((x) => { if (/^(day|month|year)$/.test(x.type)) o[x.type] = +x.value; });
      const tb = Pr.tabular(t), diff = Math.round(idx(tb.y, tb.m, tb.d) - idx(o.year, o.month, o.day));
      worst = Math.max(worst, Math.abs(diff)); if (!diff) same++; days++;
    }
    ok(worst <= 2, "tabular vs Umm al-Qura 2020–2035: at most " + worst + " days apart");
    ok(same / days > 0.45, "tabular = Umm al-Qura on " + Math.round(100 * same / days) + "% of the days");
  }
  {
    // forced: no Intl at all (a WebView without it)
    let x = load({ win: { Intl: undefined } });
    let r = x.Pr.hijri(at(2026, 12, 19, 9));
    eq([r.text, r.how, x.Pr.state().intl], ["٩ رجب ١٤٤٨", "tabular", false], "no Intl: the tabular calendar");
    // forced: an old ICU that knows no Umm al-Qura (resolvedOptions says gregory): never used
    let used = 0;
    function FakeDTF() { this.resolvedOptions = () => ({ calendar: "gregory", locale: "en" }); this.formatToParts = () => { used++; return []; }; this.format = () => "12/19/2026"; }
    x = load({ win: { Intl: { DateTimeFormat: FakeDTF } } });
    r = x.Pr.hijri(at(2026, 12, 19, 9));
    eq([r.text, r.how, used], ["٩ رجب ١٤٤٨", "tabular", 0], "an ICU without Umm al-Qura (calendar gregory): the tabular calendar, Intl never asked");
    // an ICU that says umalqura but answers a far date: not believed
    function LyingDTF() { this.resolvedOptions = () => ({ calendar: "islamic-umalqura" }); this.formatToParts = () => [{ type: "day", value: "25" }, { type: "literal", value: "/" }, { type: "month", value: "3" }, { type: "literal", value: "/" }, { type: "year", value: "1448" }]; }
    x = load({ win: { Intl: { DateTimeFormat: LyingDTF } } });
    eq(x.Pr.hijri(at(2026, 12, 19, 9)).how, "tabular", "an Intl answer months away from the tabular date is not believed");
    // an ICU that gives Arabic-Indic digits in spite of nu-latn: still read
    function ArabicDTF() { this.resolvedOptions = () => ({ calendar: "islamic-umalqura" }); this.formatToParts = () => [{ type: "day", value: "١٠" }, { type: "month", value: "٧" }, { type: "year", value: "١٤٤٨ هـ" }]; }
    x = load({ win: { Intl: { DateTimeFormat: ArabicDTF } } });
    r = x.Pr.hijri(at(2026, 12, 19, 9)); eq([r.text, r.how], ["١٠ رجب ١٤٤٨", "intl"], "Arabic-Indic digits from Intl are read");
    // a DateTimeFormat that throws
    function ThrowDTF() { throw new RangeError("Incorrect locale information provided"); }
    x = load({ win: { Intl: { DateTimeFormat: ThrowDTF } } });
    eq(x.Pr.hijri(at(2026, 12, 19, 9)).how, "tabular", "a DateTimeFormat that throws: the tabular calendar");
    eq(x.P.errors, [], "no plug errors from a missing calendar");
  }

  // ---------------------------------------------------------------- 6. the place: home event > prayerLoc > Cairo
  {
    const cairo = six(load().Pr.times(at(2026, 12, 19, 12)));
    // a stored place (Alexandria's centre, a public city point; never a home's)
    let ls = makeLS({ prayerLoc: JSON.stringify({ lat: 31.2001, lon: 29.9187 }) });
    let x = load({ ls });
    let t = x.Pr.times(at(2026, 12, 19, 12));
    eq(t.loc.from, "stored", "prayerLoc is used");
    const dz = minutesOf(hm(t.dhuhr)) - minutesOf(cairo[2]);
    ok(dz >= 5 && dz <= 6, "Alexandria's Dhuhr is 5–6 min after Cairo's (" + dz + ")");
    ls = makeLS({ prayerLoc: "31.2001,29.9187" });
    eq(load({ ls }).Pr.loc().from, "stored", "prayerLoc as «lat,lon»");
    ls = makeLS({ prayerLoc: JSON.stringify({ lat: 95, lon: 31 }) });
    eq(load({ ls }).Pr.loc().from, "default", "a stored place that can't be: Cairo");
    ls = makeLS({ prayerLoc: "{broken" });
    eq(load({ ls }).Pr.loc().from, "default", "a broken prayerLoc: Cairo");
    // the home event (home.json's loc), kept on the tablet for the next start
    ls = makeLS();
    x = load({ ls });
    x.P.emit("home", { t: 1, weather: { now: { t: 20 } } });
    eq(x.Pr.loc().from, "default", "home.json without a place: Cairo");
    x.P.emit("home", { t: 2, loc: { lat: 31.2001, lon: 29.9187 } });
    eq([x.Pr.loc().from, x.Pr.loc().lat], ["home", 31.2001], "home.json's loc is used");
    ok(JSON.parse(ls.getItem("prayerLoc")).lat === 31.2001, "and kept in prayerLoc");
    ok(six(x.Pr.times(at(2026, 12, 19, 12)))[2] !== cairo[2], "the times follow it");
    x.P.emit("home", { t: 3, loc: { lat: "x", lon: 1 } });
    eq(x.Pr.loc().from, "home", "a broken loc later doesn't drop the good one");
    eq(load({ ls }).Pr.loc().from, "stored", "next start: the kept place");
    x = load();
    x.P.emit("home", { weather: { lat: 31.2001, lon: 29.9187, now: {} } });
    eq(x.Pr.loc().from, "home", "home.json's weather.lat / lon");
    x = load();
    x.P.emit("home", { loc: [31.2001, 29.9187] });
    eq(x.Pr.loc().lat, 31.2001, "home.json's loc as [lat, lon]");
    ok(x.Pr.setLoc(30.0444, 31.2357) === true && x.Pr.setLoc(100, 0) === false, "setLoc checks the place");
    // a place where Isha / Fajr never come (far north in June): no crash, those are null, the rest go on
    x = load({ ls: makeLS({ prayerLoc: JSON.stringify({ lat: 64.1, lon: -21.9 }) }) });
    t = x.Pr.times(at(2026, 6, 21, 12));
    ok(t.fajr === null && t.isha === null && t.dhuhr && t.maghrib, "far north in June: no Fajr / Isha, the others are there");
    has(x.Pr.answer({ which: "isha" }, at(2026, 6, 21, 12)), "مش هقدر أحسب العشا", "and she says she can't");
    ok(!!x.Pr.next(at(2026, 6, 21, 12)), "next() still finds one");
    eq(x.P.errors, [], "no plug errors");
  }

  // ---------------------------------------------------------------- 7. the tool prayer_times (through plug.js)
  {
    const { Pr, P } = load();
    let T = at(2026, 12, 19, 14, 0).getTime();
    P.clock = () => new Date(T);
    const decl = P.decls().filter((d) => d.name === "prayer_times")[0];
    ok(!!decl, "prayer_times is one of her tools");
    eq(decl && decl.parameters.properties.which.enum, ["next", "all", "fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha", "hijri"], "which: next, all, the six, hijri");
    eq(decl && decl.parameters.properties.day.enum, ["today", "tomorrow"], "day: today / tomorrow");
    eq(decl && [decl.parameters.type, decl.parameters.properties.which.type], ["OBJECT", "STRING"], "Gemini Live's types");
    has(decl && decl.description, "الهيئة المصرية العامة للمساحة", "the description says how it is computed");
    has(decl && decl.description, "show_screen (prayer)", "and sends «وريني مواعيد الصلاة» to the screen");
    ok(P.has("prayer_times") && !P.isHouse("prayer_times"), "a part's tool, not a house tool");
    const run = async (args) => (await P.run({ name: "prayer_times", args: args, id: "t1" })).result;
    let s = await run({ which: "next" });
    eq(s, "الصلاة الجاية العصر الساعة ٢:٤٠، فاضل عليها ٤٠ دقيقة.", "next at 14:00");
    s = await run({});
    has(s, "٢:٤٠", "no arguments = the next one (mentions ٢:٤٠)");
    s = await run({ which: "all" });
    eq(s, "مواعيد الصلاة النهارده (١٠ رجب ١٤٤٨): الفجر ٥:١٣، الشروق ٦:٤٦، الضهر ١١:٥٢، العصر ٢:٤٠، المغرب ٤:٥٩، العشا ٦:٢٢. الجاية العصر بعد ٤٠ دقيقة.", "all at 14:00");
    s = await run({ which: "dhuhr" });
    eq(s, "الضهر النهارده كان الساعة ١١:٥٢ (من ساعتين و٨ دقايق)، وبكرة الساعة ١١:٥٣.", "a prayer that passed: when it was, and tomorrow's");
    s = await run({ which: "maghrib" });
    eq(s, "المغرب النهارده الساعة ٤:٥٩، يعني بعد ٢ ساعات و٥٩ دقيقة.".replace("٢ ساعات", "ساعتين"), "a prayer still to come: when, and the time left");
    s = await run({ which: "fajr", day: "tomorrow" });
    eq(s, "الفجر بكرة الساعة ٥:١٣.", "tomorrow's Fajr");
    s = await run({ which: "next", day: "tomorrow" });
    has(s, "مواعيد الصلاة بكرة (١١ رجب ١٤٤٨)", "next + tomorrow = tomorrow's list");
    s = await run({ which: "hijri" });
    eq(s, "النهارده ١٠ رجب ١٤٤٨ هجري، يعني السبت ١٩ ديسمبر ٢٠٢٦.", "the Hijri date");
    s = await run({ which: "hijri", day: "tomorrow" });
    has(s, "بكرة ١١ رجب ١٤٤٨ هجري", "tomorrow's Hijri date");
    s = await run({ which: "المغرب" });
    has(s, "المغرب النهارده الساعة ٤:٥٩", "an Arabic name works too");
    s = await run({ which: "zuhr" });
    has(s, "الضهر النهارده", "zuhr = dhuhr");
    s = await run({ which: "whatever" });
    has(s, "الصلاة الجاية", "an unknown which = next");
    s = await run({ which: "sunrise" });
    has(s, "الشروق النهارده كان الساعة ٦:٤٦", "the sunrise");
    T = at(2026, 12, 19, 14, 41).getTime();
    s = await run({ which: "next" });
    eq(s, "دلوقتي وقت صلاة العصر، أذّن الساعة ٢:٤٠. واللي بعدها المغرب الساعة ٤:٥٩.", "next in the calm minutes");
    s = await run({ which: "asr" });
    eq(s, "العصر دلوقتي، أذّن الساعة ٢:٤٠.", "asr in its calm minutes");
    T = at(2026, 12, 19, 19, 0).getTime();
    s = await run({ which: "next" });
    eq(s, "الصلاة الجاية الفجر بكرة الساعة ٥:١٣، فاضل عليها ١٠ ساعات و١٣ دقيقة.", "after Isha: tomorrow's Fajr");
    T = at(2027, 2, 8, 14, 0).getTime();
    s = await run({ which: "all" });
    has(s, "الإمساك", "Ramadan: all says the imsak");
    has(await run({ which: "maghrib" }), "وده ميعاد الفطار", "Ramadan: Maghrib is iftar");
    has(await run({ which: "next" }), "العصر", "Ramadan 14:00: next is Asr");
    has(await run({ which: "hijri" }), "١ رمضان ١٤٤٨", "Ramadan's Hijri date");
    eq(P.errors, [], "no plug errors");
  }

  // ---------------------------------------------------------------- 8. her prompt facts (G4) and the clock line's words
  {
    const ls = makeLS();
    const { Pr, P } = load({ ls });
    let T = at(2026, 12, 19, 14, 0).getTime();
    P.clock = () => new Date(T);
    const f = P.contextFacts();
    eq(f.slice(1), ["النهارده ١٠ رجب ١٤٤٨", "الصلاة الجاية العصر ٢:٤٠"], "facts: hijri (10) then prayer (30), after the time (0)");
    has(f[0], "السبت ١٩ ديسمبر ٢٠٢٦", "plug's own time fact first");
    has(P.contextLine(), "النهارده ١٠ رجب ١٤٤٨، الصلاة الجاية العصر ٢:٤٠. دي معلومة ليكي", "the line at the end of her prompt");
    T = at(2026, 12, 19, 14, 41).getTime(); eq(Pr.factPrayer(), "دلوقتي وقت صلاة العصر (أذّن ٢:٤٠؛ علامة الجامع الصغيرة اللي فوق عينيكي معناها كده، وبتروح بعد ٣ دقايق)", "fact in the calm minutes");
    T = at(2026, 12, 19, 14, 45).getTime(); eq(Pr.factPrayer(), "الصلاة الجاية المغرب ٤:٥٩ (والعصر أذّن من ٥ دقايق؛ علامة الجامع اللي كانت فوق عينيكي كانت عشانه)", "he asks what the sign was right after it went");
    T = at(2026, 12, 19, 17, 1).getTime(); has(Pr.factPrayer(), "علامة الهلال الصغيرة", "Maghrib: the crescent");
    // the sign over her eyes (he said Dec 23 «ليه عاملة شكل هلال والدنيا نهار اصلا»): no crescent in daylight
    eq([[5, 14], [6, 40], [6, 50], [11, 55], [14, 41], [16, 58], [16, 59], [18, 25], [23, 0]].map(([h, m]) => Pr.signOf(at(2026, 12, 19, h, m))), ["moon", "moon", "mosque", "mosque", "mosque", "mosque", "moon", "moon", "moon"], "a crescent only from Maghrib to sunrise");
    T = at(2026, 12, 19, 14, 50).getTime(); eq(Pr.factPrayer(), "الصلاة الجاية المغرب ٤:٥٩ (والعصر أذّن من ١٠ دقايق)", "fact just after a prayer");
    T = at(2026, 12, 19, 19, 0).getTime(); eq(Pr.factPrayer(), "الصلاة الجاية الفجر بكرة ٥:١٣", "fact after Isha");
    T = at(2027, 2, 8, 16, 0).getTime(); has(Pr.factPrayer(), "وده ميعاد الفطار", "Ramadan: Maghrib is iftar");
    // the clock line (English like the clock page; Arabic on request)
    T = at(2026, 12, 19, 14, 0).getTime();
    let L = Pr.clockLine();
    eq([L.text, L.state, L.date, L.what, L.when], ["10 Rajab 1448 · Asr 2:40 PM (in 40 min)", "", "10 Rajab 1448", "Asr 2:40 PM", "in 40 min"], "clock line at 14:00");
    eq(Pr.clockLine(at(2026, 12, 19, 13, 52)).text, "10 Rajab 1448 · Asr 2:40 PM (in 48 min)", "ideas.md's example at 13:52");
    L = Pr.clockLine(at(2026, 12, 19, 14, 31)); eq([L.when, L.state], ["in 9 min", "soon"], "the last 10 min: soon (gold)");
    L = Pr.clockLine(at(2026, 12, 19, 14, 29, 59)); eq(L.state, "", "11 min before: not yet gold");
    L = Pr.clockLine(at(2026, 12, 19, 14, 41)); eq([L.text, L.state], ["10 Rajab 1448 · Asr 2:40 PM (now)", "now"], "the calm minutes: now");
    L = Pr.clockLine(at(2026, 12, 19, 19, 0)); eq(L.text, "10 Rajab 1448 · Fajr 5:13 AM (in 10 h)", "after Isha (10 h or more: hours only, the line stays short)");
    L = Pr.clockLine(at(2026, 12, 19, 16, 0)); eq(L.when, "in 59 min", "an hour less a minute");
    L = Pr.clockLine(at(2026, 12, 19, 15, 59)); eq(L.when, "in 1 h", "an hour");
    ls.setItem("prayerLineLang", "ar");
    L = Pr.clockLine(at(2026, 12, 19, 14, 0)); eq([L.text, L.lang], ["١٠ رجب ١٤٤٨ · العصر ٢:٤٠ (فاضل ٤٠ دقيقة)", "ar"], "the line in Arabic on request");
    ls.removeItem("prayerLineLang");
    // the time left in Egyptian words
    const W = (m) => Pr.left(m * 60000);
    eq([W(0), W(0.5), W(1), W(2), W(3), W(10), W(11), W(15), W(30), W(45), W(59)],
      ["أقل من دقيقة", "دقيقة", "دقيقة", "دقيقتين", "٣ دقايق", "١٠ دقايق", "١١ دقيقة", "ربع ساعة", "نص ساعة", "٤٥ دقيقة", "٥٩ دقيقة"], "minutes in words");
    eq([W(60), W(61), W(62), W(65), W(75), W(90), W(120), W(125), W(135), W(180), W(600), W(660), W(673)],
      ["ساعة", "ساعة ودقيقة", "ساعة ودقيقتين", "ساعة و٥ دقايق", "ساعة وربع", "ساعة ونص", "ساعتين", "ساعتين و٥ دقايق", "ساعتين وربع", "٣ ساعات", "١٠ ساعات", "١١ ساعة", "١١ ساعة و١٣ دقيقة"], "hours in words");
    eq([Pr.leftEn(30000), Pr.leftEn(60000 * 48), Pr.leftEn(60000 * 60), Pr.leftEn(60000 * 125), Pr.leftEn(60000 * 673)], ["1 min", "48 min", "1 h", "2 h 5 min", "11 h"], "English spans");
    eq(Pr.gregorian(at(2026, 12, 19, 12)), "السبت ١٩ ديسمبر ٢٠٢٦", "the Gregorian date in Egyptian");
    eq(P.errors, [], "no plug errors");
  }

  // ---------------------------------------------------------------- 9. the calm minutes' moment (no page: no card, the eyes, the event)
  {
    const calls = [];
    const face = { stub: false, sleeping: false, dozing: false, state: "idle", expression: "neutral", set(n, ms) { calls.push(["set", n, ms]); }, look(x, y, ms) { calls.push(["look", x, y, ms]); } };
    const { Pr, P } = load({ face });
    let T = at(2026, 12, 19, 14, 39).getTime();
    P.clock = () => new Date(T);
    const got = [];
    P.on("prayer", (e) => got.push([e.key, e.name, hm(e.at), hm(e.until)]));
    P.emit("minute", { now: new Date(T) });
    eq([Pr.state().moment, got.length, calls.length], ["", 0, 0], "14:39: nothing");
    T = at(2026, 12, 19, 14, 40, 1).getTime(); P.emit("minute", { now: new Date(T) });
    eq(Pr.state().moment, "2026-12-19:asr", "14:40: Asr's calm minutes start");
    eq(got, [["asr", "العصر", "14:40", "14:43"]], "the 'prayer' event for other parts");
    eq(calls[0], ["set", "pleased", 9000], "calm eyes (pleased)");
    eq(calls[1] && calls[1][0], "look", "and a soft look down");
    T = at(2026, 12, 19, 14, 41, 1).getTime(); P.emit("minute", { now: new Date(T) });
    eq([got.length, calls.length], [1, 2], "14:41: nothing again (once per prayer)");
    T = at(2026, 12, 19, 14, 43, 0).getTime(); P.emit("minute", { now: new Date(T) });
    eq(Pr.state().moment, "", "14:43: over");
    // she's asleep: never woken by it
    face.sleeping = true; face.state = "asleep";
    T = at(2026, 12, 19, 16, 59, 0).getTime(); P.emit("minute", { now: new Date(T) });
    eq([Pr.state().moment, calls.length, got.length], ["2026-12-19:maghrib", 2, 2], "Maghrib while she sleeps: the event, but her eyes stay shut");
    // in a talk (plug.open()): her eyes are busy talking
    face.sleeping = false; face.state = "speaking";
    T = at(2026, 12, 19, 18, 22, 0).getTime(); P.emit("minute", { now: new Date(T) });
    eq([Pr.state().moment, calls.length], ["2026-12-19:isha", 2], "Isha while she talks: no change to her eyes");
    eq(P.errors, [], "no plug errors");
    eq(Pr.state().line, false, "no clock line without a page");
  }

  // ---------------------------------------------------------------- 10. loading: without plug.js, with its stand-in, twice, a broken plug
  {
    const intervals = [];
    let x = load({ plug: false, intervals });
    ok(!!x.Pr && x.Pr.API === 1, "without plug.js: window.Prayer is there");
    eq(six(x.Pr.times(at(2026, 12, 19, 12))), ["05:13", "06:46", "11:52", "14:40", "16:59", "18:22"], "and computes");
    eq(intervals, [20000], "its own 20 s interval only then");
    eq(x.Pr.state().selfTimer, true, "state says so");
    const intervals2 = [];
    x = load({ plug: "stub", intervals: intervals2 });
    ok(!!x.Pr && x.Pr.hijri(at(2026, 12, 19, 9)).d === 10, "with plug's stand-in: works");
    eq(intervals2, [20000], "the stand-in has no minute: its own interval");
    const intervals3 = [];
    x = load({ intervals: intervals3 });
    eq(intervals3, [], "with plug.js: no interval of its own (plug's minute)");
    const first = x.Pr;
    vm.runInContext(SRC, x.win, { filename: "prayer.js" });
    ok(x.win.Prayer === first, "loaded twice: the first stays");
    eq(x.P.decls().filter((d) => d.name === "prayer_times").length, 1, "one tool, once");
    // a plug whose tool() throws: reported, the rest goes on
    const z = (() => {
      const w2 = { window: null };
      w2.window = w2;
      const errs = [];
      w2.console = { log() {}, warn() {}, error() {} };
      w2.setTimeout = setTimeout; w2.clearTimeout = clearTimeout; w2.setInterval = () => 0; w2.clearInterval = () => {};
      w2.localStorage = makeLS();
      w2.FaridaPlug = { API: 1, tool() { throw new Error("boom"); }, err(e, where) { errs.push(where + ": " + e.message); }, now: () => new Date(), ui: (f) => f() };
      vm.createContext(w2);
      vm.runInContext(SRC, w2, { filename: "prayer.js" });
      return { w2, errs };
    })();
    ok(!!z.w2.Prayer && z.w2.Prayer.next(at(2026, 12, 19, 14)).key === "asr", "a broken plug: Prayer still works");
    eq(z.errs, ["prayer load: boom"], "and the failure is reported through FaridaPlug.err");
    // no localStorage at all
    const w3 = { console: { log() {}, warn() {}, error() {} }, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {} };
    w3.window = w3;
    Object.defineProperty(w3, "localStorage", { get() { throw new Error("SecurityError"); } });
    vm.createContext(w3);
    vm.runInContext(SRC, w3, { filename: "prayer.js" });
    ok(w3.Prayer && w3.Prayer.loc().from === "default" && w3.Prayer.adjust() === 0, "localStorage that throws: Cairo, no adjustment");
  }

  eq(ctxErrors, [], "nothing on the context's console");
  console.log(passes + " checks" + (fails ? ", " + fails + " FAILED" : ""));
  if (fails) { console.log("FAILED"); process.exit(1); }
  console.log("no errors");
}

main().catch((e) => { console.log("FAIL (threw): " + (e && e.stack || e)); process.exit(1); });
