"""The cameras' own eyes (Dec 22, he asked «ابدأ في تطوير كشف الأشخاص بإنذارات غلط أقل»): a small local person detector
on the NAS (YOLOv4-tiny on OpenCV's DNN, CPU), in its own container like Farida's ears. Each new event clip is looked at
(a few frames, in RAM only) and gets a person score: no paid API, nothing leaves the house, nothing written per event.

First it only watches (cam_set «person_gate» = watch): every event says in the camera log whether a person was seen,
and a daily line counts them, so the false alerts are measured before any is held back. «on» keeps an event with no
person off the TV and Farida (still kept in «الكليبات», marked); «off» doesn't look at all. When the eyes don't answer,
every event goes on as before (fail open: a real person is never lost to a broken detector)."""
import base64, hashlib, json, os, re, subprocess, threading, time, urllib.request

PORT = int(os.environ.get("CAM_EYES_PORT", "8978"))
DIR, HOST_DIR = "/data/eyes", "/volume1/docker/claude-home/data/eyes"
FRAMES = 12         # frames looked at per clip, spread over the event itself (its json's event..event_end)
PERSON_MIN = 0.45   # a frame with a person at least this sure = a person (YOLO's own score)
MIN_FREE_MB = 900   # started only with this much RAM free (never swap pressure on the NAS)

# the model, fetched once by the container and checked by its sha256 (a changed file is refused, never run)
WEIGHTS = ("https://github.com/AlexeyAB/darknet/releases/download/darknet_yolo_v4_pre/yolov4-tiny.weights",
           "cf9fbfd0f6d4869b35762f56100f50ed05268084078805f0e7989efe5bb8ca87")
CFG = ("https://raw.githubusercontent.com/AlexeyAB/darknet/master/cfg/yolov4-tiny.cfg",
       "f858e3724962eedf3ac44e3b6cb3f0c3d9ed067c306bb831f539c578b924c90e")

