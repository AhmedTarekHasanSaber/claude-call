# Her takes in, her songs out.
#   python3.11 make.py --takes DIR --out ../../app/src/main/assets/songs [--only happy-ar star-en]
# DIR holds what asks.py asks for: <song>.<verse>.<first line>.<a|b>.wav. Each song whose lines are all there becomes <id>.ogg and an entry in book.js; for the others
# it says which lines are missing. A line sung twice (or more: .c, .d …): the better take is used, and one that isn't the line at all is left out and named. (A take of a line that is
# only a copy of another, like birthday-ar.1.4.a.wav, is used too when it is there.)
#   --first N   only the first N lines of each song, to hear a few takes before all are there (nothing goes into book.js)
#   --wav DIR   also her voice alone, the band alone and the two together, as WAV
#   --no-words  don't let Whisper listen (it says how much is understood, before and after)
import argparse, glob, hashlib, json, os, pickle, re, subprocess, time
for k in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS"): os.environ.setdefault(k, "1")   # (four songs at once, a thread each)
from math import gcd
from multiprocessing import Pool
import numpy as np, soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt
import asks, band, book, hear, voice, when, words
from band import FS, db, loud, peak

LUFS, TOP = -16., -1.55        # how loud the whole is, and the highest peak of the finished file (true peak, dB)
UNDER, ALONE = 10.5, 3.5       # the band is so far under her while she sings, and so much louder while she doesn't (dB)
LOW, HIGH = 53, 72             # F3 … C5: her comfortable notes
MIX = {"box": -1.5, "pluck": -2.5, "low": -4., "shaker": -15.}   # the band's own balance (dB)
KBPS, AGAIN = 56, .2           # AGAIN: what it costs to use the same recording of a line once more
LATE, FAR = 40, 6.             # what is worth a second look: a vowel this far off the beat (ms), a note moved this far (semitones)
DOUBT, NO = .42, float(os.environ.get("SONGS_NO", .6))            # hear.odd of a line: over DOUBT it is worth a second look too, over NO it isn't in the take (of 182 lines that were really sung none is over .51). SONGS_NO=1.3 with --only: for a line whose words are all there on notes of her own in every take (the low «كوكو كو» of Frère Jacques); listen to its numbers
SONG = {s["id"]: s for s in book.SONGS}

# ------------------------------------------------------------------ her takes
def kept(cache, name, make):
    """made once, then read"""
    f = os.path.join(cache, name)
    if os.path.exists(f):
        with open(f, "rb") as q: return pickle.load(q)
    r = make(); t = f"{f}.{os.getpid()}"
    with open(t, "wb") as q: pickle.dump(r, q)
    os.replace(t, f); return r

def stamp(*q): return hashlib.sha1(repr(q).encode()).hexdigest()[:16]
def mark(path):
    with open(path, "rb") as f: return hashlib.sha1(f.read()).hexdigest()[:16]
OURS = stamp(*(mark(os.path.join(os.path.dirname(os.path.abspath(__file__)), f)) for f in ("hear.py", "say.py", "words.py")))   # another ear hears again

