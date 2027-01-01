// «فريدة كار»'s own buttons on the car's screen (he said Dec 26: «عايز يبقى في على الشاشه زرار … تيرن اوف للابلكيشن … زرار يعمل ميوت وزرار يقفل الميكروفون»):
// three round buttons in the top corner: her sound (Shush: silent = no sound, she still hears and writes), the mic (Talk.micMute: nothing heard)
// and OFF (FaridaNative.quit: her app closes till he taps her icon, the box restarts or an update comes). OFF takes two taps (the first one
// asks «دوس تاني للقفل» for 3 s): a bump on the road never closes her. The same by voice: car_quiet, car_mic, car_off (car-tools.js).
// Build 138: the same three on the tablet too (he said Dec 26: «ونفس الزراير اللي انت معاملها لي على فريدة كار فوق على الشمال اعملها لي برضو على التابلت»):
// on her face's screen only, away in a game, a song, a meeting and on every other screen, like the small icons there. The children tap twice: there a
// Dec 31: a fourth one there, her camera (Senses.shut: closed for real, she sees nobody), with a crossed sign while it is closed. Not in the car (no camera there).
// second tap sooner than .7 s after the first is the same touch and closes nothing. ES5.
(function () {
  "use strict";
  var W = window, D = document;
  var IC = {
    power: '<path d="M120,128V48a8,8,0,0,1,16,0v80a8,8,0,0,1-16,0Zm67.69-81.66a8,8,0,1,0-8.69,13.43C202.07,74.84,216,99.65,216,128a88,88,0,0,1-176,0c0-28.35,13.93-53.16,37-68.23a8,8,0,1,0-8.69-13.43C39.11,64.53,24,95.21,24,128a104,104,0,0,0,208,0C232,95.21,216.89,64.53,187.69,46.34Z"/>',
    mic: '<path d="M80,128V64a48,48,0,0,1,96,0v64a48,48,0,0,1-96,0Zm128,0a8,8,0,0,0-16,0,64,64,0,0,1-128,0,8,8,0,0,0-16,0,80.11,80.11,0,0,0,72,79.6V240a8,8,0,0,0,16,0V207.6A80.11,80.11,0,0,0,208,128Z"/>',
    sound: '<path d="M160,32.25V223.69a8.29,8.29,0,0,1-3.91,7.18,8,8,0,0,1-9-.56l-65.57-51A4,4,0,0,1,80,175.94V80.06a4,4,0,0,1,1.55-3.15l65.57-51a8,8,0,0,1,10,.16A8.27,8.27,0,0,1,160,32.25ZM60,80H32A16,16,0,0,0,16,96v64a16,16,0,0,0,16,16H60a4,4,0,0,0,4-4V84A4,4,0,0,0,60,80Zm126.77,20.84a8,8,0,0,0-.72,11.3,24,24,0,0,1,0,31.72,8,8,0,1,0,12,10.58,40,40,0,0,0,0-52.88A8,8,0,0,0,186.74,100.84Zm40.89-26.17a8,8,0,1,0-11.92,10.66,64,64,0,0,1,0,85.34,8,8,0,1,0,11.92,10.66,80,80,0,0,0,0-106.66Z"/>'
  };
  function svg(k) { var p = (W.PH && W.PH[k]) || IC[k] || ""; return '<svg viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">' + p + "</svg>"; }
  var C = W.FaridaCarControls = { box: null, armedAt: 0 };

  C.silent = function () { return !!(W.Shush && Shush.silent); };
  C.micOff = function () { return !!(W.Talk && Talk.micShut && Talk.micShut()); };
  C.setSilent = function (on, by) { if (!W.Shush) return false; if (on) Shush.on(by || "car button"); else Shush.off(by || "car button"); C.draw(); return true; };
  C.setMic = function (off, by) { if (!(W.Talk && Talk.micMute)) return false; Talk.micMute(!!off, false, by || "car button"); C.draw(); return true; };
  C.camOff = function () { return !!(W.Senses && Senses.camShut && Senses.camShut()); };
  C.setCam = function (off, by) {
    if (!(W.Senses && Senses.shut)) return false; var ok = Senses.shut(!!off, by || "his button"); C.draw(); return ok;
  };
  C.off = function () {
    if (C.tab && W.FaridaUI && FaridaUI.quitNow) { FaridaUI.quitNow("his button"); return true; }   // the tablet: her eyes close first, and open again if it couldn't
    var N = W.FaridaNative; if (!(N && typeof N.quit === "function")) return false;
    try { N.quit(); return true; } catch (e) { return false; }
  };

  var tipT = 0;
  C.tip = function (t) { var b = C.box; if (!b) return; b.querySelector(".tip").textContent = t; tipT = Date.now(); };
  C.draw = function () {
    var b = C.box; if (!b) return;
    var s = C.silent(), m = C.micOff(), v = b.querySelector(".cam"), c = !!v && C.camOff(), armed = Date.now() - C.armedAt < 3000;
    var now = [s, m, c, armed, Date.now() - tipT > 4000, b.querySelector(".tip").textContent].join(); if (C.drawn === now) return; C.drawn = now;   // (182: the same buttons were written again every second and a half)
    b.querySelector(".snd").innerHTML = svg(s ? "speaker-slash" : "sound"); b.querySelector(".snd").classList.toggle("off", s);
    b.querySelector(".snd").setAttribute("aria-label", s ? "رجّعي الصوت" : "اسكتي");
    b.querySelector(".mic").innerHTML = svg(m ? "microphone-slash" : "mic"); b.querySelector(".mic").classList.toggle("off", m);
    b.querySelector(".mic").setAttribute("aria-label", m ? "افتحي المايك" : "اقفلي المايك");
    if (v && v._c !== c) { v._c = c; v.innerHTML = svg(c ? "webcam-slash" : "webcam"); v.classList.toggle("off", c); v.setAttribute("aria-label", c ? "افتحي الكاميرا" : "اقفلي الكاميرا"); }
    b.querySelector(".pwr").classList.toggle("armed", armed); b.classList.toggle("lit", s || m || c || armed);
    if (armed) b.querySelector(".tip").textContent = "دوس تاني للقفل"; else if (Date.now() - tipT > 4000) b.querySelector(".tip").textContent = "";
  };

  function build() {
    if (C.box || !D.body) return;
    var car = C.car = !!(W.FaridaCar && FaridaCar.on); C.tab = !car;
    var st = D.createElement("style");
    var TAB = "#carctl.tab{top:12px;left:12px;z-index:6;opacity:0;pointer-events:none;transition:opacity .32s cubic-bezier(.5,0,.75,0)}body.face #carctl.tab{opacity:.62;pointer-events:auto;transition:opacity .42s cubic-bezier(.22,1,.36,1)}body.face #carctl.tab.lit{opacity:1}" +
      "body.gaming #carctl.tab,body.singing #carctl.tab,body.meet #carctl.tab{opacity:0!important;pointer-events:none!important}";
    var BOTH = "#carctl{position:fixed;top:10px;left:10px;z-index:60;display:flex;gap:10px;align-items:center;direction:ltr}" +
      "#carctl button{width:52px;height:52px;border-radius:50%;border:1px solid rgba(255,255,255,.18);background:rgba(20,22,30,.72);color:#e8ecf2;display:flex;align-items:center;justify-content:center;padding:0;transition:background .42s cubic-bezier(.22,1,.36,1)}" +
      "#carctl button svg{width:26px;height:26px}#carctl button.off{background:rgba(214,140,40,.85);color:#fff}#carctl button.armed{background:rgba(200,50,50,.9);color:#fff}" +
      "#carctl .tip{color:#f3c0c0;font:600 16px system-ui;white-space:nowrap}";
    var CAR =
      // his Tailscale login QR, big in the car (he said Dec 26 «كبر لي مساحه الكيو ار كود»): the box's screen is 800x480 and far from his phone
      "#tsqr{right:50%;bottom:50%;transform:translate(50%,50%)!important;z-index:70;background:rgba(10,12,16,.92);padding:2vh 3vh;border-radius:2vh}#tsqr .qr{width:70vh;height:70vh}#tsqr p{font-size:3.2vh;max-width:90vh}" +
      // the words she hears and says, readable on the car's small screen (he said Dec 26 «الفونت … قليل جدا … محتاج يكبر»): 2.6vh was 12 px there
      "#screen-news .nbtn{display:none!important}#note{font-size:6vh!important;line-height:1.3;max-width:92vw;bottom:13vh;font-weight:600;color:#d6f5f2}#note.on{opacity:.95}#note.say.on{font-size:6.6vh!important;color:#fff}";
    st.textContent = BOTH + (car ? CAR : TAB);
    D.head.appendChild(st);
    var b = D.createElement("div"); b.id = "carctl"; if (!car) { b.className = "tab"; b.setAttribute("data-nodbl", "1"); }
    b.innerHTML = '<button class="pwr" aria-label="' + "اقفلي فريدة" + '">' + svg("power") + '</button><button class="mic"></button><button class="snd"></button>' + (car ? "" : '<button class="cam"></button>') + '<span class="tip"></span>';
    b.addEventListener("pointerdown", function (e) { e.stopPropagation(); }, true);   // her buttons are no touch on her face
    var by = car ? "his car button" : "his button";
    b.querySelector(".snd").onclick = function (e) { e.stopPropagation(); C.setSilent(!C.silent(), by); };
    b.querySelector(".mic").onclick = function (e) { e.stopPropagation(); C.setMic(!C.micOff(), by); };
    if (!car) b.querySelector(".cam").onclick = function (e) { e.stopPropagation(); C.setCam(!C.camOff(), by); };
    b.querySelector(".pwr").onclick = function (e) {
      e.stopPropagation();
      var ago = Date.now() - C.armedAt; if (C.tab && ago < 700) return;
      if (ago < 3000) { C.armedAt = 0; C.draw(); C.off(); return; }
      C.armedAt = Date.now(); C.draw(); setTimeout(C.draw, 3100);
    };
    D.body.appendChild(b); C.box = b; C.draw();
    setInterval(C.draw, 1500);   // a voice order or a tap elsewhere changed them: the buttons follow
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", build); else build();
  W.addEventListener("load", build);
})();
