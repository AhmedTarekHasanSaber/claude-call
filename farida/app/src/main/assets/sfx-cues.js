// Farida build 93: what sounds when, in every move of her face. One line a move, each sound at the moment its picture is there (made and looked at with tests/sfx_shots.js,
// which draws the move at every cue; a sound that hits has its BLOW at that moment, a sneeze its burst: sfx.js begins it that much earlier): «name: ms[-till ms] sound [how loud .1 … 1.2] [how fast .5 … 2]; …». sound = an id of sfx/book.js, #k = its k-th recording only.
// A new move brings its own: M.add("name", "title", { dur, snd: "120 pop .4; 900-2400 rain .6", start, draw }) (moves.js); a move with neither is silent, and the tests say so.
// The shapes of the day (moves-daily.js) are made of a shape and a motion: so are their sounds (VOICE, MOVES below; there the moments are parts of the motion, 0 … 1).
(function (W) {
  "use strict";
  const TEXT = `
  // her heart and her hands (moves.js, moves-heart.js)
  kiss: 90 bloop .4; 1520 kiss 1.1; 1560 swish .4; 2270 pop .5; 2320 twinkle .45
  shyhide: 640 swish .5; 1960 squeak .3 1.2; 2350 giggle .55; 3780 swish .4
  shades: 130 slidedown .35 1.3; 373 tick .9; 600 tick .5; 1100 ding .45 1.2; 1668 snap .7; 2485 snap .7; 3302 snap .7; 3790 swish .4
  kissrain: 250 kiss .8; 580 kiss .75 1.1; 910 kiss .8 .95; 1240 kiss .75 1.15; 1570 kiss .8; 1900 kiss .75 1.1; 2230 kiss .8 1.2; 2800 kiss 1.2 .85; 3440 bloop .5; 3700 twinkle .55
  blowkiss: 100 bloop .35; 1290 kiss 1; 1490 ding .35 1.2; 2030 blow .7 1.2; 2260 whoosh .3; 3700 twinkle .6
  hug: 220 swish .4; 1300 squeaktoy .4 .9; 2420 squeaktoy .4 1; 1420 twinkle .35; 3680 swish .35
  hearthands: 280 swish .35; 1700 twinkle .45; 2310 heartbeat 1; 3110 heartbeat 1
  highfive: 180 whoosh .3; 2200 clap1 1.2; 2230 cymbal .22 1.3; 2420 twinkle .4
  fistbump: 130 swish .35; 860 swish .45; 1560 punch 1; 1800 slideup .4 1.3; 2300 twinkle .4
  thumbsup: 240 boing .55 1.2; 1260 blink .6; 1450 tada .6
  clap: 620 clap1 .9; 1080 clap1 .9; 1540 clap1 .9; 1950 clap1 .9; 2330 clap1 .9; 2680 clap1 .95; 3000 clap1 1; 3060-4150 applause .4
  handshake: 260 swish .35; 1080 clap1 .5 .9; 1290 boing .3 1.4; 1950 boing .3 1.5; 2610 boing .3 1.6; 3300 ding .45
  pat: 300 swish .25; 1050-3750 purr .55; 1100 swipe .5; 2100 swipe .5; 3140 swipe .5; 3700 ding .25
  tickle: 250 swish .4; 900 giggle .9; 2100 laugh .9; 3500 giggle .45
  cheeks: 900 squeak .35; 1200 stretchy .9; 2250 stretchy .5 1.3; 2890 boing 1
  salute: 270 slidedown .3 1.6; 440 thud .7; 1330 swish .5; 1540 snap .7; 1700 fanfare .45; 2810 blink .5
  cryflood: 220 drip .8; 640 drip .7 1.1; 1050 drip .7; 900-3700 stream .5; 2560 duck .9; 3350 duck .6 1.1; 3960 gulp .5; 4100 bubbles .5; 4680 ding .4
  steam: 200 growl .3 1.5; 880 steam .8; 950 kettle .35; 3050 poof .8; 3920 ding .3
  idea: 220 bloop .4; 420 bloop .45 .9; 620 bloop .5 .8; 760 poof .3; 1200-2660 ticktock .6 1.6; 2690 boingup .5; 2960 ding .9 1.2; 3140 twinkle .4
  // dressed up (moves-dress.js)
  moustache: 420 boing .6 1.2; 1110 slideup .35 1.5; 1660 slideup .35 1.7; 2340 squeak .45 1.1; 3360 wings 1 1.1; 4150 swish .4
  princess: 455 ding .8; 1050-2650 harp .55 1.2; 2760 slidedown .55 1.2; 3400 boing .9 1.3; 3750 twinkle .5
  pirate: 421 thud .5; 790 swish .35; 1180 snap .5; 2180 ding .55 1.4; 2450 wings .5 1.2; 3120 parrot 1.1; 3900 parrot .6 1.15; 4180 wings .4 1.3
  wizard: 437 thud .35 1.2; 750 swish .3; 1080-2300 magic .55 1.2; 2270 poof 1; 2500 boingup .7; 3000 tada .6; 3950 giggle .4; 4440 slidedown .3 1.4
  hero: 150 swish .35; 800 stretchy .55; 1350 whoosh 1.1; 1550-4300 wind .35; 1900 fanfare .65 1.2; 4150 slidedown .4; 4400 swish .35
  clown: 160 pop .4; 330 pop .35 1.2; 850 bloop .5; 2130 clownhorn 1.1; 2720 boing .9 1.1; 3400 giggle .65; 4430 pop .35
  robot: 600 metal .8; 1150-2400 machine .4; 1500 beep .55; 1980 beep .55 1.2; 2460 boingup .95; 3270 zipdown .5 .8; 3650 beeps .6; 4480 swish .4
  chef: 405 poof .3; 850-1620 sizzle .4; 1660 slideup .75; 2250 slidedown .4; 2800 splat .8 1.1; 2800 thud .4 1.2; 2850-4300 sizzle .35; 3200 twinkle .4; 3600 giggle .45
  doctor: 421 thud .3 1.4; 620 swish .3; 1270 ding .45 1.3; 1520 bloop .6 .8; 2200 swish .3; 2971 beep .9 1.3; 3071 heartbeat 1.1; 3794 heartbeat 1.1; 4516 heartbeat 1.1
  detective: 425 thud .4 1.2; 600 swish .4; 1020 slideup .65 1.2; 1850 swish .35; 2300 slideup .5 1.45; 2930-4100 tiptoe .6 1.3; 4190 tada .85; 4820 swish .3
  makeup: 250 pop .35; 600 cork .4 1.2; 1350 swipe .55; 1850 swipe .5 1.1; 2350 swipe .55; 2750 twinkle .35; 3520 ding .65 1.3; 4180 kiss 1.1; 4550 twinkle .4 1.2
  cowboy: 437 thud .55; 950 whirr .8; 1700 twinkle .4; 2720 whip .9; 3270 slideup .4 1.3; 3770 ding .9; 4000 twinkle .35
  astronaut: 520 thud .4 1.3; 700 steam .3 1.3; 1200-2000 sonar .3; 1950-4100 rocket .55 1.2; 3650 giggle .4; 4100 twinkle .5; 4800 swish .35
  ghost: 220 whoosh .35 1.2; 900-1900 tiptoe .45 1.3; 1970 ooo 1; 1970 boingup .35; 3050 giggle .9; 4230 slideup .35
  pharaoh: 500-2500 gong .55; 1000-2600 harp .4; 1200 swipe .35; 2580-3820 tabla .9; 3900 snake .35 1.2; 4350 twinkle .4; 4820 swish .3
  sleepcap: 446 poof .3; 600-5100 cricket .25; 1250 sheep .65 1.1; 1700 boing .35 1.4; 2160 thud .3 1.4; 3000-4900 snore .55; 3345 boing .3 1.5; 3900 sheep .35 1.25
  // animals (moves-animals.js)
  cat: 120 pop .4; 700 meow 1.05 1.1; 1500 swish .25 1.5; 2350-3650 purr .6; 2500 swipe .3; 3040 swipe .3 1.1; 3700 meow .7 1.3; 4050 twinkle .35
  bunny: 120 pop .4; 700 squeak .35 1.4; 1640 crunch .9 1.2; 2135 crunch .85 1.3; 2630 crunch .9 1.15; 3130 crunch .85 1.25; 3680 boingup .6 1.2; 4560 mouse .55 1.1
  lion: 120 poof .4; 950 slideup .35 .7; 1750 roar 1.05 1.2; 3400 squeak .3 1.3; 3600 giggle .55
  dog: 120 pop .35; 600 bark 1 1.15; 1350 whoosh .4 1.3; 2300 snap .8 .8; 2320 thud .35 1.3; 2600 bark .85 1.25; 3050-4400 pant .55; 4450 puppy .5
  elephant: 100 pop .4 .8; 1200 stretchy .5 .7; 1650 slideup .35 .7; 2370 elephant 1 1.05; 2460 splash .65; 2600-3900 rain .5 1.2; 4100 drip .45; 4350 giggle .45; 4700 drip .35 1.2
  monkey: 250 monkey .95 1.1; 1180 zipdown .45 .8; 1500 zipdown .45; 2200-3450 chew .55 1.1; 3470 swish .45; 3960 thud .5 1.2; 4200 swipe .4 1.4; 4520 swipe .4 1.5; 4750 squeak .4 1.2
  frog: 120 pop .35; 250 frog .9; 900-2450 fly .45; 2440 zipup .8 .8; 2630 snap .5 1.3; 2780 zipdown .5; 3150 gulp 1; 3950 frog .9 1.1
  chick: 250 thud .6; 510 thud .25 1.3; 900 bonk .25 1.6; 1330 eggcrack .7; 2000 eggcrack .8 1.2; 2390 pop .95; 3300 chick .95; 3960 chick .9 1.15
  fish: 100 pop .35; 480 splash .9 .8; 1100 bubbles .5; 2100 bubbles .4 1.2; 2830 kiss 1; 2980 twinkle .45; 4000 bubbles .35 1.3; 4970 splash .4 1.3
  dino: 350 growl .6 1.4; 1250 stomp .85; 1850 stomp .85 1.05; 2450 stomp .9; 2790 boing .4 1.1; 3200 stomp 1.1 .8; 3230 rocks .35 1.3; 3500 roar .75 1.5
  unicorn: 120 twinkle .35; 1200 glock .5; 1690 zap .4 .7; 2000 harp .8 1.2; 2020 pop .35; 2980 pop .35 1.25; 3300 horse .75 1.4
  butterfly: 150 flutter .8; 900 flutter .7 1.1; 1550 flutter .6 1.2; 2040 ding .45 1.3; 2300 bloop .35 1.2; 3700 flutter .8 1.05; 3950 giggle .55; 4700 twinkle .35
  bee: 110-1700 bee .6; 1760 boing .35 1.5; 2200-3000 bee .85 1.15; 2400 gasp .45 1.2; 3300 slidedown .35 1.2; 3740 clink .75; 3950 giggle .55; 4350-5300 bee .3 1.25
  panda: 120 pop .4; 650 swish .35 .8; 1620 crunch .85 .9; 2070 crunch .8 1; 2520 crunch .85 .85; 2970 crunch .8 .95; 3650 snap .9 .6; 4360 giggle .55
  duck: 200-2500 stream .25; 850 duck .95; 1390 duck .85 1.1; 2100 chick .35 1.2; 3135 splash .35 1.6; 3400 duck .8; 3465 splash .35 1.8; 4070 duck .9 1.1
  turtle: 300 bloop .5 .8; 1000 creak .25 .8; 2050 bonk .5; 2110 swipe .6; 2700 tick .3; 3300 tick .3; 3900 bloop .5 1.1; 4700 giggle .5; 5000 boingup .4
  penguin: 250 snowstep .5; 560 snowstep .5 1.1; 870 snowstep .5; 1180 snowstep .5 1.1; 1490 snowstep .5; 1800 snowstep .5 1.1; 1500 penguin .7; 2480 slidedown .55; 2650-3900 skate .5; 3950 boing .5; 4300 penguin .8 1.1; 4700 flutter .5; 5100 tada .4
  owl: 200-5700 crickets .3; 640 owl .9; 1600-2100 leaves .5; 2120-3400 creak .4 .8; 3730 whoosh .7; 4200 wobble .5; 4830 ding .4 1.3; 5350 flutter .6
  giraffe: 380-1850 slideup .5 .7; 1100-1700 leaves .4; 2150-2600 leaves .6; 2310 snap .5; 2800-4200 chew .7; 4320 slidedown .5; 4560 boing .5; 4980 giggle .5
  kangaroo: 640 boing .7; 1310 boing .7 1.1; 1980 boing .7 1.2; 2510 rustle .5; 3040 pop .7; 3300 squeak .5 1.4; 3900 aww .6; 5050 zip .4; 5350 boing .8 1.1; 5790 thud .4
  rooster: 200-2000 birds .3; 1500 swish .35; 2350 rooster 1; 3000 ding .35 1.3; 3900 rooster .7 1.15; 4400 giggle .5
  cow: 200-1500 clop .4 .8; 400 ringbell .3; 1000 ringbell .3 1.1; 1550-2600 chew .6; 2700 cow 1; 3800 flutter .5; 4750 sneeze .8 .8; 4900 flutter .6 1.2; 5000 giggle .55
  horse: 200-2100 gallop .8; 2600 horse 1; 3050 thud .5; 3500 cheer .3; 4300-5400 gallop .7
  octopus: 300-5600 bubbles .35; 500 splash .5 1.1; 1400 squeak .35 1.5; 1800 squeak .35 1.6; 2200 squeak .35 1.7; 2700 squeak .35 1.8; 3500 swish .7; 3600 yay .5; 5300 bloop .5 .8
  parrot: 200 wings .7; 900 flutter .5; 1350 swish .35 1.3; 2150 swish .35 1.4; 3150 parrot 1; 3600 parrot .8 1.1; 4050 wings .6; 4100 giggle .55 1.3
  kite: 300-2200 wind .35; 900 swish .35; 2550 gust .7; 2700-4000 whoosh .5; 3400 yay .4; 4700 swish .3
  watermelon: 200 swish .35; 1540 crunch .9 1.1; 2380 crunch .9 1.2; 3220 crunch .9; 3700 pop .5 1.4; 3950 pop .5 1.6; 4200 pop .5 1.8; 4900 burp .3 1.4
  starfish: 300-5800 waves .45; 1100 twinkle .35; 1800 squeak .35 1.6; 2900 splash .6; 3000-4000 whoosh .4 .8; 4500 giggle .5; 4700 twinkle .4
  corn: 300-3000 fire .4; 400-2800 sizzle .35; 3100 blow .6; 4000 crunch .8 1.2; 4300 crunch .8 1.3; 4600 crunch .8 1.4; 4900 crunch .8 1.5
  snail: 300-5600 stretchy .25 .6; 2900 boing .35 .7; 3300 giggle .45; 4700 twinkle .35
  camel: 200-2400 stomp .22 .5; 2800 crunch .3; 3300 crunch .3; 4600-6600 stomp .22 .5; 4400 giggle .4
  fireworks: 560 whoosh .35; 1400 pop .5; 1960 whoosh .35; 2800 pop .5; 3220 whoosh .3; 4060 pop .5; 4900 tada .4; 5040 cheer .35
  bubbles: 500 blow .35; 1800 blow .35; 2600 bloop .4; 3300 pop .3; 3900 pop .3; 4500 pop .35; 5000 giggle .4
  crab: 200-1800 tiptoe .5 1.4; 2300 snap .6; 2800 snap .6 1.1; 3300 snap .6; 3800 snap .6 1.1; 4300 bubbles .35; 4900-5800 tiptoe .5 1.4
  balloon: 500 inflate .6; 1200 inflate .6 1.1; 1900 inflate .6 1.2; 2900 balloonrub .4; 3100 whoosh .4 .8; 4900 giggle .45
  dragon: 350 roar .5 1.5; 1250 sniff .6 .8; 1850 poof .6; 2350 aww .4; 3000 sniff .7 .7; 3700-5900 bubbles .7; 3750 blow .5; 4500 pop .3 1.4; 5100 pop .3 1.6; 5250 giggle .5; 5700 pop .3 1.5
  sheep: 120 poof .35; 450 sheep .95; 1107 jingle .25 1.2; 1300-2650 chew .5; 2700 slurp .5 1.7; 3150 swish .35; 3640 pop .6; 3990 sheep .85 1.15; 3990 ding .25 1.6
  // food, bath, weather (moves-food.js)
  pizza: 130 swish .4; 1080 crunch 1 1.1; 1230 stretchy .35 1.4; 1810 crunch 1 1.2; 2540 crunch 1; 2680 stretchy .35 1.6; 3270 crunch 1.1 1.15; 3940-4650 slurp .45 1.2
  icecream: 130 slideup .35 1.2; 1100 swipe .9 .8; 1750 swipe .9 .9; 2400 swipe .9 1; 2790 ice .7 1.2; 3050 chatter .9; 3560 chatter .8 1.1; 4200 ding .5
  juice: 140 swish .35; 560 clink .35 1.2; 960 slurp .9; 2300-2860 slurp .8 1.25; 3180 burp 1 1.15; 4264 pop .8; 4400 giggle .5 1.1
  cake: 190 slideup .35; 871 boing .35 1.5; 2200 blow .9; 2500 poof .3 1.8; 2870 blow .8 1.1; 3250 poof .3 1.6; 3470 popper .9; 3650-5450 cheer .5
  gum: 0-1000 chew .7; 880 inflate .8; 2250 balloonrub .4 1.1; 2800 balloonpop 1.1; 2840 splash .4 1.3; 3450-4450 slurp .45 1.2; 4300 giggle .5 1.1
  chili: 120 swish .35; 1130 crunch 1; 1760 steam .6 1.2; 1960 whoof 1; 2200-3900 fire .65; 3460-4470 pour .7; 3700 steam .7 .9; 4600 ding .4
  popcorn: 918 pop .5; 1620 crunch .4 1.5; 1912 pop .5 1.15; 2614 crunch .4 1.6; 2905 pop .5 1.25; 3564 popper .8; 3600 gasp .9; 4370 bonk .45 1.5; 4500 giggle .7
  toothbrush: 160 twinkle .35 1.2; 570 swish .35; 1040-3280 teeth .9; 1900 bloop .4 1.2; 2600 bloop .4 1.5; 3430 splash .6; 4050 glock .5; 4580 ding .8 1.3
  bath: 531 boing .5 1.3; 920-4250 rain .5 1.2; 1500 bubbles .5; 2180 pop .4 .9; 2500 squeaktoy .8; 3400 squeaktoy .7 1.15; 3800 bloop .45 1.2; 4400 giggle .5
  gift: 453 thud .9; 800 thud .35 1.4; 1340 knock .7 1.4; 2491 cork 1; 2540 magic .6; 2800 slideup .45 1.2; 3420 squeaktoy .6 1.2; 3950 giggle .55
  flower: 200 stretchy .3 .8; 830 pop .35; 1050 pop .35 1.2; 1330 harp .55; 2760 sniff .9; 3150 sniff .8 1.1; 4000 sneeze 1.1; 4000 poof .4; 4600 giggle .5
  snowman: 0-1400 wind .25; 1440 thud .6 .9; 1980 boing .5 1.2; 2530 thud .7 1.1; 2760 pop .4; 3030 boingup .4 1.5; 3300 bonk .5 1.4; 3650 blink .7; 3960 ding .45 1.2; 4200 twinkle .5
  umbrella: 560-2250 rain .7; 760 droop .7; 1880 slideup .4; 2220 poof .7 .9; 2260-4000 rainroof .7; 3830 swish .35 .8; 4050 bird .55; 4200 harp .4 1.2; 4640 zip .4
  lantern: 120 jingle .5 .9; 1390 match .9; 1700 magic .55; 2360 twinkle .6; 2880-4900 tabla .55; 4730 blow .35 1.3; 4920 swish .3
  // toys, sport, circus (moves-play.js)
  rocket: 560 match .5; 620-1300 steam .4; 1300-2300 rocket .9; 2430 boingup .8; 2700-4200 wind .4 1.3; 2760 swish .4; 4050 whoosh .6 1.2; 4615 thud .9; 4640 poof .4
  car: 90-1100 carstart .8; 750-4500 engine .35 1.3; 1150 toyhorn .8; 2250 skid .25 1.2; 2900 boingup .7; 3400 thud .8; 3620 horn .6 1.2; 4420 swish .35
  train: 150-4950 train .5; 850 slideup .25 1.3; 2540-3800 trainwhistle 1; 2750 boing .3 1.4; 3900 giggle .4; 4550-5300 trainwhistle .3 1.2
  goal: 150 slidedown .35; 780 bounce1 .9; 1768 bounce1 .9 1.15; 2000 swish .4; 2600 net 1; 2600 kick .35 .9; 2720-5000 crowd .9; 2800 popper .4; 3253 bounce1 .4 .9; 3593 bounce1 .25 .9
  boxing: 100 swish .35; 1100 punch 1; 1740 punch 1 1.1; 2330 punch 1 .95; 2580 whoosh .3 1.4; 2800 punch 1.05 .8; 2920 twinkle .4; 3300 ringbell .7; 4340 swish .3
  weights: 120 metal .4; 880 stretchy .5 .8; 1360 slideup .5 .6; 2500 drip .35; 3200 slidedown .5; 3630 anvil .8 .7; 3640 stomp .9; 4250 tada .7; 4545 boing .4 1.2
  disco: 100 slidedown .35; 660 switch .5; 900-4850 disco .7; 1080 pop .5; 1450 twinkle .35; 3450 blink .6; 4150-5450 cheer .35; 4750 swish .35
  guitar: 150 swish .35; 700-2150 guitar .9; 2180-3520 guitar .9 1.15; 3530 whoosh .6 1.2; 4134-5100 eguitar 1; 4300-5250 cheer .35
  tabla: 160 swish .35; 650 doum .9; 840 tek .8; 1220 tek .8; 1410 doum .9; 1790 tek .8; 2170 doum .95; 2360 tek .85; 2740 tek .85; 2930 doum .95; 3310 tek .85; 3690 tek .8; 3785 doum .85; 3880 tek .85; 3975 doum .9; 4070 tek .9; 4165 doum .95; 4374 doum 1.1; 4374 tek 1; 4374 cymbal .35 1.2; 4500-5350 cheer .4; 4900 swish .3
  flip: 260 stretchy .5; 1035 boing .8; 1450 whoosh .6 1.2; 2580 thud 1; 2860 tada .7; 3100 boing .3 1.6; 3440 thud .3 1.4
  growbig: 390 inflate .95 .97; 2420 balloonrub .5; 2690 raspberry 1 .85; 3200 raspberry .6 1.5; 3720 squeak .5 1.6; 4080 blink .6; 4592 pop 1.1; 4640 twinkle .5
  jelly: 120 swish .3; 860 bloop .7 .8; 1100 wobble 1; 1420 giggle .6; 2150 swish .3; 2700 bloop .7 .9; 2940 wobble 1 1.15; 3300 laugh .7
  melt: 100 slideup .35; 930 droop .7; 1350-2750 drips .6; 2550 splat .6 .8; 3100-4700 gust .6; 3930 chatter .5; 4000 slideup .8 .7; 4650 tada .6
  vanish: 130 swish .5 .8; 1100 whoosh .7 1.1; 1150-2450 magic .7; 2360 slideup .45 1.2; 3330 slideup .45 1.4; 4290 popper .7; 4380 tada .8; 4900 giggle .6
  swing: 290 slidedown .3; 1220 swing .7 1.2; 2200 twinkle .35; 2300 swing .7 1.1; 2920 giggle .7; 3380 swing .7 1.2; 3950 laugh .6; 4460 swing .5 1.1; 5000 swish .35
  jumprope: 958 swish .6; 1628 swish .6 1.05; 2162 swish .65 1.1; 2620 swish .65 1.15; 3028 swish .7 1.2; 3398 swish .7 1.25; 3741 swish .7 1.3; 4100-5100 twinkle .7 .7; 5150 blink .5; 5220-5780 giggle .55
  // the small effects (fx.js)
  yawn: 100 yawn 1; 2100 blink .35
  stretch: 30 stretchy .55; 660 stretchy .4 1.25; 1350 ding .3 1.2
  look_around: 30 swish .3; 700 swish .3 1.15; 1400 slideup .25 1.4; 2060 blink .35
  wink: 60 blink .5; 500 twinkle .4 1.25
  giggle: 30 giggle 1
  sneeze: 700 sneeze 1.1
  dizzy: 0 wobble .85; 400 twinkle .35; 950 wobble .6 1.15; 2350 slidedown .35 1.2
  surprised: 0 boingup .7 1.3; 250 ding .6 1.3
  love: 0 heartbeat 1; 720 heartbeat .85; 1440 twinkle .45
  confetti: 0 popper 1; 150-2900 cheer .5 1.05; 1200 twinkle .35
  music: 0 tambourine .8; 480 tambourine .7 1.1; 960 tambourine .8; 1440 tambourine .7 1.15; 1920 xylo .6
  rain: 100-4200 rain .65; 3750 drip .4
  sun: 100-3500 birds .55; 700 harp .25
  snow: 0-4400 wind .25; 300 chimes .4
  stars: 0-4000 cricket .3; 600 twinkle .45; 2300 twinkle .35 1.2
  bubble: 150 snore .35 1.15; 2930 pop .5 1.1
  peek: 0 swish .4; 900 swish .35 1.15; 1710 boing .55 1.35
  bounce: 0 bounce1 .8; 380 bounce1 .65 1.15; 760 bounce1 .55 1.3
  shiver: 0-1900 wind .25 1.2; 60 chatter .85; 680 chatter .7 1.1; 1360 chatter .55 1.05
  sweat: 150 droop .5; 1900 drip .5 .9
  sparkle: 30 twinkle .7; 650 glock .3 1.3
  puff: 0-1150 inflate .45 1.25; 900 blow .9; 1190 swish .45 .7; 2700 blink .35
  knock: 600-790 knock 1; 950-1140 knock 1
  byebye: 0 slideup .4 1.3; 534 swish .4; 1068 swish .4 1.15; 1602 swish .4; 2640 slidedown .35 1.3
  welcome: 0 boingup .65 1.25; 450 tada .75; 1150 twinkle .35
  balloons: 100 balloonrub .4; 500 slideup .45 .75; 1900 balloonrub .3 1.25; 3100 squeak .3 1.2
  bubbles: 100 bloop .45; 700 bloop .35 1.3; 3000 pop .55; 3350 pop .5 1.25; 3700 pop .45 1.4
  tongue: 200 raspberry 1; 1500 giggle .55 1.1
  peekaboo: 50 swish .45; 1500 boingup .8 1.15; 2050 giggle .85
  fireworks: 0 firework1 .8; 432 firework1 .55 1.15; 864 firework1 .7 .95; 1296 firework1 .55 1.2; 1728 firework1 .75; 2160 firework1 .6 1.1
  rainbow: 30 harp .7; 1545 twinkle .45
`;
  /** "120 pop .4; 900-2400 rain .6 1.2" -> [[120, "pop", .4, {}], [900, "rain", .6, {to: 2400, rate: 1.2}]] */
  const one = (s) => { const m = /^\s*(\d*\.?\d+)(?:-(\d*\.?\d+))?\s+([a-z0-9]+)(?:#(\d))?(?:\s+(\d*\.?\d+))?(?:\s+(\d*\.?\d+))?\s*$/.exec(s); if (!m) return null; const o = {}; if (m[2]) o.to = +m[2]; if (m[4]) o.n = +m[4]; if (m[6]) o.rate = +m[6]; return [+m[1], m[3], m[5] ? +m[5] : 1, o]; };
  const parse = (t) => String(t || "").split(";").map(one).filter(Boolean);
  const LIST = {}; for (const l of TEXT.split("\n")) { const m = /^\s*([a-z_0-9]+):(.*)$/.exec(l); if (m) LIST[m[1]] = parse(m[2]); }

  // ---- the shapes of the day. A shape's own voice when it is there (its second line: once more near the end)
  const VOICE = {
    star: "twinkle .6", heart: "heartbeat .9", daisy: "bird .4", spiral: "wobble .45 1.2", butterfly: "flutter .8", sun: "birds .45 1 1900", moon: "cricket .4 1 2100", planet: "sonar .3 1.2 1900", cloud: "wind .35 1 1900", snowflake: "chimes .4 1.2 2000",
    petals: "harp .4 1.3", donut: "crunch .5 .9", pizza: "crunch .6", egg: "eggcrack .7", strawberry: "pop .5 1.3", melon: "crunch .65 .85", orange: "slurp .5 1.3", apple: "crunch .8 1.1", lollipop: "slurp .5 1.4", cupcake: "twinkle .5 1.2", candy: "paper .5 1.3",
    cookie: "crunch .7 1.2", button: "snap .5", clock: "ticktock .6 1 1900|alarm .3 1 800", diamond: "ding .6 1.4", football: "kick .8", fish: "bubbles .6", balloon: "balloonrub .4 1.2", cat: "meow .9 1.1|meow .6 1.25", robot: "beeps .7|beep .5 1.2",
    marble: "clink .5 1.3", frog: "frog .9|frog .6 1.15", chick: "chick .9|chick .7 1.1", panda: "crunch .6 .9", pinwheel: "whoosh .35 1.4", gift: "paper .6", lantern: "jingle .5", bee: "bee .55 1 1500|bee .4 1.2 700", ladybug: "flutter .6 1.3",
    bunny: "squeak .5 1.4|squeak .4 1.6", lion: "roar .7 1.25", monkey: "monkey .9 1.1", penguin: "penguin .7|penguin .5 1.15", bear: "growl .5 1.4", unicorn: "horse .55 1.4", octopus: "bubbles .6 .8", icecream: "ice .5 1.3", burger: "crunch .7 .9", cherry: "pop .5 1.4",
    mushroom: "boing .4 1.4", kite: "cloth .4 1.1 2000", snowman: "snowstep .6 1.2 900", shell: "waves .5 1 2600" };
  // what they do, at its own moments (m = 0 … 1 of the motion)
  const MOVES = {
    turn: ".08 whoosh .45 1.1; .34 whoosh .4 1.25; .61 wobble .45; .64 twinkle .4", hop: ".01 bounce1 .6 1.2; .15 bounce1 .6 1.05; .29 bounce1 .6 1.25; .43 bounce1 .6 1.1; .57 boingup .55 1.1; .775 thud .45 1.2; .78 boingup .5 1.25; .975 thud .45 1.3",
    swap: ".03 whoosh .4 1.2; .37 whoosh .4 1.35; .66 whoosh .45; .97 ding .4 1.2", grow: ".01 slideup .45; .21 slideup .45 1.15; .43 slideup .45 1.05; .69 boingup .7; .92 pop .35", jelly: ".02 wobble .9; .3 wobble .9 1.12; .38 giggle .5; .6 wobble 1 .95; .7 giggle .55 1.1",
    roll: ".1 slidedown .5 .9; .5 slideup .5; .82 boing .5 1.2", rain: ".03 slidedown .35 1.3; .22 bonk .5 1.4; .37 bonk .5 1.55; .53 bonk .5 1.3; .68 bonk .5 1.6; .76 giggle .5", juggle: ".12 swish .4; .24 swish .4 1.15; .36 swish .4; .48 swish .4 1.2; .6 swish .4 1.05; .72 swish .4 1.25; .88 tada .6",
    pop: ".02 stretchy .6; .25 balloonpop .8; .33 pop .5; .38 stretchy .6 1.12; .61 balloonpop .8 1.1; .69 pop .5 1.2; .76 giggle .55", dance: "0-1 disco .55 .98; .45 whoosh .35 1.2; .92 cymbal .3 1.2", chase: ".1-.86 runsteps .5 1.3; .3 giggle .5; .66 giggle .5 1.15",
    hide: ".1 slidedown .5 1.3; .23 squeak .35 1.3; .38 swish .35; .47 squeak .35 1.1; .64 swish .35 1.1; .74 boingup .7; .78 twinkle .45", many: ".1 pop .45; .13 pop .45 1.1; .16 pop .45 1.2; .19 pop .45 1.3; .22 pop .45 1.42; .3 giggle .5; .85 slidedown .4 1.3",
    swing: ".06 swing .55 1.2; .36 swing .55 1.15; .5 giggle .5; .68 swing .55 1.25", fly: ".03-.92 wind .25 1.1; .04 wings .5 1.2; .33 wings .45 1.3; .62 wings .45 1.2", sneeze: ".05 sniff .6; .4 sneeze 1.1; .42 poof .3; .72 giggle .45",
    bump: ".02 slideup .35 1.2; .212 bonk 1; .23 twinkle .35; .6 kiss .7; .68 heartbeat .6", colours: ".08 glock#0 .55; .255 glock#0 .55 1.122; .43 glock#0 .55 1.26; .605 glock#0 .55 1.335; .78 glock#0 .6 1.5",
    yoyo: ".08 zipdown .35; .22 zipup .35; .36 zipdown .35 1.1; .5 zipup .35 1.1; .64 zipdown .35 1.2; .78 zipup .35 1.2; .56 giggle .4", bubble: ".01 blow .45 1.2; .1 bloop .6; .3 bubbles .25; .8 pop .8; .86 pop .8 1.2; .92 boing .35 1.4", chute: ".08 whoosh .7; .17 poof .5; .2 poof .45 1.15; .25-.76 wind .25; .77 thud .5 1.3; .84 thud .5 1.4; .87 tada .4" };
  function daily(mix, dur) {
    const v = String(VOICE[mix.shape] || "twinkle .5").split("|").map((s) => s.split(" ")), l = [[150, "pop", .4, {}]], from = 740, len = dur - 1380;
    v.forEach((s, i) => { const at = i ? from + len * .95 : 330; l.push([Math.round(at), s[0], +s[1] || .6, Object.assign({ rate: +s[2] || 1 }, s[3] ? { to: Math.round(at + +s[3]) } : {})]); });
    for (const [m, id, vol, o] of parse(MOVES[mix.motion])) l.push([Math.round(from + m * len), id, vol, Object.assign({}, o, o.to ? { to: Math.round(from + o.to * len) } : {})]);
    l.push([dur - 340, "swish", .3, {}]); return l.sort((a, b) => a[0] - b[0]);
  }
  /** the sounds of this move: [[ms, id, how loud, {to, rate, n}], …], or null */
  function of(name, o) { const d = o && o.def; if (LIST[name]) return LIST[name]; if (d && d.snd) return (d.sndL = d.sndL || parse(d.snd)); return d && d.mix && MOVES[d.mix.motion] ? daily(d.mix, d.dur) : null; }
  W.FaridaSfxCues = { of, parse, daily, LIST, VOICE, MOVES };
})(typeof window === "undefined" ? globalThis : window);
