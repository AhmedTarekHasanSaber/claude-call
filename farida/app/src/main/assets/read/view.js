// The reading game on her own screen (game-read.js; build 103, on her face as he said Dec 25: «كل ده علي شاشه فريده الاساسيه مع التفاعل معاها بعنيكي و بحركات»). Her face stays the screen: her eyes at 60 % of
// themselves in the middle of the width, the top of their canvas at the top of the screen (so every move of hers is whole there: her moves' canvas #fx goes with her eyes; what rains over the whole
// screen keeps the whole screen); under them, in the lower middle, the card: one letter, one word or one number, three of them side by side when the finger answers; beside the card a round clock
// that empties through the question's time («دايره ساعه كده بتنقص فالوقت»); at the bottom twenty small marks and the star. Nothing else to read is on the screen, no picture and nothing to count before
// the answer: what is seen is only what the game says now (show(v)); null = her face as it was.
//   v = {st, key (another card), cards: [{id, k: w|l|n|e|me, t, pic, n}], hit, bad, pic, lit, dots, ten: [{e, on}], star: {n, lost, big} | null, clock: {t0, ms} | null}
//   v.clock: while a question waits for its answer: t0 = Date.now() when its time began, ms = how long it has. The clock is two half discs that turn behind two masks, begun ONCE for the question
//   at the place t0 says (a card shown late has a clock already partly empty), four small steps a second, by the compositor: no timer, no paint, and nothing of it runs once it is gone, or while
//   her face sleeps or another screen is up.
// Right: the card's golden ring and one small jump. Wrong: one soft shake; the right one is then shown with her own colour around it. While a move of hers plays the card steps back a little.
// Letters: read/naskh-700.woff2 (Noto Naskh Arabic, the shapes of the school books), read/andika-700.woff2 (Andika: made for those who learn to read; a and g as they are written by hand), both SIL OFL;
// the things' pictures: Fluent Emoji (MIT); read/CREDITS.txt. Only transforms and opacity move, and nothing at all while nothing happens.
(function (W) {
  "use strict";
  const D = W.document; if (!D || !D.createElement) return;
  const EAR = "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm20,128a4.21,4.21,0,0,0,1.33-.22,8,8,0,0,1,5.34,15.08A20,20,0,0,1,128,148c0-8.85,4.77-15.23,9-20.87,3.77-5,7-9.38,7-15.13a16,16,0,0,0-32,0,8,8,0,0,1-16,0,32,32,0,0,1,64,0c0,11.07-5.66,18.63-10.2,24.71-3.6,4.81-5.8,7.93-5.8,11.29A4,4,0,0,0,148,152Zm36-32a8,8,0,0,1-8-8,48,48,0,0,0-96,0c0,11.9,6.71,20.5,13.82,29.6,7,8.92,14.18,18.15,14.18,30.4a20,20,0,0,0,34,14.29,8,8,0,1,1,11.19,11.42A36,36,0,0,1,92,172c0-6.74-5-13.14-10.79-20.55C73.54,141.63,64,129.41,64,112a64,64,0,0,1,128,0A8,8,0,0,1,184,120Z",   // (Phosphor «ear», fill)
    STAR = "M234.29,114.85l-45,38.83L203,211.75a16.4,16.4,0,0,1-24.5,17.82L128,198.49,77.47,229.57A16.4,16.4,0,0,1,53,211.75l13.76-58.07-45-38.83A16.46,16.46,0,0,1,31.08,86l59-4.76,22.76-55.08a16.36,16.36,0,0,1,30.27,0l22.75,55.08,59,4.76a16.46,16.46,0,0,1,9.37,28.86Z";   // (Phosphor «star», fill)
  // the places, in hundredths of the screen's height: her eyes' share of themselves, the card (its side, where its middle is), one of three, the clock, the room between the clock and the card
  const EYES = .6, CARD = 40, MID = 66.5, THREE = 35, CLOCK = 16, ROOM = 3.5, EDGE = 3, PIC = 18;
  const E = "cubic-bezier(.22,1,.36,1)", OUT = "cubic-bezier(.5,0,.75,0)", CSS = `
@font-face{font-family:FaridaNaskh;src:url(read/naskh-700.woff2) format("woff2");font-weight:700}
@font-face{font-family:FaridaAndika;src:url(read/andika-700.woff2) format("woff2");font-weight:700}
body.face.reading #faceBox{transform:translate(var(--rx,20vw),var(--ry,0px)) scale(var(--rs,${EYES}))!important}
body.face.reading #fx{transform:translate(var(--rx,20vw),var(--ry,0px)) scale(var(--rs,${EYES}));transform-origin:0 0}
body.face.reading:not(.rdwide) #fx{-webkit-mask-image:linear-gradient(90deg,transparent,#000 7%,#000 93%,transparent),linear-gradient(#000 84%,transparent);-webkit-mask-composite:source-in;mask-composite:intersect}
body.face.reading.rdwide #fx{transform:none}
body.face.reading .chip,body.face.reading #gamebar,body.face.reading #status,body.face.reading #faceBoard,body:not(.face) #gamebar{opacity:0!important;pointer-events:none!important}
body.face.reading .chip *{animation-play-state:paused!important}
body.face.reading #note{top:1.2vh;bottom:auto;max-width:64vw}
#rd{position:fixed;inset:0;z-index:6;pointer-events:none;opacity:0;transition:opacity .32s ${OUT};direction:rtl;-webkit-user-select:none;user-select:none}
#rd.on{opacity:1;transition:opacity .42s ${E}}
body:not(.face) #rd,body.asleep #rd{opacity:0!important}
body:not(.face) #rd *,body.asleep #rd *{pointer-events:none!important}
.rdrow{position:absolute;left:0;right:0;top:${MID - CARD / 2}vh;height:${CARD}vh;display:flex;align-items:center;justify-content:center;gap:2.4vw;transform-origin:50% 100%;transition:transform .32s ${OUT}}
.rdrow.rdback{transform:scale(.86);transition:transform .42s ${E}}
.rdc{position:relative;flex:none;box-sizing:border-box;height:${CARD}vh;width:${CARD}vh;border-radius:5vh;background:#fff4dc;color:#1c2a52;box-shadow:0 1.4vh 4vh rgba(0,0,0,.45),inset 0 -.9vh 0 #f0dcb4;transform:scale(.72);opacity:0;transition:transform .42s ${E},opacity .26s;touch-action:none;overflow:hidden}
.rdc::after{content:"";position:absolute;left:0;top:0;right:0;bottom:0;border-radius:5vh;box-shadow:inset 0 0 0 1.2vh #ffd65c;opacity:0;transition:opacity .3s;pointer-events:none}
.rdc.in{transform:none;opacity:1}
.rdc.press{transform:scale(.95)}
.rdc.no{opacity:.3;transform:scale(.88)}
.rdc.yes::after{opacity:1}
.rdc.is::after{opacity:1;box-shadow:inset 0 0 0 1.2vh #3cf2e6}
.rdc.in.jump{animation:rdjump .46s ${E}}
.rdc.in.shake{animation:rdshake .6s ease-in-out} .rdc.in.no.shake{animation-name:rdshake3}
.rdc.in.wob{animation:rdwob .42s ${E}}
.rdone .rdc,.rdthree .rdc{pointer-events:auto}
.rdt{position:absolute;left:0;top:0;width:100%;height:100%;transition:transform .42s ${E};transform-origin:50% 50%}
.rdt span{position:absolute;left:50%;top:50%;white-space:nowrap;line-height:0;font-family:FaridaNaskh,"Noto Naskh Arabic",serif;font-weight:700;direction:rtl}
.rdc.e .rdt span,.rdc.n .rdt span{font-family:FaridaAndika,Andika,sans-serif;direction:ltr}
.rdt b{font-weight:700;color:#e0702a}
.rdp{position:absolute;top:50%;width:${PIC}vh;height:${PIC}vh;margin-top:-${PIC / 2 + .4}vh;transform:scale(.2);opacity:0;transition:transform .5s cubic-bezier(.22,1.5,.36,1),opacity .2s}
.rdp svg{width:100%;height:100%;display:block}
.rdc.pic .rdp{transform:none;opacity:1}
.rdd{position:absolute;left:50%;width:34vh;margin-left:-17vh;bottom:2.6vh;display:flex;flex-wrap:wrap;justify-content:center;gap:.5vh .8vh;direction:rtl;opacity:0;transform:translateY(2vh);transition:transform .42s ${E},opacity .26s}
.rdd svg{width:5.8vh;height:5.8vh;flex:none} .rdc.dots .rdd{opacity:1;transform:none}
.rdk{position:absolute;left:0;top:${MID - CLOCK / 2}vh;width:${CLOCK}vh;height:${CLOCK}vh;opacity:0;transform:scale(.6);transition:transform .32s ${OUT},opacity .32s ${OUT}}
.rdk.on{opacity:1;transform:none;transition:transform .42s ${E},opacity .42s ${E}}
body:not(.face) .rdk,body.asleep .rdk{display:none}
.rdk>*,.rdk i,.rdk b{position:absolute;display:block}
.rdkf{left:0;top:0;width:100%;height:100%;border-radius:50%;background:#10222b}
.rdkh{top:1.7vh;bottom:1.7vh;width:6.3vh;overflow:hidden} .rdkh.r{left:50%} .rdkh.l{right:50%}
.rdkh i{left:0;top:0;width:100%;height:100%;background:#3cf2e6}
.rdkh.r i{border-radius:0 6.3vh 6.3vh 0;transform-origin:0 50%} .rdkh.l i{border-radius:6.3vh 0 0 6.3vh;transform-origin:100% 50%}
.rdkh b{left:0;top:0;width:100%;height:100%;background:#ffb347;opacity:0}
.rdkr{left:0;top:0;width:100%;height:100%;border-radius:50%;box-shadow:inset 0 0 0 .6vh #3cf2e6} .rdkr.a{box-shadow:inset 0 0 0 .6vh #ffb347;opacity:0}
.rdkd{left:50%;top:50%;width:2vh;height:2vh;margin:-1vh 0 0 -1vh;border-radius:50%;background:#10222b}
.rdbar{position:absolute;left:50%;bottom:3.8vh;transform:translateX(-50%);display:flex;align-items:center;gap:2.6vh}
.rdear{width:5.4vh;height:5.4vh;fill:#35504e;transition:opacity .2s;opacity:.55} .rdear.on{fill:#3cf2e6;opacity:1}
.rdten{display:flex;gap:1.1vh} .rdten i.off{display:none}
.rdten i{position:relative;display:block;width:2.8vh;height:2.8vh;border-radius:50%;box-shadow:inset 0 0 0 .4vh rgba(60,242,230,.5)}
.rdten i.e{box-shadow:inset 0 0 0 .45vh rgba(186,160,255,.6)}
.rdten i::after{content:"";position:absolute;left:0;top:0;width:100%;height:100%;border-radius:50%;background:#3cf2e6;opacity:0;transform:scale(.4);transition:opacity .3s,transform .42s cubic-bezier(.22,1.6,.36,1)}
.rdten i.e::after{background:#baa0ff} .rdten i.on::after{opacity:1;transform:scale(1.14)}
.rdstar{position:relative;width:7.6vh;height:7.6vh;margin-right:.6vh}
.rdstar svg{position:absolute;left:0;top:0;width:100%;height:100%;fill:#ffd65c;transition:opacity .4s,transform .5s cubic-bezier(.22,1.6,.36,1)}
.rdstar .rdfly{opacity:0;transition:none} .rdfly.lost{animation:rdlost 1.1s cubic-bezier(.4,0,.6,1)}
.rdbig{position:absolute;left:50%;top:${MID}vh;width:38vh;height:38vh;margin:-19vh 0 0 -19vh;opacity:0;transform:scale(.18);transition:transform .7s cubic-bezier(.22,1.5,.36,1),opacity .25s}
.rdbig svg{width:100%;height:100%;fill:#ffd65c;filter:drop-shadow(0 0 4vh rgba(255,214,92,.55))}
.rdbig.on{opacity:1;transform:none} .rdbig.on svg{animation:rdglow 1.9s ease-in-out 3}
@keyframes rdjump{45%{transform:translateY(-3vh) scale(1.04)}}
@keyframes rdshake{20%{transform:translateX(-1.5vh)}45%{transform:translateX(1.2vh)}70%{transform:translateX(-.7vh)}}
@keyframes rdshake3{20%{transform:translateX(-1.5vh)}45%{transform:translateX(1.2vh)}70%{transform:translateX(-.7vh) scale(.96)}100%{transform:scale(.88)}}
@keyframes rdwob{30%{transform:scale(1.04) rotate(-1.6deg)}65%{transform:scale(1.02) rotate(1.4deg)}}
@keyframes rdlost{0%{opacity:1;transform:none}25%{opacity:1;transform:translate(-3vh,-6vh) scale(1.5) rotate(-24deg)}100%{opacity:0;transform:translate(-34vh,-78vh) scale(.5) rotate(-260deg)}}
@keyframes rdglow{50%{transform:scale(1.05) rotate(4deg)}}`;
  // what falls over the whole screen (the others are drawn around her eyes, and go where her eyes are)
  const WIDE = /^(?:confetti|fireworks|balloons|bubbles|stars|rain|snow|kissrain)$/;
  const COUNT = ["red-apple", "duck", "butterfly", "fish", "lemon", "rose"], S = { shown: 0, cards: 0, clocks: 0 };
  let el = null, V = null, key = "", st0 = "", starLost = 0, starN = -1, down = -1;
  const pic = (k) => { const B = W.FaridaReadBook, b = B && B.pics && (B.pics[k] || (k === "heart" && B.pics["red-heart"])); return b ? '<svg viewBox="0 0 32 32" aria-hidden="true">' + b + "</svg>" : ""; }, svg = (d, c) => '<svg class="' + (c || "") + '" viewBox="0 0 256 256" aria-hidden="true"><path d="' + d + '"/></svg>', esc = (t) => String(t).replace(/[<>&]/g, "");
  const countable = (n) => { const B = (W.FaridaReadBook || {}).pics || {}, l = COUNT.filter((k) => B[k]).concat(Object.keys(B)); return l[n % Math.max(1, Math.min(6, l.length))]; };
  const once = (c, k) => { c.classList.remove("jump", "shake", "wob"); void c.offsetWidth; c.classList.add(k); }, oops = (e) => { try { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("reading card", e); } catch (x) {} };
  function make() {
    if (el) return; const st = D.createElement("style"); st.textContent = CSS; D.head.appendChild(st); el = D.createElement("div"); el.id = "rd"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<div class="rdrow"></div><div class="rdk"><div class="rdkf"></div><div class="rdkh r"><i></i></div><div class="rdkh l"><i><b></b></i></div><div class="rdkr"></div><div class="rdkr a"></div><div class="rdkd"></div></div><div class="rdbig">' + svg(STAR) + '</div><div class="rdbar">' + svg(EAR, "rdear") + '<div class="rdten">' + "<i></i>".repeat(20) + '</div><div class="rdstar">' + svg(STAR) + svg(STAR, "rdfly") + "</div></div>"; D.body.appendChild(el);
    const row = el.querySelector(".rdrow"), at = (e) => { const c = e.target && e.target.closest ? e.target.closest(".rdc") : null; return c ? [...row.children].indexOf(c) : -1; }, press = (i) => { [...row.children].forEach((c, k) => c.classList.toggle("press", k === i)); };
    // a finger on a card is the game's alone (neither her two taps nor a stroke of her glass); it counts when it goes up on the card it went down on, and two fingers at once are none
    row.addEventListener("pointerdown", (e) => { const i = at(e); if (i < 0) return; e.stopPropagation(); if (e.isPrimary === false) { down = -1; press(-1); return; } down = i; press(i); });
    row.addEventListener("pointerup", (e) => { const i = at(e), d = down; down = -1; press(-1); if (i < 0 || i !== d) return; e.stopPropagation(); let r = ""; try { r = W.FaridaRead ? W.FaridaRead.tap(i) : ""; } catch (x) { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("reading tap", x); } if (r === "one") { once(row.children[i], "wob"); try { W.FaridaSfx && W.FaridaSfx.play && W.FaridaSfx.play("pop", { vol: .5 }); } catch (x) {} } });
    row.addEventListener("pointercancel", () => { down = -1; press(-1); }); row.addEventListener("click", (e) => { if (at(e) >= 0) e.stopPropagation(); });
    // a move of hers begins or ends (fx.js puts «on» on its canvas): the card steps back for it; her face goes to sleep, another screen comes or goes: the clock stops, or begins where the time is now
    try { const M = W.MutationObserver, fx = D.getElementById("fx"); if (M && fx) new M(moves).observe(fx, { attributes: true, attributeFilter: ["class"] }); const seen = () => { const h = hidden(); if (h === was) return; was = h; if (V) clock(V.clock, true); }; was = hidden(); if (M) new M(seen).observe(D.body, { attributes: true, attributeFilter: ["class"] }); D.addEventListener("visibilitychange", seen); } catch (e) { oops(e); }
  }
  /** her eyes in the game: 60 % of themselves, in the middle of the width, the top of their canvas at the top of the screen (a hat of hers is whole there), wherever they are drawn now */
  function eyes() { let m = null; try { m = W.Face && W.Face.metrics ? W.Face.metrics() : null; } catch (e) {} const w = W.innerWidth || 1280, st = D.body.style; st.setProperty("--rs", EYES); st.setProperty("--rx", (w / 2 - (m ? m.cx : w / 2) * EYES).toFixed(1) + "px"); st.setProperty("--ry", "0px"); }
  /** one of her moves plays: the card steps back a little while it does (not while a question waits: nothing moves under the eyes that read); what falls over the whole screen keeps the whole screen */
  function moves() {
    if (!el) return; let l = []; try { const fx = D.getElementById("fx"); l = fx && fx.classList.contains("on") && W.Fx && W.Fx.playing ? W.Fx.playing.filter((o) => o && o.def && o.def.draw) : []; } catch (e) { oops(e); }
    const wide = !!V && l.length > 0 && l.every((o) => WIDE.test(o.name)), back = !!V && l.length > 0 && !wide && V.st !== "ask", b = D.body.classList, r = el.querySelector(".rdrow").classList; if (b.contains("rdwide") !== wide) b.toggle("rdwide", wide); if (r.contains("rdback") !== back) r.toggle("rdback", back);
  }

  // ---- the round clock
  let run = [], clockId = "", gone = 0, was = false;
  const hidden = () => { const c = D.body.classList; return !c.contains("face") || c.contains("asleep") || !!D.hidden; }, halt = () => { run.forEach((a) => { try { a.cancel(); } catch (e) {} }); run = []; };
  /** the clock of this question: begun once, at the place its time is now; null = it goes softly (as it is), and nothing of it runs any more */
  function clock(c, again) {
    const k = el && el.querySelector(".rdk"); if (!k) return; const ok = !!(c && isFinite(c.t0) && c.ms > 0), id = ok && !hidden() ? c.t0 + "." + c.ms : ok ? "hidden" : ""; if (id === clockId && !again) return;
    if (!ok) { if (!clockId) return; clockId = ""; k.classList.remove("on"); run.forEach((a) => { try { a.pause(); } catch (e) {} }); clearTimeout(gone); gone = setTimeout(() => { if (!clockId) halt(); }, 360); return; }
    clearTimeout(gone); halt(); clockId = id; if (id === "hidden") return;   // (asleep, or another screen over her face: it begins again, at its time, when her face is back)
    const now = Date.now() - c.t0, half = c.ms / 2, turn = [{ transform: "rotate(0deg)" }, { transform: "rotate(180deg)" }], amber = [{ opacity: 0 }, { opacity: 1 }], ease = "steps(" + Math.max(1, Math.round(half / 250)) + ",end)", r = k.querySelector(".rdkh.r i"), l = k.querySelector(".rdkh.l i");
    try { if (r.animate) { run = [r.animate(turn, { duration: half, delay: -now, fill: "both", easing: ease }), l.animate(turn, { duration: half, delay: half - now, fill: "both", easing: ease }), l.firstChild.animate(amber, { duration: 600, delay: c.ms * .75 - now, fill: "both" }), k.querySelector(".rdkr.a").animate(amber, { duration: 600, delay: c.ms * .75 - now, fill: "both" })]; S.clocks++; } } catch (e) { oops(e); }
    place(); void k.offsetWidth; k.classList.add("on");
  }
  /** beside the card, on its left (the letters are read from the right), never on it; on a whole pixel of the glass, so that its two halves meet */
  function place() {
    const k = el.querySelector(".rdk"), row = el.querySelector(".rdrow"), H = (W.innerHeight || 800) / 100, w = W.innerWidth || 1280, dpr = W.devicePixelRatio || 1, l = [...row.children].map((d) => d.offsetLeft), x = (l.length ? Math.min(...l) : w / 2 - CARD * H / 2) - (ROOM + CLOCK) * H;
    k.style.left = (Math.round(Math.max(EDGE * H, x) * dpr) / dpr) + "px";
  }

  let cx = null; const FACE = { e: "FaridaAndika,Andika,sans-serif", n: "FaridaAndika,Andika,sans-serif" };
  /** where the ink of these letters is, for letters of 100 px: its width, how far its middle is from the middle of the line, both ways (a letter hangs under the line or stands on it: on the card it is
   *  always in the middle) */
  function ink(t, k) {
    if (!cx) cx = D.createElement("canvas").getContext("2d"); cx.font = "700 100px " + (FACE[k] || 'FaridaNaskh,"Noto Naskh Arabic",serif'); cx.textAlign = "center"; cx.textBaseline = "alphabetic"; try { cx.direction = k === "e" || k === "n" ? "ltr" : "rtl"; } catch (e) {}
    const m = cx.measureText(t), l = m.actualBoundingBoxLeft || 0, r = m.actualBoundingBoxRight || 0, a = m.actualBoundingBoxAscent || 0, d = m.actualBoundingBoxDescent || 0, A = m.fontBoundingBoxAscent || 107, B1 = m.fontBoundingBoxDescent || 63;
    return { w: l + r, h: a + d, x: (r - l) / 2, y: (A - B1) / 2 - (a - d) / 2 };   // y: how far under the middle of its line box the middle of the ink is
  }
  const SIZE = { l: 33, n: 31, e: 31, w: 30, me: 30 };
  /** as big as it can be in its card: a word of two letters and one of six; a card of one word is as wide as its word needs, and never so wide that the clock has no place beside it */
  function fit(c, k, three, t, most) {
    const H = (W.innerHeight || 800) / 100, w = (W.innerWidth || 1280) / 100, sp = c.querySelector(".rdt span"), i = ink(t, k), long = k === "w" || k === "me", wide = 100 * w - 2 * (CLOCK + ROOM + EDGE) * H, room = three ? THREE * H - 6 * H : (long ? wide : CARD * H) - 9 * H, tall = three ? 25 * H : 29 * H;
    const px = Math.min(most || 1e9, SIZE[k] * H * (three ? .86 : 1), room / i.w * 100, tall / i.h * 100), z = px / 100; sp.style.fontSize = px.toFixed(1) + "px"; sp.style.transform = "translate(calc(-50% - " + (i.x * z).toFixed(1) + "px)," + (-i.y * z).toFixed(1) + "px)";
    if (three) { c.style.width = c.style.height = (THREE * H).toFixed(1) + "px"; } else if (long) c.style.width = Math.min(wide, Math.max(58 * H, i.w * z + 12 * H)).toFixed(1) + "px"; c._ink = i.w * z; return px;
  }
  const word = (c, lit) => { const t = esc(c.t); if (!lit || !(c.k === "w" || c.k === "me")) return t; const m = /^(?:.[\u064B-\u0652\u0670]*)/u.exec(t); return m ? "<b>" + m[0] + "</b>" + t.slice(m[0].length) : t; };
  function cards(v) {
    const row = el.querySelector(".rdrow"), three = v.cards.length > 1; row.className = "rdrow " + (three ? "rdthree" : "rdone"); row.innerHTML = "";
    v.cards.forEach((c, i) => { const d = D.createElement("div"); d.className = "rdc " + c.k; d.setAttribute("data-nodbl", "1"); d.innerHTML = '<div class="rdp"></div><div class="rdt"><span>' + word(c, v.lit) + '</span></div><div class="rdd"></div>'; row.appendChild(d); S.cards++; setTimeout(() => d.classList.add("in"), 30 + i * 90); });
    const all = [...row.children], px = all.map((d, i) => fit(d, v.cards[i].k, three, v.cards[i].t)); if (three) all.forEach((d, i) => fit(d, v.cards[i].k, three, v.cards[i].t, Math.min(...px)));   // (three of one size: how big it is tells nothing)
    try { if (W.Face && W.Face.set && v.st === "ask") W.Face.set("curious", 2600); } catch (e) {}
  }
  function show(v) {
    if (!v) { if (!el || !V) return; V = null; key = st0 = ""; starN = -1; clock(null); el.classList.remove("on"); D.body.classList.remove("reading", "rdwide"); el.querySelector(".rdbig").classList.remove("on"); el.querySelector(".rdrow").classList.remove("rdback"); setTimeout(() => { if (!V) el.querySelector(".rdrow").innerHTML = ""; }, 400); return; }
    make(); if (!V) { S.shown++; starLost = v.star ? v.star.lost : 0; eyes(); D.body.classList.add("reading"); void el.offsetWidth; el.classList.add("on"); } V = v;
    const k = v.key + "|" + v.cards.map((c) => c.id).join(), fresh = k !== key, turned = fresh || v.st !== st0; if (fresh) { key = k; cards(v); } st0 = v.st;
    const row = el.querySelector(".rdrow"), three = v.cards.length > 1, H = (W.innerHeight || 800) / 100, after = v.st !== "ask"; [...row.children].forEach((d, i) => {
      const c = v.cards[i], hit = v.hit === c.id, picked = hit && v.pic, yes = hit && v.st === "yes", is = hit && after && !yes, bad = after && !yes && (three ? v.bad === c.id : hit);
      if (yes && !d.classList.contains("yes")) once(d, "jump"); if (bad && turned && v.st === "no") once(d, "shake");   // right: its ring and one small jump; wrong: one soft shake
      d.classList.toggle("yes", yes); d.classList.toggle("is", is); d.classList.toggle("no", three && after && !hit);
      const t = d.querySelector(".rdt"), sp = t.firstChild, w0 = word(c, v.lit); if (sp.innerHTML !== w0) sp.innerHTML = w0;
      const p = d.querySelector(".rdp"), on = !!((picked || v.pic === 2) && c.pic && !three); if (on && !p.firstChild) p.innerHTML = pic(c.pic); d.classList.toggle("pic", on);
      // the thing comes in at the left, the letters make room for it: the card stays as it is
      if (!three) { const w = d.offsetWidth, a = PIC * H, gap = 3.4 * H, z = Math.min(1, (w - a - 3 * gap) / Math.max(1, d._ink)); if (on) { p.style.left = (gap * 1.1).toFixed(1) + "px"; t.style.transform = "translateX(" + ((a + gap) / 2).toFixed(1) + "px) scale(" + z.toFixed(3) + ")"; } else t.style.transform = v.dots && c.k === "n" ? "translateY(" + (-(c.n > 5 ? 8.4 : 5.4) * H).toFixed(1) + "px) scale(" + (c.n > 5 ? .6 : .74) + ")" : ""; }
      const ds = d.querySelector(".rdd"), many = v.dots && c.k === "n" && c.n && c.n <= 10 && !three; if (many && !ds.firstChild) ds.innerHTML = pic(countable(c.n)).repeat(c.n); d.classList.toggle("dots", !!many);
    });
    el.querySelectorAll(".rdten i").forEach((x, i) => { const q = v.ten[i] || {}; x.className = (v.ten[i] ? "" : "off ") + (q.e ? "e" : "") + (q.on ? " on" : ""); });
    const star = el.querySelector(".rdstar"), s = star.firstChild; star.style.display = v.star ? "" : "none"; if (v.star) {
      if (v.star.lost !== starLost) { starLost = v.star.lost; const f = star.querySelector(".rdfly"); f.classList.remove("lost"); void f.getBoundingClientRect(); f.classList.add("lost"); starN = -1; }
      if (starN !== v.star.n) { starN = v.star.n; s.style.opacity = (.2 + .04 * Math.min(20, starN)).toFixed(2); s.style.transform = "scale(" + (.8 + .0175 * Math.min(20, starN)).toFixed(3) + ")"; } if (v.star.big) s.style.opacity = "0";
    }
    el.querySelector(".rdbig").classList.toggle("on", !!(v.star && v.star.big)); clock(v.clock || null); moves();
    // she looks down at the card while it is read (at the one of three that was it), and up at the child when the answer is there
    try { if (W.Face && W.Face.look && turned) { if (after) W.Face.look(three && v.hit ? (v.cards.findIndex((c) => c.id === v.hit) - 1) * -.7 : 0, three && v.hit ? .5 : 0, three && v.hit ? 2600 : 600); else W.Face.look(0, .5, 20000); } } catch (e) {}
  }
  const ear = (on) => { if (el) el.querySelector(".rdear").classList.toggle("on", !!on); };
  /** the two fonts are read a while after she is up: the first card has its letters at once */
  const fonts = () => { try { if (D.fonts && D.fonts.load) { D.fonts.load('700 40px FaridaNaskh', "بابا"); D.fonts.load('700 40px FaridaAndika', "Aa"); } } catch (e) {} };
  setTimeout(() => { make(); fonts(); }, 9000); W.addEventListener("resize", () => { if (V) { eyes(); key = ""; show(V); place(); } });
  W.FaridaReadView = { show, ear, S, fonts, ink, pic: (k) => !!pic(k), get on() { return !!V; }, get view() { return V; }, get clock() { return { id: clockId, run: run.length }; } };
})(typeof window === "undefined" ? globalThis : window);
