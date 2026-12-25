// kept.js: a few little sentences of hers, kept as sound (build 91).
// What she says at the same moment every time needs nobody at Google: «يلا نغني سوا!» over the first notes of a song, «نغني واحدة تانية؟» after it,
// «أيوه؟ أنا هنا.» to her bare name. Her own voice said them once (the bench on the house's NAS, farida/tests/bench/), and they are heard the moment they are wanted:
// no waiting, no minutes, and they are there with no internet too. kept/book.js: window.FaridaKeptBook = {kind: [{id, t: "her words", file, dur}, …]}.
//   FaridaKept.has(kind) · .pick(kind) → the one said longest ago, or null · .pcm(x) → its sound for talk.js (24 kHz, Int16) · .buf(x) → for a context of songs.js
//   FaridaKept.said(x): it was heard (its turn is over) · .hb() how many were heard today, by kind
(function (W) {
  "use strict";
  const at = {}, n = {}; let from = null, book = {}, k = 0;
  const all = (kind) => { if (W.FaridaKeptBook !== from) { from = W.FaridaKeptBook; book = from && typeof from === "object" ? from : {}; } return (Array.isArray(book[kind]) ? book[kind] : []).filter((x) => x && x.id && x.file && x.t); };
  /** the one said longest ago; those never said yet in their order, begun anywhere (she comes up several times a day: not always with the same one) */
  function pick(kind) {
    const l = all(kind); if (!l.length) return null; const s = Math.floor(Math.random() * l.length), o = l.slice(s).concat(l.slice(0, s)); return o.reduce((a, b) => ((at[b.id] || 0) < (at[a.id] || 0) ? b : a));
  }
  /** a certain one, by its id (a number of her count) */
  const one = (id) => { all(""); for (const q of Object.keys(book)) { const x = all(q).find((y) => y.id === id); if (x) return x; } return null; };
  const got = new Map(), GOT = 60;   // the sounds, decoded, a second or two each: the last sixty that were said (build 101: the reading game has 357 of them, and all of them held would be tens of MB)
  async function buf(x, rate) {
    rate = rate || 48000; const key = x.id + "@" + rate; if (got.has(key)) { const p = got.get(key); got.delete(key); got.set(key, p); return p; }
    const p = (async () => { const r = await W.fetch(x.file); if (!r.ok) throw new Error(x.id + ": no sound (" + r.status + ")"); const O = W.OfflineAudioContext || W.webkitOfflineAudioContext; return await new O(1, 1, rate).decodeAudioData(await r.arrayBuffer()); })();
    got.set(key, p); p.catch(() => got.delete(key)); while (got.size > GOT) got.delete(got.keys().next().value); return p;
  }
  /** as her voice comes from Google: 24 kHz, 16 bits */
  async function pcm(x) { const b = await buf(x, 24000), f = b.getChannelData(0), o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) o[i] = Math.max(-32768, Math.min(32767, Math.round(f[i] * 32767))); return o; }
  function said(x) { at[x.id] = ++k; const kind = Object.keys(book).find((q) => book[q].includes(x)) || "?"; n[kind] = (n[kind] || 0) + 1; }
  /** decoded before they are wanted: the first «أيوه؟» of the day is as quick as the others */
  const warm = (kinds) => Promise.all([].concat(kinds).flatMap((q) => all(q).map((x) => buf(x, q === "sing" ? 48000 : 24000).catch(() => null))));
  /** … of the day: h(ere) s(ing) m(ore), and g = the sentences of hide and seek (its numbers aren't counted) */
  function hb() { const o = {}; for (const q of Object.keys(n)) { const c = /^(?:here|sing|more)$/.test(q) ? q[0] : q === "num" ? "" : "g"; if (c) o[c] = (o[c] || 0) + n[q]; } return Object.keys(o).map((c) => c + o[c]).join(".") || "0"; }
  W.FaridaKept = { has: (kind) => all(kind).length > 0, all, one, pick, buf, pcm, said, warm, hb };
})(typeof window === "undefined" ? globalThis : window);
