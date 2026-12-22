"""The tablet tests herself in silence (the owner, Dec 22 «عايز حل نهائي لمشكلة التواصل … اسهر عليها»): the house hands «فريدة»
made-up sentences from a branch, her ears hear them instead of the mic, the whole way runs for real with her speaker at zero,
and what happened when comes back (farida/app/src/main/assets/selftest.js). Everything lives in RAM: nothing on the disks.
`house farida selftest` = the last results, a line per sentence · `selftest full [name]` = all of it · `selftest <branch>/<job>
[step,step…] [force]` = run farida/tests/self/<job>.json of that branch now (she reads her orders every ~20 s)"""
import json, re, threading, time, urllib.request

KEEP, MAX_JOB = 12, 8 << 20
_st = {"lock": threading.Lock(), "id": 0, "run": "", "at": 0.0, "given": 0.0, "job": None, "err": "", "res": []}


def _load(repo, branch, name):
    with urllib.request.urlopen(f"https://raw.githubusercontent.com/{repo}/{branch}/farida/tests/self/{name}.json?t={int(time.time())}", timeout=30) as r:
        return json.loads(r.read(MAX_JOB))


def pick(job, only=""):
    """the job with its steps in the order asked («time,joke»), 8 at most"""
    steps = [s for s in job.get("steps") or [] if isinstance(s, dict) and s.get("clip")]
    if only:
        by = {s.get("name"): s for s in steps}
        steps = [by[x] for x in only.split(",") if x in by]
    return {**{k: job[k] for k in ("force", "ready") if k in job}, "steps": steps[:8]}


def line(s):
    m = s.get("ms") or {}
    t = " ".join(f"{k}={m[k]}" for k in ("hit", "sure", "up", "soon", "ask", "first", "aloud", "done") if m.get(k) is not None)
    return f"{s.get('name')} | {t or '-'} | {' / '.join(s.get('words') or [])}" + (f" | {'; '.join(s.get('tools') or [])}" if s.get("tools") else "")


def cmd(what, repo, act):
    what = str(what or "").strip()
    q = re.fullmatch(r"full(?: ([\w.-]{1,40}))?", what)
    if not what or q:
        with _st["lock"]:
            now = time.time(); res = list(_st["res"])
            out = {"run": _st["run"], "id": _st["id"], "err": _st["err"], "asked_s": int(now - _st["at"]) if _st["at"] else None, "taken_s": int(now - _st["given"]) if _st["given"] else None}
        if q: out["res"] = [r for r in res if not q.group(1) or q.group(1) in (r.get("run") or "") or str(r.get("id")) == q.group(1)][-3:]
        else: out["res"] = [{"id": r.get("id"), "run": r.get("run"), "ago_s": int(now - r["got"]), "v": r.get("v"), "model": r.get("model"), "ready": r.get("ready"), "why": r.get("why"), "end": r.get("end"), "steps": [line(s) for s in r.get("steps") or []]} for r in res[-4:]]
        return json.dumps(out, ensure_ascii=False)
    m = re.fullmatch(r"([A-Za-z0-9][\w-]{0,59})/([\w-]{1,40})(?: (?!force$)([\w.,-]{1,80}))?( force)?", what)
    if not m: return "selftest <branch>/<job> [step,step] [force]"
    with _st["lock"]:
        if _st["job"] and time.time() - _st["at"] < 60 and not _st["given"]: return "one is waiting for her already"
        _st.update(id=max(_st["id"] + 1, int(time.time()) % 10**8), run=what, at=time.time(), given=0.0, job=None, err="")
        i = _st["id"]
    try:
        job = pick(_load(repo, m.group(1), m.group(2)), m.group(3) or "")
        if not job["steps"]: raise ValueError("no such steps")
    except Exception as e:
        with _st["lock"]: _st["err"] = (type(e).__name__ + ": " + str(e))[:160]
        return "not started: " + _st["err"]
    if m.group(4): job["force"] = True   # also with somebody in front, or the TV on
    with _st["lock"]: _st["job"] = {**job, "id": i, "name": what}
    act("selftest", "")
    return f"#{i}: {len(job['steps'])} sentences wait for her (≤ ~20 s, then up to 2 min); `house farida selftest` shows it"


def out():
    """GET /farida/selftest: her job, once"""
    with _st["lock"]:
        j = _st["job"]; _st["job"] = None
        if j: _st["given"] = time.time()
    return j or {"steps": []}


def took(obj):
    """POST /farida/selftest: what happened"""
    if not isinstance(obj, dict): return 400, {"error": "no"}
    r = {k: obj.get(k) for k in ("id", "v", "at", "why", "model", "ready", "cushion", "end")}
    r["steps"] = [s for s in obj.get("steps") or [] if isinstance(s, dict)][:8]
    with _st["lock"]:
        r.update(run=_st["run"] if r["id"] == _st["id"] else str(obj.get("name") or "")[:80], got=time.time())
        _st["res"] = (_st["res"] + [r])[-KEEP:]
    return 200, {"ok": 1}