def load(path):
    """a take, mono, 24 kHz. One that was cut in the middle of a sound begins and ends softly: a cut is a click, and a held note would sing it many times over"""
    x, sr = sf.read(path); x = x if x.ndim == 1 else x.mean(1); g = gcd(sr, hear.SR); x = x.copy() if sr == hear.SR else resample_poly(x, hear.SR // g, sr // g)
    if len(x) < .3 * hear.SR: raise ValueError(f"only {len(x) / hear.SR:.2f} s of sound")
    return band.fade(x, .012, .012, hear.SR)

def lines_of(song, ask):
    """the lines an ask holds, as hear.find wants them, and the sheet's beat"""
    s = SONG[song]; t = book.TUNES[s["tune"]]; v = int(ask["id"].split(".")[1]) - 1
    return [(s["verses"][a]["lines"][b][0], book.notes(t["lines"][i - 1])) for i in ask["lines"] for a, b in [book.source(s, v, i - 1)]], 60 / t["bpm"]

def takes_of(song, folder, need):
    """→ [(file, its ask)], [asks nobody sang]; need = the (verse, line) that must be sung"""
    of = lambda i: [f for f in sorted(glob.glob(os.path.join(glob.escape(folder), i + "*.wav"))) if re.fullmatch(r"(\.[a-z])?\.wav", os.path.basename(f)[len(i):])]
    must = [q for q in asks.asks([song]) if any((int(q["id"].split(".")[1]) - 1, i - 1) in need for i in q["lines"])]; more = asks.copies(song)
    return [(f, q) for q in must + more for f in of(q["id"])], [q["id"] for q in must if not of(q["id"])]

def study(job):
    """where everything is in one take, or why it can't be used"""
    path, song, ask, w, cache = job; ln, beat = lines_of(song, ask); hints = w["at"] if w else None
    try: r = kept(cache, stamp(mark(path), ln, beat, hints, OURS) + ".take", lambda: hear.find(load(path), ln, ask["lang"], beat, hints))
    except Exception as e: return path, f"{type(e).__name__}: {e}"
    return path, wrong(ask, ln, r, w) or r

def wrong(ask, ln, r, w):
    """why a take isn't the one that was asked for (she sang one line of two, or something else; a song made of it would be on the beat and make no sense), or None"""
    li = np.array([q[0] for q in hear.sheet(ln)]); sung = np.array([q is not None and np.mean((r["f0"] > 0)[int(q[0] / hear.STEP):int(q[1] / hear.STEP)]) > .5 for q in r["v"]]); k = 0
    for l, (i, (syl, _)) in enumerate(zip(ask["lines"], ln)):
        n = len(syl.split()); sure = float(np.mean(w["sure"][k:k + n])) if w else 1.; k += n; odd = float(r["odd"][li == l].mean()); has = f"{sung[li == l].sum()} of its {(li == l).sum()} syllables are heard"
        if sung[li == l].mean() <= .6: return f"line {i}: only {has}"
        if odd > NO or odd - sure > NO - .3: return f"line {i} isn't in it: {has}, {odd:.2f} off its tune" + (f", {sure * 100:.0f}% sure of its words" if w else "")

def others(ask, w):
    """is something else heard in it than the line? (takes of another song are under .55 here, .1-.5; of 59 right ones two are too, «كاك كاك كاك»: a hen is no word, Whisper writes anything. So such a take is only left for a better one)"""
    return w is not None and words.same(ask["text"], w["heard"]) + np.mean(w["sure"]) < .55

def hole(x):
    """is a piece missing inside a vowel (a stream that stuttered)? 15 ms that are 30 dB under the rest of it: in 1800 vowels of whole takes there is none"""
    n = len(x) // 120; e = (x[:n * 120].reshape(n, 120) ** 2).mean(1) if n > 7 else np.ones(1); return len(voice.runs(e < .001 * np.median(e), 3)) > 0

class Line:
    """one line of the book as one take has it"""
    def __init__(s, T, first, n, name, heard, sure):
        s.T, s.first, s.n, s.name = T, first, n, name; s.sure = sure; s.odd = float(np.mean(T.r["odd"][first:first + n])); s.words = 1.5 * (1 - sure) + 3 * (1 - heard); s.v = T.v[first:first + n]; pitch, hums = [], []
        for q in s.v:
            i, j = (int(q[0] / hear.STEP) + 3, int(q[1] / hear.STEP)) if q else (0, 0); z = T.pitch[i:j][T.ok[i:j]]
            pitch.append(float(np.median(z)) if len(z) > 3 else np.nan); hums.append(T.ok[i:j].mean() if j > i else 0.)
        s.pitch, s.long = np.array(pitch), np.array([q[1] - q[0] if q else 0. for q in s.v]); s.holes = [k for k, q in enumerate(s.v) if q and hole(T.x[int((q[0] + .03) * hear.SR):int((q[1] - .03) * hear.SR)])]
        s.flaws = 2 * np.mean(np.array(hums) < .7) + 2 * np.mean(s.long < .06) + 4 * max(0, -.35 - T.r["score"]) + 3 * max(0, s.odd - .3) + max(0, np.percentile(T.level, 5) + 40) / 10 + .8 * len(s.holes)   # a vowel that is a whisper, a swallowed one, not where it should be, a noise behind her, a hole
    def move(s, notes): return np.array(notes) - s.pitch
    def cost(s, L, key):
        """how much has to be mended before this take sings line L in this key"""
        d = np.abs(s.move(np.array(L["notes"]) + key)); d = d[~np.isnan(d)]; st = np.abs(np.log2(np.array(L["long"]) / np.maximum(.04, s.long + .12)))
        return .5 * d.mean() + 1.5 * np.maximum(0, d - 4).mean() + .5 * st.mean() + s.words + s.flaws if len(d) else 99.

def parts(song, files):
    """every line of the book that was sung: {(verse, line): [Line, one for each take]}; a take of a line that is only a copy counts for that line alone"""
    have = {}
    for path, ask, r, w in files:
        ln, _ = lines_of(song, ask); T = voice.Take(load(path), r, ask["lang"]); first = k = 0; name = os.path.basename(path)[:-4]; heard = words.same(ask["text"], w["heard"]) if w else 1.
        for i, (syl, nt) in zip(ask["lines"], ln):
            n = sum(m not in "_x" for m, _ in nt); m = len(syl.split()); have.setdefault((int(ask["id"].split(".")[1]) - 1, i - 1), []).append(Line(T, first, n, name, heard, float(np.mean(w["sure"][k:k + m])) if w else 1.)); first += n; k += m
    return have

# ------------------------------------------------------------------ one song
def choose(L, have):
    """the key that moves her the least, and for each line the take that needs the least mending in it (of two that are nearly as good, not the one that was just heard: a line that comes back exactly the same is a machine's)"""
    of = [have.get((l["verse"], l["i"]), []) + (have.get(l["from"], []) if l["from"] != (l["verse"], l["i"]) else []) for l in L]; notes = [m for l in L for m in l["notes"]]; use = []
    key = min((k for k in range(LOW - min(notes), HIGH - max(notes) + 1)), key=lambda k: (sum(min(c.cost(l, k) for c in o) for l, o in zip(L, of)), abs(k)))
    for l, o in zip(L, of): use.append(min(o, key=lambda c: c.cost(l, key) + AGAIN * sum(c is u for u in use)))
    return key, use

def singing(p, key, use):
    """her voice alone, each line as loud as the others → (sound, [the time map of each line])"""
    her = np.zeros(int(round(p["dur"] * FS))); maps = []; L = p["lines"]
    for n, (l, c) in enumerate(zip(L, use)):
        after = L[n + 1]["at"][0] - use[n + 1].T.lead(use[n + 1].first) - .04 if n + 1 < len(L) else 1e9   # (the next line's first letter needs its place)
        y, M = voice.sing(c.T, c.first, [m + key for m in l["notes"]], l["at"], l["long"], min(after, l["stop"] + .25), l["ends"]); y *= db(-20 - loud(y)); i = int(round(M["t0"] * FS)); her[i:i + len(y)] += y[:len(her) - i]; M["end"] = M["t0"] + len(y) / FS; maps.append(M)
    return sosfilt(butter(2, 110, "high", fs=FS, output="sos"), her), maps

def together(her, p, key, maps):
    """her, the band under her, a small room, the loudness → {"mix", "voice", "band"}, how far the band is under her (dB)"""
    on = np.zeros(len(her) // 48 + 1)
    for M in maps: on[int(max(0, M["t0"] - .05) * 1000):int(M["end"] * 1000)] = 1
    on = np.interp(np.arange(len(her)) / 48, np.arange(len(on)), voice.smooth(on, 301)); b = band.play(p, key); V = loud(her); B = sum(b[k] * db(g - loud(b[k])) for k, g in MIX.items()); sings = on > .5
    B *= db(V - UNDER - level(B, sings)) * db(ALONE) ** (1 - on); cues = b["cues"] * db(V + 12); wet = lambda x, d: band.in_room(x, d); v, u = wet(her, -19), wet(B, -13) + wet(cues, -15); g = db(LUFS - loud(v + u)); mix = v + u
    return {"voice": v, "band": u}, mix * g, level(her, sings) - level(B, sings), g

def level(x, w):
    """how loud x is while w (dB)"""
    z = band.blocks(x); a = np.arange(len(z)) * int(.1 * FS) + int(.2 * FS); z = z[w[np.minimum(a, len(w) - 1)]]; return float(-.691 + 10 * np.log10(z.mean() + 1e-12))

def check(her, p, key, lang, maps):
    """listening to what was made as if it were a take: how far each note is from the sheet (cents), each vowel from its beat (ms), how much her pitch moves inside the note (cents). [(line, syllable, cents, ms, movement; None: not heard)]"""
    y = resample_poly(her, 1, 2); t = book.TUNES[SONG[p["id"]]["tune"]]; out = []
    for l, M in zip(p["lines"], maps):
        a, b = M["t0"] - .05, M["end"]; x = y[max(0, int(a * hear.SR)):int(b * hear.SR)]; at = [u - a for u in l["at"]]; r = hear.find(x, [(l["syl"], book.notes(t["lines"][l["i"]]))], lang, p["beat"], seen=hear.look(x, quick=True), made=(at, key)); m = hear.pitch(r["f0"])
        for y1, v, u, d, nt in zip(l["syl"].replace("-", " ").split(), r["v"], at, l["long"], l["notes"]):
            i, j = int((u + .05) / hear.STEP), int((u + max(.12, min(d, v[1] - u) if v else d) - .03) / hear.STEP); z = m[i:j][(m[i:j] > 0) & (r["hum"][i:j] > .6)]
            out.append((f"{l['v'] + 1}.{l['i'] + 1}", y1, float(np.median(z) - nt - key) * 100 if len(z) > 4 else None, (v[0] - u) * 1000 if v else None, float(np.std(z)) * 100 if len(z) > 15 else None))
    return out

def clicks(x):
    """places where the wave jumps as no voice and no string does: one spike in its third difference, 36 times the 5 ms on each side of it and 12 times what comes right after it (a «p» hisses on after its burst: in her own takes it is never over 9). Looked for in the finished song and in her voice alone: the band can hide a bad joint"""
    d = np.abs(np.diff(x, 3)); w = 240; n = len(d) // w; m = d[:n * w].reshape(n, w); top = m.max(1); k = np.nonzero((top > .004) & (top > 12 * np.median(m, 1)))[0]; of = lambda a, b, q: np.percentile(d[max(0, a):b], q) if b > max(0, a) else 0
    return sum(bool(d[i] > 12 * max(3 * of(i - w, i - 20, 50), 3 * of(i + 20, i + w, 50), of(i + 20, i + 100, 75))) for i in k * w + m[k].argmax(1))

def build(job):
    song, files, opt = job; t0 = time.time(); s = SONG[song]; p = when.song(s, opt["first"]); L = p["lines"]; key, use = choose(L, parts(song, files)); her, maps = singing(p, key, use); alone, mix, under, g = together(her, p, key, maps)
    name = song + (f".first{opt['first']}" if opt["first"] else ""); ogg = os.path.join(opt["out"], name + ".ogg"); top = TOP - .55
    for n in range(6):   # (the ogg's own peaks are higher than ours, a clap's by 1 dB, and a little different each time: so each step down is bigger; and what the limiter took comes back)
        out = band.limit(mix, top); out *= db(np.clip(LUFS - loud(out), -1, 1)); out = band.fade(band.limit(out, top), .004, .25); ogg_write(out, ogg); back = ogg_read(ogg); high = peak(back)
        if high <= TOP: break
        top -= high - TOP + .15 * (n + 1)
    if opt["wav"]:
        for q, x in ((".voice", alone["voice"] * g), (".band", alone["band"] * g), ("", out)): sf.write(os.path.join(opt["wav"], name + q + ".wav"), np.clip(x, -1, 1), FS, subtype="PCM_16")
    f = os.path.join(opt["cache"], name + ".her.wav"); sf.write(f, resample_poly(her, 1, 2) * db(LUFS - 3 - loud(her)), hear.SR); seen = check(her, p, key, s["lang"], maps); move = [d for l, c in zip(L, use) for d in c.move(np.array(l["notes"]) + key)]
    return {"song": song, "p": p, "key": key, "takes": [c.name for c in use], "sung": [M["sung"] for M in maps], "maps": [(c.name, c.first, M["t0"], M["src"].astype("f4")) for c, M in zip(use, maps)], "moved": move, "seen": seen,
            "doubt": [(l["v"] + 1, l["i"] + 1, c.name, c.odd, c.sure) for l, c in zip(L, use)], "holes": [f"{l['v'] + 1}.{l['i'] + 1} «{l['syl'].replace('-', ' ').split()[k]}» has a hole in it ({c.name})" for l, c in zip(L, use) for k in c.holes], "under": under, "lufs": loud(back), "peak": high, "clicks": clicks(back) + clicks(her), "dur": len(back) / FS, "file": ogg, "bytes": os.path.getsize(ogg), "her": f, "sec": time.time() - t0}

def ogg_write(x, path):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(FS), "-ac", "1", "-i", "-", "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libopus", "-b:a", f"{KBPS}k", "-vbr", "constrained", "-application", "audio", path], input=x.astype("<f4").tobytes(), check=True)
def ogg_read(path): return np.frombuffer(subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ar", str(FS), "-ac", "1", "-"], capture_output=True, check=True).stdout, "<f4").astype(float)

# ------------------------------------------------------------------ the book for her screen
HEAD = "// made by farida/tools/songs/make.py: don't edit\nwindow.FaridaSongBook = [\n"

def entry(o):
    s = SONG[o["song"]]; p = o["p"]; r = lambda v: round(float(v), 3)
    return {"id": s["id"], "lang": s["lang"], "title": s["title"], "ask": s["ask"], "file": f"songs/{s['id']}.ogg", "dur": r(o["dur"]), "bpm": book.TUNES[s["tune"]]["bpm"], "beat": round(p["beat"], 6), "bar": p["bar"], "at0": r(p["at0"]),
            "lines": [{"t": r(l["at"][0]), "e": r(max(q[1] for q in g if q)), "w": [[w, r(t)] for w, t in l["words"]]} for l, g in zip(p["lines"], o["sung"])], "cues": [[r(t), c] for t, c in p["cues"]]}

def read_book(path):
    try:
        with open(path, encoding="utf-8") as f: return {e["id"]: e for e in json.loads(f.read().split("window.FaridaSongBook =", 1)[1].strip().rstrip(";"))}
    except (OSError, IndexError, ValueError): return {}

def write_book(path, new):
    """the songs in the book's own order; one that wasn't made now stays as it was, as long as its sound is there"""
    old = {k: e for k, e in read_book(path).items() if k in SONG and os.path.exists(os.path.join(os.path.dirname(path), k + ".ogg"))}; old.update(new); rows = [old[k] for k in SONG if k in old]
    with open(path + ".new", "w", encoding="utf-8") as f: f.write(HEAD + ",\n".join(json.dumps(e, ensure_ascii=False, separators=(",", ":")) for e in rows) + "\n];\n")
    os.replace(path + ".new", path); return rows

# ------------------------------------------------------------------ all of it
def understood(o, files, cache):
    """what Whisper writes from her takes and from what was made of them: [(ask, before, after, heard before, heard after)]"""
    y, sr = sf.read(o["her"]); out = []
    for path, ask, _, w in files:
        v = int(ask["id"].split(".")[1]) - 1; mine = [l for l, t in zip(o["p"]["lines"], o["takes"]) if t == os.path.basename(path)[:-4]]; i = next((i for i in range(len(mine)) if [l["from"][1] + 1 for l in mine[i:i + len(ask["lines"])]] == ask["lines"]), None)
        if i is None: mine = mine[:1]; text = mine[0]["text"] if mine else ""
        else: mine = mine[i:i + len(ask["lines"])]; text = ask["text"]
        if not mine: continue
        a, b = mine[0]["at"][0] - .4, mine[-1]["at"][-1] + mine[-1]["long"][-1] + .3; x = y[int(max(0, a) * sr):int(b * sr)]
        q = kept(cache, stamp(hashlib.sha1(x.tobytes()).hexdigest(), text, OURS, os.environ.get("SONGS_WHISPER")) + ".words", lambda: words.listen(x, sr, text, ask["lang"])); out.append((ask["id"], words.same(ask["text"], w["heard"]), words.same(text, q["heard"]), w["heard"], q["heard"]))
    return out

def tell(o):
    """one line for a song, then what is worth a second look"""
    c, e = np.abs([q[2] for q in o["seen"] if q[2] is not None]), np.abs([q[3] for q in o["seen"] if q[3] is not None]); m = np.abs(o["moved"]) * 100; w = o.get("words") or []
    print(f"{o['song']:12s} key {o['key']:+d} | her notes moved {np.nanmedian(m):.0f} (worst {np.nanmax(m):.0f}) cents | now: notes {np.median(c):.0f} (worst {c.max():.0f}) cents off, vowels {np.median(e):.0f} (95% {np.percentile(e, 95):.0f}, worst {e.max():.0f}) ms off"
          + (f" | words {np.mean([q[1] for q in w]) * 100:.0f}% → {np.mean([q[2] for q in w]) * 100:.0f}%" if w else "") + f" | {o['lufs']:.1f} LUFS, peak {o['peak']:.1f} dB, band {o['under']:.0f} dB under her, {o['clicks']} clicks | {o['dur']:.1f} s, {o['bytes'] / 1000:.0f} kB", flush=True)
    look = {f"{n} may not hold line {v}.{i} ({odd:.2f} off its tune)": 1 for v, i, n, odd, sure in o["doubt"] if odd > DOUBT or sure < .12} | {h: 1 for h in o["holes"]}
    for (l, y, _, ms, _), d in zip(o["seen"], o["moved"]):
        if ms is None or abs(ms) > LATE: look.setdefault(f"{l} «{y}» " + ("not found" if ms is None else f"{ms:+.0f} ms"), 1)
        if abs(d) > FAR: look.setdefault(f"{l} «{y}» moved {d:+.0f} semitones", 1)
    for i, a, b, x, y in w:
        if min(a, b) < .6 or b < a - .15: look.setdefault(f"{i} heard «{x}» → «{y}»", 1)
    if look: print("      look at: " + " · ".join(look), flush=True)

def main(argv=None):
    a = argparse.ArgumentParser(); a.add_argument("--takes", required=True); a.add_argument("--out", required=True); a.add_argument("--only", nargs="*"); a.add_argument("--first", type=int, default=0); a.add_argument("--wav"); a.add_argument("--cache"); a.add_argument("--no-words", action="store_true"); a.add_argument("--jobs", type=int, default=4)
    o = a.parse_args(argv); t = time.time(); strange = set(o.only or []) - set(SONG)
    if strange: raise SystemExit(f"no such song in book.py: {', '.join(sorted(strange))}")
    o.cache = o.cache or os.path.join(o.takes, "cache"); todo, done = {}, []; opt = dict(first=o.first, out=o.out, wav=o.wav, cache=o.cache); P = Pool(o.jobs)   # (before Whisper is loaded: a copy of a process with its threads may hang)
    for d in (o.cache, o.out, o.wav): d and os.makedirs(d, exist_ok=True)
    known = {f for i, s in SONG.items() for f, _ in takes_of(i, o.takes, {(v, l) for v, q in enumerate(s["verses"]) for l in range(len(q["lines"]))})[0]}
    for f in sorted(set(glob.glob(os.path.join(glob.escape(o.takes), "*.wav"))) - known): print(f"{os.path.basename(f)}: not used, no ask has this name", flush=True)
    for i in SONG:
        if o.only and i not in o.only: continue
        files, lost = takes_of(i, o.takes, {l["from"] for l in when.song(SONG[i], o.first)["lines"]})
        if lost: print(f"{i}: not made, nobody sang {', '.join(lost)}", flush=True)
        else: todo[i] = files
    try:
        def listen(path, q):
            """what somebody who never saw the words hears; None: nobody listens, or it is no sound"""
            if o.no_words: return None
            try: return kept(o.cache, stamp(mark(path), q["text"], OURS, os.environ.get("SONGS_WHISPER")) + ".words", lambda: words.listen(load(path), hear.SR, q["text"], q["lang"]))
            except (sf.LibsndfileError, ValueError): return None   # (study says why it can't be used, and the others go on)
        jobs = [(i, path, q, w, P.apply_async(study, ((path, i, q, w, o.cache),))) for i, files in todo.items() for path, q in files for w in [listen(path, q)]]; good = {i: [] for i in todo}
        for i, path, q, w, r in jobs:
            r = r.get()[1]
            if isinstance(r, str): print(f"{os.path.basename(path)}: can't be used ({r})", flush=True)
            else: good[i].append((path, q, r, w))
        for i in todo:
            copy = {q["id"] for q in asks.copies(i)}   # (nobody has to sing these: a bad take of one is no loss, the line it copies is there)
            for n in sorted({g[1]["id"] for g in good[i]}):
                mine = [g for g in good[i] if g[1]["id"] == n]; odd = [g for g in mine if others(g[1], g[3])]; better = len(odd) < len(mine) or n in copy
                for g in odd: print(f"{os.path.basename(g[0])}: " + ("can't be used (" if better else "listen to it, there is no better one (") + f"what is heard in it is «{g[3]['heard']}»)", flush=True)
                if better: good[i] = [g for g in good[i] if not any(g is z for z in odd)]
            lost = {q["id"] for _, q in todo[i]} - copy - {q["id"] for _, q, _, _ in good[i]}
            if lost: print(f"{i}: not made, no good take of {', '.join(sorted(lost))}", flush=True); del good[i]
        for d in P.imap_unordered(build, [(i, good[i], opt) for i in sorted(good, key=lambda i: -when.song(SONG[i], o.first)["dur"])]):   # (the longest first)
            if not o.no_words and words.ear(SONG[d["song"]]["lang"]): d["words"] = understood(d, good[d["song"]], o.cache)
            done.append(d)
    finally: P.terminate(); P.join()
    done.sort(key=lambda d: list(SONG).index(d["song"]))
    for d in done: tell(d)
    if not o.first: print(f"book.js: {len(write_book(os.path.join(o.out, 'book.js'), {d['song']: entry(d) for d in done}))} songs")
    print(f"{len(done)} made in {time.time() - t:.0f} s"); return done

if __name__ == "__main__": main()
