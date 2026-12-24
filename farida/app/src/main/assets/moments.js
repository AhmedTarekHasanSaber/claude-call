// moments.js: small props beside «فريدة»'s eyes (build 9, ideas.md G2): a bolt she eats, a sweat drop, steam, a hungry
// battery, an envelope, a gift, an umbrella in the rain, a snowflake shiver, a dust puff (her sneeze), sparkles, z z z
// and a heart. Each one is a short "moment": a few SVG props (Phosphor fill icons, MIT) in one overlay layer around her
// face, animated with WAAPI (onfinish; a CSS fallback without it), plus her own expressions through Face's public calls
// (set / look / bounce / shake / chirp). face.js itself is never touched: the props are placed from the face canvas
// (canvas#face getBoundingClientRect, so they follow #faceBox's transform) and Face.metrics() / Face.eyes().
// Rules: one moment at a time, a cool-down per kind, never while her eyes are hidden (asleep, lids shut, the lamp's
// dark, a screen up, cameras open, the page hidden), nothing while fx.js draws, no sound unless the caller asks AND
// silent / night / FaridaPlug.policy("sounds") allow it (an existing Face.chirp, for a mood). Nothing here dims
// anything: the props only add light, and her expressions here never lower her eyes' brightness.
// The slot under her eyes (#moSlot) shows a moment's caption, or a lasting badge another part sets (Moments.badge):
// never over #ver / #mins / #status / #note / the time chip.
// Plain ES5 (the tablet's old WebView), one IIFE; loading it never throws; a failing moment only reports (FaridaPlug.err).
(function () {
  "use strict";
  var W = window;
  if (W.Moments && W.Moments.API) return;   // loaded twice: the first one stays

  // Phosphor Icons (MIT, (c) 2023 Phosphor Icons), fill weight. snowflake = the snowflake cut out of snowflake-fill (as
  // a solid shape); steam = one wisp of bowl-steam-fill.
  var ICON = {
    bolt: "M213.85,125.46l-112,120a8,8,0,0,1-13.69-7l14.66-73.33L45.19,143.49a8,8,0,0,1-3-13l112-120a8,8,0,0,1,13.69,7L153.18,90.9l57.63,21.61a8,8,0,0,1,3,12.95Z",
    drop: "M174,47.75a254.19,254.19,0,0,0-41.45-38.3,8,8,0,0,0-9.18,0A254.19,254.19,0,0,0,82,47.75C54.51,79.32,40,112.6,40,144a88,88,0,0,0,176,0C216,112.6,201.49,79.32,174,47.75Z",
    batteryLow: "M72,96v64a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V96a8,8,0,0,1,8-8H64A8,8,0,0,1,72,96ZM224,80v96a24,24,0,0,1-24,24H32A24,24,0,0,1,8,176V80A24,24,0,0,1,32,56H200A24,24,0,0,1,224,80Zm-16,0a8,8,0,0,0-8-8H32a8,8,0,0,0-8,8v96a8,8,0,0,0,8,8H200a8,8,0,0,0,8-8Zm40,8a8,8,0,0,0-8,8v64a8,8,0,0,0,16,0V96A8,8,0,0,0,248,88Z",
    batteryCharging: "M256,96v64a8,8,0,0,1-16,0V96a8,8,0,0,1,16,0ZM224,80v96a24,24,0,0,1-24,24H32A24,24,0,0,1,8,176V80A24,24,0,0,1,32,56H200A24,24,0,0,1,224,80Zm-85.19,43.79A8,8,0,0,0,132,120H112.94l10.22-20.42a8,8,0,1,0-14.32-7.16l-16,32A8,8,0,0,0,100,136h19.06l-10.22,20.42a8,8,0,0,0,14.32,7.16l16-32A8,8,0,0,0,138.81,123.79Z",
    batteryFull: "M200,56H32A24,24,0,0,0,8,80v96a24,24,0,0,0,24,24H200a24,24,0,0,0,24-24V80A24,24,0,0,0,200,56Zm8,120a8,8,0,0,1-8,8H32a8,8,0,0,1-8-8V80a8,8,0,0,1,8-8H200a8,8,0,0,1,8,8ZM192,96v64a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V96a8,8,0,0,1,8-8H184A8,8,0,0,1,192,96Zm64,0v64a8,8,0,0,1-16,0V96a8,8,0,0,1,16,0Z",
    envelope: "M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48ZM98.71,128,40,181.81V74.19Zm11.84,10.85,12,11.05a8,8,0,0,0,10.82,0l12-11.05,58,53.15H52.57ZM157.29,128,216,74.18V181.82Z",
    gift: "M216,72H180.92c.39-.33.79-.65,1.17-1A29.53,29.53,0,0,0,192,49.57,32.62,32.62,0,0,0,158.44,16,29.53,29.53,0,0,0,137,25.91a54.94,54.94,0,0,0-9,14.48,54.94,54.94,0,0,0-9-14.48A29.53,29.53,0,0,0,97.56,16,32.62,32.62,0,0,0,64,49.57,29.53,29.53,0,0,0,73.91,71c.38.33.78.65,1.17,1H40A16,16,0,0,0,24,88v32a16,16,0,0,0,16,16v64a16,16,0,0,0,16,16h60a4,4,0,0,0,4-4V120H40V88h80v32h16V88h80v32H136v92a4,4,0,0,0,4,4h60a16,16,0,0,0,16-16V136a16,16,0,0,0,16-16V88A16,16,0,0,0,216,72ZM84.51,59a13.69,13.69,0,0,1-4.5-10A16.62,16.62,0,0,1,96.59,32h.49a13.69,13.69,0,0,1,10,4.5c8.39,9.48,11.35,25.2,12.39,34.92C109.71,70.39,94,67.43,84.51,59Zm87,0c-9.49,8.4-25.24,11.36-35,12.4C137.7,60.89,141,45.5,149,36.51a13.69,13.69,0,0,1,10-4.5h.49A16.62,16.62,0,0,1,176,49.08,13.69,13.69,0,0,1,171.49,59Z",
    umbrella: "M240,126.63A112.21,112.21,0,0,0,128,24h0A112.21,112.21,0,0,0,16.05,126.63,16,16,0,0,0,32,144h88v56a32,32,0,0,0,64,0,8,8,0,0,0-16,0,16,16,0,0,1-32,0V144h88a16,16,0,0,0,16-17.37ZM32,128a96.15,96.15,0,0,1,76.2-85.89C96.48,58,81.85,86.11,80.17,128H32Zm143.83,0c-1.68-41.89-16.31-70-28-85.94A96.07,96.07,0,0,1,224,128Z",
    star: "M240,128a15.79,15.79,0,0,1-10.5,15l-63.44,23.07L143,229.5a16,16,0,0,1-30,0L89.94,166.06,26.5,143a16,16,0,0,1,0-30L89.94,89.94,113,26.5a16,16,0,0,1,30,0l23.07,63.44L229.5,113A15.79,15.79,0,0,1,240,128Z",
    heart: "M240,102c0,70-103.79,126.66-108.21,129a8,8,0,0,1-7.58,0C119.79,228.66,16,172,16,102A62.07,62.07,0,0,1,78,40c20.65,0,38.73,8.88,50,23.89C139.27,48.88,157.35,40,178,40A62.07,62.07,0,0,1,240,102Z",
    cloud: "M160.06,40A88.1,88.1,0,0,0,81.29,88.67h0A87.48,87.48,0,0,0,72,127.73,8.18,8.18,0,0,1,64.57,136,8,8,0,0,1,56,128a103.66,103.66,0,0,1,5.34-32.92,4,4,0,0,0-4.75-5.18A64.09,64.09,0,0,0,8,152c0,35.19,29.75,64,65,64H160a88.09,88.09,0,0,0,87.93-91.48C246.11,77.54,207.07,40,160.06,40Z",
    thermometerHot: "M152,146.08V40a32,32,0,0,0-64,0V146.08a56,56,0,1,0,64,0ZM136,56H104V40a16,16,0,0,1,32,0Zm41.3,24.77a8,8,0,0,1,2.33-11.07c15-9.79,26.87-4.75,35.51-1.06C223,72,227.76,74,235.63,68.89a8,8,0,0,1,8.74,13.41C237.88,86.53,232,88,226.69,88c-7,0-12.92-2.54-17.83-4.63C201,80,196.24,78,188.37,83.11A8,8,0,0,1,177.3,80.77Zm69.4,22.46a8,8,0,0,1-2.33,11.07C237.88,118.53,232,120,226.69,120c-7,0-12.92-2.54-17.83-4.63-7.87-3.36-12.62-5.38-20.49-.25a8,8,0,0,1-8.74-13.41c15-9.79,26.87-4.75,35.51-1.06,7.87,3.36,12.62,5.39,20.49.25A8,8,0,0,1,246.7,103.23Z",
    snowflake: "M170.37,143.22l18.94-6.76a8,8,0,1,1,5.38,15.08l-15.48,5.52,4.52,16.87a8,8,0,0,1-5.66,9.8A8.23,8.23,0,0,1,176,184a8,8,0,0,1-7.73-5.93l-5.57-20.8L136,141.86v30.83l13.66,13.65a8,8,0,0,1-11.32,11.32L128,187.31l-10.34,10.35a8,8,0,0,1-11.32-11.32L120,172.69V141.86L93.3,157.27l-5.57,20.8A8,8,0,0,1,80,184a8.23,8.23,0,0,1-2.07-.27,8,8,0,0,1-5.66-9.8l4.52-16.87-15.48-5.52a8,8,0,0,1,5.38-15.08l18.94,6.76L112,128,85.63,112.78l-18.94,6.76A8.18,8.18,0,0,1,64,120a8,8,0,0,1-2.69-15.54l15.48-5.52L72.27,82.07a8,8,0,0,1,15.46-4.14l5.57,20.8L120,114.14V83.31L106.34,69.66a8,8,0,0,1,11.32-11.32L128,68.69l10.34-10.35a8,8,0,0,1,11.32,11.32L136,83.31v30.83l26.7-15.41,5.57-20.8a8,8,0,0,1,15.46,4.14l-4.52,16.87,15.48,5.52A8,8,0,0,1,192,120a8.18,8.18,0,0,1-2.69-.46l-18.94-6.76L144,128Z",
    steam: "M81.77,55c5.35-6.66,6.67-11.16,6.12-13.14-.42-1.49-2.41-2.26-2.43-2.26A8,8,0,0,1,88,24a8.11,8.11,0,0,1,2.38.36c1,.31,9.91,3.33,12.79,12.76,2.46,8.07-.55,17.45-8.94,27.89-5.35,6.66-6.67,11.16-6.12,13.14.42,1.49,2.37,2.24,2.39,2.25A8,8,0,0,1,88,96a8.11,8.11,0,0,1-2.38-.36c-1-.31-9.91-3.33-12.79-12.76C70.37,74.81,73.38,65.43,81.77,55Z"
  };
  var VB = { steam: "66 20 42 80" };   // the viewBoxes that aren't 0 0 256 256
  var CYAN = "#3cf2e6", GOLD = "#ffd43b", RAIN = "#5ab3ff", ICE = "#e8f7ff", SAND = "#d9b37a", PINK = "#ff4d8d", CORAL = "#ff6b5a",
    SWEAT = "#8fd3ff", STEAM = "#eaf6ff";
  // ms before the same kind may play again (Moments.cool can be changed; opts.force skips it)
  var COOL = { eat: 60000, bolt: 20000, aww: 30000, sweat: 20000, steam: 20000, battery: 120000, envelope: 15000, gift: 15000,
    umbrella: 60000, shiver: 60000, dust: 60000, sparkles: 6000, zzz: 20000, heart: 6000 };
  var ALIAS = { snow: "shiver", snowflake: "shiver", cold: "shiver", sneeze: "dust", rain: "umbrella", hot: "sweat", hungry: "battery",
    battery_low: "battery", charge: "bolt", charging: "bolt", lightning: "bolt", full: "sparkles", sparkle: "sparkles", love: "heart",
    mail: "envelope", message: "envelope", present: "gift", sleep: "zzz", sleepy: "zzz", unplugged: "aww", sad: "aww" };

  // ---------------------------------------------------------------- small helpers
  function plug() { return W.FaridaPlug || null; }
  function err(e, where) { try { var P = plug(); if (P && typeof P.err === "function") P.err(e, "moments " + where); } catch (x) {} }
  function nowMs() {
    try { var P = plug(), d = P && typeof P.now === "function" ? P.now() : null; if (d && isFinite(d.getTime())) return d.getTime(); } catch (e) {}
    return Date.now();
  }
  function fin(v) { return typeof v === "number" && isFinite(v); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function str(v) { return v == null ? "" : String(v); }
  function r1(v) { return Math.round(v * 10) / 10; }
  function r3(v) { return Math.round(v * 1000) / 1000; }
  function px(v) { return Math.round(v * 10) / 10 + "px"; }
  function digits(s) {
    var P = plug();
    if (P && typeof P.digits === "function") { try { return P.digits(s); } catch (e) {} }
    return str(s).replace(/[0-9]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩".charAt(+c); });
  }
  function svgOf(name) {
    var d = ICON[name];
    if (!d) return "";
    return '<svg viewBox="' + (VB[name] || "0 0 256 256") + '" aria-hidden="true" focusable="false"><path fill="currentColor" d="' + d + '"/></svg>';
  }
  function norm(kind) { kind = str(kind).toLowerCase().replace(/[\s-]+/g, "_"); return ALIAS[kind] || kind; }
  function coolOf(kind) { var v = M.cool && M.cool[kind]; return fin(v) && v >= 0 ? v : 30000; }

  // ---------------------------------------------------------------- her style (style.css: dark, her cyan glow); Chrome 61
  var CSS = [
    "#moments{position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:7;pointer-events:none;overflow:hidden}",
    "#moments .mo{position:absolute;pointer-events:none}",
    "#moments .mo svg{display:block;width:100%;height:100%;overflow:visible}",
    "#moments .mo.tx{font-family:Manrope,system-ui,sans-serif;font-weight:700;line-height:1;text-align:center}",
    "#moments .mo.css{animation-name:mopop;animation-timing-function:ease-out;animation-fill-mode:both}",
    "@keyframes mopop{0%{opacity:0;transform:scale(.4)}20%{opacity:1;transform:scale(1.1)}80%{opacity:1;transform:scale(1)}100%{opacity:0;transform:scale(.9)}}",
    "#moSlot{position:fixed;left:50%;top:72vh;z-index:7;display:none;flex-direction:row;align-items:center;direction:rtl;padding:1vh 2.8vh;",
    "border-radius:99px;background:rgba(6,16,16,.8);border:1px solid rgba(60,242,230,.24);box-shadow:0 0 3vh rgba(60,242,230,.16);color:#bff3ee;",
    "font:600 4vh/1.15 Manrope,system-ui,sans-serif;white-space:nowrap;pointer-events:none;transform:translateX(-50%)}",
    "#moSlot.on{display:flex}",
    "#moSlot.squeezed{visibility:hidden}",
    "body:not(.face) #moSlot.on,body.lightsout #moSlot.on{display:none}",
    "#moSlot .ms-ic{display:block;flex:none;width:5vh;height:5vh;margin-left:1.4vh}",
    "#moSlot .ms-ic svg{display:block;width:100%;height:100%;fill:currentColor}",
    "#moSlot .ms-tx{display:block}",
    "#moSlot .ms-bar{position:relative;display:block;flex:none;width:12vh;height:2.2vh;margin-right:1.6vh;border-radius:1.1vh;background:#183332;",
    "overflow:hidden;direction:ltr}",
    "#moSlot .ms-bar i{position:absolute;left:0;top:0;width:100%;height:100%;background:#ffd43b;transform-origin:0 50%;box-shadow:0 0 1.4vh rgba(255,212,59,.7)}",
    "#moSlot.t-low,#moSlot.t-starving{color:#ffb3a8;border-color:rgba(255,107,90,.45);box-shadow:0 0 3vh rgba(255,107,90,.22)}",
    "#moSlot.t-low .ms-ic,#moSlot.t-starving .ms-ic{color:#ff6b5a}",
    "#moSlot.t-starving{background:rgba(40,8,6,.82)}",
    "#moSlot.t-eat{color:#ffe27a;border-color:rgba(255,212,59,.45);box-shadow:0 0 3vh rgba(255,212,59,.2)}",
    "#moSlot.t-full{color:#b9ffd9;border-color:rgba(120,230,170,.45)}",
    "#moSlot.t-full .ms-ic{color:#6fe3a5}",
    "#moSlot.t-hot{color:#ffc9a0;border-color:rgba(255,150,80,.45)}"
  ].join("");
  function css() {
    var d = W.document;
    if (!d || d.getElementById("momentsStyle")) return;
    var st = d.createElement("style");
    st.id = "momentsStyle";
    st.textContent = CSS;
    (d.head || d.documentElement).appendChild(st);
  }
  var layer = null, slot = null;
  function ensure() {
    var d = W.document;
    if (!d || !d.body) return null;
    css();
    if (!layer || !layer.parentNode) {
      layer = d.getElementById("moments") || d.createElement("div");
      layer.id = "moments";
      layer.setAttribute("aria-hidden", "true");
      if (!layer.parentNode) d.body.appendChild(layer);
    }
    if (!slot || !slot.parentNode) {
      slot = d.getElementById("moSlot") || d.createElement("div");
      slot.id = "moSlot";
      slot.setAttribute("dir", "rtl");
      slot.setAttribute("aria-hidden", "true");
      if (!slot.parentNode) d.body.appendChild(slot);
    }
    return layer;
  }

  // ---------------------------------------------------------------- where her eyes are (screen px)
  /** her eyes at rest, on the screen: the canvas rect (it follows #faceBox's transform) × Face.metrics(), the live
   *  sizes from Face.eyes() when it has them. null = no eyes to place things by. */
  function geo() {
    var d = W.document, F = W.Face;
    if (!d || !F || F.stub || typeof F.metrics !== "function") return null;
    var cv = d.getElementById("face");
    if (!cv || typeof cv.getBoundingClientRect !== "function") return null;
    var m = F.metrics();
    if (!m || !fin(m.W) || m.W <= 0 || !fin(m.cx) || !fin(m.cy) || !fin(m.w) || !fin(m.h)) return null;
    var r = cv.getBoundingClientRect();
    if (!r || !(r.width > 0) || !(r.height > 0)) return null;
    var k = r.width / m.W;
    var half = m.w * 0.276, a = m.w * 0.187, b = m.h / 2.5;   // face.js geom(): w = 2 gap + 1.2 bw, h = 1.25 bh
    try {
      var e = typeof F.eyes === "function" ? F.eyes() : null;
      if (e && e.length === 2 && e[0] && e[1] && fin(e[0].x) && fin(e[1].x) && fin(e[0].a) && fin(e[1].a) && fin(e[0].b) && fin(e[1].b)) {
        var gx = Math.abs(e[1].x - e[0].x) / 2;
        if (gx > m.w * 0.1 && gx < m.w * 0.5) half = gx;
        a = clamp(Math.max(e[0].a, e[1].a), m.w * 0.12, m.w * 0.26);
        b = clamp(Math.max(e[0].b, e[1].b), m.h * 0.25, m.h * 0.52);
      }
    } catch (x) { /* metrics only */ }
    var X = function (x) { return r.left + x * k; }, Y = function (y) { return r.top + y * k; };
    var vw = W.innerWidth || m.W, vh = W.innerHeight || m.H;
    var cy = Y(m.cy);
    return {
      L: { x: X(m.cx - half), y: cy }, R: { x: X(m.cx + half), y: cy }, mid: { x: X(m.cx), y: cy },
      a: a * k, b: b * k, half: half * k, k: k, vw: vw, vh: vh,
      top: cy - b * k, bottom: cy + b * k, rest: Y(m.cy + m.h / 2)
    };
  }

  // ---------------------------------------------------------------- can a moment play now?
  var paused = false, cur = null, lastAt = {};
  /** "" = her eyes are there to be seen, else why not */
  function hiddenWhy(opts) {
    var d = W.document, F = W.Face, P = plug();
    if (!d || !d.body) return "no page";
    if (!F || F.stub || typeof F.metrics !== "function") return "no eyes";
    if (d.hidden || paused) return "hidden";
    if (d.body.classList && d.body.classList.contains("lightsout")) return "dark";
    if (F.sleeping || F.dozing || F.shut) return "asleep";
    var UI = W.FaridaUI, small = F.full === false;
    try { if (UI && typeof UI.mode === "string" && UI.mode !== "face") small = true; } catch (e) {}
    try { if (P && typeof P.shown === "function" && P.shown()) small = true; } catch (e2) {}
    if (small && !(opts && opts.small)) return "small";
    if (W.Lamp && W.Lamp.busy) return "lamp";
    if ((W.Draw && W.Draw.busy) || (W.FaridaLiving && W.FaridaLiving.busy)) return "drawing";
    var box = d.getElementById("faceBox");
    if (box && W.getComputedStyle) {
      var cs = W.getComputedStyle(box);
      if (cs && (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity < 0.2)) return "no eyes";
    }
    return "";
  }
  function can(kind, opts) {
    opts = opts || {};
    if (!LIB.hasOwnProperty(kind)) return "unknown";
    if (cur) return "busy";
    try { if (W.Fx && W.Fx.playing && W.Fx.playing.length) return "fx"; } catch (e) {}
    var h = hiddenWhy(opts);
    if (h) return h;
    if (!opts.force && lastAt.hasOwnProperty(kind)) {
      var t = nowMs(), last = lastAt[kind];
      if (t >= last && t - last < coolOf(kind)) return "cool";
    }
    return "";
  }

  // ---------------------------------------------------------------- building a moment
  /** a keyframe: moved (dx, dy px), scaled (sx, sy), turned (r deg), opacity o, at offset k */
  function fr(dx, dy, sx, sy, r, o, k) {
    return { transform: "translate(" + r1(dx) + "px," + r1(dy) + "px) scale(" + r3(sx) + "," + r3(sy) + ") rotate(" + r1(r) + "deg)", opacity: o, offset: k };
  }
  function gone(el) { try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) {} }
  /** a prop: a box of w × h px centred on (x, y), kept inside the screen */
  function prop(c, cls, html, w, h, x, y, color, glow) {
    var d = W.document, el = d.createElement("div"), g = c.g;
    el.className = "mo mo-" + cls;
    el.style.width = px(w);
    el.style.height = px(h);
    el.style.left = px(clamp(x - w / 2, 0, Math.max(0, g.vw - w)));
    el.style.top = px(clamp(y - h / 2, 0, Math.max(0, g.vh - h)));
    el.style.color = color;
    if (glow !== false) el.style.filter = "drop-shadow(0 0 " + px(Math.max(2, Math.min(w, h) * 0.09)) + " " + (glow || color) + ")";
    el.style.opacity = "0";
    el.innerHTML = html;
    layer.appendChild(el);
    c.els.push(el);
    return el;
  }
  function icon(c, name, s, x, y, color, glow, extra) { return prop(c, extra ? name + " " + extra : name, svgOf(name), s, s, x, y, color, glow); }
  /** an animation of a prop (WAAPI; the CSS fallback without it). keep = it isn't the prop's last one (don't remove it yet) */
  function ani(c, el, frames, ms, delay, easing, fill, keep) {
    if (!el) return null;
    delay = delay || 0;
    if (typeof el.animate === "function") {
      try {
        var a = el.animate(frames, { duration: ms, delay: delay, easing: easing || "ease-out", fill: fill || "both" });
        c.anims.push(a);
        if (!keep) a.onfinish = function () { gone(el); };
        return a;
      } catch (e) { err(e, "animate " + c.kind); }
    }
    if (!keep) {   // no WAAPI: a pop and a fade, then gone
      el.style.opacity = "";
      el.className += " css";
      el.style.animationDuration = ms + "ms";
      el.style.animationDelay = delay + "ms";
      c.timers.push(setTimeout(function () { gone(el); }, delay + ms + 30));
    }
    return null;
  }
  function later(c, ms, fn) {
    var run = function () { if (cur !== c) return; try { fn(); } catch (e) { err(e, c.kind); } };
    if (!ms) run(); else c.timers.push(setTimeout(run, ms));
  }
  /** her face in the moment (Face's public calls only); opts.face === false = props only */
  function face(c, ms, fn) {
    if (c.opts.face === false) return;
    later(c, ms, function () { var F = W.Face; if (F && !F.stub) fn(F); });
  }
  /** an existing Face.chirp, for a mood: only when the caller asked (opts.sound) and silent / night / policy allow it */
  function soundOk() {
    var P = plug(), F = W.Face;
    if (!F || F.stub || F.muted || F.full === false || typeof F.chirp !== "function") return false;
    if (W.Shush && W.Shush.silent) return false;
    if (P && typeof P.soundOk === "function") return !!P.soundOk("mood");
    var h = new Date().getHours();
    if (h >= 23 || h < 6) return false;
    return !(P && typeof P.policy === "function" && P.policy("sounds", { kind: "mood" }) === false);
  }
  function sound(c, ms, notes, vol) {
    if (c.opts.sound !== true) return;
    later(c, ms, function () { if (soundOk()) { M.chirps++; W.Face.chirp(notes, vol); } });
  }
  /** the canvas of her eyes squashes a moment (a chomp): a CSS transform on canvas#face, gone when it ends */
  function squash(c) {
    if (!M.squash || c.opts.face === false) return;
    var d = W.document, cv = d && d.getElementById("face"), F = W.Face;
    if (!cv || typeof cv.animate !== "function" || !F || typeof F.metrics !== "function") return;
    var m = F.metrics(), ox = r1(m.cx), oy = r1(m.cy);
    var t = function (sx, sy) { return "translate(" + ox + "px," + oy + "px) scale(" + sx + "," + sy + ") translate(" + (-ox) + "px," + (-oy) + "px)"; };
    try { c.anims.push(cv.animate([{ transform: t(1, 1), offset: 0 }, { transform: t(1.035, 0.9), offset: 0.35 }, { transform: t(1, 1), offset: 1 }], { duration: 280, easing: "ease-out" })); }
    catch (e) { err(e, "squash"); }
  }
  function sparkles(c, delay, n, cx, cy, rx, ry) {
    var g = c.g;
    for (var i = 0; i < n; i++) {
      var e = i % 2 ? g.R : g.L, ang = i * 2.39996 + 0.6;
      var x = cx != null ? cx + Math.cos(ang) * rx : e.x + Math.cos(ang) * g.a * 1.3;
      var y = cy != null ? cy + Math.sin(ang) * ry : e.y + Math.sin(ang) * g.b * 1.12;
      var s = g.a * (0.26 + (i % 3) * 0.08);
      var el = icon(c, "star", s, x, y, i % 3 ? CYAN : "#ffffff", CYAN);
      ani(c, el, [fr(0, 0, 0, 0, 0, 0, 0), fr(0, 0, 1.2, 1.2, 40, 1, 0.45), fr(0, 0, 0, 0, 90, 0, 1)], 900, delay + i * 85, "ease-out");
    }
  }

  // ---------------------------------------------------------------- the moments
  // each: dur (ms), run(c, g, opts). c.g = where her eyes are (screen px): L / R / mid {x, y}, a / b (an eye's half
  // width / height), top / bottom (of the eyes), half (centre to an eye), vw / vh.
  var LIB = {
    // a charging bolt beside her right eye (as he sees it)
    bolt: { dur: 1700, run: function (c, g) {
      var s = g.a * 0.95, el = icon(c, "bolt", s, g.R.x + g.a * 1.5, g.R.y - g.b * 0.55, GOLD);
      ani(c, el, [fr(0, s * 0.2, 0.2, 0.2, -20, 0, 0), fr(0, 0, 1.18, 1.18, 8, 1, 0.3), fr(0, 0, 1, 1, 0, 1, 0.5), fr(0, -s * 0.08, 1.05, 1.05, -4, 1, 0.78),
        fr(0, -s * 0.25, 0.9, 0.9, 0, 0, 1)], 1600, 0, "ease-out");
      face(c, 0, function (F) { F.set("excited", 1300); F.bounce(); F.look(0.55, -0.25, 1100); });
    } },
    // plugged in: «بتاكل كهربا». The bolt flies in from the right into the gap between her eyes, three chomps, then
    // pleased, sparkles, and the battery bar under her eyes fills to opts.pct
    eat: { dur: 4300, run: function (c, g, o) {
      var s = Math.min(g.a * 0.9, Math.max(16, (g.half - g.a) * 1.8)), tx = g.mid.x, ty = g.mid.y + g.b * 0.32;
      var fx = g.vw + s - tx, fy = g.mid.y - g.b * 0.9 - ty, el = icon(c, "bolt", s, tx, ty, GOLD);
      ani(c, el, [fr(fx, fy, 0.6, 0.6, 50, 0, 0), fr(fx * 0.3, fy * 0.5 - g.b * 0.25, 0.95, 0.95, 18, 1, 0.55), fr(0, 0, 1, 1, 0, 1, 1)], 750, 0,
        "cubic-bezier(.2,.8,.3,1)", "both", true);
      face(c, 0, function (F) { F.set("excited", 900); F.look(0.7, -0.15, 700); });
      face(c, 600, function (F) { F.look(0, 0.3, 1500); });
      var bites = [850, 1300, 1750];
      for (var i = 0; i < 3; i++) {
        (function (i, t) {
          var from = 1 - i / 3, to = 1 - (i + 1) / 3;
          ani(c, el, [fr(0, 0, from, from, 0, 1, 0), fr(0, s * 0.06, from * 1.15, from * 0.82, i % 2 ? 7 : -7, 1, 0.4), fr(0, 0, to, to, 0, to > 0 ? 1 : 0, 1)],
            260, t, "ease-in", "forwards", i < 2);
          for (var j = 0; j < 3; j++) {   // crumbs
            var ang = Math.PI * (0.15 + j * 0.35) + i, cr = icon(c, "star", s * 0.16, tx, ty, GOLD, false);
            ani(c, cr, [fr(0, 0, 0.4, 0.4, 0, 0, 0), fr(Math.cos(ang) * s * 0.35, Math.sin(ang) * s * 0.3, 1, 1, 60, 1, 0.3),
              fr(Math.cos(ang) * s * 0.8, Math.sin(ang) * s * 0.7 + s * 0.3, 0.5, 0.5, 120, 0, 1)], 520, t + 60, "ease-out");
          }
          face(c, t, function (F) { F.set("happy", 420); F.bounce(); squash(c); });
          sound(c, t, [[330, 230, 0.07]], 0.08);
        })(i, bites[i]);
      }
      face(c, 2200, function (F) { F.set("pleased", 1800); F.look(0, 0, 900); });
      sparkles(c, 2200, 8);
      later(c, 2150, function () {
        var pct = fin(o.pct) ? clamp(Math.round(o.pct), 0, 100) : null;
        caption(c, { icon: "batteryCharging", text: pct == null ? "بتاكل كهربا" : digits(pct) + "٪", bar: pct, grow: true, tone: "eat" });
      });
    } },
    // unplugged: a little «aww» (her eyebrows go sad; her eyes stay as bright)
    aww: { dur: 1400, run: function (c) {
      face(c, 0, function (F) { F.set("worried", 1300); F.look(0, 0.45, 1100); });
      sound(c, 0, [[600, 380, 0.35]], 0.08);
    } },
    // hot: a drop slides down beside her right eye
    sweat: { dur: 2600, run: function (c, g) {
      var s = g.a * 0.56, y0 = g.R.y - g.b * 0.8, y1 = g.R.y + g.b * 0.55, el = icon(c, "drop", s, g.R.x + g.a * 1.08, y0, SWEAT, null, "sweat");
      ani(c, el, [fr(0, -s * 0.3, 0.3, 0.3, 0, 0, 0), fr(0, 0, 1, 1, 0, 1, 0.2), fr(0, (y1 - y0) * 0.45, 1, 1.05, 0, 1, 0.55), fr(0, y1 - y0, 0.85, 0.9, 0, 0, 1)],
        2400, 0, "ease-in");
      face(c, 0, function (F) { F.set("bored", 2400); F.look(-0.15, 0.2, 1800); });
    } },
    // hot: steam rises over her head
    steam: { dur: 2900, run: function (c, g) {
      var w = g.a * 0.5, h = w * 80 / 42, y = g.top - h * 0.45;
      for (var i = 0; i < 3; i++) {
        var el = prop(c, "steam", svgOf("steam"), w, h, g.mid.x + (i - 1) * g.a * 0.95, y + (i === 1 ? -h * 0.15 : 0), STEAM);
        ani(c, el, [fr(0, h * 0.3, 0.7, 0.7, 0, 0, 0), fr(0, 0, 1, 1, 0, 0.9, 0.3), fr(0, -h * 0.75, 1.15, 1.15, i === 1 ? 0 : (i - 1) * 6, 0, 1)], 1900, i * 380, "ease-out");
      }
      face(c, 0, function (F) { F.set("bored", 2600); });
    } },
    // hungry: the battery blinks under her eyes, her eyes wobble sideways three times (a tummy rumble)
    battery: { dur: 2400, run: function (c, g) {
      var s = g.a * 1.05, el = icon(c, "batteryLow", s, g.mid.x, g.mid.y + g.b * 0.8, CORAL);
      ani(c, el, [fr(0, s * 0.2, 0.5, 0.5, 0, 0, 0), fr(0, 0, 1.1, 1.1, 0, 1, 0.16), fr(0, 0, 1, 1, 0, 1, 0.28), fr(0, 0, 1, 1, 0, 0.35, 0.42),
        fr(0, 0, 1, 1, 0, 1, 0.56), fr(0, 0, 1, 1, 0, 0.35, 0.7), fr(0, 0, 1, 1, 0, 1, 0.84), fr(0, s * 0.1, 0.9, 0.9, 0, 0, 1)], 2300, 0, "linear");
      face(c, 0, function (F) { F.set("bored", 2300); F.look(-0.32, 0.18, 300); });
      face(c, 300, function (F) { F.look(0.32, 0.18, 300); });
      face(c, 600, function (F) { F.look(-0.32, 0.18, 300); });
      face(c, 900, function (F) { F.look(0.26, 0.15, 300); F.shake(); });
      face(c, 1250, function (F) { F.look(0, 0.1, 900); });
      sound(c, 0, [[180, 120, 0.2], [150, 105, 0.26]], 0.07);
    } },
    // a message for him: an envelope flies in and lands over her eyes
    envelope: { dur: 2700, run: function (c, g) {
      var s = g.a * 0.95, y = Math.max(s * 0.55, g.top - s * 0.62), el = icon(c, "envelope", s, g.mid.x, y, CYAN);
      var dx = g.vw * 0.42, dy = -(y + s);
      ani(c, el, [fr(dx, dy, 0.4, 0.4, 25, 0, 0), fr(dx * 0.2, -s * 0.25, 1.05, 1.05, -8, 1, 0.42), fr(0, 0, 1, 1, 0, 1, 0.56), fr(0, -s * 0.06, 1.04, 1.04, 4, 1, 0.68),
        fr(0, 0, 1, 1, -3, 1, 0.8), fr(0, -s * 0.15, 0.95, 0.95, 0, 0, 1)], 2600, 0, "ease-out");
      face(c, 0, function (F) { F.set("curious", 1000); F.look(0.6, -0.6, 900); });
      face(c, 1000, function (F) { F.set("excited", 1400); F.bounce(); F.look(0, -0.35, 1200); });
    } },
    // something new: a gift drops from the top with a bounce, its lid pops with sparkles
    gift: { dur: 3300, run: function (c, g) {
      var s = g.a * 1.05, y = Math.max(s * 0.55, g.top - s * 0.62), el = icon(c, "gift", s, g.mid.x, y, CYAN);
      ani(c, el, [fr(0, -(y + s), 1, 1, 0, 1, 0), fr(0, 0, 1.06, 0.92, 0, 1, 0.3), fr(0, -s * 0.18, 0.98, 1.04, 0, 1, 0.4), fr(0, 0, 1, 1, 0, 1, 0.5),
        fr(0, 0, 1.14, 1.14, 0, 1, 0.6), fr(0, 0, 1, 1, 0, 1, 0.68), fr(0, -s * 0.1, 0.9, 0.9, 0, 0, 1)], 3200, 0, "ease-out");
      face(c, 0, function (F) { F.set("curious", 1100); F.look(0, -0.75, 1100); });
      face(c, 1150, function (F) { F.set("excited", 1700); F.bounce(); });
      sparkles(c, 1850, 7, g.mid.x, y - s * 0.2, s * 0.75, s * 0.55);
    } },
    // rain now or soon: a small umbrella opens over her eyes, drops fall around it
    umbrella: { dur: 3900, run: function (c, g) {
      var room = (g.top - g.b * 0.15 - g.vh * 0.02) / 0.47;   // its top stays on the screen
      var s = Math.max(g.a * 1.2, Math.min(g.half * 2 + g.a * 0.9, g.vw * 0.5, room)), x = g.mid.x - s * 0.094;   // the hook in the gap
      var y = Math.max(s * 0.41, g.top - g.b * 0.15 - s * 0.0625), el = icon(c, "umbrella", s, x, y, CYAN);
      ani(c, el, [fr(0, s * 0.15, 0.12, 0.9, -10, 0, 0), fr(0, -s * 0.04, 1.08, 1, 4, 1, 0.25), fr(0, 0, 1, 1, 0, 1, 0.35), fr(0, 0, 1, 1, -3, 1, 0.6),
        fr(0, 0, 1, 1, 3, 1, 0.8), fr(0, -s * 0.05, 0.95, 0.95, 0, 0, 1)], 3800, 0, "ease-out");
      var y0 = Math.max(4, y - s * 0.45), y1 = g.mid.y + g.b * 1.05, ds = Math.max(8, g.a * 0.22);
      for (var i = 0; i < 14; i++) {
        var side = i % 2 ? 1 : -1, f = ((i * 37) % 100) / 100;
        var lo = side < 0 ? x - s * 0.5 - g.a * 1.1 : x + s * 0.47, hi = side < 0 ? x - s * 0.47 : x + s * 0.5 + g.a * 1.1;
        var d = icon(c, "drop", ds, lo + f * (hi - lo), y0, RAIN, false, "raindrop");
        ani(c, d, [fr(0, 0, 0.7, 1, 0, 0, 0), fr(0, (y1 - y0) * 0.15, 0.8, 1.1, 0, 0.9, 0.15), fr(0, y1 - y0, 0.6, 1.2, 0, 0, 1)], 700, 450 + i * 190, "ease-in");
      }
      for (var j = 0; j < 4; j++) {   // a few land on the umbrella and splash off
        var sx = x + (j - 1.5) * s * 0.22, top = y - s * 0.3, d2 = icon(c, "drop", ds, sx, y0, RAIN, false, "raindrop"), out = (j < 2 ? -1 : 1) * s * 0.12;
        ani(c, d2, [fr(0, 0, 0.8, 1, 0, 0, 0), fr(0, (top - y0) * 0.5, 0.8, 1.1, 0, 0.9, 0.3), fr(0, top - y0, 0.9, 0.9, 0, 1, 0.65),
          fr(out, top - y0 - s * 0.06, 0.4, 0.4, 0, 0, 1)], 760, 800 + j * 520, "ease-in");
      }
      face(c, 0, function (F) { F.set("curious", 1200); F.look(0, -0.75, 1100); });
      face(c, 1300, function (F) { F.set("pleased", 2200); F.look(0, 0, 900); });
    } },
    // cold: frost at the corners of her eyes, narrowed eyes, a shiver
    shiver: { dur: 2700, run: function (c, g) {
      var s = g.a * 0.7, sides = [g.L, g.R];
      for (var i = 0; i < 2; i++) {
        var e = sides[i], dir = i ? 1 : -1;
        var big = icon(c, "snowflake", s, e.x + dir * g.a * 1.2, e.y - g.b * 0.55, ICE, CYAN, "frost");
        ani(c, big, [fr(0, 0, 0.2, 0.2, -40, 0, 0), fr(0, 0, 1.1, 1.1, 10, 1, 0.25), fr(0, 0, 1, 1, 60, 1, 0.7), fr(0, s * 0.15, 0.85, 0.85, 110, 0, 1)], 2500, i * 120, "ease-out");
        for (var j = 0; j < 2; j++) {
          var sm = icon(c, "snowflake", s * 0.5, e.x + dir * g.a * (0.9 + j * 0.55), e.y - g.b * (0.1 - j * 0.3), ICE, false, "frost");
          ani(c, sm, [fr(0, -s * 0.4, 0.5, 0.5, 0, 0, 0), fr(dir * s * 0.1, 0, 1, 1, 50, 0.95, 0.3), fr(dir * s * 0.25, s * 0.9, 0.8, 0.8, 140, 0, 1)], 2000, 300 + j * 350 + i * 150, "ease-in");
        }
      }
      face(c, 0, function (F) { F.set("focused", 2400); });
      for (var k = 0; k < 6; k++) face(c, k * 330, function (F) { F.shake(); });
    } },
    // dust in the air: «ha… ha… atchoo!» and a dust puff
    dust: { dur: 2600, run: function (c, g) {
      face(c, 0, function (F) { F.set("squint", 800); F.look(0, -0.45, 750); });
      face(c, 380, function (F) { F.bounce(); });
      face(c, 780, function (F) { F.set("surprised", 650); F.shake(); F.look(0, 0.3, 600); });
      face(c, 1550, function (F) { F.blink(); F.set("pleased", 1000); F.look(0, 0, 700); });
      var s = g.a * 0.7, cx = g.mid.x, cy = g.mid.y + g.b * 0.55;
      for (var i = 0; i < 6; i++) {
        var ang = Math.PI * (0.12 + 0.76 * i / 5), dx = Math.cos(ang) * g.a * 1.7, dy = Math.sin(ang) * g.b * 0.8;
        var el = icon(c, "cloud", s * (i % 2 ? 0.8 : 1), cx, cy, SAND, false, "puff");
        ani(c, el, [fr(0, 0, 0.3, 0.3, 0, 0, 0), fr(dx * 0.4, dy * 0.4, 0.9, 0.9, 0, 0.85, 0.25), fr(dx, dy, 1.45, 1.45, 0, 0, 1)], 1150, 780 + i * 40, "ease-out");
      }
    } },
    sparkles: { dur: 1900, run: function (c) {
      sparkles(c, 0, 9);
      face(c, 0, function (F) { F.set("pleased", 1700); });
    } },
    // tired: z z z drift up from beside her right eye (her lids heavy; her eyes as bright as ever)
    zzz: { dur: 3100, run: function (c, g) {
      for (var i = 0; i < 3; i++) {
        var fs = g.a * (0.38 + i * 0.12), el = prop(c, "z", "z", fs, fs, g.R.x + g.a * (1.05 + i * 0.35), g.R.y - g.b * (0.7 + i * 0.35), CYAN);
        el.className += " tx";
        el.style.fontSize = px(fs);
        ani(c, el, [fr(0, 0, 0.5, 0.5, -10, 0, 0), fr(g.a * 0.15, -g.b * 0.2, 1, 1, 0, 1, 0.4), fr(g.a * 0.35, -g.b * 0.55, 1.15, 1.15, 8, 0, 1)], 1500, i * 420, "ease-out");
      }
      face(c, 0, function (F) { F.set("bored", 2800); });
    } },
    heart: { dur: 2000, run: function (c, g) {
      var s = g.a * 0.7, y = Math.max(s * 0.6, g.top - s * 0.45), el = icon(c, "heart", s, g.mid.x, y, PINK);
      ani(c, el, [fr(0, s * 0.2, 0, 0, 0, 0, 0), fr(0, 0, 1.2, 1.2, 0, 1, 0.22), fr(0, 0, 1, 1, 0, 1, 0.36), fr(0, 0, 1.15, 1.15, 0, 1, 0.48), fr(0, 0, 1, 1, 0, 1, 0.6),
        fr(0, -s * 0.7, 0.9, 0.9, 0, 0, 1)], 1900, 0, "ease-out");
      face(c, 0, function (F) { F.set("happy", 1700); F.bounce(); });
    } }
  };

  // ---------------------------------------------------------------- the slot under her eyes: a caption or a badge
  var badgeSpec = null, capSpec = null, capT = null;
  function slotRender() {
    var d = W.document;
    if (!d || !d.body) return;
    var spec = capSpec || badgeSpec;
    if (!spec) {
      if (slot) { slot.className = ""; slot.setAttribute("data-kind", ""); while (slot.firstChild) slot.removeChild(slot.firstChild); }
      return;
    }
    if (!ensure()) return;
    while (slot.firstChild) slot.removeChild(slot.firstChild);
    if (spec.icon && ICON[spec.icon]) {
      var ic = d.createElement("span");
      ic.className = "ms-ic";
      ic.innerHTML = svgOf(spec.icon);
      slot.appendChild(ic);
    }
    if (spec.text) {
      var tx = d.createElement("span");
      tx.className = "ms-tx";
      if (spec.id && /^[A-Za-z][\w-]*$/.test(spec.id)) tx.id = spec.id;
      tx.textContent = spec.text;
      slot.appendChild(tx);
    }
    if (fin(spec.bar)) {
      var bar = d.createElement("span"), fill = d.createElement("i"), k = r3(clamp(spec.bar / 100, 0, 1));
      bar.className = "ms-bar";
      fill.style.transform = "scaleX(" + k + ")";
      bar.appendChild(fill);
      slot.appendChild(bar);
      if (spec.grow && typeof fill.animate === "function") {
        try { fill.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(" + k + ")" }], { duration: 900, easing: "ease-out" }); } catch (e) {}
      }
    }
    slot.className = "on t-" + (spec.tone || "cap");
    slot.setAttribute("data-kind", spec.kind || "");
    place();
  }
  /** the slot's place: under her eyes, above #note / the time chip (≤ 80% of the screen's height), never over her eyes */
  function place() {
    if (!slot || !/(^|\s)on(\s|$)/.test(slot.className)) return;
    var g = geo(), d = W.document;
    if (!g) return;
    var h = slot.offsetHeight || g.vh * 0.07, top = g.rest + g.vh * 0.015, maxTop = g.vh * 0.8 - h, minTop = g.bottom + g.vh * 0.005;
    var note = d.getElementById("note");
    if (note && /(^|\s)on(\s|$)/.test(note.className) && note.textContent) {
      var r = note.getBoundingClientRect();
      if (r.height > 0) maxTop = Math.min(maxTop, r.top - h - g.vh * 0.01);
    }
    top = Math.min(top, maxTop);
    slot.style.left = Math.round(g.mid.x) + "px";
    slot.style.top = Math.round(Math.max(top, minTop)) + "px";
    var squeezed = top < minTop;   // no room between her eyes and the note: not over either
    if (squeezed !== /(^|\s)squeezed(\s|$)/.test(slot.className)) slot.className = squeezed ? slot.className + " squeezed" : slot.className.replace(/\s*squeezed/g, "");
  }
  function caption(c, spec) {
    if (cur !== c) return;
    if (capT) { clearTimeout(capT); capT = null; }
    capSpec = { c: c, kind: c.kind, icon: spec.icon, text: str(spec.text), tone: spec.tone || "cap", bar: spec.bar, grow: spec.grow };
    slotRender();
  }
  /** the moment's caption goes when it ends, or opts.hold ms later (at most 6 s: time to read it from across the room) */
  function uncaption(c, cut) {
    if (!capSpec || capSpec.c !== c) return;
    var hold = cut ? 0 : fin(c.opts.hold) ? clamp(c.opts.hold, 0, 6000) : 0, cs = capSpec;
    if (capT) { clearTimeout(capT); capT = null; }
    if (!hold) { capSpec = null; slotRender(); return; }
    capT = setTimeout(function () { capT = null; if (capSpec === cs) { capSpec = null; slotRender(); } }, hold);
  }
  /** a lasting badge under her eyes (another part's: e.g. body.js's hungry battery): {kind, icon, text, tone, bar}; null =
   *  off (onlyKind: only if it is still that kind's). A moment's caption takes the slot while it plays. */
  function badge(spec, onlyKind) {
    if (spec == null) {
      if (onlyKind && (!badgeSpec || badgeSpec.kind !== onlyKind)) return false;
      badgeSpec = null;
    } else if (typeof spec === "object") {
      badgeSpec = { kind: str(spec.kind), id: spec.id, icon: spec.icon, text: str(spec.text), tone: spec.tone, bar: spec.bar };
    } else return false;
    if (!capSpec) slotRender();
    return true;
  }

  // ---------------------------------------------------------------- play / stop
  function note(line) {
    var d = new Date(), p = function (n) { return (n < 10 ? "0" : "") + n; };
    M.log.push(p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()) + " " + line);
    while (M.log.length > 30) M.log.shift();
  }
  /** show(kind, opts) -> true when it plays. opts: force (no cool-down), face (false = props only), sound (true = her
   *  mood chirp, when allowed), caption (words under her eyes), icon / tone (the caption's), hold (ms the caption stays
   *  after the props, ≤ 6 s), pct (eat), small (on a screen's
   *  small eyes too), why (for the log). false -> Moments.why says why not (busy / cool / hidden / asleep / …) */
  function show(kind, opts) {
    opts = opts && typeof opts === "object" ? opts : {};
    kind = norm(kind);
    try {
      var why = can(kind, opts), g = why ? null : geo();
      if (!why && !g) why = "no eyes";
      if (!why && !ensure()) why = "no page";
      if (why) { M.why = why; return false; }
      var c = { kind: kind, at: nowMs(), els: [], anims: [], timers: [], opts: opts, g: g };
      cur = c;
      lastAt[kind] = c.at;
      M.last = { kind: kind, at: c.at, why: str(opts.why) };
      M.count++;
      M.why = "";
      note(kind + (opts.why ? " (" + str(opts.why).slice(0, 30) + ")" : ""));
      LIB[kind].run(c, g, opts);
      if (opts.caption) caption(c, { text: opts.caption, icon: opts.icon, tone: opts.tone });
      c.timers.push(setTimeout(function () { end(c); }, LIB[kind].dur));
      return true;
    } catch (e) {
      err(e, "show " + kind);
      try { if (cur && cur.kind === kind) end(cur); } catch (x) {}
      M.why = "error";
      return false;
    }
  }
  function end(c, cut) {
    if (!c) return false;
    var i;
    for (i = 0; i < c.timers.length; i++) clearTimeout(c.timers[i]);
    for (i = 0; i < c.anims.length; i++) { try { c.anims[i].onfinish = null; c.anims[i].cancel(); } catch (e) {} }
    for (i = 0; i < c.els.length; i++) gone(c.els[i]);
    c.timers = []; c.anims = []; c.els = [];
    if (cur === c) cur = null;
    uncaption(c, cut);
    return true;
  }
  function stop() {
    if (capT && capSpec) { clearTimeout(capT); capT = null; capSpec = null; slotRender(); }   // a caption still held
    return cur ? end(cur, true) : false;
  }

  var M = W.Moments = {
    API: 1,
    kinds: Object.keys(LIB),
    cool: (function () { var o = {}, k; for (k in COOL) if (COOL.hasOwnProperty(k)) o[k] = COOL[k]; return o; })(),
    last: null,        // {kind, at (FaridaPlug's clock, ms), why} of the last moment that started
    count: 0, chirps: 0, why: "", log: [],
    squash: true,      // the eat moment's chomps squash her canvas a moment (false = off)
    show: show,
    busy: function () { return !!cur; },
    /** "" when show(kind, opts) would play now, else why not */
    can: function (kind, opts) { return can(norm(kind), opts); },
    stop: stop,
    badge: badge,
    get badgeKind() { return badgeSpec ? badgeSpec.kind : ""; },
    get playing() { return cur ? cur.kind : ""; },
    place: place,
    geo: geo,
    svg: svgOf,
    icon: function (name) { return ICON[name] || ""; }
  };

  // ---------------------------------------------------------------- start: never throws
  try {
    var P = plug(), d0 = W.document;
    if (P && typeof P.on === "function") {
      P.on("pause", function () { paused = true; stop(); });   // the cameras over her (onNativePause)
      P.on("resume", function () { paused = false; place(); });
    }
    if (d0 && typeof d0.addEventListener === "function") d0.addEventListener("visibilitychange", function () { if (d0.hidden) stop(); else place(); });
    if (typeof W.addEventListener === "function") W.addEventListener("resize", function () { try { place(); } catch (e) { err(e, "resize"); } });
    var up = function () { try { ensure(); slotRender(); } catch (e) { err(e, "start"); } };
    if (P && typeof P.ui === "function") P.ui(up);
    else if (d0 && d0.readyState === "loading") d0.addEventListener("DOMContentLoaded", up);
    else up();
  } catch (e) { err(e, "load"); }
})();
