// Farida's camera tricks (he asked Dec 19: «تعمل حركات زي اقولها صوريني مثلا تقوم واخده صوره و حطاها فال galary»).
// take_photo (a Gemini tool, voice-tablet.js): a 3-2-1 on her screen with her eyes counting along, the front camera's
// picture at its best size, a white flash, and the photo saved to the tablet's Gallery (Pictures/Farida, through the
// native bridge FaridaNative.savePhoto). The photo stays on the tablet: never sent to the NAS or anywhere.
// More tricks later go here (window.Photo), on the same camera stream senses.js opened.
(function () {
  "use strict";
  const NAT = window.FaridaNative || null;
  const P = window.Photo = { busy: false, last: null, saved: 0 };
  const AR = "٠١٢٣٤٥٦٧٨٩";
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  function overlay(id) {
    let el = document.getElementById(id);
    if (!el) { el = document.createElement("div"); el.id = id; document.body.appendChild(el); }
    return el;
  }
  /** the camera's track asked for its full size (during the countdown, so the flash stays short) */
  function track() { const v = window.Senses && Senses.video, s = v && v.srcObject; return { v, tr: s && s.getVideoTracks && s.getVideoTracks()[0] }; }
  async function big() {
    const { v, tr } = track();
    if (!v || !tr || v.readyState < 2) throw new Error("no camera");
    try { await tr.applyConstraints({ width: { ideal: 1920 }, height: { ideal: 1080 } }); return true; } catch (e) { return false; }
  }
  /** the picture now (then back to 640x480 for her eyes) */
  async function grab(wasBig) {
    const { v, tr } = track();
    if (!v || v.readyState < 2) throw new Error("no camera");
    const w = v.videoWidth, h = v.videoHeight, c = document.createElement("canvas");
    c.width = w; c.height = h; c.getContext("2d").drawImage(v, 0, 0, w, h);
    if (wasBig && tr) { try { await tr.applyConstraints({ width: 640, height: 480, frameRate: 15 }); } catch (e) {} }
    return { data: c.toDataURL("image/jpeg", .92), w, h };
  }
  /** build 24.2 (he said Dec 21 «count down من ٣ ارقام بشكل حلو و بعدها تضرب فلاش الشاشه كلها ابيض علي 100% brightness
   *  عشان تنور وشي وهيا بتصور»): a ring that empties each second around a big number that pops in; then the WHOLE screen
   *  pure white at full brightness (the screen is always at 100 %) BEFORE and DURING the picture, so it lights his face;
   *  the camera gets ~0.35 s to see the light, the picture, then the white fades. */
  function countdown() {
    const cd = overlay("countdown");
    if (!cd.querySelector("svg")) cd.innerHTML = '<svg viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="44"/><circle class="arc" cx="50" cy="50" r="44"/></svg><b></b>';
    if (!cd.onclick) { cd.onclick = (e) => { e.stopPropagation(); P.cancel("touch"); }; cd.setAttribute("data-nodbl", "1"); }
    return cd;
  }
  /** Dec 22 (he said «لما تاخد صوره المفروض تطلع الصوره ف frame لمده ٣ ثواني»): the photo she just took, in a white
   *  frame in the middle of her screen for 3 s (in .42 s, out .32 s), then gone. */
  function showShot(data) {
    const el = overlay("shot");
    el.innerHTML = '<div class="pf"><img alt=""></div>';
    el.querySelector("img").src = data;
    const pf = el.querySelector(".pf"); pf.setAttribute("data-nodbl", "1"); pf.addEventListener("click", () => { if (window.FaridaAlbum && P.last && /^ok/.test(P.last.saved)) FaridaAlbum.go({ last: true }, "tap"); });   // build 86: touched = her album, at it
    el.className = ""; void el.offsetWidth; el.className = "in";
    P.shown = (P.shown || 0) + 1;
    clearTimeout(showShot.t); clearTimeout(showShot.t2);
    showShot.t = setTimeout(() => { el.className = "out"; showShot.t2 = setTimeout(() => { el.className = ""; el.innerHTML = ""; }, 340); }, 3000 + 420);
  }
  P.showShot = showShot;
  P.flashes = 0; P.fails = 0; P.lastErr = "";
  /** «صوريني»: the countdown, the photo, the flash, the Gallery. Returns what she should say. A second ask while one is
   *  being taken waits for the same photo (Dec 22: his words and her tool may both ask). */
  P.take = function (sec) {
    if (P.busy && P.current) return P.current;
    P.current = takeNow(sec).finally(() => { P.current = null; });
    return P.current;
  };
  async function takeNow(sec) {
    if (P.busy) return { ok: false, say: "لسه بصوّر" };
    if (window.Senses && Senses.camShut && Senses.camShut()) return { ok: false, say: "الكاميرا بتاعتي مقفولة ومش شايفة: افتحوها من الزرار اللي فوق على الشمال وأنا أصوّر" };
    P.busy = true;
    const cd = countdown(), num = cd.querySelector("b"), fl = overlay("flash");
    try {
      const n = Math.max(1, Math.min(5, +sec || 3));
      const bigP = big().catch(() => false);
      cd.className = "on";
      P.counting = true; P.off = "";
      for (let i = n; i >= 1; i--) {
        num.textContent = AR[i]; num.className = ""; void num.offsetWidth; num.className = "pop";
        cd.classList.remove("tick"); void cd.offsetWidth; cd.classList.add("tick");
        try { Face.set(i === 1 ? "focused" : "curious", 900); Face.blink(); Face.chirp && Face.chirp([[700, 700, .07]], .07); } catch (e) {}
        for (let j = 0; j < 10 && !P.off; j++) await wait(100);
        if (P.off) break;
      }
      P.counting = false; cd.className = "";
      if (P.off) { P.stopped = (P.stopped || 0) + 1; bigP.then((b) => { const { tr } = track(); if (b && tr) tr.applyConstraints({ width: 640, height: 480, frameRate: 15 }).catch(() => {}); }); return { ok: false, off: true, say: "اتلغت، مفيش صورة اتاخدت" }; }   // build 149
      const wasBig = await bigP;
      fl.className = "full";   // the whole screen white, full brightness: his face lit
      try { NAT && NAT.brightness && NAT.brightness(1); } catch (e) {}   // (the screen is always at 100 %: said again)
      P.flashes++;
      await wait(650);   // Dec 22 (he said the flash didn't light his face): the camera gets time to see the white
      let pic;
      try { pic = await grab(wasBig); } finally { setTimeout(() => { fl.className = "fade"; setTimeout(() => { fl.className = ""; }, 500); }, 120); }
      try { Face.set("joy", 1500); Face.bounce(); } catch (e) {}
      let r = "no bridge";
      try { r = NAT && NAT.savePhoto ? String(NAT.savePhoto(pic.data.split(",")[1])) : "no bridge"; } catch (e) { r = "err " + e.message; }
      P.last = { at: Date.now(), w: pic.w, h: pic.h, saved: r };
      try { showShot(pic.data); } catch (e) {}
      if (/^ok/.test(r)) { P.saved++; return { ok: true, say: "اتصورت واتحفظت في المعرض (Gallery) على التابلت في ألبوم Farida", w: pic.w, h: pic.h }; }
      P.fails++; P.lastErr = String(r).replace(/[^A-Za-z]+/g, "-").slice(0, 16);
      try { window.FaridaDiag && FaridaDiag.add("photo", "not saved: " + r); } catch (e) {}
      return { ok: false, say: "صورت بس ماعرفتش أحفظها في المعرض" };
    } catch (e) {
      cd.className = ""; fl.className = "";
      P.fails++; P.lastErr = "camera";
      return { ok: false, say: "الكاميرا مش شغالة دلوقتي" };
    } finally { P.busy = false; P.counting = false; }
  }
  /** build 149 (he said «بتصورني من غير ما اطلب»): the count can be stopped: the ✕ (door.js), a touch on it, «لا / بلاش» */
  P.cancel = (why) => { if (!P.counting || P.off) return false; P.off = why || "touch"; return true; };
  /** heartbeat `ph`: flashes . saved . failed . shown . the last failure (no pictures, no names) */
  P.hb = () => [P.flashes, P.saved, P.fails, P.shown || 0, P.lastErr || "-"].join(".");
})();
