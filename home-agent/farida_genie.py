"""«الجنية فريدة» at home (build 154, game-genie.js): what this house taught her, and the pictures of whom she guesses.
He asked for it Dec 29 («تلعب مع اللي فالبيت و تخمن الشخصيات … و طلعلهم صور الشخصيات فالاخر عالشاشه»). The game itself is on the tablet and needs nothing from here.
  KEEP   {l: [{id, n, a: {question: 0…1}, fam}], f: {id: {question: [sum, n]}}, c: {id: times}}: mode 600, written once at the end of a game
  PICS   one small JPEG for each one she ever guessed, fetched once from Wikipedia and kept here (never in the repository). Somebody of the family (fam) is never looked for outside, and neither
         is a prophet; of a name a child taught her only a picture of a person or a figure of a story (KIND) is taken
Logs: counts only, never a name."""
import json, os, re, subprocess, threading, time, urllib.parse
import farida_news
KEEP = os.environ.get("FARIDA_GENIE", "/data/farida_genie.json"); PICS = os.path.join(os.path.dirname(KEEP), "farida_genie_pics")
MOST, MOST_PICS = 400, 900
_lock, _plock, _no = threading.Lock(), threading.Lock(), {}
HOLY = re.compile(r" (?:النبي|نبي|الانبياء|الرسول|رسول|سيدنا|ستنا|ربنا|المسيح|العذراء|جبريل|الصحابي|صحابي|الصحابه|الخلفاء|الخليفه|الامام|صلي الله|صلعم|ابو بكر|عمر (?:بن|ابن) الخطاب|الفاروق|عثمان (?:بن|ابن) عفان|علي (?:بن|ابن) (?:ابي|ابو) طالب|(?:عمرو|عمر) (?:بن|ابن) العاص|(?:الحسن|الحسين) (?:بن|ابن) علي|خالد (?:بن|ابن) الوليد|بلال (?:بن|ابن) رباح|السيده (?:عايشه|عائشه|خديجه|فاطمه|مريم|زينب)|عليه السلام|رضي الله عنه\S?) |^ (?:الله|محمد رسول الله) $")
def flat(s): return " " + " ".join(re.sub(r"[^\w ]", " ", re.sub("[\u064b-\u0652\u0640]", "", str(s or ""))).translate(str.maketrans("أإآٱىةؤ", "اااايهو")).split()) + " "
KIND = re.compile(r"شخصي|ممثل|مغن|مطرب|لاعب|كرتون|رسوم|أنمي|مسلسل|فيلم|كاتب|شاعر|مخترع|عالم|ملك|رئيس|مذيع|بطل|لعبة|موسيقي|رسام|مخرج|فنان|يوتيوب|رياضي|مدرب|قائد|فرعون|سياسي")
_ID, _KEY = re.compile(r"[a-z0-9]{2,16}"), re.compile(r"[a-z0-9]{1,10}")

def _read():
    try:
        with open(KEEP, encoding="utf8") as fh: d = json.load(fh)
        return {"l": list(d.get("l") or []), "f": dict(d.get("f") or {}), "c": dict(d.get("c") or {})}
    except FileNotFoundError: return {"l": [], "f": {}, "c": {}}
