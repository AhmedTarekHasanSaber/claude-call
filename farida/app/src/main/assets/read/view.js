// The reading game's card (game-read.js, build 101): one letter, one word or one number, big in the middle, under her small eyes that look down at it; three of them side by side when the finger answers;
// ten small marks and the star at their end. Nothing else to read is on the screen. What is seen is only what the game says now (show(v)); null = her face again.
//   v = {st, key (another card), cards: [{id, k: w|l|n|e|me, t, pic, n}], hit, bad, pic, lit, dots, ten: [{e, on}], star: {n, lost, big} | null}
// Letters: read/naskh-700.woff2 (Noto Naskh Arabic, the shapes of the school books), read/andika-700.woff2 (Andika: made for those who learn to read; a and g as they are written by hand), both SIL OFL;
// the things' pictures: Fluent Emoji (MIT); read/CREDITS.txt. Only transforms and opacity move, and nothing at all while nothing happens.
(function (W) {
  "use strict";
  const D = W.document; if (!D || !D.createElement) return;
  const EAR = "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm20,128a4.21,4.21,0,0,0,1.33-.22,8,8,0,0,1,5.34,15.08A20,20,0,0,1,128,148c0-8.85,4.77-15.23,9-20.87,3.77-5,7-9.38,7-15.13a16,16,0,0,0-32,0,8,8,0,0,1-16,0,32,32,0,0,1,64,0c0,11.07-5.66,18.63-10.2,24.71-3.6,4.81-5.8,7.93-5.8,11.29A4,4,0,0,0,148,152Zm36-32a8,8,0,0,1-8-8,48,48,0,0,0-96,0c0,11.9,6.71,20.5,13.82,29.6,7,8.92,14.18,18.15,14.18,30.4a20,20,0,0,0,34,14.29,8,8,0,1,1,11.19,11.42A36,36,0,0,1,92,172c0-6.74-5-13.14-10.79-20.55C73.54,141.63,64,129.41,64,112a64,64,0,0,1,128,0A8,8,0,0,1,184,120Z",   // (Phosphor «ear», fill)
    STAR = "M234.29,114.85l-45,38.83L203,211.75a16.4,16.4,0,0,1-24.5,17.82L128,198.49,77.47,229.57A16.4,16.4,0,0,1,53,211.75l13.76-58.07-45-38.83A16.46,16.46,0,0,1,31.08,86l59-4.76,22.76-55.08a16.36,16.36,0,0,1,30.27,0l22.75,55.08,59,4.76a16.46,16.46,0,0,1,9.37,28.86Z";   // (Phosphor «star», fill)
  const E = "cubic-bezier(.22,1,.36,1)", CSS = `
@font-face{font-family:FaridaNaskh;src:url(read/naskh-700.woff2) format("woff2");font-weight:700}
@font-face{font-family:FaridaAndika;src:url(read/andika-700.woff2) format("woff2");font-weight:700}
body.face.reading #faceBox{transform:translate(var(--rx,33vw),var(--ry,-5vh)) scale(var(--rs,.34))!important}
body.face.reading .chip,body.face.reading #gamebar,body.face.reading #status,body.face.reading #faceBoard,body:not(.face) #gamebar{opacity:0!important;pointer-events:none!important}
body.face.reading #note{bottom:.6vh;max-width:64vw}
#rd{position:fixed;inset:0;z-index:6;pointer-events:none;opacity:0;transition:opacity .32s;direction:rtl;-webkit-user-select:none;user-select:none}
#rd.on{opacity:1}
body:not(.face) #rd,body.asleep #rd{opacity:0!important}
body:not(.face) #rd *,body.asleep #rd *{pointer-events:none!important}
.rdrow{position:absolute;left:0;right:0;top:22vh;height:56vh;display:flex;align-items:center;justify-content:center;gap:3vw}
.rdc{position:relative;box-sizing:border-box;height:54vh;width:54vh;border-radius:6vh;background:#fff4dc;color:#1c2a52;box-shadow:0 1.6vh 5vh rgba(0,0,0,.45),inset 0 -1vh 0 #f0dcb4;transform:scale(.72);opacity:0;transition:transform .42s ${E},opacity .26s,box-shadow .3s;touch-action:none;overflow:hidden}
.rdc.in{transform:none;opacity:1}
.rdc.press{transform:scale(.95)}
.rdc.no{opacity:.32;transform:scale(.88)}
.rdc.yes{box-shadow:0 1.6vh 5vh rgba(0,0,0,.45),inset 0 -1vh 0 #f0dcb4,0 0 0 1.3vh #ffd65c}
.rdc.wob{animation:rdwob .42s ${E}}
.rdone .rdc,.rdthree .rdc{pointer-events:auto}
.rdt{position:absolute;left:0;top:0;width:100%;height:100%;transition:transform .42s ${E};transform-origin:50% 50%}
.rdt span{position:absolute;left:50%;top:50%;white-space:nowrap;line-height:0;font-family:FaridaNaskh,"Noto Naskh Arabic",serif;font-weight:700;direction:rtl}
.rdc.e .rdt span{font-family:FaridaAndika,Andika,sans-serif;direction:ltr}
.rdt b{font-weight:700;color:#e0702a}
.rdp{position:absolute;top:50%;width:24vh;height:24vh;margin-top:-12.5vh;transform:scale(.2);opacity:0;transition:transform .5s cubic-bezier(.22,1.5,.36,1),opacity .2s}
.rdp svg{width:100%;height:100%;display:block}
.rdc.pic .rdp{transform:none;opacity:1}
.rdd{position:absolute;left:50%;width:41vh;margin-left:-20.5vh;bottom:3.6vh;display:flex;flex-wrap:wrap;justify-content:center;gap:.8vh 1vh;direction:rtl;opacity:0;transform:translateY(2vh);transition:transform .42s ${E},opacity .26s}
.rdd svg{width:7.2vh;height:7.2vh;flex:none} .rdc.dots .rdd{opacity:1;transform:none}
.rdbar{position:absolute;left:50%;bottom:7vh;transform:translateX(-50%);display:flex;align-items:center;gap:2.6vh}
.rdear{width:5.4vh;height:5.4vh;fill:#35504e;transition:fill .2s} .rdear.on{fill:#3cf2e6}
.rdten{display:flex;gap:1.5vh}
.rdten i{display:block;width:3.4vh;height:3.4vh;border-radius:50%;box-shadow:inset 0 0 0 .45vh rgba(60,242,230,.5);transition:background .3s,transform .42s cubic-bezier(.22,1.6,.36,1)}
.rdten i.e{box-shadow:inset 0 0 0 .45vh rgba(186,160,255,.6)}
.rdten i.on{background:#3cf2e6;transform:scale(1.14)} .rdten i.e.on{background:#baa0ff}
.rdstar{position:relative;width:8.4vh;height:8.4vh;margin-right:.6vh}
.rdstar svg{position:absolute;left:0;top:0;width:100%;height:100%;fill:#ffd65c;transition:opacity .4s,transform .5s cubic-bezier(.22,1.6,.36,1)}
.rdstar .rdfly{opacity:0;transition:none} .rdfly.lost{animation:rdlost 1.1s cubic-bezier(.4,0,.6,1)}
.rdbig{position:absolute;left:50%;top:48vh;width:46vh;height:46vh;margin:-23vh 0 0 -23vh;opacity:0;transform:scale(.18);transition:transform .7s cubic-bezier(.22,1.5,.36,1),opacity .25s}
.rdbig svg{width:100%;height:100%;fill:#ffd65c;filter:drop-shadow(0 0 5vh rgba(255,214,92,.55))}
.rdbig.on{opacity:1;transform:none} .rdbig.on svg{animation:rdglow 1.9s ease-in-out 3}
@keyframes rdwob{30%{transform:scale(1.04) rotate(-1.6deg)}65%{transform:scale(1.02) rotate(1.4deg)}}
@keyframes rdlost{0%{opacity:1;transform:none}25%{opacity:1;transform:translate(-3vh,-6vh) scale(1.5) rotate(-24deg)}100%{opacity:0;transform:translate(-34vh,-78vh) scale(.5) rotate(-260deg)}}
@keyframes rdglow{50%{transform:scale(1.05) rotate(4deg)}}`;
  const COUNT = ["red-apple", "duck", "butterfly", "fish", "lemon", "rose"], S = { shown: 0, cards: 0 };
  let el = null, V = null, key = "", starLost = 0, starN = -1, down = -1;
  const pic = (k) => { const B = W.FaridaReadBook, b = B && B.pics && (B.pics[k] || (k === "heart" && B.pics["red-heart"])); return b ? '<svg viewBox="0 0 32 32" aria-hidden="true">' + b + "</svg>" : ""; }, svg = (d, c) => '<svg class="' + (c || "") + '" viewBox="0 0 256 256" aria-hidden="true"><path d="' + d + '"/></svg>', esc = (t) => String(t).replace(/[<>&]/g, "");
  const countable = (n) => { const B = (W.FaridaReadBook || {}).pics || {}, l = COUNT.filter((k) => B[k]).concat(Object.keys(B)); return l[n % Math.max(1, Math.min(6, l.length))]; };
  function make() {
    if (el) return; const st = D.createElement("style"); st.textContent = CSS; D.head.appendChild(st); el = D.createElement("div"); el.id = "rd"; el.setAttribute("aria-hidden", "true");
    el.innerHTML = '<div class="rdrow"></div><div class="rdbig">' + svg(STAR) + '</div><div class="rdbar">' + svg(EAR, "rdear") + '<div class="rdten">' + "<i></i>".repeat(10) + '</div><div class="rdstar">' + svg(STAR) + svg(STAR, "rdfly") + "</div></div>"; D.body.appendChild(el);
    const row = el.querySelector(".rdrow"), at = (e) => { const c = e.target && e.target.closest ? e.target.closest(".rdc") : null; return c ? [...row.children].indexOf(c) : -1; }, press = (i) => { [...row.children].forEach((c, k) => c.classList.toggle("press", k === i)); };
    // a finger on a card is the game's alone (neither her two taps nor a stroke of her glass); it counts when it goes up on the card it went down on, and two fingers at once are none
    row.addEventListener("pointerdown", (e) => { const i = at(e); if (i < 0) return; e.stopPropagation(); if (e.isPrimary === false) { down = -1; press(-1); return; } down = i; press(i); });
    row.addEventListener("pointerup", (e) => { const i = at(e), d = down; down = -1; press(-1); if (i < 0 || i !== d) return; e.stopPropagation(); let r = ""; try { r = W.FaridaRead ? W.FaridaRead.tap(i) : ""; } catch (x) { W.FaridaDiag && W.FaridaDiag.add && W.FaridaDiag.add("reading tap", x); } if (r === "one") { const c = row.children[i]; c.classList.remove("wob"); void c.offsetWidth; c.classList.add("wob"); try { W.FaridaSfx && W.FaridaSfx.play && W.FaridaSfx.play("pop", { vol: .5 }); } catch (x) {} } });
    row.addEventListener("pointercancel", () => { down = -1; press(-1); }); row.addEventListener("click", (e) => { if (at(e) >= 0) e.stopPropagation(); });
  }
  /** her eyes: small, over the card, wherever they are drawn now */
  function eyes() { let m = null; try { m = W.Face && W.Face.metrics ? W.Face.metrics() : null; } catch (e) {} const H = W.innerHeight || 800, w = W.innerWidth || 1280, s = .34, st = D.body.style; if (!m) return; st.setProperty("--rs", s); st.setProperty("--rx", (w / 2 - m.cx * s).toFixed(1) + "px"); st.setProperty("--ry", (H * .112 - m.cy * s).toFixed(1) + "px"); }
  let cx = null; const FACE = { e: "FaridaAndika,Andika,sans-serif" };
  /** where the ink of these letters is, for letters of 100 px: its width, how far its middle is from the middle of the line, both ways (a letter hangs under the line or stands on it: on the card it is
   *  always in the middle) */
  function ink(t, k) {
    if (!cx) cx = D.createElement("canvas").getContext("2d"); cx.font = "700 100px " + (FACE[k] || 'FaridaNaskh,"Noto Naskh Arabic",serif'); cx.textAlign = "center"; cx.textBaseline = "alphabetic"; try { cx.direction = k === "e" ? "ltr" : "rtl"; } catch (e) {}
    const m = cx.measureText(t), l = m.actualBoundingBoxLeft || 0, r = m.actualBoundingBoxRight || 0, a = m.actualBoundingBoxAscent || 0, d = m.actualBoundingBoxDescent || 0, A = m.fontBoundingBoxAscent || 107, B1 = m.fontBoundingBoxDescent || 63;
    return { w: l + r, h: a + d, x: (r - l) / 2, y: (A - B1) / 2 - (a - d) / 2 };   // y: how far under the middle of its line box the middle of the ink is
  }
  const SIZE = { l: 36, n: 38, e: 37, w: 31, me: 31 };
  /** as big as it can be in its card: a word of two letters and one of six; a card of one word is as wide as its word needs */
  function fit(c, k, three, t, most) {
    const H = (W.innerHeight || 800) / 100, w = (W.innerWidth || 1280) / 100, sp = c.querySelector(".rdt span"), i = ink(t, k), long = k === "w" || k === "me", room = three ? 41 * H - 7 * H : (long ? 76 * w : 54 * H) - 12 * H, tall = three ? 31 * H : 41 * H;
    const px = Math.min(most || 1e9, SIZE[k] * H * (three ? .78 : 1), room / i.w * 100, tall / i.h * 100), z = px / 100; sp.style.fontSize = px.toFixed(1) + "px"; sp.style.transform = "translate(calc(-50% - " + (i.x * z).toFixed(1) + "px)," + (-i.y * z).toFixed(1) + "px)";
    if (three) { c.style.width = c.style.height = (41 * H).toFixed(1) + "px"; } else if (long) c.style.width = Math.max(66 * H, i.w * z + 14 * H).toFixed(1) + "px"; c._ink = i.w * z; return px;
  }
  const word = (c, lit) => { const t = esc(c.t); if (!lit || !(c.k === "w" || c.k === "me")) return t; const m = /^(?:.[\u064B-\u0652\u0670]*)/u.exec(t); return m ? "<b>" + m[0] + "</b>" + t.slice(m[0].length) : t; };
  function cards(v) {
    const row = el.querySelector(".rdrow"), three = v.cards.length > 1; row.className = "rdrow " + (three ? "rdthree" : "rdone"); row.innerHTML = "";
    v.cards.forEach((c, i) => { const d = D.createElement("div"); d.className = "rdc " + c.k; d.setAttribute("data-nodbl", "1"); d.innerHTML = '<div class="rdp"></div><div class="rdt"><span>' + word(c, v.lit) + '</span></div><div class="rdd"></div>'; row.appendChild(d); S.cards++; setTimeout(() => d.classList.add("in"), 30 + i * 90); });
    const all = [...row.children], px = all.map((d, i) => fit(d, v.cards[i].k, three, v.cards[i].t)); if (three) all.forEach((d, i) => fit(d, v.cards[i].k, three, v.cards[i].t, Math.min(...px)));   // (three of one size: how big it is tells nothing)
    try { if (W.Face && W.Face.set && v.st === "ask") W.Face.set("curious", 2600); } catch (e) {}
  }
  function show(v) {
    if (!v) { if (!el || !V) return; V = null; key = ""; starN = -1; el.classList.remove("on"); D.body.classList.remove("reading"); el.querySelector(".rdbig").classList.remove("on"); setTimeout(() => { if (!V) el.querySelector(".rdrow").innerHTML = ""; }, 400); return; }
    make(); if (!V) { S.shown++; starLost = v.star ? v.star.lost : 0; eyes(); D.body.classList.add("reading"); void el.offsetWidth; el.classList.add("on"); } V = v;
    const k = v.key + "|" + v.cards.map((c) => c.id).join(); if (k !== key) { key = k; cards(v); }
    const row = el.querySelector(".rdrow"), three = v.cards.length > 1, H = (W.innerHeight || 800) / 100; [...row.children].forEach((d, i) => {
      const c = v.cards[i], hit = v.hit === c.id, picked = hit && v.pic; d.classList.toggle("yes", hit && v.st !== "ask"); d.classList.toggle("no", three && v.st !== "ask" && !hit);
      const t = d.querySelector(".rdt"), sp = t.firstChild, w0 = word(c, v.lit); if (sp.innerHTML !== w0) sp.innerHTML = w0;
      const p = d.querySelector(".rdp"), on = !!((picked || v.pic === 2) && c.pic && !three); if (on && !p.firstChild) p.innerHTML = pic(c.pic); d.classList.toggle("pic", on);
      // the thing comes in at the left, the letters make room for it: the card stays as it is
      if (!three) { const w = d.offsetWidth, a = 24 * H, gap = 5 * H, z = Math.min(1, (w - a - 3 * gap) / Math.max(1, d._ink)); if (on) { p.style.left = (gap * 1.1).toFixed(1) + "px"; t.style.transform = "translateX(" + ((a + gap) / 2).toFixed(1) + "px) scale(" + z.toFixed(3) + ")"; } else t.style.transform = v.dots && c.k === "n" ? "translateY(" + (-(c.n > 5 ? 11 : 7) * H).toFixed(1) + "px) scale(" + (c.n > 5 ? .62 : .76) + ")" : ""; }
      const ds = d.querySelector(".rdd"), many = v.dots && c.k === "n" && c.n && c.n <= 10 && !three; if (many && !ds.firstChild) ds.innerHTML = pic(countable(c.n)).repeat(c.n); d.classList.toggle("dots", !!many);
    });
    el.querySelectorAll(".rdten i").forEach((x, i) => { const q = v.ten[i] || {}; x.className = (q.e ? "e" : "") + (q.on ? " on" : ""); });
    const star = el.querySelector(".rdstar"), s = star.firstChild; star.style.display = v.star ? "" : "none"; if (v.star) {
      if (v.star.lost !== starLost) { starLost = v.star.lost; const f = star.querySelector(".rdfly"); f.classList.remove("lost"); void f.getBoundingClientRect(); f.classList.add("lost"); starN = -1; }
      if (starN !== v.star.n) { starN = v.star.n; s.style.opacity = (.2 + .08 * Math.min(10, starN)).toFixed(2); s.style.transform = "scale(" + (.8 + .035 * Math.min(10, starN)).toFixed(3) + ")"; } if (v.star.big) s.style.opacity = "0";
    }
    el.querySelector(".rdbig").classList.toggle("on", !!(v.star && v.star.big));
    try { if (W.Face && W.Face.look) W.Face.look(three && v.hit && v.st !== "ask" ? (v.cards.findIndex((c) => c.id === v.hit) - 1) * -.8 : 0, .9, 20000); } catch (e) {}
  }
  const ear = (on) => { if (el) el.querySelector(".rdear").classList.toggle("on", !!on); };
  /** the two fonts are read a while after she is up: the first card has its letters at once */
  const fonts = () => { try { if (D.fonts && D.fonts.load) { D.fonts.load('700 40px FaridaNaskh', "بابا"); D.fonts.load('700 40px FaridaAndika', "Aa"); } } catch (e) {} };
  setTimeout(() => { make(); fonts(); }, 9000); W.addEventListener("resize", () => { if (V) { eyes(); key = ""; show(V); } });
  W.FaridaReadView = { show, ear, S, fonts, ink, pic: (k) => !!pic(k), get on() { return !!V; }, get view() { return V; } };
})(typeof window === "undefined" ? globalThis : window);
