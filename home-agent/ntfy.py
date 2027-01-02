"""Tiny ntfy client (stdlib only)."""
import collections, json, os, threading, time, urllib.error, urllib.request

SERVER = os.environ.get("CLAUDE_CALL_SERVER", "https://ntfy.sh").rstrip("/")
CHANNEL = os.environ.get("CLAUDE_CALL_CHANNEL", "")

# The house without internet: every message is also kept here for the phone on the home Wi-Fi, which reads it from the
# NAS's own LAN server (/cc/out/<topic>), and what the phone sends there comes in through LOCAL_A (answers).
OUTBOX = collections.defaultdict(lambda: collections.deque(maxlen=300))
LOCAL_A = collections.deque(maxlen=100)
_olock = threading.Lock()

def keep(suffix: str, payload: dict):
    with _olock:
        q = OUTBOX[suffix]
        pid = payload.get("id") if suffix == "q" and isinstance(payload, dict) else None   # (st repeats an id on purpose: progress)
        if pid and any(isinstance(m, dict) and m.get("id") == pid for _, m in q):   # a retry of the same call: once (Dec 16)
            return
        q.append((time.time(), payload))

def kept(suffix: str, since: float):
    with _olock: return [{"t": t, "m": m} for t, m in OUTBOX[suffix] if t > since]

def public(payload):
    """what may leave the house of it, by ntfy or by the outside door; None = nothing. What was said in his meetings and their titles never do (build 85): his
    phone asks again at home; her insights go on without the last meeting's summary"""
    if not isinstance(payload, dict): return payload
    if "farida_meet" in payload or "farida_meets" in payload: return None
    if "farida_tickets" in payload or ("where" in payload and payload.get("kind") == "devices"): return None   # Dec 28: what he asks to have put right in فريدة, and where he is: his phone asks at home / over Tailscale
    if "farida_road_key" in payload: return None   # Jan 2: TomTom's key for his backup file: at home / over Tailscale only
    if "farida_road_way" in payload: return None   # Jan 2: one's way on the map: his phone, at home / over Tailscale only
    if "farida_where" in payload: return None   # Dec 29: the map with him and her on it: his phone, at home / over Tailscale only
    if "farida_board" in payload: return None   # Dec 24: the stars board (a child's name and the reasons) stays in the house
    i = payload.get("farida_insights")
    if isinstance(i, dict) and isinstance(i.get("meet"), dict): payload = dict(payload, farida_insights=dict(i, meet=dict(i["meet"], last=None)))
    return payload

def drop_key(suffix: str, key: str, older=0.0):
    """answers holding `key` aren't kept once a newer one comes (the map of where they are: never a trail)"""
    with _olock: OUTBOX[suffix] = collections.deque((x for x in OUTBOX[suffix] if not (isinstance(x[1], dict) and key in x[1] and time.time() - x[0] >= older)), maxlen=OUTBOX[suffix].maxlen)

def keep_only(suffix: str, key: str, payload: dict):
    """keep this answer and no older one holding `key`"""
    with _olock: OUTBOX[suffix] = collections.deque([x for x in OUTBOX[suffix] if not (isinstance(x[1], dict) and key in x[1])] + [(time.time(), payload)], maxlen=OUTBOX[suffix].maxlen)

def forget(word: str):
    """what he deleted isn't kept for his phone either (build 85: a meeting, by its id)"""
    with _olock:
        for k, q in OUTBOX.items(): OUTBOX[k] = collections.deque((x for x in q if word not in json.dumps(x[1], default=str)), maxlen=q.maxlen)

# ntfy.sh lets one address post 250 messages a day without an account (GET /v1/account: limits.messages, basis ip).
# Dec 12 the NAS passed it at 14:11 (heartbeats, every answer of the app's open pages, -diag) and every post after
# was refused (429), so his app said «الـ NAS مش بيرد» while the NAS was fine. So: count what went out in the last
# 24 h (kept in BUDGET_FILE), keep the end for what matters to him (calls, answers to his taps), and on a 429 wait
# for its Retry-After instead of retrying. What is held back still goes to OUTBOX, so the phone on the Wi-Fi reads it.
DAY_LIMIT = 250
SPARE = {"q": 250, "a": 250, "st": 245, "hb": 215, "diag": 170}   # a topic posts while the day's count is under this
BUDGET_FILE = os.environ.get("NTFY_BUDGET_FILE", "/data/ntfy_budget.json")
_sent = collections.deque()
BLOCKED = [0.0]
_blk = threading.Lock()

def _load():
    try:
        with open(BUDGET_FILE) as f: b = json.load(f)
        now = time.time()
        _sent.extend(t for t in b.get("sent", []) if now - t < 86400)
        BLOCKED[0] = float(b.get("blocked", 0))
    except (OSError, ValueError, TypeError): pass

def _save():
    try:
        with open(BUDGET_FILE + ".tmp", "w") as f: json.dump({"sent": list(_sent), "blocked": BLOCKED[0]}, f)
        os.replace(BUDGET_FILE + ".tmp", BUDGET_FILE)
    except OSError: pass

