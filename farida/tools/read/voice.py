# The reading game's sentences in her own voice (assets/read, game-read.js): cut takes in, assets/kept/read-<id>.ogg and their rows in kept/book.js out. The other kinds of kept/book.js stay as they are.
# python3.11 voice.py --takes DIR [--check]     DIR/<id>.wav: one sentence each (what they say: `make.py --say`), said by the voice she talks with (farida/tests/bench/, jobs r101a … r101i)
# As loud as her other kept sentences, the quiet at both ends taken off softly, 34 kb/s: about six hundred seconds must stay under 3 MB. --check: only the numbers
import argparse, json, os, re, subprocess, sys
import numpy as np, soundfile as sf
HERE = os.path.dirname(os.path.abspath(__file__)); KEPT = os.path.join(HERE, "../../app/src/main/assets/kept"); FS = 48000; LOUD = -13.6; KBPS = 34

def loud(x): return 20 * np.log10(np.sqrt(np.mean(x[np.abs(x) > np.abs(x).max() * .05] ** 2)) + 1e-9)
def level(x, sr): n = sr // 100; e = np.sqrt(np.convolve(x * x, np.ones(2 * n) / (2 * n), "same"))[::n]; return 20 * np.log10(e + 1e-9)
def one(path):
    """from 25 ms before her first sound to 80 ms after the last (40 dB under her loudest 20 ms: an «ف» is soft), both ends faded, as loud as the others"""
    x, sr = sf.read(path); x = x if x.ndim == 1 else x.mean(1); e = level(x, sr); on = np.where(e > e.max() - 40)[0]; n = sr // 100; a, b = max(0, on[0] * n - int(.025 * sr)), min(len(x), (on[-1] + 1) * n + int(.08 * sr)); y = x[a:b] - x[a:b].mean()
    g = 10 ** (min(7, max(-7, LOUD - loud(y))) / 20); g = min(g, .97 / (np.abs(y).max() + 1e-9)); y = y * g; f, t = int(.006 * sr), int(.04 * sr); y[:f] *= np.linspace(0, 1, f); y[-t:] *= np.linspace(1, 0, t)
    q = level(y, sr) < e.max() - 34 + 20 * np.log10(g); gap = run = 0
    for v in q[3:-8]: run = run + 1 if v else 0; gap = max(gap, run)
    # a click: one sample far out of its neighbours (a «ك» or an «س» is a crowd of them, a click is alone)
    d = np.abs(np.diff(y, 2)); jump = 0.0
    for p in np.argsort(d)[-400:]:
        side = np.concatenate([d[max(0, p - 48):max(0, p - 4)], d[p + 4:p + 48]]); jump = max(jump, float(d[p] / (side.max() + .004))) if len(side) else jump
    return {"y": y, "sr": sr, "dur": len(y) / sr, "loud": loud(y), "peak": 20 * np.log10(np.abs(y).max() + 1e-9), "gap": gap / 100, "jump": jump}
def ogg(o, path):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(o["sr"]), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", "-ar", str(FS), "-c:a", "libopus", "-b:a", f"{KBPS}k", "-vbr", "on", "-application", "voip", path], input=o["y"].astype("<f4").tobytes(), check=True)

def main():
    p = argparse.ArgumentParser(); p.add_argument("--takes", required=True); p.add_argument("--check", action="store_true"); a = p.parse_args()
    say = json.loads(subprocess.run([sys.executable, "-I", os.path.join(HERE, "make.py"), "--say"], capture_output=True, text=True, check=True).stdout); out, bad, miss = {}, [], []
    for i, t in say.items():
        f = os.path.join(a.takes, i + ".wav")
        if not os.path.exists(f): miss.append(i); continue
        o = one(f); k = len(re.sub(r"[^\u0621-\u064AA-Za-z]", "", t)); r = o["dur"] / max(6, k); why = [w for w, v in (("short", r < .052), ("long", o["dur"] > max(2.5, .17 * k)), ("quiet inside", o["gap"] > .8), ("loud", abs(o["loud"] - LOUD) > 2.6), ("a click", o["jump"] > 4)) if v]
        if why: bad.append((i, t, why, {q: round(float(o[q]), 2) for q in ("dur", "loud", "peak", "gap", "jump")}))
        out[i] = (t, o)
    print(len(out), "sentences", round(sum(o["dur"] for _, o in out.values())), "s; missing", miss); [print("look:", *b) for b in bad]
    if a.check: return 0
    t = open(os.path.join(KEPT, "book.js"), encoding="utf-8").read(); book = json.loads(t[t.index("{"):t.rindex("}") + 1]); book = {k: v for k, v in book.items() if k != "read" and not k.startswith("rd-")}
    for f in os.listdir(KEPT):
        if f.startswith("read-") and f.endswith(".ogg"): os.remove(os.path.join(KEPT, f))
    for i, (t1, o) in out.items():
        f = f"read-{i}.ogg"; ogg(o, os.path.join(KEPT, f)); book.setdefault(re.sub(r"-\d+$", "", i) if i.startswith("rd-") else "read", []).append({"id": i, "t": t1, "file": "kept/" + f, "dur": round(o["dur"], 2)})
    with open(os.path.join(KEPT, "book.js"), "w", encoding="utf-8") as h:
        h.write(t[:t.index("{")] + "{\n" + ",\n".join("  " + json.dumps(k) + ": [\n" + ",\n".join("    " + json.dumps(e, ensure_ascii=False) for e in v) + "\n  ]" for k, v in book.items()) + "\n};\n")
    print("made", sum(os.path.getsize(os.path.join(KEPT, f)) for f in os.listdir(KEPT) if f.startswith("read-")), "bytes of sound")
if __name__ == "__main__": sys.exit(main())
