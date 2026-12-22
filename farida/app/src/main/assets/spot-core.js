// Build 24 (he said Dec 21: «عايزك تنزل local model عالتابلت … تتجاوب فجزء من الثانيه اول مايسمعوا اسمهم»): her own
// name spotter, the pure part (node tests: spot_test.js). It learns «فريدة» from her house itself: every burst her NAS's
// ears already judged (her name / not her) leaves its embeddings here (openWakeWord's speech embedding, 96 numbers per
// 80 ms, made on the tablet: faces-worker.js spotFeed). No sound and no words are kept: only these numbers, 1 byte each.
//  · templates: the embeddings of «her name» bursts that look alike ACROSS those bursts (her name is in every one, the
//    rest of what was said isn't) and unlike anything in «not her» bursts;
//  · 24.5: every embedding is first CENTRED on the house's own sound (the mean of what she kept, `mu`): raw speech
//    embeddings all look alike (cosine ~.9 between any two), so «not her» scored as high as her name (line 1, recall 0
//    on the tablet, Dec 21); centred, only what is special to a sound is left;
//  · a score = the best cosine to a template; two looks in a row (160 ms) must both pass the line;
//  · the line = above every «not her» burst she kept (+ a margin), checked leaving each «her name» burst out: she only
//    trusts herself (armed) with ≥ 6 «her name» and ≥ 20 «not her» bursts, catching ≥ half of hers that way.
// Her NAS still checks every burst she woke on: a «not her» from it is learnt at once (the line goes up).
(function (root) {
  "use strict";
  const DIM = 96, MAX_POS = 30, MAX_NEG = 100, PER_BAG = 24, NEG_RANK = 800, MARGIN = .03, MIN_LINE = .55;

  function unit(v) { let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * v[i]; s = Math.sqrt(s) || 1; const o = new Float32Array(v.length); for (let i = 0; i < v.length; i++) o[i] = v[i] / s; return o; }
  function q8(v) { const u = unit(v), o = new Int8Array(u.length); for (let i = 0; i < u.length; i++) o[i] = Math.max(-127, Math.min(127, Math.round(u[i] * 127))); return o; }
  function f8(q) { const o = new Float32Array(q.length); for (let i = 0; i < q.length; i++) o[i] = q[i] / 127; return unit(o); }
  function cos(a, b) { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }
  /** ≤ PER_BAG embeddings of a burst, evenly picked */
  function thin(list) {
    list = list.filter(Boolean);
    if (list.length <= PER_BAG) return list;
    const o = []; for (let i = 0; i < PER_BAG; i++) o.push(list[Math.floor(i * list.length / PER_BAG)]);
    return o;
  }
  function pack(q) { let s = ""; for (let i = 0; i < q.length; i++) s += String.fromCharCode(q[i] & 255); return typeof btoa === "function" ? btoa(s) : Buffer.from(s, "binary").toString("base64"); }
  function unpack(b) { const s = typeof atob === "function" ? atob(b) : Buffer.from(b, "base64").toString("binary"), o = new Int8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = (s.charCodeAt(i) << 24) >> 24; return o; }

  /** cycle 37 (shadow only: never wakes her): a subsequence DTW of a «her name» burst (the template) inside another burst
   *  (free start and end), 1 − cos as the step cost, over the template's length: 1 = the same, lower = less alike */
  function dtwSim(tpl, q) {
    const m = tpl.length, n = q.length; if (!m || !n) return -1;
    let prev = new Float32Array(n + 1), cur = new Float32Array(n + 1);   // row 0: free start anywhere in q
    for (let i = 1; i <= m; i++) {
      cur[0] = Infinity;
      for (let j = 1; j <= n; j++) cur[j] = (1 - cos(tpl[i - 1], q[j - 1])) + Math.min(prev[j - 1], prev[j], cur[j - 1]);
      const t = prev; prev = cur; cur = t;
    }
    let b = Infinity; for (let j = 1; j <= n; j++) b = Math.min(b, prev[j]);   // free end
    return 1 - b / m;
  }
  /** shadow numbers: each «her name» burst against the others (its best), each «not her» against all of them (its best):
   *  {pm: the median of hers, nt: the top «not her», n90: the 90th «not her»} on the newest 60 «not her» */
  function dtwShadow(P, NB) {
    if (P.length < 2) return null;
    const ps = P.map((bag, bi) => { let b = -1; P.forEach((o, oi) => { if (oi !== bi) b = Math.max(b, dtwSim(o, bag)); }); return b; });
    const ns = NB.slice(-60).map((bag) => { let b = -1; for (const o of P) b = Math.max(b, dtwSim(o, bag)); return b; }).sort((a, b) => a - b);
    const med = (a) => a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] : -1;
    return { pm: +med(ps).toFixed(3), nt: ns.length ? +ns[ns.length - 1].toFixed(3) : -1, n90: ns.length ? +ns[Math.floor(ns.length * .9)].toFixed(3) : -1 };
  }
  function Model(saved) {
    const M = { mu: null, pos: [], neg: [], tpl: [], tplBag: [], line: 1, armed: false, recall: 0, wrong: 0, built: 0 };
    if (saved && Array.isArray(saved.pos)) {
      M.pos = saved.pos.map((b) => b.map((x) => f8(unpack(x))));
      M.neg = (saved.neg || []).map((b) => b.map((x) => f8(unpack(x))));
      M.wrong = +saved.wrong || 0;
    }
    /** a burst the NAS judged: its embeddings (arrays of 96, nulls skipped) and whether it was her name */
    M.add = function (embs, called) {
      const bag = thin(embs || []).map((e) => f8(q8(e)));
      if (bag.length < 3) return false;
      const to = called ? M.pos : M.neg;
      to.push(bag); if (to.length > (called ? MAX_POS : MAX_NEG)) to.shift();
      M.dirty = true; return true;
    };
    /** centred on the house's sound (mu), unit length */
    function ctr(e) { if (!M.mu) return e; const o = new Float32Array(e.length); for (let i = 0; i < e.length; i++) o[i] = e[i] - M.mu[i]; return unit(o); }
    M.ctr = ctr;
    function best(e, tpl, skipBag) { let b = -1; for (let i = 0; i < tpl.length; i++) if (M.tplBag[i] !== skipBag) { const c = cos(e, tpl[i]); if (c > b) b = c; } return b; }
    /** a burst's score: the best two looks in a row (both must pass), templates of `skipBag` left out */
    function bagScore(bag, skipBag) {
      let s = -1, prev = -1;
      for (const e of bag) { const c = best(e, M.tpl, skipBag); s = Math.max(s, Math.min(prev, c)); prev = c; }
      return s;
    }
    M.build = function () {
      M.built++; M.dirty = false;
      // the house's sound: the mean of every embedding kept (her name and not), then everything centred on it
      const every = [].concat.apply([], M.neg.concat(M.pos));
      M.mu = null;
      if (every.length) { const mu = new Float32Array(DIM); for (const e of every) for (let i = 0; i < DIM; i++) mu[i] += e[i] / every.length; M.mu = mu; }
      const P = M.pos.map((b) => b.map(ctr)), NB = M.neg.map((b) => b.map(ctr));
      const all = [].concat.apply([], NB), N = all.length <= NEG_RANK ? all : all.filter((_, i) => i % Math.ceil(all.length / NEG_RANK) === 0);
      M.tpl = []; M.tplBag = [];
      if (P.length < 2) { M.armed = false; M.line = 1; return; }
      P.forEach((bag, bi) => {
        const ranked = bag.map((e) => {
          let across = 0;   // how alike it is to the other «her name» bursts (the mean of each one's best)
          P.forEach((o, oi) => { if (oi !== bi) { let m = -1; for (const x of o) m = Math.max(m, cos(e, x)); across += m; } });
          across /= P.length - 1;
          let neg = -1; for (const x of N) neg = Math.max(neg, cos(e, x));
          return { e, k: across - Math.max(neg, 0) * .9 };
        }).filter((r) => r.k > 0).sort((a, b) => b.k - a.k).slice(0, 3);
        for (const r of ranked) { M.tpl.push(r.e); M.tplBag.push(bi); }
      });
      let negTop = -1; for (const bag of NB) negTop = Math.max(negTop, bagScore(bag, -1));
      M.line = Math.max(MIN_LINE, negTop + MARGIN);
      const ps = P.map((bag, bi) => bagScore(bag, bi));
      // night 1 (recall 0 at the floor line .55 on the tablet): what the two sides really score, for her heartbeat
      M.negTop = negTop; M.posMed = ps.length ? ps.slice().sort((a, b) => a - b)[Math.floor(ps.length / 2)] : -1;
      // cycle 37: numbers only, for the morning; in the learning worker only (up to ~1 s of sums: never on the page's thread)
      if (typeof window === "undefined") { try { M.dtw = dtwShadow(P, NB); } catch (e) { M.dtw = null; } }
      M.recall = ps.length ? ps.filter((s) => s >= M.line).length / ps.length : 0;
      M.armed = P.length >= 6 && M.neg.length >= 20 && M.recall >= .5 && M.tpl.length > 0;
    };
    /** one look: the score of the last two embeddings (null until there are two) */
    M.score = function (prev, cur) { if (!prev || !cur || !M.tpl.length) return -1; return Math.min(best(ctr(unit(prev)), M.tpl, -2), best(ctr(unit(cur)), M.tpl, -2)); };
    M.hit = (prev, cur) => M.armed && M.score(prev, cur) >= M.line;
    /** she woke on a burst that the NAS then said wasn't her name: learnt like any «not her», counted */
    M.wrongWake = function (embs) { M.wrong++; return M.add(embs, false); };
    M.save = () => ({ pos: M.pos.map((b) => b.map((e) => pack(q8(e)))), neg: M.neg.map((b) => b.map((e) => pack(q8(e)))), wrong: M.wrong });
    /** what build() found, to carry from a worker (spot.js learns off the page's thread) */
    M.built0 = () => ({ mu: M.mu ? Array.from(M.mu) : null, tpl: M.tpl.map((e) => Array.from(e)), tplBag: M.tplBag, line: M.line, recall: M.recall, armed: M.armed, negTop: M.negTop, posMed: M.posMed, dtw: M.dtw || null });
    M.apply = (r) => { M.mu = r.mu ? Float32Array.from(r.mu) : null; M.tpl = r.tpl.map((e) => Float32Array.from(e)); M.tplBag = r.tplBag; M.line = r.line; M.recall = r.recall; M.armed = r.armed; M.negTop = r.negTop; M.posMed = r.posMed; M.dtw = r.dtw || null; M.dirty = false; M.built++; };
    M.stats = () => ({ p: M.pos.length, n: M.neg.length, t: M.tpl.length, line: +M.line.toFixed(3), rec: +M.recall.toFixed(2), armed: M.armed, wrong: M.wrong,
      nt: M.negTop == null ? -1 : +(+M.negTop).toFixed(3), pm: M.posMed == null ? -1 : +(+M.posMed).toFixed(3), dw: M.dtw || null });
    if (M.pos.length) M.build();
    return M;
  }
  const api = { Model, unit, cos, q8, f8, pack, unpack, DIM, dtwSim, dtwShadow };
  root.SpotCore = api;
  // in a worker: one learning a message ({saved} in, what it found out)
  if (typeof importScripts === "function" && typeof window === "undefined" && typeof onmessage !== "undefined") {
    onmessage = (ev) => { try { const M = Model(ev.data.saved); M.build(); postMessage({ ok: true, r: M.built0() }); } catch (e) { postMessage({ ok: false, err: String(e) }); } };
  }
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof self !== "undefined" ? self : this);
