// Her hands in his car (farida-car, he said Dec 26: «تاخد مني اوامر صوتيه … زي لما اقولها انا مروح تفتح ال google maps»، «تشغلي … سبوتيفاي … و ترجع
// تاني الخريطة»، «كلّمي بابا ماما …»). Each tool asks the box (FaridaCarNative.act, CarBridge.java) and tells her only what really happened.
// In the car only: on the tablet the file loads but registers nothing (start() checks FaridaCar.on). ES5.
(function () {
  "use strict";
  var W = window, NAT = W.FaridaCarNative || null;
  function act(o) {
    try { return JSON.parse(NAT ? NAT.act(JSON.stringify(o)) : '{"ok":false,"why":"no hands"}'); }
    catch (e) { return { ok: false, why: "error" }; }
  }
  function said(r, done) { return r.ok ? { result: done } : { result: "it did NOT happen (" + r.why + "): say so in a few words, never that it is done" }; }
  var S = function (e, d) { var o = { type: "STRING" }; if (e) o.enum = e; if (d) o.description = d; return o; };
  var TOOLS = [
    [{ name: "car_go", description: "Google Maps drives him somewhere. «أنا مروّح»، «ودّيني البيت»، «على البيت» = to home; any other place = to, in his own words («مول العرب»، «أقرب بنزينة»). Call it at once, never ask which way.",
       parameters: { type: "OBJECT", properties: { home: { type: "BOOLEAN", description: "true = to his home" }, to: S(null, "any other place, in his words") } } },
     function (a) { var to = String(a && a.to || "").trim(), home = !!(a && a.home) || !to || /^(home|the house|my house|(ال)?بيت(ي|نا)?|(ال)?منزل(ي)?|عالبيت|على البيت)$/i.test(to);
       var r = act(home ? { "do": "home" } : { "do": "go", to: to });
       if (!r.ok && home && /not learned/.test(r.why)) return { result: "you don't know where home is yet: the box learns it the next time it is at home; say so in one short sentence" };
       return said(r, "the map is driving him there now"); }],
    [{ name: "car_music", description: "His music on Spotify: play = what he asks for (a song, a singer, «أغانيّ» = his own songs; empty = his songs), pause, next, previous. The map comes back by itself.",
       parameters: { type: "OBJECT", properties: { do: S(["play", "pause", "next", "previous"]), what: S(null, "the song or singer, in his words") } } },
     function (a) { var d = String(a && a.do || "play"), w = String(a && a.what || "");
       return said(d === "play" ? act({ "do": "spotify", what: w }) : act({ "do": "media", what: d }), d === "play" ? "it plays now" : "done"); }],
    [{ name: "car_app", description: "Opens an app on the car's screen by its name («افتحي واتساب»), or map = back to the map, or settings = your own settings («افتحي إعداداتك»). Never an app to watch videos while he drives: the box refuses it.",
       parameters: { type: "OBJECT", properties: { name: S(null, "the app's name, or map") } } },
     function (a) { var n = String(a && a.name || "map"); return said(/^(map|maps|الخريطة|خرايط|الخرايط)$/i.test(n.trim()) ? act({ "do": "map" }) : /^(settings|إعدادات|اعدادات|إعداداتك|اعداداتك|الإعدادات|الاعدادات)$/i.test(n.trim()) ? act({ "do": "settings" }) : act({ "do": "app", name: n }), "it is on the screen now"); }],
    [{ name: "car_call", description: "A phone call from the car: who = the person as he calls them («بابا»، «ماما»، «مراتي») or a number; hang_up = end the call. Call at once, never ask «are you sure».",
       parameters: { type: "OBJECT", properties: { who: S(null, "the person or number"), do: S(["call", "hang_up"]) } } },
     function (a) { return a && a.do === "hang_up" ? said(act({ "do": "hangup" }), "the call is ended") : said(act({ "do": "call", who: String(a && a.who || "") }), "it is ringing now"); }]
  ];
  var CC = function () { return W.FaridaCarControls; };
  TOOLS.push(
    [{ name: "car_quiet", description: "Your OWN sound in the car: on = «اسكتي»، «ميوت» (no sound from you at all; you still hear him and write), off = «اتكلمي»، «رجّعي صوتك». Never for the map's or the music's sound.",
       parameters: { type: "OBJECT", properties: { do: S(["on", "off"]) } } },
     function (a) { var on = !(a && a.do === "off"), c = CC(); return c && c.setSilent(on, "his voice") ? { result: on ? "you are silent now: say nothing more" : "your sound is back" } : { result: "it did NOT happen: say so in a few words" }; }],
    [{ name: "car_mic", description: "Your microphone in the car: off = «اقفلي المايك» (you hear nothing at all till it is opened again, by his button), on = «افتحي المايك».",
       parameters: { type: "OBJECT", properties: { do: S(["off", "on"]) } } },
     function (a) { var off = !(a && a.do === "on"), c = CC(); return c && c.setMic(off, "his voice") ? { result: off ? "your mic is closed now: his button opens it again" : "your mic is open" } : { result: "it did NOT happen: say so in a few words" }; }],
    [{ name: "car_off", description: "Close your own app «فريدة كار» on the box: «اقفلي»، «اقفلي نفسك»، «اطفي». Only when he means YOU (not the map, not the music, not a call). Say one short goodbye; you close a moment later.",
       parameters: { type: "OBJECT", properties: {} } },
     function () { var c = CC(); if (!(c && W.FaridaNative && FaridaNative.quit)) return { result: "it did NOT happen: say so in a few words" }; setTimeout(function () { c.off(); }, 2500); return { result: "you close in two seconds: say only «حاضر، مع السلامة»" }; }]
  );
  W.FaridaCarTools = { names: TOOLS.map(function (t) { return t[0].name; }) };
  function start() {
    var P = W.FaridaPlug; if (!P || P.stub || !(W.FaridaCar && FaridaCar.on)) return;
    TOOLS.forEach(function (t) { P.tool(t[0], t[1]); });
  }
  start();   // loaded right after plug.js (index.html), so FaridaPlug is there
})();
