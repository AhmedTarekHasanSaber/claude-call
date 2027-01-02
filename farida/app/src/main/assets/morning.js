// morning.js: «صباح الفل يا …», the first time she sees the owner each day (build 9, ideas.md #3).
// The first time the owner is "seen" after 05:00 (the tablet's clock, Africa/Cairo), she yawns and stretches (sleepy →
// yawn → stretch → happy + bounce, a sun rising behind her eyes), then her morning card shows for ~20 s: «صباح الفل يا
// <the name he chose>», the weekday and date + Hijri, the weather now with one word of advice, the next prayer, today's
// alarms and reminders, the talk minutes left and one warm line. From 13:00 it is «مساء الفل» (no yawn, no sun). At night
// (05:00-06:00) or in silent mode it is visual only: the one sound is her existing happy chirp, and only when allowed.
// What she SAYS waits for his next «فريدة» (FaridaPlug.later "morning", R1): one warm line, then she answers him.
// Strangers and known guests never start it. His name lives only in memory, from the "seen" event: localStorage keeps
// day keys only ("morning" = {said, card, talk}). Context provider "morning" (order 70): «ده أول كلام بينكم النهارده»
// on the first talk of the day. Plain ES5 (the tablet's old WebView), one IIFE, no interval of its own (plug's events),
// and loading it never throws: a failure is reported with FaridaPlug.err(e, "morning") and never reaches her eyes or voice.
(function () {
  "use strict";
  var W = window;
  if (W.FaridaMorning && W.FaridaMorning.v) return;   // loaded twice: the first one keeps going

  var P = W.FaridaPlug || null;
  function report(e, where) {
    try {
      where = where || "morning";
      if (P && typeof P.err === "function") P.err(e, where);
      else if (W.FaridaDiag && typeof W.FaridaDiag.add === "function") W.FaridaDiag.add("morning", e, where);
    } catch (x) { /* never from here */ }
  }

  // ---------------------------------------------------------------- the rules
  var DAY_START = 5;      // her day starts at 05:00: a sight at 01:00 still belongs to yesterday
  var EVENING = 13;       // from 13:00 «مساء الفل»: no yawn, no sun
  var DAY_END = 23;       // 23:00-05:00: no moment (night; she sleeps)
  var CARD_MS = 20000;    // the card stays ~20 s; a tap closes it
  var CLAIM_MS = 20000;   // faces.js's own «أهلاً يا …» stands back this long after the first sight (INTEGRATION.md)
  var HERE_MS = 30000;    // "he is in front": seen in the last 30 s
  var KEY = "morning";    // localStorage: {said, card, talk}, day keys like "2026-12-19" and nothing else

  var AR = "٠١٢٣٤٥٦٧٨٩";
  var DAYS = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  var HIJRI = ["محرم", "صفر", "ربيع الأول", "ربيع التاني", "جمادى الأولى", "جمادى التانية", "رجب", "شعبان", "رمضان", "شوال",
    "ذو القعدة", "ذو الحجة"];
  var PRAYER = { fajr: "الفجر", sunrise: "الشروق", dhuhr: "الضهر", asr: "العصر", maghrib: "المغرب", isha: "العشا" };
  // one warm line each time the card comes (Jan 2, 2027, he: «الدعاء ده عايزه كل مرة مع أي فتح وقفل يختلف»), in order: none comes back before the 40 are through (a Friday's first is «جمعة مباركة»)
  var LINES = [
    "النهارده يومك، يلا بينا", "ربنا يجعله يوم حلو عليك", "خطوة صغيرة النهارده تفرق كتير", "ابدأ بالأهم والباقي هيمشي",
    "إنت قدها وقدود", "ابتسم، اليوم لسه في أوله", "يوم جديد وفرصة جديدة", "اشرب مية كتير النهارده",
    "خد نفس عميق وابدأ براحتك", "ربنا ييسّرلك كل أمورك", "النهارده هيبقى أحلى من امبارح", "شغلك الحلو باين، كمّل",
    "ماتنساش تاخد بريك صغير", "الحلو بييجي لما نتعب عليه", "يومك فل وعسل", "خلّي بالك من نفسك النهارده",
    "كل حاجة هتتظبط، ماتقلقش", "فنجان قهوة وابدأ", "الضحكة الحلوة بتفتح اليوم", "إنت بتعمل حاجات حلوة كتير",
    "ربنا يرزقك من حيث لا تحتسب", "قوم بنشاط، الدنيا مستنياك", "النهارده شكله يوم جميل", "واحدة واحدة توصل",
    "ركّز في حاجة واحدة وخلّصها", "ابدأ بحاجة بتحبها", "الفطار الحلو بيعمل يوم حلو", "ماتشيلش هم، ربنا موجود",
    "إنت أشطر مما تتخيل", "كل يوم بتتعلم حاجة جديدة", "اللي جاي أحلى بإذن الله", "التعب النهارده راحة بكرة",
    "طاقتك الحلوة بتوصل للي حواليك", "حط هدف صغير النهارده وحققه", "كلّم حد بتحبه النهارده", "الصبر مفتاح الفرج",
    "كل اللي بتعمله ليه قيمة", "يلا نخلّي النهارده يوم مميز", "خليك فاكر إنك عملت حاجات كتير حلوة", "صباحك سكر"
  ];

  // Phosphor Icons (MIT, (c) 2023 Phosphor Icons), fill weight, viewBox 0 0 256 256
  var ICON = {
    calendar: "M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM84,184a12,12,0,1,1,12-12A12,12,0,0,1,84,184Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,128,184Zm0-40a12,12,0,1,1,12-12A12,12,0,0,1,128,144Zm44,40a12,12,0,1,1,12-12A12,12,0,0,1,172,184Zm0-40a12,12,0,1,1,12-12A12,12,0,0,1,172,144Zm36-64H48V48H72v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24Z",
    cloudSun: "M164,72a76.2,76.2,0,0,0-20.26,2.73,55.63,55.63,0,0,0-9.41-11.54l9.51-13.57a8,8,0,1,0-13.11-9.18L121.22,54A55.9,55.9,0,0,0,96,48c-.59,0-1.16,0-1.74,0L91.37,31.71a8,8,0,1,0-15.75,2.77L78.5,50.82A56.1,56.1,0,0,0,55.23,65.67L41.61,56.14a8,8,0,1,0-9.17,13.11L46,78.77A55.55,55.55,0,0,0,40,104c0,.57,0,1.15,0,1.72L23.71,108.6a8,8,0,0,0,1.38,15.88,8.24,8.24,0,0,0,1.39-.12l16.32-2.88a55.74,55.74,0,0,0,5.86,12.42A52,52,0,0,0,84,224h80a76,76,0,0,0,0-152ZM92.92,120.76a52.14,52.14,0,0,0-31,4.17,40,40,0,0,1,66.62-44.17A76.26,76.26,0,0,0,92.92,120.76Z",
    mosque: "M224,128a23.84,23.84,0,0,0-8,1.38V128c0-41.78-31.07-62.46-53.76-77.56C148.16,41.06,136,33,136,24a8,8,0,0,0-16,0c0,9-12.16,17.06-26.24,26.44C71.07,65.54,40,86.22,40,128v1.38A24,24,0,0,0,8,152v56a8,8,0,0,0,8,8H72a8,8,0,0,0,8-8V176a16,16,0,0,1,32,0v32a8,8,0,0,0,8,8h16a8,8,0,0,0,8-8V176a16,16,0,0,1,32,0v32a8,8,0,0,0,8,8h56a8,8,0,0,0,8-8V152A24,24,0,0,0,224,128ZM40,200H24V152a8,8,0,0,1,16,0Zm192,0H216V152a8,8,0,0,1,16,0Z",
    alarm: "M61.66,37.66l-32,32A8,8,0,0,1,18.34,58.34l32-32A8,8,0,0,1,61.66,37.66Zm176,20.68-32-32a8,8,0,0,0-11.32,11.32l32,32a8,8,0,0,0,11.32-11.32ZM224,136a96,96,0,1,1-96-96A96.11,96.11,0,0,1,224,136Zm-32,0a8,8,0,0,0-8-8H136V80a8,8,0,0,0-16,0v56a8,8,0,0,0,8,8h56A8,8,0,0,0,192,136Z",
    chat: "M128,24A104,104,0,0,0,36.18,176.88L24.83,210.93a16,16,0,0,0,20.24,20.24l34.05-11.35A104,104,0,1,0,128,24ZM84,140a12,12,0,1,1,12-12A12,12,0,0,1,84,140Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,128,140Zm44,0a12,12,0,1,1,12-12A12,12,0,0,1,172,140Z",
    sparkle: "M208,144a15.78,15.78,0,0,1-10.42,14.94L146,178l-19,51.62a15.92,15.92,0,0,1-29.88,0L78,178l-51.62-19a15.92,15.92,0,0,1,0-29.88L78,110l19-51.62a15.92,15.92,0,0,1,29.88,0L146,110l51.62,19A15.78,15.78,0,0,1,208,144ZM152,48h16V64a8,8,0,0,0,16,0V48h16a8,8,0,0,0,0-16H184V16a8,8,0,0,0-16,0V32H152a8,8,0,0,0,0,16Zm88,32h-8V72a8,8,0,0,0-16,0v8h-8a8,8,0,0,0,0,16h8v8a8,8,0,0,0,16,0V96h8a8,8,0,0,0,0-16Z",
    sun: "M120,40V16a8,8,0,0,1,16,0V40a8,8,0,0,1-16,0Zm8,24a64,64,0,1,0,64,64A64.07,64.07,0,0,0,128,64ZM58.34,69.66A8,8,0,0,0,69.66,58.34l-16-16A8,8,0,0,0,42.34,53.66Zm0,116.68-16,16a8,8,0,0,0,11.32,11.32l16-16a8,8,0,0,0-11.32-11.32ZM192,72a8,8,0,0,0,5.66-2.34l16-16a8,8,0,0,0-11.32-11.32l-16,16A8,8,0,0,0,192,72Zm5.66,114.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32-11.32ZM48,128a8,8,0,0,0-8-8H16a8,8,0,0,0,0,16H40A8,8,0,0,0,48,128Zm80,80a8,8,0,0,0-8,8v24a8,8,0,0,0,16,0V216A8,8,0,0,0,128,208Zm112-88H216a8,8,0,0,0,0,16h24a8,8,0,0,0,0-16Z"
  };

  // ---------------------------------------------------------------- small helpers
  function isArr(a) { return Object.prototype.toString.call(a) === "[object Array]"; }
  function str(v) { return v == null ? "" : String(v); }
  function num(v) {
    var n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? +v : NaN;
    return isFinite(n) ? n : null;
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function dg(s) { return str(s).replace(/[0-9]/g, function (c) { return AR.charAt(+c); }); }
  function latin(s) { return str(s).replace(/[٠-٩]/g, function (c) { return String(AR.indexOf(c)); }); }
  function now() {
    try { if (P && typeof P.now === "function") { var d = P.now(); if (d && isFinite(d.getTime())) return d; } } catch (e) { /* the real clock */ }
    return new Date();
  }
  function doc() { return W.document || null; }
  function detach(el) { try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) { /* gone */ } }
  function face() { var F = W.Face; return F && !F.stub && typeof F.set === "function" ? F : null; }
  function svg(path, cls) { return '<svg viewBox="0 0 256 256" aria-hidden="true"' + (cls ? ' class="' + cls + '"' : "") + '><path d="' + path + '"/></svg>'; }
  var logs = [];
  function note(line) {   // never a name in here
    try {
      var d = new Date();
      logs.push(pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds()) + " " + line);
      while (logs.length > 30) logs.shift();
    } catch (e) { /* fine */ }
  }

  /** her day for a time: "2026-12-19" (before 05:00 = the day before) */
  function dayKey(d) {
    d = d || now();
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getHours() < DAY_START ? 1 : 0), 12);
    return x.getFullYear() + "-" + pad2(x.getMonth() + 1) + "-" + pad2(x.getDate());
  }
  function dayOk(v) { return typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) ? v : ""; }
  var mem = { said: "", card: "", talk: "", n: null, fri: "", hers: 0 };
  function clean(o) { return { said: dayOk(o.said), card: dayOk(o.card), talk: dayOk(o.talk), n: typeof o.n === "number" && o.n >= 0 && isFinite(o.n) ? Math.floor(o.n) % LINES.length : null, fri: dayOk(o.fri), hers: o.hers ? 1 : 0 }; }   // n = the line of the last card, hers = a person's phone that knows it is theirs
  function load() {
    var o = null;
    try { var raw = W.localStorage ? W.localStorage.getItem(KEY) : null; o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
    if (!o || typeof o !== "object") o = mem;
    return clean(o);
  }
  function save(o) {
    mem = clean(o);
    try { if (W.localStorage) W.localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* memory only */ }
  }

  function mins(n) { n = Math.max(0, Math.round(n)); return n === 1 ? "دقيقة" : n === 2 ? "دقيقتين" : n <= 10 ? dg(n) + " دقايق" : dg(n) + " دقيقة"; }
  function hrs(n) { return n === 1 ? "ساعة" : n === 2 ? "ساعتين" : n <= 10 ? dg(n) + " ساعات" : dg(n) + " ساعة"; }
  /** «بعد ساعة و٥ دقايق» */
  function inWords(ms) {
    var m = Math.round(ms / 60000);
    if (m <= 0) return "دلوقتي";
    var h = Math.floor(m / 60), r = m % 60;
    return "بعد " + (!h ? mins(r) : !r ? hrs(h) : hrs(h) + " و" + mins(r));
  }
  function hm(d) { return dg((d.getHours() % 12 || 12) + ":" + pad2(d.getMinutes())); }
  function part(h) { return h < 4 ? "بعد نص الليل" : h < 6 ? "الفجر" : h < 12 ? "الصبح" : h < 15 ? "الضهر" : h < 17 ? "العصر" : h < 20 ? "المسا" : "بالليل"; }

  // ---------------------------------------------------------------- what the card says
  /** a time a part gave: a Date, ms / s since 1970, minutes of that day, "HH:MM" (also «٥:١٣ م»), or an ISO string */
  function toAt(v, base, deep) {
    if (v == null) return null;
    if (typeof v.getTime === "function") { var x = v.getTime(); return isFinite(x) ? new Date(x) : null; }
    if (typeof v === "number") {
      if (!isFinite(v)) return null;
      if (v > 1e11) return new Date(v);
      if (v > 1e9) return new Date(v * 1000);
      if (v >= 0 && v < 2880 && base) return new Date(base.getFullYear(), base.getMonth(), base.getDate(), 0, Math.round(v));
      return null;
    }
    if (typeof v === "string") {
      var s = latin(v).trim(), m = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm|ص|م)?$/i.exec(s);
      if (m && base) {
        var h = +m[1];
        if (m[3]) { var pm = /pm|م/i.test(m[3]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; }
        return new Date(base.getFullYear(), base.getMonth(), base.getDate(), h, +m[2]);
      }
      var t = Date.parse(s);
      return isFinite(t) ? new Date(t) : null;
    }
    if (typeof v === "object" && !deep) return toAt(v.at != null ? v.at : v.time != null ? v.time : v.when, base, true);
    return null;
  }
  function prKey(k) {
    k = str(k).toLowerCase();
    if (/fajr|fagr|subh|فجر/.test(k)) return "fajr";
    if (/sunrise|shuruq|shurooq|shorouk|شروق/.test(k)) return "sunrise";
    if (/dhuhr|zuhr|duhr|dhuhur|zohr|ظهر|ضهر/.test(k)) return "dhuhr";
    if (/asr|عصر/.test(k)) return "asr";
    if (/maghrib|maghreb|مغرب/.test(k)) return "maghrib";
    if (/isha|عشا/.test(k)) return "isha";
    return "";
  }
  function normTimes(raw, day) {
    if (!raw || typeof raw !== "object") return null;
    if (isArr(raw.list)) raw = raw.list;   // prayer.js: times(date) -> {fajr … isha (Dates), list: [{key, at}]}
    else if (raw.times && typeof raw.times === "object") raw = raw.times;
    var out = [], i, k;
    if (isArr(raw)) {
      for (i = 0; i < raw.length; i++) {
        var x = raw[i];
        if (!x || typeof x !== "object") continue;
        var key = prKey(x.key || x.id || x.name || x.prayer || x.which), at = toAt(x.at != null ? x.at : x.time != null ? x.time : x.when, day, true);
        if (key && at) out.push({ key: key, at: at });
      }
    } else {
      for (k in raw) {
        if (!raw.hasOwnProperty(k)) continue;
        var kk = prKey(k), a = toAt(raw[k], day);
        if (kk && a) out.push({ key: kk, at: a });
      }
    }
    out.sort(function (a, b) { return a.at.getTime() - b.at.getTime(); });
    return out.length ? out : null;
  }
  /** that day's prayer times from window.Prayer (prayer.js), whatever shape it gives; null without it */
  function prayerDay(day) {
    var Pr = W.Prayer, fns = ["times", "today", "forDate", "day", "schedule"], raw = null, i;
    if (!Pr || typeof Pr !== "object" && typeof Pr !== "function") return null;
    for (i = 0; i < fns.length && raw == null; i++) {
      if (typeof Pr[fns[i]] !== "function") continue;
      try { raw = Pr[fns[i]](day); } catch (e) { report(e, "morning prayer"); raw = null; }
      if (raw && typeof raw.then === "function") raw = null;   // a promise: not for a card that shows now
    }
    if (raw == null && Pr.times && typeof Pr.times === "object") raw = Pr.times;
    return normTimes(raw, day);
  }
  /** the next prayer (not the sunrise): {key, at, tomorrow}; null without prayer.js */
  function nextPrayer(t) {
    var Pr = W.Prayer, best = null, i, list;
    if (!Pr) return null;
    list = prayerDay(t);
    if (list) for (i = 0; i < list.length && !best; i++) if (list[i].key !== "sunrise" && list[i].at.getTime() > t.getTime()) best = list[i];
    if (!best && list) {
      var tm = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1, 12), l2 = prayerDay(tm);
      if (l2) for (i = 0; i < l2.length && !best; i++) if (l2[i].key !== "sunrise" && l2[i].at.getTime() > t.getTime()) best = l2[i];
    }
    if (!best) {
      var fn = typeof Pr.next === "function" ? Pr.next : typeof Pr.nextPrayer === "function" ? Pr.nextPrayer : null, r = null;
      if (fn) { try { r = fn.call(Pr, t); } catch (e) { report(e, "morning prayer"); r = null; } }
      if (r && typeof r === "object" && typeof r.then !== "function") {
        var key = prKey(r.key || r.id || r.name || r.prayer || r.which), at = toAt(r.at != null ? r.at : r.time != null ? r.time : r.when, t, true);
        if (key && key !== "sunrise" && at && at.getTime() > t.getTime() - 60000) best = { key: key, at: at };
      }
    }
    if (!best) return null;
    var td = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1);
    return { key: best.key, at: best.at, tomorrow: best.at.getTime() >= td.getTime() };
  }
  var hijriFmt = null;   // null = not tried yet, false = this WebView has no Umm al-Qura calendar
  function intlHijri(d) {
    if (hijriFmt === false) return null;
    try {
      if (!hijriFmt) {
        if (typeof Intl !== "object" || !Intl || typeof Intl.DateTimeFormat !== "function") { hijriFmt = false; return null; }
        var f = new Intl.DateTimeFormat("en-US-u-ca-islamic-umalqura", { day: "numeric", month: "numeric", year: "numeric" });
        var ro = typeof f.resolvedOptions === "function" ? f.resolvedOptions() : null;
        if (!ro || ro.calendar !== "islamic-umalqura") { hijriFmt = false; return null; }
        hijriFmt = f;
      }
      var day = null, mon = null, yr = null, i;
      if (typeof hijriFmt.formatToParts === "function") {
        var ps = hijriFmt.formatToParts(d);
        for (i = 0; i < ps.length; i++) {
          if (ps[i].type === "day") day = num(latin(ps[i].value));
          else if (ps[i].type === "month") mon = num(latin(ps[i].value));
          else if (ps[i].type === "year") yr = num(latin(ps[i].value));
        }
      } else {
        var m = /(\d+)\/(\d+)\/(\d+)/.exec(latin(hijriFmt.format(d)));   // en-US: month/day/year
        if (m) { mon = +m[1]; day = +m[2]; yr = +m[3]; }
      }
      if (day == null || mon == null || day < 1 || day > 30 || mon < 1 || mon > 12) return null;
      return { day: day, month: mon, year: yr };
    } catch (e) { hijriFmt = false; return null; }
  }
  /** «١٠ رجب»: prayer.js's Hijri date first, else the WebView's own Umm al-Qura calendar (when it has one), else "" */
  function hijri(d) {
    var Pr = W.Prayer, h = null;
    if (Pr && typeof Pr.hijri === "function") {
      try { h = Pr.hijri(d); } catch (e) { report(e, "morning hijri"); h = null; }
      if (typeof h === "string" && h.trim()) return dg(h.trim().replace(/\s*(هـ|ه|AH)\.?$/, "").replace(/\s+\d{4}$|\s+[٠-٩]{4}$/, ""));
      if (h && typeof h === "object" && typeof h.short === "string" && h.short.trim()) return dg(h.short.trim());   // prayer.js: «١٠ رجب»
      if (h && typeof h === "object") {
        var dd = num(h.day != null ? h.day : h.d), mm = h.month != null ? h.month : h.m;
        var mname = typeof mm === "string" && !/^\d+$/.test(latin(mm)) ? mm : num(latin(mm)) != null ? HIJRI[num(latin(mm)) - 1] : "";
        if (h.monthName) mname = str(h.monthName);
        if (dd != null && mname) return dg(dd) + " " + mname;
      }
    }
    h = intlHijri(d);
    return h ? dg(h.day) + " " + HIJRI[h.month - 1] : "";
  }

  // the weather: plug's sticky "home" (app.js's home.json), else app.js's own copy
  var home = null;
  function weather() {
    var h = home, w = null;
    try {
      if (!h && P && P.latest) h = P.latest.home;
      w = h && h.weather && h.weather.now ? h.weather : h && h.now ? h : null;
      if (!w && W.FaridaUI && !W.FaridaUI.stub) { var u = W.FaridaUI.weather; if (u && u.now) w = u; }
    } catch (e) { w = null; }
    return w && w.now && num(w.now.t) != null ? w : null;
  }
  function wxWord(code, kind) {
    var c = num(code);
    if (c != null) {
      if (c === 0) return "صافي";
      if (c === 1) return "صافي تقريبًا";
      if (c === 2) return "شوية سحاب";
      if (c === 3) return "مغيّم";
      if (c === 45 || c === 48) return "شبّورة";
      if (c >= 51 && c <= 57) return "رذاذ";
      if (c === 65 || c === 82) return "مطر جامد";
      if ((c >= 61 && c <= 67) || c === 80 || c === 81) return "مطر";
      if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "تلج";
      if (c >= 95) return "رعد ومطر";
    }
    kind = str(kind);
    return /^clear/.test(kind) ? "صافي" : /^partly/.test(kind) ? "شوية سحاب" : kind === "fog" ? "شبّورة" : kind === "rain" ? "مطر" :
      kind === "snow" ? "تلج" : kind === "storm" ? "رعد ومطر" : "مغيّم";
  }
  /** one word of advice, worked out here: rain first, then cold, dust, heat */
  function advice(w) {
    if (!w || !w.now) return "";
    var n = w.now, d0 = (isArr(w.days) && w.days[0]) || {}, air = w.air || {};
    var t = num(n.feels) != null ? num(n.feels) : num(n.t), hi = num(d0.hi), pop = num(d0.pop), c = num(n.code);
    var dust = num(air.dust), aqi = num(air.aqi), k = str(n.kind);
    var wet = (c != null && ((c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95)) || k === "rain" || k === "storm";
    if (wet || (pop != null && pop >= 50)) return "خد شمسية";
    if ((t != null && t <= 14) || (hi != null && hi <= 16)) return "البس تقيل";
    if ((dust != null && dust > 50) || (aqi != null && aqi > 150)) return "الجو مترّب";
    if ((t != null && t >= 35) || (hi != null && hi >= 35)) return "الجو نار";
    if (t != null && t <= 19) return "خد جاكيت";
    if (t != null && t >= 30) return "البس خفيف";
    return t != null ? "الجو حلو" : "";
  }
  /** today's alarms and reminders from window.Timers (timers.js), the rest of today, soonest first; null without it */
  function todayItems(t) {
    var T = W.Timers, raw = null, i, fns = ["today", "upcoming", "list", "all"];
    if (!T || T.stub) return null;
    for (i = 0; i < fns.length && !isArr(raw); i++) {
      if (typeof T[fns[i]] !== "function") continue;
      try { raw = T[fns[i]](); } catch (e) { report(e, "morning timers"); raw = null; }
      if (raw && !isArr(raw) && typeof raw === "object") raw = isArr(raw.items) ? raw.items : isArr(raw.list) ? raw.list : null;
    }
    var props = ["items", "list", "timers", "all"];
    for (i = 0; i < props.length && !isArr(raw); i++) if (isArr(T[props[i]])) raw = T[props[i]];
    if (!isArr(raw)) { try { raw = JSON.parse((W.localStorage && W.localStorage.getItem("timers")) || "null"); } catch (e2) { raw = null; } }
    if (!isArr(raw)) return [];
    var end = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1), out = [];
    for (i = 0; i < raw.length; i++) {
      var x = raw[i];
      if (!x || typeof x !== "object" || x.done || x.fired || x.cancelled || x.off) continue;
      var kind = str(x.kind || x.type).toLowerCase();
      if (kind === "timer" || kind === "focus" || kind === "pomodoro") continue;   // countdowns aren't "today's things"
      var at = toAt(x.at != null ? x.at : x.time != null ? x.time : x.when != null ? x.when : x.due != null ? x.due : x.end, t, true);
      if (!at || at.getTime() < t.getTime() - 60000 || at.getTime() >= end.getTime()) continue;
      out.push({ at: at, label: str(x.label || x.text || x.title || x.what || "").replace(/\s+/g, " ").trim().slice(0, 40), kind: kind });
    }
    out.sort(function (a, b) { return a.at.getTime() - b.at.getTime(); });
    return out;
  }
  /** her talk minutes left today (talk.js's own count): {left, of}; null without talk.js */
  function minutesLeft() {
    var T = W.Talk;
    if (!T) return null;
    try {
      if (typeof T.budget === "function" && T.BUDGET && num(T.BUDGET.audioMin) != null) {
        var b = T.budget() || {}, used = Math.ceil((num(b.openMs) || 0) / 60000), of = num(T.BUDGET.audioMin);
        return { left: Math.max(0, of - used), of: of };
      }
      if (typeof T.minutes === "function") {
        var m = T.minutes();
        if (m && num(m.min) != null && num(m.of) != null) return { left: Math.max(0, m.of - m.min), of: m.of };
      }
    } catch (e) { report(e, "morning minutes"); }
    return null;
  }
  function daysSince1970(t) { return Math.floor(Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) / 86400000); }

  /** everything the card says at time t (pure: no DOM, no storage). The name comes only as an argument. */
  /** the line of the card that is up, or of the last one; next = another card comes: the one after it */
  function cheer(t, next) {
    var st = load(), k = dayKey(t), fri = t.getDay() === 5 && t.getHours() >= DAY_START;
    if (next) {
      if (fri && st.fri !== k) { st.fri = k; save(st); friUp = true; return "جمعة مباركة"; }
      friUp = false; st.n = st.n == null ? dayLine(t) : (st.n + 1) % LINES.length; save(st);
    }
    if (friUp || (fri && st.fri !== k)) return "جمعة مباركة";
    return LINES[st.n == null ? dayLine(t) : st.n];
  }
  function dayLine(t) { return ((daysSince1970(new Date(t.getTime() - (t.getHours() < DAY_START ? 86400000 : 0))) % LINES.length) + LINES.length) % LINES.length; }   // (no card yet: the day's own)
  var friUp = false;
  function facts(t, who) {
    t = t || now();
    var h = t.getHours(), eve = h >= EVENING || h < DAY_START, hello = eve ? "مساء الفل" : "صباح الفل", out = {};
    out.variant = eve ? "evening" : "morning";
    out.title = who ? hello + " يا " + who : hello + "!";
    var hj = hijri(t);
    out.date = DAYS[t.getDay()] + " " + dg(t.getDate()) + " " + MONTHS[t.getMonth()] + (hj ? "، " + hj : "");
    out.hijri = hj;
    var w = weather();
    if (w) {
      var n = w.now, d0 = (isArr(w.days) && w.days[0]) || {}, hi = num(d0.hi);
      out.weather = { t: Math.round(num(n.t)), word: wxWord(n.code, n.kind), hi: hi == null ? null : Math.round(hi), advice: advice(w), kind: str(n.kind) || "cloudy" };
      out.weather.text = dg(out.weather.t) + "° " + out.weather.word + (hi == null ? "" : "، العظمى " + dg(out.weather.hi) + "°");
    } else out.weather = null;
    var np = nextPrayer(t);
    out.prayer = np ? { key: np.key, name: PRAYER[np.key], at: np.at, tomorrow: np.tomorrow,
      text: PRAYER[np.key] + (np.tomorrow ? " بكرة " : " ") + hm(np.at) + (np.tomorrow ? "" : "، " + inWords(np.at.getTime() - t.getTime())) } : null;
    var it = todayItems(t);
    if (it == null) out.items = null;
    else if (!it.length) out.items = { n: 0, text: "مفيش مواعيد النهارده" };
    else {
      var bits = [];
      for (var i = 0; i < it.length && i < 3; i++) {
        var lab = it[i].label || (it[i].kind === "alarm" ? "منبّه" : "تذكير");
        bits.push(hm(it[i].at) + " " + part(it[i].at.getHours()) + ": " + lab);
      }
      out.items = { n: it.length, text: bits.join("، ") + (it.length > 3 ? " و" + dg(it.length - 3) + " كمان" : "") };
    }
    var ml = minutesLeft();
    out.minutes = ml ? { left: ml.left, of: ml.of, text: ml.left > 0 ? "فاضل " + mins(ml.left) + " كلام النهارده" : "دقايق الكلام خلصت النهارده" } : null;
    out.cheer = cheer(t);
    return out;
  }

  /** the hint she gets at his next «فريدة» (FaridaPlug.later): never his name (stored), she knows it from her prompt */
  function speech(t) {
    t = t || now();
    var eve = t.getHours() >= EVENING, w = weather(), tip = w ? advice(w) : "";
    return "(أول مرة تشوفيه النهارده: ابدئي ردك بجملة واحدة دافية «" + (eve ? "مساء الفل" : "صباح الفل") +
      "» وناديه باسمه اللي بيحب تناديه بيه" + (tip ? "، وممكن تزوّدي فيها لمسة صغيرة عن الجو: «" + tip + "»" : "") +
      "، وبعدين ردّي على اللي قاله على طول.)";
  }

  // ---------------------------------------------------------------- when
  var name = "";          // his chosen name, from "seen" only: memory, never stored, never logged
  var paused = false;     // plug "pause" (the cameras over her) until "resume"
  var claimAt = 0, run = null, runSeq = 0, soonT = null, lastWhy = "";
  function pace() { var k = num(M.pace); return k != null && k > 0 ? k : 1; }
  function docHidden() { var d = doc(); return !!(d && d.hidden); }
  function uiMode() {
    var U = W.FaridaUI;
    try { if (U && !U.stub && typeof U.mode === "string") return U.mode || "face"; } catch (e) { /* below */ }
    var d = doc();
    if (P && typeof P.shown === "function" && P.shown()) return P.shown();
    return d && d.body && d.body.classList && !d.body.classList.contains("face") ? "page" : "face";
  }
  function talkBusy() {
    try { var T = W.Talk; if (T && typeof T.state === "string" && T.state !== "idle") return true; } catch (e) { /* below */ }
    try { return !!(P && typeof P.open === "function" && P.open()); } catch (e2) { return false; }
  }
  // Dec 31: on a person's own phone the card is that person's (kid.js), whoever of the house holds it; never his name there
  function person() { return !!(W.FaridaKid && W.FaridaKid.on); }
  function callName() { return person() ? str(W.FaridaKid.call && W.FaridaKid.call()) : name; }
  function ownerHere() { try { return !!(P && P.lastSeen && now().getTime() - Math.max(P.lastSeen("owner") || 0, person() ? P.lastSeen("known") || 0 : 0) < HERE_MS); } catch (e) { return false; } }
  function dark() {   // build 8's lamp: the room is dark (the pull cord, or the room's light went off)
    var d = doc();
    try { if (W.Lamp && W.Lamp.dark) return true; } catch (e) { /* below */ }
    return !!(d && d.body && d.body.classList && d.body.classList.contains("lightsout"));
  }
  function timerBoard() {   // timers.js: an alarm / timer / reminder card is up, or its tune plays
    try { var T = W.Timers; if (T && !T.stub && typeof T.state === "function") { var s = T.state(); return !!(s && (s.board || s.on)); } } catch (e) { /* fine */ }
    return false;
  }
  function calm() {   // prayer.js: the 3 calm minutes after a prayer time say no greeting (policy "greet")
    try { return !!(P && typeof P.policy === "function" && P.policy("greet", { role: "owner", kind: "morning" }) === false); } catch (e) { return false; }
  }
  /** "" when her morning moment may start now, else why not */
  function blocked() {
    var F = face();
    if (!P || P.stub) return "no plug";
    if (!F) return "no face";
    if (paused || docHidden()) return "hidden";
    if (F.dozing || F.shut) return "asleep";   // goodbye / the lamp: only her name, a touch or the light open her eyes
    if (dark()) return "dark";
    if (talkBusy()) return "talk";
    if (uiMode() !== "face" || P.shown()) return "screen";
    if ((W.Draw && W.Draw.busy) || (W.Lamp && W.Lamp.busy) || (W.Photo && W.Photo.busy) || (W.FaridaLiving && W.FaridaLiving.busy)) return "busy";
    if ((W.FaridaGames && W.FaridaGames.busy) || (W.Rps && (W.Rps.busy || W.Rps.hiding)) || (W.FaridaSongs && W.FaridaSongs.on)) return "game";
    if (timerBoard()) return "timer";
    if (calm()) return "calm";
    try { if (W.Fx && W.Fx.playing && W.Fx.playing.length) return "fx"; } catch (e) { /* fine */ }
    try { if (W.Moments && typeof W.Moments.busy === "function" && W.Moments.busy()) return "moment"; } catch (e2) { /* fine */ }
    try { var N = W.FaridaWhatsNew; if (N && N !== M && typeof N.busy === "function" && N.busy()) return "gift"; } catch (e3) { /* fine */ }
    return "";
  }
  /** (for whatsnew.js) the owner is in front, it's her day, and today's moment hasn't run yet: it goes first */
  function due() {
    var t = now(), h = t.getHours();
    if (h < DAY_START || h >= DAY_END || !ownerHere()) return false;
    if (h >= EVENING && !M.eveningCard) return false;
    return load().card !== dayKey(t);
  }
  function busy() { return !!run || (P && typeof P.shown === "function" && P.shown() === "morning"); }

  function greetLater(t) {
    var text = speech(t), end = new Date(t.getFullYear(), t.getMonth(), t.getDate(), t.getHours() >= EVENING ? DAY_END : EVENING);
    var ttl = Math.max(10 * 60000, end.getTime() - t.getTime());
    if (P.say(text, "morning")) { note("greeting: said in the talk that's open"); return; }   // a talk opened by her name is on now
    P.later("morning", text, ttl);   // say() kept it for 12 h: it lasts until 13:00 (23:00 from the afternoon)
    note("greeting: waits for his next call");
  }
  /** the owner is in front (or was a moment ago): the greeting for later once a day, the moment when it can run */
  function consider(why) {
    if (!P || P.stub) return;
    var t = now(), h = t.getHours(), k = dayKey(t);
    if (h < DAY_START || h >= DAY_END) return;
    var st = load();
    if (st.said !== k) {   // once a day, at the first sight: also when her eyes can't do the moment now
      st.said = k; save(st); claimAt = Date.now();
      try { if (!(W.FaridaNews && W.FaridaNews.due())) greetLater(t); } catch (e) { report(e, "morning greet"); }
    }
    if (st.card === k || run) return;
    var b = blocked();
    if (b) { if (b !== lastWhy) note("moment waits: " + b); lastWhy = b; return; }
    lastWhy = "";
    if (h >= EVENING && !M.eveningCard) { lookOnly(k); return; }
    start(t, k, why);
  }
  function soon(why) {   // after a talk / a screen / the gift: another look in 1.5 s while he is still in front
    if (soonT) return;
    soonT = setTimeout(function () { soonT = null; try { if (ownerHere()) consider(why); } catch (e) { report(e); } }, Math.round(1500 * pace()));
  }

  // ---------------------------------------------------------------- the moment
  function step(ms, fn) {
    var r = run, id = r && r.id;
    if (!r) return;
    r.timers.push(setTimeout(function () {
      if (!run || run.id !== id) return;
      var stop = interrupted();
      if (stop && !run.shown) { abort(stop); return; }
      try { fn(); } catch (e) { report(e, "morning step"); }
    }, Math.round(ms * pace())));
  }
  function interrupted() {
    var F = face();
    if (!F) return "no face";
    if (paused || docHidden()) return "hidden";
    if (F.dozing || F.shut) return "asleep";
    if (dark()) return "dark";
    if (talkBusy()) return "talk";
    if (!run.cardAsked && (uiMode() !== "face" || P.shown())) return "screen";
    if (timerBoard()) return "timer";
    return "";
  }
  function chirp() {   // her existing happy chirp (a tap's), only when a sound is allowed (silent / night / policies)
    var F = face();
    try { if (F && typeof F.chirp === "function" && P.soundOk("mood")) { F.chirp([[620, 900, 0.09], [900, 1250, 0.11]], 0.1); M.chirps++; } } catch (e) { report(e, "morning chirp"); }
  }
  /** where her eyes are on the screen now (CSS px): from the face canvas (follows #faceBox) and Face.metrics() */
  function eyesBox() {
    var d = doc(), F = face(), Wd = W.innerWidth || 1280, Hd = W.innerHeight || 800, m = null, r = null;
    try { m = F && typeof F.metrics === "function" ? F.metrics() : null; } catch (e) { m = null; }
    try { var cv = d && d.getElementById("face"); r = cv && cv.getBoundingClientRect ? cv.getBoundingClientRect() : null; } catch (e2) { r = null; }
    if (!m || !m.W || !m.w) return { cx: Wd / 2, cy: Hd * 0.47, w: Wd * 0.54, h: Hd * 0.52, W: Wd, H: Hd };
    var k = r && r.width ? r.width / m.W : 1, ox = r && r.width ? r.left : 0, oy = r && r.width ? r.top : 0;
    return { cx: ox + m.cx * k, cy: oy + m.cy * k, w: m.w * k, h: m.h * k, W: Wd, H: Hd };
  }
  function sunUp() {   // a sun rises behind her eyes (under #faceBox) and fades
    var d = doc();
    if (!d || !d.body || !run) return;
    var e = eyesBox(), size = Math.round(Math.min(e.H * 0.62, e.W * 0.5)), el = d.createElement("div"), icon = "";
    el.className = "msun";
    el.setAttribute("aria-hidden", "true");
    el.style.left = Math.round(e.cx - size / 2) + "px";
    el.style.top = Math.round(e.cy - size * 0.62) + "px";
    el.style.width = size + "px";
    el.style.height = size + "px";
    try { if (typeof W.wxIcon === "function" && d.getElementById("g-sun")) icon = W.wxIcon("clear"); } catch (x) { icon = ""; }
    el.innerHTML = '<div class="msunglow"></div>' + (icon || svg(ICON.sun, "msunph"));
    d.body.appendChild(el);
    run.props.push(el);
    void el.offsetWidth;   // the rise starts from below
    el.className += " up";
    run.timers.push(setTimeout(function () { detach(el); }, Math.round(2900 * pace())));
  }
  function start(t, k, why) {
    // the yawn only when he is her first sight of the day; after 13:00, or once they already talked today, a happy bounce
    var F = face(), eve = t.getHours() >= EVENING, quick = eve || load().talk === k;
    run = { id: ++runSeq, k: k, eve: eve, timers: [], props: [], shown: false, cardAsked: false, fx: false };
    M.runs++;
    M.last = { at: t.getTime(), day: k, variant: eve ? "evening" : "morning", quick: quick, why: why };   // never the name
    note("moment " + M.last.variant + (quick ? " quick" : "") + " (" + why + ")");
    try { if (W.Fx && W.Fx.idleOn) { W.Fx.idleOn = false; run.fx = true; } } catch (e) { /* fine */ }   // no idle animation over it
    P.emit("morning", { on: true });
    var lead = F.sleeping ? 3600 : 1900;   // faces.js's joy at seeing him plays first (her waking up too, if she was asleep)
    if (!quick) {
      step(lead, function () { F.set("sleepy", 1000); F.look(0, -0.15, 900); });
      step(lead + 800, function () { F.set("yawn", 1500); F.look(0, -0.45, 1400); });
      step(lead + 2250, function () { F.blink(); F.set("stretchH", 700); F.look(0, -0.6, 700); F.bounce(); });
      step(lead + 2950, function () { F.set("stretchW", 650); F.look(0, 0.1, 600); F.bounce(); });
      step(lead + 3600, function () { F.set("happy", 2600); F.bounce(); sunUp(); chirp(); });
      step(lead + 6100, showCard);   // the sun has nearly faded (it would sit over the page: z-index 4 > #app)
    } else {
      step(lead, function () { F.set("happy", 1800); F.bounce(); chirp(); });
      step(lead + 1300, showCard);
    }
  }
  function lookOnly(k) {   // M.eveningCard = false: from 13:00 only a happy look
    var F = face(), st = load();
    st.card = k; save(st);
    if (F) { F.set("happy", 2000); F.bounce(); }
    note("evening: a look only");
  }
  function showCard() {
    if (!run) return;
    if (W.FaridaNews && !run.eve && W.FaridaNews.due()) {   // build 146: her brief and the news instead of the silent card
      var st = load(); st.card = run.k; save(st); finish(); note("the news"); W.FaridaNews.go("morning").then(function (ok) { if (!ok) greetLater(now()); }).catch(function (e) { report(e, "the news"); }); return;
    }
    run.cardAsked = true;
    var ok = false;
    try { ok = P.showScreen("morning", { hold: CARD_MS }); } catch (e) { report(e, "morning card"); ok = false; }
    if (!ok) { note("card refused"); finish(); }
  }
  function clearRun(r) {
    var i;
    for (i = 0; i < r.timers.length; i++) clearTimeout(r.timers[i]);
    r.timers = [];
    for (i = 0; i < r.props.length; i++) detach(r.props[i]);
    r.props = [];
    try { if (r.fx && W.Fx) W.Fx.idleOn = true; } catch (e) { /* fine */ }
    r.fx = false;
  }
  function abort(why) {   // before the card: nothing is marked, so the next sight tries again
    var r = run;
    if (!r || r.shown) return;
    run = null;
    clearRun(r);
    note("moment stopped: " + why);
    P.emit("morning", { on: false });
  }
  function finish() {
    var r = run;
    run = null;
    if (r) clearRun(r);
    P.emit("morning", { on: false });
  }

  // ---------------------------------------------------------------- the card (a plug screen: show_screen("morning") too)
  var el = null, titleEl = null, rowsEl = null, cardTimers = [];
  function row(cls, icon, parts) {
    var d = doc(), r = d.createElement("div"), ic = d.createElement("i"), tx = d.createElement("span"), i;
    r.className = "mrow " + cls;
    ic.className = "mic";
    ic.innerHTML = icon;
    tx.className = "mtx";
    for (i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p == null || p === "") continue;
      if (typeof p === "string") { tx.appendChild(d.createTextNode(p)); continue; }
      var s = d.createElement("span");
      s.className = p.c || "";
      if (p.ltr) s.setAttribute("dir", "ltr");
      s.textContent = p.t;
      tx.appendChild(s);
    }
    r.appendChild(ic);
    r.appendChild(tx);
    return r;
  }
  function fill() {
    var d = doc(), t = now(), box = rowsEl, rows = [], f; cheer(t, true); f = facts(t, callName());
    titleEl.textContent = f.title;
    el.classList.toggle("eve", f.variant === "evening");
    while (box.firstChild) box.removeChild(box.firstChild);
    // (no middle dot here: next to Arabic-Indic digits it reads as a zero, «١٠٠ رجب»)
    rows.push(row("date", svg(ICON.calendar), f.hijri ? [f.date.slice(0, f.date.length - f.hijri.length - 2), { t: "، " + f.hijri, c: "s" }] : [f.date]));
    if (f.weather) {
      var icon = "";
      try { if (typeof W.wxIcon === "function" && d.getElementById("g-sun")) icon = W.wxIcon(f.weather.kind); } catch (e) { icon = ""; }
      rows.push(row("weather", icon || svg(ICON.cloudSun), [{ t: dg(f.weather.t) + "°", ltr: true, c: "ltr" }, " " + f.weather.word,
        f.weather.hi == null ? "" : { t: "، العظمى ", c: "s" }, f.weather.hi == null ? "" : { t: dg(f.weather.hi) + "°", ltr: true, c: "ltr s" },
        f.weather.advice ? { t: f.weather.advice, c: "tip" } : ""]));
    }
    if (f.prayer) rows.push(row("prayer", svg(ICON.mosque), [f.prayer.name + (f.prayer.tomorrow ? " بكرة " : " ") + hm(f.prayer.at),
      f.prayer.tomorrow ? "" : { t: "، " + inWords(f.prayer.at.getTime() - t.getTime()), c: "s" }]));
    if (f.items) rows.push(row("items" + (f.items.n ? "" : " none"), svg(ICON.alarm), [f.items.text]));
    if (f.minutes) rows.push(row("minutes", svg(ICON.chat), [f.minutes.text]));
    rows.push(row("cheer", svg(ICON.sparkle), [f.cheer]));
    for (var i = 0; i < rows.length; i++) {
      rows[i].style.transitionDelay = Math.round((250 + i * 140) * pace()) + "ms";
      box.appendChild(rows[i]);
    }
    return rows.length;
  }
  function onShow() {
    var t = now(), st = load(), F = face(), n = 0, i;
    el.classList.remove("go");
    try { n = fill(); } catch (e) { report(e, "morning fill"); }
    void el.offsetWidth;   // the rows come in one by one, from the start
    el.classList.add("go");
    var opened = byOpen && Date.now() - byOpen < 4000; byOpen = 0;   // (the page comes on a moment after it is asked for)
    st = load(); if (!opened) st.card = dayKey(t); save(st);   // seen today (by voice too); read again: the card's line was kept meanwhile
    if (run) { run.shown = true; clearRun(run); }
    M.shows++;
    if (!run) P.emit("morning", { on: true });
    // pleased, her eyes following the rows as they come (not over a talk: her voice moves them then)
    if (F && !talkBusy()) {
      try { F.set("pleased", 2600); } catch (e) { /* fine */ }
      for (i = 0; i < n; i++) cardTimers.push(setTimeout(function () { try { if (!talkBusy()) F.look(0.2, 0.85, 900); } catch (e) { /* fine */ } }, Math.round((300 + i * 140) * pace())));
    }
  }
  function onHide() {
    for (var i = 0; i < cardTimers.length; i++) clearTimeout(cardTimers[i]);
    cardTimers = [];
    el.classList.remove("go");
    titleEl.textContent = "";   // his name leaves the page with the card
    finish();
    if (!ownerHere()) name = "";
  }
  var CSS = [
    "#screen-morning .mcard{position:absolute;left:8vw;right:8vw;top:15.5vh;max-height:72vh;box-sizing:border-box;padding:3vh 4vw 2.6vh;",
    "border-radius:4vh;background:radial-gradient(circle at 80% 18%,#20403e,#0b1514 72%);border:1px solid rgba(60,242,230,.25);",
    "box-shadow:0 0 6vh rgba(60,242,230,.22),0 1.2vh 4vh rgba(0,0,0,.6);text-align:center;overflow:hidden;direction:rtl}",
    "#screen-morning .mtitle{font:700 7vh/1.25 Manrope,system-ui,sans-serif;color:#fff;text-shadow:0 0 3vh rgba(255,194,58,.5);",
    "white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#screen-morning.eve .mtitle{text-shadow:0 0 3vh rgba(60,242,230,.55)}",
    "#screen-morning .mrows{display:inline-block;text-align:right;margin-top:1.6vh;max-width:100%}",
    "#screen-morning .mrow{display:flex;flex-direction:row;align-items:center;margin:1vh 0;opacity:0;transform:translateY(1.6vh);",
    "transition:opacity .5s ease,transform .6s cubic-bezier(.22,1,.36,1)}",
    "#screen-morning.go .mrow{opacity:1;transform:none}",
    "#screen-morning .mic{flex:none;display:block;width:5.4vh;height:5.4vh;margin-left:2.2vh}",
    "#screen-morning .mic svg{display:block;width:100%;height:100%;fill:#3cf2e6;filter:drop-shadow(0 0 1vh rgba(60,242,230,.45))}",
    "#screen-morning .mic svg.wx{filter:none}",
    "#screen-morning .mtx{font:500 4.1vh/1.3 Manrope,system-ui,sans-serif;color:#ededed}",
    "#screen-morning .mtx .s{color:#9fd9d4}",
    "#screen-morning .mtx .ltr{display:inline-block;direction:ltr;unicode-bidi:embed}",
    "#screen-morning .mtx .tip{display:inline-block;margin-right:1.6vh;padding:.2vh 1.8vh;border-radius:3vh;background:rgba(60,242,230,.14);",
    "border:1px solid rgba(60,242,230,.4);color:#3cf2e6;font-weight:700}",
    "#screen-morning .mrow.none .mtx{color:#9fd9d4}",
    "#screen-morning .mrow.cheer .mtx{color:#ffe3a3}",
    "#screen-morning .mrow.cheer svg{fill:#ffc23a;filter:drop-shadow(0 0 1vh rgba(255,194,58,.5))}",
    ".msun{position:fixed;z-index:4;pointer-events:none;opacity:0;transform:translateY(30vh) scale(.7)}",
    ".msun.up{-webkit-animation:msunUp 2.8s cubic-bezier(.22,1,.36,1) forwards;animation:msunUp 2.8s cubic-bezier(.22,1,.36,1) forwards}",
    ".msun svg{position:relative;display:block;width:100%;height:100%}",
    ".msun .msunph{fill:#ffc23a}",
    ".msunglow{position:absolute;left:-35%;top:-35%;width:170%;height:170%;border-radius:50%;",
    "background:radial-gradient(circle closest-side,rgba(255,205,120,.42),rgba(255,170,80,.12) 55%,rgba(0,0,0,0) 100%)}",
    "@-webkit-keyframes msunUp{0%{opacity:0;-webkit-transform:translateY(30vh) scale(.7)}35%{opacity:1}",
    "70%{opacity:.95;-webkit-transform:translateY(-5vh) scale(1)}100%{opacity:0;-webkit-transform:translateY(-8vh) scale(1.04)}}",
    "@keyframes msunUp{0%{opacity:0;transform:translateY(30vh) scale(.7)}35%{opacity:1}",
    "70%{opacity:.95;transform:translateY(-5vh) scale(1)}100%{opacity:0;transform:translateY(-8vh) scale(1.04)}}"
  ].join("");
  function css() {
    var d = doc();
    if (!d || d.getElementById("morningStyle")) return;
    var st = d.createElement("style");
    st.id = "morningStyle";
    st.textContent = CSS;
    (d.head || d.documentElement).appendChild(st);
  }
  function build() {
    var d = doc();
    if (!d || !d.body || el) return;
    css();
    el = d.createElement("section");
    el.id = "screen-morning";
    el.setAttribute("dir", "rtl");
    var card = d.createElement("div");
    card.className = "mcard";
    titleEl = d.createElement("div");
    titleEl.className = "mtitle";
    rowsEl = d.createElement("div");
    rowsEl.className = "mrows";
    card.appendChild(titleEl);
    card.appendChild(rowsEl);
    el.appendChild(card);
    var waiting = false;
    el.addEventListener("click", function (e) {   // a tap closes it (not a double tap: that one is her «silent»)
      if (e && e.target && e.target.closest && e.target.closest(".eyespot")) return;   // app.js takes her eyes' tap
      if (waiting) return;
      waiting = true;
      setTimeout(function () {
        waiting = false;
        try {
          if (W.Shush && typeof W.Shush.doubleSoon === "function" && W.Shush.doubleSoon()) return;
          if (P.shown() === "morning") P.hideScreen();
        } catch (x) { report(x, "morning tap"); }
      }, 380);
    });
    P.screen("morning", { el: el, from: [0, -0.85], hold: CARD_MS, label: "ملخص الصبح", onShow: onShow, onHide: onHide });
  }

  // ---------------------------------------------------------------- a person's phone: the card each time she is opened (Jan 2, 2027, he chose it on the phone: «مع كل فتحة»)
  // opened = the page began, or she is in sight again after 2 s or more out of it (the home button, another app, the screen off); coming back from the cameras isn't one. Something of hers that is on
  // (a talk, a game, a countdown that rings) goes first: the card waits for it 12 s and then lets it be. The day's first one is still her whole morning moment when she sees a face in time
  var openT = null, outAt = 0, byOpen = 0,   // byOpen: this card came with the opening: the day's own moment (and the bulletin after it) is still to come
     AGAIN_MS = 2000, OPEN_MS = 12000;
  function camsUp() { try { return !!(W.FaridaNative && W.FaridaNative.camsUp && W.FaridaNative.camsUp()); } catch (e) { return false; } }
  function went() { clearTimeout(openT); if (!outAt) outAt = camsUp() ? -1 : Date.now(); }
  function came(first) {
    var was = outAt; outAt = 0; if (!person()) return;
    if (!first && (was <= 0 || Date.now() - was < AGAIN_MS)) return;
    clearTimeout(openT); var t0 = Date.now(), wait = Math.round((load().card === dayKey(now()) ? 1200 : 6000) * pace());
    openT = setTimeout(function go() {
      if (run || !P || P.stub || P.shown() === "morning") return;
      var d = doc(), b = (d && d.getElementById("kidLink")) || !callName() ? "not hers yet" : blocked();
      if (!b) { note("opened: the card"); byOpen = Date.now(); M.show(); return; }
      if (Date.now() - t0 < OPEN_MS + wait && b !== "hidden") openT = setTimeout(go, 700); else note("opened: no card: " + b);
    }, wait);
  }

  // ---------------------------------------------------------------- the part
  var M = W.FaridaMorning = {
    v: 1,
    pace: 1,             // tests: 0.05 plays the moment 20 times faster
    eveningCard: true,   // from 13:00 the card still shows, as «مساء الفل» (false: a happy look only)
    runs: 0, shows: 0, chirps: 0, last: null,
    lines: LINES,
    dayKey: dayKey,
    facts: function (t) { return facts(t || now(), ""); },   // without the name (tests, other parts)
    speech: speech,
    cheerNext: function () { return cheer(now(), true); },   // (tests)
    blocked: blocked,
    due: due,
    busy: busy,
    /** faces.js (INTEGRATION.md): the morning greeting took this first sight of the day: no second «أهلاً» */
    claimed: function () { return claimAt > 0 && Date.now() - claimAt < CLAIM_MS; },
    /** the card now (voice: show_screen("morning") does the same) */
    show: function () { return !!(P && P.showScreen && P.showScreen("morning", { hold: CARD_MS })); },
    consider: function (why) { consider(why || "call"); },
    stop: function () { if (run && !run.shown) abort("stop"); },
    get log() { return logs.slice(); },
    get running() { return !!run; }
  };

  try {
    if (!P) throw new Error("no FaridaPlug");
    if (person()) { var s0 = load(); if (!s0.hers) { s0.hers = 1; s0.card = s0.said = ""; save(s0); } }   // (the first start that knows whose it is: today's hello is hers too)
    P.on("seen", function (d) {
      if (!d || (d.who !== "owner" && !(person() && d.who === "known"))) return;   // known guests and strangers never start it
      if (typeof d.name === "string" && d.name) name = d.name;
      consider("seen");
    });
    P.on("gone", function (d) { if (d && d.who === "owner" && P.shown() !== "morning") name = ""; });
    P.on("minute", function () { if (ownerHere()) consider("minute"); });
    P.on("home", function (h) { if (h && typeof h === "object") home = h; });
    P.on("open", function () {   // a talk opened by her name: the first one of the day is behind us
      var t = now(), st = load(), k = dayKey(t);
      if (st.talk !== k) { st.talk = k; save(st); }
      if (run && !run.shown) abort("talk");
    });
    P.on("close", function () { soon("talk over"); });
    P.on("screen", function (s) { if (s && !s.on && s.name !== "morning") soon("screen gone"); });
    P.on("whatsnew", function (s) { if (s && !s.on) soon("gift over"); });
    P.on("pause", function () { paused = true; if (run && !run.shown) abort("paused"); });
    P.on("resume", function () { paused = false; soon("resume"); });
    var d0 = doc();
    if (d0 && typeof d0.addEventListener === "function") d0.addEventListener("visibilitychange", function () { if (d0.hidden && run && !run.shown) abort("hidden"); if (d0.hidden) went(); else came(); });
    if (W.FaridaScreen && W.FaridaScreen.on) W.FaridaScreen.on(function (on) { if (!on) went(); else came(); });
    P.context("morning", function () {
      var t = now(), h = t.getHours();
      if (h < DAY_START || h >= DAY_END) return "";
      return load().talk !== dayKey(t) ? "ده أول كلام بينكم النهارده" : "";
    }, 70);
    P.ui(function () { try { build(); came(true); } catch (e) { report(e, "morning build"); } });
  } catch (e) { report(e, "morning"); }
})();
