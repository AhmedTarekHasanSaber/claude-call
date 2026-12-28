"""The album's faces for her tablet (Dec 28, he said on «وشوش من الألبوم»: «عايزك تستفيد من تعلم الوشوش دي برضو ف فريده تابلت انها تعرف
الناس»). album_faces.py (cameras thread) finds and groups them, he names a group on his phone; here the best of each named group are
picked for the tablet: the newest years, near the group's own middle (a wrong face in the group stays out), none a copy of another.
Read only: that module's data and her list are never changed. Numbers only leave here: no name, no picture, no log of who."""
from farida_faces_lab import _unit, _dot, _mid, _q

KEEP, LOOK_AT = 24, 400          # faces lent for a person; the newest ones they are picked from
YEARS = 3 * 366 * 86400          # a child's face of years ago helps nobody
PURE, COPY = .5, .9              # as near the middle as this; as alike as this = the same picture again


def pick(faces, dq, n=KEEP):
    """faces of one person [fid, photo, date, sure, x, y, w, h, q8] -> up to n unit vectors"""
    l = sorted(faces, key=lambda f: (-f[2], f[0]))
    if l and l[0][2]: l = [f for f in l if f[2] and l[0][2] - f[2] <= YEARS]
    es = [_unit(dq(f[8])) for f in l[:LOOK_AT]]
    for _ in range(2):
        if not es: return []
        m = _mid(es); es = [e for e in es if _dot(e, m) >= PURE]
    out = []
    for e in es:
        if len(out) >= n: break
        if all(_dot(e, x) < COPY for x in out): out.append(e)
    return out


def lent(S, dq, auto=False):
    """{person id: [unit vectors]} of the groups he named (auto: also those only guessed, for the measuring)"""
    if not S.get("on"): return {}
    fx = {f[0]: f for f in S["faces"]}; by = {}
    for g in S["groups"]:
        pid = g.get("id") or (g.get("auto") if auto else "")
        if pid and not g.get("hidden"): by.setdefault(pid, []).extend(fx[x] for x in g["fids"] if x in fx)
    return {p: v for p, v in ((p, pick(f, dq)) for p, f in by.items()) if len(v) >= 4}


def report(people, S, dq):
    """would the album's faces alone name the looks her own camera took? right = their own looks named so; wrong = anybody else's"""
    P = [(str(p.get("id")), p.get("role") or "", [_unit(e) for e in p.get("emb") or []]) for p in people if p.get("emb") and not p.get("unk")]
    named = lent(S, dq); al = {k: (v, _mid(v)) for k, v in lent(S, dq, True).items()}; num = {p[0]: "p%d" % i for i, p in enumerate(P)}
    out = [f"{len(S['groups'])} groups, {sum(1 for g in S['groups'] if g.get('id'))} named, lent: "
           + " ".join(f"{num.get(k, 'x')}{'' if k in named else '(guess)'} {len(v[0])}" for k, v in al.items())]
    rows = []   # (whose look, its nearest first: [(id, best, middle)])
    for i, _, looks in P:
        for e in looks[:: max(1, len(looks) // 60)]:
            rows.append((i, sorted(((k, max(_dot(e, x) for x in v), _dot(e, m)) for k, (v, m) in al.items()), key=lambda r: -r[2])))
    for k in al:
        a = [next(r for r in rs if r[0] == k) for i, rs in rows if i == k]; b = [next(r for r in rs if r[0] == k) for i, rs in rows if i != k]
        out.append(f"{num.get(k, 'x')}: own looks {len(a)} best {_q([r[1] for r in a], .1, .5, .9)} middle {_q([r[2] for r in a], .1, .5, .9)}"
                   f" | others {len(b)} best {_q([r[1] for r in b], .5, .9, .99)} middle {_q([r[2] for r in b], .5, .9, .99)}")
    for t in (.4, .45, .5):
        for m in (.35, .4, .45, .5):
            ok = {}; bad = tot = 0
            for i, rs in rows:
                hit = rs[0][0] if rs and rs[0][1] >= t and rs[0][2] >= m and (len(rs) < 2 or rs[0][2] - rs[1][2] >= .06) else ""
                if i in al: ok.setdefault(i, []).append(hit == i)
                bad += bool(hit) and hit != i; tot += 1
            out.append(f"best {t} middle {m}: right " + " ".join(f"{num[i]} {100 * sum(v) / len(v):.0f}%" for i, v in ok.items()) + f" | wrong {bad}/{tot}")
    return "\n".join(out + who(P, num, S, dq))


def who(P, num, S, dq):
    """whose face is in each group that has a name or a guess, by the photos' year: how near the year's middle is to each person's middle"""
    import time
    fx = {f[0]: f for f in S["faces"]}; mids = [(num[i], role[:3], len(l), _mid(l)) for i, role, l in P]
    out = ["people: " + " ".join(f"{n} {r} {k}" for n, r, k, _ in mids), "people's middles: " + " ".join(f"{a[0]}~{b[0]} {_dot(a[3], b[3]):.2f}" for i, a in enumerate(mids) for b in mids[i + 1:] if _dot(a[3], b[3]) >= .3)]
    big = sorted((g for g in S["groups"] if not g.get("hidden")), key=lambda g: -len(g["fids"]))[:12]
    for g in [g for g in S["groups"] if g.get("id") or g.get("auto")][:6] + [g for g in big if not g.get("id") and not g.get("auto")]:
        ys = {}
        for x in g["fids"]:
            if x in fx: ys.setdefault(time.gmtime(fx[x][2]).tm_year if fx[x][2] else 0, []).append(fx[x])
        out.append(f"group of {len(g['fids'])} " + (f"named {num.get(g['id'], 'x')}" if g.get("id") else f"guess {num.get(g['auto'], 'x')}" if g.get("auto") else "no name"))
        for y in sorted(ys):
            es = [_unit(dq(f[8])) for f in ys[y][:: max(1, len(ys[y]) // 150)]]; m = _mid(es); near = sorted(((_dot(m, x[3]), x[0]) for x in mids), reverse=True)[:3]
            out.append(f"  {y}: {len(ys[y])} faces, together {_q([_dot(e, m) for e in es], .1, .5)}, nearest " + " ".join(f"{n} {c:.2f}" for c, n in near))
    return out
