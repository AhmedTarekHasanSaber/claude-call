# Where everything of a song is in time (seconds from the file's first sample): each line and its notes, each written word, the chords, the claps and the pictures.
# One bar in, one bar between two verses, a small ending; the first notes before a bar («If you're | hap…») are sung inside the bar before.
import numpy as np
import book
from hear import midi

LEAD, TAIL = .05, 2.2     # a breath of silence first (a sound that starts on sample 0 clicks), and the last chord's ring

def swing(p, s):
    """a beat of two halves is sung long-short: «hap-py and you know it»"""
    n = int(p + 1e-6); f = p - n; return n + (f / .5 * s if f < .5 else s + (f - .5) / .5 * (1 - s)) if s else p

def pickup(t):
    """beats before the first whole bar"""
    up = sum(b for _, b in book.notes(t["lines"][0].split("|")[0])); return up if up < t["beats"] - 1e-6 else 0.

# the word that names the verse's picture: the picture comes with it («had a farm … had a COW»)
NAMES = {"star": "نجم star", "moon": "قمر", "cow": "بقر موو cow moo", "dog": "كلاب هاو", "chicken": "فراخ كاك", "sun": "الديك قمر", "teeth": "السنان نغسل", "heart": "بوسة هلا", "cake": "كيك حلوة ناكل", "fox": "التعلب العصفور", "boat": "boat", "spider": "spider", "duck": "duck quack"}
ON_X = ("clap", "stomp", "cheer")

def song(s, first_lines=0):
    """(first_lines: only so many lines of the first verse) → {"beat", "bar", "at0", "dur", "end", "lines": [{"v" (counting the ones sung again), "verse" (of the book), "i", "from": (verse, line) whose words and take it sings, "syl", "text", "at", "long", "notes", "words": [[word, s]], "stop"}], "chords": [(s, seconds, name)], "cues": [(s, what)], "bars": [first beats], "gaps": [(s of a bar without words, how many of its beats are free)]}"""
    t = book.TUNES[s["tune"]]; beat = 60 / t["bpm"]; bar = t["beats"]; up = pickup(t); sw = t.get("swing", 0); tune = [book.notes(l) for l in t["lines"]]; per = len(t["chords"]) / round(sum(b for l in tune for _, b in l) / bar); tune = tune[:first_lines or None]; whole = int(np.ceil((sum(b for l in tune for _, b in l) - (up if first_lines else 0)) / bar - 1e-6)) * bar
    at0 = LEAD + bar * beat; verses = s["verses"][:1] if first_lines else s["verses"] * (2 if s.get("twice") else 1); out = {"id": s["id"], "beat": beat, "bar": bar, "at0": at0, "lines": [], "chords": [], "cues": [], "gaps": [(LEAD, bar - up)], "triple": bool(t.get("triple")), "swing": sw}
    for n, v in enumerate(verses):
        zero = at0 + n * (whole + bar) * beat; sec = lambda p: zero + beat * (swing(p + up, sw) - up); p = -up; vi = n % len(s["verses"]); first = True   # p: beats from this verse's first whole bar
        for i, nt in enumerate(tune):
            a, b = book.source(s, vi, i); syl, text = s["verses"][a]["lines"][b]; L = {"v": n, "verse": vi, "i": i, "from": (a, b), "syl": syl, "text": text, "at": [], "long": [], "notes": [], "beats": []}
            for m, d in nt:
                if m == "x": out["cues"].append((sec(p), v["cue"]))
                elif m != "_": L["at"].append(sec(p)); L["long"].append(sec(p + d) - sec(p)); L["notes"].append(midi(m)); L["beats"].append(p)
                p += d
            k = 0; L["words"] = []
            for w, y in zip(text.split(), syl.split()): L["words"].append([w, L["at"][k]]); k += len(y.split("-"))
            L["ends"] = ends(syl, text); L["stop"] = sec(p); out["lines"].append(L)
            if v["cue"] not in ON_X: out["cues"].append((sec(where(L, v["cue"], first)), v["cue"]))
            first = False
        for c, name in enumerate(t["chords"][:round(whole / bar * per)]): d = bar / per; out["chords"].append((zero + c * d * beat, d * beat, name))
        if n: out["gaps"].append((zero - bar * beat, bar - up))
    out["end"] = at0 + (len(verses) * (whole + bar) - bar) * beat; out["dur"] = out["end"] + TAIL; out["cues"].sort(); return out

def where(L, cue, first):
    """the beat of the line its picture comes on: the verse's first whole bar, or the word that names it, or the line's first beat"""
    beats = [p for p in L["beats"] if abs(p - round(p)) < 1e-6 and p > -1e-6]
    if first: return min(beats)
    k = 0
    for w, y in zip(L["text"].split(), L["syl"].split()):
        if any(n in w.lower() for n in NAMES.get(cue, "").split()): return max([p for p in beats if p <= L["beats"][k] + 1e-6], default=min(beats))
        k += len(y.split("-"))
    return min(beats)

def ends(syl, text):
    """after which syllables a phrase ends: a comma, the end of the line"""
    out = []
    for w, y in zip(text.split(), syl.split()): out += [False] * (len(y.split("-")) - 1) + [w[-1] in "،,!؟?."]
    out[-1] = True; return out

if __name__ == "__main__":
    for s in book.SONGS: p = song(s); print(f"{s['id']:12s} {p['dur']:6.2f} s, at0 {p['at0']:.3f}, {len(p['lines'])} lines, {len(p['cues'])} cues, notes {min(min(l['notes']) for l in p['lines'])}-{max(max(l['notes']) for l in p['lines'])}")
