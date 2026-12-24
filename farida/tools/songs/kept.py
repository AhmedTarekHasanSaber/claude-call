# Her kept sentences (app/src/main/assets/kept.js): takes of her own voice in, assets/kept/<id>.ogg and kept/book.js out.
# python3.11 kept.py --takes DIR [--out DIR] [--no-words]     DIR/<id>.wav, <id>.b.wav …: the bench's recordings (rec: 1), one sentence each, said by the voice she talks with.
# Nothing is changed in them but the quiet at both ends: they are heard between her live sentences and must be as loud, and sound the same.
import argparse, glob, json, os, sys
import numpy as np
from scipy.signal import resample_poly
import hear, make, words

BOOK = {  # to anybody, a man, a woman or a child: no word that is for one of them only. Two words at least: Google leaves one word unsaid
    "here": {"here-1": "أيوه؟ أنا هنا.", "here-2": "نعم؟ أنا سامعة أهو.", "here-3": "أيوه، أنا موجودة أهو.", "here-4": "أيوه أيوه، سامعة.", "here-5": "هاه؟ أنا صاحية!", "here-6": "أنا أهو!", "here-7": "نعم نعم، أنا هنا.", "here-8": "أيوه؟ خير؟", "here-9": "أيوه؟ مين بينادي؟"},
    "sing": {"sing-1": "يلا نغني سوا!", "sing-2": "هيييه! يلا بينا نغني!", "sing-3": "حاضر، يلا غنّوا معايا!", "sing-4": "واحد، اتنين، تلاتة، يلا!"},
    "more": {"more-1": "نغني واحدة تانية؟", "more-2": "حلوة؟ نغني كمان واحدة؟", "more-3": "هيييه! تاني؟"},
}
LONGEST = {"here": 1.7, "sing": 2.4, "more": 2.4}   # a hello that is longer comes over what he wants to say
FS = make.FS

def trim(x):
    """from 15 ms before her first sound to 70 ms after the last (30 dB under her loudest 20 ms), both ends faded"""
    n = FS // 100; e = np.sqrt(np.convolve(x * x, np.ones(2 * n) / (2 * n), "same"))[::n]; on = np.where(e > e.max() * 10 ** (-30 / 20))[0]
    a, b = max(0, on[0] * n - int(.015 * FS)), min(len(x), (on[-1] + 1) * n + int(.07 * FS)); y = x[a:b].copy(); f = int(.004 * FS), int(.03 * FS); y[:f[0]] *= np.linspace(0, 1, f[0]); y[-f[1]:] *= np.linspace(1, 0, f[1]); return y

def one(path, text, listen):
    y = trim(resample_poly(make.load(path), FS // hear.SR, 1)); loud = 20 * np.log10(np.sqrt(np.mean(y[np.abs(y) > np.abs(y).max() * .05] ** 2)) + 1e-9); ear = words.listen(y, FS, text, "ar") if listen else None
    return {"y": y, "dur": len(y) / FS, "loud": loud, "peak": 20 * np.log10(np.abs(y).max() + 1e-9), "same": words.same(text, ear["heard"]) if ear else None, "heard": ear["heard"] if ear else "", "sure": float(np.mean(ear["sure"])) if ear else 1.}

def main():
    p = argparse.ArgumentParser(); p.add_argument("--takes", required=True); p.add_argument("--out", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../app/src/main/assets/kept")); p.add_argument("--no-words", action="store_true"); a = p.parse_args(); os.makedirs(a.out, exist_ok=True); book, bad = {}, 0
    for kind, l in BOOK.items():
        for k, text in l.items():
            t = [(f, one(f, text, not a.no_words)) for f in sorted(glob.glob(os.path.join(a.takes, k + ".wav")) + glob.glob(os.path.join(a.takes, k + ".?.wav")))]; ok = [(f, r) for f, r in t if r["dur"] <= LONGEST[kind] and (r["same"] is None or r["same"] >= .7)]
            for f, r in t: print(f"{os.path.basename(f):14s} {r['dur']:.2f} s, {r['loud']:.1f} dB, peak {r['peak']:.1f}" + (f", heard {r['same'] * 100:.0f}% «{r['heard']}», sure {r['sure']:.2f}" if r["same"] is not None else "") + ("" if (f, r) in ok else "   ← not used"))
            if not ok: bad += 1; print(f"{k}: NOT MADE, «{text}» is to be recorded again"); continue
            f, r = max(ok, key=lambda q: (q[1]["same"] or 0) + q[1]["sure"]); make.ogg_write(r["y"], os.path.join(a.out, k + ".ogg")); book.setdefault(kind, []).append({"id": k, "t": text, "file": f"kept/{k}.ogg", "dur": round(r["dur"], 2)})
    open(os.path.join(a.out, "book.js"), "w", encoding="utf-8").write("// made by farida/tools/songs/kept.py: her kept sentences, said by her own voice (kept.js)\nwindow.FaridaKeptBook = {\n" + ",\n".join(f'  {json.dumps(k)}: [\n' + ",\n".join("    " + json.dumps(x, ensure_ascii=False) for x in l) + "\n  ]" for k, l in book.items()) + "\n};\n")
    print({k: len(l) for k, l in book.items()}, "not made:", bad); return 1 if bad else 0

if __name__ == "__main__": sys.exit(main())
