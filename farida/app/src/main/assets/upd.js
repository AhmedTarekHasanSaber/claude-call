// upd.js (Dec 31, he saw «فريدة الجديدة بتنزل 36%» on a phone: «تحفة … طبّقها على كل الـ apps»): while a new build of her comes down, the same words and the live percent on her screen,
// a bar, the megabytes and how long is left at the real speed, then its going on; in every one of her apps (the tablet, the car, the persons' phones). Updater.java counts (FaridaNative.upd: "" none, "bytes here/of all", "in" = being put on).
// Only over her face: a talk, a page, a game, a film, a meeting, her sleep are never covered, and a finger puts it away for this build. kid.js has its own for the app of before (kidOne).
(function () {
  "use strict";
  var W = window, D = document, NAT = W.FaridaNative || null, el = null, away = false, none = 0, seen = 0, mark = []; if (!NAT || !NAT.upd) return;
  function free() {
    try {
      var T = W.Talk, U = W.FaridaUI, P = W.FaridaPlug, F = W.Face, M = W.FaridaMeet;
      return !((T && T.state && T.state !== "idle") || (U && U.mode && U.mode !== "face") || (P && P.shown && P.shown()) || (F && F.sleeping) || (M && M.on) || (W.FaridaSongs && W.FaridaSongs.on) || (W.FaridaGames && W.FaridaGames.busy) || (W.FaridaApps && W.FaridaApps.away && W.FaridaApps.away()) || D.getElementById("kidLink"));
    } catch (e) { return false; }
  }
  function shut() { if (el) { el.remove(); el = null; } }
  /** how long is left, in his words, from the last ten seconds' real speed; "" while it isn't known */
  function left(got, all) {
    var t = Date.now(); if (mark.length && got < mark[mark.length - 1][1]) mark = []; mark.push([t, got]); while (mark.length > 2 && t - mark[0][0] > 10000) mark.shift();
    var a = mark[0], s = (t - a[0]) / 1000; if (s < 2 || got <= a[1]) return s > 8 ? "النت واقف، مستنية" : "";
    var n = Math.ceil((all - got) / ((got - a[1]) / s)); if (n < 5) return "خلاص أهي"; if (n < 55) return "فاضل حوالي " + Math.ceil(n / 5) * 5 + " ثانية"; n = Math.ceil(n / 60);
    return "فاضل حوالي " + (n === 1 ? "دقيقة" : n === 2 ? "دقيقتين" : n <= 10 ? n + " دقايق" : n + " دقيقة");
  }
  var CSS = "#updCard{position:fixed;top:0;left:0;right:0;bottom:0;z-index:99980;background:#06080c;color:#eef2f6;display:flex;align-items:center;justify-content:center;text-align:center;direction:rtl;font-family:Manrope,system-ui,sans-serif}" +
    "#updCard div{width:84vw;max-width:110vmin}#updCard h1{margin:0;font:600 6.4vmin/1.4 Manrope,system-ui,sans-serif}#updCard b{display:block;margin:1vmin 0 3vmin;font:800 13vmin/1.1 Manrope,system-ui,sans-serif;direction:ltr}#updCard i{display:block;height:2.2vmin;border-radius:2vmin;background:rgba(255,255,255,.14);overflow:hidden}" +
    "#updCard u{display:block;height:100%;width:100%;border-radius:2vmin;background:#3cf2e8;transform-origin:100% 50%;transform:scaleX(0);transition:transform 1s linear}#updCard p{display:flex;justify-content:space-between;gap:4vmin;margin:2.4vmin 0 0;font:500 4.2vmin/1.4 Manrope,system-ui,sans-serif;color:#aeb8c4}#updCard.in i,#updCard.in b{display:none}#updCard.in p{justify-content:center}";
  function put(q, v) { var e = el.querySelector(q); if (e.textContent !== v) e.textContent = v; }
  function step() {
    var s = ""; try { s = String(NAT.upd()); } catch (e) { return; } var m = /^(\d+)\/(\d+)$/.exec(s), last = s === "in";
    if (!m && !last) { if (++none > 5) { away = false; seen = 0; mark = []; } shut(); return; } none = 0; seen++; var got = m ? +m[1] : 0, all = m ? +m[2] : 1, eta = m ? left(got, all) : "";
    if (away || (seen < 2 && !last) || !free()) { shut(); return; }
    if (!el) {
      if (!D.getElementById("updCss")) { var c = D.createElement("style"); c.id = "updCss"; c.textContent = CSS; (D.head || D.documentElement).appendChild(c); }
      el = D.createElement("div"); el.id = "updCard"; el.setAttribute("role", "status"); el.innerHTML = "<div><h1></h1><b></b><i><u></u></i><p><span></span><span></span></p></div>";
      el.addEventListener("click", function (e) { e.stopPropagation(); away = true; shut(); }); (D.body || D.documentElement).appendChild(el); void el.offsetWidth;
    }
    el.className = last ? "in" : ""; put("h1", last ? "فريدة الجديدة بتتركّب" : "فريدة الجديدة بتنزل"); if (last) { put("p span", "ثواني وراجعة"); put("p span + span", ""); return; }
    put("b", Math.min(99, Math.floor(got * 100 / all)) + "%"); el.querySelector("u").style.transform = "scaleX(" + (got / all).toFixed(4) + ")"; put("p span", Math.floor(got / 1e6) + " من " + Math.round(all / 1e6) + " ميجا"); put("p span + span", eta);
  }
  W.FaridaUpd = { step: step, get on() { return !!el; } }; setInterval(step, 1000);
})();
