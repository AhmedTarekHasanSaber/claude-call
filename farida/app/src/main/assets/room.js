// Farida build 8 (he said Dec 20: «لما مستشعر النور يطفي المفروض تعمل انيميشن انها هتنام و تشد فتله اللمبه و تنام و لما
// النور يشتغل تعمل العكس من مستشعر الاضاءه»): the tablet's own light sensor (MainActivity → window.onLux, about once a
// second when it changes, every 15 s anyway) decides with some patience, so a hand over the sensor or a passing shadow
// does nothing:
//   dark  = under 5 lux for 20 s straight → she goes to sleep (the lamp, lamp.js) if nothing else is going on;
//   light = over 25 lux for 5 s straight → if the room had been dark, she wakes up (the lamp the other way).
// Between 5 and 25 nothing changes (no flapping). Never in a talk (she sleeps once it's over, if it's still dark), never
// while she's silent (the double tap / «شششش» stays exactly as it is). The lux and the room's state go in her heartbeat.
(function () {
  "use strict";
  const NAT = window.FaridaNative || null;
  const R = window.Room = { lux: -1, state: "?", since: 0, at: 0, log: [], acts: 0,
    DARK: 5, LIGHT: 25, DARK_MS: 20000, LIGHT_MS: 5000, STALE_MS: 120000,
    enabled: !/[?&]noroom\b/.test(location.search) };
  let darkFrom = 0, lightFrom = 0, sleptByRoom = false;
  const note = (line) => {
    const s = new Date().toISOString().slice(11, 19) + " " + line;
    R.log.push(s); if (R.log.length > 60) R.log.shift();
    try { NAT && NAT.log && NAT.log("room: " + line); } catch (e) {}
  };

  /** a reading from the sensor (lux); `now` for the tests */
  R.feed = function (v, now) {
    now = now || Date.now(); v = +v;
    if (!isFinite(v) || v < 0) return;
    R.lux = v; R.at = now;
    if (v < R.DARK) { if (!darkFrom) darkFrom = now; } else darkFrom = 0;
    if (v > R.LIGHT) { if (!lightFrom) lightFrom = now; } else lightFrom = 0;
    R.tick(now);
  };
  /** the patience: called with each reading and every 2 s (the sensor only speaks when the light changes) */
  R.tick = function (now) {
    now = now || Date.now();
    if (R.lux < 0 || now - R.at > R.STALE_MS) return;   // no sensor here, or it stopped talking
    if (R.state !== "dark" && darkFrom && now - darkFrom >= R.DARK_MS) {
      R.state = "dark"; R.since = now; note("dark (" + R.lux.toFixed(1) + " lux)");
    } else if (R.state !== "light" && lightFrom && now - lightFrom >= R.LIGHT_MS) {
      const was = R.state; R.state = "light"; R.since = now; note("light (" + R.lux.toFixed(0) + " lux)");
      if (was === "dark" && R.enabled) wake();
    }
    // dark: she sleeps as soon as she can (a talk or her silence may hold it off for a while)
    if (R.state === "dark" && R.enabled && !sleptByRoom) sleep();
  };
  function sleep() {
    const T = window.Talk;
    if (!T || !T.sleep) return;
    if (T.state !== "idle" || (window.Shush && Shush.silent)) return;   // never in a talk, never while silent
    if (T.asleep) { sleptByRoom = true; return; }                          // already asleep (her goodbye): fine as it is
    if (T.sleep("dark")) { sleptByRoom = true; R.acts++; note("she sleeps: the lights went off"); }
  }
  function wake() {
    sleptByRoom = false;
    const T = window.Talk;
    if (!T || !T.wakeUp || !T.asleep) return;
    if (T.wakeUp("light")) { R.acts++; note("she wakes: the lights came on"); }
  }
  /** tests */
  R.reset = function () { R.lux = -1; R.state = "?"; R.since = 0; R.at = 0; darkFrom = lightFrom = 0; sleptByRoom = false; };
  /** her heartbeat: the lux now (whole numbers; -1 = no sensor) and the room's state */
  R.hb = function () { return { lux: R.lux < 0 ? -1 : Math.round(R.lux), room: R.state === "?" ? "-" : R.state }; };

  window.onLux = function (v) { try { R.feed(v); } catch (e) { window.FaridaDiag && FaridaDiag.add("room", e); } };
  setInterval(() => { try { R.tick(); } catch (e) {} }, 2000);
  // the native side may have a reading from before the page was up
  try { if (NAT && NAT.lux) { const v = +NAT.lux(); if (isFinite(v) && v >= 0) R.feed(v); } } catch (e) {}
})();
