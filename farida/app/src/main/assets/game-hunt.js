// «هاتيلي حاجة لونها أحمر» (build 109, GROWTH.md's bank: «مهمة برّه الشاشة»): a game away from the screen. She asks for a thing of a colour, the child goes and finds one in the
// house and shows it to her, and the tablet itself sees the colour in her small picture (senses.js, 64 × 48: it stays here, nobody else gets it). Three colours, then «كمان ولا لعبة تانية؟».
//   what she sees   the biggest patch of that colour, against how much of it was there while she asked (a red curtain, a pink pyjama: such a colour isn't even asked for). Twice running = shown
//   what they say   «جبتها!», «أهي!» = she looks better: seen, or «قربيها شوية», and the second time she believes it. «مش لاقية» = where to look, then another colour. What they shout to
//                   each other on the way isn't said to her
//   nobody comes    a word after 35 s, another one 35 s later, and that is the end of it
// Pure words and numbers; the two splashes in her eyes are pictures like the others' (FaridaPics.by).
(function (W) {
  "use strict";
  const X = W.FaridaGames; if (!X || !X.kit) return; const K = X.kit, FW = 64, FH = 48, DARK = 24, SHOWN = .035, WORN = .02, SLOW = 35000, LOOK = 4500, STAYS = 700;
  /** [id, said of a thing (she), the colour's name, its light and dark for the splash, is this pixel it? (hue 0-360, saturation, value 0-1), where it is found] */
  const L = [
    ["red", "حمرا", "أحمر", ["#ff5a5f", "#c81e33"], (h, s, v) => (h >= 342 || h < 9) && s > .5 && v > .22, "عربية لعبة، أو تيشيرت، أو مكعب"],
    ["yellow", "صفرا", "أصفر", ["#ffe14d", "#d9a400"], (h, s, v) => h >= 44 && h < 70 && s > .45 && v > .26, "مكعب، أو قلم ألوان، أو بطة لعبة"],
    ["green", "خضرا", "أخضر", ["#6fdc6b", "#1f8f3a"], (h, s, v) => h >= 80 && h < 168 && s > .3 && v > .17, "قلم ألوان، أو لعبة، أو هدوم"],
    ["blue", "زرقا", "أزرق", ["#5aa2ff", "#1c4fc4"], (h, s, v) => h >= 196 && h < 254 && s > .4 && v > .2, "كشكول، أو بنطلون، أو لعبة"],
    ["pink", "بمبي", "بمبي", ["#ff9fd0", "#d9468f"], (h, s, v) => h >= 300 && h < 345 && s > .22 && v > .2 && s + v > .62, "عروسة، أو توكة، أو هدوم"],
  ], by = Object.fromEntries(L.map((x) => [x[0], x]));
  /** how much of her picture the biggest patch of this colour takes (0 … 1): one thing held up, not specks all over the room */
  const mask = new Uint8Array(FW * FH), stack = new Int32Array(FW * FH);
  /** a yellow lamp makes a pink doll orange: what is nearly grey in the room says how much of its light is missing (31 photos under five lights: a pink or a yellow thing seen 1 time of 4 without this) */
  function light(px) { let r = 0, g = 0, b = 0, k = 0; for (let j = 0; j < px.length; j += 16) { const mx = Math.max(px[j], px[j + 1], px[j + 2]), d = mx - Math.min(px[j], px[j + 1], px[j + 2]); if (mx > 40 && mx < 250 && d < mx * .55) { r += px[j]; g += px[j + 1]; b += px[j + 2]; k++; } } if (k < 60) return [1, 1]; return [Math.max(.72, Math.min(1.3, g / r)), Math.max(.8, Math.min(1.9, g / b))]; }
  function patch(px, id) {
    const is = by[id][4], n = FW * FH, [kr, kb] = light(px); let best = 0;
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const r = Math.min(255, px[j] * kr), g = px[j + 1], b = Math.min(255, px[j + 2] * kb), mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); if (d < 20) { mask[i] = 0; continue; }
      let h = mx === r ? (g - b) / d : mx === g ? 2 + (b - r) / d : 4 + (r - g) / d; h = (h * 60 + 360) % 360; mask[i] = is(h, d / mx, mx / 255) ? 1 : 0;
    }
    for (let i = 0; i < n; i++) if (mask[i] === 1) {
      let k = 0, c = 0; stack[k++] = i; mask[i] = 2;
      while (k) { const p = stack[--k], x = p % FW; c++; if (x && mask[p - 1] === 1) { mask[p - 1] = 2; stack[k++] = p - 1; } if (x < FW - 1 && mask[p + 1] === 1) { mask[p + 1] = 2; stack[k++] = p + 1; } if (p >= FW && mask[p - FW] === 1) { mask[p - FW] = 2; stack[k++] = p - FW; } if (p < n - FW && mask[p + FW] === 1) { mask[p + FW] = 2; stack[k++] = p + FW; } }
      if (c > best) best = c;
    }
    return best / n;
  }
  /** her small picture now, if there is a new one: {px, at, lum}; null = no camera (tests give their own) */
  const eye = () => { if (H.eye) return H.eye(); const s = W.Senses; return s && s.rgb && Date.now() - s.rgbAt < 2500 ? { px: s.rgb, at: s.rgbAt, lum: s.lum } : null; };
  const now = () => (X.now ? X.now() : Date.now()), q0 = () => { const g = X.state; return g && g.id === "hunt" ? g.q : null; };
  Object.assign(X.LINES, {
    hunt: ["عندي {ليكي|ليك|ليكم} مهمة سرية! {هاتيلي|هاتلي|هاتولي} من البيت حاجة لونها #، و{وريهالي|وريهالي|وروهالي} قدام عينيا! بس براحة، من غير جري!", "يلا مهمة! {دوريلي|دورلي|دورولي} في الأوضة على حاجة لونها #، و{هاتيها|هاتها|هاتوها} أشوفها! على مهل{ك|ك|كم} خالص!"],
    huntNext: ["والمهمة اللي بعدها: {هاتيلي|هاتلي|هاتولي} حاجة لونها #!", "طب دلوقتي عايزة حاجة لونها #!"],
    huntSeen: ["شايفة حاجة #!", "أهي حاجة # قدامي!"], huntNear: ["{قربيها|قربها|قربوها} من عينيا كمان شوية عشان أشوفها كويس!", "فين؟ {ارفعيها|ارفعها|ارفعوها} قدام عينيا كده!"],
    huntTrust: ["مش شايفاها كويس من هنا، بس أنا {مصدقاكي|مصدقاك|مصدقاكم}!"], huntHint: ["{دوري|دور|دوروا} على حاجة لونها #! ممكن تكون "], huntSlow: ["أنا لسه {مستنياكي|مستنياك|مستنياكم}! حاجة لونها #!"], huntSwap: ["ولا يهم{ك|ك|كم}! نغيّر اللون!"],
  });
  const CLAIM = / (?:ا?هي|اهه?ي|ا?هو|اهه?و|اهم|لقيت\S*|لقينا\S*|جبت\S*|جبنا\S*|شوفي\S*|بصي\S*|معايا|معانا|خدي\S*|اتفضلي|حلوه دي|دي|ده|كده) /, NOT = / (?:مش|مفيش|ماليش|لسه|استني\S*|فين|ليه|ازاي|ايه|مين|انا عايز\S*|تاني) /, WHO = / (?:ماما|بابا|تيته|جدو) /;
  // … and what is no «here it is» at all (the review of Dec 26: «بصي أنا وقعت» had «قربيها من عينيا» for an answer): the words that end a game, a body that hurts, «مالقيتش», another game
  const STRONG = / (?:ا?هي|اهه?ي|ا?هو|اهه?و|لقيت\S*|لقينا\S*|جبت\S*|جبنا\S*|اتفضلي) /, BODY = / (?:بطني|راسي|رجلي|ايدي|وجعان\S*|وجعا\S*|واجع\S*|تعبان\S*|بيبي|(?:ال)?حمام|دايخ\S*|نعسان\S*|زعلان\S*) /, DONE = / خلاص كده /;
  const NONE = / (?:ما?لقيت\S*ش|ما?لقتش\S*|ملقتش\S*|ما?لقيناش\S*|مفيش(?: حاجه)?(?: (?:احمر|حمرا|اصفر|صفرا|اخضر|خضرا|ازرق|زرقا|بمبي))?(?= $)|مش (?:لاق|لقي|لقا)\S*) /, ASKS = / (?:يعني ايه|شكله ايه|(?:احمر|اصفر|اخضر|ازرق|بمبي) (?:ايه|ازاي)|انهي لون|لون ايه|عايزه ايه) /;
  const trouble = (t) => K.out(t) || BODY.test(t) || (DONE.test(t) && !STRONG.test(t));
  const claims = (t) => CLAIM.test(t) && !NOT.test(t) && !WHO.test(t) && !NONE.test(t) && !trouble(t) && t.trim().split(" ").length <= 7, wait0 = () => { const q = X.state.q; if (q.over) { q.over = now(); q.slow = 0; } };   // (she answered them: her minute of waiting begins again)
  const G1 = X.GAMES.hunt = {
    title: "هاتيلي لون", can: () => { const e = eye(); return !!(W.FaridaPics && e && e.lum >= DARK); },
    /** a colour asked for longest ago, and none that somebody wears or that hangs in the room now */
    fresh() {
      const M = X.memory, e = eye(), had = q0() && q0().c, l = K.shuffle(L.map((x) => x[0])).filter((c) => c !== had).sort((a, b) => (M.s["u:" + a] || 0) - (M.s["u:" + b] || 0)), share = {}; if (e) for (const c of l) share[c] = patch(e.px, c); const none = l.filter((c) => !(share[c] >= WORN * .4)), free = none.length ? none : l.filter((c) => !(share[c] >= WORN)), c = (free.length ? free : l)[0];
      M.s["u:" + c] = ++M.n; X.state.q = { c, from: now(), over: 0, base: e ? patch(e.px, c) : 0, seen: 0, at: 0, said: 0, h: 0, until: 0 };
    },
    ask(first) { return K.say(first ? "hunt" : "huntNext", by[X.state.q.c][2]); }, again: (k, q) => K.say("huntNext", by[(q || X.state.q).c][2]),
    first: (t) => claims(t), fits: (t) => (claims(t) && STRONG.test(t)) || K.common(t),
    found(trust) { const q = X.state.q, x = by[q.c]; q.got = 1; q.until = 0; H.S[trust ? "trust" : "seen"]++; K.right(""); return this.on(trust ? K.say("huntTrust") : K.join(K.say("good"), K.say("huntSeen", x[1]))); },
    on: (line) => K.then(line),
    answer(t) {
      const q = X.state.q; if (q.got) return null; if (NONE.test(t) && !trouble(t)) return this.hint(); if (!claims(t)) return null; const e = eye(); wait0();
      if (e && patch(e.px, q.c) >= SHOWN) return this.found(false); q.said++; if (q.said > 1 || !e || e.lum < DARK) return this.found(true);
      q.until = now() + LOOK; return K.say("huntNear");
    },
    miss() { return ""; },
    hint() { const q = X.state.q, x = by[q.c]; q.h++; wait0(); if (q.h > 1) return this.give(); return K.say("huntHint", x[2]) + x[5] + "!"; },
    give() { X.state.q.got = 1; return this.on(K.say("huntSwap")); },
    repeat() { wait0(); return this.ask(false); },
    waits: () => { const q = q0(); return q && !X.state.ask ? 2 * SLOW + 25000 : 0; },
    /** on the way there and back they talk to each other, not to her */
    own(txt, whole, toHer) { const g = X.state, q = q0(); if (!q || g.ask || toHer) return null; const t = X.flat(txt); if (!t.trim()) return "wait"; if (trouble(t) || K.asks(t)) return null;
      if (claims(t)) return q.got || !q.over ? (whole ? "pass" : "wait") : null;   // («أهي!» as she sees it by herself, or before her next ask is out: it is about the thing she has seen already)
      if (q.got) return null; if (K.common(t) || NONE.test(t) || ASKS.test(t) || / (?:فريده|مش عارف\S*|ساعدين\S*|زهقت) |^ (?:لا|لاء) $/.test(t)) return null; return whole ? "pass" : "wait"; },
    /** under his board nothing runs: the time it stood there isn't theirs */
    held(on) { const q = q0(); if (!q) return; if (on) q.h0 = now(); else if (q.h0) { const d = now() - q.h0; q.h0 = 0; for (const k of ["from", "over", "until"]) if (q[k]) q[k] += d; } },
    beat(t) {
      const g = X.state, q = g.q, T = X.talk; if (g.ask || g.cue || q.got) return false; const e = eye();
      if (!q.over) { if (e && !q.near0) q.base = Math.max(q.base, patch(e.px, q.c)); const o = T.overAt ? T.overAt(q.from) : t; if (!o && t - q.from < 15000) return true; q.over = t; q.at = e ? e.at : 0; return true; }
      g.good = t; if (e && e.at !== q.at) { q.at = e.at; const p = patch(e.px, q.c); H.S.look++; if (p >= SHOWN + (q.until ? 0 : Math.min(q.base, .2))) { if (!q.seen++) q.since = t; } else q.seen = 0; if (q.seen >= 2 && t - q.since >= STAYS) return this.tells(this.found(false)); }
      if (q.until) { if (t < q.until) return true; q.until = 0; K.fire(); if (q.said > 1) return this.tells(this.found(true)); }
      if (t - q.over > 2 * SLOW + 30000) { X.end("nobody comes"); return true; }   // (a room that never is quiet, a television: it ends all the same)
      if (T.quiet && !T.quiet()) return true;   // somebody is speaking, she or they
      if (t - q.over > 2 * SLOW) { const l = K.say("quiet"); X.end("nobody comes"); if (l) T.tell(l); return true; }
      if (t - q.over > SLOW && !q.slow) { const o = q.over, l = q.h ? K.say("huntSlow", by[q.c][2]) : this.hint(); q.over = o; q.slow = 1; return this.tells(l); } return true;
    },
    tells(l) { K.fire(); X.draw(); if (l) K.tell(l); return true; },
    look() { const q = X.state.q; return { eyes: [0, 1].map(() => ({ cells: [{ p: "paint-" + q.c, hot: q.got ? 1 : 0 }] })), dots: [Math.min(3, X.state.ask ? 3 : X.state.rounds % 3), 3] }; },
  };
  /** a splash of paint with a shine on it, and two drops beside it */
  function splash(K1, [a, b]) {
    const c = K1.ctx, g = c.createLinearGradient(-25, -35, 25, 38); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.beginPath();
    // a body, arms that run out of it with a round end each (some longer), and drops that flew off
    for (const [deg, d, r] of [[0, 0, 25], [-80, 33, 8.5], [-35, 29, 9], [8, 35, 7.5], [48, 30, 10], [92, 36, 8], [135, 28, 9.5], [178, 34, 8], [222, 30, 9]]) { const k = (deg * Math.PI) / 180, x = Math.cos(k), y = Math.sin(k); c.moveTo(x * d + r, y * d); c.arc(x * d, y * d, r, 0, Math.PI * 2); if (d) { const w = r * .8, z = 21; c.moveTo(x * d - y * w * .8, y * d + x * w * .8); c.quadraticCurveTo(x * z - y * w * .7, y * z + x * w * .7, x * 16 - y * 15, y * 16 + x * 15); c.lineTo(x * 16 + y * 15, y * 16 - x * 15); c.quadraticCurveTo(x * z + y * w * .7, y * z - x * w * .7, x * d + y * w * .8, y * d - x * w * .8); c.closePath(); } }
    for (const [x, y, r] of [[42, -27, 5], [-41, 33, 4.4], [-42, -33, 3], [30, 43, 2.8]]) { c.moveTo(x + r, y); c.arc(x, y, r, 0, Math.PI * 2); } c.fill("nonzero");
    c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.ellipse(-11, -14, 9, 4.6, -.6, 0, Math.PI * 2); c.fill();
  }
  if (W.FaridaPics && W.FaridaPics.by) for (const x of L) W.FaridaPics.by["paint-" + x[0]] = { id: "paint-" + x[0], name: x[2], the: "ال" + x[2], words: x[2], draw: (K1) => splash(K1, x[3]) };
  X.ORDER.splice(X.ORDER.indexOf("draw"), 0, "hunt");
  const H = W.FaridaHunt = { L, by, patch, claims, eye: null, SHOWN, WORN, DARK, S: { look: 0, seen: 0, trust: 0 }, hb: () => H.S.seen + "." + H.S.trust };
})(typeof window === "undefined" ? globalThis : window);
