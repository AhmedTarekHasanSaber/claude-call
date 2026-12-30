// Farida night 1 (Dec 21, his ask «ركز علي التفاعل علي الشاشه … استغلال ال resources المحليه للتابلت»): a song in the
// room = she dances. Looks only (no sound), on the tablet only (nothing leaves it).
// Build 163 (Dec 30, he said «فريدة لما بتسمع أغنية مش بترقص عليها»): measured on real recordings at the level of a song
// in a room: the old one never danced (it asked for −38 dB after the noise filter, which takes music for noise) and an
// Arabic or a children's song never had a beat for it even when loud. Now:
//  - it hears the microphone BEFORE the noise filter, in four bands (ears.js «bands»), each 20 ms: a drum rises in all;
//  - the rises (dB over the last 60 ms, less their own half second round) go into an autocorrelation that fades over
//    14 s: what repeats stays and grows, what doesn't washes out. The beat = the lag whose 1, 2, 3 and 4 times agree
//    (Scheirer 1998, Ellis 2007), and the score = how far it stands over the usual lag;
//  - talk has holes (≥ 31 % of the time far under its mean), a song doesn't.
// THE LINE (.2) IS SET BY WHAT SHE MUST NEVER DANCE TO: 55 recitations of the Quran and calls to prayer (long
// steady notes, like a song in all but a beat): none of them held it for five looks, nor did talk. A song with no clear beat
// stays under it too: that is the price. Lowering it needs those recordings again.
(function (root) {
  "use strict";
  const FPS = 50, WIN = 10 * FPS, LAG0 = 17, LAG1 = 50, ML = 4 * LAG1 + 2, HALF = 25, TAU = 14 * FPS, FADE = 1 - 1 / TAU;   // lags 0.34–1.0 s = 176–60 a minute

  function core() {
    const NB = 4, DEAD = 1, floor = [null, null, null, null], hist = [];             // hist: the last 3 frames, dB by band; DEAD: a voice that trembles rises 1 dB, a drum many
    const R = new Float64Array(ML + 1), s = new Float64Array(WIN + ML + 8);   // s: the detrended rises (a ring)
    const raw = new Float64Array(2 * HALF + 3), lv = new Float64Array(WIN);   // the rises as they come; the level (rms)
    let n = 0, sn = 0, on1 = 0, on2 = 0, sum = 0, quiet = null, qs = 0, qn = 0;
    const RN = raw.length, SN = s.length;
    const c = {
      /** one 20 ms frame: the mean square in each of the four bands (or one number: everything together) */
      push(p) {
        const q = typeof p === "number" ? [p, p, p, p] : p, db = []; let tot = 0, o = 0;
        for (let k = 0; k < NB; k++) {
          const v = q[k] > 0 && q[k] < Infinity ? q[k] : 0; tot += v;
          const d = 10 * Math.log10(v + 1e-10); if (d > -90) floor[k] = floor[k] === null ? d : Math.min(d, floor[k] + .0005); db.push(d);
        }
        if (typeof p === "number") tot /= NB;
        qs += tot; if (++qn === HALF) { const lo = 10 * Math.log10(qs / HALF + 1e-10); qs = qn = 0; if (lo > -90) quiet = quiet === null ? lo : Math.min(lo, quiet + .0005 * HALF); }   // the quiet room, half a second at a time (one empty frame is not a quiet room), creeping up slowly
        if (hist.length === 3) for (let k = 0; k < NB; k++) {
          const f = Math.max(-75, (floor[k] === null ? -90 : floor[k]) + 6), G = (x) => Math.max(x, f);
          o += Math.min(12, Math.max(0, G(db[k]) - (G(hist[0][k]) + G(hist[1][k]) + G(hist[2][k])) / 3 - DEAD));
        }
        hist.push(db); if (hist.length > 3) hist.shift();
        lv[n % WIN] = Math.sqrt(tot);
        // smoothed over 3 frames, then less its own mean over ±0.5 s: ready half a second late
        const sm = (on2 + 2 * on1 + o) / 4; on2 = on1; on1 = o;
        sum += sm - (n >= RN ? raw[n % RN] : 0); raw[n % RN] = sm; n++;
        if (n < RN) return;
        const d = raw[(n - 1 - HALF) % RN] - sum / RN;
        s[sn % SN] = d; const m = Math.min(ML, sn);
        for (let L = 0; L <= ML; L++) R[L] = R[L] * FADE + (L <= m ? d * s[(sn - L) % SN] : 0);
        sn++;
      },
      /** forget it all (her mic was closed / she slept: what's in it is old); the quiet room is kept */
      reset() { n = sn = 0; on1 = on2 = sum = 0; hist.length = 0; R.fill(0); s.fill(0); raw.fill(0); },
      /** {score, low, up, lag, bpm, phase} or null (too early: 7 s; or nothing over the quiet room).
       *  low = the part of the last 10 s far under its mean, up = dB over the quiet room, full = the same between the
       *  beats (30th percentile: a clock's tick is periodic too, but empty between), fresh = the beat in the last 8 s alone (-1…1), phase = frames since the last beat */
      look() {
        if (sn < 6 * FPS || quiet === null) return null;
        const W = Math.min(n, WIN); let mean = 0, low = 0; for (let i = 0; i < W; i++) mean += lv[i]; mean /= W;
        for (let i = 0; i < W; i++) if (lv[i] < .5 * mean) low++;
        let now = 0; const Q = Math.min(n, 2 * FPS); for (let i = 1; i <= Q; i++) now += lv[(n - i) % WIN]; now /= Q;
        const up = 20 * Math.log10(now + 1e-6) - quiet, z = R[0], sl = Array.from(lv.slice(0, W)).sort((a, b) => a - b), full = 20 * Math.log10(sl[Math.floor(.3 * W)] + 1e-6) - quiet;
        if (!(z > 1e-6)) return null;
        const pk = (L) => Math.max(R[L - 1], R[L], R[L + 1]), all = []; let best = -1e9, lag = LAG0;
        for (let L = LAG0; L <= LAG1; L++) { const v = (R[L] + pk(2 * L) + pk(3 * L) + pk(4 * L)) / (4 * z); all.push(v); if (v > best) { best = v; lag = L; } }
        all.sort((a, b) => a - b);
        let ph = 0, phv = -1e9; const S = Math.min(sn, 8 * FPS);
        for (let p = 0; p < lag; p++) { let t = 0, k = 0; for (let i = p; i < S; i += lag) { t += s[(sn - 1 - i) % SN]; k++; } if (t / k > phv) { phv = t / k; ph = p; } }
        const ac = (L) => { let t = 0, a = 1e-9, b = 1e-9; for (let i = 0; i + L < S; i++) { const x = s[(sn - 1 - i) % SN], y = s[(sn - 1 - i - L) % SN]; t += x * y; a += x * x; b += y * y; } return t / Math.sqrt(a * b); };
        let fresh = -1; for (const m of [1, 2, 4]) for (let e = -1; e <= 1; e++) if (m * lag + e < S / 2) fresh = Math.max(fresh, ac(m * lag + e));
        return { fresh: Math.round(fresh * 100) / 100, score: Math.round((best - all[all.length >> 1]) * 1000) / 1000, low: Math.round(low / W * 100) / 100, up: Math.round(up), full: Math.round(full), lag, bpm: Math.round(60 * FPS / lag),
          phase: (ph + HALF + 1) % lag, secs: Math.floor(n / FPS) };
      },
      get n() { return n; },
    };
    return c;
  }
  const LINE = .2, SURE = .35, HOLES = .31, UP = 8, FRESH = .3;
  /** one look a second: is it a song with a beat? 2 = surely (after 8 s), 1 = yes once it holds (after 12 s), 0 = no */
  const song = (r) => !r || r.low >= HOLES || r.up < UP || r.full < 5 || r.fresh < FRESH ? 0 : r.score >= SURE && r.secs >= 8 ? 2 : r.secs >= 12 && r.score >= LINE ? 1 : 0;
  /** the looks at one core. The beat is remembered 14 s, so what comes right after a song lived on the song's beat: a recitation after a song would have been danced to for up to 41 s (34 of 55).
   *  So the last 8 s alone must still have it (fresh); two looks without = the song is over, all of it is forgotten (now: 8 s at most, never a start) */
  const judge = (c) => { let old = 0; return () => {
    const r = c.look(); old = r && r.secs >= 8 && r.fresh < FRESH ? old + 1 : 0;
    if (old >= 2 && r.score >= LINE * .5) { old = 0; c.reset(); return { r, k: 0, gone: true }; }
    return { r, k: song(r), gone: false };
  }; };

  const B = { core, song, judge, FPS, WIN, LINE, on: false, bpm: 0, n: 0, top: 0, why: "-", last: null, log: [] };
  if (typeof module !== "undefined" && module.exports) { module.exports = B; return; }
  root.Beat = B;

  // ---- the page: the microphone's bands in, her dance out
  const c = core(), seen = judge(c);
  let good = 0, bad = 0, beatT = null, danceUntil = 0, restUntil = 0, step = 0, lastN = -1, still = 0;
  const DANCE_MS = 4 * 60000, REST_MS = 40000;
  const awake = () => { const F = window.Face; return !(!F || !F.full || F.sleeping || F.dozing || window.FaridaAsleep || (window.Ears && Ears.muted)); };   // his tap closed her mic: she isn't listening, so no dance
  const may = () => {
    if (!awake()) return false;
    const T = window.Talk && Talk.S; if (T && T.state && T.state !== "idle") return false;   // never while she talks
    if (window.Prayer && Prayer.quiet && Prayer.quiet()) return false;                        // the call to prayer's minutes: calm, even with a song on the TV
    return !(window.Draw && Draw.busy) && !document.body.classList.contains("meet") && !document.body.classList.contains("door");         // … or something of hers is open
  };
  const note = (x) => { B.log.push(x); if (B.log.length > 20) B.log.shift(); };
  function stop(why) {
    if (!B.on) return; B.on = false; clearTimeout(beatT); beatT = null; B.why = why; restUntil = Date.now() + (why === "enough" ? REST_MS : why === "busy" ? 2500 : 5000); good = 0;
    try { Face.lean(0); Face.shift(0, 0); if (!Face.sleeping && !Face.dozing && !window.FaridaAsleep) Face.look(0, 0, 400); } catch (e) {}   // safety review: no eye move into her sleep
    note("stop " + why);
  }
  // the dance: on every beat (every second one of a fast song) one step of a figure, another figure each 8 steps. Her eyes stay in their place: they lean, hop and slide a little
  const FIG = [
    (k) => { Face.lean(k % 2 ? .15 : -.15, 1500); Face.bounce(); },                                               // from side to side
    (k) => { Face.shift(k % 2 ? .1 : -.1, 0); Face.bounce(); },                                                   // a step here, a step there
    (k) => { Face.bounce(); Face.look([-.4, 0, .4, 0][k % 4], -.15, 600); if (k % 4 === 3) Face.blink(); },       // hops, and a blink on the four
    (k) => { const d = k % 4 < 2 ? 1 : -1; Face.shift(d * .08, k % 2 ? -.05 : .03); Face.lean(d * .1, 1500); },   // a swing, down and up
  ], LOOK = ["happy", "joy", "pleased", "happy"];
  function tick() {
    if (!B.on) return; B.at = Date.now();
    if (Date.now() > danceUntil || !may()) { stop(Date.now() > danceUntil ? "enough" : "busy"); return; }
    try {
      const f = Math.floor(step / 8) % FIG.length;
      if (step % 8 === 0) { if (f !== 0 && f !== 3) Face.lean(0); if (f === 0 || f === 2) Face.shift(0, 0); Face.set(LOOK[f], 8 * B.stepMs + 400); }
      if (step % 16 === 0 && window.Fx) Fx.play("music", { why: "beat" });
      FIG[f](step);
    } catch (e) {}
    step++; beatT = setTimeout(tick, B.stepMs);
  }
  const pace = (r) => { B.bpm = r.bpm; B.stepMs = r.lag * 1000 / FPS * (r.lag < 24 ? 2 : 1); };
  const aim = (r) => { clearTimeout(beatT); const L = r.lag * 1000 / FPS; let w = ((r.lag - r.phase) % r.lag) * 1000 / FPS; while (Date.now() + w - B.at < B.stepMs * .5) w += L; if (B.stepMs > L * 1.5 && Date.now() + w - B.at < L) w += L; beatT = setTimeout(tick, Math.max(20, w)); };   // (never two steps on one beat)
  function start(r) {
    B.on = true; B.n++; B.at = 0; step = 0; bad = 0; B.why = "dance"; danceUntil = Date.now() + DANCE_MS; pace(r);
    note("dance " + r.bpm + " bpm " + r.score); aim(r);   // the next beat: the phase counts frames back from now
  }
  function every() {
    const E = window.Ears, n = E ? E.n : 0;
    if (n === lastN || !awake()) {   // no new frames (her mic closed, another app) or she sleeps: what was heard is old
      if (++still >= 2 || !awake()) { if (c.n) c.reset(); good = 0; if (B.on) stop("busy"); } lastN = n; return;
    }
    still = 0; lastN = n;
    const { r, k, gone } = seen(); B.last = r;
    if (r && r.low < HOLES && r.up >= UP) B.top = Math.max(B.top, Math.round(r.score * 100));
    if (gone) { good = 0; stop("no beat"); return; }
    if (B.on) {
      if (!may()) return stop("busy");
      const over = !r || r.up < UP - 3 || r.low > .5; bad = over || !k ? bad + 1 : 0;
      if (bad >= (over ? 2 : 6)) { stop(over ? "quiet" : "no beat"); if (over) c.reset(); return; }
      if (k && Math.abs(r.lag * 1000 / FPS - B.stepMs / (B.stepMs / (r.lag * 1000 / FPS) > 1.5 ? 2 : 1)) < 90) { pace(r); aim(r); }   // back on the beat each second
      return;
    }
    good = k ? good + k : 0;
    if (good < 5) return;
    if (B.enabled === false) B.why = "off"; else if (!may()) B.why = "busy"; else if (Date.now() < restUntil) B.why = "rest"; else start(r);
  }
  function hook() {
    if (!window.Ears || !Ears.on) { setTimeout(hook, 2000); return; }
    let got = 0;
    Ears.on("bands", (p) => { got = Ears.n; if (Ears.state === "on") c.push(p); });
    Ears.on("frame", () => { if (Ears.state === "on" && Ears.n - got > 100) c.push((Ears.level || 0) * (Ears.level || 0)); });   // an old WebView with no bands: what there is
    setInterval(every, 1000);
  }
  /** he asked her to dance: no rest between two dances (never a lower line: under it some recitations pass) */
  B.ask = () => { restUntil = 0; };
  B.stop = stop; B._c = c; B._every = every;
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", hook); else hook();
})(typeof window !== "undefined" ? window : this);
