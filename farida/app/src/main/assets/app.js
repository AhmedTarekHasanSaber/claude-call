// Farida 2 (he said Dec 19): her FACE is home; the clock, the weather and the cameras are «gadget» screens she brings
// in with a little fetch animation when he asks by voice (FaridaUI.show, from talk.js), and takes back after a while.
// Farida's screen (he asked Dec 19: «ال interface بتاعها يتغير لساعه المكتب و … ال weather condetions او حتي تعرضلي
// الكاميرات», with a photo of his flip clock). Three places: the clock (a flip clock like his, the date, the weather
// now and the next hours, her eyes small above it), the weather in full (its own page), and her face (the eyes full
// screen: a tap on the small eyes). The cameras open natively over it (libVLC, like Claude TV). Everything comes from the
// house's NAS over the Wi-Fi (https://farida.app/nas/…); the tablet itself never calls the internet.
(function () {
  "use strict";
  const NAT = window.FaridaNative || null;
  let VER = 0; try { VER = NAT ? NAT.version() : 0; } catch (e) {}
  { const ve = document.getElementById("ver"); if (ve) ve.textContent = "v" + VER; }   // her build, bottom left, always (build 8: on her face too)
  const $ = (id) => document.getElementById(id);
  const PH = window.PH || {};
  const ph = (name) => `<svg viewBox="0 0 256 256" aria-hidden="true">${PH[name] || ""}</svg>`;
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const WMO = { 0: "Clear", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Freezing fog",
    51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle",
    61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow",
    75: "Heavy snow", 77: "Snow grains", 80: "Rain showers", 81: "Rain showers", 82: "Heavy showers", 85: "Snow showers",
    86: "Snow showers", 95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with hail" };
  const pad = (n) => String(n).padStart(2, "0");
  const h12 = (h) => (h % 12) || 12;
  const ampm = (h) => (h < 12 ? "AM" : "PM");
  function hm12(s) {   // "16:59" -> "4:59 PM"
    const m = /^(\d{1,2}):(\d{2})/.exec(s || ""); if (!m) return "—";
    const h = +m[1]; return `${h12(h)}:${m[2]} ${ampm(h)}`;
  }
  function hLabel(s) { const h = +(s || "0").slice(0, 2); return `${h12(h)} ${ampm(h)}`; }

  // ---------------- weather icons (drawn here; each moves a little: rays turn, clouds drift, rain falls)
  const CLOUD = '<circle cx="22" cy="38" r="9"/><circle cx="33.5" cy="31" r="12"/><circle cx="44.5" cy="38" r="8.5"/><rect x="13" y="36" width="40" height="11" rx="5.5"/>';
  function rays(cx, cy, r0, r1, w) {
    let s = "";
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, c = Math.cos(a), d = Math.sin(a);
      s += `<line x1="${(cx + c * r0).toFixed(1)}" y1="${(cy + d * r0).toFixed(1)}" x2="${(cx + c * r1).toFixed(1)}" y2="${(cy + d * r1).toFixed(1)}"/>`;
    }
    return `<g class="spin" stroke="#FFC23A" stroke-width="${w}" stroke-linecap="round">${s}</g>`;
  }
  const sun = (cx, cy, r) => rays(cx, cy, r * 1.42, r * 1.85, r * .26) + `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#g-sun)"/>`;
  const moon = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M14 0A16 16 0 1 0 30 22 13 13 0 0 1 14 0z" fill="url(#g-moon)"/></g>`;
  const stars = '<path class="tw" d="M50 12l1.1 2.4 2.4 1.1-2.4 1.1L50 19l-1.1-2.4-2.4-1.1 2.4-1.1z" fill="#FFF3C4"/><path class="tw" d="M56 26l.8 1.6 1.6.8-1.6.8-.8 1.6-.8-1.6-1.6-.8 1.6-.8z" fill="#FFF3C4"/>';
  const cloud = (fill, tx, ty, s) => `<g class="drift"><g transform="translate(${tx || 0} ${ty || 0}) scale(${s || 1})" fill="${fill}">${CLOUD}</g></g>`;
  function wxIcon(kind) {
    let b;
    switch (kind) {
      case "clear": b = sun(32, 32, 12.5); break;
      case "clearnight": b = moon(15, 14, 1.15) + stars; break;
      case "partly": b = sun(24, 23, 9.5) + cloud("url(#g-cloud)", 6, 7, .9); break;
      case "partlynight": b = moon(10, 9, .8) + cloud("url(#g-cloud)", 6, 7, .9); break;
      case "fog": b = cloud("url(#g-cloud2)", 0, -4) +
        '<g stroke="#C9D3E0" stroke-width="2.6" stroke-linecap="round"><line class="fogl" x1="14" y1="50" x2="46" y2="50"/><line class="fogl" x1="20" y1="56" x2="52" y2="56"/></g>'; break;
      case "rain": b = cloud("url(#g-cloud2)", 0, -5) +
        '<g stroke="#5AB3FF" stroke-width="2.8" stroke-linecap="round"><line class="drop" x1="24" y1="47" x2="22" y2="52"/><line class="drop" x1="33" y1="47" x2="31" y2="52"/><line class="drop" x1="42" y1="47" x2="40" y2="52"/></g>'; break;
      case "snow": b = cloud("url(#g-cloud2)", 0, -5) +
        '<g fill="#FFFFFF"><circle class="flake" cx="23" cy="49" r="2"/><circle class="flake" cx="33" cy="49" r="2"/><circle class="flake" cx="43" cy="49" r="2"/></g>'; break;
      case "storm": b = cloud("url(#g-dark)", 0, -6) + '<path class="flash" d="M34 40l-8 11h6.5l-3.5 9 10.5-13h-6.5l4-7z" fill="#FFD43B"/>'; break;
      default: b = cloud("url(#g-cloud2)", 7, -5, .78) + cloud("url(#g-cloud)", -2, 3, .95);   // cloudy
    }
    return `<svg class="wx" viewBox="0 0 64 64" aria-hidden="true">${b}</svg>`;
  }
  window.wxIcon = wxIcon;

  // ---------------- the flip cards: the top half falls, then the new bottom half lands with a small bounce
  function Card(el) {
    el.insertAdjacentHTML("afterbegin", '<div class="h t"><span></span></div><div class="h b"><span></span></div><b class="pin l"></b><b class="pin r"></b>');
    const top = el.querySelector(".h.t span"), bot = el.querySelector(".h.b span");
    let cur = null;
    return function set(v, instant) {
      if (v === cur) return;
      const old = cur; cur = v;
      el.querySelectorAll(".flap").forEach((f) => f.remove());
      if (old === null || instant || document.hidden || !el.animate) { top.textContent = v; bot.textContent = v; return; }
      top.textContent = v; bot.textContent = old;
      const ft = document.createElement("div"), fb = document.createElement("div");
      ft.className = "h t flap"; ft.innerHTML = `<span>${old}</span><i class="shade"></i>`;
      fb.className = "h b flap"; fb.innerHTML = `<span>${v}</span><i class="shade"></i>`;
      el.appendChild(ft); el.appendChild(fb);
      const D = 270;
      ft.animate([{ transform: "rotateX(0deg)" }, { transform: "rotateX(-90deg)" }], { duration: D, easing: "cubic-bezier(.55,.05,.9,.45)", fill: "forwards" });
      ft.lastChild.animate([{ opacity: 0 }, { opacity: .6 }], { duration: D, fill: "forwards" });
      const a = fb.animate([{ transform: "rotateX(90deg)" }, { transform: "rotateX(0deg)" }], { duration: D * 1.3, delay: D, easing: "cubic-bezier(.2,.8,.3,1.14)", fill: "both" });
      fb.lastChild.animate([{ opacity: .6 }, { opacity: 0 }], { duration: D * 1.3, delay: D, fill: "both" });
      a.onfinish = () => { bot.textContent = v; ft.remove(); fb.remove(); };
    };
  }
  const setH = Card($("cardH")), setM = Card($("cardM"));

  function tick() {
    const d = new Date(), h = d.getHours(), m = pad(d.getMinutes());
    if (window.FaridaPlug) FaridaPlug.emit("minute", { now: d });   // build 9 (plug passes it once per minute; it ticks by itself too)
    setH(String(h12(h))); setM(m);
    $("ampm").textContent = ampm(h);
    $("secs").textContent = pad(d.getSeconds());
    const ds = `${DAYS[d.getDay()]}, ${d.getDate()} ${MONTHS[d.getMonth()]}`;
    if ($("date").textContent !== ds) $("date").textContent = ds;
    $("faceClock").textContent = `${h12(h)}:${m}`;
    setTimeout(tick, 1000 - d.getMilliseconds() + 8);
  }

  // ---------------- the weather (from the NAS, which asks open-meteo; nothing from the tablet to the internet)
  // build 8: the last home.json is kept on the tablet, so the weather still shows when the NAS can't be reached (the
  // tablet at his work on mobile data, the NAS restarting); never the cameras
  let home = null, homeAt = 0;
  try { const c = JSON.parse(localStorage.getItem("faridaHome") || "null"); if (c && c.weather && c.at && Date.now() - c.at < 36 * 3600000) { home = { weather: c.weather, app: 0 }; homeAt = c.at; } } catch (e) {}
  if (home && window.FaridaPlug) FaridaPlug.emit("home", home);   // build 9 (sticky: a part loaded later still gets it)
  /** her heartbeat rides home.json (Dec 19): the face pipeline (`fc`: camera, models, scores; no names, no pictures)
   *  and the talk (`tk`: her state, today's minutes, checks) as k:v pairs; the NAS shows them in `house farida state` */
  function hbPairs(o) {
    if (!o) return "";
    return Object.keys(o).map((k) => k + ":" + String(o[k]).replace(/[^A-Za-z0-9._\/-]/g, "").slice(0, 24)).join(",");
  }
  window.faridaHb = () => {
    let fc = null, tk = null;
    try { fc = window.Faces && Faces.status ? Faces.status() : null; } catch (e) {}
    try { tk = window.Talk && Talk.hb ? Talk.hb() : null; } catch (e) {}
    const wv = (/Chrome\/(\d+)/.exec(navigator.userAgent) || [])[1] || "0";
    if (fc) fc.wv = wv;
    // build 8: the room's light (room.js), the lamp (lamp.js), her little animations (fx.js) and drawings (draw.js)
    const more = (k, f) => { try { const v = f(); if (v != null) (tk || (tk = {}))[k] = v; } catch (e) {} };
    more("lux", () => window.Room ? Room.hb().lux : null); more("room", () => window.Room ? Room.hb().room : null);
    more("lamp", () => window.Lamp ? (Lamp.dark ? "off" : "on") : null);
    more("anim", () => window.Fx ? Fx.count : null); more("drw", () => window.Draw ? Draw.count : null);
    more("plc", () => window.Office ? Office.hb() : null);   // build 9 (office.js): home | away | offline | offline-out
    more("sky", () => window.FaridaSky && FaridaSky.scene ? FaridaSky.scene.kind + "." + FaridaSky.reacts + "." + FaridaSky.flashes : null);   // 24.4
    more("ck", () => window.FaridaCamKey ? FaridaCamKey.hb() : null);   // build 105 (camkey.js): the cameras' key: holds now . times lit . opened . touches refused . by voice refused . by voice let . fresh looks
    more("sn", () => window.FaridaSeen ? FaridaSeen.hb() : null);   // build 22 (seen.js): the cameras' events got / stills / videos / failed / cards
    more("wdr", () => window.FaridaWardrobe ? FaridaWardrobe.hb() : null);   // build 128 (wardrobe.js): what she wears . why . changes . home / work / out
    more("pal", () => window.FaridaPals ? FaridaPals.hb() : null); more("pas", () => window.FaridaPals ? FaridaPals.passes() : null);   // build 78 (pals.js): her calls to the children . answered . not answered . held back; faces that passed . known . children . too short . not known
    more("mov", () => { const T = window.Talk && Talk.S; return T ? [T.movesN || 0, T.topics || 0, T.tales || 0, T.kidShapes || 0].join(".") : null; });   // build 78: her moves (moves.js) asked for . spoken of . in her own stories . by herself in a child's talk (82)
    more("sng", () => window.FaridaSongs && FaridaSongs.hb ? FaridaSongs.hb() : "0.0");   // her songs: sung . asked for (none yet)
    more("nws", () => window.FaridaNews ? FaridaNews.hb() : null);   // build 146 (news.js): bulletins begun . heard whole . waits . sounds that failed . parts ready . on
    more("snl", () => window.FaridaSeen ? FaridaSeen.liveHb() : null);   // build 78: the last event she showed live: pictures.of.seconds.ms to the first picture
    more("liv", () => window.FaridaLiving && FaridaLiving.hb ? FaridaLiving.hb() : null);   // build 90: woken.touches.given back.renamed.frames a second.ms.slow
    more("sfx", () => window.FaridaSfx && FaridaSfx.hb ? FaridaSfx.hb() : null);   // build 93: her sound effects: sounds . moves heard . moves kept quiet and why . too late . their echo in her ears dB . the speaker's delay ms
    more("gls", () => window.FaridaGlass ? FaridaGlass.hb() : null);   // build 94 (glass.js): things that lay on her glass . seconds one lies there now . where . fingers heard in spite of it . touches
    more("bk", () => window.FaridaRiddles ? FaridaRiddles.hb() : null);   // build 100: what she tells: told . solved . riddles never told yet . told by Google itself
    more("brd", () => window.FaridaBoard && FaridaBoard.hb ? FaridaBoard.hb() : null);   // build 100: the stars board: touches . sentences said . of them ready ones . sounds held . ms from the touch to her voice . stars won in the game . polls with no answer
    more("rdg", () => window.FaridaRead && FaridaRead.hb ? FaridaRead.hb() : null);   // build 103: the reading game: rounds . stars . lost . right . wrong . not heard well/of them nothing written . by the finger . said by Google's voice
    more("his", () => window.FaridaHis ? FaridaHis.hb() : null);   // build 141: what is his alone: refused to others . held back . told him
    more("vox", () => window.FaridaVoices ? FaridaVoices.hb() : null);   // build 98: whose voice: turns heard . sure . maybe . tricks caught . «أنا مين؟» . told by her eyes . voices she knows . ms there and back (or why not)
    more("hid", () => window.FaridaGames && FaridaGames.hidHb ? FaridaGames.hidHb() : null);   // build 97: hide and seek: counts . «لسه!» . by her old voice . looks at the room . ms of one . rounds she saw where they went . places said for sure . why she couldn't look
    more("ink", () => window.Ink ? Ink.hb() : null);   // 24.31: his finger's drawings: strokes.drawings.sent.talks-opened.smokes
    more("ph", () => window.Photo && Photo.hb ? Photo.hb() : null);   // Dec 22: her photos: flashes . saved . failed . shown . last failure
    return "&fc=" + encodeURIComponent(hbPairs(fc)) + "&tk=" + encodeURIComponent(hbPairs(tk));
  };
  let homeBusy = false, homeT = 0, homeFails = 0;
  async function loadHome() {
    if (homeBusy) return;
    homeBusy = true; clearTimeout(homeT);
    let next = 60000;
    try {
      // 20 s at most: over mobile data + Tailscale an answer can be slow, but never a hang that stops her heartbeat
      const ac = window.AbortController ? new AbortController() : null, to = ac ? setTimeout(() => ac.abort(), 20000) : 0;
      let r;
      try { r = await fetch("nas/farida/home.json?v=" + VER + window.faridaHb(), { cache: "no-store", signal: ac ? ac.signal : undefined }); }
      finally { clearTimeout(to); }
      if (!r.ok) throw new Error("NAS " + r.status);
      const h = await r.json();
      if (h && typeof h === "object") {
        home = h; homeAt = Date.now(); homeFails = 0;
        if (window.FaridaPlug) FaridaPlug.emit("home", home);   // build 9 (plug.js)
        if (home.weather) { next = 5 * 60000; try { localStorage.setItem("faridaHome", JSON.stringify({ weather: home.weather, at: homeAt })); } catch (e) {} }   // (also her heartbeat: every 5 min)
        if (NAT && home.app > VER && !inMeet()) NAT.update(home.app);   // her new build is on the NAS: take it (build 85: never in the middle of a meeting, it would cut it)
      }
    } catch (e) {   // the clock keeps going; the weather shows what it last knew
      homeFails++; next = Math.min(5 * 60000, 60000 * homeFails);
    } finally { homeBusy = false; }
    try { renderWeather(); } catch (e) { window.FaridaDiag && FaridaDiag.add("weather", e); }
    homeT = setTimeout(loadHome, next);
  }

  function tempColor(t) {   // cold blue → mild teal → warm yellow → hot orange → very hot red
    const st = [[0, [90, 160, 255]], [12, [60, 200, 230]], [20, [120, 220, 150]], [27, [255, 205, 70]], [34, [255, 140, 50]], [42, [255, 70, 60]]];
    if (t <= st[0][0]) return `rgb(${st[0][1]})`;
    for (let i = 1; i < st.length; i++) if (t <= st[i][0]) {
      const a = st[i - 1], b = st[i], k = (t - a[0]) / (b[0] - a[0]);
      return `rgb(${a[1].map((c, j) => Math.round(c + (b[1][j] - c) * k)).join(",")})`;
    }
    return `rgb(${st[st.length - 1][1]})`;
  }
  const uvWord = (u) => (u == null ? "" : u < 3 ? "Low" : u < 6 ? "Moderate" : u < 8 ? "High" : u < 11 ? "Very high" : "Extreme");
  const aqiWord = (a) => (a == null ? "" : a <= 50 ? "Good" : a <= 100 ? "Moderate" : a <= 150 ? "Unhealthy for some" : a <= 200 ? "Unhealthy" : a <= 300 ? "Very unhealthy" : "Hazardous");
  const humWord = (h) => (h == null ? "" : h >= 70 ? "Humid" : h <= 30 ? "Dry" : "Comfortable");
  function compass(d) { return d == null ? "" : ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(((d % 360) + 360) % 360 / 45) % 8]; }

  function renderWeather() {
    const w = home && home.weather;
    if (!w || !w.now || w.now.t == null) {
      const msg = home ? "The weather will show once the NAS reaches it" : "Looking for the house…";
      $("wnow").innerHTML = `<span class="empty">${ph(home ? "cloud" : "wifi-slash")}${msg}</span>`;
      $("hours").innerHTML = "";
      $("wl").innerHTML = `<div class="empty">${ph("cloud")}${msg}</div>`; $("wr").innerHTML = "";
      $("faceWx").innerHTML = "";
      return;
    }
    const n = w.now, d0 = (w.days || [])[0] || {};
    const cond = WMO[n.code] || "";
    const hl = d0.hi != null ? `H ${d0.hi}°  L ${d0.lo}°` : "";
    // build 23 (Dec 20 «فوق الساعه اللي تحت يمين بنفس الحجم و الشفافيه: ايكون الطقس و درجه الحراره»)
    $("faceWx").innerHTML = `${wxIcon(n.kind)}<span>${n.t}°</span>`;
    $("wnow").innerHTML = `${wxIcon(n.kind)}<b>${n.t}°</b><span><small>${cond}</small><small>${hl}</small></span>`;
    // the next hours on the clock page: now and the eight after it (build 105: the cameras' button left this row for her face's screen, the hours took its place)
    const hrs = (w.hours || []).slice(0, 9);
    $("hours").innerHTML = hrs.map((h, i) => `<div class="hour${i ? "" : " now"}"><span class="tm">${i ? hLabel(h.h) : "Now"}</span>${wxIcon(h.kind)}` +
      `<span class="tp">${h.t == null ? "—" : h.t + "°"}</span><span class="pp">${h.pop >= 20 ? h.pop + "%" : ""}</span></div>`).join("");

    // the weather page: now, its details, the next 24 hours, the week
    const air = w.air || {};
    const tiles = [
      ["drop", "Humidity", n.hum != null ? n.hum + "%" : "—", humWord(n.hum)],
      ["wind", "Wind", n.wind != null ? `<svg viewBox="0 0 256 256" style="transform:rotate(${(n.wdir || 0) + 180}deg)">${PH["arrow-up"] || ""}</svg>${n.wind} km/h` : "—", n.wdir != null ? "From the " + compass(n.wdir) : ""],
      ["sun-dim", "UV index", d0.uv != null ? String(d0.uv) : "—", uvWord(d0.uv)],
      ["gauge", "Air", air.aqi != null ? "AQI " + air.aqi : "—", air.aqi != null ? aqiWord(air.aqi) + (air.dust > 50 ? " · dusty" : "") : "No reading"],
      ["sun-horizon", "Sunrise", hm12(d0.rise), ""],
      ["moon", "Sunset", hm12(d0.set), ""],
    ];
    $("wl").innerHTML = `<div class="big">${wxIcon(n.kind)}<span class="tv">${n.t}°</span></div>` +
      `<div class="cond">${cond}</div><div class="sub">Feels like ${n.feels != null ? n.feels + "°" : "—"}${hl ? "  ·  " + hl : ""}</div>` +
      `<div class="tiles">${tiles.map((t) => `<div class="tile"><div class="k">${ph(t[0])}${t[1]}</div><div class="v">${t[2]}</div><div class="s">${t[3] || "&nbsp;"}</div></div>`).join("")}</div>` +
      `<div class="upd">Updated ${homeAt ? hm12(new Date(homeAt).toTimeString()) : "—"}</div>`;
    $("wr").innerHTML = `<div class="sect">Next 24 hours</div><svg class="chart" id="chart"></svg>` +
      `<div class="days"><div class="sect">This week</div>${daysHtml(w.days || [])}</div>`;
    drawChart((w.hours || []).slice(0, 24));
  }

  function daysHtml(days) {
    const lo = Math.min.apply(null, days.map((d) => d.lo).filter((x) => x != null)), hi = Math.max.apply(null, days.map((d) => d.hi).filter((x) => x != null));
    const span = Math.max(1, hi - lo);
    return days.slice(0, 7).map((d, i) => {
      const dt = new Date(d.d + "T12:00:00"), name = i === 0 ? "Today" : DAYS[dt.getDay()].slice(0, 3);
      const a = ((d.lo - lo) / span * 100).toFixed(1), b = ((d.hi - lo) / span * 100).toFixed(1);
      return `<div class="day"><span>${name}</span>${wxIcon(d.kind)}<span class="pp">${d.pop >= 20 ? d.pop + "%" : ""}</span>` +
        `<span class="lo">${d.lo == null ? "" : d.lo + "°"}</span>` +
        `<div class="bar"><i style="left:${a}%;width:${Math.max(3, b - a)}%;background:linear-gradient(90deg,${tempColor(d.lo)},${tempColor(d.hi)})"></i></div>` +
        `<span class="hi">${d.hi == null ? "" : d.hi + "°"}</span></div>`;
    }).join("");
  }

  function drawChart(hrs) {
    const svg = $("chart"); if (!svg || hrs.length < 2) return;
    const W = svg.clientWidth || 800, H = svg.clientHeight || 300;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const ts = hrs.map((h) => (h.t == null ? null : h.t)), ok = ts.filter((t) => t != null);
    if (!ok.length) return;
    const mn = Math.min.apply(null, ok), mx = Math.max.apply(null, ok), rng = Math.max(4, mx - mn);
    const px = 18, x = (i) => px + i * (W - px * 2) / (hrs.length - 1);
    const yTop = H * .34, yBot = H * .7, y = (t) => yBot - (t - mn) / rng * (yBot - yTop);
    const pts = hrs.map((h, i) => [x(i), y(h.t == null ? mn : h.t)]);
    let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i++) {   // a smooth line through every hour (Catmull-Rom as Bézier)
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
    }
    const base = H * .8;
    let s = `<path d="${d} L${pts[pts.length - 1][0].toFixed(1)},${base} L${pts[0][0].toFixed(1)},${base} Z" fill="url(#g-area)"/>` +
      `<path d="${d}" fill="none" stroke="#3cf2e6" stroke-width="3" stroke-linecap="round"/>`;
    const every = hrs.length > 12 ? 3 : 2;
    hrs.forEach((h, i) => {
      if (i % every) return;
      const [X, Y] = pts[i], ic = 30;
      s += `<circle cx="${X}" cy="${Y}" r="${i ? 4 : 6}" fill="${i ? "#3cf2e6" : "#fff"}"/>` +
        `<text class="tmp" x="${X}" y="${Y - 14}" text-anchor="middle">${h.t == null ? "" : h.t + "°"}</text>` +
        `<g transform="translate(${X - ic / 2} ${Y - 52 - ic / 2})">${wxIcon(h.kind).replace('class="wx"', `class="wx" width="${ic}" height="${ic}"`)}</g>` +
        `<text class="lbl" x="${X}" y="${H - 6}" text-anchor="middle">${i ? hLabel(h.h) : "Now"}</text>` +
        (h.pop >= 20 ? `<text class="pop" x="${X}" y="${H - 26}" text-anchor="middle">${h.pop}%</text>` : "");
    });
    svg.innerHTML = s;
  }

  // ---------------- places: her face (home), and the «gadget» screens she brings in: the clock, the weather, the cameras
  // kept: a button of his phone put this screen on, so it stays on until the button (or a hand on her screen) puts it off (Dec 23, he
  // said «الزراير دي تنور و تطفي اون و اوف … دوست عليه تاني يرجع لشاشه وش فريده»: the clock went back to her face by itself after 2 min)
  let mode = "face", lastTouch = Date.now(), holdUntil = 0, kept = "";
  const inMeet = () => !!(window.FaridaScreen && FaridaScreen.meet);
  function go(m) {
    if (m === mode || (inMeet() && m !== "face")) return;   // build 85: in a meeting her face is all there is (one she was fetching just then doesn't come either)
    mode = m; kept = "";
    $("clock").classList.toggle("on", m === "clock");
    $("weather").classList.toggle("on", m === "weather");
    if (window.FaridaPlug) { if (FaridaPlug.screenSpec(m)) FaridaPlug.showScreen(m, { ui: true }); else FaridaPlug.hideScreen({ ui: true }); }   // build 9
    document.body.classList.toggle("face", m === "face");
    Face.full = m === "face";
    if (m === "weather" && home) setTimeout(() => drawChart(((home.weather || {}).hours || []).slice(0, 24)), 30);
    placeFace();
    lastTouch = Date.now();
  }
  window.go = go;

  // Farida 2 (he said Dec 19): she FETCHES a screen when he asks by voice: her eyes look where it comes from, a little
  // hop, then the screen flies in from that side with a bounce while her eyes shrink onto it; back to her face the
  // screen falls back into her eyes. Resolves once it is in place.
  const FROM = { clock: [-.75, -.65], weather: [.75, -.7], cameras: [.9, .05] };
  // build 9 (plug.js): a part's screen (FaridaPlug.screen) is fetched, shown and taken back like hers
  const plugSpec = (m) => (window.FaridaPlug ? FaridaPlug.screenSpec(m) : null);
  const pageEl = (m) => { const sp = plugSpec(m); return sp ? sp.el : $(m); };
  const spotEl = (m) => { const sp = plugSpec(m); return sp ? sp.el.querySelector(".eyespot") || sp.el : $(m === "weather" ? "spotWeather" : "spotClock"); };
  const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
  let showing = Promise.resolve();
  function show(name, opts) {
    name = { date: "clock", time: "clock", camera: "cameras", cams: "cameras", home: "face" }[name] || name;
    const sp = plugSpec(name);   // build 9: a part's screen, with its own hold
    if (!["clock", "weather", "cameras", "face"].includes(name) && !sp) return Promise.resolve(false);
    const hold = (opts && opts.hold) || (sp ? sp.hold : name === "weather" ? 75000 : 120000);
    showing = showing.then(() => fetchIn(name, hold, !!(opts && opts.keep), opts || {})).catch(() => false);
    return showing;
  }
  async function fetchIn(name, hold, keep, o) {
    lastTouch = Date.now(); if (inMeet() && name !== "face") return false;
    // build 105 (camkey.js; he said «كأن وشي هو المفتاح», and of asking by voice «لازم وشي برضه»): the cameras come on her screen only with his face (the key), or from his own phone's button (`his`);
    // without the part itself nothing opens. And «تفضل شغاله لغايه لما اطلع»: what his face opened has no idle clock (FaridaNative.camsStay); her own cards and screens already wait while the
    // cameras are over her (plug "pause"), so only what somebody asks for (another screen, «اقفلي الكاميرات», his phone) takes their place
    const his = !!(o && o.his), K = window.FaridaCamKey;
    if (name === "cameras" && !his && !(K && K.ok())) { if (K) K.no(o && o.by === "touch" ? "touch" : "show"); return false; }
    if (keep && name === mode && name !== "face") { kept = name; return true; }   // it is up already: it only stays now
    if (name !== "cameras") { const b = $("stills"); if (b && b.close) b.close(); }   // (the live stills away from home, too)
    if (name !== "cameras") { try { if (NAT && NAT.camsClose) NAT.camsClose(); } catch (e) {} }   // cameras on top: close them first (older builds lack it)
    if (name === "face") {
      if (mode === "face") return true;
      const el = pageEl(mode);
      UI.lastAnim = { name: "face", from: mode };
      if (el && el.animate) { const s = spotEl(mode).getBoundingClientRect();
        el.style.transformOrigin = `${s.left + s.width / 2}px ${s.top + s.height / 2}px`;
        await anim(el, [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(.08)", opacity: 0 }], 420, "cubic-bezier(.5,0,.75,0)");
        el.style.opacity = "0"; setTimeout(() => { el.style.opacity = ""; el.style.transformOrigin = ""; }, 700); }
      go("face"); Face.set("pleased", 1400); Face.bounce();
      return true;
    }
    if (mode !== "face") go("face");   // from one screen to another: through her face, so she fetches the new one
    const [lx, ly] = FROM[name] || plugSpec(name).from;
    UI.lastAnim = { name: name, from: lx < 0 ? "left" : "right" };
    Face.set("curious", 1200); Face.look(lx, ly, 1100);
    await pause(420); if (inMeet()) return false;
    Face.bounce();
    if (name === "cameras") {
      const card = $("fetchCard");
      card.className = "on cams"; card.innerHTML = ph("video-camera");
      await anim(card, [{ transform: `translate(${lx * 46}vw, ${ly * 40}vh) scale(.1) rotate(${lx * 30}deg)`, opacity: 0 },
        { transform: "translate(0,0) scale(1.08) rotate(0)", opacity: 1, offset: .75 }, { transform: "scale(1)", opacity: 1 }], 620, "cubic-bezier(.2,.8,.3,1.1)");
      Face.set("happy", 1400);
      if (window.Office && Office.conn && Office.conn() && Office.conn() !== "home") { stills(keep, !his); setTimeout(() => card.classList.remove("on"), 900); }   // build 23: away = stills
      else if (NAT && NAT.cams) { UI.camsAt = Date.now(); if (!his && NAT.camsStay) NAT.camsStay(); else if (keep && NAT.camsOn) NAT.camsOn(); else NAT.cams(); setTimeout(() => card.classList.remove("on"), 900); }   // (105: his face's stay; his phone's as before)
      else { toast("الكاميرات بتشتغل على التابلت بس"); setTimeout(() => card.classList.remove("on"), 1600); }
      return true;
    }
    holdUntil = Date.now() + hold;
    go(name); if (keep) kept = name;
    const el = pageEl(name);
    if (el && el.animate) {
      el.style.transformOrigin = `${(lx + 1) * 50}% ${(ly + 1) * 50}%`;
      await anim(el, [{ transform: `translate(${lx * 30}vw, ${ly * 30}vh) scale(.12) rotate(${lx * 14}deg)`, opacity: 0 },
        { transform: "translate(0,0) scale(1.04) rotate(0)", opacity: 1, offset: .72 }, { transform: "none", opacity: 1 }], 700, "cubic-bezier(.2,.8,.3,1.1)");
    }
    Face.set("happy", 1500);
    return true;
  }
  function anim(el, frames, ms, easing) {
    return new Promise((ok) => {
      try { const a = el.animate(frames, { duration: ms, easing: easing }); a.onfinish = () => ok(); a.oncancel = () => ok(); setTimeout(ok, ms + 200); }
      catch (e) { ok(); }
    });
  }
  /** a small icon on her face was touched: its screen comes, once. Children touch twice: until build 99 the second touch sent it back and fetched it again, and two quick ones were her silence, too (data-nodbl) */
  let chipAt = 0;
  const chip = (name) => { const now = Date.now(); if (mode !== "face" || now - chipAt < 1500) return Promise.resolve(false); chipAt = now; if (name === "board" && window.Talk && Talk.near) Talk.near(); return show(name); };
  const UI = window.FaridaUI = { show, chip, go, stay: (ms) => { if (mode !== "face") holdUntil = Math.max(holdUntil, Date.now() + (ms || 60000)); }, get mode() { return mode; }, get kept() { return kept; }, lastAnim: null,
    /** the weather now (fx.js: rain / snow / sun / hot / cold), from the NAS or the tablet's last copy */
    get weather() { return home && home.weather && home.weather.now ? home.weather : null; } };

  let corner = null;   // build 148 (door.js): something covers her: her eyes small beside its ✕
  UI.corner = (el) => { corner = el || null; placeFace(); };
  function placeFace() {   // the one canvas of her eyes: full screen for her face, else shrunk onto the page's spot
    const box = $("faceBox");
    if (mode === "face" && !corner) { box.style.transform = "translate(0px, 0px) scale(1)"; return; }
    const spot = (corner || spotEl(mode)).getBoundingClientRect();
    const m = Face.metrics();
    const s = Math.min(spot.width / m.w, spot.height / m.h);
    const tx = spot.left + spot.width / 2 - m.cx * s, ty = spot.top + spot.height / 2 - m.cy * s;
    box.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${s.toFixed(4)})`;
  }
  addEventListener("resize", () => { placeFace(); if (mode === "weather") renderWeather(); });

  function toast(t) {
    const el = $("toast"); el.textContent = t; el.classList.add("on");
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("on"), 3400);
  }

  // taps and swipes
  $("spotClock").addEventListener("click", () => { show("face"); Face.react("greet"); });
  $("spotWeather").addEventListener("click", () => { show("face"); Face.react("greet"); });
  document.addEventListener("click", (e) => {   // build 9: her small eyes on a part's screen, tapped = back to her face (like the clock's)
    if (plugSpec(mode) && e.target && e.target.closest && e.target.closest(".plugscreen .eyespot")) { show("face"); Face.react("greet"); }
  });
  $("wnow").addEventListener("click", () => go("weather"));
  $("hours").addEventListener("click", () => go("weather"));
  $("wBack").innerHTML = ph("x-circle");
  $("wBack").addEventListener("click", () => go("clock"));
  $("faceClock").addEventListener("click", () => go("clock"));
  $("faceWx").addEventListener("click", () => go("weather"));
  // build 99 (Dec 24, he said «اعمل ايكون لل naughty board على يمين بره»; a few minutes before it he had asked her where it was): the stars board had been two swipes away, behind the weather. Now a star and an X
  // above the other small icons bring it with one touch. Only to look at, as ever: stars and X's are given from his phone (board.js). Not at his work: it carries the child's name and the reasons.
  const boardHere = () => { const B = window.FaridaBoard, f = $("faceBoard"); if (f) f.classList.toggle("on", !!(B && plugSpec("board")) && !(window.Office && Office.place && Office.place() === "away")); };
  $("faceBoard").innerHTML = ph("star") + ph("x-mark");
  $("faceBoard").addEventListener("click", () => {
    const B = window.FaridaBoard, f = $("faceBoard"), up = () => chip("board"); if (!B) return;
    f.classList.add("press"); setTimeout(() => f.classList.remove("press"), 260);
    if (B.v) return void up();
    Promise.race([Promise.resolve(B.poll && B.poll()), pause(4000)]).then(() => showing).then(() => (mode === "board" ? 0 : B.v ? up() : toast("لوحة النجوم مش واصلة من البيت دلوقتي")));   // (nothing of it here yet: she has just started, or the house is out of reach)
  });
  addEventListener("load", boardHere); if (window.FaridaPlug && FaridaPlug.on) FaridaPlug.on("place", boardHere);
  // (build 105: the clock page's «Cameras» button is gone: the cameras' icon is on her face's screen with the other small ones, and his face is its key: camkey.js, #faceCams)
  /** build 23 (Dec 20 «من بره البيت يجيبلي مكان الفيديوهات صوره بدل فيديو و تكون لحظيه عشان نوفر ال bandwidth»): away from
   *  home her «Cameras» is each camera as a still, refreshed every few seconds from the NAS over Tailscale; × or 3 minutes
   *  closes it, and the screen going off stops it. Nothing is kept on the tablet. Build 105: what his face opened (`stay`) stays an hour at most here, not three minutes (each still is his mobile
   *  data: no longer than his phone's button gives) */
  async function stills(keep, stay) {
    let box = $("stills");
    if (box) return;
    let list = null, every = 4;
    try { const r = await fetch("nas/farida/stills.json", { cache: "no-store" }); if (r.ok) { const b = await r.json(); list = b.cams || []; every = Math.max(2, +b.every || 4); } } catch (e) {}
    if (!list || !list.length) { toast("مش واصلة لكاميرات البيت دلوقتي"); return; }
    // build 147 (Dec 28, he said at work «مفيش صور بتاعه الكاميرات بتظهر، وكمان مفيش زرار الاكس»): each picture used to be fetched twice, and again every 4 s whether the one before had come or not: on a slow
    // line none ever finished. Now one at a time for each camera, fetched once; the next only after it; what is missing says why; a tap makes one big and small again; ✕ is a button that can't be missed
    box = document.createElement("div"); box.id = "stills";
    box.innerHTML = `<button class="shut" aria-label="Close">${ph("x-mark")}</button><div class="grid${list.length > 4 ? " many" : ""}">` +
      list.slice(0, 6).map((c) => `<figure data-n="${encodeURIComponent(c.n)}"><img alt=""><i class="st">بتوصل…</i><figcaption>${(c.l || c.n).replace(/[<>&]/g, "")}</figcaption></figure>`).join("") + (list.length === 3 || list.length === 5 ? `<div class="spare">كاميرا جديدة</div>` : "") + "</div>";   // build 144: the free place, where the next camera will go
    document.body.appendChild(box);
    requestAnimationFrame(() => box.classList.add("on"));
    S_stills.n = (S_stills.n || 0) + 1; S_stills.got = S_stills.bad = 0;
    let shut = false; const figs = [...box.querySelectorAll("figure")], urls = new Map();
    const one = async (f) => {
      const im = f.querySelector("img"), st = f.querySelector(".st"); let bad = 0;
      while (!shut && box.isConnected) {
        if (window.FaridaAsleep) return close();
        const big = box.querySelector("figure.big"); if (big && big !== f) { await pause(700); continue; }
        const t0 = Date.now(); let why = "", code = 0;
        try {
          const r = await fetch("nas/farida/still/" + f.dataset.n + ".jpg?t=" + t0, { cache: "no-store" });
          code = r.status; if (!r.ok) why = r.status === 503 ? "الكاميرا مش بترد" : "البيت مش بيرد (" + r.status + ")";
          else {
            const b = await r.blob(); if (shut) return; const u = URL.createObjectURL(b);
            try { await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = u; }); } catch (e) { URL.revokeObjectURL(u); throw e; }
            if (shut) return URL.revokeObjectURL(u);
            if (urls.get(f)) URL.revokeObjectURL(urls.get(f)); urls.set(f, u); im.classList.add("ok"); st.textContent = ""; bad = 0; S_stills.got++; f.dataset.at = String(Date.now());
          }
        } catch (e) { why = "الصورة ماوصلتش"; }
        if (why) { S_stills.bad++; if (++bad === 2) (window.FaridaPlug && FaridaPlug.err ? FaridaPlug.err(new Error("a camera picture did not come: " + (code || "no answer")), "stills") : 0); st.textContent = im.classList.contains("ok") ? (bad > 2 ? "صورة قديمة" : "") : why + "، بحاول تاني…"; }
        await pause(Math.max(400, (why ? Math.min(15, 2 * bad + 1) : every) * 1000 - (Date.now() - t0)));
      }
    };
    const end = setTimeout(() => close(), keep || stay ? 3600000 : 180000);
    function close() { if (shut) return; shut = true; clearTimeout(end); box.classList.remove("on"); setTimeout(() => { box.remove(); urls.forEach((u) => URL.revokeObjectURL(u)); }, 400); }
    box.querySelector(".shut").addEventListener("click", (e) => { e.stopPropagation(); close(); }); box.close = close;
    figs.forEach((f, k) => { f.addEventListener("click", () => { const was = f.classList.contains("big"); figs.forEach((x) => x.classList.remove("big")); f.classList.toggle("big", !was); }); setTimeout(() => one(f), k * 150); });
  }
  addEventListener("faridatouch", () => { lastTouch = Date.now(); });   // build 90: a finger on a living drawing (living.js keeps it for itself)
  const S_stills = window.Stills = { show: (o) => ((o && o.his) || (window.FaridaCamKey && FaridaCamKey.ok()) ? (stills(), true) : false) };   // (build 105: this way in has the key's door too)
  window.toast = toast;
  let sw = null;
  addEventListener("pointerdown", (e) => {
    lastTouch = Date.now();
    if (e.target && e.target.closest && e.target.closest("#ver")) { sw = null; return; }   // build 23: his hidden kill switch, not a touch that wakes her (below)
    Face.seen("touch"); sw = { x: e.clientX, y: e.clientY };
  }, true);
  addEventListener("pointerup", (e) => {
    if (!sw || mode === "face") { sw = null; return; }
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null;
    if (Math.abs(dx) < 90 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (dx < 0 && mode === "clock") go("weather");
    else if (dx > 0 && mode === "weather") go("clock");
  }, true);

  // ---------------- build 23, his hidden kill switch (he said Dec 20: «لما ادوس دوسه طويله عال version number يقفل ال app ك
  //      hidden kill switch»): press and hold her build number 1.5 s. A thin ring fills round the number while he holds
  //      (let go earlier = nothing at all); at the end her eyes close quickly and FaridaNative.quit() closes her app until
  //      he taps her icon, the tablet restarts or an update installs (Quit.java). It is never her single tap (wake / talk:
  //      those live on her face's canvas, the number sits above it) nor the «silent» double tap (data-nodbl, shush.js),
  //      and silent mode doesn't stop it. No sound (rule R23): only the ring and her eyes.
  // build 22.3 (Dec 21 00:08-00:12 it fired 4 times in 4 min, each reopened within a minute: too easy to hit): 3 s, then
  // the ring turns white and her eyes ask «sure?»; only lifting his finger THEN quits (sliding away, or resting there
  // 5 s more, = nothing)
  const KILL_MS = 3000, ARMED_MS = 5000;
  const kill = { held: 0, quit: 0, armed: 0 };
  UI.kill = kill;
  (function killSwitch() {
    const ve = $("ver"); if (!ve) return;
    ve.setAttribute("data-nodbl", "1");
    // the number's chip takes touches (the strip lets them through to her face); a wider invisible pad round it so a
    // finger finds it, the chip itself stays exactly where it shows
    const css = document.createElement("style"); css.id = "verHoldCss";
    css.textContent = "#strip>#ver{position:relative;pointer-events:auto;touch-action:none;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}" +
      "#strip>#ver::after{content:'';position:absolute;left:-12px;right:-18px;top:-16px;bottom:-4px}" +
      "#verRing{position:fixed;z-index:9;pointer-events:none;opacity:0;transition:opacity .25s;overflow:visible}#verRing.on{opacity:1}" +
      "#verRing rect{fill:none;stroke-width:2.5;stroke-linecap:round}#verRing .trk{stroke:rgba(255,255,255,.16)}" +
      "#verRing .arc{stroke:#3cf2e6;transition:stroke-dashoffset .25s ease-out}#verRing.done .arc{stroke:#fff}";
    document.head.appendChild(css);
    const NS = "http://www.w3.org/2000/svg";
    const ring = document.createElementNS(NS, "svg"); ring.id = "verRing"; ring.setAttribute("aria-hidden", "true");
    const trk = document.createElementNS(NS, "rect"); trk.setAttribute("class", "trk");
    const arc = document.createElementNS(NS, "rect"); arc.setAttribute("class", "arc");
    ring.appendChild(trk); ring.appendChild(arc); document.body.appendChild(ring);
    let P = 0, timer = 0, at = null;
    function place() {   // the ring hugs the chip, 4 px out, a pill like it
      const r = ve.getBoundingClientRect(), m = 4, w = r.width + 2 * m, h = r.height + 2 * m, rx = h / 2;
      ring.style.left = (r.left - m - 2) + "px"; ring.style.top = (r.top - m - 2) + "px";
      ring.setAttribute("width", w + 4); ring.setAttribute("height", h + 4);
      [trk, arc].forEach((el) => { el.setAttribute("x", 2); el.setAttribute("y", 2); el.setAttribute("width", w); el.setAttribute("height", h); el.setAttribute("rx", rx); });
      P = 2 * (w + h) - 8 * rx + 2 * Math.PI * rx;
      arc.style.strokeDasharray = P.toFixed(1) + " " + P.toFixed(1);
    }
    let armT = 0;
    function start(e) {
      if (kill.quit || timer || kill.armed || (e.button != null && e.button > 0) || e.isPrimary === false) return;
      e.stopPropagation(); e.preventDefault();
      at = { x: e.clientX, y: e.clientY };
      try { ve.setPointerCapture(e.pointerId); } catch (x) { /* fine */ }
      place();
      ring.classList.remove("done");
      arc.style.transition = "none"; arc.style.strokeDashoffset = P.toFixed(1);
      void ring.getBoundingClientRect();
      arc.style.transition = "stroke-dashoffset " + KILL_MS + "ms linear";
      arc.style.strokeDashoffset = "0";
      ring.classList.add("on");
      kill.held = Date.now();
      timer = setTimeout(fire, KILL_MS);
    }
    function letGo() {   // let go (or slid away) before the end: nothing happens, the ring runs back
      if (kill.armed) { disarm(); return; }
      if (!timer) return;
      clearTimeout(timer); timer = 0; at = null; kill.held = 0;   // (the capture stays till his finger lifts: that lift is ours, not her face's tap)
      arc.style.transition = "stroke-dashoffset .25s ease-out"; arc.style.strokeDashoffset = P.toFixed(1);
      ring.classList.remove("on");
    }
    function fire() {   // the ring is full: armed, her eyes ask; his lift quits
      timer = 0; kill.held = 0; kill.armed = Date.now();
      ring.classList.add("done");
      try { Face.set("surprised", ARMED_MS); } catch (x) { /* fine */ }
      armT = setTimeout(disarm, ARMED_MS);
    }
    function disarm() {   // slid away or rested on it: nothing
      clearTimeout(armT); armT = 0; kill.armed = 0; at = null;
      arc.style.transition = "stroke-dashoffset .25s ease-out"; arc.style.strokeDashoffset = P.toFixed(1);
      ring.classList.remove("on", "done");
    }
    function lift(e) {
      e.stopPropagation();
      if (!kill.armed) { const tap = !!timer && Date.now() - kill.held < 350; letGo(); if (tap) checkUpdate(); return; }
      clearTimeout(armT); armT = 0; kill.armed = 0; at = null;
      setTimeout(() => ring.classList.remove("on"), 600);
      quitNow();
    }
    ve.addEventListener("pointerdown", start);
    ve.addEventListener("pointermove", (e) => { if ((timer || kill.armed) && at && Math.hypot(e.clientX - at.x, e.clientY - at.y) > 40) letGo(); });
    ve.addEventListener("pointerup", lift);
    ve.addEventListener("pointercancel", letGo);
    ve.addEventListener("lostpointercapture", (e) => { if (!kill.armed) letGo(); });
    ve.addEventListener("contextmenu", (e) => e.preventDefault());
    ve.addEventListener("touchstart", (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // no text selection / long-press menu
    ve.addEventListener("click", (e) => e.stopPropagation());
  })();
  // Dec 22, he said «خليني لما اضغط click علي ال version يروح يدور عال update»: a short tap on her build number (a
  // hold is still the kill switch) asks the NAS to look at GitHub now (?upd=1) and takes a newer build at once
  // (FaridaNative.updateNow: no 20-min wait, the screen is on since he tapped it). Words only, no sound.
  let updAt = 0;
  async function checkUpdate() {
    if (Date.now() - updAt < 30000) return;
    updAt = Date.now();
    UI.upd = (UI.upd || 0) + 1;
    toast("بدوّر على نسخة جديدة…");
    for (let i = 0; i < 4; i++) {
      let h = null;
      try {
        const r = await fetch("nas/farida/home.json?v=" + VER + (i ? "" : "&upd=1"), { cache: "no-store" });
        if (r.ok) h = await r.json();
      } catch (e) { /* below */ }
      if (!h && !i) { toast("مش قادرة أوصل للـ NAS دلوقتي، جرّب كمان شوية"); updAt = 0; return; }
      if (h && h.app > VER) {
        let st = "go";
        try { st = NAT && NAT.updateNow ? String(NAT.updateNow(h.app)) : (NAT && NAT.update ? (NAT.update(h.app), "go") : "none"); } catch (e) { st = "err"; }
        toast(st === "busy" ? "النسخة " + h.app + " بتنزل دلوقتي" : st === "mine" ? "أنا على أحدث نسخة (v" + VER + ")" :
          "لقيت النسخة " + h.app + "، بتنزل وهرجع على طول");
        updAt = 0; return;
      }
      if (i < 3) await new Promise((ok) => setTimeout(ok, 15000));   // the NAS is asking GitHub meanwhile
    }
    toast("أنا على أحدث نسخة (v" + VER + ")");
    updAt = 0;
  }
  UI.checkUpdate = checkUpdate;
  // her eyes close quickly (only the drawing: no sleep, no lamp, no chirp) and the app goes. If the native side can't
  // (an old build, an error), her eyes open again and he can try once more.
  let shutT = 0;
  function quitNow(by) {
    if (kill.quit) return;
    kill.quit = Date.now();
    try { NAT && NAT.log && NAT.log("kill switch: " + (by || "held her build number")); } catch (e) { /* fine */ }
    try { if (window.Talk && Talk.hush) Talk.hush(); } catch (e) { /* fine */ }
    Face.holdShut(4000);
    shutT = setInterval(() => Face.holdShut(4000), 3000);
    setTimeout(() => {
      let ok = false;
      try { if (NAT && typeof NAT.quit === "function") { NAT.quit(); ok = true; } } catch (e) { /* below */ }
      if (!ok) { reopen(); return; }
      // still here 10 s later: the native side didn't close her: eyes open, he may try again
      setTimeout(() => { if (kill.quit) { reopen(); try { window.FaridaDiag && FaridaDiag.add("kill switch: still open 10 s after quit()"); } catch (e) { /* fine */ } } }, 10000);
    }, 350);
  }
  UI.quitNow = quitNow;   // (build 138: the OFF button in the corner, car-controls.js)
  function reopen() { clearInterval(shutT); shutT = 0; Face.holdShut(0); kill.quit = 0; }

  // back to her face by itself (her face is home): a screen she brought stays while he wants it, then she takes it back
  setInterval(() => {
    if (kept && kept === mode) return;
    const idle = Date.now() - Math.max(lastTouch, holdUntil - 60000);
    if (mode === "weather" && idle > 60000) show("face");
    if (mode === "clock" && idle > 90000) show("face");
    if (plugSpec(mode) && Date.now() > holdUntil && Date.now() - lastTouch > Math.min(20000, plugSpec(mode).hold)) show("face");   // build 9: a part's screen after its hold (a touch keeps it a while)
  }, 3000);

  // ---------------- light (build 8, he said Dec 20: «انا عايز الشاشه منوره علي اخرها علي طول حتي لو هيا نايمه»): the
  //      screen is ALWAYS at full brightness, asleep too; night and sleep are DRAWN by the page (lamp.js turns the
  //      room's light off around her closed eyes), never by dimming the screen
  let brightAt = 0;
  function bright() { brightAt = Date.now(); try { NAT && NAT.brightness && NAT.brightness(1); } catch (e) {} }
  function light() {
    // asleep = really asleep (closed eyes after a long while with nobody), not the first seconds while she wakes up
    const h = new Date().getHours(), night = h >= 23 || h < 6, asleep = Face.sleeping && Face.expression === "asleep";
    document.body.classList.toggle("night", night && !asleep);
    document.body.classList.toggle("asleep", asleep);
    if (asleep && mode !== "face") go("face");   // asleep: on her face
    if (Date.now() - brightAt > 10 * 60000) bright();
  }
  setInterval(light, 4000);

  window.onNativeResume = () => { lastTouch = Date.now(); placeFace(); bright(); if (Date.now() - homeAt > 5 * 60000) loadHome(); $("fetchCard").classList.remove("on"); if (window.FaridaPlug && !inMeet()) FaridaPlug.emit("resume"); };   // (build 85: a meeting goes on: her parts stay at rest)
  window.onNativePause = () => { if (window.FaridaPlug) FaridaPlug.emit("pause"); };
  // 22.5: his power press: her moments / pop-ups stop as when she is paused, and come back with the screen
  if (window.FaridaScreen) FaridaScreen.on((on) => { if (window.FaridaPlug) FaridaPlug.emit(on ? "resume" : "pause"); if (on) window.onNativeResume(); });

  // ---------------- start: she wakes up on her face (her home); ?page=clock|weather opens a screen (for checking)
  tick();
  renderWeather();
  loadHome();
  // her first heartbeat left before her ears / talk / faces were up (an empty `tk`); the second one, 25 s in, has them all
  setTimeout(loadHome, 25000);
  const q = location.search;
  if (/[?&]page=weather/.test(q)) go("weather");
  else if (/[?&]page=clock/.test(q)) go("clock");
  bright();
  setTimeout(light, 3000);
})();
