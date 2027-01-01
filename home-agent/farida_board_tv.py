# The stars board on the TV (Dec 27, he said «عايز ال naughty board تظهر عالتلفزيون مع كل نجمه او x زياده زي مابتظهر عالتابلت بالظبط كانها
# announcment»): a new star / X opens Farida TV's board screen like the tablet's (build 102): the board, the new one popping in with its sound
# (yay / aww, the same CC0 files, inside the TV app), her sentence in her own voice (farida_say, made at home), then the TV goes back to what it showed.
#  - a TV that is off is woken for it and put back to sleep after (Dec 27, he said «لو التلفزيون مطفي يشتغل»; first it showed only on a TV already on);
#  - over a film / the photo screensaver at once; never over a camera clip or the live cameras (they come first): it waits for them, 3 minutes at most;
#  - several put together within a few seconds = one announcement (up to 3 sentences, like the tablet);
#  - at any hour, with its sound (Dec 27 «متعملش وقت من ١١ ل ٦ ميشتغلش فيه … اي وقت يتضاف نجوم او اكس تظهر فورا»; first 23-06 was silent);
#  - nothing on the disk: what the TV fetches lives in RAM, behind a key made for it alone, 5 minutes; no name, no reason in any log or -diag line.
import hmac, json, re, threading, time, uuid
from datetime import datetime

import farida_board, farida_kinds, farida_say

NEED = 25            # Farida TV's first build with BoardActivity
MORE_S = 2           # seconds: a second star put right after the first rides along (was 5: he said Dec 27 «التلفزيون بيتاخر اوي … التابلت بيعرضها اسرع منه بكتير»)
VOICE_S = 45         # seconds at most for her sentence to be made (it takes ~10-20)
BUSY_S = 180         # seconds at most behind a camera clip / the live cameras
KEEP_S = 300         # what the TV fetches is there 5 minutes
MAX_SAY = 3
VOL = 20             # the TV's volume while it shows (Dec 27, he said «الصوت واطي … اتاكد انه علي ٢٠ مثلا عشان يبقي مسموع»), back as it was after
BUSY = ("ClipsActivity", "LiveActivity")
ON_S = 150           # seconds at most it stays on (the TV ends it 2 s after her last word; its own cap: 12 s + 45 s a sentence)
GATE = threading.Lock()   # the board's start and a camera clip's start never cross (agent _tv_take holds it too)
ME = "BoardActivity"   # (the TV writes it «com.claudecall.tv/com.claudecall.tv.BoardActivity»: the full «…tv/.BoardActivity» never matched, and a TV it woke was put back to sleep mid-sentence)
_st = {"lock": threading.Lock(), "wake": threading.Event(), "seen": None, "tv": None, "base": None, "diag": None, "busy": None,
       "key": "", "till": 0.0, "show": None, "sounds": {}, "n": 0, "last": "", "under": None, "handed": None, "ended": "", "ended_ok": False, "ver": (0, 0.0)}


def setup(tv=None, base=None, diag=None, busy=None):
    """tv(*args) -> tv.sh's answer; base() -> the address the TV reaches the NAS at; diag(line); busy() -> the house shows clips / live on the TV now"""
    _st.update(tv=tv, base=base, diag=diag, busy=busy)


def kick(): _st["wake"].set()


def _d(line):
    if _st["diag"]:
        try: _st["diag"]("board tv: " + line)
        except Exception: pass


def night(now=None):
    h = datetime.fromtimestamp(time.time() if now is None else now, farida_board.CAIRO).hour
    return h >= 23 or h < 6


def fresh(v, learn=True):
    """the items not seen before (the first look only learns what is there: a restart never announces an old star); learn=False only looks"""
    ids = {x["id"] for x in v.get("items") or []}
    with _st["lock"]:
        if _st["seen"] is None:
            if learn: _st["seen"] = ids
            return []
        new = [x for x in v["items"] if x["id"] not in _st["seen"]]
        if learn: _st["seen"] = ids
    return new


def show(v, new, now=None):
    """what the TV draws: the week's totals, every star / X in order, and the new ones with her sentence (and its sound, once made)"""
    ids = {x["id"] for x in new}
    items = [x for x in v.get("items") or []]
    say = [x for x in items if x["id"] in ids][-MAX_SAY:]
    return {"star": v.get("star", 0), "x": v.get("x", 0), "name": v.get("name") or "",
            "items": [{"k": x["k"], "new": x["id"] in ids} for x in items][-60:],
            "say": [{"k": x["k"], "t": x.get("t") or "", "s": x.get("s") or ""} for x in say],
            "quiet": night(now)}


