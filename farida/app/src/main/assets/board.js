// board.js: a child's stars board, the third screen after the clock and the weather (Dec 24, he said: «تزوّدي لي لوحة كمان، تبقى بعد اللوحتين
// اللي موجودين بتوع الطقس والساعة … لما بتعمل حاجة صح بادّيها نجمة، لما بتعمل حاجة غلط بادّيها X، ولما تدوس على كل نجمة أو X انتي تنطقي لها
// السبب … ما حدش يقدر يغيّره أو يتحكم فيه من التابلت، التحكم كله من الموبايل من عندي»; then «كل ما تاخد نجمة تعملي صوت … صوت للتشجيع … ولما تاخد
// اكس … زي كلمة يي كده»; «عملتي الموقف هنا حلو او موقف هنا وحش عشان تفكريها بس»; «ريست … كل يوم سبت الساعة 12 بالليل»; «تأثير بيوضح التوتال
// اماونت: لو رايحة ناحية النجوم فرحة … ناحية الاكس زعل»).
//  · The board lives on the NAS (farida_board.py); this page only READS it (nas/farida/board.json, every 20 s while her screen is on). Nothing on the
//    tablet changes it: no button, no voice tool of hers.
//  · Reached by a swipe left on the weather; a swipe right goes back to the weather. Its own screen for her voice too (show_screen «board»).
//  · A star / X that comes from his phone: the board comes in by itself (not in a meeting, a talk, a game or her sleep: then the next time the screen
//    is on), the new one pops in with its sound (yay / aww, CC0, sfx/) and her face (joy / sad).
//  · A tap on a star or an X: she says its reason aloud in her voice, kindly, to remind her (her own voice through Talk; else the tablet's voice);
//    silent mode = the reason only written, big.
//  · The week's balance shows: more stars = a smiling sun, warm light, sparkles; more X = a grey cloud with rain, cold light; even = a sun half behind a cloud.
//  · Privacy: the name and the reasons stay in this page's memory: never localStorage, never a log, never a -diag line (counts only).
(function (W) {
  "use strict";
  const D = W.document, P = W.FaridaPlug, NAT = W.FaridaNative || null;
  if (!P || !D) return;
  const POLL_MS = 20000, SEEN_KEY = "boardSeen";
  const AR = (n) => String(n).replace(/\d/g, (c) => "٠١٢٣٤٥٦٧٨٩"[+c]);
  const STAR = '<path d="M234.29,114.85l-45,38.83L203,211.75a16.4,16.4,0,0,1-24.5,17.82L128,198.49,77.47,229.57A16.4,16.4,0,0,1,53,211.75l13.76-58.07-45-38.83A16.46,16.46,0,0,1,31.08,86l59-4.76,22.76-55.08a16.36,16.36,0,0,1,30.27,0l22.75,55.08,59,4.76a16.46,16.46,0,0,1,9.37,28.86Z"/>';
  const XS = '<path d="M205.66,194.34a8,8,0,0,1-11.32,11.32L128,139.31,61.66,205.66a8,8,0,0,1-11.32-11.32L116.69,128,50.34,61.66A8,8,0,0,1,61.66,50.34L128,116.69l66.34-66.35a8,8,0,0,1,11.32,11.32L139.31,128Z"/>';
  const svg = (p) => `<svg viewBox="0 0 256 256" aria-hidden="true">${p}</svg>`;
  const esc = (t) => String(t == null ? "" : t).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]);
  const diag = (e, where) => { try { if (W.FaridaDiag && W.FaridaDiag.add) W.FaridaDiag.add("board", e, where); } catch (x) { /* fine */ } };
  const EIN = "cubic-bezier(.22,1,.36,1)";

  const CSS = `
#screen-board{padding:4vh 5vw 3vh;box-sizing:border-box;transition:background 1.2s}
#screen-board .bsky{position:absolute;inset:0;pointer-events:none;transition:opacity 1.2s}
#screen-board.up .bsky{background:radial-gradient(ellipse at 50% 0%,rgba(255,196,64,.32),rgba(255,140,40,.08) 45%,transparent 70%)}
#screen-board.down .bsky{background:radial-gradient(ellipse at 50% 0%,rgba(110,140,170,.34),rgba(60,80,100,.12) 50%,transparent 75%)}
#screen-board.even .bsky{background:radial-gradient(ellipse at 50% 0%,rgba(200,200,170,.16),transparent 60%)}
#screen-board .bhead{position:relative;display:flex;align-items:center;gap:3vw;height:22vh}
#screen-board .bmood{width:22vh;height:22vh;flex:none}
#screen-board .btitle{flex:1;min-width:0}
#screen-board .btitle b{display:block;font:800 6vh/1.15 Manrope,system-ui,sans-serif;color:#fff}
#screen-board .btitle small{display:block;margin-top:1vh;font:600 2.8vh/1.3 Manrope,system-ui,sans-serif;color:#b9c1c6}
#screen-board .btot{display:flex;gap:2vw;flex:none}
#screen-board .btot span{display:flex;align-items:center;gap:.8vw;padding:1.4vh 2vw;border-radius:3vh;background:#14181a;border:1px solid #26292c;font:800 5vh/1 Manrope,system-ui,sans-serif}
#screen-board .btot svg{width:5.4vh;height:5.4vh}
#screen-board .btot .s{color:#ffc940} #screen-board .btot .s svg{fill:#ffc940}
#screen-board .btot .x{color:#ff8a7a} #screen-board .btot .x svg{fill:#ff8a7a}
#screen-board .bgrid{position:relative;display:flex;flex-wrap:wrap;gap:2.2vh 2vw;margin-top:4vh;max-height:58vh;overflow:hidden;align-content:flex-start}
#screen-board .bt{width:var(--sz,14vh);height:var(--sz,14vh);border-radius:3vh;border:1px solid #26292c;background:#121516;display:grid;place-items:center;padding:0;transition:transform .42s ${EIN}}
#screen-board .bt svg{width:70%;height:70%}
#screen-board .bt.s svg{fill:#ffc940;filter:drop-shadow(0 0 1.4vh rgba(255,201,64,.55))}
#screen-board .bt.x svg{fill:#ff8a7a}
#screen-board .bt:active{transform:scale(.9)}
#screen-board .bt.talk{transform:scale(1.14);border-color:#fff}
#screen-board .bt.new{animation:bNew 1.1s ${EIN} both}
@keyframes bNew{0%{transform:scale(0) rotate(-200deg)}60%{transform:scale(1.35) rotate(10deg)}100%{transform:scale(1) rotate(0)}}
#screen-board .bt.x.new{animation:bNewX .9s ${EIN} both}
@keyframes bNewX{0%{transform:scale(0)}50%{transform:scale(1.25)}65%{transform:translateX(-1.2vh)}75%{transform:translateX(1.2vh)}85%{transform:translateX(-.6vh)}100%{transform:none}}
#screen-board .bempty{width:100%;text-align:center;margin-top:8vh;font:700 3.6vh/1.4 Manrope,system-ui,sans-serif;color:#8a9296}
#screen-board .bwhy{position:absolute;left:50%;bottom:13vh;transform:translate(-50%,30vh);max-width:80vw;padding:2.4vh 3vw;border-radius:3.4vh;background:#14181a;border:1px solid #2c3134;font:800 4.4vh/1.35 Manrope,system-ui,sans-serif;color:#fff;text-align:center;visibility:hidden}
#screen-board .bwhy.on{transform:translate(-50%,0);visibility:visible;transition:transform .42s ${EIN}}
#screen-board .bwhy.s{border-color:#7a5f1c} #screen-board .bwhy.x{border-color:#6b3a33}
#screen-board .spark{position:absolute;top:-4vh;width:2.6vh;height:2.6vh;pointer-events:none;animation:bFall linear forwards}
#screen-board .spark svg{width:100%;height:100%;fill:#ffd866}
@keyframes bFall{to{transform:translateY(105vh) rotate(540deg);opacity:.2}}
#screen-board .drop{position:absolute;width:.5vh;height:3vh;border-radius:.3vh;background:#7fa6c9;pointer-events:none;animation:bRain linear forwards;opacity:.7}
@keyframes bRain{to{transform:translateY(95vh)}}
#screen-board .bmood .rays{transform-origin:50% 50%;animation:bSpin 14s linear infinite}
@keyframes bSpin{to{transform:rotate(360deg)}}
#screen-board .bmood .cl{animation:bDrift 5s ease-in-out infinite alternate}
@keyframes bDrift{to{transform:translateX(6px)}}
#screen-board .bmood .rn{animation:bDrop 1s linear infinite}
@keyframes bDrop{0%{transform:translateY(-6px);opacity:0}30%{opacity:1}100%{transform:translateY(22px);opacity:0}}
`;

  // the mood picture: a smiling sun (more stars), a rain cloud (more X), a sun half behind a cloud (even)
  function moodSvg(m) {
    const sun = (cx, cy, r, face) => `<g class="rays">${Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6, x1 = cx + Math.cos(a) * (r + 6), y1 = cy + Math.sin(a) * (r + 6), x2 = cx + Math.cos(a) * (r + 18), y2 = cy + Math.sin(a) * (r + 18); return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#ffc940" stroke-width="6" stroke-linecap="round"/>`; }).join("")}</g>` +
      `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffc940"/>` + (face ? `<circle cx="${cx - r * .35}" cy="${cy - r * .15}" r="${r * .1}" fill="#5a3a00"/><circle cx="${cx + r * .35}" cy="${cy - r * .15}" r="${r * .1}" fill="#5a3a00"/><path d="M${cx - r * .45} ${cy + r * .2} Q${cx} ${cy + r * .7} ${cx + r * .45} ${cy + r * .2}" stroke="#5a3a00" stroke-width="5" fill="none" stroke-linecap="round"/>` : "");
    const cloud = (x, y, s, col) => `<g class="cl" transform="translate(${x} ${y}) scale(${s})"><path d="M20 60 a22 22 0 0 1 8-42 a30 30 0 0 1 56 6 a20 20 0 0 1 4 36 z" fill="${col}"/></g>`;
    if (m === "up") return `<svg viewBox="0 0 160 160">${sun(80, 80, 42, true)}</svg>`;
    if (m === "down") return `<svg viewBox="0 0 160 160">${cloud(18, 28, 1.3, "#8a97a3")}<circle cx="62" cy="80" r="4" fill="#2a3138"/><circle cx="96" cy="80" r="4" fill="#2a3138"/><path d="M64 100 Q79 88 94 100" stroke="#2a3138" stroke-width="4" fill="none" stroke-linecap="round"/>` +
      [40, 66, 92, 118].map((x, i) => `<line class="rn" style="animation-delay:${i * .25}s" x1="${x}" y1="118" x2="${x - 4}" y2="132" stroke="#7fa6c9" stroke-width="4" stroke-linecap="round"/>`).join("") + "</svg>";
    return `<svg viewBox="0 0 160 160">${sun(96, 62, 34, false)}${cloud(10, 60, 1.05, "#b6c0c8")}</svg>`;
  }

  const B = W.FaridaBoard = { v: null, ver: -1, polls: 0, fails: 0, taps: 0, said: 0, popped: 0, pending: [] };
  let el, grid, why, head, sky, whyT = 0, fxT = 0;
  const seen = () => { try { return JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"); } catch (e) { return []; } };   // ids only, never a reason
  const keepSeen = (ids) => { try { localStorage.setItem(SEEN_KEY, JSON.stringify(ids.slice(-80))); } catch (e) { /* fine */ } };
  const mood = (v) => !v || v.star === v.x ? "even" : v.star > v.x ? "up" : "down";
  const shownNow = () => P.shown && P.shown() === "board";

  function build() {
    const st = D.createElement("style"); st.textContent = CSS; (D.head || D.documentElement).appendChild(st);
    el = D.createElement("section"); el.setAttribute("aria-label", "Stars board"); el.setAttribute("data-nodbl", "1");
    el.innerHTML = `<div class="bsky"></div><div class="bhead"><div class="bmood"></div><div class="btitle"><b></b><small></small></div><div class="btot"></div></div><div class="bgrid"></div><div class="bwhy"></div>`;
    grid = el.querySelector(".bgrid"); why = el.querySelector(".bwhy"); head = el.querySelector(".bhead"); sky = el.querySelector(".bsky");
    grid.addEventListener("click", (e) => { const t = e.target.closest && e.target.closest(".bt"); if (t) { e.stopPropagation(); tap(t); } });
    P.screen("board", { el, from: [.85, .2], hold: 90000, label: "لوحة النجوم (النجوم والـ X بتوع الأسبوع)", onShow: onShow, onHide: onHide });
    swipes();
  }

  function draw(fresh) {
    const v = B.v; if (!el || !v) return;
    const m = mood(v);
    if (!el.classList.contains(m)) { clearTimeout(fxT); el.querySelectorAll(".spark,.drop").forEach((d) => d.remove()); }   // the feeling turned: the old one's sparkles / rain go
    el.classList.remove("up", "down", "even"); el.classList.add(m);
    head.querySelector(".bmood").innerHTML = moodSvg(m);
    head.querySelector(".btitle b").textContent = v.name ? "نجوم " + v.name : "لوحة النجوم";
    head.querySelector(".btitle small").textContent = m === "up" ? "أسبوع حلو! كمّلي كده" : m === "down" ? "يلا نجمع نجوم أكتر من الـ X" : "النجوم بتاعة الأسبوع ده";
    head.querySelector(".btot").innerHTML = `<span class="s">${svg(STAR)}${AR(v.star)}</span><span class="x">${svg(XS)}${AR(v.x)}</span>`;
    grid.style.setProperty("--sz", v.items.length > 32 ? "9vh" : v.items.length > 18 ? "11vh" : "14vh");
    grid.innerHTML = v.items.length ? v.items.slice().reverse().map((x) => `<button class="bt ${x.k === "star" ? "s" : "x"}${fresh && fresh.indexOf(x.id) >= 0 ? " new" : ""}" data-id="${esc(x.id)}" aria-label="${x.k === "star" ? "Star" : "X"}">${svg(x.k === "star" ? STAR : XS)}</button>`).join("")
      : `<div class="bempty">لسه مفيش نجوم الأسبوع ده… أول نجمة جاية!</div>`;
  }

  // ---- the feeling of the whole week: sparkles falling when it goes the stars' way, rain when the X's
  function weather(n) {
    clearTimeout(fxT); if (!el || !shownNow() || W.FaridaAsleep) return;
    const m = mood(B.v); if (m === "even") return;
    let k = n || 18;
    (function one() {
      if (!shownNow() || k-- <= 0) return;
      const d = D.createElement("i");
      if (m === "up") { d.className = "spark"; d.innerHTML = svg(STAR); d.style.animationDuration = (3 + Math.random() * 3) + "s"; }
      else { d.className = "drop"; d.style.top = "22vh"; d.style.animationDuration = (.9 + Math.random() * .6) + "s"; }
      d.style.left = (Math.random() * 96) + "vw"; el.appendChild(d);
      setTimeout(() => d.remove(), 7000);
      fxT = setTimeout(one, m === "up" ? 260 : 120);
    })();
  }

  // ---- a tap on a star / an X: she says its reason, kindly
  function line(x) {
    const n = B.v && B.v.name ? "يا " + B.v.name + "، " : "";
    return x.k === "star" ? `${n}النجمة دي عشان ${x.why}. عملتي حاجة حلوة أوي، برافو عليكي!`
      : `${n}الـ X دي عشان ${x.why}. ده كان موقف مش حلو، والمرة الجاية هتعملي أحسن، صح؟`;
  }
  function tap(t) {
    const x = B.v && B.v.items.find((i) => i.id === t.dataset.id); if (!x) return;
    B.taps++;
    grid.querySelectorAll(".bt.talk").forEach((b) => b.classList.remove("talk")); t.classList.add("talk");
    why.className = "bwhy on " + (x.k === "star" ? "s" : "x"); why.textContent = x.why;
    clearTimeout(whyT); whyT = setTimeout(() => { why.classList.remove("on"); t.classList.remove("talk"); }, 9000);
    try { if (W.Face) { W.Face.set(x.k === "star" ? "joy" : "sad", 2600); if (x.k === "star") W.Face.bounce(); } } catch (e) { diag(e, "face"); }
    speak(line(x));
  }
  let openAt = 0;
  function speak(text) {
    if (W.Shush && W.Shush.silent) return false;   // silent: written only
    const T = W.Talk, ask = "قولي بصوتك الجملة دي زي ما هي يا فريدة، بحنية: «" + text + "»", st = T && T.S && T.S.state;
    try {
      if ((st === "open" || st === "opening") && T.tell) { T.tell(ask, "board", null, { exact: text }); B.said++; return true; }   // the talk she is in takes it, one after the other
      if (st === "idle" && T.open && Date.now() - openAt > 8000) {
        openAt = Date.now();
        Promise.resolve(T.open(null, ask, "board")).then((ok) => { if (ok) B.said++; else local(text); }, () => local(text));
        return true;
      }
      if (st && st !== "idle") return false;   // a talk is busy closing: the reason stays written
    } catch (e) { diag(e, "speak"); }
    return local(text);
  }
  function local(text) { try { if (NAT && NAT.tts && !W.FaridaAsleep) { try { NAT.ttsStop && NAT.ttsStop(); } catch (e) { /* fine */ } B.said++; return NAT.tts(text); } } catch (e) { diag(e, "tts"); } return false; }

  // ---- what comes from his phone
  function busy() {
    if (W.FaridaAsleep || (W.FaridaScreen && W.FaridaScreen.meet) || D.hidden) return true;
    if ((W.FaridaApps && W.FaridaApps.away && W.FaridaApps.away()) || (W.FaridaSongs && W.FaridaSongs.on)) return true;   // Plex over her, a song
    if (P.night && P.night()) return true;   // at night it waits for the morning (no sound)
    const T = W.Talk; if (T && T.S && T.S.state !== "idle") return true;   // somebody is talking with her
    const sh = P.shown && P.shown(); return !!(sh && sh !== "board");        // a game, a drawing, an album … of hers is on
  }
  function arrive(news) {
    if (!news.length) return;
    if (busy()) { B.pending = news; return; }
    B.pending = [];
    const go = () => {
      draw(news.map((x) => x.id)); B.popped += news.length;
      const last = news[news.length - 1], good = last.k === "star";
      try { if (W.FaridaSfx) W.FaridaSfx.play(good ? "yay" : "aww", { vol: .9 }); } catch (e) { diag(e, "sfx"); }
      try { if (W.Face) { W.Face.set(good ? "joy" : "sad", 3000); if (good) W.Face.bounce(); } } catch (e) { diag(e, "face"); }
      keepSeen(B.v.items.map((x) => x.id));
      setTimeout(() => weather(good ? 30 : 24), 900);
    };
    if (shownNow()) go(); else Promise.resolve(P.showScreen("board", { hold: 45000 })).then(() => setTimeout(go, 500), go);
  }

  // ---- he said (Dec 24): «كل ما التابلت يعمل detect لوشها يطلّع لها البورد، ويقول لها الحصيلة … ويدّيها نصيحة … ويرجع تاني للشاشة بتاعة الوشوش».
  //      Her face known (faces.js "seen", the name in memory only) = the board comes, she says the week's count and one small piece of advice in
  //      her own words, then her face again. At most once in RECAP_MS, never at night, silent, in a meeting or a talk; the board's name is matched
  //      against the name she knows the child by (ة/ه, أ/ا… alike).
  const RECAP_MS = 30 * 60000, RECAP_KEY = "boardRecapAt", BACK_MS = 22000;
  const norm = (t) => String(t || "").trim().replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[\u064B-\u0652\u0640]/g, "").replace(/\s+/g, " ").toLowerCase();
  const isHer = (n) => { const a = norm(n), b = norm(B.v && B.v.name); return !!(a && b && (a === b || a.split(" ")[0] === b.split(" ")[0])); };
  function advice(v) {
    const bad = v.items.filter((x) => x.k === "x").slice(-1)[0];
    if (!v.items.length) return "لسه مفيش ولا نجمة الأسبوع ده، يلا نبدأ: ساعدي حد النهارده وخدي أول نجمة!";
    if (v.star > v.x) return "إنتي جامدة أوي! كمّلي كده وهتملي اللوحة نجوم.";
    if (bad) return "عشان النجوم تزيد: افتكري إن " + bad.why + " مش حلو، والمرة الجاية جربي تعملي العكس.";
    return "يلا نزوّد النجوم: اسمعي الكلام وساعدي اللي حواليكي.";
  }
  function recapText(v) {
    const n = v.name ? "يا " + v.name + "، " : "";
    return `${n}معاكي ${v.star} نجوم و${v.x} X الأسبوع ده. ` + (v.star > v.x ? "النجوم كسبانة! " : v.x > v.star ? "الـ X أكتر من النجوم… " : "") + advice(v);
  }
  function recap(why) {
    const v = B.v; if (!v || busy() || (W.Shush && W.Shush.silent) || (P.night && P.night())) return false;
    let at = 0; try { at = +localStorage.getItem(RECAP_KEY) || 0; } catch (e) { /* fine */ }
    if (Date.now() - at < RECAP_MS) return false;
    try { localStorage.setItem(RECAP_KEY, String(Date.now())); } catch (e) { /* fine */ }
    B.recaps = (B.recaps || 0) + 1;
    const kick = "(" + (v.name || "البنت") + " واقفة قدامك دلوقتي وإنتي فاتحة لوحة النجوم بتاعتها. الأسبوع ده عندها " + v.star + " نجوم و" + v.x + " X." +
      (v.items.length ? " الأسباب: " + v.items.map((x) => (x.k === "star" ? "نجمة: " : "X: ") + x.why).join("؛ ") + "." : "") +
      " قوليلها بصوتك الحصيلة بفرحة لو النجوم أكتر، وبحنية لو الـ X أكتر، وادّيها نصيحة واحدة صغيرة تزوّد بيها النجوم، في جملتين أو تلاتة بس.)";
    Promise.resolve(P.showScreen("board", { hold: BACK_MS + 8000 })).then(() => {
      draw(); setTimeout(() => weather(), 600);
      try { if (W.Face) W.Face.set(mood(v) === "down" ? "sad" : "joy", 2400); } catch (e) { diag(e, "face"); }
      let ok = false;
      try { const T = W.Talk; if (T && T.S && T.S.state === "idle" && T.open) ok = T.open(null, kick, "board"); } catch (e) { diag(e, "recap"); }
      Promise.resolve(ok).then((o) => { if (!o) local(recapText(v)); }, () => local(recapText(v)));
      const t0 = Date.now(), back = () => {
        const T = W.Talk, talking = T && T.S && T.S.state !== "idle";
        if (talking && Date.now() - t0 < 45000) return void setTimeout(back, 2000);   // she is still telling her: the board stays
        try { if (shownNow()) P.hide(); } catch (e) { diag(e, "back"); }
      };
      setTimeout(back, BACK_MS);
    }, (e) => diag(e, "recap show"));
    return true;
  }
  P.on && P.on("seen", (d) => { try { if (d && d.who === "known" && isHer(d.name)) recap("seen"); } catch (e) { diag(e, "seen"); } });

  async function poll() {
    if (W.FaridaAsleep) return;
    B.polls++;
    let v = null;
    try { const r = await fetch("nas/farida/board.json", { cache: "no-store" }); if (r.ok) v = await r.json(); } catch (e) { /* the NAS is away */ }
    if (!v || !Array.isArray(v.items)) { B.fails++; return; }
    const first = B.ver < 0, had = seen();
    if (v.ver === B.ver && !B.pending.length) return;
    B.v = v; B.ver = v.ver;
    const news = first && !had.length ? [] : v.items.filter((x) => had.indexOf(x.id) < 0);
    if (first && !had.length) keepSeen(v.items.map((x) => x.id));
    if (!news.length) keepSeen(v.items.map((x) => x.id));
    draw(); arrive(news);
  }

  function onShow() { if (B.pending.length) { const n = B.pending; B.pending = []; arrive(n); } else { draw(); setTimeout(() => weather(), 700); } }
  function onHide() { clearTimeout(fxT); why.classList.remove("on"); el.querySelectorAll(".spark,.drop").forEach((d) => d.remove()); }

  // ---- swipes: the weather ← left → the board, the board → right → the weather (app.js keeps clock ↔ weather)
  function swipes() {
    let sw = null;
    addEventListener("pointerdown", (e) => { sw = { x: e.clientX, y: e.clientY, wx: !!(D.getElementById("weather") || {}).classList && D.getElementById("weather").classList.contains("on"), b: shownNow() }; }, true);
    addEventListener("pointerup", (e) => {
      if (!sw) return; const s = sw; sw = null;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (Math.abs(dx) < 90 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      try {
        if (dx < 0 && s.wx && W.go) { W.go("board"); if (W.FaridaUI && W.FaridaUI.stay) W.FaridaUI.stay(90000); }
        else if (dx > 0 && s.b && W.go) W.go("weather");
      } catch (e) { diag(e, "swipe"); }
    }, true);
  }

  try { build(); } catch (e) { diag(e, "build"); return; }
  setInterval(poll, POLL_MS);
  setTimeout(poll, 4000);
  P.on && P.on("resume", () => { poll(); if (B.pending.length && !busy()) { const n = B.pending; B.pending = []; arrive(n); } });
  P.on && P.on("close", () => { if (B.pending.length && !busy()) { const n = B.pending; B.pending = []; arrive(n); } });
  B.poll = poll; B.recap = recap; B.isHer = isHer; B.recapText = recapText; B.draw = draw; B.mood = mood; B.line = line; B.tap = tap;
  B.hb = () => ({ v: B.ver, s: B.v ? B.v.star : -1, x: B.v ? B.v.x : -1, t: B.taps, sd: B.said, p: B.popped, r: B.recaps || 0, f: B.fails });   // counts only
})(window);