def _write(d):
    fd = os.open(KEEP + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf8") as fh: json.dump(d, fh, ensure_ascii=False)
    os.replace(KEEP + ".tmp", KEEP)
def view():
    with _lock: return _read()
def counts():
    d = view(); return f"genie: {len(d['l'])} learnt, {sum(d['c'].values())} games kept, {len(os.listdir(PICS)) if os.path.isdir(PICS) else 0} pictures"

def ours(n, people):
    """a name of somebody this house knows (whatever the child answered to «من العيلة؟»): it is never looked for outside"""
    w = flat(n).split(); return any(p and (w[:1] == p[:1] or w == p) for p in (flat(x).split() for x in people))
def _clean(n): return " ".join(re.sub(r"[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2066-\u2069<>{}|#«»\"]", " ", str(n or "")).split())[:40]
def post(o, people=()):
    """{op: played, id, a, won} = a game is over: whom, and what was answered · {op: learn, id, n, a, fam} = a new one"""
    i, op = str(o.get("id") or ""), o.get("op")
    a = {k: round(min(1.0, max(0.0, float(v))), 2) for k, v in (o.get("a") or {}).items() if _KEY.fullmatch(str(k)) and isinstance(v, (int, float))} if isinstance(o.get("a"), dict) else {}
    if not _ID.fullmatch(i) or op not in ("played", "learn") or len(a) > 60: raise ValueError("id, op, a")
    with _lock:
        d = _read()
        if op == "learn":
            n = _clean(o.get("n"))
            if not n or HOLY.search(flat(n)): raise ValueError("n")
            if not any(x.get("id") == i for x in d["l"]): d["l"] = (d["l"] + [{"id": i, "n": n, "a": a, "fam": 1 if o.get("fam") or ours(n, people) else 0}])[-MOST:]
        else:
            x = next((x for x in d["l"] if x.get("id") == i), None)
            if x is not None:   # one of theirs: the answers of every game together
                for k, v in a.items(): x["a"][k] = round((x["a"][k] * 2 + v) / 3, 2) if k in x["a"] else v
            else:
                f = d["f"].setdefault(i, {})
                for k, v in a.items(): s = f.get(k) or [0, 0]; f[k] = [round(s[0] + v, 2), s[1] + 1] if s[1] < 30 else [round(s[0] * .5 + v, 2), 16]
        d["c"][i] = int(d["c"].get(i) or 0) + 1; _write(d)
    return {"ok": True}
def drop(n):
    """`house farida genie del <name>`: one the children taught her goes, with its picture"""
    with _lock:
        d = _read(); gone = [x for x in d["l"] if x.get("n") == _clean(n)]; d["l"] = [x for x in d["l"] if x not in gone]
        if gone: _write(d)
    for x in gone:
        try: os.remove(_file(x["id"]))
        except OSError: pass
    return len(gone)

# ---- the pictures
def _file(i): return os.path.join(PICS, i + ".jpg")
def _api(lang, q, get): return json.loads(get(f"https://{lang}.wikipedia.org/w/api.php?" + urllib.parse.urlencode(dict(q, action="query", format="json", redirects=1)), 400_000)).get("query") or {}
_IMG = {"prop": "pageimages|description", "piprop": "thumbnail", "pithumbsize": 500, "pilicense": "any"}
def _links(wiki, name, own, get):
    """the picture's address: the book's own article; else (or for one they taught her) the Arabic one of that very name"""
    if wiki:
        for p in (_api("en", dict(_IMG, titles=wiki), get).get("pages") or {}).values():
            if (p.get("thumbnail") or {}).get("source"): yield p["thumbnail"]["source"]
    w = {re.sub("^ال", "", x) for x in name.split() if len(x) > 2}
    for p in sorted((_api("ar", dict(_IMG, generator="search", gsrsearch=name, gsrlimit=3), get).get("pages") or {}).values(), key=lambda p: p.get("index", 9)):
        t = {re.sub("^ال", "", x) for x in str(p.get("title") or "").split()}
        if (p.get("thumbnail") or {}).get("source") and w & t and (not own or KIND.search(str(p.get("description") or ""))): yield p["thumbnail"]["source"]
def _jpeg(b):
    r = subprocess.run(["nice", "-n", "12", "ffmpeg", "-v", "error", "-protocol_whitelist", "pipe", "-i", "pipe:0", "-frames:v", "1", "-vf", "scale='min(640,iw)':-2", "-q:v", "4", "-f", "mjpeg", "pipe:1"], input=b, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=30)
    return r.stdout if r.returncode == 0 and 1500 < len(r.stdout) < 700_000 else b""
def pic(i, wiki="", name="", get=None, jpeg=None, now=None):
    """→ the JPEG, or None: looked for again after an hour"""
    now = now or time.time(); i = str(i or "")
    if not _ID.fullmatch(i): return None
    try:
        with open(_file(i), "rb") as fh: return fh.read()
    except OSError: pass
    x = next((x for x in view()["l"] if x.get("id") == i), None); own = x is not None
    if own: wiki, name = "", x["n"]
    elif i.startswith("u") and not wiki: return None   # (one of theirs that isn't here: maybe of the family)
    wiki, name = str(wiki or "")[:90], _clean(name)
    if (own and x.get("fam")) or HOLY.search(flat(name)) or not name or now - _no.get(i, 0) < 3600: return None
    with _plock:
        try:
            with open(_file(i), "rb") as fh: return fh.read()   # (another asked for it a moment ago)
        except OSError: pass
        try:
            for u in _links(wiki, name, own, get or farida_news._get):
                b = (jpeg or _jpeg)((get or farida_news._get)(u, 6_000_000))
                if not b: continue
                os.makedirs(PICS, mode=0o700, exist_ok=True)
                if len(os.listdir(PICS)) < MOST_PICS:
                    fd = os.open(_file(i) + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
                    with os.fdopen(fd, "wb") as fh: fh.write(b)
                    os.replace(_file(i) + ".tmp", _file(i))
                return b
        except Exception as e: _no["why"] = type(e).__name__ + str(getattr(e, "code", ""))
        _no[i] = now
    return None

# ---- by hand (`house farida genie …`)
_got = {"on": False, "ok": 0, "no": []}
def cmd(w, get=None, jpeg=None, sleep=time.sleep):
    if w.startswith("del "): return f"{drop(w[4:])} taken away"
    if w == "book" or w.startswith("get "):   # (the whole book: our own file, as the tablet has it)
        l = book((get or farida_news._get)(BOOK, 400_000).decode("utf8")) if w == "book" else [(x.split("|") + ["", ""])[:3] for x in w[4:].split(";;") if x.strip()]
        if _got["on"]: return "still at the last ones: " + _said()
        def go():
            try:
                for i, wiki, name in l:
                    if os.path.exists(_file(i)): _got["ok"] += 1; continue
                    for wait in (90, 300, 900, 0):   # («too many requests»: a guest waits)
                        _no.pop(i, None); _no.pop("why", None); b = pic(i, wiki, name, get, jpeg)
                        if b or "429" not in str(_no.get("why")) or not wait: break
                        sleep(wait)
                    if b: _got["ok"] += 1
                    else: _got["no"].append(i)
                    sleep(5)   # (slowly)
            finally: _got["on"] = False
        _got.update(on=True, ok=0, no=[]); threading.Thread(target=go, daemon=True, name="genie-pics").start(); return f"{len(l)} pictures asked for"   # (kept for good: about 60 KB each, once)
    return counts() + " · " + _said()
BOOK = "https://raw.githubusercontent.com/ahmedtarekhasansaber/claude-call/main/farida/app/src/main/assets/game-genie-w.js"
def book(js): return [[m[1], m[3], m[2]] for m in re.finditer(r"^([a-z0-9]{2,16})\|([^|\n]+)\|([^|\n]+)\|[A-Za-z?]", js, re.M)]
def _said(): return f"last: {_got['ok']} here, without: {' '.join(_got['no']) or '-'}" + (" (still at it)" if _got["on"] else "") + (f" · {_no['why']}" if _no.get("why") else "")
