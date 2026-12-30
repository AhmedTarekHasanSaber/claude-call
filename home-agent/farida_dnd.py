"""His phone doesn't ring while the tablet is in meeting mode (he asked Dec 30: «لما فريدة تابلت تتحط على وضع الاجتماع، فريدة موبايل تعمل دو نوت ديسترب … مستقبلش اي مكالمات بقى من
فريدة او رن او حاجة»). Every ring of the house's goes through ntfy.publish("q"), and so does call_phone of every Claude chat: `gate` holds them there while the meeting is on, so they are neither kept
for his phone on the Wi-Fi nor sent outside. Half a minute after its end he gets ONE call with what was held. What is held is kept in one small file of his own (600), written only when a call is held or
given, so a restart of the agent in the middle loses nothing.
What doesn't come from the house (the Claude on his own computers, `bridge/`, straight to ntfy) is caught by `watch`: only while a meeting is on the house listens to the same topic; such a call is taken
off his phone at once (its own «cancel»: a call rings only seconds later, when its hello is ready), its program is told «blocked», so it asks on the computer, and it is held with the others."""
import hashlib, json, os, threading, time, urllib.request

FILE = os.environ.get("FARIDA_DND_FILE", "/data/farida_held.json")
FLAG = os.environ.get("FARIDA_DND_FLAG", "/dev/shm/farida_meeting")   # for hook.py, a program of its own: RAM only
AFTER_S, FLAG_S, MAX = 30, 90, 40
_lock = threading.Lock()
H = None                                     # [[when, the call]]
S = {"off": 0.0, "held": 0, "given": 0, "taken": 0}
_hooks = {"on": lambda: False, "send": None, "out": lambda q: None, "answer": lambda q: None, "url": lambda: "", "diag": lambda m: None}

def setup(**k): _hooks.update(k)

BOOT = [0.0, False]                          # when the agent began, and was he in a meeting just before that (the flag)
def booted():
    """the agent begins: for its first three minutes it knows nothing of the tablet (its heartbeat is in RAM): a meeting that was on goes on, and nothing held is given"""
    BOOT[:] = [time.time(), flagged()]

def on():
    try:
        if _hooks["on"](): BOOT[1] = False; return True
    except Exception: pass
    return bool(BOOT[1] and time.time() - BOOT[0] < 180)

def until(now=None):
    """for his phone: ring nothing before this time (epoch s), 0 = no meeting. Its end isn't known, so it is 25 minutes ahead and moves on while the meeting does (a heartbeat goes out every 15)"""
    return int((now or time.time()) + 1500) if on() else 0

def _load():
    global H
    if H is None:
        try: H = [x for x in json.load(open(FILE, encoding="utf-8")) if isinstance(x, list) and len(x) == 2 and isinstance(x[1], dict)]
        except (OSError, ValueError, TypeError): H = []