EYES_PY = r'''# cam-eyes v3 (+ face boxes, /cluster for the album's faces): camera frames -> is there a person (YOLOv4-tiny) and whose faces (YuNet + SFace, Farida's own models), 127.0.0.1 only; keeps nothing
import hashlib, http.server, json, os, sys, threading, time, urllib.request, base64
sys.path.insert(0, "/eyes/py")
import numpy as np, cv2
ST = {"ver": "", "n": 0, "ms": 0}
LOCK = threading.Lock()
M = os.path.join("/eyes", "models")

def fetch(url, sha, name):
    p = os.path.join(M, name)
    if os.path.exists(p) and hashlib.sha256(open(p, "rb").read()).hexdigest() == sha: return p
    os.makedirs(M, exist_ok=True)
    b = urllib.request.urlopen(url, timeout=300).read()
    if hashlib.sha256(b).hexdigest() != sha: raise SystemExit(f"{name}: not the file we checked (sha256)")
    with open(p + ".tmp", "wb") as f: f.write(b)
    os.replace(p + ".tmp", p); return p

def look(jpgs):
    out = []
    for j in jpgs:
        img = cv2.imdecode(np.frombuffer(base64.b64decode(j), np.uint8), cv2.IMREAD_COLOR)
        if img is None: out.append(None); continue
        with LOCK: cls, sc, box = NET.detect(img, confThreshold=0.15, nmsThreshold=0.4)
        best, n, top, bb = 0.0, 0, [], None
        for c, s, bx in zip(list(cls), list(sc), list(box)):
            c, s = int(c[0] if hasattr(c, "__len__") else c), float(s[0] if hasattr(s, "__len__") else s)
            top.append([c, round(s, 2)])
            if c == 0 and s >= 0.25:   # COCO 0 = person
                n += 1
                if s > best: best, bb = s, [int(v) for v in bx]   # (Dec 31) where the clearest one stands: x, y, w, h
        top.sort(key=lambda x: -x[1])
        f = {"p": round(best, 3), "n": n, "o": top[:3], "sz": [int(img.shape[1]), int(img.shape[0])], "y": round(float(img.mean()), 1)}
        if bb: f["b"] = bb
        out.append(f)
    return out

FACE = {"det": None, "rec": None, "mt": 0}
def face_models():
    """YuNet + SFace from /eyes/models (the agent puts there the very files of Farida's APK): her numbers, her people"""
    y, s = os.path.join(M, "yunet.onnx"), os.path.join(M, "sface.onnx")
    if not (os.path.exists(y) and os.path.exists(s)): return False
    mt = os.path.getmtime(y) + os.path.getmtime(s)
    if FACE["mt"] != mt:
        FACE.update(det=cv2.FaceDetectorYN.create(y, "", (320, 320), 0.75, 0.3, 10), rec=cv2.FaceRecognizerSF.create(s, ""), mt=mt)
    return True

def faces(jpgs, min_w):
    """each frame's faces: [{s, w, e}] (e = 128 numbers, unit length, 4 places, as the tablet keeps them)"""
    if not face_models(): return None
    out = []
    for j in jpgs:
        img = cv2.imdecode(np.frombuffer(base64.b64decode(j), np.uint8), cv2.IMREAD_COLOR)
        if img is None: out.append([]); continue
        with LOCK:
            FACE["det"].setInputSize((img.shape[1], img.shape[0])); _, f = FACE["det"].detect(img)
            got = []
            for x in ([] if f is None else f):
                if x[2] < min_w: continue
                e = FACE["rec"].feature(FACE["rec"].alignCrop(img, x)).flatten()
                n = float(np.linalg.norm(e)) or 1.0
                got.append({"s": round(float(x[14]), 3), "w": int(x[2]), "b": [int(x[0]), int(x[1]), int(x[2]), int(x[3])],
                            "e": [round(float(v) / n, 4) for v in e]})
        out.append(got)
    return out

def cluster(es, th):
    """faces (int8 numbers, base64) -> one group number each: a face joins the group whose middle is nearest when at
    least th alike, else starts one; then each face goes again to its nearest middle (a second pass)"""
    X = np.stack([np.frombuffer(base64.b64decode(e), np.int8).astype(np.float32) for e in es])
    X /= np.maximum(np.linalg.norm(X, axis=1, keepdims=True), 1e-6)
    C, S, lab = [], [], np.zeros(len(X), np.int32)
    for i, x in enumerate(X):
        if C:
            sims = np.stack(C) @ x; j = int(np.argmax(sims))
            if sims[j] >= th:
                S[j] += x; C[j] = S[j] / np.linalg.norm(S[j]); lab[i] = j; continue
        S.append(x.copy()); C.append(x.copy()); lab[i] = len(C) - 1
    if C:
        sims = X @ np.stack(C).T; best = sims.argmax(1)
        lab = np.where(sims[np.arange(len(X)), best] >= th, best, lab)
    return [int(v) for v in lab]

class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _send(self, code, o):
        b = json.dumps(o).encode(); self.send_response(code)
        self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if self.path == "/ping": return self._send(200, {"ok": True, "ver": ST["ver"], "n": ST["n"], "ms": ST["ms"]})
        self._send(404, {})
    def do_POST(self):
        if self.path not in ("/look", "/faces", "/cluster"): return self._send(404, {})
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if not 0 < n <= 16_000_000: return self._send(413, {"error": "size"})
            o = json.loads(self.rfile.read(n)); jpgs = o.get("jpgs") or []
            if self.path == "/cluster":
                es = o.get("e") or []
                if not isinstance(es, list) or len(es) > 60000: return self._send(400, {"error": "e"})
                t = time.time(); r = cluster(es, float(o.get("th") or 0.45)) if es else []
                return self._send(200, {"labels": r, "ms": int((time.time() - t) * 1000)})
            if not isinstance(jpgs, list) or len(jpgs) > 24: return self._send(400, {"error": "jpgs"})
            t = time.time()
            if self.path == "/faces":
                r = faces(jpgs, int(o.get("min_w") or 36))
                if r is None: return self._send(503, {"error": "no face models"})
            else: r = look(jpgs)
            ST["n"] += 1; ST["ms"] = int((time.time() - t) * 1000)
            self._send(200, {"frames": r, "ms": ST["ms"]})
        except Exception as e: self._send(500, {"error": str(e)[:200]})

if __name__ == "__main__":
    with open(__file__, "rb") as fh: ST["ver"] = hashlib.sha256(fh.read()).hexdigest()[:12]
    cv2.setNumThreads(2)
    w = fetch(os.environ["W_URL"], os.environ["W_SHA"], "yolov4-tiny.weights")
    c = fetch(os.environ["C_URL"], os.environ["C_SHA"], "yolov4-tiny.cfg")
    NET = cv2.dnn_DetectionModel(w, c); NET.setInputParams(size=(416, 416), scale=1 / 255.0, swapRB=True)
    http.server.ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("EYES_PORT", "8978"))), H).serve_forever()
'''
VER = hashlib.sha256(EYES_PY.encode("utf-8")).hexdigest()[:12]

