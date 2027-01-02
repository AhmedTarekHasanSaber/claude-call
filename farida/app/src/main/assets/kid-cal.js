// kid-cal.js: the calendar («النتيجة») on a person's own phone (Dec 31, he asked: «الحاجات المتأخرة نزلها في النسخة الجديدة زي: الكاميرات، النتيجة، النشرة، الاجتماعات»): its switch in «أماكني».
// A month on the whole screen, Saturday first, the Hijri day small under each; today is lit; the arrows or a finger along it turn the month; a touch on a day says it in words. It opens from a small
// chip with today's number, or by «وريني النتيجة». All of it is worked out here: nothing is asked of the house or the internet. The tablet and the car have none of it.
(function (W) {
  "use strict";
  const X = W.FaridaKid, D = W.document, P = W.FaridaPlug;
  if (!X || !X.on || !X.f || !X.f.cal || !P || !P.screen) return;
  const MON = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"], DAY = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"], ORD = [6, 0, 1, 2, 3, 4, 5];
  const HIJ = ["محرم", "صفر", "ربيع الأول", "ربيع الآخر", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"], IN = "cubic-bezier(.22,1,.36,1)";
  const now = () => new Date(), hij = (d) => { try { const h = W.Prayer && W.Prayer.hijri ? W.Prayer.hijri(d) : null; return h && h.d && h.m ? h : null; } catch (e) { return null; } };
  const arrow = (l) => '<svg viewBox="0 0 256 256" aria-hidden="true"><path d="' + (l ? "M168.49,199.51a12,12,0,0,1-17,17l-80-80a12,12,0,0,1,0-17l80-80a12,12,0,0,1,17,17L97,128Z" : "M184.49,136.49l-80,80a12,12,0,0,1-17-17L159,128,87.51,56.49a12,12,0,1,1,17-17l80,80A12,12,0,0,1,184.49,136.49Z") + '"/></svg>';
  const st = D.createElement("style"); st.textContent = `
#screen-cal{direction:rtl;background:#080c14;color:#eef2f8;font-family:Manrope,system-ui,sans-serif}
#screen-cal .eyespot{position:absolute;margin:0;left:3vw;top:4vh;width:15vw;height:20vh}
#screen-cal .cin{position:absolute;left:21vw;right:9vw;top:3vh;bottom:3vh;display:flex;flex-direction:column}
#screen-cal .chead{display:flex;align-items:center;gap:1.4vw;height:13vh;flex:none}#screen-cal .chead b{font-size:7vh;font-weight:800;line-height:1.1}#screen-cal .chead small{font-size:3.8vh;font-weight:600;color:#9fb0c8;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#screen-cal .chead button{width:max(44px,11vh);height:max(44px,11vh);flex:none;border-radius:50%;border:1px solid #263247;background:#121a29;color:#dfe8f7;display:flex;align-items:center;justify-content:center;transition:transform .16s,background .22s}#screen-cal .chead button:active{transform:scale(.92);background:#1d2940}#screen-cal .chead svg{width:5vh;height:5vh;fill:currentColor}
#screen-cal .cgrid{flex:1;min-height:0;display:grid;grid-template-columns:repeat(7,1fr);grid-auto-rows:1fr;gap:.9vh .7vw}#screen-cal .cgrid.r{animation:calr .42s ${IN}}#screen-cal .cgrid.l{animation:call .42s ${IN}}
@keyframes calr{from{opacity:0;transform:translateX(5vw)}}@keyframes call{from{opacity:0;transform:translateX(-5vw)}}
#screen-cal .cgrid i{font-style:normal;font-size:3.5vh;font-weight:700;color:#8ba0be;text-align:center;align-self:end;padding-bottom:.6vh}#screen-cal .cgrid i.f{color:#7fd6c2}
#screen-cal .cgrid button{border:0;border-radius:2.2vh;background:#111827;color:#eef2f8;font:700 4.9vh/1.1 Manrope,system-ui,sans-serif;padding:0;min-height:0;display:flex;flex-direction:column;align-items:center;justify-content:center}#screen-cal .cgrid button.f{background:#10211f}#screen-cal .cgrid button small{font-size:2.7vh;font-weight:600;color:#8395af;line-height:1.1}
#screen-cal .cgrid button.on{box-shadow:inset 0 0 0 2px #7cc4ff}#screen-cal .cgrid button.today{background:#2f6fe0;color:#fff}#screen-cal .cgrid button.today small{color:#dbe8ff}
#screen-cal .csay{height:9vh;flex:none;display:flex;align-items:center;justify-content:center;font-size:4vh;font-weight:700;color:#cfe0f7}
#faceCal{left:auto;right:12px;transform:translateY(2vh);display:flex;gap:.5em;direction:ltr}#faceCal b{font-weight:800}#faceCal i{width:1px;height:1em;background:#3a3a3a}body.face #faceCal{transform:none}`;
  (D.head || D.documentElement).appendChild(st);
  const el = D.createElement("section"); el.setAttribute("aria-label", "Calendar"); el.setAttribute("data-nodbl", "1");
  el.innerHTML = '<div class="eyespot"></div><div class="cin"><div class="chead"><button data-c="-1" aria-label="Previous month">' + arrow(false) + '</button><b></b><small></small><button data-c="1" aria-label="Next month">' + arrow(true) + '</button></div><div class="cgrid"></div><div class="csay"></div></div>';
  const grid = el.querySelector(".cgrid"), head = el.querySelector("b"), sub = el.querySelector(".chead small"), line = el.querySelector(".csay"); let at = now(), on = "";
  const key = (d) => d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate();
  function words(d) { const h = hij(d), t = now(), n = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12) - new Date(t.getFullYear(), t.getMonth(), t.getDate(), 12)) / 86400000);
    return (n === 0 ? "النهارده " : n === 1 ? "بكرة " : n === -1 ? "إمبارح " : "") + DAY[d.getDay()] + " " + d.getDate() + " " + MON[d.getMonth()] + (h ? " · " + h.d + " " + HIJ[h.m - 1] : ""); }
  function draw(way) {
    const y = at.getFullYear(), m = at.getMonth(), n = new Date(y, m + 1, 0).getDate(), t = key(now()), a = hij(new Date(y, m, 1)), z = hij(new Date(y, m, n));
    head.textContent = MON[m] + " " + y; sub.textContent = a && z ? HIJ[a.m - 1] + (z.m !== a.m ? " · " + HIJ[z.m - 1] : "") + " " + z.y : "";
    let h = ORD.map((d) => `<i${d === 5 ? ' class="f"' : ""}>${DAY[d].replace(/^ال/, "")}</i>`).join("");
    for (let d = 1; d <= n; d++) { const x = new Date(y, m, d), k = key(x), j = hij(x); h += `<button data-d="${d}" class="${x.getDay() === 5 ? "f " : ""}${k === t ? "today " : ""}${k === on ? "on" : ""}"${d === 1 ? ` style="grid-column:${ORD.indexOf(x.getDay()) + 1}"` : ""}>${d}${j ? `<small>${j.d}</small>` : ""}</button>`; }
    grid.innerHTML = h; grid.classList.remove("l", "r"); if (way) { void grid.offsetWidth; grid.classList.add(way > 0 ? "l" : "r"); }
  }
  const stay = () => { try { if (W.FaridaUI && W.FaridaUI.stay) W.FaridaUI.stay(90000); } catch (e) { /* its own hold */ } };
  function turn(n) { at = new Date(at.getFullYear(), at.getMonth() + n, 1); draw(n); stay(); }
  let x0 = null, slid = 0;
  el.addEventListener("pointerdown", (e) => { x0 = [e.clientX, e.clientY]; });
  el.addEventListener("pointerup", (e) => { if (!x0) return; const dx = e.clientX - x0[0], dy = e.clientY - x0[1]; x0 = null; if (Math.abs(dx) < W.innerWidth * .08 || Math.abs(dx) < Math.abs(dy) * 1.5) return; slid = Date.now(); turn(dx > 0 ? 1 : -1); });   // (right to left: the coming month is at the left)
  el.addEventListener("click", (e) => { e.stopPropagation(); if (Date.now() - slid < 350) return; const b = e.target.closest && e.target.closest("button"); if (!b) return; if (b.dataset.c) return turn(+b.dataset.c); const d = new Date(at.getFullYear(), at.getMonth(), +b.dataset.d); on = key(d); line.textContent = words(d); draw(); stay(); });
  P.screen("cal", { el, from: [.85, .5], hold: 90000, label: "النتيجة، التقويم (الشهر كله، ميلادي وهجري)", onShow: () => { at = now(); on = ""; line.textContent = words(at); draw(); } });
  // its chip on her face: today's number
  const chip = D.createElement("button"); chip.id = "faceCal"; chip.className = "chip"; chip.setAttribute("data-nodbl", "1"); chip.setAttribute("aria-label", "Calendar"); D.body.appendChild(chip);
  chip.addEventListener("click", () => { if (W.FaridaUI) W.FaridaUI.show("cal"); });
  // (Jan 2, he: the date and the weather together, the lowest of her icons: kid.js stands them in order) the weather = the house's own, `wx` in home.json; none yet, or older than three hours = the date alone
  let wx = null, wxAt = 0; P.on("home", (h) => { wx = h && h.wx && h.wx.t != null ? h.wx : null; wxAt = Date.now(); place(); });
  function place() {
    const t = String(now().getDate()), w = wx && Date.now() - wxAt < 3 * 3600000 ? wx : null, k = t + (w ? "|" + w.t + "|" + w.kind : "");
    if (chip.dataset.k !== k) { chip.dataset.k = k; chip.innerHTML = (w && W.wxIcon ? W.wxIcon(String(w.kind || "")) + "<span>" + Math.round(+w.t) + "°</span><i></i>" : "") + "<b>" + t + "</b>"; }
    if (X.col) X.col();
  }
  place(); setInterval(place, 3000); W.addEventListener("resize", place); W.addEventListener("load", place);
  W.FaridaKidCal = { words, turn, place, get month() { return at.getFullYear() + "-" + (at.getMonth() + 1); } };
})(window);
