"""«فريدة» in his car (he asked Dec 26: «عايز فريدة تشتغل في العربية وأنا سايق»; AGREEMENTS «فريدة in the car»): the house lets in ONE more device, by its own key, with the role «car».
· It is let in only after `house farida pair car` (10 minutes, the home Wi-Fi only): the first new key in them. Never by itself (the tablet's place is another thing: farida.json).
· The role is the house's word: her app there shows and does what fits a car because home.json / conf.json say «car». The box itself has no name of its own.
· What it may ask is a list (GET, POST): her settings, the house's reports, her name's second hearing, an answer from the house. No cameras, no clips, no children's star, no voices, no
  people, no memory, no meeting. Orders for the house (cmd / devices) are refused till he says who may give them there (no camera in the box: his face can't be asked for).
· Its state is its own: never the tablet's place on the Wi-Fi, never her problems, her numbers or her commands. RAM only but the key's hash (/data/farida_car.json, written once).
No place, no plate, no name here or in a log."""
import collections, hashlib, hmac, json, os, re, threading, time, uuid

FILE, WINDOW = "/data/farida_car.json", 600
GET = {"/farida/conf.json", "/farida/hb", "/farida/out", "/farida/again", "/farida/name/model.json"}
POST = {"/farida/diag", "/farida/hear", "/farida/think"}
LATER = {"/farida/cmd", "/farida/devices"}
CONF = ("key", "voice", "lang", "call", "v", "models", "hear", "talk")
_lock = threading.Lock()
S = {"till": 0.0, "t": 0.0, "via": "", "v": 0, "ts": "", "dev": {}, "lines": collections.deque(maxlen=30), "asked": 0, "no": 0, "polled": 0.0, "rep": collections.deque(maxlen=8), "hour": collections.deque(maxlen=12)}

def _hash(key): return hashlib.sha256(key.encode()).hexdigest() if re.fullmatch(r"[0-9a-f]{32,128}", str(key or "")) else ""

def _load():
    try:
        with open(FILE) as fh: d = json.load(fh)
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError, RecursionError): return {}

def arm(now=None):
    now = now or time.time(); S["till"] = now + WINDOW
    return f"the car's place is open for {WINDOW // 60} min: the first new Farida that asks from the home Wi-Fi or his tailnet is the car's" + (" (the one let in before stays till then)" if _load().get("key") else "")

def forget():
    S["till"] = 0.0
    with _lock:
        try: os.remove(FILE)
        except OSError: pass
    return "the car's Farida is let out: it needs `pair car` again"

def is_car(key):
    h = _hash(key); k = str(_load().get("key") or "") if h else ""
    return bool(h and k and hmac.compare_digest(k.encode(), h.encode()))

def take(key, lan, now=None):
    """a key that is not the tablet's: the car's (True), let in now if its place is open; else False"""
    if is_car(key): return True
    now = now or time.time(); h = _hash(key)
    if not h or not lan: return False
    with _lock:
        if is_car(key): return True   # (the same box asking twice at once)
        if not now < S["till"]: return False
        try:
            fd = os.open(FILE + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w") as fh: json.dump({"key": h, "at": time.strftime("%F %T")}, fh)
            os.replace(FILE + ".tmp", FILE)
        except OSError: return False   # (not written: its place stays open)
        S["till"] = 0.0
    return True

def open_now(now=None): return (now or time.time()) < S["till"]

def seen(via, now=None, **k):
    """a word from the car; → minutes of silence before it when they were more than 10 (else 0)"""
    now = now or time.time(); was = S["t"]; S.update(t=now, via=via, **k); S["asked"] += 1
    return round((now - was) / 60) if was and now - was > 600 else 0

def gate(path):
    """None = the car may ask for this, else (403, body)"""
    if path in GET or path in POST: return None
    S["no"] += 1
    return 403, {"error": "not from the car yet" if path in LATER else "not for the car", "role": "car"}

def conf(c):
    """her settings, without what is the tablet's (its buttons, faces, meetings, apps, a recording of her name)"""
    out = {k: c[k] for k in CONF if k in c}; out["role"] = "car"
    if isinstance(c.get("name"), dict): out["name"] = {"rec": None, "mv": c["name"].get("mv", 0)}
    return out

def report(text, now=None):
    """a report of the house, for a car that asked in the last minute (its own list: the tablet's isn't touched, and never an answer to what was asked there)"""
    now = now or time.time()
    if now - S["polled"] < 60 and str(text or "").strip(): S["rep"].append({"id": uuid.uuid4().hex[:12], "t": now, "kind": "report", "text": str(text).strip()[:1500]})

def out(since, now=None):
    now = now or time.time(); S["polled"] = now
    try: since = float(since or 0)
    except ValueError: since = 0.0
    return [x for x in list(S["rep"]) if x["t"] > since and now - x["t"] <= 900]

def diag_in(obj, keys, mask, now=None):
    """its own report (device, errors) → (code, body, the errors that are new)"""
    if not isinstance(obj, dict): return 400, {"error": "not json"}, []
    now = now or time.time(); d = obj.get("dev") if isinstance(obj.get("dev"), dict) else {}; new = []
    if d: S["dev"] = {k: re.sub(r"[^A-Za-z0-9 ._/:%+()\-]", "", str(d[k]))[:40] for k in keys if d.get(k) is not None}
    for raw in (obj.get("errors") if isinstance(obj.get("errors"), list) else [])[:40]:
        m = mask(raw) if isinstance(raw, str) else ""
        if not m: continue
        same = next((x for x in S["lines"] if x["e"] == m), None)
        if same: same["n"] += 1; same["t"] = round(now)
        else:
            S["lines"].append({"t": round(now), "e": m, "n": 1})
            if len(S["hour"]) < 12 or now - S["hour"][0] > 3600: S["hour"].append(now); new.append(m)   # (12 an hour to the log, as the tablet's)
    return 200, {"ok": True, "role": "car", "ctl": {"seq": 0, "cmd": ""}}, new

def view(now=None):
    """`house farida car`"""
    now = now or time.time(); d = _load()
    return json.dumps({"paired": bool(d.get("key")), "paired_at": d.get("at", ""), "open_for_s": max(0, int(S["till"] - now)), "seen_ago_s": int(now - S["t"]) if S["t"] else None,
                       "via": S["via"], "app": S["v"], "tailscale": S["ts"], "asked": S["asked"], "refused": S["no"], "device": S["dev"], "errors": list(S["lines"])}, ensure_ascii=False)
