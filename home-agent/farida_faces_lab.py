# «فريده تابلت مش بتعمل بروفايل للناس الجديده اللي بتشوفهم» (Dec 26): how far a face she does NOT know lands from the people she knows, measured on the looks the
# house already has: each person in turn is taken out and is the stranger. Numbers only: no name, no picture, no look leaves the house or is written anywhere.
import random


def _unit(v):
    n = sum(x * x for x in v) ** .5 or 1.0
    return [x / n for x in v]


def _dot(a, b): return sum(x * y for x, y in zip(a, b))


def _q(l, *qs):
    l = sorted(l)
    return "/".join(f"{l[min(len(l) - 1, int(q * len(l)))]:.2f}" for q in qs) if l else "-"


def _marks(e, people):
    """one look against people [(id, role, looks, middle)] -> {max, own (max to him), k3, k8 (the third / eighth best look of the nearest one), mid (the nearest one's average face)}"""
    r = {"max": -1.0, "own": -1.0, "k3": -1.0, "k8": -1.0, "mid": -1.0}
    for _, role, looks, mid in people:
        c = sorted((_dot(e, x) for x in looks), reverse=True)
        if not c: continue
        r["max"] = max(r["max"], c[0]); r["mid"] = max(r["mid"], _dot(e, mid))
        r["k3"] = max(r["k3"], c[min(2, len(c) - 1)]); r["k8"] = max(r["k8"], c[min(7, len(c) - 1)])
        if role == "owner": r["own"] = max(r["own"], c[0])
    return r


def report(people, n=24, seed=7):
    """people: the house's list (id, role, emb). -> lines of numbers"""
    rnd = random.Random(seed); P = []
    for p in people:
        looks = [_unit(e) for e in p.get("emb") or [] if isinstance(e, list) and len(e) > 16]
        if looks: P.append((str(p.get("id"))[:6], p.get("role") or "", looks, _unit([sum(c) for c in zip(*looks)])))
    out = [f"{len(P)} people, looks {'.'.join(str(len(p[2])) for p in P)}", "as a stranger (the others only) | as themselves (their other looks): 10% / half / 90%"]
    al = {"s": [], "g": []}
    for p in P:
        pick = rnd.sample(p[2], min(n, len(p[2]))); rest = [x for x in P if x is not p]
        s = [_marks(e, rest) for e in pick]
        g = [_marks(e, [(p[0], p[1], [x for x in p[2] if _dot(x, e) < .95], p[3])]) for e in pick]
        al["s"] += s; al["g"] += g
        out.append(f"{p[0]} {p[1][:3]} {len(p[2])}: " + " ".join(f"{k} {_q([x[k] for x in s], .1, .5, .9)}|{_q([x[k] for x in g], .1, .5, .9)}" for k in ("max", "k3", "k8", "mid"))
                   + f" own {_q([x['own'] for x in s], .1, .5, .9)}")
        # the rule of today: kept as new only when no look came near anybody (three looks, the best of them < .30) and it isn't him from the side (the mean of his best < .26)
        ok = named = 0
        for _ in range(200):
            t = [rnd.choice(s) for _ in range(3)]; ok += max(x["max"] for x in t) < .3 and (p[1] == "owner" or sum(x["own"] for x in t) / 3 < .19); named += max(x["max"] for x in t) >= .42
        out.append(f"   kept as new: {ok / 2:.0f}% of the times · taken for somebody she knows: {named / 2:.0f}%")
    return "\n".join(out)
