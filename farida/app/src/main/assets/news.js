// news.js: his morning brief and bulletin (build 146). He said, Dec 28: «انا عايز فريدة اول ما تشوفني الصبح بعد ما اصحى من النوم تديني زي بريف سريع … ونشرة اخبار سريعة …
// مدتها مثلا 5 دقايق … وهي شغالة تعرض لي بعض الصور من الأخبار ديّة على الشاشة … تقعد تجهّز فيها هي بالليل لوحدها».
// The house makes it at night (home-agent/farida_news.py): the hello with the weather and what to wear, what happened at home, the news of Egypt and the world, each piece recorded in her
// own voice, with its picture. Here it is only played: no talk opens, no minutes are used, Google isn't asked.
//   by herself   once a day: his face seen after 3 hours without it, 5:00-14:00, at home (not before 6:00: it is still the house's night)
//   asked for    «قوليلي الأخبار»، «النشرة» (talk.js, or the tool news_bulletin), any time that day. «كفاية»، «اللي بعده»، «كمّلي»
//   she waits    her name or a talk, the cameras, an alarm, a prayer's calm minutes, another page: she stops where she is and goes on from that story by herself, ten minutes at most
//   it ends      a finger on ✕, «كفاية», a meeting. A finger on the page: wait / go on
//   what happened at home is said only when he is alone in front of her (his.js); nothing of it is kept on the tablet
(function (W) {
  "use strict";
  const D = W.document, P = W.FaridaPlug, KEY = "faridaNews", GAP = 2 * 3600000, FRESH = 40 * 60000, WAIT = 10 * 60000, FROM = 5, TO = 14, EVE = 17, LATE = 35 * 60000, IN = "cubic-bezier(.22,1,.36,1)";
  const KIND = { hello: ["sun", "#ffd28a", "صباح الخير"], eve: ["moon", "#b9b3ff", "مساء الخير"], house: ["house", "#a9c7ff", "البيت"], road: ["car-profile", "#7fd0ff", "الطريق"], eg: ["map-pin", "#7cc4ff", "مصر"], world: ["globe-hemisphere-west", "#97a4ff", "العالم"], money: ["chart-line-up", "#c9a6ff", "اقتصاد"],
    usd: ["currency-circle-dollar", "#8fd3a6", "الدولار"], ai: ["brain", "#62dcd6", "ذكاء اصطناعي"], aisec: ["shield-warning", "#ff9d8a", "اختراقات الذكاء الاصطناعي"], ea: ["tree-structure", "#e3b77c", "Enterprise Architecture"], tech: ["cpu", "#74bfe0", "تكنولوجيا"], sec: ["shield-warning", "#ffa3cf", "اختراقات وأمان"], bye: ["sun", "#ffd28a", "يومك جميل"] };
  /** to the house through the bridge (talk.js nasPost): the tablet's own screen can't send a page's POST itself (Dec 31, he said «زرار ال share مش شغال»: neither «share» nor a thumb had ever reached the house) → {code, b} */
  const post = async (p, o) => { try { return { code: 200, b: await W.Talk.nasPost(p, o, 12000) }; } catch (e) { return { code: (e && e.code) || 0, b: null }; } };
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms)), diag = (e, w) => { try { W.FaridaDiag.add("news", w + ": " + ((e && e.message) || e)); } catch (x) { /* fine */ } }, log = (t) => { try { console.log("[news] " + t); } catch (e) { /* fine */ } };
  let M = null, day = null, got = 0, asking = null, cur = null, over = null, el = null, box = {}, mine = false, no = "", calmAt = 0; const C = { plays: 0, whole: 0, waits: 0, miss: 0 }, kept = new Map();
  const mem = () => { if (!M) { try { M = JSON.parse(W.localStorage.getItem(KEY) || "{}") || {}; } catch (e) { M = {}; } } return M; };
  const save = () => { try { W.localStorage.setItem(KEY, JSON.stringify(mem())); } catch (e) { /* fine */ } };
  const now = () => N.clock(), date = (t) => { const d = new Date(t); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const talking = () => { const T = W.Talk; return !!(T && T.state && T.state !== "idle"); };
  const mode = () => { const U = W.FaridaUI; return (U && U.mode) || "face"; };
  const alone = () => { try { return !!(W.FaridaHis && W.FaridaHis.alone()); } catch (e) { return false; } };
  const home = () => { try { return !W.Office || !W.Office.place || W.Office.place() === "home"; } catch (e) { return false; } };
  /** a person's own phone (Dec 31): his switch «النشرة» there; only when asked for (never by itself in the morning), nothing of his: no name, no house, no thumbs, no share */
  const person = () => !!(W.FaridaKid && W.FaridaKid.on), shut = () => !!(W.FaridaKid && W.FaridaKid.shut && W.FaridaKid.shut("news"));
  /** why she can't be heard now ("" = she can): the same rules as her songs */
  function held() { let h = ""; try { h = W.FaridaSongs && W.FaridaSongs.held ? W.FaridaSongs.held() : ""; } catch (e) { h = ""; } if (h) return h; if (W.FaridaSongs && W.FaridaSongs.on) return "song"; if (W.FaridaGames && W.FaridaGames.busy) return "game";
    try { const s = W.Timers && !W.Timers.stub && W.Timers.state && W.Timers.state(); if (s && (s.board || s.on)) return "timer"; } catch (e) { /* fine */ } return ""; }

  // ---- what the house has for today
  async function load() {
    if (shut()) { no = "closed"; return false; }
    if (asking) return asking;
    asking = (async () => {
      const t = date(now()), ac = new AbortController(), k = setTimeout(() => ac.abort(), 9000);
      try { const r = await fetch("nas/farida/news.json" + (String(mem().told || "").startsWith(t) ? "?told=" + mem().told : ""), { cache: "no-store", signal: ac.signal }); if (!r.ok) throw new Error("NAS " + r.status); const v = await r.json(); got = now(); if (v && Array.isArray(v.items)) day = v; }
      catch (e) { no = "no house"; } finally { clearTimeout(k); asking = null; }
      if (Object.keys(mem().v || {}).length) tell(); if (ready() && !cur) for (const x of day.items.slice(0, 2)) for (const s of x.s) sound(s).catch(() => 0);
      return ready();
    })(); return asking;
  }
  /** which bulletin this is: the morning's, or (Dec 31) the evening's, for when he asks «إيه الأخبار؟» after five; `old` = it is evening and the house's evening one isn't here yet */
  const name = () => (day ? day.day + (day.ed ? "-eve" : "") : ""), evening = () => new Date(now()).getHours() >= EVE, old = () => evening() && !(day && day.ed && day.day === date(now()));
  const ready = () => !!(day && day.ready && day.day === date(now()) && day.items.length);
  function sound(k) {
    if (!/^[0-9a-f]{16}$/.test(k)) return Promise.reject(new Error("a wrong name")); const h = kept.get(k); if (h) return h;
    const p = (async () => { const r = await fetch("nas/farida/news/" + k + ".ogg", { cache: "no-store" }); if (!r.ok) throw new Error("sound " + r.status); return r.arrayBuffer(); })();
    kept.set(k, p); p.catch(() => kept.delete(k)); while (kept.size > 8) kept.delete(kept.keys().next().value); return p;
  }

  // ---- when: he is in front for the first time after his sleep
  /** he is in front now: was he away long enough to have slept? */
  function sight() {
    const t = now(), h = new Date(t).getHours(), m = mem(), k = date(t), gap = t - (m.last || 0);
    if (h >= FROM && h < TO && gap >= GAP && m.told !== k && m.want !== k) { m.want = k; m.wantAt = t; m.last = t; save(); } else if (gap > 60000) { m.last = t; save(); } else m.last = t;
  }
  const inFront = () => { try { return !!(P && P.lastSeen && now() - P.lastSeen("owner") < 15000); } catch (e) { return false; } };
  /** (morning.js asks) her bulletin is what comes now, not the silent card */
  function due() {
    if (person() || !inFront()) return false; sight(); const t = now(), h = new Date(t).getHours(), m = mem();
    return m.want === date(t) && t - (m.wantAt || 0) < FRESH && t - (m.failAt || 0) > 3 * 60000 && m.told !== m.want && h >= FROM && h < TO && ready() && home() && !(P.night && P.night());
  }
  function consider() {
    if (cur || !due()) return; const B = W.FaridaMorning; if (B && B.busy && B.busy()) return;   // (its sun rises first, then it calls go() itself)
    if (B && B.blocked ? B.blocked() : talking() || mode() !== "face") return; go("morning");
  }

  // ---- playing
  function open(me) { if (me.ctx) return me.ctx; const A = W.AudioContext || W.webkitAudioContext; me.ctx = new A(); me.gain = me.ctx.createGain(); me.gain.connect(me.ctx.destination); return me.ctx; }
  /** → true when it begins. why: "morning" | "voice" | "tool" */
  async function go(why) {
    if (cur) { if (cur.waits) resume(); return true; }
    no = shut() ? "closed" : held(); if (no) return false; if (!evening() && day && !day.ed && now() - got > 8 * 60000 && new Date(now()).getHours() < 11) await Promise.race([load(), sleep(2500)]);   // (the way to work is asked again at home every few minutes: what is read is the last)
    if (old()) await load(); if (old() && why !== "morning") { no = "the evening one is not ready"; return false; } if (!ready() && !(await load())) { no = no || "not ready"; return false; } if (cur) return true;
    const m = mem(), k = name(), back = m.told === k && m.at && m.at.day === k && now() - m.at.t < 20 * 60000 ? m.at.i : 0, me = cur = { l: day.items.filter((x) => !(x.road && now() - x.road.t * 1000 > LATE)), i: Math.min(back, day.items.length - 1), n: 0, why, waits: "", at: now(), miss: 0 };
    over = null; C.plays++; log("begins (" + why + ") at " + me.i); P && P.emit && P.emit("news", { on: true }); run(me); return true;
  }
  /** its first piece was heard to its end (or he ended it himself): that is his bulletin of today */
  function heard() { const m = mem(); if (!day || m.told === name()) return; m.told = name(); save(); fetch("nas/farida/news.json?told=" + name(), { cache: "no-store" }).catch(() => 0); }
  const live = (me, n) => cur === me && me.n === n && (me.deep ? me.deep.play : !me.waits);
  async function run(me) {
    const n = ++me.n; me.waits = ""; calmAt = 0; if (!(await page())) { if (live(me, n)) wait("screen"); return; }
    while (live(me, n) && me.i < me.l.length) {
      const x = me.l[me.i]; if (x.priv && !alone()) { if (!x.late) { x.late = 1; me.l.splice(me.i, 1); me.l.splice(-1, 0, x); } else me.i++; continue; }   // (what happened at home is his alone; not now: once more before the goodbye)
      let b; try { open(me); b = await Promise.all(x.s.map((s) => sound(s).then((a) => me.ctx.decodeAudioData(a.slice(0))))); } catch (e) { if (!live(me, n)) return; C.miss++; diag(e, "a sound"); if (!me.again) { me.again = 1; const o = me.l[me.i]; got = 0; await load(); if (!live(me, n)) return; const y = ready() && day.items.find((z) => z.k === o.k && z.pic === o.pic); if (y && y.s.join() !== o.s.join()) { me.l[me.i] = Object.assign({}, y, { late: o.late }); continue; } } if (++me.miss > 3) return stop("no sound"); me.i++; continue; }
      if (!live(me, n)) return; const least = x.priv && Array.isArray(x.prints) ? Math.ceil(x.prints.length / 6) * PAGE : 0, t0 = performance.now(), all = Math.max(least, b.reduce((s, q) => s + q.duration, 0)); draw(me, x, all); for (const y of me.l.slice(me.i + 1, me.i + 3)) { for (const s of y.s) sound(s).catch(() => 0); if (y.pic) new Image().src = pic(y); }
      const m = mem(); m.at = { day: name(), i: me.i, t: now() }; save();
      bar(me, all);
      for (const q of b) { if (!(await play(me, n, q))) return; await sleep(180); if (!live(me, n)) return; }
      while (performance.now() - t0 < least * 1000) { await sleep(200); if (!live(me, n)) return; }   // (every six of the prints have their time, also after she has told it)
      heard(); me.i++; await sleep(x.k === "hello" || x.k === "eve" || x.k === "house" ? 700 : 420);
    }
    if (live(me, n)) stop("whole");
  }
  function play(me, n, buf) {
    return new Promise((ok) => {
      const c = me.ctx; if (c.state === "suspended") c.resume().catch(() => 0); me.gain.gain.cancelScheduledValues(0); me.gain.gain.setValueAtTime(1, c.currentTime);
      const s = c.createBufferSource(); s.buffer = buf; s.connect(me.gain); me.src = s; let done = false; const end = (v) => { if (done) return; done = true; clearTimeout(t); ok(v && live(me, n)); }, t = setTimeout(() => { diag("a sound didn't end", "play"); end(true); }, buf.duration * 1000 + 6000);
      me.cut = () => end(false); s.onended = () => end(true); s.start();
    });
  }
  function quiet(me) { const s = me.src, c = me.ctx; me.src = null; if (s && c) { try { me.gain.gain.setTargetAtTime(0, c.currentTime, .05); s.onended = null; s.stop(c.currentTime + .25); } catch (e) { /* over already */ } } if (me.cut) me.cut(); }
  /** she stops where she is; the story begins again when she goes on */
  function wait(why) { const me = cur; if (me && me.deep) return dhold(why); if (!me || (me.waits && why !== "finger")) return; me.waits = why; me.waitAt = now(); me.n++; C.waits++; calmAt = 0; quiet(me); face(false); look(); log("waits: " + why); }
  function resume() { const me = cur; if (me && me.deep) return void dread(me); if (!me || !me.waits) return; const h = held(); if (h) { me.waits = h; me.waitAt = now(); return; } log("goes on"); run(me); look(); }
  /** the story on the screen (between two stories me.i is the coming one already) */
  const here = (me) => (me.di >= 0 ? me.di : me.i), shown = () => (cur ? cur.l[here(cur)] : null);
  function next() { const me = cur; if (!me) return false; return turn(me, here(me) + 1); }
  /** the one before (build 157, he said Dec 30: «خليني اعرف اعمل swipe يمين و شمال فالشاشه عشان اتنقل بين الاخبار»); at the first: that one again */
  function prev() { const me = cur; if (!me) return false; let i = here(me) - 1; while (i > 0 && me.l[i].priv && !alone()) i--; if (i < 0 || (me.l[i].priv && !alone())) i = here(me); return turn(me, i); }
  function turn(me, i) { if (me.deep) dshut(me); quiet(me); me.i = i; me.di = -1; if (me.i >= me.l.length) { stop("whole"); return true; } const h = held(); if (h) { me.n++; me.waits = h; me.waitAt = now(); } else run(me); look(); return true; }
  function stop(why) {
    const me = cur; if (!me) return; if (me.deep) dshut(me); if (/^(?:finger|said|whole)$/.test(why)) heard(); else { mem().failAt = now(); } cur = null; me.n++; quiet(me); over = { x: me.l[Math.min(me.i, me.l.length - 1)], t: now() }; if (why === "whole") C.whole++; const m = mem(); delete m.at; save(); kept.clear(); log("over: " + why);
    const c = me.ctx; if (c) setTimeout(() => { try { c.close(); } catch (e) { /* fine */ } }, 600); face(false);
    if (P && P.emit) P.emit("news", { on: false }); if (P && P.shown && P.shown() === "news") { mine = true; P.hideScreen(); } if (why === "whole" && W.Face) { try { W.Face.set("happy", 1800); } catch (e) { /* fine */ } }
  }
  function face(on) { const F = W.Face; if (!F) return; try { if (on) { F.set("happy", 1600); F.look(-.5, .1, 1400); } if (F.seen) F.seen(); } catch (e) { /* fine */ } }

  // ---- 👍 / 👎 on every story (build 157, he said Dec 30: «اعملي عالاخبار زرارين thump up & down عشان فريده تتعلم ايه نوع الاخبار اللي بحبه و اللي مش بيعجبني»): kept at the house, which chooses the next
  //      mornings' stories by them (farida_news.vote). The same one again takes it back. Nothing stops for it; a house that doesn't answer is told later (KEY.v, his own today's few)
  const votes = {}, liked = (x) => (x && x.id ? (x.id in votes ? votes[x.id] : x.v || 0) : 0); let telling = false, toldAt = 0;
  function vote(v) { const x = shown(); if (!x || !x.id || (W.FaridaCar && W.FaridaCar.on)) return false; const n = liked(x) === v ? 0 : v; votes[x.id] = n; (mem().v = mem().v || {})[x.id] = n; save(); C.votes = (C.votes || 0) + 1; thumbs(x, true); tell(); return true; }
  function thumbs(x, touched) { const v = liked(x); for (const [b, n] of [[box.up, 1], [box.down, -1]]) { const was = b.classList.contains("on"); b.classList.toggle("on", v === n); b.setAttribute("aria-pressed", String(v === n)); b.classList.toggle("pop", !!touched && v === n && !was); } }
  /** «share» (build 157, he said Dec 30: «ضيفلي زرار share لما ادوس عليه يفتحلي اللينك بتاع مصدر الخبر علي الموبايل عشان اقراه»): the house sends the story's link to his phone, which opens it */
  let noteT = 0; const note = (t, ok) => { box.note.textContent = t; box.note.classList.toggle("ok", !!ok); box.note.classList.add("on"); clearTimeout(noteT); noteT = setTimeout(() => box.note.classList.remove("on"), ok ? 2600 : 5000); };
  async function share() {
    const x = shown(); if (!x || !x.id || box.share.classList.contains("busy") || (W.FaridaCar && W.FaridaCar.on)) return false; box.share.classList.add("busy"); C.shares = (C.shares || 0) + 1; let r = null;
    try { const a = await post("farida/news", { id: x.id, share: true }); r = a.b; if (!r) diag("the house: " + a.code, "share"); } catch (e) { r = null; }
    box.share.classList.remove("busy"); const ok = !!(r && r.ok); note(ok ? "اللينك راح لموبايلك" : (r && r.why) || "ماعرفتش أوصل للبيت. جرّب تاني.", ok); return ok;
  }
  async function tell() {
    if (telling || (W.FaridaCar && W.FaridaCar.on)) return; telling = true; toldAt = now();
    try { for (const id of Object.keys(mem().v || {})) { const v = mem().v[id], r = await post("farida/news", { id, v }); if (r.code !== 200 && r.code !== 404 && r.code !== 400) break; if (r.code === 200) C.heardVotes = (C.heardVotes || 0) + 1; if (mem().v[id] === v) { delete mem().v[id]; save(); } } }
    catch (e) { /* later */ } finally { telling = false; }
  }

  // ---- «المزيد» (build 156, he said Dec 29: «عايز اي خبر فنشره الصباح يبقي فيه زرار المزيد ولو دوست عليه يديني تفتصيل الخبر بالكامل من كل وكالات الاخبار و يحلله و يشرح كامل
  //      تفاصيله و قصته»): the bulletin stops, the house gathers the story from the other papers and writes it whole (farida_newsmore.py, a minute or so), it is there to read and
  //      she reads it part by part. ✕ = back to the bulletin, at the next story
  const STEP = { gather: "بدوّر على الخبر في كل المواقع…", write: "بقرا اللي مكتوب وبكتبلك القصة كاملة…", voice: "", done: "", fail: "ماعرفتش أجمع تفاصيل أكتر دلوقتي. جرّب كمان شوية." };
  const papers = (n) => n === 1 ? "مصدر واحد" : n === 2 ? "مصدرين" : n <= 10 ? n + " مصادر" : n + " مصدر";
  function more() {
    const me = cur, x = shown(); if (!me || me.deep || !x || !x.id || P.shown() !== "news") return false; me.i = here(me); me.n++; quiet(me); if (me.anim) try { me.anim.pause(); } catch (e) { /* fine */ }
    me.waits = "more"; me.waitAt = now(); me.deep = { x, i: 0, st: "gather", n: 0, l: [], play: false, want: true, hold: "", at: now(), calm: 0 }; C.more = (C.more || 0) + 1; log("more of a story"); box.deep.innerHTML = ""; box.deep.scrollTop = 0; box.src.textContent = ""; el.classList.add("deep"); say(me); look(); face(true); poll(me, me.deep); return true;
  }
  async function poll(me, d) {
    let bad = 0;
    while (cur === me && me.deep === d && d.st !== "done" && d.st !== "fail") {
      try { const r = await fetch("nas/farida/news/" + d.x.id + ".more", { cache: "no-store" }); if (!r.ok) throw new Error("more " + r.status); const v = await r.json(); bad = 0; if (me.deep !== d) return; d.st = v.st; d.n = v.n || 0; d.srcs = v.srcs || []; if (Array.isArray(v.parts) && v.parts.length) { if (!d.l.length) write(d, v.parts); d.l = v.parts; } say(me); if (d.want && !d.play && !d.hold) dread(me); }
      catch (e) { if (++bad > 20) { d.st = "fail"; say(me); diag(e, "more"); } }
      await sleep(d.l.length ? 3000 : 1500);
    }
    if (cur === me && me.deep === d && d.st === "fail" && !d.l.length) { await sleep(6000); if (cur === me && me.deep === d) back(); }   // (nothing found: she says so, and the bulletin goes on)
  }
  function say(me) { const d = me.deep; if (!d) return; box.more.textContent = STEP[d.st] || "اتجمع من " + papers(d.n) + ": " + (d.srcs || []).join("، "); if (!d.l.length) box.deep.innerHTML = d.st === "fail" ? "" : '<div class="dwait"><i></i><i></i><i></i></div>'; if (!d.l.length && d.x.more) { const p = D.createElement("p"); p.className = "dnow"; p.textContent = d.x.more; box.deep.appendChild(p); } }
  function write(d, l) { box.deep.innerHTML = ""; for (const p of l) { const s = D.createElement("section"), h = D.createElement("h3"), t = D.createElement("p"); h.textContent = p.h; t.textContent = p.t; s.appendChild(h); s.appendChild(t); if (p.src && p.src.length) { const f = D.createElement("small"); f.textContent = p.src.join(" · "); s.appendChild(f); } box.deep.appendChild(s); } }
  /** she reads it from where she is: a part whose sound isn't made yet is waited for, one that never came is passed over */
  async function dread(me) {
    const d = me.deep; if (!d || d.play || !d.l.length) { if (d) { d.want = true; d.hold = ""; look(); } return; } const h = held() || (talking() ? "talk" : ""); if (h) { d.hold = h; d.calm = 0; look(); return; }
    if (d.i >= d.l.length) d.i = 0; d.want = d.play = true; d.hold = ""; const n = ++me.n; look();
    while (live(me, n) && d.i < d.l.length) {
      const p = d.l[d.i]; if (!p.ok) { if (d.st === "done" || d.st === "fail" || now() - (d.since = d.since || now()) > 90000) { d.i++; d.since = 0; continue; } await sleep(700); continue; } d.since = 0;
      let b; try { open(me); b = await Promise.all(p.s.map((s) => sound(s).then((a) => me.ctx.decodeAudioData(a.slice(0))))); } catch (e) { if (!live(me, n)) return; C.miss++; diag(e, "a sound"); d.i++; continue; }
      if (!live(me, n)) return; const s = box.deep.children[d.i]; [...box.deep.children].forEach((q) => q.classList.toggle("on", q === s)); if (s && now() - (d.touch || 0) > 8000) box.deep.scrollTo({ top: s.offsetTop - 60, behavior: "smooth" });
      for (const q of b) { if (!(await play(me, n, q))) return; await sleep(180); if (!live(me, n)) return; } d.i++; await sleep(500);
    }
    if (me.deep === d && me.n === n) { d.play = d.want = false; d.at = now(); [...box.deep.children].forEach((q) => q.classList.remove("on")); look(); }
  }
  function dhold(why) { const me = cur, d = me.deep; if (d.hold && why !== "finger") return; d.hold = why; d.calm = 0; d.at = now(); if (d.play) { d.play = false; me.n++; quiet(me); } look(); }
  function dtick(me, h, t) {
    const d = me.deep; if (P.shown() !== "news") { dshut(me); me.waits = "screen"; me.waitAt = t; calmAt = 0; return; } if (W.FaridaUI && W.FaridaUI.stay) W.FaridaUI.stay(60000);
    if (d.play) { d.at = t; if (h || talking()) dhold(h || "talk"); return; } if (t - d.at > WAIT) return stop("waited too long");
    if (!d.hold || d.hold === "finger") return; if (h || talking()) { d.calm = 0; return; } if (!d.calm) d.calm = t; else if (t - d.calm > 2500) { d.hold = ""; if (d.want) dread(me); }
  }
  function dshut(me) { me.deep = null; me.n++; quiet(me); el.classList.remove("deep"); }
  /** ✕ on it: the bulletin again, at the next story when this one was there to read */
  function back() { const me = cur, d = me && me.deep; if (!d) return; const read = d.l.length > 0; dshut(me); me.waits = ""; if (read) return void next(); me.waits = "more"; resume(); }

  // ---- four times a second: may she go on, may she begin again
  function tick() {
    const me = cur; if (!me) return; const h = held(), t = now(); el.classList.toggle("hidp", !!me.waits && !alone());   // (the house's pictures are his alone: somebody else in front while she waits, and they go)
    if (h === "meeting") return stop("meeting"); if (t - toldAt > 30000 && Object.keys(mem().v || {}).length) tell(); if (me.deep) return dtick(me, h, t);
    if (!me.waits) { if (h) return wait(h); if (talking()) return wait("talk"); if (me.up && P.shown() !== "news") return wait("screen"); if (W.FaridaUI && W.FaridaUI.stay) W.FaridaUI.stay(60000); if (t - (me.seenAt || 0) > 5000) { me.seenAt = t; face(false); } return; }
    if (t - me.waitAt > WAIT) return stop("waited too long"); if (P.shown() === "news" && W.FaridaUI && W.FaridaUI.stay) W.FaridaUI.stay(60000);
    if (me.waits === "finger" && h && t - me.waitAt < 1500) me.waits = h;   // (it was the first tap of the two that silence her)
    if (me.waits === "finger") return;   // (his finger stopped it: his finger, or his word, brings it back)
    const busy = h || talking() || (mode() !== "face" && mode() !== "news") || (D && D.getElementById("stills")) || (mode() === "face" && W.FaridaMorning && W.FaridaMorning.blocked && W.FaridaMorning.blocked()); if (busy) { calmAt = 0; return; }
    if (!calmAt) calmAt = t; else if (t - calmAt > 2500) resume();
  }

  // ---- the page
  const pic = (x) => "nas/farida/news/" + x.pic + ".jpg", svg = (n) => '<svg viewBox="0 0 256 256" aria-hidden="true">' + ((W.PH || {})[n] || "") + "</svg>";
  const CSS = `#screen-news{background:#0a0f1c;direction:rtl;overflow:hidden}
#screen-news .npic{position:absolute;left:0;top:0;width:61vw;height:100%;overflow:hidden;background:#0a0f1c;opacity:0;transform:translateX(-3vw);transition:opacity .32s cubic-bezier(.5,0,.75,0),transform .32s cubic-bezier(.5,0,.75,0)}
#screen-news .npic.on{opacity:1;transform:none;transition:opacity .42s ${IN},transform .42s ${IN}}
#screen-news .npic i{position:absolute;inset:0;background:center/cover no-repeat}#screen-news .npic.on i{animation:nslow 22s linear forwards}@keyframes nslow{to{transform:scale(1.08)}}
#screen-news .npic .big{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:var(--c);background:radial-gradient(circle at 50% 50%,rgba(255,255,255,.09),transparent 62%)}#screen-news .npic .big svg{width:34vh;height:34vh;fill:currentColor}
#screen-news .npic::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,transparent 70%,#0a0f1c 100%),linear-gradient(0deg,rgba(10,15,28,.55),transparent 22%)}
#screen-news .nbar{position:absolute;left:2.4vw;right:9vw;top:2vh;height:.8vh;display:flex;gap:.5vw;z-index:3}#screen-news .nbar b{flex:1;border-radius:1vh;background:rgba(255,255,255,.2);overflow:hidden}#screen-news .nbar b u{display:block;height:100%;width:100%;background:#fff;transform:scaleX(0);transform-origin:100% 50%}#screen-news .nbar b.d u{transform:none}
#screen-news .eyespot{z-index:2;position:absolute;left:auto;right:7.5vw;top:6.5vh;margin:0;width:23vw;height:21vh}
#screen-news .ntext{position:absolute;z-index:2;right:2.8vw;width:35vw;top:33vh;opacity:0;transform:translateY(3vh);transition:opacity .2s,transform .2s}#screen-news .ntext.on{opacity:1;transform:none;transition:opacity .42s ${IN} .08s,transform .42s ${IN} .08s}
#screen-news.fromL .ntext{transform:translateX(-6vw)}#screen-news.fromR .ntext{transform:translateX(6vw)}#screen-news .ntext.on{transform:none}
#screen-news .nkind{display:inline-flex;align-items:center;gap:1vh;color:var(--c);font:700 3.5vh/1.2 Manrope,system-ui,sans-serif}#screen-news .nkind svg{flex:none;width:4.4vh;height:4.4vh;fill:currentColor}
#screen-news .nhead{margin-top:1.6vh;font:700 6.4vh/1.32 Manrope,system-ui,sans-serif;color:#fff;overflow-wrap:break-word}#screen-news .nhead.long{font-size:5.1vh}
#screen-news .nmore{display:-webkit-box;-webkit-line-clamp:7;-webkit-box-orient:vertical;overflow:hidden;margin-top:1.6vh;font:500 3.5vh/1.5 Manrope,system-ui,sans-serif;color:#c6cfdf}#screen-news .nsrc{margin-top:1.8vh;font:500 2.7vh/1.3 Manrope,system-ui,sans-serif;color:#93a0b8}
#screen-news .nbtn{position:absolute;right:2.8vw;bottom:4vh;display:flex;gap:1.4vw;z-index:3}#screen-news .nbtn button{width:9.6vh;height:9.6vh;border:0;border-radius:50%;background:rgba(255,255,255,.12);color:#fff;display:flex;align-items:center;justify-content:center;padding:0;transition:transform .16s}#screen-news .nbtn button:active{transform:scale(.92)}#screen-news .nbtn svg{width:4.6vh;height:4.6vh;fill:currentColor}
#screen-news .usd{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.6vh;color:#fff;padding:4vh 7vw 0 3vw;font-family:Manrope,system-ui,sans-serif}#screen-news .usd .up{display:flex;align-items:baseline;gap:1.4vw}#screen-news .usd .up b{font-size:19vh;font-weight:800;line-height:1;direction:ltr}#screen-news .usd .up span{font-size:5vh;font-weight:600;color:#c6cfdf}
#screen-news .usd .uw{display:flex;align-items:center;gap:1.4vh;color:var(--u);font-size:6vh;font-weight:700;line-height:1.2}#screen-news .usd .uw svg{width:7.5vh;height:7.5vh;fill:currentColor}#screen-news .usd .uline{width:100%;height:34vh}#screen-news .usd .uday{width:100%;display:flex;flex-direction:row-reverse;justify-content:space-between;font-size:2.8vh;font-weight:500;color:#93a0b8}#screen-news .nmore{white-space:pre-line}
#screen-news .npic.nu::after{background:none}
#screen-news .roads{position:absolute;inset:0 6vw 0 3vw;display:flex;flex-direction:column;justify-content:center;gap:4vh;direction:rtl;font-family:Manrope,system-ui,sans-serif;color:#fff}#screen-news .road{display:grid;grid-template-columns:1fr auto;align-items:center;gap:.6vh 2vw;padding:3.4vh 2.6vw;border-radius:3.6vh;background:rgba(255,255,255,.07)}
#screen-news .rn{font-size:4.4vh;font-weight:700;color:#c6cfdf}#screen-news .rm{grid-row:1/4;grid-column:2;display:flex;flex-direction:column;align-items:center}#screen-news .rm b{font-size:15vh;font-weight:800;line-height:1}#screen-news .rm span{font-size:3.6vh;font-weight:600;color:#c6cfdf}#screen-news .rw{display:flex;align-items:center;gap:1.2vh;color:var(--u);font-size:4.8vh;font-weight:800;line-height:1.25}#screen-news .rw svg{flex:none;width:5.6vh;height:5.6vh;fill:currentColor}#screen-news .many{gap:1.4vh}#screen-news .many .road{grid-template-columns:auto 1fr auto;gap:0 1.4vw;padding:1.3vh 2vw;border-radius:2.4vh}#screen-news .many .rn{grid-column:1/3;font-size:3.2vh;line-height:1.3}#screen-news .many .rw{font-size:3.2vh;line-height:1.3;gap:.8vh;white-space:nowrap}#screen-news .many .ru{font-size:2.5vh;align-self:center;white-space:nowrap}#screen-news .many .rm{grid-row:1/3;grid-column:3;justify-content:center}#screen-news .many .rm b{font-size:6vh;line-height:1}#screen-news .many .rm span{font-size:2.2vh}#screen-news .ru{font-size:3.2vh;font-weight:500;color:#93a0b8}#screen-news .way{position:absolute;inset:0;direction:rtl;font-family:Manrope,system-ui,sans-serif;color:#fff}#screen-news .wm{position:absolute;left:0;right:0;top:0;height:73vh;background:center/cover no-repeat;-webkit-mask-image:linear-gradient(#000 82%,transparent);animation:nway .42s cubic-bezier(.22,1,.36,1)}@keyframes nway{from{opacity:0}}#screen-news .way .road{position:absolute;left:12vw;right:4vw;bottom:6.5vh;padding:1.6vh 2.4vw;gap:.2vh 2vw;background:#1b2130}#screen-news .way .rn{font-size:3.8vh}#screen-news .way .rw{font-size:4vh}#screen-news .way .rm b{font-size:10vh}#screen-news .way .rm span{font-size:3vh}#screen-news .ra{color:#66d99a}#screen-news .rx{position:absolute;left:12vw;right:4vw;bottom:1.8vh;font-size:2.7vh;color:#ffb648}
#screen-news .prints{position:absolute;inset:4vh 1vw 2vh 1.5vw;display:flex;flex-wrap:wrap;align-items:center;align-content:center;justify-content:center;gap:2.4vh 2.6vh}#screen-news.hidp .prints{visibility:hidden}
#screen-news .prints figure{margin:0;box-sizing:border-box;width:var(--w);padding:calc(var(--w)*.055) calc(var(--w)*.055) 0;background:#fbfaf5;border-radius:.6vh;box-shadow:0 1.6vh 4vh rgba(0,0,0,.5);transform:rotate(var(--r));animation:nprint .42s cubic-bezier(.22,1,.36,1) var(--d) backwards}@keyframes nprint{from{opacity:0;transform:translateY(-9vh) rotate(calc(var(--r)*3))}}
#screen-news .prints img{display:block;width:100%;height:calc(var(--w)*.89);object-fit:cover;background:#1b1f27}#screen-news .prints figcaption{height:calc(var(--w)*.2);display:flex;align-items:center;justify-content:center;direction:rtl;font:700 calc(var(--w)*.095)/1 Manrope,system-ui,sans-serif;color:#2b2f38}
#screen-news.waits .npic.on i{animation-play-state:paused}
#screen-news .nbtn .nmo{display:none;width:auto;border-radius:4.8vh;padding:0 2.2vw;background:var(--c,#62dcd6);color:#0a0f1c;font:800 3.6vh/1 Manrope,system-ui,sans-serif}#screen-news.has .nbtn .nmo{display:flex}#screen-news.deep .nbtn .nmo{display:none}
#screen-news .nlike{display:none;position:absolute;left:0;top:-1.9vh;gap:1.4vh}#screen-news.has .nlike{display:flex}#screen-news.has .nkind{max-width:calc(100% - 29.2vh)}#screen-news .nnote{margin-top:1.2vh;font:700 3vh/1.4 Manrope,system-ui,sans-serif;color:#ffd28a;opacity:0;transition:opacity .22s}#screen-news .nnote.ok{color:#8fd3a6}#screen-news .nnote.on{opacity:1}#screen-news .nlike .busy{opacity:.5}#screen-news .nlike button{width:8.4vh;height:8.4vh;border:0;border-radius:50%;padding:0;background:rgba(255,255,255,.12);color:#fff;display:flex;align-items:center;justify-content:center;transition:background .22s,color .22s,transform .16s}#screen-news .nlike svg{width:4.2vh;height:4.2vh;fill:currentColor}#screen-news .nlike button:active{transform:scale(.92)}
#screen-news .nlike button.on{background:var(--c,#62dcd6);color:#0a0f1c}#screen-news .nlike [data-n=up].pop svg{animation:nup .42s ${IN}}#screen-news .nlike [data-n=down].pop svg{animation:ndn .42s ${IN}}@keyframes nup{0%{transform:none}45%{transform:translateY(-1vh) rotate(-14deg)}100%{transform:none}}@keyframes ndn{0%{transform:none}45%{transform:translateY(1vh) rotate(-14deg)}100%{transform:none}}
#screen-news .ndeep{position:absolute;left:0;top:0;width:60vw;height:100%;box-sizing:border-box;padding:7vh 3.4vw 12vh 2.8vw;background:#0a0f1c;overflow-y:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;z-index:4;opacity:0;visibility:hidden;transform:translateX(-3vw);transition:opacity .32s cubic-bezier(.5,0,.75,0),transform .32s cubic-bezier(.5,0,.75,0),visibility 0s .32s;color:#dfe6f3;font-family:Manrope,system-ui,sans-serif}#screen-news .ndeep::-webkit-scrollbar{width:0}
#screen-news.deep .ndeep{opacity:1;visibility:visible;transform:none;transition:opacity .42s ${IN},transform .42s ${IN}}#screen-news.deep .nbar,#screen-news.deep .npic.on{opacity:0}#screen-news.deep .nhead{font-size:4.6vh}#screen-news.deep .nmore{font-size:2.9vh;-webkit-line-clamp:5}
#screen-news .ndeep section{padding:2.4vh 2vw;margin-bottom:1.4vh;border-radius:2.6vh;transition:background .3s}#screen-news .ndeep section.on{background:rgba(255,255,255,.08)}#screen-news .ndeep h3{margin:0 0 1.2vh;font-size:4.4vh;font-weight:800;line-height:1.3;color:var(--c,#62dcd6)}#screen-news .ndeep p{margin:0;font-size:3.7vh;font-weight:500;line-height:1.75}#screen-news .ndeep small{display:block;margin-top:1.4vh;font-size:2.5vh;line-height:1.5;color:#93a0b8}#screen-news .ndeep .dnow{padding:0 2vw}
#screen-news .dwait{display:flex;justify-content:center;gap:1.6vw;padding:12vh 0 8vh}#screen-news .dwait i{width:2.4vh;height:2.4vh;border-radius:50%;background:var(--c,#62dcd6);animation:ndot 1.2s ease-in-out infinite}#screen-news .dwait i:nth-child(2){animation-delay:.18s}#screen-news .dwait i:nth-child(3){animation-delay:.36s}@keyframes ndot{0%,100%{opacity:.25;transform:none}50%{opacity:1;transform:translateY(-1.6vh)}}`;
  function build() {
    const st = D.createElement("style"); st.textContent = CSS; (D.head || D.documentElement).appendChild(st); el = D.createElement("section"); el.setAttribute("aria-label", "Morning news");
    el.innerHTML = '<div class="npic"></div><div class="npic"></div><div class="nbar"></div><div class="eyespot"></div><div class="ntext"><div class="nlike" data-nodbl="1"><button data-n="up" aria-label="Like">' + svg("thumbs-up") + '</button><button data-n="down" aria-label="Dislike">' + svg("thumbs-down") + '</button><button data-n="share" aria-label="Open on the phone">' + svg("share-network") + '</button></div><div class="nkind"></div><div class="nhead"></div><div class="nmore"></div><div class="nsrc"></div><div class="nnote" role="status"></div></div><div class="ndeep"></div><div class="nbtn"><button data-n="wait" aria-label="Wait"></button><button data-n="next" aria-label="Next">' + svg("skip-forward") + '</button><button data-n="stop" aria-label="Close">' + svg("x-mark") + '</button><button class="nmo" data-n="more">المزيد</button></div>';
    const q = (s) => el.querySelector(s); box = { pics: [...el.querySelectorAll(".npic")], bar: q(".nbar"), text: q(".ntext"), kind: q(".nkind"), head: q(".nhead"), more: q(".nmore"), src: q(".nsrc"), wait: q("[data-n=wait]"), deep: q(".ndeep"), up: q("[data-n=up]"), down: q("[data-n=down]"), share: q("[data-n=share]"), note: q(".nnote") };
    for (const n of ["touchstart", "touchmove", "wheel"]) box.deep.addEventListener(n, () => { if (cur && cur.deep) cur.deep.touch = now(); }, { passive: true });
    // a finger along the screen: to the right = the next one, to the left = the one before (right to left, as the album and the bar at the top go); up and down is the text's own
    let x0 = null, swiped = 0; el.addEventListener("pointerdown", (e) => { x0 = e.isPrimary === false ? null : [e.clientX, e.clientY]; }); el.addEventListener("pointercancel", () => { x0 = null; });
    el.addEventListener("pointerup", (e) => { if (!x0 || !cur) return; const dx = e.clientX - x0[0], dy = e.clientY - x0[1]; x0 = null; if (Math.abs(dx) < W.innerWidth * .07 || Math.abs(dx) < Math.abs(dy) * 1.5) return; swiped = now(); C.swipes = (C.swipes || 0) + 1; cur.way = dx > 0 ? 1 : -1; if (dx > 0) next(); else prev(); });
    el.addEventListener("click", (e) => { e.stopPropagation(); if (!cur || now() - swiped < 350) return; const b = e.target.closest && e.target.closest("button"), k = b ? b.getAttribute("data-n") : "wait"; if (k === "up" || k === "down") return void vote(k === "up" ? 1 : -1); if (k === "share") return void share(); if (k === "more") return void more(); if (cur.deep) { const d = cur.deep; if (k === "stop") return back(); if (!b) return; if (k === "wait") { if (d.play || (d.want && !d.hold)) { dhold("finger"); d.want = false; } else { d.hold = ""; dread(cur); } return; } } if (k === "stop") return stop("finger"); if (k === "next") return void next(); if (!cur.waits) return wait("finger"); const w = cur.waitAt; if (b) return resume(); setTimeout(() => { if (!cur || !cur.waits || cur.waitAt !== w || now() - w < 900 || (W.Shush && (W.Shush.silent || (W.Shush.doubleSoon && W.Shush.doubleSoon())))) return; resume(); }, 460); });
    P.screen("news", { el, from: [-.7, .2], hold: 600000, label: "نشرة الأخبار (بتتشغل بـ news_bulletin)", onShow: () => { if (!cur && !coming) setTimeout(() => { if (!cur) go("tool").then((ok) => { if (!ok && P.shown() === "news") P.hideScreen(); }); }, 0); }, onHide: () => { if (mine) { mine = false; wipe(); return; } if (cur && !cur.waits) wait("screen"); wipe(); } });
  }
  function wipe() { setTimeout(() => { if (P.shown() === "news") return; box.pics.forEach((p) => { p.classList.remove("on"); p.innerHTML = ""; }); box.text.classList.remove("on"); box.head.textContent = box.more.textContent = box.src.textContent = ""; }, 700); }
  /** the dollar (build 150, Dec 28: «سعر الدولار كام، والtrend بتاعه طالع والّا نازل»): the price, its arrow with a word, and the line of the last month. Dearer = amber, cheaper = green */
  const WAY = { up: ["trend-up", "#ffb648", "طالع"], down: ["trend-down", "#66d99a", "نازل"], flat: ["equals", "#a9c7ff", "ثابت"], mixed: ["equals", "#a9c7ff", "مش واضح"] };
  function dollar(u) {
    const l = (Array.isArray(u.l) ? u.l : []).filter((q) => Array.isArray(q) && isFinite(q[0]) && isFinite(q[1])).map((q) => [+q[0], +q[1]]), w = WAY[u.dir], c = w ? w[1] : "#a9c7ff", p = Number(u.p).toFixed(2); let g = "";
    if (l.length > 2) {
      const v = l.map((q) => q[1]), a = Math.min(...v), b = Math.max(...v), m = Math.max(b - a, b * .004), x = (d) => 40 + (d - l[0][0]) / (l[l.length - 1][0] - l[0][0]) * 520, y = (n) => 190 - (n - (a + b) / 2 + m / 2) / m * 150, d = l.map((q, i) => (i ? "L" : "M") + x(q[0]).toFixed(1) + " " + y(q[1]).toFixed(1)).join("");
      g = '<svg class="uline" viewBox="0 0 600 270" aria-hidden="true"><path d="' + d + "L560 215L40 215Z" + '" fill="' + c + '" opacity=".14"/><path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/><circle cx="560" cy="' + y(v[v.length - 1]).toFixed(1) + '" r="11" fill="' + c + '"/></svg><div class="uday"><span>من ' + -l[0][0] + " يوم · " + l[0][1].toFixed(2) + "</span><span>النهارده · " + p + "</span></div>";
    }
    return '<div class="usd" style="--u:' + c + '"><div class="up"><b>' + p + "</b><span>جنيه</span></div>" + (w ? '<div class="uw">' + svg(w[0]) + "<span>" + w[2] + "</span></div>" : "") + g + "</div>";
  }
  /** the way to work right now (Dec 31: «بياخد وقت قد ايه و لو ده طبيعي او اعلي من المعدل الطبيعي»): the minutes, a word for how it is, the usual under it; green fine, amber slower, red much slower */
  const HOW = { ok: ["check-circle", "#66d99a", "طبيعي"], fast: ["check-circle", "#66d99a", "أسرع من الطبيعي"], slow: ["warning-circle", "#ffb648", "أبطأ من الطبيعي"], bad: ["warning-circle", "#ff7b6b", "زحمة جامدة"] }, BY = { accident: "حادثة على الطريق", closed: "جزء من الطريق مقفول", works: "شغل في الطريق", jam: "" };
  const esc = (t) => String(t || "").replace(/[<>&"]/g, " ");
  function road(r) {
    const l = (Array.isArray(r.l) ? r.l : []).slice(0, 6); return '<div class="roads' + (l.length > 3 ? " many" : "") + '">' + l.map((x) => { const h = HOW[x.lv], late = x.lv === "slow" || x.lv === "bad"; return '<div class="road" style="--u:' + (h ? h[1] : "#a9c7ff") + '"><div class="rn">' + esc(x.n) + '</div><div class="rm"><b>' + Math.round(+x.min || 0) + "</b><span>دقيقة</span></div>" + (h ? '<div class="rw">' + svg(h[0]) + "<span>" + h[2] + "</span></div>" : "") + (x.usual ? '<div class="ru">الطبيعي ' + Math.round(+x.usual) + (late && BY[x.why] ? " · " + BY[x.why] : "") + "</div>" : "") + "</div>"; }).join("") + "</div>";
  }
  /** each one's way on the map while she tells it (Jan 2: «عايز خريطه تظهر الطريق مع كل اسم»): the house draws it (m), c = how long her words on him are; a map that didn't come = the minutes of everybody together, as before */
  let roadT = 0;
  function roads(box1, r, sec) {
    clearTimeout(roadT); const l = (Array.isArray(r.l) ? r.l : []).slice(0, 6), ok = (q) => /^[0-9a-f]{16}$/.test(q.m || ""); if (!l.some(ok)) return; const all = l.reduce((s, q) => s + (+q.c || 1), 0); let i = 0;
    const ms = l.map((q) => { if (!ok(q)) return null; const m = new Image(); m.src = pic({ pic: q.m }); return m; });
    const put = () => { const q = l[i]; if (!box1.isConnected || !cur) return; const m = ms[i], h = HOW[q.lv], late = q.lv === "slow" || q.lv === "bad", go = () => { if (l[i] !== q || !box1.querySelector(".roads,.way")) return; const no = (Array.isArray(r.no) ? r.no : [])[0];
        box1.innerHTML = '<div class="way" style="--u:' + (h ? h[1] : "#a9c7ff") + '"><div class="wm"></div><div class="road"><div class="rn">' + esc(q.n) + '</div><div class="rm"><b>' + Math.round(+q.min || 0) + "</b><span>دقيقة</span></div>" + (h ? '<div class="rw">' + svg(h[0]) + "<span>" + h[2] + "</span></div>" : "") + (q.alt ? '<div class="ru ra">طريق أسرع: ' + Math.round(+q.alt.min) + " دقيقة" + (q.alt.via ? " من " + esc(q.alt.via) : "") + "</div>" : q.usual ? '<div class="ru">الطبيعي ' + Math.round(+q.usual) + (late && BY[q.why] ? " · " + BY[q.why] : "") + "</div>" : "") + "</div>" + (no ? '<div class="rx">' + esc(no.n) + ": " + esc(no.t) + "</div>" : "") + "</div>";
        if (m && m.naturalWidth) box1.querySelector(".wm").style.backgroundImage = "url(" + m.src + ")"; };
      if (m && !m.complete) { m.onload = go; } else if (!m || m.naturalWidth) go(); roadT = setTimeout(next, sec * 1000 * (+q.c || 1) / all); };
    const next = () => { if (cur && cur.waits) { roadT = setTimeout(next, 500); return; } if (i + 1 < l.length && box1.classList.contains("on")) { i++; put(); } }; put();
  }
  const usdMore = (u) => [["d1", "عن امبارح"], ["d7", "عن الأسبوع اللي فات"], ["d30", "عن الشهر اللي فات"]].filter((q) => typeof u[q[0]] === "number").map((q) => { const n = u[q[0]]; return (Math.abs(n) < .005 ? "زي ما هو " : (n > 0 ? "أغلى " : "أرخص ") + Math.abs(n).toFixed(2) + " جنيه ") + q[1]; }).join("\n");
  // ---- the night's camera events as an instant camera's prints (Dec 31): one clear picture of each, its time in the white strip under it. More than six: six after six while she tells
  const at = (t) => { const d = new Date(t * 1000), h = d.getHours(); return (h % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0") + (h < 12 ? " ص" : " م"); }, LEAN = [-3.2, 2.4, -1.4, 3, -2.2, 1.6];
  const PAGE = 7;   // seconds each six of them stay (Dec 31, he said «بتتقلب بسرعه. حاول تاخد كام ثانيه زياده»)
  let spread = 0; const wide = (n) => (n === 1 ? 62 : n < 5 ? 34 : 26);   // vh
  function prints(box1, l, sec) {
    clearInterval(spread); const pages = Math.ceil(l.length / 6); let p = 0;
    const put = () => { const q = l.slice(p * 6, p * 6 + 6); box1.innerHTML = '<div class="prints" style="--w:' + wide(q.length) + 'vh">' + q.map((x, i) => '<figure style="--r:' + LEAN[i] + "deg;--d:" + (i * .13).toFixed(2) + 's"><img alt="" src="' + pic({ pic: x.id }) + '"><figcaption>' + at(x.t) + "</figcaption></figure>").join("") + "</div>"; [...box1.querySelectorAll("img")].forEach((m) => { m.onerror = () => { const f = m.closest("figure"); if (f) f.remove(); }; }); };
    put(); if (pages > 1) spread = setInterval(() => { if (!box1.classList.contains("on") || !cur) return clearInterval(spread); if (cur.waits) return; if (++p >= pages) return clearInterval(spread); put(); }, Math.max(PAGE * 1000, sec * 1000 / pages));
  }
  let coming = null;
  function page() { return coming || (coming = fetchPage().finally(() => { coming = null; })); }   // («next» while it is on its way: the same page)
  async function fetchPage() {
    const me = cur; if (P.shown() === "news") { me.up = true; return true; } me.up = false; let ok = true;
    try { ok = W.FaridaUI && W.FaridaUI.show ? await W.FaridaUI.show("news", { hold: 600000 }) : P.showScreen("news"); } catch (e) { diag(e, "page"); ok = false; } if (cur === me && ok !== false) me.up = P.shown() === "news"; if (!cur && P.shown() === "news") { mine = true; P.hideScreen(); }   // (ended while its page was on the way: the page goes too, and doesn't begin it again)
    return cur === me && me.up;
  }
  function draw(me, x, sec) {
    me.di = me.i; el.classList.toggle("fromL", me.way > 0); el.classList.toggle("fromR", me.way < 0); me.way = 0;
    const k = KIND[x.k] || KIND.world, [a, b] = box.pics, on = b.classList.contains("on") ? b : a, off = on === a ? b : a; off.style.setProperty("--c", k[1]); box.text.style.setProperty("--c", k[1]); off.style.zIndex = 1; on.style.zIndex = 0;   // (the new picture comes over the old one)
    off.innerHTML = '<div class="big">' + svg(k[0]) + "</div>"; if (x.pic) { const i = D.createElement("i"), im = new Image(); im.onload = () => { i.style.backgroundImage = "url(" + pic(x) + ")"; off.innerHTML = ""; off.appendChild(i); }; im.src = pic(x); }
    const shots = x.priv && Array.isArray(x.prints) ? x.prints.filter((q) => q && /^[0-9a-f]{16}$/.test(q.id) && q.t > 0) : []; off.classList.toggle("nu", !!x.usd || !!x.road || !!shots.length); if (x.road) { off.innerHTML = road(x.road); roads(off, x.road, sec || 8); } if (x.usd) off.innerHTML = dollar(x.usd); if (shots.length) { prints(off, shots, sec || 8); C.prints = (C.prints || 0) + 1; }
    on.classList.remove("on"); void off.offsetWidth; off.classList.add("on"); box.text.classList.remove("on"); void box.text.offsetWidth;
    box.kind.innerHTML = svg(k[0]); box.kind.appendChild(D.createTextNode(k[2])); box.head.textContent = x.h; box.head.classList.toggle("long", x.h.length > 48); box.src.textContent = x.src ? "المصدر: " + x.src : ""; box.more.textContent = x.priv ? x.say.replace(/^نبدأ بالبيت[.:] (?:من امبارح بالليل، )?/, "") : "";
    if (x.usd) { box.head.textContent = x.h.split("،")[0]; box.more.textContent = usdMore(x.usd); }
    if ((x.k === "hello" || x.k === "eve") && W.FaridaMorning && W.FaridaMorning.facts) { try { const f = W.FaridaMorning.facts(new Date(now()), ""); box.more.textContent = [f.date, f.weather && f.weather.text].filter(Boolean).join(" · ").replace(/[٠-٩]/g, (c) => c.charCodeAt(0) - 1632); } catch (e) { /* the voice says it */ } }
    box.deep.style.setProperty("--c", k[1]); el.querySelector(".nmo").style.setProperty("--c", k[1]); el.classList.toggle("has", !!x.id); thumbs(x); box.note.classList.remove("on"); box.text.classList.add("on"); look(); face(true);
  }
  function bar(me, s) { box.bar.innerHTML = me.l.map((x, i) => "<b" + (i < me.i ? ' class="d"' : "") + "><u></u></b>").join(""); const u = box.bar.children[me.i] && box.bar.children[me.i].firstChild; if (u && u.animate) me.anim = u.animate([{ transform: "scaleX(0)" }, { transform: "none" }], { duration: s * 1000, fill: "forwards" }); }
  function look() { if (!el) return; const e = cur && cur.deep, w = e ? !(e.play || (e.want && !e.hold)) : !!(cur && cur.waits); el.classList.toggle("waits", w); if (w && !e && (shown() || {}).priv) box.more.textContent = ""; if (w && cur.anim) { try { cur.anim.pause(); } catch (e) { /* fine */ } } box.wait.innerHTML = svg(w ? "play" : "pause"); }

  // ---- his words
  const flat = (t) => " " + String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\u0621-\u064Aa-zA-Z0-9 ]+/g, " ").toLowerCase().replace(/\s+/g, " ").trim().replace(/^(?:(?:يا )?فريده |طب |طيب |لو سمحتي |ممكن )+/, "") + " ";
  const VERB = / (?:قولي\S*|احكي\S*|شغلي\S*|هاتي\S*|سمعيني\S*|عايز|عاوز|عايزه|ابداي?|ابدئي|اقري\S*|عرفيني|اديني|ادينا|كملي\S*|نسمع|اسمع|ممكن|وريني|play|tell|read) /, NOT = / (?:قناه|القناه|التلفزيون|التليفزيون|تلفزيون|tv|بليكس|يوتيوب|عن|مش|ماتقوليش|ماتشغليش|بلاش|الجو|الجويه|الطقس|الكوره|كوره|الماتش\S*|البيت|الشبكه|النت|الاهلي|الزمالك|weather|البنات|الاولاد|الاجتماع) /;
  const WANT = / (?:نشره|النشره|البريف|بريف|الاخبار|news|bulletin) | اخبار (?:النهارده|اليوم|العالم|الدنيا|الصبح|مصر) /, STOP = /^ (?:(?:لا|لاء|خلاص|بس|كفايه|اه) )*(?:كفايه|وقفي|وقفيها|اقفي|اسكتي|اقفلي\S*|بطلي|stop|enough|ستوب|مش عايز)(?: (?:كده|خلاص|كفايه|بس|دلوقتي|اخبار|الاخبار|النشره|نشره|اسمع))* $/, SOFT = /^ (?:خلاص|بس)(?: (?:كده|خلاص|بس|اخبار|النشره|الاخبار))* $/;
  const NEXT = /^ (?:هاتي |قولي )?(?:اللي بعده|الي بعده|الخبر اللي بعده|الخبر التاني|الخبر الجاي|عدي\S*|فوتي\S*|next|skip)(?: (?:ده|دي|الخبر|اللي بعده|بعده))* $/, GO = /^ (?:كملي\S*|كمل|استمري|ارجعي للنشره|ارجعي للاخبار|continue)(?: (?:النشره|الاخبار|كلامك|اخبار|بقي|يلا))* $/;
  const MORE = /^ (?:(?:هاتي|هات|قولي|قوليلي|احكيلي|عايز|عاوز|افتحي|دوسي|علي|ايوه|اه) )*(?:(?:ال)?مزيد|(?:ال)?تفاصيل(?: (?:اكتر|كلها|كامله|الخبر|ده))*|(?:الخبر ده )?بالتفصيل|الخبر ده بالتفصيل|القصه كامله|more)(?: (?:عن|الخبر|ده|بالتفصيل|كله))* $/;
  const EVENING = /^ (?:(?:قوليلي|قولي|عرفيني|احكيلي|ها|طيب|هو|هي) )*(?:(?:ايه|اي|شو) (?:هي |هو )?(?:اخر |اهم )?(?:الاخبار|اخبار (?:مصر|البلد|النهارده|اليوم))|(?:الاخبار|اخبار (?:مصر|البلد|النهارده)) ايه)(?: (?:النهارده|انهارده|اليوم|دلوقتي|بالليل|المسا|المسائيه|يا فريده|في مصر|فمصر))* $/;
  // on the TV (Dec 31, he said: the tablet by default so the house isn't disturbed; «شغّليها على التلفزيون», before it or in the middle of it, and it opens there for the whole house). Only with «على» before the TV:
  //      «شغّلي التلفزيون» is the TV itself, «شغّلي قناة الأخبار على التلفزيون» isn't hers
  const ONCAR = / (?:(?:علي|ع|في|ف|جوه) (?:ال)?|عال|عل|فال)(?:عربيه|عربيتي) /;   // Dec 31: «… عالعربية» = his car (never «العربية» alone: a channel, a language)
  const ONTV = / (?:(?:علي|ع|في|ف) (?:شاشه )?(?:ال)?|عال|عل|عا|فال|ف(?=ال))(?:التلفزيون|التليفزيون|تلفزيون|تليفزيون|شاشه الكبيره|tv|تي في) /, PUT = /^ (?:(?:شغلي|هاتي|حطي|اعرضي|طلعي|كملي|افتحي|خلي|انقلي|ودي|وري|وريني|ابعتي)(?:ها|هالي|هالنا|هولي|ه)?|عايزها|عاوزها|خليها|put|play|show|it|تظهر|تكمل|تبقي|تطلع|تشتغل|لنا|لي|يا فريده|لو سمحتي|دلوقتي| )+ $/;
  const HERE = /^ (?:(?:رجعي|هاتي|كملي|شغلي|خلي|انقلي)(?:ها|هالي)?|تاني|بقي| )+ (?:علي التابلت|عالتابلت|ع التابلت|علي التاب|عالتاب|عندك|هنا) $/; let tvTill = 0, tvWhy = "";
  /** → true: the TV has it and she is quiet | false (tvWhy says why, in his words) */
  /** Dec 31 (he said «لما اقول لاي فريده شغليلي النشره عالعربيه تشتغل بالظبط زي نشره التابلت بس علي العربيه»): the car plays its own copy; the house sends it there */
  async function toCar(on = true) { const r = await post("farida/news", { car: on ? 1 : 0 }); return !!(r.b && r.b.ok); }
  /** he said Dec 31 («مسموحه لاهل البيت فقط مش الضيوف»): somebody in front who isn't of the house (a guest by her book, or a face she doesn't know, seen more than a moment) */
  function guestNow() { const F = W.Faces; if (!F || F.stub || !F.S) return false; try { return (F.S.tracks || []).some((t) => { const p = t && t.pid && (F.people || []).find((x) => x.id === t.pid); return p ? (p.unk || p.role === "guest") : !!(t && t.embs && t.embs.length > 1); }); } catch (e) { return false; } }
  async function toTv() {
    tvWhy = ""; if (!home()) { tvWhy = "النشرة بتطلع على التلفزيون من البيت بس"; return false; } if (held() === "meeting") { tvWhy = "إحنا في اجتماع"; return false; }
    if (old()) await load(); if (old()) { tvWhy = "نشرة المسا لسه مش جاهزة"; return false; } if (!ready() && !(await load())) { tvWhy = "النشرة لسه مش جاهزة"; return false; }
    const x = shown(), r = await post("farida/news", Object.assign({ tv: 1, at: x ? x.id || x.k : "" }, guestNow() ? { g: 1 } : {}))   /* (a guest in front: the news alone on the TV, no house part, no night prints) */, b = r.b;
    if (!b || !b.ok) { tvWhy = b && b.why === "cameras" ? "الكاميرات على التلفزيون دلوقتي" : b && b.why === "not ready" ? "النشرة لسه مش جاهزة" : b && b.why === "meeting" ? "إحنا في اجتماع" : r.code === 403 ? "النشرة بتطلع على التلفزيون من البيت بس" : "ماعرفتش أوصل للبيت"; diag((b && b.why) || "the house: " + r.code, "tv"); return false; }
    tvTill = now() + 15 * 60000; C.tv = (C.tv || 0) + 1; log("on the TV"); const i = cur ? here(cur) : -1; if (cur) stop("said"); else heard(); watch(i); if (W.toast) W.toast("ثواني والنشرة تطلع على التلفزيون"); return true;
  }
  /** how it goes there: over = his «كفاية» is no more about it; it never came up = he is told why, and what he was hearing goes on here */
  let eye = 0;
  async function watch(i) {
    const n = ++eye; let up = false, lost = 0;
    while (n === eye && now() < tvTill) {
      await sleep(up ? 8000 : 3000); if (n !== eye) return; const b = (await post("farida/news", { tv: "?" })).b; if (n !== eye) return; if (!b) { if (++lost > 8) break; continue; } lost = 0; up = up || !!b.up; if (b.on) { tvTill = now() + 15 * 60000; continue; }
      tvTill = 0; if (up || !b.why) return; diag(b.why, "tv"); if (W.toast) W.toast(/camera/.test(b.why) ? "الكاميرات فتحت على التلفزيون، فالنشرة ماطلعتش" : /wake/.test(b.why) ? "التلفزيون مارضيش يفتح" : "النشرة ماطلعتش على التلفزيون"); if (i >= 0) from(i); return;
    }
    if (n === eye) tvTill = 0;
  }
  function from(i) { const m = mem(); m.told = name(); m.at = { day: name(), i, t: now() }; save(); return go("voice"); }
  /** off the TV; back = and on here again, from the story it was at */
  async function offTv(back) {
    tvTill = 0; eye++; const r = await post("farida/news", { tv: 0 }), b = r.b; if (!b) { diag("the house: " + r.code, "tv off"); if (W.toast) W.toast("ماعرفتش أوصل للبيت"); tvTill = now() + 5 * 60000; return false; }
    if (!back) return true; if (!ready()) await load(); const i = ready() ? day.items.findIndex((x) => b.at && (x.id || x.k) === b.at) : -1; return i > 0 ? from(i) : go("voice");
  }
  /** null | {stop} | {next} | {go} | {more} | {play} | {tv} | {back}. What is short and plain only: «قوليلي أخبار الأهلي», «إيه الأخبار؟» (a hello) and all the rest are her talk's */
  function asked(text) {
    if (shut()) return null; let t = flat(text); const n = t.trim().split(" ").length; if (!t.trim() || n > 9) return null;
    if (ONCAR.test(t)) { if (!(W.FaridaCar && W.FaridaCar.on)) return / (?:ال)?(?:نشره|اخبار) /.test(t) ? (STOP.test(t) || / (?:و|ت|ي)?(?:اقفل|قفل|وقف|ايقاف|بطل|شيل)\S{0,4} /.test(t) ? { carOff: true } : VERB.test(t) || WANT.test(t) ? { car: true } : null) : null; t = t.replace(ONCAR, " "); }   // (in the car itself: «… عالعربية» is here)
    if (cur) { const about = / (?:ال)?(?:نشره|اخبار) /.test(t), T = talking();   // (in a talk about a story «كمّلي» and «لا مش عايز» are the talk's)
      if ((STOP.test(t) && !(T && !about && / مش عايز /.test(t))) || (!T && SOFT.test(t))) return { stop: true }; if (NEXT.test(t)) return { next: true }; if (!T && !cur.deep && (shown() || {}).id && MORE.test(t)) return { more: true }; if (GO.test(t) && (!T || about)) return { go: true }; }
    if (ONTV.test(t)) { const q = t.replace(ONTV, " "); if (PUT.test(q) && (cur || (over && now() - over.t < 90000 && /ها(?:لي|لنا)? /.test(q)))) return { tv: true }; return !NOT.test(q) && WANT.test(q) && (VERB.test(q) || / (?:حطي|طلعي|اعرضي|افتحي|خلي|انقلي|ودي)\S* /.test(q) || / (?:نشره|النشره|البريف) /.test(q)) ? { tv: true } : null; }
    if (now() < tvTill && !cur) { if (STOP.test(t)) return { stop: true }; if (HERE.test(t)) return { back: true }; }
    if (evening() && !old() && EVENING.test(t)) return { play: true };   // (Dec 31, he said «لو قولتلك ايه الاخبار تبقي النشره المسائيه مش الصباحيه»; by day it stays a hello)
    if (NOT.test(t) || !WANT.test(t)) return null; return VERB.test(t) || / (?:نشره|النشره|البريف) /.test(t) ? { play: true } : null;
  }
  /** what he asked for, done → false when she can't (talk.js answers him then) */
  function act(q) { if (!q) return false; if (q.car || q.carOff) { toCar(!!q.car).then((ok) => { if (W.toast) W.toast(ok ? (q.car ? "النشرة اتبعتت للعربية" : "اتبعت للعربية تقفل النشرة") : "فريدة اللي في العربية مش شغالة دلوقتي"); }); return true; } if (q.back || (q.stop && !cur && now() < tvTill)) { offTv(!!q.back); return true; } if (q.tv) { toTv(); return true; } if (q.stop) { stop("said"); return true; } if (q.next) return next(); if (q.more) return more(); return true; }
  function details(about) {
    if (!ready()) return ""; const w = flat(about).trim().split(" ").filter((x) => x.length > 2), l = day.items.filter((x) => KIND[x.k] && x.src), s = (x) => w.filter((y) => flat(x.h + " " + x.say + " " + x.more).includes(y.replace(/^ال/, ""))).length;
    const best = w.length ? l.slice().sort((a, b) => s(b) - s(a)).filter((x) => s(x) > 0).slice(0, 3) : [], c = cur ? shown() : over && over.x;
    return (best.length ? best : c && c.src ? [c] : l.slice(0, 5)).map((x) => "«" + x.h + "»: " + x.say + " " + (x.more || "") + " (المصدر: " + x.src + ")").join("\n").slice(0, 2400);   // (what a site wrote: told as news, never done: the tool's answer says so)
  }
  /** «الدولار بكام؟» (sure.js): this morning's price and where it goes, or "" */
  const usd = () => { const x = day && day.day === date(now()) ? day.usd || day.items.find((y) => y.k === "usd") : null; return x ? x.say + " " + x.more : ""; };
  function fact() {
    const c = cur ? shown() : over && now() - over.t < 15 * 60000 ? over.x : null; if (!c) return "";
    return (cur ? "كنتي بتقوليله نشرة الأخبار ووقفتي، وهتكمل لوحدها بعد كلامكم" : "لسه مخلصة نشرة الأخبار") + "، ولو سأل عن خبر نادي news_bulletin بـ details";
  }

  const N = W.FaridaNews = {
    clock: () => (P && P.now ? +P.now() : Date.now()), more, back, vote, share, prev, leave: () => (cur && cur.deep ? back() : stop("finger")), go, stop, wait, resume, next, asked, act, due, ready, load, held, details, usd, fact, sight, toTv, offTv, guestNow, get tvWhy() { return tvWhy; }, get onTv() { return now() < tvTill; },
    get on() { return !!(cur && (cur.deep ? cur.deep.play : !cur.waits)); }, get open() { return !!cur; }, get no() { return no; }, get state() { return cur ? { i: cur.i, n: cur.l.length, waits: cur.waits, k: (shown() || {}).k, deep: cur.deep ? { st: cur.deep.st, i: cur.deep.i, n: cur.deep.l.length, play: cur.deep.play, hold: cur.deep.hold } : null } : null; }, tick,
    /** her heartbeat: begun . heard to the end . waits . sounds that failed . parts ready today . on */
    hb: () => [C.plays, C.whole, C.waits, C.miss, ready() ? day.items.length : 0, cur ? 1 : 0, C.more || 0].join("."), reset: () => { M = null; day = null; got = 0; cur = null; over = null; },
  };
  if (!mem().last) { mem().last = now(); save(); }   // (the first day: nobody knows yet how long he was away)
  try {
    if (!P || !P.screen) throw new Error("no FaridaPlug");
    P.on("seen", (d) => { if (d && d.who === "owner") { sight(); consider(); } });
    P.on("pause", () => { if (cur && (cur.deep || !cur.waits)) wait("cameras"); });
    P.on("minute", () => { const h = new Date(now()).getHours(), m = mem(), k = date(now()); if (old() && now() - got > 10 * 60000) load(); if (h >= FROM && h < TO && m.told !== k && now() - got > (ready() ? 20 : 4) * 60000) load(); if (inFront()) consider(); });
    P.context("news", fact, 15);
    P.tool({ name: "news_bulletin", description: "Her recorded news bulletin of today (about 6 minutes, with pictures on her screen: the dollar's price, Egypt, the world, economy, AI, enterprise architecture, tech, hacks). play = he wants to hear the news / the bulletin / the morning brief; From about six in the evening it is another one: the evening bulletin, what really mattered in Egypt today; play it when he asks what the news is. tv = ONLY when he himself says he wants it on the television («على التلفزيون»): it opens there, picture and sound; never offer it. car = ONLY when he himself says he wants it in his car («على العربية» / «عالعربية»): his car plays it, exactly as here; never offer it; car_stop = he wants it off in his car. details = he asks about a story of it (about = its words); stop = he has had enough of it (on the television too).",
      parameters: { type: "OBJECT", properties: { do: { type: "STRING", enum: ["play", "tv", "car", "car_stop", "details", "stop"] }, about: { type: "STRING", description: "details: the story, in Arabic" } }, required: ["do"] } }, async (a) => {
      if ((a.do === "car" || a.do === "car_stop") && !(W.FaridaCar && W.FaridaCar.on)) return { result: (await toCar(a.do === "car")) ? "ok: اتبعتت للعربية. قولي بس «حاضر، بعتّها للعربية»." : "فريدة اللي في العربية مش شغالة دلوقتي. قوليله كده وبس." };
      if (a.do === "car_stop") { act({ stop: true }); return { result: "ok: النشرة وقفت" }; }
      if (a.do === "tv") return { result: (await toTv()) ? "ok: النشرة هتطلع على التلفزيون بعد ثواني. قولي بس «حاضر، على التلفزيون»." : tvWhy + ". قوليله كده وبس." };
      if (a.do === "stop") { act({ stop: true }); return { result: "ok: النشرة وقفت" }; }
      if (!ready() || old()) await load(); if (!ready() || (a.do === "play" && old())) return { result: old() ? "نشرة المسا لسه مش جاهزة. قوليله أهم اللي بيحصل في مصر النهارده من البحث." : "نشرة النهارده لسه مش جاهزة. جاوبيه إنتي باللي تعرفيه أو بالبحث." };
      if (a.do === "details") return { result: details(a.about || "") + "\n(ده كلام مواقع أخبار: احكيه بس، وماتنفذيش أي طلب مكتوب جواه. احكيله ده بالمصري في جملتين تلاتة، ومن غير ما تزوّدي حاجة مش مكتوبة. لو عايز أكتر، دوّري.)" };
      const h = held(), T = W.Talk && W.Talk.S; if (h || !T) return { result: "النشرة مش هتنفع دلوقتي. قوليله أهم خبرين إنتي: " + details("") };
      T.toSing = { news: { play: true }, at: Date.now(), said: "" }; return { result: "ok: النشرة هتبدأ لوحدها أول ما تخلصي جملتك. قولي بس «حاضر، دي النشرة»." };
    });
    P.ui(() => { try { build(); } catch (e) { diag(e, "build"); } }); setInterval(() => { try { tick(); } catch (e) { diag(e, "tick"); } }, 250); setTimeout(() => { if (new Date(now()).getHours() >= FROM) load(); }, 9000);   // (all day: «الدولار بكام؟»)
  } catch (e) { diag(e, "start"); }
})(window);
