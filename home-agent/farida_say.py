# The stars board's sentences in Farida's own voice, ready before anybody touches them (Dec 24, he said: «لما بنضغط عالنجوم او الاكس فالتابلت
# تبقي اسرع فشرح السبب»). A tap used to wake a talk and ask Google for the sentence: her voice came 2-3 s later and the tap's own knock cut it. Now the
# house asks for each sentence ONCE, when he puts the star: one short session with Google, the voice she has on the tablet, the words heard again by the
# house's own ears, packed small, kept beside the board. The tablet fetches it and says it the moment it is touched (board.js, talk.js sayReady).
#  - nothing new leaves the house: the same sentence went to Google at every tap before; now it goes once;
#  - the NVMe first: one file of ~45 KB a star, written once, gone with its star;
#  - the child's name and the reasons are in no log, no -diag line, no file name: counts only;
#  - only the voice he chose (Dec 23 «Farida 1 phone / افضل»): another one needs his word. Without it the tablet asks live, as before.
import audioop, base64, difflib, hashlib, json, os, re, socket, subprocess, threading, time, urllib.parse

import farida_board, live_bench

DIR = os.environ.get("FARIDA_SAY", "/data/farida_say")
MODEL = "gemini-2.5-flash-native-audio-preview-09-2025"
VER, RATE = "1", 24000
TAKES, DAY_MAX = 3, 150
LATER = (75, 300, 900, 3600)              # a sentence that wouldn't come: tried again after so many seconds
SLOW, FAST = .19, .06                     # her voice says a letter in .10-.12 s (measured: 8 sentences)
GOOD, FAIR = .75, .62                     # how alike what was heard is to what was asked: the house's small ears gave .88-.97 for 8 right ones
SYSTEM = ("إنتي فريدة، بنت مصرية صوتها مرح ودافي. شغلك دلوقتي إنك تقولي بصوتك الكلام اللي بين القوسين «» زي ما هو بالظبط، من أوله لآخره، "
          "من غير ما تزودي كلمة أو تنقصي كلمة، ومن غير ما تردي عليه. اتكلمي مصري.")
GAP = 8   # seconds between two sentences: her ears at home hear every one of them, and they hear her name first
# Jan 2, he said: «مش عايز كل النجوم او الاكسات يترد عليها كان موقف حلو، برافو عليك يا لولي. عايزك تحلل كل موقف وتديها عليه حكمة او حاجة تتعلمها
# او حاجة تعملها صح او حاجة ما تعملهاش. فكل موقف يبقى الرد بتاعه مختلف». So each star / X gets its own look, made once when it is put (think():
# the Dynabook's model at home first, else Google's text model with her key), kept with it on the board, said after its reason.
LESSON_MAX = 260
_BANNED = ("برافو", "كان موقف حلو", "كان موقف مش حلو", "شاطرة", "هتعملي أحسن", "هتعملي احسن")
_st = {"lock": threading.Lock(), "think": None, "ltries": {}, "lmade": 0, "lbad": 0, "wake": threading.Event(), "conf": None, "heard": None, "diag": None, "busy": None, "have": None, "tries": {}, "ptries": {}, "made": 0, "bad": 0, "why": "", "day": "", "n": 0, "ms": 0, "rest": (0, 0.0), "fg": 0.0}


def setup(conf=None, heard=None, diag=None, busy=None, think=None):
    """conf() -> her settings ({key, voice}); heard(pcm 16 kHz) -> the words the house's ears wrote, None = they aren't up; diag(line); busy() -> not now (a meeting);
    think(prompt, good) -> a short text (the first answer good() accepts), or "" """
    _st.update(conf=conf, heard=heard, diag=diag, busy=busy, think=think)


# ---- the sentence. The reason comes first (that is what the child touched it for), her name at the end
_BECAUSE = re.compile(r"^(?:و)?(?:عشان|علشان|لأن|لان|لإن|لأنها|لانها|لإنها|بسبب|السبب)(?:\s+(?:إن|ان|أن|إنها|انها|أنها))?[\s:،,]+")
_NONE = re.compile(r"^(?:من غير سبب|بدون سبب|مفيش سبب|كده|كدا)?$")


