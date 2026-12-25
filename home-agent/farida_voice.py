"""Who is talking to her, told by the voice (Farida build 98). He said (Dec 24, 10:07): «عايز فريده باستخدام wishper المحلي او اي اداه تانيه تتعرف علي اصوات اللي بيكلموها و تربطهم
بشخصياتهم / ولو العيال حاولوا يضحكوا عليها و يقوللها انهم حد تاني تقولهم لا مش هتعرفوا تضحكوا عليا انت فلان مثلا و انا عارفاك كويس».

A turn's sound becomes 384 numbers in her ears' container (voiceprint.py, a model that runs here in the house); this file keeps what those numbers are of the people she knows and says whose voice
a turn is. Nothing else is kept: no sound, no words, no names (a person here is only the id her faces use), and never a line in a log but counts.

  told(vec, sec, talk, turn)  whose voice is it: this turn alone, and joined with the turns before it in this talk that sound the same (far surer)
  mine(pid, talk, turn)       that turn was really his: her EYES name the speaker (one known face in front and nobody else; or of several the only one whose kind of voice it is: sole()), and there were words in it. That is how a voice gets its owner. The first
                              ones only wait; when three and more of them, out of two talks at least, sound like one person they become his print («known»). So one turn of the television, or of
                              a child out of her sight, never becomes anybody's voice; nor does a mother's who speaks for the little one that stands there: a grown-up's voice is no child's
                              (child()). In a lesson («احفظي صوتي») one talk is enough, and it puts right what was learnt wrongly
  forget(pid)                 he deleted a person in the app
The numbers (FIT, the limits) come from voiceprint.py's own measurements on children and grown-ups far from a microphone (AGREEMENTS 24.75). Plain Python: the house's program has no numpy.
"""
import array, base64, json, math, operator, os, struct, threading, time

N, VERSION = 384, "redimnet2-b3-1"
FIT = (-7.66, -1.08, -1.41, 21.17, -0.36, 0.74)   # chance from likeness, seconds and sentences (voiceprint.py)
GUEST = 0.2                                       # before anything is heard: how often whoever talks is nobody she knows
ANCHORS, LEARNT, CANDS = 20, 12, 16               # a print: its first sentences, the later ones (a child's voice grows), and what waits till it is sure whose they are
NEED, NEED_S, LIKE, ONE = 3, 5.0, 0.38, 0.45      # a voice is known from so many turns and seconds that are alike: each to the one in the middle, and to all of them together
FEW, FEW_S = 2, 4.5                               # … in a lesson, where he stands there alone and wants it: the words he asked with and one good answer. Measured (build 100, 104 children and 126 grown-ups, prints as
                                                  # recorded, one turn heard in another room): of 2 turns 88 of 100 children sure and right, 0 wrong, 94 liars told; of 3 turns 90, 0, 96; of one 84, 0, 93
NEAR = 0.5                                        # two turns so near to another one's print: a third one says whose they are (the same voice 96-100 of 100 times, anybody else 5)
OUT = 0.05                                        # so little = surely not him: of 100 turns of the other child 13-29 are told so, of her own 0-0.2 (build 100, one turn in a room, a print of 2-5 turns)
SURELY = 5                                        # so many in a lesson against a print that has proved right
QUICK, QUICK_DAY, SLOW_DAY = 10, 6, 2             # up to ten sentences quickly, then two a day
GAP, LESSON_S = 300, 180                          # two talks: so far apart (s) at least; a lesson counts only what was said in it
SAME = 0.75                                       # three turns together so near to a print = that very voice (measured: the same child 80-100 of 100 times, the most alike of a hundred others 3-18)
FACES = 12                                        # whose face stood there when a known voice was heard: the last ones. Mostly another one's = the voice is his
OTHER, OWN = 0.7, 0.5                             # another known voice for sure: not his; as much his own: one more of him
WRONG = 8                                         # so many turns of the last ten in front of her that aren't the voice she has for him: the print is wrong, a new one is learnt
JOIN_S, JOIN_N, TALK_S = 12.0, 6, 600             # turns of one talk that sound the same count as one


