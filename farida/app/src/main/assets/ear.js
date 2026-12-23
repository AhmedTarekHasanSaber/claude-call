// ear.js: her ear (build 78).
// He said, Dec 23 evening: «لما فريده تسمع اسمها تعمل علامه ودن كانها بتحاول تسمع الكلام اللي هيتقالها».
// Her name is heard → an ear comes out beside her eyes with her hand cupped behind it, she leans it towards him, and his words fly into it while he
// talks: he sees that she heard him and that she is listening now. He stopped (she thinks), or she speaks → it goes. After her answer, while the
// talk is still open, a small ear without the hand stays: go on, no need for her name. No ear = she isn't listening: call her by name.
// Silent it comes too (in her orange). Not her name after all: it goes away by itself, quickly and quietly.
// Drawn once into two small pictures inside #faceBox (it follows her eyes onto the clock); what moves is CSS transforms only: nothing is
// drawn per frame while his words are being caught.
(function (W) {
  "use strict";
  const D = W.document, IN = 420, TICK = 120, MAX = 30000;
  const S = { on: false, calm: false, shown: 0, paints: 0, last: "" };
  let box = null, ear = null, hand = null, waves = null, t = 0, painted = "", calledAt = 0, lv = 0, X0 = 0;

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
    "#ear .v{position:absolute;left:0;top:0;opacity:0;transition:opacity .18s linear}",
    "#ear .w{border-radius:50%;border:solid transparent;border-top-color:currentColor;opacity:0}",
    "#ear.talk .w{animation:earWave 1.05s linear infinite}",
    "#ear.talk .w:nth-child(2){animation-delay:.35s}#ear.talk .w:nth-child(3){animation-delay:.7s}",
    "@keyframes earCup{0%,100%{transform:rotate(0)}50%{transform:rotate(-5deg)}}",
    "@keyframes earWave{0%{opacity:0;transform:translate(-150%,150%) rotate(45deg) scale(1.25)}25%{opacity:.95}80%{opacity:.75}100%{opacity:0;transform:translate(0,0) rotate(45deg) scale(.35)}}",
  ].join("\n");

  const herColor = () => { try { const c = W.Face && (W.Face.tone || W.Face.color); if (c && c.length === 3) return c.map((v) => Math.round(v)); } catch (e) {} return [60, 242, 230]; };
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
    x.beginPath(); x.moveTo(19, 40); x.bezierCurveTo(20, 20, 40, 8, 60, 11); x.strokeStyle = "rgba(255,255,255,.72)"; x.lineWidth = 4.5; x.stroke(); x.beginPath(); x.ellipse(40, 126, 7, 3.4, -.3, 0, Math.PI * 2); x.fillStyle = "rgba(255,255,255,.42)"; x.fill();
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
    const p = place(), col = herColor(), key = col.map((v) => Math.round(v / 14)).join() + "|" + Math.round(p.H) + "|" + Math.round(p.x); if (!force && key === painted) return; painted = key; S.paints++;
    const h = p.H * .27, x0 = X0 = p.x + p.H * .012, y0 = p.y - h * .56; paintEar(ear, h, col); paintHand(hand, h * 1.1, col); box.style.color = mix(col, WHITE, .35);
    ear.parentNode.style.transform = ""; ear.style.left = x0 + "px"; ear.style.top = y0 + "px"; hand.style.left = x0 + h * .17 + "px"; hand.style.top = y0 - h * .13 + "px";
    box.querySelectorAll(".p,.c").forEach((e) => { e.style.width = p.W + "px"; e.style.height = p.H + "px"; }); ear.parentNode.style.transformOrigin = x0 + h * .1 + "px " + (y0 + h * .58) + "px"; hand.parentNode.style.transformOrigin = x0 + h * .85 + "px " + (y0 + h) + "px";
    const r = h * .34; for (const w of waves.children) { w.style.width = w.style.height = r + "px"; w.style.left = x0 + h * .26 - r / 2 + "px"; w.style.top = y0 + h * .56 - r / 2 + "px"; w.style.borderWidth = h * .042 + "px"; }
  }
  function make() {
    if (box) return true; const host = D && D.getElementById("faceBox"); if (!host || !D.head) return false;
    const st = D.createElement("style"); st.textContent = CSS; D.head.appendChild(st);
    box = D.createElement("div"); box.id = "ear"; box.setAttribute("aria-hidden", "true"); box.innerHTML = '<div class="c"><canvas class="h"></canvas></div><div class="p"><canvas class="e"></canvas></div><div class="v"><i class="w"></i><i class="w"></i><i class="w"></i></div>'; host.appendChild(box);
    hand = box.querySelector(".h"); ear = box.querySelector(".e"); waves = box.querySelector(".v"); return true;
  }

  const CATCH = 8000;   // (no internet: her own house writes his words down once he stops)
  /** what the ear says now: "ear" (her name was heard, or he is talking to her), "calm" (the talk is open, she waits for more), "" */
  function want() {
    const T = W.Talk, s = T && T.S, F = W.Face; if (!s || !F || W.FaridaAsleep || W.FaridaRec || s.test || (W.FaridaMeet && W.FaridaMeet.on)) return "";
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
      if (!make()) return; if (!was) { paint(true); box.classList.add("live"); void box.offsetWidth; S.shown++; }
      S.on = true; S.calm = w === "calm"; box.classList.add("on"); box.classList.toggle("calm", S.calm);
    } else if (box) { S.on = false; box.classList.remove("on", "talk"); waves.style.opacity = "0"; set.t = setTimeout(() => { if (!S.on) box.classList.remove("live", "calm"); }, IN); }
  }
  /** her eyes look about: the ear keeps beside the right one, as far as the hand has room */
  function beside() {
    let e = null; try { e = W.Face.eyes && W.Face.eyes(); } catch (x) {} const r = e && e[1]; if (!r || !isFinite(r.x) || !isFinite(r.a)) return;
    const u = place().H / 100, d = Math.round(Math.max(-2 * u, Math.min((S.calm ? 14 : 4.6) * u, r.x + r.a + u - X0)) / 4) * 4; if (d !== beside.d) { beside.d = d; box.style.transform = d ? "translateX(" + d + "px)" : ""; }
  }
  function tick() {
    t = 0; let w = ""; try { w = want(); set(w); } catch (e) { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("ear", e); return; }
    const s = W.Talk && W.Talk.S;
    if (w && box) {   // his voice: the words fly in, the ear follows it a little
      paint(); beside(); const v = level(); lv += (v - lv) * (v > lv ? .7 : .3); const go = lv > .06; box.classList.toggle("talk", go); waves.style.opacity = go ? (.45 + .55 * lv).toFixed(2) : "0"; ear.parentNode.style.transform = go ? "scale(" + (1 + .07 * lv).toFixed(3) + ")" : "";
    }
    if (w || (s && (s.hunch || (s.awake && s.state !== "idle"))) || Date.now() - calledAt < 2000) t = setTimeout(tick, w ? TICK : 200);
  }
  /** talk.js: her name was heard (or her state changed in a talk) */
  function look(called) { if (called) calledAt = Date.now(); if (called || !t) { clearTimeout(t); tick(); } }
  W.EarSign = { S, look, want, level, paint: () => make() && paint(true), get el() { return box; } };
})(typeof window === "undefined" ? globalThis : window);
