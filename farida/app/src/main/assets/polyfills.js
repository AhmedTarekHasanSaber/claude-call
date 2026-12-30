// Farida build 8 (Dec 20): small stand-ins for what an OLD Android WebView lacks (Huawei EMUI 10 ships one that
// Google Play never updates on a tablet without Google services). Written in plain ES5 so it parses everywhere; each
// one is added only when missing, so a newer WebView keeps its own. Her own code avoids these where it can; this file
// is the safety net for the vendor and shared files (live.js / voice-core.js come from the phone app).
(function () {
  "use strict";
  var G = typeof globalThis !== "undefined" ? globalThis : typeof self !== "undefined" ? self : window;
  if (typeof G.globalThis === "undefined") G.globalThis = G;
  function def(o, name, fn) {
    if (!o || o[name]) return;
    try { Object.defineProperty(o, name, { value: fn, writable: true, configurable: true }); } catch (e) { o[name] = fn; }
  }
  def(Array.prototype, "at", function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return i < 0 || i >= this.length ? undefined : this[i]; });
  def(String.prototype, "at", function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return i < 0 || i >= this.length ? undefined : this.charAt(i); });
  def(Array.prototype, "flat", function (d) {
    d = d === undefined ? 1 : Math.trunc(d) || 0; var out = [];
    (function go(a, k) { for (var i = 0; i < a.length; i++) { if (!(i in a)) continue; if (Array.isArray(a[i]) && k > 0) go(a[i], k - 1); else out.push(a[i]); } })(this, d);
    return out;
  });
  def(Array.prototype, "flatMap", function (f, t) { return Array.prototype.map.call(this, f, t).flat(1); });
  def(Array.prototype, "findLast", function (f, t) { for (var i = this.length - 1; i >= 0; i--) if (f.call(t, this[i], i, this)) return this[i]; return undefined; });
  def(Array.prototype, "findLastIndex", function (f, t) { for (var i = this.length - 1; i >= 0; i--) if (f.call(t, this[i], i, this)) return i; return -1; });
  def(String.prototype, "replaceAll", function (a, b) {
    if (a instanceof RegExp) { if (!a.global) throw new TypeError("replaceAll needs a global RegExp"); return this.replace(a, b); }
    return this.split(String(a)).join(typeof b === "function" ? b(String(a)) : String(b));
  });
  def(String.prototype, "trimStart", String.prototype.trimLeft || function () { return this.replace(/^\s+/, ""); });
  def(String.prototype, "trimEnd", String.prototype.trimRight || function () { return this.replace(/\s+$/, ""); });
  def(Object, "fromEntries", function (it) { var o = {}; Array.from(it).forEach(function (kv) { o[kv[0]] = kv[1]; }); return o; });
  def(Object, "hasOwn", function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); });
  if (typeof Promise !== "undefined") {
    def(Promise.prototype, "finally", function (f) {
      var P = this.constructor || Promise;
      return this.then(function (v) { return P.resolve(f()).then(function () { return v; }); },
        function (e) { return P.resolve(f()).then(function () { throw e; }); });
    });
    def(Promise, "allSettled", function (list) {
      return Promise.all(Array.from(list).map(function (p) {
        return Promise.resolve(p).then(function (v) { return { status: "fulfilled", value: v }; }, function (e) { return { status: "rejected", reason: e }; });
      }));
    });
    def(Promise, "any", function (list) {
      var a = Array.from(list);
      return new Promise(function (ok, no) {
        var left = a.length, errs = []; if (!left) no(new Error("All promises were rejected"));
        a.forEach(function (p, i) { Promise.resolve(p).then(ok, function (e) { errs[i] = e; if (--left === 0) { var x = new Error("All promises were rejected"); x.errors = errs; no(x); } }); });
      });
    });
  }
  if (typeof G.queueMicrotask !== "function") G.queueMicrotask = function (f) { Promise.resolve().then(f).catch(function (e) { setTimeout(function () { throw e; }); }); };
  if (typeof G.structuredClone !== "function") G.structuredClone = function (v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); };
  if (typeof G.AbortSignal !== "undefined" && typeof G.AbortController !== "undefined" && !G.AbortSignal.timeout) {
    G.AbortSignal.timeout = function (ms) { var c = new AbortController(); setTimeout(function () { c.abort(); }, ms); return c.signal; };
  }
  var cr = G.crypto;
  if (cr && cr.getRandomValues && !cr.randomUUID) {
    try {
      cr.randomUUID = function () {
        var b = new Uint8Array(16); cr.getRandomValues(b); b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
        var h = []; for (var i = 0; i < 16; i++) h.push((b[i] + 256).toString(16).slice(1));
        return h.slice(0, 4).join("") + "-" + h.slice(4, 6).join("") + "-" + h.slice(6, 8).join("") + "-" + h.slice(8, 10).join("") + "-" + h.slice(10).join("");
      };
    } catch (e) {}
  }
  // requestAnimationFrame/performance.now exist since long before her minimum (Android 7); requestIdleCallback doesn't everywhere
  if (typeof G.requestIdleCallback !== "function") G.requestIdleCallback = function (f) { return setTimeout(function () { f({ didTimeout: false, timeRemaining: function () { return 8; } }); }, 30); };
  if (typeof G.cancelIdleCallback !== "function") G.cancelIdleCallback = function (h) { clearTimeout(h); };
})();

