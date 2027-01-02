// The TV's corner on his own phone (Jan 2, 2027, he sent a photo of the TV: «عايز نفس الستايل دوت على موبايل الادمن … لما ادوس على الساعه يخش على البانل بتاعت الساعه، التاريخ … الويذرد …»):
// the weather, the time big under it, the date under that, right edges together, at the top of «الرئيسية». Each opens its own page. The sky comes with the house's heartbeat (`sky`), its page asks the house (op "wx").
// The same drawing and the same three sizes as the TV (PhotoShow.java) and Farida's page (farida app.js corner3).
(function (W) {
  "use strict";
  const D = document, DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MONS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const ADAY = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"], AMON = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"], ORD = [6, 0, 1, 2, 3, 4, 5];
  const WORD = { clear: "صافي", clearnight: "صافي", partly: "غيوم متفرقة", partlynight: "غيوم متفرقة", cloudy: "غيوم", fog: "شبورة", rain: "مطر", snow: "تلج", storm: "رعد ومطر" };
  const two = (n) => String(n).padStart(2, "0"), h12 = (h) => h % 12 || 12, ap = (h) => (h < 12 ? "AM" : "PM"), en = () => D.documentElement.lang === "en";
  const time = (d) => `${h12(d.getHours())}:${two(d.getMinutes())} ${ap(d.getHours())}`, date = (d) => `${DAYS[d.getDay()]}, ${d.getDate()} ${MONS[d.getMonth()]}`;
  const dot = (x, y, r) => `<circle cx="${(+x).toFixed(1)}" cy="${(+y).toFixed(1)}" r="${r}"/>`;
  const sun = (x, y, r) => `<g fill="#FFC93C">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => dot(x + Math.cos(Math.PI * i / 4) * r * 1.7, y + Math.sin(Math.PI * i / 4) * r * 1.7, (r * .17).toFixed(1))).join("")}${dot(x, y, r)}</g>`;
  const moon = (x, y, r) => `<path fill="#FFE08A" d="M${x - r * .1} ${y - r}A${r} ${r} 0 1 0 ${x + r} ${y + r * .35}A${r * .95} ${r * .95} 0 0 1 ${x - r * .1} ${y - r}Z"/>`;
  const cloud = (c) => `<g fill="${c}">${dot(41.6, 53.8, 13.8)}${dot(63.1, 53.8, 11.7)}${dot(50, 45, 15.2)}<rect x="27" y="51.9" width="46" height="15.7" rx="7.8"/></g>`;
  function sky(k) {
    k = String(k || ""); const part = /^partly/.test(k), clear = /^clear/.test(k), at = part ? [33, 33, 17] : [50, 50, 26];
    const low = { rain: `<g fill="#6EA8FF">${dot(33, 80, 4.5)}${dot(50, 85, 4.5)}${dot(67, 80, 4.5)}</g>`, snow: `<g fill="#C9DCF5">${dot(33, 80, 5)}${dot(50, 85, 5)}${dot(67, 80, 5)}</g>`, storm: '<path fill="#FFC93C" d="M56 66 40 86h11l-6 14 19-24H53z"/>',
      fog: '<g stroke="#A9B6C6" stroke-width="6" stroke-linecap="round"><path d="M28 78h44M28 90h44"/></g>' }[k] || "";
    return `<svg class="cnsky" viewBox="0 0 100 100" aria-hidden="true">${clear || part ? (/night$/.test(k) ? moon : sun)(...at) : ""}${clear ? "" : cloud("var(--cncloud)")}${low}</svg>`;
  }
  let H = null, tick = 0;   // H = what app.js hands over: { house() the last heartbeat, ask(cmd) a question to the house }
  /** the sky of now: from the heartbeat, no older than three hours */
  function now3() { const h = H && H.house() || {}, s = h.sky; return Array.isArray(s) && s[0] != null && Date.now() / 1000 - (h.t || 0) < 3 * 3600 ? { t: Math.round(s[0]), kind: s[1] } : null; }
  const wxIn = (w) => (w ? sky(w.kind) + `<b>${w.t}°</b>` : "");
  const html = () => { const d = new Date(), w = now3(); return `<div class="cncor" dir="ltr" translate="no"><button id="cnwx" aria-label="الجو"${w ? "" : " hidden"}>${wxIn(w)}</button><button id="cntime" aria-label="الساعة">${time(d)}</button><button id="cndate" aria-label="التاريخ">${date(d)}</button></div>`; };
  function draw() {
    const d = new Date(), put = (i, v) => { const e = D.getElementById(i); if (e && e.dataset.v !== v) { e.dataset.v = v; if (i === "cnwx") { e.innerHTML = v; e.hidden = !v; } else e.textContent = v; } };
    put("cntime", time(d)); put("cndate", date(d)); put("cnwx", wxIn(now3()));
  }
  function page(cls, title, body) {
    const s = D.createElement("div"); s.innerHTML = `<div class="sheet-bg show"></div><div class="sheet show cnpage ${cls}"><div><h3>${title}</h3>${body}</div></div>`;
    const close = () => s.remove(); s.querySelector(".sheet-bg").onclick = close; D.body.appendChild(s); return s;
  }
  function clock() {
    const s = page("cnclock", "الساعة", `<svg class="cndial" viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="96" class="f"/>${Array.from({ length: 60 }, (_, i) => `<path class="${i % 5 ? "m" : "h"}" d="M100 ${i % 5 ? 10 : 9}V${i % 5 ? 14 : 20}" transform="rotate(${i * 6} 100 100)"/>`).join("")}<path class="hh" d="M100 108V54"/><path class="mm" d="M100 110V30"/><path class="ss" d="M100 116V24"/><circle cx="100" cy="100" r="4.5" class="c"/></svg><div class="cnbig" dir="ltr"></div><div class="cnsub"></div>`);
    const q = (x) => s.querySelector(x), go = () => { if (!s.isConnected) return; const d = new Date(), S = d.getSeconds(), M = d.getMinutes(), h = d.getHours();
      q(".hh").setAttribute("transform", `rotate(${(h % 12) * 30 + M / 2} 100 100)`); q(".mm").setAttribute("transform", `rotate(${M * 6 + S / 10} 100 100)`); q(".ss").setAttribute("transform", `rotate(${S * 6} 100 100)`);
      q(".cnbig").innerHTML = `${h12(h)}:${two(M)}<i>:${two(S)}</i> <small>${ap(h)}</small>`; q(".cnsub").textContent = en() ? date(d) : `${ADAY[d.getDay()]} ${d.getDate()} ${AMON[d.getMonth()]} ${d.getFullYear()}`; setTimeout(go, 1000 - d.getMilliseconds() + 8); }; go();
  }
  const hij = (d, o) => { try { return new Intl.DateTimeFormat((en() ? "en" : "ar") + "-u-ca-islamic-umalqura-nu-latn", o).format(d); } catch (e) { return ""; } };
  function cal() {
    let at = new Date(), on = new Date(); const s = page("cncal", "التاريخ", '<div class="cnmon"><button data-c="-1" aria-label="الشهر اللي فات">›</button><b></b><button data-c="1" aria-label="الشهر الجاي">‹</button></div><div class="cnhij"></div><div class="cngrid"></div><div class="cnsub"></div>'), q = (x) => s.querySelector(x);
    const go = () => { const y = at.getFullYear(), m = at.getMonth(), n = new Date(y, m + 1, 0).getDate(), t = new Date().toDateString();
      q(".cnmon b").textContent = (en() ? MONS : AMON)[m] + " " + y; q(".cnhij").textContent = [hij(new Date(y, m, 1), { month: "long" }), hij(new Date(y, m, n), { month: "long", year: "numeric" })].filter((x, i, a) => x && a.indexOf(x) === i).join(" · ");
      let h = ORD.map((d) => `<i>${en() ? DAYS[d].slice(0, 3) : ADAY[d].replace(/^ال/, "")}</i>`).join("");
      for (let d = 1; d <= n; d++) { const x = new Date(y, m, d); h += `<button data-d="${d}" class="${x.toDateString() === t ? "today " : ""}${x.toDateString() === on.toDateString() ? "on" : ""}"${d === 1 ? ` style="grid-column:${ORD.indexOf(x.getDay()) + 1}"` : ""}>${d}<small>${hij(x, { day: "numeric" }).replace(/[^0-9]/g, "")}</small></button>`; }
      q(".cngrid").innerHTML = h; q(".cnsub").textContent = (en() ? date(on) : `${ADAY[on.getDay()]} ${on.getDate()} ${AMON[on.getMonth()]}`) + " · " + hij(on, { day: "numeric", month: "long" }); };
    s.addEventListener("click", (e) => { const b = e.target.closest("[data-c],[data-d]"); if (!b) return; if (b.dataset.c) at = new Date(at.getFullYear(), at.getMonth() + +b.dataset.c, 1); else on = new Date(at.getFullYear(), at.getMonth(), +b.dataset.d); go(); }); go();
  }
  const hm = (x) => { const m = /(\d\d?):(\d\d)/.exec(String(x || "")); return m ? `${h12(+m[1])}:${m[2]} ${ap(+m[1])}` : "—"; };
  function weather() {
    const s = page("cnwx", "الجو", '<div class="cnin"></div>'), box = s.querySelector(".cnin"); let kept = null; try { kept = JSON.parse(localStorage.getItem("wxFull") || "null"); } catch (e) { /* none kept */ }
    const put = (w, at) => { const n = w.now || {}, a = w.air || {}, d0 = (w.days || [])[0] || {}, cell = (k, v) => (v == null || v === "—" ? "" : `<div><small>${k}</small><b dir="ltr">${v}</b></div>`);
      box.innerHTML = `<div class="cnnow">${sky(n.kind)}<b dir="ltr">${Math.round(n.t)}°</b><span><b>${WORD[n.kind] || ""}</b>${n.feels != null ? `<small>كأنها <bdi>${Math.round(n.feels)}°</bdi></small>` : ""}</span></div>
        <div class="cncells">${cell("الرطوبة", n.hum != null ? n.hum + "%" : null)}${cell("الهوا", n.wind != null ? Math.round(n.wind) + " km/h" : null)}${cell("جودة الهوا", a.aqi)}${cell("الشروق", d0.rise ? hm(d0.rise) : null)}${cell("الغروب", d0.set ? hm(d0.set) : null)}</div>
        <div class="sec">الساعات الجاية</div><div class="cnhours">${(w.hours || []).slice(0, 24).map((h, i) => `<div><small>${i ? `<bdi dir="ltr">${h12(parseInt(h.h, 10))} ${ap(parseInt(h.h, 10))}</bdi>` : "دلوقتي"}</small>${sky(h.kind)}<b dir="ltr">${h.t == null ? "—" : h.t + "°"}</b><em>${h.pop >= 20 ? h.pop + "%" : ""}</em></div>`).join("")}</div>
        <div class="sec">الأسبوع</div><div class="cndays">${(w.days || []).slice(0, 7).map((d, i) => { const x = new Date(d.d + "T12:00:00"); return `<div><span>${i ? (en() ? DAYS : ADAY)[x.getDay()] : "النهارده"}</span>${sky(d.kind)}<em>${d.pop >= 20 ? d.pop + "%" : ""}</em><b dir="ltr">${d.hi == null ? "" : d.hi + "°"}</b><small dir="ltr">${d.lo == null ? "" : d.lo + "°"}</small></div>`; }).join("")}</div><div class="cnsub">${"من البيت الساعة "}<bdi>${time(new Date(at))}</bdi></div>`; };
    if (kept && kept.w && Date.now() - kept.at < 6 * 3600e3) put(kept.w, kept.at); else { kept = null; box.innerHTML = '<div class="cnsub">بجيب الجو من البيت…</div>'; }
    H.ask({ op: "wx" }).then((b) => { if (!b || !b.wx || !b.wx.now || b.wx.now.t == null) throw new Error("none"); const at = Date.now(); localStorage.setItem("wxFull", JSON.stringify({ w: b.wx, at })); if (s.isConnected) put(b.wx, at); })
      .catch(() => { if (s.isConnected && !kept) box.innerHTML = '<div class="cnsub">الجو مش واصل من البيت دلوقتي. جرّب تاني بعد شوية.</div>'; });
  }
  W.Corner = { html, draw, sky, bind(h) { H = h; draw(); const on = (i, f) => { const e = D.getElementById(i); if (e) e.onclick = f; }; on("cnwx", weather); on("cntime", clock); on("cndate", cal); clearInterval(tick); tick = setInterval(draw, 1000); } };
})(window);
