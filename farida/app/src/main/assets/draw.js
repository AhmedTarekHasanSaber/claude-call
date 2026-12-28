// Farida build 8 (he said Dec 20: «عايزها تبقي فيها من امكانيات sky dive زي انها ممكن ترسملي حجات عاشاشه و تتفاعل معايا»).
// What she can do on her screen besides her eyes, all from Gemini's tools (talk.js → Draw.tool):
//   draw          — a small SVG drawing beside her face (her face slides aside), drawn line by line, gone after a while
//                   or on clear_drawing. Only a safe subset of SVG is kept (sanitize): shapes and text, colours and
//                   numbers; never a script, a link, an image, a style or anything that loads from outside;
//   point_camera  — the front camera, big and mirrored for a moment, with a ring on his face («إنت هنا»); the picture
//                   stays on the tablet (nothing is sent anywhere);
//   draw_with_me  — a drawing pad for his finger; what he draws goes to her (GeminiLive.sendImage, a small JPEG of the
//                   strokes only, at most every 4 s) so she can guess it and react;
//   tictactoe     — a game of X-O on the screen: he taps, she plays her move by the tool (or by herself if the talk has
//                   ended), with a little party at the end.
// Taps on the pad / the board never count as her «silent» double tap (data-nodbl, shush.js).
(function () {
  "use strict";
  const NAT = window.FaridaNative || null;
  const SVGNS = "http://www.w3.org/2000/svg";
  const D = window.Draw = { count: 0, last: null, log: [], get busy() { return !!(cur || pad || game || peek); }, get taken() { return !!(pad || game || peek); }, get playing() { return !!(game && !game.over); } };
  const note = (line) => { const s = new Date().toISOString().slice(11, 19) + " " + line; D.log.push(s); if (D.log.length > 60) D.log.shift(); try { NAT && NAT.log && NAT.log("draw: " + line); } catch (e) {} };
  const F = () => window.Face || null;
  const fx = (n) => { try { window.Fx && Fx.play(n, { why: "draw" }); } catch (e) {} };
  const say = (live, text, key) => { try { if (live && !live.closed && live.sayWhenFree) { live.sayWhenFree(text, key); return true; } } catch (e) {} return false; };
  const liveNow = () => (window.Talk && Talk.S && Talk.S.live && !Talk.S.live.closed ? Talk.S.live : null);
  const keepTalking = () => { try { if (window.Talk && Talk.S) Talk.S.lastAct = Date.now(); } catch (e) {} };

  // ================= the safe SVG subset
  const EL = { svg: 1, g: 1, path: 1, line: 1, circle: 1, ellipse: 1, rect: 1, polyline: 1, polygon: 1, text: 1, tspan: 1 };
  const NUM = /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?(px|%)?$/i;
  const COLOR = /^(none|transparent|currentcolor|#[0-9a-f]{3,8}|[a-z]{3,20}|rgba?\(\s*[\d.%\s,]+\)|hsla?\(\s*[\d.%\s,deg]+\))$/i;
  const ATTR = {
    x: NUM, y: NUM, x1: NUM, y1: NUM, x2: NUM, y2: NUM, cx: NUM, cy: NUM, r: NUM, rx: NUM, ry: NUM, width: NUM, height: NUM,
    dx: NUM, dy: NUM, "stroke-width": NUM, "font-size": NUM, opacity: NUM, "fill-opacity": NUM, "stroke-opacity": NUM,
    d: /^[MmLlHhVvCcSsQqTtAaZz0-9eE\s.,+-]{1,6000}$/, points: /^[0-9eE\s.,+-]{1,4000}$/,
    fill: COLOR, stroke: COLOR,
    "stroke-linecap": /^(butt|round|square)$/, "stroke-linejoin": /^(miter|round|bevel)$/, "text-anchor": /^(start|middle|end)$/,
    "fill-rule": /^(nonzero|evenodd)$/, "font-weight": /^(normal|bold|[1-9]00)$/, "stroke-dasharray": /^[\d\s.,]{1,60}$/,
    transform: /^(\s*(translate|scale|rotate|skewX|skewY|matrix)\(\s*[-\d.eE\s,]*\)\s*,?)*\s*$/,
    viewBox: /^\s*-?[\d.]+[\s,]+-?[\d.]+[\s,]+[\d.]+[\s,]+[\d.]+\s*$/,
  };
  const DRAWN = { path: 1, line: 1, circle: 1, ellipse: 1, rect: 1, polyline: 1, polygon: 1 };
  /** svg text from Gemini → a fresh SVG element holding only the safe subset (never the parsed nodes themselves), or
   *  { error }. The parse is inert (DOMParser): nothing in it runs or loads. */
  D.sanitize = function (src) {
    src = String(src == null ? "" : src).trim();
    if (!src) return { error: "empty" };
    if (src.length > 30000) return { error: "too big" };
    src = src.replace(/^```[a-z]*\s*/i, "").replace(/```\s*$/, "");   // a fenced block from the model
    if (!/^<svg[\s>]/i.test(src)) src = '<svg viewBox="0 0 100 100">' + src + "</svg>";
    let doc;
    try { doc = new DOMParser().parseFromString("<!doctype html><body>" + src, "text/html"); } catch (e) { return { error: "unreadable" }; }
    const root = doc && doc.querySelector("svg");
    if (!root) return { error: "no svg" };
    let n = 0, texts = 0, dropped = 0;
    function copy(node, depth) {
      const name = String(node.localName || node.nodeName || "").toLowerCase();
      if (!EL[name] || depth > 12) { dropped++; return null; }
      if (++n > 300) return null;
      const el = document.createElementNS(SVGNS, name === "svg" && depth ? "g" : name);
      for (const at of Array.from(node.attributes || [])) {
        let k = at.name; if (k.toLowerCase() === "viewbox") k = "viewBox";
        const rule = ATTR[k], v = String(at.value).trim();
        if (!rule || !v || v.length > 6000 || /url\(|javascript:|expression|[<>&;{}]|@import|data:/i.test(v) || !rule.test(v)) { if (rule || !/^(xmlns|version)/i.test(k)) dropped++; continue; }
        if (k === "viewBox" && name !== "svg") continue;
        el.setAttribute(k, v);
      }
      for (const ch of Array.from(node.childNodes || [])) {
        if (ch.nodeType === 1) { const c = copy(ch, depth + 1); if (c) el.appendChild(c); }
        else if (ch.nodeType === 3 && (name === "text" || name === "tspan")) {
          const t = ch.nodeValue.replace(/\s+/g, " ").slice(0, 80);
          if (t.trim()) { if (++texts > 14) return el; el.appendChild(document.createTextNode(t)); }
        }
      }
      return el;
    }
    const out = copy(root, 0);
    if (!out || !out.childNodes.length) return { error: "nothing drawable", dropped: dropped };
    if (!out.getAttribute("viewBox")) {
      const w = parseFloat(root.getAttribute("width")) || 100, h = parseFloat(root.getAttribute("height")) || 100;
      out.setAttribute("viewBox", "0 0 " + w + " " + h);
    }
    out.removeAttribute("width"); out.removeAttribute("height");
    // her look on black: shapes with no colour of their own are lines of light; text is light
    if (!out.getAttribute("fill")) out.setAttribute("fill", "none");
    if (!out.getAttribute("stroke")) out.setAttribute("stroke", "#3cf2e6");
    // lines and words sized to her drawing's own scale (a 100-high drawing and a 1000-high one look alike)
    const vb = String(out.getAttribute("viewBox")).trim().split(/[\s,]+/).map(Number), vh = vb.length === 4 && vb[3] > 0 && isFinite(vb[3]) ? vb[3] : 100;
    if (!out.getAttribute("stroke-width")) out.setAttribute("stroke-width", String(+Math.max(.5, vh * .022).toFixed(2)));
    if (!out.getAttribute("font-size")) out.setAttribute("font-size", String(+Math.max(3, vh * .08).toFixed(1)));
    out.setAttribute("font-family", "Manrope, system-ui, sans-serif");
    out.setAttribute("stroke-linecap", out.getAttribute("stroke-linecap") || "round");
    out.setAttribute("stroke-linejoin", out.getAttribute("stroke-linejoin") || "round");
    for (const t of Array.from(out.querySelectorAll("text"))) { if (!t.getAttribute("fill")) t.setAttribute("fill", "#e8fbff"); if (!t.getAttribute("stroke")) t.setAttribute("stroke", "none"); }
    return { el: out, n: n, texts: texts, dropped: dropped, svg: new XMLSerializer().serializeToString(out) };
  };

  // ================= her drawing beside her face
  let cur = null;   // { box, until, timer }
  function box(id) {
    let b = document.getElementById(id);
    if (!b) { b = document.createElement("div"); b.id = id; document.body.appendChild(b); }
    return b;
  }
  function slide(on, x) { const f = F(); if (!f) return; f.shift(on ? (x || -.45) : 0, 0); if (on) f.look(.65, 0, 2500); }
  /** 24.32: line by line into an element already on the page: each shape's stroke runs in, then its fill fades in;
   *  texts appear after the lines before them. Returns when it ends (ms). Also ink.js (her answer to his drawing). */
  D.animate = function (svgEl) {
    const s = { el: svgEl };
    // line by line: each shape's stroke runs in, then its fill fades in; texts appear after the lines before them
    const items = Array.from(s.el.querySelectorAll("*")).filter((e) => DRAWN[e.localName] || e.localName === "text");
    let total = 0;
    const plan = items.map((e) => {
      let len = 300;
      if (DRAWN[e.localName]) { try { len = e.getTotalLength ? e.getTotalLength() : 300; } catch (x) {} if (!isFinite(len) || len <= 0) len = 300; }
      const ms = e.localName === "text" ? 350 : Math.max(220, Math.min(1100, len * 9));
      total += ms; return { e: e, len: len, ms: ms };
    });
    const k = total > 6500 ? 6500 / total : 1;
    let t = 150;
    for (const p of plan) {
      const e = p.e, ms = p.ms * k, delay = t; t += ms * .8;
      if (e.localName === "text") {
        e.style.opacity = "0"; e.style.transition = `opacity ${ms}ms ease ${delay}ms`;
      } else {
        const fill = e.getAttribute("fill"), stroke = e.getAttribute("stroke");
        if (stroke === "none" && fill && fill !== "none") e.style.stroke = fill;   // a filled shape: its outline is drawn first
        e.style.strokeDasharray = p.len + " " + p.len; e.style.strokeDashoffset = String(p.len);
        e.style.transition = `stroke-dashoffset ${ms}ms ease-in-out ${delay}ms, fill-opacity 400ms ease ${delay + ms}ms`;
        if (fill && fill !== "none") e.style.fillOpacity = "0";
        e.__wasStroke = stroke;
      }
    }
    void svgEl.getBoundingClientRect();   // the start state is on screen before the transitions begin
    requestAnimationFrame(() => {
      for (const p of plan) {
        const e = p.e;
        if (e.localName === "text") e.style.opacity = "1";
        else { e.style.strokeDashoffset = "0"; if (e.style.fillOpacity === "0") e.style.fillOpacity = e.getAttribute("fill-opacity") || "1"; }
      }
    });
    // a filled shape whose outline was borrowed gets its own (none) back once drawn
    setTimeout(() => { for (const p of plan) if (p.e.__wasStroke === "none") p.e.style.stroke = ""; }, t + 900);
    return t;
  };
  D.show = function (svg, seconds) {
    const s = D.sanitize(svg);
    if (s.error) return s;
    D.clear(true);
    if (window.FaridaUI && FaridaUI.mode !== "face") { try { FaridaUI.show("face"); } catch (e) {} }
    const b = box("drawing"); b.innerHTML = ""; b.appendChild(s.el); b.className = "on";
    slide(true);
    const t = D.animate(s.el), items = Array.from(s.el.querySelectorAll("*")).filter((e) => DRAWN[e.localName] || e.localName === "text");
    const secs = Math.max(8, Math.min(300, +seconds || 45));
    cur = { at: Date.now(), until: Date.now() + secs * 1000, timer: setTimeout(() => D.clear(), secs * 1000), n: items.length };
    D.count++; D.last = { at: Date.now(), n: items.length, texts: s.texts, dropped: s.dropped, ms: Math.round(t) };
    note("drawing: " + items.length + " shapes" + (s.dropped ? ", " + s.dropped + " unsafe parts dropped" : ""));
    return { ok: true, n: items.length, dropped: s.dropped };
  };
  D.clear = function (quick) {
    if (!cur) return false;
    clearTimeout(cur.timer); cur = null;
    const b = document.getElementById("drawing");
    if (b && !quick && window.Ink) { try { const svg = b.querySelector("svg"); Ink.smokeOver(svg || b); } catch (e) {} }   // 24.31: her drawing goes up in smoke too
    if (b) { b.className = quick ? "" : "out"; setTimeout(() => { if (!cur && b.className !== "on") { b.className = ""; b.innerHTML = ""; } }, quick ? 0 : 600); }
    if (!pad && !game && !peek) slide(false);
    return true;
  };

  // ================= the camera, big for a moment, with a ring on his face (point_camera); nothing leaves the tablet
  let peek = null;
  D.point = function (a) {
    const v = window.Senses && Senses.video, src = v && v.srcObject;
    if (!src || !(v.videoWidth > 0)) return { error: "no camera" };
    D.unpoint(true);
    const b = box("peekbig"); b.innerHTML = '<video muted playsinline autoplay></video><svg viewBox="0 0 100 75" preserveAspectRatio="none"></svg><div class="lbl" dir="auto"></div>';
    const vid = b.querySelector("video"); vid.muted = true; vid.srcObject = src; vid.play().catch(() => {});
    const svg = b.querySelector("svg"), fw = v.videoWidth, fh = v.videoHeight;
    const rings = [];
    const tr = window.Faces && Faces.S && Faces.S.tracks ? Faces.S.tracks.slice() : [];
    const sx = 100 / (window.Faces && Faces.S ? Faces.S.fw || fw : fw), sy = 75 / (window.Faces && Faces.S ? Faces.S.fh || fh : fh);
    if (a && isFinite(+a.x) && isFinite(+a.y) && a.x !== "" && a.y !== "") rings.push({ x: Math.max(0, Math.min(1, +a.x)) * 100, y: Math.max(0, Math.min(1, +a.y)) * 75, r: 9 });
    else {
      tr.sort((p, q) => q.box.w - p.box.w);
      for (const t of (a && a.target === "all" ? tr : tr.slice(0, 1))) {   // mirrored like the picture
        const bx = t.box; rings.push({ x: 100 - (bx.x + bx.w / 2) * sx, y: (bx.y + bx.h / 2) * sy, r: Math.max(6, bx.w * sx * .62) });
      }
    }
    svg.innerHTML = rings.map((r) => `<circle cx="${r.x.toFixed(1)}" cy="${r.y.toFixed(1)}" r="${r.r.toFixed(1)}"/>`).join("");
    b.querySelector(".lbl").textContent = String((a && a.label) || "").slice(0, 40);
    b.className = "on";
    slide(true, -.5);
    const secs = Math.max(3, Math.min(30, +(a && a.seconds) || 8));
    peek = { timer: setTimeout(() => D.unpoint(), secs * 1000), rings: rings.length };
    note("camera peek, " + rings.length + " ring(s)");
    return { ok: true, rings: rings.length };
  };
  D.unpoint = function (quick) {
    if (!peek) return false;
    clearTimeout(peek.timer); peek = null;
    const b = document.getElementById("peekbig");
    if (b) { const vid = b.querySelector("video"); if (vid) { try { vid.srcObject = null; } catch (e) {} } b.className = ""; b.innerHTML = ""; }
    if (!cur && !pad && !game) slide(false);
    return !quick;
  };

  // ================= draw with me: his finger draws, she sees it
  let pad = null;
  D.padOn = function (live) {
    if (pad) return true;
    D.clear(true); D.unpoint(true); endGame(true);
    if (window.FaridaUI && FaridaUI.mode !== "face") { try { FaridaUI.show("face"); } catch (e) {} }
    const b = box("pad"); b.setAttribute("data-nodbl", "1");
    b.innerHTML = '<canvas></canvas><div class="bar"><button class="clr" aria-label="clear"></button><span class="dots"></span><button class="x" aria-label="close"></button></div>';
    const COLS = ["#3cf2e6", "#ff5ca0", "#ffd666", "#ffffff", "#8c78ff"];
    const dots = b.querySelector(".dots");
    COLS.forEach((c, i) => { const d = document.createElement("button"); d.className = "dot" + (i ? "" : " on"); d.style.background = c; d.setAttribute("data-c", c); dots.appendChild(d); });
    const PH = window.PH || {}, ic = (n) => `<svg viewBox="0 0 256 256" aria-hidden="true">${PH[n] || ""}</svg>`;
    b.querySelector(".x").innerHTML = ic("x-circle") || "×"; b.querySelector(".clr").innerHTML = ic("trash") || "⌫";
    b.className = "on";
    const cv = b.querySelector("canvas"), g = cv.getContext("2d");
    const fit = () => { const r = cv.getBoundingClientRect(); cv.width = Math.max(1, Math.round(r.width)); cv.height = Math.max(1, Math.round(r.height)); g.fillStyle = "#000"; g.fillRect(0, 0, cv.width, cv.height); };
    fit();
    pad = { b: b, cv: cv, g: g, color: COLS[0], strokes: 0, dirty: false, sentAt: 0, sends: 0, told: false, lastAt: Date.now(), timer: 0, idle: 0 };
    let downAt = null;
    cv.addEventListener("pointerdown", (e) => { e.stopPropagation(); downAt = { x: e.offsetX, y: e.offsetY }; g.strokeStyle = pad.color; g.lineWidth = Math.max(4, cv.width / 140); g.lineCap = "round"; g.lineJoin = "round"; g.beginPath(); g.moveTo(e.offsetX, e.offsetY); g.lineTo(e.offsetX + .1, e.offsetY + .1); g.stroke(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
    cv.addEventListener("pointermove", (e) => { if (!downAt) return; g.lineTo(e.offsetX, e.offsetY); g.stroke(); pad.dirty = true; });
    const up = () => { if (!downAt || !pad) return; downAt = null; pad.strokes++; pad.dirty = true; pad.lastAt = Date.now(); keepTalking(); schedule(); };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    b.querySelector(".x").addEventListener("click", () => D.padOff("closed"));
    b.querySelector(".clr").addEventListener("click", () => { fit(); pad.strokes = 0; pad.dirty = false; const f = F(); f && f.set("surprised", 600); });
    dots.addEventListener("click", (e) => { const c = e.target && e.target.getAttribute && e.target.getAttribute("data-c"); if (!c) return; pad.color = c; Array.from(dots.children).forEach((d) => d.classList.toggle("on", d === e.target)); });
    if (window.FaridaDoor) { slide(false); const f = F(); if (f) f.look(.65, 0, 2500); } else slide(true, -.62);   // (build 148: door.js sets her eyes beside the pad, whole)
    const f = F(); f && f.set("excited", 1500);
    pad.idle = setInterval(() => { if (pad && Date.now() - pad.lastAt > 180000) D.padOff("3 min with no drawing"); }, 5000);
    note("pad on");
    return true;
  };
  /** his drawing to her: after he lifts his finger (1.2 s), at most every 4 s, only when it changed */
  function schedule() {
    if (!pad) return;
    clearTimeout(pad.timer);
    const wait = Math.max(1200, 4000 - (Date.now() - pad.sentAt));
    pad.timer = setTimeout(sendPad, wait);
  }
  function sendPad() {
    if (!pad || !pad.dirty) return false;
    const live = liveNow();
    if (!live || !live.sendImage) return false;   // nobody to show it to now: it waits on the pad
    const W = 512, H = Math.max(1, Math.round(512 * pad.cv.height / pad.cv.width)), c = document.createElement("canvas");
    c.width = W; c.height = H; c.getContext("2d").drawImage(pad.cv, 0, 0, W, H);
    let b64 = "";
    try { b64 = c.toDataURL("image/jpeg", .72).split(",")[1] || ""; } catch (e) { return false; }
    if (!b64 || !live.sendImage(b64, "image/jpeg")) return false;
    pad.dirty = false; pad.sentAt = Date.now(); pad.sends++; keepTalking();
    if (!pad.told) { pad.told = true; say(live, "(ده اللي بيرسمه بصباعه على شاشة التابلت دلوقتي، وهيوصلك تاني كل ما يكمّل. اتفرجي وخمّني أو علّقي بكلمة قصيرة حلوة.)", "pad"); }
    note("pad → her (" + Math.round(b64.length / 1024) + " KB)");
    return true;
  }
  D.sendPad = sendPad;
  D.padOff = function (why) {
    if (!pad) return false;
    clearTimeout(pad.timer); clearInterval(pad.idle);
    const b = pad.b; pad = null;
    b.className = ""; b.innerHTML = "";
    if (!cur && !game && !peek) slide(false);
    note("pad off (" + (why || "?") + ")");
    return true;
  };

  // ================= X-O: he is X, she is O; cells 1..9 from the top left, row by row
  let game = null;
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  function winner(c) { for (const l of LINES) if (c[l[0]] && c[l[0]] === c[l[1]] && c[l[0]] === c[l[2]]) return { who: c[l[0]], line: l }; return c.every((x) => x) ? { who: "draw" } : null; }
  function boardText(c) { return [0, 3, 6].map((i) => c.slice(i, i + 3).map((x, j) => x || String(i + j + 1)).join(" ")).join(" | "); }
  /** her own move when the talk is over (or she's slow): win, else block, else mostly the best cell, sometimes not */
  function aiMove(c) {
    const free = c.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
    for (const who of ["O", "X"]) for (const i of free) { const t = c.slice(); t[i] = who; if (winner(t) && winner(t).who === who) return i; }
    if (Math.random() < .3) return free[Math.floor(Math.random() * free.length)];
    if (!c[4]) return 4;
    const corners = [0, 2, 6, 8].filter((i) => !c[i]);
    return corners.length ? corners[Math.floor(Math.random() * corners.length)] : free[0];
  }
  D.aiMove = aiMove;
  function startGame(first) {
    D.clear(true); D.unpoint(true); D.padOff("game");
    endGame(true);
    if (window.FaridaUI && FaridaUI.mode !== "face") { try { FaridaUI.show("face"); } catch (e) {} }
    const b = box("ttt"); b.setAttribute("data-nodbl", "1");
    b.innerHTML = Array.from({ length: 9 }, (_, i) => `<button class="cell" data-i="${i}"></button>`).join("") + '<svg class="win" viewBox="0 0 300 300"></svg>';
    b.className = "on";
    game = { b: b, c: Array(9).fill(""), turn: first === "me" ? "O" : "X", over: null, moves: 0, waitT: 0, endT: 0 };
    paint();
    b.addEventListener("click", (e) => { const t = e.target && e.target.closest ? e.target.closest(".cell") : null; if (t) hisMove(+t.getAttribute("data-i")); });
    slide(true, -.5);
    note("x-o: " + (game.turn === "X" ? "he starts" : "she starts"));
    if (game.turn === "O") herTurn();
    return game;
  }
  function paint() {
    if (!game) return;
    const cells = game.b.querySelectorAll(".cell");
    game.c.forEach((v, i) => { const el = cells[i]; if (el.getAttribute("data-v") !== v) { el.setAttribute("data-v", v); el.textContent = v === "X" ? "✕" : v === "O" ? "◯" : ""; } });
    game.b.classList.toggle("her", game.turn === "O" && !game.over);
  }
  function put(i, who) {
    if (!game || game.over || game.c[i] || i < 0 || i > 8) return false;
    game.c[i] = who; game.moves++; game.at = Date.now(); game.turn = who === "X" ? "O" : "X";
    paint();
    const w = winner(game.c);
    if (w) finish(w);
    return true;
  }
  function hisMove(i) {
    if (!game || game.over || game.turn !== "X") return;
    if (!put(i, "X")) return;
    keepTalking();
    if (!game.over) herTurn("he played " + (i + 1));
  }
  /** her move: the tablet plays it; in a talk she says a little word with it */
  function herTurn() {
    if (!game || game.over) return;
    const f = F(); f && f.set("thinking", 1500);
    clearTimeout(game.waitT);
    const live = liveNow();
    const asked = live && say(live, `(إكس أو: هو لعب. اللوحة دلوقتي (الأرقام = خانات فاضية): ${boardText(game.c)}. دورك إنتي (O)، والتابلت بيحطها مكانك دلوقتي: قولي كلمة صغيرة بس، من غير أدوات.)`, "ttt");
    game.waitT = setTimeout(() => { if (game && !game.over && game.turn === "O") put(aiMove(game.c), "O"); }, asked ? 1600 : 700);   // (build 107: her cell was a number in Google's tool, and that number broke its line. The tablet plays it, as it did whenever she was late)
  }
  function finish(w) {
    game.over = w; clearTimeout(game.waitT);
    const f = F();
    if (w.line) {
      const p = (i) => [50 + (i % 3) * 100, 50 + Math.floor(i / 3) * 100];
      const a = p(w.line[0]), z = p(w.line[2]);
      game.b.querySelector(".win").innerHTML = `<line x1="${a[0]}" y1="${a[1]}" x2="${z[0]}" y2="${z[1]}"/>`;
    }
    if (w.who === "X") { fx("confetti"); f && f.set("surprised", 900); setTimeout(() => f && f.set("happy", 1500), 900); }
    else if (w.who === "O") { f && f.set("joy", 1500); fx("giggle"); }
    else { f && f.set("wink", 1200); }
    const live = liveNow();
    say(live, w.who === "X" ? "(إكس أو: هو كسب! هنّيه بكلمة حلوة.)" : w.who === "O" ? "(إكس أو: إنتي كسبتي! اتباهي شوية بهزار.)" : "(إكس أو: اتعادلتوا.)", "ttt");
    note("x-o over: " + w.who);
    game.endT = setTimeout(() => endGame(), 7000);
  }
  function endGame(quick) {
    if (!game) return false;
    clearTimeout(game.waitT); clearTimeout(game.endT);
    const b = game.b; game = null;
    b.className = ""; b.innerHTML = "";
    if (!quick && !cur && !pad && !peek) slide(false);
    return true;
  }
  D.endGame = endGame;   // (door.js)
  D.game = () => (game ? { c: game.c.slice(), turn: game.turn, over: game.over ? game.over.who : "" } : null);
  D.tap = hisMove;   // tests

  // ================= Gemini's tools
  D.tool = async function (name, a, live) {
    a = a || {};
    if (name === "draw") {
      const r = D.show(a.svg || a.drawing || a.code || "", a.seconds);
      if (r.error) return { result: "الرسمة ماتنفعش (" + r.error + "): ابعتي SVG بسيط بأشكال وخطوط بس (path, line, circle, rect, polyline, polygon, text) جوه viewBox 0 0 100 100." };
      return { result: "اترسمت قدامه على الشاشة (" + r.n + " شكل). اتكلمي عنها بطبيعية من غير ما توصفي إزاي رسمتيها." };
    }
    if (name === "clear_drawing") {
      const any = D.clear() | D.unpoint() | endGame() | D.padOff("clear_drawing");
      return { result: any ? "اتمسحت" : "مفيش حاجة على الشاشة", scheduling: "SILENT" };
    }
    if (name === "point_camera") {
      const r = D.point(a);
      if (r.error) return { result: "الكاميرا الأمامية مش شغالة دلوقتي" };
      return { result: r.rings ? "الكاميرا ظاهرة كبيرة على الشاشة ثواني، ودايرة على وشه. قوليله «إنت هنا» بكلمة صغيرة." : "الكاميرا ظاهرة كبيرة ثواني، بس مش شايفة وش فيها دلوقتي." };
    }
    if (name === "draw_with_me") {
      if (a.on === false || a.on === "false") { D.padOff("tool"); return { result: "قفلت لوحة الرسم", scheduling: "SILENT" }; }
      D.padOn(live);
      return { result: "لوحة الرسم مفتوحة قدامه: هو بيرسم بصباعه ورسمته هتوصلك صورة كل ما يكمّل. شجّعيه يبدأ بكلمة صغيرة." };
    }
    if (name === "tictactoe") {
      const act = String(a.action || "start").toLowerCase();
      if (act === "end") { endGame(); return { result: "خلصت اللعبة", scheduling: "SILENT" }; }
      if (act === "start" && a.keep && game && !game.over && game.c.some((x) => x) && Date.now() - (game.at || 0) < 180000 && !(window.FaridaUI && FaridaUI.mode !== "face")) return { result: "إكس أو شغالة قدامه خلاص، والتابلت بيلعب دورك. اللوحة: " + boardText(game.c), scheduling: "SILENT" };   // build 107: Google named the game again in the middle of it: the board isn't wiped
      if (act === "start" || !game) {
        const first = /^(me|farida|her|she|o)$/i.test(String(a.first || a.who_starts || "")) ? "me" : "him";
        startGame(first);
        return { result: "لوحة إكس أو على الشاشة: هو X وإنتي O، الخانات من 1 لـ 9 من فوق شمال لتحت يمين. " + (first === "me" ? "إنتي اللي بتبدأي: هيوصلك دورك." : "هو اللي بيبدأ: يدوس على خانة، وهيوصلك دورك.") };
      }
      if (act === "move") {
        const i = Math.round(+a.cell) - 1;
        if (!game || game.over) return { result: "مفيش لعبة شغالة" };
        if (game.turn !== "O") return { result: "مش دورك، استني هو يلعب. اللوحة: " + boardText(game.c) };
        if (!(i >= 0 && i <= 8) || game.c[i]) return { result: "الخانة دي مش فاضية. الفاضي: " + game.c.map((x, j) => (x ? "" : j + 1)).filter(Boolean).join(" ") };
        put(i, "O");
        const w = game && game.over;
        return { result: w ? (w.who === "O" ? "لعبتي وكسبتي!" : w.who === "draw" ? "اتعادلتوا" : "خلصت") : "لعبتي في " + (i + 1) + ". دوره دلوقتي.", scheduling: "SILENT" };
      }
      return { result: "action: start | move | end" };
    }
    return { result: "unknown" };
  };
})();