def _save():
    try:
        if not H:
            if os.path.exists(FILE): os.remove(FILE)
            return
        with open(os.open(FILE + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w", encoding="utf-8") as f: json.dump(H, f, ensure_ascii=False)
        os.replace(FILE + ".tmp", FILE)
    except OSError as e: _hooks["diag"](f"farida dnd: not kept on the disk: {type(e).__name__}")

def gate(q):
    """a call on its way to his phone. True = he is in a meeting: it is held here and must not go"""
    if not isinstance(q, dict) or not q.get("question") or not on(): return False
    with _lock:
        _load()
        if not any(x[1].get("id") == q.get("id") or (x[1].get("source"), x[1]["question"]) == (q.get("source"), q["question"]) for x in H):
            H.append([time.time(), q]); S["held"] += 1
            if len(H) > MAX: del H[:-MAX]; _hooks["diag"](f"farida dnd: more than {MAX} held: the oldest is let go")
            _save()
        n = len(H)
    _hooks["diag"](f"farida dnd: in a meeting: a call to his phone is held ({n} now)")
    return True

def foreign(q):
    """a message seen on the calls' topic outside. True = it was a call, in a meeting: off his phone, and held"""
    if not isinstance(q, dict) or not q.get("id") or q.get("cancel") or "open" in q or not q.get("question") or not on(): return False
    # held as news only: its program is told «blocked» now, so an answer after the meeting would reach nobody; a new id, his phone has already seen this one
    if not gate({**q, "id": "m-" + str(q["id"]), "options": [], "question": f"{q['question']} (الرد على الكمبيوتر)"}): return False
    _hooks["out"]({"id": q["id"], "cancel": True}); _hooks["answer"]({"id": q["id"], "answer": "__blocked__", "ts": int(time.time())})
    S["taken"] += 1; return True

def watch(wait=time.sleep):
    """the topic outside, while a meeting is on and only then"""
    last = ""
    while True:
        if not on() or not _hooks["url"](): last = ""; wait(3); continue
        last = last or str(int(time.time()) - 5)
        try:
            with urllib.request.urlopen(f"{_hooks['url']()}/json?since={last}", timeout=70) as r:
                for line in r:
                    if not on(): break
                    ev = json.loads(line)
                    if ev.get("event") != "message": continue
                    last = ev["id"]
                    try: q = json.loads(ev.get("message", ""))
                    except ValueError: continue
                    foreign(q)
            wait(1)   # (a stream that ends at once is never asked again and again)
        except Exception: wait(5)   # (no internet: nothing comes from there to his phone either)

def one(items):
    """what is held → the one call after the meeting. Alone it goes as it was (its buttons still work); several are told in one report. A chat he hasn't switched on (`ask_first`) never speaks through the house"""
    if len(items) == 1: return {**items[0], "dnd": 0}   # (dnd 0: his phone, too, knows from it that the meeting is over)
    ok = [q for q in items if not q.get("ask_first")]
    if len(ok) < 2: return {**(ok or items)[-1], "dnd": 0}
    out, left = [], 0
    for q in ok:
        t, w = str(q.get("title") or "البيت").strip(), " ".join(str(q["question"]).split())
        if len(w) > 220: w = w[:220].rsplit(" ", 1)[0] + "…"
        if sum(map(len, out)) + len(w) > 1100: left += 1; continue
        out.append(f"{t}: {w.rstrip('.')}.")
    n = len(ok); many = "مكالمتين" if n == 2 else f"{n} مكالمات" if n < 11 else f"{n} مكالمة"
    text = f"وانت في الاجتماع كان فيه {many} مستنيينك. " + " وكمان ".join(out) + (f" وفيه {left} غيرهم." if left else "")
    if any(q.get("options") or q.get("topic") in ("decision", "alert") for q in ok): text += " اللي محتاج قرارك هتلاقيه في محادثته."
    return {"id": "h-dnd-" + hashlib.sha1("|".join(str(q.get("id")) for q in ok).encode()).hexdigest()[:12], "dnd": 0, "title": "بعد الاجتماع", "question": text, "kind": "report", "topic": "report", "options": [], "source": "nas", "icon": "🗄️"}

def tick(now=None):
    """every few seconds: the flag for hook.py, and the one call once he is out"""
    now = now or time.time()
    if on():
        S["off"] = 0.0
        try:
            if not os.path.exists(FLAG) or now - os.path.getmtime(FLAG) > FLAG_S / 3:
                with open(FLAG, "w"): pass
        except OSError: pass
        return False
    try: os.remove(FLAG)
    except OSError: pass
    with _lock:
        _load()
        if not H: S["off"] = 0.0; return False
        S["off"] = S["off"] or now
        if time.time() - BOOT[0] < 180: return False   # (just begun: first the tablet's own word)
        if now - S["off"] < AFTER_S: return False
        items = [q for _, q in H]
    went = _hooks["send"](one(items))
    if went == "held": S["off"] = 0.0; return False   # (a meeting began this very moment: it stays held)
    if not went: S["off"] = now + 60 - AFTER_S; return False   # (nothing went: again in a minute, nothing lost)
    with _lock:
        ids = {id(q) for q in items}; H[:] = [x for x in H if id(x[1]) not in ids]; _save(); S["given"] += len(items); S["off"] = 0.0
    _hooks["diag"](f"farida dnd: the meeting is over: one call for {len(items)} held")
    return True

def loop():
    booted()
    while True:
        try: tick()
        except Exception as e: _hooks["diag"](f"farida dnd: {type(e).__name__} in {e.__traceback__.tb_lineno}")
        time.sleep(5)

def flagged(now=None):
    """for hook.py: is he in a meeting?"""
    try: return (now or time.time()) - os.path.getmtime(FLAG) < FLAG_S
    except OSError: return False

def counts():
    with _lock: _load(); return {"meeting": int(on()), "held_now": len(H), "held": S["held"], "taken": S["taken"], "given": S["given"]}
