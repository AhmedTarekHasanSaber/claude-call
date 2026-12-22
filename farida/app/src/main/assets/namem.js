// Dec 22 «فريدة · اسمها» (he approved «ابدأ بتسجيلات اسمها من الموبايل»): the page part of her own name model.
//  1. «علّمها اسمها» from his phone starts a session on the NAS; her conf (every ~20 s) says so (conf.name.rec) and her
//     screen guides him: «قول «فريدة»» with the way (near, far, low, …), a countdown ٣ ٢ ١, then a ring while HER mic
//     (the mic that will listen) records 2.5 s from her ears' ring (ears.js). Text on screen only: no new sound. Each take
//     goes to the NAS (POST farida/name, her key) and is kept there (RAM, then the HDDs), never on the tablet. While it
//     runs nothing wakes her (window.FaridaRec: talk.js opens no talk and sends no burst to her ears).
//  2. The model the NAS trained on them (conf.name.mv → POST farida/name {op: model}, kept in localStorage) scores every
//     embedding spot.js makes; per burst its best score is compared with what her NAS judged (her name / not her):
//     SHADOW numbers only (heartbeat `nmd`). She wakes on it only with his switch (tune.namem) and never asleep or silent;
//     her NAS's ears still check every such wake (talk.js spotVerify: a «not her» is counted `wrong`).
(function () {
  "use strict";
  const C = window.NameCore; if (!C) return;
  const MKEY = "nameModel", SKEY = "nameShadow";
  const log = (m) => { try { window.FaridaLog ? FaridaLog("name: " + m) : console.log("name: " + m); } catch (e) {} };
  const post = (o, ms) => window.FaridaNasPost ? FaridaNasPost("farida/name", o, ms || 20000) : Promise.reject(new Error("no NAS"));
  let head = null, raw = null, shadow = null;
  try { raw = JSON.parse(localStorage.getItem(MKEY) || "null"); head = C.Head(raw); } catch (e) {}
  function shadowFor(v) { let s = null; try { s = JSON.parse(localStorage.getItem(SKEY) || "null"); } catch (e) {} shadow = C.Shadow(s, v); }
  shadowFor(head ? head.v : 0);
  let saveT = 0; const saveShadow = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(SKEY, JSON.stringify(shadow.S)); } catch (e) {} }, 3000); };
  const bursts = [];   // [{b: start frame, last: frame of its last embedding, embs: [...], best, fired}]
  const N = window.FaridaName = {
    tune: { namem: false },
    busyModel: false, err: "",
    get head() { return head; },
    get shadow() { return shadow; },
    /** her conf (talk.js loadConf): {rec: {sid, i} | null, mv: the NAS's model version} */
    conf(c, tune) {
      N.tune = tune || N.tune;
      if (!c || typeof c !== "object") return;
      if (c.rec && c.rec.sid) Rec.start(c.rec.sid); else if (Rec.on && !c.rec) Rec.stop("the NAS ended it");
      if (+c.mv > (head ? head.v : 0) && !N.busyModel) N.fetchModel();
    },
    async fetchModel() {
      N.busyModel = true;
      try {
        const m = await post({ op: "model" }, 60000), h = C.Head(m);
        if (!h) throw new Error("a model she can't run");
        head = h; raw = m; shadowFor(h.v);
        try { localStorage.setItem(MKEY, JSON.stringify(m)); } catch (e) {}
        log("her name model v" + h.v + " (held out: " + JSON.stringify(m.rep || {}).slice(0, 120) + "), in the shadow");
        N.err = "";
      } catch (e) { N.err = String(e.message || e).slice(0, 40); }
      finally { N.busyModel = false; }
    },
    /** spot.js: a new embedding `e` (96 numbers) of the burst that started at frame `b`, ending at frame `n`. → true = wake */
    emb(b, n, e) {
      if (!head || !e) return false;
      let x = bursts.find((y) => y.b === b);
      if (!x) { x = { b, last: n, embs: [], best: -1, fired: false }; bursts.push(x); while (bursts.length > 12) bursts.shift(); }
      x.embs.push(e); if (x.embs.length > 200) x.embs.shift(); x.last = n;
      const s = head.score(x.embs); if (s > x.best) x.best = s;
      if (s >= head.thr && !x.fired && N.wakeOk()) { x.fired = true; shadow.S.woke++; saveShadow(); return true; }
      return false;
    },
    /** his switch, and never asleep / silent / recording */
    wakeOk() { return !!(N.tune && N.tune.namem) && !window.FaridaAsleep && !window.FaridaRec && !(window.Shush && Shush.silent); },
    /** a burst her NAS judged (spot.js label / wrongWake): its best score goes into the shadow numbers */
    label(from, to, called, wrongWake) {
      if (!head) return;
      const x = bursts.filter((y) => y.b <= to + 5 && y.last >= from).sort((a, b) => b.best - a.best)[0];
      if (!x || x.labelled) return;
      x.labelled = true;
      shadow.label(x.best, !!called, head.thr);
      if (wrongWake && x.fired) shadow.S.wrong++;
      saveShadow();
    },
    stats() { return shadow ? Object.assign(shadow.stats(), { thr: head ? head.thr : null, good: head ? shadow.good(head.thr) : false }) : null; },
    beat() { return head ? shadow.beat() : "-"; },
  };

  // ---- the recording screen (text only: no new sound)
  const AR = "٠١٢٣٤٥٦٧٨٩", ar = (n) => String(n).replace(/\d/g, (d) => AR[d]);
  const Rec = N.rec = {
    on: false, sid: "", step: null, n: 0, i: -1, done: 0, of: 0, el: null, busy: false, t: 0, sent: 0, fails: 0, negsSent: "",
    start(sid) {
      if (Rec.on && Rec.sid === sid) return;
      if (window.FaridaAsleep) return;   // never asleep: his phone says «صحّيها الأول»
      Rec.on = true; Rec.sid = sid; Rec.fails = 0; window.FaridaRec = true;
      Rec.show(); log("recording her name for his session");
      Rec.sendNegs();
      Rec.loop();
    },
    stop(why) {
      if (!Rec.on) return;
      Rec.on = false; window.FaridaRec = false; clearTimeout(Rec.t);
      if (Rec.el) { const el = Rec.el; el.classList.add("out"); setTimeout(() => el.remove(), 400); Rec.el = null; }
      log("recording over (" + why + ")");
    },
    /** her old spotter's kept «not her» bursts (1-byte numbers, no sound): generic negatives for the training */
    sendNegs() {
      try {
        if (!window.Spot || Rec.negsSent === Rec.sid) return;
        const neg = Spot.model.save().neg || []; Rec.negsSent = Rec.sid;
        if (neg.length) post({ op: "negs", neg: neg.slice(-120) }, 30000).catch(() => {});
      } catch (e) {}
    },
    show() {
      if (Rec.el) return;
      const d = document.createElement("div"); d.id = "namerec";
      d.innerHTML = `<div class="nr-in"><div class="nr-n"></div><div class="nr-say"></div><div class="nr-how"></div>
        <div class="nr-ring"><svg viewBox="0 0 120 120"><circle class="nr-bg" cx="60" cy="60" r="52"/><circle class="nr-fg" cx="60" cy="60" r="52"/></svg><b class="nr-cd"></b></div>
        <div class="nr-st"></div><div class="nr-bar"><i></i></div></div>`;
      d.addEventListener("pointerdown", (e) => e.stopPropagation(), true);
      document.body.appendChild(d); Rec.el = d;
    },
    draw(o) {
      const el = Rec.el; if (!el) return;
      const q = (s) => el.querySelector(s);
      if (o.say != null) q(".nr-say").textContent = o.say;
      if (o.how != null) q(".nr-how").textContent = o.how;
      if (o.st != null) { q(".nr-st").textContent = o.st; q(".nr-st").className = "nr-st " + (o.cls || ""); }
      if (o.cd != null) q(".nr-cd").textContent = o.cd;
      if (o.ring != null) q(".nr-fg").style.strokeDashoffset = String(327 * (1 - Math.max(0, Math.min(1, o.ring))));
      if (o.count != null) q(".nr-n").textContent = o.count;
      if (o.prog != null) q(".nr-bar i").style.width = Math.round(o.prog * 100) + "%";
    },
    async loop() {
      if (!Rec.on) return;
      clearTimeout(Rec.t);
      let v = null;
      try { v = await post({ op: "state" }, 8000); Rec.fails = 0; } catch (e) { if (++Rec.fails > 20) return Rec.stop("no NAS"); }
      if (!Rec.on) return;
      if (v && (!v.active || v.sid !== Rec.sid || v.mode !== "tablet")) return Rec.stop(v.active ? "another session" : "the session ended");
      if (v && v.step && !Rec.busy && !window.FaridaAsleep) {
        Rec.of = v.n; Rec.done = (v.pos || 0) + (v.neg || 0);
        Rec.draw({ count: ar(Rec.done) + " من " + ar(v.n), prog: Rec.done / Math.max(1, v.n) });
        await Rec.one(v.step);
      }
      if (Rec.on) Rec.t = setTimeout(Rec.loop, Rec.busy ? 600 : 900);
    },
    /** one take: «قول …», ٣ ٢ ١, then 2.5 s of her ears (0.3 s before «دلوقتي») to the NAS */
    async one(step) {
      const E = window.Ears;
      Rec.busy = true;
      try {
        const word = step.k === "pos" ? "قول «فريدة»" : step.w === "كلام" ? "اتكلم عادي" : "قول «" + step.w + "»";
        Rec.draw({ say: word, how: step.h || "", st: "", ring: 0, cd: "" });
        if (!E || E.state !== "on") { Rec.draw({ st: "المايك مش شغال دلوقتي", cls: "bad" }); await wait(2500); return; }
        if (E.muted) { Rec.draw({ st: "المايك مقفول: دوس على الدقايق تحت عشان تفتحه", cls: "bad" }); await wait(2500); return; }
        await wait(1200);
        for (const k of [3, 2, 1]) { if (!Rec.on) return; Rec.draw({ cd: ar(k), ring: 0 }); await wait(800); }
        if (!Rec.on) return;
        const n0 = E.n, need = 110, t0 = Date.now();
        Rec.draw({ cd: "", st: "دلوقتي", cls: "now" });
        while (E.n < n0 + need && Date.now() - t0 < 4000) { Rec.draw({ ring: (E.n - n0) / need }); await wait(60); }
        Rec.draw({ ring: 1 });
        const pcm = E.frames(n0 - 15, n0 + need);
        if (pcm.length < 16000 * 1.6) { Rec.draw({ st: "المايك اتقطع، تاني", cls: "bad" }); await wait(1200); return; }
        Rec.draw({ st: "ببعتها…", cls: "" });
        let r = null;
        try { r = await post({ op: "take", sid: Rec.sid, i: step.i, pcm: b64(pcm) }, 20000); }
        catch (e) { Rec.draw({ st: "الـ NAS مارَدّش، هنعيدها", cls: "bad" }); await wait(1500); return; }
        if (r && r.ok) { Rec.sent++; Rec.draw({ st: "✓", cls: "ok", ring: 1 }); }
        else if (r && r.why === "quiet") Rec.draw({ st: "مسمعتش كويس، قرّب شوية وقولها تاني", cls: "bad" });
        else Rec.draw({ st: "", cls: "" });
        await wait(900);
      } finally { Rec.busy = false; }
    },
  };
  function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }
  function b64(i16) {
    const u = new Uint8Array(i16.buffer, i16.byteOffset, i16.byteLength); let s = "";
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
})();