# is it a child's voice? 192 weights (half floats) for the first half of a voice's numbers, and what is added
KID = struct.unpack("<192e", base64.b64decode(
    "9TcNOlk8YDcqvOC6ODSGPJi2pSXdseWrHDpZPDOzxL1sud4xazl2KNW1PcDmOGmyKTwvvmK3jT0APcSmtz36LZ21z6gVuHQ+VbDfNr6w5rhLvJ6/PyzqvLW10zQyOQE/4q7PMxQt/DJjOZi8djsBOt85dbdrNg+6H7B8vFms8rRcNmnA"
    "Bz2HOdKtq7ZFPEY65DgEJZ+7PzlpMFu84LytNxa+FanjOye9oLd5N3wpq7sRuuE20q6HP+i34rLXMjWzezwWubw51bqip966gbgXuBisJ0E6OHq3GD6YuT+9Xr03uDEzcbgFMdg9EjlZut83RTxUuK+4gS+bvD20bLmBOfetGzkWuDY6"
    "dqiyMMm3NSioLUktiDhKsDUxvrRGLO04/rKWv8+2o7jPMVct/LkiNeHAXbuNsxQ0GDqBN1i63j/zOoU7Iz0YOmI8vzxFtXksu7SrPUU4qq6xMW22o7pHOWQ1GjRxOAs1/zptwLSyJDMFNmgpgDi+ufQ01DYwNouz"))
KID_0 = -1.2429


def unpack(b):
    """what the container sends (base64 of 384 half floats) → its vector of length 1; ValueError when it is none"""
    raw = base64.b64decode(b, validate=True)
    if len(raw) != 2 * N: raise ValueError("not a voice")
    return unit(struct.unpack("<%de" % N, raw))


def pack(v): return base64.b64encode(struct.pack("<%de" % N, *v)).decode()


def dot(a, b): return sum(map(operator.mul, a, b))


def unit(v):
    n = math.sqrt(sum(x * x for x in v))
    if not (n > 1e-6 and math.isfinite(n)): raise ValueError("not a voice")
    return array.array("f", [x / n for x in v])


def mean(vs, ws=None):
    s = [0.0] * N
    for i, v in enumerate(vs):
        w = ws[i] if ws else 1.0
        for k, x in enumerate(v): s[k] += w * x
    return unit(s)


def child(v):
    """how much a voice is a child's (up to 12) and not a grown-up's: over .5 it nearly always is, under -.5 it nearly never is, between them nobody knows. How high it lies says nothing between a woman
    and a child (both about 250 Hz). Learnt from open recordings of 700 people and 660 bits of Egyptian talk (speechocean762, CC BY 4.0, SpeechOcean and others; ASMDD, CC0; Common Voice 18 Arabic, CC0;
    Habibi, Apache 2.0: with thanks), most of them once more as a tablet in a room hears them; tried on voices it never heard (AGREEMENTS 24.75): over .5 are 86
    of 100 Egyptian children, no Egyptian woman, 6 of 100 other Arab women. Through a microphone of a kind it never met it catches fewer children (a quarter), and takes no more women for one"""
    return dot(KID, v) + KID_0


def fits(v, hz, kind, lesson=False):
    """can that voice be such a one's? kind: "kid", "man", "woman", "old" (a grown-up), "" (nobody knows). hz: how high it lies, 0 = not known. In a lesson, where he says it is he, a little less strict"""
    d, more = child(v), .5 if lesson else 0
    if kind == "kid": return d >= -.5 - more and not 0 < hz < 150
    if kind in ("man", "woman", "old"): return d <= .25 + more and not (kind == "man" and hz > 230) and not (kind == "woman" and 0 < hz < 125)
    return True


def sounds(v, hz, kind):
    """is it surely such a voice? (build 100) One turn in a room: a man 75-85 of 100 men, 1 small child, 1-4 women; a child 74-90 of 100 children, 0-2 men, 5-15 women; a woman 31-72 of 100 women, 0-2 children, 4-5 men"""
    d = child(v); return d >= .5 and hz >= 170 if kind == "kid" else d <= .25 and 0 < hz < 160 if kind == "man" else d <= -.5 and hz >= 185 if kind == "woman" else False


