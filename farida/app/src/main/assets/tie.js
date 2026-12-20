// tie.js: «فريدة» wears a tie at work (build 10; he said Dec 20 «تعرف اللوكيشن بتاعها و لو انا فالشغل تعلق جرافته و لما
// نروح البيت تقلع الجرافته»). office.js says the place ("place" event, Office.place()): "away" = at work → she puts a tie
// on under her eyes (it drops in, she tightens the knot, a proud little bounce); "home" → she loosens it, it swings and
// falls off, and she looks relieved. "offline" changes nothing. Visual only, no sound, nothing dims (R12). The tie hides
// while a screen covers her face and follows her eyes when they move (full face / small face).
// Plain ES5, one IIFE, loading never throws; worn state kept in localStorage "tieOn" so a restart at work keeps it.
(function () {
  "use strict";
  var W = window, d = W.document, P = W.FaridaPlug || null;
  var SVG = '<svg viewBox="0 0 60 150" xmlns="http://www.w3.org/2000/svg">' +
    '<path class="tk" d="M18 4h24l-4 16H22z"/>' +
    '<path class="tb" d="M22 20h16l12 92-20 34-20-34z"/>' +
    '<path class="ts" d="M26 40l14-6v8l-14 6zM24 64l18-7v8l-18 7zM23 88l20-8v8l-20 8z"/></svg>';
  var CSS = "#tie{position:fixed;z-index:3;pointer-events:none;opacity:0;transform-origin:50% 0;" +
    "transition:opacity .5s ease,transform .7s cubic-bezier(.22,1,.36,1)}" +
    "#tie svg{display:block;width:100%;height:100%;filter:drop-shadow(0 0 1.2vh rgba(60,242,230,.45))}" +
    "#tie .tk{fill:#2bc4ba}#tie .tb{fill:#3cf2e6}#tie .ts{fill:#0e5f5a;opacity:.55}" +
    "#tie.on{opacity:1}#tie.drop{transform:translateY(-40vh) rotate(-8deg);opacity:0}" +
    "#tie.knot{animation:tieKnot .5s ease 2}#tie.off{transform:translateY(60vh) rotate(38deg);opacity:0;transition:opacity 1s ease .3s,transform 1.2s cubic-bezier(.5,0,.75,0)}" +
    "#tie.loose{transform:rotate(14deg);transition:transform .35s ease}" +
    "@keyframes tieKnot{0%,100%{transform:scaleY(1)}50%{transform:scaleY(.94)}}";
  var el = null, worn = false, busy = false, timer = null;
  function report(e, w) { try { if (P && P.err) P.err(e, "tie " + (w || "")); } catch (x) { /* fine */ } }
  function store(v) { try { W.localStorage.setItem("tieOn", v ? "1" : "0"); } catch (e) { /* fine */ } }
  function stored() { try { return W.localStorage.getItem("tieOn") === "1"; } catch (e) { return false; } }
  function build() {
    if (el || !d || !d.body) return;
    var st = d.createElement("style"); st.textContent = CSS; (d.head || d.documentElement).appendChild(st);
    el = d.createElement("div"); el.id = "tie"; el.setAttribute("aria-hidden", "true"); el.innerHTML = SVG;
    d.body.appendChild(el);
  }
  function faceShown() {
    var b = d.body;
    if (!b) return false;
    try { if (P && P.shown && P.shown()) return false; } catch (e) { /* below */ }
    try { if (W.FaridaUI && typeof W.FaridaUI.mode === "string" && W.FaridaUI.mode && W.FaridaUI.mode !== "face") return false; } catch (e) { /* below */ }
    return true;
  }
  /** under her eyes, from the face canvas and Face.metrics() (the same way moments.js places its props) */
  function place() {
    if (!el) return false;
    var F = W.Face, cv = d.getElementById("face");
    if (!F || F.stub || typeof F.metrics !== "function" || !cv) return false;
    var m = F.metrics(), r = cv.getBoundingClientRect();
    if (!m || !(m.W > 0) || !r || !(r.width > 0)) return false;
    var k = r.width / m.W, cx = r.left + m.cx * k, bottom = r.top + (m.cy + m.h / 2) * k;
    var h = Math.max(60, Math.min((W.innerHeight || 800) - bottom - 8, m.h * k * 0.9)), w = h * 0.4;
    el.style.left = Math.round(cx - w / 2) + "px";
    el.style.top = Math.round(bottom + 6) + "px";
    el.style.width = Math.round(w) + "px";
    el.style.height = Math.round(h) + "px";
    el.style.visibility = faceShown() ? "visible" : "hidden";
    return true;
  }
  function follow() {   // only while she wears it: keep it under her eyes
    clearTimeout(timer);
    if (!worn) return;
    try { place(); } catch (e) { report(e, "place"); }
    timer = setTimeout(follow, 700);
  }
  function mood(m, ms) { try { var F = W.Face; if (F && !F.stub && F.moods().indexOf(m) >= 0) F.set(m, ms); } catch (e) { /* fine */ } }
  function later(fn, ms) { setTimeout(function () { try { fn(); } catch (e) { report(e); } }, ms); }
  function putOn(animate) {
    build();
    if (!el || worn) return;
    worn = true; store(true); T.ons++;
    el.className = animate ? "drop" : "";
    place(); follow();
    if (!animate) { el.className = "on"; return; }
    busy = true;
    void el.offsetWidth;
    mood("curious", 1200);
    try { if (W.Face && W.Face.look) W.Face.look(0, 0.9, 1200); } catch (e) { /* fine */ }
    later(function () { el.className = "on"; }, 60);
    later(function () { el.className = "on knot"; mood("pleased", 1800); try { if (W.Face && W.Face.bounce) W.Face.bounce(); } catch (e) { /* fine */ } }, 900);
    later(function () { el.className = "on"; busy = false; }, 2000);
  }
  function takeOff(animate) {
    if (!el || !worn) { worn = false; store(false); return; }
    worn = false; store(false); T.offs++;
    clearTimeout(timer);
    if (!animate) { el.className = ""; return; }
    busy = true;
    try { if (W.Face && W.Face.look) W.Face.look(0, 0.9, 1000); } catch (e) { /* fine */ }
    el.className = "on loose";
    later(function () { el.className = "on"; }, 350);
    later(function () { el.className = "on loose"; }, 700);
    later(function () { el.className = "off"; mood("happy", 1800); }, 1100);
    later(function () { el.className = ""; busy = false; }, 2500);
  }
  function onPlace(s) {
    var p = s && s.place;
    if (p === "away") putOn(true); else if (p === "home") takeOff(true);
  }
  var T = W.FaridaTie = { ons: 0, offs: 0, get worn() { return worn; }, get busy() { return busy; }, on: putOn, off: takeOff, place: place };
  try {
    if (!P || P.stub) throw new Error("no FaridaPlug");
    P.on("place", onPlace);
    P.on("screen", function () { if (worn) place(); });
    P.ui(function () {
      build();
      var now = "home";
      try { if (W.Office && typeof W.Office.place === "function") now = W.Office.place(); } catch (e) { now = "home"; }
      if (now === "away" || (now !== "home" && stored())) putOn(false);
    });
  } catch (e) { report(e, "start"); }
})();
