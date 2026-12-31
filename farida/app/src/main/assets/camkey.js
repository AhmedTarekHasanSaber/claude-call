// camkey.js: the cameras' key is his face (build 105).
// He said, Dec 25 evening (dictated): «طلع زرار الكاميرا بره مع بقيه الزراير اللي موجوده على الشاشه بره تحت على اليمين، وخلي الزرار على طول دمد لغايه لما فريده تشوف وشي يبقى انا مسموح لي ان انا
// افتح الكاميرات. طول ما انا وشي مش موجود يبقى الزرار دوت دمد محدش يقدر يدوس عليه، كأن وشي هو المفتاح. بمجرد ما فريده تشوفني ولمده 10 ثواني اقدر ادوس على المفتاح دوت طول ما انا موجود قدامها.
// مجرد ما وشي يبعد الزرار ده تاني يرجع دمد. وطالما شغلت الكاميرات حتى لو انا مش موجود الكاميرات تفضل شغاله لغايه لما اطلع من الشاشات بتاعت الكاميرات.» And on the phone the same evening,
// asked whether asking her for them by voice needs his face too: «لازم وشي برضه».
//
// · The cameras' small icon is on her face's screen, the uppermost of the column on the right (it was a button on the clock's page: gone from there).
// · THE KEY: a face her eyes follow, named him, whose newest compare with the people she knows said him (not under .42, her own line for a name), from a picture taken in the last 60 seconds (he said Dec 31 «٦٠ ث»: it was 10).
//   While it holds the icon is lit and one touch brings the cameras. No such look: the icon is dim; a touch on it makes her LOOK (build 133; he said, Dec 26: «لما بدوس … على الزرار بتاع الكاميرات
//   ما بتعرفش وشي، مع ان المفروض حتى لو مش عارفه وشي تبص على الكاميرا وتشوف دوت انا ولا لا»): twelve seconds, a line on the screen asks for his eyes, and the moment she is sure of him the cameras
//   open by themselves; not him → a short written line that says what she saw, not a sound, and nothing opens. (Before: 2.4 s, and none at all when her last picture was dark: one from before a sleep.)
//   A dark room is no reason not to look: the screen's edges light his face. A black or frozen picture: her camera is opened again first.
//   «In the last 60 seconds» is asked of two clocks, and both must agree: the tablet's own, and one nobody can set (the page's own count of milliseconds): a sleep in between, or the tablet's
//   clock put back to the minute he stood there, opens nothing.
// · One unsure look (he turned his head) doesn't dim it while he stands there: past five and a half seconds without a sure one her eyes compare his face every second and a half (keen()).
// · By voice the same (talk.js waits for fresh(), then the plug guard on show_screen «cameras»): without the key she is told it isn't done and why, so she says so and never claims she opened them.
// · What the key opened stays until HE leaves it (✕, back, «اقفلي الكاميرات», another screen somebody asks for, his phone): FaridaNative.camsStay, no ten idle minutes.
// · NOT the key's: his own phone's «الكاميرات» button (that is him, as before) and a camera event's own view (it comes by itself, as before).
// Nothing is kept, nothing leaves the tablet: the key is read from her eyes' own tracks (faces.js), in memory.
(function (W) {
  "use strict";
  const D = W.document, KEY_MS = 60000, SURE = .42, KEEN_MS = 5500, ASK_MS = 2400, SEEK_MS = 12000, TICK = 250, NOTE_GAP = 4000, AGAIN_MS = 1500;
  const S = { on: false, at: 0, atM: 0, who: "", lit: 0, opens: 0, noes: 0, vno: 0, vok: 0, asks: 0, busy: false, askAt: 0, askMs: ASK_MS, seekMs: SEEK_MS, saw: 0, noteAt: 0, openAt: 0, note: null };
  let chip = null, outAt = 0;
  /** her eyes, when they work (faces.js "on", or "fed" by a test): without them nobody is ever seen */
  const eyes = () => { try { const f = W.Faces; return f && f.S && (f.state === "on" || f.state === "fed") ? f : null; } catch (e) { return null; } };
  /** the records that are him (more than one: any of them) */
  const owners = (f) => { try { return (f.people || []).filter((p) => p && p.role === "owner" && !p.unk && p.id).map((p) => p.id); } catch (e) { return []; } };
  /** what is really up over her page: "stay" / "on" / "his" (somebody opened the cameras), "ev" (an event's own view), "" */
  const up = () => { try { const N = W.FaridaNative; return N && N.camsUp ? String(N.camsUp() || "") : ""; } catch (e) { return ""; } };
  /** her picture of the room is dark now. One from before a sleep says nothing of now (build 133) */
  const old = () => { try { const n = W.Senses, a = n && n.rgbAt; return typeof a === "number" && Math.abs(Date.now() - a) > 1500; } catch (e) { return false; } };
  const dark = () => { try { const l = W.Senses && W.Senses.lum; return typeof l === "number" && l >= 0 && l < 10 && !old(); } catch (e) { return false; } };
  /** why she can't see him at all now: "shut" (her camera closed by hand, Dec 31), "eyes" (they don't work), "nobody" (she has no face of his), "hidden" (something lies over her page: her eyes rest), "dark" (the room), "" (she can) */
  const camShut = () => { try { const n = W.Senses; return !!(n && n.camShut && n.camShut()); } catch (e) { return false; } };
  const blind = () => { if (camShut()) return "shut"; const f = eyes(); if (!f) return "eyes"; if (!owners(f).length) return "nobody"; if (D && D.hidden) return "hidden"; return dark() ? "dark" : ""; };
  /** a clock nobody can set: milliseconds since her page began. (It stands still while the tablet sleeps, so the tablet's own clock is asked as well: both must agree) */
  const mono = () => { try { return +W.performance.now(); } catch (e) { return NaN; } };
  /** the newest picture that surely said him: [when it was taken by the tablet's clock, the same by the clock nobody can set, which record] ([0, 0, ""]: none). A face she follows, named him, its newest compare not
   *  under her line for HIS name (faces-core.js noted(): `sc` is that look's own score for the name it bears, so a look-alike who took his place and scores .3 for him turns nothing; `cmpAt` / `cmpM`:
   *  when the compared picture was taken, faces.js identify()). A picture dated ahead of now is skipped (a face left over from before the clock was set back never hides a fresh look) */
  function sureAt(tracks, id, now) {
    let at = 0, m = 0, who = ""; const ids = [].concat(id || []);
    if (ids.length) for (const t of tracks || []) if (t && ids.includes(t.pid) && typeof t.sc === "number" && t.sc >= SURE && typeof t.cmpM === "number") { const a = +t.cmpAt || +t.embAt || 0; if (a > at && a <= now + 2000) { at = a; m = t.cmpM; who = t.pid; } }
    return [at, m, who];
  }
  function read(now) {
    const f = eyes(), o = f ? owners(f) : [], m = mono();
    if ((f && !o.includes(S.who)) || S.at > now + 2000) S.at = S.atM = 0;   // (he was taken off her memory: no key at all. The tablet's clock was set back: what was remembered is void, and a new look counts at once)
    if (o.length) { const p = sureAt(f.S.tracks, o, now); if (p[0] > S.at) { S.at = p[0]; S.atM = p[1]; S.who = p[2]; } }
    // both clocks say «within sixty seconds»: the tablet's own (it goes on while she sleeps: nothing from before a sleep holds) and the one nobody can set (the tablet's clock put back to the minute
    // he stood there opens nothing)
    return S.at > 0 && now - S.at <= KEY_MS && m - S.atM <= KEY_MS + 500;
  }
  /** the key holds now */
  const ok = () => read(Date.now());
  /** faces.js asks: compare the faces again soon? */
  const keen = () => { const now = Date.now(); return (S.on && S.at > 0 && now - S.at > KEEN_MS && now - S.at <= KEY_MS) || (S.askAt > 0 && now - S.askAt <= S.askMs && now >= S.askAt); };
  /** one fresh look of her eyes, now (ms: how long they go on looking) */
  function look(ms) { S.askAt = Date.now(); S.askMs = ms || ASK_MS; try { const f = W.Faces; if (f && f.again) f.again(S.askMs); } catch (e) {} }
  /** the refusal's note goes the moment the key turns: he did what it said (only while it is still the card that shows: never another part's card) */
  function unnote() { const el = S.note; S.note = null; try { if (el && el.parentNode && el.classList && el.classList.contains("on") && W.FaridaPlug && W.FaridaPlug.closeCard) W.FaridaPlug.closeCard(); } catch (e) {} }
  function paint() {
    const now = Date.now(), on = read(now); if (on && !S.on) { S.lit++; unnote(); } S.on = on; if (!chip) return;
    const ask = !on && S.askAt > 0 && now - S.askAt <= S.askMs && now >= S.askAt, c = chip.classList;
    const less = (c.contains("key") && !on) || (c.contains("ask") && !ask && !on);   // it goes out: the shorter move (style.css `.out`)
    if (less) { c.add("out"); outAt = now; } else if (c.contains("out") && (on || ask || now - outAt > 400 || now < outAt)) c.remove("out");
    if (c.contains("key") !== on) c.toggle("key", on); if (c.contains("ask") !== ask) c.toggle("ask", ask);
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  /** the key, after one fresh look when it doesn't hold: true as soon as her eyes say him (two and a half seconds at most; at once when she can't see at all) */
  async function fresh() {
    if (ok()) return true; if (blind()) return false;
    S.asks++; look(); paint(); const t0 = S.askAt; while (Date.now() - t0 < ASK_MS && Date.now() >= t0 && !ok()) await wait(80);
    paint(); return ok();
  }
  /** «بُصّ لي»: on the screen while she looks for him after a touch; in the dark its edges are white, as bright as they go, and light his face */
  let pill = null;
  function asking(on, dim) {
    try {
      if (!D || !D.body || !D.createElement) return; if (!pill) { if (!on) return; pill = D.createElement("div"); pill.id = "camSeek"; pill.innerHTML = "<b></b><span>بُصّ لي… بشوف ده إنت ولا لأ</span>"; D.body.appendChild(pill); void pill.offsetWidth; }
      pill.classList.toggle("on", !!on); pill.classList.toggle("dim", !!(on && dim));
    } catch (e) {}
  }
  /** the touch's look (build 133): till she is sure of him, twelve seconds at most. Her eyes still loading, or her picture black: waited for, her camera opened again (once in 20 s) */
  async function seek() {
    if (ok()) return true; const b = blind(); if (b === "nobody" || b === "hidden" || b === "shut") return false;
    S.asks++; S.saw = 0; look(S.seekMs); paint(); const t0 = S.askAt; let cam = 0;
    while (Date.now() - t0 < S.seekMs && Date.now() >= t0 && !ok()) {
      if (W.FaridaAsleep || (D && D.hidden)) break; const t = Date.now(), n = W.Senses;
      if (!cam && t - t0 > 400 && n && n.again && (dark() || old())) { cam = 1; try { n.again(); } catch (e) {} }
      try { const f = eyes(); if (f && f.S.tracks.length) S.saw++; } catch (e) {}
      if (t - t0 > 500) asking(true, dark()); await wait(80);
    }
    asking(false); S.askAt = 0; paint(); return ok();
  }
  /** the written line when it isn't him (a card, not a sound; one in four seconds at most: children touch again and again) */
  function no(by) {
    S.noes++; const now = Date.now(); if (now - S.noteAt < NOTE_GAP && now >= S.noteAt) return; S.noteAt = now;
    const b = blind(), line = b === "shut" ? "الكاميرا بتاعتي مقفولة ومش شايفة: افتحها من الزرار اللي فوق على الشمال" : b === "eyes" ? "عينيا مش شغالة دلوقتي: افتحها من موبايلك" : b === "nobody" ? "لسه معرفش وشّه: سجّله من الموبايل" : b === "dark" ? "الدنيا ضلمة ومش شايفة: نوّر النور أو افتحها من موبايلك"
      : b === "hidden" ? "في حاجة مغطية شاشتي ومش شايفة: اقفلها أو افتحها من موبايلك"
      : by === "touch" ? (S.saw > 3 ? "بصّيت ومش متأكدة إنه إنت: قرّب شوية وبُصّ لي من قدام ودوس تاني" : "مش شايفة وش حد قدامي: قرّب وبُصّ لي ودوس تاني") : "لو إنت هو: بُصّ لي ثانية واطلبها تاني";
    try { if (W.Office && W.Office.camsNo) { const el = W.Office.camsNo(line); S.note = el && typeof el === "object" ? el : null; return; } } catch (e) {}
    try { if (W.FaridaPlug && W.FaridaPlug.card) S.note = W.FaridaPlug.card({ title: "الكاميرات لصاحب البيت بس", lines: [line], ms: 5000 }) || null; } catch (e) {}
  }
  /** the icon was touched: the key holds → the cameras; else twelve seconds of looking first */
  async function press() {
    if (S.busy || W.FaridaAsleep || (Date.now() - S.openAt < AGAIN_MS && Date.now() >= S.openAt)) return false; S.busy = true;
    try {
      if (chip) { chip.classList.add("press"); setTimeout(() => chip.classList.remove("press"), 260); }
      if (!(await seek())) { no("touch"); return false; }
      const UI = W.FaridaUI, done = !!(UI && UI.show && await UI.show("cameras", { by: "touch" })); if (done) { S.opens++; S.openAt = Date.now(); } return done;   // (the door is asked again there: counted only when they really came)
    } catch (e) { return false; } finally { S.busy = false; }
  }
  /** «وريني الكاميرات» on her own screen, by her voice's tool */
  function wants(fc) {
    if (!fc || (fc.name !== "show_screen" && fc.name !== "show")) return false;
    const a = fc.args && typeof fc.args === "object" ? fc.args : {}; return /^(cameras|camera|cams)$/i.test(String(a.name || a.what || "").trim());
  }
  /** her voice's tool (talk.js waits for fresh() first, then asks plug.check before any tool of hers) */
  function guard(fc) {
    if (!wants(fc)) return null;
    if (ok()) { S.vok++; return null; }
    const u = up(); if (u && u !== "ev") return { result: "ok: الكاميرات قدامه دلوقتي", scheduling: "SILENT" };   // (open already, over her page, where her eyes can't look: nothing opens, nothing to refuse)
    S.vno++; const b = blind(); if (!b) S.askAt = Date.now();   // (he is told to look at her: her eyes compare sooner for a moment; talk.js's fresh() already asked for the look itself)
    if (u === "ev") return { result: "(الكاميرات اللي على الشاشة دلوقتي طلعت لوحدها عشان فيه حركة، وهتمشي لوحدها. ماتقوليش إنك فتحتيها ولا إنك هتسيبيها. قولي في جملة واحدة قصيرة إنها قدامه دلوقتي، ولو عايزها تفضل يفتحها من موبايله.)" };
    const head = "(الكاميرات على شاشتك بتتفتح بوش صاحب البيت بس، ", tail = " ماتفتحيهاش وماتقوليش إنك فتحتيها. ";
    if (b === "shut") return { result: head + "وعينيكي مقفولة: حد قفل الكاميرا بتاعتك بالزرار." + tail + "قولي في جملة واحدة قصيرة إن الكاميرا بتاعتك مقفولة، وتتفتح من الزرار اللي فوق على الشمال.)" };
    if (b === "eyes") return { result: head + "وعينيكي مش شغالة دلوقتي فمش شايفة حد." + tail + "قولي في جملة واحدة قصيرة إن عينيكي مش شغالة دلوقتي، وإنه يقدر يفتحها من موبايله.)" };
    if (b === "nobody") return { result: head + "وإنتي لسه ماتعرفيش وشّه." + tail + "قولي في جملة واحدة قصيرة إنه يسجّل وشّه عندك من موبايله الأول.)" };
    if (b === "hidden") return { result: head + "وفي حاجة مغطية شاشتك ومش شايفة حد." + tail + "قولي في جملة واحدة قصيرة إنه يقفل اللي على الشاشة ويطلبها تاني، أو يفتحها من موبايله.)" };
    if (b === "dark") return { result: head + "والدنيا ضلمة قدامك ومش شايفة حد." + tail + "قولي في جملة واحدة قصيرة إنك مش شايفة في الضلمة، وإنه ينوّر النور أو يفتحها من موبايله.)" };
    return { result: head + "وإنتي مش شايفة وشّه قدامك دلوقتي." + tail + "قولي في جملة واحدة قصيرة بلطف إنها بتتفتح لما تشوفيه، ولو هو اللي بيكلمك يبصّلك ثانية ويطلبها تاني.)" };
  }
  function start() {
    chip = D && D.getElementById("faceCams");
    if (chip) { chip.innerHTML = '<svg viewBox="0 0 256 256" aria-hidden="true">' + ((W.PH || {})["video-camera"] || "") + "</svg>"; chip.addEventListener("click", () => { press(); }); }
    try { if (W.FaridaPlug && W.FaridaPlug.guard) W.FaridaPlug.guard(guard); } catch (e) {}
    setInterval(paint, TICK); paint();
  }
  /** (at most 21 characters: the house cuts a value at 24, so 99 / 999 = that many or more) her heartbeat (`house farida state`, `ck`): the key holds now . times it lit . cameras opened by a touch . touches refused . by voice refused . by voice let . fresh looks asked */
  const hb = () => [S.on ? 1 : 0, Math.min(S.lit, 999), Math.min(S.opens, 99), Math.min(S.noes, 99), Math.min(S.vno, 99), Math.min(S.vok, 99), Math.min(S.asks, 999)].join(".");
  W.FaridaCamKey = { S, KEY_MS, SURE, KEEN_MS, ASK_MS, SEEK_MS, ok, keen, look, fresh, seek, press, no, wants, guard, blind, sureAt, hb };
  start();
})(window);
