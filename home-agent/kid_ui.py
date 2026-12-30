"""The young ones' apps' screens, kept by the house (Dec 30, his core rule «أي ابديت … يتعمل في الواجهة … بس الحاجات
الضرورية جدا جدا APK»): Malika's (koky-phone) and Layan's (layan-phone) page and Farida's talking part come from here on
the home Wi-Fi (and through Tailscale away), so a change to what they show needs no new APK. Each app lists its files in
its own `<app>/ui.json` in git ({"min": <APK versionCode>, "files": {"<served path>": {"src": "<path in the repo>",
"sha256": …}}}, written by tools/kid_ui_release.py after the app's own tests: a file changed on main by another project
is NOT taken until that app's thread releases its list again, and a set half-way through a push never matches); the house takes them from GitHub
every 10 minutes by ETag (a file that didn't change costs a 304, nothing else), keeps them in RAM only (never on the
NVMe; after a restart they are taken again), and gives:
  GET /cc/kidui/<app>/manifest.json  → {"files": {"<path>": "<sha256>"}, "min": …, "t": …}   (the app takes only what changed;
                                        it trusts this list only when it came through its own Tailscale)
  GET /cc/kidui/<app>/<path>          → the file
The APK keeps its own copy as the fallback: the house unreachable or a file missing = the screen it came with."""
import hashlib, hmac, json, re, threading, time, urllib.error, urllib.request

REPO = "AhmedTarekHasanSaber/claude-call"
APPS = {"koky": "koky-phone/ui.json", "layan": "layan-phone/ui.json"}
MAX = 2 * 1024 * 1024   # one file at most (face.js is ~70 KB)
_lock = threading.Lock()
_mem = {}    # app → {"files": {path: bytes}, "sha": {path: hex}, "t": time}
_tags = {}   # repo path → (etag, bytes)
_said = {}   # app → the last error said (one line when it changes, not every 10 minutes)
TEXT = ("html", "js", "css", "json", "svg")   # the app reads a file as text checked by its sha: text files only

CT = {"html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json", "svg": "image/svg+xml",
      "png": "image/png", "ogg": "audio/ogg"}


def _fetch(src, opener=None):
    """the repo file's bytes, by ETag: unchanged = the bytes kept (a 304, no body)"""
    url = f"https://raw.githubusercontent.com/{REPO}/main/{src}"
    req = urllib.request.Request(url)
    old = _tags.get(src)
    if old and old[0]: req.add_header("If-None-Match", old[0])
    try:
        r = (opener or urllib.request.urlopen)(req, timeout=30)
        b = r.read(MAX + 1)
        if len(b) > MAX: raise ValueError("too big: " + src)
        _tags[src] = (r.headers.get("ETag", ""), b)
        return b
    except urllib.error.HTTPError as e:
        if e.code == 304 and old: return old[1]
        raise


def ok_path(p):
    return isinstance(p, str) and 0 < len(p) < 200 and ".." not in p and not p.startswith("/") and "\\" not in p


def refresh(app, opener=None):
    """one app's files again from GitHub; all of them or nothing (a half set is never served). → True when it changed"""
    m = json.loads(_fetch(APPS[app], opener).decode("utf-8"))
    files, sha = {}, {}
    for path, it in (m.get("files") or {}).items():
        src, want = (it.get("src"), it.get("sha256")) if isinstance(it, dict) else (None, None)
        if not ok_path(path) or not ok_path(src) or path.rsplit(".", 1)[-1] not in TEXT or not want: continue
        b = _fetch(src, opener)
        if hashlib.sha256(b).hexdigest() != want:
            with _lock: _mem.pop(app, None)   # (no old set either: a phone keeps what it has, a new APK its own screen, never an older page under it)
            raise ValueError(f"{src} is not the released one (changed on main since, or GitHub's copy is behind)")
        files[path], sha[path] = b, want
    if not files: return False
    try: low = max(0, int(m.get("min") or 0))
    except (TypeError, ValueError): low = 0
    with _lock:
        cur = _mem.get(app)
        if cur and cur["sha"] == sha and cur["min"] == low: return False
        _mem[app] = {"files": files, "sha": sha, "min": low, "t": time.time()}
    return True


def loop(diag=print, every=600):
    time.sleep(120)
    while True:
        for app in APPS:
            try:
                if refresh(app): diag(f"kid ui: {app} {len(_mem[app]['files'])} files"); _said.pop(app, None)
            except Exception as e:
                w = str(e)[:160]
                if _said.get(app) != w: _said[app] = w; print("kid ui", app, w, flush=True)
        time.sleep(every)


def _phone_h(k):
    """the stored hash of the phone whose id (sha256 of that hash) is k, "" = none: the house signs the list with it"""
    import farida_places
    if not re.fullmatch(r"[0-9a-f]{64}", str(k or "")): return ""
    for v in list(farida_places._more.values()):
        h = str(v.get("h") or "")
        if h and hmac.compare_digest(hashlib.sha256(h.encode()).hexdigest(), k): return h
    return ""

def get(parts, qs=None):
    """/cc/kidui/<app>/<path…> → (code, body, content type). manifest.json?n=<nonce>&k=<phone id> → {"m": the list as text, "s": HMAC(that
    phone's hash, n|m)}: signed by the house (Dec 30, his rule: at home the app talks to the LAN door at once, never Tailscale), so whoever
    else answers on a Wi-Fi can't hand her a list"""
    qs = qs or {}
    if len(parts) < 2 or parts[0] not in APPS: return 404, {"error": "no"}, None
    app, path = parts[0], "/".join(parts[1:])
    with _lock: cur = _mem.get(app)
    if not cur: return 503, {"error": "not taken yet"}, None
    if path == "manifest.json":
        m = {"files": dict(cur["sha"]), "min": cur["min"], "t": cur["t"]}
        if "n" not in qs: return 200, m, None
        n, h = str(qs.get("n", "")), _phone_h(qs.get("k"))
        if not re.fullmatch(r"[0-9a-f]{32}", n) or not h: return 403, {"error": "no"}, None
        t = json.dumps(m, sort_keys=True, separators=(",", ":"))
        return 200, {"m": t, "s": hmac.new(h.encode(), (n + "|" + t).encode(), hashlib.sha256).hexdigest()}, None
    b = cur["files"].get(path)
    if b is None: return 404, {"error": "no"}, None
    ext = path.rsplit(".", 1)[-1]
    ct = CT.get(ext, "application/octet-stream") + ("; charset=utf-8" if ext in ("html", "js", "css", "json", "svg") else "")
    return 200, b, ct
