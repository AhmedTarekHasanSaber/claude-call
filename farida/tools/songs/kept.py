# Her kept sentences (app/src/main/assets/kept.js): takes of her own voice in, assets/kept/<id>.ogg and kept/book.js out.
# python3.11 kept.py --takes DIR [--out DIR] [--no-words] [--only KIND …]     DIR/<id>.wav, <id>.b.wav …: the bench's recordings (rec: 1), one sentence each, said by the voice she talks with.
# --only: these kinds are made, the others stay as they are in book.js. A word alone comes back empty from Google: the numbers she counts with are cut out of two counts (CUT).
# Nothing is changed in them but the quiet at both ends: they are heard between her live sentences and must be as loud, and sound the same.
import argparse, glob, json, os, sys
import numpy as np
from scipy.signal import resample_poly
import soundfile as sf
import hear, make, words

BOOK = {  # to anybody, a man, a woman or a child: no word that is for one of them only. Two words at least: Google leaves one word unsaid
    "here": {"here-1": "أيوه؟ أنا هنا.", "here-2": "نعم؟ أنا سامعة أهو.", "here-3": "أيوه، أنا موجودة أهو.", "here-4": "أيوه أيوه، سامعة.", "here-5": "هاه؟ أنا صاحية!", "here-6": "أنا أهو!", "here-7": "نعم نعم، أنا هنا.", "here-8": "أيوه؟ خير؟", "here-9": "أيوه؟ مين بينادي؟"},
    "sing": {"sing-1": "يلا نغني سوا!", "sing-2": "هيييه! يلا بينا نغني!", "sing-3": "حاضر، يلا غنّوا معايا!", "sing-4": "واحد، اتنين، تلاتة، يلا!"},
    "more": {"more-1": "نغني واحدة تانية؟", "more-2": "حلوة؟ نغني كمان واحدة؟", "more-3": "هيييه! تاني؟"},
    # build 106, a power cut (the router is off: neither Google nor the house): job r106n
    "net-out": {"net-out-1": "يا خبر! النت قاطع دلوقتي! أول ما يرجع هرد عليكم على طول.", "net-out-2": "مفيش نت عندي خالص! لو النور قاطع، شغّلولي النت من الموبايل وأنا أرجع أتكلم معاكم.", "net-out-3": "لسه مفيش نت! أنا هنا أهو، ومستنياه يرجع."},
}
# build 97, hide and seek (seek.js, games.js): she counts, calls, opens her eyes and says where somebody is, the moment she wants to
PLACE = {"curtain": "ورا الستارة", "door": "ورا الباب", "sofa": "ورا الكنبة", "chair": "ورا الكرسي", "table": "تحت الترابيزة", "desk": "تحت المكتب", "bed": "عند السرير", "blanket": "تحت البطانية", "plant": "ورا الزرعة", "cabinet": "جنب الدولاب"}
BOOK.update({
    "num": {f"num-{i + 1}": w for i, w in enumerate("واحد اتنين تلاتة أربعة خمسة ستة سبعة تمانية تسعة عشرة حداشر اتناشر تلتاشر أربعتاشر خمستاشر ستاشر سبعتاشر تمنتاشر تسعتاشر عشرين".split())},
    "call": {"call-1": "خلاويص؟", "call-2": "خلاويص؟", "call-3": "خلاويص؟ أفتّح عينيا؟"}, "wait": {"wait-1": "ماشي، هعدّ كمان شوية!", "wait-2": "طيب طيب، هعدّ شوية كمان!"}, "again": {"again-1": "يلا بسرعة! أنا هغمّض تاني!"}, "shut": {"shut-1": "مغمّضة أهو! مش شايفة حاجة خالص!"},
    "open": {"open-1": "خلاص! فتّحت عينيا!", "open-2": "خلصت! أنا جاية أدوّر!"}, "think": {"think-2": "يا ترى… مستخبيين فين؟"},
    "none": {"none-1": "ياااه! مفيش حد باين خالص! استخبيتوا حلو قوي!", "none-2": "الله! مفيش حد خالص! دي استخباية جامدة قوي!"}, "peek": {"peek-1": "هييه! محدش يعرف يستخبى مني!"},
    **{"at-" + k: {"at-" + k: f"أهو! شايفة حد مستخبي {w}!"} for k, w in PLACE.items()}, **{"may-" + k: {"may-" + k: f"أممم… أنا حاسة إن في حد {w}!"} for k, w in PLACE.items()},
    "at-side": {"at-side": "أهو! في حد جري الناحية دي!"}, "at-near": {"at-near": "أهو! في حد مستخبي هنا جنبي!"}, "at-front": {"at-front": "إيه ده! ده في حد لسه واقف قدامي!"}, "at-there": {"there-2": "أهو أهو! في حد باين هناك!", "there-3": "أهو! أنا شايفة حد هناك!"},
    "may-side": {"may-side": "أممم… أنا حاسة إن في حد مستخبي الناحية دي!"}, "may-spot": {"may-spot": "أممم… أنا حاسة إن في حد هناك، في الحتة دي!"},
    **{"also-" + k: {"also-" + k: f"وكمان في حد {w}!"} for k, w in PLACE.items()}, "also-side": {"also-side": "وكمان في حد الناحية دي!"}, "also-spot": {"also-spot": "وكمان في حد هناك في الحتة دي!"},   # the second child
})
CUT = {"tena": ["num-%d" % i for i in range(1, 11)], "twena": ["num-%d" % i for i in range(11, 21)]}   # a take of a whole count → its numbers, one after the other
SPELT = {"خلاويص": "خلويس"}   # what the check's own ears make of a word that is right
LONGEST = {"here": 1.7, "sing": 2.4, "more": 2.4, "num": 1.1}   # a hello that is longer comes over what he wants to say; a number that is, over the next one
FS = make.FS