def _voiced(v, ids):
    """every new one has its sound, or the ones that haven't won't get it soon (farida_say.hopeless)"""
    return all(x.get("s") or farida_say.hopeless(farida_say.key(x.get("t") or "", farida_say._voice()[1])) for x in v.get("items") or [] if x["id"] in ids)


def _ver():
    """Farida TV's build on the TV; a good answer is kept an hour (one adb call less each time)"""
    v, t = _st["ver"]
    if v >= NEED and time.time() - t < 3600: return v
    try: v = int(re.sub(r"\D", "", str(_st["tv"]("appver", farida_kinds.pkg())).split("\n")[-1]) or 0)
    except (ValueError, IndexError, TypeError): v = 0
    _st["ver"] = (v, time.time()); return v


def once(sleep=time.sleep, now=time.time):
    """one look after a kick -> what happened (for -diag, counts only)"""
    if not fresh(farida_board.get(), learn=False):
        fresh(farida_board.get()); return ""   # (a delete / an edit: only learnt)
    if not farida_kinds.may("tv", "board"): fresh(farida_board.get()); return ""   # Jan 1, 2027: his switch of the TV (only learnt)
    tv, pre = _st["tv"], None
    if tv:   # the TV is woken NOW, while her sentence is being made (both take seconds: side by side, not one after the other)
        was = str(tv("status") or "").startswith("on"); w = {}
        th = None if was else threading.Thread(target=lambda: w.update(r=str(_wake(tv) or "")), daemon=True)
        if th: th.start()
        pre = (was, th, w)
    sleep(MORE_S)                               # a second one put right after rides along
    new = fresh(farida_board.get())
    if not new:                                 # (deleted again at once)
        if pre and pre[1]: pre[1].join(110); "TV is on" in pre[2].get("r", "") and tv("off")
        return ""
    ids = {x["id"] for x in new}
    t0 = now(); vv = farida_say.view(farida_board.get())
    while not _voiced(vv, ids) and now() - t0 < VOICE_S:
        sleep(2); vv = farida_say.view(farida_board.get())
    new = [x for x in vv["items"] if x["id"] in ids]
    if pre and pre[1]: pre[1].join(110)
    if not new:
        if pre and pre[1] and "TV is on" in pre[2].get("r", ""): tv("off")   # (deleted meanwhile: the TV back to sleep)
        return ""
    return put(show(vv, new, now()), sleep=sleep, now=now, pre=pre and (pre[0], pre[2].get("r", "")))


