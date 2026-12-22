// Farida night 1 (Dec 21, his ask «ركز علي التفاعل علي الشاشه … استغلال ال resources المحليه للتابلت»): a song in the
// room = she dances: her eyes bob on its beat. Looks only (no sound), on the tablet only (nothing leaves it).
// How: the mic's level per 20 ms frame (ears.js) → a log envelope → onsets (the rise over the last 60 ms) → every
// second, the autocorrelation of the last 8 s of onsets over 60–176 BPM (Scheirer 1998, Ellis 2007 "Beat tracking by
// dynamic programming": the tempo is the strongest self-similar lag). Speech and TV talk have rises too, but not at one
// steady lag, so they score low; a beat scores high at its lag and again at twice it. Phase = the offset whose beats
// land on the most onsets. Pure core (Beat.core) for node tests; the page part listens to Ears.
(function (root) {
  "use strict";
  const FPS = 50, WIN = 8 * FPS, LAG0 = 17, LAG1 = 50;   // 8 s; lags 0.34–1.0 s

  function core() {
    const env = [], ons = [], lv = [];
    let lastMean = null;
    const c = {
      /** one frame's level (linear rms) */
      push(level) {
        const e = Math.log(Math.max(1e-5, level));
        const k = env.length, m = k >= 3 ? (env[k - 1] + env[k - 2] + env[k - 3]) / 3 : e;
        env.push(e); ons.push(Math.max(0, e - m)); lv.push(level);
        if (env.length > WIN) { env.shift(); ons.shift(); lv.shift(); }
      },
      /** forget the window (her mic was closed / she slept: what's in it is old) */
      reset() { env.length = 0; ons.length = 0; lv.length = 0; },
      /** {score, lag, bpm, phase} over the window, or null when it is not full yet / not loud like a song.
       *  floor = the quiet room's level (linear rms). A song is loud AND full between its beats: a clock's tick or a
       *  beeping device is periodic too, but quiet and empty between (review, night 1) */
      look(floor) {
        const n = ons.length; if (n < WIN) return null;
        const sl = lv.slice().sort((a, b) => a - b), p30 = sl[Math.floor(.3 * n)];
        let lm = 0; for (const v of lv) lm += v; lm /= n;
        if (lm < B.LOUD || p30 < Math.max(.004, (floor || 0) * 2.5)) return null;
        let mean = 0; for (const v of ons) mean += v; mean /= n;
        if (mean < 1e-3) return null;
        const o = ons.map((v) => v - mean);
        let a0 = 0; for (let i = 0; i < n; i++) a0 += o[i] * o[i];
        if (a0 <= 0) return null;
        const ac = (L) => { let s = 0; for (let i = L; i < n; i++) s += o[i] * o[i - L]; return s / a0; };
        let best = -1, lag = 0;
        for (let L = LAG0; L <= LAG1; L++) { const v = ac(L); if (v > best) { best = v; lag = L; } }
        // a beat repeats: the same lag twice over must agree too (a single strong pair of claps does not)
        const twice = lag * 2 < n - FPS ? ac(lag * 2) : best;
        const score = Math.min(best, twice);
        // phase: the offset (in frames, from the window's end backwards) whose beats sit on the most onset
        let ph = 0, phv = -1;
        for (let p = 0; p < lag; p++) { let s = 0; for (let i = n - 1 - p; i >= 0; i -= lag) s += ons[i]; if (s > phv) { phv = s; ph = p; } }
        lastMean = mean;
        return { score: Math.round(score * 1000) / 1000, lag, bpm: Math.round(60 * FPS / lag), phase: ph };
      },
      get n() { return ons.length; },
      get mean() { return lastMean; },
    };
    return c;
  }

  const B = { core, FPS, WIN, LINE: .3, LOUD: .012, on: false, bpm: 0, n: 0, last: null, log: [] };
  if (typeof module !== "undefined" && module.exports) { module.exports = B; return; }
  root.Beat = B;

  // ---- the page: Ears' frames in, her dance out
  const c = core();
  let goodFor = 0, badFor = 0, beatT = null, danceUntil = 0, restUntil = 0, side = 1, lastN = -1, quiet = null;
  const DANCE_MS = 45000, REST_MS = 5 * 60000;
  const may = () => {
    const F = window.Face; if (!F || !F.full || F.sleeping || F.dozing || window.FaridaAsleep) return false;
    const T = window.Talk && Talk.S; if (T && T.state && T.state !== "idle") return false;   // never while she talks
    if (window.Draw && Draw.busy) return false;
    if (window.Ears && Ears.muted) return false;   // his tap closed her mic: she isn't listening, so no dance
    return true;
  };
  function stop(why) {
    if (!B.on) return; B.on = false; clearTimeout(beatT); beatT = null; restUntil = Date.now() + REST_MS;
    try { if (!Face.sleeping && !Face.dozing && !window.FaridaAsleep) Face.look(0, 0, 400); } catch (e) {}   // safety review: no eye move into her sleep
    B.log.push("stop " + why); if (B.log.length > 20) B.log.shift();
  }
  function tick() {
    if (!B.on) return;
    if (Date.now() > danceUntil || !may()) { stop(Date.now() > danceUntil ? "enough" : "busy"); return; }
    try { Face.bounce(); side = -side; Face.look(side * .35, -.1, Math.round(B.lagMs * .9)); } catch (e) {}
    beatT = setTimeout(tick, B.lagMs);
  }
  const aim = (r) => { clearTimeout(beatT); beatT = setTimeout(tick, Math.max(30, ((r.lag - r.phase) % r.lag) * 1000 / FPS)); };
  function start(r) {
    B.on = true; B.n++; B.bpm = r.bpm; B.lagMs = r.lag * 1000 / FPS; danceUntil = Date.now() + DANCE_MS;
    B.log.push("dance " + r.bpm + " bpm " + r.score); if (B.log.length > 20) B.log.shift();
    try { Face.set("happy", 2000); window.Fx && Fx.play("music", { why: "beat" }); } catch (e) {}
    aim(r);   // the next beat: the phase counts frames back from now
  }
  function every() {
    // no new frames (her mic closed, she slept) or she may not dance now: the window is old, start again
    const E = window.Ears, n = E ? E.n : 0;
    if (n === lastN || !may()) { c.reset(); goodFor = 0; lastN = n; if (B.on && !may()) stop("busy"); return; }
    lastN = n;
    if (E && isFinite(E.floorDb)) { const f = Math.pow(10, E.floorDb / 20); quiet = quiet == null ? f : Math.min(f, quiet * 1.005); }   // the quiet room, creeping up slowly
    const r = c.look(quiet); B.last = r;
    if (!r) { goodFor = 0; if (B.on && ++badFor >= 3) stop("quiet"); return; }
    if (r.score >= B.LINE) { goodFor++; badFor = 0; } else { goodFor = 0; badFor++; }
    if (B.on) { if (badFor >= 4) stop("no beat"); else if (r.score >= B.LINE) { B.bpm = r.bpm; B.lagMs = r.lag * 1000 / FPS; aim(r); } return; }   // back on the beat each second
    if (goodFor >= 4 && Date.now() > restUntil && B.enabled !== false && may()) start(r);
  }
  function hook() {
    if (!window.Ears || !Ears.on) { setTimeout(hook, 2000); return; }
    Ears.on("frame", () => { if (Ears.state === "on") c.push(Ears.level || 0); });
    setInterval(every, 1000);
  }
  B.stop = stop; B._c = c; B._every = every;
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", hook); else hook();
})(typeof window !== "undefined" ? window : this);
