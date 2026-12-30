// Farida build 8 (he said Dec 20: «خليها تتعلم انيميشن كتير عالشاشه»): her little animations, around her eyes, in their
// style (soft light on black, her cyan, round shapes). 21 of them (+ puff, knock, byebye, welcome in build 13):
//   life:    yawn, stretch, look_around, wink, giggle, sneeze, dizzy, surprised, peek, bounce, sparkle
//   feeling: love (hearts), confetti, music (notes)
//   weather: rain, sun, snow, shiver (cold), sweat (hot)
//   night:   stars, bubble (a sleepy bubble while she sleeps)
// They come by themselves at natural intervals (45-150 s, never in a talk, never while silent or drawing), from what
// happens (the weather now, a song in the room, «بحبك», waking up), or when Gemini calls the `animate` tool by name.
// One overlay canvas, ONE animation loop that runs only while something plays (nothing runs when nothing moves).
(function () {
  "use strict";
  const NAT = window.FaridaNative || null;
  const Q = location.search;
  const X = window.Fx = { names: [], count: 0, last: null, playing: [], log: [], idleOn: !/[?&]nofx\b/.test(Q), loops: 0 };
  const note = (line) => { const s = new Date().toISOString().slice(11, 19) + " " + line; X.log.push(s); if (X.log.length > 60) X.log.shift(); };
  const F = () => window.Face || null;
  const cv = document.createElement("canvas"); cv.id = "fx"; cv.setAttribute("aria-hidden", "true");
  const ctx = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1;
  function resize() { dpr = Math.min(window.devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  addEventListener("resize", resize); resize();
  if (document.body) document.body.appendChild(cv); else addEventListener("DOMContentLoaded", () => document.body.appendChild(cv));

  const R = (a, b) => a + Math.random() * (b - a);
  const CYAN = "60,242,230", PINK = "255,92,160", GOLD = "255,214,102";
  const ease = (t) => 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
  const bump = (t) => Math.sin(Math.max(0, Math.min(1, t)) * Math.PI);   // 0 → 1 → 0
  /** where her eyes are (CSS px); a fallback in the middle before the first frame */
  function eyes() {
    const f = F(), e = f && f.eyes ? f.eyes() : null;
    if (e && e.length === 2 && isFinite(e[0].x) && isFinite(e[1].x)) return e;
    return [{ x: W * .38, y: H * .47, a: W * .1, b: H * .2, side: -1 }, { x: W * .62, y: H * .47, a: W * .1, b: H * .2, side: 1 }];
  }
  const mid = (e) => ({ x: (e[0].x + e[1].x) / 2, y: (e[0].y + e[1].y) / 2, s: Math.max(e[0].a, e[1].a) });

  // ---- shapes
  function heart(x, y, s) {
    ctx.beginPath(); ctx.moveTo(x, y + s * .35);
    ctx.bezierCurveTo(x - s * 1.1, y - s * .35, x - s * .45, y - s * 1.05, x, y - s * .45);
    ctx.bezierCurveTo(x + s * .45, y - s * 1.05, x + s * 1.1, y - s * .35, x, y + s * .35); ctx.fill();
  }
  function spark(x, y, s) {   // a four-point star
    ctx.beginPath(); ctx.moveTo(x, y - s);
    ctx.quadraticCurveTo(x, y, x + s, y); ctx.quadraticCurveTo(x, y, x, y + s);
    ctx.quadraticCurveTo(x, y, x - s, y); ctx.quadraticCurveTo(x, y, x, y - s); ctx.fill();
  }
  function glowDot(x, y, r, rgb, a) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  /** her eye colour now ("r,g,b"), her cyan before the face draws */
  function herColor() { const f = F(), c = f && f.color; return Array.isArray(c) && c.length === 3 ? c.map((v) => Math.round(v)).join(",") : CYAN; }
  const mixW = (c, k) => c.split(",").map((v) => Math.round(+v + (255 - +v) * k)).join(",");
  /** a soft rounded hand, wrist at (0, 0), fingers up (s = its height), filled piece by piece in the current fillStyle */
  function handPath(s) {
    const cap = (x, y, w, h, r) => { ctx.save(); ctx.translate(x, y); ctx.rotate(r || 0); ctx.beginPath(); ctx.arc(0, 0, w / 2, 0, Math.PI, false);
      ctx.lineTo(-w / 2, -h); ctx.arc(0, -h, w / 2, Math.PI, 0, false); ctx.closePath(); ctx.fill(); ctx.restore(); };
    ctx.beginPath();
    const r = s * .2, x0 = -s * .38, x1 = s * .38, y0 = -s * .62, y1 = 0;   // the palm, a soft rounded block
    ctx.moveTo(x0 + r, y0); ctx.arcTo(x1, y0, x1, y1, r); ctx.arcTo(x1, y1, x0, y1, r * 1.4); ctx.arcTo(x0, y1, x0, y0, r * 1.4); ctx.arcTo(x0, y0, x1, y0, r); ctx.closePath(); ctx.fill();
    const fw = s * .17, F4 = [[-.27, .3, -.12], [-.09, .4, -.04], [.09, .38, .04], [.27, .28, .12]];
    for (const [fx, fh, fr] of F4) cap(fx * s, y0 + s * .08, fw, fh * s, fr);
    cap(x1 - s * .1, -s * .2, fw * 1.05, s * .3, .85);   // the thumb
  }
  const at = (ms, fn) => setTimeout(() => { try { fn(); } catch (e) {} }, ms);

  // ---- the library: dur (ms), start(o) once (her face), draw(o, t 0..1, ms) each frame (optional)
  const LIB = {
    yawn: { dur: 2600, start() { const f = F(); f.set("yawn", 2300); f.look(0, -.35, 2000); at(2100, () => f.blink()); } },
    stretch: { dur: 1800, start() { const f = F(); f.set("stretchH", 650); f.look(0, -.6, 700); at(650, () => { f.set("stretchW", 650); f.look(0, .1, 600); }); at(1350, () => { f.set("pleased", 900); f.bounce(); }); } },
    look_around: { dur: 2600, start() { const f = F(); f.set("curious", 2500); f.look(-.95, -.05, 650); at(700, () => f.look(.95, -.2, 650)); at(1400, () => f.look(.1, -.75, 600)); at(2050, () => f.look(0, 0, 500)); } },
    wink: { dur: 1300, start(o) { F().set("wink", 1200); o.e = eyes(); },
      draw(o, t) { const e = o.e[0]; ctx.fillStyle = `rgba(${CYAN},${bump(t)})`; spark(e.x - e.a * .9, e.y - e.b * 1.05, 14 + 10 * bump(t)); } },
    giggle: { dur: 1900, start(o) { const f = F(); f.set("giggle", 1800); f.bounce(); at(330, () => f.bounce()); at(660, () => f.bounce());
        o.p = [0, 1, 2].map((i) => ({ d: i * .18, x: R(-.4, .4), side: i % 2 ? 1 : -1 })); o.e = eyes(); },
      draw(o, t) { const m = mid(o.e); ctx.font = `600 ${Math.round(H * .05)}px Manrope, sans-serif`; ctx.textAlign = "center";
        for (const p of o.p) { const k = Math.max(0, (t - p.d) / (1 - p.d)); if (!k) continue;
          ctx.fillStyle = `rgba(${CYAN},${bump(k) * .9})`; ctx.fillText("هه", m.x + p.side * m.s * (1.9 + k * .6), m.y - m.s * (.3 + k * 1.1)); } } },
    sneeze: { dur: 1900, start(o) { const f = F(); f.set("squint", 700); f.look(0, -.4, 650);
        at(700, () => { f.set("surprised", 600); f.shake(); o.go = 1; });
        o.e = eyes(); o.p = Array.from({ length: 16 }, () => ({ a: R(-.9, .9) + Math.PI / 2, v: R(.5, 1.1), s: R(3, 7) })); },
      draw(o, t, ms) { if (!o.go || ms < 700) return; const k = (ms - 700) / 1200, m = mid(o.e);
        for (const p of o.p) { ctx.fillStyle = `rgba(200,240,255,${(1 - k) * .8})`; ctx.beginPath();
          ctx.arc(m.x + Math.cos(p.a) * p.v * k * H * .35, m.y + m.s * .8 + Math.sin(p.a) * p.v * k * H * .3, p.s * (1 - k * .5), 0, Math.PI * 2); ctx.fill(); } } },
    dizzy: { dur: 2800, start(o) { F().set("dizzy", 2700); o.e = eyes(); },
      draw(o, t, ms) { const m = mid(o.e), r = m.s * 1.4;
        for (let i = 0; i < 3; i++) { const a = ms / 260 + i * Math.PI * 2 / 3; ctx.fillStyle = `rgba(${GOLD},${.9 * bump(Math.min(1, t * 3)) * (t > .85 ? (1 - t) / .15 : 1)})`;
          spark(m.x + Math.cos(a) * r, m.y - m.s * 1.25 + Math.sin(a) * r * .28, 13); } } },
    surprised: { dur: 1300, start(o) { const f = F(); f.set("surprised", 1200); f.bounce(); o.e = eyes(); },
      draw(o, t) { const e = o.e[1], k = ease(t * 4); ctx.fillStyle = `rgba(${GOLD},${t < .8 ? 1 : (1 - t) * 5})`;
        ctx.font = `800 ${Math.round(H * .11 * k)}px Manrope, sans-serif`; ctx.textAlign = "center"; ctx.fillText("!", e.x + e.a * 1.15, e.y - e.b * 1.1); } },
    love: { dur: 3000, start(o) { const f = F(); f.set("love", 2800); f.bounce(); o.e = eyes();
        o.p = Array.from({ length: 9 }, (_, i) => ({ d: i * .07, side: i % 2 ? 1 : -1, x: R(-.6, .6), s: R(10, 22), sw: R(0, 6) })); },
      draw(o, t) { for (const p of o.p) { const k = Math.max(0, (t - p.d) / (1 - p.d)); if (!k) continue; const e = o.e[p.side < 0 ? 0 : 1];
        ctx.fillStyle = `rgba(${PINK},${bump(Math.min(1, k * 1.2)) * .95})`;
        heart(e.x + p.x * e.a + Math.sin(k * 6 + p.sw) * 12, e.y - e.b * .6 - k * H * .42, p.s * (.6 + k * .6)); } } },
    confetti: { dur: 3400, start(o) { F().set("excited", 1800); F().bounce();
        const C = ["255,92,160", CYAN, GOLD, "140,120,255", "120,230,140"];
        o.p = Array.from({ length: 70 }, () => ({ x: R(0, W), y: R(-H * .5, -10), vy: R(.25, .5) * H, vx: R(-40, 40), r: R(0, 6), vr: R(-6, 6), w: R(6, 12), h: R(9, 16), c: C[Math.floor(R(0, C.length))] })); },
      draw(o, t, ms) { const s = ms / 1000;
        for (const p of o.p) { const y = p.y + p.vy * s, x = p.x + p.vx * s + Math.sin(s * 3 + p.r) * 14;
          ctx.save(); ctx.translate(x, y); ctx.rotate(p.r + p.vr * s); ctx.fillStyle = `rgba(${p.c},${t > .8 ? (1 - t) * 5 : 1})`;
          ctx.fillRect(-p.w / 2, -p.h / 2 * Math.abs(Math.cos(s * 4 + p.r)), p.w, p.h * Math.abs(Math.cos(s * 4 + p.r)) + 1); ctx.restore(); } } },
    music: { dur: 3600, start(o) { const f = F(); if (!(window.Beat && Beat.on)) f.set("happy", 3000); if (!(window.Beat && Beat.on)) for (let i = 0; i < 5; i++) at(i * 480, () => f.bounce());
        o.e = eyes(); o.p = Array.from({ length: 7 }, (_, i) => ({ d: i * .1, side: i % 2 ? 1 : -1, g: i % 3 ? "♪" : "♫", sw: R(0, 6) })); },
      draw(o, t) { ctx.textAlign = "center"; for (const p of o.p) { const k = Math.max(0, (t - p.d) / (1 - p.d)); if (!k) continue; const e = o.e[p.side < 0 ? 0 : 1];
        ctx.font = `600 ${Math.round(H * (.06 + .02 * k))}px sans-serif`; ctx.fillStyle = `rgba(${CYAN},${bump(k) * .9})`;
        ctx.fillText(p.g, e.x + p.side * e.a * (1.5 + k * .5) + Math.sin(k * 7 + p.sw) * 16, e.y - k * H * .4); } } },
    rain: { dur: 4200, start(o) { F().set("curious", 1800); F().look(0, -.7, 1600); o.p = Array.from({ length: 90 }, () => ({ x: R(-40, W), y: R(-H, 0), v: R(1.1, 1.7) * H, l: R(12, 26) })); },
      draw(o, t, ms) { const s = ms / 1000, a = t < .12 ? t / .12 : t > .82 ? (1 - t) / .18 : 1; ctx.strokeStyle = `rgba(90,179,255,${.55 * a})`; ctx.lineWidth = 2; ctx.lineCap = "round";
        ctx.beginPath(); for (const p of o.p) { const y = (p.y + p.v * s) % (H + 40), x = p.x + y * .08; ctx.moveTo(x, y); ctx.lineTo(x + p.l * .08, y + p.l); } ctx.stroke(); } },
    sun: { dur: 3600, start() { const f = F(); f.set("happy", 1600); f.look(.8, -.8, 1400); },
      draw(o, t, ms) { const a = bump(t) * 1.15, x = W * .88, y = H * .14, r = H * .07;
        glowDot(x, y, r * 4, GOLD, .35 * Math.min(1, a)); ctx.save(); ctx.translate(x, y); ctx.rotate(ms / 2200);
        ctx.strokeStyle = `rgba(255,194,58,${Math.min(1, a)})`; ctx.lineWidth = r * .22; ctx.lineCap = "round";
        for (let i = 0; i < 8; i++) { const c = Math.cos(i * Math.PI / 4), d = Math.sin(i * Math.PI / 4); ctx.beginPath(); ctx.moveTo(c * r * 1.45, d * r * 1.45); ctx.lineTo(c * r * 1.9, d * r * 1.9); ctx.stroke(); }
        ctx.restore(); ctx.fillStyle = `rgba(255,205,70,${Math.min(1, a)})`; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); } },
    snow: { dur: 4600, start(o) { F().set("awe", 1800); o.p = Array.from({ length: 60 }, () => ({ x: R(0, W), y: R(-H, 0), v: R(.12, .26) * H, r: R(2, 5), sw: R(0, 6) })); },
      draw(o, t, ms) { const s = ms / 1000, a = t < .1 ? t / .1 : t > .8 ? (1 - t) / .2 : 1; ctx.fillStyle = `rgba(255,255,255,${.9 * a})`;
        ctx.beginPath(); for (const p of o.p) { const y = (p.y + p.v * s * 2.2) % (H + 20), x = p.x + Math.sin(s * 1.4 + p.sw) * 22; ctx.moveTo(x + p.r, y); ctx.arc(x, y, p.r, 0, Math.PI * 2); } ctx.fill(); } },
    stars: { dur: 4200, start(o) { o.p = Array.from({ length: 34 }, () => ({ x: R(0, W), y: R(0, H * .3) + (Math.random() < .3 ? H * .7 : 0), s: R(3, 7), ph: R(0, 6), sp: R(2, 5) })); },
      draw(o, t, ms) { const a = bump(t) * 1.3; for (const p of o.p) { ctx.fillStyle = `rgba(255,243,196,${Math.min(1, a) * (.35 + .65 * Math.abs(Math.sin(ms / 1000 * p.sp + p.ph)))})`; spark(p.x, p.y, p.s); } } },
    bubble: { dur: 3400, start(o) { o.e = eyes(); },
      draw(o, t) { const m = mid(o.e), x = m.x + m.s * .2, y = m.y + m.s * 1.05;
        if (t < .86) { const r = m.s * (.12 + .2 * (.5 - .5 * Math.cos(t / .86 * Math.PI * 4)) * (t / .86));
          ctx.strokeStyle = `rgba(${CYAN},.75)`; ctx.lineWidth = 2; ctx.fillStyle = `rgba(${CYAN},.12)`;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.beginPath(); ctx.arc(x - r * .35, y - r * .35, r * .16, 0, Math.PI * 2); ctx.fill(); }
        else { const k = (t - .86) / .14; ctx.fillStyle = `rgba(${CYAN},${1 - k})`; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.arc(x + Math.cos(a) * m.s * .35 * (1 + k), y + Math.sin(a) * m.s * .35 * (1 + k), 3, 0, Math.PI * 2); ctx.fill(); } } } },
    peek: { dur: 2600, start() { const f = F(); f.shift(1.35, 0); f.set("curious", 2400); at(900, () => { f.shift(.72, 0); f.look(-.9, 0, 900); }); at(1700, () => { f.shift(0, 0); f.set("happy", 900); f.bounce(); }); } },
    bounce: { dur: 1200, start() { const f = F(); f.set("joy", 1100); f.bounce(); at(380, () => f.bounce()); at(760, () => f.bounce()); } },
    shiver: { dur: 1900, start(o) { const f = F(); f.set("worried", 1800); for (let i = 0; i < 5; i++) at(i * 340, () => f.shake()); o.e = eyes(); },
      draw(o, t, ms) { const m = mid(o.e), a = bump(t); ctx.strokeStyle = `rgba(170,215,255,${.8 * a})`; ctx.lineWidth = 3; ctx.lineCap = "round";
        for (const side of [-1, 1]) for (let i = 0; i < 3; i++) { const x = m.x + side * (m.s * 2.7 + i * 14), y = m.y - m.s * .4 + i * m.s * .4, j = Math.sin(ms / 40 + i) * 4;
          ctx.beginPath(); ctx.moveTo(x + j, y); ctx.lineTo(x + side * 16 + j, y + 10); ctx.stroke(); } } },
    sweat: { dur: 2700, start(o) { F().set("tired", 2500); o.e = eyes(); },
      draw(o, t) { const e = o.e[1], k = ease(t), x = e.x + e.a * 1.1, y = e.y - e.b * .9 + k * e.b * 1.6, s = 11 + 4 * Math.min(1, t * 3);
        ctx.fillStyle = `rgba(150,210,255,${t > .85 ? (1 - t) / .15 : .9})`; ctx.beginPath(); ctx.moveTo(x, y - s * 1.6);
        ctx.quadraticCurveTo(x + s, y, x, y + s * .9); ctx.quadraticCurveTo(x - s, y, x, y - s * 1.6); ctx.fill();
        ctx.strokeStyle = `rgba(255,160,90,${.5 * bump(t)})`; ctx.lineWidth = 2.5;
        for (let i = -1; i <= 1; i++) { const bx = (o.e[0].x + o.e[1].x) / 2 + i * 34, by = Math.min(o.e[0].y, o.e[1].y) - o.e[0].b * 1.5; ctx.beginPath();
          ctx.moveTo(bx, by); ctx.bezierCurveTo(bx + 8, by - 12, bx - 8, by - 24, bx, by - 36); ctx.stroke(); } } },
    sparkle: { dur: 1600, start(o) { const f = F(); f.set("pleased", 1400); o.e = eyes(); o.p = Array.from({ length: 12 }, (_, i) => ({ d: R(0, .45), side: i % 2 ? 1 : -1, a: R(0, Math.PI * 2), r: R(1.1, 1.7), s: R(7, 15) })); },
      draw(o, t) { for (const p of o.p) { const k = Math.max(0, (t - p.d) / (1 - p.d)); if (!k) continue; const e = o.e[p.side < 0 ? 0 : 1];
        ctx.fillStyle = `rgba(${CYAN},${bump(k)})`; spark(e.x + Math.cos(p.a) * e.a * p.r, e.y + Math.sin(p.a) * e.b * p.r * .8, p.s * bump(k)); } } },
    // ---- build 13 (he said Dec 20: bored when left alone; «باي باي» back; happy to see him again)
    // puff: cheeks fill (eyes squeeze up), then a long blow of air to the side, little swirls drifting off
    puff: { dur: 3200, start(o) { const f = F(); f.set("squint", 1200); f.look(0, .2, 1100); o.e = eyes(); o.side = Math.random() < .5 ? -1 : 1;
        at(1200, () => { f.set("pleased", 1600); f.look(o.side * .5, .1, 1200); }); at(2700, () => f.blink()); },
      draw(o, t) { const m = mid(o.e);
        if (t < .37) { const k = ease(t / .37); for (const side of [-1, 1]) glowDot(m.x + side * m.s * 2.2, m.y + m.s * 1.2, m.s * (.25 + .55 * k), PINK, .35 * k); return; }
        const k = (t - .37) / .63, x0 = m.x + o.side * m.s * .2, y0 = m.y + m.s * 1.35;
        ctx.strokeStyle = `rgba(${CYAN},${.8 * (1 - k)})`; ctx.lineWidth = 3; ctx.lineCap = "round";
        for (let i = 0; i < 4; i++) { const d = ease(Math.min(1, k * 1.4 - i * .12)); if (d <= 0) continue;
          const x = x0 + o.side * d * m.s * (2.2 + i * .5), y = y0 + (i - 1.5) * m.s * .22, r = m.s * (.12 + .1 * d);
          ctx.beginPath(); ctx.moveTo(x0 + o.side * d * m.s * .6, y); ctx.lineTo(x - o.side * r, y); ctx.arc(x, y - r, r, Math.PI / 2, Math.PI / 2 + o.side * Math.PI * 1.5, o.side < 0); ctx.stroke(); } } },
    // knock: she leans to the glass and knocks twice from inside (two rings + a soft tick each), «انت فين؟»
    knock: { dur: 2600, start(o) { const f = F(); f.set("curious", 2400); f.shift(0, -.1); o.e = eyes(); o.x = R(.35, .65); o.y = R(.3, .5);
        for (const ms of [600, 950]) at(ms, () => { f.shake && f.shake(); });
        at(2000, () => { f.shift(0, 0); f.look(0, 0, 500); }); },
      draw(o, t, ms) { const x = W * o.x, y = H * o.y;
        for (const k0 of [600, 950]) { const k = (ms - k0) / 900; if (k <= 0 || k >= 1) continue;
          ctx.strokeStyle = `rgba(255,255,255,${.7 * (1 - k)})`; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(x, y, 10 + k * Math.min(W, H) * .12, 0, Math.PI * 2); ctx.stroke();
          glowDot(x, y, 26 * (1 - k), "255,255,255", .5 * (1 - k)); } } },
    // byebye (build 16, he said the first hand «مش متناسق معاها»): a hand in HER light, her eye colour with the same
    // soft glow and lit centre as her eyes, rounded like them, rising beside her eye and waving from the wrist
    byebye: { dur: 3200, start(o) { const f = F(); f.set("happy", 3000); f.bounce(); o.e = eyes(); o.col = herColor(); },
      draw(o, t, ms) { const e = o.e[1], s = Math.max(40, Math.min(e.b * 1.05, H * .2)), inT = ease(t / .18), outT = ease((t - .82) / .18),
          k = inT * (1 - outT), x = Math.min(W - s * .9, e.x + e.a * 1.55), y = e.y + e.b * .55 + (1 - k) * s * .5;
        if (k < .01) return;
        const rot = Math.sin(ms / 170) * .38 * Math.min(1, t / .25), c = o.col;
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(k, k); ctx.globalAlpha = k;
        glowDot(0, -s * .75, s * 1.25, c, .28);
        const g = ctx.createRadialGradient(-s * .1, -s * .9, 0, 0, -s * .7, s * 1.1);
        g.addColorStop(0, `rgb(${mixW(c, .45)})`); g.addColorStop(.55, `rgb(${c})`); g.addColorStop(1, `rgb(${c.split(",").map((v) => Math.round(v * .72)).join(",")})`);
        ctx.fillStyle = g; handPath(s);
        ctx.restore(); } },
    // welcome: he came back to the desk: eyes jump wide, then joy, sparkles round them
    welcome: { dur: 2400, start(o) { const f = F(); f.set("surprised", 450); at(450, () => { f.set("joy", 1800); f.bounce(); at(350, () => f.bounce()); });
        o.e = eyes(); o.p = Array.from({ length: 14 }, (_, i) => ({ d: R(.15, .5), side: i % 2 ? 1 : -1, a: R(0, Math.PI * 2), r: R(1.2, 1.9), s: R(8, 16) })); },
      draw(o, t) { for (const p of o.p) { const k = Math.max(0, (t - p.d) / (1 - p.d)); if (!k) continue; const e = o.e[p.side < 0 ? 0 : 1];
        ctx.fillStyle = `rgba(${GOLD},${bump(k)})`; spark(e.x + Math.cos(p.a) * e.a * p.r, e.y + Math.sin(p.a) * e.b * p.r * .8, p.s * bump(k)); } } },
    // ---- 24.11 (Dec 21 «طور من الحركات و الانيميشن اللي بتعملهم بوشها بالذات للاطفال»): for the children
    // balloons: coloured balloons on strings float up past her eyes
    balloons: { dur: 4200, start(o) { F().set("excited", 2000); F().bounce();
        const C = [PINK, CYAN, GOLD, "140,120,255", "120,230,140", "255,140,80"];
        o.p = Array.from({ length: 9 }, (_, i) => ({ x: W * (.08 + i * .105) + R(-20, 20), d: R(0, .3), r: R(26, 40), c: C[i % C.length], sw: R(0, 6) })); },
      draw(o, t, ms) { for (const p of o.p) { const k = Math.max(0, (t - p.d) / (1 - p.d)); if (!k) continue;
        const y = H + p.r * 2 - k * (H + p.r * 5), x = p.x + Math.sin(ms / 600 + p.sw) * 18;
        ctx.strokeStyle = "rgba(230,230,240,.7)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y + p.r * 1.15);
        ctx.quadraticCurveTo(x + Math.sin(ms / 300 + p.sw) * 10, y + p.r * 2, x, y + p.r * 2.8); ctx.stroke();
        const g = ctx.createRadialGradient(x - p.r * .35, y - p.r * .4, 2, x, y, p.r * 1.2);
        g.addColorStop(0, `rgb(${mixW(p.c, .55)})`); g.addColorStop(1, `rgb(${p.c})`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, p.r * .85, p.r * 1.1, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(x - 5, y + p.r * 1.15); ctx.lineTo(x + 5, y + p.r * 1.15); ctx.lineTo(x, y + p.r * 1.02); ctx.fill(); } } },
    // bubbles: soap bubbles rise and pop
    bubbles: { dur: 4000, start(o) { F().set("pleased", 2500); o.p = Array.from({ length: 16 }, () => ({ x: R(.1, .9) * W, d: R(0, .45), r: R(10, 30), sw: R(0, 6), pop: R(.65, 1) })); },
      draw(o, t, ms) { for (const p of o.p) { const k = Math.max(0, (t - p.d) / (1 - p.d)); if (!k) continue;
        const x = p.x + Math.sin(ms / 500 + p.sw) * 22, y = H - k * H * .95;
        if (k < p.pop) { ctx.strokeStyle = `rgba(${CYAN},.7)`; ctx.fillStyle = `rgba(${mixW(CYAN, .6)},.12)`; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(x, y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.arc(x - p.r * .35, y - p.r * .35, p.r * .18, 0, Math.PI * 2); ctx.fill(); }
        else { const q = Math.min(1, (k - p.pop) / .08); if (q >= 1) continue; ctx.fillStyle = `rgba(${CYAN},${1 - q})`;
          for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx.beginPath(); ctx.arc(x + Math.cos(a) * p.r * (1 + q), y + Math.sin(a) * p.r * (1 + q), 2.5, 0, Math.PI * 2); ctx.fill(); } } } } },
    // tongue: a silly face, her tongue out under her eyes, wiggling
    tongue: { dur: 2600, start(o) { const f = F(); f.set("wink", 2400); f.bounce(); o.e = eyes(); },
      draw(o, t, ms) { const m = mid(o.e), k = bump(Math.min(1, t * 1.15)), w = m.s * .55, h = m.s * .75 * k;
        if (h < 2) return;
        const x = m.x + Math.sin(ms / 120) * m.s * .08, y = m.y + m.s * 1.1;
        ctx.fillStyle = "rgb(255,120,150)"; ctx.beginPath(); ctx.moveTo(x - w / 2, y);
        ctx.lineTo(x - w / 2, y + h - w / 2); ctx.arc(x, y + h - w / 2, w / 2, Math.PI, 0, true); ctx.lineTo(x + w / 2, y); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(200,60,100,.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + h * .7); ctx.stroke();
        ctx.strokeStyle = `rgba(${herColor()},.9)`; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - w * .9, y); ctx.quadraticCurveTo(x, y + 8, x + w * .9, y); ctx.stroke(); } },
    // peekaboo: two hands come over her eyes, then open: «بخ!»
    peekaboo: { dur: 3000, start(o) { const f = F(); o.e = eyes(); o.col = herColor(); at(1500, () => { f.set("surprised", 500); at(500, () => { f.set("joy", 1200); f.bounce(); }); }); },
      draw(o, t) { const cover = t < .5 ? ease(t / .3) : 1 - ease((t - .5) / .2); if (cover < .01) return;
        for (const e of o.e) { const s = Math.max(40, e.b * 1.6), y = e.y + e.b * 1.3 + (1 - cover) * s;
          ctx.save(); ctx.translate(e.x, y); ctx.globalAlpha = cover; ctx.fillStyle = `rgb(${mixW(o.col, .25)})`; handPath(s); ctx.restore(); } } },
    // fireworks: bursts of colour around her
    fireworks: { dur: 3600, start(o) { F().set("excited", 2200); const C = [PINK, CYAN, GOLD, "140,120,255", "120,230,140"];
        o.p = Array.from({ length: 6 }, (_, i) => ({ x: R(.1, .9) * W, y: R(.08, .4) * H, d: i * .12, c: C[i % C.length] })); },
      draw(o, t) { for (const p of o.p) { const k = Math.max(0, (t - p.d) / .45); if (!k || k > 1) continue; const r = ease(k) * Math.min(W, H) * .16;
        ctx.fillStyle = `rgba(${p.c},${1 - k})`;
        for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; ctx.beginPath(); ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r + k * k * 30, 3.5 * (1 - k * .5), 0, Math.PI * 2); ctx.fill(); } } } },
    // rainbow: an arc of colours over her eyes, then it fades
    rainbow: { dur: 3400, start(o) { F().set("happy", 3000); F().bounce(); o.e = eyes(); },
      draw(o, t) { const m = mid(o.e), a = bump(t), R0 = Math.min(W * .45, m.s * 3.2), C = ["255,80,80", "255,160,60", GOLD, "120,230,140", CYAN, "140,120,255"];
        const span = Math.PI * Math.min(1, t * 2.2);
        C.forEach((c, i) => { ctx.strokeStyle = `rgba(${c},${a * .85})`; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(m.x, m.y + m.s * .9, R0 - i * 10, Math.PI, Math.PI + span); ctx.stroke(); }); } },
  };
  X.names = Object.keys(LIB);
  const ALIAS = { yawning: "yawn", hearts: "love", heart: "love", notes: "music", dance: "music", party: "confetti", celebrate: "confetti",
    cold: "shiver", hot: "sweat", star: "stars", night: "stars", sunny: "sun", snowing: "snow", raining: "rain", hide: "peek", blow: "puff", bye: "byebye", wave: "byebye", knock_knock: "knock", hello: "welcome" };

  // ---- the one loop (only while something plays)
  let looping = false;
  function loop(now) {
    looping = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    if (!X.playing.length) { cv.classList.remove("on"); return; }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t1 = Date.now();
    X.playing = X.playing.filter((o) => {
      const ms = t1 - o.at, t = ms / o.def.dur;
      if (t >= 1) { over(o); return false; }
      if (o.def.draw) { try { ctx.save(); o.def.draw(o, t, ms); ctx.restore(); } catch (e) { try { ctx.restore(); } catch (x) {} if (!o.err) { o.err = 1; window.FaridaDiag && FaridaDiag.add("fx " + o.name, e); } over(o); return false; } }
      return true;
    });
    looping = true; requestAnimationFrame(loop);
  }
  /** a move (moves.js) is over, or another one takes its place: her face back as it was */
  function over(o) { try { window.FaridaSfx && FaridaSfx.end(o); } catch (e) { /* its sounds end with it (build 93) */ } if (o.def.end && !o.over) { o.over = 1; try { o.def.end(o); } catch (e) { window.FaridaDiag && FaridaDiag.add("fx " + o.name, e); } } }
  function kick() { if (!looping) { looping = true; X.loops++; requestAnimationFrame(loop); } }

  /** play one by name; opts.tool = Gemini asked for it. false = no such one / not now. */
  X.play = function (name, opts) {
    name = String(name || "").toLowerCase().trim().replace(/[\s-]+/g, "_");
    name = ALIAS[name] || name;
    const def = LIB[name], f = F();
    if (!def || !f || f.stub) return false;
    const UI = window.FaridaUI;
    if (UI && UI.mode !== "face" && !(opts && opts.tool)) return false;   // around her full face only (a screen up: not now)
    X.playing = X.playing.filter((o) => { const go = o.name === name || (def.move && o.def.move); if (go) over(o); return !go; });   // (one move at a time)
    const o = { name: name, def: def, at: Date.now() };
    try { def.start && def.start(o); } catch (e) { window.FaridaDiag && FaridaDiag.add("fx " + name, e); return false; }
    if (def.draw) { X.playing.push(o); cv.classList.add("on"); kick(); }
    try { window.FaridaSfx && FaridaSfx.move(o, opts); } catch (e) { window.FaridaDiag && FaridaDiag.add("sfx " + name, e); }   // build 93: what it shows is heard too (sfx-cues.js)
    X.count++; X.last = { name: name, at: o.at, why: (opts && opts.why) || (opts && opts.tool ? "tool" : "") };
    note(name + (X.last.why ? " (" + X.last.why + ")" : ""));
    return true;
  };
  X.stop = function () { X.playing.forEach(over); X.playing = []; kick(); };
  /** Dec 23: moves.js and its parts draw with the same tools on the same canvas, and add their moves to her library */
  X.kit = { ctx, R, ease, bump, eyes, heart, spark, glowDot, herColor, mixW, handPath, get W() { return W; }, get H() { return H; } };
  X.add = function (name, def) { LIB[name] = def; X.names = Object.keys(LIB); };

  // ---- build 23 (Dec 20 «عايز كل يوم تتعلم من نفسها حركات جديده»): moves she learned by herself. The NAS composes a new
  // one each night from her own building blocks (her expressions, where she looks, a bounce / shake / blink; no sound, no
  // racing eyes) and checks it; here each is played step by step as "l_<name>" and joins her idle life now and then.
  X.learned = [];
  const MOVE_OK = { e: /^[a-z]{2,20}$/ };
  X.learn = function (list) {
    const f = F(), moods = f && f.moods ? f.moods() : [];
    for (const k of Object.keys(LIB)) if (k.indexOf("l_") === 0) delete LIB[k];
    X.learned = [];
    for (const m of (Array.isArray(list) ? list : []).slice(-30)) {
      if (!m || !/^[a-z0-9_]{3,24}$/.test(m.name || "") || !Array.isArray(m.steps) || !m.steps.length) continue;
      const steps = m.steps.slice(0, 8).filter((s) => s && MOVE_OK.e.test(s.e || "") && moods.indexOf(s.e) >= 0 && s.e !== "police" && s.e !== "shush")
        .map((s) => ({ e: s.e, ms: Math.max(200, Math.min(2500, +s.ms || 600)), x: isFinite(+s.x) ? Math.max(-1, Math.min(1, +s.x)) : null, y: isFinite(+s.y) ? Math.max(-1, Math.min(1, +s.y)) : null, b: !!s.b, k: !!s.k, bl: !!s.bl }));
      if (!steps.length) continue;
      const dur = Math.min(8000, steps.reduce((a, s) => a + s.ms, 0)), name = "l_" + m.name;
      LIB[name] = { dur: dur, learned: true, start() {
        let t = 0;
        for (const s of steps) {
          at(t, () => { const g = F(); if (!g) return; g.set(s.e, s.ms + 150); if (s.x != null || s.y != null) g.look(s.x || 0, s.y || 0, s.ms); if (s.b) g.bounce(); if (s.k) g.shake(); if (s.bl) g.blink(); });
          t += s.ms; if (t >= dur) break;
        }
      } };
      X.learned.push({ name: name, title: String(m.title || "").slice(0, 30), when: m.when || "any" });
    }
    X.names = Object.keys(LIB);
    return X.learned.length;
  };
  function loadMoves() {
    try { const c = JSON.parse(localStorage.getItem("fxMoves") || "null"); if (c && c.moves) X.learn(c.moves); } catch (e) {}
    fetch("nas/farida/moves.json", { cache: "no-store" }).then((r) => r.ok ? r.json() : null).then((b) => {
      if (!b || !Array.isArray(b.moves)) return;
      const n = X.learn(b.moves); note("learned moves: " + n);
      try { localStorage.setItem("fxMoves", JSON.stringify({ at: Date.now(), moves: b.moves })); } catch (e) {}
    }).catch(() => {});
  }
  X.loadMoves = loadMoves;
  setTimeout(loadMoves, 30000); setInterval(loadMoves, 6 * 3600000);

  // ---- by themselves: idle life at natural intervals, the weather, a song in the room
  const lastBy = {};
  function quietNow() {
    const T = window.Talk, f = F();
    if (!f || f.stub || (window.Shush && Shush.silent)) return false;
    if (T && T.state && T.state !== "idle") return false;
    if (window.Draw && Draw.busy) return false;
    if (window.Lamp && Lamp.busy) return false;
    if (window.FaridaUI && FaridaUI.mode !== "face") return false;
    return true;
  }
  function weatherPick() {
    const w = window.FaridaUI && FaridaUI.weather, n = w && w.now;
    if (!n || n.t == null) return null;
    const c = +n.code, h = new Date().getHours(), day = h >= 7 && h < 18;
    if ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95) return "rain";
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "snow";
    if (n.t >= 33) return "sweat";
    if (n.t <= 10) return "shiver";
    if (day && c <= 1) return "sun";
    return null;
  }
  function idlePick() {
    const f = F(), h = new Date().getHours(), late = h >= 22 || h < 7;
    if (f.dozing || f.sleeping) return Math.random() < .5 ? "bubble" : late && Math.random() < .5 ? "stars" : null;
    const mv = late ? "" : ownMove(); if (mv) return mv;   // build 78
    const wx = weatherPick();
    if (wx && Date.now() - (lastBy[wx] || 0) > 20 * 60000 && Math.random() < .3) return wx;
    if (X.learned.length && Math.random() < .35) return X.learned[Math.floor(Math.random() * X.learned.length)].name;   // build 23
    const pool = [["yawn", late ? 4 : 1], ["stretch", 1.5], ["look_around", 3], ["wink", 2], ["giggle", 1.5], ["peek", 1.5], ["bounce", 1.5], ["sparkle", 2], ["sneeze", .4], ["surprised", .5]];
    let sum = 0; for (const p of pool) sum += p[1];
    let r = Math.random() * sum; for (const p of pool) { r -= p[1]; if (r <= 0) return p[0]; }
    return "look_around";
  }
  /** build 78: with somebody in front of her she shows one of her moves by herself now and then, more often to a child (no sound; none that scares or cries: moves-say.js merry) */
  function ownMove() {
    const M = window.FaridaMovesSay, P = window.FaridaPals, Fa = window.Faces; if (!M) return "";
    const kid = !!(P && P.near && P.near(15000)), any = kid || !!(Fa && Fa.presentIds && Fa.presentIds().length); if (!any || Math.random() > (kid ? .6 : .2)) return "";
    const n = M.merry ? M.merry() : ""; if (n) M.shown(n); return n;
  }
  let nextIdle = Date.now() + R(45000, 90000);
  setInterval(() => {
    if (!X.idleOn || Date.now() < nextIdle) return;
    nextIdle = Date.now() + R(45000, 150000) * (X.idleScale || 1);   // 24.7: his phone's «anims» (few 2.5×, many .45×)
    if (!quietNow()) return;
    const n = idlePick();
    if (n && X.play(n, { why: "idle" })) lastBy[n] = Date.now();
  }, 1000);

  // a song (or the TV) in the room: the room's sound floor stays well over its quiet level for 25 s → music notes
  // (at most once in 10 min; only while she's quiet and awake)
  let base = null, loudFor = 0, lastMusic = 0;
  setInterval(() => {
    const E = window.Ears;
    if (!E || E.state !== "on" || !isFinite(E.floorDb)) { loudFor = 0; return; }
    base = base == null ? E.floorDb : Math.min(E.floorDb, base + .02);   // the quiet room, creeping up slowly
    loudFor = E.floorDb > base + 12 && E.floorDb > -50 ? loudFor + 1 : 0;
    if (loudFor >= 25 && Date.now() - lastMusic > 10 * 60000 && X.idleOn && quietNow() && !F().dozing && window.Beat && !Beat.on && Beat.song(Beat.last)) {   // (build 163: a song by her beat, never just a loud room: it could be the Quran)
      lastMusic = Date.now(); loudFor = 0; X.play("music", { why: "song in the room" });
    }
  }, 1000);
  X.weatherPick = weatherPick;
})();
