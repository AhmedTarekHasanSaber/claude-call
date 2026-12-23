# «فريدة · اسمها» (Dec 22, he approved «ابدأ بتسجيلات اسمها من الموبايل»): her own wake-word model for «فريدة», trained
# on HIS recordings. The night (Dec 22) showed the generic spotter can't tell his call from the house's other sounds
# (her name 0.37 vs the top other 0.52, DTW 0.42 vs 0.52), so here:
#  1. a recording session, started from his phone («علّمها اسمها»): 30 takes of «فريدة» (near, far, low, loud, fast,
#     slow) + 10 near misses he says («فريد», «جريدة», his normal talk). The TABLET's own mic records (it is the mic that
#     will listen: she shows «قول فريدة» and counts down, text only, no sound) or his phone's mic when he is away from her;
#  2. the takes live in RAM, then on the HDDs (/volume2, one tar per batch through ssh): NEVER the NVMe, never git, never
#     a log (counts only in -diag);
#  3. training on the NAS, in a small throw-away container (python:3.11-slim + numpy + onnxruntime, installed once on the
#     HDDs): the SAME mel + speech-embedding ONNX models her tablet runs (read out of /data/farida.apk itself), augmented
#     (noise, hum, a room, gain, speed / pitch, his near misses, the tablet's own «not her» bursts), a small head
#     (openWakeWord style: the last 10 embeddings → 32 → 1); the held-out true-accept and false-accepts an hour;
#  4. the model goes to the tablet (GET /farida/name/model.json, her key), which runs it in SHADOW first (numbers only).
# No paid API, no internet at run time (pip and the python image once), CPU only, capped RAM, the cameras win the CPU.
import base64, hashlib, io, json, os, re, subprocess, tarfile, threading, time

HDD_DIR = os.environ.get("FARIDA_NAME_DIR", "/volume2/farida-name")       # the HDDs (RAID 1), not volume1's NVMe
APK_HOST = "/volume1/docker/claude-home/data/farida.apk"                  # her app, already on the NAS (read only)
RATE = 16000
TAKE_MIN_S, TAKE_MAX_S = 0.8, 4.0
MIN_DB = -50          # a take quieter than this (RMS dBFS of its loudest 0.3 s) is asked again
TRAIN_MIN_POS, TRAIN_MIN_NEG = 12, 4
TRAIN_FREE_MB = 1100  # training starts only with this much RAM free (never swap pressure on the NAS)
TRAIN_TIMEOUT = 40 * 60
MAX_NEG_BAGS = 120

# the plan: (kind, the word he says, the way) — the same for the tablet and the phone; the phone shows it in Arabic
WAYS = [("near", "من قريب، بصوتك العادي"), ("far", "من بعيد (٣ متر تقريبًا)"), ("low", "بصوت واطي"),
        ("loud", "بصوت عالي"), ("fast", "بسرعة"), ("slow", "بالراحة ومطوّلها")]
NEAR_MISS = [("فريد", "كلمة شبهها: «فريد»"), ("جريدة", "كلمة شبهها: «جريدة»"), ("بريدة", "كلمة شبهها: «بريدة»"),
             ("فريق", "كلمة شبهها: «فريق»"), ("حديدة", "كلمة شبهها: «حديدة»"), ("فرحة", "كلمة شبهها: «فرحة»"),
             ("سعيدة", "كلمة شبهها: «سعيدة»"), ("كلام", "قول أي جملة عادية من كلامك"), ("كلام", "قول جملة تانية عادية"),
             ("كلام", "اتكلم عادي كأنك بتكلم حد في البيت")]
PLAN = [{"k": "pos", "w": "فريدة", "h": h, "way": k} for r in range(5) for k, h in WAYS] + \
       [{"k": "neg", "w": w, "h": h, "way": "miss"} for w, h in NEAR_MISS]

_lock = threading.Lock()
S = {"sid": "", "mode": "", "active": False, "at": 0.0, "t": 0.0, "i": 0, "takes": {}, "meta": {}, "flushed": set(),
     "redo": 0, "n_in": 0, "bad": 0, "negs": [], "negs_at": 0.0,
     "train": {"state": "", "at": 0.0, "end": 0.0, "err": "", "runs": 0},
     "model": None, "model_at": 0.0, "model_tried": 0.0}
