// ear.js: her ear (build 78).
// He said, Dec 23 evening: «لما فريده تسمع اسمها تعمل علامه ودن كانها بتحاول تسمع الكلام اللي هيتقالها».
// Her name is heard → an ear comes out beside her eyes with her hand cupped behind it, she leans it towards him, and his words fly into it while he
// talks: he sees that she heard him and that she is listening now. He stopped (she thinks), or she speaks → it goes. After her answer, while the
// talk is still open, a small ear without the hand stays: go on, no need for her name. No ear = she isn't listening: call her by name.
// Silent it comes too (in her orange). Not her name after all: it goes away by itself, quickly and quietly.
// Her mic closed (build 79): the ear is there crossed out, with a big button under her eyes («المايك مقفول … المس هنا»), on every screen of hers, until
// it is opened (a touch on either): on Dec 23 it had been closed for three hours and nobody could tell why she didn't answer.
// Drawn once into two small pictures inside #faceBox (it follows her eyes onto the clock); what moves is CSS transforms only: nothing is
// drawn per frame while his words are being caught.
(function (W) {
  "use strict";
  const D = W.document, IN = 420, TICK = 120, MAX = 30000;
  const S = { on: false, calm: false, shown: 0, crossed: 0, paints: 0, last: "" };
  let btn = null, box = null, ear = null, hand = null, waves = null, t = 0, painted = "", calledAt = 0, lv = 0, X0 = 0;

  const CSS = [
    "#ear{position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;display:none;transition:transform .28s ease-out}",
    "#ear.live{display:block}",
    "#ear canvas,#ear .w{position:absolute;opacity:0;will-change:transform,opacity}",
    "#ear canvas{transition:transform .32s cubic-bezier(.5,0,.75,0),opacity .22s ease-in .06s}",
    "#ear .e{transform:translate(-26%,4%) rotate(-24deg) scale(.2);transform-origin:12% 58%}",
    "#ear .h{transform:translate(30%,70%) rotate(48deg) scale(.7);transform-origin:60% 100%}",
    "#ear.on canvas{opacity:1;transition:transform .42s cubic-bezier(.22,1.3,.36,1),opacity .16s ease-out}",
    "#ear.on .e{transform:rotate(-7deg) scale(1)}",
    "#ear.on .h{transform:rotate(0deg) scale(1);transition-delay:.09s,.09s}",
    "#ear.on.calm .e{transform:translate(-6%,2%) rotate(0deg) scale(.62);opacity:.82}",
    "#ear.calm .h{opacity:0;transform:translate(30%,60%) rotate(40deg) scale(.7)}",
    "#ear .p{position:absolute;left:0;top:0;transform-origin:12% 58%;transition:transform .13s linear}",
    "#ear.on .c{animation:earCup 1.7s ease-in-out infinite}",
    "#ear .c{position:absolute;left:0;top:0;transform-origin:60% 100%}",
    "#ear.calm .c{animation:none}",
    "#ear.shut .h{display:none}#ear.shut.on .e{transform:rotate(0deg) scale(.86);cursor:pointer}#ear.shut.live .e{pointer-events:auto}#ear.shut.jump .p{animation:earNo .5s ease-in-out}",
    "@keyframes earNo{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-1.4vh)}40%,80%{transform:translateX(1.4vh)}}",
    "#micoff{position:fixed;left:50%;bottom:16vh;display:flex;align-items:center;gap:1.5vh;padding:1.5vh 3.4vh;border:.3vh solid #f0aa3c;border-radius:5vh;background:#241b0d;color:#ffe2b0;font:700 3vh/1.25 Manrope,system-ui,sans-serif;direction:rtl;z-index:8;opacity:0;visibility:hidden;transform:translate(-50%,3vh) scale(.94);transition:opacity .32s cubic-bezier(.5,0,.75,0),transform .32s cubic-bezier(.5,0,.75,0),visibility 0s .32s}",
    "#micoff.on{opacity:1;visibility:visible;transform:translate(-50%,0);transition:opacity .42s cubic-bezier(.22,1,.36,1),transform .42s cubic-bezier(.22,1,.36,1)}#micoff:active{background:#3a2b12}",
    "#micoff svg{width:4.2vh;height:4.2vh;fill:#f0aa3c;flex:none}#micoff small{display:block;font:600 2.2vh/1.3 Manrope,system-ui,sans-serif;color:#d9b77c}",
    // her other screens, or a line of hers under her eyes: small, in the free corner over her chips (the clock begins 245 px in, the weather's boxes end over it)
    "#micoff i{font-style:normal}" + "@{left:12px;bottom:var(--mo,106px);height:46px;box-sizing:border-box;gap:10px;padding:0 16px;font-size:16px;border-width:2px;transform:translateY(3vh)}@.on{transform:none}@ svg{width:22px;height:22px}@ small{font-size:13px}@ i{display:none}".replace(/@([^{]*)/g, (m, x) => "body:not(.face) #micoff" + x + ",#micoff.min" + x),
    "#ear .v{position:absolute;left:0;top:0;opacity:0;transition:opacity .18s linear}",
    "#ear .w{border-radius:50%;border:solid transparent;border-top-color:currentColor;opacity:0}",
    "#ear.talk .w{animation:earWave 1.05s linear infinite}",
    "#ear.talk .w:nth-child(2){animation-delay:.35s}#ear.talk .w:nth-child(3){animation-delay:.7s}",
    "@keyframes earCup{0%,100%{transform:rotate(0)}50%{transform:rotate(-5deg)}}",
    "@keyframes earWave{0%{opacity:0;transform:translate(-150%,150%) rotate(45deg) scale(1.25)}25%{opacity:.95}80%{opacity:.75}100%{opacity:0;transform:translate(0,0) rotate(45deg) scale(.35)}}",
  ].join("\n");

  /** her mic is closed by hand (the chip, his phone) */
  const shut = () => !!(W.Ears && W.Ears.muted), lampOff = () => !!(W.Lamp && W.Lamp.dark), night = () => { try { return !!(W.FaridaPlug && W.FaridaPlug.night && W.FaridaPlug.night()); } catch (e) { return false; } };
  const herColor = () => { if (shut()) return [118, 128, 136]; try { const c = W.Face && (W.Face.tone || W.Face.color); if (c && c.length === 3) return c.map((v) => Math.round(v)); } catch (e) {} return [60, 242, 230]; };
  const mix = (c, d, k) => "rgb(" + c.map((v, i) => Math.round(v + (d[i] - v) * k)).join(",") + ")", INK = [12, 16, 26], WHITE = [255, 255, 255], ROSE = [255, 128, 150];
  /** where her right-hand eye ends on the screen, and how big she is (CSS px) */
  function place() {
    let m = null; try { m = W.Face && W.Face.metrics ? W.Face.metrics() : null; } catch (e) {}
    const H = (m && m.H) || W.innerHeight || 800, w = (m && m.W) || W.innerWidth || 1280; return { x: m ? m.cx + m.w / 2 : w * .75, y: m ? m.cy : H * .47, H, W: w };
  }
  function size(c, w, h) { const q = Math.min(2, Math.max(1, W.devicePixelRatio || 1)); c.width = Math.round(w * q); c.height = Math.round(h * q); c.style.width = w + "px"; c.style.height = h + "px"; const x = c.getContext("2d"); x.setTransform(q, 0, 0, q, 0, 0); x.clearRect(0, 0, w, h); return x; }
  /** the ear, h high (its picture is .8 h wide): the rim, the fold inside it, the hollow the words go into */
  function paintEar(c, h, col) {
    const x = size(c, h * .8, h), s = h / 150; x.scale(s, s); x.translate(6, 5); x.lineCap = x.lineJoin = "round";
    const out = () => { x.beginPath(); x.moveTo(20, 74); x.bezierCurveTo(4, 58, 2, 28, 20, 13); x.bezierCurveTo(38, -3, 74, -2, 91, 20); x.bezierCurveTo(107, 41, 101, 72, 86, 91); x.bezierCurveTo(75, 105, 78, 117, 68, 129); x.bezierCurveTo(56, 142, 32, 141, 24, 127); x.bezierCurveTo(16, 112, 26, 92, 20, 74); x.closePath(); };
    x.save(); x.shadowColor = mix(col, WHITE, 0).replace("rgb", "rgba").replace(")", ",.55)"); x.shadowBlur = 9 * s; out(); x.fillStyle = mix(col, INK, .25); x.fill(); x.restore();
    const g = x.createRadialGradient(36, 26, 6, 52, 60, 92); g.addColorStop(0, mix(col, WHITE, .62)); g.addColorStop(.45, mix(col, WHITE, .08)); g.addColorStop(1, mix(col, INK, .34)); out(); x.fillStyle = g; x.fill();
    x.save(); out(); x.clip();   // the hollow and the fold, warm inside like a real one
    const q = x.createRadialGradient(44, 72, 4, 46, 66, 46); q.addColorStop(0, mix(ROSE, INK, .62)); q.addColorStop(.55, mix(ROSE, col, .35)); q.addColorStop(1, mix(col, INK, .16));
    x.beginPath(); x.moveTo(24, 62); x.bezierCurveTo(20, 36, 38, 20, 58, 22); x.bezierCurveTo(80, 25, 86, 50, 74, 70); x.bezierCurveTo(66, 83, 58, 86, 54, 100); x.bezierCurveTo(50, 112, 38, 110, 35, 98); x.bezierCurveTo(33, 86, 38, 80, 30, 72); x.closePath(); x.fillStyle = q; x.fill();
    x.beginPath(); x.moveTo(36, 50); x.bezierCurveTo(40, 34, 62, 32, 67, 46); x.bezierCurveTo(71, 60, 56, 66, 54, 80); x.strokeStyle = mix(col, WHITE, .34); x.lineWidth = 8.5; x.stroke();
    x.beginPath(); x.ellipse(43, 74, 10, 13, .2, 0, Math.PI * 2); x.fillStyle = mix(ROSE, INK, .8); x.fill();
    x.beginPath(); x.moveTo(20, 60); x.bezierCurveTo(32, 62, 35, 72, 25, 82); x.fillStyle = mix(col, WHITE, .2); x.fill();   // the little flap before it
    x.restore();
    if (shut()) for (const [w, c2] of [[23, "#07090c"], [11, "#f0aa3c"]]) { x.beginPath(); x.moveTo(8, 10); x.lineTo(98, 132); x.lineWidth = w; x.strokeStyle = c2; x.stroke(); }
    x.beginPath(); x.moveTo(19, 40); x.bezierCurveTo(20, 20, 40, 8, 60, 11); x.strokeStyle = shut() ? "rgba(255,255,255,.3)" : "rgba(255,255,255,.72)"; x.lineWidth = 4.5; x.stroke(); x.beginPath(); x.ellipse(40, 126, 7, 3.4, -.3, 0, Math.PI * 2); x.fillStyle = "rgba(255,255,255,.42)"; x.fill();
  }
  /** her hand behind it, four fingers up and a little bent over the rim */
  function paintHand(c, h, col) {
    const x = size(c, h * .95, h), s = h / 150; x.scale(s, s); x.lineCap = x.lineJoin = "round"; const edge = mix(col, INK, .55), g = x.createLinearGradient(20, 10, 120, 140); g.addColorStop(0, mix(col, WHITE, .36)); g.addColorStop(.5, mix(col, INK, .06)); g.addColorStop(1, mix(col, INK, .45));
    const finger = (a, b, c1, d, e, f) => { for (const [w, st] of [[25, edge], [20.5, g]]) { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(c1, d, e, f); x.lineWidth = w; x.strokeStyle = st; x.stroke(); } };
    const palm = () => { x.beginPath(); x.moveTo(52, 78); x.bezierCurveTo(66, 62, 112, 66, 118, 88); x.bezierCurveTo(124, 112, 112, 128, 104, 150); x.lineTo(66, 150); x.bezierCurveTo(62, 128, 44, 104, 52, 78); x.closePath(); };
    palm(); x.fillStyle = edge; x.lineWidth = 5; x.strokeStyle = edge; x.stroke();
    finger(110, 88, 128, 62, 116, 40); finger(96, 80, 108, 44, 92, 22); finger(80, 78, 84, 40, 66, 18); finger(65, 82, 62, 50, 42, 32);
    palm(); x.fillStyle = g; x.fill();
  }
  function paint(force) {
    const p = place(), col = herColor(), key = (shut() ? "x" : "") + col.map((v) => Math.round(v / 14)).join() + "|" + Math.round(p.H) + "|" + Math.round(p.x); if (!force && key === painted) return; painted = key; S.paints++;
    const h = p.H * .27, x0 = X0 = p.x + p.H * .012, y0 = p.y - h * .56; paintEar(ear, h, col); paintHand(hand, h * 1.1, col); box.style.color = mix(col, WHITE, .35);
    ear.parentNode.style.transform = ""; ear.style.left = x0 + "px"; ear.style.top = y0 + "px"; hand.style.left = x0 + h * .17 + "px"; hand.style.top = y0 - h * .13 + "px";
    box.querySelectorAll(".p,.c").forEach((e) => { e.style.width = p.W + "px"; e.style.height = p.H + "px"; }); ear.parentNode.style.transformOrigin = x0 + h * .1 + "px " + (y0 + h * .58) + "px"; hand.parentNode.style.transformOrigin = x0 + h * .85 + "px " + (y0 + h) + "px";
    const r = h * .34; for (const w of waves.children) { w.style.width = w.style.height = r + "px"; w.style.left = x0 + h * .26 - r / 2 + "px"; w.style.top = y0 + h * .56 - r / 2 + "px"; w.style.borderWidth = h * .042 + "px"; }
  }
  function make() {
    if (box) return true; const host = D && D.getElementById("faceBox"); if (!host || !D.head) return false;
    const st = D.createElement("style"); st.textContent = CSS; D.head.appendChild(st);
    box = D.createElement("div"); box.id = "ear"; box.setAttribute("aria-hidden", "true"); box.innerHTML = '<div class="c"><canvas class="h"></canvas></div><div class="p"><canvas class="e"></canvas></div><div class="v"><i class="w"></i><i class="w"></i><i class="w"></i></div>'; host.appendChild(box);
    hand = box.querySelector(".h"); ear = box.querySelector(".e"); waves = box.querySelector(".v");
    btn = D.createElement("button"); btn.id = "micoff"; btn.setAttribute("data-nodbl", "1"); btn.innerHTML = '<svg viewBox="0 0 256 256"><path d="M213.92,210.62l-160-176A8,8,0,1,0,42.08,45.38L80,87.09V128a48,48,0,0,0,73.91,40.4l10.88,12A64,64,0,0,1,64,128a8,8,0,0,0-16,0,80.11,80.11,0,0,0,72,79.6V232a8,8,0,0,0,16,0V207.59a79.45,79.45,0,0,0,39.62-15.31l26.46,29.1a8,8,0,1,0,11.84-10.76ZM176,128V64A48,48,0,0,0,85.6,41.31a8,8,0,0,0,1.36,8.74L162,132.64a8,8,0,0,0,13.86-3.76A47.83,47.83,0,0,0,176,128Zm16,0a64.07,64.07,0,0,1-4.63,24,8,8,0,0,0,14.85,5.94A80,80,0,0,0,208,128a8,8,0,0,0-16,0Z"/></svg><span>المايك مقفول<i> ومش سامعة حد</i><small>المس هنا أفتحه<i> وأسمعك</i></small></span>'; D.body.appendChild(btn);
    ear.setAttribute("data-nodbl", "1"); for (const e of [btn, ear]) { for (const k of ["pointerdown", "pointerup", "touchstart", "touchend"]) e.addEventListener(k, (x) => x.stopPropagation(), { passive: true }); e.addEventListener("click", (x) => { x.stopPropagation(); if (shut() && W.Talk && W.Talk.micMute) W.Talk.micMute(false, false, "her ear"); }); }
    return true;
  }

  const CATCH = 8000;   // (no internet: her own house writes his words down once he stops)
  /** what the ear says now: "ear" (her name was heard, or he is talking to her), "calm" (the talk is open, she waits for more), "" */
  function want() {
    const T = W.Talk, s = T && T.S, F = W.Face; if (!s || !F || W.FaridaAsleep || W.FaridaRec || s.test || (W.FaridaMeet && W.FaridaMeet.on)) return "";
    if (shut() && W.Talk.micByBtn && W.Talk.micByBtn() && Date.now() - asked > 5000) return "";   // (Dec 31: his button's light is the only sign; who then touches her face to talk sees the ear for five seconds)
    if (shut()) return lampOff() || ((s.asleep || F.sleeping) && night()) ? "" : "shut";   // (asleep by day too: whoever calls her sees why she doesn't wake; in the dark of her sleep nothing shines)
    if (W.FaridaGameView && (W.FaridaGameView.on || W.FaridaGameView.open)) return "";   // (two pictures fill her eyes: the small ear beside the game's name says it)
    if (W.Fx && W.FaridaMoves && W.Fx.playing.some((o) => W.FaridaMoves.list[o.name])) return "";   // one of her moves has the place
    if (s.hunch) return s.hunch.shown || s.hunch.sure || Date.now() - calledAt < 1500 ? "ear" : "";
    if (!s.awake || s.state === "idle") return Date.now() - calledAt < (s.netDown && W.Ears && W.Ears.speaking ? CATCH : 700) ? "ear" : "";   // (the talk opens in a moment)
    if (F.state !== "attentive" && !(s.state === "opening" || Date.now() - calledAt < 700)) return "";
    return s.turn || !(s.answers - (s.answers0 || 0) > 0) && Date.now() - calledAt < MAX ? "ear" : "calm";
  }
  function level() { const E = W.Ears; if (!E || !E.level) return 0; const db = 20 * Math.log10(Math.max(1e-6, E.level) / Math.max(1e-5, E.floor || .01)); return E.speaking || db > 9 ? Math.max(0, Math.min(1, (db - 6) / 22)) : 0; }
  function set(w) {
    if (w === S.last) return; const was = S.last; S.last = w; clearTimeout(set.t);
    if (w) {
      const x = w === "shut"; if (!make()) return; if (!was || (was === "shut") !== x) { box.classList.toggle("shut", x); paint(true); box.classList.add("live"); void box.offsetWidth; if (x) S.crossed++; else S.shown++; }
      S.on = true; S.calm = w === "calm"; box.classList.add("on"); box.classList.toggle("calm", S.calm); if (x) { box.classList.remove("talk"); waves.style.opacity = "0"; }
    } else if (box) { S.on = false; box.classList.remove("on", "talk"); waves.style.opacity = "0"; set.t = setTimeout(() => { if (!S.on) box.classList.remove("live", "calm", "shut"); }, IN); }
    button(w === "shut");
  }
  /** the button: big under her eyes; small in the corner when a line of hers, a badge, a drawing, a game or a picture is there; none over her cameras (the ear and the chip say it) */
  function button(on) {
    if (!btn) return; const m = (W.FaridaUI && W.FaridaUI.mode) || "face"; on = on && /^(?:face|clock|weather|apps)$/.test(m);
    const small = btn.classList.contains("min"), stood = on && btn.classList.contains("on") ? btn.getBoundingClientRect() : null;
    if (on && m === "face") btn.classList.toggle("min", !!((W.Ink && W.Ink.busy && W.Ink.busy()) || (W.FaridaLiving && W.FaridaLiving.busy)) || ["note", "moSlot", "drawing", "pad", "ttt", "countdown", "peekbig"].some((id) => { const e = D.getElementById(id); return e && (e.classList.contains("on") || (id !== "note" && id !== "moSlot" && W.getComputedStyle(e).display !== "none" && +W.getComputedStyle(e).opacity > .05)); }));
    if (on) { const s = D.getElementById("strip"), h = s ? s.offsetHeight : 0; if (h) btn.style.setProperty("--mo", 10 + h + 4 + "px"); }
    btn.classList.toggle("on", !!on); if (stood && small !== btn.classList.contains("min")) left = { r: stood, at: Date.now() }; if (!on) left = null;
  }
  /** a touch on her face while her mic is closed: the crossed ear shakes its «no» */
  let left = null, finger = null, asked = -1e9; if (D && D.addEventListener) D.addEventListener("pointerdown", (e) => { finger = { x: e.clientX, y: e.clientY, at: Date.now(), up: 0 }; }, { capture: true, passive: true });
  if (D && D.addEventListener) D.addEventListener("pointerup", (e) => { if (finger && Math.hypot(e.clientX - finger.x, e.clientY - finger.y) < 25) finger.up = Date.now(); }, { capture: true, passive: true });
  /** build 114: the button went from under his finger (a line of hers came or went, and it is small or big by that): the touch was meant for it. A short, still one only: a stroke or a hand on her glass never opens it */
  const meant = () => { const r = left && finger && finger.up && finger.up - finger.at < 500 && finger.at - left.at < 1500 && finger.at >= left.at - 100 && Date.now() - finger.at < 2000 && left.r; return !!r && finger.x >= r.left && finger.x <= r.right && finger.y >= r.top && finger.y <= r.bottom; };
  function nudge() { asked = Date.now(); clearTimeout(t); tick(); if (shut() && meant() && W.Talk && W.Talk.micMute) { left = null; W.Talk.micMute(false, false, "her ear"); return; } if (!box || S.last !== "shut") return; box.classList.remove("jump"); void box.offsetWidth; box.classList.add("jump"); }
  /** her eyes look about: the ear keeps beside the right one, as far as the hand has room */
  function beside() {
    let e = null; try { e = W.Face.eyes && W.Face.eyes(); } catch (x) {} const r = e && e[1]; if (!r || !isFinite(r.x) || !isFinite(r.a)) return;
    const u = place().H / 100, d = Math.round(Math.max(-2 * u, Math.min((S.calm ? 14 : 4.6) * u, r.x + r.a + u - X0)) / 4) * 4; if (d !== beside.d) { beside.d = d; box.style.transform = d ? "translateX(" + d + "px)" : ""; }
  }
  function tick() {
    t = 0; let w = ""; try { w = want(); set(w); } catch (e) { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("ear", e); return; }
    const s = W.Talk && W.Talk.S; if (shut()) { if (w && box) { paint(); beside(); button(true); } t = setTimeout(tick, 900); return; }   // (hidden for his power button or the dark: it comes back by itself)
    if (w && box) {   // his voice: the words fly in, the ear follows it a little
      paint(); beside(); const v = level(); lv += (v - lv) * (v > lv ? .7 : .3); const go = lv > .06; box.classList.toggle("talk", go); waves.style.opacity = go ? (.45 + .55 * lv).toFixed(2) : "0"; ear.parentNode.style.transform = go ? "scale(" + (1 + .07 * lv).toFixed(3) + ")" : "";
    }
    if (w || (s && (s.hunch || (s.awake && s.state !== "idle"))) || Date.now() - calledAt < 2000) t = setTimeout(tick, w ? TICK : 200);
  }
  /** talk.js: her name was heard (or her state changed in a talk) */
  function look(called) { if (called) calledAt = Date.now(); if (called || !t || (S.last === "shut") !== shut()) { clearTimeout(t); tick(); } }
  setTimeout(() => look(), 2500);   // (her page starts with the mic closed since before)
  W.EarSign = { S, look, nudge, want, level, paint: () => make() && paint(true), get el() { return box; } };
})(typeof window === "undefined" ? globalThis : window);
