// his.js: what is his alone (build 141).
// He said, Dec 27: «فريده بتفضل تطلع معلومات عن الشبكه و الانترنت و هيا بتلعب مع [بنته]. المفروض الحجات دي لطارق … و اي حد تاني مش من حقه تقوله المعلومات دي».
// Why it happened: every report the house makes to him (its lines, usage, problems, what was repaired) came to the tablet too and was said at once in whatever talk was open, a child's game too; and
// house_status answered whoever asked.
//   · The house's own news (nobody asked) are said only to HIM: his face in front, nobody else there, no game on. Else they wait for such a talk (an hour at most: they rang his phone anyway).
//   · The house's state, internet, network and devices are told only when HE asks: his voice; or his face in front with nobody else there and a voice that isn't a child's. Not sure = not told.
//   · An answer of the house to somebody's order is said as always, unless it speaks of the network: then the same rule.
//   · What her voice's setup holds of the network (the house's facts, the data she used) is left out of it: what isn't there can't slip out.
// Since build 142 the internet's orders too (a device's internet off or on, the router): «خلي أوامر النت كمان ليا انا بس». Any other order (the TV, the lights) is done whoever says it. His car has rules of its own (car.js). Nothing is kept or sent.
(function (W) {
  "use strict";
  const OTHER_MS = 15000, NEWS_MS = 60 * 60000, VOICE_WAIT = 1200;
  const S = { no: 0, held: 0, said: 0 };   // today's page: refused . held back . told him
  const flat = (t) => " " + String(t || "").toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\u0621-\u064Aa-z0-9]+/g, " ").trim() + " ";
  const PRIV = / (?:[وفبلك]|لل|ال|وال|بال|عال|فال|كال)?(?:انترنت|نت|شبكه|شبكات|شبكتنا|شبكتي|اجهزه|جهاز متصل|متصل|متصله|متصلين|متوصل|متوصله|متوصلين|مشاكل|خط we|الخط (?:الاول|التاني)|واي ?فاي|وايفاي|راوتر\S*|باقه|باقات|استهلاك\S*|جيجا\S*|ميجا\S*|تحميل|سيرفر\S*|باسورد\S*|في بي ان|ناس بيرد|internet|network|wi ?fi|router|usage|nas|vpn|dns|ip|mac address|\d*gb|\d*mb|ntfy|tailscale|github|ssd|nvme) /;
  const ORDER = / (?:[وف])?(?:رستر\S*|ريستارت|رستارت|اعمل|اعملي|امنع|امنعي|احرم|احرمي|افصل|افصلي|وصل|وصلي|ادي|اقطع\S*|اقطعي\S*|رجع\S*|افتح\S*|اقفل\S*|شغل\S*|طفي\S*|اطفي\S*|وقف\S*|ارفع\S*|وطي\S*|علي الصوت) /;
  const priv = (t) => PRIV.test(flat(t));
  /** a request to the house that asks for what is his to know (not an order to do something) */
  const asksPriv = (t) => priv(t) && !ORDER.test(flat(t));
  /** build 142 (he said Dec 27: «خلي أوامر النت كمان ليا انا بس»): an order that touches the internet, the router or the network (not «اطفي الأجهزة») */
  const netOrder = (t) => PRIV.test(flat(t).replace(/ (?:ال)?(?:اجهزه|مشاكل)(?= )/g, " "));
  const car = () => !!(W.FaridaCar && W.FaridaCar.on);
  const owner = (id) => { try { return !!id && (W.Faces.people || []).some((p) => p && p.id === id && p.role === "owner" && !p.unk); } catch (e) { return false; } };
  /** when his face was seen last, and is anybody else in front now? */
  function look() {
    const P = W.FaridaPlug; let at = 0, others = false; const now = Date.now();
    try { at = P.lastSeen("owner") || 0; } catch (e) {}
    try { others = P.present().some((p) => p.who !== "owner" && now - p.last < OTHER_MS); } catch (e) {}
    try { others = others || ((W.Faces.S || {}).tracks || []).some((t) => t && t.pid && !owner(t.pid)) || ((W.Faces.S || {}).tracks || []).some((t) => t && !t.pid && now - (t.first || now) > 4000); } catch (e) {}
    return { ago: at ? now - at : Infinity, others };
  }
  /** he stands there now and nobody else does */
  const alone = () => { if (car()) return true; const l = look(); return l.ago < OTHER_MS && !l.others; };
  /** may the house's own news be said now? He alone, and it isn't somebody else's voice that talks to her */
  function news(u) {
    if (!alone()) return false; let w = null; try { const V = W.FaridaVoices; w = u && V && V.whose ? V.whose(u) : null; } catch (e) {}
    return !(w && (w.kid || (w.id && !owner(w.id))));
  }
  /** is it he who speaks? (u: talk.js's turn) */
  function asks(u) {
    if (car()) return true;
    let w = null; try { const V = W.FaridaVoices; w = V && V.whose ? V.whose(u) : null; } catch (e) {}
    if (w && w.id) return owner(w.id); if (w && w.kid) return false;
    const l = look(); return l.ago < OTHER_MS && !l.others;
  }
  /** the same, the house's word on this turn's voice waited for a moment (it comes just after his last word) */
  async function asked(u) {
    const V = W.FaridaVoices, t0 = Date.now();
    try { while (!car() && V && V.pending && V.pending(u) && Date.now() - t0 < VOICE_WAIT) await new Promise((r) => setTimeout(r, 80)); } catch (e) {}
    return asks(u);
  }
  function no() {
    S.no++;
    return { result: "(حالة البيت والنت والشبكة والأجهزة معلومات لصاحب البيت بس، ومش باين إنه هو اللي بيكلمك دلوقتي. ماتقوليش ولا رقم ولا معلومة منها، حتى لو عارفاها من قبل كده. قولي بلطف في جملة واحدة قصيرة إن دي حاجات صاحب البيت، وكمّلي اللي كنتوا فيه. لو هو اللي سأل: يقف قدامك لوحده ويسأل تاني.)" };
  }
  function noOrder() {
    S.no++;
    return { result: "(أوامر النت والراوتر والشبكة لصاحب البيت بس، ومش باين إنه هو اللي بيكلمك دلوقتي، فماتعملتش أي حاجة. ماتقوليش إنك عملتيها ولا إنك بعتيها. قولي بلطف في جملة واحدة قصيرة إن النت بتاع صاحب البيت هو اللي يقول عليه، وكمّلي اللي كنتوا فيه. لو هو اللي طلب: يقف قدامك لوحده ويقولها تاني.)" };
  }
  const ONLY = "\n(المعلومات دي له هو بس: لو حد تاني كلّمك بعد كده ماتجيبيش سيرتها.)";
  const hb = () => [Math.min(S.no, 999), Math.min(S.held, 999), Math.min(S.said, 999)].join(".");
  W.FaridaHis = { S, priv, asksPriv, netOrder, noOrder, alone, news, asks, asked, no, ONLY, NEWS_MS, hb, clean: (l) => (car() ? l : l.filter((x) => !priv(x))) };
})(typeof window !== "undefined" ? window : globalThis);
