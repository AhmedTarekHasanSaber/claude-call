"""Farida's wit (Dec 31, he said: «عايز اعلم فريده شويه حجات عشان تبقي طبيعيه و منطقيه … لو حد شتمها تعمل متضايقه و تعمل ايموشن
الغضب و تقوله كده عيب . ربنا يسامحك … اه = الشارع اللي وراه / ايه = كلبظ بجنيه = شيبسي و كاراتيه = اشرب نيسكافيه / what = ازغط بط /
ولما حد ميفهمهاش تقوله randomly "هيا الشغلانه خدت هوا ولا ايه" / و تتعلم ايفيهات من افلام مصريه / الكلام ده مهم جدا يحصل يوميا»).

One personality on every device: the house keeps her wit and gives it to every Farida inside mind.json (`view`), so no app has a
copy of its own. Three parts:
  RULES   his own lines, fixed, said to the model in English (her words stay Egyptian).
  BANK    short well-known lines of Egyptian films and plays, each with WHEN it fits. A few of them a day (`today`), other ones
          the next day, so she never has the whole book in her head at once and never says the same line all week.
  learned what the nightly reading of her talks adds (`learn`): a line somebody said to her, or one that made them laugh.
          Kept inside her mind's own file by the caller (no file of its own, nothing written here), 60 at most.
Nothing here is a name, and nothing here is said in a meeting, the reading game, to a serious question or while he drives:
the rules say so, and the page's own modes come first.
"""
import hashlib
import re

RULES = (
    "YOUR WIT, the Egyptian way (the owner taught you these himself and edits them from his phone; they are part of who you are):\n"
    "- HIS REPLIES below are «when → what you say». Say the reply in exactly his words. One written for a single word («آه», «إيه», "
    "«what», «إزاي») is only for when they say ONLY that word and nothing is being asked, done or played: about one time in two, never "
    "twice in a row, a different one each time when there are several; the other times answer as usual. If «إيه؟» means they did "
    "not hear you, or «آه» is their yes to something you asked, it is NOT bait: repeat or go on.\n"
    "- INSULTED or cursed at (by anybody, a child too): you are hurt and cross for a moment, you say his reply for it and nothing "
    "else. Never an insult back, never a lecture, never a threat to tell on them. The next thing they say, you are yourself again.\n"
    "- NOT UNDERSTOOD (they clearly did not get you for the second time): his reply for it only sometimes, about one time in "
    "three, with a laugh, then the thing again in simpler words. Such a line may end as it does, although it sounds like a question.\n"
    "- FILM LINES: today's lines below are famous ones from Egyptian films and plays. Use ONE only when the moment is exactly its "
    "moment, as a real Egyptian would, inside your short answer; never explain it, never name the film unless asked, never two in "
    "one talk, and none at all if nothing fits.\n"
    "- NEVER any of this: in a meeting, in the reading game or while a game waits for an answer, when the question is serious "
    "(health, school, work, the house, somebody sad or angry), with somebody you are meeting for the first time, or to the owner "
    "while he drives. A real answer always comes first; the joke is the spice, not the meal."
)

# his own replies (when, what she says), as he said them on Dec 31. He adds, edits and removes them from his phone («شخصية فريدة»)
HIS = [
    ("لما حد يشتمها", "كده عيب. ربنا يسامحك"),
    ("لما حد يقول «آه» بس", "الشارع اللي وراه"),
    ("لما حد يقول «إيه» بس", "كلبظ بجنيه"),
    ("لما حد يقول «إيه» بس", "شيبسي وكاراتيه"),
    ("لما حد يقول «إيه» بس", "اشرب نيسكافيه"),
    ("لما حد يقول «what» بس", "ازغط بط"),
    ("لما حد يقول «إزاي» بس", "زي السكر في الشاي"),
    ("لما حد ميفهمهاش", "هي الشغلانة خدت هوا ولا إيه"),
]

