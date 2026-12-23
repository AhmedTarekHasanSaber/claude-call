// tail.js: her words are read before they are heard, and what she must not say is kept from the speaker.
// Why (Dec 22, his words: «بتقول مع السلامه كتير و متردش علي كلامنا»): told in her instructions, Google's voice still ended one answer
// in twenty with a goodbye nobody asked for or an offer («تحب أعملك…؟»), or gave the offer instead of the answer. Measured Dec 23: the
// text of a sentence reaches the tablet 0.4 to 1 s before its first sound, and the whole answer's text is here before a second of it
// was played. So the tablet reads along: a goodbye or an offer at the end is cut in the quiet place before it; when it is all she
// had to say, not a sound comes out and she is asked again (talk.js).
// FaridaTail.make({said: his words, bye: he said goodbye, tools: () => a tool ran in this answer}) → a: a.word(text) and a.sound(pcm, rate)
// as they come; then a.bad = null | {why, all, kept}, a.cutAt = the ms of her sound where it stops (null: not known yet). No page, no timers.
(function (W) {
  "use strict";
  const flat = (t) => " " + String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim() + " ";
  // a goodbye of hers («حمد الله على السلامة» and «ترجعوا بالسلامة» aren't)
  const BYE = / (?:مع السلامه|باي باي|باي|سلام يا|سلام بقي|في رعايه الله|الي اللقاء|اشوفك (?:بعدين|قريب|بكره|علي خير)|نتكلم بعدين|نشوفك (?:بعدين|قريب|علي خير)) /;
  // he is going, or saying good night: then it is her place to say it
  const LEAVES = / (?:سلام|السلامه|باي|تصبحي|تصبحوا|هنام|انام|ننام|ماشي يا فريده|همشي|هنمشي|ماشيين|ماشيه|نازل|نازله|نازلين|خارج|خارجه|خارجين|رايح|رايحه|رايحين|مسافر|مسافره|مسافرين|اشوفك|نشوفك|يلا بينا) /;
  // an offer, or «حاجة تانية؟»: a question to him about what SHE could do next
  const OFFER = [/ (?:تحب|تحبي|تحبوا|تحبوني|تحبني|تحبيني) /, / (?:عايز|عايزه|عايزين|عاوز|عاوزه|محتاج|محتاجه|محتاجين|نفسك|حابب|حابه) (?:\S+ ){0,4}(?:اعمل|اقول|احكي|ارسم|اشغل|اجيب|اساعد|اوري|اغني|العب|نلعب|اعرف)\S* /, / (?:اعملك|اقولك|احكيلك|ارسملك|اشغلك|اشغلكم|اجيبلك|اساعدك|اوريك|اغنيلك) (?:\S+ ){0,5}$/, / (?:حاجه|خدمه|سؤال) (?:تاني|تانيه|غيره|غيرها) /, / (?:اقدر|ممكن) (?:اساعد|اعمل)\S* /];
  // … and without a question mark: «قوليلي لو احتاجتي حاجة تانية», «أنا هنا لو عوزت حاجة»
  const NEED = [/ لو (?:احتاج|احتج|محتاج|عوز|عايز|عاوز|حبيت|حابب)\S* (?:\S+ )*(?:حاجه|مساعده|شي|مني) (?:\S+ )*(?:تاني|تانيه|قولي|قوليلي|قوللي|قول|ناديني|ناديلي|كلميني|كلمني|انا هنا|موجوده|عينيا|عنيا|معاكي|معاك) /, / (?:قولي|قوليلي|قوللي|قولي لي|ناديني|كلمني|كلميني|انا هنا|انا موجوده) (?:\S+ ){0,2}لو (?:احتاج|احتج|محتاج|عوز|عايز|عاوز|حبيت|حابب)/, / (?:تحت امرك|في خدمتك) (?:في |لو )/, / (?:اي وقت|اي حاجه) (?:تحتاج|تحبي|تعوز|تعوزي|تاني)/];
  const PLAY = / (?:نلعب|العب|لعبه|لعب|اختار|اختاري|رايك|تختاري) /;   // he left the choice to them both: her question is part of it
  const FILL = /^(?:يا|طب|طيب|ماشي|حاضر|اه|ايوه|ايوا|تمام|اوكي|باشا|حبيبي|حبيبتي|خلاص|اهو|اهي|بص|بصي|و|لا|لأ|يلا|عنيا|من|هه|ها)$/;
  const words = (t) => flat(t).trim().split(" ").filter(Boolean), solid = (t) => words(t).filter((x) => !FILL.test(x)).length;
  const Q = .02;   // the sound is looked at in pieces of 20 ms

  function make(o) {
    o = o || {}; const said = () => flat(typeof o.said === "function" ? o.said() : o.said), yes = (x) => !!(typeof x === "function" ? x() : x), a = { text: "", ms: 0, bad: null, cutAt: null, toks: [], lv: [] }; let peak = 0, carry = [];
    /** where each of her sentences begins, in the text: after . ! ؟ … and after a comma («ماشي، تحب أعملك…؟») */
    function parts(t) { const l = [0], re = /[.!؟?…،,:\n]+\s*/g; let m; while ((m = re.exec(t))) { const i = m.index + m[0].length; if (i < t.length) l.push(i); } return l; }
    const msAt = (i) => { let ms = 0, n = 0; for (const k of a.toks) { if (n > i) break; ms = k.ms; n += k.t.length; } return ms; };   // how much of her sound was here when that letter came
    function judge() {
      const t = a.text, l = parts(t);
      if (!yes(o.bye) && !LEAVES.test(said())) { const m = BYE.exec(flat(t)); if (m) return hit("bye", at(t, m[0].trim())); }
      if (yes(o.tools)) return;   // a list to choose from, a game: her question belongs to it
      const i = l[l.length - 1], s = t.slice(i), f = flat(s), whole = /[؟?]\s*$/.test(s);
      if (NEED.some((x) => x.test(f))) return hit("offer", i);
      if (whole && !PLAY.test(said()) && OFFER.some((x) => x.test(f))) return hit("offer", i);
    }
    /** the letter in her own writing where these flattened words begin */
    function at(t, w) { const first = w.split(" ")[0]; let i = -1; const re = /\S+/g; let m; const k = w.split(" ").length; const l = []; while ((m = re.exec(t))) l.push(m); for (let j = 0; j + k <= l.length; j++) if (flat(l.slice(j, j + k).map((x) => x[0]).join(" ")).trim() === w) { i = l[j].index; break; } if (i < 0) for (const x of l) if (flat(x[0]).trim() === first) { i = x.index; break; } return Math.max(0, i); }
    function hit(why, i) {
      const kept = a.text.slice(0, i).replace(/[\s،,:]+$/, ""), all = !solid(kept);   // «ماشي، تحب…؟»: nothing is left of it
      a.bad = { why, all, kept: all ? "" : kept }; a.badMs = all ? 0 : msAt(i); a.cutAt = all ? 0 : null; if (!all) find();
    }
    a.word = (t) => { if (!t) return a.bad; a.toks.push({ ms: a.ms, t }); a.text += t; if (!a.bad) judge(); return a.bad; };
    /** her sound as it comes: only how loud each 20 ms is */
    a.sound = (pcm, rate) => {
      const n = Math.round((rate || 24000) * Q), x = carry.length ? carry.concat(Array.from(pcm)) : pcm; let i = 0;
      for (; i + n <= x.length; i += n) { let s = 0; for (let j = i; j < i + n; j += 2) s += x[j] * x[j]; const v = Math.sqrt(s / (n / 2)) / 32768; a.lv.push(v); if (v > peak) peak = v; }
      carry = Array.from(x.slice ? x.slice(i) : Array.prototype.slice.call(x, i)); a.ms += pcm.length / (rate || 24000) * 1000; if (a.bad && a.cutAt == null) find();
    };
    /** the quiet place before the words that must not be heard: the longest near where their text came (measured: the text of a
     *  word comes from 0.3 s after its sound to 0.6 s before it); none by the time it would be heard → the quietest moment there */
    function find() {
      const lo = Math.max(0, Math.round((a.badMs - 450) / 20)), hi = Math.round((a.badMs + 700) / 20), thr = Math.max(.004, peak * .06); let best = null, run = 0;
      for (let i = lo; i <= Math.min(hi, a.lv.length); i++) {
        if (i < a.lv.length && a.lv[i] < thr) { run++; continue; }
        if (run >= 4 && (!best || run > best.n)) best = { i: i - run, n: run }; run = 0;
      }
      if (best && (best.n >= 6 || a.lv.length > hi)) { a.cutAt = best.i * 20 + 40; return; }
      if (a.lv.length <= hi) return;   // more of it to come
      let q = lo, v = 9; for (let i = lo; i + 3 < Math.min(hi, a.lv.length); i++) { const s = a.lv[i] + a.lv[i + 1] + a.lv[i + 2]; if (s < v) { v = s; q = i; } } a.cutAt = q * 20 + 20;
    }
    /** the last of her sound is here: whatever was looked for is decided now */
    a.end = () => { if (a.bad && a.cutAt == null) { while (a.lv.length <= Math.round((a.badMs + 700) / 20)) a.lv.push(1); find(); } };
    return a;
  }
  W.FaridaTail = { make, flat, solid };
})(typeof window === "undefined" ? globalThis : window);
