# Who is speaking, told from the voice: what was chosen and what it can do

Measured on 24 Dec 2026 on open recordings, on a busy 2.1 GHz Xeon. Not yet measured: the real tablet, the real room, the real family.

## In short

- **Model: ReDimNet2-B3** (Palabra.ai, MIT licence, taught with VoxBlink2 + VoxCeleb2 + CN-Celeb2), 18.3 MB. Of 16 models tried it is the best one that is quick enough, in every group of
  people: 8 to 30 % fewer mistakes than the next one, the most on children far from a real microphone.
- **Children of about the same age are the hard case, grown-ups are easy.** In made-up families of 4-6 people, 10 sentences known of each, one turn of 3 s:
  children: the first guess is right 97 of 100 times; it says «sure» 78 times and is then wrong about once in 1500; grown-ups: 99.7 and 96, never wrong.
- **A child who says he is another child of the house** is told who he really is 87 of 100 times after one turn of 3 s, 92 after two turns of 2 s. One who tells the
  truth is doubted about 2 times in 1000. Two children who sound alike (our stand-in for brothers and sisters): 67 and 71 of 100, doubted 2 in 1000 or less.
- **What it can't do alone:** a visiting child is called by a name of the house for sure 7 times in 100 (3 s), and "maybe" 38 more. The face must have a say.
- One turn of 3 s takes about 100-130 ms on two threads here, 135-170 ms on one; 1 s about 45 ms, 5 s (the longest it looks at) about 175 ms on two. With this machine busy with other work it was up to twice that (3 s: 200-255 ms). About 55 MB more memory between turns, 120 MB at the highest.

## Files

