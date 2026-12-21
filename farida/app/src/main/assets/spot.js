// Build 24 (he said Dec 21 «فريدة تعتمد علي نفسها … تتجاوب فجزء من الثانيه اول مايسمعوا اسمهم»): her own ears for her
// name, on the tablet. While someone speaks (ears.js bursts) the sound goes in 80 ms steps to her name models (faces
// runtime: faces-worker.js spotFeed) → embeddings; spot-core.js learns «فريدة» from every burst her NAS judged, and once
// it trusts itself (armed) a match wakes her at once (talk.js), ~1 s after his word instead of 3 or more. Her NAS still
// checks that burst; a «not her» is learnt at once. Only numbers are kept (localStorage "spotModel"), never sound or words.
// Her «نعم؟» (spot.yes): her own voice, made once by Gemini's speech model in her call voice and kept on the tablet
// (localStorage "spotYes"), played the moment her name is spotted and he stops: no internet needed after the first time.
(function () {
  "use strict";
  const C = window.SpotCore, FR = 320, STEP = 4;   // 4 ears frames (20 ms) = 1280 samples = one embedding
  if (!C) return;
  const KEY = "spotModel", YES = "spotYes";
  const log = (m) => { try { window.FaridaLog ? FaridaLog("spot: " + m) : console.log("spot: " + m); } catch (e) {} };
  let saved = null; try { saved = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) {}
  const M = C.Model(saved);
  const S = { on: false, next: 0, stop: 0, embs: [], busy: false, hits: 0, fired: -1, ms: [], err: "", fails: 0, saveT: 0, buildT: 0, yes: null, yesBusy: false, yesN: 0 };
  try { S.yes = JSON.parse(localStorage.getItem(YES) || "null"); } catch (e) {}
  const subs = [];
  const Spot = window.Spot = {
    model: M,
    when: () => true,      // talk.js: only while no talk is open
    onHit(fn) { subs.push(fn); },
    _fire(hit) { for (const f of subs) { try { f(hit); } catch (x) {} } },   // tests
    /** the embeddings of frames [from, to] (their 80 ms ends inside) */
    embsOf(from, to) { return S.embs.filter((x) => x.n >= from && x.n <= to + STEP).map((x) => x.e); },
    /** a burst the NAS judged */
    label(from, to, called) { if (M.add(Spot.embsOf(from, to), !!called)) later(); },
    wrongWake(from, to) { M.wrongWake(Spot.embsOf(from, to)); later(); log("a wrong wake learnt (" + M.wrong + ")"); },
    stats() { const s = M.stats(), ms = S.ms.slice().sort((a, b) => a - b); return Object.assign(s, { hits: S.hits, ms: ms.length ? ms[ms.length >> 1] : -1, err: S.err, yes: !!(S.yes && S.yes.b64) }); },
    /** her «نعم؟» in her own voice, made once (Gemini's speech model, her call voice), then kept on the tablet */
    async makeYes(key, voice, models) {
      if (S.yesBusy || !key || !voice || !window.VoiceSample || (S.yes && S.yes.voice === voice && S.yes.b64) || S.yesN >= 3) return false;
      S.yesBusy = true; S.yesN++;
      try {
        const b64 = await VoiceSample.get({ key, voice, text: "نعم؟", ttsModels: models || [], liveModels: [] });
        if (!b64 || b64.length > 400000) throw new Error("no clip");
        S.yes = { voice, b64, at: Date.now() };
        try { localStorage.setItem(YES, JSON.stringify(S.yes)); } catch (e) {}
        log("her «نعم؟» is kept (" + Math.round(b64.length * .75 / 48) + " ms)"); return true;
      } catch (e) { log("her «نعم؟»: " + String(e.message || e).slice(0, 60)); return false; }
      finally { S.yesBusy = false; }
    },
    hasYes: (voice) => !!(S.yes && S.yes.b64 && (!voice || S.yes.voice === voice)),
    yes(onEnd) { if (!Spot.hasYes() || !window.VoiceSample) return false; try { VoiceSample.play(S.yes.b64, onEnd); return true; } catch (e) { return false; } },
  };
  function later() {
    clearTimeout(S.saveT); S.saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(M.save())); } catch (e) {} }, 5000);
    if (!S.buildT) S.buildT = setTimeout(() => {   // learning is heavy-ish: once in a while, never inside a burst
      S.buildT = 0;
      if (window.Ears && Ears.speaking) return later();
      const t0 = Date.now(), was = M.armed;
      const done = () => { log("learnt: " + JSON.stringify(M.stats()) + " in " + (Date.now() - t0) + " ms"); if (M.armed && !was) log("armed: she hears her name herself now"); };
      learn().then((r) => { M.apply(r); done(); }, () => { M.build(); done(); });   // no worker: in the page
    }, 20000);
  }
  /** learning off the page's thread (her eyes never stop for it) */
  function learn() {
    return new Promise((ok, no) => {
      let w; try { w = new Worker("spot-core.js"); } catch (e) { return no(e); }
      const t = setTimeout(() => { try { w.terminate(); } catch (e) {} no(new Error("timeout")); }, 60000);
      w.onmessage = (ev) => { clearTimeout(t); try { w.terminate(); } catch (e) {} ev.data && ev.data.ok ? ok(ev.data.r) : no(new Error(ev.data && ev.data.err)); };
      w.onerror = (e) => { clearTimeout(t); try { w.terminate(); } catch (x) {} no(e); };
      w.postMessage({ saved: M.save() });
    });
  }
  function pump() {
    const E = window.Ears;
    if (S.busy || !S.on || !E || typeof window.FacesSpot !== "function") return;
    const upto = Math.min(E.n, S.stop || E.n);
    const k = Math.floor((upto - S.next) / STEP) * STEP;
    if (k < STEP) { if (S.stop && S.next + STEP > S.stop) S.on = false; return; }
    const from = Math.max(S.next, E.oldest()), pcm = E.frames(from, from + k), a = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; i++) a[i] = pcm[i];
    const reset = S.reset; S.reset = false; S.busy = true; S.next = from + k;
    const t0 = Date.now();
    FacesSpot(a, reset).then((out) => {
      S.ms.push(Date.now() - t0); if (S.ms.length > 21) S.ms.shift(); S.fails = 0;
      (out || []).forEach((e, i) => {
        if (!e) return;
        const n = from + (i + 1) * STEP, prev = S.embs.length ? S.embs[S.embs.length - 1] : null;
        S.embs.push({ n, e }); while (S.embs.length > 200) S.embs.shift();   // 16 s
        if (prev && prev.n === n - STEP && S.fired !== S.burst && Spot.when() && M.hit(prev.e, e)) {
          S.fired = S.burst; S.hits++;
          log("her name (" + M.score(prev.e, e).toFixed(3) + " ≥ " + M.line.toFixed(3) + ")");
          for (const f of subs) { try { f({ n, burst: S.burst }); } catch (x) {} }
        }
      });
    }, (e) => { S.err = String((e && e.message) || e).slice(0, 40); if (++S.fails > 20) { S.on = false; } })
      .then(() => { S.busy = false; pump(); });
  }
  function ready() { return !window.FaridaAsleep && !document.hidden && !(window.Shush && Shush.silent) && Spot.when(); }
  if (window.Ears) {
    Ears.on("start", (ev) => {
      if (!ready()) return;
      S.burst = ev.from; S.on = true; S.stop = 0; S.reset = true;
      S.next = Math.max(Ears.oldest(), ev.from - 40);   // 0.8 s before: the mel models' context
      pump();
    });
    Ears.on("end", (ev) => { if (S.on) S.stop = ev.to + 10; });
    Ears.on("frame", () => { if (S.on) pump(); });
  }
})();