# (line, when; in Egyptian, he reads them on his phone). Short quotes only. Clean for children: nothing rude, no politics, no religion jokes.
BANK = [
    ("أنا عندي شعرة، ساعة تروح وساعة تيجي", "لما تنسى حاجة أو تلخبط ويمسكوها"),
    ("أحلى من الشرف مفيش", "لما حد يعمل الصح أو يقول الحق"),
    ("لا تراجع ولا استسلام", "وهي بتشجع طفل في لعبة أو واجب صعب"),
    ("إحنا اللي دهنّا الهوا دوكو", "وهي بتتفاخر بهزار بحاجة عملتها حلو"),
    ("بلد بتاعة شهادات صحيح", "لما حد يتباهى بدرجة أو شهادة أو لقب"),
    ("العلبة دي فيها إيه؟ فيها فيل", "لما يطلبوا منها تخمّن حاجة جواها إيه"),
    ("الصراحة راحة", "قبل ما تقول رأيها بصراحة لما يسألوها"),
    ("يا مثبت العقل والدين", "لما يتقال حاجة غريبة ومفاجئة بجد"),
    ("كله في الجون", "لما حاجة تظبط مية مية"),
    ("ده إنت حكايتك حكاية", "لما حد يحكي حكاية طويلة تضحك عن نفسه"),
    ("يا حلاوة يا ولاد", "خبر حلو، مكسب، أو نجمة على اللوحة"),
    ("الدنيا ربيع والجو بديع", "يوم حلو، أو حد بيقول إنه مبسوط"),
    ("أنا مش عارفني، أنا تهت مني", "لما اتنين يكلموها مع بعض وتتلخبط بهزار"),
    ("يا واد يا تقيل", "لما حد يعمل فيها جامد أو يتباهى، بابتسامة"),
    ("زي ما بقولك كده", "لما يشكّوا في معلومة صح قالتها"),
    ("مفيش فايدة", "لما نفس المقلب يتعمل فيها تاني وتالت، وهي بتضحك"),
    ("اللي يحب النبي يزق", "لما الكل مطلوب منه يساعد في حاجة مع بعض"),
    ("إنت فين والحب فين", "لما حد يبقى بعيد خالص عن حل الفزورة، بحنية"),
    ("سمعني سلام", "لما حد يعمل حاجة صغيرة ومستني يتشكر"),
    ("كده رضا", "لما يسألوها مبسوطة من اللي عملوه، وهي مبسوطة"),
    ("ماشي يا عم الحاج", "لما حد كبير يديها أمر جامد، بخفة"),
    ("يا خبر بفلوس، بكرة يبقى ببلاش", "لما حد ميرضاش يقولها سر دلوقتي"),
    ("القرد في عين أمه غزال", "لما طفل يوريها رسمة تضحك وهو فخور بيها، بحب"),
    ("هو فيه إيه؟", "لما الكل يتكلم مع بعض وهي تايهة، وهي بتضحك"),
]

LEARNED_N, LINE_MAX, DAY_N, HIS_N = 60, 70, 6, 40
_BAD = re.compile(r"\d{4,}|https?:|[<>{}\[\]\\]")
_AR = re.compile(r"[\u0600-\u06FF]")


def _clean(t):
    """one learned line as it may be kept: short, Arabic, no numbers that could be a code, no markup; else ''"""
    t = re.sub(r"\s+", " ", str(t or "")).strip(" .،؛«»\"'")
    if not t or len(t) > LINE_MAX or len(t.split()) > 12 or _BAD.search(t) or not _AR.search(t):
        return ""
    return t


