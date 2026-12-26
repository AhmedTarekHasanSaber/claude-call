// Her in his car (build 121, Dec 26: «عايز فريدة تشتغل في العربية وأنا سايق»). The same app; the HOUSE says «car» (home.json's role) and Car.java
// keeps it and hands the page only the parts a car needs. Safety first: she is a voice; her eyes are calm, nothing on the glass has to be read or
// touched, and the whole screen is one place to tap (= call her). No cameras, games, drawings, meeting, children; no order to the house yet (its own
// gate refuses them too): what the house knows and tells, she tells.
// Loaded first. ES5. On the tablet it does nothing but listen for that one word.
(function () {
  "use strict";
  var W = window, D = document, NAT = W.FaridaNative || null, on = false, off = [];
  try { on = !!(NAT && NAT.role && NAT.role() === "car"); } catch (e) { /* the tablet */ }
  var X = W.FaridaCar = { on: on, off: off,
    /** Java hands this in place of a part that stays out of the car */
    skip: function (file) { off.push(file); },
    role: function (h) {
      if (!h || (h.role !== "car" && h.role !== "tablet") || !NAT || !NAT.setRole) return false;
      try { if (!NAT.setRole(h.role)) return false; } catch (e) { return false; }   // (false: she knew)
      if (!on && h.role === "tablet") return false;
      setTimeout(function () { location.reload(); }, 300); return true;   // the page again, as the car's
    } };
  // her name is asked of the house over the car's own SIM: 8 bursts of speech at once, 40 in any hour (as at his work on mobile data); a tap always opens her
  var B = { n: 8, at: 0, held: {}, ids: [], no: 0 };
  function check(i) {
    i = i || {}; if (i.gated) return false;
    var id = i.burst != null ? String(i.burst) : "", t = Date.now(); if (id && i.first === false && B.held[id]) return true;
    if (B.at && t > B.at) B.n = Math.min(8, B.n + (t - B.at) * 32 / 3600000); B.at = t;
    if (B.n < 1) { B.no++; return false; } B.n--;
    if (id) { B.held[id] = 1; B.ids.push(id); while (B.ids.length > 40) delete B.held[B.ids.shift()]; } return true;
  }
  if (on) {
    D.documentElement.className += " car";
    try { W.Ink = undefined; } catch (e) { /* the browser has an «Ink» of its own, which isn't her pen */ }
    // what office.js says on the tablet: here she is always out of the house
    W.Office = { place: function () { return "away"; }, hb: function () { return "car." + B.no; }, away: function () { return true; },
      refund: function (id) { id = String(id); if (!B.held[id]) return false; delete B.held[id]; B.n = Math.min(8, B.n + 1); return true; } };
  }
  // build 123: she lives behind the map. «وريني وشك» = her face over it, «ارجعي ورا» = behind it again; her name alone brings her out only over the box's own home
  function face(how) { try { return !!(NAT && NAT.carFace && NAT.carFace(how)); } catch (e) { return false; } }
  function myFace(a) {
    var show = !/hide|back/.test(String(a && a.do || "show")), t = Date.now(); face(show ? "show" : "hide");
    return new Promise(function (done) { (function look() {   // (what she says she did, she did)
      if (face("") === show) return done({ result: show ? "your face is in front now" : "you are behind now and still hear him" });
      if (Date.now() - t > 4000) return done({ result: "it did NOT happen: say so in three words" }); setTimeout(look, 250); })(); });
  }
  X.start = function () {
    var P = W.FaridaPlug; if (!P || P.stub) return;
    P.on("home", X.role); if (on) { P.policy("namecheck", check); P.policy("greet", function () { return false; }); P.policy("police", function () { return false; });
      P.on("open", function () { face("called"); });
      P.tool({ name: "my_face", description: "Your face on the car's screen. show = he asks to SEE you («وريني وشك»، «اطلعي»، «تعالي على الشاشة»); hide = he sends you behind («ارجعي ورا»، «رجّعي الخريطة»). Never by yourself, never because he called your name.",
        parameters: { type: "OBJECT", properties: { do: { type: "STRING", enum: ["show", "hide"] } } } }, myFace); }
  };
})();
