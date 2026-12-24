// album.js: her photo album (build 86). Dec 23, 22:22, a real talk: «وريني الصور», «هاتي الصور وانا امسحها», «امسحي صورتك دي», and she said «وريتك الصور أهي» with
// nothing on her screen: there was no way to see the photos she takes («صوريني», photo.js: they stay on the tablet, in its Gallery), nor to take one away.
//  - «البوم الصور» is a screen of hers: small ones, the newest first; a tap makes one big, a finger slides to the next;
//  - by voice: «وريني الصور», «فين الصورة», «اللي بعدها», «امسحي الصورة دي» (talk.js albumAsk): done by the tablet itself, with a line she says word for word;
//  - a photo of the family is never lost by a slip: her words or the bin only bring a question («أمسحها؟»), one photo at a time, «رجّعيها» stays there for ten seconds,
//    and Photos.java keeps a copy for 30 days («رجّعي الصور اللي اتمسحت», and the last square of the album). Fable read it before it went out: an «أيوه» said to somebody
//    else took a photo away, «رجّعي القناة» brought one back, and at work the small ones stayed there after he had left.
(function () {
  "use strict";
  const W = window, P = W.FaridaPlug, NAT = W.FaridaNative || null, D = document;
  if (W.FaridaAlbum) return;
  const ph = (n) => `<svg viewBox="0 0 256 256">${(W.PH || {})[n] || ""}</svg>`, AR = (n) => String(n).replace(/\d/g, (c) => "٠١٢٣٤٥٦٧٨٩"[+c]);
  const ASK_MS = 25000, UNDO_MS = 10000, BACK_MS = 10 * 60000, OK_MS = 9000;
  const S = { l: [], at: -1, askAt: 0, askBy: "", ok: null, gones: [], outs: [], want: null, opened: 0, voice: 0, cut: 0, back: 0, n: -1, bad: "" };
  const err = (e, w) => { try { P && P.err ? P.err(e, w) : W.FaridaDiag && FaridaDiag.add("album", e, w); } catch (x) {} };
  const say = (t) => { try { W.toast && W.toast(t); } catch (e) {} };
  /** away from home the family's photos open only with his face in front of her (office.js: like the house's tools and cameras) */
  const locked = () => { try { return !!(W.Office && Office.houseOk && Office.houseOk() === false); } catch (e) { return false; } };
  const front = () => !!(W.FaridaUI && FaridaUI.mode === "album"), asking = () => S.askAt > 0 && Date.now() - S.askAt < ASK_MS;

  /** what is in the tablet's Gallery of hers now */
  function read() {
    let l = null; try { l = NAT && NAT.photosList ? JSON.parse(NAT.photosList()) : []; S.bad = ""; } catch (e) { S.bad = "list"; err(e, "album list"); }
    if (Array.isArray(l)) { S.n = l.length; const id = S.at >= 0 && S.l[S.at] ? S.l[S.at].id : ""; S.l = l.filter((x) => x && /^\d+$/.test(x.id)); S.at = id ? S.l.findIndex((x) => x.id === id) : -1; }
    return S.l;
  }
  /** what waits in her trash (30 days), the last one put there first */
  function outs() { let l = []; try { l = NAT && NAT.photosGone ? JSON.parse(NAT.photosGone()) : []; } catch (e) { err(e, "album trash"); } return (S.outs = Array.isArray(l) ? l.filter((x) => x && x.n) : []); }
  /** the last one taken away here, while «رجّعيها» still means it */
  const gone = () => { const g = S.gones[S.gones.length - 1]; return g && Date.now() - g.t < BACK_MS ? g : null; };
  const FMT = (() => { try { return new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }); } catch (e) { return null; } })();
  const MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"], DAYS = ["الأحد", "الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت"];
  function parts(t) { const o = {}; for (const p of FMT.formatToParts(new Date(t))) o[p.type] = +p.value; return { d: Math.round(Date.UTC(o.year, o.month - 1, o.day) / 86400000), day: o.day, m: o.month - 1, h: o.hour % 24, min: o.minute }; }
  /** «النهارده ٧:٢٠ م», «امبارح …», «الاتنين …» inside a week, then «٢٢ ديسمبر» */
  function when(t) {
    if (!FMT || !t) return ""; const a = parts(t), n = parts(Date.now()), k = n.d - a.d, c = AR((a.h % 12 || 12) + ":" + String(a.min).padStart(2, "0")) + (a.h < 12 ? " ص" : " م");
    return k <= 0 ? "النهارده " + c : k === 1 ? "امبارح " + c : k < 7 ? DAYS[(a.d + 4) % 7] + " " + c : AR(a.day) + " " + MONTHS[a.m];
  }

  // ---------------- the screen
  const EIN = "cubic-bezier(.22,1,.36,1)", EOUT = "cubic-bezier(.5,0,.75,0)";
  const CSS = `
#screen-album { background: #000; direction: rtl; }
#screen-album .ag { position: absolute; left: 5vw; right: 5vw; top: 18vh; bottom: 7vh; display: grid; grid-template-columns: repeat(4, 1fr); grid-auto-rows: 25vh; gap: 2.2vh 1.5vw; overflow-y: auto; overscroll-behavior: contain; padding: .4vh; scrollbar-width: none; }
#screen-album .ag::-webkit-scrollbar { display: none; }
.alp { position: relative; min-width: 0; padding: 0; border: 1px solid #1e2022; border-radius: 2.6vh; overflow: hidden; background: #101112; opacity: 0; transform: translateY(3vh) scale(.94); }
#screen-album.go .alp { opacity: 1; transform: none; transition: opacity .42s ${EIN}, transform .42s ${EIN}; transition-delay: calc(var(--i) * 35ms); }
#screen-album.go .alp.press { transform: scale(.95); transition-delay: 0s; transition-duration: .12s; }
.alp img { width: 100%; height: 100%; object-fit: cover; display: block; }
.alp small { position: absolute; left: 0; right: 0; bottom: 0; padding: 2.6vh 1.4vh 1vh; text-align: right; font: 600 2.1vh/1.2 Manrope, system-ui, sans-serif; color: #ededed; background: linear-gradient(transparent, rgba(0,0,0,.72)); }
.ago { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.1vh; min-width: 0; padding: 1.4vh; border: 1px dashed #2b3236; border-radius: 2.6vh; background: #0a0b0c; color: #9aa4ab; font: 600 2.2vh/1.4 Manrope, system-ui, sans-serif; opacity: 0; transition: opacity .42s ${EIN}; }
#screen-album.go .ago { opacity: 1; } .ago:active { transform: scale(.96); } .ago svg { width: 7vh; height: 7vh; fill: #3cf2e6; } .ago b { font: 700 2.5vh/1.3 Manrope, system-ui, sans-serif; color: #ededed; }
#screen-album .none { grid-column: 1 / -1; grid-row: span 2; align-self: center; text-align: center; font: 600 3.4vh/1.7 Manrope, system-ui, sans-serif; color: #9aa4ab; }
#screen-album .none svg { display: block; width: 13vh; height: 13vh; margin: 0 auto 2vh; fill: #2b3236; }
#screen-album .av { position: absolute; inset: 0; background: #000; z-index: 2; opacity: 0; visibility: hidden; transition: opacity .32s ${EOUT}, visibility 0s .32s; touch-action: none; }
#screen-album .av.on { opacity: 1; visibility: visible; transition: opacity .42s ${EIN}; }
.av .pw { position: absolute; left: 11vw; right: 11vw; top: 15vh; bottom: 11vh; transition: transform .42s ${EIN}; }
.av.ask .pw { transform: translateY(-3.5vh) scale(.9); }
.av .pw img { position: absolute; inset: 0; margin: auto; max-width: 100%; max-height: 100%; border-radius: 1.6vh; display: block; pointer-events: none; }
.av .cap { position: absolute; left: 0; right: 0; bottom: 4.6vh; text-align: center; font: 600 2.7vh/1.3 Manrope, system-ui, sans-serif; color: #b9c1c6; transition: opacity .32s; }
.av.ask .cap { opacity: 0; }
.av .bt { position: absolute; width: 10.5vh; height: 10.5vh; border-radius: 50%; border: 1px solid #23282b; background: #101314; display: grid; place-items: center; color: #ededed; transition: transform .12s, opacity .32s; }
.av .bt:active { transform: scale(.92); } .av .bt svg { width: 46%; height: 46%; fill: currentColor; } .av .bt.off { opacity: 0; pointer-events: none; }
.av .older { left: 1.8vw; top: 42vh; } .av .newer { right: 1.8vw; top: 42vh; } .av .cls { right: 1.8vw; top: 4vh; } .av .bin { left: 1.8vw; top: 4vh; }
.av .askq { position: absolute; left: 50%; bottom: 4vh; transform: translate(-50%, 26vh); display: flex; align-items: center; gap: 1.6vw; padding: 2vh 2vw; border-radius: 3.4vh; background: #14181a; border: 1px solid #262c30; white-space: nowrap; visibility: hidden; transition: transform .32s ${EOUT}, visibility 0s .32s; }
.av.ask .askq { transform: translate(-50%, 0); visibility: visible; transition: transform .42s ${EIN}; }
.askq b { font: 800 3.6vh/1.2 Manrope, system-ui, sans-serif; color: #ededed; }
.askq button, #screen-album .un button { min-height: 8.4vh; padding: 0 2.2vw; border-radius: 2.4vh; border: 0; font: 800 3.1vh/1.2 Manrope, system-ui, sans-serif; }
.askq .yes { background: #ff6b5e; color: #1a0503; } .askq .no { background: #23292d; color: #ededed; }
#screen-album .un { position: absolute; left: 50%; bottom: 3.4vh; z-index: 3; transform: translate(-50%, 20vh); display: flex; align-items: center; gap: 1.6vw; padding: 1.4vh 1.4vw; border-radius: 3vh; background: #14181a; border: 1px solid #262c30; overflow: hidden; visibility: hidden; transition: transform .32s ${EOUT}, visibility 0s .32s; }
#screen-album .un.on { transform: translate(-50%, 0); visibility: visible; transition: transform .42s ${EIN}; }
.un span { padding: 0 1vw; font: 700 3vh/1.2 Manrope, system-ui, sans-serif; color: #ededed; } #screen-album .un button { background: #0f3a38; color: #3cf2e6; }
.un i { position: absolute; left: 0; right: 0; bottom: 0; height: .5vh; background: #3cf2e6; transform-origin: right; } .un.on i { animation: albUn ${UNDO_MS}ms linear forwards; }
@keyframes albUn { to { transform: scaleX(0); } }
body.album #note { top: 15vh; bottom: auto; padding: 1.2vh 2vw; border-radius: 2.2vh; background: rgba(8,10,11,.86); } body.album #status { opacity: 0; }`;
  let el = null, grid = null, av = null, pw = null, un = null, unT = 0, askT = 0, eyeT = 0, seq = 0;
  function build() {
    const st = D.createElement("style"); st.textContent = CSS; (D.head || D.documentElement).appendChild(st);
    el = D.createElement("section"); el.setAttribute("aria-label", "Photos"); el.setAttribute("data-nodbl", "1");   // (taps on photos are never her «silent» double tap)
    el.innerHTML = `<div class="ag"></div><div class="av"><div class="pw"></div><div class="cap"></div><button class="bt older" aria-label="Older">${ph("caret-left")}</button><button class="bt newer" aria-label="Newer">${ph("caret-right")}</button>
<button class="bt cls" aria-label="All photos">${ph("squares-four")}</button><button class="bt bin" aria-label="Delete">${ph("trash")}</button><div class="askq"><b>أمسحها؟</b><button class="yes">أيوه، امسحيها</button><button class="no">لأ، سيبيها</button></div></div>
<div class="un"><span>اتمسحت</span><button>رجّعيها</button><i></i></div>`;
    grid = el.querySelector(".ag"); av = el.querySelector(".av"); pw = el.querySelector(".pw"); un = el.querySelector(".un");
    grid.addEventListener("click", (e) => { if (e.target.closest && e.target.closest(".ago")) return void back("tile"); const t = e.target.closest && e.target.closest(".alp"); if (!t) return; t.classList.add("press"); setTimeout(() => t.classList.remove("press"), 160); const i = S.l.findIndex((x) => x.id === t.dataset.id); if (i >= 0) big(i, t); });
    const on = (c, f) => el.querySelector(c).addEventListener("click", (e) => { e.stopPropagation(); f(); });
    on(".older", () => step(1)); on(".newer", () => step(-1)); on(".cls", small); on(".bin", () => ask(!asking(), "tap")); on(".yes", () => cut()); on(".no", () => ask(false)); on(".un button", () => back("tap"));
    let x0 = null; pw.parentNode.addEventListener("pointerdown", (e) => { x0 = e.target.closest("button, .askq") ? null : [e.clientX, e.clientY]; });
    av.addEventListener("pointerup", (e) => { if (!x0) return; const dx = e.clientX - x0[0], dy = e.clientY - x0[1]; x0 = null; if (Math.abs(dx) > W.innerWidth * .07 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx > 0 ? 1 : -1); });   // (right to left: the next one comes from the left)
    P.screen("album", { el, from: [-.8, .6], hold: 60000, label: "ألبوم الصور اللي إنتي صورتيها («وريني الصور»؛ المسح من زرار السلة اللي على الصورة)", onShow: shown, onHide: hidden });
  }
  const none = () => `<div class="none">${ph("images")}${S.shut ? "صور البيت بتفتح هنا وصاحبي قدامي بس" : S.bad ? "الصور مش بتفتح دلوقتي" : "لسه مفيش صور. قولولي «صوريني»"}</div>`;
  function draw() {
    grid.innerHTML = S.l.length ? S.l.map((p, i) => `<button class="alp" data-id="${p.id}" style="--i:${Math.min(i, 12)}"><img alt="" loading="lazy" src="photo/${p.id}.jpg?s=360"><small></small></button>`).join("") : none();
    S.l.forEach((p, i) => { const t = grid.children[i], s = t && t.querySelector("small"); if (s) s.textContent = when(p.t); }); foot();
  }
  /** the last square: what was taken away comes back, the last one first (a child with the bin under her finger, and nobody knows the sentence for it) */
  function foot() {
    const o = grid.querySelector(".ago"), n = S.shut ? 0 : outs().length; if (o) o.remove(); if (!n) return;
    grid.insertAdjacentHTML("beforeend", `<button class="ago">${ph("arrow-counter-clockwise")}<b>رجّعي اللي اتمسحت</b><span>${n === 1 ? "صورة واحدة" : n === 2 ? "صورتين" : AR(n) + (n % 100 > 10 || n % 100 === 0 ? " صورة" : " صور")} في السلة</span></button>`);
  }
  function shown() {
    S.opened++; D.body.classList.add("album"); S.shut = locked(); if (S.shut) { S.l = []; S.want = null; } else read(); S.at = -1; av.classList.remove("on", "ask"); pw.innerHTML = ""; draw(); grid.scrollTop = 0; el.classList.remove("go"); void el.offsetWidth; el.classList.add("go");
    const w = S.want && Date.now() - S.want.t < 8000 ? S.want : null; S.want = null; if (w && S.l.length) { big(Math.min(w.at || 0, S.l.length - 1)); if (w.ask) ask(true, w.by); }
    clearInterval(eyeT); eyeT = setInterval(guard, 3000);
  }
  /** at work his face opens it, and when he is gone it goes (the small ones too); he came a moment after it opened: here they are */
  function guard() { if (!front()) return; const l = locked(); if (l && !S.shut) { if (W.FaridaUI) FaridaUI.show("face"); } else if (!l && S.shut) { S.shut = false; read(); draw(); } }
  function hidden() { clearInterval(eyeT); D.body.classList.remove("album"); ask(false); undone(); seq++; el.classList.remove("go"); setTimeout(() => { if (front()) return; grid.innerHTML = ""; pw.innerHTML = ""; av.classList.remove("on", "ask"); S.at = -1; }, 500); }   // (nothing of them stays in memory)

  /** one photo, big: from where the small one was (a tap), or sliding in from the side it comes from */
  function big(i, from, dir) {
    const p = S.l[i]; if (!p) return; if (locked()) { if (W.FaridaUI) FaridaUI.show("face"); return; } ask(false); S.at = i; const n = ++seq, was = pw.lastElementChild, im = D.createElement("img"); im.alt = ""; im.src = `photo/${p.id}.jpg`;
    av.querySelector(".cap").textContent = when(p.t); av.querySelector(".older").classList.toggle("off", i >= S.l.length - 1); av.querySelector(".newer").classList.toggle("off", i <= 0);
    const go = () => {
      if (n !== seq) return; pw.appendChild(im);
      if (was) { const o = was.animate([{ transform: "none", opacity: 1 }, { transform: dir ? `translateX(${dir * 26}vw)` : "scale(.94)", opacity: 0 }], { duration: 320, easing: EOUT, fill: "forwards" }); o.onfinish = () => was.remove(); setTimeout(() => was.remove(), 500); }
      let a = [{ transform: dir ? `translateX(${-dir * 26}vw)` : "scale(.9)", opacity: 0 }, { transform: "none", opacity: 1 }];
      if (from) { const r = from.getBoundingClientRect(), b = im.getBoundingClientRect(); if (r.width && b.width) a = [{ transform: `translate(${r.left + r.width / 2 - b.left - b.width / 2}px, ${r.top + r.height / 2 - b.top - b.height / 2}px) scale(${Math.max(r.width / b.width, r.height / b.height)})`, opacity: .4 }, { transform: "none", opacity: 1 }]; }
      im.animate(a, { duration: 420, easing: EIN }); av.classList.add("on");
    };
    (im.decode ? im.decode() : new Promise((k, x) => { im.onload = k; im.onerror = x; })).then(go, () => { if (n !== seq) return; err(new Error("photo " + p.id + " doesn't open"), "album"); say("الصورة دي مش بتفتح"); });
  }
  function step(d) { const i = S.at + d; if (S.at < 0 || i < 0 || i >= S.l.length) return false; big(i, null, d > 0 ? 1 : -1); return true; }
  function small() { ask(false); seq++; S.at = -1; av.classList.remove("on"); setTimeout(() => { if (S.at < 0) pw.innerHTML = ""; }, 400); }

  /** the question; nothing is taken away before its «أيوه» */
  function ask(on, by) { clearTimeout(askT); S.ok = null; S.askAt = on && S.at >= 0 ? Date.now() : 0; S.askBy = S.askAt ? by || "tap" : ""; av.classList.toggle("ask", !!S.askAt); if (S.askAt) { undone(); askT = setTimeout(asked0, ASK_MS); } }
  function asked0() { if (S.ok && Date.now() - S.ok.t < OK_MS) askT = setTimeout(asked0, OK_MS); else ask(false); }   // (his «أيوه» is on its way to be done)
  /** → was it taken away */
  function cut(said) {
    const p = S.l[S.at]; if (!p || !(said || asking())) return false; ask(false);
    let r = "err no bridge"; try { r = NAT && NAT.photoTrash ? String(NAT.photoTrash(p.id)) : r; } catch (e) { err(e, "album delete"); }
    if (!/^ok /.test(r)) { err(new Error("not deleted: " + r), "album"); say("ماعرفتش أمسحها، هي لسه مكانها"); return false; }
    S.cut++; S.gones = S.gones.concat({ name: r.slice(3).trim(), t: Date.now(), at: p.t }).slice(-40); const i = S.at, im = pw.lastElementChild; seq++;
    const b = av.querySelector(".bin").getBoundingClientRect(), q = im && im.getBoundingClientRect(); if (im && q.width) { const o = im.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${b.left + b.width / 2 - q.left - q.width / 2}px, ${b.top + b.height / 2 - q.top - q.height / 2}px) scale(.05)`, opacity: .2 }], { duration: 320, easing: EOUT, fill: "forwards" }); o.onfinish = () => im.remove(); setTimeout(() => im.remove(), 500); }
    S.l.splice(i, 1); S.n = S.l.length; S.at = -1; const t = [...grid.children].find((x) => x.dataset.id === p.id); if (t) t.remove(); if (!S.l.length) grid.innerHTML = none(); foot(); setTimeout(() => { if (!front()) return; if (S.l.length) big(Math.min(i, S.l.length - 1)); else small(); }, 340);
    offer("اتمسحت"); return true;
  }
  function offer(t) { un.querySelector("span").textContent = t; un.classList.remove("on"); void un.offsetWidth; un.classList.add("on"); clearTimeout(unT); unT = setTimeout(undone, UNDO_MS); }
  function undone() { clearTimeout(unT); if (un) un.classList.remove("on"); }
  /** the last one taken away comes back, and the one before it is offered; all = every one of the last day («رجّعي الصور اللي اتمسحت») → did it */
  function back(by, all) {
    undone(); const l = all ? outs().filter((x) => Date.now() - x.t < 24 * 3600000).slice(0, 40) : [], g = gone(), put = (name) => { let r = "err no bridge"; try { r = NAT && NAT.photoBack ? String(NAT.photoBack(name)) : r; } catch (e) { err(e, "album back"); } if (!/^ok/.test(r) && !/nothing there/.test(r)) err(new Error("not back: " + r), "album"); if (/^ok/.test(r)) S.back++; return r; };
    if (all && l.length > 1) { S.gones = []; let k = 0; const go = () => { if (k < l.length) { put(l[k++].n); setTimeout(go, 120); } else { read(); if (front()) draw(); } }; if (front()) small(); go(); return true; }   // (one by one: each is a file to write, and her face lives on this thread)
    if (!/^ok/.test(put(g ? g.name : ""))) { if (by !== "voice") say("ماعرفتش أرجّعها"); return false; }
    if (g) S.gones.pop(); read(); if (!front()) return true; const was = S.at, top = grid.scrollTop; draw(); grid.scrollTop = top; const i = g ? S.l.findIndex((x) => Math.abs(x.t - g.at) < 1500) : -1;
    if (i >= 0 && (by !== "tile" || was >= 0)) big(i); else if (by === "tile") say("رجعت مكانها"); const n = S.gones.filter((x) => Date.now() - x.t < BACK_MS).length; if (n && by !== "tile") offer(n === 1 ? "فاضل واحدة ممسوحة" : "فاضل " + AR(n) + " ممسوحين"); return true;
  }

  // ---------------- by voice: his or a child's words → what is asked of the album, or null
  const flat = (t) => (W.FaridaLooks && FaridaLooks.flat ? FaridaLooks.flat(t) : " " + String(t || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[^\p{L}\p{N}]+/gu, " ").trim() + " ");
  const SEE = " (?:و)?(?:وريني|وريني|ورينا|وريهالي|وريهملي|وريهم|توريني|تورينا|تورهالي|هاتي|هاتيلي|هاتيلنا|افتحي|افتحيلي|افتحيلنا|تفتحي|طلعي|طلعيلي|طلعيلنا|اعرضي|شوفي|عايز(?:ه|ين)?|عاوز(?:ه|ين)?|نفسي|اشوف|نشوف|فين|راحت فين|راحوا فين|نتفرج|اتفرج) ",
    PICS = " (?:عل[يى] |في )?(?:الصور|صورنا|صوري|صورك|الالبوم|البوم|البومنا|البوم الصور|المعرض|الاستوديو|عالصور|صور (?:العيال|الولاد|الاولاد|البنات|العيله)) ", PIC = " (?:عل[يى] )?(?:(?:ا?خر )?(?:الصوره|صوره|صورتي|صورتنا|صورتك)|الصوره|صورتي|صورتنا|صورتك) ";
  const SEEP = new RegExp(SEE.trimEnd() + "(?: \\S+){0,3}?" + PICS), SEE1 = new RegExp(SEE.trimEnd() + "(?: \\S+){0,3}? (?:الصوره|صورتي|صورتنا|اخر صوره|الصوره اللي) "), WIPE = / (?:و)?(?:امسحي|امسحيلي|امسحيلنا|تمسحي|تمسحيلي|احذفي|تحذفي|امسح|نمسح) /, ANYPIC = new RegExp(PICS + "|" + PIC),
    NOTMINE = / (?:كاميرا|الكاميرا|كاميرات|الكاميرات|الباب|الجراج|\S*تلفزيون|\S*تليفزيون|\S*شاشه|موبايل\S*|الموبايل|تليفون\S*|التليفون|الفون|جوجل|النت|انستجرام|فيسبوك|واتس\S*|رسمه|الرسمه|رسمتي|الكتاب|البطاقه|الباسبور|جواز) /, SHE = / (?:اللي )?(?:خدتيها|صورتيها|صورتيهم|اخدتيها|خدتيهم|اتصورناها|صورناها|اتصورتها) /,
    SAID = / (?:بابا|ماما) (?:قال|قالت|قالي|قالتلي)| (?:كنت|كان|كانت|امبارح كنا|ليه|لو(?! سمحت)) /, NEVER = / (?:متمسحيش|ماتمسحيش|تمسحيش|متمسحيهاش|ماتمسحيهاش|بلاش|مش عايز(?:ه|ين)? (?:امسح|نمسح|تمسحي)) /;
  // right after a photo, or with one big on her screen, «it» is that photo
  const IT = /^ (?:(?:يا|فريده|طب|طيب|بقي|كده|يلا|لا|لو|سمحتي|ممكن|عايز|عايزه|عايزين|عاوز|عاوزه|عاوزين|خليني|نفسي) )*(?:وريهالي|وريهالنا|وريهاني|توريهالي|وريني اياها|اشوفها|نشوفها|(?:وريني|ورينا|اشوف|نشوف|شوف) (?:انا |احنا )?(?:طلعت|طلعنا|اتصورت|اتصورنا|شكلي|شكلنا)(?: (?:فيها|في الصوره|ازاي|ايه))*)(?: (?:يا|فريده|تاني|كده|بقي|كمان|لو|سمحتي|ازاي))* $/, IT_OUT = /^ (?:\S+ ){0,4}(?:امسحيها|امسحيهالي|تمسحيها|احذفيها|شيليها)(?: (?:يا|فريده|بقي|كده|لو|سمحتي|خلاص|دي|وحشه|مش|حلوه|تاني|وصوريني|وصورينا))* $/;
  // the yes to «أمسح الصورة دي؟»: a bare «أيوه» only when she asked it aloud (the bin's question is answered by a finger, or with the word itself): «تمام», «ماشي», «أوكي» are said all day long to others
  const YES = /^ (?:(?:يا|فريده|بقي|يلا|طب|طيب) )*(?:ايوه|ايوا|اه|اها|اكيد|yes)(?: (?:يا|فريده|بقي|يلا|خلاص|طبعا|ايوه|اه|عادي|ماشي))* $/, YESW = /^ (?:(?:يا|فريده|بقي|يلا|طب|طيب|خلاص|ايوه|ايوا|اه|اكيد|طبعا|ماشي|تمام|اوكي|لا|لاء|بس|معلش) )*(?:امسحيها|امسحي|امسحها|احذفيها)(?: (?:يا|فريده|بقي|يلا|خلاص|طبعا|دي|ايوه|اه|عادي|الصوره|لو|سمحتي))* $/, NOPE = /^ (?:(?:يا|فريده|بقي|طب|طيب) )*(?:لا|لاء|لأ|خليها|سيبيها|بلاش|خلاص|متمسحيهاش|ماتمسحيهاش|متمسحيش|ماتمسحيش|no)(?: \S+){0,4} $/,
    OLDER = /^ (?:(?:يا|فريده|طب|طيب|هاتي|وريني|ورينا|و) )*(?:اللي بعدها|اللي بعديها|اللي بعد كده|التانيه|الجايه|غيرها|واحده تانيه|كمان واحده|اللي وراها|next)(?: (?:يا|فريده|بقي|كمان))* $/, NEWER = /^ (?:(?:يا|فريده|طب|طيب|هاتي|وريني|ورينا|ارجعي|رجعي) )*(?:اللي قبلها|اللي فاتت|السابقه|لورا|previous)(?: (?:يا|فريده|بقي))* $/,
    SHUT = / (?:اقفلي|اقفلي لي|قفلي|شيلي|سيبي|خلاص|كفايه) (?:\S+ )?(?:الصور|الصوره|الالبوم|البوم الصور|صور|المعرض) /, BACKW = / (?:رجعي|رجعيلي|رجعيلنا|ترجعي|رجعيها|رجعيهالي|هاتيها تاني) /, BACK1 = /^ (?:(?:يا|فريده|لا|لاء|طب|طيب|خلاص|بقي|معلش|استني|يوه) )*(?:رجعيها|رجعيهالي|رجعيهالنا|هاتيها تاني)(?: (?:يا|فريده|تاني|بقي|مكانها|لو|سمحتي|خلاص))* $/, WASPIC = / (?:الصوره|الصور|صورتي|صورتنا|صورنا|صوري) /, WIPED = / (?:اللي )?(?:اتمسحت|اتمسحوا|مسحتيها|مسحتيهم|مسحناها|مسحتها|مسحناهم|الممسوحه|الممسوحين) /;
  function asked(text) {
    const t = flat(text), w = t.trim().split(" "), on = front(); if (!w[0] || w.length > 14 || !NAT || !NAT.photosList) return null;
    if (asking()) {
      if (NEVER.test(t)) return { no: true }; if (YESW.test(t)) return / (?:لا|لاء) /.test(t) ? { del: true } : { yes: true }; if (NOPE.test(t)) return { no: true };   // («لأ امسحيها»: asked once more)
      if (YES.test(t)) return Date.now() - S.askAt < 900 ? null : S.askBy === "voice" ? { yes: true, bare: true } : { more: true };
    }
    const g = gone(); if (g && BACK1.test(t) && (on || Date.now() - g.t < 90000)) return { back: true };
    if (on && S.at >= 0) { if (OLDER.test(t)) return { step: 1 }; if (NEWER.test(t)) return { step: -1 }; }
    if (on && SHUT.test(t)) return { shut: true };
    if ((NOTMINE.test(t) && !SHE.test(t)) || SAID.test(t)) return null;
    if (BACKW.test(t) && WASPIC.test(t) && WIPED.test(t)) return / (?:الصور|صورنا|صوري|كل|كلهم|كلها) /.test(t) ? { back: true, all: true } : { back: true };
    if (g && BACKW.test(t) && WASPIC.test(t) && w.length <= 8) return { back: true };
    if (NEVER.test(t)) return null;
    if (WIPE.test(t) && ANYPIC.test(t)) return / (?:كل|كلها|كلهم|جميع) /.test(t) || (PICS.trim() && / (?:الصور|صورنا|صوري) /.test(t) && !/ (?:دي|الصوره) /.test(t)) ? { all: true } : { del: true };
    if (WIPE.test(t) && on && S.at >= 0 && w.length <= 5 && / (?:دي|ديه|هنا) /.test(t)) return { del: true };
    if (itNow() && !SAID.test(t) && IT_OUT.test(t)) return { del: true };
    if (!on && lately() && IT.test(t)) return { last: true };
    if (SEEP.test(t) || (/ (?:الالبوم|البوم) /.test(t) && w.length <= 4)) return { show: true };
    if (SEE1.test(t) && (SHE.test(t) || / (?:اخر|دلوقتي|دي) /.test(t) || lately())) return { last: true };
    return null;
  }
  /** a photo was taken a moment ago: «وريني الصورة» is that one */
  const lately = (ms) => { const q = W.Photo && Photo.last; return !!(q && Date.now() - q.at < (ms || 10 * 60000)); };
  /** «امسحيها»: the one that is big on the screen, or was just taken with nothing else between (else it is a drawing, a reminder) */
  const busy = (o) => { try { return !!(o && (typeof o.busy === "function" ? o.busy() : o.busy)); } catch (e) { return false; } };
  const itNow = () => (front() && S.at >= 0) || (lately(75000) && (!W.FaridaUI || FaridaUI.mode === "face" || front()) && !busy(W.Ink) && !busy(W.Draw) && !busy(W.FaridaGames));
  let turn = -1;
  /** what she says with it, word for word; true at the moment it is said */
  function line(q) {
    if (locked() && !q.shut && !q.no) return "صور البيت بفتحها هنا وصاحبي قدامي بس."; const one = (l) => { turn++; return l[turn % l.length]; }; if (q.show || q.last || q.del || q.all) read(); const n = S.l.length;
    if (q.yes) { const p = S.l[S.at]; S.ok = p ? { id: p.id, t: Date.now() } : null; return one(["حاضر، بمسحها أهو.", "ماشي، بمسحها."]); } if (q.more) return "لو عايزين تمسحوها قولوا امسحيها."; if (q.no) return one(["خلاص، سيبتها مكانها.", "ماشي، هي مكانها."]);
    if (q.back) return q.all && outs().filter((x) => Date.now() - x.t < 24 * 3600000).length > 1 ? "حاضر، برجّعهم كلهم أهو." : gone() ? one(["أهي رجعت مكانها!", "رجّعتها، أهي!"]) : "ثانية، بشوف لو أقدر أرجّعها."; if (q.shut) return "حاضر.";
    if (q.step) return S.at + q.step >= 0 && S.at + q.step < n ? (q.step > 0 ? "أهي اللي بعدها!" : "أهي اللي قبلها!") : q.step > 0 ? "دي آخر صورة عندي." : "دي أول واحدة.";
    if (!n) return S.bad ? "الصور مش راضية تفتح دلوقتي." : "لسه ما صورتش حد! قولولي صوريني، وأنا أصوركم.";
    if (q.all) return "مش بمسحهم كلهم مرة واحدة. أهي الصور، نقّوا واحدة وأنا أمسحها."; if (q.del) return "أمسح الصورة دي بجد؟";
    if (q.last) return one(["أهي الصورة، بصوا!", "أهي آخر صورة صورتها!"]); return n === 1 ? "أهي الصورة اللي عندي!" : one(["أهي صورنا! دوسوا على أي صورة تكبر.", "أهو ألبوم الصور قدامكم!", "أهي الصور كلها، بصوا!"]);
  }
  /** … and it is done → "" or, when it couldn't be, what she says about it */
  function go(q, by) {
    if (locked() && !q.shut && !q.no) return ""; S.shut = false; const UI = W.FaridaUI; if (by === "voice") { S.voice++; if (front() && UI.stay) UI.stay(60000); } const open = (w) => { if (!front()) { S.want = w && Object.assign({ t: Date.now() }, w); if (UI) UI.show("album"); return; } draw(); el.classList.add("go"); if (!w) return small(); big(Math.min(w.at || 0, S.l.length - 1)); if (w.ask) ask(true, by); };
    if (q.yes) { const k = S.ok, p = S.l[S.at]; S.ok = null; return k && p && k.id === p.id && Date.now() - k.t < OK_MS && cut(true) ? "" : "ماعرفتش أمسحها، هي لسه مكانها."; }
    if (q.more) { if (asking()) ask(true, S.askBy); return ""; } if (q.no) { ask(false); return ""; }
    if (q.back) return back("voice", q.all) ? "" : "مفيش صورة ممسوحة أرجّعها."; if (q.shut) { if (UI) UI.show("face"); return ""; }
    if (q.step) { step(q.step); return ""; }
    read(); if (!S.l.length) return "";
    if (q.del) { if (front() && S.at >= 0) ask(true, by); else open({ at: 0, ask: true, by }); return ""; }
    open(q.last ? { at: 0 } : null); return "";
  }

  W.FaridaAlbum = { S, asked, line, go, read, when, ask, cut, back, step, big, get on() { return front(); }, get asking() { return asking(); },
    /** for her heartbeat: opened . by voice . taken away . brought back . how many there are (- = not read yet) */
    hb: () => [S.opened, S.voice, S.cut, S.back, S.n < 0 ? "-" : S.n].join(".") };
  try { if (!P || P.stub) return; build(); } catch (e) { err(e, "album start"); }
})();
