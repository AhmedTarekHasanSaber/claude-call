// tail.js: her words are read before they are heard, and what she must not say is kept from the speaker.
// Why (Dec 22, his words: «بتقول مع السلامه كتير و متردش علي كلامنا»): told in her instructions, Google's voice still ended one answer
// in twenty with a goodbye nobody asked for or an offer («تحب أعملك…؟»), or gave the offer instead of the answer. Measured Dec 23: the
// text of a sentence reaches the tablet 0.4 to 1 s before its first sound, and the whole answer's text is here before a second of it
// was played. So the tablet reads along: a goodbye or an offer at the end is cut in the quiet place before it; when it is all she
// had to say, not a sound comes out and she is asked again (talk.js). Better one offer too many than a story cut in the middle: a
// goodbye or a question that somebody in a story or a joke says is left alone.
// FaridaTail.make({said: his words, bye: he said goodbye, tools: a tool ran in this answer, friend: a talk with a child}) → a: a.word(text) and a.sound(pcm, rate) as
// they come, a.settle() when no word came for a while (a.wait = it wants that), a.end() at the end of her turn; then
// a.bad = null | {why, all, kept}, a.cutAt = the ms of her sound where it stops (null: not known yet). No page, no timers.
(function (W) {
  "use strict";
  const bare = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
  const flat = (t) => " " + bare(t) + " ";
  // a goodbye of hers («حمد الله على السلامة», «ترجع بالسلامة» aren't); what may follow it and it still is one
  const BYES = ["مع السلامه", "باي باي", "باي", "سلام يا", "سلام بقي", "في رعايه الله", "الي اللقاء", "اشوفك بعدين", "اشوفك قريب", "نشوفك بعدين", "نتكلم بعدين", "نشوفك علي خير", "اشوفك علي خير"].map((x) => x.split(" "));
  const AFTER = /^(?:يا|بقي|دلوقتي|حبيبي|حبيبتي|باشا|خلي|خلوا|و?نتكلم|و?[ان]شوف\S*|و?تصبح\S*|في|سلام|باي|الله)$/;
  // he is going, going to bed, or asks about the word itself: then it is her place to say it
  const LEAVES = / (?:سلام|السلامه|باي|bye|goodbye|تصبحي|تصبحوا|[اهن]?ه?نام|ينام|تنام|نايم|نايمه|نايمين|(?:انا|احنا|يلا) ماشي\S*|ماشيه|ماشيين|ه[نا]?مشي|امشي|هنمشي|نازل\S*|ه[ن]?نزل|خارج\S*|ه[ن]?خرج|رايح\S*|ه[ن]?روح|اروح|مروح\S*|مسافر\S*|ه[ن]?سافر|هسيبك\S*|ه[ن]?قوم|طالع\S*|[ان]شوفك\S*|يلا بينا) /;
  // an offer, or «حاجة تانية؟»: a question to him about what SHE could do next
  const DO1 = "(?:اعمل|اقول|احكي|ارسم|اشغل|اجيب|اساعد|اوري|اغني|افتح|ادور|انادي|اعرض)";
  const OFFER = [/ (?:تحب|تحبي|تحبوا|تحبني|تحبيني) /, new RegExp(" (?:عايز|عايزه|عايزين|عايزني|عايزاني|عاوز|عاوزه|محتاج|محتاجه|محتاجين|نفسك|حابب|حابه) (?:\\S+ ){0,4}(?:" + DO1 + "|العب|نلعب|اعرف)\\S* "), new RegExp(" " + DO1 + "\\S*ك(?:م|ي|و)? (?:\\S+ ){0,5}$"), / (?:حاجه|خدمه|سؤال) (?:تاني|تانيه|غيره|غيرها) /, / (?:اقدر|ممكن) (?:اساعد|اعمل)\S* /];
  const MORE = /^(?:كمان|تاني|تانيه|غيرها|نكته|حدوته|فزوره|قصه|حكايه)$/;   // «… أقولك واحدة كمان؟» is hers, whoever spoke before it
  const ASKS = /^و?(?:تحب|تحبي|تحبوا|تحبني|تحبيني|عايزني|عايزاني|عاوزني|عاوزاني)$/, MINE = new RegExp("^" + DO1 + "\\S*$");
  // … and without a question mark: «قوليلي لو احتاجتي حاجة تانية», «أنا هنا لو عوزت حاجة», «لو تحب ممكن أشغلك…»
  const NEED = [new RegExp(" ف?لو (?:تحب|تحبي|تحبوا|عايز|عايزه|عايزين|عاوز|حابب|حابه) (?:\\S+ ){0,3}" + DO1 + "\\S*ك(?:م|ي|و)? "), / لو (?:احتاج|احتج|محتاج|عوز|عايز|عاوز|حبيت|حابب)\S* (?:\S+ )*(?:حاجه|مساعده|شي|مني) (?:\S+ )*(?:تاني|تانيه|قولي|قوليلي|قوللي|قول|ناديني|ناديلي|كلميني|كلمني|انا هنا|موجوده|عينيا|عنيا|معاكي|معاك) /, / (?:قولي|قوليلي|قوللي|قولي لي|ناديني|كلمني|كلميني|انا هنا|انا موجوده) (?:\S+ ){0,2}لو (?:احتاج|احتج|محتاج|عوز|عايز|عاوز|حبيت|حابب)/, / (?:تحت امرك|في خدمتك) (?:في |لو )/, / (?:اي وقت|اي حاجه) (?:تحتاج|تحبي|تعوز|تعوزي|تاني)/];
  // a tool's call read aloud instead of called: «<play game="xo"/>», «show_screen(name=…)», «{"do": …»
  const CODE = /<\/?[a-z][a-z_]*[\s\/>]|[a-z]+_[a-z_]+|[a-z]\w*\s*\(\s*[a-z_]+\s*[=:]|\{\s*["']?[a-z]/i;
  // an example sentence of her instructions said as an answer to something else (Dec 23: asked for the colours, «عاصمتها باريس يا باشا»; the
  // instructions without examples, or with their questions beside them, made worse talks: 56 of 66 lines right instead of 62)
  const NOTE = /^\s*\(\s*(?:من عينيك|اللي قدامك|قدامك|معلومة بس|محدش قدامك|مفيش حد قدامك)/;   // what she only has to know, read aloud (Dec 23)
  const LEAK = [[/ عاصمتها باريس /, /فرنسا|باريس|عاصم/], [/ القطه بتقول مياو /, /قط|بسه|بسبس|مياو|صوت|حيوان|بتقول/]];
  const PLAY = / (?:نلعب|العب|العبي|لعبه|لعب|اختار|اختاري|رايك|تختاري|نختار) /;   // he left the choice to them both: her question is part of it
  // a story, a joke, a riddle, a word he asks about: what somebody says in it isn't hers
  const TALE = / (?:نكته|نكت|نكته\S*|فزوره|فوازير|احكي\S*|حدوته|حواديت|حكايه|حكايات|قصه|اساليني|اسالينا|مسابقه|اختبريني|امتحنيني|وبعدين|كملي|كمل|كمان واحده) /;
  const SAYS = / [وف]?(?:قال|قالت|قالوا|قاله|قالها|قالهم|قالتله|قالتلها|قلت|يقول|تقول|يقوله|بيقول|بتقول|بيقوله|سال|سالت|ساله|سالها|سالته|رد|ردت|نادي|نادت|صرخ|ودع|ودعت|كلمه|يعني|معناها|اسمها|اغنيه) /;
  const FILL = /^(?:يا|طب|طيب|ماشي|حاضر|اه|ايوه|ايوا|تمام|اوكي|باشا|حبيبي|حبيبتي|خلاص|اهو|اهي|بص|بصي|و|لا|يلا|عنيا|من|هه|ها)$/;
  const solid = (t) => bare(t).split(" ").filter((x) => x && !FILL.test(x)).length, count = (t) => bare(t).split(" ").filter(Boolean).length;
  const Q = .02;   // the sound is looked at in pieces of 20 ms

  function make(o) {
    o = o || {}; const said = () => flat(typeof o.said === "function" ? o.said() : o.said), yes = (x) => !!(typeof x === "function" ? x() : x), a = { text: "", ms: 0, bad: null, cutAt: null, wait: false, toks: [], lv: [] }; let peak = 0, carry = [];
    /** where her last sentence begins: after . ! ؟ … and after a comma («ماشي، تحب أعملك…؟») */
    function last(t) { let i = 0; const re = /[.!؟?…،,:\n]+\s*/g; let m; while ((m = re.exec(t))) { const k = m.index + m[0].length; if (k < t.length) i = k; } return i; }
    const msAt = (i) => { let ms = 0, n = 0; for (const k of a.toks) { if (n > i) break; ms = k.ms; n += k.t.length; } return ms; };   // how much of her sound was here when that letter came
    /** a goodbye that is hers: not one somebody says in what she tells, and nothing of the sentence goes on after it. → where it begins, -1 = none, -2 = the next word decides */
    function byeAt(t, now) {
      const l = []; const re = /\S+/g; let m; while ((m = re.exec(t))) l.push({ i: m.index, raw: m[0], w: bare(m[0]) });
      for (let k = 0; k < l.length; k++) for (const b of BYES) {
        if (!b.every((x, j) => l[k + j] && l[k + j].w === x)) continue;
        let from = k; while (from > 0 && k - from < 5 && !/[.!؟?…]$/.test(l[from - 1].raw)) from--;
        if (SAYS.test(" " + l.slice(from, k).map((x) => x.w).join(" ") + " ") || (t.slice(0, l[k].i).match(/«/g) || []).length > (t.slice(0, l[k].i).match(/»/g) || []).length) continue;
        const e = l[k + b.length - 1], n = l[k + b.length]; if (/[.!؟?…،,]$/.test(e.raw) || (n && AFTER.test(n.w)) || b[b.length - 1] === "يا") return l[k].i;
        if (!n) { if (now) return l[k].i; return -2; }
      }
      return -1;
    }
    /** «تحب أقولك على وصفات حلوة»: an offer wherever it begins, with a question mark or not (somebody says it in what she tells: left) → where it begins, or -1 */
    function offerAt(t) {
      const l = []; const re = /\S+/g; let m; while ((m = re.exec(t))) l.push({ i: m.index, raw: m[0], w: bare(m[0]) });
      for (let k = 0; k + 1 < l.length; k++) {
        if (!ASKS.test(l[k].w)) continue; const n = /^(?:اني|انا|ان|بقي)$/.test(l[k + 1].w) ? k + 2 : k + 1; if (!l[n] || !MINE.test(l[n].w)) continue;
        let from = k; while (from > 0 && /^(?:طب|طيب|بس|و|ولا|لو|هل)$/.test(l[from - 1].w)) from--;
        if (SAYS.test(" " + l.slice(Math.max(0, from - 9), from).map((x) => x.w).join(" ") + " ") && !l.slice(n + 1, n + 5).some((x) => MORE.test(x.w))) continue; return l[from].i;
      }
      return -1;
    }
    function judge(now) {
      const t = a.text, h = said(), code = CODE.exec(t); a.wait = false; if (code) return hit("code", code.index);
      if (LEAK.some((x) => x[0].test(flat(t)) && !x[1].test(h)) || NOTE.test(t)) return hit("leak", 0);
      if (!yes(o.bye) && !LEAVES.test(h)) { const i = byeAt(t, now); if (i >= 0) return hit("bye", i); if (i === -2) a.wait = true; }
      if (yes(o.tools) || yes(o.friend) || count(t) > 32) return;   // a list to choose from, a game: her question belongs to it; a long answer: she may ask; a child she plays with (pals.js): «تيجي نلعب؟» is what he asked for (Dec 23)
      const j = PLAY.test(h) ? -1 : offerAt(t); if (j >= 0) return hit("offer", j);
      const i = last(t), f = flat(t.slice(i)); if (i && SAYS.test(flat(t.slice(Math.max(0, i - 60))))) return;
      if (NEED.some((x) => x.test(f))) return hit("offer", i); if (i && TALE.test(h)) return;
      if (/[؟?]\s*$/.test(t) && !PLAY.test(h) && OFFER.some((x) => x.test(f))) return hit("offer", i);
    }
    function hit(why, i) {
      const kept = a.text.slice(0, i).replace(/[\s،,:]+$/, ""), all = !solid(kept);   // «ماشي، تحب…؟»: nothing is left of it
      a.wait = false; a.bad = { why, all, kept: all ? "" : kept }; a.badMs = all ? 0 : msAt(i); a.cutAt = all ? 0 : null; if (!all) find();
    }
    a.word = (t) => { if (!t) return a.bad; a.toks.push({ ms: a.ms, t }); a.text += t; if (!a.bad) judge(false); return a.bad; };
    a.settle = () => { if (!a.bad && a.wait) judge(true); return a.bad; };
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
    a.end = () => { a.settle(); if (a.bad && a.cutAt == null) { while (a.lv.length <= Math.round((a.badMs + 700) / 20)) a.lv.push(1); find(); } };
    return a;
  }
  W.FaridaTail = { make, flat, solid };
})(typeof window === "undefined" ? globalThis : window);
