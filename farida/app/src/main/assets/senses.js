// Farida's eyes and ears: the front camera and the mic, read here on the tablet only (nothing leaves the tablet).
// Eyes: tiny frames (64x48) compared with the last one; where things moved is where a person is: she keeps eye contact
// with them (mirrored, like a person facing you; smoothed with a 1-euro filter so she doesn't jitter, a little up
// because the camera sits above her eyes). A sudden big change startles her; a dark, still room puts her to sleep.
// Ears: the mic's loudness against the room's own hum; a sharp sound startles her, a voice near her makes her listen.
(function () {
  "use strict";
  const sense = { cam: "off", mic: "off", motion: 0, near: 0, level: 0, floor: .01, lum: -1, seenAt: 0, video: null, frames: 0 };
  window.Senses = sense;

  // 1-euro filter: smooth when still, quick when moving (Casiez et al. 2012)
  function OneEuro(minCut, beta) {
    let x = null, dx = 0, t0 = 0;
    const alpha = (cut, dt) => 1 / (1 + 1 / (2 * Math.PI * cut * dt));
    return (v, t) => {
      if (x === null) { x = v; t0 = t; return v; }
      const dt = Math.max(.001, (t - t0) / 1000); t0 = t;
      const d = (v - x) / dt; dx += alpha(1, dt) * (d - dx);
      const a = alpha(minCut + beta * Math.abs(dx), dt);
      x += a * (v - x); return x;
    };
  }
  const fx = OneEuro(.8, .6), fy = OneEuro(.8, .6);

  // ---- camera
  const FW = 64, FH = 48;
  const video = document.createElement("video");
  video.muted = true; video.playsInline = true; video.setAttribute("playsinline", "");
  // in the page (1 px, invisible, never display:none): some Android WebViews stop decoding a video that isn't in the
  // document, and then every frame her face models read would be the first one (or black)
  video.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:.01;pointer-events:none;z-index:-1";
  (document.body || document.documentElement).appendChild(video);
  sense.video = video;   // faces.js reads its frames too (640x480: a face across the room still has ~40 px)
  const work = document.createElement("canvas"); work.width = FW; work.height = FH;
  const wctx = work.getContext("2d", { willReadFrequently: true });
  let prev = null, calmSince = performance.now(), lastStartle = 0;

  // 24.14 (Dec 21, he said «فريده المفروض تستعمل دايما الكاميرا الاماميه فقط للتعرف علي الناس و الوشوش مش الخلفيه ابدا»):
  // the FRONT camera only. «facingMode: user» was a wish the WebView may skip, so: ask for it exactly, then check what
  // opened (the track's facingMode, else its name); a back camera is closed at once and the front one opened by its id.
  // Heartbeat `cf` = what is open (front / back / ? unknown) . how many times a back one was refused.
  const FRONT = /front|facing front|user|selfie|أمام/i, BACK = /back|rear|environment|facing back|خلف/i;
  function facing(s) {
    const t = s && s.getVideoTracks()[0]; if (!t) return "?";
    const st = t.getSettings ? t.getSettings() : {};
    if (st.facingMode === "user") return "front";
    if (st.facingMode === "environment") return "back";
    return BACK.test(t.label || "") ? "back" : FRONT.test(t.label || "") ? "front" : "?";
  }
  const stop = (s) => { try { s.getTracks().forEach((t) => t.stop()); } catch (e) {} };
  async function frontStream() {
    const want = { width: 640, height: 480, frameRate: 15 };
    let s = null;
    try { s = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: { exact: "user" } }, want), audio: false }); }
    catch (e) { if (behind()) throw e; s = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ facingMode: "user" }, want), audio: false }); }
    if (facing(s) !== "back") return s;
    sense.backRefused++;
    const all = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput");
    const cur = s.getVideoTracks()[0].getSettings().deviceId;
    const front = all.find((d) => FRONT.test(d.label || "") && !BACK.test(d.label || "")) || all.find((d) => d.deviceId !== cur && !BACK.test(d.label || ""));
    stop(s);
    if (!front) throw Object.assign(new Error("no front camera"), { name: "NoFront" });
    s = await navigator.mediaDevices.getUserMedia({ video: Object.assign({ deviceId: { exact: front.deviceId } }, want), audio: false });
    if (facing(s) === "back") { stop(s); throw Object.assign(new Error("only the back camera opened"), { name: "BackOnly" }); }
    return s;
  }
  sense.backRefused = 0; sense.facing = "-";
  sense._front = frontStream; sense._facing = facing;   // for the tests
  // Jan 2, 2027: on a person's phone, out of sight (the home button, another app, the screen off) = no camera, and it isn't asked for there. Android refuses it to an app that isn't in front, and the engine of
  // Android 14's pages (113) falls at that refusal, her whole app with it (twice on the test phone, each time 14 s after the home button: the camera Android had taken away was asked for again at once)
  const behind = () => !!(document.hidden && window.FaridaKid && FaridaKid.on);
  const under = window.FaridaScreen && (FaridaScreen.away || FaridaScreen.meet);   // (her page loaded again under another app, or in a meeting: not even opened)
  // Dec 31 (he said «عايزك تضيف لي فوق مع الزراير … واحد كمان للاكسسنج بتاع الكاميرا، بحيث لو قفلته فريده ما تقدرش تشوف الكاميرا»): her camera closed by hand (car-controls.js, his phone's cam_off):
  // really closed, not only unused; kept over a restart; nothing opens it again but the button or his phone
  const CAM_KEY = "faridaCamOff"; let shut = false; try { shut = localStorage.getItem(CAM_KEY) === "1"; } catch (e) {}
  const his = () => !!(window.FaridaKid && FaridaKid.no && FaridaKid.no("face"));   // (his switch for this phone)
  sense.camShut = () => shut || his(); sense.camHis = his;
  sense.shut = (off, by) => {
    off = !!off; if (sense.cam === "car" || (!off && his())) return false; if (off === shut) return true; shut = off;
    try { if (off) localStorage.setItem(CAM_KEY, "1"); else localStorage.removeItem(CAM_KEY); } catch (e) {}
    clearTimeout(againT); const s = video.srcObject; video.srcObject = null; if (s) stop(s); prev = null; sense.motion = sense.near = 0; sense.lum = -1; sense.rgb = null; sense.rgbAt = 0;
    if (off) { sense.cam = "shut"; try { if (window.Faces && Faces.nobody) Faces.nobody(); } catch (e) {} } else { sense.backAt = Date.now(); calmSince = performance.now(); if (!resting && !opening) { sense.cam = "off"; startCamera(); } }
    sense.shutBy = by || "a tap";
    return true;
  };
  let looking = 0, cover = !!under, resting = cover || behind(), opening = false, againT = 0; if (resting) sense.cam = "rest";
  async function startCamera() {
    if (window.FaridaKid && FaridaKid.no && FaridaKid.no("face")) { sense.cam = "closed"; return; }   // Dec 30: his switch for this phone
    if (shut) { sense.cam = "shut"; return; }
    clearTimeout(againT); if (resting || opening || sense.cam === "on") return;
    opening = true;
    try {
      const s = await frontStream();
      if (resting || shut) { stop(s); return; }
      sense.facing = facing(s);
      video.srcObject = s; await video.play(); if (resting || shut) { stop(s); video.srcObject = null; return; } sense.cam = "on";
      const tr = s.getVideoTracks()[0]; if (tr) tr.addEventListener("ended", () => { if (video.srcObject === s && sense.cam === "on") { sense.cam = "no (ended)"; startCamera(); } });   // build 133: Android took it away: opened again
      if (!looking) looking = setInterval(look, 120);
    } catch (e) { if (!resting && !shut) { sense.cam = "no (" + (e.name || e) + ")"; againT = setTimeout(startCamera, Date.now() - sense.backAt < 20000 ? 2000 : 30000); } }
    finally { opening = false; if (shut) sense.cam = "shut"; else if (resting) sense.cam = "rest"; else if (sense.cam === "rest" || sense.cam === "shut" || sense.cam === "off") startCamera(); }
  }
  /** build 84: another app is in front of her: the camera is closed for real (Plex and the others get the tablet to themselves), and open again when she is back */
  sense.backAt = 0; if (window.FaridaScreen && FaridaScreen.app) FaridaScreen.app((id) => sense.rest(!!id));
  sense.rest = (on) => { cover = !!on; settle(); };
  document.addEventListener("visibilitychange", () => settle());
  function settle() {
    const on = cover || behind(); if (sense.cam === "car" || on === resting) return; resting = on;
    if (on) { clearTimeout(againT); const s = video.srcObject; video.srcObject = null; if (s) stop(s); prev = null; sense.motion = sense.near = 0; if (!opening) sense.cam = shut ? "shut" : "rest"; }
    else { sense.backAt = Date.now(); calmSince = performance.now(); if (!opening) { sense.cam = "off"; startCamera(); } }
  }

  /** build 133 (Dec 26, 21:35: the screen came on after half an hour and her picture was black, so his face was nobody's): the camera is closed and opened again, once in 20 s at most */
  sense.again = () => {
    const t = Date.now(); if (sense.cam === "car" || resting || shut || opening || t - (sense.againAt || 0) < 20000 || window.FaridaAsleep) return false; sense.againAt = t; sense.reopens = (sense.reopens || 0) + 1;
    clearTimeout(againT); const s = video.srcObject; video.srcObject = null; if (s) stop(s); prev = null; sense.cam = "off"; startCamera(); return true;
  };
  // the same by itself: a picture quite black for 20 s in a room with light (the tablet's own sensor says so), once in ten minutes
  let blackAt = 0, blackTry = 0;
  setInterval(() => {
    const t = Date.now(), R = window.Room; if (sense.cam !== "on" || document.hidden || window.FaridaAsleep || !(sense.lum >= 0 && sense.lum < 3) || t - (sense.rgbAt || 0) > 3000 || !(R && R.lux >= 5)) { blackAt = 0; return; }
    if (!blackAt) blackAt = t; else if (t - blackAt > 20000 && t - blackTry > 600000) { blackTry = t; blackAt = 0; if (window.FaridaDiag && FaridaDiag.add) FaridaDiag.add("camera", "black in a lit room: opened again"); sense.again(); }
  }, 5000);
  function look() {
    if (video.readyState < 2 || window.FaridaAsleep) return;   // 22.5: asleep: no eyes
    wctx.drawImage(video, 0, 0, FW, FH); sense.frames++;
    const px = sense.rgb = wctx.getImageData(0, 0, FW, FH).data, g = new Uint8Array(FW * FH);
    let lum = 0;
    for (let i = 0, j = 0; i < g.length; i++, j += 4) { g[i] = (px[j] * 3 + px[j + 1] * 6 + px[j + 2]) / 10; lum += g[i]; }
    lum /= g.length; sense.lum = lum; sense.rgbAt = Date.now();   // (rgb: her small picture, for the colours' game: game-hunt.js)
    if (prev) {
      let n = 0, sx = 0, sy = 0;
      for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
        const i = y * FW + x;
        if (Math.abs(g[i] - prev[i]) > 28) { n++; sx += x; sy += y; }
      }
      const frac = n / g.length, now = performance.now();
      sense.motion = frac; sense.near = sense.near * .85 + frac * .15;
      if (frac > .55 && lum > 20 && now - lastStartle > 8000) {     // the whole picture changed at once: a light, a jump
        lastStartle = now; if (!Face.sleeping) Face.react("startle"); Face.seen();
      } else if (frac > .012 && n > 25) {                            // someone moving: that's where they are
        const mx = sx / n / FW, my = sy / n / FH;
        Face.attend(fx(-(mx * 2 - 1) * .9, now), fy((my * 2 - 1) * .7 - .18, now));   // mirrored; a bit up (camera above)
        sense.seenAt = now;
        if (frac > .03) { Face.seen(); calmSince = now; }
      }
      if (lum < 8 && !Face.sleeping && now - calmSince > 20000) Face.set("asleep");   // room dark and still: sleep
    }
    prev = g; if (sense.watch) try { sense.watch(g, performance.now(), lum); } catch (e) { sense.watch = null; if (window.FaridaDiag && FaridaDiag.add) FaridaDiag.add("watch", e); }   // build 97: hide and seek (seek.js)
  }

  // ---- mic: the loudness against the room's hum. Farida 2: ears.js holds the one mic; its frames come here (every
  //      60 ms) with the same startle / listening rules, so the page never opens two mics
  let loudSince = 0, lastLoud = 0;
  function hear(rms) {
    const now = performance.now();
    sense.level = rms;
    sense.floor = rms < sense.floor ? sense.floor * .9 + rms * .1 : sense.floor * .999 + rms * .001;   // the room's hum
    const over = rms / Math.max(sense.floor, .002);
    if (over > 9 && rms > .12 && now - lastLoud > 4000) {        // a bang, a clap, a door
      lastLoud = now; Face.seen(); Face.react("startle");
    } else if (over > 3.2 && rms > .02) {                         // someone talking near her
      if (!loudSince) loudSince = now;
      // a voice alone no longer makes her look «listening» (Dec 19: «listening» = she heard her NAME, talk.js decides)
      if (now - loudSince > 600) { Face.seen(); if (!window.Talk && (Face.expression === "neutral" || Face.expression === "bored")) Face.set("listening", 1500); }
    } else loudSince = 0;
  }
  function earsMic() {
    sense.mic = "ears";
    let sq = 0, k = 0;
    Ears.on("frame", () => {
      sq += Ears.level * Ears.level; k++;
      if (k === 3) { hear(Math.sqrt(sq / 3)); sq = 0; k = 0; }
      sense.mic = Ears.state === "on" ? "on" : Ears.state;
    });
  }
  async function startMic() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const src = ac.createMediaStreamSource(s), an = ac.createAnalyser();
      an.fftSize = 1024; src.connect(an);
      const buf = new Float32Array(an.fftSize);
      sense.mic = "on";
      let loudSince = 0, lastLoud = 0;
      setInterval(() => {
        if (ac.state === "suspended") ac.resume();
        an.getFloatTimeDomainData(buf);
        let sum = 0; for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        const rms = Math.sqrt(sum / buf.length), now = performance.now();
        sense.level = rms;
        sense.floor = rms < sense.floor ? sense.floor * .9 + rms * .1 : sense.floor * .999 + rms * .001;   // the room's hum
        const over = rms / Math.max(sense.floor, .002);
        if (over > 9 && rms > .12 && now - lastLoud > 4000) {        // a bang, a clap, a door
          lastLoud = now; Face.seen(); Face.react("startle");
        } else if (over > 3.2 && rms > .02) {                         // someone talking near her
          if (!loudSince) loudSince = now;
          if (now - loudSince > 600) { Face.seen(); if (Face.expression === "neutral" || Face.expression === "bored") Face.set("listening", 1500); }
        } else loudSince = 0;
      }, 60);
    } catch (e) { sense.mic = "no (" + (e.name || e) + ")"; setTimeout(startMic, 30000); }
  }

  // what she senses, shown when the hidden corner is tapped five times
  setInterval(() => {
    if (!window.showSenses) return;
    const v = window.FaridaNative ? FaridaNative.version() : "web", own = window.FaridaNative && FaridaNative.owner() ? " · owner" : "";
    const fc = window.Faces ? Faces.counts() : null, fs = window.Faces ? Faces.S : null;
    const faces = fc ? ` · faces ${Faces.state} ${fc.people} known${fc.owner ? " +owner" : ""}, ${fc.here} here (${fc.known} known)${fs.ms ? ` ${fs.ms.det}/${fs.ms.all} ms` : ""}` : "";
    Face.status(`Farida ${v}${own} · camera ${sense.cam} · mic ${sense.mic}${faces}\nmotion ${(sense.motion * 100).toFixed(1)}% · light ${sense.lum.toFixed(0)} · sound ${sense.level.toFixed(3)} (room ${sense.floor.toFixed(3)}) · ${Face.expression}`);
  }, 300);

  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) { if (window.FaridaCar && FaridaCar.on) sense.cam = "car"; else startCamera(); if (window.Ears) earsMic(); else startMic(); }
  else { sense.cam = sense.mic = "not on this page"; }
})();
