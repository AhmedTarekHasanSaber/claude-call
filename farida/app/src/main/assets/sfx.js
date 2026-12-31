// Farida build 93: her sound effects. He asked for them (Dec 24): «عايز sound effects كتير مع حركات الوشوش … زي صوت ريح مثلا و عربيات و دوشه و خبط اباب و حجات كتير كده
// و عصافير و صرصور الحقل … حجات كتير تخلي التجربه احلي». Every move of her face and every drawing that lives has its own sounds, each at the moment it is seen.
// The sounds are free recordings (CC0) chosen from a big library, cut and made equally loud at home (farida/tools/sfx), in sfx/*.ogg; their list is sfx/book.js; what sounds
// when is in sfx-cues.js (the moves) and sfx-things.js (the drawings). This file only plays them, and knows when to be quiet:
//   · her own ears come first: nothing of it sounds while somebody speaks to her (Talk.air() = "his"), low while anybody speaks, under her voice while she does;
//   · never in silent mode, a meeting, «ما تعمليش صوت», the prayer's calm, her sleep, under an app or a song; at night only inside a talk; what she does by herself
//     (a yawn when nobody plays with her) sounds only when somebody is near her, softer, and not again and again; at work softer, and only what was asked for.
//   FaridaSfx.play(id, {vol, at, rate, loop, fade, ms, file})   one sound; at = when (ms, Date.now()'s clock) → a handle {set(vol, rate), stop(ms)} or null
//   FaridaSfx.move(o, opts) / .end(o)                           fx.js: a move begins / is over
//   FaridaSfx.hear(…) / .over(…)   her ears tell it what they hear, 50 times a second, and are told how much clearer a voice must be while it sounds (talk.js)
//   FaridaSfx.on      something of it is in the air now · .offAt · .air() (0..1, how much of it may be heard) · .stop(why) · .no(kind) · .hb()
(function (W) {
  "use strict";
  const D = W.document, P = W.FaridaPlug, FADE = .12, LATE = 260, KEEP = 9e6, REST_MS = 20000, BACK_MS = 900, QUIET = /^(beat|song in the room)$/;   // (she dances to music that is in the room already)
  const PAD = .1;   // a file that goes round and round carries .1 s of its own other end before and after it (pack.py): it turns between the two, where no codec has left a click
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const diag = (e, where) => { try { if (W.FaridaDiag && W.FaridaDiag.add) W.FaridaDiag.add("sfx", e, where); } catch (x) { /* fine */ } };
  const book = () => W.FaridaSfxBook || {};
  /** how loud all of it is: well under her voice (the files are all equally loud) */
  const LOUD = { off: 0, soft: .3, normal: .55, loud: .8 };

  // ---- the sounds: read when they are wanted, the last ones kept ready (the whole box as sound would take 120 MB)
  let ctx = null, out = null, restT = 0; const had = new Map(), coming = new Map(), bad = {};
  function line() {
    if (ctx && ctx.state !== "closed") return ctx; const C = W.AudioContext || W.webkitAudioContext; if (!C) return null;
    ctx = new C({ latencyHint: .06 }); out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination); gate = 1; turn = null; return ctx;
  }
  const bytes = (b) => b.length * b.numberOfChannels * 4;
  function get(file) {
    if (had.has(file)) { const b = had.get(file); had.delete(file); had.set(file, b); return Promise.resolve(b); }
    if (coming.has(file)) return coming.get(file); if (bad[file] > X.clock()) return Promise.resolve(null);
    const p = (async () => {
      const r = await W.fetch("sfx/" + file); if (!r.ok) throw new Error("no sound " + file + " (" + r.status + ")"); const a = await r.arrayBuffer(), c = line(); if (!c) return null;
      const b = await new Promise((ok, no) => { const q = c.decodeAudioData(a, ok, no); if (q && q.then) q.then(ok, no); });
      b.env = shape(b); had.set(file, b); let sum = 0; for (const x of had.values()) sum += bytes(x); for (const [k, x] of had) { if (sum <= KEEP || k === file) break; sum -= bytes(x); had.delete(k); } X.held = sum; return b;
    })().catch((e) => { bad[file] = X.clock() + 60000; diag(e, "read"); return null; }).then((b) => { coming.delete(file); return b; });
    coming.set(file, p); return p;
  }
  /** one of its recordings (another one than last time; k = that one) */
  const lastOf = {};
  function one(id, k) { const l = book()[id]; if (!l || !l.length) { X.lost[id] = (X.lost[id] || 0) + 1; return null; } if (k != null) return l[k] || l[0]; if (l.length === 1) return l[0]; let i = Math.floor(X.random() * l.length); if (l[i] === lastOf[id]) i = (i + 1) % l.length; return (lastOf[id] = l[i]); }

  // ---- may it sound?
  const talking = () => { try { return !!(W.Talk && W.Talk.state && W.Talk.state !== "idle"); } catch (e) { return false; } };
  const near = () => { try { const F = W.Faces, S = W.Senses; if (F && F.here > 0) return true; if (S && S.cam === "on" && W.performance.now() - (S.seenAt || -1e9) < 60000) return true; return X.clock() - X.touchAt < 60000 || talking(); } catch (e) { return false; } };
  const says = () => { try { return W.Talk && W.Talk.air ? W.Talk.air() : ""; } catch (e) { return ""; } };
  const atWork = () => { try { return !!(W.Office && W.Office.away && W.Office.away()); } catch (e) { return false; } };
  /** kind: "asked" (somebody asked for it, or plays with her), "own" (by herself), "thing" (a drawing that lives). "" = yes, else why not */
  function no(kind) {
    const T = W.Talk && W.Talk.S;
    if (X.tune === "off" || (W.FaridaKid && W.FaridaKid.shut && W.FaridaKid.shut("sfx"))) return "off"; if (D && D.hidden) return "hidden"; if (W.Face && W.Face.muted) return "silent"; if (W.FaridaAsleep || (W.Face && W.Face.sleeping)) return "asleep";
    if (W.FaridaApps && W.FaridaApps.away && W.FaridaApps.away()) return "app"; if ((W.FaridaSongs && W.FaridaSongs.on) || (W.FaridaNews && W.FaridaNews.on)) return "song"; if (T && Date.now() < (T.hushTill || 0)) return "hush";
    if (P) { if (P.silent && P.silent()) return "silent"; if (P.policy && !P.policy("sounds", { kind: "sfx" })) return "calm"; if (P.night && P.night() && !talking()) return "night"; }
    if (kind === "own" && (!near() || atWork())) return "nobody";
    return "";
  }

  // ---- in the air
  const live = new Set(); let tickT = 0, gate = 1, lowAt = -1e12;
  /** how much of it may be heard now: none while somebody speaks to her, little while anybody speaks (and a moment after), half under her own voice */
  function air() { const a = says(), t = X.clock(); if (a === "his" || a === "maybe") lowAt = t; return a === "his" ? 0 : a === "maybe" || t - lowAt < BACK_MS ? .3 : a === "hers" ? .5 : 1; }
  function level(fast) {
    if (!ctx || !out) return; const a = air(), g = a * Math.pow(10, X.trim / 20), on = a > 0 && live.size > 0; if (X.on && !on) X.offAt = X.clock(); X.on = on; if (g === gate && !fast) return;
    const t = ctx.currentTime, v = gateNow(); out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(v, t); out.gain.setTargetAtTime(g, t, g > gate ? .12 : .03); turn = { v, t, c: g > gate ? .12 : .03 }; gate = g;
  }
  /** it isn't there at once: down in a few hundredths of a second, up in a few tenths */
  let turn = null; const gateNow = () => (turn && ctx ? gate + (turn.v - gate) * Math.exp((turn.t - ctx.currentTime) / turn.c) : gate);

  // ---- they come back into her own ears, and must never be taken for somebody; nor may a soft or a far voice be lost because a car that a child has drawn is driving. She knows what she
  //      plays, to a fiftieth of a second (`env`), and what she hears; the difference is how much of it comes back (`K`, dB): so she knows at every moment how loud she is in her own ears, and
  //      a voice has to be just clearer than that (talk.js: Ears.boost, FaridaTurn.onset), between two bangs as clear as ever. `K` is found while they sound, whoever shouts meanwhile: a voice
  //      only ever ADDS to what she hears, so a third of a second in which she plays loudly and hears little says «no more than this» once and for all, and the loud ones count only while
  //      there is none of these. (The first moment of a sound by itself: the microphone's own echo canceller needs it to find its feet.) More comes back than a voice can be told from: softer.
  //      Two kinds of level as in ears.js: 0 = after the microphone's own chain, 1 = before it. LINE = how far over the room's floor a voice counts there.
  const LINE = [9, 12], MOST = 8, SURE = 5, UNKNOWN = 4, K2 = [0, 1], known = (x) => x != null && isFinite(x), dB = (v) => 20 * Math.log10(Math.max(v, 1e-6));
  /** a loud one at today's loudness (the loud part of the 350 files of build 93, as a small speaker plays them: middle -19 dB, nine of ten under -15) */
  const loud1 = () => -15 + dB(LOUD[X.tune]);
  let mem = [], ev = [[[], []], [[], []]], piece = [], last = [], fell = null, was = 1, base = [null, null], loudAt = -1e12, onAt = -1e12;
  /** its loudness in steps of 20 ms, as a small speaker plays it (no bass) */
  function shape(b) { const d = b.getChannelData ? b.getChannelData(0) : null; if (!d) return null; const n = Math.round(b.sampleRate * .02), e = new Float32Array(Math.ceil(d.length / n)); for (let i = 0, k = 0; k < e.length; k++) { let q = 0, m = 0; for (const z = Math.min(d.length, i + n); i < z; i += 4) { const x = d[i] - .97 * (i > 3 ? d[i - 4] : 0); q += x * x + d[i] * d[i] * .1; m++; } i = (k + 1) * n; e[k] = q / Math.max(1, m); } return e; }
  /** what she plays at this moment, dB */
  function played() {
    const g = gateNow(); if (!ctx || ctx.state !== "running" || !(g > 1e-4)) return -99; const now = ctx.currentTime; let q = 0;
    for (const h of live) {
      if (!h.src || now < h.t0) continue; let v = vol(h.v); const b = h.src.buffer; if (now < h.t0 + h.fin) v *= (now - h.t0) / h.fin; if (now > h.endAt) v *= Math.exp((h.endAt - now) / h.tau);   // (it comes in and dies away in its own time)
      let p = h.off + (now - h.t0) * clamp(h.r, .4, 2.5); if (!h.loop && p > b.duration) continue; if (h.loop) { const a = h.src.loopStart || 0, z = h.src.loopEnd || b.duration; if (p > z) p = a + (p - z) % Math.max(.02, z - a); } const e = b.env; q += (e ? e[Math.min(e.length - 1, Math.floor(p * 50))] : .02) * v * v;
    }
    return q > 1e-9 ? 10 * Math.log10(q) + dB(g) : -99;
  }
  const far = () => (ctx ? lag() * 1000 : 0);
  /** 50 times a second, from her ears: the level and the room's floor [after, before the chain], does she speak herself → how much clearer a voice must be at this moment (0..8 dB) */
  function hear(db, floor, her) {
    const t = X.clock(), l = mem[mem.length - 1], gap = l ? t - l[0] : 0, now = played(); if (now < -98 && (!l || t - loudAt > 1500) && !her) { mem.length = piece.length = last.length = 0; fell = null; was = gate; for (const k of K2) if (known(floor[k])) base[k] = floor[k]; return 0; }
    if (now > -60) { if (t - loudAt > 400) onAt = t; loudAt = t; } mem.push([t, now]); while (mem.length > 2 && t - mem[0][0] > 1500) mem.shift(); if (her) { piece.length = last.length = 0; fell = null; return 0; }
    // what of it can be in her ears now: it leaves the speaker `far` later, and the microphone is a little late too; at least so much (for finding K), at most so much (it rings on in the room); near = what reaches them straight
    const f = far(); let least = 99, most = -99, near = -99; for (let i = mem.length - 1; i >= 0; i--) { const a = t - mem[i][0] - f; if (a < -25) continue; if (a > 700) break; if (a <= 150 && mem[i][1] < least) least = mem[i][1]; if (a >= 10 && a <= 110 && mem[i][1] > near) near = mem[i][1]; most = Math.max(most, mem[i][1] - Math.max(0, a - 150) * .05); }
    // turned down in the middle of it because somebody seems to speak: does that voice fall with it, by as much and no more (a child's cry that is over just then falls to the room)? Then it was she (one so loud that it always stops itself is found out only so)
    if (gate < was * .5 && last.length > 3 && !fell) fell = { a: K2.map((k) => mid(last.map((x) => x[k]))), P: last[last.length - 1][2], N: last[last.length - 1][3], b: [], q: [], from: t + f + 130, first: early(t) }; was = gate;
    if (fell && t >= fell.from) { fell.b.push(db); fell.q.push(near); if (fell.b.length >= 8) { const by = fell.N - Math.max(-60, Math.min(...fell.q)); for (const k of K2) { const a = fell.a[k], b = mid(fell.b.map((x) => x[k])); if (known(a) && known(b) && a - b >= 6 && a - b <= by + 4) for (let i = 0; i < 3; i++) note(fell.first, k, a - fell.P, 2); } fell = null; soften(floor); } }
    if (most > -52) { last.push([db[0], db[1], most, near]); if (last.length > 6) last.shift(); } else last.length = 0;
    if (gap > 70 || least < -52 || least > 50) piece.length = 0; else { piece.push([db[0], db[1], least, gate]); if (piece.length >= 15) { learn(floor, t); piece.length = 0; } }
    return margin(most, floor, t);
  }
  const early = (t) => (t - onAt < 900 + far() ? 1 : 0), mid = (l) => { const q = l.filter(known).sort((x, y) => x - y); return q.length < 3 ? null : q[q.length >> 1]; };
  /** how: 0 = nothing rose over the room (no more than this comes back), 1 = something did (she, or somebody who talks, a television), 2 = she, for sure (it fell with her, or went up and down with her).
   *  Twelve of each are kept, five minutes long (he turns the tablet up, or carries it to another room); one that is surely hers puts an end to the older ones that said it can't be so much */
  const OLD_MS = 3e5;
  function note(first, k, b, how) {
    const l = ev[first][k], t = X.clock(); for (let i = l.length - 1; i >= 0; i--) if (t - l[i].t > OLD_MS || (how === 2 && !l[i].how && l[i].b + 5 < b)) l.splice(i, 1);
    l.push({ b, how, t }); const same = l.filter((x) => !x.how === !how); if (same.length > 12) l.splice(l.indexOf(same[0]), 1);
  }
  /** does what she hears go up and down with what she plays? (the piece's own frames: [level after the chain, before it, what she plays, how far she is turned down]) Only by the sound's own
   *  ups and downs: a child's cry turns her down, and is over when she is */
  function follows(k) {
    if (piece.some((x) => x[3] !== piece[0][3])) return false; const q = piece.filter((x) => known(x[k])); let lo = 99, hi = -99, a = 0, b = 0; for (const x of q) { lo = Math.min(lo, x[2]); hi = Math.max(hi, x[2]); a += x[2] / q.length; b += x[k] / q.length; } if (hi - lo < 8) return false;
    let xy = 0, xx = 0, yy = 0; for (const x of q) { xy += (x[2] - a) * (x[k] - b); xx += (x[2] - a) * (x[2] - a); yy += (x[k] - b) * (x[k] - b); } return xy / xx > .45 && xy / Math.sqrt(xx * yy || 1) > .8;
  }
  /** a third of a second of it, whole: how much came back? */
  function learn(floor, t) {
    const first = early(t);
    for (const k of K2) {
      const q = piece.map((x) => (known(x[k]) ? [x[k] - x[2], x[k]] : null)).filter(Boolean).sort((a, b) => a[0] - b[0]); if (q.length < 12 || !known(floor[k])) continue; const m = q[5];
      note(first, k, m[0], m[1] > Math.min(floor[k], base[k] == null ? 99 : base[k]) + 6 ? (follows(k) ? 2 : 1) : 0);
    }
    soften(floor);
  }
  function soften(floor) {
    const more = Math.max(...K2.map((k) => { const c = Math.max(K(0, k, 1), K(1, k, 1)), r = base[k] == null ? floor[k] : base[k]; return c > -90 && known(r) ? c + loud1() + SURE - r - LINE[k] - MOST : -99; }));   // how much too loud would a loud one be?
    if (more < -90) { if (X.trim < 0) X.trim = Math.min(0, X.trim + .2); return level(); } const d = clamp(-more, -20, 0); if (Math.abs(d - X.trim) >= 1) { X.trim += clamp(d - X.trim, -8, 1); level(); }   // (nothing says that she is too loud: back to what she was, bit by bit)
  }
  /** how much of it comes back (dB; -99 = not known): first = in its first moment; sure = only what is hers beyond doubt (she plays softer for nothing else: a television that goes on and on
   *  would have made her fall silent) */
  function K(first, k, sure) {
    const t = X.clock(), l = ev[first][k].filter((x) => t - x.t <= OLD_MS), no = l.filter((x) => !x.how).map((x) => x.b), yes = l.filter((x) => (sure ? x.how === 2 : x.how)).map((x) => x.b).sort((a, b) => a - b), u = no.length ? Math.min(...no) + 2 : 99, s = yes.length >= 3 ? yes[yes.length >> 1] : 99;
    return sure && (s > 90 || u < s) ? -99 : Math.min(u, s) > 90 ? -99 : Math.min(u, s);
  }
  function margin(e, floor, t) {
    if (e < -70) return 0; let m = null; const at1 = early(t);
    for (const k of K2) { if (!known(floor[k])) continue; const a = K(0, k), b = K(1, k), c = at1 || a < -90 ? Math.max(a, b) : a; if (c > -90) m = Math.max(m == null ? -99 : m, c + e + SURE - floor[k] - LINE[k]); }
    return m == null ? (e > -34 ? UNKNOWN : 0) : clamp(m, 0, MOST);
  }
  /** how much over the room his voice must be to begin a turn (null = as ever), k = in which ear, room = how loud the room is there */
  function over(k, room) {
    let e = -99; const t = X.clock(), f = far(); for (const x of mem) if (t - x[0] <= f + 800) e = Math.max(e, x[1]); if (e < -50) return null;
    const c = Math.max(K(0, k), K(1, k)); return c > -90 && known(room) ? clamp(c + e + SURE - room, 8, 16) : 12;
  }
  function tick() {
    tickT = 0; if (!live.size) return; const w = no("asked"), t = X.clock(); if (w && w !== "night") return stop(w);
    for (const h of [...live]) if (t - h.born > 4000 && (!h.src || ctx.state !== "running" || (!h.loop && ctx.currentTime > h.t0 + h.src.buffer.duration / clamp(h.r, .4, 2.5) + 1))) drop(h);   // (its file never came, the speaker's line never woke, or nobody was told that it is over)
    level(); if (live.size) tickT = setTimeout(tick, 60);
  }   // (silence, a meeting, a song, an app: whatever sounds stops at once. A talk that closes at night lets the last sound ring out)
  /** the line to the speaker: opened when a sound is likely (a finger, a talk), so that the first one isn't late; asleep after a while with none (it costs battery) */
  function warm() { const c = line(); if (c && c.state === "suspended" && !(D && D.hidden)) c.resume().catch(() => {}); rest(); }
  function rest() { clearTimeout(restT); restT = setTimeout(() => { if (live.size || talking() || X.clock() - X.touchAt < REST_MS) return rest(); if (ctx && ctx.state === "running") ctx.suspend().catch(() => {}); }, REST_MS); }
  function gone(h) { h.dead = true; if (!live.delete(h)) return; if (!live.size) { if (X.on) X.offAt = X.clock(); X.on = false; rest(); } }
  /** at once, with no fade: the line sleeps or never woke, and a clock that stands never says that a sound has ended (it stayed «in the air» for hours, and her ears with it) */
  function drop(h) { try { if (h.src) { h.src.onended = null; h.src.stop(); } if (h.g) h.g.disconnect(); } catch (e) { /* it hadn't begun */ } gone(h); }
  const vol = (v) => clamp(v, 0, 1.6) * LOUD[X.tune] * (atWork() ? .5 : 1);

  /** how much later than the line's own clock a sound leaves the speaker (s). The speaker says so itself (getOutputTimestamp: which moment it plays, and when), as with her songs;
   *  where it doesn't, a buffer and a little more */
  let lagIs = null;
  function lag() {
    let l = null; try { const q = ctx.getOutputTimestamp(); if (q.contextTime > 0 && q.performanceTime > 0) l = ctx.currentTime - q.contextTime - (W.performance.now() - q.performanceTime) / 1000; } catch (e) { /* an old one */ }
    if (l != null && l > .01 && l < .5) lagIs = lagIs == null || Math.abs(l - lagIs) > .15 ? l : lagIs + (l - lagIs) * .2;   // (its clocks go in steps: smoothed)
    return clamp(lagIs != null ? lagIs : ctx.outputLatency || (ctx.baseLatency || .02) + X.slow, 0, .4);
  }
  /** one sound. `at` is the moment of its BLOW, where it has one (a kiss draws in its breath first, a sneeze even longer: the book says how long): the file begins that much
   *  earlier, or further in when there is no time left. Nothing is ever late by more than a quarter of a second: a bang after its picture is worse than none (what goes on
   *  and on comes in when it can) */
  const lead = (s, rate) => (s[2] ? 0 : (s[3] || 0) / clamp(rate || 1, .4, 2.5));
  function play(id, o) {
    o = o || {}; const s = o.file || one(id, o.n); if (!s) return null;
    const at = o.at || X.clock(), loop = o.loop == null ? !!s[2] : !!o.loop, hit = lead(s, o.rate), h = { id, file: s[0], born: X.clock(), t0: 0, off: 0, fin: .004, endAt: 1e12, tau: .05, v: o.vol == null ? 1 : o.vol, r: o.rate || 1, loop, src: null, g: null, dead: false,
      set(v, r) { if (v != null) h.v = v; if (r != null) h.r = r; if (h.src && ctx && !h.dead) { const t = ctx.currentTime; if (v != null) h.g.gain.setTargetAtTime(vol(h.v), t, .06); if (r != null) h.src.playbackRate.setTargetAtTime(clamp(h.r, .4, 2.5), t, .06); } return h; },
      stop(ms) { if (h.dead) return; if (!h.src || !ctx) return gone(h); if (ctx.state !== "running") return drop(h); h.dead = true; const t = ctx.currentTime, d = (ms == null ? FADE * 1000 : ms) / 1000; h.endAt = Math.min(h.endAt, t); h.tau = Math.max(.01, d / 3); try { h.g.gain.cancelScheduledValues(t); h.g.gain.setTargetAtTime(0, t, h.tau); h.src.stop(t + d + .05); } catch (e) { gone(h); } } };
    const c = line(); if (!c) return null; live.add(h); clearTimeout(restT); if (!tickT) { level(true); tickT = setTimeout(tick, 60); }
    const up = c.state === "suspended" ? c.resume() : null;
    Promise.all([get(s[0]), up]).then(([b]) => {
      if (h.dead) return gone(h); if (!b || !ctx) return gone(h); const late = X.clock() - at; if (late > LATE && !loop) { X.late++; return gone(h); }
      const lat = lag(), n = ctx.currentTime, on = n - late / 1000 - lat, t = Math.max(n + .003, on - hit / 1000), rate = clamp(h.r, .4, 2.5), skip = loop ? (s[2] ? PAD : 0) : clamp(t - on + hit / 1000, 0, hit / 1000) * rate, src = h.src = ctx.createBufferSource(), g = h.g = ctx.createGain(), fin = o.fade == null ? (loop ? .12 : .004) : o.fade;
      src.buffer = b; src.loop = loop; if (loop && s[2]) { src.loopStart = PAD; src.loopEnd = PAD + s[1] / 1000; } src.playbackRate.value = rate; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol(h.v), t + fin); src.connect(g); g.connect(out);
      src.onended = () => { try { g.disconnect(); } catch (e) { /* gone */ } gone(h); }; src.start(t, skip); h.t0 = t; h.off = skip; h.fin = fin;
      if (o.ms) { const e = Math.max(t + .05, on + o.ms / 1000 - .12); g.gain.setTargetAtTime(0, e, .05); src.stop(e + .27); h.endAt = e; }
      X.n++; X.last = id; X.lastAt = X.clock();
    }).catch((e) => { diag(e, "play"); gone(h); });
    return h;
  }

  // ---- a move of her face
  const now = new Map(); let ownAt = -1e12;
  function move(o, opts) {
    const C = W.FaridaSfxCues, why = (opts && opts.why) || ""; if (!C || QUIET.test(why)) return; const own = !(opts && opts.tool) && /^(bored|idle)$/.test(why), l = C.of(o.name, o); if (!l || !l.length) return;
    const nope = no(own ? "own" : "asked") || (own && X.clock() - ownAt < 45000 ? "again" : ""); X.why = nope; if (nope) { X.not[nope] = (X.not[nope] || 0) + 1; return; } if (own) ownAt = X.clock(); X.moves++; X.lastMove = o.name || ""; X.lastMoveAt = X.clock();
    const k = own ? .5 : 1, at = o.at || X.clock(), run = { h: [], t: [] }, all = l.map((c) => ({ ms: c[0], id: c[1], vol: (c[2] == null ? 1 : c[2]) * k, m: c[3] || {}, file: one(c[1], c[3] && c[3].n) })).filter((c) => c.file).sort((a, b) => a.ms - b.ms); now.set(o, run); warm();
    for (const c of all) {   // each is given to the line a moment before its time, so it begins on the very frame
      const go = () => { const w = no("asked"); if (w && w !== "night") return; const h = play(c.id, { file: c.file, at: at + c.ms, vol: c.vol, rate: c.m.rate, ms: c.m.to != null ? c.m.to - c.ms : c.m.ms, fade: c.m.fade }); if (h) run.h.push(h); }, wait = at + c.ms - lead(c.file, c.m.rate) - X.clock() - 250;
      if (wait > 30) run.t.push(setTimeout(go, wait)); else go();
    }
    (async () => { for (const c of all) if (now.get(o) === run) await get(c.file[0]); })();   // (read one after another while the first ones sound)
    if (o.def && !o.def.draw) run.t.push(setTimeout(() => { if (now.get(o) === run) now.delete(o); }, (o.def.dur || 3000) + 1500));   // (one with no picture of its own is never said to be over)
  }
  /** it is over, or another one takes its place: what goes on and on stops; a short one that rings out may ring */
  function end(o) { const r = now.get(o); if (!r) return; now.delete(o); r.t.forEach(clearTimeout); const cut = o.def && X.clock() - o.at < o.def.dur - 250; for (const h of r.h) if (h.loop || cut) h.stop(cut ? 140 : 260); }
  function stop(why) { for (const r of now.values()) r.t.forEach(clearTimeout); now.clear(); for (const h of [...live]) { h.stop(90); gone(h); } if (why) X.why = why; }
  function away(why) { for (const h of [...live]) drop(h); stop(why); if (ctx && ctx.state === "running") ctx.suspend().catch(() => {}); }

  const X = W.FaridaSfx = { play, move, end, stop, away, near, get, one, no, air, warm, lag: () => (ctx ? lag() : 0), on: false, offAt: -1e12, touchAt: -1e12, tune: "normal", slow: .05, n: 0, moves: 0, late: 0, held: 0, last: "", why: "", not: {}, lost: {}, echo: null, clock: () => Date.now(), random: Math.random, get live() { return live.size; }, get ctx() { return ctx; }, LOUD,
    has: (id) => !!(book()[id] && book()[id].length), ids: () => Object.keys(book()),
    hear, over, played, trim: 0, K, forget(ears) { ev = [[[], []], [[], []]]; piece = []; last = []; fell = null; if (!ears) X.trim = 0; },   // (ears: only her microphone began anew)
    /** today: sounds . moves with sound . moves without (and why most) . too late . how much of them comes back into her ears (-dB), and how much softer they are for it (dB) . how late her speaker is (ms) */
    hb() { const w = Object.entries(X.not).sort((a, b) => b[1] - a[1])[0]; return [X.n, X.moves, w ? w[1] + w[0] : 0, X.late, (K(0, 0) > -90 ? Math.round(-K(0, 0)) : "") + (X.trim ? String(Math.round(X.trim)) : "-"), lagIs == null ? "-" : Math.round(lagIs * 1000)].join(".").slice(0, 24); } };
  /** Dec 30, 21:34 (he asked «ايه الصوت ده؟» and she said «ده صوت موتوسيكل معدي من الشارع», a sound of her own): asked about a sound, a sound of hers still heard or made in the
   *  last half minute is hers, and she is told so at that moment (talk.js), never kept in her context for the whole talk */
  X.mine = () => { const t = X.clock() - (X.lastAt || -1e12), on = [...live].some((h) => !h.dead && h.v > 0); if (!on && (!X.last || t > 30000 || t < 0)) return "";
    return (on ? "دلوقتي في صوت طالع منك إنتي" : "من " + Math.max(1, Math.round(t / 1000)) + " ثانية طلع منك إنتي صوت") + (X.lastMove && X.clock() - (X.lastMoveAt || -1e12) < 30000 ? " مع حركة على وشك" : "") + ": لو بيسأل على الصوت ده، يبقى بتاعك إنتي، ماتألفيش حاجة من الشارع"; };
  if (D) {
    D.addEventListener("pointerdown", () => { X.touchAt = X.clock(); try { if (!no("asked")) warm(); } catch (e) { diag(e, "warm"); } }, true);
    D.addEventListener("visibilitychange", () => { if (D.hidden) away("hidden"); });
  }
  if (P && P.on) try { P.on("pause", () => away("app")); P.on("open", () => { if (!no("asked")) warm(); }); } catch (e) { diag(e, "plug"); }
})(typeof window !== "undefined" ? window : globalThis);
