// plug.js: «فريدة»'s plug-in core (build 9; ideas.md G1, G3, G4, G5).
// Every build-9 part registers here: its voice tools (G5), its gadget screens (G1), its facts for her prompt (G4), the
// things she should say at his next «فريدة» (G3), its event listeners and its policies. talk.js, voice-tablet.js, app.js
// and faces.js then change by a few lines each (INTEGRATION.md). Loaded right after face.js and shush.js.
// Plain ES5 syntax on purpose (build 7 broke silently on the tablet's old WebView). Loading it never throws, and nothing a
// part does through it can stop her eyes, her voice or the page: every call into a part is caught and reported (err).
// Privacy: no name is stored, logged or sent from here; "seen" hands a name to the listeners only, in memory.
// The contract (names and signatures) is fixed: five parts are written against it. Extras are marked "extra".
(function () {
  "use strict";
  var W = window;
  if (W.FaridaPlug && W.FaridaPlug.API && !W.FaridaPlug.stub) return;   // loaded twice: the first keeps its registrations

  var AR = "٠١٢٣٤٥٦٧٨٩";
  var FAIL = "حصلت مشكلة صغيرة ومقدرتش أعمل ده دلوقتي.";
  var BLOCKED = "مش هينفع أعمل ده دلوقتي.";
  var SEEN_MS = 10000, GONE_MS = 30000, NATIVE_POLL_MS = 10000, NATIVE_BEAT_MS = 60000;
  var LATER_KEY = "plugLater", VER_KEY = "plugVer", LATER_TTL = 12 * 3600000, LATER_MAX = 8;
  // her own tools (voice-core.js DIAL_TOOLS, voice-tablet.js TABLET_TOOLS, talk.js aliases): a part can't take their names
  var BUILTIN = ["send_command", "desk", "house_status", "device_internet", "reply_house", "end_call", "submit_answer",
    "show_screen", "show", "face", "meet", "remember", "forget", "who_is_here", "take_photo", "animate", "draw",
    "clear_drawing", "point_camera", "draw_with_me", "tictactoe"];
  // app.js's own screens and their aliases (app.js show())
  var RESERVED = { clock: 1, weather: 1, cameras: 1, face: 1, date: 1, time: 1, camera: 1, cams: 1, home: 1 };
  // what an earlier build left in localStorage: an update from a build before plug.js (no plugVer yet) is still an update
  var EARLIER = ["faridaConf", "faridaHome", "talkBudget", "facesGreet", "facesSynced", "facesEnroll", "shushSince", "tsOk"];

  var P = W.FaridaPlug = {
    API: 1,
    errors: [],                                                        // the last 20 problems, "HH:MM:SS where: message"
    houseTools: ["send_command", "desk", "device_internet", "house_status"],
    latest: { native: null, home: null, update: null },                // extra: the last value of each sticky event
    updated: null,                                                     // extra: {from, to} when this start is an update
    toolMs: 6000,                                                      // a tool's time to answer
    sayHook: null                                                      // talk.js maps it (INTEGRATION.md)
  };

  // ---------------------------------------------------------------- small helpers
  function isArr(a) { return Object.prototype.toString.call(a) === "[object Array]"; }
  function doc() { return W.document || null; }
  function str(v) { return v == null ? "" : String(v); }
  function num(v) {
    var n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? +v : NaN;
    return isFinite(n) ? n : null;
  }
  function toDate(v) {
    if (v && typeof v.getTime === "function") return isFinite(v.getTime()) ? v : null;
    if (typeof v === "number" && isFinite(v)) return new Date(v);
    return null;
  }
  function defer(fn) { return setTimeout(fn, 0); }
  function pad2(n) { return (n < 10 ? "0" : "") + n; }
  function stamp() { var d = new Date(); return pad2(d.getHours()) + ":" + pad2(d.getMinutes()) + ":" + pad2(d.getSeconds()); }
  function store() { try { return W.localStorage || null; } catch (e) { return null; } }
  function detach(el) { try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) {} }

  // ---------------------------------------------------------------- err(e, where)
  // Arabic words in a message can be a name: masked before anything keeps or sends it (JS's own messages are English)
  var AR_RUN = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+(?:[\s\u200c\u200f]+[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+)*/g;
  var errSeen = {}, errSeenN = 0;
  function err(e, where) {
    try {
      var msg = e && e.message != null ? String(e.message) : String(e);
      if (e && e.name && e.message && msg.indexOf(e.name) !== 0) msg = e.name + ": " + msg;
      msg = msg.replace(AR_RUN, "…").replace(/[\u0000-\u001f]+/g, " ").slice(0, 200);
      where = str(where || "plug").replace(AR_RUN, "…").slice(0, 60);
      var key = where + "|" + msg, t = Date.now();
      if (errSeen[key] && t - errSeen[key] < 60000) return false;   // a loop that throws every second says it once a minute
      if (++errSeenN > 200) { errSeen = {}; errSeenN = 1; }
      errSeen[key] = t;
      P.errors.push(stamp() + " " + where + ": " + msg);
      while (P.errors.length > 20) P.errors.shift();
      var D = W.FaridaDiag;   // build 8's page-error reporter (index.html): masked again there, then to the NAS
      if (D && typeof D.add === "function") D.add("plug", { message: msg }, where);
      else if (W.console && typeof W.console.warn === "function") W.console.warn("plug " + where + ": " + msg);
      return true;
    } catch (x) { return false; }
  }
  P.err = err;

  // ---------------------------------------------------------------- ui, clock, digits, native, ver, silent, night, open
  function ui(fn) {
    if (typeof fn !== "function") return false;
    var d = doc();
    var run = function () { try { fn(); } catch (e) { err(e, "ui"); } };
    if (!d || d.readyState !== "loading") { run(); return true; }
    d.addEventListener("DOMContentLoaded", run);
    return true;
  }
  P.ui = ui;

  function defaultClock() { return new Date(); }
  P.clock = defaultClock;   // tests: FaridaPlug.clock = function () { return new Date(...); }
  function now() {
    var d = null;
    try { d = toDate(P.clock()); } catch (e) { d = null; }
    return d || new Date();
  }
  P.now = now;

  function digits(s) { return str(s).replace(/[0-9]/g, function (c) { return AR.charAt(+c); }); }
  P.digits = digits;

  /** FaridaNative[name](...args): JSON strings come back parsed; null when there is no such method or it threw */
  function native(name) {
    var N = W.FaridaNative, a = Array.prototype.slice.call(arguments, 1), r;
    if (!N || typeof name !== "string" || !name) return null;
    try {
      var f = N[name];
      if (typeof f !== "function") return null;
      r = a.length === 0 ? N[name]() : a.length === 1 ? N[name](a[0]) : a.length === 2 ? N[name](a[0], a[1]) : f.apply(N, a);
    } catch (e) { err(e, "native " + name); return null; }
    if (r === undefined || r === null) return null;
    if (typeof r === "string") {
      var s = r.trim();
      if (!s) return "";
      try { return JSON.parse(s); } catch (e2) { return r; }
    }
    return r;
  }
  P.native = native;
  P.ver = function () { var v = num(native("version")); return v != null && v > 0 ? Math.floor(v) : 0; };
  P.silent = function () { return !!(W.Shush && W.Shush.silent); };

  function hourNight(d) { var h = d.getHours(); return h >= 23 || h < 6; }
  /** 23:00-06:00 on the tablet's clock. Talk.night() when present (it honours ?night / ?day); a time given, or a test
   *  clock, decides by itself */
  P.night = function (when) {
    if (when != null) { var d = toDate(when); if (d) return hourNight(d); }
    if (P.clock !== defaultClock) return hourNight(now());
    try { if (W.Talk && typeof W.Talk.night === "function") return !!W.Talk.night(); } catch (e) { err(e, "night"); }
    try {
      var q = (W.location && W.location.search) || "";
      if (/[?&]night\b/.test(q)) return true;
      if (/[?&]day\b/.test(q)) return false;
    } catch (e2) {}
    return hourNight(new Date());
  };

  var voice = { open: false, speaking: false };
  /** a talk opened by her name is on now. talk.js: Talk.S.state === "open" && S.awake && !S.gated && S.live (a GATED
   *  session, one that never heard her name, is not open: she must not speak in it). Without Talk: the "open" /
   *  "close" events. */
  P.open = function () {
    try {
      var T = W.Talk, S = T && T.S;
      if (S && typeof S === "object" && typeof S.state === "string") return S.state === "open" && !!S.awake && !S.gated && !!S.live;
    } catch (e) {}
    return voice.open;
  };

  // ---------------------------------------------------------------- events
  // Sticky events ("update", "home", "native"): a listener added after the last emit gets that value once, a moment later.
  // "seen" at most once per 10 s per person; "gone" comes from plug itself, 30 s after a person's last "seen".
  // "minute" once per wall-clock minute (plug ticks it itself; another emit in the same minute is dropped).
  // "open" / "close" / "speaking" only on a change. "native" is merged and passed on a change or once a minute.
  var subs = {}, seq = {}, DROP = {};
  var STICKY = { update: 1, home: 1, native: 1 };
  var minuteKey = Math.floor(Date.now() / 60000), pings = {}, lastWho = {}, nat = { s: "", at: -1e15 }, natPollAt = -1e15;

  function call(ev, fn, data) { try { fn(data); } catch (e) { err(e, "on " + ev); } }
  function deliver(ev, data) {
    var l = subs[ev];
    if (!l || !l.length) return 0;
    var c = l.slice(), n = 0;
    for (var i = 0; i < c.length; i++) {
      if (l.indexOf(c[i]) < 0) continue;   // removed by an earlier listener of this same emit
      n++;
      call(ev, c[i], data);
    }
    return n;
  }
  function on(ev, fn) {
    if (typeof ev !== "string" || !ev || typeof fn !== "function") return function () {};
    (subs[ev] || (subs[ev] = [])).push(fn);
    if (STICKY[ev] && P.latest[ev] != null) {
      var s0 = seq[ev] || 0;
      defer(function () {   // only if no newer emit reached it meanwhile
        if ((seq[ev] || 0) !== s0 || !subs[ev] || subs[ev].indexOf(fn) < 0 || P.latest[ev] == null) return;
        call(ev, fn, P.latest[ev]);
      });
    }
    return function () { off(ev, fn); };
  }
  function off(ev, fn) {
    var l = subs[ev];
    if (!l) return false;
    var i = l.indexOf(fn);
    if (i < 0) return false;
    l.splice(i, 1);
    return true;
  }
  function emit(ev, data) {
    if (typeof ev !== "string" || !ev) return 0;
    var pre = PRE.hasOwnProperty(ev) ? PRE[ev] : null;
    if (pre) {
      try { data = pre(data); } catch (e) { err(e, "emit " + ev); return 0; }
      if (data === DROP) return 0;
    }
    if (STICKY[ev]) { P.latest[ev] = data; seq[ev] = (seq[ev] || 0) + 1; }
    return deliver(ev, data);
  }
  P.on = on;
  P.off = off;
  P.emit = emit;

  function whoOf(w) {
    return w === "owner" ? "owner" : w === "stranger" ? "stranger" : w === "known" || w === "family" || w === "guest" ? "known" : "";
  }
  function pidOf(d) { return d.pid == null || d.pid === "" ? null : d.pid; }
  function plugWord(v) {
    if (v === true) return "ac";
    var s = str(v).toLowerCase();
    return s === "ac" || s === "1" ? "ac" : s === "usb" || s === "2" ? "usb" : s === "wireless" || s === "4" ? "wireless" : "";
  }
  function netWord(v) {
    var s = str(v).toLowerCase();
    return /^(cell|cellular|mobile)$/.test(s) ? "cell" : s === "none" || s === "" ? "none" : "wifi";
  }
  function viaWord(v) { var s = str(v).toLowerCase(); return s === "lan" || s === "ts" ? s : "none"; }
  /** the native feed in the contract's shape. Takes build 8's FaridaNative.diag() ({bat, net: {type, via}, mob}) and the
   *  contract's own ({battery, net, data: {rxtx}}) */
  function mapFeed(o) {
    if (!o || typeof o !== "object") return null;
    var out = {}, b = o.battery || o.bat, n = o.net, x;
    if (b && typeof b === "object") {
      x = num(b.level != null ? b.level : b.pct);
      if (x != null && x >= 0) {
        var pl = plugWord(b.plugged != null ? b.plugged : b.plug);
        var ch = b.charging == null ? !!pl : b.charging === true || b.charging === 1 || b.charging === "1" || b.charging === "true";
        var tp = num(b.temp);
        out.battery = { level: Math.round(x), charging: ch, plugged: pl, temp: tp == null ? null : Math.round(tp * 10) / 10 };
      }
    }
    if (n && typeof n === "object") out.net = { type: netWord(n.type), via: viaWord(n.via) };
    else if (typeof n === "string" && n) out.net = { type: netWord(n), via: "none" };
    x = num(o.data && typeof o.data === "object" ? o.data.rxtx : o.mob);
    if (x != null && x >= 0) out.data = { rxtx: Math.round(x) };
    x = num(o.data && typeof o.data === "object" ? o.data.all : o.all);   // build 18: everything she used today (Wi-Fi + mobile)
    if (x != null && x >= 0) { out.data = out.data || {}; out.data.all = Math.round(x); }
    return out.battery || out.net || out.data ? out : null;
  }

  var PRE = {
    minute: function (d) {
      var t = (d && toDate(d.now)) || now(), k = Math.floor(t.getTime() / 60000);
      if (k === minuteKey) return DROP;
      minuteKey = k;
      return { now: t };
    },
    seen: function (d) {
      if (!d || typeof d !== "object") return DROP;
      var who = whoOf(d.who);
      if (!who) return DROP;
      var pid = pidOf(d), key = who + ":" + (pid == null ? "" : String(pid)), t = now().getTime();
      var p = pings[key] || (pings[key] = { who: who, pid: pid, last: 0, sent: -1e15 });
      p.last = t;
      lastWho[who] = t;
      if (t - p.sent < SEEN_MS) return DROP;
      p.sent = t;
      var out = { who: who };
      if (typeof d.name === "string" && d.name) out.name = d.name;   // runtime only: never kept here
      if (pid != null) out.pid = pid;
      return out;
    },
    gone: function (d) {
      if (!d || typeof d !== "object") return DROP;
      var who = whoOf(d.who), pid = pidOf(d), key = who + ":" + (pid == null ? "" : String(pid)), p = pings[key];
      if (!who || !p || now().getTime() - p.last < GONE_MS) return DROP;   // not seen, or not 30 s yet (sweep() says it then)
      delete pings[key];
      return pid != null ? { who: who, pid: pid } : { who: who };
    },
    open: function (d) {
      if (voice.open) return DROP;
      voice.open = true;
      return d && typeof d === "object" ? d : {};
    },
    close: function (d) {
      if (!voice.open) return DROP;
      voice.open = false;
      if (voice.speaking) { voice.speaking = false; deliver("speaking", { on: false }); }
      return d && typeof d === "object" ? d : {};
    },
    speaking: function (d) {
      var o = !!(d && d.on);
      if (o === voice.speaking) return DROP;
      voice.speaking = o;
      return { on: o };
    },
    native: function (d) {
      if (typeof d === "string") { try { d = JSON.parse(d); } catch (e) { return DROP; } }
      var m = mapFeed(d);
      if (!m) return DROP;
      var cur = P.latest.native || {}, merged = {};
      if (m.battery || cur.battery) merged.battery = m.battery || cur.battery;
      if (m.net || cur.net) merged.net = m.net || cur.net;
      if (m.data || cur.data) merged.data = m.data || cur.data;
      var s = JSON.stringify(merged), t = now().getTime();
      if (s === nat.s && t - nat.at < NATIVE_BEAT_MS) return DROP;   // the same and not a minute yet
      nat.s = s;
      nat.at = t;
      return merged;
    },
    home: function (d) { return d && typeof d === "object" ? d : DROP; },
    update: function (d) { return d && typeof d === "object" ? d : DROP; },
    resume: function (d) { natPollAt = -1e15; defer(function () { pollNative(false); }); return d == null ? {} : d; }
  };

  function sweep(t) {
    t = t == null ? now().getTime() : t;
    var left = [], k, i;
    for (k in pings) if (pings.hasOwnProperty(k) && t - pings[k].last >= GONE_MS) left.push(k);
    for (i = 0; i < left.length; i++) {
      var p = pings[left[i]];
      delete pings[left[i]];
      deliver("gone", p.pid != null ? { who: p.who, pid: p.pid } : { who: p.who });
    }
    return left.length;
  }
  P.sweep = function () { return sweep(); };   // extra (tests; the tick runs it every second)
  /** extra: when a face of this kind ("owner" | "known" | "stranger") was last in front (ms, the plug clock), 0 = never */
  P.lastSeen = function (who) {
    if (who) return lastWho[whoOf(who)] || 0;
    return Math.max(lastWho.owner || 0, lastWho.known || 0, lastWho.stranger || 0);
  };
  /** extra: who is in front now, as far as "seen" knows ([{who, pid, last}], never a name) */
  P.present = function () {
    var out = [], k;
    for (k in pings) if (pings.hasOwnProperty(k)) out.push({ who: pings[k].who, pid: pings[k].pid, last: pings[k].last });
    return out;
  };

  /** the native feed: build 8 keeps FaridaNative.diag() fresh every 30 s; read every 10 s (and at once on "resume"),
   *  passed on a change or once a minute. Java may also push it now: window.onNativeFeed(json) (INTEGRATION.md). */
  function pollNative(force) {
    var t = now().getTime();
    if (force !== true && t - natPollAt < NATIVE_POLL_MS) return false;
    natPollAt = t;
    var raw = native("diag");
    if (raw && typeof raw === "object") emit("native", raw);
    return true;
  }

  // ---------------------------------------------------------------- the tick (the one interval: 1 s)
  var timer = null, firstPull = null;
  function tick() {
    try {
      var d = now();
      emit("minute", { now: d });
      sweep(d.getTime());
      pollNative(false);
    } catch (e) { err(e, "tick"); }
  }
  P.tick = tick;   // extra (tests)
  P.start = function () {   // extra
    if (!timer) { timer = setInterval(tick, 1000); if (timer && typeof timer.unref === "function") timer.unref(); }
    return true;
  };
  P.stop = function () {   // extra (tests: a fake clock and no background tick)
    if (timer) { clearInterval(timer); timer = null; }
    if (firstPull) { clearTimeout(firstPull); firstPull = null; }
    return true;
  };

  // ---------------------------------------------------------------- policies
  var pols = {};
  /** policy(name, fn): registers fn(info) -> true / false (only an explicit false says no); returns a remover.
   *  policy(name) or policy(name, info): the AND of all of them, true when there is none; a throwing one is skipped. */
  P.policy = function (name, fn) {
    name = str(name);
    if (typeof fn === "function") {
      (pols[name] || (pols[name] = [])).push(fn);
      return function () { var l = pols[name], i = l ? l.indexOf(fn) : -1; if (i >= 0) l.splice(i, 1); };
    }
    var info = fn && typeof fn === "object" ? fn : {}, l = (pols[name] || []).slice();
    for (var i = 0; i < l.length; i++) {
      var r;
      try { r = l[i](info); } catch (e) { err(e, "policy " + name); continue; }
      if (r === false) return false;
    }
    return true;
  };
  /** extra: may she make a sound of this kind now? Silent wins over all; at night only "alarm"; then policy("sounds") */
  P.soundOk = function (kind) {
    kind = str(kind);
    if (P.silent()) return false;
    if (kind !== "alarm" && W.Talk && W.Talk.S && Date.now() < (W.Talk.S.hushTill || 0)) return false;   // build 86: «ما تعمليش صوت» (talk.js hushNow)
    if (P.night() && kind !== "alarm") return false;
    return P.policy("sounds", { kind: kind });
  };

  // ---------------------------------------------------------------- tools (G5)
  var tools = {}, toolOrder = [], clash = {}, guards = [];
  var NAME_RE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
  var TYPES = { STRING: 1, NUMBER: 1, INTEGER: 1, BOOLEAN: 1, ARRAY: 1, OBJECT: 1 };
  var SCHED = { SILENT: 1, WHEN_IDLE: 1, INTERRUPT: 1 };
  // a deep copy Gemini Live takes: UPPERCASE types and only the keys it knows (an unknown key could refuse her whole setup)
  function schema(s, path) {
    if (!s || typeof s !== "object" || isArr(s)) throw new Error(path + ": not a schema");
    var t = str(s.type).toUpperCase(), o = { type: t }, k;
    if (!TYPES[t]) throw new Error(path + ": bad type " + str(s.type));
    if (s.description != null) o.description = str(s.description);
    if (s.nullable != null) o.nullable = !!s.nullable;
    if (s.enum != null) {
      if (t !== "STRING" || !isArr(s.enum) || !s.enum.length) throw new Error(path + ": enum only as a list of strings");
      o.enum = s.enum.map(str);
    }
    if (t === "NUMBER" || t === "INTEGER") {
      if (num(s.minimum) != null) o.minimum = num(s.minimum);
      if (num(s.maximum) != null) o.maximum = num(s.maximum);
    }
    if (t === "OBJECT") {
      var props = s.properties == null ? {} : s.properties, out = {};
      if (typeof props !== "object" || isArr(props)) throw new Error(path + ": bad properties");
      for (k in props) if (props.hasOwnProperty(k)) out[k] = schema(props[k], path + "." + k);
      o.properties = out;
      if (s.required != null) {
        if (!isArr(s.required)) throw new Error(path + ": bad required");
        for (var i = 0; i < s.required.length; i++) if (!out.hasOwnProperty(s.required[i])) throw new Error(path + ": required " + str(s.required[i]) + " is not a property");
        if (s.required.length) o.required = s.required.map(str);
      }
    }
    if (t === "ARRAY") {
      if (!s.items) throw new Error(path + ": ARRAY needs items");
      o.items = schema(s.items, path + "[]");
      if (num(s.minItems) != null) o.minItems = num(s.minItems);
      if (num(s.maxItems) != null) o.maxItems = num(s.maxItems);
    }
    return o;
  }
  function normDecl(decl) {
    if (!decl || typeof decl !== "object") throw new Error("no declaration");
    var name = str(decl.name);
    if (!NAME_RE.test(name)) throw new Error("bad tool name " + name);
    if (BUILTIN.indexOf(name) >= 0) throw new Error(name + " is one of her own tools");
    var desc = str(decl.description).trim();
    if (!desc) throw new Error(name + ": no description");
    var d = { name: name, description: desc };
    if (decl.parameters != null) {
      d.parameters = schema(decl.parameters, name);
      if (d.parameters.type !== "OBJECT") throw new Error(name + ": parameters must be an OBJECT");
    }
    return d;
  }
  function theirNames() {   // the tools voice-tablet.js / voice-core.js declare right now
    var m = {}, i, l;
    try {
      l = W.FaridaTablet && W.FaridaTablet.TABLET_TOOLS;
      if (isArr(l)) for (i = 0; i < l.length; i++) if (l[i] && l[i].name) m[l[i].name] = 1;
    } catch (e) {}
    try {
      var V = W.FaridaVoice, D = V && V.DIAL_TOOLS && V.DIAL_TOOLS[0];
      l = D && D.functionDeclarations;
      if (isArr(l)) for (i = 0; i < l.length; i++) if (l[i] && l[i].name) m[l[i].name] = 1;
    } catch (e2) {}
    return m;
  }
  /** tool(decl, handler, opts): a voice tool of a part. handler(args, info) -> result | Promise of one; result =
   *  {result: "<Arabic for her>", scheduling?: "SILENT" | "WHEN_IDLE" | "INTERRUPT"} or a string. opts.house = it reaches
   *  the house (office mode gates it). The same name again replaces it. -> true, or false when refused (see errors). */
  P.tool = function (decl, handler, opts) {
    try {
      if (typeof handler !== "function") throw new Error("no handler");
      var d = normDecl(decl), house = !!(opts && opts.house), hi = P.houseTools.indexOf(d.name);
      if (!tools.hasOwnProperty(d.name)) toolOrder.push(d.name);
      tools[d.name] = { decl: d, fn: handler, house: house };
      if (house && hi < 0) P.houseTools.push(d.name);
      if (!house && hi >= 4) P.houseTools.splice(hi, 1);   // registered again without house (the first four stay)
      return true;
    } catch (e) { err(e, "tool " + str(decl && decl.name)); return false; }
  };
  /** extra: a part's tool goes away */
  P.untool = function (name) {
    if (!tools.hasOwnProperty(name)) return false;
    delete tools[name];
    toolOrder.splice(toolOrder.indexOf(name), 1);
    var hi = P.houseTools.indexOf(name);
    if (hi >= 4) P.houseTools.splice(hi, 1);
    return true;
  };
  P.has = function (name) { return typeof name === "string" && tools.hasOwnProperty(name) && !theirNames()[name]; };
  /** the declarations, for voice-tablet.js tools() (copies; her own tools win a name clash) */
  P.decls = function () {
    var own = theirNames(), out = [];
    for (var i = 0; i < toolOrder.length; i++) {
      var t = tools[toolOrder[i]];
      if (!t) continue;
      if (own[t.decl.name]) {
        if (!clash[t.decl.name]) { clash[t.decl.name] = 1; err(new Error(t.decl.name + " clashes with one of her own tools"), "decls"); }
        continue;
      }
      out.push(JSON.parse(JSON.stringify(t.decl)));
    }
    return out;
  };
  P.isHouse = function (name) { return P.houseTools.indexOf(name) >= 0; };   // extra

  function normResult(v) {
    if (typeof v === "string") return { result: v || "ok" };
    if (v && typeof v === "object") {
      var r;
      if (v.result != null && v.result !== "") r = { result: str(v.result) };
      else {
        var j = "";
        try { j = JSON.stringify(v); } catch (e) { j = ""; }
        r = { result: j && j !== "{}" ? j.slice(0, 2000) : "ok" };
      }
      var s = str(v.scheduling).toUpperCase();
      if (SCHED[s]) r.scheduling = s;
      return r;
    }
    if (typeof v === "number" || typeof v === "boolean") return { result: String(v) };
    return { result: "ok" };
  }
  function normBlock(v) {
    if (typeof v === "string") return { result: v };
    var r = { result: v.result != null && v.result !== "" ? str(v.result) : BLOCKED }, s = str(v.scheduling).toUpperCase();
    if (SCHED[s]) r.scheduling = s;
    return r;
  }
  /** run(fc): null when fc.name is not a plug tool; else a Promise of the result (never refused): check(fc) first, the
   *  handler then, 6 s at most; a failure or a timeout -> FAIL for her, and err() */
  P.run = function (fc) {
    if (!fc || !P.has(fc.name)) return null;
    var t = tools[fc.name];
    return new Promise(function (resolve) {
      var done = false, to = null;
      var finish = function (r) { if (done) return; done = true; if (to) clearTimeout(to); resolve(r); };
      try {
        var blk = P.check(fc);
        if (blk) { finish(blk); return; }
        var args = fc.args && typeof fc.args === "object" ? fc.args : {};
        var info = { name: fc.name, id: fc.id, house: P.isHouse(fc.name), fc: fc };
        to = setTimeout(function () {
          err(new Error("no answer in " + P.toolMs + " ms"), "tool " + fc.name);
          finish({ result: FAIL });
        }, P.toolMs);
        var r = t.fn(args, info);
        if (r && typeof r.then === "function") {
          r.then(function (v) { finish(normResult(v)); }, function (e) { err(e, "tool " + fc.name); finish({ result: FAIL }); });
        } else finish(normResult(r));
      } catch (e) { err(e, "tool " + fc.name); finish({ result: FAIL }); }
    });
  };
  /** guard(fn): fn(fc, info) -> null (allow) or a result (block: a string or {result, scheduling}); returns a remover */
  P.guard = function (fn) {
    if (typeof fn !== "function") return function () {};
    guards.push(fn);
    return function () { var i = guards.indexOf(fn); if (i >= 0) guards.splice(i, 1); };
  };
  /** check(fc): for ANY tool name (talk.js asks before its own tools too) -> null, or the first guard's block.
   *  info = {name, args, house (a house tool), plug (a part's tool)}. A throwing guard is skipped. */
  P.check = function (fc) {
    if (!fc || typeof fc.name !== "string") return null;
    var info = { name: fc.name, args: fc.args && typeof fc.args === "object" ? fc.args : {}, house: P.isHouse(fc.name), plug: P.has(fc.name) };
    var l = guards.slice();
    for (var i = 0; i < l.length; i++) {
      var r;
      try { r = l[i](fc, info); } catch (e) { err(e, "guard"); continue; }
      if (r == null || r === false || r === true || r === "") continue;
      if (typeof r === "string" || typeof r === "object") return normBlock(r);
    }
    return null;
  };

  // ---------------------------------------------------------------- screens (G1)
  var screens = {}, screenOrder = [], shown = "", holdT = null, tookFace = false;
  var SNAME = /^[a-z][a-z0-9_]{1,31}$/;
  function fromXY(v) {
    if (!isArr(v) || v.length < 2 || num(v[0]) == null || num(v[1]) == null) return [0, -0.8];   // from above, by default
    return [Math.max(-1, Math.min(1, num(v[0]))), Math.max(-1, Math.min(1, num(v[1])))];
  }
  function holdMs(v) { var n = num(v); return n == null || n <= 0 ? 30000 : Math.max(1000, Math.min(600000, n)); }
  function fnOr(f) { return typeof f === "function" ? f : null; }
  function host() { var d = doc(); return d ? d.getElementById("app") || d.body : null; }
  function place(s) {
    var h = host();
    if (h && s.el.parentNode !== h) h.appendChild(s.el);
    return !!h;
  }
  function prep(s) {
    var el = s.el, d = doc();
    el.classList.add("page");
    el.classList.add("plugscreen");
    el.setAttribute("data-screen", s.name);
    if (!el.id) el.id = "screen-" + s.name;
    if (d && !el.querySelector(".eyespot")) {   // where her eyes sit on it (app.js placeFace), top centre unless the part says
      var sp = d.createElement("div");
      sp.className = "eyespot plugspot";
      el.insertBefore(sp, el.firstChild);
    }
    if (shown !== s.name) { el.classList.remove("on"); el.setAttribute("aria-hidden", "true"); }
    css();
    if (!place(s)) ui(function () { if (screens[s.name] === s) place(s); });
  }
  /** screen(name, spec): a part's full-screen gadget page. spec = {el, from: [x, y] in -1..1, hold (ms, default 30000),
   *  onShow(), onHide(), label (extra: Egyptian words for the show_screen description)}. -> true / false */
  P.screen = function (name, spec) {
    try {
      name = str(name);
      if (!SNAME.test(name) || RESERVED[name]) throw new Error("bad screen name " + name);
      if (!spec || typeof spec !== "object") throw new Error(name + ": no spec");
      var el = spec.el;
      if (!el || el.nodeType !== 1 || !el.classList) throw new Error(name + ": spec.el must be an element");
      var old = screens[name];
      if (old && old.el !== el) { if (shown === name) P.hideScreen(); detach(old.el); }
      var s = { name: name, el: el, from: fromXY(spec.from), hold: holdMs(spec.hold), onShow: fnOr(spec.onShow), onHide: fnOr(spec.onHide),
        label: str(spec.label).trim() };
      if (!old) screenOrder.push(name);
      screens[name] = s;
      prep(s);
      return true;
    } catch (e) { err(e, "screen " + str(name)); return false; }
  };
  P.screens = function () { return screenOrder.filter(function (n) { return !!screens[n]; }); };
  P.screenSpec = function (name) { return typeof name === "string" && screens.hasOwnProperty(name) ? screens[name] : null; };
  P.shown = function () { return shown; };   // extra: the plug screen on now, "" = none
  function hideOne(name) {
    var s = screens[name];
    if (shown === name) shown = "";
    if (!s) return;
    s.el.classList.remove("on");
    s.el.setAttribute("aria-hidden", "true");
    if (s.onHide) { try { s.onHide(); } catch (e) { err(e, "screen " + name + " onHide"); } }
    emit("screen", { name: name, on: false });
  }
  function appUI() { var U = W.FaridaUI; return U && typeof U.show === "function" && !U.stub ? U : null; }
  /** the plain fallback without app.js: her eyes go onto the screen's eye spot and back, the way app.js placeFace() does */
  var tookEyes = false;
  function eyesOnto(s) {
    var d = doc(), box = d && d.getElementById("faceBox"), F = W.Face;
    if (!box || !F || F.stub || typeof F.metrics !== "function") return;
    try {
      if (!s) {
        if (!tookEyes) return;
        tookEyes = false;
        box.style.transform = "translate(0px, 0px) scale(1)";
        F.full = true;
        return;
      }
      var spot = s.el.querySelector(".eyespot"), r = spot && spot.getBoundingClientRect(), m = F.metrics();
      if (!r || !r.width || !r.height || !m || !m.w || !m.h) return;
      var k = Math.min(r.width / m.w, r.height / m.h), tx = r.left + r.width / 2 - m.cx * k, ty = r.top + r.height / 2 - m.cy * k;
      F.full = false;
      box.style.transform = "translate(" + tx.toFixed(1) + "px, " + ty.toFixed(1) + "px) scale(" + k.toFixed(4) + ")";
      tookEyes = true;
    } catch (e) { err(e, "eyes"); }
  }
  function showNow(s, opts, byUi) {
    var name = s.name;
    if (shown && shown !== name) hideOne(shown);
    var again = shown === name;
    shown = name;
    place(s);
    s.el.classList.add("on");
    s.el.setAttribute("aria-hidden", "false");
    clearTimeout(holdT);
    holdT = null;
    if (!byUi) {
      var b = doc() && doc().body;
      if (b && b.classList.contains("face")) { b.classList.remove("face"); tookFace = true; }
      if (!appUI()) eyesOnto(s);
      var hold = opts && num(opts.hold) != null ? holdMs(opts.hold) : s.hold;
      holdT = setTimeout(function () { if (shown === name) P.hideScreen(); }, hold);
    }
    if (!again) {
      if (s.onShow) { try { s.onShow(); } catch (e) { err(e, "screen " + name + " onShow"); } }
      emit("screen", { name: name, on: true });
    }
    return true;
  }
  var fetching = "";   // the screen app.js is fetching for showScreen() now (its go() then calls showScreen(name, {ui: true}))
  /** showScreen(name, opts): the screen on. With app.js (after its hook) her eyes fetch it (FaridaUI.show(name) → go() →
   *  showScreen(name, {ui: true}), which turns only the page on and calls onShow). Without app.js (tests), or with an
   *  app.js that doesn't know plug screens yet, a plain fallback: her face page goes, her eyes go onto the screen's spot,
   *  and the screen goes back by itself after its hold (opts.hold overrides). -> true, or false for an unknown name */
  P.showScreen = function (name, opts) {
    var s = P.screenSpec(name);
    if (!s) return false;
    var byUi = !!(opts && opts.ui), U = appUI();
    if (byUi || !U || fetching === name) return showNow(s, opts, byUi);
    fetching = name;
    var r;
    try { r = U.show(name, opts && num(opts.hold) != null ? { hold: holdMs(opts.hold) } : undefined); } catch (e) { err(e, "showScreen"); r = false; }
    var after = function (ok) {
      if (fetching === name) fetching = "";
      if (ok || screens[name] !== s) return;
      err(new Error("app.js doesn't know plug screens (no INTEGRATION hook): plain fallback"), "showScreen");
      showNow(s, opts, false);
    };
    Promise.resolve(r).then(after, function (e) { err(e, "showScreen"); after(false); });
    return true;
  };
  /** hideScreen(opts): the plug screen off, her face back (through app.js when it shows the screen). app.js's go() calls
   *  it with {ui: true}: only the page off and onHide. -> the name it hid, "" when none */
  P.hideScreen = function (opts) {
    var name = shown, byUi = !!(opts && opts.ui), U = appUI();
    clearTimeout(holdT);
    holdT = null;
    if (!name) return "";
    if (!byUi && U) {
      var m = "";
      try { m = U.mode; } catch (e) { m = ""; }
      if (m === name) {   // app.js shows it: her way back (its go("face") calls hideScreen({ui: true}))
        try { U.show("face"); return name; } catch (e2) { err(e2, "hideScreen"); }
      }
    }
    hideOne(name);
    if (!byUi) eyesOnto(null);
    if (tookFace) {
      tookFace = false;
      var b = doc() && doc().body;
      if (b && !byUi) b.classList.add("face");
    }
    return name;
  };
  /** extra: any screen by name, hers (clock, weather, cameras, face, through app.js) or a part's -> Promise of true / false */
  P.show = function (name, opts) {
    if (P.screenSpec(name)) return Promise.resolve(P.showScreen(name, opts));
    var U = appUI();
    if (!U) return Promise.resolve(false);
    var r;
    try { r = U.show(name, opts); } catch (e) { err(e, "show"); r = false; }
    return Promise.resolve(r).then(function (ok) { return !!ok; }, function (e) { err(e, "show"); return false; });
  };
  /** extra: back to her face from whatever shows (a plug screen or one of hers) */
  P.hide = function () {
    if (shown) return !!P.hideScreen();
    var U = appUI();
    try { if (U && U.mode && U.mode !== "face") { U.show("face"); return true; } } catch (e) { err(e, "hide"); }
    return false;
  };
  /** extra: the plug screens in words for show_screen's description, e.g. «وكمان: المؤقت (timer)، الصلاة (prayer).» */
  P.screensText = function () {
    var l = P.screens().map(function (n) { var s = screens[n]; return s.label ? s.label + " (" + n + ")" : n; });
    return l.length ? "وكمان: " + l.join("، ") + "." : "";
  };
  /** extra: voice-tablet.js's show_screen declaration with the plug screens in its enum and description (a copy) */
  P.screenDecl = function (d) {
    var names = P.screens();
    if (!d || !names.length) return d;
    try {
      var c = JSON.parse(JSON.stringify(d)), pr = c.parameters && c.parameters.properties, f = pr && (pr.name || pr.what);
      if (f && isArr(f.enum)) for (var i = 0; i < names.length; i++) if (f.enum.indexOf(names[i]) < 0) f.enum.push(names[i]);
      c.description = str(c.description) + " " + P.screensText();
      return c;
    } catch (e) { err(e, "screenDecl"); return d; }
  };

  // ---------------------------------------------------------------- context line (G4)
  var ctx = {}, ctxSeq = 0;
  /** context(key, fn, order): fn() -> a short Egyptian fact or "" (lower order first); fn = null removes the key */
  P.context = function (key, fn, order) {
    if (typeof key !== "string" || !key) return false;
    if (fn == null) { delete ctx[key]; return true; }
    if (typeof fn !== "function") return false;
    var o = num(order);
    ctx[key] = { key: key, fn: fn, order: o == null ? 50 : o, seq: ctx[key] ? ctx[key].seq : ++ctxSeq };
    return true;
  };
  /** extra: the facts in order, each trimmed (a throwing provider is skipped) */
  P.contextFacts = function () {
    var l = [], k, out = [];
    for (k in ctx) if (ctx.hasOwnProperty(k)) l.push(ctx[k]);
    l.sort(function (a, b) { return a.order - b.order || a.seq - b.seq; });
    for (var i = 0; i < l.length; i++) {
      var v;
      try { v = l[i].fn(); } catch (e) { err(e, "context " + l[i].key); continue; }
      if (v == null || v === false) continue;
      v = str(v).replace(/\s+/g, " ").replace(/[\s.،,؛;]+$/, "").trim();
      if (v) out.push(v.slice(0, 300));
    }
    return out;
  };
  P.contextLine = function () {
    var f = P.contextFacts();
    return f.length ? "\n\n(دلوقتي: " + f.join("، ") + ". دي معلومة ليكي مش كلام تقوليه)" : "";
  };
  var DAYS = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  function dayPart(h) {
    return h === 0 ? "بالليل" : h < 4 ? "بعد نص الليل" : h < 6 ? "الفجر" : h < 12 ? "الصبح" : h < 15 ? "الضهر" : h < 17 ? "العصر" : h < 20 ? "المسا" : "بالليل";
  }
  /** extra: «الأحد ٢٠ ديسمبر ٢٠٢٦، الساعة ٢:٣٥ الضهر» (the tablet's local time) */
  function timeText(when) {
    var d = toDate(when) || now(), h = d.getHours();
    return DAYS[d.getDay()] + " " + digits(d.getDate()) + " " + MONTHS[d.getMonth()] + " " + digits(d.getFullYear()) +
      "، الساعة " + digits((h % 12 || 12) + ":" + pad2(d.getMinutes())) + " " + dayPart(h);
  }
  P.timeText = timeText;
  // Dec 22: asked «الساعة كام؟» she read the digits in her own way («اتنين خمسة وتلاتين»): the line has it as it's said here
  var HOUR_SAY = ["اتناشر", "واحدة", "اتنين", "تلاتة", "أربعة", "خمسة", "ستة", "سبعة", "تمانية", "تسعة", "عشرة", "حداشر"];
  var MIN_SAY = ["", " وخمسة", " وعشرة", " وربع", " وتلت", " ونص إلا خمسة", " ونص", " ونص وخمسة", " إلا تلت", " إلا ربع", " إلا عشرة", " إلا خمسة"];
  /** extra: «اتنين ونص وخمسة الضهر» (to the nearest 5 minutes, the way it's said) */
  function timeSay(when) {
    var d = toDate(when) || now(), n = Math.round((d.getHours() * 60 + d.getMinutes()) / 5) % 288, q = n % 12, h = (Math.floor(n / 12) + (q > 7 ? 1 : 0)) % 24;
    return HOUR_SAY[h % 12] + MIN_SAY[q] + (d.getMinutes() === 0 ? " بالظبط" : "") + " " + dayPart(h);
  }
  P.timeSay = timeSay;

  // ---------------------------------------------------------------- say later (G3)
  var memQ = null;   // when localStorage can't be used
  function loadQ() {
    var ls = store(), raw = null, q;
    if (ls) { try { raw = ls.getItem(LATER_KEY); } catch (e) { raw = memQ; } } else raw = memQ;
    try { q = raw ? JSON.parse(raw) : []; } catch (e2) { q = []; }
    if (!isArr(q)) q = [];
    var t = now().getTime();
    return q.filter(function (x) { return x && typeof x.k === "string" && typeof x.t === "string" && +x.exp > t; });
  }
  function saveQ(q) {
    var s = q.length ? JSON.stringify(q) : null, ls = store();
    memQ = s;
    if (!ls) return;
    try { if (s) ls.setItem(LATER_KEY, s); else ls.removeItem(LATER_KEY); } catch (e) { err(e, "later"); }
  }
  /** later(key, text, ttlMs): for his next «فريدة»; the same key replaces; 12 h by default; 8 at most (oldest out) */
  P.later = function (key, text, ttlMs) {
    try {
      key = str(key).slice(0, 40);
      if (!key) return false;
      text = str(text).trim();
      var q = loadQ().filter(function (x) { return x.k !== key; });
      if (!text) { saveQ(q); return false; }
      var ttl = num(ttlMs);
      ttl = ttl == null || ttl <= 0 ? LATER_TTL : Math.min(ttl, 30 * 86400000);
      var t = now().getTime();
      q.push({ k: key, t: text.slice(0, 500), at: t, exp: t + ttl });
      while (q.length > LATER_MAX) q.shift();
      saveQ(q);
      return true;
    } catch (e) { err(e, "later"); return false; }
  };
  P.takeLater = function () { var q = loadQ(); saveQ([]); return q.map(function (x) { return x.t; }); };
  /** peekLater() -> the texts; extra: peekLater(true) -> [{k, t, at, exp}] */
  P.peekLater = function (full) {
    return loadQ().map(function (x) { return full ? { k: x.k, t: x.t, at: x.at, exp: x.exp } : x.t; });
  };
  /** dropLater(key); extra: dropLater(key, at) drops it only if it is still that very item */
  P.dropLater = function (key, at) {
    var q = loadQ(), n = q.filter(function (x) { return !(x.k === key && (at == null || x.at === at)); });
    saveQ(n);
    return n.length < q.length;
  };
  /** extra (talk.js open()): the queue as the first turn's hint, without taking it yet: done() takes exactly what the
   *  hint held once the talk is really open (a talk that failed to open loses nothing) */
  P.laterHint = function (skip) {   // skip: keys that stay where they are (build 86: her build's news waits for a plain hello, talk.js newsLine)
    var q = loadQ().filter(function (x) { return !(skip && skip.indexOf(x.k) >= 0); });
    return {
      n: q.length,
      text: q.length ? "\n\n(حاجات مستنياكي تقوليهاله، قوليها في أول ردك بخفة لو لسه تنفع، من غير ما تقولي إنها كانت مستنية:)\n" +
        q.map(function (x) { return x.t; }).join("\n") : "",
      done: function () { for (var i = 0; i < q.length; i++) P.dropLater(q[i].k, q[i].at); }
    };
  };
  /** say(text): inside a talk opened by her name it goes to her now (FaridaPlug.sayHook, mapped by talk.js); otherwise it
   *  waits for his next «فريدة» (later(key || "say")). Never opens a session. -> true when handed to her now.
   *  extra: say(text, key) keeps one waiting text per key (several parts don't replace each other's "say"). */
  P.say = function (text, key) {
    text = str(text).trim();
    if (!text) return false;
    if (!P.silent() && P.open()) {
      try {
        var h = P.sayHook;
        if (typeof h === "function") { if (h(text, key) !== false) return true; }
        else {
          var S = W.Talk && W.Talk.S;
          if (S && S.live && typeof S.live.sayWhenFree === "function") { S.live.sayWhenFree(text, key ? "plug-" + key : undefined); return true; }
        }
      } catch (e) { err(e, "say"); }
    }
    P.later(key || "say", text);
    return false;
  };

  // ---------------------------------------------------------------- card
  var SPARKLE = "M208,144a15.78,15.78,0,0,1-10.42,14.94L146,178l-19,51.62a15.92,15.92,0,0,1-29.88,0L78,178l-51.62-19a15.92,15.92,0,0,1,0-29.88L78,110l19-51.62a15.92,15.92,0,0,1,29.88,0L146,110l51.62,19A15.78,15.78,0,0,1,208,144ZM152,48h16V64a8,8,0,0,0,16,0V48h16a8,8,0,0,0,0-16H184V16a8,8,0,0,0-16,0V32H152a8,8,0,0,0,0,16Zm88,32h-8V72a8,8,0,0,0-16,0v8h-8a8,8,0,0,0,0,16h8v8a8,8,0,0,0,16,0V96h8a8,8,0,0,0,0-16Z";
  function wrapSvg(inner) { return '<svg viewBox="0 0 256 256" aria-hidden="true">' + inner + "</svg>"; }
  /** an <svg> string, a Phosphor <path …/>, a name in window.PH (icons.js), or path data; else a sparkle (Phosphor fill) */
  function iconSvg(icon) {
    var s = typeof icon === "string" ? icon.trim() : "";
    if (/^<svg[\s>]/i.test(s)) return s;
    if (/^<(path|g|circle|rect|polygon|ellipse)\b/i.test(s)) return wrapSvg(s);
    if (s && W.PH && typeof W.PH[s] === "string") return wrapSvg(W.PH[s]);
    if (/^[Mm][\d\s.,-]/.test(s)) return wrapSvg('<path d="' + s.replace(/["<>]/g, "") + '"/>');
    return wrapSvg('<path d="' + SPARKLE + '"/>');
  }
  var cardEl = null, cardT = null;
  /** card({icon, title, lines, ms, tap}): one card at a time, top centre (never over #ver / #mins / #status / #note; on
   *  her full face above her eyes, on a page under its eye spot); a newer card replaces the older one at once. Transient:
   *  ms 8000 by default, 1.5 s to 60 s (0 or none = the default). A title and up to 4 lines (2 rows each). A tap closes it
   *  and calls tap() (not when it was a double tap: that one is her «silent»). -> the element, or null without a page */
  P.card = function (o) {
    try {
      var d = doc();
      if (!d || !d.body) return null;
      o = o || {};
      css();
      P.closeCard(true);
      var el = d.createElement("div");
      el.className = "plugcard";
      el.setAttribute("dir", "rtl");
      el.setAttribute("role", "status");
      var ic = d.createElement("div");
      ic.className = "pcic";
      ic.innerHTML = iconSvg(o.icon);
      el.appendChild(ic);
      var tx = d.createElement("div");
      tx.className = "pctx";
      if (o.title != null && o.title !== "") {
        var t = d.createElement("div");
        t.className = "pct";
        t.textContent = str(o.title);
        tx.appendChild(t);
      }
      var lines = isArr(o.lines) ? o.lines : o.lines != null ? [o.lines] : [], shownN = 0;
      for (var i = 0; i < lines.length && shownN < 4; i++) {
        if (lines[i] == null || lines[i] === "") continue;
        var l = d.createElement("div");
        l.className = "pcl";
        l.textContent = str(lines[i]);
        tx.appendChild(l);
        shownN++;
      }
      el.appendChild(tx);
      var tap = typeof o.tap === "function" ? o.tap : null, waiting = false;
      el.addEventListener("click", function (e) {
        e.stopPropagation();
        if (waiting) return;
        waiting = true;
        setTimeout(function () {   // a double tap anywhere = silent on/off (shush.js): then it was not for the card
          waiting = false;
          if (W.Shush && typeof W.Shush.doubleSoon === "function" && W.Shush.doubleSoon()) return;
          if (cardEl === el) P.closeCard();
          if (tap) { try { tap(); } catch (x) { err(x, "card tap"); } }
        }, 380);
      });
      d.body.appendChild(el);
      cardEl = el;
      void el.offsetWidth;   // the fade-in starts from the hidden state
      el.classList.add("on");
      var ms = num(o.ms);
      ms = ms == null || ms <= 0 ? 8000 : Math.max(1500, Math.min(60000, ms));
      cardT = setTimeout(function () { if (cardEl === el) P.closeCard(); }, ms);
      return el;
    } catch (e) { err(e, "card"); return null; }
  };
  /** extra: the card away (now = without the fade) */
  P.closeCard = function (at) {
    var el = cardEl;
    cardEl = null;
    clearTimeout(cardT);
    cardT = null;
    if (!el) return false;
    if (at === true) { detach(el); return true; }
    el.classList.remove("on");
    setTimeout(function () { detach(el); }, 450);
    return true;
  };

  // its looks (style.css's dark and cyan; no flex gap / inset / aspect-ratio: Chrome 61). Her full face: the card sits in
  // the band above her eyes (they start at ~26vh); any page (clock, weather, a part's screen): under the eye spot (≤ 13.4vh)
  var CSS = [
    ".plugcard{position:fixed;left:50%;top:3vh;z-index:9;box-sizing:border-box;max-width:56vw;min-width:26vw;max-height:46vh;",
    "overflow:hidden;display:flex;flex-direction:row;align-items:center;direction:rtl;text-align:right;padding:2.2vh 3vh;",
    "border-radius:3vh;background:radial-gradient(circle at 80% 30%,#20403e,#0b1514 72%);border:1px solid rgba(60,242,230,.25);",
    "box-shadow:0 0 5vh rgba(60,242,230,.28),0 1.2vh 4vh rgba(0,0,0,.6);color:#ededed;font-family:Manrope,system-ui,sans-serif;",
    "opacity:0;pointer-events:none;transform:translateX(-50%) translateY(-2vh) scale(.96);",
    "transition:opacity .35s cubic-bezier(.22,1,.36,1),transform .45s cubic-bezier(.22,1,.36,1)}",
    "body:not(.face) .plugcard{top:15vh}",
    ".plugcard.on{opacity:1;pointer-events:auto;transform:translateX(-50%)}",
    ".plugcard .pcic{flex:none;width:8vh;height:8vh;margin-left:2.6vh}",
    ".plugcard .pcic svg{display:block;width:100%;height:100%;fill:#3cf2e6;filter:drop-shadow(0 0 1.2vh rgba(60,242,230,.55))}",
    ".plugcard .pctx{flex:1 1 auto;min-width:0}",
    ".plugcard .pct{font:700 4.2vh/1.25 Manrope,system-ui,sans-serif;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".plugcard .pcl{font:500 3vh/1.4 Manrope,system-ui,sans-serif;color:#9fd9d4;margin-top:.5vh;word-wrap:break-word;",
    "overflow-wrap:break-word;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}",
    ".plugscreen{background:#000;direction:rtl;color:#ededed;font-family:Manrope,system-ui,sans-serif;overflow:hidden}",
    ".plugscreen .plugspot{position:absolute;left:50%;top:2.4vh;margin-left:-17vh}"
  ].join("");
  function css() {
    var d = doc();
    if (!d || d.getElementById("plugStyle")) return;
    var st = d.createElement("style");
    st.id = "plugStyle";
    st.textContent = CSS;
    (d.head || d.documentElement).appendChild(st);
  }

  // ---------------------------------------------------------------- update detection
  function detectUpdate() {
    var v = P.ver(), ls = store();
    if (!v || !ls) return null;
    var prev = 0;
    try { prev = num(ls.getItem(VER_KEY)) || 0; } catch (e) { return null; }
    if (prev === v) return null;
    var ran = prev > 0;
    for (var i = 0; !ran && i < EARLIER.length; i++) { try { if (ls.getItem(EARLIER[i]) != null) ran = true; } catch (e2) {} }
    if (!ran) { try { ls.setItem(VER_KEY, String(v)); } catch (e3) {} return null; }   // a fresh install: nothing to tell
    return { from: prev, to: v };   // from 0 = a build before plug.js
  }

  // ---------------------------------------------------------------- start
  try {
    P.context("time", function () { return timeText(now()) + " («" + timeSay(now()) + "»)"; }, 0);
    P.context("version", function () { var v = P.ver(); return v ? "رقم نسختك «الإصدار " + v + "»، لو اتسألتي عليه" : ""; }, 96);   // (Dec 30, 10:09 she told him «134» while he had 160: her number is known, never guessed)
    var prevFeed = W.onNativeFeed;   // Java's push of the native feed (INTEGRATION.md)
    W.onNativeFeed = function (o) {
      if (typeof prevFeed === "function") { try { prevFeed(o); } catch (e) { err(e, "onNativeFeed"); } }
      emit("native", o);
    };
    P.updated = detectUpdate();
    if (P.updated) {
      var up = P.updated;
      ui(function () {
        defer(function () {   // after every part's script ran and added its listener
          var ls = store();
          try { if (ls) ls.setItem(VER_KEY, String(up.to)); } catch (e) { err(e, "plugVer"); }
          emit("update", up);
        });
      });
    }
    ui(function () { css(); firstPull = setTimeout(function () { firstPull = null; pollNative(true); }, 1500); });
    P.start();
  } catch (e) { err(e, "load"); }
})();
