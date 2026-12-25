"""Who is talking to her, told by the voice (Farida build 98). He said (Dec 24, 10:07): «عايز فريده باستخدام wishper المحلي او اي اداه تانيه تتعرف علي اصوات اللي بيكلموها و تربطهم
بشخصياتهم / ولو العيال حاولوا يضحكوا عليها و يقوللها انهم حد تاني تقولهم لا مش هتعرفوا تضحكوا عليا انت فلان مثلا و انا عارفاك كويس».

A turn's sound becomes 384 numbers in her ears' container (voiceprint.py, a model that runs here in the house); this file keeps what those numbers are of the people she knows and says whose voice
a turn is. Nothing else is kept: no sound, no words, no names (a person here is only the id her faces use), and never a line in a log but counts.

  told(vec, sec, talk, turn)  whose voice is it: this turn alone, and joined with the turns before it in this talk that sound the same (far surer)
  mine(pid, talk, turn)       that turn was really his: her EYES name the speaker (one known face in front and nobody else; or of several the only one whose kind of voice it is: sole()), and there were words in it. That is how a voice gets its owner. The first
                              ones only wait; when three and more of them, out of two talks at least, sound like one person they become his print («known»). So one turn of the television, or of
                              a child out of her sight, never becomes anybody's voice; nor does a mother's who speaks for the little one that stands there: a grown-up's voice is no child's
                              (child()). In a lesson («احفظي صوتي») one talk is enough, and it puts right what was learnt wrongly
  phone(pid, talk, turn, …)   a turn of HIS out of a call on his own phone (Dec 26; he said «المفروض على التليفون انا الوحيد اللي بكلمك»): a second print, kept beside the tablet's and never mixed with it
                              (another microphone); a turn on the tablet is held against both, the nearer one counts
  forget(pid)                 he deleted a person in the app
The numbers (FIT, the limits) come from voiceprint.py's own measurements on children and grown-ups far from a microphone (AGREEMENTS 24.75). Plain Python: the house's program has no numpy.
"""
import array, base64, json, math, operator, os, struct, threading, time

N, VERSION = 384, "redimnet2-b3-1"
FIT = (-7.66, -1.08, -1.41, 21.17, -0.36, 0.74)   # chance from likeness, seconds and sentences (voiceprint.py)
GUEST = 0.2                                       # before anything is heard: how often whoever talks is nobody she knows
ANCHORS, LEARNT, CANDS = 20, 12, 16               # a print: its first sentences, the later ones (a child's voice grows), and what waits till it is sure whose they are
NEED, NEED_S, LIKE, ONE = 3, 4.5, 0.38, 0.45      # a voice is known from so many turns and seconds that are alike: each to the one in the middle, and to the OTHERS of them together
                                                  # (Dec 25: 4.5 s as in a lesson, three turns of a second and a half do: in his house turns are short)
FEW, FEW_S = 2, 4.5                               # … in a lesson, where he stands there alone and wants it: the words he asked with and one good answer. Measured (build 100, 104 children and 126 grown-ups, prints as
                                                  # recorded, one turn heard in another room): of 2 turns 88 of 100 children sure and right, 0 wrong, 94 liars told; of 3 turns 90, 0, 96; of one 84, 0, 93
NEAR = 0.5                                        # two turns so near to another one's print: a third one says whose they are (the same voice 96-100 of 100 times, anybody else 5)
OUT = 0.05                                        # so little = surely not him: of 100 turns of the other child 13-29 are told so, of her own 0-0.2 (build 100, one turn in a room, a print of 2-5 turns)
SURELY = 5                                        # so many in a lesson against a print that has proved right
QUICK, QUICK_DAY, SLOW_DAY = 10, 6, 2             # up to ten sentences quickly, then two a day
GAP, LESSON_S = 300, 600                          # two talks: so far apart (s) at least; a lesson counts only what was said in it: in its own talk (Dec 25: and within ten minutes, not three: a
                                                  # small child's answers come a minute apart, and at three minutes the first one was gone before the fourth came)
