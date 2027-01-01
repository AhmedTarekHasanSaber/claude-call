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
//  · Build 100 (he said, 21:29: «لما بنضغط عالنجوم او الاكس فالتابلت تبقي اسرع فشرح السبب»): her sentence of each star is ready as sound before anybody touches it (the house makes it
//    when he gives the star, farida_say.py; `s` in board.json), so a touch is answered at once (Talk.sayReady); while the board is looked at, what he changes on his phone shows in 5 s.
//  · Build 101 (he said, 22:15: «لو جاوبت ١٠ اسئله ٥ عربي و ٥ انجليزي تاخد نجمه»): a star won in the reading game comes in by `earn`: the house decides (farida_board.py: whose board
//    it is, how many a day) and writes the reason itself; the tablet can put nothing else on it.
//  · Privacy: the name and the reasons stay in this page's memory: never localStorage, never a log, never a -diag line (counts only).
(function (W) {
  "use strict";
  if (W.FaridaKid && W.FaridaKid.off && W.FaridaKid.off("board.js")) return;   // (a phone with no stars board at all, Dec 30: kid.js)
  const D = W.document, P = W.FaridaPlug, NAT = W.FaridaNative || null;
  if (!P || !D) return;
  const POLL_MS = 20000, FAST_MS = 4000, SEEN_KEY = "boardSeen";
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

  const B = W.FaridaBoard = { v: null, ver: -1, polls: 0, fails: 0, taps: 0, said: 0, quick: 0, popped: 0, pending: [], won: 0 };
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
    grid.addEventListener("click", (e) => { const t = e.target.closest && e.target.closest(".bt"); if (t) { e.stopPropagation(); tap(t, Date.now() - Math.max(0, Math.min(3000, performance.now() - e.timeStamp || 0))); } });
    P.screen("board", { el, from: [.85, .2], hold: 90000, label: "لوحة النجوم، النوتي بورد (النجوم والإكسات بتوع الأسبوع)", onShow: onShow, onHide: onHide });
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
  // (the reason first, her name at the end; the same words as farida_say.py, which sends them with each star: `t`)
  const BECAUSE = /^و?(?:عشان|علشان|لأن|لان|لإن|لأنها|لانها|لإنها|بسبب|السبب)(?:\s+(?:إن|ان|أن|إنها|انها|أنها))?[\s:،,]+/, NOWHY = /^(?:من غير سبب|بدون سبب|مفيش سبب|كده|كدا)?$/;
  const reason = (w) => { const t = (String(w == null ? "" : w).replace(/[«»"“”()\[\]<>]/g, " ").split(/\s+/).filter(Boolean).join(" ").replace(/^[\s.،,!؟?؛;:-]+|[\s.،,!؟?؛;:-]+$/g, "") + " ").replace(BECAUSE, "").trim(); return NOWHY.test(t) ? "" : t; };
  function line(x) {
    if (x.t) return x.t; const w = reason(x.why), n = B.v && B.v.name ? " يا " + B.v.name : "";
    if (x.k === "star") return w ? `النجمة دي عشان ${w}. كان موقف حلو أوي، برافو عليكي${n}!` : `النجمة دي من بابا ليكي${n}. برافو عليكي!`;
    return w ? `الإكس دي عشان ${w}. كان موقف مش حلو، والمرة الجاية هتعملي أحسن${n}، صح؟` : `الإكس دي بابا اللي حطها${n}. المرة الجاية هتعملي أحسن، صح؟`;
  }
  // ---- her sentences as sound: their packed bytes are fetched when they are there (45 KB each), the newest are unpacked while the board is looked at
  const SND = { raw: new Map(), pcm: new Map(), max: 24, busy: false }, keyOf = (x) => (x && /^[0-9a-f]{16}$/.test(x.s || "") ? x.s : ""), wait = (ms, v) => new Promise((r) => setTimeout(() => r(v), ms));
  function bytes(k) {
    if (SND.raw.has(k)) return SND.raw.get(k);
    const p = fetch("nas/farida/board/" + k + ".ogg", { cache: "no-store" }).then((r) => (r.ok ? r.arrayBuffer() : null), () => null).then((b) => { if (b && b.byteLength > 500) return b; if (SND.raw.get(k) === p) SND.raw.delete(k); return null; });
    SND.raw.set(k, p); return p;
  }
  async function pcmOf(k) {
    const have = SND.pcm.get(k); if (have) { SND.pcm.delete(k); SND.pcm.set(k, have); return have; }   // (the one touched last stays longest)
    const b = await bytes(k), O = W.OfflineAudioContext || W.webkitOfflineAudioContext; if (!b || !O) return null;
    const f = (await new O(1, 1, 24000).decodeAudioData(b.slice(0))).getChannelData(0), o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) o[i] = Math.max(-32768, Math.min(32767, Math.round(f[i] * 32767)));
    SND.pcm.set(k, o); while (SND.pcm.size > SND.max) SND.pcm.delete(SND.pcm.keys().next().value); return o;
  }
  async function ready() {
    if (SND.busy || !B.v) return; SND.busy = true;
    try {
      const l = B.v.items.slice().reverse().map(keyOf).filter(Boolean); for (const m of [SND.raw, SND.pcm]) for (const k of Array.from(m.keys())) if (l.indexOf(k) < 0) m.delete(k);
      for (const k of l) { if (W.FaridaAsleep) break; await bytes(k); }
      for (const k of l.slice(0, SND.max).reverse()) { if (!shownNow() || W.FaridaAsleep) break; if (!SND.pcm.has(k)) { await pcmOf(k); await wait(30); } }
    } catch (e) { diag(e, "sounds"); } finally { SND.busy = false; }
  }
  function tap(t, at) {
    const x = B.v && B.v.items.find((i) => i.id === t.dataset.id); if (!x) return;
    B.taps++; at = at || Date.now();
    grid.querySelectorAll(".bt.talk").forEach((b) => b.classList.remove("talk")); t.classList.add("talk");
    why.className = "bwhy on " + (x.k === "star" ? "s" : "x"); why.textContent = x.why;
    clearTimeout(whyT); whyT = setTimeout(() => { why.classList.remove("on"); t.classList.remove("talk"); }, 9000);
    try { if (W.Face) { W.Face.set(x.k === "star" ? "joy" : "sad", 2600); if (x.k === "star") W.Face.bounce(); } } catch (e) { diag(e, "face"); }
    return say(x, at);
  }
  /** her sentence of it: ready = heard at once (in the talk she is in, with one that opens for it, or by the tablet alone); not ready yet = asked for live, as before */
  let sayN = 0;
  async function say(x, at) {
    if (W.Shush && W.Shush.silent) return false;   // silent: written only
    const n = ++sayN, T = W.Talk, text = line(x), k = keyOf(x); let p = null; try { if (T && T.near) T.near(); } catch (e) { diag(e, "near"); }
    if (k && T && T.sayReady) {
      try { p = await Promise.race([pcmOf(k), wait(900, null)]); } catch (e) { diag(e, "sound"); } if (n !== sayN) return false;   // (another one was touched meanwhile)
      if (p) { let how = ""; try { how = await T.sayReady({ t: text, pcm: p, at, note: "(لمسوا " + (x.k === "star" ? "نجمة" : "إكس") + " على لوحة النجوم، وقلتي سببها خلاص بصوتك: «" + text + "»)" }); } catch (e) { diag(e, "ready"); } if (how === "talk" || how === "alone") { B.said++; B.quick++; return true; } if (how) return false; }
    }
    return n === sayN ? speak(text) : false;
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
  // Dec 25, he said: «لما [بنته] تستقبل نجمة او اكس تفتح مباشره اللوحه علي التابلت و تعمل الصوت المناسب و تقول سبب النجمه او الاكس و تقفل تاني و تكمل
  // اللي فريده كانت بتعمله». So a new star / X no longer waits for her to be free: over a clock, the weather, another screen of hers or a talk the
  // board comes at once, yay / aww, she says its reason (in the talk she is in, if one is open), then the board goes and what was on comes back
  // (the same screen, kept if his phone had kept it; her face). It still waits for: the screen off, a meeting, an app (Plex) or a song over her,
  // a game in the middle (its turn would be lost), and the night.
  let spk = false; P.on && P.on("speaking", (d) => { spk = !!(d && d.on); });
  // Dec 25, 15:10, he said it again («لو اي حاجه شغاله على التابلت المفروض تقف واللوحه دي تطلع تعرض الحاجه اللي حصلت وبعدين ترجع تاني … مش لازم تخش على
  // اللوحه بنفسها»): a new one waits ONLY for the screen he turned off with its button and a meeting (his two rules of no sound whatever happens). Her drawn
  // sleep is woken, a film over her is stopped (her home button's way), a song stops, a game / a drawing / the cameras are covered; after it what was on comes back.
  const screenOff = () => !!((W.FaridaScreen && (W.FaridaScreen.off || W.FaridaScreen.meet)) || (W.FaridaScreen ? false : W.FaridaAsleep));
  /** build 105: the cameras' own screen is up now, and whose: "stay" (his face opened it: camkey.js), "on" (his phone's button), "his" / "ev"; "" = not up. (An app without the word: the old
   *  guess, ten minutes from when they were asked for.) His face is the cameras' key now: only a screen that is really up comes back after the board, and as what it was */
  const camsUp = () => { try { if (NAT && NAT.camsUp) return String(NAT.camsUp() || ""); } catch (e) { diag(e, "camsUp"); } const U = W.FaridaUI; return U && U.camsAt && Date.now() - U.camsAt < 600000 ? "his" : ""; };
  function busy(here) {   // here = a new star / X: only what it must never cut
    if (here) return screenOff();
    if (W.FaridaAsleep || D.hidden) return true;
    if ((W.FaridaApps && W.FaridaApps.away && W.FaridaApps.away()) || (W.FaridaSongs && W.FaridaSongs.on)) return true;   // Plex over her, a song
    if (P.night && P.night()) return true;
    if (W.FaridaGames && W.FaridaGames.busy) return true;
    if ((W.Draw && W.Draw.busy) || (W.Rps && (W.Rps.busy || W.Rps.hiding)) || D.getElementById("stills")) return true;
    if (camsUp()) return true;
    const T = W.Talk; if (T && T.S && T.S.state !== "idle") return true;   // somebody is talking with her
    const sh = P.shown && P.shown(); return !!(sh && sh !== "board");        // a game, a drawing, an album … of hers is on
  }
  /** what is on now, to come back to after the board: a part's screen, the clock / the weather (kept or not), or her face */
  function now() {
    const o = now0(), T = W.Talk;
    try { const a = W.FaridaScreen && W.FaridaScreen.away; if (a && a !== "meet") { o.over = true; const id = NAT && NAT.away ? String(NAT.away() || "") : ""; if (id && id !== "other") o.app = id; } } catch (e) { diag(e, "app"); }   // (an app opened from Android's own list: her face after it)
    { const up = !o.over && o.name === "face" && NAT && NAT.cams ? camsUp() : ""; if (up && up !== "ev") o.cams = up; }   // the cameras (a screen of the app's own): back after it, as what they were (build 105)
    if (T && T.S && T.S.asleep) { o.slept = T.S.sleepWhy || "star"; }
    return o;
  }
  function now0() {
    const sh = P.shown && P.shown(), U = W.FaridaUI;
    if (sh && sh !== "board") return { name: sh, kept: !!(U && U.kept === sh) };
    const m = U && U.mode; return { name: m && m !== "face" && m !== "board" ? m : "face", kept: !!(U && U.kept) };
  }
  function back(was) {
    try {
      if (was && was.app && NAT && NAT.appOpen) { try { P.hide(); } catch (e) { /* fine */ } let r = ""; try { r = String(NAT.appOpen(was.app, "") || ""); } catch (e) { diag(e, "appOpen"); } if (r !== "bad") return; }   // the film's app comes back (paused where it was)
      if (was && was.cams && NAT && NAT.cams && shownNow()) {   // (somebody left the board meanwhile, his phone, «اقفلي الكاميرات»: nothing comes back)
          // the cameras come back as what they were (build 105: "stay" = his face opened them, "on" = his phone's button), once her face is back under them:
        try { P.hide(); } catch (e) { /* fine */ }   //  the fetch of her face closes «the cameras» on its way, and must never close the ones that just came back
        const again = () => { try { W.FaridaUI.camsAt = Date.now(); if (was.cams === "stay" && NAT.camsStay) NAT.camsStay(); else if (was.cams === "on" && NAT.camsOn) NAT.camsOn(); else NAT.cams(); } catch (e) { diag(e, "cams"); } };
        const U = W.FaridaUI; if (U && U.show) Promise.resolve(U.show("face")).then(again, again); else again();
        return;
      }
      if (was && was.slept && W.Talk && W.Talk.sleep) setTimeout(() => { try { const T = W.Talk; if (T.S && T.S.state === "idle" && !T.sleep(was.slept) && !T.S.asleep) { T.S.asleep = true; T.S.sleepWhy = was.slept; if (W.Face && W.Face.mode) W.Face.mode("asleep"); } } catch (e) { diag(e, "sleep"); } }, 400);   // her eyes close again (silent too)
      if (!shownNow()) return;   // somebody moved on already (a touch, a swipe, his phone)
      if (!was || was.name === "face") return void P.hide();
      const U = W.FaridaUI;
      if (U && U.show) U.show(was.name, was.kept ? { keep: true } : undefined); else if (P.screenSpec(was.name)) P.showScreen(was.name); else if (W.go) W.go(was.name);
    } catch (e) { diag(e, "back"); }
  }
  let arriving = false;
  function arrive(news) {
    news = news.filter((x) => B.v && B.v.items.some((y) => y.id === x.id));   // (taken away again on his phone before it was seen)
    if (!news.length) { B.pending = []; return; }
    if (busy(true) || arriving) { B.pending = (B.pending || []).concat(news.filter((x) => !(B.pending || []).some((y) => y.id === x.id))); return; }
    B.pending = []; arriving = true;
    const was = shownNow() ? null : now(), t0 = Date.now();
    B.lastWhy = was ? (was.over ? "app" : was.cams ? "cams" : was.slept ? "asleep" : was.name) : "board";
    try {   // what is on gives way
      if (was && was.over && NAT && NAT.comeBack) NAT.comeBack("board");   // a film over her: her home button's way (it stops)
      if (W.FaridaSongs && W.FaridaSongs.on && W.FaridaSongs.stop) W.FaridaSongs.stop("board");
      const T = W.Talk; if (T && T.S && T.S.asleep && T.wakeUp && !T.wakeUp("star") && T.S.state === "idle") { T.S.asleep = false; T.S.sleepWhy = ""; if (W.Face && W.Face.mode) W.Face.mode("idle"); }   // (silent: wakeUp says no; her eyes open all the same, no sound)
      if (W.Face && W.Face.seen) W.Face.seen("touch");
    } catch (e) { diag(e, "wake"); }
    const go = async () => {
      try {
        for (let ok = 0; ok < 40 && W.FaridaAsleep && !screenOff(); ok++) await wait(100);   // (a film closing: her page comes back first)
        if (!shownNow()) { try { P.showScreen("board", { hold: 90000 }); } catch (e) { diag(e, "show"); } }
        for (let ok = 0; ok < 30 && !shownNow(); ok++) await wait(100);   // (showScreen hands it to her eyes' fetch: wait till it is really up)
        let round = news, first = true;
        while (round.length) {
          if (!first && !shownNow()) break;   // somebody left the board (a touch, a swipe, his phone): what is left waits for its next showing
          draw(round.map((x) => x.id)); B.popped += round.length;
          const last = round[round.length - 1], good = last.k === "star";
          try { if (W.FaridaSfx) W.FaridaSfx.play(good ? "yay" : "aww", { vol: .9 }); } catch (e) { diag(e, "sfx"); }   // (at any hour: he said Dec 30 «خلي صوت اللوحة يشتغل بالليل على التابلت كمان»; 23-6 was silent)
          try { if (W.Face) { W.Face.set(good ? "joy" : "sad", 3000); if (good) W.Face.bounce(); } } catch (e) { diag(e, "face"); }
          keepSeen(B.v.items.map((x) => x.id));
          setTimeout(() => weather(good ? 30 : 24), 900);
          await wait(1700);   // the cheer / the «awww» first, then her words
          for (const x of round.slice(-3)) {   // its reason, each (three at most)
            if (!shownNow()) break;
            try { if (W.FaridaUI && W.FaridaUI.stay) W.FaridaUI.stay(60000); } catch (e) { diag(e, "stay"); }
            const t = grid.querySelector('.bt[data-id="' + x.id + '"]');
            if (t) { grid.querySelectorAll(".bt.talk").forEach((b) => b.classList.remove("talk")); t.classList.add("talk"); }
            clearTimeout(whyT); why.className = "bwhy on " + (x.k === "star" ? "s" : "x"); why.textContent = x.why;
            try { if (W.Face) W.Face.set(x.k === "star" ? "joy" : "sad", 2600); } catch (e) { diag(e, "face"); }
            const q0 = B.quick, T = W.Talk, live0 = T && T.S && T.S.state;
            await Promise.race([say(x, Date.now()), wait(12000)]);   // her reason, said at any hour (Dec 30, his word; 23-6 it was only written)
            const ts = Date.now(), least = Math.max(3500, line(x).length * 75), live = B.quick === q0 && live0 !== undefined;
            if (live) for (let i = 0; i < 20 && !spk; i++) await wait(400);   // her live voice comes a few seconds later: wait for it to begin
            await wait(1200);
            while (Date.now() - ts < 25000 && (spk || Date.now() - ts < least)) await wait(400);   // till she has said it
          }
          first = false; round = B.pending.filter((x) => B.v && B.v.items.some((y) => y.id === x.id)); B.pending = [];   // what came meanwhile, in the same showing
          if (round.length) await wait(800);
        }
        await wait(1500);
        why.classList.remove("on");
      } catch (e) { diag(e, "arrive"); }
      finally {
        arriving = false; B.shown = (B.shown || 0) + 1; B.backMs = Date.now() - t0;
        if (was) back(was);
        if (B.pending.length && !busy(true)) { const n = B.pending; B.pending = []; setTimeout(() => arrive(n), 1500); }
      }
    };
    if (shownNow()) go(); else Promise.resolve(P.showScreen("board", { hold: 90000 })).then(() => setTimeout(go, 400), () => go());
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
    const H = W.FaridaHow, s = H && H.stars ? H.stars(v.star) : v.star + " نجوم", x = H && H.exes ? H.exes(v.x) : v.x + " إكس";
    return `${n}معاكي ${s} و${x} الأسبوع ده. ` + (v.star > v.x ? "النجوم كسبانة! " : v.x > v.star ? "الإكسات أكتر من النجوم… " : "") + advice(v);
  }
  function recap(why) {
    const v = B.v; if (!v || arriving || busy() || (W.Shush && W.Shush.silent) || (P.night && P.night())) return false;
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
  P.on && P.on("seen", (d) => { try { if (d && d.who === "known" && isHer(d.name)) Promise.race([poll(), wait(1500)]).then(() => recap("seen")); } catch (e) { diag(e, "seen"); } });

  let going = null, asks = 0; const poll = () => going || (going = look().then((x) => { going = null; return x; }, (e) => { going = null; diag(e, "poll"); }));
  let sig = "";
  async function look() {   // (the screen off too: a new one waits for it to come on, ready)
    B.polls++;
    let v = null;
    try { const r = await fetch("nas/farida/board.json" + (sig && B.v ? "?sig=" + sig : ""), { cache: "no-store" }); if (r.ok) v = await r.json(); } catch (e) { /* the NAS is away */ }
    if (v && v.same) { B.same = (B.same || 0) + 1; if (B.pending.length && !busy(true) && !arriving) { const n = B.pending; B.pending = []; arrive(n); } return; }
    if (!v || !Array.isArray(v.items)) { B.fails++; return; }
    take(v); sig = String(v.sig || "");
  }
  function take(v) {
    const first = B.ver < 0, had = seen(), same = v.ver === B.ver; if (!same) asks = 0;
    B.v = v; B.ver = v.ver; ready();   // (the same board may have got its sounds meanwhile)
    if (same && !B.pending.length) return;
    const news = first && !had.length ? [] : v.items.filter((x) => had.indexOf(x.id) < 0);
    if (first && !had.length) keepSeen(v.items.map((x) => x.id));
    if (!news.length) keepSeen(v.items.map((x) => x.id));
    draw(); arrive(news);
  }

  function onShow() {
    try { if (W.Talk && W.Talk.near) W.Talk.near(); } catch (e) { diag(e, "near"); }   // a line waits for the first touch
    draw(); if (B.pending.length) { const n = B.pending; B.pending = []; arrive(n); } else setTimeout(() => weather(), 700); poll().then(ready);
  }
  // ---- a star she won herself, in the reading game (Dec 24, 22:15): the house puts it here, or says why not → "added" | "other" (this board is another child's) | "enough" (for today) | ""
  async function earn(o) {
    const post = W.Talk && W.Talk.nasPost; o = o || {}; if (!post) return "";
    for (let i = 0; i < 3; i++) {
      try {
        const r = await post("farida/star", { game: String(o.game || "read"), pid: String(o.pid || "") }, 6000); if (!r || !r.earn) return "";
        if (r.earn === "added") { B.won++; if (o.show !== false) setTimeout(() => { try { if (shownNow()) return; if (W.FaridaUI && W.FaridaUI.show) W.FaridaUI.show("board"); else P.showScreen("board"); } catch (e) { diag(e, "won"); } }, 2500); setTimeout(poll, o.show !== false ? 1200 : 50); }
        return String(r.earn);
      } catch (e) { if (e && e.code >= 400 && e.code < 500) return ""; }   // (no: the house is asked again; it never counts the same star twice)
      await wait(1500);
    }
    return "";
  }
  function onHide() { clearTimeout(fxT); why.classList.remove("on"); el.querySelectorAll(".spark,.drop").forEach((d) => d.remove()); }

  // ---- what the board holds now is told to every talk at home: she never says a count of her own (Dec 24, 21:22: «معاكي خمس نجوم», and there were two)
  P.context && P.context("board", () => { const v = B.v, H = W.FaridaHow, O = W.Office; if (!v || !H || !H.stars || (O && O.place && O.place() === "away")) return ""; return "لوحة النجوم دلوقتي عليها " + H.stars(v.star) + " و" + H.exes(v.x) + ": لو حد سأل، ده العدد الصح، وماتقوليش أي عدد تاني."; }, 60);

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
  setInterval(() => { const O = W.Office; if (!(O && O.place && O.place() === "away") || W.FaridaKid && W.FaridaKid.on) poll(); }, FAST_MS);   // Dec 25: at home a new star shows in a few seconds (the house answers «same» in a few bytes)
  setInterval(() => { if (!D.hidden && B.v && (shownNow() || (B.v.items.some((x) => !keyOf(x)) && asks++ < 8))) poll(); }, 5000);   // the board is looked at, or a new star's sentence is being made
  setTimeout(poll, 4000);
  addEventListener("load", () => { const f = W.onAwayTick; W.onAwayTick = function () { try { poll(); } catch (e) { diag(e, "tick"); } if (typeof f === "function") return f.apply(this, arguments); }; });   // (under a film her timers are slowed: Away.java's tick every 5 s asks too)
  P.on && P.on("resume", () => { poll(); if (B.pending.length && !busy(true)) { const n = B.pending; B.pending = []; arrive(n); } });
  P.on && P.on("close", () => { if (B.pending.length && !busy(true)) { const n = B.pending; B.pending = []; arrive(n); } });
  Object.defineProperty(B, "arriving", { get: () => arriving }); B.poll = poll; B.recap = recap; B.isHer = isHer; B.recapText = recapText; B.draw = draw; B.mood = mood; B.line = line; B.reason = reason; B.tap = tap; B.say = say; B.earn = earn; B.SND = SND;
  /** counts only: touches . sentences said . of them ready ones . sounds held . the middle of the last ones, ms from the touch to her voice . stars won in the game . no answer from the house . new ones shown over what was on . waiting (screen off / meeting) . what they came over (Dec 25) */
  B.hb = () => { const m = ((W.Talk && W.Talk.READY && W.Talk.READY.ms) || []).slice().sort((a, b) => a - b); return [B.taps, B.said, B.quick, SND.raw.size, m.length ? m[m.length >> 1] : 0, B.won, B.fails, B.shown || 0, B.pending.length, String(B.lastWhy || "-").replace(/[^a-z]/g, "").slice(0, 8)].join("."); };
})(window);