def put(s, sleep=time.sleep, now=time.time, pre=None):
    """hand one announcement to the TV -> shown / the TV is off / …; pre = (was it on, the wake's answer) when once() woke it already"""
    tv = _st["tv"]
    if not tv: return "no tv"
    was_on = pre[0] if pre else str(tv("status") or "").startswith("on")
    if not was_on:   # he wants it on the TV whatever: woken now, back to sleep after
        w = pre[1] if pre else str(_wake(tv) or "")
        if "TV is on" not in w: r = "the TV wouldn't wake"; _st["last"] = r; return r
    if _ver() < NEED:
        if not was_on: tv("off")
        return "Farida TV is older than %d" % NEED
    t0 = now()
    while True:
        with GATE:   # (a clip that starts now waits the second this takes; one that started first holds the board back)
            f = str(tv("focus") or "")
            b = _st["busy"]
            if not any(x in f for x in BUSY) and not (b and b()):
                s = dict(s, quiet=False)   # (no quiet hours on the TV: his word of Dec 27)
                playing = str(tv("playing") or "").strip()
                m = re.search(r"(\d+)", str(tv("vol") or "")); vol0 = m.group(1) if m else ""
                k = uuid.uuid4().hex
                with _st["lock"]:
                    _st.update(key=k, till=now() + KEEP_S, show=s, sounds={x["s"]: True for x in s["say"] if x["s"]}, under={"focus": f, "playing": playing, "vol0": vol0, "woke": not was_on})
                if vol0 != str(VOL): tv("vol", str(VOL))   # (before it shows: the cheer is heard)
                base = _st["base"]() if _st["base"] else ""
                out = str(tv("board", f"{base}/boardtv/{k}/v.json"))
                r = "shown" if "board shown" in out else "the TV is off" if "TV off" in out else "the TV didn't take it"
                if r == "shown" and playing: tv("key", "KEYCODE_MEDIA_PAUSE")   # the film waits under it (its sound never over her words), and goes on after
                break
        if now() - t0 > BUSY_S: _st["last"] = "a camera clip held the TV"; return _st["last"]   # (a TV woken for it is the clip's now: it puts it back)
        sleep(15)
    t1 = now()
    if r == "shown":
        sleep(4)
        gone = 0
        while now() - t1 < ON_S:   # its own end (a new star waits for it: one at a time): the TV says it (/end, Farida TV 28)
            if _st["ended"] == k: break
            f = str(tv("focus") or "")   # (for an older TV app, or one killed without a word: another app on the screen twice;
            ok = f and ME not in f and "systemui" not in f.lower() and "volume" not in f.lower()   # never the volume bar our 20 brings up,
            gone = gone + 1 if ok else 0                                                         # never an empty answer when adb is slow)
            if gone >= 2 and not _st["ended_ok"]: break
            sleep(3)
        else:
            tv("key", "KEYCODE_BACK"); sleep(2)   # (never left by itself: sent away, so the PLAY below reaches the film, not the board)
    with _st["lock"]: u, _st["under"] = _st["under"], None
    if u is not None and vol0 and vol0 != str(VOL) and not (_st["busy"] and _st["busy"]()):
        tv("vol", vol0)   # its volume back (a camera clip that came meanwhile has it from handed() and puts it back itself)
    if playing and u is not None and r == "shown" and not (_st["busy"] and _st["busy"]()):
        f = str(tv("focus") or "")
        if f and ME not in f and str(tv("playing") or "").strip() != playing:
            tv("key", "KEYCODE_MEDIA_PLAY")   # (a camera clip that came meanwhile took the film over: under() gave it)
    if not was_on and not (_st["busy"] and _st["busy"]()):
        tv("off")   # it was off before: off again (a camera clip that came meanwhile turns it off itself when it ends)
    how = (f", {round(now() - t1)} s on the screen" + (" (its end said by the TV)" if _st["ended"] == k else "")) if r == "shown" else ""
    how += f", volume {VOL} (was {vol0 or '?'})" if r == "shown" else ""
    with _st["lock"]: _st["n"] += r == "shown"; _st["last"] = r + how + ("" if was_on else ", the TV woken for it and put back")
    return r


def handed():
    """after under(): what the board had found on the TV (its volume, whether the board woke it) -> {} or {vol0, woke}; once"""
    with _st["lock"]: u, _st["handed"] = _st["handed"], None
    return {"vol0": u.get("vol0") or "", "woke": bool(u.get("woke"))} if u else {}


def _wake(tv):
    try: return tv("on", t=100)
    except TypeError: return tv("on")


def under(focus, playing):
    """for the camera clips (agent _tv_take): the TV as it was before the board covered it, while the board is on it -> (focus, playing);
    the film is the clip's to resume from then on"""
    with _st["lock"]:
        u, _st["under"] = _st["under"], None
        _st["handed"] = u
    if not u: return focus, playing
    return (u["focus"] if ME in str(focus or "") or not focus else focus), (u["playing"] or playing)


def serve(p, now=None):
    """GET /boardtv/<key>/v.json | <s>.ogg for the TV on the home Wi-Fi -> (status, body, type)"""
    m = re.fullmatch(r"/boardtv/([0-9a-f]{32})/(v\.json|end|[0-9a-f]{16}\.ogg)", p or "")
    with _st["lock"]:
        k, till, s, snd = _st["key"], _st["till"], _st["show"], dict(_st["sounds"])
    if not m or not k or not hmac.compare_digest(m[1], k) or (time.time() if now is None else now) > till:
        return 404, {"error": "gone"}, "application/json"
    if m[2] == "v.json": return 200, json.dumps(s, ensure_ascii=False).encode(), "application/json; charset=utf-8"
    if m[2] == "end":   # the TV: «I have finished» (2 s after her last word, or a key, or something that covered it)
        with _st["lock"]: _st["ended"] = m[1]; _st["ended_ok"] = True
        return 200, {"ok": True}, "application/json"
    sid = m[2][:16]
    b = farida_say.sound(sid) if sid in snd else None
    return (200, b, "audio/ogg") if b else (404, {"error": "no sound"}, "application/json")


def loop():
    try: fresh(farida_board.get())   # learn what is there
    except Exception: pass
    while True:
        _st["wake"].wait(60); _st["wake"].clear()
        try:
            r = once()
            if r: _d((_st["last"] if _st["last"].startswith(r) else r) + " · " + farida_board.counts())
        except Exception as e: _d("failed " + type(e).__name__)


def counts():
    return f"board on the TV: shown {_st['n']}, last: {_st['last'] or '-'}"