AGE, GONE = 3 * 86400, 7 * 86400                  # what waits for its owner so long is dropped (old turns of others stood in the way of new ones for ever); a person who is missing from her
                                                  # list, and whom he didn't delete, keeps his voice so long (a tablet that was wiped or is half filled again must not cost every voice)
SAME = 0.75                                       # three turns together so near to a print = that very voice (measured: the same child 80-100 of 100 times, the most alike of a hundred others 3-18)
FACES = 12                                        # whose face stood there when a known voice was heard: the last ones. Mostly another one's = the voice is his
OTHER, OWN = 0.7, 0.5                             # another known voice for sure: not his; as much his own: one more of him
WRONG = 8                                         # so many turns of the last ten in front of her that aren't the voice she has for him: the print is wrong, a new one is learnt
JOIN_S, JOIN_N, TALK_S = 12.0, 6, 600             # turns of one talk that sound the same count as one

PHONES, PH_CALL, PH_NEED, PH_S = 24, 4, 4, 8.0        # the print of his phone's calls: its last turns; so many of one call at most; and it holds from so many turns and seconds that are alike, out of two calls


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
    while len(best) >= 2:   # Dec 25: each was held against a middle that contained itself, which three turns with nothing in common pass (1 / √3 = .58); so a chain a-b-c, where a and c are two people, was one voice
        tot = [0.0] * N
        for i in best:
            for k, x in enumerate(l[i][0]): tot[k] += x
        d = []
        for i in best:
            o = [t - x for t, x in zip(tot, l[i][0])]; n = math.sqrt(sum(x * x for x in o)); d.append(dot(o, l[i][0]) / n if n > 1e-6 else -1.0)
        w = min(range(len(best)), key=d.__getitem__)
        if d[w] >= (LIKE if len(best) == 2 else ONE): return best
        best = best[:w] + best[w + 1:]   # the one least like the rest goes, and the rest is looked at again
    return []