def used():
    with _blk:
        now = time.time()
        while _sent and now - _sent[0] >= 86400: _sent.popleft()
        return len(_sent)

def budget():
    return {"used": used(), "limit": DAY_LIMIT, "blocked_until": round(BLOCKED[0]) if BLOCKED[0] > time.time() else 0}

def allowed(suffix: str):
    if BLOCKED[0] > time.time(): return False
    return used() < SPARE.get(suffix, 200)

# Inside the house nothing goes out (he asked, Dec 12: «طول م ال app علي نفس ال network مفيش داعي للاتصالات الخارجيه»):
# the phone's app (APK 34) reads the NAS on the Wi-Fi every 5 s; while it does (LAN_READ, set by the signed reads of
# /cc/out/<topic>), calls (q) and answers to his taps (st) stay on the Wi-Fi and go to ntfy only when the phone didn't
# take them within LOCAL_WAIT s (it left the house, the app was killed); the heartbeat doesn't go out at all.
LAN_READ = {}
LOCAL_FIRST = ("q", "st", "hb")
HOME_FOR = 30
LOCAL_WAIT = 12

def lan_read(topic: str):
    LAN_READ[topic] = time.time()

def phone_home():
    return time.time() - LAN_READ.get("q", 0) < HOME_FOR

GATE = [None]   # Dec 30 (farida_dnd.gate): True = he is in a meeting, the call is held in the house
def publish(suffix: str, payload: dict, title: str = ""):
    if suffix == "q" and GATE[0] and GATE[0](payload): return "held"   # (true like «sent»: nobody tries again)
    keep(suffix, payload)
    if suffix in LOCAL_FIRST and phone_home():
        if suffix == "hb": return True
        t = time.time()
        def later():
            time.sleep(LOCAL_WAIT)
            if LAN_READ.get(suffix, 0) <= t: _post(suffix, payload, title)   # the phone didn't take it: out it goes
        threading.Thread(target=later, daemon=True).start()
        return True
    return _post(suffix, payload, title)

def _post(suffix: str, payload: dict, title: str = ""):
    if not allowed(suffix):
        print("publish held back (ntfy daily limit):", suffix, budget(), flush=True)
        return False
    payload = public(payload)
    if payload is None: return False
    if isinstance(payload, dict) and isinstance(payload.get("farida_people"), list):   # build 23: faces never leave the house
        payload = dict(payload, farida_people=[{k: v for k, v in p.items() if k != "icon"} if isinstance(p, dict) else p for p in payload["farida_people"]])
    data = json.dumps(payload, ensure_ascii=False).encode()
    req = urllib.request.Request(f"{SERVER}/{CHANNEL}-{suffix}", data=data, method="POST")
    if title:
        req.add_header("Title", title.encode("utf-8").decode("latin-1", "ignore") or "Claude")
    for attempt in range(4):
        try:
            urllib.request.urlopen(req, timeout=20).read()
            with _blk: _sent.append(time.time()); _save()
            return True
        except urllib.error.HTTPError as e:
            if e.code == 429:
                try: wait = int(e.headers.get("Retry-After") or 0)
                except ValueError: wait = 0
                with _blk: BLOCKED[0] = time.time() + (wait if 0 < wait <= 86400 else 1800); _save()
                print("publish refused: ntfy daily limit, waiting", round(BLOCKED[0] - time.time()), "s", flush=True)
                return False
            print("publish failed:", e, flush=True)
        except Exception as e:
            print("publish failed:", e, flush=True)
        time.sleep(2 * (attempt + 1))
    return False

_load()

def stream(suffix: str, since: str = "1m"):
    """Yields parsed message bodies (dicts) forever, reconnecting as needed."""
    last = since
    while True:
        try:
            url = f"{SERVER}/{CHANNEL}-{suffix}/json?since={last}"
            with urllib.request.urlopen(url, timeout=90) as r:
                for line in r:
                    ev = json.loads(line)
                    if ev.get("event") != "message":
                        continue
                    last = ev["id"]
                    try:
                        yield json.loads(ev.get("message", ""))
                    except ValueError:
                        continue
        except Exception as e:
            print("stream", suffix, "reconnecting:", e, flush=True)
            time.sleep(5)

def wait_answer(qid: str, timeout: int, since=None):
    """Polls <channel>-a for the answer with this id. Returns the dict or None."""
    since = since or int(time.time()) - 2
    end = time.time() + timeout
    while time.time() < end:
        for a in list(LOCAL_A):   # answered over the home Wi-Fi (no internet)
            if a.get("id") == qid: return a
        try:
            raw = urllib.request.urlopen(f"{SERVER}/{CHANNEL}-a/json?poll=1&since={since}", timeout=20).read().decode()
            for line in raw.splitlines():
                ev = json.loads(line)
                if ev.get("event") != "message":
                    continue
                try:
                    a = json.loads(ev.get("message", ""))
                except ValueError:
                    continue
                if a.get("id") == qid:
                    return a
        except Exception:
            pass
        time.sleep(2)
    return None