# One ssh, like the ears: a container that runs but doesn't answer yet is installing / fetching: left alone unless
# __FORCE__. The install goes to py.new and becomes py only once whole; --memory-swap = --memory (never swaps);
# cpu-shares 256: the cameras' copies and Farida's ears win the CPU.
RUN = r"""export PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin:/var/packages/Docker/target/usr/bin
D=__DIR__
if [ "__FORCE__" != 1 ] && [ "$(docker inspect -f '{{.State.Running}}' cam-eyes 2>/dev/null)" = true ]; then echo "running, not answering yet: $(docker ps -a --filter name=cam-eyes --format '{{.Status}}') :: $(docker logs --tail 4 cam-eyes 2>&1 | tr '\n' ' ' | tail -c 300)"; exit 0; fi
docker rm -f cam-eyes >/dev/null 2>&1
docker run -d --name cam-eyes --restart unless-stopped --network host --memory 600m --memory-swap 600m --cpus 2 --cpu-shares 256 \
  -e EYES_PORT=__PORT__ -e W_URL=__WURL__ -e W_SHA=__WSHA__ -e C_URL=__CURL__ -e C_SHA=__CSHA__ -e PIP_NO_CACHE_DIR=1 -v $D:/eyes python:3.11-slim \
  sh -c '[ -f /eyes/py/.ok ] || { rm -rf /eyes/py /eyes/py.new && pip install -q --target /eyes/py.new opencv-python-headless==4.10.0.84 "numpy<2.1" && touch /eyes/py.new/.ok && mv /eyes/py.new /eyes/py; }; exec python -u /eyes/eyes.py' 2>&1 | tail -2
"""

ST = {"ok": False, "t": 0.0, "start": 0.0, "down": 0.0, "ver": "", "err": "", "redo": "", "looked": 0}
_lock = threading.Lock()


def ping(timeout=2):
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/ping", timeout=timeout) as r: o = json.load(r)
        ST.update(ok=True, t=time.time(), ver=re.sub(r"[^0-9a-f]", "", str(o.get("ver") or ""))[:16])
        return True
    except Exception:
        ST["ok"] = False; return False


def _mem_free_mb():
    try:
        for line in open("/proc/meminfo"):
            if line.startswith("MemAvailable:"): return int(line.split()[1]) // 1024
    except (OSError, ValueError, IndexError): pass
    return None


