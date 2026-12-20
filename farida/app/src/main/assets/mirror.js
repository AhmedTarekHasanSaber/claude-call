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
    ctx.save(); ctx.translate(e.x, e.y); ctx.scale(-1, 1);
    ctx.globalAlpha = .8 * M.level;
    try { ctx.drawImage(v, -vw / 2, -vh / 2, vw, vh); } catch (x) {}
    ctx.restore();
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
    if (e.side > 0) M.frames++;
  };
})();