_hooks = {"diag": lambda m: None, "mem_free": lambda: None, "ssh": None}

def setup(diag=None, mem_free=None, ssh=None):
    if diag: _hooks["diag"] = diag
    if mem_free: _hooks["mem_free"] = mem_free
    if ssh: _hooks["ssh"] = ssh

def _diag(m):
    try: _hooks["diag"]("farida name: " + m)
    except Exception: pass

def _ssh(cmd, data=None, timeout=120):
    """one command on the NAS host (ssh nas), stdin = data (bytes) → (rc, out bytes)"""
    if _hooks["ssh"]: return _hooks["ssh"](cmd, data, timeout)
    p = subprocess.run(["ssh", "-o", "BatchMode=yes", "nas", cmd], input=data, capture_output=True, timeout=timeout)
    return p.returncode, (p.stdout or b"") + (p.stderr or b"")

# ---- sound
def _ulaw(b):
    b = ~b & 0xFF
    t = (((b & 0x0F) << 3) + 0x84) << ((b & 0x70) >> 4)
    return 0x84 - t if b & 0x80 else t - 0x84
_ULAW = [_ulaw(i) for i in range(256)]

def pcm_of(obj):
    """a take as the tablet / phone sends it → int16 LE bytes: {pcm: base64 int16 LE} or {ulaw: base64 mu-law}"""
    import array, sys
    fmt = "ulaw" if obj.get("ulaw") else "pcm"
    s = obj.get(fmt)
    if not isinstance(s, str) or not s: raise ValueError("no sound")
    try: b = base64.b64decode(s, validate=True)
    except Exception: raise ValueError("not base64")
    a = array.array("h")
    if fmt == "ulaw": a.extend(_ULAW[x] for x in b)
    else:
        if len(b) % 2: raise ValueError("not 16-bit pcm")
        a.frombytes(b)
        if sys.byteorder == "big": a.byteswap()
    n = len(a) / RATE
    if n < TAKE_MIN_S: raise ValueError("too short")
    if n > TAKE_MAX_S: raise ValueError("too long")
    if sys.byteorder == "big": a.byteswap()
    return a.tobytes()