def ensure(diag, force=False, run=subprocess.run):
    """The eyes' container runs THIS eyes.py (a start at most every 20 min; the first installs OpenCV and fetches the
    model once, ~80 MB onto volume1; after that nothing is written). Not started with too little RAM free."""
    if not _lock.acquire(blocking=False): return ST["ok"]
    try:
        up = ping(); old = up and ST["ver"] != VER
        now = time.time()
        if up and not old and not force: ST["down"] = 0.0; return True
        if up: ST["down"] = 0.0
        elif not ST["down"]: ST["down"] = now
        if old and not force and ST["redo"] == VER: ST["err"] = "still an older eyes.py after it was made again"; return True
        if not force and now - ST["start"] < 20 * 60: return up
        ST["start"] = now
        os.makedirs(DIR, exist_ok=True)
        p = os.path.join(DIR, "eyes.py")
        try:
            with open(p, encoding="utf-8") as fh: same = fh.read() == EYES_PY
        except OSError: same = False
        if not same:
            with open(p + ".tmp", "w", encoding="utf-8") as fh: fh.write(EYES_PY)
            os.replace(p + ".tmp", p)
        hard = force or old or not same or (not up and now - ST["down"] > 3600)
        free = _mem_free_mb()
        if hard and free is not None and free < MIN_FREE_MB:
            ST["err"] = f"only {free} MB RAM free"; diag(f"camera eyes: not started, only {free} MB RAM free"); return up
        if old: ST["redo"] = VER
        cmd = (RUN.replace("__DIR__", HOST_DIR).replace("__PORT__", str(PORT)).replace("__FORCE__", "1" if hard else "0")
               .replace("__WURL__", WEIGHTS[0]).replace("__WSHA__", WEIGHTS[1]).replace("__CURL__", CFG[0]).replace("__CSHA__", CFG[1]))
        out = run(["ssh", "-o", "BatchMode=yes", "nas", cmd], capture_output=True, text=True, errors="replace", timeout=120)
        said = ((out.stdout or "") + (out.stderr or "")).strip()[-120:]
        said = ((out.stdout or "") + (out.stderr or "")).strip()[-400:]
        if "running, not answering" in said:
            ST["err"] = "starting (installing / fetching the model)"
            if not ST.get("told"): ST["told"] = 1; diag(f"camera eyes: {said}")   # once per agent start: what docker says
        else: diag(f"camera eyes: started ({said[-160:]})")
        return False
    except Exception as e:
        ST["err"] = str(e)[:120]; diag(f"camera eyes: start failed: {e}"); return False
    finally: _lock.release()


def frames(path, dur, n=FRAMES, ss=0.0):
    """n JPEG frames spread over `dur` s of a clip from `ss` (960 wide: a person far off stays big enough), from ffmpeg
    straight into RAM."""
    dur = max(1.0, float(dur or 0))
    r = subprocess.run(["nice", "-n", "10", "ffmpeg", "-v", "error", "-ss", f"{max(0.0, float(ss or 0)):.2f}", "-t", f"{dur:.2f}", "-i", path,
                        "-vf", f"fps={n / dur:.4f},scale=960:-2",
                        "-frames:v", str(n), "-q:v", "5", "-f", "image2pipe", "-c:v", "mjpeg", "-"], capture_output=True, timeout=120)
    b, out, i = r.stdout, [], 0
    while True:   # split the JPEGs at their start / end marks
        s = b.find(b"\xff\xd8", i)
        if s < 0: break
        e = b.find(b"\xff\xd9", s)
        if e < 0: break
        out.append(b[s:e + 2]); i = e + 2
    return out


