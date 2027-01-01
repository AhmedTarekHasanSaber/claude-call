// Farida 2: her ears (he said Dec 19: «عايزها تسمعني و تتفاعل معايا»). The ONE mic of the page while her app is open
// (senses.js reads its loudness from here instead of opening its own), with the WebView's echo cancellation, noise
// suppression and gain control. Everything stays on the tablet: 20 ms frames (320 samples at 16 kHz, through the
// phone's own clean-up chain GeminiLive.micChain) go into a 15 s ring buffer, and a small energy + zero-crossing VAD
// (design §4) says when someone speaks. talk.js opens a Gemini Live session on that and sends the pre-roll first,
// so the words said before the session was up are not lost. Nothing is sent anywhere from here.
// Build 23 (Dec 20, he said she answers one call in ten, and late): the chain lifts a quiet room by ~23 dB and a loud
// voice by much less, so his voice 16 dB over an office's noise came out ~7.5 dB over it, under the VAD's +9, and his
// call opened no burst. The mic's level BEFORE the chain now rides beside every frame (the same tap, a second input;
// never a second capture of the mic) with its own slow floor (Ears.rawDb, rawFloor, near), and a burst also starts on
// it. The ring holds 15 s (8 s were gone before a slow check came back), and a sample that isn't a number is silence
// (one NaN made the VAD's floor NaN for good: she was deaf until a reload).
(function () {
  "use strict";
  const RATE = 16000, FRAME = 320, RING = 750;   // 20 ms frames, 15 s
  // build 23: a burst on the level before the chain = 12 dB over its own floor on 8 of the last 10 frames, never under
  // -68 dBFS (a mic that gave digital zeros has a floor of -100: its faintest hiss is no voice); near = 15 dB over
  const RAW_UP = 12, RAW_MIN = -68, NEAR_UP = 15;
  const ring = new Array(RING);                  // Int16Array frames; frame #n lives at n % RING
  const rawPw = new Float32Array(RING).fill(-1); // frame #n's mean square before the chain, at n % RING (-1 = not known)
  const postLv = new Float32Array(RING).fill(-100);   // frame #n's level after the chain (dB), at n % RING (Dec 22, turn.js)
  const subs = { start: [], end: [], frame: [], bands: [] };
  let acc = new Float32Array(0), rs = { rate: RATE, pos: 0, tail: 0, lp: null };   // the frames being cut, the resampler
  let rawNext = 0, srcGen = 0, srcN = 0, pushWin = null;   // the frame the next pre-chain level is for; this mic's start
  const vad = { floor: null, hist: [], rfloor: null, rhist: [], lastRaw: -1, lastRawN: -9, speech: false, startN: 0, lastSpeechN: 0, by: { post: 0, raw: 0 } };

  const Ears = window.Ears = { muted: false, mutedDrop: 0,
    state: "off",          // off | on | no (<reason>)
    n: 0,                  // frames heard so far (the next frame's number)
    RING,                  // frames the ring holds (750 = 15 s)
    level: 0, floor: .01,  // linear rms of the last frame / the room's hum (for senses.js)
    db: -100, floorDb: -60,
    rawFloor: null,        // build 23: the room's hum BEFORE the chain (dBFS; null until that level comes)
    rawTap: "",            // how it comes: worklet | script | same (no chain: one signal) | push | "" (it doesn't)
    bad: 0,                // samples that weren't numbers (heard as silence)
    speaking: false, lastSpeech: 0, boost: 0,   // boost: extra dB needed while she talks (her own voice in the room)
    on(evt, fn) { (subs[evt] || []).push(fn); },
    /** frames [from, to) joined (clamped to what the ring still holds) */
    frames(from, to) {
      from = Math.max(from, Ears.n - RING + 1, 0); to = Math.min(to == null ? Ears.n : to, Ears.n);
      if (to <= from) return new Int16Array(0);
      const out = new Int16Array((to - from) * FRAME);
      for (let i = from; i < to; i++) out.set(ring[i % RING], (i - from) * FRAME);
      return out;
    },
    oldest() { return Math.max(0, Ears.n - RING + 1); },
    /** build 23: the mean level (dBFS, of the mean power) of frames [from, to) BEFORE the clean-up chain, over those
     *  whose level is known (clamped to the ring); null when none is */
    rawDb(from, to) {
      // (levels may come a few frames before their frames: the oldest slots already hold those newer levels)
      from = Math.max(Math.floor(from) || 0, Ears.oldest(), rawNext - RING + 1);
      to = Math.min(to == null ? Ears.n : Math.floor(to), Ears.n, rawNext);
      let s = 0, k = 0;
      for (let i = from; i < to; i++) { const p = rawPw[i % RING]; if (p >= 0) { s += p; k++; } }
      return k ? 10 * Math.log10(Math.max(s / k, 1e-10)) : null;
    },
    /** Dec 22 (turn.js): the level of every frame [from, to), one number per frame (dB; null = not known or out of the
     *  ring). kind "raw" = before the chain (he and a TV stay as far apart as they are in the room), else after it */
    levels(from, to, kind) {
      from = Math.floor(from) || 0; to = to == null ? Ears.n : Math.floor(to);
      const out = [], old = Ears.oldest(), raw = kind === "raw";
      for (let i = from; i < to; i++) {
        if (i < old || i >= Ears.n) { out.push(null); continue; }
        if (!raw) { out.push(postLv[i % RING]); continue; }
        const p = i < rawNext && i > rawNext - RING ? rawPw[i % RING] : -1; out.push(p >= 0 ? dB(p) : null);
      }
      return out;
    },
    /** which of the two a turn is judged by: before the chain while it comes (the last 0.6 s nearly all known) */
    levelKind() { const l = Ears.levels(Ears.n - 30, Ears.n, "raw"); let k = 0; for (const x of l) if (x !== null) k++; return k >= 24 ? "raw" : "post"; },
    /** a voice near her: frames [from, to) 15 dB or more over the room before the chain (false while that isn't known) */
    near(from, to) { const d = Ears.rawDb(from, to); return d !== null && Ears.rawFloor !== null && d >= Ears.rawFloor + NEAR_UP; },
    /** her ears in numbers (her heartbeat, tests): the VAD's floor and the pre-chain one (dB), how the pre-chain level
     *  comes, the bursts the VAD opened and those only the pre-chain level opened, the samples that weren't numbers */
    stats() {
      return { vf: Math.round(Ears.floorDb), rf: Ears.rawFloor === null ? null : Math.round(Ears.rawFloor), raw: Ears.rawTap || "-",
        post: vad.by.post, rawOnly: vad.by.raw, bad: Ears.bad };
    },
    /** test / fallback hook: Float32 samples at `rate` go through the same path as the mic. raw = the same moment before
     *  the chain: left out = the samples themselves (nothing in between), null = not known */
    push(samples, rate, raw) {
      rate = rate > 0 ? +rate : RATE;
      if (!pushWin || pushWin.rate !== rate || Ears.rawTap !== "push") { restart(rate); pushWin = windower(rate); Ears.rawTap = "push"; }
      rawIn(pushWin.take(samples.length, raw === undefined ? samples : raw));
      feed(samples, rate);
    },
    start,
    /** tests only: the VAD's inner state (a floor can be spoiled on purpose) and where the pre-chain levels are */
    _t: () => ({ vad, rawNext, pos: rs.pos, gen: srcGen, worklet: WORKLET }),
  };

  function emit(evt, a) { for (const f of subs[evt]) { try { f(a); } catch (e) { console.warn("ears " + evt, e); } } }
  // a warning for her report: added after what is there (build8_ui reads «16k…» first), each once
  function warn(m) { const w = Ears.why || ""; if (w.indexOf(m) < 0) Ears.why = w ? w + "; " + m : m; }

  // a new source (the mic opened again, another rate, the test hook): the frames being cut and the resampler start
  // afresh, and the next pre-chain level belongs to the next frame
  function restart(rate) {
    srcGen++; acc = new Float32Array(0); rs = { rate: rate, pos: 0, tail: 0, lp: null };
    rawNext = Ears.n; srcN = Ears.n;
  }

  // the level before the chain, per 20 ms of the source's own samples (mean square; -1 = not known). Its windows end
  // where a 16 kHz frame ends after the resampler (it needs one sample more than half the step), so window k is frame k.
  // The same code runs inside the worklet (its text goes there), so it uses nothing from outside.
  function windower(rate) {
    const W = rate / 50, lag = Math.max(0, Math.ceil(rate / 16000) - 2);
    let edge = W - lag, c = 0, s = 0, m = 0, unk = false;
    return {
      rate: rate,
      take(len, raw) {
        const out = [];
        for (let i = 0; i < len; i++) {
          let v = raw && i < raw.length ? raw[i] : NaN;
          if (!raw || i >= raw.length) unk = true; else if (!(v > -Infinity && v < Infinity)) v = 0;
          if (!unk) { s += v * v; m++; }
          c++;
          if (c >= edge) { out.push(unk || !m ? -1 : s / m); s = 0; m = 0; unk = false; edge += W; }
        }
        return out;
      },
    };
  }

  /** build 161 (beat.js): the same microphone before the chain in four bands (under 250 Hz, to 700, to 2200, over), the mean square of each 20 ms: a drum rises in all of them
   *  at once. A second-order filter at each edge; it runs inside the worklet too (its text goes there), so nothing from outside */
  function bander(rate) {
    const W = rate / 50, F = [], out4 = [0, 0, 0, 0]; let c = 0, edge = W;
    const mk = (hp, f) => { const w = 2 * Math.PI * f / rate, cs = Math.cos(w), al = Math.sin(w) / 1.414, a0 = 1 + al, b1 = (hp ? -(1 + cs) : 1 - cs) / a0; return [Math.abs(b1) / 2, b1, -2 * cs / a0, (1 - al) / a0, 0, 0]; };
    for (const e of [[0, 250], [250, 700], [700, 2200], [2200, 0]]) F.push([e[0] ? mk(true, e[0]) : null, e[1] ? mk(false, e[1]) : null].filter(Boolean));
    return (raw) => {
      const out = [];
      for (let i = 0; i < raw.length; i++) {
        let x = raw[i]; if (!(x > -4 && x < 4)) x = 0;
        for (let k = 0; k < 4; k++) { let v = x; for (const f of F[k]) { const o = f[0] * v + f[4]; f[4] = f[1] * v - f[2] * o + f[5]; f[5] = f[0] * v - f[3] * o; v = o; } out4[k] += v * v; }
        if (++c >= edge) { out.push(out4.map((v) => v / W)); out4.fill(0); edge += W; if (c > 1e8) { c = 0; edge = W; } }
      }
      return out;
    };
  }
  const bandsIn = (l) => { for (let i = 0; i < l.length; i++) emit("bands", l[i]); };

  // pre-chain levels come in order, one per frame from rawNext on; far from the frames (a source that stalled or ran
  // ahead) = they start again at the next frame, and what was skipped is «not known»
  function rawIn(levels) {
    for (let k = 0; k < levels.length; k++) {
      if (rawNext < Ears.n - 50) { for (let i = Math.max(rawNext, Ears.n - RING); i < Ears.n; i++) rawPw[i % RING] = -1; rawNext = Ears.n; }
      else if (rawNext > Ears.n + 50) rawNext = Ears.n;
      const p = levels[k];
      rawPw[rawNext % RING] = p >= 0 && p < Infinity ? p : -1; rawNext++;
    }
  }

  // a sample that isn't a number is silence (said once in her report)
  function clean(x) {
    let y = null;
    for (let i = 0; i < x.length; i++) {
      const v = x[i];
      if (!(v > -Infinity && v < Infinity)) {
        if (!y) y = Float32Array.from(x);
        y[i] = 0; Ears.bad++;
        if (Ears.bad === 1) { try { window.FaridaDiag && FaridaDiag.add("ears", "the mic gave samples that are not numbers"); } catch (e) {} }
      }
    }
    return y || x;
  }

  // before going down to 16 kHz: a 4th-order low-pass at 7.2 kHz (two biquads), so a 12 kHz hiss doesn't fold into the
  // voice's band. Its state is checked: one bad number must not stay in it.
  function lowpass(x, rate) {
    if (!rs.lp) {
      rs.lp = [0.5412, 1.3066].map((q) => {
        const w = 2 * Math.PI * 7200 / rate, cs = Math.cos(w), al = Math.sin(w) / (2 * q), a0 = 1 + al;
        return { b0: (1 - cs) / 2 / a0, b1: (1 - cs) / a0, b2: (1 - cs) / 2 / a0, a1: -2 * cs / a0, a2: (1 - al) / a0, z1: 0, z2: 0 };
      });
    }
    const y = new Float32Array(x.length);
    for (let i = 0; i < x.length; i++) {
      let v = x[i];
      for (const f of rs.lp) { const o = f.b0 * v + f.z1; f.z1 = f.b1 * v - f.a1 * o + f.z2; f.z2 = f.b2 * v - f.a2 * o; v = o; }
      y[i] = v;
    }
    for (const f of rs.lp) {
      if (!(Math.abs(f.z1) < 1e6 && Math.abs(f.z2) < 1e6)) { f.z1 = 0; f.z2 = 0; }
      if (Math.abs(f.z1) < 1e-25) f.z1 = 0; if (Math.abs(f.z2) < 1e-25) f.z2 = 0;
    }
    return y;
  }

  // the mic's samples (any rate) → 16 kHz 20 ms frames (a linear resampler: the Huawei WebView may refuse 16 kHz).
  // A point between two chunks takes the previous chunk's last sample (it read x[-1] = NaN before build 23).
  function feed(x, rate) {
    if (window.FaridaAsleep) return;   // 22.5: his power press: her ears hear nothing until the screen is on
    if (Ears.muted) { Ears.mutedDrop++; return; }   // 24.16: his tap on the mic chip: nothing heard at all
    if (rate !== rs.rate) restart(rate);
    let y = clean(x);
    if (rate !== RATE && y.length) {
      if (rate > RATE) y = lowpass(y, rate);
      const step = rate / RATE, L = y.length;
      let p = rs.pos;
      const out = new Float32Array(Math.max(0, Math.ceil((L - 1 - p) / step)) + 1);
      let k = 0;
      while (p < L - 1) {
        const i = Math.floor(p), f = p - i, a = i < 0 ? rs.tail : y[i];
        out[k++] = a * (1 - f) + y[i + 1] * f; p += step;
      }
      rs.pos = p - L; rs.tail = y[L - 1];
      y = out.subarray(0, k);
    }
    const all = new Float32Array(acc.length + y.length); all.set(acc); all.set(y, acc.length);
    let o = 0;
    while (all.length - o >= FRAME) { frame(all.subarray(o, o + FRAME)); o += FRAME; }
    acc = all.slice(o);
  }

  const dB = (p) => 10 * Math.log10(Math.max(p, 1e-10));
  function frame(f) {
    const tst = Ears.test; if (tst) f = tst(FRAME);   // selftest.js: a made-up sentence instead of the mic; nothing of the room is heard meanwhile
    const pcm = new Int16Array(FRAME);
    let sq = 0, zc = 0, prev = 0;
    for (let i = 0; i < FRAME; i++) {
      const v = f[i], s = v > 1 ? 1 : v < -1 ? -1 : v === v ? v : 0;
      pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff; sq += s * s;
      if (i && (s >= 0) !== (prev >= 0)) zc++; prev = s;
    }
    const n = Ears.n; if (tst) rawPw[n % RING] = sq / FRAME;
    ring[n % RING] = pcm; Ears.n = n + 1; if (!tst) Zero.frame(sq);
    const rms = Math.sqrt(sq / FRAME), db = 20 * Math.log10(Math.max(rms, 1e-5)), zcr = zc / FRAME;
    const boost = +Ears.boost || 0, zok = zcr >= .02 && zcr <= .35;
    Ears.level = rms; Ears.db = db; postLv[n % RING] = db;
    // the room's floor (dB): down fast, up slow; a floor that isn't a number starts again from this frame
    if (vad.floor === null || !isFinite(vad.floor)) vad.floor = Math.min(db, -45);
    vad.floor += (db < vad.floor ? .1 : .002) * (db - vad.floor);
    Ears.floorDb = vad.floor; Ears.floor = Math.pow(10, vad.floor / 20);
    const sp = db > vad.floor + 9 + boost && db > -50 && zok;
    // the same before the chain: its own floor, only from levels that came for this frame (a missing one borrows the
    // last for 2 frames at most, and never moves the floor: a level that stopped coming mid-word kept him «speaking»
    // for good, the burst never ended)
    const known = n < rawNext && rawPw[n % RING] >= 0, p = known ? rawPw[n % RING] : n - vad.lastRawN <= 2 ? vad.lastRaw : -1;
    const rdb = p >= 0 ? dB(p) : null;
    if (vad.rfloor !== null && !isFinite(vad.rfloor)) vad.rfloor = null;
    if (known && isFinite(rdb)) {
      vad.lastRaw = p; vad.lastRawN = n;
      if (vad.rfloor === null) vad.rfloor = Math.min(rdb, -45);
      vad.rfloor += (rdb < vad.rfloor ? .1 : .002) * (rdb - vad.rfloor);
    }
    Ears.rawFloor = vad.rfloor;
    const spRaw = rdb !== null && vad.rfloor !== null && rdb >= vad.rfloor + RAW_UP + boost && rdb > RAW_MIN && zok;
    vad.hist.push(sp ? n : -1); if (vad.hist.length > 10) vad.hist.shift();
    vad.rhist.push(spRaw ? n : -1); if (vad.rhist.length > 10) vad.rhist.shift();
    if (sp || spRaw) vad.lastSpeechN = n;
    if (!vad.speech) {
      const hits = vad.hist.filter((x) => x >= 0), rhits = vad.rhist.filter((x) => x >= 0);
      const byPost = hits.length >= 8, byRaw = rhits.length >= 8;
      if (byPost || byRaw) {   // 160 of the last 200 ms are speech: someone talks; the pre-roll starts 400 ms before
        vad.speech = true; Ears.speaking = true; Ears.lastSpeech = Date.now();
        const first = Math.min(byPost ? hits[0] : Infinity, byRaw ? rhits[0] : Infinity);
        vad.startN = Math.max(Ears.oldest(), first - 20);
        if (byPost) vad.by.post++; else vad.by.raw++;
        emit("start", { from: vad.startN, at: n, by: byPost && byRaw ? "both" : byPost ? "post" : "raw" });
      }
    } else {
      if (sp || spRaw) Ears.lastSpeech = Date.now();
      if (n - vad.lastSpeechN >= 20) {   // 400 ms hangover
        vad.speech = false; Ears.speaking = false;
        const ms = (vad.lastSpeechN - vad.startN - 20 + 1) * 20;
        emit("end", { from: vad.startN, to: n, ms: ms, burst: ms >= 300 });
      }
    }
    emit("frame", n);
  }
  /** she stops hearing (the screen off, another app in front): what was being said then is nobody's. Without this it «ended» when she
   *  heard again, minutes later, and her name in it would open a talk */
  function forget() {
    const was = vad.speech, n = Ears.n;
    vad.speech = false; Ears.speaking = false; vad.hist.length = 0; vad.rhist.length = 0; vad.lastSpeechN = n;
    if (was) emit("end", { from: n, to: n, ms: 0, burst: false });
    vad.startN = n;
  }
  if (window.FaridaScreen && FaridaScreen.on) FaridaScreen.on((on) => { if (!on) setTimeout(forget, 0); });
  Ears.burstMs = () => vad.speech ? (Ears.n - 1 - vad.startN - 20 + 1) * 20 : 0;

  // ---- the mic
  // input 0 = after the chain (the frames), input 1 = the mic before it (only its level per frame goes out)
  const WORKLET = `const windower = ${windower.toString()}; const bander = ${bander.toString()};
  class EarsTap extends AudioWorkletProcessor {
    constructor(){ super(); this.b = new Float32Array(2048); this.n = 0; this.r = []; this.w = windower(sampleRate); this.q = bander(sampleRate); this.f = []; }
    process(inputs){ const ch = inputs[0] && inputs[0][0]; if (!ch) return true;
      const raw = inputs[1] && inputs[1][0];
      const lv = this.w.take(ch.length, raw && raw.length === ch.length ? raw : null);
      for (let i = 0; i < lv.length; i++) this.r.push(lv[i]);
      if (raw && raw.length === ch.length) { const l = this.q(raw); for (let i = 0; i < l.length; i++) this.f.push(l[i]); }
      for (let i = 0; i < ch.length; i++) { this.b[this.n++] = ch[i]; if (this.n === this.b.length) { this.port.postMessage({ a: this.b.slice(0), r: this.r, f: this.f }); this.r = []; this.f = []; this.n = 0; } }
      return true; } }
  registerProcessor('ears-tap', EarsTap);`;
  let ctx = null, retry = 0, forceScript = false, curStream = null, resting = !!(window.FaridaScreen && (FaridaScreen.away || FaridaScreen.meet)), backAt = 0;
  if (resting) Ears.state = "rest"; if (window.FaridaScreen && FaridaScreen.app) FaridaScreen.app((id) => Ears.rest(!!id));
  /** build 84: another app is in front of her: the mic is closed for real (nothing of a film is heard, and the app can have it), and open again when she is back.
   *  build 85: in a meeting too, whose own recorder has the mic then (meet.js waits for this one to be closed) */
  Ears.rest = (on) => {
    on = !!on; if (on === resting) return; resting = on;
    if (on) { if (Ears.state !== "starting") shut(); }   // («starting»: start() sees it by itself)
    else { backAt = Date.now(); retry = 0; if (Ears.state !== "starting") { Ears.state = "off"; start(); } }
  };
  function shut() {
    srcGen++;   // its last blocks are nobody's
    try { curStream && curStream.getTracks().forEach((t) => t.stop()); } catch (x) {}
    try { const p = ctx && ctx.close && ctx.close(); if (p && p.catch) p.catch(() => {}); } catch (x) {}
    ctx = null; curStream = null; Ears.port = null; Ears.speaking = false; Ears.state = "rest";
  }
  setInterval(() => { if (ctx && ctx.state === "suspended") { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } }, 5000);
  // ---- build 133, his car (Dec 26: after a restart of the box the microphone was «on» and gave nothing but zeros for minutes: her name was never even there to hear). A real microphone is never
  //      exactly zero for 10 s. Android itself silences her (an app behind another whose service began in the dark): she comes in front for a moment, which gives it back (micFront), and the mic isn't
  //      touched. A phone call, or another app that records: theirs, left alone. Else it is opened again another way each time (without the echo's filter: another source of Android's; then each
  //      input of the box), six times, then once in ten minutes. What Android says goes home (`mic`). The tablet: never
  const Zero = { k: 0, n: 0, ok: 0, tries: 0, at: 0, devs: [], told: false, why: "",
    car: () => !!(window.FaridaCar && FaridaCar.on),
    frame(sq) {
      if (sq > 1e-9) { if (Zero.told && ++Zero.ok > 25) { Zero.told = false; Zero.tries = 0; say("the mic gives sound again, way " + Zero.k); } Zero.n = 0; return; }
      Zero.n++;
    },
    free: () => Zero.car() && Ears.state === "on" && !resting && !Ears.muted && !window.FaridaAsleep && !(window.Talk && Talk.S && Talk.S.state !== "idle"),
    async look() {
      if (Zero.n < 500 || !Zero.free()) return; const t = Date.now(); if (t - Zero.at < (Zero.tries < 6 ? 10000 : 600000)) return;
      Zero.at = t; const m = native(); if (/^m2\b/.test(m) || ((m.match(/ rec/g) || []).length > 1 && !/\/s1/.test(m))) { Zero.why = "theirs"; return; }
      Zero.tries++; Zero.told = true; Zero.ok = 0; if (Zero.tries <= 6 || Zero.tries % 6 === 0) say("the mic gives only zeros, way " + Zero.k + ", try " + Zero.tries + ": " + m);
      if (Zero.tries === 3) { try { FaridaCarControls.tip("المايك مش بيوصّلي أي صوت، بحاول أفتحه تاني"); } catch (e) {} }
      if (/ behind/.test(m) && /\/s1/.test(m)) { Zero.why = "silenced"; try { FaridaNative.micFront(); } catch (e) {} Zero.n = 0; return; }
      let l = []; try { l = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput" && d.deviceId && !/^(?:default|communications)$/.test(d.deviceId)).map((d) => d.deviceId).slice(0, 6); } catch (e) {}
      if (Zero.n < 500 || !Zero.free()) return;   // (a talk, a rest or his tap came meanwhile)
      Zero.devs = l; Zero.why = "again"; Zero.n = 0; Zero.k = (Zero.k + 1) % (2 + l.length * 2); shut(); Ears.state = "off"; setTimeout(start, 400);
    } };
  Ears.zero = Zero;
  const say = (m) => { try { window.FaridaDiag && FaridaDiag.add("ears", m); } catch (e) {} };
  const native = () => { try { return String(window.FaridaNative && FaridaNative.micNow ? FaridaNative.micNow() : "-").slice(0, 160); } catch (e) { return "err"; } };
  const how = (k) => { const on = k % 2 === 0, d = k > 1 ? Zero.devs[(k >> 1) - 1] : ""; const o = { echoCancellation: on, noiseSuppression: on, autoGainControl: on, channelCount: 1 }; if (d) o.deviceId = d; return o; };
  setInterval(() => { Zero.look(); }, 2000);
  // his car, a request for the microphone that nobody answers (Dec 26, seen on the box itself: «starting» for ever, no error; Jan 1, 2027: 47 minutes of it on 179 and 181, asked again 80 times). Found again on
  //      an emulator with the box's own WebView (101): the request never reaches the app, in front or behind, on an empty page too, while Android's plain recording works beside it. Chromium answers one request of a
  //      page at a time, so a second one only stands in line: ONE is asked; no answer in 8 s and the app records by itself (MicFeed.java) and her page makes the microphone out of it. Remembered for this
  //      WebView: the next start doesn't wait the 8 s. The page's own answer, whenever it comes first, is the one that counts. The box's own sound gives none = looked at again every minute till it does
  const MEM = "farida_mic_own", WV = (/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1] || "?";
  const Hang = { ms: 8000, more: 15000, min: 60000, n: 0, last: "", was: "", own: false, got: 0, feeding: null, fedAt: 0,
    mem(v) { try { if (v === undefined) return localStorage.getItem(MEM) === WV; if (v) localStorage.setItem(MEM, WV); else localStorage.removeItem(MEM); } catch (e) {} return false; },
    /** Android's own recording as a stream like any other; its track's stop() ends the recording */
    stream() {
      const AC = window.AudioContext || window.webkitAudioContext; let c; try { c = new AC({ sampleRate: RATE }); } catch (e) { c = new AC(); }
      const d = c.createMediaStreamDestination(), tr = d.stream.getAudioTracks()[0], stop0 = tr.stop.bind(tr); let at = 0;
      const pcm = (b) => {
        if (window.__micPcm !== pcm) return 0; const s = atob(b), n = s.length >> 1, a = c.createBuffer(1, n, RATE), x = a.getChannelData(0); for (let i = 0; i < n; i++) { const v = s.charCodeAt(2 * i) | s.charCodeAt(2 * i + 1) << 8; x[i] = (v > 32767 ? v - 65536 : v) / 32768; }
        Hang.got++; if (c.state === "suspended") c.resume().catch(() => {}); const now = c.currentTime; if (at < now + .02) at = now + .08; if (at > now + .6) return 1;
        const q = c.createBufferSource(); q.buffer = a; q.connect(d); q.start(at); at += a.duration; return 1;
      };
      window.__micPcm = pcm; Hang.own = true;
      tr.stop = () => { stop0(); if (window.__micPcm !== pcm) return; window.__micPcm = null; Hang.own = false; try { FaridaNative.micFeed(false); } catch (e) {} try { c.close().catch(() => {}); } catch (e) {} };
      return d.stream;
    },
    feed() {
      if (Hang.feeding && Date.now() - Hang.fedAt < 2 * Hang.more) return Hang.feeding; Hang.fedAt = Date.now(); const f = Hang.feeding = new Promise((ok, no) => {
        window.__micWord = (w) => { w = Hang.last = String(w); const k = w.replace(/\d+/g, "#"); if (k !== Hang.was) { Hang.was = k; say("the box's own mic: " + w); } if (/^err/.test(w)) no(new Error(w)); };
        window.__micPcm = (b) => { const s = Hang.stream(); ok(s); return window.__micPcm(b); };
        let y = false; try { y = !!(FaridaNative.micFeed && FaridaNative.micFeed(true)); } catch (e) {} if (!y) no(new Error("no way"));
      });
      const end = () => { if (Hang.feeding === f) Hang.feeding = null; }; f.then(end, end); return f;
    },
    ask(audio) {
      const p = navigator.mediaDevices.getUserMedia({ audio: audio }); if (!Zero.car()) return p;
      return new Promise((ok, no) => {
        let done = false, t = 0, mine = null; const shutAll = (s) => { try { s.getTracks().forEach((x) => x.stop()); } catch (e) {} }, end = () => { if (done) return false; done = true; clearTimeout(t); Hang.n = 0; return true; };
        const look = (soon) => {
          if (done) return; if (soon !== true) { Hang.n++; if (Hang.n <= 3 || Hang.n % 20 === 0) say("the mic doesn't answer, time " + Hang.n + ": " + native()); if (!resting) try { FaridaNative.micFront(); } catch (e) {} }
          if (!resting) Hang.feed().then((s) => { if (mine === s) return; if (!end()) return shutAll(s); mine = s; if (!Hang.mem()) say("Android's own recording is her microphone now (WebView " + WV + ")"); Hang.mem(true); ok(s); }, () => {});
          t = setTimeout(look, soon === true ? Hang.ms : Hang.n < 3 ? Hang.more : Hang.min);
        };
        t = setTimeout(look, Hang.mem() ? 60 : Hang.ms, Hang.mem());
        p.then((s) => { const n = Hang.n; if (!end()) return shutAll(s); if (n) say("the mic answered, after " + n); Hang.mem(false); ok(s); }, (e) => { if (end()) no(e); });
      });
    } };
  /** a microphone for another part of hers in the car (his voice message): the one she has, when it is Android's own recording */
  Ears.take = (audio) => Hang.own && curStream ? Promise.resolve(curStream.clone()) : navigator.mediaDevices.getUserMedia({ audio: audio });
  Ears.hang = Hang;
  async function start() {
    if (resting || Ears.state === "on" || Ears.state === "starting") return;
    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { Ears.state = "no (not on this page)"; return; }
    Ears.state = "starting";
    try {
      const stream = curStream = await Hang.ask(how(Zero.k));
      if (resting) return shut();
      const AC = window.AudioContext || window.webkitAudioContext;
      // Dec 20 (she didn't answer on the real tablet; old WebViews): a 16 kHz context may be refused, or refuse the mic's
      // stream («different sample-rate»): then the tablet's own rate, resampled here (feed)
      let src = null;
      try { ctx = new AC({ sampleRate: RATE }); src = ctx.createMediaStreamSource(stream); }
      catch (e) {
        warn("16k: " + (e.name || e));
        try { ctx && ctx.close && ctx.close(); } catch (x) {}
        ctx = new AC(); src = ctx.createMediaStreamSource(stream);
      }
      if (ctx.state === "suspended") ctx.resume().catch(() => {});
      const GL = window.GeminiLive;
      let chain = null; try { chain = GL && GL.micChain ? GL.micChain(ctx) : null; } catch (e) { chain = null; }
      if (chain) src.connect(chain.input);
      const out = chain ? chain.output : src, rate = ctx.sampleRate;
      restart(rate); pushWin = null; Ears.rawTap = "";
      try { if (window.FaridaSfx) FaridaSfx.forget(true); } catch (x) { /* fine */ }   // build 93: how much of her own sounds comes back is another microphone's now
      const gen = srcGen, rawName = chain ? "" : "same";
      // the tap must be pulled by the destination (through a silent gain): some WebViews never run a node that leads nowhere
      const mute = ctx.createGain(); mute.gain.value = 0; mute.connect(ctx.destination);
      let tapped = false;
      const onBlock = (d) => {
        if (gen !== srcGen) return;   // an old mic's last blocks
        if (d && d.a) { if (d.r) rawIn(d.r); feed(d.a, rate); if (d.f) bandsIn(d.f); } else feed(d, rate);
      };
      if (ctx.audioWorklet && window.AudioWorkletNode && !forceScript && !/[?&]noworklet\b/.test(location.search)) {
        try {
          await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" })));
          let node = null;
          try {   // two inputs: the second hears the mic before the chain (the same source node: no second capture)
            node = new AudioWorkletNode(ctx, "ears-tap", { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [1] });
            out.connect(node, 0, 0); src.connect(node, 0, 1); Ears.rawTap = rawName || "worklet";
          } catch (e) {
            warn("raw: " + (e.name || e));
            try { node && node.disconnect(); } catch (x) {}
            node = new AudioWorkletNode(ctx, "ears-tap"); out.connect(node);
          }
          node.port.onmessage = (e) => onBlock(e.data); Ears.port = node.port;
          node.connect(mute); tapped = true; Ears.tap = "worklet";
        } catch (e) { warn("worklet: " + (e.name || e)); }
      }
      if (!tapped) {   // old WebView (or the worklet refused): the deprecated processor still works
        let sp = null;
        try {   // two channels in: 0 = after the chain, 1 = before it
          const mg = ctx.createChannelMerger(2);
          out.connect(mg, 0, 0); src.connect(mg, 0, 1);
          sp = ctx.createScriptProcessor(2048, 2, 1);
          const win = windower(rate), bnd = bander(rate);
          sp.onaudioprocess = (e) => {
            if (gen !== srcGen) return;
            const b = e.inputBuffer, a = b.getChannelData(0).slice(0);
            rawIn(win.take(a.length, b.numberOfChannels > 1 ? b.getChannelData(1) : null));
            feed(a, rate); if (b.numberOfChannels > 1) bandsIn(bnd(b.getChannelData(1)));
          };
          mg.connect(sp); Ears.rawTap = rawName || "script";
        } catch (e) {
          warn("raw: " + (e.name || e)); Ears.rawTap = "";
          sp = ctx.createScriptProcessor(2048, 1, 1);
          sp.onaudioprocess = (e) => { if (gen === srcGen) feed(e.inputBuffer.getChannelData(0).slice(0), rate); };
          out.connect(sp);
        }
        sp.connect(mute); Ears.tap = "script";
      }
      Ears.rate = rate;
      stream.getAudioTracks().forEach((t) => t.addEventListener("ended", () => { Ears.state = "no (mic ended)"; setTimeout(start, 5000); }));
      if (resting) return shut();   // (an app came in front while it was opening)
      Ears.state = "on"; retry = 0;
    } catch (e) {
      if (resting) return shut();
      Ears.state = "no (" + (e.name || e) + ")";   // no mic permission: she just doesn't hear; tried again later
      try { window.FaridaDiag && FaridaDiag.add("ears", e); } catch (x) {}
      setTimeout(start, Date.now() - backAt < 20000 ? 2000 : Zero.car() ? (Zero.k = (Zero.k + 1) % 2, Math.min(60000, 5000 * Math.pow(2, retry++))) : Math.min(300000, 30000 * Math.pow(2, retry++)));   // (just back from an app that still holds it: soon again)
    }
  }
  // a mic that says «on» but gives no frames (a WebView that never runs the tap) is said once in her report; so is a
  // pre-chain level that never comes (rawDb stays null, near false: she still hears through the VAD)
  let lastN = -1, still = 0;
  setInterval(() => {
    if (Ears.state !== "on") { still = 0; return; }
    // 24.18 (Dec 21 20:25: asleep, the frames stopped by design, this took it for a dead worklet and moved her to the old
    // processor for good, «on-script-warn»): asleep or his mic closed (24.16) = no frames on purpose, never a fault
    if (window.FaridaAsleep || Ears.muted) { still = 0; lastN = Ears.n; return; }
    still = Ears.n === lastN ? still + 1 : 0; lastN = Ears.n;
    if (still === 2) { warn("no frames (" + (Ears.tap || "?") + ")"); try { window.FaridaDiag && FaridaDiag.add("ears", "the mic gives no sound frames (" + (Ears.tap || "?") + ", " + (Ears.rate || "?") + " Hz)"); } catch (x) {} }
    if (Ears.rawTap && Ears.n - srcN > 250 && Ears.rawDb(Ears.n - 250, Ears.n) === null) warn("raw: no level (" + Ears.rawTap + ")");
    if (still === 3 && Ears.tap === "worklet") {   // the worklet never runs here: the old processor instead
      forceScript = true; still = 0;
      try { curStream && curStream.getTracks().forEach((t) => t.stop()); } catch (x) {}
      try { ctx && ctx.close(); } catch (x) {}
      Ears.state = "off"; start();
    }
  }, 5000);
  if (!/[?&]noears/.test(location.search)) setTimeout(start, 300);
})();