def trim(x):
    """from 15 ms before her first sound to 70 ms after the last (30 dB under her loudest 20 ms), both ends faded"""
    n = FS // 100; e = np.sqrt(np.convolve(x * x, np.ones(2 * n) / (2 * n), "same"))[::n]; on = np.where(e > e.max() * 10 ** (-30 / 20))[0]
    a, b = max(0, on[0] * n - int(.015 * FS)), min(len(x), (on[-1] + 1) * n + int(.07 * FS)); y = x[a:b].copy(); f = int(.004 * FS), int(.03 * FS); y[:f[0]] *= np.linspace(0, 1, f[0]); y[-f[1]:] *= np.linspace(1, 0, f[1]); return y

def cut(d):
    """the numbers of each whole count as takes of their own: where she is quiet for .13 s one is over"""
    for take, ids in CUT.items():
        f = os.path.join(d, take + ".wav")
        if not os.path.exists(f): continue
        x, sr = sf.read(f); h = sr // 100; n = len(x) // h; e = 20 * np.log10(np.sqrt((x[:n * h].reshape(n, h) ** 2).mean(1)) + 1e-9); on = e > max(-38, np.percentile(e, 95) - 32); l, i = [], 0
        while i < n:
            if not on[i]: i += 1; continue
            j = q = i
            while j < n and (on[j] or j - q < 13): q = j if on[j] else q; j += 1
            if q - i >= 9: l.append((i, q + 1))
            i = j
        while len(l) > len(ids): j = min(range(len(l) - 1), key=lambda j: l[j + 1][1] - l[j][0]); l[j:j + 2] = [(l[j][0], l[j + 1][1])]   # («ستة», «ستاشر»: the t in the middle is a quarter of a second of quiet)
        assert len(l) == len(ids), (take, len(l), "numbers heard")
        for k, (a, b) in zip(ids, l): sf.write(os.path.join(d, k + ".wav"), np.concatenate([np.zeros(sr // 20), x[max(0, a * h - sr // 60):b * h + sr // 14], np.zeros(sr // 20)]), sr)

def one(path, text, listen):
    y = trim(resample_poly(make.load(path), FS // hear.SR, 1)); loud = 20 * np.log10(np.sqrt(np.mean(y[np.abs(y) > np.abs(y).max() * .05] ** 2)) + 1e-9); ear = words.listen(y, FS, text, "ar") if listen else None
    return {"y": y, "dur": len(y) / FS, "loud": loud, "peak": 20 * np.log10(np.abs(y).max() + 1e-9), "same": max(words.same(t, ear["heard"]) for t in (text, *[text.replace(q, w) for q, w in SPELT.items()])) if ear else None, "heard": ear["heard"] if ear else "", "sure": float(np.mean(ear["sure"])) if ear else 1.}

def main():
    p = argparse.ArgumentParser(); p.add_argument("--takes", required=True); p.add_argument("--out", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../app/src/main/assets/kept")); p.add_argument("--no-words", action="store_true"); p.add_argument("--only", nargs="*"); a = p.parse_args(); os.makedirs(a.out, exist_ok=True); cut(a.takes); book, bad, had = {}, 0, {}
    if a.only: t = open(os.path.join(a.out, "book.js"), encoding="utf-8").read(); had = json.loads(t[t.index("{"):t.rindex("}") + 1])
    for kind, l in BOOK.items():
        if a.only and kind not in a.only:
            if kind in had: book[kind] = had[kind]
            continue
        for k, text in l.items():
            t = [(f, one(f, text, not a.no_words)) for f in sorted(glob.glob(os.path.join(a.takes, k + ".wav")) + glob.glob(os.path.join(a.takes, k + ".?.wav")))]; ok = [(f, r) for f, r in t if r["dur"] <= LONGEST.get(kind, 6) and (r["same"] is None or r["same"] >= .7)]
            for f, r in t: print(f"{os.path.basename(f):14s} {r['dur']:.2f} s, {r['loud']:.1f} dB, peak {r['peak']:.1f}" + (f", heard {r['same'] * 100:.0f}% «{r['heard']}», sure {r['sure']:.2f}" if r["same"] is not None else "") + ("" if (f, r) in ok else "   ← not used"))
            if not ok: bad += 1; print(f"{k}: NOT MADE, «{text}» is to be recorded again"); continue
            f, r = max(ok, key=lambda q: (q[1]["same"] or 0) + q[1]["sure"]); make.ogg_write(r["y"], os.path.join(a.out, k + ".ogg")); book.setdefault(kind, []).append({"id": k, "t": text, "file": f"kept/{k}.ogg", "dur": round(r["dur"], 2)})
    open(os.path.join(a.out, "book.js"), "w", encoding="utf-8").write("// made by farida/tools/songs/kept.py: her kept sentences, said by her own voice (kept.js)\nwindow.FaridaKeptBook = {\n" + ",\n".join(f'  {json.dumps(k)}: [\n' + ",\n".join("    " + json.dumps(x, ensure_ascii=False) for x in l) + "\n  ]" for k, l in book.items()) + "\n};\n")
    print({k: len(l) for k, l in book.items()}, "not made:", bad); return 1 if bad else 0

if __name__ == "__main__": sys.exit(main())
