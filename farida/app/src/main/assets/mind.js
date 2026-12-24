// mind.js: «فريدة»'s memory (build 20; he said Dec 20 «ليه فريده مش بتفتكر حاجه عني ولا بتسمعني عشان تغذي البروفايل بتاعي
// بمعلومات اكتر عني ولا بتستغل كلامي معاها انها تطور شخصيتها بالاشخاص و بكل فرد بتكلمه ؟ طور الجزء ده كويس»).
// Her memory used to be only her `remember` tool, which the voice model almost never called. Now what she hears and says
// goes to the NAS: every finished talk (talk.js → Mind.talked → farida/talk: his words, hers, who was in front, home or
// work) and, at home, what her ears wrote down around her (talk.js earsCheck sends keep + who; not at work, not at night,
// not while «شششش» holds her). The NAS turns it into memory (a digest) and she reads it back here
// (nas/farida/mind.json every 5 min, kept on the tablet for when the NAS is out of reach): facts about each person, how
// she is with each one (bond), things to ask them next time, how long they've known each other, the house's facts, and
// her own personality growing. faces.js puts what she knows about whoever is in front into her talk (Mind.about); talk.js
// puts her personality and the house in her prompt (Mind.note). Her remember / forget tools reach the NAS through here
// too, and a fact he removes on his phone is dropped from her own notes (gone). No sound is kept anywhere; names and
// words never go to a log (counts only). Plain ES5 core (MindCore) for the node test; loading never throws.
(function () {
  "use strict";
  var W = typeof window !== "undefined" ? window : globalThis;
  var KEY = "faridaMind", QKEY = "faridaMindQ", SYNC_MS = 5 * 60000, Q_MAX = 6, AR = "٠١٢٣٤٥٦٧٨٩";

  function str(v) { return v == null ? "" : String(v); }
  function arr(a) { return Object.prototype.toString.call(a) === "[object Array]" ? a : []; }
  function digits(s) { return str(s).replace(/[0-9]/g, function (d) { return AR[+d]; }); }

  var Core = {
    norm: function (t) {
      return str(t).replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
        .replace(/[«»"'.,!?؟،:;()\-]/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
    },
    /** the same fact in other words (one inside the other, or most words shared) */
    same: function (a, b) {
      var x = Core.norm(a), y = Core.norm(b);
      if (!x || !y) return false;
      if (x === y || x.indexOf(y) >= 0 || y.indexOf(x) >= 0) return true;
      var A = x.split(" ").filter(function (w) { return w.length > 1; }), B = y.split(" ").filter(function (w) { return w.length > 1; });
      if (A.length < 3 || B.length < 3) return false;
      var n = 0; for (var i = 0; i < A.length; i++) if (B.indexOf(A[i]) >= 0) n++;
      return n / Math.min(A.length, B.length) >= 0.75;
    },
    /** her own notes + what the NAS learned, without repeats and without what he removed (newest last) */
    facts: function (notes, m, gone) {
      var out = [], all = arr(m && m.facts).concat(arr(notes));
      for (var i = 0; i < all.length; i++) {
        var f = str(all[i]).trim(); if (!f) continue;
        var dup = false; for (var j = 0; j < out.length; j++) if (Core.same(out[j], f)) { dup = true; break; }
        for (var k = 0; !dup && k < gone.length; k++) if (Core.same(gone[k], f)) dup = true;
        if (!dup) out.push(f);
      }
      return out;
    },
    /** «إنتوا اتكلمتوا ١٢ مرة (حوالي ٤٠ دقيقة) من أول ٣ أيام» */
    rel: function (m, now) {
      if (!m || !(m.talks > 0)) return "";
      var days = m.first ? Math.floor((now / 1000 - m.first) / 86400) : 0;
      var since = days < 1 ? "من النهارده" : days === 1 ? "من امبارح" : days < 11 ? "من " + digits(days) + " أيام" : "من " + digits(days) + " يوم";
      var mins = Math.round(m.mins || 0);
      return "إنتوا اتكلمتوا " + (m.talks === 1 ? "مرة واحدة" : digits(m.talks) + " مرة") + (mins >= 2 ? " (حوالي " + digits(mins) + " دقيقة)" : "") + " " + since;
    },
    /** what she knows about one person in front: lines for her talk (faces.js context) */
    about: function (name, notes, m, gone, now) {
      var l = [], f = Core.facts(notes, m, gone || []);
      if (f.length) l.push("حاجات تعرفيها عن " + name + ": " + f.slice(-25).join("؛ "));
      if (m && arr(m.bond).length) l.push("إزاي إنتي مع " + name + " (اتعلمتيها من كلامكم): " + arr(m.bond).join("؛ "));
      if (m && arr(m.ask).length) l.push("حاجة ممكن تسأليه عنها لو جت في وقتها: " + arr(m.ask).join("؛ "));
      var r = Core.rel(m, now); if (r) l.push(r + "، فكلّميه على قد العِشرة دي");
      return l;
    },
    /** her personality and the house, for her prompt */
    note: function (mind) {
      var s = arr(mind && mind.self), h = arr(mind && mind.house), out = "";
      if (s.length) out += "\n\n(شخصيتك اللي اتكونت من كلامك مع الناس هنا، دي إنتي فعلاً: " + s.join("؛ ") + ")";
      if (h.length) out += "\n\n(حاجات تعرفيها عن البيت وأهله، معلومة ليكي مش كلام تقوليه: " + h.join("؛ ") + ")";
      // Dec 22 («لازم تقرا كل محادثه باستمرار … لتحسين رد المودل»): what the review of each talk taught her (the NAS)
      var ls = arr(mind && mind.lessons);
      if (ls.length) out += "\n\n(دروس اتعلمتيها من مراجعة كلامك اللي فات، اتبعيها من غير ما تقوليها: " + ls.join("؛ ") + ")";
      return out;
    },
    /** keep what her ears hear right now for her memory? at home only, not at night (0-7), not while silent */
    keep: function (o) { return !!(o && o.home && !o.silent && !o.night); },
    /** the transcript of a talk: a chunk of words joins the line before it (same speaker, < 4 s), else a new line */
    addLine: function (tr, r, t, now) {
      t = str(t); if (!t.trim()) return tr;
      var last = tr[tr.length - 1];
      if (last && last.r === r && now - last.at < 4000) { last.t = (last.t + t).replace(/\s+/g, " "); last.at = now; }
      else tr.push({ r: r, t: t.replace(/\s+/g, " ").replace(/^\s+/, ""), at: now });   // the chunks carry their own spaces
      while (tr.length > 240) tr.shift();
      return tr;
    },
    gone: function (mind, pid) {
      var g = arr(mind && mind.gone), out = [];
      for (var i = 0; i < g.length; i++) if (g[i] && g[i].pid === pid && g[i].t) out.push(g[i].t);
      return out;
    }
  };
  W.MindCore = Core;
  if (typeof document === "undefined") return;

  var S = { mind: null, at: 0, err: "", q: [], sent: 0, failed: 0, gone: 0 };
  function ls() { try { return W.localStorage || null; } catch (e) { return null; } }
  function load() {
    var l = ls(); if (!l) return;
    try { S.mind = JSON.parse(l.getItem(KEY) || "null"); } catch (e) { S.mind = null; }
    try { S.q = arr(JSON.parse(l.getItem(QKEY) || "[]")); } catch (e2) { S.q = []; }
  }
  function saveQ() { var l = ls(); if (l) try { l.setItem(QKEY, JSON.stringify(S.q)); } catch (e) {} }
  function post(path, obj) {
    var T = W.Talk;
    if (T && T.nasPost) return T.nasPost(path, obj, 20000);
    return Promise.reject(new Error("no bridge"));
  }
  /** what waits (a talk the NAS didn't take, a remember / forget): sent again at the next sync */
  function queue(path, obj) {
    S.q.push({ p: path, o: obj, at: Date.now() });
    while (S.q.length > Q_MAX || JSON.stringify(S.q).length > 200000) S.q.shift();
    saveQ();
  }
  function flush() {
    if (!S.q.length) return Promise.resolve();
    var it = S.q[0];
    return post(it.p, it.o).then(function () { S.q.shift(); saveQ(); S.sent++; return flush(); },
      function (e) { if (e && e.code >= 400 && e.code < 500 && e.code !== 403) { S.q.shift(); saveQ(); } });
  }
  function sync() {
    clearTimeout(sync.t); sync.t = setTimeout(sync, SYNC_MS);
    var done = function () {};
    return flush().then(function () {
      return fetch("nas/farida/mind.json", { cache: "no-store" });
    }).then(function (r) {
      if (!r.ok) throw new Error("NAS " + r.status);
      return r.json();
    }).then(function (m) {
      if (!m || typeof m !== "object" || typeof m.people !== "object") throw new Error("bad");
      S.mind = m; S.at = Date.now(); S.err = "";
      var l = ls(); if (l) try { l.setItem(KEY, JSON.stringify(m)); } catch (e) {}
      dropGone(m);
    }).then(done, function (e) { S.err = str(e && e.message).slice(0, 60); });
  }
  /** a fact he removed on his phone: off her own notes too */
  function dropGone(m) {
    var F = W.Faces; if (!F || !F.dropNote) return;
    var g = arr(m.gone);
    for (var i = 0; i < g.length; i++) if (g[i] && g[i].pid && g[i].t) { try { if (F.dropNote(g[i].pid, g[i].t)) S.gone++; } catch (e) {} }
  }
  function night() {   // before 7 in the morning she doesn't keep what she hears (the tests force ?day / ?night like talk.js)
    var q = W.location ? W.location.search : "";
    if (/[?&]night\b/.test(q)) return true; if (/[?&]day\b/.test(q)) return false;
    var h = new Date().getHours(); return h < 7;
  }
  function away() { try { return !!(W.Office && W.Office.away && W.Office.away()); } catch (e) { return false; } }

  var Mind = W.Mind = {
    Core: Core, S: S,
    sync: sync,
    /** talk.js: a talk ended (she was awake): its transcript to the NAS (queued when the NAS can't take it now) */
    talked: function (t) {
      if (!t || (!arr(t.lines).some(function (x) { return x.r === "he"; }) && !arr(t.log).length)) return false;   // (Dec 23: no word of his written down: its times still go, for the reader of the talks)
      var o = { lines: arr(t.lines).map(function (x) { var l = { r: x.r, t: str(x.t).trim().slice(0, 600) }; if (x.r === "he" && x.w && x.w !== "?") l.w = str(x.w).slice(0, 40); return l; }).filter(function (x) { return x.t; }), who: arr(t.who).slice(0, 6),
        place: t.place === "office" ? "office" : "home", mins: Math.round((+t.mins || 0) * 10) / 10 };
      if (arr(t.log).length) o.log = arr(t.log).slice(0, 240).map(function (x) { return str(x).slice(0, 60); });   // Dec 22: when each thing happened (codes, never a word)
      post("farida/talk", o).then(function () { S.sent++; clearTimeout(sync.t); sync.t = setTimeout(sync, 4 * 60000); },
        function () { S.failed++; queue("farida/talk", o); });
      return true;
    },
    /** her remember / forget tools (faces.js): also into her memory on the NAS */
    remember: function (pid, fact) { if (pid && fact) post("farida/mind", { add: { pid: pid, fact: str(fact) } }).then(null, function () { queue("farida/mind", { add: { pid: pid, fact: str(fact) } }); }); },
    forget: function (pid, fact) { if (pid && fact) post("farida/mind", { forget: { pid: pid, fact: str(fact) } }).then(null, function () { queue("farida/mind", { forget: { pid: pid, fact: str(fact) } }); }); },
    /** talk.js: keep what her ears hear now for her memory? (at home, not at night, not silent) */
    keepHeard: function () { return Core.keep({ home: !away(), silent: !!(W.Shush && W.Shush.silent), night: night() }); },
    /** pals.js: a child of the house? (mind.json `kids`: the NAS knows it from his own words about each person) → null or {g: 1 a girl | 0 a boy | null nobody said} */
    kid: function (pid) { var k = S.mind && S.mind.kids && S.mind.kids[pid]; return k && k[0] ? { g: k[1] === 1 ? 1 : k[1] === 0 ? 0 : null, nick: this.nick(pid), kg: k[2] === 1 || k[2] === 2 ? k[2] : 0 } : null; },   // (kg: her school year, build 100)
    /** voices.js: 1 a child | 0 a grown-up | null nobody said (build 100) */
    child: function (pid) { var k = S.mind && S.mind.kids && S.mind.kids[pid]; return k && (k[0] === 1 || k[0] === 0) ? k[0] : null; },
    /** what he calls them for love (mind.json `nicks`, build 82), "" = nobody said */
    nick: function (pid) { var n = S.mind && S.mind.nicks && S.mind.nicks[pid]; return n ? str(n).slice(0, 24) : ""; },
    /** faces.js: a girl / a woman? 1 | 0 | null: nobody said */
    girl: function (pid) { var k = S.mind && S.mind.kids && S.mind.kids[pid]; return k && (k[1] === 1 || k[1] === 0) ? k[1] : null; },
    /** what the last talks left her to ask this one («عملت إيه في التمرين؟») */
    asks: function (pid) { var m = S.mind && S.mind.people && S.mind.people[pid]; return arr(m && m.ask).map(str).filter(Boolean); },
    /** the people she knows in front now (their ids) */
    whoIds: function () { try { return W.Faces && W.Faces.presentIds ? W.Faces.presentIds() : []; } catch (e) { return []; } },
    place: function () { return away() ? "office" : "home"; },
    /** faces.js: what she knows about one person, in lines */
    about: function (p, name) {
      var m = S.mind && S.mind.people && S.mind.people[p.id];
      return Core.about(name, p.notes || [], m, Core.gone(S.mind, p.id), Date.now());
    },
    /** talk.js: her personality and the house for her prompt (at work: her personality only) */
    note: function () { var m = S.mind; if (!m) return ""; return Core.note(away() ? { self: m.self } : m); },
    /** her heartbeat: facts she knows (all people), the house, herself, talks waiting, last read (s) */
    status: function () {
      var m = S.mind || {}, n = 0, p = m.people || {};
      for (var k in p) if (p.hasOwnProperty(k)) n += arr(p[k].facts).length;
      return { f: n, h: arr(m.house).length, s: arr(m.self).length, q: S.q.length, ago: S.at ? Math.round((Date.now() - S.at) / 1000) : -1, err: S.err };
    }
  };
  try { load(); } catch (e) {}
  setTimeout(function () { try { sync(); } catch (e) {} }, 20000);
})();
