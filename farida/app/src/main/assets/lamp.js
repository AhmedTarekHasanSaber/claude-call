// Farida build 8 (he said Dec 20: «ممكن تعمل انيميشن كده كان في لمبه بتشد منها خيط تنور و تطفي و بعد كده تتسحب فوق تاني و
// تختفي و يفضل وشها», and «لما مستشعر النور يطفي المفروض تعمل انيميشن انها هتنام و تشد فتله اللمبه و تنام و لما النور يشتغل
// تعمل العكس»). The screen stays at FULL brightness always (app.js); her sleep is drawn, never dimmed:
//   sleep: a lit bulb comes down on its cord, she looks up at it and tugs its pull-string (the string stretches and springs
//          back, a soft click), the bulb flickers and goes out, the room goes dark around her (a deep night with a few
//          stars, her eyes still there, closed, z z z), and the bulb is pulled back up and disappears;
//   wake:  the dark bulb comes down, a tug, it lights up and its warm light spreads over the room, her eyes open, and the
//          bulb goes back up. About 2.5 s each way, transforms and opacity only (smooth on the tablet).
// Every sleep and wake goes through here: her goodbye / quiet after a talk, her name or a tap, the room's light (room.js),
// and her own falling asleep with nobody around. Her state changes at once (talk.js and the tests see it); only the
// drawing takes its time: on a wake her lids stay shut until the light comes on (Face.holdShut).
(function () {
  "use strict";
  const NAT = window.FaridaNative || null;
  const L = window.Lamp = { dark: false, target: false, busy: false, seq: 0, count: 0, log: [], last: null, down: false,
    enabled: !/[?&]nolamp\b/.test(location.search) };
  const note = (line) => {
    const s = new Date().toISOString().slice(11, 19) + " " + line;
    L.log.push(s); if (L.log.length > 80) L.log.shift();
    try { NAT && NAT.log && NAT.log("lamp: " + line); } catch (e) {}
  };
  const F = () => window.Face || null;

  // ---- the drawing: built once, hidden until needed
  const glow = document.createElement("div"); glow.id = "glow";
  const night = document.createElement("div"); night.id = "night";
  let stars = "";
  for (let i = 0; i < 16; i++) {   // a few stars, away from her eyes (the middle band)
    const x = (i * 61 + 7) % 100, y = i % 2 ? 4 + (i * 13) % 22 : 74 + (i * 17) % 22, s = 2 + (i % 3);
    stars += `<i style="left:${x}vw;top:${y}vh;width:${s}px;height:${s}px;animation-delay:${(i * .37) % 3}s"></i>`;
  }
  night.innerHTML = stars;
  const rig = document.createElement("div"); rig.id = "lamp"; rig.setAttribute("aria-hidden", "true");
  const BULB = "M41 224 C41 236 22 244 22 266 A28 28 0 0 0 78 266 C78 244 59 236 59 224 Z";
  const FIL = "M44 226 L44 248 L47 256 L50 248 L53 256 L56 248 L56 226";
  rig.innerHTML = `<svg viewBox="0 0 100 400" preserveAspectRatio="xMidYMin meet">
    <defs>
      <radialGradient id="lmLit" cx="50%" cy="42%" r="62%"><stop offset="0" stop-color="#fffaf0"/><stop offset=".45" stop-color="#ffe09a"/><stop offset="1" stop-color="#ffae45"/></radialGradient>
      <radialGradient id="lmHalo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd27a" stop-opacity=".9"/><stop offset=".45" stop-color="#ffb347" stop-opacity=".28"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
      <linearGradient id="lmGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#606875"/><stop offset="1" stop-color="#262b33"/></linearGradient>
    </defs>
    <line x1="50" y1="-900" x2="50" y2="196" stroke="#4a4f57" stroke-width="2.4"/>
    <g class="pull"><line x1="64" y1="214" x2="64" y2="318" stroke="#9aa0a8" stroke-width="1.6"/><circle cx="64" cy="324" r="5.5" fill="#c9a36b"/></g>
    <circle class="halo" cx="50" cy="262" r="96" fill="url(#lmHalo)"/>
    <rect x="37" y="193" width="26" height="31" rx="4" fill="#30343b"/>
    <line x1="37" y1="203" x2="63" y2="203" stroke="#474c55" stroke-width="2"/><line x1="37" y1="213" x2="63" y2="213" stroke="#474c55" stroke-width="2"/>
    <path d="${BULB}" fill="url(#lmGlass)" stroke="#707885" stroke-width="1.2"/>
    <path d="${FIL}" fill="none" stroke="#8a7a5c" stroke-width="1.4"/>
    <g class="lit"><path d="${BULB}" fill="url(#lmLit)"/><path d="${FIL}" fill="none" stroke="#fff6cf" stroke-width="2"/></g>
    <path d="M30 252 C30 242 36 236 41 234" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
  function mount() {
    if (!document.body) return false;
    document.body.appendChild(glow); document.body.appendChild(night); document.body.appendChild(rig);
    return true;
  }
  if (!mount()) addEventListener("DOMContentLoaded", mount);
  const pull = rig.querySelector(".pull"), lit = rig.querySelector(".lit"), halo = rig.querySelector(".halo");

  // ---- small animation helpers: WAAPI with the end state written back (so a cancel never jumps); no WAAPI = no move
  const running = [];
  const UP = "translateY(-80vh)";
  function setEnd(el, f) { if (!f) return; if (f.transform != null) el.style.transform = f.transform; if (f.opacity != null) el.style.opacity = String(f.opacity); }
  function anim(el, frames, ms, easing) {
    return new Promise((ok) => {
      let done = false; const fin = () => { if (!done) { done = true; ok(); } };
      if (!el || !el.animate || !L.enabled) { setEnd(el, frames[frames.length - 1]); return fin(); }
      try {
        const a = el.animate(frames, { duration: ms, easing: easing || "ease", fill: "forwards" });
        const rec = { a: a, el: el }; running.push(rec);
        a.onfinish = () => { setEnd(el, frames[frames.length - 1]); try { a.cancel(); } catch (e) {} const i = running.indexOf(rec); if (i >= 0) running.splice(i, 1); fin(); };
        a.oncancel = fin;
        setTimeout(fin, ms + 300);
      } catch (e) { setEnd(el, frames[frames.length - 1]); fin(); }
    });
  }
  /** stop whatever moves now, where it is (the computed state becomes the inline one) */
  function freeze() {
    for (const r of running.splice(0)) {
      try { const cs = getComputedStyle(r.el); r.el.style.transform = cs.transform === "none" ? "" : cs.transform; r.el.style.opacity = cs.opacity; } catch (e) {}
      try { r.a.cancel(); } catch (e) {}
    }
  }
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const click = () => { try { const f = F(); f && f.chirp && f.chirp([[1900, 1300, .025], [900, 700, .03]], .05); } catch (e) {} };
  function show(on) { rig.classList.toggle("on", on); }
  function setLit(v) { lit.style.opacity = String(v); halo.style.opacity = String(v); }
  setLit(0); rig.style.transform = UP; glow.style.opacity = "0"; night.style.opacity = "0";

  // ---- the two ways, each one a chain that stops when a newer one starts
  async function run(kind) {
    const my = ++L.seq, alive = () => my === L.seq, t0 = Date.now(), f = F();
    freeze(); L.busy = true; L.count++;
    const steps = [];
    const step = (s) => { steps.push(s); note(kind + ": " + s); };
    try {
      if (kind === "sleep") {
        if (L.dark) { step("already dark"); }
        else {
          show(true); if (!L.down) setLit(1);
          glow.style.opacity = "0";
          step("down"); f && f.look(.8, -.45, 2600);
          if (!L.down) await anim(rig, [{ transform: UP }, { transform: "translateY(1.6vh)", offset: .78 }, { transform: "translateY(0)" }], 650, "cubic-bezier(.3,.85,.45,1)");
          L.down = true; if (!alive()) return;
          anim(glow, [{ opacity: +glow.style.opacity || 0 }, { opacity: .55 }], 300);
          await wait(160); if (!alive()) return;
          step("tug"); click(); f && f.bounce();
          await anim(pull, [{ transform: "scaleY(1)" }, { transform: "scaleY(1.42)", offset: .35 }, { transform: "scaleY(.9)", offset: .7 }, { transform: "scaleY(1)" }], 430, "ease-out");
          if (!alive()) return;
          step("flicker");
          const fl = [{ opacity: 1 }, { opacity: .15, offset: .2 }, { opacity: .9, offset: .4 }, { opacity: .05, offset: .62 }, { opacity: .6, offset: .8 }, { opacity: 0 }];
          anim(lit, fl, 460); anim(halo, fl, 460);
          await anim(glow, [{ opacity: .55 }, { opacity: .1, offset: .2 }, { opacity: .45, offset: .4 }, { opacity: 0, offset: .62 }, { opacity: .3, offset: .8 }, { opacity: 0 }], 460);
          if (!alive()) return;
          step("off"); L.dark = true; document.body.classList.add("lightsout");
          anim(night, [{ opacity: +night.style.opacity || 0 }, { opacity: 1 }], 900, "ease-out");
          await wait(650); if (!alive()) return;
        }
        if (L.down) {
          step("up"); await anim(rig, [{ transform: "translateY(0)" }, { transform: "translateY(2vh)", offset: .18 }, { transform: UP }], 700, "cubic-bezier(.5,0,.75,0)");
          L.down = false; if (!alive()) return;
        }
        show(false);
      } else {   // wake
        if (!L.dark) { step("already light"); }
        else {
          show(true); setLit(0);
          step("down");
          if (!L.down) await anim(rig, [{ transform: UP }, { transform: "translateY(1.6vh)", offset: .78 }, { transform: "translateY(0)" }], 600, "cubic-bezier(.3,.85,.45,1)");
          L.down = true; if (!alive()) return;
          await wait(120); if (!alive()) return;
          step("tug"); click();
          await anim(pull, [{ transform: "scaleY(1)" }, { transform: "scaleY(1.4)", offset: .35 }, { transform: "scaleY(.92)", offset: .7 }, { transform: "scaleY(1)" }], 400, "ease-out");
          if (!alive()) return;
          step("on"); L.dark = false; document.body.classList.remove("lightsout");
          const on = [{ opacity: 0 }, { opacity: .85, offset: .3 }, { opacity: .25, offset: .5 }, { opacity: 1 }];
          anim(lit, on, 320); anim(halo, on, 320);
          anim(night, [{ opacity: +night.style.opacity || 1 }, { opacity: 0 }], 650, "ease-out");
          anim(glow, [{ opacity: 0, transform: "scale(.35)" }, { opacity: .8, transform: "scale(1.05)", offset: .45 }, { opacity: 0, transform: "scale(1.5)" }], 1500, "ease-out");
          await wait(260); if (!alive()) return;
          if (f && f.holdShut) { f.holdShut(0); if (!f.dozing) { f.blink(); f.bounce(); f.look(.75, -.45, 900); } }
          await wait(650); if (!alive()) return;
        }
        if (L.down) {
          step("up");
          await anim(rig, [{ transform: "translateY(0)" }, { transform: "translateY(2vh)", offset: .18 }, { transform: UP }], 650, "cubic-bezier(.5,0,.75,0)");
          L.down = false; if (!alive()) return;
        }
        setLit(0); show(false);
      }
    } catch (e) {
      try { window.FaridaDiag && FaridaDiag.add("lamp", e); } catch (x) {}
    }
    if (!alive()) return;
    L.busy = false; L.last = { kind: kind, ms: Date.now() - t0, steps: steps, dark: L.dark };
    // woken by the light with nobody talking to her: a stretch (fx.js)
    if (kind === "wake" && steps.indexOf("on") >= 0) setTimeout(() => {
      try { if (!L.dark && window.Fx && (!window.Talk || Talk.state === "idle")) Fx.play("stretch", { why: "woke up" }); } catch (e) {}
    }, 250);
    // what she wants now may have changed while the bulb moved
    const w = wantDark();
    if (w !== L.dark) go(w);
  }
  function go(dark) {
    L.target = dark;
    const f = F();
    // waking in the dark: her lids stay shut until the light is on (her state is already awake underneath). Build 94: not when he touched her or called her: her
    // eyes answer him at once, the light comes after them (Dec 24 «مش عايزه تصحي»)
    const his = !!(f && Date.now() - (f.wokeAt || 0) < 1500) || !!(window.Talk && Talk.state !== "idle");
    if (!dark && L.dark && !his && f && f.holdShut && !f.dozing) f.holdShut(1700);
    run(dark ? "sleep" : "wake");
  }
  /** the room is dark while she sleeps: her goodbye / the room's light (Face.dozing), or her own sleep with nobody there */
  function wantDark() {
    const f = F(); if (!f || f.stub) return false;
    return !!(f.dozing || (f.sleeping && f.expression === "asleep"));
  }
  L.wantDark = wantDark;
  L.sleep = () => go(true);
  L.wake = () => go(false);

  // her state changes at once; the lamp follows (Face.mode is talk.js's one door to her state)
  const f0 = F();
  if (f0 && !f0.stub && typeof f0.mode === "function") {
    const raw = f0.mode;
    f0.mode = function (m) {
      const r = raw.apply(this, arguments);
      try { const w = wantDark(); if (w !== L.target) go(w); } catch (e) {}
      return r;
    };
  }
  // her own sleep (nobody around for long) and her own waking (a touch, someone in front) don't pass through Face.mode
  setInterval(() => { try { const w = wantDark(); if (w !== L.target) go(w); } catch (e) {} }, 500);
})();
