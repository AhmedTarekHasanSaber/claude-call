// door.js (build 148, Dec 28; he said «أي حاجة تفتح فوق الscreen بتاعتها زي الكاميرات كده يكون في زرار فوق على اليمين خالص X عشان أعرف أطلع منها … ودايمًا لمّا تفتح لي أي حاجة لازم عينيها تفضل موجودة في جزء
// من الشاشة»): ONE way out of everything, always in the same corner, and her eyes always with him. Whatever is over her face (posters, photos, the album, a game, a song, the pad, a screen of hers) has this ✕ at the
// top right; it closes the thing on top only, so «رجوع» lands where it was opened from. What would cover her eyes (the posters, the cameras' pictures, a game's windows) gets them small beside the ✕. A new thing
// that opens over her goes in LIST, or door_ui.js fails. The cameras, a clip and the tablet's other apps (Plex, YouTube…) are not this page: Door.java does the same there.
(function () {
  "use strict";
  const W = window, D = document; if (W.FaridaDoor || (W.FaridaCar && W.FaridaCar.on)) return;
  const q = (s) => D.querySelector(s), face = () => W.FaridaUI && W.FaridaUI.show("face"), P = () => W.FaridaPlug || {};
  let from = "";   // the weather opened from the clock goes back to the clock
  /** [its name, is it up, close it, does it cover her eyes], the top one first */
  const LIST = [
    ["count", () => W.Photo && W.Photo.counting, () => W.Photo.cancel("his x")],   // build 149: a photo about to be taken
    ["stills", () => D.getElementById("stills"), () => q("#stills").close(), true, true],   // (it has the same button of its own)
    ["posters", () => W.Kids && W.Kids.open, () => W.Kids.hide(), true],
    ["photo", () => q("#screen-album.on .av.on"), () => q("#screen-album .av .cls").click()],
    ["pad", () => q("#pad.on"), () => W.Draw.padOff("closed"), "side"],   // (the pad took half of one eye: both, smaller, whole, beside it)
    ["look", () => q("#peekbig.on"), () => W.Draw.unpoint()],
    ["picture", () => q("#drawing.on:not(.out)"), () => W.Draw.clear()],
    ["ttt", () => q("#ttt.on"), () => W.Draw.endGame()],
    ["news", () => W.FaridaNews && W.FaridaNews.open && P().shown && P().shown() === "news", () => W.FaridaNews.leave()],   // (build 156: ✕ ended the page only, and the bulletin came back by itself; from «المزيد» it is one step back)
    ["screen", () => P().shown && P().shown(), face],
    ["weather", () => W.FaridaUI && W.FaridaUI.mode === "weather", () => (from === "clock" ? W.FaridaUI.go("clock") : face())],
    ["clock", () => W.FaridaUI && W.FaridaUI.mode === "clock", face],
    ["song", () => W.FaridaSongs && W.FaridaSongs.on, () => W.FaridaSongs.stop("touch")],
    ["game", () => W.FaridaGames && W.FaridaGames.busy, () => W.FaridaGames.end("his x"), () => D.body.classList.contains("gaming")],   // (after the screens: one that came over a song or a game goes first)
    ["card", () => q(".plugcard.on"), () => P().closeCard()],
  ];
  const S = { on: "", n: 0, eyes: "", list: LIST.map((x) => x[0]) };
  const css = D.createElement("style");
  css.textContent = ".shut{position:fixed;top:2vh;right:2vh;width:9vh;height:9vh;padding:0;display:flex;align-items:center;justify-content:center;border:2px solid rgba(255,255,255,.75);border-radius:50%;background:rgba(10,14,20,.86);color:#fff;z-index:40}" +
    ".shut svg{width:5vh;height:5vh;fill:currentColor}.shut:active{transform:scale(.93)}" +
    "#door{opacity:0;visibility:hidden;transform:scale(.7);transition:opacity .32s cubic-bezier(.5,0,.75,0),transform .32s cubic-bezier(.5,0,.75,0),visibility 0s .32s}" +
    "#door.on{opacity:1;visibility:visible;transform:none;transition:opacity .42s cubic-bezier(.22,1,.36,1),transform .42s cubic-bezier(.22,1,.36,1)}#door.on:active{transform:scale(.93)}" +
    "#doorEyes{position:fixed;top:2vh;right:13vh;width:20vh;height:9vh;border-radius:4.5vh;background:rgba(10,14,20,.72);z-index:29;opacity:0;pointer-events:none;transition:opacity .42s cubic-bezier(.22,1,.36,1)}" +
    "body.dooreyes #doorEyes{opacity:1}body.dooreyes #faceBox{z-index:30}body.dooreyes #face{opacity:1!important;pointer-events:none!important}" +
    "#wBack,#pad .bar .x,#screen-album .av .cls,#screen-summary .cls{display:none!important}#pad .bar{padding-right:12vh}";   // (their own ways out, each in a corner of its own until now)
  D.head.appendChild(css);
  const b = D.createElement("button"), e = D.createElement("div"); b.id = "door"; b.className = "shut"; b.setAttribute("data-nodbl", "1"); b.setAttribute("aria-label", "Close"); e.id = "doorEyes";
  b.innerHTML = `<svg viewBox="0 0 256 256" aria-hidden="true">${(W.PH || {})["x-mark"] || ""}</svg>`; D.body.appendChild(e); D.body.appendChild(b);
  const top = () => { for (const x of LIST) { let up = false; try { up = !!x[1](); } catch (err) { up = false; } if (up) return x; } return null; };
  const side = D.createElement("div"); side.style.cssText = "position:fixed;left:3vw;width:28vw;top:34vh;height:26vh;visibility:hidden;pointer-events:none"; D.body.appendChild(side);
  function look() {   // (a meeting hides whatever was open under it, style.css body.meet: nothing to close; it is back after it, with its ✕)
    const quiet = D.hidden || W.FaridaAsleep || D.body.classList.contains("meet"), x = quiet ? null : top(), name = x ? x[0] : "", U = W.FaridaUI;
    if (name !== S.on) { if (name === "weather") from = S.on; S.on = name; }
    b.classList.toggle("on", !!x && !x[4]); D.body.classList.toggle("door", !!x);   // (her build number makes room for the ✕: style.css)
    const c = !x ? "" : (typeof x[3] === "function" ? x[3]() : x[3]) || "";
    if (c !== S.eyes) { S.eyes = c; D.body.classList.toggle("dooreyes", c === true); if (U && U.corner) U.corner(c === "side" ? side : c ? e : null); }
  }
  for (const t of ["pointerdown", "pointerup", "touchstart", "touchend"]) b.addEventListener(t, (ev) => ev.stopPropagation(), { passive: true });   // (never a touch on her face)
  b.addEventListener("click", (ev) => {
    ev.stopPropagation(); const x = top(); if (!x) return look(); S.n++;
    try { x[2](); } catch (err) { if (P().err) P().err(err, "door " + x[0]); face(); }
    setTimeout(look, 60);
  });
  setInterval(look, 300); if (P().on) P().on("screen", () => setTimeout(look, 0));
  W.FaridaDoor = Object.assign(S, { look, shutAll: () => { for (const x of LIST) { try { if (x[1]()) x[2](); } catch (err) { if (P().err) P().err(err, "door " + x[0]); } } setTimeout(look, 60); }, top: () => (top() || [""])[0] });
})();
