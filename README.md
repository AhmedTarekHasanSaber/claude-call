# farida-sounds: the box of ready sounds

2,792 short sounds in 177 kinds, cut and levelled, each an Ogg Opus file of a few seconds. The tablet's فريدة uses 350 of them (they are inside her app, on `main`: `farida/app/src/main/assets/sfx/`).
This branch is the big box they were taken from. It has a history of its own, so that `main` stays light.

- `box/<kind>/<freesound number>.ogg`: the sounds. `box/BOX.tsv`: one line for each (file, seconds, kinds, title, tags, who recorded it).
- All of them are **CC0** (given to the public domain by the people who recorded them). They come from the CC0 part of FSD50K (Fonseca, Favory, Pons, Font, Serra: «FSD50K: an open dataset of
  human-labeled sound events», freesound.org). Nothing with another licence goes in here.
- `tools/`: the one-time scripts that chose and cut them. The tools for every day are on `main` in `farida/tools/sfx/`:
  - `find.py door knock` looks for a sound in the index of all 19,873 CC0 recordings (`index.tsv.xz`), `find.py --take ID --as NAME --what "…"` cuts one and puts it in her app;
  - when the first library can't be reached, `lib.py` takes the sound from this branch.