// build 22.5 (Dec 21, «لما ادوس علي زرار الباور و اقفل الشاشه المفروض تنام لحد مافتح الشاشه تاني»): his power press =
// she sleeps for real (MainActivity.offNow → onScreen(0 / 1)): her ears, eyes and talk stop until the screen is on again
// build 84 (Dec 23, «نزل plex علي التابلت»): the same while another app is in front of her (Away.java → onAway("plex"), "" = she is back):
// not a sound over a film, nothing heard, no eyes. FaridaScreen.off / .away = which of the two; .on(f) = f(awake), .app(f) = f(the app or "")
// build 85 (Dec 23, «تعرف اني فاجتماع، متعملش اي صوت تحت اي سبب»): and in a meeting (.meet; meet.js says when, by .meeting(true / false)). Who
// listens to .app hears "meet" then, for it is what is in front of her: the mic and the camera close for real, the way they do under a film
(function () {
  var N = window.FaridaNative, off = false, away = "", meet = false;
  try { off = !!(N && N.screenOn && !N.screenOn()); } catch (e) {}
  try { away = N && N.away ? String(N.away() || "") : ""; } catch (e) {}
  try { meet = !!(N && N.meetState && (JSON.parse(String(N.meetState() || "{}")) || {}).on); } catch (e) {}   // the page loaded again in the middle of one: nothing of hers opens first
  var late = false;   // (build 165: covered while the page was still loading: a part that comes after hears it too, or her mic stayed open)
  var subs = [], apps = [], front = away || (meet ? "meet" : "");
  window.FaridaAsleep = off || !!away || meet;
  var S = window.FaridaScreen = { on: function (f) { subs.push(f); }, app: function (f) { apps.push(f); if (late && front) setTimeout(function () { if (front) try { f(front); } catch (e) {} }, 0); }, n: 0, at: 0, off: off, away: away, meet: meet };
  function tell(list, v) { for (var i = 0; i < list.length; i++) { try { list[i](v); } catch (e) {} } }
  function gate() {
    var was = window.FaridaAsleep;
    S.off = off; S.away = away; S.meet = meet; window.FaridaAsleep = off || !!away || meet;
    if (was === window.FaridaAsleep) return;
    S.n++; S.at = Date.now();
    tell(subs, !window.FaridaAsleep);
  }
  /** what is in front of her: an app, else the meeting. It is told before she sleeps, and after she is awake again */
  function cover() {
    var f = away || (meet ? "meet" : ""); S.away = away; S.meet = meet;
    if (f === front) { gate(); return; }
    front = f;
    if (f) tell(apps, f);
    gate();
    if (!f) tell(apps, "");
  }
  window.onScreen = function (on) { off = !on; gate(); };
  window.onAway = function (id) { id = String(id || ""); if (id === away) return; away = id; late = document.readyState === "loading" || late; cover(); };
  S.meeting = function (on) { on = !!on; if (on === meet) return; meet = on; cover(); };
})();
