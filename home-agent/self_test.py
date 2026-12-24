"""The tablet tests herself in silence (the owner, Dec 22 «عايز حل نهائي لمشكلة التواصل … اسهر عليها»): the house hands «فريدة»
made-up sentences from a branch, her ears hear them instead of the mic, the whole way runs for real with her speaker at zero,
and what happened when comes back (farida/app/src/main/assets/selftest.js). Everything lives in RAM: nothing on the disks.
`house farida selftest` = the last results, a line per sentence · `selftest full [name]` = all of it · `selftest <branch>/<job>
[step,step…] [force]` = run farida/tests/self/<job>.json of that branch now (she reads her orders every ~20 s)
`selftest net [bare,hers,awake,blob]` = her line instead (Dec 23): how long the same few asks take from the tablet and, in the same minute, from this box: the
way to the house, to Google, a session, her first sound. Nothing is heard, said or shown: she may be silent and he may be there
`selftest still` = only how long her page stands still, for 15 s: what makes everything of hers late
`selftest room` = the map of her room for hide and seek (build 97): five looks, how long each takes, the things she knows there"""
import json, re, socket, threading, time, urllib.parse, urllib.request
import live_bench

KEEP, MAX_JOB = 12, 8 << 20
_st = {"lock": threading.Lock(), "id": 0, "run": "", "at": 0.0, "given": 0.0, "job": None, "err": "", "res": [], "here": None}
ASKS = ["عاصمة فرنسا إيه؟", "قولي اسم لون من الألوان في جملة.", "السما لونها إيه بالنهار؟"]   # (the same as selftest.js)
MODEL = "gemini-2.5-flash-native-audio-preview-09-2025"


def here(key, connect=None, model=MODEL):
    """the same look from this box: [ms] for Google's door (a plain connection), then one bare session and its asks"""
    out, t0 = {"door": [], "open": -1, "ready": -1, "asks": []}, time.time(); ms = lambda a: int((time.time() - a) * 1000)
    if connect is None:
        for _ in range(4):
            a = time.time()
            try: socket.create_connection((live_bench.HOST, 443), 8).close(); out["door"].append(ms(a))
            except OSError: out["door"].append(-1)
    ws, a = None, time.time()
    try:
        ws = (connect or (lambda: live_bench.WS(live_bench.HOST, live_bench.PATH % "v1beta" + urllib.parse.quote(key, safe=""))))(); out["open"] = ms(a)
        ws.send({"setup": {"model": "models/" + model, "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": "Kore"}}}, "thinkingConfig": {"thinkingBudget": 0}},
                           "systemInstruction": {"parts": [{"text": "ردي بالمصري في جملة قصيرة واحدة."}]}, "outputAudioTranscription": {}}})
        while True:
            m = ws.recv(12)
            if m is None: out["err"] = ws.closed; return out
            if "setupComplete" in json.loads(m): break
        out["ready"] = ms(a)
        for x in ASKS:
            q, b = {}, time.time(); out["asks"].append(q)
            ws.send({"clientContent": {"turns": [{"role": "user", "parts": [{"text": x}]}], "turnComplete": True}})
            while time.time() - b < 12 and time.time() - t0 < 60:
                m = ws.recv(12)
                if m is None: out["err"] = ws.closed; return out
                n = ms(b); sc = json.loads(m).get("serverContent") or {}; q.setdefault("ack", n)
                if sc.get("outputTranscription"): q.setdefault("text", n)
                if any("inlineData" in p for p in (sc.get("modelTurn") or {}).get("parts") or []): q.setdefault("first", n); q["last"] = n
                if sc.get("generationComplete"): q.setdefault("whole", n)
                if sc.get("turnComplete"): q["done"] = n; break
            time.sleep(0.4)
    except Exception as e: out["err"] = (type(e).__name__ + ": " + str(e))[:120].replace(key or "\0", "KEY")
    finally:
        if ws: ws.close()
    return out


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


def _net(kinds, act, key):
    with _st["lock"]:
        if _st["job"] and time.time() - _st["at"] < 60 and not _st["given"]: return "one is waiting for her already"
        _st.update(id=max(_st["id"] + 1, int(time.time()) % 10**8), run="net", at=time.time(), given=0.0, err="", here=None)
        i = _st["id"]; _st["job"] = {"id": i, "name": "net", "net": kinds if isinstance(kinds, dict) else {"kinds": kinds} if kinds else 1, "steps": []}
    def mine():
        r = here(key)
        with _st["lock"]: _st["here"] = {**r, "id": i}
    if key: threading.Thread(target=mine, daemon=True).start()
    act("selftest", "")
    return f"#{i}: her line is being looked at (≤ ~20 s, then about a minute); `house farida selftest full` shows it beside this box's"


def cmd(what, repo, act, key=""):
    what = str(what or "").strip()
    n = re.fullmatch(r"net(?: ((?:bare|hers|awake|blob)(?:,(?:bare|hers|awake|blob))*))?", what)
    if n: return _net(n.group(1).split(",") if n.group(1) else None, act, key)
    if what == "still": return _net({"still": 15}, act, "")
    if what == "room": return _net({"room": 5}, act, "")
    q = re.fullmatch(r"full(?: ([\w.-]{1,40}))?", what)
    if not what or q:
        with _st["lock"]:
            now = time.time(); res = list(_st["res"])
            out = {"run": _st["run"], "id": _st["id"], "err": _st["err"], "asked_s": int(now - _st["at"]) if _st["at"] else None, "taken_s": int(now - _st["given"]) if _st["given"] else None}
            if _st["here"]: out["here"] = _st["here"]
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
    if isinstance(obj.get("net"), dict): r["net"] = obj["net"]
    with _st["lock"]:
        r.update(run=_st["run"] if r["id"] == _st["id"] else str(obj.get("name") or "")[:80], got=time.time())
        _st["res"] = (_st["res"] + [r])[-KEEP:]
    return 200, {"ok": 1}
