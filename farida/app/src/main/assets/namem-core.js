// Dec 22 «فريدة · اسمها» (he approved «ابدأ بتسجيلات اسمها من الموبايل»): her own model for «فريدة», trained on the NAS
// on HIS takes (home-agent/farida_name_train.py). The pure part (node tests: name_test.js):
//  · Head(m): the openWakeWord-style head over the last W speech embeddings (spot.js makes one every 80 ms, the same
//    models the NAS trained on): W×96 → H (relu) → 1 (sigmoid). A burst's first windows are padded with its first
//    embedding, exactly like the trainer.
//  · Shadow(saved): what the head scored on every burst her NAS judged (her name / not her): numbers only, kept per
//    model version; it never wakes her by itself (spot.js wakes on it only with his switch «تصحى على اسمها من التابلت»).
(function (root) {
  "use strict";
  const DIM = 96;
  function Head(m) {
    if (!m || !(m.W > 1) || !(m.H > 1) || !Array.isArray(m.w1) || m.w1.length !== m.W * DIM * m.H) return null;
    const W = m.W, H = m.H, w1 = Float32Array.from(m.w1), b1 = Float32Array.from(m.b1), w2 = Float32Array.from(m.w2), b2 = +m.b2;
    const h = new Float32Array(H);
    return {
      v: +m.v || 0, W, H, thr: +m.thr || .5, rep: m.rep || null,
      /** embs: the burst's embeddings so far (oldest first); → the score of the window ending at the last one */
      score(embs) {
        const n = embs.length; if (!n) return 0;
        h.set(b1);
        for (let k = 0; k < W; k++) {
          const e = embs[Math.max(0, n - W + k)], base = k * DIM;
          for (let d = 0; d < DIM; d++) {
            const x = e[d]; if (!x) continue;
            const row = (base + d) * H;
            for (let j = 0; j < H; j++) h[j] += x * w1[row + j];
          }
        }
        let z = b2; for (let j = 0; j < H; j++) if (h[j] > 0) z += h[j] * w2[j];
        return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
      },
    };
  }
  /** what the head scored on the bursts her NAS judged: per burst its best score; her name / not her from the NAS */
  function Shadow(saved, v) {
    const S = saved && saved.v === v ? saved : { v, pos: [], neg: [], caught: 0, fals: 0, missed: 0, woke: 0, wrong: 0, at: Date.now() };
    const med = (a) => a.length ? a.slice().sort((x, y) => x - y)[a.length >> 1] : -1;
    return {
      S,
      label(best, called, thr) {
        if (!(best >= 0)) return;
        const to = called ? S.pos : S.neg; to.push(+best.toFixed(3)); if (to.length > (called ? 80 : 300)) to.shift();
        if (called) { if (best >= thr) S.caught++; else S.missed++; } else if (best >= thr) S.fals++;
      },
      stats() {
        const nt = S.neg.length ? Math.max.apply(null, S.neg) : -1;
        return { v: S.v, pos: S.pos.length, neg: S.neg.length, pm: med(S.pos), nt, caught: S.caught, fals: S.fals, missed: S.missed, woke: S.woke, wrong: S.wrong, at: S.at };
      },
      /** «clearly good» (his phone shows the switch): ≥ 5 of hers, ≥ 30 others, her median over the line, no false one */
      good(thr) { const s = this.stats(); return s.pos >= 5 && s.neg >= 30 && s.pm >= thr && s.fals === 0 && s.caught >= Math.ceil(s.pos * .7); },
      /** the heartbeat's nmd: v/hers/others/her median %/top other %/caught/false/missed/woke */
      beat() { const s = this.stats(), p = (x) => x < 0 ? "-" : Math.round(x * 100); return [s.v, s.pos, s.neg, p(s.pm), p(s.nt), s.caught, s.fals, s.missed, s.woke].join("/"); },
    };
  }
  const api = { Head, Shadow, DIM };
  root.NameCore = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof self !== "undefined" ? self : this);
