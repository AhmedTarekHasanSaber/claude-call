// Page 50 (he said Dec 31: «ضيفلها مشاعر اكتر في صوتها ووشها … تضيق عنيها وتتهز وهي بتضحك، او عنيها تحمر وتنور وتطلع دخان لما تزعل، او عنيها تتقفل نص قفله وتنزل لتحت
// لما تزهق وتنفخ، وحاجات كده اكتر»): her feelings, like emoji come alive. Her own two eyes do it, where they are; a little around them, two or three seconds, then her face again.
// Which one: what SHE says (it comes as that word is heard, so it goes with her voice), else what he said to her. Two in one answer at most, 9 s apart, the same one not again for a
// while. The sounds are of her own book and none of them is a voice (her voice does its own laughing and sighing: voice-tablet.js). talk.js asks here; the moves of moves-*.js are what
// somebody asks for by name, and win over these.
(function (W) {
  "use strict";
  const M = W.FaridaMoves; if (!M) return;
  const k = M.k, ctx = k.ctx, C = k.C, sin = Math.sin, cos = Math.cos, seg = k.seg, show = (t, a, b, c, d) => k.ease(seg(t, a, b)) * (1 - k.inOut(seg(t, c, d)));
  const RED = [255, 64, 56], PINKY = [255, 130, 180];
  const add = (n, title, def) => { M.add("f_" + n, title, def); const i = M.names.indexOf("f_" + n); if (i >= 0) M.names.splice(i, 1); };   // (never one of the moves she picks from by herself)
  const puff = (x, y, w, a, c) => { k.cloud(x, y + w * .06, w, k.rgb(k.mix(c || "236,242,252", C.blue, .35), a)); k.cloud(x, y, w * .93, k.rgb(c || "236,242,252", a)); };
  const mouth = (f, w, h, a) => { if (w < .2 || h < .2) return; k.oval(f.mx, f.my, w, h); k.fill(k.rgb("16,60,66", a)); k.line(k.rgb(k.her(), a), k.u * 1.2); };

  // laugh: her eyes narrow to two happy arches and her whole face shakes with it, in two waves; a laughing mouth, a tear of laughter
  add("laugh", "بتضحك", { dur: 2700, start(o, k) { k.pose({ happy: 1, h: .74, w: 1.12, y: -.03 }, 2450); },
    draw(o, t, ms, k) { const u = k.u, w = show(t, 0, .1, .4, .52) + show(t, .48, .56, .8, .97), m = ms / 1000; k.body({ y: -.016 * Math.abs(sin(m * 21)) * w, rot: sin(m * 21) * .028 * w, sy: 1 - .035 * w * Math.abs(sin(m * 21)), oy: 1 });
      const f = k.f, g = show(t, .02, .1, .84, .96); if (g > .02) { const a = u * 11 * g, h = u * (6 + 3 * Math.abs(sin(m * 21)) * w) * g; ctx.beginPath(); ctx.moveTo(f.mx - a, f.my); ctx.quadraticCurveTo(f.mx, f.my + h * .25, f.mx + a, f.my); ctx.quadraticCurveTo(f.mx, f.my + h * 2.3, f.mx - a, f.my); ctx.closePath(); k.fill(k.rgb("16,60,66")); k.line(k.rgb(k.her()), u * 1.3); }
      const d = seg(t, .3, .72); if (d > 0 && d < 1) k.drop(f.R.x + f.a * (1.05 + .5 * d), f.R.y - f.b * .2 + u * 26 * d * d, u * 3 * k.bump(Math.min(1, d + .15)), k.rgb(C.sky), -.5); } });

  // angry: red and glowing, brows down, shaking; smoke curls up from both sides of her head and one short jet at the end
  add("angry", "زعلانة وبتطلّع دخان", { dur: 3300, snd: "250-1500 steam .5; 1750 poof .35", start(o, k) { k.pose({ lid: .5, tilt: .82, bot: .2, h: .88, w: 1.06, bright: 1.25 }, 2650, RED); o.on(2650, () => k.pose({ lid: .3, tilt: .3, h: .94 }, 550, RED)); },
    draw(o, t, ms, k) { const u = k.u, hot = show(t, .02, .16, .7, .92), m = ms / 1000; k.body({ x: sin(m * 58) * .006 * hot, rot: sin(m * 43) * .009 * hot }); const f = k.f;
      if (hot > .02) { k.glow(f.L.x, f.L.y, f.a * 2.3, C.red, .3 * hot * (.85 + .15 * sin(m * 9))); k.glow(f.R.x, f.R.y, f.a * 2.3, C.red, .3 * hot * (.85 + .15 * sin(m * 9))); }
      for (const e of [f.L, f.R]) for (let i = 0; i < 7; i++) { const b = 180 + i * 270 + (e.side > 0 ? 120 : 0), q = seg(ms, b, b + 1050); if (q <= 0 || q >= 1) continue; const g = k.ease(q);
        puff(e.x + e.side * (e.a * .85 + g * u * 11) + sin(q * 5 + i) * u * 2, e.y - e.b * 1.02 - g * u * 24, u * (5 + 15 * g), .9 * (1 - seg(q, .5, 1)), "214,206,214"); }
      const z = show(t, .1, .2, .74, .88); if (z > .03) { const w = u * 9 * z; ctx.beginPath(); for (let i = 0; i <= 6; i++) ctx.lineTo(f.mx - w + i * w / 3, f.my + (i % 2 ? -1 : 1) * u * 1.3 * z); k.line(k.rgb(C.red), u * 1.6 * z); } } });

  // bored: her eyes half close and sink, look aside … she fills up, and a long puff goes out of her
  add("bored", "زهقانة وبتنفخ", { dur: 3700, snd: "2050 blow .6 .8", start(o, k) { k.pose({ lid: .5, bot: .04, y: .12, h: .92, bright: .86 }, 3500); k.look(0, .35, 900); o.on(850, () => k.look(-.6, .3, 850)); o.on(1700, () => k.look(0, .3, 1700)); },
    draw(o, t, ms, k) { const u = k.u, sink = show(t, 0, .24, .9, 1), full = show(t, .4, .54, .56, .64), go = show(t, .56, .6, .78, .86); k.body({ y: .035 * sink - .03 * full, sx: 1 + .035 * full - .02 * go, sy: 1 + .02 * full - .03 * go, oy: 1 }); const f = k.f;
      if (full > .03) for (const d of [-1, 1]) k.glow(f.mx + d * u * 9, f.my, u * 7 * full, k.her(), .5 * full);
      mouth(f, u * (1.4 + 2.2 * go), u * (1 + 2.4 * go), show(t, .36, .42, .84, .92));
      for (let i = 0; i < 6; i++) { const q = seg(t, .57 + i * .035, .8 + i * .035); if (q <= 0 || q >= 1) continue; const g = k.ease(q); puff(f.mx + u * (5 + (34 + i * 3) * g), f.my + u * ((i % 2 ? 2 : -2) * g - 15 * q * q), u * (3 + 15 * g), .85 * (1 - seg(q, .5, 1))); } } });

  // surprised: she jumps, eyes wide and round, a small O, short lines round her
  add("surprise", "متفاجئة", { dur: 2300, snd: "60 boingup .35", start(o, k) { k.look(0, 0, 1500); k.pose({ w: 1.16, h: 1.26, sq: .22, y: -.05, bright: 1.15 }, 1650); o.on(1650, () => { k.blink(); k.mood("happy", 600); }); },
    draw(o, t, ms, k) { const u = k.u, up = k.bump(seg(t, 0, .2)); k.body({ y: -.06 * up, sy: 1 + .06 * up, sx: 1 - .03 * up }); const f = k.f, l = show(t, .05, .14, .3, .46); mouth(f, u * 3.6 * show(t, .04, .12, .62, .72), u * 4.6 * show(t, .04, .12, .62, .72), 1);
      if (l > .02) for (const e of [f.L, f.R]) for (let i = -1; i <= 1; i++) { const a = (e.side < 0 ? Math.PI : 0) + e.side * (-.62 + i * .36), r = f.a * 1.55 + u * 5 * seg(t, .05, .4); ctx.beginPath(); ctx.moveTo(e.x + cos(a) * r, e.y + sin(a) * r); ctx.lineTo(e.x + cos(a) * (r + u * 6 * l), e.y + sin(a) * (r + u * 6 * l)); k.line(k.rgb(C.gold, l), u * 1.2); } } });

  // shy: pink cheeks, eyes down and aside, a small sway, a peek up at him
  add("shy", "مكسوفة", { dur: 3300, start(o, k) { k.pose({ happy: .6, lid: .18, h: .8, w: .94, y: .07 }, 3100); k.look(.6, .55, 1500); o.on(1550, () => k.look(-.05, -.12, 650)); o.on(2200, () => k.look(-.5, .5, 1000)); },
    draw(o, t, ms, k) { const s = show(t, 0, .14, .86, 1); k.body({ rot: sin(ms / 330) * .03 * s, y: .012 * s }); k.blush(1.15 * s); k.smile(k.u * 10 * s, .45, k.mix(k.her(), C.pink, .4), k.u * 1.1 * s); } });

  // sleepy: the lids fall, spring up, fall again; a yawn, a z or two
  add("sleepy", "نعسانة", { dur: 3900, start(o, k) { k.pose({ lid: .66, y: .07, bright: .8 }, 1050); o.on(1050, () => k.pose({ lid: .22, h: 1.02 }, 420)); o.on(1470, () => k.mood("yawn", 1150)); o.on(2620, () => k.pose({ lid: .74, y: .1, bright: .74 }, 1200)); },
    draw(o, t, ms, k) { const u = k.u, y = show(t, .37, .47, .6, .7), nod = show(t, .7, .82, .9, 1); k.body({ y: .02 * nod - .012 * y, rot: .035 * nod }); const f = k.f; mouth(f, u * (1 + 4 * y), u * (.8 + 6 * y), Math.min(1, y * 3));
      for (let i = 0; i < 2; i++) { const q = seg(t, .66 + i * .1, .9 + i * .08); if (q > 0 && q < 1) k.at(f.R.x + f.a * 1.2 + u * 8 * q, f.R.y - f.b * (.7 + .8 * q), .15, 1, () => k.say("z", 0, 0, u * (6 + 4 * q), k.her(), k.bump(q))); } } });

  // love: her eyes turn to hearts, beat twice, small hearts rise
  add("love", "بتحب", { dur: 2900, snd: "500 heartbeat .6; 1300 heartbeat .6", start(o, k) { k.mood("love", 2650); },
    draw(o, t, ms, k) { const u = k.u, b = k.bump(seg(t, .16, .28)) + k.bump(seg(t, .44, .56)); k.body({ s: 1 + .05 * b }); k.blush(show(t, .05, .2, .8, 1)); const f = k.f;
      for (let i = 0; i < 6; i++) { const q = seg(t, .1 + i * .07, .56 + i * .075), e = i % 2 ? f.R : f.L; if (q > 0 && q < 1) k.heart(e.x + e.side * f.a * (1.15 + .12 * i) + sin(q * 6 + i) * u * 2, e.y - u * 32 * k.ease(q), u * (2.4 + i % 3) * k.bump(Math.min(1, q + .2)), k.rgb(i % 3 ? C.pink : C.rose, 1 - seg(q, .6, 1))); } } });

  // proud: chin up, eyes half shut and pleased, she grows a little, a glint
  add("proud", "فخورة", { dur: 2900, snd: "900 ding .3 1.3", start(o, k) { k.pose({ happy: .55, lid: .26, h: .86, w: 1.06, y: -.07, bright: 1.1 }, 2700); k.look(0, -.3, 2000); },
    draw(o, t, ms, k) { const u = k.u, s = show(t, 0, .22, .84, 1); k.body({ y: -.03 * s, s: 1 + .045 * s, rot: -.02 * s, oy: 1 }); const f = k.f; k.smile(u * 15 * s, .55, null, u * 1.4 * s);
      for (const [x, y, a, z] of [[1.35, -.95, .3, 7], [-1.4, -.7, .42, 4.5], [1.6, -.1, .52, 3.6]]) { const q = seg(t, a, a + .24), e = x > 0 ? f.R : f.L; if (q > 0 && q < 1) k.spark(e.x + x * f.a, e.y + y * f.b, u * z * k.bump(q), k.rgb(C.gold)); } } });

  // sad: her eyes slope and shine, one big tear gathers, runs and falls
  add("sad", "زعلانة", { dur: 3600, snd: "2150 drip .4", start(o, k) { k.pose({ lid: .28, tilt: -.6, bend: .2, h: .88, y: .08, bright: .84 }, 3400, [110, 160, 255]); k.look(0, .4, 2600); },
    draw(o, t, ms, k) { const u = k.u, s = show(t, 0, .2, .86, 1); k.body({ y: .022 * s, rot: .018 * s, s: 1 - .02 * s }); const f = k.f, e = f.L, q = seg(t, .26, .74), g = seg(t, .16, .3); k.smile(u * 9 * s, -.45, null, u * 1.2 * s);
      if (g > 0 && q < 1) k.drop(e.x - e.a * .35, e.y + e.b * .86 + u * 30 * q * q, u * 4.2 * k.back(g), k.ball(e.x - e.a * .35, e.y + e.b * .86 + u * 30 * q * q, u * 5, C.sky)); } });

  // thinking: eyes up and aside, one narrower, three dots that light in turn
  add("think", "بتفكر", { dur: 2900, start(o, k) { k.pose({ L: { lid: .24, h: .88 }, R: { lid: .02, h: 1.06, y: -.04 } }, 2700); k.look(.6, -.6, 1500); o.on(1500, () => k.look(-.45, -.55, 1150)); },
    draw(o, t, ms, k) { const u = k.u, s = show(t, .04, .16, .86, 1); k.body({ rot: .025 * s * sin(ms / 900) }); const f = k.f; for (let i = 0; i < 3; i++) { const b = .5 + .5 * sin(ms / 190 - i * 1.1); k.oval(f.hx + (1 - i) * u * 6, f.hy - u * 5 - b * u * 1.6, u * 1.7 * s); k.fill(k.rgb(k.her(), s * (.35 + .65 * b))); } } });

  // mischief: one eye narrow, a look to the side and back, a crooked smile, a brow that hops
  add("mischief", "بتدبر مقلب", { dur: 3000, start(o, k) { k.pose({ L: { lid: .44, tilt: .2, bot: .2 }, R: { lid: .14, tilt: .12, h: .98, bot: .12 } }, 2800); k.look(.65, .05, 1000); o.on(1000, () => k.look(-.65, .05, 800)); o.on(1800, () => k.look(0, 0, 1000)); },
    draw(o, t, ms, k) { const u = k.u, s = show(t, .06, .2, .86, 1), hop = k.bump(seg(t, .64, .72)) + k.bump(seg(t, .74, .82)); k.body({ rot: .035 * s }); const f = k.f;
      k.curve(f.mx - u * 7 * s, f.my + u * .6, f.mx + u * 3, f.my + u * 5.5 * s, f.mx + u * 11 * s, f.my - u * 3.4 * s); k.line(k.rgb(k.her(), s), u * 1.3);
      const y = f.R.y - f.b * 1.16 - u * 3.4 * hop; k.curve(f.R.x - f.a * .7, y + u * 1.4, f.R.x, y - u * 2.4, f.R.x + f.a * .75, y); k.line(k.rgb(k.her(), .9 * s), u * 1.7); } });

  // scared: small eyes, trembling, drops of sweat, a wavy mouth
  add("scared", "خايفة", { dur: 2800, start(o, k) { k.pose({ w: .78, h: 1.08, sq: .28, bot: .1, x: .1 }, 2300); o.on(400, () => k.look(-.5, 0, 500)); o.on(950, () => k.look(.5, 0, 500)); o.on(2300, () => k.pose({ happy: .3, lid: .1 }, 500)); },
    draw(o, t, ms, k) { const u = k.u, s = show(t, 0, .1, .78, .95), m = ms / 1000; k.body({ x: sin(m * 70) * .0045 * s, y: .014 * s, s: 1 - .05 * s }); const f = k.f, w = u * 8 * s; ctx.beginPath(); for (let i = 0; i <= 12; i++) ctx.lineTo(f.mx - w + i * w / 6, f.my + sin(i * 1.4 + m * 16) * u * 1.1 * s); k.line(k.rgb(k.her(), s), u * 1.2);
      for (const [e, a] of [[f.L, .2], [f.R, .42]]) { const q = seg(t, a, a + .36); if (q > 0 && q < 1) k.drop(e.x + e.side * f.a * 1.4, e.y - f.b * .8 + u * 15 * q, u * 2.7 * k.bump(Math.min(1, q + .2)), k.rgb(C.sky)); } } });

  // excited: two hops, bright happy eyes, sparks thrown up
  add("excited", "متحمسة", { dur: 2600, snd: "150 boing .3 1.4; 760 boing .3 1.6; 900 twinkle .35", start(o, k) { k.pose({ happy: .9, h: 1.08, w: 1.1, y: -.05, bright: 1.15 }, 2400); },
    draw(o, t, ms, k) { const u = k.u, h = k.bump(seg(t, .04, .26)) + k.bump(seg(t, .28, .5)) + .5 * k.bump(seg(t, .52, .66)), l = k.bump(seg(t, .24, .3)) + k.bump(seg(t, .48, .54)); k.body({ y: -.065 * h, sy: 1 + .04 * h - .06 * l, sx: 1 - .02 * h + .05 * l, oy: 1 }); const f = k.f; k.smile(u * 16 * show(t, .02, .12, .84, .98), .7, null, u * 1.4 * show(t, .02, .12, .84, .98));
      for (let i = 0; i < 9; i++) { const q = seg(t, .08 + i % 3 * .13, .6 + i % 3 * .15), a = -Math.PI / 2 + (i - 4) * .3; if (q > 0 && q < 1) k.star(f.x + cos(a) * u * (26 + 34 * k.ease(q)), f.y + sin(a) * u * (18 + 26 * k.ease(q)) + u * 14 * q * q, u * 2.6 * k.bump(Math.min(1, q + .15)), k.rgb([C.gold, C.pink, C.mint][i % 3]), q * 3); } } });

  // ---- which feeling. Her words first: «مش زعلانة» is none; the last one she says wins
  const w = (l) => new RegExp(" (?:و|ف|ب)?(?:" + l + ") ", "g");
  const HERS = [["laugh", w("ه{3,}\\S*|ها(?:ها)+\\S*|هههه\\S*|ضحكتني|ضحكتيني|ضحكتوني|هموت من الضحك|بموت من الضحك|فطستني|مش قادره من الضحك")], ["angry", w("زعلت منك|زعلانه منك|زعلانه منكم|متعصبه|اتعصبت|متنرفزه|اتنرفزت|عصبتني|عصبتيني|نرفزتني|كده عيب|عيب كده")],
    ["bored", w("زهقت|زهقانه|زهقتني|زهقتيني|مليت|او+ف|يا ملل")], ["surprise", w("مش معقول|معقوله|يا خبر\\S*|يا نهار\\S*|يا لهوي|واو+|ياه+|مش مصدقه|اتفاجئت|اتفاجات|فاجئتني|فاجئتيني|يا سلام ده بجد")],
    ["shy", w("كسفتني|كسفتيني|كسفتوني|اتكسفت|مكسوفه|بتكسف|احرجتني|احرجتيني|خجلتني|ده من ذوقك|انت اللي قمر|انتي اللي قمر")], ["sleepy", w("نعسانه|نعست|عايزه انام|عنيا بتقفل|عيني بتقفل|تصبح علي خير|تصبحي علي خير|تصبحوا علي خير")],
    ["love", w("بحبك|بحبكم|بحبكو|بحبكوا|بموت فيك|بموت فيكي|وحشتني|وحشتيني|وحشتوني")], ["proud", w("فخوره|برافو|شطوره|احسنت|عفارم|عاش يا بطل|عاش يا بطله|يا بطل|يا بطله")],
    ["sad", w("للاسف الشديد|زعلانه عليك|زعلانه عليكي|زعلت عليك|زعلت عليكي|زعلت عشانك|حزينه|يا خساره|قلبي معاك|قلبي معاكي|الف سلامه|البقاء لله|الله يرحمه|الله يرحمها|ربنا يرحمه|ربنا يرحمها")],
    ["think", w("خليني افكر|سيبني افكر|سيبيني افكر|ثانيه افكر|بفكر|سؤال صعب|ام{3,}")], ["mischief", w("هقولك سر|هقولكم سر|سر بيني وبينك|بيني وبينك|مقلب|اوعي تقول لحد|بهزر|بهزر معاك|بهزر معاكي")],
    ["scared", w("خضتني|خضيتني|خضتيني|رعبتني|رعبتيني|خوفتني|خوفتيني|انا خايفه|اترعبت")], ["excited", w("مبروك|الف مبروك|متحمسه|هيه+|يا سلام عليك|يا سلام عليكي|خبر يجنن|خبر جميل")]];
  const HIS = [["angry", w("(?:انت|انتي) (?:غبيه|وحشه|رخمه|بارده|زباله|حماره|فاشله|هبله)|يا (?:غبيه|وحشه|رخمه|حماره|هبله|فاشله)|مش بحبك|بكرهك")], ["laugh", w("ه{3,}\\S*|ها(?:ها)+\\S*|هموت من الضحك|بموت من الضحك")],
    ["sad", w("مات|ماتت|اتوفي|اتوفت|توفي|توفت|زعلان اوي|زعلانه اوي|مخنوق|مخنوقه|متضايق|متضايقه")], ["excited", w("نجحت|كسبت|كسبنا|اترقيت|طلعت الاول|طلعت الاولي")], ["shy", w("(?:انت|انتي) (?:جميله|حلوه|قمر|عسل|سكر|شاطره|ذكيه|لذيذه)|ربنا يخليكي|بموت فيكي")],
    ["scared", w("عفريت|عفاريت|بوو+")], ["surprise", w("مش هتصدقي|خمني حصل ايه|عندي ليكي مفاجاه|عندي مفاجاه")]];
  const NO = / (?:مش|مو|ما|لا|بلاش|متبقيش|ماتبقيش|عمري ما|ليه|لو|كلمه|يعني ايه) (?:\S+ )?$/;
  const flat = (t) => (W.FaridaLooks ? W.FaridaLooks.flat(t) : " " + String(t || "") + " ");
  function find(l, t) { let at = -1, got = "", end = 0; for (const [n, re] of l) { re.lastIndex = 0; let m; while ((m = re.exec(t))) { if (!NO.test(t.slice(0, m.index + 1)) && m.index > at) { at = m.index; got = n; end = m.index + m[0].length; } re.lastIndex = m.index + 1; } } return got ? { n: got, end } : null; }
  const GAP = 9000, AGAIN = { laugh: 20000, think: 60000 }, S = { at: 0, last: {}, n: 0, by: {} }; let clock = () => Date.now();
  const X = W.FaridaFeel = { S, NAMES: HERS.map((x) => x[0]).slice(), GAP, set clock(f) { clock = f; },
    /** her words so far → the feeling in them, and how far it was found (so the next words are looked at from there) */
    hers: (t) => find(HERS, flat(t)), his: (t) => find(HIS, flat(t)),
    may(n) { const now = clock(); return now - S.at >= GAP && now - (S.last[n] || 0) >= (AGAIN[n] || 45000); },
    /** now, if she may: only on her full face, never over a move that plays */
    play(n, why) { if (!X.may(n) || !W.Fx || !W.Fx.play("f_" + n, { tool: true, why: why || "feel" })) return false; S.at = S.last[n] = clock(); S.n++; S.by[n] = (S.by[n] || 0) + 1; return true; },
    reset() { S.at = 0; S.last = {}; } };
})(typeof window === "undefined" ? globalThis : window);
