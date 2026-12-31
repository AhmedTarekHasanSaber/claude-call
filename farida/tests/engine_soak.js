// node farida/tests/engine_soak.js [first seed] [evenings] [minutes each] [v]: whole made-up evenings in front of her, on the fast
// clock of engine_fake.js with the real talk.js: people call her, talk to each other, a TV, coughs, he talks over her, stops in
// the middle; Google drops a line, answers with nothing, says «بعته» and calls nothing; the net goes and comes back; the NAS
// mishears a name. engine_test.js pins what we thought of; this finds what we didn't (Dec 23, «عايز حل نهائي لمشكله التواصل دي»).
// What must hold every moment of it:
//   · never a sound of hers in a talk nobody called her into (his first complaint)
//   · a call that was heard is answered; words to her in a talk are answered, or the talk ends properly
//   · never the answer to an old question after a new one
//   · nothing stays stuck: her voice paused, a turn open, a talk open with nothing happening
//   · KIDS=1 (build 87): children in the room, noise in bursts with not a word in it for most of the evening: she never stands still in the middle of a word for it for longer than a word takes to
//     be written, and all the others hold as before. One burst in eight has a word or two in it, said to nobody
//   · every voice has a lag of its own at Google: near her a word is written 0.5-1.3 s after it was said, from across the room 1.3-2.9 s (Fable, Dec 24: with one lag for all of them the
//     evenings could not show that a slow voice was answered on half of its question)
// Prints each broken rule with its seed (the same seed = the same evening), then the numbers; «no errors» when nothing broke.
"use strict";
const { world } = require("./engine_fake.js");
const FROM = +process.argv[2] || 1, COUNT = +process.argv[3] || 6, MIN = +process.argv[4] || 8, V = process.argv.includes("v");
const FALSE = +process.env.FALSE || .04, KIDS = !!process.env.KIDS, KIDW = ["لا", "هييه", "ماما", "خدي", "مش عايزة", "يا سلام"];
const rng = (a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ASKS = ["الساعة كام دلوقتي", "عاملة ايه النهارده", "احكيلي حكاية قصيرة", "عاصمة فرنسا ايه", "قوليلي نكتة", "الجو عامل ايه برا", "انا زهقان اوي", "القطة بتقول ايه", "يعني ايه كسوف", "سبعة في تمانية كام"];
const DO = ["شغلي التلفزيون", "اقفلي التلفزيون", "وطي صوت التلفزيون", "شغلي قرآن على ياسمينا", "افتحي نتفلكس"];
const OTHERS = ["هات المفتاح من فوق الترابيزة", "الماتش النهارده الساعة تسعة", "ماما عايزة تنام بدري", "وفي نشرة الاخبار الليلة", "انت اكلت ولا لسه", "اقفل الباب وراك", "الحلقة دي حلوة اوي"];
const fails = [], all = { calls: 0, heard: 0, answered: 0, waits: [], follow: 0, fAnswered: 0, fWaits: [], missed: 0, patient: 0, uncalled: 0, talks: 0, drops: 0, blanks: 0, lies: 0, quiet: 0, errors: 0, stills: [] };

async function evening(seed) {
  const r = rng(seed * 7919), p = (x) => r() < x, pick = (l) => l[Math.floor(r() * l.length)], rnd = (a, b) => a + r() * (b - a);
  const W = world({ room: rnd(-66, -54), echo: rnd(-52, -40) }), G = W.G, N = W.N, S = W.S;
  const bad = (what) => { const k = seed + ": " + what; fails.push(k + "\n     tl " + (S.tl || []).slice(-14).join(" | ") + "\n     st " + JSON.stringify([S.state, S.awake, S.doubt, S.gated, !!S.turn, S.paused, S.waitAt && W.now - S.waitAt, S.lastEnd, S.offWhy]) + (V ? "\n     " + S.logs.slice(-26).map((l) => String(l).slice(0, 170)).join("\n     ") + "\n     asked: " + G.turns.slice(-4).map((t) => Math.round(t.at || 0) + " " + String(t.all || "").replace(/\s+/g, " ").slice(-90)).join(" ¶ ") : "")); };
  W.keep = true; let nodeAt = 0, idNow = 0;
  const said = [], byId = {}, segs = W.segs;   // said = what was said to her (or to somebody else): {seg, to: "her" | "them", name, text}
  const under = (from, to) => segs.filter((s) => s.text && s.to > from && s.from < to);
  // the NAS's ears: what was said in the last seconds
  let lastHear = null;
  N.hear = () => {
    if (W.net === false && p(.5)) return null;
    if (p(.03)) return null;   // busy
    const l = under(W.now - 4500, W.now), c = l.find((s) => s.name); N.hearMs = rnd(300, 1900);
    if (c && p(.9)) { lastHear = { real: true }; c.heardName = true; return { text: c.text, name: true, sure: p(.55) }; }
    if (p(FALSE)) { lastHear = { real: false }; return { text: "فريدة", name: true, sure: false }; }   // it mishears a name in the room's talk (Dec 23, a morning with a TV: 122 of 124; FALSE=.6)
    return { text: l.map((s) => s.text).join(" "), name: false };
  };
  N.again = () => { const real = !lastHear || lastHear.real, name = real ? p(.82) : p(.08); if (!real && name) W.lied = W.now; return { name, ms: rnd(400, 2200) }; };
  // Google's ears write what was said, now and then a bit wrong; a name only when it was said
  G.pen = (t) => (p(.05) ? t.split(" ").slice(0, -1).join(" ") || t : t);
  const evil = [pick(ASKS), pick(DO)];   // words that break Google's line every time they are asked in their plain form (measured Dec 23: 1011, 6 of 6)
  G.answer = (t, ws, k, turn) => {
    const id = G.ans + 1, drop = p(.02) || (evil.some((x) => t.endsWith(x)) && !/الخط قطع/.test(turn && turn.all || "")); byId[id] = { text: t, at: W.now };
    if (drop) { all.drops++; W.later(() => ws.drop(1011, "Internal error occurred."), rnd(100, 900)); return { silent: 1 }; }
    if (p(.03)) { all.blanks++; return { silent: 1 }; }
    const them = OTHERS.some((x) => t.endsWith(x)) || !t.trim() || (KIDS && t.split(" ").every((x) => KIDW.join(" ").includes(x))), ms = rnd(700, 2400);
    if (them) return p(.9) ? { ms: rnd(400, 1200), tools: [{ name: "stay_quiet", args: {} }], sec: 0 } : { words: "أيوه طبعًا", ms, sec: 1 };
    if (DO.some((x) => t.includes(x))) { if (p(.06)) return { words: "حاضر، بعته.", ms, sec: 1 }; return { ms, tools: [{ name: "send_command", args: { command: t } }], sec: 0 }; }
    if (/ناداكي|ماناديتيش/.test(turn && turn.all || "")) return { ms, tools: [{ name: "send_command", args: { command: t } }], sec: 0 };
    const sec = /حكاية/.test(t) ? rnd(6, 14) : rnd(.9, 3.5);
    if (!ws.pen && ws.old && p(.35)) {   // her words before their sound, now and then with an end she must not say (tail.js, Dec 23)
      const q = r(), again = /ومحدش قال مع السلامة|جاوبيه إنتي دلوقتي/.test(turn && turn.all || ""), l = [["أهو يا باشا الكلام ده كله.", sec * 700]]; let evilEnd = false;
      if (!again && q < .18) { l.push([pick([" مع السلامة.", " باي باي!", " تحب أعملك حاجة تانية؟", " قوليلي لو احتجت حاجة تانية."]), rnd(500, 1300)]); evilEnd = true; } else if (!again && q < .25) { l.length = 0; l.push([pick(["مع السلامة!", "تحب أحكي لك نكتة؟"]), rnd(600, 1400)]); evilEnd = true; }
      if (evilEnd) { all.tails = (all.tails || 0) + 1; byId[id].tail = l.length; }
      return { ms: Math.max(1000, ms), say: l };   // (its first words 0.7 s before its sound, never before the answer it replaces was stopped)
    }
    return { words: "أهو يا باشا الكلام ده", ms, sec, slow: p(.2) };
  };
  G.kick = (t) => { byId[G.ans + 1] = { text: t, at: W.now }; return /ماناديتيش/.test(t) ? { ms: 900, tools: [{ name: "send_command", args: { command: t.split("\n\n").pop() } }], sec: 0 } : { words: "أهو", ms: 900, sec: .8 }; };
  G.toolBack = (fr, ws) => { if ((fr || []).some((x) => x.name === "stay_quiet")) return null; byId[G.ans + 1] = { text: "tool", at: W.now }; return p(.93) ? { words: "بعته يا باشا", ms: rnd(400, 1100), sec: 1 } : null; };
  await W.run(9000);
  const end = W.now + MIN * 60000; let next = W.now + rnd(500, 4000), netBack = 0, talk = null, stuck = {}, still = 0, kidAt = W.now + 2000, lastIds = 0, quietFrom = 0, prevAloud = false, wrote = 0;
  const speak = (text, o) => { const w = text.split(" ").length, s = W.say(text, 260 * w + rnd(100, 500), rnd(-40, -24), o); s.lag = s.db >= -33 ? rnd(500, 1300) : rnd(1300, 2900); return s; };
  const hold = (k, on, ms, what) => { if (!on) { stuck[k] = 0; return; } if (!stuck[k]) stuck[k] = W.now; else if (stuck[k] > 0 && W.now - stuck[k] > ms) { bad(what + " for " + Math.round((W.now - stuck[k]) / 1000) + " s at " + Math.round(W.now % 1e7)); stuck[k] = -1; } };
  while (W.now < end + 50000) {
    await W.run(100);
    if (KIDS && W.now > kidAt && W.now < end) {   // … bursts for 10-50 s, then a breath
      const to = W.now + rnd(10000, 50000), lv = rnd(-42, -25); let at = W.now + 100; while (at < to) { const d = rnd(200, 1400); segs.push({ text: p(.12) ? pick(KIDW) : "", kid: 1, from: at, to: at + d, db: lv + rnd(-4, 4), who: "kid", lag: rnd(700, 2600) }); at += d + rnd(100, 900); } kidAt = to + rnd(3000, 25000);
    }
    const over = W.now > end, talking = segs.some((s) => !s.kid && W.now >= s.from - 60 && W.now < s.to), open = S.state === "open" && S.awake && !S.doubt && !S.gated, loud = W.aloudNow();
    if (netBack && W.now > netBack) { netBack = 0; W.net = true; }
    // ---- somebody does something
    if (!over && !talking && W.now >= next) {
      const last = said[said.length - 1];
      if (open && last && last.to === "her" && loud && p(.12)) { const s = speak(pick(ASKS), { over: true }); s.db = Math.max(s.db, -26); said.push({ seg: s, to: "her", text: s.text, over: true }); next = s.to + rnd(2500, 7000); }
      else if (open && loud) next = W.now + rnd(300, 1200);
      else if (open && p(.72)) { const x = p(.25) ? pick(DO) : pick(ASKS), s = speak(x); said.push({ seg: s, to: "her", text: x }); next = s.to + rnd(2600, 9000); }
      else if (open && p(.4)) { const x = pick(OTHERS), s = speak(x); said.push({ seg: s, to: "them", text: x }); next = s.to + rnd(1500, 6000); }
      else if (p(.12)) { W.say("", rnd(200, 900), rnd(-34, -22), { flat: 1 }); next = W.now + rnd(1200, 5000); }
      else if (p(.05) && !netBack) { W.net = false; netBack = W.now + rnd(3000, 15000); W.hurt = netBack + 8000; for (const x of G.sockets) if (x.readyState < 2) x.drop(1006, ""); next = W.now + rnd(500, 4000); }
      else if (p(.4)) { const x = pick(OTHERS), s = speak(x); said.push({ seg: s, to: "them", text: x }); next = s.to + rnd(700, 8000); }
      else { const only = p(.2), x = only ? "يا فريدة" : "فريدة " + (p(.3) ? pick(DO) : pick(ASKS)), s = speak(x, { name: true }); said.push({ seg: s, to: "her", name: true, only, text: x }); all.calls++; next = s.to + rnd(3000, 11000); }
    }
    // ---- what must hold
    if (loud && !prevAloud) {   // she starts to be heard
      const c = said.filter((x) => x.name && x.seg.from < W.now).pop(), ago = c ? W.now - c.seg.to : 1e9;
      if (talk !== S.openedAt) {   // the first sound of this talk (a line that broke and came back is the same talk)
        const same = S.openWhy === "reconnect" && talk != null; talk = S.openedAt; if (!same) all.talks++;
        if (!same && ago > 20000 && !(W.lied && W.now - W.lied < 15000)) { all.uncalled++; bad("she talks and nobody called her (last call " + Math.round(ago / 1000) + " s ago)"); }
      }
      const node = W.heardAloud[W.heardAloud.length - 1], a = node && byId[node.tag], q = said.filter((x) => x.seg.to < W.now - 400).pop();
      if (a && a.text !== "tool" && q && q.to === "her" && node.tag !== lastIds && a.at < q.seg.from && !q.done) bad("an old answer («" + a.text + "») after a new question («" + q.text + "»)");
      if (node) lastIds = node.tag;
      for (const x of said) if (!x.done && x.to === "her" && x.seg.to < W.now + 200) { x.done = W.now; }
    }
    { const wl = W.win.Talk.WR.lines || 0; if (wl > wrote) { wrote = wl; for (const x of said) if (!x.done && x.to === "her" && x.seg.to < W.now + 200) { x.done = W.now; all.written = (all.written || 0) + 1; } } }   // her voice broke twice: the answer comes in writing
    prevAloud = loud;
    for (const x of said) if (x.to === "her" && !x.done && !x.lost && W.now - x.seg.to > 11000) {
      const later_ = said.some((y) => y !== x && y.seg.from > x.seg.from && y.seg.from < x.seg.to + 11000), hurt = W.hurt && Math.abs(W.hurt - x.seg.to) < 16000, coughs = segs.some((s) => !s.text && s.from > x.seg.from && s.from < x.seg.to + 11000);
      const pre = segs.filter((q) => q.text && q.to <= x.seg.from && x.seg.from - q.to < 20000).pop();   // (the same mouth 10 dB softer a moment later: these evenings throw his level like a die, a real one doesn't)
      x.lost = later_ ? "more" : hurt || W.net === false ? "hurt" : x.name && !x.seg.heardName ? "deaf" : pre && pre.db - x.seg.db > 10 ? "soft" : "LOST";
      if (x.lost === "LOST" && !(x.name ? false : !x.wasOpen)) bad("no answer to «" + x.text + "»" + (coughs ? " (a cough after it)" : "") + " said " + Math.round((W.now - x.seg.to) / 1000) + " s ago" + (x.name ? "" : " in a talk"));
    }
    for (const x of said) if (x.wasOpen == null && W.now >= x.seg.to) x.wasOpen = S.state === "open" && S.awake;
    // what she must not say (a goodbye, an offer) is never heard: its part of the answer, by how loud it is
    for (; nodeAt < W.heardAloud.length && W.heardAloud[nodeAt].t1 < W.now - 200; nodeAt++) {
      const s = W.heardAloud[nodeAt], f = s.buffer.pcm; if (byId[s.tag]) idNow = s.tag; const b = byId[idNow]; if (!f || !b || !b.tail || s.t1 <= s.t0) { if (f) s.buffer.pcm = null; continue; }
      const m = Math.min(Math.round((s.t1 - s.t0) * 24), f.length); let k = 0; for (let i = 0; i < m; i += 24) { const v = Math.abs(Math.round(f[i] * 32768)); if (v > 500 && Math.round((v - 2000) / 200) === b.tail - 1) k++; }
      const L = W.win.Talk.S.live, to = L && L.ans && L.ans.to; if (/تنام/.test((to && to.asked) || b.text)) { b.tail = 0; s.buffer.pcm = null; continue; }   // (he spoke of going to bed: a goodbye is in its place, tail.js LEAVES)
      b.heardBad = (b.heardBad || 0) + k; if (b.heardBad > 60 && !b.told) { b.told = 1; all.tailsHeard = (all.tailsHeard || 0) + 1; bad("a goodbye / an offer nobody asked for was heard (" + b.heardBad + " ms, after «" + b.text + "»)"); } s.buffer.pcm = null;
    }
    hold("paused", S.paused && !S.soft && !S.turn, 1500, "her voice stays paused with nobody talking"); hold("soft", (S.soft && !S.turn) || (!S.paused && S.live && S.live.outGain && S.live.outGain.gain.value !== 1), 3500, "her voice stays soft with nobody talking");
    hold("turn", !!S.turn && !talking, KIDS ? 12000 : 6000, "his turn stays open with nobody talking");
    if (KIDS) {
      const words = segs.some((s) => s.text && s.to > W.now - 3500 && s.from < W.now), st = S.paused && !S.soft && !words; hold("still", st, 2700, "she stands still for a noise");
      if (st) still += 100; else { if (still) { all.stills.push(still); } still = 0; }
    }
    hold("open", S.state === "open" && !S.turn && !loud && !talking && !(W.win.FaridaSure && W.win.FaridaSure.asking && W.win.FaridaSure.asking()), 32000, "a talk stays open with nothing in it");
    hold("think", S.state === "open" && !!S.waitAt && !loud && !talking && W.now - S.waitAt > 0, 26000, "she thinks for ever");
    quietFrom = quietFrom;
  }
  if (S.state === "open") bad("the evening is over and the talk is still open");
  for (const e of W.errors || []) { all.errors++; bad("an exception: " + String(e).slice(0, 300)); }
  for (const x of said) {
    if (x.to !== "her") continue;
    if (x.name) { if (x.seg.heardName) all.heard++; if (x.done) { all.answered++; all.waits.push(x.done - x.seg.to); } }
    { const y = said.find((z) => z.seg.from > x.seg.from); if ((x.wasOpen || x.seg.heardName) && !(y && y.seg.from - x.seg.to < 5500)) { all.patient++; if (!x.done || (y && x.done > y.seg.from)) all.missed++; } }   // he waited 5.5 s and more, and heard nothing before he spoke again
    if (!x.name && x.wasOpen) { all.follow++; if (x.done) { all.fAnswered++; if (!x.over) all.fWaits.push(x.done - x.seg.to); } }
  }
  all.quiet += S.quiets || 0; all.lies += W.lied ? 1 : 0;
  if (V) console.log("seed " + seed + ": " + said.length + " sentences, " + fails.filter((f) => f.startsWith(seed + ":")).length + " broken");
}
(async () => {
  const t0 = Date.now(); for (let i = 0; i < COUNT; i++) await evening(FROM + i);
  const m = (l, q) => { l = l.slice().sort((a, b) => a - b); return l.length ? Math.round(l[Math.min(l.length - 1, Math.floor(l.length * q))]) : "-"; };
  for (const f of fails.slice(0, 40)) console.log(" - " + f);
  console.log((fails.length ? fails.length + " broken rules" : "no errors") + " (" + COUNT + " evenings of " + MIN + " min: calls " + all.calls + ", heard " + all.heard + ", answered " + all.answered + " in " + m(all.waits, .5) + "/" + m(all.waits, .9)
    + " ms; he waited 5.5 s for nothing " + all.missed + "/" + all.patient + "; in talks " + all.fAnswered + "/" + all.follow + " in " + m(all.fWaits, .5) + "/" + m(all.fWaits, .9) + " ms; talks " + all.talks + ", lines dropped " + all.drops + ", answered in writing " + (all.written || 0) + ", empty turns " + all.blanks + ", ends not to be heard " + (all.tails || 0) + (KIDS ? "; she stood still for a noise " + all.stills.length + " times, " + m(all.stills, .5) + "/" + m(all.stills, .9) + "/" + m(all.stills, 1) + " ms" : "") + "; " + Math.round((Date.now() - t0) / 1000) + " s)");
  process.exit(fails.length ? 1 : 0);
})();
