// carry.js, build 110: «قولي لماما لما تيجي إني جعانة»: a message left with her for somebody of the house who isn't there. She keeps it on the tablet, and the moment she sees that face she says who it is
// from and all of it. (Before it she answered «حاضر» and nothing was kept: what she says she does, she really does.)
//  · A face she doesn't know can't be told apart when it comes: she says so at once, she never promises it.
//  · It is kept at the moment she promises it, from his final words (put()): never guessed afterwards from what was said. Its words are in no log; two days, then it is dropped. At home only.
//  · Said when that face is in front, she is awake and nobody talks, plays or sings; not at night, not silent. Nothing was heard of it = again later.
//   FaridaCarry.line(words, {front: [ids], last}) → {k, say | tell} or null · .put(key, tos, from) · .drop(id) · .due(id) · .list()
(function (W) {
  "use strict";
  const KEY = "farida.carry", DAY = 24 * 3600000, TTL = 2 * DAY, MAX = 12, RETRY = [2, 5, 15, 60];
  const now = () => (C.now ? C.now() : Date.now()), store = () => W.localStorage;
  const flat = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
  const WHEN = /^(?:لما|اول|ساعه|لو|بعد|وقت)$/, COME = /^(?:ما|ت?شوف\S*|تشوف\S*|شفت\S*|شوفت\S*|ت?يج\S*|يي?ج\S*|تي?ج\S*|جت|جه|ت?رجع\S*|ي?رجع\S*|[يت]صح\S*|[يت]وصل\S*|[يت]دخل\S*|[يت]عد[يو]\S*|[يت]قوم\S*|[يت]بق\S*|هنا|تاني|هي|هو|دي|ده|قدامك|بالسلامه)$/;
  const PLACE = /^(?:هنا|بره|الشغل|البيت|السفر|المدرسه|النوم|الحضانه|النادي|تحت|فوق|الاوضه|المطبخ)$/, AFTER = /^(?:تاني|قدامك|بالسلامه|هنا)$/;
  const TELL = /^و?ت?(?:قولي?|قوليل|بلغي|وصلي|فكري|سيبي)$/, NOL = /^و?ت?(?:بلغي|فكري)$/, TELLHIM = /^و?ت?(?:قولي?ل|بلغي|فكري|قولل)(?:ها|ه|هم|يها|يه|يهم|و|وه)$/, HIM = /^(?:لها|له|لهم|ليها|ليه|ليهم)$/, PRON = /^(?:لي|ليا|لنا|لينا|لها|له|لهم|ليها|ليه|ليهم|لحد|لكل|للناس|لاي|لو|لما|لسه|ليه|لا|لازم|لوحدك|لبعض)$/;
  const NEVER = / و?ما $| (?:و?اوعي|و?بلاش|من غير|و?مش (?:عا[يو]ز\S*|لازم|ممكن|ينفع)) /, FORGET = /^(?:ت?نسي\S*|ا?نسي\S*)$/;   // «أوعي تقولي لماما …» is kept from her for ever; «أوعي تنسي تقولي لماما …» is a message
  const LINK = /^(?:ان|انه|علي|الرساله|رساله|دي|كده)$/;
  const at = (w, i) => { try { return (W.FaridaVoices && W.FaridaVoices.resolve && W.FaridaVoices.resolve(w, i)) || null; } catch (e) { return null; } };
  /** a name at this word, with or without its «ل» → {ids, len, said} (ids [] = somebody she doesn't know), or null */
  function who(f, raw, i, l) {
    if (i >= f.length) return null; const pack = (x, w0) => ({ ids: x.ids, len: x.len, said: [w0].concat(raw.slice(i + 1, i + x.len)).join(" ").replace(/[^\p{L}\p{M}\s]/gu, "") }), r0 = raw[i].replace(/[^\p{L}\p{M}]/gu, "");
    if (!l) { const x = at(f, i); return x && pack(x, r0); } if (!/^ل\S{2}/.test(f[i]) || PRON.test(f[i])) return null;
    for (const [k, w0] of f[i][1] === "ل" ? [[1, 1], [2, 2]] : [[1, 1]]) { const w = f.slice(); w[i] = (k === 2 ? "ال" : "") + w[i].slice(k); const x = at(w, i); if (x) return pack(x, (k === 2 ? "ال" : "") + r0.slice(w0)); }   // (لليلى = ل + ليلى؛ للدكتور = ل + الدكتور)
    return { ids: [], len: 1, said: f[i][1] === "ل" && f[i].length > 4 ? "ال" + r0.slice(2) : r0.slice(1), odd: true };
  }
  /** how long the «لما تيجي» at this word is, 0 = there is none. It may have the name in it («لما ماما تيجي») → {n, who} */
  function when(f, raw, i, known) {
    if (!WHEN.test(f[i] || "")) return null; let j = i + 1, n = null, verb = false; if (f[i] === "بعد" && f[j] !== "ما") return null;
    while (j < f.length && j - i < 8) { const x = !n && !(known && verb) && !TELL.test(f[j]) && at(f, j); if (x) { n = { ids: x.ids, len: x.len, said: raw.slice(j, j + x.len).join(" ").replace(/[^\p{L}\p{M}\s]/gu, "") }; j += x.len; continue; } if (verb && f[j] === "من") { if (PLACE.test(f[j + 1] || "")) { j += 2; continue; } if (f[j + 1] === "عند" && f[j + 2]) { j += 3; continue; } break; }
      if (verb && PLACE.test(f[j]) && /^[يت]?(?:رجع|وصل|دخل)/.test(f[j - 1])) { j++; continue; } if (!COME.test(f[j]) || (verb && !AFTER.test(f[j]))) break; if (!/^(?:ما|هي|هو|دي|ده)$/.test(f[j])) verb = true; j++; }
    return verb ? { n: j - i, who: n } : null;
  }
  /** his words → [{to: {ids, said}, msg}] (msg "" = he hasn't said what); [] = none. «قولي لماما … وقولي لبابا …» are two */
  function parse(txt) {
    const raw = String(txt || "").replace(/\u0640/g, "").replace(/\s+/g, " ").trim().split(" ").filter((x) => flat(x)), f = raw.map(flat); if (f.length < 3 || f.length > 60) return [];
    const out = [], cuts = [0]; for (let i = 3; i < f.length - 1; i++) if (/^و(?:قولي?|بلغي)$/.test(f[i]) && (who(f, raw, i + 1, f[i] !== "وبلغي") || {}).ids) cuts.push(i);
    cuts.forEach((c, k) => { const x = one(f.slice(c, cuts[k + 1]), raw.slice(c, cuts[k + 1])); if (x) out.push(x); }); return out;
  }
  function one(f, raw) {
    for (let i = 0; i < f.length; i++) {
      const him = TELLHIM.test(f[i]); if (!him && !TELL.test(f[i])) continue; if (i > 14) return null; const b = f.slice(Math.max(0, i - 3), i); if (NEVER.test(" " + b.join(" ") + " ") && !b.some((x) => FORGET.test(x))) return null;
      // «لما ماما تيجي قوليلها …»: what stands before it
      let to = null, w = null, j = i + 1; for (let k = 0; k < i; k++) { const x = when(f, raw, k); if (x && k + x.n >= i - 1) { w = x; break; } }
      if (him || HIM.test(f[j] || "")) { if (!him) j++; if (!w || !w.who) { w = when(f, raw, j); if (!w || !w.who) { if (him) return null; continue; } j += w.n; } to = w.who; }
      else {
        if (/^و?ت?سيبي$/.test(f[i])) { const k = f.slice(j, j + 4).findIndex((y) => /^(?:رساله|كلمه|خبر)$/.test(y)); if (k < 0) continue; if (k) { const y = f[j + k], z = raw[j + k]; f.splice(j + k, 1); raw.splice(j + k, 1); f.splice(j, 0, y); raw.splice(j, 0, z); } j++; w = w || { n: 0 }; }
        let x = f[j] === "ل" ? who(f, raw, ++j, false) : who(f, raw, j, true); if (!x && NOL.test(f[i])) x = who(f, raw, j, false); if (!x) { if (!w || !w.who) continue; to = w.who; } else { to = x; j += x.len; }
        const y = when(f, raw, j, true); if (y) { w = y; j += y.n; } if (to.odd) { const z = y && !y.who && j < f.length && at(f, j); if (!y || y.who || j >= f.length || (z && j + z.len >= f.length)) continue; }   // («قولي لغز لما ييجي كريم»: a riddle, nobody's name)
      }
      let end = f.length; if (!w) { for (let k = j + 1; k < f.length; k++) { const y = when(f, raw, k, true); if (y && k + y.n >= f.length - 1) { w = y; end = k; break; } } } if (!w) return null;
      while (j < end && /^(?:من|فضلك|لو|سمحتي|يا|فريده|و)$/.test(f[j])) j++; while (j < end && LINK.test(f[j])) j++; while (end > j && /^(?:يا|فريده|ماشي|بقي|لو|سمحتي|من|فضلك)$/.test(f[end - 1])) end--;
      const msg = raw.slice(j, end).join(" ").replace(/^[\s:،,«"]+|[\s،,»"]+$/g, "").slice(0, 300); if (msg && !/\p{L}{2}/u.test(msg)) return null; return { to, msg };
    }
    return null;
  }
  // «في رسالة ليا؟» · «قلتي لماما؟» «وصلتي الرسالة؟» · «انسي الرسالة» «ماتقوليلهاش»
  const S1 = (t) => " " + String(t || "").split(/\s+/).map(flat).filter(Boolean).join(" ") + " ";
  const MINE = / (?:(?:حد|ماما|بابا|مين) (?:ساب|سايب|سابت|سابلي|سايبلي|سابتلي)\S* (?:لي |ليا )?(?:رساله|رسايل)|(?:في|فيه|عندك|معاكي|معاك) (?:اي )?(?:رساله|رسايل) (?:ليا|لي|عشاني|علشاني))(?= )/, ELSE = / (?:\S*واتس\S*|\S*موبايل\S*|\S*تليفون\S*|ايميل|الايميل|\S*مدرسه|\S*شغل) /;
  const DID = / (?:(?:قلتي|قولتي|قلتلي|بلغتي|وصلتي)(?:ها|يها|يه|لها|له|لهم)?) (?=(?:ل\S+|(?:ال)?رساله|الكلام|ولا|خلاص) )/, DROP = / (?:انسي (?:ال)?رساله|(?:امسحي|الغي|شيلي) (?:ال)?رساله|م?ا?تقولي?ل?(?:هاش|هوش|همش|يهاش|يهوش)|م?ا?تقولي?ش(?= ل)) /;
  const REFUSE = /^ (?:لا|لاء|خلاص|ولا حاجه|مفيش|مش مهم|بلاش|انسي\S*|سيبك|ولا يهمك) /;
  const read = () => { try { const l = JSON.parse(store().getItem(KEY) || "[]"); return (Array.isArray(l) ? l : []).filter((x) => x && x.to && x.t && x.at && now() - x.at < TTL && now() >= x.at - 60000); } catch (e) { return []; } };
  const write = (l) => { try { if (l.length) store().setItem(KEY, JSON.stringify(l.slice(-MAX))); else store().removeItem(KEY); } catch (e) {} };
  const nameOf = (id) => { const p = W.Faces && (W.Faces.people || []).find((x) => x.id === id); return p ? (p.role === "owner" && W.FaridaConf && W.FaridaConf.call) || p.name || "" : ""; };
  const girl = (id, said) => { const s = flat(said); if (/^(?:ماما|تيته|تيتا|طنط|خالتو|عمتو|نانا)$/.test(s)) return 1; if (/^(?:بابا|جدو|عمو|خالو)$/.test(s)) return 0; let g = null; try { g = W.Mind && W.Mind.girl ? W.Mind.girl(id) : null; } catch (e) {} return g === 1 ? 1 : g === 0 ? 0 : null; };
  const them = (g) => (g === 1 ? "ها" : "ه"), ago = (ms) => { const m = Math.round(ms / 60000), h = Math.round(m / 60); return m < 3 ? "من شوية" : m < 11 ? "من " + m + " دقايق" : m < 55 ? "من " + m + " دقيقة" : h < 2 ? "من ساعة" : h === 2 ? "من ساعتين" : h < 11 ? "من " + h + " ساعات" : h < 20 ? "من " + h + " ساعة" : "امبارح"; };
  const ASKED = /^\s*(?:أقول(?:ها|ه) إيه لما أشوف|والرسالة إيه)/;
  const will = (id, said) => { const g = girl(id, said); return "أول ما أشوف " + said + (g == null ? " هوصّل الرسالة" : " هقول" + them(g)); };   // (nobody told her whether it is a girl or a boy: said so that it is right for both)
  /** what she answers. o.front: who is in front now; o.last: her last words; o.me: whose voice it surely is. `put` = what she promises with it, `drop` = whose is forgotten */
  function line(txt, o) {
    o = o || {}; const l0 = parse(txt), t = S1(txt), front = o.front || [];
    if (l0.length) {
      if (l0.some((p) => p.to.ids.length > 1 || (p.to.ids[0] && front.includes(p.to.ids[0])))) return null;   // (she stands there: said to her now, by Google)
      const odd = l0.find((p) => !p.to.ids[0]); if (odd) return { k: "carry-who", say: "أنا لسه ماعرفش وش " + odd.to.said + "، فمش هعرف أوصّل الرسالة. لو وقف قدامي وقال لي اسمه، بعدها هقدر." };
      const p = l0[l0.length - 1], id = p.to.ids[0]; C.wait = p.msg ? null : { to: id, said: p.to.said, at: now() }; if (!p.msg) { const g = girl(id, p.to.said), h = them(g); return { k: "carry-what", say: g == null ? "والرسالة إيه؟" : "أقول" + h + " إيه لما أشوف" + h + "؟", put: l0.filter((x) => x.msg).map(rec) }; }
      return { k: "carry", say: "حاضر! " + l0.map((x) => will(x.to.ids[0], x.to.said)).join("، و") + ".", put: l0.map(rec) };
    }
    if (C.wait && now() - C.wait.at < 40000 && ASKED.test(o.last || "")) { if (REFUSE.test(t)) return { k: "carry-no", say: "ماشي، مش هقول حاجة." }; return { k: "carry", say: "حاضر! " + will(C.wait.to, C.wait.said) + ".", put: [{ to: C.wait.to, said: C.wait.said, t: String(txt).trim().slice(0, 300) }] }; }
    const l = read(), open = l.filter((x) => !x.done);
    if (DROP.test(t) && open.length) {
      const f = String(txt).split(/\s+/).filter((x) => flat(x)).map(flat), i = f.findIndex((x) => /^م?ا?تقولي?ش$/.test(x)); let id = ""; if (i >= 0) { const x = who(f, f, i + 1, true); id = x && x.ids[0]; if (!id || !open.some((y) => y.to === id)) return null; }
      return { k: "carry-drop", say: "حاضر، نسيت الرسالة ومش هقولها.", drop: id || open[open.length - 1].to };
    }
    if (MINE.test(t) && !ELSE.test(t)) { const me = front.length === 1 ? front[0] : o.me && front.includes(o.me) ? o.me : ""; if (!me) return null; const m = open.filter((x) => x.to === me).slice(0, 3); return m.length ? { k: "carry-mine", tell: text(me, m).text, ids: m.map((x) => x.at) } : { k: "carry-mine", say: "لأ، محدش سايبلك رسالة معايا." }; }
    if (DID.test(t) && l.length) { const x = l.slice().reverse().find((y) => t.includes(" ل" + flat(y.said) + " ")) || (/ (?:ال)?رساله | ها /.test(t) ? l[l.length - 1] : null); if (!x) return null; return { k: "carry-did", say: x.done ? "أيوه، قلتها ل" + x.said + " " + ago(now() - x.done) + "." : "لسه ماشفتش " + x.said + ". " + will(x.to, x.said) + "." }; }
    return null;
  }
  const rec = (p) => ({ to: p.to.ids[0], said: p.to.said, t: p.msg });
  /** she promises it, in the turn `key`: kept now. His words grow while he speaks: the same turn's are put again in the place of the ones before ([] = none of it after all) */
  function put(key, tos, from) {
    let l = read().filter((x) => x.key !== key), t = Math.max(now(), ...l.map((x) => x.at + 1)); const f = (from || []).length === 1 ? from[0] : "";
    for (const x of tos || []) { l = l.filter((y) => y.done || !(y.to === x.to && flat(y.t) === flat(x.t))); l.push({ at: t++, key, to: x.to, said: x.said, from: f && f !== x.to ? f : "", t: x.t }); } write(l); return (tos || []).length;
  }
  /** «انسي الرسالة»: the newest one for him that isn't said yet */
  function drop(id) { const l = read(), k = l.map((x) => !x.done && x.to === id).lastIndexOf(true); if (k >= 0) { l.splice(k, 1); write(l); } return k >= 0; }
  /** what her voice is asked to say. Measured Dec 26 on Google (24 calls, made-up names): put this way 11 of 12 were passed on whole, one was not said at all (then `again`); in Arabic she left out
   *  half of two and called «ماما» by a name she made up */
  function text(id, l) {
    const said = l[l.length - 1].said, n = said || nameOf(id), g = girl(id, said), x = g === 1 ? "her" : g === 0 ? "him" : "them", a = l.slice(0, 3).map((m) => ({ f: (m.from && nameOf(m.from)) || "", t: m.t }));
    const one = (m) => (m.f || "somebody of the house") + " asked you before: «قولي ل" + n + " " + m.t + "»";
    return { call: true, text: "(" + n + " has just come and is standing in front of you. " + a.map(one).join(". And ") + ". Pass " + (a.length > 1 ? "them" : "it") + " on to " + x + " now in Egyptian, in " + (a.length > 1 ? "a few" : "one or two") + " whole sentences: call " + x + " exactly «" + n + "» and by no other name, say who " + (a.length > 1 ? "each" : "it") + " is from, then the whole message, nothing left out and nothing added. No tool, just say it.)",
      again: ["(" + n + " قدامك دلوقتي ومستني" + (g === 1 ? "ة" : "") + " رسالت" + them(g) + ". " + a.map((m) => (m.f || "حد من البيت") + " قالك: «قولي ل" + n + " " + m.t + "»").join("، و") + ". قولي" + (g === 1 ? "لها" : "له") + " دلوقتي بصوتك الرسالة كلها ومن مين، في جملة كاملة.)"] };
  }
  const due = (id) => read().some((x) => !x.done && x.to === id && now() - x.at > 15000 && now() >= (x.next || 0));
  const front = () => { try { return W.Faces ? W.Faces.presentIds() : []; } catch (e) { return []; } };
  function held() {
    const T = W.Talk || {}, s = T.S || {}, P = W.FaridaPlug, ui = W.FaridaUI; if (W.Ears && W.Ears.muted) return "mic"; if (now() < (s.hushTill || 0) || (s.tune && s.tune.greet === false)) return "hush";
    if ((W.Shush && W.Shush.silent) || W.FaridaAsleep || (P && P.night && P.night()) || (W.Mind && W.Mind.place && W.Mind.place() !== "home")) return "not now";
    if (!T.hello || (T.state && T.state !== "idle") || s.hunch || s.test || (s.asleep && s.sleepWhy !== "talk over") || (T.writing && T.writing()) || (T.health && T.health())) return "talk"; if (s.endAt && now() - s.endAt < 4000) return "just talked";
    if ((W.FaridaGames && W.FaridaGames.busy) || (W.FaridaSongs && W.FaridaSongs.on) || (W.Rps && (W.Rps.busy || W.Rps.hiding)) || (W.Photo && W.Photo.busy) || (W.FaridaMeet && W.FaridaMeet.on) || W.FaridaRec) return "busy"; if (ui && ui.mode && !/^(?:face|clock|weather)$/.test(ui.mode)) return "screen";
    return "";
  }
  /** each second or so: is somebody there she has a message for? */
  async function look() {
    if (C.busy || C.sent) return false; const id = front().find(due); if (!id) return false; const why = held(); if (why) { C.why = why; return false; }
    const l = read().filter((x) => !x.done && x.to === id).slice(0, 3); C.busy = true; let ok = false; C.sent = { ids: l.map((x) => x.at), at: now() };   // (her words may be over before this comes back)
    try { ok = await W.Talk.hello(text(id, l), { wait: 9000, carry: true }); } catch (e) { W.FaridaPlug && W.FaridaPlug.err && W.FaridaPlug.err(e, "carry"); } C.busy = false;
    if (!ok) { C.sent = null; later(l.map((x) => x.at)); } return ok;
  }
  const later = (ids) => write(read().map((x) => { if (ids.includes(x.at)) { x.tries = (x.tries || 0) + 1; x.next = now() + RETRY[Math.min(x.tries, RETRY.length) - 1] * 60000; } return x; }));
  const done = (ids) => { C.n += ids.length; write(read().map((x) => { if (ids.includes(x.at)) { x.done = now(); x.t = "-"; x.from = ""; } return x; })); };   // (that it was said is remembered for «قلتي لماما؟», its words aren't)
  /** her answer that carried it was heard to its end (talk.js herTurnDone): u = the turn it was asked in, none = the talk she opened with it */
  function told(u) { const s = C.sent; if (!s || (s.u && s.u !== u)) return; C.sent = null; done(s.ids); }
  /** the talk is over and it wasn't: again later */
  function closed() { const s = C.sent; C.sent = null; if (s) later(s.ids); }
  const C = W.FaridaCarry = { line, put, drop, told, parse, due: (id) => (id ? due(id) : front().some(due)), look, held, text, list: read, closed, done, KEY, n: 0, why: "", wait: null, sent: null, busy: false, clear: () => write([]) };
  if (W.FaridaPlug && W.FaridaPlug.on) W.FaridaPlug.on("close", closed); if (W.setInterval) W.setInterval(() => { if (C.sent && !C.busy && now() - C.sent.at > 60000 && W.Talk && W.Talk.state === "idle" && now() - ((W.Talk.S || {}).endAt || 0) > 8000) closed(); look().catch(() => {}); }, 1500);
})(typeof window === "undefined" ? globalThis : window);
