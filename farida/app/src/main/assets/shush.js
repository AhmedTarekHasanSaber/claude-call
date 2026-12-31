// Farida: «shh» (he said Dec 19: «لما اعمل الحركة دي ... صباع علي بقي ... لازم تسكتي تماما عشان ممكن اكون في اجتماع ... وتعملي
// حركة زي شششش ... ولما تسكتي لون عينك يتغير ... برتقالي»). faces.js sees a finger held over his lips (the hand models, on the
// tablet only: hands-core.js) and calls Shush.on("gesture"):
//   - her voice stops at once, mid-word: the Gemini session is closed (its socket and both audio contexts), nothing queued
//     is played, nothing she was about to say is kept (Talk.hush); she opens no new session, says no greeting, no
//     «انت مين؟», no news from the house, makes no chirp / siren (Face.muted) and the cameras' own sound is off (native);
//   - her eyes turn ORANGE and stay orange through blinks, expressions and screens (Face.silent), and a zipper slides shut
//     under them (no sound). Orange is used by nothing else of hers;
//   - it survives a restart (localStorage), because he may still be in his meeting.
// Dec 19 he added: «لما المس الشاشه لمستين تدخل silent mode لحد مالمسها مرتين تاني» (a meeting, a phone call): a DOUBLE TAP
// anywhere on her screen turns the silence on at once, and only another double tap turns it off.
// She talks again only when he double-taps her: a voice can't wake her, nor a single tap. A meeting is full of
// voices, her ears can't tell his from the room's, and the ears were what she'd have to wake up with. (He allowed another
// rule if it's much safer: this is.) Touching her doesn't make her speak: the orange goes, she smiles, and she listens again.
// 24.3 (Dec 21, he changed it: «double click … تسكت لكن مش تبطل تسمع او حتي تكتب عالشاشه … كل الموضوع بس تبقي silent عشان لو
// انا فاجتماع»): silent = NO SOUND only. She keeps hearing her name (the NAS's ears) and answers in WRITING under her
// eyes (talk.js wakeByName → writeTalk, never aloud, never a Live session); everything else above stays.
(function () {
  "use strict";
  const NAT = window.FaridaNative || null, KEY = "shushSince";
  const S = window.Shush = { silent: false, since: 0, armed: !/[?&]noshush\b/.test(location.search), lastOff: 0, logs: [], why: "" };
  const log = (line) => {
    const s = new Date().toISOString().slice(11, 19) + " " + line;
    S.logs.push(s); if (S.logs.length > 100) S.logs.shift();
    try { NAT && NAT.log && NAT.log("shush: " + line); } catch (e) {}
  };
  const store = (v) => { try { v ? localStorage.setItem(KEY, String(v)) : localStorage.removeItem(KEY); } catch (e) {} };
  // Dec 22: the crossed-out speaker in a circle under her minutes while silent (style.css #sil): no sound, the mic as it was
  // Dec 31 (his rule): made silent by the button at the top left, that button's light is the only sign (kept over a restart)
  const BY = "shushBy", byBtn = () => { try { return localStorage.getItem(BY) === "b"; } catch (e) { return false; } };
  const badge = (on) => { try { const el = document.getElementById("sil"); if (el) { el.classList.toggle("on", !!on && !byBtn()); el.setAttribute("data-nodbl", "1"); } } catch (e) {} };
  const nat = (on) => { badge(on); try { NAT && NAT.silent && NAT.silent(!!on); } catch (e) {} };

  /** silent now. `quiet`: she was already silent before the app restarted (no animation, orange at once). */
  S.on = function (why, quiet) {
    if (S.silent) return false;
    S.silent = true; S.since = Date.now(); S.why = why || ""; S.shownAt = Date.now(); S.ons++;
    store(S.since); if (!quiet) try { / button$/.test(S.why) ? localStorage.setItem(BY, "b") : localStorage.removeItem(BY); } catch (e) {}
    try { window.Talk && Talk.hush && Talk.hush(); } catch (e) { log("hush: " + e.message); }
    try { window.Face && Face.silent(true, quiet); } catch (e) {}
    nat(true);
    log(quiet ? "still silent (restart)" : "silent (" + (why || "?") + ")");
    return true;
  };
  /** talking is allowed again (a touch). She smiles, the orange goes; she says nothing by herself. */
  S.off = function (why) {
    if (!S.silent) return false; if (window.FaridaKid && FaridaKid.no && FaridaKid.no("spk")) return false;   // (Dec 30: her voice is closed from his phone; she writes)
    S.silent = false; S.lastOff = Date.now(); S.offs++; S.mins += Math.max(0, S.lastOff - (S.since || S.lastOff)) / 60000;
    store(0);
    try { window.Face && Face.silent(false); } catch (e) {}
    nat(false);
    try { window.Talk && Talk.unhush && Talk.unhush(); } catch (e) {}
    try { if (window.Face) { Face.set("happy", 1800); Face.bounce(); Face.chirp && Face.chirp([[620, 900, .08]], .09); } } catch (e) {}
    log("resumed (" + (why || "?") + ")");
    return true;
  };
  /** her heartbeat: times on . off . drummings . minutes silent (this one too) . people told she is silent */
  S.beat = () => [S.ons, S.offs, S.drums, Math.round(S.mins + (S.silent && S.since ? (Date.now() - S.since) / 60000 : 0)), S.told || 0].join(".");
  /** a touch just ended her silence: a tap on her face must not also open a talk with «أيوه؟» */
  S.justResumed = () => Date.now() - S.lastOff < 700;
  /** a double tap just happened (or the first of two may be followed by a second): single-tap actions wait 330 ms and ask */
  S.lastDouble = 0;
  S.doubleSoon = () => Date.now() - S.lastDouble < 700;

  // ---- a DOUBLE tap (two short, still taps ≤ 350 ms apart, near each other) anywhere on her screen = silent on / off
  // Dec 23: two, and no more. A child drums on her (27 taps on one poster in 50 s): silence went on and off at random, she stayed silent for hours and only
  // wrote, and nobody knew why (26 calls by her name in one morning). A third tap within half a second of the two = nothing; five taps in a row, less than
  // a second apart = drumming: she laughs, and is again what she was before it. In a talk she is hushed at once, and a third tap gives it back.
  const QUIET_MS = 450, RUN_MS = 1000, MANY = 5;
  let down = null, lastTap = null, fingers = 0, multiAt = 0, run = 0, runAt = 0, gap0 = 1e9, was0 = false, pend = 0, didAt = 0;
  S.ons = 0; S.offs = 0; S.drums = 0; S.mins = 0;
  const toggle = () => { pend = 0; if (S.silent) S.off("double tap"); else S.on("double tap"); };
  const drumming = () => {
    S.lastDouble = Date.now();   // (no single tap's «أيوه؟» out of it either)
    if (run !== MANY) return;
    S.drums++; log("drumming: nothing changes"); if (S.silent !== was0) { if (was0) S.on("as before"); else S.off("drumming"); }
    try { if (window.Face) { Face.set("joy", 1200); Face.bounce(); } } catch (e) {}
  };
  // night 1: his palm over her (peekaboo) or two fingers are never a «silent» double tap
  addEventListener("pointerdown", (e) => { if (e.isPrimary) fingers = 0; fingers++; if (fingers > 1) { multiAt = Date.now(); lastTap = null; } down = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
  // a stroke that travelled (a drawing that ends where it started) is never a tap
  addEventListener("pointermove", (e) => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 30) down.far = true; }, true);
  addEventListener("pointercancel", () => { fingers = Math.max(0, fingers - 1); down = null; }, true);
  addEventListener("pointerup", (e) => {
    fingers = Math.max(0, fingers - 1);
    if (fingers > 0 || Date.now() - multiAt < 900 || (e.pointerType === "touch" && (e.width || 0) > 70)) { down = null; lastTap = null; return; }
    const d = down; down = null;
    if (!S.silent && Date.now() - (S.wokeAt || 0) < 1500) { if (S.wokeAt !== S.wokeN) S.woke0 = S.wokeAt; if (Date.now() - S.woke0 < 4000) S.wokeAt = Date.now(); S.wokeN = S.wokeAt; lastTap = null; run = 0; return; }   // build 94: two taps on a sleeping face are how one wakes somebody, never her silence (talk.js)
    // build 8: taps on her drawing pad / the X-O board are for the game, never her «silent» double tap
    if (e.target && e.target.closest && e.target.closest("[data-nodbl]")) { lastTap = null; run = 0; return; }
    if (!d || d.far || Date.now() - d.t > 600 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 30) return;
    const now = Date.now(), p = lastTap;
    lastTap = { t: now, x: e.clientX, y: e.clientY };
    const gap = now - runAt, before = gap0; gap0 = gap; runAt = now;
    if (gap < RUN_MS) run++; else { run = 1; was0 = S.silent; }
    if (gap < QUIET_MS && pend) { clearTimeout(pend); pend = 0; }   // a third one: it wasn't a double tap
    if (gap < QUIET_MS && didAt && now - didAt < QUIET_MS && S.silent) S.off("three taps"); didAt = 0;
    if (run >= MANY) return drumming();
    if (!p || now - p.t > 350 || before < QUIET_MS || Math.hypot(e.clientX - p.x, e.clientY - p.y) > 90) return;
    S.lastDouble = now;
    if (!S.silent && window.Talk && Talk.state === "open") { didAt = now; toggle(); } else pend = setTimeout(toggle, QUIET_MS);
  }, true);

  // ---- the app restarted while she was silent: still silent, orange before the first frame
  let was = 0; try { was = +localStorage.getItem(KEY) || 0; } catch (e) {}
  if (was && S.armed) { S.silent = true; S.since = was; S.shownAt = 0; S.why = "restart"; try { window.Face && Face.silent(true, true); } catch (e) {} nat(true); log("still silent (restart)"); }
  else if (was) store(0);
})();
