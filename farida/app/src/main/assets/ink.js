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
// Build 94: what she adds is drawn by HIS pen, on his drawing or beside it, never a ready picture (living-add.js, living-pen.js; below: «she goes on with his drawing»).
// Build 90 (he said Dec 24: «لما حد يرسملها حاجه عالشاشه تخدها تحركها كانها حيه … الرسمه نفسها تبقي كان اتطبق عليها قوانين الفيزيا»): the drawing wakes
// (living.js, living-ways.js, living-more.js, living-hand.js; what.js says what it is). It stretches in the last second of the 4 (a finger that draws on in
// that second has the lines back), lives by itself while she answers it, and goes when its time is over: it drives / walks / flies away, or goes in smoke.
// A heart, a star, a circle in one line (her old games) live as well, with no talk about it.
(function () {
  "use strict";
  const NAT = window.FaridaNative || null;
  const I = window.Ink = { strokes: 0, drawings: 0, sent: 0, opened: 0, smokes: 0, extended: 0, replied: 0, last: null, frame: null, herUntil: 0, DONE_MS: 4000, log: [] };
  const note = (line) => { const s = new Date().toISOString().slice(11, 19) + " " + line; I.log.push(s); if (I.log.length > 40) I.log.shift(); try { NAT && NAT.log && NAT.log("ink: " + line); } catch (e) {} };
  const liveNow = () => (window.Talk && Talk.S && Talk.S.live && !Talk.S.live.closed ? Talk.S.live : null);
  let cv = null, g = null, W = 0, H = 0, dpr = 1, fx = null, fg = null, parts = [], loopOn = false, hue = Math.random() * 360;
  let strokes = [], cur = null, fingers = new Map(), doneT = 0, sm = null, waitT = 0, riseT = 0, thinkT = 0, woke = null, sent = false;
  const living = () => (window.FaridaLiving && FaridaLiving.rise && FaridaLiving.settle ? FaridaLiving : null);
  I.woken = 0;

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
  const width = () => Math.max(4, Math.min(W || innerWidth, H || innerHeight) / 110);   // (asked for by its name before any finger has drawn: her lines are as wide all the same)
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
  function redraw() { if (!g) return; g.clearRect(0, 0, W, H); for (const s of strokes) line(s); if (cur && cur.shown) line(cur); for (const s of others.values()) if (s.shown) line(s); }
  const len = (s) => { let d = 0; for (let i = 1; i < s.pts.length; i++) d += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]); return d; };

  /** may his finger draw now: her full face, nothing of draw.js / a photo / the sky on top, not mid-smoke */
  function canInk() {
    if (!window.Face || !Face.full) return false;
    if (window.FaridaKid && FaridaKid.shut && FaridaKid.shut("draw")) return false;   // a person's phone: closed from his
    if (window.Draw && Draw.busy) return false;
    if (window.Photo && Photo.busy) return false;
    if (window.FaridaAsleep) return false;
    return true;
  }
  const shapesSeen = () => (window.Face && Face.counts && Face.counts.draw || 0);   // the shapes her face knew in his lines (a heart, a star, a circle, a smile, a tick)
  // ---- build 90: whose finger draws: the one on her face (cur); another child's, while his line is on its way (others: two girls draw side by side); the hand that draws and rests on the glass
  //      is nobody's (deaf). A finger that only rests or taps stops nothing that waits (her answer, the 4 s): only a line does
  const others = new Map(), deaf = new Set(), drawing = () => !!cur || others.size > 0;
  const stroke = (e) => ({ pts: [[e.clientX, e.clientY]], d: [0], h0: hue, c: colour(), w: width(), t: Date.now(), shown: false, n0: shapesSeen() });
  /** he really draws: what waited waits no more, and what was just waking lies down again as he drew it (not once she has been told of it: then it lives, and this is another drawing) */
  function begin() {
    if (sm) { sm = null; g.clearRect(0, 0, W, H); redraw(); }   // the last drawing is still going in smoke: the new one matters more (till build 90 the line drawn then was lost)
    clearTimeout(doneT); clearTimeout(riseT); clearTimeout(thinkT); clearTimeout(planT); if (!sent) plan = null; if (living()) living().think(null);
    if (woke && !sent) { let back = null; try { back = living() && living().settle(); } catch (x) {} if (back) { strokes = woke.concat(strokes); redraw(); } } woke = null;
  }
  /** a wait that a finger on the glass only puts off */
  function wait(f, ms) { clearTimeout(waitT); waitT = setTimeout(() => { if (drawing() || fingers.size) wait(f, 300); else f(); }, ms); }
  /** the last finger is gone: his 4 s begin (again) */
  function resume() { if (drawing() || fingers.size) return; if (strokes.some((s) => !s.told)) later(); else if (woke && !sent) { clearTimeout(doneT); doneT = setTimeout(done, 400); } }
  function down(e) {
    if (e.isPrimary && fingers.size && !fingers.has(e.pointerId)) { fingers.clear(); cur = null; }   // (a lift that was lost)
    fingers.set(e.pointerId, 1);
    if (fingers.size > 1) { if (cur) { cur = null; redraw(); } return; }   // two fingers / a palm: her games, no ink
    if (!canInk()) { cur = null; return; }
    el(); cur = stroke(e);
  }
  function move(e) { if (cur && fingers.size < 2) extend(cur, e); }
  function extend(s, e) {
    const p = s.pts, a = p[p.length - 1], far = Math.hypot(e.clientX - a[0], e.clientY - a[1]);
    if (far < 1.5) return;
    if (p.length < 2000) { s.d.push(s.d[s.d.length - 1] + far); p.push([e.clientX, e.clientY]); }
    if (!s.shown) { if (len(s) < 18) return; begin(); s.shown = true; line(s); burst(p[0][0], p[0][1], hueAt(s, 0), 10); return; }   // a tap's wobble leaves nothing
    line(s, p.length - 1);
    const h = hueAt(s, p.length - 1);
    for (let k = 0; k < 2; k++) spark(e.clientX, e.clientY, h, 1);   // glitter flies off the fingertip
  }
  // build 90: while a drawing is being made, a finger beside its lines is the pen's alone (living.js asks here first): a dot is drawn (a face's two eyes were
  // her «silent» double tap, and drew nothing), its round head is no spin, a slow line no long press
  // (nothing but her games so far, a heart, a star, a spin, a pat: her face goes on answering them; only a tap beside them is a dot of the drawing: everybody
  // else hears that this touch was cancelled)
  // (a pat on her head, or two, is no drawing: taps after it are taps, and two of them her «silent»)
  const own = new Set(), soft = new Map(); let liftAt = 0;
  const flat = (s) => Math.min(...spans(s.pts)) < 60, way = (s) => { const p = s.pts; let far = p[0], d0 = 0; for (const q of p) { const d = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (d > d0) { d0 = d; far = q; } } return Math.atan2(far[1] - p[0][1], far[0] - p[0][0]); }, middle = (s) => { const b = boxOf(s.pts); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
  /** pats: flat strokes one over the other, all the same way */
  const pats = (l) => { const a = way(l[0]), m = middle(l[0]), z = size(l[0].pts); return l.every((s) => { const d = Math.abs(Math.sin(way(s) - a)), n = middle(s); return flat(s) && d < .45 && Math.hypot(n[0] - m[0], n[1] - m[1]) < z * .6; }); };
  /** lines that make something (dots are only its eyes) */
  const made = (l) => { const q = l.filter((s) => !s.dot); return q.length > 1 ? !pats(q) : q.length === 1 && l.length > 1 && room(q[0].pts, 40) && (q[0].shape || !q[0].game); };
  const begun = () => { const q = strokes.filter((s) => !s.dot && !s.told); return q.some((s) => s.shape || (!s.game && room(s.pts, 60))) || made(q.filter((s) => !s.game)); };
  I.mine = (k, e) => {
    if (k === "pointerdown") {
      if (e.isPrimary) { others.clear(); deaf.clear(); own.clear(); soft.clear(); if (fingers.size) { fingers.clear(); cur = null; } }   // the first finger of all: whatever is still here was a lift that got lost
      if (!e.target || e.target.id !== "face") return false;
      if (cur && fingers.size === 1 && canInk()) {   // a line is on its way: a hand's edge near it is nothing, a finger far from it another child's own line (or it wants what lives there)
        const p = cur.pts[cur.pts.length - 1], far = Math.hypot(e.clientX - p[0], e.clientY - p[1]), on = cur.shown && len(cur) > 40; if ((on || far > 420) && living() && living().at(e.clientX, e.clientY, 38)) return false;
        if (on && (far < 150 || others.size > 1)) { deaf.add(e.pointerId); return true; } if (on || (far > 420 && !others.size && Date.now() - cur.t > 600)) { others.set(e.pointerId, stroke(e)); return true; }   // (both at about the same moment: his two fingers, for a squint or a meeting)
      }
      if (!strokes.length && !woke || Date.now() - liftAt > I.DONE_MS || !canInk() || (fingers.size && !own.size) || (window.Face && Face.touches && Face.touches().fingers)) return false;
      if (woke ? sent || !(living() && living().waking()) : !begun()) return false;
      let near = false; for (const s of woke || strokes) { const b = s.box || (s.box = boxOf(s.pts)); if (e.clientX > b[0] - 90 && e.clientX < b[2] + 90 && e.clientY > b[1] - 90 && e.clientY < b[3] + 90) { near = true; break; } } if (!near) return false;
      if (!woke && !strokes.some((s) => !s.game && room(s.pts, 24))) { soft.clear(); soft.set(e.pointerId, [e.clientX, e.clientY, Date.now()]); return false; }
      own.add(e.pointerId); down(e); if (!cur) return true; cur.own = true;
      // it is just waking, and the finger rests on it: it wants to hold it, not to draw on
      if (woke) { const c = cur; setTimeout(() => { if (cur !== c || c.shown || !woke || !own.has(e.pointerId)) return; const p = c.pts[c.pts.length - 1]; if (!living() || !living().take(e.pointerId, p[0], p[1])) return; own.delete(e.pointerId); fingers.delete(e.pointerId); cur = null; resume(); }, 260); }
      return true;
    }
    if (deaf.has(e.pointerId)) { if (k !== "pointermove") deaf.delete(e.pointerId); return true; }
    const o = others.get(e.pointerId);
    if (o) { if (k === "pointermove") extend(o, e); else { others.delete(e.pointerId); if (k === "pointerup" && o.shown && len(o) >= 30) put(o); else { redraw(); resume(); } } return true; }
    const q = soft.get(e.pointerId);
    if (q) {
      if (k === "pointermove") { if (Math.hypot(e.clientX - q[0], e.clientY - q[1]) > 12) soft.delete(e.pointerId); return false; }
      soft.delete(e.pointerId); if (k !== "pointerup" || Date.now() - q[2] > 450) return false;
      try { e.target.dispatchEvent(new PointerEvent("pointercancel", { pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary, clientX: e.clientX, clientY: e.clientY, bubbles: true })); } catch (x) {}
      const s = { pts: [[q[0], q[1]]], d: [0], h0: hue, c: colour(), w: width(), t: Date.now(), shown: true }; begin(); dot(s); put(s); redraw(); return true;
    }
    if (!own.has(e.pointerId)) return false;
    if (k === "pointermove") move(e); else { own.delete(e.pointerId); if (k === "pointerup") up(e); else gone(e); } return true;
  };
  const boxOf = (p) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.min(b, q[1]); c = Math.max(c, q[0]); d = Math.max(d, q[1]); } return [a, b, c, d]; };
  function dot(s) { const [x, y] = s.pts[0], r = Math.max(4, s.w * .62); s.dot = true; s.pts = []; s.d = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI * 2; s.pts.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); s.d.push(i / 10 * r * 6.28); } s.shown = true; burst(x, y, s.h0, 8); }
  function gone(e) { fingers.delete(e.pointerId); own.delete(e.pointerId); cur = null; redraw(); resume(); }
  function up(e) {
    fingers.delete(e.pointerId); liftAt = Date.now();
    const s = cur; cur = null;
    if (!s) { resume(); return; }
    if (s.own && len(s) < 30) { if (woke) { redraw(); if (living()) living().poke(s.pts[0][0], s.pts[0][1]); resume(); return; } begin(); dot(s); }   // (what is just waking is poked, not dotted)
    // a stroke only when it moved: a tap stays her tap; a palm / two fingers were dropped above
    else if (!s.shown || len(s) < 30 || (window.Face && Face.touches && Face.touches().peek)) { redraw(); resume(); return; }
    s.game = !s.own && (window.Face && Face.gestureAt || 0) >= s.t;   // a spin / a heart she already answered: her game, not a drawing
    s.shape = s.game && shapesSeen() > s.n0 && room(s.pts, 40) && size(s.pts) >= 90;   // … but a heart is a heart: it beats, a circle bounces (with no talk about it). Round and round on her face is her dizziness only
    put(s);
  }
  /** a line (or a dot) of the drawing: whatever waited for her answer waits no more, the next «done» takes it all */
  function put(s) {
    clearTimeout(waitT); liftAt = Date.now(); strokes.push(s); I.strokes++; hue = hueAt(s, s.pts.length - 1);   // the next line goes on with the rainbow
    if (strokes.length > 200) strokes.shift();
    later();
  }
  const spans = (p) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; }, size = (p) => Math.max(...spans(p)), room = (p, least) => Math.min(...spans(p)) >= least;
  function later() {
    clearTimeout(doneT); clearTimeout(riseT); clearTimeout(thinkT); doneT = setTimeout(done, I.DONE_MS); const L = living(); if (!L) return; const at = Math.max(300, I.DONE_MS - L.WAKE * 1000);
    riseT = setTimeout(rise, at); thinkT = setTimeout(() => { if (drawing() || fingers.size || !canInk()) return; const his = his0(); if (his.length) L.think(his); }, at * .3);   // what is it: found out while the finger rests
  }
  const his0 = () => (real() ? strokes : strokes.filter((s) => s.shape));
  /** it wakes: from here on his lines are living.js's (the pen's canvas is empty again). Nothing of it woke = as it was: it waits for her answer and goes in smoke */
  function rise(asked) {
    const L = living(); if (!L || !strokes.length || drawing() || fingers.size || !canInk()) return; woke = null; sent = false; plan = null;
    try { if (L.busyWith && L.busyWith()) return; } catch (e) {}   // (her posters, a show of hers … have the screen)
    const his = his0(); if (!his.length) return;
    L.spark = spark; if (!L.onErr) L.onErr = (e) => { try { FaridaDiag.add("living", e); } catch (x) {} };
    let out = []; try { out = L.rise(his); } catch (e) { L.onErr(e); } if (!out.length) return;
    woke = strokes; strokes = []; I.woken++; redraw(); note("awake: " + out.map((b) => b.id + (b.what ? " " + Math.round(b.what.p * 100) + "%" : "") + " > " + b.way).join(", "));
    clearTimeout(planT); if (!asked) planT = setTimeout(prepare, 320);   // (in the quiet second while it stretches: what she could add to it)
  }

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
      }
      for (const p of parts) {
        p.life += dt; p.vy += 60 * dt; p.vx *= .985; p.x += p.vx * dt; p.y += p.vy * dt;
        const u = p.life / p.max; if (u >= 1) continue;
        star(p.x, p.y, p.r * (1 - u * .5), p.h, (1 - u) * (.6 + .4 * Math.sin(p.tw + p.life * 18)));
      }
      parts = parts.filter((p) => p.life < p.max);
      fg.globalAlpha = 1; fg.globalCompositeOperation = "source-over";
      if (parts.length || strokes.length || drawing()) requestAnimationFrame(frame);
      else { loopOn = false; fg.clearRect(0, 0, W, H); }
    };
    requestAnimationFrame(frame);
  }

  /** the strokes as a small JPEG on her dark (what she sees); I.frame = where that picture is on the screen */
  function picture(his) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const s of his) for (const p of s.pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    const m = 30; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W, x1 + m); y1 = Math.min(H, y1 + m);
    const bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0), k = 512 / Math.max(bw, bh);
    const c = document.createElement("canvas"); c.width = Math.max(64, Math.round(bw * k)); c.height = Math.max(64, Math.round(bh * k));
    const q = c.getContext("2d"); q.fillStyle = "#101418"; q.fillRect(0, 0, c.width, c.height);
    q.lineCap = "round"; q.lineJoin = "round";
    for (const s of his) {
      q.strokeStyle = "#fff"; q.lineWidth = Math.max(3, s.w * k * .9); q.beginPath();
      s.pts.forEach((p, i) => { const X = (p[0] - x0) * k, Y = (p[1] - y0) * k; if (i) q.lineTo(X, Y); else q.moveTo(X, Y); });
      if (s.pts.length === 1) q.lineTo((s.pts[0][0] - x0) * k + .1, (s.pts[0][1] - y0) * k);
      q.stroke();
    }
    I.frame = { x0, y0, k, cw: c.width, ch: c.height, bw, bh };
    const u = c.toDataURL("image/jpeg", .7);
    return u.slice(u.indexOf(",") + 1);
  }
  /** build 90: it is alive in front of him while she talks of it. What the tablet takes it for goes with it only when it is sure (92 times of 100 it is right), and never as a fact: her own
   *  eyes have the picture. «شخبطة» is no word for a child's drawing */
  const DUMB = { scribble: 1, line: 1, writing: 1, person: 1, pig: 1, thing: 1 };
  const awake = () => { if (!woke || !living()) return ""; const w = living().told(); if (!w.length) return ""; const sure = w.every((o) => o.ar && o.p > .82 && o.name > .5 && !DUMB[o.id]);
    return "، وصحيت: بقت حية وبتتحرك لوحدها قدامه" + (sure ? "، والتابلت فاكرها " + w.map((o) => o.ar).join(" و") + " (بصّي إنتي وقولي اللي شايفاه)" : ""); };
  /** the drawing and what she does with it, for her voice: it only talks (what the tablet draws is in it as a fact), and the facts are followed by words as if he said them. Measured at Google Dec 24 on
   *  130 drawings with their asks: told in brackets alone what to say («قوليله رسم إيه…») her turn came back empty 5 times of 14, or she drew it all once more herself; with a small question of his after
   *  the brackets she answered 25 of 26, each time what he drew and what she adds to it. What he may ask next is a note of its own */
  // (Dec 30, 18:47: she told him «رسمت موبايل» of a pair of glasses: unsure = «شكلها…»)
  const ask = () => "(دي رسمة رسمها بصباعه على شاشتك دلوقتي" + awake() + "." + (added ? " وإنتي بتزوّدي عليها دلوقتي بنفس قلمه: " + added + ". الرسم شغال لوحده خلاص، فماتناديش أي أداة." : "") + " افتكري إنه رسم ده. لو مش متأكدة هي إيه، قولي «شكلها…» بخفة وماتأكديش.)\n\n" +
    (added ? "يا فريدة، بصي رسمت إيه! هي إيه الرسمة دي، وزوّدتيلي عليها إيه؟" : "يا فريدة، بصي رسمت إيه! هي إيه الرسمة دي، وإيه رأيك فيها؟");
  const NEXT = "(لو طلب دلوقتي تكمّلي رسمته أو تزوّدي حاجة عليها: نادي draw بـ add = أسامي الحاجات بالإنجليزي، وwhere over = عليها أو beside = جنبها.)";
  function remember() {
    try { if (window.MindCore && Talk.S && Talk.S.tr) MindCore.addLine(Talk.S.tr, "he", "(رسم بصباعه على شاشتها رسمة، الصورة وصلتها" + (added ? "، وهي كمّلتها بنفس قلمه: " + added : "") + ")", Date.now()); } catch (e) {}
  }
  const AGAIN = ["يا فريدة، بصي على رسمتي! إيه رأيك فيها؟"];   // (her turn came back empty: talk.js blank)
  function sendTo(live, b64) {
    if (!live || !live.sendImage || !live.sendImage(b64, "image/jpeg")) return false;
    try { live.sayWhenFree(ask(), "ink", { again: AGAIN }); } catch (e) {}
    return told(b64);
  }
  /** she has it (or it is on its way in her talk's queue): what she may be asked next is known to her silently, just before his next words (talk.js takeNotes) */
  function told(b64) {
    try { Talk.S.notes.ink = NEXT; } catch (e) {}
    try { Talk.S.lastAct = Date.now(); } catch (e) {}
    I.sent++; remember(); note("drawing → her (" + Math.round(b64.length / 1024) + " KB, " + (woke || strokes).length + " strokes)");
    return true;
  }
  /** a drawing, not her touch games: strokes she didn't already answer, ≥ 250 px of line, and two strokes or one with
   *  some height AND width (a pat back and forth is a flat line) */
  function real(his) {
    const all = his || strokes, r = all.filter((s) => !s.game), q = r.filter((s) => !s.dot), long = (l) => l.reduce((a, s) => a + len(s), 0);
    if (q.length && long(r) >= 250 && (q.length >= 2 ? !pats(q) : room(q[0].pts, 60))) return true;
    // build 90: circles that touch each other are a drawing as well (a snowman, a face, a car's two wheels under one line), though her face answered each of them
    return all.length >= 2 && long(all) >= 250 && !!living() && living().groups(all).some((o) => made(o.strokes));
  }
  I.real = real;
  function done() {
    const his = woke || strokes; if (!his.length || drawing() || fingers.size || (woke ? sent : !his.some((s) => !s.told))) return;
    if (woke) sent = true; for (const s of his) s.told = true;   // (once: a touch beside it later doesn't send it again)
    // her games (a pat, a spin, a heart she answered at once) leave their line a moment, then it goes; no talk about it
    if (!real(his)) { I.last = { at: Date.now(), strokes: his.length, how: woke ? "alive" : "game" }; woke = null; smokeSoon(200); return; }
    I.drawings++;
    const n = his.length, b64 = picture(his);
    I.last = { at: Date.now(), strokes: n, kb: Math.round(b64.length / 1024) };
    clearTimeout(planT); { const p = plan; plan = null; added = p ? goOn(p) : ""; how = p ? (added ? p.k : "talk") : how; }
    try { window.Face && Face.set("curious", 1400); } catch (e) {}
    const live = liveNow();
    if (live && live.ready) { I.last.how = "talk"; if (sendTo(live, b64)) { waitAnswer(); return; } }
    // no talk: open one, like a tap (not when silent / asleep / out of minutes: open() says no). Build 94: the drawing itself is the first thing it is asked. Till now the talk opened with a line
    // («رسملك حاجة … استني الصورة وبعدين علّقي»), and she never waited: she guessed at a drawing she hadn't seen, and spoke of the real one 5 to 10 s after it was drawn (ten talks of Dec 24)
    let asked = false, mine = false;
    try { if (window.Talk && Talk.S && Talk.S.state === "idle" && Talk.open) { Talk.open(null, { text: ask(), img: { data: b64, mime: "image/jpeg" }, again: AGAIN }, "ink"); asked = mine = true; } else asked = !!(window.Talk && Talk.S && Talk.S.state === "opening"); } catch (e) {}   // (he called her while he was drawing: it goes to that talk)
    if (!asked) { I.last.how = "look"; if (!added && woke && adder() && I.how !== "talk") { const p = choose("both"); how = "both"; goOn(p); } smokeSoon(2000); return; }   // (nobody will say a word about it: then her pen does)
    const t0 = Date.now();
    const tryIt = () => {
      const l = liveNow(), st = window.Talk && Talk.S ? Talk.S.state : "idle";
      if (l && l.ready && (!mine || st === "open")) { I.opened++; I.last.how = "open"; if (mine ? told(b64) : sendTo(l, b64)) { waitAnswer(); return; } }
      if (Date.now() - t0 < 12000 && st !== "idle") { waitT = setTimeout(tryIt, 300); return; }
      I.last.how = st === "idle" && Date.now() - t0 < 1000 ? "look" : "no talk"; smokeSoon(st === "idle" ? 1500 : 800);   // open() said no (silent / asleep / no minutes): her look only
    };
    waitT = setTimeout(tryIt, 400);
  }
  /** smoke once she has answered: her voice came and went quiet for 1.2 s; at least 2.5 s, at most 15 s */
  let waiting = false;
  function waitAnswer() {
    waiting = true; const T = (window.Talk && Talk.S) || {}, t00 = Date.now(); let t0 = 0, ai0 = 0, last0 = "";
    const chk = () => {
      const now = Date.now(); if (!liveNow()) { smoke(); return; }
      // she is still in the middle of something else: she hasn't been asked about it yet (talk.js tellNow)
      if (!t0) { if (now - t00 < 20000 && (T.tells || []).some((x) => x.key === "ink")) { wait(chk, 300); return; } t0 = now; ai0 = T.aiAt || 0; last0 = T.herLast || ""; }
      const ai = T.aiAt || 0, el2 = now - t0;
      if (ai > ai0 && living()) { try { living().heard(T.aiTurn || (T.herLast !== last0 ? T.herLast : "") || ""); } catch (e) {} }   // she names it: what the tablet wasn't sure of lives as what she says
      const hers = now < I.herUntil;   // her lines are still being drawn / looked at
      if ((!hers && ai > ai0 && now - ai > 1200 && el2 > 2500) || el2 > (hers ? 26000 : 15000)) { smoke(); return; }
      wait(chk, 300);
    };
    wait(chk, 600);
  }
  function smokeSoon(ms) { wait(() => smoke(), ms); }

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
    const pts = [];
    for (const s of strokes) for (let i = 0; i < s.pts.length; i += 3) pts.push(s.pts[i]);
    for (const r of rects || []) for (let i = 0; i < 80; i++) pts.push([r.left + Math.random() * r.width, r.top + Math.random() * r.height]);
    if (!pts.length) { strokes = []; redraw(); return false; }
    el();
    const ink = strokes; strokes = [];
    const snap = document.createElement("canvas"); snap.width = cv.width; snap.height = cv.height; snap.getContext("2d").drawImage(cv, 0, 0);
    const puffs = puffsAlong(pts, Math.min(240, 60 + pts.length / 2)), t0 = performance.now(), DUR = 1600;
    I.smokes++; note("smoke (" + ink.length + " strokes)");
    const mine = sm = { t0 };
    for (let i = 0; i < 40; i++) { const p = pts[Math.floor(Math.random() * pts.length)]; spark(p[0], p[1], Math.random() * 360, .8); }   // a last sparkle as it goes
    const frame = (now) => {
      if (sm !== mine) return;   // (he draws again)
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
  I.clear = () => { clearTimeout(doneT); clearTimeout(waitT); clearTimeout(riseT); clearTimeout(thinkT); clearTimeout(planT); strokes = []; others.clear(); cur = woke = plan = null; sent = false; if (living()) { living().end("clear", true); if (living().penDown) living().penDown(); } redraw(); };
  I.lines = () => strokes.length + (drawing() ? 1 : 0);   // how many lines this drawing has by now
  I.busy = () => !!(drawing() || strokes.length || sm || (living() && living().holding()));
  I.hb = () => [I.strokes, I.drawings, I.sent, I.opened, I.smokes, I.extended, I.replied].join(".");

  // ================= build 94: she goes on with his drawing in his own pen (he said Dec 24: «لما حد يرسم و تحبي تكملي رسمته يبقي بنفس الخطوط مش تجيبي رسمه online»).
  // living-add.js knows what suits it and where, living-pen.js draws it and makes it live. It is looked at in the quiet second while it wakes; she begins the moment he is done,
  // and her voice is told what she is drawing, so that it only talks about it. No svg of a language model lies over his drawing any more: those were icons out of its memory
  let plan = null, how = "", planT = 0, added = "";
  const adder = () => { const L = living(); return window.FaridaAdds && FaridaAdds.plan && L && L.add && L.grow && L.boxes ? FaridaAdds : null; };
  /** the thing of his that she goes on with: the biggest of the last drawing that is still here */
  const mainOne = () => (living() ? living().latest().sort((a, b) => b.P.D - a.P.D)[0] : null) || null;
  /** this time: something on it, something on it and beside it, something beside it, or only words. Never the same way twice running */
  const HOWS = [["on", 3], ["both", 3], ["by", 2], ["talk", 2]];
  const nextHow = () => { const l = HOWS.filter(([k]) => k !== how); let r = Math.random() * l.reduce((a, [, w]) => a + w, 0); for (const [k, w] of l) { r -= w; if (r < 0) return k; } return l[0][0]; };
  const full = () => living().world.all.filter((q) => !q.leave && !q.gone && !q.out).length >= living().MAX;
  function choose(k) {
    const A = adder(), b = mainOne(); if (!A || !b) return null; if (k === "talk") return { k, b, on: [], by: [] };
    const p = A.plan(b, { on: k === "by" ? 0 : k === "both" ? 1 : 2, by: k === "on" || full() ? 0 : 1, here: living().world.all.map((q) => q.id), boxes: living().boxes(b), ground: A.ground(b) }); return { k, b, on: p.on, by: p.by };
  }
  function prepare() {
    plan = null; if (!woke || sent || !real(woke)) return; try { plan = choose(I.how || nextHow()); if (plan && plan.on.length) living().wait(plan.b, 2.5); } catch (e) { const L = living(); if (L && L.onErr) L.onErr(e); }
  }
  /** her pen begins → what she is drawing, in words («باب وشباكين، وجنبها شمس»), "" = nothing */
  function goOn(p) {
    const L = living(), A = adder(); if (!L || !A || !p) return ""; const on = p.b && !p.b.gone && !p.b.out && !p.b.leave ? p.on : [], by = p.by;
    if (on.length) { hue = L.add(p.b, on, { hue }).hue; I.extended++; } if (by.length) { hue = L.grow(by, { hue, w: p.b ? p.b.w : width() }).hue; I.replied++; }
    if (!on.length && !by.length) return ""; const ms = L.penLeft() * 1000; I.herUntil = Date.now() + ms + 2500; note("she goes on: " + on.map((q) => q.k).concat(by.map((q) => "+" + q.k)).join(" ") + " (" + (ms / 1000).toFixed(1) + " s)");
    L.spark = spark; el(); setTimeout(() => { try { if (Date.now() - I.herUntil < 0 && !(L.busyWith && L.busyWith())) Face.set("happy", 1500); } catch (e) {} }, ms + 150); return A.told({ on, by });
  }
  /** what she has no doodle of, as her voice wrote it: its lines only, by the same pen, beside his drawing */
  function fromSvg(b, svg, name) {
    const L = living(), A = adder(), s = window.Draw && Draw.sanitize ? Draw.sanitize(svg) : { error: "none" }; if (s.error) return null; if (s.el.querySelector("text")) return { words: true };   // (his name in letters: that is no line drawing, draw.js shows it as it is)
    const D = b ? b.P.D : 420, q = A.room("gift", Math.max(120, Math.min(240, D * .8)), L.boxes(b), A.ground(b)), x = q ? q.box : { l: W / 2 - 110, t: H / 2 - 110, r: W / 2 + 110, b: H / 2 + 110 }, box = document.createElement("div"); box.id = "inkher";
    Object.assign(box.style, { left: x.l + "px", top: x.t + "px", width: x.r - x.l + "px", height: x.b - x.t + "px" }); box.appendChild(s.el); document.body.appendChild(box); let l = []; try { l = L.linesOf(s.el); } finally { box.remove(); } if (!l.length) return null;
    l = l.map((o) => ({ p: A.hand(o.p, .7) })); const w = L.know(l.map((o) => ({ pts: o.p }))), sure = w && w.p > .6;
    return { b, on: [], by: [{ k: "svg", id: sure ? w.id : "thing", fam: sure ? w.fam : "jelly", ar: name || "اللي طلبه", f: "", lines: l }] };
  }
  /** he asks for it («زوّدي شمس», «كمّليها إنتي», «ارسميلها عينين»): draw's add, on his drawing or beside it */
  function answer(a) {
    a = a || {}; const A = adder(), L = living(); if (!A) return { result: "الرسم مش جاهز دلوقتي" };
    if (!canInk() || (L.busyWith && L.busyWith())) return { result: "الشاشة عليها حاجة تانية دلوقتي، ماينفعش ترسمي عليها. قوليله كده بكلمة." };
    if (strokes.length && !drawing() && !fingers.size) { clearTimeout(riseT); clearTimeout(thinkT); clearTimeout(planT); rise(true); plan = null; }   // (he has asked: what he drew is done)
    const b = mainOne(), beside = a.mode === "reply", o = { beside, boxes: L.boxes(b), ground: A.ground(b) }, asked = String(a.add || ""), said = () => { try { return (Talk.S.cur && Talk.S.cur.words) || ""; } catch (e) { return ""; } };
    // what he drew himself is nothing to add («كمّلي العربية»; and her voice's own «house details», «house beside», measured Dec 24): unless he wants one more of it («واحد تاني زيه»)
    const his = L.latest().map((q) => (q.what || {}).id), twin = beside && / (?:زيها|زيه|زيهم|تاني|تانيه|كمان|another|same) /.test(" " + A.flat(said()) + " "), notHis = (l) => l.filter((k) => !A.id(k) || !his.includes(A.id(k)));
    const all = A.find(asked); let names = twin ? all : notHis(all), p = null; const own = all.length > 0 && !names.length; if (!names.length) names = notHis(A.find(said()));
    if (names.length) p = A.plan(b, Object.assign(o, { names })); else if (a.svg && !own) p = fromSvg(b, a.svg, asked.slice(0, 30)); else if ((!asked || own) && b) p = A.plan(b, Object.assign(o, { on: beside ? 0 : 2, by: beside ? 1 : 0 }));
    if (p && p.words) return Draw.tool("draw", { svg: a.svg, seconds: a.seconds });
    const can = () => { const [on, by] = A.all(); return " تعرفي ترسمي: " + (b ? on.join(", ") + ", " : "") + by.join(", ") + "."; };
    if (!p) return { result: (asked ? "دي مش من الحاجات اللي بتعرفي ترسميها بالقلم." : "مفيش رسمة على الشاشة تكمّليها.") + can() };
    const t = goOn(Object.assign({ b }, p)); if (!t) return { result: "مالهاش مكان على الرسمة دي، أو موجودة عليها خلاص." + can() };
    try { Talk.S.lastAct = Date.now(); } catch (e) {} return { result: "ok: بترسميها دلوقتي قدامه بنفس قلمه: " + t + ". قوليله كلمة صغيرة عنها." };
  }
  I.answer = answer;
  /** may her pen draw now: the screen is her face's, and nothing plays on it */
  I.can = () => { const L = living(); return !!(adder() && canInk() && !(L.busyWith && L.busyWith())); };
  /** something is drawn here, or alive */
  I.there = () => !!(strokes.length || (living() && living().latest().length));
  /** asked for by its name («ارسميلي قطة وكلب», living-ask.js): her pen draws it now → what it draws, in words, "" = it can't. put: on his drawing / beside it */
  I.wish = (q) => {
    if (!I.can() || !q || !q.names || (!q.names.length && !q.free)) return ""; const A = adder(), L = living();
    if (strokes.length && !drawing() && !fingers.size) { clearTimeout(riseT); clearTimeout(thinkT); clearTimeout(planT); rise(true); plan = null; } sent = true;
    if (q.free) return goOn(choose(q.free));   // («كمّليها إنتي»: her pen chooses)
    const b = mainOne(), p = A.plan(q.put ? b : null, { names: q.names, how: q.how, many: true, beside: !q.put, boxes: L.boxes(b), ground: A.ground(q.put ? b : null) }); return goOn(Object.assign({ b }, p));
  };
  try {
    window.FaridaPlug && FaridaPlug.tool({
      name: "ink_answer",
      description: "تكمّلي رسمة رسمها بصباعه، بنفس قلمه: mode extend = عليها، reply = جنبها. add = أسامي اللي يتزوّد (sun, door, hat…).",
      parameters: { type: "OBJECT", properties: { mode: { type: "STRING", enum: ["extend", "reply"] }, add: { type: "STRING" }, svg: { type: "STRING" } } }
    }, answer);
  } catch (e) {}
  I.done = done;

  function hook() {
    const face = document.getElementById("face"); if (!face) return;
    face.addEventListener("pointerdown", down);
    face.addEventListener("pointermove", move);
    face.addEventListener("pointerup", up);
    face.addEventListener("pointercancel", gone);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook); else hook();
})();