def look(jpgs, timeout=60):
    """[{p, n}] per frame from the eyes, or None when they don't answer."""
    if not jpgs: return None
    body = json.dumps({"jpgs": [base64.b64encode(j).decode() for j in jpgs]}).encode()
    try:
        req = urllib.request.Request(f"http://127.0.0.1:{PORT}/look", body, {"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=timeout) as r: o = json.load(r)
        ST["looked"] += 1
        return o.get("frames")
    except Exception as e:
        ST["err"] = f"look: {str(e)[:100]}"; return None


FACE_MIN_W = 36     # a face narrower than this (pixels, in the 960-wide frame) is too small to be sure who it is
SAME = 0.363        # SFace's cosine for «the same person» (OpenCV Zoo), the tablet's very threshold (faces-core.js)


def face_models_from_apk(apk, mk=os.makedirs):
    """Farida's YuNet + SFace, out of the APK the NAS already keeps for the tablet, into DIR/models: the same files, so
    the same numbers as hers. Written only when they differ (a new APK with new models: rare). → "ok" / why not."""
    import zipfile, zlib
    try:
        with zipfile.ZipFile(apk) as z:
            for nm in ("yunet.onnx", "sface.onnx"):
                zi = z.getinfo("assets/vendor/" + nm); dst = os.path.join(DIR, "models", nm)
                try:
                    with open(dst, "rb") as fh: same = zlib.crc32(fh.read()) == zi.CRC
                except OSError: same = False
                if same: continue
                mk(os.path.dirname(dst), exist_ok=True)
                with z.open(zi) as src, open(dst + ".tmp", "wb") as out: out.write(src.read())
                os.replace(dst + ".tmp", dst)
        return "ok"
    except (OSError, KeyError, zipfile.BadZipFile) as e: return f"{type(e).__name__}: {str(e)[:80]}"


def look_faces(jpgs, timeout=90, min_w=FACE_MIN_W):
    """[[{s, w, b, e}]] per frame, or None when the eyes / their face models don't answer."""
    if not jpgs: return None
    body = json.dumps({"jpgs": [base64.b64encode(j).decode() for j in jpgs], "min_w": int(min_w)}).encode()
    try:
        req = urllib.request.Request(f"http://127.0.0.1:{PORT}/faces", body, {"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=timeout) as r: return json.load(r).get("frames")
    except Exception as e:
        ST["err"] = f"faces: {str(e)[:100]}"; return None


def _cos(a, b):
    d = na = nb = 0.0
    for x, y in zip(a, b): d += x * y; na += x * x; nb += y * y
    return d / ((na * nb) ** 0.5) if na and nb else 0.0


def who(frames_faces, people, th=SAME):
    """(ids of the people seen, how many faces matched no one): each face to the person with the best look over all
    their looks (the tablet's `match`), only at ≥ th; one person once, and one stranger once (the same face in many
    frames is one)."""
    ids, strangers = who_faces(frames_faces, people, th)
    return ids, len(strangers)


def who_faces(frames_faces, people, th=SAME):
    """(ids, the strangers: [{"e", "fi": its frame, "b": its box}], the widest look of each kept)"""
    ids, strangers = [], []
    for fi, fr in enumerate(frames_faces or []):
        for f in fr or []:
            e = f.get("e") if isinstance(f, dict) else None
            if not (isinstance(e, list) and len(e) == 128): continue
            best, bs = None, -1.0
            for p in people or []:
                for pe in (p.get("emb") or []) if isinstance(p, dict) else []:
                    if isinstance(pe, list) and len(pe) == 128:
                        c = _cos(e, pe)
                        if c > bs: bs, best = c, p
            if best is not None and bs >= th:
                if best.get("id") not in ids: ids.append(best.get("id"))
            else:
                same = next((x for x in strangers if _cos(e, x["e"]) >= th), None)
                if same is None: strangers.append({"e": e, "fi": fi, "b": f.get("b"), "w": int(f.get("w") or 0)})
                elif int(f.get("w") or 0) > same["w"]: same.update(e=e, fi=fi, b=f.get("b"), w=int(f.get("w") or 0))
    return ids, strangers


def verdict(fr):
    """(person?, best score, frames with a person) from look()'s answer; person None = the eyes couldn't tell."""
    good = [f for f in (fr or []) if isinstance(f, dict)]
    if not good: return None, 0.0, 0
    best = max(float(f.get("p") or 0) for f in good)
    hits = sum(1 for f in good if float(f.get("p") or 0) >= PERSON_MIN)
    return hits >= 1, round(best, 2), hits


Q = 320.0   # a face's 128 numbers (unit length, each well under ±0.4) as int8: ×320, the album keeps 128 bytes a face


def q8(e):
    """128 floats → base64 of 128 int8 (×Q, clipped)."""
    return base64.b64encode(bytes(max(-127, min(127, int(round(float(v) * Q)))) & 0xFF for v in e)).decode()


def dq8(b):
    """base64 int8 → 128 floats (unit length again)."""
    v = [(x - 256 if x > 127 else x) / Q for x in base64.b64decode(b)]
    n = sum(x * x for x in v) ** 0.5 or 1.0
    return [round(x / n, 4) for x in v]


def cluster(es, th=0.45, timeout=300):
    """group numbers for the album's faces (q8 strings) from the eyes, or None when they don't answer."""
    if not es: return []
    body = json.dumps({"e": es, "th": th}).encode()
    try:
        req = urllib.request.Request(f"http://127.0.0.1:{PORT}/cluster", body, {"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=timeout) as r: return json.load(r).get("labels")
    except Exception as e:
        ST["err"] = f"cluster: {str(e)[:100]}"; return None
