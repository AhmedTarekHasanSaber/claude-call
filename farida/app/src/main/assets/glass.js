// Farida build 94 (he said Dec 24: «فريده نايمه و مش عايزه تصحي لما بنادي او المس الشاشه»): WHAT LIES ON HER GLASS, AND WHAT IS A FINGER.
// Something rested on the glass and never left it: the edge of a cover, a hand that leans, a cable, a drop of water, a touch that the charger makes up by
// itself. A wide touch is his palm over her eyes (peekaboo), so her eyes stayed shut for as long as it lay there: she «slept». And every finger that came
// after it was «the second finger»: no tap opened a talk, no button answered, two taps did nothing; and her reports to the house said that all was well
// (awake, her face, the lamp on). Made again on the real page with one touch that stays: eyes shut, 0 of 5 of his touches did anything.
// So this file hears every finger first (it loads before all that listen). A touch that stays and doesn't move is a thing: a wide one (or three and more)
// after 5 s (15 s with a face in front of her: his palm game), a narrow one after 15 s; and when another finger comes, for that one is his, already after 2.5 s at the edge, 5 s elsewhere,
// when it hasn't moved at all since it came (a finger that only rests in the middle of a line isn't a thing). The page is told that it was cancelled
// (each part of hers forgets it by itself then) and hears no more of it; the finger that comes next is the first finger again, with its click.
// Never a finger that moves, one that holds a living drawing, or two that came down together (the meeting, a pinch).
(function () {
  "use strict";
  const W = window, D = document, t0 = () => performance.now();
  const G = W.FaridaGlass = { WIDE_MS: 5000, LONG_MS: 15000, HOLD_MS: 90000, PALM_MS: 15000, NEXT_MS: 2500, MID_MS: 5000, STILL: 16, n: 0, saved: 0, downs: 0, last: "-" };
  const on = new Map(), mine = new WeakSet(); let keep = null, timer = 0, clickAt = 0;
  const wide = (p) => p.w > 70 && p.h > 70;   // (face.js's own measure of a palm)
  const held = (p) => { try { return !!(W.FaridaLiving && FaridaLiving.holds && FaridaLiving.holds(p.id)); } catch (e) { return false; } };
  const real = () => [...on.values()].filter((p) => !p.lies);
  const seen = () => { try { return !!(W.Faces && Faces.here > 0); } catch (e) { return false; } };
  const patience = (p) => held(p) ? G.HOLD_MS : wide(p) || real().length > 2 ? (seen() ? G.PALM_MS : G.WIDE_MS) : G.LONG_MS;
  const side = (p) => { const w = W.innerWidth, h = W.innerHeight, l = [[p.x, "l"], [w - p.x, "r"], [p.y, "t"], [h - p.y, "b"]].sort((a, b) => a[0] - b[0])[0]; return l[0] < Math.min(w, h) * .2 ? l[1] : "m"; };
  /** it is a thing: everybody hears that this touch was cancelled, as the browser itself would say it */
  function lie(p) {
    if (p.lies) return; p.lies = t0(); p.said = 0; G.n++; G.last = side(p) + (wide(p) ? "w" : "");
    const el = p.el && p.el.isConnected !== false ? p.el : D;
    try {
      const ev = keep = new PointerEvent("pointercancel", { bubbles: true, composed: true, pointerId: p.id, pointerType: "touch", isPrimary: p.first, clientX: p.x, clientY: p.y, width: p.w, height: p.h });
      mine.add(ev); el.dispatchEvent(ev);
    } catch (e) { W.FaridaDiag && FaridaDiag.add("glass", e); }
    try { W.FaridaNative && FaridaNative.log && FaridaNative.log("glass: something lies on it (" + G.last + ", " + Math.round(p.w) + "x" + Math.round(p.h) + ", " + Math.round((p.lies - p.t) / 1000) + " s)"); } catch (e) {}
  }
  /** a finger that isn't the browser's first makes no click there: her buttons are dead for as long as the thing lies. Made here when none came */
  function press(p, e) {
    if (t0() - p.t > 700 || Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 14) return; const el = p.el, x = e.clientX, y = e.clientY, at = Date.now();
    setTimeout(() => {
      if (clickAt >= at || !el || !el.isConnected) return; const to = D.elementFromPoint(x, y); if (!to || !(el === to || el.contains(to) || to.contains(el))) return;
      try { el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, composed: true, view: W, clientX: x, clientY: y, detail: 1 })); } catch (e) {}
    }, 60);
  }
  function hear(e) {
    if (e.pointerType !== "touch" || mine.has(e)) return; keep = e;   // (kept: the browser hands the same object to all who listen, with what is written on it here)
    const t = t0(), k = e.type; let p = on.get(e.pointerId);
    if (k === "pointerdown") {
      G.downs++; if (e.isPrimary) on.clear();   // the first of all: whatever is still here was a lift that got lost
      else for (const q of real()) if (q.ax === q.x0 && q.ay === q.y0 && t - q.at >= (side(q) === "m" ? G.MID_MS : G.NEXT_MS) && !held(q)) lie(q);
      const first = !real().length, x = e.clientX, y = e.clientY;
      p = { id: e.pointerId, x, y, x0: x, y0: y, ax: x, ay: y, t, at: t, w: e.width || 0, h: e.height || 0, el: e.target, first, up: first && !e.isPrimary, lies: 0 };
      on.set(p.id, p); if (p.up) G.saved++; if (!timer) timer = setInterval(look, 400);
    }
    if (!p) return;
    const gone = k === "pointerup" || k === "pointercancel"; if (gone) on.delete(p.id);
    if (p.lies) return void e.stopImmediatePropagation();
    if (p.up) try { Object.defineProperty(e, "isPrimary", { value: true, configurable: true }); } catch (x) {}
    if (k === "pointermove") { p.x = e.clientX; p.y = e.clientY; if (e.width) { p.w = e.width; p.h = e.height; } if (Math.hypot(p.x - p.ax, p.y - p.ay) > G.STILL) { p.ax = p.x; p.ay = p.y; p.at = t; } }
    else if (k === "pointerup" && p.up) press(p, e);
  }
  function look() {
    const t = t0(); for (const p of real()) if (t - p.at >= patience(p)) lie(p);
    if (!on.size) { clearInterval(timer); timer = 0; }
  }
  for (const k of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) W.addEventListener(k, hear, true);
  W.addEventListener("click", () => { clickAt = Date.now(); }, true);
  /** the fingers on it now, things left out */
  G.fingers = () => real().length;
  /** what lies there now: {ms, side: r l t b, m = in the middle, wide}, null = nothing */
  G.lying = () => { const l = [...on.values()].filter((p) => p.lies).sort((a, b) => a.lies - b.lies)[0]; return l ? { ms: t0() - l.t, side: side(l), wide: wide(l) } : null; };
  /** her heartbeat `gls`: things found . seconds one lies there now . where the last was . his fingers that were heard in spite of it . touches in all */
  G.hb = () => { const l = G.lying(); return [G.n, l ? Math.round(l.ms / 1000) : 0, G.last, G.saved, G.downs].join("."); };
})();
