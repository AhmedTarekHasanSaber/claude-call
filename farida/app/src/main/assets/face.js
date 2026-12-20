// Farida's face: two glowing eyes that make expressions, in the spirit of EMO (he asked Dec 19 and sent EMO's pictures).
// Each eye is ONE shape, rebuilt every frame from a few numbers (size, squareness, top and bottom lids with their slant,
// the happy arch): its outline is sampled across the eye (a superellipse top and bottom, then the lids and the arch
// pull those edges in), filled with light brightest near the gaze (a hotspot), and a soft halo is drawn from the very
// same shape, so the glow always follows what the eye really looks like. The numbers move on springs (a small
// overshoot, so changes feel alive), the gaze jumps like real eyes (saccades), blinks follow a squash-and-stretch
// curve, and she never stays still. The page talks to it through window.Face.
(function () {
  "use strict";
  const cv = document.getElementById("face"), ctx = cv.getContext("2d");
  const halo = document.createElement("canvas"), hctx = halo.getContext("2d");
  const CAN_FILTER = typeof ctx.filter === "string";
  const CYAN = [60, 242, 230], PINK = [255, 77, 141], RED = [255, 84, 64], BLUE = [96, 190, 255];
  const GREY = [150, 162, 178];   // something she needs is missing (no internet, no Gemini key, no NAS, no mic): tired and grey
  const ORANGE = [255, 138, 0];   // «silent» (shush.js): no other state uses it (red is coral, police is red / blue, sad blue, love pink)
  let W = 0, H = 0, dpr = 1, hs = .25;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    halo.width = Math.max(1, Math.round(W * hs)); halo.height = Math.max(1, Math.round(H * hs));
  }
  addEventListener("resize", resize); resize();

  // ---- expressions. Per eye: w/h size, sq squareness (0 round .. 1 square), lid top lid (0 open .. 1 shut), tilt its
  //      slant (+ the inner side lower = angry, - = sad), bend its curve, bot bottom lid, btilt its slant, happy the arch
  //      (^), y a lift (- up), x a shift toward the nose, bright, and two special looks: heart and spin (dizzy).
  const BASE = { w: 1, h: 1, sq: .62, lid: 0, tilt: 0, bend: 0, bot: 0, btilt: 0, happy: 0, y: 0, x: 0, bright: 1, heart: 0, spin: 0, blush: 0, cap: 0 };
  const E = {
    neutral:     {},
    happy:       { happy: .85, h: .96, y: -.03 },
    joy:         { happy: 1, h: 1.04, w: 1.06, y: -.07 },
    pleased:     { happy: .5, lid: .12, h: .92 },
    love:        { heart: 1 },
    heart:       { heart: 1 },
    shy:         { happy: .62, lid: .16, h: .8, w: .94, y: .1, x: .04, blush: 1, bright: .95 },   // «هاتي بوسة»: shy, blushing
    blush:       { happy: .35, lid: .1, h: .9, y: .05, blush: 1 },
    excited:     { happy: 1, h: 1.08, w: 1.1, y: -.08, bright: 1.1 },
    sad:         { lid: .3, tilt: -.55, bend: .2, h: .86, y: .08, bright: .82 },
    disappointed:{ lid: .44, tilt: -.18, h: .86, y: .07, bright: .9 },
    worried:     { lid: .18, tilt: -.4, bot: .08, w: .94, h: .96 },
    angry:       { lid: .42, tilt: .58, bot: .12, h: .92, y: .02 },
    furious:     { lid: .5, tilt: .8, bot: .22, h: .86, w: 1.06 },
    surprised:   { w: 1.12, h: 1.2, sq: .34, y: -.05 },
    awe:         { w: 1.1, h: 1.16, sq: .4, y: -.04, bright: 1.12 },
    scared:      { w: .8, h: 1.1, sq: .3, bot: .1, x: .08 },
    sleepy:      { lid: .58, bot: .05, y: .06, bright: .78 },
    asleep:      { lid: .93, y: .12, bright: .5 },
    dizzy:       { spin: 1 },
    bored:       { lid: .48, bot: .12, y: .06 },
    listening:   { w: 1.05, h: 1.07, sq: .55 },
    focused:     { lid: .24, bot: .2, w: 1.05 },
    suspicious:  { lid: .46, tilt: .12, bot: .22 },
    thinking:    { L: { lid: .2, h: .9 }, R: { lid: .04, h: 1.05, y: -.04 } },
    curious:     { L: { h: .86, lid: .1 }, R: { h: 1.1, w: 1.04, y: -.03 } },
    confused:    { L: { lid: .26, tilt: -.25 }, R: { lid: .04, h: 1.06 } },
    wink:        { L: { happy: 1, h: .38, y: -.02 }, R: { happy: .62 } },
    // Farida 2 phase 2: a stranger in front: playful police (stern lids, a cap with a badge, eyes flashing red / blue)
    police:      { lid: .22, tilt: .4, bot: .1, h: .9, cap: 1 },
    // «shh» (a finger on his lips): the eyes narrow and draw in toward each other, calm
    shush:       { lid: .46, bot: .2, h: .66, w: 1.08, x: .14, bright: .95 },
    // she can't work (no internet / key / NAS / mic): heavy lids, low, dim (and grey, Face.mode("offline"))
    // someone looks at her (a face in front, faces.js): a touch wider and brighter, a hint of a smile
    perky:       { w: 1.05, h: 1.06, happy: .22, y: -.02, bright: 1.06 },
    tired:       { lid: .52, bot: .1, tilt: -.16, y: .1, h: .88, bright: .62 },
    // fx.js's little animations (Dec 20 «خليها تتعلم انيميشن كتير»): a yawn, a stretch, a squint before a sneeze
    yawn:        { lid: .06, h: 1.32, w: .86, sq: .28, y: -.06 },
    stretchW:    { w: 1.3, h: .7, sq: .7, y: .02 },
    stretchH:    { w: .8, h: 1.3, sq: .42, y: -.07 },
    squint:      { lid: .52, bot: .34, h: .9, w: 1.05, tilt: .1 },
    giggle:      { happy: 1, h: .9, w: 1.05, y: -.05 },
  };
  const COLOR = { heart: PINK, love: PINK, angry: RED, furious: RED, sad: BLUE, disappointed: BLUE };
  function target(name) {
    const e = E[name] || E.neutral, mk = (side) => Object.assign({}, BASE, e, e[side] || {});
    return { L: mk("L"), R: mk("R") };
  }

  // springs: every number eases to its goal with a little overshoot (alive, not mechanical).
  // Dec 20 («عينها بتقعد تجري فالشاشه بسرعه كانها قطار», mostly right after updates): one explicit step of a stiff spring
  // over a long frame is UNSTABLE: the gaze spring (k 520) grew ×1.9 per frame once frames took ≥ 37 ms (the tablet busy
  // after an update: the face models compiling in the page), so her eyes swung side to side, wider each frame, off the
  // screen and back. Now every spring moves in sub-steps of ≤ 8 ms (stable for any frame time), a value that isn't a
  // finite number is put back, and each one stays inside its range.
  const SUB = .008;
  function spring(v) { return { v: v, s: 0 }; }
  function springs(p) { const o = {}; for (const k in p) o[k] = spring(p[k]); return o; }
  function step(sp, goal, dt, k, z, lo, hi) {
    if (!isFinite(goal)) goal = isFinite(sp.v) ? sp.v : 0;
    if (!isFinite(sp.v) || !isFinite(sp.s)) { sp.v = goal; sp.s = 0; }
    const n = Math.min(12, Math.max(1, Math.ceil(dt / SUB))), h = dt / n, c = 2 * z * Math.sqrt(k);
    for (let i = 0; i < n; i++) {
      const a = k * (goal - sp.v) - c * sp.s;
      sp.s += a * h; sp.v += sp.s * h;
    }
    if (lo != null) { if (sp.v < lo) { sp.v = lo; if (sp.s < 0) sp.s = 0; } else if (sp.v > hi) { sp.v = hi; if (sp.s > 0) sp.s = 0; } }
  }
  const GAZE_MAX = 1.15;   // the eyes never look further than this (their box on the screen)
  const clampG = (v) => (isFinite(v) ? Math.max(-GAZE_MAX, Math.min(GAZE_MAX, v)) : 0);
  // each shape number's range (the lids, the size…): a spring may overshoot a little, never fly away
  const RANGE = { w: [.15, 1.6], h: [.04, 1.7], sq: [0, 1], lid: [0, 1.05], tilt: [-1.2, 1.2], bend: [-1, 1], bot: [0, 1.05], btilt: [-1.2, 1.2],
    happy: [0, 1.1], y: [-.5, .5], x: [-.5, .5], bright: [0, 1.4], heart: [0, 1.2], spin: [0, 1.2], blush: [0, 1.2], cap: [0, 1.2] };

  const st = {
    expr: "neutral", goal: target("asleep"), cur: { L: springs(target("asleep").L), R: springs(target("asleep").R) },
    gaze: { x: spring(0), y: spring(.25) }, gazeGoal: { x: 0, y: .25 },
    color: CYAN.slice(), colorGoal: CYAN, lock: null, zip: 0,
    mode: "idle", doze: false, tint: null, glow: 0, glowGoal: 0,   // her state at a glance (Face.mode, talk.js decides)   // lock: a colour she keeps through every expression (silent = orange)
    blinkAt: 0, nextBlink: performance.now() + 2600, bob: 0, talk: 0, exprUntil: 0, lookUntil: 0,
    shake: 0, sleeping: true, zzz: 0, full: true, squash: 0,
    person: null,   // {x, y, t}: someone the camera sees: eye contact with short look-aways
    away: 0, nextAway: 0,
    shift: { x: spring(0), y: spring(0) }, shiftGoal: { x: 0, y: 0 }, lastEyes: null, lastDt: 0,
  };
  let loops = 0;   // only ONE animation loop ever runs (a second start after a resume / an update is refused)

  // ---- the public face
  const Face = window.Face = {
    get expression() { return st.expr; },
    get sleeping() { return st.sleeping; },
    set(name, ms) {   // show an expression (for ms, then back to the resting face)
      if (!E[name]) return;
      if (name === "shy") Face.look(.55, .55, ms || 2500);   // she looks down and aside
      st.expr = name; st.goal = target(name);
      st.colorGoal = COLOR[name] || CYAN;
      st.exprUntil = ms ? performance.now() + ms : 0;
      if (name === "asleep") st.sleeping = true; else if (st.sleeping && name !== "sleepy") st.sleeping = false;
    },
    look(x, y, ms) {  // x, y in -1 .. 1 (right / down positive)
      if (!isFinite(x) || !isFinite(y)) return;
      st.gazeGoal.x = Math.max(-1, Math.min(1, x)); st.gazeGoal.y = Math.max(-1, Math.min(1, y));
      st.lookUntil = performance.now() + Math.min(20000, ms || 1500);
    },
    attend(x, y) {   // where a person is (camera), -1 .. 1 (a face box of 0 size / before the video has a size = ignored)
      if (!isFinite(x) || !isFinite(y)) return;
      st.person = { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)), t: performance.now() };
    },
    /** the whole face slides sideways (-1 .. 1 of half the screen): room for a drawing, a peek from the side */
    shift(x, y) { st.shiftGoal.x = isFinite(x) ? Math.max(-1.4, Math.min(1.4, x)) : 0; st.shiftGoal.y = isFinite(y) ? Math.max(-1, Math.min(1, y || 0)) : 0; },
    /** where the eyes are on the screen now (CSS px): fx.js draws its little animations around them */
    eyes() { return st.lastEyes; },
    /** tests: the gaze, the eye centres and the frame time of the last frames */
    debug() { return { gaze: [st.gaze.x.v, st.gaze.y.v], goal: [st.gazeGoal.x, st.gazeGoal.y], eyes: st.lastEyes, dt: st.lastDt, loops: loops, W: W, H: H }; },
    get person() { return st.person; },
    talk(level) { st.talk = Math.max(st.talk, Math.min(1, level)); },
    blink() { st.blinkAt = performance.now(); },
    bounce() { st.bob = 1; },
    shake() { st.shake = 1; },
    react(kind) { (REACT[kind] || REACT.tap)(); },
    rest() { return restFace(); },
    /** silent (shush.js): the eyes turn orange and STAY orange through blinks, expressions and screens until she's let go;
     *  every sound of hers stops (Face.muted). `quiet`: no animation (the app restarted while she was silent). */
    silent(on, quiet) {
      Face.muted = !!on; st.lock = on ? ORANGE : null;
      if (on) { st.colorGoal = ORANGE; if (quiet) st.color = ORANGE.slice(); else { Face.set("shush", 2600); st.zip = performance.now(); } }
      else { st.zip = 0; st.colorGoal = COLOR[st.expr] || CYAN; }
    },
    get isSilent() { return !!st.lock; },
    /** build 8: her lids stay shut for `ms` (lamp.js: she wakes in the dark, her eyes open when the light comes on);
     *  her state changes at once underneath, only the drawing waits. 0 = open now. */
    holdShut(ms) { st.shutUntil = ms > 0 ? performance.now() + Math.min(4000, ms) : 0; },
    get shut() { return performance.now() < (st.shutUntil || 0); },
    /** her state, so he can read it at a glance (he said Dec 19 «عايز تعابير العيون تفهمني الحاله بتاعتها»):
     *  asleep (closed, slow breathing, z z z; a voice or a face doesn't open them: only her name or a touch),
     *  idle (her own life), attentive (she heard her name: wide open, a strong glow), thinking (waiting for Gemini:
     *  looking up and aside, drifting a little), speaking (the eyes bounce with her voice), offline (something she needs
     *  is missing: tired and GREY), quota (no voice left today: sad blue). Silent (orange) stays on top of all of them. */
    mode(m) {
      if (!MODES.includes(m) || m === st.mode) return;
      const was = st.mode, now = performance.now(); st.mode = m;
      st.tint = m === "offline" ? GREY : null;
      if (!st.tint) st.colorGoal = COLOR[st.expr] || CYAN;
      st.glowGoal = m === "attentive" ? 1 : m === "speaking" ? .5 : m === "thinking" ? .4 : 0;
      if (m === "asleep" || (m === "offline" && st.doze)) {   // the lids come down slowly, then asleep (restFace)
        if (m === "asleep") st.base = null;
        if (!st.doze || m === "asleep") { st.doze = true; if (!st.sleeping) { Face.set("sleepy", 1100); chirp([[520, 300, .5]], .05); } }
        if (m === "offline") st.base = "tired";
        return;
      }
      const woke = st.doze || st.sleeping;
      st.doze = false; lastSeen = now;
      st.base = { attentive: "listening", thinking: "thinking", offline: "tired", quota: "sad" }[m] || null;
      if (woke && m !== "offline" && m !== "quota") {   // her eyes open: a blink, wide a moment, then the state
        st.sleeping = false; Face.blink(); Face.set("surprised", 450); Face.bounce();
        chirp([[400, 900, .16]], .08);
        return;
      }
      if (!st.exprUntil || was === "asleep") Face.set(st.base || restFace());
    },
    get state() { return st.mode; },
    /** a face is in front of her (faces.js): her resting look perks up while someone looks at her */
    someone(on) {
      on = !!on; if (on) lastSeen = performance.now();
      if (on === st.someone) return;
      st.someone = on;
      if (!st.exprUntil && !st.doze && !st.sleeping && !st.base) Face.set(restFace());
    },
    get dozing() { return st.doze; },
    /** her eye colour now [r, g, b] (fx.js draws in it) */
    get color() { return st.color.slice(); },
    get tint() { return st.tint ? "grey" : ""; },
    get glow() { return st.glow; },
    // a mood she keeps while it holds (sleepy with no voice key, sad with no voice left today); null = her own moods
    base(name) { st.base = name && E[name] ? name : null; if (!st.exprUntil) Face.set(st.base || restFace()); },
    get baseMood() { return st.base || null; },
    moods() { return Object.keys(E); },
    status(text) { const s = document.getElementById("status"); if (s) { s.textContent = text; s.classList.toggle("on", !!text); } },
    set full(v) { st.full = !!v; }, get full() { return st.full; },
    // where the eyes sit on the canvas (CSS px), so the page can shrink them into a corner of the clock
    metrics() { const g = geom(); return { cx: W / 2, cy: g.cy, w: g.gap * 2 + g.bw * 1.2, h: g.bh * 1.25, W: W, H: H }; },
  };

  // ---- small sounds (made here, no files): her chirps on touch, on waking, on surprise
  let ac = null;
  function chirp(notes, vol) {
    if (Face.muted) return;   // silent: not a sound
    if (window.FaridaPlug && !FaridaPlug.policy("sounds", { kind: "chirp" })) return;   // build 9: a part's quiet time (prayer.js's calm minutes)
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume();
      let t = ac.currentTime + .01;
      for (const n of notes) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = "sine"; o.frequency.setValueAtTime(n[0], t); o.frequency.exponentialRampToValueAtTime(n[1], t + n[2]);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .16, t + .015); g.gain.exponentialRampToValueAtTime(.001, t + n[2]);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + n[2] + .02); t += n[2] * .8;
      }
    } catch (e) { /* no sound: fine */ }
  }
  Face.chirp = chirp;
  // the police siren (a stranger in front): two tones, soft (gain .25), at most 4 s; never at night (faces.js decides)
  Face.sirens = 0;
  Face.siren = (sec) => {
    if (Face.muted) return;
    sec = Math.min(4, sec || 3.5); Face.sirens++;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume();
      const t0 = ac.currentTime + .02, o = ac.createOscillator(), g = ac.createGain();
      o.type = "triangle";
      for (let t = 0, i = 0; t < sec; t += .45, i++) o.frequency.setValueAtTime(i % 2 ? 650 : 950, t0 + t);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.25, t0 + .08);
      g.gain.setValueAtTime(.25, t0 + sec - .3); g.gain.linearRampToValueAtTime(0, t0 + sec);
      o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + sec + .05);
    } catch (e) { /* no sound: fine */ }
  };

  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const MODES = ["asleep", "idle", "attentive", "thinking", "speaking", "offline", "quota"];
  const REACT = {
    tap() { Face.set(pick(["happy", "joy", "pleased", "wink"]), 1800); Face.bounce(); if (st.full) chirp([[620, 900, .09], [900, 1250, .11]]); },
    pet() { Face.set("pleased", 1500); },
    hold() { Face.set("love", 2600); Face.bounce(); if (st.full) chirp([[500, 700, .12], [700, 1000, .12], [1000, 1400, .16]], .13); },
    startle() { Face.set("surprised", 1300); Face.shake(); if (st.full) chirp([[1300, 700, .12]], .12); },
    wake() {
      Face.set("sleepy", 1400);
      setTimeout(() => { Face.blink(); Face.set("surprised", 600); if (st.full) chirp([[400, 900, .18]], .1); }, 1300);
      setTimeout(() => Face.set("happy", 1500), 2000);
    },
    greet() { Face.set("joy", 1600); Face.bounce(); },
    sad() { Face.set("sad", 2500); if (st.full) chirp([[600, 380, .35]], .1); },
    yes() { Face.set("happy", 1500); Face.bounce(); },
    no() { Face.set("suspicious", 1500); Face.shake(); },
    think() { Face.set("thinking", 4000); Face.look(.45, -.55, 4000); },
    dizzy() { Face.set("dizzy", 2600); },
  };

  // ---- the resting face for now: night = sleepy, nobody for long = asleep, else neutral (lids open at rest: lowered
  //      lids at rest read as unfriendly)
  let lastSeen = performance.now();
  Face.seen = () => { const was = st.sleeping; lastSeen = performance.now(); if (was && !st.doze) { st.sleeping = false; REACT.wake(); } };
  function restFace() {
    if (st.doze) return "asleep";   // she said goodbye: asleep until her name or a touch
    if (st.base) return st.base;
    if (st.someone) return "perky";
    const idle = (performance.now() - lastSeen) / 1000, h = new Date().getHours(), night = h >= 23 || h < 7;
    if (idle > (night ? 120 : 1800)) return "asleep";
    if (idle > (night ? 30 : 600)) return "sleepy";
    if (idle > 120 && Math.random() < .25) return "bored";
    return "neutral";
  }

  // ---- idle life: blinks (3-10 s, never longer than 12 s apart), darts, eye contact with short look-aways, moods
  let nextDart = 0, nextMood = performance.now() + 9000;
  function idle(now) {
    if (st.exprUntil && now > st.exprUntil) { st.exprUntil = 0; Face.set(restFace()); }
    if (!st.exprUntil && now > nextMood) {
      nextMood = now + (st.full ? 7000 : 15000) + Math.random() * 14000;
      const r = restFace();
      if (r !== st.expr) Face.set(r);
      else if (!st.sleeping && Math.random() < (st.full ? .35 : .18)) Face.set(pick(["curious", "pleased", "thinking", "happy"]), 1600 + Math.random() * 1600);
    }
    if (!st.sleeping && now > st.nextBlink) {
      st.blinkAt = now; st.nextBlink = now + 3000 + Math.random() * 7000;
      if (Math.random() < .15) setTimeout(() => (st.blinkAt = performance.now()), 420);   // a double blink now and then
    }
    const p = st.person && now - st.person.t < 2500 ? st.person : null;
    if (now < st.lookUntil) return;
    if (st.mode === "thinking" && !st.sleeping) {   // waiting for her answer: up and aside, drifting a little
      st.gazeGoal.x = .46 + Math.sin(now / 640) * .09; st.gazeGoal.y = -.52 + Math.sin(now / 470) * .07;
      return;
    }
    if (p && !st.sleeping) {   // someone there: look at them, with a short look away every ~7 s (like people listening)
      if (now > st.nextAway) { st.away = now + 900 + Math.random() * 500; st.nextAway = now + 5500 + Math.random() * 4000; nextDart = 0; }
      if (now < st.away) {
        if (!nextDart) { nextDart = 1; st.gazeGoal.x = p.x + (Math.random() < .5 ? -.45 : .45); st.gazeGoal.y = p.y + (Math.random() < .6 ? -.3 : .25); }
      } else {
        st.gazeGoal.x = p.x + (Math.random() - .5) * .04; st.gazeGoal.y = p.y + (Math.random() - .5) * .04;   // tiny darts
      }
      st.gazeGoal.x = clampG(st.gazeGoal.x); st.gazeGoal.y = clampG(st.gazeGoal.y);
      return;
    }
    if (now > nextDart) {
      nextDart = now + 1000 + Math.random() * 1250 * (st.full ? 1 : 1.8);
      if (st.sleeping) { st.gazeGoal.x = 0; st.gazeGoal.y = .25; }
      else if (Math.random() < .42) { st.gazeGoal.x = 0; st.gazeGoal.y = 0; }
      else { st.gazeGoal.x = (Math.random() * 2 - 1) * .6; st.gazeGoal.y = (Math.random() * 2 - 1) * .38; }
    }
  }

  // ---- shape
  const N = 120, XS = [];   // denser at the ends, where the corners curve, but enough in the middle for the happy arch
  for (let i = 0; i <= N; i++) XS.push(-Math.cos(Math.PI * i / N) * .6 + (-1 + 2 * i / N) * .4);

  function geom() {
    const bw = Math.min(W * .2, H * .34), bh = Math.min(H * .42, W * .26);
    return { bw: bw, bh: bh, gap: Math.min(W * .148, H * .27), cy: H * .47 };
  }

  // one eye as a Path2D: a = half width, b = half height; side -1 = her right eye (on the left of the screen)
  function eyePath(cx, cy, a, b, p, side, hk, wk) {
    const n = 2.2 + Math.max(0, Math.min(1, p.sq)) * 3.2;
    // the happy arch: a thick ∩ as wide as the eye, never taller than it is wide (tall eyes made a narrow slot)
    const T = Math.min(.62 * b, .48 * a), Ho = Math.min(1.01 * b, 1.05 * a), AY = Ho - T / 2;
    const cyA = cy - .05 * b + Ho / 2 - T / 4;
    // part of the way (pleased, a wink's open eye) the notch is wider and softer: a smile under the eye, not a slot
    const kH = Math.min(1, Math.max(0, p.happy)), inner = Math.max(1, a - T * kH), qH = 1 - .5 * kH;
    const top = [], bot = [], xs = [];
    const mid = cy + .15 * b;
    for (let i = 0; i <= N; i++) {
      const X = XS[i], ax = Math.abs(X), x = cx + a * X;
      const Y = Math.pow(Math.max(0, 1 - Math.pow(ax, n)), 1 / n);
      let t = cy - b * Y, d = cy + b * Y;
      if (p.happy > .001) {
        const s1 = Math.sqrt(Math.max(0, 1 - X * X)), dx = Math.abs(x - cx);
        const th = cyA - (AY + T / 2) * s1;
        let bh;
        if (dx <= inner) bh = cyA - (AY - T / 2) * Math.pow(Math.max(0, 1 - (dx / inner) * (dx / inner)), qH);
        else { const Tk = Math.max(1, a - inner), e = dx - (a - Tk / 2); bh = cyA + Math.sqrt(Math.max(0, Tk * Tk / 4 - e * e)); }
        const k = kH;
        t += (th - t) * k; d += (bh - d) * k;
      }
      const u = X * (side < 0 ? 1 : -1);   // +1 toward the nose
      if (p.lid > .001 || Math.abs(p.tilt) > .001) {
        const lidY = cy - b + 2 * b * Math.min(1, p.lid) + p.tilt * b * .6 * u + p.bend * b * .45 * (1 - u * u);
        if (lidY > t) t = lidY;
      }
      if (p.bot > .001 || Math.abs(p.btilt) > .001) {
        const bl = cy + b - 2 * b * p.bot + p.btilt * b * .5 * u;
        if (bl < d) d = bl;
      }
      if (d < t) { const m = (t + d) / 2; t = m; d = m + .001; }
      // the blink squashes toward a line a little under the middle, and stretches the eye a touch
      xs.push(cx + (x - cx) * wk); top.push(mid + (t - mid) * hk); bot.push(mid + (d - mid) * hk);
    }
    const path = new Path2D();
    path.moveTo(xs[0], top[0]);
    for (let i = 1; i <= N; i++) path.lineTo(xs[i], top[i]);
    for (let i = N; i >= 0; i--) path.lineTo(xs[i], bot[i]);
    path.closePath();
    return path;
  }

  function heartPath(cx, cy, s) {
    const p = new Path2D();
    p.moveTo(cx, cy + s * .42);
    p.bezierCurveTo(cx - s * .95, cy - s * .15, cx - s * .5, cy - s * .78, cx, cy - s * .32);
    p.bezierCurveTo(cx + s * .5, cy - s * .78, cx + s * .95, cy - s * .15, cx, cy + s * .42);
    p.closePath();
    return p;
  }

  function spiral(cx, cy, r, rot, lw, col, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i <= 120; i++) {
      const t = i / 120, th = t * Math.PI * 5 + rot, rr = r * t;
      const x = cx + Math.cos(th) * rr, y = cy + Math.sin(th) * rr;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.stroke(); ctx.restore();
  }

  // the police cap above her eyes: a navy crown, a black visor and a gold badge (drawn, no picture)
  function policeCap(cx, top, g, k) {
    const w = (g.gap + g.bw * .6) * 1.15, h = g.bh * .42, base = top - g.bh * .08;
    ctx.save();
    ctx.globalAlpha = Math.min(1, k);
    ctx.translate(cx, base - (1 - k) * g.bh * .3);
    ctx.fillStyle = "#1d2f6b";
    ctx.beginPath();
    ctx.moveTo(-w * .78, 0); ctx.lineTo(-w, -h * .95); ctx.quadraticCurveTo(0, -h * 1.45, w, -h * .95); ctx.lineTo(w * .78, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#0b1022";
    ctx.beginPath(); ctx.ellipse(0, 0, w * .9, h * .2, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = "#26387e"; ctx.fillRect(-w * .8, -h * .22, w * 1.6, h * .2);
    ctx.fillStyle = "#f5c542"; ctx.shadowColor = "rgba(245,197,66,.7)"; ctx.shadowBlur = h * .25;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? h * .14 : h * .32, a = -Math.PI / 2 + i * Math.PI / 5; ctx.lineTo(Math.cos(a) * r, -h * .62 + Math.sin(a) * r); }
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // the «shh» zip: where her mouth would be, a zipper slides shut from one side to the other (no sound), holds, fades
  function zipper(cx, below, g, t) {
    const half = (g.gap + g.bw * .12) * .78, y = below + g.bh * .42, lw = Math.max(3, g.bw * .04);
    const close = Math.max(0, Math.min(1, (t - .3) / .75)), ease = 1 - Math.pow(1 - close, 3);
    const a = Math.min(1, t / .25) * (t > 2 ? Math.max(0, 1 - (t - 2) / .7) : 1);
    const px = -half + 2 * half * ease, gap = (1 - ease) * g.bh * .34, col = ORANGE;
    ctx.save();
    ctx.translate(cx, y);
    ctx.globalAlpha = a; ctx.strokeStyle = rgb(col, 1); ctx.fillStyle = rgb(col, 1); ctx.lineWidth = lw; ctx.lineCap = "round";
    ctx.shadowColor = rgb(col, 1, .6); ctx.shadowBlur = lw * 3;
    ctx.beginPath(); ctx.moveTo(-half, 0); ctx.lineTo(px, 0); ctx.stroke();                  // the closed part
    ctx.lineWidth = lw * .55;
    for (let x = -half + lw * 1.6; x < px - lw; x += lw * 1.9) { const k = ((x + half) / (lw * 1.9)) | 0; ctx.beginPath(); ctx.moveTo(x, k % 2 ? 0 : -lw * .9); ctx.lineTo(x, k % 2 ? lw * .9 : 0); ctx.stroke(); }   // its teeth
    if (ease < .999) {                                                                        // the open part: two edges meeting at the tab
      ctx.lineWidth = lw * .8;
      ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(half, -gap); ctx.moveTo(px, 0); ctx.lineTo(half, gap); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    const tw = lw * 2.6, th = lw * 3.6;                                                       // the pull tab
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(px - tw / 2, -th / 2, tw, th, lw) : ctx.rect(px - tw / 2, -th / 2, tw, th); ctx.fill();
    ctx.fillStyle = "#1a0e00"; ctx.beginPath(); ctx.arc(px, 0, lw * .55, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  const rgb = (c, m, a) => `rgba(${Math.min(255, c[0] * m) | 0},${Math.min(255, c[1] * m) | 0},${Math.min(255, c[2] * m) | 0},${a === undefined ? 1 : a})`;
  const mixW = (c, k) => [c[0] + (255 - c[0]) * k, c[1] + (255 - c[1]) * k, c[2] + (255 - c[2]) * k];

  // ---- blink: a squash-and-stretch curve over ~0.36 s (height, width), then open
  const BLINK = [[0, 1, 1], [.05, .85, 1.03], [.1, .55, 1.1], [.15, .1, 1.22], [.19, .04, 1.28], [.24, .16, 1.18], [.3, .7, 1.06], [.36, .92, 1], [.46, 1, 1]];
  function blinkAt(t) {
    for (let i = 1; i < BLINK.length; i++) if (t <= BLINK[i][0]) {
      const a = BLINK[i - 1], b = BLINK[i], k = (t - a[0]) / (b[0] - a[0]);
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    }
    return [1, 1];
  }

  let last = performance.now(), rot = 0, SHUT = null;
  function frame(now) {
    // a frame after a pause (the app in the background, an update, a busy tablet) counts as 50 ms at most; a clock that
    // went back counts as nothing
    const raw = (now - last) / 1000; last = now;
    const dt = isFinite(raw) ? Math.max(0, Math.min(.05, raw)) : .016;
    st.lastDt = dt;
    idle(now);
    const keys = Object.keys(BASE), shut = now < (st.shutUntil || 0), goal = shut ? (SHUT || (SHUT = target("asleep"))) : st.goal;
    for (const s of ["L", "R"]) for (const key of keys) {
      const fast = key === "heart" || key === "spin", r = RANGE[key];
      step(st.cur[s][key], goal[s][key], dt, fast ? 260 : 190, fast ? 1 : .62, r ? r[0] : null, r ? r[1] : null);
    }
    // the gaze jumps (a saccade: fast and firm), and a big jump squashes the eyes a moment (a mini-blink)
    st.gazeGoal.x = clampG(st.gazeGoal.x); st.gazeGoal.y = clampG(st.gazeGoal.y);
    const jump = Math.hypot(st.gazeGoal.x - st.gaze.x.v, st.gazeGoal.y - st.gaze.y.v);
    if (jump > .35 && !st.sleeping) st.squash = Math.max(st.squash, .14);
    const gx0 = st.gaze.x.v, gy0 = st.gaze.y.v;
    step(st.gaze.x, st.gazeGoal.x, dt, st.sleeping ? 30 : 520, .9, -GAZE_MAX, GAZE_MAX);
    step(st.gaze.y, st.gazeGoal.y, dt, st.sleeping ? 30 : 380, .9, -GAZE_MAX, GAZE_MAX);   // one axis a little behind: the move arcs
    // a real saccade is fast, but never a blur across the screen: at most ~9 eye-widths a second
    const MAXV = 9 * Math.max(dt, .001);
    if (Math.abs(st.gaze.x.v - gx0) > MAXV) { st.gaze.x.v = gx0 + Math.sign(st.gaze.x.v - gx0) * MAXV; st.gaze.x.s *= .5; }
    if (Math.abs(st.gaze.y.v - gy0) > MAXV) { st.gaze.y.v = gy0 + Math.sign(st.gaze.y.v - gy0) * MAXV; st.gaze.y.s *= .5; }
    step(st.shift.x, st.shiftGoal.x, dt, 90, .85, -1.5, 1.5); step(st.shift.y, st.shiftGoal.y, dt, 90, .85, -1, 1);
    const kc = 1 - Math.exp(-dt * 8);
    if (st.expr === "police") st.colorGoal = Math.floor(now / 330) % 2 ? RED : BLUE;   // the flashing light
    else if (st.tint) st.colorGoal = st.tint;                                            // offline: grey, whatever she shows
    if (st.lock) st.colorGoal = st.lock;                                                  // silent: orange, whatever she shows
    st.glow += (st.glowGoal - st.glow) * (1 - Math.exp(-dt * 5));
    const kc2 = st.expr === "police" ? 1 - Math.exp(-dt * 30) : st.lock ? 1 - Math.exp(-dt * 16) : kc;
    for (let i = 0; i < 3; i++) st.color[i] += (st.colorGoal[i] - st.color[i]) * kc2;
    st.bob = Math.max(0, st.bob - dt * 1.6); st.shake = Math.max(0, st.shake - dt * 2.2); st.talk *= Math.exp(-dt * 7);
    st.squash = Math.max(0, st.squash - dt * 1.4);

    let bk = [1, 1];
    if (st.blinkAt && !shut) { const t = (now - st.blinkAt) / 1000; if (t > .46) st.blinkAt = 0; else bk = blinkAt(t); }
    const breathe = st.sleeping ? Math.sin(now / 1100) * .016 : Math.sin(now / 1900) * .006;
    const hop = -Math.sin(st.bob * Math.PI * 3) * st.bob * H * .035 - st.talk * H * .022;   // her voice lifts the eyes
    const jig = Math.sin(now / 28) * st.shake * W * .012;
    const g = geom(), gx = st.gaze.x.v, gy = st.gaze.y.v;
    // a slow drift of the whole face over minutes: the screen never holds one picture
    const drift = st.full ? { x: Math.sin(now / 97000) * W * .012, y: Math.sin(now / 71000) * H * .012 } : { x: 0, y: 0 };
    const sx = st.shift.x.v * W * .5, sy = st.shift.y.v * H * .5;
    const cx = W / 2 + gx * W * .085 + jig + drift.x + sx, cy = g.cy + gy * H * .1 + hop + breathe * H + drift.y + sy;
    const vscale = 1 + Math.max(-.1, Math.min(.08, -gy * .08));   // looking up = a touch bigger, down = smaller
    const talkH = 1 - st.talk * .2, sq = 1 - st.squash;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const col = st.color;
    const eyes = [];
    for (const side of [-1, 1]) {
      const s = side < 0 ? "L" : "R", p = {};
      for (const k of keys) p[k] = st.cur[s][k].v;
      const near = 1 + gx * side * .09;   // the eye on the side she looks to is nearer: taller
      const a = g.bw / 2 * Math.max(.2, p.w) * vscale, b = g.bh / 2 * Math.max(.2, p.h) * near * vscale * talkH;
      const ex = cx + side * g.gap - side * p.x * g.bw * .5, ey = cy + p.y * g.bh;
      eyes.push({ side: side, p: p, x: ex, y: ey, a: a, b: b, path: eyePath(ex, ey, a, b, p, side, bk[0] * sq, bk[1]) });
    }
    st.lastEyes = eyes.map((e) => ({ x: e.x, y: e.y, a: e.a, b: e.b, side: e.side }));
    const special = Math.max(eyes[0].p.heart, eyes[0].p.spin);
    const plainA = Math.max(0, Math.min(1, 1 - special));
    // the halo: the same shapes, small and blurred, under the eyes
    if (plainA > .02) {
      const blur = g.bw * .1 * hs;
      hctx.setTransform(1, 0, 0, 1, 0, 0); hctx.clearRect(0, 0, halo.width, halo.height);
      hctx.setTransform(hs, 0, 0, hs, 0, 0);
      if (CAN_FILTER) hctx.filter = `blur(${Math.max(1.5, blur * (1 + st.glow * .6)).toFixed(1)}px)`;
      hctx.fillStyle = rgb(col, eyes[0].p.bright);
      for (const e of eyes) hctx.fill(e.path);
      if (CAN_FILTER) hctx.filter = "none";
      ctx.save();
      ctx.globalAlpha = Math.min(1, (.62 + st.glow * .38) * plainA);
      ctx.drawImage(halo, 0, 0, W, H);
      ctx.restore();
    }
    for (const e of eyes) {
      const br = e.p.bright;
      if (plainA > .02) {
        // light brightest near where she looks (the hotspot), darker toward the edges
        const hx = e.x + gx * e.a * .35, hy = e.y + gy * e.b * .3 - e.b * .15;
        const gr = ctx.createRadialGradient(hx, hy, 0, hx, hy, Math.max(e.a, e.b) * 1.35);
        gr.addColorStop(0, rgb(mixW(col, .45), br)); gr.addColorStop(.5, rgb(col, br)); gr.addColorStop(1, rgb(col, br * .62));
        ctx.save();
        ctx.globalAlpha = plainA;
        if (!CAN_FILTER) { ctx.shadowColor = rgb(col, br, .55); ctx.shadowBlur = g.bw * .16; }
        ctx.fillStyle = gr; ctx.fill(e.path);
        ctx.restore();
      }
      // build 15: while she works out who someone is, he shows mirrored inside her eyes (mirror.js)
      if (window.EyeMirror && (EyeMirror.on || EyeMirror.level > 0) && plainA > .5) { try { EyeMirror.paint(ctx, e, e.path, col); } catch (x) {} }
      if (e.p.heart > .02) {
        const beat = 1 + Math.pow(Math.max(0, Math.sin(now / 160)), 6) * .08;
        const s = Math.max(e.a, e.b) * 1.25 * (.6 + .4 * e.p.heart) * beat;
        ctx.save();
        ctx.globalAlpha = Math.min(1, e.p.heart);
        const hc = st.lock || PINK;
        ctx.shadowColor = rgb(hc, 1, .6); ctx.shadowBlur = g.bw * .14;
        ctx.fillStyle = rgb(hc, 1); ctx.fill(heartPath(e.x, e.y, s));
        ctx.restore();
      }
      if (e.p.blush > .02) {   // pink cheeks under each eye, soft at the edges
        const bx = e.x - e.side * e.a * .12, by = e.y + Math.max(e.b, g.bh * .32) * 1.08, rx = e.a * .62, ry = Math.max(4, g.bh * .085);
        const gr = ctx.createRadialGradient(bx, by, 0, bx, by, rx);
        gr.addColorStop(0, rgb(PINK, 1, .62 * Math.min(1, e.p.blush))); gr.addColorStop(1, rgb(PINK, 1, 0));
        ctx.save(); ctx.fillStyle = gr; ctx.translate(bx, by); ctx.scale(1, ry / rx); ctx.translate(-bx, -by);
        ctx.beginPath(); ctx.arc(bx, by, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      if (e.p.spin > .02) spiral(e.x, e.y, Math.min(e.a, e.b) * .95, (rot += dt * 7 * .5) * e.side, g.bw * .07, rgb(col, 1), Math.min(1, e.p.spin));
    }

    if (eyes[0].p.cap > .02) policeCap(cx, Math.min(eyes[0].y - eyes[0].b, eyes[1].y - eyes[1].b), g, eyes[0].p.cap);
    if (st.zip) { const t = (now - st.zip) / 1000; if (t > 2.7) st.zip = 0; else zipper(cx, Math.max(eyes[0].y + eyes[0].b, eyes[1].y + eyes[1].b), g, t); }

    // z z z while she sleeps
    if (st.sleeping && st.cur.L.lid.v > .85) {
      st.zzz = (st.zzz + dt * .32) % 1;
      for (let i = 0; i < 3; i++) {
        const t = (st.zzz + i / 3) % 1, a = Math.sin(t * Math.PI) * .7;
        ctx.fillStyle = rgb(col, .8, a);
        ctx.font = `600 ${Math.round(H * (.045 + t * .05))}px Manrope, sans-serif`;
        ctx.fillText("z", cx + g.gap * 1.45 + t * W * .06, cy - H * .12 - t * H * .2);
      }
    }
    requestAnimationFrame(safeFrame);
  }
  /** a frame that throws must not stop her eyes for good: the next frame tries again */
  function safeFrame(now) {
    try { frame(now); }
    catch (e) {
      requestAnimationFrame(safeFrame);
      if (!safeFrame.said) { safeFrame.said = 1; try { window.FaridaDiag && FaridaDiag.add("face frame", e); } catch (x) {} }
    }
  }

  // ---- touch (full face only; the clock handles a tap on the small eyes): a tap makes her happy, a long press =
  //      love, stroking = pleased, and the eyes follow the finger
  let down = null, holdT = 0, moved = 0;
  cv.addEventListener("pointerdown", (e) => {
    if (!st.full) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now() }; moved = 0; Face.seen();
    holdT = setTimeout(() => { if (down) { REACT.hold(); down.done = true; } }, 700);
  });
  cv.addEventListener("pointermove", (e) => {
    if (!down || !st.full) return;
    moved += Math.hypot(e.clientX - down.x, e.clientY - down.y); down.x = e.clientX; down.y = e.clientY;
    if (moved > 120) { clearTimeout(holdT); REACT.pet(); moved = 0; down.done = true; }
    Face.look((e.clientX / W) * 2 - 1, (e.clientY / H) * 2 - 1, 1200);
  });
  // a single tap waits 330 ms: two taps are the «silent» double tap (shush.js), which makes no sound at all
  const up = () => { clearTimeout(holdT); if (down && !down.done && st.full) setTimeout(() => { if (!(window.Shush && (Shush.doubleSoon() || Shush.silent))) REACT.tap(); }, 330); down = null; };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", () => { clearTimeout(holdT); down = null; });

  // a hidden corner: five taps on the top-left show what she senses (for checking her)
  let corner = [];
  addEventListener("pointerdown", (e) => {
    if (e.clientX > 120 || e.clientY > 120) return;
    const now = performance.now(); corner = corner.filter((t) => now - t < 2500); corner.push(now);
    if (corner.length >= 5) { corner = []; window.showSenses = !window.showSenses; if (!window.showSenses) Face.status(""); }
  });

  // shaken (the tablet moved hard): dizzy
  let lastShake = 0;
  addEventListener("devicemotion", (e) => {
    const a = e.accelerationIncludingGravity || {}, m = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
    const now = performance.now();
    if (m > 24 && now - lastShake > 6000) { lastShake = now; Face.seen(); REACT.dizzy(); }
  });

  setTimeout(() => REACT.wake(), 400);   // she wakes up when the page opens
  if (!window.__faridaEyesLoop) { window.__faridaEyesLoop = true; loops++; requestAnimationFrame(safeFrame); }

  // a demo for checking the faces: ?demo cycles them; ?face=<name> holds one
  const q = location.search;
  const one = /[?&]face=([a-z]+)/.exec(q);
  if (one) setTimeout(() => { st.sleeping = false; Face.set(one[1]); st.exprUntil = 0; nextMood = Infinity; st.nextBlink = Infinity; }, 2600);
  if (/[?&]demo/.test(q)) {
    const names = Object.keys(E); let i = 0;
    setInterval(() => { Face.set(names[i++ % names.length], 1800); Face.status(st.expr); }, 2000);
  }
})();
