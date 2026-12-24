// busy.js (build 76, Dec 23 «ولما نناديها متردش او تتاخر فالرد»): WHO KEEPS HER PAGE BUSY. Her ears, her answers and her voice live in one page: what
// holds it holds them all, and this tablet can't be watched from outside (no adb, no inspector). Every repeating timer is started through here and
// remembers the line that started it; while the house asks (`house farida selftest still`, selftest.js) the time of each is added up, with the frames,
// the one-shot timers and the messages that come in meanwhile, beside what Android's WebView itself calls a long task. The rest of the time it only
// passes them on. First of all her files (the timers of the others go through it).
(function () {
  "use strict";
  const si = window.setInterval; let on = false, by = {}, ran = [], long = [], obs = null, undo = [], t0 = 0;
  /** the line of hers that asked, n calls up: «faces:1086» */
  const site = (n) => { try { const m = (String(new Error().stack).split("\n")[n] || "").match(/([\w-]+)\.(?:js|html)[^:]*:(\d+)/); return m ? m[1] + ":" + m[2] : "?"; } catch (e) { return "?"; } };
  function add(k, a, ms) { const x = by[k] || (by[k] = [0, 0, 0]); x[0]++; x[1] += ms; if (ms > x[2]) x[2] = ms; if (ms > 4 && ran.length < 6000) ran.push([a, a + ms]); }
  // build 94 (Dec 24: «stall-1350» in a talk, and nothing said what it was): what held the page for more than 90 ms is remembered a moment, by its name; near() = the biggest of a stretch
  const HELD = 90, held = [], hold = (k, a, ms) => { held.push([k, a, ms]); if (held.length > 12) held.shift(); };
  const timed = (k, f) => function () { const a = performance.now(); try { return f.apply(this, arguments); } finally { const ms = performance.now() - a; if (on) add(k, a, ms); if (ms > HELD) hold(k, a, ms); } };
  window.setInterval = function (f) { if (typeof f === "function") arguments[0] = timed("i " + site(3), f); return si.apply(window, arguments); };
  // her frames too, each loop named once (the line that asked for it)
  const raf0 = window.requestAnimationFrame, loops = new WeakMap(); let named = 0;
  if (raf0) window.requestAnimationFrame = function (f) { if (typeof f !== "function") return raf0.apply(window, arguments); let g = loops.get(f); if (!g) { if (named >= 300) return raf0.call(window, f); named++; g = timed("f " + site(3), f); loops.set(f, g); } return raf0.call(window, g); };
  let tasks = null; try { tasks = new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.duration > HELD) hold("page", e.startTime, e.duration); }); tasks.observe({ entryTypes: ["longtask"] }); } catch (e) { tasks = null; }
  /** from … to (performance.now): «faces-1086» (hers), «page» (a long task that none of these names explains), "" (the page itself was free: the tablet was busy) */
  function near(from, to) {
    if (tasks) try { for (const e of tasks.takeRecords()) if (e.duration > HELD) hold("page", e.startTime, e.duration); } catch (e) {}
    let best = "", most = 0; for (const [k, a, ms] of held) { const c = Math.min(to, a + ms) - Math.max(from, a); if (c > (k === "page" ? most * 1.6 : most / 1.6) && c > HELD * .7) { best = k; most = c; } }
    return best && most > (to - from) * .35 ? best.replace(/^\w /, "").replace(/[^\w.-]+/g, "-").slice(0, 24) : "";
  }
  /** more: [[object, "onmessage", its name], …] = handlers timed meanwhile */
  function start(more) {
    if (on) return false; on = true; by = {}; ran = []; long = []; t0 = performance.now();
    const st = window.setTimeout;
    window.setTimeout = function (f) { if (typeof f === "function") arguments[0] = timed("t " + site(3), f); return st.apply(window, arguments); };
    undo = [() => { window.setTimeout = st; }];
    for (const [o, key, name] of (more || []).concat([[window, "__nasCb", "nas"]])) if (o && typeof o[key] === "function") { const f = o[key], g = timed("m " + name, f); o[key] = g; undo.push(() => { if (o[key] === g) o[key] = f; }); }
    try { obs = new PerformanceObserver((l) => { for (const e of l.getEntries()) long.push([e.startTime, e.duration]); }); obs.observe({ entryTypes: ["longtask"] }); } catch (e) { obs = null; }
    return true;
  }
  /** → {ms, long: [n, ms, the longest] tasks over 50 ms, not: the same for what nothing of hers explains (drawing, memory, a promise's turn), by: [[line, times, ms, the longest] …]} */
  function stop(top) {
    if (!on) return null; on = false; for (const f of undo) try { f(); } catch (e) {} undo = [];
    if (obs) { try { for (const e of obs.takeRecords()) long.push([e.startTime, e.duration]); obs.disconnect(); } catch (e) {} }
    const sum = (l) => [l.length, Math.round(l.reduce((a, x) => a + x, 0)), Math.round(l.reduce((a, x) => Math.max(a, x), 0))], not = [];
    for (const [a, d] of long) { let c = 0; for (const [x, y] of ran) c += Math.max(0, Math.min(y, a + d) - Math.max(x, a)); if (d - c > d / 2) not.push(d - c); }
    return { ms: Math.round(performance.now() - t0), long: obs ? sum(long.map((x) => x[1])) : null, not: obs ? sum(not) : null,
      by: Object.keys(by).map((k) => [k, by[k][0], Math.round(by[k][1]), Math.round(by[k][2])]).sort((a, b) => b[2] - a[2]).slice(0, top || 14) };
  }
  window.Busy = { start, stop, near, hold, get on() { return on; } };
})();