def reason(why):
    t = " ".join(re.sub(r"[«»\"“”()\[\]<>]", " ", str(why or "")).split()).strip(" .،,!؟?؛;:-")
    t = _BECAUSE.sub("", t + " ").strip()
    return "" if _NONE.match(t) else t


def line(x, name=""):
    """what she says of one star / X"""
    why, n = reason(x.get("why")), " يا " + str(name).strip() if str(name or "").strip() else ""
    if x.get("by") == "read": return f"النجمة دي كسبتيها بنفسك: {'جاوبتي عشرين سؤال صح، عشرة عربي وعشرة إنجليزي' if 'عشرين' in why else 'جاوبتي عشر أسئلة صح، خمسة عربي وخمسة إنجليزي'}. شاطرة أوي{n}!"   # (won in the reading game: twenty questions since build 120, ten before it)
    les = " ".join(str(x.get("lesson") or "").split())
    if x.get("k") == "star":
        return (f"النجمة دي عشان {why}{n}. {les}" if les else f"النجمة دي عشان {why}{n}.") if why else f"النجمة دي من بابا ليكي{n}. برافو عليكي!"
    return (f"الإكس دي عشان {why}{n}. {les}" if les else f"الإكس دي عشان {why}{n}.") if why else f"الإكس دي بابا اللي حطها{n}. المرة الجاية هتعملي أحسن، صح؟"


# ---- her look at each one (Jan 2)
def ask_lesson(x, said=()):
    """the words that ask for her look at this star / X (no name in them)"""
    star = x.get("k") == "star"
    do = ("قوليلها ليه اللي عملته ده حلو بالذات، وإيه الحكمة أو الحاجة اللي تتعلمها منه وتفضل تعملها" if star else
          "قوليلها بهدوء ليه اللي حصل ده مش صح بالذات، وإيه اللي تعمله المرة الجاية بدل كده، من غير تخويف ولا تهزيق ولا تأنيب")
    old = "\n".join("- " + t for t in list(said)[-12:])
    return ("إنتي فريدة، صاحبة بنت صغيرة. باباها ادّاها " + ("نجمة" if star else "إكس") + f" على لوحة النجوم، والسبب اللي كتبه: «{reason(x.get('why'))}».\n"
            f"اكتبي ليها بالمصري العامية جملة أو اتنين قصيرين (أقل من ٣٠ كلمة) عن الموقف ده نفسه: {do}.\n"
            "ممنوع الكلام العام اللي يتقال على أي نجمة: «برافو عليكي»، «كان موقف حلو»، «كان موقف مش حلو»، «شاطرة»، «المرة الجاية هتعملي أحسن».\n"
            "من غير اسمها، ومن غير ما تعيدي السبب بنفس الكلام، ومن غير إيموجي، ومن غير علامات تنصيص.\n"
            + (f"ومتكرريش ولا فكرة من اللي قلتيهم قبل كده:\n{old}\n" if old else "")
            + 'رجّعي JSON بس بالشكل ده: {"lesson": "..."}')


def good_lesson(t, said=()):
    """a look that can be said: Arabic, short, not the old words, not one said before"""
    t = " ".join(str(t or "").split()).strip(" «»\"'")
    if not 8 <= len(t) <= LESSON_MAX or re.search(r"[A-Za-z\u0400-\u04ff\u3000-\u9fff]", t): return ""
    if sum(1 for c in t if "\u0600" <= c <= "\u06ff") < .6 * sum(1 for c in t if not c.isspace() and c not in ".,،!؟?-:"): return ""
    if any(b in t for b in _BANNED) or any(alike(t, o) > .8 for o in said): return ""
    return t


