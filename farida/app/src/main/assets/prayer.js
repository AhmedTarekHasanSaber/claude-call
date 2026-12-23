// prayer.js: «فريدة»'s prayer times and the Hijri date, computed on the tablet itself (build 9, ideas.md #5).
// The Egyptian General Authority of Survey's way (EGAS): Fajr with the sun 19.5° below the horizon, Isha at 17.5°, Asr
// when a thing's shadow is its own length plus its noon shadow (Shafi'i, factor 1), sunrise and Maghrib with the sun's
// upper edge on the horizon (50′: refraction + half the disc), Dhuhr at the transit; every time rounded to the nearest
// minute, like the published Egyptian timetables (test.js checks EGAS's Cairo times to the minute). The sun: the NOAA /
// Meeus textbook formulas (written here, no library code). The place: home.json's `loc` when the NAS sends one (then kept
// in localStorage "prayerLoc"), else "prayerLoc", else Cairo's centre. The clock: the tablet's own (Africa/Cairo), so the
// times follow the clock on her screen; an old tzdata without Egypt's summer time moves both the same way.
// Hijri: the WebView's Intl Umm al-Qura calendar when it really has one (resolvedOptions().calendar), else the tabular
// civil calendar (±1 day); localStorage "hijriAdjust" (−2 … +2 days) moves it when Egypt's sighting differs.
// What she gets through plug.js: the tool prayer_times, the screen "prayer" («وريني مواعيد الصلاة»), two facts for her
// prompt («النهارده ١٠ رجب ١٤٤٨»، «الصلاة الجاية العصر ٢:٤٠»), a line under the date on the clock page, and at each prayer
// time 3 calm minutes: none of her sounds (policy "sounds"; an alarm he set himself still rings), no police act, no
// greeting (policies "police", "greet"); a card, calm eyes and a small sign over them: a soft crescent after dark, a mosque by
// day (he said Dec 23 «ليه عاملة شكل هلال والدنيا نهار اصلا»). Never an adhan (Yasmina is the house's
// speaker) and never a word on her own (R1): she tells the times when he asks.
// window.Prayer = {times(date), next(now), prev(now), current(now), quiet(now), hijri(date), ramadan(date), loc(), …}.
// Plain ES5 on purpose (the tablet's old WebView); one IIFE; loading it never throws; no interval of its own while
// plug.js ticks ("minute"); nothing leaves the tablet (the place is never logged or sent).
(function () {
  "use strict";
  var W = window;
  if (W.Prayer && W.Prayer.API) return;   // loaded twice: the first one stays

  // ---------------------------------------------------------------- constants
  var AR = "٠١٢٣٤٥٦٧٨٩";
  var ORDER = ["fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha"];
  var PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
  var NAMES = { fajr: "الفجر", sunrise: "الشروق", dhuhr: "الضهر", asr: "العصر", maghrib: "المغرب", isha: "العشا" };
  var EN = { fajr: "Fajr", sunrise: "Sunrise", dhuhr: "Dhuhr", asr: "Asr", maghrib: "Maghrib", isha: "Isha" };
  var METHOD = { name: "EGAS", fajr: 19.5, isha: 17.5, asr: 1, horizon: 50 / 60 };
  var CAIRO = { lat: 30.0444, lon: 31.2357 };   // Cairo's centre (never a home's place)
  var QUIET_MS = 3 * 60000, SOON_MS = 10 * 60000, IMSAK_MS = 10 * 60000, CARD_MS = 30000;
  var LOC_KEY = "prayerLoc", ADJ_KEY = "hijriAdjust", LANG_KEY = "prayerLineLang";
  var H_MONTHS = ["محرم", "صفر", "ربيع الأول", "ربيع التاني", "جمادى الأولى", "جمادى التانية", "رجب", "شعبان", "رمضان", "شوال",
    "ذو القعدة", "ذو الحجة"];
  var H_MONTHS_EN = ["Muharram", "Safar", "Rabi I", "Rabi II", "Jumada I", "Jumada II", "Rajab", "Shaban", "Ramadan", "Shawwal",
    "Dhul Qadah", "Dhul Hijjah"];
  var DAYS = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  var WHICH = ["next", "all", "fajr", "sunrise", "dhuhr", "asr", "maghrib", "isha", "hijri"];
  var ALIAS = { "الجاية": "next", "الجاي": "next", "كلها": "all", "كل": "all", "الفجر": "fajr", "فجر": "fajr", "الشروق": "sunrise",
    "شروق": "sunrise", "الضهر": "dhuhr", "الظهر": "dhuhr", "ضهر": "dhuhr", "ظهر": "dhuhr", "العصر": "asr", "عصر": "asr",
    "المغرب": "maghrib", "مغرب": "maghrib", "العشا": "isha", "العشاء": "isha", "عشا": "isha", "هجري": "hijri", "الهجري": "hijri",
    zuhr: "dhuhr", zohr: "dhuhr", duhr: "dhuhr", thuhr: "dhuhr", noon: "dhuhr", magrib: "maghrib", maghreb: "maghrib",
    sunset: "maghrib", iftar: "maghrib", ishaa: "isha", shuruq: "sunrise", shorouk: "sunrise", imsak: "fajr", date: "hijri", today: "all" };

  // Phosphor "fill" icons (MIT, @phosphor-icons/core 2.1.1), path data inlined
  var ICON = {
    mosque: "M224,128a23.84,23.84,0,0,0-8,1.38V128c0-41.78-31.07-62.46-53.76-77.56C148.16,41.06,136,33,136,24a8,8,0,0,0-16,0c0,9-12.16,17.06-26.24,26.44C71.07,65.54,40,86.22,40,128v1.38A24,24,0,0,0,8,152v56a8,8,0,0,0,8,8H72a8,8,0,0,0,8-8V176a16,16,0,0,1,32,0v32a8,8,0,0,0,8,8h16a8,8,0,0,0,8-8V176a16,16,0,0,1,32,0v32a8,8,0,0,0,8,8h56a8,8,0,0,0,8-8V152A24,24,0,0,0,224,128ZM40,200H24V152a8,8,0,0,1,16,0Zm192,0H216V152a8,8,0,0,1,16,0Z",
    moonStars: "M240,96a8,8,0,0,1-8,8H216v16a8,8,0,0,1-16,0V104H184a8,8,0,0,1,0-16h16V72a8,8,0,0,1,16,0V88h16A8,8,0,0,1,240,96ZM144,56h8v8a8,8,0,0,0,16,0V56h8a8,8,0,0,0,0-16h-8V32a8,8,0,0,0-16,0v8h-8a8,8,0,0,0,0,16Zm65.14,94.33A88.07,88.07,0,0,1,105.67,46.86a8,8,0,0,0-10.6-9.06A96,96,0,1,0,218.2,160.93a8,8,0,0,0-9.06-10.6Z",
    sunHorizon: "M248,160a8,8,0,0,1-8,8H16a8,8,0,0,1,0-16H56.45a73.54,73.54,0,0,1-.45-8,72,72,0,0,1,144,0,73.54,73.54,0,0,1-.45,8H240A8,8,0,0,1,248,160Zm-40,32H48a8,8,0,0,0,0,16H208a8,8,0,0,0,0-16ZM80.84,59.58a8,8,0,0,0,14.32-7.16l-8-16a8,8,0,0,0-14.32,7.16ZM20.42,103.16l16,8a8,8,0,1,0,7.16-14.31l-16-8a8,8,0,1,0-7.16,14.31ZM216,112a8,8,0,0,0,3.57-.84l16-8a8,8,0,1,0-7.16-14.31l-16,8A8,8,0,0,0,216,112ZM164.42,63.16a8,8,0,0,0,10.74-3.58l8-16a8,8,0,0,0-14.32-7.16l-8,16A8,8,0,0,0,164.42,63.16Z",
    sun: "M120,40V16a8,8,0,0,1,16,0V40a8,8,0,0,1-16,0Zm8,24a64,64,0,1,0,64,64A64.07,64.07,0,0,0,128,64ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-16-16A8,8,0,0,0,42.34,53.66Zm0,116.68-16,16a8,8,0,0,0,11.32,11.32l16-16a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l16-16a8,8,0,0,0-11.32-11.32l-16,16A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32-11.32ZM48,128a8,8,0,0,0-8-8H16a8,8,0,0,0,0,16H40A8,8,0,0,0,48,128Zm80,80a8,8,0,0,0-8,8v24a8,8,0,0,0,16,0V216A8,8,0,0,0,128,208Zm112-88H216a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Z",
    sunDim: "M120,40V32a8,8,0,0,1,16,0v8a8,8,0,0,1-16,0Zm8,24a64,64,0,1,0,64,64A64.07,64.07,0,0,0,128,64ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-8-8A8,8,0,0,0,50.34,61.66Zm0,116.68-8,8a8,8,0,0,0,11.32,11.32l8-8a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l8-8a8,8,0,0,0-11.32-11.32l-8,8A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l8,8a8,8,0,0,0,11.32-11.32ZM40,120H32a8,8,0,0,0,0,16h8a8,8,0,0,0,0-16Zm88,88a8,8,0,0,0-8,8v8a8,8,0,0,0,16,0v-8A8,8,0,0,0,128,208Zm96-88h-8a8,8,0,0,0,0,16h8a8,8,0,0,0,0-16Z",
    moon: "M235.54,150.21a104.84,104.84,0,0,1-37,52.91A104,104,0,0,1,32,120,103.09,103.09,0,0,1,52.88,57.48a104.84,104.84,0,0,1,52.91-37,8,8,0,0,1,10,10,88.08,88.08,0,0,0,109.8,109.8,8,8,0,0,1,10,10Z"
  };
  var TILE_ICON = { fajr: "moonStars", sunrise: "sunHorizon", dhuhr: "sun", asr: "sunDim", maghrib: "sunHorizon", isha: "moon" };
  // the thin crescent prop (drawn here: a circle r 40 at 50,50 minus a circle r 37.5 at 58,44; 100×100 box)
  var CRESCENT = "M39.43,11.42A40,40,0,1,0,84.07,70.95A37.5,37.5,0,1,1,39.43,11.42Z";
  var RING_C = 2 * Math.PI * 46;   // the countdown ring's length (r 46 in a 100×100 box)

  // ---------------------------------------------------------------- small helpers
  function plug() { var p = W.FaridaPlug; return p && typeof p === "object" ? p : null; }
  function report(e, where) {
    try { var p = plug(); if (p && typeof p.err === "function") p.err(e, "prayer" + (where ? " " + where : "")); } catch (x) {}
  }
  function isDate(d) { return !!(d && typeof d.getTime === "function" && isFinite(d.getTime())); }
  function toDate(v) {
    if (isDate(v)) return new Date(v.getTime());
    if (typeof v === "number" && isFinite(v)) return new Date(v);
    return null;
  }
  /** the plug clock (tests set FaridaPlug.clock), else the tablet's */
  function nowDate() {
    var p = plug();
    try { if (p && typeof p.now === "function") { var d = toDate(p.now()); if (d) return d; } } catch (e) {}
    return new Date();
  }
  function num(v) {
    var n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? +v : NaN;
    return isFinite(n) ? n : null;
  }
  function digits(s) { return String(s == null ? "" : s).replace(/[0-9]/g, function (c) { return AR.charAt(+c); }); }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function store() { try { return W.localStorage || null; } catch (e) { return null; } }
  function getItem(k) { var ls = store(); if (!ls) return null; try { return ls.getItem(k); } catch (e) { return null; } }
  function setItem(k, v) { var ls = store(); if (!ls) return false; try { ls.setItem(k, v); return true; } catch (e) { return false; } }
  function dayKey(d) { return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
  /** noon of the local day `n` days from d's (noon: Egypt's summer time starts at midnight, a midnight may not exist) */
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12, 0, 0, 0); }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  // ---------------------------------------------------------------- the sun (NOAA / Meeus, degrees and minutes)
  var RAD = Math.PI / 180;
  function sin(d) { return Math.sin(d * RAD); }
  function cos(d) { return Math.cos(d * RAD); }
  function tan(d) { return Math.tan(d * RAD); }
  function asin(x) { return Math.asin(x) / RAD; }
  function acos(x) { return Math.acos(x) / RAD; }
  function atan(x) { return Math.atan(x) / RAD; }
  /** the Julian day at 0h UT of a Gregorian date */
  function julian(y, m, d) {
    if (m <= 2) { y -= 1; m += 12; }
    var A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4);
    return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5;
  }
  /** the sun at a moment (Julian day, UT): its declination (°) and the equation of time (minutes) */
  function sun(jd) {
    var T = (jd - 2451545) / 36525;
    var L0 = ((280.46646 + T * (36000.76983 + T * 0.0003032)) % 360 + 360) % 360;
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var C = sin(M) * (1.914602 - T * (0.004817 + 0.000014 * T)) + sin(2 * M) * (0.019993 - 0.000101 * T) + sin(3 * M) * 0.000289;
    var omega = 125.04 - 1934.136 * T;
    var lambda = L0 + C - 0.00569 - 0.00478 * sin(omega);
    var eps = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - T * 0.001813))) / 60) / 60 + 0.00256 * cos(omega);
    var y = tan(eps / 2);
    y *= y;
    var eqt = 4 * (y * sin(2 * L0) - 2 * e * sin(M) + 4 * e * y * sin(M) * cos(2 * L0) - 0.5 * y * y * sin(4 * L0) -
      1.25 * e * e * sin(2 * M)) / RAD;
    return { decl: asin(sin(eps) * sin(lambda)), eqt: eqt };
  }
  /** one local date's six times in minutes after 0h UT of that date (null where the sun never gets there) */
  function dayMinutes(y, m, d, lat, lon) {
    var jd0 = julian(y, m, d), i;
    function transit(t) { return 720 - 4 * lon - sun(jd0 + t / 1440).eqt; }
    function hourAngle(alt, t) {   // minutes between the transit and the sun at `alt`
      var s = sun(jd0 + t / 1440), c = (sin(alt) - sin(lat) * sin(s.decl)) / (cos(lat) * cos(s.decl));
      return c < -1 || c > 1 ? NaN : 4 * acos(c);
    }
    var noon = 720 - 4 * lon;
    for (i = 0; i < 6; i++) noon = transit(noon);
    function at(alt, side) {   // side -1: before the transit, +1: after; each step at the sun of the last estimate
      var t = noon + side * 360;
      for (var k = 0; k < 6; k++) {
        var h = hourAngle(alt, t);
        if (!isFinite(h)) return null;
        t = transit(t) + side * h;
      }
      return t;
    }
    function asr() {   // the shadow = METHOD.asr × the thing + its noon shadow
      var t = noon + 200;
      for (var k = 0; k < 6; k++) {
        var s = sun(jd0 + t / 1440), h = hourAngle(atan(1 / (METHOD.asr + tan(Math.abs(lat - s.decl)))), t);
        if (!isFinite(h)) return null;
        t = transit(t) + h;
      }
      return t;
    }
    return { fajr: at(-METHOD.fajr, -1), sunrise: at(-METHOD.horizon, -1), dhuhr: noon, asr: asr(),
      maghrib: at(-METHOD.horizon, 1), isha: at(-METHOD.isha, 1) };
  }

  // ---------------------------------------------------------------- the place
  var homeLoc = null, storedRaw = null, storedVal = null;
  function mkLoc(lat, lon, from) {
    lat = num(lat); lon = num(lon);
    if (lat == null || lon == null || Math.abs(lat) > 65 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) return null;
    return { lat: lat, lon: lon, from: from };
  }
  /** {lat, lon} | {latitude, longitude} | [lat, lon] | "lat,lon" */
  function locOf(o, from) {
    if (o == null) return null;
    if (typeof o === "string") { var p = o.split(","); return p.length === 2 ? mkLoc(p[0], p[1], from) : null; }
    if (Object.prototype.toString.call(o) === "[object Array]") return o.length >= 2 ? mkLoc(o[0], o[1], from) : null;
    if (typeof o === "object") {
      return mkLoc(o.lat != null ? o.lat : o.latitude, o.lon != null ? o.lon : o.lng != null ? o.lng : o.longitude, from);
    }
    return null;
  }
  /** the NAS's home.json: `loc`, or lat / lon at its top or in its weather */
  function locFromHome(h) {
    if (!h || typeof h !== "object") return null;
    var w = h.weather && typeof h.weather === "object" ? h.weather : null;
    return locOf(h.loc, "home") || (h.lat != null ? locOf(h, "home") : null) ||
      (w ? locOf(w.loc, "home") || (w.lat != null ? locOf(w, "home") : null) : null);
  }
  function storedLoc() {
    var raw = getItem(LOC_KEY);
    if (raw === storedRaw) return storedVal;
    storedRaw = raw;
    var v = raw;
    try { v = raw ? JSON.parse(raw) : null; } catch (e) { v = raw; }
    storedVal = locOf(v, "stored");
    return storedVal;
  }
  /** where the times are for: {lat, lon, from: "home" | "stored" | "default"} */
  function loc() {
    var l = homeLoc || storedLoc() || { lat: CAIRO.lat, lon: CAIRO.lon, from: "default" };
    return { lat: l.lat, lon: l.lon, from: l.from };
  }
  /** keeps a place on the tablet (localStorage "prayerLoc"); -> true when it is valid */
  function setLoc(lat, lon) {
    var l = mkLoc(lat, lon, "stored");
    if (!l) return false;
    setItem(LOC_KEY, JSON.stringify({ lat: l.lat, lon: l.lon }));
    return true;
  }

  // ---------------------------------------------------------------- the times
  var cache = {}, cacheN = 0;
  function hmAr(d) { return isDate(d) ? digits((d.getHours() % 12 || 12) + ":" + pad2(d.getMinutes())) : "—"; }   // «٢:٤٠»
  function hmEn(d) { return isDate(d) ? (d.getHours() % 12 || 12) + ":" + pad2(d.getMinutes()) + (d.getHours() < 12 ? " AM" : " PM") : "—"; }
  function hm24(d) { return isDate(d) ? pad2(d.getHours()) + ":" + pad2(d.getMinutes()) : "--:--"; }
  function item(k, at, day) {
    return { key: k, name: NAMES[k], en: EN[k], at: at, text: hmAr(at), en12: hmEn(at), hm: hm24(at), prayer: k !== "sunrise", day: day };
  }
  /** times(date, where?): the local date of `date` (the tablet's clock): {date: "2026-12-19", loc, fajr … isha (Dates, to
   *  the minute; null where the sun never gets there), imsak (Fajr − 10 min), list: [{key, name, en, at, text, en12, hm}]} */
  function times(date, where) {
    var d = toDate(date) || nowDate(), L = where && locOf(where, where.from || "given") || loc();
    var y = d.getFullYear(), m = d.getMonth() + 1, dd = d.getDate(), key = y + "-" + m + "-" + dd + "|" + L.lat + "|" + L.lon;
    var mins = cache[key];
    if (!mins) {
      if (++cacheN > 60) { cache = {}; cacheN = 1; }
      mins = cache[key] = dayMinutes(y, m, dd, L.lat, L.lon);
    }
    var base = Date.UTC(y, m - 1, dd), out = { date: dayKey(d), loc: { lat: L.lat, lon: L.lon, from: L.from }, list: [] };
    for (var i = 0; i < ORDER.length; i++) {
      var k = ORDER[i], v = mins[k];
      out[k] = v == null || !isFinite(v) ? null : new Date(Math.round((base + v * 60000) / 60000) * 60000);   // nearest minute
      out.list.push(item(k, out[k], 0));
    }
    out.imsak = out.fajr ? new Date(out.fajr.getTime() - IMSAK_MS) : null;
    return out;
  }
  /** the next prayer after `now` (sunrise too with {sunrise: true}): {key, name, en, at, text, en12, ms, mins, tomorrow} */
  function next(now, opts) {
    var t = toDate(now) || nowDate(), ms = t.getTime(), keys = opts && opts.sunrise ? ORDER : PRAYERS;
    for (var dd = 0; dd <= 1; dd++) {
      var tt = times(addDays(t, dd));
      for (var i = 0; i < keys.length; i++) {
        var at = tt[keys[i]];
        if (at && at.getTime() > ms) {
          var r = item(keys[i], at, dd);
          r.ms = at.getTime() - ms;
          r.mins = Math.ceil(r.ms / 60000);
          r.tomorrow = dd === 1;
          return r;
        }
      }
    }
    return null;
  }
  /** the last prayer at or before `now` (yesterday's Isha before Fajr) */
  function prev(now) {
    var t = toDate(now) || nowDate(), ms = t.getTime();
    for (var dd = 0; dd >= -1; dd--) {
      var tt = times(addDays(t, dd));
      for (var i = PRAYERS.length - 1; i >= 0; i--) {
        var at = tt[PRAYERS[i]];
        if (at && at.getTime() <= ms) return item(PRAYERS[i], at, dd);
      }
    }
    return null;
  }
  /** the prayer whose 3 calm minutes are on now ({…, until}), else null */
  function current(now) {
    var t = toDate(now) || nowDate(), p = prev(t);
    if (!p || t.getTime() - p.at.getTime() >= QUIET_MS) return null;
    p.until = new Date(p.at.getTime() + QUIET_MS);
    return p;
  }
  function quiet(now) { try { return !!current(now); } catch (e) { report(e, "quiet"); return false; } }

  // ---------------------------------------------------------------- the Hijri date
  var H_EPOCH = 1948439.5;   // 1 Muharram 1 AH of the civil tabular calendar (Friday 16 July 622, Julian)
  function gregToJdn(y, m, d) {
    var a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }
  function hijriToJd(y, m, d) { return d + Math.ceil(29.5 * (m - 1)) + (y - 1) * 354 + Math.floor((3 + 11 * y) / 30) + H_EPOCH - 1; }
  /** the tabular civil calendar (leap years 2, 5, 7, 10, 13, 16, 18, 21, 24, 26, 29 of 30): jd at 0h */
  function tabular(jd) {
    jd = Math.floor(jd) + 0.5;
    var y = Math.floor((30 * (jd - H_EPOCH) + 10646) / 10631);
    var m = Math.min(12, Math.ceil((jd - (29 + hijriToJd(y, 1, 1))) / 29.5) + 1);
    return { y: y, m: m, d: jd - hijriToJd(y, m, 1) + 1 };
  }
  var uq;   // undefined: not tried yet; null: this WebView has no Umm al-Qura calendar
  function uqFormat() {
    if (uq !== undefined) return uq;
    uq = null;
    try {
      var I = "Intl" in W ? W.Intl : typeof Intl !== "undefined" ? Intl : null;   // (window.Intl; a bare context: its own)
      if (!I || typeof I.DateTimeFormat !== "function") return uq;
      var f = new I.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric" });
      var ro = typeof f.resolvedOptions === "function" ? f.resolvedOptions() : null;
      if (ro && ro.calendar === "islamic-umalqura" && typeof f.formatToParts === "function") uq = f;
    } catch (e) { uq = null; }
    return uq;
  }
  function latinNum(s) {
    s = String(s == null ? "" : s).replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 0x660); })
      .replace(/[\u06F0-\u06F9]/g, function (c) { return String(c.charCodeAt(0) - 0x6F0); }).replace(/[^0-9]/g, "");
    return s ? parseInt(s, 10) : NaN;
  }
  function viaIntl(d) {
    var f = Prayer.useIntl === false ? null : uqFormat();
    if (!f) return null;
    try {
      var parts = f.formatToParts(d), o = {};
      for (var i = 0; i < parts.length; i++) {
        var ty = parts[i] && parts[i].type;
        if (ty === "day" || ty === "month" || ty === "year") o[ty] = latinNum(parts[i].value);
      }
      if (!(o.day >= 1 && o.day <= 30 && o.month >= 1 && o.month <= 12 && o.year > 1300 && o.year < 1700)) return null;
      return { y: o.year, m: o.month, d: o.day };
    } catch (e) { return null; }
  }
  /** localStorage "hijriAdjust": whole days, −2 … +2 (0 when unset or not a number) */
  function adjust() {
    var v = parseInt(getItem(ADJ_KEY), 10);
    return isFinite(v) ? Math.max(-2, Math.min(2, v)) : 0;
  }
  /** hijri(date) -> {d, m, y, month, monthEn, text «١٠ رجب ١٤٤٨», short «١٠ رجب», en "10 Rajab 1448", how: "intl" | "tabular", adjust} */
  function hijri(date) {
    var d = toDate(date) || nowDate(), adj = adjust(), n = addDays(d, adj);
    var jd = gregToJdn(n.getFullYear(), n.getMonth() + 1, n.getDate()) - 0.5, h = viaIntl(n), how = "intl";
    if (h && Math.abs(hijriToJd(h.y, h.m, h.d) - jd) > 3) h = null;   // an ICU that answers nonsense: not believed
    if (!h) { h = tabular(jd); how = "tabular"; }
    var mo = H_MONTHS[h.m - 1], moEn = H_MONTHS_EN[h.m - 1];
    return { d: h.d, m: h.m, y: h.y, month: mo, monthEn: moEn, text: digits(h.d) + " " + mo + " " + digits(h.y), short: digits(h.d) + " " + mo,
      en: h.d + " " + moEn + " " + h.y, how: how, adjust: adj };
  }
  /** in Ramadan: {day, imsak, iftar, hijri}; else null */
  function ramadan(date) {
    var d = toDate(date) || nowDate(), h = hijri(d);
    if (h.m !== 9) return null;
    var t = times(d);
    return { day: h.d, imsak: t.imsak, iftar: t.maghrib, hijri: h };
  }
  function gregAr(d) { return DAYS[d.getDay()] + " " + digits(d.getDate()) + " " + MONTHS[d.getMonth()] + " " + digits(d.getFullYear()); }

  // ---------------------------------------------------------------- words
  function minsAr(n) { return n === 1 ? "دقيقة" : n === 2 ? "دقيقتين" : n <= 10 ? digits(n) + " دقايق" : digits(n) + " دقيقة"; }
  function hoursAr(n) { return n === 1 ? "ساعة" : n === 2 ? "ساعتين" : n <= 10 ? digits(n) + " ساعات" : digits(n) + " ساعة"; }
  /** a span in Egyptian words, minutes rounded up: «دقيقتين»، «ربع ساعة»، «ساعة ونص»، «ساعتين و٥ دقايق» */
  function leftAr(ms) {
    var m = Math.ceil(Math.max(0, ms) / 60000);
    if (m < 1) return "أقل من دقيقة";
    if (m < 60) return m === 15 ? "ربع ساعة" : m === 30 ? "نص ساعة" : minsAr(m);
    var h = Math.floor(m / 60), r = m % 60;
    return hoursAr(h) + (!r ? "" : r === 15 ? " وربع" : r === 30 ? " ونص" : " و" + minsAr(r));
  }
  function leftEn(ms) {
    var m = Math.max(1, Math.ceil(ms / 60000));
    if (m < 60) return m + " min";
    var h = Math.floor(m / 60), r = m % 60;
    return h + " h" + (r && h < 10 ? " " + r + " min" : "");
  }
  function whichOf(v) {
    var s = String(v == null ? "" : v).trim().toLowerCase();
    if (!s) return "next";
    if (WHICH.indexOf(s) >= 0) return s;
    return ALIAS.hasOwnProperty(s) ? ALIAS[s] : "next";
  }

  // ---------------------------------------------------------------- her answers and facts
  /** the tool's answer: {which: next | all | fajr … isha | hijri, day: today | tomorrow} -> short Egyptian words for her */
  function answer(args, when) {
    args = args && typeof args === "object" ? args : {};
    var now = toDate(when) || nowDate(), w = whichOf(args.which);
    var tom = /^(tomorrow|بكرة|بكره)$/i.test(String(args.day == null ? "" : args.day).trim());
    if (w === "next" && tom) w = "all";
    var day = tom ? addDays(now, 1) : now, word = tom ? "بكرة" : "النهارده", h = hijri(day), t = times(day), out, c, n;
    var fast = h.m === 9;
    if (w === "hijri") {
      out = word + " " + h.text + " هجري، يعني " + gregAr(day) + ".";
      if (fast) out += " الإمساك الساعة " + hmAr(t.imsak) + " والفطار مع المغرب الساعة " + hmAr(t.maghrib) + ".";
      return out;
    }
    if (w === "all") {
      out = "مواعيد الصلاة " + word + " (" + h.text + "): " + ORDER.map(function (k) { return NAMES[k] + " " + hmAr(t[k]); }).join("، ") + ".";
      if (fast) out += " الإمساك " + hmAr(t.imsak) + " والفطار مع المغرب.";
      if (!tom) {
        c = current(now); n = next(now);
        if (c) out += " ودلوقتي وقت صلاة " + c.name + ".";
        else if (n) out += " الجاية " + n.name + (n.tomorrow ? " بكرة" : "") + " بعد " + leftAr(n.ms) + ".";
      }
      return out;
    }
    if (w === "next") {
      c = current(now); n = next(now);
      if (c) return "دلوقتي وقت صلاة " + c.name + "، أذّن الساعة " + c.text + "." + (n ? " واللي بعدها " + n.name + " الساعة " + n.text + "." : "");
      if (!n) return "مش قادرة أحسب الصلاة الجاية دلوقتي.";
      out = "الصلاة الجاية " + n.name + (n.tomorrow ? " بكرة" : "") + " الساعة " + n.text + "، فاضل عليها " + leftAr(n.ms) + ".";
      if (hijri(n.at).m === 9) out += n.key === "maghrib" ? " وده ميعاد الفطار." : n.key === "fajr" ? " والإمساك الساعة " + hmAr(new Date(n.at.getTime() - IMSAK_MS)) + "." : "";
      return out;
    }
    var at = t[w], nm = NAMES[w], tail = fast && w === "fajr" ? " والإمساك الساعة " + hmAr(t.imsak) + "." : fast && w === "maghrib" ? " وده ميعاد الفطار." : "";
    if (!at) return "مش هقدر أحسب " + nm + " " + word + " في المكان ده.";
    if (tom) return nm + " بكرة الساعة " + hmAr(at) + "." + tail;
    var ms = at.getTime() - now.getTime();
    if (ms > 0) return nm + " النهارده الساعة " + hmAr(at) + "، يعني بعد " + leftAr(ms) + "." + tail;
    if (w !== "sunrise" && -ms < QUIET_MS) return nm + " دلوقتي، أذّن الساعة " + hmAr(at) + ".";
    var t2 = times(addDays(now, 1))[w];
    return nm + " النهارده كان الساعة " + hmAr(at) + " (من " + leftAr(-ms) + ")" + (t2 ? "، وبكرة الساعة " + hmAr(t2) : "") + ".";
  }
  /** «النهارده ١٠ رجب ١٤٤٨» */
  function factHijri(when) { return "النهارده " + hijri(toDate(when) || nowDate()).text; }
  /** «الصلاة الجاية العصر ٢:٤٠» (in the calm minutes: «دلوقتي وقت صلاة العصر (أذّن ٢:٤٠)») */
  function factPrayer(when) {
    var now = toDate(when) || nowDate(), c = current(now);
    if (c) return "دلوقتي وقت صلاة " + c.name + " (أذّن " + c.text + "؛ علامة " + SIGN_AR[signOf(now)] + " الصغيرة اللي فوق عينيكي معناها كده، وبتروح بعد ٣ دقايق)";
    var n = next(now);
    if (!n) return "";
    var s = "الصلاة الجاية " + n.name + (n.tomorrow ? " بكرة" : "") + " " + n.text, p = prev(now);
    if (p && now.getTime() - p.at.getTime() < 30 * 60000) s += " (و" + p.name + " أذّن من " + leftAr(now.getTime() - p.at.getTime()) +
      (now.getTime() - p.at.getTime() < SIGN_MS ? "؛ علامة " + SIGN_AR[signOf(p.at)] + " اللي كانت فوق عينيكي كانت عشانه" : "") + ")";
    if (n.key === "maghrib" && hijri(n.at).m === 9) s += " وده ميعاد الفطار";
    return s;
  }
  var SIGN_AR = { moon: "الهلال", mosque: "الجامع" }, SIGN_MS = 8 * 60000;   // (he asked her what the sign was right after it had gone, and she made it up)
  function lineLang() { return getItem(LANG_KEY) === "ar" ? "ar" : "en"; }
  /** the clock page's line: English like the clock («10 Rajab 1448 · Asr 2:40 PM (in 48 min)»), or Arabic with
   *  localStorage "prayerLineLang" = "ar". state: "soon" (the last 10 min), "now" (the calm minutes), "" */
  function clockLine(when) {
    var now = toDate(when) || nowDate(), h = hijri(now), c = current(now), n = c ? null : next(now), ar = lineLang() === "ar";
    var r = { lang: ar ? "ar" : "en", state: c ? "now" : n && n.ms <= SOON_MS ? "soon" : "", date: ar ? h.text : h.en, what: "", when: "" };
    if (c) { r.what = ar ? c.name + " " + c.text : c.en + " " + c.en12; r.when = ar ? "دلوقتي" : "now"; }
    else if (n) { r.what = ar ? n.name + " " + n.text : n.en + " " + n.en12; r.when = ar ? "فاضل " + leftAr(n.ms) : "in " + leftEn(n.ms); }
    r.text = r.date + (r.what ? " · " + r.what + " (" + r.when + ")" : "");
    return r;
  }

  // ---------------------------------------------------------------- the tool
  var DECL = {
    name: "prayer_times",
    description: "مواعيد الصلاة والتاريخ الهجري، محسوبين على التابلت نفسه بطريقة الهيئة المصرية العامة للمساحة (مظبوطين بالدقيقة ومن غير نت). " +
      "ناديها لأي سؤال عن الصلاة أو الهجري بدل ما تخمّني: «الضهر امتى؟» = dhuhr، «فاضل قد إيه على المغرب؟» = maghrib، " +
      "«الصلاة الجاية امتى؟» = next، «مواعيد الصلاة النهارده» = all، «النهارده كام هجري؟» = hijri، ولو قال «بكرة» day = tomorrow. " +
      "قولي اللي يرجعلك في جملة قصيرة بطريقتك. ولو قال «وريني مواعيد الصلاة» هاتي الشاشة بـ show_screen (prayer).",
    parameters: { type: "OBJECT", properties: {
      which: { type: "STRING", enum: WHICH.slice(), description: "أنهي صلاة: next الجاية (لو ماحددش)، all كلهم، واحدة بالاسم، أو hijri للتاريخ الهجري" },
      day: { type: "STRING", enum: ["today", "tomorrow"], description: "today النهارده (لو ماقالش) أو tomorrow بكرة" } } }
  };
  function onTool(args) { return { result: answer(args) }; }

  // ---------------------------------------------------------------- the looks
  var CSS = [
    // the clock page's line, under the date (inside .info, out of its flex flow: app.js's layout doesn't move)
    "#clock .info{position:relative}",
    ".prayline{position:absolute;left:0;top:100%;white-space:nowrap;font:600 3vh/1.25 Manrope,system-ui,sans-serif;color:#8c8c8c;",
    "letter-spacing:.01em;direction:ltr;text-align:left;pointer-events:none;transition:color .6s,text-shadow .6s}",
    ".prayline b{font-weight:700;color:#d2d2d2;transition:color .6s}",
    ".prayline.ar{direction:rtl}",
    ".prayline.soon,.prayline.soon b,.prayline.now,.prayline.now b{color:#ffd666}",
    ".prayline.soon,.prayline.now{text-shadow:0 0 1.2vh rgba(255,214,102,.35)}",
    // the crescent over her eyes in the calm minutes (inside #faceBox: it follows her eyes onto a page's spot)
    ".praymoon{position:absolute;left:0;top:0;width:68px;height:68px;opacity:0;pointer-events:none;transition:opacity 2.4s ease}",
    ".praymoon svg{display:block;width:100%;height:100%;fill:#ffd666;filter:drop-shadow(0 0 8px rgba(255,214,102,.6))}",
    ".praymoon.on{opacity:.92}",
    ".praymoon.on svg{animation:praymoonGlow 4s ease-in-out infinite alternate}",
    ".praymoon.on.faint{opacity:.34}",
    ".praymoon.on.faint svg{animation:none}",
    "@keyframes praymoonGlow{from{filter:drop-shadow(0 0 5px rgba(255,214,102,.4))}to{filter:drop-shadow(0 0 16px rgba(255,214,102,.95))}}",
    // the screen «مواعيد الصلاة»
    ".prayscreen .prmoon{position:absolute;left:50%;top:1.4vh;width:6.6vh;height:6.6vh;margin-left:-3.3vh;fill:#3cf2e6;opacity:.85;",
    "filter:drop-shadow(0 0 1vh rgba(60,242,230,.55));transition:fill .8s,opacity .8s}",
    ".prayscreen .prayspot{position:absolute;left:50%;top:8.6vh;width:34vh;height:11vh;margin-left:-17vh}",
    ".prayscreen .prhead{position:absolute;left:0;right:0;top:21vh;display:flex;flex-direction:row;justify-content:center;align-items:center;direction:rtl}",
    ".prayscreen .prmosque{display:block;width:6vh;height:6vh;margin-left:1.8vh;fill:#3cf2e6;filter:drop-shadow(0 0 1vh rgba(60,242,230,.5))}",
    ".prayscreen .prhijri{font:700 6.2vh/1.1 Manrope,system-ui,sans-serif;color:#fff;white-space:nowrap}",
    ".prayscreen .prgreg{position:absolute;left:0;right:0;top:29vh;text-align:center;font:500 3.2vh/1.2 Manrope,system-ui,sans-serif;color:#9a9a9a}",
    ".prayscreen .prhero{position:absolute;left:50%;top:35vh;width:60vh;margin-left:-30vh;text-align:center}",
    ".prayscreen .prring{position:relative;width:26vh;height:26vh;margin:0 auto}",
    ".prayscreen .prring svg{display:block;width:100%;height:100%;transform:rotate(-90deg)}",
    ".prayscreen .prring .trk{fill:none;stroke:#1d1d1d;stroke-width:4}",
    ".prayscreen .prring .arc{fill:none;stroke:#3cf2e6;stroke-width:4;stroke-linecap:round;stroke-dasharray:" + RING_C.toFixed(2) + ";",
    "transition:stroke-dashoffset .9s cubic-bezier(.22,1,.36,1),stroke .8s;filter:drop-shadow(0 0 .8vh rgba(60,242,230,.65))}",
    ".prayscreen .prin{position:absolute;left:0;top:0;width:100%;height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center}",
    ".prayscreen .prnn{font:600 3.6vh/1.2 Manrope,system-ui,sans-serif;color:#3cf2e6;white-space:nowrap}",
    ".prayscreen .prnt{font:700 7.4vh/1.05 Manrope,system-ui,sans-serif;color:#fff;white-space:nowrap}",
    ".prayscreen .prleft{margin-top:1.4vh;font:600 3.4vh/1.2 Manrope,system-ui,sans-serif;color:#dcdcdc;white-space:nowrap}",
    ".prayscreen .prrow{position:absolute;left:0;right:0;top:68vh;display:flex;flex-direction:row;justify-content:center;direction:rtl}",
    ".prayscreen .prt{box-sizing:border-box;width:12.6vw;margin:0 .7vw;padding:1.4vh .4vw 1.6vh;border-radius:2.4vh;border:1px solid #1f1f1f;",
    "background:#0b0b0b;text-align:center;transition:opacity .6s,border-color .6s,background .6s,box-shadow .6s}",
    ".prayscreen .prt svg{display:block;width:4.2vh;height:4.2vh;margin:0 auto .6vh;fill:#8c8c8c;transition:fill .6s}",
    ".prayscreen .prt .nm{font:600 2.9vh/1.2 Manrope,system-ui,sans-serif;color:#c8c8c8;white-space:nowrap}",
    ".prayscreen .prt .tm{margin-top:.3vh;font:700 5vh/1.15 Manrope,system-ui,sans-serif;color:#ededed;white-space:nowrap}",
    ".prayscreen .prt.sun .nm{color:#9a9a9a}",
    ".prayscreen .prt.past{opacity:.42}",
    ".prayscreen .prt.next{border-color:rgba(60,242,230,.6);background:#0a1a19;box-shadow:0 0 3vh rgba(60,242,230,.25)}",
    ".prayscreen .prt.next svg,.prayscreen .prt.next .nm{fill:#3cf2e6;color:#3cf2e6}",
    ".prayscreen.soon .prring .arc,.prayscreen.now .prring .arc{stroke:#ffd666;filter:drop-shadow(0 0 .9vh rgba(255,214,102,.7))}",
    ".prayscreen.soon .prnn,.prayscreen.now .prnn,.prayscreen.now .prleft{color:#ffd666}",
    ".prayscreen.soon .prt.next,.prayscreen .prt.now{border-color:rgba(255,214,102,.65);background:#1a1608;box-shadow:0 0 3vh rgba(255,214,102,.25)}",
    ".prayscreen.soon .prt.next svg,.prayscreen.soon .prt.next .nm,.prayscreen .prt.now svg,.prayscreen .prt.now .nm{fill:#ffd666;color:#ffd666}",
    ".prayscreen.now .prmoon{fill:#ffd666;opacity:1;filter:drop-shadow(0 0 1.6vh rgba(255,214,102,.85))}"
  ].join("");
  function css() {
    var d = W.document;
    if (!d || d.getElementById("prayerStyle")) return;
    var st = d.createElement("style");
    st.id = "prayerStyle";
    st.textContent = CSS;
    (d.head || d.documentElement).appendChild(st);
  }
  function svgOf(path, cls) { return '<svg class="' + (cls || "") + '" viewBox="0 0 256 256" aria-hidden="true"><path d="' + path + '"/></svg>'; }

  // ---- the clock page's line
  var lineEl = null;
  function line() {
    var d = W.document;
    if (!d) return null;
    if (lineEl && lineEl.parentNode) return lineEl;
    var clock = d.getElementById("clock"), info = clock && clock.querySelector(".info");
    if (!info) return null;
    lineEl = d.getElementById("prayLine");
    if (!lineEl) {
      lineEl = d.createElement("div");
      lineEl.id = "prayLine";
      lineEl.className = "prayline";
      lineEl.setAttribute("aria-hidden", "true");
      info.appendChild(lineEl);
    }
    return lineEl;
  }
  /** right under the date's text (app.js centres it in .info, whose height follows the weather block) */
  function placeLine() {
    var el = lineEl, d = W.document, date = d && d.getElementById("date");
    if (!el || !date || date.parentNode !== el.parentNode || !date.offsetHeight) return;
    var top = date.offsetTop + date.offsetHeight + Math.round((W.innerHeight || 800) * 0.004);
    if (el.style.top !== top + "px") el.style.top = top + "px";
  }
  function renderLine(now) {
    var el = line();
    if (!el) return;
    var L = clockLine(now), key = L.lang + "|" + L.state + "|" + L.text;
    if (el.getAttribute("data-k") !== key) {
      var d = W.document;
      el.textContent = "";
      el.appendChild(d.createTextNode(L.date + (L.what ? " · " : "")));
      if (L.what) {
        var b = d.createElement("b");
        b.textContent = L.what;
        el.appendChild(b);
        el.appendChild(d.createTextNode(" (" + L.when + ")"));
      }
      el.className = "prayline" + (L.lang === "ar" ? " ar" : "") + (L.state ? " " + L.state : "");
      el.setAttribute("data-k", key);
    }
    placeLine();
  }

  // ---- the crescent over her eyes (the calm minutes)
  var moonEl = null, moonT = null;
  function placeMoon() {
    var F = W.Face, m = null;
    try { m = F && typeof F.metrics === "function" ? F.metrics() : null; } catch (e) { m = null; }
    if (!moonEl || !m || !isFinite(m.cx) || !isFinite(m.cy) || !isFinite(m.h) || !m.H) return;
    var s = Math.max(24, Math.round(m.H * 0.085));
    moonEl.style.width = s + "px";
    moonEl.style.height = s + "px";
    moonEl.style.left = Math.round(m.cx - s / 2) + "px";
    moonEl.style.top = Math.max(2, Math.round(m.cy - m.h / 2 - s * 0.62)) + "px";
  }
  function moonVisibility() {
    var p = plug();
    if (moonEl) moonEl.style.visibility = p && typeof p.shown === "function" && p.shown() === "prayer" ? "hidden" : "";   // the screen has its own
  }
  /** the sign at that moment: "moon" from Maghrib to sunrise, "mosque" by day (no crescent in daylight) */
  function signOf(when) {
    var d = toDate(when) || nowDate(), t = times(d);
    function ms(k) { var v = t && t[k]; return v ? v.getTime() : NaN; }
    return d.getTime() >= ms("sunrise") && d.getTime() < ms("maghrib") ? "mosque" : "moon";
  }
  function moonOn(faint, delay) {
    var d = W.document, box = d && d.getElementById("faceBox");
    if (!box) return false;
    clearTimeout(moonT);
    moonT = setTimeout(function () {
      moonT = null;
      try {
        if (!moonEl || moonEl.parentNode !== box) {
          moonEl = d.createElement("div");
          moonEl.className = "praymoon";
          moonEl.setAttribute("aria-hidden", "true");
          box.appendChild(moonEl);
        }
        var sg = signOf();
        if (moonEl.getAttribute("data-sign") !== sg) {
          moonEl.setAttribute("data-sign", sg);
          moonEl.innerHTML = sg === "mosque" ? svgOf(ICON.mosque, "") : '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="' + CRESCENT + '"/></svg>';
        }
        placeMoon();
        moonVisibility();
        moonEl.classList.toggle("faint", !!faint);
        void moonEl.offsetWidth;   // fade in from hidden
        moonEl.classList.add("on");
      } catch (e) { report(e, "moon"); }
    }, Math.max(0, delay || 0));
    return true;
  }
  function moonOff() {
    clearTimeout(moonT);
    moonT = null;
    if (moonEl) moonEl.classList.remove("on");
  }

  // ---- the screen «مواعيد الصلاة»
  var scr = null, scrOn = false;
  function buildScreen() {
    var d = W.document;
    if (!d || !d.createElement) return null;
    var el = d.createElement("section");
    el.className = "prayscreen";
    el.setAttribute("dir", "rtl");
    el.setAttribute("aria-label", "مواعيد الصلاة");
    el.innerHTML = '<svg class="prmoon" viewBox="0 0 100 100" aria-hidden="true"><path d="' + CRESCENT + '"/></svg>' +
      '<div class="eyespot prayspot" role="button" aria-label="Farida"></div>' +
      '<div class="prhead">' + svgOf(ICON.mosque, "prmosque") + '<span class="prhijri"></span></div>' +
      '<div class="prgreg"></div>' +
      '<div class="prhero"><div class="prring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle class="trk" cx="50" cy="50" r="46"/>' +
      '<circle class="arc" cx="50" cy="50" r="46"/></svg><div class="prin"><div class="prnn"></div><div class="prnt"></div></div></div>' +
      '<div class="prleft"></div></div>' +
      '<div class="prrow">' + ORDER.map(function (k) {
        return '<div class="prt' + (k === "sunrise" ? " sun" : "") + '" data-k="' + k + '">' + svgOf(ICON[TILE_ICON[k]]) +
          '<div class="nm">' + NAMES[k] + '</div><div class="tm"></div></div>';
      }).join("") + "</div>";
    var q = function (s) { return el.querySelector(s); }, tiles = {};
    for (var i = 0; i < ORDER.length; i++) {
      var t = q('.prt[data-k="' + ORDER[i] + '"]');
      tiles[ORDER[i]] = { el: t, tm: t.querySelector(".tm") };
    }
    scr = { el: el, hijri: q(".prhijri"), greg: q(".prgreg"), nn: q(".prnn"), nt: q(".prnt"), left: q(".prleft"), arc: q(".prring .arc"), tiles: tiles };
    return el;
  }
  function setText(el, s) { if (el && el.textContent !== s) el.textContent = s; }
  function renderScreen(when) {
    var s = scr;
    if (!s) return;
    var now = toDate(when) || nowDate(), t = times(now), h = hijri(now), c = current(now), n = next(now), p = prev(now), frac = 1;
    setText(s.hijri, h.text);
    setText(s.greg, gregAr(now));
    if (c) {
      setText(s.nn, c.name);
      setText(s.nt, c.text);
      setText(s.left, "حان وقت صلاة " + c.name);
    } else if (n) {
      setText(s.nn, n.name + (n.tomorrow ? " بكرة" : ""));
      setText(s.nt, n.text);
      setText(s.left, "فاضل " + leftAr(n.ms));
      if (p) frac = clamp01((n.at.getTime() - now.getTime()) / Math.max(60000, n.at.getTime() - p.at.getTime()));
    }
    s.arc.style.strokeDashoffset = (RING_C * (1 - frac)).toFixed(2);
    s.el.classList.toggle("now", !!c);
    s.el.classList.toggle("soon", !c && !!n && n.ms <= SOON_MS);
    for (var i = 0; i < ORDER.length; i++) {
      var k = ORDER[i], tile = s.tiles[k], at = t[k];
      setText(tile.tm, hmAr(at));
      var isNow = !!(c && c.key === k && c.day === 0), isNext = !c && !!(n && !n.tomorrow && n.key === k);
      tile.el.classList.toggle("now", isNow);
      tile.el.classList.toggle("next", isNext);
      tile.el.classList.toggle("past", !isNow && !!at && at.getTime() <= now.getTime());
    }
  }

  // ---------------------------------------------------------------- the calm minutes and the minute's work
  var moment = "";   // "2026-12-19:asr" while that prayer's calm minutes are on
  function asleepOrDark() {
    var F = W.Face, d = W.document, b = d && d.body;
    if (b && b.classList && b.classList.contains("lightsout")) return "dark";
    if (W.Lamp && W.Lamp.dark) return "dark";
    if (F && !F.stub && (F.sleeping || F.dozing || F.state === "asleep")) return "asleep";
    return "";
  }
  /** calm eyes: only when she's awake, on her own (not in a talk, not on duty), so it never wakes her */
  function calmEyes() {
    var F = W.Face, p = plug();
    if (!F || F.stub || typeof F.set !== "function") return false;
    if (F.sleeping || F.dozing || (F.state && F.state !== "idle") || F.expression === "police") return false;
    try { if (p && typeof p.open === "function" && p.open()) return false; } catch (e) {}
    F.set("pleased", 9000);
    if (typeof F.look === "function") F.look(0, 0.3, 6000);
    return true;
  }
  function begin(c, now) {
    var p = plug(), state = asleepOrDark(), left = c.until.getTime() - now.getTime(), shownHere = !!(p && typeof p.shown === "function" && p.shown() === "prayer");
    try { if (p && typeof p.emit === "function") p.emit("prayer", { key: c.key, name: c.name, at: c.at, until: c.until }); } catch (e) { report(e, "emit"); }
    if (state === "dark") { moonOn(true, 0); return; }   // a dark room: no card, her eyes as they are, a faint crescent
    var cardMs = Math.max(1500, Math.min(CARD_MS, left));
    if (!shownHere && p && typeof p.card === "function") {
      p.card({ icon: ICON.mosque, title: "حان وقت صلاة " + c.name, lines: [c.text + " · " + hijri(now).text], ms: cardMs });
    }
    if (!state) calmEyes();
    if (left > cardMs + 2000) moonOn(state === "asleep", shownHere ? 0 : cardMs);   // after the card: it sits where the card was
  }
  function end() { moonOff(); }
  function momentTick(now) {
    var c = current(now), id = c ? dayKey(c.at) + ":" + c.key : "";
    if (id === moment) return;
    var was = moment;
    moment = id;
    if (was) end();
    if (id) begin(c, now);
  }
  /** the minute's work: the calm minutes, the clock line, the screen (when it shows) */
  function refresh() {
    var now = nowDate();
    try { momentTick(now); } catch (e) { report(e, "moment"); }
    try { renderLine(now); } catch (e) { report(e, "line"); }
    try { if (scrOn) renderScreen(now); } catch (e) { report(e, "screen"); }
  }
  function onHome(h) {
    var l = locFromHome(h);
    if (!l) return;
    var same = homeLoc && homeLoc.lat === l.lat && homeLoc.lon === l.lon;
    homeLoc = l;
    if (same) return;
    setItem(LOC_KEY, JSON.stringify({ lat: l.lat, lon: l.lon }));
    refresh();
  }

  // ---------------------------------------------------------------- window.Prayer
  var Prayer = W.Prayer = {
    API: 1,
    ORDER: ORDER.slice(), PRAYERS: PRAYERS.slice(), NAMES: NAMES, EN: EN, METHOD: METHOD, CAIRO: CAIRO, QUIET_MS: QUIET_MS,
    useIntl: true,   // tests: false = the tabular calendar, as on a WebView without Umm al-Qura
    times: times, next: next, prev: prev, current: current, quiet: quiet, hijri: hijri, ramadan: ramadan,
    loc: loc, setLoc: setLoc, adjust: adjust, fmt: hmAr, fmtEn: hmEn, left: leftAr, leftEn: leftEn, gregorian: gregAr,
    signOf: signOf, answer: answer, factHijri: factHijri, factPrayer: factPrayer, clockLine: clockLine, decl: DECL, refresh: refresh,
    tabular: function (date) {   // the tabular calendar alone (tests, and to compare)
      var d = toDate(date) || nowDate();
      return tabular(gregToJdn(d.getFullYear(), d.getMonth() + 1, d.getDate()) - 0.5);
    },
    state: function () {   // extra: what she is doing now (tests, diagnostics; never the place itself)
      return { moment: moment, screen: scrOn, line: !!(lineEl && lineEl.parentNode), moon: !!(moonEl && moonEl.classList.contains("on")),
        locFrom: loc().from, hijriHow: hijri(nowDate()).how, intl: !!uqFormat(), selfTimer: !!selfT };
    }
  };

  // ---------------------------------------------------------------- start
  var selfT = null;
  function ready(fn) {
    var p = plug(), d = W.document;
    if (p && !p.stub && typeof p.ui === "function") { p.ui(fn); return; }
    var run = function () { try { fn(); } catch (e) { report(e, "ui"); } };
    if (!d || d.readyState !== "loading") run();
    else d.addEventListener("DOMContentLoaded", run);
  }
  function startUi() {
    var d = W.document, p = plug();
    if (!d || !d.body) return;
    css();
    if (p && !p.stub && typeof p.screen === "function") {
      var el = buildScreen();
      if (el) {
        p.screen("prayer", { el: el, from: [0, -0.9], hold: 60000, label: "مواعيد الصلاة",
          onShow: function () { scrOn = true; moonVisibility(); renderScreen(); },
          onHide: function () { scrOn = false; moonVisibility(); } });
      }
    }
    W.addEventListener("resize", function () { try { placeLine(); placeMoon(); } catch (e) { report(e, "resize"); } });
    try { if (d.fonts && d.fonts.ready && typeof d.fonts.ready.then === "function") d.fonts.ready.then(function () { try { placeLine(); } catch (e) {} }); } catch (e) {}
    refresh();
  }
  try {
    var p0 = plug(), real = !!(p0 && !p0.stub && p0.API);
    if (real) {
      p0.tool(DECL, onTool);
      p0.context("hijri", function () { return factHijri(); }, 10);
      p0.context("prayer", function () { return factPrayer(); }, 30);
      // the 3 calm minutes: none of her sounds (an alarm he set himself still rings: like the night rule), no police
      // act, no greeting by name (faces.js asks "greet" after its INTEGRATION hook)
      p0.policy("sounds", function (info) { return !quiet(nowDate()) || !!(info && info.kind === "alarm"); });
      p0.policy("police", function () { return !quiet(nowDate()); });
      p0.policy("greet", function () { return !quiet(nowDate()); });
      p0.on("home", onHome);
      p0.on("minute", refresh);
      p0.on("resume", refresh);
      p0.on("screen", function () { moonVisibility(); });
    } else {
      // no plug.js (or its stand-in): the clock line still keeps time, every 20 s
      selfT = setInterval(function () { try { refresh(); } catch (e) {} }, 20000);
    }
    ready(startUi);
  } catch (e) { report(e, "load"); }
})();
