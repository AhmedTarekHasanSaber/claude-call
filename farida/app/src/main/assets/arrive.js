// «بابا وصل البيت» on her screen (he said Dec 26: «لما اوصل لاي مكان يتفتح خريطه علي ال TV و ال Tablet فيها Pin بصورتي و فريده تتكلم تقولهم … بابا فالبيت / بابا فالشغل / بابا بيشتري الطلبات»;
// here «شغّل خريطة الوصول»; the look he chose: farida-car/arrive-mock.png, the light day map, his own picture in the pin, a white card with her eyes). Build 139.
// The house says «map» (talk.js runActs → FaridaArrive.show): the place, the lines of the map and his picture come from the house only (nas/farida/carplace.json, carmap.json,
// carpin.jpg: farida_map.py), the page draws them, nothing is kept here. 20 s, then her face. Not while she sleeps or in a meeting, and not where the tablet is away with him:
// the line is for those at home. Silent: the picture only.
(function () {
  "use strict";
  const W = window, D = document, P = W.FaridaPlug; if (!P || !P.screen) return;
  const HOUSE = '<svg viewBox="0 0 256 256"><path d="M224,120v96a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V164a4,4,0,0,0-4-4H108a4,4,0,0,0-4,4v52a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a16,16,0,0,1,4.69-11.31l80-80a16,16,0,0,1,22.62,0l80,80A16,16,0,0,1,224,120Z"/></svg>';
  const HOLD = 20000, C = { land: "#f4f3ef", green: "#c8e6c9", grey: "#e8eaed", water: "#aadaff", way: "#ffffff", edge: "#dadce0", big: "#f9c74f", bigEdge: "#eeb033", word: "#5f6368" };
  const S = W.FaridaArrive = { n: 0, why: "", last: null };
  let el, cv, tone = 0;
  const CSS = `#screen-arrive{background:${C.land};overflow:hidden}
#screen-arrive canvas{position:absolute;left:0;top:0;width:100%;height:100%;transform:scale(1.06);transition:transform .32s cubic-bezier(.5,0,.75,0)}#screen-arrive.go canvas{transform:none;transition:transform .42s cubic-bezier(.22,1,.36,1)}
#screen-arrive .dot{position:absolute;left:50%;top:50%;width:5vh;height:5vh;margin:-2.5vh 0 0 -2.5vh;border-radius:50%;background:rgba(26,115,232,.18)}#screen-arrive .dot::after{content:"";position:absolute;inset:1.5vh;border-radius:50%;background:#1a73e8;box-shadow:0 0 0 .4vh #fff}
#screen-arrive .pin{position:absolute;left:50%;top:50%;width:19vh;height:22vh;margin:-22vh 0 0 -9.5vh;opacity:0;transform:translateY(-14vh);transition:transform .32s cubic-bezier(.5,0,.75,0),opacity .32s}#screen-arrive.go .pin{opacity:1;transform:none;transition:transform .42s cubic-bezier(.22,1,.36,1) .3s,opacity .2s .3s}
#screen-arrive .pin::before{content:"";position:absolute;left:50%;bottom:0;margin-left:-2.4vh;border:2.4vh solid transparent;border-top:4.4vh solid #fff;border-bottom:0}
#screen-arrive .pin i{position:absolute;left:0;top:0;width:19vh;height:19vh;box-sizing:border-box;border-radius:50%;border:.8vh solid #fff;background:#dfe6ee center/cover no-repeat;box-shadow:0 .6vh 2vh rgba(0,0,0,.28);display:flex;align-items:center;justify-content:center}#screen-arrive .pin svg{width:11vh;height:11vh;fill:#3c5a80}
#screen-arrive .acard{position:absolute;left:3vw;right:3vw;bottom:5.5vh;height:21vh;border-radius:2.6vh;background:#fff;box-shadow:0 .6vh 3vh rgba(0,0,0,.2);direction:rtl;opacity:0;transform:translateY(8vh);transition:transform .32s cubic-bezier(.5,0,.75,0),opacity .32s}#screen-arrive.go .acard{opacity:1;transform:none;transition:transform .42s cubic-bezier(.22,1,.36,1),opacity .42s}
#screen-arrive .acard b{position:absolute;right:26vh;left:4vh;top:3.4vh;font:700 7.4vh/1.25 Manrope,system-ui,sans-serif;color:#202124;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#screen-arrive .acard small{position:absolute;right:26vh;bottom:2.8vh;font:500 3.4vh/1.2 Manrope,system-ui,sans-serif;color:#5f6368}
#screen-arrive .box{position:absolute;right:3vh;top:3.5vh;width:20vh;height:14vh;border-radius:2.6vh;background:#0b1419}
#screen-arrive .eyespot{position:absolute;left:auto;right:calc(3vw + 4.6vh);top:auto;bottom:11.2vh;margin:0;width:16.8vh;height:9.6vh}
#screen-arrive .home{position:absolute;width:7vh;height:7vh;margin:-3.5vh 0 0 -3.5vh;border-radius:50%;box-sizing:border-box;border:.5vh solid #fff;background:#1e8e5a;box-shadow:0 .4vh 1.4vh rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;opacity:0;transform:scale(.6);transition:transform .32s cubic-bezier(.5,0,.75,0),opacity .32s}#screen-arrive .home[hidden]{display:none}#screen-arrive.go .home{opacity:1;transform:none;transition:transform .42s cubic-bezier(.22,1,.36,1) .2s,opacity .2s .2s}#screen-arrive .home svg{width:4.2vh;height:4.2vh;fill:#fff}
#screen-arrive .home span{position:absolute;top:7vh;left:50%;transform:translateX(-50%);font:700 2.8vh/1.2 Manrope,system-ui,sans-serif;color:#1e6b46;white-space:nowrap;text-shadow:0 0 .5vh #fff,0 0 .5vh #fff,0 0 .8vh #fff}
#screen-arrive .alogo{position:absolute;left:3.5vh;top:3.5vh;width:14vh;height:14vh;border-radius:2.6vh;background:#eef1f4 center/cover no-repeat}#screen-arrive .alogo[hidden]{display:none}#screen-arrive.logo .acard b{left:20vh}#screen-arrive.logo .acard small{left:20vh;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#screen-arrive .home.pic{background-position:center;background-size:cover}#screen-arrive .home.pic svg{display:none}
#screen-arrive .osm{position:absolute;left:1.2vw;top:1.6vh;font:500 1.8vh/1 Manrope,system-ui,sans-serif;color:#70757a;direction:ltr}`;

  function build() {
    const st = D.createElement("style"); st.textContent = CSS; (D.head || D.documentElement).appendChild(st);
    el = D.createElement("section"); el.setAttribute("aria-label", "Arrival map"); el.setAttribute("data-nodbl", "1");
    el.innerHTML = '<canvas></canvas><div class="dot"></div><div class="home" hidden>' + HOUSE + '<span>البيت</span></div><div class="pin"><i></i></div><div class="acard"><div class="box"></div><b></b><small></small><i class="alogo" hidden></i></div><div class="eyespot"></div><div class="osm"></div>';
    cv = el.querySelector("canvas");
    P.screen("arrive", { el, from: [0, .8], hold: HOLD, onShow: () => { clearTimeout(tone); el.classList.remove("go"); void el.offsetWidth; el.classList.add("go"); }, onHide: () => { back(); el.classList.remove("go"); tone = setTimeout(wipe, 1500); } });
  }
  /** nothing of the place stays in the page */
  function wipe() { if (P.shown() === "arrive") return; cv.width = cv.height = 1; el.querySelectorAll(".pin i").forEach((e, j) => { if (j) e.remove(); else e.style.backgroundImage = ""; }); el.querySelector("b").textContent = el.querySelector("small").textContent = ""; S.last = null; el.querySelector(".home").hidden = true; el.classList.remove("logo"); el.querySelector(".alogo").hidden = true; el.querySelector(".alogo").style.backgroundImage = el.querySelector(".home").style.backgroundImage = ""; el.querySelector(".home").classList.remove("pic"); for (const q of [".pin", ".dot", ".home"]) el.querySelector(q).style.left = el.querySelector(q).style.top = ""; }

  const AREA = ["land", "grey", "green", "water"];
  function draw(m) {
    const w = innerWidth, h = innerHeight, r = Math.min(2, W.devicePixelRatio || 1); cv.width = w * r; cv.height = h * r;
    const g = cv.getContext("2d"); g.fillStyle = C.land; g.fillRect(0, 0, cv.width, cv.height); if (!m) return 0;
    const k = Math.max(w / m.w, h / m.h) * r; g.setTransform(k, 0, 0, k, (w * r - m.w * k) / 2, (h * r - m.h * k) / 2);
    const path = (l) => { g.moveTo(l[0], l[1]); for (let i = 2; i < l.length; i += 2) g.lineTo(l[i], l[i + 1]); };
    for (const kind of AREA) { g.fillStyle = C[kind]; for (const a of m.areas) if (a[0] === kind) { g.beginPath(); for (let i = 1; i < a.length; i++) path(a[i]); g.fill("evenodd"); } }
    g.lineCap = g.lineJoin = "round"; const wide = m.wide || [0, 6, 10, 13, 17];   // (the house says how thin on a wide view)
   
    for (const c of [1, 2, 3, 4]) for (const edge of [1, 0]) {
      g.strokeStyle = c === 4 ? (edge ? C.bigEdge : C.big) : edge ? C.edge : C.way; g.lineWidth = wide[c] + (edge ? 2 : 0); g.beginPath(); for (const x of m.roads) if (x[0] === c) path(x[2]); g.stroke();
    }
    if (m.way && m.way.length > 3) { for (const [c, t] of [["#0b57d0", 13], ["#4c8df6", 8]]) { g.strokeStyle = c; g.lineWidth = t; g.beginPath(); path(m.way); g.stroke(); } }   // (Dec 29 «ارسم path حقيقي»: the way on the streets, from the house)
    else if (m.home && m.at) { g.setLineDash([3, 13]); g.lineWidth = 6; g.strokeStyle = "rgba(60,64,67,.55)"; g.beginPath(); path([...m.home, ...m.at]); g.stroke(); g.setLineDash([]); }   // (how far, not the way he drives)
    return words(g, m);
  }
  /** the streets' names along them and the places' names, none over another, none under the pin or the card */
  function words(g, m) {
    const [cx, cy] = m.at || [m.w / 2, m.h / 2], took = [[cx - 110, cy - 200, cx + 110, cy + 40], [0, m.h * .72, m.w, m.h]], said = {}; let n = 0; if (m.home) took.push([m.home[0] - 45, m.home[1] - 40, m.home[0] + 45, m.home[1] + 66]);
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 4; g.strokeStyle = "rgba(255,255,255,.92)"; try { g.direction = "rtl"; } catch (e) { /* old */ }
    const put = (t, x, y, a, size, col) => {
      g.font = "600 " + size + "px Manrope, system-ui, sans-serif"; const w = g.measureText(t).width / 2 + 6, bw = Math.abs(Math.cos(a)) * w + 9, bh = Math.abs(Math.sin(a)) * w + 9, b = [x - bw, y - bh, x + bw, y + bh];
      if (b[0] < 4 || b[1] < 4 || b[2] > m.w - 4 || took.some((q) => b[0] < q[2] && q[0] < b[2] && b[1] < q[3] && q[1] < b[3])) return false;
      took.push(b); g.save(); g.translate(x, y); g.rotate(a); g.strokeText(t, 0, 0); g.fillStyle = col || C.word; g.fillText(t, 0, 0); g.restore(); n++; return true;
    };
    for (const p of m.names) if (p[3] === "place") put(p[0], p[1], p[2], 0, 21, "#3c4043");
    for (const c of [4, 3, 2, 1]) for (const x of m.roads) {
      if (x[0] !== c || !x[1] || said[x[1]] || n > 34) continue;
      const l = x[2]; let best = 0, at = null;
      for (let i = 0; i + 3 < l.length; i += 2) { const dx = l[i + 2] - l[i], dy = l[i + 3] - l[i + 1], d = Math.hypot(dx, dy), mx = (l[i] + l[i + 2]) / 2, my = (l[i + 1] + l[i + 3]) / 2; if (d > best && mx > 0 && my > 0 && mx < m.w && my < m.h) { best = d; at = [mx, my, Math.atan2(dy, dx)]; } }
      const size = c > 2 ? 17 : 14; g.font = "600 " + size + "px Manrope, system-ui, sans-serif"; if (!at || best < g.measureText(x[1]).width * .9) continue;
      let a = at[2]; if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI; if (put(x[1], at[0], at[1], a, size)) said[x[1]] = 1;
    }
    for (const p of m.names) if (p[3] === "poi" && n < 44) put(p[0], p[1], p[2], 0, 14);
    return n;
  }
  /** Dec 29 («يظهر دايمًا location البيت فين بالنسبة للمكان بتاعه»): the pin and the home where the house put them on its picture; none given = the place in the middle, as before */
  function put(m) {
    const w = innerWidth, h = innerHeight, k = m ? Math.max(w / m.w, h / m.h) : 1, at = (q, p) => { const e = el.querySelector(q).style; e.left = p ? (w - m.w * k) / 2 + p[0] * k + "px" : ""; e.top = p ? (h - m.h * k) / 2 + p[1] * k + "px" : ""; };
    faces(w, h, m && m.at ? (w - m.w * k) / 2 + m.at[0] * k : w / 2);
    at(".pin", m && m.at); at(".dot", m && m.at); at(".home", m && m.home); el.querySelector(".home").hidden = !(m && m.home);
    el.querySelector(".pin i").style.borderColor = m && /^#[0-9a-f]{6}$/.test(m.color) ? m.color : "";
  }
  /** Dec 30 (he asked: several of the house together = one card with all of them): their faces side by side over the one point, inside the screen */
  function faces(w, h, x) {
    const l = [...el.querySelectorAll(".pin i")], n = l.length, vh = h / 100, s = n > 4 ? 11 : 15, half = (n - 1) * s / 2 + 9.5; let dx = 0;
    if (n > 1) dx = Math.max(half * vh + vh - x, 0) || Math.min(w - half * vh - vh - x, 0);
    l.forEach((e, j) => { e.style.left = n > 1 ? "calc(" + ((j - (n - 1) / 2) * s) + "vh + " + Math.round(dx) + "px)" : ""; e.style.zIndex = n > 1 ? n - j : ""; });
  }
  const ago = (t) => { const m = Math.floor(Math.max(0, Date.now() / 1000 - t) / 60); return m < 1 ? "دلوقتي" : m === 1 ? "من دقيقة" : m === 2 ? "من دقيقتين" : m < 11 ? "من " + m + " دقايق" : m < 60 ? "من " + m + " دقيقة" : "من أكتر من ساعة"; };
  const json = async (p) => { const r = await fetch("nas/farida/" + p, { cache: "no-store" }); if (!r.ok) throw new Error(p + " " + r.status); return r.json(); };
  const no = (why) => { S.why = why; return false; };
  /** why it isn't shown now, "" = it may be */
  S.not = () => { const T = W.Talk, O = W.Office; return W.FaridaAsleep || (T && T.S && T.S.asleep) ? "asleep" : W.FaridaMeet && FaridaMeet.on ? "meeting" : O && O.place && O.place() === "away" ? "away" : W.FaridaGames && FaridaGames.on ? "a game" : ""; };
  // Dec 29, he said «لو في حاجة شغالة مش بترجع تشتغل تاني»: the cameras, another app over her, the news or the morning's brief aren't cut: the card waits for them (3 min); a page of hers that was on comes back after it
  let over = false; if (P.on) { P.on("pause", () => { over = true; }); P.on("resume", () => { over = false; }); }
  const mode = () => (W.FaridaUI && FaridaUI.mode) || "face", busy = () => over || D.getElementById("stills") || ["news", "morning"].includes(mode());
  async function free() { const end = Date.now() + 180000; while (busy() && Date.now() < end) await new Promise((ok) => setTimeout(ok, 1000)); return !busy(); }
  let prev = "", kept = false; const back = () => { const p = prev; prev = ""; if (p) setTimeout(() => { if (mode() === "face" && !S.not()) FaridaUI.show(p, { keep: kept }); }, 900); };
  /** the house's «map»: → true when it is on her screen; line(text) says it */
  S.show = async function (id, line) { let ok = false; S.why = ""; try { ok = await show(id, line); } catch (e) { S.why = "error"; throw e; } finally { S.tell(id, ok ? "" : S.why || "error"); } return ok; };
  /** build 153 (he tried a place and couldn't tell if it had come up): the house hears that it is on her screen, or why not */
  S.tell = (id, why) => { if (/^[0-9a-f]{12}$/.test(id || "")) fetch("nas/farida/carplace.json?on=" + id + (why ? "&no=" + encodeURIComponent(why) : "") + (W.Shush && Shush.silent ? "&q=1" : ""), { cache: "no-store" }).catch(() => {}); };
  async function show(id, line) {
    let w = S.not(); if (w) return no(w); if (!el) return no("not built");
    if (busy() && !await free()) return no("busy"); w = S.not(); if (w) return no(w);
    let a; try { a = await json("carplace.json"); } catch (e) { return no("no place"); }
    if (!a || !a.say || (id && a.id && a.id !== id) || Date.now() / 1000 - a.t > 1200) return no("old");
    let m = null; try { m = await json("carmap.json?v=2"); if (!m || !m.roads) m = null; } catch (e) { m = null; }   // (no map at the house yet: the card and the pin all the same)
    w = S.not(); if (w) return no(w); clearTimeout(tone);
    el.querySelectorAll(".pin i").forEach((e, j) => { if (j) e.remove(); }); const i = el.querySelector(".pin i"); i.innerHTML = '<svg viewBox="0 0 256 256"><path d="M230.93,220a8,8,0,0,1-6.93,4H32a8,8,0,0,1-6.92-12c15.23-26.33,38.7-45.21,66.09-54.16a72,72,0,1,1,73.66,0c27.39,8.95,50.86,27.83,66.09,54.16A8,8,0,0,1,230.93,220Z"/></svg>'; i.style.backgroundImage = "";
    // (Dec 29: the pictures he puts in «أماكني»: whose it is in the pin, the place's logo on the card, the home's on its mark)
    const pic = (of, put) => new Promise((ok) => { const p = new Image(), t = setTimeout(() => { p.onload = null; ok(false); }, 3000); p.onload = () => { clearTimeout(t); put("url(" + p.src + ")"); ok(true); }; p.onerror = () => { clearTimeout(t); ok(false); }; p.src = "nas/farida/carpin.jpg?t=" + Math.round(a.t) + of; });
    const lg = el.querySelector(".alogo"), hm = el.querySelector(".home"); lg.hidden = true; el.classList.remove("logo"); hm.classList.remove("pic"); hm.style.backgroundImage = "";
    const more = (Array.isArray(a.whos) ? a.whos.slice(1, 6) : []).map((x, j) => { const e = i.cloneNode(true); i.parentNode.appendChild(e); return a.pins && a.pins[j + 1] && pic("&of=w" + (j + 1), (u) => { e.innerHTML = ""; e.style.backgroundImage = u; }); });
    await Promise.all([...more, a.pin && pic("", (u) => { i.innerHTML = ""; i.style.backgroundImage = u; }), a.logo && pic("&of=place", (u) => { lg.style.backgroundImage = u; lg.hidden = false; el.classList.add("logo"); }),
      a.hlogo && pic("&of=home", (u) => { hm.style.backgroundImage = u; hm.classList.add("pic"); })]);
    el.querySelector("b").textContent = a.say; el.querySelector("small").textContent = (m && m.eta ? m.eta + " · " : "") + ago(a.t); el.querySelector(".osm").textContent = m ? "© OpenStreetMap" : "";
    put(m); S.words = draw(m); S.last = { map: !!m }; S.n++; S.why = "";
    if (busy() && !await free()) return no("busy");
    const m0 = mode(); if (m0 !== "arrive") { prev = ["clock", "weather", "album", "prayer", "tickets", "summary", "apps", "board"].includes(m0) ? m0 : ""; kept = !!prev && FaridaUI.kept === m0; }
    if (P.shown() === "arrive") { clearTimeout(tone); } else await Promise.resolve(W.FaridaUI && FaridaUI.show ? FaridaUI.show("arrive") : P.showScreen("arrive"));
    if (line && !(W.Shush && Shush.silent)) line(a.say); return true;
  }
  if (D.readyState === "loading") D.addEventListener("DOMContentLoaded", build); else build();
})();
