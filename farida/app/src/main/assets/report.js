// report.js (build 149, Dec 28; he said «ساعات كتير بتعمل حاجات غلط ببلغها ان هي دي غلط وابعتيها عشان تتصلح، ما بتبعتهاش … بتصورني من غير ما اطلب منها، وبتتكلم من غير ما اطلب،
// وبتتدخل في الحديث وانا بكلم حد»). Three things, and nothing here is ever a guess about who he is:
//   1. what he complains of in her goes to the house at once (POST farida/report, kept there for whoever repairs her) and «وصل بلاغك ✓» shows only when the house said it has it;
//      one that didn't get through waits here and goes by itself. The house reads every talk once an hour too (farida_review.py): one missed here is found there.
//   2. when a photo is really asked for: «بتصوريني ليه», «محدش قالك تصوريني», «خدي صورة للتلفزيون» are not (they all took his picture before).
//   3. «محدش كلمك», «أنا بكلم حد»: she stops, with no word at all.
(function () {
  "use strict";
  const W = window, KEY = "faridaReports", S = { sent: 0, failed: 0, last: null, q: [] };
  const flat = (t) => W.FaridaLooks ? W.FaridaLooks.flat(t) : " " + String(t || "") + " ";

  // ---- 2. a photo
  const ASK = / (?:و|ف)?(?:صوريني|صورينا|صورونا|صورني|صورنا|تصوريني|تصورينا|خدي?(?:لي|لنا)? (?:لي |لنا |ليا )?(?:صوره|سيلفي|لقطه)|(?:ناخد|اعملي|اعمليلي) (?:صوره|سيلفي)|(?:عايز|عايزه|عاوز|عاوزه|نفسي) اتصور|(?:عايزين |يلا |تعالي )نتصور) /,
    // a complaint, a no, something that was: never an ask
    NOT = / (?:محدش|ماحدش|بلاش|ليه|(?:ما?)?تصور\S*ش|بتصور\S*|بيصور\S*|صورتي\S*|\S*طلبت\S*|بطلي|بتاخدي|خدتي|اخدتي|اتصورت\S*|مش (?:عايز|عايزه|عايزك|عاوز|عاوزه|عاوزك)|(?:اللي )?(?:بتقول|بيقول|بتقولي|بيقولك|قالك|قالت|قال|بقول|بقولك)(?= \S*صور)|عبيطه|غبيه|حماره|انتي عبيطه) /,   // (Jan 1: ticket #17, Dec 31 18:27: «اللي بتقول صوري يا فريدة انتي عبيطة؟» quoted it as a fault, and her tool took it for an ask)
    ELSE = / (?:و)?(?:منه|منها|منهم|\S*التلفزيون|\S*التليفزيون|\S*الشاشه|للتلفزيون|للتليفزيون|للشاشه|\S*الكاميرات?|للكاميرات?) /;
  /** his words ask her to take a picture of whoever is in front */
  function photo(text) {
    const t = flat(text); if (NOT.test(t)) return false;
    if (/ (?:سيلفي|selfie) /i.test(t) && t.trim().split(" ").length <= 3) return true;
    return ASK.test(t) && !(/ (?:صوره|لقطه) /.test(t) && ELSE.test(t));
  }
  const STOP = /^ (?:يا فريده )?(?:لا|لأ|خلاص)(?: (?:لا|بلاش|كفايه|يا فريده|بس|خلاص))? $| (?:بلاش|استني|(?:ما?)?تصور\S*ش|بطلي|الغي\S*|مش عايز\S*|مش عاوز\S*) /;
  /** her voice wants to take one: "" = go on, else what she is told instead. No words of his = nothing to judge by */
  function photoTool(text, herLast) {
    const t = flat(text), n = t.trim() ? t.trim().split(" ").length : 0;
    if (!n || (ASK.test(t) && !NOT.test(t) && !(/ (?:صوره|لقطه) /.test(t) && ELSE.test(t)))) return "";
    if (/ \S*(?:صوره|صور|لقطه) /.test(t) && ELSE.test(t) && !NOT.test(t)) return "(ماتصورتش أي صورة: كاميرتك شايفة اللي واقف قدامك بس، ومش بتصوّر التلفزيون ولا الشاشات. قوليله كده في جملة، وماتقوليش إنك صورتي.)";
    if (!NOT.test(t) && / (?:\S*صور\S*|سيلفي|لقطه|selfie|photo|picture) /i.test(t)) return "";
    if (n <= 4 && / (?:اه|ايوه|ماشي|يلا|اوكي|ok|yes|تمام|طيب|ياريت|يا ريت|اكيد|طبعا|جاهز\S*|اتفضلي|كمان|تاني|تانيه) /i.test(t) && /صور/.test(String(herLast || "").slice(-80))) return "";
    return "(ماتصورتش أي صورة: محدش طلب صورة. ماتقوليش إنك صورتي، وردّي على كلامه هو.)";
  }

  // ---- 3. it wasn't said to her
  const TALKTO = "(?:حد|واحد|واحده|ماما|بابا|مراتي|صاحبي|اخويا|اختي|الناس|العيال|الولاد|البنات|ناس|فريده (?:علي |ع |في )?(?:ال)?(?:موبايل|تليفون))",
    BUTT = new RegExp(" (?:محدش|ماحدش|مفيش حد|ما حدش) (?:كلمك|بيكلمك|كان بيكلمك|ناداكي|نداكي|ندهلك|نادي عليكي|بينادي عليكي|بيناديكي|سالك|طلب منك حاجه|طلب منك تتكلمي|قالك (?:اتكلمي|تتكلمي|ردي)) " +
      "| (?:مش|ما) (?:بكلمك|بنكلمك|بناديكي|بنادي عليكي|كنت بكلمك) | (?:ما ?كلمتكيش|م?كلمتكيش|ما ?ناديتكيش|مناديتكيش|ما ?ناديتش عليكي|مناديتش عليكي|ما ?بكلمكيش|مبكلمكيش) " +
      "| (?:ما ?تتدخليش|متتدخليش|بتتدخلي|بتدخلي في الكلام|بتقاطعيني|بتقاطعينا) | انا (?:كنت )?بكلم " + TALKTO + "(?: (?:دلوقتي|يا فريده|مش انتي|مش بكلمك))? $| بتتكلمي (?:لوحدك|من غير (?:ما )?(?:حد|احد|اطلب|طلب|نطلب|انادي|ينادي\\S*|يكلمك)) ");
  const butt = (text) => { const t = flat(text); return BUTT.test(t) && t.trim().split(" ").length <= 24; };

  // ---- 1. what he says is wrong in her
  const SEND = / (?:بلغ|بلغي|بلغيها|بلغها|بلغيهم|بلغيه|ابلغي|تبلغي\S*|سجليها|سجليه|ابعتيها|ابعتيه|ابعتها|تبعتيها|اكتبيها|اكتبيه|صلحي|صلحيها|صلحيه) /, SEND2 = / (?:سجلي|ابعتي|اكتبي|قوليلهم) (?:ان )?(?:ال)?(?:غلطه|غلطه دي|غلطتك|ده غلط|دي غلط) /,
    WRONG = / (?:و|ب|ال|بال)?(?:غلط|غلطه|غلطات|الغلطه|الغلط|الغلطات|غلطتك|مشكله|المشكله|عيب|العيب|تتصلح|يتصلح|يتصلحوا|يصلحوها|يصلحوه|تتعدل|تتعمل تاني|تتكررش|تتكرر) /,
    // «ابعتي رسالة لماما», «بلغي بابا ان …»: somebody else's business
    FOR = / (?:ل(?!كلود|لبيت)\S{2,}|رساله|واتس\S*|النوته|ماما|بابا|تيته|جدو|عمو|خالو|طنط|الدكتور|المدرسه|الشركه|الصيانه) /,
    MINE = / انتي? (?:\S+ )?(?:غلطتي|غلطانه) | (?:عملتي\S*|قلتي\S*|قولتي\S*|رديتي) (?:حاجه|ده|دي|كده|كلام) غلط | (?:الغلطه دي منك|دي غلطه منك|ده غلط منك|دي غلطتك) | (?:ما ?تعمليش|متعمليش) (?:كده|الحركه دي) تاني /,
    SHOT = / (?:بتصور\S*|صورتيني|صورتينا|خدتيلي صوره|اخدتي صوره|خدتي صوره) /, UNASKED = / (?:ليه|من غير|محدش|ماحدش|\S*طلبت\S*|غلط\S*|كل شويه|لوحدك|بطلي|مش عايز\S*|مش عاوز\S*) /;
  // build 150: «ما ده كده بلاغ», «سجلي بلاغ» (not «وريني البلاغات», «البلاغ وصل؟»)
  const ASKS = / (?:ده|دي|كده|سجلي\S*|اعملي\S*|افتحي\S*|ابعتي\S*|خدي\S*|اكتبي\S*) (?:لي |كده |ب)?(?:ال)?بلاغ /, NOASK = / (?:فين|وصل|وصلت|خلص|كام|امتي|رقم) /;
  /** "" | photo | butt | fix | ask. (cut, late, deaf, odd, say: sure.js has them) */
  function kind(t) {   // (t is flat already)
    if (t.trim().split(" ").length > 30) return "";
    if (SHOT.test(t) && UNASKED.test(t)) return "photo";
    if (/ (?:ما?)?تصور\S*ش /.test(t) && (/ من غير /.test(t) || (W.Photo && (W.Photo.counting || (W.Photo.last && Date.now() - W.Photo.last.at < 60000))))) return "photo";   // («ما تصورينيش» alone, and no photo was taken: only a no)
    if (BUTT.test(t)) return "butt";
    return ((SEND.test(t) || SEND2.test(t)) && WRONG.test(t) && !FOR.test(t)) || MINE.test(t) ? "fix" : ASKS.test(t) && !NOASK.test(t) && !FOR.test(t.replace(/ (?:ل|ال|لل)?بلاغ /g, " ")) ? "ask" : "";
  }
  const LINES = { photo: ["حقك عليا، ماكانش المفروض أصوّرك. ببلّغ عنها حالًا عشان تتصلح.", "معاك حق، دي غلطتي. ببعت البلاغ دلوقتي عشان تتصلح."],
    butt: ["حقك عليا، ساكتة أهو."], ask: ["تمام، بسجّله حالًا.", "حاضر، ببعته للبيت دلوقتي."], fix: ["معاك حق. ببعت البلاغ دلوقتي عشان تتصلح.", "تمام، ببلّغ عنها حالًا عشان تتصلح."] };

  // ---- to the house
  const ls = () => { try { return W.localStorage; } catch (e) { return null; } };
  const save = () => { try { ls().setItem(KEY, JSON.stringify(S.q.slice(-10))); } catch (e) {} };
  try { const l = JSON.parse((ls() && ls().getItem(KEY)) || "[]"); if (Array.isArray(l)) S.q = l.slice(-10); } catch (e) {}
  function toast(text) {
    try { const el = document.getElementById("note"); if (!el) return; el.textContent = text; el.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => { if (el.textContent === text) { el.textContent = ""; el.classList.remove("on"); } }, 7000); } catch (e) {}
  }
  let going = false; const wait = new Map();   // id → who waits for its number
  async function flush() {
    if (going || !S.q.length || !W.Talk || !W.Talk.nasPost) return; going = true; let n = 0;
    while (S.q.length) {
      const x = S.q[0];
      try {
        const r = await W.Talk.nasPost("farida/report", x, 9000); if (!r || r.ok !== true) throw new Error("not kept");
        S.q = S.q.filter((y) => y !== x); save(); S.sent++; n = (r.t && r.t.n) || n || -1; const w = wait.get(x.id); if (w) w(r.t || null); if (W.FaridaTickets) W.FaridaTickets.got(x, r.t, !!w); if (S.last && S.last.id === x.id) { S.last.ok = true; S.last.n = (r.t && r.t.n) || 0; }
      } catch (e) {
        S.failed++; if (S.last && S.last.id === x.id) S.last.ok = false;
        if (e && (e.code === 400 || e.code === 413)) { S.q = S.q.filter((y) => y !== x); save(); continue; }   // one the house can't take doesn't hold up those behind it
        break;
      }
    }
    going = false; if (n) toast("وصل بلاغك ✓" + (n > 0 ? " رقم " + n : ""));
  }
  /** what waits: thirty at most, and what he asked for in so many words is the last to go */
  const keep = () => { while (S.q.length > 30) { const i = S.q.findIndex((x) => !x.tool && !/^(?:fix|ask)$/.test(x.k)); S.q.splice(i < 0 ? 0 : i, 1); } };
  /** the same sentence, grown or written again: most of the shorter one's words are in the other */
  const same = (a, b) => { const w = (x) => [...new Set(flat(x).trim().split(" "))], p = w(a), q = w(b), [s, l] = p.length < q.length ? [p, q] : [q, p]; return s.filter((x) => l.includes(x)).length >= s.length * .7; };
  /** he complained: k, his words, the last lines of the talk and its marks (codes) → on its way; the same one within 20 s goes once */
  function send(k, said, lines, marks) {
    const now = Date.now(); if (S.last && S.last.k === k && now - S.last.at < 20000 && (!/^(?:fix|ask)$/.test(k) || same(said, S.last.said))) return false;   // (build 150: another thing he wants is another report)
    const id = "r" + now.toString(36); S.last = { k, at: now, ok: null, id, said };
    S.q.push({ id, k, at: Math.round(now / 1000), said: String(said || "").slice(0, 400), lines: (lines || []).slice(-10).map((x) => ({ r: x.r, t: String(x.t || "").slice(0, 300) })), log: (marks || []).slice(-40).map((x) => String(x).slice(0, 60)) });
    keep(); save(); flush(); return true;
  }
  /** build 150: her tool (tickets.js): what he wants in clear words → its number from the house, or null: it waits here and goes by itself */
  function add(o, ms) {
    const id = "t" + Date.now().toString(36) + S.q.length; S.last = { k: o.k, at: Date.now(), ok: null, id };
    S.q.push({ id, k: o.k, at: Math.round(Date.now() / 1000), text: String(o.text).slice(0, 240), said: String(o.said || "").slice(0, 400), by: o.by || "", tool: 1, lines: (o.lines || []).slice(-10).map((x) => ({ r: x.r, t: String(x.t || "").slice(0, 300) })), log: (o.marks || []).slice(-40).map((x) => String(x).slice(0, 60)) }); keep(); save();
    return new Promise((ok) => { const t = setTimeout(() => { wait.delete(id); ok(null); }, ms); wait.set(id, (v) => { clearTimeout(t); wait.delete(id); ok(v); }); flush().then(() => { if (wait.has(id) && S.q.some((x) => x.id === id) && !going) flush(); }); });
  }
  /** «البلاغ وصل؟», «بعتيها؟»: what is true, or "" */
  function told(text) {
    const t = flat(text); if (t.trim().split(" ").length > 9 || !S.last || Date.now() - S.last.at > 30 * 60000) return "";
    if (!/ (?:وصل|وصلت|بعتي|بعتيها|بعتيه|بلغتي|بلغتيها|بلغتيهم|سجلتي|سجلتيها|اتبعت|اتبعتت) /.test(t) || !/ (?:البلاغ|بلاغي|الغلطه|المشكله|الشكوي|بعتيها|بلغتيها|بلغتيهم|سجلتيها|اتبعتت|بلغتي) /.test(t)) return "";
    return S.last.ok ? "أيوه، البلاغ وصل البيت واتسجل" + (S.last.n ? " برقم " + S.last.n : "") + "." : "لسه ما وصلش، وهيتبعت لوحده أول ما البيت يرد.";
  }
  setInterval(flush, 2 * 60000); setTimeout(flush, 20000);
  W.FaridaReport = Object.assign(S, { photo, photoTool, stop: (t) => STOP.test(flat(t)), butt, kind, LINES, send, add, flush, told });
})();
