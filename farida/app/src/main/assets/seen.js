// seen.js: who the house's cameras saw, on her screen (build 22; he asked Dec 20: «وانا بره البيت لو تم رصد شخص فريده
// توريني صوره من الكاميرا عالشاشه للحظه اللي فيها الشخص / ولو جوه البيت تعرضلي الفيديو»).
// The NAS keeps the person events its cameras caught (6 h, 40 at most, in its memory only): nas/farida/events?since=<its
// t> (the page's NAS proxy adds the key), each one's still at nas/farida/event/<id>.jpg, its clip only on the home
// Wi-Fi. The page asks every 10 s at home, 30 s away or without the NAS, 60 s while she is paused or asleep at night,
// 5 min when the NAS doesn't know the question yet (404). A new event (a GROUP: the newest one and the others within
// 90 s of it, 4 at most; older ones only counted «+N»):
//  - away from home (office.js): with his face in front (Office.houseOk()) its STILL screen at once; else a card with no
//    picture («الكاميرا شافت حد / عند البوابة الساعة ٢:٠٢ م / دوس عشان تشوف»), and the still waits for his face (3 h
//    at most). A tap on the card (his deliberate tap) shows it at once;
//  - at home: a fresh one (15 min) with its clip → the VIDEO natively (FaridaNative.clip: libVLC, muted); the still
//    instead when the player says nothing played (FaridaNative.clipResult(), read on "resume"), or for an older one.
// Build 73 (Dec 23, he said «الكاميرات مش بتطلع علي farida tablet زي التلفزيون / انا عايزها تبقي بنفس الطريقه / الكاميرات بتظهر
// كلها سوا»): at home an event shows the way the TV shows it, EVERY CAMERA AT ONCE:
//  - live, the moment it starts: the NAS says an event is on ("live" in its answer, asked every 2.5 s) → all the cameras in
//    one grid natively (FaridaNative.camsEvent), over her face as it is (she isn't woken for it); it closes with the event,
//    by the TV's own times. What he saw live isn't shown again; what he closed himself stays closed, and nothing comes by
//    itself for 3 min after;
//  - not seen live (a talk, a drawing…): the event on ONE split screen, every camera on one clock, the very file
//    the TV gets ("mix", made by the NAS in about a minute); the clips one by one only when it can't be had.
// Build 140 (Dec 27, he said «التابلت لما بيطلعلي الكاميرات شافت حد بيطلع كاميرتين ٢ بس مش ٤»): the still screen shows EVERY
// camera too: the ones that saw somebody with that moment's picture, the others as they are now («دلوقتي», a new picture
// every few seconds), only with his face / at home (houseOk): a tap without his face opens the event's own pictures alone.
// It waits while she is paused, talking, on another screen, busy (a drawing, the lamp, a photo, a timer's card, an
// animation, a moment, the morning card, the gift) and, but for the live cameras, in prayer's calm minutes; asleep at night she stays asleep and it
// waits; by day she is woken for it (and put back to sleep after, when it was us who woke her), in a dark room too, like the TV: only a still or a
// card waits for the light.
// No sound at all (her waking chirps are hushed for it). Her tool show_camera_event {} shows the last one again; her
// prompt gets today's events (at home, or with his face). localStorage "seenCam": the cursor, the ids shown (100 at
// most), today's counters. Never a link or a key in a log. Plain ES5, one IIFE, no interval of its own; loading it never
// throws (FaridaPlug.err(e, "seen")).
(function () {
  "use strict";
  var W = window;
  if (W.FaridaSeen && W.FaridaSeen.v) return;   // loaded twice: the first one keeps going

  var P = W.FaridaPlug || null;
  function report(e, where) {
    try {
      where = where || "seen";
      if (P && typeof P.err === "function") P.err(e, where);
      else if (W.FaridaDiag && typeof W.FaridaDiag.add === "function") W.FaridaDiag.add("seen", e, where);
    } catch (x) { /* never from here */ }
  }

  // ---------------------------------------------------------------- settings (tests may change them: FaridaSeen.cfg)
  var CFG = {
    firstMs: 4000,                 // the first question after she starts
    homeMs: 10000,                 // then: at home (a NAS that doesn't say when an event is on)
    liveMs: 2500,                  // at home, the NAS says it: the cameras come within seconds of the start
    awayMs: 30000,                 // away from home, or no NAS
    idleMs: 60000,                 // paused / hidden, or asleep at night
    missMs: 300000,                // the NAS doesn't know the question (an older NAS)
    errMs: 30000,                  // after a failed question, at least this
    fetchMs: 8000,                 // one question: 8 s at most
    toolFetchMs: 4500,             // her tool's question (her tool has 6 s)
    jpgMs: 15000,                  // one still
    oldMs: 30 * 60000,             // her first start ever: older events are only remembered
    keepMs: 6 * 3600000,           // older than this: dropped
    groupMs: 90000,                // one group: within 90 s of its newest
    groupMax: 6,   // build 143 (Dec 27): a fifth camera came; six fit on the screen, no camera is left out
    vidMax: 3,
    vidFreshMs: 15 * 60000,        // a video only for a fresh one
    cardMs: 30000,
    cardWaitMs: 3 * 3600000,       // a card's group waits for his face this long
    holdMs: 25000,                 // the still screen
    mergeMs: 10000,                // a newer event joins the screen up now only in its first 10 s
    recheckMs: 3000,               // while something waits
    wakeMs: 1700,                  // after waking her, then it shows
    lampMs: 4000,                  // and the lamp's animation this much longer at most
    hushMs: 6000,                  // her chirps are quiet this long around waking / sleeping for it
    busyMs: 2000,                  // the player still closing ("busy"): again after this
    busyTries: 3,                  // this many times, then the still
    clipTickMs: 5000,              // the video: a look at the player's word
    clipNoneMs: 60000,             // the player never came (no pause, no word): the still
    clipLostMs: 10 * 60000,        // no word at all: give up
    liveFreshMs: 9000,             // «an event is on» counts only this long after the NAS said it (back from a pause: ask first)
    liveNoneMs: 20000,             // the cameras' screen never came
    liveLostMs: 35 * 60000,        // no word from it at all (it stays up 30 min at most)
    liveTries: 3,
    winBeforeMs: 60000,            // an event's clip says it began up to a minute before its start mark (the TV's own rule)
    winKeepMs: 30 * 60000,
    hisFreeMs: 10 * 60000,         // a view with no idle clock (his face's, his phone's; build 105): he surely saw this much of it, not hours
    hisMs: 3 * 60000,              // he closed the cameras: nothing by itself this long
    mixMs: 4 * 60000,              // the split screen is waited for this long, then the clips one by one
    mixAskMs: 2500,
    mixToolMs: 1500,               // her tool: a short question about it
    afterMs: 600,                  // after a show, the next look
    owedMs: 15 * 60000,            // she is put back to sleep only this soon after we woke her
    shownMax: 100,
    itemsMax: 40
  };

  var NAME = "seen", TOOL = "show_camera_event", KEY = "seenCam";
  var TITLE = "الكاميرا شافت حد", TAP = "دوس عشان تشوف", LABEL = "آخر حد كاميرات البيت شافته";
  var NONE = "الكاميرات مشافتش حد في آخر ٦ ساعات", NO_NAS = "مقدرتش أوصل لكاميرات البيت دلوقتي.";
  var HOUSE_NO = "(صور كاميرات البيت لصاحب البيت بس، وهو مش قدامي دلوقتي: اعتذري بلطف في جملة واحدة قصيرة ومتعرضيهاش. " +
    "ولو هو اللي بيكلمك، قوليله يبصّلك ثانية ويطلبها تاني)";
  var ALL = "كل الكاميرات";
  var AR = "٠١٢٣٤٥٦٧٨٩";
  var ID_RE = /^[0-9a-f]{12}$/, DAY_RE = /^\d{4}-\d\d-\d\d$/;
  // Phosphor Icons (MIT, (c) 2023 Phosphor Icons), fill weight, viewBox 0 0 256 256: video-camera
  var CAM = "M192,72V184a16,16,0,0,1-16,16H32a16,16,0,0,1-16-16V72A16,16,0,0,1,32,56H176A16,16,0,0,1,192,72Zm58,.25a8.23,8.23,0,0,0-6.63,1.22L209.78,95.86A4,4,0,0,0,208,99.19v57.62a4,4,0,0,0,1.78,3.33l33.78,22.52a8,8,0,0,0,8.58.19,8.33,8.33,0,0,0,3.86-7.17V80A8,8,0,0,0,250,72.25Z";

  // ---------------------------------------------------------------- small helpers
  function isArr(a) { return Object.prototype.toString.call(a) === "[object Array]"; }
  function str(v) { return v == null ? "" : String(v); }
  function num(v) {
    var n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? +v : NaN;
    return isFinite(n) ? n : null;
  }
  function int(v) { var n = num(v); return n == null ? null : Math.floor(n); }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function dg(s) { return str(s).replace(/[0-9]/g, function (c) { return AR.charAt(+c); }); }
  function nowMs() {   // the plug's clock (tests set it): event ages, days
    try { if (P && typeof P.now === "function") { var d = P.now(); if (d && isFinite(d.getTime())) return d.getTime(); } } catch (e) { /* real clock */ }
    return Date.now();
  }
  function doc() { return W.document || null; }
  function face() { var F = W.Face; return F && !F.stub && typeof F.set === "function" ? F : null; }
  function svg(path) { return '<svg viewBox="0 0 256 256" aria-hidden="true"><path d="' + path + '"/></svg>'; }
  function clean(v, n) { return str(v).replace(/[\u0000-\u001f\u007f<>\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, n); }
  function pace() { var k = S ? num(S.pace) : null; return k != null && k > 0 ? k : 1; }
  function ms(v) { return Math.max(0, Math.round(v * pace())); }
  var logs = [];
  function note(line) {
    try {
      var d = new Date();
      logs.push(pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds()) + " " + line);
      while (logs.length > 40) logs.shift();
    } catch (e) { /* fine */ }
  }
  function dayKey(t) { var d = new Date(t); return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
  /** «٢:٠٢ م» (the tablet's time) */
  function hm(t) { var d = new Date(t), h = d.getHours(); return dg((h % 12 || 12) + ":" + pad2(d.getMinutes())) + (h < 12 ? " ص" : " م"); }
  function agoText(t) {
    var m = Math.max(0, Math.round(t / 60000)), h;
    if (m < 1) return "دلوقتي";
    if (m === 1) return "من دقيقة";
    if (m === 2) return "من دقيقتين";
    if (m <= 10) return "من " + dg(m) + " دقايق";
    if (m < 60) return "من " + dg(m) + " دقيقة";
    h = Math.round(m / 60);
    if (h === 1) return "من ساعة";
    if (h === 2) return "من ساعتين";
    return "من " + dg(h) + " ساعات";
  }
  function timesText(n) { return n === 1 ? "مرة واحدة" : n === 2 ? "مرتين" : n <= 10 ? dg(n) + " مرات" : dg(n) + " مرة"; }

  // ---------------------------------------------------------------- what she keeps (localStorage "seenCam")
  // {c: the NAS's largest t seen, st: 1 once a question was answered, s: [ids shown], d: "YYYY-MM-DD", n: today's
  //  counters {g: got, s: stills shown, v: videos played, f: videos / live cameras failed, c: cards, l: events shown live,
  //  m: split screens played}, ok: 1 = the NAS knows the question}
  var memRaw = null;
  function ls() { try { return W.localStorage || null; } catch (e) { return null; } }
  function zero() { return { g: 0, s: 0, v: 0, f: 0, c: 0, l: 0, m: 0 }; }
  function readDb() {
    var s = ls(), raw = memRaw, o = null, db = { c: 0, st: 0, s: [], d: "", n: zero(), ok: 0 }, i, k;
    if (s) { try { raw = s.getItem(KEY); } catch (e) { raw = memRaw; } }
    try { o = raw ? JSON.parse(raw) : null; } catch (e2) { o = null; }
    if (!o || typeof o !== "object") return db;
    var c = num(o.c);
    if (c != null && c > 0) db.c = c;
    db.st = o.st ? 1 : 0;
    if (isArr(o.s)) for (i = 0; i < o.s.length; i++) if (ID_RE.test(str(o.s[i])) && db.s.indexOf(o.s[i]) < 0) db.s.push(o.s[i]);
    while (db.s.length > CFG.shownMax) db.s.shift();
    db.d = DAY_RE.test(str(o.d)) ? o.d : "";
    if (o.n && typeof o.n === "object") for (k in db.n) if (db.n.hasOwnProperty(k)) { var v = int(o.n[k]); if (v != null && v >= 0) db.n[k] = v; }
    db.ok = o.ok ? 1 : 0;
    return db;
  }
  var db = readDb();
  function save() {
    var raw = JSON.stringify({ c: db.c, st: db.st, s: db.s, d: db.d, n: db.n, ok: db.ok }), s = ls();
    memRaw = raw;
    if (s) { try { s.setItem(KEY, raw); } catch (e) { /* memory only */ } }
  }
  function counts() { return db.d === dayKey(nowMs()) ? db.n : zero(); }
  function bump(k, by) {
    var t = dayKey(nowMs());
    if (db.d !== t) { db.d = t; db.n = zero(); }
    db.n[k] += by || 1;
    save();
  }
  function isShown(id) { return db.s.indexOf(id) >= 0; }
  function markShown(ids) {
    var n = 0;
    for (var i = 0; i < ids.length; i++) if (ID_RE.test(ids[i]) && db.s.indexOf(ids[i]) < 0) { db.s.push(ids[i]); n++; }
    if (!n) return;
    while (db.s.length > CFG.shownMax) db.s.shift();
    save();
  }

  // ---------------------------------------------------------------- the events she holds (memory only)
  var items = {}, offset = 0;   // offset: her clock - the NAS's (ms), from its "now"
  function parseItem(x) {
    if (!x || typeof x !== "object") return null;
    var id = str(x.id), t = num(x.t), at = num(x.at), from = num(x.from), till = num(x.till);
    if (!ID_RE.test(id) || t == null || t <= 0 || at == null || at <= 0) return null;
    return { id: id, t: t, at: at, cam: clean(x.cam, 24), label: clean(x.label, 40), jpg: x.jpg === true, vid: x.vid === true,
      from: from != null && from >= 0 ? from : 0, till: till != null && till >= 0 ? till : 0 };
  }
  function localAt(it) { return it.at * 1000 + offset; }
  function ageOf(it) { return nowMs() - localAt(it); }
  function byNewest(a, b) { return b.at - a.at || b.t - a.t; }
  function all() {
    var l = [], k;
    for (k in items) if (items.hasOwnProperty(k)) l.push(items[k]);
    return l.sort(byNewest);
  }
  function pendingList() { return all().filter(function (it) { return !isShown(it.id) && ageOf(it) <= CFG.keepMs; }); }
  function idOf(it) { return it.id; }
  function idsOf(g) { return g ? g.items.map(idOf).concat(g.rest.map(idOf)) : []; }
  function nameOf(it) { return it.label || it.cam || "الكاميرا"; }
  function placeOf(g) {
    var l = [], i;
    for (i = 0; i < g.items.length && l.length < 2; i++) { var n = nameOf(g.items[i]); if (l.indexOf(n) < 0) l.push(n); }
    return l.join(" و");
  }
  /** list newest first → {key: the newest's id, items: it and the others within 90 s (groupMax at most), rest: the others} */
  function groupOf(list) {
    if (!list.length) return null;
    var top = list[0], g = { key: top.id, items: [top], rest: [] }, i;
    for (i = 1; i < list.length; i++) {
      if (g.items.length < CFG.groupMax && top.at - list[i].at <= CFG.groupMs / 1000) g.items.push(list[i]);
      else g.rest.push(list[i]);
    }
    return g;
  }
  /** the newest group of all she holds (shown or not), the unshown others as its rest: her tool, show_screen "seen" */
  function latestGroup() {
    var l = all().filter(function (it) { return ageOf(it) <= CFG.keepMs; }), g = groupOf(l);
    if (!g) return null;
    var ids = g.items.map(idOf);
    g.rest = pendingList().filter(function (it) { return ids.indexOf(it.id) < 0; });
    return g;
  }
  /** events older than 6 h (and a card's group older than 3 h) are dropped: seen, never shown */
  function trim() {
    var l = all(), gone = [], i;
    for (i = 0; i < l.length; i++) {
      if (ageOf(l[i]) > CFG.keepMs || i >= CFG.itemsMax) {
        if (!isShown(l[i].id)) gone.push(l[i].id);
        delete items[l[i].id];
      }
    }
    if (gone.length) { markShown(gone); note("dropped (old): " + gone.length); }
  }

  // ---------------------------------------------------------------- where she is, what she is doing
  var paused = false;
  function docHidden() { var d = doc(); return !!(d && d.hidden); }
  function placeNow() {
    var O = W.Office;
    try { if (O && typeof O.place === "function") return str(O.place()) || "home"; } catch (e) { /* home */ }
    return "home";
  }
  function isAway() { var O = W.Office; return !!(O && typeof O.place === "function") && placeNow() !== "home"; }
  function houseOk() {
    var O = W.Office;
    if (!O || typeof O.houseOk !== "function") return true;
    try { return O.houseOk() === true; } catch (e) { return false; }
  }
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
  function lampBusy() { try { return !!(W.Lamp && W.Lamp.busy); } catch (e) { return false; } }
  function timerBoard() {   // timers.js: an alarm / timer / reminder card is up, or its tune plays
    try { var T = W.Timers; if (T && !T.stub && typeof T.state === "function") { var s = T.state(); return !!(s && (s.board || s.on)); } } catch (e) { /* fine */ }
    return false;
  }
  function calm() {   // prayer.js: the calm minutes after a prayer time
    try { return !!(P && typeof P.policy === "function" && P.policy("greet", { kind: "camera" }) === false); } catch (e) { return false; }
  }
  function busyOf(o) { try { return !!(o && typeof o.busy === "function" && o.busy()); } catch (e) { return false; } }
  function asleepNow() {
    var T = W.Talk, F = face();
    try { if (T && T.asleep) return true; } catch (e) { /* below */ }
    return !!(F && (F.sleeping || F.dozing));
  }
  function roomDark() { try { return !!(W.Room && W.Room.state === "dark"); } catch (e) { return false; } }
  function night() { try { return !!(P && P.night()); } catch (e) { return false; } }
  /** her clock or her weather up: he is doing nothing there, so an event's cameras come over it like over the TV's film */
  function overIt(m) { return m === "clock" || m === "weather"; }
  /** "" when a group may show now, else why not (silent doesn't stop it: no sound comes with it); lv: the live cameras */
  function blocked(lv) {
    if (paused || docHidden()) return "hidden";
    if (talkBusy()) return "talk";
    var sh = P.shown(), m = uiMode();
    if ((sh && sh !== NAME && !(lv && overIt(sh))) || (m !== "face" && m !== NAME && !(lv && overIt(m)))) return "screen";
    try { if ((W.Draw && W.Draw.busy) || lampBusy() || (W.Photo && W.Photo.busy) || (W.Rps && (W.Rps.busy || W.Rps.hiding))) return "busy"; } catch (e) { /* fine */ }
    if (timerBoard()) return "timer";
    if (!lv && calm()) return "calm";   // (live: like the TV, which waits for nothing; it makes no sound. Dec 23 14:43: the TV showed them, she didn't: Asr)
    try { if (W.Fx && W.Fx.playing && W.Fx.playing.length) return "fx"; } catch (e2) { /* fine */ }
    if (busyOf(W.Moments)) return "moment";
    if (busyOf(W.FaridaMorning)) return "morning";
    if (busyOf(W.FaridaWhatsNew)) return "gift";
    return "";
  }
  function interrupted(r) {   // while she wakes for it
    if (paused || docHidden()) return "hidden";
    if (r.forced) return "";
    if (talkBusy()) return "talk";
    var sh = P.shown(), m = uiMode(), lv = r.act === "live";
    if ((sh && sh !== NAME && !(lv && overIt(sh))) || (m !== "face" && m !== NAME && !(lv && overIt(m)))) return "screen";
    return "";
  }

  // ---------------------------------------------------------------- the NAS (never a link or a key in a log)
  function fail(why, status) { var e = new Error(why); e.status = status || 0; return e; }
  /** fetch with a time limit (AbortController where the WebView has it) → Promise of the Response */
  function fetchRes(url, toMs) {
    return new Promise(function (resolve, reject) {
      var done = false, ctl = null, to = null, opts = { cache: "no-store" }, p;
      function fin(ok, v) { if (done) return; done = true; if (to) clearTimeout(to); if (ok) resolve(v); else reject(v); }
      if (typeof W.fetch !== "function") { fin(false, fail("no fetch")); return; }
      try { if (typeof W.AbortController === "function") ctl = new W.AbortController(); } catch (e) { ctl = null; }
      if (ctl) opts.signal = ctl.signal;
      to = setTimeout(function () { try { if (ctl) ctl.abort(); } catch (e) { /* fine */ } fin(false, fail("timeout")); }, toMs);
      try { p = W.fetch(url, opts); } catch (e2) { fin(false, e2); return; }
      Promise.resolve(p).then(function (r) { fin(true, r); }, function (e) { fin(false, e); });
    });
  }
  function fetchJson(url, toMs) {
    return fetchRes(url, toMs).then(function (r) {
      if (!r || !r.ok) throw fail("http", r ? r.status : 0);
      var j;
      try { j = r.json(); } catch (e) { throw fail("bad answer", "bad"); }
      return Promise.resolve(j).then(null, function () { throw fail("bad answer", "bad"); });   // not JSON (a proxy's page)
    });
  }
  function fetchBlob(url, toMs) {
    return fetchRes(url, toMs).then(function (r) {
      if (!r || !r.ok || typeof r.blob !== "function") throw fail("http", r ? r.status : 0);
      return r.blob();
    }).then(function (b) {
      if (!b || !(b.size > 0) || (b.type && !/^image\//i.test(b.type))) throw fail("not a picture");
      return b;
    });
  }

  var pollT = null, polling = null, auto = true, dead = false, needFull = true, polls = 0;
  var lastPoll = { ok: false, status: "", at: 0 };
  function sinceText(s) { return s > 0 ? String(s) : "0"; }
  /** one question → Promise of {ok, status, n (new events)}; never rejects. since: 0 = all the NAS keeps, null = from the
   *  cursor (the first question of every start asks for all: her memory of them starts empty) */
  function pollOnce(since, toMs, mix) {   // mix: also how the split screen of this event is doing
    if (polling) return polling;
    var full = since === 0 || (since == null && needFull), s = full ? 0 : since != null ? since : db.c, before = db.c;
    polls++;
    saidNow = nowText();
    polling = fetchJson("nas/farida/events?since=" + sinceText(s) + (mix ? "&mix=" + mix : "") + saidNow, toMs || CFG.fetchMs).then(function (o) {
      polling = null;
      return took(o, before);
    }, function (e) {
      polling = null;
      return failed(e);
    }).then(null, function (e) {
      polling = null;
      report(e, "seen poll");
      return { ok: false, status: "err", n: 0 };
    });
    return polling;
  }
  function took(o, before) {
    if (!o || typeof o !== "object" || !isArr(o.items)) return failed(fail("bad answer", "bad"));
    var nasNow = num(o.now), t = nowMs(), first = !db.st, maxT = db.c, n = 0, i;
    if (nasNow != null && nasNow > 0) {
      offset = t - nasNow * 1000;
      if (db.c && nasNow < db.c - 60) { note("the NAS's clock went back: from the start"); db.c = 0; maxT = 0; before = 0; }
    }
    tookLive(o);
    tookAct(num(o.act));
    for (i = 0; i < o.items.length && i < 60; i++) {
      var it = parseItem(o.items[i]);
      if (!it) continue;
      var had = !!items[it.id];
      items[it.id] = it;   // its newest word (the video flag changes with where she asks from)
      if (it.t > maxT) maxT = it.t;
      if (first) {   // her first start ever: what is older than 30 min is only remembered
        var age = nasNow != null && nasNow > 0 ? nasNow - it.at : (t - it.at * 1000) / 1000;
        if (age * 1000 > CFG.oldMs) { markShown([it.id]); continue; }
      }
      if (!had && it.t > before && !isShown(it.id)) n++;
    }
    db.c = maxT;
    db.st = 1;
    db.ok = 1;
    save();
    if (n) { bump("g", n); note("got " + n); }
    needFull = false;
    lastPoll = { ok: true, status: "200", at: Date.now() };
    addTool();
    trim();
    if (pendingList().length || run || live) consider("poll");
    return { ok: true, status: 200, n: n };
  }
  function failed(e) {
    var st = e && e.status ? String(e.status) : "net";
    if (st !== lastPoll.status || lastPoll.ok) note("no answer: " + st);
    lastPoll = { ok: false, status: st, at: Date.now() };
    if (st === "404") {   // an older NAS: no events there; her tool goes until it answers
      dropTool();
      if (db.ok) { db.ok = 0; save(); }
    }
    return { ok: false, status: st, n: 0 };
  }
  function nextMs() {
    if (lastPoll.status === "404") return CFG.missMs;
    var meet = !!(W.FaridaScreen && W.FaridaScreen.meet);   // build 85: a meeting goes on asking at her usual pace: his phone ends it within seconds
    if ((paused && !meet) || docHidden()) return CFG.idleMs;   // (the cameras' own screen asks the NAS itself while it is up)
    if (night() && asleepNow() && !meet) return CFG.idleMs;
    var base = isAway() ? CFG.awayMs : knowsLive ? CFG.liveMs : CFG.homeMs;
    if (lastPoll.at && !lastPoll.ok) base = Math.max(base, CFG.errMs);
    return base;
  }
  function schedule(t) {
    if (pollT) clearTimeout(pollT);
    pollT = null;
    if (!auto || dead) return;
    pollT = setTimeout(pollTick, Math.max(0, t));
  }
  function shutHere() { var K = W.FaridaKid; return !!(K && K.on && K.shut && K.shut("cams")); }
  function pollTick() {
    pollT = null;
    if (!auto || dead) return;
    if (shutHere()) { needFull = true; if (live) { live.end = nowMs(); live = null; } items = {}; dropTool(); schedule(CFG.liveMs); return; }   // Dec 31, he: the cameras' switch of a person's phone is one package: shut = nothing of what they saw comes up either
    pollOnce(null).then(function () { if (!pollT) schedule(nextMs()); });
  }
  function pollSoon(t) { if (auto && !dead && !polling) schedule(t); }

  // ---------------------------------------------------------------- what she is doing now, for the buttons of his phone
  // (Dec 23, he said «في زراير المفروض تنور او تطفي لانها ممكن تعكس ال actions زي / اسكتي / نامي / الكاميرات / الجو»): each
  // question says «<silent><asleep><talking><screen off>-<what her screen shows>» and the last order of his phone she did; a
  // change asks at once. An order that waits on the NAS (its answer's "act") is read at once: it waited up to 20 s, and the
  // phone saw «done» with her next heartbeat, up to 5 min later.
  // (Jan 1, he said «مسموحه لاهل البيت فقط مش الضيوف»: &g=1 = somebody who isn't of the house is in front of her; the house's part of a bulletin on the TV goes)
  function guest() { var N = W.FaridaNews; try { return !!(N && N.guestNow && N.guestNow()); } catch (e) { return false; } }
  var saidNow = "", underCams = false, actAt = 0;
  function nowText() {
    var T = W.Talk, S = T && T.S, UI = W.FaridaUI, d = doc(), show;
    if (!S || !UI) return "";
    var Sc = W.FaridaScreen || {}, off = Sc.off === undefined ? !!W.FaridaAsleep : !!Sc.off;
    if (Sc.meet) show = "meet";   // build 85: a meeting is being written down (meet.js)
    else if (off) show = "off";
    else if (Sc.away) show = "app";   // another app is in front of her (apps.js)
    else if (paused) show = run && run.phase === "clip" ? "event" : underCams || (run && run.phase === "cams") ? "cameras" : "other";
    else show = d && d.getElementById && d.getElementById("stills") ? "cameras" : str(UI.mode).toLowerCase().replace(/[^a-z]/g, "").slice(0, 12);
    if (show === NAME) show = "event";
    if (show === "face") {   // what is on for a moment: «صوّري» and «حركة جديدة» light while they last
      var M = W.FaridaMoves && W.FaridaMoves.list, on = W.Fx && W.Fx.playing;
      if (W.Photo && W.Photo.busy) show = "photo"; else if (W.FaridaGames && W.FaridaGames.busy) show = "game"; else if (M && on && on.some(function (o) { return !!M[o.name]; })) show = "move";
    }
    return "&now=" + (W.Shush && W.Shush.silent ? 1 : 0) + (S.asleep || (W.Face && W.Face.sleeping === true) ? 1 : 0) + (S.awake && S.state !== "idle" ? 1 : 0) + (off ? 1 : 0) + "-" + (show.length > 1 ? show : "face")
      + (W.Ears && W.Ears.muted ? "&mic=1" : "") + (W.Senses && W.Senses.camShut && W.Senses.camShut() ? "&cam=1" : "") + (S.actDone ? "&act=" + S.actDone : "") + (guest() ? "&g=1" : "") + (Sc.away ? "&app=" + str(Sc.away).replace(/[^a-z]/g, "").slice(0, 12) : "");   // (mic: build 79, closed by hand; app: which one is in front)
  }
  W.onAwayTick = function () { if (auto && !dead && !polling && Date.now() - lastPoll.at > 4000) schedule(0); };
  var nowT = null;
  function nowTick() {
    nowT = null;
    if (!auto || dead) return;
    try { if (!polling && nowText() !== saidNow) pollSoon(0); } catch (e) { report(e, "seen now"); }
    nowT = setTimeout(nowTick, 1000);
  }
  function tookAct(id) {
    var T = W.Talk;
    if (!(id > 0) || !T || !T.S || typeof T.loadConf !== "function" || id <= (T.S.actDone || 0) || Date.now() - actAt < 1500) return;
    actAt = Date.now();
    T.loadConf();
  }

  // ---------------------------------------------------------------- an event on now, and its split screen (build 73)
  // The NAS's "live": {id, at, last} while an event is on (home Wi-Fi only), null when none. wins = the events she was told
  // of in the last 30 min: {id, at, end (0: on), open (when the cameras came up), heard (when the NAS last said it is on),
  // st: "" not shown | "up" | "seen" (live, or he closed it) | "none" (no picture: its split screen then) | "no" (he had just
  // closed one)}; a view he opened himself is one too (id "his"). hisUntil: he closed the cameras, nothing by itself before it
  var knowsLive = false, live = null, wins = [], hisUntil = 0, hisLast = 0, mixes = {};
  function winOf(id) { for (var i = 0; i < wins.length; i++) if (wins[i].id === id) return wins[i]; return null; }
  function tookLive(o) {
    var t = nowMs(), L, id = "", at = null;
    knowsLive = o.hasOwnProperty("live");   // (away: never there)
    L = o.live && typeof o.live === "object" ? o.live : null;
    if (L) { id = str(L.id); at = num(L.at); if (!ID_RE.test(id) || at == null || at <= 0) id = ""; }
    if (live && live.id !== id) { live.end = t; live = null; }
    if (id && !live) {
      live = winOf(id);
      if (live) live.end = 0;
      else { live = { id: id, at: at * 1000 + offset, end: 0, open: 0, st: "", tries: 0, heard: 0 }; wins.push(live); note("an event is on"); }
    }
    if (live) live.heard = Date.now();
    while (wins.length && wins[0] !== live && (wins.length > 20 || t - (wins[0].kept || wins[0].end || t) > CFG.winKeepMs)) wins.shift();
    var m = o.mix && typeof o.mix === "object" ? o.mix : null, x = m ? mixes[str(m.id)] : null, till = m ? num(m.till) : null;
    if (x && x.is === "soon" && (m.is === "ready" || m.is === "none")) {
      x.is = m.is === "ready" && till > 0 ? "ready" : "none";
      x.till = Math.min(3600, till || 0);
      note("split screen: " + x.is);
    }
  }
  /** he saw this event live, every camera at once (or closed it): not shown again */
  function covered(it) {
    var a = localAt(it), i, w;
    for (i = 0; i < wins.length; i++) {
      w = wins[i];
      if (w.st === "seen" && a >= w.open - CFG.winBeforeMs && a <= (w.end || nowMs())) return true;
    }
    return false;
  }
  /** he closed the cameras himself: this event is done, all of it, and nothing comes by itself for 3 min (what happens
   *  meanwhile counts as seen: a window that covers it) */
  function hisClose(from, ago) {
    hisUntil = Math.max(hisUntil, nowMs() - ago + CFG.hisMs);
    wins.push({ id: "closed", at: from, end: hisUntil, open: from, st: "seen", tries: 0, heard: 0 });
  }
  /** the cameras he opened himself went (FaridaNative.camsResult(), "his"): what they showed, he saw */
  function hisView() {
    var o = nativeWord("camsResult"), at = o ? num(o.at) : null, t = nowMs(), ago, from, end, free;
    if (!o || o.his !== 1 || at == null || at <= hisLast) return;
    hisLast = at;
    ago = Math.max(0, Date.now() - at);
    if (ago > CFG.winKeepMs) return;
    from = t - ago - Math.max(0, num(o.s) || 0) * 1000;
    free = o.free === 1; end = free ? Math.min(t - ago, from + CFG.hisFreeMs) : t - ago;   // (build 105: left on for hours with nobody there, what passed on it isn't «seen»)
    if (o.ok === true) {
      wins.push({ id: "his", at: from, end: end, open: from, st: "seen", tries: 0, heard: 0, kept: t });   // (kept from now, however long ago it ended: the events are only asked for after it)
      if (live && !live.st && (!free || o.why === "closed" || live.at <= end)) { live.st = "seen"; live.open = free ? Math.max(from, live.at) : from; }
    }
    if (o.why === "closed") hisClose(free ? t - ago : from, ago);
    note("his own look at the cameras: " + (int(o.s) || 0) + " s");
  }
  function absorb() {
    var l = pendingList().filter(covered).map(idOf);
    if (l.length) { markShown(l); note("seen live: " + l.length); }
  }
  /** the event on now, when its cameras should come up */
  function liveWants() {
    var N = W.FaridaNative;
    if (!live || live.st || isAway() || !N || typeof N.camsEvent !== "function") return null;
    if (nowMs() < hisUntil) { live.st = "no"; return null; }
    return Date.now() - live.heard <= CFG.liveFreshMs ? live : null;   // (old news: the next answer says)
  }
  /** why she stays asleep and it waits: at night; what can wait for the light (`still`), in a dark room by day too. (Dec 23 15:40: the room's light
   *  was off, the TV came on by itself for the event and the tablet didn't: «انا عايزها تبقي بنفس الطريقه») */
  function sleepWhy(still) { return !asleepNow() ? "" : night() ? "night" : still && roomDark() ? "dark" : ""; }
  function mixOf(g) { var m = g ? mixes[g.key] : null; return m && m.is === "ready" ? m : null; }
  function mixAsk(key) {
    var m = mixes[key], t = Date.now();
    if (!m) m = mixes[key] = { is: "soon", till: 0, at: 0, wait: 0 };
    if (m.is !== "soon" || polling || t - m.at < ms(CFG.mixAskMs)) return m;
    if (m.at) m.wait += Math.min(t - m.at, ms(10000));   // the time she really waited (not a pause between two questions)
    m.at = t;
    pollOnce(null, CFG.fetchMs, key);
    return m;
  }
  /** true while this group's split screen is still being made (asked for from here) */
  function mixWait(g) {
    if (!knowsLive || isAway()) return false;
    var m = mixAsk(g.key), i, o, k;
    if (m.is !== "soon") return false;
    for (i = 1; i < g.items.length; i++) { o = mixes[g.items[i].id]; if (o && o.wait > m.wait) m.wait = o.wait; }   // (a newer event joined the group: the wait goes on, it doesn't start again)
    if (m.wait > ms(CFG.mixMs)) { m.is = "none"; note("split screen: not in time, one by one"); return false; }
    for (k in mixes) if (mixes.hasOwnProperty(k) && !items[k]) delete mixes[k];
    return true;
  }

  // ---------------------------------------------------------------- when
  var run = null, runSeq = 0, recheckT = null, soonT = null, lastWhy = "", carded = {}, cardEl = null, owed = null, hushUntil = 0;
  function setWait(why) {
    if (why !== lastWhy) note("waits: " + why);
    lastWhy = why;
    if (!recheckT && !dead) recheckT = setTimeout(function () { recheckT = null; consider("recheck"); }, ms(CFG.recheckMs));
  }
  function soon(why) {
    if (soonT || dead) return;
    soonT = setTimeout(function () { soonT = null; consider(why); }, ms(1200));
  }
  function hush() { hushUntil = Date.now() + CFG.hushMs; }
  function videoList(g) {   // its clips the player can take, newest 3, oldest first
    var l = g.items.filter(function (it) { return it.vid && it.from >= 0 && it.till > it.from && it.till <= 3600; });
    return l.slice(0, CFG.vidMax).reverse();
  }
  function videoOk(g) {
    var N = W.FaridaNative;
    if (!N || typeof N.clip !== "function" || isAway()) return false;
    return ageOf(g.items[0]) <= CFG.vidFreshMs && videoList(g).length > 0;
  }
  /** what a group gets here: "still" | "video" | "card" | "" (it waits for his face) */
  function decide(g) {
    if (isAway()) {
      if (houseOk()) return "still";
      return carded.hasOwnProperty(g.key) ? "" : "card";
    }
    return videoOk(g) ? "video" : "still";
  }
  function consider(why) {
    if (!P || dead) return;
    try {
      if (run) { runConsider(why); return; }
      trim();
      absorb();
      var w = liveWants(), b = "";
      if (w) {   // an event is on: every camera live, now (asleep at night she stays asleep; by day a dark room holds nothing back)
        b = blocked(true) || sleepWhy();
        if (b) { setWait(b); return; }
        startLive(w, why);
        return;
      }
      var g = groupOf(pendingList());
      if (!g) { lastWhy = ""; return; }
      if (nowMs() < hisUntil && !isAway()) { setWait("he closed the cameras"); return; }
      var c = carded[g.key];
      if (c && ageOf(g.items[0]) > CFG.cardWaitMs) {   // his face never came: it doesn't show by itself any more
        markShown(idsOf(g));
        note("card's event too old now");
        consider(why);
        return;
      }
      var act = decide(g);
      if (!act) { setWait("his face"); return; }
      b = blocked();
      var sl = sleepWhy(act !== "video");   // by day she is woken for it (below)
      if (act === "video" && b !== "hidden" && !sl && mixWait(g)) { setWait(b || "split screen"); return; }   // (it is made while she talks, too)
      if (b) { setWait(b); return; }
      if (sl) { setWait(sl); return; }
      if (act === "card") { showCard(g); setWait("his face"); return; }
      start(g, act, false, why);
    } catch (e) { report(e, "seen consider"); }
  }

  // ---------------------------------------------------------------- a show (the still or the video)
  function later(r, t, fn) {
    r.timers.push(setTimeout(function () {
      if (run !== r) return;
      try { fn(r); } catch (e) { report(e, "seen step"); }
    }, ms(t)));
  }
  function startLive(w, why, forced) {   // her face stays as it is under it: nobody is woken, nothing to put back
    var r = run = { id: ++runSeq, g: null, w: w, act: "live", forced: !!forced, phase: "wake", woke: "", timers: [],
      t0: Date.now(), vidIds: [w.id], vidAt: 0, shownAt: 0, until: 0, busy: 0, t1: 0 };
    lastWhy = "";
    note("live (" + why + ")");
    go(r);
  }
  function openLive(r) {
    var N = W.FaridaNative, w = r.w, res = "";
    w.tries++;
    try { res = clean(N.camsEvent(w.id), 40); } catch (e) { res = "threw"; }
    if (res === "ok") {
      r.phase = "cams";
      r.vidAt = Date.now();
      w.st = "up";
      w.open = nowMs();
      later(r, CFG.clipTickMs, liveTick);
      return;
    }
    if (res === "cams") { w.st = "seen"; w.open = nowMs(); end(r, "the cameras are up already"); return; }   // he opened them himself
    note("live refused: " + res);
    if (w.tries < CFG.liveTries && res === "busy") { r.phase = "busy"; later(r, CFG.busyMs, liveAgain); return; }   // a video still closing
    w.st = "none";   // its split screen, when its clip is there
    if (res !== "asleep") bump("f");
    end(r, "no live");
  }
  function liveAgain(r) {
    var stop = interrupted(r);
    if (stop) { end(r, "stopped: " + stop); return; }
    if (screenUp()) { unscreen(r); return; }
    openLive(r);
  }
  function liveTick(r) {
    liveCheck("tick");
    if (run === r && r.phase === "cams") later(r, CFG.clipTickMs, liveTick);
  }
  /** the cameras' own word (FaridaNative.camsResult(), read on "resume"): it closed with the event, he closed it, no picture */
  function liveCheck(why) {
    var r = run, o, i, w, his;
    if (!r || r.phase !== "cams") return;
    o = nativeWord("camsResult");
    if (o && o.his !== 1 && fits(o, r)) {
      his = o.why === "closed";
      for (i = 0; isArr(o.ids) && i < o.ids.length; i++) if (o.ids[i] !== r.w.id && (w = winOf(str(o.ids[i])))) { w.open = r.w.open; w.st = o.ok === true || his ? "seen" : "none"; }   // (one after the other in the same view)
      r.w.st = o.ok === true || his ? "seen" : "none";
      if (his) hisClose(r.w.at, 0);
      bump(o.ok === true ? "l" : his ? "l" : "f");
      lastLive = [int(o.n) || 0, int(o.of) || 0, int(o.s) || 0, o.ms > 0 ? int(o.ms) : -1].join(".").slice(0, 24);
      note("live: " + (int(o.n) || 0) + " of " + (int(o.of) || 0) + " cameras, " + (int(o.s) || 0) + " s (" + clean(o.why, 30) + ")");
      end(r, "live over");
      return;
    }
    var waited = Date.now() - r.vidAt;
    if ((!paused && waited > ms(CFG.liveNoneMs)) || waited > CFG.liveLostMs) {
      r.w.st = "none"; bump("f"); note("live: the cameras never came (" + why + ")"); end(r, "no live");
    }
  }
  function start(g, act, forced, why) {
    var r = run = { id: ++runSeq, g: g, act: act, forced: !!forced, phase: "wake", woke: "", timers: [],
      t0: Date.now(), vidIds: [], vidAt: 0, shownAt: 0, until: 0, busy: 0, t1: 0 };
    lastWhy = "";
    note(act + " " + g.items.length + (g.rest.length ? "+" + g.rest.length : "") + " (" + why + ")");
    if (asleepNow()) {   // by day: her eyes open first (no chirp), then it shows
      var T = W.Talk, F = face(), woke = false;
      hush();
      if (T && T.asleep) {
        try { woke = T.wakeUp("camera") === true; } catch (e) { woke = false; }
        if (woke) { r.woke = "talk"; owed = { at: Date.now() }; }
      } else if (F && F.sleeping && !F.dozing && typeof F.seen === "function") {
        try { F.seen(); woke = true; r.woke = "face"; } catch (e2) { woke = false; }
      }
      if (!woke && !forced) { hushUntil = 0; run = null; setWait("asleep"); return; }
      if (woke) { later(r, CFG.wakeMs, afterWake); return; }
    }
    go(r);
  }
  function afterWake(r) {
    var stop = interrupted(r);
    if (stop) { end(r, "stopped: " + stop); return; }
    if (lampBusy() && Date.now() - r.t0 < ms(CFG.wakeMs) + CFG.lampMs) { later(r, 300, afterWake); return; }
    go(r);
  }
  function go(r) {
    dropCard();
    if (r.act === "still") showStill(r);
    else if (screenUp()) unscreen(r);
    else if (r.act === "live") openLive(r);
    else playVideo(r);
  }
  /** a screen is up: hers (clock, weather), a part's, or our still */
  function screenUp() { return !!P.shown() || uiMode() !== "face"; }
  /** a video never starts over a screen: app.js takes a screen back after its hold (the weather after a minute, ours
   *  after 25 s), and its way back to her face closes whatever plays natively over the page (NAT.camsClose, the clip's
   *  player too). The screen goes first. (Only her tool meets another part's screen here: by itself it waits for her face.) */
  function unscreen(r) {
    r.phase = "unscreen";
    r.t1 = Date.now();
    try { if (typeof P.hide === "function") P.hide(); else P.hideScreen(); } catch (e) { report(e, "seen unscreen"); }
    later(r, 500, afterUnscreen);
  }
  function afterUnscreen(r) {
    var stop = interrupted(r);   // a talk or another screen came meanwhile: nothing was shown yet, it comes again later
    if (stop) { end(r, "stopped: " + stop); return; }
    if (!screenUp()) { if (r.act === "live") openLive(r); else playVideo(r); return; }
    if (Date.now() - r.t1 > ms(4000)) {
      if (r.act === "live") { if (++r.w.tries >= CFG.liveTries) r.w.st = "none"; end(r, "the screen didn't go"); return; }
      note("the screen didn't go: the still"); fallback(r); return;
    }
    later(r, 250, afterUnscreen);
  }
  function playVideo(r) {
    var g = r.g, m = mixOf(g), l = m ? [g.items[0]] : videoList(g), N = W.FaridaNative, res = "";
    r.all = !!m;
    var json = JSON.stringify({ items: l.map(function (it) {
      if (m) return { id: it.id, label: ALL + " (الحركة عند " + placeOf(g) + ")", time: hm(localAt(g.items[g.items.length - 1])), from: 0, till: m.till, all: true };   // every camera on one clock, from the event's start
      return { id: it.id, label: nameOf(it), time: hm(localAt(it)), from: it.from, till: it.till };
    }), sound: false });
    try { res = clean(N.clip(json), 40); } catch (e) { res = "threw"; }
    // "busy": the player before this one is still closing (it goes a moment after her page is back): again shortly
    if (res === "busy" && r.busy < CFG.busyTries && !paused && !docHidden() && (r.forced || !talkBusy())) {
      r.busy++;
      r.phase = "busy";
      note("video: the player is busy, again in a moment");
      later(r, CFG.busyMs, videoAgain);
      return;
    }
    markShown(idsOf(g));
    if (res === "ok") {
      r.phase = "clip";
      r.vidIds = l.map(idOf);
      r.vidAt = Date.now();
      note(m ? "split screen: " + Math.round(m.till) + " s" : "video: " + l.length);
      later(r, CFG.clipTickMs, clipTick);
      return;
    }
    noVideo(r, "refused: " + res);
  }
  /** it didn't play: the split screen → the clips one by one → the still */
  function noVideo(r, why) {
    bump("f");
    note((r.all ? "split screen " : "video ") + why);
    if (r.all) {
      if (mixes[r.g.key]) mixes[r.g.key].is = "none";
      r.busy = 0;
      if (videoOk(r.g)) { r.phase = "busy"; later(r, CFG.busyMs, videoAgain); return; }
    }
    fallback(r);
  }
  function videoAgain(r) {
    var stop = interrupted(r);   // a talk or another screen came while it waited: not shown yet, it comes again later
    if (stop) { end(r, "stopped: " + stop); return; }
    if (screenUp()) { unscreen(r); return; }   // her tool in a talk: a screen he asked for meanwhile goes first
    playVideo(r);
  }
  function clipTick(r) {
    clipCheck("tick");
    if (run === r && r.phase === "clip") later(r, CFG.clipTickMs, clipTick);
  }
  function clipResult() { return nativeWord("clipResult"); }
  function nativeWord(fn) {
    var N = W.FaridaNative, raw = "", o = null;
    if (!N || typeof N[fn] !== "function") return null;
    try { raw = str(N[fn]()).trim(); } catch (e) { return null; }
    if (!raw) return null;
    try { o = JSON.parse(raw); } catch (e2) { return null; }
    return o && typeof o === "object" ? o : null;
  }
  /** the player's word is about this video (its ids, or none when it broke) and not an older one's */
  function fits(o, r) {
    var ids = isArr(o.ids) ? o.ids : [], hit = !ids.length, at = num(o.at), i;
    for (i = 0; i < ids.length && !hit; i++) if (r.vidIds.indexOf(ids[i]) >= 0) hit = true;
    return hit && !(at != null && at < r.vidAt - 2000);
  }
  function clipCheck(why) {
    var r = run;
    if (!r || r.phase !== "clip") return;
    var o = clipResult();
    if (o && fits(o, r)) {
      if (o.ok === true) { bump(r.all ? "m" : "v"); note("video played: " + (int(o.played) || 0)); end(r, "video over"); }
      else if (o.why === "closed") { note("video: he closed it"); end(r, "closed by him"); }   // his ✕ / back: no still after it
      else noVideo(r, "nothing played (" + clean(o.why, 30) + ")");
      return;
    }
    var waited = Date.now() - r.vidAt;
    if (!paused && waited > CFG.clipNoneMs) { noVideo(r, "the player never came (" + why + ")"); return; }
    if (waited > CFG.clipLostMs) { note("video: no word from the player"); end(r, "video lost"); }
  }
  /** no video after all: the still of the same group (shown already as far as the list goes) */
  function fallback(r) {
    r.act = "still";
    r.phase = "fallback";
    r.until = Date.now() + 120000;
    tryFallback(r);
  }
  function tryFallback(r) {
    if (run !== r || r.phase !== "fallback") return;
    var b = paused || docHidden() ? "hidden" : !r.forced && talkBusy() ? "talk" : "";
    if (!b) { showStill(r); return; }
    if (Date.now() > r.until) { note("the still after the video: gave up (" + b + ")"); end(r, "gave up"); return; }
    later(r, CFG.recheckMs, tryFallback);
  }
  function showStill(r) {
    var ok = false;
    r.phase = "screen";
    markShown(idsOf(r.g));
    if (P.shown() === NAME) { fill(r.g); ok = true; }   // up already (by voice): it fills in place
    else { try { ok = P.showScreen(NAME, { hold: CFG.holdMs }) === true; } catch (e) { report(e, "seen show"); ok = false; } }
    if (!ok) { note("the screen didn't come"); end(r, "no screen"); return; }
    r.shownAt = Date.now();
    bump("s");
    later(r, 8000, function () { if (r.phase === "screen" && P.shown() !== NAME) end(r, "the screen never came"); });
  }
  /** while a show runs: the video's word; a newer event joins the screen up now (its first 10 s, his house) */
  function runConsider(why) {
    var r = run;
    if (r.phase === "clip") { clipCheck(why); return; }
    if (r.phase === "cams") { liveCheck(why); return; }
    if (r.phase === "fallback") { tryFallback(r); return; }
    if (r.phase !== "screen") return;
    if (!r.forced && liveWants() && !blocked()) { note("an event is on: the still goes"); end(r, "live"); return; }   // (the cameras come at once after it)
    var pend = pendingList();
    if (!pend.length) return;
    if (P.shown() !== NAME) { if (Date.now() - r.shownAt > 8000) end(r, "the screen went"); else setWait("screen"); return; }
    if (Date.now() - r.shownAt > CFG.mergeMs || (isAway() && !houseOk())) { setWait("screen"); return; }
    var g = groupOf(pend), have = g.items.map(idOf), i;
    for (i = 0; i < r.g.items.length; i++) {
      var it = r.g.items[i];
      if (have.indexOf(it.id) >= 0) continue;
      if (g.items.length < CFG.groupMax) g.items.push(it); else g.rest.push(it);
      have.push(it.id);
    }
    for (i = 0; i < r.g.rest.length; i++) if (have.indexOf(r.g.rest[i].id) < 0) { g.rest.push(r.g.rest[i]); have.push(r.g.rest[i].id); }
    r.g = g;
    markShown(idsOf(g));
    note("joined the screen (" + why + ")");
    fill(g);
  }
  function end(r, why) {
    if (run !== r) return;
    for (var i = 0; i < r.timers.length; i++) clearTimeout(r.timers[i]);
    r.timers = [];
    run = null;
    note("over: " + why);
    setTimeout(function () {
      try {
        consider("after");
        if (!run) putBack();
      } catch (e) { report(e, "seen after"); }
    }, ms(CFG.afterMs));
  }
  /** it was us who woke her from her sleep (Talk.asleep): back to sleep, unless a talk came or something is on */
  function putBack() {
    var o = owed, T = W.Talk;
    owed = null;
    if (!o || !T || Date.now() - o.at > CFG.owedMs) return;
    try {
      if (T.asleep || T.state !== "idle" || P.open() || P.shown() || uiMode() !== "face") return;
      hush();
      if (T.sleep("camera")) note("back to sleep");
    } catch (e) { report(e, "seen sleep"); }
  }

  // ---------------------------------------------------------------- the card (away, without his face)
  function showCard(g) {
    var top = g.items[0], el = null;
    carded[g.key] = Date.now();
    try {
      el = P.card({ icon: CAM, title: TITLE, lines: ["عند " + placeOf(g) + " الساعة " + hm(localAt(top)), TAP], ms: CFG.cardMs,
        tap: function () { onCardTap(); } });
    } catch (e) { report(e, "seen card"); }
    if (el) { cardEl = el; bump("c"); note("card"); }
  }
  /** its picture (or video) comes now: our card «دوس عشان تشوف» goes (it sat over the still's top). Only while it is
   *  still the card on screen: plug.js takes an older card out of the page at once when another part's card comes. */
  function dropCard() {
    var el = cardEl;
    cardEl = null;
    try {
      if (el && el.parentNode && el.classList && el.classList.contains("on") && typeof P.closeCard === "function") P.closeCard();
    } catch (e) { report(e, "seen card off"); }
  }
  /** a tap on the card «دوس عشان تشوف»: his deliberate tap opens its still (the contract and AGREEMENTS build 22: «else a
   *  card with no picture that a tap opens»; his face isn't needed for it, the faces' models may be off at work) */
  function onCardTap() {
    if (run) return;
    var g = groupOf(pendingList());
    if (g) start(g, "still", true, "card tap");
  }

  // ---------------------------------------------------------------- her tool, her prompt, the guard
  function onTool() {
    if (isAway() && !houseOk()) return { result: HOUSE_NO };   // (office.js's guard says it first: a house tool)
    var lv = toolLive(), g = latestGroup();
    if (lv) return lv;
    if (g) return toolMix(g);
    // its own time limit: a question already on its way (8 s) must never outlast her tool's 6 s (plug's «no answer»)
    return new Promise(function (resolve) {
      var done = false, to = setTimeout(function () { fin(null); }, CFG.toolFetchMs + 300);
      function fin(res) {
        if (done) return;
        done = true;
        clearTimeout(to);
        try {
          var g2 = latestGroup();
          resolve(g2 ? toolMix(g2) : { result: res && res.ok ? NONE : NO_NAS });
        } catch (e) { report(e, "seen tool"); resolve({ result: NO_NAS }); }
      }
      pollOnce(0, CFG.toolFetchMs).then(fin, function () { fin(null); });
    });
  }
  /** he asks while an event is on: every camera, live */
  function toolLive() {
    var N = W.FaridaNative;
    if (!live || run || isAway() || !N || typeof N.camsEvent !== "function" || Date.now() - live.heard > CFG.liveFreshMs) return null;
    live.tries = 0;
    startLive(live, "her tool", true);
    return { result: "في حركة عند الكاميرات دلوقتي حالا، وبفتحله الكاميرات كلها لايف على شاشتي. (قوليله ده في جملة قصيرة)" };
  }
  /** at home: is the event's split screen there already? (1.5 s at most, any event she holds; else what there is) */
  function toolMix(g) {
    var m = mixes[g.key];
    if (!knowsLive || isAway() || run || (m && m.is !== "soon") || !videoList(g).length || polling) return toolShow(g);
    if (!m) m = mixes[g.key] = { is: "soon", till: 0, at: 0, wait: 0 };
    m.at = Date.now();
    return pollOnce(null, CFG.mixToolMs, g.key).then(function () { return toolShow(g); });
  }
  function toolShow(g) {
    var top = g.items[0], act = mixOf(g) || videoOk(g) ? "video" : "still";
    if (run && run.phase === "clip") return { result: "الفيديو شغال على شاشتي دلوقتي. (قوليله ده في جملة قصيرة)" };
    if (run && run.phase === "cams") return { result: "الكاميرات كلها شغالة لايف على شاشتي دلوقتي. (قوليله ده في جملة قصيرة)" };
    if (run) end(run, "her tool");
    start(g, act, true, "her tool");
    var t = "آخر مرة الكاميرات شافت حد: عند " + placeOf(g) + " الساعة " + hm(localAt(top)) + " (" + agoText(ageOf(top)) + ")";
    t += act === "video" ? "، وبعرضله الفيديو دلوقتي." : "، وبعرضله صورته دلوقتي على شاشتي.";
    return { result: t + " (قوليله ده في جملة قصيرة)" };
  }
  var toolOn = false;
  function addTool() {
    if (toolOn || !P || dead) return;
    toolOn = P.tool({
      name: TOOL,
      description: "«وريني آخر حد الكاميرات شافته» / «مين اللي الكاميرا شافته؟» / «حد جه البيت؟»: بيعرض على شاشتك آخر مرة " +
        "كاميرات البيت شافت فيها حد (صورته، وإحنا في البيت الفيديو بتاعه) وبيقولك امتى وفين. قوليله اللي رجع في جملة قصيرة.",
      parameters: { type: "OBJECT", properties: {} }
    }, onTool, { house: true }) === true;
  }
  function dropTool() {
    if (!toolOn) return;
    try { P.untool(TOOL); } catch (e) { report(e, "seen untool"); }
    toolOn = false;
  }
  /** today's events for her prompt: only at home, or with his face in front */
  function contextFact() {
    if (isAway() && !houseOk()) return "";
    var today = dayKey(nowMs()), l = all().filter(function (it) { return dayKey(localAt(it)) === today && ageOf(it) <= CFG.keepMs; }), gs = [], i;
    for (i = 0; i < l.length; i++) {
      var last = gs[gs.length - 1];
      if (last && last.items[0].at - l[i].at <= CFG.groupMs / 1000) last.items.push(l[i]);
      else gs.push({ items: [l[i]] });
    }
    if (!gs.length) return "";
    return "كاميرات البيت شافت حد النهارده " + timesText(gs.length) + ": " +
      gs.slice(0, 5).map(function (g) { return hm(localAt(g.items[0])) + " عند " + placeOf(g); }).join("، ");
  }
  /** show_screen "seen" at work without his face: like the cameras (office.js) */
  function guard(fc) {
    if (!fc || (fc.name !== "show_screen" && fc.name !== "show")) return null;
    var a = fc.args && typeof fc.args === "object" ? fc.args : {};
    if (str(a.name || a.what).trim().toLowerCase() !== NAME) return null;
    if (!isAway() || houseOk()) return null;
    return { result: HOUSE_NO };
  }

  // ---------------------------------------------------------------- the still screen (a plug screen: show_screen "seen" too)
  var el = null, gridEl = null, moreEl = null, emptyEl = null, urls = [], fillSeq = 0, faceT = null, tapWait = false;
  function clearTiles() {
    fillSeq++;
    if (gridEl) while (gridEl.firstChild) gridEl.removeChild(gridEl.firstChild);
    var U = W.URL || W.webkitURL, l = urls, i;
    urls = [];
    for (i = 0; i < l.length; i++) { try { U.revokeObjectURL(l[i]); } catch (e) { /* gone */ } }
  }
  function place(t, i, n) {   // newest first, from the right
    var s = t.style;
    if (n === 1) { s.right = "0"; s.top = "0"; s.width = "100%"; s.height = "100%"; return; }
    if (n === 2) { s.right = (i * 50.7) + "%"; s.top = "0"; s.width = "49.3%"; s.height = "100%"; return; }
    if (n > 4) {   // five or six: three a row, the places one under the other (build 144)
      s.right = ((i % 3) * 33.8) + "%"; s.top = (i < 3 ? 0 : 51) + "%"; s.width = "32.4%"; s.height = "49%"; return;
    }
    s.right = ((i % 2) * 50.7) + "%";
    s.top = (i < 2 ? 0 : 51) + "%";
    s.width = "49.3%";
    s.height = "49%";
  }
  function fill(g) {
    var d = doc(), n, i;
    if (!el || !d) return 0;
    clearTiles();
    var tok = fillSeq;
    var every = !!g && houseOk(), list = !g ? [] : every ? oneEach(g.items) : g.items, more = g ? g.rest.length + g.items.length - list.length : 0;
    n = Math.min(list.length, CFG.groupMax);
    gridEl.className = "sngrid n" + n;
    moreEl.textContent = more ? "+" + dg(more) : "";
    emptyEl.textContent = NONE;
    emptyEl.style.display = n ? "none" : "";
    for (i = 0; i < n; i++) tile(d, list[i], i, n, tok);
    if (every && n && n < CFG.groupMax) others(d, list, n, tok);
    el.classList.remove("go");
    void el.offsetWidth;
    el.classList.add("go");
    return n;
  }
  /** one tile a camera: its newest event (the older ones are counted in «+N») */
  function oneEach(l) {
    var had = {}, out = [], i, k;
    for (i = 0; i < l.length; i++) { k = l[i].cam + "|" + l[i].label; if (!had[k]) { had[k] = 1; out.push(l[i]); } }
    return out;
  }
  /** the cameras that saw nobody, beside them, as they are now: all the house on one screen, like the TV */
  function others(d, list, n, tok) {
    fetchJson("nas/farida/stills.json", CFG.fetchMs).then(function (b) {
      if (tok !== fillSeq || !b || !isArr(b.cams)) return;
      var had = {}, add = [], i, c;
      for (i = 0; i < list.length; i++) had[list[i].cam] = 1;
      for (i = 0; i < b.cams.length && n + add.length < CFG.groupMax; i++) {
        c = b.cams[i] || {};
        if (/^[A-Za-z0-9_-]{1,40}$/.test(str(c.n)) && !had[c.n]) { had[c.n] = 1; add.push({ cam: c.n, label: clean(c.l, 40), now: true }); }
      }
      if (!add.length) return;
      var all = n + add.length, kids = gridEl.children;
      gridEl.className = "sngrid n" + all;
      // build 145 (he said Dec 28 «عايز اوبشن اقدر اعدل بيه الترتيب بتاع الكاميرات»): all the house on the screen = each camera in HIS order (the NAS sends
      // them so), from the left as on the TV and in the live grid; a camera's place never depends on who was seen
      var rank = {}, at = {}, seen = [], full = all === 3 ? 4 : all === 5 ? 6 : all, cols = full > 4 ? 3 : full > 1 ? 2 : 1;
      for (i = 0; i < b.cams.length; i++) if (b.cams[i] && rank[b.cams[i].n] == null) rank[b.cams[i].n] = i;
      for (i = 0; i < n; i++) seen.push(list[i].cam); for (i = 0; i < add.length; i++) seen.push(add[i].cam);
      seen.map(function (c, k) { return [rank[c] == null ? 99 : rank[c], k]; }).sort(function (x, y) { return x[0] - y[0] || x[1] - y[1]; }).forEach(function (x, k) { at[x[1]] = k; });
      var left = function (k) { return k - k % cols + cols - 1 - k % cols; };   // place() counts from the right
      for (i = 0; i < kids.length; i++) place(kids[i], left(at[i]), full);
      for (i = 0; i < add.length; i++) tile(d, add[i], left(at[n + i]), full, tok, Math.max(3000, (num(b.every) || 4) * 1000));
      if (full > all) spare(d, left(all), full);
      void el.offsetWidth;
    }, function () { /* the house didn't answer: the event's own pictures stay */ }).then(null, function (e) { report(e, "seen others"); });
  }
  /** the grid's free place, where the next camera will go (build 144, he said Dec 27: «تحت بعض، وكأن في مربع فاضي لكاميرا جديدة»), as on the TV */
  function spare(d, i, n) {
    var t = d.createElement("div");
    t.className = "snspare";
    t.textContent = "كاميرا جديدة";
    place(t, i, n);
    gridEl.appendChild(t);
  }
  function live1(it, ph, t, tok, everyMs) {
    if (tok !== fillSeq) return;
    if (!paused && !docHidden()) still(it, ph, t, tok);
    setTimeout(function () { live1(it, ph, t, tok, everyMs); }, everyMs);
  }
  function tile(d, it, i, n, tok, everyMs) {
    var t = d.createElement("div"), ph = d.createElement("div"), cap = d.createElement("div"), ic = d.createElement("i");
    var l = d.createElement("span"), w = d.createElement("span");
    t.className = "sntile";
    place(t, i, n);
    t.style.transitionDelay = ms(120 + i * 140) + "ms";
    ph.className = "snph";
    cap.className = "sncap";
    ic.className = "snci";
    ic.innerHTML = svg(CAM);
    l.className = "snl";
    l.textContent = nameOf(it);
    w.className = "snw";
    w.textContent = it.now ? "دلوقتي" : hm(localAt(it));
    cap.appendChild(ic);
    cap.appendChild(l);
    cap.appendChild(w);
    t.appendChild(ph);
    t.appendChild(cap);
    gridEl.appendChild(t);
    if (it.now) live1(it, ph, t, tok, everyMs);
    else if (it.jpg) still(it, ph, t, tok);
  }
  /** its still: fetch → a blob → an object URL, decoded off the page (a picture that can't load never reaches it, so it is
   *  never a page error); none = the tile keeps its place and time */
  function still(it, ph, t, tok) {
    fetchBlob(it.now ? "nas/farida/still/" + it.cam + ".jpg?t=" + Date.now() : "nas/farida/event/" + it.id + ".jpg", CFG.jpgMs).then(function (b) {
      var U = W.URL || W.webkitURL;
      if (tok !== fillSeq || !U || typeof U.createObjectURL !== "function" || typeof W.Image !== "function") return;
      var url = U.createObjectURL(b), im = new W.Image();
      urls.push(url);
      im.onload = function () {
        try {
          if (tok !== fillSeq) return;
          im.className = "snimg";
          im.setAttribute("alt", "");
          while (ph.firstChild) { im.style.animation = im.style.webkitAnimation = "none"; drop(ph.firstChild.src); ph.removeChild(ph.firstChild); }   // (the picture before it)
          ph.appendChild(im);
          t.classList.add("pic");
        } catch (e) { report(e, "seen still"); }
      };
      im.onerror = function () { /* the place and time stay */ };
      im.src = url;
    }, function () { /* gone (404), no still (503), no network: the place and time stay */ }).then(null, function (e) { report(e, "seen still"); });
  }
  function drop(url) { var i = urls.indexOf(url); if (i < 0) return; urls.splice(i, 1); try { (W.URL || W.webkitURL).revokeObjectURL(url); } catch (e) { /* gone */ } }
  function faceOn() {
    var F = face();
    if (!F) return;
    try { F.set("surprised", 700); } catch (e) { /* fine */ }
    clearTimeout(faceT);
    faceT = setTimeout(function () {   // after app.js's «happy» at the end of the fetch
      try { if (P.shown() === NAME && !talkBusy()) F.set("curious", 2600); } catch (e) { /* fine */ }
    }, ms(1000));
  }
  function onShow() {
    var r = run, g = r && r.phase === "screen" ? r.g : null;
    dropCard();
    if (!g) {   // by voice (show_screen "seen"): the newest she holds
      g = latestGroup();
      if (g) { markShown(idsOf(g)); bump("s"); }
      else pollOnce(0).then(function (res) {
        var g2 = latestGroup();
        if (g2 && P.shown() === NAME && !run) { markShown(idsOf(g2)); bump("s"); fill(g2); }
        else if (!g2 && P.shown() === NAME && !run && emptyEl && !(res && res.ok)) emptyEl.textContent = NO_NAS;   // not «nobody»: unknown
      });
    }
    fill(g);
    faceOn();
  }
  function onHide() {
    clearTiles();
    clearTimeout(faceT);
    if (el) el.classList.remove("go");
    if (run && run.phase === "screen") end(run, "the screen went");
  }
  function onTap(e) {   // a tap: back into her eyes (not a double tap: her «silent»; her small eyes: app.js's)
    if (e && e.target && e.target.closest && e.target.closest(".eyespot")) return;
    if (tapWait) return;
    tapWait = true;
    setTimeout(function () {
      tapWait = false;
      try {
        if (W.Shush && typeof W.Shush.doubleSoon === "function" && W.Shush.doubleSoon()) return;
        if (P.shown() === NAME) P.hideScreen();
      } catch (x) { report(x, "seen tap"); }
    }, 380);
  }
  // her other screens' looks (style.css's dark and cyan; no flex gap / inset / aspect-ratio: Chrome 61)
  var CSS = [
    "#screen-seen .snhead{position:absolute;right:9vw;top:3.2vh;height:8vh;display:flex;flex-direction:row;align-items:center;direction:rtl}",
    "#screen-seen .snic{flex:none;display:block;width:6.4vh;height:6.4vh;margin-left:2vh}",
    "#screen-seen .snic svg{display:block;width:100%;height:100%;fill:#3cf2e6;filter:drop-shadow(0 0 1.2vh rgba(60,242,230,.55))}",
    "#screen-seen .snt{font:700 5vh/1.2 Manrope,system-ui,sans-serif;color:#fff;text-shadow:0 0 3vh rgba(60,242,230,.55);white-space:nowrap}",
    "#screen-seen .snmore{position:absolute;left:4vw;top:4.4vh;direction:ltr;padding:.5vh 2vh;border-radius:3vh;border:1px solid rgba(60,242,230,.45);",
    "background:rgba(60,242,230,.12);color:#3cf2e6;font:700 3.6vh/1.3 Manrope,system-ui,sans-serif}",
    "#screen-seen .snmore:empty{display:none}",
    "#screen-seen .sngrid{position:absolute;left:3vw;right:3vw;top:15.5vh;bottom:3vh}",
    "#screen-seen .sntile{position:absolute;box-sizing:border-box;overflow:hidden;border-radius:2.6vh;",
    "background:radial-gradient(circle at 80% 18%,#20403e,#0b1514 72%);border:1px solid rgba(60,242,230,.25);",
    "box-shadow:0 0 4vh rgba(60,242,230,.16),0 1vh 3vh rgba(0,0,0,.6);opacity:0;-webkit-transform:scale(.96);transform:scale(.96);",
    "-webkit-transition:opacity .45s ease,-webkit-transform .55s cubic-bezier(.22,1,.36,1);transition:opacity .45s ease,transform .55s cubic-bezier(.22,1,.36,1)}",
    "#screen-seen.go .sntile{opacity:1;-webkit-transform:none;transform:none}",
    "#screen-seen .snspare{position:absolute;box-sizing:border-box;display:-webkit-flex;display:flex;-webkit-align-items:center;align-items:center;-webkit-justify-content:center;justify-content:center;",
    "border-radius:2.6vh;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.04);color:rgba(255,255,255,.4);font:500 3.2vh/1.3 Manrope,system-ui,sans-serif;direction:rtl}",
    "#screen-seen .sntile.pic{background:#000}",
    "#screen-seen .snph{position:absolute;left:0;top:0;width:100%;height:100%}",
    "#screen-seen .snimg{display:block;width:100%;height:100%;object-fit:contain;-webkit-animation:snIn .5s ease both;animation:snIn .5s ease both}",
    "@-webkit-keyframes snIn{from{opacity:0}to{opacity:1}}@keyframes snIn{from{opacity:0}to{opacity:1}}",
    "#screen-seen .sncap{position:absolute;left:0;right:0;top:50%;-webkit-transform:translateY(-50%);transform:translateY(-50%);",
    "box-sizing:border-box;padding:0 3vh;text-align:center;direction:rtl}",
    "#screen-seen .snci{display:block;width:11vh;height:11vh;margin:0 auto 1.6vh}",
    "#screen-seen .snci svg{display:block;width:100%;height:100%;fill:#3cf2e6;opacity:.85;filter:drop-shadow(0 0 1.4vh rgba(60,242,230,.5))}",
    "#screen-seen .snl{display:block;font:700 5.4vh/1.25 Manrope,system-ui,sans-serif;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#screen-seen .snw{display:block;margin-top:.6vh;font:500 3.8vh/1.3 Manrope,system-ui,sans-serif;color:#9fd9d4}",
    "#screen-seen .n3 .snci,#screen-seen .n4 .snci,#screen-seen .n5 .snci,#screen-seen .n6 .snci{width:8vh;height:8vh;margin-bottom:1vh}",
    "#screen-seen .n3 .snl,#screen-seen .n4 .snl,#screen-seen .n5 .snl,#screen-seen .n6 .snl{font-size:4.2vh}",
    "#screen-seen .n3 .snw,#screen-seen .n4 .snw,#screen-seen .n5 .snw,#screen-seen .n6 .snw{font-size:3.2vh}",
    "#screen-seen .pic .sncap{top:auto;bottom:0;-webkit-transform:none;transform:none;text-align:right;padding:5vh 2.4vh 1.6vh;",
    "background:linear-gradient(to top,rgba(0,0,0,.82),rgba(0,0,0,0))}",
    "#screen-seen .pic .snci{display:none}",
    "#screen-seen .pic .snl{display:inline;font-size:3.8vh}",
    "#screen-seen .pic .snw{display:inline;margin:0 1.8vh 0 0;font-size:3vh}",
    "#screen-seen .snempty{position:absolute;left:6vw;right:6vw;top:44vh;text-align:center;font:500 4.4vh/1.4 Manrope,system-ui,sans-serif;color:#9fd9d4}"
  ].join("");
  function css() {
    var d = doc();
    if (!d || d.getElementById("seenStyle")) return;
    var st = d.createElement("style");
    st.id = "seenStyle";
    st.textContent = CSS;
    (d.head || d.documentElement).appendChild(st);
  }
  function build() {
    var d = doc();
    if (!d || !d.body || el || dead) return;
    css();
    el = d.createElement("section");
    el.id = "screen-seen";
    el.setAttribute("dir", "rtl");
    var head = d.createElement("div"), ic = d.createElement("i"), t = d.createElement("span");
    head.className = "snhead";
    ic.className = "snic";
    ic.innerHTML = svg(CAM);
    t.className = "snt";
    t.textContent = TITLE;
    head.appendChild(ic);
    head.appendChild(t);
    moreEl = d.createElement("span");
    moreEl.className = "snmore";
    gridEl = d.createElement("div");
    gridEl.className = "sngrid";
    emptyEl = d.createElement("div");
    emptyEl.className = "snempty";
    emptyEl.textContent = NONE;
    emptyEl.style.display = "none";
    el.appendChild(head);
    el.appendChild(moreEl);
    el.appendChild(gridEl);
    el.appendChild(emptyEl);
    el.addEventListener("click", onTap);
    P.screen(NAME, { el: el, from: [0.9, 0.05], hold: CFG.holdMs, label: LABEL, onShow: onShow, onHide: onHide });
  }

  // ---------------------------------------------------------------- her heartbeat, checking her
  /** «g12-f1-l9-m2»: today's events got, then what isn't 0 of: f failed, l events shown live (every camera at once), m split
   *  screens, v clips one by one, s stills, c cards (-x404 / -xnet: the NAS's last answer, when it failed) */
  /** how the last event she showed live went: cameras with a picture . of how many . seconds up . ms till the first picture («-» = none yet) */
  var lastLive = "-";
  function hb() {
    var c = counts(), w = "g" + c.g, k = ["f", "l", "m", "v", "s", "c"], i, p;
    for (i = 0; i < k.length; i++) { p = "-" + k[i] + c[k[i]]; if (c[k[i]] && (w + p).length <= 24) w += p; }
    if (lastPoll.at && !lastPoll.ok) {
      var x = w + "-x" + str(lastPoll.status).replace(/[^A-Za-z0-9]/g, "").slice(0, 6);
      if (x.length <= 24) w = x;
    }
    return w.replace(/[^A-Za-z0-9.-]/g, "").slice(0, 24);
  }
  function state() {
    var c = counts(), k, cards = [];
    for (k in carded) if (carded.hasOwnProperty(k)) cards.push(k);
    return {
      pending: pendingList().map(idOf), cursor: db.c, counts: { g: c.g, s: c.s, v: c.v, f: c.f, c: c.c, l: c.l, m: c.m }, why: lastWhy,
      live: live ? { id: live.id, st: live.st } : null, wins: wins.map(function (w) { return w.st; }), mix: mixes, knows: knowsLive,
      run: run ? { phase: run.phase, act: run.act, ids: idsOf(run.g), woke: run.woke, forced: run.forced } : null,
      items: all().length, shown: db.s.length, place: placeNow(), away: isAway(), poll: { ok: lastPoll.ok, status: lastPoll.status },
      polls: polls, tool: toolOn, cards: cards, owed: !!owed, paused: paused, next: nextMs(), auto: auto && !dead
    };
  }

  // ---------------------------------------------------------------- the part
  var S = W.FaridaSeen = {
    stub: false,
    v: 1,
    pace: 1,                 // tests: 0.05 plays her timing 20 times faster
    cfg: CFG,
    /** a question to the NAS now → Promise of {ok, status, n}; since: 0 = all it keeps, none = from the cursor */
    poll: function (since) { return pollOnce(since == null ? null : num(since) || 0); },
    state: state,
    hb: hb,
    liveHb: function () { return lastLive; },
    nextMs: nextMs,
    consider: function (why) { consider(why || "call"); },
    clipCheck: function () { clipCheck("call"); },
    /** tests: no more questions by themselves (the shows, their timers and her tool go on) */
    stop: function () { auto = false; schedule(0); return true; },
    start: function () { auto = true; schedule(0); if (!nowT) nowTick(); return true; },
    get log() { return logs.slice(); },
    get running() { return !!run; }
  };

  try {
    if (!P) throw new Error("no FaridaPlug");
    if (P.stub) return;   // plug.js didn't load (index.html's stand-in, said there): no screen, so no questions to the NAS either
    P.on("pause", function () { paused = true; underCams = !!(W.FaridaUI && Date.now() - (W.FaridaUI.camsAt || 0) < 15000); if (run && run.phase === "wake") end(run, "paused"); });
    P.on("resume", function () {
      paused = underCams = false;
      hisView();
      if (run && run.phase === "clip") clipCheck("resume");
      if (run && run.phase === "cams") liveCheck("resume");
      pollSoon(800);
      consider("resume");
    });
    P.on("place", function (d) {
      if (d && d.place === "home") needFull = true;   // at home the clips can come: their flags anew
      pollSoon(1000);
      consider("place");
    });
    P.on("seen", function (d) { if (d && d.who) consider(d.who === "owner" ? "his face" : "a face"); });
    P.on("screen", function (s) {   // another screen came or went: a look as soon as plug has put her page right
      if (s && s.name !== NAME) setTimeout(function () { consider("screen"); }, 0);
    });
    P.on("open", function () {   // a talk: she isn't put back to sleep after it (talk.js does that)
      owed = null;
      if (run && run.phase === "wake") end(run, "talk");
    });
    P.on("close", function () { soon("talk over"); });
    P.on("morning", function (s) { if (s && !s.on) soon("morning over"); });
    P.on("whatsnew", function (s) { if (s && !s.on) soon("gift over"); });
    P.policy("sounds", function (info) { return !(info && info.kind === "chirp" && Date.now() < hushUntil); });
    P.context("camera_events", contextFact, 60);
    P.guard(guard);
    if (db.ok) addTool();   // the NAS answered before: her tool at once (else after its first answer)
    var d0 = doc();
    if (d0 && typeof d0.addEventListener === "function") {
      d0.addEventListener("visibilitychange", function () {
        if (d0.hidden) { if (run && run.phase === "wake") end(run, "hidden"); }
        else consider("visible");
      });
    }
    P.ui(function () { try { build(); } catch (e) { report(e, "seen build"); } });
    schedule(CFG.firstMs);
    nowTick();
  } catch (e) { report(e, "seen"); }
})();
