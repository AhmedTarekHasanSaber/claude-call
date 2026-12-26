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
  const read = () => { try { const l = JSON.parse(store().getItem(KEY) || "[]"); return (Array.isArray(l) ? l : []).filter((x) => x && x.to && x.t && x.at && now() - Math.max(x.at, x.after || 0) < TTL && now() >= x.at - 60000); } catch (e) { return []; } };
  const write = (l) => { try { if (l.length) store().setItem(KEY, JSON.stringify(l.slice(-MAX))); else store().removeItem(KEY); } catch (e) {} };
  const nameOf = (id) => { const p = W.Faces && (W.Faces.people || []).find((x) => x.id === id); return p ? (p.role === "owner" && W.FaridaConf && W.FaridaConf.call) || p.name || "" : ""; };
  const girl = (id, said) => { const s = flat(said); if (/^(?:ماما|تيته|تيتا|طنط|خالتو|عمتو|نانا)$/.test(s)) return 1; if (/^(?:بابا|جدو|عمو|خالو)$/.test(s)) return 0; let g = null; try { g = W.Mind && W.Mind.girl ? W.Mind.girl(id) : null; } catch (e) {} return g === 1 ? 1 : g === 0 ? 0 : null; };
  const them = (g) => (g === 1 ? "ها" : "ه"), ago = (ms) => { const m = Math.round(ms / 60000), h = Math.round(m / 60); return m < 3 ? "من شوية" : m < 11 ? "من " + m + " دقايق" : m < 55 ? "من " + m + " دقيقة" : h < 2 ? "من ساعة" : h === 2 ? "من ساعتين" : h < 11 ? "من " + h + " ساعات" : h < 20 ? "من " + h + " ساعة" : "امبارح"; };
  const ASKED = /^\s*(?:أقول(?:ها|ه) إيه لما أشوف|والرسالة إيه)/;
  // ---- «فكريني لما أرجع أكلم المدرسة» (build 112; till then she had to say she can't): the same keeping, for himself. She has no alarm: she reminds him when she SEES him, after he was away or
  // after the hour he named, and says so as she promises
  const MIND = /^و?ت?(?:فكريني|فكرينا|تفكريني|تفكرينا)$/, MINDM = /^(?:فكرني|فكرنا)$/, LEAD = /^(?:يا|فريده|ممكن|لو|سمحتي|طب|طيب|من|فضلك|بليز|انتي|عايزك|عايزاكي|عاوزك|ابقي|بقي)$/, FILL = /^(?:ان|اني|انا|اننا|علي|يا|فريده|من|فضلك|لو|سمحتي|بقي|و|ماشي|اوكي|اه|ايوه|خليها|خليه|يعني|طب|طيب|شاء|الله|كده|بليز)$/;
  const NOMIND = / (?:م?ا?تفكرينيش|ماتفكرينيش) | (?:انسي|امسحي|الغي|شيلي) (?:ال)?(?:تذكير|تفكير|تذكيره) /, PAST = /^(?:ب|هو|هي|مين|ايه|احنا|كنا|كنت|قلنا|قلت|اسم|باسم|فين|امتي)$/;
  const BACK = /^(?:ا?رجع|ارجعلك|نرجع|اجي|اجيلك|نيجي|اوصل|نوصل|ادخل|اشوفك|تشوفيني|شوفتيني|تشوفينا)$/, UP = /^(?:اصحي|اقوم|نصحي|نقوم)$/, MADE = /^[انيت]?(?:صلي|صلاه|حضر|طبخ|اطبخ|عمل|جهز|سخن|اكل|كل|اشتري|شتري)$/;
  const NUM = ["", "واحده|1", "اتنين|2", "تلاته|تلات|تلت|3", "اربعه|اربع|4", "خمسه|خمس|5", "سته|ست|6", "سبعه|سبع|7", "تمانيه|تمنيه|تمن|تمان|8", "تسعه|تسع|9", "عشره|عشر|10", "حداشر|احداشر|11", "اتناشر|اطناشر|12"].map((x) => new RegExp("^(?:" + (x || "-") + ")$")), BIG = { "خمستاشر": 15, "عشرين": 20, "تلاتين": 30, "اربعين": 40 };
  const DIG = (x) => String(x || "").replace(/[٠-٩]/g, (c) => "٠١٢٣٤٥٦٧٨٩".indexOf(c)), num = (w) => { const d = DIG(w); if (/^\d{1,3}$/.test(d)) return +d; return BIG[d] || Math.max(0, NUM.findIndex((x) => x.test(d))); };
  const PARTS = { "الفجر": 5, "الصبح": 7, "بدري": 7, "الضهر": 12, "العصر": 15, "المغرب": 17, "المسا": 18, "العشا": 19, "بالليل": 19, "بليل": 19, "الليل": 19 }, WEEK = [/^(?:ال)?ا?حد$/, /^ا?لاتنين$/, /^التلات$/, /^الاربع$/, /^الخميس$/, /^الجمعه$/, /^السبت$/];
  /** a time his words name: the day, the part of it, the hour, «بعد كذا», «لما أرجع», wherever each of them stands → {when: his words, cut: [places], away, after}, null = none he names */
  function time(f, raw, i0) {
    const cut = new Set(), has = (...l) => l.forEach((k) => cut.add(k)), d = new Date(now()), day = (k, h, m) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + k, h, m || 0).getTime(), out = (away, after) => { const l = [...cut].sort((a, b) => a - b); return { cut, away: away || 0, after: after || 0, when: l.map((k) => raw[k].replace(/[،,.؟!]+$/, "")).join(" ").replace(/^(?:و?كمان) /, "بعد ") }; };
    let back = 0, up = 0, rel = 0, k = null, part = null, before = 0, h = null, m = 0;
    for (let i = 0; i < f.length; i++) { if (i === i0 || !/^(?:لما|اول|ساعه)$/.test(f[i])) continue; let j = i + 1; if (f[j] === "ما") j++; if (!BACK.test(f[j] || "") && !UP.test(f[j] || "")) continue; if (BACK.test(f[j])) back = 1; else up = 1; for (let x = i; x <= j; x++) has(x); j++; if (f[j] === "من" && f[j + 1]) has(j, j + 1); else if (/^(?:البيت|هنا|تاني|بالسلامه)$/.test(f[j] || "")) has(j); break; }
    for (let i = 0; i < f.length && !back && !up; i++) {
      if (!/^(?:بعد|كمان)$/.test(f[i])) continue; const a = f[i + 1] || "", b = f[i + 2] || "", c = f[i + 3] || "", M = 60000, more = (w) => (w === "ونص" ? 30 : w === "وربع" ? 15 : w === "وتلت" ? 20 : 0); let n = 0, len = 0;
      if (a === "ساعه") { n = 60 + more(b); len = more(b) ? 2 : 1; } else if (a === "ساعتين") { n = 120 + more(b); len = more(b) ? 2 : 1; } else if (/^(?:ربع|تلت|نص)$/.test(a) && b === "ساعه") { n = { "ربع": 15, "تلت": 20, "نص": 30 }[a]; len = 2; } else if (a === "شويه") { n = 15; len = 1; } else if (a === "دقيقتين") { n = 2; len = 1; } else if (/^(?:دقيقه|دقايق|دقايئ)$/.test(b) && num(a)) { n = num(a); len = 2; } else if (/^(?:ساعات|ساعه)$/.test(b) && num(a)) { n = num(a) * 60 + more(c); len = more(c) ? 3 : 2; }
      if (n) { rel = now() + n * M; for (let x = i; x <= i + len; x++) has(x); break; } if (/^(?:يوم|يومين)$/.test(a)) { k = a === "يوم" ? 1 : 2; has(i, i + 1); break; }
    }
    if (rel) return out(0, rel);
    for (let i = 0; i < f.length && k === null; i++) { if (i === i0) continue; if (/^(?:بكره|بكرا|بكري)$/.test(f[i])) { k = 1; has(i); if (f[i - 1] === "بعد") { k = 2; has(i - 1); } } else if (f[i] === "النهارده") { k = 0; has(i); } else if (f[i] === "الليله") { k = 0; part = 19; has(i); } else if (f[i] === "يوم") { const w = WEEK.findIndex((x) => x.test(f[i + 1] || "")); if (w >= 0) { k = (w - d.getDay() + 7) % 7 || 7; has(i, i + 1); } } }
    for (let i = 0; i < f.length; i++) { const bare = f[i] !== "الساعه"; if (i === i0 || (bare && !(num(f[i]) > 0 && num(f[i]) <= 12 && PARTS[f[i + 1]] != null))) continue; if (bare) i--; const w = DIG(f[i + 1]), q = /^(\d{1,2})x(\d\d)$/.exec(w), n = q ? +q[1] : num(w); if (!(n > 0 && n <= 23)) continue; h = n; m = q ? +q[2] : 0; let j = i + 2; if (f[j] === "ونص") { m = 30; j++; } else if (f[j] === "وربع") { m = 15; j++; } else if (f[j] === "وتلت") { m = 20; j++; } else if (f[j] === "الا" && /^(?:ربع|تلت)$/.test(f[j + 1] || "")) { m = f[j + 1] === "ربع" ? -15 : -20; j += 2; } for (let x = bare ? i + 1 : i; x < j; x++) has(x); break; }
    for (let i = 0; i < f.length && part === null && !(back && k === null); i++) { const p = PARTS[f[i]]; if (i === i0 || p == null || MADE.test(f[i - 1] || "")) continue; if (f[i] === "بدري" && k === null) continue; part = p; has(i); if (h === null && f[i - 1] === "بعد") { part = p === 12 ? 14 : p + 1; has(i - 1); } else if (h === null && f[i - 1] === "قبل") { part = p - 1; has(i - 1); before = 1; } }
    if (!cut.size) return null; if (back && h === null && part === null) return out(1, k ? day(k, 5) : 0);
    if (up) return out(0, day(k || (d.getHours() < 5 ? 0 : 1), 5));
    if (h !== null) {
      const early = f.some((x) => UP.test(x) || /^(?:[تي]?صحي\S*)$/.test(x)); if (part !== null) { const H = part <= 7 ? h % 12 : part >= 19 ? (h === 12 ? 24 : h < 5 ? h + 24 : h < 12 ? h + 12 : h) : h >= 10 && h < 12 && part === 12 ? h : h < 12 ? h + 12 : h; if (H >= 24 && k === null && day(0, H - 24, m) > now() && d.getHours() < 5) return out(0, day(0, H - 24, m)); const a = day(k || 0, H, m); return out(back, k === null && a <= now() ? day(1, H, m) : a); }
      const hs = h > 12 ? [h] : [h % 12, h % 12 + 12]; if (k) return out(back, day(k, h > 12 ? h : h >= 7 && h < 12 || (early && h < 12) ? h : h % 12 + 12, m)); for (const n of [0, 1]) for (const H of hs) if (H >= 5 && day(n, H, m) > now()) return out(back, day(n, H, m)); return null;
    }
    if (part !== null) { const a = day(k || 0, part); return out(back, k === null && a <= now() ? (part < 17 || d.getHours() >= 23 ? day(1, part) : now()) : a); }
    if (k !== null) return k ? out(back, day(k, 6)) : null; void before; return null;
  }
  const split = (txt) => { const raw = String(txt || "").replace(/\u0640/g, "").replace(/\s+/g, " ").trim().split(" ").filter((x) => flat(x)); return [raw, raw.map((x) => { const q = /^(\d{1,2})[:.](\d\d)[،,.؟!]*$/.exec(DIG(x)); return q ? q[1] + "x" + q[2] : flat(x); })]; };
  /** «فكريني …» → {t: of what, when: his words for it, away, after}, or null (it isn't one) */
  function remind(txt) {
    const [raw, f] = split(txt); let i = f.findIndex((x) => MIND.test(x)); if (i < 0) { i = f.findIndex((x) => MINDM.test(x)); if (i >= 0 && !f.slice(0, i).every((x) => LEAD.test(x))) return null; } if (i < 0 || i > 6 || f.length > 40 || f.some((x) => /^(?:امبارح|كان|كانت|اسمه|اسمها)$/.test(x)) || PAST.test(f[i + 1] || "")) return null;
    if (NEVER.test(" " + f.slice(Math.max(0, i - 3), i).join(" ") + " ") && !f.slice(Math.max(0, i - 3), i).some((x) => FORGET.test(x))) return null;
    const tell = f.findIndex((x) => (TELL.test(x) && !/^و?ت?فكري$/.test(x)) || TELLHIM.test(x)); if (tell >= 0 && tell < i && parse(txt).length) return null;   // («قولي لماما … تفكريني»: hers)
    const w = time(f, raw, i), keep = []; for (let j = 0; j < f.length; j++) if (j !== i && !(w && w.cut.has(j)) && (j > i || !LEAD.test(f[j]))) keep.push(j);
    while (keep.length && FILL.test(f[keep[0]])) keep.shift(); while (keep.length && FILL.test(f[keep[keep.length - 1]])) keep.pop();
    return { t: keep.map((j) => raw[j]).join(" ").replace(/^[\s:،,«"]+|[\s،,.»"؟!]+$/g, "").slice(0, 300), when: w ? w.when : "", away: w ? w.away : 0, after: w ? w.after : 0 };
  }
  // an answer to «بإيه؟» is a thing: neither a question, nor another wish of his
  const OTHERS = /^(?:احكي\S*|قولي\S*|شغلي\S*|العبي\S*|نلعب|غني\S*|افتحي|اقفلي|هاتي\S*|وريني\S*|اطفي|طفي|نادي|اسكتي|نامي|عامله|ازيك|ايه|مين|فين|امتي|كام|ليه|ازاي|هل|انتي|انت|هي|هو|احنا)$/, WHICH = "شايفة أكتر من حد، ومش عارفة مين فيكم اللي بيكلمني. ";
  /** her answer to it: {k, say, put} */
  function mindLine(txt, o) {
    const t = S1(txt), front = o.front || [], me = o.me || (front.length === 1 ? front[0] : ""), last = flat(o.last), w = C.mind && now() - C.mind.at < 40000 && /^(?:افكركامتي|افكركبايه|مشهعرفامسك)/.test(last) ? C.mind : null;
    if (NOMIND.test(t)) {
      if (C.dropped && now() - C.dropped.at < 15000) return C.dropped.r; const l = read().filter((y) => !y.done && y.self); if (!l.length) return null; if (!me) return { k: "remind-who", say: front.length > 1 ? WHICH + "اللي عايزني أنسى تذكيره يقف قدامي لوحده." : "مش شايفة مين بيكلمني. قرّب من الكاميرا وقولها تاني." };
      const x = l.filter((y) => y.to === me).pop(); if (!x) return null; C.dropped = { at: now(), r: { k: "remind-drop", say: "حاضر، نسيتها ومش هفكّرك بيها.", drop: x.to, self: 1, at: x.at } }; return C.dropped.r;
    }
    let r = remind(txt), o1 = String(txt).trim(); if (!r && w) {
      const [, f] = split(txt); if (REFUSE.test(t)) return { k: "carry-no", say: "ماشي، مش هقول حاجة." }; if (w.t) { r = remind("فكريني " + txt); if (!r || r.t || !r.when) return r && f.length <= 5 && / (?:قبل|بعد|كمان|لما|يوم|اسبوع|الاسبوع|شهر|الشهر|ساعه|الساعه|اول) /.test(t) && !f.some((x) => OTHERS.test(x)) ? { k: "remind-when2", say: "مش هعرف أمسك الميعاد ده. قولي يوم، أو ساعة، أو «لما أرجع»." } : null; r.t = w.t; }
      else { if (f.length > 12 || f.some((x) => OTHERS.test(x)) || PAST.test(f[0] || "") || /؟\s*$/.test(txt) || parse(txt).length) return null; r = { t: String(txt).trim().replace(/[.،!]+$/, ""), when: w.when, away: w.away, after: w.after }; } o1 = "فكريني " + r.when + " " + r.t;
    } if (!r) return null;
    if (!me) return { k: "remind-who", say: front.length > 1 ? WHICH + "اللي عايزني أفكّره يقف قدامي لوحده ويقولها تاني." : "مش شايفة مين بيكلمني، وأنا بفكّر اللي بشوفه بس. قرّب من الكاميرا وقولها تاني." };
    if (!r.t) { C.mind = Object.assign({ at: now() }, r); return { k: "remind-what", say: "أفكّرك بإيه؟" }; }
    if (!r.when) { C.mind = Object.assign({ at: now() }, r); return { k: "remind-when", say: "أفكّرك إمتى؟ لما ترجع، ولا بكرة الصبح، ولا الساعة كام؟" }; }
    const W1 = flat(r.when), sees = r.away ? "أول ما أشوفك راجع" + (girl(me, nameOf(me)) === 1 ? "ة" : "") + (r.after ? " " + r.when.split(" ").filter((x) => /^(?:بكره|بعد|يوم|ال\S+)$/.test(flat(x)) && !/^(?:البيت|الشغل|الساعه)$/.test(flat(x))).join(" ") : "") : "أول ما أشوفك " + (/(?:^|بكره)(?:لما|اول|ساعه)(?:ما)?(?:اصحي|اقوم|نصحي|نقوم)/.test(W1) ? "الصبح" : (/^الساعه/.test(W1) ? "بعد " : num(flat(r.when.split(" ")[0])) ? "بعد الساعة " : "") + r.when);
    // (she is silent at night, and she is no alarm: said as she promises. The oven and a medicine don't wait till she sees him)
    const H = r.after ? new Date(r.after).getHours() : 12, big = / (?:ال)?(?:دوا|ادويه|حقنه|علاج|فرن|بوتاجاز|غاز|نار|مكواه) /.test(S1(r.t)) ? " ودي مهمة، " + (girl(me, nameOf(me)) === 1 ? "حطي" : "حط") + " منبه على موبايلك كمان." : "";
    return { k: "remind", say: (H >= 23 || H < 5 ? "حاضر! بس بالليل متأخر أنا ببقى ساكتة، فأول ما أشوفك الصبح هفكّرك." : "حاضر! " + sees.trim() + " هفكّرك.") + big, put: [{ to: me, said: nameOf(me), t: r.t, self: 1, o: o1.slice(0, 300), away: r.away, after: r.after }] };
  }
  const seen = {};
  /** who of those with something to be reminded of «when I am back» has been away for ten minutes (when he was seen last is kept, within two minutes: her page may begin anew while he is out) */
  function away(ids) { const t = now(), l = read(); let k = 0; for (const x of l) if (x.away && !x.gone && !x.done) { if (t - Math.max(x.at, x.seen || 0, seen[x.to] || 0) > 600000) { x.gone = 1; k++; } else if (ids.includes(x.to) && t - (x.seen || x.at) > 120000) { x.seen = t; k++; } } if (k) write(l); for (const id of ids) seen[id] = t; }

  const will = (id, said) => { const g = girl(id, said); return "أول ما أشوف " + said + (g == null ? " هوصّل الرسالة" : " هقول" + them(g)); };   // (nobody told her whether it is a girl or a boy: said so that it is right for both)
  /** what she answers. o.front: who is in front now; o.last: her last words; o.me: whose voice it surely is. `put` = what she promises with it, `drop` = whose is forgotten */
  function line(txt, o) {
    o = o || {}; const m0 = mindLine(txt, o); if (m0) return m0; const l0 = parse(txt), t = S1(txt), front = o.front || [];
    const b0 = l0.length ? null : backLine(txt, o); if (b0) return b0;
    if (l0.length) {
      if (l0.some((p) => p.to.ids.length > 1 || (p.to.ids[0] && front.includes(p.to.ids[0])))) return null;   // (she stands there: said to her now, by Google)
      const odd = l0.find((p) => !p.to.ids[0]); if (odd) return { k: "carry-who", say: "أنا لسه ماعرفش وش " + odd.to.said + "، فمش هعرف أوصّل الرسالة. لو وقف قدامي وقال لي اسمه، بعدها هقدر." };
      const p = l0[l0.length - 1], id = p.to.ids[0]; C.wait = p.msg ? null : { to: id, said: p.to.said, at: now() }; if (!p.msg) { const g = girl(id, p.to.said), h = them(g); return { k: "carry-what", say: g == null ? "والرسالة إيه؟" : "أقول" + h + " إيه لما أشوف" + h + "؟", put: l0.filter((x) => x.msg).map(rec) }; }
      return { k: "carry", say: "حاضر! " + l0.map((x) => will(x.to.ids[0], x.to.said)).join("، و") + ".", put: l0.map(rec) };
    }
    if (C.wait && now() - C.wait.at < 40000 && ASKED.test(o.last || "")) { if (REFUSE.test(t)) return { k: "carry-no", say: "ماشي، مش هقول حاجة." }; const g = String(txt).trim().split(/\s+/).map(flat).filter(Boolean); if (ASIDES.test(g[0] || "") || g.some((x) => ASKS.test(x)) || (/؟\s*$/.test(txt) && g.length > 1)) return null; return { k: "carry", say: "حاضر! " + will(C.wait.to, C.wait.said) + ".", put: [{ to: C.wait.to, said: C.wait.said, t: String(txt).trim().split(/\s+/).slice(TELLHIM.test(g[0]) && g.length > 1 ? 1 : 0).join(" ").slice(0, 300), q: C.wait.q, by: C.wait.by }] }; }
    const l = read().filter((x) => !x.self), open = l.filter((x) => !x.done);
    if (DROP.test(t) && open.length) {
      const f = String(txt).split(/\s+/).filter((x) => flat(x)).map(flat), i = f.findIndex((x) => /^م?ا?تقولي?ش$/.test(x)); let id = ""; if (i >= 0) { const x = who(f, f, i + 1, true); id = x && x.ids[0]; if (!id || !open.some((y) => y.to === id)) return null; }
      return { k: "carry-drop", say: "حاضر، نسيت الرسالة ومش هقولها.", drop: id || open[open.length - 1].to };
    }
    if (MINE.test(t) && !ELSE.test(t)) { const me = front.length === 1 ? front[0] : o.me && front.includes(o.me) ? o.me : ""; if (!me) return null; const m = open.filter((x) => x.to === me).slice(0, 3); return m.length ? { k: "carry-mine", tell: text(me, m).text, ids: m.map((x) => x.at) } : { k: "carry-mine", say: "لأ، محدش سايبلك رسالة معايا." }; }
    if (/ (?:قلتي|قولتي|بلغتي)(?:يله|يلها|يلهم|له|لها|لهم|ه|ها| له| لها| لهم) /.test(t) && l.length && t.trim().split(" ").length <= 4) { const h = / \S*(?:لها|يلها|تيها) /.test(t) ? 1 : 0, x = l.slice().reverse().find((y) => { const g = girl(y.to, y.said); return g == null || g === h; }); if (x) return { k: "carry-did", say: x.done ? "أيوه، قلتها ل" + x.said + " " + ago(now() - x.done) + "." : "لسه ماشفتش " + x.said + ". " + will(x.to, x.said) + "." }; }
    if (DID.test(t) && l.length) { const x = l.slice().reverse().find((y) => t.includes(" ل" + flat(y.said) + " ")) || (/ (?:ال)?رساله | ها /.test(t) ? l[l.length - 1] : null); if (!x) return null; return { k: "carry-did", say: x.done ? "أيوه، قلتها ل" + x.said + " " + ago(now() - x.done) + "." : "لسه ماشفتش " + x.said + ". " + will(x.to, x.said) + "." }; }
    return null;
  }
  // build 114: who was just given a message answers it: «قوليله حاضر»، «ردي عليها إني جاية». «him» is whoever left it: kept for him the same way, with what it answers
  const ANS = /^و?ت?(?:قولي?ل|قولل|بلغي|ردي?)(?:ها|ه|هم|يها|يه|يهم|و|وه|لها|له|لهم)$/, SAYTO = /^و?ت?(?:قولي?|بلغي|ردي)$/, TOHIM = /^(?:له|لها|لهم|ليها|ليهم|عليه|عليها|عليهم)$/, LED = /^(?:طب|طيب|ماشي|اوكي|اه|ايوه|تمام|حاضر|خلاص|يا|فريده|ممكن|لو|سمحتي|فضلك|بس|لا|لاء|ابقي)$/;
  const ASKS = /^(?:ازاي|ايه|ليه|امتي|فين|مين|كام|هل|انهي|منين)$/, FUN = /^(?:نكته|حدوته|حكايه|اغنيه|فزوره|لغز)$/, UNSAY = / م?ا?تقولي\S*ش /, POLITE = / (?:يا فريده|من فضلك|لو سمحتي|بقي) $/;
  // what can't be a message when she asked «أقوله إيه؟»: a question, another wish of his
  const ASIDES = /^(?:احكي\S*|شغلي\S*|العبي\S*|نلعب|غني\S*|افتحي|اقفلي|وريني\S*|اطفي|طفي|نادي|اسكتي|نامي|عامله|ازيك|هاتي)$/;
  function backLine(txt, o) {
    const t = S1(txt), front = o.front || [], me = o.me || (front.length === 1 ? front[0] : ""); if (!me) return null;
    if (UNSAY.test(t) || / انسي (?:ال)?رساله /.test(t)) {   // taken back, all of it (three were answered at once)
      if (C.undone && now() - C.undone.at < 15000) return C.undone.r; const l = read().filter((x) => !x.done && x.q && x.from === me && now() - x.at < 120000); if (!l.length) return null; const k = l[l.length - 1].key;
      C.undone = { at: now(), r: { k: "carry-drop", say: "حاضر، نسيت الرسالة ومش هقولها.", drop: l[l.length - 1].to, at: l.filter((x) => x.key === k).map((x) => x.at) } }; return C.undone.r;
    }
    const b = C.back; if (!b || now() - Math.max(b.at, b.ok || 0) > 60000 || me !== b.to) return null; const raw = String(txt || "").replace(/\s+/g, " ").trim().split(" ").filter((x) => flat(x)), f = raw.map(flat); if (f.length > 40) return null;
    let i = 0, p = "", to = null, j; while (i < f.length && LED.test(f[i])) i++; if (i >= f.length) return null;
    const pron = (w) => (/ها$/.test(w) ? "ها" : /هم$/.test(w) ? "هم" : "ه"); if (ANS.test(f[i])) { p = pron(f[i]); j = i + 1; if (TOHIM.test(f[j] || "") && f[j] !== "ليه") j++; } else if (SAYTO.test(f[i]) && TOHIM.test(f[i + 1] || "")) { p = pron(f[i + 1]); j = i + 2; }
    else if (SAYTO.test(f[i])) { j = i + 1; const on = f[j] === "علي"; if (on) j++; const x = who(f, raw, j, !on); if (!x || !x.ids[0]) return null; to = b.of.filter((y) => y.id === x.ids[0]); if (!to.length) return null; j += x.len; } else return null;
    if (ANS.test(f[j] || "")) j++; else if (/^و?قولي?$/.test(f[j] || "") && TOHIM.test(f[j + 1] || "")) j += 2;   // («ردي عليه وقوليله …»)
    const fits = (id) => { const g = girl(id, nameOf(id)); return p === "هم" || g == null || (g === 1) === (p === "ها"); }; let l = to || b.of.filter((x) => fits(x.id)); if (p === "هم" ? l.length < 2 : l.length !== 1) return null;
    if (l.some((x) => front.includes(x.id)) || (!to && front.some((id) => id !== me && fits(id)))) return null;   // (he stands there, or another one it may be: told now, by Google)
    const w = when(f, raw, j, true); if (w && !w.who) j += w.n; while (/^(?:من فضلك|لو سمحتي|يا فريده) /.test(f.slice(j, j + 2).join(" ") + " ")) j += 2; while (j < f.length && LINK.test(f[j]) && f[j + 1] !== "شاء") j++; let end = f.length; while (end > j && POLITE.test(" " + f.slice(j, end).join(" ") + " ")) end -= f[end - 1] === "بقي" ? 1 : 2;
    if (ASKS.test(f[j] || "") || FUN.test(f[j] || "")) return null;
    const msg = raw.slice(j, Math.max(j, end)).join(" ").replace(/^[\s:،,«"]+|[\s،,.»"]+$/g, "").slice(0, 300), names = l.map((x) => will(x.id, nameOf(x.id))); b.ok = now(); if (!msg) { if (l.length > 1) return null; C.wait = { to: l[0].id, said: nameOf(l[0].id), at: now(), q: l[0].t, by: me }; const h = them(girl(l[0].id, nameOf(l[0].id))); return { k: "carry-what", say: h ? "أقول" + h + " إيه لما أشوف" + h + "؟" : "والرسالة إيه؟" }; }
    return { k: "carry-back", say: "حاضر! " + names.join("، و") + ".", put: l.map((x) => ({ to: x.id, said: nameOf(x.id), t: msg, q: x.t, by: me })) };
  }
  const rec = (p) => ({ to: p.to.ids[0], said: p.to.said, t: p.msg });
  /** she promises it, in the turn `key`: kept now. His words grow while he speaks: the same turn's are put again in the place of the ones before ([] = none of it after all) */
  function put(key, tos, from) {
    let l = read().filter((x) => x.key !== key), t = Math.max(now(), ...l.map((x) => x.at + 1)); const f = (from || []).length === 1 ? from[0] : "";
    for (const x of tos || []) { const by = x.by || (f && f !== x.to ? f : ""); l = l.filter((y) => y.done || !(y.to === x.to && (y.from || "") === by && flat(y.t) === flat(x.t))); l.push(Object.assign({ at: t++, key, to: x.to, said: x.said, from: x.by || (f && f !== x.to ? f : ""), t: x.t }, x.q ? { q: x.q } : {}, x.self ? { self: 1, o: x.o, away: x.away, after: x.after } : {})); } write(l); return (tos || []).length;
  }
  /** «انسي الرسالة»: the newest one for him that isn't said yet */
  function drop(id, self, at) { const l = read(), k = l.map((x) => !x.done && x.to === id && !x.self === !self && (!at || x.at === at)).lastIndexOf(true); if (Array.isArray(at)) { const r = l.filter((x) => !at.includes(x.at)); if (r.length < l.length) write(r); return r.length < l.length; } if (k >= 0) { l.splice(k, 1); write(l); } return k >= 0; }
  /** what her voice is asked to say. Measured Dec 26 on Google (24 calls, made-up names): put this way 11 of 12 were passed on whole, one was not said at all (then `again`); in Arabic she left out
   *  half of two and called «ماما» by a name she made up */
  function text(id, l) {
    if (l[0].self) { const n = nameOf(id), g = girl(id, n), x = g === 1 ? "her" : g === 0 ? "him" : "them", many = l.length > 1; return { call: true, text: "(" + n + " is standing in front of you now. Earlier " + n + " asked you: " + l.slice(0, 3).map((m) => "«" + m.o + "»").join(" and ") + ". This is the moment. Remind " + x + " now in Egyptian, in " + (many ? "two" : "one") + " whole sentence" + (many ? "s" : "") + ": call " + x + " «" + n + "», say that " + (g === 1 ? "she" : "he") + " asked you to remind " + x + ", then of what (" + l.slice(0, 3).map((m) => m.t).join("، و") + "), nothing left out and nothing added, no guess of your own. No tool, just say it.)",
      again: ["(قولي بصوتك دلوقتي ل" + n + " إن" + them(g) + " كان" + (g === 1 ? "ت" : "") + " طالب" + (g === 1 ? "ة" : "") + " منك تفكّري" + them(g) + ": " + l.slice(0, 3).map((m) => m.t).join("، و") + ". في جملة كاملة.)"] }; }
    const said = l[l.length - 1].said, n = said || nameOf(id), g = girl(id, said), x = g === 1 ? "her" : g === 0 ? "him" : "them", a = l.slice(0, 3).map((m) => ({ f: (m.from && nameOf(m.from)) || "", t: m.t, q: m.q || "", g: m.from ? girl(m.from, nameOf(m.from)) : null }));
    const one = (m) => m.q ? n + " had asked you to tell " + m.f + ": «" + m.q + "», and you did. " + m.f + " answers: «" + m.t + "»" : (m.f || "somebody of the house") + " asked you before: «قولي ل" + n + " " + m.t + "»";
    return { call: true, text: "(" + n + " has just come and is standing in front of you. " + a.map(one).join(". And ") + ". Pass " + (a.length > 1 ? "them" : "it") + " on to " + x + " now in Egyptian, in " + (a.length > 1 ? "a few" : "one or two") + " whole sentences: call " + x + " exactly «" + n + "» and by no other name, say who " + (a.length > 1 ? "each" : "it") + " is from, then the whole message, nothing left out and nothing added. No tool, just say it.)",
      again: ["(" + n + " قدامك دلوقتي ومستني" + (g === 1 ? "ة" : "") + " رسالت" + them(g) + ". " + a.map((m) => m.q ? m.f + " رد" + (m.g === 1 ? "ت" : "") + " على رسالت" + them(g) + ": «" + m.t + "»" : (m.f || "حد من البيت") + " قالك: «قولي ل" + n + " " + m.t + "»").join("، و") + ". قولي" + (g === 1 ? "لها" : "له") + " دلوقتي بصوتك الرسالة كلها ومن مين، في جملة كاملة.)"] };
  }
  const due = (id) => read().some((x) => !x.done && x.to === id && now() - x.at > 15000 && now() >= (x.next || 0) && now() >= (x.after || 0) && (!x.away || x.gone));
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
    const ids = front(); away(ids); if (C.busy || C.sent) return false; const id = ids.find(due); if (!id) return false; const why = held(); if (why) { C.why = why; return false; }
    const l0 = read().filter((x) => !x.done && x.to === id && now() >= (x.after || 0) && (!x.away || x.gone)), l = l0.filter((x) => !x.self === !l0[0].self).slice(0, 3); C.busy = true; let ok = false; C.sent = { ids: l.map((x) => x.at), at: now() };   // (her words may be over before this comes back)
    try { ok = await W.Talk.hello(text(id, l), { wait: 9000, carry: true }); } catch (e) { W.FaridaPlug && W.FaridaPlug.err && W.FaridaPlug.err(e, "carry"); } C.busy = false;
    if (!ok) { C.sent = null; later(l.map((x) => x.at)); } return ok;
  }
  const later = (ids) => write(read().map((x) => { if (ids.includes(x.at)) { x.tries = (x.tries || 0) + 1; x.next = now() + RETRY[Math.min(x.tries, RETRY.length) - 1] * 60000; } return x; }));
  const done = (ids) => { C.n += ids.length; const l = read().filter((x) => ids.includes(x.at) && !x.self && x.from && nameOf(x.from)); C.back = l.length ? { to: l[0].to, at: now(), of: l.reduce((a, x) => { const y = a.find((z) => z.id === x.from); if (y) y.t += "، و" + x.t; else a.push({ id: x.from, t: x.t }); return a; }, []) } : null; write(read().map((x) => { if (ids.includes(x.at)) { x.done = now(); x.t = "-"; x.from = ""; delete x.o; delete x.q; } return x; })); };   // (that it was said is remembered for «قلتي لماما؟», its words aren't)
  /** her answer that carried it was heard to its end (talk.js herTurnDone): u = the turn it was asked in, none = the talk she opened with it */
  function told(u) { const s = C.sent; if (!s || (s.u && s.u !== u)) return; C.sent = null; done(s.ids); }
  /** the talk is over and it wasn't: again later */
  function closed() { const s = C.sent; C.sent = null; if (s) later(s.ids); }
  const C = W.FaridaCarry = { line, put, drop, told, parse, remind, mind: null, dropped: null, back: null, undone: null, due: (id) => (id ? due(id) : front().some(due)), look, held, text, list: read, closed, done, KEY, n: 0, why: "", wait: null, sent: null, busy: false, clear: () => write([]) };
  if (W.FaridaPlug && W.FaridaPlug.on) W.FaridaPlug.on("close", closed); if (W.setInterval) W.setInterval(() => { if (C.sent && !C.busy && now() - C.sent.at > 60000 && W.Talk && W.Talk.state === "idle" && now() - ((W.Talk.S || {}).endAt || 0) > 8000) closed(); look().catch(() => {}); }, 1500);
})(typeof window === "undefined" ? globalThis : window);
