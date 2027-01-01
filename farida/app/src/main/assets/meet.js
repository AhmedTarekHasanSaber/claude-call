// meet.js: meeting mode (build 85). He said, Dec 23 at night: «لما ادوس دوسه طويله عالشاشه تدخل فال meeting mode بدل القلوب / تعرف اني فاجتماع /
// متعملش اي صوت تحت اي سبب / تشغل wisper و تسجل المحادثه بالكامل و تعملي summary بعد م الاجتماع يخلص»:
//  - a long press of TWO fingers on her full face starts it (a ring fills round them: 1.2 s), two anywhere on its screen end it (build 93, he said «وضع الاجتماع
//    يبقي hold بصباعين مش صباع واحد»); his words do too («أنا في اجتماع», talk.js), and his phone (meet_on / meet_off). One finger's hold is her hearts, as before;
//  - all of her rests meanwhile (polyfills.js FaridaScreen.meeting): her mic, her camera and her talk are closed first, and only then the native side
//    opens its own recorder; style.css (body.meet) leaves her eyes, this screen and her build number, nothing else, whoever asks for it;
//  - she sits and writes: a notebook under her eyes. Its pen goes on by what was really spoken (the native side says it 4 times a second) and rests when
//    it is quiet, so a look at her tells him that she hears the room;
//  - after it a silent card, then the summary's page, from the NAS onto her screen only. Never said aloud, never sent to Google, and not a word of a
//    meeting in any log: not in an error either (what the NAS answered is never quoted).
(function () {
  "use strict";
  const W = window, D = document, P = W.FaridaPlug, NAT = W.FaridaNative || null;
  if (W.FaridaMeet) return;
  const RING_MS = 250, HOLD_MS = 1200, NEW_MS = 1800, END_MS = 1500, KID_RING_MS = 1500, KID_MS = 4000, TOGETHER_MS = 600, ALONE_MS = 20000, MIC_MS = 700, LOST_MS = 5000, CALM_MS = 60000, LONG_CALM_MS = 2 * 3600000,
    CARD_MS = 12 * 3600000, PAGE_MS = 5 * 60000, ASK_MS = 10000, LINE_MS = 6500, KEY = "faridaMeet", ID = /^[0-9a-f]{12}$/;
  const ph = (n) => `<svg viewBox="0 0 256 256">${(W.PH || {})[n] || ""}</svg>`, AR = (n) => String(n).replace(/\d/g, (c) => "٠١٢٣٤٥٦٧٨٩"[+c]);
  const say = (t) => { try { W.toast && W.toast(t); } catch (e) {} };
  const err = (e, w) => { try { P && P.err ? P.err(e, w) : W.FaridaDiag && FaridaDiag.add("meet", e, w); } catch (x) {} };
  const log = (t) => { try { NAT && NAT.log && NAT.log("meet: " + t); } catch (e) {} };
  const shut = () => { try { return !!(W.FaridaKid && FaridaKid.shut && FaridaKid.shut("meet")); } catch (e) { return false; } };   // (a person's phone, Dec 31: only with his switch)
  const can = () => !!(NAT && NAT.meetStart && NAT.meetStop) && !shut();
  /** ph: "" | "starting" | "on" | "ending"; home = the newest meeting the NAS told of */
  const S = { ph: "", by: "", stopFor: "", stopAt: 0, now: null, pushAt: 0, endAt: 0, home: null, muteAt: 0, ready: false };
  // kept on the tablet: counts, times and states; never a word of a meeting, not its title either
  let st = { day: "", n: 0, ms: 0, why: "", last: null, state: "", seen: "", short: "", del: [], calm: 0 };
  try { st = Object.assign(st, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  const dayOf = (t) => { const d = new Date(t); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
  const today = () => { const k = dayOf(Date.now()); if (st.day !== k) { st.day = k; st.n = st.ms = 0; } return k; };
  /** «دقيقة»، «٣ دقايق»، «٤٢ دقيقة»، «ساعة و١٠ دقايق» */
  function long(ms) {
    const say1 = (n, a, b, c) => (n === 1 ? a : n === 2 ? b : AR(n) + " " + (n <= 10 ? c : a)), m = Math.max(1, Math.round((+ms || 0) / 60000)), h = Math.floor(m / 60), r = m % 60, mins = (n) => say1(n, "دقيقة", "دقيقتين", "دقايق");
    return h ? say1(h, "ساعة", "ساعتين", "ساعات") + (r ? " و" + mins(r) : "") : mins(m);
  }

  // ---------------- in and out. The order is the whole of it: the gate (her mic, camera and talk are closed, not a sound of hers from here on), then the native recorder
  /** what the native side says now, null when it says nothing */
  function read() { try { const o = NAT && NAT.meetState ? JSON.parse(String(NAT.meetState() || "{}")) : null; return o && typeof o === "object" && o.on != null ? o : null; } catch (e) { err(new Error("bad state"), "meet read"); return null; } }
  const NOT = { "no mic": "المايك مش شغال، مقدرتش أبدأ الاجتماع", "no room": "مفيش مكان على التابلت أسجّل عليه الاجتماع", busy: "التابلت مشغول ثانية، جرّبوا تاني" };
  /** by = "hold" | "phone" | "voice" → is she in one (or on her way into it)? */
  function start(by) {
    if (S.ph) return S.ph !== "ending";
    if (shut()) { say("وضع الاجتماع مقفول على الموبايل ده"); return false; }
    if (!can()) { say("وضع الاجتماع محتاج نسخة أجدد من التطبيق"); return false; }
    S.ph = "starting"; S.by = by; S.stopFor = ""; S.now = null; S.muteAt = 0; log("start (" + by + ")");
    try { if (NAT.camsClose) NAT.camsClose(); } catch (e) { err(e, "meet cams"); }   // (the cameras were over her: his phone asked)
    try { enter(true); } catch (e) { err(e, "meet enter"); }   // (a drawing that failed never keeps her half in and half out: the recorder is asked all the same)
    const t0 = Date.now(), open = () => /^(?:on|starting)$/.test(W.Ears ? String(W.Ears.state) : "");
    const wait = () => (open() && Date.now() - t0 < MIC_MS ? setTimeout(wait, 30) : begin(by)); setTimeout(wait, 90);   // (90: Chrome lets go of the mic a moment after it is told to)
    return true;
  }
  function begin(by) {
    if (S.ph !== "starting") return;
    let r = "err"; try { r = String(NAT.meetStart(by) || "err"); } catch (e) { err(e, "meet start"); }
    if (r !== "ok" && r !== "on") { log("not started: " + r.slice(0, 40)); over(); setTimeout(() => say(NOT[r] || "مقدرتش أبدأ الاجتماع، جرّبوا تاني"), 400); return; }
    S.ph = "on"; S.pushAt = Date.now(); const o = read(); if (o && o.on) took(o);
    if (S.stopFor) stop(S.stopFor);
  }
  function stop(why) {
    if (!S.ph) return false; if (S.ph === "ending") return true;
    if (S.ph === "starting") { S.stopFor = why; return true; }   // (its end was asked before it had begun)
    S.ph = "ending"; S.stopAt = Date.now(); el.classList.remove("sp"); el.classList.add("done");
    let r = "err"; try { r = String(NAT.meetStop(why)); } catch (e) { err(e, "meet stop"); }
    log("stop (" + why + "): " + r.slice(0, 40)); if (r !== "ok") look();
    return true;
  }
  /** no word of the native side where there should be one: it is asked, and what it says counts. No answer at all = she stays in it: the recorder may be
   *  running, and not a sound is worth more than her face back by itself; his press ends it then */
  function look() { const o = read(); if (o ? o.on : S.ph === "on") return true; if (S.ph) finish(o && o.last); return false; }
  let watchT = 0;
  function watch() {
    clearInterval(watchT); watchT = setInterval(() => {
      const t = Date.now(); if (!S.ph) return void clearInterval(watchT);
      if (S.ph === "ending" && t - S.stopAt > 3000 && look()) { S.ph = "on"; el.classList.remove("done"); log("still on after its stop"); }   // honest: it goes on, he can press again
      if (S.ph === "on" && t - S.pushAt > LOST_MS) { S.pushAt = t - LOST_MS + 2000; if (look()) took(read()); }
    }, 1000);
  }
  /** the native side's word (4 times a second while it records, and at every change; a page loaded again hears it too) */
  function took(o) {
    if (typeof o === "string") { try { o = JSON.parse(o); } catch (e) { return err(new Error("bad state"), "meet push"); } }
    if (!o || typeof o !== "object") return;
    if (o.on) {
      if (S.ph === "starting") return; S.now = o; S.pushAt = Date.now();
      if (!S.ph) { S.ph = "on"; S.by = "-"; S.muteAt = 0; log("in one already"); enter(S.ready); }   // her page was loaded again in the middle of it
      return draw(o);
    }
    if (S.ph === "starting") return; if (S.ph) { const n = read(); if (n && n.on) return; return finish(o.last); }   // (a late word about the one before it)
    if (o.last) ended(o.last);
  }
  function finish(last) { over(); log("over" + (last ? " (" + String(last.why).slice(0, 8) + ")" : "")); if (last) ended(last); }
  /** her drawing, his pad, a game: closed, before it and after it (a board left open an hour ago is no use to anybody) */
  const wipe = () => { try { if (W.Draw && Draw.busy) { Draw.clear(true); Draw.tool("clear_drawing", {}); } } catch (e) { err(e, "meet draw"); } };
  function enter(moves) {
    build(); wipe(); el.classList.toggle("now", !moves); el.classList.remove("done", "bad", "sp"); shown = {};
    pen.at = 0; pen.quiet = 99; clean(); tm.textContent = AR("00:00"); sub.textContent = QUIET; pose();
    D.body.classList.add("meet");
    if (W.FaridaScreen && FaridaScreen.meeting) FaridaScreen.meeting(true);
    try { if (W.Face && Face.meet) Face.meet(true); } catch (e) { err(e, "meet face"); }
    void el.offsetWidth; el.classList.add("on"); watch();
  }
  /** her life is back, as it was: silent stays silent, a mic closed by hand stays closed, asleep stays asleep (nobody touched them) */
  function over() {
    S.ph = ""; S.endAt = Date.now(); S.now = null; wipe(); el.classList.remove("on", "now", "sp");
    try { if (W.Face && Face.meet) Face.meet(false); } catch (e) { err(e, "meet face"); }
    if (W.FaridaScreen && FaridaScreen.meeting) FaridaScreen.meeting(false);
    setTimeout(() => { if (!S.ph) D.body.classList.remove("meet"); }, 320);
  }

  // ---------------- the long press of two fingers
  // Build 93 (Dec 24, he said «وضع الاجتماع يبقي hold بصباعين مش صباع واحد»): two fingers that rest on her together start one, and two on its screen end it. One finger does
  // neither any more (three had begun by themselves that morning): its hold is her hearts again, whoever it is.
  // Children press her face, and a hand of theirs mustn't write down an evening of the house. So it goes by whom she saw in the last 20 s: a grown-up she knows = 1.2 s; a
  // child she knows (the 24.7 list, mind.js), a grown-up beside them or not, or a game on her glass = 4 s; nobody she can tell (the dark, one who stands over her) = 1.8 s, with
  // the ring filling from the start. In one she sees nobody: 1.5 s end it, whoever it is. The two come down together (TOGETHER_MS): one that has rested there for a while and a second
  // that comes later are a hand on the glass, or two children (to end one the second may come whenever it likes: the line under her has just asked for it)
  const saw = { kid: 0, grown: 0 }, lately = (t) => Date.now() - t < ALONE_MS, kidOnly = () => lately(saw.kid) && !lately(saw.grown);
  /** … and by voice: said in a chat of hers with a child (pals.js), with no grown-up she knows in front: it is a game, not a meeting */
  const grown = (ms) => Date.now() - saw.grown < (ms || ALONE_MS);   // (talk.js: her news are for them)
  const childs = () => { if (lately(saw.grown)) return false; try { return kidOnly() || !!(W.FaridaPals && FaridaPals.friend && FaridaPals.friend()); } catch (e) { return kidOnly(); } };
  /** a game is on: little fingers rest on her glass, whoever she sees */
  const playing = () => { try { return !!(W.FaridaGames && FaridaGames.busy); } catch (e) { return false; } };
  const isKid = (pid) => { try { return !!(W.Mind && Mind.kid && Mind.kid(pid)); } catch (e) { return false; } };
  /** the fingers on her glass: where each came down, has it gone from there, is it a palm, is it on her, on the meeting's screen. (One on a drawing that lives is that drawing's: living.js) */
  const marks = new Map(); let press = null, ring = null, drewAt = 0, askT = 0;
  /** his drawing is still on her glass (ink.js: 4 s after its last line): a finger that rests there is thinking about the next one */
  const drawing = () => { try { return Date.now() - drewAt < 4000 && !!(W.Ink && Ink.busy && Ink.busy()); } catch (e) { return false; } };
  /** her face; and in a game with pictures (style.css, body.gaming: her face is put away) the black round them. A picture itself is the game's, however long a finger stays on it */
  const onHer = (t) => !!t && (t.id === "face" || (t === D.body && playing()));
  const wide = (e) => e.pointerType === "touch" && (e.width || 0) > 70 && (e.height || 0) > 70;   // (a palm: face.js's own measure)
  function drop() { if (!press) return; clearTimeout(press.t1); clearTimeout(press.t2); press = null; if (ring) ring.classList.remove("on"); }
  W.addEventListener("pointerdown", (e) => {
    if (st.calm && !S.ph) { st.calm = 0; keep(); }
    if (e.isPrimary) marks.clear(); drop(); clearTimeout(askT); marks.set(e.pointerId, { x: e.clientX, y: e.clientY, far: false, palm: wide(e), her: onHer(e.target), in: !!el && el.contains(e.target), t: Date.now() });
    const l = [...marks.values()], [a, b] = l; if (l.length === 1 && a.in && S.ph === "on") askT = setTimeout(() => { el.classList.add("two"); askT = setTimeout(() => el.classList.remove("two"), 2600); }, 700);   // (one finger that waits for the ring: the line under her says «بصباعين»)
    if (l.length !== 2 || l.some((m) => m.far || m.palm) || !can()) return;
    const end = S.ph === "on" && a.in && b.in; if (!end && (S.ph || !a.her || !b.her || b.t - a.t > TOGETHER_MS || !W.Face || !Face.full || drawing())) return;
    const kid = !end && (lately(saw.kid) || playing()), p = press = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y), end, kid }, from = kid ? KID_RING_MS : RING_MS, to = end ? END_MS : kid ? KID_MS : lately(saw.grown) ? HOLD_MS : NEW_MS;
    p.t1 = setTimeout(() => ringOn(p, to - from), from);
    p.t2 = setTimeout(() => { if (press !== p) return; press = null; if (ring) { ring.classList.add("full"); ring.classList.remove("on"); } if (p.end) stop("hold"); else start("hold"); }, to);
  }, true);
  W.addEventListener("pointermove", (e) => {
    const m = marks.get(e.pointerId); if (!m || m.far) return;
    if (Math.hypot(e.clientX - m.x, e.clientY - m.y) > Math.max(20, W.innerHeight * .035)) { m.far = true; drop(); clearTimeout(askT); } else if (press && wide(e)) { m.palm = true; drop(); }   // a stroke, a pinch, or a palm that was a fingertip a moment ago
  }, true);
  for (const k of ["pointerup", "pointercancel"]) W.addEventListener(k, (e) => {
    const m = marks.get(e.pointerId); if (!m) return; marks.delete(e.pointerId); drop(); if (el && !el.classList.contains("two")) clearTimeout(askT); if (m.far) drewAt = Date.now();
  }, true);
  // the browser's own count of the fingers on the glass: a lift that another part of the page kept for itself (or that was lost) never leaves one finger counted as two
  for (const k of ["touchend", "touchcancel"]) W.addEventListener(k, (e) => { if (press && e.touches && e.touches.length < 2) drop(); }, { capture: true, passive: true });
  /** the ring round his two fingers: two halves turned into view one after the other (transforms only), and what it is for over it */
  function ringOn(p, ms) {
    if (press !== p) return; build();
    const h = W.innerHeight, w = W.innerWidth, half = h * .19, d = Math.max(h * .28, Math.min(h * .56, p.d + h * .16)); ring.style.setProperty("--d", d + "px");
    ring.style.setProperty("--ms", ms + "ms"); ring.style.transform = `translate(${p.x}px,${p.y}px)`;
    ring.classList.toggle("low", p.y - d / 2 < h * (p.end ? .3 : .13));   // (the label under the ring where it would cover the words at the top)
    ring.lastChild.style.marginLeft = Math.max(half - p.x, Math.min(w - half - p.x, 0)) + "px";
    ring.lastChild.lastChild.textContent = p.end ? "قفل الاجتماع" : "وضع الاجتماع";
    ring.classList.remove("full", "on"); void ring.offsetWidth; ring.classList.add("on");
  }

  // ---------------- her screen in it
  const QUIET = "ساكتة خالص وبكتب كل اللي بيتقال", IN = "cubic-bezier(.22,1,.36,1)", OUT = "cubic-bezier(.5,0,.75,0)";
  const CSS = `
#meet { position: fixed; left: 0; top: 0; width: 100vw; height: 100vh; z-index: 2147483600; direction: rtl; visibility: hidden; pointer-events: none; touch-action: none; overflow: hidden;
  text-align: center; font-family: Manrope, system-ui, sans-serif; transition: visibility 0s .32s; }
#meet.on { visibility: visible; pointer-events: auto; transition: none; }
#meet .top, #meet .hint, #meet .book { opacity: 0; transition: transform .32s ${OUT}, opacity .32s ${OUT}; will-change: transform, opacity; }
#meet .top { position: absolute; left: 0; right: 0; top: 8vh; transform: translateY(-3vh); }
#meet .hint { position: absolute; left: 0; right: 0; bottom: 2.6vh; transform: translateY(2vh); font-size: 2.6vh; line-height: 1.4; font-weight: 600; color: #6d7a82; }
#meet .book { position: absolute; left: 50%; bottom: 7.6vh; width: 100vh; height: 30vh; margin-left: -50vh; transform: translateY(26vh); direction: ltr; }
#meet.on .top, #meet.on .hint, #meet.on .book { opacity: 1; transform: none; transition: transform .42s ${IN}, opacity .42s ${IN}; }
#meet.on.two .hint { color: #e6f5f4; transform: scale(1.18); }
#meet.now .top, #meet.now .hint, #meet.now .book { transition: none; }
#meet .row { display: flex; align-items: center; justify-content: center; gap: 1.8vh; font-weight: 700; font-size: 4vh; line-height: 1.3; color: #b4c0c6; }
#meet .tm { font-variant-numeric: tabular-nums; min-width: 11vh; text-align: right; }
#meet .dot { position: relative; width: 1.9vh; height: 1.9vh; margin-left: .5vh; flex: none; }
#meet .dot i { position: absolute; left: 0; top: 0; width: 100%; height: 100%; border-radius: 50%; background: #e5534b; }
#meet .dot i:first-child { opacity: .3; transition: transform .25s linear; will-change: transform; }
#meet .sub { margin-top: 1.1vh; font-weight: 500; font-size: 2.9vh; line-height: 1.5; color: #83919a; }
#meet.bad .sub { color: #f0aa3c; font-weight: 700; }
#meet .book > svg { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; }
#meet .lines { transition: opacity .32s ${OUT}; } #meet .lines.turn { opacity: 0; }
#meet .ln { position: absolute; overflow: hidden; visibility: hidden; } #meet .ln.w { visibility: visible; }
#meet .ln svg { display: block; width: 100%; height: 100%; fill: none; stroke: #63bdb7; stroke-linecap: round; stroke-linejoin: round; }
#meet .ln.go, #meet .ln.go svg { transition: transform .3s linear; will-change: transform; }
#meet .pen { position: absolute; left: 0; top: 0; width: 0; height: 0; transition: transform .3s linear; will-change: transform; }
#meet .pen.rest, #meet .pen.up { transition: transform .42s ${IN}; }
#meet .pen svg { position: absolute; left: -1.3vh; bottom: 0; width: 2.6vh; height: 13vh; transform-origin: 50% 100%; }
#meet.sp .pen:not(.rest) svg { animation: meetPen .36s ease-in-out infinite alternate; }
@keyframes meetPen { from { transform: translateY(0) rotate(0deg); } to { transform: translateY(-.55vh) rotate(2.5deg); } }
#meet.done .lines, #meet.done .pen { opacity: .45; }
#meetRing { position: fixed; left: 0; top: 0; width: 0; height: 0; z-index: 2147483601; pointer-events: none; opacity: 0; transition: opacity .32s ${OUT}; }
#meetRing.on { opacity: 1; transition: opacity .12s linear; }
#meetRing .c { position: absolute; left: calc(var(--d) / -2); top: calc(var(--d) / -2); width: var(--d); height: var(--d); }
#meetRing.full .c { transform: scale(1.14); transition: transform .32s ${OUT}; }
#meetRing .trk { position: absolute; left: 0; top: 0; right: 0; bottom: 0; border-radius: 50%; border: 1.3vh solid rgba(20, 28, 31, .82); box-shadow: 0 0 0 .2vh rgba(120, 140, 148, .22), inset 0 0 0 .2vh rgba(120, 140, 148, .22); }
#meetRing .hf { position: absolute; top: 0; width: 50%; height: 100%; overflow: hidden; } #meetRing .hf.r { left: calc(50% - .5px); width: calc(50% + .5px); } #meetRing .hf.l { left: 0; width: calc(50% + .5px); }
#meetRing .hf i { position: absolute; top: 0; width: var(--d); height: var(--d); box-sizing: border-box; border-radius: 50%; border: 1.3vh solid transparent; transform: rotate(-135deg); }
#meetRing .hf.r i { right: 0; border-top-color: #3cf2e6; border-right-color: #3cf2e6; } #meetRing .hf.l i { left: 0; border-bottom-color: #3cf2e6; border-left-color: #3cf2e6; }
#meetRing.on .hf.r i { animation: meetArc calc(var(--ms) / 2) linear forwards; } #meetRing.on .hf.l i { animation: meetArc calc(var(--ms) / 2) linear calc(var(--ms) / 2) forwards; }
#meetRing.full .hf i { transform: rotate(45deg); animation: none; }
@keyframes meetArc { to { transform: rotate(45deg); } }
#meetRing .lb { position: absolute; left: -19vh; width: 38vh; bottom: calc(var(--d) / 2 + 2.6vh); display: flex; justify-content: center; align-items: center; } #meetRing.low .lb { bottom: auto; top: calc(var(--d) / 2 + 2.6vh); }
#meetRing .lb b { direction: rtl; padding: 1vh 2.8vh 1.2vh; border-radius: 4vh; background: #12181b; border: .2vh solid #29353a; color: #dfe9ec; font: 700 3.2vh/1.35 Manrope, system-ui, sans-serif; white-space: nowrap; }
#meetCard { position: fixed; left: 50%; bottom: 2vh; z-index: 6; display: none; align-items: center; gap: 1.6vh; height: 8vh; box-sizing: border-box; max-width: 66vw; padding: 0 3vh; border-radius: 4vh; direction: rtl;
  background: #0e1214; border: .2vh solid #20292d; color: #aab6bc; font: 600 2.9vh/1.3 Manrope, system-ui, sans-serif; opacity: 0; transform: translate(-50%, 12vh); transition: transform .32s ${OUT}, opacity .32s ${OUT}; }
body.face #meetCard.live { display: flex; } body.lightsout #meetCard.live { display: none; }
#meetCard.on { opacity: 1; transform: translate(-50%, 0); transition: transform .42s ${IN}, opacity .42s ${IN}; }
#meetCard svg { width: 4vh; height: 4vh; flex: none; fill: #7f8d95; } #meetCard span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#meetCard.ok { background: #0d1b1b; border-color: rgba(60, 242, 230, .5); color: #e6f5f4; font-weight: 700; } #meetCard.ok svg { fill: #3cf2e6; } #meetCard.ok.on svg { animation: meetPop .42s ${IN}; }
#meetCard.warn svg { fill: #f0aa3c; } #meetCard:active { background: #182225; }
@keyframes meetPop { from { transform: scale(.2); } }
body.sumpage #note { visibility: hidden; } body.sumpage #note.say { visibility: visible; padding: .8vh 3vh 1vh; border-radius: 3vh; background: #0c1012; }
#screen-summary .bx { position: absolute; left: 0; right: 0; top: 14vh; bottom: 0; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; padding: 2vh 9vw 14vh; scrollbar-width: none; }
#screen-summary .bx::-webkit-scrollbar { display: none; }
#screen-summary .fade { position: absolute; left: 0; right: 0; bottom: 0; height: 11vh; pointer-events: none; background: linear-gradient(rgba(0,0,0,0), #000); } #screen-summary .fade.t { top: 14vh; bottom: auto; height: 2.4vh; background: linear-gradient(#000, rgba(0,0,0,0)); }
#screen-summary .cls { position: absolute; left: 3vh; top: 2.6vh; width: 10vh; height: 10vh; z-index: 1; display: grid; place-items: center; } #screen-summary .cls svg { width: 7.4vh; height: 7.4vh; fill: #76838a; } #screen-summary .cls:active svg { fill: #dfe9ec; }
#screen-summary h1 { margin: 0; font: 700 6vh/1.35 Manrope, system-ui, sans-serif; color: #fff; text-align: center; overflow-wrap: anywhere; }
#screen-summary .when { margin: 1vh 0 0; font: 500 3vh/1.5 Manrope, system-ui, sans-serif; color: #93a1a9; text-align: center; }
#screen-summary .gist { margin: 2.6vh 0 0; font: 500 4.6vh/1.6 Manrope, system-ui, sans-serif; color: #dbe5e8; text-align: right; overflow-wrap: anywhere; }
#screen-summary section { margin-top: 3vh; padding: 2.6vh 3.6vh 3vh; border-radius: 3.2vh; background: #0f1213; border: .2vh solid #1d2426; }
#screen-summary h2 { display: flex; align-items: center; gap: 1.6vh; margin: 0 0 .8vh; font: 700 3.8vh/1.4 Manrope, system-ui, sans-serif; color: #3cf2e6; } #screen-summary h2 svg { width: 4.6vh; height: 4.6vh; fill: currentColor; flex: none; }
#screen-summary section.ask h2 { color: #f0aa3c; }
#screen-summary .it { position: relative; margin-top: 1.4vh; padding-right: 3.6vh; font: 500 4.4vh/1.5 Manrope, system-ui, sans-serif; color: #e4ecee; overflow-wrap: anywhere; }
#screen-summary .it::before { content: ""; position: absolute; right: .3vh; top: 2.65vh; width: 1.3vh; height: 1.3vh; border-radius: 50%; background: #3f565b; }
#screen-summary .it small { display: flex; flex-wrap: wrap; gap: 1.2vh; margin-top: .8vh; } #screen-summary .it small span { padding: .3vh 2vh .5vh; border-radius: 3vh; background: #19262a; color: #a9d6d2; font: 600 3.3vh/1.5 Manrope, system-ui, sans-serif; }
#screen-summary .st { min-height: 62vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 2.4vh; font: 600 4.6vh/1.5 Manrope, system-ui, sans-serif; color: #cfdade; }
#screen-summary .st svg { width: 15vh; height: 15vh; fill: #3cf2e6; opacity: .85; } #screen-summary .st.warn svg { fill: #f0aa3c; } #screen-summary .st small { font: 500 3.2vh/1.5 Manrope, system-ui, sans-serif; color: #8c9aa2; }`;

  // the open notebook, drawn once: 1000 × 300, two pages that rise a little beside the spine; the rows come closer as they go away from him
  const ROWS = [.12, .3, .49, .69, .9], lerp = (a, b, k) => a + (b - a) * k, f1 = (n) => n.toFixed(1);
  const lift = (u) => (1 - Math.exp(-6 * u)) * (1 - .55 * u), half = (v) => lerp(396, 480, v), yOf = (x, v) => 52 + 214 * v - lift(Math.abs(x - 500) / half(v)) * lerp(26, 33, v);
  function edge(s, v, a, b, first) { let o = ""; for (let i = 0; i <= 16; i++) { const x = 500 + s * lerp(a, b, i / 16) * half(v); o += (i || !first ? "L" : "M") + f1(x) + " " + f1(yOf(x, v)); } return o; }
  function bookArt() {
    const page = (s) => edge(s, 0, 0, 1, true) + edge(s, 1, 1, 0) + "Z", both = page(1) + page(-1), rules = ROWS.map((v) => edge(1, v, .06, .95, true) + edge(-1, v, .06, .95, true)).join("");
    return `<svg viewBox="0 0 1000 300"><defs><linearGradient id="mtP" x1="0" x2="1"><stop offset="0" stop-color="#12171a"/><stop offset=".3" stop-color="#1b2327"/><stop offset=".46" stop-color="#171e21"/><stop offset=".5" stop-color="#0a0d0e"/><stop offset=".54" stop-color="#171e21"/><stop offset=".7" stop-color="#1b2327"/><stop offset="1" stop-color="#12171a"/></linearGradient>
<radialGradient id="mtD"><stop offset="0" stop-color="#12191b"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs><ellipse cx="500" cy="236" rx="640" ry="104" fill="url(#mtD)"/>
<g stroke="#0b0f10" stroke-width="16" stroke-linejoin="round" fill="#0b0f10" transform="translate(0 15)"><path d="${both}"/></g><path d="${both}" transform="translate(0 11)" fill="#0f1416" stroke="#232c30" stroke-width="1.4"/><path d="${both}" transform="translate(0 6)" fill="#12181b" stroke="#28333a" stroke-width="1.4"/>
<path d="${both}" fill="url(#mtP)" stroke="#2f3b41" stroke-width="1.6"/><path d="${rules}" fill="none" stroke="#2a353a" stroke-width="1.5"/><path d="M500 53V265" stroke="#07090a" stroke-width="3"/></svg>`;
  }
  /** row i as it will be written: a made-up hand from the right to the left, the same at every load → its box, its path and where the pen goes */
  function scrawl(i) {
    const v = ROWS[i % ROWS.length], k = lerp(.82, 1.14, v), s = i < ROWS.length ? 1 : -1, w = half(v); let seed = 11 + i * 131; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let j = 0; j < 5; j++) r();
    const x0 = 500 + (s > 0 ? .92 : -.09) * w, x1 = 500 + (s > 0 ? .09 : -.92) * w + r() * 70, y = (x) => yOf(x, v) - 4 * k; let x = x0, o = "", dots = "";
    while (x - 34 * k > x1) {
      o += `M${f1(x)} ${f1(y(x))}`; let tall = false;
      for (let n = 2 + Math.floor(r() * 4); n > 0 && x - 20 * k > x1; n--) {   // a letter: a tall one (one a word at most: these are waves, never a word that says something), a bowl under the line, a loop, or a tooth
        const dx = (10 + r() * 9) * k, nx = x - dx, a = y(x), b = y(nx), q = tall ? .24 + r() * .76 : r();
        if (q < .24 && (tall = true)) o += `L${f1(x - 1.5 * k)} ${f1(a - 17 * k)}L${f1(x - 2.5 * k)} ${f1(a - k)}Q${f1(x - dx * .6)} ${f1(b + 3 * k)} ${f1(nx)} ${f1(b)}`;
        else if (q < .46) { o += `C${f1(x - dx * .05)} ${f1(a + 10 * k)} ${f1(nx + dx * .05)} ${f1(b + 10 * k)} ${f1(nx)} ${f1(b)}`; if (r() < .6) dots += `M${f1(x - dx * .5)} ${f1(a - 5 * k)}h.1`; }
        else if (q < .66) o += `C${f1(x - dx * .1)} ${f1(a - 12 * k)} ${f1(x - dx)} ${f1(a - 13 * k)} ${f1(x - dx * .95)} ${f1(a - 5 * k)}S${f1(x - dx * .2)} ${f1(a + 2 * k)} ${f1(nx)} ${f1(b)}`;
        else { o += `C${f1(x - dx * .2)} ${f1(a - 8 * k)} ${f1(x - dx * .6)} ${f1(a - 8 * k)} ${f1(nx)} ${f1(b)}`; if (r() < .45) dots += `M${f1(x - dx * .4)} ${f1(a - 13 * k)}h.1`; if (r() < .25) dots += `M${f1(x - dx * .4)} ${f1(a + 8 * k)}h.1`; }
        x = nx;
      }
      x -= (9 + r() * 9) * k;
    }
    const l = x + 2, R = x0 + 10, t = Math.min(y(l), y(x0), y((l + x0) / 2), y(500 + s * .4 * w)) - 22 * k, bt = Math.max(y(l), y(x0), y(500 + s * .12 * w)) + 15 * k;
    return { l, w: R - l, y, html: `<div class="ln" style="left:${f1(l / 10)}vh;top:${f1(t / 10)}vh;width:${f1((R - l) / 10)}vh;height:${f1((bt - t) / 10)}vh"><svg viewBox="${f1(l)} ${f1(t)} ${f1(R - l)} ${f1(bt - t)}" stroke-width="${f1(2.5 * k)}"><path d="${o}"/><path d="${dots}" stroke-width="${f1(3.6 * k)}"/></svg></div>` };
  }
  const PEN = `<svg viewBox="0 0 26 130"><defs><linearGradient id="mtN" x1="0" x2="1"><stop offset="0" stop-color="#2a3338"/><stop offset=".38" stop-color="#6c7b83"/><stop offset="1" stop-color="#252d31"/></linearGradient></defs>
<path d="M13 130L8.6 113H17.4Z" fill="#93a1a8"/><path d="M8.6 113L6.4 92H19.6L17.4 113Z" fill="#2a3338"/><path d="M6 24C6 8 20 8 20 24V92H6Z" fill="url(#mtN)"/><path d="M5.6 88H20.4V93H5.6Z" fill="#37aaa3"/><path d="M18 24H21.4V58C21.4 61 18 61 18 58Z" fill="#88969d"/></svg>`;
  let el = null, tm = null, sub = null, halo = null, lines = null, nib = null, rows = [], shown = {};
  function build() {
    if (el) return;
    rows = []; for (let i = 0; i < ROWS.length * 2; i++) rows.push(scrawl(i));
    el = D.createElement("div"); el.id = "meet"; el.setAttribute("data-nodbl", "1"); el.setAttribute("aria-label", "Meeting");
    el.innerHTML = `<div class="top"><div class="row"><span class="dot"><i></i><i></i></span><span>وضع الاجتماع</span><span class="tm" dir="ltr"></span></div><div class="sub"></div></div>
<div class="book">${bookArt()}<div class="lines">${rows.map((x) => x.html).join("")}</div><div class="pen rest">${PEN}</div></div><div class="hint">دوسة طويلة بصباعين تقفله وتجهّز الملخص</div>`;
    const q = (s) => el.querySelector(s); tm = q(".tm"); sub = q(".sub"); halo = q(".dot i"); lines = q(".lines"); nib = q(".pen"); [...lines.children].forEach((n, i) => { rows[i].el = n; rows[i].ink = n.firstChild; });
    for (const k of ["touchstart", "contextmenu"]) el.addEventListener(k, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });   // no long-press menu, no text marked, nothing buzzes
    ring = D.createElement("div"); ring.id = "meetRing"; ring.innerHTML = '<div class="c"><div class="trk"></div><div class="hf r"><i></i></div><div class="hf l"><i></i></div></div><div class="lb"><b></b></div>';
    D.body.appendChild(el); D.body.appendChild(ring);
  }
  // the pen: `at` = how much was spoken (ms) as far as she wrote it; a row is 6.5 s of speech, ten rows = the two pages, then a clean pair
  const pen = { at: 0, row: -1, quiet: 99, turn: 0 };
  /** row i written up to k (0..1): its window slides open towards the left, the ink inside slides back as much and so stands still */
  function ink(x, k, go) { x.el.className = "ln w" + (go ? " go" : ""); const p = ((1 - k) * 100).toFixed(1); x.el.style.transform = k < 1 ? `translateX(${p}%)` : ""; x.ink.style.transform = k < 1 ? `translateX(-${p}%)` : ""; }
  /** her pen on the paper where she is, or laid down beside her words when nobody speaks */
  function pose() {
    const n = pen.at / LINE_MS, x = rows[Math.floor(n) % rows.length], k = n % 1, rest = pen.quiet > 8; if (!nib || !x) return;
    const px = x.l + x.w * (1 - k); nib.classList.toggle("up", !rest && nib.classList.contains("rest")); nib.classList.toggle("rest", rest);
    nib.style.transform = rest ? "translate(91vh, 27.4vh) rotate(-66deg)" : `translate(${f1(px / 10)}vh, ${f1((x.y(Math.min(px, x.l + x.w - 10)) + 1) / 10)}vh) rotate(38deg)`;
  }
  function write(o) {
    const sp = !!+o.sp, was = pen.at; pen.quiet = sp ? 0 : pen.quiet + 1;
    const said = +o.spms || 0; pen.at = Math.max(was + (sp ? 250 : 0), Math.min(said, was ? was + 2000 : said)); el.classList.toggle("sp", sp);   // (behind what was said: she catches up, never a jump)
    if (pen.turn) return pose();
    const n = Math.floor(pen.at / LINE_MS), i = n % rows.length, fresh = n !== pen.row, near = pen.row >= 0 && n - pen.row === 1;
    if (fresh && near && !i) {   // the two pages are full: they fade, and a clean pair is there under her pen
      ink(rows[rows.length - 1], 1, true); lines.classList.add("turn"); pen.turn = setTimeout(clean, 340); return pose();
    }
    if (fresh) { rows.forEach((x, q) => { if (q < i) ink(x, 1, near && q === i - 1); else x.el.className = "ln"; }); pen.row = n; ink(rows[i], 0, false); void el.offsetWidth; }
    if (fresh || pen.at !== was) ink(rows[i], (pen.at / LINE_MS) % 1, true);
    pose();
  }
  /** a clean pair of pages (at once: whatever was fading is gone too) */
  function clean() { clearTimeout(pen.turn); pen.turn = 0; pen.row = -1; rows.forEach((x) => { x.el.className = "ln"; }); lines.classList.remove("turn"); }
  const clock = (ms) => { const s = Math.max(0, Math.floor((+ms || 0) / 1000)), two = (n) => String(n).padStart(2, "0"), h = Math.floor(s / 3600); return AR((h ? h + ":" : "") + two(Math.floor(s / 60) % 60) + ":" + two(s % 60)); };
  /** what isn't as it should be, honestly, in his words; "" = all is well */
  const BADS = [[/mic/i, "المايك مش شغال: الكلام مش بيتسجّل"], [/room|space|full|disk/i, "مفيش مكان على التابلت: الكلام مش بيتسجّل"], [/net|nas|home/i, "البيت مش واصل: بسجّل هنا، ولما يرجع يتكتب"]];
  function trouble(o) {
    if (o.err) { const b = BADS.find((x) => x[0].test(String(o.err))); return b ? b[1] : "في مشكلة في التسجيل، بحاول أصلحها"; }
    if (o.mute == null || +o.mute) { S.muteAt = 0; return ""; } if (!S.muteAt) S.muteAt = Date.now();
    return Date.now() - S.muteAt > 2500 ? "أنا ساكتة، بس صوت التابلت نفسه مش راضي يتقفل" : "";   // (it takes the tablet a moment)
  }
  function draw(o) {
    const t = clock(o.ms), bad = trouble(o), lv = o.sp ? Math.max(0, Math.min(100, +o.lvl || 0)) : 0;
    if (t !== shown.t) tm.textContent = shown.t = t;
    if (bad !== (shown.bad || "")) { shown.bad = bad; sub.textContent = bad || QUIET; el.classList.toggle("bad", !!bad); if (bad) log("trouble: " + (o.err ? String(o.err).slice(0, 40) : "not mute")); }
    if (lv !== shown.lv) { shown.lv = lv; halo.style.transform = `scale(${(1 + lv / 60).toFixed(2)})`; }
    if (S.ph === "on") write(o);
  }

  // ---------------- after it: a silent card at the bottom of her face, till it is touched or 12 h
  // (all but «quit»: ends nobody asked for. They may well sit there still: she stays calm till a finger touches her, two hours at the most; only when it was a quarter of an hour of quiet that ended it an alarm rings)
  const ENDS = { quiet: "الاجتماع سكت كتير فقفلته", cap: "الاجتماع طوّل أوي فقفلته", mic: "المايك وقف في نص الاجتماع", room: "التابلت اتملى فقفلت الاجتماع", quit: "الاجتماع اتقطع", dead: "الاجتماع اتقطع" };
  /** one is over: counted once, then its card; one too short to keep left no trace, and says so in passing */
  function ended(l) {
    const id = String(l.id), why = String(l.why || "").replace(/[^a-z]/g, "").slice(0, 5), end = (+l.at || 0) * 1000 + (+l.ms || 0); if (!ID.test(id)) return;
    if (why === "short") { if (st.short !== id) { st.short = id; st.why = why; keep(); if (S.ready) setTimeout(() => say("كان أقصر من إني أكتبه، فماسجّلتش حاجة"), 420); } return; }
    if (!st.last || st.last.id !== id) { const d = today(); st.why = why; st.state = ""; st.calm = ENDS[why] && why !== "quit" ? Math.min(end, Date.now()) + LONG_CALM_MS : 0; if (dayOf(end) === d) { st.n++; st.ms += +l.ms || 0; } }
    st.last = { id, at: +l.at || 0, ms: +l.ms || 0, why, n: +l.n || 0, up: +l.up || 0 }; keep(); setTimeout(card, S.ready ? 700 : 0);
  }
  let cd = null, cardT = 0;
  /** in a talk it steps aside: the bottom of her face is for her games, her moves and what she writes then */
  const talking = () => { const T = W.Talk && W.Talk.S; return !!(T && T.awake && T.state && T.state !== "idle"); };
  function card() {
    const l = st.last, age = l ? Date.now() - (l.at * 1000 + l.ms) : 1e12, due = !!l && !S.ph && st.seen !== l.id && age < (st.state === "empty" ? 600000 : CARD_MS), on = due && !talking();
    clearTimeout(cardT); if (due && !on) cardT = setTimeout(card, 2000); if (!on) { if (cd) { cd.classList.remove("on"); setTimeout(() => { if (cd && !cd.classList.contains("on")) cd.classList.remove("live"); }, 340); } return; }
    if (!cd) { cd = D.createElement("button"); cd.id = "meetCard"; cd.setAttribute("data-nodbl", "1"); cd.innerHTML = "<i></i><span></span>"; cd.addEventListener("click", () => { if (st.state === "empty") { seen(); return; } show("card"); }); D.body.appendChild(cd); }
    const s = st.state, t = s === "done" ? "ملخص الاجتماع جاهز: المسني" : s === "empty" ? "ماسمعتش كلام في الاجتماع أكتبه" : s === "err" ? "كتبت كلام الاجتماع، وملخصه لسه: هجرّب تاني" : `${ENDS[l.why] || "الاجتماع خلص"} (${long(l.ms)}). بكتبه وبلخّصه…`;
    if (cd.lastChild.textContent !== t) { cd.lastChild.textContent = t; cd.firstChild.innerHTML = ph(s === "done" ? "check-circle" : s === "err" || s === "empty" ? "warning-circle" : "pencil-simple-line"); }
    cd.className = (s === "done" ? "ok" : s === "err" ? "warn" : "") + (cd.classList.contains("on") ? " live on" : " live"); void cd.offsetWidth; cd.classList.add("on");
    cardT = setTimeout(card, 10 * 60000);
  }
  const seen = () => { if (st.last) { st.seen = st.last.id; keep(); } card(); };
  /** her settings from the NAS (every 20 s): how the newest meeting is doing. Taken by its shape: «meet» was already the key of a face named on his phone (24.15) */
  const KNOWN = { on: "writing", writing: "writing", summing: "summing", done: "done", empty: "empty", err: "err" };
  function conf(c) {
    try {
      for (const id of c && Array.isArray(c.meet_del) ? c.meet_del.slice(0, 40).map(String) : []) if (ID.test(id) && !st.del.includes(id)) {   // he deleted it on his phone: its sound on the tablet goes too
        st.del = st.del.concat(id).slice(-60); try { if (NAT && NAT.meetDel) NAT.meetDel(id); } catch (e) { err(e, "meet del"); }
        if (st.last && st.last.id === id) { st.last = null; st.state = ""; } if (page.id === id) { page.id = ""; if (page.on) W.FaridaUI && FaridaUI.show("face"); } keep(); card();
      }
      const again = c && Array.isArray(c.meet_again) ? c.meet_again.slice(0, 5).map(String).filter((x) => ID.test(x)) : [];   // build 168: the house writes these again: their sound goes home once more
      if (again.length && Date.now() - (S.again || 0) > 120000) { S.again = Date.now(); try { if (NAT && NAT.meetAgain) NAT.meetAgain(again.join(",")); } catch (e) { err(e, "meet again"); } }
      let m = null; for (const k in c || {}) { const x = c[k]; if (x && typeof x === "object" && ID.test(String(x.id)) && KNOWN[x.state]) m = x; }
      if (m && st.del.includes(String(m.id))) m = null; S.home = m ? { id: String(m.id), state: KNOWN[m.state], at: +m.at || 0 } : null; if (!m || S.ph) return;
      if (m.state !== "on" && (!st.last || (st.last.id !== S.home.id && S.home.at > st.last.at))) { st.last = { id: S.home.id, at: S.home.at, ms: (+m.mins || 1) * 60000, why: "", n: 0, up: 0 }; st.state = ""; }   // (one her own memory lost: its card all the same)
      if (st.last && st.last.id === S.home.id && st.state !== S.home.state) { st.state = S.home.state; keep(); card(); if (page.on && page.id === S.home.id) load(); }
    } catch (e) { err(e, "meet conf"); }
  }

  // ---------------- the summary's page
  const page = { on: false, id: "", done: false, el: null, bx: null, t: 0, idle: 0, seq: 0 };
  /** the meeting he means: the newest one that is over */
  const newest = () => { const l = st.last, h = S.home; return h && ID.test(h.id) && (!l || h.at > l.at) ? h : l ? { id: l.id, state: st.state, at: l.at } : null; };
  function show(by) {
    if (S.ph) return false; const m = newest(); if (!m) { say("مافيش اجتماع متسجّل لسه"); return false; }
    const was = page.on; page.id = m.id; log("summary (" + by + ")"); if (W.FaridaUI) FaridaUI.show("summary", { keep: true }); if (was) load(); return true;   // (up already: asked again)
  }
  const away = () => { if (W.FaridaUI) FaridaUI.show("face"); };
  /** five minutes with nobody touching it: her face again */
  const touched = () => { clearTimeout(page.idle); if (page.on) page.idle = setTimeout(away, PAGE_MS); };
  const mk = (tag, cls, text) => { const n = D.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };   // (whatever the NAS wrote is text, never HTML)
  const str = (x) => (x == null ? "" : typeof x === "object" ? [x.what, x.t, x.text, x.who, x.when, x.date].filter(Boolean).map(String).join("، ") : String(x)).trim(), list = (a) => (Array.isArray(a) ? a : []);
  const whenOf = (o) => { const a = +o.at || (st.last && st.last.id === page.id ? st.last.at : 0), ms = +o.ms || (st.last && st.last.id === page.id ? st.last.ms : 0); return [a && P && P.timeText ? P.timeText(new Date(a * 1000)) : "", ms ? "لمدة " + long(ms) : ""].filter(Boolean).join("، "); };   // (no «·» between them: beside our digits it reads as a zero)
  function left(s) { const m = Math.ceil((+s || 0) / 60); return m > 0 ? "فاضل " + (m === 1 ? "دقيقة" : long(m * 60000)) : ""; }
  function state(ic, t, small, warn) { const b = mk("div", "st" + (warn ? " warn" : "")), i = mk("div"); i.innerHTML = ph(ic); b.appendChild(i.firstChild); b.appendChild(mk("div", "", t)); if (small) b.appendChild(mk("small", "", small)); return b; }
  function render(o) {
    const bx = page.bx, was = bx.scrollTop, F = D.createDocumentFragment(), s = o.state, add = (n) => F.appendChild(n);
    if (s === "done") {
      add(mk("h1", "", str(o.title) || "ملخص الاجتماع")); add(mk("p", "when", [whenOf(o), +o.acc ? "الدقة حوالي " + Math.round(+o.acc) + "%" : ""].filter(Boolean).join("، "))); if (str(o.gist)) add(mk("p", "gist", str(o.gist)));
      const sect = (ic, name, items, cls) => { if (!items.length) return; const b = mk("section", cls), h = mk("h2"); h.innerHTML = ph(ic); h.appendChild(mk("span", "", name)); b.appendChild(h); items.forEach((n) => b.appendChild(n)); add(b); }, its = (a) => list(a).map(str).filter(Boolean).map((t) => mk("div", "it", t));
      sect("list-bullets", "أهم النقط", its(o.points)); sect("seal-check", "اتفقنا على", its(o.decisions));
      sect("check-square", "المطلوب", list(o.tasks).map((x) => { x = x && typeof x === "object" ? x : { what: x }; const w = str(x.what); if (!w) return null; const n = mk("div", "it", w), who = str(x.who), when = str(x.when); if (who || when) { const m = mk("small"); if (who) m.appendChild(mk("span", "", "على " + who)); if (when) m.appendChild(mk("span", "", when)); n.appendChild(m); } return n; }).filter(Boolean));
      sect("users", "Key persons", list(o.persons).map((x) => { const w = str(x && x.name), does = str(x && x.does); if (!w) return null; const n = mk("div", "it", w); if (does) { const m = mk("small"); m.appendChild(mk("span", "", does)); n.appendChild(m); } return n; }).filter(Boolean));   // (Dec 30, he asked: whom it was with, and what each does)
      sect("calendar-dots", "المواعيد", its(o.dates)); sect("question", "لسه محتاج رد", its(o.questions), "ask");
      if (F.childNodes.length < 3) add(state("notebook", "ماطلعش من الكلام حاجة تتلخّص"));
      if (st.last && st.last.id === page.id && st.seen !== page.id) { st.state = "done"; seen(); }
    } else {
      const n = +o.left || 0, eta = o.eta_s != null ? left(o.eta_s) : n > 0 ? "فاضل " + (n === 1 ? "حتة" : n === 2 ? "حتتين" : AR(n) + (n <= 10 ? " حتت" : " حتة")) : "";
      add(s === "summing" ? state("notebook", "كتبت الكلام كله، وبلخّصه دلوقتي…", eta) : s === "empty" ? state("warning-circle", "ماكانش فيه كلام يتكتب في الاجتماع ده", "", true) : s === "err" ? state("hourglass-medium", "مقدرتش ألخّصه لسه، هجرّب تاني", "الكلام كله مكتوب ومحفوظ في البيت", true)
        : s === "none" ? state("warning-circle", "مش لاقية الاجتماع ده في البيت", "", true) : s === "away" ? state("wifi-slash", "البيت مش واصل دلوقتي، هجرّب تاني لوحدي", "", true) : s === "ask" ? state("hourglass-medium", "ثانية واحدة، بجيبه من البيت…") : state("pencil-simple-line", "بكتب الكلام…", eta));
      if (whenOf(o)) F.lastChild.appendChild(mk("small", "", whenOf(o)));
    }
    bx.textContent = ""; bx.appendChild(F); bx.scrollTop = o.fresh ? 0 : was;
  }
  /** asked of the NAS again every 10 s till it is ready. It is his talk: read with no cache, kept nowhere, never quoted in an error */
  async function load() {
    const id = page.id, seq = ++page.seq; clearTimeout(page.t); let o = null;
    try { const r = await fetch("nas/farida/meet/" + id, { cache: "no-store" }); if (r.ok) { try { o = await r.json(); } catch (e) { err(new Error("bad answer"), "meet page"); } if (!o || typeof o !== "object") o = { state: "err" }; } else o = { state: r.status === 404 ? "none" : "away" }; } catch (e) { o = { state: "away" }; }
    if (!page.on || seq !== page.seq || id !== page.id) return;
    if (!KNOWN[o.state] && !/^(?:none|away)$/.test(o.state)) o.state = "writing"; if (o.state === "away" && page.done) return;
    page.done = o.state === "done"; render(o); if (!/^(?:done|empty|none)$/.test(o.state)) page.t = setTimeout(load, ASK_MS);
  }
  function buildPage() {
    const e = page.el = D.createElement("section"); e.setAttribute("aria-label", "Meeting summary");
    e.innerHTML = `<button class="cls" aria-label="Close">${ph("x-circle")}</button><div class="bx"></div><div class="fade t"></div><div class="fade"></div>`; page.bx = e.querySelector(".bx");
    e.querySelector(".cls").addEventListener("click", away); e.addEventListener("pointerdown", touched, true); page.bx.addEventListener("scroll", touched, { passive: true });
    P.screen("summary", { el: e, from: [0, .9], hold: 300000, label: "ملخص آخر اجتماع",
      onShow: () => { page.on = true; page.done = false; D.body.classList.add("sumpage"); if (!page.id) { const m = newest(); page.id = m ? m.id : ""; } touched(); if (page.id) { render({ state: "ask", fresh: true }); load(); } else render({ state: "none", fresh: true }); },
      onHide: () => { page.on = false; page.id = ""; D.body.classList.remove("sumpage"); clearTimeout(page.t); clearTimeout(page.idle); setTimeout(() => { if (!page.on) page.bx.textContent = ""; }, 500); } });   // (nothing of it stays behind)
  }

  // ---------------- his words
  const flat = (t) => (W.FaridaApps && FaridaApps.flat ? FaridaApps.flat(t) : " " + String(t || "") + " ");
  const M = "(?:ال)?(?:اجتماع|اجتماعات|ميتنج|ميتينج|ميتنغ|ميتينغ|ميتنق|meeting)", rx = (s) => new RegExp(s.replace(/@/g, M));
  const FILL = /(?: (?:يا|فريده|فريدا|farida|طب|طيب|بقي|معلش|بصي|اسمعي|خلاص|اه|ايوه|ممكن|لو سمحتي|لو سمحت|من فضلك|بليز|حبيبتي|دلوقتي حالا))+(?= )/g;
  const TILL = / (?:لحد|لغايه|لحدود|حوالي) (?:الساعه )?\S+(?: ونص| وربع| وتلت| الا ربع| الا تلت| دقيقه| دقايق| ساعه| ساعات| شويه)?/g;
  // another day, a meeting that was or is over, somebody else's, one that is only spoken of, or a word to pass on: never this mode
  const NOT_NOW = rx(" (?:بكره|بكرا|بكري|امبارح|كان|كانت|كنت|كنا|كانوا|هيبقي|هيكون|هكون|امتي|الساعه|يوم|الاسبوع|الشهر|خلص|خلصت|خلصنا|خلصان|انتهي|اتلغي|اتاجل|اتاجلت|فكريني|فكرني|ميعاد|معاد|موعد|مواعيد|قبل|لما|لو|يعني|ازاي|ليه|رايح|رايحه|رايحين|خارج|خارجه|طالع|راجع|جاي|جايه|اقفلي|اقفل|قفلي|انهي|وقفي|بطلي|اطلعي|اخرجي|سيبي|قولي?ل\\S+|ابعت\\S*|ابعث\\S*|بلغ\\S*|كلم(?:ي|يه|يها|يهم|ها|هم|ه)?|خبري?\\S*|اتصل\\S*|ردي) | قولي (?:ل|ان|اني) ?| قولي ل\\S+ | مش (?:في|ف|داخل|داخله|داخلين|عندي|عندنا|عايز|عايزه|عايزين|هدخل) | بلاش ");
  const ME = "(?:انا|احنا|اني|نحن)(?: (?:دلوقتي|حاليا|لسه|الان|كلنا|وصحابي))?", VERB = "(?:ادخلي|ادخل|خشي|خش|شغلي|شغليلي|شغليلنا|شغل|ابداي|ابدايلي|ابدئي|ابدي|ابدا|افتحي|افتحيلي|افتح|فعلي|فعل|حطي|حطيلي|اعملي|اعمليلي|روحي|خليكي|خليك|تدخلي|تشغلي|تفتحي|تبداي|عايز|عايزه|عايزين|محتاج|محتاجه|يلا)";
  const REC = "(?:سجلي|سجليلي|سجليلنا|سجل|تسجلي|تسجليلي|تسجليلنا|اكتبي|اكتبيلي|اكتبيلنا|تكتبي|تكتبيلي|تكتبيلنا|دوني|دونيلي|احضري|تحضري)";
  const IN_IT = rx(` ${ME} (?:في|ف|داخل|داخله|داخلين|جوه|قاعد في|قاعده في|قاعدين في|بادئ|بادئين)(?: علي)? @(?: مهم| شغل)? `);
  const ON = [IN_IT, rx(` (?:عندي|عندنا|معايا) @(?: مهم| شغل)? (?:دلوقتي|حالا|الان|اهو|شغال) | دلوقتي (?:عندي|عندنا|في) @ `), rx(` ${VERB}(?: (?:لي|لنا|انتي|نفسك|علي|في|ف|ع))* (?:ال)?(?:وضع|مود) @ | ${VERB}(?: (?:في|ف|علي))* meeting mode `),
    rx(` (?:ادخلي|ادخل|خشي|خش)(?: (?:في|ف|علي))? @ | (?:ابداي|ابدايلي|ابدئي|ابدي|ابدا|تبداي|نبدا|هنبدا|بدانا) (?:ال)(?:اجتماع|ميتنج|ميتينج) `), rx(` ${REC}(?: (?:لي|لنا|كل|كله|كلام|حاجه|اللي|بيتقال|هيتقال|هنقوله|بنقوله|في|معانا|معايا))* (?:ال)(?:اجتماع|ميتنج|ميتينج|meeting) `), rx("^ (?:(?:ال)?(?:وضع|مود) @|@ مود|meeting mode|(?:في|ف) @)(?: دلوقتي| اهو)? $")];
  const SUMS = " (?:ال)?(?:ملخص|ملخصات|تلخيص|خلاصه)", SUMV = " (?:لخصي|لخصيلي|لخصيلنا|لخصيه|لخصيهولي|تلخصي|تلخصيلي|تلخصيلنا|لخصتي|لخص)", ASKS = " (?:وريني|وريهولي|ورينا|ورهولي|فين|افتحي|افتحيلي|هاتي|هاتيلي|اعرضي|اعرضيلي|جهز|جاهز|خلص|خلصتي|عايز|عايزه|اشوف|شوفيلي|اقري|اقريلي)";
  const SUM = [rx(SUMS + "(?: \\S+){0,3} @ "), rx(SUMV + "(?: \\S+){0,3} @ "), rx(" (?:ايه|اي)(?: \\S+){0,4} (?:قلنا|قلناه|اتقال|قالوا|حصل|اتفقنا|اتكلمنا|قررنا|طلعنا|المطلوب|مطلوب|قرارات|القرارات)(?: \\S+){0,3} @ "), rx(" (?:قلنا|اتقال|قالوا|حصل|اتفقنا|اتكلمنا|قررنا|طلعنا|المطلوب|قرارات)(?: \\S+){0,3} (?:ايه|اي)(?: \\S+){0,3} @ "), rx(ASKS + "(?: لي| لنا)? (?:ال)?(?:اجتماع|ميتنج) (?:اللي فات|الاخير|اللي خلص) "), rx(ASKS + " (?:اخر) @ ")], SHORT = rx(ASKS + "(?: لي| لنا)?" + SUMS + " |" + SUMS + ASKS + " |" + SUMV + " (?:اللي اتقال|الكلام) ");
  const REC1 = rx(" " + REC + " "), SUMN1 = rx(SUMS + " "), SUMV1 = rx(SUMV + " "), ASK1 = rx(ASKS + " ");
  /** what he said → "on" = he is in a meeting now, "sum" = he wants the last one's summary, "" = neither */
  function asked(txt) {
    let t = flat(txt).replace(FILL, "").replace(TILL, " ").replace(/\s+/g, " "); if (t.length < 5 || t.length > 150) return "";
    if (can() && !NOT_NOW.test(t) && ((REC1.test(t) && IN_IT.test(t)) || (!/ (?:بعد|كمان) /.test(t) && !SUMN1.test(t) && !SUMV1.test(t) && ON.some((x) => x.test(t))))) return childs() ? "" : "on";
    if (/ (?:يعني|ابعتي|ابعتيه|ابعتيلي|ابعتيله|امسحي|بلاش|متلخصيش|ماتلخصيش|ازاي) /.test(t) || (/ بعد (?:ال)?(?:اجتماع|ميتنج) /.test(t) && !ASK1.test(t))) return "";
    if (!can() && !S.home) return "";
    return SUM.some((x) => x.test(t)) || (newest() && Date.now() / 1000 - newest().at < 86400 * 2 && SHORT.test(t)) ? "sum" : "";
  }
  /** the line for her voice, before his words: the page is there, and nothing of what is in it (she doesn't have it: it stays in the house) */
  function line() {
    const m = newest(), s = m && m.state;
    return m ? (s === "done" ? "(ملخص آخر اجتماع بيظهر على شاشتك دلوقتي لوحده: قوليله في جملة واحدة قصيرة إنه قدامه على الشاشة. اللي فيه مش عندك: ماتقوليش منه حاجة وماتخمّنيش، ومن غير أدوات.)\n\n"
      : "(كلام آخر اجتماع لسه بيتكتب ويتلخّص في البيت، وشاشته بتظهر دلوقتي لوحدها: قوليله في جملة واحدة قصيرة إنه لسه شوية وهيلاقيه على الشاشة. اللي فيه مش عندك، ومن غير أدوات.)\n\n")
      : "(مافيش اجتماع متسجّل عندك لسه: قوليله كده في جملة قصيرة، وإن دوسة طويلة بصباعين على الشاشة بتبدأ وضع الاجتماع. من غير أدوات.)\n\n";
  }

  W.onMeet = took;
  const API = W.FaridaMeet = {
    S, page, can, start, stop, took, show, asked, line, conf, long, kidOnly, grown,
    get on() { return !!S.ph; }, get state() { return S.now; }, get kept() { return st; },
    /** in one, or it is over for less than a minute, or it ended by itself and nobody touched her yet: she stays calm (nobody greeted or called, no chirp for the touch that ended it) */
    get still() { return !!S.ph || Date.now() - S.endAt < CALM_MS || Date.now() < st.calm; },
    /** one finger's long press is the hearts' again (face.js, at 0.7 s); not in a meeting */
    hearts: () => !S.ph,
    /** for her heartbeat: in one now . meetings today . minutes today . pieces still on the tablet . how the last one ended */
    hb() {
      if (!can()) return null; today(); let x = S.now || st.last || {};
      if (!S.ph && st.last && st.last.up < st.last.n) { const o = read(), l = o && o.last; if (l && l.id === st.last.id && (+l.up || 0) !== st.last.up) { st.last.up = +l.up || 0; st.last.n = +l.n || st.last.n; keep(); } x = st.last; }
      return [S.ph ? 1 : 0, st.n, Math.round(st.ms / 60000), Math.max(0, (+x.n || 0) - (+x.up || 0)), st.why || "-"].join(".").slice(0, 24);
    },
  };
  try {
    const css = D.createElement("style"); css.id = "meetStyle"; css.textContent = CSS; (D.head || D.documentElement).appendChild(css);   // (from the start: the card and the page are there after a restart too, with no meeting begun on this page)
    if (P && !P.stub) {
      P.policy("greet", () => !API.still); P.policy("police", () => !API.still); P.policy("sounds", (i) => !S.ph && ((i && i.kind === "alarm" && (Date.now() > st.calm || st.why === "quiet")) || (!API.still && !(press && !press.kid))));   // (not a chirp under the finger that is starting one; her timers and the prayers only wait for a meeting)
      P.on("open", () => setTimeout(card, 0)); P.on("close", () => setTimeout(card, 900));
      P.on("seen", (e) => { if (e && e.who === "known" && isKid(e.pid)) saw.kid = Date.now(); else if (e && (e.who === "known" || e.who === "owner")) saw.grown = Date.now(); });   // (a stranger may be a child she saw badly)
      buildPage();
    }
    const o = read(); if (o) took(o);
    if (S.ph) { if (P && P.emit) P.emit("pause"); }   // (her page loaded again in the middle of one: her parts begin at rest)
    else {   // … or in its last seconds: polyfills.js and index.html had shut everything for it, and it is over (or nothing answers): all of it opens again
      if (W.FaridaScreen && FaridaScreen.meet) { log("over as her page loaded"); if (W.Face && Face.meet) Face.meet(false); FaridaScreen.meeting(false); }
      D.body.classList.remove("meet"); card();
    }
  } catch (e) { err(e, "meet load"); }
  S.ready = true;
})();
