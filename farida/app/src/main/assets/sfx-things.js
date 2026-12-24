// Farida build 93: what a drawing that lives sounds like (living.js & co. are how it lives; sfx.js plays). He asked, Dec 24: «زي صوت ريح مثلا و عربيات و دوشه و خبط اباب
// و حجات كتير كده و عصافير و صرصور الحقل … تساعدك لما تيجي تعمل وشوش او تحرك رسومات». Three kinds of sound:
//   · its own voice: when it wakes, when a finger touches it, and now and then after it (a cat meows, a guitar is strummed, the grass has its cricket);
//   · what goes on and on follows the movement itself, ten times a second: an engine by its speed, leaves by the wind, rain while the drops fall, a rotor as it gets up speed;
//   · what hits, steps or beats is said by the law it obeys at that very moment (X.snd): a ball by how hard it hits, a hoof when it stands, a drawn heart at its two beats.
// A sound is there while somebody still looks: what goes on fades out some seconds after the last thing a hand did, so that neither the room nor her ears are full of it.
(function (W) {
  "use strict";
  const X = W.FaridaLiving; if (!X || !X.world) return;
  const Z = X.world, { abs, min, max, sqrt, hypot } = Math, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), F = () => W.FaridaSfx, now = () => (F() ? F().clock() : Date.now());

  // ---- each one's own voice: [when it wakes, when it is touched, again after so many seconds (0 = no)]. A sound = «id how-loud how-fast how-long(ms)»
  const VOICE = {
    palm: ["", "rustle .8", 0], tree: ["bird .5", "rustle .8", 9], flower: ["twinkle .35 1.2", "sniff .6", 0], cactus: ["cicada .35 1 2600", "rattle .35 1.3 700", 0], grass: ["cricket .55 1 3200", "rustle .6 1.2", 9], mushroom: ["boing .4 1.4", "boing .6 1.3", 0], leaf: ["", "rustle .7 1.2", 0],
    car: ["", "", 0], truck: ["", "", 0], bus: ["", "", 0], train: ["trainwhistle .7", "", 14], tractor: ["", "", 0], bike: ["", "", 0],
    cat: ["meow .9", "meow 1 1.1", 8], dog: ["bark .8", "bark .9", 7], horse: ["horse .75", "horse .8 1.1", 12], cow: ["cow .85", "cow .9 1.1", 11], sheep: ["sheep .85", "sheep .9 1.1", 9], pig: ["pig .85", "pig .9 1.15", 6], camel: ["cow .6 .72", "growl .5 .8", 12], elephant: ["elephant .9", "elephant 1", 12],
    lion: ["roar .9", "roar 1 1.1", 12], giraffe: ["chew .5 1 1800", "sniff .7 .8", 12], bear: ["growl .8 .85", "growl .9", 11], monkey: ["monkey .9", "monkey 1 1.15", 9], mouse: ["mouse .8", "mouse .9 1.15", 6], hedgehog: ["sniff .9 1.25", "squeak .5 1.3", 6], crocodile: ["growl .7 .65", "snap .8 .7", 11],
    dragon: ["roar .8 .75", "roar .9 .8", 12], turtle: ["bloop .4 .8", "bloop .6 .9", 11], penguin: ["penguin .8", "penguin .9 1.1", 8], duck: ["duck .85", "duck 1 1.1", 6], rabbit: ["squeak .5 1.5", "squeak .6 1.6", 10], kangaroo: ["boingup .5 .9", "boingup .6", 0], frog: ["frog .9", "frog 1 1.15", 6],
    spider: ["pencil .3 1.7 900", "squeak .5 1.7", 0], ant: ["pencil .25 2 700", "squeak .4 1.9", 0], crab: ["clink .3 1.7", "clink .4 1.9", 0], person: ["giggle .6", "giggle .8 1.1", 12], snowman: ["snowstep .6 1.1 700", "jingle .6", 13], snake: ["snake .7", "snake .9 1.1", 0], snail: ["slurp .35 .8 900", "bloop .6 .8", 0],
    bird: ["bird .8", "bird 1 1.15", 6], butterfly: ["flutter .8", "flutter .9 1.2", 4], bee: ["", "bee .9 1.4 900", 0], bat: ["mouse .4 1.7", "mouse .5 1.8", 7], fish: ["bubbles .6", "splash .5 1.2", 6], whale: ["bubbles .6 .6", "splash .9 .8", 0], octopus: ["bubbles .6 .85", "bloop .8 .8", 8],
    boat: ["seagull .5", "ship .7 1.2", 13], submarine: ["sonar .6", "sonar .7", 7], plane: ["", "whoosh .5", 0], helicopter: ["", "whoosh .4 1.2", 0], rocket: ["", "", 0], ufo: ["beeps .5 1.2", "zap .7", 8], balloon: ["inflate .5 1.3", "balloonrub .7", 13], kite: ["gust .5 1 2500", "cloth .7 1.2 900", 0],
    sun: ["birds .6 1 3800", "rooster .6", 0], moon: ["owl .55", "twinkle .5 .8", 14], star: ["twinkle .7", "twinkle .8 1.2", 6], cloud: ["wind .35 1 2600", "", 0], rain: ["thunder .4 1 2500", "", 0], rainbow: ["harp .6", "harp .7 1.2", 0], snowflake: ["chimes .6 1.1", "chimes .6 1.3", 10], lightning: ["thunder .8", "thunder .9 1.1", 9], tornado: ["gust .6", "gust .7 1.2", 0],
    ball: ["", "kick .7", 0], heart: ["", "kiss .9", 0], face: ["giggle .7", "laugh .7", 12], square: ["boing .5 1.2", "boing .6", 0], triangle: ["ding .5 1.2", "ding .6 1.4", 0], house: ["", "knock .9", 0], castle: ["fanfare .5", "trumpet .5 1.1", 0], tent: ["crickets .5 1 3500", "cloth .6 1 900", 13],
    cake: ["match .7", "", 0], candle: ["match .7", "", 0], fire: ["match .8", "whoof .6", 0], icecream: ["slurp .6 1.1", "slurp .7 1.3", 0], fruit: ["crunch .7", "crunch .9 1.1", 0], umbrella: ["rainroof .5 1 3000", "cloth .6 1.3 700", 0], hat: ["swish .5", "tada .6", 0], clock: ["cuckoo .55", "alarm .7", 0],
    guitar: ["guitar .8", "guitar .9 1.12", 9], cup: ["pour .6", "slurp .7", 0], windmill: ["gust .4 1 2600", "", 0], glasses: ["clink .6", "clink .7 1.2", 0], bulb: ["switch .9", "switch .9 1.2", 0], hand: ["snap .8", "clap1 .9", 0],
    scribble: ["wobble .5", "wobble .6 1.2", 0], line: ["swish .5", "boing .6 1.3", 0], writing: ["pencil .4 1.2 900", "", 0], thing: ["boing .45", "boing .6 1.15", 0] };
  // what she draws because somebody asked for it by its name (living-add.js: its own name, «as»)
  Object.assign(VOICE, { hen: ["hen .8", "hen .9 1.1", 7], rooster: ["rooster .7", "rooster .85 1.08", 14], chick: ["chick .8", "chick .9 1.15", 5], owl: ["owl .7", "owl .8 1.12", 10], shark: ["splash .6 .75", "splash .8 .7", 0], dolphin: ["squeak .5 1.6", "squeak .6 1.8", 7], tiger: ["roar .75 1.2", "roar .85 1.3", 12], dinosaur: ["roar .85 .62", "roar .9 .7", 12],
    robot: ["beeps .55", "beep .7 1.2", 8], princess: ["twinkle .6", "giggle .7 1.25", 13], mermaid: ["harp .45 1.1", "bubbles .7", 11], angel: ["harp .5", "harp .6 1.2", 13], girl: ["giggle .65 1.2", "giggle .8 1.3", 12], boy: ["giggle .6 .95", "laugh .7 1.15", 12], mom: ["giggle .5", "kiss .8", 13], dad: ["laugh .5 .9", "laugh .6", 13],
    santa: ["jingle .7", "laugh .8 .78", 11], xmastree: ["jingle .55 1.2", "chimes .6 1.1", 13], crown: ["tada .5 1.1", "twinkle .7", 0], pizza: ["crunch .5", "crunch .8", 0], watermelon: ["slurp .5", "slurp .7 1.1", 0] });
  const voiceOf = (b) => VOICE[b.as] || VOICE[b.id] || VOICE.thing;
  const voice = (t) => { const [id, v, r, ms] = String(t).split(" "); return id ? { id, v: +v || .6, r: +r || 1, ms: +ms || 0 } : null; };

  // ---- what goes on and on: [sound, how loud, how much of it now (0..1), how fast]: by what it is, else by how it lives
  const v = (b) => abs(b.vx || 0), wind = (b) => clamp(abs(Z.wind(b.P.cx)) / 260, .12, 1), loud = (b) => clamp(b.loud || 0, 0, 1);
  const LOOP = {
    wheels: ["engine", .6, loud, (b) => .82 + v(b) / 700], truck: ["truck", .6, loud, (b) => .8 + v(b) / 700], bus: ["truck", .5, loud, (b) => .95 + v(b) / 700], tractor: ["tractor", .6, loud, (b) => .9 + v(b) / 500], train: ["train", .65, (b) => clamp(v(b) / 120, 0, 1), (b) => .6 + v(b) / 420], bike: ["bike", .5, loud, (b) => .6 + v(b) / 400],
    plant: ["leaves", .55, wind, () => 1], cactus: null, bee: ["bee", .55, () => 1, (b) => .9 + hypot(b.vx || 0, b.vy || 0) / 900], boat: ["waves", .5, () => 1, () => 1], float: ["waves", .4, () => 1, () => 1],
    plane: ["plane", .6, loud, (b) => .72 + .4 * loud(b) - clamp(b.vy || 0, -300, 300) / 1500], copter: ["copter", .6, loud, (b) => .5 + .5 * loud(b)], ufo: ["ufo", .4, loud, (b) => .7 + .6 * loud(b)], rocket: ["fire", .7, loud, () => .7], kite: ["cloth", .45, wind, () => 1.05],
    sky: ["crickets", .3, () => 1, () => 1], cloud: ["rain", .55, loud, () => 1], tornado: ["storm", .7, loud, (b) => .8 + .5 * loud(b)], fire: ["fire", .8, loud, () => 1], spin: ["wind", .5, loud, (b) => .75 + .5 * loud(b)] };
  const loopOf = (b) => (b.id in LOOP ? LOOP[b.id] : LOOP[b.way] || null);

  // ---- what a law says the moment it happens
  const HOOF = { horse: 1, cow: .85, camel: .8, sheep: 1.3, giraffe: .85, pig: 1.35 }, STOMP = { elephant: [.45, .9], bear: [.25, 1.2], dragon: [.3, 1.1], lion: [.16, 1.4] }, SOFT = { person: [.5, .9], duck: [.35, 1.35], penguin: [.35, 1.3], turtle: [.3, .75], crocodile: [.4, .75], monkey: [.35, 1.1] };
  const SCALE = [1, 1.122, 1.26, 1.335, 1.498, 1.682, 1.888, 2], MAQSOUM = [0, 1, 3, 4, 6];   // dom tak . tak dom . tak .
  const horn = (b) => ({ truck: "truckhorn .7", bus: "horn .75 .8", tractor: "toyhorn .7 .75", train: "trainwhistle .75 1.1", bike: "bikebell .9" })[b.id] || "horn .75";
  const size = (b) => clamp(240 / max(60, b.P.D), .7, 1.5);   // a small one is higher
  const SAYS = {
    // wheels
    crank: (b, k, s) => { if (!s.ran) { s.ran = 1; one(s, k, b.id === "tractor" || b.id === "truck" ? "rev .5 .7" : "carstart .75", 0); } }, go: (b, k, s) => { if (b.id === "bike") { if (!s.ran) { s.ran = 1; one(s, k, "bikebell .7"); } } else if (b.way === "wheels" && b.id !== "train") again(s, .8, 4500); },
    brake: (b, k, s) => { if (b.id !== "train" && b.id !== "tractor") one(s, k, "skid .3 1.25", 3000); }, horn: (b, k, s) => { again(s, .8, 3500); one(s, k, horn(b), 700); }, hit: (b, k, s, n) => one(s, k, "bonk " + clamp(n / 500, .3, .8).toFixed(2), 250),
    // legs, wings, fins
    step(b, k, s) { const h = HOOF[b.id], t = STOMP[b.id], p = SOFT[b.id]; if (h) one(s, k, "clop .5 " + (h * size(b)).toFixed(2), 60); else if (t) one(s, k, "stomp " + t[0] + " " + t[1], 90); else { const q = p || [.22, 1.2]; one(s, k, "pat " + q[0] + " " + (q[1] * size(b)).toFixed(2), 60); } },
    jump(b, k, s, n) { const d = clamp(n / 700, .25, 1); if (b.way === "jelly") one(s, k, "boing " + (.4 * d).toFixed(2) + " " + (1.15 * size(b)).toFixed(2), 250); else one(s, k, /rabbit|kangaroo|frog/.test(b.id) ? "boingup .4 " + size(b).toFixed(2) : "swish .3 " + size(b).toFixed(2), 200); },
    land(b, k, s, n) { const d = clamp(n / 1100, .12, .8); if (b.way === "wheels") { one(s, k, "thud " + d.toFixed(2) + " 1.1", 220); return; } if (b.way === "jelly") { one(s, k, (b.id === "fruit" || b.id === "mushroom" || b.id === "snowman" ? "splat " : "thud ") + (d * .8).toFixed(2) + " " + (1.1 * size(b)).toFixed(2), 160); return; } one(s, k, "thud " + d.toFixed(2) + " " + size(b).toFixed(2), 160); },
    breath: (b, k, s) => one(s, k, "whoof .7", 1700), tongue: (b, k, s) => { if (b.id === "snake") one(s, k, "snake .35 1.25 700", 3200); }, off: (b, k, s) => one(s, k, "wings .7", 900), stand: (b, k, s) => { if (b.way === "fly") one(s, k, "bird .55", 3000); }, blow: (b, k, s) => { one(s, k, "blow .8 .55", 1500); setTimeout(() => { if (s.b && Z.all.includes(s.b)) one(s, "drop", "splash .5 1.1", 800); }, 900); },
    push: (b, k, s, n) => one(s, k, "bloop " + clamp(.3 * n, .1, .35).toFixed(2) + " .75", 500), splash: (b, k, s, n) => one(s, k, "splash " + clamp(n / 700, .3, .9).toFixed(2), 300),
    // the sky
    lift: (b, k, s) => one(s, k, "swish .3 " + (b.id === "umbrella" ? ".8" : "1.1"), 700), lie: (b, k, s) => { if (b.id === "leaf") one(s, k, "rustle .35 1.2 600", 1500); }, light: (b, k, s) => one(s, k, b.way === "rocket" ? "rocket#0 1" : "match .6", 900), bump: (b, k, s, n) => one(s, k, "bloop " + clamp(n / 400, .15, .4).toFixed(2) + " .8", 400), flash: (b, k, s) => one(s, k, "thunder .8", 2500),
    shoot: (b, k, s) => one(s, k, "slidedown .4 1.3", 1500), bounce: (b, k, s, n) => one(s, k, b.id === "star" ? "glock .5 " + SCALE[(s.i = ((s.i || 0) + 2) % 8)] : "bounce1 " + clamp(n / 900, .12, 1).toFixed(2) + " " + size(b).toFixed(2), 70),
    // the house, the candle, the clock, the letters, a heart
    beat: (b, k, s, n) => one(s, k, "heartbeat .95 " + clamp(.91 * n, .8, 2.2).toFixed(2), 180), tick: (b, k, s, n) => one(s, k, "tick .6 " + (n % 2 ? "1" : ".84"), 300), window: (b, k, s) => one(s, k, "switch .3", 200), out: (b, k, s) => { one(s, k, "blow .8", 900); }, letter: (b, k, s, n) => one(s, k + n, "glock#0 .5 " + SCALE[n % 8] * (n > 7 ? 1.5 : 1), 200),
    party(b, k, s) { again(s, .8, 3500); const q = 1000 / 2.1 / 2; for (let bar = 0; bar < 2; bar++) for (const i of MAQSOUM) hit(s, i === 0 || i === 4 ? "doum .6" : "tek .5", (bar * 8 + i) * q); },
    pen: (b, k, s, n) => { s.hand = now(); one(s, k, "pencil .3 " + (1.02 + .22 * b.r()).toFixed(2) + " " + clamp(n * 1000 + 60, 160, 1400).toFixed(0), 90); },   // (she draws on it: living-pen.js; n = how long that line takes)
    shake: () => {}, fruit: (b, k, s, n) => one(s, k, "bonk " + clamp(n / 700, .2, .7).toFixed(2) + " 1.3", 120),
    // a hand
    wake(b, k, s) { cause(s, 1, 7000); const t = voiceOf(b); if (t[0]) hit(s, t[0], 330); s.next = now() + t[2] * (900 + 500 * b.r()); },
    tap(b, k, s) { cause(s, 1, 7000); const t = voiceOf(b); if (t[1]) one(s, k, t[1], 350); s.next = now() + t[2] * (900 + 500 * b.r()); },
    held(b, k, s) { cause(s, 1, 7000); const t = voiceOf(b); one(s, k, /^(walk|hop|waddle|person|fly|crawl|bugs)$/.test(b.way) && t[1] ? t[1] : "swish .3 1.2", 900); },
    free(b, k, s, n) { cause(s, 1, 6000); if (n > 350) one(s, k, "whoosh#2 " + clamp(n / 1400, .3, .7).toFixed(2) + " 1.2", 400); } };

  // ---- how much of each is heard: whole while somebody has just done something with it, then less and less
  const st = new Map();
  const cause = (s, k, ms) => { if (k >= heed(s) - .01) { s.at = now(); s.k = k; s.ms = ms; } if (k === 1) s.hand = now(); };
  /** something it does by itself: heard whole too, while the last hand isn't long ago (a car goes on driving for half a minute; its engine needn't) */
  const again = (s, k, ms) => { if (now() - s.hand < 9000) cause(s, k, ms); };
  const heed = (s) => { const t = now() - s.at; return t < s.ms ? s.k : s.k * clamp(1 - (t - s.ms) / 3000, 0, 1); };
  /** single sounds live a little longer than what goes on: to a third by 20 s after the last hand */
  const after = (s) => clamp(1.25 - (now() - s.hand) / 16000, .3, 1);
  const many = () => 1 / sqrt(max(1, S.size)), S = st; let lately = [];
  /** a law's sound: not the same one again before `gap` ms, not more than nine a second in all */
  function one(s, key, text, gap) { const t = now(); if (t - (s.said[key] || -1e12) < (gap || 90)) return null; s.said[key] = t; return hit(s, text, 0); }
  function hit(s, text, wait) {
    const f = F(), [id0, k] = text.split(" ")[0].split("#"), q = voice(text); if (!f || !q || f.no("thing")) return null; const t = now(); lately = lately.filter((x) => t - x < 1000); if (lately.length >= 9 || f.live > 10) return null; lately.push(t); T.n++;
    return f.play(id0, { vol: q.v * after(s) * many(), rate: q.r, at: t + (wait || 0), ms: q.ms || undefined, n: k == null ? undefined : +k, fade: q.ms ? .08 : undefined });
  }
  X.ear = (b, k, n) => { const h = SAYS[k]; if (!h) return; const s = st.get(b) || mine(b); h(b, k, s, n || 0); };
  function mine(b) { const s = { b, at: -1e12, k: 0, ms: 0, hand: now(), said: {}, loop: null, next: 0 }; st.set(b, s); if (!timer) timer = setTimeout(look, 100); return s; }

  // ---- ten times a second: the loops follow, a voice now and then
  let timer = 0, spoke = -1e12;
  function look() {
    timer = 0; const f = F(), t = now(), quiet = !f || !!f.no("thing"), all = Z.all;
    for (const [b, s] of st) if (b.gone || !all.includes(b)) { if (s.loop) s.loop.h.stop(350); st.delete(b); }
    if (!st.size) return; const want = [];
    for (const [b, s] of st) {
      if (b.leave && !s.left) { s.left = 1; cause(s, .7, 4000); }
      const l = quiet || b.t < .3 ? null : loopOf(b), m = l ? l[2](b) * heed(s) : 0; if (m > .04) want.push({ s, b, l, m: m * l[1] }); else if (s.loop) { s.loop.h.stop(500); s.loop = null; }
      const w = voiceOf(b); if (!quiet && w[2] && s.next && t > s.next && !b.leave && !b.held && t - spoke > 1300 && t - s.hand < 45000) { s.next = t + w[2] * (900 + 700 * b.r()); spoke = t; const q = w[0] || w[1]; if (q) one(s, "voice", b.id === "tent" ? "owl .5" : b.id === "snowman" ? "giggle .4 1.2" : q, 1500); }
    }
    want.sort((p, q) => q.m - p.m);   // (three that go on and on are enough for one room)
    want.forEach((w, i) => { const { s, b, l } = w; if (i > 2) { if (s.loop) { s.loop.h.stop(400); s.loop = null; } return; } const vol = w.m * many(), r = l[3](b); if (s.loop && s.loop.h.dead) s.loop = null; if (!s.loop) { const h = f.play(l[0], { vol, rate: r, loop: true, fade: .35 }); if (h) { s.loop = { h, id: l[0] }; T.loops++; } } else s.loop.h.set(vol, r); });
    timer = setTimeout(look, 100);
  }
  const T = W.FaridaSfxThings = { VOICE, LOOP, SAYS, n: 0, loops: 0, st, heed, after, look, loopOf, voice };
})(typeof window !== "undefined" ? window : globalThis);