def suits(m, kind, lesson=False):
    """the same of three turns and more together, far surer than one: over .25 are 85-100 of 100 children, 12-31 of 100 women on their phones (whole sets never heard: the worse number)"""
    d = child(m); return d >= (-.25 if lesson else .25) if kind == "kid" else d <= (1 if lesson else .5) if kind in ("man", "woman", "old") else True


def alike(l):
    """the biggest group of these [(vec, sec, t), …] that sound like one person: → their indexes (the middle one first), [] when there is none"""
    best = []
    for i, a in enumerate(l):
        g = [i] + [j for j, b in enumerate(l) if j != i and dot(a[0], b[0]) >= LIKE]
        if len(g) > len(best): best = g
    if len(best) < 2: return []
    m = mean([l[i][0] for i in best])
    return [i for i in best if dot(m, l[i][0]) >= ONE]


class Voices:
    def __init__(s, path, clock=time.time):
        s.path, s.clock, s.lock = path, clock, threading.RLock()
        s.p, s.m, s.talks, s.dirty, s.saved, s.disk = {}, {}, {}, False, 0.0, threading.Lock()
        s.n = {"heard": 0, "sure": 0, "maybe": 0, "guest": 0, "face": 0, "agree": 0, "against": 0, "known": 0, "again": 0, "moved": 0, "unfit": 0, "other": 0}; s.whose = ""

    # ---- the disk: one small file, readable by the program alone, written when something was learnt and seldom
    def load(s):
        try:
            with open(s.path, encoding="utf-8") as f: o = json.load(f)
        except FileNotFoundError: return False
        except ValueError: os.replace(s.path, s.path + ".bad"); return False   # (half a file: put aside, learnt again)
        if not isinstance(o, dict) or o.get("v") != VERSION: return False   # (another model's numbers mean nothing here: learnt again)
        p = {}
        for pid, x in (o.get("p") or {}).items():
            q = s.new()
            for k, top in (("a", ANCHORS), ("l", LEARNT), ("c", CANDS)):
                for b, sec, t, *talk in (x.get(k) or [])[-top:]:
                    try: q[k].append((unpack(b), float(sec), float(t)) + ((str((talk or [""])[0])[:24],) if k == "c" else ()))
                    except (ValueError, TypeError): pass
            q["h"] = [1 if y else 0 for y in (x.get("h") or [])][-10:]; q["f"] = [str(y)[:40] for y in (x.get("f") or [])][-FACES:]
            p[str(pid)[:40]] = q
        with s.lock: s.p, s.m, s.dirty = p, {}, False
        return True

    def save(s, force=False):
        """→ True when it was written. A voice she knows from now on, at once; one more sentence of it, or what only waits (c, h): at most every half hour (the house's disks)"""
        with s.disk:   # one at a time
            with s.lock:
                now = s.clock()
                if not s.dirty or not (force or s.dirty == "print" or now - s.saved > 1800): return False
                f = lambda l: [[pack(v), round(q, 1), int(t), *talk] for v, q, t, *talk in l]
                o = {"v": VERSION, "p": {pid: {"a": f(q["a"]), "l": f(q["l"]), "c": f(q["c"]), "h": q["h"], "f": q["f"]} for pid, q in s.p.items()}}
                s.dirty, s.saved = False, now
            tmp = s.path + ".tmp"
            fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
            with os.fdopen(fd, "w", encoding="utf-8") as fh: json.dump(o, fh)
            os.replace(tmp, s.path)
            return True

    @staticmethod
    def new(): return {"a": [], "l": [], "c": [], "h": [], "f": []}

    # ---- the prints
    def size(s, pid): q = s.p.get(pid); return len(q["a"]) + len(q["l"]) if q else 0

    def print(s, pid):
        """one voice out of all his sentences; the later ones never weigh more than the first"""
        if pid not in s.m:
            q = s.p[pid]; a, b = q["a"], q["l"]; v = mean([x[0] for x in a]) if a else mean([x[0] for x in b])
            if a and b: w = min(.5, len(b) / 8); u = mean([x[0] for x in b]); v = unit([(1 - w) * x + w * y for x, y in zip(v, u)])
            s.m[pid] = v
        return s.m[pid]

    def known(s): return [pid for pid in s.p if s.size(pid) >= FEW]

    def score(s, vec, sec, prior=None, guest=GUEST):
        """{pid: chance, …, None: that it is nobody of these}, together 1. prior = {pid: weight}: what is known without the voice"""
        ids = s.known()
        if vec is None or not ids: return {None: 1.0}
        l = math.log2(min(max(sec, .5), JOIN_S)) - 1; w = [max(0.0, float((prior or {}).get(i, 1))) for i in ids]; all_ = max(sum(w), 1e-9); q = {}
        a0, a1, a2, b0, b1, b2 = FIT
        for i, k in zip(ids, w):
            m = math.log(min(s.size(i), 10)) - 1; u = a0 + a1 * l + a2 * m + (b0 + b1 * l + b2 * m) * dot(s.print(i), vec)
            q[i] = math.exp(max(-60.0, min(60.0, u))) * k / all_ * (1 - guest)
        z = max(sum(q.values()) + guest, 1e-30); out = {i: x / z for i, x in q.items()}; out[None] = guest / z
        return out

    # ---- a turn whose speaker her eyes name
    @staticmethod
    def proof(q):
        """does the one in front of her speak with the voice she has for him? 1 = mostly, -1 = mostly not, 0 = not heard often enough, or both"""
        h = q["h"]; return 0 if len(h) < 3 else 1 if 3 * sum(h) >= 2 * len(h) else -1 if 3 * sum(h) <= len(h) else 0

    def saw(s, pid, vec, sec, now=None, kind="", hz=0, lesson=False, talk=""):
        """→ what became of it: "" (too short), "unfit" (a grown-up's voice before a child's face, or the other way round), "wait", "known" (from now on she knows this voice), "other" (three turns and
        more that are the very voice she has for another one, s.whose: he speaks from beside), "more", "his", "not his", "again" (the old print was wrong), "moved" (what she had for another one is his).
        One turn alone never says that it is another one's: sisters sound alike (then the second one's voice would never be learnt). lesson: True = «احفظي صوتي», "new" = and the print she has isn't his"""
        now = s.clock() if now is None else now; pid = str(pid)[:40]; s.whose = ""
        if vec is None or sec < 1.2: return ""
        with s.lock:
            if not fits(vec, hz, kind, lesson): s.n["unfit"] += 1; return "unfit"
            q = s.p.setdefault(pid, s.new()); s.n["face"] += 1; p = s.score(vec, sec); have = s.size(pid) >= FEW; own = p.get(pid, 0.0)
            who = max((k for k in p if k is not None), key=lambda k: p[k], default=None)
            if who is not None and p[who] >= OTHER: s.p[who]["f"] = (s.p[who]["f"] + [pid])[-FACES:]   # whose face goes with this voice, most of the time?
            if have:
                s.n["agree" if own >= OWN else "against"] += 1
                if not lesson: q["h"] = (q["h"] + [1 if own >= .1 else 0])[-10:]   # (a lesson is no proof: children stand round and answer for each other)
                if own >= OWN and sec >= 1.5 and lesson != "new":
                    k = "a" if len(q["a"]) < QUICK else "l"; day = sum(now - t < 86400 for _, _, t in q[k])
                    if day >= (QUICK_DAY if k == "a" else SLOW_DAY): return "his"
                    q[k] = (q[k] + [(vec, float(sec), now)])[-(ANCHORS if k == "a" else LEARNT):]; s.m.pop(pid, None); s.dirty = s.dirty or "wait"; return "more"
                if own >= .1: return "his"
            no = "not his" if have else "wait"; q["c"] = (q["c"] + [(vec, float(sec), now, str(talk)[:24])])[-CANDS:]; s.dirty = s.dirty or "wait"
            if have and not lesson and (len(q["h"]) < 10 or sum(q["h"]) > 10 - WRONG): return no   # (one hoarse evening changes nothing)
            g = s.group(q["c"], now, lesson)
            if not g or (have and len(g) < NEED) or (have and lesson and len(g) < SURELY and s.proof(q) > 0): return no   # (a voice she has isn't thrown away for two turns; and when the print has proved right it takes more than a sister who answers for him twice or three times)
            l = [q["c"][i] for i in g]; m = mean([x[0] for x in l]); rest = [x for i, x in enumerate(q["c"]) if i not in g]
            if not suits(m, kind, lesson): q["c"] = rest; s.n["unfit"] += 1; return "unfit"
            x = max((i for i in s.known() if i != pid), key=lambda i: dot(s.print(i), m), default=None); fresh = have
            if len(l) < NEED and x is not None and dot(s.print(x), m) >= NEAR: return no   # (build 100: a sister who answers for him in his lesson)
            if x is not None and dot(s.print(x), m) >= SAME + (.05 if lesson else 0):   # the very voice she has for x: he speaks from beside, unless x never spoke with it himself
                w = s.p[x]; ok = s.proof(w); his, xs = w["f"].count(pid), w["f"].count(x)
                if ok > 0 or (ok == 0 and (have or his < 5 or his <= 2 * xs)):
                    if ok > 0 or his <= xs: q["c"] = rest   # (x's own: not waited with. Not sure yet whose it is: the next turns say)
                    s.n["other"] += 1; s.whose = x; return "other"
                s.p[x] = {**s.new(), "c": w["c"]}; s.m.pop(x, None); l = w["a"] + l; q["f"] = []; fresh = True; got = "moved"
            else: got = "again" if have else "known"   # again: what stands in front of her has had another voice for long (or says so in a lesson): the old print was somebody else's
            s.n[got] += 1; s.take(pid, q, l, fresh); return got

    @staticmethod
    def group(l, now, lesson=False):
        """enough turns that are one voice, and most of all there are? By the way: out of two talks at least (whoever talked for him once isn't there again the next time). In a lesson: those said in it"""
        i0 = next((i for i, x in enumerate(l) if now - x[2] <= LESSON_S), len(l)) if lesson else 0
        g = [i0 + i for i in alike(l[i0:])]; t = [l[i] for i in g]
        if len(t) < (FEW if lesson else NEED) or sum(x[1] for x in t) < (FEW_S if lesson else NEED_S) or len(t) < .6 * (len(l) - i0): return []
        return g if lesson or (len({x[3] for x in t}) > 1 and max(x[2] for x in t) - min(x[2] for x in t) >= GAP) else []

    def take(s, pid, q, l, fresh=False):
        q["a"] = (([] if fresh else q["a"]) + sorted((x[:3] for x in l), key=lambda x: x[2]))[-ANCHORS:]; q["c"] = []
        if fresh: q["l"], q["h"] = [], []
        s.m.pop(pid, None); s.dirty = "print"

    # ---- whose voice is it
    def told(s, vec, sec, talk="", turn="", now=None, prior=None, guest=GUEST, hz=0):
        """→ {"l": the likeliest [[pid, chance], …] of this turn, "g": that it is nobody she knows, "j", "jg": the same for this turn and those before it in this talk that sound like it, "n": how many
        those are, "s": their seconds, "o": as "j" by the voice alone (what her eyes say left out: a face she took for his brother's must not speak against him), "v": {pid: how many sentences she knows
        of him}, "k": how many voices she knows, "z": how near the joined turns are to the likeliest one's print (SAME), "kid": how much it is a child's voice (child())}. A longer piece of the same turn takes the shorter one's place"""
        now = s.clock() if now is None else now; turn = str(turn)[:24]
        with s.lock:
            t = s.talks.setdefault(str(talk)[:24], [])
            if turn and t and t[-1][3] == turn: s.n[t.pop()[4]] -= 1; s.n["heard"] -= 1
            s.n["heard"] += 1; one = s.score(vec, sec, prior, guest); l = [(vec, sec)]; m = vec
            for t0, v, q, *_ in reversed(t):   # back from the last one: whoever sounds the same is the same
                if now - t0 > TALK_S or len(l) >= JOIN_N: break
                if dot(m, v) >= ONE - (.05 if q < 1.5 or sec < 1.5 else 0): l.append((v, q)); m = mean([x[0] for x in l], [x[1] for x in l])
            secs = min(JOIN_S, sum(x[1] for x in l)); all_ = s.score(m, secs, prior, guest) if len(l) > 1 else one
            top = lambda p: [[k, round(v, 4)] for k, v in sorted(((k, v) for k, v in p.items() if k is not None), key=lambda x: -x[1])[:4]]
            b = max(all_, key=all_.get); b = "guest" if b is None else "sure" if all_[b] >= .9 else "maybe"; s.n[b] += 1
            t.append((now, vec, sec, turn, b, hz)); del t[:-JOIN_N]
            for k in [k for k, x in s.talks.items() if now - x[-1][0] > TALK_S]: del s.talks[k]
            own = s.score(m, secs) if prior or guest != GUEST else all_; b = max((k for k in own if k is not None), key=lambda k: own[k], default=None)
            return {"l": top(one), "g": round(one[None], 4), "j": top(all_), "jg": round(all_[None], 4), "n": len(l), "s": round(secs, 1), "o": top(own), "v": {i: s.size(i) for i in s.known()}, "k": len(s.known()), "z": 0 if b is None else round(dot(s.print(b), m), 3), "kid": round(child(m), 2)}

    def sole(s, vec, sec, hz, kind, others):
        """several known faces stand there (others: [(id, kind), …] besides his): can that voice be nobody's of them but his? Whose voice she knows and this isn't it, is out; of the rest nobody may be of his kind, nor of
        a kind she doesn't know (build 100: in his house two of them mostly stand there, and only 2 of 30 turns taught her anything)"""
        p = s.score(vec, sec); l = [k for i, k in others if not (s.size(i) >= FEW and p.get(i, 0.0) < OUT)]
        return not l or (sounds(vec, hz, kind) and not any(k in ("", "old", kind) for k in l))

    def mine(s, pid, talk, turn, now=None, kind="", lesson=False, others=()):
        """that turn was his: saw() with what told() was given of it; "" = it isn't here (another talk, too long ago, told once already), "both" = another one who stands there may have said it"""
        now = s.clock() if now is None else now; turn = str(turn)[:24]
        with s.lock:
            t = s.talks.get(str(talk)[:24]) or []; i = next((i for i, x in enumerate(t) if turn and x[3] == turn and now - x[0] <= TALK_S), -1)
            if i < 0: return ""
            _, v, q, _, b, hz = t[i]
            if others and not s.sole(v, q, hz, kind, others): return "both"
            t[i] = (t[i][0], v, q, "", b, hz); return s.saw(pid, v, q, now, kind, hz, lesson, talk)

    # ---- the people
    def forget(s, pid):
        with s.lock:
            if s.p.pop(str(pid)[:40], None) is None: return False
            s.m.pop(pid, None); s.dirty = "print"; return True

    def only(s, pids):
        """people that are no longer in the app are forgotten here too"""
        with s.lock: gone = [p for p in s.p if p not in pids]; return sum(s.forget(p) for p in gone)

    def clear(s):
        with s.lock: s.p.clear(); s.m.clear(); s.talks.clear(); s.dirty = "print"

    def view(s):
        """numbers only: for «house farida voices»"""
        # (Dec 25: s.n has a «known» of its own, how many became known since the start, and it was written over the number of voices she has: after every start of the house it read 0)
        with s.lock: return {**s.n, "learnt": s.n["known"], "known": len(s.known()), "waiting": sum(1 for p in s.p if s.size(p) < FEW and s.p[p]["c"]), "sentences": sorted((s.size(p) for p in s.known()), reverse=True)}
