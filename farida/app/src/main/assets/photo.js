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
  /** the picture: the camera's track asked for its full size a moment (then back to 640x480 for her eyes) */
  async function grab() {
    const v = window.Senses && Senses.video, s = v && v.srcObject, tr = s && s.getVideoTracks && s.getVideoTracks()[0];
    if (!v || !tr || v.readyState < 2) throw new Error("no camera");
    let big = false;
    try { await tr.applyConstraints({ width: { ideal: 1920 }, height: { ideal: 1080 } }); big = true; await wait(700); } catch (e) { /* this size, then */ }
    const w = v.videoWidth, h = v.videoHeight, c = document.createElement("canvas");
    c.width = w; c.height = h; c.getContext("2d").drawImage(v, 0, 0, w, h);
    if (big) { try { await tr.applyConstraints({ width: 640, height: 480, frameRate: 15 }); } catch (e) {} }
    return { data: c.toDataURL("image/jpeg", .92), w, h };
  }
  /** «صوريني»: the countdown, the photo, the flash, the Gallery. Returns what she should say. */
  P.take = async function (sec) {
    if (P.busy) return { ok: false, say: "لسه بصوّر" };
    P.busy = true;
    const cd = overlay("countdown");
    try {
      const n = Math.max(1, Math.min(5, +sec || 3));
      for (let i = n; i >= 1; i--) {
        cd.textContent = AR[i]; cd.className = "on";
        try { Face.set(i === 1 ? "focused" : "curious", 900); Face.blink(); Face.chirp && Face.chirp([[700, 700, .07]], .07); } catch (e) {}
        await wait(950);
      }
      cd.className = "";
      const pic = await grab();
      const fl = overlay("flash"); fl.className = "on"; setTimeout(() => { fl.className = ""; }, 380);
      try { Face.set("joy", 1500); Face.bounce(); } catch (e) {}
      let r = "no bridge";
      try { r = NAT && NAT.savePhoto ? String(NAT.savePhoto(pic.data.split(",")[1])) : "no bridge"; } catch (e) { r = "err " + e.message; }
      P.last = { at: Date.now(), w: pic.w, h: pic.h, saved: r };
      if (/^ok/.test(r)) { P.saved++; return { ok: true, say: "اتصورت واتحفظت في المعرض (Gallery) على التابلت", w: pic.w, h: pic.h }; }
      return { ok: false, say: "صورت بس ماعرفتش أحفظها في المعرض" };
    } catch (e) {
      cd.className = "";
      return { ok: false, say: "الكاميرا مش شغالة دلوقتي" };
    } finally { P.busy = false; }
  };
})();
