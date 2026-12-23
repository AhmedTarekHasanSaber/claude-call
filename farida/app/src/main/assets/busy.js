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
  const timed = (k, f) => function () { if (!on) return f.apply(this, arguments); const a = performance.now(); try { return f.apply(this, arguments); } finally { add(k, a, performance.now() - a); } };
  window.setInterval = function (f) { if (typeof f === "function") arguments[0] = timed("i " + site(3), f); return si.apply(window, arguments); };
  /** more: [[object, "onmessage", its name], …] = handlers timed meanwhile */
  function start(more) {
    if (on) return false; on = true; by = {}; ran = []; long = []; t0 = performance.now();
    const st = window.setTimeout, raf = window.requestAnimationFrame, seen = new WeakMap();
    window.setTimeout = function (f) { if (typeof f === "function") arguments[0] = timed("t " + site(3), f); return st.apply(window, arguments); };
    window.requestAnimationFrame = function (f) { let g = seen.get(f); if (!g) { g = timed("f " + site(3), f); seen.set(f, g); } return raf.call(window, g); };
    undo = [() => { window.setTimeout = st; window.requestAnimationFrame = raf; }];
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
  window.Busy = { start, stop, get on() { return on; } };
})();
