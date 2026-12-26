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
    return "\n".join(out + rules(P, rnd, n))


def _mid(looks): return _unit([sum(c) for c in zip(*looks)])


def rules(P, rnd, n):
    """the choices for a better rule, on the same looks. A stranger = three of a person's looks with that person taken out; themselves = ONE look with every look of
    theirs that is like it (>= .75) taken out too: an angle, a light she has never kept (the hard case: they must not become a new person)"""
    T = {}
    for p in P:
        rest = [x for x in P if x is not p]; pick = rnd.sample(p[2], min(n, len(p[2]))); s = [_marks(e, rest) for e in pick]; g = []
        for e in pick:
            far = [x for x in p[2] if _dot(x, e) < .75]
            if len(far) >= 3: g.append(_marks(e, [(p[0], p[1], far, _mid(far))]))
        T[p[0]] = ([[rnd.choice(s) for _ in range(3)] for _ in range(150)], g)
    ids = list(T); pct = lambda l: f"{100 * sum(l) / len(l):.0f}" if l else "-"; avg = lambda t, k: sum(x[k] for x in t) / len(t)
    out = ["themselves from an angle she never kept, 10%/half: " + " ".join(f"{i}: " + ",".join(f"{k} {_q([x[k] for x in T[i][1]], .1, .5)}" for k in ("max", "k3", "mid")) for i in ids),
           "NEW when mid < a and max < b: % of strangers kept | % of themselves wrongly kept (" + " ".join(ids) + ")"]
    for a in (.34, .38, .42, .46):
        for b in (.42, .46, .52):
            out.append(f"a {a} b {b}: " + " ".join(pct([avg(t, 'mid') < a and max(x['max'] for x in t) < b for t in T[i][0]]) for i in ids) + " | " + " ".join(pct([x["mid"] < a and x["max"] < b for x in T[i][1]]) for i in ids))
    out.append("NAMED at max >= .42 and mid >= c, or (twice) max >= .363 and mid >= d: % of strangers named | % of themselves named")
    for c, d in ((-1, -1), (.3, .36), (.34, .4), (.38, .44), (.42, .48)):
        f = lambda x: x["max"] >= .42 and x["mid"] >= c or x["max"] >= .363 and x["mid"] >= d
        out.append(f"c {c} d {d}: " + " ".join(pct([sum(f(x) for x in t) >= 2 for t in T[i][0]]) for i in ids) + " | " + " ".join(pct([f(x) for x in T[i][1]]) for i in ids))
    odd = []
    for p in P:   # looks that sit nearer to somebody else's middle than to their own: taken in by mistake
        odd.append(f"{p[0]} {sum(max((_dot(e, x[3]), x[0]) for x in P)[1] != p[0] for e in p[2])}/{len(p[2])}")
    return out + ["looks nearer to another person: " + " ".join(odd), "middles: " + " ".join(f"{a[0]}~{b[0]} {_dot(a[3], b[3]):.2f}" for i, a in enumerate(P) for b in P[i + 1:])]