def lessons(now=None):
    """each star / X with a reason and no look yet gets one (one try, again later when it didn't come) -> how many were made"""
    th = _st["think"]
    if not th: return 0
    now = time.time() if now is None else now; v = farida_board.get(); made = 0
    said = [x["lesson"] for x in v["items"] if x.get("lesson")]
    for x in v["items"]:
        if x.get("lesson") or x.get("by") or x.get("k") not in ("star", "x") or not reason(x.get("why")): continue
        tk = x["id"] + "|" + hashlib.sha256(str(x.get("why")).encode()).hexdigest()[:8]
        n, at = _st["ltries"].get(tk, (0, 0))
        if at > now or n >= len(LATER) + 1: continue
        try: t = good_lesson(th(ask_lesson(x, said), lambda a: good_lesson(a, said)), said)
        except Exception: t = ""
        if t and farida_board.set_lesson(x["id"], x["why"], t):
            made += 1; _st["lmade"] += 1; said.append(t); _st["ltries"].pop(tk, None)
        else:
            _st["lbad"] += 1; _st["ltries"][tk] = (n + 1, now + LATER[min(n, len(LATER) - 1)])
    return made


def _voice():
    c = (_st["conf"]() if _st["conf"] else None) or {}
    return str(c.get("key") or ""), str(c.get("voice") or "Kore")


def key(text, voice): return hashlib.sha256(f"{VER}|{MODEL}|{voice}|{text}".encode()).hexdigest()[:16]


# ---- what is there
def _have():
    if _st["have"] is None:
        try: _st["have"] = {n[:-4] for n in os.listdir(DIR) if re.fullmatch(r"[0-9a-f]{16}\.ogg", n)}
        except OSError: _st["have"] = set()
    return _st["have"]


def sound(k):
    """GET /farida/board/<key>.ogg -> its bytes, or None"""
    if is_count(k): return phrase(COUNT[count_keys()[k]])
    if not re.fullmatch(r"[0-9a-f]{16}", str(k or "")) or k not in _have(): return None
    try:
        with open(os.path.join(DIR, k + ".ogg"), "rb") as f: return f.read()
    except OSError: _st["have"] = None; return None


# ---- Jan 2, 2027: her countdown («العد التنازلي», countdown.js): seven sentences, made once for every device, kept with the phrases (DIR/p)
COUNT = {"start": "يلا بينا، العد التنازلي بدأ!", "half": "عدّى نص الوقت، وفاضل النص التاني.", "five": "فاضل خمس دقايق.", "one": "فاضل دقيقة واحدة بس!",
         "ten": "فاضل عشر ثواني!", "last": "خمسة، أربعة، تلاتة، اتنين، واحد.", "end": "الوقت خلص!"}
_ckeys = {}
def count_keys():
    """{key: which} in her voice of now (kept: each device's settings ask for it every few seconds)"""
    v = _voice()[1]
    if v not in _ckeys: _ckeys.clear(); _ckeys[v] = {key(t, v): i for i, t in COUNT.items()}
    return _ckeys.get(v) or {}
def is_count(k): return k in count_keys()
def count_conf(): return {i: k for k, i in count_keys().items() if os.path.exists(os.path.join(DIR, "p", k + ".ogg"))}
def count_asks(t):
    if t == COUNT["last"]: return [f"عدّي بالعكس بحماس، رقم رقم، وبين كل رقم والتاني وقفة قصيرة: «{t}»", f"قولي الأرقام دي بوضوح وبين كل رقم ورقم سكتة صغيرة: «{t}»"]
    return [f"قوليها بصوتك بحماس ودفا: «{t}»", f"اقري الجملة دي بصوت دافي وواضح زي ما هي بالظبط: «{t}»"]


def view(v):
    """the board for the tablet: each star / X with the words she says of it (t) and, once they are ready, their sound (s)"""
    voice, have = _voice()[1], _have(); out = dict(v, items=[])
    for x in v.get("items") or []:
        t = line(x, v.get("name")); k = key(t, voice); out["items"].append(dict(x, t=t, **({"s": k} if k in have else {})))
    return out


def _want():
    """{key: sentence} of the board as it is now, the newest star first"""
    v, voice = farida_board.get(), _voice()[1]
    return {key(t, voice): t for t in (line(x, v.get("name")) for x in reversed(v["items"]))}


# ---- one sentence from Google
def asks(text):
    star = text.startswith("النجمة")
    return [f"بتفكّري بنوتة صغيرة بحاجة {'حلوة' if star else 'مش حلوة'} عملتها، قوليها {'بفرحة وحنية' if star else 'بحنية وهدوء'}: «{text}»",
            f"قولي بصوتك الجملة دي زي ما هي، {'بفرحة' if star else 'بحنية'}: «{text}»",
            f"اقري الجملة دي بصوت دافي وواضح زي ما هي بالظبط: «{text}»"]


