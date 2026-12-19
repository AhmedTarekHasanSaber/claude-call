// Farida: «shh» (he said Dec 19: «لما اعمل الحركة دي ... صباع علي بقي ... لازم تسكتي تماما عشان ممكن اكون في اجتماع ... وتعملي
// حركة زي شششش ... ولما تسكتي لون عينك يتغير ... برتقالي»). faces.js sees a finger held over his lips (the hand models, on the
// tablet only: hands-core.js) and calls Shush.on("gesture"):
//   - her voice stops at once, mid-word: the Gemini session is closed (its socket and both audio contexts), nothing queued
//     is played, nothing she was about to say is kept (Talk.hush); she opens no new session, says no greeting, no
//     «انت مين؟», no news from the house, makes no chirp / siren (Face.muted) and the cameras' own sound is off (native);
//   - her eyes turn ORANGE and stay orange through blinks, expressions and screens (Face.silent), and a zipper slides shut
//     under them (no sound). Orange is used by nothing else of hers;
//   - it survives a restart (localStorage), because he may still be in his meeting.
// She talks again only when he TOUCHES her (a tap anywhere on her screen): a voice can't wake her. A meeting is full of
// voices, her ears can't tell his from the room's, and the ears were what she'd have to wake up with. (He allowed another
// rule if it's much safer: this is.) Touching her doesn't make her speak: the orange goes, she smiles, and she listens again.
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
  const nat = (on) => { try { NAT && NAT.silent && NAT.silent(!!on); } catch (e) {} };

  /** silent now. `quiet`: she was already silent before the app restarted (no animation, orange at once). */
  S.on = function (why, quiet) {
    if (S.silent) return false;
    S.silent = true; S.since = Date.now(); S.why = why || ""; S.shownAt = Date.now();
    store(S.since);
    try { window.Talk && Talk.hush && Talk.hush(); } catch (e) { log("hush: " + e.message); }
    try { window.Face && Face.silent(true, quiet); } catch (e) {}
    nat(true);
    log(quiet ? "still silent (restart)" : "silent (" + (why || "?") + ")");
    return true;
  };
  /** talking is allowed again (a touch). She smiles, the orange goes; she says nothing by herself. */
  S.off = function (why) {
    if (!S.silent) return false;
    S.silent = false; S.lastOff = Date.now();
    store(0);
    try { window.Face && Face.silent(false); } catch (e) {}
    nat(false);
    try { window.Talk && Talk.unhush && Talk.unhush(); } catch (e) {}
    try { if (window.Face) { Face.set("happy", 1800); Face.bounce(); Face.chirp && Face.chirp([[620, 900, .08]], .09); } } catch (e) {}
    log("resumed (" + (why || "?") + ")");
    return true;
  };
  /** a touch just ended her silence: a tap on her face must not also open a talk with «أيوه؟» */
  S.justResumed = () => Date.now() - S.lastOff < 700;

  // ---- a deliberate tap (short, hardly moved) anywhere on her screen resumes her; the first 1.5 s are the animation's own
  let down = null;
  addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
  addEventListener("pointerup", (e) => {
    const d = down; down = null;
    if (!S.silent || !d || Date.now() - d.t > 600 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 30 || Date.now() - S.shownAt < 1500) return;
    S.off("touch");
  }, true);

  // ---- the app restarted while she was silent: still silent, orange before the first frame
  let was = 0; try { was = +localStorage.getItem(KEY) || 0; } catch (e) {}
  if (was && S.armed) { S.silent = true; S.since = was; S.shownAt = 0; S.why = "restart"; try { window.Face && Face.silent(true, true); } catch (e) {} nat(true); log("still silent (restart)"); }
  else if (was) store(0);
})();
