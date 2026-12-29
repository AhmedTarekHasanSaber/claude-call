// «الجنية فريدة» on her screen (build 154, game-genie.js). He said, Dec 29: «خلي الشاشه تتحول زي جني طالع من مصباح سحري علي شكل فريده و هما بيلعبوها و طلعلهم صور الشخصيات فالاخر عالشاشه».
// Her own eyes go down into a golden lamp; it shakes; smoke; and she comes out of it as a genie: her real eyes (the face's own canvas, with every look and blink of hers) in the genie's head, the turban,
// the earrings, the folded arms, the tail of smoke back into the lamp. Beside her the question and the five answers; the smoke's own ring of lights fills as she gets near; at the end the picture of whom
// they thought of in a golden frame. What is seen is only what the game says now (show(scene)); null = back into the lamp, and her face as it was.
//   scene  {st: think | ask | guess | who | sure | fam | won | knew | learnt, n, most, near 0…1, q, back, name, pic, ask, g}
// Drawn for her here; nothing is taken from anybody's genie. Only transforms and opacity move. The picture comes from the house and is kept nowhere on the tablet.
(function (W) {
  "use strict";
  const D = W.document; if (!D || !D.createElement) return;
  const E = "cubic-bezier(.22,1,.36,1)", OUT = "cubic-bezier(.5,0,.75,0)", HEAD = { x: 392, y: 262, w: 214 }, SPOUT = { x: 545, y: 640 }, RISE = 1150;
  const CSS = `
#gn,#gnback{position:fixed;inset:0;pointer-events:none;opacity:0;transition:opacity .32s ${OUT}}
#gnback{z-index:3;background:radial-gradient(circle at 31% 42%,#3a2470 0,#1b1440 38%,#0a0a1e 78%)}
#gn{z-index:7;direction:rtl;-webkit-user-select:none;user-select:none}
#gn.on,#gnback.on{opacity:1;transition:opacity .42s ${E}}
#gnback svg{position:absolute;left:0;top:0;width:100vw;height:100vh;overflow:visible}
.gnj{transform-box:view-box;transform-origin:${SPOUT.x}px ${SPOUT.y}px;transform:scale(.02);opacity:0;transition:transform .5s ${OUT},opacity .3s ${OUT}}
#gnback.up .gnj{transform:none;opacity:1;transition:transform .95s cubic-bezier(.22,1.25,.36,1),opacity .3s}
.gnbob{animation:gnbob 4.2s ease-in-out infinite;animation-play-state:paused} #gnback.still .gnbob{animation-play-state:running}
.gnlamp{transform-box:view-box;transform-origin:392px 742px;transform:translateY(240px);transition:transform .5s ${E}} #gnback.on .gnlamp{transform:none}
#gnback.rub .gnlamp g{transform-box:view-box;transform-origin:392px 742px;animation:gnrub .16s linear 4}
.gnst{animation:gntw 3s ease-in-out infinite} .gnst:nth-child(3n){animation-delay:-1s} .gnst:nth-child(3n+1){animation-delay:-2s}
#gnback:not(.on) .gnst,#gnback:not(.on) .gnp{animation:none}
.gnp{transform-box:fill-box;transform-origin:50% 50%;animation:gnpuff 5s ease-out infinite;opacity:0}
.gnarm{transform-box:view-box;transform-origin:490px 420px;transition:transform .42s ${E}} #gnback.think .gnarm{transform:rotate(-7deg)}
body.genie #faceBox{transform:translate(var(--gx),var(--gy)) scale(var(--gs));transition:transform .5s ${OUT}}
body.genie.gnin #faceBox{transform:translate(var(--gx1),var(--gy1)) scale(.02)}
body.genie.gnup #faceBox{transition:transform .95s cubic-bezier(.22,1.25,.36,1)}
body.genie.gnstill #faceBox{animation:gnface 4.2s ease-in-out infinite}
body.genie #fx{transform:translate(var(--gx),var(--gy)) scale(var(--gs));transform-origin:0 0}
body.genie #gamebar,body.genie #status,body.genie #faceBoard,body.genie #sky,body.genie #lamp,body.genie #glow,body.genie #camSeek,body.genie #camKey{opacity:0!important;pointer-events:none!important}
body:not(.face) #gn,body:not(.face) #gnback,body.asleep #gn,body.asleep #gnback{opacity:0!important} body:not(.face) #gn *,body.asleep #gn *{pointer-events:none!important}
.gncard{position:absolute;left:51.5vw;right:3vw;top:14.5vh;bottom:10vh;display:flex;flex-direction:column;align-items:stretch;transform:translateY(3vh);opacity:0;transition:transform .32s ${OUT},opacity .26s ${OUT}}
#gn.talk .gncard{transform:none;opacity:1;transition:transform .42s ${E},opacity .42s ${E}}
.gnq{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;border-radius:4vh;background:rgba(16,12,44,.82);box-shadow:inset 0 0 0 .4vh #e8b64c,0 1.6vh 5vh rgba(0,0,0,.45);padding:2vh 3vw;color:#fff6dd;text-align:center}
.gnq small{font:600 2.4vh/1.3 Manrope,system-ui,sans-serif;color:#e8b64c}
.gnq b{font:700 6.6vh/1.3 Manrope,system-ui,sans-serif;margin-top:.8vh} .gnq.long b{font-size:5.4vh}
.gnq.new b{animation:gnq .42s ${E}}
.gnbar{display:flex;gap:1vh;justify-content:center;margin-top:2vh;direction:rtl} .gnbar i{width:1.9vh;height:1.9vh;border-radius:50%;background:rgba(232,182,76,.18)} .gnbar i.on{background:#ffd76a;box-shadow:0 0 1.4vh rgba(255,215,106,.8)}
.gnb{display:flex;flex-wrap:wrap;gap:1.5vh;margin-top:2vh}
.gnb button{flex:1 1 30%;min-height:9.4vh;border:0;border-radius:2.6vh;font:700 3.2vh/1.2 Manrope,system-ui,sans-serif;color:#1b1440;background:#ffe29a;box-shadow:inset 0 -.6vh 0 rgba(120,70,0,.25);touch-action:manipulation;pointer-events:auto;transition:transform .12s,opacity .2s}
.gnb button.w{flex-basis:46%} .gnb button.y{background:#7ff0c4} .gnb button.n{background:#ffb59b} .gnb button.m{background:#c9bdf6} .gnb button.gnbk{flex-basis:100%;min-height:7vh;background:rgba(255,255,255,.12);color:#fff6dd;box-shadow:none;font-size:2.8vh}
.gnb button:active{transform:scale(.95)}
.gnpic{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center}
.gnfr{position:relative;width:46vh;height:46vh;border-radius:4vh;background:#241a55;box-shadow:0 0 0 1.1vh #e8b64c,0 0 0 1.7vh #fff0be,0 0 8vh rgba(255,215,106,.55);overflow:hidden;transform:scale(.12) rotate(-14deg);opacity:0;transition:transform .7s cubic-bezier(.22,1.4,.36,1),opacity .2s} .gnfr.in{transform:none;opacity:1}
.gnfr img,.gnfr svg{position:absolute;left:0;top:0;width:100%;height:100%} .gnfr img{object-fit:cover;object-position:50% 18%;opacity:0;transition:opacity .42s ${E}} .gnfr.has img{opacity:1} .gnfr.fit img{object-fit:contain;background:#fff}
.gnname{margin-top:3.2vh;font:800 5vh/1.25 Manrope,system-ui,sans-serif;color:#fff6dd;text-align:center}
.gnflash{position:absolute;left:0;top:0;width:100vw;height:100vh;background:radial-gradient(circle at 42.5% 80%,rgba(255,236,170,.95),rgba(190,130,255,.55) 22%,rgba(190,130,255,0) 55%);opacity:0} #gn.flash .gnflash{animation:gnflash .9s ease-out}
@keyframes gnbob{50%{transform:translateY(9px)}}
@keyframes gnface{0%,100%{transform:translate(var(--gx),var(--gy)) scale(var(--gs))}50%{transform:translate(var(--gx),calc(var(--gy) + 1.125vh)) scale(var(--gs))}}
@keyframes gnrub{25%{transform:rotate(-4deg)}75%{transform:rotate(4deg)}}
@keyframes gntw{50%{opacity:.25}}
@keyframes gnpuff{0%{opacity:0;transform:translate(0,30px) scale(.5)}25%{opacity:.5}100%{opacity:0;transform:translate(-46px,-120px) scale(1.7)}}
@keyframes gnflash{0%{opacity:0}18%{opacity:1}100%{opacity:0}}
@keyframes gnq{0%{opacity:0;transform:translateY(2vh)}}`;
  const star = (x, y, r) => `<path class="gnst" d="M${x},${y - r}L${x + r * .24},${y - r * .24}L${x + r},${y}L${x + r * .24},${y + r * .24}L${x},${y + r}L${x - r * .24},${y + r * .24}L${x - r},${y}L${x - r * .24},${y - r * .24}Z" fill="#ffe7a3"/>`;
  // she herself: the tail of smoke first, the body, the head round her real eyes, the turban, the arms; then the lamp in front of the tail's end
  const ART = `<svg viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><defs>
<linearGradient id="gnS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1fa7b8"/><stop offset=".55" stop-color="#4a5fd0"/><stop offset="1" stop-color="#b98cff"/></linearGradient>
<linearGradient id="gnH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0d3a4f"/><stop offset="1" stop-color="#0a2236"/></linearGradient>
<linearGradient id="gnG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffeaa0"/><stop offset=".5" stop-color="#e8b64c"/><stop offset="1" stop-color="#a86a1c"/></linearGradient>
<linearGradient id="gnT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9ed2"/><stop offset="1" stop-color="#b14fd8"/></linearGradient>
<radialGradient id="gnP"><stop offset="0" stop-color="#d9c2ff" stop-opacity=".9"/><stop offset="1" stop-color="#d9c2ff" stop-opacity="0"/></radialGradient></defs>
${[[60, 90, 9], [150, 250, 6], [96, 470, 7], [232, 70, 6], [560, 60, 8], [640, 190, 6], [700, 80, 7], [900, 50, 6], [1090, 70, 8], [660, 470, 6], [210, 560, 6]].map((s) => star(...s)).join("")}
<g><circle class="gnp" cx="520" cy="600" r="34" fill="url(#gnP)"/><circle class="gnp" cx="556" cy="610" r="26" fill="url(#gnP)" style="animation-delay:-1.7s"/><circle class="gnp" cx="500" cy="590" r="40" fill="url(#gnP)" style="animation-delay:-3.3s"/></g>
<g class="gnj"><g class="gnbob">
<path d="M306,452C286,540 372,560 372,606C372,650 288,640 300,676C314,706 520,700 545,640C540,616 470,650 470,620C472,570 520,540 482,452Z" fill="url(#gnS)"/>
<path d="M346,500C352,560 424,566 418,612C414,640 372,640 372,660" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="9" stroke-linecap="round"/>
<path d="M300,384C250,392 236,440 262,470C300,506 484,506 522,470C548,440 534,392 484,384Z" fill="url(#gnS)"/>
<path d="M296,474C340,500 444,500 488,474L484,500C440,522 344,522 300,500Z" fill="url(#gnG)"/><circle cx="392" cy="505" r="13" fill="#ff5fa8" stroke="#fff0be" stroke-width="4"/>
<path d="M352,366h80v34c-14,22 -66,22 -80,0Z" fill="#0b2a3e"/><path d="M322,396C350,428 434,428 462,396" fill="none" stroke="url(#gnG)" stroke-width="12" stroke-linecap="round"/><circle cx="392" cy="426" r="11" fill="#3cf2e6" stroke="#fff0be" stroke-width="4"/>
<path d="M262,170C214,220 220,330 252,372C240,300 262,250 286,210ZM522,170C570,220 564,330 532,372C544,300 522,250 498,210Z" fill="#1a1030"/>
<rect x="252" y="160" width="280" height="226" rx="104" fill="url(#gnH)" stroke="#3cf2e6" stroke-opacity=".55" stroke-width="5"/>
<path d="M246,196C240,96 320,56 392,56C464,56 544,96 538,196C500,160 284,160 246,196Z" fill="url(#gnT)"/>
<path d="M250,176C300,120 420,96 520,130M272,130C330,92 440,82 504,104" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="8" stroke-linecap="round"/>
<path d="M244,198C290,158 494,158 540,198L536,178C490,140 294,140 248,178Z" fill="url(#gnG)"/>
<path d="M392,62C378,36 394,16 418,12C408,28 416,44 402,64Z" fill="#7ff0c4"/><circle cx="392" cy="150" r="19" fill="#ff5fa8" stroke="url(#gnG)" stroke-width="8"/>
<g fill="none" stroke="url(#gnG)" stroke-width="8"><circle cx="243" cy="318" r="19"/><circle cx="541" cy="318" r="19"/></g>
<g class="gnarm"><path d="M262,410C226,452 262,486 330,470L446,452C470,446 466,424 442,426L330,440C300,444 300,424 306,408Z" fill="#23b3c0" stroke="#0b2a3e" stroke-opacity=".35" stroke-width="4"/><path d="M522,410C558,452 522,486 454,474L344,456C322,450 326,430 348,432L452,446C482,448 484,424 478,408Z" fill="#2cc4cd" stroke="#0b2a3e" stroke-opacity=".35" stroke-width="4"/><path d="M432,440l24,4l-4,30l-24,-4Z" fill="url(#gnG)"/></g>
</g></g>
<g class="gnlamp"><g><ellipse cx="392" cy="768" rx="170" ry="16" fill="#000" fill-opacity=".35"/>
<path d="M286,668C214,640 196,716 262,726" fill="none" stroke="url(#gnG)" stroke-width="17" stroke-linecap="round"/>
<path d="M268,682C300,656 440,652 478,672C508,668 520,652 530,630C548,622 566,632 560,650C546,696 508,728 452,738C420,744 340,744 312,732C284,722 264,704 268,682Z" fill="url(#gnG)" stroke="#7a4a10" stroke-opacity=".45" stroke-width="3"/>
<path d="M318,664C330,632 430,632 446,662Z" fill="url(#gnG)" stroke="#7a4a10" stroke-opacity=".45" stroke-width="3"/><circle cx="382" cy="630" r="12" fill="url(#gnG)"/><path d="M336,738h104l22,28H314Z" fill="url(#gnG)" stroke="#7a4a10" stroke-opacity=".45" stroke-width="3"/>
<path d="M300,690C350,674 420,674 464,688" fill="none" stroke="#fff6cf" stroke-opacity=".75" stroke-width="8" stroke-linecap="round"/><g fill="#ff5fa8" stroke="#fff0be" stroke-width="3"><circle cx="336" cy="708" r="8"/><circle cx="382" cy="712" r="9"/><circle cx="428" cy="706" r="8"/></g></g></g></svg>`;
  const WHO = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="39" r="17" fill="#ffd76a"/><path d="M18,92C20,64 34,60 50,60S80,64 82,92Z" fill="#ffd76a"/></svg>`, LIGHTS = 10;
  const BTN = { ask: (v) => [["y", "أيوه", "y"], ["n", "لأ", "n"], ["dk", v.g === 1 ? "مش عارفة" : v.g === 0 ? "مش عارف" : "مش عارفين", ""], ["py", "غالبًا أيوه", "m w"], ["pn", "غالبًا لأ", "m w"]].concat(v.back ? [["back", "السؤال اللي فات", "gnbk"]] : []), think: (v) => [["go", v.g === 1 ? "جاهزة!" : v.g === 0 ? "جاهز!" : "جاهزين!", "y"]], guess: () => [["yes", "أيوه، هي دي!", "y w"], ["no", "لأ", "n w"]], sure: () => [["yes", "أيوه", "y w"], ["no", "لأ", "n w"]], fam: () => [["yes", "من العيلة أو صاحبنا", "y w"], ["no", "لأ، حد مشهور", "m w"]], over: () => [["more", "كمان مرة", "y w"], ["stop", "كفاية كده", "m w"]] };
  const S = { shown: 0, pics: 0, nopic: 0 }; let el = null, bk = null, V = null, ts = [], key = "", face0 = "";
  const oops = (e) => { try { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("genie view", e); } catch (x) {} }, esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), later = (f, ms) => ts.push(setTimeout(() => { try { f(); } catch (e) { oops(e); } }, ms)), sfx = (id, o) => { try { const F = W.FaridaSfx; if (F && F.play && !(F.no && F.no("asked"))) F.play(id, o); } catch (e) { oops(e); } };
  function make() {
    if (el) return; const c = D.createElement("style"); c.textContent = CSS; D.head.appendChild(c); bk = D.createElement("div"); bk.id = "gnback"; bk.innerHTML = ART; el = D.createElement("div"); el.id = "gn"; el.innerHTML = '<div class="gnflash"></div><div class="gncard"></div>'; D.body.appendChild(bk); D.body.appendChild(el);
    el.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) e.stopPropagation(); }); el.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; e.stopPropagation(); try { W.FaridaGenie.touch(b.dataset.k); } catch (x) { oops(x); } });
    W.addEventListener("resize", () => { if (V) place(); });
  }
  /** her eyes' canvas: where her eyes stand in the genie's head, and where it goes into the lamp */
  function place() {
    let m = null; try { m = W.Face && W.Face.metrics ? W.Face.metrics() : null; } catch (e) { oops(e); } const w = W.innerWidth || 1280, h = W.innerHeight || 800, s = Math.min(w / 1280, h / 800), ox = (w - 1280 * s) / 2, oy = (h - 800 * s) / 2, st = D.body.style;
    const cx = m ? m.cx : w / 2, cy = m ? m.cy : h / 2, k = Math.min(.5, HEAD.w * s / (m ? m.w : w * .5)), P = (a, b) => st.setProperty(a, b); P("--gs", k.toFixed(4)); P("--gx", (ox + HEAD.x * s - cx * k).toFixed(1) + "px"); P("--gy", (oy + (HEAD.y + 14) * s - cy * k).toFixed(1) + "px"); P("--gx1", (ox + SPOUT.x * s - cx * .02).toFixed(1) + "px"); P("--gy1", (oy + SPOUT.y * s - cy * .02).toFixed(1) + "px");
  }
  /** into the lamp, a shake, smoke, and out of it as a genie */
  function rise() {
    const b = D.body.classList; S.shown++; ts.forEach(clearTimeout); ts = []; place(); b.remove("gnup", "gnstill"); b.add("genie", "gnin"); bk.className = "on"; el.className = ""; void el.offsetWidth; el.classList.add("on"); sfx("slidedown", { vol: .5 });
    later(() => { bk.classList.add("rub"); sfx("rustle", { vol: .5 }); }, 480); later(() => { el.classList.add("flash"); sfx("poof", { vol: .9 }); sfx("magic", { vol: .6 }); b.add("gnup"); b.remove("gnin"); bk.classList.add("up"); try { W.Face.set("joy", 2200); } catch (e) { oops(e); } }, RISE);
    later(() => el.classList.add("talk"), RISE + 620); later(() => { b.add("gnstill"); bk.classList.add("still"); bk.classList.remove("rub"); el.classList.remove("flash"); }, RISE + 1000);
  }
  function sink() { const b = D.body.classList; ts.forEach(clearTimeout); ts = []; V = null; key = ""; b.remove("gnstill", "gnup"); bk.classList.remove("still", "up"); el.classList.remove("talk", "flash"); b.add("gnin"); sfx("whoosh", { vol: .5 }); later(() => { b.add("gnup"); b.remove("genie", "gnin"); el.classList.remove("on"); bk.classList.remove("on"); }, 420); later(() => { b.remove("gnup"); el.querySelector(".gncard").innerHTML = ""; }, 1500); }
  const lights = (v) => { const n = Math.max(1, Math.round(v.near * LIGHTS)); return '<div class="gnbar">' + Array.from({ length: LIGHTS }, (_, i) => "<i" + (i < n ? ' class="on"' : "") + "></i>").join("") + "</div>"; };
  const TOP = { think: ["المصباح السحري", (v) => (v.g === 1 ? "فكّري في شخصية… وأنا هعرفها!" : v.g === 0 ? "فكّر في شخصية… وأنا هعرفها!" : "فكّروا في شخصية… وأنا هعرفها!")], who: ["غلبتوا الجنية!", () => "كانت مين الشخصية دي؟"], sure: ["كانت", (v) => v.name + "؟"], fam: ["", (v) => v.name + "… حد من العيلة أو صاحبنا؟"] };
  function card(v) {
    const c = el.querySelector(".gncard"), over = v.ask, l = over ? BTN.over() : BTN[v.st] ? BTN[v.st](v) : [], btn = '<div class="gnb">' + l.map(([k, t, cl]) => '<button data-nodbl="1" data-k="' + k + '" class="' + cl + '">' + esc(t) + "</button>").join("") + "</div>";
    if (v.name && (v.st === "guess" || over)) {   // the picture
      const k = "p" + v.name, was = c.querySelector(".gnpic"); if (!was || was.dataset.k !== k) { c.innerHTML = '<div class="gnpic" data-k="' + esc(k) + '"><div class="gnfr">' + WHO + '</div><div class="gnname"></div></div>' + btn; c.querySelector(".gnname").textContent = v.name; const f = c.querySelector(".gnfr"); void f.offsetWidth; f.classList.add("in");
        if (v.pic) { const i = new W.Image(); i.alt = ""; i.onload = () => { S.pics++; const r = i.naturalWidth / i.naturalHeight; f.classList.toggle("fit", r > 1.55 || r < .5); f.appendChild(i); void i.offsetWidth; f.classList.add("has"); }; i.onerror = () => { S.nopic++; }; i.src = v.pic; } }
      else { c.querySelector(".gnb").outerHTML = btn; } return;
    }
    const t = v.st === "ask" ? ["سؤال " + v.n, () => v.q] : TOP[v.st] || ["", () => v.name], q = t[1](v); c.innerHTML = '<div class="gnq new' + (q.length > 42 ? " long" : "") + '"><small></small><b></b>' + (v.st === "ask" ? lights(v) : "") + "</div>" + btn; c.querySelector("small").textContent = t[0]; c.querySelector("b").textContent = q;
  }
  function show(v) {
    if (!v) { if (V) sink(); return; } make(); const first = !V, k = JSON.stringify(v); V = v; if (first) rise(); if (k === key) return; key = k; card(v); bk.classList.toggle("think", v.st === "ask" || v.st === "who"); if (first) return;
    try { if (v.st === "guess") { el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); W.Face.set("surprised", 1600); } else if (v.st === "won") { W.Face.set("joy", 3500); W.Fx && W.Fx.play("confetti", { tool: true, why: "game" }); } else if (v.st === "who") W.Face.set("sad", 2200); else if (v.st === "ask") W.Face.look && W.Face.look(.55, .1, 900); } catch (e) { oops(e); }
  }
  W.FaridaGenieView = { show, S, get on() { return !!V; }, get view() { return V; } };
})(typeof window === "undefined" ? globalThis : window);
