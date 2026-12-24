# What she has to be asked to sing, once: every line of the book that isn't a copy of another («*…»), two lines in one breath where they fit in 11 seconds.
#   python3.11 asks.py [song …] > asks.json        each take is saved as <id>.a.wav, <id>.b.wav (24 kHz, mono)
#   python3.11 asks.py --more                      the copies worth a take of their own (the same words, much higher): not needed, only better
import json, sys
import numpy as np
import book
from hear import midi

KNOWN = {"happy": "If you're happy and you know it", "star": "Twinkle twinkle little star", "farm": "Old MacDonald had a farm", "jacques": "Frère Jacques (Are you sleeping)", "bridge": "London Bridge is falling down", "birthday": "Happy birthday to you",
         "row": "Row row row your boat", "spider": "The itsy bitsy spider", "abc": "the alphabet song (the tune of Twinkle twinkle little star)", "fox": "a children's playground chant, a falling third, like «ring a ring o' roses»"}
MOST = 11.

def _ask(s, v, g):
    """one ask: the lines g (0, 1 …) of verse v, with the words they have there"""
    t = book.TUNES[s["tune"]]; said = [s["verses"][a]["lines"][b][1] for i in g for a, b in [book.source(s, v, i)]]; comma = "،" if s["lang"] == "ar" else ","
    return {"id": f"{s['id']}.{v + 1}.{g[0] + 1}", "lines": [i + 1 for i in g], "lang": s["lang"], "text": " ".join(w if w[-1] in "،,!؟?." or w is said[-1] else w + comma for w in said),
            "tune": KNOWN[s["tune"]], "bpm": t["bpm"], "sec": round(sum(seconds(t, i) for i in g), 1)}

def seconds(t, i): return sum(b for _, b in book.notes(t["lines"][i])) * 60 / t["bpm"]

def asks(only=None):
    out = []
    for s in book.SONGS:
        if only and s["id"] not in only: continue
        t = book.TUNES[s["tune"]]
        for v, verse in enumerate(s["verses"]):
            mine = [i for i, l in enumerate(verse["lines"]) if not l[0].startswith("*")]
            while mine:
                g = [mine.pop(0)]
                if mine and mine[0] == g[0] + 1 and seconds(t, g[0]) + seconds(t, mine[0]) <= MOST: g.append(mine.pop(0))
                out.append(_ask(s, v, g))
    return out

def copies(song, far=0.):
    """the lines that are only a copy of another («*1»): nobody has to sing them, but a take of its own is better where the copy's notes are far from the first ones (far: semitones, on the average)"""
    s = next(q for q in book.SONGS if q["id"] == song); t = book.TUNES[s["tune"]]["lines"]; high = lambda i: np.array([midi(m) for m, _ in book.notes(t[i]) if m not in "_x"]); out = []
    for v, verse in enumerate(s["verses"]):
        for i, l in enumerate(verse["lines"]):
            if l[0].startswith("*") and np.abs(high(i) - high(book.source(s, v, i)[1])).mean() >= far: out.append(_ask(s, v, [i]))
    return out

if __name__ == "__main__": print(json.dumps([q for s in book.SONGS for q in copies(s["id"], 4.)] if "--more" in sys.argv else asks(sys.argv[1:]), ensure_ascii=False, indent=1))
