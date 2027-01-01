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
  var KEY = "faridaMind", QKEY = "faridaMindQ", SYNC_MS = 5 * 60000, Q_MAX = 6, AR = "٠١٢٣٤٥٦٧٨٩",
    MON = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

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
      var l = [], f = Core.facts(notes, m, gone || []), H = W.FaridaHis;
      if (H && !H.alone()) f = H.clean(f);   // build 141: his facts of the network aren't read with somebody else there
      if (f.length) l.push("حاجات تعرفيها عن " + name + ": " + f.slice(-25).join("؛ "));
      if (m && arr(m.bond).length) l.push("إزاي إنتي مع " + name + " (اتعلمتيها من كلامكم): " + arr(m.bond).join("؛ "));
      if (m && arr(m.ask).length) l.push("حاجة ممكن تسأليه عنها لو جت في وقتها: " + arr(m.ask).join("؛ "));
      var r = Core.rel(m, now); if (r) l.push(r + "، فكلّميه على قد العِشرة دي");
      return l;
    },
    /** build 124 (Dec 26, «سجل عيد ميلاد كل شخص عشان تعرف لما عيد ميلاده يقرب و تعرف سنه كام سنه فتكلمه باسلوب مناسب»): "2017-03-05" (or "03-05": the year
     *  isn't known) on this day → {age, days to the next one (0 = today), turns: the age it makes}; null = no date */
    bday: function (d, now) {
      var x = /^(?:(\d{4})-)?(\d\d)-(\d\d)$/.exec(str(d)); if (!x) return null;
      var t = new Date(now), y0 = t.getFullYear(), at = Date.UTC(y0, t.getMonth(), t.getDate()), y = +x[1] || 0;
      var on = function (yy) { var v = new Date(Date.UTC(yy, x[2] - 1, +x[3])); return v.getTime(); };   // (29 February: the 1st of March in another year)
      var yn = on(y0) < at ? y0 + 1 : y0, days = Math.round((on(yn) - at) / 86400000), turns = y ? yn - y : null;
      return { age: y ? (days ? turns - 1 : turns) : null, days: days, turns: turns, on: +x[3] + " " + MON[x[2] - 1] };
    },
    years: function (n) { return n === 1 ? "سنة" : n === 2 ? "سنتين" : n >= 3 && n <= 10 ? n + " سنين" : n + " سنة"; },
    after: function (n) { return n === 0 ? "النهارده" : n === 1 ? "بكرة" : n === 2 ? "بعد يومين" : n <= 10 ? "بعد " + n + " أيام" : "بعد " + n + " يوم"; },
    /** how one talks with somebody of that age ("" = as with any grown-up) */
    style: function (age, g) {
      if (age == null) return ""; var a = g === 1 ? "كلّميها " : "كلّميه ", h = g === 1 ? "ها" : "ه";
      return age <= 3 ? a + "بكلمتين تلاتة سهلين وبأصوات ولعب، ومن غير أسئلة صعبة" : age <= 6 ? a + "بجمل قصيرة وكلمات سهلة ولعب وتشجيع، ومن غير كلام كبار" :
        age <= 9 ? a + "زي صاحبت" + h + ": هزار وفوازير فيها تفكير ومعلومة حلوة، من غير دلع البيبيهات" : age <= 12 ? a + "كحد فاهم: رأي" + h + " مهم، هزار أذكى ومعلومات أكتر، من غير كلام أطفال" :
        age <= 17 ? a + "باحترام وهزار خفيف، ماتعامليه" + (g === 1 ? "اش كعيلة" : "وش كعيل") + " ولا توعظي" + h : "";
    },
    /** the line about one person's age and day, for her talk with them */
    ageLine: function (name, d, g, now) {
      var b = Core.bday(d, now); if (!b) return ""; var w = [], f = g === 1, s = Core.style(b.age, g);
      if (b.age != null) w.push(name + (b.age ? (f ? " عندها " : " عنده ") + Core.years(b.age) : f ? " لسه ماكمّلتش سنة" : " لسه ماكمّلش سنة"));
      if (!b.days) w.push("والنهارده عيد ميلاد" + (f ? "ها" : "ه") + (b.turns ? "، " + (f ? "كمّلت " : "كمّل ") + Core.years(b.turns) : "") + "! هنّي" + (f ? "ها" : "ه") + " بفرحة أول ما تتكلموا");
      else if (b.days <= 14) w.push("وعيد ميلاد" + (f ? "ها " : "ه ") + Core.after(b.days) + (b.turns ? " و" + (f ? "هتكمل " : "هيكمل ") + Core.years(b.turns) : ""));
      return (w.length ? (b.age == null && w.length ? name + " " : "") + w.join("، ") : "") + (s ? (w.length ? ". " : "") + s : "");
    },
    /** the days she knows, the nearest first, for whoever asks her («عيد ميلاد مين قرب؟») */
    days: function (bd, name, now) {
      var l = []; for (var k in bd || {}) if (bd.hasOwnProperty(k)) { var n = name(k), b = n && Core.bday(bd[k], now); if (b) l.push({ n: n, id: k, b: b }); }
      return l.sort(function (x, y) { return x.b.days - y.b.days; }).slice(0, 12);
    },
    dayText: function (x) { return x.n + " يوم " + x.b.on + " (" + Core.after(x.b.days) + (x.b.turns ? (x.g === 1 ? "، تكمل " : "، يكمل ") + Core.years(x.b.turns) : "") + ")"; },
    /** her personality and the house, for her prompt */
    note: function (mind) {
      var s = arr(mind && mind.self), h = arr(mind && mind.house), out = "", H = W.FaridaHis;
      if (H) { s = H.clean(s); h = H.clean(h); }   // build 141: nothing of the network in her setup (his.js)
      if (s.length) out += "\n\n(شخصيتك اللي اتكونت من كلامك مع الناس هنا، دي إنتي فعلاً: " + s.join("؛ ") + ")";
      if (h.length) out += "\n\n(حاجات تعرفيها عن البيت وأهله، معلومة ليكي مش كلام تقوليه: " + h.join("؛ ") + ")";
      // Dec 22 («لازم تقرا كل محادثه باستمرار … لتحسين رد المودل»): what the review of each talk taught her (the NAS)
      var ls = arr(mind && mind.lessons);
      if (ls.length) out += "\n\n(دروس اتعلمتيها من مراجعة كلامك اللي فات، اتبعيها من غير ما تقوليها: " + ls.join("؛ ") + ")";
      return out;
    },
    /** build 129: everybody she knows, by name, for his car: nobody is «in front» there (≤ 6000 letters, him first) */
    folk: function (m, now) {
      var N = (m && m.names) || {}, out = [], n = 0;
      for (var k in N) if (N.hasOwnProperty(k) && N[k] && N[k][0]) {
        var p = (m.people || {})[k], f = arr(p && p.facts), g = m.kids && m.kids[k] && m.kids[k][1], a = Core.ageLine(N[k][0], m.bd && m.bd[k], g, now);
        var t = N[k][0] + (N[k][1] === "owner" ? " (صاحب البيت، وهو اللي سايق غالبًا)" : "") + ": " + [a].concat(f, N[k][1] === "owner" ? arr(p && p.bond) : []).filter(Boolean).join("؛ "); if (!a && !f.length) continue;
        if (n + t.length > 6000) break; n += t.length; out.push(t);
      }
      var d = Core.days(m && m.bd, function (id) { return N[id] ? N[id][0] : ""; }, now); d.forEach(function (x) { x.g = m.kids && m.kids[x.id] ? m.kids[x.id][1] : null; });
      return (out.length ? "\n\n(ناسك اللي تعرفيهم، معلومة ليكي مش كلام تقوليه من نفسك: " + out.join(" / ") + ")" : "") + (d.length ? "\n\n(أعياد الميلاد اللي تعرفيها: " + d.map(Core.dayText).join("؛ ") + ")" : "");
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

  var CAR = !!(W.FaridaCar && W.FaridaCar.on);   // build 129: in his car she reads it (with the names: the box knows no faces) and keeps it in RAM only. Since Dec 29 («full access . read and write») her talks there go into it too; what the house couldn't take waits on the box till it does
  var S = { mind: null, at: 0, err: "", q: [], sent: 0, failed: 0, gone: 0 };
  function ls() { try { return W.localStorage || null; } catch (e) { return null; } }
  function load() {
    var l = ls(); if (!l) return;
    if (CAR) { try { l.removeItem(KEY); } catch (e0) {} } else try { S.mind = JSON.parse(l.getItem(KEY) || "null"); } catch (e) { S.mind = null; }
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
    clearTimeout(sync.t); sync.t = setTimeout(sync, CAR ? (S.at ? 30 : 1) * 60000 : SYNC_MS);
    var done = function () {};
    return flush().then(function () {
      return fetch("nas/farida/mind.json", { cache: "no-store" });
    }).then(function (r) {
      if (!r.ok) throw new Error("NAS " + r.status);
      return r.json();
    }).then(function (m) {
      if (!m || typeof m !== "object" || typeof m.people !== "object") throw new Error("bad");
      S.mind = m; S.at = Date.now(); S.err = "";
      var l = CAR ? null : ls(); if (l) try { l.setItem(KEY, JSON.stringify(m)); } catch (e) {}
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
      if (+t.t0 > 0) o.t0 = Math.round(+t.t0 / 1000);   // Jan 1, 2027: when it began: six talks of his car came together when the house answered again, all with that minute
      if (arr(t.log).length) o.log = arr(t.log).slice(0, 240).map(function (x) { return str(x).slice(0, 60); });   // Dec 22: when each thing happened (codes, never a word)
      post("farida/talk", o).then(function () { S.sent++; clearTimeout(sync.t); sync.t = setTimeout(sync, 4 * 60000); },
        function () { S.failed++; queue("farida/talk", o); });
      return true;
    },
    /** car-tools.js, build 156: one thing kept / forgotten at once from his car; the house finds whose it is. → what the house said, or null: it waits here till the house answers */
    car: function (what, fact, about) { var o = {}; o[what] = { fact: str(fact), about: str(about) }; return post("farida/mind", o).then(function (r) { clearTimeout(sync.t); sync.t = setTimeout(sync, 3000); return r || {}; }, function (e) { if (e && e.code >= 400 && e.code < 500 && e.code !== 403) throw e; queue("farida/mind", o); return null; }); },
    /** her remember / forget tools (faces.js): also into her memory on the NAS */
    remember: function (pid, fact) { if (!CAR && pid && fact) post("farida/mind", { add: { pid: pid, fact: str(fact) } }).then(null, function () { queue("farida/mind", { add: { pid: pid, fact: str(fact) } }); }); },
    forget: function (pid, fact) { if (!CAR && pid && fact) post("farida/mind", { forget: { pid: pid, fact: str(fact) } }).then(null, function () { queue("farida/mind", { forget: { pid: pid, fact: str(fact) } }); }); },
    /** talk.js: keep what her ears hear now for her memory? (at home, not at night, not silent) */
    keepHeard: function () { return !CAR && Core.keep({ home: !away(), silent: !!(W.Shush && W.Shush.silent), night: night() }); },
    /** pals.js: a child of the house? (mind.json `kids`: the NAS knows it from his own words about each person) → null or {g: 1 a girl | 0 a boy | null nobody said} */
    kid: function (pid) { var k = S.mind && S.mind.kids && S.mind.kids[pid]; return k && k[0] ? { g: k[1] === 1 ? 1 : k[1] === 0 ? 0 : null, nick: this.nick(pid), kg: k[2] === 1 || k[2] === 2 ? k[2] : 0, big: k[2] === 3 || (!(k[2] === 1 || k[2] === 2) && this.bigAge(pid)) ? 1 : 0 } : null; },
    /** build 126: her birthday says 10 or more (and a KG year wasn't told): a big one too */
    bigAge: function (pid) { try { var b = this.bday(pid); return !!(b && b.age != null && b.age >= 10); } catch (e) { return false; } },   // (kg: her school year, build 100)
    /** voices.js: 1 a child | 0 a grown-up | null nobody said (build 100) */
    child: function (pid) { var k = S.mind && S.mind.kids && S.mind.kids[pid]; return k && (k[0] === 1 || k[0] === 0) ? k[0] : null; },
    /** build 124: the date of birth he told ("" = nobody said), and the days of the others that are near */
    bd: function (pid) { return away() ? "" : str(S.mind && S.mind.bd && S.mind.bd[pid]); },
    bday: function (pid) { return Core.bday(this.bd(pid), Date.now()); },
    days: function () {
      var l = []; if (away()) return []; try { l = arr(W.Faces && W.Faces.people); } catch (e) {}
      return Core.days(S.mind && S.mind.bd, function (id) { for (var i = 0; i < l.length; i++) if (l[i] && l[i].id === id && !l[i].unk) return str(l[i].role === "owner" && W.Faces.nameOf ? W.Faces.nameOf(id) : l[i].name); return ""; }, Date.now());
    },
    /** what he hears from her without asking, once a day: a week, three days, one day before, and the day itself */
    soon: function () { return this.days().filter(function (x) { return [0, 1, 3, 7].indexOf(x.b.days) >= 0; }); },
    /** what he calls them for love (mind.json `nicks`, build 82), "" = nobody said */
    nick: function (pid) { var n = S.mind && S.mind.nicks && S.mind.nicks[pid]; return n ? str(n).slice(0, 24) : ""; },
    /** kid.js: on a person's own phone the house's memory is hers alone: who she is (asked by kid.js alone; null while nobody said) */
    mine: function () { var N = S.mind && S.mind.names, k = N ? Object.keys(N) : []; return k.length === 1 && str(N[k[0]] && N[k[0]][0]) ? { n: str(N[k[0]][0]), nick: this.nick(k[0]), g: this.girl(k[0]) } : null; },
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
      var l = Core.about(name, p.notes || [], m, Core.gone(S.mind, p.id), Date.now()), a = Core.ageLine(name, this.bd(p.id), this.girl(p.id), Date.now());
      return a ? [a].concat(l) : l;
    },
    /** talk.js: her personality and the house for her prompt (at work: her personality only) */
    note: function () { var m = S.mind; if (!m) return ""; if (CAR) return Core.note(m) + Core.folk(m, Date.now()); if (away()) return Core.note({ self: m.self }); var me = this, d = this.days(); d.forEach(function (x) { x.g = me.girl(x.id); });
      return Core.note(m) + (d.length ? "\n\n(أعياد الميلاد اللي تعرفيها، قوليها بس لو حد سأل أو صاحبها قدامك: " + d.map(Core.dayText).join("؛ ") + ")" : ""); },
    /** her heartbeat: facts she knows (all people), the house, herself, talks waiting, last read (s) */
    status: function () {
      var m = S.mind || {}, n = 0, p = m.people || {};
      for (var k in p) if (p.hasOwnProperty(k)) n += arr(p[k].facts).length;
      return { f: n, h: arr(m.house).length, s: arr(m.self).length, q: S.q.length, ago: S.at ? Math.round((Date.now() - S.at) / 1000) : -1, err: S.err };
    }
  };
  try { load(); } catch (e) {}
  setTimeout(function () { try { sync(); } catch (e) {} }, CAR ? 3000 : 20000);
})();
