"""How much each picture of a person helps her know them (Dec 28, he said on a person's pictures: «حطلي تحت كل صوره نسبه تعرف
فريده منها عالشخصيه كام فالميه و رتبهم من النسب الاقل للاعلي … امسح او انقل الصور اللي مش بتفيد»).

pct = from this picture alone, the share of the same person's OTHER pictures she would know them in: the same numbers and the
same bar as her own naming on the tablet (cosine >= SURE, faces.js). A blurred, cut or wrong picture is near none of them.
like = the id of somebody else whose pictures this one fits more than it fits its own person's: likely to be moved there.
Which pairs match is kept in RAM only, a bit each, so opening the page again or after a deletion costs nothing; no names, no logs."""
import math, threading
from operator import mul

SURE = .42
LIKE_MIN = 10          # percent: under it «like somebody else» is chance
_mem = {"idx": {}, "near": [], "done": [], "lock": threading.Lock()}

def _norm(e):
    n = math.sqrt(sum(map(mul, e, e)))
    return [x / n for x in e] if n else None

def _clear(): _mem.update(idx={}, near=[], done=[])

def scores(pid, people):
    """{look key: {"pct": 0-100 or None, "like": id or ""}} for one person of the list"""
    me = next((p for p in people if p.get("id") == pid), None)
    rows = lambda p: list(zip(p.get("lk") or [], p.get("emb") or [])) if len(p.get("lk") or []) == len(p.get("emb") or []) else []
    if not me: return {}
    with _mem["lock"]:
        if len(_mem["idx"]) > 6000: _clear()
        idx, near, done = _mem["idx"], _mem["near"], _mem["done"]
        vec, mask, back = {}, {}, {}
        for p in people:
            if p is not me and (p.get("unk") or not p.get("emb")): continue
            m = 0
            for k, e in rows(p):
                i = idx.get(k)
                if i is None: i = idx[k] = len(near); near.append(0); done.append(0)
                m |= 1 << i; back[i] = e
            mask[p.get("id")] = m
        every, out = 0, {}
        for m in mask.values(): every |= m
        def v(i):
            if i not in vec: vec[i] = _norm(back[i])
            return vec[i]
        mine = mask.get(pid, 0)
        for k, _ in rows(me):
            i = idx[k]; bit = 1 << i; todo = every & ~done[i] & ~bit; a = v(i) if todo else None
            while todo:
                low = todo & -todo; j = low.bit_length() - 1; todo ^= low; b = v(j)
                done[i] |= low; done[j] |= bit
                if a and b and sum(map(mul, a, b)) >= SURE: near[i] |= low; near[j] |= bit
            others = mine & ~bit; n = others.bit_count()
            pct = round(100 * (near[i] & others).bit_count() / n) if n else None
            like, top = "", max(pct or 0, LIKE_MIN - 1)
            for q, m in mask.items():
                if q == pid or not m: continue
                s = round(100 * (near[i] & m).bit_count() / m.bit_count())
                if s > top and (n or s >= 50): like, top = q, s
            out[k] = {"pct": pct, "like": like}
        return out
