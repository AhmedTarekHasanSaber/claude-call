// rps.js: «حجرة ورقة مقص» with his hand in front of her camera (night 1, Dec 21, his ask «ركز علي التفاعل علي الشاشه»).
// Gemini's tool `rps` (voice-tablet.js) starts a round: the three words count down big on her screen (no sound: she
// says them herself in the talk if she likes), then for ~1.5 s her hand models (faces.js handsOnce → hands-core rpsOf,
// on the tablet, nothing kept) read his hand: a fist = rock, an open hand = paper, two fingers = scissors. Her own
// pick is random, shown beside his; her eyes win (joy + confetti), lose (sad, then a laugh) or tie (surprised). The
// tool's answer tells her both picks and who won, so she says it in her own words. Looks only; taps never count as
// her «silent» double tap (data-nodbl).
(function () {
  "use strict";
  const W = window, AR = { rock: "حجرة", paper: "ورقة", scissors: "مقص" }, BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };
  const R = W.Rps = { busy: false, n: 0, wins: 0, losses: 0, ties: 0, last: null, pick: null, read: null, wait: (ms) => new Promise((ok) => setTimeout(ok, ms)) };
  let box = null;
  // safety review: asleep (screen off, her drawn sleep, dozing) = no words on her screen and no faces from a game
  const asleep = () => !!(W.FaridaAsleep || document.hidden || (W.Talk && W.Talk.S && W.Talk.S.asleep) || (W.Face && (W.Face.sleeping || W.Face.dozing)));
  R.asleep = asleep;
  function show(html) {
    if (html && asleep()) html = "";
    if (!box) {
      box = document.createElement("div"); box.id = "rps"; box.setAttribute("data-nodbl", "1");
      box.style.cssText = "position:fixed;left:0;right:0;bottom:8%;text-align:center;font:700 9vh Manrope,'Noto Sans Arabic',sans-serif;color:#7fe3ff;z-index:40;pointer-events:none;transition:opacity .32s cubic-bezier(.5,0,.75,0);direction:rtl;text-shadow:0 0 24px rgba(127,227,255,.35)";
      document.body.appendChild(box);
    }
    box.innerHTML = html; box.style.opacity = html ? "1" : "0";
  }
  const face = (fn) => { try { if (W.Face && !asleep()) fn(W.Face); } catch (e) {} };
  const fx = (n) => { try { if (W.Fx && !asleep()) W.Fx.play(n, { why: "rps" }); } catch (e) {} };
  /** his hand over the next ~1.6 s: the most seen of rock / paper / scissors, or null */
  async function readHand(ms) {
    const seen = { rock: 0, paper: 0, scissors: 0 }, end = Date.now() + (ms || 1600);
    while (Date.now() < end) {
      let x = null; try { x = W.Faces && W.Faces.handsOnce ? await W.Faces.handsOnce() : null; } catch (e) { x = null; }
      if (x && x.rps && seen[x.rps] != null) seen[x.rps]++;
      await R.wait(120);
    }
    const best = Object.keys(seen).sort((a, b) => seen[b] - seen[a])[0];
    return seen[best] ? best : null;
  }
  /** one round → {result} for the talk */
  async function round() {
    if (R.busy) return { result: "اللعبة شغالة فعلاً، استني الدور ده يخلص." };
    R.busy = true;
    try {
      face((F) => F.set("excited", 2600));
      for (const w of ["حجرة…", "ورقة…", "مقص!"]) { show(w); face((F) => F.bounce()); await R.wait(700); }
      if (asleep()) { show(""); return { result: "نامت قبل ما الدور يخلص." }; }
      const his = await readHand(1600), mine = ["rock", "paper", "scissors"][Math.floor(Math.random() * 3)];
      R.read = his; R.pick = mine; R.n++;
      if (asleep()) { show(""); return { result: "نامت قبل ما الدور يخلص." }; }
      if (!his) {
        show("<div style='font-size:.55em'>مشفتش إيدك</div>"); face((F) => F.set("confused", 2000));
        setTimeout(() => show(""), 2600);
        return { result: `مشفتش إيده قدام الكاميرا (أو مكانتش واضحة). إنتي كنتي هتلعبي ${AR[mine]}. قوليله يرفع إيده قدام عينيكي أوضح ونلعب تاني.`, say: "مشفتش إيدك، ارفعها قدام عينيا ونلعب تاني" };
      }
      const res = his === mine ? "tie" : BEATS[mine] === his ? "me" : "him";
      R.last = res; if (res === "me") R.wins++; else if (res === "him") R.losses++; else R.ties++;
      show(`<div style='font-size:.5em;opacity:.8'>إنت: ${AR[his]} · أنا: ${AR[mine]}</div><div>${res === "tie" ? "تعادل!" : res === "me" ? "كسبت!" : "كسبتني!"}</div>`);
      if (res === "me") { face((F) => { F.set("joy", 2200); F.bounce(); }); fx("confetti"); }
      else if (res === "him") { face((F) => F.set("sad", 1300)); setTimeout(() => face((F) => { F.set("giggle", 1600); F.bounce(); }), 1300); }
      else face((F) => F.set("surprised", 1500));
      setTimeout(() => show(""), 3200);
      const who = res === "tie" ? "تعادل" : res === "me" ? "إنتي كسبتي" : "هو كسب";
      const say = `إنت ${AR[his]} وأنا ${AR[mine]}، ${res === "tie" ? "تعادل!" : res === "me" ? "كسبتك!" : "كسبتني!"}`;
      return { say, result: `هو لعب ${AR[his]} وإنتي ${AR[mine]}: ${who}. (النتيجة لحد دلوقتي: إنتي ${R.wins}، هو ${R.losses}، تعادل ${R.ties}.) قوليله النتيجة بالمصري بخفة دم في جملة، واسأليه لو عايز دور تاني.` };
    } finally { R.busy = false; }
  }
  R.tool = async (a) => {
    a = a || {};
    if (a.action === "end") { show(""); R.hiding = false; const t = `خلصنا: إنتي ${R.wins}، هو ${R.losses}، تعادل ${R.ties}.`; R.wins = R.losses = R.ties = 0; return { result: t }; }
    return await round();
  };
  // ---- «رافع كام صباع؟»: the fingers he holds up (both hands), the most seen count over ~1.4 s, shown big
  const AD = "٠١٢٣٤٥٦٧٨٩", arNum = (n) => String(n).replace(/\d/g, (d) => AD[d]);
  R.counts = 0;
  R.count = async () => {
    if (R.busy) return { result: "استني ثانية، عينيا مشغولة." };
    R.busy = true;
    try {
      face((F) => F.set("curious", 1600));
      const seen = {}, end = Date.now() + 1400; let hands = 0;
      while (Date.now() < end) {
        let x = null; try { x = W.Faces && W.Faces.handsOnce ? await W.Faces.handsOnce() : null; } catch (e) { x = null; }
        if (x && x.fingers != null) { seen[x.fingers] = (seen[x.fingers] || 0) + 1; hands = Math.max(hands, x.nh || 1); }
        await R.wait(100);
      }
      const ks = Object.keys(seen); R.counts++;
      if (asleep()) { show(""); return { result: "نامت قبل ما تعدّ." }; }
      if (!ks.length) { show("<div style='font-size:.55em'>مشفتش إيدك</div>"); setTimeout(() => show(""), 2400); return { result: "مشفتش إيده قدام كاميرتك. قوليله يرفع إيده قدام عينيكي أوضح وتعدّي تاني.", say: "مشفتش إيدك، ارفعها قدام عينيا" }; }
      const n = +ks.sort((a, b) => seen[b] - seen[a])[0];
      show(`<div style='font-size:1.6em'>${arNum(n)}</div>`); face((F) => { F.set("happy", 1800); F.bounce(); });
      setTimeout(() => show(""), 2600);
      return { say: `إنت رافع ${n} ${n === 1 ? "صباع" : n === 2 ? "صباعين" : "صوابع"}`, result: `شايفة ${n} ${n === 1 ? "صباع" : n === 2 ? "صباعين" : "صوابع"} مرفوعين${hands > 1 ? " (بإيدين)" : ""}. قوليله العدد بالمصري، ولو طفل شجّعيه.` };
    } finally { R.busy = false; }
  };
  // ---- «استغماية»: she shuts her eyes and counts to ten on her screen while he hides, then looks around for him; his
  //      face back in front of her (Faces.here) = «لقيتك!» (joy + confetti). Looks + words on her screen only; if the
  //      talk is still open she is told, so she can say it. At most 90 s of looking.
  R.hides = 0; R.hiding = false;
  R.hide = async (o) => {
    if (R.busy || R.hiding) return { result: "اللعبة شغالة فعلاً." };
    R.hiding = true; R.hides++;
    const T0 = W.Talk && W.Talk.S, live0 = T0 && T0.live;   // review: «لقيتك» only into the talk that asked for the game
    const run = R.hideRun = (R.hideRun || 0) + 1;   // review: a newer game ends this one
    const away = () => asleep() || !R.hiding || run !== R.hideRun;   // review: asleep / screen off / ended = the game stops quietly
    const count = (o && o.count) || 10, step = (o && o.step) || 1000, look = (o && o.look) || 90000;
    (async () => {
      try {
        for (let i = 1; i <= count; i++) { if (away()) { show(""); return; } face((F) => F.holdShut(step + 400)); show(arNum(i)); await R.wait(step); }
        if (away()) { show(""); return; }
        face((F) => F.holdShut(0)); show("<div style='font-size:.6em'>جاهز ولا لأ؟ جاية!</div>");
        face((F) => { F.blink(); F.set("curious", 2500); });
        await R.wait(1200);
        const end = Date.now() + look; let dir = 1, found = false, gone = !(W.Faces && W.Faces.here > 0), said = false;
        while (Date.now() < end) {
          if (away()) { show(""); return; }
          const here = W.Faces && W.Faces.here > 0;
          if (!here) gone = true;
          else if (gone) { found = true; break; }   // review: he must have hidden (out of her sight) before she finds him
          else if (!said) { said = true; show("<div style='font-size:.6em'>لسه شايفاك! استخبى بجد</div>"); }
          face((F) => F.look(dir * .7, (Math.random() - .5) * .5, 1100)); dir = -dir;
          await R.wait(1200);
        }
        if (away()) { show(""); return; }
        if (found) {
          show("لقيتك!"); face((F) => { F.set("joy", 2400); F.bounce(); }); fx("confetti");
          const T = W.Talk && W.Talk.S;
          if (T && T.state === "open" && !T.gated && T.live && T.live === live0 && !T.live.closed && T.live.sayWhenFree && !(W.Shush && W.Shush.silent))
            T.live.sayWhenFree("(معلومة من شاشتك: لقيتيه في الاستغماية! قوليله «لقيتك!» بفرحة.)", "hide-found");
          R.lastHide = "found";
        } else { show("<div style='font-size:.6em'>استخبيت حلو أوي!</div>"); face((F) => F.set("surprised", 1800)); R.lastHide = "lost"; }
        setTimeout(() => show(""), 2600);
      } finally { if (run === R.hideRun) { R.hiding = false; face((F) => F.holdShut(0)); } }
    })();
    return { say: `يلا استخبى! هعدّ لحد ${arNum(count)}`, result: `غمّضتي وبتعدّي لحد ${count} على شاشتك، وبعدين هتدوري عليه بعينيكي ولما وشه يبان قدامك هتلاقيه. قوليله «يلا استخبى!» بس.` };
  };
  R._show = show; R._read = readHand;
})();
