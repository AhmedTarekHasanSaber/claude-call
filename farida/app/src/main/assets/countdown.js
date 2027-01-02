// countdown.js: «العد التنازلي» (Jan 2, 2027, he sent a photo of a cube timer and asked: «ضيفلي ميزه جديده count down فالمميزات عشان لو حد عايز يستعملها … استعمل نفس ال theme دي انالوج و ديجيتال مع بعض مع
// التنبيهات الصوتيه بصوت فريده»). The cube: a black face, a round dial of 60 orange bars (the analog: what is left of the time, it empties from 12 backwards) round big white seven-segment digits (MM SS). Opened by a small
// chip on her face (it shows what is left while it runs), by «عدّي عشر دقايق» (the tool `countdown`), or as a screen of hers. Her voice: it began, the half, five minutes, one minute, ten seconds, the last
// five counted, it is over. Those sentences are made ONCE at home (farida_say.COUNT), fetched once and kept here, so they are heard with no internet; till they are there the device's own voice says the end.
// By the wall's clock and kept on the device: a page that begins again goes on with it. His switch `count` (kid.js) shuts all of it; silence, a meeting and the screen off win over every sound.
// Limit: it is the page's: with her app closed or behind another one nothing sounds; back in front it says at once that the time is over. Not in the car.
(function (W) {
  "use strict";
  const D = W.document, P = W.FaridaPlug, X = W.FaridaKid, NAT = W.FaridaNative || null;
  if (!P || !P.screen || (W.FaridaCar && W.FaridaCar.on) || (X && X.shut && X.shut("count"))) return;
  const KEY = "countdown", SAYS = "countdownSay", MAX = 99 * 60, RING_MS = 60000, LATE_MS = 600000, IN = "cubic-bezier(.22,1,.36,1)", OUT = "cubic-bezier(.5,0,.75,0)";
  const LINE = { start: "يلا بينا، العد التنازلي بدأ!", half: "عدّى نص الوقت، وفاضل النص التاني.", five: "فاضل خمس دقايق.", one: "فاضل دقيقة واحدة بس!", ten: "فاضل عشر ثواني!", last: "خمسة، أربعة، تلاتة، اتنين، واحد.", end: "الوقت خلص!" };   // (the same words as farida_say.COUNT)
  const diag = (e, w) => { try { P.err(e, "countdown " + w); } catch (x) { /* fine */ } }, now = () => Date.now();
  const S = { of: 300, left: 300000, end: 0, st: "set", said: {}, n: 0, rings: 0, heard: [] };   // st: set | run | pause | ring | over
  const left = () => (S.st === "run" ? Math.max(0, S.end - now()) : S.left);

  // ---- kept on the device
  function keep() { try { localStorage.setItem(KEY, JSON.stringify({ of: S.of, left: left(), end: S.end, st: S.st === "ring" ? "over" : S.st, said: S.said })); } catch (e) { /* it only won't survive a new page */ } }
  try { const o = JSON.parse(localStorage.getItem(KEY) || "null"); if (o && o.of > 0 && o.of <= MAX && /^(set|run|pause|over)$/.test(o.st)) Object.assign(S, { of: o.of, left: Math.max(0, Math.min(o.of * 1000, +o.left || 0)), end: +o.end || 0, st: o.st, said: o.said || {} }); } catch (e) { /* as new */ }
  if (S.st === "over" || (S.st === "run" && S.end - now() > S.of * 1000 + 2000)) { S.st = "set"; S.left = S.of * 1000; }   // (a clock put back: never a longer time than was asked)

  // ---- her sentences: their keys come with her settings (conf), their sound once from the house, then from here
  const V = { k: {}, b: {}, pcm: {}, busy: false, retry: 0 };
  try { V.b = JSON.parse(localStorage.getItem(SAYS) || "{}") || {}; } catch (e) { V.b = {}; }
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); };
  async function fetchAll() {
    if (V.busy || now() < V.retry) return; V.busy = true; let got = 0;
    try {
      for (const id of Object.keys(LINE)) {
        const k = V.k[id]; if (!k || (V.b[id] && V.b[id].k === k)) continue;
        const r = await fetch("nas/farida/board/" + k + ".ogg", { cache: "no-store" }); if (!r.ok) { V.retry = now() + 60000; continue; }
        const u = new Uint8Array(await r.arrayBuffer()); if (u.length < 500 || u.length > 200000) continue;
        V.b[id] = { k, b: b64(u) }; delete V.pcm[id]; got++;
      }
      if (got) try { localStorage.setItem(SAYS, JSON.stringify(V.b)); } catch (e) { /* till this page ends */ }
    } catch (e) { V.retry = now() + 60000; } finally { V.busy = false; }
  }
  async function pcm(id) {
    if (V.pcm[id]) return V.pcm[id]; const O = W.OfflineAudioContext || W.webkitOfflineAudioContext, x = V.b[id]; if (!x || !O) return null;
    try {
      const s = atob(x.b), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
      const f = (await new O(1, 1, 24000).decodeAudioData(u.buffer)).getChannelData(0), o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) o[i] = Math.max(-32768, Math.min(32767, Math.round(f[i] * 32767)));
      return (V.pcm[id] = id === "last" ? beats(o) : o);
    } catch (e) { diag(e, "sound"); return null; }
  }
  /** «خمسة، أربعة، …» as she said it → each number on its own second. Not five pieces = as it is, when it fits in the five seconds */
  function beats(o) {
    const w = 480, n = Math.floor(o.length / w), hot = []; let top = 0; for (let i = 0; i < n; i++) { let m = 0; for (let j = i * w; j < (i + 1) * w; j++) m = Math.max(m, Math.abs(o[j])); hot.push(m); top = Math.max(top, m); }
    const l = []; let a = -1, q = 0; for (let i = 0; i <= n; i++) { const on = i < n && hot[i] > top * .06; if (on) { if (a < 0) a = i; q = 0; } else if (a >= 0 && (++q >= 5 || i === n)) { l.push([a, i - q + 1]); a = -1; q = 0; } }
    const g = l.filter((x) => x[1] - x[0] >= 6); if (g.length !== 5) return o.length <= 24000 * 5 ? o : null;
    const out = new Int16Array(24000 * 5); g.forEach((x, i) => out.set(o.subarray(Math.max(0, x[0] - 1) * w, Math.min(o.length, (x[1] + 2) * w, Math.max(0, x[0] - 1) * w + 24000)), i * 24000)); return out;
  }
  const quiet = () => D.hidden || W.FaridaAsleep || (W.FaridaMeet && W.FaridaMeet.on) || (W.FaridaApps && W.FaridaApps.away && W.FaridaApps.away()), hushed = () => !!(W.Talk && W.Talk.S && now() < (W.Talk.S.hushTill || 0));
  const may = () => !quiet() && !hushed() && P.soundOk("alarm"), talking = () => { const T = W.Talk; return !!(T && T.S && T.S.state !== "idle"); };
  let sayN = 0;
  async function say(id) {
    const n = ++sayN; if (!may()) return ""; if (talking() && /^(start|ten|last)$/.test(id)) return "";   // (in a talk of hers only what matters is said)
    if (id !== "end" && ((P.night && P.night()) || (W.FaridaNews && W.FaridaNews.on))) return "";   // (at night, and over the bulletin: the end alone)
    const p = await pcm(id), T = W.Talk; if (n !== sayN || !may()) return ""; let how = "";
    if (p && T && T.sayReady) try { how = await T.sayReady({ t: LINE[id], pcm: p, solo: true, note: "(العد التنازلي: قلتي خلاص بصوتك «" + LINE[id] + "»، ماتقوليهاش تاني)" }); } catch (e) { diag(e, "say"); }
    if (how !== "talk" && how !== "alone" && how !== "no" && how !== "newer" && !talking() && /^(one|end)$/.test(id) && NAT && NAT.tts) try { NAT.tts(LINE[id]); how = "tts"; } catch (e) { diag(e, "tts"); }
    if (how) { S.heard.push(id + ":" + how); if (S.heard.length > 20) S.heard.shift(); } return how;
  }
  function hush() { sayN++; try { if (W.Talk && W.Talk.sayReady) W.Talk.sayReady(); } catch (e) { /* none */ } try { if (W.Talk && W.Talk.soloOff) W.Talk.soloOff("countdown"); } catch (e) { /* none */ } try { if (NAT && NAT.ttsStop) NAT.ttsStop(); } catch (e) { /* none */ } }

  // ---- what it does
  const ms0 = (sec) => Math.max(1, Math.min(MAX, Math.round(sec))) * 1000;
  function set(sec) { off(); hush(); S.of = ms0(sec) / 1000; S.left = S.of * 1000; S.st = "set"; S.said = {}; keep(); paint(); }
  function start(sec, quiet) {
    if (sec != null) set(sec); if (S.st === "run") return; off(); if (S.st === "over" || S.left <= 0) { S.left = S.of * 1000; S.said = {}; }
    const fresh = S.left >= S.of * 1000; S.end = now() + S.left; S.st = "run"; S.n++; keep(); go(); paint(); fetchAll(); if (fresh && !quiet && S.of > 12) say("start");
  }
  function pause() { if (S.st !== "run") return; S.left = left(); S.st = "pause"; hush(); keep(); paint(); }
  function reset() { set(S.of); }
  function add(sec) {
    if (S.st === "ring" || S.st === "over") { if (sec > 0) start(sec, true); return; } const was = left(), l = Math.max(1000, Math.min(MAX * 1000, was + sec * 1000)); if (l === was) return; hush();
    if (S.st === "set") { S.of = l / 1000; S.left = l; } else { S.of = Math.max(S.of, Math.ceil(l / 1000)); if (S.st === "run") S.end = now() + l; else S.left = l; for (const k of Object.keys(AT)) if (l > AT[k](S.of) * 1000) delete S.said[k]; }
    keep(); paint();
  }
  // when each is said (seconds left), and from how long a time on it makes sense
  const AT = { half: (t) => t / 2, five: () => 300, one: () => 60, ten: () => 10.4, last: () => 5.1 }, FROM = { half: 120, five: 600, one: 90, ten: 20, last: 6 };
  let tickT = 0;
  function go() { clearTimeout(tickT); tickT = 0; if (S.st === "run" || S.st === "ring") tickT = setTimeout(tick, S.st === "run" && left() > 12000 ? Math.min(250, left() % 1000 + 5) : 60); }
  function tick() {
    try {
      if (S.st === "run") {
        const l = left(); if (l <= 0) return over();
        for (const k of ["last", "ten", "one", "five", "half"]) {
          if (S.said[k] || S.of < FROM[k] || l > AT[k](S.of) * 1000) continue; const late = AT[k](S.of) * 1000 - l; S.said[k] = 1; keep();
          if (late < (k === "last" ? 300 : 1500) && !(k === "half" && Math.abs(S.of / 2 - 300) < 30)) say(k); break;   // (one it came too late for is skipped; ten minutes: «five left» says it all)
        }
      } else if (S.st === "ring") ring();
      if (P.shown() === "countdown") stay();
      paint();
    } catch (e) { diag(e, "tick"); } go();
  }
  // ---- it is over: the screen comes, a chime and her voice, again and again for a minute or till somebody touches it. (window.Timers only while it rings: her morning, the news and the gift wait for it)
  let ringAt = 0, lastRing = 0, bells = []; const RINGING = { API: 1, state: () => ({ board: true, on: true }) };
  function over() {
    const late = now() - S.end; S.left = 0; S.said = {};
    if (late > LATE_MS) { S.st = "set"; S.left = S.of * 1000; keep(); paint(); return; }   // (it ended long ago, with nobody here)
    S.st = "ring"; S.rings = 0; ringAt = now(); lastRing = 0; keep(); if (!W.Timers) W.Timers = RINGING; paint(); hush();
    try { if (!W.FaridaAsleep && !(W.FaridaMeet && W.FaridaMeet.on) && W.FaridaUI && P.shown() !== "countdown") W.FaridaUI.show("countdown"); if (W.Face && W.Face.set) W.Face.set("happy", 3000); } catch (e) { diag(e, "show"); }
    ring(); go();
  }
  function ring() {
    const t = now(); if (quiet()) ringAt = Math.max(ringAt, t); if (t - ringAt > RING_MS || t - S.end > LATE_MS) { off(); S.st = "over"; keep(); return; } if (quiet() || t - lastRing < 5200) return;   // (out of sight, asleep, a meeting: its minute begins when she is back)
    lastRing = t; const n = S.rings++; if (!may()) return;
    const F = W.FaridaSfx; let why = "none"; try { why = F && F.no ? F.no("asked") : "none"; } catch (e) { /* her voice alone */ }
    const bell = why === "" || why === "night"; if (bell) try { const h = F.play("chimes", { vol: .9 }); if (h) bells.push(h); } catch (e) { diag(e, "bell"); }
    if (n % 2 === 0) setTimeout(() => { if (S.st === "ring") say("end"); }, bell ? 900 : 0);
  }
  function off() { if (W.Timers === RINGING) try { delete W.Timers; } catch (e) { W.Timers = undefined; } for (const h of bells.splice(0)) try { h.stop(200); } catch (e) { /* it ended */ } if (S.st === "ring") { S.st = "over"; hush(); } }

  // ---- the cube
  const ICON = { timer: "M128,40a96,96,0,1,0,96,96A96.11,96.11,0,0,0,128,40Zm45.66,61.66-40,40a8,8,0,0,1-11.32-11.32l40-40a8,8,0,0,1,11.32,11.32ZM96,16a8,8,0,0,1,8-8h48a8,8,0,0,1,0,16H104A8,8,0,0,1,96,16Z",
    play: "M240,128a15.74,15.74,0,0,1-7.6,13.51L88.32,229.65a16,16,0,0,1-16.2.3A15.86,15.86,0,0,1,64,216.13V39.87a15.86,15.86,0,0,1,8.12-13.82,16,16,0,0,1,16.2.3L232.4,114.49A15.74,15.74,0,0,1,240,128Z",
    pause: "M216,48V208a16,16,0,0,1-16,16H160a16,16,0,0,1-16-16V48a16,16,0,0,1,16-16h40A16,16,0,0,1,216,48ZM96,32H56A16,16,0,0,0,40,48V208a16,16,0,0,0,16,16H96a16,16,0,0,0,16-16V48A16,16,0,0,0,96,32Z",
    again: "M224,128a96,96,0,0,1-94.71,96H128A95.38,95.38,0,0,1,62.1,197.8a8,8,0,0,1,11-11.63A80,80,0,1,0,71.43,71.39a3.07,3.07,0,0,1-.26.25L60.63,81.29l17,17A8,8,0,0,1,72,112H24a8,8,0,0,1-8-8V56A8,8,0,0,1,29.66,50.3L49.31,70,60.25,60A96,96,0,0,1,224,128Z",
    stop: "M216,56V200a16,16,0,0,1-16,16H56a16,16,0,0,1-16-16V56A16,16,0,0,1,56,40H200A16,16,0,0,1,216,56Z" };
  const ph = (n) => '<svg viewBox="0 0 256 256" aria-hidden="true"><path d="' + ICON[n] + '"/></svg>';
  let bars = ""; for (let i = 0; i < 60; i++) bars += `<rect x="489" y="76" width="22" height="92" rx="11" transform="rotate(${i * 6 + 3} 500 500)"/>`;
  // one digit, 100 × 180: a b c d e f g
  const SEG = ["14,6 86,6 72,22 28,22", "90,10 90,86 82,90 74,82 74,26", "90,94 90,170 74,154 74,98 82,90", "14,174 86,174 72,158 28,158", "10,94 10,170 26,154 26,98 18,90", "10,10 10,86 18,90 26,82 26,26", "20,90 28,82 72,82 80,90 72,98 28,98"], NUM = [63, 6, 91, 79, 102, 109, 125, 7, 127, 111];
  const digs = [196, 336, 548, 688].map((x) => `<g transform="translate(${x} 399) scale(1.12)">${SEG.map((p) => `<polygon points="${p}"/>`).join("")}</g>`).join("");
  const css = D.createElement("style"); css.textContent = `
#screen-countdown{direction:rtl;background:#050608;color:#eef2f8;font-family:Manrope,system-ui,sans-serif;--q:min(94vh,56vw);--s:calc((100vw - var(--q))/2)}
#screen-countdown .eyespot{position:absolute;margin:0;left:calc(var(--s)*.14);top:5vh;width:calc(var(--s)*.72);height:20vh}
#screen-countdown .cube{position:absolute;left:var(--s);top:calc((100vh - var(--q))/2);width:var(--q);height:var(--q);border-radius:calc(var(--q)*.13);background:linear-gradient(160deg,#23252a,#101114 45%,#0a0b0d);box-shadow:inset 0 0 0 1px #2c2f36,inset 0 2px 10px rgba(255,255,255,.06),0 2vh 6vh rgba(0,0,0,.7);touch-action:manipulation}
#screen-countdown .cube svg{display:block;width:100%;height:100%}
#screen-countdown .bars rect{fill:#ffa033;fill-opacity:.07;transition:fill-opacity .42s ${IN}}#screen-countdown .bars rect.on{fill-opacity:1}
#screen-countdown .digs polygon{fill:#fff;fill-opacity:.045}#screen-countdown .digs polygon.on{fill-opacity:1}
#screen-countdown.pause .digs{animation:cdp 1.6s ease-in-out infinite}#screen-countdown.ring .bars,#screen-countdown.ring .digs{animation:cdr .9s ease-in-out infinite}@keyframes cdp{50%{opacity:.35}}@keyframes cdr{50%{opacity:.18}}
#screen-countdown .col{position:absolute;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.4vh;width:calc(var(--s)*.84)}
#screen-countdown .col.l{left:calc(var(--s)*.08);top:27vh;bottom:19vh;gap:2vh}#screen-countdown .col.r{right:calc(var(--s)*.08);top:15vh;bottom:4vh}
#screen-countdown button{border:1px solid #2b2e35;background:#15171b;color:#eef2f8;font:700 4.4vh/1 Manrope,system-ui,sans-serif;border-radius:2.6vh;min-width:44px;min-height:44px;padding:0;display:flex;align-items:center;justify-content:center;gap:1vh;transition:transform .16s,background .22s}#screen-countdown button:active{transform:scale(.94);background:#23262d}#screen-countdown button svg{width:5vh;height:5vh;fill:currentColor;flex:none}
#screen-countdown .main{width:100%;height:max(48px,14vh);background:#ffa033;border-color:#ffa033;color:#1c1000;font-size:5vh}#screen-countdown .main:active{background:#e88c22}
#screen-countdown .rst{width:100%;height:max(44px,10.7vh)}#screen-countdown .pm{display:flex;width:100%;gap:1.4vh;direction:ltr}#screen-countdown .pm button{flex:1;height:max(44px,10.7vh);direction:rtl}
#screen-countdown .pre{display:grid;grid-template-columns:1fr 1fr;gap:1.6vh 1.4vh;width:100%}#screen-countdown .pre button{height:max(44px,13.5vh);flex-direction:column;gap:.5vh;font-size:5.2vh}#screen-countdown .pre small{font-size:2.7vh;font-weight:600;color:#9aa0aa}#screen-countdown .pre button.on{border-color:#ffa033;color:#ffb765}
@media (orientation:portrait){#screen-countdown{--q:min(92vw,50vh);--s:4vw}#screen-countdown .eyespot{left:25vw;top:3vh;width:50vw;height:12vh}#screen-countdown .cube{left:calc((100vw - var(--q))/2);top:17vh}#screen-countdown .col.l{left:4vw;width:92vw;top:calc(19vh + var(--q));bottom:auto;gap:1.4vh}#screen-countdown .col.l .main{height:7vh}#screen-countdown .rst,#screen-countdown .pm button{height:max(44px,5.4vh)}#screen-countdown .col.r{right:4vw;width:92vw;top:auto;bottom:2vh}#screen-countdown .pre{grid-template-columns:repeat(4,1fr);gap:1vh}#screen-countdown .pre button{height:max(44px,5.4vh);flex-direction:row;font-size:2.8vh}#screen-countdown .pre small{font-size:1.9vh}#screen-countdown button{font-size:2.4vh}#screen-countdown .main{font-size:3vh}#screen-countdown button svg{width:3vh;height:3vh}}
#faceCount{left:auto;right:12px;transform:translateY(2vh);display:flex;align-items:center;gap:.8vh;direction:ltr}body.face #faceCount{transform:none}#faceCount svg{width:3.6vh;height:3.6vh;margin:-.6vh 0;fill:currentColor}#faceCount.run{color:#ffb765;border-color:#5a3c16}`;
  (D.head || D.documentElement).appendChild(css);
  const el = D.createElement("section"), PRE = [1, 3, 5, 10, 15, 20, 30, 60]; el.setAttribute("aria-label", "Countdown"); el.setAttribute("data-nodbl", "1");
  el.innerHTML = `<div class="eyespot"></div><div class="cube" data-c="tap"><svg viewBox="0 0 1000 1000" role="img"><defs><radialGradient id="cdDial" cy=".38"><stop offset="0" stop-color="#15161a"/><stop offset=".8" stop-color="#08090b"/><stop offset="1" stop-color="#030304"/></radialGradient></defs><circle cx="500" cy="500" r="452" fill="url(#cdDial)" stroke="#2a2c31" stroke-width="3"/><g class="bars">${bars}</g><g class="digs">${digs}</g></svg></div>` +
    `<div class="col l"><button class="main" data-c="main"></button><button class="rst" data-c="reset">${ph("again")}<span>من الأول</span></button><div class="pm"><button data-c="-60">− دقيقة</button><button data-c="60">+ دقيقة</button></div></div>` +
    `<div class="col r"><div class="pre">${PRE.map((m) => `<button data-m="${m}">${m}<small>${m > 2 && m < 11 ? "دقايق" : "دقيقة"}</small></button>`).join("")}</div></div>`;
  const bar = [...el.querySelectorAll(".bars rect")], dig = [...el.querySelectorAll(".digs g")].map((g) => [...g.children]), main = el.querySelector(".main"), pres = [...el.querySelectorAll(".pre button")], svg = el.querySelector(".cube svg");
  const chip = D.createElement("button"); chip.id = "faceCount"; chip.className = "chip"; chip.setAttribute("data-nodbl", "1"); chip.setAttribute("aria-label", "Countdown"); chip.innerHTML = ph("timer") + "<span></span>"; const chipT = chip.lastChild;
  const two = (n) => String(n).padStart(2, "0"), secs = () => Math.ceil(left() / 1000 - .02); let was = "", wasN = -1, wasD = "";
  function paint() {
    const s = Math.max(0, secs()), d = two(Math.floor(s / 60)) + two(s % 60), run = S.st === "run" || S.st === "pause" || S.st === "ring", t = run ? Math.floor(s / 60) + ":" + two(s % 60) : "";
    if (chipT.textContent !== t) { chipT.textContent = t; chip.classList.toggle("run", run); }
    if (P.shown() !== "countdown") return;
    const n = S.st === "ring" ? 60 : Math.ceil(left() / (S.of * 1000) * 60 - .001); if (n !== wasN) { wasN = n; bar.forEach((b, i) => b.classList.toggle("on", i < n)); }
    if (d !== wasD) { wasD = d; dig.forEach((g, i) => g.forEach((p, j) => p.classList.toggle("on", !!(NUM[+d[i]] >> j & 1)))); svg.setAttribute("aria-label", t || d.slice(0, 2) + ":" + d.slice(2)); }
    const w = S.st + S.of; if (w !== was) { was = w; for (const k of ["pause", "ring"]) el.classList.toggle(k, S.st === k); main.innerHTML = S.st === "run" ? ph("pause") + "<span>وقّف</span>" : S.st === "ring" ? ph("stop") + "<span>تمام</span>" : ph("play") + "<span>" + (S.st === "pause" ? "كمّل" : "ابدأ") + "</span>"; pres.forEach((b) => b.classList.toggle("on", +b.dataset.m * 60 === S.of)); }
  }
  const stay = () => { try { if (W.FaridaUI && W.FaridaUI.stay) W.FaridaUI.stay(90000); } catch (e) { /* its own hold */ } };
  const tapMain = () => (S.st === "run" ? pause() : S.st === "ring" ? reset() : start());
  el.addEventListener("click", (e) => { e.stopPropagation(); const b = e.target.closest && e.target.closest("[data-c],[data-m]"); stay(); if (S.st === "ring") return reset(); if (!b) return; if (b.dataset.m) return set(+b.dataset.m * 60); const c = b.dataset.c; if (c === "main" || c === "tap") tapMain(); else if (c === "reset") reset(); else add(+c); });
  P.screen("countdown", { el, from: [.85, .3], hold: 90000, label: "العد التنازلي (بيتشغل بـ countdown)", onShow: () => { was = wasD = ""; wasN = -1; paint(); fetchAll(); }, onHide: () => { if (S.st === "ring" && !quiet()) reset(); }   // (closed by a hand = enough; gone by itself while nobody could hear = it still has to be said)
   });
  const show = () => { if (W.FaridaUI && P.shown() !== "countdown") return W.FaridaUI.show("countdown"); return Promise.resolve(true); };
  chip.addEventListener("click", () => { if (S.st === "ring") reset(); if (W.FaridaUI) W.FaridaUI.show("countdown"); });
  D.body.appendChild(chip);
  /** the first place at the right that no other chip of hers has (the calendar's chip takes the one after it: kid-cal.js) */
  function place() {
    if (W.FaridaKid && W.FaridaKid.on && W.FaridaKid.col) return W.FaridaKid.col();   // (a person's phone: her icons stand in one order, kid.js)
    if (!D.body.classList.contains("face")) return;
    const H = W.innerHeight, h = chip.offsetHeight || H * .055, step = H * .066, l = ["faceClock", "faceWx", "faceApps", "faceBoard", "faceCams"].map((i) => D.getElementById(i)).filter((e) => e && getComputedStyle(e).display !== "none" && e.offsetHeight).map((e) => e.getBoundingClientRect());
    let b = 10; for (let i = 0; i < 9; i++, b = 10 + i * step) if (!l.some((r) => H - b > r.top - 3 && H - b - h < r.bottom + 3)) break;
    const v = Math.round(b) + "px"; if (chip.style.bottom !== v) chip.style.bottom = v;
  }
  place(); setInterval(place, 3000); W.addEventListener("resize", place); W.addEventListener("load", place);

  // ---- by voice
  const say1 = (n, one, twoW, few) => (n === 1 ? one : n === 2 ? twoW : n < 11 ? n + " " + few : n + " " + one.split(" ")[0]);
  function words(s) { const m = Math.floor(s / 60), x = s % 60; return [m ? say1(m, "دقيقة واحدة", "دقيقتين", "دقايق") : "", x || !m ? say1(x, "ثانية واحدة", "ثانيتين", "ثواني") : ""].filter(Boolean).join(" و"); }
  const fact = () => (S.st === "run" ? "العد التنازلي شغال، فاضل " + words(secs()) : S.st === "pause" ? "العد التنازلي واقف مؤقتًا على " + words(secs()) : S.st === "ring" ? "العد التنازلي خلص وبيرن دلوقتي" : "مفيش عد تنازلي شغال");
  P.tool({ name: "countdown", description: "Her countdown timer on the screen (a cube with a dial and digits; her voice says the alerts by itself). start = count down from minutes + seconds (99 minutes at most) («عدّي عشر دقايق», «شغلي تايمر خمس دقايق»); pause / resume; add = more time (minutes / seconds); stop = end it or stop its ringing; left = how much is left; show = only open it.",
    parameters: { type: "OBJECT", properties: { do: { type: "STRING", enum: ["start", "pause", "resume", "add", "stop", "left", "show"] }, minutes: { type: "NUMBER" }, seconds: { type: "NUMBER" } }, required: ["do"] } }, (a) => {
    const sec = Math.round((+a.minutes || 0) * 60 + (+a.seconds || 0)), d = String(a.do || "");
    if (d === "start") { if (sec > MAX) return { result: "(العداد آخره ٩٩ دقيقة، وماشغلتيش حاجة. قوليله كده في جملة قصيرة واسأليه يحب كام)" }; if (sec < 1) { show(); return { result: "(ماقالش كام دقيقة: اسأليه في كلمتين. العداد مفتوح قدامه يختار منه كمان)" }; } start(sec, true); show(); return { result: "(بدأ العد التنازلي من " + words(sec) + " وظاهر على الشاشة. قوليها في جملة قصيرة، والتنبيهات هتطلع لوحدها)" }; }
    if (d === "pause") { if (S.st !== "run") return { result: "(" + fact() + ")" }; pause(); return { result: "(وقف مؤقتًا. " + fact() + ")" }; }
    if (d === "resume") { if (S.st !== "pause") return { result: "(" + fact() + ")" }; start(null, true); return { result: "(كمّل. " + fact() + ")" }; }
    if (d === "add") { if (!sec) return { result: "(ماقالش يزود كام: اسأليه)" }; if (S.st !== "run" && S.st !== "pause" && S.st !== "ring") return { result: "(" + fact() + "، فماتزودش حاجة)" }; add(sec); return { result: "(" + fact() + ")" }; }
    if (d === "stop") { const on = S.st === "run" || S.st === "pause" || S.st === "ring"; reset(); return { result: on ? "(العد التنازلي اتقفل)" : "(مفيش عد تنازلي شغال أصلًا)" }; }
    if (d === "show") { show(); return { result: "(العداد على الشاشة. " + fact() + ")" }; }
    return { result: "(" + fact() + ")" };
  });
  P.context("countdown", () => (S.st === "set" || S.st === "over" ? "" : fact()), 35);
  const back = () => { if (S.st === "run") tick(); else paint(); place(); }; P.on("resume", back); D.addEventListener("visibilitychange", () => { if (!D.hidden) back(); });
  W.FaridaCount = { S, V, LINE, AT, start, pause, reset, add, set, say, beats, words, place, left, conf(k) { if (!k || typeof k !== "object") return; V.k = k; fetchAll(); } };
  paint(); if (S.st === "run") setTimeout(tick, 1500);   // (a page that began again: her other parts first)
})(window);
