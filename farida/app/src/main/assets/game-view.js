// The games' two windows (build 83): her eyes grow into two pictures and shrink back into eyes. He said, Dec 23: «طلعلها صورتين فعنيكي».
// What is seen is only what games.js says now (show(view)): nothing is remembered here but how far each thing has moved.
//   view = {id, title, eyes: [L, R] | null (her own face), dots: [got, of] | null, shut, fx: [n, "right"|"wrong"|"won"]}
//     L / R = {scene, v, rings: [[x, y, r], …]} two pictures to compare | {cells: [{p, off, dark, hot, dim, n}]} single things
// One canvas (#game) over her face and under fx.js's; a picture is drawn once into a small canvas of its own and kept while it is on: a frame is a few
// drawImage. Nothing runs while nothing moves. Her real eyes are hidden behind the windows (body.gaming) and always come back.
// cellAt(n, x, y) = which of n things a finger at x, y (−50 … 50 of the window) is on.
(function (W) {
  "use strict";
  const D = W.document; if (!D || !D.createElement) return;
  const IN = 420, OUT = 320, BLINK = 300, C = { ring: "255,214,92", right: "120,232,160", wrong: "255,128,110" };
  const EAR = "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm20,128a4.21,4.21,0,0,0,1.33-.22,8,8,0,0,1,5.34,15.08A20,20,0,0,1,128,148c0-8.85,4.77-15.23,9-20.87,3.77-5,7-9.38,7-15.13a16,16,0,0,0-32,0,8,8,0,0,1-16,0,32,32,0,0,1,64,0c0,11.07-5.66,18.63-10.2,24.71-3.6,4.81-5.8,7.93-5.8,11.29A4,4,0,0,0,148,152Zm36-32a8,8,0,0,1-8-8,48,48,0,0,0-96,0c0,11.9,6.71,20.5,13.82,29.6,7,8.92,14.18,18.15,14.18,30.4a20,20,0,0,0,34,14.29,8,8,0,1,1,11.19,11.42A36,36,0,0,1,92,172c0-6.74-5-13.14-10.79-20.55C73.54,141.63,64,129.41,64,112a64,64,0,0,1,128,0A8,8,0,0,1,184,120Z";   // (Phosphor «ear», fill)
  let cv = null, x = null, bar = null, boxes = [], V = null, old = null, raf = 0, last = 0, open = 0, want = 0, W0 = 0, H0 = 0, Q = 1, lidAt = -1e9, shakeAt = -1e9, joyAt = -1e9, fxN = 0, nextLid = 0, cache = new Map(), ringAt = {}, cellAtMs = {}, S = { shown: 0, paints: 0, frames: 0 };
  const k = () => (W.FaridaMoves && W.FaridaMoves.k) || null, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), io = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, out = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const now = () => (W.performance ? W.performance.now() : Date.now());
  const her = () => { try { const c = W.Face && (W.Face.tone || W.Face.color); if (c && c.length === 3) return c.map((v) => Math.round(v)).join(","); } catch (e) {} return "60,242,230"; };
  /** the two windows: as big as the screen lets them, her eyes' places when they are closed */
  function place() {
    W0 = W.innerWidth || 1280; H0 = W.innerHeight || 800; const s = Math.floor(Math.min(W0 * .44, H0 * .7) / 2) * 2, g = Math.round((W0 - 2 * s) / 3), y = Math.round(H0 * .47);   // (whole pixels: the two pictures are the same to the last dot, and sharp)
    const e = W.Face && W.Face.eyes ? W.Face.eyes() : null, at = (i) => { const q = e && e[i]; return q ? { x: q.x, y: q.y, a: Math.max(30, q.a), b: Math.max(30, q.b) } : { x: W0 / 2 + (i ? 1 : -1) * W0 * .148, y, a: H0 * .13, b: H0 * .17 }; };
    return [0, 1].map((i) => ({ x: g + s / 2 + i * (s + g), y, s, eye: at(i) }));
  }
  function make() {
    if (cv) return; cv = D.createElement("canvas"); cv.id = "game"; cv.setAttribute("aria-hidden", "true"); D.body.appendChild(cv); x = cv.getContext("2d");
    bar = D.createElement("div"); bar.id = "gamebar"; bar.innerHTML = '<svg viewBox="0 0 256 256" aria-hidden="true"><path d="' + EAR + '"/></svg><b></b><span></span>'; D.body.appendChild(bar);
    boxes = [0, 1].map((i) => { const b = D.createElement("div"); b.className = "gamewin"; b.setAttribute("data-nodbl", "1"); b.addEventListener("pointerdown", (e) => e.stopPropagation()); b.addEventListener("click", (e) => { e.stopPropagation(); const r = b.getBoundingClientRect(); hit(i, (e.clientX - r.left) / r.width * 100 - 50, (e.clientY - r.top) / r.height * 100 - 50); }); D.body.appendChild(b); return b; });
    W.addEventListener("resize", () => { cache.clear(); size(); kick(); });
  }
  const hit = (i, px, py) => { try { W.FaridaGames && W.FaridaGames.tap(i, px, py); } catch (e) { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("games tap", e); } };
  function size() { if (!cv) return; Q = Math.min(1.5, W.devicePixelRatio || 1); W0 = W.innerWidth || 1280; H0 = W.innerHeight || 800; cv.width = Math.round(W0 * Q); cv.height = Math.round(H0 * Q); const p = place(); boxes.forEach((b, i) => { b.style.left = p[i].x - p[i].s / 2 + "px"; b.style.top = p[i].y - p[i].s / 2 + "px"; b.style.width = b.style.height = p[i].s + "px"; }); if (bar) bar.style.top = p[0].y + p[0].s / 2 + H0 * .012 + "px"; }

  /** a picture, w CSS px wide, drawn once: with the moves' own tools (their canvas is borrowed for a moment, nothing of it is seen) */
  function picture(key, w, paint) {
    const c0 = cache.get(key); if (c0) return c0; const K = k(); if (!K) return null;
    const px = Math.max(8, Math.round(w * Q)), c = K.ctx, src = c.canvas; if (src.width < px) src.width = px; if (src.height < px) src.height = px;
    c.save(); try { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.shadowBlur = 0; c.clearRect(0, 0, px, px); c.setTransform(px / 100, 0, 0, px / 100, px / 2, px / 2); paint(K); } catch (e) { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("games picture " + key, e); } c.restore();
    const o = D.createElement("canvas"); o.width = o.height = px; o.getContext("2d").drawImage(src, 0, 0, px, px, 0, 0, px, px); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, px, px); c.restore();
    if (cache.size > 24) cache.delete(cache.keys().next().value); cache.set(key, o); S.paints++; return o;
  }
  const scene = (e, w) => picture("s:" + e.scene + JSON.stringify(e.v) + "@" + Math.round(w), w, (K) => W.FaridaScenes.list.find((s) => s.id === e.scene).draw(K, e.v, 700));
  const thing = (id, w) => picture("p:" + id + "@" + Math.round(w), w, (K) => { const p = W.FaridaPics.by[id]; K.ctx.scale(.94, .94); p.draw(K, 700); });
  /** the same thing as a shadow: one dark shape with her light round it */
  function shade(id, w) { const key = "d:" + id + "@" + Math.round(w), c0 = cache.get(key); if (c0) return c0; const p = thing(id, w); if (!p) return null; const o = D.createElement("canvas"); o.width = p.width; o.height = p.height; const c = o.getContext("2d"); c.drawImage(p, 0, 0); c.globalCompositeOperation = "source-in"; c.fillStyle = "#1d2a4d"; c.fillRect(0, 0, o.width, o.height); cache.set(key, o); return o; }

  /** where n things stand in a window −50 … 50: one big, two, three in a triangle, four in a square, more in rows */
  function spots(n) {
    if (n <= 1) return [[0, 0, 84]]; if (n === 2) return [[-21, -14, 54], [21, 14, 54]]; if (n === 3) return [[0, -21, 44], [-22, 21, 44], [22, 21, 44]]; if (n === 4) return [[-21, -21, 42], [21, -21, 42], [-21, 21, 42], [21, 21, 42]];
    const l = []; for (let i = 0; i < n; i++) l.push([(i % 3 - 1) * 29, (Math.floor(i / 3) - (Math.ceil(n / 3) - 1) / 2) * 29, 28]); return l;
  }
  function cellAt(n, px, py) { let b = -1, d = 1e9; spots(n).forEach((s, i) => { const q = Math.hypot(s[0] - px, s[1] - py); if (q < s[2] * .62 && q < d) { d = q; b = i; } }); return b; }

  /** what one window holds, drawn around 0, 0 in a box s wide; t = now */
  function inside(e, i, s, t) {
    if (!e) return false; let moving = false; const u = s / 100;
    if (e.scene) {
      const p = scene(e, s); if (p) x.drawImage(p, -s / 2, -s / 2, s, s);
      (e.rings || []).forEach((r) => { const key = e.scene + r.join(), at = ringAt[key] || (ringAt[key] = t), f = out((t - at) / 520), b = f < 1 ? 1 + .35 * (1 - f) : 1; if (f < 1) moving = true; x.save(); x.translate(r[0] * u, r[1] * u); x.scale(b, b); x.lineCap = "round"; for (const [w, a] of [[u * 3.4, .28], [u * 1.7, 1]]) { x.beginPath(); x.arc(0, 0, Math.max(9, r[2] * 1.04) * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); x.strokeStyle = "rgba(" + C.ring + "," + a + ")"; x.lineWidth = w; x.stroke(); } x.restore(); });
      return moving;
    }
    const l = e.cells || [], q = spots(l.length);
    l.forEach((c, j) => {
      const [cx, cy, w] = q[j], key = i + ":" + c.p + ":" + j, m = cellAtMs[key] || (cellAtMs[key] = { on: c.off ? 0 : 1, dark: c.dark ? 1 : 0, dim: 0, hot: 0, t }), dt = Math.min(1, (t - m.t) / 260); m.t = t;
      for (const [f, v] of [["on", c.off ? 0 : 1], ["dark", c.dark ? 1 : 0], ["dim", c.dim ? 1 : 0], ["hot", c.hot ? 1 : 0]]) { if (m[f] !== v) { m[f] = Math.abs(v - m[f]) < .02 ? v : m[f] + (v - m[f]) * Math.max(.08, dt); moving = true; } }
      if (m.on < .02) { x.save(); x.translate(cx * u, cy * u); x.font = "700 " + w * .5 * u + "px Manrope, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "rgba(30,44,84,.55)"; x.fillText("؟", 0, 0); x.restore(); return; }
      if (m.hot > .02) { const g = x.createRadialGradient(cx * u, cy * u, 0, cx * u, cy * u, w * .72 * u); g.addColorStop(0, "rgba(" + C.ring + "," + .62 * m.hot + ")"); g.addColorStop(1, "rgba(" + C.ring + ",0)"); x.fillStyle = g; x.fillRect((cx - w) * u, (cy - w) * u, w * 2 * u, w * 2 * u); }
      const z = w * u * (1 + .1 * m.hot + (m.hot > 0 && m.hot < 1 ? .16 * Math.sin(m.hot * Math.PI) : 0)) * (.4 + .6 * out(m.on)), put = (p, a) => { if (!p || a <= .01) return; x.globalAlpha = a * m.on * (1 - .55 * m.dim); x.drawImage(p, cx * u - z / 2, cy * u - z / 2, z, z); x.globalAlpha = 1; };
      put(thing(c.p, w * u), 1 - m.dark); put(shade(c.p, w * u), m.dark);
      if (c.n) { x.save(); x.translate((cx + w * .34) * u, (cy - w * .34) * u); x.beginPath(); x.arc(0, 0, w * .17 * u, 0, Math.PI * 2); x.fillStyle = "rgb(" + C.ring + ")"; x.fill(); x.fillStyle = "#1b2440"; x.font = "800 " + w * .22 * u + "px Manrope, system-ui, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(String(c.n).replace(/\d/g, (n) => "٠١٢٣٤٥٦٧٨٩"[n]), 0, w * .015 * u); x.restore(); }
    });
    return moving;
  }
  function shape(cx, cy, w, h, r) { r = Math.min(r, w / 2, h / 2); x.beginPath(); x.moveTo(cx - w / 2 + r, cy - h / 2); x.arcTo(cx + w / 2, cy - h / 2, cx + w / 2, cy + h / 2, r); x.arcTo(cx + w / 2, cy + h / 2, cx - w / 2, cy + h / 2, r); x.arcTo(cx - w / 2, cy + h / 2, cx - w / 2, cy - h / 2, r); x.arcTo(cx - w / 2, cy - h / 2, cx + w / 2, cy - h / 2, r); x.closePath(); }
  function frame(t) {
    raf = 0; if (!cv) return; S.frames++; const dt = Math.min(64, t - (last || t)); last = t; let go = false;
    if (open !== want) { open = want > open ? Math.min(1, open + dt / IN) : Math.max(0, open - dt / OUT); go = true; }
    x.setTransform(Q, 0, 0, Q, 0, 0); x.clearRect(0, 0, W0, H0);
    if (!open && !want) { done(); return; }
    if (want && t > nextLid && nextLid) { lidAt = t; nextLid = t + 5200 + (S.frames % 7) * 700; }
    const lid = (t - lidAt) / BLINK, shut = lid >= 0 && lid < 1 ? Math.sin(lid * Math.PI) : 0, sh = (t - shakeAt) / 420, joy = (t - joyAt) / 620, o = want ? io(open) : Math.pow(open, 2.2), v = lid >= 0 && lid < .5 && old ? old : V, c = her(); if (lid >= 0 && lid < 1 || sh < 1 || joy < 1) go = true; else if (old) { old = null; go = true; }
    if (v && v.eyes) place().forEach((p, i) => {
      const e = p.eye, cx = e.x + (p.x - e.x) * o + (sh < 1 ? Math.sin(sh * Math.PI * 5) * (1 - sh) * p.s * .03 : 0), cy = e.y + (p.y - e.y) * o - (joy < 1 ? Math.sin(joy * Math.PI) * p.s * .045 : 0), w = e.a * 2 + (p.s - e.a * 2) * o, h0 = e.b * 2 + (p.s - e.b * 2) * o, h = Math.max(4, h0 * (1 - .97 * shut)), r = w * (.46 - .3 * o);
      x.save(); x.shadowColor = "rgba(" + c + ",.8)"; x.shadowBlur = (26 + 10 * (joy < 1 ? Math.sin(joy * Math.PI) : 0)) * Q; shape(cx, cy, w, h, r); x.fillStyle = "rgb(" + c + ")"; x.fill(); x.restore();
      if (o > .05 && h > 12) { x.save(); shape(cx, cy, w - 10, Math.max(2, h - 10), Math.max(2, r - 5)); x.clip(); x.globalAlpha = clamp((o - .05) / .5, 0, 1); if (!v.eyes[i].scene) { x.fillStyle = "rgb(" + c.split(",").map((n) => Math.round(+n + (255 - n) * .8)).join(",") + ")"; x.fillRect(cx - w, cy - h, w * 2, h * 2); } x.translate(cx, cy); const f = w / p.s; x.scale(f, f * h / h0); if (inside(v.eyes[i], i, p.s, t)) go = true; x.restore(); }
    });
    if (go || W.__gameSpin) kick(); else idle();
  }
  let idleT = 0;
  /** her eyelids move now and then while a picture is looked at: until then nothing is drawn at all */
  function idle() { clearTimeout(idleT); if (want && nextLid) idleT = setTimeout(kick, Math.max(60, nextLid - now() + 20)); }
  function kick() { if (!raf && cv) raf = W.requestAnimationFrame(frame); }
  function done() { V = old = null; cv.classList.remove("on"); D.body.classList.remove("gaming"); boxes.forEach((b) => b.classList.remove("on")); cache.clear(); ringAt = {}; cellAtMs = {}; last = 0; }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), kind = (v) => (v && v.eyes ? v.eyes.map((e) => (e.scene ? e.scene + JSON.stringify(e.v) : (e.cells || []).map((c) => c.p).join())).join("|") : "");

  function show(v) {
    if (v && !v.eyes && !cv) return void line(v); if (!v && !cv) return; make(); line(v);
    const on = !!(v && v.eyes && (W.FaridaScenes || W.FaridaPics) && k()), t = now();
    if (v && v.fx && v.fx[0] !== fxN) { fxN = v.fx[0]; if (v.fx[1] === "wrong") shakeAt = t; else joyAt = t; if (v.fx[1] === "won") setTimeout(() => { try { W.Fx && W.Fx.play("confetti", { tool: true, why: "game" }); } catch (e) {} }, 500); if (!v.eyes && W.Face) try { v.fx[1] === "wrong" ? W.Face.set("curious", 1500) : W.Face.set("joy", 2200); } catch (e) {} }
    if (!v) fxN = 0;
    if (on) {
      if (!want) { size(); if (!open) { S.shown++; ringAt = {}; cellAtMs = {}; } cv.classList.add("on"); D.body.classList.add("gaming"); boxes.forEach((b) => b.classList.add("on")); nextLid = t + 6000; }
      else if (V && kind(V) !== kind(v)) { old = V; lidAt = t; ringAt = {}; cellAtMs = {}; nextLid = t + 7000; }
      if (!same(V, v) || !want) { V = v; want = 1; last = 0; kick(); }
    } else if (want || open) { want = 0; nextLid = 0; clearTimeout(idleT); last = 0; boxes.forEach((b) => b.classList.remove("on")); kick(); setTimeout(() => { if (!want && cv.classList.contains("on") && D.hidden !== true) { open = 0; done(); } }, OUT + 900); }
  }
  /** the game's name and how many are found, under the windows (under her eyes when the game is on her own face) */
  function line(v) {
    if (!v) { if (bar) bar.classList.remove("on"); return; } make(); const f = !v.eyes; if (!cv.width || cv.width < 10) size();
    bar.querySelector("b").textContent = v.title; const d = v.dots && v.dots[1] ? v.dots : null; bar.querySelector("span").innerHTML = d ? Array.from({ length: d[1] }, (_, i) => '<i class="' + (i < d[0] ? "on" : "") + '"></i>').join("") : "";
    bar.classList.toggle("face", f); bar.classList.add("on");
  }
  /** the small ear beside the game's name: lit = she waits for a word now */
  const ear = (on) => { if (bar) bar.classList.toggle("hear", !!on); };
  W.FaridaGameView = { show, ear, cellAt, spots, S, get on() { return !!want; }, get view() { return V; }, get open() { return open; } };
})(typeof window === "undefined" ? globalThis : window);