| file | what |
|---|---|
| `voiceprint.py` | everything: sound -> voice -> who. Needs numpy + onnxruntime only (tests passed with 1.17.3, 1.20.1 and 1.32.0) |
| `voiceprint.onnx` | the network, 18,311,819 bytes, sha256 `e5761326e069c6e544e5b9a98d4c379f680b4438c89cd3f8a53f4e47e3fd1a17`; voiceprint.py refuses any other file |
| `test_voiceprint.py` | 15 tests, ~10 s, with made-up voices only (no real person's sound) |
| `LICENSE.voiceprint-model.txt` | the model's MIT licence, what was changed in it, and the open recordings its last step was learnt from: keep it beside the .onnx |

`python3 voiceprint.py` prints the time and memory on the machine it runs on.

## Which model

Error (EER, %: the point where "takes a stranger for him" and "doesn't know him" are equally frequent; lower is better).
48 Icelandic children of 5-12 against each other, clean and after room + noise + the tablet's own sound chain; "all" = mean over 1-10 sentences and 1-5 s.

| model | MB | 3 s, one thread | clean: all | tablet: all | tablet: 3 sentences / 3 s | tablet: 10 / 3 s | licence |
|---|---|---|---|---|---|---|---|
| **ReDimNet2-B3 vb2+vox2+cnc2** | 18 | 138 ms | **12.6** | **20.5** | 19.2 | 16.6 | MIT |
| ReDimNet2-B6 vb2+vox2+cnc2 (too slow here) | 50 | 505 ms | - | 18.0 | 15.7 | 13.2 | MIT |
| ReDimNet2-B3 vox2 only | 18 | 138 ms | - | 25.5 | 23.8 | 18.8 | MIT |
| 3D-Speaker ERes2Net-base 200k zh | 40 | 108 ms | - | 24.2 | 23.1 | 18.8 | Apache 2.0 |
| 3D-Speaker ERes2NetV2 zh | 71 | 272 ms | - | 25.0 | 23.3 | 19.4 | Apache 2.0 |
| WeSpeaker ResNet34-LM | 27 | 90 ms | 16.4 | 25.8 | 24.0 | 19.4 | CC BY 4.0 |
| 3D-Speaker CAM++ zh-en advanced | 28 | 38 ms | 14.3 | 25.9 | 24.7 | 21.5 | Apache 2.0 |
| ReDimNet2-B2 | 16 | 83 ms | 18.6 | 26.9 | 24.1 | 19.4 | MIT |
| ReDimNet2-B0 | 5 | 32 ms | 16.9 | 27.1 | 24.9 | 19.4 | MIT |
| WeSpeaker ECAPA512-LM | 25 | 32 ms | - | 27.2 | 25.5 | 18.8 | CC BY 4.0 |
| ReDimNet (first) B2 | 22 | 81 ms | - | 28.0 | 25.5 | 22.8 | MIT |
| 3D-Speaker CAM++ zh | 28 | 38 ms | 15.8 | 29.0 | 27.8 | 24.2 | Apache 2.0 |
| NVIDIA TitaNet-S | 40 | 39 ms | 19.5 | 31.8 | 28.9 | 26.4 | CC BY 4.0 |
| NVIDIA TitaNet-L | 101 | 111 ms | 19.1 | 33.7 | 32.9 | 27.8 | CC BY 4.0 |

Clean only: ReDimNet2-B1 17.3, WeSpeaker CAM++ 20.0. Not measured: SpeechBrain ECAPA (WeSpeaker's ECAPA stands for it).

The best of them on other people (all = mean of the same cells):

| EER, %: all, far (in brackets 3 sentences / 3 s) | B3 | ERes2Net-base | CAM++ zh-en | ResNet34-LM | ReDimNet2-B0 | TitaNet-S |
|---|---|---|---|---|---|---|
| 81 children of 4-6, real far microphone | **19.3** (15.7) | - | 27.0 (24.5) | - | 30.5 (27.8) | - |
| 67 Egyptian children of 2-8, single words | **8.3** (5.6) | 9.0 (7.3) | 10.7 (8.3) | 12.2 (9.5) | 13.9 (12.1) | 17.4 (15.3) |
| 40 Egyptian grown-ups, free talk | **5.2** (2.8) | 9.4 (6.4) | 7.9 (5.3) | 7.0 (4.5) | 6.9 (3.9) | 8.8 (6.2) |
| 153 people, half of them children, English read | **3.9** (1.7) | - | 5.0 (3.2) | - | 8.3 (5.2) | - |

"-" = not run. B3 is the best in every group, by 8 to 30 % against the next one.

If a small answer in 40 ms is ever needed, CAM++ zh-en advanced (3D-Speaker) is the one to take. Two models together bring nothing over B3 alone. An 8-bit copy of B3 was tried: not faster, and its answers drift: dropped.
B6 makes an eighth fewer mistakes for 3.6 times the time: one more sentence from the child brings more than that.

## In a family (this is what counts)

2500 made-up families of 4-6 people: 2-3 children at most 4 years apart, 2-3 grown-ups, and one child and one grown-up who are guests. All sound far from the microphone (below).
Every number is the mean over five sets of children, and neither the added matrix nor the chances had ever seen the set they were tested on. voiceprint.py's own code, its own limits. (The files delivered are learnt on all these sets together.)

| known sentences, speech in the turn | first guess right | «sure» and right | «sure» and wrong | «maybe» right / wrong | «stranger» | liar told who he is | truthful one doubted | lie believed |
|---|---|---|---|---|---|---|---|---|
| **children**, 10 sentences, 1 s | 92.1 | 50.9 | 0.09 | 32.8 / 4.6 | 11.6 | 67.6 | 0.55 | 1.9 |
| 10, 2 s | 96.5 | 72.4 | 0.03 | 21.4 / 2.4 | 3.8 | 83.1 | 0.19 | 1.2 |
| **10, 3 s** | **97.4** | **78.3** | **0.05** | 16.6 / 1.7 | 3.3 | **87.5** | **0.24** | 1.1 |
| 10, 5 s | 98.4 | 82.9 | 0.00 | 13.8 / 1.2 | 2.1 | 90.4 | 0.19 | 0.5 |
| 10, two turns of 2 s joined | 98.4 | 84.4 | 0.03 | 13.1 / 1.3 | 1.2 | 91.8 | 0.09 | 0.7 |
| 10, three turns of 2 s joined | 99.1 | 87.6 | 0.00 | 11.0 / 0.8 | 0.5 | 94.2 | 0.00 | 0.4 |
| 3 sentences, 3 s | 95.4 | 71.9 | 0.05 | 20.6 / 3.2 | 4.3 | 83.0 | 0.28 | 1.7 |
| 1 sentence, 3 s | 90.0 | 52.3 | 0.43 | 32.4 / 6.7 | 8.1 | 68.3 | 1.46 | 3.4 |
| two children who sound alike, 10, 3 s | 91.6 | 54.7 | 0.02 | 34.3 / 7.1 | 3.8 | 67.3 | 0.16 | 5.0 |
| the same, two turns of 2 s joined | 93.7 | 59.6 | 0.02 | 33.3 / 6.0 | 1.1 | 71.0 | 0.04 | 4.1 |
| **grown-ups**, 10 sentences, 1 s | 98.9 | 77.6 | 0.00 | 17.5 / 0.3 | 4.6 | 90.1 | 0.00 | 0.0 |
| 10, 3 s | 99.7 | 96.2 | 0.00 | 3.1 / 0.0 | 0.7 | 98.6 | 0.05 | 0.0 |

"Sound alike" = for each child the one of the same sex, at most 2 years apart, whose print is the nearest among the 57-157 children of the set. Real brothers and sisters may be nearer still: not known.

The five sets are not equally hard (10 sentences, 3 s; children): Icelandic 5-12 years 94.6 first right / 53.4 sure; **real far microphone, 4-6 years 93.9 / 64.8**;
Egyptian 2-8 years 99.8 / 94.2; Arab 3-12 years 99.2 / 82.5; English read by 6-12 years 99.5 / 96.5. The last three were each recorded in one way for one child, which helps.

Guests (10 sentences known of the family, 3 s): a child who visits is called by a family name «sure» 6.8 %, «maybe» 37.6 %, «stranger» 55.6 %; says he is one of the house and is believed 15.2 %.
A grown-up who visits: 0.6 / 8.1 / 91.3, believed 2.0 %.

Other things tried:
- Noise 0-8 dB under the voice (a loud room): children's first guess 93.0 instead of 94.7 at 3 s, «sure» only 33.8 instead of 51.8 (Icelandic children), «sure» and wrong still 0. It becomes careful, not wrong.
- Two children in one turn (one after the other, or both at once; 840 turns): a third person was never named for sure. When one speaks most of the time or 6 dB louder, he is named in 60 % of the turns; with equal shares it is «sure» of one of the two in 40 % and says «maybe» in most of the rest.
- With the face as `prior` (3 s; children; the face names the right child of two in 90 of 100 turns, weight 9): «sure» and right 89 instead of 78, for two who sound alike 80 instead of 55; «sure» and wrong 0.1 and 0.9.
  With a face that is right 97 of 100 (weight 32): 93 and 92, wrong 0.1 and 0.2.
- No voice at all (kitchen, living room, washing machine, a cafe, music, white noise; 4300 turns): never «sure», «maybe» under 1 %. It answers «stranger»: ask it only about turns in which words were heard.

## Error (EER, %) by who is told from whom

Far microphone, final way of scoring, sets the matrix has not seen. Columns: sentences known / seconds of speech.

| who | people | 1/1 | 1/2 | 1/3 | 1/5 | 3/1 | 3/2 | 3/3 | 3/5 | 10/1 | 10/2 | 10/3 | 10/5 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| children 5-12, Icelandic | 157 | 27.2 | 22.4 | 21.1 | 19.2 | 21.8 | 14.7 | 14.8 | 11.8 | 18.7 | 11.7 | 11.0 | 8.0 |
| same sex, at most 1 year apart | 157 | 30.2 | 25.9 | 24.4 | 22.6 | 25.3 | 18.3 | 17.3 | 14.3 | 22.3 | 14.6 | 13.6 | 9.9 |
| only 5-8 years | 66 | 29.6 | 27.1 | 25.6 | 24.7 | 25.1 | 18.7 | 17.8 | 16.9 | 21.8 | 13.6 | 13.6 | 10.6 |
| only 9-12 years | 91 | 27.2 | 21.1 | 20.0 | 18.1 | 21.7 | 14.1 | 14.2 | 10.1 | 18.7 | 11.4 | 10.6 | 7.1 |
| children 4-6, REAL far microphone | 81 | 28.3 | 23.3 | 21.5 | 18.9 | 24.3 | 18.5 | 16.9 | 13.8 | 23.0 | 17.3 | 14.4 | 11.7 |
| same sex, at most 1 year apart | 81 | 29.4 | 24.4 | 23.3 | 20.6 | 25.4 | 19.9 | 18.5 | 15.0 | 24.6 | 18.5 | 16.5 | 13.0 |
| Egyptian children 2-8, single words | 67 | 15.4 | 9.3 | 8.1 | 7.4 | 11.6 | 5.0 | 3.8 | 2.7 | 10.4 | 3.0 | 3.0 | 1.5 |
| Arab children 3-12, single words | 57 | 24.2 | 18.9 | 16.8 | 12.3 | 21.5 | 13.8 | 9.7 | 7.3 | 20.3 | 12.2 | 7.0 | 4.5 |
| children 6-12, English read | 75 | 11.5 | 7.3 | 5.8 | 3.6 | 7.9 | 3.1 | 1.8 | 1.3 | 7.2 | 1.4 | 1.3 | 0.7 |
| child against grown-up | 153 | 6.5 | 3.3 | 2.6 | 1.6 | 3.9 | 1.2 | 0.5 | 0.3 | 3.3 | 1.1 | 0.3 | 0.3 |
| child against woman | 153 | 7.8 | 3.9 | 3.1 | 2.0 | 4.9 | 1.5 | 0.7 | 0.3 | 4.1 | 1.3 | 0.4 | 0.3 |
| Egyptian grown-ups, free talk | 40 | 10.0 | 8.1 | 6.1 | 5.4 | 6.9 | 5.0 | 2.5 | 2.9 | 6.6 | 4.2 | 2.5 | 2.5 |
| Arabic women against women | 50 | 24.2 | 19.3 | 15.6 | 13.3 | 18.4 | 11.1 | 8.2 | 6.0 | 15.3 | 7.9 | 5.2 | 4.0 |
| Arabic men against men | 50 | 16.7 | 11.3 | 10.6 | 10.3 | 12.0 | 6.2 | 5.1 | 3.7 | 10.7 | 4.0 | 3.3 | 3.0 |

What each step of the way from mouth to file costs (same 45 children, plain likeness, mean EER of eight cells): clean 8.8; echo + noise 14.7; + noise suppression 15.3; + gain control and mu-law 16.0;
+ the page's filter, compressor and limiter 17.0. Cutting the silences by hand instead of by `trim()`: 17.3, so `trim()` loses nothing. The room is what costs: the page's own chain need not change.

## How it decides

1. `hear(pcm)`: cuts the silences, takes at most 5 s, gives 384 numbers of length 1: half of them the model's own answer, half the same answer with what all voices share taken away and what changes from
   sentence to sentence held down (a matrix learnt on 615 other people, inside the .onnx). `a @ b` = how alike two voices are. This beat the plain likeness in all 8 groups (mean EER 9.98 -> 8.70), e.g. Egyptian children 7.6 -> 5.9.
   Tried and left out: best of k sentences (worse), scoring against a fixed crowd of strangers (no real gain, so there is no cohort file).
2. A person's print = the mean of his sentences. `score()` turns the likeness to every print of the house, the seconds of speech and the number of sentences known into chances that add up to 1, "nobody I know" (`None`) among them.
   So the others in the house count by themselves: two near voices share the chance and neither gets «sure».
3. Limits:

| answer | when | use |
|---|---|---|
| `who` = «sure» | chance >= 0.9 | may use the name |
| `who` = «maybe» | the likeliest, under 0.9 | no name from the voice alone; let him go on, join() the next turn |
| `who` = «stranger» | nobody of the house is the likeliest | treat as unknown |
| `claim` = "yes" | the one he says he is has >= 0.5 | believe him |
| `claim` = "no", X | he has <= 0.1 of being that one and X >= 0.7 | «you can't fool me, you are X» |
| `claim` = "no", None | <= 0.0005 and nobody else is clear | «you don't sound like him» |
| `claim` = "not sure" | the rest | ask for one more sentence, join() both, ask again |

Stricter or bolder "no, you are X" (one turn of 3 s; usual children | two who sound alike): 0.02 & 0.9: 72 | 38 liars told, truthful doubted 0.0 | 0.05 %; **0.1 & 0.7: 88 | 66, 0.2 | 0.2 %**; 0.2 & 0.6: 92 | 77, 0.5 | 0.9 %; 0.3 & 0.5: 94 | 83, 0.8 | 1.8 %.

As plain likeness (house of 5, nobody else near), the chances above mean:

| sentences known | «sure» from: 1 / 2 / 3 / 5 s | believed from | surely not him under |
|---|---|---|---|
| 10 | .48 / .54 / .57 / .62 | .38 / .44 / .47 / .52 | .05 / .10 / .13 / .16 |
| 3 | .42 / .48 / .52 / .56 | .32 / .38 / .41 / .46 | -.03 / .02 / .05 / .09 |
| 1 | .37 / .42 / .46 / .51 | .26 / .32 / .35 / .40 | -.11 / -.06 / -.03 / .02 |

What likeness to expect (10 sentences, 3 s): own voice of a child usually .69 (one in 20 under .54), of a grown-up .74 (.60); another child .37 (one in 100 over .62), same sex and age .39 (.65);
child against grown-up .21 (.48); another grown-up .25 (.56).

**Seconds needed:** under 0.5 s nothing is said. From 1 s on half of the children's turns are «sure», from 2 s on 72 %, 3 s 78 %; after that two short turns joined are worth more than one long one.

## Making and keeping a print

- 10 sentences of 2-6 s, on purpose, with the face known and alone in front, on two days and at two distances if possible. It works from 3 (72 instead of 78 «sure»), poorly from 1.
  Before keeping one, ask `who()` about the rest of the house: if it is «sure» of somebody else, somebody is playing.
- `learn()` adds later sentences by itself when the FACE says who it is and the voice agrees (chance >= 0.5, >= 2 s, at most 2 a day). The 12 latest are kept; they weigh half, the ones said on purpose always weigh the other half.
  With 5 sentences said on purpose and 40 later ones, 30 % of them really the most alike child's: 0.8 of the 12 wrong ones got in, and the error did not rise (8.8 %, before learning 8.9 %). With no wrong ones: 8.6 %.
  Within one day learning gains little; its worth is in the months (next line).
- Wrong sentences on purpose hurt slowly: 1, 2, 3 of 10 from the most alike child: EER 15.5 -> 16.0, 17.7, 18.8.
- **Children's voices change.** 37 children of 4-6 with a print from another school year: EER at 3 s 29.6 % instead of 16.7 % (part of it is only another day and room). Two new sentences weighing half bring it to 11.7 %, one to 14.4 % (new sentences and tests of the same day, so a little too good).
  So: let `learn()` run, and say the 10 sentences again (a new `Print()`) every 6 months for small children, after a change of tablet or of its sound chain, and when a boy's voice breaks.
- A print of another model can't be read: `Print.load` refuses it. If the model changes, the sentences must be said again (no sound is kept, on purpose).
- A print is a body measure of a person: a file only the program can read (mode 600), never in git, in a log or outside the house; delete it when asked.

## Advice for joining it

- The .onnx must reach the NAS by itself (only *.py are shipped): fetch it once, `voiceprint.py` checks the sha256.
- Run it beside Whisper on the same sound, in its own thread: it should be done before the words are. The first call also loads the model (0.1-0.2 s): call `embed` once at start.
- The face goes in as `prior`: weight = right / wrong of the face, e.g. {"X": 9} when it says X and is right about 9 times of 10. This is what helps most with brothers and sisters (numbers above). An unknown face alone in front: `guest=0.5` or more. Somebody known to be out: 0.
- Give Farida's own voice a print too, so that her echo isn't taken for a person; if she comes out likeliest, drop the turn.
- Join turns only when they are surely the same person (same face in front, a few seconds apart).
- Don't call «sure» a proof: nothing that must be safe (doors, money, the cameras) may hang on the voice.

## What is not known

- The real tablet, its noise suppression, this room, this family. The far sound here was simulated, except one set (children talking to a real robot, its own microphone).
- Real brothers and sisters, Egyptian children in free talk (the Egyptian and Arab children say single words), children under 4 (only a few).
- A voice changed on purpose, whispering, shouting, singing, crying, a cold: not measured. Expect «maybe» or «stranger», and a good imitation may pass.
- Farida's own echo, the TV and cartoons: not measured (noise and music were).
- The time on the NAS itself: its processor is not in the notes I read. Run `python3 voiceprint.py` there first; if 5 s take too long, set MAX_S to 3.
- 9 of 166 Icelandic children had two clearly different voices under one label (three models agree); they were left out. Other sets may hold a few such mistakes, which would make the numbers here a little too bad.

## Count in the first days (numbers only, no names, no sound)

1. Seconds of speech per turn (how many under 1 s, 1-2, 2-3, more); ms per turn.
2. «sure» / «maybe» / «stranger» / "nothing" per day.
3. When a known face is alone in front: how often the voice's first guess is the same, how often it is «sure» of somebody else (should be near 0; if it is over 1 %, raise SURE to 0.95 and look at the prints).
4. The likeness to the own print and to the nearest other one in those turns: compare with "what to expect" above. If the own one is usually under .55 at 3 s, the tablet's sound differs from what was measured: make the prints again on the tablet as it is; if it stays so, the chances (`FIT`) must be fitted again on such turns.
5. The likeness between two prints (`a.mean @ b.mean`): usually .48 for two children, .72 for the two most alike. Over .7 read the "sound alike" rows above; over .8 one turn in five is nearer to the wrong one, and the face has to decide.
6. Claims: "yes" / "no" with a name / "no" without / "not sure", and how often the one doubted was right (he says so, or the face does).

## How it was measured

- Sound: each clean sentence put in one of 120 made-up furnished rooms (3.4-6 x 3-5 m, echo 0.3-0.6 s, 0.5-3 m from the tablet), real room noise 10-20 dB under the voice, then WebRTC noise suppression and gain control, the page's own filter,
  compressor and limiter, mu-law, 16 kHz. Then `trim()`. The real far-microphone set was taken as it is.
- Print and test sentences never overlap; where the set allows, they come from different sessions or tasks.
- The delivered files against what was measured: 193 real clips through `voiceprint.py` give the stored vectors (cosine 0.9999999 at least).
- log-mel in numpy against the model's own: largest difference 0.0014 (log units) on real clips. The network with its front cut off against the original file: cosine distance at most 0.0000002.

## Licences

- Model: MIT, "Copyright (c) 2026 Palabra.ai", read in the LICENSE file of https://github.com/PalabraAI/redimnet2 ; the ONNX copy (https://huggingface.co/lzrhahahahaha/ReDimNet2-ONNX) says MIT too. Free to use, change and keep in a public repository, with the licence text beside it.
  Every weight in `voiceprint.onnx` was compared with the authors' own release file (`b3-vb2+vox2+cnc2_v0-lm.pt`, GitHub release v1.0.0): the same numbers; only the last step (a mean and a 192 x 192 matrix) is ours.
  One thing to know: VoxBlink2, one of the data sets it was taught with, is published under CC BY-NC-SA 4.0 (its README). Palabra.ai gives the weights under MIT; at home this makes no difference, a business should ask.
- The matrix and the chances were learnt here from numbers made of open recordings (below); no recording, name or single person's numbers are in the files.
- Used to learn and to test: Samromur Children 21.09 (CC BY 4.0), JIBO Kids (CC BY 4.0), speechocean762 (CC BY 4.0), ASMDD, Egyptian children (CC0), Abjad-Kids (MIT), Common Voice 18 Arabic (CC0; only its anonymous numbers were used). Only to test: ArzEn, Egyptian grown-ups (CC BY-SA 4.0).
  Only to make rooms noisy: DEMAND (CC BY 4.0), MIT impulse responses.
