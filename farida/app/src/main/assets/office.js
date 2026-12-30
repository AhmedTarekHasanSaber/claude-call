// office.js: «فريدة» at his office (build 9, ideas.md #7). She knows where she is from plug.js's "native" event (build 8's
// FaridaNative.diag(): net {type, via}): "home" = the NAS answers on the house's own Wi-Fi, "away" = mobile data or the NAS
// only over Tailscale, "offline" = no NAS. Any Wi-Fi is NOT home: only the NAS answering on it is. The place changes after
// two readings that agree, and is kept on the tablet. Away from home five things change; at home nothing does:
//  1. the house's tools (send_command, desk, device_internet, house_status, a part's {house: true} tool, the cameras
//     screen) run only when HIS face was in front in the last 60 s (a FaridaPlug guard); otherwise she says, politely and
//     in one sentence, that they're his only;
//  2. a new face gets no police act and no siren (policy "police"): happy eyes, a waving hand and «أهلاً، أنا فريدة»
//     instead, once per person per day;
//  3. a name check (talk.js sends a burst of speech to her ears) only with someone around: a face in front in the last
//     2 min, or a voice right at her (a near-field burst); one token per burst (its first window takes it, the later
//     windows of the same burst ride on it, a burst dropped before it was sent gets it back), 150 an hour (15 at once) on
//     a Wi-Fi, 40 an hour (8 at once) on mobile data (policy "namecheck"; refusals counted for her heartbeat, `pol`);
//     the gated-Live fallback only with HIS face in front in the last 20 s, ≤ 2 an hour, so office chatter never opens a
//     session;
//  4. all the data she used today (build 18: Wi-Fi + mobile) small under the talk minutes (#mins), at home and away (24.66), a total
//     per day kept on the tablet; her prompt knows the place (context "place", order 20);
//  5. no loud mood sound: policy "sounds" says no to siren / police / loud kinds, and Face.siren stays quiet.
// Privacy: his chosen name comes from plug's "seen" event and lives in memory only (never stored, logged or sent). A new
// face's 128 numbers (for «once per person per day») stay in memory, today only. Nothing here talks to the network.
// Plain ES5 on purpose (the tablet's old WebView); loading never throws; no interval of its own (plug's events drive it).
(function () {
  "use strict";
  var W = window;
  var KID = !!(W.FaridaKid && W.FaridaKid.on);
  if (W.Office && W.Office.API) return;   // loaded twice: the first one stays

  var P = W.FaridaPlug && typeof W.FaridaPlug === "object" ? W.FaridaPlug : null;
  var LIVE = !!(P && !P.stub);   // without plug.js (its stand-in) office mode is off: she behaves as at home
  var AR = "٠١٢٣٤٥٦٧٨٩";
  var KEY_PLACE = "officePlace", KEY_DATA = "officeData", KEY_NET = "officeNet", KEY_HI = "officeHi";
  var KEY_WORK = "officeWork";   // build 128: which networks are his work
  var CFG = {
    workMs: 90 * 60000,         // build 128: one network, out of the house, this long a day between 8 and 18, on `workDays` working days of three weeks = his work (one long visit is not)
    workDays: 3, workSaid: 4 * 3600000,   // no network to know the place by (mobile data): his word counts this long, on that connection only
    houseMs: 60000,             // the house's tools: his face in front in the last 60 s
    checkFaceMs: 120000,        // a name check: a face in front in the last 2 min (or a voice right at her)
    checksPerHour: 40,          // ... on mobile data at most 40 in any hour (8 at once, then one more every 112 s)
    checksBurst: 8,
    wifiPerHour: 150,           // ... on a Wi-Fi 150 (15 at once): her ears are on the NAS, no data is paid for
    wifiBurst: 15,
    gatedOwnerMs: 20000,        // the gated-Live fallback: only with HIS face in the last 20 s
    gatedPerHour: 2,            // ... at most 2 in any hour
    switchN: 2,                 // readings that agree before the place changes
    readGapMs: 5000,            // readings closer than this are one
    pauseMs: 5 * 60000,         // no reading this long: she slept or was closed, so she may have been carried somewhere
    lanFreshMs: 3 * 60000,      // a LAN answer (its time from Java, when the feed has it) counts this long
    lanConfirmMs: 3 * 60000,    // without that time, after a pause: the LAN must hold this long to mean home
    tsConfirmMs: 12 * 60000,    // Wi-Fi + Tailscale with no sign of a move: this long (a LAN hiccup at home lasts ≤ 10 min)
    hiGapMs: 2 * 60000,         // the hello: at most one per 2 min (a group walking in gets one)
    hiMax: 40,                  // ... and 40 a day
    hiDelayMs: 600,             // after faces.js's curious look
    chatterCardMs: 30 * 60000,  // «الكلام كتير حواليّا»: at most once per 30 min, only with him in front
    keepDays: 14                // the data total per day
  };
  var LOUD = { siren: 1, police: 1, loud: 1 };
  // Phosphor Icons (MIT), fill weight
  var ICON = {
    data: "M119.39,172.94a8,8,0,0,1-1.73,8.72l-32,32a8,8,0,0,1-11.32,0l-32-32A8,8,0,0,1,48,168H72V48a8,8,0,0,1,16,0V168h24A8,8,0,0,1,119.39,172.94Zm94.27-98.6-32-32a8,8,0,0,0-11.32,0l-32,32A8,8,0,0,0,144,88h24V208a8,8,0,0,0,16,0V88h24a8,8,0,0,0,5.66-13.66Z",
    briefcase: "M152,112a8,8,0,0,1-8,8H112a8,8,0,0,1,0-16h32A8,8,0,0,1,152,112Zm80-40V200a16,16,0,0,1-16,16H40a16,16,0,0,1-16-16V72A16,16,0,0,1,40,56H80V48a24,24,0,0,1,24-24h48a24,24,0,0,1,24,24v8h40A16,16,0,0,1,232,72ZM96,56h64V48a8,8,0,0,0-8-8H104a8,8,0,0,0-8,8Zm120,57.61V72H40v41.61A184,184,0,0,0,128,136,184,184,0,0,0,216,113.61Z",
    wave: "M219.31,98.46A88,88,0,1,1,67.08,186.77h0L26.15,115.88a16,16,0,0,1,27.69-16L72.4,132a8,8,0,0,0,13.86-8L47,56A16,16,0,0,1,74.69,40L114,108a8,8,0,1,0,13.85-8l-30-52a16,16,0,0,1,27.71-16L166,102.12A48.25,48.25,0,0,0,152,136a47.59,47.59,0,0,0,9.6,28.8,8,8,0,1,0,12.79-9.61A32,32,0,0,1,181,110.26a8,8,0,0,0,2.17-10.43L171.71,80a16,16,0,0,1,27.71-16l19.89,34.46Zm-29.37-57A43.74,43.74,0,0,1,216.74,62l.33.57a8,8,0,0,0,13.86-8L230.6,54a59.64,59.64,0,0,0-36.54-28,8,8,0,0,0-4.12,15.46ZM79.58,225.72A103.58,103.58,0,0,1,53.93,196a8,8,0,0,0-13.86,8,119.56,119.56,0,0,0,29.6,34.28,8,8,0,0,0,9.91-12.56Z",
    house: "M224,120v96a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V164a4,4,0,0,0-4-4H108a4,4,0,0,0-4,4v52a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a16,16,0,0,1,4.69-11.31l80-80a16,16,0,0,1,22.62,0l80,80A16,16,0,0,1,224,120Z",
    camOff: "M256,80.23v95.45a8.33,8.33,0,0,1-3.86,7.17,8,8,0,0,1-8.58-.19l-33.78-22.52a4,4,0,0,1-1.78-3.33V99.19a4,4,0,0,1,1.78-3.32l33.78-22.53a8,8,0,0,1,9.73.66A8.23,8.23,0,0,1,256,80.23ZM53.92,34.62A8,8,0,1,0,42.08,45.38L51.73,56H32A16,16,0,0,0,16,72V184a16,16,0,0,0,16,16H182.64l19.44,21.38a8,8,0,1,0,11.84-10.76ZM185,155.07a4,4,0,0,0,7-2.7V72a16,16,0,0,0-16-16H104a4,4,0,0,0-3,6.69Z",
    tap: "M64,64a48,48,0,0,1,96,0,8,8,0,0,1-16,0,32,32,0,0,0-64,0,8,8,0,0,1-16,0Zm143.23,56c-8.61.4-15.23,7.82-15.23,16.43v7.28a8.17,8.17,0,0,1-7.47,8.25,8,8,0,0,1-8.53-8V120.45c0-8.61-6.62-16-15.23-16.43A16,16,0,0,0,144,120v15.73a8.17,8.17,0,0,1-7.47,8.25,8,8,0,0,1-8.53-8V64.45c0-8.61-6.62-16-15.23-16.43A16,16,0,0,0,96,64V183.74a8.19,8.19,0,0,1-6.72,8.16l-.12,0a6.09,6.09,0,0,1-6-3.09l-21-36.44c-4.3-7.46-13.74-10.57-21.4-6.62A16,16,0,0,0,34.15,168L65.1,228.05A8,8,0,0,0,72,232H208a8,8,0,0,0,7.16-4.42c.36-.72,8.84-15.06,8.84-40.65V136A16,16,0,0,0,207.23,120Z"
  };

  // ---------------------------------------------------------------- small helpers
  function str(v) { return v == null ? "" : String(v); }
  function num(v) {
    var n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? +v : NaN;
    return isFinite(n) ? n : null;
  }
  function report(e, where) {
    try { if (P && typeof P.err === "function") P.err(e, "office" + (where ? " " + where : "")); } catch (x) {}
  }
  function now() {
    try {
      if (P && typeof P.now === "function") { var d = P.now(), t = d && typeof d.getTime === "function" ? d.getTime() : NaN; if (isFinite(t)) return t; }
    } catch (e) {}
    return Date.now();
  }
  function store() { try { return W.localStorage || null; } catch (e) { return null; } }
  function load(key) {
    var ls = store();
    if (!ls) return null;
    try { var s = ls.getItem(key), o = s ? JSON.parse(s) : null; return o && typeof o === "object" ? o : null; } catch (e) { return null; }
  }
  function keep(key, o) {
    var ls = store();
    if (!ls) return false;
    try { ls.setItem(key, JSON.stringify(o)); return true; } catch (e) { return false; }
  }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function dayKey(t) { var d = new Date(t); return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate()); }
  function midnight(t) { var d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function digits(s) { return str(s).replace(/[0-9]/g, function (c) { return AR.charAt(+c); }); }
  function later(fn, ms) { return setTimeout(function () { try { fn(); } catch (e) { report(e, "later"); } }, ms); }
  function silent() { try { return !!(P && P.silent()); } catch (e) { return false; } }
  function night() { try { return !!(P && P.night()); } catch (e) { return false; } }
  function card(o) { try { return P && typeof P.card === "function" ? P.card(o) : null; } catch (e) { report(e, "card"); return null; } }
  function icon(d) { return '<svg viewBox="0 0 256 256" aria-hidden="true"><path d="' + d + '"/></svg>'; }

  // ---------------------------------------------------------------- who was in front (plug's "seen"; names in memory only)
  var mem = { ownerName: "", ownerAt: 0, anyAt: 0 };
  function plugSeen(who) {
    try { return P && typeof P.lastSeen === "function" ? +P.lastSeen(who) || 0 : 0; } catch (e) { return 0; }
  }
  function ownerAgo(t) {
    var l = Math.max(mem.ownerAt, plugSeen("owner"));
    return l > 0 ? Math.max(0, t - l) : Infinity;
  }
  function anyAgo(t) {
    var F = W.Faces;
    try { if (F && !F.stub && +F.here > 0) return 0; } catch (e) {}   // a face in front right now
    var l = Math.max(mem.anyAt, plugSeen());
    return l > 0 ? Math.max(0, t - l) : Infinity;
  }
  /** her face pipeline runs (faces.js "on", or "fed" by a test): without it nobody is ever "seen" */
  function facesWork() {
    var F = W.Faces;
    try { return !!(F && !F.stub && (F.state === "on" || F.state === "fed")); } catch (e) { return false; }
  }
  function onSeen(d) {
    if (!d || typeof d !== "object") return;
    var t = now();
    mem.anyAt = t;
    if (d.who === "owner") {
      mem.ownerAt = t;
      if (typeof d.name === "string" && d.name.trim()) mem.ownerName = d.name.trim().slice(0, 40);
    }
  }

  // ---------------------------------------------------------------- the place
  var PLACES = { home: 1, away: 1, offline: 1 };
  var st = (function () {
    var o = load(KEY_PLACE) || {}, place = PLACES[o.place] ? o.place : "home";
    return {
      place: place, prev: place === "offline" ? (o.prev === "away" ? "away" : "home") : place, since: num(o.since) || 0,
      foreign: place === "offline" && o.foreign === true, type: str(o.type), via: str(o.via), lastAt: num(o.lastAt) || 0,
      lanSureAt: num(o.lanSureAt) || 0, jolt: num(o.jolt) || 0, outAt: num(o.outAt) || 0
    };
  })();
  // memory only: the candidate place, the runs of LAN / Tailscale readings, «a LAN word may be stale» (after a pause, or a
  // start long after her last reading: Java's word on the NAS can be older than the page)
  var run = { cand: "", candN: 0, candAt: 0, lanFrom: 0, tsFrom: 0, unsure: !(st.lastAt && Math.abs(now() - st.lastAt) < CFG.pauseMs), savedAt: 0 };

  function away() {
    if (!LIVE) return false;
    if (KID) return false;
    if (st.place === "away") return true;
    if (st.place !== "offline") return false;
    return st.foreign || st.prev === "away";   // no NAS: where she was last decides (mobile data is never home)
  }
  function savePlace(force, t) {
    if (!force && t - run.savedAt < 60000 && t >= run.savedAt) return;
    run.savedAt = t;
    keep(KEY_PLACE, { place: st.place, prev: st.prev, since: st.since, foreign: st.foreign, type: st.type, via: st.via,
      lastAt: st.lastAt, lanSureAt: st.lanSureAt, jolt: st.jolt, outAt: st.outAt });
  }
  function feedRaw() {   // the feed as Java made it: the optional fields plug's mapping leaves out (net.at, net.h24, t)
    try { var r = P && typeof P.native === "function" ? P.native("diag") : null; return r && typeof r === "object" ? r : null; } catch (e) { return null; }
  }
  /** one reading: d = the "native" event's {net: {type, via}}, x = the raw net ({at, h24} when Java gives them) */
  function classify(d, x) {
    var n = d && d.net;
    if (!n || typeof n !== "object") return null;
    var type = n.type === "cell" || n.type === "none" ? n.type : "wifi";
    var via = n.via === "lan" || n.via === "ts" ? n.via : "none";
    x = x && typeof x === "object" ? x : null;
    var h24 = x && typeof x.h24 === "boolean" ? x.h24 : null, at = x ? num(x.at) : null;
    var foreign = type === "cell" || h24 === false;   // mobile data, or a Wi-Fi without the house's numbers: never home
    var cls = type === "none" || via === "none" ? "offline" : foreign ? "away" : via === "lan" ? "home" : "away";
    return { cls: cls, type: type, via: via, foreign: foreign, at: at && at > 0 ? at : 0, id: type === "wifi" && x && typeof x.id === "string" ? x.id.slice(0, 24) : "" };
  }
  // ---------------------------------------------------------------- build 128: home, work, or just out (Dec 26 «بتلبس جرافته بالغلط واحنا فالبيت او حتي بره البيت لكن مش فالشغل»)
  // «away» only means «not surely home» and keeps the house's things safe; it was taken for «at work» too. His work is a network she knows as that one: he said it there («إحنا في
  // الشغل»), or she was on it for an hour and a half on three working days. The network = a few letters Java makes of its router and its numbers (no name, no place); kept on the tablet only
  var work = (function () { var o = load(KEY_WORK) || {}; return { home: str(o.home), ids: o.ids && typeof o.ids === "object" ? o.ids : {}, day: str(o.day), ms: o.ms && typeof o.ms === "object" ? o.ms : {}, days: o.days && typeof o.days === "object" ? o.days : {}, till: num(o.till) || 0, where: str(o.where), id: "", at: 0, savedAt: 0 }; })();
  function keepWork() { work.savedAt = now(); keep(KEY_WORK, { home: work.home, ids: work.ids, day: work.day, ms: work.ms, days: work.days, till: work.till, where: work.where }); }
  function learn(r, t, sure) {
    if (r.type === "none") return;   // no net for a moment: she didn't move
    var dt = work.id && work.id === r.id && t > work.at ? t - work.at : 0; work.id = r.id; work.type = r.type; work.at = t;
    if (work.till && (sure || work.where !== r.type + r.id)) { work.till = 0; keepWork(); }   // he went somewhere else: what he said was about there
    if (sure) { if (r.id && work.home !== r.id) { work.home = r.id; delete work.ids[r.id]; delete work.ms[r.id]; delete work.days[r.id]; keepWork(); } return; }
    if (!r.id || r.cls === "home" || r.id === work.home || work.ids[r.id] || !(dt > 0 && dt < 180000)) return;
    var d = new Date(t), w = d.getDay(), h = d.getHours(), k = dayKey(t); if (w > 4 || h < 8 || h >= 18) return;   // (his week: Sunday to Thursday)
    if (work.day !== k) { work.day = k; work.ms = {}; }
    var had = work.ms[r.id] || 0, n = work.ms[r.id] = had + dt;
    if (had < CFG.workMs && n >= CFG.workMs) {
      var l = (Array.isArray(work.days[r.id]) ? work.days[r.id] : []).filter(function (x) { return x > t - 21 * 86400000 && x <= t; }); l.push(t); work.days[r.id] = l;
      if (l.length >= CFG.workDays) { work.ids[r.id] = 1; delete work.days[r.id]; } keepWork();
    } else if (t - work.savedAt > 300000 || t < work.savedAt) keepWork();
  }
  /** the house's own Wi-Fi though the answer came round by Tailscale: its address answered a moment ago */
  function tsLan(r, t) { return r.cls === "away" && !r.foreign && r.at > 0 && t - r.at <= CFG.lanFreshMs && t >= r.at; }
  /** "home" | "work" | "out" */
  function kind() {
    if (!LIVE || !away()) return "home";
    if (now() < work.till) return "work";
    if (work.id && work.id === work.home) return "home";
    return work.id && work.ids[work.id] > 0 ? "work" : "out";
  }
  /** he said it: «إحنا في الشغل» / «إحنا مش في الشغل» → false when she is at home. A network she can know is remembered; mobile data, or a router just like the house's: only for now */
  function setWork(yes) {
    if (!LIVE || !away()) return false;
    work.till = 0;
    if (work.id && work.id !== work.home) work.ids[work.id] = yes ? 1 : -1;
    else if (yes) { work.till = now() + CFG.workSaid; work.where = (work.type || "") + work.id; }
    keepWork(); return true;
  }

  function step(r, t) {
    if (!r) return false;
    var wasPlace = st.place, wasAway = away();
    var gap = st.lastAt ? t - st.lastAt : Infinity;
    if (gap >= CFG.pauseMs) {   // she slept or was closed: she may have been carried; no run goes across the pause
      run.unsure = true; run.lanFrom = 0; run.tsFrom = 0;
      if (st.lastAt) st.jolt = Math.max(st.jolt, t);
    }
    st.lastAt = t; st.type = r.type; st.via = r.via;
    conn(r.via);
    if (r.foreign || r.type === "none") st.jolt = Math.max(st.jolt, t);   // mobile data or no network at all: she may be on the move
    if (r.cls !== "home") learn(r, t, tsLan(r, t));
    var outBefore = st.outAt;
    if (r.cls !== "home") st.outAt = t;
    if (r.cls === "home") { if (!run.lanFrom) run.lanFrom = t; } else run.lanFrom = 0;
    var tsOnly = r.cls === "away" && !r.foreign;   // a Wi-Fi with the NAS over Tailscale: another Wi-Fi, or a LAN hiccup at home
    if (tsOnly) { if (!run.tsFrom) run.tsFrom = t; } else run.tsFrom = 0;
    var eff;
    if (r.cls === "home") {
      // the NAS answered on the house's Wi-Fi: only a fresh answer counts (after a pause the word can be the house's old one)
      var fresh = r.at ? t - r.at <= CFG.lanFreshMs && r.at > outBefore : !run.unsure || t - run.lanFrom >= CFG.lanConfirmMs;
      if (fresh) { st.lanSureAt = Math.max(st.lanSureAt, r.at || t); run.unsure = false; }
      eff = fresh || st.place === "home" ? "home" : "";
      if (fresh) learn(r, t, true);
    } else if (tsOnly && r.at && t - r.at <= CFG.lanFreshMs) {
      // build 22.1 (Dec 20 at home: her requests went over Tailscale all evening, she took the house for the office and
      // greeted strangers with the office's waving hand): the house's Wi-Fi address answered lately (Java's net.at, the
      // comeback ping too), so it is the house
      st.lanSureAt = Math.max(st.lanSureAt, r.at); run.unsure = false;
      eff = "home";
    } else if (tsOnly) {
      var moved = !st.lanSureAt || st.jolt > st.lanSureAt || t - run.tsFrom >= CFG.tsConfirmMs;
      eff = moved || st.prev === "away" ? "away" : "home";
    } else eff = r.cls;
    if (KID && eff === "away") eff = "home";   // a young one's own phone: with her everywhere, and nothing of the house on it to hide
    if (eff === "offline" && st.place === "offline") st.foreign = st.foreign || r.foreign;
    if (eff === st.place) { run.cand = ""; run.candN = 0; }
    else if (eff) {
      if (run.cand !== eff) { run.cand = eff; run.candN = 1; run.candAt = t; }
      else if (t - run.candAt >= CFG.readGapMs || t < run.candAt) { run.candN++; run.candAt = t; }
      if (run.candN >= CFG.switchN) {
        st.place = eff; st.since = t; run.cand = ""; run.candN = 0;
        if (eff !== "offline") st.prev = eff;
        st.foreign = eff === "offline" && r.foreign;
      }
    }
    if (st.place !== wasPlace || away() !== wasAway) changed(wasPlace, wasAway, t);
    else savePlace(false, t);
    return true;
  }
  function changed(from, wasAway, t) {
    savePlace(true, t);
    var a = away();
    try { if (P && typeof P.emit === "function") P.emit("place", { place: st.place, from: from, away: a }); } catch (e) { report(e, "emit"); }
    showData();
    if (a !== wasAway && !silent() && !night()) {   // what changed, on her screen (never at night: a network blip is no news)
      var kd = kind(); if (a && kd !== "home") card({ icon: icon(kd === "work" ? ICON.briefcase : ICON.wave), title: kd === "work" ? "وضع الشغل" : "إحنا برّه البيت", lines: ["من غير سارينة، وحاجات البيت ليك إنت بس"], ms: 6000 });
      else if (st.place === "home") card({ icon: icon(ICON.house), title: "رجعنا البيت", lines: ["كل حاجة رجعت زي ما كانت"], ms: 5000 });
    }
  }

  // ---------------------------------------------------------------- mobile data today (bytes, per local day)
  var DAY_RE = /^\d{4}-\d\d-\d\d$/;
  var data = (function () {
    var o = load(KEY_DATA) || {}, days = o.days && typeof o.days === "object" ? o.days : {}, clean = {}, k;
    for (k in days) if (days.hasOwnProperty(k) && DAY_RE.test(k) && num(days[k]) != null && days[k] >= 0) clean[k] = Math.round(days[k]);
    return { day: DAY_RE.test(str(o.day)) ? o.day : "", last: num(o.last) || 0, carry: num(o.carry) || 0, at: num(o.at) || 0, days: clean, savedAt: 0 };
  })();
  function trimDays() {
    var ks = Object.keys(data.days).sort();
    while (ks.length > CFG.keepDays) delete data.days[ks.shift()];
  }
  function saveData(force, t) {
    if (!force && t - data.savedAt < 60000 && t >= data.savedAt) return;
    data.savedAt = t;
    keep(KEY_DATA, { day: data.day, last: data.last, carry: data.carry, at: data.at, days: data.days });
  }
  /** b = the feed's mobile bytes today (Java keeps them per local day), t = now, tf = the feed's own time (Java's, or 0) */
  var lastTf = 0;
  function dataReading(b, t, tf) {
    if (b == null || b < 0) return false;
    if (tf && lastTf && tf < lastTf) return false;   // an older feed than one already counted
    if (tf) lastTf = tf;
    b = Math.round(b);
    var when = tf && Math.abs(t - tf) <= 10 * 60000 ? Math.min(tf, t) : t, day = dayKey(when), newDay = false;
    // no feed time: in the first 2 minutes of a day, a value that didn't drop is still yesterday's (made before midnight)
    if (!tf && data.day && day > data.day && when - midnight(when) < 2 * 60000 && data.last > 0 && b >= data.last &&
      data.day === dayKey(midnight(when) - 1)) day = data.day;
    if (data.day && data.day > dayKey(t)) { delete data.days[data.day]; data.day = ""; data.last = data.carry = 0; }   // the tablet's clock was ahead for a while: a day that hasn't come yet never holds the count at ٠
    if (!data.day || day > data.day) {
      if (data.day) data.days[data.day] = Math.max(data.days[data.day] || 0, data.carry + data.last);
      data.day = day; data.last = b; data.carry = 0; newDay = true;
    } else if (day === data.day) {
      if (b < data.last) data.carry += data.last;   // the native count began again in the middle of the day: keep what was
      data.last = b;
    } else data.days[day] = Math.max(data.days[day] || 0, b);   // a late reading of an earlier day
    data.at = t;
    data.days[data.day] = data.carry + data.last;
    trimDays();
    saveData(newDay, t);
    return true;
  }
  function dataToday(t) { return data.day && data.day === dayKey(t) ? data.carry + data.last : 0; }
  // 24.66: her own counter has the house's traffic in it too (her updates, the cameras, her pages, all from the NAS): 900 MB on a morning in which
  // little of it was internet. He said «السحب ده المفروض استهلاك انترنت مش wifi traffic … عشان اعرف لو التابلت بيسحب نت كتير». What is internet: at home the router's number for this tablet (home.json `net`, the one «استهلاك النت» shows on his
  // phone), and out of the house the SIM's bytes (Android's own count, all the tablet) and what she used on somebody else's Wi-Fi
  var net = (function () {
    var o = load(KEY_NET) || {}, n = function (x, d) { x = num(x); return x != null && x >= 0 ? x : d; };
    return { day: DAY_RE.test(str(o.day)) ? o.day : "", home: n(o.home, -1), sim: n(o.sim, 0), ext: n(o.ext, 0), all: n(o.all, -1), usual: n(o.usual, 0), top: n(o.top, 0), savedAt: 0 };
  })();
  /** the 15th his internet month began on: her biggest day is counted from it (he said Dec 28 «reset كل يوم 15 في الشهر … related بالشهر نفسه») */
  function per(k) { var y = +k.slice(0, 4), m = +k.slice(5, 7); if (+k.slice(8) < 15 && !--m) { m = 12; y--; } return y + "-" + pad2(m) + "-15"; }
  function netOf(k) {   // (a day that is over: was it her biggest? The house knows its own days, not what she used outside on the SIM)
    if (net.day !== k) net = { day: k, home: -1, sim: 0, ext: 0, all: -1, usual: net.usual, top: net.day && net.day < k && per(net.day) === per(k) ? Math.max(net.top || 0, Math.max(0, net.home) + net.sim + net.ext) : 0, savedAt: 0 }; return net;
  }
  function saveNet(force, t) { if (!force && t - net.savedAt < 60000 && t >= net.savedAt) return; net.savedAt = t; keep(KEY_NET, { day: net.day, home: net.home, sim: net.sim, ext: net.ext, all: net.all, usual: net.usual, top: net.top }); }
  function netReading(d, t, tf) {   // d = the feed's {rxtx: the SIM's bytes today, all: all hers today}
    var k = dayKey(t); if (tf ? Math.abs(t - tf) <= 10 * 60000 && dayKey(tf) !== k : t - midnight(t) < 2 * 60000) return;   // made before midnight: yesterday's
    var n = netOf(k), sim = num(d.rxtx), all = num(d.all);
    if (sim != null && sim > n.sim) n.sim = sim;
    if (all != null && all >= 0) { if (n.all >= 0 && all > n.all && away() && st.type === "wifi") n.ext += all - n.all; n.all = all; }
    saveNet(false, t);
  }
  function netHome(h) {   // the NAS's home.json (every ~5 min)
    var x = h && h.net, t = now(), mb = x && typeof x === "object" ? num(x.mb) : null;
    if (mb == null || mb < 0 || x.day !== dayKey(t)) return;
    netOf(x.day).home = mb * 1048576; if (num(x.usual) != null) net.usual = Math.max(0, x.usual) * 1048576; if (num(x.top) != null) net.top = Math.max(net.top || 0, x.top * 1048576); saveNet(true, t); showData();
  }
  /** bytes of internet today; -1 = at home and the NAS hasn't said its number today: never her own count of the house's traffic in its place */
  function usedToday(t) {
    var same = net.day === dayKey(t), out = same ? net.sim + net.ext : 0;
    if (same && net.home >= 0) return net.home + out;
    return out > 0 || away() || t - midnight(t) < 30 * 60000 ? out : -1;
  }
  function usedText(t) { var b = usedToday(t); return b < 0 ? "—" : mbText(b); }
  /** more than this tablet's own usual day (the NAS: its middle day of the last week), by half and by 200 MB at least: amber, with the words */
  function tooMuch(t) { return net.day === dayKey(t) && net.home >= 0 && net.usual > 0 && usedToday(t) > Math.max(net.usual * 1.5, net.usual + 200 * 1048576); }
  function dec(x) {
    var i = Math.floor(x), f = Math.round((x - i) * 10);
    if (f >= 10) { i++; f = 0; }
    return digits(i) + (f ? "٫" + digits(f) : "");
  }
  /** «٨٥ ميجا», «٢٫٤ ميجا», «١٫٢ جيجا» */
  function mbText(b) {
    var mb = Math.max(0, +b || 0) / 1048576;
    if (mb >= 1000) return dec(Math.round(mb / 1024 * 10) / 10) + " جيجا";
    if (mb >= 10) return digits(Math.round(mb)) + " ميجا";
    return dec(Math.round(mb * 10) / 10) + " ميجا";
  }
  function dataText(t) { return "نت النهارده: " + usedText(t == null ? now() : t); }

  // ---------------------------------------------------------------- the counter on the screen (next to #mins)
  // 24.66 (he said Dec 24 «عداد استهلاك فريده تابلت للنت اختفي من تحت شمال»): it showed only while she was out of the house, and since she
  // really knows she is home it was never there. Now always: arrows at home, the briefcase at work
  // build 14: a chip in her bottom-left row (#strip) when there is one, else on its own after #mins
  var CSS = "#officeData{position:fixed;left:64px;bottom:6px;display:none;font:500 12px/16px Manrope,system-ui,sans-serif;color:#fff;" +
    "opacity:.32;pointer-events:none;z-index:7;white-space:nowrap;direction:rtl;transition:opacity .3s}" +   // under #status (8), over the night (6)
    "body.face #officeData{opacity:.26}#officeData.on{display:block}" +
    "#strip > #officeData{display:none}#strip > #officeData.on{display:flex}" +
    "#officeData svg{display:inline-block;width:12px;height:12px;fill:#fff;vertical-align:-2px;margin-left:4px}" +
    ".plugcard.officehi .pcic svg{transform-origin:70% 90%;animation:officewave 2.4s ease-in-out 1}" +
    "@keyframes officewave{0%,100%{transform:rotate(0)}15%{transform:rotate(18deg)}30%{transform:rotate(-8deg)}" +
    "45%{transform:rotate(18deg)}60%{transform:rotate(-6deg)}75%{transform:rotate(12deg)}}";
  var dataEl = null, minsLen = -1;
  function doc() { return W.document && W.document.body ? W.document : null; }
  function css() {
    var d = doc();
    if (!d || d.getElementById("officeStyle")) return;
    var s = d.createElement("style");
    s.id = "officeStyle";
    s.textContent = CSS;
    (d.head || d.documentElement).appendChild(s);
  }
  function placeData() {   // right after #mins («النهارده: ١٢ من ٩٠ دقيقة»), on the same line
    var d = doc(), m = d && d.getElementById("mins"), x = 52;
    if (!dataEl) return;
    if (m && m.textContent) {
      try { var r = m.getBoundingClientRect(); if (r.width > 0) x = r.right; } catch (e) {}
      minsLen = m.textContent.length;
    }
    dataEl.style.left = Math.round(x + 12) + "px";
  }
  function watchMins() {   // talk.js rewrites #mins every second: move only when its length changed
    try {
      var d = doc(), m = d && d.getElementById("mins");
      if (!m || typeof W.MutationObserver !== "function") return;
      new W.MutationObserver(function () {
        if (dataEl && dataEl.classList.contains("on") && m.textContent.length !== minsLen) placeData();
      }).observe(m, { childList: true, characterData: true, subtree: true });
    } catch (e) { report(e, "mins"); }
  }
  function ringed() { return !!(W.FaridaRings && dataEl && dataEl.parentNode && dataEl.parentNode.id === "strip"); }
  function showData() {
    var d = doc(), out = away(), on = out || !!data.day || !!net.day, kind = out ? "briefcase" : "data";
    if (!d || (!dataEl && !on)) return;
    if (!dataEl) {
      css();
      dataEl = d.createElement("div");
      dataEl.id = "officeData";
      dataEl.setAttribute("dir", "rtl");
      dataEl.setAttribute("aria-hidden", "true");
      var strip = d.getElementById("strip");
      if (strip) strip.appendChild(dataEl); else { d.body.appendChild(dataEl); watchMins(); }
      try { W.addEventListener("resize", function () { if (dataEl && dataEl.classList.contains("on") && !strip) placeData(); }); } catch (e) {}
    }
    if (dataEl.getAttribute("data-k") !== kind) { dataEl.setAttribute("data-k", kind); if (!ringed()) dataEl.innerHTML = icon(ICON[kind]) + "<span></span>"; }
    if (on && ringed()) {   // build 146: a ring: today's out of its biggest day since the 15th
      var b = Math.max(0, usedToday(now())), w = usedText(now()).split(" "), west = function (s) { return s.replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace("٫", "."); }, top = net.top || 0;
      W.FaridaRings.set(dataEl, W.FaridaRings.ofTop(b, top), west(w[0]), w[1] || "", tooMuch(now()) || (top > 0 && b > top) ? "warn" : ""); W.FaridaRings.cap(dataEl, !top ? "" : b > top ? "رقم قياسي" : "أعلى يوم " + west(mbText(top)));
    } else if (on) { dataEl.lastChild.textContent = dataText(); if (!(dataEl.parentNode && dataEl.parentNode.id === "strip")) placeData(); }
    if (on) dataEl.classList.add("on"); else dataEl.classList.remove("on");
    if (tooMuch(now())) dataEl.classList.add("much"); else dataEl.classList.remove("much");
  }

  // ---------------------------------------------------------------- build 23: the top-right dot = farida mobile's Conn dot
  // (he said Dec 20 «النقطه اللي فوق يمين تبقي زي ال Conn dot بتاع farida mobile»): green = the NAS on the house's Wi-Fi,
  // blue = the NAS over Tailscale (online), red = no NAS (offline)
  var connEl = null, connVia = "";
  function conn(via) {
    var d = doc(); if (!d || !d.body) return;
    try {
      if (!connEl) { connEl = d.getElementById("conn"); if (!connEl) { connEl = d.createElement("div"); connEl.id = "conn"; connEl.setAttribute("aria-hidden", "true"); d.body.appendChild(connEl); } }
      via = via === "lan" ? "home" : via === "ts" ? "online" : "offline";
      if (via !== connVia) { connVia = via; connEl.className = via; }
    } catch (e) { report(e, "conn"); }
  }

  // ---------------------------------------------------------------- her prompt: where she is (context "place", order 20)
  // build 23 (Dec 20 «يعرف انه بيقابل زملاء شغل او يبقي فالبيت مع العيال … و يهزر»): at work polite and SHORT; at home
  // playful with him and the kids, kid-safe
  var AWAY_NOTE = "، وحواليكي زمايله: خليكي هادية ومؤدبة وردودك قصيرة ومحترمة، من غير هزار تقيل، وحاجات البيت ليه هو بس";
  var HOME_NOTE = "، مع صاحب البيت وأهله وممكن العيال: خليكي فرفوشة وهزّري وخفّي دمك، بكلام يناسب الأطفال دايمًا (من غير ألفاظ ولا حاجة تخوّف)";
  var OUT_NOTE = "، ومش في الشغل: خليكي لطيفة وخفيفة وردودك قصيرة، ولو في ناس غريبة خليكي مؤدبة، وحاجات البيت ليه هو بس";
  function placeFact() {
    if (KID) return "";
    if (st.place === "home") return "إنتي في البيت" + HOME_NOTE;
    var kd = kind(); if (kd === "home" && away()) return "إنتي في البيت" + HOME_NOTE;
    var mb = st.type === "cell" && (!W.FaridaHis || W.FaridaHis.alone()) ? "، وصرفنا " + usedText(now()) + " نت النهارده" : "";
    if (st.place === "away" && kd === "out") return "إنتي مع صاحبك برا البيت" + mb + OUT_NOTE;
    if (st.place === "away") return (st.type === "cell" ? "إنتي في الشغل على الموبايل داتا" : "إنتي في الشغل على واي فاي هناك") + mb + AWAY_NOTE;
    if (away()) return "إنتي برا البيت ومش واصلة لجهاز البيت دلوقتي" + mb + (kd === "work" ? AWAY_NOTE : OUT_NOTE);
    return "إنتي في البيت بس مش واصلة لجهاز البيت دلوقتي" + HOME_NOTE;
  }

  // ---------------------------------------------------------------- 1. the house is his: a guard on every tool call
  function isHouseCall(fc, info) {
    if (info && info.house) return true;
    try {
      if (P && typeof P.isHouse === "function" && P.isHouse(fc.name)) return true;
      if (P && P.houseTools && P.houseTools.indexOf(fc.name) >= 0) return true;
    } catch (e) {}
    if (fc.name === "show_screen" || fc.name === "show") {
      var a = fc.args && typeof fc.args === "object" ? fc.args : {};
      return /^(cameras|camera|cams)$/i.test(str(a.name || a.what).trim());
    }
    return false;
  }
  function houseNo() {
    var who = mem.ownerName ? "لـ" + mem.ownerName : "لصاحب البيت";
    return "(حاجات البيت دي بعملها " + who + " بس، وهو مش قدامي دلوقتي: اعتذري بلطف في جملة واحدة قصيرة ومتعمليهاش. " +
      "ولو هو اللي بيكلمك، قوليله يبصّلك ثانية ويطلبها تاني)";
  }
  function guard(fc, info) {
    if (!fc || typeof fc.name !== "string" || !away() || !isHouseCall(fc, info)) return null;
    if (ownerAgo(now()) <= CFG.houseMs) return null;
    return { result: houseNo() };
  }
  /** the cameras' icon touched without his face (build 105, camkey.js: everywhere, not only at his work; `why`: its line): a card, no cameras, not a sound */
  function camsNo(why) {
    return card({ icon: icon(ICON.camOff), title: "الكاميرات لصاحب البيت بس", lines: [typeof why === "string" && why ? why : "لو إنت هو: بُصّ لي ثانية ودوس تاني"], ms: 5000 }) || true;   // (the card itself: camkey.js takes it away when the key turns)
  }

  // ---------------------------------------------------------------- 2. a new face: a friendly hello, no police act
  var hi = (function () { var o = load(KEY_HI) || {}; return { day: str(o.day), n: num(o.n) || 0, at: num(o.at) || 0, tids: {}, looks: [] }; })();
  function trackLook(tid) {   // the new face's last 128 numbers (faces.js keeps them on its track), a copy, memory only
    try {
      var F = W.Faces, l = F && F.S && F.S.tracks;
      if (!tid || !l || !l.length) return null;
      for (var i = 0; i < l.length; i++) {
        if (String(l[i].tid) !== tid) continue;
        var e = l[i].embs, x = e && e.length ? e[e.length - 1] : null;
        return x && x.length ? Array.prototype.slice.call(x) : null;
      }
    } catch (e2) {}
    return null;
  }
  function greetedLook(look) {
    try {
      var C = W.Faces && W.Faces.C;
      if (!C || typeof C.cosine !== "function") return false;
      var th = typeof C.SAME === "number" ? C.SAME : 0.363;
      for (var i = 0; i < hi.looks.length; i++) if (C.cosine(hi.looks[i], look) >= th) return true;
    } catch (e) {}
    return false;
  }
  /** once per person per day (the track, or the same face back later), one per 2 min, 40 a day */
  function helloOk(tid, t) {
    var day = dayKey(t);
    if (hi.day !== day) { hi.day = day; hi.n = 0; hi.at = 0; hi.tids = {}; hi.looks = []; }
    if (silent()) return false;
    if (tid && hi.tids[tid]) return false;
    var look = trackLook(tid);
    if (look && greetedLook(look)) { if (tid) hi.tids[tid] = 1; return false; }
    if (hi.n >= CFG.hiMax || (hi.at && t >= hi.at && t - hi.at < CFG.hiGapMs)) return false;
    hi.n++; hi.at = t;
    if (tid) hi.tids[tid] = 1;
    if (look) { hi.looks.push(look); if (hi.looks.length > 60) hi.looks.shift(); }
    keep(KEY_HI, { day: hi.day, n: hi.n, at: hi.at });
    return true;
  }
  function herName() {
    try {
      var FV = W.FaridaVoice, T = W.Talk, v = T && T.S && T.S.conf ? T.S.conf.voice : undefined;
      return FV && typeof FV.aiName === "function" && FV.aiName(v) === "فريد" ? "فريد" : "فريدة";
    } catch (e) { return "فريدة"; }
  }
  var hiCount = 0;
  function hello() {
    if (silent()) return null;
    var F = W.Face;
    try { if (F && !F.stub && !F.sleeping) { F.set("happy", 3500); if (typeof F.bounce === "function") F.bounce(); } } catch (e) { report(e, "eyes"); }
    // never his name on the screen at work: the name she calls him by may be a nickname, and colleagues read it
    var nm = herName(), lines = [(nm === "فريد" ? "مساعد " : "مساعدة ") + "صاحب المكتب"];
    try { if (P && typeof P.has === "function" && P.has("leave_message")) lines.push("لو عايز تسيبله رسالة قول «" + nm + "» وقولها"); } catch (e2) {}
    var el = card({ icon: icon(ICON.wave), title: "أهلاً، أنا " + nm, lines: lines, ms: 7000 });
    if (el && el.classList) { css(); el.classList.add("officehi"); }   // the hand in it waves once
    hiCount++;
    return el;
  }
  // build 16 (he said Dec 20 «فين انها تعمل سارينه بوليس بهزار لما تشوف حد غريب و تتعرف علي اسمه»): at work too a new
  // face gets the playful police act and «انت مين؟», once per person a day (the same gate as the hello), the siren short
  function police(info) {
    if (!away()) return true;   // home: the police act as always (R22)
    var t = now(), tid = info && info.tid != null ? String(info.tid) : "";
    return helloOk(tid, t);
  }

  // ---------------------------------------------------------------- 3. name checks: only with someone around, rationed
  var checkB = {}, gatedB = null, chatterAt = 0;
  var held = {}, heldIds = [];          // burst id -> the bucket its token came from (given back if it was never sent)
  var pol = { nf: 0, nt: 0 };           // refusals: nobody around / no token left (her heartbeat, `pol`)
  function bucket(perHour, burst) {   // ≤ perHour in ANY hour: burst at once, the rest spread over the hour
    burst = Math.max(1, Math.min(burst, perHour));
    return { cap: burst, rate: Math.max(0, perHour - burst) / 3600000, n: burst, at: 0 };
  }
  function take(b, t) {
    if (b.at && t > b.at) b.n = Math.min(b.cap, b.n + (t - b.at) * b.rate);
    b.at = t;
    if (b.n < 1 - 1e-9) return false;
    b.n -= 1;
    return true;
  }
  function chatter(t) {   // rationed while HE is in front: tell him how to reach her (a tap), at most once per 30 min
    if ((chatterAt && t >= chatterAt && t - chatterAt < CFG.chatterCardMs) || ownerAgo(t) > CFG.gatedOwnerMs || silent() || night()) return;
    chatterAt = t;
    card({ icon: icon(ICON.tap), title: "الكلام كتير حواليّا", lines: ["بوفّر الداتا: لو مسمعتكش المس وشّي"], ms: 7000 });
  }
  /** the bucket of the line she's on: a Wi-Fi costs nothing, mobile data is his */
  function checkBucket() {
    var wifi = st.type === "wifi", k = wifi ? "wifi" : "cell";
    return checkB[k] || (checkB[k] = wifi ? bucket(CFG.wifiPerHour, CFG.wifiBurst) : bucket(CFG.checksPerHour, CFG.checksBurst));
  }
  /** info: {gated, burst (id of the burst of speech), first (its first window asks), near (a voice right at her)} */
  function namecheck(info) {
    if (!away()) return true;
    var t = now();
    info = info || {};
    if (info.gated) {   // the gated-Live fallback: never on office chatter, only with HIS face just now
      if (ownerAgo(t) > CFG.gatedOwnerMs) { pol.nf++; return false; }
      if (take(gatedB || (gatedB = bucket(CFG.gatedPerHour, 1)), t)) return true;
      pol.nt++;
      return false;
    }
    // nobody around and no voice right at her: the talk around her isn't for her (no face pipeline: never deaf, the cap only)
    if (facesWork() && anyAgo(t) > CFG.checkFaceMs && !info.near) { pol.nf++; return false; }
    var id = info.burst != null ? String(info.burst) : "";
    if (id && info.first === false && held[id]) return true;   // a later window of a burst that has its token
    var b = checkBucket();
    if (take(b, t)) {
      if (id) {
        if (!held[id]) heldIds.push(id);
        held[id] = b;
        while (heldIds.length > 40) delete held[heldIds.shift()];
      }
      return true;
    }
    pol.nt++;
    chatter(t);
    return false;
  }
  /** talk.js: this burst was dropped before any of it was sent: its token goes back */
  function refund(id) {
    id = id != null ? String(id) : "";
    var b = held[id];
    if (!b) return false;
    delete held[id];
    for (var i = 0; i < heldIds.length; i++) if (heldIds[i] === id) { heldIds.splice(i, 1); break; }
    b.n = Math.min(b.cap, b.n + 1);
    return true;
  }

  // ---------------------------------------------------------------- 5. no loud sound at work
  function sounds(info) { return !(away() && info && LOUD[str(info.kind).toLowerCase()]); }
  function wrapSiren() {   // faces.js's police act is the siren's only caller (policy "police"); this is the safety net
    var F = W.Face;
    if (!F || F.stub || typeof F.siren !== "function" || F.siren.office) return false;
    var orig = F.siren, w = function (sec) { if (away()) return orig.call(F, Math.min(1.8, sec || 1.8)); return orig.apply(F, arguments); };   // build 16: short at work
    w.office = true;
    F.siren = w;
    return true;
  }

  // ---------------------------------------------------------------- events
  function onNative(d) {
    if (!d || typeof d !== "object") return;
    var t = now(), raw = feedRaw();
    if (d.net) step(classify(d, raw && raw.net), t);
    if (d.data && (d.data.all != null || d.data.rxtx != null)) { dataReading(num(d.data.all != null ? d.data.all : d.data.rxtx), t, raw ? num(raw.t) || 0 : 0); netReading(d.data, t, raw ? num(raw.t) || 0 : 0); }
    showData();
  }
  function onMinute() {
    showData();   // a new day starts at ٠, and the counter follows #mins
    if (data.day) saveData(false, now());
  }

  // ---------------------------------------------------------------- the API
  W.Office = {
    conn: function () { return connVia; },
    API: 1,
    cfg: CFG,
    /** "home" | "away" | "offline" */
    place: function () { return LIVE ? st.place : "home"; },
    /** away from home: "away", or "offline" with the last place (or mobile data) out of the house */
    away: away,
    /** build 128: "home" | "work" | "out" (what she wears, how she talks; never what is allowed: that is away()); setWork(yes) = he said so */
    kind: kind, setWork: setWork,
    /** ms since his face was last in front (Infinity: not since she started) */
    ownerSeenAgo: function () { return ownerAgo(now()); },
    /** extra: ms since any face was in front (0 = one is there now) */
    someoneSeenAgo: function () { return anyAgo(now()); },
    /** extra: the house's things may go to whoever is in front now (home, or his face in the last 60 s) */
    houseOk: function () { return !away() || ownerAgo(now()) <= CFG.houseMs; },
    /** extra: the «Cameras» button refused at work (a card that says why) */
    camsNo: camsNo,
    /** extra: data today, bytes (build 18: all she used, Wi-Fi + mobile; mobile only on an older APK); dataText() «نت النهارده: ٨٥ ميجا»; mbText(bytes); dataDays() {day: bytes} */
    dataToday: function () { return dataToday(now()); },
    dataText: function () { return dataText(); },
    /** extra (24.66): bytes of internet today, what the chip shows; netHome(home.json) = the router's number came */
    netToday: function () { return usedToday(now()); }, netHome: netHome,
    mbText: mbText,
    dataDays: function () { var o = {}, k; for (k in data.days) if (data.days.hasOwnProperty(k)) o[k] = data.days[k]; return o; },
    /** extra: her heartbeat word (app.js `more("plc", …)`): home | away | offline | offline-out */
    hb: function () { return st.place === "offline" && away() ? "offline-out" : st.place; },
    /** extra: the fact her prompt gets */
    fact: placeFact,
    /** tests / checking her: one reading by hand ({net: {type, via}, data: {rxtx}}, raw {net: {at, h24}, t}, time ms) */
    feed: function (d, raw, t) {
      t = t == null ? now() : t;
      if (d && d.net) step(classify(d, raw && raw.net), t);
      if (d && d.data && (d.data.all != null || d.data.rxtx != null)) { dataReading(num(d.data.all != null ? d.data.all : d.data.rxtx), t, raw ? num(raw.t) || 0 : 0); netReading(d.data, t, raw ? num(raw.t) || 0 : 0); }
      showData();
      return st.place;
    },
    state: function () {
      return { place: st.place, prev: st.prev, away: away(), since: st.since, foreign: st.foreign, type: st.type, via: st.via,
        lastAt: st.lastAt, lanSureAt: st.lanSureAt, jolt: st.jolt, cand: run.cand, candN: run.candN, unsure: run.unsure,
        hellos: hiCount, helloDay: hi.n, owner: !!mem.ownerName };
    },
    hello: hello,
    /** talk.js: a burst whose first window took a token was never sent (dropped stale, or nothing could hear): give it back */
    refund: refund,
    /** her heartbeat (`pol`): the name checks refused so far, «nf<N>.nt<N>» (nf: nobody around, nt: no token left) */
    pol: function () { return "nf" + pol.nf + ".nt" + pol.nt; }
  };

  // ---------------------------------------------------------------- start (never throws)
  try {
    if (LIVE) {
      P.context("place", placeFact, 20);
      P.guard(guard);
      P.policy("police", police);
      P.policy("namecheck", namecheck);
      P.policy("sounds", sounds);
      P.on("native", onNative);
      P.on("home", netHome);
      P.on("seen", onSeen);
      P.on("minute", onMinute);
      P.ui(function () { wrapSiren(); showData(); });
    }
  } catch (e) { report(e, "start"); }
})();
