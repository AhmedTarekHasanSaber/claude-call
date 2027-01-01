// Tailscale inside Farida (Dec 19: the tablet goes out of the house with him). Her own node «farida-tablet» needs one
// login, with nothing typed on the tablet and no secret in a chat: while her Tailscale says NeedsLogin with a login
// page, a small QR of that page sits in the corner of her screen; he scans it with his phone and signs in there. Once it
// has run, the QR never comes back (localStorage tsOk). The state comes from MainActivity (window.onTs every few
// seconds) and FaridaNative.tsState() at start. The QR is drawn here (vendor/qrcode.js, Kazuhiko Arase, MIT).
(function () {
  "use strict";
  const LINE = "امسح الكود ده من موبايلك عشان أفضل معاك برا البيت";
  let box = null, url = "", needAt = 0, small = false;

  function svg(u) {
    const q = qrcode(0, "M"); q.addData(u); q.make();
    const n = q.getModuleCount(), m = 2;
    let d = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges" aria-label="QR"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }

  // Jan 1, 2027, 22:44 (he put her on a new device out of the house's reach: «المفروض يطلع QR code كبير الاول يربطه ب tailscale عشان يشتغل حتي لو بره البيت»): a device that never joined shows it BIG first. A person's
  // phone has it as the first step of its link card (kid.js); his car shows it here, over her face, till it is scanned or «بعدين»
  const first = () => { try { return !localStorage.getItem("tsOk"); } catch (e) { return false; } };
  function show(u) {
    if (document.getElementById("kidLink")) return;   // (her link card shows its own)
    if (u === url && box) return;
    if (!box) {
      box = document.createElement("div"); box.id = "tsqr"; box.setAttribute("dir", "rtl");
      box.innerHTML = '<div class="qr"></div><p></p>';
      box.querySelector("p").textContent = LINE;
      if (!small && first() && window.FaridaCar && FaridaCar.on) {
        box.className = "big"; box.querySelector("p").textContent = "امسح الكود ده بكاميرا موبايلك، وسجّل دخول بحساب Tailscale بتاعك. بعدها فريدة توصل للبيت من أي مكان";
        const b = document.createElement("button"); b.textContent = "بعدين"; b.addEventListener("click", (e) => { e.stopPropagation(); small = true; const w = url; hide(); setTimeout(() => show(w), 600); }); box.appendChild(b);
      }
      document.body.appendChild(box);
    }
    try { box.querySelector(".qr").innerHTML = svg(u); } catch (e) { return; }
    url = u;
    requestAnimationFrame(() => box && box.classList.add("on"));
  }

  function hide() {
    url = "";
    if (box) { const b = box; box = null; b.classList.remove("on"); setTimeout(() => b.remove(), 500); }
  }

  window.onTs = function (raw) {
    let s;
    try { s = typeof raw === "string" ? JSON.parse(raw) : (raw || {}); } catch (e) { return; }
    if (s.state === "Running") { try { localStorage.setItem("tsOk", "1"); } catch (e) {} hide(); return; }
    let done = false; try { done = !!localStorage.getItem("tsOk"); } catch (e) {}
    // Jan 1, 2027 (his car: «فريدة عربية مبقتش تسمعني تماما», the house never saw the box): out of the house her Tailscale is her only way home; signed out again
    // (its node removed or expired) she was left deaf and silent, the QR kept away for good by the first login. In the car (no Wi-Fi of the house there) a login asked for 20 s in a row shows it again.
    if (done && s.state === "NeedsLogin" && (window.FaridaCar && FaridaCar.on || window.FaridaKid && FaridaKid.on)) { if (!needAt) needAt = Date.now(); if (Date.now() - needAt > 20000) done = false; } else needAt = 0;
    if (done) { hide(); return; }
    if (s.state === "NeedsLogin" && typeof s.url === "string" && /^https:\/\/[^\s"<>]{6,300}$/.test(s.url)) show(s.url);
    else if (s.state === "Broken" || s.state === "Stopped") hide();   // (a passing «Starting»: a slow answer, keep it)
  };
  window.TsLogin = { svg, get big() { return !!box && box.classList.contains("big"); }, get shown() { return !!box; }, get url() { return url; } };

  try { if (window.FaridaNative && FaridaNative.tsState) window.onTs(FaridaNative.tsState()); } catch (e) {}
})();