class Voices:
    def __init__(s, path, clock=time.time):
        s.path, s.clock, s.lock = path, clock, threading.RLock()
        s.p, s.m, s.talks, s.dirty, s.saved, s.disk = {}, {}, {}, False, 0.0, threading.Lock()
        s.n = {"heard": 0, "sure": 0, "maybe": 0, "guest": 0, "face": 0, "agree": 0, "against": 0, "known": 0, "again": 0, "moved": 0, "unfit": 0, "other": 0}; s.whose = ""
        s.unread = False  # the file is there and could not be read (the disk didn't answer): nothing is written over it till it was (save() refuses)
        s.house = set()   # the ids of the named people of the house (not guests): whoever of them has no voice here yet is «nobody she knows» when he talks (guest())

    # ---- the disk: one small file, readable by the program alone, written when something was learnt and seldom
    def load(s):
        """→ True when the file was read. A disk that doesn't answer (OSError) is no empty book: unread stays set, and the first thing she learns isn't written over every voice she had"""
        try: ok = s._read()
        except OSError: s.unread = True; raise
        s.unread = False; return ok

    def aside(s):
        """a file she can't use is put aside, not written over; with the date of NOW (os.replace keeps the old file's date, and one that had not been written for a week was «old» and removed minutes later)"""
        os.replace(s.path, s.path + ".bad"); os.utime(s.path + ".bad"); return False

    def _read(s):
        try:
            with open(s.path, encoding="utf-8") as f: o = json.load(f)
        except FileNotFoundError: return False
        except ValueError: return s.aside()   # (half a file: put aside, learnt again)
        if not isinstance(o, dict) or o.get("v") != VERSION or not isinstance(o.get("p"), dict): return s.aside()   # another model's numbers mean nothing here: learnt again (Dec 25: put aside too)
        p = {}; lst = lambda y: y if isinstance(y, list) else []
        for pid, x in o["p"].items():
            if not isinstance(x, dict): continue
            q = s.new()
            for k, top in (("a", ANCHORS), ("l", LEARNT), ("c", CANDS)):
                for row in lst(x.get(k))[-top:]:
                    try: b, sec, t, *talk = row; q[k].append((unpack(b), float(sec), float(t)) + ((str((talk or [""])[0])[:24],) if k == "c" else ()))
                    except (ValueError, TypeError): pass   # (a row that is no row is left out; the rest of the file stays. Before, a short one stopped the whole reading and she woke up knowing nobody)
            q["h"] = [1 if y else 0 for y in lst(x.get("h"))][-10:]; q["f"] = [str(y)[:40] for y in lst(x.get("f"))][-FACES:]
            try: q["g"] = max(0.0, float(x.get("g") or 0))
            except (ValueError, TypeError): pass
            q["b"] = 1 if x.get("b") == 1 else 0
            for k, top in (("ph", PHONES), ("pw", PHONES)):
                for row in lst(x.get(k))[-top:]:
                    try: b, sec, t, talk = row; q[k].append((unpack(b), float(sec), float(t), str(talk)[:24]))
                    except (ValueError, TypeError): pass
            p[str(pid)[:40]] = q
        with s.lock: s.p, s.m, s.dirty = p, {}, False
        return True

    def save(s, force=False):
        """→ True when it was written. A voice she knows from now on, at once; one more sentence of it, or what only waits (c, h): at most every half hour (the house's disks)"""
        with s.disk:   # one at a time
            with s.lock:
                now = s.clock()
                if s.unread or not s.dirty or not (force or s.dirty == "print" or now - s.saved > 1800): return False
                f = lambda l: [[pack(v), round(q, 1), int(t), *talk] for v, q, t, *talk in l]
                o = {"v": VERSION, "p": {pid: {"a": f(q["a"]), "l": f(q["l"]), "c": f(q["c"]), "h": q["h"], "f": q["f"], **({"g": int(q["g"])} if q.get("g") else {}), **({"b": 1} if q.get("b") else {}), **{k: f(q[k]) for k in ("ph", "pw") if q[k]}} for pid, q in s.p.items()}}
                was, s.dirty, s.saved = s.dirty, False, now
            tmp = s.path + ".tmp"
            try:
                fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
                with os.fdopen(fd, "w", encoding="utf-8") as fh: json.dump(o, fh); fh.flush(); os.fsync(fh.fileno())   # (really on the disk before the old file goes)
                os.replace(tmp, s.path)
            except OSError:   # Dec 25: a write that failed was forgotten (dirty was cleared first), and the voice she had «saved» was gone with the next start
                with s.lock: s.dirty = "print" if "print" in (was, s.dirty) else was
                raise
            return True

    @staticmethod
    def new(): return {"a": [], "l": [], "c": [], "h": [], "f": [], "g": 0.0, "b": 0, "ph": [], "pw": []}   # (ph: the turns of his phone's calls that are his print there, pw: those that wait; g: since when he is missing from her list, 0 = he is there; b: 1 = this print was born in his own lesson)

    # ---- the prints
    def size(s, pid): q = s.p.get(pid); return len(q["a"]) + len(q["l"]) if q else 0

    def many(s, pid):
        """how many sentences of his she has, the tablet's or his phone's, whichever print is the bigger"""
        q = s.p.get(pid); return max(s.size(pid), len(q["ph"])) if q else 0

    def phoned(s, pid):
        """the print of his phone's calls, or None. Where he has a tablet print too and the two aren't one voice, the tablet's stands alone (his face vouched for it)"""
        k = (pid, "ph")
        if k not in s.m:
            l = s.p[pid]["ph"]; v = mean([x[0] for x in l]) if l else None
            s.m[k] = v if v is None or s.size(pid) < FEW or dot(v, s.print(pid)) >= LIKE else None
        return s.m[k]

    def near(s, pid, vec):
        """how like his voice is this one: (likeness, the sentences of the print that says so), the nearer of his two prints"""
        l = [(dot(s.print(pid), vec), s.size(pid))] if s.size(pid) >= FEW else []; v = s.phoned(pid)
        if v is not None: l.append((dot(v, vec), len(s.p[pid]["ph"])))
        return max(l)

    def drop(s, pid): s.m.pop(pid, None); s.m.pop((pid, "ph"), None)

    def print(s, pid):
        """one voice out of all his sentences; the later ones never weigh more than the first"""
        if pid not in s.m:
            q = s.p[pid]; a, b = q["a"], q["l"]; v = mean([x[0] for x in a]) if a else mean([x[0] for x in b])
            if a and b: w = min(.5, len(b) / 8); u = mean([x[0] for x in b]); v = unit([(1 - w) * x + w * y for x, y in zip(v, u)])
            s.m[pid] = v
        return s.m[pid]

    def known(s):
        with s.lock: return [pid for pid in s.p if s.size(pid) >= FEW or s.p[pid]["ph"]]   # (asked from other threads too)

    def guest(s, prior=None, base=GUEST):
        """before anything is heard: how likely is it nobody whose voice she HAS? The people of the house whose voice she doesn't have yet are such a nobody, each as likely as one she has (prior: and as much
        likelier when he stands in front of her). Dec 25, his «مش بتعرف تميز حد»: with ONE voice known «nobody» stayed 2 in 10, so the known one was «surely» talking at a likeness his sister's voice
        reaches, and her turns went into his print. Every voice of the house known = 2 in 10 again, the number the limits were measured with"""
        w = lambda i: max(0.0, float((prior or {}).get(i, 1)))
        # (and whoever stands in front of her with a name, of the house or not: a guest she knows by face whose voice she doesn't have left «nobody» at 2 in 10, and her turns were «maybe dad»)
        with s.lock: k = sum(w(i) for i in s.known()); u = sum(w(i) for i in s.house | {i for i in (prior or {}) if w(i) > 1} if s.many(i) < FEW)
        return 1 - (1 - base) * k / (k + u) if u > 0 else base

    def score(s, vec, sec, prior=None, guest=GUEST):
        """{pid: chance, …, None: that it is nobody of these}, together 1. prior = {pid: weight}: what is known without the voice"""
        ids = s.known()
        if vec is None or not ids: return {None: 1.0}
        l = math.log2(min(max(sec, .5), JOIN_S)) - 1; w = [max(0.0, float((prior or {}).get(i, 1))) for i in ids]; all_ = max(sum(w), 1e-9); q = {}
        a0, a1, a2, b0, b1, b2 = FIT
        for i, k in zip(ids, w):
            d, n = s.near(i, vec); m = math.log(min(n, 10)) - 1; u = a0 + a1 * l + a2 * m + (b0 + b1 * l + b2 * m) * d
            q[i] = math.exp(max(-60.0, min(60.0, u))) * k / all_ * (1 - guest)
        z = max(sum(q.values()) + guest, 1e-30); out = {i: x / z for i, x in q.items()}; out[None] = guest / z
        return out

    # ---- a turn whose speaker her eyes name
    def beside(s, who, pid):
        """the voice she has for `who`, heard while pid stood there alone: did who speak from beside him (True), or have the two prints been swapped (False)? The faces that stood there when each voice
        was heard say it (f, the last twelve): who's voice with HIS face five times at least and more than twice as often as with who's own, AND the voice she has for him as much with WHO's face =
        each has the other one's. One side alone is a sister who talks from the sofa while he stands there: nothing against his print, however often"""
        f, own = s.p[who]["f"], s.p[pid]["f"]; his, hers = f.count(pid), own.count(who)
        return not (his >= 5 and his > 2 * f.count(who) and hers >= 5 and hers > 2 * own.count(pid))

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
            q = s.p.setdefault(pid, s.new()); s.n["face"] += 1; p = s.score(vec, sec, None, s.guest()); have = s.size(pid) >= FEW; own = p.get(pid, 0.0)
            q["c"] = [x for x in q["c"] if now - x[2] <= AGE]
            who = max((k for k in p if k is not None), key=lambda k: p[k], default=None)
            if who is not None and p[who] >= OTHER: s.p[who]["f"] = (s.p[who]["f"] + [pid])[-FACES:]   # whose face goes with this voice, most of the time?
            if have:
                s.n["agree" if own >= OWN else "against"] += 1
                # (a lesson is no proof: children stand round and answer for each other. Nor, Dec 25, a turn that is surely ANOTHER voice she knows: his sister talked beside his face, which says
                # nothing against the voice she has for him; four such turns made a right print «wrong» and it was given away)
                # … unless the two prints are SWAPPED (beside(): each one's voice is heard mostly with the other one's face): then his turns count again. Without it two swapped prints were never put
                # right, each one's own turn being «surely the other one»)
                if not lesson and not (who not in (None, pid) and p[who] >= OTHER and s.beside(who, pid)):
                    h = (q["h"] + [1 if own >= .1 else 0])[-10:]
                    if h != q["h"]: q["h"] = h; s.dirty = s.dirty or "wait"   # (written when it changed only: ten turns that agree rewrote the whole file every half hour of talk)
                if own >= OWN and sec >= 1.5 and lesson != "new":
                    k = "a" if len(q["a"]) < QUICK else "l"; day = sum(now - t < 86400 for _, _, t in q[k])
                    if day >= (QUICK_DAY if k == "a" else SLOW_DAY): return "his"
                    q[k] = (q[k] + [(vec, float(sec), now)])[-(ANCHORS if k == "a" else LEARNT):]; s.drop(pid); s.dirty = s.dirty or "wait"; return "more"
                if own >= .1: return "his"
            elif q["ph"] and not lesson and own >= OTHER and sec >= 1.5:   # (Dec 26: his face AND the voice of his own phone's calls say it is he: his tablet print begins at once, not after two talks)
                q["a"] = (q["a"] + [(vec, float(sec), now)])[-ANCHORS:]; s.drop(pid); s.dirty = "print" if s.size(pid) == FEW else s.dirty or "wait"; return "more"
            tag = str(talk)[:23]; no = "not his" if have else "wait"; q["c"] = (q["c"] + [(vec, float(sec), now, ("!" if lesson else "") + tag)])[-CANDS:]; s.dirty = s.dirty or "wait"   # ("!": said in a lesson)
            if have and not lesson and (len(q["h"]) < 10 or sum(q["h"]) > 10 - WRONG): return no   # (one hoarse evening changes nothing)
            g = s.group(q["c"], now, lesson, tag)
            # (a voice she has isn't thrown away for two turns; and when the print has proved right it takes more than a sister who answers for him twice or three times. Dec 25: so does a print born in
            # his own LESSON that has not proved wrong: fresh from it, it had no proof yet and three answers of anybody replaced it. "new" changes nothing here: the tablet says it for every turn of a
            # lesson whose voice isn't the print's, which is every turn of anybody else too; a print that IS wrong is taught again in five turns, and her lesson waits for eight)
            if not g or (have and len(g) < NEED) or (have and lesson and len(g) < SURELY and (s.proof(q) > 0 or (q.get("b") and s.proof(q) == 0))): return no
            l = [q["c"][i] for i in g]; m = mean([x[0] for x in l]); rest = [x for i, x in enumerate(q["c"]) if i not in g]
            if not suits(m, kind, lesson): q["c"] = rest; s.n["unfit"] += 1; return "unfit"
            x = max((i for i in s.known() if i != pid), key=lambda i: s.near(i, m)[0], default=None); fresh = have
            d = s.near(x, m)[0] if x is not None else -1.0; same = d >= SAME + (.05 if lesson else 0)
            # (build 100: a sister who answers for him in his lesson. Dec 25: in a lesson a voice that is NEAR one she has for another waits for five turns, not three: measured on 240 made-up
            # houses, three of a sister's answers were enough to put her voice under his name, and then each had the other's. The very voice of a print that has PROVED its owner's is told at three, as before)
            if d >= NEAR and len(l) < (SURELY if lesson and not (same and s.proof(s.p[x]) > 0) else NEED): return no
            if same and s.size(x) < FEW: s.n["other"] += 1; s.whose = x; q["c"] = rest; return "other"   # (known from his own phone only: nothing the tablet heard speaks against that)
            if same:   # the very voice she has for x: he speaks from beside, unless x never spoke with it himself
                w = s.p[x]; ok = s.proof(w); his, xs = w["f"].count(pid), w["f"].count(x)
                # Dec 25, his «حتى لما بتقولي حفظت الصوت بترجع تنساه»: a print fresh from its owner's LESSON has no proof yet (ok 0), and five turns of him talking from beside while another one's
                # face stood alone in front GAVE his voice to that one. What he taught her himself moves by the way only once his own face has spoken against it (ok < 0). In the other one's own
                # LESSON it moves once that voice was heard with HIS face three times (five by the way) and twice as often as with its owner's; the lesson itself needs five turns for a voice so near
                # another one's (above). Without it a voice that a sister's answers had put under her name stayed there for good. (Known, and kept: a grown-up's print fresh from her own lesson, whose
                # own face has not spoken with it since, can go to a child in whose lesson she says all five answers; her eyes ask for him alone in front, and his kind of voice, first)
                if ok > 0 or (ok == 0 and (have or his < (3 if lesson else 5) or his <= 2 * xs or (w.get("b") and not lesson))):
                    if ok > 0 or his <= xs: q["c"] = rest   # (x's own: not waited with. Not sure yet whose it is: the next turns say)
                    s.n["other"] += 1; s.whose = x; return "other"
                s.p[x] = {**s.new(), "c": w["c"], "g": w.get("g", 0.0), "ph": [], "pw": (w["ph"] + w["pw"])[-PHONES:]}; s.drop(x); l = w["a"] + l; q["f"] = []; fresh = True; got = "moved"
            else: got = "again" if have else "known"   # again: what stands in front of her has had another voice for long (or says so in a lesson): the old print was somebody else's
            s.n[got] += 1; s.take(pid, q, l, fresh); q["b"] = 1 if lesson else 0; return got

    @staticmethod
    def group(l, now, lesson=False, talk=None):
        """enough turns that are one voice, and most of all there are? By the way: out of two talks at least (whoever talked for him once isn't there again the next time). In a lesson: those said in it
        (talk: in this very talk; what waited from an earlier one isn't counted, whoever said it. Dec 25: nor what was said in this talk BEFORE the lesson: his sister's two turns beside his face waited
        there, and his first answer made «known» of HER voice. The turns of a lesson bear a "!" before their talk)"""
        ix = [i for i, x in enumerate(l) if now - x[2] <= LESSON_S and x[3][:1] == "!" and (talk is None or x[3] == "!" + talk)] if lesson else list(range(len(l)))
        g = [ix[i] for i in alike([l[i] for i in ix])]; t = [l[i] for i in g]
        if len(t) < (FEW if lesson else NEED) or sum(x[1] for x in t) < (FEW_S if lesson else NEED_S) or len(t) < .6 * len(ix): return []
        return g if lesson or (len({x[3].lstrip("!") for x in t}) > 1 and max(x[2] for x in t) - min(x[2] for x in t) >= GAP) else []

    def take(s, pid, q, l, fresh=False):
        q["a"] = (([] if fresh else q["a"]) + sorted((x[:3] for x in l), key=lambda x: x[2]))[-ANCHORS:]; q["c"] = []
        if fresh: q["l"], q["h"] = [], []
        s.drop(pid); s.dirty = "print"

    # ---- whose voice is it
    def told(s, vec, sec, talk="", turn="", now=None, prior=None, guest=GUEST, hz=0):
        """→ {"l": the likeliest [[pid, chance], …] of this turn, "g": that it is nobody she knows, "j", "jg": the same for this turn and those before it in this talk that sound like it, "n": how many
        those are, "s": their seconds, "o": as "j" by the voice alone (what her eyes say left out: a face she took for his brother's must not speak against him), "v": {pid: how many sentences she knows
        of him}, "k": how many voices she knows, "z": how near the joined turns are to the likeliest one's print (SAME), "kid": how much it is a child's voice (child())}. A longer piece of the same turn takes the shorter one's place,
        wherever that one is in the talk (Dec 25: only the LAST entry was replaced. The tablet sends the pieces that wait newest first, so the end of an older sentence came after a newer turn: that turn was
        two turns of its voice then, «n» said 2 of one, and her eyes' word for it met the short piece and taught nothing)"""
        now = s.clock() if now is None else now; turn = str(turn)[:24]
        with s.lock:
            t = s.talks.setdefault(str(talk)[:24], [])
            i = next((i for i in range(len(t) - 1, -1, -1) if turn and t[i][3] == turn), -1)
            if i >= 0: s.n[t.pop(i)[4]] -= 1; s.n["heard"] -= 1
            g0 = s.guest(); guest = s.guest(prior, guest)   # (who of the house has no voice yet is «nobody she knows» too)
            s.n["heard"] += 1; one = s.score(vec, sec, prior, guest); l = [(vec, sec)]; m = vec
            for t0, v, q, *_ in reversed(t):   # back from the last one: whoever sounds the same is the same
                if now - t0 > TALK_S or len(l) >= JOIN_N: break
                if dot(m, v) >= ONE - (.05 if q < 1.5 or sec < 1.5 else 0): l.append((v, q)); m = mean([x[0] for x in l], [x[1] for x in l])
            secs = min(JOIN_S, sum(x[1] for x in l)); all_ = s.score(m, secs, prior, guest) if len(l) > 1 else one
            top = lambda p: [[k, round(v, 4)] for k, v in sorted(((k, v) for k, v in p.items() if k is not None), key=lambda x: -x[1])[:4]]
            b = max(all_, key=all_.get); b = "guest" if b is None else "sure" if all_[b] >= .9 else "maybe"; s.n[b] += 1
            t.append((now, vec, sec, turn, b, hz)); del t[:-JOIN_N]
            for k in [k for k, x in s.talks.items() if now - x[-1][0] > TALK_S]: del s.talks[k]
            own = s.score(m, secs, None, g0) if prior or guest != g0 else all_; b = max((k for k in own if k is not None), key=lambda k: own[k], default=None)
            # (kid: each turn's own, by its seconds. Dec 25: it was taken of the joined middle made a voice of length 1 again, which grows with every turn joined: a mother behind her children was «a child» after a few)
            return {"l": top(one), "g": round(one[None], 4), "j": top(all_), "jg": round(all_[None], 4), "n": len(l), "s": round(secs, 1), "o": top(own), "v": {i: s.many(i) for i in s.known()}, "k": len(s.known()), "z": 0 if b is None else round(s.near(b, m)[0], 3), "kid": round(sum(q * child(v) for v, q in l) / max(sum(q for _, q in l), 1e-9), 2)}

    def sole(s, vec, sec, hz, kind, others):
        """several known faces stand there (others: [(id, kind), …] besides his): can that voice be nobody's of them but his? Whose voice she knows and this isn't it, is out; of the rest nobody may be of his kind, nor of
        a kind she doesn't know (build 100: in his house two of them mostly stand there, and only 2 of 30 turns taught her anything)"""
        p = s.score(vec, sec); l = [k for i, k in others if not (s.many(i) >= FEW and p.get(i, 0.0) < OUT)]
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

    # ---- his own phone
    def phone(s, pid, talk, turn, vec, sec, hz=0, kind="", now=None):
        """a turn of his out of a call on his phone → "" (too short), "unfit" (a child had the phone), "wait", "known" (from now on she has his phone's print), "more", "enough" (of this call), "not his",
        "again" (the same turn sent twice), "other" (the very voice of another one she knows). The tablet's print is never touched by it"""
        now = s.clock() if now is None else now; pid, talk = str(pid)[:40], str(talk)[:24]
        if vec is None or sec < 1.2: return ""
        with s.lock:
            if not fits(vec, hz, kind): return "unfit"
            q = s.p.setdefault(pid, s.new())
            if any(x[3] == talk and dot(x[0], vec) > .999 for x in q["ph"] + q["pw"]): return "again"
            row = (vec, float(sec), now, talk)
            if q["ph"] and dot(mean([x[0] for x in q["ph"]]), vec) >= NEAR:   # (NEAR, and its first turns stay: a brother with much the same voice would have taken it over in six calls; the advisor)
                if sum(x[3] == talk for x in q["ph"]) >= PH_CALL: return "enough"
                q["ph"] = q["ph"][:PH_NEED] + (q["ph"][PH_NEED:] + [row])[-(PHONES - PH_NEED):]; s.drop(pid); s.dirty = s.dirty or "wait"; return "more"
            q["pw"] = ([x for x in q["pw"] if now - x[2] <= 10 * AGE] + [row])[-PHONES:]; s.dirty = s.dirty or "wait"
            l = [q["pw"][i] for i in alike(q["pw"])]
            if len(l) < PH_NEED or sum(x[1] for x in l) < PH_S or len(l) < .6 * len(q["pw"]) or len({x[3] for x in l}) < 2: return "not his" if q["ph"] else "wait"
            m = mean([x[0] for x in l])
            if q["ph"]:   # another voice comes from his phone again and again. The first one may have been his wife's: where the tablet's own print of him says which of the two he is, that decides; else the one of more calls
                tab, old = s.print(pid) if s.size(pid) >= FEW else None, mean([x[0] for x in q["ph"]]); c = lambda rows: len({x[3] for x in rows})
                if not (dot(tab, m) >= LIKE > dot(tab, old) if tab else c(l) >= 3 and c(l) > c(q["ph"])): return "not his"
            if not suits(m, kind): q["pw"] = []; return "unfit"
            if any(s.near(i, m)[0] >= SAME for i in s.known() if i != pid): return "other"   # (somebody else has had his phone, or that one's print is wrong: nobody can say from here)
            q["ph"], n = [], {}
            for x in sorted(l, key=lambda x: x[2]):
                n[x[3]] = n.get(x[3], 0) + 1
                if n[x[3]] <= PH_CALL: q["ph"].append(x)
            q["pw"] = []; s.drop(pid); s.dirty = "print"; return "known"

    # ---- the people
    def forget(s, pid):
        with s.lock:
            if s.p.pop(str(pid)[:40], None) is None: return False
            s.drop(str(pid)[:40]); s.dirty = "print"; return True

    def only(s, pids, gone=(), now=None):
        """people that are no longer in the app are forgotten here too: whom he deleted (gone) at once; one who is only missing from the list after GONE (Dec 25: a list that came shorter for a while, a tablet
        wiped or half filled again, threw every other voice away within five minutes, for good). pids None = there is no list to go by"""
        now = s.clock() if now is None else now; n = 0
        with s.lock:
            for p in list(s.p):
                q = s.p[p]
                if p in gone: n += s.forget(p)
                elif pids is None: continue   # (no list at all, or an empty one: nobody is «missing» by that; only whom he deleted goes)
                elif p in pids:
                    if q.get("g"): q["g"] = 0.0; s.dirty = s.dirty or "wait"
                elif q.get("g") and now - q["g"] >= GONE: n += s.forget(p)
                elif not q.get("g"): q["g"] = float(now); s.dirty = s.dirty or "wait"
        return n

    def clear(s):
        with s.lock: s.p.clear(); s.m.clear(); s.talks.clear(); s.dirty = "print"

    def view(s):
        """numbers only: for «house farida voices»"""
        # (Dec 25: s.n has a «known» of its own, how many became known since the start, and it was written over the number of voices she has: after every start of the house it read 0)
        with s.lock: return {**s.n, "learnt": s.n["known"], "known": len(s.known()), "waiting": sum(1 for p in s.p if s.size(p) < FEW and s.p[p]["c"]), "sentences": sorted((s.size(p) for p in s.known()), reverse=True), "phone": sum(len(q["ph"]) for q in s.p.values()), "phone_waiting": sum(len(q["pw"]) for q in s.p.values())}
