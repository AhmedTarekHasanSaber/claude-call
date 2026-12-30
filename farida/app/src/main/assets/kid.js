// Dec 30, Layan's phone (he asked: «المايك يكون شغال على طول … الشاشة تكون بالعرض … نفس الإمكانيات اللي موجودة على التابلت … متشال منها بس … الطقس
// والأخبار والكاميرا … لوحة النجوم تتفرج عليه»; the apps' chip stays; then: her eyes see and know faces like the tablet's, the front camera). The tablet's very page; the native side says «kid» (Kid.java),
// the house answers her as «kid» (farida_kidapp.py). Loaded right after car.js. ES5. On the tablet and in the car it does nothing.
(function () {
  "use strict";
  var W = window, D = document, NAT = W.FaridaNative || null, on = false;
  try { on = !!(NAT && NAT.role && NAT.role() === "kid"); } catch (e) { /* the tablet */ }
  // whose phone: "layan" or "koky" (the build's own name, Kid.java). Neither has the weather nor the house's cameras; Koky's has no stars board at all, not even to look at, and no clock (he asked Dec 30:
  // «عامل زي التابلت بالضبط … ولا اللوحة بتاعة النجوم والإكس … ولا الطقس ولا الساعة»); everything else is the same for both
  var who = ""; try { who = on && NAT.kidWho ? String(NAT.kidWho()) : ""; } catch (e) { /* an older build: Layan's */ }
  var OFF = !on ? [] : who === "koky" ? ["weather", "cameras", "board.js", "clock"] : ["weather", "cameras", "clock"];   // (Layan's: no clock either, he said Dec 30 «مش عايزين الساعة»)
  var X = W.FaridaKid = { on: on, who: who, off: function (f) { return OFF.indexOf(f) >= 0; }, placed: function () { } };
  if (!on) return;
  D.documentElement.className += " kid";
  // her eyes are the phone's FRONT camera, as the tablet's (he said Dec 30: «الديتكشن بتاع العيون … التعرف على الاشخاص … معظم الشخصيات … هو ليان
  // نفسها»); her mic on the phone's loudspeaker keeps its echo
  // canceller and level, never Chromium's noise suppression or voice isolation (they cut her words while Farida speaks: he said the mic «بيعلق»
  // on the speaker, fine at the ear)
  var md = navigator.mediaDevices;
  if (md && md.getUserMedia) {
    var real = md.getUserMedia.bind(md);
    md.getUserMedia = function (c) {
      if (c && c.audio) {
        var a = typeof c.audio === "object" ? Object.assign({}, c.audio) : {};
        a.echoCancellation = true; a.autoGainControl = true; a.noiseSuppression = false; a.voiceIsolation = false;
        c = Object.assign({}, c, { audio: a });
      }
      return real(c);
    };
  }
  var css = D.createElement("style");
  css.textContent = "html.kid #faceWx,html.kid #faceCams,html.kid #camKey,html.kid #camSeek{display:none!important}" + (who === "koky" ? "html.kid #faceBoard,html.kid #faceClock{display:none!important}" : "html.kid #faceClock{display:none!important}") +
    "#kidLink{position:fixed;inset:0;z-index:99990;background:#06080c;color:#eef2f6;display:flex;align-items:center;justify-content:center;direction:rtl;font:600 4.4vh/1.4 Manrope,system-ui,sans-serif}" +
    "#kidLink .bx{width:min(84vw,120vh);text-align:center}#kidLink h1{font-size:6vh;margin:0 0 2vh}#kidLink p{margin:0 0 3vh;color:#aeb8c4;font-size:3.6vh}" +
    "#kidLink input{direction:ltr;width:60%;font:700 7vh/1.2 Manrope,system-ui,sans-serif;text-align:center;letter-spacing:1.4vh;background:#11161e;color:#fff;border:1px solid #2a3442;border-radius:2.4vh;padding:1.6vh}" +
    "#kidLink button{display:block;margin:3vh auto 0;min-width:40%;font:700 4.4vh/1 Manrope,system-ui,sans-serif;padding:2.2vh 4vh;border:0;border-radius:2.4vh;background:#3b82f6;color:#fff}" +
    "#kidLink button.no{background:#1c232d;color:#cfd6de}#kidLink .why{min-height:5vh;margin-top:2vh;color:#f5a524;font-size:3.4vh}";
  (D.head || D.documentElement).appendChild(css);
  var AR = function (s) { return String(s).replace(/[0-9]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩".charAt(+c); }); };
  var EN = function (s) { return String(s).replace(/[٠-٩]/g, function (c) { return String("٠١٢٣٤٥٦٧٨٩".indexOf(c)); }); };
  function card(html) {
    var el = D.getElementById("kidLink"); if (!el) { el = D.createElement("div"); el.id = "kidLink"; (D.body || D.documentElement).appendChild(el); }
    el.innerHTML = '<div class="bx">' + html + "</div>"; return el;
  }
  function shut() { var el = D.getElementById("kidLink"); if (el) el.remove(); }
  // her link to the house: the code of HER row in «أماكني» (on his phone), at home on the Wi-Fi; once
  function link() {
    var el = card('<h1>أهلًا بيكي</h1><p>بابا يطلع لك الكود من «أماكني» على موبايله، الصف اللي باسمك، «كود الربط»</p>' +
      '<input id="kidCode" inputmode="numeric" maxlength="8" autocomplete="off"><button id="kidGo">اربطيني</button><div class="why" id="kidWhy"></div>');
    var inp = el.querySelector("#kidCode"), why = el.querySelector("#kidWhy"), go = el.querySelector("#kidGo");
    inp.addEventListener("input", function () { inp.value = AR(EN(inp.value).replace(/[^0-9]/g, "")); });
    go.addEventListener("click", function () {
      var code = EN(inp.value).replace(/[^0-9]/g, ""); if (code.length < 4) { why.textContent = "اكتبي الكود كله"; return; }
      go.disabled = true; why.textContent = "ثانية…";
      setTimeout(function () {
        var r = "no"; try { r = String(NAT.kidPair(code)); } catch (e) { }
        go.disabled = false;
        if (r === "") { place(true); return; }
        why.textContent = r;
      }, 30);
    });
  }
  // her ONE yes (163's): the house knows her places, she is on her father's map
  function place(first) {
    var w = ""; try { w = String(NAT.kidPlace()); } catch (e) { }
    if (w !== "ask") { shut(); if (first) location.reload(); return; }
    var el = card("<h1>مكانك</h1><p>البيت يعرف إنتي فين، وتبقي على خريطة بابا؟</p><button id='kidYes'>آه</button><button class='no' id='kidLater'>بعدين</button>");
    el.querySelector("#kidYes").addEventListener("click", function () { try { NAT.kidAgree(); } catch (e) { } shut(); if (first) location.reload(); });
    el.querySelector("#kidLater").addEventListener("click", function () { shut(); if (first) location.reload(); });
  }
  X.placed = function () { };
  function begin() {
    var paired = false; try { paired = !!NAT.kidPaired(); } catch (e) { }
    if (!paired) link(); else place(false);
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", begin); else begin();
})();
