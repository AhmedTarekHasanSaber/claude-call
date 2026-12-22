// Farida 24.31 (he said Dec 22: «عايز لما المس الشاشه صباعي يبقي زي القلم اقدر ارسم بيه عالشاشه حجات فريده تفهمها و
// تتفاعل معاها و طبعا بعد ماشيل ايدي ب ٤ ثواني مثلا تاخد الرسمه تتفاعل معاها و بعد ماتخلص الرسمه تعمل دخان و تختفي / بس
// طبعا فريده تفضل فاكره الحوار / و خليها هيا كمان تعرف ترسم عالشاشه»):
//   · one finger on her face leaves a glowing line in her eye colour (#ink, over her face, under everything else); her
//     touch games (a pat, tickles, a spin, two fingers, a palm) still answer as before; a tap leaves nothing;
//   · 4 s after his finger leaves the screen the drawing is done: in a talk it goes to her as a picture (sendImage, the
//     strokes only, a small JPEG) with a note to guess it and answer it, and to draw back with her own draw tool if she
//     likes; with no talk, it opens one like a tap does (not silent / asleep / out of minutes: then a curious look only);
//   · when she has answered (her voice quiet again, or 15 s at most) the drawing goes up in smoke and is gone; her own
//     drawing (draw.js) goes in smoke too when it is cleared;
//   · her memory: «he drew on her screen» joins the talk's lines (MindCore), and her answer is in the talk as always, so
//     the next talks know what he drew; the picture itself never leaves the tablet except to her live talk (as the pad).
// 24.32 (he said Dec 22: «لو القلم عايزه rainbow gollow with flying glator with a magical touch / كمان فريده لازم تتفاعل مع
// الرسمه يعني يا اما تعلق عليها بالكلام و تتعرف ايه الرسمه دي يا اما ترسملي حاجه ردا علي رسمتي يا اما تكمل علي رسمتي و
// تطورها وبعد مانخلص تختفي»): the pen is a rainbow (its colour runs along the line) with a soft glow and a white core,
// glitter flies off the fingertip and twinkles on the lines while they stay (#inkfx); she answers in one of three ways:
// words (she says what it is), a drawing of her own beside his (ink_answer reply), or more lines ON his drawing that take
// it further (ink_answer extend: her SVG in the same coordinates as the picture she got); then all of it goes in smoke.
// Heartbeat `ink` = strokes.drawings.sent.talks-opened.smokes.extended.replied.
(function () {
  "use strict";
  const NAT = window.FaridaNative || null;
  const I = window.Ink = { strokes: 0, drawings: 0, sent: 0, opened: 0, smokes: 0, extended: 0, replied: 0, last: null, frame: null, herUntil: 0, DONE_MS: 4000, log: [] };
  const note = (line) => { const s = new Date().toISOString().slice(11, 19) + " " + line; I.log.push(s); if (I.log.length > 40) I.log.shift(); try { NAT && NAT.log && NAT.log("ink: " + line); } catch (e) {} };
  const liveNow = () => (window.Talk && Talk.S && Talk.S.live && !Talk.S.live.closed ? Talk.S.live : null);
  let cv = null, g = null, W = 0, H = 0, dpr = 1, fx = null, fg = null, parts = [], loopOn = false, her = null, hue = Math.random() * 360;
  let strokes = [], cur = null, fingers = new Map(), doneT = 0, sm = null, waitT = 0;

  function el() {
    if (cv) return cv;
    cv = document.createElement("canvas"); cv.id = "ink";
    document.body.appendChild(cv);
    fx = document.createElement("canvas"); fx.id = "inkfx";   // the glitter, over the lines
    document.body.appendChild(fx);
    fit(); addEventListener("resize", fit);
    return cv;
  }
  function fit() {
    if (!cv) return;
    dpr = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (fx) { fx.width = cv.width; fx.height = cv.height; fg = fx.getContext("2d"); fg.setTransform(dpr, 0, 0, dpr, 0, 0); }
    redraw();
  }
  const colour = () => { try { const c = window.Face && Face.color; if (c && c.length === 3) return "rgb(" + c.map((v) => Math.round(v)).join(",") + ")"; } catch (e) {} return "#3cf2e6"; };
  const width = () => Math.max(4, Math.min(W, H) / 110);
  // 24.32: the rainbow: each piece of line gets the hue of how far along the line it is; three passes: a wide soft glow,
  // the colour, a thin white core (no canvas shadow: it is slow on her tablet)
  const hueAt = (s, i) => (s.h0 + s.d[i] * .55) % 360;
  function seg(a, b, h, w) {
    g.lineCap = "butt";   // the see-through glow with no round ends: no beads where the pieces meet
    g.strokeStyle = "hsla(" + h.toFixed(0) + ",100%,62%,.16)"; g.lineWidth = w * 3.4; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    g.lineCap = "round";
    g.strokeStyle = "hsl(" + h.toFixed(0) + ",100%,64%)"; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = Math.max(1.2, w * .3); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  }
  function line(s, from) {
    const p = s.pts; if (!p.length) return;
    if (p.length === 1) { seg(p[0], [p[0][0] + .1, p[0][1] + .1], hueAt(s, 0), s.w); return; }
    for (let i = Math.max(1, from || 0); i < p.length; i++) seg(p[i - 1], p[i], hueAt(s, i), s.w);
  }
  function redraw() { if (!g) return; g.clearRect(0, 0, W, H); for (const s of strokes) line(s); if (cur && cur.shown) line(cur); }
  const len = (s) => { let d = 0; for (let i = 1; i < s.pts.length; i++) d += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]); return d; };

  /** may his finger draw now: her full face, nothing of draw.js / a photo / the sky on top, not mid-smoke */
  function canInk() {
    if (!window.Face || !Face.full || sm) return false;
    if (window.Draw && Draw.busy) return false;
    if (window.Photo && Photo.busy) return false;
    if (window.FaridaAsleep) return false;
    return true;
  }
  function down(e) {
    fingers.set(e.pointerId, 1);
    if (fingers.size > 1) { if (cur) { cur = null; redraw(); } return; }   // two fingers / a palm: her games, no ink
    if (!canInk()) { cur = null; return; }
    clearTimeout(doneT); clearTimeout(waitT);
    el();
    cur = { pts: [[e.clientX, e.clientY]], d: [0], h0: hue, c: colour(), w: width(), t: Date.now(), shown: false };
  }
  function move(e) {
    if (!cur || fingers.size > 1) return;
    const p = cur.pts, a = p[p.length - 1];
    if (Math.hypot(e.clientX - a[0], e.clientY - a[1]) < 1.5) return;
    if (p.length < 2000) { cur.d.push(cur.d[cur.d.length - 1] + Math.hypot(e.clientX - a[0], e.clientY - a[1])); p.push([e.clientX, e.clientY]); }
    if (!cur.shown) { if (len(cur) < 18) return; cur.shown = true; line(cur); burst(p[0][0], p[0][1], hueAt(cur, 0), 10); return; }   // a tap's wobble leaves nothing
    line(cur, p.length - 1);
    const h = hueAt(cur, p.length - 1);
    for (let k = 0; k < 2; k++) spark(e.clientX, e.clientY, h, 1);   // glitter flies off the fingertip
  }
  function up(e) {
    fingers.delete(e.pointerId);
    const s = cur; cur = null;
    if (!s) { if (!fingers.size && strokes.length) later(); return; }
    // a stroke only when it moved: a tap stays her tap; a palm / two fingers were dropped above
    if (!s.shown || len(s) < 30 || (window.Face && Face.touches && Face.touches().peek)) { redraw(); if (strokes.length) later(); return; }
    s.game = (window.Face && Face.gestureAt || 0) >= s.t;   // a spin / a heart she already answered: her game, not a drawing
    strokes.push(s); I.strokes++; hue = hueAt(s, s.pts.length - 1);   // the next line goes on with the rainbow
    if (strokes.length > 200) strokes.shift();
    later();
  }
  function later() { clearTimeout(doneT); doneT = setTimeout(done, I.DONE_MS); }

  // ================= glitter: little four-point stars that fly, fall a bit, twinkle and fade (added light, no sound)
  function spark(x, y, h, speed) {
    if (parts.length > 260) parts.shift();
    const a = Math.random() * Math.PI * 2, v = (30 + Math.random() * 110) * (speed || 1);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, h: (h + (Math.random() - .5) * 60 + 360) % 360, r: 1.6 + Math.random() * 3.2,
      life: 0, max: .55 + Math.random() * .8, tw: Math.random() * 6 });
    loop();
  }
  function burst(x, y, h, n) { for (let i = 0; i < n; i++) spark(x, y, h + i * 25, 1.4); }
  function star(x, y, r, h, al) {
    fg.globalAlpha = al;
    fg.fillStyle = "hsl(" + h.toFixed(0) + ",100%,75%)";
    fg.beginPath(); fg.arc(x, y, r * .45, 0, Math.PI * 2); fg.fill();
    fg.strokeStyle = "rgba(255,255,255," + (al * .9).toFixed(2) + ")"; fg.lineWidth = Math.max(.8, r * .28); fg.lineCap = "round";
    fg.beginPath(); fg.moveTo(x - r * 1.6, y); fg.lineTo(x + r * 1.6, y); fg.moveTo(x, y - r * 1.6); fg.lineTo(x, y + r * 1.6); fg.stroke();
  }
  let lastT = 0;
  function loop() {
    if (loopOn || !fg) return; loopOn = true; lastT = performance.now();
    const frame = (now) => {
      const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
      fg.clearRect(0, 0, W, H); fg.globalCompositeOperation = "lighter";
      // while a drawing stays (his or hers) a few stars twinkle on it: the magic
      if (!sm && Math.random() < .3) {
        const all = strokes.filter((s) => s.pts.length > 1);
        if (all.length) { const s = all[Math.floor(Math.random() * all.length)], i = Math.floor(Math.random() * s.pts.length); parts.push({ x: s.pts[i][0], y: s.pts[i][1], vx: 0, vy: -8, h: hueAt(s, i), r: 1.4 + Math.random() * 2.2, life: 0, max: .7 + Math.random() * .6, tw: Math.random() * 6 }); }
        else if (her && her.rect) { const r = her.rect; parts.push({ x: r.left + Math.random() * r.width, y: r.top + Math.random() * r.height, vx: 0, vy: -8, h: Math.random() * 360, r: 1.2 + Math.random() * 2, life: 0, max: .7, tw: 0 }); }
      }
      for (const p of parts) {
        p.life += dt; p.vy += 60 * dt; p.vx *= .985; p.x += p.vx * dt; p.y += p.vy * dt;
        const u = p.life / p.max; if (u >= 1) continue;
        star(p.x, p.y, p.r * (1 - u * .5), p.h, (1 - u) * (.6 + .4 * Math.sin(p.tw + p.life * 18)));
      }
      parts = parts.filter((p) => p.life < p.max);
      fg.globalAlpha = 1; fg.globalCompositeOperation = "source-over";
      if (parts.length || strokes.length || cur || her) requestAnimationFrame(frame);
      else { loopOn = false; fg.clearRect(0, 0, W, H); }
    };
    requestAnimationFrame(frame);
  }

  /** the strokes as a small JPEG on her dark (what she sees); I.frame = where that picture is on the screen */
  function picture() {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const s of strokes) for (const p of s.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    const m = 30; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W, x1 + m); y1 = Math.min(H, y1 + m);
    const bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0), k = 512 / Math.max(bw, bh);
    const c = document.createElement("canvas"); c.width = Math.max(64, Math.round(bw * k)); c.height = Math.max(64, Math.round(bh * k));
    const q = c.getContext("2d"); q.fillStyle = "#101418"; q.fillRect(0, 0, c.width, c.height);
    q.lineCap = "round"; q.lineJoin = "round";
    for (const s of strokes) {
      q.strokeStyle = "#fff"; q.lineWidth = Math.max(3, s.w * k * .9); q.beginPath();
      s.pts.forEach((p, i) => { const X = (p[0] - x0) * k, Y = (p[1] - y0) * k; if (i) q.lineTo(X, Y); else q.moveTo(X, Y); });
      if (s.pts.length === 1) q.lineTo((s.pts[0][0] - x0) * k + .1, (s.pts[0][1] - y0) * k);
      q.stroke();
    }
    I.frame = { x0, y0, k, cw: c.width, ch: c.height, bw, bh };
    const u = c.toDataURL("image/jpeg", .7);
    return u.slice(u.indexOf(",") + 1);
  }
  // 24.32: she answers in ONE of three ways (she changes between them from one drawing to the next)
  const ask = () => "(ده اللي رسمه بصباعه على شاشتك دلوقتي، الرسمة خلصت. اتفاعلي معاها بطريقة واحدة من التلاتة دول، ونوّعي من رسمة للتانية: " +
    "١) قوليله هي إيه وعلّقي عليها بكلمتين حلوين بالمصري وبوشك. " +
    "٢) ارسميله رسمة صغيرة ترد على رسمته: نادي ink_answer بـ mode reply وsvg (viewBox 0 0 100 100). " +
    "٣) كمّلي على رسمته نفسها وطوّريها (زوّدي حاجات عليها): نادي ink_answer بـ mode extend وsvg بالـ viewBox ده بالظبط: 0 0 " +
    (I.frame ? I.frame.cw + " " + I.frame.ch : "512 512") + " (نفس إحداثيات الصورة اللي وصلتك، فخطوطك تقع على رسمته). " +
    "خطوط ملوّنة بس، من غير خلفية. وبعدها قوليله كلمة صغيرة. افتكري إنه رسم ده.)";
  function remember() {
    try { if (window.MindCore && Talk.S && Talk.S.tr) MindCore.addLine(Talk.S.tr, "he", "(رسم بصباعه على شاشتها رسمة، الصورة وصلتها)", Date.now()); } catch (e) {}
  }
  function sendTo(live, b64) {
    if (!live || !live.sendImage || !live.sendImage(b64, "image/jpeg")) return false;
    try { live.sayWhenFree(ask(), "ink"); } catch (e) {}
    try { Talk.S.lastAct = Date.now(); } catch (e) {}
    I.sent++; remember(); note("drawing → her (" + Math.round(b64.length / 1024) + " KB, " + strokes.length + " strokes)");
    return true;
  }
  /** a drawing, not her touch games: strokes she didn't already answer, ≥ 250 px of line, and two strokes or one with
   *  some height AND width (a pat back and forth is a flat line) */
  function real() {
    const r = strokes.filter((s) => !s.game);
    if (!r.length) return false;
    let L = 0; for (const s of r) L += len(s);
    if (L < 250) return false;
    if (r.length >= 2) return true;
    const p = r[0].pts, xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    return Math.max(...xs) - Math.min(...xs) >= 60 && Math.max(...ys) - Math.min(...ys) >= 60;
  }
  I.real = real;
  function done() {
    if (!strokes.length || cur || fingers.size) return;
    // her games (a pat, a spin, a heart she answered at once) leave their line a moment, then it goes; no talk about it
    if (!real()) { I.last = { at: Date.now(), strokes: strokes.length, how: "game" }; smokeSoon(200); return; }
    I.drawings++;
    const n = strokes.length, b64 = picture();
    I.last = { at: Date.now(), strokes: n, kb: Math.round(b64.length / 1024) };
    try { window.Face && Face.set("curious", 1400); } catch (e) {}
    const live = liveNow();
    if (live && live.ready) { I.last.how = "talk"; if (sendTo(live, b64)) { waitAnswer(); return; } }
    // no talk: open one, like a tap (not when silent / asleep / out of minutes: open() says no)
    let asked = false;
    try { if (window.Talk && Talk.S && Talk.S.state === "idle" && Talk.open) { Talk.open(null, "(رسملك حاجة بصباعه على شاشتك وهتوصلك صورتها حالاً. استني الصورة وبعدين علّقي)", "ink"); asked = true; } } catch (e) {}
    if (!asked) { I.last.how = "look"; smokeSoon(2000); return; }
    const t0 = Date.now();
    const tryIt = () => {
      const l = liveNow(), st = window.Talk && Talk.S ? Talk.S.state : "idle";
      if (l && l.ready) { I.opened++; I.last.how = "open"; if (sendTo(l, b64)) { waitAnswer(); return; } }
      if (Date.now() - t0 < 12000 && st !== "idle") { waitT = setTimeout(tryIt, 300); return; }
      I.last.how = st === "idle" && Date.now() - t0 < 1000 ? "look" : "no talk"; smokeSoon(st === "idle" ? 1500 : 800);   // open() said no (silent / asleep / no minutes): her look only
    };
    waitT = setTimeout(tryIt, 400);
  }
  /** smoke once she has answered: her voice came and went quiet for 1.2 s; at least 2.5 s, at most 15 s */
  let waiting = false;
  function waitAnswer() {
    waiting = true;
    const t0 = Date.now(), ai0 = (Talk.S && Talk.S.aiAt) || 0;
    const chk = () => {
      if (cur || fingers.size) return;   // he draws more: the next «done» takes it all
      const ai = (Talk.S && Talk.S.aiAt) || 0, el2 = Date.now() - t0;
      const drawing = Date.now() < I.herUntil;   // her lines are still being drawn / looked at
      if ((!drawing && ai > ai0 && Date.now() - ai > 1200 && el2 > 2500) || el2 > (drawing ? 26000 : 15000) || !liveNow()) { smoke(); return; }
      waitT = setTimeout(chk, 300);
    };
    waitT = setTimeout(chk, 600);
  }
  function smokeSoon(ms) { clearTimeout(waitT); waitT = setTimeout(() => { if (!cur && !fingers.size) smoke(); }, ms); }

  // ================= smoke: grey puffs rise and spread from the lines while the lines fade (no sound)
  function puffsAlong(pts, n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const p = pts[Math.floor(Math.random() * pts.length)];
      out.push({ x: p[0] + (Math.random() - .5) * 10, y: p[1] + (Math.random() - .5) * 10, r: 4 + Math.random() * 8, vx: (Math.random() - .5) * 30,
        vy: -20 - Math.random() * 50, gr: 28 + Math.random() * 40, a: .35 + Math.random() * .3, d: Math.random() * 250 });
    }
    return out;
  }
  function smoke(rects) {
    clearTimeout(doneT); clearTimeout(waitT); waiting = false;
    if (her) { rects = (rects || []).concat(her.rect ? [her.rect] : []); const h = her; her = null; I.herUntil = 0; h.box.style.transition = "opacity .7s"; h.box.style.opacity = "0"; setTimeout(() => h.box.remove(), 800); }
    const pts = [];
    for (const s of strokes) for (let i = 0; i < s.pts.length; i += 3) pts.push(s.pts[i]);
    for (const r of rects || []) for (let i = 0; i < 80; i++) pts.push([r.left + Math.random() * r.width, r.top + Math.random() * r.height]);
    if (!pts.length) { strokes = []; redraw(); return false; }
    el();
    const ink = strokes; strokes = [];
    const snap = document.createElement("canvas"); snap.width = cv.width; snap.height = cv.height; snap.getContext("2d").drawImage(cv, 0, 0);
    const puffs = puffsAlong(pts, Math.min(240, 60 + pts.length / 2)), t0 = performance.now(), DUR = 1600;
    I.smokes++; note("smoke (" + ink.length + " strokes)");
    sm = { t0 };
    for (let i = 0; i < 40; i++) { const p = pts[Math.floor(Math.random() * pts.length)]; spark(p[0], p[1], Math.random() * 360, .8); }   // a last sparkle as it goes
    const frame = (now) => {
      const t = now - t0; g.clearRect(0, 0, W, H);
      const fade = Math.max(0, 1 - t / 700);
      if (fade > 0) { g.globalAlpha = fade; g.drawImage(snap, 0, 0, W, H); g.globalAlpha = 1; }
      for (const p of puffs) {
        const u = Math.max(0, t - p.d) / 1000; if (u <= 0) continue;
        const life = Math.max(0, 1 - (t - p.d) / (DUR - 250)); if (life <= 0) continue;
        const x = p.x + p.vx * u, y = p.y + p.vy * u - 12 * u * u, r = p.r + p.gr * u;
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, "rgba(205,212,220," + (p.a * life).toFixed(3) + ")"); gr.addColorStop(1, "rgba(205,212,220,0)");
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      if (t < DUR) requestAnimationFrame(frame); else { sm = null; g.clearRect(0, 0, W, H); redraw(); }
    };
    requestAnimationFrame(frame);
    return true;
  }
  I.smoke = smoke;
  /** her own drawing (draw.js) leaves in smoke too */
  I.smokeOver = (node) => { try { const r = node && node.getBoundingClientRect(); if (r && r.width > 4) return smoke([r]); } catch (e) {} return false; };
  I.clear = () => { clearTimeout(doneT); clearTimeout(waitT); strokes = []; cur = null; redraw(); };
  I.busy = () => !!(cur || strokes.length || sm);
  I.hb = () => [I.strokes, I.drawings, I.sent, I.opened, I.smokes, I.extended, I.replied].join(".");

  // ================= 24.32: her answer drawn on the screen: more lines ON his drawing (extend), or her own beside it (reply)
  function answer(a) {
    a = a || {};
    if (!window.Draw || !Draw.sanitize || !Draw.animate) return { result: "الرسم مش جاهز دلوقتي" };
    let mode = a.mode === "extend" && I.frame ? "extend" : "reply";
    const s = Draw.sanitize(a.svg);
    if (s.error) return { result: "الرسمة مااترسمتش (" + s.error + "). جرّبي svg أبسط." };
    el();
    if (her) { her.box.remove(); her = null; }
    const box = document.createElement("div"); box.id = "inkher"; box.setAttribute("data-mode", mode);
    let x, y, w, h;
    if (mode === "extend") {
      const f = I.frame; x = f.x0; y = f.y0; w = f.cw / f.k; h = f.ch / f.k;
      s.el.setAttribute("viewBox", "0 0 " + f.cw + " " + f.ch); s.el.setAttribute("preserveAspectRatio", "none");
    } else {   // beside his drawing, on the emptier side; no drawing now: the middle
      const f = strokes.length ? I.frame : null, m = W * .03;
      const roomR = f ? W - (f.x0 + f.bw) - 2 * m : W, roomL = f ? f.x0 - 2 * m : 0, right = roomR >= roomL;
      w = Math.max(160, Math.min(f ? Math.max(roomR, roomL) : W * .42, H * .6, W * .38)); h = w;
      x = f ? (right ? Math.min(W - w - m, f.x0 + f.bw + m) : Math.max(m, f.x0 - w - m)) : (W - w) / 2;
      y = Math.max(H * .05, Math.min(H - h - H * .05, (f ? f.y0 + f.bh / 2 : H / 2) - h / 2));
    }
    Object.assign(box.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
    box.appendChild(s.el); document.body.appendChild(box);
    const t = Draw.animate(s.el);
    her = { box, mode, rect: { left: x, top: y, width: w, height: h } };
    I.herUntil = Date.now() + t + 3500;   // drawn, then a few seconds to look at it
    if (mode === "extend") I.extended++; else I.replied++;
    note("her answer: " + mode + " (" + s.n + " parts)");
    try { window.Face && Face.set("happy", 1500); } catch (e) {}
    try { Talk.S.lastAct = Date.now(); } catch (e) {}
    if (!waiting && !strokes.length) smokeSoon(t + 3500);   // his drawing went already: hers goes on its own
    loop();
    return { result: "ok: رسمتك بتترسم " + (mode === "extend" ? "فوق رسمته" : "جنب رسمته") + " دلوقتي. قوليله كلمة صغيرة عنها." };
  }
  I.answer = answer;
  try {
    window.FaridaPlug && FaridaPlug.tool({
      name: "ink_answer",
      description: "ترسمي على الشاشة ردّ على رسمة رسمها بصباعه: mode extend = تكمّلي على رسمته نفسها وتطوّريها (svg بنفس viewBox الصورة اللي وصلتك)، " +
        "mode reply = رسمة صغيرة منك جنب رسمته (viewBox 0 0 100 100). svg خطوط ملوّنة بس من غير خلفية. بتختفي هي ورسمته في دخان بعد شوية.",
      parameters: { type: "OBJECT", properties: {
        mode: { type: "STRING", enum: ["extend", "reply"], description: "extend = على رسمته، reply = رسمة منك جنبها" },
        svg: { type: "STRING", description: "<svg viewBox=...>…</svg>: path / line / circle / ellipse / rect / polyline / polygon / text، بألوان" } },
        required: ["mode", "svg"] }
    }, answer);
  } catch (e) {}
  I.done = done;

  function hook() {
    const face = document.getElementById("face"); if (!face) return;
    face.addEventListener("pointerdown", down);
    face.addEventListener("pointermove", move);
    face.addEventListener("pointerup", up);
    face.addEventListener("pointercancel", (e) => { fingers.delete(e.pointerId); cur = null; redraw(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook); else hook();
})();