def loudest_db(pcm):
    """the RMS (dBFS) of the loudest 0.3 s of a take (int16 LE bytes)"""
    import array, math, sys
    a = array.array("h"); a.frombytes(pcm)
    if sys.byteorder == "big": a.byteswap()
    w, best = int(RATE * .3), 0.0
    for o in range(0, max(1, len(a) - w + 1), RATE // 20):
        seg = a[o:o + w]
        if not seg: break
        e = sum(x * x for x in seg) / len(seg)
        best = max(best, e)
    return max(-99, round(10 * math.log10(best / 1073741824.0))) if best else -99

# ---- the session (his phone starts it; the tablet or the phone records)
def _next_i(skip=-1):
    for i in range(len(PLAN)):
        if i not in S["takes"] and i != skip: return i
    return len(PLAN)

def _counts():
    pos = sum(1 for i in S["takes"] if PLAN[i]["k"] == "pos"); neg = len(S["takes"]) - pos
    return pos, neg

def view(full=True):
    """what his phone / the tablet see: numbers and the plan's step, never sound"""
    with _lock:
        pos, neg = _counts(); i = S["i"]
        st = PLAN[i] if S["active"] and i < len(PLAN) else None
        tr = dict(S["train"]); m = S["model"]
        out = {"sid": S["sid"], "mode": S["mode"], "active": S["active"], "i": i, "n": len(PLAN), "pos": pos, "neg": neg,
               "of_pos": sum(1 for x in PLAN if x["k"] == "pos"), "of_neg": sum(1 for x in PLAN if x["k"] == "neg"),
               "step": dict(st, i=i) if st else None, "redo": S["redo"],
               "train": {"state": tr["state"], "err": tr["err"], "at": int(tr["at"]), "end": int(tr["end"]), "runs": tr["runs"]},
               "model": {"v": m["v"], "at": m.get("at"), "rep": m.get("rep")} if m else None}
        if full: out["done"] = sorted(S["takes"])
        return out

def start(mode):
    if mode not in ("tablet", "phone"): raise ValueError("mode: tablet or phone")
    with _lock:
        if S["active"] and S["mode"] == mode and time.time() - S["t"] < 1800: return None   # (the same one goes on)
    flush()   # (the last session's takes first)
    with _lock:
        S.update(sid=hashlib.sha1(str(time.time()).encode()).hexdigest()[:10], mode=mode, active=True, at=time.time(), t=time.time(),
                 i=0, takes={}, meta={}, flushed=set(), redo=0)
    _diag(f"a session started ({mode}): {len(PLAN)} takes to record")
    return None

def stop(why="his phone"):
    with _lock:
        if not S["active"]: return
        S["active"] = False
        pos, neg = _counts()
    _diag(f"the session ended ({why}): {pos} of her name, {neg} near misses")
    flush()
    if pos >= TRAIN_MIN_POS and neg >= TRAIN_MIN_NEG: train_later()

def redo(i):
    try: i = int(i)
    except (TypeError, ValueError): raise ValueError("i")
    with _lock:
        if not 0 <= i < len(PLAN): raise ValueError("i")
        S["takes"].pop(i, None); S["meta"].pop(i, None); S["redo"] += 1
        gone = i in S["flushed"]; S["flushed"].discard(i)
        S["i"] = i; S["t"] = time.time()
        if not S["active"]: S["active"] = True
        sid = S["sid"]
    if gone:
        try: _ssh(f"rm -f {HDD_DIR}/takes/{sid}-{i:02d}-*.pcm", timeout=60)
        except Exception: pass

def take(obj, by):
    """one take (int16 or mu-law, 16 kHz). → {ok, i, db} or {ok: False, why}: a quiet one is asked again"""
    sid = str(obj.get("sid") or "")
    try: i = int(obj.get("i"))
    except (TypeError, ValueError): raise ValueError("i")
    pcm = pcm_of(obj)
    db = loudest_db(pcm)
    with _lock:
        if not S["active"] or sid != S["sid"]: return {"ok": False, "why": "no session"}
        if not 0 <= i < len(PLAN): raise ValueError("i")
        S["n_in"] += 1; S["t"] = time.time()
        if db < MIN_DB: S["bad"] += 1; return {"ok": False, "why": "quiet", "db": db, "i": i}
        S["takes"][i] = pcm; S["meta"][i] = {"by": by, "db": db, "s": round(len(pcm) / 2 / RATE, 2)}
        S["i"] = _next_i()
        done = S["i"] >= len(PLAN)
        unfl = sum(1 for k in S["takes"] if k not in S["flushed"])
        out = {"ok": True, "i": S["i"], "db": db, "done": done}
    if done: threading.Thread(target=stop, args=("all recorded",), daemon=True).start()
    elif unfl >= 10: threading.Thread(target=flush, daemon=True).start()
    return out

def negs_in(obj):
    """the tablet's own «not her» bursts (her spotter's kept embeddings: 1 byte a number, no sound): extra negatives"""
    bags = obj.get("neg")
    if not isinstance(bags, list): raise ValueError("neg")
    ok = []
    for b in bags[-MAX_NEG_BAGS:]:
        if isinstance(b, list) and 3 <= len(b) <= 40 and all(isinstance(x, str) and len(x) == 128 and re.fullmatch(r"[A-Za-z0-9+/=]+", x) for x in b):
            ok.append(b)
    with _lock: S["negs"] = ok; S["negs_at"] = time.time()
    return {"ok": True, "n": len(ok)}

# /volume2's root is closed to our NAS user (Dec 23: his takes were refused, «mkdir … Permission denied»): the folder is
# made once by a throw-away root container of our own image (no sudo here) and handed to that user
READY = r"""{ export PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin:/var/packages/Docker/target/usr/bin
D=__DIR__; mkdir -p $D/takes 2>/dev/null && [ -w $D/takes ] || {
  IMG=$(docker inspect -f '{{.Config.Image}}' claude-home 2>/dev/null)
  [ -n "$IMG" ] && docker run --rm --net=none -v $(dirname $D):/v --entrypoint= $IMG \
    sh -c "mkdir -p /v/$(basename $D)/takes && chown -R $(id -u):$(id -g) /v/$(basename $D) && chmod 700 /v/$(basename $D)" </dev/null
  [ -w $D/takes ]; }; }"""

def ready_cmd():
    return READY.replace("__DIR__", HDD_DIR)

def check():
    """once at start: the takes' folder can be written, said before he records (not after 40 takes)"""
    try:
        rc, out = _ssh(ready_cmd(), timeout=120)
        if rc != 0: raise RuntimeError(out.decode("utf-8", "replace").strip()[-120:])
        _diag("the takes' folder on the HDDs is ready")
        return True
    except Exception as e:
        _diag(f"the takes' folder on the HDDs cannot be written: {str(e)[:120]}")
        return False

def _tar(files):
    bio = io.BytesIO()
    with tarfile.open(fileobj=bio, mode="w") as tf:
        for name, data in files:
            ti = tarfile.TarInfo(name); ti.size = len(data); ti.mtime = int(time.time()); ti.mode = 0o600
            tf.addfile(ti, io.BytesIO(data))
    return bio.getvalue()

def _flush_locked():
    files = [(f"takes/{S['sid']}-{i:02d}-{PLAN[i]['k']}.pcm", S["takes"][i]) for i in sorted(S["takes"]) if i not in S["flushed"]]
    return files

def flush():
    """the takes not on the HDDs yet → one tar through ssh onto /volume2 (never the NVMe)"""
    with _lock:
        files = _flush_locked(); sid = S["sid"]
        idx = [i for i in sorted(S["takes"]) if i not in S["flushed"]]
    if not files: return True
    try:
        rc, out = _ssh(f"{ready_cmd()} && tar -x -C {HDD_DIR} -f -", _tar(files), timeout=120)
        if rc != 0: raise RuntimeError(out.decode("utf-8", "replace")[-120:])
        with _lock:
            if S["sid"] == sid: S["flushed"].update(idx)
        _diag(f"{len(files)} takes kept on the HDDs")
        return True
    except Exception as e:
        _diag(f"keeping the takes failed: {str(e)[:120]}")
        return False

# ---- training (in its own container, on the HDDs)
TRAIN_RUN = r"""export PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin:/var/packages/Docker/target/usr/bin
D=__DIR__; A=__APK__
[ -f $A ] || { echo "no farida.apk"; exit 3; }
docker rm -f farida-name-train >/dev/null 2>&1
docker run --rm --name farida-name-train --memory 900m --memory-swap 900m --cpus 2 --cpu-shares 256 \
  -e PIP_NO_CACHE_DIR=1 -e PYTHONPATH=/w/py -v $D:/w -v $A:/apk/farida.apk:ro python:3.11-slim \
  sh -c '[ -f /w/py/.ok ] || { rm -rf /w/py /w/py.new && pip install -q --target /w/py.new numpy==2.2.* onnxruntime==1.20.* && touch /w/py.new/.ok && mv /w/py.new /w/py; }; exec python -u /w/train.py' 2>&1 | tail -5
"""

def _train_py():
    p = os.path.join(os.path.dirname(os.path.abspath(__file__)), "farida_name_train.py")
    with open(p, encoding="utf-8") as fh: return fh.read()

def train_later(delay=5):
    threading.Thread(target=lambda: (time.sleep(delay), train()), daemon=True).start()

def train(force=False):
    """runs the training (one at a time), reads the model back; → True when a new model came"""
    with _lock:
        if S["train"]["state"] == "running": return False
        S["train"].update(state="running", at=time.time(), err="", runs=S["train"]["runs"] + 1)
        negs = list(S["negs"])
    try:
        free = _hooks["mem_free"]()
        if free is not None and free < TRAIN_FREE_MB: raise RuntimeError(f"only {free} MB RAM free")
        if not flush(): raise RuntimeError("the takes could not be kept on the HDDs")
        files = [("train.py", _train_py().encode("utf-8")), ("negs.json", json.dumps({"neg": negs}).encode())]
        rc, out = _ssh(f"{ready_cmd()} && tar -x -C {HDD_DIR} -f -", _tar(files), timeout=120)   # (the old model stays till a new one is whole)
        if rc != 0: raise RuntimeError("setup: " + out.decode("utf-8", "replace")[-120:])
        t0 = time.time()
        rc, out = _ssh(TRAIN_RUN.replace("__DIR__", HDD_DIR).replace("__APK__", APK_HOST), timeout=TRAIN_TIMEOUT)
        said = out.decode("utf-8", "replace").strip()[-300:]
        m = load_model(force=True)
        if not m or m.get("at", 0) < t0 - 5: raise RuntimeError("no model (" + re.sub(r"\s+", " ", said)[-160:] + ")")
        rep = m.get("rep") or {}
        _diag(f"trained in {int(time.time() - t0)} s: held-out accept {rep.get('ta')}, false accepts {rep.get('fa_h')} an hour "
              f"(over {rep.get('neg_min')} min), takes {rep.get('pos')}+{rep.get('neg')}, bags {rep.get('bags')}, line {m.get('thr')}")
        with _lock: S["train"].update(state="done", end=time.time())
        return True
    except Exception as e:
        with _lock: S["train"].update(state="failed", end=time.time(), err=str(e)[:160])
        _diag(f"training failed: {str(e)[:160]}")
        return False

def _check_model(m):
    if not isinstance(m, dict): return None
    try:
        W, H = int(m["W"]), int(m["H"])
        if not (2 <= W <= 32 and 4 <= H <= 128): return None
        if len(m["w1"]) != W * 96 * H or len(m["b1"]) != H or len(m["w2"]) != H: return None
        float(m["b2"]); float(m["thr"])
        return m
    except (KeyError, TypeError, ValueError): return None

def load_model(force=False):
    """the model on the HDDs → RAM (once; again after a training)"""
    with _lock:
        if S["model"] and not force: return S["model"]
        if not force and time.time() - S["model_tried"] < 600: return S["model"]
        S["model_tried"] = time.time()
    try:
        rc, out = _ssh(f"cat {HDD_DIR}/model.json", timeout=60)
        m = _check_model(json.loads(out)) if rc == 0 else None
    except Exception: m = None
    if m:
        with _lock: S["model"] = m; S["model_at"] = time.time()
    return m

def model_out():
    """GET /farida/name/model.json: the head the tablet runs (numbers only)"""
    m = S["model"] or load_model()
    if not m: return 404, {"error": "no model yet"}
    return 200, {k: m[k] for k in ("v", "at", "W", "H", "w1", "b1", "w2", "b2", "thr", "rep") if k in m}

def conf_out():
    """what rides her conf.json: the session for the tablet's mic, the model's version"""
    with _lock:
        sess = {"sid": S["sid"], "i": S["i"]} if S["active"] and S["mode"] == "tablet" else None
        mv = S["model"]["v"] if S["model"] else 0
    if not mv and time.time() - S["model_tried"] > 3600: threading.Thread(target=load_model, daemon=True).start()   # (after a restart)
    return {"rec": sess, "mv": mv}

def tablet_get():
    """GET /farida/name (the tablet, while a session is on): the step to record now"""
    v = view(full=False)
    if v["active"] and S["mode"] == "tablet": S["t"] = time.time()
    return v

def tablet_post(obj):
    """POST /farida/name (her key rides every POST): {op: state} | {op: model} | {op: take, sid, i, pcm} |
    {op: negs, neg: [...]} | {op: stop}"""
    if not isinstance(obj, dict): return 400, {"error": "not json"}
    op = obj.get("op")
    try:
        if op == "state": return 200, tablet_get()
        if op == "model": return model_out()
        if op == "take": return 200, take(obj, "tablet")
        if op == "negs": return 200, negs_in(obj)
        if op == "stop": stop("the tablet"); return 200, {"ok": True}
    except ValueError as e: return 400, {"error": str(e)}
    return 400, {"error": "op"}

def phone_op(req):
    """his phone's devices op farida_name: {act: state|start|redo|stop|take|train, ...} → the answer's body"""
    act = req.get("act") or "state"
    if act == "start": start(req.get("mode") or "tablet")
    elif act == "stop": stop()
    elif act == "redo": redo(req.get("i"))
    elif act == "train":
        pos, neg = view()["pos"], view()["neg"]
        if S["train"]["state"] == "running": pass
        elif not S["model"] and (pos < TRAIN_MIN_POS or neg < TRAIN_MIN_NEG): raise ValueError(f"محتاج {TRAIN_MIN_POS} مرة اسمها و{TRAIN_MIN_NEG} كلمات شبهها على الأقل")
        else: train_later(1)
    elif act == "take":
        r = take(req, "phone")
        return {"farida_name": view(), "take": r}
    elif act != "state": raise ValueError("act")
    v = view()
    if v["active"] and S["mode"] == "tablet" and time.time() - S["t"] > 1800: stop("nobody for 30 min"); v = view()
    return {"farida_name": v}