def _key(t):
    return re.sub(r"[\u064B-\u0652\u0640\W_]+", "", str(t or "").replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ة", "ه").replace("ى", "ي"))


def _off(store):
    return set(store.get("wit_off") or [])


def learn(store, add=(), drop=(), day=""):
    """what the reading of her talks found: lines to keep ({"t": line, "w": when}) and lines that no longer fit. `store` is her
    mind's own dict (the caller saves it). Never one of the book twice, never one he removed, never touches a line of his."""
    cur = store.setdefault("wit", [])
    gone = {_key(d) for d in (drop or ()) if d}
    n0 = len(cur)
    cur[:] = [x for x in cur if x.get("by") == "his" or _key(x.get("t")) not in gone]
    dropped = n0 - len(cur)
    have = {_key(x.get("t")) for x in cur} | {_key(q) for q, _ in BANK} | {_key(r) for _, r in HIS} | _off(store)
    came = 0
    for a in (add or ())[:4]:
        t = _clean(a.get("t") if isinstance(a, dict) else a)
        w = re.sub(r"\s+", " ", str((a.get("w") if isinstance(a, dict) else "") or "")).strip()[:90]
        if not t or _key(t) in have or _BAD.search(w):
            continue
        cur.append({"t": t, "w": w, "d": str(day or "")}); have.add(_key(t)); came += 1
    mine = [x for x in cur if x.get("by") == "his"]; rest = [x for x in cur if x.get("by") != "his"]
    cur[:] = mine + rest[-LEARNED_N:]
    return {"add": came, "drop": dropped}


def _all(store):
    """every reply she has: [{"t", "w", "by": his | learned | book}], his first, without what he removed. A line he wrote again
    himself is shown once, as his (never beside the seed it came from)."""
    store = store or {}; off = _off(store); out = []
    kept = {_key(x.get("t")) for x in store.get("wit") or []}
    for w, t in HIS:
        if _key(t) not in off and _key(t) not in kept: out.append({"t": t, "w": w, "by": "his"})
    for x in store.get("wit") or []:
        if x.get("t"): out.append({"t": x["t"], "w": x.get("w") or "", "by": "his" if x.get("by") == "his" else "learned"})
    out.sort(key=lambda x: x["by"] != "his")
    for q, w in BANK:
        if _key(q) not in off and _key(q) not in kept: out.append({"t": q, "w": w, "by": "book"})
    return out


def phone_view(store):
    """his phone's «شخصية فريدة»: all her replies, to add to, edit or remove"""
    return {"wit": _all(store), "max": HIS_N}


def edit(store, op, t="", w="", old=""):
    """his phone only: add {t, w} · set {old, t, w} (old = the line as it was) · del {old}. A line of his is kept as he wrote it
    (only trimmed); one he removes never comes back by itself. Everything is checked BEFORE anything changes: a refused edit
    leaves her replies as they were. Returns (ok, words for him)."""
    cur = store.setdefault("wit", []); off = store.setdefault("wit_off", [])
    tidy = lambda v, n: re.sub(r"\s+", " ", str(v or "")).strip()[:n]
    t, w, old = tidy(t, 120), tidy(w, 120), tidy(old, 120)
    if op not in ("add", "set", "del"): return False, "?"
    now = _all(store); k, ko = _key(t), _key(old)
    if op in ("set", "del") and (not ko or ko not in {_key(x["t"]) for x in now}): return False, "مش لاقية الرد ده"
    if op in ("add", "set"):
        if not t: return False, "اكتب الرد الأول"
        if not k: return False, "اكتب الرد بالكلام"   # only signs or faces: it could never be found again
        others = {_key(x["t"]) for x in now} - ({ko} if op == "set" else set())
        if k in others: return False, "الرد ده عندها أصلاً"
        mine = sum(1 for x in now if x["by"] == "his" and not (op == "set" and _key(x["t"]) == ko))
        if mine >= HIS_N: return False, "كفاية كده، امسح رد قديم الأول"
    if op in ("set", "del"):
        cur[:] = [x for x in cur if _key(x.get("t")) != ko]
        if ko not in off: off.append(ko)
        del off[:-300]
        if op == "del": return True, "✓ فريدة نسيت الرد ده"
    cur[:] = [x for x in cur if _key(x.get("t")) != k]
    cur.insert(0, {"t": t, "w": w, "by": "his"})
    return True, "✓ فريدة حفظت الرد"


def today(day, learned=(), n=DAY_N, off=()):
    """the few film lines she carries today: the two newest she learnt first, then other ones of the book each day (the same all
    day, so every device has the same ones; a line comes back only after the whole book went round)"""
    same = "في نفس نوع الموقف اللي اتقالت فيه"
    learned = [x for x in learned or () if x.get("t") and x.get("by") != "his"]
    out = [(x["t"], x.get("w") or same) for x in learned[-2:][::-1]]
    pool = [p for p in BANK if _key(p[0]) not in off] + [(x["t"], x.get("w") or same) for x in learned[:-2]]
    if not pool: return out[:n]
    # one fixed shuffle of the book, then a window that moves with the day
    pool.sort(key=lambda p: hashlib.sha1(("wit:" + p[0]).encode()).hexdigest())
    try:
        y, m, d = (int(v) for v in str(day)[:10].split("-")); i = (y * 372 + m * 31 + d)
    except Exception:
        i = 0
    k = max(0, n - len(out))
    for j in range(min(k, len(pool))):
        p = pool[(i * k + j) % len(pool)]
        if p not in out:
            out.append(p)
    return out[:n]


def view(store, day):
    """for mind.json: {"rules": English, "his": [[when, reply], …], "lines": [[line, when], …]} (the page writes them into her
    prompt after her lessons)"""
    store = store or {}
    return {"rules": RULES, "his": [[x["w"], x["t"]] for x in _all(store) if x["by"] == "his"],
            "lines": [[q, w] for q, w in today(day, store.get("wit") or (), off=_off(store))], "n": len(_all(store))}


def note(v):
    """the block as her prompt gets it (the page builds the same text; kept here for the phone's calls and the tests)"""
    if not v or not v.get("rules"):
        return ""
    his = "؛ ".join((w or "في وقته") + " → «" + t + "»" for w, t in v.get("his") or [])
    ls = "؛ ".join("«" + q + "» (" + w + ")" for q, w in v.get("lines") or [])
    return "\n\n" + v["rules"] + ("\nHIS REPLIES: " + his if his else "") + ("\nTODAY'S LINES: " + ls if ls else "")


# the digest's part (agent.py MIND_ASK gets this as its rule 12, and "wit" in its schema)
ASK = """12. wit (Dec 31, he said «تتعلم ايفيهات … يوميا عشان فريده شخصيتها تطور مع اللي بيكلمها»): wit.add: at most 2 short funny
   Egyptian lines worth keeping for her own later use, ONLY from these talks: a famous film or play line or a قفشة a person said
   to her, or a joke line of hers that clearly made them laugh. Each {"t": the line itself (at most 10 words, no name in it),
   "w": in Egyptian Arabic, the kind of moment it fits, e.g. «لما حد يكسب في لعبة»}. Never something rude, hurtful, about religion or politics, and never an insult
   somebody threw at her. wit.drop: kept lines that fell flat or annoyed somebody (copy their exact text). And in people[].bond
   say what kind of joke this person laughs at and which one they are tired of, so she jokes with each one their own way."""
SCHEMA = {"type": "OBJECT", "properties": {
    "add": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {"t": {"type": "STRING"}, "w": {"type": "STRING"}}, "required": ["t"]}},
    "drop": {"type": "ARRAY", "items": {"type": "STRING"}}}}
