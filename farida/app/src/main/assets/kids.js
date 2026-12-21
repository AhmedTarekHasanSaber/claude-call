// Farida 24.11 (Dec 21, he said: «تشغل فيلم كارتون للاولاد فالبيت علي برنامج plex سواء عشوائي او من اختيارهم و تتفاعل
// معاهم و تطلعلهم صور مثلا من الافلام تعرضها عليهم»): her children's corner on the tablet.
//   Kids.posters(list)  a row of posters from his Plex (her tool «cartoon» list / random); a child taps one = it plays
//                       on the TV (and she is told, in the talk, which one they chose)
//   Kids.pictures(p)    a few pictures of one film, one after the other (its backdrop, poster, episodes)
//   Kids.hide()         back to her face
// The pictures come from the NAS (the house's Plex, nothing from the internet); nothing is kept on the tablet.
(function () {
  "use strict";
  if (window.Kids) return;
  const K = window.Kids = { shown: 0, taps: 0, slides: 0, items: [], onPick: null, open: false };
  const log = (m) => { try { window.FaridaLog ? FaridaLog("kids: " + m) : console.log("kids: " + m); } catch (e) {} };
  const css = document.createElement("style");
  css.textContent = "#kids{position:fixed;inset:0;z-index:11;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.82);" +
    "opacity:0;transition:opacity .42s cubic-bezier(.22,1,.36,1)}#kids.on{display:flex}#kids.in{opacity:1}" +
    "#kids .row{display:flex;gap:2.4vw;padding:0 3vw;overflow-x:auto;max-width:100vw;scroll-snap-type:x mandatory}" +
    "#kids .pc{flex:0 0 auto;width:20vw;max-width:220px;text-align:center;color:#eef;font:600 2.2vw/1.3 sans-serif;scroll-snap-align:center;" +
    "transform:translateY(30px) scale(.9);opacity:0;transition:transform .42s cubic-bezier(.22,1,.36,1),opacity .42s}" +
    "#kids.in .pc{transform:none;opacity:1}#kids .pc img,#kids .pc .ph{width:100%;aspect-ratio:2/3;border-radius:14px;object-fit:cover;" +
    "box-shadow:0 8px 24px rgba(0,0,0,.6);background:#223}#kids .pc .n{margin-top:.8vh;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    "#kids .pc b{position:absolute;margin:-1.4vw 0 0 -1.4vw;background:#3cf2e6;color:#012;border-radius:50%;width:3.6vw;height:3.6vw;" +
    "line-height:3.6vw;font-size:2vw}#kids .pc.pick img{outline:4px solid #3cf2e6}" +
    "#kids .slide{max-width:86vw;max-height:80vh;border-radius:18px;box-shadow:0 10px 40px rgba(0,0,0,.7);transition:opacity .42s,transform .42s;" +
    "opacity:0;transform:scale(.94)}#kids .slide.on{opacity:1;transform:none}#kids .cap{position:absolute;bottom:5vh;color:#eef;font:600 2.6vw sans-serif}";
  document.head.appendChild(css);
  const el = document.createElement("div"); el.id = "kids"; el.setAttribute("aria-hidden", "true");
  document.body.appendChild(el);
  let hideT = 0, slideT = 0;
  function openIt(ms) {
    clearTimeout(hideT); el.classList.add("on"); K.open = true;
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("in")));
    hideT = setTimeout(hide, ms || 60000);
  }
  function hide() {
    clearTimeout(hideT); clearTimeout(slideT);
    if (!K.open) return;
    el.classList.remove("in"); K.open = false;
    setTimeout(() => { if (!K.open) { el.classList.remove("on"); el.innerHTML = ""; } }, 340);
  }
  const esc = (t) => String(t || "").replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
  const okImg = (s) => typeof s === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
  /** a row of posters, numbered from 1 (so «رقم ٢» works too) */
  K.posters = function (list) {
    K.items = (list || []).slice(0, 12);
    if (!K.items.length) return false;
    el.innerHTML = '<div class="row">' + K.items.map((x, i) => '<div class="pc" data-i="' + i + '" style="transition-delay:' + (i * 60) + 'ms"><b>' + (i + 1) + "</b>" +
      (okImg(x.img) ? '<img alt="" src="' + x.img + '">' : '<div class="ph"></div>') + '<div class="n">' + esc(x.title) + "</div></div>").join("") + "</div>";
    K.shown++; openIt(90000); log("posters: " + K.items.length);
    return true;
  };
  K.mark = function (key) {
    const i = K.items.findIndex((x) => String(x.key) === String(key));
    el.querySelectorAll(".pc").forEach((p) => p.classList.toggle("pick", +p.dataset.i === i));
  };
  el.addEventListener("click", (ev) => {
    const pc = ev.target && ev.target.closest && ev.target.closest(".pc");
    if (!pc) { hide(); return; }
    const x = K.items[+pc.dataset.i]; if (!x) return;
    K.taps++; K.mark(x.key);
    try { if (window.Face) { Face.set("joy", 1500); Face.bounce(); } } catch (e) {}
    if (typeof K.onPick === "function") K.onPick(x);
  });
  /** pictures of one film, one after the other (4.5 s each), then back to her face */
  K.pictures = function (p) {
    const pics = (p && p.pics || []).filter(okImg);
    if (!pics.length) return false;
    clearTimeout(slideT);
    el.innerHTML = '<img class="slide" alt=""><div class="cap">' + esc(p.title) + "</div>";
    const img = el.querySelector(".slide");
    let i = 0;
    const next = () => {
      if (!K.open) return;
      if (i >= pics.length) { hide(); return; }
      img.classList.remove("on");
      setTimeout(() => { img.src = pics[i++]; K.slides++; requestAnimationFrame(() => img.classList.add("on")); slideT = setTimeout(next, 4500); }, i ? 340 : 0);
    };
    openIt(pics.length * 4900 + 2000); next();
    return true;
  };
  K.hide = hide;
})();
