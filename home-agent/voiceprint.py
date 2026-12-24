"""Who is speaking, told from the voice alone, on this machine only. Needs numpy + onnxruntime (1.17 or newer), nothing else.

    vec, sec = hear(pcm)             one turn (float32 or int16, mono, 16 kHz) -> its voice (384 numbers, length 1) and the seconds of speech in it
    house = {"name": Print(), ...}   the people it knows; Print().add(vec, sec) for each sentence said on purpose; learn(...) for the later ones
    score(vec, sec, house)           {name: chance, ..., None: chance that it is nobody of these}, together 1
    who(vec, sec, house)             ("sure" | "maybe" | "stranger" | "nothing", name, chance)
    claim(vec, sec, house, "name")   somebody says he is «name»: ("yes" | "no" | "not sure", who he is by his voice, chance that he is «name»)
    join([(vec, sec), ...])          several turns of one person as one: far surer than each alone
    pitch(pcm)                       how high the voice lies, in Hz: a man's «I am a little girl», or a child's «I am your father», with no print of anybody
    python3 voiceprint.py            how long it takes on this machine, and how much memory

The model is ReDimNet2-B3 (Palabra.ai, MIT licence: LICENSE.voiceprint-model.txt), taught with VoxBlink2 + VoxCeleb2 + CN-Celeb2. Sound -> log-mel is done
here in numpy, the rest is voiceprint.onnx beside this file. The numbers below were measured on children and grown-ups far from a microphone: RESULTS.md.
No sound is kept. A print is only numbers, but they tell who a person is: keep them like a password (never in a log, never in git).
"""
import base64, hashlib, os, threading, time
import numpy as np

SR = 16000
MODEL = os.environ.get("VOICEPRINT_MODEL") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "voiceprint.onnx")
SHA256 = "e5761326e069c6e544e5b9a98d4c379f680b4438c89cd3f8a53f4e47e3fd1a17"      # of voiceprint.onnx (18.3 MB): half a download is refused
THREADS = int(os.environ.get("VOICEPRINT_THREADS", "2"))
VERSION = "redimnet2-b3-1"   # prints made by another model can't be compared with these
MIN_S = 0.5                  # under this there is no voice to speak of
MAX_S = 5.0                  # seconds of speech looked at in one turn, at most (more costs time and was not measured)
JOIN_S = 12.0                # several turns joined count as this much, at most

# ---- a turn as it comes from the microphone -> only its speech

def as_float(x):
    """int16 or float samples, one channel or more -> float32 in -1..1, the first channel; a sample that isn't a number is silence"""
    x = np.asarray(x)
    if x.ndim > 1: x = x.reshape(len(x), -1)[:, 0]
    x = x.astype(np.float32) / 32768 if x.dtype.kind in "iu" else x.astype(np.float32)
    return np.nan_to_num(x, nan=0.0, posinf=0.0, neginf=0.0)

def _runs(m):
    d = np.diff(np.concatenate([[0], m.astype(np.int8), [0]]))
    return list(zip(np.where(d == 1)[0], np.where(d == -1)[0]))

def speech_mask(x):
    """for each 10 ms: is it speech? The line lies a third of the way from the quiet to the loud parts of this very clip"""
    x = as_float(x); n = 1 + max(0, len(x) - 400) // 160
    if n < 5: return np.ones(n, bool)
    y = np.zeros(len(x)); y[1:] = x[1:] - 0.9 * x[:-1]          # the low hum of a room counts for little
    c = np.concatenate([[0.0], np.cumsum(y * y)]); i = np.arange(n) * 160
    e = 10 * np.log10(np.maximum(c[i + 400] - c[i], 0) / 400 + 1e-10)
    e = np.convolve(np.pad(e, 2, "edge"), np.ones(5) / 5, "valid"); s = np.sort(e)
    lo, hi = s[int(.08 * (n - 1))], s[int(.95 * (n - 1))]
    if hi - lo < 6: return np.ones(n, bool)                     # as loud all along: it was cut to its speech already
    m = e > lo + max(3.0, 0.33 * (hi - lo))
    for a, b in _runs(~m):
        if a > 0 and b < n and b - a < 20: m[a:b] = True        # a pause under 0.2 s belongs to the speech
    out = np.zeros(n, bool)
    for a, b in _runs(m):
        if b - a >= 8: out[max(0, a - 4):b + 4] = True          # a click under 80 ms doesn't
    return out

