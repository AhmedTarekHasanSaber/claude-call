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
      if (h && h.cs && h.cs.at && NAT && NAT.carSet) try { NAT.carSet(JSON.stringify(h.cs)); } catch (e) { }   // (Jan 1, 2027: his choices for the box's start, from his phone)
      if (!h || (h.role !== "car" && h.role !== "tablet") || !NAT || !NAT.setRole) return false;
      try { if (!NAT.setRole(h.role)) return false; } catch (e) { return false; }   // (false: she knew)
      if (!on && h.role === "tablet") return false;
      setTimeout(function () { location.reload(); }, 300); return true;   // the page again, as the car's
    } };
  // her name is asked of the house over the car's line: 40 bursts of speech at once, 600 in an hour (a long talk or a song on the radio is one burst, heard piece by piece: `kb` in «house farida car» says what it costs him). It was 8 and 32 an hour till build 132:
  // the road and the radio spent them in the first minute, and then his «يا فريدة» was asked of nobody (Dec 26: she answered once and never again)
  var MAX = 40, HOUR = 600, B = { n: MAX, at: 0, held: {}, ids: [], no: 0 };
  function check(i) {
    i = i || {}; if (i.gated) return false;
    var id = i.burst != null ? String(i.burst) : "", t = Date.now(); if (id && i.first === false && B.held[id]) return true;
    if (B.at && t > B.at) B.n = Math.min(MAX, B.n + (t - B.at) * HOUR / 3600000); B.at = t;
    if (B.n < 1 && !i.near) { B.no++; return false; } B.n = Math.max(0, B.n - 1);   // (a voice right at her is asked always)
   
    if (id) { B.held[id] = 1; B.ids.push(id); while (B.ids.length > 40) delete B.held[B.ids.shift()]; } return true;
  }
  if (on) {
    D.documentElement.className += " car";
    try { W.Ink = undefined; } catch (e) { /* the browser has an «Ink» of its own, which isn't her pen */ }
    // what office.js says on the tablet: here she is always out of the house
    W.Office = { place: function () { return "away"; }, hb: function () { return "car." + B.no; }, away: function () { return true; },
      refund: function (id) { id = String(id); if (!B.held[id]) return false; delete B.held[id]; B.n = Math.min(MAX, B.n + 1); return true; } };
  }
  // build 123: she lives behind the map. «وريني وشك» = her face over it, «ارجعي ورا» = behind it again; her name alone brings her out only over the box's own home
  function face(how) { try { return !!(NAT && NAT.carFace && NAT.carFace(how)); } catch (e) { return false; } }
  function myFace(a) {
    var show = !/hide|back/.test(String(a && a.do || "show")), t = Date.now(); face(show ? "show" : "hide");
    return new Promise(function (done) { (function look() {   // (what she says she did, she did)
      if (face("") === show) return done({ result: show ? "your face is in front now" : "you are behind now and still hear him" });
      if (Date.now() - t > 4000) return done({ result: "it did NOT happen: say so in three words" }); setTimeout(look, 250); })(); });
  }
  // Jan 2, 2027 (he said «كل خصائصهم ووظايفهم يتم التحكم فيها من الموبايل الرئيسي بعد ربطهم»): his switches of what the box does by itself, with her settings (conf.json «box»: {switch: [0 | 1, when]}).
  // maps, music, calls: kept here, and car-tools.js does nothing that is shut. mic, sound: the two buttons on this screen; his word moves them once, and what is pressed here after it stays: the newest word wins
  var WK = "carWord", DOES = ["maps", "music", "calls", "mic", "sound"], word = { at: 0 };
  try { var kept = JSON.parse(localStorage.getItem(WK) || "null"); if (on && kept && +kept.at > 0) word = kept; } catch (e) { /* as a box nobody shut anything of */ }
  X.may = function (k) { return word[k] !== 0; };
  function stands(k) { var C = W.FaridaCarControls; return !C || !(k === "mic" ? C.micOff() : C.silent()); }
  X.words = function (b) {
    if (!on) return false;
    if (b === undefined) { if (!DOES.some(function (k) { return word[k] === 0; })) return false; word = { at: 0 }; try { localStorage.removeItem(WK); } catch (e) { } return true; }   // (a house of before, gone back to: nothing there could open it again)
    if (!b || typeof b !== "object") return false;
    var next = JSON.parse(JSON.stringify(word)), C = W.FaridaCarControls, n = 0, late = 0;   // late = the oldest word of his that isn't so yet
    for (var i = 0; i < DOES.length; i++) {
      var k = DOES[i], v = b[k]; if (!v || !(+v[1] > word.at)) continue; n++; next.at = Math.max(next.at, +v[1]);
      if (k !== "mic" && k !== "sound") { next[k] = +v[0] ? 1 : 0; continue; }
      try { if (stands(k) !== !!+v[0]) { if (k === "mic") C.setMic(!+v[0], "his phone"); else C.setSilent(!+v[0], "his phone"); } } catch (e) { /* looked at below */ }
      if (!C || stands(k) !== !!+v[0]) late = Math.min(late || Infinity, +v[1]);   // (it isn't so yet: this word isn't taken, and comes again with her next settings)
    }
    if (late && next.at >= late) next.at = Math.max(word.at, late - 1);   // (the others hold from now on all the same)
    if (!n) return false; word = next; try { localStorage.setItem(WK, JSON.stringify(word)); } catch (e) { /* the house says it again after a start */ } return true;
  };
  /** with each ask for her settings: how the five stand here, the last word of his it took, and what she does now (t talks, f her face is in front, b behind) */
  X.q = function () {
    if (!on) return ""; var T = W.Talk && W.Talk.S;
    return "?cw=" + DOES.map(function (k) { return (k === "mic" || k === "sound" ? stands(k) : X.may(k)) ? 1 : 0; }).join("") + "." + word.at + "." + (T && T.state && T.state !== "idle" ? "t" : face("") ? "f" : "b");
  };
  /** his orders from the car's row on his phone: look for an update now; go behind. What came of it goes back to the house */
  X.his = function (cmd, id) {
    function did(ok, why) { try { W.FaridaNasPost("farida/carmsg", { kind: "did", id: id, ok: !!ok, why: why || "" }, 8000).catch(function () { }); } catch (e) { /* the row says «no word» */ } }
    if (cmd === "behind") { myFace({ do: "hide" }).then(function () { did(!face("")); }); return true; }
    if (cmd !== "update" || !(W.FaridaUI && W.FaridaUI.checkUpdate)) return false;
    W.FaridaUI.checkUpdate().then(function (w) { w = w || "again"; did(/^(?:v\d+|last|page|busy|again)$/.test(w), w); }, function () { did(false, "error"); }); return true;
  };
  // build 129 (he said Dec 26 «الذاكرة والأوامر»): orders for the house from here. The house itself asks for a yes before what cuts, deletes or moves something (409);
  // she asks him «أكيد؟», and only his own yes in his NEXT words does that same order (never another one, never her word for it)
  var ask = null;
  function flat(t) { return " " + String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\u0621-\u064Aa-z0-9\s]/gi, " ").replace(/\s+/g, " ").toLowerCase().trim() + " "; }
  var YES = / (?:اه|ايوه|ايوا|ايوة|اكيد|تمام|ماشي|طبعا|نفذي?|اعمليها|اعمليه|موافق|اوك|اوكي|yes|yeah|ok|okay|sure|يلا|اقفليه|اقفليها|اقفله|امسحيه|امسحيها|اقطعيه|اعملي كده) /, NO = / (?:لا|لاء|مش|بلاش|استني|سيبيها|سيبيه|كنسلي|الغي|no|not|wait|cancel) /;
  X.ask = function (key, v, turn, said) { ask = { key: String(key), v: v, turn: turn, said: flat(said).trim(), at: Date.now() };
    return "لسه ماتعملش حاجة. اسأليه في جملة قصيرة «أكيد؟» ومعاها الطلب نفسه، واستني رده. لو قال أيوه نادي نفس الأداة تاني بنفس الطلب؛ لو قال لأ سيبيها."; };
  /** the order she asked him about, when his words now are a yes to it and she calls for the same again; else null */
  X.yes = function (key, turn, said) {
    var a = ask, t = flat(said).replace(/ (?:مش|مفيش) (?:مشكله|مانع) /g, " اوكي "); if (!a) return null; if (Date.now() - a.at > 90000) { ask = null; return null; }
    if (Date.now() - a.at < 1200 || (a.said && !YES.test(" " + a.said + " ") && t.trim().indexOf(a.said) === 0) || t.trim().split(" ").length > 8) return null;   // (the same sentence still being heard, or another talk altogether, is no answer)
    if (turn === a.turn || !YES.test(t) || NO.test(t)) { if (turn !== a.turn && NO.test(t)) ask = null; return null; }
    var w = flat(key).trim().split(" "), o = flat(a.key), n = w.filter(function (x) { return o.indexOf(" " + x + " ") >= 0; }).length;
    // the same thing said in other words is the same order; another one shares nothing with it. What runs is the one he was asked about, always
    if (!n) return null; ask = null; return a;
  };
  // Dec 29 (his rule 9: every app with her face has the tablet's two rings): the internet ring here = what she herself used today (the box's own count: the house can't see his car)
  function netRing(d) {
    var s = D.getElementById("strip"), el = D.getElementById("officeData"); if (!W.FaridaRings || !s) return;
    if (!el) { el = D.createElement("div"); el.id = "officeData"; el.dir = "rtl"; el.className = "on"; s.appendChild(el); }
    FaridaRings.net(el, "carNet", d && d.data ? +d.data.all : NaN);
  }
  X.netRing = netRing;
  X.start = function () {
    var P = W.FaridaPlug; if (!P || P.stub) return;
    P.on("home", X.role); if (on) { P.on("native", netRing); P.on("minute", function () { netRing(null); }); P.policy("namecheck", check); P.policy("greet", function () { return false; }); P.policy("police", function () { return false; });
      P.on("open", function () { face("called"); });
      P.tool({ name: "my_face", description: "Your face on the car's screen. show = he asks to SEE you («وريني وشك»، «اطلعي»، «تعالي على الشاشة»); hide = he sends you behind («ارجعي ورا»، «رجّعي الخريطة»). Never by yourself, never because he called your name.",
        parameters: { type: "OBJECT", properties: { do: { type: "STRING", enum: ["show", "hide"] } } } }, myFace); }
  };
})();