class Later(Exception):
    """not now (the line, Google's limit): nothing is wrong with the sentence"""


REST = (600, 1200, 2400, 3600)   # Jan 2: Google said «your quota is spent»: the whole maker rests, not that sentence alone (20 in a row were refused in 6 minutes, and her talk failed with the same words)
def _spent(e, now):
    """a limit of Google's → the seconds all of it rests from now on, 0 = something else"""
    if not re.search(r"quota|resource.?exhausted|\b429\b", str(e), re.I): return 0
    n = _st["rest"][0]; s = REST[min(n, len(REST) - 1)]; _st["rest"] = (n + 1, now + s)
    if _st["diag"]: _st["diag"](f"farida say: Google's share is spent for now: her kept sentences rest {s // 60} min")
    return s
def _resting(now):
    """seconds till the work nobody waits for may go on: Google's limit, or her voice is being made for somebody who waits (the news' «المزيد»)"""
    return max(0, _st["rest"][1] - now, _st["fg"] + 60 - now)


def session(k, voice, ask, connect=None, limit=45):
    """→ her sound (24 kHz, 16 bit). A line that breaks or a limit = Later"""
    snd, t0, ws = bytearray(), time.time(), None
    try:
        ws = (connect or (lambda: live_bench.WS(live_bench.HOST, live_bench.PATH % "v1beta" + urllib.parse.quote(k, safe=""))))()
        ws.send({"setup": {"model": "models/" + MODEL, "generationConfig": {"responseModalities": ["AUDIO"], "thinkingConfig": {"thinkingBudget": 0},
                                                                             "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}},
                           "systemInstruction": {"parts": [{"text": SYSTEM}]}, "realtimeInputConfig": {"automaticActivityDetection": {"disabled": True}}}})
        while time.time() - t0 < limit:
            try: raw = ws.recv(1.0)
            except (socket.timeout, TimeoutError): continue
            if raw is None: raise Later(ws.closed or "closed")
            m = json.loads(raw)
            if "setupComplete" in m:
                ws.send({"clientContent": {"turns": [{"role": "user", "parts": [{"text": ask}]}], "turnComplete": True}}); continue
            sc = m.get("serverContent") or {}
            for p in (sc.get("modelTurn") or {}).get("parts") or []:
                d = (p.get("inlineData") or {}).get("data")
                if d: snd += base64.b64decode(d)
            if sc.get("generationComplete") or sc.get("turnComplete"): return bytes(snd)   # (whole: Google says «the turn is over» only when it thinks it was heard)
        raise Later("too slow")
    except Later: raise
    except Exception as e: raise Later(type(e).__name__)   # (never the words of the error: its address holds the key)
    finally:
        if ws is not None: ws.close()


# ---- is it whole, is it what was asked?
def trim(pcm):
    """the quiet before her first sound and after her last one is cut (30 ms and 120 ms of it stay)"""
    w = RATE // 100 * 2; n = len(pcm) // w; hot = [i for i in range(n) if audioop.max(pcm[i * w:(i + 1) * w], 2) > 330]   # (-40 dB)
    return pcm[max(0, hot[0] - 3) * w:min(n, hot[-1] + 13) * w] if hot else b""


_letters = lambda t: len(re.findall(r"[\u0621-\u064A0-9A-Za-z]", t))


def plain(t):
    t = re.sub(r"[\u064B-\u0652\u0640]", "", str(t or "")); t = re.sub(r"[أإآٱ]", "ا", t).replace("ة", "ه").replace("ى", "ي").replace("ؤ", "و").replace("ئ", "ي")
    return "".join(re.findall(r"[\u0621-\u064A0-9a-z]+", t.lower()))


_NUM = {"1": "واحد", "2": "اتنين", "3": "تلاتة", "4": "أربعة", "5": "خمسة", "10": "عشر"}
def spelled(t): return re.sub(r"\d+", lambda m: _NUM.get(str(int(m[0])), m[0]), str(t or ""))   # (the house's ears may write «5, 4, 3» for what she said in words)
def alike(a, b): return difflib.SequenceMatcher(None, plain(a), plain(b), autojunk=False).ratio()


def judge(text, pcm):
    """→ (how good 0..1, why not). Long enough for its letters and no longer; then what the house's ears write of it"""
    sec, n = len(pcm) / 2 / RATE, max(1, _letters(text))
    if sec < .8: return 0, "no sound"
    if not FAST <= sec / n <= SLOW: return 0, "too short" if sec / n < FAST else "too long"
    try: heard = _st["heard"](audioop.ratecv(pcm, 2, 1, RATE, 16000, None)[0]) if _st["heard"] else None
    except Exception: heard = None
    if heard is None: return GOOD, ""   # (her ears at home aren't up: her line says what it is told, 8 of 8; its length is right)
    r = max(alike(text, heard), alike(text, spelled(heard)) if text in COUNT.values() else 0); return r, "" if r >= GOOD else "other words"


def pack(pcm):
    """small enough for the Wi-Fi: Ogg Opus as her other kept sentences are (AAC where this ffmpeg has no Opus); through pipes, nothing on the disk"""
    for c in (["-c:a", "libopus", "-b:a", "48k", "-f", "ogg"], ["-c:a", "libvorbis", "-q:a", "4", "-f", "ogg"], ["-c:a", "aac", "-b:a", "64k", "-f", "adts"]):
        try: r = subprocess.run(["nice", "-n", "12", "ffmpeg", "-v", "error", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0", *c, "pipe:1"], input=pcm, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=60)
        except Exception: continue
        if r.returncode == 0 and len(r.stdout) > 1000: return r.stdout
    return b""


def make(text, k, voice, connect=None, how=None):
    """one sentence, at most TAKES times over: the first good one, else the best fair one → bytes, or b"" (and _st["why"])"""
    best = (0, b"")
    for ask in (how or asks(text))[:TAKES]:
        pcm = trim(session(k, voice, ask, connect)); g, why = judge(text, pcm); _st["why"] = why
        if g >= GOOD: return pack(pcm)
        if g > best[0]: best = (g, pcm)
    return pack(best[1]) if best[0] >= FAIR else b""


def _keep(k, b):
    os.makedirs(DIR, mode=0o700, exist_ok=True); tmp = os.path.join(DIR, k + ".new")
    with os.fdopen(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "wb") as f: f.write(b)
    os.replace(tmp, os.path.join(DIR, k + ".ogg")); _have().add(k)


def once(connect=None, now=None):
    """the sounds of stars that are gone go; one that is missing is made. → seconds till there is something to do again (None = till the board changes)"""
    now = time.time() if now is None else now
    try: lessons(now)   # (her look at each new one first: its sentence holds it)
    except Exception: pass
    want = _want(); have = _have()
    for k in list(have - set(want)):
        try: os.remove(os.path.join(DIR, k + ".ogg"))
        except OSError: pass
        have.discard(k)
    for k in list(_st["tries"]):
        if k not in want: del _st["tries"][k]
    gk, voice = _voice(); todo = [k for k in want if k not in have]
    if not todo or not gk: return None
    try:
        if _st["busy"] and _st["busy"](): return 120   # (a meeting: not a session with Google, not a decode in her ears)
    except Exception: pass
    day = time.strftime("%F", time.localtime(now))
    if _st["day"] != day: _st["day"], _st["n"] = day, 0
    r = _resting(now)
    if r: return max(1, r)
    ready = [k for k in todo if _st["tries"].get(k, (0, 0))[1] <= now]
    if ready and _st["n"] < DAY_MAX:
        k = ready[0]; _st["n"] += 1; t0 = time.time(); b, why = b"", ""
        try: b = make(want[k], gk, voice, connect); why = "" if b else _st["why"] or "no sound"
        except Later as e: why = "later: " + re.sub(r"[^\w .:-]", "", str(e))[:40]; r = _spent(e, now)
        if b:
            _st["rest"] = (0, 0.0)
            _keep(k, b); _st["tries"].pop(k, None); _st["made"] += 1; _st["ms"] = int((time.time() - t0) * 1000); _st["why"] = ""
        else:
            n = _st["tries"].get(k, (0, 0))[0]; _st["tries"][k] = (n + 1, now + LATER[min(n, len(LATER) - 1)]); _st["bad"] += 1; _st["why"] = why
        if _st["diag"]: _st["diag"](f"farida say: a sentence of the board {'is ready' if b else 'did not come (' + why + ')'} ({time.time() - t0:.0f} s); {counts()}")
        if r: return r
        return GAP if len(ready) > 1 or not b else (None if len(todo) == 1 else 60)   # (the review: back to back, a whole board of them kept her name's ears busy for minutes)
    if _st["n"] >= DAY_MAX: return 3600
    return max(1, min(_st["tries"][k][1] for k in todo if k in _st["tries"]) - now)


def hopeless(k):
    """its sound won't come soon (no key, the day's share spent, or it already failed once: tried again only minutes later) -> True"""
    return not _voice()[0] or _st["n"] >= DAY_MAX or k in _st["tries"]


# ---- Dec 28: other sentences of hers that are said again and again («بابا وصل الشغل» on the TV): made once, kept in a folder of their own (the board's cleaning never sees them)
def phrase(text):
    """→ its sound if it is there, else None"""
    try:
        with open(os.path.join(DIR, "p", key(text, _voice()[1]) + ".ogg"), "rb") as f: return f.read()
    except OSError: return None


def phrases(texts, connect=None, now=None, gap=0, how=None):
    """makes those that are missing (gap: seconds of rest after each, for her ears at home), → how many are still missing"""
    now = time.time() if now is None else now; gk, voice = _voice(); left = 0; day = time.strftime("%F", time.localtime(now))
    if _st["day"] != day: _st["day"], _st["n"] = day, 0
    for t in dict.fromkeys(texts):
        if phrase(t): continue
        left += 1; n, at = _st["ptries"].get(t, (0, 0))
        if not gk or at > now or _st["n"] >= DAY_MAX or (_st["busy"] and _st["busy"]()) or gap and _resting(time.time()): continue   # (gap = nobody waits for it)
        _st["n"] += 1
        try: b = make(t, gk, voice, connect, how(t) if how else [f"قولي بصوتك لأهل البيت، بفرحة ودفا: «{t}»", f"اقري الجملة دي بصوت دافي وواضح زي ما هي بالظبط: «{t}»"])
        except Later as e: b = b""; _spent(e, time.time())
        if b: _st["rest"] = (0, 0.0)
        if not b: _st["ptries"][t] = (n + 1, now + LATER[min(n, len(LATER) - 1)]); continue
        d = os.path.join(DIR, "p"); os.makedirs(d, mode=0o700, exist_ok=True); f = os.path.join(d, key(t, voice))
        tmp = f"{f}.{threading.get_ident()}.new"   # (the loop and a card may make the same one at once)
        with os.fdopen(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "wb") as h: h.write(b)
        os.replace(tmp, f + ".ogg"); _st["ptries"].pop(t, None); left -= 1
        if gap: time.sleep(gap)
    return left

def phrase_soon(text, wait=12):
    """its sound, made now if it isn't there and waited for a little (a card that is about to show) → is it there"""
    if not phrase(text):
        t = threading.Thread(target=lambda: phrases([text]), daemon=True, name="say-soon"); t.start(); t.join(wait)
    return bool(phrase(text))


_kicks = []   # Dec 27: who else hears of a changed board (farida_board_tv: the TV's announcement)


def on_kick(f):
    if f not in _kicks: _kicks.append(f)


def kick():
    _st["wake"].set()
    for f in _kicks:
        try: f()
        except Exception: pass


def loop():
    time.sleep(45)   # (after the start's rush)
    while True:
        try: w = once()
        except Exception as e: w = 600; _st["why"] = type(e).__name__
        _st["wake"].wait(1800 if w is None else w); _st["wake"].clear()


def counts():
    """for `house farida board` and the diag: counts only"""
    want, have = _want(), _have(); return f"her sentences: {sum(1 for k in want if k in have)} of {len(want)} ready, made {_st['made']}, failed {_st['bad']}" + (f" (last: {_st['why']})" if _st["why"] else "") + (f", {_st['ms']} ms the last" if _st["ms"] else "") + (f"; her looks: made {_st['lmade']}, failed {_st['lbad']}" if _st["think"] else "")
