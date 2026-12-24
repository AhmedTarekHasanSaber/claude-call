// voices.js: whose voice is it (build 98).
// He said, Dec 24, 10:07: «عايز فريده باستخدام wishper المحلي او اي اداه تانيه تتعرف علي اصوات اللي بيكلموها و تربطهم بشخصياتهم / ولو العيال حاولوا يضحكوا عليها و يقوللها انهم حد تاني
// تقولهم لا مش هتعرفوا تضحكوا عليا انت فلان مثلا و انا عارفاك كويس».
// At his first breath the sound of his turn goes home (POST nas/farida/voice: the home Wi-Fi only, never out of the house); the house turns it into numbers, keeps no sound, and says whose voice
// it is: this turn alone, and joined with those before it in this talk that sound the same (home-agent/farida_voice.py). What she does with it:
//  · somebody says he is somebody else («أنا ماما») and his voice says who he really is: she laughs and tells him, word for word (line());
//  · before she knows anybody's voice: «أنا ماما», «أنا بابا» in a child's voice (the house hears a child's from a grown-up's: farida_voice.py child()), a man who is «مريم»; who it is then say her eyes;
//  · «أنا مين؟», «عارفة صوتي؟», «أنا مريم ولا سلمى؟»: by the voice; «حافظة صوت مين؟»: the ones she knows;
//  · «احفظي صوتي»: a small chat, one little question after the other, till she knows it (lesson());
//  · who talks is told to her quietly when her eyes don't show it (note()), with what she knows of that person;
//  · her memory learns who said what (`w` of a talk's lines): it isn't put down to whoever stood in front.
// How a voice gets its owner: by her EYES. One known face alone in front of her all through a near turn that had words in it (learn()), in two talks at least: never by what somebody says he is, and
// nobody is asked for anything. A grown-up's voice before a child's face (his mother speaks for him) isn't his, nor the other way round (farida_voice.py fits()). Not sure = nobody is doubted: a brother's face taken for his brother's is her mistake, not his trick, so between two children only the voice may say it.
// No name, no word and no number of a voice goes into a log or a report: only counts.
(function (W) {
  "use strict";
  const SURE = .9, GOOD = .7, HALF = .5, LOW = .1, NOT = .0005, KID = .5, OLD = -.5;   // (KID, OLD: `kid` of the house's answer, over .5 surely a child's voice, under -.5 surely a grown-up's)
  // (voiceprint.py measured them: of 100 who say they are somebody else 88 are told who they are, of 100 who tell the truth 0.2 are doubted)
  const LOUD = 600, MORE = 900, LONG = 300, WAIT = 1100, REST = 5 * 60000, FACE = .5;   // ms of his voice worth a question, and so much more of it another one; frames (6 s); how long his words wait for the answer
  const S = { talk: "", turns: [], eyes: [], busy: null, next: null, off: 0, told: "", tells: 0, tricks: 0, lines: [], day: "", n: null, ms: [], known: 0, v: null, i: {}, why: "", slow: 0, les: null };
  const now = () => (W.FaridaPlug && W.FaridaPlug.clock ? W.FaridaPlug.clock().getTime() : Date.now());
  const list = () => { try { return (W.Faces && (W.Faces.people || W.Faces.list)) || []; } catch (e) { return []; } }, byId = (id) => list().find((p) => p.id === id), named = (id) => { const p = byId(id); return !!(p && !p.unk && String(p.name || "").trim()); };
  const kidOf = (id) => { try { return W.Mind && W.Mind.kid ? W.Mind.kid(id) : null; } catch (e) { return null; } }, nickOf = (id) => { try { return (W.Mind && W.Mind.nick && W.Mind.nick(id)) || ""; } catch (e) { return ""; } };
  const sexOf = (id) => { try { const g = W.Mind && W.Mind.girl ? W.Mind.girl(id) : null, p = byId(id); return g === 1 || g === 0 ? g : p && p.role === "owner" ? 0 : null; } catch (e) { return null; } };
  function counts() { const d = new Date(now()).toDateString(); if (S.day !== d || !S.n) { S.day = d; S.n = { heard: 0, sure: 0, maybe: 0, none: 0, trick: 0, who: 0, eyes: 0, new: 0 }; } return S.n; }
  const mark = (m) => { try { if (V.mark) V.mark(m); } catch (e) {} };

  // ---- his words: does he say who he is, or ask her who he is?
  const flat = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/([^\s])\1{2,}/gu, "$1").replace(/[^\p{L}\p{N}\s؟?]/gu, " ").replace(/[؟?]/g, " ؟ ").toLowerCase().replace(/\s+/g, " ").trim();
  const DAD = /^(?:بابا|باباكي|ابوكي|dad|daddy|baba)$/, MUM = /^(?:ماما|مامتك|امك|mom|mommy|mum|mummy|mama)$/, KIN = /^(?:تيته|تيتا|جدو|عمو|خالو|خالتو|طنط|عمتو|نانا)$/;
  /** what the people are called: [{id, w: [words]}], the longest first */
  function names() {
    const l = [], add = (id, t) => { const w = flat(t).split(" ").filter(Boolean); if (w.length && w[0].length > 1 && !l.some((x) => x.id === id && x.w.join(" ") === w.join(" "))) l.push({ id, w }); };
    for (const p of list()) { if (!named(p.id)) continue; add(p.id, p.name); const w = flat(p.name).split(" "); if (w.length > 1 && !/^(?:عبد|ابو|ام|ست|نور)$/.test(w[0])) add(p.id, w[0]); const n = nickOf(p.id); if (n) add(p.id, n); }
    return l.sort((a, b) => b.w.length - a.w.length);
  }
  const grown = (id) => !kidOf(id);
  /** the one of a kind in the house: «بابا» = its owner, «ماما» = the one called so, or its only grown-up woman */
  function kin(w) {
    const l = list().filter((p) => named(p.id) && grown(p.id));
    if (DAD.test(w)) { const o = l.filter((p) => p.role === "owner" && sexOf(p.id) !== 1); return o.length ? [o[0].id] : []; }
    if (MUM.test(w)) { const m = l.filter((p) => MUM.test(flat(p.name)) || MUM.test(flat(nickOf(p.id)))), f = l.filter((p) => p.role !== "guest" && sexOf(p.id) === 1); return m.length ? [m[0].id] : f.length === 1 ? [f[0].id] : []; }
    return [];
  }
  /** a name (or بابا, ماما, تيتة …) at this word → {ids, kin, len, said}, or null */
  function at(w, i, l) {
    if (i >= w.length) return null; const x = w[i];
    if (DAD.test(x) || MUM.test(x) || KIN.test(x)) { const m = l.filter((y) => y.w.length === 1 && y.w[0] === x); return { ids: m.length ? m.map((y) => y.id) : kin(x), kin: true, len: 1, said: x }; }
    for (const y of l) if (y.w.every((z, k) => w[i + k] === z || (k === y.w.length - 1 && w[i + k] && w[i + k].replace(/[اه]$/, "ه") === z.replace(/[اه]$/, "ه")))) { const n = y.w.length; return { ids: [...new Set(l.filter((q) => q.w.length === n && q.w.every((z, k) => y.w[k] === z)).map((q) => q.id))], kin: false, len: n, said: w.slice(i, i + n).join(" ") }; }
    return null;
  }
  const FILL = /^(?:اسمي|ابقي|اكون|هنا|بقي|بقا|اصلا|والله|بجد|طلعت|هو|هي|يعني|بس|اهو|انا)$/;
  // … «أنا مريم» and there it ends, or he goes on speaking of himself or to her. («أنا ماما قالتلي ألعب»، «أنا مريم ضربتني»: they tell her about somebody, that is no trick)
  const AFTER = /^(?:؟|يا|فريده|مش|لا|ولا|صدقيني|والله|بجد|اهو|اهي|هنا|جيت|جيتلك|رجعت|بكلمك|بتكلم|عارفاني|فاكراني|عرفتيني|انتي|انت|انا|ازيك|ازايك|عامله|اخبارك|عا[يو]ز\S*|نفسي|ممكن|قولي\S*|اللي|صاحبتك|صاحبك|حبيبتك|حبيبك|سلام|صباح|مساء|هاي|هالو|العبي\S*|احكي\S*|غني\S*|شغلي\S*|افتحي\S*|هاتي\S*|اطفي\S*|طفي\S*|اقفلي\S*|قفلي\S*|ولعي\S*|وطي|علي|ارفعي|نزلي\S*|وقفي\S*|ابعتي\S*|رجعي\S*|ارسمي\S*|صوريني|صورينا|اعملي\S*|وريني\S*|اسكتي|نامي|اصحي|تعالي|بصي|اسمعي\S*|خلي\S*|سيبي\S*|ساعديني|فكريني|وحشتيني|بحبك|بس|خلاص|طيب|طب|تمام|ايوه|اه|معاكي|كده|دلوقتي|النهارده|و(?:عا[يو]ز\S*|نفسي|جيت|انتي|انت|بحبك|وحشتيني|الله|دي|ده|انا|صوتي|مش))$/;
  const TEACH = /(?:^| )(?:احفظي|اتعلمي|سجلي|خزني|تحفظي|تتعلمي|تسجلي|احفظيلي|هتحفظي) (?:صوتي|صوتنا|اصواتنا|صوت)(?: |$)/, KNOWS = /(?:^| )(?:حافظه|عارفه|حفظتي|تعرفي|بتعرفي|هتعرفي|فاكره|بتميزي|اتعلمتي) (?:صوت|اصوات)(?: |نا |نا$|$)/;
  const WHO = /(?:^| )(?:انا (?:ابقي |اكون |ياتري |يا تري )?مين|مين (?:انا|بيكلمك|بيتكلم|اللي (?:بيكلمك|بيتكلم|معاكي)|معاكي|صاحب\S* الصوت)|صوت مين|(?:عارفه|عرفتي|حافظه|حفظتي|فاكره|اعرفي|تعرفي|بتعرفي|هتعرفي|سامعه|ميزتي|بتميزي) صوتي|من صوتي|اسمي ايه|(?:عارفاني|عرفتيني|فاكراني|تعرفيني|هتعرفيني|اعرفيني)(?= (?:؟|يا|انا|مين|ولا|من|لو|ايوه|لا)|$))(?: |$)/;
  /** → {who: [ids], kin, said, not: [ids]} he says who he is (or who he isn't) · {ask: true, of: [ids], voice} he asks her · {teach: true, of} «احفظي صوتي» · {has: [ids]} «حافظة صوت بابا؟», none = whose? · null */
  function asked(text, o) {
    const t = flat(text), w = t.split(" "); if (!w[0] || w.length > 24) return null; const game = !!(o && o.game), l = names();
    let c = null, no = null, q = null; const vo = /صوت/.test(t);
    if (!game && w.length <= 14) for (let i = 0; i < w.length; i++) if (/^(?:صوت|اصوات|اصواتنا|صوتنا)$/.test(w[i])) { const x = at(w, i + 1, l) || (w[i + 1] === "ال" ? at(w, i + 2, l) : null), h = w.slice(0, i + 1).join(" "); if (TEACH.test(h)) return { teach: true, of: x ? x.ids : [] }; if (KNOWS.test(h) && (x || !w[i + 1] || /^(?:؟|مين|كل|حد|ولادي|العيال|البنات|كام|فينا|نا)$/.test(w[i + 1]))) return { has: x ? x.ids : [], any: !x }; }
    if (!game && w.length <= 12 && TEACH.test(t)) return { teach: true, of: [] };
    for (let i = 0; i < w.length; i++) {
      const me = w[i] === "انا" || w[i] === "im" || (w[i] === "i" && /^(?:m|am)$/.test(w[i + 1] || "")), by = /^(?:اسمي|معاكي|معاك)$/.test(w[i]) && (i === 0 || w[i - 1] !== "انا" || w[i] === "اسمي"); if (!me && !by) continue;
      let k = i + (w[i] === "i" ? 2 : 1), neg = false; for (let f = 0; f < 3 && FILL.test(w[k] || "") && !at(w, k, l); f++) k++;
      if (w[k] === "مش") { neg = true; k++; if (w[k] === "اسمي") k++; }
      const x = at(w, k, l); if (!x) continue; const rest = w.slice(k + x.len), a = rest[0] || "";
      if (!neg && (a === "ولا" || (a === "؟" && w[k + x.len + 1] === "ولا"))) { const y = at(w, k + x.len + (a === "؟" ? 2 : 1), l); if (y || !rest[1]) { q = { ask: true, of: x.ids.concat(y ? y.ids : []), voice: vo }; continue; } }   // «أنا مريم ولا سلمى؟»
      if (neg) { if (!rest.length || AFTER.test(a) || at(w, k + x.len, l)) no = (no || []).concat(x.ids); continue; }
      if (a === "؟" && !rest.slice(1).some((z) => z !== "؟")) { q = { ask: true, of: x.ids, voice: vo }; continue; }   // «أنا مريم؟»
      if (rest.length && !AFTER.test(a) && w[i] !== "اسمي" && w[k - 1] !== "اسمي") continue;
      if (a === "مش" && rest[1] && !at(rest, 1, l) && !FILL.test(rest[1])) continue;   // «أنا مريم مش بتلعب معايا»
      c = x;
    }
    if (c) return { who: c.ids, kin: c.kin, said: c.said, not: no || [] }; if (q && !game) return q; if (no) return { who: [], kin: false, said: "", not: no };
    return !game && w.length <= 12 && WHO.test(t) ? { ask: true, of: [], voice: vo || /بيكلمك|بيتكلم/.test(t) } : null;
  }

  // ---- her eyes, twice a second: who stands in front of her
  function look() {
    if (W.FaridaAsleep) return; const F = W.Faces, t = now(), l = (F && F.S && F.S.tracks) || [], ids = []; let strange = 0, top = 0;
    for (const x of l) if (x.pid && named(x.pid)) { if (!ids.includes(x.pid)) ids.push(x.pid); top = Math.max(top, +x.top || 0); } else strange++;
    S.eyes.push({ at: t, ids, strange, top }); while (S.eyes.length > 120) S.eyes.shift();
  }
  const front = () => S.eyes[S.eyes.length - 1] || { ids: [], strange: 0, top: 0 };
  /** who stood in front of her all through that turn, only people she knows → {ids, top} or null */
  function stood(r) {
    const l = S.eyes.filter((e) => e.at >= r.at - 700 && e.at <= r.till + 700); if (l.length < 3 || l.some((e) => e.strange || !e.ids.length)) return null;
    return { ids: [...new Set(l.flatMap((e) => e.ids))], top: Math.max(...l.map((e) => e.top)) };
  }
  /** … and it was one alone → {id, top} or null */
  function alone(r) { const x = stood(r); return x && x.ids.length === 1 ? { id: x.ids[0], top: x.top } : null; }

  // ---- a turn of his: its sound goes home, the answer comes back
  function begin() { S.talk = Date.now().toString(36); S.turns = []; S.les = null; S.told = ""; S.tells = S.tricks = 0; S.lines = []; S.next = null; }
  const rests = () => Date.now() < S.off;
  /** talk.js, at his breath and at his turn's end: {from, n (frames), u: his ask, ms: how long he was loud in it, far, over: said over her own voice (then `clean`: from this frame on she is silent, and only that is sent), tv, end, sound(a, b) → {ulaw|pcm, fmt}} */
  function turn(o) {
    if (!S.talk || !V.post) return; let r = S.turns.find((x) => x.id === o.from);
    if (!r) { r = { id: o.from, at: now() - (o.now - o.from) * 20, sent: 0, ans: null, cbs: [] }; S.turns.push(r); if (S.turns.length > 12) S.turns.shift(); }
    Object.assign(r, { u: o.u, ms: Math.max(r.ms || 0, o.ms), far: !!o.far, over: r.over || !!o.over, tv: !!o.tv, end: r.end || !!o.end, till: now(), n: o.n, from: Math.max(r.id, o.clean || 0), sound: o.sound }); go(r);
  }
  const wants = (r) => (r.ms >= LOUD && (!r.sent || r.ms >= r.sent + MORE)) || (r.must && !r.sent && r.ms >= 250);
  function go(r) {
    if (rests() || !wants(r)) return; if (S.busy) { S.next = r; return; }
    const x = r.sound(Math.max(r.from, r.n - LONG), r.n); if (!x) return; const e = front(), talk = S.talk, t0 = Date.now(); r.sent = r.ms; S.busy = r;
    V.post("farida/voice", Object.assign(x, { talk, turn: String(r.id), near: e.ids.slice(0, 6), strange: e.strange > 0 }), 4000).then((a) => { S.slow = 0; if (talk !== S.talk || !a || !Array.isArray(a.j)) return; S.ms = S.ms.concat(Date.now() - t0).slice(-21); got(r, a); },
      (er) => { S.slow = er && er.code === -1 ? S.slow + 1 : 0; S.off = Date.now() + (S.slow ? Math.min(REST, 15000 * 2 ** S.slow) : REST); S.why = String((er && (er.code || er.message)) || "no").replace(/[^\w]/g, "").slice(0, 8); mark("vox-no"); })   // (not at home, or the house isn't ready: a rest, and she goes on as without it. Only slow this time: half a minute, longer when it stays so)
      .then(() => { S.busy = null; const n = S.next; S.next = null; if (n && S.turns.includes(n)) go(n); learn(r); call(r); });
  }
  const call = (r) => { for (const f of r.cbs.splice(0)) try { f(); } catch (e) {} };
  const best = (l) => (l && l[0]) || ["", 0];
  function got(r, a) {
    const n = counts(), b = best(a.j), was = r.ans; r.ans = a; S.known = a.k || 0; if (a.v) S.v = a.v; if (was) { n[was.is]--; n.heard--; }
    a.is = b[1] >= SURE && named(b[0]) ? "sure" : b[1] >= HALF ? "maybe" : "none"; n.heard++; n[a.is]++; mark("vox-" + a.is + "." + (a.n || 0));
    if (a.is === "sure") for (const x of S.lines) if (x.u === r.u) owns(x.l, b[0]);
  }
  const of = (u) => { for (let i = S.turns.length - 1; i >= 0; i--) { const r = S.turns[i]; if (r.u === u || (u && (u.parts || []).some((j) => j.from >= r.id && j.from <= r.n))) return r; } return null; };
  /** his words need the voice and it is on its way (in a lesson: whether the house has learnt it now, too): how long they still wait (ms) */
  function wait(u) { const r = of(u); if (!r || rests()) return 0; if (!r.ans && !r.sent) { r.must = true; go(r); } if (!(S.busy === r || S.next === r || (S.les && r.learnt && r.got == null))) return 0; if (!u.voxAt) u.voxAt = Date.now(); return Math.max(0, WAIT - (Date.now() - u.voxAt)); }
  function then(u, ms, fn) { const r = of(u); let done = false; const f = () => { if (!done) { done = true; fn(); } }; if (r) r.cbs.push(f); setTimeout(f, ms); }

  // ---- how a voice gets its owner
  /** his final words are known: there were some in this ask (q: what asked() found in them). Whoever says he is somebody else than the one who stands there teaches her nothing */
  function words(u, n, q) { for (const r of S.turns) if (r.u === u) { if (q && (q.who || q.not)) { r.claim = q.who && (q.who.length || q.kin) ? q.who : null; r.deny = q.not || []; } r.n2 = n; if (n >= 2) { r.words = true; learn(r); } } }
  function learn(r) {
    if (r.learnt || !r.words || !r.end || !r.ans || r.over || r.far || r.tv || r.trick || S.busy === r || S.next === r || !((r.ans.sec || 0) >= 1.2)) return; const e = alone(r); if (!e || e.top < FACE) return;   // (a face she is sure of: sisters look alike, and a voice must not get the other one's name)
    if ((r.claim && !r.claim.includes(e.id)) || (r.deny && r.deny.includes(e.id))) return; const L = S.les && S.les.id === e.id ? S.les : null; if (L && alien(r, e.id)) L.odd++;
    r.learnt = true; V.post("farida/voice", Object.assign({ talk: S.talk, turn: String(r.id), eyes: e.id }, L ? { lesson: L.had && L.odd > 1 ? "new" : true } : {}), 4000).then((a) => { const n = counts(); n.eyes++; r.got = (a && a.got) || ""; r.whose = (a && a.of) || ""; if (r.got === "known") n.new++; if (a && a.k != null) S.known = a.k; }, () => { r.got = ""; }).then(() => call(r));
  }

  // ---- who said it, for her memory
  const owns = (l, id) => { l.w = l.w && l.w !== id ? "?" : id; };
  function said(u, l) { if (!l) return; S.lines.push({ u, l }); if (S.lines.length > 300) S.lines.shift(); const r = of(u), a = r && r.ans; if (a && a.is === "sure") owns(l, a.j[0][0]); }
  /** everybody she was sure to hear in this talk */
  const heard = () => [...new Set(S.lines.map((x) => x.l.w).filter((x) => x && x !== "?"))];

  // ---- what she says of it. «#» = who it really is, «@» = who he says he is, «$» = the ones in front of her, «+» = a question, {to a girl or a woman|to a boy or a man}
  const LINES = {
    trick: ["لا {مش هتعرفي تضحكي|مش هتعرف تضحك} عليا! {إنتي|إنت} # وأنا {عارفاكي|عارفاك} كويس!", "@؟ لا لا لا! ده صوت #، وأنا {عارفاكي|عارفاك} كويس!", "هاهاها! {بتضحكي|بتضحك} عليا يا #؟ ده أنا حافظة صوتك!", "يا # {يا شقية|يا شقي}! {فاكراني|فاكرني} مش هعرفك؟ أنا أعرفك من صوتك ولو وسط مليون واحد!"],
    many: ["لا مش هتعرفوا تضحكوا عليا! {إنتي|إنت} # وأنا {عارفاكي|عارفاك} كويس!"],
    seen: ["لا {مش هتعرفي تضحكي|مش هتعرف تضحك} عليا! {إنتي|إنت} #، وأنا {شايفاكي|شايفاك} قدامي أهو!", "هاهاها! {بتضحكي|بتضحك} عليا يا #؟ وشك قدام عيني أهو، وأنا {عارفاكي|عارفاك} كويس!"],
    few: ["لا مش هتعرفوا تضحكوا عليا! أنا شايفاكم قدامي أهو: $، ومفيش @ هنا خالص!", "هاهاها! @ مين بس؟ ده أنا شايفة $ قدامي، وعارفاكم كويس!"],
    man: ["@؟ هاهاها! صوت @ تخين، والصوت ده صغنن وحلو أوي! مين اللي بيضحك عليا؟", "لا مش هتعرفوا تضحكوا عليا! ده مش صوت @ خالص! مين الشقي اللي بيكلمني؟"],
    child: ["@؟ هاهاها! ده صوت صغنن وحلو أوي، مش صوت @! مين اللي بيضحك عليا؟", "لا مش هتعرفوا تضحكوا عليا! ده صوت حد صغنن خالص، مش @! مين الشقي اللي بيكلمني؟"],
    kid: ["@؟ هاهاها! صوت @ رفيع وحلو، وده صوت راجل كبير! مين اللي بيضحك عليا؟"],
    not: ["لا {مش هتعرفي تضحكي|مش هتعرف تضحك} عليا! {إنتي|إنت} # ونص، وأنا {عارفاكي|عارفاك} كويس!"],
    again: ["طيب يا @، بس صوتك هو هو صوت # بالظبط! {تحبي|تحب} نلعب إيه بقى؟", "ماشي ماشي، هعمل نفسي مصدقة إن ده @! نعمل إيه سوا دلوقتي؟"],
    odd: ["@ بجد؟ الصوت ده مش زي صوت @ خالص! مين اللي بيكلمني؟"],
    who: ["{إنتي|إنت} #! عرفتك من صوتك على طول!", "# طبعًا! ده أنا حافظة صوتك!", "يا #، هو أنا ممكن أنسى صوتك؟"],
    along: ["ماشي ماشي، هعمل نفسي مصدقة إن ده @! نعمل إيه سوا دلوقتي؟", "طيب يا @ يا قمر! نلعب إيه بقى؟"],
    maybe: ["صوتك زي صوت #! صح ولا أنا غلطانة؟", "أعتقد إن ده صوت #، صح كده؟"],
    face: ["{إنتي|إنت} #! بس عرفتك من وشك، صوتك لسه بتعلمه. {كلميني|كلمني} شوية كمان وهحفظه!"], faint: ["{إنتي|إنت} #! عرفتك من وشك، صوتك مش باين أوي المرة دي."], none: ["الصوت ده لسه مش حافظاه! مين اللي بيكلمني؟"],
    yes: ["أيوه، حافظة صوت #! أعرفه من بين مليون صوت."], no: ["صوت # لسه بتعلمه. {خليها تقف|خليه يقف} قدامي {لوحدها وتكلمني|لوحده ويكلمني} شوية، وهحفظه!"], list: ["حافظة صوت $!"], empty: ["لسه بتعلم أصواتكم! كل واحد يقف قدامي لوحده ويكلمني شوية، وهحفظ صوته."],
    // «احفظي صوتي» (chat, longer: for her Google voice, she answers what was said in her own words and asks on)
    start: ["حاضر يا #! {خليكي|خليك} قدامي واحكيلي: +"], bring: ["حاضر! {خليها تقف|خليه يقف} قدامي {لوحدها وتقول|لوحده ويقول}: أنا أهو!"], one: ["عشان أحفظ صوت حد، لازم يقف قدامي لوحده. مين هيبدأ؟"], 
    chat: ["(إنتي بتحفظي صوت # دلوقتي، وبتسأليه{ا|} أسئلة صغيرة. ردّي على اللي قال{ته|ه} بجملة قصيرة حلوة من قلبك، وبعدها على طول اسألي{ها|ه} السؤال ده بالظبط: «+» من غير أدوات.)"],
    longer: ["(إنتي بتحفظي صوت # دلوقتي، ومحتاجة تسمعي منه{ا|} جملة طويلة. ردّي على اللي قال{ته|ه} بكلمتين حلوين، وبعدها على طول قولي{لها|له} بالظبط: «*» من غير أدوات.)"],
    mix: ["أنا سامعة صوت @ كمان! عايزة أسمع صوتك {إنتي لوحدك|إنت لوحدك} يا #: +"],
    done: ["خلاص يا #، حفظت صوتك! {جربي تقولي إنك|جرب تقول إنك} حد تاني، و{شوفي هعرفك|شوف هعرفك} ولا لأ!"], have: ["ده أنا حافظة صوتك من زمان يا #! {جربي تقولي إنك|جرب تقول إنك} حد تاني، ومش {هتعرفي تضحكي|هتعرف تضحك} عليا!"],
    later: ["كفاية كده دلوقتي يا #. وكل ما {تكلميني|تكلمني} هعرف صوتك أكتر!"], rest: ["مش هعرف أحفظ أصوات دلوقتي، نجرب كمان شوية؟"],
  };
  const ASKS = ["إيه أكتر أكلة {بتحبيها|بتحبها}، وليه؟", "{عملتي|عملت} إيه النهارده من أول ما {صحيتي|صحيت}؟", "لو {معاكي|معاك} عصاية سحرية، أول حاجة {هتعمليها|هتعملها} إيه؟", "إيه أحلى مكان {روحتيه|روحته} في حياتك؟", "مين أكتر واحد بيضحكك، وبيعمل إيه؟", "نفسك {تعملي|تعمل} إيه الأسبوع ده؟", "إيه أحلى لعبة {بتحبي تلعبيها|بتحب تلعبها}، وبتتلعب إزاي؟", "إيه أكتر حاجة {فرحتي|فرحت} بيها قريب؟"];
  const TELL = ["احكيلي أكتر شوية بقى، عايزة أسمع صوتك كتير!", "{قوليلي|قولي} جملة طويلة أوي، زي حكاية صغيرة!", "{وصفيلي|وصفلي} أوضتك: فيها إيه؟"];
  const gx = (t, g) => t.replace(/\{([^|}]*)\|([^|}]*)\}/g, (_, f, m) => (g === 1 ? f : m));
  const nameOf = (id) => { const p = byId(id); return !p ? "" : p.role === "owner" && V.call && V.call() ? V.call() : String(p.name).trim(); };
  const several = (ids) => { const l = ids.map(nameOf).filter(Boolean); return l.length < 2 ? l.join("") : l.slice(0, -1).join(" و") + " و" + l[l.length - 1]; };
  function say(kind, id, other, ids) {
    const l = LINES[kind], i = S.i[kind] = ((S.i[kind] == null ? -1 : S.i[kind]) + 1) % l.length, nick = kind === "trick" && i > 1 ? nickOf(id) : ""; let t = l[i];
    if (t.includes("+")) { S.i.ask = ((S.i.ask == null ? -1 : S.i.ask) + 1) % ASKS.length; t = t.replace("+", ASKS[S.i.ask]); }
    if (t.includes("*")) { S.i.tell = ((S.i.tell == null ? -1 : S.i.tell) + 1) % TELL.length; t = t.replace("*", TELL[S.i.tell]); }
    return gx(t, sexOf(id)).replace(/#/g, nick || nameOf(id)).replace(/@/g, other || "").replace(/\$/g, several(ids || [])).replace(/[«»]/g, t.startsWith("(") ? "$&" : "");
  }
  const KINS = { "تيته": "تيتة", "تيتا": "تيتة" }, MEN = /^(?:جدو|عمو|خالو)$/;   // (as it is written, for her voice)
  /** who it really is, against who he says he is → {id, by: "voice" | "not"} · {ids, by: "eyes"} the ones who stand there · {odd: "man" | "child" | "kid" | "odd"} surely not that one's voice, nor
   *  anybody's she knows · null: believed, or not sure. Nobody is ever doubted by her eyes alone: the voice must have been heard, and be a child's where a grown-up is claimed (how HIGH it lies says that of
   *  men only: women and children both speak around 250 Hz). So a mother who speaks from behind her children is believed.
   *  (measured on open recordings: of 5000 turns of grown-ups whose voice the house doesn't know yet none was taken for one of its children, .7 and a child's voice both; of its children who said they were
   *  their mother 98 of 100 were told who they are. kid over .5: no Egyptian woman, 6 of 100 other Arab women; over 1: 1 of 100. hz: men mostly 100-170, women 200-320, Egyptian children of 2-8 half of them
   *  over 250, 0.2 % under 160) */
  function trick(r, q) {
    const a = r && r.ans; if (!a) return null; const eye = stood(r), one = eye && eye.ids.length === 1 ? eye.ids[0] : "", C = q.who, v = a.v || {}, p = new Map(a.o || []), knows = (i) => (v[i] || 0) > 0, child = (i) => !!kidOf(i), hz = (a.sec >= .5 && a.hz) || 0, y = a.kid == null ? NaN : +a.kid;   // (o: by the voice alone. A face she took for his brother's must not speak against him)
    const guest = S.eyes.some((e) => e.at >= r.at - 700 && e.at <= r.till + 700 && e.strange), sure = guest ? .95 : GOOD;   // (somebody she doesn't know stands there: a visitor may have a voice like one of the house, or the same name)
    if (!C.length && !q.kin) { const b = (a.o || [])[0] || ["", 0]; return b[1] >= SURE && q.not.includes(b[0]) && !(one && !q.not.includes(one)) ? { id: b[0], by: "not" } : null; }   // «أنا مش مريم»
    if (one && C.includes(one)) return null; const own = Math.max(0, ...C.map((i) => p.get(i) || 0)); if (own >= HALF) return null;
    const b = (a.o || []).find(([i]) => !C.includes(i)) || ["", 0], some = C.some(knows), big = C.length ? C.every((i) => !child(i)) : q.kin, man = C.length ? C.every((i) => !child(i) && sexOf(i) === 0) : DAD.test(q.said) || MEN.test(q.said);
    if (b[1] >= sure && named(b[0]) && (some ? own <= LOW : (big && child(b[0]) && y >= 0) || (one === b[0] && eye.top >= FACE && b[1] >= .95 && a.n >= 2 && (a.z || 0) >= .8 && !guest && !r.far))) return { id: b[0], by: "voice" };   // (a child whose voice the house doesn't know yet may be a sister who sounds like this one: only when the face in front, alone, and two turns so near to her voice say the same)
    if (some && own > LOW) return null; if (guest) return null;
    const kids = big && y >= KID && eye && eye.ids.every(child), dad = !big && one && !child(one) && sexOf(one) === 0 && y <= OLD && hz && hz < 160;   // two children's faces are too near each other: only the voice may say it between them
    if ((kids || dad) && eye.top >= FACE && !r.far && (some || !(one && knows(one) && (p.get(one) || 0) < .3))) return { ids: eye.ids, by: "eyes" };
    if (big && (y >= 1 || (man && y >= 0 && hz >= 250))) return { odd: man ? "man" : "child" }; if (!big && y <= OLD && hz && hz < 150) return { odd: "kid" };
    return some && a.sec >= 1.5 && own <= NOT && b[1] < HALF && C.every((i) => (v[i] || 0) >= 5) ? { odd: "odd" } : null;
  }
  /** his final words → the sentence she answers with, word for word, or "" (she answers as always). His words may come in two pieces: the same thing said twice is answered with the same sentence */
  function line(u, q) { const k = q.teach ? "teach" : q.has ? "has" : q.ask ? "ask" : "who"; if (u.vox && u.vox.k === k) return u.vox.t; const t = line1(u, q); if (t) u.vox = { k, t }; return t; }
  function line1(u, q) {
    const r = of(u), a = r && r.ans, f = front(), eye = r ? alone(r) : null, v = (a && a.v) || S.v;   // (v: whose voices the house knows. Two words are too short to be sent there: the last answer still says it)
    if (q.teach) {
      if (rests()) return say("rest"); S.les = { id: "", n: 0, miss: 0, had: false, odd: 0, fit: 0, mix: 0, at: now() }; const w = q.of[0], one = eye ? eye.id : f.ids.length === 1 && !f.strange ? f.ids[0] : ""; mark("vox-les");
      if (w && w !== one) return say("bring", w); if (!one) return say("one"); if ((v || {})[one] && !alien(r, one)) { S.les = null; return say("have", one); } S.les.id = one; S.les.had = !!(v || {})[one]; S.les.odd = S.les.had ? 1 : 0; return say("start", one);
    }
    if (q.has) { if (!v) return ""; const l = Object.keys(v).filter((i) => v[i] && named(i)); return q.any ? (l.length ? say("list", "", "", l) : say("empty")) : q.has.some((i) => v[i]) ? say("yes", q.has.find((i) => v[i])) : say("no", q.has[0]); }
    if (q.ask) {
      const b = best(a && a.j), sure = named(b[0]) && (b[1] >= SURE || (b[1] >= .8 && a.n > 1)), may = named(b[0]) && b[1] >= HALF && (!q.of.length || q.of.includes(b[0]));
      if (sure || may) { counts().who++; mark("vox-who"); return say(sure ? "who" : "maybe", b[0]); }
      if (!q.voice || !v || q.of.length) return ""; const e = eye && eye.top >= FACE ? eye.id : ""; counts().who++; if (e) return say(v[e] ? "faint" : "face", e); return f.ids.length || f.strange ? "" : say("none");   // («عارفة صوتي؟» before she does: what is true)
    }
    const x = trick(r, q); if (!x) return ""; const other = KINS[q.said] || (q.kin ? q.said : q.who.length ? nameOf(q.who[0]) : ""); r.trick = true; counts().trick++; S.tricks++;
    if (x.odd) { mark("vox-odd"); return S.tricks > 2 ? say("along", "", other) : say(x.odd, q.who[0], other); }
    mark("vox-trick"); u.trick = x.by; if (x.by === "eyes" && S.tricks > 1) return say("along", "", other);   // (by her eyes she says it once: whoever insists may be right)
    if (x.ids) { if (x.ids.length > 1) return say("few", "", other, x.ids); x.id = x.ids[0]; }
    if (S.tricks > 2 && x.by !== "not") return say("again", x.id, other); const kids = f.ids.filter((i) => kidOf(i)).length; return say(x.by === "not" ? "not" : x.by === "eyes" ? "seen" : S.tricks === 1 && kids > 1 ? "many" : "trick", x.id, other);
  }
  // ---- «احفظي صوتي»: the one who stands there tells her this and that, one small question after the other, till the house knows the voice (three turns, five seconds of speech)
  /** a voice she has for him, and this turn isn't it at all: hoarse, from far away, or it was somebody else's from the start (two such turns: he teaches her his own now) */
  const alien = (r, id) => { const a = r && r.ans, x = a && a.sec >= 1 && (a.o || []).find((y) => y[0] === id); return !!(a && a.sec >= 1 && (a.v || {})[id] && (x ? x[1] : 0) < .02); };
  const own = (r, id) => { const a = r && r.ans, x = a && a.sec >= 1 && (a.o || []).find((y) => y[0] === id); return x ? x[1] : 0; };
  const lesson = () => { if (S.les && now() - S.les.at > 90000) S.les = null; return !!S.les; };
  function teach(u) {
    if (!lesson()) return ""; const L = S.les, r = of(u), v = (r && r.ans && r.ans.v) || S.v || {}, f = front(), e = r ? alone(r) : null, id = e ? e.id : f.ids.length === 1 && !f.strange ? f.ids[0] : ""; L.at = now();
    if (rests() || !r) { S.les = null; return ""; }
    if (L.id && ((!L.had && v[L.id]) || /^(?:known|again|moved)$/.test(r.got || ""))) { const i = L.id; S.les = null; return say("done", i); }   // (a new print, made in this lesson: only then)
    if (!id) { if (++L.miss > 2) { S.les = null; return ""; } return say("one"); }
    if (L.id !== id) { Object.assign(L, { id, n: 0, had: !!v[id], odd: v[id] ? 1 : 0, fit: 0, mix: 0 }); if (v[id] && !alien(r, id)) { S.les = null; return say("have", id); } return say("start", id); }
    if (L.had && own(r, id) >= HALF && ++L.fit > 1) { S.les = null; return say("have", id); }   // (it was his voice all the same: the first turn was only an unclear one)
    if (r.got === "other") { if (++L.mix > 1) { S.les = null; return say("later", id); } if (r.whose && named(r.whose)) return say("mix", id, nameOf(r.whose)); }   // (his sister answers for him)
    if (++L.n > 7) { S.les = null; return say("later", id); } return { note: say((r.n2 || 0) < 3 || ((r.ans && r.ans.sec) || 0) < 1.2 ? "longer" : "chat", id) };   // (she answers what he said, in her own words, and asks on)
  }

  /** who talks, for her to know and not to say: once for each one, when the voice is sure and her eyes don't show it. (This turn's voice isn't here yet: whose the sentence before it was) */
  function note(u) {
    let r = of(u), late = false; if (!r || !r.ans) { const i = r ? S.turns.indexOf(r) : S.turns.length, w = i > 0 && S.turns[i - 1]; if (w && w.ans && w.u !== u && now() - w.till < 60000) { r = w; late = true; } }
    const a = r && r.ans, b = best(a && a.j); if (!a || a.is !== "sure" || b[0] === S.told) return ""; const e = front(), id = b[0], p = byId(id); if (!p) return "";
    if (e.ids.length === 1 && e.ids[0] === id && !e.strange) { S.told = id; return ""; } if (++S.tells > 6) return ""; S.told = id;
    const g = sexOf(id), k = kidOf(id), nick = nickOf(id); let more = []; try { more = (W.Mind && W.Mind.about ? W.Mind.about(p, nameOf(id)) : []) || []; } catch (x) {}
    return "(من ودانك، معلومة بس مش كلام تقوليه: " + (late ? "اللي قال الجملة اللي قبل دي " : "اللي بيكلمك دلوقتي ") + nameOf(id) + (k ? (g === 1 ? "، بنت من ولاد البيت" : g === 0 ? "، ولد من ولاد البيت" : "، من ولاد البيت") : "") + "، إنتي " + (g === 1 ? "عارفاها من صوتها" : "عارفاه من صوته") + (nick ? "، واسم الدلع: " + nick : "") + (more.length ? ". " + more.slice(0, 4).join(". ") : "") + ")";
  }

  /** heartbeat `vox`: turns heard . sure . maybe . tricks caught . «أنا مين؟» . told by her eyes . voices she knows . ms there and back (middle), or why not */
  function hb() { const n = counts(), l = S.ms.slice().sort((a, b) => a - b); return [n.heard, n.sure, n.maybe, n.trick, n.who, n.eyes, S.known, rests() ? S.why || "no" : l.length ? l[l.length >> 1] : "-"].join(".").slice(0, 24); }
  const V = W.FaridaVoices = { S, LINES, ASKS, TELL, post: null, mark: null, call: null, begin, turn, wait, then, words, asked, line, lesson, teach, endLesson: () => { S.les = null; }, note, said, heard, look, of, alone, hb, off: () => rests() };
  if (typeof document !== "undefined") setInterval(() => { try { look(); } catch (e) {} }, 500);
})(typeof window !== "undefined" ? window : globalThis);
