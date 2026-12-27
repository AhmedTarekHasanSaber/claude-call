// body.js: «فريدة»'s body (build 9, ideas.md #2 and #9). Her battery is her tummy and the weather is on her skin:
// - under 20 % off the charger: hungry. While someone is in front her lids droop (Face.base("bored"): never a dimmer
//   look, R12: nothing here dims anything, low battery included), the battery and its % sit under her eyes, and now and
//   then her tummy rumbles (the battery-low prop). Under 10 %: «جعانة… وصّلني بالشاحن» on the screen every 10 min.
// - plugged in: «بتاكل كهربا»: a bolt flies in and she eats it (once per plug-in), then the bar fills to the %;
//   unplugged: a little «aww»; full on the charger: «شبعت!» once per plug-in.
// - the battery over 42 °C: sweat and steam now and then, until it's under 39 °C, and a card every 15 min.
// - the weather (home.json): cold (< 12 °C) a shiver, hot (> 35 °C) sweat, rain now or soon (≥ 60 % in the next 3 h) an
//   umbrella, dusty (≥ 100 µg/m³ or AQI ≥ 150) a sneeze: one moment per 2 h at most, only while someone was seen in the
//   last minute and she isn't talking, never at night.
// - the voice tool how_are_you («عاملة إيه؟») and the context fact "battery" («البطارية ٦٥٪ وبتشحن»).
// What she'd tell him waits for his next «فريدة» (FaridaPlug.later, R1): she never speaks first. Her mood sounds go
// through Moments (silent, night and FaridaPlug.policy("sounds") decide). The battery comes from the plug's "native" event
// (FaridaNative.diag() via plug.js), or navigator.getBattery() when there is no native feed. No name is ever kept or logged.
// Plain ES5 (the tablet's old WebView), one IIFE; loading it never throws.
(function () {
  "use strict";
  var W = window;
  if (W.Body && W.Body.API) return;   // loaded twice: the first one stays

  var MIN = 60000, HOUR = 60 * MIN;
  // the lines; between "on" and "off" there is room, so a level or a temperature sitting on a line doesn't flap
  var LINE = { hungryOn: 20, hungryOff: 25, starveOn: 10, starveOff: 13, hotOn: 42, hotOff: 39, full: 100,
    cold: 12, heat: 35, pop: 60, dust: 100, aqi: 150 };
  var T = {
    tick: 10000,            // the one interval
    eatGap: 2 * MIN,        // a plug-in this soon after the last eat moment gets none (a loose plug clicking in and out)
    eatWait: 2 * MIN,       // an eat moment waits this long for her to be free (a talk, a screen), then it's dropped
    awwGap: 2 * MIN, awwWait: 15000,
    fullWait: 10 * MIN,     // «شبعت!» waits this long, then it's let go (once per plug-in, never late)
    rumble: 5 * MIN,        // hungry: the tummy rumble while someone is near
    rumbleAlone: 20 * MIN,  // nobody seen lately: now and then
    starveCard: 10 * MIN, hotProp: 35000, hotCard: 15 * MIN,
    wxGap: 2 * HOUR,        // one weather moment per 2 h at most
    seen: MIN,              // the weather: someone seen in the last minute
    near: 2 * MIN,          // her hungry / hot look: someone seen in the last 2 min
    stale: 3 * HOUR,        // a weather "now" older than this isn't now
    feedOld: 30 * MIN,      // a battery reading older than this isn't told as now
    webAfter: 30000,        // no native battery 30 s after the start: navigator.getBattery()
    laterHungry: 3 * HOUR, laterHot: 2 * HOUR
  };
  var STORE = "bodyState";
  var KEYS = ["eatAt", "awwAt", "fullAt", "wxAt", "rumbleAt", "starveCardAt", "hotCardAt", "hotPropAt", "hungryLaterAt",
    "starveLaterAt", "hotLaterAt"];

  // ---------------------------------------------------------------- small helpers
  function plug() { return W.FaridaPlug || null; }
  function err(e, where) { try { var P = plug(); if (P && typeof P.err === "function") P.err(e, "body " + where); } catch (x) {} }
  function now() {
    try { var P = plug(), d = P && typeof P.now === "function" ? P.now() : null; if (d && isFinite(d.getTime())) return d.getTime(); } catch (e) {}
    return Date.now();
  }
  function num(v) {
    if (typeof v === "string" && v.trim() !== "") v = +v;
    return typeof v === "number" && isFinite(v) ? v : null;
  }
  function str(v) { return v == null ? "" : String(v); }
  function isArr(v) { return Object.prototype.toString.call(v) === "[object Array]"; }
  function digits(s) {
    var P = plug();
    if (P && typeof P.digits === "function") { try { return P.digits(s); } catch (e) {} }
    return str(s).replace(/[0-9]/g, function (c) { return "٠١٢٣٤٥٦٧٨٩".charAt(+c); });
  }
  function latin(s) { return str(s).replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 0x660); }); }
  function pcall(name, a, b, c) {   // FaridaPlug[name](…), never throwing
    var P = plug();
    if (!P || typeof P[name] !== "function") return undefined;
    try { return P[name](a, b, c); } catch (e) { err(e, name); return undefined; }
  }
  var log = [];
  function note(line) {
    var d = new Date(now()), p = function (n) { return (n < 10 ? "0" : "") + n; };
    log.push(p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds()) + " " + line);
    while (log.length > 40) log.shift();
  }

  // ---------------------------------------------------------------- what she remembers across a reload
  var mem = {};
  function load() {
    var o = null, t = now();
    try { var raw = W.localStorage ? W.localStorage.getItem(STORE) : null; o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
    mem = {};
    for (var i = 0; i < KEYS.length; i++) {
      var v = o && typeof o === "object" ? num(o[KEYS[i]]) : null;
      mem[KEYS[i]] = v != null && v > 0 && v <= t + MIN ? v : 0;   // a time from the future (the clock went back): forgotten
    }
    mem.wxKind = o && typeof o.wxKind === "string" ? o.wxKind.slice(0, 12) : "";
  }
  function save() { try { if (W.localStorage) W.localStorage.setItem(STORE, JSON.stringify(mem)); } catch (e) {} }

  // ---------------------------------------------------------------- her state
  // B: the last battery reading. st.on = on the charger (plugged, or charging)
  var B = { level: null, plugged: "", charging: false, temp: null, at: 0, src: "" };
  var st = { on: false, hungry: false, starving: false, hot: false, fullDone: false, eatPending: 0, awwPending: 0, fullPending: 0,
    seenAt: 0, speaking: false, base: "", net: null, data: null, wx: null, started: 0, web: false, hotKind: "", badge: "" };
  var counts = { eat: 0, aww: 0, full: 0, rumble: 0, starveCard: 0, hotProp: 0, hotCard: 0, wx: 0, hungryOn: 0, hungryOff: 0,
    starveOn: 0, hotOn: 0, hotOff: 0, plugIn: 0, unplug: 0 };

  function moments() { var M = W.Moments; return M && typeof M.show === "function" ? M : null; }
  function show(kind, opts) {
    var M = moments();
    if (!M) return false;
    try { return M.show(kind, opts) === true; } catch (e) { err(e, "show " + kind); return false; }
  }
  function badge(spec) {
    var M = moments(), key = spec ? JSON.stringify(spec) : "";
    if (!M || typeof M.badge !== "function" || key === st.badge) return;
    try {
      if (spec) M.badge(spec);
      else { M.badge(null, "battery"); M.badge(null, "hot"); }
      st.badge = key;
    } catch (e) { err(e, "badge"); }
  }
  function iconPath(name) { var M = moments(); try { return M && typeof M.icon === "function" ? M.icon(name) : ""; } catch (e) { return ""; } }
  function seenAt() { var l = num(pcall("lastSeen")); return Math.max(st.seenAt, l == null ? 0 : l); }
  function talking() {
    try { var TK = W.Talk; if (TK && typeof TK.state === "string" && TK.state !== "idle") return true; } catch (e) {}
    if (pcall("open") === true) return true;
    return st.speaking;
  }
  function night() {
    var n = pcall("night");
    if (typeof n === "boolean") return n;
    var h = new Date(now()).getHours();
    return h >= 23 || h < 6;
  }
  function visible() { var d = W.document; return !!(d && !d.hidden); }
  /** a card may go up: the page is seen, no talk, the lamp's dark isn't on, she isn't asleep for the night */
  function cardOk() {
    if (!visible() || talking()) return false;
    var d = W.document;
    if (d && d.body && d.body.classList && d.body.classList.contains("lightsout")) return false;
    try { if (W.Talk && W.Talk.asleep) return false; } catch (e) {}
    return true;
  }

  // ---------------------------------------------------------------- the battery
  function plugWord(v) {
    if (v === true) return "ac";
    var s = str(v).toLowerCase();
    return s === "ac" || s === "1" ? "ac" : s === "usb" || s === "2" ? "usb" : s === "wireless" || s === "4" ? "wireless" : "";
  }
  /** a reading: {level 0-100, charging, plugged ("ac" | "usb" | "wireless" | ""), temp °C or null}. The first one is
   *  where she starts (no eat moment for a charger she didn't see go in). -> false when it isn't a reading */
  function feed(b, src) {
    if (!b || typeof b !== "object") return false;
    var lv = num(b.level != null ? b.level : b.pct);
    if (lv == null || lv < 0) return false;
    lv = Math.max(0, Math.min(100, Math.round(lv)));
    var pl = plugWord(b.plugged != null ? b.plugged : b.plug);
    var ch = b.charging === true || b.charging === 1 || b.charging === "1" || b.charging === "true";
    var tp = num(b.temp);
    if (tp != null && (tp < -30 || tp > 100)) tp = null;   // no sensor
    var t = now(), first = !B.at, on = !!(pl || ch), was = st.on;
    B = { level: lv, plugged: pl, charging: ch, temp: tp == null ? null : Math.round(tp * 10) / 10, at: t, src: str(src) || "native" };
    st.on = on;
    if (first) {
      st.fullDone = on && lv >= LINE.full;
      note("first reading " + lv + "%" + (on ? ", on the charger" : "") + (B.temp != null ? ", " + B.temp + "°C" : ""));
    } else if (on && !was) plugIn(t);
    else if (!on && was) unplug(t);
    judge(t);
    if (on && lv >= LINE.full && !st.fullDone && !st.fullPending) st.fullPending = t;
    tick();
    return true;
  }
  function plugIn(t) {
    counts.plugIn++;
    st.awwPending = 0;
    st.fullPending = 0;
    st.fullDone = B.level >= LINE.full;   // in full: her eat moment's bar says so
    if (t - mem.eatAt >= T.eatGap) st.eatPending = t;
    note("plugged in at " + B.level + "%" + (st.eatPending === t ? "" : " (no eat: one was just now)"));
  }
  function unplug(t) {
    counts.unplug++;
    st.eatPending = 0;
    st.fullPending = 0;
    st.fullDone = false;
    if (t - mem.awwAt >= T.awwGap) st.awwPending = t;
    note("unplugged at " + B.level + "%");
  }
  /** hungry / starving / hot, each with room between on and off (no flapping) */
  function judge(t) {
    var lv = B.level, h = st.hungry, s = st.starving, hot = st.hot;
    if (st.on) { h = false; s = false; }
    else {
      if (lv < LINE.hungryOn) h = true; else if (lv >= LINE.hungryOff) h = false;
      if (lv < LINE.starveOn) s = true; else if (lv >= LINE.starveOff) s = false;
      if (s) h = true;
    }
    if (B.temp != null) { if (B.temp > LINE.hotOn) hot = true; else if (B.temp < LINE.hotOff) hot = false; }
    if (h !== st.hungry) { st.hungry = h; if (h) hungryOn(t); else hungryOff(t); }
    if (s !== st.starving) { st.starving = s; if (s) starveOn(t); else note("not starving (" + lv + "%)"); }
    if (hot !== st.hot) { st.hot = hot; if (hot) hotOn(t); else hotOff(t); }
    showBadge();
  }
  function hungryOn(t) {
    counts.hungryOn++;
    note("hungry at " + B.level + "%");
    if (t - mem.hungryLaterAt >= T.laterHungry) {   // a reload at 15 % doesn't tell him again
      pcall("later", "body-battery", "بطاريتك قربت تخلص ومش في الشاحن: قوليله بخفة إنك جعانة ويوصّلك بالشاحن", 3 * HOUR);
      mem.hungryLaterAt = t;
      save();
    }
  }
  function starveOn(t) {
    counts.starveOn++;
    note("starving at " + B.level + "%");
    if (t - mem.starveLaterAt >= T.laterHungry) {
      pcall("later", "body-battery", "بطاريتك خلاص هتخلص (أقل من ١٠٪) ومش في الشاحن: قوليله إنك جعانة أوي ومحتاجة الشاحن دلوقتي", 3 * HOUR);
      mem.starveLaterAt = t;
      save();
    }
  }
  function hungryOff(t) {
    counts.hungryOff++;
    note("not hungry (" + B.level + "%" + (st.on ? ", on the charger" : "") + ")");
    pcall("dropLater", "body-battery");
    mem.hungryLaterAt = 0;
    mem.starveLaterAt = 0;
    save();
    look(t);
  }
  function hotOn(t) {
    counts.hotOn++;
    note("hot: " + B.temp + "°C");
    if (t - mem.hotLaterAt >= T.laterHot) {
      pcall("later", "body-hot", "التابلت سخن أوي (البطارية فوق ٤٢ درجة): قوليله بخفة إنك سخنة ويبعّدك عن الشمس أو أي حاجة سخنة", 2 * HOUR);
      mem.hotLaterAt = t;
      save();
    }
  }
  function hotOff(t) {
    counts.hotOff++;
    note("cooled down: " + B.temp + "°C");
    pcall("dropLater", "body-hot");
    mem.hotLaterAt = 0;
    save();
    look(t);
  }
  /** under her eyes: the battery while she's hungry, else the temperature while she's hot */
  function showBadge() {
    if (st.hungry && B.level != null) badge({ kind: "battery", id: "batt", icon: "batteryLow", text: digits(B.level) + "٪", tone: st.starving ? "starving" : "low" });
    else if (st.hot && B.temp != null) badge({ kind: "hot", id: "bodyHot", icon: "thermometerHot", text: digits(Math.round(B.temp)) + "°", tone: "hot" });
    else badge(null);
  }

  /** her hungry / hot look: heavy lids (bored: as bright as ever) while someone is in front, she's awake and idle; her
   *  own states (a talk, asleep, a mood another part holds) always come first, and she lets go when nobody's there */
  function look(t) {
    var F = W.Face;
    if (!F || F.stub || typeof F.base !== "function") return;
    t = t == null ? now() : t;
    var want = (st.hungry || st.hot) && t - seenAt() <= T.near && !night() && !talking() ? "bored" : "";
    try {
      if (want) {
        if (F.baseMood === want) { st.base = want; return; }
        if (F.full === false || F.sleeping || F.dozing || F.state !== "idle" || F.baseMood != null) return;
        F.base(want);
        st.base = want;
        note("look: " + want);
      } else if (st.base) {
        if (F.baseMood === st.base) F.base(null);
        st.base = "";
        note("look: her own");
      }
    } catch (e) { err(e, "look"); }
  }

  // ---------------------------------------------------------------- the weather
  function rainCode(c) { return (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || (c >= 95 && c <= 99); }
  function localTime(s) {   // "YYYY-MM-DDTHH:MM" on the tablet's clock -> ms
    var m = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)/.exec(str(s));
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]).getTime() : null;
  }
  /** the weather moment for now, or null: {kind, why, caption, icon}. Rain now or ≥ 60 % within 3 h > dust > cold > heat */
  function pickWeather(w, t) {
    if (!w || typeof w !== "object") return null;
    t = t == null ? now() : t;
    var n = w.now && typeof w.now === "object" ? w.now : {}, air = w.air && typeof w.air === "object" ? w.air : {};
    var hours = isArr(w.hours) ? w.hours : [], nt = localTime(n.time);
    if (nt != null && t - nt > T.stale) return null;   // an old copy: not the weather now
    var code = num(n.code), kind = str(n.kind), rain = num(n.rain);
    if ((rain != null && rain > 0) || (code != null && rainCode(code)) || kind === "rain" || kind === "storm") {
      return { kind: "umbrella", why: "rain now", caption: "بتمطر برا… خد شمسية", icon: "umbrella" };
    }
    var off = nt != null ? Math.max(0, Math.floor((t - nt) / HOUR)) : 0, pop = 0;   // hours[0] = the hour of now.time
    for (var i = off; i <= off + 3 && i < hours.length; i++) {
      var p = hours[i] && num(hours[i].pop);
      if (p != null && p > pop) pop = p;
    }
    if (pop >= LINE.pop) return { kind: "umbrella", why: "rain " + pop + "%", caption: "هتمطر كمان شوية… خد شمسية", icon: "umbrella" };
    var dust = num(air.dust), aqi = num(air.aqi);
    if ((dust != null && dust >= LINE.dust) || (aqi != null && aqi >= LINE.aqi)) {
      return { kind: "dust", why: "dust " + (dust == null ? "-" : dust) + " aqi " + (aqi == null ? "-" : aqi), caption: "الجو مترّب برا… خلّي بالك", icon: "cloud" };
    }
    var f = num(n.feels);
    if (f == null) f = num(n.t);
    if (kind === "snow" || (f != null && f < LINE.cold)) {
      return { kind: "shiver", why: "cold " + f, caption: "الجو برد" + (f != null ? "، " + digits(Math.round(f)) + " درجة" : "") + "… البس تقيل", icon: "snowflake" };
    }
    if (f != null && f > LINE.heat) {
      return { kind: "sweat", why: "heat " + f, caption: "الجو نار، " + digits(Math.round(f)) + " درجة… اشرب مية كتير", icon: "thermometerHot" };
    }
    return null;
  }
  /** a weather moment: once per 2 h at most, while someone was seen in the last minute, no talk, not at night */
  function weather(t) {
    if (!st.wx || t - mem.wxAt < T.wxGap || t - seenAt() > T.seen || talking() || night()) return false;
    var p = pickWeather(st.wx, t);
    if (!p) return false;
    if (!show(p.kind, { caption: p.caption, icon: p.icon, hold: 3000, why: p.why })) return false;
    mem.wxAt = t;
    mem.wxKind = p.kind;
    counts.wx++;
    save();
    note("weather: " + p.kind + " (" + p.why + ")");
    return true;
  }

  // ---------------------------------------------------------------- the tick (the one interval, and after each reading)
  var soonT = null;
  /** a plug-in / unplug / «شبعت!» waiting for her to be free (another moment playing): look again in 1.5 s, not 10 */
  function soon() {
    if (soonT) return;
    soonT = setTimeout(function () { soonT = null; tick(); }, 1500);
  }
  function tick() {
    try {
      var t = now();
      web(t);
      look(t);
      if (!B.at) { weather(t); return; }
      var free = !talking();
      if (st.eatPending) {   // plugged in: she eats the bolt
        if (!st.on || t - st.eatPending > T.eatWait) st.eatPending = 0;
        else if (free && show("eat", { pct: B.level, sound: true, hold: 2500, why: "plugged in" })) {
          st.eatPending = 0;
          mem.eatAt = t;
          counts.eat++;
          save();
        }
      }
      if (st.awwPending) {   // unplugged: aww
        if (st.on || t - st.awwPending > T.awwWait) st.awwPending = 0;
        else if (free && show("aww", { sound: true, why: "unplugged" })) {
          st.awwPending = 0;
          mem.awwAt = t;
          counts.aww++;
          save();
        }
      }
      if (st.fullPending) {   // full on the charger: «شبعت!» once
        if (!st.on || st.fullDone) st.fullPending = 0;
        else if (t - st.fullPending > T.fullWait) { st.fullPending = 0; st.fullDone = true; note("full: missed it"); }
        else if (free && !st.eatPending && show("sparkles", { caption: "شبعت!", icon: "batteryFull", tone: "full", hold: 3000, why: "full" })) {
          st.fullPending = 0;
          st.fullDone = true;
          mem.fullAt = t;
          counts.full++;
          save();
        }
      }
      if (st.hot) {   // a hot battery: sweat, then steam, until it cools
        if (free && t - mem.hotPropAt >= T.hotProp) {
          var k = st.hotKind === "sweat" ? "steam" : "sweat";
          if (show(k, { why: "hot " + B.temp })) { st.hotKind = k; mem.hotPropAt = t; counts.hotProp++; save(); }
        }
        if (t - mem.hotCardAt >= T.hotCard && cardOk()) {
          var ht = pcall("card", { icon: iconPath("thermometerHot"), title: "أنا سخنة شوية… بعّدني عن الشمس",
            lines: [B.temp != null ? "حرارة البطارية " + digits(Math.round(B.temp)) + " درجة" : ""], ms: 8000 });
          if (ht) { mem.hotCardAt = t; counts.hotCard++; save(); }
        }
      }
      if (st.hungry) {   // hungry: the tummy rumble now and then; starving: a card every 10 min
        var near = t - seenAt() <= T.near;
        if (free && t - mem.rumbleAt >= (near ? T.rumble : T.rumbleAlone)) {
          if (show("battery", { sound: near, caption: "جعانة… " + digits(B.level) + "٪", icon: "batteryLow", tone: st.starving ? "starving" : "low",
            hold: 2000, why: st.starving ? "starving" : "hungry" })) { mem.rumbleAt = t; counts.rumble++; save(); }
        }
        if (st.starving && t - mem.starveCardAt >= T.starveCard && cardOk()) {
          var sc = pcall("card", { icon: iconPath("batteryLow"), title: "جعانة… وصّلني بالشاحن", lines: ["البطارية " + digits(B.level) + "٪ بس"], ms: 8000 });
          if (sc) { mem.starveCardAt = t; counts.starveCard++; save(); }
        }
      }
      weather(t);
      if (st.eatPending || st.awwPending || st.fullPending) soon();
    } catch (e) { err(e, "tick"); }
  }

  /** no native battery: navigator.getBattery() (feature-detected; it has no temperature) */
  function web(t) {
    if (st.web || B.src === "native") return;
    var N = W.FaridaNative;
    if (N && typeof N.diag === "function" && t - st.started < T.webAfter) return;   // the native feed first
    st.web = true;
    var nav = W.navigator;
    if (!nav || typeof nav.getBattery !== "function") return;
    try {
      var p = nav.getBattery();
      if (!p || typeof p.then !== "function") return;
      p.then(function (bm) {
        if (!bm) return;
        var push = function () {
          if (B.src === "native") return;
          var lv = num(bm.level);
          if (lv != null) feed({ level: lv * 100, charging: !!bm.charging, plugged: bm.charging ? "ac" : "", temp: null }, "web");
        };
        if (typeof bm.addEventListener === "function") {
          bm.addEventListener("levelchange", push);
          bm.addEventListener("chargingchange", push);
        }
        push();
        note("battery from the page (getBattery)");
      }, function () { note("no battery from the page"); });
    } catch (e) { err(e, "getBattery"); }
  }

  // ---------------------------------------------------------------- what she says about herself
  function nasOk(n) {
    if (n && (n.via === "lan" || n.via === "ts")) return true;
    try { var S = W.Talk && W.Talk.S; if (S && S.nasSeen && Date.now() - S.nasSeen < 6 * MIN) return true; } catch (e) {}
    return false;
  }
  function batteryText() {
    if (B.level == null || now() - B.at > T.feedOld) return "مش عارفة البطارية كام دلوقتي";
    var p = digits(B.level) + "٪";
    if (st.on) {
      if (B.level >= LINE.full) return "البطارية مليانة " + p + " وإنتي في الشاحن (شبعانة)";
      if (B.plugged && !B.charging) return "البطارية " + p + " وإنتي في الشاحن بس مش بتشحني (يمكن الشاحن ضعيف)";
      return "البطارية " + p + " وبتشحني (بتاكلي كهربا)";
    }
    if (st.starving) return "البطارية " + p + " بس ومش في الشاحن (جعانة أوي)";
    if (st.hungry) return "البطارية " + p + " ومش في الشاحن (جعانة)";
    return "البطارية " + p + " ومش في الشاحن";
  }
  function tempText() {
    if (B.temp == null || now() - B.at > T.feedOld) return "";
    var d = digits(Math.round(B.temp));
    return st.hot ? "حرارتك " + d + " درجة (سخنة)" : "حرارتك " + d + " درجة وكويسة";
  }
  function netOf() {
    if (st.net) return st.net;
    var P = plug(), l = P && P.latest && P.latest.native;
    return l && l.net ? l.net : null;
  }
  function netText() {
    var n = netOf();
    if (!n) return "";
    var nas = nasOk(n);
    if (n.type === "none") return "مفيش نت خالص";
    if (n.type === "cell") return nas ? "على داتا الموبايل وبتوصلي للبيت من بعيد" : "على داتا الموبايل والـ NAS مش بيرد";
    if (n.via === "lan") return "على واي فاي البيت والـ NAS بيرد";
    if (n.via === "ts") return "على واي فاي برا البيت وبتوصلي للبيت من بعيد";
    return nas ? "على واي فاي والـ NAS بيرد" : "على واي فاي بس الـ NAS مش بيرد";
  }
  function dataText() {
    var P = plug(), d = st.data || (P && P.latest && P.latest.native && P.latest.native.data), bytes = d ? num(d.rxtx) : null;
    if (bytes == null || bytes <= 0) return "";
    var mb = bytes / 1048576;
    return "صرفتي " + (mb < 1 ? "أقل من ميجا" : digits(Math.round(mb)) + " ميجا") + " داتا موبايل النهارده";
  }
  function minutesText() {
    var used = null, of = null;
    try {
      if (W.Talk && typeof W.Talk.minutes === "function") { var m = W.Talk.minutes(); if (m) { used = num(m.min); of = num(m.of); } }
    } catch (e) { err(e, "minutes"); }
    if (used == null || of == null) {   // #mins: «النهارده: ١٢ من ٩٠ دقيقة»
      var el = W.document && W.document.getElementById ? W.document.getElementById("mins") : null;
      var r = /(\d+)\D+(\d+)/.exec(latin(el ? el.textContent : ""));
      if (r) { used = +r[1]; of = +r[2]; }
    }
    if (used == null || of == null || of <= 0) return "";
    var left = Math.max(0, of - used);
    return left > 0 ? "فاضلك " + digits(left) + " دقيقة كلام النهارده من " + digits(of) : "دقايق الكلام بتاعة النهارده خلصت (" + digits(of) + ")";
  }
  function verText() { var v = num(pcall("ver")); return v != null && v > 0 ? "نسختك " + digits(Math.floor(v)) : ""; }
  /** her state in one Egyptian line (no names) */
  function statusText() {
    var mine = !W.FaridaHis || W.FaridaHis.asks();   // build 141: the internet is his to know (his.js)
    var parts = [batteryText(), tempText(), mine ? netText() : "", mine ? dataText() : "", minutesText(), verText()], out = [];
    for (var i = 0; i < parts.length; i++) if (parts[i]) out.push(parts[i]);
    return out.join("، ");
  }
  var DECL = {
    name: "how_are_you",
    description: "حالتك إنتي دلوقتي: البطارية والشحن، سخنة ولا لأ، النت (واي فاي البيت ولا داتا الموبايل) والـ NAS بيرد ولا لأ، " +
      "دقايق الكلام الفاضلة النهارده، ونسختك. ناديها لما يسألك عن نفسك: «عاملة إيه؟» (لو قصده حالك بجد، مش سلام)، «حاسة بإيه؟»، " +
      "«الشحن عندك كام؟»، «إنتي سخنة؟»، «إنتي على واي فاي البيت؟»، «فاضلك كام دقيقة كلام؟»، «إنتي نسخة كام؟». ردي بجملة أو اتنين " +
      "بشخصيتك (جعانة، بتاكلي كهربا، شبعانة، سخنة) وقولي المهم بس.",
    parameters: { type: "OBJECT", properties: {} }
  };
  function howAreYou() {
    var text = statusText();
    // a glance while she answers: her props only, her face stays with the talk
    var k = st.hot ? "sweat" : st.hungry ? "battery" : st.on && B.level != null ? (B.level >= LINE.full ? "sparkles" : "bolt") : "";
    if (k) show(k, { face: false, force: true, why: "how_are_you" });
    note("how_are_you");
    return { result: "(حالتك دلوقتي: " + text + ". ردي في جملة أو اتنين بشخصيتك وبخفة: قولي المهم بس أو اللي سأل عنه بالظبط، من غير ما تعدّي الأرقام كلها)" };
  }
  /** the context fact (G4): «البطارية ٦٥٪ وبتشحن» */
  function contextText() {
    if (B.level == null || now() - B.at > T.feedOld) return "";
    var s = "البطارية " + digits(B.level) + "٪" + (st.on ? (B.level >= LINE.full ? " ومليانة في الشاحن" : " وبتشحن") : " ومش في الشاحن");
    if (st.hot && B.temp != null) s += " والتابلت سخن (" + digits(Math.round(B.temp)) + " درجة)";
    return s;
  }

  // ---------------------------------------------------------------- the part
  var Body = W.Body = {
    API: 1,
    LINE: LINE, T: T,
    ownsWeather: true,   // her weather moments are here (fx.js may leave its own rain / snow / sweat to body.js)
    counts: counts, log: log,
    get B() { return { level: B.level, plugged: B.plugged, charging: B.charging, temp: B.temp, at: B.at, src: B.src }; },
    get st() { return { on: st.on, hungry: st.hungry, starving: st.starving, hot: st.hot, fullDone: st.fullDone, eatPending: st.eatPending,
      awwPending: st.awwPending, fullPending: st.fullPending, base: st.base, seenAt: st.seenAt, speaking: st.speaking, wx: !!st.wx }; },
    get mem() { var o = {}, k; for (k in mem) if (mem.hasOwnProperty(k)) o[k] = mem[k]; return o; },
    /** "" (no reading yet) | starving | hungry | hot | full | charging | ok */
    get mood() {
      if (B.level == null) return "";
      return st.starving ? "starving" : st.hungry ? "hungry" : st.hot ? "hot" : st.on ? (B.level >= LINE.full ? "full" : "charging") : "ok";
    },
    /** a battery reading by hand (tests, or another source): {level, charging, plugged, temp} */
    feed: function (b, src) { return feed(b, src || "native"); },
    pickWeather: pickWeather,
    statusText: statusText,
    contextText: contextText,
    howAreYou: howAreYou,
    tick: tick,
    look: function () { look(); }
  };

  try {
    load();
    st.started = now();
    var P = plug();
    if (P && typeof P.on === "function") {
      P.on("native", function (d) {
        if (!d || typeof d !== "object") return;
        if (d.net) st.net = d.net;
        if (d.data) st.data = d.data;
        if (d.battery) feed(d.battery, "native");
      });
      P.on("home", function (h) {
        if (!h || typeof h !== "object") return;
        var w = h.weather && typeof h.weather === "object" ? h.weather : null;
        if (w && !w.air && h.air && typeof h.air === "object") w = { now: w.now, hours: w.hours, air: h.air };
        st.wx = w;
        weather(now());
      });
      P.on("seen", function () { st.seenAt = now(); look(st.seenAt); weather(st.seenAt); });   // who it was: never kept
      P.on("speaking", function (d) { st.speaking = !!(d && d.on); if (st.speaking) look(); });
      P.on("open", function () { look(); });
      P.on("close", function () { st.speaking = false; setTimeout(tick, 1500); });
      P.on("resume", function () { tick(); });
    }
    pcall("tool", DECL, howAreYou);
    pcall("context", "battery", contextText, 60);
    setInterval(tick, T.tick);
    setTimeout(tick, 1500);
  } catch (e) { err(e, "load"); }
})();
