// mirror.js: he shows in HER EYES while she works out who someone is (build 15; he said Dec 20 «بدل ماتفتح الكاميرا ف
// window ممكن تخلي صورتي تنعكس فعنيها فابقي عارف انها شيفاني»). Instead of the camera in a small window (#campeek), the
// front camera's picture, mirrored like a reflection, is painted INSIDE each eye's own shape by face.js (so it follows her
// lids, blinks and moods), tinted by her eye colour; while his phone asked her to learn his face («عرّفها عليّا») each eye
// gets a soft gold ring too. The picture never leaves the tablet and no <video> element is put on the page (Huawei's
// WebView drew a hidden one as a black box over her eye).
(function () {
  "use strict";
  const M = window.EyeMirror = { on: false, gold: false, level: 0, frames: 0 };
  let last = 0;
  /** show (true) / hide (false) the reflection; gold = she is learning his face */
  M.show = function (on, gold) { M.on = !!on; M.gold = !!on && !!gold; };
  // 24.15 (Dec 21, he said: «ولما تيجي تتعرف علي وش حد لازم تطلع عدسه كده كانها محقق و بتبص علي وش اللي بتتعرف عليه»):
  // while she works out who someone is, one eye becomes a detective's magnifying glass: a rim and a handle around it,
  // the face zoomed inside (M.box: the face, 0..1 of the camera's picture), moving over it as if searching, a light
  // sweeping down; when she knows them (M.found) the rim flashes gold once. Drawn on her eye only (nothing leaves).
  M.box = null; M.lens = 0; M.lensN = 0; let foundAt = 0;
  M.found = function () { foundAt = performance.now(); };
  /** face.js, once per frame per eye after the eye is filled: ctx in CSS px, path = the eye's own shape, col = her colour */
  M.paint = function (ctx, e, path, col) {
    if (e.side < 0) {
      const now = performance.now(), dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
      M.level += ((M.on ? 1 : 0) - M.level) * (1 - Math.exp(-dt * 7));
      if (!M.on && M.level < .02) M.level = 0;
    }
    if (M.level < .02) return;
    const v = window.Senses && Senses.video;
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    const w = e.a * 2, h = e.b * 2;
    if (!(w > 6) || !(h > 6)) return;
    ctx.save(); ctx.clip(path);
    // cover the eye with the picture, mirrored, a little bigger than the eye
    const k = Math.max(w / v.videoWidth, h / v.videoHeight) * 1.1, vw = v.videoWidth * k, vh = v.videoHeight * k;
    const lens = e.side > 0 && M.box && M.box.w > 0, t = performance.now() / 1000;
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(-1, 1);
    ctx.globalAlpha = .8 * M.level;
    if (lens) {   // the face, zoomed, the glass drifting over it (eyes, nose, mouth) like a detective searching
      const b = M.box, side = Math.max(b.w * v.videoWidth, b.h * v.videoHeight) * 1.25;
      const cx = (b.x + b.w / 2) * v.videoWidth + Math.sin(t * 1.7) * side * .12, cy = (b.y + b.h / 2) * v.videoHeight + Math.sin(t * 1.1 + 1) * side * .1;
      const kk = Math.max(w, h) * 1.15 / side;
      try { ctx.drawImage(v, cx - side / 2, cy - side / 2, side, side, -side * kk / 2, -side * kk / 2, side * kk, side * kk); } catch (x) {}
    } else { try { ctx.drawImage(v, -vw / 2, -vh / 2, vw, vh); } catch (x) {} }
    ctx.restore();
    if (lens) {   // the light sweeping down the glass
      const y = e.y - e.b + ((t * .6) % 1) * e.b * 2, g2 = ctx.createLinearGradient(0, y - e.b * .18, 0, y + e.b * .18);
      g2.addColorStop(0, "rgba(255,240,200,0)"); g2.addColorStop(.5, "rgba(255,240,200,.35)"); g2.addColorStop(1, "rgba(255,240,200,0)");
      ctx.globalAlpha = M.level; ctx.fillStyle = g2; ctx.fillRect(e.x - e.a, y - e.b * .18, e.a * 2, e.b * .36);
    }
    // her own colour over it (a glassy tint) and a light along the top: it reads as her eye, not a screen
    ctx.globalAlpha = .34 * M.level; ctx.fillStyle = "rgb(" + col.map((c) => Math.round(c)).join(",") + ")"; ctx.fill(path);
    const gr = ctx.createLinearGradient(0, e.y - e.b, 0, e.y);
    gr.addColorStop(0, "rgba(255,255,255,.32)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = M.level; ctx.fillStyle = gr; ctx.fill(path);
    ctx.restore();
    if (M.gold) {
      ctx.save(); ctx.globalAlpha = M.level; ctx.lineWidth = Math.max(3, e.a * .05); ctx.strokeStyle = "rgba(255,210,90,.95)";
      ctx.shadowColor = "rgba(255,210,90,.6)"; ctx.shadowBlur = e.a * .15; ctx.stroke(path); ctx.restore();
    }
    if (e.side > 0 && M.box && M.box.w > 0) {   // the magnifying glass: rim + handle, around this eye
      const r = Math.max(e.a, e.b) * 1.12, sw = Math.sin(performance.now() / 1000 * 1.4) * .08, fl = Math.max(0, 1 - (performance.now() - foundAt) / 900);
      ctx.save(); ctx.globalAlpha = M.level; ctx.translate(e.x, e.y); ctx.rotate(sw);
      const ang = Math.PI / 4, hx = Math.cos(ang) * r, hy = Math.sin(ang) * r;
      ctx.lineCap = "round"; ctx.strokeStyle = "#5a3a1e"; ctx.lineWidth = r * .26;
      ctx.beginPath(); ctx.moveTo(hx * 1.04, hy * 1.04); ctx.lineTo(hx * 1.95, hy * 1.95); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.25)"; ctx.lineWidth = r * .07;
      ctx.beginPath(); ctx.moveTo(hx * 1.1 - r * .05, hy * 1.1); ctx.lineTo(hx * 1.85 - r * .05, hy * 1.85); ctx.stroke();
      ctx.lineWidth = r * .14; ctx.strokeStyle = fl > 0 ? "rgba(255," + Math.round(200 + 55 * fl) + ",90,1)" : "#b8862f";
      ctx.shadowColor = "rgba(255,210,90," + (.35 + .5 * fl) + ")"; ctx.shadowBlur = r * (.15 + .4 * fl);
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.shadowBlur = 0; ctx.strokeStyle = "rgba(255,255,255,.45)"; ctx.lineWidth = r * .05;
      ctx.beginPath(); ctx.arc(0, 0, r * .82, Math.PI * 1.1, Math.PI * 1.45); ctx.stroke();
      ctx.restore();
      M.lensN++;
    }
    if (e.side > 0) M.frames++;
  };
})();
