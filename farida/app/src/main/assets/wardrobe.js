// wardrobe.js: what «فريدة» wears (build 128; he said Dec 26 «بتلبس جرافته بالغلط واحنا فالبيت او حتي بره البيت لكن مش فالشغل … المفروض تلبس اكسسوارات و تغير
// شكلها حسب الموقف و المكان و اللي بتكلمه و تبقي متجدده علي طول مع الحفاظ علي شخصيتها الرئيسيه»). It took the place of tie.js (build 10), where «away from home»
// was «at work». A tie is worn at WORK only (office.js `kind()`), never at home, never outside.
//  · pick(now's situation) = the place (home / work / out), who is in front (a girl, a boy, him, family, a guest), the weather, the hour, a birthday, a game
//    → a set of things that fit → the one worn longest ago, in its next colours: hardly ever the same look twice in a week
//  · her eyes, their colour and their place are never touched: that is her. With nobody in front for five minutes she takes it off
//  · drawn once for each thing on a small canvas of its own, then only copied with every frame of her face (face.js `paint`), so it moves with her and costs nothing
//  · no sound. Off while one of her moves, a game's face, the police cap or a meeting has her face
//  · by voice, on the tablet itself (talk.js lookAsked): «البسي حاجة تانية»، «البسي طاقية»، «اقلعي اللي إنتي لابساه»، «إحنا مش في الشغل»
(function (W) {
  "use strict";
  const KEY = "wardrobe", MIN = 60000, PI = Math.PI;
  const CFG = { keep: 40 * MIN, gap: 3 * MIN, alone: 5 * MIN, bare: 120 * MIN, asked: 60 * MIN, settle: 1500 };
  const P = W.FaridaPlug && !W.FaridaPlug.stub ? W.FaridaPlug : null;
  const now = () => { try { return P && P.now ? +P.now() : Date.now(); } catch (e) { return Date.now(); } };
  const err = (e, w) => { try { P && P.err && P.err(e, "wardrobe " + (w || "")); } catch (x) { /* fine */ } };

  // ---------------------------------------------------------------- the things. Units: 1 = 1 % of the screen's height; 0, 0 = between her eyes (each eye ±23.7, 16 wide and 20.8 high to
  // each side of its middle, so the tops of her eyes are at -21, her neck begins at 25, the edge of the screen is at -47 and 53)
  let c = null;   // the canvas being drawn on
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t)), L = (x, t) => mix(x, [255, 255, 255], t), D = (x, t) => mix(x, [14, 18, 34], t), css = (x, a) => (a == null ? "rgb(" + x + ")" : "rgba(" + x + "," + a + ")");
  const down = (y0, y1, a, b) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, css(a)); g.addColorStop(1, css(b)); return g; };
  const ball = (x, y, r, a) => { const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .05, x, y, r * 1.15); g.addColorStop(0, css(L(a, .5))); g.addColorStop(.6, css(a)); g.addColorStop(1, css(D(a, .3))); return g; };
  const path = (d, fill, line, w) => { const p = new Path2D(d); if (fill) { c.fillStyle = fill; c.fill(p); } if (line) { c.strokeStyle = line; c.lineWidth = w || .8; c.lineJoin = c.lineCap = "round"; c.stroke(p); } return p; };
  const dot = (x, y, r, a) => { c.beginPath(); c.arc(x, y, r, 0, 2 * PI); c.fillStyle = ball(x, y, r, a); c.fill(); };
  const oval = (x, y, rx, ry, fill, rot) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot || 0, 0, 2 * PI); c.fillStyle = fill; c.fill(); };
  const at = (x, y, rot, s, fn) => { c.save(); c.translate(x, y); if (rot) c.rotate(rot); if (s !== 1) Array.isArray(s) ? c.scale(s[0], s[1]) : c.scale(s, s); fn(); c.restore(); };
  const inside = (d, fn) => { c.save(); c.clip(new Path2D(d)); fn(); c.restore(); };
  const RED = [226, 74, 84], PINK = [255, 122, 172], GOLD = [250, 196, 70], MINT = [84, 206, 160], SKY = [92, 172, 246], NAVY = [54, 74, 140], VIOLET = [150, 116, 240], ORANGE = [250, 144, 70], CREAM = [252, 238, 212], TEAL = [38, 170, 164], STRAW = [236, 200, 128], WINE = [150, 46, 84], GREY = [142, 152, 178], WHITE = [246, 248, 255], INK = [36, 40, 60];
  const flower = (x, y, r, a, b, n) => { for (let i = 0; i < (n || 6); i++) at(x, y, i * 2 * PI / (n || 6), 1, () => oval(0, -r * .62, r * .36, r * .5, ball(0, -r * .62, r * .6, a))); dot(x, y, r * .3, b); };
  const leaf = (x, y, r, rot) => at(x, y, rot, 1, () => path(`M0 0Q${r * .5} ${-r * .55} ${r} 0Q${r * .5} ${r * .55} 0 0Z`, down(-r * .4, r * .4, L([70, 180, 110], .2), [50, 146, 92])));
  /** name: { t: what she calls it, c: its colours [[a, b], …], draw(a, b), sides: over her ears } */
  const ITEMS = {
    tie: { t: "كرافتة", c: [[TEAL, CREAM], [NAVY, SKY], [WINE, GOLD], [VIOLET, WHITE]], draw(a, b) {
      const body = "M-3.4 31.5L3.4 31.5L7.2 46L0 51.5L-7.2 46Z"; path(body, down(31, 52, L(a, .12), D(a, .25))); inside(body, () => { for (let i = 0; i < 4; i++) path(`M-9 ${36 + i * 5.4}L9 ${30.4 + i * 5.4}`, null, css(b, .8), 1.5); });
      path("M-5 24.6Q0 26 5 24.6L3.6 32Q0 33.2 -3.6 32Z", down(24, 33, L(a, .28), a), css(D(a, .35), .5), .4); } },
    bowtie: { t: "بابيون", c: [[RED, WHITE], [NAVY, GOLD], [VIOLET, CREAM], [INK, WHITE]], draw(a, b) { for (const s of [-1, 1]) at(0, 32, 0, [s, 1], () => { const d = "M1 0Q8 -8.4 16.4 -6.6Q18.4 0 16.4 6.6Q8 8.4 1 0Z"; path(d, down(-8, 8, L(a, .2), D(a, .2))); inside(d, () => { for (const [x, y] of [[8, -3], [13, -2.6], [10.6, 1.4], [15, 2.4], [7, 3.4]]) oval(x, y, .9, .9, css(b, .85)); }); }); path("M-3 28.6Q0 27.6 3 28.6L3 35.4Q0 36.4 -3 35.4Z", down(28, 36, L(a, .35), a)); } },
    badge: { t: "كارنيه الشغل", c: [[NAVY, SKY], [TEAL, GOLD], [WINE, CREAM]], draw(a, b) {   // Dec 30 night (his ticket #14): her name on it, and the work's own name and logo from «أماكني» (the house's, never in git)
      path("M-12 24.6L-1.6 35.4M12 24.6L1.6 35.4", null, css(a), 2); const card = "M-10 36.4Q-10 35 -8.6 35H8.6Q10 35 10 36.4V51.8Q10 53.2 8.6 53.2H-8.6Q-10 53.2 -10 51.8Z";
      path(card, down(35, 53.4, WHITE, [208, 216, 232])); inside(card, () => path("M-10 35H10V40.4H-10Z", css(a)));
      const say = (t, y, max, size, col, bold) => { if (!t || !c.fillText) return; inside(card, () => { c.scale(.1, .1); let f = size * 10; const F = () => { c.font = (bold ? "bold " : "") + Math.round(f) + "px sans-serif"; }; F();   // (drawn ten times bigger, then scaled down: a WebView's smallest font never swells it)
        while (f > 12 && c.measureText && c.measureText(t).width > max * 10) { f -= 2; F(); } c.fillStyle = col; c.textAlign = "center"; c.textBaseline = "middle"; try { c.direction = "rtl"; } catch (e) { /* old WebView */ } c.fillText(t, 0, y * 10); }); };
      const L0 = BADGE.logo; if (L0 && L0.width) { const r = Math.min(7.4 / L0.width, 6.6 / L0.height), w = L0.width * r, h = L0.height * r; path("M-4.6 40.9H4.6V48.1H-4.6Z", css(WHITE)); try { c.drawImage(L0, -w / 2, 44.5 - h / 2, w, h); } catch (e) { /* not drawable yet */ } }
      else for (const s of [-1, 1]) oval(s * 2.2, 44.2, 1.4, 1.9, css([42, 196, 188]));
      say(BADGE.name, 37.7, 18, 2.6, css(WHITE), true); say("فريدة", 50.6, 18, 3.2, css(D(a, .2)), true); if (!BADGE.name) path("M-4.4 37.7H4.4", null, css(b), 1.2); } },
    pearls: { t: "عقد لؤلؤ", c: [[CREAM, GOLD], [WHITE, SKY], [[255, 214, 226], PINK]], draw(a, b) { for (let i = -7; i <= 7; i++) { const x = i * 3.7; dot(x, 38 - x * x * .0165, 2.05, a); } dot(0, 42.6, 2.9, b); } },
    scarf: { t: "كوفية", c: [[RED, WHITE], [SKY, CREAM], [ORANGE, NAVY], [VIOLET, PINK], [MINT, WHITE]], draw(a, b) {
      const tail = "M8 33L18.6 31.6L22 49.6L11.4 51.4Z"; path(tail, down(31, 52, a, D(a, .2))); inside(tail, () => { for (const y of [38, 45]) path(`M6 ${y + 1.6}L24 ${y - 1}`, null, css(b), 2.2); }); for (let i = 0; i < 5; i++) path(`M${12.3 + i * 2.3} ${51 - i * .4}l.3 2.4`, null, css(a), .9);
      const d = "M-30 24.8Q0 34.6 30 24.8Q32.6 28.6 29.4 32.4Q0 42.4 -29.4 32.4Q-32.6 28.6 -30 24.8Z"; path(d, down(24, 40, L(a, .2), D(a, .15))); inside(d, () => { for (const x of [-24, -14, -4, 6, 16, 26]) path(`M${x} 22L${x - 3} 42`, null, css(b, .9), 2.2); }); path("M-29 27Q0 36 29 27", null, css(L(a, .5), .5), .7); } },
    beanie: { t: "طاقية صوف", c: [[RED, WHITE], [NAVY, ORANGE], [MINT, CREAM], [VIOLET, GOLD]], draw(a, b) { const d = "M-27 -21Q-27 -41 0 -41.4Q27 -41 27 -21Z"; path(d, down(-42, -20, L(a, .22), D(a, .1))); inside(d, () => { for (let x = -24; x <= 24; x += 6) path(`M${x} -20Q${x * .8} -34 ${x * .2} -42`, null, css(D(a, .35), .35), .9); path("M-28 -31.6Q0 -36.6 28 -31.6", null, css(b), 2.6); });
      path("M-29.4 -25.4Q0 -30 29.4 -25.4Q31 -25 30.6 -22.6L30 -19.4Q29.6 -17.6 27.6 -18Q0 -22 -27.6 -18Q-29.6 -17.6 -30 -19.4L-30.6 -22.6Q-31 -25 -29.4 -25.4Z", down(-29, -18, L(b, .2), D(b, .12))); for (let i = 0; i < 9; i++) dot(Math.cos(i * .7) * 2.4, -42 + Math.sin(i * .7) * 1.9, 2.2, b); } },
    muffs: { t: "مدفية ودان", sides: 1, c: [[PINK, WHITE], [SKY, WHITE], [ORANGE, CREAM]], draw(a, b) { path("M-44 -6Q-42 -40 0 -41Q42 -40 44 -6", null, css(D(a, .25)), 3.2); path("M-43.4 -8Q-41 -39 0 -40Q41 -39 43.4 -8", null, css(L(a, .4), .7), 1); for (const s of [-1, 1]) { for (let i = 0; i < 11; i++) dot(s * 45.6 + Math.cos(i * .571) * 3.6, 1 + Math.sin(i * .571) * 7, 3.3, b); oval(s * 45.6, 1, 4.6, 8, css(L(b, .4))); } } },
    phones: { t: "سماعات", sides: 1, c: [[INK, TEAL], [VIOLET, GOLD], [WHITE, PINK], [RED, CREAM]], draw(a, b) { path("M-45 -6Q-43 -41.4 0 -42Q43 -41.4 45 -6", null, down(-42, -4, L(a, .3), a), 4.2); path("M-20 -39.6Q0 -42.6 20 -39.6", null, css(b), 1.4); for (const s of [-1, 1]) at(s * 45.4, 1, 0, [s, 1], () => { path("M-4.4 -9.6Q-5.6 -10.6 -3.4 -11.4H1Q6 -9 6 0Q6 9 1 11.4H-3.4Q-5.6 10.6 -4.4 9.6Z", down(-12, 12, L(a, .28), D(a, .2))); oval(2.4, 0, 1.6, 5.2, css(b)); }); } },
    cap: { t: "كاب", c: [[SKY, WHITE], [RED, NAVY], [MINT, INK], [INK, ORANGE]], draw(a, b) { at(0, -.4, -.07, 1, () => { const d = "M-25 -21.4Q-24 -39.6 -1 -40Q23 -39.6 25 -21.4Q0 -26.4 -25 -21.4Z"; path(d, down(-40, -20, L(a, .25), a)); inside(d, () => { path("M0 -41Q-9 -32 -9 -20M0 -41Q9 -32 9 -20", null, css(D(a, .35), .5), .7); }); oval(0, -40.2, 2.2, 1.3, css(b)); at(0, -31.4, 0, 1, () => { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 2 : 4.4, q = -PI / 2 + i * PI / 5; c.lineTo(Math.cos(q) * r, Math.sin(q) * r); } c.closePath(); c.fillStyle = css(b); c.fill(); });
      path("M-26 -22.4Q0 -28 26 -22.4Q41 -20.6 44.6 -16.4Q42 -14.4 34 -16Q6 -21.6 -25.4 -18.4Q-27.6 -20.4 -26 -22.4Z", down(-27, -14, L(b, .1), D(b, .3))); }); } },
    straw: { t: "برنيطة قش", c: [[STRAW, RED], [STRAW, TEAL], [[246, 222, 170], VIOLET]], draw(a, b) { oval(0, -21.6, 43, 6, down(-28, -15, L(a, .15), D(a, .28))); const d = "M-23 -22.6Q-22 -40.8 0 -41.4Q22 -40.8 23 -22.6Q0 -17.4 -23 -22.6Z"; path(d, down(-42, -19, L(a, .35), D(a, .1))); inside(d, () => { for (let y = -39; y < -18; y += 3) path(`M-25 ${y + 2}Q0 ${y - 1.6} 25 ${y + 2}`, null, css(D(a, .4), .28), .6); path("M-25 -26.4Q0 -21 25 -26.4", null, css(b), 4.6); }); flower(18, -25, 5.4, WHITE, GOLD, 7); } },
    shades: { t: "نضارة شمس مرفوعة فوق", c: [[INK, SKY], [RED, ORANGE], [GOLD, VIOLET]], draw(a, b) { at(0, -30.6, -.05, 1, () => { path("M-6 -1.4Q0 -4 6 -1.4", null, css(a), 2.2); for (const s of [-1, 1]) at(s * 16, 0, 0, [s, 1], () => { const d = "M-10.6 -5.4Q0 -7.8 12 -6.2Q12.6 2.8 6 6.4Q-2 8.2 -7.8 4.2Q-10.8 .6 -10.6 -5.4Z"; path(d, down(-8, 8, D(b, .55), L(b, .1)), css(a), 2); inside(d, () => { path("M-9 6L1 -9M-4 8L6 -8", null, "rgba(255,255,255,.35)", 1.6); }); path("M12 -4.6L20 -1", null, css(a), 2); }); }); } },
    glasses: { t: "نضارة نظر", c: [[GOLD], [RED], [NAVY], [VIOLET]], draw(a) { path("M-7.6 -3Q0 -8 7.6 -3", null, css(a), 1.7); for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 24.4, 0, 19.2, 23.2, 0, 0, 2 * PI); c.strokeStyle = down(-24, 24, L(a, .4), D(a, .1)); c.lineWidth = 1.9; c.stroke(); path(`M${s * 43.4} -4L${s * 49.4} -7`, null, css(a), 1.8); } } },
    flower: { t: "وردة", c: [[PINK, GOLD], [WHITE, GOLD], [VIOLET, CREAM], [ORANGE, WINE], [RED, GOLD]], draw(a, b) { leaf(33, -19, 9, .5); leaf(31, -20, 9, 2.6); flower(33, -22.4, 9, a, b, 7); flower(23, -26.6, 4.6, L(a, .4), b, 5); } },
    bow: { t: "فيونكة", c: [[PINK, WHITE], [RED, WHITE], [VIOLET, GOLD], [MINT, CREAM]], draw(a, b) { at(27, -24.4, .3, 1, () => { for (const s of [-1, 1]) at(0, 0, 0, [s, 1], () => { path("M1 2Q5 7 4.4 13L8 10.6L11 12.4Q8.6 5 2 0Z", down(0, 13, a, D(a, .2))); const d = "M1 0Q7 -10.6 15.6 -8.4Q18 0 15.6 7Q7 7.6 1 0Z"; path(d, down(-10, 8, L(a, .28), D(a, .1))); inside(d, () => { for (const [x, y] of [[7, -3.6], [12, -5], [10, 1], [14, 2.6], [6, 1.6]]) oval(x, y, 1.05, 1.05, css(b, .9)); }); }); dot(0, 0, 3.4, a); }); } },
    crown: { t: "تاج", c: [[GOLD, PINK], [GOLD, SKY], [[220, 226, 244], VIOLET]], draw(a, b) { at(18, -21, .17, .8, () => { path("M-17 0L-20.4 -15L-11 -8L-7 -20L0 -10L7 -20L11 -8L20.4 -15L17 0Q0 5 -17 0Z", down(-20, 3, L(a, .5), D(a, .12)), css(D(a, .35)), .6); path("M-16.8 -3Q0 1.8 16.8 -3", null, css(L(a, .7)), 1.1); for (const [x, y] of [[-20.4, -16], [-7, -21.4], [7, -21.4], [20.4, -16]]) dot(x, y, 2.3, b); dot(0, -4.4, 2.6, b); dot(-9, -4, 1.7, L(b, .4)); dot(9, -4, 1.7, L(b, .4)); }); } },
    bunny: { t: "ودان أرنب", c: [[WHITE, PINK], [[214, 190, 160], PINK], [[190, 200, 224], [255, 190, 210]]], draw(a, b) { for (const s of [-1, 1]) at(s * 19, -20, s * .24, [s, 1], () => { path("M-6.4 2Q-9 -14 -1 -24.4Q3 -25 5.4 -18Q8.6 -8 6.4 2Q0 5 -6.4 2Z", down(-25, 3, L(a, .3), D(a, .08))); path("M-2.8 0Q-5 -11 -.4 -19.4Q3.6 -13 3 0Q0 1.6 -2.8 0Z", down(-20, 1, b, L(b, .35))); }); } },
    cat: { t: "ودان قطة", c: [[ORANGE, CREAM], [INK, PINK], [GREY, PINK], [WHITE, [255, 190, 210]]], draw(a, b) { for (const s of [-1, 1]) at(s * 28, -17, s * .16, [s, 1], () => { path("M-13 2Q-10 -14 -1.4 -21.4Q1.4 -22.4 3.6 -19Q11 -9 12 3Q0 -3.4 -13 2Z", down(-22, 3, L(a, .25), D(a, .08))); path("M-6.4 -3Q-4 -11 .6 -15.4Q6 -9 7 -2.4Q0 -5.4 -6.4 -3Z", css(b)); }); } },
    stars: { t: "قرون نجوم بتترعش", c: [[GOLD, PINK], [PINK, SKY], [MINT, GOLD]], draw(a, b) { path("M-22 -21Q0 -27.4 22 -21", null, css(b), 2.6); for (const s of [-1, 1]) { path(`M${s * 11} -24Q${s * 12} -31 ${s * 17} -36`, null, css(b), 1.3); at(s * 18, -38, s * .3, 1, () => { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 2.9 : 6.2, q = -PI / 2 + i * PI / 5; c.lineTo(Math.cos(q) * r, Math.sin(q) * r); } c.closePath(); c.fillStyle = ball(0, 0, 6.4, a); c.fill(); c.lineJoin = "round"; c.lineWidth = 1.4; c.strokeStyle = css(L(a, .3)); c.stroke(); }); } } },
    spin: { t: "طاقية بمروحة", c: [[RED, SKY], [VIOLET, GOLD], [MINT, ORANGE]], draw(a, b) { const d = "M-25 -21Q-24 -37 0 -37.4Q24 -37 25 -21Q0 -26 -25 -21Z"; path(d, css(a)); inside(d, () => { [[-26, -9, b], [-9, 9, GOLD], [9, 26, b]].forEach(([x, y, k]) => path(`M0 -39Q${x} -32 ${x} -18L${y} -18Q${y} -32 0 -39Z`, css(k))); c.fillStyle = down(-38, -20, [255, 255, 255], a); c.globalAlpha = .22; c.fillRect(-30, -40, 60, 24); }); path("M-26 -22Q0 -27.6 26 -22L25.6 -18.6Q0 -24 -25.6 -18.6Z", css(D(a, .15))); path("M0 -37V-41", null, css(GREY), 1.4); for (const s of [-1, 1]) at(0, -41.6, 0, [s, 1], () => path("M0 0Q6 -4.4 13 -1.4Q13 2 0 0Z", down(-4, 2, L(b, .4), b))); dot(0, -41.6, 1.6, GOLD); } },
    wreath: { t: "طوق ورد", c: [[PINK, WHITE], [VIOLET, GOLD], [ORANGE, CREAM]], draw(a, b) { for (let i = -4; i <= 4; i++) leaf(i * 8, -25.6 + i * i * .5, 6.4, (i % 2 ? -.6 : 2.5) + i * .1); for (let i = -4; i <= 4; i++) flower(i * 8, -26.4 + i * i * .52, i % 2 ? 4 : 5.6, i % 2 ? b : a, GOLD, 6); } },
    beret: { t: "بيريه", c: [[RED], [NAVY], [WINE], [MINT]], draw(a) { at(6, -1, .13, 1, () => { path("M-30 -23Q-36 -33 -14 -38Q14 -42.6 31 -33Q39 -27 27 -21.6Q0 -17 -30 -23Z", down(-41, -19, L(a, .28), D(a, .12))); path("M-1 -39Q0 -42.4 2.6 -42.6", null, css(D(a, .1)), 1.8); path("M-27 -22.8Q0 -17.8 26 -21.8", null, css(D(a, .4), .8), 1.6); path("M-22 -31Q-8 -37 10 -37", null, css(L(a, .7), .35), 1.6); }); } },
    party: { t: "طرطور حفلات", c: [[PINK, GOLD], [SKY, ORANGE], [VIOLET, MINT]], draw(a, b) { at(8, -20.6, .16, 1, () => { const d = "M-12 1Q0 4.6 12 1L0 -21.4Z"; path(d, down(-22, 3, L(a, .2), a)); inside(d, () => { for (let i = 0; i < 4; i++) path(`M-14 ${-1 - i * 6}L14 ${-7 - i * 6}`, null, css(b), 2.2); }); for (let i = 0; i < 8; i++) dot(Math.cos(i * .8) * 2, -21.4 + Math.sin(i * .8) * 2, 1.7, b); for (let i = -4; i <= 4; i++) dot(i * 2.9, 2.6 - i * i * .1, 1.6, WHITE); }); } },
    grad: { t: "طاقية المدرّسة", c: [[INK, GOLD], [NAVY, GOLD], [WINE, CREAM]], draw(a, b) { path("M-18 -29V-20.4Q0 -15.4 18 -20.4V-29Z", down(-30, -16, L(a, .12), D(a, .25))); path("M0 -41L37 -31L0 -22L-37 -31Z", down(-41, -22, L(a, .3), a), css(L(a, .35)), .6); dot(0, -31.4, 1.6, b); path("M0 -31.4Q18 -31 28 -28.6V-19.6", null, css(b), 1.2); path("M26 -20.4H30L31.2 -12.6H24.8Z", down(-21, -12, b, D(b, .2))); } },
    night: { t: "طاقية نوم", c: [[SKY, WHITE], [VIOLET, GOLD], [NAVY, CREAM]], draw(a, b) { const d = "M-25 -20.4Q-20 -42 8 -41.6Q34 -41 43 -14Q44 -10 40.6 -10.6Q30 -28 24 -20.4Q0 -25.4 -25 -20.4Z"; path(d, down(-42, -10, L(a, .18), D(a, .12))); inside(d, () => { for (const [x, y] of [[-10, -29], [3, -35], [14, -27.6], [25, -33], [33, -24]]) at(x, y, .3, .62, () => { c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.7 : 3.8, q = -PI / 2 + i * PI / 5; c.lineTo(Math.cos(q) * r, Math.sin(q) * r); } c.closePath(); c.fillStyle = css(b, .9); c.fill(); }); }); path("M-27 -23.6Q0 -28.6 26 -23.6Q28 -21.4 26 -18.6Q0 -23.4 -27 -18.6Q-29 -21.4 -27 -23.6Z", down(-28, -18, L(b, .3), D(b, .08))); dot(42, -9.4, 4.2, b); } },
    rain: { t: "طاقية مطر", c: [[GOLD, NAVY], [ORANGE, SKY], [MINT, NAVY]], draw(a, b) { path("M-39 -15.6Q-30 -25.6 0 -26.4Q30 -25.6 39 -15.6Q42 -12.4 37 -13.4Q0 -22 -37 -13.4Q-42 -12.4 -39 -15.6Z", down(-27, -12, a, D(a, .25))); path("M-24 -23Q-22 -40.6 0 -41.2Q22 -40.6 24 -23Q0 -27.6 -24 -23Z", down(-42, -22, L(a, .35), a)); path("M-23.6 -25.8Q0 -30.6 23.6 -25.8", null, css(b), 2.4); path("M-14 -34Q-9 -38.6 -2 -39", null, "rgba(255,255,255,.6)", 1.6); } },
  };

  // ---------------------------------------------------------------- what fits now
  const SETS = {
    work: ["tie", "badge", "bowtie", "tie+glasses", "tie"], out: ["cap", "shades", "phones", "beret", "flower"],
    girl: ["bunny", "cat", "crown", "bow", "stars", "wreath", "spin", "flower"], boy: ["cap", "spin", "bunny", "cat", "stars", "phones"], kid: ["bunny", "cat", "stars", "spin", "cap"],
    owner: ["phones", "beret", "glasses", "cap", "flower", "beanie"], family: ["flower", "pearls", "beret", "wreath", "glasses", "bow"], guest: ["flower", "pearls", "beret", "glasses"],
    cold: ["scarf", "beanie", "muffs", "beanie+scarf"], hot: ["straw", "shades", "cap"], wet: ["rain"], night: ["night"], party: ["party"], learn: ["grad", "grad+glasses"],
  };
  let wasW = "";
  const KIND = { girl: "kid", boy: "kid" };
  function person() {   // who is in front: the child first (they are who she dresses up for), then him, then the others → {who, pid} · null = nobody
    const F = W.Faces; if (!F || F.stub || !F.S) return null; let best = null; const rank = { kid: 4, owner: 3, family: 2, guest: 1 };
    for (const t of F.S.tracks || []) { const p = t.pid && (F.people || []).find((x) => x.id === t.pid); if (!p && !(t.embs && t.embs.length > 1)) continue;
      let who = !p || p.unk ? "guest" : p.role === "owner" ? "owner" : p.role === "guest" ? "guest" : "family"; let k = null; try { k = p && W.Mind && W.Mind.kid && W.Mind.kid(p.id); } catch (e) { k = null; }
      if (k) who = k.g === 1 ? "girl" : k.g === 0 ? "boy" : "kid"; const r = rank[KIND[who] || who]; if (!best || r > best.r) best = { who, pid: p ? p.id : "", r }; }
    return best;
  }
  function weather() { try { const h = P && P.latest && P.latest.home, n = h && h.weather && h.weather.now; if (!n || (h.t && now() / 1000 - h.t > 3 * 3600)) return ""; const t = n.feels != null ? n.feels : n.t; return (wasW = n.kind === "rain" || n.kind === "storm" ? "wet" : t != null && t <= (wasW === "cold" ? 17 : 15) ? "cold" : t >= (wasW === "hot" ? 30 : 32) ? "hot" : ""); } catch (e) { return ""; } }
  const place = () => { try { return W.Office && W.Office.kind ? W.Office.kind() : "home"; } catch (e) { return "home"; } };
  /** the situation as it is → { key, set: the things that fit, why } · null = as she is, nothing on */
  function situation() {
    const F = W.Face, d = new Date(now()), h = d.getHours(), at_ = place(), G = W.FaridaGames;
    if ((F && F.sleeping) || W.FaridaAsleep) return { key: "night", set: SETS.night, why: "عشان نايمة" };
    if (G && G.on) return G.on === "read" ? { key: "learn", set: SETS.learn, why: "عشان بنتعلم سوا" } : S.on ? { key: S.key, set: null } : null;   // (in a game nothing changes on her; the reading game has its own)
    if (at_ === "work") return { key: "work", set: SETS.work, why: "عشان إنتوا في الشغل" };
    let p = person(); if (p && KIND[p.who]) { S.kid = p; S.kidAt = now(); } else if (p && S.kid && now() - S.kidAt < CFG.alone) p = S.kid;   // a child's face is lost and found all the time
    if (p) S.anyAt = now(); if (!p && !(S.on && now() - S.anyAt < CFG.alone)) return null; if (!p) return { key: S.key, set: null };
    let bd = null; try { bd = p.pid && W.Mind && W.Mind.bday && W.Mind.bday(p.pid); } catch (e) { bd = null; }
    if (bd && bd.days === 0) return { key: "party", set: SETS.party, why: "عشان عيد ميلاد اللي قدامك" }; if ((d.getMonth() === 11 && d.getDate() === 31 && h >= 17) || (d.getMonth() === 0 && d.getDate() === 1)) return { key: "party", set: SETS.party, why: "عشان راس السنة" };
    if (h >= 22 || h < 5) return { key: "night", set: SETS.night, why: "عشان الوقت متأخر" };
    const w = weather(), base = at_ === "out" && !/girl|boy|kid/.test(p.who) ? "out" : p.who, dress = w && (at_ === "out" || h < 11 || w === "wet");   // the weather is worn outside, and in the morning before they go out
    return { key: at_ + "." + base + (dress ? "." + w : ""), set: dress ? SETS[w].concat(w === "wet" ? [] : SETS[base].slice(0, 2)) : SETS[base], why: dress ? { cold: "عشان الجو برد", hot: "عشان الجو حر", wet: "عشان بتمطر" }[w] : base === "out" ? "عشان إنتوا بره البيت" : /girl|boy|kid/.test(base) ? "عشان بتلعبي مع الأطفال" : "" };
  }

  // ---------------------------------------------------------------- what she has on
  const S = { on: "", cols: {}, key: "", why: "", since: 0, anyAt: 0, cand: "", candAt: 0, bareTill: 0, askedTill: 0, asked: "", pl: "", kid: null, kidAt: 0, bareAt: "", moved: 0, from: "", fromCols: {}, alpha: 0, n: 0, used: {}, turn: {} };
  (function () { try { const o = JSON.parse(W.localStorage.getItem(KEY) || "{}"); S.used = o.used || {}; S.turn = o.turn || {}; } catch (e) { /* a new wardrobe */ } })();
  const save = () => { try { W.localStorage.setItem(KEY, JSON.stringify({ used: S.used, turn: S.turn })); } catch (e) { /* fine */ } };
  const parts = (name) => (name ? name.split("+") : []);
  function put(name, key, why) {
    const t = now(); if (name === S.on) { S.key = key; S.why = why || S.why; return; }
    if (/(^|\+)badge/.test(name)) { try { badgeNow(); } catch (e) { err(e, "badge"); } }
    S.from = S.on; S.fromCols = S.cols; S.on = name; S.key = key; S.why = why || ""; S.since = t; S.moved = performance.now(); S.n++; S.cols = {};
    for (const x of parts(name)) { const i = S.turn[x] || 0; S.cols[x] = i % ITEMS[x].c.length; S.turn[x] = i + 1; } if (name) { S.used[name] = t; save(); }
    const F = W.Face; if (name && F && !F.stub && !F.sleeping && !W.FaridaAsleep && !silent()) { try { F.look(0, /^(tie|bowtie|badge|pearls|scarf)/.test(name) ? .7 : -.7, 700); setTimeout(() => { try { if (S.on === name && !(W.FaridaGames && W.FaridaGames.on)) { F.blink(); F.bounce(); } } catch (e) { /* fine */ } }, 620); } catch (e) { err(e, "look"); } }
  }
  const silent = () => { try { return !!(P && P.silent && P.silent()); } catch (e) { return false; } };
  /** the one of them worn longest ago (never the one that is on) */
  const next = (set) => { const l = [...new Set(set)].filter((x) => x !== S.on || set.length === 1); return l.sort((a, b) => (S.used[a] || 0) - (S.used[b] || 0))[0] || ""; };
  const JOB = /(^|\+)(tie|bowtie|badge)/;
  const closed = () => !!(W.FaridaKid && W.FaridaKid.shut && W.FaridaKid.shut("dress"));   // (a person's phone: closed from his)
  function tick() {
    if (closed()) { if (S.on) put("", "", ""); return; }
    if (/(^|\+)badge/.test(S.on) && (!BADGE.name || !BADGE.logo)) { try { badgeNow(); } catch (e) { err(e, "badge"); } }   // (a house that didn't answer: asked again, every 5 or 30 min, while she wears it)
    const t = now(); if (W.FaridaCar && W.FaridaCar.on) return;   // (in the car her eyes are calm)
    const F = W.Face; if (F && F.meeting) return; const s = situation(), k = s ? s.key : "", pl = place();
    if (S.bareAt && S.bareAt !== pl) { S.bareTill = 0; S.bareAt = ""; }
    if (S.pl !== pl) { if (pl === "work" || S.pl === "work") S.askedTill = 0; S.pl = pl; }
    if (JOB.test(S.on) && pl !== "work" && !(t < S.askedTill && S.asked === S.on)) return put("", "", "");   // THE rule: a tie is for work. The moment it isn't work it goes
    if (t < S.bareTill) { if (S.on) put("", "", ""); return; }
    if (t < S.askedTill && S.on) { S.key = S.key || k; return; }
    if (k !== S.cand) { S.cand = k; S.candAt = t; } if (t - S.candAt < CFG.settle && t >= S.candAt) return;
    if (!s) { if (S.on) put("", "", ""); return; }
    if (!s.set) return;
    if (S.on && k !== S.key && s.set.includes(S.on)) { S.key = k; S.why = s.why; }   // it fits this too
    if (k === S.key && S.on && t - S.since < CFG.keep) return; if (S.on && k !== S.key && t - S.since < CFG.gap && !/^(night|party|learn|work)$/.test(k) && !/^(night|party|learn|work)$/.test(S.key)) return;   // (people come and go: she isn't a revolving door)
    if (S.on && k !== "learn" && talking()) return;   // never in the middle of a talk
    put(next(s.set), k, s.why);
  }
  const talking = () => { try { return !!(W.Talk && W.Talk.S && W.Talk.S.live); } catch (e) { return false; } };

  // ---------------------------------------------------------------- drawn with every frame of her face
  /** Dec 30 night (ticket #14): her badge's words and logo, from the house (`carplace.json?badge=1` + `carpin.jpg?of=work`, paths her app already signs), taken when she puts it on, at most every 30 min */
  const BADGE = { name: "", logo: null, at: 0 };
  function badgeNow() {
    const t = now(); if (t - BADGE.at < 30 * MIN || typeof W.fetch !== "function") return; BADGE.at = t;
    const drop = () => { for (const k of Object.keys(kept)) if (/^badge/.test(k)) delete kept[k]; };
    W.fetch("nas/farida/carplace.json?badge=1", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (!j) { BADGE.at = t - 25 * MIN; return; } const n = String(j.name || "").slice(0, 28); if (n !== BADGE.name) { BADGE.name = n; drop(); }
      if (!j.logo) { if (BADGE.logo) { BADGE.logo = null; drop(); } return; }
      const im = new W.Image(); im.onload = () => { BADGE.logo = im; drop(); }; im.onerror = () => { BADGE.at = now() - 25 * MIN; }; im.src = "nas/farida/carpin.jpg?of=work&t=" + Math.floor(t / 60000);
    }).catch(() => { BADGE.at = t - 25 * MIN; });   // (the house didn't answer: again in 5 min)
  }
  const kept = {}, LOW = /^(tie|bowtie|badge|pearls|scarf)$/, box = (n) => (LOW.test(n) ? [-34, 22, 68, 32] : /^(glasses|muffs|phones)$/.test(n) ? [-54, -47, 108, 74] : [-46, -48, 96, 44]);   // only its own corner is copied with every frame (the tablet is slow)
  function picture(name, col, u, ready) {   // the thing on its own small canvas, made once for this size
    const id = name + col, k = kept[id]; if (k && k.u === u) return k.cv; if (ready) return null;
    const cv = W.document.createElement("canvas"); const b = box(name); cv.width = Math.ceil(b[2] * u); cv.height = Math.ceil(b[3] * u); c = cv.getContext("2d"); c.scale(u, u); c.translate(-b[0], -b[1]); const it = ITEMS[name]; it.draw(...it.c[col]);
    const ids = Object.keys(kept); if (ids.length > 5) delete kept[ids.sort((a, b) => kept[a].at - kept[b].at)[0]]; kept[id] = { cv, u, at: performance.now() }; return cv;
  }
  const back = (x) => { x = Math.min(1, x) - 1; return 1 + 2.2 * x * x * x + 1.2 * x * x; };
  /** face.js, every frame: eyes = [{x, y, a, b}, …] as drawn, H = the screen's height; o = { dpr, off: her face is something else now, hear } */
  function paint(ctx, eyes, H, ms, o) {
    if (!S.on && !S.from) return; const X = W.Fx && W.Fx.kit, off = o.off || (X && X.playing && X.playing.some((q) => q.def && q.def.move));
    S.alpha += ((off ? 0 : 1) - S.alpha) * .2; if (S.alpha < .02) { if (S.from && ms - S.moved > 400) S.from = ""; return; }
    const u = H / 100, q = Math.round(u * (o.dpr || 1) * 100) / 100, x = (eyes[0].x + eyes[1].x) / 2, y = (eyes[0].y + eyes[1].y) / 2, t = Math.max(0, ms - S.moved);
    const one = (name, cols, dy, a, rot) => { for (const p of parts(name)) { const cv = picture(p, cols[p] || 0, q); if (!cv) continue; ctx.save(); ctx.globalAlpha = a * S.alpha * (o.hear && ITEMS[p].sides ? .25 : 1); ctx.translate(x, /^(tie|bowtie|badge|pearls|scarf|glasses|muffs)$/.test(p) ? y : Math.max(y, 46.5 * u)); if (rot) ctx.rotate(rot); const b = box(p); ctx.drawImage(cv, b[0] * u, (b[1] - dy * (LOW.test(p) ? -1 : 1)) * u, b[2] * u, b[3] * u); ctx.restore(); } };
    if (S.from) { const g = Math.min(1, t / 320); one(S.from, S.fromCols, 46 * g * g * g, 1 - g); if (g >= 1) S.from = ""; }   // off: up and away (a tie: down) in .32 s
    if (S.on) { const g = Math.min(1, Math.max(0, (t - 260) / 520)); if (g > 0) one(S.on, S.cols, 46 * (1 - back(g)), Math.min(1, g * 3), Math.sin(ms / 1700) * .008); }
  }

  // ---------------------------------------------------------------- by voice
  const flat = (t) => (W.FaridaLooks && W.FaridaLooks.flat ? W.FaridaLooks.flat(t) : " " + String(t || "") + " ");
  const NAMES = [["tie", "(?:جرافته|كرافته|جرافات|كرافات|جرفته|كرفته)"], ["bowtie", "(?:بابيون|ببيون|بابيونه)"], ["pearls", "(?:عقد|سلسله)"], ["scarf", "(?:كوفيه|سكارف|شال)"], ["night", "(?:طاقيه|طقيه) (?:ال)?نوم"], ["rain", "(?:طاقيه|طقيه) (?:ال)?مطر"], ["beanie", "(?:طاقيه|طقيه|ايس كاب|بونيه)"], ["phones", "(?:سماعه|سماعات|هيدفون|هيدفونز)"], ["cap", "(?:كاب|كاسكيت|كاسكيته)"], ["straw", "(?:برنيطه|برنيطة|قبعه)"], ["flower", "(?:ورده|زهره)"], ["wreath", "طوق(?: (?:ال)?ورد)?"], ["bow", "(?:فيونكه|فيونكات|توكه)"], ["bunny", "(?:ودان|ودن|اذان) (?:ال)?ارنب"], ["cat", "(?:ودان|ودن|اذان) (?:ال)?(?:قطه|قط)"], ["party", "(?:طرطور|طرطور (?:ال)?حفله)"], ["beret", "(?:بيريه|بريه)"], ["glasses", "نضاره (?:ال)?نظر"], ["grad", "(?:طاقيه|روب) (?:ال)?(?:تخرج|مدرسه)"]];
  const QUES = / (?:ليه|مين|ازاي|امتي|هل|ايه) /;
  const THING = / (?:في|من|علي|ف|جوه) (?:ال)?(?:رسمه|رسمتي|لوحه|قايمه|لسته|ليسته|صوره|مواعيد|مشتريات|سبوره|بورد|قطه|قط|كلب|عروسه|ولد|بنت|دبدوب) /, HEAD = / علي (?:راسك|وشك|شعرك|رقبتك|ودانك|عينيكي|عنيكي) /;   // a drawing, a list, a doll: not her
  const END = "(?= (?:$|تاني |تانيه |جديد |جديده |مختلف |مختلفه |حلو |حلوه |غيره |غيرها |يا |فريده |دلوقتي |بقي |كده |عشان ))";
  const CHANGE = new RegExp(" (?:غيري|بدلي|جددي) (?:ال)?(?:لبسك|هدومك|شكلك|اكسسواراتك|اكسسوارات|اكسسوار|اللي لابساه|ستايلك|استايلك|لوكك|لوك) | البسي (?:لي |ليا |لنا )?(?:حاجه|حاجات|لبس|اكسسوار|اكسسوارات)" + END);
  const WORN = / اللي (?:انتي |انت )?(?:لابساه|لابساها|لبساه|لبساها|علي راسك|علي وشك) /, NOTON = / (?:متلبسيش|ماتلبسيش|ما تلبسيش|متلبسيهاش|بلاش تلبسي) /, TAKE = / (?:اقلعي|اخلعي|انزعي|قلعي|اقلع|شيلي) /;
  const named = (t) => { for (const [n, r] of NAMES) if (new RegExp(" (?:ال)?" + r + " ").test(t)) return n; return ""; };
  // where they are. «الشغل» with its «ال» (a job is «شغل كتير»), said of now and of them
  const AT = "(?:(?:في|ف) ?ال|فال|بال|فل)", WHO = " (?:انا|احنا|انتي|انت) (?:(?:دلوقتي|لسه|فعلا|كده|موجود|موجوده|موجودين|هنا|قاعد|قاعده|قاعدين|وصلت|وصلنا|فريده|يا) ){0,2}";
  const YES = new RegExp(WHO + AT + "(?:شغل|مكتب|شركه) "), NO = new RegExp(" (?:مش|موش) " + AT + "شغل | (?:مبقيناش|مابقيناش|مبقتش) " + AT + "شغل | (?:ده|دي|هنا) (?:مش|موش) (?:ال)?(?:شغل|مكتب|شركه) "), ELSE = new RegExp(WHO + "(?:" + AT + "|(?:في|ف) )(?:بيت|نادي|كافيه|مطعم|عربيه|طريق|مول|شارع|اجازه) ");
  const NOTUS = / (?:بابا|ماما|هو|هي|هما|عمو|خالو|طنط|صاحبي|كان|كانت|كنا|كنت|هبقي|هكون|هنبقي|بكره|امبارح|لما|لو|رايح|رايحين|ولا|كتير|ازاي|هل) /;
  const line = (s) => "(" + s + ")";
  /** his words → the line for Google's voice when they are about what she wears or about where they are, and it is done; "" = not about it · part = his sentence isn't whole yet: only «is it about that?», nothing is done */
  function ask(text, part) {
    if (closed()) return "";
    const t = flat(text), at0 = now(); if (t.length < 6 || t.length > 90) return "";
    const O = W.Office, q = /[؟?]/.test(String(text)), pl = place();
    if (O && O.setWork && !NOTUS.test(t)) {
      const no = (NO.test(t) && !q) || ((pl === "work" || JOB.test(S.on)) && ELSE.test(t)), yes = !no && !q && !QUES.test(t) && YES.test(t);
      if (no && (pl === "work" || JOB.test(S.on) || pl === "out")) {
        if (part) return "."; O.setWork(false); if (pl !== "work" && !JOB.test(S.on)) return "";   // (she knew: his words are for her talk)
        S.askedTill = 0; S.cand = ""; if (JOB.test(S.on)) put("", "", ""); return line("عرفتي إنكم مش في الشغل وقلعتي لبس الشغل، ومش هتلبسيه غير في الشغل. قوليله كده في جملة قصيرة"); }
      if (yes && pl !== "home" || (yes && O.away && O.away())) {
        if (pl === "work" && JOB.test(S.on)) return ""; if (part) return "."; if (!O.setWork(true)) return ""; S.askedTill = 0; S.bareTill = 0; S.cand = ""; S.pl = "work"; put(next(SETS.work), "work", "عشان إنتوا في الشغل");
        return line("عرفتي إنكم في الشغل، ولبستي " + word() + " دلوقتي. قوليله كده في جملة قصيرة"); } }
    if (THING.test(t) || (/ (?:يا (?!فريده )\S+) /.test(t) && NOTON.test(t))) return "";
    const it = named(t), off = NOTON.test(t) ? it || / (?:متلبسيش|ماتلبسيش|ما تلبسيش|بلاش تلبسي) (?:اي )?(?:حاجه|حاجات|اكسسوارات|اكسسوار|لبس|$)/.test(t) : TAKE.test(t) && (WORN.test(t) || (HEAD.test(t) && / شيلي /.test(t)) || (it && (parts(S.on).includes(it) || !/ شيلي /.test(t))) || (/ (?:اقلعي|شيلي) (?:ال)?(?:نضاره|تاج) /.test(t) && /glasses|shades|crown/.test(S.on)));
    if (off) {
      if (part) return "."; if (it && !parts(S.on).includes(it)) return line("إنتي أصلًا مش لابسة " + ITEMS[it].t + " دلوقتي، قوليله كده بخفة");
      S.askedTill = 0; S.bareTill = at0 + CFG.bare; S.bareAt = pl; if (!S.on) return line("إنتي أصلًا مش لابسة حاجة دلوقتي، قوليله كده بخفة");
      const was = word(); put("", "", ""); return line("قلعتي " + was + " دلوقتي ووشك بقى على طبيعته. قوليله كده في جملة قصيرة"); }
    let name = ""; const on = / (?:البسي|البس|البسيلي|لبسي) /.test(t) || (/ حطي /.test(t) && HEAD.test(t));
    if (on && !(q && / البس /.test(t)) && !QUES.test(t)) for (const [n, r] of NAMES) if (new RegExp(" (?:البسي|البس|البسيلي|لبسي|حطي) (?:\\S+ )?(?:ال)?" + r + " ").test(t) && !/ (?:البس|لبسي|حطي) (?:ال)?(?:بنت|ولد|عروسه)/.test(t)) { name = n; break; }
    if (!name && CHANGE.test(t)) { const s = situation(); name = next(s && s.set && s.key !== "night" ? s.set : SETS.family.concat(SETS.out)); }
    if (!name) return ""; if (part) return "."; if (W.FaridaGames && W.FaridaGames.on) return line("إنتوا في لعبة دلوقتي: قوليله هتلبسيها بعد اللعبة");
    S.bareTill = 0; if (name !== S.on) put(name, "asked", "عشان طلبوا منك"); S.askedTill = at0 + CFG.asked; S.asked = JOB.test(name) && pl === "work" ? "" : name; return line("لبستي " + word() + " دلوقتي وظاهرة عليكي على الشاشة. قوليله حاجة خفيفة عنها في جملة قصيرة");
  }
  const CN = [[TEAL, "تركواز"], [NAVY, "كحلي"], [WINE, "نبيتي"], [VIOLET, "بنفسجي"], [RED, "أحمر"], [INK, "أسود"], [PINK, "بمبي"], [SKY, "أزرق فاتح"], [ORANGE, "برتقاني"], [MINT, "أخضر فاتح"], [GOLD, "أصفر"], [WHITE, "أبيض"], [GREY, "رمادي"], [CREAM, "كريمي"]];
  /** what is on her, in words: «كوفية (أحمر)» */
  const word = () => parts(S.on).map((x) => { const a = ITEMS[x].c[S.cols[x] || 0][0], n = CN.find((q) => q[0] === a); return ITEMS[x].t + (n ? " (لونها " + n[1] + ")" : ""); }).join(" و");
  const fact = () => (S.on ? "إنتي لابسة على الشاشة " + word() + (S.why ? " " + S.why : "") : "");

  W.FaridaWardrobe = { ITEMS, SETS, S, CFG, BADGE, badgeNow, tick, put, paint, ask, situation, word, fact, next, person, picture, box, get worn() { return S.on; }, hb: () => (S.on || "-") + "." + (S.key || "-") + "." + S.n + "." + place() };
  try { if (P) { P.context("wear", fact, 21); P.on("place", () => { S.cand = ""; }); P.ui(() => { setInterval(() => { try { tick(); } catch (e) { err(e, "tick"); } }, 1000); }); } } catch (e) { err(e, "start"); }
})(typeof window === "undefined" ? globalThis : window);
