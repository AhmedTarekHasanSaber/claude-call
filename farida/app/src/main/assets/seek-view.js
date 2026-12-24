// Hide and seek on her face (build 97). He said (Dec 24, 10:45): «المفروض فريده تغمض عنيها عالتابلت (انيميشن)». What is seen is only what games.js says now:
//   show({st, at(), head, from, n, pts, still} | null)
//     st   shut = her two hands come up over her shut eyes and stay there, no peeping: a big number pops at the bottom with every number she says, a ring round it fills up to the last one, then «خلاويص؟»
//          open = the hands come off and she looks round through a magnifying glass; with a place said (pts[at()] = {k, side, x, y, sure}) her eyes go there and her finger shows it: the place itself
//                 in the light of a torch, somebody behind it (seek-pics.js), and a question mark when she only thinks so
//          look | found | null = her own face
//     at() = which of her kept sentences is heard now (−1 none yet); from head on they are the numbers from `from` to `n`, then the call
// One canvas (#seek) over her face, hands and places painted once with the moves' own tools; a frame is a few drawImage and a number, and nothing is drawn while nothing moves. The eyelids are
// games.js's (Face.holdShut), the voice is talk.js's: this file only draws, and what it draws goes by itself with show(null)
(function (W) {
  "use strict";
  const D = W.document; if (!D || !D.createElement) return;
  const IN = 420, OUT = 320, POP = 420, TURN = 420, GOLD = "255,214,92", AR = (n) => String(n).replace(/\d/g, (c) => "٠١٢٣٤٥٦٧٨٩"[+c]);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), io = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, out = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3), back = (t) => { t = clamp(t, 0, 1) - 1; return 1 + 2.2 * t * t * t + 1.2 * t * t; };
  const now = () => (W.performance ? W.performance.now() : Date.now()), K = () => (W.FaridaMoves && W.FaridaMoves.k) || null;
  let cv = null, x = null, W0 = 0, H0 = 0, Q = 1, raf = 0, timer = 0, V = null, pics = new Map(), S = { shown: 0, frames: 0, paints: 0, num: 0, at: "" };
  const A = { shut: 0, glass: 0, point: 0, num: 0 };   // 0 … 1: how far each is on the screen
  let last = 0, val = 0, valAt = 0, call = false, spot = null, seen = null, spotAt = 0, ang = 0, bx = 0, by = 0, scanAt = 0, scanN = 0, drawn = "";

  function make() {
    if (cv) return true; if (!D.body) return false; cv = D.createElement("canvas"); cv.id = "seek"; cv.setAttribute("aria-hidden", "true"); D.body.appendChild(cv); x = cv.getContext("2d");
    W.addEventListener("resize", () => { size(); drawn = ""; kick(); }); size(); return true;
  }
  function size() { Q = Math.min(1.5, W.devicePixelRatio || 1); W0 = W.innerWidth || 1280; H0 = W.innerHeight || 800; cv.width = Math.round(W0 * Q); cv.height = Math.round(H0 * Q); pics.clear(); }
  /** a picture, w CSS px wide, painted once into a canvas of its own (the moves' canvas is borrowed for a moment, as in game-view.js); paint() draws round 0, 0 in units of a hundredth of w */
  function picture(key, w, paint) {
    const p0 = pics.get(key), k = K(); if (p0) return p0; if (!k) return null; const px = Math.max(8, Math.round(w * Q)), c = k.ctx, src = c.canvas; if (src.width < px) src.width = px; if (src.height < px) src.height = px;
    c.save(); try { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.shadowBlur = 0; c.clearRect(0, 0, px, px); c.setTransform(px / 100, 0, 0, px / 100, px / 2, px / 2); paint(k); } catch (e) { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("hide and seek's picture " + key, e); } c.restore();
    const o = D.createElement("canvas"); o.width = o.height = px; o.getContext("2d").drawImage(src, 0, 0, px, px, 0, 0, px, px); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, px, px); c.restore();
    if (pics.size > 14) pics.delete(pics.keys().next().value); pics.set(key, o); S.paints++; return o;
  }
  const tone = (k) => k.mix(k.her(), k.C.white, .2);
  /** one of her hands, s px long: the wrist at (cx, cy), the fingers up, turned by rot */
  function hand(pose, side, s, cx, cy, rot, a) {
    const k = K(); if (!k || !k.hand || a <= .01) return; const w = s * 1.3, c = tone(k), p = picture([pose, side, Math.round(s), c.split(",").map((v) => v >> 4).join()].join(), w, () => (pose === "cover" ? cover(k, side, c) : k.hand(0, 38, 100 / 1.3, 0, pose, { side, color: c })));
    if (p) { x.save(); x.globalAlpha = a; x.translate(cx, cy); x.rotate(rot); x.drawImage(p, -w / 2, -w * .88, w, w); x.restore(); }
  }
  /** the back of her hand, its fingers close together, the thumb outside: nothing is seen through it */
  function cover(k, side, c) {
    const c0 = k.ctx, g = c0.createRadialGradient(-12, -58, 4, 0, -40, 90), edge = k.rgb(k.shade(c, .5)); g.addColorStop(0, k.rgb(k.light(c, .5))); g.addColorStop(.6, k.rgb(c)); g.addColorStop(1, k.rgb(k.shade(c, .3)));
    k.at(0, 38, 0, [side / 1.3, 1 / 1.3], () => { const F = (a, b, w, h, r) => k.at(a, b, r, 1, () => { k.box(-w / 2, -h, w, h + w * .8, w / 2); k.line(edge, 4); k.fill(g); }); F(35, -14, 18, 25, .5); F(-26, -46, 18, 32, -.07); F(26, -46, 18, 31, .07); F(-9, -48, 18, 42, -.02); F(9, -48, 18, 41, .02); k.box(-36, -56, 72, 58, 27); k.fill(g); [-25, -8.5, 8.5, 25].forEach((q, i) => { const y = -47 - (i % 3 ? 3 : 0); k.curve(q - 4.5, y, q, y + 3.4, q + 4.5, y); k.line(k.rgb(k.shade(c, .32), .55), 1.8); }); });
  }
  /** her arm, from outside the screen to that wrist */
  function arm(x0, y0, x1, y1, w, a) { const k = K(); if (!k || a <= .01) return; const c = tone(k); x.save(); x.globalAlpha = a; x.lineCap = "round"; for (const [q, r] of [[k.rgb(k.shade(c, .5)), w + 3], [k.rgb(k.shade(c, .06)), w]]) { x.strokeStyle = q; x.lineWidth = r; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke(); } x.restore(); }
  /** where on her screen a place is shown: on its own side of the room, beside her eyes and a little under them */
  const lamp = (p) => { const s = p.side === "l" ? -1 : p.side === "r" ? 1 : p.x < 0 ? -1 : 1, f = p.side ? 1 : Math.min(1, Math.abs(p.x) * 1.15); return { s, x: W0 / 2 + s * W0 * (.27 + .07 * f), y: H0 * (.68 + .04 * clamp(p.y || 0, -1, 1)) }; };

  /** which number, which place is on: from the sentence that is heard now */
  function read(t) {
    const v = V, i = v && v.at ? v.at() : -1; if (!v) return;
    if (v.st === "shut") {
      const k = i - v.head, c = i >= v.head && k > v.n - v.from, n = i < v.head ? 0 : Math.min(v.n, v.from + Math.max(0, k)); if (n && (n !== val || c !== call)) { val = n; valAt = t; S.num = n; } call = c; spot = null;
    } else if (v.st === "open") {
      const p = v.still ? (v.pts && v.pts[0]) || spot : i >= 0 && v.pts ? v.pts.slice(0, i + 1).filter(Boolean).pop() || null : null;
      if (p !== spot) { if (p) { spotAt = t; seen = p; if (!A.point) { ang = 0; const q = lamp(p); bx = q.x; by = q.y; } if (W.Face && W.Face.look) try { W.Face.look(clamp(lamp(p).s * .8 + p.x * .2, -1, 1), clamp((p.y || 0) + .3, -.8, .8), 6000); } catch (e) {} } slide(p ? lamp(p).s : 0); spot = p; S.at = p ? p.k || "?" : ""; }
      if (!p && t > scanAt && W.Face && W.Face.look) { scanAt = t + 820; try { if (W.Face.pose) W.Face.pose({ L: { lid: .3, h: .86 }, R: { w: 1.2, h: 1.14 } }, 1100); W.Face.look([-.85, .85, -.4, .9][scanN++ % 4], [0, -.05, .35, .1][scanN % 4], 1000); } catch (e) {} }   // where can they be? One eye big behind the glass
    }
  }

  /** her face makes room for what she shows: a little to the other side */
  let slid = 0; const slide = (s) => { if (s === slid || !W.Face || !W.Face.shift) return; slid = s; try { W.Face.shift(-s * .16, s ? -.1 : 0); } catch (e) {} };
  function frame() {
    raf = 0; if (!cv) return; const t = now(), dt = Math.min(64, last ? t - last : 16); last = t; read(t); const v = V, st = v ? v.st : "", want = { shut: st === "shut" ? 1 : 0, glass: st === "open" && !spot ? 1 : 0, point: st === "open" && spot ? 1 : 0, num: st === "shut" && val ? 1 : 0 }; let go = false;
    for (const q in A) if (A[q] !== want[q]) { A[q] = want[q] > A[q] ? Math.min(1, A[q] + dt / IN) : Math.max(0, A[q] - dt / OUT); go = true; }
    const E = W.Face && W.Face.eyes ? W.Face.eyes() : null, u = H0 / 100, e = [0, 1].map((i) => { const q = E && E[i]; return q && isFinite(q.x) ? q : { x: W0 / 2 + (i ? 1 : -1) * W0 * .148, y: H0 * .47, a: H0 * .13, b: H0 * .17 }; });
    const pop = clamp((t - valAt) / POP, 0, 1), beat = st === "shut" && val ? Math.sin(Math.min(1, (t - valAt) / 340) * Math.PI) : 0; if (pop < 1) go = true;
    const hx = W0 / 2 + (bx - W0 / 2) * .2, hy = H0 * .965; if (spot) { const q = lamp(spot), f = 1 - Math.pow(.001, dt / TURN), ta = Math.atan2(q.x - hx, hy - q.y); if (Math.abs(q.x - bx) + Math.abs(q.y - by) > .6 || Math.abs(ta - ang) > .004) { bx += (q.x - bx) * f; by += (q.y - by) * f; ang += (ta - ang) * f; go = true; } }
    const sway = Math.sin(t / 620), poke = spot && t - spotAt < 1500 ? Math.sin((t - spotAt) / 1500 * Math.PI * 4) * (1 - (t - spotAt) / 1500) : 0; if (poke) go = true;
    const any = A.shut + A.glass + A.point + A.num > 0, pose = Math.floor(t / 430) % 2, key = go || !any ? "" : [Math.round(sway * 3), val, call, st, A.point ? pose : 0, A.glass ? Math.round(e[1].x) + "." + Math.round(e[1].y) : 0].join(); S.frames++;
    if (key && key === drawn) return next(any, go); drawn = key; x.setTransform(Q, 0, 0, Q, 0, 0); x.clearRect(0, 0, W0, H0); if (!any && !v) return stop();
    // her two hands over her eyes, up from below; with every number she says they press on a little, and her small mouth says it
    if (A.shut > 0) {
      const s = u * 50, up = st === "shut" ? out(A.shut) : io(A.shut), my = H0 * .7; x.globalAlpha = io(A.shut * 2 - 1); x.strokeStyle = "rgb(" + (K() ? tone(K()) : "120,240,230") + ")"; x.lineWidth = u * 1.1; x.lineCap = "round"; x.beginPath();
      if (beat > .12) x.ellipse(W0 / 2, my + u * 1.2, u * 2.6, u * 2.8 * beat, 0, 0, Math.PI * 2); else { x.moveTo(W0 / 2 - u * 5, my); x.quadraticCurveTo(W0 / 2, my + u * 4.4, W0 / 2 + u * 5, my); } x.stroke(); x.globalAlpha = 1;
      [0, 1].forEach((i) => { const d = i ? 1 : -1, q = e[i], r = -d * (.3 + .04 * beat); hand("cover", d, s, q.x + d * (s * .15 - u * 1.4), q.y + s * .43 + (1 - up) * u * 80 + (i ? -1 : 1) * sway * u * .35 + beat * u * .8, r, Math.min(1, up * 3)); });
    }
    // a magnifying glass before one eye: she looks for them
    if (A.glass > 0) {
      const a = out(A.glass), q = e[1], r = Math.max(q.a, q.b) * 1.16 + u * 2, cx = q.x + (1 - a) * u * 50, cy = q.y + (1 - a) * u * 60 + sway * u * .5, c = Math.SQRT1_2; x.save(); x.globalAlpha = Math.min(1, a * 2); x.lineCap = "round";
      const g = x.createRadialGradient(cx - r * .3, cy - r * .4, r * .1, cx, cy, r); g.addColorStop(0, "rgba(255,255,255,.2)"); g.addColorStop(.7, "rgba(190,230,255,.07)"); g.addColorStop(1, "rgba(190,230,255,.2)"); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill();
      for (const [q1, w1] of [["rgb(84,48,36)", u * 5.4], ["rgb(188,124,78)", u * 3.8]]) { x.strokeStyle = q1; x.lineWidth = w1; x.beginPath(); x.moveTo(cx + (r + u * 1.6) * c, cy + (r + u * 1.6) * c); x.lineTo(cx + (r + u * 15) * c, cy + (r + u * 15) * c); x.stroke(); }
      for (const [q1, w1] of [["rgb(120,78,30)", u * 3.4], ["rgb(" + GOLD + ")", u * 2.2]]) { x.strokeStyle = q1; x.lineWidth = w1; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.stroke(); }
      x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = u * 1.1; x.beginPath(); x.arc(cx, cy, r * .8, Math.PI * 1.08, Math.PI * 1.36); x.stroke(); x.restore(); const wx = cx + (r + u * 21) * c, wy = cy + (r + u * 21) * c; arm(W0 * 1.02, H0 * 1.06, wx, wy, u * 7, Math.min(1, a * 2)); hand("fist", 1, u * 25, wx, wy, -.72, Math.min(1, a * 2));
    }
    // her finger, and what it shows: the place in the light of a torch
    if (A.point > 0 && seen) {
      const a = back(A.point), f = clamp(A.point * 1.6 - .5, 0, 1), r = u * 25, q = lamp(seen), p = picture("place:" + (seen.k === "side" ? "steps" : seen.k) + pose, r * 1.72, () => { const F = W.FaridaSeekPics, k = K(); if (F) k.at(0, 0, 0, .93, () => F.draw(seen.k === "side" ? "steps" : seen.k, pose)); });
      const g = x.createRadialGradient(bx, by, 0, bx, by, r); g.addColorStop(0, "rgba(255,240,200,.5)"); g.addColorStop(.78, "rgba(255,236,190,.3)"); g.addColorStop(1, "rgba(255,236,190,0)"); x.globalAlpha = f; x.fillStyle = g; x.fillRect(bx - r, by - r, r * 2, r * 2);
      if (p) { const z = r * 1.72 * (.7 + .3 * back(f)); x.save(); x.translate(bx, by); if (seen.k === "side" && q.s < 0) x.scale(-1, 1); x.drawImage(p, -z / 2, -z / 2, z, z); x.restore(); } x.globalAlpha = 1; if (!(seen.sure >= .6)) word("؟", bx - q.s * r * .2, by - r * .98, u * 14, f);
      const s = u * 32, y = hy + (1 - a) * u * 45, dx = Math.sin(ang) * poke * u * 2.4, dy = -Math.cos(ang) * poke * u * 2.4; arm(hx - Math.sin(ang) * u * 14 + dx, H0 * 1.08 + (1 - a) * u * 45, hx + dx, y + dy, u * 11, Math.min(1, a * 2)); hand("point", ang > 0 ? -1 : 1, s, hx + dx, y + dy, ang, Math.min(1, a * 2));
    }
    // how far she has counted
    if (A.num > 0 && val) { const cy = H0 * .875, r = u * 10, a = A.num, f = clamp((val - (call ? 0 : 1) + io(pop) * (call ? 0 : 1)) / Math.max(1, v && v.n ? v.n : val), 0, 1);
      if (call) word("خلاويص؟", W0 / 2, cy, u * 14 * (.7 + .3 * back(pop)) * (1 + .025 * sway), a);
      else { x.globalAlpha = a; x.lineCap = "round"; x.lineWidth = u * 1.3; x.strokeStyle = "rgba(" + GOLD + ",.18)"; x.beginPath(); x.arc(W0 / 2, cy, r, 0, Math.PI * 2); x.stroke(); x.strokeStyle = "rgb(" + GOLD + ")"; x.beginPath(); x.arc(W0 / 2, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f); x.stroke(); x.globalAlpha = 1; word(AR(val), W0 / 2, cy + u * .6, u * 13.5 * (1 + .55 * (1 - out(pop))), a); } }
    next(any, go);
  }
  function word(s, cx, cy, h, a) { if (a <= .01) return; x.save(); x.globalAlpha = a; x.font = "800 " + Math.round(h) + "px Manrope, 'Noto Sans Arabic', sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = "rgba(0,0,0,.45)"; x.shadowBlur = h * .12 * Q; x.fillStyle = "#fff6dc"; x.fillText(s, cx, cy); x.restore(); }
  /** the next frame: at once while something moves, twelve times a second while it only sways (and asks which sentence is heard) */
  function next(any, go) { if (!V && !any) return stop(); if (go) kick(); else { clearTimeout(timer); timer = setTimeout(kick, 80); } }
  const kick = () => { clearTimeout(timer); timer = 0; if (!raf && cv) raf = W.requestAnimationFrame(frame); };
  function stop() { slide(0); clearTimeout(timer); if (raf) W.cancelAnimationFrame(raf); raf = timer = 0; last = 0; drawn = ""; val = 0; call = false; spot = seen = null; for (const q in A) A[q] = 0; if (cv) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); cv.classList.remove("on"); } pics.clear(); }

  function show(v) {
    if (v && !/^(?:shut|open)$/.test(v.st)) v = null; if (!v && !(cv && (V || raf || timer))) return; if (v && !make()) return; const was = V; V = v;
    if (v) { if (!was) { S.shown++; if (cv.width !== Math.round((W.innerWidth || 1280) * Q)) size(); val = 0; } if (v.st === "shut") slide(0); if (was && was.st === "shut" && v.st === "open") { spot = null; scanAt = scanN = 0; if (W.Face && W.Face.holdShut) W.Face.holdShut(0); } if (v.st === "shut" && (!was || was.st !== "shut")) { val = 0; call = false; } cv.classList.add("on"); }
    else slide(0), setTimeout(() => { if (!V && cv.classList.contains("on") && now() - last > 500) stop(); }, OUT + 900);   // (a page that isn't seen draws no frames)
    kick();
  }
  W.FaridaSeekView = { show, S, get on() { return !!V; }, get view() { return V; }, get shown() { return { val, call, spot: spot && (spot.k || "?"), shut: A.shut, glass: A.glass, point: A.point, ang, x: bx, y: by }; } };
})(typeof window === "undefined" ? globalThis : window);
