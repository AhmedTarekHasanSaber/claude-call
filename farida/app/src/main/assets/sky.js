// Farida build 24.4 (he said Dec 21: «خلي farida تبقي متاثره بحراره الجو و يبقي الخلفيه عندها فيها effects خفيفه اوي بتدل
// عالجو / ليل نهار شمس قمر هلال سحب رياح تلج مطره رعد برق / و تتاثر بيهم و تغير شكل عيونها لحظه كده و ترجع تاني و التاثيرات
// تفضل فالخلفيه»). The sky behind her eyes, always there and very faint:
//   night: a few twinkling stars and the moon in its real phase for today (a crescent, a half, a full moon);
//   day:   a soft warm sun glow, along its arc between sunrise and sunset;
//   clouds that drift (more with more cover, darker in a storm), fog bands, rain streaks slanted by the wind, snow,
//   wind streaks passing (≥ 20 km/h), a storm's lightning (a faint flash now and then), and the heat or the cold
//   (a warm haze from below when it is hot, a frosty blue edge when it is cold).
// Her eyes react a moment and come back (Face.set with a short time, no sound): when the weather changes, when the
// lightning flashes, and now and then (every 30-45 min) to what is outside. Only on her face, not while she talks,
// draws, the lamp moves or she sleeps (the drawing pauses then too).
// Cheap: one canvas under her eyes, ~12 frames a second when rain / snow / wind / a storm moves (else ~6), device pixels capped at 1, nothing drawn when hidden.
// The weather comes from FaridaUI.weather (the NAS's open-meteo copy); nothing here goes to the internet.
(function () {
  "use strict";
  const Q = location.search;
  const S = window.FaridaSky = { on: !/[?&]nosky\b/.test(Q), scene: null, reacts: 0, flashes: 0, frames: 0, last: null, log: [] };
  const note = (line) => { S.log.push(new Date().toISOString().slice(11, 19) + " " + line); if (S.log.length > 40) S.log.shift(); };
  const F = () => window.Face || null;
  const R = (a, b) => a + Math.random() * (b - a);
  const cv = document.createElement("canvas"); cv.id = "sky"; cv.setAttribute("aria-hidden", "true");
  const ctx = cv.getContext("2d");
  let W = 0, H = 0;
  function resize() { W = innerWidth; H = innerHeight; cv.width = Math.max(1, Math.round(W)); cv.height = Math.max(1, Math.round(H)); seed(); }
  addEventListener("resize", resize);
  if (document.body) document.body.appendChild(cv); else addEventListener("DOMContentLoaded", () => document.body.appendChild(cv));

  // ---- the moon's phase for a date: 0 new, .25 first quarter, .5 full, .75 last quarter (a known new moon + 29.53 d)
  const SYN = 29.530588853, NEW0 = Date.UTC(2000, 0, 6, 18, 14);
  function moonPhase(d) { const p = (((d || new Date()).getTime() - NEW0) / 86400000 / SYN) % 1; return p < 0 ? p + 1 : p; }
  S.moonPhase = moonPhase;
  S.moonName = (p) => (p < .03 || p > .97 ? "new" : p < .22 ? "crescent" : p < .28 ? "first quarter" : p < .47 ? "gibbous" :
    p < .53 ? "full" : p < .72 ? "gibbous" : p < .78 ? "last quarter" : "crescent");

  // ---- the weather → what the sky shows
  const hmMin = (s) => { const m = /^(\d{1,2}):(\d{2})/.exec(s || ""); return m ? +m[1] * 60 + +m[2] : null; };
  function sceneOf(w, now) {
    const n = w && w.now; if (!n || n.t == null) return null;
    const c = +n.code || 0, d0 = (w.days || [])[0] || {};
    const t = now || new Date(), mins = t.getHours() * 60 + t.getMinutes();
    const rise = hmMin(d0.rise), set = hmMin(d0.set);
    const day = rise != null && set != null ? mins >= rise && mins < set : n.day != null ? !!+n.day : mins >= 360 && mins < 1080;
    const sc = { code: c, t: +n.t, wind: +n.wind || 0, day: day, night: !day, cloud: 0, fog: 0, rain: 0, snow: 0, storm: 0,
      hot: +n.t >= 32 ? Math.min(1, (+n.t - 31) / 6) : 0, cold: +n.t <= 12 ? Math.min(1, (13 - +n.t) / 8) : 0,
      sunK: day && rise != null && set != null && set > rise ? (mins - rise) / (set - rise) : .5 };
    if (c === 1) sc.cloud = .25; else if (c === 2) sc.cloud = .5; else if (c === 3) sc.cloud = .85;
    if (c === 45 || c === 48) { sc.fog = 1; sc.cloud = .4; }
    if (c >= 51 && c <= 57) { sc.rain = .3; sc.cloud = .7; }
    if (c >= 61 && c <= 67) { sc.rain = c === 61 ? .45 : c === 63 ? .7 : .95; sc.cloud = .85; }
    if (c >= 80 && c <= 82) { sc.rain = c === 80 ? .5 : .85; sc.cloud = .75; }
    if ((c >= 71 && c <= 77) || c === 85 || c === 86) { sc.snow = c === 71 || c === 85 ? .45 : .85; sc.cloud = .8; }
    if (c >= 95) { sc.storm = 1; sc.rain = Math.max(sc.rain, .8); sc.cloud = 1; }
    sc.windy = sc.wind >= 20 ? Math.min(1, (sc.wind - 15) / 25) : 0;
    sc.kind = sc.storm ? "storm" : sc.snow ? "snow" : sc.rain ? "rain" : sc.fog ? "fog" : sc.cloud >= .7 ? "cloudy" :
      sc.windy >= .4 ? "windy" : sc.day ? "sun" : "night";
    return sc;
  }
  S.sceneOf = sceneOf;

  // ---- the things that move (made once per size, reused)
  let stars = [], clouds = [], drops = [], flakes = [], gusts = [];
  function seed() {
    stars = []; for (let i = 0; i < 46; i++) stars.push({ x: R(0, 1), y: R(0, .62) * R(.4, 1), r: R(.5, 1.5), ph: R(0, 6.3), sp: R(.4, 1.3) });
    clouds = []; for (let i = 0; i < 6; i++) clouds.push({ x: R(-.2, 1.1), y: R(.04, .42), s: R(.7, 1.3), sp: R(.5, 1.2), puffs: puffs() });
    drops = []; for (let i = 0; i < 90; i++) drops.push({ x: R(0, 1.2), y: R(0, 1), l: R(.025, .05), v: R(.9, 1.3) });
    flakes = []; for (let i = 0; i < 70; i++) flakes.push({ x: R(0, 1), y: R(0, 1), r: R(1.4, 3), v: R(.25, .6), ph: R(0, 6.3) });
    gusts = []; for (let i = 0; i < 4; i++) gusts.push({ x: R(-1, 1), y: R(.15, .85), l: R(.18, .34), v: R(.9, 1.4), a: R(.5, 1) });
  }
  function puffs() { const p = []; const n = 4 + Math.floor(R(0, 3)); for (let i = 0; i < n; i++) p.push({ dx: (i - n / 2) * R(.28, .4), dy: R(-.18, .12), r: R(.45, .75) }); return p; }
  resize();

  // the moon, drawn once per phase on its own small canvas (lit half + the terminator's ellipse)
  const moonCv = document.createElement("canvas"); let moonFor = -1;
  function moonImg(p, r) {
    const key = Math.round(p * 200) + "/" + Math.round(r);
    if (moonFor === key) return moonCv;
    moonFor = key; const s = Math.ceil(r * 2 + 4); moonCv.width = moonCv.height = s;
    const m = moonCv.getContext("2d"), c = s / 2; m.clearRect(0, 0, s, s);
    const wax = p < .5, f = (1 - Math.cos(p * 2 * Math.PI)) / 2, ex = r * Math.abs(Math.cos(p * 2 * Math.PI));
    m.fillStyle = "#f7f2de";
    m.beginPath(); m.arc(c, c, r, -Math.PI / 2, Math.PI / 2, !wax); m.closePath(); m.fill();   // the lit half (right while waxing)
    m.beginPath(); m.ellipse(c, c, Math.max(.01, ex), r, 0, 0, 2 * Math.PI);
    if (f > .5) m.fill(); else { m.globalCompositeOperation = "destination-out"; m.fill(); m.globalCompositeOperation = "source-over"; }
    m.globalAlpha = .07; m.beginPath(); m.arc(c, c, r, 0, 2 * Math.PI); m.fill(); m.globalAlpha = 1;   // the dark side, barely
    return moonCv;
  }

  // ---- drawing
  let flashA = 0, nextFlash = 0, lastT = 0;
  function draw(now) {
    const sc = S.scene; ctx.clearRect(0, 0, W, H); if (!sc) return;
    const dt = Math.min(.25, lastT ? (now - lastT) / 1000 : .08); lastT = now;
    const ts = now / 1000, dim = 1 - sc.cloud * .6;
    // the heat or the cold, at the edges
    if (sc.hot) { const g = ctx.createLinearGradient(0, H, 0, H * .55); g.addColorStop(0, `rgba(255,120,40,${.10 * sc.hot})`); g.addColorStop(1, "rgba(255,120,40,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (sc.cold) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .45, W / 2, H / 2, Math.max(W, H) * .75); g.addColorStop(0, "rgba(150,200,255,0)"); g.addColorStop(1, `rgba(150,200,255,${.10 * sc.cold})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (sc.night) {
      for (const s of stars) { const a = (.10 + .12 * (.5 + .5 * Math.sin(ts * s.sp + s.ph))) * dim; ctx.fillStyle = `rgba(223,231,255,${a})`; ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.283); ctx.fill(); }
      const p = moonPhase(), r = Math.min(W, H) * .055;
      if (p > .03 && p < .97) {
        const mx = W * .86, my = H * .17;
        const g = ctx.createRadialGradient(mx, my, r * .8, mx, my, r * 3.2); g.addColorStop(0, `rgba(243,236,210,${.06 * dim})`); g.addColorStop(1, "rgba(243,236,210,0)");
        ctx.fillStyle = g; ctx.fillRect(mx - r * 3.2, my - r * 3.2, r * 6.4, r * 6.4);
        ctx.globalAlpha = .34 * dim; const im = moonImg(p, r); ctx.drawImage(im, mx - im.width / 2, my - im.height / 2); ctx.globalAlpha = 1;
      }
    } else {
      const k = Math.max(0, Math.min(1, sc.sunK)), sx = W * (.08 + .84 * k), sy = H * (.42 - .34 * Math.sin(k * Math.PI));
      const r = Math.min(W, H) * (.5 + .03 * Math.sin(ts * .4)), a = .15 * dim + .03;
      const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, r); g.addColorStop(0, `rgba(255,214,120,${a})`); g.addColorStop(.35, `rgba(255,190,90,${a * .45})`); g.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // clouds
    const nC = Math.round(sc.cloud * clouds.length), drift = (.006 + sc.wind / 4000) * dt;
    for (let i = 0; i < nC; i++) {
      const c = clouds[i]; c.x += drift * c.sp; if (c.x > 1.35) { c.x = -.35; c.y = R(.04, .42); }
      const base = Math.min(W, H) * .16 * c.s, cx = c.x * W, cy = c.y * H;
      const col = sc.storm ? "120,130,150" : sc.night ? "170,180,205" : "225,232,240", a = sc.storm ? .10 : .075;
      for (const q of c.puffs) {
        const x = cx + q.dx * base * 2, y = cy + q.dy * base * 2, rr = q.r * base * 1.6;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rr); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g; ctx.fillRect(x - rr, y - rr, rr * 2, rr * 2);
      }
    }
    if (sc.fog) for (let i = 0; i < 4; i++) {
      const y = H * (.35 + i * .17) + Math.sin(ts * .15 + i) * H * .02, g = ctx.createLinearGradient(0, y - H * .07, 0, y + H * .07);
      g.addColorStop(0, "rgba(200,210,220,0)"); g.addColorStop(.5, "rgba(200,210,220,.07)"); g.addColorStop(1, "rgba(200,210,220,0)"); ctx.fillStyle = g; ctx.fillRect(0, y - H * .07, W, H * .14);
    }
    // rain: slanted by the wind
    if (sc.rain) {
      const n = Math.round(drops.length * sc.rain), slant = .12 + sc.windy * .35;
      ctx.strokeStyle = `rgba(170,200,235,${.11 + .05 * sc.rain})`; ctx.lineWidth = 1.2; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const d = drops[i]; d.y += d.v * dt * 1.1; d.x += d.v * dt * slant * .9; if (d.y > 1.05) { d.y = -.06; d.x = R(-.2, 1.05); }
        const x = d.x * W, y = d.y * H, l = d.l * H; ctx.moveTo(x, y); ctx.lineTo(x + l * slant, y + l);
      }
      ctx.stroke();
    }
    if (sc.snow) {
      const n = Math.round(flakes.length * sc.snow); ctx.fillStyle = "rgba(240,245,255,.3)";
      for (let i = 0; i < n; i++) {
        const f = flakes[i]; f.y += f.v * dt * .18; f.x += (Math.sin(ts * .8 + f.ph) * .02 + sc.windy * .05) * dt; if (f.y > 1.03) { f.y = -.03; f.x = R(0, 1); }
        if (f.x > 1.02) f.x -= 1.04; ctx.beginPath(); ctx.arc(f.x * W, f.y * H, f.r, 0, 6.283); ctx.fill();
      }
    }
    // wind: a few long faint streaks passing
    if (sc.windy) {
      ctx.lineWidth = 1.4; ctx.lineCap = "round";
      for (const g of gusts) {
        g.x += g.v * dt * (.25 + sc.windy * .3); if (g.x > 1.3) { g.x = R(-1.2, -.4); g.y = R(.15, .85); }
        const x0 = g.x * W, y0 = g.y * H, L = g.l * W;
        ctx.strokeStyle = `rgba(200,230,240,${.07 * sc.windy * g.a})`; ctx.beginPath(); ctx.moveTo(x0, y0);
        ctx.bezierCurveTo(x0 + L * .35, y0 - H * .02, x0 + L * .7, y0 + H * .02, x0 + L, y0 - H * .01); ctx.stroke();
      }
    }
    // a storm: lightning now and then (a faint flash, twice), the eyes react to some
    if (sc.storm) {
      if (!nextFlash) nextFlash = now + R(4000, 12000);
      if (now >= nextFlash) { nextFlash = now + R(9000, 26000); flash(); }
    } else nextFlash = 0;
    if (flashA > .002) { ctx.fillStyle = `rgba(225,235,255,${flashA})`; ctx.fillRect(0, 0, W, H); flashA *= Math.pow(.02, dt); }
  }
  function flash() {
    S.flashes++; flashA = .16; setTimeout(() => { flashA = .12; }, 170);
    if (Date.now() - lastFlashReact > 90000) { lastFlashReact = Date.now(); react("lightning"); }
  }
  let lastFlashReact = 0;
  S._flash = (fresh) => { if (fresh) lastFlashReact = 0; flash(); };   // tests: fresh = as if no flash in the last 90 s

  // ---- her eyes react a moment, then back (Face.set with a time: her own face returns by itself)
  const LOOKS = {
    lightning: [["surprised", 900], ["scared", 900]],
    storm: [["worried", 1600], ["scared", 1200]],
    rain: [["sad", 1600], ["curious", 1500]],
    snow: [["awe", 1800], ["excited", 1500]],
    fog: [["confused", 1500], ["suspicious", 1400]],
    cloudy: [["thinking", 1400], ["bored", 1400]],
    windy: [["squint", 1300], ["surprised", 1000]],
    sun: [["pleased", 1700], ["happy", 1500]],
    night: [["awe", 1700], ["pleased", 1500]],
    hot: [["tired", 1800]],
    cold: [["worried", 1500]],
  };
  function canReact() {
    const f = F(); if (!f || f.stub || f.sleeping || f.dozing) return false;
    if (window.FaridaUI && FaridaUI.mode !== "face") return false;
    const T = window.Talk; if (T && T.state && T.state !== "idle") return false;
    if ((window.Draw && Draw.busy) || (window.Lamp && Lamp.busy)) return false;
    if (window.Fx && Fx.playing && Fx.playing.length) return false;
    return true;
  }
  function react(why) {
    const sc = S.scene; if (!sc || !canReact()) return false;
    let key = why === "lightning" ? "lightning" : why === "change" || why === "now" ? sc.kind : why;
    if (why === "now" && (sc.hot || sc.cold) && Math.random() < .5) key = sc.hot ? "hot" : "cold";
    const opts = LOOKS[key] || LOOKS[sc.kind]; if (!opts) return false;
    const moods = F().moods ? F().moods() : [];
    const pick = opts.filter((o) => moods.indexOf(o[0]) >= 0); if (!pick.length) return false;
    const o = pick[Math.floor(Math.random() * pick.length)];
    const f = F(); f.set(o[0], o[1]);
    if (key === "lightning" || key === "night") f.look(key === "night" ? .75 : R(-.6, .6), -.7, 1100);   // up at the flash / the moon
    if (key === "cold") { f.shake(); }
    S.reacts++; S.last = { why: why, key: key, mood: o[0], at: Date.now() }; note("react " + why + " → " + key + " " + o[0]);
    return true;
  }
  S.react = react;

  // ---- the loop: ~12 fps while seen and awake; the weather read every 20 s
  let shown = false;
  function visible() {
    if (!S.on || document.hidden) return false;
    const f = F(); if (f && (f.sleeping)) return false;
    return !!S.scene;
  }
  let raf = 0;
  function frame(now) {
    raf = 0; if (!visible()) { if (shown) { ctx.clearRect(0, 0, W, H); shown = false; } return; }
    shown = true; S.frames++;
    try { draw(now); } catch (e) { S.on = false; window.FaridaDiag && FaridaDiag.add("sky", e); }
  }
  // ~12 fps while something falls or blows, ~5 when the sky only breathes (stars, the sun, slow clouds)
  let tick = 0;
  setInterval(() => {
    const sc = S.scene, busy = sc && (sc.rain || sc.snow || sc.windy || sc.storm || flashA > .002);
    if ((tick++ % (busy ? 1 : 2)) || raf) return; raf = requestAnimationFrame(frame);
  }, 83);

  let lastKind = null, nextNow = Date.now() + R(30, 45) * 60000;
  function update() {
    let sc = null; try { sc = sceneOf(window.FaridaUI && FaridaUI.weather); } catch (e) {}
    S.scene = sc; if (!sc) return;
    document.body && document.body.setAttribute("data-sky", sc.kind);
    if (lastKind !== sc.kind) {
      const was = lastKind; lastKind = sc.kind; note("sky " + (was || "-") + " → " + sc.kind + " " + sc.t + "°");
      if (was) react("change");
    } else if (Date.now() > nextNow) { if (react("now")) nextNow = Date.now() + R(30, 45) * 60000; else nextNow = Date.now() + 60000; }
  }
  S.update = update;
  setTimeout(() => { update(); setTimeout(() => react("change"), 20000); }, 1500);   // the first look outside, after she settles
  setInterval(update, 20000);
})();
