// build 94 (Dec 24, 13:07: she was taught an answer in so many words, and three minutes later, with somebody else in front of her, she said the opposite): what somebody asks her to
// keep («افتكري إن …»، «لما حد يسألك … قولي …») goes with her into every talk of the next day at home, whoever is there. The house's memory keeps it for good (its digest comes minutes
// after a talk). On her tablet only, the newest three; «انسي الكلام ده» forgets them. Its words never go into a log.
(function () {
  "use strict";
  const KEY = "farida.taught", DAY = 24 * 3600000, MAX = 3;
  const flat = (t) => String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\p{L}\p{N}]/gu, "").toLowerCase();
  const ASKS = "(?:[يت]?سا?[أا]لو?ك|[يت]?سالوكي|سالتك|[يت]?قولو?ل?ل?ك|قالو?ل?ك|قالتلك|[يت]?كلمك)", SAY = "(?:قولي|قولي?ل[هيمك]\\S*|قوللها|قولله\\S*|ردي|ابقي|ت(?:قولي|ردي)\\S*|هتقولي\\S*|اعملي|غني\\S*)";
  const TEACH = [
    new RegExp(" (?:لما|لو|كل|اي|اللي) (?:\\S+ ){0,4}?" + ASKS + " (?:\\S+ ){0,16}?" + SAY + " \\S"),
    / (?:افتكري|احفظي|اتعلمي|سجلي|خلي بالك|خدي بالك|ما ?تنسيش|خليكي (?:فاكره|عارفه)) (?:\S+ ){0,2}?(?:ان|انك|انه|انها|انهم|اننا|اني|كل|لما|لو) (?:\S+ )?\S{2}/,
    / (?:هنا|النهارده|دلوقتي) و ?رايح (?:\S+ )+\S{2}/,
  ], FORGET = / انسي (?:كل )?(?:الكلام (?:ده|دا|اللي)|(?:كل )?اللي (?:قلت|قولت|قالت|قالو|علمت|اتعلمت|اتفقنا|حفظت)\S*) /, NOT = / (?:انسيه|انسيها|انسيهم|انسي الموضوع|بلاش (?:دي|ده)) /;
  /** a talk's lines ([{r: "he"|…, t}]) → what he taught her in it, with what she answered to it; forget: he took it back after it */
  function of(lines) {
    const out = []; let forget = false; const l = lines || [];
    l.forEach((x, i) => {
      if (x.r !== "he") return; const w = String(x.t || "").replace(/\s+/g, " ").trim().split(" "), f = [], at = []; w.forEach((q, j) => { const c = flat(q); if (c) { f.push(c); at.push(j); } });
      const t = " " + f.join(" ") + " "; if (FORGET.test(t)) { out.length = 0; forget = true; return; } if (NOT.test(t)) { out.pop(); return; }   // (a bare «انسيها» takes back what was just said, never the rest)
      let a = -1; for (const re of TEACH) { const m = re.exec(t); if (m && (a < 0 || m.index < a)) a = m.index; } if (a < 0) return;
      const from = at[t.slice(0, a + 1).split(" ").length - 2] || 0; let s = w.slice(from, from + 40).join(" "); if (s.length > 240) s = s.slice(0, 240); const nx = l[i + 1];
      out.push({ t: s, a: nx && nx.r !== "he" ? String(nx.t || "").replace(/\s+/g, " ").trim().slice(0, 140) : "" });
    });
    return { list: out.slice(-MAX), forget };
  }
  const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY) || "[]"); return Array.isArray(l) ? l.filter((x) => x && x.t && x.at) : []; } catch (e) { return []; } };
  const write = (l) => { try { if (l.length) localStorage.setItem(KEY, JSON.stringify(l)); else localStorage.removeItem(KEY); } catch (e) {} };
  /** a talk is over (at home): what it taught her stays a day → how many there are now */
  function keep(lines, place, now) {
    if (place === "office") return 0; const t = now || Date.now(), g = of(lines); let l = g.forget ? [] : read().filter((x) => t - x.at < DAY); if (!g.list.length && !g.forget) return l.length;
    for (const x of g.list) { l = l.filter((y) => flat(y.t) !== flat(x.t)); l.push({ at: t, t: x.t, a: x.a }); } write(l = l.slice(-MAX)); return l.length;
  }
  const ago = (ms) => { const m = Math.round(ms / 60000), h = Math.round(m / 60); return m < 3 ? "من شوية" : m < 11 ? "من " + m + " دقايق" : m < 55 ? "من " + m + " دقيقة" : h < 2 ? "من ساعة" : h === 2 ? "من ساعتين" : h < 11 ? "من " + h + " ساعات" : "من " + h + " ساعة"; };
  /** the note that goes with the first words of a talk at home, "" when there is nothing */
  function note(place, now) {
    if (place === "office") return ""; const t = now || Date.now(), l = read().filter((x) => t - x.at < DAY && t >= x.at - 60000); if (!l.length) return "";
    return "(حاجات اتعلمتيها في كلام فات واتطلب منك تفتكريها: " + l.map((x) => ago(t - x.at) + " اتقالك «" + x.t + "»" + (x.a ? " ورديتي «" + x.a + "»" : "")).join("؛ ") + ". لو الكلام دلوقتي جه على حاجة منهم خليكي على اللي اتفقتوا عليه، مع أي حد بيكلمك، إلا لو كلام يجرح حد أو قلة أدب أو سر: ده ماتقوليهوش. ولو ماجاش، ماتجيبيش سيرتهم.)";
  }
  window.FaridaTaught = { of, keep, note, KEY, clear: () => write([]) };
})();