def trim(x):
    """the speech of a clip, its pauses cut out"""
    x = as_float(x); m = speech_mask(x)
    if not m.any(): return x[:0]
    k = np.repeat(m, 160)
    return x[np.concatenate([k, np.full(max(0, len(x) - len(k)), m[-1])])[:len(x)]]

# ---- speech -> log-mel, exactly as the model was taught: 72 bands, 20-7600 Hz, 25 ms every 10 ms

def _mel_bank():
    h = lambda f: 1127.0 * np.log(1 + f / 700.0)
    lo, hi = h(20.0), h(7600.0); d = (hi - lo) / 73; c = lo + d * np.arange(74); f = h(np.linspace(0, 8000, 256))
    return np.stack([np.maximum(0, np.minimum((f - c[i]) / d, (c[i + 2] - f) / d)) for i in range(72)]).astype(np.float32)

_MEL = _mel_bank()
_WIN = (0.54 - 0.46 * np.cos(2 * np.pi * np.arange(400) / 399)).astype(np.float32)

def logmel(x):
    """[72, frames], frames a multiple of 4"""
    x = as_float(x); x = x - x.mean(); x = x / (np.sqrt(np.mean(x * x)) + 1e-8)
    y = np.empty_like(x); y[1:] = x[1:] - 0.97 * x[:-1]; y[0] = x[0] - 0.97 * x[1]
    f = np.lib.stride_tricks.sliding_window_view(np.pad(y, 80), 400)[::160]
    s = np.fft.rfft(f * _WIN, 512, axis=1)[:, :256]
    m = np.log(np.clip(np.clip(s.real ** 2 + s.imag ** 2, 1e-8, 1e8).astype(np.float32) @ _MEL.T, 1e-8, 1e8) + 1e-8).T
    m = m - m.mean(1, keepdims=True)
    return m[:, :m.shape[1] // 4 * 4].astype(np.float32)

# ---- log-mel -> the voice

class Net:
    def __init__(s, path=MODEL, threads=THREADS):
        import onnxruntime as ort
        with open(path, "rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != SHA256: raise ValueError(path + " is not the file these numbers were measured with")
        o = ort.SessionOptions(); o.intra_op_num_threads = threads; o.inter_op_num_threads = 1; o.log_severity_level = 3
        o.enable_mem_pattern = False; s.r = ort.RunOptions(); s.r.add_run_config_entry("memory.enable_memory_arena_shrinkage", "cpu:0")   # memory given back after each turn
        o.add_session_config_entry("session.set_denormal_as_zero", "1"); o.add_session_config_entry("session.intra_op.allow_spinning", "0")
        s.s = ort.InferenceSession(path, o, providers=[("CPUExecutionProvider", {"arena_extend_strategy": "kSameAsRequested"})])
    def __call__(s, x): return s.s.run(["voice"], {"mel": logmel(x)[None]}, s.r)[0][0]

_net, _lock = None, threading.Lock()

def unit(v):
    v = np.asarray(v, np.float32); return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def embed(x):
    """speech (its silence already cut) -> its voice: 384 float32, length 1. a @ b (-1..1) says how alike two voices are.
    The first half is the model's own answer, the second the same with what all voices share taken away and what changes from sentence to sentence held down"""
    global _net
    x = as_float(x)
    if len(x) < 160: raise ValueError("no sound")
    if len(x) < SR // 2: x = np.tile(x, -(-SR // 2 // len(x)))
    with _lock:
        if _net is None: _net = Net()
        return unit(_net(x))

def hear(x):
    """a turn as it came from the microphone -> (its voice, seconds of speech); (None, seconds) when there is too little speech in it"""
    y = trim(x); sec = len(y) / SR; n = int(MAX_S * SR)
    if sec < MIN_S: return None, sec
    if len(y) > n: a = (len(y) - n) // 2; y = y[a:a + n]
    return embed(y), min(sec, MAX_S)

def warm():
    """the model read and tried once, so that the first question isn't the slow one"""
    embed(np.random.default_rng(1).normal(0, .1, 2 * SR).astype(np.float32))

def pitch(x):
    """how high the voice of a turn lies: the middle of its tone in Hz (a man 85-180, a woman 160-260, a child 220-400); 0 = too few clear tones in it.
    Tried on 70 clips of Egyptian grown-ups: the men 93-170; the same clips moved up as a child's voice lies: found where they were put; in a noise 8 dB under the voice 1 of 70 was off"""
    x = trim(x); n, h, m = 1024, 256, int(MAX_S * SR)
    if len(x) > m: a = (len(x) - m) // 2; x = x[a:a + m]
    k = 1 + (len(x) - n) // h
    if k < 8: return 0
    f = x[np.arange(n)[None] + h * np.arange(k)[:, None]]; e = (f ** 2).mean(1); w = np.hanning(n); f = f * w; f = f - f.mean(1, keepdims=True)
    p = np.abs(np.fft.rfft(f, 2 * n)) ** 2; q = np.fft.rfftfreq(2 * n, 1 / SR); p[:, (q < 60) | (q > 1500)] = 0       # the tone and its first overtones: neither the room's hum nor the hiss
    r = np.fft.irfft(p)[:, :n]; ww = np.fft.irfft(np.abs(np.fft.rfft(w, 2 * n)) ** 2)[:n]
    r = r / np.maximum(r[:, :1], 1e-12) / np.maximum(ww / ww[0], .1)[None]; a, b = SR // 450, SR // 70; r = r[:, a:b + 1]; top = r.max(1)
    ok = (top > .55) & (e > np.quantile(e, .4))
    if ok.sum() < 8: return 0
    up = np.zeros_like(r, bool); up[:, 1:-1] = (r[:, 1:-1] >= r[:, :-2]) & (r[:, 1:-1] > r[:, 2:]); g = up & (r >= .85 * top[:, None])      # the shortest beat that is nearly as good as the best: not half the tone
    return int(round(SR / float(np.median(np.where(g.any(1), g.argmax(1), r.argmax(1))[ok] + a))))

def join(turns):
    """several turns of the SAME person [(vec, sec), ...] -> one (vec, sec)"""
    t = [(v, s) for v, s in turns if v is not None]
    if not t: return None, 0.0
    return unit(sum(np.float32(s) * np.asarray(v, np.float32) for v, s in t)), min(sum(s for _, s in t), JOIN_S)

# ---- the people of the house

class Print:
    """The voice of one person: the sentences said on purpose in front of the tablet (anchors), and beside them the latest ones learnt by the way,
    which follow a voice that grows. The learnt ones never weigh more than the anchors: a few wrong sentences can't carry the print away."""
    ANCHORS, LEARNT, A_DAY = 20, 12, 2      # at most two learnt a day: one hoarse day or one bad evening can't fill them
    def __init__(s): s.anchors, s.learnt, s._m = [], [], None              # each: (vec, sec, time)
    def __len__(s): return len(s.anchors) + len(s.learnt)
    def add(s, vec, sec, t=None, anchor=True):
        a = s.anchors if anchor else s.learnt; v = unit(vec)
        if v.shape != (384,) or not np.isfinite(v).all(): raise ValueError("not a voice")
        a.append((v, float(sec), float(time.time() if t is None else t))); del a[:-(s.ANCHORS if anchor else s.LEARNT)]; s._m = None
    @property
    def mean(s):
        if s._m is None:
            if not len(s): raise ValueError("an empty print")
            a, b = [unit(np.mean([v for v, _, _ in x], 0)) if x else None for x in (s.anchors, s.learnt)]
            if a is None or b is None: s._m = b if a is None else a
            else: w = min(.5, len(s.learnt) / 8); s._m = unit((1 - w) * a + w * b)      # half from the 4th learnt sentence on
        return s._m
    def dump(s):
        """what goes to the disk: plain JSON, about 1 KB a sentence"""
        f = lambda x: [[base64.b64encode(v.astype("<f2").tobytes()).decode(), round(q, 1), int(t)] for v, q, t in x]
        return {"v": VERSION, "anchors": f(s.anchors), "learnt": f(s.learnt)}
    @classmethod
    def load(c, o):
        if o.get("v") != VERSION: raise ValueError("a print of another model: the sentences must be said again")
        s = c()
        for k in ("anchors", "learnt"): setattr(s, k, [(unit(np.frombuffer(base64.b64decode(b), "<f2").astype(np.float32)), float(q), float(t)) for b, q, t in o.get(k, [])])
        return s

# ---- a voice against the prints: chances, not raw numbers

FIT = (-7.66, -1.08, -1.41, 21.17, -0.36, 0.74)      # chance from likeness, seconds and sentences: fitted on families of open speech sets (RESULTS.md)
GUEST = 0.2       # before anything is heard: how often the one who talks is nobody it knows
SURE = 0.9        # who(): "sure it is him" from this chance on
YES = 0.5         # claim(): he is believed from this chance on
NO, CAUGHT = 0.1, 0.7          # claim(): "no, you are X" when he has at most the first chance of being who he says, and X at least the second
NEVER = 0.0005    # claim(): "no" without a name: at most this chance, and nobody else is likely enough
LEARN_S, LEARN_P = 2.0, 0.5            # a sentence learnt by the way: this much speech at least, and the voice itself agrees this much

def score(vec, sec, house, prior=None, guest=GUEST):
    """{name: chance, ..., None: chance that it is nobody of these}. prior = {name: weight}: what is known without the voice (the face, who is
    at home): 1 = nothing, 9 = nine times likelier than the others, 0 = can't be. guest: raise it when an unknown face is in front"""
    names = [n for n in house if len(house[n])]
    if vec is None or not names: return {**{n: 0.0 for n in names}, None: 1.0}
    l = np.log2(min(max(sec, .5), JOIN_S)) - 1; w = np.array([max(0.0, float((prior or {}).get(n, 1))) for n in names]); u = []
    for n in names:
        m = np.log(min(len(house[n]), 10)) - 1; a0, a1, a2, b0, b1, b2 = FIT
        u.append(a0 + a1 * l + a2 * m + (b0 + b1 * l + b2 * m) * float(house[n].mean @ vec))
    q = np.exp(np.clip(u, -60, 60)) * w / max(w.sum(), 1e-9) * (1 - guest); z = max(q.sum() + guest, 1e-30)
    return {**{n: float(x / z) for n, x in zip(names, q)}, None: float(guest / z)}

def who(vec, sec, house, prior=None, guest=GUEST):
    """("sure" | "maybe", name, chance); ("stranger", None, chance) when nobody of these is the likeliest; ("nothing", None, 0) when there was too little speech"""
    if vec is None: return "nothing", None, 0.0
    p = score(vec, sec, house, prior, guest); n = max(p, key=p.get)
    return ("stranger" if n is None else "sure" if p[n] >= SURE else "maybe"), n, p[n]

def claim(vec, sec, house, said, prior=None, guest=GUEST):
    """he says he is `said` -> ("yes" | "no" | "not sure", who he is by his voice when that is clear, chance that he is `said`).
    Say «no, you are X» only on ("no", X, _). On "not sure" ask for one more sentence and give join() of the two"""
    p = score(vec, sec, house, prior, guest); c = p.get(said, 0.0); n = max((k for k in p if k is not None and k != said), key=p.get, default=None)
    if vec is None or said not in p: return "not sure", None, 0.0
    if c >= YES: return "yes", said, c
    if c <= NO and n is not None and p[n] >= CAUGHT: return "no", n, c
    return ("no" if c <= NEVER else "not sure"), None, c

def learn(house, name, vec, sec, t=None):
    """A sentence whose speaker is known from elsewhere (HIS face alone in front, looking, his lips moving): the print follows his voice as he grows.
    Taken only when the voice agrees too. Never call it on a claim, or with two people in front. -> True when taken"""
    t = time.time() if t is None else t; p = house.get(name)
    if p is None or vec is None or sec < LEARN_S or len(p.anchors) < 3: return False
    if sum(t - x[2] < 86400 for x in p.learnt) >= p.A_DAY or score(vec, sec, house)[name] < LEARN_P: return False
    p.add(vec, sec, t, anchor=False); return True

if __name__ == "__main__":
    import resource
    x = np.sin(np.cumsum(2 * np.pi * (200 + 60 * np.sin(np.arange(5 * SR) / 3000)) / SR)).astype(np.float32) * .1
    for th in (1, 2):
        t = time.perf_counter(); _net = Net(threads=th); ms = [f"model loaded in {(time.perf_counter() - t) * 1e3:.0f} ms"]
        for sec in (1, 3, 5):
            v = []
            for _ in range(12): t = time.perf_counter(); embed(x[:sec * SR]); v.append((time.perf_counter() - t) * 1e3)
            ms.append(f"{sec} s of speech: {min(v):.0f} ms at best, {sorted(v)[6]:.0f} usually")
        print(f"{th} thread{'s' * (th > 1)}: " + ", ".join(ms))
    print(f"memory of the whole program at its highest: {resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024:.0f} MB")
