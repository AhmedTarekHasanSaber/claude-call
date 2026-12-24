#!/usr/bin/env python3
"""Home agent: runs on the NAS, takes voice commands from the Claude Call app and
carries them out with Claude Code, then calls back with the result.

Flow:  phone --signed command--> <channel>-cmd --> agent --> `claude -p` in ./workspace
       agent --report call--> <channel>-q --> phone rings, Gemini reads the result
       phone --signed follow-up--> <channel>-a --> agent resumes the same Claude session
Anything that changes state goes through hook.py, which rings the phone for approval.
"""
import base64, collections, glob, hashlib, json, os, random, re, shlex, shutil, socket, subprocess, threading, time, urllib.error, urllib.parse, urllib.request, uuid
import ntfy, signing, mcp_server, router_scripts, tv_portal, tv_stream
import cam_eyes   # Dec 22: the cameras' own person detector (cameras thread)
import album_faces   # Dec 22: faces Farida learns from his album (cameras thread)
import farida_name   # Dec 22: her own model for «فريدة», trained on his takes (farida-tablet)
import self_test   # Dec 22: the tablet tests herself in silence (farida-tablet)
import farida_apps   # Dec 23: Plex and the other apps her tablet installs by itself (farida-tablet)
import farida_voice   # Dec 24: whose voice is it: the numbers of the voices she knows (farida-tablet)
import farida_board   # Dec 24: a child's stars board on her tablet; only his phone changes it (farida-naughty-board)
import farida_meet   # Dec 23: meeting mode: what was said is written down in the house, and its summary (farida-tablet)
import live_bench   # Dec 22: her voice's models / setups measured on Google's side with made-up sentences (farida-tablet)

WORKDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "workspace")
TITLE = "الـ NAS"
WHO = {"source": "nas", "icon": "🗄️"}
MAX_TURNS = os.environ.get("AGENT_MAX_TURNS", "15")   # Dec 20 (he asked to save tokens): was 40
AGENT_MODEL = os.environ.get("AGENT_MODEL", "sonnet")   # the NAS's own jobs; naming uses "haiku" (AGREEMENTS «Saving tokens»)
sessions = {}  # report id -> claude session id
lock = threading.Lock()

VOICE_RULES = (
    "\n\n---\nقواعد الرد: الرد بتاعك هيتقري بصوت على التليفون. في آخر رسالة اكتب الخلاصة في جملتين أو تلاتة "
    "بالعامية المصرية، من غير أكواد ولا جداول ولا رموز. لو مقدرتش تعمل الطلب، قول ليه بوضوح وإيه المطلوب منه. "
    "الخلاصة دي لازم تكون بالعربي المصري حتى لو الشغل نفسه أو الأوامر أو الطلب كانوا بالإنجليزي: ممنوع تكتبها بالإنجليزي."
)

# the owner's office desk (TarekDesk): its own portal, through /app/desk.py (login only on the NAS, /data/desk.json)
VOICE_RULES += ("\nلو الطلب عن مكتبه اللي في الشغل («المكتب»، «الديسك»، «وضع الشغل»، «ارفع/نزّل المكتب»): استخدم "
                "`python3 /app/desk.py status|stop|ping|mode X|go X` بس (X = ARRIVING للرفع، AWAY للتنزيل، WORKING للشغل، أو رقم بالسنتي مع go). "
                "«mode» بيختار الهدف من غير حركة و«go» بيحرّكه، والبوابة نفسها هي اللي بتقرر تسمح بالحركة ولا لأ: لو رفضت قوله السبب، "
                "وماتحاولش تحرّكه بطريقة تانية ولا تعدّل في كود المكتب.")

LANG_FILE = "/data/lang.json"   # the app's language, set from its settings (Dec 16): "ar" or "en"
_lang = {}
def owner_lang(set_to=None):
    """The language he reads the app in. Claude's reports, questions and fixes are written in it."""
    if set_to in ("ar", "en"):
        _lang["v"] = set_to
        try: json.dump({"lang": set_to, "at": time.strftime("%F %T")}, open(LANG_FILE, "w"))
        except OSError: pass
    if "v" not in _lang:
        try: _lang["v"] = json.load(open(LANG_FILE)).get("lang", "ar")
        except (OSError, ValueError): _lang["v"] = "ar"
    return _lang["v"]

LANG_EN_RULE = ("\n\nLANGUAGE (overrides the Arabic rule above): the owner now reads and hears this app in English. Write your "
                "final summary, any question to him, and the HOW: / PREVENT: lines in plain, natural English, not Arabic.")

JOBS = [0]   # Claude jobs running now: an update from the «الأجهزة» page waits for 0 (the restart would kill them)
_JOBS_LOCK = threading.Lock()   # many threads count up and down: an unlocked += could leave it stuck above 0 (no updates ever)

def run_claude(prompt: str, resume: str = None, mode: str = "command", model: str = None, turns: str = None):
    with _JOBS_LOCK: JOBS[0] += 1
    try: return _run_claude(prompt, resume, mode, model, turns)
    finally:
        with _JOBS_LOCK: JOBS[0] -= 1

def _run_claude(prompt: str, resume: str = None, mode: str = "command", model: str = None, turns: str = None):
    cmd = ["claude", "-p", prompt + VOICE_RULES + (LANG_EN_RULE if owner_lang() == "en" else ""), "--output-format", "json",
           "--max-turns", str(turns or MAX_TURNS), "--model", model or AGENT_MODEL]
    if resume:
        cmd += ["--resume", resume]
    print("claude:", prompt[:120], "resume" if resume else "", flush=True)
    try:
        # the request came from you (signed), so it counts as approval for what it takes to do it
        # "report" = scheduled check: only reading runs by itself, anything else rings you
        env = dict(os.environ, HOME_AGENT_MODE=mode)
        for attempt in range(3):
            p = subprocess.run(cmd, cwd=WORKDIR, capture_output=True, text=True, timeout=15 * 60, env=env)
            try: out = json.loads(p.stdout or "{}")
            except ValueError: out = {}
            if out.get("result"):
                return out["result"], out.get("session_id")
            err = (p.stderr or p.stdout or "")[-400:]
            print("claude failed:", p.returncode, err, flush=True)
            # the internet on the NAS blips (DNS): wait and try again instead of answering with an error
            if attempt < 2: time.sleep(30)
        if re.search(r"name resolution|ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ETIMEDOUT|network|socket", err, re.I):
            return "مقدرتش أوصل لـ Claude: النت على الـ NAS كان واقع وجرّبت تلات مرات. قولها تاني بعد دقيقة.", None
        return "Claude رجّع مشكلة ومقدرش يكمّل: " + (err[-200:] or "مفيش رد"), None
    except subprocess.TimeoutExpired:
        return "الطلب أخد وقت طويل أكتر من ربع ساعة ووقفته.", None
    except Exception as e:
        return f"حصلت مشكلة وأنا بشغّل Claude: {e}", None

REPORT_QUIET, REPORT_MAX = 20, 60   # reports that come together make ONE call (the owner: many calls at once got mixed up)
_rep = {"q": [], "t0": 0.0, "last": 0.0, "lock": threading.Lock(), "th": None}

def _spoken(text):
    # a report sometimes carries a written part and then «الخلاصة بالصوت»: only the spoken part goes on the call
    text = str(text or "")
    m = re.search(r"الخلاصة بالصوت\W*\n?(.+)$", text, re.S)
    if m and len(m.group(1).strip()) > 20: text = m.group(1).strip()
    return re.sub(r"\*\*|__|`|^#+\s*", "", text, flags=re.M)   # no markdown read out loud

def report(text: str, session_id: str, title: str = TITLE):
    text = _spoken(text)
    if _farida_listens(): _farida_out_add("report", text.strip())   # فريدة on the tablet hears the house too (the call still rings)
    with _rep["lock"]:
        now = time.time()
        if not _rep["q"]: _rep["t0"] = now
        _rep["q"].append((text.strip(), session_id, title)); _rep["last"] = now
        if not (_rep["th"] and _rep["th"].is_alive()):
            _rep["th"] = threading.Thread(target=_report_flush, daemon=True); _rep["th"].start()

def _report_flush():
    while True:
        time.sleep(2)
        with _rep["lock"]:
            now = time.time()
            if now - _rep["last"] < REPORT_QUIET and now - _rep["t0"] < REPORT_MAX: continue
            items = _rep["q"]; _rep["q"] = []
        if items: _report_send(items)
        return

def _report_send(items):
    """One call for everything that came together; the last offer («لو عايزني…») keeps the buttons and gets the answer."""
    offer_re = r"(لو عايزني|لو تحب|تحب أ|أعملها|أمسحه|أكمّل|قولّي|قولي)[^.؟?]*[.؟?]?\s*$"
    has = [bool(re.search(offer_re, t[-200:])) for t, _, _ in items]
    order = [i for i in range(len(items)) if not has[i]] + [i for i in range(len(items)) if has[i]]   # the question comes last
    if len(items) == 1: text, sid, title = items[0]
    else:
        text = "\n".join(("وكمان " + items[i][2] + ": " if n else items[i][2] + ": ") + items[i][0] for n, i in enumerate(order))
        last = order[-1]; sid = items[last][1]
        titles = list(dict.fromkeys(t for _, _, t in items)); title = titles[0] if len(titles) == 1 else "البيت"
    rid = "h-rep-" + uuid.uuid4().hex[:12]
    with lock:
        sessions[rid] = sid
    # the report ends with an offer («لو عايزني أمسحهم قولّي»): a tapped «أيوه» must do it, not just close the call
    offer = re.search(offer_re, text.strip()[-200:])
    opts = {"options": ["أيوه اعملها", "لأ خلاص"], "decisions": ["instructions", "approve"]} if offer else {"options": []}
    if offer:   # the buttons say «أيوه اعملها»: the phone shows what «ها» is (the offer's sentence) right above them
        sents = [x.strip() for x in re.split(r"(?<=[.؟?!])\s+|\n+", text.strip()) if x.strip()]
        hit = [x for x in sents if re.search(r"لو عايزني|لو تحب|تحب أ|أعملها|أمسحه|أكمّل", x)] or sents[-1:]
        if hit: opts["ask"] = hit[-1][:200]
    if len(items) > 1: print(f"report: {len(items)} reports in one call", flush=True)
    ntfy.publish("q", {"id": rid, "title": title, "question": text[:2500], "kind": "report", "topic": "report", **opts, **WHO})
    return rid

# ---------- the NAS calls you by itself ----------
DASH = os.environ.get("HOME_DASHBOARD", "http://127.0.0.1:8090")  # same host: the container uses network_mode: host
DAILY_AT = os.environ.get("DAILY_REPORT_AT", "19:30")      # the owner (Dec 11): report calls between 7 and 8 pm, apart (usage call at 19:00)
DOWN_CHECKS = int(os.environ.get("ALERT_AFTER_CHECKS", "3"))  # 3 x 5 min down = call you
alerts = {}  # alert id -> (service name, container, service id, container is gone)

def daily_report():
    """Every day at DAILY_AT: read the watchdog's daily report and call you with a short summary."""
    # remembered in /data so a container restart (rebuild) doesn't call you with the same report again
    mark = "/data/daily_report.last"
    try: last = open(mark).read().strip()
    except OSError: last = None
    while True:
        now = time.localtime()
        today = time.strftime("%Y-%m-%d", now)
        if time.strftime("%H:%M", now) >= DAILY_AT and last != today:
            last = today
            try: open(mark, "w").write(today)
            except OSError as e: print("daily mark:", e, flush=True)
            result, sid = run_claude(
                f"هات تقرير الـ NAS اليومي من {DASH}/api/report/nas-daily وحالة الخدمات من {DASH}/api/status، "
                "ومساحة الهاردات. قولّي الخلاصة: كله تمام ولا فيه حاجة محتاجة انتباه. لو فيه مشكلة قول هي إيه وتقترح إيه.",
                mode="report")
            report(result, sid, "تقرير الـ NAS اليومي")
        time.sleep(60)

MUTE_FILE = "/data/alert_mute.json"   # {service id: until (epoch s)}: «سيبه» / removed on purpose = no more calls about it
MISSING = re.compile(r"مش موجود|not found|no such|doesn't exist|does not exist", re.I)

def _mutes():
    try:
        with open(MUTE_FILE, encoding="utf-8") as f: return json.load(f)
    except (OSError, ValueError): return {}

def mute(sid, seconds):
    m = _mutes(); m[sid] = time.time() + seconds
    try:
        with open(MUTE_FILE, "w", encoding="utf-8") as f: json.dump(m, f)
    except OSError as e: print("mute:", e, flush=True)

# ---- the house's open problems, for «المشاكل» in the app (Dec 11, he asked: every problem shows there, a solved one
# goes away by itself, a tap on one tries every way to fix it). Each watcher adds its problem and removes it when fine.
PROBLEMS = "/data/problems.json"   # {key: {"title", "detail", "since", "last", "fixing", "tries", "note"}}
_prob = {"lock": threading.Lock()}

def _prob_load():
    try: return json.load(open(PROBLEMS, encoding="utf-8"))
    except Exception: return {}

def _prob_save(d):
    try: json.dump(d, open(PROBLEMS, "w", encoding="utf-8"), ensure_ascii=False)
    except OSError: pass

PROB_DISMISS = "/data/prob_dismissed.json"   # «سيبها» on a problem that doesn't get fixed (he asked, Dec 12): hidden 30 days
def _dismissed():
    try: return {k: v for k, v in json.load(open(PROB_DISMISS)).items() if v > time.time()}
    except Exception: return {}

def problem_dismiss(key, days=30):
    with _prob["lock"]:
        d = _prob_load(); e = d.pop(key, None); _prob_save(d)
        dm = _dismissed(); dm[key] = time.time() + days * 86400
        try: json.dump(dm, open(PROB_DISMISS, "w"))
        except OSError: pass
    if e: diag(f"problem dismissed: {key}: {e.get('title', '')}"); house_event("solved", "اتسابت: " + e.get("title", ""))
    return "تمام، شلتها من المشاكل لمدة شهر" if e else "المشكلة دي مش موجودة خلاص"

# A solved problem keeps how it was solved (he asked, Dec 12: «المشكله اللي تتصلح حط جنبها صح و سجل عندك طريقه حلها
# عشان مترجعش تاني»): shown with ✓ in «المشاكل» for 30 days, and kept for good so a problem that comes back is fixed
# the known way at once, and its cause is looked for so it stops coming back.
PROB_SOLVED = "/data/prob_solved.json"   # {key: {"title", "at", "how", "prevent", "by": claude|self, "times", "back"}}
def _solved():
    try: return json.load(open(PROB_SOLVED, encoding="utf-8"))
    except Exception: return {}

def _solved_note(key, title, how="", prevent="", by="self"):
    sv = _solved(); e = sv.get(key) or {"times": 0}
    e.update(title=title, at=time.time(), by=by, times=e.get("times", 0) + 1)
    if how or not e.get("how"): e["how"] = (how or "اتحلت لوحدها (الحاجة اللي بتراقبها رجعت تمام)")[:400]
    if prevent: e["prevent"] = prevent[:300]
    sv[key] = e
    try: json.dump(sv, open(PROB_SOLVED, "w", encoding="utf-8"), ensure_ascii=False)
    except OSError: pass
    return e

def solved_list(days=30):
    since = time.time() - days * 86400
    return sorted([dict(v, key=k) for k, v in _solved().items() if v.get("at", 0) >= since], key=lambda x: -x.get("at", 0))[:20]

def problem(key, title, detail=""):
    if key in _dismissed(): return
    with _prob["lock"]:
        d = _prob_load(); new = key not in d
        e = d.setdefault(key, {"since": time.time(), "tries": 0, "fixing": False, "note": ""})
        if new:
            old = _solved().get(key)
            if old and old.get("how"): e["known"] = old["how"]; e["back"] = old.get("times", 1)   # it was solved before: it came back
        e.update(title=title, detail=str(detail)[:400], last=time.time()); _prob_save(d)
    if new: diag(f"problem: {key}: {title}" + (f" (back again; solved before: {e.get('known', '')[:120]})" if e.get("known") else "")); house_event("problem", title)

EVENTS = "/data/events.jsonl"   # «سجل البيت»: what happened in the house, one line each {"t", "k" kind, "x" text}
_ev_lock = threading.Lock()
def house_event(kind, text):
    with _ev_lock: _house_event(kind, text)

def _house_event(kind, text):
    try:
        with open(EVENTS, "a", encoding="utf-8") as f: f.write(json.dumps({"t": round(time.time()), "k": kind, "x": str(text)[:200]}, ensure_ascii=False) + "\n")
    except OSError: pass

def _house_events(days=7):
    """The logbook for the app: the stored events, the camera events (clips) and the power cuts, newest first."""
    since = time.time() - days * 86400; ev = []
    try:
        with _ev_lock:
            lines = open(EVENTS, encoding="utf-8").read().splitlines()
            if len(lines) > 4000:
                lines = lines[-3000:]
                with open(EVENTS + ".tmp", "w", encoding="utf-8") as f: f.write("\n".join(lines) + "\n")
                os.replace(EVENTS + ".tmp", EVENTS)
        for l in lines:
            try: e = json.loads(l)
            except ValueError: continue
            if e.get("t", 0) >= since: ev.append(e)
    except OSError: pass
    try:
        with open(CAM_FILE, encoding="utf-8") as f: lab = {c.get("name"): c.get("label") or c.get("name") for c in json.load(f).get("cameras") or []}
    except (OSError, ValueError): lab = {}
    for c in _clips_list(400):
        if c["t"] >= since:
            who = " و".join(c.get("who") or []) + (" و" if c.get("who") and c.get("strangers") else "") + ("شخص مش معروف" if c.get("strangers") else "")
            ev.append({"t": c["t"], "k": "cam", "x": (who + " على " if who else "حركة على ") + (" و".join(lab.get(x, x) for x in c["cams"]) if c["cams"] else "الكاميرات")
                       + (f" ({c['dur']} ثانية)" if c.get("dur") else ""), "clip": c["name"]})
    for c in _power_info().get("cuts") or []:
        if c["to"] >= since:
            m = max(1, round((c["to"] - c["from"]) / 60))
            ev.append({"t": c["from"], "k": "power", "x": f"النور قطع {m} دقيقة" if m < 60 else f"النور قطع {m // 60} ساعة و{m % 60} دقيقة"})
    ev.sort(key=lambda e: -e["t"])
    return ev[:400]

def problem_ok(key, how="", prevent="", by="self"):
    with _prob["lock"]:
        d = _prob_load()
        if key not in d: return
        e = d.pop(key); _prob_save(d)
        rec = _solved_note(key, e.get("title", ""), how, prevent, by)
    diag(f"problem solved: {key}: {e.get('title', '')} | how: {rec.get('how', '')[:200]}" + (f" | prevent: {prevent[:150]}" if prevent else ""))
    house_event("solved", "اتحلت: " + e.get("title", ""))

def problems_list():
    d = _prob_load()
    return sorted([dict(v, key=k) for k, v in d.items()], key=lambda x: -x.get("since", 0))

def fix_problem(key, auto=False):
    """A tap on a problem in the app (or `problems_autofix` by itself): Claude tries every way to fix it, checks, and it
    goes away when it is fixed. A try by itself that didn't fix it stays quiet until the last one (no call per try)."""
    with _prob["lock"]:
        d = _prob_load(); e = d.get(key)
        if not e or e.get("fixing"): return
        e["fixing"] = True; e["tries"] = e.get("tries", 0) + 1; e["tried_at"] = time.time(); _prob_save(d)
    ok = False; note = ""
    try:
        result, sid = run_claude(
            f"صاحب البيت داس على مشكلة في صفحة «المشاكل» في التطبيق وعايزها تتحل: «{e['title']}». التفاصيل: {e.get('detail', '')}. "
            f"من {time.strftime('%d/%m %H:%M', time.localtime(e.get('since', time.time())))}. محاولات قبل كده: {e.get('tries', 1) - 1}"
            f"{' (آخرها قالت: ' + e.get('note', '') + ')' if e.get('note') else ''}. "
            + (f"المشكلة دي اتحلت قبل كده {e.get('back', 1)} مرة بالطريقة دي: «{e['known']}». جرّبها الأول، وبعدين دوّر ليه رجعت "
               "وامنع رجوعها (سكريبت/cron/إعداد ثابت يفضل بعد الريستارت). " if e.get("known") else "") +
            "حاول بكل الطرق تحلّها بنفسك: انزل لحد السبب (ssh nas / ssh router / /app/tv.sh / /app/desk.py / اللوجات في /data)، "
            "ولو السبب في حاجة تانية (مثلاً الكاميرات مش على الشبكة عشان واي فاي الراوتر أو خدمة فيه واقفة) صلّح السبب نفسه: "
            "service restart_wireless / restart_dnsmasq / restart_crond على الراوتر مسموح، بس مش قناة الواي فاي ولا الـ VPN. "
            "جرّب طريقة ورا التانية (لحد 5 طرق مختلفة) وبعد كل واحدة اتأكد بنفسك إنها اتحلت فعلًا. ممنوع تلمس ollama أو TarekAIBrain أو local-ai، "
            "أو تغيّر قناة الواي فاي، أو تلمس كاميرا hasky، أو تكتب/تطلب باسوردات، أو تقفل التلفزيون وحد بيتفرج. "
            # Dec 15 00:40 a fix of «clips don't play» played a 10-second clip on the TV again and again past midnight
            "التلفزيون: شغّل عليه حاجة للتجربة مرتين بالكتير في المحاولة كلها، ومن 11 بالليل لـ 8 الصبح ماتشغّلش عليه أي حاجة خالص "
            "(دوّر من اللوجات و adb logcat و ffprobe بس، والتجربة على الشاشة تستنى الصبح)، وبعد التجربة رجّعه زي ما كان. "
            f"ماتقفلش أي حاجة هو مشغّلها: الملف {FACE_ON_FILE} (كليبات الحركة على التلفزيون) بالذات ماتمسحوش أبداً. "
            "قوله بالمصري في جملتين اللي عملته والنتيجة، ولو محتاج منه حاجة قوله بالظبط. "
            "لو اتحلت: قبل آخر سطر اكتب سطر يبدأ بـ HOW: فيه الطريقة اللي حلّتها بالظبط (الأمر/الإعداد) في جملة، "
            "وسطر يبدأ بـ PREVENT: فيه اللي عملته عشان ماترجعش تاني (أو «مفيش» لو ماينفعش). "
            "آخر سطر في ردك لازم يكون بالظبط RESOLVED لو اتحلت واتأكدت، أو NOT RESOLVED لو لأ.", mode="command")
        ok = bool(re.search(r"(?<!NOT )RESOLVED\s*$", result.strip()))
        text = re.sub(r"\s*(NOT )?RESOLVED\s*$", "", result.strip())
        mh = re.search(r"^\s*HOW:\s*(.+)$", text, re.M); mp = re.search(r"^\s*PREVENT:\s*(.+)$", text, re.M)
        how, prevent = (mh.group(1).strip() if mh else ""), (mp.group(1).strip() if mp else "")
        text = re.sub(r"^\s*(HOW|PREVENT):.*$\n?", "", text, flags=re.M).strip()
        if ok and not how: how = text[-300:]
        note = text[-200:]
        if ok or not auto or e.get("tries", 1) >= AUTOFIX_TRIES:
            report(text or "حاولت أحل المشكلة ومعرفتش أوصل لنتيجة.", sid, "المشاكل")
    except Exception as ex: note = f"وقف: {ex}"[:200]
    if ok: problem_ok(key, how, prevent, "claude")
    else:
        with _prob["lock"]:
            d = _prob_load()
            if key in d: d[key].update(fixing=False, note=note); _prob_save(d)

AUTOFIX_TRIES = 3
def problems_autofix():
    """He said (Dec 12): «المشاكل بتتجمع بس مش بتتحل ولا تختفي». Each open problem gets fixed without a tap: 10 min after
    it opened, then again after 2 h, then 3 h (3 tries; he hears the result when it is fixed or after the last try).
    One at a time. A tap in the app still tries at once."""
    time.sleep(300)
    while True:
        try:
            now = time.time()
            for p in problems_list():
                if p.get("fixing") and now - p.get("tried_at", now) > 3600:   # a try that died with the agent: not «fixing» forever
                    with _prob["lock"]:
                        d = _prob_load()
                        if p["key"] in d: d[p["key"]]["fixing"] = False; _prob_save(d)
                    continue
                if p.get("fixing") or p.get("tries", 0) >= AUTOFIX_TRIES or now - p.get("since", now) < (120 if p.get("known") else 600): continue
                if p["key"].startswith("tv-") and not 8 <= time.localtime(now).tm_hour < 23: continue   # the TV isn't tried at night
                if now - p.get("tried_at", 0) < 3600 * (p.get("tries", 0) + 1): continue
                diag(f"autofix {p['key']} (try {p.get('tries', 0) + 1})"); fix_problem(p["key"], auto=True); break
        except Exception as e:
            print("autofix:", e, flush=True)
        time.sleep(300)

_svc_restart, _svc_fixed = {}, {}
def quiet_ids():   # the portal's ids of the QUIET containers: off outside 19-22 on purpose
    return set(QUIET) | {c.replace("-", "") for c in QUIET}

def watch_services():
    """Calls you (topic «أعطال») when a service stays down after the watchdog had its chance."""
    down, called = {}, {}
    while True:
        try:
            st = json.loads(urllib.request.urlopen(f"{DASH}/api/status", timeout=20).read().decode())
            cfg = {s["id"]: s for s in json.loads(urllib.request.urlopen(f"{DASH}/api/config", timeout=20).read().decode())["services"]}
            for sid, r in (st.get("results") or {}).items():
                # «warn» = the container is up but its page doesn't answer (Dec 15 Plex, never said): a problem too
                if not r or r.get("level") not in ("down", "warn") or (r.get("level") == "warn" and sid in quiet_ids()):
                    if down.pop(sid, None) is not None or ("svc:" + sid) in _prob_load():
                        problem_ok("svc:" + sid, *(_svc_fixed.pop(sid, ("",)) ))
                    continue
                down[sid] = down.get(sid, 0) + 1
                container = r.get("container") or cfg.get(sid, {}).get("container", "")
                if down[sid] == 2 and container and time.time() - _svc_restart.get(sid, 0) > 2 * 3600:   # 10 min: restart it once
                    _svc_restart[sid] = time.time()
                    out = _quiet_sh(f"docker restart -t 30 {container} >/dev/null 2>&1 && echo restarted") or "FAIL"
                    how = f"عملت restart للـ container ({container}) لما {r.get('text', '') or 'صفحته ماكانتش بترد'}"
                    _svc_fixed[sid] = (how, "watch_services بيعمل restart لوحده لو وقع تاني (مرة كل ساعتين)", "self")
                    name = cfg.get(sid, {}).get("name", sid)   # shown at once in «المشاكل» (he wasn't told, Dec 15), ✓ with how once back
                    problem("svc:" + sid, f"{name} {'واقف' if r.get('level') == 'down' else 'شغال بس صفحته مش بترد'} على الـ NAS", (r.get("text") or "") + " · عملت restart لوحده")
                    cam_log(f"service {sid}: {r.get('level')} ({(r.get('text') or '')[:80]}): docker restart {container}: {out.strip()}")
                    diag(f"service {sid} {r.get('level')}: restarted {container}: {out.strip()}")
                    continue
                if down[sid] >= DOWN_CHECKS and time.time() > _mutes().get(sid, 0):
                    problem("svc:" + sid, f"{cfg.get(sid, {}).get('name', sid)} {'واقف' if r.get('level') == 'down' else 'شغال بس صفحته مش بترد'} على الـ NAS", r.get("text", ""))
                if down[sid] == DOWN_CHECKS and time.time() - called.get(sid, 0) > 6 * 3600 and time.time() > _mutes().get(sid, 0):
                    called[sid] = time.time()
                    name = cfg.get(sid, {}).get("name", sid)
                    container = r.get("container") or cfg.get(sid, {}).get("container", "")
                    aid = "h-alr-" + uuid.uuid4().hex[:12]
                    gone = bool(MISSING.search(r.get("text", "") or ""))
                    with lock:
                        alerts[aid] = (name, container, sid, gone)
                    if gone:   # the container isn't there at all: most likely removed on purpose, don't offer to "bring it back"
                        ntfy.publish("q", {"id": aid, "title": TITLE, "topic": "alert", **WHO,
                            "question": f"{name} مش موجود خالص على الـ NAS (الـ container اتمسح). لو انت اللي مسحته، أشيله من المراقبة عشان ماكلمكش عليه تاني؟",
                            "options": ["أيوه شيله من المراقبة", "لأ، رجّعه"], "decisions": ["approve", "instructions"], "noAlways": True})
                    else:
                        ntfy.publish("q", {"id": aid, "title": TITLE, "topic": "alert", **WHO,
                            "question": f"{name} واقع بقاله ربع ساعة، والـ watchdog ماعرفش يرجّعه ({r.get('text', '')}). أحاول أرجّعه؟",
                            "options": ["أيوه رجّعه", "سيبه"], "decisions": ["approve", "deny"]})
        except Exception as e:
            print("watch:", e, flush=True)
        time.sleep(300)

# ---------- cameras: keep them connected to Surveillance Camera on the NAS ----------
# /data/cameras.json (written by the first discovery run, kept on the NAS only):
#   {"cameras": [{"name": "Cam1", "ip": "...", "check": "<shell cmd, exit 0 = the NAS is getting video from it>"}]}
# Knowledge about how to reconnect a camera lives in /data/cameras.md: every fix adds what worked.
CAM_FILE, CAM_NOTES, CAM_LOG = "/data/cameras.json", "/data/cameras.md", "/data/cameras.log"
NAS_LOGIN = "/data/nas_login"   # the owner's NAS login (user, then password), saved by him on the NAS only: lets a stuck camera be disabled/enabled
CAM_EVERY = int(os.environ.get("CAMERA_CHECK_SECONDS", "300"))

_diag = {"q": [], "lock": threading.Lock(), "th": None}

def diag(line):
    """What the NAS did and whether it worked, to <channel>-diag (the owner's private channel; ntfy keeps it ~12 h):
    the cloud Claude reads it to check every action really happened and to fix what didn't (the owner's standing rule)."""
    with _diag["lock"]:
        _diag["q"].append(time.strftime("%H:%M:%S ") + str(line)[:400])
        if _diag["th"] and _diag["th"].is_alive(): return
        def flush():
            time.sleep(240)   # lines of 4 minutes together: ntfy.sh takes 250 posts a day from one address (ntfy.SPARE)
            with _diag["lock"]: q = _diag["q"]; _diag["q"] = []
            if q: ntfy.publish("diag", {"agent": RUNNING[:7], "lines": q[-80:]})
        _diag["th"] = threading.Thread(target=flush, daemon=True); _diag["th"].start()

def cam_log(line):
    print("cameras:", line, flush=True)
    diag(line)
    try:
        with open(CAM_LOG, "a", encoding="utf-8") as f: f.write(time.strftime("%Y-%m-%d %H:%M ") + line + "\n")
    except OSError: pass

def tcp_open(ip, port, timeout=3):
    import socket
    try:
        with socket.create_connection((ip, port), timeout=timeout): return True
    except OSError: return False

def _off_cams():
    """The cameras he turned off (the switch in «الكاميرات», `off` in cameras.json): the NAS doesn't use them at all.
    Read on every call, so the switch works without a restart. Surveillance Center keeps recording them."""
    try: return {c.get("name") or c.get("ip") for c in json.load(open(CAM_FILE, encoding="utf-8")).get("cameras") or [] if c.get("off")}
    except (OSError, ValueError, AttributeError): return set()

def cams_off_apply(off, on):
    """What is already going for a camera just turned off stops: its check result, problem, question and waiting clips.
    (Its memory copy stops in `ring_loop`; everything else asks `_off_cams` when it runs.)"""
    for n in off:
        cam_state.pop(n, None)
        with _prob["lock"]:   # not «solved»: nothing was fixed
            d = _prob_load()
            if d.pop("cam:" + n, None): _prob_save(d)
        with lock:
            for k in [k for k, v in alerts.items() if len(v) > 2 and v[2] == "cam:" + n]: alerts.pop(k, None)
        with clip_lock:
            for q in (clip_q, mix_q): q[:] = [f for f in q if clip_meta(f)[2] != n]
        cam_log(f"{n}: he turned it off (the NAS stops using it)")
    for n in on: cam_log(f"{n}: he turned it on again")
    if off or on: _tv_hub.view = (None, None)   # the LG dashboard, if someone is watching, is made again with the new list

def _drop_off_clips(names):
    """The face script doesn't know the switch: a new clip of a camera that is off is removed here, before anything
    (TV, split screen, Farida, faces) sees it."""
    off, keep = _off_cams(), []
    for n in names:
        if off and clip_meta(n)[2] in off:
            for f in (n, os.path.splitext(n)[0] + ".json"):
                try: os.remove(os.path.join(CLIPS, f))
                except OSError: pass
            cam_log(f"{n}: its camera is off, not kept")
        else: keep.append(n)
    return keep

def cam_ok(c):
    """(on the network, NAS gets video): the second is None when there is no check command yet."""
    net = any(tcp_open(c["ip"], p) for p in (554, 8000))
    rec = None
    if c.get("check"):
        try: rec = subprocess.run(c["check"], shell=True, capture_output=True, timeout=60).returncode == 0
        except Exception: rec = False
    return net, rec

def cam_discover():
    result, sid = run_claude(
        "مهمة إعداد (من غير ما تكلم صاحب البيت): عايزين نراقب كاميرات EZVIZ اللي في البيت ونتأكد إنها واصلة لبرنامج "
        "«Surveillance Camera» على الـ NAS (UGOS)، لأنها ساعات بتعلّق عليه، خصوصًا بعد انقطاع الكهربا. "
        "1) لاقي الكاميرات من الراوتر (أسماء زي Cam1/Cam2/Cam3 في dnsmasq.leases). "
        "2) اعرف من على الـ NAS (ssh nas) إزاي تتأكد إن Surveillance Camera بيستقبل فيديو من كل كاميرا دلوقتي: "
        "فولدر التسجيلات وآخر ملف اتكتب، أو قاعدة بيانات/لوج/API بتاع البرنامج. اقرا بس، ماتغيّرش حاجة. "
        f"3) اكتب {CAM_FILE} بالشكل ده بالظبط: "
        "{\"cameras\":[{\"name\":\"Cam1\",\"ip\":\"<ip>\",\"check\":\"<أمر shell يتشغّل من الحاوية دي (ممكن ssh nas '...') ويرجع exit 0 لو الفيديو واصل في آخر 15 دقيقة>\"}]} "
        f"وجرّب كل check بنفسك. 4) في {CAM_NOTES} اكتب اللي عرفته: البرنامج متسطّب فين، بيسجّل فين، وإزاي ممكن تعمل reconnect "
        "لكاميرا (من API أو إعدادات البرنامج أو ريستارت للخدمة) من غير ما تجرّبه. "
        "5) شوف كمان لو Surveillance Camera أو الكاميرات بتطلّع أحداث face/person detection في حتة نقدر نقراها (لوج، داتابيز، API، فولدر لقطات)، "
        "واكتب في نفس الملف إزاي نعرف إن وش اتلقط، وفين الفيديو بتاعه، لأن صاحب البيت عايز الفيديو ده يشتغل على التلفزيون. "
        "في الآخر قول في جملتين لقيت إيه: الكاميرات واصلة ولا لأ، وينفع نعرض فيديو الوش على التلفزيون ولا محتاجين إيه.", mode="command")
    cam_log("discovery: " + result[:300])
    report(result, sid, "الكاميرات")   # he asked for this: tell him what was found

REAUTH = "/data/cam_reauth.sh"        # `cam_reauth.sh <ip>`: what «Verify» on the camera's Authentication page does
REAUTH_DONE = "/data/cam_reauth.setup"

def reauth_setup():
    """Once: find how to do, from a shell, what the owner does by hand after a power cut: Surveillance Center → the
    camera → Authentication → «Verify» (re-checks the saved RTSP user/password and reconnects)."""
    out, sid = run_claude(
        "مهمة طلبها صاحب البيت: لما كاميرا تقع في Surveillance Center (بعد قطع كهربا مثلاً)، هو بيرجّعها بإيده كده: "
        "يفتح الكاميرا، يلاقي «Device offline. Please verify your username and password and reconnect»، يدخل صفحة Authentication "
        "(فيها الـ RTSP URL المتسجل)، ويدوس «Verify»، فترجع تسجّل على طول. عايزك تعمل نفس الحركة دي من الـ CLI. "
        f"اقرا {CAM_NOTES} و{CAM_FILE} الأول. دوّر على الـ NAS (ssh nas) على خدمة Surveillance Center: الـ API اللي التطبيق والويب بيكلموه "
        "(endpoint بتاع verify / reconnect / auth للكاميرا)، أو API داخلي على localhost أو unix socket مش محتاج باسورد، أو أداة/سكربت جوه الخدمة. "
        f"لو محتاج تسجيل دخول، بيانات الـ NAS في {NAS_LOGIN} لو موجودة (ماتقولهاش ولا تكتبها في حتة). ماتمسحش كاميرا ولا تغيّر باسوردها، وسيب كاميرا الهاسكي. "
        f"اكتب {REAUTH} (bash، chmod +x): بياخد IP الكاميرا، يعمل نفس اللي Verify بيعمله، ويخلص في أقل من 60 ثانية ويرجع exit 0 لو نجح. "
        "جرّبه على أي كاميرا واقعة دلوقتي واتأكد بأمر الـ check إن الفيديو رجع. "
        f"اكتب الطريقة في {CAM_NOTES}. لو مالقيتش طريقة خالص ماتكتبش السكربت، وقول ليه وإيه اللي ناقص. في الآخر قوله في جملتين اشتغل ولا لأ.",
        mode="command")
    open(REAUTH_DONE, "w").write(time.strftime("%F %T"))
    cam_log("reauth setup: " + out[:300])
    report(out, sid, "الكاميرات")

def cam_reauth(c):
    """The quick way first (no Claude): the «Verify» script, if setup found one."""
    if not (os.path.exists(REAUTH) and c.get("ip")): return False
    try:
        ok = subprocess.run([REAUTH, c["ip"]], capture_output=True, text=True, timeout=90).returncode == 0
    except Exception: ok = False
    cam_log(f"{c.get('name')}: reauth {'ok' if ok else 'failed'}")
    return ok

def cam_fix(c, net, rec):
    if net and cam_reauth(c): return
    why = "مش بترد على الشبكة خالص" if not net else "على الشبكة بس Surveillance Camera مش بيستقبل منها فيديو (معلّقة)"
    result, _ = run_claude(
        f"الكاميرا «{c['name']}» ({c['ip']}) {why}. رجّعها تتوصل بـ Surveillance Camera على الـ NAS. "
        f"اقرا {CAM_NOTES} الأول (فيه اللي نجح قبل كده). لو الشبكة واقعة: اتأكد إنها مش ظاهرة في الراوتر واستنى، مفيش في إيدك غير كده. "
        "لو الشبكة شغالة: اعمل reconnect للكاميرا في Surveillance Camera. اللي بينجح مع صاحب البيت بإيده: صفحة Authentication بتاعة الكاميرا ثم «Verify» "
        f"(لو {REAUTH} موجود جرّبه الأول)، وإلا تعطيل وتفعيل القناة، أو ريستارت للخدمة بتاعته لو مفيش غير كده. "
        f"لو محتاج تسجّل دخول للـ NAS أو لبرنامج المراقبة عشان كده، بيانات الدخول في {NAS_LOGIN} (سطر اسم المستخدم وسطر الباسورد): استعملها ومتقولهاش ولا تكتبها في أي حتة. "
        f"بعدها اتأكد بالأمر ده إن الفيديو رجع: {c.get('check') or 'افحص بنفسك'}. "
        f"وضيف في {CAM_NOTES} الطريقة اللي نجحت أو اللي فشلت. في الآخر قول نجحت ولا لأ في جملة.", mode="command")
    cam_log(f"{c['name']}: fix tried ({why}): {result[:200]}")

NET_LOG = "/data/net.log"

def _up(ip):
    return subprocess.run(["ping", "-c", "1", "-W", "2", ip], capture_output=True).returncode == 0

def watch_net():
    """Every 30 s: is the router (gateway) and each camera reachable? A drop of a minute or more goes to /data/net.log
    (from, to, what was down). After a drop, Claude reads the router's uptime and logs to tell a reboot from a Wi-Fi drop,
    keeps the story in /data/net.md and calls with the likely cause and a fix (once every 6 h at most; the same thing again only after 3 days)."""
    time.sleep(120)
    down_since, what = None, set()
    DIAG = "/data/net_diag.json"   # the last call about it survives restarts (each update restarts the agent)
    while True:
        try:
            gw = re.search(r"default via (\S+)", subprocess.run(["ip", "route"], capture_output=True, text=True).stdout)
            hosts = {"الراوتر": gw.group(1)} if gw else {}
            try:
                with open(CAM_FILE, encoding="utf-8") as f:
                    for c in json.load(f).get("cameras") or []:
                        if c.get("ip") and not c.get("off"): hosts[c.get("name") or c["ip"]] = c["ip"]
            except (OSError, ValueError): pass
            bad = {n for n, ip in hosts.items() if not (_up(ip) or _up(ip))}
            now = time.time()
            if bad:
                if down_since is None: down_since = now
                what |= bad
            elif down_since is not None:
                secs = now - down_since
                if secs >= 60:
                    line = f"{time.strftime('%F %H:%M', time.localtime(down_since))} → {time.strftime('%H:%M')} ({int(secs // 60)} دقيقة): وقع {', '.join(sorted(what))}"
                    with open(NET_LOG, "a", encoding="utf-8") as f: f.write(line + "\n")
                    print("net:", line, flush=True)
                    try: last = json.load(open(DIAG, encoding="utf-8"))
                    except (OSError, ValueError): last = {}
                    same = set(last.get("what") or []) >= what   # the same thing (e.g. a weak camera) he already heard about
                    if now - last.get("t", 0) > (3 * 86400 if same else 6 * 3600):
                        with open(DIAG, "w", encoding="utf-8") as f: json.dump({"t": now, "what": sorted(what)}, f, ensure_ascii=False)
                        threading.Thread(target=handle, args=(
                            f"الشبكة في البيت وقعت: {line}. ده بيتكرر (السجل كله في /data/net.log). "
                            "عايزين نعرف السبب: ادخل على الراوتر (الطريقة في devices.md أو notes.md) وشوف الـ uptime بتاعه وسجلاته: "
                            "هو عمل ريستارت (الكهربا أو هو لوحده) ولا الواي فاي بس اللي فصل؟ وشوف القناة وعدد الأجهزة المتوصلة لو ينفع. "
                            "اكتب اللي لقيته مع الوقت في /data/net.md (من غير باسوردات) عشان نقارن المرات الجاية. "
                            "ماتغيّرش حاجة في الراوتر من غير ما تسأله، وماتعرضش عليه تغيير قناة الواي فاي (هو مش عايز كده). في الآخر قوله السبب الأقرب وإيه الحل اللي تقترحه.",), daemon=True).start()
                down_since, what = None, set()
        except Exception as e:
            print("watch_net:", e, flush=True)
        time.sleep(30)

# ---- new cameras join by themselves (the owner plans up to 8) ----
CAM_LIST = "/data/cam_list.sh"          # prints the names of the cameras in Surveillance Center, one per line
CAMS_KNOWN = "/data/cams_known.txt"     # the names already set up (first run: whatever is there, as it is now)

def cam_list_setup():
    result, sid = run_claude(
        "مهمة إعداد: صاحب البيت ناوي يزوّد كاميرات (لحد 8)، وكل كاميرا جديدة لازم تدخل لوحدها في المراقبة وكليبات التلفزيون. "
        f"اقرا {CAM_NOTES} و{CAM_FILE}. اكتب {CAM_LIST}: سكربت sh يتشغّل من الحاوية دي (ممكن ssh nas '...') ويطبع أسماء كل "
        "الكاميرات المتعرّفة في Surveillance Center دلوقتي، اسم في كل سطر، بنفس الأسماء اللي البرنامج بيستخدمها، وبس "
        "(من الـ API أو الداتابيز بتاعته، قراية بس). لازم يخلص في أقل من 20 ثانية ولو فشل مايطبعش حاجة ويرجع exit غير 0. "
        f"جرّبه واتأكد إن أسماء الكاميرات اللي في {CAM_FILE} طالعة فيه. ضيف اللي عملته في {CAM_NOTES}. في الآخر قول في جملة اشتغل ولا لأ.",
        mode="command")
    cam_log("cam list setup: " + result[:300])

def cam_added(new):
    names = "، ".join(new)
    result, sid = run_claude(
        f"صاحب البيت ضاف كاميرا جديدة في Surveillance Center: {names}. عايزها تشتغل زي الباقيين بالظبط من غير ما يطلب. "
        f"اقرا {CAM_NOTES} و{CAM_FILE} و{FACE_SCRIPT}. "
        f"1) ضيفها في {CAM_FILE} (الاسم والـ IP من الراوتر وأمر check متجرّب، زي الباقيين؛ وأي حقل off موجود سيبه زي ما هو). "
        f"2) اتأكد إن {FACE_SCRIPT} بيطلّع أحداث الوش والشخص بتاعتها زي باقي الكاميرات (لو السكربت مكتوب فيه كاميرات بالاسم أو الرقم، زوّدها)، "
        f"وبنفس الشكل: الكليب يبدأ قبل الحدث بـ {CLIP_PRE} ثانية ويخلص بعده بـ {CLIP_POST} ثانية، وجنبه ملف json فيه start وcamera. "
        f"الكليبات اللي بتحصل في نفس الوقت بتتعرض مع بعض لوحدها في شاشة مقسومة لحد {MAX_TILES} كاميرات، فمش محتاج تعمل حاجة هنا. "
        "3) لو فيه كليب حقيقي منها جرّبه، ولو فيه كليب متداخل معاه من كاميرا تانية جرّب الاتنين مع بعض "
        "بـ `python3 /app/face_test.py <كليب1> <كليب2>`. "
        f"4) ضيف اللي عملته في {CAM_NOTES}. في الآخر قول في جملتين: الكاميرا دخلت ولا ناقص إيه (ولو محتاجة حاجة منه زي باسورد RTSP قول فين).",
        mode="command")
    cam_log(f"camera added ({names}): " + result[:300])
    report(result, sid, "الكاميرات")

def check_new_cams():
    """Hourly: a camera in Surveillance Center that wasn't there before → set it up like the others."""
    if not os.path.exists(CAM_LIST):
        tried = CAM_LIST + ".tried"   # a failed setup is tried again once a day, not every hour
        if os.path.exists(FACE_SCRIPT) and not (os.path.exists(tried) and time.time() - os.path.getmtime(tried) < 86400):
            open(tried, "w").write(time.strftime("%F %T")); cam_list_setup()
        return
    try:
        r = subprocess.run(["sh", CAM_LIST], capture_output=True, text=True, timeout=60)
    except Exception: return
    now = [x.strip() for x in r.stdout.splitlines() if x.strip()]
    if r.returncode != 0 or not now: return
    try: known = [x.strip() for x in open(CAMS_KNOWN, encoding="utf-8") if x.strip()]
    except OSError: known = None
    if known is None:   # first run: what's there now is the starting point (some are left out on purpose)
        open(CAMS_KNOWN, "w", encoding="utf-8").write("\n".join(now) + "\n"); return
    new = [x for x in now if x not in known]
    if not new: return
    open(CAMS_KNOWN, "w", encoding="utf-8").write("\n".join(known + new) + "\n")   # asked once per camera
    cam_added(new)

def watch_cameras():
    """Every 5 minutes: is each camera on the network and is the NAS getting its video? If not, fix it; call only if that fails."""
    time.sleep(240)   # after a power cut the NAS, router and cameras come back together: give them a few minutes
    bad, fixes, told, discovered = {}, {}, {}, False
    if not os.path.exists(REAUTH_DONE):
        threading.Thread(target=reauth_setup, daemon=True).start()
    while True:
        try:
            try:
                with open(CAM_FILE, encoding="utf-8") as f: cams = json.load(f).get("cameras") or []
            except (OSError, ValueError): cams = None
            if cams is None:
                if not discovered:
                    discovered = True
                    cam_log("no cameras.json: discovering")
                    cam_discover()
            for c in cams or []:
                name = c.get("name") or c.get("ip")
                if c.get("off"):   # the owner said leave this one alone (the switch, or it is unplugged)
                    bad.pop(name, None); fixes.pop(name, None); told.pop(name, None); continue
                net, rec = cam_ok(c)
                if name in _off_cams(): continue   # turned off while being checked
                cam_state[name] = (net, rec, time.time())
                if net and rec is not False:
                    problem_ok("cam:" + name)
                    if bad.get(name): cam_log(f"{name}: back")
                    bad[name] = 0; fixes[name] = 0; continue
                bad[name] = bad.get(name, 0) + 1
                if bad[name] < 2: continue   # one miss can be a blip
                problem("cam:" + name, f"الكاميرا {c.get('label') or name} مش بتسجّل",
                        "مش على الشبكة خالص (غالبًا فاصلة كهربا أو واي فاي)" if not net else "على الشبكة بس برنامج المراقبة على الـ NAS مش بيستقبل منها")
                if bad[name] == 2 and net and cam_reauth(c): continue   # «Verify» right away: it's what works after a power cut
                if fixes.get(name, 0) < 2 and bad[name] % 2 == 0:   # try to fix every 10 min, twice
                    fixes[name] = fixes.get(name, 0) + 1
                    cam_fix(c, net, rec)
                elif fixes.get(name, 0) >= 2 and time.time() - told.get(name, 0) > 12 * 3600 and time.time() > _mutes().get("cam:" + name, 0):
                    told[name] = time.time()
                    aid = "h-alr-" + uuid.uuid4().hex[:12]
                    with lock: alerts[aid] = (f"الكاميرا {name}", "", "cam:" + name, False)
                    ntfy.publish("q", {"id": aid, "title": TITLE, "topic": "decision", **WHO,   # not "alert": a camera can wait for the morning
                        "question": f"الكاميرا {name} مش واصلة لبرنامج المراقبة على الـ NAS بقالها {bad[name] * CAM_EVERY // 60} دقيقة، "
                                    f"وجرّبت أرجّعها مرتين ومنفعش ({'مش على الشبكة خالص: غالبًا فاصلة كهربا أو واي فاي' if not net else 'على الشبكة بس البرنامج مش بيستقبل منها'}). أحاول تاني؟",
                        "options": ["أيوه حاول تاني", "سيبها"], "decisions": ["approve", "deny"]})
        except Exception as e:
            print("cameras:", e, flush=True)
        try:
            if time.time() - newcam_at[0] > 3600:
                newcam_at[0] = time.time(); check_new_cams()
        except Exception as e:
            print("new cameras:", e, flush=True)
        time.sleep(CAM_EVERY)

newcam_at = [0.0]

# ---------- a face on a camera → its clip plays on the TV ----------
# /data/face_events.sh (written once by Claude, it knows how Surveillance Camera stores events): each run prints the
# file names of NEW face clips it copied into /data/clips (one per line) and remembers what it already printed.
# The agent serves /data/clips on the LAN (port FACE_PORT) and opens the clip on the TV with `tv url`.
FACE_SCRIPT, CLIPS = "/data/face_events.sh", "/data/clips"
FACE_PORT = int(os.environ.get("FACE_CLIP_PORT", "8973"))
FACE_ON_FILE = "/data/face_tv.on"   # present = feature on (the owner can turn it off by deleting it / asking)
FACE_OFF_BY_HIM = "/data/face_tv.off_by_him"   # he turned it off himself from the app (its time)

def face_on_guard():
    """Clips on the TV stay on unless HE turned them off from the app. Dec 15 they were found off at 06:53 with no tap of
    his (a fix job at 00:58 for «clips don't play» most likely removed the file to stop the replays), and the morning's
    events never reached the TV («الشاشه ليه مش بتشغل ولا حدث من نفسها»): anything else that removes it is undone."""
    if os.path.exists(FACE_ON_FILE) or os.path.exists(FACE_OFF_BY_HIM): return False
    open(FACE_ON_FILE, "w").close()
    diag("clips on TV were off but not by him: on again")
    house_event("tv", "كليبات الحركة على التلفزيون كانت اتقفلت من غيرك، رجّعتها تشتغل")
    return True

def lan_ip(toward):
    import socket
    s2 = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try: s2.connect((toward, 80)); return s2.getsockname()[0]
    finally: s2.close()

PLAYER_HTML = """<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>الكاميرات</title>
<style>html,body{margin:0;background:#000;height:100%}video{width:100%;height:100%;object-fit:contain}
p{position:fixed;top:8px;left:0;right:0;text-align:center;color:#aaa;font:15px sans-serif}</style>
<p id=m>بيحمّل…</p><video id=v controls autoplay playsinline muted></video>
<script src="https://cdn.jsdelivr.net/npm/hls.js@1"></script><script>
var s=new URLSearchParams(location.search).get("src")||"live.m3u8",v=document.getElementById("v"),m=document.getElementById("m");
v.onplaying=function(){m.textContent="";v.muted=false};
if(/m3u8$/.test(s)&&window.Hls&&Hls.isSupported()){var h=new Hls({liveSyncDurationCount:2});h.loadSource(s);h.attachMedia(v);
 h.on(Hls.Events.ERROR,function(e,d){if(d.fatal){m.textContent="البث لسه بيبدأ…";setTimeout(function(){location.reload()},3000)}})}
else v.src=s;
</script>"""

OUT_PORT = int(os.environ.get("CC_OUT_PORT", "8974"))   # the door from outside (router forward → here): /cc/ only, never the clips

# --- the LG TV portal (served to the TV's old browser over plain HTTP on the LAN; see tv_portal.py) ---
_SNAP_LOCKS = {}

def _snap_dir():
    """Where the on-demand camera JPEGs go: RAM (the ring tmpfs) if it is there, else /tmp — never the NVMe."""
    try:
        if _ring_ok(): return RING_DIR
    except Exception: pass
    return "/tmp"

def _cam_rtsp(cam):
    try: return (json.load(open(RTSP_FILE)) or {}).get(cam, "")
    except (OSError, ValueError): return ""

def _portal_cams():
    try: cams = json.load(open(CAM_FILE, encoding="utf-8")).get("cameras") or []
    except (OSError, ValueError): cams = []
    return [{"name": c.get("name"), "label": (c.get("label") or c.get("name") or "")} for c in cams if c.get("name") and not c.get("off")]

def _cam_jpeg(cam, maxage=2.3):
    """A small JPEG of the camera's newest moment, made on demand from the last seconds kept in RAM (never the disk),
    cached a couple of seconds. Returns a path or None. Only runs while someone is actually looking at the portal."""
    safe = re.sub(r"[^A-Za-z0-9]", "", cam or "")
    if not safe or cam in _off_cams(): return None
    out = os.path.join(_snap_dir(), "snap_" + safe + ".jpg")
    def fresh():
        try: return time.time() - os.path.getmtime(out) < maxage and os.path.getsize(out) > 0
        except OSError: return False
    if fresh(): return out
    lk = _SNAP_LOCKS.setdefault(safe, threading.Lock())
    if not lk.acquire(timeout=6): return out if os.path.exists(out) else None
    try:
        if fresh(): return out
        tmp = out + ".tmp"; segs = _ring_segs(cam, raw=True); src = segs[-1][1] if segs else ""
        if src:
            subprocess.run(["nice", "-n", "12", "ffmpeg", "-v", "error", "-sseof", "-1.5", "-i", src,
                            "-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "6", "-y", tmp], capture_output=True, timeout=12)
        if not (os.path.exists(tmp) and os.path.getsize(tmp) > 0):
            rtsp = _cam_rtsp(cam)
            if rtsp:
                subprocess.run(["nice", "-n", "12", "ffmpeg", "-v", "error", "-rtsp_transport", "tcp", "-i", rtsp,
                                "-frames:v", "1", "-vf", "scale=640:-2", "-q:v", "6", "-y", tmp], capture_output=True, timeout=12)
        if os.path.exists(tmp) and os.path.getsize(tmp) > 0: os.replace(tmp, out); return out
        return out if os.path.exists(out) else None
    finally:
        lk.release()

# --- the LG TV live dashboard: ffmpeg composites the cameras (smooth video) into a modern frame and streams it to the
#     TV's browser; the page draws the text/highlight on top. See tv_stream.py. LAN face only; frames live in RAM. ---
TV2_IDLE = 12   # stop the compositing ffmpeg this many seconds after the TV stops fetching (spare the NAS's CPU)
TV2_FPS = 10

def _tv2_cams():
    """Cameras in the live dashboard: those with an RTSP stream (needed for real video), at most 4."""
    return [c for c in _portal_cams() if _cam_rtsp(c.get("name"))][:4]

class _TvHub:
    """One ffmpeg composites the chosen cameras + the modern chrome PNG into MJPEG; the latest frame is kept in RAM.
    It runs only while the TV is fetching, switches layout (grid / one camera full) on the remote's keys, and restarts
    itself if ffmpeg dies. No disk writes: frames in RAM, chrome in the ring tmpfs."""
    def __init__(self):
        self.lock = threading.Lock()
        self.want = ("grid", "")        # what the TV asked to see
        self.view = (None, None)        # what ffmpeg is rendering now
        self.proc = None
        self.latest = b""
        self.seq = 0
        self.last_fetch = 0.0
        self._on = False
    def start(self):
        with self.lock:
            if self._on: return
            self._on = True
        threading.Thread(target=self._manage, daemon=True).start()
    def set_view(self, mode, cam=""):
        with self.lock:
            self.want = (mode if mode in ("grid", "full") else "grid", cam or "")
            self.last_fetch = time.time()
    def frame(self):
        with self.lock:
            self.last_fetch = time.time()
            return self.latest, self.seq
    def _spawn(self, mode, cam):
        cams = _tv2_cams()
        if mode == "full" and cam:
            cams = [c for c in cams if c.get("name") == cam] or cams[:1]
        n = len(cams)
        if n == 0: return None
        cp = os.path.join(_snap_dir(), "tvchrome_%d.png" % n)
        try:
            chrome = tv_stream.chrome_png(n)
            if chrome:
                with open(cp, "wb") as f: f.write(chrome)
            else: cp = ""
        except OSError: cp = ""
        cmd = ["nice", "-n", "10", "ffmpeg", "-hide_banner", "-loglevel", "error",
               "-f", "lavfi", "-i", "color=c=black:s=1280x720:r=%d" % TV2_FPS]
        for c in cams:
            cmd += ["-rtsp_transport", "tcp", "-fflags", "nobuffer", "-flags", "low_delay",
                    "-rw_timeout", "8000000", "-i", _cam_rtsp(c["name"])]
        if cp:
            cmd += ["-loop", "1", "-framerate", str(TV2_FPS), "-i", cp]
            fc = tv_stream.overlay_filter(n)
        else:   # no chrome available: cameras on black, still usable
            rects = tv_stream.grid_rects(n) if n != 1 else [tv_stream.full_rect()]
            fc, last = "", "0:v"
            for i, (x, y, w, h) in enumerate(rects):
                fc += "[%d:v]scale=%d:%d[c%d];" % (i + 1, w, h, i)
            for i, (x, y, w, h) in enumerate(rects):
                fc += "[%s][c%d]overlay=%d:%d[b%d];" % (last, i, x, y, i); last = "b%d" % i
            fc += "[%s]format=yuvj420p" % last
        cmd += ["-filter_complex", fc, "-an", "-sn", "-r", str(TV2_FPS), "-f", "mjpeg", "-q:v", "6", "-"]
        try:
            p = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, bufsize=0)
        except Exception as e:
            cam_log("tv2 ffmpeg failed: " + str(e)[:120]); return None
        threading.Thread(target=self._read, args=(p,), daemon=True).start()
        return p
    def _read(self, p):
        buf = b""
        try:
            while True:
                chunk = p.stdout.read(65536)
                if not chunk: break
                buf += chunk
                while True:
                    s = buf.find(b"\xff\xd8")
                    if s < 0: break
                    e = buf.find(b"\xff\xd9", s + 2)
                    if e < 0:
                        if s > 0: buf = buf[s:]
                        break
                    frame = buf[s:e + 2]; buf = buf[e + 2:]
                    with self.lock:
                        self.latest = frame; self.seq += 1
        except Exception: pass
    def _stop(self):
        p = self.proc; self.proc = None
        if not p: return
        try: p.terminate()
        except Exception: pass
        try: p.wait(timeout=2)
        except Exception:
            try: p.kill()
            except Exception: pass
    def _manage(self):
        while True:
            try:
                with self.lock:
                    want = self.want; idle = time.time() - self.last_fetch > TV2_IDLE
                alive = self.proc and self.proc.poll() is None
                if idle:
                    if alive: self._stop(); self.view = (None, None)
                elif want != self.view or not alive:
                    self._stop()
                    p = self._spawn(*want)
                    self.proc = p; self.view = want if p else (None, None)
            except Exception as ex:
                print("tvhub", ex, flush=True)
            time.sleep(0.5)

_tv_hub = _TvHub()

def serve_clips(outside=False):
    import functools, http.server
    os.makedirs(CLIPS, exist_ok=True)
    with open(os.path.join(CLIPS, "play.html"), "w", encoding="utf-8") as f: f.write(PLAYER_HTML)   # the phone opens clips and the live view in this
    with open(os.path.join(CLIPS, "tv.html"), "w", encoding="utf-8") as f: f.write(tv_portal.PORTAL_HTML)   # the LG TV portal (LAN only)
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def list_directory(self, path): self.send_error(404); return None   # no index: only a name you were given
        def _send(self, code, body, ctype="application/json; charset=utf-8", cache="no-store"):
            b = body if isinstance(body, bytes) else json.dumps(body, ensure_ascii=False).encode()
            self.send_response(code); self.send_header("Content-Type", ctype); self.send_header("Content-Length", str(len(b)))
            self.send_header("Cache-Control", cache); self.send_header("Access-Control-Allow-Origin", "*"); self.end_headers()
            self.wfile.write(b)
        def do_OPTIONS(self):
            self.send_response(204); self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, PUT"); self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Farida-Key"); self.end_headers()
        def do_GET(self):
            if self.path.split("?")[0] == "/clips.json" and not outside:   # Claude TV's clips screen (v8): the same list as the phone's
                try: return self._send(200, {"clips": [{k: c.get(k) for k in ("name", "t", "dur", "cams", "night", "mix")} for c in _clips_list()]})
                except Exception as e: return self._send(500, {"error": str(e)[:200]})
            if not outside:   # the LG TV portal and its camera snapshots: on the LAN only, never the outside door
                p = self.path.split("?")[0]
                if p == "/tv" or p == "/tv/" or p == "/":   # the portal; "/" too so the TV address is just <nas>:<port>
                    try:
                        with open(os.path.join(CLIPS, "tv.html"), "rb") as fh: return self._send(200, fh.read(), "text/html; charset=utf-8")
                    except OSError: return self._send(404, {"error": "no portal"})
                if p == "/cams.json":
                    try: return self._send(200, {"cams": _portal_cams()})
                    except Exception as e: return self._send(500, {"error": str(e)[:200]})
                if p.startswith("/cam/") and p.endswith(".jpg"):
                    fp = _cam_jpeg(urllib.parse.unquote(p[len("/cam/"):-4]))
                    if fp:
                        try:
                            with open(fp, "rb") as fh: return self._send(200, fh.read(), "image/jpeg")
                        except OSError: pass
                    return self._send(503, {"error": "no frame"})
                if p == "/tv2" or p == "/tv2/":   # the live dashboard (NAS-rendered video + modern frame)
                    return self._send(200, tv_stream.STREAM_HTML.encode("utf-8"), "text/html; charset=utf-8")
                if p == "/tv2/cams.json":
                    cams = _tv2_cams(); n = len(cams)
                    grid = tv_stream.grid_rects(n) if n != 1 else [tv_stream.full_rect()]
                    return self._send(200, {"cams": cams, "grid": grid, "full": list(tv_stream.full_rect())})
                if p == "/tv2/frame.jpg":
                    _tv_hub.start()
                    f, _seq = _tv_hub.frame()
                    if f: return self._send(200, f, "image/jpeg")
                    return self._send(503, {"error": "warming up"})
                if p == "/tv2/stream.mjpg":
                    _tv_hub.start()
                    return self._tv2_stream()
                if p.startswith("/farida/"):   # «فريدة» on the tablet: her clock's weather, her cameras, her updates
                    return self._farida(p)
                if p in ("/f", "/f/", "/farida.apk"):   # her app for a browser on the tablet (the first install without a cable)
                    return self._farida("/farida/app.apk", name="Farida.apk")
                if p == "/photos/list.json":   # the TV photo screensaver's album list (ids + folder captions)
                    _photos_tv_read(self.client_address[0], self.path)
                    if not _photos["at"]:   # just restarted, not scanned yet: 503 so the TV retries (an empty list read as «no photos»)
                        return self._send(503, {"error": "warming up"})
                    return self._send(200, _photos_list_json())
                if p.startswith("/photos/hide/"):   # OK twice on the TV: this photo never again (LAN door only)
                    ok = _photos_hide(urllib.parse.unquote(p[len("/photos/hide/"):]))
                    return self._send(200 if ok else 400, {"ok": True} if ok else {"error": "bad id"})
                if p.startswith("/photos/img/"):   # one downscaled photo, cached on NVMe
                    _photos_tv["seen_at"] = time.time()   # the TV is getting photos (the watch below counts on it)
                    img = _photos_img(urllib.parse.unquote(p[len("/photos/img/"):]))
                    if img: return self._send(200, img, "image/jpeg", cache="public, max-age=86400")
                    return self._send(404, {"error": "no photo"})
            if not self.path.startswith("/cc/"):
                return self._send(404, {"error": "no"}) if outside else super().do_GET()
            try: code, body, ctype = lan_get(self.path, outside)
            except Exception as e: code, body, ctype = 500, {"error": str(e)[:200]}, None
            if isinstance(body, dict): body["via"] = self._via()
            self._send(code, body, *( [ctype] if ctype else []))
        def _farida(self, p, name=""):
            ip = self.client_address[0]
            qs = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query))
            if p == "/farida/home.json":
                try: return self._send(200, _farida_home(ip, qs.get("v", 0) if str(qs.get("v", "")).isdigit() else 0, qs.get("ts", ""), qs.get("fc", ""), qs.get("tk", ""), qs.get("upd") == "1"))
                except Exception as e: return self._send(500, {"error": str(e)[:200]})
            if p in ("/farida/name", "/farida/name/model.json"):   # Dec 22: her name's own model (Wi-Fi + Tailscale)
                no = _farida_gate(p, ip, self.headers.get("X-Farida-Key", ""))
                if no: return self._send(*no)
                try:
                    if p == "/farida/name": return self._send(200, farida_name.tablet_get())
                    return self._send(*farida_name.model_out())
                except Exception as e: return self._send(500, {"error": str(e)[:200]})
            if p == "/farida/again":   # Dec 22: was her name heard a second time? (she waits for it before she makes a sound)
                no = _farida_gate(p, ip, self.headers.get("X-Farida-Key", ""))
                if no: return self._send(*no)
                return self._send(200, _farida_again(qs.get("id")))
            if p == "/farida/selftest":   # Dec 22: made-up sentences her ears hear instead of the mic (self_test.py)
                no = _farida_gate(p, ip, self.headers.get("X-Farida-Key", ""))
                if no: return self._send(*no)
                return self._send(200, self_test.out())
            if p == "/farida/apps.json":   # build 84: which apps the tablet has, and one's link when it is about to take it (Wi-Fi + Tailscale)
                no = _farida_gate(p, ip, self.headers.get("X-Farida-Key", ""))
                if no: return self._send(*no)
                l = farida_apps.out(qs.get("url", "")); return self._send(200, l) if l else self._send(503, {"error": "later"})
            if p.startswith("/farida/meet/"):   # build 85: one meeting: how far it is, its summary, ?text=1 its words (Wi-Fi + Tailscale)
                return self._send(*(_farida_gate("/farida/meet", ip, self.headers.get("X-Farida-Key", "")) or farida_meet.get(p, qs)))
            if p == "/farida/board.json":   # Dec 24: the stars board (Wi-Fi + Tailscale); she reads it, never changes it
                return self._send(*(_farida_gate("/farida/board", ip, self.headers.get("X-Farida-Key", "")) or (200, farida_board.get())))
            if p == "/farida/moves.json":   # build 23: the moves she learned (Wi-Fi + Tailscale)
                no = _farida_gate(p, ip, self.headers.get("X-Farida-Key", ""))
                if no: return self._send(*no)
                return self._send(200, {"moves": _farida_moves()})
            if p in ("/farida/cams.json", "/farida/conf.json", "/farida/hb", "/farida/out", "/farida/people", "/farida/mind.json", "/farida/events"):   # the paired tablet on the Wi-Fi only
                no = _farida_gate(p, ip, self.headers.get("X-Farida-Key", ""))   # (camera links can carry a password; conf = his Gemini key)
                if no: return self._send(*no)
                try:
                    if p == "/farida/cams.json": return self._send(200, {"cams": _farida_cams(ip)})
                    if p == "/farida/conf.json": return self._send(200, _farida_conf_out())   # (+ her Gemini models, hear v2: build 23)
                    if p == "/farida/hb": return self._send(200, _farida_hb())
                    if p == "/farida/people": return self._send(200, _farida_people_pk())
                    if p == "/farida/mind.json": return self._send(200, _farida_mind_view())
                    if p == "/farida/events": _farida_now_in(qs.get("now", ""), qs.get("act", ""), qs.get("mic", ""), qs.get("app", "")); return self._send(200, _farida_events(qs.get("since"), ip, qs.get("mix", "")))   # build 22 (never /farida/out's «she listens»)
                    try: since = float(qs.get("since") or 0)
                    except ValueError: since = 0.0
                    return self._send(200, _farida_out(since))
                except Exception as e: return self._send(500, {"error": str(e)[:200]})
            sm = re.fullmatch(r"/farida/still/([A-Za-z0-9_\-]{1,40})\.jpg", p)
            if sm or p == "/farida/stills.json":   # build 23: away, the cameras as live stills (home Wi-Fi + Tailscale)
                no = _farida_gate("/farida/still", ip, self.headers.get("X-Farida-Key", ""))
                if no: return self._send(*no)
                if not sm: return self._send(200, {"cams": [{"n": c["name"], "l": c["label"]} for c in _portal_cams()], "every": FARIDA_STILL_EVERY})
                if sm.group(1) not in [c["name"] for c in _portal_cams()]: return self._send(404, {"error": "no such camera"})
                fp = _cam_jpeg(sm.group(1), maxage=FARIDA_STILL_EVERY - .5)
                if not fp: return self._send(503, {"error": "no picture now"})
                try:
                    with open(fp, "rb") as fh: return self._send(200, fh.read(), "image/jpeg")
                except OSError: return self._send(503, {"error": "no picture now"})
            fl = re.fullmatch(r"/farida/film/([0-9a-f]{32})", p)
            if fl:   # Dec 23: the TV fetches the film a child chose: one-off link, home Wi-Fi only
                to = _film_to(fl.group(1)) if _via_of(ip) == "lan" else ""
                if not to: return self._send(404, {"error": "no such film"})
                self.send_response(302); self.send_header("Location", to); self.send_header("Content-Length", "0"); self.end_headers(); return
            ev = re.fullmatch(r"/farida/event/([0-9a-f]{12})(-all)?\.(jpg|mp4)", p)
            if ev:   # build 22: a person event's still (Wi-Fi + Tailscale) or its clip (home Wi-Fi only); one gate path per kind, not per id
                no = _farida_gate("/farida/event." + ev.group(3), ip, self.headers.get("X-Farida-Key", ""))
                if no: return self._send(*no)
                if ev.group(2):   # build 73: every camera on one split screen (home Wi-Fi only too)
                    all_ = _fmix_name(ev.group(1)) if ev.group(3) == "mp4" else ""
                    return self._fev_mp4(all_) if all_ else self._send(404, {"error": "no split screen"})
                it = _fev_get(ev.group(1))
                if not it: return self._send(404, {"error": "no such event"})
                if ev.group(3) == "mp4": return self._fev_mp4(it["name"])
                return self._send(200, it["img"], "image/jpeg") if it["img"] else self._send(503, {"error": "no still"})
            wm = re.fullmatch(r"/farida/whisper/([a-z0-9.-]{1,40})", p)
            if wm:   # 24.28: her Whisper model, kept on the NAS (fetched once), to the paired tablet on the home Wi-Fi only
                no = _farida_gate("/farida/whisper", ip, self.headers.get("X-Farida-Key", ""))
                if no: return self._send(*no)
                if wm.group(1) not in WHISPER_FILES: return self._send(404, {"error": "no such file"})
                fp = _whisper_file(wm.group(1))
                if not fp: return self._send(503, {"error": "the NAS is still getting it"})
                return self._send_file_range(fp, "application/octet-stream")
            if p == "/farida/app.apk":   # resumable (Range: bytes=N-) with its build and sha256: mobile data never takes it twice
                try:
                    with open(FARIDA_APK, "rb") as fh:
                        size = os.fstat(fh.fileno()).st_size
                        try:
                            with open(FARIDA_APK_INFO) as fi: info = json.load(fi)
                        except (OSError, ValueError): info = {}
                        m = re.fullmatch(r"bytes=(\d+)-", str(self.headers.get("Range") or "").strip())
                        start = int(m.group(1)) if m else 0
                        if start >= size > 0:   # she has it all: say which build / sha it is, so she can check her copy
                            self.send_response(416); self.send_header("Content-Range", f"bytes */{size}"); self.send_header("Content-Length", "0")
                            if info.get("versionCode"): self.send_header("X-Farida-Version", str(info["versionCode"]))
                            if re.fullmatch(r"[0-9a-f]{64}", str(info.get("sha256") or "")): self.send_header("X-Sha256", info["sha256"])
                            self.end_headers(); return
                        self.send_response(206 if start else 200); self.send_header("Content-Type", "application/vnd.android.package-archive")
                        self.send_header("Content-Length", str(size - start)); self.send_header("Cache-Control", "no-store")
                        self.send_header("Accept-Ranges", "bytes")
                        if start: self.send_header("Content-Range", f"bytes {start}-{size - 1}/{size}")
                        if info.get("versionCode"): self.send_header("X-Farida-Version", str(info["versionCode"]))
                        if re.fullmatch(r"[0-9a-f]{64}", str(info.get("sha256") or "")): self.send_header("X-Sha256", info["sha256"])
                        if name: self.send_header("Content-Disposition", f'attachment; filename="{name}"')
                        self.end_headers(); fh.seek(start); shutil.copyfileobj(fh, self.wfile, 1 << 20)
                    return
                except OSError: return self._send(404, {"error": "no build on the NAS yet"})
            return self._send(404, {"error": "no"})
        def _fev_mp4(self, name):   # build 22: a person event's whole clip for her native player (one plain GET, no Range)
            try: fh = open(os.path.join(CLIPS, name), "rb")
            except OSError: return self._send(404, {"error": "the clip is gone"})
            try:
                size = os.fstat(fh.fileno()).st_size   # (the file opened once: a copy replacing it meanwhile can't change what goes)
                self.send_response(200); self.send_header("Content-Type", "video/mp4"); self.send_header("Content-Length", str(size))
                self.send_header("Cache-Control", "no-store"); self.end_headers()
                while True:
                    b = fh.read(256 * 1024)
                    if not b: break
                    self.wfile.write(b)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, TimeoutError): pass   # she stopped it / left the Wi-Fi
            finally: fh.close()
        def _via(self):   # how the phone reached us: the app's home dot (he asked, Dec 12: green home Wi-Fi, blue online)
            return _via_of(self.client_address[0])
        def _send_file_range(self, fp, ctype):   # 24.28: a big file, resumable (Range: bytes=N-), read in pieces
            try:
                with open(fp, "rb") as fh:
                    size = os.fstat(fh.fileno()).st_size
                    m = re.fullmatch(r"bytes=(\d+)-", str(self.headers.get("Range") or "").strip())
                    start = int(m.group(1)) if m else 0
                    if start >= size > 0:
                        self.send_response(416); self.send_header("Content-Range", f"bytes */{size}"); self.send_header("Content-Length", "0")
                        self.end_headers(); return
                    self.send_response(206 if start else 200); self.send_header("Content-Type", ctype)
                    self.send_header("Content-Length", str(size - start)); self.send_header("Cache-Control", "no-store")
                    self.send_header("Accept-Ranges", "bytes")
                    if start: self.send_header("Content-Range", f"bytes {start}-{size - 1}/{size}")
                    self.end_headers(); fh.seek(start)
                    while True:
                        b = fh.read(1 << 16)
                        if not b: break
                        self.wfile.write(b)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError, TimeoutError): pass
            except OSError: return self._send(503, {"error": "can't read it"})
        def _farida_post(self, p):   # Farida 2: her commands and the devices page's JSON, the paired tablet on the Wi-Fi only
            ip = self.client_address[0]
            try: n = int(self.headers.get("Content-Length") or 0)
            except ValueError: n = -1
            if p in ("/farida/meet", "/farida/meet/piece"):   # build 85: a meeting's start / end, and its pieces of sound (to RAM only; Wi-Fi + Tailscale)
                if n < 0 or n > farida_meet.MAX_PIECE: return self._send(413, {"error": "too big"})
                raw = self.rfile.read(n) if n else b""
                return self._send(*(_farida_gate("/farida/meet", ip, self.headers.get("X-Farida-Key", "")) or farida_meet.post(p, dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query)), raw)))
            if p not in ("/farida/cmd", "/farida/devices", "/farida/people", "/farida/diag", "/farida/hear", "/farida/talk", "/farida/mind", "/farida/think", "/farida/pic", "/farida/name", "/farida/heard", "/farida/selftest", "/farida/voice"): return self._send(404, {"error": "no"})
            if n < 0 or n > (FARIDA_PEOPLE_MAX if p == "/farida/people" else 64 * 1024 if p == "/farida/pic" else FARIDA_DIAG_MAX if p == "/farida/diag" else FARIDA_HEAR_MAX if p in ("/farida/hear", "/farida/name", "/farida/voice")
                             else 160 * 1024 if p == "/farida/talk" else 64 * 1024 if p in ("/farida/heard", "/farida/selftest") else 16 * 1024): return self._send(413, {"error": "too big"})
            raw = self.rfile.read(n) if n else b""
            no = _farida_gate(p, ip, self.headers.get("X-Farida-Key", ""))
            if no: return self._send(*no)
            try: obj = json.loads(raw or b"{}")
            except ValueError: return self._send(400, {"error": "not json"})
            try: code, body = {"/farida/cmd": farida_cmd_in, "/farida/devices": farida_devices_in, "/farida/people": farida_people_in,
                               "/farida/diag": farida_diag_in, "/farida/hear": farida_hear_in, "/farida/talk": farida_talk_in, "/farida/mind": farida_mind_in,
                               "/farida/think": farida_think_in, "/farida/pic": farida_pic_in, "/farida/name": farida_name.tablet_post, "/farida/heard": farida_heard_in, "/farida/selftest": self_test.took, "/farida/voice": farida_voice_in}[p](obj)
            except Exception as e: code, body = 500, {"error": str(e)[:200]}
            self._send(code, body)
        def do_PUT(self):   # her people's backup (PUT or POST /farida/people: whichever her page's bridge can send)
            if not outside and self.path.split("?")[0] == "/farida/people": return self._farida_post("/farida/people")
            return self._send(404, {"error": "no"})
        def _tv2_stream(self):   # multipart MJPEG: the smooth path if the TV's old browser supports x-mixed-replace
            self.send_response(200)
            self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=ffcc")
            self.send_header("Cache-Control", "no-store"); self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            last = -1
            try:
                while True:
                    f, seq = _tv_hub.frame()
                    if f and seq != last:
                        last = seq
                        self.wfile.write(b"--ffcc\r\nContent-Type: image/jpeg\r\n")
                        self.wfile.write(("Content-Length: %d\r\n\r\n" % len(f)).encode())
                        self.wfile.write(f); self.wfile.write(b"\r\n")
                    time.sleep(1.0 / (TV2_FPS * 2))
            except Exception:
                return
        def do_POST(self):
            if not outside and self.path.split("?")[0] == "/tv2/view":   # the remote's keys: switch the dashboard layout
                try:
                    n = int(self.headers.get("Content-Length") or 0)
                    if n: self.rfile.read(n)
                except Exception: pass
                qs = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(self.path).query))
                _tv_hub.start(); _tv_hub.set_view(qs.get("v", "grid"), qs.get("cam", ""))
                return self._send(200, {"ok": True})
            if not outside and self.path.startswith("/farida/"): return self._farida_post(self.path.split("?")[0])
            if not self.path.startswith("/cc/in/"): return self._send(404, {"error": "no"})
            try:
                n = int(self.headers.get("Content-Length") or 0)
                if n > (512 if self.path.startswith("/cc/in/log") else 64) * 1024: return self._send(413, {"error": "too big"})
                code, body = lan_post(self.path[len("/cc/in/"):].split("?")[0], json.loads(self.rfile.read(n) or b"{}"), outside)
            except Exception as e: code, body = 400, {"error": str(e)[:200]}
            if code != 200:   # Dec 15 his taps stopped reaching the NAS with nothing logged: a refused one says why now
                diag(f"lan {self.path[:24]} from {self.client_address[0].rsplit('.', 1)[-1]}: {code} {str((body or {}).get('error', ''))[:80]}")
            if isinstance(body, dict): body["via"] = self._via()
            self._send(code, body)
    Q.extensions_map = dict(Q.extensions_map, **{".m3u8": "application/vnd.apple.mpegurl", ".ts": "video/mp2t"})
    if outside: Q.do_HEAD = lambda self: self._send(404, {"error": "no"})
    srv = http.server.ThreadingHTTPServer(("0.0.0.0", OUT_PORT if outside else FACE_PORT), functools.partial(Q, directory=CLIPS))
    srv.serve_forever()

# ---- the house without internet: the phone on the home Wi-Fi talks to the NAS straight (same messages, same signing) ----
# GET  /cc/ping                      → {"ok", "agent", "t"}: is the NAS here (no secret needed, says nothing about the house)
# GET  /cc/out/<topic>?since=&id=&ts=&sig=  → what the NAS sent on that topic (st, q, hb, diag) after `since`; signed read:
#                                       sig = HMAC(id|ts|"out:<topic>"), like every command
# POST /cc/in/cmd  (a signed command, the same JSON as on -cmd) · POST /cc/in/a (a signed answer, the same as on -a)
# GET  /cc/app/…                     → a copy of the phone's web app (kept from GitHub hourly), so a browser on the home
#                                       Wi-Fi can open the whole app from the NAS while the internet is down
WEBAPP = "/data/webapp"
WEBAPP_FILES = ("app/index.html", "app/app.js", "app/style.css", "app/live.js", "app/i18n.js", "app/en.js", "app/config.json", "manifest.json")

def _webapp_files():
    """The files of the app's copy: the fixed ones plus every app/ file the copy's manifest lists (a new file in the
    app is served from the house without a NAS update; Dec 16 the English files came that way)."""
    try: extra = [f for f in json.load(open(os.path.join(WEBAPP, "manifest.json"))).get("files", []) if f.startswith("app/") and ".." not in f]
    except (OSError, ValueError): extra = []
    return tuple(dict.fromkeys(list(WEBAPP_FILES) + extra))
LAN_TOPICS = ("st", "q", "hb", "diag")

def lan_get(path, outside=False):
    u = urllib.parse.urlsplit(path); qs = dict(urllib.parse.parse_qsl(u.query)); parts = u.path.split("/")[2:]
    if parts == ["ping"]:
        return 200, {"ok": True, "agent": RUNNING[:7], "t": time.time(), "app": os.path.exists(os.path.join(WEBAPP, "app/index.html")), "ts": _ts_url()}, None
    if len(parts) == 2 and parts[0] == "out" and parts[1] in LAN_TOPICS:
        if not signing.verify({"id": qs.get("id", ""), "ts": qs.get("ts", ""), "text": "out:" + parts[1], "sig": qs.get("sig", "")}, "text"):
            return 403, {"error": "not signed"}, None
        try: since = float(qs.get("since") or 0)
        except ValueError: since = 0
        ntfy.lan_read(parts[1])   # the phone is on the Wi-Fi: what it reads here stays off the internet (ntfy.LOCAL_FIRST)
        items = ntfy.kept(parts[1], since)
        if outside: items = [dict(x, m=p) for x, p in ((x, ntfy.public(x["m"])) for x in items) if p is not None]   # (the door from the internet: what only the house may read stays here too)
        return 200, {"t": time.time(), "items": items}, None
    if parts and parts[0] in ("app", "manifest.json"):
        rel = "/".join(parts)
        if rel not in _webapp_files() and rel != "app/": return 404, {"error": "no"}, None
        rel = "app/index.html" if rel == "app/" else rel
        try: b = open(os.path.join(WEBAPP, rel), "rb").read()
        except OSError: return 404, {"error": "the app copy isn't here yet"}, None
        ext = rel.rsplit(".", 1)[-1]
        ct = {"html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json", "svg": "image/svg+xml"}.get(ext, "application/octet-stream") + ("; charset=utf-8" if ext in ("html", "js", "css", "json", "svg") else "")
        return 200, b, ct
    return 404, {"error": "no"}, None

def lan_post(kind, obj, outside=False):
    if kind == "cmd":
        if isinstance(obj, dict): obj["_lan"] = True; obj["_door"] = "out" if outside else "in"   # came over the home Wi-Fi / Tailscale, not ntfy (a camera code only this way); _door: the outside one is plain HTTP over the internet
        if on_cmd(obj) is False: return 403, {"error": "not signed"}
        diag(f"lan cmd {obj.get('kind') or 'text'} {obj.get('id')}"); return 200, {"ok": True}
    if kind == "a":
        if not signing.sign(str(obj.get("id")), int(obj.get("ts") or 0), str(obj.get("answer", ""))) == obj.get("sig"):
            return 403, {"error": "not signed"}
        ntfy.LOCAL_A.append(obj); on_answer(obj); diag(f"lan answer {obj.get('id')}"); return 200, {"ok": True}
    if kind == "log":   # a call's log straight from the phone (Dec 16: on-prem, not through ntfy)
        body = str(obj.get("log", ""))
        if signing.sign(str(obj.get("id")), int(obj.get("ts") or 0), body) != obj.get("sig"): return 403, {"error": "not signed"}
        try: d = json.loads(body)
        except ValueError: return 400, {"error": "not json"}
        if not isinstance(d, dict): return 400, {"error": "not json"}
        d["_lan"] = str(obj.get("id"))
        threading.Thread(target=_take_call_log, args=(d,), daemon=True).start()
        return 200, {"ok": True}
    return 404, {"error": "no"}

def webapp_mirror():
    """Keep a copy of the phone's web app on the NAS (served on /cc/app/ for the house without internet, and for the
    phone to take a new version from the NAS on the home Wi-Fi instead of the internet). Every 10 min it reads only
    web/manifest.json (half a KB); the files (~400 KB) are taken only when its version changed (Dec 12: it took all of
    them every hour, ~300 MB a month for nothing)."""
    time.sleep(90)
    while True:
        try:
            mb = urllib.request.urlopen(f"https://raw.githubusercontent.com/{REPO}/main/web/manifest.json?t={int(time.time())}", timeout=30).read()
            new = json.loads(mb).get("version")
            try: have = json.load(open(os.path.join(WEBAPP, "manifest.json"))).get("version")
            except (OSError, ValueError): have = None
            files = tuple(dict.fromkeys(list(WEBAPP_FILES) + [f for f in json.loads(mb).get("files", []) if f.startswith("app/") and ".." not in f]))
            if new != have or not all(os.path.exists(os.path.join(WEBAPP, r)) for r in files):
                for rel in files:
                    if rel == "manifest.json": continue
                    b = urllib.request.urlopen(f"https://raw.githubusercontent.com/{REPO}/main/web/{rel}?t={int(time.time())}", timeout=30).read()
                    fp = os.path.join(WEBAPP, rel); os.makedirs(os.path.dirname(fp), exist_ok=True)
                    with open(fp + ".tmp", "wb") as f: f.write(b)
                    os.replace(fp + ".tmp", fp)
                with open(os.path.join(WEBAPP, "manifest.json.tmp"), "wb") as f: f.write(mb)   # last: a half copy is taken again
                os.replace(os.path.join(WEBAPP, "manifest.json.tmp"), os.path.join(WEBAPP, "manifest.json"))
                diag(f"webapp copy: UI {have} -> {new}")
        except Exception as e:
            print("webapp mirror", e, flush=True)
        time.sleep(600)

def face_setup():
    result, sid = run_claude(
        "مهمة إعداد طلبها صاحب البيت: لما كاميرا تلقط وش، الكليب بتاعه يشتغل على التلفزيون. "
        f"اقرا {CAM_NOTES} (فيه إزاي Surveillance Camera بيحفظ أحداث الوش والكليبات). "
        f"1) اكتب سكربت {FACE_SCRIPT} (sh، يتشغّل من الحاوية دي كل 10 ثواني): يدوّر على أحداث وش جديدة من آخر مرة "
        f"(يحفظ حالته في /data/face_events.state)، ينسخ كليب كل حدث جديد (mp4) لـ {CLIPS}/ باسم عشوائي (ممكن بـ ssh nas 'cat ...')، "
        "ويطبع اسم الملف بس، سطر لكل كليب. أول تشغيل مايطبعش أحداث قديمة. لازم يخلص في أقل من 8 ثواني. جرّبه. "
        f"2) الكليبات بتتعرض على الـ LAN على http://<IP الـ NAS>:{FACE_PORT}/<اسم الملف>. اعمل تجربة كاملة زي الحقيقة: "
        f"خد آخر كليب وش متسجّل فعلاً (من النهارده لو فيه) وانسخه لـ {CLIPS}/، افتح التلفزيون بـ `tv on` لو مقفول، "
        f"وشغّله بـ `tv url http://<ip>:{FACE_PORT}/<كليب>`، واتأكد إنه بيشتغل فعلاً (`tv now` أو التطبيق اللي قدّام). "
        "لو التلفزيون مابيردش خالص وهو مقفول، قول لصاحب البيت يفعّل من إعدادات التلفزيون حاجة زي «التشغيل عن طريق الشبكة» أو «Quick start». لو مفيش برنامج على التلفزيون بيشغّل الفيديو، "
        "شوف `tv apps` ولو مفيش VLC أو مشغّل فيديو، قول لصاحب البيت ينزّل VLC من متجر التلفزيون. "
        f"3) لو كله اشتغل، اعمل الملف {FACE_ON_FILE} (فاضي). ضيف اللي عملته في {CAM_NOTES}. في الآخر قول في جملتين اشتغل ولا ناقص إيه.",
        mode="command")
    cam_log("face setup: " + result[:300])
    report(result, sid, "الكاميرات")

TV_WAKE_LOG = "/data/tv_wake.log"   # every `tv on` and what it said: the owner had to use the remote, this shows why

def tv(*args, t=40):
    try: out = subprocess.run(["/app/tv.sh", *args], capture_output=True, text=True, timeout=t).stdout.strip()
    except Exception as e: out = "" if not args or args[0] != "on" else f"timeout/error: {e}"
    if args and args[0] == "on":
        try:
            diag("tv on: " + out.replace("\n", " | ")[-200:])
            with open(TV_WAKE_LOG, "a") as f: f.write(time.strftime("%F %T ") + out.replace("\n", " | ")[-300:] + "\n")
        except OSError: pass
    return out

TV_FIX_DONE = "/data/tv_wake_fix.done"

def watch_tv_net():
    """The TV must stay wakeable: keep its network up while asleep (every 6 h while it answers), and once find for good
    why it doesn't wake (the owner: «انا عايز حل نهائي»)."""
    last = 0
    while True:
        try:
            if time.time() - last > 6 * 3600 and tv("status").startswith(("on", "asleep")):
                r = tv("keepnet"); last = time.time(); cam_log("TV keepnet: " + r[-120:])
            if not os.path.exists(TV_FIX_DONE) and tv("status").startswith("on"):   # needs the TV on to look inside
                open(TV_FIX_DONE, "w").write(time.strftime("%F %T"))
                result, sid = run_claude(
                    "مهمة طلبها صاحب البيت («عايز حل نهائي»): زرار التلفزيون في التطبيق ساعات مابيشغّلش التلفزيون واضطر يشغّله بالريموت. "
                    f"التلفزيون Haier Android TV، بيتحكم فيه `/app/tv.sh` (adb). اقرا {TV_WAKE_LOG} (كل محاولة `tv on` وردّها) و{CAM_NOTES}. "
                    "التلفزيون شغال دلوقتي. 1) بـ adb دوّر على أي إعداد بيخليه يفضل على الشبكة وهو مقفول أو يصحى بالشبكة: "
                    "`settings list global/secure/system` و`getprop` (كلمات زي wol, wake, standby, network, quick, instant, cec, eco, power) وفعّله، "
                    "واتأكد إن `tv keepnet` اشتغل. 2) اعرف هو على Wi-Fi ولا كابل، والـ MAC الصح في /data/tv_mac للواجهة اللي عليها. "
                    "3) جرّب بجد: `tv off`، استنى 10 دقايق، `tv status`، وبعدين `tv on` واتأكد إنه صحي، ورجّعه زي ما كان (لو كان فيه حاجة شغالة شغّلها تاني). "
                    "4) لو لسه مش مضمون، ضيف لـ /app/tv.sh في أمر on أي طريقة تانية لاقيتها شغالة (من غير ما تبوّظ الموجود)، واكتب اللي اتعمل في "
                    f"{CAM_NOTES}. في الآخر قوله في جملتين: اتحل ولا لأ، ولو محتاج منه حاجة من إعدادات التلفزيون قوله فين بالظبط "
                    "(زي «الإعدادات ← الجهاز ← الطاقة ← التشغيل بالشبكة»).", mode="command")
                cam_log("TV wake fix: " + result[:200])
                report(result, sid, "التلفزيون")
        except Exception as e: print("watch_tv_net:", e, flush=True)
        time.sleep(1800)

TV_ALIVE = "/data/tv_alive.json"   # {"up": bool, "since": t, "last_ok": t, "keep_at": t, "drops": [[from, to, why], ...]}
TV_NET_LOG = "/data/tv_net.log"
TV_FIX2_DONE = "/data/tv_wake_fix2b.done"   # written when the job finished (the first try was cut by an agent update)
_tvfix = {"running": False}

def _tv_ping():
    ip = (open("/data/tv_ip").read().strip() if os.path.exists("/data/tv_ip") else "")
    if not ip: return False
    return subprocess.run(["ping", "-c", "1", "-W", "2", ip], capture_output=True).returncode == 0

def _tv_cut_near(t, mins=15):
    """A power cut that ended within `mins` before t (the TV is fully off after one: only the remote wakes it).
    POWER_LOG lines: «YYYY-MM-DD HH:MM -> YYYY-MM-DD HH:MM» (off -> back)."""
    try:
        for ln in open(POWER_LOG, encoding="utf-8").read().splitlines()[-50:]:
            if "->" not in ln: continue
            back = time.mktime(time.strptime(ln.split("->")[1].strip()[:16], "%Y-%m-%d %H:%M"))
            if -120 <= t - back <= mins * 60: return True
    except (OSError, ValueError): pass
    return False

def watch_tv_alive():
    """Every 5 minutes (Dec 11, he asked for a final fix: «كل ما تلاقيه مش واصل تشوف حل»): talk to the TV so its
    Wi-Fi and adb stay up while it sleeps, put back what a TV restart undoes (doze off, Wi-Fi never sleeps: the doze
    switch does not survive a restart), and when it drops off the network: tell ping from adb apart, restart adb,
    send Wake-on-LAN, log every drop with its cause (`tv-net` on -diag, /data/tv_net.log), ring him once when only he
    can bring it back (a power cut, or off at the plug), and once it is on again let Claude look inside it for the
    setting that keeps it on the network after a power cut."""
    try: st = json.load(open(TV_ALIVE))
    except Exception: st = {"up": True, "since": time.time(), "last_ok": 0, "keep_at": 0, "drops": [], "told": 0, "first": 1}
    def save():
        st["drops"] = st["drops"][-200:]
        try: json.dump(st, open(TV_ALIVE, "w"))
        except OSError: pass
    def log(line):
        diag("tv-net: " + line)
        try:
            with open(TV_NET_LOG, "a") as f: f.write(time.strftime("%F %T ") + line + "\n")
        except OSError: pass
    time.sleep(120)
    while True:
        try:
            now = time.time(); s = tv("status", t=30)
            ok = s.startswith(("on", "asleep"))
            if not ok and _tv_ping():   # on the network but adb doesn't answer: start adb again and retry
                subprocess.run(["adb", "kill-server"], capture_output=True, timeout=20); time.sleep(2)
                s = tv("status", t=30); ok = s.startswith(("on", "asleep"))
                if ok: log("adb stopped answering (the TV was on the network): adb restarted, back")
            if ok:
                st["last_ok"] = now; st.pop("first", None)
                if not st["up"]:
                    down = now - st["since"]
                    log(f"back on the network after {round(down / 60)} min ({s})"); house_event("tv", f"التلفزيون رجع على الشبكة بعد {round(down / 60)} دقيقة")
                    problem_ok("tv-net")
                    if st["drops"] and st["drops"][-1][1] is None: st["drops"][-1][1] = now
                    st.update(up=True, since=now, keep_at=0, told=0)
                if now - st.get("keep_at", 0) > 3600:   # after it comes back (a restart turns doze on again) and hourly
                    r = tv("keepnet"); st["keep_at"] = now
                    if "doze=off" not in r: log("keepnet failed: " + r[-120:]); problem("tv-keepnet", "التلفزيون ممكن يفصل من الشبكة وهو نايم", "keepnet فشل: " + r[-150:])
                    else: problem_ok("tv-keepnet")
                if now - st.get("app_at", 0) > 6 * 3600:   # Claude TV there and current before he presses «بث حي»
                    st["app_at"] = now; threading.Thread(target=_tv_app_ready, daemon=True).start()
                if not os.path.exists(TV_FIX2_DONE) and not _tvfix["running"] and s.startswith("on"):
                    _tvfix["running"] = True
                    threading.Thread(target=_tv_fix2, daemon=True).start()
            else:
                if st["up"]:
                    why = "power cut" if _tv_cut_near(now, 15 if st["last_ok"] else 360) else "unknown"
                    st.update(up=False, since=now, told=now if st.pop("first", 0) else 0)   # the first start: he was just told
                    st["drops"].append([now, None, why])
                    house_event("tv", "التلفزيون فصل من الشبكة")
                    log(f"off the network ({why}); last answered {round((now - st['last_ok']) / 60) if st['last_ok'] else '?'} min ago")
                subprocess.run(["/app/tv.sh", "wol"], capture_output=True, timeout=30)   # wakes it if its network card still listens
                gone = now - st["since"]
                if gone > 10 * 60: problem("tv-net", "التلفزيون مش على الشبكة",
                    ("من ساعة ما النور قطع: محتاج يتشغّل بالريموت مرة" if st["drops"] and st["drops"][-1][2] == "power cut" else "مش بيرد على ping ولا Wake-on-LAN")
                    + f" (من {time.strftime('%H:%M', time.localtime(st['since']))})")
                hr = time.localtime().tm_hour   # a TV off at night is normal: no call while he sleeps (Dec 12, 01:58); in the morning if still off
                if gone > 20 * 60 and not st.get("told") and 9 <= hr < 23:
                    st["told"] = now
                    why = st["drops"][-1][2] if st["drops"] else "unknown"
                    msg = ("التلفزيون فاصل من الشبكة من ساعة ما النور قطع، ومش هيرجع غير بالريموت. "
                           "دوس على زرار الباور في الريموت مرة، وبعدين اقفله تاني عادي: كده هيفضل على الشبكة وأقدر أشغّله لوحدي."
                           if why == "power cut" else
                           f"التلفزيون فاصل من الشبكة بقاله {round(gone / 60)} دقيقة، ومش بيرد على أي حاجة (ولا ping ولا Wake-on-LAN). "
                           "غالبًا اتقفل من الفيشة أو من زرار التلفزيون نفسه. شغّله بالريموت مرة واقفله، وأنا هتابع وأعرف ليه فصل.")
                    report(msg, None, "التلفزيون")
            save()
        except Exception as e: print("watch_tv_alive:", e, flush=True)
        time.sleep(300)

def _tv_fix2():
    """Once, when the TV is on again (Dec 11): why it is off the network after a power cut, and the setting that fixes it."""
    drops = ""
    try: drops = open(TV_NET_LOG, encoding="utf-8").read()[-1500:]
    except OSError: pass
    result, sid = run_claude(
        "مهمة مهمة طلبها صاحب البيت («عايز حل نهائي لموضوع التلفزيون»): بعد ما النور بيقطع ويرجع، التلفزيون (Haier Android TV، `/app/tv.sh` بـ adb) "
        "بيفضل مقفول خالص ومش على الشبكة، فمابنقدرش نشغّله غير بالريموت. التلفزيون شغال دلوقتي. "
        f"سجل فصله عن الشبكة: {TV_NET_LOG}، ومحاولات التشغيل: {TV_WAKE_LOG}، والملاحظات: {CAM_NOTES} (فيها اللي اتعمل قبل كده، ماتكررهوش). "
        "1) دوّر بـ adb على أي إعداد بيحدد التلفزيون يعمل إيه لما الكهربا ترجع (power on mode / boot mode / AC power on / last state / auto power on / "
        "standby after power loss) وعلى أي إعداد بيخليه على الشبكة وهو مقفول (network standby / wake on lan / wake on wifi / quick start / instant on / "
        "eco / str): `settings list global`، `settings list secure`، `settings list system`، `getprop` كله، و`dumpsys` للـ power وwifi وhdmi_control، "
        "وابحث في الـ packages بتاعة Haier/الشركة عن إعدادات ليها (`pm list packages`، `content query` لو فيه provider). فعّل اللي يخليه يرجع لوحده "
        "أو يفضل على الشبكة بعد قطع الكهربا. 2) اعرف هو على Wi-Fi ولا كابل. 3) ماتطفيش التلفزيون ولا تعمله restart وهو حد بيتفرج "
        "(شوف `tv playing` الأول). 4) اكتب اللي لقيته واللي اتعمل في الملاحظات. في الآخر قوله في جملتين بالمصري: اتحل ولا لأ، "
        "ولو محتاج يغيّر حاجة بإيده من الريموت قوله المكان بالظبط في القوايم.", mode="command")
    cam_log("TV wake fix 2: " + result[:200]); diag("TV wake fix 2: " + result[:300])
    _tvfix["running"] = False
    if re.search(r"(اتحل|اتظبط|اتغيّر)", result) and not re.search(r"(ما اتحل|مااتحل|لسه ما|لسه مات|ماتغيّرش|ما اتغيّرش)", result): problem_ok("tv-power", result[-300:], "", "claude")
    else: problem("tv-power", "التلفزيون مش بيرجع لوحده بعد قطع النور",
                  "قايمة المصنع ← Other Option ← Power On Mode لازم تبقى Bootup (دلوقتي Standby). الـ NAS هيغيّرها لوحده أول ما محدش يكون بيتفرج")
    if result.strip():
        open(TV_FIX2_DONE, "w").write(time.strftime("%F %T"))
        report(result, sid, "التلفزيون")

clip_q, clip_lock = [], threading.Lock()   # face clips waiting for the TV (several cameras can fire together)
CLIP_VOL = "20"   # the TV volume for clips (he asked Dec 13: «لما تشغل كليبات ارفع صوت التلفزيون ل ٢٠»; was 10); a clip whose loudness is measured moves it a little
# the clip's own loudness sets the TV volume: a quiet clip gets it louder, a loud one softer, so the camera's
# sound is heard and never blasts (the owner: «قيس صوت الفيديوهات كام ديسيبل وعلى أساسها علّي أو وطّي»)
CLIP_REF_LUFS = float(os.environ.get("FACE_CLIP_REF_LUFS", "-12"))   # a clip this loud plays at CLIP_VOL (one raised to -17 plays at ~25)
CLIP_VOL_MIN, CLIP_VOL_MAX = 18, 32   # around his 20; a quiet old clip goes higher (Dec 15 «الصوت برضو واطي… اسمع اللي حصل مش اشوف بس»)
# the cameras' microphones are quiet (Dec 15 the clips measured too quiet to read): their sound is raised in the clips
# themselves to -18 LUFS (loudnorm: tried here, a camera at -68 and one at -48 both came out -17), the hum under 80 Hz
# off; the live view can't look ahead, so there it is levelled as it comes (dynaudnorm, up to 40 dB)
CAM_SOUND = "highpass=f=80,loudnorm=I=-18:TP=-2:LRA=11,aresample=44100"
CAM_SOUND_LIVE = "highpass=f=80,dynaudnorm=f=200:g=11:m=100:p=0.9"

def clip_loudness(fp):
    """Integrated loudness of the clip's sound in LUFS (dB), or None (no sound / ffmpeg failed); why in `_loud_why`."""
    v, _loud_why[0] = _loudness(fp)
    return v

def _loudness(fp):
    """(LUFS or None, why) of a clip's sound (safe from several threads at once)."""
    if not _has_audio(fp): return None, "the clip has no sound track"
    try:
        r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", fp, "-vn", "-af", "ebur128=framelog=verbose", "-f", "null", "-"],
                           capture_output=True, text=True, timeout=60)
        m = re.findall(r"I:\s+(-?[\d.]+|-inf)\s+LUFS", r.stderr)
        if m and m[-1] != "-inf" and -70 < float(m[-1]) < -5: return float(m[-1]), ""   # 0.0 = nothing measured (seen on mixes): not «very loud»
        if m:   # -70 is ebur128's floor: a very quiet microphone reads the same as none; its average level tells them apart
            v = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", fp, "-vn", "-af", "volumedetect", "-f", "null", "-"],
                               capture_output=True, text=True, timeout=60).stderr
            mv = re.search(r"mean_volume:\s+(-?[\d.]+) dB", v)
            if mv and -91 < float(mv.group(1)) <= -45: return float(mv.group(1)), "very quiet"
        return None, (f"silent (the cameras sent no sound: {m[-1]} LUFS)" if m else "ffmpeg measured nothing")
    except (OSError, subprocess.SubprocessError, ValueError): return None, "no number"

_tv_range = {"max": 0}
_loud_why = ["no number"]

# «الكاميرات» tab's control panel (he asked Dec 16): what the clips and the live view do on the TV, set from the phone.
CAM_SET = "/data/cam_settings.json"
CAM_SET_DEFAULT = {"clip_vol": 0,          # 0 = by the clip's loudness around 20 (18..32); else this TV volume for every clip
                   "live_vol": 26,         # the TV volume while the cameras show live
                   "live_player": "claude",   # claude = Claude TV straight from the cameras; vlc = the NAS's stream in VLC
                   "clip_player": "vlc",   # vlc / claude: what plays a clip on the TV
                   "event_live": True}     # an event starting opens the cameras live on the TV at once

def cam_set(key=None, value=None):
    """The settings (defaults filled in); with key: set one, checked, and return them all."""
    try: c = dict(CAM_SET_DEFAULT, **{k: v for k, v in json.load(open(CAM_SET)).items() if k in CAM_SET_DEFAULT})
    except (OSError, ValueError, AttributeError): c = dict(CAM_SET_DEFAULT)
    if key in CAM_SET_DEFAULT:
        d = CAM_SET_DEFAULT[key]
        if isinstance(d, bool): v = bool(value) if not isinstance(value, str) else value.lower() in ("1", "true", "on", "yes")
        elif isinstance(d, int):
            try: v = max(0, min(60, int(float(value))))
            except (TypeError, ValueError): return c   # not a number: nothing changes
        else: v = value if value in (("claude", "vlc")) else d
        if key == "live_vol" and v == 0: v = d
        c[key] = v
        try: json.dump(c, open(CAM_SET, "w"))
        except OSError: pass
        diag(f"camera settings: {key} = {v}")
    return c

CAM_DND = "/data/cam_dnd.json"
CAM_DND_DEFAULT = {"manual": False, "sched": False, "from": "23:00", "to": "07:00", "what": "sound"}
_dnd_c = {}

def cam_dnd(update=None):
    """«متزعجنيش» for what the cameras put on the TV by themselves (he asked Dec 17): on by hand (`manual`) or every day
    between `from` and `to` (`sched`); `what` = "sound" (the live view and the clips come with the TV muted) or "all"
    (nothing comes on the TV; the clips are still made for «الكليبات»). What he opens from the app is never held back."""
    if "v" not in _dnd_c:
        try: _dnd_c["v"] = dict(CAM_DND_DEFAULT, **{k: v for k, v in json.load(open(CAM_DND)).items() if k in CAM_DND_DEFAULT})
        except (OSError, ValueError, AttributeError): _dnd_c["v"] = dict(CAM_DND_DEFAULT)
    c = _dnd_c["v"]
    if update:
        for k, v in update.items():
            if k in ("manual", "sched"): c[k] = v if isinstance(v, bool) else str(v).lower() in ("1", "true", "on", "yes")
            elif k in ("from", "to") and re.fullmatch(r"([01]?\d|2[0-3]):[0-5]\d", str(v)): c[k] = "%02d:%s" % (int(str(v).split(":")[0]), str(v).split(":")[1])
            elif k == "what" and v in ("sound", "all"): c[k] = v
        try: json.dump(c, open(CAM_DND, "w"))
        except OSError: pass
        diag(f"camera do-not-disturb: {c}")
    return dict(c, now=dnd_now(c))

def dnd_now(c=None, t=None):
    """None, "sound" or "all": what «متزعجنيش» holds back right now."""
    c = c or cam_dnd()
    on = bool(c.get("manual"))
    if not on and c.get("sched"):
        lt = time.localtime(t if t is not None else time.time()); m = lt.tm_hour * 60 + lt.tm_min
        f, u = [int(x.split(":")[0]) * 60 + int(x.split(":")[1]) for x in (c.get("from", "23:00"), c.get("to", "07:00"))]
        on = (f <= m < u) if f < u else (m >= f or m < u) if f != u else True
    return (c.get("what") if c.get("what") in ("sound", "all") else "sound") if on else None

def _live_vol():
    """The TV volume for the live view: muted when an event opened it while «متزعجنيش» holds the sound."""
    if EVLIVE.get("on") and dnd_now(): return "0"
    return str(cam_set().get('live_vol') or LIVE_VOL)

def clip_volume(fp):
    """The TV volume for this clip: CLIP_VOL at CLIP_REF_LUFS, up for a quieter clip and down for a louder one."""
    fixed = cam_set().get("clip_vol") or 0
    if fixed: return int(fixed), None   # he set one volume for every clip («الكاميرات» → التحكم)
    base = int(CLIP_VOL); lufs = clip_loudness(fp)
    if lufs is None: return base, None
    if not _tv_range["max"]:   # «volume is 10 in range [0..100]»: on a 0..100 TV one step is about 1 dB, on 0..15 about 3 dB
        m = re.search(r"\.\.(\d+)", tv("vol")); _tv_range["max"] = int(m.group(1)) if m else 15
    per_db = 1.0 if _tv_range["max"] > 30 else 1 / 3
    v = round(base + (CLIP_REF_LUFS - lufs) * per_db)
    return max(CLIP_VOL_MIN, min(CLIP_VOL_MAX, v)), lufs

MAX_CLIPS = int(os.environ.get("FACE_MAX_CLIPS", "6"))   # per round: a crowd at the door doesn't take the TV for long

last_play = {"name": "", "played": False, "why": ""}   # the last clip on the TV: did it really play (checked, not assumed)

# Black screen while the player says it plays (he said Dec 12: «الفيديوهات مش بتشتغل عالتلفزيون بيطلع شاشه سودا»; the files
# are fine: H.264 720p + AAC, and VLC's media session said PLAYING): a look at the TV's screen a few seconds in; black =
# the same clip in the next player the TV has, and the one that shows a picture is kept for the next clips.
TV_PLAYERS = ["org.videolan.vlc", "com.mxtech.videoplayer.ad", "com.mxtech.videoplayer.pro", "com.brouken.player", "org.xbmc.kodi"]
TV_PLAYER = "/data/tv_player.json"
def _tv_player():
    v = tv("appver", TV_APP).strip() if cam_set().get("clip_player") == "claude" else ""
    if v.isdigit() and int(v) >= 8:
        return TV_APP   # he picked Claude TV for the clips (v8 plays a clip the NAS sends)
    try: return json.load(open(TV_PLAYER)).get("pkg") or TV_PLAYERS[0]
    except (OSError, ValueError): return TV_PLAYERS[0]

def _tv_next_player(cur):
    have = set(tv("apps").split()) | {"org.videolan.vlc"}
    return next((p for p in TV_PLAYERS if p != cur and p in have), None)

def _tv_luma():
    """How bright the TV's screen is now (0..255, the average), or None. The picture is kept as tvshot.png with the
    clips (on the LAN) so a look at it is one fetch away."""
    if "shot" not in tv("shot", "/tmp/tvshot.png", t=30): return None
    try: shutil.copy("/tmp/tvshot.png", os.path.join(CLIPS, "tvshot.png"))
    except OSError: pass
    try:
        r = subprocess.run(["ffmpeg", "-hide_banner", "-i", "/tmp/tvshot.png", "-vf", "signalstats,metadata=print:key=lavfi.signalstats.YAVG",
                            "-f", "null", "-"], capture_output=True, text=True, timeout=30)
        m = re.findall(r"YAVG=([\d.]+)", r.stderr + r.stdout)
        return float(m[-1]) if m else None
    except (OSError, subprocess.SubprocessError, ValueError): return None

def _pic_stats(src, at=None):
    """(brightness, colour) of one picture: YAVG and SATAVG (0..255), or (None, None). Dec 16 he said the colours in VLC
    are much nicer than in Claude TV: the screen is measured against its source in both, so the two can be compared."""
    try:
        r = subprocess.run(["ffmpeg", "-hide_banner"] + (["-ss", str(at)] if at else []) + ["-i", src, "-frames:v", "1",
                            "-vf", "signalstats,metadata=print", "-f", "null", "-"], capture_output=True, text=True, timeout=30)
        y = re.findall(r"YAVG=([\d.]+)", r.stderr + r.stdout); sat = re.findall(r"SATAVG=([\d.]+)", r.stderr + r.stdout)
        return (float(y[-1]) if y else None, float(sat[-1]) if sat else None)
    except (OSError, subprocess.SubprocessError, ValueError): return None, None

def _colours_note(player, screen, source):
    f = lambda v: "?" if v is None else f"{v:.0f}"
    ratio = f" = {screen[1] / source[1]:.2f}× the colour" if screen[1] and source[1] else ""
    return f"{player} colours: screen brightness {f(screen[0])} colour {f(screen[1])}, its source {f(source[0])} / {f(source[1])}{ratio}"

def _clip_luma(fp, at=5):
    """How bright the clip's own picture is a few seconds in (0..255), or None: a dark night clip is not a black screen."""
    try:
        r = subprocess.run(["ffmpeg", "-hide_banner", "-ss", str(at), "-i", fp, "-frames:v", "1", "-vf", "signalstats,metadata=print:key=lavfi.signalstats.YAVG",
                            "-f", "null", "-"], capture_output=True, text=True, timeout=30)
        m = re.findall(r"YAVG=([\d.]+)", r.stderr + r.stdout)
        return float(m[-1]) if m else None
    except (OSError, subprocess.SubprocessError, ValueError): return None

def _vol_after(v_fn, log=None):
    """The TV's volume set in the background, once the picture is on its way (he said Dec 15: setting it first held the
    picture back; with the remote's keys a set takes seconds). v_fn() gives the level (it may measure the clip first)."""
    def go():
        try:
            v = v_fn()
            if v in (None, ""): return
            with _tv_vol_lock: tv("vol", str(v))
            if log: cam_log(log(v))
        except Exception as e: diag(f"volume after the picture: {e}")
    t = threading.Thread(target=go, daemon=True, name="vol-after"); t.start(); return t

def _vol_settle(t=5):
    """Wait for the background volume sets (tests, and before reading back what the TV is on)."""
    for th in threading.enumerate():
        if th.name == "vol-after" and th is not threading.current_thread(): th.join(t)

def _play_one(name, bpkg, wait=12, last=lambda: False):
    """Play one clip in VLC and wait for it to end. False = someone took the TV meanwhile.
    Sets last_play: whether the TV really played it (something in VLC's media session), and if not, why."""
    other = lambda p: p and p != bpkg and "launcher" not in p.lower()
    last_play.update(name=name, played=False, why="", skipped=False, black=False)
    tv_ip = open("/data/tv_ip").read().strip()
    url = f"http://{lan_ip(tv_ip)}:{FACE_PORT}/{name}"; pk = _tv_player()
    same = pk == bpkg   # Dec 14 08:06 a film was playing in VLC: the clip in VLC was never seen «coming up» (same app)
    if same:
        alt = _tv_next_player(pk)
        if alt: cam_log(f"{pk} holds what he was watching: the clip plays in {alt}"); pk, same = alt, False
    tv("clipwith", pk, url); cam_log(f"face clip on TV: {name} ({pk})")
    # the clip's volume from its own loudness, set while the player comes up (not before: it held the picture back)
    lv = {}
    def _lv():
        _tv_vol0()   # his volume noted first (a TV we woke says it only once on)
        if TVQ.get("auto") and dnd_now(): lv["v"], lv["lufs"] = 0, None; _loud_why[0] = "do not disturb (sound off)"; return 0
        lv["v"], lv["lufs"] = clip_volume(os.path.join(CLIPS, name)); return lv["v"]
    _vol_after(_lv, lambda v: f"clip sound {round(lv['lufs'], 1)} LUFS -> TV volume {v}" if lv.get("lufs") is not None else f"clip sound: {_loud_why[0]} -> TV volume {v} (his 20)")
    TV_ORIGIN.pop("vol_back", None)
    dur = float(_probe(os.path.join(CLIPS, name)).get("duration") or 0)
    def up():
        for _ in range(wait):   # the player comes up (a TV just woken takes longer)
            time.sleep(1)
            now = tv("focus").split("/")[0]
            if other(now): return now
            if same and now == pk:   # no other player: the clip replaced his film in the same app, seen by its position
                m = re.search(r"(-?\d+)", tv("pos", pk) or "")
                if m and int(m.group(1)) < 5: return now
        return ""
    player = up()
    if not player: last_play["why"] = "no player came up"; cam_log("face clip: no player came up"); return True
    quiet, looked, swapped, t_up = 0, False, False, time.time()
    for i in range(60):   # up to ~3 minutes
        time.sleep(3)
        # the last clip: his volume goes back in its last seconds, so the TV comes back already right (he said Dec 15)
        if dur and time.time() - t_up >= dur - 6 and TV_ORIGIN.get("vol0") and not TV_ORIGIN.get("vol_back") and last():
            TV_ORIGIN["vol_back"] = TV_ORIGIN["vol0"]
            _vol_after(lambda: TV_ORIGIN.get("vol_back"), lambda v: f"clips: his volume {v} back in the last seconds")
        now = tv("focus").split("/")[0]
        if now != player:
            if not last_play["played"]: last_play["why"] = f"the player closed after {3 * (i + 1)} s without playing"
            return not other(now)   # ended (VLC goes back by itself), or someone opened another app
        if tv("playing") == player: last_play["played"] = True; quiet = 0
        else: quiet += 1
        if last_play["played"] and not looked:   # it says it plays: is there a picture on the screen?
            # Dec 12: the screenshot is true (a clip that showed gave 147, the camera's picture in tvshot.png); 16 = black.
            # He saw black then the player closing at the end. Ways, in order, each checked with a new screenshot.
            looked = True; time.sleep(2); y = _tv_luma(); last_play["luma"] = y; cy = _clip_luma(os.path.join(CLIPS, name), 5 + 3 * i)
            cam_log(f"clip {name}: screen brightness {y if y is None else round(y)} in {player} (the clip itself {cy if cy is None else round(cy)})")
            try:
                cam_log(_colours_note(player, _pic_stats("/tmp/tvshot.png"), _pic_stats(os.path.join(CLIPS, name), 5 + 3 * i)))
                if time.time() - _live_col.get("sf", 0) > 3600:
                    _live_col["sf"] = time.time(); lay = _mask(tv("layers", t=30)); open("/data/sfvlc_probe.txt", "w").write(lay[:6000])
                    cam_log(f"{player} draws: " + _layers_note(lay, player.split(".")[-1]))
            except Exception: pass
            black = lambda v: v is not None and v < 20 and (cy is None or cy > 30)   # a dark night clip is not a black screen
            if black(y):
                last_play["black"] = True; diag(f"clip black screen: {name} in {player} (brightness {round(y)})")
                tv("key", "KEYCODE_MEDIA_PAUSE"); time.sleep(1); tv("key", "KEYCODE_MEDIA_PLAY"); time.sleep(3); y = _tv_luma()
                cam_log(f"clip {name}: black, after pause/play: {y if y is None else round(y)}")
                if black(y):   # a fresh player (its video decoder starts again)
                    tv("close", player); time.sleep(3); tv("key", "KEYCODE_WAKEUP"); tv("clipwith", player, url); np = up()
                    time.sleep(6); y = _tv_luma(); cam_log(f"clip {name}: black, after a fresh {player}: {y if y is None else round(y)}")
                alt = _tv_next_player(player) if black(y) and not swapped else None
                if alt:
                    swapped = True; tv("close", player); time.sleep(1); tv("clipwith", alt, url); np = up()
                    if np: player = np; time.sleep(6); y = _tv_luma(); cam_log(f"clip {name}: black, in {alt}: {y if y is None else round(y)}")
                if black(y) and name not in _h264_done() and not name.startswith("fix-"):   # a camera-like copy may show it
                    tv("close", player); last_play["played"] = False; last_play["why"] = "black screen"; return True
                if black(y):
                    problem("tv-clip-black", "الكليبات بتطلع شاشة سودا على التلفزيون",
                            f"{player} بيقول إنه شغال والصوت ماشي، بس الشاشة سودا (screencap سطوعه {round(y)}؛ لما كليب اشتغل صح الـ screencap "
                            f"كان فيه صورة الكاميرا بسطوع 147، فالـ screencap صادق). الكليب نفسه فيه صورة (سطوع {cy if cy is None else round(cy)}). "
                            "pause/play وإعادة تشغيل VLC ماصلحوش. الملفات سليمة: H.264 720p + AAC. الحل المتوقع: إعدادات VLC على التلفزيون "
                            "(/app/tv.sh key / input / shot عشان تمشي في القوايم وتشوف الشاشة) → Video → Hardware acceleration = Disabled "
                            "(أو Decoding)، أو Video output تاني؛ وبعدين شغّل كليب (/app/tv.sh clipwith org.videolan.vlc http://NAS:8973/<clip>) "
                            "واستنى 8 ث واتأكد بـ /app/tv.sh shot إن الصورة باينة (سطوع > 25).")
                else:
                    problem_ok("tv-clip-black", f"الصورة ظهرت ({round(y)}) بعد ما أعدت تشغيل الكليب", "pause/play أو VLC من الأول", "self")
                    if swapped:
                        try: json.dump({"pkg": player, "at": time.time(), "why": "black screen in the previous one"}, open(TV_PLAYER, "w"))
                        except OSError: pass
                        cam_log(f"TV player is now {player}")
            elif y is not None and y >= 25: problem_ok("tv-clip-black", f"{player} بقى بيعرض الصورة (سطوع {round(y)})", "", "self")
        if TVQ.get("his"): last_play["skipped"] = True; return True   # he turned the TV off / opened the cameras: the round ends
        if TVQ.get("skip") == TVQ["now"] and TVQ["now"]:   # he long-pressed it in the app: stop, the next one goes on
            tv("close", player); last_play["skipped"] = True; cam_log(f"clip {name}: stopped from the app"); return True
        if quiet >= (2 if last_play["played"] else 9): break   # a TV just woken takes ~20 s to start VLC playing (it was judged «not played» at 12 s and a 2nd copy went over it)
    if not last_play["played"]: last_play["why"] = last_play["why"] or "the player came up but nothing played"
    cam_log(f"clip {name}: " + ("played" if last_play["played"] else "NOT played: " + last_play["why"]))
    return True

mix_q = []   # clips of events while clips-on-TV is off: still made one split screen for «الكليبات»

def mix_only_round():
    """The whole event as one split screen (every camera, one clock), the same way as for the TV, without the TV."""
    t_start = time.time()
    while time.time() - clip_seen[0] < GATHER_QUIET and time.time() - t_start < GATHER_MAX: time.sleep(3)
    with clip_lock: batch = mix_q[:MAX_TILES * 2]; del mix_q[:len(batch)]
    if batch:
        try: _plan(batch)
        except Exception as e: cam_log(f"split screen (no TV) failed: {e}")

def clip1600_probe_once():
    """Dec 16 «كليب ١٦:٠٠ cam3 الكاميرا بتفصل فيه و بترجع تاني فوسط المشهد»: read-only, once: what the log said while
    it was made, which tile came from where, and where each half of it freezes or goes black. /data/clip1600_probe.txt."""
    mark = "/data/clip1600_probe_1216"
    if os.path.exists(mark): return
    time.sleep(200)
    out = []
    try:
        for ln in open(CAM_LOG, encoding="utf-8", errors="replace"):
            if ln.startswith("2026-12-16 ") and "15:58" <= ln[11:16] <= "16:12": out.append(ln.rstrip())
    except OSError as e: out.append(f"log: {e}")
    fp = os.path.join(CLIPS, "mix-8f975d9ee7.mp4")
    try: out.append("json: " + open(fp[:-4] + ".json").read()[:400])
    except OSError as e: out.append(f"json: {e}")
    for side, crop in (("left", "crop=iw/2:ih:0:0"), ("right", "crop=iw/2:ih:iw/2:0")):
        try:
            r = subprocess.run(["nice", "-n", "10", "ffmpeg", "-hide_banner", "-nostats", "-i", fp, "-an", "-vf",
                                f"{crop},freezedetect=n=0.002:d=1.5,blackdetect=d=0.5:pix_th=0.08", "-f", "null", "-"],
                               capture_output=True, text=True, timeout=240)
            out.append(f"== {side}: " + " | ".join(l.split("] ", 1)[-1] for l in r.stderr.splitlines() if "freeze_" in l or "black_" in l)[:1500])
        except Exception as e: out.append(f"{side}: {e}")
    txt = "\n".join(out)
    try: open("/data/clip1600_probe.txt", "w").write(txt)
    except OSError: pass
    open(mark, "w").write(time.ctime())

def remix_silent_once():
    """Dec 16 «كليب ٠٧:٠٤ مفيهوش صوت، كليب ٠٦:٥٣ مفيهوش صوت»: the split screens made before the ffmpeg 5.1 sound fix
    (every loudness read failed, so the tiles dropped their sound) are made again once from the cameras' recordings,
    which have the sound; the old one stays when the new one isn't better."""
    # (the first try remade nothing: a split screen lists its tiles, and the tiles were gone; now every camera's tile is
    # cut fresh from its recording, which has the sound)
    _remake_mixes("/data/remix_silent_1216b", "had no sound", lambda mp: _loudness(mp)[0] is None,
                  lambda mp: _loudness(mp)[0] is not None, lambda mp: f"{_loudness(mp)[0]:.0f} LUFS", fresh=True)

def remix_black_once():
    """Dec 16 «كليب ١٦:٠٠ cam3 الكاميرا بتفصل فيه و بترجع تاني فوسط المشهد»: its memory tile was black 16 s; the split
    screens of the last 4 days with a black stretch are made again (a black memory tile now takes the recording)."""
    _remake_mixes("/data/remix_black_1216", "had a black stretch", lambda mp: _black_secs(mp) >= 3,
                  lambda mp: _black_secs(mp) < 3, lambda mp: f"{_black_secs(mp):.0f} s black", fresh=True)

def _remake_mixes(mark, why, bad, good, say, fresh=False):
    """fresh: every camera's tile cut again for the event's span (its listed clips are the old tiles themselves)."""
    if os.path.exists(mark): return
    time.sleep(420)
    done = []
    try:
        for f in sorted(os.listdir(CLIPS)):
            if not (f.startswith("mix-") and f.endswith(".json")): continue
            jp = os.path.join(CLIPS, f); mp = jp[:-5] + ".mp4"
            if time.time() - os.path.getmtime(jp) > 4 * 86400 or not os.path.exists(mp): continue
            try: m = json.load(open(jp))
            except (OSError, ValueError): continue
            clips = [c for c in m.get("clips") or [] if os.path.exists(os.path.join(CLIPS, c))]
            if not (clips or (fresh and m.get("cameras"))) or not bad(mp): continue
            while clip_busy.locked(): time.sleep(20)
            os.replace(mp, mp + ".old"); os.replace(jp, jp + ".old")
            new = None
            try:
                if fresh and m.get("cameras") and m.get("start") and m.get("end"):
                    with _mix_lock: new = build_mosaic([(None, float(m["start"]), float(m["end"]), c) for c in m["cameras"]])
                else:
                    r = _plan(clips)
                    new = r[0][0][0] if r and r[0][0] and r[0][0][0].startswith("mix-") else None
            except Exception as e: cam_log(f"remake {f[:-5]}: {e}")
            if new and good(os.path.join(CLIPS, new)):
                for x in (mp + ".old", jp + ".old"):
                    try: os.remove(x)
                    except OSError: pass
                said = say(os.path.join(CLIPS, new))
                done.append(f"{time.strftime('%H:%M', time.localtime(float(m.get('start') or 0)))} {said}")
                cam_log(f"{f[:-5]}.mp4 {why}: made again from the recordings as {new} ({said})")
            else:
                if new and new != f[:-5] + ".mp4":
                    for x in (os.path.join(CLIPS, new), os.path.join(CLIPS, new[:-4] + ".json")):
                        try: os.remove(x)
                        except OSError: pass
                os.replace(mp + ".old", mp); os.replace(jp + ".old", jp)
                cam_log(f"{f[:-5]}.mp4 {why}: made again, no better ({new or 'not made'}): kept the old one")
            _clipsl["key"] = None
    except Exception as e: cam_log(f"remake split screens ({why}): {e}")
    open(mark, "w").write(time.strftime("%F %T") + " " + "; ".join(done))
    diag(f"remake split screens ({why}): " + ("; ".join(done) or "none made better"))

def mix_backfill():
    """Events of the last week that stayed single-camera clips (Dec 10-12 the split screen wasn't made: `_plan` was
    hidden by the plan top-up's function of the same name) get their split screen, newest first, one at a time."""
    try:
        for c in _clips_list():
            if c.get("mix") or not c["name"].startswith("face_"): continue
            if time.time() - c["t"] < 300 or "nomix2:" + c["name"] in _h264_done(): continue
            if clip_busy.locked(): return   # the TV is playing: later
            r = _plan([c["name"]])
            if r and r[0][0] and r[0][0][0].startswith("mix-"): cam_log(f"{c['name']}: its event made a split screen ({r[0][0][0]})")
            _h264_done("nomix2:" + c["name"])   # tried once, made or not (Dec 15 the same event was made again every minute)
            _clipsl["key"] = None
            return   # one per pass
    except Exception as e: cam_log(f"split screen backfill: {e}")

def clip_prep_loop():
    """Every clip made ready for the TV before he picks it (Dec 12): the cameras' own files and the old split screens
    often stayed black on the TV while their baseline copy (`_h264`) always showed the picture, so each new clip is
    copied that way once it is finished (a minute old), newest first, one at a time, gently (nice)."""
    time.sleep(120)
    try:   # split screens left half-written by a failed mosaic (Dec 13 mix-281ee001b3: 0 s in «الكليبات», can't play)
        for f in os.listdir(CLIPS):
            fp = os.path.join(CLIPS, f)
            if f.startswith("mix-") and f.endswith(".mp4") and time.time() - os.path.getmtime(fp) > 900 \
                    and re.search(r"moov atom not found|Invalid data", subprocess.run(["ffprobe", "-v", "error", fp], capture_output=True, text=True, timeout=20).stderr):
                for x in (fp, fp[:-4] + ".json"):
                    if os.path.exists(x): os.remove(x)
                _clipsl["key"] = None; cam_log(f"{f}: a broken split screen (never finished), removed")
    except Exception as e: print("clip sweep:", e, flush=True)
    while True:
        if os.path.exists(FACE_SCRIPT): mix_backfill()
        try:
            done = set(_h264_done())
            # only what the list shows and won't become a split screen (those are made baseline already)
            shown = {c["name"] for c in _clips_list() if c.get("mix") or "nomix2:" + c["name"] in done}
            fs = [f for f in os.listdir(CLIPS) if f in shown
                  and f not in done and f != TVQ["now"] and time.time() - os.path.getmtime(os.path.join(CLIPS, f)) > 60]
            fs.sort(key=lambda f: os.path.getmtime(os.path.join(CLIPS, f)), reverse=True)
            for one in fs[:3]:
                if one == TVQ["now"]: continue
                fixed = _h264(one, nice=True)
                if not fixed: _h264_done(one); continue   # not again and again
                if one == TVQ["now"]: os.remove(os.path.join(CLIPS, fixed)); continue
                o = os.path.join(CLIPS, one); mt0 = os.path.getmtime(o)
                os.replace(os.path.join(CLIPS, fixed), o); os.utime(o, (mt0, mt0)); _h264_done(one)
                cam_log(f"{one}: made ready for the TV (baseline copy)")
        except Exception as e: print("clip prep:", e, flush=True)
        try: clip_night_tick()
        except Exception as e: print("clip night:", e, flush=True)
        time.sleep(60)

# Day or night in each clip (he asked Dec 13; the rule from what the first look measured, see `_is_night`: a small sun / moon beside each clip in «الكليبات», from what the camera
# saw, not the clock). The cameras go black-and-white (IR) at night: no colour anywhere in the picture. One frame
# from the middle of the clip: SATHIGH (the 90th percentile of colour) stays near 0 in an IR picture, while a day
# picture has colour in at least part of it. The average was wrong for split screens (Dec 13: black bars and a
# dim indoor tile pulled 13:56 down to «night»). Kept as numbers [sat_avg, sat_high, y] in a small file written only
# when new clips were looked at (the NVMe comes first), so the rule can change without looking again.
NIGHT_FILE = "/data/clip_night.json"
_night = {"v": None, "ver": 0}

def _night_map():
    if _night["v"] is None:
        try: _night["v"] = json.load(open(NIGHT_FILE))
        except (OSError, ValueError): _night["v"] = {}
    return _night["v"]

def _is_night(sat_avg, sat_high, y, halves=None):
    """An IR picture has no colour at all (measured Dec 13: every night clip 0.0, day ones 2-28). A split screen at
    dusk can have the outdoor camera in IR and the indoor one lit (18:49: 0.9 / 4.0): a half with no colour at all
    while the whole is pale = night too. A pale day picture keeps some colour in both halves (12:52 indoor: 2.0)."""
    if sat_high is None or y is None: return None
    if sat_high < 1.5: return True
    return sat_high < 6 and any(h is not None and 0 <= h < 0.5 for h in (halves or ()))

def _night_of(v):
    if not isinstance(v, list) or len(v) not in (3, 5): return None
    return _is_night(v[0], v[1], v[2], v[3:5] if len(v) == 5 else None)

def _pct(xs, q):
    xs = sorted(xs); return float(xs[min(len(xs) - 1, int(len(xs) * q))]) if xs else 0.0

def _clip_stats(fp):
    """[sat_avg, sat_high, y, left_high, right_high] of a frame from the middle of the clip (one small decode, the
    numbers worked out here like ffmpeg's signalstats: colour = distance of U/V from grey, high = 90th percentile;
    a half that is all black gives -1), or None."""
    try:
        d = float(_probe(fp).get("duration") or 0)
        W, H = 160, 90
        r = subprocess.run(["nice", "-n", "15", "ffmpeg", "-v", "error", "-ss", str(d / 2 if d else 0), "-i", fp, "-frames:v", "1",
                            "-vf", f"scale={W * 2}:{H * 2}", "-pix_fmt", "yuv420p", "-f", "rawvideo", "-"], capture_output=True, timeout=30)
        raw = r.stdout; n = W * H * 4
        if len(raw) < n + 2 * W * H: return None
        Y, U, V = raw[:n], raw[n:n + W * H], raw[n + W * H:n + 2 * W * H]
        sat = [((U[i] - 128) ** 2 + (V[i] - 128) ** 2) ** 0.5 for i in range(W * H)]
        def half(lo, hi):
            ys = [Y[j * W * 2 + i] for j in range(0, H * 2, 2) for i in range(lo * 2, hi * 2, 2)]
            if sum(ys) / len(ys) < 20: return -1.0
            return _pct([sat[j * W + i] for j in range(H) for i in range(lo, hi)], 0.9)
        v = [sum(sat) / len(sat), _pct(sat, 0.9), sum(Y) / len(Y), half(0, W // 2), half(W // 2, W)]
        return [round(x, 1) for x in v]
    except (OSError, subprocess.SubprocessError, ValueError): return None

def _clip_daynight(fp):
    """True = night, False = day, None = couldn't tell."""
    return _night_of(_clip_stats(fp))

def clip_night_tick(most=20):
    """Look at up to `most` clips not looked at yet (newest first); forget the ones gone. Each one is logged with its
    numbers, so the rule can be checked against what he says (the first time, after the rule changed, many)."""
    nm = _night_map()
    try: fs = [f for f in os.listdir(CLIPS) if f.endswith(".mp4") and not f.startswith(("live", "tmp", ".", "rng-", "fix-", "mem-"))]
    except OSError: return 0
    have = set(fs); changed = [k for k in list(nm) if k not in have]
    for k in changed: del nm[k]
    # a list = numbers; anything else (the first version kept only true/false) is looked at again
    todo = [f for f in fs if not (isinstance(nm.get(f), list) and len(nm[f]) == 5) and nm.get(f) != "x" and f != TVQ["now"]
            and time.time() - os.path.getmtime(os.path.join(CLIPS, f)) > 60]
    todo.sort(key=lambda f: os.path.getmtime(os.path.join(CLIPS, f)), reverse=True)
    n, said = 0, []
    for f in todo[:most]:
        v = _clip_stats(os.path.join(CLIPS, f))
        nm[f] = v if v else "x"; n += 1   # "x": couldn't tell, not tried again every minute
        if v: said.append(f"{f} {time.strftime('%H:%M', time.localtime(os.path.getmtime(os.path.join(CLIPS, f))))} "
                          f"sat {v[0]}/{v[1]} halves {v[3]}/{v[4]} y {v[2]} -> {'night' if _night_of(v) else 'day'}")
    if n or changed:
        _night["ver"] += 1
        try:
            with open(NIGHT_FILE + ".tmp", "w") as fh: json.dump(nm, fh)
            os.replace(NIGHT_FILE + ".tmp", NIGHT_FILE)
        except OSError: pass
    if said: cam_log("day/night: " + "; ".join(said[:6]) + (f" (+{len(said) - 6})" if len(said) > 6 else ""))
    return n

def _h264_done(add=None):
    """Clips already replaced by an H.264 copy (not converted twice)."""
    fp = "/data/clips_h264b.json"   # b: the baseline recipe (Dec 12); the older High-profile copies get made again
    try: done = json.load(open(fp))
    except (OSError, ValueError): done = []
    if add and add not in done:
        done = (done + [add])[-500:]
        try: json.dump(done, open(fp, "w"))
        except OSError: pass
    return done

def _h264(name, nice=False):
    """A copy the TV surely plays (H.264 + AAC, faststart), or None."""
    out = "fix-" + uuid.uuid4().hex[:10] + ".mp4"
    # Dec 12: the copies made with libx264's defaults (High profile, B-frames, timescale 15360) were the ones the TV
    # showed black or closed after 3 s, while the camera's own files (no B-frames, 90 kHz) mostly played: the copy is
    # made like the camera's now
    # Dec 17: «Error reinitializing filters» (Parsed_aresample / Parsed_alimiter) on clips whose sound changes format
    # midway: the copy is tried again with the sound only re-encoded (no filters to re-make), then with no sound at all
    # (the picture is what he needs). Not «-reinit_filter 0»: it fails on such a clip («Changing audio frame properties on
    # the fly is not supported», tried Dec 17)
    tries = [([], ["-af", CAM_SOUND + ",alimiter=limit=0.9"]), ([], ["-ac", "2"]), ([], ["-an"])]
    for i, (pre, af) in enumerate(tries):
        r = subprocess.run((["nice", "-n", "15"] if nice else []) + ["ffmpeg", "-v", "error", "-y"] + pre + ["-i", os.path.join(CLIPS, name), "-c:v", "libx264", "-preset", "veryfast",
                            "-profile:v", "baseline", "-level", "3.1", "-bf", "0", "-g", "30", "-pix_fmt", "yuv420p",
                            "-video_track_timescale", "90000"] + af + ([] if "-an" in af else ["-c:a", "aac", "-b:a", "96k", "-ar", "48000"]) + [
                            "-movflags", "+faststart", os.path.join(CLIPS, out)],
                           capture_output=True, text=True, timeout=300)
        if r.returncode == 0 and os.path.exists(os.path.join(CLIPS, out)) and os.path.getsize(os.path.join(CLIPS, out)) > 10000:
            if i: cam_log(f"h264 copy of {name}: made on try {i + 1} " + ("(sound without filters)" if i == 1 else "(no sound)"))
            return out
        if not re.search(r"filter|Invalid argument", r.stderr or ""): break   # not the sound: the next tries won't help
    cam_log("h264 copy failed: " + (r.stderr or "")[-200:])
    try: os.remove(os.path.join(CLIPS, out))
    except OSError: pass
    src = os.path.join(CLIPS, name)
    try:   # a split screen left half-written by a failed mosaic (Dec 13: mix-281ee001b3, 0 s in «الكليبات»): it can't play, it goes
        if name.startswith("mix-") and re.search(r"moov atom not found|Invalid data", r.stderr or "") and time.time() - os.path.getmtime(src) > 900:
            for f in (src, src[:-4] + ".json"):
                if os.path.exists(f): os.remove(f)
            _clipsl["key"] = None; cam_log(f"{name}: a broken split screen (never finished), removed")
    except OSError: pass
    return None

# ---- clips that happened at the same time play together: split screen, one clock for all ----
MOSAIC_DONE = "/data/clips_meta.done"   # the face script also writes <clip>.json {"start": epoch, "camera": name} (asked once)
MAX_TILES = 8   # the owner may add cameras: up to 8 on one screen

def _probe(fp):
    try:
        j = json.loads(subprocess.run(["ffprobe", "-v", "error", "-print_format", "json", "-show_format", fp],
                                      capture_output=True, text=True, timeout=20).stdout or "{}").get("format", {})
    except Exception: j = {}
    return j

def _has_audio(fp):
    try:
        return "audio" in subprocess.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_type",
                                          "-of", "csv=p=0", fp], capture_output=True, text=True, timeout=20).stdout
    except Exception: return False

def clip_meta(name):
    """(start, end, camera) of a clip in wall-clock seconds: its .json from the face script, else the file's own time."""
    fp = os.path.join(CLIPS, name); f = _probe(fp)
    dur = float(f.get("duration") or 0) or 20.0
    start, cam = None, ""
    try:
        m = json.load(open(os.path.splitext(fp)[0] + ".json")); start = float(m.get("start")); cam = str(m.get("camera") or "")
    except Exception: pass
    if start is None:
        ct = (f.get("tags") or {}).get("creation_time")
        try:
            import datetime
            start = datetime.datetime.fromisoformat(ct.replace("Z", "+00:00")).timestamp() if ct else None
        except Exception: start = None
    if start is None: start = os.path.getmtime(fp) - dur
    return start, start + dur, cam

def overlap_groups(items):
    """items: [(name, start, end, cam)] → groups of clips whose times overlap (a chain counts), in time order."""
    groups = []
    for it in sorted(items, key=lambda x: x[1]):
        if groups and it[1] < max(x[2] for x in groups[-1]) and len(groups[-1]) < MAX_TILES: groups[-1].append(it)
        else: groups.append([it])
    return groups

def cam_tag(cam, font, fallback=""):
    """The drawtext for a tile: «Cam2 · Front» (the name from «الأجهزة»), top left, over the camera's logo
    (the owner's choice): its date and time are bottom left and must stay readable. Arabic names are shaped right to left (ffmpeg has fribidi)."""
    try: lab = {c.get("name"): (c.get("label") or "").strip() for c in json.load(open(CAM_FILE, encoding="utf-8")).get("cameras") or []}.get(cam, "")
    except (OSError, ValueError, AttributeError): lab = ""
    text = (cam or fallback) + (" · " + lab if lab else "")
    text = re.sub(r"[:'\\%]", " ", text)
    return (f"drawtext=fontfile={font}:text='{text}':text_shaping=1:x=12:y=12:fontsize=24:fontcolor=white:"
            f"box=1:boxcolor=black@0.5:boxborderw=7")

def _cam_key(item):
    """Where a camera sits on a split screen: Cam2 before Cam3 before Cam10, whatever saw the motion first."""
    cam = (item[3] if isinstance(item, tuple) else item) or ""
    return [int(x) if x.isdigit() else x.lower() for x in re.split(r"(\d+)", cam)]

def _one_per_camera(group):
    """A camera is one tile however many clips it made in the event (Dec 13 he saw Cam2 twice on one split screen:
    the 15:24 event had two Cam2 clips). Returns (group, own): per camera (its longest clip, the earliest start, the
    latest end, cam), so its recording is cut for all its clips; own[k] = that longest clip alone, when there is no recording."""
    by, order = {}, []
    for it in group:
        k = it[3] or it[0] or id(it)
        if k not in by: by[k] = []; order.append(k)
        by[k].append(it)
    out, own = [], []
    for k in order:
        xs = by[k]; named = [x for x in xs if x[0]]
        if not named: out.append(xs[0]); own.append(xs[0]); continue
        best = max(named, key=lambda x: x[2] - x[1])
        out.append((best[0], min(x[1] for x in named), max(x[2] for x in named), best[3])); own.append(best)
    return out, own

def _motion_series(path, offset):
    """How much moves in a clip, about twice a second: [(time on the split screen's timeline, score)] (the mean
    difference between frames, small and grey; ffmpeg's signalstats on tblend)."""
    try:
        r = subprocess.run(["nice", "-n", "10", "ffmpeg", "-v", "error", "-i", path, "-an", "-vf",
                            "fps=2,scale=160:-2,format=gray,tblend=all_mode=difference,signalstats,"
                            "metadata=print:key=lavfi.signalstats.YAVG:file=-", "-f", "null", "-"],
                           capture_output=True, text=True, timeout=300)
    except Exception: return []
    out, t = [], None
    for ln in r.stdout.splitlines():
        m = re.search(r"pts_time:([\d.]+)", ln)
        if m: t = float(m[1]); continue
        m = re.search(r"YAVG=([\d.]+)", ln)
        if m and t is not None: out.append((offset + t, float(m[1])))
    return out

def _pick_audio(series, dur, hold=2.0, gain=1.5, quiet=0.6):
    """Whose sound plays when (he said Dec 15: the sound of the camera with the motion, moving with it to the next):
    each second the camera that moves most, kept for `hold` s at least and only taken over by one moving `gain` times
    more; below `quiet` nobody moves and the last one keeps going. series: {i: [(t, score)]}. Returns {i: [(a, b)]}."""
    if not series: return {}
    def at(i, a):
        v = [sc for t, sc in series.get(i) or [] if a <= t < a + 1]
        return sum(v) / len(v) if v else 0.0
    cur, since, spans = None, 0.0, {}
    for k in range(int(dur + 0.999)):
        a = float(k); sc = {i: at(i, a) for i in series}
        best = max(sc, key=sc.get)
        if cur is None: cur, since = (best if sc[best] >= quiet else min(series)), a
        elif best != cur and sc[best] >= quiet and sc[best] > gain * sc[cur] and a - since >= hold: cur, since = best, a
        sp = spans.setdefault(cur, [])
        if sp and abs(sp[-1][1] - a) < 1e-6: sp[-1] = (sp[-1][0], min(dur, a + 1))
        else: sp.append((a, min(dur, a + 1)))
    return spans

def build_mosaic(group):
    """One video for clips that overlap: each in its own tile, placed on one timeline (black before it starts and
    after it ends), with the clock on top. Returns the new clip's name, or None (then they play one by one)."""
    t0, t1 = min(x[1] for x in group), max(x[2] for x in group)
    group, own = _one_per_camera(group)
    full = []
    # every camera's recording is cut at the same time (one after the other took minutes and the TV came on late);
    # a camera that saw nothing gets 60 s at most
    spans = {}
    seen_any = any(g[0] for g in group)   # none: an event that opened the live view and made no clip (cut from memory)
    def cut(k, name, cam): spans[k] = full_span(name, cam, t0, t1, 60 if name is None and seen_any else 150)
    th = [threading.Thread(target=cut, args=(k, g[0], g[3]), daemon=True) for k, g in enumerate(group)]
    for x in th: x.start()
    for x in th: x.join(170)
    for k, (name, s0, e0, cam) in enumerate(group):   # each tile: its camera for the whole time, when the recording has it
        f = spans.get(k)
        if name is None:   # a camera that saw nothing: in the grid too, from its recording, so every camera is on screen
            if f: full.append((f[0], f[1], f[2], cam))
            continue
        full.append((f[0], f[1], f[2], cam) if f and f[1] <= s0 + 1 and f[2] >= e0 - 1 else own[k])
    if len(full) < 2: return None
    group = [(nm, max(s0, t0), min(e0, t1), cam) for nm, s0, e0, cam in full]
    # each camera always in its own place (Dec 16 «مره الاقي cam٢ يمين و مره شمال»): by camera, never by who moved first
    group.sort(key=_cam_key)
    n = len(group); W, H = (640, 360)
    font = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    args, parts = ["ffmpeg", "-y", "-v", "error"], []
    for i, (name, s, e, cam) in enumerate(group):
        args += ["-i", os.path.join(CLIPS, name)]
        parts.append(f"[{i}:v]setpts=PTS-STARTPTS,fps=15,scale={W}:{H}:force_original_aspect_ratio=decrease,"
                     f"pad={W}:{H}:(ow-iw)/2:(oh-ih)/2,setsar=1,"
                     f"tpad=start_mode=add:start_duration={s - t0:.2f}:stop_mode=add:stop_duration={t1 - e:.2f},"
                     f"trim=duration={t1 - t0:.2f},"
                     f"{cam_tag(cam, font, str(i + 1))}[v{i}]")
    # a grid for any number of cameras (up to 8): 2 side by side, 3-4 in 2x2, 5-9 in 3x3/3x2, empty tiles black
    cols = 2 if n <= 4 else 3
    rows = -(-n // cols)
    slots, OW = cols * rows, cols * W
    OH = OW * 9 // 16
    for k in range(n, slots):
        parts.append(f"color=black:s={W}x{H}:r=15:d={t1 - t0:.2f}[v{k}]")
    tiles = "".join(f"[v{i}]" for i in range(slots))
    layout = "|".join(f"{(k % cols) * W}_{(k // cols) * H}" for k in range(slots))
    parts.append(f"{tiles}xstack=inputs={slots}:layout={layout},pad={OW}:{OH}:0:(oh-ih)/2[m]")
    clock = f"%{{pts\\:localtime\\:{int(t0)}\\:%H\\\\\\:%M\\\\\\:%S}}"
    if slots > n:   # the clock sits in the empty tile (no nested quotes in f-strings: the NAS has Python < 3.12)
        k = slots - 1; top = (OH - rows * H) // 2
        pos = f"x={(k % cols) * W + W // 2}-tw/2:y={top + (k // cols) * H + H // 2}-th/2"
    else:
        pos = "x=(w-tw)/2:y=h-th-18"
    parts.append(f"[m]drawtext=fontfile={font}:text='{clock}':{pos}:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.5:boxborderw=8[out]")
    out = "mix-" + uuid.uuid4().hex[:10] + ".mp4"
    # the sound of every clip at its own time, over a silent base (without any audio the TV doesn't report the player
    # as playing, and the round moves on after seconds)
    args += ["-f", "lavfi", "-t", f"{t1 - t0:.2f}", "-i", "anullsrc=r=44100:cl=stereo"]
    # one camera's sound at a time, the one with the motion (Dec 15 he said all of them mixed was «مش واضح خالص»)
    voiced = [i for i, g in enumerate(group) if _has_audio(os.path.join(CLIPS, g[0]))]
    # how loud each camera's sound is (Dec 15 the split screens still measured silent): a track of pure silence is
    # left out, a very quiet microphone gets raised first (loudnorm ignores sound under -70 LUFS)
    lufs = {}
    th = [threading.Thread(target=lambda i=i: lufs.__setitem__(i, _loudness(os.path.join(CLIPS, group[i][0]))), daemon=True) for i in voiced]
    for x in th: x.start()
    for x in th: x.join(120)
    cam_log("tile sound: " + (", ".join(f"{group[i][3]} " + (f"{lufs[i][0]:.0f} LUFS" if lufs.get(i, (None,))[0] is not None else str(lufs.get(i, (None, "?"))[1]))
                                         for i in voiced) or "no camera has a sound track"))
    pre = {i: f"volume={min(40, -30 - v[0]):.0f}dB," for i, v in lufs.items() if v[0] is not None and v[0] < -45}
    voiced = [i for i in voiced if lufs.get(i, (None,))[0] is not None or "silent" not in str(lufs.get(i, (None, ""))[1])]
    ser = {}
    if len(voiced) > 1:
        th = [threading.Thread(target=lambda i=i: ser.__setitem__(i, _motion_series(os.path.join(CLIPS, group[i][0]), group[i][1] - t0)), daemon=True) for i in voiced]
        for x in th: x.start()
        for x in th: x.join(320)
    plan = _pick_audio(ser, t1 - t0) if len(ser) > 1 else {}
    if plan: cam_log("split screen sound: " + ", ".join(f"{group[i][3]} {' '.join(f'{a:.0f}-{b:.0f}' for a, b in sp)}" for i, sp in sorted(plan.items())))
    def run(sound):   # sound=False: the silent base only (Dec 13 07:29 a clip's sound with no channel layout failed the whole split screen)
        aud = [f"[{n}:a]anull[a{n}]"]
        for i, (name, s, e, cam) in enumerate(group):
            if not sound or i not in voiced or (plan and i not in plan): continue
            ms = int((s - t0) * 1000)
            gate = ""
            if plan:   # its sound only while it is the one moving
                on = "+".join(f"between(t,{a:.2f},{b:.2f})" for a, b in plan[i])
                gate = f",volume='min(1,{on})':eval=frame"
            aud.append(f"[{i}:a]aresample=44100,aformat=channel_layouts=stereo,{pre.get(i, '')}{CAM_SOUND},adelay={ms}|{ms}{gate}[a{i}]")
        labels = "".join(x[x.rindex("["):] for x in aud)
        fc = parts + aud + [f"{labels}amix=inputs={len(aud)}:duration=first:normalize=0,alimiter=limit=0.9[aout]"]
        return subprocess.run(args + ["-filter_complex", ";".join(fc), "-map", "[out]", "-map", "[aout]", "-c:a", "aac", "-b:a", "96k", "-c:v", "libx264", "-preset", "veryfast",
             "-crf", "28", "-profile:v", "baseline", "-level", "4.0", "-bf", "0", "-g", "30", "-video_track_timescale", "90000",
             "-pix_fmt", "yuv420p", "-movflags", "+faststart", os.path.join(CLIPS, out)], capture_output=True, text=True, timeout=900)   # the TV didn't play ultrafast/64k mixes (2026-12-09); High-profile ones showed black (Dec 12): baseline like the cameras
    try:
        r = run(True)
        if r.returncode != 0 and re.search(r"aresample|aformat|adelay|amix|channel", r.stderr):
            cam_log("mosaic: a clip's sound failed (" + r.stderr.strip().splitlines()[0][-120:] + "), made again without the clips' sound")
            r = run(False)
        if r.returncode == 0:
            cam_log(f"mosaic of {n} clips ({int(t1 - t0)} s): {out}"); _h264_done(out)   # made baseline already
            try:   # for the app's list of events: when, and which cameras saw it
                with open(os.path.join(CLIPS, out[:-4] + ".json"), "w") as f:
                    json.dump({"start": t0, "end": t1, "cameras": sorted({g[3] for g in group if g[0] or not seen_any}), "clips": sorted(g[0] for g in group if g[0])}, f)
                if time.time() - t1 > 600: os.utime(os.path.join(CLIPS, out), (t1, t1))   # made later (backfill): it belongs to its own time
            except OSError: pass
            return out
        cam_log("mosaic failed: " + r.stderr[-300:])
    except Exception as e:
        cam_log(f"mosaic failed: {e}")
    try: os.remove(os.path.join(CLIPS, out))   # a half-written one showed in «الكليبات» as 0 s and broke its copy (Dec 13 07:31)
    except OSError: pass
    return None

CAM_CODES = "/data/cam_codes.json"   # {"Cam2": "<verification code>"}: on the NAS only (0600), never logged or committed

def _cam_codes():
    try: return json.load(open(CAM_CODES))
    except (OSError, ValueError): return {}

def _cam_code_save(n, code):
    """He types each camera's code in the app (Dec 15: the direct relay needs it and Surveillance Center hides it).
    A new code runs the direct relay job again."""
    c = _cam_codes()
    if c.get(n) == code: return
    c[n] = code
    fd = os.open(CAM_CODES + ".tmp", os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f: json.dump(c, f)
    os.replace(CAM_CODES + ".tmp", CAM_CODES)
    try: os.remove(DIRECT_DONE)
    except OSError: pass
    cam_log(f"camera code: {n} saved (the direct relay is tried again)")

DIRECT_DONE = "/data/cam_direct.done"   # the relay takes each camera straight from it (Dec 15, «مع بعض بالثانيه»)

def direct_relay_setup():
    """Once (he asked Dec 15: the two cameras live on the TV were 9 s apart and ~30 s behind; «عايزهم مع بعض بالثانيه»).
    cam-live fed each camera from its recording being written (feed.py), each with its own delay, video only. Now the
    NAS's Claude points it straight at the cameras (their logins stay on the NAS), with their sound; the recording feed
    stays as the fallback."""
    open(DIRECT_DONE, "w").write("started " + time.strftime("%F %T"))
    result, sid = run_claude(
        "مهمة طلبها صاحب البيت: البث الحي للكاميرات على التلفزيون فيه فرق ~10 ثواني بين Cam2 وCam3 ومتأخر ~30 ثانية، ومن غير صوت. "
        "هو عايز الكاميرات مع بعض بالثانية. السبب: الـ relay بتاع cam-live (mediamtx في /volume1/docker/cam-live) بياخد كل كاميرا "
        "من التسجيل اللي بيتكتب (feed.py، ‎-map 0:v:0) مش من الكاميرا نفسها. "
        f"اقرا {CAM_NOTES} و/volume1/docker/cam-live كله. المطلوب: rtsp://127.0.0.1:8554/cam2 و/cam3 ياخدوا من الكاميرا نفسها على "
        "الشبكة على طول (rtsp over tcp، الصورة والصوت)، وfeed.py يفضل احتياطي باسم تاني (cam2rec / cam3rec) مش ممسوح. "
        f"كود التحقق بتاع كل كاميرا (EZVIZ: اسم المستخدم admin والباسورد هو الكود) صاحب البيت كتبه في {CAM_CODES} لو موجود؛ "
        "المفاتيح في الملف ممكن تبقى اسم الكاميرا (Cam2) أو رقمها المسلسل، وممكن الكود يكون متسجل تحت الكاميرا الغلط: جرّب كل كود على كل كاميرا لحد ما واحد يشتغل. "
        "عنوان كل كاميرا على الشبكة من إعدادات Surveillance Center أو cameras.json، والكود لو مش في الملف ده دوّر عليه على الـ NAS. "
        "قواعد صارمة: الباسوردات وأكواد التحقق متتكتبش أبدا في أي مخرج أو لوج أو ملف ملاحظات أو git، بس في إعدادات cam-live على الـ NAS. "
        "ماتغيرش إعدادات Surveillance Center ولا التسجيل (All-day على Volume 1 يفضل زي ما هو). ماتلمسش كاميرا hasky ولا القناة ولا الراوتر. "
        "اعمل نسخة احتياطية من كل ملف قبل ما تغيّره. "
        "اتأكد بعدها: ffprobe على rtsp://127.0.0.1:8554/cam2 و/cam3 يطلع h264 وصوت؛ وفريم من كل واحدة الساعة المطبوعة عليها "
        "تبقى قريبة من الساعة دلوقتي (أقل من 3 ثواني) والاتنين مع بعض في حدود ثانية. "
        "لو كاميرا مش بتقبل اتصال تاني (Surveillance شايلها) أو مالقيتش بياناتها، رجّع الكاميرا دي للـ feed القديم من النسخة الاحتياطية وقول ليه بالظبط. "
        f"ضيف اللي عملته في {CAM_NOTES} (من غير أي باسورد). "
        "في الآخر قول في جملتين: الكاميرات بقت مباشرة ولا لأ، والفرق بينهم والتأخير بقى كام ثانية.",
        mode="command")
    open(DIRECT_DONE, "w").write(time.strftime("%F %T"))
    cam_log("direct relay: " + result[:400]); diag("direct relay: " + result[:600])
    report(result, sid, "الكاميرات")

RANGE_SCRIPT = "/data/cam_range.sh"   # `cam_range.sh <camera> <start epoch> <end epoch> <out.mp4>`: that camera's recording for that time
RANGE_DONE = "/data/cam_range2.done"   # (2: again after All-day recording was turned on)

def range_setup():
    """Once: so every tile of a split screen shows its camera for the whole event (no black tile while another camera
    is still on), cut each camera's own recording for the full time span instead of using only its short clip."""
    result, sid = run_claude(
        "مهمة طلبها صاحب البيت: لما كذا كاميرا تلقط حدث ورا بعض، بتتعرض مع بعض في شاشة مقسومة بساعة واحدة. "
        "المشكلة إن كليب كل كاميرا قصير، فمربعها بيبقى أسود لحد ما حدثها ييجي وبعد ما يخلص. هو عايز عينه على كل الكاميرات طول الوقت. "
        f"اقرا {CAM_NOTES} و{FACE_SCRIPT}. اكتب {RANGE_SCRIPT}: سكربت sh يتشغّل من الحاوية دي: "
        "`sh /data/cam_range.sh <اسم الكاميرا> <بداية epoch> <نهاية epoch> <ملف الخرج mp4>` "
        "يطلّع تسجيل الكاميرا دي للفترة دي بالظبط من تسجيلات Surveillance Center (التسجيل المستمر، أو كذا ملف ورا بعض يتلزقوا ويتقصوا بـ ffmpeg). "
        "اسم الكاميرا بنفس الاسم اللي بيتكتب في «camera» في ملفات الـ json جنب الكليبات. "
        "لو جزء من الفترة مش متسجل، طلّع الموجود بس، وأول فريم لازم يبقى عند البداية المطلوبة بالظبط (لو التسجيل بيبدأ بعدها اطبع على stdout سطر «offset <ثواني>»). "
        "لو مفيش تسجيل خالص اخرج بـ exit غير 0. لازم يخلص في أقل من دقيقتين لفترة 5 دقايق. "
        "لو Surveillance Center مش بيسجّل على طول (بيسجّل الأحداث بس)، قول كده، وقول هو يفعّل التسجيل المستمر منين بالظبط. "
        "جرّبه على كاميرتين لفترة النهارده واتأكد إن الوقت مظبوط (قارن الساعة اللي على الفيديو). "
        "بعدين جرّب الشاشة المقسومة: هات أحدث كليبين أو أكتر من كاميرات مختلفة حصلوا ورا بعض في نفس الدقايق "
        "وشغّلهم بـ `python3 /app/face_test.py <كليب1> <كليب2> ...`: المفروض كل مربع يبقى فيه فيديو من أول العرض لآخره. "
        f"ضيف اللي عملته في {CAM_NOTES}. في الآخر قول في جملتين: المربعات بقت مليانة طول الوقت ولا لأ، والتجربة اشتغلت ولا حصل إيه.",
        mode="command")
    open(RANGE_DONE, "w").write(time.strftime("%F %T"))
    cam_log("range setup: " + result[:300])
    report(result, sid, "الكاميرات")

LABELS_DONE = "/data/cam_labels.done"
HOSTS_FILE = "/data/hosts.json"   # «الأجهزة»: router, Mac, Dynabook {"mac": {"name": "الماك", "ip": "...", "hw": "aa:bb:.."}, ...}

def hosts_setup():
    result, sid = run_claude(
        "مهمة طلبها صاحب البيت: صفحة «الأجهزة» في الموبايل هيبقى فيها الراوتر والماك (T-Air) والداينابوك (Dynabook)، "
        "ولما يدوس على واحد منهم يختار يعمل فيه إيه. اقرا devices.md وnotes.md (طرق الدخول على كل جهاز). "
        f"اكتب {HOSTS_FILE} بالشكل ده: " + '{"router": {"name": "الراوتر", "ip": "..."}, "mac": {"name": "الماك", "ip": "...", "hw": "<MAC address>"}, '
        '"dynabook": {"name": "الداينابوك", "ip": "...", "hw": "<MAC address>"}} '
        "(الـ IP والـ MAC من جدول الراوتر أو اللي متسجّل؛ لو الجهاز بياخد IP متغيّر اكتب آخر واحد). "
        "وبعدين اتأكد إزاي تعمل لكل جهاز الحاجات دي واكتبها في devices.md تحت عنوان «أوامر صفحة الأجهزة»، من غير باسوردات: "
        "الراوتر: ريستارت، مين متوصل، سرعة النت. الماك والداينابوك: تصحيه (Wake-on-LAN بالـ MAC)، تقفل الشاشة، تنيّمه، ريستارت، تقفله، حالته. "
        "جرّب بس الحاجات اللي مش بتقطع حاجة (حالته، مين متوصل)؛ ماتعملش ريستارت ولا تقفل ولا تنيّم أي جهاز دلوقتي. "
        "في الآخر قول في جملتين: الأجهزة التلاتة اتلاقت ولا لأ، وإيه اللي مش هينفع يتعمل لكل واحد ولازم منه إيه.", mode="command")
    open(HOSTS_FILE + ".done", "w").write(time.strftime("%F %T"))
    cam_log("hosts setup: " + result[:300])
    report(result, sid, "الأجهزة")

def _hosts_online():
    """{"mac": {"name": .., "on": bool}, ...}: one quick ping each, all at once (the page must not wait)."""
    try: hs = json.load(open(HOSTS_FILE, encoding="utf-8"))
    except (OSError, ValueError): return {}
    out = {}
    def one(k, h):
        ok = bool(h.get("ip")) and subprocess.run(["ping", "-c", "1", "-W", "1", h["ip"]], capture_output=True).returncode == 0
        out[k] = {"name": h.get("name") or k, "on": ok}
    th = [threading.Thread(target=one, args=(k, h), daemon=True) for k, h in hs.items() if isinstance(h, dict)]
    for x in th: x.start()
    for x in th: x.join(2.5)
    return dict(out)

def _wol(hw, ip=""):
    """Wake-on-LAN: the magic packet to the house's broadcast from here, and from the router itself (it sits on the
    LAN bridge, so it reaches a PC asleep on the Wi-Fi / cable whatever the NAS's container network is)."""
    mac = re.sub(r"[^0-9a-fA-F]", "", hw or "")
    if len(mac) != 12: return False
    pkt = b"\xff" * 6 + bytes.fromhex(mac) * 16
    sent = False
    for dst in {"255.255.255.255", (ip.rsplit(".", 1)[0] + ".255") if ip.count(".") == 3 else "255.255.255.255"}:
        try:
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.setsockopt(socket.SOL_SOCKET, socket.SO_BROADCAST, 1)
            for port in (9, 7): s.sendto(pkt, (dst, port))
            s.close(); sent = True
        except OSError: pass
    hwc = ":".join(mac[i:i + 2] for i in range(0, 12, 2)).lower()
    try:
        r = subprocess.run(["ssh", "router", f"ether-wake -i br0 {hwc} 2>&1 || ether-wake -b -i br0 {hwc} 2>&1"], capture_output=True, text=True, timeout=20)
        sent = sent or r.returncode == 0
    except Exception: pass
    return sent

def _ping(ip, n=1):
    return bool(ip) and subprocess.run(["ping", "-c", str(n), "-W", "1", ip], capture_output=True).returncode == 0

def host_do(k, what):
    """The router / PC menu straight from the NAS, no Claude in between (he said Dec 16: everything on-prem, so it
    keeps working with the Claude subscription gone or no internet). Returns the words for him, or None = not here
    (the app sends that one as a written request)."""
    try: hs = json.load(open(HOSTS_FILE, encoding="utf-8"))
    except (OSError, ValueError): hs = {}
    h = hs.get(k) if isinstance(hs.get(k), dict) else {}
    name, ip = h.get("name") or k, h.get("ip") or ""
    if k == "router":
        if what == "status":
            out = _sh(["ssh", "router", "cut -d' ' -f1 /proc/uptime; cut -d' ' -f1-3 /proc/loadavg; free | awk '/Mem/{print $2, $3}'; "
                       "nvram get vpn_client1_state; grep -c 0x2 /proc/net/arp"], 30)
            f = out.splitlines()
            if out.startswith("FAIL") or len(f) < 5: return "الراوتر مش بيرد على الـ NAS دلوقتي"
            try:
                up = int(float(f[0])); upw = f"{up // 86400} يوم و{up % 86400 // 3600} ساعة" if up >= 86400 else f"{up // 3600} ساعة و{up % 3600 // 60} دقيقة"
                tot, used = (int(x) for x in f[2].split()[:2]); mem = round(100 * used / max(tot, 1))
            except ValueError: return "الراوتر رد بحاجة مش مفهومة: " + out[:120]
            nq = _netq_info() or {}
            line = ("النت قاطع" if nq.get("down") else f"النت شغال{(' · ping ' + str(nq['ping']) + ' ms') if nq.get('ping') is not None else ''}")
            vpn = {"2": "الـ VPN شغال", "1": "الـ VPN بيتوصل"}.get(f[3].strip(), "الـ VPN مش متوصل")
            return f"شغال من {upw} · {line} · {vpn} · الذاكرة {mem}٪ · الحمل {f[1].split()[0]} · {f[4].strip()} جهاز متوصل"
        if what == "reboot":
            diag("router reboot from the app"); house_event("router", "عملت ريستارت للراوتر (من الأبلكيشن)")
            threading.Thread(target=lambda: subprocess.run(["ssh", "router", "sleep 3; reboot"], capture_output=True, timeout=30), daemon=True).start()
            return "الراوتر بيعمل ريستارت دلوقتي، النت هيقطع ويرجع في حوالي ٣ دقايق"
        return None
    if not h: return None
    if what == "status":
        return f"{name} على الشبكة ({ip})" if _ping(ip, 2) else f"{name} مش على الشبكة (نايم أو مقفول)"
    if what == "wake":
        if _ping(ip): return f"{name} صاحي أصلاً"
        if not h.get("hw"): return f"مش عارف الـ MAC بتاع {name}، مقدرش أصحّيه"
        if not _wol(h["hw"], ip): return f"مقدرتش أبعت إشارة التصحية لـ{name}"
        for _ in range(12):
            time.sleep(5)
            if _ping(ip): house_event("pc", f"صحّيت {name}"); return f"{name} صحي ✓"
        return f"بعت إشارة التصحية لـ{name} بس لسه مارَدّش (ممكن Wake-on-LAN مقفول عنده)"
    return None

def labels_setup():
    """Once: a short Arabic name for each camera from what it shows (the owner sees «Cam2 · البوابة» in the app)."""
    result, sid = run_claude(
        f"صاحب البيت عايز يشوف جنب رقم كل كاميرا اسمها في التطبيق (زي «Cam2 · البوابة»). اقرا {CAM_NOTES} و{CAM_FILE}، "
        "ولو مش معروف كل كاميرا بتصوّر إيه، خد فريم من كليب حديث لكل واحدة (ffmpeg) وبص عليه. "
        f"ضيف لكل كاميرا في {CAM_FILE} حقل \"label\": اسم قصير بالعربي المصري (كلمة أو اتنين، زي «البوابة» أو «العربية» أو «الجنينة») "
        "من غير ما تغيّر أي حاجة تانية في الملف، واتأكد إنه لسه JSON سليم. اكتب الأسماء في " + CAM_NOTES + ". "
        "في الآخر قول في جملة: كل كاميرا اسمها إيه.", mode="command")
    open(LABELS_DONE, "w").write(time.strftime("%F %T"))
    cam_log("camera labels: " + result[:300])

# ---- the cameras' last minutes in memory (he asked Dec 13): the split screen shows every camera at the event's time
# even when the NAS records only on motion (so its disk rests: he hears it ticking all day). Each camera's stream is
# copied as it comes (no re-encoding) into 10 s pieces in RAM (/ring, a tmpfs: never the disk), the last RING_SEC kept.
RING_DIR = "/ring"
RING_SEC = int(os.environ.get("RING_MINUTES", "10")) * 60
RING_MAX_MB = int(os.environ.get("RING_MAX_MB", "600"))
RING = {"p": {}, "rate": {}, "why": "", "since": {}}   # since: when each camera's copy (re)started

def _ring_ok():
    """Only on a RAM disk: never wear the disks with a non-stop copy of every camera."""
    try: return any(l.split()[1] == RING_DIR and l.split()[2] == "tmpfs" for l in open("/proc/mounts"))
    except (OSError, IndexError): return False

RING_LAG = {}   # cam -> seconds its pieces arrive after the camera filmed them (measured by `ring_lag_measure`)
RING_LAG_FILE = "/data/ring_lag.json"

def _ring_segs(cam, raw=False):
    """[(start epoch, path)] of a camera's pieces, oldest first. The start is when the camera filmed it: a piece is
    named when it arrives, and the relay reads the recording being written (~30-45 s behind), so the measured lag is
    taken off (Dec 15 he saw the split screen's clock 35 s ahead of the time the cameras print). raw = arrival time."""
    d = os.path.join(RING_DIR, re.sub(r"[^A-Za-z0-9]", "", cam))
    lag = 0 if raw else RING_LAG.get(cam, 0)
    try: return sorted((int(f[:-3]) - lag, os.path.join(d, f)) for f in os.listdir(d) if f.endswith(".ts") and f[:-3].isdigit())
    except OSError: return []

def _osd_frames(src, ss, dur, fps, band=(312, 48)):
    """Grey 640-wide strips of a band of the picture (640x360; the cameras print their date and time at the bottom),
    `fps` a second."""
    y, h = band
    r = subprocess.run(["nice", "-n", "10", "ffmpeg", "-v", "error"] + (["-f", "concat", "-safe", "0"] if src.endswith(".txt") else []) +
                       ["-ss", f"{ss:.2f}", "-i", src, "-t", f"{dur:.2f}", "-vf", f"fps={fps},scale=640:360,crop=640:{h}:0:{y},format=gray",
                        "-f", "rawvideo", "-"], capture_output=True, timeout=240)
    b, n = r.stdout, 640 * h
    return [b[i:i + n] for i in range(0, len(b) - n + 1, n)]

def _osd_diff(a, b):
    """How many places differ in what is printed white (the date and time) between two strips."""
    return sum((x > 160) != (y > 160) for x, y in zip(a[::2], b[::2]))

LAG_WHY = {}   # cam -> why the last measurement gave nothing (for the log)

def ring_lag_measure(cam, now=None):
    """How far the camera's memory runs behind what it filmed: one second of its recording (the NAS's own time) is
    found in the memory by the date and time the camera prints (each second's digits differ; the bottom band, else the
    top one), and the memory's time for it minus the recording's is the lag. None when it can't tell (`LAG_WHY`)."""
    LAG_WHY[cam] = ""
    if not os.path.exists(RANGE_SCRIPT): LAG_WHY[cam] = "no range script"; return None
    if not _ring_segs(cam, raw=True): LAG_WHY[cam] = "nothing in memory"; return None
    now = now or time.time(); T = int(now - 330)
    fp = os.path.join(CLIPS, f"lag-{re.sub(r'[^A-Za-z0-9]', '', cam)}.mp4"); lst = fp + ".txt"
    try:
        r = subprocess.run(["sh", RANGE_SCRIPT, cam, str(T), str(T + 66), fp], capture_output=True, text=True, timeout=150)
        if r.returncode or not os.path.exists(fp): LAG_WHY[cam] = f"recording cut failed ({r.returncode}: {(r.stderr or r.stdout)[-120:]})"; return None
        m = re.search(r"offset\s+([\d.]+)", r.stdout or ""); off = float(m.group(1)) if m else 0.0
        t_rec = T + off   # the recording's time of its first frame
        segs = [x for x in _ring_segs(cam, raw=True) if t_rec - 15 <= x[0] <= t_rec + 200]
        if len(segs) < 6: LAG_WHY[cam] = f"memory holds {len(segs)} pieces after the recording's minute"; return None
        with open(lst, "w") as fh: fh.write("".join(f"file '{f}'\n" for _, f in segs))
        said = []
        for band in ((312, 48), (0, 48)):
            rec = _osd_frames(fp, 0, 66, 2, band)   # the recording, two frames a second
            fr = _osd_frames(lst, 0, segs[-1][0] - segs[0][0] + 10, 4, band)   # the memory, four a second
            if len(rec) < 100 or len(fr) < 200: said.append(f"{band[0]}: frames {len(rec)}/{len(fr)}"); continue
            lags = []
            for o in (2, 30, 56):   # three seconds a while apart: each is found alone, and they must agree
                ref = rec[2 * o:2 * o + 10]   # 5 printed seconds in a row
                d = [_osd_diff(ref[0], x) for x in fr[:len(fr) - 2 * len(ref)]]
                cand = sorted(range(len(d)), key=d.__getitem__)[:40]   # the likeliest places, then the run of seconds
                score = {k: sum(_osd_diff(x, fr[k + 2 * i]) for i, x in enumerate(ref)) for k in cand}
                best = min(score, key=score.get)
                lags.append(round(segs[0][0] + best / 4 - (t_rec + o), 2))
            if max(lags) - min(lags) <= 1.0: return round(sorted(lags)[1], 1)
            said.append(f"{band[0]}: {lags}")   # they don't agree: the band isn't the printed time
        LAG_WHY[cam] = "; ".join(said); return None
    except Exception as e:
        LAG_WHY[cam] = str(e)[:150]; return None
    finally:
        for x in (fp, lst):
            try: os.remove(x)
            except OSError: pass

def ring_lag_loop():
    """Measures each camera's memory lag 5 min after start, after its copy restarts, and every 3 hours; the last three
    agreeing measurements are kept (`RING_LAG`, `/data/ring_lag.json`: a few bytes a few times a day)."""
    try: RING_LAG.update({k: float(v) for k, v in json.load(open(RING_LAG_FILE)).get("lag", {}).items()})
    except (OSError, ValueError, AttributeError): pass
    seen, last, hist, fails = {}, {}, {}, {}
    time.sleep(300)
    while True:
        try:
            for cam in list(RING["p"]):
                p = RING["p"].get(cam); started = getattr(p, "_t0", 0)
                if time.time() - last.get(cam, 0) < 3 * 3600 and seen.get(cam) == started: continue
                if time.time() - started < 240: continue   # a fresh copy: let it settle
                lag = ring_lag_measure(cam)
                seen[cam], last[cam] = started, time.time()
                if lag is None or not -5 <= lag <= 150:
                    why = f"couldn't measure how far {cam} runs behind ({lag}): {LAG_WHY.get(cam, '')}"
                    # again in 10 min, then 20, 40, ... up to the 3 h: Dec 22 Cam2 failed every 10 min all night, each try
                    # reading a minute of its recording off the HDDs (they never rested) and filling -diag
                    n = fails[cam] = fails.get(cam, 0) + 1
                    cam_log("camera memory: " + why + f" (try {n}, again in {min(10 * 2 ** (n - 1), 180)} min)")
                    last[cam] -= 3 * 3600 - min(600 * 2 ** (n - 1), 3 * 3600); continue
                fails[cam] = 0
                h = (hist.get(cam, []) + [lag])[-3:]; hist[cam] = h
                new = sorted(h)[len(h) // 2] if max(h) - min(h) < 6 else lag
                old = RING_LAG.get(cam); RING_LAG[cam] = new if new >= 1 else 0
                cam_log(f"camera memory: {cam} runs {lag} s behind what it filmed (using {RING_LAG[cam]} s)")
                if old is None or abs((old or 0) - RING_LAG[cam]) >= 1:
                    diag(f"camera memory lag {cam}: {RING_LAG[cam]} s (was {old})")
                    try:
                        with open(RING_LAG_FILE, "w") as f: json.dump({"lag": RING_LAG, "at": time.strftime("%F %T")}, f)
                    except OSError: pass
        except Exception as e: cam_log(f"camera memory: lag: {e}")
        time.sleep(120)

TDARR = "http://127.0.0.1:8266/api/v2/"
TDARR_AT = (19, 0)   # he asked Dec 13: Tdarr and Plex work once a day, 19:00-22:00 (their own schedules), so the HDDs rest
TDARR_FILE = "/data/tdarr_scan.json"

def _tdarr(path, data):
    r = urllib.request.Request(TDARR + path, json.dumps({"data": data}).encode(), {"Content-Type": "application/json"})
    return urllib.request.urlopen(r, timeout=20).read().decode()

def tdarr_scan_once(now=None):
    """Tdarr's folder watching polled the whole TV library every 30 s (the HDDs ticked all day): it is off, and its
    libraries are asked to find new files once a day at TDARR_AT (they process 19-22 by their own schedule). True = asked."""
    lt = time.localtime(now or time.time()); day = time.strftime("%F", lt)
    if (lt.tm_hour, lt.tm_min) < TDARR_AT or lt.tm_hour >= 22: return False
    try: done = json.load(open(TDARR_FILE)).get("day")
    except (OSError, ValueError, AttributeError): done = None
    if done == day: return False
    try:
        libs = json.loads(_tdarr("cruddb", {"collection": "LibrarySettingsJSONDB", "mode": "getAll"}))
        for l in libs:
            _tdarr("scan-files", {"scanConfig": {"dbID": l["_id"], "arrayOrPath": l.get("folder") or "", "mode": "scanFindNew"}})
        json.dump({"day": day, "libs": len(libs)}, open(TDARR_FILE, "w"))
        cam_log(f"Tdarr: looked for new files in {len(libs)} libraries (it works 19-22)")
        return True
    except Exception as e:
        print("tdarr scan:", e, flush=True); return False

# He asked Dec 13 for whasync / Tdarr / Themerr, then Dec 14: every container that does a job works together 19-22, not all
# day: Tdarr, Themerr, Posterizarr, Kopia, Kometa, ImageMaid, Plex Auto Languages. whasync stays up all day (its own job
# runs once a day, `whasync_once`); UGREEN Link is UGOS's own app, never touched.
QUIET = ("tdarr", "themerr", "posterizarr", "kopia", "kometa", "imagemaid", "plex-auto-languages")
QUIET_NAMES = "Tdarr, Themerr, Posterizarr, Kopia, Kometa, ImageMaid, Plex Auto Languages"
QUIET_HOURS = (19, 22)
QUIET_ON_DEMAND = 3 * 3600   # one he started himself outside the hours is stopped after this
QUIET_FILE = "/data/quiet.json"
MANUAL_OFF = "/volume1/docker/portal/state/manual-off"   # the portal's «turned off on purpose»: the NAS watchdog leaves these

def _quiet_sh(cmd):
    return subprocess.run(["ssh", "-o", "ConnectTimeout=10", "-o", "BatchMode=yes", "nas", cmd], capture_output=True, text=True, timeout=180).stdout

def _quiet_running(sh=_quiet_sh):
    """The running containers, or None when the NAS couldn't be asked (claude-home itself is always running, so an empty
    answer is a failed ssh: Dec 14 22:00 it read as «all stopped» while they all ran on)."""
    try: names = set((sh("docker ps --format '{{.Names}}'") or "").split())
    except Exception: return None
    return names or None

def _quiet_manual_off(sh=_quiet_sh):
    try: return set((sh(f"cat {MANUAL_OFF} 2>/dev/null; echo .") or "").split()) - {"."}
    except Exception: return None

def _quiet_set(c, on, sh=_quiet_sh):
    """Like the portal's own switch: start = out of manual-off + docker start; stop = docker stop + into manual-off."""
    if on: sh(f"sed -i '/^{c}$/d' {MANUAL_OFF}; docker start {c}")
    else: sh(f"docker stop -t 60 {c}; grep -qx {c} {MANUAL_OFF} || echo {c} >> {MANUAL_OFF}")

def quiet_tick(now=None, sh=_quiet_sh):
    """Once a minute: the QUIET containers run 19:00-22:00 together (Tdarr finds new files at 19:00), are stopped after; one he starts from the portal outside the hours runs QUIET_ON_DEMAND, then stops.
    Returns what it did, for the tests."""
    now = now or time.time(); lt = time.localtime(now); today = time.strftime("%F", lt)
    try: st = json.load(open(QUIET_FILE))
    except (OSError, ValueError): st = {}
    did = []
    if st.get("set") != list(QUIET):   # the list changed (Dec 14): put every one where its hours say, now
        st.pop("started", None); st.pop("stopped", None); st["set"] = list(QUIET)
    if QUIET_HOURS[0] <= lt.tm_hour < QUIET_HOURS[1]:
        if st.get("started") != today:
            for c in QUIET: _quiet_set(c, True, sh); did.append(("start", c))
            st.update(started=today, od={})
            cam_log(f"{QUIET_NAMES} on for their hours (19-22)")
    else:
        period = today if lt.tm_hour >= QUIET_HOURS[1] else time.strftime("%F", time.localtime(now - 86400))
        if st.get("stopped") != period:
            for c in QUIET: _quiet_set(c, False, sh); did.append(("stop", c))
            st.update(stopped=period, od={}); st.pop("confirmed", None); st.pop("retries", None)
            cam_log(f"{QUIET_NAMES} off till 19:00 (the disks rest; the portal starts one when he wants)")
        elif st.get("confirmed") != period:
            # the stop is done only when they are seen down and in manual-off (Dec 14 22:00 the NAS didn't answer: they all
            # ran on, nothing went into manual-off, the portal's watchdog kept them, and at 00:16 they read as «he started them»)
            up, off = _quiet_running(sh), _quiet_manual_off(sh)
            if up is not None and off is not None:
                left = [c for c in QUIET if c in up or c not in off]
                if not left:
                    st["confirmed"] = period; did.append(("confirmed", ""))
                else:
                    for c in left: _quiet_set(c, False, sh); did.append(("stop", c))
                    st["retries"] = st.get("retries", 0) + 1
                    if st["retries"] in (1, 10): cam_log(f"the 22:00 stop hadn't taken for {', '.join(left)}: stopped them again")
        else:
            up = _quiet_running(sh); od = st.setdefault("od", {}); off = None
            for c in QUIET:
                if not up or c not in up: od.pop(c, None); continue
                if c not in od:
                    if off is None: off = _quiet_manual_off(sh) or set()
                    if c in off:   # still marked off: not his portal switch (it takes it out of manual-off): back off now
                        _quiet_set(c, False, sh); did.append(("stop", c))
                        cam_log(f"{c}: up outside its hours but not started by him (still in manual-off): off again"); continue
                    # Dec 13 whasync was up at 23:09 after the 22:02 stop: say it, with who started it when
                    cam_log(f"{c}: he started it outside its hours (since {(sh(chr(34).join(['docker inspect -f ', '{{.State.StartedAt}}', ' ' + c])) or '?').strip()[:19]}): off again in {QUIET_ON_DEMAND // 3600} h")
                first = od.setdefault(c, now)
                if now - first >= QUIET_ON_DEMAND:
                    _quiet_set(c, False, sh); od.pop(c, None); did.append(("stop", c))
                    cam_log(f"{c}: he started it {int((now - first) // 3600)} h ago: off again till 19:00")
    with open(QUIET_FILE, "w") as f: json.dump(st, f)
    return did

WHASYNC_UP_DONE = "/data/whasync_up_1214"
WHASYNC_PROBE = r"""c=whasync; echo "== image / command"; docker inspect -f '{{.Config.Image}} | entry {{json .Config.Entrypoint}} cmd {{json .Config.Cmd}} | restart {{.HostConfig.RestartPolicy.Name}}' $c
echo "== env"; docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' $c
echo "== mounts"; docker inspect -f '{{range .Mounts}}{{.Source}} -> {{.Destination}}{{println}}{{end}}' $c
echo "== schedule words in its config"; for m in $(docker inspect -f '{{range .Mounts}}{{.Source}} {{end}}' $c); do [ -d "$m" ] && grep -rniE 'cron|schedul|interval|every|sync_(at|time|hour)|period' "$m" --include='*.json' --include='*.y*ml' --include='*.env' --include='*.conf' --include='*.ini' --include='*.toml' --include='*.txt' 2>/dev/null | head -20; done
echo "== inside"; docker exec $c sh -c 'ls /app 2>/dev/null | head -30; crontab -l 2>/dev/null; ls /etc/cron* 2>/dev/null' 2>&1 | head -40
echo "== when its job runs (headless.js)"; docker exec $c sh -c 'f=/app/server/build/server/src/headless.js; grep -nE "setInterval|setTimeout|cron|schedul|EVERY|_HOUR|_AT\b|lastRun|last_run|runSync\(|doRun\(|process\.env\.[A-Z_]+" $f | cut -c1-180 | head -60' 2>&1
echo "== its state files"; docker exec $c sh -c 'ls -la /data 2>/dev/null | head -30; for f in /data/*.json; do case "$f" in *state*|*last*|*run*|*settings*|*config*) echo "-- $f"; head -c 600 "$f"; echo;; esac; done' 2>&1 | cut -c1-200
echo "== started"; docker inspect -f 'restarts {{.RestartCount}} since {{.State.StartedAt}}' $c
echo "== runs (2 days)"; docker logs --since 48h -t $c 2>&1 | grep -vE '^\S+ +at ' | grep -iE 'sync|run|google|contact|fail|error|exit|qr|ready' | cut -c1-160 | tail -45
echo "== run code"; docker exec $c sh -c 'f=/app/server/build/server/src/headless.js; sed -n "486,500p;640,720p" $f' 2>&1 | cut -c1-170
echo "== log"; docker logs --tail 12 $c 2>&1 | cut -c1-200"""

def whasync_once():
    """Dec 14 he said whasync stays up all the time, its job once a day: out of the quiet list and back up (once), and
    what decides how often its job runs, read for the next step (house action `whasync`)."""
    if not os.path.exists(WHASYNC_UP_DONE):
        _quiet_set("whasync", True)
        if "whasync" in _quiet_running():
            open(WHASYNC_UP_DONE, "w").write(time.strftime("%F %T")); cam_log("whasync: up all day again (he asked Dec 14)")
    try: out = subprocess.run(["ssh", "-o", "BatchMode=yes", "nas", WHASYNC_PROBE], capture_output=True, text=True,
                              errors="replace", timeout=120).stdout
    except Exception as e: out = f"FAIL {e}"
    out = _mask(out)
    with open("/data/whasync_probe.txt", "w") as f: f.write(out)
    return out

# Dec 16 «ليه الناس ساحب من … جوجل»: whasync's sync failed every 4 min from Dec 15 13:04 (WhatsApp Web's getContacts
# timed out in its Chromium) and its own code retries every minute until a run of the day succeeds, each try listing all
# the Google contacts again (~88 MB a day on www.googleapis.com, and Chromium busy all day). Every 10 min: 3+ failures in
# 30 min and no run done = restart it (a fresh Chromium), at most 2 a day an hour apart; still failing = stopped till
# 03:20 (its run is 01:30 UTC, it runs as it starts) and a problem for the NAS's Claude; a run done = the problem goes.
WHASYNC_GUARD = "/data/whasync_guard.json"

def whasync_guard(now=None, sh=_quiet_sh):
    now = now or time.time(); today = time.strftime("%F", time.localtime(now))
    try: g = json.load(open(WHASYNC_GUARD))
    except (OSError, ValueError): g = {}
    if g.get("day") != today: g.update(day=today, restarts=0)
    did = ""
    if g.get("until"):
        if now >= g["until"]:
            _quiet_set("whasync", True, sh); g.pop("until"); g["restarts"] = 0; did = "start"
            diag("whasync: started again for its daily run")
    else:
        try: out = sh("docker logs --since 30m whasync 2>&1 | grep -cE 'Sync failed' ; docker logs --since 30m whasync 2>&1 | grep -cE 'Run done'") or ""
        except Exception: out = ""
        n = [int(x) for x in out.split() if x.isdigit()]
        if len(n) == 2:
            fails, done = n
            if done:
                if g.get("failing"): problem_ok("whasync", how="whasync's run finished after its restart (a fresh Chromium)", by="self"); diag("whasync: its run went through")
                g.pop("failing", None)
            elif fails >= 3:
                g["failing"] = True
                if g.get("restarts", 0) < 2 and now - g.get("restarted", 0) > 3600:
                    sh("docker restart -t 30 whasync"); g["restarts"] = g.get("restarts", 0) + 1; g["restarted"] = now; did = "restart"
                    diag(f"whasync: its sync failed {fails} times in 30 min (WhatsApp Web hung, each try pulls the Google contacts again): restarted it")
                elif now - g.get("restarted", 0) > 3600:
                    lt = time.localtime(now + 86400 if time.localtime(now).tm_hour >= 3 else now)
                    g["until"] = time.mktime((lt.tm_year, lt.tm_mon, lt.tm_mday, 3, 20, 0, 0, 0, -1))
                    _quiet_set("whasync", False, sh); did = "stop"
                    diag(f"whasync: still failing after {g.get('restarts', 0)} restarts: stopped till {time.strftime('%a %H:%M', time.localtime(g['until']))} (its daily run)")
                    problem("whasync", "whasync مش قادر يقرا جهات واتساب، ووقفته لحد ميعاده بكرة",
                            "WhatsApp Web's getContacts times out in its Chromium (ProtocolError Runtime.callFunctionOn timed out); "
                            "each retry listed all the Google contacts again. Look at docker logs whasync and /volume1/docker/whasync.")
    try: json.dump(g, open(WHASYNC_GUARD, "w"))
    except OSError: pass
    return did

def whasync_guard_loop():
    time.sleep(300)
    while True:
        try: whasync_guard()
        except Exception as e: print("whasync guard:", e, flush=True)
        time.sleep(600)

def tdarr_loop():
    while True:
        try: quiet_tick()
        except Exception as e: print("quiet:", e, flush=True)
        tdarr_scan_once()
        time.sleep(60)

def _ring_why(cam, told, what):
    """Says in the log why a camera's memory stopped (ffmpeg's own last words), once per 30 min per camera."""
    if time.time() - told.get(cam, 0) < 1800: return
    told[cam] = time.time()
    try: err = open(os.path.join(RING_DIR, f".{re.sub(r'[^A-Za-z0-9]', '', cam)}.err"), errors="replace").read().strip().splitlines()[-2:]
    except (OSError, IndexError): err = []
    err = [re.sub(r"//[^/@\s]+@", "//***@", x) for x in err]   # never a camera password in the log
    RING["why"] = f"{cam}: {what}" + (": " + " | ".join(err)[-200:] if err else "")
    cam_log("camera memory: " + RING["why"])

def ring_loop():
    """Keeps an ffmpeg per camera writing its pieces, restarts one that stops, and drops pieces past RING_SEC (or the
    oldest past RING_MAX_MB in all)."""
    time.sleep(60)
    if not _ring_ok():
        RING["why"] = "no RAM disk at /ring (needs the container made again from docker-compose.yml)"
        cam_log("camera memory: " + RING["why"]); return
    told, t_rate = {}, time.time() + 180
    starts = {}   # cam -> start times in the last 10 min
    while True:
        try:
            try: urls = json.load(open(RTSP_FILE, encoding="utf-8"))
            except (OSError, ValueError): urls = {}
            off = _off_cams()
            for cam in off:   # turned off: its copy stops and its pieces leave the memory
                p = RING["p"].pop(cam, None)
                if p and p.poll() is None: p.kill(); p.wait(5)
                RING["since"].pop(cam, None); RING["rate"].pop(cam, None)
                for _, f in _ring_segs(cam, raw=True):
                    try: os.remove(f)
                    except OSError: pass
            urls = {c: u for c, u in urls.items() if c not in off}
            for cam, u in urls.items():
                p = RING["p"].get(cam)
                d = os.path.join(RING_DIR, re.sub(r"[^A-Za-z0-9]", "", cam))
                segs = _ring_segs(cam, raw=True)
                if p and p.poll() is None and time.time() - max([RING["since"].get(cam) or 0, segs[-1][0] if segs else 0, getattr(p, "_t0", 0)]) > 60:
                    p.kill(); p.wait(5)   # hung (connected but nothing comes): Dec 13 the memory sat empty from 12:03
                    _ring_why(cam, told, "nothing came for a minute, restarted")
                if u and (not p or p.poll() is not None):
                    os.makedirs(d, exist_ok=True)
                    st = [t for t in starts.get(cam, []) if time.time() - t < 600]; starts[cam] = st + [time.time()]
                    if p and len(st) >= 2: _ring_why(cam, told, f"keeps stopping ({len(st) + 1} starts in 10 min)")
                    RING["since"][cam] = time.time()
                    RING["p"][cam] = subprocess.Popen(
                        ["nice", "-n", "10", "ffmpeg", "-nostdin", "-v", "error", "-rtsp_transport", "tcp", "-timeout", "15000000", "-analyzeduration", "6000000",
                         "-probesize", "5000000", "-i", u, "-map", "0:v:0", "-map", "0:a?",
                         "-c", "copy", "-f", "segment", "-segment_time", "10", "-segment_format", "mpegts", "-reset_timestamps", "1",
                         "-strftime", "1", os.path.join(d, "%s.ts")], stdout=subprocess.DEVNULL,
                        stderr=open(os.path.join(RING_DIR, f".{os.path.basename(d)}.err"), "wb"), start_new_session=True)
                    RING["p"][cam]._t0 = time.time()
            now, total, allsegs = time.time(), 0, []
            for cam in urls:   # a run's first piece is named when ffmpeg is done studying the stream, seconds after its
                sc = RING["since"].get(cam)   # first frame: its time is wrong, so it goes once the next one exists
                fresh = [x for x in _ring_segs(cam, raw=True) if sc and x[0] >= sc - 1]
                if sc and len(fresh) >= 2:
                    try: os.remove(fresh[0][1])
                    except OSError: pass
                    RING["since"].pop(cam, None)
            for cam in urls:
                for t, f in _ring_segs(cam, raw=True):
                    try: sz = os.path.getsize(f)
                    except OSError: continue
                    if now - t > RING_SEC + 20:
                        try: os.remove(f)
                        except OSError: pass
                    else: total += sz; allsegs.append((t, f, sz))
            for t, f, sz in sorted(allsegs):   # the RAM cap: the oldest go first
                if total <= RING_MAX_MB * 1e6: break
                try: os.remove(f); total -= sz
                except OSError: pass
            if now > t_rate:   # once: how much a minute of each camera takes, to size the memory
                t_rate = now + 6 * 3600
                for cam in urls:
                    seg = [x for x in _ring_segs(cam, raw=True) if now - x[0] < 120]
                    mb = sum(os.path.getsize(f) for _, f in seg if os.path.exists(f)) / 1e6
                    RING["rate"][cam] = round(mb / 2, 1)
                cam_log("camera memory: MB a minute " + ", ".join(f"{c} {r}" for c, r in RING["rate"].items())
                        + f"; {round(total / 1e6)} MB in memory now (last {RING_SEC // 60} min)")
        except Exception as e: cam_log(f"camera memory: {e}")
        time.sleep(20)

def ring_span(cam, t0, t1, out=None):
    """That camera's t0..t1 from memory as a clip, (name, start, end); None when memory doesn't hold all of it
    (then the recording is asked). The pieces are joined and cut where asked (exact: the mosaic places each tile by
    its start), small (640 px) since it becomes one tile."""
    lag = RING_LAG.get(cam, 0)   # the memory gets what was filmed this much later
    for wait in range(4 + int(lag // 8)):   # an end that is still being written comes within ~30 s (+ the lag): wait for it, not the recording
        segs = _ring_segs(cam) if cam else []
        if not segs or segs[0][0] > t0 + 2: return None
        run = []   # the unbroken pieces covering t0..t1 (a restarted copy leaves a hole: no joining across it)
        for t, f in segs:
            if t > t1: break   # (pieces after the end used to empty the run: every cut fell back to the recording)
            if run and t - run[-1][0] > 20: run = []
            run.append((t, f))
        while len(run) > 1 and run[1][0] <= t0: run.pop(0)
        if not run or run[0][0] > t0 + 2: return None
        last_end = run[-1][0] + float(_probe(run[-1][1]).get("duration") or 0)
        whole = segs[-1][0] > run[-1][0] or time.time() - lag - run[-1][0] > 25   # the last piece is closed
        if last_end >= t1 - 2 and whole: break
        if time.time() - lag > t1 + 40 or t1 > time.time() + 20: return None   # the end isn't held (a hole at the end) / far ahead
        time.sleep(8)
    else: return None
    full = bool(out)   # a named out = the event clip itself: full size, made the way the TV plays (see _h264)
    out = out or f"rng-{re.sub(r'[^A-Za-z0-9]', '', cam) or 'cam'}-{int(t0)}-{int(t1)}m.mp4"
    lst = os.path.join(CLIPS, out + ".txt")
    try:
        with open(lst, "w") as fh: fh.write("".join(f"file '{f}'\n" for _, f in run))
        start = max(t0, run[0][0]); end = min(t1, last_end)
        r = subprocess.run(["nice", "-n", "5", "ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-ss", f"{start - run[0][0]:.2f}",
                            "-t", f"{end - start:.2f}"] + (["-c:v", "libx264", "-preset", "veryfast", "-profile:v", "baseline", "-level", "3.1", "-bf", "0",
                            "-g", "30", "-pix_fmt", "yuv420p", "-video_track_timescale", "90000", "-movflags", "+faststart"] if full else
                            ["-vf", "scale=640:-2", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "26"]) + [
                            "-c:a", "aac", "-b:a", "64k", os.path.join(CLIPS, out)], capture_output=True, text=True, timeout=180)
        if r.returncode or not os.path.exists(os.path.join(CLIPS, out)): cam_log(f"camera memory: {cam} cut failed: {r.stderr[-150:]}"); return None
        cam_log(f"{'clip' if full else 'tile'} {cam} from memory ({time.strftime('%H:%M:%S', time.localtime(start))}, {int(end - start)} s)")
        return out, start, end
    except Exception as e:
        cam_log(f"camera memory: {cam}: {e}"); return None
    finally:
        try: os.remove(lst)
        except OSError: pass

MOTION_DONE = "/data/rec_motion.done"   # Surveillance records on motion only (he agreed Dec 13: the HDDs ticked all day)

def memory_clip(name):
    """The event clip itself from the camera's memory: CLIP_PRE before the event to CLIP_POST after it, whatever the
    NAS recorded (on motion only its recording starts with the motion). Replaces the clip in place; False = left as it was."""
    fp = os.path.join(CLIPS, name); jp = os.path.splitext(fp)[0] + ".json"
    try: m = json.load(open(jp))
    except (OSError, ValueError): return False
    cam = str(m.get("camera") or ""); start = float(m.get("start") or 0)
    ev = m.get("event")
    if ev is None and os.path.exists(MOTION_DONE) and start: ev = start + 3   # the recording starts about with the motion
    if not (cam and ev): return False
    ev = float(ev); ev_end = float(m.get("event_end") or m.get("end") or ev)
    t0, t1 = ev - CLIP_PRE, min(max(ev_end, ev) + CLIP_POST, time.time() - 1)
    have = float(_probe(fp).get("duration") or 0)
    if start and start <= t0 + 3 and start + have >= t1 - 3: return False   # it already holds the whole span
    tmp = "mem-" + name; src = "recording"
    r = None
    if _memory_first(cam):   # the relay is straight from the camera: memory is on time and has the sound
        src = "memory"; r = ring_span(cam, t0, t1, out=tmp)
        if not (r and r[2] - r[1] > have + 1):
            if r:
                try: os.remove(os.path.join(CLIPS, tmp))
                except OSError: pass
            src = "recording"; r = None
    if src == "recording": r = rec_span(cam, t0, t1, out=tmp, limit=60)   # the recording: the true time (Dec 15)
    if src == "recording" and not (r and r[1] <= t0 + 3 and r[2] >= t1 - 3 and r[2] - r[1] > have + 1):
        if r:
            try: os.remove(os.path.join(CLIPS, tmp))
            except OSError: pass
        src = "memory"; r = ring_span(cam, t0, t1, out=tmp)
    if not r: return False
    try:
        os.replace(os.path.join(CLIPS, tmp), fp)
        if src == "recording": cam_log(f"clip {cam} from its recording ({time.strftime('%H:%M:%S', time.localtime(r[1]))}, {int(r[2] - r[1])} s)")
        m.update({"start": r[1], "end": r[2], "event": ev, "from": src})
        with open(jp, "w") as f: json.dump(m, f)
        return True
    except OSError as e:
        cam_log(f"camera memory: {name}: {e}"); return False

SURV_GLOB_DONE = "/data/surv_glob.done"

def surv_glob_once():
    """Once (Dec 13): he moved the camera recordings to Volume 1, where the camera app named the folder
    /volume1/Surveillance1. The face script, the range script and the cameras' checks looked only in
    /volume2/Surveillance: they now look in /volume[12]/Surveillance*. Backups *.bak-surv; a script that no longer
    parses goes back."""
    if os.path.exists(SURV_GLOB_DONE): return
    said = []
    def swap(path, pairs, check=None):
        try: old = open(path).read()
        except OSError: return
        new = old
        for a, b in pairs: new = new.replace(a, b)
        if new == old: return
        shutil.copy(path, path + ".bak-surv")
        open(path, "w").write(new)
        if check and subprocess.run(check, capture_output=True).returncode != 0:
            shutil.copy(path + ".bak-surv", path); said.append(os.path.basename(path) + " put back (didn't parse)"); return
        said.append(os.path.basename(path))
    G = "/volume[12]/Surveillance*/dev_"
    swap(FACE_SCRIPT, [("/volume[12]/Surveillance/dev_", G), ("/volume2/Surveillance/dev_", G)], ["sh", "-n", FACE_SCRIPT])
    swap(RANGE_SCRIPT, [(r"(/volume(?:\d+|\[12\])/Surveillance/dev_\w+/cam_\w+)/", r"(/volume(?:\d+|\[12\])/Surveillance\w*\*?/dev_\w+/cam_\w+)/"),
                        (r"(/volume\d+/Surveillance/dev_\w+/cam_\w+)/", r"(/volume(?:\d+|\[12\])/Surveillance\w*\*?/dev_\w+/cam_\w+)/")])
    try:
        d = json.load(open(CAM_FILE, encoding="utf-8")); k = 0
        for c in d.get("cameras") or []:
            ch = c.get("check") or ""
            new = re.sub(r"f=/volume2(/Surveillance/dev_\w+/cam_\w+/snapshot);", r"f=$(ls -t /volume[12]\1 2>/dev/null | head -1);", ch)
            new = new.replace("/volume[12]/Surveillance/dev_", G)
            if new != ch: c["check"] = new; k += 1
        if k:
            shutil.copy(CAM_FILE, CAM_FILE + ".bak-surv")
            with open(CAM_FILE, "w", encoding="utf-8") as f: json.dump(d, f, ensure_ascii=False, indent=1)
            said.append(f"{k} camera checks")
    except (OSError, ValueError) as e: said.append(f"cameras.json: {e}")
    open(SURV_GLOB_DONE, "w").write(time.strftime("%F %T") + " " + ", ".join(said))
    cam_log("recordings on Volume 1: the scripts look in /volume[12]/Surveillance* now (" + (", ".join(said) or "nothing to change") + ")")

def motion_setup():
    """Once: Surveillance records on motion only (the split screens and the clips come from memory now), and the face
    script writes the event's own time so the clip's 30 s before it come from memory."""
    result, sid = run_claude(
        "مهمة وافق عليها صاحب البيت: الهاردين بتوع الـ NAS بيتكتكوا طول اليوم لأن Surveillance Camera بيسجّل الكاميرات كلها All-day على /volume2/Surveillance. "
        "دلوقتي آخر 10 دقايق من كل كاميرا محفوظين في الذاكرة (/ring، الحاوية دي)، والشاشة المقسومة والكليب بيتقصوا من هناك، فمش محتاجين التسجيل الطول اليوم. "
        f"اقرا {CAM_NOTES} و{FACE_SCRIPT}. "
        "1) غيّر التسجيل لكل الكاميرات في Surveillance Camera من All-day لتسجيل عند الحركة/الأحداث بس (Motion / Events only)، بنفس الطريقة اللي اتغيّر بيها لـ All-day قبل كده، "
        "مع أطول تسجيل قبل الحدث وبعده يسمح بيه البرنامج، وسيب كشف الوش والشخص (face/person detection) شغال زي ما هو. ماتلمسش كاميرا hasky ولا الاعدادات التانية. "
        f"2) عدّل {FACE_SCRIPT} بحيث ملف الـ json اللي جنب كل كليب يبقى فيه كمان event = وقت بداية الحدث نفسه (epoch بالثواني) وevent_end = وقت آخره، "
        "وكمّل زي ما هو (ينسخ الكليب ويطبع اسمه بعد ما الـ 30 ثانية اللي بعد الحدث تعدّي). "
        "3) اتأكد: إن مفيش ملفات تسجيل جديدة بتتكتب من غير حركة (استنى كام دقيقة وبص على /volume2/Surveillance)، وإن الأحداث لسه بتطلع من السكربت. "
        f"ضيف اللي عملته في {CAM_NOTES}. في الآخر قول في جملتين: التسجيل بقى عند الحركة بس ولا لأ، والأحداث لسه بتطلع ولا لأ.",
        mode="command")
    open(MOTION_DONE, "w").write(time.strftime("%F %T"))
    cam_log("motion-only recording: " + result[:300])
    report(result, sid, "الكاميرات")

def rec_span(cam, t0, t1, out=None, limit=150):
    """That camera's t0..t1 from its recording (`cam_range.sh`), as (name, start, end), or None. The recording has the
    camera's sound and its true time (Dec 15 he heard almost nothing and saw the two cameras up to 30 s apart: the
    memory is video only and runs a changing 29-93 s behind). An end still being written is waited for (~1 min)."""
    if not (cam and os.path.exists(RANGE_SCRIPT)): return None
    out = out or f"rng-{re.sub(r'[^A-Za-z0-9]', '', cam) or 'cam'}-{int(t0)}-{int(t1)}.mp4"
    fp = os.path.join(CLIPS, out); best = None; dl = time.time() + limit
    try:
        for _ in range(4):
            r = subprocess.run(["sh", RANGE_SCRIPT, cam, str(int(t0)), str(int(t1) + 1), fp], capture_output=True, text=True,
                               timeout=max(20, dl - time.time()))
            if r.returncode != 0 or not os.path.exists(fp) or os.path.getsize(fp) < 10000: return best
            m = re.search(r"offset\s+([\d.]+)", r.stdout or ""); off = float(m.group(1)) if m else 0.0
            dur = float(_probe(fp).get("duration") or 0)
            if dur < 2: return best
            best = (out, t0 + off, t0 + off + dur)
            if best[2] >= t1 - 2 or time.time() > t1 + 150 or time.time() + 25 > dl: return best
            time.sleep(20)   # the file being written: its end comes a little later
        return best
    except Exception as e:
        cam_log(f"recording {cam}: {e}"); return best

def _memory_first(cam):
    """Since Dec 15 20:52 the relay takes the cameras straight (their codes): the memory runs ~0 s behind with the sound,
    and the recording has none (the cameras' sound never reached it). The memory comes first while its delay is
    measured under 5 s; a relay back on the recording (delay ~30 s, it moved between restarts) = the recording first."""
    return cam in RING_LAG and RING_LAG[cam] < 5

def _black_secs(fp):
    """How many seconds of this clip are black (the camera lost: blackdetect, 1 s or longer); 0 when it can't tell."""
    try:
        r = subprocess.run(["nice", "-n", "10", "ffmpeg", "-v", "info", "-nostats", "-i", fp, "-an", "-vf",
                            "scale=160:-2,blackdetect=d=1:pix_th=0.08", "-f", "null", "-"], capture_output=True, text=True, timeout=90)
        return sum(float(x) for x in re.findall(r"black_duration:([\d.]+)", r.stderr))
    except Exception: return 0

def full_span(name, cam, t0, t1, limit=240):
    """The camera's t0..t1 for its tile, as (name, start, end), or None: from memory first while the relay is straight
    from the camera (`_memory_first`: synced, with sound), else from the NAS's recording (so it is never black and on
    the true clock), the other one when the first doesn't hold the whole span."""
    if _memory_first(cam):
        m = ring_span(cam, t0, t1)
        # Dec 16 16:00: a memory tile went black for 16 s mid-event (the relay lost the camera for a moment) and the
        # owner saw the camera «drop and come back»: a tile with a black stretch takes the recording when it holds the span
        bl = _black_secs(os.path.join(CLIPS, m[0])) if m else 0
        if m and bl >= 3:
            r = rec_span(cam, t0, t1, limit=limit)
            if r and r[1] <= t0 + 2 and r[2] >= t1 - 2 and _black_secs(os.path.join(CLIPS, r[0])) < bl:
                cam_log(f"tile {cam}: memory had {bl:.0f} s black, from its recording instead")
                try: os.remove(os.path.join(CLIPS, m[0]))
                except OSError: pass
                return r
            if r and r[0] != m[0]:
                try: os.remove(os.path.join(CLIPS, r[0]))
                except OSError: pass
            cam_log(f"tile {cam}: memory had {bl:.0f} s black, the recording didn't do better")
        if m: return m
    r = rec_span(cam, t0, t1, limit=limit)
    if r and r[1] <= t0 + 2 and r[2] >= t1 - 2:
        cam_log(f"tile {cam} from its recording ({time.strftime('%H:%M:%S', time.localtime(r[1]))}, {int(r[2] - r[1])} s)")
        return r
    m = ring_span(cam, t0, t1)
    if m: return m
    return r

def meta_setup():
    result, sid = run_claude(
        "مهمة طلبها صاحب البيت: لو أكتر من كليب كاميرا حصلوا في نفس الوقت، يتعرضوا مع بعض على التلفزيون في شاشة مقسومة بنفس الساعة. "
        f"عشان كده محتاجين نعرف كل كليب بدأ إمتى بالظبط ومن أنهي كاميرا. اقرا {CAM_NOTES} و{FACE_SCRIPT}. "
        f"عدّل {FACE_SCRIPT} بحيث مع كل كليب بينسخه لـ {CLIPS}/<اسم>.mp4 يكتب جنبه {CLIPS}/<نفس الاسم>.json فيه "
        '{"start": <وقت بداية الكليب الحقيقي بالثواني epoch>, "camera": "<اسم الكاميرا زي Cam1>"} '
        "(من بيانات الحدث في Surveillance Camera، مش وقت النسخ). السكربت يفضل يطبع اسم الـ mp4 بس، ويخلص في أقل من 8 ثواني. "
        "جرّبه على كليب حقيقي واتأكد إن الوقت صح (قارنه بوقت الحدث). ضيف اللي عملته في " + CAM_NOTES + ". في الآخر قول في جملتين اشتغل ولا لأ.",
        mode="command")
    open(MOSAIC_DONE, "w").write(time.strftime("%F %T"))
    cam_log("clips meta setup: " + result[:300])
    report(result, sid, "الكاميرات")

def _active_cams():
    try: return [c["name"] for c in json.load(open(CAM_FILE, encoding="utf-8")).get("cameras") or [] if c.get("name") and not c.get("off")]
    except (OSError, ValueError, KeyError, AttributeError): return []

_mix_lock = threading.Lock()   # one split screen made at a time: Dec 14 07:17 the TV round and the no-TV round made two for one event

def _existing_mix(t0, t1, cams, names=()):
    """A split screen already made for this event (it covers t0..t1 and has these cameras' own clips, or it was made
    from these very clips: Dec 15 06:55-06:57 one event was made again every minute), or None."""
    try:
        for f in os.listdir(CLIPS):
            if not (f.startswith("mix-") and f.endswith(".json")): continue
            mp4 = os.path.join(CLIPS, f[:-5] + ".mp4")
            if not os.path.exists(mp4) or os.path.getsize(mp4) < 1000: continue
            try: m = json.load(open(os.path.join(CLIPS, f)))
            except (OSError, ValueError): continue
            if names and set(names) <= set(m.get("clips") or []): return f[:-5] + ".mp4"
            if m.get("start", 1e18) <= t0 + 3 and m.get("end", 0) >= t1 - 3 and set(cams) <= set(m.get("cameras") or []):
                return f[:-5] + ".mp4"
    except OSError: pass
    return None

def _plan(batch):
    """What to play, in time order: one clip, or one split-screen video for clips that happened at the same time.
    The split screens are made here, before the TV wakes up, so it doesn't sit on the home screen meanwhile.
    One at a time (`_mix_lock`), and one already made for the event is used again."""
    out = []
    with _mix_lock:
        for group in overlap_groups([(n, *clip_meta(n)) for n in batch]):
            # the owner wants his eyes on every camera at once, even when only one of them saw it: the others join from their recording
            t0, t1, have = min(g[1] for g in group), max(g[2] for g in group), {g[3] for g in group}
            extra = [] if "" in have else [(None, t0, t1, c) for c in _active_cams() if c not in have
                                           and (cam_state.get(c) or (True, True))[1] is not False][:max(0, MAX_TILES - len(group))]   # not a camera the NAS gets no video from
            mix = None
            if len(group) + len(extra) > 1:
                mix = _existing_mix(t0, t1, {g[3] for g in group if g[0]}, [g[0] for g in group if g[0]])
                if mix: cam_log(f"split screen for {t0:.0f}-{t1:.0f} made already: {mix}")
                else: mix = build_mosaic(list(group) + extra)
            out.append(([mix] if mix else [g[0] for g in group], len(group)))
    return out

PREROLL_DONE = "/data/clips_preroll.done"
CLIP_PRE, CLIP_POST = 30, 30   # seconds of recording kept before and after the event (the owner asked for 30 and 30)
CLIP_WINDOW = f"pre={CLIP_PRE} post={CLIP_POST} allday"   # «allday»: redone once the owner set All-day recording

def _window_set():
    try: return CLIP_WINDOW in open(PREROLL_DONE).read()
    except OSError: return False

def preroll_setup():
    result, sid = run_claude(
        f"مهمة طلبها صاحب البيت: كل كليب كاميرا يبدأ قبل الحركة بـ {CLIP_PRE} ثانية ويكمّل بعدها بـ {CLIP_POST} ثانية، "
        "عشان يشوف المشهد قبل الحدث وبعده، وعشان الكليب التاني في الشاشة المقسومة مايفضلش أسود لحد ما وقته ييجي. "
        "صاحب البيت غيّر التسجيل في Surveillance Camera من Events only لـ All-day، فبقى فيه تسجيل قبل الحدث وبعده. "
        "أول حاجة: اتأكد إن أحداث الوش والشخص (face/person detection) لسه بتتسجّل وبتطلع زي الأول مع التسجيل الطول اليوم "
        f"(من نفس المكان اللي {FACE_SCRIPT} بيقرا منه)، ولو مكانها أو شكلها اتغيّر عدّل السكربت عليه، ولو الكشف نفسه اتقفل قول فين يتفعّل. "
        f"اقرا {CAM_NOTES} و{FACE_SCRIPT} (يمكن اتعدّل قبل كده لمدة تانية، زي 15 ثانية بعد: خليها {CLIP_PRE} قبل و{CLIP_POST} بعد بالظبط). "
        f"عدّل {FACE_SCRIPT} بحيث الكليب اللي بينسخه يبدأ قبل الحدث بـ {CLIP_PRE} ثانية ويخلص بعد آخر الحدث بـ {CLIP_POST} ثانية "
        f"(لو الحدث لسه شغال أو الـ {CLIP_POST} ثانية اللي بعده لسه ماتسجلتش، استنى في الخلفية لحد ما يتسجلوا وبعدين اطبع الاسم) "
        "(من التسجيل المستمر أو من الكليب اللي قبله لو الكاميرا بتسجّل على طول؛ ffmpeg موجود في الحاوية لو محتاج تقص أو تلزق)، "
        "و«start» في ملف الـ json يبقى وقت أول فريم في الكليب الجديد. السكربت يفضل يخلص في أقل من 8 ثواني (لو القص تقيل اعمله في الخلفية "
        "وماتطبعش الاسم غير لما الملف يجهز). لو التسجيل مافيهوش اللحظات دي خالص، قول كده. "
        "بعدين أعد التجربة: هات نفس الكليبين المتداخلين اللي جرّبناهم النهارده (أو كليبين متداخلين تانيين من النهارده) بالطريقة الجديدة، "
        f"وشغّلهم بـ `python3 /app/face_test.py <كليب1> <كليب2>` (التلفزيون بيتحط على صوت {CLIP_VOL} وقت الكليبات ويرجع لصوته بعدها). "
        f"ضيف اللي عملته في {CAM_NOTES}. في الآخر قول في جملتين: الكليبات بقت تبدأ قبل الحدث ولا لأ، والتجربة اشتغلت ولا لأ.",
        mode="command")
    open(PREROLL_DONE, "w").write(time.strftime("%F %T") + " " + CLIP_WINDOW)
    cam_log("preroll setup: " + result[:300])
    report(result, sid, "الكاميرات")

HOLISTIC_TEST = "/data/clips_holistic_test.done"   # the owner asked to watch a real event on all its cameras (once)

def holistic_test():
    result, sid = run_claude(
        "صاحب البيت عايز يتفرّج دلوقتي على تجربة: حدث حقيقي يتعرض من كل الكاميرات اللي شافته مع بعض في شاشة مقسومة على التلفزيون، "
        f"بساعة واحدة، كل كليب من {CLIP_PRE} ثانية قبل الحركة لـ {CLIP_POST} ثانية بعدها، والتلفزيون على صوت {CLIP_VOL} ويرجع لصوته ويتقفل لو كان مقفول. "
        f"اقرا {CAM_NOTES}. دوّر في تسجيلات النهارده (أو امبارح لو مفيش) على أكتر لحظة فيها حركة اتسجلت على أكبر عدد كاميرات في نفس الوقت، "
        f"وجهّز كليب من كل كاميرا بنفس الطريقة اللي {FACE_SCRIPT} بيعملها (في {CLIPS}/ مع ملف json فيه start وcamera). "
        "وبعدين شغّلهم بـ `python3 /app/face_test.py <كليب1> <كليب2> ...` (كل الكليبات في أمر واحد). "
        "اتأكد من اللوج إن اتعمل mosaic واحد فيه كل الكاميرات واتعرض، والتلفزيون رجع زي ما كان. "
        "في الآخر قول في جملتين: كام كاميرا اتعرضت مع بعض ومن الساعة كام لكام، والتجربة اشتغلت ولا حصل إيه.",
        mode="command")
    open(HOLISTIC_TEST, "w").write(time.strftime("%F %T"))
    cam_log("holistic test: " + result[:300])
    report(result, sid, "الكاميرات")

# ---- live split screen on the TV: every camera at once, now ----
RTSP_FILE = "/data/cam_rtsp.json"   # {"Cam1": "rtsp://user:pass@ip:554/...", ...} (kept on the NAS only, written once by live_setup)
LIVE_DONE = "/data/live_setup.done"
LIVE_MAX = int(os.environ.get("LIVE_TV_MINUTES", "30")) * 60
LIVE_VOL = "26"   # he asked Dec 13: the live view at 20 like the clips, his own volume back after; Dec 15 «الصوت برضو واطي مع ال live»
live = {"p": None, "t": 0, "app": 0}   # app: when Claude TV started showing the cameras (0 = not)
TV_APP = "com.claudecall.tv"   # Claude TV (tv/ in the repo): every camera straight over RTSP in a grid, under a second behind
TV_APK = "/data/claude-tv.apk"
TV_APP_TRY = {"t": 0, "want": 0}
LIVE_APP_MAX = int(os.environ.get("LIVE_APP_MINUTES", "120")) * 60   # nothing runs on the NAS: it may stay longer

def live_setup():
    result, sid = run_claude(
        "مهمة طلبها صاحب البيت: عايز يشوف بث حي من كل الكاميرات مع بعض على التلفزيون في شاشة مقسومة. "
        f"اقرا {CAM_NOTES} و{CAM_FILE}. اكتب {RTSP_FILE}: لكل كاميرا لينك RTSP بتاعها اللي ffmpeg يقدر يفتحه من الحاوية دي "
        '(بالشكل {"Cam1": "rtsp://...", ...}، بنفس أسامي الكاميرات اللي في ' + CAM_FILE + "). "
        "استخدم الـ substream (الجودة الأقل) لو موجود عشان الـ NAS مايتعبش، ويوزر وباسورد الـ RTSP من إعدادات Surveillance Camera أو اللي اتسجّل قبل كده. "
        "جرّب كل لينك بـ `ffprobe -rtsp_transport tcp -v error -show_streams <url>` واتأكد إنه بيرد. الملف ده فيه باسوردات: يفضل على الـ NAS بس. "
        "بعدين جرّب: `python3 /app/live_tv.py on` (يفتح التلفزيون على البث)، اتأكد إنه اشتغل على التلفزيون، وبعد دقيقة `python3 /app/live_tv.py off`. "
        f"ضيف في {CAM_NOTES} إن البث الحي بيتفتح بـ `python3 /app/live_tv.py on` ويتقفل بـ `off` (من غير الباسوردات). "
        "في الآخر قول في جملتين: كام كاميرا ظهرت في البث، والتجربة اشتغلت ولا ناقص إيه.", mode="command")
    open(LIVE_DONE, "w").write(time.strftime("%F %T"))
    cam_log("live setup: " + result[:300])
    report(result, sid, "الكاميرات")

LIVE_PID = "/tmp/live.pid"

def _live_pid():
    """The pid of the live ffmpeg if it still runs, else 0."""
    try:
        pid = int(open(LIVE_PID).read().strip()); os.kill(pid, 0)
        return pid if "ffmpeg" in open(f"/proc/{pid}/cmdline", "rb").read().decode(errors="ignore") else 0
    except (OSError, ValueError): return 0

# The TV as it was before we showed something on it (clips or the live view), kept across a chain (several picked
# clips back to back, live then a clip): he said Dec 13 «تعلي الصوت ٢٠ وبعد ماتخلص ترجعه نفس الرقم، ولو التلفزيون شغال
# اصلا تسيبه، ولو في حاجه كانت مفتوحه وشغاله عليه ترجعها، ولو كان مقفول يبقي تقفله تاني» for the live view and the clips.
TV_ORIGIN = {}
TV_ORIGIN_FILE = "/data/tv_origin.json"   # the same, plus the events he picked still waiting: a NAS restart mid-round
# (Dec 15 00:57: the update restarted the agent while a picked event played; the TV, off before, was left on the home
# screen and the 3 events he had lined up were lost) goes on from it at start (`tv_origin_resume`)

def _tvo_save():
    try:
        with clip_lock: q = list(replay_q)
        with open(TV_ORIGIN_FILE, "w") as f: json.dump({"origin": TV_ORIGIN, "queue": q}, f)
    except (OSError, TypeError, NameError): pass

def _tvo_drop():
    TV_ORIGIN.clear()
    try: os.remove(TV_ORIGIN_FILE)
    except OSError: pass

def tv_origin_resume():
    """At start: a clip round that a restart cut off. The events he picked still play, then the TV goes back as it
    was before the first one; with none waiting it goes back at once. The live view is left alone (Claude TV goes on)."""
    try: d = json.load(open(TV_ORIGIN_FILE))
    except (OSError, ValueError): return
    o, q = d.get("origin") or {}, [n for n in d.get("queue") or [] if os.path.exists(os.path.join(CLIPS, n))]
    if o.get("by") == "live view" and o.get("ev") and time.time() - o.get("t", 0) < 1800:   # an event's live view: closes as usual
        TV_ORIGIN.clear(); TV_ORIGIN.update(o); now = time.time()
        live["app"] = live.get("app") or now; EVLIVE.update(on=now, up=now, last=now, over=now)
        cam_log("after a NAS restart: an event's live view was on the TV: it closes by itself in about 2 min"); return
    if not o or o.get("by") != "clips" or time.time() - o.get("t", 0) > 1800: _tvo_drop(); return
    TV_ORIGIN.clear(); TV_ORIGIN.update(o)
    cam_log(f"after a NAS restart: a clip round was cut off, {len(q)} picked event(s) still waiting")
    if q:
        with clip_lock: replay_q.extend(n for n in q[1:] if n not in replay_q)
        clip_round(replay=q[0])
    else: _tv_back("clips cut off by a NAS restart")

def _tv_take(why):
    """Notes how the TV is (once per chain) and pauses what plays. Returns (origin, first time)."""
    if TV_ORIGIN and time.time() - TV_ORIGIN.get("t", 0) < 1800:
        TV_ORIGIN["t"] = time.time(); TV_ORIGIN["by"] = why; TV_ORIGIN.pop("ev", None); return TV_ORIGIN, False
    was_on = tv("status").startswith("on")
    before, playing = (tv("focus"), tv("playing")) if was_on else ("", "")
    if playing: tv("key", "KEYCODE_MEDIA_PAUSE")   # a film on Plex etc. waits
    at0 = _film_pos(playing) if playing else None   # where the film stopped: checked again after it resumes
    m = re.search(r"(\d+)", tv("vol")) if was_on else None
    TV_ORIGIN.clear()
    TV_ORIGIN.update(was_on=was_on, before=before, playing=playing, at0=at0, vol0=m.group(1) if m else "", t=time.time(), by=why)
    cam_log(f"TV before the {why}: " + (f"on, {before.split('/')[0] or '?'}" + (" playing" if playing else "") if was_on else "off")
            + (f", volume {TV_ORIGIN['vol0']}" if TV_ORIGIN["vol0"] else ""))
    _tvo_save()
    return TV_ORIGIN, True

def _tv_vol0():
    """The volume of a TV we woke: read once it is on (an off TV doesn't say it)."""
    if TV_ORIGIN and not TV_ORIGIN.get("vol0"):
        m = re.search(r"(\d+)", tv("vol")); TV_ORIGIN["vol0"] = m.group(1) if m else ""; _tvo_save()

def _tv_release(why=""):
    """He took the TV over (another app, back): only his volume back, the rest is his."""
    o = dict(TV_ORIGIN); _tvo_drop()
    if o.get("vol0"): tv("vol", o["vol0"])
    if o: cam_log(f"TV left to him ({why}): volume {o.get('vol0') or '?'}")

def _tv_restore(what):
    """The TV back as it was: his volume, then off if it was off, else what was open (and playing) again."""
    o = dict(TV_ORIGIN); _tvo_drop()
    if not o: return
    if o.get("vol0") and o.get("vol_back") != o["vol0"]: tv("vol", o["vol0"])   # (already back from the last clip's end)
    bpkg = o["before"].split("/")[0]
    now = tv("focus").split("/")[0]
    if o["was_on"] and now and now != bpkg and "launcher" not in now.lower() and not now.startswith("org.videolan"):
        cam_log(f"after the {what}: he opened {now}, left as it is"); return
    if not o["was_on"]:
        if _watching(): cam_log(f"after the {what}: someone started watching, TV stays on"); return
        cam_log(f"after the {what}: TV off again (it was off): " + tv("off")); return
    if now == bpkg:
        if o["playing"]: time.sleep(2); tv("key", "KEYCODE_MEDIA_PLAY"); cam_log(f"after the {what}: film resumed"); _film_check(o["playing"], o["at0"])
        else: cam_log(f"after the {what}: back on {bpkg}, volume {o.get('vol0') or '?'}")
        return
    cam_log(f"after the {what}: " + tv("back-to", o["before"], *(["play"] if o["playing"] else [])))
    if o["playing"]: _film_check(o["playing"], o["at0"])

def _tv_app_ready():
    """Claude TV on the TV at the version in dist/tv-version.json: installed over adb from GitHub's copy when missing
    or older (once per 6 h when that fails). True = it can show the cameras."""
    try:
        want = int(json.loads(urllib.request.urlopen(
            f"https://raw.githubusercontent.com/{REPO}/main/dist/tv-version.json?t={int(time.time())}", timeout=20).read())["versionCode"])
    except Exception: want = 1   # no internet: whatever is installed will do
    have = tv("appver", TV_APP)
    have = int(have) if have.isdigit() else 0
    if have >= want: return True
    if TV_APP_TRY["want"] == want and time.time() - TV_APP_TRY["t"] < 6 * 3600: return have > 0
    TV_APP_TRY.update(t=time.time(), want=want)
    try:
        data = urllib.request.urlopen(f"https://raw.githubusercontent.com/{REPO}/main/dist/claude-tv.apk?t={int(time.time())}", timeout=120).read()
        if not data.startswith(b"PK"): raise ValueError("not an apk")
        with open(TV_APK, "wb") as f: f.write(data)
    except Exception as e:
        cam_log(f"Claude TV: couldn't download it: {str(e)[:120]}"); return have > 0
    out = tv("install", TV_APK, t=300)
    v = tv("appver", TV_APP)
    ok = v.isdigit() and int(v) >= want
    cam_log(f"Claude TV {want} installed on the TV" if ok else f"Claude TV: install failed ({have or 'none'} there): {out[-160:]}")
    if ok:
        try: _photos_tv_assert(force_base=True)   # a fresh build may carry the photo screensaver: set it up while the TV is awake
        except Exception: pass
    return ok or have > 0

def _tv_app_seen():
    """The cameras Claude TV showed a picture of since it last opened (its log: «picture Cam2»), and its last complaint."""
    lines = tv("tvlog", "60").splitlines()
    k = max([i for i, l in enumerate(lines) if "showing " in l] or [0])
    seen = {m.group(1) for l in lines[k:] for m in [re.search(r"(?<!no )picture (\S+)", l)] if m}
    bad = [l.split("ClaudeTV", 1)[-1].lstrip("():0123456789 ") for l in lines[k:] if "no picture" in l]
    return seen, (bad[-1] if bad else "")

RELAYS = {}   # local port -> (listening socket, port on the home network)

def _relay(lan, port):
    """The camera links on the NAS are a local relay (rtsp://127.0.0.1:8554/camN, made by the NAS's Claude, Dec 13):
    the TV can't reach 127.0.0.1 (that is itself), so the NAS passes port+1 on its home-network address to it, bytes
    as they are (RTSP over TCP). Only on the home network's address: nothing from outside."""
    if port in RELAYS: return RELAYS[port][1]
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM); srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind((lan, port + 1)); srv.listen(16); RELAYS[port] = (srv, port + 1)
    def pump(a, b):
        try:
            while True:
                d = a.recv(65536)
                if not d: break
                b.sendall(d)
        except OSError: pass
        finally:
            for x in (a, b):
                try: x.close()
                except OSError: pass
    def accept():
        while True:
            try: c, _ = srv.accept()
            except OSError: return
            try: up = socket.create_connection(("127.0.0.1", port), timeout=5); up.settimeout(None)
            except OSError: c.close(); continue
            for a, b in ((c, up), (up, c)): threading.Thread(target=pump, args=(a, b), daemon=True).start()
    threading.Thread(target=accept, daemon=True).start()
    cam_log(f"live view: the cameras' relay passed on the home network at port {port + 1} for the TV")
    return port + 1

def relays_keep():
    """Dec 15 he opened Claude TV from the TV's home (it shows the cameras the house sent last, through the relay at
    port+1) and both tiles said «الكاميرا مش بترد»: the relay only opened with a live view the NAS started, and every
    NAS update restarts the agent and closes it. Now it is opened at start and kept (checked every 5 min)."""
    while True:
        _relays_once()
        time.sleep(300)

def _relays_once(tv_ip_file="/data/tv_ip"):
    try:
        lan = lan_ip(open(tv_ip_file).read().strip())
        urls = json.load(open(RTSP_FILE))
        for u in (urls.values() if isinstance(urls, dict) else []):
            p = urllib.parse.urlsplit(str(u))
            if p.hostname in ("127.0.0.1", "localhost", "0.0.0.0") and (p.port or 554) not in RELAYS:
                _relay(lan, p.port or 554)
    except (OSError, ValueError) as e:
        if not getattr(relays_keep, "said", 0): cam_log(f"live view: couldn't open the cameras' relay for the TV yet: {e}"); relays_keep.said = 1

def _tv_url(u, lan):
    """A camera link the TV can open: a link to the NAS itself (127.0.0.1) goes through `_relay`."""
    p = urllib.parse.urlsplit(u)
    if p.hostname not in ("127.0.0.1", "localhost", "0.0.0.0"): return u
    port = _relay(lan, p.port or 554)
    auth = p.netloc.rsplit("@", 1)[0] + "@" if "@" in p.netloc else ""
    return urllib.parse.urlunsplit((p.scheme, f"{auth}{lan}:{port}", p.path, p.query, p.fragment))

def _layers_note(lay, who):
    """«1280x720 V0_BT709 ×2»: the size and colour space of each video picture the TV puts on screen for that app.
    A decoder's own frames come as BT.709/BT.601 at the camera's size; an app's own drawing as sRGB at the tile's size."""
    got = []
    for ln in lay.splitlines():
        if "Output Layer" in ln and "SurfaceView" in ln and who in ln:
            c = re.search(r"sourceCrop=\[[\d.]+ [\d.]+ ([\d.]+) ([\d.]+)\]", ln); d = re.search(r"dataspace=(\w+)", ln)
            if c: got.append(f"{float(c.group(1)):.0f}x{float(c.group(2)):.0f} {d.group(1) if d else '?'}")
    return ", ".join(f"{k} ×{got.count(k)}" if got.count(k) > 1 else k for k in dict.fromkeys(got)) or "no video layer seen"

_live_col = {"t": 0}
def _live_colours():
    """Dec 16 «الالوان مش حلوه زي vlc»: once an hour at most, a look at the screen 8 s after Claude TV shows the cameras
    (read-only), against the cameras' own picture in memory, to compare with the same measure on the clips in VLC."""
    if time.time() - _live_col["t"] < 3600: return
    _live_col["t"] = time.time(); time.sleep(8)
    try:
        if "shot" not in tv("shot", "/tmp/tvshot-live.png", t=30): return
        segs = [x for c in RING["p"] for x in _ring_segs(c)[-2:-1]]
        src = [_pic_stats(f, 2) for _, f in segs]
        src = [x for x in src if x[0] is not None]
        avg = (sum(x[0] for x in src) / len(src), sum(x[1] for x in src) / len(src)) if src else (None, None)
        cam_log(_colours_note("Claude TV", _pic_stats("/tmp/tvshot-live.png"), avg))
        lay = _mask(tv("layers", t=30)); open("/data/sfclaude_probe.txt", "w").write(lay[:6000])   # read with house diag mac sfclaude
        cam_log("Claude TV draws: " + _layers_note(lay, "claudecall"))
    except Exception as e: cam_log("live colours: " + str(e)[:100])

def _hi(u):   # alone on the screen = the camera's better stream (EZVIZ: …/ch1/main/… next to …/ch1/sub/…)
    return u.replace("/ch1/sub/", "/ch1/main/") if "/ch1/sub/" in u else u

LIVE_TV_EXTRA = 1.8   # the TV shows a frame this long after the memory got it (Dec 15: 37 s on the TV vs 35.2 measured, 28 vs 26.0)

def _live_app(urls, labels):
    """He asked Dec 13 «اشوف البث حي علي التلفزيون من الكاميرات باقل letency و فشاشات مقسومه … لو الموضوع مستدعي تبني
    apk عالتلفزيون اعمل كده»: Claude TV opens every camera itself (RTSP, no ffmpeg, no HLS) in a grid. None = it didn't
    show a picture: the NAS's stream in VLC is tried instead."""
    pick = sorted([(n, u) for n, u in urls.items() if u and (not labels or n in labels)], key=lambda x: _cam_key(x[0]))[:MAX_TILES]
    if not pick: return None
    try: lan = lan_ip(open("/data/tv_ip").read().strip())
    except OSError: lan = ""
    try: pick = [(n, _tv_url(u, lan)) for n, u in pick]
    except OSError as e: cam_log(f"live view: couldn't pass the cameras' relay to the TV: {e}"); return None
    # lag: how far the relay runs behind what the camera films, so Claude TV's clock shows the cameras' time (Dec 15)
    nas = f"http://{lan}:{FACE_PORT}" if lan else ""   # Claude TV keeps it for its clips screen (v8)
    cams = [{"n": n, "l": labels.get(n) or n, "lo": u, "hi": _hi(u), "lag": round(RING_LAG.get(n, 0) + LIVE_TV_EXTRA, 1), "nas": nas} for n, u in pick]
    b64 = base64.b64encode(json.dumps(cams, ensure_ascii=False).encode()).decode()
    _tv_take("live view")
    if not tv("status").startswith("on"):
        r = tv("on", t=100)
        if "TV is on" not in r: return "التلفزيون مش بيفتح"
        tv("key", "KEYCODE_WAKEUP"); time.sleep(4)
    up, out = "", ""
    for k in range(2):   # it must really be in front: else once more from scratch
        if k: tv("close", TV_APP); time.sleep(2)
        out = tv("live", b64)
        for _ in range(6):
            time.sleep(2); up = tv("focus")
            if up.startswith(TV_APP): break
        if up.startswith(TV_APP): break
    else:
        cam_log(f"live view: Claude TV didn't come up ({_mask(up[:60] or out[-80:])})"); return None
    _vol_after(lambda: (_tv_vol0(), _live_vol())[1], lambda v: f"live view sound: TV volume {v}" + (" (do not disturb)" if str(v) == "0" else ""))   # his volume noted, then the live one: after the picture (he said Dec 15)
    seen, why, t0 = set(), "", time.time()
    while time.time() - t0 < 25 and len(seen) < len(cams):   # a picture from each camera (or at least one) in 25 s
        time.sleep(3); seen, why = _tv_app_seen()
    if not seen:
        tv("close", TV_APP); cam_log(f"live view: Claude TV showed no picture in 25 s ({_mask(why)[:120] or 'nothing said'})")
        _live_app_why(cams)
        return None
    live["app"] = tok = time.time()
    miss = [c["n"] for c in cams if c["n"] not in seen]
    cam_log(f"live view on TV (Claude TV, straight from the cameras): {', '.join(sorted(seen))}"
            + (f"; no picture yet: {', '.join(miss)} ({_mask(why)[:80]})" if miss else ""))
    problem_ok("live-tv")
    threading.Thread(target=_live_app_watch, args=(tok,), daemon=True).start()
    threading.Thread(target=_live_colours, daemon=True).start()
    return f"البث الحي شغال على التلفزيون: {len(seen)} كاميرا ({', '.join(labels.get(n) or n for n in sorted(seen))})"

def _live_app_why(cams):
    """Why the TV itself got no picture when the NAS does (Dec 13: Media3 then libVLC both failed): the camera address
    it was sent (no password), whether the TV reaches it, and everything Claude TV said."""
    for c in cams:
        u = urllib.parse.urlsplit(c["lo"]); host, port = u.hostname or "?", u.port or 554
        ping = tv("reach", host, str(port))
        cam_log(f"live view: {c['n']} -> {host}:{port}{u.path[:40]} from the TV: {ping[-80:] or 'no answer'}")
    cam_log("live view: Claude TV said: " + " | ".join(_mask(l.split('ClaudeTV', 1)[-1].lstrip('():0123456789 '))[:90] for l in tv("tvlog", "14").splitlines()))

def _live_app_watch(tok):
    """Done when he leaves Claude TV (back, home, another app, the TV off) or after LIVE_APP_MAX."""
    time.sleep(15)
    while live.get("app") == tok:
        f = tv("focus")
        if not f.startswith(TV_APP) and (f or not tv("status").startswith("on")): live_stop("TV left the player", tok=tok); return
        if time.time() - tok > LIVE_APP_MAX: live_stop("ended", tok=tok); return
        time.sleep(10)

LIVE_LOCK = threading.RLock()   # one stop at a time: the watcher and a tap stopping together put the TV back twice

def live_stop(why="", restore=True, tok=None):
    """restore=False: something else takes the TV over now (a new live view, a camera clip) and keeps its «before».
    tok: the watcher's Claude TV start; it stops only that one (not one a tap already stopped or started anew)."""
    with LIVE_LOCK:
        if tok is not None and live.get("app") != tok: return
        _live_stop(why, restore)

def _live_stop(why, restore):
    p = live["p"]; live["p"] = None
    app = live.get("app"); live["app"] = 0
    if app and why != "TV left the player": tv("close", TV_APP)   # off the screen it lets the cameras go by itself
    if p and p.poll() is None:
        p.terminate()
        try: p.wait(10)
        except Exception: p.kill()
    # also one started by live_tv.py (another process): its pid is in LIVE_PID
    other = _live_pid()
    if other:
        try: os.kill(other, 15)
        except OSError: pass
    if other or p or app: cam_log("live view stopped" + (": " + why if why else ""))
    try: os.remove(LIVE_PID)
    except OSError: pass
    for f in os.listdir(CLIPS):
        if f.startswith("live"):
            try: os.remove(os.path.join(CLIPS, f))
            except OSError: pass
    if restore and TV_ORIGIN.get("by") == "live view" and (p or other or app or why):
        if why == "TV left the player": _tv_release(why)
        else:
            if p or other: tv("close", "org.videolan.vlc")
            _tv_restore("live view")

def _live_fail(why, detail):
    """Dec 13 he said «البث الحي مش شغال، مش بيشغل حاجه عالتلفزيون» and the log had nothing: every stop says why now,
    and a stop that isn't his TV being off goes to the NAS's Claude as a problem to fix."""
    cam_log("live view: " + why)
    problem("live-tv", "البث الحي مش بيشتغل على التلفزيون",
            f"زرار «اعرض الكاميرات على التلفزيون» في التطبيق بيشغّل live_start في /app/agent.py: ffmpeg بيعمل HLS من لينكات RTSP اللي في "
            f"{RTSP_FILE} (شاشة مقسومة بساعة) على /live.m3u8 في سيرفر الكليبات، والتلفزيون بيفتحه بـ `tv clip <url>` في VLC. "
            f"وقف عند: {why}. {detail} "
            "المجرّب من الماك Dec 13 على كاميرات EZVIZ CV206 عندنا: اللينك الشغال `rtsp://admin:<Verification Code>@<ip>:554/h264/ch1/sub/av_stream` "
            "(أو /H.264 للجودة العالية)، الباسورد هو الـ Verification Code المكتوب على ملصق الكاميرا وهو نفسه اللي Surveillance Station بيسجّل بيه "
            "(Basic auth بيرد 200؛ اليوزر admin). Cam1 بورت 554 بتاعها مقفول (الـ local stream مقفول من تطبيق EZVIZ: دي تتقال لصاحب البيت). جرّب `python3 /app/live_tv.py on` واتأكد إن التلفزيون بيعرض الكاميرات، وصلّح السبب "
            f"(لينك RTSP اتغير / الكاميرا قافلة الـ local stream / Surveillance Station ماسك الاتصال / VLC مش بيفتح HLS)، وبعدين `off`.")
    return why

def _mask(t):   # RTSP links carry the camera password: never in a log or a problem; nor a --password= on a command line
    t = re.sub(r"rtsp://[^\s@/]*@", "rtsp://***@", t or "")
    return re.sub(r"(?i)((?:pass(?:word)?|secret|token|key)[\w-]*[=:]\s*)\S+", r"\1***", t)

def live_start(on_tv=True):
    """Every camera that answers, in one grid with the clock, as HLS on the clip server; the TV opens it in VLC."""
    try: return _live_start(on_tv)
    except Exception as e: live_stop("crashed"); return _live_fail(f"البث وقع: {_mask(str(e))[:150]}", "")

def _live_start(on_tv):
    off = _off_cams()
    try: known = list(json.load(open(RTSP_FILE, encoding="utf-8")))
    except (OSError, ValueError, TypeError): known = []
    if known and all(c in off for c in known):
        live_stop("every camera is off")
        return "كل الكاميرات مقفولة، شغّل واحدة من صفحة الكاميرات"
    live_stop(restore=False)   # a live view already on: the TV's «before» stays the one from before it
    try: urls = json.load(open(RTSP_FILE, encoding="utf-8"))
    except (OSError, ValueError) as e:
        if os.path.exists(LIVE_DONE): os.remove(LIVE_DONE)   # the setup that writes the links runs again
        return _live_fail("مفيش لينكات الكاميرات لسه، بجهّزها", f"{RTSP_FILE}: {e}.")
    urls = {n: u for n, u in urls.items() if n not in off}
    try: labels = {c.get("name"): c.get("label") for c in json.load(open(CAM_FILE, encoding="utf-8")).get("cameras") or [] if not c.get("off")}
    except (OSError, ValueError): labels = {}
    fell = False
    if on_tv and cam_set().get("live_player") != "vlc" and _tv_app_ready():   # Claude TV: straight from the cameras, under a second behind
        r = _live_app(urls, labels)
        if not r:   # Dec 21 he said «بتستعمل vlc مع ان ال configuration … claude tv app»: a TV just woken often has no
            # picture in Claude TV's first 25 s (its Wi-Fi comes up late), so it gets a second go before VLC
            cam_log("live view: Claude TV once more before VLC"); time.sleep(4); r = _live_app(urls, labels)
        if r: return r
        cam_log("live view: the NAS's stream in VLC instead"); fell = True
    errs = {}
    voiced = set()   # cameras that send sound: heard in the backup view too (it carried only silence before Dec 15)
    def answers(n, u):
        for _ in range(2):   # a camera busy with another viewer can refuse once
            try:
                r = subprocess.run(["ffprobe", "-v", "error", "-rtsp_transport", "tcp", "-timeout", "8000000", "-show_entries",
                                    "stream=codec_type", "-of", "csv=p=0", u], capture_output=True, text=True, timeout=20)
                if "audio" in r.stdout: voiced.add(n)
                if r.stdout.strip(): return True
                errs[n] = _mask(r.stderr.strip())[-160:] or "no streams"
            except Exception as e: errs[n] = _mask(str(e))[-160:]
        return False
    pick = [(n, u) for n, u in urls.items() if not labels or n in labels]
    ok = {}
    th = [threading.Thread(target=lambda n=n, u=u: ok.__setitem__(n, answers(n, u)), daemon=True) for n, u in pick]   # at once, not 15 s each
    for x in th: x.start()
    for x in th: x.join(50)
    cams = [(n, u) for n, u in pick if ok.get(n)][:MAX_TILES]
    if errs: cam_log("live view: cameras that didn't answer: " + "; ".join(f"{n}: {e}" for n, e in errs.items()))
    if not cams: return _live_fail("مفيش كاميرا بترد على لينك البث", "ffprobe: " + "; ".join(f"{n}: {e}" for n, e in errs.items()) + ".")
    W, H, n = 640, 360, len(cams)
    font = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
    args, parts = ["ffmpeg", "-v", "error", "-y"], []
    for i, (name, u) in enumerate(cams):
        args += ["-rtsp_transport", "tcp", "-thread_queue_size", "512", "-i", u]
        parts.append(f"[{i}:v]fps=15,scale={W}:{H}:force_original_aspect_ratio=decrease,pad={W}:{H}:(ow-iw)/2:(oh-ih)/2,setsar=1,"
                     f"{cam_tag(name, font)}[v{i}]")
    if n == 1:
        parts.append("[v0]null[m]"); OW, OH, slots, rows, cols = W, H, 1, 1, 1
    else:
        cols = 2 if n <= 4 else 3; rows = -(-n // cols); slots = cols * rows; OW = cols * W; OH = OW * 9 // 16
        for k in range(n, slots): parts.append(f"color=black:s={W}x{H}:r=15[v{k}]")
        layout = "|".join(f"{(k % cols) * W}_{(k // cols) * H}" for k in range(slots))
        parts.append("".join(f"[v{k}]" for k in range(slots)) + f"xstack=inputs={slots}:layout={layout},pad={OW}:{OH}:0:(oh-ih)/2[m]")
    if slots > n:
        k = slots - 1; top = (OH - rows * H) // 2
        pos = f"x={(k % cols) * W + W // 2}-tw/2:y={top + (k // cols) * H + H // 2}-th/2"
    else:
        pos = "x=(w-tw)/2:y=h-th-18"
    clock = "%{localtime\\:%H\\\\\\:%M\\\\\\:%S}"
    # «LIVE» and a red dot that blinks with the clock, like Claude TV (he asked Dec 15); one monospace width for both
    # lines so the dot (a line of the same length, the rest no-break spaces: drawtext drops plain spaces at the ends)
    # sits on the first place of the clock's line
    mono = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
    parts.append(f"[m]drawtext=fontfile={mono}:text='{chr(0xA0) * 2}LIVE  {clock}':{pos}:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.5:boxborderw=8,"
                 f"drawtext=fontfile={mono}:text='●{chr(0xA0) * 15}':{pos}:fontsize=30:fontcolor=0xE5322D:enable='lt(mod(t\\,1)\\,0.5)'[out]")
    heard = [i for i, (name, _) in enumerate(cams) if name in voiced]
    if heard:
        for i in heard: parts.append(f"[{i}:a]aresample=44100,aformat=channel_layouts=stereo,{CAM_SOUND_LIVE}[a{i}]")
        parts.append("".join(f"[a{i}]" for i in heard) + f"amix=inputs={len(heard)}:normalize=0,alimiter=limit=0.9[aout]")
    else: parts.append(f"[{n}:a]anull[aout]")
    args += ["-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo", "-filter_complex", ";".join(parts),
             "-map", "[out]", "-map", "[aout]", "-c:a", "aac", "-b:a", "64k", "-c:v", "libx264", "-preset", "veryfast", "-tune", "zerolatency",
             "-profile:v", "baseline", "-g", "30", "-pix_fmt", "yuv420p", "-t", str(LIVE_MAX), "-f", "hls", "-hls_time", "2", "-hls_list_size", "5",
             "-hls_flags", "delete_segments+omit_endlist", "-hls_segment_filename", os.path.join(CLIPS, "live-%05d.ts"), os.path.join(CLIPS, "live.m3u8")]
    live["p"] = subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=open("/tmp/live.err", "w"), start_new_session=True); live["t"] = time.time()
    open(LIVE_PID, "w").write(str(live["p"].pid))
    for _ in range(30):   # the first segments
        time.sleep(1)
        if live["p"].poll() is not None:
            err = _mask(open("/tmp/live.err").read())[-200:]; live["p"] = None
            return _live_fail("البث ماشتغلش: " + err[-120:], "ffmpeg وقف: " + err + ".")
        if os.path.exists(os.path.join(CLIPS, "live.m3u8")) and len([f for f in os.listdir(CLIPS) if f.startswith("live-")]) >= 2: break
    if not on_tv:   # for the phone: the stream is ready, he opens it (stops by itself after LIVE_MAX)
        cam_log(f"live view for the phone: {', '.join(c[0] for c in cams)}")
        return f"البث الحي جاهز: {len(cams)} كاميرا ({', '.join(labels.get(c[0]) or c[0] for c in cams)})"
    if not os.path.exists(os.path.join(CLIPS, "live.m3u8")):
        live_stop("no stream"); return _live_fail("البث ماطلعش أول أجزاءه في 30 ثانية", _mask(open("/tmp/live.err").read())[-200:])
    _tv_take("live view")
    if not tv("status").startswith("on"):
        r = tv("on", t=100)
        if "TV is on" not in r: live_stop("TV won't come on"); cam_log("live view: TV won't come on: " + r[-100:]); return "التلفزيون مش بيفتح"
        tv("key", "KEYCODE_WAKEUP"); time.sleep(8)   # like the clips: the first open right after a wake didn't come up
    tv_ip = open("/data/tv_ip").read().strip()
    url = f"http://{lan_ip(tv_ip)}:{FACE_PORT}/live.m3u8"
    up = ""
    for k in range(2):   # it must really be on the screen: the player in front, else open it once more
        if k: tv("close", "org.videolan.vlc"); time.sleep(2)
        out = tv("clip", url)
        for _ in range(8):
            time.sleep(2); up = tv("focus")
            if up.startswith(tuple(TV_PLAYERS)): break
        if up.startswith(tuple(TV_PLAYERS)): break
        cam_log(f"live view: no player came up ({up[:60] or out[-80:]})" + (", trying again" if not k else ""))
    else:
        live_stop("no player"); return _live_fail("التلفزيون مافتحش البث", f"`tv clip` قال: {out[-150:]}؛ اللي قدام على التلفزيون: {up[:80]}.")
    _vol_after(lambda: (_tv_vol0(), _live_vol())[1], lambda v: f"live view sound: TV volume {v}" + (" (do not disturb)" if str(v) == "0" else ""))   # after the picture (he said Dec 15)
    cam_log(f"live view on TV: {', '.join(c[0] for c in cams)} ({up[:40]})")
    problem_ok("live-tv")
    threading.Thread(target=_live_watch, args=(live["p"],), daemon=True).start()
    return f"البث الحي شغال على التلفزيون: {len(cams)} كاميرا ({', '.join(labels.get(c[0]) or c[0] for c in cams)})" + (
        " — بـ VLC، لأن Claude TV ماجابش صورة مرتين" if fell else "")

def _live_watch(p):
    """Stop the stream when the TV leaves the player (back, home, another app) or the time is up."""
    time.sleep(20)
    while live["p"] is p and _live_pid():
        if not tv("focus").startswith("org.videolan"): live_stop("TV left the player"); return
        time.sleep(10)
    if live["p"] is p: live_stop("ended")

clip_busy = threading.Lock()   # one round on the TV at a time (two taps on «الكليبات» ran two players over each other, seen 2026-12-09)

replay_q = []   # events he picked in the app while another was on the TV: they play after it, in order
# what the TV plays now, what waits, what finished (he asked, Dec 12: a played event loses its mark in the app,
# the picked ones show their play order)
TVQ = {"now": "", "done": {}, "cancel": {}}   # cancel: taken back before the NAS had it in the line (name -> when)
def clip_skip(name):
    """A long press on an event in «الكليبات» (he asked, Dec 12): waiting = out of the line; on the TV now = it stops
    and the next one in the line plays."""
    with clip_lock:
        if name in replay_q:
            while name in replay_q: replay_q.remove(name)
            cam_log(f"replay {name}: taken out of the line from the app"); return "اتشال من الدور"
    if name and name == TVQ["now"]:
        TVQ["skip"] = name; cam_log(f"replay {name}: stop asked from the app")
        return "وقفته" + ("، واللي بعده هيشتغل" if replay_q else "")
    # Dec 15 «لسه مش بعرف اعمل unselect»: a quick second tap can reach the NAS before the first: the pick that comes
    # after it within a minute is dropped instead of playing
    if name: TVQ.setdefault("cancel", {})[name] = time.time(); cam_log(f"replay {name}: taken back before it reached the line")
    return "اتشال من الدور"

def tvq_view():
    now = time.time(); TVQ["done"] = {k: v for k, v in TVQ["done"].items() if now - v < 900}
    with clip_lock: q = list(replay_q)
    return {"now": TVQ["now"], "queue": q, "done": TVQ["done"]}

# ---- an event almost live (he said Dec 15: «الاحداث… بتتاخر عالتلفزيون حوالي ٤ دقايق… خلي الحدث almost live») ----
# A clip is ready only after the event ends and 30 s more are recorded, then it was gathered, cut and played: minutes.
# Now the moment Surveillance Center marks an event started (`/data/event_start.sh`, written once by the NAS's Claude:
# it knows where that mark appears first), the cameras go live on the TV (Claude TV, under a second behind); the event's
# clip, when it comes, plays only if he didn't see it live (the screen came up after it), then the TV goes back.
EVENT_START, EVENT_START_DONE = "/data/event_start.sh", "/data/event_start2.done"   # (2: the first try, Dec 15, ran past 15 min and was stopped)
EVENT_START_TRIES = "/data/event_start.tries"
EVLIVE = {"on": 0, "up": 0, "last": 0}
# Dec 23 «اخر حدث اتكرر مرتين لوحده»: a camera's clip of an event he saw live came 30 s after the live view closed and
# played again as a split screen. The last live view's span is kept: a clip whose event began in it was seen live.
EVSEEN = {"from": 0.0, "to": 0.0}
# Dec 16 «الفيديوهين اشتغلوا مرتين مره عالبرنامج و مره علي vlc»: an event seen live is not played again as a clip; the live
# view closes once its clip came (the motion ended 30 s before) and no camera started for EVLIVE_TAIL s
EVLIVE_TAIL = 30
# Dec 22 «الكاميرات مش بترجع تقفل عالتلفزيون… حتي لو مفيش حدث»: an event that made no clip kept the cameras up 6 min after its
# last start, a restart left them up for good. Now: no clip -> closes EVLIVE_NOCLIP s after the last start (its split screen
# from memory is still made at 6 min if no clip came); its clip came -> EVLIVE_TAIL s after the last start, EVLIVE_OVER_MAX at most
EVLIVE_NOCLIP, EVLIVE_OVER_MAX, EVLIVE_NOCLIP_MIX = 150, 120, 360
GATHER_MOTION_MAX = 150   # the round waits for the clip of every camera the motion moved to (one video, he said Dec 16)   # on: when an event opened the live view; up: when it showed; last: the newest start

def _motion_pending():
    """A camera the motion moved to (a start in the last 10 min) whose clip hasn't come yet, or a start in the last 30 s."""
    st = EVLIVE.get("starts") or {}
    if not st: return False
    if time.time() - max(st.values()) < EVLIVE_TAIL: return True
    with clip_lock: q = list(clip_q)
    if not q: return False
    t0 = min(_clip_start(n) for n in q)   # this event began with the oldest clip waiting
    have = {}
    for n in q:
        try: a, b, c = clip_meta(n); have[c] = max(have.get(c, 0), b)
        except Exception: pass
    if "" in have or not have: return False   # a clip that doesn't say its camera: nothing to match, don't hold the round
    try: known = set(_active_cams())
    except Exception: known = set(have)
    return any(c in known and t >= t0 - 5 and have.get(c, 0) < t for c, t in st.items())

def _clip_start(n):
    try: return clip_meta(n)[0]
    except Exception: return 0

def event_start_setup():
    result, sid = run_claude(
        "مهمة طلبها صاحب البيت: الحدث بيوصل التلفزيون متأخر دقايق، لأن الكليب مابيجهزش غير بعد ما الحدث يخلص و30 ثانية بعده. "
        "عايزين نعرف إن حدث (وش / شخص / حركة) ابتدى على كاميرا في نفس اللحظة اللي Surveillance Center بيعرف فيها (هو بيبعت "
        "إشعار للموبايل في نفس الدقيقة)، عشان الكاميرات تتفتح لايف على التلفزيون فوراً. "
        "عندك 10 دقايق بالكتير (المرة اللي فاتت عدّت ربع ساعة واتوقفت): ماتقراش ملفات كبيرة ولا تستنى حدث جديد، اكتب السكربت بدري وحسّنه بعدين. "
        f"اقرا {CAM_NOTES} و{FACE_SCRIPT} (بيعرف أحداث Surveillance Center بتتسجل فين). دوّر على أسرع علامة محلية لبداية الحدث: "
        "صف جديد في قاعدة بيانات الأحداث، أو ملف حدث بيتعمل أول ما الحدث يبدأ، أو سطر لوج، أو API محلي للـ Surveillance Center. "
        "قيس: قارن وقت ظهور العلامة دي بوقت بداية آخر كام حدث (الـ start في ملفات json اللي في /data/clips) واختار الأسرع. "
        f"اكتب {EVENT_START}: كل مرة يشتغل يطبع سطر لكل حدث ابتدى من آخر مرة اشتغل فيها، بالشكل «<اسم الكاميرا زي ما هو في {CAM_FILE}> <وقت البداية epoch>»، "
        "ويفتكر اللي طبعه (ملف صغير في /tmp مش على الديسك، والـ NVMe بتاع الـ NAS أهم حاجة)، وأول تشغيل مايطبعش أحداث قديمة، "
        "وبيخلص في أقل من ثانية (هيشتغل كل ثانيتين)، قراية بس، ومايطبعش باسوردات. "
        f"جرّبه على آخر حدث متسجّل. ضيف اللي عملته وكام ثانية بعد بداية الحدث العلامة بتظهر في {CAM_NOTES}. "
        f"لو مفيش أي علامة أسرع من الكليب نفسه، ماتكتبش {EVENT_START} وقول ده بالظبط. في الآخر قول في جملتين: لقيت إيه وبتظهر بعد كام ثانية.",
        mode="command")
    try: tries = int(open(EVENT_START_TRIES).read() or 0) + 1
    except (OSError, ValueError): tries = 1
    open(EVENT_START_TRIES, "w").write(str(tries))
    if sid or os.path.exists(EVENT_START) or tries >= 3: open(EVENT_START_DONE, "w").write(time.strftime("%F %T"))   # a stopped job (no session) is tried again
    cam_log("event start setup: " + result[:300]); diag("event start setup: " + result[:400])

def event_live(cams):
    """An event started: the cameras live on the TV now, if clips go on the TV and nothing else holds it."""
    if EVLIVE["on"] and time.time() - EVLIVE.get("said", 0) > 60:   # what keeps it up shows in -diag
        EVLIVE["said"] = time.time(); cam_log(f"event live: a new start on {', '.join(cams)} keeps the cameras on the TV")
    EVLIVE["last"] = time.time()
    st = EVLIVE.setdefault("starts", {})
    for k in [k for k, v in st.items() if time.time() - v > 600]: del st[k]
    for c in cams: st[c] = time.time()   # the motion moving camera to camera: the round waits for each one's clip
    if not os.path.exists(FACE_ON_FILE) or EVLIVE["on"] or clip_busy.locked() or live["p"] or live.get("app"): return
    if not cam_set().get("event_live", True): return   # he turned «الحدث لايف أول ما يبدأ» off
    if dnd_now() == "all": cam_log(f"event started on {', '.join(cams)}: not on the TV (do not disturb)"); return
    EVLIVE.update(on=time.time(), up=0)
    cam_log(f"event started on {', '.join(cams)}: the cameras live on the TV now")
    r = live_start()
    if live.get("app") or live["p"]:
        EVLIVE["up"] = time.time(); cam_log(f"event live: on the TV {EVLIVE['up'] - EVLIVE['on']:.0f} s after the start mark")
        if TV_ORIGIN.get("by") == "live view": TV_ORIGIN["ev"] = 1; _tvo_save()   # a restart still closes it (`tv_origin_resume`)
    else: EVLIVE["on"] = 0; cam_log("event live: didn't open: " + str(r)[:120])

def _evlive_tick():
    """Closes an event's live view: its clips came and no camera started for EVLIVE_TAIL s (EVLIVE_OVER_MAX s after its clip
    at most), or no clip and no start for EVLIVE_NOCLIP s."""
    if not EVLIVE.get("on") or clip_busy.locked(): return
    now, over = time.time(), EVLIVE.get("over")
    if over and (now - EVLIVE["last"] > EVLIVE_TAIL or now - over > EVLIVE_OVER_MAX): why = "the event is over (he saw it live)"
    elif not over and now - EVLIVE["last"] > EVLIVE_NOCLIP: why = "the event is over (no clip came)"
    else: return
    on, last = EVLIVE["on"], EVLIVE["last"]
    if EVLIVE.get("up"): EVSEEN.update({"from": on - 60, "to": now})   # what the TV showed live (a minute before its mark: as below)
    EVLIVE["on"] = 0; EVLIVE.pop("over", 0); live_stop(why)
    if "no clip" in why:   # Dec 16 «اخر كليب مش ظاهر علي ال app»: the 16:27 event went live and made no clip: cut it from memory
        threading.Thread(target=_mix_no_clip, args=(on - CLIP_PRE, min(last + EVLIVE_TAIL, on + 150)), daemon=True).start()

def _mix_no_clip(t0, t1):
    """An event that opened the live view but whose cameras made no clip: its split screen from the cameras' memory,
    so it is in «الكليبات» like the others. Waits until EVLIVE_NOCLIP_MIX s after the start: a clip that comes late makes it."""
    try:
        time.sleep(max(0, t0 + CLIP_PRE + EVLIVE_NOCLIP_MIX - time.time()))
        if clip_seen[0] >= t0 + CLIP_PRE: return   # its clip came after all: that one makes the split screen
        cams = sorted(_active_cams(), key=_cam_key)
        with clip_busy:
            out = build_mosaic([(None, t0, t1, c) for c in cams])
        cam_log(f"event {time.strftime('%H:%M', time.localtime(t0))} made no clip: " + (f"its split screen from memory: {out}" if out else "couldn't cut it from memory"))
        _clipsl["key"] = None
    except Exception as e: cam_log(f"event with no clip: {e}")

def event_start_loop():
    """Asks the start mark every 2 s; an event's live view nobody closed goes after 6 min with no new start."""
    time.sleep(90); started = 0
    while True:
        try:
            if not os.path.exists(EVENT_START):
                if not os.path.exists(EVENT_START_DONE) and os.path.exists(FACE_SCRIPT) and time.time() - started > 3600:
                    started = time.time(); threading.Thread(target=event_start_setup, daemon=True).start()
                time.sleep(30); continue
            out = subprocess.run(["sh", EVENT_START], capture_output=True, text=True, timeout=8).stdout
            cams = sorted({ln.split()[0] for ln in out.splitlines() if ln.strip() and "/" not in ln.split()[0]} - _off_cams())
            if cams: event_live(cams)
            _evlive_tick()
        except Exception as e: print("event start:", e, flush=True); time.sleep(10)
        time.sleep(2)

def clips_his_tv(what):
    """He turned the TV off / on or opened the cameras from the app while clips played (Dec 15 00:57:49 he turned it off
    and the next event in the line woke it again 30 s later): the round stops, the line is emptied, the TV stays as he
    set it."""
    EVLIVE["on"] = 0; EVLIVE.pop("over", 0); TV_ORIGIN.pop("ev", None)   # whatever an event opened is his now
    if not clip_busy.locked(): return
    TVQ["his"] = what
    with clip_lock: n = len(replay_q); replay_q.clear()
    _tvo_drop()
    cam_log(f"clips: he did {what} from the app: the round stops" + (f", {n} waiting event(s) dropped" if n else "") + ", the TV stays as he set it")

def clip_round(replay=None):
    if replay:
        c = TVQ.setdefault("cancel", {})
        for k in [k for k, v in c.items() if time.time() - v > 60]: del c[k]
        if c.pop(replay, None): cam_log(f"replay {replay}: he took it back before it started: not played"); return
        if replay == TVQ["now"]: cam_log(f"replay {replay}: it is on the TV now"); return   # tapped again while it plays: not a second time
        if not clip_busy.acquire(blocking=False):
            with clip_lock:
                if replay not in replay_q: replay_q.append(replay)
            if TV_ORIGIN: _tvo_save()
            cam_log(f"replay {replay}: waits its turn ({len(replay_q)})"); return
    else: clip_busy.acquire()
    try:
        TVQ.pop("his", None); TVQ["auto"] = not replay   # a round the cameras started (not his tap): «متزعجنيش» applies
        if replay:
            TVQ["now"] = replay
            with clip_lock:   # it plays now: a copy of it waiting in the line goes (it showed «3, في الدور» after it played, Dec 12)
                while replay in replay_q: replay_q.remove(replay)
            if TV_ORIGIN: _tvo_save()
        return _clip_round(replay)
    finally:
        if replay: TVQ["done"][replay] = time.time(); TVQ["now"] = ""; TVQ.pop("skip", None)
        if TVQ.pop("his", None):
            with clip_lock: replay_q.clear()
        clip_busy.release()
        with clip_lock: nxt = replay_q.pop(0) if replay_q else None
        if nxt: threading.Thread(target=clip_round, kwargs={"replay": nxt}, daemon=True).start()

def _clip_round(replay=None):
    """All waiting clips back to back, then the TV once back as it was: the paused film resumes, or it goes off.
    replay = one ready clip (the last event, from «الكليبات» in the app): played the same way, nothing gathered."""
    if replay:
        first, plan = [replay], [([replay], 1)]
        if replay.startswith("face_"):   # one camera's clip: its whole event on one split screen (he agreed: every camera, one clock)
            try:
                p2 = _plan([replay])
                if p2 and p2[0][0]: plan = p2
            except Exception as e: cam_log(f"split screen for {replay} failed: {e}")
    else:
        # the whole event at once: other cameras may still be recording it (each clip comes CLIP_POST s after its own
        # action ends), so wait until no new clip came for a while, then all of them play together on one clock
        t_start = time.time()
        while time.time() - clip_seen[0] < GATHER_QUIET and time.time() - t_start < GATHER_MAX: time.sleep(3)
        if not EVLIVE.get("on"):   # the motion went on to another camera: wait for its clip too, so it is one video (Dec 16)
            while _motion_pending() and time.time() - t_start < GATHER_MOTION_MAX: time.sleep(3)
        with clip_lock:
            first = clip_q[:MAX_TILES * 2]; clip_q.clear()
        first = _not_shown(first)
        if not EVLIVE.get("on") and EVSEEN["to"] and time.time() - EVSEEN["to"] < 900:
            late = [n for n in first if EVSEEN["from"] <= _clip_start(n) + CLIP_PRE <= EVSEEN["to"]]
            if late:
                cam_log(f"{', '.join(late)}: its event was seen live on the TV (the clip came after the live view closed), not again")
                first = [n for n in first if n not in late]
            if not first: return
        if EVLIVE.get("on"):   # the cameras went live on the TV when this event started: what he saw live isn't shown again
            on, up = EVLIVE.get("on") or 0, EVLIVE.get("up") or 0
            # an event that began up to a minute before the start mark is the one the live view opened for (Dec 16: its
            # clip began 6 s before «up - 15» and played again in VLC)
            seen = [n for n in first if up and _clip_start(n) + CLIP_PRE >= on - 60]
            if seen: cam_log(f"{', '.join(seen)}: seen live on the TV, not again")
            first = [n for n in first if n not in seen]
            if not first:   # the live view stays while the motion goes on; event_start_loop closes it EVLIVE_TAIL s after the last start
                EVLIVE["over"] = time.time(); return
        if not first: return
    EVLIVE.pop("over", 0) if not replay else None
    ev_live = bool(EVLIVE.pop("on", 0)) and not replay   # an event's live view: after its clip the TV goes back, not to the cameras
    was_live = bool(live["p"] or live.get("app"))
    if was_live:   # the clips take the TV over with the live view's «before», however long the cameras showed
        if TV_ORIGIN.get("by") == "live view": TV_ORIGIN["t"] = time.time()
        live_stop("a camera clip came", restore=False)
    o, _first = _tv_take("clips")   # several picked clips back to back: the TV as it was before the first one
    woke = {}
    if not tv("status").startswith("on"):   # the TV wakes while the split screen is made (its 12-20 s are not added to the wait)
        def wake():
            r = tv("on", t=100); cam_log("TV woken for a face: " + (r[-80:] or "no answer")); woke["r"] = r
            if "TV is on" in r: tv("key", "KEYCODE_WAKEUP")
            woke["t"] = time.time()
        wt = threading.Thread(target=wake, daemon=True); wt.start()
    else: wt = None
    if not replay: plan = _plan(first)
    if wt: wt.join(130)
    if was_live and not ev_live: TV_ORIGIN["live"] = True; _tvo_save()   # after the clips the cameras come back (he said Dec 15)
    was_on = tv("status").startswith("on") and not woke   # on before this round (a chain, or he was watching): no wake needed
    bpkg = o["before"].split("/")[0]
    if not was_on:
        r = woke.get("r") or tv("on", t=100)
        if not woke: cam_log("TV woken for a face: " + (r[-80:] or "no answer"))
        if "TV is on" not in r:   # from a long sleep the first try can time out (seen at 06:53, the next clip at 06:57 woke it): once more
            time.sleep(15); r = tv("on", t=120); cam_log("TV woken, 2nd try: " + (r[-80:] or "no answer"))
        if "TV is on" not in r:   # off the network (e.g. fully off after a power cut, or a new IP): don't try every clip
            with clip_lock: n = len(first) + len(clip_q); clip_q.clear()
            cam_log(f"TV won't come on: dropped {n} clip(s)")
            _tvo_drop(); tv_unreachable(r); return
        # Dec 12: the first clips right after a wake were black on the TV (8:26 and 5:34, the sound came) while the
        # later ones showed: the screen needs its time before a player starts, so it waits and wakes the screen too
        tv("key", "KEYCODE_WAKEUP"); time.sleep(max(0, 12 - (time.time() - woke.get("t", time.time()))))
    # each clip notes his volume and sets its own from its loudness, after its picture (_play_one); his volume back at the end
    shown, stop = 0, False
    while plan and not stop:
        for names, count in plan:
            for idx, one in enumerate(names):
                if replay and TVQ.get("skip") == replay: break
                if TVQ.get("his"): return   # he set the TV himself (`clips_his_tv`): nothing more, nothing put back
                is_last = lambda idx=idx, names=names: (idx == len(names) - 1 and (names, count) == plan[-1] and not clip_q and not replay_q
                                                        and not (replay and TVQ.get("skip") == replay))
                ok = _play_one(one, bpkg, wait=25 if (not was_on and not shown and not idx) else 12, last=is_last)
                if TVQ.get("his"): return
                if last_play.get("skipped"): break
                if ok and not last_play["played"] and last_play["why"] == "no player came up":   # the file is fine, the TV was slow: same clip once more
                    cam_log(f"{one}: the player didn't come up, once more"); tv("key", "KEYCODE_WAKEUP"); time.sleep(3)
                    ok = _play_one(one, bpkg, wait=25)
                if ok and not last_play["played"] and one in _h264_done():
                    cam_log(f"{one}: not seen playing, already an H.264 copy: not converted again")
                    problem("tv-clip-noplay", "في كليبات مش بتشتغل على التلفزيون",
                            f"الكليب {one} اتعمله نسخة H.264 baseline وبرضه {last_play['why']}. شوف السبب من جوه التلفزيون: "
                            "/app/tv.sh clipwith org.videolan.vlc http://NAS:8973/<clip> وبعدها adb logcat (VLC / MediaCodec / "
                            "OMX) و/app/tv.sh shot؛ قارن بكليب بيشتغل (face_153000_8b6163c7800a.mp4 اشتغل بصورة). جرّب إعداد "
                            "Hardware acceleration في VLC، أو صيغة تانية للنسخة (ffprobe الكليب اللي بيشتغل وانسخ نفس الـ profile).")
                elif ok and not last_play["played"]:   # checked: it didn't play. Once more as a plain H.264 copy
                    fixed = _h264(one)
                    if fixed:
                        ok = _play_one(fixed, bpkg)
                        if last_play["played"] and not last_play.get("black"):   # the copy plays with a picture: it becomes the clip
                            try:
                                o = os.path.join(CLIPS, one); mt0 = os.path.getmtime(o)
                                os.replace(os.path.join(CLIPS, fixed), o); os.utime(o, (mt0, mt0)); cam_log(f"{one} replaced by its H.264 copy")
                                _h264_done(one)
                            except OSError: pass
                    if not last_play["played"]:
                        info = _probe(os.path.join(CLIPS, one))
                        report(f"كليب آخر حدث ماشتغلش على التلفزيون: {last_play['why']}، حتى بعد ما حوّلته لصيغة تانية. "
                               f"(الملف {one}: {str(info)[:120]})", "", "الكاميرات")
                if ok: continue
                # the focus left the player: a person, or just some app's home screen when the TV was off
                if was_on or _watching(): _tv_release("someone is using the TV"); return
                # nobody is watching: go on with the next clip
            if stop: break
            shown += 1
        plan = []
        if stop or shown >= MAX_CLIPS:
            with clip_lock: clip_q.clear()
            break
        time.sleep(4)   # more clips came while these played: again the whole event at once
        t_start = time.time()
        while clip_q and time.time() - clip_seen[0] < GATHER_QUIET and time.time() - t_start < GATHER_MAX: time.sleep(3)
        with clip_lock:
            more = clip_q[:MAX_TILES * 2]; clip_q.clear()
        more = _not_shown(more)
        if more: plan = _plan(more)
    if replay_q: cam_log("TV stays as it is: more events he picked are waiting"); return   # the last one puts it back
    _tv_back(f"{shown} face clip(s)")

def _tv_back(what):
    """The end of the clips: the live view again if it was open when they came (he said Dec 15 «لو البث الحي مفتوح
    و حصل event يبقي ال event يتعرض الاول و بعدين الشاشه ترجع تاني لل live»; its «before» stays for when he closes
    it), else the TV as it was."""
    if TV_ORIGIN.pop("live", None):
        cam_log(f"after the {what}: back to the live view")
        threading.Thread(target=live_start, daemon=True).start()
    else: _tv_restore(what)

AUTO_SHOWN = []   # (start, end, when) of the events that went on the TV by themselves, the last 30 minutes

def _shown_now(names):
    now = time.time()
    AUTO_SHOWN[:] = [x for x in AUTO_SHOWN if now - x[2] < 1800]
    for n in names:
        try: a, b = clip_meta(n)[:2]; AUTO_SHOWN.append((a, b, now))
        except Exception: pass

def _not_shown(names):
    """An event goes on the TV once, right after it happens (he said Dec 15 «الاحداث المفروض يظهر مره واحده بعد الحدث
    مباشره»): a clip of an event already shown (another camera's clip that came later, the same clip found again) is
    kept for «الكليبات» but not shown again; the TV plays only what is new."""
    out = []
    for n in names:
        try: a, b = clip_meta(n)[:2]
        except Exception: out.append(n); continue
        # nothing after what was shown (a later camera's clip of it ends with it): the same event. A new event right
        # after overlaps it too (30 s before each clip) but goes on past it: that one is new and plays
        if any(a < y and b <= y + 15 for x, y, _ in AUTO_SHOWN): cam_log(f"{n}: its event was on the TV already, not again")
        else: out.append(n)
    if out: _shown_now(out)
    return out

def _film_pos(pkg):
    time.sleep(1)
    r = tv("pos", pkg).strip()
    return int(r) if r.isdigit() else None

def _film_check(pkg, at0):
    """The film should go on from where it was paused; some apps (Prime) reload from another point: log it."""
    if at0 is None: return
    time.sleep(8)
    at1 = _film_pos(pkg)
    if at1 is None: cam_log(f"film position after the clips: unknown (was {at0}s)"); return
    off = at1 - at0 - 9
    cam_log(f"film position: {at0}s before, {at1}s after" + (f" (jumped {off:+d}s)" if abs(off) > 30 else ""))

clip_seen = [0.0]   # when the last new clip arrived
GATHER_QUIET, GATHER_MAX = 8, 15   # a clip waited a minute for the other cameras' clips (he asked then «دقيقة واحدة»); every camera
# comes from memory now and an event is shown once, so the TV doesn't wait (Dec 15 «الاحداث… بتتاخر… ٤ دقايق»)

def _watching():
    """Something other than the clip player is playing on the TV right now (a person put something on)."""
    p = tv("playing")
    return bool(p) and not p.startswith("org.videolan")

tv_told = [0]
def tv_unreachable(why):
    """The TV did not wake for a camera clip: find it again (its IP can change after a power cut), else tell the owner."""
    if time.time() - tv_told[0] < 6 * 3600: return
    tv_told[0] = time.time()
    def go():
        result, sid = run_claude(
            f"كليب كاميرا كان المفروض يشتغل على التلفزيون، بس `tv on` مانجحش (الرد: «{(why or 'مفيش رد')[-150:]}»). "
            "ده بيحصل غالباً بعد قطع الكهربا: التلفزيون بيبقى مقفول خالص ومش على الشبكة، أو أخد IP جديد من الراوتر. "
            "1) دوّر على التلفزيون في الشبكة (الـ MAC في /data/tv_mac، وجدول الراوتر/الـ leases زي ما اتعمل أول مرة). "
            "لو IP اتغيّر حدّث /data/tv_ip، وجرّب `tv on` و`tv status`. "
            "2) لو مش لاقيه على الشبكة خالص: هو محتاج يتشغّل بالريموت مرة. ولو فيه إعداد في التلفزيون يخليه يفضل على الشبكة وهو مقفول "
            "(زي Network standby أو التشغيل عن طريق الشبكة)، قوله يفعّله وفين بالظبط. "
            "في الآخر قوله في جملتين: التلفزيون رجع ولا لأ، ولو لأ يعمل إيه.", mode="command")
        cam_log("TV unreachable: " + result[:200])
        report(result, sid, "التلفزيون")
    threading.Thread(target=go, daemon=True).start()

PERSON_DONE = "/data/person_tv.done"   # the face script also covers «person detected» (asked once, by the owner)

def person_setup():
    result, sid = run_claude(
        "مهمة طلبها صاحب البيت: زي ما كليب الوش بيشتغل على التلفزيون، عايز كمان لما كاميرا تلقط «Person detected» (شخص، مش وش بس) "
        f"الكليب بتاعه يشتغل على التلفزيون بنفس الطريقة. اقرا {CAM_NOTES} و{FACE_SCRIPT}. "
        f"1) عدّل {FACE_SCRIPT} عشان يطلّع كمان أحداث الشخص (person/human/body detection) الجديدة بنفس الشكل: ينسخ الكليب لـ {CLIPS}/ ويطبع اسمه بس. "
        "ماتطلّعش نفس الحدث مرتين، ولو حدث شخص وحدث وش لنفس اللحظة على نفس الكاميرا اطبع كليب واحد بس، "
        "وبحد أقصى كليب شخص واحد لكل كاميرا كل دقيقتين (عشان اللي بيعدّي قدام الكاميرا مايشغّلش التلفزيون كل شوية). "
        "أول تشغيل بعد التعديل مايطبعش أحداث قديمة، والسكربت لازم يفضل يخلص في أقل من 8 ثواني. "
        "لو Surveillance Camera مابيسجّلش أحداث شخص أصلاً، شوف لو ينفع يتفعّل من إعداداته، ولو محتاج صاحب البيت يفعّله قوله فين بالظبط. "
        f"2) جرّب: خد آخر كليب شخص متسجّل فعلاً وانسخه لـ {CLIPS}/ وشغّل `python3 /app/face_test.py 1` واتأكد إنه اشتغل على التلفزيون ورجع زي ما كان. "
        f"3) ضيف اللي عملته في {CAM_NOTES}. في الآخر قول في جملتين اشتغل ولا ناقص إيه.",
        mode="command")
    open(PERSON_DONE, "w").write(time.strftime("%F %T"))
    cam_log("person setup: " + result[:300])
    report(result, sid, "الكاميرات")

ROUTER_PROBE = "/data/router_probe_v1"
# one-time router steps, run once each (by name) after an update: the cloud Claude ships the next round as a new name.
# The owner asked to find why the router's usage history is wiped and to set its NTP (Dec 10).
ROUTER_STEPS = [
    ("r2-read", [
        ("date", "date; date -u; cat /proc/uptime; echo TZ=$TZ; cat /etc/TZ 2>/dev/null"),
        ("time", "nvram show 2>/dev/null | grep -E '^(ntp|time_|ntpc|svc_ready|sw_mode|firmver|buildno|extendno|productid|jffs2|rstats_new|reboot_time|reboot_schedule)' | head -40"),
        ("syslog", "cat /jffs/syslog.log-1 /jffs/syslog.log /tmp/syslog.log 2>/dev/null | grep -i -E 'ntp|time|clock|bwdpi|traffic|rstats|sqlite|database|jffs|corrupt|reboot|start' | tail -80"),
        ("ta", "ls -la --full-time /jffs/.sys/TrafficAnalyzer/ /jffs/tomato_rstats* 2>&1; ls -la /tmp/bwdpi/ 2>&1 | head -30"),
    ]),
    ("r3-who", [   # he asked who used the 75 GB: what is left to tell it
        ("names", "cat /var/lib/misc/dnsmasq.leases; nvram get custom_clientlist | tr '<' '\\n' | head -40"),
        ("wan", "cat /proc/uptime; grep -E 'eth|ppp|wan|vlan' /proc/net/dev"),
    ]),
    # The cause: the router has no clock battery. After a power cut it starts at Jan 1 2024 until NTP answers
    # (syslog: «ntp sync fail» for minutes, then «time disparity of 1547416 minutes»), and Traffic Analyzer
    # and the monthly counter throw away history that looks like it is from the future. Fix: save the time
    # every 15 min to /jffs (only once NTP is synced) and set it back first thing at boot (Merlin init-start).
    ("r4b-clock", [   # r4 found the router unreachable (it was restarting, no internet): again

        ("before", "ls -la /jffs/scripts/ 2>&1; for f in /jffs/scripts/init-start /jffs/scripts/services-start; do echo \"== $f\"; cat $f 2>&1; done"),
        ("init", "f=/jffs/scripts/init-start; mkdir -p /jffs/scripts; [ -f $f ] || printf '#!/bin/sh\\n' > $f; "
                 "grep -q savedtime $f || printf '%s\\n' '# savedtime: no clock battery, start from the last saved time, not 2024 (keeps the usage history)' "
                 "'[ -s /jffs/savedtime ] && date -u -s \"$(cat /jffs/savedtime)\"' >> $f; chmod +x $f; cat $f"),
        ("save", "printf '%s\\n' '#!/bin/sh' '# savedtime: the time, saved for the next boot (only once NTP has synced)' "
                 "'[ \"$(nvram get ntp_ready)\" = 1 ] && date -u \"+%Y-%m-%d %H:%M:%S\" > /jffs/savedtime' > /jffs/scripts/savedtime.sh; "
                 "chmod +x /jffs/scripts/savedtime.sh; cat /jffs/scripts/savedtime.sh"),
        ("svc", "f=/jffs/scripts/services-start; [ -f $f ] || printf '#!/bin/sh\\n' > $f; "
                "grep -q savedtime $f || echo 'cru a savedtime \"*/15 * * * * /jffs/scripts/savedtime.sh\"' >> $f; chmod +x $f; cat $f; "
                "cru a savedtime '*/15 * * * * /jffs/scripts/savedtime.sh'; cru l"),
        ("now", "/jffs/scripts/savedtime.sh; cat /jffs/savedtime; date -u"),
        ("ntp", "nvram set ntp_server1=time.google.com; nvram commit; service restart_ntpd; sleep 5; nvram get ntp_server0; nvram get ntp_server1; nvram get ntp_ready; date -u"),
        ("test", "d=$(cat /jffs/savedtime); echo saved=$d; date -u -d \"$d\" +%s 2>&1 || echo 'date -d not supported'"),
    ]),
    ("r5-check", [   # r4 ran while the house had no internet (its report never came): read back what it left
        ("files", "ls -la /jffs/scripts/; for f in init-start services-start savedtime.sh; do echo \"== $f\"; cat /jffs/scripts/$f; done; echo == saved; cat /jffs/savedtime; date -u"),
        ("cron", "cru l"),
        ("ntp", "nvram get ntp_server0; nvram get ntp_server1; nvram get ntp_ready"),
    ]),
    # Dec 10, he asked: fix the VPN (it worked well before) and find why the router restarts so often
    ("r6-vpn-boots", [
        ("vpn", "nvram show 2>/dev/null | grep -E '^vpn_client1_(addr|port|proto|desc|state|errno|enforce|rgw|if|crypt|cipher|ncp|comp|connretry|adns|userauth|useronly)=' ; nvram get vpn_clientx_eas"),
        ("vpnlog", "cat /jffs/syslog.log-1 /jffs/syslog.log 2>/dev/null | grep -E 'ovpn-client1|vpnclient1' | grep -E 'Initialization Sequence Completed|AUTH_FAILED|Peer Connection Initiated|Connection reset|Restart pause|exiting|TLS Error|resolve' | tail -25"),
        ("boots", "cat /jffs/syslog.log-1 /jffs/syslog.log 2>/dev/null | grep -E 'Rebooting|notify_rc reboot|kernel: Linux version|start_firmware|watchdog|NETDEV|Out of memory|Killed process|wanduck.*restart_wan|syslogd started' | tail -30; cat /proc/uptime"),
        ("bootlog", "f=/jffs/scripts/init-start; grep -q bootlog $f || printf '%s\\n' '# bootlog: why it started (saved time vs now: a gap = power off; the last syslog lines before)' "
                    "'mkdir -p /jffs/bootlog; echo \"boot $(date -u) saved=$(cat /jffs/savedtime 2>/dev/null)\" >> /jffs/bootlog/boots.txt; tail -40 /jffs/syslog.log > /jffs/bootlog/last-$(date +%m%d%H%M).log 2>/dev/null; ls -t /jffs/bootlog/last-* | tail -n +15 | xargs rm -f 2>/dev/null' >> $f; cat $f"),
    ]),    # Dec 11, he asked: Traffic Analyzer should open on «Monthly» ending on the next 15th (his bill cycle) by default.
    # The page is in the firmware (read-only): a copy with those two defaults is bind-mounted over it at each boot.
    ("r9-ta-bill", [
        ("script", "cat > /jffs/scripts/ta-default.sh <<'TAEOF'\n#!/bin/sh\n# ta-default: Traffic Analyzer opens on Monthly, ending on the next 15th (his internet month runs 15 -> 15)\nsrc=/www/TrafficAnalyzer_Statistic.asp; dst=/tmp/ta_stat.asp\ngrep -q ta_bill $src && exit 0\nsed -e 's|^var time = new Date();$|var time = new Date(); /* ta_bill */ if (time.getDate() >= 15) time.setMonth(time.getMonth() + 1, 15); else time.setDate(15); time.setHours(23);|' \\\n    -e 's|<option value=\"monthly\">|<option value=\"monthly\" selected>|' \\\n    -e 's|<option value=\"daily\" selected>|<option value=\"daily\">|' $src > $dst\ngrep -q ta_bill $dst && mount -o bind $dst $src\nTAEOF\nchmod +x /jffs/scripts/ta-default.sh; cat /jffs/scripts/ta-default.sh"),
        ("boot", "f=/jffs/scripts/services-start; grep -q ta-default $f || echo '/jffs/scripts/ta-default.sh' >> $f; cat $f"),
        ("run", "/jffs/scripts/ta-default.sh; mount | grep -c TrafficAnalyzer_Statistic; grep -n -E 'ta_bill|value=\"monthly\"|value=\"daily\"' /www/TrafficAnalyzer_Statistic.asp"),
    ]),
    # Dec 11: the page still opened on the last 24 hours (its start-up asks for 24 h whatever is picked), and he
    # wants the history kept whatever happens: the firmware deleted TrafficAnalyzer.db twice on Dec 10-11
    ("r10-ta-keep", [
        ("page", 'cat > /jffs/scripts/ta-default.sh <<\'TAEOF\'\n#!/bin/sh\n# ta-default: Traffic Analyzer opens on Monthly, ending on the next 15th (his internet month runs 15 -> 15)\nsrc=/www/TrafficAnalyzer_Statistic.asp; dst=/tmp/ta_stat.asp\numount $src 2>/dev/null\nsed -e \'s|^var time = new Date();$|var time = new Date(); /* ta_bill */ if (time.getDate() >= 15) time.setMonth(time.getMonth() + 1, 15); else time.setDate(15); time.setHours(23);|\' \\\n    -e \'s|<option value="monthly">|<option value="monthly" selected>|\' \\\n    -e \'s|<option value="daily" selected>|<option value="daily">|\' \\\n    -e \'s|^get_every_client_data("all", "detail", "24", date_second, date_string);.*$|switch_date_type(document.getElementById("duration_option")); /* ta_bill: opens on the picked period */|\' \\\n    -e \'s|^get_wan_data("all", "hour", "24", date_second, date_string);$||\' $src > $dst\ngrep -q ta_bill $dst && mount -o bind $dst $src\nTAEOF\nchmod +x /jffs/scripts/ta-default.sh; cat /jffs/scripts/ta-default.sh'),
        ("keep", 'cat > /jffs/scripts/ta-keep.sh <<\'TAEOF\'\n#!/bin/sh\n# ta-keep: Traffic Analyzer throws its whole history away when it finds a half-written file (a power cut, or its\n# writer stopped mid-write: Dec 10 17:27 and Dec 11 03:00). Every hour: put back what it lost from the last good\n# copy (the last 45 days), then save a fresh copy.\ndb=/jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db; bk=/jffs/ta_backup.db\n[ -s $db ] || exit 0\nif [ -s $bk ]; then\n  cut=$(( $(date +%s) - 45*86400 ))\n  n0=$(sqlite3 $db "select count(*) from traffic")\n  sqlite3 $db "attach \'$bk\' as b; insert into main.traffic select * from b.traffic where timestamp >= $cut and timestamp < (select ifnull(min(timestamp), 9999999999) from main.traffic);" || exit 1\n  n1=$(sqlite3 $db "select count(*) from traffic")\n  [ "$n1" != "$n0" ] && logger -t ta-keep "put back $((n1 - n0)) rows Traffic Analyzer had lost"\nfi\nsqlite3 $db ".backup /jffs/ta_backup.tmp" && mv /jffs/ta_backup.tmp $bk\nTAEOF\nchmod +x /jffs/scripts/ta-keep.sh; cat /jffs/scripts/ta-keep.sh'),
        ("boot", "f=/jffs/scripts/services-start; grep -q ta-keep $f || echo 'cru a takeep \"30 * * * * /jffs/scripts/ta-keep.sh\"' >> $f; cat $f; cru a takeep '30 * * * * /jffs/scripts/ta-keep.sh'; cru l"),
        ("run", "/jffs/scripts/ta-default.sh; mount | grep -c TrafficAnalyzer_Statistic; grep -n ta_bill /www/TrafficAnalyzer_Statistic.asp; /jffs/scripts/ta-keep.sh; ls -l /jffs/ta_backup.db; sqlite3 /jffs/ta_backup.db 'select count(*), min(timestamp), max(timestamp) from traffic'"),
    ]),
    ("r11-ta-keep15", [   # he asked (Dec 11): lose nothing, check every 15 minutes
        ("keep", 'cat > /jffs/scripts/ta-keep.sh <<\'TAEOF\'\n#!/bin/sh\n# ta-keep: Traffic Analyzer throws its whole history away when it finds a half-written file (a power cut, or its\n# writer stopped mid-write: Dec 10 17:27 and Dec 11 03:00). Every 15 min: put back what it lost from the last good\n# copy (the last 45 days), then save a fresh copy when its file changed (it writes hourly; fewer flash writes).\ndb=/jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db; bk=/jffs/ta_backup.db\n[ -s $db ] || exit 0\nif [ -s $bk ]; then\n  cut=$(( $(date +%s) - 45*86400 ))\n  n0=$(sqlite3 $db "select count(*) from traffic")\n  sqlite3 $db "attach \'$bk\' as b; insert into main.traffic select * from b.traffic where timestamp >= $cut and timestamp < (select ifnull(min(timestamp), 9999999999) from main.traffic);" || exit 1\n  n1=$(sqlite3 $db "select count(*) from traffic")\n  [ "$n1" != "$n0" ] && logger -t ta-keep "put back $((n1 - n0)) rows Traffic Analyzer had lost"\nfi\n[ $bk -nt $db ] || { sqlite3 $db ".backup /jffs/ta_backup.tmp" && mv /jffs/ta_backup.tmp $bk; }\nTAEOF\nchmod +x /jffs/scripts/ta-keep.sh; cat /jffs/scripts/ta-keep.sh'),
        ("boot", "f=/jffs/scripts/services-start; sed -i '/ta-keep/d' $f; echo 'cru a takeep \"5,20,35,50 * * * * /jffs/scripts/ta-keep.sh\"' >> $f; cat $f; cru d takeep; cru a takeep '5,20,35,50 * * * * /jffs/scripts/ta-keep.sh'; cru l"),
        ("run", "/jffs/scripts/ta-keep.sh; ls -l /jffs/ta_backup.db; sqlite3 /jffs/ta_backup.db 'select count(*), min(timestamp), max(timestamp) from traffic'"),
    ]),
    # Dec 11, he asked: check every quarter hour who pulls a lot (Traffic Analyzer writes only hourly)
    ("r12-cc-acct", [
        ("script", 'cat > /jffs/scripts/cc-acct.sh <<\'TAEOF\'\n#!/bin/sh\n# cc-acct: counts each home device\'s bytes (rules with no target: nothing is blocked or changed) for the NAS\'s\n# quarter-hour check of who pulls a lot. Called by the NAS; puts its chain back after a firewall restart.\niptables -nL CCACCT >/dev/null 2>&1 || iptables -N CCACCT\niptables -C FORWARD -j CCACCT 2>/dev/null || iptables -I FORWARD 1 -j CCACCT\npre=$(nvram get lan_ipaddr | cut -d. -f1-3).\nfor ip in $(awk \'{print $3}\' /var/lib/misc/dnsmasq.leases) $(awk \'NR>1 && $3=="0x2" {print $1}\' /proc/net/arp); do\n  case "$ip" in "$pre"*) ;; *) continue ;; esac\n  iptables -C CCACCT -d $ip 2>/dev/null || iptables -A CCACCT -d $ip\n  iptables -C CCACCT -s $ip 2>/dev/null || iptables -A CCACCT -s $ip\ndone\niptables -nvxL CCACCT\nTAEOF\nchmod +x /jffs/scripts/cc-acct.sh; cat /jffs/scripts/cc-acct.sh'),
        ("run", "sh /jffs/scripts/cc-acct.sh | head -8; iptables -nL FORWARD --line-numbers | head -4"),
    ]),
    # Dec 11, he asked: the Traffic Analyzer page should be current every 10 minutes, not hourly
    ("r13-ta-live", [
        ("live", 'cat > /jffs/scripts/cc-live.sh <<\'TAEOF\'\n#!/bin/sh\n# cc-live: Traffic Analyzer writes only on the hour. Every 10 minutes this puts the hour so far into it, from the\n# router\'s own per-device counters (CCACCT, made by cc-acct.sh), as one row per device named "Live (this hour)";\n# the rows are replaced each time and removed on the hour, when Traffic Analyzer writes the real hour.\ndb=/jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db; snap=/tmp/cc_live.snap; app="Live (this hour)"\ncur() { iptables -nvxL CCACCT 2>/dev/null | awk \'NR>2 { if ($7 == "0.0.0.0/0") d[$8] += $2; else u[$7] += $2 } END { for (i in d) print i, d[i], u[i] + 0 }\'; }\n[ -s $db ] || exit 0\ncase "$1" in\n  snap)\n    cur > $snap\n    sqlite3 $db "delete from traffic where app_name = \'$app\';" ;;\n  update)\n    [ -s $snap ] || { cur > $snap; exit 0; }\n    cur > /tmp/cc_live.cur\n    awk -v app="$app" -v now=$(date +%s) \'\n      FILENAME == ARGV[1] { sd[$1] = $2; su[$1] = $3; next }\n      FILENAME == ARGV[2] { if ($4 ~ /:/) mac[$1] = toupper($4); next }\n      { d = $2 - sd[$1]; u = $3 - su[$1]; if (d < 0) d = $2; if (u < 0) u = $3\n        if (($1 in mac) && d + u > 0) printf "insert into traffic values(\\047%s\\047,\\047%s\\047,\\047General\\047,%d,%.0f,%.0f);\\n", mac[$1], app, now, d, u }\n    \' $snap /proc/net/arp /tmp/cc_live.cur > /tmp/cc_live.sql\n    { echo "begin;"; echo "delete from traffic where app_name = \'$app\';"; cat /tmp/cc_live.sql; echo "commit;"; } | sqlite3 $db ;;\nesac\nTAEOF\nchmod +x /jffs/scripts/cc-live.sh; cat /jffs/scripts/cc-live.sh'),
        ("keep", 'cat > /jffs/scripts/ta-keep.sh <<\'TAEOF\'\n#!/bin/sh\n# ta-keep: Traffic Analyzer throws its whole history away when it finds a half-written file (a power cut, or its\n# writer stopped mid-write: Dec 10 17:27 and Dec 11 03:00). Every 15 min: put back what it lost from the last good\n# copy (the last 45 days), then save a fresh copy when its file changed (it writes hourly; fewer flash writes).\ndb=/jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db; bk=/jffs/ta_backup.db\n[ -s $db ] || exit 0\nif [ -s $bk ]; then\n  cut=$(( $(date +%s) - 45*86400 ))\n  n0=$(sqlite3 $db "select count(*) from traffic")\n  sqlite3 $db "attach \'$bk\' as b; insert into main.traffic select * from b.traffic where app_name != \'Live (this hour)\' and timestamp >= $cut and timestamp < (select ifnull(min(timestamp), 9999999999) from main.traffic);" || exit 1\n  n1=$(sqlite3 $db "select count(*) from traffic")\n  [ "$n1" != "$n0" ] && logger -t ta-keep "put back $((n1 - n0)) rows Traffic Analyzer had lost"\nfi\n[ $bk -nt $db ] || { sqlite3 $db ".backup /jffs/ta_backup.tmp" && mv /jffs/ta_backup.tmp $bk; }\nTAEOF\nchmod +x /jffs/scripts/ta-keep.sh; cat /jffs/scripts/ta-keep.sh'),
        ("boot", "f=/jffs/scripts/services-start; sed -i '/cc-live/d' $f; echo 'cru a cclive0 \"0 * * * * /jffs/scripts/cc-live.sh snap\"' >> $f; echo 'cru a cclive \"10,20,30,40,50 * * * * /jffs/scripts/cc-live.sh update\"' >> $f; cat $f; cru a cclive0 '0 * * * * /jffs/scripts/cc-live.sh snap'; cru a cclive '10,20,30,40,50 * * * * /jffs/scripts/cc-live.sh update'; cru l"),
        ("run", "sh /jffs/scripts/cc-acct.sh >/dev/null; [ -s /tmp/cc_live.snap ] || /jffs/scripts/cc-live.sh snap; sleep 5; /jffs/scripts/cc-live.sh update; cat /tmp/cc_live.sql | head -5; sqlite3 /jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db \"select count(*), sum(tx+rx)/1000000 from traffic where app_name = 'Live (this hour)'\""),
    ]),
    # Dec 11, he asked: three devices show «New device» in the DHCP list; give each the host name he set for it there
    # (dhcp_staticlist's host field) as its client name (custom_clientlist), so no name is written here
    ("r14-names", [
        ("names", r"""s=$(nvram get dhcp_staticlist); c=$(nvram get custom_clientlist)
n=$(awk -v s="$s" -v c="$c" -v want="AC:A2:13:7C:1B:BD E0:AA:96:15:05:6E 6C:1F:F7:A9:5D:14" 'BEGIN {
  split(want, W, " "); for (i in W) Want[W[i]] = 1
  ns = split(s, A, "<"); for (i = 2; i <= ns; i++) { split(A[i], f, ">"); m = toupper(f[1]); h = f[4]; if ((m in Want) && h != "") H[m] = h }
  nc = split(c, B, "<"); out = ""
  for (i = 2; i <= nc; i++) { k = split(B[i], f, ">"); m = toupper(f[2]); if (m in H) { f[1] = H[m]; done[m] = 1 }
    e = f[1]; for (j = 2; j <= k; j++) e = e ">" f[j]; out = out "<" e }
  for (m in H) if (!(m in done)) out = out "<" H[m] ">" m ">0>0>>"
  print out }')
[ -n "$n" ] && [ "$n" != "$c" ] && nvram set custom_clientlist="$n" && nvram commit
nvram get custom_clientlist | tr '<' '\n' | grep -i -E 'AC:A2:13:7C:1B:BD|E0:AA:96:15:05:6E|6C:1F:F7:A9:5D:14'; echo "entries: $(nvram get custom_clientlist | tr '<' '\n' | grep -c '>')" """),
    ]),
    # Dec 11 16:02 power cut (4 min): read-only check that everything on the router came back
    ("r15-after-cut", [
        ("clock", "date; uptime; nvram get ntp_ready"),
        ("cru", "cru l"),
        ("acct", "iptables -nL FORWARD --line-numbers | head -3; echo rules: $(iptables -nL CCACCT | tail -n +3 | wc -l)"),
        ("ta", "ls -la /jffs/.sys/TrafficAnalyzer/ /jffs/ta_backup.db; sqlite3 /jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db \"select count(*), datetime(min(timestamp),'unixepoch','localtime'), datetime(max(timestamp),'unixepoch','localtime') from traffic where app_name != 'Live (this hour)'\"; grep -E 'ta-keep|BWANA|remove TrafficAnalyzer' /tmp/syslog.log | tail -6"),
        ("page", "mount | grep -c ta_stat; grep -c 'switch_date_type' /tmp/ta_stat.asp"),
        ("vpn", "nvram get vpn_client1_state; ip route show table ovpnc1 | head -2; ping -c2 -W3 8.8.8.8 | tail -1"),
        ("names", "nvram get custom_clientlist | tr '<' '\\n' | grep -c '>'"),
    ]),
    # after the power cut: the Monthly page — check it is on, and put it back by itself every 15 min if it isn't
    ("r16-ta-page-heal", [
        ("check", "mount | grep -c TrafficAnalyzer_Statistic; grep -c ta_bill /www/TrafficAnalyzer_Statistic.asp"),
        ("heal", "f=/jffs/scripts/services-start; sed -i '/tapage/d' $f; echo 'cru a tapage \"*/15 * * * * grep -q ta_bill /www/TrafficAnalyzer_Statistic.asp || /jffs/scripts/ta-default.sh\"' >> $f; cru a tapage '*/15 * * * * grep -q ta_bill /www/TrafficAnalyzer_Statistic.asp || /jffs/scripts/ta-default.sh'; grep -q ta_bill /www/TrafficAnalyzer_Statistic.asp || /jffs/scripts/ta-default.sh; cru l | grep tapage; grep -c ta_bill /www/TrafficAnalyzer_Statistic.asp"),
    ]),
    # Dec 11, he asked: block Windows Update on the router (it pulls a lot). dnsmasq answers 0.0.0.0 for its hosts
    # (and their subdomains) for every device; ctldl (certificate lists) stays open so HTTPS doesn't slow down.
    # Undo: delete the lines between the markers in /jffs/configs/dnsmasq.conf.add and `service restart_dnsmasq`.
    ("r17-block-wu", [
        ("before", "nvram get jffs2_scripts; echo adns=$(nvram get vpn_client1_adns) dnsfilter=$(nvram get dnsfilter_enable_x); iptables -t nat -nL | grep -c -i dnsvpn; cat /jffs/configs/dnsmasq.conf.add 2>/dev/null"),
        ("write", "mkdir -p /jffs/configs; f=/jffs/configs/dnsmasq.conf.add; touch $f; sed -i '/# cc-block-wu start/,/# cc-block-wu end/d' $f; "
                  "printf '%s\\n' '# cc-block-wu start (he asked: no Windows Update, Dec 11)' "
                  "'address=/windowsupdate.com/0.0.0.0' 'address=/update.microsoft.com/0.0.0.0' 'address=/windowsupdate.microsoft.com/0.0.0.0' "
                  "'address=/delivery.mp.microsoft.com/0.0.0.0' 'address=/do.dsp.mp.microsoft.com/0.0.0.0' 'address=/wustat.windows.com/0.0.0.0' "
                  "'address=/windowsupdate.com/::' 'address=/update.microsoft.com/::' 'address=/delivery.mp.microsoft.com/::' "
                  "'server=/ctldl.windowsupdate.com/#' '# cc-block-wu end' >> $f; cat $f; service restart_dnsmasq; sleep 4; pidof dnsmasq"),
        ("test", "for h in download.windowsupdate.com sls.update.microsoft.com tlu.dl.delivery.mp.microsoft.com kv601.prod.do.dsp.mp.microsoft.com ctldl.windowsupdate.com www.microsoft.com google.com; do echo \"$h -> $(nslookup $h 127.0.0.1 2>/dev/null | awk '/^Address/ && NR>2 {print $NF}' | head -2 | tr '\\n' ' ')\"; done"),
    ]),
    # Dec 11: (1) Windows Update's addresses change a lot: a block list by address too (cc-wu.sh, ipset ccwu, 3 days
    # each, filled by the NAS every quarter); (2) the house's usage by plain names: cc-flows.sh every minute adds up
    # each device's bytes per remote address and dnsmasq logs the names it answers (to /tmp/ccdns.log, emptied each
    # minute by cc-flows). The NAS keeps both scripts up to date itself (_sync_router_scripts).
    ("r18-names-wu", [
        ("dnsvpn", "iptables -t nat -S | grep -i -E 'dnsvpn|dport 53' | head; echo rgw=$(nvram get vpn_client1_rgw) ipv6=$(nvram get ipv6_service) wan=$(nvram get wan0_ipaddr); curl -s -m 15 -o /dev/null -w 'curl-https=%{http_code}\\n' https://ntfy.sh/; nslookup download.windowsupdate.com 1.1.1.1 | tail -3; cat /tmp/resolv.dnsmasq 2>/dev/null | head -4"),
        ("install", "\n".join(f"cat > /jffs/scripts/{fn} <<'CCEOF'\n" + router_scripts.SCRIPTS[fn] + "CCEOF\nchmod +x /jffs/scripts/" + fn
                               for fn in ("cc-wu.sh", "cc-flows.sh")) + "\nmd5sum /jffs/scripts/cc-*.sh"),
        ("dnslog", "f=/jffs/configs/dnsmasq.conf.add; sed -i '/# cc-dnslog start/,/# cc-dnslog end/d' $f; "
                   "printf '%s\\n' '# cc-dnslog start (names for the usage page; cc-flows.sh empties it every minute)' 'log-queries=extra' 'log-facility=/tmp/ccdns.log' '# cc-dnslog end' >> $f; "
                   "service restart_dnsmasq; sleep 4; pidof dnsmasq; nslookup youtube.com 127.0.0.1 >/dev/null 2>&1; sleep 1; tail -3 /tmp/ccdns.log"),
        ("boot", "f=/jffs/scripts/services-start; sed -i '/ccflows\\|cc-wu/d' $f; echo 'cru a ccflows \"* * * * * sh /jffs/scripts/cc-flows.sh tick\"' >> $f; "
                 "echo 'sh /jffs/scripts/cc-wu.sh ensure' >> $f; cru a ccflows '* * * * * sh /jffs/scripts/cc-flows.sh tick'; cru l | grep ccflows; tail -3 $f"),
        ("run", "sh /jffs/scripts/cc-flows.sh tick; sleep 30; sh /jffs/scripts/cc-flows.sh tick; echo acc: $(wc -l < /tmp/ccflows.acc); sort -k3 -nr /tmp/ccflows.acc | head -5; "
                "echo map: $(wc -l < /tmp/ccdns.map); tail -3 /tmp/ccdns.map; sh /jffs/scripts/cc-wu.sh resolve; sh /jffs/scripts/cc-wu.sh ensure; iptables -nL FORWARD --line-numbers | head -4"),
    ]),
    ("r19-dualwan", [   # read-only: the two lines (dual WAN, he said Dec 12: 140 GB + 225 GB, the router moves to the other when one runs out)
        ("cfg", "for k in wans_dualwan wans_mode wans_lb_ratio wans_standby wan_primary wandog_enable wandog_target wandog_maxfail wans_routing_enable; do echo $k=$(nvram get $k); done; "
                "for u in 0 1; do for k in proto ifname pppoe_ifname state_t sbstate_t auxstate_t ipaddr gateway dns hwaddr; do echo wan${u}_$k=$(nvram get wan${u}_$k); done; done"),
        ("ifs", "for i in $(ls /sys/class/net); do echo $i $(cat /sys/class/net/$i/statistics/rx_bytes) $(cat /sys/class/net/$i/statistics/tx_bytes) $(cat /sys/class/net/$i/operstate); done; ip route | head -12; ip rule | head -12"),
        ("log", "cat /jffs/syslog.log-1 /jffs/syslog.log 2>/dev/null | grep -i -E 'wan|dualwan|failover|wanduck|dsl|usb.*modem' | grep -v -E 'dnsmasq.*query' | tail -60"),
        ("wan", "sh /jffs/scripts/cc-wan.sh show 2>&1 | head -20"),
    ]),
    # Dec 15 he sent the page all 0: on the 15th «the next 15th» is a month on (16/12-15/1, nothing yet); his month
    # ends on the 14th, so the page ends there (15/12-14/1 on the 15th, 15/11-14/12 on the 14th)
    ("r21-ta-14th", [
        ("page", 'cat > /jffs/scripts/ta-default.sh <<\'TAEOF\'\n#!/bin/sh\n# ta-default: Traffic Analyzer opens on Monthly, ending on the 14th, the last day of his month (Dec 15: ending on the next 15th, the 15th itself showed the month to come, all 0) (his internet month runs 15 -> 15)\nsrc=/www/TrafficAnalyzer_Statistic.asp; dst=/tmp/ta_stat.asp\numount $src 2>/dev/null\nsed -e \'s|^var time = new Date();$|var time = new Date(); /* ta_bill */ if (time.getDate() >= 15) time.setMonth(time.getMonth() + 1, 14); else time.setDate(14); time.setHours(23);|\' \\\n    -e \'s|<option value="monthly">|<option value="monthly" selected>|\' \\\n    -e \'s|<option value="daily" selected>|<option value="daily">|\' \\\n    -e \'s|^get_every_client_data("all", "detail", "24", date_second, date_string);.*$|switch_date_type(document.getElementById("duration_option")); /* ta_bill: opens on the picked period */|\' \\\n    -e \'s|^get_wan_data("all", "hour", "24", date_second, date_string);$||\' $src > $dst\ngrep -q ta_bill $dst && mount -o bind $dst $src\nTAEOF\nchmod +x /jffs/scripts/ta-default.sh; cat /jffs/scripts/ta-default.sh'),
        ("run", "/jffs/scripts/ta-default.sh; mount | grep -c TrafficAnalyzer_Statistic; grep -n ta_bill /www/TrafficAnalyzer_Statistic.asp | cut -c1-200"),
    ]),
    ("r20-wifi", [   # read-only: Dec 12 from ~10:08 the Wi-Fi devices (cameras, Yasmina, Mac, printer, TV) couldn't log in
        # and the router's crond had stopped at ~06:00 (no minute tick: line counts at 0, name counts stuck)
        ("ps", "ps w | grep -E 'crond|dnsmasq|nas|eapd|hostapd|wlceventd|wpa' | grep -v grep; echo cru=$(cru l | wc -l); uptime"),
        ("wl", "for i in $(nvram get wl_ifnames); do echo == $i up=$(wl -i $i isup) "
               "assoc=$(wl -i $i assoclist 2>/dev/null | wc -l) autho=$(wl -i $i autho_sta_list 2>/dev/null | wc -l); done; "
               "for k in wl0_akm wl1_akm wl0_crypto wl1_crypto wl0_auth_mode_x wl1_auth_mode_x wl0_radio wl1_radio; do echo $k=$(nvram get $k); done"),
        ("log", "cat /jffs/syslog.log-1 /jffs/syslog.log 2>/dev/null | grep -i -E 'wlc|eapd|nas|hostapd|auth|crond|dnsmasq-dhcp.*(DHCPNAK|no address)|kernel.*(oom|killed)' "
                "| grep -v -E 'dnsmasq.*query|ntfy' | tail -50"),
        # what the «اوقفه» jobs blocked so far (Dec 12: Google Drive / Photos on the Mac), for the app's «الحاجات الممنوعة» list
        ("blocks", "iptables -S FORWARD | grep -v -E '^-P|CCACCT' | head -40; ipset -n list; "
                   "grep -v '^#' /jffs/configs/dnsmasq.conf.add 2>/dev/null | grep -v '^$' | head -60; "
                   "for f in firewall-start nat-start services-start; do echo == $f; grep -v '^#' /jffs/scripts/$f 2>/dev/null | head -30; done; ls /jffs/scripts"),
    ]),
]
ROUTER_EXTRA = {"r3-who": [("nas_dev", ["ssh", "nas", "cat /proc/uptime; cat /proc/net/dev"])],
                "r15-after-cut": [("nas", ["ssh", "nas", "uptime; df -h /volume1 | tail -1; docker ps -a --format '{{.Names}} {{.Status}}' | grep -v ' Up ' ; echo up: $(docker ps -q | wc -l)"])]}

def _ta_today():
    """Per device and top apps from the router's Traffic Analyzer db (what is still there)."""
    import sqlite3
    raw = subprocess.run(["ssh", "router", "cat /jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db"], capture_output=True, timeout=120).stdout
    open("/tmp/ta.db", "wb").write(raw)
    c = sqlite3.connect("/tmp/ta.db")
    dev = c.execute("select lower(mac), round(sum(tx+rx)/1e6), min(timestamp), max(timestamp) from traffic group by 1 order by 2 desc limit 15").fetchall()
    apps = c.execute("select lower(mac), app_name, round(sum(tx+rx)/1e6) from traffic group by 1,2 order by 3 desc limit 25").fetchall()
    hours = c.execute("select strftime('%H', timestamp, 'unixepoch'), round(sum(tx+rx)/1e6) from traffic group by 1 order by 1").fetchall()
    return {"dev_MB": dev, "apps_MB": apps, "hours_MB": hours}

def usage_month():
    """Per device since the 1st of the month from the router's Traffic Analyzer (what survived), with names, to -diag."""
    try:
        import sqlite3
        raw = subprocess.run(["ssh", "router", "cat /jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db"], capture_output=True, timeout=120).stdout
        open("/tmp/ta.db", "wb").write(raw)
        names = {}
        for ln in subprocess.run(["ssh", "router", "cat /var/lib/misc/dnsmasq.leases; nvram get custom_clientlist | tr '<' '\\n'"], capture_output=True, text=True, timeout=30).stdout.splitlines():
            f = ln.split()
            if len(f) >= 4 and ":" in f[1]: names.setdefault(f[1].lower(), f[3])
            g = ln.split(">")
            if len(g) > 1 and g[0] and ":" in g[1]: names[g[1].lower()] = g[0]
        c = sqlite3.connect("/tmp/ta.db")
        m0 = time.mktime(time.strptime(time.strftime("%Y-%m-01"), "%Y-%m-%d"))
        rows = c.execute("select lower(mac), sum(rx), sum(tx), min(timestamp) from traffic where timestamp>=? group by 1 order by sum(rx+tx) desc", (m0,)).fetchall()
        first = c.execute("select min(timestamp) from traffic").fetchone()[0]
        ntfy.publish("diag", {"probe": "usage", "from": time.strftime("%Y-%m-%d %H:%M", time.localtime(first or 0)),
                              "devices": [[names.get(m, m), round(rx / 1e6), round(tx / 1e6)] for m, rx, tx, _ in rows]})
    except Exception as e: diag(f"usage read failed: {e}")

def net_by_container_once():
    """Once (Dec 10: the NAS's second port pulled ~1 GB right after the containers came back): which container
    downloads, by docker stats NetIO (since each started) and the NAS's ports, to -diag."""
    flag = "/data/netio_1210b"
    if os.path.exists(flag): return
    time.sleep(60)
    cmd = ('ip -br addr | grep -v -E "veth|docker|br-|lo "; echo ---; '
           'docker stats --no-stream --format "{{.Name}} {{.NetIO}}"; echo ---; '
           'for c in $(docker ps --format "{{.Names}}"); do echo "$c $(docker inspect -f "{{.HostConfig.NetworkMode}} {{.State.StartedAt}}" $c)"; done')
    try:
        p = subprocess.run(["ssh", "nas", cmd], capture_output=True, text=True, timeout=200)
        ntfy.publish("diag", {"probe": "netio", "out": (p.stdout + p.stderr)[-3800:]})
        if p.returncode == 0: open(flag, "w").write(time.ctime())
    except Exception as e: diag(f"netio failed: {e}")

def localai_probe_once():
    """Once (Dec 10: local-ai pulled 2 GB in the half hour after it started): what it downloads at start and why."""
    flag = "/data/localai_probe_1210"
    if os.path.exists(flag): return
    time.sleep(90)
    cmd = ('docker inspect -f "{{.Config.Image}} | restart={{.HostConfig.RestartPolicy.Name}}" local-ai; echo ---env; '
           'docker inspect -f "{{range .Config.Env}}{{println .}}{{end}}" local-ai | grep -v -i -E "key|token|pass|secret" ; echo ---mounts; '
           'docker inspect -f "{{range .Mounts}}{{.Source}} -> {{.Destination}}{{println}}{{end}}" local-ai; echo ---compose; '
           'docker inspect -f "{{index .Config.Labels \"com.docker.compose.project.working_dir\"}}" local-ai; echo ---logs; '
           'docker logs --since 40m local-ai 2>&1 | grep -i -E "download|pull|gallery|backend|model|install|GB|MB" | tail -40; echo ---sizes; '
           'for m in $(docker inspect -f "{{range .Mounts}}{{.Source}} {{end}}" local-ai); do du -sh $m 2>/dev/null; done')
    try:
        p = subprocess.run(["ssh", "nas", cmd], capture_output=True, text=True, timeout=200)
        ntfy.publish("diag", {"probe": "localai", "out": (p.stdout + p.stderr)[-3800:]})
        if p.returncode == 0: open(flag, "w").write(time.ctime())
    except Exception as e: diag(f"localai probe failed: {e}")

def ollama_probe_once():
    """Once (weekly sweep, Dec 10: ollama at 100% CPU all the time, swap 4.5 GB used, CPU 89 °C): what it runs and who asks."""
    flag = "/data/ollama_probe_1210"
    if os.path.exists(flag): return
    time.sleep(100)
    cmd = ("echo '== ps'; docker exec ollama ollama ps 2>&1; echo '== list'; docker exec ollama ollama list 2>&1; "
           "echo '== callers'; docker logs --since 2h ollama 2>&1 | grep -E 'GIN|POST|GET' | awk -F'|' '{print $4, $5, $6}' | sort | uniq -c | sort -rn | head -15; "
           "echo '== last'; docker logs --tail 25 ollama 2>&1 | cut -c1-220; "
           "echo '== env'; docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' ollama | grep -i -E 'OLLAMA|KEEP'; "
           "echo '== who-links'; for c in $(docker ps --format '{{.Names}}'); do docker inspect -f '{{.Name}} {{range .Config.Env}}{{.}} {{end}}' $c | grep -o -i -E '^/[^ ]+|[A-Z_]*OLLAMA[A-Z_]*=[^ ]+'; done | grep -B1 -i ollama | grep -v '^--'; "
           "echo '== top'; top -b -n1 | head -20")
    try:
        p = subprocess.run(["ssh", "nas", cmd], capture_output=True, text=True, timeout=120)
        ntfy.publish("diag", {"probe": "ollama", "out": (p.stdout + p.stderr)[-6000:]})
        if p.returncode != 255: open(flag, "w").write("done")
    except Exception as e: print("ollama probe:", e, flush=True)

def ollama_who_once():
    """Once: ollama gets /api/chat about every 50 s from 172.19.0.1 (its docker gateway: the host or a container on that
    network), and a python3 of the NAS user runs at nice 19 near 90% CPU. Who are they."""
    flag = "/data/ollama_who_1210"
    if os.path.exists(flag): return
    time.sleep(110)
    cmd = ("echo '== py'; for p in $(pgrep -f python3); do echo \"$p $(ps -o user=,ni=,pcpu=,etime= -p $p) $(tr '\\0' ' ' < /proc/$p/cmdline | cut -c1-200) cwd=$(readlink /proc/$p/cwd)\"; done; "
           "echo '== conns'; (ss -tnp 2>/dev/null || netstat -tnp 2>/dev/null) | grep 11434 | head -20; "
           "echo '== net'; for n in $(docker network ls -q); do docker network inspect -f '{{.Name}} {{range .IPAM.Config}}{{.Subnet}}{{end}} {{range .Containers}}{{.Name}},{{end}}' $n; done; "
           "echo '== mentions'; for c in $(docker ps --format '{{.Names}}'); do n=$(docker logs --since 30m $c 2>&1 | grep -c -i -E 'ollama|11434|/api/chat'); [ \"$n\" -gt 0 ] && echo \"$c $n\"; done; "
           "echo '== cron'; crontab -l 2>/dev/null | grep -v '^#' | head")
    try:
        p = subprocess.run(["ssh", "nas", cmd], capture_output=True, text=True, timeout=180)
        ntfy.publish("diag", {"probe": "ollama-who", "out": (p.stdout + p.stderr)[-6000:]})
        if p.returncode != 255: open(flag, "w").write("done")
    except Exception as e: print("ollama who:", e, flush=True)

def localai_stop_once():
    """Once (Dec 10, the owner said: «أوقفه، وأشيل إنه يقوم لوحده»): local-ai kept downloading (2.8 GB in 2 hours on a paid
    quota). Stop it first (and no restart on its own; docker update --restart unless-stopped + docker start bring it back),
    then collect everything that tells what it downloads and why, to -diag."""
    flag = "/data/localai_stop_1210"
    if os.path.exists(flag): return
    time.sleep(40)
    stop = ('docker stats --no-stream --format "{{.Name}} {{.NetIO}}" local-ai; '
            'docker update --restart=no local-ai; docker stop -t 20 local-ai; docker ps -a --filter name=local-ai --format "{{.Names}} {{.Status}}"')
    look = ('V=/volume1/@docker/volumes; D=$V/788badcd54648ee8af95d60754987cd4942b1f2b94b04040b83ece5daed0171d/_data; '
            'echo ---downloading; ls -la --time-style=+%m-%d_%H:%M $D/downloading 2>&1 | head -30; du -sh $D/downloading $D 2>/dev/null; '
            'echo ---models; ls -la --time-style=+%m-%d_%H:%M $V/localai-models/_data 2>&1 | head -40; du -sh $V/localai-models/_data; '
            'echo ---backends; ls -la --time-style=+%m-%d_%H:%M $V/013ab7a194e9f2f7e7b04160a31af4df96ccf3f344febf2f83a0855dfe641c8e/_data 2>&1 | head -30; '
            'du -sh $V/013ab7a194e9f2f7e7b04160a31af4df96ccf3f344febf2f83a0855dfe641c8e/_data; '
            'echo ---config; ls -la $V/06b8919dd74dbc522d06e46b3c474d4810f070aedc834c101b63e3c423a6ea48/_data 2>&1 | head; '
            'for f in $V/06b8919dd74dbc522d06e46b3c474d4810f070aedc834c101b63e3c423a6ea48/_data/*.json $V/06b8919dd74dbc522d06e46b3c474d4810f070aedc834c101b63e3c423a6ea48/_data/*.yaml; do echo "== $f"; grep -v -i -E "key|token|pass|secret" $f | head -40; done 2>/dev/null; '
            'echo ---cmd; docker inspect -f "{{.Config.Cmd}} {{.Config.Entrypoint}} created={{.Created}}" local-ai; '
            'echo ---recent-writes; find $V/localai-models/_data $D $V/013ab7a194e9f2f7e7b04160a31af4df96ccf3f344febf2f83a0855dfe641c8e/_data -newermt "-3 hours" -type f -size +10M -exec ls -la --time-style=+%m-%d_%H:%M {} + 2>/dev/null | head -30; '
            'echo ---logs; docker logs --since 4h local-ai 2>&1 | grep -v -i -E "GET /(readyz|healthz)" | cut -c1-200 | tail -80; '
            'echo ---who-uses; for c in brainhub office portal yasmina-bridge whasync; do docker inspect -f "{{range .Config.Env}}{{println .}}{{end}}" $c 2>/dev/null | grep -i -E "localai|local-ai|8080|openai_base|api_base" | grep -v -i -E "key|token|pass|secret" | sed "s/^/$c: /"; done')
    out = {"probe": "localai-stop"}
    try:
        p = subprocess.run(["ssh", "nas", stop], capture_output=True, text=True, timeout=120); out["stop"] = (p.stdout + p.stderr)[-800:]
        p = subprocess.run(["ssh", "nas", look], capture_output=True, text=True, timeout=240); out["look"] = (p.stdout + p.stderr)[-9000:]
        ntfy.publish("diag", out)
        if "Exited" in out["stop"]: open(flag, "w").write(time.ctime())
    except Exception as e: diag(f"localai stop failed: {e}")

def cc_version_note():
    """Says on -diag which Claude Code version the NAS has after the start-up update (entrypoint.sh)."""
    for _ in range(30):
        time.sleep(20)
        try: v = open("/data/cc_version").read().strip()
        except OSError: continue
        if time.time() - os.path.getmtime("/data/cc_version") < 900:
            diag("Claude Code on the NAS: " + v + ("" if "Claude Code" in v else " | " + open("/tmp/cc-update.log").read()[-200:])); return

def router_steps():
    """Runs each ROUTER_STEPS round once (/data/router_steps.json keeps the names done), the output to -diag."""
    time.sleep(45)
    try: done = json.load(open("/data/router_steps.json"))
    except Exception: done = []
    for name, cmds in ROUTER_STEPS:
        if name in done: continue
        out = {"probe": name}
        for label, cmd in cmds:
            if label.startswith("wait"): time.sleep(int(cmd)); continue
            try:
                p = subprocess.run(["ssh", "router", cmd], capture_output=True, timeout=200)
                out[label] = (p.stdout.decode("utf-8", "replace") + p.stderr.decode("utf-8", "replace"))[-3500:]
                if p.returncode == 255: out[label] = "FAIL ssh " + out[label][-300:]   # ssh couldn't reach the router
            except Exception as e: out[label] = "FAIL " + str(e)[:200]
        for label, argv in ROUTER_EXTRA.get(name, []):
            try: p = subprocess.run(argv, capture_output=True, timeout=60); out[label] = p.stdout.decode("utf-8", "replace")[-3000:]
            except Exception as e: out[label] = "FAIL " + str(e)[:200]
        if name == "r3-who":
            try: out["ta"] = _ta_today()
            except Exception as e: out["ta"] = "FAIL " + str(e)[:200]
        print("router step", name, json.dumps(out, ensure_ascii=False)[:2000], flush=True)
        ntfy.publish("diag", out)
        if any(str(v).startswith("FAIL") for v in out.values()):   # not text in the output: OpenVPN logs say «Connection refused» too
            time.sleep(300); continue   # the router didn't answer: not done, the next start tries again
        done.append(name)
        try: json.dump(done, open("/data/router_steps.json", "w"))
        except Exception: pass
        time.sleep(30)

# ---- the router's own services (Dec 12: its crond stopped at ~06:00, so every minute job stopped with it: line counts,
# name counts, pause expiry, the NAS watchdog; from ~10:08 the Wi-Fi devices could not log in). Every 3 minutes the NAS
# looks and puts back what is down by itself (he wants repair, not a report), then tells the logbook and -diag:
#   crond gone -> service restart_crond; dnsmasq gone -> service restart_dnsmasq;
#   a radio with devices associated but none authorized twice in a row, or its authenticator (nas/eapd) gone after it
#   was seen running -> service restart_wireless (at most once per 30 min, 4 a day). Never the channel, never the VPN.
RH = "/data/router_health.json"
RH_CMD = ("for p in crond dnsmasq nas eapd; do echo p $p $(pidof $p | wc -w); done; "
          "for i in $(nvram get wl_ifnames); do a=$(wl -i $i assoclist 2>/dev/null | wc -l); "
          "if wl -i $i autho_sta_list >/tmp/ccrh.au 2>/dev/null; then h=$(wc -l < /tmp/ccrh.au); else h=x; fi; "
          "echo w $i $(wl -i $i isup 2>/dev/null) $a $h; done")

def _rh_parse(txt):
    procs, radios = {}, {}
    for ln in txt.splitlines():
        f = ln.split()
        if len(f) == 3 and f[0] == "p" and f[2].isdigit(): procs[f[1]] = int(f[2])
        elif len(f) == 5 and f[0] == "w": radios[f[1]] = {"up": f[2] == "1", "assoc": int(f[3]) if f[3].isdigit() else 0, "autho": int(f[4]) if f[4].isdigit() else None}
    return procs, radios

def router_health_once(txt, st, now=None):
    """What to restart from one look (RH_CMD's output) and the kept state; returns the router commands to run."""
    now = now or time.time(); procs, radios = _rh_parse(txt)
    if not procs: return []
    seen = set(st.get("seen") or []); seen |= {p for p, n in procs.items() if n}; st["seen"] = sorted(seen)
    todo = []
    if procs.get("crond") == 0: todo.append(("service restart_crond", "مواعيد الراوتر (crond) كانت واقفة"))
    if procs.get("dnsmasq") == 0: todo.append(("service restart_dnsmasq", "الـ DHCP/DNS (dnsmasq) كان واقف"))
    bad = [i for i, r in radios.items() if r["up"] and r["assoc"] > 0 and r["autho"] == 0]
    gone = [p for p in ("nas", "eapd") if p in seen and procs.get(p) == 0]
    st["bad_prev"], prev = bad, st.get("bad_prev") or []
    why = ("أجهزة الواي فاي متوصلة ومش عارفة تدخل (" + ", ".join(bad) + ")") if set(bad) & set(prev) else (
          "خدمة دخول الواي فاي (" + ", ".join(gone) + ") كانت واقفة") if gone else ""
    day = time.strftime("%Y-%m-%d", time.localtime(now))
    if st.get("wday") != day: st["wday"], st["wn"] = day, 0
    # still broken an hour after it started, even after a Wi-Fi restart: the whole router restarts (he asked, Dec 12:
    # «خلي ال NAS ياخد الاكشن ده لو الموضوع طول عن ساعه»; his own reboot fixed it), at most once in 6 hours
    broken = bool(bad) or bool(gone) or procs.get("crond") == 0 or procs.get("dnsmasq") == 0
    if not broken: st.pop("bad_since", None)
    else: st.setdefault("bad_since", now)
    if broken and now - st["bad_since"] >= 3600 and now - st.get("rlast", 0) > 6 * 3600:
        st["rlast"] = now; st.pop("bad_since", None)
        return [("reboot", "الراوتر فضل بايظ أكتر من ساعة بعد ما حاولت أصلّحه (" + (why or "خدماته واقفة") + ")")]
    if why and now - st.get("wlast", 0) > 1800 and st.get("wn", 0) < 4:
        st["wlast"], st["wn"], st["bad_prev"] = now, st.get("wn", 0) + 1, []
        todo.append(("service restart_wireless", why))
    return todo

def router_health():
    time.sleep(120)
    while True:
        try:
            try: st = json.load(open(RH))
            except (OSError, ValueError): st = {}
            out = subprocess.run(["ssh", "router", RH_CMD], capture_output=True, text=True, timeout=60).stdout
            for cmd, why in router_health_once(out, st):
                if cmd == "reboot":   # the ssh drops with the router; look again in 4 minutes
                    json.dump(st, open(RH, "w")); diag(f"router-health: {why} -> reboot"); house_event("router", f"عملت ريستارت للراوتر: {why}")
                    subprocess.run(["ssh", "router", "sleep 2; reboot"], capture_output=True, text=True, timeout=30); time.sleep(240); continue
                r = subprocess.run(["ssh", "router", cmd + "; sleep 20; " + RH_CMD], capture_output=True, text=True, timeout=120).stdout
                procs, radios = _rh_parse(r)
                diag(f"router-health: {why} -> {cmd}; after: {procs} {radios}")
                house_event("router", f"صلّحت في الراوتر: {why}")
            json.dump(st, open(RH, "w"))
        except Exception as e:
            print("router health:", e, flush=True)
        time.sleep(180)

USAGE_AT = os.environ.get("USAGE_CALL_AT", "19:00")
USAGE = "/data/usage.json"   # {"days": {"YYYY-MM-DD": {mac: [rx, tx]}}, "names": {mac: name}, "sent": ["YYYY-MM"]}

# ---- device names, one per MAC everywhere (he said Dec 17: rename from the app with a long press, the same name on the
# router, in his «Home Network Devices» sheet and anywhere else names show; history stays the device's, by its MAC) ----
DEV_NAMES = "/data/dev_names.json"   # {mac: {"name", "at", "by"}}, "_router": {mac: name last seen there}, "_sheet": {mac: name the sheet had at its last sync}
_dn_lock = threading.Lock()
NAME_BAD = re.compile(r"[<>\"'`$\\|;&\n\r\t]")

def _dn_load():
    try: d = json.load(open(DEV_NAMES, encoding="utf-8"))
    except (OSError, ValueError): d = {}
    return d if isinstance(d, dict) else {}

def _dn_save(d):
    tmp = DEV_NAMES + ".tmp"; json.dump(d, open(tmp, "w", encoding="utf-8"), ensure_ascii=False); os.replace(tmp, DEV_NAMES)

def dev_names():
    """His names by MAC (lower case)."""
    return {m: v["name"] for m, v in _dn_load().items() if not m.startswith("_") and isinstance(v, dict) and v.get("name")}

def _names_over(n):
    """Names from the router / leases with his own on top."""
    return {**(n or {}), **dev_names()}

# The sheet's other columns for a device (he asked Dec 18: «لما اعمل rename الاقي باقية ال fields اللي فال شيت ظاهره زي
# drop down menu for status»): planned IP (A), MAC type / status (D), decision (F), notes (H). Kept by MAC like the name;
# "On router now" (E) and "Current IP" (G) are live, from the NAS. The sheet's dropdown options come with its sync (`_opts`).
SHEET_FIELDS = ("ip", "type", "decision", "issue")
SHEET_OPTS = {"type": ["Fixed", "Random", "Unknown", "Blocked", "Decommissioned"],
              "decision": ["Reserve IP", "Reserve IP + No Internet", "Allow (no reservation)", "Block", "Ask", "Decommissioned"]}

def _sheet_row(v):
    """A sheet entry as {name, ip, type, decision, issue} (older syncs kept only the name)."""
    return dict(v) if isinstance(v, dict) else {"name": str(v or "")}

def dev_fields(mac, d=None):
    """The device's sheet columns now: what the app set, else what the sheet held at its last sync."""
    d = d if d is not None else _dn_load(); mac = str(mac or "").lower()
    base = _sheet_row((d.get("_sheet") or {}).get(mac)); own = ((d.get(mac) or {}) if isinstance(d.get(mac), dict) else {}).get("f") or {}
    return {k: str(own[k] if k in own else base.get(k) or "") for k in SHEET_FIELDS}

def _field_opts(d=None):
    d = d if d is not None else _dn_load(); o = d.get("_opts") or {}
    return {k: [str(x) for x in (o.get(k) or v)] for k, v in SHEET_OPTS.items()}

def set_dev_fields(mac, fields, by="app"):
    """His change to a device's sheet columns (from the app's rename sheet, or the sheet itself). Returns words for him."""
    mac = str(mac or "").strip().lower()
    if not re.fullmatch(r"[0-9a-f]{2}(:[0-9a-f]{2}){5}", mac): return "مش عارف الجهاز ده (العنوان بتاعه غلط)"
    if not isinstance(fields, dict): return "مفيش بيانات"
    with _dn_lock:
        d = _dn_load(); opts = _field_opts(d); cur = dev_fields(mac, d); new = {}
        for k, v in fields.items():
            if k not in SHEET_FIELDS: continue
            v = re.sub(r"[\x00-\x1f]+", " ", str(v if v is not None else "")).strip()
            if k in opts and v and v not in opts[k]: return f"«{v}» مش من اختيارات الشيت"
            if k == "ip" and v and not re.fullmatch(r"\d{1,3}(\.\d{1,3}){3}", v): return "الـ IP مش مظبوط (زي 192.168.3.20)"
            if k == "issue": v = v[:300]
            if v != cur[k]: new[k] = v
        if not new: return "مفيش حاجة اتغيرت"
        e = d.get(mac) if isinstance(d.get(mac), dict) else {}
        e["f"] = {**(e.get("f") or {}), **new}; e["f_at"] = round(time.time()); e["f_by"] = by; d[mac] = e; _dn_save(d)
        nm = e.get("name") or _usage_names_cached().get(mac) or mac
    words = {"ip": "الـ IP المحجوز", "type": "الحالة", "decision": "القرار", "issue": "الملاحظات"}
    said = "، ".join(f"{words[k]} بقى {v or 'فاضي'}" if k != "issue" else "الملاحظات اتغيرت" for k, v in new.items())
    house_event("rename", f"{nm}: {said}" + ("" if by == "app" else " (من الشيت)" if by == "sheet" else f" ({by})"))
    diag(f"fields {mac} by {by}: {json.dumps(new, ensure_ascii=False)[:200]}")
    return "اتحفظ: " + said

def dev_infos():
    """All devices' sheet columns for the phone's copy: {opts, at, devs: {mac: {name, f}}} (only devices with something)."""
    d = _dn_load(); out = {}
    for m in {k for k in d if not k.startswith("_")} | set(d.get("_sheet") or {}):
        f = dev_fields(m, d); nm = (d.get(m) or {}).get("name") if isinstance(d.get(m), dict) else None
        if any(f.values()) or nm: out[m] = {"f": f, **({"name": nm} if nm else {})}
    return {"opts": _field_opts(d), "at": round(time.time()), "sheet_at": d.get("_sheet_at"), "devs": out}

def dev_info(mac):
    """For the app's rename sheet: the name, the sheet's columns, the options of its dropdowns, and what is live."""
    mac = str(mac or "").strip().lower(); d = _dn_load()
    x = next((v for v in _net_view() if v["mac"] == mac), {})
    own = (d.get(mac) or {}).get("name") if isinstance(d.get(mac), dict) else None
    return {"mac": mac, "name": own or x.get("name") or _usage_names_cached().get(mac) or "",
            "f": dev_fields(mac, d), "opts": _field_opts(d), "ip_now": x.get("ip") or "", "on": bool(x.get("on")),
            "sheet_at": d.get("_sheet_at")}

def _router_name_cmd(mac, name):
    """Shell for the router: `name` as the client name of `mac` (custom_clientlist, the router's own device list), and
    as the host name of its address reservation when it has one (dhcp_staticlist; letters, digits and - only there)."""
    host = re.sub(r"-+", "-", re.sub(r"[^A-Za-z0-9-]", "-", name)).strip("-")[:32]
    return (f"m='{mac.upper()}'; n='{name}'; h='{host}'\n"
            "c=$(nvram get custom_clientlist)\n"
            "new=$(printf '%s' \"$c\" | awk -v m=\"$m\" -v n=\"$n\" 'BEGIN { RS = \"<\"; ORS = \"\" } "
            "NR > 1 && $0 != \"\" { k = split($0, f, \">\"); if (toupper(f[2]) == m) { f[1] = n; got = 1 } e = f[1]; for (j = 2; j <= k; j++) e = e \">\" f[j]; print \"<\" e } "
            "END { if (!got) print \"<\" n \">\" m \">0>0>>\" }')\n"
            "[ -n \"$new\" ] && [ \"$new\" != \"$c\" ] && nvram set custom_clientlist=\"$new\" && echo client-name-set\n"
            "s=$(nvram get dhcp_staticlist)\n"
            "if [ -n \"$h\" ]; then ns=$(printf '%s' \"$s\" | awk -v m=\"$m\" -v h=\"$h\" 'BEGIN { RS = \"<\"; ORS = \"\" } "
            "NR > 1 && $0 != \"\" { k = split($0, f, \">\"); if (toupper(f[1]) == m && k >= 4) f[4] = h; e = f[1]; for (j = 2; j <= k; j++) e = e \">\" f[j]; print \"<\" e }')\n"
            "  [ -n \"$ns\" ] && [ \"$ns\" != \"$s\" ] && nvram set dhcp_staticlist=\"$ns\" && echo reservation-name-set && nvram commit && service restart_dnsmasq >/dev/null; fi\n"
            "nvram commit; nvram get custom_clientlist | tr '<' '\\n' | grep -i \"$m\"")

def rename_device(mac, name, by="app"):
    """His name for a device, kept by its MAC (its history stays its own), put on the router too (unless it came from
    there); the sheet takes it at its next sync. Returns words for him."""
    mac = str(mac or "").strip().lower(); name = re.sub(r"\s+", " ", str(name or "")).strip()
    if not re.fullmatch(r"[0-9a-f]{2}(:[0-9a-f]{2}){5}", mac): return "مش عارف الجهاز ده (العنوان بتاعه غلط)"
    if not name or len(name) > 32: return "الاسم لازم يبقى من حرف لـ ٣٢ حرف"
    if NAME_BAD.search(name): return "الاسم فيه رموز مينفعش تتكتب على الراوتر (< > \" ' ` $ \\ | ; &)"
    with _dn_lock:
        d = _dn_load(); cur = (d.get(mac) or {}).get("name")
        old = cur or _usage_names_cached().get(mac) or ((_netdev_load().get("devs") or {}).get(mac) or {}).get("host") or mac
        if cur == name: return f"اسمه {name} خلاص"
        e = d.get(mac) if isinstance(d.get(mac), dict) else {}
        d[mac] = {**{k: e[k] for k in ("f", "f_at", "f_by") if k in e}, "name": name, "at": round(time.time()), "by": by, **({"was": old} if old != mac else {})}
        if by == "router": d.setdefault("_router", {})[mac] = name
        _dn_save(d)
    out = ""
    if by != "router":
        try:
            r = subprocess.run(["ssh", "router", _router_name_cmd(mac, name)], capture_output=True, text=True, timeout=60)
            out = (r.stdout + r.stderr).strip()
            if mac.upper() in out.upper():
                with _dn_lock: d = _dn_load(); d.setdefault("_router", {})[mac] = name; _dn_save(d)
        except Exception as e: out = f"router: {e}"
    house_event("rename", f"{old} اسمه بقى {name}" + ("" if by == "app" else f" (من {'الراوتر' if by == 'router' else 'الشيت' if by == 'sheet' else by})"))
    diag(f"rename {mac}: {old} -> {name} by {by}; router: {out[-200:]}")
    return f"اسمه بقى {name}" + ("" if by == "router" or mac.upper() in out.upper() else " (الراوتر لسه ماخدهوش، هجرب تاني)")

def _router_names_check(custom):
    """A name he changed on the router's own page comes here too (once the router has a name we never saw there).
    `custom` = {mac: name} of the router's client list. The first time, it only remembers what is there."""
    with _dn_lock:
        d = _dn_load(); seen = d.get("_router")
        if seen is None:
            d["_router"] = dict(custom); _dn_save(d); return
        ours = {m: v["name"] for m, v in d.items() if not m.startswith("_") and isinstance(v, dict) and v.get("name")}
        # his change on the router = a name there that differs from what we saw there before (a device the router
        # newly lists is only remembered: its name there may be the old one ours replaced while the router was away)
        changed = [(m, n) for m, n in custom.items() if m in seen and seen[m] != n and ours.get(m) != n and not NAME_BAD.search(n) and 0 < len(n) <= 32]
        retry = [(m, ours[m]) for m in ours if seen.get(m) != ours[m] and custom.get(m) != ours[m] and m not in dict(changed)]
        new = {m: n for m, n in custom.items() if m not in seen}
        if new: seen.update(new); _dn_save(d)
    for m, n in changed: rename_device(m, n, by="router")
    for m, n in retry[:3]:   # a name the router never took (it was off, or ssh failed): again
        try:
            subprocess.run(["ssh", "router", _router_name_cmd(m, n)], capture_output=True, text=True, timeout=60)
            with _dn_lock: d = _dn_load(); d.setdefault("_router", {})[m] = n; _dn_save(d)
        except Exception: pass

def _usage_names():
    names, custom = {}, {}
    out = subprocess.run(["ssh", "router", "cat /var/lib/misc/dnsmasq.leases; nvram get custom_clientlist | tr '<' '\\n'"],
                         capture_output=True, text=True, timeout=30).stdout
    for ln in out.splitlines():
        f = ln.split()
        if len(f) >= 4 and ":" in f[1]: names.setdefault(f[1].lower(), f[3])
        g = ln.split(">")
        if len(g) > 1 and g[0] and ":" in g[1]: names[g[1].lower()] = g[0]; custom[g[1].lower()] = g[0]
    try: _router_names_check(custom)
    except Exception as e: print("router names:", e, flush=True)
    return _names_over(names)

def _cycle(now=None):
    """The owner's internet month: from the 15th to the next 15th (he recharges then). Returns (first, last) as YYYY-MM-DD;
    the 15th itself starts the new month."""
    t = time.localtime(now or time.time())
    y, m = t.tm_year, t.tm_mon
    if t.tm_mday < 15: m -= 1
    if m == 0: y, m = y - 1, 12
    y2, m2 = (y + 1, 1) if m == 12 else (y, m + 1)
    return f"{y:04d}-{m:02d}-15", f"{y2:04d}-{m2:02d}-14"

TA_VAGUE = {"SSL/TLS", "General", "QUIC", "HTTP", "Live (this hour)", "HTTP Protocol over TLS SSL", "Google APIs(SSL)", "DNS",
            "NTP", "ICMP", "STUN", "Network Service", "Microsoft.com", "Amazon Web Services", "Akamai", "Cloudflare", "Others"}
TA_NAMES = {"Web File Transfer": "تحميل ملفات من موقع ملفات", "Apple Services": "Apple / iCloud", "Google Play": "Google Play (تحديثات تطبيقات الموبايل)",
            "Microsoft Store": "Microsoft Store", "Windows Update": "Windows Update (تحديثات ويندوز)",
            "Google User Content(SSL)": "صور وفيديو من جوجل (يوتيوب / Photos)", "Software Update": "تحديثات برامج",
            "BitTorrent": "تورنت (تحميل ملفات)", "Netskope": "Netskope (برنامج شغل بيعدّي نت اللابتوب)"}
TA_CAT_AR = {"File sharing services and tools": "مشاركة ملفات", "Media streaming services": "فيديو", "Instant messengers": "شات",
             "Games": "ألعاب", "Web services": "مواقع", "Artificial Intelligence": "ذكاء اصطناعي", "Social networks": "سوشيال",
             "Mail and collaboration tools": "إيميل وشغل", "Update": "تحديثات", "Remote access tools": "تحكم عن بعد",
             "Peer-to-peer": "تورنت", "Proxy services": "بروكسي / VPN", "Network storage": "تخزين على النت"}

def _ta_specific(app, cat):
    """A Traffic Analyzer app name that says something (not «SSL/TLS», «General», «QUIC»…)."""
    return bool(app) and app not in TA_VAGUE and (cat or "") not in ("General",) and not (cat == "Network protocols" and app not in TA_NAMES)

def _ta_label(key):
    """«app|category» from Traffic Analyzer → our plain name."""
    app, _, cat = key.partition("|")
    if app in TA_NAMES: return TA_NAMES[app]
    for lab in RULE_LABELS:   # the same thing by name (Claude, Netflix, WhatsApp…)
        if lab.split(" (")[0].lower() == app.lower(): return lab
    for r, lab in NAME_RULES:
        if r.search(app) and lab not in GENERIC_LABELS: return lab
    return app + (f" ({TA_CAT_AR[cat]})" if cat in TA_CAT_AR else "")

def _ta_relabel(labs, ta):
    """Our names of one device-day ({label: bytes}) with the router's own app guesses ({«app|cat»: bytes}): bytes the
    router put on a clear app but we put on an unclear name (Cloudflare, «مش واضح»…) move to the clear one. The unclear
    name nearest in size gives them first (one download = one address), else all of them share it. Never adds bytes."""
    for key, tb in sorted(ta.items(), key=lambda x: -x[1]):
        lab = _ta_label(key)
        need = tb - labs.get(lab, 0)
        pool = {l: b for l, b in labs.items() if _unclear(l) and b > 0}
        tot = sum(pool.values())
        if need < 1e6 or tot < 1e6: continue
        need = min(need, tot)
        near = min(pool, key=lambda l: abs(pool[l] - need))
        if abs(pool[near] - need) <= 0.35 * need:
            take = {near: min(need, pool[near])}
        else:
            take = {l: need * b / tot for l, b in pool.items()}
        for l, b in take.items():
            labs[l] -= b
            if labs[l] < 1e5: del labs[l]
        labs[lab] = labs.get(lab, 0) + sum(take.values())

def usage_snapshot():
    """Per device per day from the router's Traffic Analyzer into /data/usage.json, keeping the biggest number seen
    for each day (a router restart used to wipe its history; what was read before stays here)."""
    import sqlite3
    raw = subprocess.run(["ssh", "router", "cat /jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db"], capture_output=True, timeout=120).stdout
    if len(raw) < 1000: raise RuntimeError("no Traffic Analyzer data")
    open("/tmp/ta_usage.db", "wb").write(raw)   # its own file: _ta_today may read /tmp/ta.db at the same time
    c = sqlite3.connect("/tmp/ta_usage.db")
    try: u = json.load(open(USAGE))
    except (OSError, ValueError): u = {}
    days = u.setdefault("days", {})
    for day, mac, rx, tx in c.execute("select date(timestamp,'unixepoch','localtime'), lower(mac), sum(rx), sum(tx) from traffic "
                                      "where timestamp >= strftime('%s','now') - 40*86400 and app_name != 'Live (this hour)' group by 1, 2"):
        old = days.setdefault(day, {}).get(mac, [0, 0])
        if (rx or 0) + (tx or 0) >= old[0] + old[1]: days[day][mac] = [rx or 0, tx or 0]
    # the router's own guess of the app (Traffic Analyzer looks inside the traffic): it names what our DNS names can't
    # (a device with its own DNS, a file site on a rented server), see _ta_relabel (Dec 15)
    apps = u.setdefault("apps", {})
    for day, mac, app, cat, b in c.execute("select date(timestamp,'unixepoch','localtime'), lower(mac), app_name, cat_name, sum(rx+tx) from traffic "
                                           "where timestamp >= strftime('%s','now') - 40*86400 group by 1, 2, 3, 4 having sum(rx+tx) >= 1000000"):
        if not _ta_specific(app, cat): continue
        d = apps.setdefault(day, {}).setdefault(mac, {}); k = app + "|" + (cat or "")
        if b > d.get(k, 0): d[k] = b
    for d in [d for d in apps if d < time.strftime("%Y-%m-%d", time.localtime(time.time() - 40 * 86400))]: del apps[d]
    try: u.setdefault("names", {}).update(_usage_names())
    except Exception: pass
    for d in [d for d in days if d < time.strftime("%Y-%m-%d", time.localtime(time.time() - 120 * 86400))]: del days[d]
    json.dump(u, open(USAGE + ".tmp", "w")); os.replace(USAGE + ".tmp", USAGE)
    return u

def usage_table(first, last, u=None, n=10):
    u = u or json.load(open(USAGE))
    tot, names = {}, _names_over(u.get("names"))
    for day, macs in u.get("days", {}).items():
        if first <= day <= last:
            for mac, (rx, tx) in macs.items():
                t = tot.setdefault(mac, [0, 0]); t[0] += rx; t[1] += tx
    rows = sorted(tot.items(), key=lambda x: -(x[1][0] + x[1][1]))
    covered = sorted(d for d in u.get("days", {}) if first <= d <= last)
    return {"from": first, "to": last, "days": len(covered), "first_day": covered[0] if covered else "",
            "total_gb": round(sum(a + b for a, b in tot.values()) / 1e9, 1),
            "top": [[names.get(m, m), round((rx + tx) / 1e9, 2), round(rx / 1e9, 2), round(tx / 1e9, 2)] for m, (rx, tx) in rows[:n]]}

SWEEP_NAS = r"""
echo '== up'; uptime; echo '== mem'; free -m; echo '== disk'; df -h 2>/dev/null | grep -v -E 'tmpfs|overlay|shm'
echo '== raid'; cat /proc/mdstat 2>/dev/null
echo '== temp'; for z in /sys/class/thermal/thermal_zone*/temp; do echo "$z $(cat $z)"; done 2>/dev/null
echo '== bad'; docker ps -a --format '{{.Names}}|{{.Status}}' | grep -v -E '\|Up [0-9a-zA-Z ]+( \(healthy\))?$'
echo '== restarts'; for c in $(docker ps -q); do docker inspect -f '{{.Name}} {{.RestartCount}} {{.State.StartedAt}}' $c; done | awk '$2>0'
echo '== stats'; docker stats --no-stream --format '{{.Name}}|{{.CPUPerc}}|{{.MemUsage}}|{{.NetIO}}' | sort -t'|' -k2 -rn | head -12
echo '== dockerdf'; docker system df
echo '== kern'; dmesg 2>/dev/null | grep -i -E 'error|fail|oom|killed|I/O|ata[0-9]|reset' | tail -15
"""
SWEEP_ROUTER = r"""
echo '== up'; uptime; cat /proc/uptime; echo '== mem'; free; echo '== jffs'; df -h /jffs /tmp 2>/dev/null
echo '== nvram'; nvram show 2>&1 | tail -1
echo '== temp'; for i in eth1 eth2; do echo "$i $(wl -i $i phy_tempsense 2>/dev/null)"; done; cat /proc/dmu/temperature 2>/dev/null
echo '== wan'; for k in wan0_state_t wan1_state_t wans_mode wans_dualwan; do echo "$k=$(nvram get $k)"; done
echo '== vpn'; for k in addr port proto state errno; do echo "$k=$(nvram get vpn_client1_$k)"; done
echo '== boots'; tail -8 /jffs/bootlog/boots.txt 2>/dev/null; ls -t /jffs/bootlog/ 2>/dev/null | head -5
echo '== saved'; cat /jffs/savedtime; date -u; cru l
echo '== errs'; cat /jffs/syslog.log-1 /jffs/syslog.log 2>/dev/null | grep -i -E 'error|fail|watchdog|oom|killed|reboot|crash|restart_wan|AUTH_FAILED|segfault' | grep -v -E 'dnsmasq.*query' | tail -30
echo '== counts'; cat /jffs/syslog.log-1 /jffs/syslog.log 2>/dev/null | grep -o -E 'restart_wan_if|restart_wan_line|NETDEV WATCHDOG|AUTH_FAILED|Rebooting|httpd.*reboot|Initialization Sequence Completed' | sort | uniq -c
echo '== clients'; cat /var/lib/misc/dnsmasq.leases | wc -l; arp -a | wc -l
echo '== ta'; ls -la /jffs/.sys/TrafficAnalyzer/ 2>/dev/null
"""

def health_sweep():
    """The owner (Dec 10): «مسح اسبوعي شامل و عميق و دقيق» of everything. Now, then every 7 days: the NAS (disks,
    RAID, temps, containers down / restarting / heavy), the router (uptime, memory, jffs, WAN flaps, VPN, boots,
    errors), and the agent's own /data, all to -diag as "sweep"."""
    mark = "/data/sweep.last"
    time.sleep(150)
    while True:
        try: last = float(open(mark).read().strip())
        except Exception: last = 0
        if time.time() - last > 6.5 * 86400:
            out = {"probe": "sweep", "at": time.strftime("%F %T")}
            for k, argv, t in (("nas", ["ssh", "nas", SWEEP_NAS], 180), ("router", ["ssh", "router", SWEEP_ROUTER], 120)):
                try:
                    p = subprocess.run(argv, capture_output=True, timeout=t)
                    out[k] = (p.stdout.decode("utf-8", "replace") + p.stderr.decode("utf-8", "replace"))[-7000:]
                except Exception as e: out[k] = "FAIL " + str(e)[:200]
            try:
                p = subprocess.run("du -sh /data; du -s /data/* 2>/dev/null | sort -rn | head -12; ls /data | wc -l; "
                                   "ls -la /data/*.json 2>/dev/null | awk '{print $5, $9}'", shell=True, capture_output=True, text=True, timeout=60)
                out["data"] = p.stdout[-2500:]
            except Exception as e: out["data"] = "FAIL " + str(e)[:200]
            ntfy.publish("diag", out)
            open(mark, "w").write(str(time.time()))   # after, so a restart mid-sweep runs it again
        time.sleep(3600)

def boot_net_watch():
    """The owner (Dec 11) restarts the NAS to see how much internet it pulls after a start and why. On each NAS boot
    (its boot_id): at 10, 30, 60 and 120 min after the boot, what went out: the NAS's line counters, every container's
    traffic since it started, and from the router's connection table where the NAS's bytes went (by host name)."""
    time.sleep(60)
    def sh(argv, t=90):
        try: return subprocess.run(argv, capture_output=True, text=True, timeout=t).stdout
        except Exception as e: return "FAIL " + str(e)[:150]
    boot = sh(["ssh", "nas", "cat /proc/sys/kernel/random/boot_id"]).strip()
    if not boot or boot.startswith("FAIL"): return
    mark = "/data/boot_net.json"
    try: seen = json.load(open(mark))
    except Exception: seen = {}
    done = set(seen.get(boot, []))
    import socket
    while True:
        up = sh(["ssh", "nas", "cut -d' ' -f1 /proc/uptime"]).strip()
        try: up_min = float(up) / 60
        except ValueError: time.sleep(300); continue
        due = [m for m in (10, 30, 60, 120) if up_min >= m and m not in done and up_min < m + 50]
        if not due:
            if up_min > 175 or all(m in done for m in (10, 30, 60, 120)): return
            time.sleep(60); continue
        m = due[-1]
        out = {"probe": "boot-net", "boot_min": round(up_min), "at": time.strftime("%F %T")}
        ips = sh(["ssh", "nas", "ip -4 -o addr show | awk '{print $4}' | cut -d/ -f1 | grep -v -E '^(127|172)\\.'"]).split()
        out["line"] = sh(["ssh", "nas", "awk 'NR>2 && $1 !~ /lo:|veth|docker|br-/ && $2>0 {printf \"%s rx=%.0fMB tx=%.0fMB\\n\", $1, $2/1e6, $10/1e6}' /proc/net/dev"])
        out["containers"] = sh(["ssh", "nas", "docker stats --no-stream --format '{{.Name}} {{.NetIO}}' | sort -k2 -h -r | head -25"], 120)
        # byte counts per connection are off on the router by default: on until its next restart (the owner asked to find the cause)
        ct = sh(["ssh", "router", "echo 1 > /proc/sys/net/netfilter/nf_conntrack_acct 2>/dev/null; cat /proc/net/nf_conntrack 2>/dev/null || cat /proc/net/ip_conntrack"], 60)
        per = {}
        for line in ct.splitlines():
            srcs = re.findall(r"src=(\S+)", line); dsts = re.findall(r"dst=(\S+)", line); bts = re.findall(r"bytes=(\d+)", line)
            if not srcs or srcs[0] not in ips or not dsts: continue
            d = dsts[0]
            if d.startswith(("192.168.", "10.", "172.")): continue
            b, n = per.get(d, (0, 0)); per[d] = (b + sum(int(x) for x in bts), n + 1)
        top = sorted(per.items(), key=lambda kv: (-kv[1][0], -kv[1][1]))[:15]
        named = []
        for ip, (b, n) in top:
            try: host = socket.gethostbyaddr(ip)[0]
            except Exception: host = ""
            named.append([ip, host, round(b / 1e6, 1), n])   # MB so far on the open connections, how many connections
        out["now_open_to"] = named   # connections open now (the router forgets closed ones)
        ntfy.publish("diag", out)
        done.update(x for x in (10, 30, 60, 120) if x <= m)
        seen[boot] = sorted(done)
        try: json.dump(dict(list(seen.items())[-10:]), open(mark, "w"))
        except Exception: pass

CALLS_DIR = "/data/calls"

def call_issues(d):
    """What went wrong in one call, from its -log entry (empty = fine)."""
    out, tl = [], [x[1] for x in (d.get("tl") or []) if isinstance(x, list) and len(x) > 1]
    a = d.get("audio") or {}
    if d.get("noSound"): out.append("no sound: " + "; ".join(map(str, d["noSound"]))[:300])
    if d.get("gemini") and a and not a.get("chunks") and d.get("seconds", 0) >= 3: out.append("Gemini on but no audio played")
    if any(str(t).startswith("phone voice") for t in tl): out.append("fell back to the phone voice")
    if any(str(t).startswith("end_call refused") for t in tl): out.append("tried to hang up before speaking")
    if d.get("kind") == "report" and "answered" in tl and d.get("seconds", 99) < 5 and not (a and a.get("chunks")) and not any(str(t).startswith(("submit tap", "submit quick")) for t in tl): out.append("report call ended in under 5 s with nothing heard")
    if d.get("gemErr"): out.append("gemini error: " + json.dumps(d["gemErr"], ensure_ascii=False)[:200])
    if d.get("drops"): out.append(f"dropped {len(d['drops'])}x")
    if a.get("gaps", 0) >= 5: out.append(f"audio gaps {a['gaps']}")
    return out

_LOG_SEEN = []            # "<call id>|<ts>" of the call logs already kept (the phone may send one twice: LAN, then ntfy)
_log_lock = threading.Lock()

def _log_seen_load():
    """At start: the keys of this month's and last month's kept logs, so a restart doesn't keep one twice."""
    keys = []
    for m in sorted(glob.glob(CALLS_DIR + "/*.jsonl"))[-2:]:
        try:
            for line in open(m, encoding="utf-8").read().splitlines()[-300:]:
                try: d = json.loads(line); keys.append(f"{d.get('id')}|{d.get('ts')}")
                except ValueError: pass
        except OSError: pass
    with _log_lock: _LOG_SEEN[:] = keys[-400:]

def _take_call_log(d):
    """One call's -log entry, whichever way it came (the phone straight to the NAS on the Wi-Fi / Tailscale since
    Dec 16, he wants the house not to need anyone's service; or ntfy): kept for good, its problems to -diag, a request
    that broke handed to Claude. False = already kept."""
    key = f"{d.get('id')}|{d.get('ts')}"
    with _log_lock:
        if key in _LOG_SEEN: return False
        _LOG_SEEN.append(key); del _LOG_SEEN[:-400]
    os.makedirs(CALLS_DIR, exist_ok=True)
    with open(CALLS_DIR + "/" + time.strftime("%Y-%m") + ".jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(d, ensure_ascii=False) + "\n")
    try: _mind_from_call(d)   # build 23: the tablet's فريدة learns from his calls too
    except Exception as e: diag(f"mind: a call not taken ({type(e).__name__})")
    bad = call_issues(d)
    lost = _lost_request(d, bad)
    if lost:   # he asked for something and the call broke: the house finishes it by itself and tells him
        diag("call follow-up: " + lost[:200])
        threading.Thread(target=handle, args=(
            "صاحب البيت كلّمك في مكالمة وطلب حاجة، بس المكالمة باظت (" + "; ".join(bad)[:150] + ") وماحدش ردّ عليه ولا نفّذ. "
            "ده كلامه زي ما اتكتب (ممكن فيه غلطات سمع): «" + lost + "». "
            "افهم كان عايز إيه ونفّذه بنفسك لو حاجة في البيت تقدر تعملها (ياسمينا، التلفزيون، المكتب، الكاميرات، الـ NAS، الراوتر)، "
            "واتأكد إنها اتعملت فعلاً، وقوله في جملتين عملت إيه. ولو ده كان طلب يتكرر (كل يوم / كل جمعة) اعمله بحيث يتكرر لوحده. "
            "لو مش واضح هو عايز إيه، اسأله سؤال واحد قصير.",), daemon=True).start()
    if bad:
        ntfy.publish("diag", {"probe": "call-issue", "at": time.strftime("%F %T", time.localtime((d.get("ts") or 0) / 1000)),
                              "kind": d.get("kind"), "title": d.get("title"), "seconds": d.get("seconds"), "issues": bad,
                              "tl": (d.get("tl") or [])[-25:], "audio": d.get("audio")})
    return True

def watch_calls():
    """The owner (Dec 11): «سجّل المشاكل والمكالمات من نفسك أول بأول عشان تحللهم وتحسنهم». ntfy keeps a call's log
    12 h only: every call goes to /data/calls/<month>.jsonl for good, and a call with a problem goes to -diag at once
    as "call-issue" (the twice-a-day review reads them). Since Dec 16 the phone sends it to the NAS itself first
    (`/cc/in/log`); this reads only what went by ntfy (the phone away with no Tailscale)."""
    os.makedirs(CALLS_DIR, exist_ok=True)
    _log_seen_load()
    pos = CALLS_DIR + "/since"
    time.sleep(40)
    while True:
        try:
            since = open(pos).read().strip() or "12h"
        except OSError: since = "12h"
        try:
            url = f"{ntfy.SERVER}/{ntfy.CHANNEL}-log/json?poll=1&since={since}"
            raw = urllib.request.urlopen(url, timeout=30).read().decode()
            last = None
            for line in raw.splitlines():
                m = json.loads(line)
                if m.get("event") != "message": continue
                last = m["id"]
                att = (m.get("attachment") or {}).get("url")
                body = urllib.request.urlopen(att, timeout=30).read().decode() if att else m.get("message", "")
                try: d = json.loads(body)
                except ValueError: continue
                if not isinstance(d, dict): continue
                d["_ntfy"] = m["id"]
                _take_call_log(d)
            if last: open(pos, "w").write(last)
        except Exception as e:
            print("calls:", e, flush=True)
        time.sleep(60)   # a broken call is followed up within a minute or two

def _lost_request(d, bad):
    """His words from a call he made that broke (drops, errors, no sound) before anything was done for him; "" if none.
    Dec 11: he asked about Surat Al-Kahf on Yasmina, Gemini dropped twice, nothing was done until Claude saw the log."""
    if d.get("kind") != "dial" or d.get("sent") or not bad: return ""
    said = " ".join(str(x.get("text", "")) for x in d.get("lines") or [] if x.get("who") == "owner" and "<noise>" not in str(x.get("text", "")))
    return said.strip()[:800] if len(said.split()) >= 4 else ""

def desk_restart_once():
    """Once (the owner, Dec 11: «اعمل ريستارت للمكتب و ابعتلي»): the portal's Restart ESP, then a short call with how it came back."""
    flag = "/data/desk_restart_1211"
    if os.path.exists(flag) or not os.path.exists("/data/desk.json"): return
    time.sleep(70)
    try:
        r = subprocess.run(["python3", "/app/desk.py", "restart"], capture_output=True, text=True, timeout=120)
        out = ((r.stdout or "") + (r.stderr or "")).strip()[-400:]
    except Exception as e: out = "FAIL " + str(e)[:200]
    open(flag, "w").write(out)
    diag("desk restart: " + out)
    report(("عملت ريستارت للمكتب. " + out) if not out.startswith("FAIL") else "مقدرتش أعمل ريستارت للمكتب: " + out, None, "المكتب")

HOG_MB = int(os.environ.get("HOG_MB", "100"))          # 15 min above this AND 3x the device's usual quarter = a call
HOG_ALWAYS_MB = int(os.environ.get("HOG_ALWAYS_MB", "250"))   # 15 min above this = a call whatever is usual
QUARTERS = "/data/usage_quarters.json"
# the replies a usage call offers (he said Dec 15: «الردود المفروض تختلف علي حسب الرسايل»): [text, decision]
HOG_REPLIES = [["ده أنا، بحمّل حاجة", "approve"], ["اوقف أكتر حاجة بتسحب عليه", "instructions"], ["شوف بيعمل إيه وقولّي", "instructions"]]
hog_alerts = {}   # alert id -> (mac, name, what it pulled)
hog_quiet = {}    # mac -> no call about it before this time (he answered, declined or wrote back: he knows)

def _hog_apps(mac, since=None):
    """What the device used in the router's last written hour (or since `since`, unix time) (Traffic Analyzer), for the call."""
    import sqlite3
    try:
        raw = subprocess.run(["ssh", "router", "cat /jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db"], capture_output=True, timeout=120).stdout
        open("/tmp/ta_hogs.db", "wb").write(raw)
        c = sqlite3.connect("/tmp/ta_hogs.db")
        top = c.execute("select max(timestamp) from traffic").fetchone()[0] or 0
        rows = c.execute("select app_name, sum(tx + rx) from traffic where lower(mac) = ? and timestamp > ? group by 1 order by 2 desc limit 3",
                         (mac, since if since else top - 600)).fetchall()
        c.close()
        return "، ".join(f"{a} {round(b / 1e6)} ميجا" for a, b in rows if b > 20e6)
    except Exception: return ""

# ----- the house's usage by clear names (he asked, Dec 11: «الحجات دي بالنسبالي معظمها غامض ... عايزها اوضح و اسمائها
# اوضح ... عشان افهم الاستهلاك الحقيقي فين فالبيت و اوقفه لو مش محتاجه»). The router adds up each device's bytes per
# remote address every minute (router/cc-flows.sh) and keeps the names dnsmasq answered for them; every quarter hour
# the NAS takes them, names each address (its DNS name, else its reverse name, else who owns it), sorts them into
# plain names below and keeps them per day and device (USAGE_NAMES). The app's «استهلاك النت» shows them.
USAGE_NAMES = "/data/usage_names.json"   # {"days": {"YYYY-MM-DD": {mac: {label: bytes}}}}
IP_NAMES = "/data/ip_names.json"         # {ip: [dns name, reverse name, owner, time]}
WU_BLOCK_LOG = "/data/wu_block.log"
NAME_RULES = [(re.compile(p, re.I), n) for p, n in [
    (r"windowsupdate|update\.microsoft|delivery\.mp\.microsoft|dsp\.mp\.microsoft|wustat\.windows", "Windows Update (تحديثات ويندوز)"),
    (r"googlevideo|youtube|ytimg|youtu\.be|yt3\.ggpht", "YouTube"),
    (r"netflix|nflxvideo|nflxso|nflxext", "Netflix"),
    (r"shahid|mbc\.net", "Shahid"),
    (r"watchit", "WATCH IT"),
    (r"osnplus|osn\.com", "OSN+"),
    (r"tiktok|byteoversea|ibyteimg|ttwstatic|bytedance|bytefcdn|muscdn", "TikTok"),
    (r"instagram|cdninstagram", "Instagram"),
    (r"whatsapp", "WhatsApp"),
    (r"fbcdn|facebook|fbsbx|messenger\.com|(^|\.)meta\.com", "Facebook / Messenger"),
    (r"zoom\.us|zoom\.com|zoomgov", "Zoom (اجتماعات)"),
    (r"teams\.microsoft|teams\.live|skype|lync", "Microsoft Teams"),
    (r"onedrive|sharepoint|1drv|storage\.live", "OneDrive (رفع ملفات)"),
    (r"openai|chatgpt|oaiusercontent|oaistatic", "ChatGPT"),
    (r"claude\.ai|anthropic", "Claude"),
    (r"gemini\.google|generativelanguage|bard\.google", "Gemini"),
    (r"drive\.google|docs\.google|drive\.usercontent|photos\.google|photos\.app|photoslibrary", "Google Drive / Photos"),
    (r"dl\.google\.com|edgedl\.me\.gvt1|update\.googleapis|tools\.google\.com", "تحديثات Chrome وبرامج جوجل"),
    (r"storage\.googleapis|googleusercontent", "تحميلات من Google Cloud (برامج زي Claude)"),
    (r"datadoghq|datadog", "Datadog (تقارير البرامج)"),
    (r"play\.googleapis|android\.clients|gvt1\.com|gvt2\.com|play-fe|googleplay|play\.google", "Google Play (تحديثات تطبيقات الموبايل)"),
    (r"icloud|apple\.com|mzstatic|aaplimg|cdn-apple|apple-dns", "Apple / iCloud"),
    (r"plex", "Plex"),
    (r"steam|valve", "Steam (ألعاب)"),
    (r"playstation|sonyentertainment", "PlayStation"),
    (r"xbox|gamepass", "Xbox"),
    (r"microsoft-store|storeedge|displaycatalog|(^|\.)mp\.microsoft", "Microsoft Store"),
    (r"epicgames|unrealengine", "Epic Games"),
    (r"spotify|scdn\.co", "Spotify"),
    (r"anghami", "Anghami"),
    (r"telegram|(^|\.)t\.me$", "Telegram"),
    (r"snapchat|sc-cdn|(^|\.)snap\.com", "Snapchat"),
    (r"twitter|twimg|(^|\.)x\.com$", "X (Twitter)"),
    (r"twitch|ttvnw", "Twitch"),
    (r"discord", "Discord"),
    (r"dropbox", "Dropbox"),
    (r"primevideo|aiv-cdn|aiv-delivery|amazonvideo", "Prime Video"),
    (r"tailscale", "Tailscale"),
    (r"ezviz|hik-connect|hikvision", "كاميرات EZVIZ"),
    (r"smartthings|samsung", "Samsung"),
    (r"github", "GitHub"),
    (r"netskope", "Netskope (برنامج شغل بيعدّي نت اللابتوب)"),
    (r"docker", "Docker (تحديثات الـ NAS)"),
    (r"npmjs|yarnpkg", "npm (تحميلات برامج للمطورين)"),
    (r"synology|quickconnect", "Synology"),
    (r"microsoft|msedge|office|(^|\.)live\.com|bing|msn\.com|azure|windows|msft", "Microsoft (حاجات تانية)"),
    (r"google|gstatic|1e100|googleapis|doubleclick|ggpht", "Google (حاجات تانية)"),
    (r"akamai", "Akamai (تحميلات ومواقع كبيرة)"),
    (r"cloudflare", "Cloudflare (مواقع كتير)"),
    (r"amazonaws|cloudfront|amazon", "Amazon / AWS (مواقع كتير)"),
    (r"fastly", "Fastly (مواقع كتير)"),
]]
RULE_LABELS = {n for _, n in NAME_RULES}
TA_ONLY = set(TA_NAMES.values()) - RULE_LABELS   # names only the router's guess gives (no site to block)
# what each name is, for the app's colours (one colour per kind, the same everywhere) and for the waste check below
LABEL_CAT = {}
for _cat, _labs in {
    "video": ["YouTube", "Netflix", "Shahid", "WATCH IT", "OSN+", "Prime Video", "Plex", "Twitch", "TikTok"],
    "social": ["Instagram", "WhatsApp", "Facebook / Messenger", "Telegram", "Snapchat", "X (Twitter)", "Discord"],
    "work": ["Netskope (برنامج شغل بيعدّي نت اللابتوب)", "Datadog (تقارير البرامج)", "Zoom (اجتماعات)", "Microsoft Teams", "ChatGPT", "Claude", "Gemini", "GitHub", "Tailscale"],
    "update": ["Windows Update (تحديثات ويندوز)", "Google Play (تحديثات تطبيقات الموبايل)", "Microsoft Store", "Steam (ألعاب)",
               "PlayStation", "Xbox", "Epic Games", "Docker (تحديثات الـ NAS)",
               "تحديثات Chrome وبرامج جوجل", "تحميلات من Google Cloud (برامج زي Claude)"],
    "backup": ["OneDrive (رفع ملفات)", "Google Drive / Photos", "Apple / iCloud", "Dropbox", "كاميرات EZVIZ", "Synology"],
    "music": ["Spotify", "Anghami"],
}.items():
    for _l in _labs: LABEL_CAT[_l] = _cat
for _cat, _labs in {   # the router's own guesses (_ta_label), Dec 15
    "update": ["تحميل ملفات من موقع ملفات", "تحديثات برامج", "تورنت (تحميل ملفات)"],
    "video": ["صور وفيديو من جوجل (يوتيوب / Photos)"],
}.items():
    for _l in _labs: LABEL_CAT[_l] = _cat

# Internet that goes on things nobody watches (he asked, Dec 12: «اي حاجه بتسحب نت ملوش لازمه نعمل عليه alarm»): a device
# pulling updates / game downloads, uploading a backup, a camera sending its video to the cloud (the NAS records them
# already) or the NAS pulling images: past the day's limit = one call per device and name per day (9-23), with a
# choice: stop it on the router, or leave it. Bytes per day.
WASTE = {
    "update": (700e6, "تحديثات وتحميلات", "ممكن تتأجل لآخر الشهر أو بالليل"),
    "backup": (1500e6, "رفع نسخ احتياطي وصور", "الصور والملفات ممكن تترفع على الـ NAS بدل النت"),
    "cams": (300e6, "الكاميرا بترفع فيديو على السحابة", "الـ NAS بيسجّل الكاميرات من غير نت، الرفع على السحابة مالوش لازمة"),
}
WASTE_SENT = "/data/waste_alerts.json"
waste_alerts = {}   # alert id -> (mac, device name, label)

def _waste_kind(lab):
    return "cams" if lab == "كاميرات EZVIZ" else ("backup" if LABEL_CAT.get(lab) == "backup" else LABEL_CAT.get(lab) if LABEL_CAT.get(lab) == "update" else None)

def check_waste(now=None):
    """Today's names per device (USAGE_NAMES) against WASTE; one call per device+name per day, 9:00-23:00 (a later
    check rings in the morning). Every find also goes to the logbook and -diag."""
    lt = time.localtime(now or time.time()); today = time.strftime("%Y-%m-%d", lt)
    try: un = json.load(open(USAGE_NAMES)).get("days", {}).get(today, {})
    except (OSError, ValueError): return []
    try: sent = json.load(open(WASTE_SENT))
    except (OSError, ValueError): sent = {}
    if sent.get("day") != today: sent = {"day": today, "keys": []}
    try: names = _names_over(json.load(open(USAGE)).get("names"))
    except (OSError, ValueError): names = {}
    rang = []
    for mac, labs in un.items():
        for lab, b in sorted(labs.items(), key=lambda x: -x[1]):
            kind = _waste_kind(lab)
            if not kind or b < WASTE[kind][0] or f"{mac}|{lab}" in sent["keys"]: continue
            if not 9 <= lt.tm_hour < 23: continue
            sent["keys"].append(f"{mac}|{lab}")
            name = names.get(mac, mac); _, what, tip = WASTE[kind]
            gb = f"{b / 1e9:.1f} جيجا" if b >= 1e9 else f"{round(b / 1e6)} ميجا"
            txt = f"{name} سحب النهارده {gb} على {lab} ({what}). {tip}. أوقفه من الراوتر ولا أسيبه؟"
            aid = "h-waste-" + uuid.uuid4().hex[:12]
            with lock: waste_alerts[aid] = (mac, name, lab)
            ntfy.publish("q", {"id": aid, "title": "نت مالوش لازمة", "topic": "alert", **WHO, "question": txt,
                               "options": ["اوقفه", "سيبه النهارده"], "decisions": ["approve", "decline"]})
            house_event("waste", f"{name}: {gb} على {lab}")
            ntfy.publish("diag", {"probe": "waste", "mac": mac, "name": name, "label": lab, "mb": round(b / 1e6)})
            rang.append((mac, lab))
    tmp = WASTE_SENT + ".tmp"; json.dump(sent, open(tmp, "w"), ensure_ascii=False); os.replace(tmp, WASTE_SENT)
    return rang
WU_LABEL = "Windows Update (تحديثات ويندوز)"
WU_SUSPECT = (WU_LABEL, "Akamai (تحميلات ومواقع كبيرة)")   # not «Microsoft (other)» / Store: Teams, Office, OneDrive live there
_ipn = {}

def _sync_router_scripts():
    """Puts home-agent/router/*.sh on the router when its copy differs (so a fix reaches it with the next update)."""
    try:
        have = subprocess.run(["ssh", "router", "cd /jffs/scripts && md5sum cc-*.sh 2>/dev/null; echo ch=$(cat /jffs/cc_channel 2>/dev/null); echo nas=$(cat /jffs/cc_nas 2>/dev/null)"], capture_output=True, text=True, timeout=30).stdout
        if "ch=" + ntfy.CHANNEL not in have and ntfy.CHANNEL:   # the router's watchdog (cc-watch.sh) needs the channel; it stays off Git
            subprocess.run(["ssh", "router", "cat > /jffs/cc_channel"], input=ntfy.CHANNEL, text=True, capture_output=True, timeout=30)
        nas = _clips_url()   # cc-watch asks the NAS itself on the Wi-Fi first (/cc/ping), the internet only when it doesn't answer
        if nas and "nas=" + nas not in have:
            subprocess.run(["ssh", "router", "cat > /jffs/cc_nas"], input=nas, text=True, capture_output=True, timeout=30)
        for fn, text in sorted(router_scripts.SCRIPTS.items()):
            body = text.encode()
            if hashlib.md5(body).hexdigest() + "  " + fn in have: continue
            p = subprocess.run(["ssh", "router", f"cat > /jffs/scripts/{fn}.n && chmod +x /jffs/scripts/{fn}.n && mv /jffs/scripts/{fn}.n /jffs/scripts/{fn}"],
                               input=body, capture_output=True, timeout=30)
            diag(f"router script {fn} " + ("updated" if p.returncode == 0 else "FAILED " + p.stderr.decode()[-200:]))
    except Exception as e: print("router scripts:", e, flush=True)

def _ip_owner(ip):
    """Who owns the address (RDAP, free, no key): «GOOGLE», «AKAMAI-AS», …"""
    import urllib.request
    try:
        r = urllib.request.urlopen(urllib.request.Request(f"https://rdap.org/ip/{ip}", headers={"Accept": "application/rdap+json"}), timeout=8)
        j = json.loads(r.read().decode("utf-8", "replace"))
        org = j.get("name") or ""
        for e in j.get("entities") or []:
            for v in ((e.get("vcardArray") or [None, []])[1] or []):
                if v and v[0] == "fn" and v[3]: return f"{org} {v[3]}".strip()
        return org
    except Exception: return ""

def _ip_names(ips, dns):
    """[dns name, reverse name, owner] per address, from the router's dnsmasq answers and a cache of 30 days."""
    global _ipn
    if not _ipn:
        try: _ipn = json.load(open(IP_NAMES))
        except (OSError, ValueError): _ipn = {}
    now = time.time()
    for ip, n in dns.items():
        e = _ipn.get(ip) or ["", "", "", 0]
        _ipn[ip] = [n, e[1], e[2], now]
    need = [ip for ip in ips if ip not in _ipn or (not _ipn[ip][0] and now - _ipn[ip][3] > 30 * 86400)]
    from concurrent.futures import ThreadPoolExecutor
    def look(ip):
        try: ptr = socket.gethostbyaddr(ip)[0]
        except Exception: ptr = ""
        return ip, ptr, ("" if any(r.search(ptr) for r, _ in NAME_RULES[:-6]) else _ip_owner(ip))
    if need:
        with ThreadPoolExecutor(8) as ex:
            for ip, ptr, own in ex.map(look, need[:100]):
                e = _ipn.get(ip) or ["", "", "", 0]
                _ipn[ip] = [e[0], ptr, own, now]
    if len(_ipn) > 20000:
        _ipn = dict(sorted(_ipn.items(), key=lambda x: -x[1][3])[:15000])
    try:
        json.dump(_ipn, open(IP_NAMES + ".tmp", "w")); os.replace(IP_NAMES + ".tmp", IP_NAMES)
    except OSError: pass
    return {ip: _ipn.get(ip, ["", "", "", 0]) for ip in ips}

# Dec 23 (he said the top of «البرامج» says nothing: «Google (حاجات تانية)» 28 GB…; the usage-why probe showed why):
# Google's video caches answer with a reverse name like «lclhra-az-in-f3.1e100.net» / «pnlhra-…» (the «lc» / «pn» / «nc»
# edge nodes that serve googlevideo, i.e. YouTube), while its front doors are «lhr48s06-in-f6…»; Teams' calls go to
# Microsoft's 52.112.0.0/14 and 52.122.0.0/15 relays (0.9 GB on the work laptop a day, shown as «Microsoft»)
GVIDEO_PTR = re.compile(r"^(lc|pn|nc)[a-z]{3,6}-[a-z]{2}-in-f\d+\.1e100\.net\.?$", re.I)
TEAMS_NETS = ("52.112.", "52.113.", "52.114.", "52.115.", "52.122.", "52.123.")

def _label(n):
    dn, ptr, own = n[0], n[1], n[2]
    if ptr and GVIDEO_PTR.match(ptr): return "YouTube"
    for i, text in enumerate((dn, ptr, own)):
        for r, lab in NAME_RULES:
            # a big network's name on the reverse name / the owner never beats a real DNS name (Dec 23: registry.npmjs.org
            # on Cloudflare's addresses was «Cloudflare (مواقع كتير)»)
            if text and r.search(text) and not (dn and i > 0 and lab in GENERIC_LABELS): return lab
        if i == 0 and dn:
            p = dn.lower().split(".")
            two = len(p) >= 3 and (p[-2] in ("com", "gov", "edu", "org", "net", "co", "ac", "sci") or len(p[-2]) <= 2)
            return ".".join(p[-3:] if two else p[-2:])   # a site we have no plain name for: its own name (e.g. example.com)
    if own: return "مش معروف (" + own.split()[0][:24] + ")"
    return "مش معروف"

GH_NETS = "/data/github_nets.json"
_gh = {"nets": None, "at": 0}
GH_SEEN = "/data/github_addrs.json"
GH_HOSTS = ("github.com", "codeload.github.com", "api.github.com", "raw.githubusercontent.com", "objects.githubusercontent.com",
            "release-assets.githubusercontent.com", "ghcr.io", "pkg-containers.githubusercontent.com")

def usage_relabel_1223_once():
    """Dec 23: what the new rules name (Google's video caches → YouTube, Teams' relays, npm) moves out of the unclear names
    for the days whose addresses are kept (`gip`, 3 days). Never adds bytes."""
    mark = "/data/usage_relabel_1223"
    if os.path.exists(mark): return
    time.sleep(90)
    try: u = json.load(open(USAGE_NAMES)); ipn = json.load(open(IP_NAMES))
    except (OSError, ValueError): return
    moved = {}
    for day, macs in (u.get("gip") or {}).items():
        for mac, ips in macs.items():
            labs = u.get("days", {}).get(day, {}).get(mac)
            if not labs: continue
            for ip in list(ips):
                n = ipn.get(ip) or ["", "", "", 0]
                new = _label(n)
                if new == "Microsoft (حاجات تانية)" and ip.startswith(TEAMS_NETS): new = "Microsoft Teams"
                old = next((o for o, k in (("Google (حاجات تانية)", "YouTube"), ("Microsoft (حاجات تانية)", "Microsoft Teams"),
                                           ("Cloudflare (مواقع كتير)", None)) if (k == new) or (k is None and new not in GENERIC_LABELS and not _unclear(new) and "cloudflare" in (n[2] or "").lower())), None)
                if not old or new == old: continue
                b = min(ips[ip], labs.get(old, 0))
                if b <= 0: continue
                labs[old] -= b; labs[new] = labs.get(new, 0) + b; moved[new] = moved.get(new, 0) + b
                del ips[ip]
                if labs.get(old, 1) <= 1e5: labs.pop(old, None)
    with open(USAGE_NAMES + ".tmp", "w") as f: json.dump(u, f, ensure_ascii=False)
    os.replace(USAGE_NAMES + ".tmp", USAGE_NAMES)
    open(mark, "w").write(json.dumps({k: round(v / 1e6) for k, v in moved.items()}))
    diag("usage names: moved out of the unclear names " + ", ".join(f"{k} {v / 1e6:.0f} MB" for k, v in moved.items()))

def github_relabel_once():
    """Dec 16 «github يظهر باسمه مش مايكروسوفت»: the last days' bytes on GitHub's addresses that were counted as
    «Microsoft (حاجات تانية)» move to «GitHub» (the addresses behind the unclear names are kept 3 days, `gip`)."""
    mark = "/data/gh_relabel_1216"
    if os.path.exists(mark): return
    try: u = json.load(open(USAGE_NAMES))
    except (OSError, ValueError): return
    moved = 0
    for day, macs in (u.get("gip") or {}).items():
        for mac, ips in macs.items():
            labs = u.get("days", {}).get(day, {}).get(mac)
            if not labs: continue
            for ip in [ip for ip in ips if _in_github(ip)]:
                b = min(ips[ip], labs.get("Microsoft (حاجات تانية)", 0))
                if b <= 0: continue
                labs["Microsoft (حاجات تانية)"] -= b; labs["GitHub"] = labs.get("GitHub", 0) + b; moved += b
                del ips[ip]
            if labs.get("Microsoft (حاجات تانية)", 1) <= 0: labs.pop("Microsoft (حاجات تانية)", None)
    with open(USAGE_NAMES + ".tmp", "w") as f: json.dump(u, f, ensure_ascii=False)
    os.replace(USAGE_NAMES + ".tmp", USAGE_NAMES)
    open(mark, "w").write(f"{moved / 1e6:.0f} MB")
    diag(f"usage names: {moved / 1e6:.0f} MB of GitHub's addresses moved from «Microsoft (حاجات تانية)» to «GitHub»")

def _in_github(ip):
    """GitHub's own addresses (api.github.com/meta, read once a day; web, api, git, packages, pages: not «actions», which
    are all of Azure)."""
    import ipaddress
    if _gh["nets"] is None or time.time() - _gh["at"] > 86400:
        _gh["at"] = time.time()
        cidrs = []
        try:
            import urllib.request
            j = json.loads(urllib.request.urlopen("https://api.github.com/meta", timeout=10).read())
            cidrs = sorted({c for k in ("web", "api", "git", "packages", "pages", "importer") for c in j.get(k, []) if ":" not in c})
            if cidrs: json.dump(cidrs, open(GH_NETS, "w"))
        except Exception:
            try: cidrs = json.load(open(GH_NETS))
            except (OSError, ValueError): cidrs = ["140.82.112.0/20", "143.55.64.0/20", "185.199.108.0/22", "192.30.252.0/22"]
        # the names the NAS itself downloads from: their addresses aren't all in meta's lists (Dec 16: codeload's
        # 20.26.156.216 read as «Microsoft (حاجات تانية)», 800 MB a day of the NAS's own updates); kept as they rotate
        try: seen = set(json.load(open(GH_SEEN)))
        except (OSError, ValueError): seen = set()
        import socket
        for h in GH_HOSTS:
            try: seen |= {ai[4][0] for ai in socket.getaddrinfo(h, 443, socket.AF_INET)}
            except OSError: pass
        try: json.dump(sorted(seen)[-200:], open(GH_SEEN, "w"))
        except OSError: pass
        _gh["nets"] = [ipaddress.ip_network(c, strict=False) for c in cidrs + sorted(seen)]
    try: a = ipaddress.ip_address(ip)
    except ValueError: return False
    return any(a in n for n in _gh["nets"])

GENERIC_LABELS = {"Microsoft (حاجات تانية)", "Google (حاجات تانية)", "Akamai (تحميلات ومواقع كبيرة)", "Cloudflare (مواقع كتير)",
                  "Amazon / AWS (مواقع كتير)", "Fastly (مواقع كتير)"}

def _unclear(lab):
    """A name that doesn't say what it is: a big network many sites share, or one we couldn't name."""
    return lab in GENERIC_LABELS or lab.startswith("مش معروف") or "مش واضح" in lab

def _flows_record(flows_txt, ip2mac):
    """The router's sums since the last quarter -> {mac: {label: bytes}}, {mac: {label: {ip: bytes}}}; added to USAGE_NAMES."""
    part, _, dns_txt = flows_txt.partition("==dns")
    rows = []
    for l in part.splitlines():
        f = l.split()
        if len(f) == 3 and f[2].isdigit(): rows.append((f[0], f[1], int(f[2])))
    if not rows: return {}, {}
    dns = {f[0]: f[1] for f in (l.split() for l in dns_txt.splitlines()) if len(f) == 2}
    names = _ip_names(sorted({r[1] for r in rows}), dns)
    per, ips, ev = {}, {}, {}
    for lan, ip, b in rows:
        mac = ip2mac.get(lan, lan); lab = _label(names.get(ip, ["", "", "", 0]))
        if lab == "Microsoft (حاجات تانية)" and ip.startswith(TEAMS_NETS): lab = "Microsoft Teams"
        if _unclear(lab) and _in_github(ip): lab = "GitHub"   # GitHub sits on Microsoft's addresses (Dec 15: 413 MB «Microsoft (other)» on the NAS)
        per.setdefault(mac, {}); per[mac][lab] = per[mac].get(lab, 0) + b
        if lab not in RULE_LABELS: ev.setdefault(lab, names.get(ip, ["", "", "", 0])[:3] + [ip])
        ips.setdefault(mac, {}).setdefault(lab, {}); ips[mac][lab][ip] = ips[mac][lab].get(ip, 0) + b
    try: u = json.load(open(USAGE_NAMES))
    except (OSError, ValueError): u = {"days": {}}
    day = time.strftime("%Y-%m-%d", time.localtime(time.time() - 60))
    dd = u["days"].setdefault(day, {})
    for mac, labs in per.items():
        m = dd.setdefault(mac, {})
        for lab, b in labs.items(): m[lab] = m.get(lab, 0) + b
    for k in sorted(u["days"])[:-62]: del u["days"][k]
    first, seen = u.setdefault("first", {}), u.setdefault("seen", {})
    for labs in per.values():
        for lab in labs: first.setdefault(lab, day)
    seen.update(ev)   # what each unclear name was (dns name, reverse name, owner, an address), for naming it
    # the addresses behind the unclear names (Cloudflare, «Microsoft (other)», «مش معروف»…) per day and device, so a
    # better name found later (another device's DNS answer, the router's own app guess) can be put on them (Dec 15)
    gip = u.setdefault("gip", {}); gd = gip.setdefault(day, {})
    for mac, labs in ips.items():
        for lab, d in labs.items():
            if not _unclear(lab): continue
            m = gd.setdefault(mac, {})
            for ip, b in d.items(): m[ip] = m.get(ip, 0) + b
            if len(m) > 300: gd[mac] = dict(sorted(m.items(), key=lambda x: -x[1])[:200])
    for k in sorted(gip)[:-3]: del gip[k]
    if len(seen) > 3000: u["seen"] = dict(list(seen.items())[-2000:])
    json.dump(u, open(USAGE_NAMES + ".tmp", "w"), ensure_ascii=False); os.replace(USAGE_NAMES + ".tmp", USAGE_NAMES)
    return per, ips

_wu_seen = {}
def _wu_block(wuta_txt, ips, mac2ip=None):
    """He asked (Dec 11): Windows Update's addresses change a lot: each quarter, if a device pulled Windows Update
    (Traffic Analyzer's count grew, or our names say so), the addresses it pulled them from go on the router's block
    list (cc-wu.sh, each kept 3 days: a big download site can be shared with other things). Not after he put it back."""
    if os.path.exists(WU_OFF): return
    grew = set()
    for l in wuta_txt.splitlines():
        f = l.split("|")
        if len(f) == 2 and f[1].strip().isdigit():
            mac, b = f[0].strip().lower(), int(f[1])
            if mac in _wu_seen and b - _wu_seen[mac] > 5e6: grew.add(mac)
            _wu_seen[mac] = b
    add = {}
    for mac, labs in ips.items():
        for lab, d in labs.items():
            for ip, b in d.items():
                if (lab == WU_LABEL and b > 1e6) or (mac in grew and lab in WU_SUSPECT and b > 20e6):
                    add[ip] = (mac, lab, b)
    # the block applies only to the PCs that pulled Windows Update (ccwupc): a big download site shared with other
    # things (Akamai) stays open for every other device in the house
    # by MAC: the router finds their addresses now (an old address given to a phone is not blocked)
    pcs = {m for m in grew | {m for m, labs in ips.items() if labs.get(WU_LABEL)} if re.fullmatch(r"[0-9a-f]{2}(:[0-9a-f]{2}){5}", m)}
    if pcs: subprocess.run(["ssh", "router", "sh /jffs/scripts/cc-wu.sh pc " + " ".join(sorted(pcs))], capture_output=True, text=True, timeout=60)
    if not add: return
    out = subprocess.run(["ssh", "router", "sh /jffs/scripts/cc-wu.sh add " + " ".join(add)], capture_output=True, text=True, timeout=60).stdout.strip()
    try:
        with open(WU_BLOCK_LOG, "a") as f:
            for ip, (mac, lab, b) in add.items(): f.write(f"{time.strftime('%Y-%m-%d %H:%M')} {ip} {mac} {lab} {round(b / 1e6)}MB\n")
    except OSError: pass
    house_event("net", f"اتمنع {len(add)} عنوان بيتسحب منه تحديثات ويندوز")
    ntfy.publish("diag", {"probe": "wu-block", "added": out, "ips": {ip: [m, l, round(b / 1e6)] for ip, (m, l, b) in add.items()}})


_recent = []   # [(time, {mac: {label: bytes}})] of the last hour, for the hog calls
_ip2mac = {}
def _recent_labels(sec):
    out = {}
    for t, per in _recent:
        if time.time() - t <= sec + 60:
            for mac, labs in per.items():
                for l, b in labs.items(): out.setdefault(mac, {})[l] = out.get(mac, {}).get(l, 0) + b
    return out

def watch_names():
    """He asked (Dec 11): «عايز ال list دي تتحدث باستمرار»: the usage names are taken from the router every 3
    minutes (not each quarter); Windows Update's addresses are checked with them, its hosts re-resolved each quarter;
    the router's scripts are checked hourly."""
    time.sleep(90); n = 0
    while True:
        try:
            if n % 20 == 0: _sync_router_scripts()
            if n % 5 == 2:   # a name he changed on the router's page, or one the router hasn't taken yet (Dec 17)
                try: _usage_names()
                except Exception as e: print("names:", e, flush=True)
            cmd = ("cat /proc/net/arp; echo ==flows; sh /jffs/scripts/cc-flows.sh take; echo ==wuta; sqlite3 /jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db "
                   "\"select lower(mac), sum(rx + tx) from traffic where app_name = 'Windows Update' and timestamp > strftime('%s', 'now') - 86400 group by 1\""
                   "; echo ==net; cat /jffs/ccnet.log 2>/dev/null; echo ==ping; tail -20 /tmp/ccnet.ping 2>/dev/null; echo ==fail; cat /tmp/ccnet.fail 2>/dev/null"
                   "; echo ==pz; cat /jffs/ccpause.list 2>/dev/null; echo ==sc; cat /jffs/ccsched.list 2>/dev/null"
                   "; echo ==wanx; sh /jffs/scripts/cc-wan.sh show 2>/dev/null")
            cmd = ("echo ==dot0; r=$(nvram get lan_ipaddr); grep -E ' dport=(53|853) ' /proc/net/nf_conntrack | grep -v \"dst=$r \" "
                   "| awk '{ s=\"\"; d=\"\"; p=\"\"; for (i=1;i<=NF;i++) { if ($i ~ /^src=/ && s==\"\") s=substr($i,5); else if ($i ~ /^dst=/ && d==\"\") d=substr($i,5); else if ($i ~ /^dport=/ && p==\"\") p=substr($i,7) } print s, d, p }' | sort -u | head -40; "
                   "echo ==dot1; cat /var/lib/misc/dnsmasq.leases; echo ==arp; " + cmd)
            t_ssh = time.time()
            out = subprocess.run(["ssh", "router", cmd], capture_output=True, text=True, timeout=120).stdout
            if out.startswith("==dot0"):
                dot, _, out = out.partition("==dot1\n")
                try: _own_dns_note(dot)
                except Exception as e: print("own dns:", e, flush=True)
            out, got_w, wan_txt = out.partition("==wanx\n")
            try:
                if got_w and "==days" in wan_txt: _wan_update(wan_txt)
            except Exception as e: print("wan:", e, flush=True)
            out, got_pz, pz_txt = out.partition("==pz\n")
            try:
                if got_pz and "==sc" in pz_txt: _pause_sync(pz_txt, t_ssh)   # only a full answer (an ssh cut short must not clear them)
            except Exception as e: print("pause sync:", e, flush=True)
            out, _, net_txt = out.partition("==net\n")
            out, _, wuta_txt = out.partition("==wuta")
            try: _netcut_update(net_txt)
            except Exception as e: print("netcut:", e, flush=True)
            arp, _, flows_txt = out.partition("==flows")
            leases, _, arp = arp.partition("==arp")
            for l in leases.splitlines():   # a device whose ARP entry expired is still known by its lease
                f = l.split()
                if len(f) >= 3 and ":" in f[1]: _ip2mac[f[2]] = f[1].lower()
            for f in (l.split() for l in arp.splitlines()):
                if len(f) >= 4 and f[0][:1].isdigit() and f[3] != "00:00:00:00:00:00": _ip2mac[f[0]] = f[3].lower()
            ip2mac = dict(_ip2mac)
            try: _netdev_update(leases, arp)
            except Exception as e: print("netdev:", e, flush=True)
            per, ips = _flows_record(flows_txt, ip2mac)
            _recent.append((time.time(), per)); del _recent[:-25]
            _wu_block(wuta_txt, ips, {m: i for i, m in ip2mac.items()})
            if n % 5 == 0:   # its own ssh: 30 lookups must never cost the usage just taken
                wu_txt = subprocess.run(["ssh", "router", "sh /jffs/scripts/cc-wu.sh resolve"], capture_output=True, text=True, timeout=180).stdout
                if wu_txt.strip() and "added 0" not in wu_txt: diag("wu resolve: " + wu_txt.strip()[-200:])
        except Exception as e: print("names:", e, flush=True)
        n += 1
        time.sleep(180)

OWN_DNS = "/data/own_dns.json"   # {mac: [where it asks, last seen]}: devices that ask DNS somewhere other than the router
def _own_dns_note(txt):
    """Phones with Private DNS (dns.google on :853) or a hard-coded DNS server: dnsmasq never sees which sites they open,
    so their usage falls to «Google (حاجات تانية)» and a block by name misses them (Dec 15: Koki Phone, T-Air)."""
    try: d = json.load(open(OWN_DNS))
    except (OSError, ValueError): d = {}
    now = time.time(); ch = False
    for l in txt.splitlines():
        f = l.split()
        if len(f) != 3 or not f[0][:1].isdigit(): continue
        src, dst, port = f
        mac = _ip2mac.get(src)   # a home device only: the router's own questions (its VPN, its WAN address) have no lease
        if not mac or mac == "00:00:00:00:00:00": continue
        w = dst + (":853" if port == "853" else "")
        if mac not in d or d[mac][0] != w or now - d[mac][1] > 600: d[mac] = [w, now]; ch = True
    for m in [m for m, v in d.items() if now - v[1] > 3 * 86400]: del d[m]; ch = True
    if ch:
        tmp = OWN_DNS + ".tmp"; json.dump(d, open(tmp, "w")); os.replace(tmp, OWN_DNS)

def _own_dns():
    try: return {m: v[0] for m, v in json.load(open(OWN_DNS)).items() if time.time() - v[1] < 86400}
    except (OSError, ValueError): return {}

NETCUTS = "/data/net_cuts.json"   # the internet line's cuts, from the router's ping (cc-net.sh): {"cuts": [[from, to]], "ping": [[t, ms]], "down": t|null}
def _netcut_update(txt):
    """The router pings the internet every minute and keeps each cut (2 minutes or more) in /jffs/ccnet.log; a new one
    goes to the logbook («النت قطع ٧ دقايق»). The first read takes the old ones in quietly."""
    if "==ping" not in txt or "==fail" not in txt: return   # the ssh was cut short: keep what we know
    log, _, rest = txt.partition("==ping")
    ping, _, fail = rest.partition("==fail")
    try: d = json.load(open(NETCUTS))
    except (OSError, ValueError): d = {}
    first = "cuts" not in d
    have = {tuple(c) for c in d.get("cuts", [])}
    for ln in log.splitlines():
        f = ln.split()
        if len(f) == 2 and f[0].isdigit() and f[1].isdigit():
            c = (int(f[0]), int(f[1]))
            if c not in have and c[1] >= c[0]:
                have.add(c)
                if not first and time.time() - c[1] < 2 * 86400:   # only a recent one is news (old lines can come back after trims)
                    m = max(1, round((c[1] - c[0]) / 60))
                    mt = "دقيقة" if m == 1 else "دقيقتين" if m == 2 else f"{m} دقايق" if m <= 10 else f"{m} دقيقة" if m < 60 else f"{m // 60} ساعة و{m % 60} دقيقة"
                    house_event("netdown", f"النت قطع {mt} (من {time.strftime('%H:%M', time.localtime(c[0]))})")
                    diag(f"internet cut {m} min from {time.strftime('%F %H:%M', time.localtime(c[0]))}")
    d["cuts"] = sorted(have)[-1000:]   # more than the router keeps (600), so none of its lines looks new again
    pg = [[int(a), int(b)] for a, b in (l.split()[:2] for l in ping.splitlines() if len(l.split()) >= 2) if a.isdigit() and b.isdigit()]
    if pg: d["ping"] = pg[-20:]; _ping_keep(pg)
    fs = fail.split()
    d["down"] = int(fs[0]) if len(fs) >= 2 and fs[0].isdigit() and fs[1].isdigit() and int(fs[1]) >= 2 else None
    d["at"] = time.time()
    tmp = NETCUTS + ".tmp"; json.dump(d, open(tmp, "w")); os.replace(tmp, NETCUTS)

# The ping over weeks and months (he asked Dec 18: «رسم ال ping فوق خليه يتحرك مع ال شهور»): the router keeps only the last
# hour, so the NAS sums each hour (median, lowest, highest, how many minutes answered) into PING_HIST, written once an hour
# (NVMe first: the minutes of the hour in progress stay in memory). 93 days are kept.
PING_HIST = "/data/ping_hist.json"   # [[hour start, median, min, max, minutes answered], ...]
_ping_now = {}   # {minute epoch: ms} of hours not closed yet

def _ping_load():
    try: h = json.load(open(PING_HIST))
    except (OSError, ValueError): h = []
    return h if isinstance(h, list) else []

def _ping_keep(pg, now=None):
    now = now or time.time()
    for t, ms in pg: _ping_now[int(t) // 60 * 60] = int(ms)
    cur = int(now) // 3600 * 3600; done = sorted({t // 3600 * 3600 for t in _ping_now if t < cur})
    if not done: return
    h = _ping_load(); have = {e[0] for e in h}
    for hr in done:
        v = sorted(ms for t, ms in _ping_now.items() if hr <= t < hr + 3600)
        for t in [t for t in _ping_now if hr <= t < hr + 3600]: del _ping_now[t]
        if hr not in have and v: h.append([hr, v[len(v) // 2], v[0], v[-1], len(v)])
    h = sorted(e for e in h if e[0] > now - 93 * 86400)
    tmp = PING_HIST + ".tmp"; json.dump(h, open(tmp, "w")); os.replace(tmp, PING_HIST)

def _ping_view(now=None):
    """For the app's chart, per period: the last 7 days in 2-hour steps, 30 days in 6-hour steps, 90 days by day; each
    step's median (the usual) and highest, null where nothing was kept. `since` = the first hour kept."""
    now = now or time.time(); h = _ping_load()
    if not h: return {}
    out = {"since": h[0][0]}
    for days, step in ((7, 7200), (30, 21600), (90, 86400)):
        end = int(now) // step * step + step; start = end - days * 86400; n = days * 86400 // step
        med, mx = [None] * n, [None] * n; got = {}
        for e in h:
            if start <= e[0] < end: got.setdefault((e[0] - start) // step, []).append(e)
        for i, es in got.items():
            ms = sorted(e[1] for e in es); med[i] = ms[len(ms) // 2]; mx[i] = max(e[3] for e in es)
        out[str(days)] = {"from": start, "step": step, "med": med, "max": mx}
    return out

def _netq_info():
    """For the app's «خط النت»: the cuts (3 months, newest first), the round trip now and its usual value."""
    try: d = json.load(open(NETCUTS))
    except (OSError, ValueError): return {}
    pg = [p[1] for p in d.get("ping") or []]
    return {"cuts": [{"from": a, "to": b} for a, b in (d.get("cuts") or [])[::-1] if time.time() - b < 93 * 86400][:300],
            "ping": pg[-1] if pg else None, "ping_med": sorted(pg)[len(pg) // 2] if pg else None, "down": d.get("down"), "at": d.get("at"),
            "pings": (d.get("ping") or [])[-20:], "hist": _ping_view()}

NETDEV = "/data/net_devices.json"   # every device ever seen on the home network: {"init": t, "devs": {mac: {ip, host, first, last}}}
def _netdev_load():
    try: return json.load(open(NETDEV))
    except (OSError, ValueError): return {}

def _netdev_update(leases, arp):
    """«الأجهزة على الشبكة» (like Fing): each 3 min the router's DHCP leases and ARP table say who is on the network now;
    a device never seen before (after the first hour of keeping the list) goes to the logbook as «جهاز جديد»."""
    now = time.time(); d = _netdev_load(); devs = d.setdefault("devs", {}); d.setdefault("init", now)
    seen = {}
    for l in leases.splitlines():
        f = l.split()
        if len(f) >= 4 and ":" in f[1]:
            seen.setdefault(f[1].lower(), {})["ip"] = f[2]
            if f[3] != "*": seen[f[1].lower()]["host"] = f[3]
    on = set()
    for f in (l.split() for l in arp.splitlines()):
        if len(f) >= 6 and f[0][:1].isdigit() and f[3] != "00:00:00:00:00:00" and f[2].startswith("0x") and int(f[2], 16) & 2 and f[5].startswith("br"):
            m = f[3].lower(); on.add(m); seen.setdefault(m, {})["ip"] = f[0]
    for m, info in seen.items():
        e = devs.get(m)
        if e is None:
            e = devs[m] = {"first": now}
            if now - d["init"] > 3600:
                nm = info.get("host") or _usage_names_cached().get(m) or m
                house_event("newdev", f"جهاز جديد دخل الشبكة: {nm} ({info.get('ip', '')})"); diag(f"new device on the network: {m} {nm} {info.get('ip', '')}")
        e.update(info)
        if m in on: e["last"] = now
    tmp = NETDEV + ".tmp"; json.dump(d, open(tmp, "w")); os.replace(tmp, NETDEV)

def _usage_names_cached():
    try: return _names_over(json.load(open(USAGE)).get("names"))
    except (OSError, ValueError): return {}

def _net_view():
    """For the app: every device known, online first, with its name, address, when first and last seen, today's MB."""
    d = _netdev_load().get("devs") or {}; names = _usage_names_cached(); now = time.time()
    try: today = (json.load(open(USAGE)).get("days") or {}).get(time.strftime("%Y-%m-%d")) or {}
    except (OSError, ValueError): today = {}
    paused = _paused(); sched = _sched(); out = []
    for m, e in d.items():
        out.append({"mac": m, "name": names.get(m) or e.get("host") or "", "host": e.get("host") or "", "ip": e.get("ip") or "",
                    "on": now - e.get("last", 0) < 420, "first": round(e.get("first", 0)), "last": round(e.get("last", 0)),
                    "mb": round(sum(today.get(m) or [0, 0]) / 1e6), **({"paused": paused[m]} if m in paused else {}),
                    **({"sched": sched[m]} if m in sched else {})})
    out.sort(key=lambda x: (not x["on"], -x["mb"], -x["last"]))
    return out[:120]

NAME_LEARNED = "/data/name_learned.json"   # {unclear label: plain name} (Claude names what NAME_RULES doesn't know)
def _learned():
    try: return json.load(open(NAME_LEARNED))
    except (OSError, ValueError): return {}

def name_new_things():
    """He asked (Dec 11): «كل ما يظهر حاجة جديدة تبقى واضحة». Every 30 min, whatever got a name we have no plain
    name for (a bare site name, «مش معروف (owner)») with 5 MB or more in the last 2 days goes to Claude on the NAS
    with what is known about it (its DNS name, reverse name, owner, an address); the plain names come back and
    are kept (NAME_LEARNED); the app shows them in place of the unclear ones, old days too."""
    time.sleep(300)
    while True:
        try:
            u = json.load(open(USAGE_NAMES)); learned = _learned()
            days = sorted(u.get("days", {}))[-2:]; tot = {}
            for d in days:
                for labs in u["days"][d].values():
                    for l, b in labs.items(): tot[l] = tot.get(l, 0) + b
            tries = learned.setdefault("__tries__", {})
            ask = {l: u.get("seen", {}).get(l, []) for l, b in sorted(tot.items(), key=lambda x: -x[1])
                   if b >= 5e6 and l not in RULE_LABELS and l not in learned and tries.get(l, 0) < 2}
            for l in list(ask)[:25]: tries[l] = tries.get(l, 0) + 1
            ask = dict(list(ask.items())[:25])
            if ask:   # the tries are kept before asking: a failed answer must not make the same ones go every hour
                json.dump(learned, open(NAME_LEARNED + ".tmp", "w"), ensure_ascii=False); os.replace(NAME_LEARNED + ".tmp", NAME_LEARNED)
                prompt = ("Name internet traffic for a home usage page, so the owner (Egyptian) understands what used his internet. "
                          "For each item below (key: [dns name, reverse dns name, network owner, an address]) say what service or app it "
                          "most likely is, as a short clear name: the brand in English, then 1-3 Arabic words in parentheses saying "
                          "what it is, e.g. \"Netflix (أفلام)\", \"Bitdefender (تحديثات الأنتي فيروس)\", \"Hetzner (سيرفر في ألمانيا)\". "
                          "You may look an address or name up with dig, nslookup or host only (no whois, no curl, nothing else, change nothing). If it can't be told, give "
                          "the owner's plain name and «(مش واضح)»; a rented-server / hosting network with no site name at all is most likely a VPN or a "
                          "server someone rents: then «<owner> (سيرفر مأجر)». Answer with ONE line of JSON only: {key: name}.\n"
                          + json.dumps(ask, ensure_ascii=False))
                res, _ = run_claude(prompt, mode="report", model="haiku", turns="8")
                m = re.search(r"\{.*\}", res or "", re.S)
                got = json.loads(m.group(0)) if m else {}
                for k, v in got.items():
                    if k in ask and isinstance(v, str) and 2 < len(v) < 80: learned[k] = v.strip()
                json.dump(learned, open(NAME_LEARNED + ".tmp", "w"), ensure_ascii=False); os.replace(NAME_LEARNED + ".tmp", NAME_LEARNED)
                if any(learned.get(k) for k in ask): house_event("net", "اتعرف إيه هي: " + "، ".join(learned[k] for k in ask if learned.get(k))[:180])
                ntfy.publish("diag", {"probe": "names-learned", "asked": len(ask), "got": {k: learned.get(k) for k in ask}})
        except Exception as e: print("name_new_things:", e, flush=True)
        time.sleep(3600)

# Dec 24 (he asked again «ليه اول اكبر ٤ حجات مش معروف ايه ده»; the usage-old probe): these networks are rented servers
# (UK / US / Kazakh hosting) reached with no site name by any device in the house (no DNS answer, no reverse name, no
# router guess): an app tunnelling everything (a VPN / proxy), the NAS can't see inside it. Said so plainly.
HOSTED_VPN = {"legend next": "Legend Next", "novacloud": "NovaCloudHosting", "limestone": "Limestone Networks", "netutils": "Netutils",
              "ghostnet": "NovaCloudHosting"}
def _hosted_vpn_name(v):
    low = (v or "").lower()
    for k, n in HOSTED_VPN.items():
        if k in low and "مش واضح" in (v or ""): return n + " (سيرفر مأجر)"
    return None

def usage_vpn_names_1224_once():
    """the learned «X (مش واضح)» of those networks become «X (سيرفر مأجر)», old days too (the view maps them). b: he said
    the VPN is on the router only (ProtonVPN UK, every device goes through it), not on the phone / the Macbook: no «VPN» here."""
    mark = "/data/usage_vpn_1224b"
    if os.path.exists(mark): return
    ln = _learned(); ch = {}
    for k, v in list(ln.items()):
        if k.startswith("__") or not isinstance(v, str): continue
        n = _hosted_vpn_name(v) or (v.replace(" (سيرفر مأجر، غالباً VPN)", " (سيرفر مأجر)") if "غالباً VPN" in v else None)
        if n: ln[k] = n; ch[k] = n
    json.dump(ln, open(NAME_LEARNED + ".tmp", "w"), ensure_ascii=False); os.replace(NAME_LEARNED + ".tmp", NAME_LEARNED)
    open(mark, "w").write(json.dumps(ch, ensure_ascii=False))
    diag("usage names: rented servers named plainly: " + ", ".join(sorted(set(ch.values()))))

def _cert_name(ip, timeout=5):
    """Dec 24 (he: «مهم جدا توصل لاسم كل حاجه بتروح فين… خصوصا ال top10»): an address with no site name (the phone and the
    Macbook ask DNS elsewhere, so the router never sees the name) says who it is in its own TLS certificate: one handshake,
    nothing sent, the certificate's site names read (not checked: it is only a name). "" when it doesn't answer."""
    import ssl, tempfile
    try:
        ctx = ssl.create_default_context(); ctx.check_hostname = False; ctx.verify_mode = ssl.CERT_NONE
        with socket.create_connection((ip, 443), timeout) as raw, ctx.wrap_socket(raw) as t:
            der = t.getpeercert(binary_form=True)
        d = "/dev/shm" if os.path.isdir("/dev/shm") else None   # RAM, never the NVMe
        with tempfile.NamedTemporaryFile("w", suffix=".pem", dir=d, delete=True) as f:
            f.write(ssl.DER_cert_to_PEM_cert(der)); f.flush()
            c = ssl._ssl._test_decode_cert(f.name)
        names = [v for k, v in c.get("subjectAltName", ()) if k == "DNS"]
        names += [v for rdn in c.get("subject", ()) for k, v in rdn if k == "commonName"]
        names = [n.lstrip("*.").lower() for n in names if n and "." in n and not re.fullmatch(r"[\d.]+", n)
                 and not re.search(r"(^|\.)(default\.domain|localhost|localdomain|example\.(com|org)|invalid|local|lan)$|traefik\.default|kubernetes", n.lower())]
        # the most telling one: a name our rules know, else the first
        for n in names:
            if any(r.search(n) for r, _ in NAME_RULES): return n
        return names[0] if names else ""
    except Exception:
        return ""

_CERT_TRIED = {}   # ip -> when (in memory: a restart may try again, it is cheap)

def cert_names_once(limit=40):
    """The unclear addresses with the most bytes (the kept days, `gip`) and the addresses of the unclear owner names of the
    month: a name from their certificate; their bytes move to it (kept days), and an owner name whose addresses all say the
    same thing gets that name in the old days too (NAME_LEARNED)."""
    global _ipn
    try: u = json.load(open(USAGE_NAMES))
    except (OSError, ValueError): return {}
    if not _ipn:
        try: _ipn = json.load(open(IP_NAMES))
        except (OSError, ValueError): _ipn = {}
    by = {}
    for day, macs in (u.get("gip") or {}).items():
        for mac, ips in macs.items():
            for ip, b in ips.items(): by[ip] = by.get(ip, 0) + b
    ln = _learned(); now = time.time()
    unclear_owner = {k for k in ln if k.startswith("مش معروف (") and isinstance(ln[k], str) and ("مش واضح" in ln[k] or "سيرفر مأجر" in ln[k])}
    for ip, n in _ipn.items():   # the addresses behind the month's unclear owner names, even with no bytes kept
        if n and not n[0] and n[2] and ("مش معروف (" + n[2].split()[0][:24] + ")") in unclear_owner: by.setdefault(ip, 1)
    want = [ip for ip, b in sorted(by.items(), key=lambda x: -x[1]) if not (_ipn.get(ip) or [""])[0] and now - _CERT_TRIED.get(ip, 0) > 7 * 86400
            and (by[ip] >= 5e6 or by[ip] == 1)][:limit]
    got = {}
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(6) as ex:
        for ip, nm in zip(want, ex.map(_cert_name, want)):
            _CERT_TRIED[ip] = now
            if nm: got[ip] = nm
    if not got: return {}
    old = {ip: _label(_ipn.get(ip) or ["", "", "", 0]) for ip in got}
    for ip, nm in got.items():
        e = _ipn.get(ip) or ["", "", "", 0]; _ipn[ip] = [nm, e[1], e[2], now]
    try: json.dump(_ipn, open(IP_NAMES + ".tmp", "w")); os.replace(IP_NAMES + ".tmp", IP_NAMES)
    except OSError: pass
    moved = {}
    for day, macs in (u.get("gip") or {}).items():
        for mac, ips in macs.items():
            labs = u.get("days", {}).get(day, {}).get(mac)
            if not labs: continue
            for ip in [ip for ip in ips if ip in got]:
                new = _label(_ipn[ip]); o = old[ip]
                if new == o or _unclear(new): continue
                b = min(ips[ip], labs.get(o, 0))
                if b <= 0: continue
                labs[o] -= b; labs[new] = labs.get(new, 0) + b; moved[new] = moved.get(new, 0) + b
                if not _unclear(new): del ips[ip]
                if labs.get(o, 1) <= 1e5: labs.pop(o, None)
    if moved:
        with open(USAGE_NAMES + ".tmp", "w") as f: json.dump(u, f, ensure_ascii=False)
        os.replace(USAGE_NAMES + ".tmp", USAGE_NAMES)
    # an unclear owner name whose known addresses all name the same thing: that name, old days too
    named = {}
    for ip, n in _ipn.items():
        if not n or not n[2]: continue
        k = "مش معروف (" + n[2].split()[0][:24] + ")"
        if k in unclear_owner: named.setdefault(k, []).append(_label(n) if n[0] else None)
    for k, labs in named.items():
        ok = [x for x in labs if x and not _unclear(x)]
        if ok and len(set(ok)) == 1 and len(ok) * 10 >= len(labs) * 7: ln[k] = ok[0] + " (من شهادته)"
    json.dump(ln, open(NAME_LEARNED + ".tmp", "w"), ensure_ascii=False); os.replace(NAME_LEARNED + ".tmp", NAME_LEARNED)
    diag("usage names by certificate: " + ", ".join(f"{ip} {nm}" for ip, nm in list(got.items())[:15])
         + (" · moved " + ", ".join(f"{k} {v / 1e6:.0f} MB" for k, v in moved.items()) if moved else ""))
    return got

def cert_names_loop():
    time.sleep(240)
    while True:
        try: cert_names_once()
        except Exception as e: print("cert_names:", e, flush=True)
        time.sleep(2 * 3600)

PAUSED = "/data/paused.json"   # {mac: until (0 = until he puts it back)}: a copy of the router's /jffs/ccpause.list
def _paused():
    try: d = json.load(open(PAUSED))
    except (OSError, ValueError): return {}
    return {m: u for m, u in d.items() if not u or u > time.time()}

def pause_device(mac, minutes, name=""):
    """«اقطع النت عن الجهاز ده» (he asked, Dec 12): the router drops that device's internet until a time, or until
    he puts it back (minutes = 0). Never the NAS itself (it would cut the house's own link)."""
    mac = str(mac).lower()
    if not re.fullmatch(r"[0-9a-f]{2}(:[0-9a-f]{2}){5}", mac): return "الجهاز ده مالوش عنوان واضح"
    try:
        arp = subprocess.run(["ssh", "router", "cat /proc/net/arp"], capture_output=True, text=True, timeout=30).stdout
        me = lan_ip("8.8.8.8")
        if any(l.split()[0] == me and l.split()[3].lower() == mac for l in arp.splitlines()[1:] if len(l.split()) > 3):
            return "ده الـ NAS نفسه، لو اتقطع عنه النت البيت كله هيقف"
    except Exception: pass
    until = 0 if not minutes else int(time.time() + int(minutes) * 60)
    out = subprocess.run(["ssh", "router", f"sh /jffs/scripts/cc-pause.sh pause {mac} {until}"], capture_output=True, text=True, timeout=30)
    if "paused" not in out.stdout: return "الراوتر ماقبلش: " + (out.stdout + out.stderr)[-150:]
    d = _paused(); d[mac] = until; json.dump(d, open(PAUSED, "w"))
    when = "لحد ما ترجّعه" if not until else "لحد " + time.strftime("%H:%M", time.localtime(until))
    house_event("net", f"النت اتقطع عن {name or mac} {when}")
    return f"✓ النت اتقطع عن {name or 'الجهاز'} {when}"

# ---- «الحاجات الممنوعة» (he asked, Dec 12: a sheet of what was blocked, to undo any of it): a name blocked on one
# device («اوقفه» on the usage page or a waste call) is done by a Claude job on the router and kept here; together
# with Windows Update (house-wide), paused devices and nightly pauses it makes the app's list; each can be undone.
BLOCKS = "/data/blocks.json"   # [{"id", "mac", "name", "label", "at", "state": doing|on|failed|undoing, "note"}]
_blk_lock = threading.Lock()
def _blocks():
    try: return json.load(open(BLOCKS, encoding="utf-8"))
    except (OSError, ValueError): return []

def _blocks_save(b):
    tmp = BLOCKS + ".tmp"; json.dump(b, open(tmp, "w", encoding="utf-8"), ensure_ascii=False); os.replace(tmp, BLOCKS)

def _blk_set(bid, **kw):
    with _blk_lock:
        b = _blocks()
        for e in b:
            if e["id"] == bid: e.update(kw)
        _blocks_save([e for e in b if e.get("state") != "gone"])

# the names each item is reached by (dnsmasq-style: a name blocks everything under it too); generic names (all of Google,
# Microsoft, Akamai…) are not offered: blocking them would stop half the internet on that device
BLOCK_DOMAINS = {
    "Windows Update (تحديثات ويندوز)": "windowsupdate.com update.microsoft.com windowsupdate.microsoft.com delivery.mp.microsoft.com do.dsp.mp.microsoft.com wustat.windows.com",
    "YouTube": "youtube.com googlevideo.com ytimg.com youtu.be youtube-nocookie.com youtubei.googleapis.com yt3.ggpht.com",
    "Netflix": "netflix.com netflix.net nflxvideo.net nflxso.net nflxext.com nflximg.net",
    "Shahid": "shahid.net mbc.net", "WATCH IT": "watchit.com", "OSN+": "osnplus.com osn.com",
    "TikTok": "tiktok.com tiktokv.com tiktokcdn.com tiktokcdn-us.com byteoversea.com ibyteimg.com ttwstatic.com muscdn.com",
    "Instagram": "instagram.com cdninstagram.com", "WhatsApp": "whatsapp.com whatsapp.net",
    "Facebook / Messenger": "facebook.com facebook.net fbcdn.net fbsbx.com messenger.com",
    "Zoom (اجتماعات)": "zoom.us zoom.com", "Microsoft Teams": "teams.microsoft.com teams.live.com skype.com",
    "OneDrive (رفع ملفات)": "onedrive.com onedrive.live.com 1drv.com 1drv.ms sharepoint.com storage.live.com",
    "ChatGPT": "openai.com chatgpt.com oaiusercontent.com oaistatic.com", "Claude": "claude.ai anthropic.com",
    "Gemini": "gemini.google.com generativelanguage.googleapis.com bard.google.com",
    "Google Drive / Photos": "drive.google.com docs.google.com drive.usercontent.google.com photos.google.com photos.app.goo.gl photoslibrary.googleapis.com",
    "تحديثات Chrome وبرامج جوجل": "dl.google.com update.googleapis.com tools.google.com edgedl.me.gvt1.com",
    "تحميلات من Google Cloud (برامج زي Claude)": "storage.googleapis.com",
    "Datadog (تقارير البرامج)": "datadoghq.com datadoghq.eu",
    "Google Play (تحديثات تطبيقات الموبايل)": "play.googleapis.com play-fe.googleapis.com play.google.com play-lh.googleusercontent.com gvt1.com",
    "Apple / iCloud": "icloud.com icloud-content.com mzstatic.com",
    "Plex": "plex.tv plex.direct", "Steam (ألعاب)": "steampowered.com steamcontent.com steamcommunity.com steamstatic.com",
    "PlayStation": "playstation.net playstation.com sonyentertainmentnetwork.com", "Xbox": "xboxlive.com xbox.com",
    "Microsoft Store": "storeedgefd.dsx.mp.microsoft.com displaycatalog.mp.microsoft.com",
    "Epic Games": "epicgames.com epicgames.dev unrealengine.com", "Spotify": "spotify.com scdn.co spotifycdn.com",
    "Anghami": "anghami.com", "Telegram": "telegram.org telegram.me t.me", "Snapchat": "snapchat.com sc-cdn.net snap.com snapkit.com",
    "X (Twitter)": "twitter.com twimg.com x.com", "Twitch": "twitch.tv ttvnw.net jtvnw.net",
    "Discord": "discord.com discord.gg discordapp.com discordapp.net discord.media",
    "Dropbox": "dropbox.com dropboxapi.com dropboxusercontent.com",
    "Prime Video": "primevideo.com aiv-cdn.net aiv-delivery.net amazonvideo.com", "Tailscale": "tailscale.com tailscale.io",
    "كاميرات EZVIZ": "ezvizlife.com ezviz.com hik-connect.com",
}
def _block_domains(label):
    """The names to block for one item from the usage page; [] = can't be blocked by itself (a generic name)."""
    if label in BLOCK_DOMAINS: return BLOCK_DOMAINS[label].split()
    if re.fullmatch(r"[a-z0-9-]+(\.[a-z0-9-]+)+", label or ""): return [label]   # a site shown by its own name
    try:   # a name Claude learned for some addresses: the sites those addresses were reached by
        learned = json.load(open(NAME_LEARNED, encoding="utf-8"))
        global _ipn
        if not _ipn: _ipn = json.load(open(IP_NAMES))
        out = set()
        for ip, n in _ipn.items():
            if n and n[0] and (learned.get(_label(n)) == label):
                p = n[0].lower().split("."); out.add(".".join(p[-3:] if len(p) >= 3 and len(p[-2]) <= 3 else p[-2:]))
        return sorted(out)[:12]
    except (OSError, ValueError, NameError): return []

def _blocks_merge():
    """An item blocked on the whole house makes its blocks on single devices pointless (he asked, Dec 12: no repeats
    in the list): those are taken off the router and the list."""
    for e in [e for e in _blocks() if e.get("mac") != "all" and e.get("state") == "on"
              and any(x.get("label") == e.get("label") and x.get("mac") == "all" and x.get("state") == "on" for x in _blocks())]:
        try:
            r = subprocess.run(["ssh", "router", f"sh /jffs/scripts/cc-block.sh del {e['id']}"], capture_output=True, text=True, timeout=60).stdout
            if "unblocked " + e["id"] in r: _blk_set(e["id"], state="gone"); diag(f"blocks: {e['label']} on {e['name']} folded into the house-wide one")
        except Exception as ex: diag(f"blocks merge: {ex}")

def block_name(mac, name, label, said="", scope="device"):
    """Blocks one item (YouTube, Google Drive…) by its names, on one device or on the whole house (scope "all"):
    the router drops that device's DNS questions for them (cc-block.sh), nothing else of the device changes."""
    mac = "all" if scope == "all" else str(mac).lower()
    if mac != "all" and not re.fullmatch(r"[0-9a-f]{2}(:[0-9a-f]{2}){5}", mac): return "الجهاز ده مالوش عنوان واضح"
    if mac != "all":   # its other network cards (the NAS has two) get the same block
        try: known = set(json.load(open(USAGE)).get("names", {})) | set(_ip2mac.values())
        except (OSError, ValueError): known = set(_ip2mac.values())
        rmac = "+".join([mac] + sorted(m for m in known if _siblings(mac, m)))
    else: rmac = mac
    doms = _block_domains(label)
    if not doms and label in TA_ONLY:
        return f"«{label}» الراوتر عرفه من شكل النت نفسه، ومالوش اسم موقع أمنعه بيه. لو عايز توقفه دلوقتي: «اقطع النت عنه» شوية"
    if not doms: return f"«{label}» اسم عام (فيه حاجات كتير)، لو اتمنع هيوقف حاجات تانية؛ مش هقدر أمنعه لوحده"
    where = "كل البيت" if mac == "all" else name
    if label == WU_LABEL and mac == "all" and not os.path.exists(WU_OFF): return "تحديثات ويندوز ممنوعة على كل البيت من قبل كده"
    if label == WU_LABEL and mac == "all":
        try: os.remove(WU_OFF)
        except OSError: pass
    bid = uuid.uuid4().hex[:8]
    with _blk_lock:
        b = [e for e in _blocks() if not (e.get("mac") == mac and e.get("label") == label)]
        b.append({"id": bid, "mac": mac, "name": where, "label": label, "at": time.time(), "state": "doing", "names": doms, "note": ""}); _blocks_save(b)
    def run():
        try:
            _sync_router_scripts()
            out = subprocess.run(["ssh", "router", f"sh /jffs/scripts/cc-block.sh add {bid} {rmac} {','.join(doms)}"], capture_output=True, text=True, timeout=60).stdout
            ok = "blocked " + bid in out
            _blk_set(bid, state="on" if ok else "failed", note="" if ok else (out.strip() or "الراوتر مارجعش")[-150:])
            if ok and mac == "all": _blocks_merge()
            diag(f"block {label} on {where}: {out.strip()[-120:]}")
            house_event("block", f"{label} اتمنع على {where}" if ok else f"منع {label} على {where} ماتمّش")
            if not ok: report(f"منع {label} على {where} ماتمّش: {out.strip()[-100:]}", "", "الحاجات الممنوعة")
        except Exception as ex: _blk_set(bid, state="failed", note=str(ex)[:200])
    threading.Thread(target=run, daemon=True).start()
    own = _own_dns()
    if mac != "all" and mac in own:   # Private DNS on the phone: the name never passes the router
        return (f"بمنع {label} على {where}، بس الجهاز ده بيسأل DNS خاص بيه ({own[mac]}) فالمنع مش هيمسكه. "
                "من إعدادات الموبايل: Private DNS خليه «تلقائي» أو «مقفول»")
    return f"بمنع {label} على {where} (البند ده بس، باقي النت شغال)"

def blocks_fix_once():
    """Dec 12: the first «اوقفه» (a Claude job) blocked Google Drive on the Mac with an address chain (CCNODRIVE) that
    took far more than Drive (he said: «قفلت ال mac بتاع الجهاز كله»). Once: that chain goes, and Drive is blocked again
    on the Mac by its names only (cc-block.sh)."""
    mark = "/data/blk_fix_1212b"
    if os.path.exists(mark): return
    time.sleep(90)
    try:
        out = subprocess.run(["ssh", "router", "iptables -S FORWARD | grep CCNODRIVE; "
            "iptables -S FORWARD | grep CCNODRIVE | sed 's/^-A /-D /' | while read r; do iptables $r; done; "
            "iptables -F CCNODRIVE 2>/dev/null; iptables -X CCNODRIVE 2>/dev/null; "
            "sed -i '/cc-nodrive/d' /jffs/scripts/firewall-start 2>/dev/null; rm -f /jffs/scripts/cc-nodrive.sh; "
            "echo left=$(iptables -S | grep -c CCNODRIVE)"], capture_output=True, text=True, timeout=60).stdout
        m = re.search(r"mac-source ([0-9A-Fa-f:]{17})", out)
        if "left=0" not in out: diag("blocks fix: CCNODRIVE still there: " + out[-200:]); return
        open(mark, "w").write(time.ctime())
        with _blk_lock: _blocks_save([e for e in _blocks() if e.get("id") != "seed1212"])
        nm = {}
        try: nm = _names_over(json.load(open(USAGE)).get("names"))
        except (OSError, ValueError): pass
        mac = (m.group(1).lower() if m else "") or next((k for k, n in nm.items() if "air" in str(n).lower()), "")
        diag(f"blocks fix: CCNODRIVE removed ({mac or 'no mac'})")
        house_event("block", "منع الماك كله اتشال؛ Google Drive / Photos بس هو اللي ممنوع عليه")
        if mac: block_name(mac, nm.get(mac, "الماك"), "Google Drive / Photos")
    except Exception as e: diag(f"blocks fix: {e}")

def unblock(bid):
    e = next((x for x in _blocks() if x["id"] == bid), None)
    if bid == "wu": e = {"id": "wu", "mac": "", "name": "البيت كله", "label": WU_LABEL}
    if not e: return "مش لاقي المنع ده (اترجع قبل كده؟)"
    if e.get("state") == "undoing": return "بيترجع دلوقتي"
    if bid != "wu": _blk_set(bid, state="undoing")
    def run():
        try:
            if bid == "wu":
                open(WU_OFF, "w").write(time.ctime())   # the quarter check stops adding Windows Update addresses
                ask = ("صاحب البيت عايز يرجّع تحديثات ويندوز لكل البيت: امسح السطور اللي بين «# cc-block-wu start» و«# cc-block-wu end» من "
                       "/jffs/configs/dnsmasq.conf.add واعمل service restart_dnsmasq، واعمل ipset flush ccwu و ipset flush ccwupc وفضّي /jffs/ccwu.list و /jffs/ccwupc.macs. ")
            else:
                out = subprocess.run(["ssh", "router", f"sh /jffs/scripts/cc-block.sh del {bid}"], capture_output=True, text=True, timeout=60).stdout
                ok = "unblocked " + bid in out
                _blk_set(bid, state="off" if ok else "on", off_at=time.time(), note="" if ok else "الراوتر مارجعش")   # stays as an open lock
                house_event("block", f"{e['label']} رجع على {e['name']}" if ok else f"رجوع {e['label']} على {e['name']} ماتمّش")
                if not ok: report(f"رجوع {e['label']} على {e['name']} ماتمّش", "", "الحاجات الممنوعة")
                return
            result, sid = run_claude(ask + "اتأكد إنه رجع، وقوله في جملة. آخر سطر بالظبط UNBLOCKED لو رجع، أو NOT UNBLOCKED لو لأ.", mode="command")
            ok = bool(re.search(r"(?<!NOT )UNBLOCKED\s*$", result.strip())); text = re.sub(r"\s*(NOT )?UNBLOCKED\s*$", "", result.strip())
            if bid != "wu": _blk_set(bid, state="gone" if ok else "on", note=text[-200:])
            elif not ok: os.remove(WU_OFF)
            house_event("block", f"{e['label']} رجع على {e['name']}" if ok else f"رجوع {e['label']} على {e['name']} ماتمّش")
            report(text or "حاولت أرجّعه ومعرفتش.", sid, "الحاجات الممنوعة")
        except Exception as ex:
            if bid != "wu": _blk_set(bid, state="on", note=str(ex)[:200])
    threading.Thread(target=run, daemon=True).start()
    return f"برجّع {e['label']}، هكلمك لما يخلص"

WU_OFF = "/data/wu_off"   # he put Windows Update back: the quarter check no longer blocks its addresses
def _used_before(label, mac, at, days=30):
    """MB that item took on that device (or the whole house) in the 30 days up to its block: why he stopped it."""
    try: d = json.load(open(USAGE_NAMES)).get("days", {})
    except (OSError, ValueError): return 0
    end = time.strftime("%Y-%m-%d", time.localtime(at or time.time())); start = time.strftime("%Y-%m-%d", time.localtime((at or time.time()) - days * 86400))
    n = sum(v.get(label, 0) for day, per in d.items() if start <= day <= end for m, v in per.items() if mac in ("all", "", None) or m == mac)
    return round(n / 1e6)

def blocks_view():
    names = {}
    try: names = _names_over(json.load(open(USAGE)).get("names"))
    except (OSError, ValueError): pass
    out = [{"id": e["id"], "kind": "name", "all": e.get("mac") == "all", "mac": e.get("mac"), "label": e["label"], "where": e["name"], "used_mb": _used_before(e["label"], e.get("mac"), e["at"]), "title": f"{e['label']} على {e['name']}", "at": e["at"], "state": e.get("state"),
            "note": e.get("note") or ("البند ده بس: " + "، ".join((e.get("names") or [])[:3]) + ("…" if len(e.get("names") or []) > 3 else ""))}
           for e in _blocks() if e.get("state") != "off" or time.time() - e.get("off_at", 0) < 30 * 86400]
    wu_mine = any(e.get("label") == WU_LABEL and e.get("mac") == "all" for e in _blocks())   # put back by the lock: a name block now
    if os.path.exists(WU_OFF) and not wu_mine: out.append({"id": "wu", "kind": "wu", "label": WU_LABEL, "mac": "all", "where": "كل البيت", "used_mb": _used_before(WU_LABEL, "all", 0, 60), "title": "تحديثات ويندوز على كل البيت", "at": 0, "state": "off", "note": ""})
    if not os.path.exists(WU_OFF) and not wu_mine: out.append({"id": "wu", "kind": "wu", "mac": "all", "label": WU_LABEL, "where": "كل البيت", "used_mb": _used_before(WU_LABEL, "all", 0, 60), "title": "تحديثات ويندوز على كل البيت", "at": 0, "state": "on", "note": "ممنوعة من الراوتر عشان بتسحب نت كتير"})
    for mac, until in _paused().items():
        out.append({"id": "p:" + mac, "kind": "pause", "mac": mac, "title": "النت مقطوع عن " + names.get(mac, mac), "until": until, "state": "on"})
    for mac, (a, z) in _sched().items():
        out.append({"id": "s:" + mac, "kind": "sched", "mac": mac, "title": f"النت بيتقطع عن {names.get(mac, mac)} كل ليلة من {a} لـ {z}", "state": "on"})
    return out

SCHED = "/data/sched.json"   # {mac: ["HH:MM", "HH:MM"]}: that device's internet is off every day between them (the router does it)
def _sched():
    try: return json.load(open(SCHED))
    except (OSError, ValueError): return {}

def _pause_sync(txt, since=0):
    """The router's own lists are the truth (a pause it started by schedule, or one it ended on time): the NAS's
    copies follow them every 3 minutes."""
    pz, _, sc = txt.partition("==sc")
    d = {}
    for l in pz.splitlines():
        f = l.split()
        if len(f) == 2 and re.fullmatch(r"[0-9a-fA-F:]{17}", f[0]) and f[1].isdigit(): d[f[0].lower()] = int(f[1])
    def newer(f):   # changed by a pause / schedule from the app while this read was on its way: that one is newer
        try: return os.path.getmtime(f) >= since
        except OSError: return False
    if d != _paused_raw() and not newer(PAUSED): json.dump(d, open(PAUSED, "w"))
    sd = {}
    for l in sc.splitlines():
        f = l.split()
        if len(f) == 3 and re.fullmatch(r"[0-9a-fA-F:]{17}", f[0]): sd[f[0].lower()] = [f[1], f[2]]
    if sd != _sched() and not newer(SCHED): json.dump(sd, open(SCHED, "w"))

def _paused_raw():
    try: return json.load(open(PAUSED))
    except (OSError, ValueError): return {}

def schedule_device(mac, start, end, name=""):
    """«اقطع النت عنه كل يوم بالليل» (Google Wifi / Plume's bedtime): every day from start to end the router pauses
    it by itself (even with the NAS down); «رجّع النت» inside the time still works for that night."""
    mac = str(mac).lower()
    if not re.fullmatch(r"[0-9a-f]{2}(:[0-9a-f]{2}){5}", mac): return "الجهاز ده مالوش عنوان واضح"
    if not start:
        out = subprocess.run(["ssh", "router", f"sh /jffs/scripts/cc-pause.sh sched-del {mac}"], capture_output=True, text=True, timeout=30)
        if "unsched" not in out.stdout: return "الراوتر ماقبلش: " + (out.stdout + out.stderr)[-150:]
        d = _sched(); d.pop(mac, None); json.dump(d, open(SCHED, "w"))
        house_event("net", f"اتشال الجدول بتاع {name or mac}")
        return f"✓ اتشال الجدول، النت مش هيتقطع عن {name or 'الجهاز'} بالليل تاني"
    if not all(re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", x or "") for x in (start, end)) or start == end: return "الوقت مش مظبوط"
    try:
        arp = subprocess.run(["ssh", "router", "cat /proc/net/arp"], capture_output=True, text=True, timeout=30).stdout
        me = lan_ip("8.8.8.8")
        if any(l.split()[0] == me and l.split()[3].lower() == mac for l in arp.splitlines()[1:] if len(l.split()) > 3):
            return "ده الـ NAS نفسه، لو اتقطع عنه النت البيت كله هيقف"
    except Exception: pass
    out = subprocess.run(["ssh", "router", f"sh /jffs/scripts/cc-pause.sh sched-set {mac} {start} {end}"], capture_output=True, text=True, timeout=30)
    if "sched" not in out.stdout: return "الراوتر ماقبلش: " + (out.stdout + out.stderr)[-150:]
    d = _sched(); d[mac] = [start, end]; json.dump(d, open(SCHED, "w"))
    house_event("net", f"النت هيتقطع عن {name or mac} كل يوم من {start} لـ {end}")
    return f"✓ النت هيتقطع عن {name or 'الجهاز'} كل يوم من {start} لحد {end}، الراوتر بيعملها لوحده"

def resume_device(mac, name=""):
    mac = str(mac).lower()
    if not re.fullmatch(r"[0-9a-f]{2}(:[0-9a-f]{2}){5}", mac): return "الجهاز ده مالوش عنوان واضح"
    out = subprocess.run(["ssh", "router", f"sh /jffs/scripts/cc-pause.sh resume {mac}"], capture_output=True, text=True, timeout=30)
    if "resumed" not in out.stdout: return "الراوتر ماقبلش: " + (out.stdout + out.stderr)[-150:]
    d = _paused(); d.pop(mac, None); json.dump(d, open(PAUSED, "w"))
    house_event("net", f"النت رجع لـ{name or mac}")
    return f"✓ النت رجع لـ{name or 'الجهاز'}"

def _bill_start(t=None):
    """His internet month starts on the 15th."""
    lt = time.localtime(t or time.time())
    y, m = lt.tm_year, lt.tm_mon
    if lt.tm_mday < 15: y, m = (y - 1, 12) if m == 1 else (y, m - 1)
    return f"{y:04d}-{m:02d}-15"

def _month_total_gb(u):
    """The whole house this month (the same number the plan calls use), not just the devices the page lists."""
    try: return usage_table(_cycle()[0], time.strftime("%Y-%m-%d"), u)["total_gb"] if u.get("days") else None
    except Exception: return None

def _siblings(a, b):
    """Two network cards of one machine: the same maker block and nearly the same number (the NAS: …:5d:13 / …:5d:14).
    Random phone addresses (locally administered) never count."""
    try:
        if a == b or a[:15] != b[:15] or int(a[:2], 16) & 2: return False
        return abs(int(a[15:], 16) - int(b[15:], 16)) <= 3
    except ValueError: return False

def _boxes(macs, ud, names):
    """{mac: the mac that stands for its machine}: the card with the most bytes counted, its name kept."""
    tot = {m: sum(sum((d.get(m) or [0, 0])) for d in ud.values()) for m in macs}
    out = {}
    for m in sorted(macs, key=lambda x: -tot.get(x, 0)):
        if m in out: continue
        out[m] = m
        for o in macs:
            if o not in out and _siblings(m, o): out[o] = m
    return out

def _usage_view(day=None):
    """For «استهلاك النت» in the app: per device today / yesterday / this month (from the 15th): the total (Traffic
    Analyzer, what the router itself counted) and what it went on, by plain names (ours)."""
    try: u = json.load(open(USAGE))
    except (OSError, ValueError): u = {}
    try: unf = json.load(open(USAGE_NAMES))
    except (OSError, ValueError): unf = {}
    un, firsts, learned = unf.get("days", {}), unf.get("first", {}), _learned()
    try: upd = os.path.getmtime(USAGE_NAMES)
    except OSError: upd = 0
    today = time.strftime("%Y-%m-%d"); yday = time.strftime("%Y-%m-%d", time.localtime(time.time() - 86400)); m0 = _bill_start()
    names = _names_over(u.get("names"))
    # this week from Sunday (he asked, Dec 12: the «امبارح» tile became the week, starting every Sunday)
    wk0 = time.strftime("%Y-%m-%d", time.localtime(time.time() - ((time.localtime().tm_wday + 1) % 7) * 86400))
    wk0 = max(wk0, m0)   # the bill day starts the week again too (he said Dec 15: «لما الباقه تتجدد… تصفر الاسبوع و الشهر»)
    pers = {"today": (today, today), "yday": (yday, yday), "week": (wk0, today), "month": (m0, today)}
    if day and re.match(r"^\d{4}-\d{2}-\d{2}$", str(day)): pers["day"] = (day, day)   # a tap on a day's bar in the chart (he asked, Dec 12)
    ud = u.get("days") or {}
    # the NAS has two cards: Traffic Analyzer counted one, our names landed on the other (Dec 15): one device
    box = _boxes({m for d in ud.values() for m in d} | {m for d in un.values() for m in d}, ud, names)
    tad = u.get("apps") or {}
    unx = {}   # per day and device: our names, with the router's own guesses on the unclear parts
    for day, macs in un.items():
        dd = unx.setdefault(day, {})
        for mac, labs in macs.items():
            t = dd.setdefault(box.get(mac, mac), {})
            for lab, by in labs.items(): lab = learned.get(lab, lab); t[lab] = t.get(lab, 0) + by
        ta = {}
        for mac, a in (tad.get(day) or {}).items():
            t = ta.setdefault(box.get(mac, mac), {})
            for k2, b in a.items(): t[k2] = t.get(k2, 0) + b
        for mac, a in ta.items():
            if mac in dd: _ta_relabel(dd[mac], a)
    devs = {}
    for k, (a, b) in pers.items():
        for day, macs in ud.items():
            if a <= day <= b:
                for mac, (rx, tx) in macs.items():
                    devs.setdefault(box.get(mac, mac), {}).setdefault(k, [0, {}])[0] += rx + tx
        for day, macs in unx.items():
            if a <= day <= b:
                for mac, labs in macs.items():
                    d = devs.setdefault(mac, {}).setdefault(k, [0, {}])[1]
                    for lab, by in labs.items(): d[lab] = d.get(lab, 0) + by
    paused = _paused(); own = _own_dns()
    nd = _netdev_load().get("devs") or {}   # Dec 22 he asked: each device's IP next to its name (the router's leases / ARP, read only)
    new = {learned.get(l, l) for l, d in firsts.items() if d == today and min(firsts.values()) < today}   # first seen today (not the first day of all)
    out = []
    for mac, ps in devs.items():
        e = {"mac": mac, "name": names.get(mac, mac)}
        sib = sorted(m for m, p in box.items() if p == mac and m != mac)
        if sib: e["macs"] = [mac] + sib
        ip = next((nd[m]["ip"] for m in [mac] + sib if (nd.get(m) or {}).get("ip")), "")
        if ip: e["ip"] = ip
        if mac in own: e["own_dns"] = own[mac]   # it asks its own DNS: its sites' names aren't seen and name blocks miss it
        if mac in paused: e["paused"] = paused[mac]
        for k, (tot, labs) in ps.items():
            top = sorted(labs.items(), key=lambda x: -x[1])
            e[k] = [round(max(tot, sum(labs.values())) / 1e6, 1), [[l, round(b / 1e6, 1)] + ([1] if l in new else []) for l, b in top[:12] if b >= 1e6]]
        out.append(e)
    out.sort(key=lambda e: -(e.get("month") or [0])[0])
    first = min(un) if un else ""
    try: wu = sum(1 for _ in open(WU_BLOCK_LOG))
    except OSError: wu = 0
    # the last 14 days, house total and per device (MB), for the page's chart
    days14 = [time.strftime("%Y-%m-%d", time.localtime(time.time() - i * 86400)) for i in range(13, -1, -1)]
    house14 = [round(sum(a + b for a, b in (ud.get(dd) or {}).values()) / 1e6) for dd in days14]
    # Dec 21 he asked to drag the chart back through the past: every day still kept (62), oldest first; d14 stays as it was
    import datetime as _dt
    kept = [d for d in sorted(ud) if d <= days14[-1]][-62:]
    d0 = min(_dt.date.fromisoformat(kept[0]), _dt.date.fromisoformat(days14[0])) if kept else _dt.date.fromisoformat(days14[0])
    d1 = _dt.date.fromisoformat(days14[-1])
    daysall = [(d1 - _dt.timedelta(days=i)).isoformat() for i in range(min(61, (d1 - d0).days), -1, -1)]   # every day, gaps as 0
    houseall = [round(sum(a + b for a, b in (ud.get(dd) or {}).values()) / 1e6) for dd in daysall]
    for e in out:
        e["d14"] = [round(sum(sum((ud.get(dd) or {}).get(m, [0, 0])) for m in e.get("macs", [e["mac"]])) / 1e6) for dd in days14]
        e["dall"] = [round(sum(sum((ud.get(dd) or {}).get(m, [0, 0])) for m in e.get("macs", [e["mac"]])) / 1e6) for dd in daysall]
    return {"from": m0, "week_from": wk0, "names_from": first, "updated": upd, "days14": days14, "house14": house14, "daysall": daysall, "houseall": houseall, "devices": [e for e in out if (e.get("month") or [0])[0] >= 1][:30], "wu_blocked": wu,
            "quota_gb": _plan_gb()[0], "plan_gb": _quota().get("gb") or 0, "topup": _plan_gb()[1], "month_total_gb": _month_total_gb(u),
            "lines": _lines_view(), "cats": LABEL_CAT}

def watch_hogs():
    """The owner (Dec 11): «لو جهاز سحب انترنت بسرعه و كان بيستهلك اعلي من الطبيعي كلمني فورا», checked every
    quarter hour (01:00, 01:15, …). The router counts each device's bytes in its own iptables chain (cc-acct.sh,
    counting only, nothing blocked); each quarter is compared with the device's usual quarter (the 90th percentile
    of its last 7 days) and a big one rings him at once (alert). He answers, declines or writes back = he knows:
    no call about that device for 6 h; a missed call may come again an hour later if it still pulls."""
    last, last_t, called = {}, 0.0, {}
    try: q = json.load(open(QUARTERS))
    except (OSError, ValueError): q = {}
    while True:
        now = time.time()
        time.sleep(900 - now % 900 + 20)   # 20 s after :00, :15, :30, :45
        try:
            out = subprocess.run(["ssh", "router", "sh /jffs/scripts/cc-acct.sh; echo ==arp; cat /proc/net/arp"],
                                 capture_output=True, text=True, timeout=60).stdout
            acct, arp = out.split("==arp", 1) if "==arp" in out else (out, "")
            ip2mac = {f[0]: f[3].lower() for f in (l.split() for l in arp.splitlines()) if len(f) >= 4 and f[0][:1].isdigit() and f[3] != "00:00:00:00:00:00"}
            cur = {}
            for l in acct.splitlines():
                f = l.split()
                if len(f) < 4 or not f[0].isdigit(): continue
                src, dst = f[-2], f[-1]
                ip = dst if src == "0.0.0.0/0" else src
                cur[ip] = cur.get(ip, 0) + int(f[1])
            qlabs = _recent_labels(900)
            t = time.time()
            if not cur: continue
            if last and t - last_t < 1800:
                names = {}
                try: names = _names_over(json.load(open(USAGE)).get("names"))
                except (OSError, ValueError): pass
                for ip, b in cur.items():
                    if ip not in last or b < last[ip]: continue   # new device or counters reset (firewall restart)
                    mac = ip2mac.get(ip, ip)
                    mb = (b - last[ip]) / 1e6 * 900 / (t - last_t)   # per quarter hour
                    past = sorted(q.get(mac, []))
                    usual = past[int(len(past) * 0.9)] if len(past) >= 96 else 0
                    big = mb >= HOG_ALWAYS_MB or (mb >= HOG_MB and (not usual or mb >= 3 * usual))
                    if big and t > hog_quiet.get(mac, 0) and t - called.get(mac, 0) > 3500:
                        called[mac] = t
                        name = names.get(mac, mac)
                        top = sorted((qlabs.get(mac) or {}).items(), key=lambda x: -x[1])
                        what = "، ".join(f"{l} {round(b / 1e6)} ميجا" for l, b in top[:3] if b > 20e6) or _hog_apps(mac)
                        aid = "h-hog-" + uuid.uuid4().hex[:12]
                        with lock: hog_alerts[aid] = (mac, name, what)
                        txt = (f"{name} بيسحب نت جامد: {round(mb)} ميجا في آخر ربع ساعة (حوالي {round(mb * 8 / 900, 1)} ميجابت في الثانية)"
                               + (f"، ده {round(mb / usual)} أضعاف العادي بتاعه" if usual >= 1 else "")
                               + (f". أكتر حاجة: {what}" if what else "")
                               + ". لو انت عارف قولّي أو اقفل المكالمة، ومش هكلمك عليه تاني ست ساعات.")
                        ntfy.publish("q", {"id": aid, "title": "استهلاك النت", "topic": "alert", **WHO, "question": txt,
                                           "options": ["تمام، أنا عارف"], "decisions": ["approve"], "noAlways": True, "replies": HOG_REPLIES})
                        house_event("net", f"{name} سحب {round(mb)} ميجا في ربع ساعة" + (f" ({what})" if what else ""))
                        ntfy.publish("diag", {"probe": "hog", "mac": mac, "name": name, "mb_15min": round(mb), "usual_mb": round(usual), "apps": what})
                    q.setdefault(mac, []).append(round(mb, 1))
                for k in q: q[k] = q[k][-672:]   # 7 days of quarters
                json.dump(q, open(QUARTERS + ".tmp", "w")); os.replace(QUARTERS + ".tmp", QUARTERS)
            last, last_t = cur, t
        except Exception as e:
            print("hogs:", e, flush=True)

def wud_noauth_once():
    """Once (Dec 11, he asked): What's Up Docker without its login (he forgot the password; it is only on the home
    network). Removes the WUD_AUTH_* lines from its compose file (a copy is kept next to it), recreates it, checks
    its API answers with no login, to -diag."""
    flag = "/data/wud_noauth_1211b"   # the first try (…_1211) edited the file but compose made a second "wud" (other project name)
    if os.path.exists(flag): return
    time.sleep(70)
    cmd = r"""set -u
c=$(docker ps -a --format '{{.Names}} {{.Image}}' | awk 'tolower($2) ~ /whats-up-docker|wud/ && $1 !~ /-old$/ {print $1; exit}')
[ -n "$c" ] || { echo "FAIL no wud container"; exit 1; }
lab() { docker inspect -f "{{index .Config.Labels \"$1\"}}" $c; }
d=$(lab com.docker.compose.project.working_dir); f=$(lab com.docker.compose.project.config_files | cut -d, -f1)
svc=$(lab com.docker.compose.service); pr=$(lab com.docker.compose.project)
echo "container: $c, compose: $f, project: $pr, service: $svc"
[ -f "$f" ] || { echo "FAIL no compose file"; exit 1; }
[ -f "$f.with-login.bak" ] || cp "$f" "$f.with-login.bak"
sed -i '/WUD_AUTH_/d' "$f"
cd "$d" || exit 1
if ! docker compose -p "$pr" -f "$f" up -d "$svc" 2>&1 | tail -3; then :; fi
if docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' $c | grep -q WUD_AUTH_; then
  echo "still the old one: set aside and make it again"
  docker stop $c >/dev/null; docker rename $c $c-old
  if docker compose -p "$pr" -f "$f" up -d "$svc" 2>&1 | tail -3 && docker inspect $c >/dev/null 2>&1; then docker rm $c-old >/dev/null && echo "old one removed"
  else echo "FAIL could not make it again: old one put back"; docker rename $c-old $c; docker start $c; exit 1; fi
fi
sleep 15
docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' $c | grep -q WUD_AUTH_ && { echo "FAIL login still set"; exit 1; }
p=$(docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' $c | sed -n 's/^WUD_SERVER_PORT=//p'); p=${p:-3000}
code=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$p/api/containers); echo "state: $(docker inspect -f '{{.State.Status}}' $c), api without login: $code"
[ "$code" = 200 ] || exit 1
"""
    try:
        p = subprocess.run(["ssh", "nas", cmd], capture_output=True, text=True, timeout=300)
        out = (p.stdout + p.stderr)[-3000:]
        ntfy.publish("diag", {"probe": "wud-noauth", "rc": p.returncode, "out": out})
        if p.returncode == 0: open(flag, "w").write(time.ctime())
    except Exception as e: diag(f"wud noauth failed: {e}")

def wud_login_back_once():
    """Once (Dec 11): WUD 9 has no way to run without a login (it was removed in 9.0), so taking the login lines out
    changed nothing (the API still asks for one). Puts its compose file back as it was and recreates it, to -diag."""
    flag = "/data/wud_login_back_1211"
    if os.path.exists(flag): return
    time.sleep(70)
    cmd = r"""f=/volume1/docker/media-addons.yml
[ -f "$f.with-login.bak" ] || { echo "FAIL no copy"; exit 1; }
cp "$f.with-login.bak" "$f" && cd /volume1/docker && docker compose -p media-addons -f "$f" up -d wud 2>&1 | tail -3
sleep 15
docker inspect -f '{{range .Config.Env}}{{println .}}{{end}}' wud | cut -d= -f1 | grep WUD_AUTH_ || { echo "FAIL login lines not back"; exit 1; }
echo "state: $(docker inspect -f '{{.State.Status}}' wud) $(docker inspect -f '{{.Config.Image}}' wud)"
"""
    try:
        p = subprocess.run(["ssh", "nas", cmd], capture_output=True, text=True, timeout=300)
        ntfy.publish("diag", {"probe": "wud-login-back", "rc": p.returncode, "out": (p.stdout + p.stderr)[-3000:]})
        if p.returncode == 0: open(flag, "w").write(time.ctime())
    except Exception as e: diag(f"wud login back failed: {e}")

def usage_now_once():
    """Once (the owner, Dec 11: «اديني تقرير استهلاك الاجهزه»): every device's total for this month (15th to 15th),
    highest first, to -diag as "usage-now" (Claude reads it and gives him the table)."""
    flag = "/data/usage_now_1211"
    if os.path.exists(flag): return
    time.sleep(150)
    try:
        try: u = usage_snapshot()
        except Exception as e: print("usage snapshot:", e, flush=True); u = json.load(open(USAGE))
        first, end = _cycle()
        tb = usage_table(first, time.strftime("%Y-%m-%d"), u, n=200)
        ntfy.publish("diag", {"probe": "usage-now", "cycle_end": end, **tb})
        open(flag, "w").write(time.strftime("%F %T"))
    except Exception as e: diag("usage-now FAIL " + str(e)[:200])

DAY_X = float(os.environ.get("DAY_X", "2"))          # today so far at least this many times the device's usual day
DAY_MIN_MB = int(os.environ.get("DAY_MIN_MB", "500"))   # and at least this much above it (tiny devices don't ring)
DAY_ALERTS = "/data/day_alerts.json"

def check_day_usage(u):
    """The owner (Dec 11): learn each device's normal day and tell him when one jumps above it (the TV usually 1 GB
    a day, today 3 GB = a call). Usual = the average of its last 14 days (not today), once it has 5 days of numbers;
    today so far ≥ DAY_X times that and ≥ DAY_MIN_MB more = one call per device per day (topic alert)."""
    today = time.strftime("%Y-%m-%d")
    days = u.get("days", {}); names = _names_over(u.get("names"))
    past = sorted(d for d in days if d < today)[-14:]
    try: sent = json.load(open(DAY_ALERTS))
    except (OSError, ValueError): sent = {}
    if sent.get("day") != today: sent = {"day": today, "macs": []}
    for mac, (rx, tx) in days.get(today, {}).items():
        vals = [sum(days[d][mac]) for d in past if mac in days[d]]
        if len(vals) < 5 or mac in sent["macs"]: continue
        usual = sum(vals) / len(vals); now_b = rx + tx
        if usual > 0 and now_b >= DAY_X * usual and now_b - usual >= DAY_MIN_MB * 1e6:
            sent["macs"].append(mac)
            name = names.get(mac, mac)
            what = _hog_apps(mac, time.mktime(time.strptime(today, "%Y-%m-%d")))
            gb = lambda b: f"{b / 1e9:.1f} جيجا" if b >= 1e9 else f"{round(b / 1e6)} ميجا"
            txt = (f"{name} استهلك النهارده لحد دلوقتي {gb(now_b)}، والطبيعي بتاعه حوالي {gb(usual)} في اليوم "
                   f"(متوسط آخر {len(vals)} أيام)، يعني {now_b / usual:.1f} أضعاف" + (f". أكتر حاجة: {what}." if what else "."))
            aid = "h-hog-" + uuid.uuid4().hex[:12]
            with lock: hog_alerts[aid] = (mac, name, what)
            ntfy.publish("q", {"id": aid, "title": "استهلاك النت", "topic": "alert", **WHO, "question": txt,
                               "options": ["تمام، أنا عارف"], "decisions": ["approve"], "noAlways": True, "replies": HOG_REPLIES})
            ntfy.publish("diag", {"probe": "hog-day", "mac": mac, "name": name, "today_mb": round(now_b / 1e6), "usual_mb": round(usual / 1e6), "days": len(vals)})
    json.dump(sent, open(DAY_ALERTS, "w"))

QUOTA = "/data/quota.json"   # {"gb": the month's plan, "sent": {"cycle": first day, "80": t, "100": t}}
def _quota():
    try: return json.load(open(QUOTA))
    except (OSError, ValueError): return {}

def _quota_save(q):
    tmp = QUOTA + ".tmp"; json.dump(q, open(tmp, "w")); os.replace(tmp, QUOTA)

# ---- two internet lines (dual WAN), each with its own plan (Dec 12: 140 GB and 225 GB; when one runs out the router
# moves to the other). The router counts each line itself (cc-wan.sh); the NAS keeps the days and works out what is left.
WAN = "/data/wan.json"   # {"at", "mode", "units": {u: {if, state, ...}}, "days": {u: {day: bytes}}, "seen": epoch of the last log line}

def _wan_update(txt):
    try: w = json.load(open(WAN))
    except (OSError, ValueError): w = {}
    units, days, logs, sect = {}, w.get("days") or {}, [], ""
    today = time.strftime("%Y-%m-%d")
    for ln in txt.splitlines():
        if ln.startswith("==mode"): w["mode"] = dict(kv.split("=", 1) for kv in re.findall(r"(\w+=\S*)", ln[6:])); continue
        if ln.startswith("==unit"):
            m = re.match(r"==unit (\d) (.*)", ln)
            if not m: continue
            u, rest = m.group(1), m.group(2)
            d = dict(re.findall(r"(\w+)=(\S*)", rest.split(" today=")[0]))
            t = re.search(r"today=(\S+) (\d+)", rest)
            if t:
                dd = days.setdefault(u, {}); dd[t.group(1)] = max(dd.get(t.group(1), 0), int(t.group(2)))
                d["today_day"], d["today_b"] = t.group(1), int(t.group(2))
            units[u] = d; continue
        if ln.startswith("=="): sect = ln[2:].strip(); continue
        f = ln.split()
        if sect == "days" and len(f) == 3 and f[2].isdigit():
            dd = days.setdefault(f[1], {}); dd[f[0]] = max(dd.get(f[0], 0), int(f[2]))
        elif sect == "log" and len(f) == 3 and f[0].isdigit(): logs.append((int(f[0]), f[1], f[2]))
    for u in days:   # keep 70 days
        for k in sorted(days[u])[:-70]: del days[u][k]
    seen = w.get("seen") or 0
    for t, u, st in logs:   # a line going down or coming back goes to the logbook (first read: just remember)
        if t > seen and seen:
            nm = _line_name(u)
            house_event("net", f"{nm} {'رجع شغال' if st == '2' else 'فصل'}")
            diag(f"wan {u} state {st}")
    if logs: w["seen"] = max(seen, max(t for t, _, _ in logs))
    w.update(at=time.time(), units=units or w.get("units") or {}, days=days)
    tmp = WAN + ".tmp"; json.dump(w, open(tmp, "w")); os.replace(tmp, WAN)

def _line_name(u):
    ln = (_quota().get("lines") or {}).get(str(u)) or {}
    return ln.get("name") or (f"خط الـ {round(ln['gb'])} جيجا" if ln.get("gb") else f"الخط {int(u) + 1}")

def _cycle_from(day, now=None):
    """Start (YYYY-MM-DD) of a line's month that renews on `day`."""
    t = time.localtime(now or time.time()); y, m = t.tm_year, t.tm_mon
    if t.tm_mday < day: m -= 1
    if m == 0: y, m = y - 1, 12
    return f"{y:04d}-{m:02d}-{min(day, 28):02d}"

LINE_FACTOR_MIN, LINE_FACTOR_MAX = 0.7, 1.15

def _line_counted(days, a, today):
    """Bytes the router counted on a line since an anchor (what he read in the line's app at a moment)."""
    return max(0, sum(b for k, b in days.items() if a["day"] < k <= today) + days.get(a["day"], 0) - a.get("day_b", 0))

def _lines_view():
    """Each internet line: its plan, what it used this month (as far as the router counted), what is left, on or not.
    `left` comes from what he typed from the line's app (an anchor) minus what went through since, else plan - used."""
    try: w = json.load(open(WAN))
    except (OSError, ValueError): return []
    q = (_quota().get("lines") or {}); out = []
    for u, d in sorted((w.get("units") or {}).items()):
        if not d.get("if") and not (w.get("days") or {}).get(u): continue
        cfg = q.get(u) or {}; days = (w.get("days") or {}).get(u) or {}
        first = _cycle_from(int(cfg.get("day") or 15)); today = time.strftime("%Y-%m-%d")
        used = sum(b for k, b in days.items() if first <= k <= today) / 1e9
        known = min([k for k in days if k >= first] or [today])
        gb, left, a = cfg.get("gb") or 0, None, cfg.get("anchor")
        # the router counts every byte on the line's cable (frame headers, the VPN's own packets, its pings to the
        # gateway), the company counts less (Dec 16: 16.05 GB counted, the 225 line's app said 14.62 used): each of his
        # readings teaches the ratio (`factor`), so the gap doesn't grow over the month
        f = float(cfg.get("factor") or 1.0)
        if a and a.get("day", "") >= first:   # he said what was left at a moment: count down from there
            left = round(a["left"] - _line_counted(days, a, today) * f / 1e9, 2)
        elif gb and not known > first: left = round(gb - used * f, 2)   # counted the whole month; else he has to say what is left
        md = w.get("mode") or {}   # failover (fb): one line carries the house, the other waits; load balance (lb): both
        role = "" if md.get("mode") == "lb" or not md.get("primary") else ("active" if md.get("primary") == u else "standby")
        out.append({"unit": u, "name": _line_name(u), "on": d.get("state") == "2", "role": role, "if": d.get("if", ""), "gw": d.get("gw", ""), "gb": gb, "day": int(cfg.get("day") or 15),
                    "used_gb": round(used * f, 2), "today_gb": round(days.get(today, 0) * f / 1e9, 2), "factor": round(f, 3), "known_from": known, "left_gb": left,
                    "anchor": a if a and a.get("day", "") >= first else None, "partial": known > first and not (a and a.get("day", "") >= first)})
    return out

def _set_line(u, req):
    q = _quota(); L = q.setdefault("lines", {}); cfg = L.setdefault(str(u), {})
    if "gb" in req: cfg["gb"] = max(0.0, float(req["gb"] or 0))
    if "day" in req: cfg["day"] = max(1, min(28, int(req["day"] or 15)))
    if "name" in req: cfg["name"] = str(req["name"] or "")[:30]
    if req.get("left") is not None:   # what the line's own app says is left now (or a recharge: what it has now)
        try: w = json.load(open(WAN)); d = (w.get("units") or {}).get(str(u)) or {}
        except (OSError, ValueError): w, d = {}, {}
        today = time.strftime("%Y-%m-%d")
        try:   # what the company counted since his last reading (or since the bill day) against what the router counted
            days = (w.get("days") or {}).get(str(u)) or {}; first = _cycle_from(int(cfg.get("day") or 15))
            old, new = cfg.get("anchor"), float(req["left"])
            if old and old.get("day", "") >= first: prev, counted = old["left"], _line_counted(days, old, today)
            elif cfg.get("gb") and min([k for k in days if k >= first] or [today]) <= first:
                prev, counted = cfg["gb"], sum(b for k, b in days.items() if first <= k <= today)
            else: prev = counted = 0
            if prev and counted > 1.5e9 and prev > new:   # enough to learn from, and not a recharge
                r = (prev - new) * 1e9 / counted
                if LINE_FACTOR_MIN <= r <= LINE_FACTOR_MAX:
                    f0 = cfg.get("factor"); cfg["factor"] = round(r if not f0 else (f0 + r) / 2, 4)
                    diag(f"line {u}: the company counted {prev - new:.2f} GB, the router {counted / 1e9:.2f}: factor {cfg['factor']}")
        except (OSError, ValueError, TypeError, KeyError) as e: diag(f"line {u} factor: {e}")
        cfg["anchor"] = {"left": float(req["left"]), "at": time.time(), "day": today, "day_b": d.get("today_b", 0) if d.get("today_day") == today else 0}
        cfg.pop("sent", None)
    _quota_save(q); return cfg

def check_lines():
    """A call when a line gets low (20 % of its plan or of what it had when he set it) and when it runs out, once each."""
    if not 9 <= time.localtime().tm_hour < 23: return
    q = _quota(); L = q.get("lines") or {}; changed = False; lines = _lines_view()
    for ln in lines:
        cfg = L.get(ln["unit"]); left = ln["left_gb"]
        if not cfg or left is None: continue
        base = ln["gb"] or (ln["anchor"] or {}).get("left")   # low = 20 % of the plan (3 GB left of 225 is low even when he just typed it)
        if not base: continue
        key = f"{_cycle_from(ln['day'])}+{int((ln['anchor'] or {}).get('at', 0))}"
        sent = cfg.get("sent") or {}
        if sent.get("k") != key: sent = {"k": key}
        other = [x for x in lines if x["unit"] != ln["unit"] and x["left_gb"] is not None]
        oth = f" التاني فاضل فيه {max(0, round(other[0]['left_gb'], 1))} جيجا." if other else ""
        for lvl, cond in (("out", left <= 0), ("low", left <= base * 0.2)):
            if cond and lvl not in sent:
                sent["low"] = sent.get("low") or time.time()
                if lvl == "out": sent["out"] = time.time()
                txt = (f"{ln['name']} خلص، والراوتر هيقلب على التاني.{oth}" if lvl == "out"
                       else f"{ln['name']} فاضل فيه {max(0, round(left, 1))} جيجا بس.{oth}")
                report(txt, None, "باقة النت"); house_event("net", txt[:200])
                ntfy.publish("diag", {"probe": "line-quota", "unit": ln["unit"], "level": lvl, "left_gb": left})
                break
        cfg["sent"] = sent; changed = True
    if changed: _quota_save(q)

def _plan_gb(q=None):   # was `_plan`: it hid the clips' `_plan` (split screens stopped, Dec 12)
    """(limit in GB for this month, the top-up or None). A top-up = he recharged mid-month after the plan ran out (Dec 12:
    20 GB till the 15th): the limit is what the house had used when he recharged + its size, until the next 15th."""
    q = q if q is not None else _quota(); t = q.get("topup") or {}
    if t.get("gb") and t.get("cycle") == _cycle()[0]: return round(t.get("base", 0) + t["gb"], 2), t
    return q.get("gb") or 0, None

def _set_topup(gb, base=None):
    q = _quota()
    if not gb: q.pop("topup", None)
    else:
        if base is None:
            try: base = _month_total_gb(json.load(open(USAGE))) or 0
            except (OSError, ValueError): base = 0
        q["topup"] = {"gb": float(gb), "base": round(base, 2), "cycle": _cycle()[0], "at": time.time()}
    _quota_save(q); return q

def cam_audio_probe_once():
    """Dec 15 he said the clips have almost no sound; the log said «no camera has a sound track». Once, read-only: where
    the sound is lost: each camera address (RTSP_FILE), the camera's own recording, the memory's pieces, the relay's
    feed.py. To /data/cam_audio_probe.txt and -diag (probe «cam-audio»)."""
    import glob
    mark = "/data/cam_audio_probe_1215"
    if os.path.exists(mark): return
    time.sleep(200)
    out = []
    def streams(src, rtsp=False):
        a = ["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,codec_name,sample_rate,channels", "-of", "csv=p=0"]
        if rtsp: a += ["-rtsp_transport", "tcp", "-timeout", "10000000", "-analyzeduration", "12000000", "-probesize", "8000000"]
        try:
            r = subprocess.run(a + [src], capture_output=True, text=True, timeout=60)
            return (r.stdout.strip().replace("\n", " / ") or "-") + (" ERR " + r.stderr.strip()[-160:] if r.stderr.strip() else "")
        except Exception as e: return f"fail {e}"
    try: urls = json.load(open(RTSP_FILE, encoding="utf-8"))
    except (OSError, ValueError): urls = {}
    for cam, u in urls.items():
        out.append(f"rtsp {cam} {re.sub(r'rtsp://[^@/]*@', 'rtsp://***@', u)}: {streams(u, True)}")
        segs = _ring_segs(cam, raw=True)
        if segs: out.append(f"memory {cam} {os.path.basename(segs[-2][1] if len(segs) > 1 else segs[-1][1])}: {streams(segs[-2][1] if len(segs) > 1 else segs[-1][1])}")
    for f in sorted(glob.glob("/volume[12]/Surveillance*/**/*.mp4", recursive=True), key=lambda x: -os.path.getmtime(x))[:3]:
        out.append(f"recording {f[-70:]}: {streams(f)}")
    try: out.append("lag: " + open(RING_LAG_FILE).read()[:600])
    except OSError: pass
    for f in sorted(glob.glob(os.path.join(CLIPS, "face_*.mp4")), key=lambda x: -os.path.getmtime(x))[:2]:
        out.append(f"clip {os.path.basename(f)}: {streams(f)}")
    try:
        r = subprocess.run(["ssh", "nas", "grep -n -i -E 'ffmpeg|-an|audio|map|acodec|c:a' /volume1/docker/cam-live/feed.py | head -30; "
                            "grep -n -i -E 'audio|record' /volume1/docker/cam-live/*.yml 2>/dev/null | head"], capture_output=True, text=True, timeout=30)
        out.append("feed.py:\n" + (r.stdout.strip() or r.stderr.strip())[-1500:])
    except Exception as e: out.append(f"feed.py: {e}")
    txt = "\n".join(out)
    try: open("/data/cam_audio_probe.txt", "w").write(txt)
    except OSError: pass
    open(mark, "w").write(time.ctime())
    for i in range(0, min(len(txt), 10000), 3400):
        ntfy.publish("diag", {"agent": RUNNING[:7], "probe": "cam-audio", "part": i // 3400, "out": txt[i:i + 3400]})
        time.sleep(3)

def tv_recent_probe_once():
    """Dec 15 he asked for the last things he watched (Prime, Shahid, Plex, YouTube) as icons that open them. Once,
    read-only: what the TV's own home keeps («continue watching» and the apps' rows), and his apps' packages. To -diag
    (probe «tv-recent»); nothing is opened or shown on the TV."""
    mark = "/data/tv_recent_probe_1215"
    if os.path.exists(mark): return
    time.sleep(150)
    for _ in range(36):   # the TV must answer adb (it does while asleep too); 6 h of tries
        if "watch_next" in (out := tv("recent", "30", t=60)): break
        time.sleep(600)
    else: return
    apps = tv_apps(fresh=True)
    txt = "apps: " + json.dumps(apps) + "\n" + re.sub(r"(?i)(token|auth|key|sig)=[^&\s,]+", r"\1=***", out)
    try: open("/data/tv_recent_probe.txt", "w").write(txt)
    except OSError: pass
    open(mark, "w").write(time.ctime())
    for i in range(0, min(len(txt), 17000), 3400):
        ntfy.publish("diag", {"agent": RUNNING[:7], "probe": "tv-recent", "part": i // 3400, "out": txt[i:i + 3400]})
        time.sleep(3)

def plex_probe_once():
    """Dec 15, once, read-only: is his Plex server found (never its token), its Continue Watching titles, and does the
    TV's Plex app answer as a player (the companion port). /data/plex_probe.txt and -diag (probe «plex»)."""
    mark = "/data/plex_probe_1215"
    if os.path.exists(mark): return
    time.sleep(200)
    c = _plex_conf(); lines = [f"server: {'found at ' + c['base'] + ', id ' + c.get('mid', '')[:8] if c else 'not found'}"]
    try: lines += [f"recent: {x['title']} | {x['sub']} | {x['pct']}% | poster {len(x['img'])} B" for x in plex_recent()] or ["recent: none"]
    except Exception as e: lines.append("recent: " + _mask(str(e))[:200])
    try: tvip = open("/data/tv_ip").read().strip(); lines.append("TV player (32500, needs the Plex app open): " + (_plex_player(tvip) and "answers" or "no answer"))
    except OSError: pass
    txt = "\n".join(lines)
    try: open("/data/plex_probe.txt", "w").write(txt); open(mark, "w").write(time.ctime())
    except OSError: pass
    ntfy.publish("diag", {"agent": RUNNING[:7], "probe": "plex", "out": txt[:3400]})

def sound_probe_once():
    """Dec 16 «فيديو منهم كان من غير صوت»: every tile from memory read «silent (0.0 LUFS)». Read-only, once: what sound
    the relay sends (codec, rate), what the memory's pieces hold, and what a tile / split screen carries, each measured.
    No address or login is written (the relay's URL is never printed). /data/sound_probe.txt, -diag probe «sound»."""
    mark = "/data/sound_probe_1216c"   # b: the picture too (Dec 16 «الالوان ف vlc احلي بكتير من البرنامج»)
    if os.path.exists(mark): return
    time.sleep(150)
    def streams(src, extra=()):
        try:
            r = subprocess.run(["ffprobe", "-v", "error", *extra, "-show_entries", "stream=index,codec_type,codec_name,profile,width,height,pix_fmt,color_range,color_space,color_primaries,r_frame_rate,bit_rate,sample_rate,channels,duration",
                                "-of", "compact=p=0", src], capture_output=True, text=True, timeout=30)
            return (r.stdout.strip() or r.stderr.strip()[-200:]).replace("\n", " / ")
        except Exception as e: return "ffprobe: " + str(e)[:100]
    def level(src):
        try:
            a = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", src, "-vn", "-af", "ebur128=framelog=verbose,volumedetect", "-f", "null", "-"],
                               capture_output=True, text=True, timeout=90).stderr
            got = re.findall(r"I:\s+(-?[\d.]+|-inf) LUFS", a)[-1:] + re.findall(r"(mean_volume: \S+ dB|max_volume: \S+ dB|n_samples: \d+)", a)
            errs = [ln.strip() for ln in a.splitlines() if re.search(r"(?i)error|invalid|not |fail|corrupt|missing|unsupported|channel element", ln)]
            return " ".join(got) + " | ffmpeg: " + (" / ".join(dict.fromkeys(errs))[:400] or "no complaint") + " | " + a.strip()[-250:].replace("\n", " / ")
        except Exception as e: return "ffmpeg: " + str(e)[:100]
    lines = []
    try: urls = json.load(open(RTSP_FILE, encoding="utf-8"))
    except (OSError, ValueError): urls = {}
    for cam, u in urls.items():
        lines.append(f"== {cam}")
        lines.append("relay now: " + _mask(streams(u, ["-rtsp_transport", "tcp", "-analyzeduration", "6000000", "-probesize", "5000000"])).replace(u, "<relay>"))
        try:   # five seconds of the relay's own sound, decoded straight
            a = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-rtsp_transport", "tcp", "-i", u, "-t", "5", "-vn", "-af", "volumedetect", "-f", "null", "-"],
                               capture_output=True, text=True, timeout=40).stderr
            lines.append("relay sound 5 s: " + _mask(" ".join(re.findall(r"(mean_volume: \S+ dB|n_samples: \d+)", a)) + " | " + a.strip()[-250:].replace("\n", " / ")).replace(u, "<relay>"))
        except Exception as e: lines.append("relay sound: " + str(e)[:80])
        segs = _ring_segs(cam)
        if segs:
            lines.append(f"memory piece ({len(segs)} held): " + streams(segs[-2][1] if len(segs) > 1 else segs[-1][1]))
            lines.append("ffmpeg " + subprocess.run(["ffmpeg", "-version"], capture_output=True, text=True).stdout.split("\n")[0][:60])
            lines.append("memory piece sound: " + level(segs[-2][1] if len(segs) > 1 else segs[-1][1]))
        try: lines.append("memory ffmpeg says: " + open(os.path.join(RING_DIR, "." + re.sub(r"[^A-Za-z0-9]", "", cam) + ".err"), errors="replace").read()[-300:].replace("\n", " / "))
        except OSError: pass
    try:
        import glob
        for pat in ("rng-*", "mix-*", "face_*"):
            fs = sorted(glob.glob(os.path.join(CLIPS, pat + ".mp4")), key=os.path.getmtime)[-2:]
            for f in fs: lines.append(f"{os.path.basename(f)}: {streams(f)} | {level(f)}")
    except Exception as e: lines.append("clips: " + str(e)[:100])
    txt = _mask("\n".join(lines))
    try: open("/data/sound_probe.txt", "w").write(txt); open(mark, "w").write(time.ctime())
    except OSError: pass
    ntfy.publish("diag", {"agent": RUNNING[:7], "probe": "sound", "out": txt[:3400]})

def tv_home_probe_once():
    """Dec 15 «ناقص prime»: Prime Video keeps what he watches inside its app, and the TV hides its «continue watching»
    from adb. What the home screen shows can still be read off the screen. Read-only, nothing is pressed: the home
    screen app, the links Plex and Prime open, and, the first time the TV is on its home screen anyway, every card's
    words and place (`tv ui`). Every 10 min for up to a day. /data/tv_home_probe.txt and -diag (probe «tv-home»)."""
    mark = "/data/tv_home_probe_1215"
    if os.path.exists(mark): return
    time.sleep(240)
    head = ""
    for _ in range(144):
        if not head and tv("status").startswith(("on", "asleep")):
            apps = tv_apps()
            head = "launcher: " + tv("launcher") + "\n" + "".join(f"== links of {k} ({p})\n" + tv("links", p, "60") + "\n" for k, p in apps.items() if k in ("plex", "prime"))
        launcher = (re.search(r"^([\w.]+)/", head.split("\n")[0].replace("launcher: ", "")) or [None, ""])[1] if head else ""
        front = tv("focus")
        if head and launcher and front.startswith(launcher) and tv("status").startswith("on"):
            x = tv("ui", t=40)
            cards = re.findall(r'(?:text|content-desc)="([^"]{2,120})"[^>]*?bounds="(\[[^"]+\])"', x)
            txt = head + "\n== home screen now (" + front[:60] + "): " + str(len(cards)) + " pieces\n" + "\n".join(f"{b} {t}" for t, b in cards[:150])
            try: open("/data/tv_home_probe.txt", "w").write(txt); open(mark, "w").write(time.ctime())
            except OSError: pass
            for i in range(0, min(len(txt), 13600), 3400):
                ntfy.publish("diag", {"agent": RUNNING[:7], "probe": "tv-home", "part": i // 3400, "out": txt[i:i + 3400]}); time.sleep(3)
            return
        if head:
            try: open("/data/tv_home_probe.txt", "w").write(head + "\n== (waiting for the TV to be on its home screen; now: " + front[:60] + ")")
            except OSError: pass
        time.sleep(600)

def lag_probe_once():
    """Dec 15 «ال timer اللي تحت مش synced مع الكاميرات»: the clock needs the cameras' delay, and its measurement fails
    at night. Once, read-only: how the relay feeds (feed.py), how the range script cuts, and what the printed time
    looks like in the memory's picture (how bright the band is). To -diag (probe «lag»)."""
    mark = "/data/lag_probe_1215"
    if os.path.exists(mark): return
    time.sleep(240)
    mask = lambda t: re.sub(r"\b\d{1,3}(\.\d{1,3}){3}\b", "<ip>", re.sub(r"://[^@/\s]*@", "://***@", re.sub(r"(?i)(pass\w*|code|secret|token|key)\s*[=:]\s*\S+", r"\1=***", t)))
    out = []
    def sh(a, t=60, **k):
        try: r = subprocess.run(a, capture_output=True, timeout=t, **k); return r
        except Exception as e: out.append(f"fail {a[0]}: {e}"); return None
    r = sh(["ssh", "nas", "cat /volume1/docker/cam-live/feed.py"], text=True)
    out.append("== feed.py\n" + mask((r.stdout if r else "") or "")[:3200])
    try: out.append("== cam_range.sh\n" + mask(open(RANGE_SCRIPT).read())[:3200])
    except OSError as e: out.append(f"cam_range.sh: {e}")
    for cam in list(RING["p"]):
        segs = _ring_segs(cam, raw=True)
        if len(segs) < 3: out.append(f"{cam}: {len(segs)} pieces"); continue
        f = segs[-2][1]
        r = sh(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height,r_frame_rate:packet=size,flags",
                "-read_intervals", "%+3", "-of", "csv=p=0", f], text=True)
        ls = (r.stdout if r else "").split()
        out.append(f"== {cam} memory piece: {ls[-1] if ls else '?'}; first packets {' '.join(ls[:24])}")
        for name, vf in (("640x360 band 312-360", "scale=640:360,crop=640:48:0:312"), ("native bottom 14% left half", "crop=iw/2:ih*0.14:0:ih*0.86")):
            r = sh(["ffmpeg", "-v", "error", "-i", f, "-frames:v", "1", "-vf", vf + ",format=gray", "-f", "rawvideo", "-"])
            b = r.stdout if r else b""
            if not b: out.append(f"{cam} {name}: no frame"); continue
            n = len(b); out.append(f"{cam} {name}: {n} px; brighter than 160/200/225/240/250: " + " ".join(f"{100 * sum(x > t for x in b) / n:.1f}%" for t in (160, 200, 225, 240, 250)))
        # the band's left half as text (72 x 12): where the printed time sits and how it stands out
        r = sh(["ffmpeg", "-v", "error", "-i", f, "-frames:v", "1", "-vf", "scale=640:360,crop=288:48:0:312,scale=144:24:flags=area,format=gray", "-f", "rawvideo", "-"])
        b = r.stdout if r else b""
        if len(b) >= 144 * 24: out.append("\n".join("".join(" .:-=+*#%@"[min(9, x // 26)] for x in b[i * 144:(i + 1) * 144]) for i in range(24)))
    T = int(time.time()) - 400; fp = os.path.join(CLIPS, "lagprobe.mp4")
    for cam in list(RING["p"])[:1]:
        t0 = time.time(); r = sh(["sh", RANGE_SCRIPT, cam, str(T), str(T + 12), fp], t=150, text=True)
        out.append(f"== range cut {cam} 12 s: took {time.time() - t0:.1f} s, rc {r.returncode if r else '?'}, said {mask((r.stdout if r else '')[-200:])!r}")
        r = sh(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "format_tags=encoder:stream=codec_name,width,height,r_frame_rate,start_time,nb_frames:packet=size,flags",
                "-read_intervals", "%+3", "-of", "csv=p=0", fp], text=True)
        ls = (r.stdout if r else "").split(); out.append("cut: " + " ".join(ls[-2:]) + "; first packets " + " ".join(ls[:24]))
    try: os.remove(fp)
    except OSError: pass
    txt = "\n".join(out)
    try: open("/data/lag_probe.txt", "w").write(txt)
    except OSError: pass
    open(mark, "w").write(time.ctime())
    for i in range(0, min(len(txt), 24000), 3400):
        ntfy.publish("diag", {"agent": RUNNING[:7], "probe": "lag", "part": i // 3400, "out": txt[i:i + 3400]})
        time.sleep(3)

def unames_probe_once():
    """Dec 15 he said the usage names are unclear («Cloudflare (مواقع كتير)», «Microsoft (حاجات تانية)», «Netutils (مش
    واضح)», the NAS with none). Once, read-only: which devices ask DNS somewhere other than the router (then dnsmasq never
    sees their names), what the router's own app guess (Traffic Analyzer) calls today's traffic, the NAS's two cards, and
    the evidence behind the unclear names. To /data/unames_probe.txt and -diag (probe «unames»)."""
    mark = "/data/unames_probe_1215"
    if os.path.exists(mark): return
    time.sleep(150)
    cmd = ("ip=$(nvram get lan_ipaddr); pre=${ip%.*}.; echo == dns-elsewhere; "
           "grep -E ' dport=(53|853) ' /proc/net/nf_conntrack | awk -v r=$ip '{ s=\"\"; d=\"\"; p=\"\"; for (i=1;i<=NF;i++) { if ($i ~ /^src=/ && s==\"\") s=substr($i,5); else if ($i ~ /^dst=/ && d==\"\") d=substr($i,5); else if ($i ~ /^dport=/ && p==\"\") p=substr($i,7) } "
           "if (d != r) print s, d, p }' | sort | uniq -c | sort -nr | head -25; "
           "echo == doh; grep ' dport=443 ' /proc/net/nf_conntrack | grep -E 'dst=(1\\.1\\.1\\.1|1\\.0\\.0\\.1|8\\.8\\.8\\.8|8\\.8\\.4\\.4|9\\.9\\.9\\.9|149\\.112\\.112\\.112|94\\.140\\.14\\.14|208\\.67\\.222\\.222|45\\.90\\.28\\.0) ' "
           "| awk '{ for (i=1;i<=NF;i++) if ($i ~ /^(src|dst)=/) printf \"%s \", $i; print \"\" }' | awk '{ print $1, $2 }' | sort | uniq -c | sort -nr | head -15; "
           "echo == dnsmasq-users; tail -c 300000 /tmp/ccdns.log 2>/dev/null | grep -o 'from [0-9.]*' | sort | uniq -c | sort -nr | head; "
           "echo == ta; sqlite3 /jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db \"select lower(mac), app_name, cat_name, round(sum(tx+rx)/1e6,1) from traffic "
           "where timestamp >= strftime('%s','now') - 86400 and app_name != 'Live (this hour)' group by 1,2,3 having sum(tx+rx) > 3e6 order by 4 desc limit 70\"; "
           "echo == nas; grep -i '6c:1f:f7' /var/lib/misc/dnsmasq.leases /proc/net/arp; "
           "echo == upstream; grep -E '^(server|no-resolv|strict)' /etc/dnsmasq.conf | head; nvram get dnspriv_enable; nvram get vpn_client1_adns")
    try: out = subprocess.run(["ssh", "router", cmd], capture_output=True, text=True, timeout=120).stdout
    except Exception as e: out = f"ssh: {e}"
    try:
        un = json.load(open(USAGE_NAMES)); ln = _learned()
        seen = {k: v for k, v in un.get("seen", {}).items() if _unclear(k) or "netutil" in k.lower() or "netutil" in json.dumps(v).lower()}
        odd = {k: v for k, v in ln.items() if "مش واضح" in str(v) or "netutil" in (k + str(v)).lower()}
        ipn = json.load(open(IP_NAMES))
        today = time.strftime("%Y-%m-%d")
        gip = un.get("gip", {}).get(today, {})
        tops = {m: [[ip, round(b / 1e6, 1)] + (ipn.get(ip) or [])[:3] for ip, b in sorted(d.items(), key=lambda x: -x[1])[:8]] for m, d in gip.items()}
        out += "\n== seen\n" + json.dumps(dict(list(seen.items())[-25:]), ensure_ascii=False)
        out += "\n== learned-unclear\n" + json.dumps(odd, ensure_ascii=False)[:1500]
        out += "\n== unclear-ips-today\n" + json.dumps(tops, ensure_ascii=False)
    except Exception as e: out += f"\n== local: {e}"
    try: open("/data/unames_probe.txt", "w").write(out)
    except OSError: pass
    open(mark, "w").write(time.ctime())
    for i in range(0, min(len(out), 14000), 3400):
        ntfy.publish("diag", {"agent": RUNNING[:7], "probe": "unames", "part": i // 3400, "out": out[i:i + 3400]})
        time.sleep(3)

def usage_why_probe_once():
    """Dec 23 he said the top of «البرامج» is unclear («Google (حاجات تانية)» 28 GB, «لسه مش متصنف» 13 GB, «Legend Next (مش
    واضح)», «Amazon / AWS»): «ابذل مجهود اكبر فتصنيف الاستهلاك عشان اعرف ايه سبب السحب». Once, read-only: the addresses
    behind the unclear names of the last 2 days summed over the house (names, owner, how many devices), the router's own
    app guesses for the same days, and which devices ask DNS elsewhere. /data/usage_why_probe.txt (house diag usage_why), -diag probe «usage-why»."""
    mark = "/data/usage_why_1223b"   # b: kept where `house diag usage_why` reads it
    if os.path.exists(mark): return
    time.sleep(200)
    out = ""
    try:
        un = json.load(open(USAGE_NAMES)); ipn = json.load(open(IP_NAMES))
        try: us = json.load(open(USAGE))
        except (OSError, ValueError): us = {}
        try: nm = _usage_names_cached() or {}
        except Exception: nm = {}
        days = sorted(un.get("gip", {}))[-2:]
        per, devs = {}, {}
        for day in days:
            for m, d in un["gip"][day].items():
                for ip, b in d.items(): per[ip] = per.get(ip, 0) + b; devs.setdefault(ip, set()).add(m)
        tot = sum(per.values())
        out += f"== unclear addresses {days} total {tot / 1e9:.1f} GB, {len(per)} addresses\n"
        for ip, b in sorted(per.items(), key=lambda x: -x[1])[:45]:
            n = (ipn.get(ip) or ["", "", ""])[:3]
            out += f"{ip} {b / 1e6:.0f}MB d{len(devs[ip])} {_label(ipn.get(ip) or ['', '', '', 0])} | {n[0]} | {n[1]} | {n[2][:40]}\n"
        # by owner (network) and by reverse-name domain: where the unclear bytes go
        own, dom = {}, {}
        for ip, b in per.items():
            n = ipn.get(ip) or ["", "", ""]
            o = (n[2] or "?")[:30]; own[o] = own.get(o, 0) + b
            r = ".".join((n[1] or "?").split(".")[-2:]); dom[r] = dom.get(r, 0) + b
        out += "== by owner: " + ", ".join(f"{k} {v / 1e9:.1f}G" for k, v in sorted(own.items(), key=lambda x: -x[1])[:15]) + "\n"
        out += "== by reverse name: " + ", ".join(f"{k} {v / 1e9:.1f}G" for k, v in sorted(dom.items(), key=lambda x: -x[1])[:15]) + "\n"
        # the router's own guesses (Traffic Analyzer) for the same days, over the house
        ta = {}
        for day in days:
            for m, d in (us.get("apps", {}).get(day) or {}).items():
                for k, b in d.items(): ta[k] = ta.get(k, 0) + b
        out += "== router app guesses: " + ", ".join(f"{k} {v / 1e9:.2f}G" for k, v in sorted(ta.items(), key=lambda x: -x[1])[:30]) + "\n"
        # per device: total vs named (the «لسه مش متصنف» part) and its biggest unclear label
        for day in days:
            for m, labs in (un.get("days", {}).get(day) or {}).items():
                t = sum((us.get("days", {}).get(day, {}).get(m) or [0, 0]))
                named = sum(labs.values())
                if t < 3e8: continue
                unc = sorted(((k, v) for k, v in labs.items() if _unclear(k)), key=lambda x: -x[1])[:3]
                out += f"== {day} {nm.get(m, m)}: total {t / 1e9:.2f}G named {named / 1e9:.2f}G unclear " + ", ".join(f"{k} {v / 1e9:.2f}G" for k, v in unc) + "\n"
    except Exception as e: out += f"\n== local: {e}"
    try:
        r = subprocess.run(["ssh", "router", "ip=$(nvram get lan_ipaddr); grep -E ' dport=(53|853) ' /proc/net/nf_conntrack | "
                            "awk -v r=$ip '{ s=\"\"; d=\"\"; for (i=1;i<=NF;i++) { if ($i ~ /^src=/ && s==\"\") s=substr($i,5); else if ($i ~ /^dst=/ && d==\"\") d=substr($i,5); "
                            "if ($i ~ /^dport=/ && p==\"\") p=substr($i,7) } if (d != r) print s, d, p; p=\"\" }' | sort | uniq -c | sort -nr | head -20"],
                           capture_output=True, text=True, timeout=60)
        out += "== dns elsewhere (count src dst port)\n" + r.stdout
    except Exception as e: out += f"== router: {e}\n"
    out = _mask(out)
    try: open("/data/usage_why_probe.txt", "w").write(out)
    except OSError: pass
    open(mark, "w").write(time.ctime())
    for i in range(0, min(len(out), 17000), 3400):
        ntfy.publish("diag", {"agent": RUNNING[:7], "probe": "usage-why", "part": i // 3400, "out": out[i:i + 3400]})
        time.sleep(3)

def usage_old_probe_once():
    """Dec 24 he asked again «ليه اول اكبر ٤ حجات مش معروف ايه ده»: the month view still has the big unclear names of
    the days before the addresses were kept (Heba's 10 GB on Dec 18 «Google (حاجات تانية)» + «Legend Next», the Macbook's
    «NovaCloudHosting» 4 GB). Once, read-only: every address the NAS knows on those networks with the site names other
    devices reached it by, and the router's own app guesses for those days. house diag usage_old."""
    mark = "/data/usage_old_1224"
    if os.path.exists(mark): return
    time.sleep(150)
    out = ""
    try:
        ipn = json.load(open(IP_NAMES))
        try: us = json.load(open(USAGE))
        except (OSError, ValueError): us = {}
        nm = _usage_names_cached() or {}
        for pat in ("legend", "nova", "limestone", "m247", "netutils", "netactuate"):
            hits = [(ip, n) for ip, n in ipn.items() if n and pat in (n[2] or "").lower()]
            out += f"== {pat}: {len(hits)} addresses\n" + "\n".join(f"{ip} | {n[0]} | {n[1]} | {(n[2] or '')[:40]}" for ip, n in hits[:25]) + "\n"
        for day in sorted(us.get("apps", {})):
            for m, d in us["apps"][day].items():
                t = sum(d.values())
                if t < 1e9: continue
                out += f"== router {day} {nm.get(m, m)}: " + ", ".join(f"{k} {v / 1e9:.2f}G" for k, v in sorted(d.items(), key=lambda x: -x[1])[:6]) + "\n"
        un = json.load(open(USAGE_NAMES))
        out += "== kept days of addresses: " + ", ".join(sorted(un.get("gip", {}))) + "; of router guesses: " + ", ".join(sorted(us.get("apps", {}))[:3]) + "…\n"
    except Exception as e: out += f"\n== local: {e}"
    out = _mask(out)
    try: open("/data/usage_old_probe.txt", "w").write(out)
    except OSError: pass
    open(mark, "w").write(time.ctime())

VPN_WHO_PROBE = ("echo == vpn; nvram show 2>/dev/null | grep -E '^(vpnc_|wgc[0-9]*_(enable|desc|ep_addr|ep_port|addr)|vpn_client[0-9]*_(addr|desc|state|rgw|port)|vpn_client_unit|vpnc_dev_policy)' "
                 "| grep -viE 'priv|psk|pass|key|crt|secret|token|user' | cut -c1-220; "
                 "echo == ct; grep -E 'dst=(151\\.242\\.233\\.|94\\.249\\.150\\.|208\\.115\\.214\\.|146\\.70\\.204\\.|85\\.208\\.10\\.|176\\.58\\.)' /proc/net/nf_conntrack | "
                 "awk '{o=\"\"; for (i=1;i<=NF;i++) if ($i ~ /^(src|dst|sport|dport|bytes)=/) o=o\" \"$i; print $3, o}' | head -30; "
                 "echo == wan; nvram get wan0_ipaddr; ip route show table all 2>/dev/null | grep -E 'wg|tun|ppp' | head -15")

def vpn_who_probe_once():
    """Dec 24 he said «مفيش vpn لا عالماك ولا الموبايل، ال vpn عالراوتر فقط»: the «rented servers» (Legend Next,
    NovaCloud, Limestone, M247, Netutils) may be the router's own VPN servers. Once, read-only: the router's VPN client
    settings (no keys / passwords) and who the open connections to those networks belong to. house diag vpn_who."""
    mark = "/data/vpn_who_1224"
    if os.path.exists(mark): return
    time.sleep(120)
    try: out = subprocess.run(["ssh", "router", VPN_WHO_PROBE], capture_output=True, text=True, errors="replace", timeout=90).stdout
    except Exception as e: out = f"ssh: {e}"
    out = _mask(out)
    try: open("/data/vpn_who_probe.txt", "w").write(out)
    except OSError: pass
    open(mark, "w").write(time.ctime())

def ddns_probe_once():
    """Dec 12: he wants the app to reach the NAS from outside without ntfy (ntfy shut the house out after 250 posts),
    through the router's free ASUS DDNS name and one forwarded port. Before changing anything: read-only look at what
    decides it (a real public address on the WAN or carrier NAT, dual WAN, the VPN client's redirect mode, the
    existing port forwards and DDNS). Kept in /data/ddns_probe.txt and sent to -diag as soon as ntfy takes it."""
    mark = "/data/ddns_probe_1212"
    if os.path.exists(mark): return
    time.sleep(60)
    cmd = ("for k in wans_dualwan wans_mode wan0_proto wan0_ipaddr wan0_gateway wan0_realip_ip wan0_realip_state wan0_ifname "
           "wan1_proto wan1_ipaddr wan1_realip_ip wan1_realip_state wan1_ifname wan_unit ddns_enable_x ddns_server_x ddns_hostname_x "
           "ddns_return_code ddns_return_code_chk ddns_ipaddr ddns_status vts_enable_x vts_rulelist le_enable misc_http_x "
           "http_enable https_lanport upnp_enable fw_enable; do echo \"$k=$(nvram get $k)\"; done; "
           "for i in 1 2 3 4 5; do echo \"vpn$i: state=$(nvram get vpn_client${i}_state) rgw=$(nvram get vpn_client${i}_rgw) "
           "unit_on=$(nvram get vpn_client${i}_enable)\"; done; "
           "ip rule show | head -20; ip route show table main | head -12; ls /jffs/scripts; "
           "echo \"public address seen outside: $(nslookup myip.opendns.com resolver1.opendns.com 2>/dev/null | tail -2 | tr '\\n' ' ')\"")
    try:
        out = subprocess.run(["ssh", "router", cmd], capture_output=True, text=True, timeout=90).stdout
    except Exception as e: out = f"probe failed: {e}"
    txt = time.strftime("%Y-%m-%d %H:%M ") + "ntfy " + json.dumps(ntfy.budget()) + "\n" + out
    try: open("/data/ddns_probe.txt", "w").write(txt)
    except OSError: pass
    open(mark, "w").write(time.ctime())
    for _ in range(150):   # ntfy may still be shut to the house: try every 10 min for a day
        if ntfy.publish("diag", {"agent": RUNNING[:7], "probe": "ddns", "out": txt[-3500:]}): return
        time.sleep(600)

def lines_seed_once():
    """Dec 13, 00:30 he said from the lines' own apps: the 140 GB line is finished, the 225 GB one has 14807.16 MB
    left. The bars were guessed (plan - what the router counted since it began counting mid-month) and were wrong."""
    mark = "/data/lines_seed_1213"
    if os.path.exists(mark) or time.strftime("%Y-%m-%d") > "2026-12-14": return
    time.sleep(45)
    try:
        names = {x["unit"]: x["name"] for x in _lines_view()}
        u140 = next((u for u, n in names.items() if "140" in n), "0"); u225 = next((u for u, n in names.items() if "225" in n), "1")
        _set_line(u140, {"left": 0}); _set_line(u225, {"left": 14.81})
        open(mark, "w").write(time.ctime())
        diag(f"lines seeded: {u140} (140) left 0, {u225} (225) left 14.81 GB")
    except Exception as e: diag(f"lines seed failed: {e}")

NASNET_PROBE = r"""export PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin:/var/packages/Docker/target/usr/bin
echo == netio; docker stats --no-stream --format '{{.Name}} {{.NetIO}}' 2>&1 | head -40
echo == up; docker ps --format '{{.Names}} {{.RunningFor}} {{.Image}}' 2>&1 | head -40
IMG=$(docker inspect -f '{{.Config.Image}}' claude-home 2>/dev/null)
L=$(docker inspect -f '{{.Name}}={{.State.Pid}}' $(docker ps -q) 2>/dev/null | tr -d / | tr '\n' ' ')
echo == peers
[ -n "$IMG" ] && docker run --rm --privileged --pid=host --net=none --entrypoint= $IMG sh -c '
for e in '"$L"' host=1; do n=${e%%=*}; p=${e#*=}
  nsenter -t $p -n ss -tniH state established 2>/dev/null | awk -v n=$n "
    /^[0-9]/ { peer = \$4 } / bytes_received:/ { for (i=1;i<=NF;i++) if (\$i ~ /^bytes_received:/) { split(\$i, a, \":\"); if (a[2] > 1000000) print n, peer, int(a[2]/1e6) \" MB\" } }"
done | sort -u | sort -k3 -nr | head -40' 2>&1"""

def nasnet_probe_once():
    """Dec 16 «ليه الناس ساحب من مايكروسوفت و جوجل»: once, read-only: each container's internet so far (docker stats),
    the open connections of each with more than 1 MB in (who talks to whom), and today's / yesterday's addresses behind
    the NAS's unclear names with their owners. /data/nasnet_probe.txt, -diag probe «nasnet»."""
    mark = "/data/nasnet_probe_1216"
    if os.path.exists(mark): return
    time.sleep(240)
    try: out = subprocess.run(["ssh", "-o", "BatchMode=yes", "nas", NASNET_PROBE], capture_output=True, text=True, errors="replace", timeout=240).stdout
    except Exception as e: out = f"ssh: {e}"
    try:
        un = json.load(open(USAGE_NAMES)); ipn = json.load(open(IP_NAMES))
        for day in sorted(un.get("gip", {}))[-2:]:
            for m, d in un["gip"][day].items():
                if not m.startswith("6c:1f:f7"): continue
                out += f"\n== unclear {day} {m}\n" + "\n".join(f"{ip} {b / 1e6:.1f} MB {' | '.join((ipn.get(ip) or [])[:3])}"
                                                            for ip, b in sorted(d.items(), key=lambda x: -x[1])[:15])
        for day in sorted(un.get("days", {}))[-2:]:
            for m, labs in un["days"][day].items():
                if m.startswith("6c:1f:f7"):
                    out += f"\n== names {day} {m}: " + ", ".join(f"{k} {v / 1e6:.0f}" for k, v in sorted(labs.items(), key=lambda x: -x[1])[:10])
    except Exception as e: out += f"\n== local: {e}"
    out = _mask(out)
    try: open("/data/nasnet_probe.txt", "w").write(out)
    except OSError: pass
    open(mark, "w").write(time.ctime())
    for i in range(0, min(len(out), 14000), 3400):
        ntfy.publish("diag", {"agent": RUNNING[:7], "probe": "nasnet", "part": i // 3400, "out": out[i:i + 3400]})
        time.sleep(3)

def lines_seed_1216():
    """Dec 16 he sent the 225 GB line's app: 210.38 GB left, while ours said 208.95 (16.05 used against the company's
    14.62 since the 15th). Once: the ratio 14.62 / 16.05 as the line's factor, and his reading as its anchor (what the
    router counted after the moment ours said 16.05 is counted down with the factor)."""
    mark = "/data/lines_seed_1216"
    if os.path.exists(mark) or time.strftime("%Y-%m-%d") > "2026-12-17": return
    time.sleep(50)
    try:
        v = next((x for x in _lines_view() if "225" in x["name"] or x.get("gb") == 225), None)
        if not v: diag("lines seed 1216: no 225 line"); return
        q = _quota(); cfg = q["lines"][v["unit"]]; f = round(14.62 / 16.05, 4)
        raw_used = v["used_gb"] / float(cfg.get("factor") or 1.0)   # what the router counted this month
        cfg["factor"] = f; _quota_save(q)
        left = round(210.38 - max(0.0, raw_used - 16.05) * f, 2)
        _set_line(v["unit"], {"left": left})
        q = _quota(); q["lines"][v["unit"]]["factor"] = f; _quota_save(q)   # his reading isn't taught twice
        open(mark, "w").write(time.ctime())
        diag(f"lines seed 1216: {v['unit']} factor {f}, left {left} GB (router counted {raw_used:.2f} this month)")
    except Exception as e: diag(f"lines seed 1216 failed: {e}")

def lines_seed_1219():
    """Dec 19 he sent the 225 GB line's app again: 157.55 GB left of 225 (renews Jan 15; an unused one-time 5 GB extra
    besides). Once: his reading as the line's anchor (_set_line also learns the factor from it)."""
    mark = "/data/lines_seed_1219"
    if os.path.exists(mark) or time.strftime("%Y-%m-%d") > "2026-12-20": return
    time.sleep(55)
    try:
        v = next((x for x in _lines_view() if "225" in x["name"] or x.get("gb") == 225), None)
        if not v: diag("lines seed 1219: no 225 line"); return
        _set_line(v["unit"], {"left": 157.55})
        open(mark, "w").write(time.ctime())
        diag(f"lines seed 1219: {v['unit']} (225) left 157.55 GB, factor {_quota()['lines'][v['unit']].get('factor')}")
    except Exception as e: diag(f"lines seed 1219 failed: {e}")

def topup_seed_once():
    """Dec 12: the line's data ran out at 04:45 (the line monitor saw it down till 10:05) and he recharged 20 GB till the
    next 15th. The house had used today's 1.51 GB by then (the heartbeat at 04:47), so the top-up starts from there."""
    mark = "/data/topup_seed_1212"
    if os.path.exists(mark) or time.strftime("%Y-%m-%d") > "2026-12-14": return
    time.sleep(60)
    try:
        u = json.load(open(USAGE)); first = _cycle()[0]; today = time.strftime("%Y-%m-%d")
        yday = time.strftime("%Y-%m-%d", time.localtime(time.time() - 86400))
        before = usage_table(first, yday, u)["total_gb"] if yday >= first else 0
        _set_topup(20, before + 1.51)
        open(mark, "w").write(time.ctime())
        q = _quota(); diag(f"topup seeded: 20 GB from {q['topup']['base']} GB used, till the 15th")
        house_event("net", "اتشحن ٢٠ جيجا لحد يوم ١٥ (الباقة كانت خلصت الساعة ٤:٤٥ الصبح)")
    except Exception as e:
        print("topup seed:", e, flush=True)

def _days_ar(n):
    return "يوم واحد" if n == 1 else "يومين" if n == 2 else f"{n} أيام" if 3 <= n <= 10 else f"{n} يوم"

def check_quota(u):
    """The line is metered (its data ran out once): with a plan set in the app, a call when the month (from the 15th)
    passes 80 % of it and again at 100 %, once each per month."""
    try: check_lines()
    except Exception as e: print("lines:", e, flush=True)
    q = _quota(); gb, top = _plan_gb(q)
    if any((x or {}).get("gb") for x in (q.get("lines") or {}).values()): return   # the lines have their own plans
    if not gb or not 9 <= time.localtime().tm_hour < 23: return   # not while he sleeps: the morning check tells him
    first, end = _cycle(); today = time.strftime("%Y-%m-%d")
    used = usage_table(first, today, u)["total_gb"]
    sent = q.get("sent") or {}
    key = first if not top else f"{first}+{int(top['at'])}"   # a top-up starts its own 80 % / 100 % calls
    if sent.get("cycle") != key: sent = {"cycle": key}
    left_days = -int(-(time.mktime(time.strptime(end, "%Y-%m-%d")) + 86400 - time.time()) // 86400)
    if top:
        tu = round(max(0.0, used - top["base"]), 1); tg = top["gb"]
        for lvl in (100, 80):
            if tu >= tg * lvl / 100 and str(lvl) not in sent:
                for l2 in (80, 100):
                    if l2 <= lvl: sent.setdefault(str(l2), time.time())
                txt = (f"الـ {round(tg)} جيجا اللي شحنتها خلصوا، والشهر لسه فاضل فيه {_days_ar(left_days)} على يوم 15." if lvl == 100
                       else f"استهلكنا {tu} جيجا من الـ {round(tg)} اللي شحنتها، فاضل {round(tg - tu, 1)} جيجا بس لحد يوم 15 ({_days_ar(left_days)}).")
                report(txt, None, "باقة النت"); house_event("net", txt[:200])
                ntfy.publish("diag", {"probe": "quota", "level": lvl, "topup_used_gb": tu, "topup_gb": tg})
                break
        q["sent"] = sent; _quota_save(q); return
    for lvl in (100, 80):
        if used >= gb * lvl / 100 and str(lvl) not in sent:
            for l2 in (80, 100):   # past 100 at once = no 80 % call after it
                if l2 <= lvl: sent.setdefault(str(l2), time.time())
            txt = (f"باقة النت خلصت: استهلكنا {used} جيجا من {round(gb)} والشهر لسه فاضل فيه {_days_ar(left_days)}. ممكن السرعة تقل أو تحتاج تجدد."
                   if lvl == 100 else f"استهلكنا {used} جيجا من باقة {round(gb)} جيجا ({round(used / gb * 100)}٪)، وفاضل {_days_ar(left_days)} على يوم 15. فاضل {round(gb - used, 1)} جيجا بس.")
            report(txt, None, "باقة النت"); house_event("net", txt[:200])
            ntfy.publish("diag", {"probe": "quota", "level": lvl, "used_gb": used, "plan_gb": gb})
            break
    q["sent"] = sent; _quota_save(q)

def _line_runout(ln, days, today=None):
    """One sentence for the daily report: what is left on a line, its daily pace (last up to 7 complete days of this cycle,
    router bytes x factor) and the day it runs out, or that it lasts to the renewal. None = nothing to say."""
    import datetime as _dt
    left = ln.get("left_gb")
    if not ln.get("gb") or left is None: return None
    td = today or _dt.date.today(); name = ln.get("name") or ""
    if left <= 0: return f"{name} خلص."
    first = _dt.date.fromisoformat(_cycle_from(int(ln.get("day") or 15), time.mktime(td.timetuple())))
    ks = sorted(k for k in (days or {}) if first <= _dt.date.fromisoformat(k) < td)[-7:]
    if len(ks) < 2:
        return None if ln.get("role") == "standby" else f"{name} فاضل فيه {round(left, 1)} جيجا، بس لسه مفيش أيام كفاية أحسب المعدل."
    rate = sum(days[k] for k in ks) / len(ks) * float(ln.get("factor") or 1.0) / 1e9
    if ln.get("role") == "standby" and rate < 0.5: return None
    m = first.month % 12 + 1; y = first.year + (first.month == 12)
    ren = _dt.date(y, m, min(int(ln.get("day") or 15), 28))
    head = f"{name} فاضل فيه {round(left, 1)} جيجا وبتستهلك حوالي {round(rate)} جيجا في اليوم"
    end = td + _dt.timedelta(days=int(left / rate)) if rate > 0 else None
    if end is None or end >= ren: return f"{head}، فهتكفّي لحد التجديد يوم {ren.day}/{ren.month}."
    return f"{head}، فهتخلص حوالي يوم {end.day}/{end.month}."

def watch_usage():
    """The owner asked (Dec 10): a call every day at 19:00 with the internet used this month (from the 15th) and the
    top 5 devices in GB. Hourly: keep each day's per-device numbers."""
    time.sleep(120)
    mark = "/data/usage_call.last"
    while True:
        try:
            try: u = usage_snapshot()
            except Exception as e:   # router down or the db mid-write: the call still goes, from what was stored
                print("usage snapshot:", e, flush=True)
                try: u = json.load(open(USAGE))
                except Exception: u = None
            today = time.strftime("%Y-%m-%d")
            if u:
                try: check_day_usage(u)
                except Exception as e: print("day usage:", e, flush=True)
                try: check_quota(u)
                except Exception as e: print("quota:", e, flush=True)
            try: check_waste()
            except Exception as e: print("waste:", e, flush=True)
            try: last = open(mark).read().strip()
            except OSError: last = ""
            if u and time.strftime("%H:%M") >= USAGE_AT and last != today:
                first, end = _cycle()
                tb = usage_table(first, today, u)
                top = "، ".join(f"{n} {g}" for n, g, _, _ in tb["top"][:5])
                left = -int(-(time.mktime(time.strptime(end, "%Y-%m-%d")) + 86400 - time.time()) // 86400)   # whole days to the 15th
                txt = (f"استهلاك النت من {int(first[8:])}/{int(first[5:7])} لحد النهارده: {tb['total_gb']} جيجا. "
                       f"أعلى 5 أجهزة بالجيجا: {top}. فاضل {_days_ar(left)} على يوم 15."
                       + ("" if tb["first_day"] <= first else f" الأرقام متسجلة من {int(tb['first_day'][8:])}/{int(tb['first_day'][5:7])} بس."))
                # in plain names: what pulled most today (and on which device), and where the month ends at this pace
                try:
                    uv = _usage_view(); big = []
                    for e in uv.get("devices", []):
                        for lab, mb, *_ in (e.get("today") or [0, []])[1]:
                            if mb >= 100: big.append((mb, lab, e["name"]))
                    big.sort(reverse=True)
                    if big: txt += " النهارده أكتر حاجات سحبت: " + "، ".join(f"{lab} على {n} {round(mb / 1000, 1)} جيجا" if mb >= 1000 else f"{lab} على {n} {round(mb)} ميجا" for mb, lab, n in big[:3]) + "."
                    done = (time.time() - time.mktime(time.strptime(first, "%Y-%m-%d"))) / 86400
                    whole = (time.mktime(time.strptime(end, "%Y-%m-%d")) + 86400 - time.mktime(time.strptime(first, "%Y-%m-%d"))) / 86400
                    if done >= 2: txt += f" على المعدل ده الشهر هيقفل على حوالي {round(tb['total_gb'] / done * whole)} جيجا."
                    qg, top = _plan_gb()
                    if top: txt += (f" من الـ {round(top['gb'])} جيجا اللي شحنتها فاضل {round(qg - tb['total_gb'], 1)} جيجا." if tb["total_gb"] < qg else f" الـ {round(top['gb'])} جيجا اللي شحنتها خلصوا.")
                    elif qg: txt += (f" من الباقة ({round(qg)} جيجا) فاضل {round(qg - tb['total_gb'], 1)} جيجا." if tb["total_gb"] < qg else f" الباقة ({round(qg)} جيجا) خلصت.")
                except Exception as e: print("usage names in call:", e, flush=True)
                try:   # per line: what is left, the daily pace and the day it runs out
                    wd = (json.load(open(WAN)).get("days") or {})
                    for ln in _lines_view():
                        sn = _line_runout(ln, wd.get(ln["unit"]) or {})
                        if sn: txt += " " + sn
                except Exception as e: print("usage runout:", e, flush=True)
                report(txt, None, "استهلاك النت")
                ntfy.publish("diag", {"probe": "usage-day", **tb})
                open(mark, "w").write(today)   # only once it went
        except Exception as e:
            print("usage:", e, flush=True)
        time.sleep(600)

# ---- Dec 22 «ابدأ في تطوير كشف الأشخاص بإنذارات غلط أقل»: every new event clip is looked at by the cameras' own eyes
# (`cam_eyes`, a local YOLO container): a person or not. For now it only WATCHES and counts (the camera log says it per
# event, «today: N with a person, M without»), so the false alerts are measured before any event is held back.
EYES = {"day": "", "yes": 0, "no": 0, "unk": 0, "seen": collections.OrderedDict()}

def person_check(names):
    """(own thread) each clip: person / no person / couldn't tell, in the log; RAM only (the last 200 kept)."""
    for n in names:
        try:
            fp = os.path.join(CLIPS, n)
            if not os.path.exists(fp): continue
            t0, t1, cam = clip_meta(n)
            ss, span = 0.0, t1 - t0   # the event itself, not its 30 s before / after (Dec 22: 8 frames over 70 s saw nobody)
            try:
                m = json.load(open(fp[:-4] + ".json")); ev, ev_end = float(m["event"]), float(m.get("event_end") or m["event"])
                ss = max(0.0, ev - t0 - 2); span = min(t1 - t0 - ss, max(6.0, ev_end - ev + 4))
            except Exception: pass
            fr = cam_eyes.frames(fp, span, ss=ss)
            got = cam_eyes.look(fr)
            yes, best, hits = cam_eyes.verdict(got)
            # Dec 22: four events said «best 0.0»: what the model sees at all (COCO class: score), each frame's size and
            # brightness, so a blind model / black frames show in the log (no picture leaves the NAS)
            seen = sorted({(o[0], o[1]) for x in (got or []) if isinstance(x, dict) for o in (x.get("o") or [])}, key=lambda o: -o[1])[:4]
            look_at = f" · sees {' '.join(f'{c}:{v}' for c, v in seen) or 'nothing'}, frame {((got or [{}])[0] or {}).get('sz')} y {((got or [{}])[0] or {}).get('y')}" if got else ""
            day = time.strftime("%F")
            if EYES["day"] != day: EYES.update(day=day, yes=0, no=0, unk=0)
            k = "unk" if yes is None else ("yes" if yes else "no"); EYES[k] += 1
            EYES["seen"][n] = (yes, best, hits)
            while len(EYES["seen"]) > 200: EYES["seen"].popitem(last=False)
            what = ("couldn't tell (" + (cam_eyes.ST.get("err") or "eyes not up") + ")" if yes is None else
                    f"a person ({hits}/{len(fr)} frames, best {best})" if yes else f"no person (best {best} in {len(fr)} frames)")
            cam_log(f"person check {n} ({cam or '?'}): {what} · today: {EYES['yes']} with a person, {EYES['no']} without{look_at}")
            clip_faces(n, fp, t0, t1, fr)
        except Exception as e: cam_log(f"person check {n}: {e}")

# Dec 22 «فريده phone لما تشوف حد فالكاميرا تتعرف علي شخصيته… تشارك فريده تابلت فقائمه الاشخاص»: the faces in an event
# are read with Farida's own models (YuNet + SFace out of her APK, `cam_eyes.face_models_from_apk`) and matched to HER
# people list (`/data/farida_people.json`, one list). Only the people's ids go into the clip's own json («who», plus
# «strangers»: faces no one matched); the name is looked up when shown, so a rename follows. Logs: counts only.
FACES_SEEN = {"t": 0.0, "v": {}}   # face clip -> (t0, t1, [ids], strangers), from the clips' jsons (read again every 10 min)

def clip_faces(n, fp, t0, t1, fr):
    ff = cam_eyes.look_faces(fr)
    if ff is None: return
    ids, strangers = cam_eyes.who(ff, album_faces.with_album(_farida_people()))   # + the album's faces of the people he named there
    nf = sum(len(x or []) for x in ff)
    try:
        jp = fp[:-4] + ".json"; m = json.load(open(jp))
        if isinstance(m, dict) and (m.get("who") != ids or m.get("strangers") != strangers):
            m.update(who=ids, strangers=strangers)
            with open(jp + ".tmp", "w") as fh: json.dump(m, fh)
            os.replace(jp + ".tmp", jp)
    except (OSError, ValueError): pass
    FACES_SEEN["v"][n] = (t0, t1, ids, strangers)
    cam_log(f"faces in {n}: {nf} seen, {len(ids)} known, {strangers} not known")   # never a name in a log

def _who_map():
    if time.time() - FACES_SEEN["t"] > 600:
        v = {}
        for jp in glob.glob(os.path.join(CLIPS, "face_*.json")):
            try:
                m = json.load(open(jp))
                if "who" in m: v[os.path.basename(jp)[:-5] + ".mp4"] = (float(m.get("start") or 0), float(m.get("end") or 0), list(m.get("who") or []), int(m.get("strangers") or 0))
            except (OSError, ValueError, TypeError): pass
        v.update(FACES_SEEN["v"]); FACES_SEEN.update(t=time.time(), v=v)
    return FACES_SEEN["v"]

def clip_who(t, end):
    """(names, strangers) of the people seen in the events within t..end (a split screen or one clip)."""
    names = {str(p.get("id")): str(p.get("name") or "") for p in _farida_people() if isinstance(p, dict)}
    ids, k = [], 0
    for a, b, w, s in _who_map().values():
        if a < end and t < b:
            for i in w:
                if i not in ids: ids.append(i)
            k = max(k, s)
    return [names[i] for i in ids if names.get(i)], k

def person_moment(fp, frm, till, n=20):
    """The second of a clip (between frm and till) where the person shows best: the eyes look at n frames over it and
    the one with the surest person wins (Dec 22 her «الكاميرا شافت حد» showed the empty door: the still was taken a
    second after the start mark, before anyone came in). None when the eyes don't answer or see no one (the still
    stays where it was)."""
    if not cam_eyes.ST.get("ok"): return None   # the eyes down: no ffmpeg for nothing
    span = max(2.0, float(till) - float(frm))
    fr = cam_eyes.frames(fp, span, n=n, ss=frm)
    got = cam_eyes.look(fr)
    if not got: return None
    sc = [float(x.get("p") or 0) if isinstance(x, dict) else 0.0 for x in got]
    i = max(range(len(sc)), key=sc.__getitem__)
    if sc[i] < 0.3: return None
    return round(float(frm) + (i + 0.5) * span / len(sc), 2)   # (ffmpeg's fps filter takes each frame mid-slot)

def eyes_loop():
    """Keeps the eyes up; while they don't answer, says why once an hour (its docker lines), so a silent install / crash
    never hides (Dec 22: «running, not answering yet» said nothing at all)."""
    time.sleep(120); said = 0.0
    while True:
        try:
            if os.path.exists(FARIDA_APK):   # her face models, out of her APK (written only when they differ)
                r = cam_eyes.face_models_from_apk(FARIDA_APK)
                if r != "ok" and r != FACES_SEEN.get("apk_err"): FACES_SEEN["apk_err"] = r; diag(f"camera eyes: her face models: {r}")
            up = cam_eyes.ensure(diag)
            if up and not said: diag(f"camera eyes: up (eyes.py {cam_eyes.ST.get('ver') or '?'}, this one {cam_eyes.VER})")   # once per start
            if up: said = time.time() + 10 ** 9   # (said once; a later fall says again)
            elif said > time.time(): said = 0.0
            elif cam_eyes.ST.get("down") and time.time() - cam_eyes.ST["down"] > 15 * 60 and time.time() - said > 3600:
                said = time.time()
                r = subprocess.run(["ssh", "-o", "BatchMode=yes", "nas", "export PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin:"
                                    "/var/packages/Docker/target/usr/bin; docker ps -a --filter name=cam-eyes --format '{{.Status}}'; docker logs --tail 6 cam-eyes 2>&1"],
                                   capture_output=True, text=True, errors="replace", timeout=60)
                diag(f"camera eyes: not answering for {(time.time() - cam_eyes.ST['down']) / 60:.0f} min ({cam_eyes.ST.get('err') or '?'}): "
                     + " | ".join((r.stdout + r.stderr).strip().splitlines()[-7:])[:350])
        except Exception as e: diag(f"camera eyes: {e}")
        time.sleep(300)

# ---- Dec 22 «ابدأ بصور الألبوم»: Farida learns faces from his album (album_faces.py: night work, groups he names) ----
def _album_raw(path):
    r = subprocess.run(["ssh", "-o", "BatchMode=yes", "nas", "cat -- " + shlex.quote(path)], capture_output=True, timeout=60)
    b = r.stdout
    return b if b and 64 < len(b) <= 64 * 1024 * 1024 else None

def _album_read(path):
    """one photo of the album at 1280 px (its longer side), into RAM only (the original is read, never written)"""
    raw = _album_raw(path)
    if not raw: return None
    L = album_faces.LONG
    r = subprocess.run(["nice", "-n", "15", "ffmpeg", "-v", "error", "-i", "pipe:0", "-vf",
                        f"scale=w='min({L},iw)':h='min({L},ih)':force_original_aspect_ratio=decrease", "-frames:v", "1",
                        "-q:v", "4", "-f", "image2pipe", "-c:v", "mjpeg", "-"], input=raw, capture_output=True, timeout=60)
    return r.stdout if r.returncode == 0 and r.stdout[:3] == b"\xff\xd8\xff" else None

def _album_crop(path, box):
    """a 96 px picture of one face (its box at 1280 px, half again around it) for his phone: base64 JPEG or "" """
    raw = _album_raw(path)
    if not raw: return ""
    L = album_faces.LONG; x, y, w, h = [int(v) for v in box]
    if w <= 0 or h <= 0: return ""
    side = int(max(w, h) * 1.5); cx, cy = x + w // 2, y + h // 2
    vf = (f"scale=w='min({L},iw)':h='min({L},ih)':force_original_aspect_ratio=decrease,"
          f"crop='min({side},iw)':'min({side},ih)':'max(0,min(iw-{side},{cx - side // 2}))':'max(0,min(ih-{side},{cy - side // 2}))',scale=96:96")
    r = subprocess.run(["nice", "-n", "15", "ffmpeg", "-v", "error", "-i", "pipe:0", "-vf", vf, "-frames:v", "1", "-q:v", "5",
                        "-f", "image2pipe", "-c:v", "mjpeg", "-"], input=raw, capture_output=True, timeout=60)
    b = base64.b64encode(r.stdout).decode() if r.returncode == 0 and r.stdout[:3] == b"\xff\xd8\xff" else ""
    return b if 0 < len(b) <= FARIDA_ICON_MAX else ""

def _album_photos():
    with _photos_lock: by = dict(_photos.get("by_id") or {})
    return {k: v for k, v in by.items() if k not in _photos_bad}

def album_once(limit=None, until=None):
    """the album's new photos looked at, then the groups and their pictures again"""
    ph = _album_photos()
    if not ph or not cam_eyes.ST.get("ok"): return 0
    n = album_faces.run(ph, _album_read, until or time.time() + 6 * 3600, log=cam_log, limit=limit)
    if n or not album_faces.S["groups"]:
        if album_faces.regroup(_farida_people(), log=cam_log) is not None:
            album_faces.icons(ph, _album_crop, log=cam_log)
    return n

def album_loop():
    """at night (01:00..06:00) the album's new photos; the very first time a first batch at once (his phone shows
    something the same day)"""
    time.sleep(600)
    first = True
    try:   # once per start: where it stands (a restart loses the night's lines)
        album_faces._load(); S = album_faces.S
        diag(f"album faces: {sum(1 for v in S['done'].values() if v >= 0)} of {len(_album_photos())} photos done, {len(S['faces'])} faces, "
             f"{len(S['groups'])} people ({sum(1 for g in S['groups'] if g.get('id'))} named, {len(S['icons'])} with a picture)"
             + (f", last run {time.strftime('%d/%m %H:%M', time.localtime(S['ran']))}: {S.get('last') or '?'}" if S.get("ran") else ""))
    except Exception as e: diag(f"album faces: {type(e).__name__}: {str(e)[:120]}")
    while True:
        try:
            album_faces._load()
            if album_faces.S["on"]:
                if first and not album_faces.S["done"] and cam_eyes.ST.get("ok") and _album_photos():
                    first = False; album_once(limit=album_faces.FIRST)
                elif album_faces.in_night():
                    t = time.localtime(); end = time.mktime((t.tm_year, t.tm_mon, t.tm_mday, album_faces.NIGHT[1], 0, 0, 0, 0, -1))
                    album_once(until=end)
        except Exception as e: diag(f"album faces: {type(e).__name__}: {str(e)[:160]}")
        time.sleep(600)

def _album_person(name):
    """a person for a name he typed on an album group: the one Farida knows by that name, else a new one with no face
    yet (`ph`: made on his phone, kept until the tablet's backup carries them, as her «ضيف شخص»). → id"""
    nm = re.sub(r"[\x00-\x1f<>\"]", "", str(name or "")).strip()[:40]
    if not nm: raise ValueError("اكتب اسمه الأول")
    with _farida_lock:
        lst = _farida_people(); now = int(time.time())
        p = next((x for x in lst if not x.get("unk") and _kids_norm(x.get("name")) == _kids_norm(nm)), None)
        if p: return p["id"]
        p = {"id": "ph" + uuid.uuid4().hex[:12], "name": nm, "role": "guest", "emb": [], "lk": [], "seen_at": 0, "met_at": now,
             "notes": [], "who": "", "how": "", "info_at": now, "name_at": now, "ph": 1}
        lst.append(p); _farida_people_save(lst)
    diag("album faces: a new person named from an album group")
    return p["id"]

def album_op(op, req):
    """his phone's «وشوش من الألبوم»: → (the page, the result's words)"""
    res = ""
    if op == "album_name":
        pid = str(req.get("id") or "")
        if pid and not any(p.get("id") == pid for p in _farida_people()): raise ValueError("مش لاقياه في القايمة: حدّث القايمة وجرّب تاني")
        if not pid and req.get("name"): pid = _album_person(req.get("name"))
        album_faces.name(str(req.get("k") or ""), pid); res = "✓ الكاميرات هتعرفه" if pid else "✓ شلت الاسم"
        diag("album faces: he " + ("named a group" if pid else "took a group's name away"))
    elif op == "album_hide":
        on = bool(req.get("on", True)); album_faces.hide(str(req.get("k") or ""), on); res = "✓ مش هيظهر تاني" if on else "✓ رجع"
    elif op == "album_on":
        on = bool(req.get("on")); album_faces.set_on(on); res = "✓ التعلم من الألبوم شغال" if on else "✓ وقفت التعلم من الألبوم"
        diag(f"album faces: turned {'on' if on else 'off'} from his phone")
    return album_faces.view(_farida_people(), len(_album_photos())), res

def watch_faces():
    """Every 10 s: new face (and person) clips → the TV, waking it up first if it is off (the owner asked for that)."""
    threading.Thread(target=serve_clips, daemon=True).start()
    threading.Thread(target=serve_clips, args=(True,), daemon=True).start()
    asked, rnd, mixr = False, None, None
    while True:
        try:
            if os.path.exists(CAM_FILE) and not os.path.exists(FACE_SCRIPT) and not asked:
                asked = True; face_setup()
            if os.path.exists(FACE_SCRIPT) and not os.path.exists(PERSON_DONE):
                person_setup()
            elif os.path.exists(FACE_SCRIPT) and not os.path.exists(MOSAIC_DONE):
                meta_setup()
            elif os.path.exists(FACE_SCRIPT) and not _window_set():
                preroll_setup()
            elif os.path.exists(CAM_FILE) and not os.path.exists(LIVE_DONE):
                live_setup()
            elif os.path.exists(CAM_FILE) and not os.path.exists(LABELS_DONE):
                labels_setup()
            elif os.path.exists(FACE_SCRIPT) and not os.path.exists(RANGE_DONE):
                range_setup()
            elif os.path.exists(FACE_SCRIPT) and not os.path.exists(HOLISTIC_TEST):
                holistic_test()
            elif os.path.exists(CAM_FILE) and os.path.exists(LIVE_DONE) and not os.path.exists(DIRECT_DONE):
                direct_relay_setup()
            elif os.path.exists(FACE_SCRIPT) and not os.path.exists(MOTION_DONE) and _ring_ok() and all(len(_ring_segs(c)) > 20 for c in RING["p"]) and RING["p"]:
                motion_setup()
            elif not os.path.exists(HOSTS_FILE + ".done"):
                hosts_setup()
            if os.path.exists(FACE_SCRIPT):   # the clips are always kept for «الكليبات» in the app; the TV only when he wants them there
                out = subprocess.run(["sh", FACE_SCRIPT], capture_output=True, text=True, timeout=30).stdout
                names = _drop_off_clips([n.strip() for n in out.splitlines() if n.strip() and "/" not in n.strip()])
                for n in names:   # the 30 s before the event from memory (the recording may start with the motion)
                    try: memory_clip(n)
                    except Exception as e: cam_log(f"camera memory: {n}: {e}")
                if names and not os.path.exists(FEV_OFF):   # build 22: her screen (a still away, the clip at home), whatever the TV / do-not-disturb do; its own thread, this loop never waits
                    try: threading.Thread(target=farida_ev_batch, args=(list(names),), daemon=True).start()
                    except Exception as e:   # (no thread to be had: her events miss this batch, never the TV's round below)
                        try:
                            with _fev["lock"]: _fev["err"] += 1
                            _fev_fail(f"no thread for {len(names)} new clips: {type(e).__name__}")
                        except Exception: pass
                if names:
                    try: threading.Thread(target=person_check, args=(list(names),), daemon=True).start()
                    except Exception as e: cam_log(f"person check: no thread: {e}")
                face_on_guard()
                quiet = names and os.path.exists(FACE_ON_FILE) and dnd_now() == "all"
                if quiet: cam_log(f"{len(names)} new clips: not on the TV (do not disturb), kept for «الكليبات»")
                if names and (not os.path.exists(FACE_ON_FILE) or quiet):   # not on the TV, but the event is still made one split screen (he agreed: every camera, one clock)
                    if not quiet: cam_log(f"{len(names)} new clips kept (not on the TV: he turned that off)")
                    with clip_lock: mix_q.extend(n for n in names if n not in mix_q)
                    clip_seen[0] = time.time()
                    if not (mixr and mixr.is_alive()):
                        mixr = threading.Thread(target=mix_only_round, daemon=True); mixr.start()
                if names and os.path.exists(FACE_ON_FILE) and not quiet:
                    with clip_lock: clip_q.extend(n for n in names if n not in clip_q)
                    clip_seen[0] = time.time()
                    if not (rnd and rnd.is_alive()):
                        rnd = threading.Thread(target=clip_round, daemon=True); rnd.start()
                # clips older than a week go away (the app lists them by day)
                for f in os.listdir(CLIPS):
                    fp = os.path.join(CLIPS, f)
                    age = time.time() - os.path.getmtime(fp)
                    if (age > 7 * 86400 or f.startswith(("rng-", "mem-")) and age > 3600) and os.path.isfile(fp) and f != "play.html": os.remove(fp)   # rng- = one tile's cut, used once
        except Exception as e:
            print("faces:", e, flush=True)
        time.sleep(10)

def handle(prompt: str, resume: str = None, origin: str = None, cid: str = ""):
    result, sid = run_claude(prompt, resume)
    if origin == "farida":   # her own command (POST /farida/cmd): the answer goes to her (/farida/out), not a call to his phone,
        _farida_out_add("answer", _spoken(result), cid)
        if _farida_listens(): return
        diag(f"farida cmd {cid}: she isn't listening, the answer rings the phone")   # (her app closed meanwhile: not lost)
    report(result, sid or resume)

ALWAYS_FILE = "/data/always.json"

def always_settings(msg):
    try:
        req = json.loads(msg["command"])
        if req.get("op") == "set":
            keep = sorted({str(k) for k in req.get("list") or []})
            with open(ALWAYS_FILE, "w", encoding="utf-8") as f:
                json.dump(keep, f, ensure_ascii=False, indent=1)
            print("always: set", len(keep), "items from the phone", flush=True)
        try:
            with open(ALWAYS_FILE, encoding="utf-8") as f: cur = json.load(f)
        except (OSError, ValueError): cur = []
        ntfy.publish("st", {"id": msg["id"], "kind": "always", "list": sorted(cur)})
    except Exception as e:
        print("always settings:", e, flush=True)

# ---- SmartThings tags: the phone forwards SmartThings (Find) notifications, the speaker says the tag and what happened ----
# SmartThings does not share tag movement with other apps, so the phone (notification access) is the only source.
TAGS_FILE = "/data/tags.json"          # {"tags": [...], "say_as": {"<tag>": "<name to say>"}, "actions": [["<words in the notice>", "<what to say>"], ...]}
TAG_LOG = "/data/tags.log"
SAY_FILE = "/data/yasmina_say.json"    # how to make the speaker say an exact sentence (found once by Claude, kept on the NAS)
# what a notice says → a category the owner can turn on/off per tag in the app («الأجهزة»), and what the speaker says
TAG_CATS = [   # (key, label in the app, words in the notice, what to say)
    ("movement", "حركة", ["movement", "moved", "حركة"], "بتتحرك"),
    ("left", "اتسابت / بعدت", ["left behind", "separated", "away from", "اتساب"], "اتسابت ورا"),
    ("found", "اتلاقت", ["found", "located"], "اتلاقت"),
    ("button", "دوسة الزرار", ["button", "pressed", "زرار"], "حد داس على زرارها"),
    ("battery", "البطارية", ["battery", "بطارية"], "بطاريتها قربت تخلص"),
    ("place", "وصلت / مشيت", ["arrived", "left "], None),
]
SAY_PLACE = {"arrived": "وصلت", "left ": "مشيت"}
tag_last = {}

def _tags_load():
    try:
        with open(TAGS_FILE, encoding="utf-8") as f: return json.load(f)
    except (OSError, ValueError): return {}

def _tags_save(c):
    tmp = TAGS_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f: json.dump(c, f, ensure_ascii=False, indent=1)
    os.replace(tmp, TAGS_FILE)

def tag_parse(notice):
    """→ (tag name, category, what to say after the name) or None. Learns tag names it has not seen yet."""
    c = _tags_load(); tags = c.get("tags") or []
    name = next((t for t in sorted(tags, key=len, reverse=True) if t and t in notice), None)
    if not name:
        m = re.search(r"(?:\bby|\bfrom|بواسطة)\s+([^|.,!؟]+?)\s*(?:[|.!؟]|$)", notice, re.I)
        name = m and m.group(1).strip()
        if name and len(name) <= 40:
            c["tags"] = tags + [name]; _tags_save(c)   # a new tag shows up in the app by itself
    if not name:
        return None
    low = notice.lower()
    for words, say in c.get("actions") or []:   # the owner's own wording comes first
        if words.lower() in low: return name, "custom", say
    for key, _, words, say in TAG_CATS:
        w = next((w for w in words if w in low), None)
        if w: return name, key, say or SAY_PLACE.get(w, "")
    return name, "other", re.sub(r"SmartThings( Find)?|\|", " ", notice.replace(name, "")).strip(" :-")

def tag_phrase(notice):
    p = tag_parse(notice)
    if not p: return None
    name, _, act = p
    return f"{(_tags_load().get('say_as') or {}).get(name, name)} {act}".strip()   # e.g. a tag said as the person who carries it

def tag_allowed(name, cat):
    c = _tags_load()
    if c.get("speaker") is False: return False
    off = (c.get("off") or {}).get(name) or []
    return "*" not in off and cat not in off

def _fill(v, text):
    if isinstance(v, str): return v.replace("{text}", text)
    if isinstance(v, dict): return {k: _fill(x, text) for k, x in v.items()}
    if isinstance(v, list): return [_fill(x, text) for x in v]
    return v

def yasmina_say(text):
    try:
        with open(SAY_FILE, encoding="utf-8") as f: r = json.load(f)
        body = r.get("json")
        req = urllib.request.Request(_fill(r["url"], text), method=r.get("method", "POST"),
                                     data=json.dumps(_fill(body, text)).encode() if body is not None else None,
                                     headers=dict(_fill(r.get("headers") or {}, text), **({"Content-Type": "application/json"} if body is not None else {})))
        with urllib.request.urlopen(req, timeout=20) as resp:
            if resp.status < 300: return "direct"
    except Exception as e:
        print("yasmina direct:", e, flush=True)
    # first time (or the recipe broke): Claude says it, and writes down the direct way for next time
    out, _ = run_claude(
        f"قول لياسمينا الجملة دي بالظبط، من غير أي كلمة زيادة: «{text}». "
        f"بعد ما تنطقها، اكتب في {SAY_FILE} الطلب المباشر اللي بيخلي ياسمينا تنطق جملة بالظبط زي ما هي، "
        'بالشكل ده: {"method": "POST", "url": "http://127.0.0.1:...", "headers": {...}, "json": {...}} '
        "وحط {text} مكان الجملة، واتأكد إنه شغال بطلب واحد. الملف فيه المفتاح: ماتكتبوش في ردك. ردك كلمة واحدة: تمام.")
    return "claude: " + out[:80]

HEARD_FILE = "/data/yasmina_heard.json"   # {"cmd": "<shell: prints what people said to Yasmina lately, one per line>"}
HEARD_DONE = "/data/yasmina_heard.setup"
FOR_DAD = re.compile(r"(قول|قولي|قوليله|بلّغ|بلغ|كلّم|كلم|اتصل(?:ي)? ب|ابعت(?:ي)?)\s*(?:لـ?|على|ل)?\s*(بابا|بابي|dad|daddy)", re.I)

def heard_setup():
    out, sid = run_claude(
        "مهمة طلبها صاحب البيت: لما الأطفال يقولوا لياسمينا «قولي لبابا …» عايز رسالتهم توصله مكالمة على الموبايل. "
        "الـ agent هيعمل كده لوحده، بس محتاج يعرف إيه اللي الناس بتقوله لياسمينا. "
        "اكتشف من yasmina-bridge وyasmina-mcp (الـ API، اللوجز بتاعة الـ containers، أو أي حتة تانية) إزاي تقرا الكلام اللي اتقال لياسمينا مؤخراً (اللي هي سمعته، مش ردودها). "
        f"اكتب في {HEARD_FILE} أمر shell بالشكل ده: " + '{"cmd": "..."} ' +
        "الأمر يتشغّل من الحاوية دي (ممكن ssh nas '...') ويطبع الجمل اللي اتقالت في آخر ٥ دقايق، كل جملة في سطر ومعاها وقتها في أول السطر (عشان نفس الجملة ماتتعدّش مرتين)، "
        "ويخلص في أقل من 5 ثواني. لو فيه مفتاح خليه في الملف بس وماتقولوش. "
        "جرّبه: لو فيه كلام قديم اتقال لياسمينا لازم يطلعه. لو مفيش أي طريقة نعرف بيها اللي اتقال، ماتكتبش الملف، وقول ده بوضوح ولو فيه حل بديل قوله. "
        "في الآخر قول في جملتين اشتغل ولا لأ.", mode="command")
    open(HEARD_DONE, "w").write(time.strftime("%F %T"))
    report(out, sid, "ياسمينا")

def watch_heard():
    """Every 10 s: what the kids told Yasmina. «قولي لبابا …» → a call to the owner with the message."""
    time.sleep(150)
    if not os.path.exists(HEARD_DONE) and not os.path.exists(HEARD_FILE):
        heard_setup()
    seen, first = set(), True
    while True:
        try:
            with open(HEARD_FILE, encoding="utf-8") as f: cmd = json.load(f)["cmd"]
            lines = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=20).stdout.splitlines()
            for ln in lines:
                ln = ln.strip()
                if not ln or ln in seen: continue
                seen.add(ln)
                if first: continue   # what was said before we started isn't news
                if FOR_DAD.search(ln):
                    msg = re.sub(r"^\S*\d\S*\s+(\S*\d\S*\s+)?", "", ln)   # the time at the start of the line
                    print("for dad:", msg[:120], flush=True)
                    yasmina_say("حاضر، هقول لبابا دلوقتي")
                    ntfy.publish("q", {"id": "h-kid-" + uuid.uuid4().hex[:12], "title": "ياسمينا", "topic": "report", **WHO,
                        "question": f"الأولاد قالوا لياسمينا رسالة ليك: «{msg[:300]}». قولها زي ما قالوها بالظبط.", "options": []})
            first = False
            if len(seen) > 2000: seen = set(lines)
        except (OSError, ValueError, KeyError):
            time.sleep(50)
        except Exception as e:
            print("watch_heard:", e, flush=True)
        time.sleep(10)

def on_tag(notice):
    with open(TAG_LOG, "a", encoding="utf-8") as f:
        f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + notice.replace("\n", " ") + "\n")
    p = tag_parse(notice)
    if not p:
        print("tag notice without a tag:", notice[:120], flush=True); return
    if not tag_allowed(p[0], p[1]):
        with open(TAG_LOG, "a", encoding="utf-8") as f: f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + f"  -> quiet ({p[0]}: {p[1]} is off)\n")
        return
    phrase = tag_phrase(notice)
    now = time.time()
    if now - tag_last.get(phrase, 0) < 120:   # same thing again within 2 minutes: once is enough
        return
    tag_last[phrase] = now
    how = yasmina_say(phrase)
    with open(TAG_LOG, "a", encoding="utf-8") as f:
        f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + f"  -> said «{phrase}» ({how})\n")

# ---- Yasmina's state, stop and volume for «الأجهزة» (smart tile: a tap stops what she plays) ----
YAS_CTL = "/data/yasmina_ctl.json"   # {"status": req, "stop": req, "volume": req with {text} where the level 0..1 goes}; found once by Claude
_yas = {"setup": False, "v": None, "t": 0.0}

def _yas_req(kind, level=None):
    with open(YAS_CTL, encoding="utf-8") as f: r = json.load(f)[kind]
    t = "" if level is None else str(level)
    body = _fill(r.get("json"), t) if r.get("json") is not None else None
    def num(v):   # "{text}" alone stood for the level: send it as a number
        if isinstance(v, dict): return {k: num(x) for k, x in v.items()}
        return float(v) if t and v == t else v
    if body is not None: body = num(body)
    req = urllib.request.Request(_fill(r["url"], t), method=r.get("method", "POST" if body is not None else "GET"),
                                 data=json.dumps(body).encode() if body is not None else None,
                                 headers=dict(_fill(r.get("headers") or {}, t), **({"Content-Type": "application/json"} if body is not None else {})))
    with urllib.request.urlopen(req, timeout=4) as resp: return json.loads(resp.read() or b"{}")

def yas_setup():
    out, _ = run_claude(
        "مهمة واحدة: صفحة «الأجهزة» في الموبايل محتاجة تعرف ياسمينا بتشغّل إيه دلوقتي، وتقدر توقفها وتغيّر صوتها. "
        f"اتفرّج على {SAY_FILE} (فيه طريقة النطق المباشرة) وعلى yasmina-bridge / yasmina-mcp (الكود أو الـ API بتاعهم) "
        "واعرف الطلبات المباشرة للحاجات دي: الحالة (بترجع playing وtitle وvolume)، الوقف (stop)، والصوت (من 0 لـ 1)، "
        "وأمر صوتي كأنه اتقال لها (command، زي «وقفي») مكان النص {text}. "
        f"اكتبهم في {YAS_CTL} بالشكل ده: " + '{"status": {"method": "GET", "url": "...", "headers": {...}}, "stop": {...}, "volume": {"method": "POST", "url": "...", "headers": {...}, "json": {"level": "{text}"}}, "command": {"method": "POST", "url": "...", "headers": {...}, "json": {"command": "{text}"}}} '
        "(حط {text} مكان رقم الصوت). جرّب الحالة بس؛ ماتوقفش ياسمينا وماتغيّرش صوتها دلوقتي (ممكن تكون مشغّلة قرآن). "
        "الملف فيه المفتاح: ماتكتبوش في ردك. ردك كلمة واحدة: تمام.", mode="command")
    print("yasmina ctl setup:", out[:120], flush=True)

def yas_command(text):
    """A spoken command to Yasmina («وقفي»): she hears it as if someone said it."""
    try:
        _yas_req("command", text); return f"ياسمينا سمعت «{text}»"
    except KeyError:   # the recipe was written before commands: add it once (in the background), stop her meanwhile
        if not _yas["setup"]:
            _yas["setup"] = True; threading.Thread(target=yas_setup, daemon=True).start()
        if text.startswith("وقف"):
            try: _yas_req("stop"); return "ياسمينا سكتت"
            except Exception: pass
        return "لسه بجهّز الأوامر لياسمينا، جرّب كمان شوية"
    except Exception as e:
        return f"ياسمينا مارَدّتش ({str(e)[:60]})"

KAHF_AT = os.environ.get("KAHF_AT", "09:00")   # every Friday, Cairo time

def weekly_kahf():
    """The owner (Dec 11, in a call): Yasmina should play Surat Al-Kahf every Friday morning, and this Friday she
    didn't. Every Friday at KAHF_AT the NAS asks her itself, checks she really plays it (once more if not), and
    rings him only if she still doesn't."""
    mark = "/data/kahf.last"
    while True:
        try:
            today = time.strftime("%Y-%m-%d")
            try: last = open(mark).read().strip()
            except OSError: last = ""; open(mark, "w").write(today)   # first start (Dec 11): Claude already played it today
            if last and time.localtime().tm_wday == 4 and time.strftime("%H:%M") >= KAHF_AT and last != today and time.localtime().tm_hour < 13:
                ok, said = False, ""
                for _ in range(2):
                    said = yas_command("شغلي سورة الكهف"); time.sleep(25)
                    try: r = _yas_req("status"); r = r.get("summary") or r
                    except Exception as e: r = {"err": str(e)[:80]}
                    if r.get("playing") and re.search(r"kahf|كهف", f"{r.get('title')} {r.get('subtitle')}", re.I): ok = True; break
                open(mark, "w").write(today)
                diag(f"kahf friday: {'playing' if ok else 'NOT playing'} ({said}; {r})")
                if not ok: report("طلبت من ياسمينا تشغّل سورة الكهف زي كل جمعة ومشغلتهاش. شوفها لو سمحت.", None, "ياسمينا")
        except Exception as e:
            print("kahf:", e, flush=True)
        time.sleep(60)

def yas_state():
    """{"playing": bool, "title": str, "volume": 0..1} or None, without making the page wait."""
    if not os.path.exists(YAS_CTL):
        if not _yas["setup"]:
            _yas["setup"] = True; threading.Thread(target=yas_setup, daemon=True).start()
        return None
    def check():
        try:
            r = _yas_req("status"); r = r.get("summary") or r
            _yas.update(v={"playing": bool(r.get("playing")), "title": (r.get("title") or r.get("subtitle") or "")[:60],
                           "volume": r.get("volume")}, t=time.time())
        except Exception as e:
            print("yasmina status:", e, flush=True)
            if time.time() - _yas["t"] > 120: _yas["v"] = None
    th = threading.Thread(target=check, daemon=True); th.start(); th.join(2)
    return _yas["v"]

# ---- «الأجهزة» in the app: one place to see and set tags, cameras, TV and speaker ----
cam_state = {}   # camera name -> (on the network, NAS gets its video, when checked)

def _tag_last_seen():
    seen = {}
    try:
        for l in open(TAG_LOG, encoding="utf-8").read().splitlines()[-400:]:
            if " -> " in l: continue
            p = tag_parse(l[20:]) if len(l) > 20 else None
            if p: seen[p[0]] = (l[:16], p[1])
    except OSError: pass
    return seen

REPO = "AhmedTarekHasanSaber/claude-call"
DEPLOYED = "/data/deployed_sha"

UPDATE_LOG = "/data/update.log"
update_err = {}   # sha → why it was not deployed (shown in «الأجهزة»)

def _ulog(line):
    with open(UPDATE_LOG, "a") as f: f.write(f"{time.strftime('%F %T')} {line}\n")

def _latest_sha():
    req = urllib.request.Request(f"https://api.github.com/repos/{REPO}/commits?path=home-agent&per_page=1",
                                 headers={"Accept": "application/vnd.github+json", "User-Agent": "claude-home-agent"})
    sha = json.loads(urllib.request.urlopen(req, timeout=30).read().decode())[0]["sha"]
    return sha if re.fullmatch(r"[0-9a-f]{40}", sha) else ""

# Dec 16 he asked why the NAS pulls so much from «Microsoft» (394 MB that morning, 1.2 GB the day before): each update
# took GitHub's tarball of the WHOLE repo (58 MB: the phone and TV APKs are in dist/) twice, once here to check it and
# once on the NAS to deploy it, ~116 MB per home-agent commit, on GitHub's Azure addresses. Now only home-agent's own
# files (~1 MB), and only the ones that changed: each is kept by its git hash in /data/agent_src (any version that had
# it reuses it), the version is put together in /data/agent_stage, checked there, and the NAS copies it from there.
SRC_CACHE, SRC_STAGE = "/data/agent_src", "/data/agent_stage"

def _git_blob(data):
    import hashlib
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()

def _stage(sha):
    """home-agent's top-level files at sha in SRC_STAGE (folders like tests/ and workspace/ are not part of the image).
    -> (number of files, bytes downloaded) or raises."""
    import shutil
    req = urllib.request.Request(f"https://api.github.com/repos/{REPO}/contents/home-agent?ref={sha}",
                                 headers={"Accept": "application/vnd.github+json", "User-Agent": "claude-home-agent"})
    files = [e for e in json.loads(urllib.request.urlopen(req, timeout=30).read().decode())
             if e.get("type") == "file" and re.fullmatch(r"[\w.-]+", e.get("name", "")) and re.fullmatch(r"[0-9a-f]{40}", e.get("sha", ""))]
    if not any(e["name"] == "agent.py" for e in files): raise ValueError("مفيش agent.py في النسخة")
    os.makedirs(SRC_CACHE, exist_ok=True)
    got = 0
    for e in files:
        c = os.path.join(SRC_CACHE, e["sha"])
        if os.path.exists(c):
            with open(c, "rb") as f:
                if _git_blob(f.read()) == e["sha"]: continue
        data = urllib.request.urlopen(f"https://raw.githubusercontent.com/{REPO}/{sha}/home-agent/{e['name']}", timeout=60).read()
        if _git_blob(data) != e["sha"]: raise ValueError(f"{e['name']}: what came isn't the file in the version")
        with open(c + ".tmp", "wb") as f: f.write(data)
        os.replace(c + ".tmp", c); got += len(data)
    shutil.rmtree(SRC_STAGE, ignore_errors=True); os.makedirs(SRC_STAGE)
    for e in files:
        shutil.copyfile(os.path.join(SRC_CACHE, e["sha"]), os.path.join(SRC_STAGE, e["name"]))
        os.chmod(os.path.join(SRC_STAGE, e["name"]), 0o644)
    os.chmod(SRC_STAGE, 0o755)
    keep = {e["sha"] for e in files}   # the cache keeps this version's files and what came in the last 2 weeks
    for f in os.listdir(SRC_CACHE):
        fp = os.path.join(SRC_CACHE, f)
        if f not in keep and time.time() - os.path.getmtime(fp) > 14 * 86400: os.remove(fp)
    return len(files), got

def _verify(sha):
    """Put the new version together here first (`_stage`) and make sure every .py compiles with this container's Python
    (the one it will run on). A broken version is never deployed: that is what left the agent restarting once."""
    import tempfile, py_compile, shutil
    try: n, got = _stage(sha)
    except Exception as e: return f"مقدرتش أجيب النسخة: {str(e)[:150]}"
    _ulog(f"{sha[:7]}: {n} files, {got / 1e3:.0f} KB downloaded")
    diag(f"update {sha[:7]}: {n} files, {got / 1e3:.0f} KB downloaded (only what changed)")
    root = SRC_STAGE
    with tempfile.TemporaryDirectory() as t:
        for f in os.listdir(root):
            if f.endswith(".py"):
                try: py_compile.compile(os.path.join(root, f), cfile=os.path.join(t, f + "c"), doraise=True)
                except py_compile.PyCompileError as e: return f"{f}: {str(e)[-200:]}"
        # compiling is not enough (Dec 12: agent.py read a router/ folder at start; the image takes only *.py, so it
        # crashed on every start and the house was down all night): load it the way the image has it, *.py only
        img = os.path.join(t, "img"); os.makedirs(img)
        for f in os.listdir(root):
            if f.endswith(".py"): shutil.copy(os.path.join(root, f), img)
        env = dict(os.environ, CLAUDE_CALL_CHANNEL="verify-only", CLAUDE_CALL_HOME_SECRET="verify-only")
        try:
            p = subprocess.run(["python3", "-c", "import agent"], cwd=img, env=env, capture_output=True, text=True, timeout=90)
            if p.returncode: return "agent.py doesn't start: " + (p.stderr or p.stdout)[-300:]
        except subprocess.TimeoutExpired: return "agent.py took too long to load"
    return ""

def _deploy(sha, old):
    """Runs detached on the NAS itself (restarting this container doesn't cut it). If the new agent doesn't stay up,
    the old version goes back by itself."""
    d = "/volume1/docker/claude-home"
    # workspace/ is left alone: the container owns the files in it, and tar failing on them stopped every update (seen)
    # the files come from data/agent_stage (put together and checked by `_verify`); what they replace goes to .prev/,
    # the way back (no second download of the old version)
    script = f"""export PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin:/var/packages/Docker/target/usr/bin
cd {d} || exit 1
rm -rf .prev && mkdir .prev && for f in data/agent_stage/* data/agent_stage/.[!.]* *.py *.sh; do b=${{f##*/}}; [ -f "$b" ] && cp -p "$b" .prev/; done
if ! {{ [ -f data/agent_stage/agent.py ] && cp -R data/agent_stage/. .; }}; then
  # the staged files couldn't be read: the old way once (the whole repo), so an update is never stuck
  echo "$(date '+%F %T') {sha[:7]}: staged files not usable, whole download" >> data/update.log
  curl -sfL https://codeload.github.com/{REPO}/tar.gz/{sha} | tar xz --strip-components=2 --exclude='*/home-agent/workspace' --exclude='*/home-agent/workspace/*' claude-call-{sha}/home-agent \
    || {{ echo "$(date '+%F %T') {sha[:7]}: download failed" >> data/update.log; cp -pR .prev/. .; exit 1; }}
fi
echo 'SHA = "{sha}"' > _version.py
docker compose up -d --build > /tmp/claude-home-build.log 2>&1 || {{ echo "$(date '+%F %T') {sha[:7]}: build failed: $(tail -c 300 /tmp/claude-home-build.log | tr '\n' ' ')" >> data/update.log; cp -pR .prev/. .; exit 1; }}
sleep 90
st=$(docker inspect -f '{{{{.State.Status}}}} {{{{.RestartCount}}}}' claude-home 2>/dev/null)
echo "after 90 s: $st"
case "$st" in "running 0") exit 0;; esac
""" + (f"""echo "not up: back to {old[:7]}"
cp -pR .prev/. . && echo 'SHA = "{old}"' > _version.py && docker compose up -d --build
echo "$(date '+%F %T') rolled back {sha[:7]} -> {old[:7]} ($st)" >> data/update.log
""" if old else "")
    p = subprocess.run(["ssh", "nas", "cat > /tmp/claude-home-update.sh"], input=script, capture_output=True, text=True, timeout=30)
    if p.returncode: return "مقدرتش أوصل للـ NAS: " + (p.stderr or "")[-120:]
    p = subprocess.run(["ssh", "nas", "nohup sh /tmp/claude-home-update.sh > /tmp/claude-home-update.log 2>&1 &"],
                       capture_output=True, text=True, timeout=60)
    if p.returncode: return "مقدرتش أوصل للـ NAS: " + (p.stderr or "")[-120:]
    with open(DEPLOYED, "w") as f: f.write(sha)
    _ulog(f"deploying {sha[:7]} (was {old[:7] or '-'})")
    return ""

try:   # the version this container was built from (written by the update script; empty for a hand-made build)
    from _version import SHA as RUNNING
except Exception:
    RUNNING = ""

def nas_update(auto=False, force=False):
    """The latest home-agent from GitHub, checked first, with an automatic way back. auto=True: the hourly check
    (the owner asked for updates to come by themselves); otherwise he tapped «حدّث الـ NAS». force: jobs ran back to
    back for 20 min, go anyway (Dec 13 this check refused it too, and the house stayed 2 h on the old version)."""
    if JOBS[0] and not force: return "فيه شغل شغال على الـ NAS دلوقتي، التحديث هيقطعه. جرّب بعد شوية."
    sha = _latest_sha()
    if not sha: return "مقدرتش أعرف آخر نسخة."
    cur = open(DEPLOYED).read().strip() if os.path.exists(DEPLOYED) else ""
    # an update that never came up (seen: deployed_sha said new, the old code kept running): try it again
    stale = sha == cur and RUNNING and RUNNING != cur and time.time() - os.path.getmtime(DEPLOYED) > 900
    if sha == cur and not stale: return "الـ NAS على آخر نسخة أصلاً (" + sha[:7] + ")."
    if auto and sha in update_err: return ""
    if auto and sha in _bad_shas(): return ""   # it was tried and didn't stay up: wait for the next version (a tap on «حدّث الـ NAS» tries it again)
    err = _verify(sha)
    if err:   # a broken version: its files go (he said Dec 16: download once, check, install if sound, else delete it)
        import shutil; shutil.rmtree(SRC_STAGE, ignore_errors=True)
        update_err[sha] = err; _ulog(f"not deploying {sha[:7]}: {err}")
        return f"النسخة الجديدة ({sha[:7]}) فيها غلطة، فمانزّلتهاش وفضلت على {cur[:7]}."
    err = _deploy(sha, RUNNING or cur)   # the way back is the code running now, not what deployed_sha says (a failed rollback left it wrong)
    return err or "بيتحدّث لـ " + sha[:7] + "، هيرجع في دقيقتين."

SLEEP_FILE = "/data/sleep.json"   # {"from": "HH:MM", "to": "HH:MM"}: his airplane-mode sleep hours, sent by the app

def _night_summary():
    """What happened last night, for the app's «وانت نايم» card: counts per kind. The night is his airplane-mode sleep
    hours (he asked Dec 13: the card comes when that schedule ends), else 23:00 -> 08:00. The last night that ended."""
    try: sl = json.load(open(SLEEP_FILE)); f, to = [int(x) for x in sl["from"].split(":")], [int(x) for x in sl["to"].split(":")]
    except (OSError, ValueError, KeyError, TypeError): f, to = [23, 0], [8, 0]
    lt = time.localtime(); t8 = time.mktime((lt.tm_year, lt.tm_mon, lt.tm_mday, to[0], to[1], 0, 0, 0, -1))
    if time.time() < t8: t8 -= 86400
    span = ((to[0] * 60 + to[1]) - (f[0] * 60 + f[1])) % 1440 or 540
    t0 = t8 - span * 60
    n = {}
    for e in _house_events(2):
        if t0 <= e["t"] <= t8: n[e["k"]] = n.get(e["k"], 0) + 1
    return {"from": t0, "to": t8, "n": n}

STARTED = time.time()
# ---- a watchdog on the NAS itself (he asked, Dec 12: «ليه ال nas مش بيرد مبتاخدش عليه action او عالاقل تحط فيه مفتاح
# safefail»; the agent went silent at 14:11 and nothing acted): a cron job on the NAS host restarts claude-home when
# /data/alive is over 10 minutes old (or the container isn't running), at most 3 times an hour, logs it and tells -diag.
# alive is touched every minute only while the heartbeat loop itself keeps going, so a hung agent stops it.
ALIVE = "/data/alive"
HB_LAST = [time.time()]
WATCHDOG_SH = r"""#!/bin/sh
# claude-home watchdog (from the agent, Dec 12): runs every 5 minutes from cron on the NAS itself, or as a loop
# ("watchdog.sh loop") when the NAS refuses the crontab (Dec 16: /var/spool/cron mkstemp: Permission denied).
if [ "$1" = loop ]; then while :; do sh "$0"; sleep 300; done; fi
export PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin:/var/packages/Docker/target/usr/bin
D=/volume1/docker/claude-home; L=$D/data/watchdog.log; S=/tmp/ccwd.restarts
cd $D || exit 0
pgrep -f claude-home-update.sh >/dev/null 2>&1 && exit 0   # an update is restarting it on purpose
now=$(date +%s)
st=$(docker inspect -f '{{.State.Status}}' claude-home 2>/dev/null)
a=$(stat -c %Y data/alive 2>/dev/null || echo 0); age=$((now - a))
[ "$st" = running ] && [ $age -lt 600 ] && exit 0
n=$(awk -v t=$((now - 3600)) '$1 > t' $S 2>/dev/null | wc -l)
[ "$n" -ge 3 ] && exit 0                                    # 3 in the last hour: stop, the alert is already out
echo $now >> $S
if [ "$st" = running ]; then why="stuck, silent ${age}s"; docker restart -t 20 claude-home >/dev/null 2>&1
else why="not running (${st:-gone})"; docker compose up -d >/dev/null 2>&1; fi
echo "$(date '+%F %T') restarted: $why" >> $L
C=$(grep '^CLAUDE_CALL_CHANNEL=' .env 2>/dev/null | cut -d= -f2- | tr -d '"')
[ -n "$C" ] && curl -s -m 15 -o /dev/null -d "{\"watchdog\": \"$why -> restarted\"}" "https://ntfy.sh/$C-diag"
exit 0
"""
WD_OK = [False]
def watchdog_setup():
    """Puts the watchdog on the NAS host and in its crontab (when it differs); -diag says whether it is in."""
    try:
        body = WATCHDOG_SH.encode()
        # in cron already = leave it; cron refused (UGOS, Dec 16) = a loop on the NAS host, started again at each
        # agent start (so after a NAS reboot too). The pattern is built from $N so this ssh's own command never matches.
        p = subprocess.run(["ssh", "nas", "F=/volume1/docker/claude-home/watchdog.sh; N=loop; cat > $F.n && mv $F.n $F || exit 1; "
                            "if crontab -l 2>/dev/null | grep -q ccwatchdog; then echo cron; "
                            "elif (crontab -l 2>/dev/null | grep -v ccwatchdog; echo '*/5 * * * * sh /volume1/docker/claude-home/watchdog.sh # ccwatchdog') | crontab - 2>/dev/null"
                            " && crontab -l 2>/dev/null | grep -q ccwatchdog; then echo cron; "
                            "else pgrep -f \"watchdog.sh $N\" >/dev/null || (S=$(command -v setsid); nohup $S sh $F $N >/dev/null 2>&1 </dev/null &); sleep 1; "
                            "pgrep -f \"watchdog.sh $N\" >/dev/null && echo loop || echo none; fi"], input=body, capture_output=True, timeout=60)
        out = (p.stdout + p.stderr).decode().strip()[-200:]
        how = out.splitlines()[-1] if out else ""
        WD_OK[0] = how in ("cron", "loop")
        diag("watchdog on the NAS: " + {"cron": "in cron", "loop": "running as a loop on the NAS (its crontab is refused)"}.get(how, "NOT installed: " + out))
    except Exception as e: diag(f"watchdog on the NAS: {e}")

def alive_loop():
    while True:
        try:
            if time.time() - HB_LAST[0] < 900: open(ALIVE, "w").write(str(int(time.time())))
        except OSError: pass
        time.sleep(60)

def heartbeat_loop():
    """Every 5 minutes a small «I'm alive» with the house at a glance on <channel>-hb (Dec 12: the agent was down all
    night and nothing showed it). The app reads the last one: its home screen shows the house now, and the NAS as
    not answering when the last one is over 12 minutes old."""
    hb_sent = [0.0, ""]
    while True:
        HB_LAST[0] = time.time()   # the loop runs (even with no internet): the NAS watchdog sees it through /data/alive
        try:
            u = _usage_view(); today = sum((e.get("today") or [0])[0] for e in u.get("devices", []))
            month = sum((e.get("month") or [0])[0] for e in u.get("devices", []))
            top = sorted(((e.get("today") or [0])[0], e["name"]) for e in u.get("devices", []))[-3:][::-1]
            cuts = _power_info().get("cuts") or []
            hb = {"t": time.time(), "agent": RUNNING[:7], "up": STARTED, "jobs": JOBS[0], "wd": WD_OK[0], "lan": _clips_url(), "ts": _ts_url(), "nb": ntfy.budget(),
                                "problems": [[p["key"], p.get("title", "")] for p in problems_list()][:8],
                                "today_mb": round(today), "month_mb": round(month), "month_from": u.get("from"), "quota_gb": u.get("quota_gb") or 0,
                                "top_today": [[n, round(mb)] for mb, n in top if mb >= 1],
                                "last_cut": cuts[0] if cuts else None, "last_event": (_house_events(2) or [None])[0], "night": _night_summary(),
                                "net_on": sum(1 for x in _net_view() if x["on"]), "netq": {k: v for k, v in _netq_info().items() if k not in ("cuts", "pings")},
                                "last_netcut": (_netq_info().get("cuts") or [None])[0], "ord": ui_order(),
                                "lines": [{"n": x["name"], "on": x["on"], "left": x["left_gb"], "gb": x["gb"] or ((x.get("anchor") or {}).get("left") or 0), "today": x["today_gb"], "gw": x.get("gw", ""), "day": x.get("day", 15)} for x in u.get("lines") or []]}
            # the phone on the Wi-Fi reads every one (/cc/out/hb); ntfy gets one each 15 min or when the problems change,
            # so the heartbeat takes ≤ 96 of ntfy's 250 a day (Dec 12 it took 288 and the NAS went quiet at 14:11)
            key = json.dumps(hb["problems"])
            if ntfy.phone_home(): ntfy.keep("hb", hb)   # he is home: the phone reads it on the Wi-Fi
            elif time.time() - hb_sent[0] >= 870 or key != hb_sent[1]:
                if ntfy.publish("hb", hb): hb_sent[:] = [time.time(), key]
            else: ntfy.keep("hb", hb)
        except Exception as e: print("heartbeat:", e, flush=True)
        time.sleep(300)

BAD_SHAS = "/data/bad_shas.json"
def _bad_shas():
    try: return json.load(open(BAD_SHAS))
    except (OSError, ValueError): return {}

def check_rollback():
    """At start: deployed_sha names a version but this is older code = that version didn't stay up and the old one
    came back. Remember it as bad (no auto retry of it) and put deployed_sha back to what runs, to -diag."""
    try:
        dep = open(DEPLOYED).read().strip()
        if RUNNING and dep and dep != RUNNING:
            b = _bad_shas(); b[dep] = time.strftime("%F %T"); json.dump(b, open(BAD_SHAS, "w"))
            open(DEPLOYED, "w").write(RUNNING)
            diag(f"update {dep[:7]} didn't stay up: back on {RUNNING[:7]}; it won't be tried again by itself")
            house_event("update", "تحديث الـ NAS ماثبتش فرجع للنسخة اللي قبله")
        if os.path.dirname(os.path.abspath(__file__)) != "/app":
            diag(f"the deployed version died at start: running the last good copy ({RUNNING[:7]}) from {os.path.dirname(os.path.abspath(__file__))}")
            house_event("update", "النسخة الجديدة وقعت أول ما اشتغلت، فالـ NAS رجع لآخر نسخة كانت شغالة")
        last = open("/data/last_running").read().strip() if os.path.exists("/data/last_running") else ""
        if RUNNING and last != RUNNING:
            recent = any(e.get("k") == "update" and time.time() - e.get("t", 0) < 3600 for e in _house_events(1)[:30])
            if last and not recent: house_event("update", "الـ NAS اتحدّث لنسخة جديدة")   # several in an hour = one line in the logbook
            open("/data/last_running", "w").write(RUNNING)
    except OSError: pass

GOOD = "/data/good"
def save_good_once():
    """After 10 minutes up, this code is a copy the container can fall back on (entrypoint.sh: a version that dies at
    start runs this copy instead of crash-looping). Only from /app (not when this is already the rescue copy)."""
    time.sleep(600)
    here = os.path.dirname(os.path.abspath(__file__))
    if here != "/app": return
    try:
        import shutil, glob
        tmp = GOOD + ".tmp"; shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
        for f in glob.glob("/app/*.py"): shutil.copy2(f, tmp)
        shutil.rmtree(GOOD + ".old", ignore_errors=True)
        if os.path.isdir(GOOD): os.rename(GOOD, GOOD + ".old")
        os.rename(tmp, GOOD); shutil.rmtree(GOOD + ".old", ignore_errors=True)
    except Exception as e: print("save good:", e, flush=True)

def watch_updates():
    """Every 10 minutes: a new version of this agent on GitHub is deployed by itself, when no job is running
    (or after 20 minutes of jobs back to back)."""
    time.sleep(300); busy_since = time.time()
    while True:
        try:
            if (JOBS[0] or clip_busy.locked()) and time.time() - busy_since < 1200:   # a job or clips on the TV: look again in a minute
                time.sleep(60); continue                     # (Dec 12: camera fixes kept every slot busy and a router fix
            busy_since = time.time()                         # waited 40 min: after 20 min busy the update goes anyway)
            force = bool(JOBS[0])
            r = nas_update(auto=True, force=force)
            if force and r and "بيتحدّث" in r: diag(f"update: jobs kept the NAS busy 20 min, updating anyway ({JOBS[0]} running)")
            if r and "على آخر نسخة" not in r: print("auto update:", r, flush=True)
        except Exception as e:
            print("auto update:", e, flush=True)
        time.sleep(600)

UI_ORDER_FILE = "/data/ui_order.json"   # {key: {"ids": [...], "at": ms}}: the order he put each page of the app in

def ui_order():
    try: return json.load(open(UI_ORDER_FILE, encoding="utf-8")) or {}
    except (OSError, ValueError): return {}

def ui_order_set(o):
    """He arranged a page in the app (he asked Dec 15: «الاوردر الجديد يتحفظ عالموبايل و ال nas»): kept here so a new
    install or another phone gets it back (state `ui_order`, heartbeat `ord`). The newer one wins; a few bytes, written
    only when he moves something."""
    if not isinstance(o, dict): return
    key, ids, at = str(o.get("key") or "")[:40], o.get("ids"), o.get("at") or 0
    if not key or not isinstance(ids, list) or not isinstance(at, (int, float)): return
    ids = [str(x)[:80] for x in ids][:80]
    cur = ui_order()
    if (cur.get(key) or {}).get("at", 0) > at: return
    cur[key] = {"ids": ids, "at": at}
    with open(UI_ORDER_FILE + ".tmp", "w", encoding="utf-8") as f: json.dump(cur, f, ensure_ascii=False)
    os.replace(UI_ORDER_FILE + ".tmp", UI_ORDER_FILE)

def devices_state():
    c = _tags_load(); seen = _tag_last_seen(); off = c.get("off") or {}
    try:
        with open(CAM_FILE, encoding="utf-8") as f: cams = json.load(f).get("cameras") or []
    except (OSError, ValueError): cams = []
    def cam(cm):
        n = cm.get("name") or cm.get("ip"); st = cam_state.get(n)
        return {"name": n, "label": cm.get("label") or "", "off": bool(cm.get("off")), "ok": None if not st else bool(st[0] and st[1] is not False), "net": None if not st else st[0], "code": n in _cam_codes() or len(_cam_codes()) >= len(cams) > 0}
    return {
        "speaker": c.get("speaker") is not False,
        "cats": [[k, label] for k, label, _, _ in TAG_CATS] + [["other", "حاجات تانية"]],
        "tags": [{"name": t, "say_as": (c.get("say_as") or {}).get(t, ""), "off": off.get(t) or [],
                  "last": seen.get(t, ["", ""])[0], "last_cat": seen.get(t, ["", ""])[1]} for t in c.get("tags") or []],
        "cams_tv": os.path.exists(FACE_ON_FILE), "cams": [cam(x) for x in cams], "ui_order": ui_order(), "camset": cam_set(), "camdnd": cam_dnd(),
        "tv": _tv_status_quick(),
        "tv_apps": [{"id": k, "name": n} for k, n, _ in TV_APPS if not (_tv_pkgs["found"] or {}) or k in _tv_pkgs["found"]],   # his apps the TV has (all four until it was asked)
        "hosts": _hosts_online(),
        "yasmina": yas_state(), "desk": _desk_quick(), "desk_err": _deskst.get("err", ""), "power": _power_info(),
        "clips_url": _clips_url(), "last_clip": _last_clip(), "clips": _clips_list(), "tvq": tvq_view(), "check": check_view(),
        "live": bool((live["p"] and live["p"].poll() is None) or _live_pid() or live.get("app")),   # the split-screen live view is on the TV now
        "update": (open(UPDATE_LOG).read().strip().splitlines() or [""])[-1][-200:] if os.path.exists(UPDATE_LOG) else "",
        "agent": RUNNING[:7] or (open(DEPLOYED).read().strip()[:7] if os.path.exists(DEPLOYED) else ""),
        "problems": problems_list(), "solved": solved_list(),
        "usage": _usage_view(),
        "netq": _netq_info(),
    }

def _clips_url():
    """Where the phone opens clips and the live view (on the home Wi-Fi)."""
    try: return f"http://{lan_ip(open('/data/tv_ip').read().strip() or '8.8.8.8')}:{FACE_PORT}"
    except OSError: return ""

def _ts_url():
    """The NAS's own server on his Tailscale (he asked, Dec 12: the app reaches the house from outside without ntfy;
    the phone and the NAS are both on his tailnet). "" when the NAS has no Tailscale address."""
    try:
        ip = lan_ip("100.100.100.100")   # Tailscale's own address: the route to it leaves by tailscale0
        a, b = (int(x) for x in ip.split(".")[:2])
        return f"http://{ip}:{FACE_PORT}" if a == 100 and 64 <= b <= 127 else ""
    except (OSError, ValueError): return ""

def _last_clip():
    """The newest event clip (a split screen or one camera), for «الكليبات» on the phone."""
    try:
        fs = [f for f in os.listdir(CLIPS) if f.endswith(".mp4") and not f.startswith(("live", "tmp", ".", "rng-", "fix-"))]   # rng- = one tile's cut, fix- = a copy being tried
        mt = lambda x: os.path.getmtime(os.path.join(CLIPS, x))
        f = max(fs, key=mt)
        mix = [x for x in fs if x.startswith("mix-") and mt(x) >= mt(f) - 600]   # the whole event on one screen, when it was made
        if mix: f = max(mix, key=mt)
        return {"name": f, "t": time.strftime("%d/%m %H:%M", time.localtime(os.path.getmtime(os.path.join(CLIPS, f))))}
    except (OSError, ValueError): return None

_clipsl = {"key": None, "v": []}

_clipdur = {}
def _in_mix(x, mixes):
    """A camera's clip is part of a split screen when its event starts inside the split screen's span (its .json
    start..end; an old one without meta: the 15 min before it was made)."""
    for m in mixes:
        t0 = m["t"] if m["t"] < m["mt"] - 5 else m["mt"] - 900
        t1 = m["end"] if m.get("end") and m["end"] > t0 else m["mt"]
        if t0 - 5 <= x["t"] <= t1 + 5: return True
    return False

def _clips_list(n=1000):   # every event kept (a week): 40 hid most of them (the owner couldn't find his clips)
    """The events for «الكليبات» in the app, newest first: a split screen stands for the whole event (its own clips
    within it are not listed again); a clip alone is an event of one camera."""
    try:
        fs = [f for f in os.listdir(CLIPS) if f.endswith(".mp4") and not f.startswith(("live", "tmp", ".", "rng-", "fix-"))]
        key = (len(fs), max((os.path.getmtime(os.path.join(CLIPS, f)) for f in fs), default=0), _night["ver"], len(FACES_SEEN["v"]))
        if key == _clipsl["key"]: return _clipsl["v"]
        nm = _night_map()
        def meta(f):
            fp = os.path.join(CLIPS, f); mt = os.path.getmtime(fp)
            try: m = json.load(open(fp[:-4] + ".json"))
            except (OSError, ValueError): m = {}
            cams = m.get("cameras") or ([m["camera"]] if m.get("camera") else [])
            st = float(m.get("start") or mt)
            # its own length (ffprobe, kept): the file's time is not its end (a later copy over it made 72 s clips show as 46 min, Dec 12)
            ck = (f, os.path.getsize(fp))
            if ck not in _clipdur: _clipdur[ck] = float(_probe(fp).get("duration") or 0)
            end = float(m.get("end") or 0) or (st + _clipdur[ck] if _clipdur[ck] else mt)
            return {"name": f, "t": st, "end": end, "mt": mt, "cams": cams, "mix": f.startswith("mix-")}
        items = sorted((meta(f) for f in fs), key=lambda x: -x["mt"])
        mixes = [x for x in items if x["mix"]]
        # split screens of one event (their times overlap, same cameras): the longest only. Dec 13 13:56 the no-TV round
        # and his tap made one each; 17:01 a 3 s one (a tile from memory broke) stood beside the whole 60 s one
        def better(o, x): return (o["end"] - o["t"], o["mt"]) > (x["end"] - x["t"], x["mt"])
        drop = {x["name"] for x in mixes for o in mixes if o is not x and sorted(o["cams"]) == sorted(x["cams"])
                and o["t"] < x["end"] and x["t"] < o["end"] and better(o, x)}
        out, kept = [], []
        for x in items:
            # part of a split screen: its event lies within the split screen's own span (not just «15 min before it», which hid other events)
            if not x["mix"] and _in_mix(x, mixes): continue
            if x["name"] in drop: continue
            kept.append(x)
            o = {"name": x["name"], "t": int(x["t"]), "dur": max(0, int(x["end"] - x["t"])), "cams": x["cams"], "mix": x["mix"], "night": _night_of(nm.get(x["name"]))}
            try:
                w, k = clip_who(x["t"], x["end"])
                if w: o["who"] = w
                if k: o["strangers"] = k
            except Exception: pass
            out.append(o)
            if len(out) >= n: break
        _clipsl.update(key=key, v=out); return out
    except (OSError, ValueError): return []

_deskst = {"v": None, "t": 0.0, "busy": False, "err": ""}

def _desk_quick():
    """The office desk for «الأجهزة»: a fresh look in the background (the portal takes a few seconds), the last one meanwhile."""
    if not os.path.exists("/data/desk.json"): return None
    def check():
        try:
            r = subprocess.run(["python3", "/app/desk.py", "json"], capture_output=True, text=True, timeout=30)
            if r.returncode == 0: _deskst.update(v=json.loads(r.stdout.strip().splitlines()[-1]), t=time.time(), err="")
            else: raise RuntimeError(((r.stderr or "") + (r.stdout or "")).strip()[-200:] or f"exit {r.returncode}")
        except Exception as e:   # the app shows why (it showed an empty desk with no buttons, 2026-12-09)
            err = str(e)[:200]
            if err != _deskst.get("err"): diag("desk state failed: " + err)
            _deskst.update(err=err, t=time.time() - 10)   # try again in 10 s
        finally: _deskst["busy"] = False
    if not _deskst["busy"] and time.time() - _deskst["t"] > 20:
        _deskst["busy"] = True; th = threading.Thread(target=check, daemon=True); th.start(); th.join(4)
    return _deskst["v"]

_tvst = {"v": "?", "t": 0.0, "busy": False}

def _tv_status_quick():
    """The TV's state for «الأجهزة» without making the page wait: adb can take seconds to answer. A fresh check
    runs in the background; the page gets it if it comes within 3 s, else the last known one (at most a few minutes old)."""
    def check():
        try: _tvst.update(v=tv("status", t=15).strip()[-40:] or "?", t=time.time())
        finally: _tvst["busy"] = False
    if not _tvst["busy"]:
        _tvst["busy"] = True; th = threading.Thread(target=check, daemon=True); th.start(); th.join(3)
    return _tvst["v"]

def _tail(fp, n):
    try:
        with open(fp, encoding="utf-8", errors="replace") as f: return f.read().splitlines()[-n:]
    except OSError: return []

# Read-only, on the NAS itself: per-disk and per-process reads / writes over 30 s, each container's block I/O, the files
# our agent touched in the last 2 minutes, and whether the disks are spun up. Nothing is changed.
# ---- TarekAIBrain's move to the Dynabook (he said Dec 13 «اتاكد ان كل حاجه اتنقلت… رجع يشتغل عال dynabook بس… ال nas
# مبقاش عليه هري… و بعدين ابدا امسح المشروع من ال nas»): a read-only look at both sides, for the house tool «brain».
# It reads (file counts, sizes, units, processes); it never writes on the NAS's NVMe and changes nothing.
BRAIN_NAS = r"""export PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin
echo "== NAS ~/TarekAIBrain (name, files, bytes)"
if cd ~/TarekAIBrain 2>/dev/null; then for d in * .[!.]*; do [ -e "$d" ] || continue; printf '%s\t%s\t%s\n' "$d" "$(find "$d" -type f 2>/dev/null | wc -l)" "$(du -sb "$d" 2>/dev/null | cut -f1)"; done
  for d in store/*; do [ -e "$d" ] || continue; printf '%s\t%s\t%s\n' "$d" "$(find "$d" -type f 2>/dev/null | wc -l)" "$(du -sb "$d" 2>/dev/null | cut -f1)"; done
else echo "no ~/TarekAIBrain (user $(whoami), home $HOME)"; fi
echo "== NAS where TarekAIBrain could be"; ls -d /home/*/TarekAIBrain /volume1/homes/*/TarekAIBrain /volume1/*/TarekAIBrain /volume1/docker/brainhub /volume1/@docker/volumes/ollama-data 2>&1 | head; echo "containers: $(docker ps -aq 2>/dev/null | wc -l) (all), images: $(docker images --format '{{.Repository}}' 2>/dev/null | grep -icE 'ollama|brain') brain/ollama"
echo "-- swap"; cat /proc/swaps
echo "== NAS units"; systemctl --user list-units 'tarek-*' --all --no-legend --plain 2>&1 | head -30; systemctl --user list-timers --all --no-legend 2>&1 | grep -i tarek
echo "== NAS containers"; docker ps -a --format '{{.Names}}\t{{.Status}}' 2>&1 | grep -iE 'ollama|brain'
echo "== NAS load"; uptime; free -m | head -3
echo "== NAS busiest"; ps -eo pcpu,pmem,args --sort=-pcpu | head -12 | cut -c1-170
echo "== NAS brain processes"; ps -eo pid,pcpu,etime,args | grep -iE 'TarekAIBrain|brain|ollama|qwen|nas_status|llm_queue' | grep -vE 'grep|kopia' | cut -c1-170"""
BRAIN_DYNA = r"""$ErrorActionPreference = 'SilentlyContinue'; [Console]::OutputEncoding = [Text.Encoding]::UTF8
$r = 'D:\TarekAIBrain'
"== Dynabook $r (name, files, bytes) PowerShell $($PSVersionTable.PSVersion) exists=$(Test-Path $r)"
if (Test-Path $r) {
  foreach ($x in @(Get-ChildItem $r -Force) + @(Get-ChildItem (Join-Path $r 'store') -Force)) {
    $n = $x.FullName.Substring($r.Length + 1).Replace('\', '/')
    if ($x.PSIsContainer) {   # robocopy /L counts a big tree in seconds (Get-ChildItem -Recurse took > 15 min on the store, Dec 14)
      $o = robocopy $x.FullName NUL /L /S /XJ /R:0 /W:0 /NJH /NFL /NDL /BYTES /NC /NP
      $f = ($o | Select-String '^\s*Files\s*:\s*(\d+)').Matches | Select-Object -First 1; $b = ($o | Select-String '^\s*Bytes\s*:\s*(\d+)').Matches | Select-Object -First 1
      "{0}`t{1}`t{2}" -f $n, $f.Groups[1].Value, $b.Groups[1].Value }
    else { "{0}`t1`t{1}" -f $n, $x.Length } }
} else { "no $r" }
"== Dynabook tasks"
Get-ScheduledTask | Where-Object { $_.TaskName -like '*Tarek*' -or $_.TaskName -like '*Brain*' } | ForEach-Object {
  $i = $_ | Get-ScheduledTaskInfo; "{0}`t{1}`tlast {2} ({3})`t{4}" -f $_.TaskName, $_.State, $i.LastRunTime, $i.LastTaskResult, (($_.Actions | ForEach-Object { "$($_.Execute) $($_.Arguments)" }) -join ' | ') }
"== Dynabook processes"
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match 'Tarek|brain|ollama|qwen' } | ForEach-Object {
  $c = ($_.CommandLine -replace '\s+', ' '); "{0}`t{1}`t{2}" -f $_.ProcessId, $_.Name, $c.Substring(0, [Math]::Min(180, $c.Length)) }
"== Dynabook listening"
Get-NetTCPConnection -State Listen | Where-Object { $_.LocalPort -in 8765, 8766, 11434 } | ForEach-Object { "{0}`t{1}" -f $_.LocalPort, (Get-Process -Id $_.OwningProcess).ProcessName }
"== Dynabook disks"
Get-PSDrive C, D | ForEach-Object { "{0}: used {1:N1} GB, free {2:N1} GB" -f $_.Name, ($_.Used / 1GB), ($_.Free / 1GB) }
"== Dynabook brain logs (newest)"
Get-ChildItem $r -Recurse -Include *.log -File | Sort-Object LastWriteTime -Descending | Select-Object -First 4 | ForEach-Object {
  "--- $($_.FullName) $($_.LastWriteTime)"; Get-Content $_.FullName -Tail 6 }
'== Dynabook end'"""
_brain = {"t": 0.0, "busy": False, "out": ""}

def _brain_compare(nas, dyna):
    """Per folder: the NAS's files / bytes against the Dynabook's, so «everything moved» is a fact, not a guess."""
    def table(txt, head):
        rows, on = {}, False
        for ln in txt.splitlines():
            if ln.startswith("== "): on = ln.startswith(head); continue
            p = ln.split("\t")
            if on and len(p) == 3 and p[1].isdigit(): rows[p[0]] = (int(p[1]), int(p[2] or 0))
        return rows
    a, b = table(nas, "== NAS ~/TarekAIBrain"), table(dyna, "== Dynabook")
    out = ["== compare (NAS files/GB -> Dynabook files/GB)"]
    for k in sorted(set(a) | set(b)):
        x, y = a.get(k), b.get(k)
        mark = "OK" if x and y and x[0] == y[0] and abs(x[1] - y[1]) <= max(4096, x[1] // 1000) else "MISSING" if x and not y else "ONLY ON DYNABOOK" if y and not x else "DIFFERENT"
        f = lambda v: f"{v[0]} / {v[1] / 1e9:.2f}" if v else "-"
        out.append(f"{mark:16} {k}: {f(x)} -> {f(y)}")
    return "\n".join(out)

def brain_probe():
    try:
        def run(argv, inp=None):   # not _sh: that keeps 2500 chars and breaks on a name cut mid-letter (Arabic)
            try:
                p = subprocess.run(argv, input=inp, capture_output=True, text=True, errors="replace", timeout=900)
                return (p.stdout + p.stderr).strip()
            except Exception as e: return f"FAIL {e}"[:300]
        nas = run(["ssh", "nas", BRAIN_NAS])
        try:
            enc = base64.b64encode(BRAIN_DYNA.encode("utf-16-le")).decode()   # stdin (-Command -) stopped at the first multi-line block
            dyna = run(["ssh", "dynabook", "powershell -NoProfile -NonInteractive -EncodedCommand " + enc])[-6000:]
        except Exception as e: dyna = f"FAIL {e}"[:300]
        _brain.update(out=_mask(_brain_compare(nas, dyna) + "\n\n" + nas[-5000:] + "\n\n" + dyna), t=time.time())
    finally: _brain["busy"] = False

# He said Dec 14 «اقفل الـ swap اللي على الـ NVMe الداخلي»: the small system NVMe (2 % of its life gone in a month, mostly
# swap) keeps only zram (in RAM). UGOS turns its swap partition / file back on at boot, so this runs at start and every
# 30 min. It needs root and this user has no sudo: a throwaway container of our own image enters the host (nsenter).
# A swap is turned off only while the RAM has 1 GB to spare after taking back what it holds; else it is kept and said.
SWAP_OFF = r"""IMG=$(docker inspect -f '{{.Config.Image}}' claude-home 2>/dev/null); [ -n "$IMG" ] || { echo "FAIL no image"; exit 0; }
docker run --rm --privileged --pid=host --net=none --entrypoint= $IMG nsenter -t 1 -m -u -i -n sh -c '
avail=$(awk "/^MemAvailable:/{print \$2}" /proc/meminfo)
for s in $(awk "NR>1 && \$1 !~ /zram/ {print \$1}" /proc/swaps); do
  used=$(awk -v s="$s" "\$1==s{print \$4}" /proc/swaps)
  if [ $((avail - used)) -gt 1048576 ]; then
    if swapoff "$s"; then echo "OFF $s (it held $((used / 1024)) MB)"; avail=$((avail - used)); else echo "FAIL $s"; fi
  else echo "KEPT $s: RAM has $((avail / 1024)) MB, it holds $((used / 1024)) MB"; fi
done
echo "-- now"; awk "NR>1{printf \"%s %d MB used\\n\", \$1, \$4/1024}" /proc/swaps' 2>&1"""
_swap = {"last": ""}

def swap_guard_once():
    try: out = subprocess.run(["ssh", "-o", "BatchMode=yes", "nas", SWAP_OFF], capture_output=True, text=True,
                              errors="replace", timeout=300).stdout.strip()
    except Exception as e: out = f"FAIL {e}"[:200]
    did = [l for l in out.splitlines() if l.startswith(("OFF", "KEPT", "FAIL"))]
    if did and did != _swap["last"]:
        diag("swap-guard: " + " | ".join(did)); cam_log("swap on the system NVMe: " + "; ".join(did))
    _swap["last"] = did
    return out

def swap_guard():
    time.sleep(120)
    while True:
        swap_guard_once(); time.sleep(1800)

# Tailscale on the NAS (Dec 15 00:30 he sent his tailnet: «nas» grey while the house's internet was back; the Claude
# Call and Yasmina connectors come through its funnel, so both were down too): every 5 min it is asked; stopped =
# started, offline twice running = restarted (≤ 1 per 30 min), each with what it said before and after
TS_CHECK = r"""c=$(docker ps -a --format '{{.Names}} {{.Image}}' | awk 'tolower($0) ~ /tailscale/ {print $1; exit}')
echo "container=${c:-none}"
if [ -n "$c" ]; then
  echo "running=$(docker inspect -f '{{.State.Running}}' $c) started=$(docker inspect -f '{{.State.StartedAt}}' $c | cut -c1-19) restart=$(docker inspect -f '{{.HostConfig.RestartPolicy.Name}}' $c)"
  docker exec $c tailscale status --json --peers=false 2>&1 | grep -E '"(BackendState|Online|HostName)"|Health|"[A-Z][a-z]+ing' | tr -d ' ,' | head -12 | sed 's/^/js /'
  docker exec $c tailscale status --peers=false 2>&1 | head -6 | sed 's/^/st /'
  [ "$1" = full ] && { echo "== funnel"; docker exec $c tailscale funnel status 2>&1 | head -12; echo "== log"; docker logs --tail 40 $c 2>&1 | cut -c1-200; }
else
  pgrep -af tailscaled | head -3 | sed 's/^/native /'; tailscale status --peers=false 2>&1 | head -6 | sed 's/^/st /'
  [ "$1" = full ] && { tailscale funnel status 2>&1 | head -12; }
fi
ip -4 addr show tailscale0 2>/dev/null | grep -o 'inet [0-9.]*'"""
_ts = {"bad": 0, "restart": 0, "last": None, "full": False}

def _ts_state(out):
    """(container, running, online) from TS_CHECK's answer; online None when it couldn't be read."""
    c = (re.search(r"container=(\S+)", out) or [None, ""])[1]; running = "running=true" in out
    online = None
    if '"BackendState":"Running"' in out: online = '"Online":true' in out or "offline" not in out.lower()
    elif '"BackendState":' in out: online = False
    elif re.search(r"(?m)^st .*\boffline\b", out) or re.search(r"(?m)^st .*(Logged out|NeedsLogin|stopped)", out): online = False
    elif re.search(r"(?m)^st 100\.", out): online = True
    return c, running, online

def tailscale_guard_once(sh=None, now=None):
    sh = sh or (lambda cmd: subprocess.run(["ssh", "-o", "ConnectTimeout=10", "-o", "BatchMode=yes", "nas", cmd],
                                           capture_output=True, text=True, errors="replace", timeout=120).stdout)
    now = now or time.time()
    try: out = _mask(sh("set -- full\n" + TS_CHECK) if not _ts["full"] else sh(TS_CHECK))
    except Exception as e: return f"FAIL {e}"[:200]
    if not _ts["full"]:
        _ts["full"] = True; diag("tailscale probe: " + out[-1500:])
        with open("/data/ts_probe.txt", "w") as f: f.write(out)
    c, running, online = _ts_state(out); did = ""
    if c and c != "none" and not running:
        sh(f"docker start {c}"); did = f"tailscale: its container {c} was stopped: started it"
    elif online is False:
        _ts["bad"] += 1
        if _ts["bad"] >= 2 and now - _ts["restart"] >= 1800:
            _ts["restart"] = now; _ts["bad"] = 0
            sh(f"docker restart {c}" if c and c != "none" else "true")
            did = f"tailscale offline 10 min: restarted {c}" if c and c != "none" else "tailscale offline (not a container: left for him)"
    else: _ts["bad"] = 0
    if did:
        after = _mask(sh("sleep 30\n" + TS_CHECK)); ok = _ts_state(after)[2]
        txt = f"{did}; after: {'online ✓' if ok else 'still offline'}"
        cam_log(txt); diag(txt + " | " + after[-600:].replace("\n", " | "))
    state = (c, running, online)
    if state != _ts["last"]: diag(f"tailscale: container {c} running {running} online {online}")
    _ts["last"] = state
    return out + ("\n" + did if did else "")

def tailscale_guard():
    time.sleep(60)
    while True:
        try: tailscale_guard_once()
        except Exception as e: diag(f"tailscale guard: {e}"[:300])
        time.sleep(300)

DISK_PROBE = r"""S=sudo; $S -n true 2>/dev/null || S=
# no sudo for this user (Dec 13: SMART «Permission denied», other users' I/O unseen): a throwaway root container of our own image
[ -z "$S" ] && IMG=$(docker inspect -f '{{.Config.Image}}' claude-home 2>/dev/null) && [ -n "$IMG" ] && S="docker run --rm -i --privileged --pid=host --net=none -v /sys:/sys:ro --entrypoint= $IMG"
snap() { $S sh -c 'for p in /proc/[0-9]*; do [ -r $p/io ] || continue; set -- $(awk "/^read_bytes/{r=\$2}/^write_bytes/{w=\$2}END{print r+0, w+0}" $p/io 2>/dev/null); echo "${p#/proc/} $1 $2 $(tr "\0" " " < $p/cmdline 2>/dev/null | cut -c1-90)"; done' 2>/dev/null; }
d0=$(grep -E ' (sd[a-z]|nvme[0-9]n[0-9]|md[0-9]+) ' /proc/diskstats); p0=$(snap)
c0=$(docker stats --no-stream --format '{{.Name}} {{.BlockIO}}' 2>/dev/null)
sleep 30
d1=$(grep -E ' (sd[a-z]|nvme[0-9]n[0-9]|md[0-9]+) ' /proc/diskstats); p1=$(snap)
c1=$(docker stats --no-stream --format '{{.Name}} {{.BlockIO}}' 2>/dev/null)
echo "== disks, 30 s (reads, writes in sectors of 512 B)"
printf '%s\n' "$d0" > /tmp/ccd0; printf '%s\n' "$d1" | awk 'NR==FNR{r[$3]=$6; w[$3]=$10; next} {printf "%s read %d KB  write %d KB\n", $3, ($6-r[$3])/2, ($10-w[$3])/2}' /tmp/ccd0 -
echo "== processes that read / wrote most in 30 s (KB)"
printf '%s\n' "$p0" > /tmp/ccp0; printf '%s\n' "$p1" | awk 'NR==FNR{r[$1]=$2; w[$1]=$3; next} ($1 in r){dr=($2-r[$1])/1024; dw=($3-w[$1])/1024; c=$0; sub(/^[0-9]+ [0-9]+ [0-9]+ /, "", c); if (dr+dw>500) printf "%8d %8d  %s (%s)\n", dr, dw, c, $1}' /tmp/ccp0 - | sort -rn | head -14 | sed 's/^/ read write KB: /' 
echo "== containers block I/O (before -> after, since they started)"
printf '%s\n' "$c1" | while read n io; do echo "$n: $(printf '%s\n' "$c0" | awk -v n="$n" '$1==n{print $2,$3,$4}') -> $io"; done
echo "== files our agent touched in the last 2 min"
find /volume1/docker/claude-home/data -mmin -2 -type f 2>/dev/null | sed 's|.*/data/||' | head -25
echo "== volumes"; df -h 2>/dev/null | grep -E '/volume|/mnt|/$' | head -8; echo; lsblk -o NAME,SIZE,TYPE,ROTA,MOUNTPOINT 2>/dev/null | head -20
echo "== spinning?"; for d in /dev/sd[a-z]; do [ -b $d ] && echo "$d $($S hdparm -C $d 2>/dev/null | tail -1)"; done
echo "== NVMe health (from the drive's own SMART log; no smartctl on UGOS)"; $S python3 - <<'PY' 2>&1 | sed 's/^/  /'
import ctypes, fcntl, glob, os, struct
for d in sorted(glob.glob("/dev/nvme[0-9]")):
    try:
        buf = ctypes.create_string_buffer(512)
        cmd = bytearray(struct.pack("<BBHIIIQQII6III", 2, 0, 0, 0xFFFFFFFF, 0, 0, 0, ctypes.addressof(buf), 0, 512, (127 << 16) | 2, 0, 0, 0, 0, 0, 0, 0))
        fd = os.open(d, os.O_RDONLY); fcntl.ioctl(fd, 0xC0484E41, cmd); os.close(fd)
        b = buf.raw; n = lambda o: int.from_bytes(b[o:o + 16], "little")
        size = open("/sys/block/%sn1/size" % os.path.basename(d)).read().strip()
        tb, hrs = n(48) * 512000 / 1e12, n(128)
        print("%s %.0f GB: life used %d%%, spare %d%%, written %.1f TB in %d h (%.0f GB a day), media errors %d, warning %d, %d C"
              % (d, int(size) * 512 / 1e9, b[5], b[3], tb, hrs, tb * 1000 / max(hrs / 24, 1), n(160), b[0], int.from_bytes(b[1:3], "little") - 273))
    except Exception as e: print(d, "no SMART:", e)
PY
echo "== what sits on the small system NVMe"; lsblk -no NAME,SIZE,FSTYPE,MOUNTPOINT /dev/nvme2n1 2>/dev/null; echo "-- swap"; cat /proc/swaps; grep -E '^(pswpout|pswpin) ' /proc/vmstat; free -m | head -3
echo "-- docker root: $(docker info -f '{{.DockerRootDir}}' 2>/dev/null) on $(df -P $(docker info -f '{{.DockerRootDir}}' 2>/dev/null) 2>/dev/null | awk 'NR==2{print $1}')"
echo "== containers up and since when"; docker ps --format '{{.Names}} {{.Status}}' 2>/dev/null | grep -E 'whasync|tdarr|themerr|ollama|brain' ; echo "-- manual-off: $(tr '\n' ' ' < /volume1/docker/portal/state/manual-off 2>/dev/null)"
echo "== recording / busy"; uptime; ls /proc | grep -c '^[0-9]' """

LGTV_MAC = "cc:2d:8c:5a:b0:bf"   # the owner's LG 47LA7400 (NetCast 2013); he asked Dec 18 to see how to modernize it on-prem
LGTV_MACS = ("10:08:c1:50:31:29", "cc:2d:8c:5a:b0:bf")   # its Wi-Fi MAC (on the LAN) and its wired MAC (shown on the TV)
LGTV_IP_FILE = "/data/lgtv_ip"

def _lgtv_ip(ip_override=""):
    """The LG TV's current IP: an explicit override, else by a known MAC (online first), else by its router name, else
    the last one we saw."""
    ip = str(ip_override or "").strip()
    if re.fullmatch(r"\d+\.\d+\.\d+\.\d+", ip): return ip
    nv = _net_view()
    for want_on in (True, False):
        for x in nv:
            if x.get("mac") in LGTV_MACS and x.get("ip") and bool(x.get("on")) == want_on: return x["ip"]
    for x in nv:
        if x.get("ip") and re.search(r"(?i)^\s*lg[\s\-_]?tv", x.get("name") or x.get("host") or ""): return x["ip"]
    try: return open(LGTV_IP_FILE).read().strip()
    except OSError: return ""
# NetCast-era service ports worth a read-only knock: 8080 UDAP/ROAP control, 1900 UPnP/DLNA, plus the usual web/media ones
LGTV_PORTS = [80, 443, 1900, 3000, 3001, 7878, 8001, 8008, 8080, 8888, 9000, 9741, 9742, 36866, 56789]

def _scan_ports(ip, ports, t=1.0):
    """Read-only TCP connect check of a few ports, all at once (a knock, nothing sent)."""
    found = []; lock = threading.Lock(); ths = []
    def one(p):
        try:
            s = socket.socket(); s.settimeout(t)
            if s.connect_ex((ip, p)) == 0:
                with lock: found.append(p)
            s.close()
        except OSError: pass
    for p in ports:
        th = threading.Thread(target=one, args=(p,), daemon=True); th.start(); ths.append(th)
    for th in ths: th.join(t + 0.5)
    return sorted(found)

def _http_peek(url, t=4, n=3000):
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "UDAP/2.0 Claude-Call"})
        with urllib.request.urlopen(req, timeout=t) as f:
            return getattr(f, "status", f.getcode()), f.read(n).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:   # 401/404 still proves the endpoint is there
        return e.code, (e.read(600).decode("utf-8", "replace") if hasattr(e, "read") else "")
    except Exception as e:
        return None, str(e)[:160]

def _ssdp(ip="", t=3):
    """UPnP discovery: multicast M-SEARCH, plus a unicast one to the TV (container multicast can be blocked). Read-only."""
    msg = ("M-SEARCH * HTTP/1.1\r\nHOST:239.255.255.250:1900\r\nMAN:\"ssdp:discover\"\r\nMX:2\r\nST:ssdp:all\r\n\r\n").encode()
    out = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1); s.settimeout(t)
        try: s.sendto(msg, ("239.255.255.250", 1900))
        except OSError: pass
        if ip:
            try: s.sendto(msg, (ip, 1900))
            except OSError: pass
        end = time.time() + t
        while time.time() < end:
            try: data, addr = s.recvfrom(2048)
            except socket.timeout: break
            except OSError: break
            if ip and addr[0] != ip: continue
            out.append({"from": addr[0], "raw": data.decode("utf-8", "replace")[:900]})
        s.close()
    except OSError: pass
    return out

def lgtv_probe(ip_override=""):
    """Read-only look at the LG TV on the LAN: its IP (from the device list), which ports answer, what UPnP/DLNA it
    advertises, and whether the legacy UDAP/ROAP control API responds. Sends nothing that changes the TV or pops a
    key on its screen (pairing is a separate, deliberate step)."""
    ip = _lgtv_ip(ip_override)
    res = {"mac": LGTV_MAC.upper(), "ip": ip, "at": time.strftime("%Y-%m-%d %H:%M")}
    if not ip:
        res["note"] = "الـ TV مش في جدول الأجهزة (مقفول أو مش على الشبكة). شغّله وجرّب تاني."
        res["ssdp_lg"] = [r for r in _ssdp() if re.search(r"(?i)\bLG\b|webOS|NetCast", r["raw"])][:5]
        return _lgtv_save(res)
    try: open(LGTV_IP_FILE, "w").write(ip)
    except OSError: pass
    res["online"] = _up(ip)
    res["ports"] = _scan_ports(ip, LGTV_PORTS)
    ss = _ssdp(ip); res["ssdp"] = ss[:8]
    locs, descs = [], {}
    for r in ss:
        m = re.search(r"(?im)^LOCATION:\s*(\S+)", r["raw"])
        if m: locs.append(m.group(1).strip())
    for u in list(dict.fromkeys(locs))[:4]:
        st, body = _http_peek(u); descs[u] = {"status": st, "xml": body[:1600]}
    res["upnp_desc"] = descs
    if 8080 in res["ports"]:   # legacy control API: read-only queries only (no pairing/key popup)
        udap = {}
        for path in ("/udap/api/data?target=volume_info", "/udap/api/data?target=context_ui_info",
                     "/roap/api/data?target=volume_info", "/nrdp/1/device_info", "/"):
            st, body = _http_peek(f"http://{ip}:8080{path}"); udap[path] = {"status": st, "snip": body[:500]}
        res["udap"] = udap
    return _lgtv_save(res)

def _lgtv_save(res):
    """Keep the last probe so `house diag lgtv` can read it even before a client knows the tvprobe action."""
    try: open("/data/lgtv_probe.txt", "w", encoding="utf-8").write(json.dumps(res, ensure_ascii=False, indent=1))
    except OSError: pass
    return res

def lgtv_probe_once():
    """One read-only probe a little after the agent starts (so `house diag lgtv` has fresh data after a deploy);
    skipped if a probe was taken in the last 10 min, to not re-probe on a quick restart."""
    time.sleep(75)
    try:
        if time.time() - os.path.getmtime("/data/lgtv_probe.txt") < 600: return
    except OSError: pass
    try:
        r = lgtv_probe()
        diag(f"lgtv-probe ip={r.get('ip') or '-'} ports={r.get('ports') or r.get('note','')}")
    except Exception as e: diag(f"lgtv-probe FAIL {e}")

# --- Local photo screensaver (Dec 18): he wants the Haier (Google TV) to run a screensaver from his UGREEN Photos
#     album on the NAS, random with no repeat until all are shown, all on-prem (no Google Photos). Google TV's menu only
#     offers Google Photos / Art Gallery / Custom AI art, so the screensaver is our own DreamService in the Claude TV app,
#     fed by the NAS over the LAN; the NAS sets it as the TV's screensaver over adb. First: find where UGREEN Photos keeps
#     the files on the NAS (read-only, bounded so the HDDs barely wake). Kept in /data/photos_probe.txt (`house diag photos`).
PHOTOS_PROBE = r"""
echo "== volumes"; ls -1d /volume* 2>/dev/null
echo "== /volume1 top"; ls -la /volume1 2>/dev/null | head -50
echo "== /volume2 top"; ls -la /volume2 2>/dev/null | head -50
echo "== photo-ish dirs (maxdepth 3)"
find /volume1 /volume2 -maxdepth 3 -type d \( -iname '*photo*' -o -iname '*album*' -o -iname '*picture*' -o -iname '*gallery*' -o -iname '*image*' -o -iname '*相册*' -o -iname '*图片*' \) 2>/dev/null | head -80
echo "== ugreen photos service/app"
ps -ef 2>/dev/null | grep -iE 'photo|gallery|album' | grep -v grep | head -20
echo "== appdata / hidden"; ls -la /volume1/@appdata 2>/dev/null | head -60; ls -1d /volume1/.* 2>/dev/null | head -40
echo "== photo/media dbs (maxdepth 5)"; find /volume1 -maxdepth 5 -iname '*.db' 2>/dev/null | grep -iE 'photo|media|gallery|album' | head -20
echo "== image counts in candidate dirs"
for d in $(find /volume1 /volume2 -maxdepth 4 -type d \( -iname '*photo*' -o -iname '*album*' -o -iname '*picture*' \) 2>/dev/null | head -25); do
  n=$(find "$d" -maxdepth 6 -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.heic' -o -iname '*.webp' \) 2>/dev/null | head -5000 | wc -l)
  s=$(find "$d" -maxdepth 6 -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' \) 2>/dev/null | head -2 | tr '\n' '|')
  echo "$n imgs :: $d :: $s"
done
"""

# --- Dec 22 (main chat): can Farida learn faces from UGREEN Photos' «People», one way (NAS -> Farida, read-only)? First
#     a look only: where the Photos app keeps its index (files, a local DB / API), its tables' STRUCTURE and row counts.
#     Never a name, a face or a photo: the schema and counts go to -diag, the rest stays on the NAS. Read-only (sqlite
#     -readonly; nothing is opened for writing, no container is touched).
PEOPLE_PROBE = r"""
P=/volume1/@appstore/com.ugreen.photo
echo "== app dirs"; ls -1d /volume1/@appdata/*photo* /volume1/@appconf/*photo* /volume1/@apphome/*photo* $P 2>/dev/null
echo "== db-ish files"; find /volume1/@appdata /volume1/@appconf /volume1/@apphome $P /var/lib -maxdepth 6 \( -iname '*photo*' -o -path '*photo*' \) \( -iname '*.db' -o -iname '*.sqlite*' -o -iname '*.db3' -o -name 'PG_VERSION' -o -iname '*.mdb' \) 2>/dev/null | head -30 | while read f; do echo "$(stat -c %s "$f" 2>/dev/null) $f"; done
echo "== processes"; ps -eo pid,comm,args 2>/dev/null | grep -iE 'photo|postgres|mysql|face|ai_' | grep -v grep | cut -c1-160 | head -20
echo "== containers"; (PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin; docker ps --format '{{.Names}} {{.Image}}' 2>/dev/null | grep -iE 'photo|postgres|face|ai' | head)
echo "== listening (photo / db)"; (ss -ltnp 2>/dev/null || netstat -ltnp 2>/dev/null) | grep -iE 'photo|postgres|mysql|face' | head
echo "== postgres dbs"; PSQL=$(command -v psql || ls /usr/lib/postgresql/*/bin/psql 2>/dev/null | head -1); echo "psql: $PSQL"
echo "who: $(id -un) sudo-n: $(sudo -n true 2>&1 && echo yes || echo no)"; ls -la /run/postgresql 2>&1 | grep -v '^total' | head -12
CF=/run/postgresql/config/photo2.conf; echo "conf: $(grep -hE '^\s*(port|unix_socket_directories|listen_addresses|hba_file)' $CF 2>&1 | tr '\n' ' ' | cut -c1-300)"
HBA=$(grep -hE '^\s*hba_file' $CF 2>/dev/null | sed "s/.*=\s*'\?\([^' ]*\).*/\1/"); echo "hba: $(grep -hvE '^\s*(#|$)' ${HBA:-/volume1/@appstore/com.ugreen.photo/db/pg_hba.conf} 2>&1 | awk '{print $1,$2,$3,$NF}' | tr '\n' ';' | cut -c1-300)"
PPORT=$(grep -hE '^\s*port' $CF 2>/dev/null | grep -o '[0-9]\+' | head -1); SOCK=$(ls -d /run/postgresql 2>/dev/null)
HOW=""
for how in "sudo -n -u postgres" ""; do
  r=$(timeout 15 $how env PGOPTIONS='-c default_transaction_read_only=on' $PSQL -X -At -w -h "${SOCK:-/tmp}" -p "${PPORT:-5432}" -U postgres -d postgres -c "select 1" </dev/null 2>&1 | head -2 | tr '\n' ' ')
  echo "try [${how:-plain}] port ${PPORT:-5432}: $r" | cut -c1-200
  case "$r" in 1*) HOW="$how"; break;; esac
done
if [ -n "$PSQL" ] && [ -n "$(echo "$r" | grep '^1')" ]; then
  Q() { timeout 20 $HOW env PGOPTIONS='-c default_transaction_read_only=on' $PSQL -X -At -w -h "${SOCK:-/tmp}" -p "${PPORT:-5432}" -U postgres -d "$1" -c "$2" </dev/null 2>&1 | head -40; }
  for d in $(Q postgres "select datname from pg_database where not datistemplate"); do
    echo "-- db $d: $(Q "$d" "select string_agg(table_schema||'.'||table_name, ' ') from information_schema.tables where table_schema not in ('pg_catalog','information_schema') and (table_name ilike '%face%' or table_name ilike '%person%' or table_name ilike '%people%' or table_name ilike '%portrait%' or table_name ilike '%figure%' or table_name ilike '%cluster%')" | cut -c1-400)"
    for t in $(Q "$d" "select table_schema||'.'||table_name from information_schema.tables where table_schema not in ('pg_catalog','information_schema') and (table_name ilike '%face%' or table_name ilike '%person%' or table_name ilike '%people%' or table_name ilike '%portrait%') limit 8"); do
      echo "-- $t rows=$(Q "$d" "select count(*) from $t") cols=$(Q "$d" "select string_agg(column_name||':'||data_type, ',') from information_schema.columns where table_schema||'.'||table_name='$t'" | cut -c1-500)"
    done
  done
fi
echo "== photo_serv ports"; for p in $(pgrep -f photo_serv); do ls -l /proc/$p/fd 2>/dev/null | grep -c socket; done; (ss -ltnp 2>/dev/null) | grep -E 'photo|postgres' | head
echo "== sqlite3"; command -v sqlite3
for f in $(find /volume1/@appdata /volume1/@appconf /volume1/@apphome $P -maxdepth 6 -path '*photo*' \( -iname '*.db' -o -iname '*.sqlite*' -o -iname '*.db3' \) 2>/dev/null | head -8); do
  echo "== tables $f"
  command -v sqlite3 >/dev/null && sqlite3 -readonly "file:$f?mode=ro" "select name from sqlite_master where type='table'" 2>&1 | tr '\n' ' ' | cut -c1-600
  echo
  command -v sqlite3 >/dev/null && for t in $(sqlite3 -readonly "file:$f?mode=ro" "select name from sqlite_master where type='table' and (name like '%face%' or name like '%person%' or name like '%people%' or name like '%portrait%' or name like '%figure%' or name like '%cluster%')" 2>/dev/null | head -8); do
    echo "-- $t rows=$(sqlite3 -readonly "file:$f?mode=ro" "select count(*) from \"$t\"" 2>/dev/null) cols=$(sqlite3 -readonly "file:$f?mode=ro" "select group_concat(name || ':' || type, ',') from pragma_table_info('$t')" 2>/dev/null | cut -c1-400)"
  done
done
"""

def people_probe_once():
    """One read-only look for UGREEN Photos' people index (schema and counts only, see PEOPLE_PROBE)."""
    time.sleep(150)
    out = ""
    try:   # Dec 22: its answer never showed (a restart's lines are lost): a fresh one is said again at each start
        with open("/data/photos_people_probe.txt", encoding="utf-8", errors="replace") as fh: had = fh.read()
        if "who: " in had and time.time() - os.path.getmtime("/data/photos_people_probe.txt") < 6 * 3600:
            out = had.split("\n", 1)[-1]; diag("people-probe: (its answer of " + had[:19] + ")")
    except OSError: pass
    if not out:
      diag("people-probe: looking now (read-only)")
      try:
        r = subprocess.run(["ssh", "-o", "ConnectTimeout=10", "-o", "BatchMode=yes", "nas", PEOPLE_PROBE],
                           capture_output=True, text=True, errors="replace", timeout=240)
        out = r.stdout or f"no answer (exit {r.returncode}): {(r.stderr or '')[-200:]}"
      except Exception as e: out = f"probe failed: {e}"
      try: open("/data/photos_people_probe.txt", "w", encoding="utf-8").write(time.strftime("%F %T\n") + out)
      except OSError: pass
    lines = [l for l in out.splitlines() if l.strip()]
    lines = [l for l in lines if not re.match(r"\s*\d+ (earlyoom|postgres:)", l)]   # (the noise of the first look)
    k = next((i for i, l in enumerate(lines) if l.startswith("== postgres dbs")), None)
    if k: lines = lines[k:] + lines[:k]   # (what decides it first)
    for i in range(0, min(len(lines), 80), 8): diag("people-probe: " + " | ".join(lines[i:i + 8])[:390])

def photos_probe_once():
    """One read-only, bounded look over `ssh nas` to find where UGREEN Photos stores the album files on the NAS, so the
    screensaver sync reads the right folder. Refreshed on each deploy (skipped if taken in the last 10 min)."""
    time.sleep(80)
    try:
        if time.time() - os.path.getmtime("/data/photos_probe.txt") < 600: return
    except OSError: pass
    try:
        out = subprocess.run(["ssh", "-o", "ConnectTimeout=10", "-o", "BatchMode=yes", "nas", PHOTOS_PROBE],
                             capture_output=True, text=True, timeout=240).stdout
    except Exception as e: out = f"probe failed: {e}"
    txt = time.strftime("%Y-%m-%d %H:%M\n") + out
    try: open("/data/photos_probe.txt", "w", encoding="utf-8").write(txt)
    except OSError: pass
    try: diag("photos-probe: " + " | ".join(l for l in out.splitlines() if "imgs ::" in l)[:300] or "photos-probe done")
    except Exception: pass

# --- serve the UGREEN Photos album to the TV screensaver, on the LAN face only (never the outside door). The originals
#     live on volume1 (NVMe), so reading them never wakes the HDDs; each photo is downscaled once with ffmpeg into a small
#     cache on NVMe (/data) and served from there. The TV shuffles with no repeat (PhotoShow.java); the NAS just hands it
#     the list and the pictures. Under each photo the TV shows the album folder name (base path + filename stripped).
PHOTOS_DIR = "/volume1/@home/Tarek/Photos"   # UGREEN «Personal Folder/Photos» for Tarek (he gave it Dec 18; read-only)
PHOTOS_CACHE = "/data/photos_cache"          # downscaled copies on NVMe (volume1); served to the TV so the HDDs stay asleep
_photos = {"v": "", "at": 0.0, "items": [], "by_id": {}}
_photos_lock = threading.Lock()
_photos_img_locks = {}
PHOTOS_BAD = "/data/photos_bad2.json"   # ids ffmpeg can't decode (a corrupt file, or a .jpg that's really HEIC): dropped
# (bad2, Dec 20: photos with a second frame inside (motion / burst JPEGs) were wrongly dropped as «Cannot write more
#  than one file» before `-frames:v 1`; the old list is left behind so those come back, real bad ones are relearned)
_photos_bad = set()

def _photos_bad_load():
    global _photos_bad
    try: _photos_bad = set(json.load(open(PHOTOS_BAD)))
    except (OSError, ValueError): _photos_bad = set()

def _photos_mark_bad(pid):
    """A photo ffmpeg couldn't decode: drop it from the album the TV sees and never offer it again, so the slideshow
    keeps only photos that render (no blank frames, no repeated errors). Converges and self-heals as bad files are found."""
    with _photos_lock:
        if pid in _photos_bad: return
        _photos_bad.add(pid)
        _photos["items"] = [x for x in _photos["items"] if x["id"] != pid]
        _photos["v"] = hashlib.sha1("".join(x["id"] for x in _photos["items"]).encode()).hexdigest()[:12]
        try: json.dump(sorted(_photos_bad), open(PHOTOS_BAD, "w"))
        except OSError: pass

_photos_bad_load()

PHOTOS_HIDDEN = "/data/photos_hidden.json"   # photos he hid from the TV (OK twice on the remote, Dec 21): never shown again
_photos_hidden = set()

def _photos_hidden_load():
    global _photos_hidden
    try: _photos_hidden = set(json.load(open(PHOTOS_HIDDEN)))
    except (OSError, ValueError): _photos_hidden = set()

def _photos_hide(pid):
    """He pressed OK twice on a photo («متظهرش تاني كانها block list», Dec 21): keep its id in the hidden list for good
    (a few bytes, written only when he hides one) and drop it from the album the TV sees. The original is never touched."""
    if not re.fullmatch(r"[0-9a-f]{8,40}", pid or ""): return False
    with _photos_lock:
        if pid not in _photos_hidden:
            _photos_hidden.add(pid)
            try: json.dump(sorted(_photos_hidden), open(PHOTOS_HIDDEN, "w"))
            except OSError: pass
            fresh = True
        else: fresh = False
        _photos["items"] = [x for x in _photos["items"] if x["id"] != pid]
        _photos["v"] = hashlib.sha1("".join(x["id"] for x in _photos["items"]).encode()).hexdigest()[:12]
        n = len(_photos_hidden)
    if fresh:
        try: cam_log(f"photos: he hid a photo on the TV ({n} hidden)")
        except Exception: pass
    return True

_photos_hidden_load()

def _photos_folder(rel):
    """The caption under a photo: the folder it's in, the base path and the filename stripped (he asked Dec 18:
    «تحت كل صوره اكتب اسم ال parent folder … ممسوح منه Personal Folder/Photos و اسم الصوره نفسها»). For his one-level
    albums this is the album name; a deeper layout gives the relative folder path. His albums are «<date> <name>»
    (e.g. «2013-08-08 My Wedding Ceremonies»); he asked Dec 18 for the date and the name on two lines, so a leading
    date is split onto its own line (sent as "date\\nname"; the TV renders each line on its own)."""
    f = os.path.dirname(rel).strip("/")
    m = re.match(r"^(\d{4}(?:[-_.]\d{1,2}){0,2})[ _-]+(\S.*)$", f)
    return (m.group(1) + "\n" + m.group(2).strip()) if m else f

def _photos_scan():
    """Build the id→path manifest from a bounded, read-only `find` over ssh nas (no image reads, so it is cheap and the
    HDDs don't wake). Skips the recycle bin and @eaDir thumbnails."""
    find = ("find " + shlex.quote(PHOTOS_DIR) + " -type f "
            r"\( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.webp' \) "
            "-not -path '*/#recycle/*' -not -path '*/@eaDir/*' 2>/dev/null | head -8000")
    try:
        out = subprocess.run(["ssh", "-o", "ConnectTimeout=10", "-o", "BatchMode=yes", "nas", find],
                             capture_output=True, text=True, timeout=120).stdout
    except Exception as e:
        try: cam_log("photos scan failed: " + str(e)[:120])
        except Exception: pass
        return
    items, by_id = [], {}
    for line in out.splitlines():
        p = line.strip()
        if not p.startswith(PHOTOS_DIR): continue
        rel = p[len(PHOTOS_DIR):].lstrip("/")
        if not rel: continue
        pid = hashlib.sha1(rel.encode("utf-8")).hexdigest()[:16]
        by_id[pid] = p
        if pid in _photos_bad: continue   # ffmpeg couldn't decode it before: keep it out of the TV's list
        if pid in _photos_hidden: continue   # he hid it (OK twice on the TV)
        items.append({"id": pid, "f": _photos_folder(rel)})
    items.sort(key=lambda x: x["id"])
    ver = hashlib.sha1("".join(x["id"] for x in items).encode()).hexdigest()[:12]
    with _photos_lock:
        _photos.update(items=items, by_id=by_id, v=ver, at=time.time())
    try: cam_log(f"photos: {len(items)} in the album (v={ver})")
    except Exception: pass

_photos_tv = {"read_at": 0.0, "ip": "", "ver": 0, "need_base": True, "started": time.time(), "checked": 0.0}   # need_base: push the album base again after each NAS start

def _photos_tv_read(ip, path):
    """The TV read the album list (Dec 20: the screensaver went silent and nothing on the NAS showed the TV had stopped
    reading). Keep when / which build; a read after failures (fail=N) means it was cut off and got back by itself."""
    q = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(path).query))
    try: ver, fail = int(q.get("tv") or 0), int(q.get("fail") or 0)
    except ValueError: ver, fail = 0, 0
    _photos_tv.update(read_at=time.time(), seen_at=time.time(), ip=ip, ver=ver)
    why, net = (q.get("why") or "")[:160], q.get("net") == "1"
    if fail or why:
        try: cam_log(f"photos: the TV reached the album again after {fail} photos that didn't load"
                     + (f"; why it couldn't: {why}" if why else "") + (" (through the Wi-Fi network object)" if net else ""))
        except Exception: pass

def _photos_list_json():
    with _photos_lock:
        return {"v": _photos["v"], "interval": 30, "clock": True, "weather": _weather_info(),
                "photos": [{"id": x["id"], "f": x["f"]} for x in _photos["items"]]}

def _photos_img(pid):
    """The downscaled JPEG bytes for one photo id, cached on NVMe. None if the id is unknown, already known bad, or the
    file can't be read. A photo ffmpeg can't decode is marked bad once and then dropped from the album."""
    if not re.fullmatch(r"[0-9a-f]{8,40}", pid or ""): return None
    with _photos_lock:
        if pid in _photos_bad: return None   # ffmpeg failed on it before: don't read or re-encode it
        src = _photos["by_id"].get(pid)
    if not src: return None
    os.makedirs(PHOTOS_CACHE, exist_ok=True)
    cache = os.path.join(PHOTOS_CACHE, pid + ".jpg")
    try:
        if os.path.getsize(cache) > 0: return open(cache, "rb").read()
    except OSError: pass
    lock = _photos_img_locks.setdefault(pid, threading.Lock())
    with lock:
        try:
            if os.path.getsize(cache) > 0: return open(cache, "rb").read()
        except OSError: pass
        try:   # read the original off the NAS host (NVMe) and downscale it here; nothing is written to the HDDs
            raw = subprocess.run(["ssh", "-o", "BatchMode=yes", "nas", "cat -- " + shlex.quote(src)],
                                 capture_output=True, timeout=60).stdout
        except Exception as e:
            try: cam_log("photos read failed: " + str(e)[:100])
            except Exception: pass
            return None
        if not raw or len(raw) < 64 or len(raw) > 64 * 1024 * 1024: return None
        tmp = cache + ".tmp"
        try:
            r = subprocess.run(["nice", "-n", "15", "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", "pipe:0",
                                "-vf", "scale=w='min(1920,iw)':h='min(1080,ih)':force_original_aspect_ratio=decrease",
                                "-frames:v", "1", "-q:v", "3", "-f", "image2", tmp], input=raw, capture_output=True, timeout=90)
            if r.returncode == 0 and os.path.exists(tmp) and os.path.getsize(tmp) > 0:
                os.replace(tmp, cache)
                return open(cache, "rb").read()
            # ffmpeg ran but couldn't decode this file (corrupt, or a .jpg that's really HEIC): drop it from the album
            err = (r.stderr or b"").decode(errors="replace")[:120] or "no output"
            _photos_mark_bad(pid)
            try: cam_log("photos: dropped a photo ffmpeg can't decode (" + err + ")")
            except Exception: pass
        except Exception as e:
            try: cam_log("photos encode failed: " + str(e)[:100])
            except Exception: pass
        try: os.remove(tmp)
        except OSError: pass
        return None

# ---- weather for the screensaver clock (he asked Dec 18: an icon + the temperature next to the clock) ----
# Weather can't be produced on-prem, so the NAS fetches it from open-meteo (free, no key, no sign-up — not a paid API),
# caches it, and hands it to the TV in the album list; the TV itself never calls the internet, and when there's no
# internet the weather simply doesn't show. Location defaults to Cairo; /data/weather_loc.json {"lat","lon"} overrides.
WEATHER_LAT, WEATHER_LON = 30.0444, 31.2357
_weather = {"at": 0.0, "t": "", "icon": ""}
_weather_lock = threading.Lock()

def _weather_latlon():
    try:
        d = json.load(open("/data/weather_loc.json"))
        return float(d["lat"]), float(d["lon"])
    except Exception:
        return WEATHER_LAT, WEATHER_LON

def _weather_kind(code, is_day):
    c = int(code)
    if c == 0: return "clear" if is_day else "clearnight"
    if c in (1, 2): return "partly" if is_day else "partlynight"
    if c in (45, 48): return "fog"
    if c in (71, 73, 75, 77, 85, 86): return "snow"
    if c in (95, 96, 99): return "storm"
    if 51 <= c <= 82: return "rain"
    return "cloudy"

def _weather_refresh():
    """Refresh the cached current weather, at most every 20 min. Keeps the last value through a short outage; clears it
    after 6 h with no internet so the screensaver never shows a stale temperature."""
    if time.time() - _weather["at"] < 1200: return
    lat, lon = _weather_latlon()
    url = (f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
           "&current=temperature_2m,weather_code,is_day&timezone=auto")
    try:
        cur = json.loads(urllib.request.urlopen(url, timeout=15).read().decode())["current"]
        t = round(float(cur["temperature_2m"]))
        kind = _weather_kind(cur.get("weather_code", 3), int(cur.get("is_day", 1)))
        with _weather_lock:
            _weather.update(at=time.time(), t=f"{t}\u00b0", icon=kind)
        try: cam_log(f"photos weather: {t}\u00b0 {kind}")
        except Exception: pass
    except Exception as e:
        had = bool(_weather["t"])
        if time.time() - _weather["at"] > 6 * 3600:
            with _weather_lock: _weather.update(t="", icon="")
        if not had:
            try: cam_log("photos weather: can't reach open-meteo: " + str(e)[:80])
            except Exception: pass

def _weather_info():
    with _weather_lock:
        return {"t": _weather["t"], "icon": _weather["icon"]} if _weather["t"] else {}

# ---- «فريدة» on the Huawei tablet (Dec 19, he asked: her screen a desk clock with the weather, and the cameras) ----
# Everything she needs comes from here on the home Wi-Fi (FACE_PORT, never the outside door); the tablet itself never
# calls the internet. /farida/home.json = the full weather (fetched from open-meteo, free, no key, only while she asks) +
# the camera names + the newest app build the NAS holds; /farida/cams.json = the cameras' links for her live view, only
# for the paired tablet (they can carry a camera's password, like the TV's); /farida/app.apk = her own update.
FARIDA_FILE = "/data/farida.json"        # {"key": sha256 of the paired tablet's key, "at", "ip"}; no key = the next one pairs
FARIDA_APK, FARIDA_APK_INFO = "/data/farida.apk", "/data/farida_apk.json"
_wx = {"at": 0.0, "try": 0.0, "data": None}
_wx_lock, _farida_lock = threading.Lock(), threading.Lock()
_farida_seen = {"t": 0.0, "ip": "", "v": 0}
_farida_ts = {"t": 0.0, "v": 0, "state": ""}   # she asked over Tailscale (outside the house) / her Tailscale's state
_farida_sync = {"t": 0.0, "asked": 0.0}
# her heartbeat (Dec 19, rides home.json): the face pipeline (`fc`) and the talk (`tk`) as k:v pairs. Only how they run:
# never a name, a face or a word (the keys are a fixed list, the values short plain tokens)
_FARIDA_FC = ("cam", "frames", "lum", "mdl", "ort", "page", "checks", "det", "ppl", "own", "here", "enr", "err", "hand", "own_n", "own_sc", "sc", "wv", "ic", "pic", "snp", "unk", "gra", "sad", "tch", "camg", "camn", "camw", "mrg",
              "sm", "gz", "thb",   # sm: her smiles back today (build 17); gz: her glances where he looked (night 1, gaze.js); thb: his thumbs-up she answered
              "lp",   # 24.10: look pictures sent . looks removed from his phone . pictures waiting (24.13: . filled)
              "lrn",   # 24.15: faces learned from his phone's «اتعرفي على وشه»
              "cf")   # 24.14: the camera open (front / back / ?) . back cameras refused
_FARIDA_TK = ("pen", "wake", "why", "min", "of", "ses", "chk", "call", "drop", "cut", "gate", "cerr", "gst", "gok", "gno", "gnil", "gms",
               "ears", "lux", "room", "lamp", "anim", "drw", "conf", "nas", "hear", "mind", "gses", "sn", "ph", "ink", "eos",   # eos: the tablet ended his turn for Gemini (Dec 22); sn: her person events (build 22); ph: her photos (Dec 22)
               "pol", "qd", "eto", "eer", "emx", "pup", "vf", "sil", "nm",   # build 23: her talk's newer counters (numbers / short tokens)
               "hf",   # build 22: the sound she sends her ears (u = mu-law, p = pcm16); vf is her VAD floor in dB
               "oq", "nu", "sw", "oall", "nr", "wc", "wr", "wrl", "wre",   # 22.5 wr/wrl/wre: written talks, lines, last error; 22.4: talks closed with no reply, her name refused after 3 unanswered
               "off", "offn", "hc", "hcn", "sp", "spl", "spn", "spd",   # build 24: her own name spotter (spot.js); build 23: the house readings she holds (age s, refreshes); 22.5: the screen is off by his power press (1) and how many times it went off/on
                 # 22.3: why talks opened (n name, t tap, g gated, o other), open minutes in all   # build 22.1: her name heard after today's minutes were used up; an «unsure» name taken (near / face)
               "mut",   # 24.16: her mic closed by his tap (1/0) . taps . minutes it has been closed (build 79)
               "vox",   # build 98: whose voice: turns heard . sure . maybe . tricks caught . «أنا مين؟» . told by her eyes . voices she knows . ms there and back (or why not)
               "hid",   # build 97: hide and seek: her counts . «لسه!» . rounds in her old voice . looks at the room . ms of one . rounds she saw where they went . places said for sure . why she couldn't look (cam, dark, mem, err)
               "gls", "tap",   # Dec 24 (build 94, «مش عايزه تصحي لما … المس الشاشه»): gls: things that lay on her glass . seconds one lies there now . where . fingers heard in spite of it . touches; tap: touches on her face . talks they opened . times they woke her . did nothing . why
               "meet",   # build 85: in a meeting (1/0) . meetings today . their minutes . pieces waiting on the tablet . why the last one ended
               "alb",   # build 86: her photo album: opened . by voice . photos taken away . brought back . how many there are (- = not read yet)
               "mwd",   # build 86: loud turns Google wrote (next to) nothing for: heard once more by her ears here . with words in them
               "lsn",   # 24.28: her Whisper: model state . queued s . pieces done . dropped . failed . ms per s . lines sent
               "gq",   # 24.22: Google's own limit today: min.open-min.talks.code.daily.HHMM.refusals
               "hng",   # 24.12: talks that hung (no answer 8 s after his words) . the Live model she talks on
               "grd", "e2",   # 24.42: what she was kept from (ends of hers not heard . things nobody asked for . not sent to the house . loops stopped . sent by the tablet); her second ears: asked . better words . the same . nothing . ms
               "prm", "hgk", "bt", "rp",   # night 1: rp = rounds of rock / paper / scissors; bt = her dances to a song (beat.js) . its last bpm; hgk: those hangs by kind: real . late transcript (no hang) . nudged . saved by the nudge
               "kid",   # 24.11: children's films played . posters shown . posters tapped . cameras on the TV by her
               "nsc", "mfc",   # 24.9: «commands» kept on the tablet (hers to do, not sent to the house); make_faces shows
               "wrm", "lat",   # 24.8: warm sessions made.used.dropped; medians: connect ms . her first sound after her name ms
               "act",   # 24.7: the last of his phone's commands she carried out (farida_act ids)
               "rty",   # 24.6: talks that dropped (or failed to connect) and came back at once
               "cutw",   # 24.5: why her voice was cut: his turn still going . he talked over her . nothing of his sent
               "cnx",   # Dec 23: how long her lines to Google take to open, ms: her voice's . the writing one's . the longest of the day
               "cus",   # Dec 23: the sound kept ready before she is heard, 1/100 s . holes in her sound since the page started
               "day",   # Dec 23 (build 78): of today: talks in which she answered . her answers . her name: sure . not hers . nobody could tell
               "liv",   # Dec 24 (living-hand.js): drawings that woke . touches . lines given back . renamed by her . frames a second . 1/10 ms a step . slow
               "sfx",   # Dec 24 (sfx.js): her sound effects: sounds . moves heard . moves kept quiet and why most . too late . their echo in her ears (dB over the room) . her speaker's delay (ms)
               "gam",   # build 83: her games today: begun . right . wrong . hints . the last one
               "pal", "pas", "mov", "sng",   # Dec 23 (build 78+): children she called . who answered . who didn't . held back; faces that passed; her moves; her songs
               "snl",   # Dec 23: the last event she showed live: cameras with a picture . of how many . seconds up . ms to the first picture
               "app",   # Dec 23 (build 84): the tablet's other apps: opened . by voice . ready . on the list
               "shu",   # Dec 23: her silence: times on . off . drummings on her screen that changed nothing . minutes . people told
               "tts", "ofl", "oby", "silw",   # build 24 p3: the tablet's offline voice, answers with no internet (asked.ok.said, by), 24.3: names answered in writing while silent
               "sky",   # 24.4 (sky.js): the sky behind her eyes . her eye reactions to it . lightning flashes
               "tn",   # Dec 22: his turns . her answers . kept quiet . no answer . cut at 12 s . goodbyes . asks too garbled to do
               "dbt",   # Dec 22: her name heard once: then sure . not her name (nothing said) . nobody could tell (answered)
               "nmd",   # Dec 22: her name model in the shadow: v/hers/others/her median %/top other %/caught/false/missed/woke
               "plc", "ear", "hrs")   # ear: her ear came out beside her eyes . crossed out for a closed mic (times, build 79); plc: where she is (office.js: home | away | offline | offline-out; sent since build 9, kept from build 23)
_farida_hbt = {"t": 0.0, "fc": {}, "tk": {}}

def _farida_pairs(raw, keys):
    out = {}
    for part in str(raw or "")[:2400].split(","):   # (≤ ~70 pairs of ≤ 24 characters)
        k, _, v = part.partition(":")
        k = k.strip()
        if k in keys: out[k] = re.sub(r"[^A-Za-z0-9._/-]", "", v)[:24]
    return out

def _farida_hb_in(fc, tk):
    """Her heartbeat in: kept in memory (no disk); a change of camera / models / talk gate goes to -diag."""
    f, t = _farida_pairs(fc, _FARIDA_FC), _farida_pairs(tk, _FARIDA_TK)
    if not f and not t: return
    if t.get("act"): _farida_act_done(t["act"])
    old = _farida_hbt["fc"]
    if f and (f.get("cam"), f.get("mdl"), f.get("ort")) != (old.get("cam"), old.get("mdl"), old.get("ort")):
        try: diag(f"farida faces: camera {f.get('cam', '?')}, models {f.get('mdl', '?')} {f.get('ort', '')}, webview {f.get('wv', '?')}, known {f.get('ppl', '?')} (owner {f.get('own', '?')})")
        except Exception: pass
    _farida_hbt.update(t=time.time(), fc=f or old, tk=t or _farida_hbt["tk"])
    if t: _farida_quiet(f, t)
    try: _fprob_cams(t.get("sn")); _fprob_tick()   # Dec 23: her problems, for his phone
    except Exception as e: diag("farida problems: " + str(e)[:120])

_fquiet = {"n": -1, "t": 0.0, "at": 0.0, "on": False}   # what she sent the ears of the house so far; since when her mic gives nothing at all while somebody is in front of her; her last heartbeat
def _farida_quiet(f, t):
    """Dec 23: her mic was closed for three hours and he found it before we did. A tablet that hears nothing at all with somebody in front of it is said by itself"""
    m = re.match(r"(\d+)/(\d+)$", str(t.get("hear") or "")); n = int(m[1]) + int(m[2]) if m else -1
    open_ = str(t.get("mut") or "0").startswith("0") and t.get("off") != "1" and t.get("plc", "home") == "home" and str(f.get("here") or "0") not in ("", "0")
    try: vf = int(t.get("vf") or 0)
    except ValueError: vf = 0
    dead = open_ and n >= 0 and n == _fquiet["n"] and (vf == -60 or vf <= -90) and time.time() - _fquiet["at"] < 900   # (vf = the room's floor: -60 is what her ears start with and any room moves it, under -90 = digital zeros)
    if not (dead and _fquiet["on"]): _fquiet["t"] = time.time()
    _fquiet.update(n=n, at=time.time(), on=dead)

def _farida_hb_view():
    if not _farida_hbt["t"]: return None
    return {"ago_s": int(time.time() - _farida_hbt["t"]), "faces": _farida_hbt["fc"], "talk": _farida_hbt["tk"]}

# ---- her own reports (build 8, Dec 20): «فريده بكلمها مش بترد» and build 7's page went quiet with adb closed, so her
# failures reach the NAS by themselves for good: the page's errors (window.onerror, unhandled promise refusals), the
# WebView's console errors / warnings and a «the page never said ready» watchdog, all from the app itself, plus the
# WebView / Android versions and the device (network type, battery, charging, device owner, default HOME, room light).
# POST /farida/diag (the paired tablet, home Wi-Fi or Tailscale; ≤ 8 KB): {"dev": {...}, "errors": ["…"], "ack": n}.
# RAM only (NVMe first): the last 30 lines; one -diag line per new distinct error (≤ 12 an hour). Never a name, a key,
# an address or a picture: keys, IPs and MACs are masked here again. The answer carries her control channel: «house
# farida reload|restart» while adb can't reach her (out of the house on mobile data) = {"ctl": {"seq", "cmd"}}; she
# does it once and acks the seq on her next report.
FARIDA_DIAG_MAX = 8 * 1024
_FDIAG_DEV = ("v", "wv", "wvpkg", "sdk", "rel", "model", "net", "bat", "chg", "owner", "home", "lux", "ready", "up", "ts",
              "scr", "bright", "page", "upd", "via", "mob", "all", "on", "vol", "mem", "wf", "apps", "dsk", "meet")   # meet: «on.12m.p24.u22» = in a meeting . minutes . pieces . written down here (.loud = the tablet isn't really mute), «off.3» = still to come home; apps: farida_apps.told; dsk: GB free / in all; wf: the Wi-Fi's switch, how often she opened it again (Wifi.java); on: the screen (0 = he turned it off: she sleeps for real); mem: MB free / in all (Dec 23: what closed her)
_fdiag = {"t": 0.0, "lines": collections.deque(maxlen=30), "seen": {}, "said": collections.deque(maxlen=12), "dev": {},
          "ctl": {"seq": int(time.time()), "cmd": "", "t": 0.0, "ack": 0, "ack_t": 0.0}, "lock": threading.Lock()}
# (the count starts from the clock, so a NAS restart never reuses a number she already did)

def _fdiag_mask(line):
    """One report line made safe for logs: keys, tokens in URLs, IPv4 addresses and MACs masked, control chars out."""
    s = str(line or "")
    s = re.sub(r"AIza[0-9A-Za-z_\-]{20,}", "<key>", s)
    s = re.sub(r"(?i)(^|[^A-Za-z0-9_])((?:key|k|token|sig|auth|access_token|secret|password|pass)[\"']?\s*[=:]\s*[\"']?)[^<&\s\"',;)}\]][^&\s\"',;)}\]]*", r"\1\2<x>", s)
    s = re.sub(r"(?i)(x-farida-key|authorization)\s*[:=]\s*\S+", r"\1: <x>", s)
    s = re.sub(r"\b\d{1,3}(?:\.\d{1,3}){3}\b", "<ip>", s)
    s = re.sub(r"\b(?:[0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}\b", "<mac>", s)
    s = re.sub(r"\b[0-9a-f]{32,}\b", "<hex>", s)
    s = re.sub(r"[\x00-\x1f\x7f]+", " ", s).strip()
    return s[:300]

def farida_diag_in(obj):
    """POST /farida/diag: her report. → (code, body with her pending control command)."""
    if not isinstance(obj, dict): return 400, {"error": "not json"}
    now = time.time()
    d = obj.get("dev") if isinstance(obj.get("dev"), dict) else {}
    dev = {k: re.sub(r"[^A-Za-z0-9 ._/:%+()\-]", "", str(d[k]))[:40] for k in _FDIAG_DEV if k in d and d[k] is not None}
    errs = obj.get("errors") if isinstance(obj.get("errors"), list) else []
    new = []
    with _fdiag["lock"]:
        for k in [k for k, t in _fdiag["seen"].items() if now - t > 86400]: _fdiag["seen"].pop(k, None)
        for raw in errs[:40]:
            if not isinstance(raw, str): continue
            m = _fdiag_mask(raw)
            if not m: continue
            key = re.sub(r"\d+", "#", m)[:160]
            last = _fdiag["lines"][-1] if _fdiag["lines"] else None
            if last and last["k"] == key: last["n"] += 1; last["t"] = round(now)
            else: _fdiag["lines"].append({"t": round(now), "e": m, "n": 1, "k": key})
            if key not in _fdiag["seen"]: new.append(m)
            _fdiag["seen"][key] = now
        _fdiag["t"] = now
        if dev:
            old = _fdiag["dev"]
            _fdiag["dev"] = dev
        else: old = None
        c = _fdiag["ctl"]
        try: ack = int(obj.get("ack") or 0)
        except (TypeError, ValueError): ack = 0
        if c["cmd"] and ack >= c["seq"]: c.update(cmd="", ack=ack, ack_t=now)
        elif c["cmd"] and now - c["t"] > 6 * 3600: c.update(cmd="")   # nobody took it in 6 h: dropped
        ctl = {"seq": c["seq"], "cmd": c["cmd"]}
        said = _fdiag["said"]
        while said and now - said[0] > 3600: said.popleft()
        room = max(0, said.maxlen - len(said))
        for _ in new[:room]: said.append(now)
    for m in new[:room]: diag("farida page: " + m)
    try:
        for raw in errs[:40]:
            if isinstance(raw, str): _fprob_line(_fdiag_mask(raw), now)
        _fprob_tick(now)
    except Exception as e: diag("farida problems: " + str(e)[:120])
    if dev and old is not None:
        if (old.get("wv"), old.get("owner"), old.get("home")) != (dev.get("wv"), dev.get("owner"), dev.get("home")):
            diag(f"farida app: build {dev.get('v', '?')}, webview {dev.get('wvpkg', '?')} {dev.get('wv', '?')}, android {dev.get('rel', '?')} "
                 f"(sdk {dev.get('sdk', '?')}), owner {dev.get('owner', '?')}, home {dev.get('home', '?')}, net {dev.get('net', '?')}")
    # the NAS's own address on the home Wi-Fi (only to the paired tablet: this answer is gated): she learns it over
    # Tailscale too, so she never has to search a Wi-Fi for it (his office's Wi-Fi may use the same numbers as home)
    out = {"ok": True, "ctl": ctl}
    try: lan = _clips_url()
    except Exception: lan = ""
    if lan: out["lan"] = lan
    return 200, out

def farida_ctl(cmd):
    """Queue «reload» (her page again) or «restart» (her whole app) for her next report (≤ ~2 min). → the seq."""
    if cmd not in ("reload", "restart", "wifi"): raise ValueError("reload, restart or wifi")   # wifi: she closes the Wi-Fi once and must bring it back (build 80)
    with _fdiag["lock"]:
        c = _fdiag["ctl"]; c.update(seq=c["seq"] + 1, cmd=cmd, t=time.time())
        return c["seq"]

# ---- 24.7 (Dec 21, he said «عايز تحكمات اكتر اقدر اعملها من farida mobile … امكانيات و تحكم و insights اكتر علي farida
# tablet»): his phone (the home Wi-Fi only, like her settings) tunes her (`tune`, kept with her conf, written only when
# it changes), sends her one-off commands (`acts`, RAM only, ≤ 20, 10 min; she reads them with her conf every ~20 s and
# says in her heartbeat `act` the last she did) and reads what she does (`farida_insights`, numbers only, no words).
FARIDA_TUNE = {"idle_s": (8, 60, 15), "minutes": (30, 240, 90), "barge": ("soft", "normal", "hard"), "anims": ("few", "normal", "many"),
               "sky": True, "spot": True, "greet": True, "listen": True,   # 24.28: Whisper on her tablet writes down what's said around her
               "nudge": True, "touch": True, "dance": True, "mirror": True, "sounds": ("off", "soft", "normal", "loud"),   # sounds (Dec 24): her sound effects with her moves and the drawings that live
               "namem": False}   # Dec 22: wake on her own name model (his switch, off until its shadow numbers are good)   # night 1: her nudge after a real hang; her touch games (eye, peekaboo, fingers, spin, drawings)
FARIDA_ACTS = ("silent_on", "silent_off", "sleep", "wake", "say", "show", "photo", "reload", "restart", "moves_now", "game", "selftest", "mic_on", "mic_off", "app", "meet_on", "meet_off")   # cycle 28: game = hide | count | rps on her screen
_fact = {"q": collections.deque(maxlen=20), "id": int(time.time()), "done": 0, "lock": threading.Lock()}   # (numbers go on from the clock: she keeps the last one she did, and from 0 the first orders after a NAS restart were skipped)

def _tune_clean(t, base=None):
    """his phone's tune → the clean one (unknown keys dropped, numbers clamped, choices checked); over `base`"""
    out = dict(base or {})
    if not isinstance(t, dict): return out
    for k, spec in FARIDA_TUNE.items():
        if k not in t or t[k] is None: continue
        v = t[k]
        if isinstance(spec, bool): out[k] = bool(v)
        elif isinstance(spec[0], int):
            try: out[k] = int(max(spec[0], min(spec[1], float(v))))
            except (TypeError, ValueError): raise ValueError(f"{k}: a number")
        elif v in spec: out[k] = v
        else: raise ValueError(f"{k}: one of {', '.join(spec)}")
    return out

def _farida_tune():
    try:
        with open(FARIDA_CONF, encoding="utf-8") as fh: c = json.load(fh)
        return _tune_clean(c.get("tune") if isinstance(c, dict) else None)
    except (OSError, ValueError): return {}

def _farida_tune_set(t):
    """→ (the tune now, changed); the file is written only when it changes (the NVMe first)"""
    with _farida_lock:
        try:
            with open(FARIDA_CONF, encoding="utf-8") as fh: c = json.load(fh)
            if not isinstance(c, dict): c = {}
        except (OSError, ValueError): c = {}
        old = _tune_clean(c.get("tune"))
        new = _tune_clean(t, old)
        if new == old: return new, False
        c["tune"] = new; c["v"] = int(c.get("v") or 0) + 1
        _farida_conf_write(c)
    diag("farida tune from his phone: " + ", ".join(f"{k} {v}" for k, v in sorted(new.items())))
    return new, True

def farida_act(cmd, arg=None):
    """one command from his phone → {id, cmd, done}. reload / restart go through her ctl; moves_now runs here"""
    if cmd not in FARIDA_ACTS: raise ValueError("cmd: one of " + ", ".join(FARIDA_ACTS))
    a = ""
    if cmd == "say":
        a = re.sub(r"\s+", " ", str(arg or "")).strip()[:200]
        if not a: raise ValueError("say: the words")
    elif cmd == "show":
        a = str(arg or "")
        if a not in ("clock", "weather", "cameras", "face", "apps"): raise ValueError("show: clock, weather, cameras, apps or face")
    elif cmd == "app":   # Dec 23: open an app of the tablet from his phone («show face» brings her back)
        a = str(arg or "")
        if a not in farida_apps.IDS: raise ValueError("app: one of " + ", ".join(farida_apps.IDS))
    elif cmd == "game":
        a = str(arg or "")
        if a not in ("hide", "count", "rps"): raise ValueError("game: hide, count or rps")
    if cmd in ("reload", "restart"):
        farida_ctl(cmd)
    if cmd == "moves_now":
        threading.Thread(target=lambda: moves_learn(force=True), daemon=True).start()
    with _fact["lock"]:
        _fact["id"] += 1
        it = {"id": _fact["id"], "cmd": cmd, "arg": a, "t": time.time()}
        if cmd not in ("reload", "restart", "moves_now"): _fact["q"].append(it)
    diag(f"farida act from his phone: {cmd}")   # (never the words of «say»)
    return {"id": it["id"], "cmd": cmd, "done": cmd == "moves_now"}

def _farida_acts_out():
    """the commands still waiting for her (≤ 10 min old, after the last she did)"""
    now = time.time()
    with _fact["lock"]:
        return [{"id": x["id"], "cmd": x["cmd"], "arg": x["arg"]} for x in _fact["q"] if x["id"] > _fact["done"] and now - x["t"] < 600]

def _farida_act_done(v):
    try: n = int(str(v or "0").split(".")[0])
    except ValueError: return
    with _fact["lock"]:
        if 0 < n <= _fact["id"] and n > _fact["done"]: _fact["done"] = n

# ---- her state right now, for the buttons of his phone (Dec 23, he said «في زراير المفروض تنور او تطفي لانها ممكن تعكس ال
# actions زي / اسكتي / نامي / الكاميرات / الجو»). Her page says it with each question about the cameras' events (every 2.5 s at
# home, and at once when it changes): now=<silent><asleep><talking><screen off>-<what her screen shows>, act=<the last order of
# his phone she did>. RAM only. When she stopped saying it: her heartbeat's word, if that one is newer.
_fnow = {"t": 0.0, "v": None}
NOW_OLD = 90

def _farida_now_in(raw, act="", mic="", app=""):
    """app: which app of the tablet is in front (show = "app"): its id (farida_apps), or "other" for one opened without her"""
    m = re.fullmatch(r"([01]{4})-([a-z]{2,12})", str(raw or ""))
    if m: _fnow.update(t=time.time(), v=(m.group(1), m.group(2)), mic=int(mic == "1"), app=app if m.group(2) == "app" and re.fullmatch(r"[a-z]{2,12}", str(app or "")) else "")
    if act: _farida_act_done(act)

def _farida_now():
    """→ {"silent", "asleep", "talk", "off" (0 | 1), "mic" (1 = open, 0 = closed by hand: she hears nobody), "show" (face | clock | weather | cameras | …), "ago_s"}, None when she never said"""
    now, hb = time.time(), _farida_hbt; shut = str(hb["tk"].get("mut") or "").startswith("1.")
    if _fnow["t"] and (now - _fnow["t"] <= NOW_OLD or _fnow["t"] >= hb["t"]):
        b, show = _fnow["v"]
        return {"silent": int(b[0]), "asleep": int(b[1]), "talk": int(b[2]), "off": int(b[3]), "mic": int(not (_fnow.get("mic") or (shut and hb["t"] > _fnow["t"] - 20))), "show": show, **({"app": _fnow["app"]} if _fnow.get("app") else {}), "ago_s": int(now - _fnow["t"])}
    if not hb["t"]: return None
    tk = hb["tk"]; w = tk.get("wake")
    return {"silent": int(tk.get("sil") == "1"), "asleep": int(w == "asleep"), "talk": int(w in ("speaking", "thinking", "attentive")), "off": int(tk.get("off") == "1"), "mic": int(not shut), "show": "", "ago_s": int(now - hb["t"])}

# ---- her problems, in his words (Dec 23, he said «المشاكل اللي تحت دخلها كلها جوا زرار المشاكل / و خليها مفهومه واعملها ايكونات
# علي غرار بقيه ال app سواء اتحلت او متحلتش»: his phone had shown the last eight lines of her own log, in English and red, and
# not one of them was a problem). Only real states of hers count: each is said once, what it means and what is done or needed
# from him (`need`), and once over it stays two days as solved. RAM only.
# ic: battery net mic ear speaker camera app google memory face tv update
FPROB_KEEP, FPROB_HOLD, FPROB_PART = 48 * 3600, 330, 12 * 3600   # (what her heartbeat says must last two of them; a part that broke is open until a newer build, or 12 h without it)
_fprob = {"open": {}, "ok": collections.deque(maxlen=24), "seen": {}, "closed": 0.0, "camf": 0.0, "wifi": 0.0, "cams": None, "parts": {}, "lock": threading.RLock()}
_FPROB_FILE = {"weather": "الجو", "ears": "الميكروفون", "mic-worklet": "الميكروفون", "senses": "الكاميرا الأمامية", "faces": "التعرف على الوشوش", "models": "التعرف على الوشوش", "face": "حركات وشها", "fx": "حركات وشها", "moves": "حركات وشها", "looks": "حركات وشها",
               "lamp": "حركات وشها", "sky": "السما اللي ورا عينيها", "photo": "الصور", "room": "إحساسها بنور الأوضة", "morning": "كلام الصبح", "whatsnew": "أخبار الجديد", "seen": "لقطات الكاميرات", "clips": "لقطات الكاميرات",
               "draw": "الرسم", "ink": "الرسم", "mind": "ذاكرتها", "rps": "الألعاب", "kids": "أفلام العيال", "songs": "الأغاني", "beat": "الرقص", "spot": "سماع اسمها", "namem": "سماع اسمها", "office": "معرفة المكان", "prayer": "مواعيد الصلاة",
               "talk": "الكلام", "live": "الكلام", "voice-core": "الكلام", "voice-tablet": "الكلام", "scribe": "الكلام", "turn": "الكلام", "tail": "الكلام", "sure": "الكلام", "pals": "الكلام", "app": "شاشتها"}

def _fprob_line(line, t):
    """one line of her own log as it comes: how her last run ended, his kill switch, a part of her page that broke. The rest is no problem"""
    x = str(line or ""); P = _fprob
    if x.startswith("closed by him"): P["closed"] = t; return
    if x.startswith("open again after the kill switch"): P["closed"] = 0.0; return
    m = re.match(r"last run: v\d+ .*?\((\d+) min\), ended: (.+?)(?:, screen |$)", x)
    if m:
        P["closed"] = 0.0
        if not re.match(r"an update|a restart asked|closed by him|the tablet restarted", m.group(2)):
            _fprob_once("died", "app", "قفلت لوحدها ورجعت", ("غلطة في البرنامج قفلتها" if "crash" in m.group(2) else "التابلت قفلها فجأة") + f" بعد {_ar_span(int(m.group(1)) * 60)} شغل، ورجعت لوحدها. السبب اتسجل عشان ماتتكررش.", t)
        return
    if re.match(r"webview renderer gone|the page died|watchdog: the page never", x):
        _fprob_once("page", "app", "شاشتها وقفت ورجعت", "الصفحة اللي عليها وشها وقفت، والبرنامج فتحها تاني لوحده.", t); return
    if x.startswith("event cameras: no picture"): P["camf"] = t; return
    m = re.match(r"wifi: (it was off|off)( \(airplane mode\))?(?:, she opened it again in (\d+) s| and it doesn't open)", x)
    if m:   # (build 80, he said: while she runs the Wi-Fi is on)
        P["wifi"] = 0.0 if m.group(3) else t
        if m.group(3):
            s = int(m.group(3)); s = _ar_span(s) if s >= 60 else "ثانية" if s < 2 else "ثانيتين" if s == 2 else f"{s} ثواني" if s <= 10 else f"{s} ثانية"
            _fprob_once("wifi", "net", "الواي فاي اتقفل", ("وضع الطيران قفله، " if m.group(2) else "") + f"وفتحته تاني لوحدها في {s}.", t)
        return
    if re.match(r"clips: 0 of [1-9]", x): part = _FPROB_FILE["seen"]
    elif x.startswith("page: ") or re.match(r"console error: .*(Uncaught|[A-Z][a-z]+Error\b).*\.js\b", x):   # (a file that didn't come = the net's own business, said by her state)
        if re.match(r"page: (name check|hearing|kill switch|faces: )", x): return   # (these too)
        k, m = re.match(r"page: ([a-z]+)", x), re.findall(r"([a-z][a-z-]*)\.js\b", x)
        part = _FPROB_FILE.get(k.group(1) if k else "") or next((_FPROB_FILE[f] for f in reversed(m) if f in _FPROB_FILE), _FPROB_FILE["app"])
    else: return
    with P["lock"]: P["parts"][part] = {"t": t, "v": str(_fdiag["dev"].get("v") or "")}

def _fprob_once(k, ic, title, s, t):
    """something over already: straight among the solved ones (the same again = its newest time)"""
    with _fprob["lock"]:
        for y in [y for y in _fprob["ok"] if y["k"] == k]: _fprob["ok"].remove(y)
        _fprob["ok"].append({"k": k, "ic": ic, "t": title, "s": s, "ok": True, "need": False, "at": int(t), "ok_at": int(t)})

def _fprob_now(now):
    """what is wrong with her at this moment: {key: (icon, title, sentence, need, what is said once it is over, how long it must last)}"""
    out, dev, tk, fc = {}, dict(_fdiag["dev"]), dict(_farida_hbt["tk"]), dict(_farida_hbt["fc"])
    num = lambda x: int(x) if str(x if x is not None else "").isdigit() else None
    bat, chg, asked = num(dev.get("bat")), str(dev.get("chg", "")), max(_fasked.values(), default=0)
    gone, off, v = now - asked if asked else None, str(dev.get("on", "")) == "0" or tk.get("off") == "1", num(dev.get("v"))
    if gone is None: return out   # (the NAS just started: nothing is known yet)
    if _fprob["closed"] and gone > 30: return {"closed": ("app", "إنت قافلها", "دوس على أيقونتها على التابلت وهي تفتح.", True, "", 0)}
    if gone > (12 * 3600 if off else 300):
        low = bat is not None and bat <= 15 and chg == "0"
        return {"gone": ("battery" if low else "net", "التابلت مش بيرد", f"بقاله {_ar_span(gone)} ما كلّمش البيت" + (f"، وآخر مرة كانت بطاريته {bat}٪: غالبًا فضي. حطّه على الشاحن." if low else ": يا مقفول يا الواي فاي بتاعه فاصل. بصّة عليه."), gone > 900, "", 0)}
    if bat is not None and chg == "0" and bat <= 30:
        out["battery"] = ("battery", "البطارية بتخلص" if bat <= 15 else "البطارية قليلة", f"فاضل {bat}٪ والشاحن مش موصّل. وصّله عشان ما تقفلش.", True, "رجعت على الشاحن.", 0)
    if now - _farida_hbt["t"] < 900:   # (her page's own word, while it is fresh)
        why = tk.get("why") or ""
        if why == "nokey": out["key"] = ("google", "مفيش مفتاح جوجل", "من غيره مالهاش صوت. حطّه من إعدادات المكالمات في الموبايل.", True, "المفتاح وصلها.", FPROB_HOLD)
        elif why == "day": out["quota"] = ("google", "كلام جوجل خلص النهارده", "جوجل بيدّي عدد معيّن في اليوم. لحد 10 الصبح بترد عليكم كتابة.", False, "رجعت تتكلم بصوتها.", 0)
        elif why in ("budget", "talks"): out["quota"] = ("google", "دقايق النهارده خلصت", "وصلت للحد اللي إنت حاطّه في إعداداتها. بترد كتابة، وتقدر تزوّده من هنا.", False, "رجعت تتكلم بصوتها.", 0)
        elif why == "backoff": out["line"] = ("google", "صوتها واقف شوية", "الخط مع جوجل فصل كام مرة ورا بعض. بترد كتابة، وبتجرّب تاني لوحدها.", False, "الخط مع جوجل رجع.", FPROB_HOLD)
        elif why == "net": out["inet"] = ("net", "النت فاصل عندها", "بترد من جوه البيت على قد ما تقدر، وصوتها يرجع أول ما النت يرجع.", False, "النت رجع عندها.", FPROB_HOLD)
        elif why == "nomic": out["mic"] = ("mic", "الميكروفون مش شغال", "برنامج تاني واخده أو إذنه مقفول. قفل التابلت وافتحه.", True, "الميكروفون رجع.", FPROB_HOLD)
        elif why == "deaf": out["deaf"] = ("ear", "مش سامعة اسمها", "المس الشاشة لمسة وهي ترد عليك. وبتحاول ترجّع سمعها لوحدها.", False, "رجعت تسمع اسمها.", FPROB_HOLD)
        if (_farida_now() or {}).get("mic") == 0:   # (Dec 23: closed by a touch at 16:40, and nobody knew why she heard nobody for three hours)
            n = str(tk.get("mut") or "").split("."); n = int(n[2]) * 60 if len(n) > 2 and n[2].isdigit() else 0
            out["shut"] = ("mic", "المايك بتاعها مقفول", ("بقاله " + _ar_span(n) + ". " if n >= 300 else "") + "مش سامعة حد ولا سامعة اسمها. المس الودن اللي على شاشتها يفتح.", True, "المايك اتفتح ورجعت تسمع.", 300)
        elif _fquiet["on"] and now - _fquiet["t"] > 1800 and not off and not {"mic", "deaf", "key"} & set(out):   # somebody is in front of her for half an hour and her mic gives nothing, not even the room's hum
            out["nohear"] = ("ear", "مفيش صوت بيوصلها", "في حد قدامها والمايك مفتوح، ومش واصلها ولا همسة بقالها نص ساعة. اقفل برنامجها وافتحه تاني.", True, "رجعت تسمع.", 0)
        n = str(tk.get("gls") or "").split("."); n = int(n[1]) if len(n) > 1 and n[1].isdigit() else 0
        if n >= 120 and not off:   # (Dec 24: something that rested on the glass kept her eyes shut and took every touch of his; she hears his fingers in spite of it now, but it is better away)
            out["glass"] = ("app", "في حاجة ساندة على شاشتها", f"بقالها {_ar_span(n)}: غطا أو سلك أو حاجة لازقة على الزجاج. بتحس بلمساتكم برضه، بس شيلها أحسن.", True, "الحاجة اللي كانت على الشاشة اتشالت.", 0)
        if not off:
            if fc.get("cam") == "denied": out["eyes"] = ("face", "مش شايفة اللي قدامها", "إذن الكاميرا مقفول على التابلت. افتحه من إعدادات التابلت.", True, "رجعت تشوف.", FPROB_HOLD)
            elif fc.get("cam") == "err": out["eyes"] = ("face", "مش شايفة اللي قدامها", "الكاميرا الأمامية ما فتحتش. بتجرّب تاني لوحدها كل نص دقيقة.", False, "رجعت تشوف.", FPROB_HOLD)
            elif fc.get("mdl") == "err": out["eyes"] = ("face", "مش بتعرف الوشوش دلوقتي", "شايفة، بس مش قادرة تعرف مين. بتجرّب تاني لوحدها.", False, "رجعت تعرف الوشوش.", FPROB_HOLD)
    elif not off and _farida_hbt["t"] and now - _fdiag["t"] < 300:
        out["stuck"] = ("app", "شاشتها معلّقة", "البرنامج شغال بس شاشتها مش بترد. بيفتحها تاني لوحده.", False, "شاشتها رجعت ترد.", 0)
    if not _ears["ok"] and "deaf" not in out: out["ears"] = ("ear", "ودنها اللي على الـ NAS واقفة", "لسه سامعة اسمها من التابلت نفسه، والخدمة بتقوم لوحدها.", False, "ودنها رجعت تشتغل.", FPROB_HOLD)
    mem = num(str(dev.get("mem") or "").split("/")[0])
    if mem is not None and mem < 200: out["memory"] = ("memory", "ذاكرة التابلت قربت تتملي", "ممكن أندرويد يقفلها، ولو حصل بترجع لوحدها في ثواني.", False, "الذاكرة فضيت.", FPROB_HOLD)
    nv = _farida_apk_v()
    if v and nv > v: out["update"] = ("update", "نسخة جديدة مستنية", f"النسخة {nv} جاهزة، وهتنزل لوحدها أول ما التابلت يفضى.", False, "نزلت النسخة الجديدة.", 2700)
    if _fprob["wifi"] and str(dev.get("wf") or "").startswith(("off", "opening")) and now - _fprob["wifi"] < 24 * 3600: out["wifi"] = ("net", "الواي فاي مقفول ومش بيتفتح", "بتحاول تفتحه والتابلت مش راضي. افتحه من إعدادات التابلت.", True, "الواي فاي اتفتح.", 0)
    if _fprob["camf"] and now - _fprob["camf"] < 24 * 3600: out["cams"] = ("camera", "الكاميرات ماطلعتش على شاشتها", "حصلت حركة قدام كاميرا وشاشتها ماعرضتهاش. اتسجل عشان يتصلّح.", False, "الكاميرات طلعت على شاشتها.", 0)
    for part, x in list(_fprob["parts"].items()):
        if now - x["t"] < FPROB_PART and str(v or "") == x["v"]: out["part:" + part] = ("app", f"حاجة وقفت في {part}", "وكمّلت شغلها. اتسجلت بالتفصيل عشان تتصلّح في النسخة الجاية.", False, "ماحصلتش تاني.", 0)
        else: _fprob["parts"].pop(part, None)
    return out

def _farida_apk_v():
    """her newest build the NAS holds (0 = none)"""
    try:
        with open(FARIDA_APK_INFO) as f: return int(json.load(f).get("versionCode") or 0) if os.path.exists(FARIDA_APK) else 0
    except (OSError, ValueError): return 0

def _fprob_cams(sn):
    """her heartbeat's counters of the cameras' events (f failed; l m v s shown live / split / as a clip / as a picture): a failure stays open until the cameras show again"""
    c = {k: int(v) for k, v in re.findall(r"([a-z])(\d+)", str(sn or ""))}
    if not c: return
    old, _fprob["cams"] = _fprob["cams"] or c, c; up = lambda ks: any(c.get(k, 0) > old.get(k, 0) for k in ks)
    if up("lmvs"): _fprob["camf"] = 0.0
    elif up("f"): _fprob["camf"] = time.time()

def _fprob_tick(now=None):
    """the open ones against what is wrong now: a new one opens once it lasted, one that is over moves to the solved"""
    now = now or time.time()
    with _fprob["lock"]:
        cur, seen, opened = farida_meet.problems(_fprob_now(now), _fprob["open"], now), _fprob["seen"], _fprob["open"]   # (build 85: a meeting's own, without what it explains)
        away = "gone" in cur or "closed" in cur   # nothing is heard of her: what was open stays as it was
        for k in [k for k in seen if k not in cur]: seen.pop(k)
        for k, (ic, title, s, need, over, hold) in cur.items():
            t0 = seen.setdefault(k, now)
            if k in opened: opened[k].update(ic=ic, t=title, s=s, need=need, _over=over)
            elif now - t0 >= hold:
                at = max(_fasked.values(), default=now) if k == "gone" else _fprob["closed"] if k == "closed" else _fprob["parts"].get(k[5:], {}).get("t", t0) if k.startswith("part:") else t0
                opened[k] = {"k": k, "ic": ic, "t": title, "s": s, "ok": False, "need": need, "at": int(at), "ok_at": None, "_over": over}
        for k in [k for k in opened if k not in cur and not (away and k not in ("gone", "closed"))]:
            x = opened.pop(k)
            if k != "closed": _fprob_once(k, x["ic"], x["t"], f"غاب {_ar_span(now - x['at'])} ورجع." if k == "gone" else x["_over"], now); _fprob["ok"][-1]["at"] = x["at"]   # (closed = his own doing, nothing to tell)

def _farida_problems():
    """for his phone: the open ones first (what needs him on top), then the solved of the last two days, the newest first"""
    _fprob_tick(); now = time.time()
    with _fprob["lock"]:
        o = sorted(_fprob["open"].values(), key=lambda x: (not x["need"], -x["at"])); d = sorted((x for x in _fprob["ok"] if now - x["ok_at"] < FPROB_KEEP and x["k"] not in _fprob["open"]), key=lambda x: -x["ok_at"])
        return [{k: v for k, v in x.items() if k[0] != "_"} for x in o + d[:12]]

def _dots(v, n, sep=None):
    """«a.b.c» → n numbers (None where missing); `sep` for a field whose numbers have decimals («.55/0.5/…»)"""
    xs = str(v or "").split(sep) if sep else str(v or "").replace("/", ".").split(".")
    out = []
    for i in range(n):
        try: out.append(float(xs[i]) if "." in xs[i] else int(xs[i]))
        except (IndexError, ValueError): out.append(None)
    return out

def farida_insights():
    """for his phone: what she does, numbers only (no names, no words)"""
    hb = _farida_hbt; fc, tk = dict(hb.get("fc") or {}), dict(hb.get("tk") or {})
    dv = _farida_diag_view(); dev = dv.get("dev") or {}
    num = lambda x: int(x) if str(x if x is not None else "").lstrip("-").isdigit() else None
    sw = {k[0]: num(k[1:]) for k in str(tk.get("sw") or "").split(".") if k[:1] in "ntgoh" and k[1:].isdigit()}
    spn, cw, sp, spl = _dots(tk.get("spn"), 5), _dots(tk.get("cutw"), 3), _dots(tk.get("sp"), 5), _dots(tk.get("spl"), 5, "/")
    ppl = _farida_people()
    mv = _farida_moves()
    ev = _ears_view()
    seen = int(time.time() - hb["t"]) if hb.get("t") else None
    st, day, dbt = _farida_now(), _dots(tk.get("day"), 5), _dots(tk.get("dbt"), 3)
    nms = day[2:] if day[2] is not None else dbt   # how her name was heard: sure . not her name (nothing said) . nobody could tell; of today (build 78), else since her page started
    with _fact["lock"]:
        acts = [{"id": x["id"], "cmd": x["cmd"], "done": x["id"] <= _fact["done"]} for x in list(_fact["q"])[-6:]]
    return {
        "v": num(dev.get("v")), "seen_ago_s": seen, "place": tk.get("plc") or None, "bat": num(dev.get("bat")),
        "chg": str(dev.get("chg")) == "1" if dev.get("chg") is not None else None, "net": str(dev.get("net"))[:16] if dev.get("net") else None,
        "screen": None if tk.get("off") is None and not st else ("off" if (st["off"] if st else tk.get("off") == "1") else "on"),
        "silent": st["silent"] if st else None, "asleep": st["asleep"] if st else None, "mode": tk.get("wake") or None,
        "now": st, "apps": farida_apps.view()["apps"],   # Dec 23: the tablet's other apps, and how each stands
        "meet": farida_meet.insight(),   # build 85: in a meeting? and the last one's summary (never its text; ntfy.py keeps it in the house)
        "problems": _farida_problems(),   # Dec 23: what his buttons light by; her problems in his words (`errors` = her own log's lines stay with `house farida logs`)
        "names": dict(zip(("sure", "not_hers", "unsure"), nms)) if nms[0] is not None else None, "real_talks": day[0], "answers": day[1],
        "talks": num(tk.get("ses")), "of_talks": None, "minutes": num(tk.get("min")), "of_minutes": num(tk.get("of")),   # 24.22: of_talks None: no cap of ours any more
        "opened": {"name": sw.get("n"), "tap": sw.get("t"), "greet": sw.get("h"), "other": sw.get("o")},
        "name_ok": num(tk.get("gok")), "name_no": num(tk.get("gno")), "spot_hits": spn[0], "missed": spn[4],
        "written": num(tk.get("silw")), "cuts": {"his_turn": cw[0], "over_her": cw[1], "echo": cw[2]}, "reconnects": num(tk.get("rty")), "warm": dict(zip(("made", "used", "dropped"), _dots(tk.get("wrm"), 3))), "lat_ms": dict(zip(("connect", "first_sound", "after_him"), [None if x is not None and x < 0 else x for x in _dots(tk.get("lat"), 3)])),
        "reply_ms": (lambda x: x if x is not None and x >= 0 else None)(_dots(tk.get("lat"), 3)[2]),
        "hangs": dict(zip(("real", "late", "nudged", "saved"), _dots(tk.get("hgk"), 4))),   # night 1
        "touch": dict(zip(("head", "tickle", "knock", "eye", "peek", "pinch", "spin", "draw"), _dots(fc.get("tch"), 8))),   # night 1
        "dance": dict(zip(("n", "bpm"), _dots(tk.get("bt"), 2))),   # night 1: she danced to a song
        "gaze": _dots(fc.get("gz"), 1)[0],   # night 1: she looked where he looked
        "lean": _dots(fc.get("gz"), 2)[1],   # night 1: she leaned her head with his
        "follow": _dots(fc.get("gz"), 3)[2],   # cycle 31: her eyes followed his hand
        "thumbs": _dots(fc.get("thb"), 1)[0],   # night 1: his thumbs-up she answered
        "rps": _dots(tk.get("rp"), 1)[0],   # night 1: rounds of rock / paper / scissors
        "offline": dict(zip(("asked", "ok", "said", "mine"), _dots(tk.get("ofl"), 4))),   # cycle 35: her answers with no internet (mine = from the tablet itself)
        "hide": _dots(tk.get("rp"), 2)[1], "ofl_games": _dots(tk.get("rp"), 3)[2],   # night 1: hide and seek . her games with no internet
        "spot": {"pos": sp[0], "neg": sp[1], "armed": bool(sp[3]) if sp[3] is not None else None, "recall": spl[1], "line": spl[0], "neg_top": spl[3], "pos_mid": spl[4],
                 "dtw": dict(zip(("pos_mid", "neg_top", "neg90"), _dots(tk.get("spd"), 3, "/")))},   # cycle 37: the DTW shadow (numbers only)
        "moves": {"learned": len(mv), "names": [m.get("title") or m.get("name") for m in mv[-5:] if isinstance(m, dict)]}, "anims": num(tk.get("anim")),
        "sky": (str(tk.get("sky") or "").split(".") or [None])[0] or None,
        "people": {"known": sum(1 for p in ppl if isinstance(p, dict) and not p.get("unk")), "unknown": sum(1 for p in ppl if isinstance(p, dict) and p.get("unk"))},
        "ears": {"heard": ev.get("heard"), "ok": (ev.get("why") or {}).get("ok"), "unsure": (ev.get("why") or {}).get("unsure"), "median_ms": ev.get("ms_median")},
        "errors": [], "tts": (str(tk.get("tts") or "").startswith("ar")) if tk.get("tts") else None,
        "tune": _farida_tune(), "acts": acts,
        "namem": _namem_view(tk.get("nmd")),
        "lsn": tk.get("lsn") or None}   # 24.28: her Whisper (model.queued s.done.dropped.failed.ms per s.sent), the phone reads it as a string

def _namem_view(raw):
    """Dec 22: her name model: what the NAS trained (held-out numbers) + its shadow on the tablet (`nmd`)"""
    try: m = farida_name.view(full=False)
    except Exception: m = {}
    x = _dots(raw, 9, "/") if raw else [None] * 9
    sh = None if x[0] is None else {"v": x[0], "pos": x[1], "neg": x[2], "pos_mid": x[3], "neg_top": x[4], "caught": x[5], "false": x[6], "missed": x[7], "woke": x[8]}
    return {"model": m.get("model"), "train": m.get("train"), "shadow": sh}

def _farida_diag_view():
    with _fdiag["lock"]:
        c = dict(_fdiag["ctl"])
        return {"ago_s": int(time.time() - _fdiag["t"]) if _fdiag["t"] else None,
                "lines": [time.strftime("%H:%M:%S ", time.localtime(x["t"])) + x["e"] + (f" (x{x['n']})" if x["n"] > 1 else "") for x in _fdiag["lines"]],
                "dev": dict(_fdiag["dev"]),
                "ctl": {"seq": c["seq"], "pending": c["cmd"], "acked": c["ack"],
                        "acked_ago_s": int(time.time() - c["ack_t"]) if c["ack_t"] else None}}

def _wx_num(x, nd=0):
    try: return round(float(x), nd) if nd else int(round(float(x)))
    except (TypeError, ValueError): return None

def _wx_shape(d, air=None):
    """open-meteo's answer → what her clock shows: now, the next 24 hours, the next days (times are the place's own)."""
    cur = d.get("current") or {}
    day = int(cur.get("is_day", 1) or 0)
    code = int(cur.get("weather_code", 3) or 0)
    now = {"t": _wx_num(cur.get("temperature_2m")), "feels": _wx_num(cur.get("apparent_temperature")),
           "hum": _wx_num(cur.get("relative_humidity_2m")), "wind": _wx_num(cur.get("wind_speed_10m")),
           "wdir": _wx_num(cur.get("wind_direction_10m")), "rain": _wx_num(cur.get("precipitation"), 1),
           "code": code, "kind": _weather_kind(code, day), "day": day, "time": str(cur.get("time") or "")}
    h = d.get("hourly") or {}
    times = h.get("time") or []
    col = lambda k: (h.get(k) or [None] * len(times))
    t0 = now["time"][:13]
    start = next((i for i, t in enumerate(times) if str(t)[:13] >= t0), 0) if t0 else 0
    hours = []
    for i in range(start, min(start + 24, len(times))):
        c = col("weather_code")[i]
        hours.append({"h": str(times[i])[11:16], "t": _wx_num(col("temperature_2m")[i]),
                      "kind": _weather_kind(c if c is not None else 3, col("is_day")[i] if col("is_day")[i] is not None else 1),
                      "pop": _wx_num(col("precipitation_probability")[i])})
    dd = d.get("daily") or {}
    dcol = lambda k: (dd.get(k) or [None] * len(dd.get("time") or []))
    days = []
    for i, dt in enumerate(dd.get("time") or []):
        c = dcol("weather_code")[i]
        days.append({"d": str(dt), "hi": _wx_num(dcol("temperature_2m_max")[i]), "lo": _wx_num(dcol("temperature_2m_min")[i]),
                     "code": int(c if c is not None else 3), "kind": _weather_kind(c if c is not None else 3, 1),
                     "pop": _wx_num(dcol("precipitation_probability_max")[i]), "uv": _wx_num(dcol("uv_index_max")[i], 1),
                     "rise": str(dcol("sunrise")[i] or "")[11:16], "set": str(dcol("sunset")[i] or "")[11:16]})
    out = {"now": now, "hours": hours, "days": days, "tz": d.get("timezone", "")}
    a = (air or {}).get("current") or {}
    if a: out["air"] = {"aqi": _wx_num(a.get("us_aqi")), "pm25": _wx_num(a.get("pm2_5")), "pm10": _wx_num(a.get("pm10")), "dust": _wx_num(a.get("dust"))}
    return out

def _wx_refresh(force=False):
    """The full weather for her clock, at most every 15 min (a failed try waits 2 min). Kept through a short outage;
    dropped after 6 h with no internet so she never shows a stale sky."""
    now = time.time()
    if not force and (now - _wx["at"] < 900 or now - _wx["try"] < 120): return
    _wx["try"] = now
    lat, lon = _weather_latlon()
    url = (f"https://api.open-meteo.com/v1/forecast?latitude={lat}&longitude={lon}"
           "&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,wind_direction_10m,precipitation"
           "&hourly=temperature_2m,weather_code,precipitation_probability,is_day"
           "&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_probability_max,uv_index_max"
           "&timezone=auto&forecast_days=7")
    try:
        d = json.loads(urllib.request.urlopen(url, timeout=15).read().decode())
        air = None
        try:   # the dust / air quality (Cairo's khamaseen): a bonus, never a reason to fail
            air = json.loads(urllib.request.urlopen(f"https://air-quality-api.open-meteo.com/v1/air-quality?latitude={lat}&longitude={lon}"
                                                    "&current=us_aqi,pm10,pm2_5,dust&timezone=auto", timeout=10).read().decode())
        except Exception: pass
        shaped = _wx_shape(d, air)
        with _wx_lock: _wx.update(at=time.time(), data=shaped)
        with _weather_lock:   # the TV's screensaver reads the same sky
            if shaped["now"]["t"] is not None: _weather.update(at=time.time(), t=f"{shaped['now']['t']}\u00b0", icon=shaped["now"]["kind"])
    except Exception as e:
        if time.time() - _wx["at"] > 6 * 3600:
            with _wx_lock: _wx.update(data=None)
        if not getattr(_wx_refresh, "said", 0):
            _wx_refresh.said = 1
            try: cam_log("farida weather: can't reach open-meteo: " + str(e)[:80])
            except Exception: pass

def _gh_whole(url, tries=4):
    """A big file from GitHub, whole: cut on the way, it goes on from where it stopped (Dec 23, build 78: 56 of 58 MB came,
    then the line was cut, all of it was thrown away and the next try was half an hour later). In RAM only."""
    import http.client
    got, err = bytearray(), None
    for i in range(tries):
        if i: time.sleep(3 * i)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"Range": f"bytes={len(got)}-"} if got else {}), timeout=60) as r:
                m = re.match(r"bytes (\d+)-", str(r.headers.get("Content-Range") or ""))
                if got and not (r.status == 206 and m and int(m.group(1)) == len(got)): got = bytearray()   # (the server began again from the start)
                while True:
                    b = r.read(1 << 20)
                    if not b: break
                    got += b
                    if len(got) > 200 << 20: raise ValueError("too big")
                n = int(r.headers.get("Content-Length") or 0) + (int(m.group(1)) if m and r.status == 206 else 0)
            if n and len(got) < n: raise OSError(f"cut at {len(got)} of {n}")   # (read(n) ends without a word when the line is cut)
            return bytes(got)
        except urllib.error.HTTPError as e:
            if e.code == 416 and got: got = bytearray()   # (another file there now)
            err = e
        except http.client.IncompleteRead as e: got += e.partial or b""; err = e
        except OSError as e: err = e
    raise err or OSError("nothing came")

def _farida_apk_sync():
    """Her newest build from GitHub's dist/ (like Claude TV's), kept in /data for the tablet to take over the Wi-Fi.
    At most every 30 min, only while she asks; a build that didn't come whole is asked for again in 2 min (three times, then
    every 30 min). Returns the versionCode the NAS holds (0 = none)."""
    try: have = int(json.load(open(FARIDA_APK_INFO)).get("versionCode") or 0) if os.path.exists(FARIDA_APK) else 0
    except (OSError, ValueError): have = 0
    if time.time() - _farida_sync["t"] < (1800 if have and not 0 < _farida_sync.get("bad", 0) <= 3 else 120): return have   # none yet: soon again (the internet may be back after the NAS)
    _farida_sync["t"] = time.time()
    try:
        vj = json.loads(urllib.request.urlopen(
            f"https://raw.githubusercontent.com/{REPO}/main/dist/farida-version.json?t={int(time.time())}", timeout=20).read())
        want, sha = int(vj["versionCode"]), str(vj.get("sha256") or "").lower()
        if want <= have: return have
        data = _gh_whole(f"https://raw.githubusercontent.com/{REPO}/main/dist/farida.apk?t={int(time.time())}")
        if not data.startswith(b"PK"): raise ValueError("not an apk")
        got = hashlib.sha256(data).hexdigest()
        if sha and got != sha: raise ValueError(f"sha256 mismatch for build {want} (GitHub's cache still old?)")
        _farida_sync["bad"] = 0
        with open(FARIDA_APK + ".tmp", "wb") as f: f.write(data)
        os.replace(FARIDA_APK + ".tmp", FARIDA_APK)
        json.dump({"versionCode": want, "at": time.strftime("%F %T"), "size": len(data), "sha256": got}, open(FARIDA_APK_INFO, "w"))
        cam_log(f"farida: build {want} ready on the NAS for the tablet ({len(data) // 1048576} MB)")
        return want
    except Exception as e:
        _farida_sync["bad"] = _farida_sync.get("bad", 0) + 1
        cam_log("farida: couldn't take her new build: " + str(e)[:120])
        return have

_farida_net_c = {"t": 0.0, "v": None}

def _farida_mac(ip=""):
    """The tablet's MAC: who holds her address on the Wi-Fi now (an old holder of it was seen longer ago), else what the NAS learned of her."""
    mac = ""
    if ip and _via_of(ip) == "lan":
        mac = max(((float(d.get("last") or 0), m) for m, d in (_netdev_load().get("devs") or {}).items() if d.get("ip") == ip), default=(0, ""))[1]
    return mac or str(_ftab_load().get("mac") or "").lower()

def _farida_pulled():
    """`house farida net`: what the tablet pulled from the internet, by the plain names of the usage page (its number, today, yesterday, the last days)"""
    mac = _farida_mac(_farida_seen["ip"]); e = next((e for e in _usage_view()["devices"] if mac and mac in [e["mac"]] + e.get("macs", [])), {})
    return json.dumps({"net": _farida_net(_farida_seen["ip"]), **{k: e.get(k) for k in ("today", "yday", "week", "d14")}}, ensure_ascii=False)

def _farida_net(ip="", now=None):
    """What the tablet used of the internet today, MB: the number «استهلاك النت» shows for it, counted by the router (Dec 24: her own count had the
    house's traffic in it too: her updates, the cameras, her pages, all from the NAS; he said «ده المفروض استهلاك انترنت مش wifi traffic … عشان اعرف
    لو التابلت بيسحب نت كتير»). {"mb", "day", "usual": its middle day of the last 7 (0 = too few days yet)}, None = not known. Read again after 4 min."""
    now = now or time.time(); day = time.strftime("%Y-%m-%d", time.localtime(now)); was = _farida_net_c["v"]
    if was and was["day"] == day and 0 <= now - _farida_net_c["t"] < 240: return was
    try:
        mac = _farida_mac(ip)
        if not mac: return None
        def of(path):
            try:
                with open(path) as fh: return json.load(fh).get("days") or {}
            except (OSError, ValueError): return {}
        tot, labs = of(USAGE), of(USAGE_NAMES)
        if day not in tot and day not in labs: return None   # nothing read from the router today (yet)
        used = lambda d: max(sum((tot.get(d) or {}).get(mac) or [0, 0]), sum(((labs.get(d) or {}).get(mac) or {}).values())) / 1e6
        past = sorted(x for x in (used(time.strftime("%Y-%m-%d", time.localtime(now - i * 86400))) for i in range(1, 8)) if x >= 1)
        v = {"mb": round(used(day), 1), "day": day, "usual": round(past[len(past) // 2]) if len(past) >= 3 else 0}
        _farida_net_c.update(t=now, v=v)
        return v
    except Exception as e:
        cam_log("farida net: " + str(e)[:80]); return None

def _farida_home(ip, v=0, ts="", fc="", tk="", upd=False):
    """Her clock's data. The first ask waits for the weather once; after that it refreshes in the background.
    From outside the house she asks over her own Tailscale (100.64/10): that address is no tablet on the Wi-Fi, so it
    never becomes «where she is» for adb (`_farida_seen`); `ts` = her Tailscale's state, said in -diag when it changes."""
    if _via_of(ip) == "lan": _farida_seen.update(t=time.time(), ip=ip, v=int(v or 0))
    else: _farida_ts.update(t=time.time(), v=int(v or 0))
    try: _farida_hb_in(fc, tk)
    except Exception: pass
    ts = re.sub(r"[^A-Za-z]", "", str(ts or ""))[:16]
    if ts and ts != _farida_ts["state"]:
        _farida_ts["state"] = ts
        diag(f"farida: her Tailscale is {ts} (asked over {_via_of(ip)})")
    if _wx["data"] is None: _wx_refresh()
    else: threading.Thread(target=_wx_refresh, daemon=True).start()
    if upd and time.time() - _farida_sync["asked"] > 60:   # Dec 22: his tap on her build number: GitHub now, not in 30 min
        _farida_sync.update(asked=time.time(), t=0.0); diag("farida: he tapped her build number: looking for a new build now")
    threading.Thread(target=_farida_apk_sync, daemon=True).start()
    try: app = int(json.load(open(FARIDA_APK_INFO)).get("versionCode") or 0) if os.path.exists(FARIDA_APK) else 0
    except (OSError, ValueError): app = 0
    with _wx_lock: wx, at = _wx["data"], _wx["at"]
    return {"t": time.time(), "weather": wx, "wx_at": at, "app": app, "net": _farida_net(ip),
            "cams": [{"n": c["name"], "l": c["label"]} for c in _portal_cams()]}

def _farida_paired(key, ip, first=True):
    """Trust on first use: the first tablet that asks with its own random key is the one (its hash kept here); any other
    key is refused, so another device on the Wi-Fi can't read the cameras' links. `house farida pair` frees the place."""
    key = str(key or "")
    if not re.fullmatch(r"[0-9a-f]{32,128}", key): return False
    h = hashlib.sha256(key.encode()).hexdigest()
    with _farida_lock:
        try:
            with open(FARIDA_FILE) as fh: d = json.load(fh)
        except (OSError, ValueError): d = {}
        if not d.get("key"):
            if not first: return False   # (over Tailscale: never the first to pair)
            with open(FARIDA_FILE, "w") as fh: json.dump({"key": h, "at": time.strftime("%F %T"), "ip": ip}, fh)
            diag(f"farida: paired with the tablet at .{str(ip).rsplit('.', 1)[-1]}")
            return True
        import hmac
        return hmac.compare_digest(str(d["key"]), h)

def _farida_cams(ip):
    """The cameras for her live view, the same links Claude TV gets (the NAS's relay on the home network)."""
    try:
        with open(RTSP_FILE) as fh: urls = json.load(fh) or {}
    except (OSError, ValueError): urls = {}
    labels, off = {c["name"]: c["label"] for c in _portal_cams()}, _off_cams()
    pick = sorted([(n, u) for n, u in (urls.items() if isinstance(urls, dict) else []) if u and n not in off and (not labels or n in labels)],
                  key=lambda x: _cam_key(x[0]))[:MAX_TILES]
    lan = lan_ip(ip)
    out = []
    for n, u in pick:
        try: u2 = _tv_url(u, lan)
        except OSError: continue
        out.append({"n": n, "l": labels.get(n) or n, "lo": u2, "hi": _hi(u2), "lag": round(RING_LAG.get(n, 0) + LIVE_TV_EXTRA, 1)})
    return out

# ---- Farida 2, phase 1 (Dec 19): she talks like the call's فريدة, face to face, through the NAS ----
# All on FACE_PORT, the home Wi-Fi only, and only for the paired tablet (X-Farida-Key, like /farida/cams.json):
#   GET  /farida/conf.json   → {"key","voice","lang","call","v"}: what the phone app sent over the Wi-Fi (its Gemini key,
#                              the voice, the language, the name he likes to be called); v bumps on each change
#   GET  /farida/hb          → the newest heartbeat (the phone's /cc/out/hb) + "u": the usage view the phone would have
#   POST /farida/cmd         {"id","text","said"} → the same as the phone's dial-call send_command (a text command for
#                              Claude); its answer comes back on /farida/out, not as a call to his phone
#   POST /farida/devices     the JSON of a phone's «devices» command → the same handler, answered here (the -st JSON)
#   GET  /farida/out?since=  → [{"id","t","kind":"answer"|"report","text"}]: answers to her commands, and the house's
#                              reports while she listens (polled in the last 2 min); RAM only, 30 min
FARIDA_CONF = "/data/farida_conf.json"   # mode 600; written only when it changes (NVMe first)
FARIDA_OUT_KEEP, FARIDA_LISTENS = 1800, 120
_fout = {"q": collections.deque(maxlen=200), "polled": 0.0, "ids": {}, "lock": threading.Lock()}
_fgate_said = {}
_fasked = {}   # her requests that were let in: path → when the last one came (RAM, for «is she alive?»)
_fhb_u = {"t": 0.0, "u": None}

def _via_of(ip):   # how a client reached the LAN server: "ts" for Tailscale (100.64/10), else the home Wi-Fi
    try: x, y = (int(v) for v in str(ip).split(".")[:2])
    except ValueError: return "lan"
    return "ts" if x == 100 and 64 <= y <= 127 else "lan"

def _farida_gate(path, ip, key):
    """None when the paired tablet asks on the home Wi-Fi or over Tailscale (her own node «farida-tablet», Dec 19: she
    goes out of the house with him), else (403, body). Over Tailscale she must be paired already (no first-use pairing
    from there) and the cameras' links stay home Wi-Fi only (their relay listens on the LAN address alone). The refusal
    is logged once in 10 min per address and path, with the address's last number only and never the key.
    A person event's clip (build 22, "/farida/event.mp4": one path for every id) stays home Wi-Fi only too."""
    ts = _via_of(ip) != "lan"
    if ts and path in ("/farida/cams.json", "/farida/event.mp4", "/farida/whisper", "/farida/voice"): why, body = "not the home Wi-Fi", {"error": "home Wi-Fi only"}
    elif not _farida_paired(key, ip, first=not ts): why, body = "not the paired tablet", {"error": "not paired"}
    else:
        now, last = time.time(), max(_fasked.values(), default=0)
        if last and now - last > 300:   # Dec 23 «بتقفل لوحدها»: her silences are said here, whatever she remembers of them herself
            if str(_fdiag["dev"].get("on", "")) != "0" and not _fprob["closed"] and "gone" not in _fprob["open"]: _fprob_once("gone", "net", "التابلت مش بيرد", f"غاب {_ar_span(now - last)} ورجع.", now); _fprob["ok"][-1]["at"] = int(last)
            diag(f"farida: a word from her app after {round((now - last) / 60)} min of silence (since {time.strftime('%H:%M', time.localtime(last))}, "
                 + ("the screen was off)" if str(_fdiag["dev"].get("on", "")) == "0" else "the screen was on)"))
        if len(_fasked) < 40 or path in _fasked: _fasked[path[:32]] = now
        return None
    k = (ip, path, why)
    if time.time() - _fgate_said.get(k, 0) > 600:
        _fgate_said[k] = time.time()
        diag(f"farida: refused {path[:24]} to .{str(ip).rsplit('.', 1)[-1]} ({why})")
    return 403, body

def _farida_ping():
    """`house farida ping` (Dec 23: her app went quiet after an update and nothing could tell off from frozen): is the tablet on the
    Wi-Fi (a port that refuses at once, or an answer to a ping = its system is awake; silence = off or its Wi-Fi asleep), and her last requests"""
    ip = str((_ftab_load() or {}).get("ip") or _farida_seen.get("ip") or ""); out = {"ip": ip, "ports": {}}
    for port in (5555, 9) if ip else ():
        t0 = time.time()
        try:
            with socket.create_connection((ip, port), timeout=2): x = "open"
        except ConnectionRefusedError: x = "refused"
        except OSError as e: x = "silent" if isinstance(e, TimeoutError) else type(e).__name__ + " " + str(getattr(e, "errno", ""))
        out["ports"][str(port)] = f"{x} {int((time.time() - t0) * 1000)} ms"
    if ip:
        try: out["ping"] = (re.search(r"(\d+)% packet loss", subprocess.run(["ping", "-c", "3", "-W", "1", ip], capture_output=True, text=True, timeout=8).stdout) or ["", "?"])[1] + "% lost"
        except (OSError, subprocess.SubprocessError) as e: out["ping"] = type(e).__name__
    now = time.time(); out["asked_ago_s"] = {k.replace("/farida/", ""): int(now - v) for k, v in sorted(_fasked.items(), key=lambda x: -x[1])[:14]}
    return json.dumps(out, ensure_ascii=False)

# ---- build 22 (Dec 20, he said «وانا بره البيت لو تم رصد شخص فريده توريني صوره من الكاميرا عالشاشه للحظه اللي فيها
# الشخص / ولو جوه البيت تعرضلي الفيديو»): the cameras' person / face events on her screen. Each new event clip that
# watch_faces() collects becomes one item here, in RAM only (NVMe first: nothing is written per event): its moment, its
# camera, a still of that moment (JPEG bytes in memory, never a file) and where in the clip the person shows
# (from..till). Away (Tailscale) she shows the still; at home she plays the clip natively, fetched from the home Wi-Fi
# only (like the cameras' links). A clip's file name never leaves the NAS: she knows an event by its random id.
#   GET /farida/events?since=<t>  → {"now", "items": [{"id","t","at","cam","label","jpg","vid","from","till"}]}: what was
#                                   added after t (NAS time; 0 = all kept), oldest first, the newest 20 at most
#   GET /farida/event/<id>.jpg    → the still (404 unknown / expired, 503 no still)       home Wi-Fi + Tailscale
#   GET /farida/event/<id>.mp4    → the whole clip (404 unknown / gone)                    home Wi-Fi only
# ≤ 40 items, ≤ 6 h. It never touches /farida/out's «she listens». `house farida events` = counts only; `events off|on`
# = FEV_OFF, the kill switch (off = nothing collected, nothing served).
FEV_OFF = "/data/farida_ev_off"
# build 23 (Dec 20 «لما ادوس عالكاميرات من بره البيت يجيبلي مكان الفيديوهات صوره بدل فيديو و تكون لحظيه عشان نوفر ال
# bandwidth»): away, her «Cameras» shows each camera as a still refreshed every few seconds (`_cam_jpeg`, 640 px, RAM only)
FARIDA_STILL_EVERY = 4
FEV_KEEP, FEV_MAX, FEV_FEED, FEV_DUP, FEV_JPG_MAX = 6 * 3600, 40, 20, 45, 1000 * 1000
_fev = {"q": collections.deque(maxlen=FEV_MAX), "asked": 0.0, "via": "", "add": 0, "dup": 0, "old": 0, "err": 0,
        "last_t": 0.0, "said": 0.0, "lock": threading.Lock()}
_FEV_NAME = re.compile(r"[A-Za-z0-9_.-]+\.mp4")

def _fev_num(x):   # a time from a clip's json: plain seconds, else None (NaN / inf / text / ms fail)
    try: v = float(x)
    except (TypeError, ValueError, OverflowError): return None
    return v if 0 < v < 1e11 else None

def _fev_prune(now):   # (under _fev["lock"]) items older than 6 h go; the deque is in the order of t
    q = _fev["q"]
    while q and now - q[0]["t"] > FEV_KEEP: q.popleft()

def _fev_dup(cam, at):
    """(under the lock) a kept item of that camera is the same event (≤ 45 s apart). Any of them, not only the newest:
    the same for clips in time order, and clips of one batch may come out of it (a face clip, another event's, then
    the person clip of the first: the newest alone let that one in twice)."""
    return any(x["cam"] == cam and abs(x["at"] - at) <= FEV_DUP for x in _fev["q"])

def _fev_fail(why):
    """A failure says why on -diag, once an hour at most; a clip's name is masked (they never leave the NAS)."""
    now = time.time()
    with _fev["lock"]:
        if now - _fev["said"] < 3600: return
        _fev["said"] = now
    diag("farida events: " + re.sub(r"[^\s/'\"]*\.mp4", "<clip>", str(why))[:200])

def _fev_still(fp, off):
    """One JPEG of the clip at `off` s, through a pipe into memory (never a file). → (bytes, "") or (b"", why)"""
    try:
        r = subprocess.run(["nice", "-n", "12", "ffmpeg", "-v", "error", "-ss", f"{max(0.0, off):.2f}", "-i", fp, "-frames:v", "1",
                            "-vf", "scale=1280:-2", "-q:v", "5", "-f", "mjpeg", "pipe:1"], capture_output=True, timeout=20)
    except Exception as e: return b"", f"ffmpeg: {type(e).__name__}"
    b = r.stdout if isinstance(r.stdout, bytes) else b""
    if b[:2] == b"\xff\xd8" and len(b) < FEV_JPG_MAX: return b, ""
    err = (r.stderr if isinstance(r.stderr, bytes) else b"").decode("utf-8", "replace").strip().splitlines()
    return b"", (f"ffmpeg exit {r.returncode}: " if r.returncode else "ffmpeg: ") + \
        (err[-1][:120] if err else f"{len(b)} bytes, not a JPEG under 1 MB" if b else "no picture")

def _farida_ev_add(name):
    """One new event clip (a name the face script gave watch_faces) → one item for her screen. → "add", "dup" (the same
    event of that camera is kept already), "old" (its moment is over 6 h ago: a backlog after a restart is never «someone
    is here» on her screen), "err" (no clip / no json / a json that can't be read) or "" (not a clip's name). Holds the
    lock only around the deque, never around ffprobe / ffmpeg."""
    name = str(name if name is not None else "").strip()
    if not _FEV_NAME.fullmatch(name): return ""
    fp = os.path.join(CLIPS, name); jp = fp[:-4] + ".json"
    try:
        with open(jp, encoding="utf-8") as fh: m = json.load(fh)
        if not isinstance(m, dict): raise ValueError("its json is no object")
        mt = os.path.getmtime(fp)   # (the clip itself is there)
    except (OSError, ValueError) as e:
        with _fev["lock"]: _fev["err"] += 1
        _fev_fail(f"a clip or its json is missing / unreadable ({type(e).__name__})"); return "err"
    cam = re.sub(r"[^\w .-]", "", str(m.get("camera") or ""))[:40]
    start, end, ev, ev_end = (_fev_num(m.get(k)) for k in ("start", "end", "event", "event_end"))
    try: dur = float(_probe(fp).get("duration") or 0)
    except (TypeError, ValueError, OverflowError): dur = 0.0
    if not 0 < dur < 86400: dur = 0.0   # (NaN fails too)
    if not dur and start and end and end > start: dur = end - start
    if not start: start = mt - (dur or CLIP_PRE + CLIP_POST)   # (every json has it since meta_setup; else as clip_meta)
    if ev is None:   # the moment: a motion-only recording starts with it, an All-day one CLIP_PRE before it
        ev = start + (3 if os.path.exists(MOTION_DONE) else CLIP_PRE)
        if dur and start + dur / 2 < ev: ev = start + dur / 2
    now = time.time()
    with _fev["lock"]:
        _fev_prune(now)
        if now - ev > FEV_KEEP: _fev["old"] += 1; return "old"
        if _fev_dup(cam, ev): _fev["dup"] += 1; return "dup"
    frm = max(0.0, ev - start - 3)   # the clip from 3 s before the moment ...
    if dur:
        if frm > dur - 5: frm = max(0.0, dur - 15)   # (a moment at / past the clip's end: its last seconds)
        till = min(dur, max(frm + 15, (ev_end or ev) - start + 6), frm + 60)   # ... to 6 s after the event (15..60 s)
    else: till = frm + 30
    off = max(0.0, ev - start + 1.0)   # the still: a second into the moment (the middle when that is past the end)
    if dur and off >= dur: off = dur / 2
    try:   # Dec 22 «حطلي اللحظه اللي فيها الشخص مش الصوره فاضيه»: the frame where the cameras' eyes see the person best
        best = person_moment(fp, frm, till)
        if best is not None: off = best
    except Exception: pass
    img, why = _fev_still(fp, off)
    try: label = next((str(c.get("label") or "") for c in _portal_cams() if c.get("name") == cam), "")
    except Exception: label = ""
    with _fev["lock"]:
        now = time.time(); _fev_prune(now)
        if _fev_dup(cam, ev): _fev["dup"] += 1; return "dup"   # (another batch took the same event meanwhile)
        t = max(now, _fev["last_t"] + 0.001); _fev["last_t"] = t
        eid = uuid.uuid4().hex[:12]
        while any(x["id"] == eid for x in _fev["q"]): eid = uuid.uuid4().hex[:12]
        _fev["q"].append({"id": eid, "t": t, "at": round(ev, 2), "cam": cam, "label": label, "from": round(frm, 2),
                          "till": round(till, 2), "img": img, "name": name})
        _fev["add"] += 1
        if not img: _fev["err"] += 1
    cam_log(f"farida event: {cam or 'a camera'} at {time.strftime('%H:%M:%S', time.localtime(ev))}, "
            + (f"still {max(1, round(len(img) / 1024))} KB" if img else "no still"))
    if not img: _fev_fail(f"no still of {cam or 'a camera'}: {why}")
    return "add"

def farida_ev_batch(names):
    """watch_faces' new clips → her events, in their own thread (the 10-s loop never waits for ffprobe / ffmpeg).
    Never raises: a bad name is skipped, a failure is counted and said (once an hour)."""
    try:
        for n in list(names or []):
            if os.path.exists(FEV_OFF): return
            try: _farida_ev_add(n)
            except Exception as e:
                with _fev["lock"]: _fev["err"] += 1
                _fev_fail(f"{type(e).__name__}: {e}")
    except Exception as e:
        try: _fev_fail(f"batch: {type(e).__name__}")
        except Exception: pass

def _fev_pub(x, lan):   # what she may see of an item: never its clip's name, never the bytes
    return {"id": x["id"], "t": x["t"], "at": x["at"], "cam": x["cam"], "label": x["label"], "jpg": bool(x["img"]),
            "vid": bool(lan and os.path.isfile(os.path.join(CLIPS, x["name"]))), "from": x["from"], "till": x["till"]}

def _farida_events(since, ip, mix=""):
    """GET /farida/events: the items added after `since` (NAS time, 0 = all kept), oldest first, the newest 20 at most.
    vid only for a read on the home Wi-Fi while the clip is still there. «now» is never older than an item already
    served, and an item added later is always newer than it, so since=now misses nothing and repeats nothing; except
    after the NAS's clock stepped back (more than 5 s behind the newest t): then «now» is the clock itself (her clock
    offset, so each event's age, comes from it), while t still only goes up (her cursor is the newest t she got).
    On the home Wi-Fi also «live» (an event is on now: `_farida_live`) and, asked for with &mix=<id>, «mix» (`_farida_mix`)."""
    try: since = float(since or 0)
    except (TypeError, ValueError, OverflowError): since = 0.0
    if since != since: since = 0.0
    via = _via_of(ip); off = os.path.exists(FEV_OFF); now = time.time()
    with _fev["lock"]:
        _fev_prune(now)
        _fev["asked"], _fev["via"] = now, via
        if _fev["last_t"] - now < 5: now = max(now, _fev["last_t"]); _fev["last_t"] = now
        items = [] if off else [x for x in _fev["q"] if x["t"] > since][-FEV_FEED:]
    out = {"now": now, "items": [_fev_pub(x, via == "lan") for x in items]}
    w = _farida_acts_out()
    if w: out["act"] = w[-1]["id"]   # an order of his phone waits: she reads it at once (Dec 23: it waited up to 20 s, its «done» up to 5 min)
    if via == "lan":
        out["live"] = None if off else _farida_live()
        if re.fullmatch(r"[0-9a-f]{12}", str(mix or "")): out["mix"] = _farida_mix(mix)
    return out

def _fev_get(eid):   # one item by its id (a copy), None when unknown, expired or the kill switch is on (nothing served)
    if os.path.exists(FEV_OFF): return None
    with _fev["lock"]:
        _fev_prune(time.time())
        return next((dict(x) for x in _fev["q"] if x["id"] == eid), None)

# ---- build 73 (Dec 23, he said «الكاميرات مش بتطلع علي farida tablet زي التلفزيون / انا عايزها تبقي بنفس الطريقه /
# الكاميرات بتظهر كلها سوا»): an event on her screen the way the TV shows it, every camera at once. Both only for a read on
# the home Wi-Fi; FEV_OFF stops both; nothing here touches the TV.
#   «live»: {"id","at","last"} while an event is on, else null. A window opens with a camera's start mark (`event_live` keeps
#           the newest in EVLIVE["last"] whatever the TV itself does) and closes by the TV's own times (`_evlive_tick`):
#           EVLIVE_TAIL s after the last start once its clip came (EVLIVE_OVER_MAX s after the clip at most), EVLIVE_NOCLIP s
#           after it when no clip came. None when he turned «الحدث لايف أول ما يبدأ» off. She opens the cameras live, all in
#           one grid (CamsActivity, like Claude TV), and closes them with it.
#   «mix» : {"id","is","till"}: the event on ONE split screen, every camera on one clock: the very file the TV and «الكليبات»
#           get (`_plan`: made once, used again). is = soon | ready | none, till = its length. She plays it from
#           /farida/event/<id>-all.mp4 when she didn't show the event live.
_flive = {"id": "", "at": 0.0, "last": 0.0, "clip": 0.0, "n": 0, "try": None, "lock": threading.Lock()}
FEV_TRY = 25   # s: a pretend event for her alone (`house farida events try`); the TV and the cameras' own events know nothing of it
_fmix = {}   # an event's id → {"is","name","till"} (RAM, under _fev["lock"]; it goes with its event)

def _farida_live(now=None):
    now, L, last = now or time.time(), _flive, float(EVLIVE.get("last") or 0)
    if not cam_set().get("event_live", True): return None
    with L["lock"]:
        if L["try"] and -1 < now - L["try"]["at"] < FEV_TRY: return dict(L["try"])   # (its time is rounded: a few ms ahead at first)
        if last > L["last"]:   # a new start mark
            if L["id"]:   # nobody asked for a while (the tablet was off, or out): a window that would have closed before this start isn't this event's
                clip, gap = L["clip"] or (clip_seen[0] if L["at"] + 25 <= clip_seen[0] <= last else 0), last - L["last"]
                if gap > EVLIVE_NOCLIP or (clip and (gap > EVLIVE_TAIL or last - clip > EVLIVE_OVER_MAX)): L["id"] = ""
            if not L["id"]: L.update(id=uuid.uuid4().hex[:12], at=last, clip=0.0, n=L["n"] + 1)
            L["last"] = last
        if not L["id"]: return None
        if not L["clip"] and clip_seen[0] >= L["at"] + 25: L["clip"] = clip_seen[0]   # its clip came (each comes 30 s after its motion ended: one that came sooner is an older event's)
        quiet = now - L["last"]
        if (quiet > EVLIVE_TAIL or now - L["clip"] > EVLIVE_OVER_MAX) if L["clip"] else quiet > EVLIVE_NOCLIP:
            L["id"] = ""; return None
        return {"id": L["id"], "at": round(L["at"], 2), "last": round(L["last"], 2)}

def _farida_live_try(force=False):
    """`house farida events try [force]`: is the whole way there (an event is on → every camera on her screen → closed with it)? A pretend
    one of FEV_TRY s, for her alone: nothing goes on the TV, no clip, no count. Never in front of somebody (cameras that come up by
    themselves with no event are just what he doesn't want), in a talk, or away from home. How it went: `snl` in her heartbeat."""
    f, t, age = _farida_hbt["fc"], _farida_hbt["tk"], time.time() - _farida_hbt["t"]
    if os.path.exists(FEV_OFF): return "her events are off (events on)"
    if not cam_set().get("event_live", True): return "«الحدث لايف أول ما يبدأ» is off in his app"
    if time.time() - _fev["asked"] > 30 or _fev["via"] != "lan": return "she isn't asking from the home Wi-Fi now"
    if not force and age > 400: return "no word from her lately (force = anyway)"
    if not force and str(f.get("here") or "0") != "0": return "somebody is in front of her (force = anyway)"
    if str(t.get("wake") or "") not in ("asleep", "idle", "offline", "quota", ""): return f"she is busy ({t.get('wake')})"
    with _flive["lock"]:
        now = time.time()
        if _flive["id"]: return "a real event is on now"
        _flive["try"] = {"id": uuid.uuid4().hex[:12], "at": round(now, 2), "last": round(now, 2)}
    diag("farida events: a pretend one for her alone, to see that the way works")
    return f"a pretend event of {FEV_TRY} s, on her screen only; how it went is in her next heartbeat (snl), within 5 min"

def _fmix_set(eid, name="", till=0.0):
    with _fev["lock"]: _fmix[eid] = {"is": "ready" if name else "none", "name": name, "till": round(till, 2)}

def _fmix_name(eid):   # the split screen's file of an event she was told is ready ("" = none; never told to her)
    if os.path.exists(FEV_OFF): return ""
    with _fev["lock"]: return (_fmix.get(eid) or {}).get("name", "")

def _fmix_len(name):
    try: d = float(_probe(os.path.join(CLIPS, name)).get("duration") or 0)
    except (TypeError, ValueError, OverflowError): d = 0.0
    return d if 0 < d < 86400 else 0.0

def _farida_mix(eid):
    """«mix» for one of her events: made already → ready at once; else it is made in its own thread and she asks again."""
    it = _fev_get(eid)
    if not it: return {"id": eid, "is": "none", "till": 0}
    with _fev["lock"]:
        for k in [k for k in _fmix if not any(x["id"] == k for x in _fev["q"])]: del _fmix[k]
        m = _fmix.get(eid)
        if m and m["name"] and not os.path.isfile(os.path.join(CLIPS, m["name"])): m = None   # (made again since, under another name)
        if m is None: m = _fmix[eid] = {"is": "soon", "name": "", "till": 0}; go = True
        else: go = False
    if go: threading.Thread(target=_fmix_make, args=(eid, it["name"]), daemon=True).start()
    return {"id": eid, "is": m["is"], "till": m["till"]}

def _fmix_make(eid, name):
    """The whole event of her clip `name` on one split screen, as `_clip_round` makes it for the TV: the clips of the other
    cameras the motion went to are waited for, and while the TV shows its clips nothing is made beside it (that round makes
    the same split screen: it is taken the moment it is there)."""
    try:
        t0, t1, cam = clip_meta(name); t_start = time.time()
        while True:
            mix = _existing_mix(t0, t1, {cam}, [name])
            busy = time.time() - clip_seen[0] < GATHER_QUIET or _motion_pending() or clip_busy.locked()
            if mix or not busy or time.time() - t_start > GATHER_MOTION_MAX: break
            time.sleep(3)
        if not mix:
            near = []
            for f in os.listdir(CLIPS):
                if not f.endswith(".mp4") or f.startswith(("mix-", "rng-", "mem-")) or not os.path.exists(os.path.join(CLIPS, f[:-4] + ".json")): continue
                try:
                    if f == name or abs(os.path.getmtime(os.path.join(CLIPS, f)) - t1) < 900: near.append((f, *clip_meta(f)))
                except (OSError, ValueError): continue
            group = next((g for g in overlap_groups(near) if any(x[0] == name for x in g)), [(name, t0, t1, cam)])
            got = _plan([x[0] for x in group])
            files = next((p for p, _n in got if p), [])
            mix = files[0] if len(files) == 1 and (files[0].startswith("mix-") or len(_active_cams()) < 2) else ""   # (one clip alone isn't «all the cameras», unless there is only one)
        till = _fmix_len(mix) if mix else 0.0
        _fmix_set(eid, mix if till else "", till)
    except Exception as e:
        _fmix_set(eid); _fev_fail(f"split screen: {type(e).__name__}: {e}")

def _fev_view():
    """`house farida events`: counts only (never a clip's name, a picture or a camera link)."""
    now = time.time()
    with _fev["lock"]:
        _fev_prune(now); q = list(_fev["q"])
        v = {"kept": len(q), "with_still": sum(1 for x in q if x["img"]),
             "newest_min": round((now - q[-1]["t"]) / 60, 1) if q else None,
             "asked_s": int(now - _fev["asked"]) if _fev["asked"] else None, "via": _fev["via"],
             "add": _fev["add"], "dup": _fev["dup"], "old": _fev["old"], "err": _fev["err"],
             "all": {k: sum(1 for m in _fmix.values() if m["is"] == k) for k in ("soon", "ready", "none")}}
    v["live"] = {"on": bool(_flive["id"]), "n": _flive["n"], "last_min": round((now - EVLIVE["last"]) / 60, 1) if EVLIVE.get("last") else None}
    v["off"] = os.path.exists(FEV_OFF)
    return v

def _farida_conf():
    try:
        with open(FARIDA_CONF, encoding="utf-8") as fh: c = json.load(fh)
        if not isinstance(c, dict): c = {}
    except (OSError, ValueError): c = {}
    num = lambda x: int(x or 0) if str(x or 0).isdigit() else 0
    return {"key": str(c.get("key") or ""), "voice": str(c.get("voice") or "Kore"), "lang": "en" if c.get("lang") == "en" else "ar",
            "call": str(c.get("call") or ""), "enroll": num(c.get("enroll")),
            "forget": [str(x) for x in c.get("forget") or [] if isinstance(x, str)][-50:], "v": num(c.get("v")),
            "meet": _meet_clean(c.get("meet"))}

def _meet_clean(m):
    """24.15: his phone's «اتعرفي على وشه» for someone (not him): {at, id, name, who, how, role} or None"""
    if not isinstance(m, dict) or not str(m.get("at") or "").isdigit(): return None
    pid = str(m.get("id") or "")
    if pid and not re.fullmatch(r"[A-Za-z0-9_\-]{1,64}", pid): return None
    return {"at": int(m["at"]), "id": pid, "name": re.sub(r"[\x00-\x1f<>\"]", "", str(m.get("name") or "")).strip()[:40],
            "who": _farida_txt(m.get("who"), 200), "how": _farida_txt(m.get("how"), 300), "role": "family" if m.get("role") == "family" else "guest"}

def _farida_conf_set(conf):
    """The phone's settings for her (only ever from the phone over the Wi-Fi). An empty key clears the key. Returns the
    version she will see; the file is written only when something changed."""
    conf = conf if isinstance(conf, dict) else {}
    key = str(conf.get("key") or "").strip()
    if key and not re.fullmatch(r"[A-Za-z0-9_\-.]{10,200}", key): raise ValueError("مفتاح Gemini شكله مش مظبوط")
    new = {"key": key, "voice": re.sub(r"[^A-Za-z]", "", str(conf.get("voice") or ""))[:30] or "Kore",
           "lang": "en" if conf.get("lang") == "en" else "ar", "call": re.sub(r"[\x00-\x1f<>\"]", "", str(conf.get("call") or "")).strip()[:40]}
    # «عرّفها عليّا» (phase 2): the phone's time he pressed it; the tablet takes the next clear face as his within 3 min.
    # A phone clock more than 10 min off the NAS's is replaced by the NAS's own time (her 3-min window must hold).
    enroll = conf.get("enroll")
    if enroll is not None:
        try: enroll = int(float(enroll))
        except (TypeError, ValueError): raise ValueError("وقت التعريف مش مظبوط")
        if enroll > 0 and abs(enroll - time.time()) > 600: enroll = int(time.time())
    with _farida_lock:
        cur = _farida_conf()
        new["enroll"] = cur["enroll"] if enroll is None else max(0, enroll)   # a plain send keeps the last one (old by then)
        new["forget"], new["meet"] = cur["forget"], cur["meet"]
        if all(cur[k] == new[k] for k in new): return cur["v"], False
        new["v"] = cur["v"] + 1
        _farida_conf_write(new)
    diag(f"farida conf v{new['v']}: key {'set' if key else 'cleared'}, voice {new['voice']}, {new['lang']}" + (", enroll" if enroll else ""))
    return new["v"], True

def _farida_conf_write(new):   # (under _farida_lock) mode 600, atomic
    if "tune" not in new:   # 24.7: his tune stays when the key / voice / enroll change
        t = _farida_tune()
        if t: new = dict(new, tune=t)
    _write600(FARIDA_CONF, new)

def _write600(path, obj):
    tmp = path + ".tmp"
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as fh: json.dump(obj, fh, ensure_ascii=False, separators=(",", ":"))
    os.chmod(tmp, 0o600); os.replace(tmp, path)

# ---- her Gemini models (build 23, Dec 20): the tablet named Google's models itself (the name check's
# gemini-2.5-flash-lite …, Live's native-audio …), so a model Google retired or renamed silenced her until a new APK.
# Now the NAS reads Google's list once a day (and at start when it knows none) with the house's Gemini key (the one it
# keeps for her in /data/farida_conf.json) and picks hers; GET /farida/conf.json hands them to her as
# "models": {"check": [...], "live": [...], "at": epoch s} (empty lists, at 0 = none known yet: her own defaults).
# RAM + one small file (/data/gemini_models.json, written only when the lists change: a day apart at least); no internet
# = the last good lists; conf.json never waits for Google (a background thread). The key, and the URL that carries it,
# never reach a log: a failure says only its kind or its HTTP code.
GMODELS_FILE = "/data/gemini_models.json"
GMODELS_DAY, GMODELS_RETRY, GMODELS_MAX = 86400, 3600, 6
_gmod = {"check": [], "live": [], "at": 0, "file": None, "loaded": False, "try": 0.0, "busy": False, "err": "", "lock": threading.Lock()}
_GMOD_NAME = re.compile(r"[a-z0-9][a-z0-9.-]{2,80}")
_GMOD_NOT_TEXT = ("tts", "image", "embedding", "live", "audio")   # a check writes text (exp-image is «image»)

def _gmod_ok(names):   # a list from Google or from our file: plain model names only, no repeats, ≤ 6
    out = []
    for n in names if isinstance(names, list) else []:
        if isinstance(n, str) and _GMOD_NAME.fullmatch(n) and n not in out: out.append(n)
    return out[:GMODELS_MAX]

def _gmod_ver(n):   # gemini-2.5-flash → 2.5; an alias with no number (gemini-flash-latest) → 0
    m = re.search(r"(?:^|-)(\d+(?:\.\d+)?)(?=-|$)", n)
    return float(m.group(1)) if m else 0.0

def _gmod_pick(listing):
    """Google's ListModels JSON → {"check": [...], "live": [...]}, or None when it holds no list of models. Names lose
    «models/» and must be /^[a-z0-9][a-z0-9.-]{2,80}$/. check (her name check while the NAS's ears are down):
    generateContent models with «flash» in the name that write text (not tts / image / embedding / live / audio),
    flash-lite first, then the «-latest» aliases (Google moves them along), then the newest version, a stable one before
    its previews; at most 6, of them at most 4 flash-lite while 2 others are there (each model has its own free quota).
    live (her talks): bidiGenerateContent models, native-audio first, then the newest; at most 6."""
    models = listing.get("models") if isinstance(listing, dict) else None
    if not isinstance(models, list): return None
    seen, check, live = set(), [], []
    for i, m in enumerate(models):
        if not isinstance(m, dict): continue
        n = str(m.get("name") or "")
        n = n[7:] if n.startswith("models/") else n
        how = m.get("supportedGenerationMethods")
        if n in seen or not _GMOD_NAME.fullmatch(n) or not isinstance(how, list): continue
        seen.add(n)
        pre = 1 if re.search(r"preview|(?:^|-)exp", n) else 0
        if "generateContent" in how and "flash" in n and not any(x in n for x in _GMOD_NOT_TEXT):
            check.append(((0 if "flash-lite" in n else 1, 0 if n.endswith("-latest") else 1, -_gmod_ver(n), pre, i), n))
        if "bidiGenerateContent" in how:
            live.append(((0 if "native-audio" in n else 1, -_gmod_ver(n), pre, i), n))
    check = [n for _, n in sorted(check)]
    lite, rest = [n for n in check if "flash-lite" in n], [n for n in check if "flash-lite" not in n]
    return {"check": (lite[:GMODELS_MAX - min(2, len(rest))] + rest)[:GMODELS_MAX], "live": [n for _, n in sorted(live)][:GMODELS_MAX]}

def _gmod_fetch(key, timeout=30):
    """One read of Google's model list (≤ 3 pages). → (the pick, "") or (None, why): why is a kind or an HTTP code only."""
    models, tok = [], ""
    for _ in range(3):
        url = ("https://generativelanguage.googleapis.com/v1beta/models?key=" + urllib.parse.quote(key, safe="") + "&pageSize=1000"
               + ("&pageToken=" + urllib.parse.quote(tok, safe="") if tok else ""))
        try:
            with urllib.request.urlopen(url, timeout=timeout) as r: o = json.load(r)
        except urllib.error.HTTPError as e:
            e.close(); return None, f"HTTP {e.code}"
        except Exception as e: return None, type(e).__name__
        if not isinstance(o, dict) or not isinstance(o.get("models"), list): return None, "not a list of models"
        models += o["models"]
        tok = str(o.get("nextPageToken") or "")
        if not tok: break
    return _gmod_pick({"models": models}), ""

def _gmod_load():   # (under _gmod["lock"]) the last good lists from the file, once
    if _gmod["loaded"]: return
    _gmod["loaded"] = True
    try:
        with open(GMODELS_FILE, encoding="utf-8") as fh: d = json.load(fh)
    except (OSError, ValueError): return
    if not isinstance(d, dict): return
    at = d.get("at")
    _gmod.update(check=_gmod_ok(d.get("check")), live=_gmod_ok(d.get("live")),
                 at=int(at) if isinstance(at, (int, float)) and not isinstance(at, bool) and 0 < at < 4e9 else 0)
    _gmod["file"] = (_gmod["check"], _gmod["live"])

def _gmod_due(now):   # (under the lock) none known, or a day since the last good list; a failed read waits an hour
    if _gmod["busy"] or now - _gmod["try"] < GMODELS_RETRY: return False
    return not (_gmod["check"] or _gmod["live"]) or now - _gmod["at"] >= GMODELS_DAY

def gemini_models_refresh(claimed=False):
    """When due: Google's list, read with the house's Gemini key → her models (RAM; the file only when they changed).
    Never raises. → True when Google was asked. claimed = the caller already marked it busy (_gmod_kick)."""
    now = time.time()
    if not claimed:
        with _gmod["lock"]:
            _gmod_load()
            if not _gmod_due(now): return False
            _gmod["busy"] = True
    try:
        key = _farida_conf().get("key") or ""
        if not key: _gmod["err"] = "no Gemini key from the phone yet"; return False
        _gmod["try"] = now
        got, why = _gmod_fetch(key)
        if got is not None and not (got["check"] or got["live"]): got, why = None, "none of hers in Google's list"
        if got is None:
            if why != _gmod["err"]: diag(f"farida models: Google's list not read ({why}); the last good ones stay")
            _gmod["err"] = why; return True
        with _gmod["lock"]:
            new = (got["check"], got["live"]) != (_gmod["check"], _gmod["live"])
            _gmod.update(check=got["check"], live=got["live"], at=int(now), err="")
            write = (got["check"], got["live"]) != _gmod["file"]
        if write:   # (NVMe first: only a change, and a good read is a day apart at least)
            tmp = GMODELS_FILE + ".tmp"
            with open(tmp, "w", encoding="utf-8") as fh: json.dump({"check": got["check"], "live": got["live"], "at": int(now)}, fh)
            os.replace(tmp, GMODELS_FILE)
            _gmod["file"] = (got["check"], got["live"])
        if new: diag("farida models: check " + ", ".join(got["check"]) + " | live " + ", ".join(got["live"]))
        return True
    except Exception as e:
        _gmod["err"] = type(e).__name__; return True
    finally: _gmod["busy"] = False

def _gmod_kick(has_key):
    """/farida/conf.json was asked: Google's list read in the background when due (conf.json never waits for it)"""
    if not has_key: return
    with _gmod["lock"]:
        _gmod_load()
        if not _gmod_due(time.time()): return
        _gmod["busy"] = True   # (taken here: two quick asks never start two reads)
    try: threading.Thread(target=gemini_models_refresh, args=(True,), daemon=True).start()
    except Exception: _gmod["busy"] = False

def _gmod_view():
    """her models as /farida/conf.json gives them: {"check": [...], "live": [...], "at": epoch s of the last good read}"""
    with _gmod["lock"]:
        _gmod_load()
        return {"check": list(_gmod["check"]), "live": list(_gmod["live"]), "at": int(_gmod["at"])}

def _gmod_state():   # `house farida state`: the lists, when, and the last failure's kind (never the key)
    v = _gmod_view()
    v.update(err=_gmod["err"], tried_ago_s=int(time.time() - _gmod["try"]) if _gmod["try"] else None)
    return v

def gemini_models_loop():
    time.sleep(90)   # (after the start's rush)
    while True:
        try: gemini_models_refresh()
        except Exception: pass
        time.sleep(1800)

# Dec 22 («المودل مختلف تماما عن فريده اللي عالموبايل»; he heard both and said try the fast one): which of Gemini's live
# voices the tablet talks with first. `house farida voice fast | phone | -`: written only then; the tablet takes it at its
# next settings read (≤ 5 min, or `house farida reload`), the others stay behind it for when Google refuses one.
FARIDA_VOICE = "/data/farida_voice.json"
FARIDA_VOICES = {"fast": ["gemini-4-live"], "phone": ["gemini-2.5-flash-native-audio-preview-09-2025"]}
def _farida_voice():
    try:
        with open(FARIDA_VOICE) as fh: v = json.load(fh).get("voice")
    except (OSError, ValueError, AttributeError): v = None
    return v if v in FARIDA_VOICES else ""

def farida_voice_set(v):
    if v not in ("", "-", *FARIDA_VOICES): return "voice takes fast (gemini-4-live), phone (the call's) or - (the tablet's own order)"
    if v in FARIDA_VOICES: _write600(FARIDA_VOICE, {"voice": v})
    elif v == "-":
        try: os.remove(FARIDA_VOICE)
        except OSError: pass
    return json.dumps({"voice": _farida_voice() or "the tablet's own order", "first": FARIDA_VOICES.get(_farida_voice(), []), "taken": "at her next settings read (≤ 5 min), or at once with `house farida reload`"}, ensure_ascii=False)

def _farida_conf_out():
    """GET /farida/conf.json: her settings from the phone + (build 23) "models": her Gemini models, picked here from
    Google's list (never waits for Google), and "hear": {"v": 2} (her ears on the NAS take mu-law and `wait`, and say
    `name` / `why`: farida_hear_in)"""
    c = _farida_conf()
    _gmod_kick(bool(c["key"]))
    c["models"], c["hear"] = _gmod_view(), {"v": 2}
    c["tune"], c["acts"] = _farida_tune(), _farida_acts_out()   # 24.7: his phone's tune and commands
    try: c["name"] = farida_name.conf_out()   # Dec 22: a recording session for her mic; her name model's version
    except Exception: pass
    if _farida_voice(): c["talk"] = {"models": FARIDA_VOICES[_farida_voice()]}
    c["apps"] = farida_apps.version()   # Dec 23: changes when the list of the tablet's apps does (Apps.java then asks /farida/apps.json)
    try: c.update(farida_meet.conf())   # build 85: "meeting" = the newest one (how she hears that its summary is ready), "meet_del" = those he deleted ("meet" is another thing: a face she should learn, 24.15)
    except Exception: pass
    return c

def _farida_listens():
    return time.time() - _fout["polled"] < FARIDA_LISTENS

def _farida_out_add(kind, text, cid=""):
    with _fout["lock"]:
        _fout["q"].append({"id": str(cid or ""), "t": time.time(), "kind": kind, "text": str(text or "")[:2500]})

def _farida_out(since):
    now = time.time()
    with _fout["lock"]:
        _fout["polled"] = now
        while _fout["q"] and now - _fout["q"][0]["t"] > FARIDA_OUT_KEEP: _fout["q"].popleft()
        return [dict(x) for x in _fout["q"] if x["t"] > since]

def _his_words(c, said):
    """The phone's send_command (app.js): his own words go along with the model's request, the same sentence."""
    his = re.sub(r"\s+", " ", str(said or "").strip())
    return f"{c}\n(كلامه زي ما اتكتب أوتوماتيك، ممكن تكون فيه كلمات متسمعة غلط فاعتمد على الطلب اللي فوق لو اختلفوا: «{his[-600:]}»)" if his and his not in c else c

def farida_cmd_in(obj):
    """POST /farida/cmd: what the phone's dial-call send_command makes the NAS do (a text command → handle()), with the
    tablet as its origin. → (code, body) at once; a repeat of the same id runs once."""
    if not isinstance(obj, dict): return 400, {"error": "not json"}
    cid, text = str(obj.get("id") or "")[:80], str(obj.get("text") or "").strip()[:4000]
    if not cid or not text: return 400, {"error": "id and text needed"}
    now = time.time()
    with _fout["lock"]:
        for k in [k for k, t in _fout["ids"].items() if now - t > FARIDA_OUT_KEEP]: _fout["ids"].pop(k, None)
        if cid in _fout["ids"]: return 200, {"ok": True, "id": cid, "dup": True}
        _fout["ids"][cid] = now
    threading.Thread(target=handle, args=(_his_words(text, obj.get("said")),), kwargs={"origin": "farida", "cid": cid}, daemon=True).start()
    diag(f"farida cmd {cid}"); return 200, {"ok": True, "id": cid}

def farida_devices_in(obj):
    """POST /farida/devices: the phone's «devices» command run by the same handler; its -st answer comes back here."""
    if not isinstance(obj, dict): return 400, {"error": "not json"}
    rid = "f-dev-" + uuid.uuid4().hex[:10]; got, ev = {}, threading.Event()
    def out(p):
        if isinstance(p, dict) and p.get("id") == rid: got.update(p); ev.set()   # (the desk's «-go» stays out)
    threading.Thread(target=devices, args=({"id": rid, "kind": "devices", "command": json.dumps(obj, ensure_ascii=False), "_farida": True},),
                     kwargs={"out": out}, daemon=True).start()
    if not ev.wait(120 if obj.get("op") in ("act", "farida_kid_play") else 25): return 504, {"id": rid, "kind": "devices", "error": "الـ NAS لسه مارَدّش"}
    return 200, got

def _farida_hb():
    items = ntfy.kept("hb", 0)
    hb = dict(items[-1]["m"]) if items and isinstance(items[-1]["m"], dict) else {}
    if time.time() - _fhb_u["t"] > 120:
        try: _fhb_u.update(u=_usage_view(), t=time.time())
        except Exception as e: _fhb_u.update(u=None, t=time.time()); print("farida hb usage:", e, flush=True)
    hb["u"] = _fhb_u["u"]
    return hb

# ---- Farida 2, phase 2 (Dec 19): the people she knows, backed up from the tablet ----
# The faces are recognized on the tablet (YuNet + SFace in her page); her store (IndexedDB) is copied here so a reset
# tablet gets them back:
#   GET /farida/people         → [{"id","name","role":"owner"|"family"|"guest","emb":[[128 floats]],"seen_at","met_at","notes":[…]}]
#   PUT|POST /farida/people    the same list (≤ 512 KB) → {"ok", "n", "changed", "forget": [ids dropped]}
# Same gate as the rest (the paired tablet on the home Wi-Fi). /data/farida_people.json mode 600, written only on a change.
# Real names never reach a log: diag says counts only. The phone sees the list (no embeddings) and can forget someone
# (devices ops farida_people / farida_forget, the Wi-Fi only); a forgotten id goes into /farida/conf.json "forget" (v
# bumps) so the tablet drops it too, and a backup still carrying it is stripped of it here.
FARIDA_PEOPLE = "/data/farida_people.json"
FARIDA_PEOPLE_MAX, FARIDA_PEOPLE_N, FARIDA_EMB_N, FARIDA_NOTES_N = 8 * 1024 * 1024, 100, 300, 40   # Dec 22 evening: 300 a person, his safety ceiling («متسألنيش تاني»); 8 MB   # build 18: his 12 looks; build 23: + icons; Dec 22: 24 (all his looks and their pictures: «ملقطش ليا غير صوره واحده»)
FARIDA_ICON_MAX = 11500   # build 23: one 96 px face JPEG per person (base64), for his phone only

# build 18: new looks and seen times come every 10 min now (the phone showed 5 looks and an old «last seen»); they live in
# memory and reach the NVMe at most every 30 min (`_farida_people_save(soft=True)`); any other change is written at once
_FARIDA_MEM = {"list": None, "dirty": False, "wrote": 0.0}

def _farida_people():
    if _FARIDA_MEM["list"] is not None: return json.loads(json.dumps(_FARIDA_MEM["list"]))
    try:
        with open(FARIDA_PEOPLE, encoding="utf-8") as fh: v = json.load(fh)
        return v if isinstance(v, list) else []
    except (OSError, ValueError): return []

def _farida_people_save(lst, soft=False):
    _FARIDA_MEM["list"] = json.loads(json.dumps(lst))
    if soft and time.time() - _FARIDA_MEM["wrote"] < 1800: _FARIDA_MEM["dirty"] = True; return False
    _write600(FARIDA_PEOPLE, lst); _FARIDA_MEM["wrote"] = time.time(); _FARIDA_MEM["dirty"] = False
    return True

def _farida_people_flush():
    """the soft changes held in memory go to the disk (every 30 min from the tablet's own pushes, and at exit)"""
    with _farida_lock:
        if _FARIDA_MEM["dirty"] and _FARIDA_MEM["list"] is not None: _farida_people_save(_FARIDA_MEM["list"])

try:
    import atexit as _ae; _ae.register(lambda: _farida_people_flush())
except Exception: pass

def _farida_soft(a, b):
    """only looks (emb) and seen times differ"""
    strip = lambda L: [{k: v for k, v in p.items() if k not in ("emb", "lk", "seen_at", "icon", "icon_at", "icon_sc")} for p in L]   # (a new icon: soft too)
    return strip(a) == strip(b)

def _farida_txt(x, n):
    return re.sub(r"[\x00-\x1f<>]", " ", str(x or "")).strip()[:n]

_LOOK_K = re.compile(r"[a-z0-9]{2,24}")

def _farida_people_check(lst):
    """The tablet's list, checked and made tidy (floats to 4 decimals). Raises ValueError (English: it's the tablet's code
    that reads it) on a wrong shape."""
    if isinstance(lst, dict) and isinstance(lst.get("people"), list): lst = lst["people"]
    if not isinstance(lst, list): raise ValueError("a list of people expected")
    if len(lst) > FARIDA_PEOPLE_N: raise ValueError(f"more than {FARIDA_PEOPLE_N} people")
    out, ids = [], set()
    def num(x, k):
        if x is None: return 0
        if isinstance(x, (int, float)) and not isinstance(x, bool) and 0 <= x < 1e11: return round(float(x), 3)
        raise ValueError(f"{k}: a time in epoch seconds")
    for i, p in enumerate(lst):
        if not isinstance(p, dict): raise ValueError(f"person {i}: not an object")
        pid = p.get("id")
        if not isinstance(pid, str) or not re.fullmatch(r"[A-Za-z0-9_\-]{1,64}", pid): raise ValueError(f"person {i}: bad id")
        if pid in ids: raise ValueError(f"person {i}: the same id twice")
        ids.add(pid)
        name = re.sub(r"[\x00-\x1f<>\"]", "", str(p.get("name") or "")).strip()[:60]
        if not isinstance(p.get("name"), str) or not name: raise ValueError(f"person {i}: no name")
        if p.get("role") not in ("owner", "family", "guest"): raise ValueError(f"person {i}: role owner|family|guest")
        emb = p.get("emb") or []
        if not isinstance(emb, list) or len(emb) > FARIDA_EMB_N: raise ValueError(f"person {i}: emb = up to {FARIDA_EMB_N} lists")
        clean = []
        for e in emb:
            if not isinstance(e, list) or len(e) != 128 or not all(isinstance(x, (int, float)) and not isinstance(x, bool) and -10 <= x <= 10 for x in e):
                raise ValueError(f"person {i}: each emb is 128 numbers")
            clean.append([round(float(x), 4) for x in e])
        notes = p.get("notes") or []
        if not isinstance(notes, list) or not all(isinstance(n, str) for n in notes): raise ValueError(f"person {i}: notes = a list of texts")
        notes = [re.sub(r"[\x00-\x1f]", " ", n).strip()[:200] for n in notes]
        who, how = p.get("who") or "", p.get("how") or ""
        if not isinstance(who, str) or not isinstance(how, str): raise ValueError(f"person {i}: who / how = texts")
        row = {"id": pid, "name": name, "role": p["role"], "emb": clean, "seen_at": num(p.get("seen_at"), "seen_at"),
               "met_at": num(p.get("met_at"), "met_at"), "notes": [n for n in notes if n][-FARIDA_NOTES_N:],
               "who": _farida_txt(who, 200), "how": _farida_txt(how, 300), "info_at": num(p.get("info_at"), "info_at")}
        lk = p.get("lk")   # 24.10: each look's key (its picture), aligned with emb
        if isinstance(lk, list) and len(lk) == len(clean) and all(isinstance(k, str) and _LOOK_K.fullmatch(k) for k in lk):
            row["lk"] = list(lk)
            bk = p.get("bk")   # Dec 22: their most used looks (the phone's icon is the first one pictured here)
            if isinstance(bk, list): row["bk"] = [k for k in bk[:5] if isinstance(k, str) and k in row["lk"]]
        if p.get("unk") and p["role"] != "owner": row["unk"] = 1   # build 23: a face she kept with no name yet («غير معروف»)
        if p.get("name_at"): row["name_at"] = num(p.get("name_at"), "name_at")
        ic = p.get("icon")   # build 23: a small JPEG of their face (left out quietly when it isn't one)
        if isinstance(ic, str) and 0 < len(ic) <= FARIDA_ICON_MAX and re.fullmatch(r"[A-Za-z0-9+/]+={0,2}", ic):
            try: ok = base64.b64decode(ic, validate=True)[:3] == b"\xff\xd8\xff"
            except Exception: ok = False
            if ok: row.update(icon=ic, icon_at=num(p.get("icon_at"), "icon_at"), icon_sc=round(float(p.get("icon_sc") or 0), 2) if isinstance(p.get("icon_sc"), (int, float)) and not isinstance(p.get("icon_sc"), bool) and 0 <= p.get("icon_sc") <= 1 else 0)
        out.append(row)
    return out

def _farida_people_put(lst):
    """→ (n, changed, dropped ids): the list kept (people forgotten from the phone stay out)."""
    lst = _mind_strip_gone(_farida_people_check(lst))   # build 20: a note he removed on his phone stays out
    with _farida_lock:
        gone = set(_farida_conf()["forget"])
        dropped = [p["id"] for p in lst if p["id"] in gone]
        lst = [p for p in lst if p["id"] not in gone]
        # build 16: what he wrote on his phone (who / how / role) stays when the tablet's copy is older
        have = {p.get("id"): p for p in _farida_people()}
        for p in lst:
            o = have.get(p["id"])
            if o and o.get("drop"):   # 24.10: looks he removed on his phone stay out (until the tablet drops them too)
                p["drop"] = list(o["drop"])
                if p.get("lk"):
                    keep = [i for i, k in enumerate(p["lk"]) if k not in p["drop"]]
                    if keep and len(keep) != len(p["lk"]): p["emb"], p["lk"] = [p["emb"][i] for i in keep], [p["lk"][i] for i in keep]
            if o and o.get("got"):   # 24.17: looks he moved to this person stay theirs until the tablet has them too
                lk = p.get("lk")
                p["got"] = [g for g in o["got"] if lk is None or g["k"] not in lk]   # the tablet has it now: done
                if not p["got"]: p.pop("got")
                for g in (p.get("got") or [] if lk is not None else []):   # (a tablet before 24.10 sends no keys: it gets them later)
                    if g["k"] not in (p.get("drop") or []) and len(p.get("emb") or []) < FARIDA_EMB_N: p.setdefault("emb", []).append(g["e"]); lk.append(g["k"])
            if o and (o.get("info_at") or 0) > (p.get("info_at") or 0):
                p.update(who=o.get("who", ""), how=o.get("how", ""), info_at=o.get("info_at") or 0)
                if o.get("role") in ("family", "guest") and p["role"] != "owner": p["role"] = o["role"]
            if o and p["role"] != "owner" and (o.get("name_at") or 0) > (p.get("name_at") or 0) and o.get("name"):   # build 23: his name for them
                p["name"], p["name_at"] = o["name"], o["name_at"]
                if o.get("unk"): p["unk"] = 1
                else: p.pop("unk", None)
        # 24.20: someone he added on his phone (no face yet) stays until the tablet's backup carries them
        inc = {p["id"] for p in lst}
        lst += [o for o in have.values() if o.get("ph") and o.get("id") not in inc and o.get("id") not in gone]
        cur = _farida_people()
        if lst == cur: return len(lst), False, dropped
        soft = _farida_soft(lst, cur) and len(lst) == len(cur)
        wrote = _farida_people_save(lst, soft=soft)
    if soft:
        if wrote: diag(f"farida people: new looks / seen times written ({len(lst)})")
        return len(lst), True, dropped
    diag(f"farida people: {len(lst)} kept ({sum(p['role'] == 'owner' for p in lst)} owner, {sum(len(p['notes']) for p in lst)} notes)"
         + (f", {len(dropped)} forgotten left out" if dropped else ""))
    return len(lst), True, dropped

_fput = {"ok": 0, "bad": 0, "err": "", "at": 0}
def farida_people_in(obj):
    """PUT/POST /farida/people (the gate already passed)."""
    try: n, changed, dropped = _farida_people_put(obj)
    except ValueError as e:
        _fput.update(bad=_fput["bad"] + 1, err=str(e)[:120], at=int(time.time())); return 400, {"error": str(e)[:200]}
    _fput.update(ok=_fput["ok"] + 1, at=int(time.time()))
    return 200, {"ok": True, "n": n, "changed": changed, "forget": dropped}

def _farida_people_view():
    """For the phone's list: no embeddings; what she remembers counted (her tool's notes + her mind, build 20)."""
    out = []
    for p in _farida_people():
        n, talks = _mind_count(p.get("id"), p.get("notes") or [])
        out.append({"id": p.get("id"), "name": p.get("name"), "role": p.get("role"), "pics": len(p.get("emb") or []),
                    "seen_at": p.get("seen_at") or 0, "met_at": p.get("met_at") or 0, "notes": n, "talks": talks,
                    "who": p.get("who") or "", "how": p.get("how") or "", "icon": _farida_icon(p), "unk": bool(p.get("unk"))})
    return out

_ficon = {}   # look key → its 96 px icon (base64): in memory only, never on the NVMe
def _farida_icon(p):
    """Dec 22 (he said «اكتر صوره واخده match للشخصيه و البرنامج بيستعملها اكتر واحده للتعرف عالشخص تبقي هيا صوره بروفايل
    الشخص ده», and not everyone had one): the picture of their most used look that is here (`bk`, the most first), else
    her own icon, else the first look that has its picture"""
    keys = list(p.get("bk") or [])
    for k in keys:
        ic = _farida_pic_icon(k)
        if ic: return ic
    if p.get("icon"): return p["icon"]
    for k in p.get("lk") or []:
        ic = _farida_pic_icon(k)
        if ic: return ic
    return ""

def _farida_pic_icon(k):
    if k in _ficon: return _ficon[k]
    try: path = _pic_path(k)
    except ValueError: return ""
    if not os.path.exists(path): return ""
    ic = ""
    try:
        r = subprocess.run(["nice", "-n", "15", "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", path,
                            "-vf", "scale=96:96", "-q:v", "5", "-f", "mjpeg", "pipe:1"], capture_output=True, timeout=10)
        b = base64.b64encode(r.stdout).decode() if r.returncode == 0 and r.stdout[:3] == b"\xff\xd8\xff" else ""
        if 0 < len(b) <= FARIDA_ICON_MAX: ic = b
    except (OSError, subprocess.SubprocessError): pass
    if len(_ficon) > 400: _ficon.clear()
    _ficon[k] = ic
    return ic

def _farida_learn(pid=None, name=None, who=None, how=None, role=None):
    """24.15 (Dec 21, he said: «عايز اقدر اضيف اشخاص او امسحهم من الموبايل app و احطلهم شخصيات فالتعامل و يبقي في زرار
    عند الشخصيه ادوس عليه عشان فريده تتعرف علي وش الشخص»): his phone's «اتعرفي على وشه» for someone she knows (pid) or
    someone new (name + who they are + how to treat them): conf.meet; within 3 min the tablet takes the next clear face
    held 1.5 s (never his own) as that person. → the name"""
    with _farida_lock:
        if pid:
            if not isinstance(pid, str) or not re.fullmatch(r"[A-Za-z0-9_\-]{1,64}", pid): raise ValueError("مين؟ الاسم ده مش في القايمة")
            p = next((x for x in _farida_people() if x.get("id") == pid), None)
            if not p: raise ValueError("مش لاقياه في القايمة: حدّث القايمة وجرّب تاني")
            if p.get("role") == "owner": raise ValueError("وشك إنت بيتعرّف من «عرّفها عليّا»")
            m = {"at": int(time.time()), "id": pid, "name": p.get("name") or "", "who": p.get("who") or "", "how": p.get("how") or "", "role": p.get("role")}
        else:
            nm = re.sub(r"[\x00-\x1f<>\"]", "", str(name or "")).strip()[:40]
            if not nm: raise ValueError("اكتب اسمه الأول")
            # 24.20 (Dec 21, he said: «شيل الوجه من شروط الاضافه»): the person is on the list NOW, with no face yet
            # (`ph`: made on his phone, kept until the tablet's backup carries them); her face comes later from
            # «اتعرفي على وشه», a picture moved from someone else, or her own «meet» when he names them to her
            lst = _farida_people(); now = int(time.time())
            p = next((x for x in lst if x.get("role") != "owner" and not x.get("unk") and _kids_norm(x.get("name")) == _kids_norm(nm)), None)
            if not p:
                p = {"id": "ph" + uuid.uuid4().hex[:12], "name": nm, "role": "family" if role == "family" else "guest", "emb": [], "lk": [],
                     "seen_at": 0, "met_at": now, "notes": [], "who": _farida_txt(who, 200), "how": _farida_txt(how, 300),
                     "info_at": now, "name_at": now, "ph": 1}
                lst.append(p); _farida_people_save(lst)
            m = {"at": now, "id": p["id"], "name": p["name"], "who": who, "how": how, "role": role}
        c = _farida_conf(); c["meet"] = _meet_clean(m); c["v"] += 1; _farida_conf_write(c)
    diag("farida people: his phone asked her to learn a face (" + ("someone she knows" if pid else "someone new") + ")")
    return c["meet"]["name"]

def _farida_person_set(pid, who, how, role, name=None):
    """The phone's «مين ده / دوره / تتعامل معاه ازاي» for one person (build 16); the tablet takes it at its next sync.
    build 23: «اسمه» too (not the owner's: his comes from «تناديك بإيه»); a face kept unnamed gets its name."""
    if not isinstance(pid, str) or not re.fullmatch(r"[A-Za-z0-9_\-]{1,64}", pid): raise ValueError("مين؟ الاسم ده مش في القايمة")
    with _farida_lock:
        lst = _farida_people(); p = next((x for x in lst if x.get("id") == pid), None)
        if not p: raise ValueError("مش لاقياه في القايمة: حدّث القايمة وجرّب تاني")
        p["who"], p["how"], p["info_at"] = _farida_txt(who, 200), _farida_txt(how, 300), round(time.time(), 3)
        if role in ("family", "guest") and p.get("role") != "owner": p["role"] = role
        nm = re.sub(r"[\x00-\x1f<>\"]", "", str(name or "")).strip()[:40]
        if nm and p.get("role") != "owner" and (nm != p.get("name") or p.get("unk")):
            p["name"], p["name_at"] = nm, round(time.time(), 3); p.pop("unk", None)
        _farida_people_save(lst)
    diag("farida people: his words about one person saved from the phone")
    return True

# ---- 24.10 (Dec 21, he asked on his phone: «لما ادوس علي صوره حد يفتحلي الصور اللي اخدها للشخص ده اقلب فيهم و يسمحلي
# امسح منهم عشان لو في صور مش مناسبه»): the tablet sends a picture of each look she keeps (POST /farida/pic, once, a
# 192 px JPEG ≤ 30 KB), filed by the look's key in FARIDA_PICS (one small write per new look, never rewritten). His
# phone (the home Wi-Fi only) lists a person's pictures (`farida_pics`) and removes one (`farida_pic_del`): the look
# (picture + numbers) goes from the list, its key is kept in the person's `drop` (≤ 40) so the tablet drops it too and
# it is never put back. The last look of a person stays (removing the person is «انساه»).
FARIDA_PICS = "/data/farida_pics"
FARIDA_PIC_MAX = 40000

def _pic_path(k):
    if not isinstance(k, str) or not _LOOK_K.fullmatch(k): raise ValueError("bad picture key")
    return os.path.join(FARIDA_PICS, k + ".jpg")

def _pic_rm(k):
    try: os.remove(_pic_path(k))
    except (OSError, ValueError): pass

def farida_pic_in(obj):
    """POST /farida/pic {id, k, at, img} (the gate already passed)"""
    if not isinstance(obj, dict): return 400, {"error": "an object expected"}
    pid, k, img = obj.get("id"), obj.get("k"), obj.get("img")
    if not isinstance(pid, str) or not re.fullmatch(r"[A-Za-z0-9_\-]{1,64}", pid): return 400, {"error": "bad id"}
    try: path = _pic_path(k)
    except ValueError as e: return 400, {"error": str(e)}
    if not isinstance(img, str) or not 0 < len(img) <= FARIDA_PIC_MAX or not re.fullmatch(r"[A-Za-z0-9+/]+={0,2}", img): return 400, {"error": "img: a JPEG in base64"}
    try: raw = base64.b64decode(img, validate=True)
    except Exception: return 400, {"error": "img: a JPEG in base64"}
    if raw[:3] != b"\xff\xd8\xff": return 400, {"error": "img: a JPEG in base64"}
    with _farida_lock:
        for p in _farida_people():
            if p.get("id") == pid and k in (p.get("drop") or []): return 200, {"ok": True, "dropped": True}   # removed by him
    if os.path.exists(path): return 200, {"ok": True, "had": True}   # the same look: never written again
    try:
        os.makedirs(FARIDA_PICS, exist_ok=True)
        tmp = path + ".tmp"
        with open(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "wb") as fh: fh.write(raw)
        os.replace(tmp, path)
    except OSError as e: return 500, {"error": str(e)[:80]}
    _farida_pics_sweep()
    return 200, {"ok": True}

def _farida_people_pk():
    """GET /farida/people for the tablet: each person also carries `pk`, the keys of the looks whose picture IS on the NAS
    (a look with no picture here gets one again from her: Dec 22, his phone showed «من غير صورة» on 8 of his 13 looks)"""
    out = []
    for p in _farida_people():
        q = dict(p); pk = []
        for k in p.get("lk") or []:
            try:
                if os.path.exists(_pic_path(k)): pk.append(k)
            except ValueError: pass
        q["pk"] = pk; out.append(q)
    return out

_pic_sweep = {"t": 0.0}
FARIDA_PIC_ORPHAN_S = 3 * 86400
def _farida_pics_sweep(now=None):
    """Dec 22: a look she let go (a newer one took its place) leaves its picture behind: once every 6 h the pictures no
    person's lk holds any more and older than 3 days are removed, so the NVMe never fills with them (1 h at first took
    pictures of looks the tablet had not yet sent back: never so short again). → how many went"""
    now = now or time.time()
    if now - _pic_sweep["t"] < 6 * 3600: return 0
    _pic_sweep["t"] = now
    try: names = os.listdir(FARIDA_PICS)
    except OSError: return 0
    with _farida_lock: keep = {k for p in _farida_people() for k in (p.get("lk") or [])}
    n = 0
    for f in names:
        k = f[:-4] if f.endswith(".jpg") else None
        if not k or k in keep: continue
        try:
            if now - os.path.getmtime(os.path.join(FARIDA_PICS, f)) > FARIDA_PIC_ORPHAN_S: os.remove(os.path.join(FARIDA_PICS, f)); n += 1
        except OSError: pass
    if n: diag(f"farida pictures: {n} of looks she no longer keeps removed")
    return n

def _farida_pics(pid):
    for p in _farida_people():
        if p.get("id") != pid: continue
        lk, out = p.get("lk") or [], []
        for k in lk:
            img, at = None, None
            try:
                path = _pic_path(k)
                with open(path, "rb") as fh: img = base64.b64encode(fh.read()).decode()
                at = int(os.path.getmtime(path))
            except (OSError, ValueError): pass
            out.append({"k": k, "img": img, "at": at})
        if not lk: out = [{"k": None, "img": None, "at": None} for _ in p.get("emb") or []]
        return {"id": pid, "pics": out}
    raise ValueError("مين؟ الشخص ده مش في القايمة")

def _farida_pic_del(pid, k):
    if not isinstance(pid, str) or not isinstance(k, str): raise ValueError("which picture?")
    with _farida_lock:
        lst = _farida_people()
        p = next((x for x in lst if x.get("id") == pid), None)
        if not p: raise ValueError("مين؟ الشخص ده مش في القايمة")
        lk = p.get("lk") or []
        if k not in lk: raise ValueError("الصورة دي مش موجودة")
        if len(lk) <= 1: raise ValueError("دي آخر صورة ليه: لو عايز تمسحه خالص امسح الشخص نفسه")
        i = lk.index(k)
        p["emb"] = [e for j, e in enumerate(p.get("emb") or []) if j != i]; p["lk"] = [x for j, x in enumerate(lk) if j != i]
        if p.get("bk"): p["bk"] = [x for x in p["bk"] if x != k]   # Dec 22: never his icon again
        _ficon.pop(k, None)
        p["drop"] = ((p.get("drop") or []) + [k])[-40:]
        _farida_people_save(lst)
    _pic_rm(k)
    diag(f"farida people: one look removed from the phone ({len(p['lk'])} left)")
    return _farida_pics(pid)

def _farida_pic_move(pid, k, to):
    """24.17 (Dec 21, he said: «فريده سعات بتتعرف عالناس غلط فخلي في option اعمل move لصوره من شخص لشخص تاني صح»):
    one look (its numbers + picture) from one person to the right one: out of the first (its key in their `drop`, so
    the tablet drops it), into the other (`got` [{k, e}] ≤ 40, so the tablet adds it and a backup never loses it).
    The picture file stays (it is keyed by the look). The last look of a person stays (remove the person instead)."""
    if not all(isinstance(x, str) for x in (pid, k, to)) or pid == to: raise ValueError("انقلها لمين؟")
    with _farida_lock:
        lst = _farida_people()
        p = next((x for x in lst if x.get("id") == pid), None); q = next((x for x in lst if x.get("id") == to), None)
        if not p or not q: raise ValueError("مين؟ الشخص ده مش في القايمة")
        lk = p.get("lk") or []
        if k not in lk: raise ValueError("الصورة دي مش موجودة")
        if len(lk) <= 1: raise ValueError("دي آخر صورة ليه: لو كله غلط، انقل الصور للشخص الصح وامسحه هو")
        i = lk.index(k); e = (p.get("emb") or [])[i]
        p["emb"] = [x for j, x in enumerate(p.get("emb") or []) if j != i]; p["lk"] = [x for j, x in enumerate(lk) if j != i]
        p["drop"] = ((p.get("drop") or []) + [k])[-40:]
        q["drop"] = [x for x in q.get("drop") or [] if x != k]
        q["got"] = ([g for g in q.get("got") or [] if g.get("k") != k] + [{"k": k, "e": e}])[-40:]
        if q.get("lk") is not None and len(q["lk"]) == len(q.get("emb") or []): q["emb"].append(e); q["lk"].append(k)
        _farida_people_save(lst)
    diag("farida people: one look moved to another person from the phone")
    return _farida_pics(pid)

# ---- 24.11 (Dec 21, he said: «تشغل فيلم كارتون للاولاد فالبيت علي برنامج plex سواء عشوائي او من اختيارهم و تتفاعل
# معاهم و تطلعلهم صور مثلا من الافلام تعرضها عليهم»): his Plex's children's films and shows for فريدة (animation /
# family / kids genres, a children's rating, or a library named for them), a poster each (≤ 40 KB, kept in RAM), a few
# pictures of one (its backdrop, poster, episodes), and one played on the TV through the same path as his phone's
# «كمّل» (plex_resume; a show plays its next unwatched episode). Nothing is written to the disks.
_KIDS_GENRE = re.compile(r"anim|family|kids|child|cartoon|رسوم|أطفال|اطفال|كرتون|عائل", re.I)
_KIDS_RATING = {"G", "TV-Y", "TV-Y7", "TV-Y7-FV", "TV-G", "PG", "U", "0+", "3+", "6+", "7+", "ATP", "Tous publics"}
_kids = {"at": 0.0, "list": [], "posters": {}, "lock": threading.Lock()}

def _kids_norm(t):
    return re.sub(r"[\u064B-\u0652\u0640]", "", str(t or "")).replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ة", "ه").replace("ى", "ي").lower().strip()

def _kids_all():
    """[{key, type, title, year, sum}] of the children's items in his Plex (6 h in RAM); [] when Plex isn't there"""
    with _kids["lock"]:
        if _kids["list"] and time.time() - _kids["at"] < 6 * 3600: return _kids["list"]
        c = _plex_conf()
        if not c: return []
        out, seen = [], set()
        try: secs = (json.loads(_plex_get(c["base"], "/library/sections")).get("MediaContainer") or {}).get("Directory") or []
        except Exception as e: diag("farida kids: plex sections: " + _mask(str(e))[:100]); return _kids["list"]
        for sec in secs:
            if sec.get("type") not in ("movie", "show"): continue
            kidsec = bool(_KIDS_GENRE.search(str(sec.get("title") or "")))
            try: items = (json.loads(_plex_get(c["base"], f"/library/sections/{sec.get('key')}/all", t=30)).get("MediaContainer") or {}).get("Metadata") or []
            except Exception as e: diag("farida kids: plex library: " + _mask(str(e))[:100]); continue
            for m in items:
                genres = " ".join(g.get("tag", "") for g in m.get("Genre") or [])
                if not (kidsec or _KIDS_GENRE.search(genres) or str(m.get("contentRating") or "") in _KIDS_RATING): continue
                same = (_kids_norm(m.get("title")), m.get("year"))
                if same in seen or not m.get("ratingKey"): continue
                seen.add(same)
                out.append({"key": str(m["ratingKey"]), "type": m.get("type") or sec.get("type"), "title": str(m.get("title") or "")[:60],
                            "year": m.get("year") or 0, "sum": str(m.get("summary") or "")[:200], "thumb": m.get("thumb") or "", "art": m.get("art") or ""})
        _kids.update(at=time.time(), list=out)
        diag(f"farida kids: {len(out)} children's films and shows in Plex")
        return out

def _kids_img(path, w, h, most=40000):
    c = _plex_conf()
    if not c or not path: return None
    try:
        b = _plex_get(c["base"], f"/photo/:/transcode?width={w}&height={h}&minSize=1&upscale=1&quality=70&url=" + urllib.parse.quote(path), raw=True)
        return "data:image/jpeg;base64," + base64.b64encode(b).decode() if b and len(b) <= most else None
    except Exception: return None

def farida_kids(q="", n=8, rand=False):
    """children's films / shows matching q (or random / newest first), with posters: [{key, type, title, year, sum, img}]"""
    items = _kids_all()
    if q:
        nq = _kids_norm(q); words = [w for w in nq.split() if len(w) > 1]
        items = [x for x in items if nq in _kids_norm(x["title"]) or (words and all(w in _kids_norm(x["title"] + " " + x["sum"]) for w in words))]
    elif rand: items = random.sample(items, min(len(items), max(1, min(int(n or 8), 12))))
    out = []
    for x in items[:max(1, min(int(n or 8), 12))]:
        if x["key"] not in _kids["posters"]:
            if len(_kids["posters"]) > 300: _kids["posters"].clear()
            _kids["posters"][x["key"]] = _kids_img(x["thumb"], 150, 225)
        out.append({k: x[k] for k in ("key", "type", "title", "year", "sum")} | {"img": _kids["posters"][x["key"]]})
    return out

def farida_kid_pics(key):
    """a few pictures of one item: its backdrop, its poster, and for a show some of its episodes' pictures (≤ 4)"""
    x = next((i for i in _kids_all() if i["key"] == str(key)), None)
    if not x: raise ValueError("مش لاقية الفيلم ده")
    pics = [p for p in (_kids_img(x["art"], 640, 360, 90000), _kids_img(x["thumb"], 300, 450, 70000)) if p]
    if x["type"] == "show":
        c = _plex_conf()
        try:
            eps = (json.loads(_plex_get(c["base"], f"/library/metadata/{x['key']}/allLeaves")).get("MediaContainer") or {}).get("Metadata") or []
            for e in random.sample(eps, min(3, len(eps))):
                p = _kids_img(e.get("thumb"), 640, 360, 90000)
                if p: pics.append(p)
        except Exception: pass
    return {"key": x["key"], "title": x["title"], "pics": pics[:4]}

_films = {}   # a one-off link → (the film's own file on his Plex, until when): for the TV's VLC, RAM only

def _film_link(rk):
    """the film's own file as a link of the NAS that only the TV gets (Plex's key is never written in it: the NAS sends the TV on)"""
    c = _plex_conf(); md = (json.loads(_plex_get(c["base"], f"/library/metadata/{rk}")).get("MediaContainer") or {}).get("Metadata") or [{}]
    part = (((md[0].get("Media") or [{}])[0]).get("Part") or [{}])[0].get("key"); now = time.time()
    for k in [k for k, v in _films.items() if v[1] < now]: _films.pop(k, None)
    if not part or not _clips_url(): return ""
    n = uuid.uuid4().hex; _films[n] = (part, now + 8 * 3600); return f"{_clips_url()}/farida/film/{n}"

def _film_to(n):
    """where the TV finds that film (its Plex address with the key), "" when the link is unknown or old"""
    x = _films.get(n)
    if not x or x[1] < time.time(): return ""
    c = _plex_conf(); host = re.sub(r"^https?://|:\d+$", "", c["base"])
    if host == "127.0.0.1": host = re.sub(r"^https?://|:\d+$", "", _clips_url())
    return f"http://{host}:32400{x[0]}{'&' if '?' in x[0] else '?'}X-Plex-Token={urllib.parse.quote(c.get('token', ''))}"

def _film_vlc(rk):
    """Dec 23 (3:56 pm: the TV's Plex opened the film's page and never played it; since its autumn builds no link or key starts one):
    the film's own file in the TV's VLC, and whether it really plays. "" = it didn't"""
    try:
        link = _film_link(rk)
        if not link: return ""
        tv("clip", link, t=40)
        for _ in range(8):
            time.sleep(2)
            if tv("playing").strip() == "org.videolan.vlc": cam_log(f"film {rk}: playing on the TV (VLC)"); return "✓ اشتغل على التلفزيون"
        cam_log(f"film {rk}: the TV's VLC didn't play it either; in front: {tv('focus')[:60]}")
    except Exception as e: cam_log("film: " + _mask(str(e))[:120])
    return ""

_kid_go = {"in": threading.Lock(), "lock": threading.Lock(), "n": 0, "key": "", "res": "", "at": 0.0}
def farida_kid_play(key):
    """One order to the TV at a time (Dec 23: a child tapped one poster 27 times in 50 s: 27 orders at once, each pressing «play» over
    the others, and none played): the same film again while it opens, or in the 20 s after it played, gets the same answer; another
    one waits for the first to land, and only the last one chosen is opened."""
    k, t0 = str(key), time.time()
    with _kid_go["in"]: _kid_go["n"] += 1; me = _kid_go["n"]
    with _kid_go["lock"]:
        if _kid_go["key"] == k and (t0 < _kid_go["at"] or (_kid_go["res"].startswith("✓") and t0 - _kid_go["at"] < 20)): return _kid_go["res"]
        if me != _kid_go["n"]: return "اختاروا غيره"
        r = _farida_kid_play(k); _kid_go.update(key=k, res=r, at=time.time()); return r

def _farida_kid_play(key):
    """play one on the TV (a show: its next unwatched episode, else a random one) → what really happened"""
    x = next((i for i in _kids_all() if i["key"] == str(key)), None)
    if not x: return "مش لاقية الفيلم ده في Plex"
    rk = x["key"]
    if x["type"] == "show":
        c = _plex_conf()
        try:
            eps = (json.loads(_plex_get(c["base"], f"/library/metadata/{rk}/allLeaves")).get("MediaContainer") or {}).get("Metadata") or []
            if not eps: return "المسلسل ده مالوش حلقات"
            new = [e for e in eps if not e.get("viewCount")]
            rk = str((new[0] if new else random.choice(eps)).get("ratingKey"))
        except Exception as e: return "Plex مارَدّش: " + _mask(str(e))[:60]
    if (live["p"] and live["p"].poll() is None) or live.get("app") or _live_pid():   # the cameras were on it: the TV is theirs now
        _tvo_drop(); live_stop("فريدة شغّلت كرتون", restore=False)
    clips_his_tv("tv_resume")
    house_event("tv", "فريدة شغّلت «" + x["title"] + "» على التلفزيون")
    if time.time() - _kid_go.get("no_plex", 0) < 86400:   # today his TV's Plex opened a page and didn't play: no minute lost on it again
        r = _film_vlc(rk) if tv("status").startswith("on") or "TV is on" in tv("on", t=100) else ""
        if r: return r
    r = plex_resume(rk, 0)
    if r.startswith("✓"): return r
    v = _film_vlc(rk)
    if v: _kid_go["no_plex"] = time.time()
    return v or r

def _farida_forget(pid):
    """The phone's «انساه»: out of the backup now, and into conf "forget" (v bumps) so the tablet drops him too. → found"""
    if not isinstance(pid, str) or not re.fullmatch(r"[A-Za-z0-9_\-]{1,64}", pid): raise ValueError("مين؟ الاسم ده مش في القايمة")
    with _farida_lock:
        lst = _farida_people(); keep = [p for p in lst if p.get("id") != pid]
        if len(keep) != len(lst): _farida_people_save(keep)
        for p in lst:
            if p.get("id") == pid:
                for k in p.get("lk") or []: _pic_rm(k)   # 24.10: his pictures go with him
        c = _farida_conf()
        if pid not in c["forget"]:
            c["forget"] = (c["forget"] + [pid])[-50:]; c["v"] += 1; _farida_conf_write(c)
    diag(f"farida people: one forgotten from the phone ({len(keep)} left)")
    return len(keep) != len(lst)

def farida_cmd(what):
    """house farida: state = paired / last seen / builds / the tablet as the installer knows it; pair = forget the paired
    tablet (the next one to ask pairs); tablet <ip|mac|-> = which device is the tablet (- = by its name again);
    install = look for the tablet now (the NAS's USB, then the Wi-Fi) and put her newest build on it;
    events = her person events (build 22), counts only; events off|on = the kill switch (/data/farida_ev_off); events try = a pretend
    one on her screen only, to check the way (`_farida_live_try`)."""
    what = str(what or "state").strip()
    if what == "events" or what.startswith("events "):   # build 22: counts only, never a clip's name or a picture
        x = what[6:].strip().lower()
        if x == "off":
            try:
                with open(FEV_OFF, "w") as fh: fh.write(time.strftime("%F %T") + "\n")
            except OSError as e: return f"couldn't turn them off: {e}"
            with _fev["lock"]: _fev["q"].clear()   # nothing more on her screen either
            diag("farida events: off (the kill switch)")
        elif x == "on":
            try: os.remove(FEV_OFF)
            except OSError: pass
            diag("farida events: on")
        elif x in ("try", "try force"): return _farida_live_try(x.endswith("force"))
        elif x: return "events takes off, on or try (nothing = the counts)"
        return json.dumps(_fev_view(), ensure_ascii=False)
    if what == "net": return _farida_pulled()
    if what.startswith("tablet"):
        x = what[6:].strip().lower()
        if x in ("", "-", "none", "off"): x = ""
        elif not (re.fullmatch(r"\d+\.\d+\.\d+\.\d+", x) or re.fullmatch(r"([0-9a-f]{2}:){5}[0-9a-f]{2}", x)):
            return "tablet needs an IP (10.0.0.5) or a MAC (aa:bb:cc:dd:ee:ff), or - to find it by its name again"
        _ftab_pin(x); _ftab["skip"].clear()
        return f"the tablet is {x}" if x else "the tablet is found by its name again"
    if what == "ping": return _farida_ping()
    if what in ("logs", "restart"):
        out = _farida_logs(restart=(what == "restart"))
        if out.startswith(("adb on the tablet", "no address")):   # adb closed (out of the house, no cable): her own channel
            v = _farida_diag_view()
            if what == "restart":
                seq = farida_ctl("restart")
                return f"{out}; restart sent through her own channel instead (#{seq}), she takes it at her next report (≤ ~2 min)"
            return out + "\n(her own reports instead, " + (f"{v['ago_s']} s ago" if v["ago_s"] is not None else "none yet") + ")\n" + \
                json.dumps(v["dev"], ensure_ascii=False) + "\n" + "\n".join(v["lines"][-30:])
        return out
    if what in ("mind", "memory"):   # build 20: her memory, counts only (no names, no words)
        return json.dumps(_mind_state(), ensure_ascii=False)
    if what == "selftest" or what.startswith("selftest "): return self_test.cmd(what[8:], REPO, farida_act, _farida_conf().get("key") or "")   # Dec 22: in silence, on the tablet itself
    if what == "bench" or what.startswith("bench "): return live_bench.cmd(what[5:], _farida_conf().get("key") or "", REPO)   # Dec 22
    if what == "talks" or re.fullmatch(r"talks \d{1,2}(?: \d{1,2})?", what):   # Dec 22: every talk read, to answer people better
        a = [int(x) for x in what.split()[1:]]
        return _farida_talks_view(*(a or [20]))
    if what == "voice" or what.startswith("voice "): return farida_voice_set(what[5:].strip())   # Dec 22
    if what == "kid" or what.startswith("kid "): return farida_kid(what[3:].strip())   # who is a girl, a boy, a child
    if what == "nick" or what.startswith("nick "): return farida_nick(what[4:].strip())   # Dec 23: whose pet name is whose
    if what in ("mind digest", "digest"):   # build 20: turn what waits into memory now
        return mind_digest(force=True)
    if what == "ears log":   # build 21: her ears' container as docker sees it, and its last lines (pip, the model, python; never words)
        cmd = ("export PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin:/var/packages/Docker/target/usr/bin; "
               "docker inspect -f '{{.State.Status}} restarts={{.RestartCount}} started={{.State.StartedAt}} exit={{.State.ExitCode}}' farida-ears 2>&1; "
               f"du -sm {EARS_HOST_DIR}/py {EARS_HOST_DIR}/py.new {EARS_HOST_DIR}/models 2>/dev/null; ls -a {EARS_HOST_DIR}/py/.ok 2>&1; "
               "docker logs --tail 30 farida-ears 2>&1 | cut -c1-220")
        try:
            out = subprocess.run(["ssh", "-o", "BatchMode=yes", "nas", cmd], capture_output=True, text=True, errors="replace", timeout=60)
            said = (out.stdout + out.stderr)[-3500:]
        except Exception as e: said = f"couldn't ask the NAS: {e}"
        return json.dumps(_ears_view(), ensure_ascii=False) + "\n" + said
    if what == "voices" or what.startswith("voices "): return _farida_voices_cmd(what)   # build 98: how many voices she knows, counts only
    if what == "ears hits": return json.dumps({"soft": _ears["soft"], "hits": _ears["hits"]}, ensure_ascii=False)   # Dec 22: her name's last 40 hits, numbers only
    if what in ("ears", "ears start", "ears restart"):   # build 20: her ears' container (faster-whisper on the NAS)
        if what == "ears start": _ears["start"] = 0.0; ears_ensure()   # now (not 20 min after the last start); a running one stays
        elif what == "ears restart": ears_ensure(force=True)   # build 23: really made again, even while it answers (stuck)
        return json.dumps(_ears_view(), ensure_ascii=False)
    if what == "wifi try": return f"asked (seq {farida_ctl('wifi')}): she closes the Wi-Fi once and must bring it back by herself; within 3 min: farida state, page_errors «wifi: a test»"   # build 80
    if what in ("mic on", "mic off"): return json.dumps(farida_act("mic_" + what[4:]), ensure_ascii=False)   # Dec 23: opened / closed from here, like the touch on her minutes chip
    if what == "apps" or what.startswith("apps "): return farida_apps.cmd(what[4:])   # Dec 23: Plex and the others on her tablet
    if what == "board": return farida_board.counts()   # Dec 24: the stars board, counts only
    if what == "meet" or what.startswith("meet "): return farida_meet.cmd(what[4:])   # Dec 23: the meetings, counts only (never a title or a word); try = does the scribe start, and how fast
    if what == "reload":   # her page again (no adb needed: her own channel, on the Wi-Fi or over Tailscale on mobile data)
        seq = farida_ctl("reload")
        return f"reload sent to her (#{seq}); she takes it at her next report (≤ ~2 min) — `house farida state` → ctl"
    if what == "fetch":   # Dec 23: her newest build from GitHub to the NAS now, not at the next half hour
        _farida_sync.update(t=0.0, bad=0); t0 = time.time()
        return f"the NAS holds build {_farida_apk_sync()} ({time.time() - t0:.0f} s)"
    if what == "install":
        _ftab["skip"].clear(); _ftab["usb_t"] = 0.0
        threading.Thread(target=farida_tablet_tick, args=(None, True), daemon=True).start()
        return "looking for the tablet now (the NAS's USB, then the Wi-Fi); `house farida state` in a minute or two says how it went"
    try:
        with open(FARIDA_FILE) as fh: d = json.load(fh)
    except (OSError, ValueError): d = {}
    if what == "pair":
        with _farida_lock:
            try: os.remove(FARIDA_FILE)
            except OSError: pass
        return "the tablet's pairing is open: the first Farida that asks for the cameras pairs"
    try: apk = json.load(open(FARIDA_APK_INFO))
    except (OSError, ValueError): apk = {}
    seen, dv = _farida_seen, _farida_diag_view()
    return json.dumps({"paired": bool(d.get("key")), "paired_at": d.get("at", ""),
                       "seen_ago_s": int(time.time() - seen["t"]) if seen["t"] else None, "app_on_tablet": seen["v"],
                       "app_on_nas": apk.get("versionCode", 0), "net_today": _farida_net(), "think": {k: v for k, v in _flm.items() if k in ("model", "ok", "fail", "rule", "none", "ms")}, "tailscale": _farida_ts["state"],
                       "seen_over_tailscale_ago_s": int(time.time() - _farida_ts["t"]) if _farida_ts["t"] else None, "weather_at": time.strftime("%F %T", time.localtime(_wx["at"])) if _wx["at"] else "",
                       "heartbeat": _farida_hb_view(), "now": _farida_now(), "problems": [f"{'ok' if x['ok'] else 'OPEN'} {x['k']} {time.strftime('%H:%M', time.localtime(x['at']))}: {x['t']}. {x['s']}" for x in _farida_problems()],
                       "page_errors": dv["lines"], "webview": " ".join(x for x in (dv["dev"].get("wvpkg", ""), dv["dev"].get("wv", "")) if x),
                       "owner_app": dv["dev"].get("owner", ""), "home_app": dv["dev"].get("home", ""), "device": dv["dev"],
                       "report_ago_s": dv["ago_s"], "ctl": dv["ctl"],
                       "tablet": _ftab_load(), "usb": _usb_tablets(), "busy": _ftab["busy"], "ears": _ears_view(), "events": _fev_view(),
                       "gemini_models": _gmod_state(), "looks": _farida_looks_view()}, ensure_ascii=False)

def _farida_plex_pass():
    """has his own Plex server a Plex Pass? (it says so itself; his token stays here)"""
    c = _plex_conf()
    if not c: return "no Plex server found"
    m = json.loads(_plex_get(c["base"], "/", t=6)).get("MediaContainer") or {}
    return f"{'yes' if m.get('myPlexSubscription') else 'no'} (server {str(m.get('version', ''))[:12]}, signed in: {str(m.get('myPlexSigninState', ''))[:12]})"

def _farida_looks_view():
    """Dec 22 (his phone still showed «من غير صورة»): per person (by id, never a name) how many looks the NAS holds, with
    keys, with their picture here, removed / moved on his phone; and how her backups went (puts ok / refused, why)"""
    out = {}
    try:
        for p in _farida_people():
            lk = p.get("lk") or []; pk = 0
            for k in lk:
                try: pk += os.path.exists(_pic_path(k))
                except ValueError: pass
            out[str(p.get("id"))[:12]] = f"{p.get('role', '')[:1]} emb{len(p.get('emb') or [])} lk{len(lk)} pic{pk} drop{len(p.get('drop') or [])} got{len(p.get('got') or [])}"
    except Exception as e: out["err"] = str(e)[:80]
    try: out["_pics_dir"] = len(os.listdir(FARIDA_PICS))
    except OSError: out["_pics_dir"] = -1
    out["_put"] = dict(_fput, max=FARIDA_EMB_N, ago_s=int(time.time() - _fput["at"]) if _fput["at"] else None)
    return out

# ---- her ears on the NAS (Dec 20, he said «فريده بنادي عليها مش بتسمع اسمها»): Google's free generateContent quota was
# used up (429 on every model, 404 on the retired ones), so the name check never answered and the gated Live fallback
# spent her 40 sessions. Now each speech burst is written down HERE by faster-whisper (MIT, Arabic, CPU int8) in its own
# small container «farida-ears» (python:3.11-slim, host network, 127.0.0.1 only, memory capped), and the tablet looks
# for her name in the words. On-prem: no tokens, no internet. Nothing is kept: no audio, no text, no logs of words.
EARS_PORT = int(os.environ.get("FARIDA_EARS_PORT", "8977"))
EARS_DIR, EARS_HOST_DIR = "/data/ears", "/volume1/docker/claude-home/data/ears"
EARS_MODEL = os.environ.get("FARIDA_EARS_MODEL", "small")
FARIDA_HEAR_MAX = 768 * 1024
EARS_PY = r'''# farida-ears v2: speech -> words (faster-whisper), 127.0.0.1 only; keeps nothing (written by the claude-home agent)
# v2 (build 23, Dec 20; measured on 1528 clips): every answer says why it holds no words (numbers only, never words: why
# nsp alp cr db len ms q); a decode stops at 64 tokens and a looping one (compression > 2.4) is dropped; the encoder
# looks at a 5 / 7 / 15 s window by the burst's length instead of whisper's 30 s (EARS_CTX; on faster-whisper 1.1.1 only, else nothing changes); the
# sound may come as mu-law; a burst that waited in the queue past what the tablet still waits is not written down.
import array, base64, binascii, hashlib, http.server, json, math, operator, os, sys, threading, time
RATE, MAX_S, MAX_BODY = 16000, 30, 1024 * 1024
LOCK = threading.Lock()
M, CTX = None, 0   # the model and the encoder window in mel frames (0 = whisper's own 30 s); set below
ST = {"v": 2, "ver": "", "model": "", "ctx": 0, "n": 0, "ms": 0, "q": 0, "stale": 0, "up": time.time()}

class Bad(ValueError): pass   # the request itself is wrong: a 400, never the ears' fault

def _ulaw(b):   # one G.711 mu-law byte -> a 16-bit sample (the standard decoder)
    b = ~b & 0xFF
    t = (((b & 0x0F) << 3) + 0x84) << ((b & 0x70) >> 4)
    return 0x84 - t if b & 0x80 else t - 0x84
ULAW = [_ulaw(i) for i in range(256)]

def samples(o):
    """the request's sound -> int16 samples, 16 kHz mono: {pcm: base64 int16 LE} (v1) or {ulaw: base64 mu-law, fmt: "ulaw"}"""
    fmt = o.get("fmt") or "pcm"
    if fmt not in ("pcm", "ulaw"): raise Bad("unknown fmt")
    s = o.get(fmt)
    if not isinstance(s, str) or not s: raise Bad("no sound")
    try: b = base64.b64decode(s, validate=True)
    except (binascii.Error, ValueError): raise Bad("not base64")
    if fmt == "pcm" and len(b) % 2: raise Bad("not 16-bit pcm")
    if len(b) // (2 if fmt == "pcm" else 1) > MAX_S * RATE: raise Bad("over 30 s")
    a = array.array("h")
    if fmt == "ulaw": a.extend(map(ULAW.__getitem__, b))
    else:
        a.frombytes(b)
        if sys.byteorder == "big": a.byteswap()
    return a

def db_of(a):   # the burst's loudness: RMS in dBFS, a whole number (-99 = digital silence)
    e = sum(map(operator.mul, a, a)) / len(a) if len(a) else 0
    return max(-99, round(10 * math.log10(e / 1073741824.0))) if e else -99

def _num(x):
    return round(x, 2) if isinstance(x, (int, float)) and math.isfinite(x) else None

def judge(segs):
    """the decoded segments [(text, no_speech_prob, avg_logprob, compression_ratio)] -> (why, the kept words, all the
    words, the numbers of the segment that decided). why: ok | quiet (whisper's own no-speech rule, which transcribe()
    applies by itself) | unsure (the ears' filter since build 20) | loop (a repetition loop) | none (no words at all)"""
    rows, kept, raw = [], [], []
    for t, nsp, alp, cr in segs:
        t = str(t or "").strip()
        if t: raw.append(t)
        if nsp > 0.6 and alp <= -1.0: w = "quiet"
        elif nsp > 0.7 or alp < -1.2: w = "unsure"
        elif cr > 2.4: w = "loop"
        elif not t: w = "none"
        else: w = "ok"; kept.append(t)
        rows.append((w, nsp, alp, cr))
    if kept: why, pick = "ok", min((r for r in rows if r[0] == "ok"), key=lambda r: r[2])   # (the least sure of the kept)
    else:
        why = next((w for w in ("loop", "unsure", "quiet") if any(r[0] == w for r in rows)), "none")
        pick = next((r for r in rows if r[0] == why), None)
    num = {"nsp": _num(pick[1]), "alp": _num(pick[2]), "cr": _num(pick[3])} if pick else {"nsp": None, "alp": None, "cr": None}
    return why, " ".join(kept), " ".join(raw), num

def audio(a):   # int16 samples -> the float32 array whisper takes (numpy: in the container; the tests put a stand-in here)
    import numpy as np
    return np.frombuffer(a, dtype=np.int16).astype(np.float32) / 32768.0

def _decode(a, hot):
    segs, _ = M.transcribe(audio(a), language="ar", beam_size=1, best_of=1, temperature=0.0, without_timestamps=True,
                           condition_on_previous_text=False, vad_filter=False, hotwords=hot or None, max_new_tokens=64,
                           no_speech_threshold=None)   # (its no-speech rule is judged in judge(): why «quiet»)
    return [(s.text, float(s.no_speech_prob), float(s.avg_logprob), float(s.compression_ratio)) for s in segs]

def decode(a, hot):   # (under LOCK) a 15 s window that fails on this faster-whisper is given up for its own 30 s
    try: return _decode(a, hot)
    except Exception:
        if not CTX: raise
        ctx_off(); return _decode(a, hot)

# Dec 22 («ولما نناديها … تتاخر فالرد»): her name is a burst of 1-4 s. Measured on 48 clips (his voice made up, a woman's, a
# child's, a TV behind, babble, a fan): 5 s of window finds her name as often as 15 s (26 of 31), no false one, in 0.37 of
# the time. The burst always keeps ≥ 0.4 s of the window empty behind it
STEPS = (500, 700)
def window(n, want):   # a burst of n mel frames (10 ms each) -> the encoder's window
    return next((w for w in STEPS if n <= w - 40), want if n <= want else 3000)

def ctx_patch(want):
    """the 15 s encoder window: faster-whisper 1.1.1 pads every burst to 30 s in transcribe() (transcribe.py pads each
    window with its module's pad_or_trim); a burst that fits in `want` mel frames is padded to `want` instead (measured:
    ~2.8 s -> ~1.1 s a check on the NAS, the same recall). Only on 1.1.1 with that very function, else nothing."""
    global CTX
    try:
        import faster_whisper, faster_whisper.transcribe as FT
        from faster_whisper.audio import pad_or_trim as pot
        if not 1000 <= want < 3000 or getattr(faster_whisper, "__version__", "") != "1.1.1" or FT.pad_or_trim is not pot: return 0
        FT.pad_or_trim = lambda x, length=3000, **k: pot(x, window(x.shape[-1], want) if x.shape[-1] <= want else length, **k)
        CTX = want
    except Exception: CTX = 0
    return CTX

VLOCK, VP = threading.Lock(), {"m": None, "t": 0}   # build 98: voiceprint.py (beside this file with its model), read at the first question

def voice_code():   # (under VLOCK) voiceprint.py as it lies there now
    import importlib, voiceprint
    t = os.path.getmtime(voiceprint.__file__)
    if VP["m"] is None or VP["t"] != t: VP["m"] = voiceprint if VP["m"] is None else importlib.reload(voiceprint); VP["t"] = t   # (a newer one was put there meanwhile)
    return VP["m"]

def voice_warm(wait=60):   # its model read before the first question (4 s on a busy NAS: the tablet doesn't wait that long); not fetched yet = looked for again
    while True:
        try:
            with VLOCK: voice_code().warm()
            return
        except Exception: time.sleep(wait)

def voice(o):
    """one turn's sound -> whose voice it is, as numbers: {vec: base64 of 384 half floats ("" = too little speech), sec: seconds of speech in it, hz: how high the voice lies (0 = no clear tone), ms}.
    Its own lock: it never waits behind a long decode. The sound and the numbers are kept nowhere here"""
    a = samples(o)
    with VLOCK:
        t0 = time.time()
        import numpy as np
        m, x = voice_code(), np.frombuffer(a.tobytes(), np.int16); vec, sec = m.hear(x); hz = m.pitch(x) if vec is not None else 0
    ST["voices"] = ST.get("voices", 0) + 1
    return {"vec": "" if vec is None else base64.b64encode(vec.astype("<f2").tobytes()).decode(), "sec": round(float(sec), 2), "hz": int(hz), "ms": int((time.time() - t0) * 1000)}

def ctx_off():   # back to whisper's own 30 s
    global CTX
    try:
        import faster_whisper.transcribe as FT
        from faster_whisper.audio import pad_or_trim as pot
        FT.pad_or_trim = pot
    except Exception: pass
    CTX = 0

def hear(o, t_in):
    """one burst (the request's JSON) -> the answer; t_in = when the request came in. Raises Bad for a wrong request.
    {v: 2, text: the kept words, raw: all the words, why, nsp, alp, cr, db, len: s, ms: the decode alone, q: ms waited
    for the lock} (+ stale: true: it waited past `wait` - 1.5 s, the ms the tablet still waits, so it isn't decoded)"""
    a = samples(o)
    hot = str(o.get("hot") or "")[:40]
    wait = o.get("wait")
    wait = int(wait) if isinstance(wait, (int, float)) and not isinstance(wait, bool) and 0 < wait < 3600000 else 0
    ans = {"v": 2, "text": "", "raw": "", "why": "none", "nsp": None, "alp": None, "cr": None, "db": db_of(a),
           "len": round(len(a) / RATE, 1), "ms": 0, "q": 0}
    if len(a) < 1600: return ans   # under 0.1 s: nothing to write down
    with LOCK:
        t0 = time.time(); ans["q"] = max(0, int((t0 - t_in) * 1000))
        if wait and ans["q"] > wait - 1500:
            ST["stale"] += 1; ans.update(stale=True, why="stale"); return ans
        segs = decode(a, hot)
        ans["ms"] = int((time.time() - t0) * 1000)
    why, text, raw, num = judge(segs)
    ans.update(num, why=why, text=text, raw=raw)
    ST["n"] += 1; ST["ms"], ST["q"] = ans["ms"], ans["q"]
    return ans

class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _send(self, code, obj):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code); self.send_header("Content-Type", "application/json"); self.send_header("Content-Length", str(len(b)))
        self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if self.path == "/ping": return self._send(200, dict(ST, ctx=CTX))
        self._send(404, {"error": "no"})
    def do_POST(self):
        t_in = time.time()
        if self.path not in ("/hear", "/voice"): return self._send(404, {"error": "no"})
        try:
            n = int(self.headers.get("Content-Length") or 0)
            o = json.loads(self.rfile.read(n) or b"{}") if 0 <= n <= MAX_BODY else None
        except ValueError: return self._send(400, {"error": "not json"})
        if o is None: return self._send(413, {"error": "too big"})
        if not isinstance(o, dict): return self._send(400, {"error": "not an object"})
        try: ans = voice(o) if self.path == "/voice" else hear(o, t_in)
        except Bad as e: return self._send(400, {"error": str(e)})
        except (ImportError, OSError) as e: return self._send(503, {"error": "no voice model: " + str(e)[:120]})   # (not fetched yet)
        except Exception as e: return self._send(500, {"error": str(e)[:200]})
        self._send(200, ans)

if __name__ == "__main__":
    sys.path.insert(0, "/ears/py")
    with open(__file__, "rb") as fh: ST["ver"] = hashlib.sha256(fh.read()).hexdigest()[:12]   # the agent compares it with its own
    from faster_whisper import WhisperModel
    ST["model"] = os.environ.get("EARS_MODEL", "small")
    M = WhisperModel(ST["model"], device="cpu", compute_type="int8", cpu_threads=int(os.environ.get("EARS_THREADS", "4")), download_root="/ears/models")
    try: ctx_patch(int(os.environ.get("EARS_CTX", "1500")))
    except ValueError: pass
    if CTX:   # the window tried once on 1 s of silence: any error = whisper's own 30 s
        try:
            with LOCK: _decode(array.array("h", bytes(2 * RATE)), "")
        except Exception: ctx_off()
    threading.Thread(target=voice_warm, daemon=True).start()
    http.server.ThreadingHTTPServer(("127.0.0.1", int(os.environ.get("EARS_PORT", "8977"))), H).serve_forever()
'''
# One ssh: a container that runs but doesn't answer yet is installing / fetching the model: left alone unless __FORCE__
# (ears.py changed, or silent for an hour). The install goes to py.new and becomes py only once whole (a cut install
# never leaves a half one behind); --memory-swap = --memory: her ears never swap; cpu-shares: the cameras win the CPU.
EARS_RUN = r"""export PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin:/var/packages/Docker/target/usr/bin
D=__DIR__
if [ "__FORCE__" != 1 ] && [ "$(docker inspect -f '{{.State.Running}}' farida-ears 2>/dev/null)" = true ]; then echo "running, not answering yet"; exit 0; fi
docker rm -f farida-ears >/dev/null 2>&1
docker run -d --name farida-ears --restart unless-stopped --network host --memory 1400m --memory-swap 1400m --cpus 3 --cpu-shares 512 \
  -e EARS_PORT=__PORT__ -e EARS_MODEL=__MODEL__ -e EARS_THREADS=3 -e PIP_NO_CACHE_DIR=1 -e HF_HUB_DISABLE_TELEMETRY=1 -v $D:/ears python:3.11-slim \
  sh -c '[ -f /ears/py/.ok ] || { rm -rf /ears/py /ears/py.new && pip install -q --target /ears/py.new faster-whisper==1.1.1 requests && touch /ears/py.new/.ok && mv /ears/py.new /ears/py; }; exec python -u /ears/ears.py' 2>&1 | tail -2
"""
EARS_MIN_FREE_MB = 1800   # her ears take ~0.9 GB: started only with this much RAM free (never swap pressure on the NAS)
EARS_RSS_MB = 900         # what an answering one gives back first when it is made again (build 23)
# build 23: the container says which ears.py it runs (/ping «ver»: the first 12 hex of its sha256). Before, ears_ensure
# returned as soon as the old one answered, so a changed EARS_PY never reached the NAS; now one that answers with another
# ears.py is made again, once per version (10-20 s of «ears not up» on her side, once per deploy).
EARS_VER = hashlib.sha256(EARS_PY.encode("utf-8")).hexdigest()[:12]
EARS_WHY = ("ok", "quiet", "unsure", "loop", "none", "stale")
_ears = {"ok": False, "t": 0.0, "start": 0.0, "starts": 0, "n": 0, "fail": 0, "ms": [], "err": "", "model": "", "down": 0.0,
         "ver": "", "v": 0, "ctx": 0, "redo": "", "why": {}, "q": [], "db": [], "names": 0, "v1": 0, "retry": 0,
         "hits": [], "soft": {"yes": 0, "no": 0}}
farida_name.setup(diag=lambda m: diag(m), mem_free=lambda: _mem_free_mb())   # Dec 22 (looked up when called: tests swap diag)
farida_apps.setup(diag=lambda m: diag(m), report=lambda: (_fdiag["dev"].get("apps", ""), int(time.time() - _fdiag["t"]) if _fdiag["t"] else None), plex=lambda: _farida_plex_pass())
farida_meet.setup(diag=lambda m: diag(m), mem_free=lambda: _mem_free_mb(), ears=lambda on=None: _ears_rest(on), event=lambda s: house_event("farida", f"ملخص اجتماع ({_ar_span(s)}) جاهز"),
                  dyna=lambda: _dyna_llm(), report=lambda: (_farida_hbt["tk"].get("meet"), _farida_hbt["t"]), jobs=(JOBS, _JOBS_LOCK), model=AGENT_MODEL)
_ears_lock = threading.Lock()   # one ears_ensure at a time (its loop, «house farida ears …», a dropped answer): never two docker runs

def _mem_free_mb():
    try:
        for line in open("/proc/meminfo"):
            if line.startswith("MemAvailable:"): return int(line.split()[1]) // 1024
    except (OSError, ValueError, IndexError): pass
    return None

def _ears_num(x, lo, hi, nd=None):
    """a number in [lo, hi] from the ears' answer or her request (rounded to nd places; a whole number when nd is None),
    else None: never a bool, a text, NaN or inf"""
    if isinstance(x, bool) or not isinstance(x, (int, float)) or not lo <= x <= hi: return None
    return int(x) if nd is None else round(x, nd)

def _ears_ping(timeout=2):
    """her ears answer? (and say which ears.py runs: «ver», «v», the encoder window «ctx»)"""
    try:
        with urllib.request.urlopen(f"http://127.0.0.1:{EARS_PORT}/ping", timeout=timeout) as r: o = json.load(r)
        if not isinstance(o, dict): raise ValueError("not an object")
        _ears.update(ok=True, t=time.time(), model=str(o.get("model", ""))[:20], ver=re.sub(r"[^0-9a-f]", "", str(o.get("ver") or ""))[:16],
                     v=_ears_num(o.get("v"), 1, 99) or 1, ctx=_ears_num(o.get("ctx"), 0, 3000) or 0)
        return True
    except Exception: _ears["ok"] = False; return False

def ears_ensure(force=False):
    """Her ears' container runs THIS ears.py (looked at every 5 min; a start at most every 20 min: the first one
    installs faster-whisper and fetches the model once, onto volume1 NVMe; after that nothing is written). Not started
    with too little RAM free. One that answers with another ears.py is made again once per version (build 23); force
    («house farida ears restart») makes it again now, even while it answers."""
    if not _ears_lock.acquire(blocking=False): return _ears["ok"]   # (another thread is at it)
    try: return not farida_meet.holds() and _ears_ensure(force)   # build 85: a meeting is being written down with their RAM: they come back after it (looked at under the lock: _ears_rest waits for it)
    finally: _ears_lock.release()

def _ears_ensure(force):
    up = _ears_ping()
    old = up and _ears["ver"] != EARS_VER
    if up and not old and not force: _ears["down"] = 0.0; return True
    now = time.time()
    if up: _ears["down"] = 0.0
    elif not _ears["down"]: _ears["down"] = now
    if old and not force and _ears["redo"] == EARS_VER:   # made again for this version already and still the old one: once per deploy
        _ears["err"] = "still an older ears.py after it was made again"; return True
    if not force and now - _ears["start"] < 20 * 60: return up
    _ears["start"] = now
    try:
        os.makedirs(EARS_DIR, exist_ok=True)
        p = os.path.join(EARS_DIR, "ears.py")
        try:
            with open(p, encoding="utf-8") as fh: same = fh.read() == EARS_PY
        except OSError: same = False
        if not same:
            with open(p + ".tmp", "w", encoding="utf-8") as fh: fh.write(EARS_PY)
            os.replace(p + ".tmp", p)
        _voice_files()
        hard = force or old or not same or (not up and now - _ears["down"] > 60 * 60)
        free, need = _mem_free_mb(), EARS_MIN_FREE_MB - (EARS_RSS_MB if up else 0)   # (an answering one gives its RAM back first)
        if hard and free is not None and free < need:
            _ears["err"] = f"only {free} MB RAM free"; diag(f"farida ears: not started, only {free} MB RAM free (needs {need})"); return up
        _ears["starts"] += 1
        if old: _ears["redo"] = EARS_VER
        if hard: _ears.update(down=now, ok=False)
        cmd = (EARS_RUN.replace("__DIR__", EARS_HOST_DIR).replace("__PORT__", str(EARS_PORT)).replace("__FORCE__", "1" if hard else "0")
               .replace("__MODEL__", re.sub(r"[^a-z0-9.\-]", "", EARS_MODEL)))
        out = subprocess.run(["ssh", "-o", "BatchMode=yes", "nas", cmd], capture_output=True, text=True, errors="replace", timeout=120)
        said = (out.stdout + out.stderr).strip()[-120:]
        if "running, not answering" not in said:
            diag(f"farida ears: started ({said})" + (f"; it ran an older ears.py ({_ears['ver'] or 'v1'}, now {EARS_VER})" if old else ""))
        else: _ears["err"] = "starting (installing / fetching the model)"
    except Exception as e:
        _ears["err"] = str(e)[:120]; diag(f"farida ears: start failed: {e}")
    return False

# ---- whose voice is it (build 98; he said, Dec 24: «… تتعرف علي اصوات اللي بيكلموها و تربطهم بشخصياتهم / ولو العيال حاولوا يضحكوا عليها و يقوللها انهم حد تاني تقولهم لا مش هتعرفوا
# تضحكوا عليا انت فلان مثلا و انا عارفاك كويس»). The container turns a turn's sound into 384 numbers (voiceprint.py + its model, 18 MB, fetched ONCE from this repository's branch
# farida-voice and checked by its sum); farida_voice.py keeps what those numbers are of the people her eyes know. All of it here in the house: no sound is kept, no number and no name
# ever goes into a log, a -diag line or git; the file is readable by this program alone and written only when something was learnt.
VOICE_FILE, VOICE_OFF = "/data/farida_voices.json", "/data/farida_voices_off"
VOICE_SRC = "https://raw.githubusercontent.com/ahmedtarekhasansaber/claude-call/farida-voice/voiceprint.onnx"
VOICE_SHA, VOICE_SIZE = "e5761326e069c6e544e5b9a98d4c379f680b4438c89cd3f8a53f4e47e3fd1a17", 18311819
_voices = farida_voice.Voices(VOICE_FILE)
VOICE_NEAR = 9   # how much likelier than anybody else a known face in front of her is the one who talks (voiceprint.py measured it: surer, and not wrong more often)
_vox = {"loaded": False, "ms": [], "fail": 0, "err": "", "got": {}, "try": 0.0, "busy": False}

def _voice_have():
    try: return os.path.getsize(os.path.join(EARS_DIR, "voiceprint.onnx")) == VOICE_SIZE
    except OSError: return False

def _voice_files():
    """voiceprint.py and its model beside her ears: the code whenever it changed, the model once (a wrong or half one is thrown away; tried again after 6 h)"""
    try:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "voiceprint.py"), encoding="utf-8") as fh: code = fh.read()
        os.makedirs(EARS_DIR, exist_ok=True); p = os.path.join(EARS_DIR, "voiceprint.py")
        try:
            with open(p, encoding="utf-8") as fh: same = fh.read() == code
        except OSError: same = False
        if not same:
            with open(p + ".tmp", "w", encoding="utf-8") as fh: fh.write(code)
            os.replace(p + ".tmp", p)
    except OSError as e: _vox["err"] = str(e)[:120]; return False
    if _voice_have(): return True
    if _vox["busy"] or time.time() - _vox["try"] < 6 * 3600: return False
    _vox.update(busy=True)
    def get():
        _vox["try"] = time.time(); p = os.path.join(EARS_DIR, "voiceprint.onnx"); h = hashlib.sha256(); n = 0
        try:
            with urllib.request.urlopen(VOICE_SRC, timeout=60) as r, open(p + ".part", "wb") as f:
                while n <= VOICE_SIZE:
                    b = r.read(1 << 20)
                    if not b: break
                    h.update(b); f.write(b); n += len(b)
            if n != VOICE_SIZE or h.hexdigest() != VOICE_SHA: raise ValueError(f"not the file it should be ({n} bytes)")
            os.replace(p + ".part", p); _vox["err"] = ""; diag("farida voices: her model for voices is on the NAS now (18 MB, once)")
        except Exception as e:
            _vox["err"] = str(e)[:120]; diag("farida voices: couldn't get the model: " + str(e)[:120])
            try: os.remove(p + ".part")
            except OSError: pass
        finally: _vox["busy"] = False
    threading.Thread(target=get, daemon=True).start()
    return False

def _voice_ready():
    if not _vox["loaded"]:
        _vox["loaded"] = True
        try: _voices.load()
        except (OSError, ValueError, TypeError, AttributeError) as e: _vox["err"] = "the file: " + type(e).__name__
    return _ears["ok"] and _voice_have() and not os.path.exists(VOICE_OFF)

def _voice_kind(pid):
    """what she knows of that one: "kid" | "man" | "woman" | "old" | "" (his words about him, or what was said of him: _farida_kid)"""
    p = next((p for p in _farida_people() if p.get("id") == pid), None)
    if not p: return ""
    with _mind["lock"]: k, g, _ = _farida_kid(pid, _mind_people_names().get(pid) or {}, _mind_store())
    if p.get("role") == "owner": k, g = 0, 0 if g is None else g
    return "kid" if k == 1 else {1: "woman", 0: "man"}.get(g, "old") if k == 0 else ""

def farida_voice_in(obj):
    """POST /farida/voice (home Wi-Fi only): one turn's sound → whose voice it is.
    In:  {pcm | ulaw, fmt: as /farida/hear; talk: this talk's own number; turn: this turn's (a longer piece of the same turn takes the place of the shorter one); near: [ids of the known
         faces in front of her: a weight, never the answer], strange: a face she doesn't know is there too} → farida_voice.told() + {sec: seconds of speech, hz: how high the voice lies, ms}
    or   {talk, turn, eyes: the id of the one known face that stood in front of her, alone and surely, while he spoke a turn that had words in it, lesson: «احفظي صوتي» (true, or "new": the
         voice she has for him isn't his)}: only by this does a voice get its owner → {got: what became of it, k, of: whose voice it really was, when got is "other"}
    503 = not now"""
    if not isinstance(obj, dict): return 400, {"error": "no sound"}
    talk, turn, eyes = (_farida_txt(obj.get(k), 40) for k in ("talk", "turn", "eyes"))
    if eyes:
        if not _voice_ready(): return 503, {"error": "voices not up"}
        got = _voices.mine(eyes, talk, turn, kind=_voice_kind(eyes), lesson="new" if obj.get("lesson") == "new" else obj.get("lesson") is True) if any(p.get("id") == eyes and p.get("name") and not p.get("unk") for p in _farida_people()) else ""
        if got: _vox["got"][got] = _vox["got"].get(got, 0) + 1
        if got in ("known", "again", "moved"): diag("farida voices: " + ("one more voice she knows" if got == "known" else "one voice learnt anew" if got == "again" else "one voice was another one's") + f" ({len(_voices.known())} in all)")   # (a count, never whose)
        try: _voices.save()
        except OSError as e: _vox["err"] = "the file: " + str(e)[:80]
        return 200, {"got": got, "k": len(_voices.known()), **({"of": _voices.whose} if got == "other" else {})}
    fmt = obj.get("fmt") or ("ulaw" if obj.get("ulaw") and not obj.get("pcm") else "pcm")
    snd = obj.get(fmt) if fmt in ("pcm", "ulaw") else None
    if not snd or not isinstance(snd, str): return 400, {"error": "no sound"}
    if not _voice_ready(): return 503, {"error": "voices not up"}
    try:
        req = urllib.request.Request(f"http://127.0.0.1:{EARS_PORT}/voice", data=json.dumps({fmt: snd, "fmt": fmt}).encode(), headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=6) as r: o = json.load(r)
        sec, ms, hz = _ears_num(o.get("sec"), 0, 60, 2) or 0.0, _ears_num(o.get("ms"), 0, 60000) or 0, int(_ears_num(o.get("hz"), 0, 1000) or 0)
        vec = farida_voice.unpack(o["vec"]) if o.get("vec") else None
    except urllib.error.HTTPError as e:
        _vox["fail"] += 1; _vox["err"] = f"{e.code}"; return 400 if e.code == 400 else 503, {"error": "voices: " + str(e.code)}
    except Exception as e:
        _vox["fail"] += 1; _vox["err"] = str(e)[:80]; return 503, {"error": "voices not up"}
    _vox["ms"] = (_vox["ms"] + [ms])[-41:]
    if vec is None: return 200, {"l": [], "g": 1, "j": [], "jg": 1, "n": 0, "s": 0, "o": [], "v": {i: _voices.size(i) for i in _voices.known()}, "k": len(_voices.known()), "z": 0, "kid": 0, "sec": sec, "hz": hz, "ms": ms}
    near = [str(x)[:40] for x in obj.get("near")[:6]] if isinstance(obj.get("near"), list) else []
    return 200, {**_voices.told(vec, sec, talk, turn, prior={i: VOICE_NEAR for i in near}, guest=.5 if obj.get("strange") else farida_voice.GUEST, hz=hz), "sec": sec, "hz": hz, "ms": ms}

def farida_voices_sync():
    """people he deleted lose their voice here too (never on an empty or odd list)"""
    if not _vox["loaded"]: return 0
    ids = {p.get("id") for p in _farida_people()}; n = _voices.only(ids) if ids else 0
    if n: diag(f"farida voices: {n} forgotten with their people")
    try: _voices.save(n > 0)   # (and what was only waiting to be written, every half hour)
    except OSError as e: _vox["err"] = "the file: " + str(e)[:80]
    return n

def _farida_voices_cmd(what):
    """«house farida voices [off | on | forget]»: counts only; off = nothing is heard or learnt, what she knows stays; forget = every print goes"""
    arg = what[6:].strip()
    if arg == "off": _write600(VOICE_OFF, {"off": 1})
    elif arg == "on":
        try: os.remove(VOICE_OFF)
        except OSError: pass
        _vox["try"] = 0.0; _voice_files()
    elif arg == "forget":
        _voice_ready(); _voices.clear(); _voices.save(True); diag("farida voices: every print was thrown away")
    ready = _voice_ready(); ms = sorted(_vox["ms"])
    return json.dumps({"up": ready, "off": os.path.exists(VOICE_OFF), "model": _voice_have(), "ms_median": ms[len(ms) // 2] if ms else None, "fails": _vox["fail"], "err": _vox["err"], "got": _vox["got"], **_voices.view()}, ensure_ascii=False)

def _ears_rest(on=None):
    """for farida_meet: True = they rest (nobody is starting them at this moment, nobody will); False = back now, not at the next look; None = the MB they would give back"""
    if on is None: return EARS_RSS_MB if _ears["ok"] else 0
    if on:
        with _ears_lock: _ears.update(ok=False, err="resting: a meeting is being written down")
    else: _ears.update(start=0.0, down=0.0, err=""); ears_ensure()

def ears_loop():
    time.sleep(60)
    while True:
        try: ears_ensure()
        except Exception as e: diag(f"farida ears: {e}")
        try: _voice_files(); farida_voices_sync()
        except Exception as e: diag(f"farida voices: {e}")
        time.sleep(300)

# her name, decided HERE (build 23: one place, a fix needs no APK), on the tablet's own normalisation (harakat and
# tatweel out, أإآٱ→ا, ة→ه, ى→ي, lower case): /فا?ريد/ (فريدة / فريده / فاريدة / فريد for his male voice) or Farida in
# Latin letters, as the tablet has always looked; or «يا» (a word of its own) then, with or without a space,
# ف[اي]?ر[اي]?د(ه) ending the word: «يافردة», «يا فاردة» (how whisper writes a quick call). A bare فرد / أفراد / فردة /
# فايدة / فريق / جريدة without «يا» is not her (nor «يا فايدة», «يا فردوس», «قضايا فردية»).
_EARS_LAT = re.compile(r"\b(farida|fareeda|fareda|faridah|frida|frieda|freeda|fryda|fareedah|farid|fareed|faried)\b")
_EARS_YA = re.compile(r"(?<!\w)يا\s*ف[اي]?ر[اي]?ده?(?!\w)")
_EARS_BARE = re.compile(r"(?:يا\s*)?فا?ريده?")

def _ears_norm(t):
    t = re.sub(r"[\u064B-\u0652\u0640]", "", str(t or ""))
    return re.sub(r"[أإآٱ]", "ا", t).replace("ة", "ه").replace("ى", "ي").lower()

def _ears_v1_hit(t):   # the tablet's own test (talk.js nameIn, builds ≤ 22): what an older tablet wakes on
    n = _ears_norm(t)
    return bool(re.search(r"فا?ريد", n) or _EARS_LAT.search(n))

def _ears_name(t):
    return _ears_v1_hit(t) or bool(_EARS_YA.search(_ears_norm(t)))

def _ears_bare(t):   # the words are ONLY her name (فريدة / فريده / فريد / يا فريدة), punctuation aside
    return bool(_EARS_BARE.fullmatch(" ".join(re.sub(r"[^\w\s]", " ", _ears_norm(t)).split())))

# Dec 24 («فريده نايمه و مش عايزه تصحي لما بنادي»): a loud, sure, lone «فريدة» (-18 dB, alp -.37, nsp .02) was thrown away: the second hearing, without the hot word,
# didn't write it, and Google's pen was broken at that minute, so nobody was left to say yes. Measured (work of Dec 24, whisper small as here): her name in made-up voices, in a
# room and with noise, is found with the hot word 33 times of 64, and of those the second hearing writes it only 11 times («بريد», «ريدا», «أرى»: one short word with nothing
# around it). The quick hearing's own numbers tell a clear call from chatter: over this line (alp - .8 nsp) it is 10 of the 33, and 4 of those the second hearing lost; of 1652 pieces of
# Egyptian talk 127 got her name from the hot word and not one lone name came over it (the nearest: -.72). A lone word that rhymes with her name («قريبة», «بعيدة») can
EARS_CLEAR = -0.6

def _ears_clear(text, alp, nsp):
    """the quick hearing had no doubt: only her name, said clearly (the tablet opens on it when nobody else can tell, talk.js hunchNow)"""
    return bool(_ears_bare(text) and alp is not None and nsp is not None and alp - .8 * nsp > EARS_CLEAR)

def _ears_dropped(e):   # the container closed the connection with no answer («Remote end closed connection without response»)
    for x in (e, getattr(e, "reason", None)):
        if isinstance(x, (ConnectionResetError, ConnectionAbortedError, BrokenPipeError)) or "Remote end closed connection" in str(x or ""): return True
    return False

def _ears_ask(fmt, snd, hot, wait, t0):
    """one burst to the container -> (200, its answer) or (code, the error for her)"""
    o = None
    for again in (False, True):
        body = {fmt: snd, "fmt": fmt, "hot": hot}
        if wait: body["wait"] = max(1, wait - int((time.time() - t0) * 1000))   # what she still waits when it gets there
        try:
            req = urllib.request.Request(f"http://127.0.0.1:{EARS_PORT}/hear", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=20) as r: o = json.load(r)
            break
        except urllib.error.HTTPError as e:
            with e:
                try: eo = json.load(e)
                except Exception: eo = None
            if e.code in (400, 413):   # her request, not her ears: said as it is
                return e.code, {"error": str((eo.get("error") if isinstance(eo, dict) else "") or "bad sound")[:80]}
            err = f"HTTP Error {e.code}"
        except Exception as e:
            if not again and _ears_dropped(e):   # the container dropped it with no answer: once more when it answers again
                _ears["retry"] += 1
                if _ears_ping(2): continue
                threading.Thread(target=ears_ensure, daemon=True).start()   # (it doesn't: ears_ensure's rules, never in her request)
            err = str(e)[:120]
        _ears["fail"] += 1; _ears["err"] = err; _ears["ok"] = False
        return 503, {"error": "ears: " + err[:80]}
    return 200, (o if isinstance(o, dict) else {})

def farida_hear_in(obj):
    """POST /farida/hear (build 20; v2 build 23): her burst → what her ears on the NAS made of it. Never kept (except
    `keep` at home: the words wait in memory for her digest), never logged.
    In:  {pcm: base64 int16 LE} or {ulaw: base64 G.711 mu-law, fmt: "ulaw"}, 16 kHz mono, ≤ 30 s; hot: her name as her
         voice says it (فريدة / فريد); wait: the ms she still waits (optional); v: 2 = she reads `name` (else `text`
         carries her name for an older tablet's own test); keep, who.
    Out: {v: 2, text: the kept words, raw: all the words, name: her name was called, why: ok | quiet | unsure | loop |
         none | stale, nsp, alp, cr, db: dBFS, len: s, ms: the decode alone, q: ms in the queue} (+ stale: true);
         with her name: sure: it was heard twice (or with no hot word to copy); else sure: false + id: the second hearing
         runs now, `GET /farida/again?id=` says it (Dec 22);
         400 = her request is wrong, 503 = her ears are down (she falls back)."""
    t0 = time.time()
    if not isinstance(obj, dict): return 400, {"error": "no sound"}
    fmt = obj.get("fmt") or ("ulaw" if obj.get("ulaw") and not obj.get("pcm") else "pcm")
    if fmt not in ("pcm", "ulaw"): return 400, {"error": "unknown fmt"}
    snd = obj.get(fmt)
    if not snd or not isinstance(snd, str): return 400, {"error": "no sound"}
    hot, wait = str(obj.get("hot") or "")[:40], _ears_num(obj.get("wait"), 1, 3600000)
    if not _ears["ok"] and not _ears_ping(1): return 503, {"error": "ears not up"}
    if fmt == "ulaw" and _ears["v"] < 2 and not (_ears_ping(1) and _ears["v"] >= 2):   # (an older container, until it is made again)
        return 503, {"error": "ears not up (an older one: no mu-law yet)"}
    code, o = _ears_ask(fmt, snd, hot, wait, t0)
    if code != 200: return code, o
    text = str(o.get("text") or "")[:400]
    raw = str(o["raw"] if isinstance(o.get("raw"), str) else text)[:400]   # (an older container: its words are all it says)
    stale = o.get("stale") is True
    why = "stale" if stale else o.get("why") if o.get("why") in EARS_WHY else "ok" if text.strip() else "none"
    alp = _ears_num(o.get("alp"), -1000, 1000, 2)
    if why == "ok" and alp is not None and alp < -1.0 and _ears_bare(text):   # a lone, unsure «فريدة»: chatter copying the hot word
        text, why = "", "unsure"
    name = not stale and _ears_name(text)
    # build 22.4 (Dec 21 morning, «انا كنت نايم، ازاي اتكلمت و انا نايم ٧٨ دقيقه»): overnight in a dark room the hot word made
    # whisper write «فريدة» into a fan's hum 475 times. With nobody seen in front of her lately (strict: her request says so;
    # a tablet that doesn't say is strict), her name must be heard AGAIN without the hot word, else it wasn't said
    # 22.5 (Dec 21 at work, «بتتكلم من غير مايطلب منها ولا حد ينادي عليها»): an «unsure» answer with her name in its words
    # is ALWAYS heard again (also with him in front: office chatter woke her 3 times through the tablet's «unsure + a face»
    # rescue); heard again = her name (said twice is said), else it is out of the words the tablet sees
    unsure_name = why == "unsure" and _ears_name(raw); nsp0 = _ears_num(o.get("nsp"), 0, 1, 2)
    clear, twice = bool(hot and name and why == "ok" and _ears_clear(text, alp, nsp0)), None
    if hot and ((name and obj.get("strict") is not False) or unsure_name):
        c2, o2 = _ears_ask(fmt, snd, "", 0, t0)
        t2 = str(o2.get("text") or "")[:400] if c2 == 200 else ""
        r2 = str(o2.get("raw") or t2)[:400] if c2 == 200 else ""
        twice = _ears_name(t2) or _ears_name(r2)
        if not twice and clear: _ears["clear_kept"] = _ears.get("clear_kept", 0) + 1   # (with nobody seen for long too: not thrown away here, the tablet asks her pen)
        elif not twice:   # (no hot word to copy: her name even in its unsure words is her name)
            text, raw, name = t2, r2, False
            if why == "ok": why = "unsure"
            _ears["strict_no"] = _ears.get("strict_no", 0) + 1
        elif unsure_name and not stale:
            name, text = True, (t2 or r2); _ears["unsure_yes"] = _ears.get("unsure_yes", 0) + 1
    ans = {"v": 2, "text": text, "raw": raw, "name": name, "why": why, "nsp": nsp0, "alp": alp,
           "cr": _ears_num(o.get("cr"), 0, 1000, 2), "db": _ears_num(o.get("db"), -120, 0), "len": _ears_num(o.get("len"), 0, 3600, 1),
           "ms": _ears_num(o.get("ms"), 0, 3600000) or 0, "q": _ears_num(o.get("q"), 0, 3600000)}
    if stale: ans["stale"] = True
    if name and (_ears_num(obj.get("v"), 0, 99) or 1) < 2 and not _ears_v1_hit(text):   # an older tablet tests `text` itself
        ans["text"] = (text + " " + (hot if _ears_v1_hit(hot) else "فريدة")).strip(); _ears["v1"] += 1
    _ears["n"] += 1; _ears["why"][why] = _ears["why"].get(why, 0) + 1; _ears["names"] += int(name)
    if name:   # Dec 22: each time her name woke her, in numbers only (RAM): was it checked again, and what a check says
        hit = {"at": time.strftime("%T"), "db": ans["db"], "len": ans["len"], "alp": ans["alp"], "nsp": ans["nsp"], "bare": _ears_bare(text),
               "strict": obj.get("strict") is not False, "again": twice, "clear": clear}
        _ears["hits"] = (_ears["hits"] + [hit])[-40:]
        ans["sure"] = bool(twice) or not hot
        if not ans["sure"]:
            if clear: ans["clear"] = True
            ans["id"], a = _again_new()
            if twice is False: a["name"] = False; a["ev"].set()   # (heard again already, just above)
            else: threading.Thread(target=_ears_soft, args=(hit, fmt, snd, t0, a), daemon=True).start()
    if not stale: _ears["ms"] = (_ears["ms"] + [ans["ms"]])[-21:]
    if ans["q"] is not None: _ears["q"] = (_ears["q"] + [ans["q"]])[-21:]
    if ans["db"] is not None: _ears["db"] = (_ears["db"] + [ans["db"]])[-21:]
    if obj.get("keep") is True and text.strip(): _mind_heard(text, obj.get("who"))   # at home: her words wait for her digest (memory only)
    return 200, ans

# Dec 22 («فريده بتتكلم من غير ماحد ينادي اسمها»): the quick hearing knows which name to expect, so it finds it in a TV's
# babble too. She opens on it (fast), but makes no sound until this second hearing, without the hot word, or Google's own
# words say her name again (talk.js «doubt»). RAM only, the last 30, a yes / no and nothing else.
_again = collections.OrderedDict()
def _again_new():
    i, a = uuid.uuid4().hex[:12], {"ev": threading.Event(), "name": None}
    _again[i] = a
    while len(_again) > 30: _again.popitem(last=False)
    return i, a

def _farida_again(i, wait=6.0):
    """GET /farida/again?id=: {name: true | false | null} as soon as the second hearing is over (≤ 6 s; null = nobody knows)"""
    a = _again.get(str(i or ""))
    if a: a["ev"].wait(wait)
    return {"v": 1, "name": a["name"] if a else None}

def _ears_soft(hit, fmt, snd, t0, a=None):
    """the same sound once more without the hot word, after she was already answered: counted (soft yes / no) and told to
    the tablet that waits for it (`a`, farida/again)"""
    try:
        c2, o2 = _ears_ask(fmt, snd, "", 0, time.time())
        if c2 != 200: return
        ok = bool(_ears_name(o2.get("text")) or _ears_name(o2.get("raw")))
        hit["again"] = ok; _ears["soft"]["yes" if ok else "no"] += 1
        if a: a["name"] = ok
    except Exception: pass
    finally:
        if a: a["ev"].set()

def _ears_view():
    """`house farida ears` / state: numbers only, never words. up, which ears.py runs (ver: the container's; ver_ok: it is
    this agent's), ctx: its encoder window in mel frames (0 = whisper's own 30 s), answers per why, names: answers with
    her name, v1_text: her name added to an older tablet's text, retries after a dropped connection, the medians of the
    last 21 (ms: the decode alone, q: the queue, db: the burst's loudness)."""
    med = lambda xs: sorted(xs)[len(xs) // 2] if xs else None
    return {"up": _ears["ok"], "model": _ears["model"], "heard": _ears["n"], "fails": _ears["fail"], "starts": _ears["starts"],
            "ms_median": med(_ears["ms"]), "q_median": med(_ears["q"]), "db_median": med(_ears["db"]), "why": dict(_ears["why"]),
            "names": _ears["names"], "soft": dict(_ears["soft"]), "strict_no": _ears.get("strict_no", 0), "unsure_yes": _ears.get("unsure_yes", 0), "v1_text": _ears["v1"], "retries": _ears["retry"], "v": _ears["v"], "ctx": _ears["ctx"],
            "ver": _ears["ver"], "ver_ok": bool(_ears["ver"]) and _ears["ver"] == EARS_VER, "err": _ears["err"]}

# ---- her mind (build 20, Dec 20; he said «ليه فريده مش بتفتكر حاجه عني ولا بتسمعني عشان تغذي البروفايل بتاعي بمعلومات اكتر
# عني ولا بتستغل كلامي معاها انها تطور شخصيتها بالاشخاص و بكل فرد بتكلمه ؟ طور الجزء ده كويس»). Her memory had only the
# `remember` tool, which the voice model almost never called: «فاكرة 0 حاجة عنه». Now:
#  - every finished talk (his words and hers, who was in front, home or work) comes here (POST /farida/talk), and at home
#    what her ears write down around her (/farida/hear with keep) too. They wait in MEMORY only (≤ 24 h; on a restart
#    they are kept in /data/farida_mind_pending.json and read back + deleted at start). No sound is ever kept.
#  - a digest (one short Gemini text call from the NAS with her key: a few minutes after a talk, every 3 h for what she
#    heard, once at night) turns them into: facts per person, how she is with each one (bond), things to ask them next
#    time, the house's facts, and her own personality growing (self). /data/farida_mind.json (600), written after a
#    digest or a change only.
#  - the tablet reads it (GET /farida/mind.json) into what she knows about whoever is in front and her prompt; her
#    remember / forget tools write here too (POST /farida/mind); his phone shows and deletes every fact.
# Names and words never reach a log: diag says counts only.
FARIDA_MIND, FARIDA_MIND_PENDING = "/data/farida_mind.json", "/data/farida_mind_pending.json"
MIND_FACTS_N, MIND_BOND_N, MIND_ASK_N, MIND_HOUSE_N, MIND_SELF_N, MIND_GONE_N = 40, 8, 3, 30, 15, 200
MIND_DAY_MAX, MIND_TALK_WAIT, MIND_TALK_GAP, MIND_HEARD_GAP = 40, 90, 5 * 60, 3 * 3600   # Dec 22 «لازم تقرا كل محادثه باستمرار»: every talk, soon (was 12 a day, 20 min apart)
MIND_LESSONS_N = 25
MIND_MODELS = ["gemini-flash-latest", "gemini-2.5-flash", "gemini-flash-lite-latest", "gemini-2.5-flash-lite"]
MIND_PAST_N = 60
MIND_BARE_N = 20   # of them, talks with none of his words
_PID = re.compile(r"[A-Za-z0-9_\-]{1,64}")
_mind = {"lock": threading.RLock(), "talks": [], "heard": [], "store": None, "dirty": False, "last": 0.0, "day": "", "n_day": 0,
         "off_until": 0.0, "err": "", "model": "", "res": "", "talk_end": 0.0, "night": "", "loaded": False, "past": [], "skip": {}}

def _mind_models(now=None):
    """Dec 22 (no digest all day: «quota day … flash-latest:429 | 2.5-flash:404 | flash-lite-latest:503 | 2.5-flash-lite:404»):
    the models Google really gives her key (_gmod, read once a day), the full ones before the lite ones, then the names
    above; one that said 404 or «per day» waits (_mind["skip"]: model → until when)."""
    now = now or time.time()
    try: got = _gmod_view()["check"]
    except Exception: got = []
    got = [m for m in got if "lite" not in m] + [m for m in got if "lite" in m]
    out = []
    for m in got + MIND_MODELS:
        if m not in out and _mind["skip"].get(m, 0) <= now: out.append(m)
    return out or list(MIND_MODELS)

def _mind_norm(t):
    t = re.sub(r"[\u064B-\u0652\u0640]", "", str(t or ""))
    t = re.sub(r"[أإآٱ]", "ا", t).replace("ة", "ه").replace("ى", "ي")
    return re.sub(r"\s+", " ", re.sub(r"[\u00ab\u00bb\"'.,!?\u061f\u060c:;()\-]", " ", t)).strip().lower()

def _mind_same(a, b):
    na, nb = _mind_norm(a), _mind_norm(b)
    if not na or not nb: return False
    if na == nb or na in nb or nb in na: return True
    A, B = {w for w in na.split() if len(w) > 1}, {w for w in nb.split() if len(w) > 1}
    return bool(A and B) and len(A & B) / min(len(A), len(B)) >= .75 and min(len(A), len(B)) >= 3

def _mind_txt(x, n=200):
    return re.sub(r"\s+", " ", re.sub(r"[\x00-\x1f<>]", " ", str(x or ""))).strip()[:n]

def _mind_blank():
    return {"people": {}, "house": [], "self": [], "lessons": [], "gone": [], "digests": 0, "at": 0}

def _mind_store():
    """the mind (in memory once read)"""
    if _mind["store"] is None:
        try:
            with open(FARIDA_MIND, encoding="utf-8") as fh: s = json.load(fh)
            if not isinstance(s, dict): s = _mind_blank()
        except (OSError, ValueError): s = _mind_blank()
        for k, v in _mind_blank().items(): s.setdefault(k, v)
        _mind["store"] = s
    return _mind["store"]

def _mind_save(force=True):
    s = _mind_store()
    if not force: _mind["dirty"] = True; return
    _write600(FARIDA_MIND, s); _mind["dirty"] = False

def _mind_person(s, pid):
    p = s["people"].get(pid)
    if not isinstance(p, dict):
        p = s["people"][pid] = {"facts": [], "bond": [], "ask": [], "talks": 0, "mins": 0.0, "first": 0, "last": 0}
    for k, v in (("facts", []), ("bond", []), ("ask", []), ("talks", 0), ("mins", 0.0), ("first", 0), ("last", 0)): p.setdefault(k, v)
    return p

def _mind_add(lst, text, src, cap, now=None):
    """a fact into a list of {t, at, src}: the same (or one inside the other) is replaced by the newer words. → added"""
    t = _mind_txt(text)
    if len(t) < 3: return False
    for i, f in enumerate(lst):
        if _mind_same(f.get("t"), t):
            if _mind_norm(f.get("t")) == _mind_norm(t): return False
            lst.pop(i); break
    lst.append({"t": t, "at": int(now or time.time()), "src": src})
    while len(lst) > cap: lst.pop(0)
    return True

def _mind_drop(lst, text):
    n = len(lst); lst[:] = [f for f in lst if not _mind_same(f.get("t"), text)]
    return n - len(lst)

def _mind_gone(s, pid, text):
    s["gone"] = [g for g in s["gone"] if time.time() - g.get("at", 0) < 30 * 86400][-(MIND_GONE_N - 1):]
    s["gone"].append({"pid": pid, "t": _mind_txt(text), "at": int(time.time())})

def _mind_people_names():
    """id → (name as she says it, role, his words) for the people she knows (owner first)"""
    call = _farida_conf().get("call") or ""
    out = {}
    for p in sorted(_farida_people(), key=lambda x: (x.get("role") != "owner", x.get("role") != "family", -(x.get("seen_at") or 0))):
        pid = p.get("id")
        if not isinstance(pid, str): continue
        out[pid] = {"name": (call if p.get("role") == "owner" and call else p.get("name") or ""), "role": p.get("role"),
                    "who": p.get("who") or "", "how": p.get("how") or "", "notes": p.get("notes") or [], "seen_at": p.get("seen_at") or 0}
    return out

def _mind_ids(x, known=None):
    ids = [i for i in (x if isinstance(x, list) else []) if isinstance(i, str) and _PID.fullmatch(i)][:6]
    return [i for i in ids if known is None or i in known]

# ---- build 24 part 3 (he said Dec 21 «كمّل الجزء التالت: تفهم وترد من غير نت»): with no internet she still answers.
# Her NAS's ears already write his words (whisper, on the LAN); /farida/think answers them from the house: what the NAS
# knows by itself (the time, the date, the weather it last read, the internet line), else the Dynabook's own model
# (ollama, on the LAN, when it answers), else a short honest line. Nothing is kept; no paid service; nothing leaves the
# house. The ollama on the NAS stays off (his rule): only the Dynabook's.
FARIDA_LLM_MODELS = ("qwen2.5", "qwen3", "gemma", "llama3", "aya", "mistral")
_flm = {"host": "", "model": "", "at": 0.0, "ok": 0, "fail": 0, "rule": 0, "none": 0, "ms": 0}

def _dyna_llm():
    """(base url, model) of the Dynabook's ollama, checked at most every 10 min; ("", "") when it doesn't answer."""
    if time.time() - _flm["at"] < 600: return (_flm["host"], _flm["model"])
    _flm["at"] = time.time(); _flm["host"] = _flm["model"] = ""
    try:
        with open(HOSTS_FILE, encoding="utf-8") as fh: hs = json.load(fh)
    except (OSError, ValueError): hs = {}
    ips = [str((v or {}).get("ip") or "") for k, v in (hs.items() if isinstance(hs, dict) else []) if "dyna" in str(k).lower() or "داينا" in str((v or {}).get("name", ""))]
    ips += [x for x in (os.environ.get("FARIDA_LLM_HOST", ""),) if x]
    for ip in [x for x in ips if re.fullmatch(r"[0-9.]{7,15}|[a-z0-9.-]{1,60}", x)]:
        base = f"http://{ip}:11434"
        try:
            with urllib.request.urlopen(base + "/api/tags", timeout=3) as rq: tags = json.loads(rq.read()).get("models") or []
            names = [str(m.get("name") or "") for m in tags]
            pick = next((n for pref in FARIDA_LLM_MODELS for n in names if n.lower().startswith(pref)), names[0] if names else "")
            if pick:
                if (base, pick) != (_flm.get("was_host"), _flm.get("was_model")): diag(f"farida think: the Dynabook's model answers ({pick})")
                _flm.update(host=base, model=pick, was_host=base, was_model=pick); break
        except Exception: continue
    return (_flm["host"], _flm["model"])

_AR_DAYS = ("الاتنين", "التلات", "الأربع", "الخميس", "الجمعة", "السبت", "الحد")
_AR_MONTHS = ("يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر")

def _farida_rule(said, call=""):
    """What the NAS can answer by itself (Egyptian, short); None when it can't."""
    s = re.sub(r"[\u064b-\u0652\u0640]", "", str(said or "")).replace("أ", "ا").replace("إ", "ا").replace("ة", "ه")
    lt = time.localtime(); you = f" يا {call}" if call else ""
    if re.search(r"الساعه\s*(كام|كم)|كام\s*الساعه|الوقت\s*كام", s):
        h = lt.tm_hour % 12 or 12; part = "الصبح" if lt.tm_hour < 12 else "الضهر" if lt.tm_hour < 15 else "العصر" if lt.tm_hour < 18 else "بالليل"
        return f"الساعة {h}:{lt.tm_min:02d} {part}{you}."
    if re.search(r"النهارده\s*(ايه|كام|يوم)|التاريخ|انهي\s*يوم|يوم\s*ايه", s):
        return f"النهارده {_AR_DAYS[lt.tm_wday]} {lt.tm_mday} {_AR_MONTHS[lt.tm_mon - 1]}{you}."
    if re.search(r"الجو|الطقس|(^|\s)(حر|برد)(\s|$)|درجه\s*الحراره", s):
        with _wx_lock: wx = _wx["data"]
        try:
            t = wx["now"]["t"]
            if t is not None: return f"الجو دلوقتي {t} درجة{you}، ده آخر اللي قريته قبل ما النت يفصل."
        except Exception: pass
        return "مش عارفة الجو دلوقتي، النت فاصل ومقرتوش من بدري."
    if re.search(r"النت|الانترنت|الواي\s*فاي|الراوتر", s):
        return f"النت فاصل دلوقتي{you}، بس أنا شغالة من جوه البيت وسامعاك. أول ما يرجع هقدر أعمل كل حاجة تاني."
    if re.search(r"(انتي|انت)\s*(سامعاني|معايا|هنا)|سامعاني", s):
        return f"أيوه سامعاك{you}، النت فاصل بس أنا معاك من جوه البيت."
    return _farida_rule_more(s, you)

# night 1 (Dec 21, the owner's ask «استغلال ال resources المحليه … لو الانترنت قطع او بطئ»): more of what the house can
# answer by itself, in Egyptian, short: greetings and thanks, how she is, who she is, good night, a sum for the kids, a
# clean joke. Never «سلام» alone (his rule for the voice).
_FARIDA_JOKES = (
    "مرة واحد بيسأل صاحبه: إنت بتعرف تعوم؟ قاله: لأ. قاله: أمال لابس مايوه ليه؟ قاله: عشان أنا بعرف ألبس!",
    "مرة نملة اتجوزت فيل، تاني يوم الفيل مات، النملة قعدت تعيط: هقضي عمري كله أدفن فيه!",
    "مرة واحد بخيل وقع منه جنيه في البحر، نط وراه، طلع ومعاه سمكة وقال: كده أحسن، كسبت غدا!",
    "مرة كتكوت دخل مدرسة، المدرّس سأله: اسمك إيه؟ قاله: كتكوت. قاله: واسم أبوك؟ قاله: كتكوت كبير!",
    "مرة واحد قال لمراته: أنا حاسس إني نحلة. قالتله: ليه؟ قالها: أصلي شغّال من الصبح وبطني بتزنّ!",
    "مرة واحد اشترى ساعة مية، رجعها تاني يوم، قالوله فيها إيه؟ قالهم: كل ما أبصلها ألاقيها ناشفة!",
)
_AR_NUMS = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")
_AR_WORDNUMS = tuple((w, n) for n, ws in enumerate((("صفر",), ("واحد", "واحده"), ("اتنين", "اثنين"), ("تلاته", "ثلاثه", "تلات"),
    ("اربعه", "اربع"), ("خمسه", "خمس"), ("سته", "ست"), ("سبعه", "سبع"), ("تمانيه", "ثمانيه", "تمن"), ("تسعه", "تسع"),
    ("عشره", "عشر"), ("حداشر",), ("اتناشر",), ("تلتاشر",), ("اربعتاشر",), ("خمستاشر",), ("ستاشر",), ("سبعتاشر",),
    ("تمنتاشر",), ("تسعتاشر",), ("عشرين",))) for w in ws)

def _farida_sum(s):
    """«٣ زائد ٥» / «كام في كام» / «10 ÷ 2»: the answer said in digits, or None."""
    t = s.translate(_AR_NUMS)
    for w, n in _AR_WORDNUMS: t = re.sub(r"(^|\s)" + w + r"(?=\s|$)", r"\g<1>" + str(n), t)
    m = re.search(r"(\d{1,6}(?:\.\d+)?)\s*(\+|-|×|x|\*|÷|/|زائد|زايد|ناقص|في|ضرب|ضرب في|على|علي|قسمه|قسمه على)\s*(\d{1,6}(?:\.\d+)?)", t)
    if not m: return None
    # «١٠ ناقص خمسه وعشرين»: only «خمسه» became a number: a compound number word is not ours to guess
    if re.match(r"\s*و\s*(عشر|تلات|ثلاث|اربع|أربع|خمس|ست|سبع|تمان|ثمان|تسع|مي|مية|ميه)", t[m.end():]) or re.search(r"(عشر|تلات|اربع|خمس|ست|سبع|تمان|تسع)\S*\s+و\s*$", t[:m.start()]): return None
    a, op, b = float(m.group(1)), m.group(2), float(m.group(3))
    if op in ("+", "زائد", "زايد"): r = a + b
    elif op in ("-", "ناقص"): r = a - b
    elif op in ("×", "x", "*", "في", "ضرب", "ضرب في"): r = a * b
    else:
        if b == 0: return "مفيش قسمة على صفر، دي حتى الآلة الحاسبة بتزعل منها!"
        r = a / b
    r = int(round(r)) if abs(r - round(r)) < 1e-9 else round(r, 2)
    fa = lambda x: int(x) if x == int(x) else x
    return f"{fa(a)} {'زائد' if op in ('+', 'زائد', 'زايد') else op if op in ('-', '×', '*', '÷', '/') else op} {fa(b)} يطلعوا {r}."

# night 1 (cycle 26): short stories and riddles for the children with no internet and no Dynabook (written for her, Egyptian)
_FARIDA_STORIES = (
    "كان فيه أرنب صغير اسمه بندق، كل يوم يجري ويقول أنا أسرع واحد في الغابة. في يوم لقى سلحفاة تعبانة شايلة أكل لعيالها، "
    "وقف وشال معاها لحد بيتها. فهم ساعتها إن الأحلى من إنك تبقى أسرع واحد، إنك تبقى أطيب واحد. توتة توتة خلصت الحدوتة!",
    "كان فيه قمر صغير زعلان عشان النجوم كتير وهو لوحده. البومة قالتله: من غيرك الناس مش هتلاقي طريقها بالليل. "
    "من يومها والقمر بيطلع كل ليلة مبسوط ونوّره أكبر. توتة توتة خلصت الحدوتة!",
    "كان فيه عصفورة صغيرة خايفة تطير أول مرة. مامتها قالتلها: افردي جناحاتك وبصّي قدامك مش تحت. "
    "طارت شوية صغيرين، وبعدين أكتر، ولما رجعت قالت: الحاجة اللي بنخاف منها بتصغر لما نجربها. توتة توتة خلصت الحدوتة!",
    "كان فيه قطة اسمها مشمشة بتحب اللبن أوي، وفي يوم لقت الكوباية فاضية. بدل ما تزعل، راحت تساعد جدتها في المطبخ، "
    "وجدتها عملتلها أحلى كوباية لبن بالعسل. الحاجة الحلوة بترجعلك لما تعمل حاجة حلوة. توتة توتة خلصت الحدوتة!",
    "كان فيه شجرة كبيرة في جنينة، كل العصافير بتنام عليها. في يوم الهوا جامد والعصافير خافت، "
    "الشجرة قالتلهم: امسكوا في بعض كويس. فضلوا جنب بعض لحد ما الهوا هدي. واحنا كمان أقوى وإحنا مع بعض. توتة توتة خلصت الحدوتة!",
)
# (riddle, the words that count as the right answer, the answer said)
_FARIDA_RIDDLES = (
    ("حاجة كل ما تاخد منها تكبر، تبقى إيه؟", ("حفره", "الحفره"), "الحفرة!"),
    ("حاجة ليها سنان ومابتعضش، تبقى إيه؟", ("مشط", "المشط"), "المشط!"),
    ("حاجة بتمشي من غير رجلين وبتعيط من غير عينين، تبقى إيه؟", ("سحاب", "السحاب", "سحابه", "السحابه"), "السحابة!"),
    ("حاجة ليها عقارب ومابتلدغش، تبقى إيه؟", ("ساعه", "الساعه"), "الساعة!"),
    ("حاجة بتتكسر من غير ما حد يلمسها، تبقى إيه؟", ("وعد", "الوعد", "سكوت", "السكوت"), "الوعد! (ولو قلت السكوت كمان صح)"),
    ("حاجة ليها رقبة ومالهاش راس، تبقى إيه؟", ("ازازه", "الازازه", "قزازه", "القزازه", "زجاجه"), "الإزازة!"),
    ("حاجة كل ما تنشف تتبل، تبقى إيه؟", ("فوطه", "الفوطه", "بشكير", "منشفه"), "الفوطة!"),
)

def _farida_norm(t):
    """his words for the rules: no diacritics, أ/إ/آ → ا, ة → ه, no punctuation"""
    return re.sub(r"[؟?!.،,]", " ", re.sub(r"[\u064b-\u0652\u0640]", "", str(t or "")).replace("أ", "ا").replace("إ", "ا").replace("آ", "ا").replace("ة", "ه"))

def _farida_riddle_answer(prev, said):
    """his answer to the riddle she asked in her last line: «برافو» or the answer; None if her last line was no riddle"""
    for q, ok, a in _FARIDA_RIDDLES:
        if q in str(prev or ""):
            s = _farida_norm(said)
            if re.search(r"(^|\s)(كام|ايه|امتى|فين|ليه)(\s|$|[؟?])", s): return None   # a question of his, not an answer
            if re.search(r"(^|\s)(لا|مش)\s*(عايز|عاوز|عايزه|عاوزه)|(^|\s)(خلاص|كفايه|بطلي)(\s|$)", s): return "ماشي، لما تحب نلعب تاني قولي."
            if any(re.search(r"(^|\s|ال)" + w + r"(\s|$|[؟?!.])", s) for w in ok): return f"برافو عليك! صح، {a} عايز فزورة تانية؟"
            if re.search(r"مش\s*عارف|معرفش|قولي|قوليلي|استسلم", s): return f"الإجابة: {a} عايز فزورة تانية؟"
            return f"لأ، قربت! الإجابة: {a} عايز فزورة تانية؟"
    return None

def _farida_rule_more(s, you):
    if re.search(r"حدوته|حواديت|حكايه|قصه", s) or re.search(r"احكي\s*(لي|لنا|لينا)?\s*$", s):   # «احكيلي عن …» goes on to the model
        return _FARIDA_STORIES[int(time.time() // 60) % len(_FARIDA_STORIES)]
    if re.search(r"فزوره|فوازير|لغز", s):
        return "فزورة: " + _FARIDA_RIDDLES[int(time.time() // 60) % len(_FARIDA_RIDDLES)][0]
    if re.search(r"[0-9٠-٩]|زائد|زايد|ناقص|ضرب|قسمه|(^|\s)(في|على)\s", s):
        r = _farida_sum(s)
        if r: return r
    if re.search(r"صباح\s*الخير", s): return f"صباح النور{you}! النت فاصل شوية بس أنا صاحية ومعاك."
    if re.search(r"مساء\s*الخير", s): return f"مساء النور{you}! النت فاصل بس أنا معاك من جوه البيت."
    if re.search(r"السلام\s*عليكم", s): return f"وعليكم السلام ورحمة الله{you}."
    if re.search(r"تصبحي\s*على\s*خير|تصبحي\s*علي\s*خير|انا\s*(هنام|رايح\s*انام)", s): return f"وانت من أهله{you}، نوم الهنا."
    if re.search(r"(^|\s)(شكرا|متشكر|متشكرين|ميرسي|تسلمي)", s): return f"العفو{you}، تحت أمرك."
    if re.search(r"(ازيك|عامله\s*ايه|اخبارك|عاملة\s*ايه|انتي\s*كويسه)", s):
        return f"أنا كويسة الحمد لله{you}، النت بس فاصل فأنا شغالة من جوه البيت. وانت عامل إيه؟"
    if re.search(r"(انتي|انت)\s*مين|اسمك\s*ايه", s): return "أنا فريدة، مساعدة البيت. النت فاصل دلوقتي بس لسه بقدر أرد على حاجات بسيطة."
    if re.search(r"(^|\s)(نكته|نكت|نكتة)(\s|$)|ضحكيني|حاجه\s*تضحك", s):
        return _FARIDA_JOKES[int(time.time() // 60) % len(_FARIDA_JOKES)]
    return None

def farida_think_in(obj):
    """POST /farida/think {turns: [{r: u|m, t}], name, call, place}: her answer from the house (no internet): {text, by}."""
    if not isinstance(obj, dict): return 400, {"error": "not json"}
    turns = [t for t in (obj.get("turns") if isinstance(obj.get("turns"), list) else [])[-8:]
             if isinstance(t, dict) and t.get("r") in ("u", "m") and isinstance(t.get("t"), str)]
    if not turns or turns[-1]["r"] != "u": return 400, {"error": "no words"}
    said = turns[-1]["t"][:400]
    name = re.sub(r"[^\w\s\u0600-\u06FF]", "", str(obj.get("name") or "فريدة"))[:20] or "فريدة"
    call = re.sub(r"[^\w\s\u0600-\u06FF]", "", str(obj.get("call") or ""))[:20]
    # night 1: her games on the tablet need no internet: the house only says which one, the tablet plays it
    sg = re.sub(r"[\u064b-\u0652\u0640]", "", said).replace("ة", "ه").replace("أ", "ا")
    if re.search(r"حجره\s*(و\s*)?ورقه|ورقه\s*(و\s*)?مقص", sg): _flm["rule"] += 1; return 200, {"text": "", "tool": "rps", "by": "nas"}
    if re.search(r"كام\s*(صباع|صوابع)|عدي\s*صوابع", sg): _flm["rule"] += 1; return 200, {"text": "", "tool": "count_fingers", "by": "nas"}
    if re.search(r"استغمايه|نستخبى", sg): _flm["rule"] += 1; return 200, {"text": "", "tool": "hide_seek", "by": "nas"}
    if re.search(r"اعملي\s*(وش|وشوش|حركات)|وشوش\s*مضحك|ضحكيني\s*بوشك", sg): _flm["rule"] += 1; return 200, {"text": "", "tool": "make_faces", "by": "nas"}   # cycle 32
    prev = next((t["t"] for t in reversed(turns[:-1]) if t["r"] == "m"), "")
    r = _farida_riddle_answer(prev, said) if prev.startswith("فزورة") else None   # cycle 26: his answer to her riddle
    if r and not r.startswith("برافو"): r = _farida_rule(said, call) or r   # another question after a riddle is that question
    sn = _farida_norm(said)
    if not r and prev.endswith("عايز فزورة تانية؟") and re.search(r"(^|\s)(لا|لاء|مش)(\s|$)", sn): r = "ماشي، لما تحب نلعب تاني قولي."
    if not r and prev.endswith("عايز فزورة تانية؟") and re.search(r"(^|\s)(اه|ايوه|ايوا|يلا|ماشي|تاني|كمان|عايز|اكيد)(\s|$)", sn):
        last = next((i for i, x in enumerate(_FARIDA_RIDDLES) if x[2] in prev), -1)   # the next one, never the same twice
        r = "فزورة: " + _FARIDA_RIDDLES[(last + 1) % len(_FARIDA_RIDDLES)][0]
    r = r or _farida_rule(said, call)
    if r: _flm["rule"] += 1; return 200, {"text": r, "by": "nas"}
    host, model = _dyna_llm()
    if host:
        sysp = (f"إنتي {name}، مساعدة البيت بتتكلمي مصري عامي بس، بنت لطيفة ودمها خفيف. النت فاصل دلوقتي فإنتي بتردي من جوه البيت: "
                "ردّي في جملة أو اتنين قصيرين بالمصري، من غير إيموجي ولا رموز ولا إنجليزي. لو طلب حاجة محتاجة نت (يوتيوب، أخبار، مكالمة، "
                "الكاميرات من بره) قوليله بلطف إنها هترجع أول ما النت يرجع. ماتألفيش معلومات." + (f" بتناديه «{call}»." if call else ""))
        msgs = [{"role": "system", "content": sysp}] + [{"role": "assistant" if t["r"] == "m" else "user", "content": t["t"][:400]} for t in turns]
        t0 = time.time()
        try:
            body = json.dumps({"model": model, "messages": msgs, "stream": False, "options": {"num_predict": 120, "temperature": .6}, "keep_alive": "10m"}).encode()
            req = urllib.request.Request(host + "/api/chat", data=body, headers={"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=25) as rq: out = json.loads(rq.read())
            text = re.sub(r"<think>.*?</think>", "", str((out.get("message") or {}).get("content") or ""), flags=re.S).strip()
            if text:
                _flm["ok"] += 1; _flm["ms"] = int((time.time() - t0) * 1000)
                return 200, {"text": text[:400], "by": "dynabook"}
        except Exception as e:
            _flm["fail"] += 1; _flm["at"] = 0.0
            if _flm["fail"] in (1, 5, 20): diag(f"farida think: the Dynabook's model didn't answer: {str(e)[:80]}")
    _flm["none"] += 1
    return 200, {"text": f"النت فاصل دلوقتي{(' يا ' + call) if call else ''}، فمش قادرة أجاوب على دي. اسألني على الساعة أو التاريخ أو الجو، أو استنى النت يرجع.", "by": "none"}

TALK_MARKS = 260
_TALK_LOG = re.compile(r"[\w .:+/=,<>-]{1,60}", re.A)
def _talk_log(x):
    """a talk's timeline from the tablet: short ASCII codes and numbers (never a word he said), ≤ TALK_MARKS of them"""
    return [e for e in (x if isinstance(x, list) else []) if isinstance(e, str) and _TALK_LOG.fullmatch(e)][:TALK_MARKS]

def farida_talk_in(obj):
    """POST /farida/talk {lines: [{r: he|she, t, w: whose voice it was, when she was sure of it (build 98)}], who: [ids in front, or heard], place: home|office, mins, log}: a finished talk.
    log (Dec 22): the talk's timeline, codes and numbers only (`_talk_log`): why it opened, each turn's times, why it ended."""
    if not isinstance(obj, dict): return 400, {"error": "not json"}
    lines, by = [], _mind_people_names()
    for l in (obj.get("lines") if isinstance(obj.get("lines"), list) else [])[:240]:
        if not isinstance(l, dict) or l.get("r") not in ("he", "she"): continue
        t = _mind_txt(l.get("t"), 600)
        if t: lines.append({"r": l["r"], "t": t, **({"w": l["w"]} if l["r"] == "he" and isinstance(l.get("w"), str) and l["w"] in by else {})})
    try: mins = max(0.0, min(60.0, float(obj.get("mins") or 0)))
    except (TypeError, ValueError): mins = 0.0
    now = time.time()
    if not any(l["r"] == "he" for l in lines):   # none of his words were written down, or she was silent (Dec 23): when things happened, for the reader of `house farida talks` only
        if _talk_log(obj.get("log")):
            with _mind["lock"]:
                bare = [x for x in _mind["past"] if x.get("bare")]
                _mind["past"] = [x for x in _mind["past"] if not (len(bare) >= MIND_BARE_N and x is bare[0])] + [{
                    "at": now, "who": _mind_ids(obj.get("who"), _mind_people_names()), "place": "office" if obj.get("place") == "office" else "home",
                    "lines": lines, "mins": round(mins, 1), "log": _talk_log(obj.get("log")), "bare": 1}]
        return 200, {"ok": True, "kept": False}
    with _mind["lock"]:
        known = _mind_people_names()
        who = _mind_ids(obj.get("who"), known)
        place = "office" if obj.get("place") == "office" else "home"
        log = _talk_log(obj.get("log"))
        _mind["talks"].append({"at": now, "who": who, "place": place, "lines": lines, "mins": round(mins, 1), **({"log": log} if log else {})})
        _mind["talks"] = [x for x in _mind["talks"] if now - x["at"] < 86400][-60:]
        _mind["talk_end"] = now
        s = _mind_store()
        for pid in who:
            p = _mind_person(s, pid); p["talks"] += 1; p["mins"] = round(p["mins"] + mins, 1); p["last"] = int(now)
            if not p["first"]: p["first"] = int(now)
        _mind_save(force=False)
    return 200, {"ok": True, "kept": True}

def _mind_from_call(d):
    """build 23 (Dec 20 «عايزها تتعلم من نفس كلام farida mobile عشان تطور بسرعه»): a call with the phone's فريدة is a talk
    for her memory too: what he said and what she answered, filed under the owner (the call is always him), at home.
    Only a call where he said something; at most 240 lines; nothing written to the disk here (the digest does that)."""
    lines = []
    for x in (d.get("lines") if isinstance(d.get("lines"), list) else [])[-240:]:
        if not isinstance(x, dict) or "<noise>" in str(x.get("text", "")): continue
        t = _mind_txt(x.get("text"), 600)
        if t: lines.append({"r": "he" if x.get("who") == "owner" else "she", "t": t})
    if not any(l["r"] == "he" for l in lines): return False
    owner = next((p.get("id") for p in _farida_people() if p.get("role") == "owner"), None)
    now = time.time()
    with _mind["lock"]:
        _mind["talks"].append({"at": now, "who": [owner] if owner else [], "place": "home", "lines": lines, "call": 1})
        _mind["talks"] = [x for x in _mind["talks"] if now - x["at"] < 86400][-60:]
        _mind["talk_end"] = now; _mind["calls"] = _mind.get("calls", 0) + 1
    return True

def _mind_heard(text, who, now=None):
    """her ears wrote something down at home (keep): in memory until the next digest (≤ 24 h)"""
    t = _mind_txt(text, 400)
    if len(t) < 4: return
    now = now or time.time()
    with _mind["lock"]:
        _mind["heard"].append({"at": now, "who": _mind_ids(who), "t": t})
        _mind["heard"] = [x for x in _mind["heard"] if now - x["at"] < 86400][-4000:]   # 24.28: a day of her tablet's Whisper too

# 24.28: her Whisper model on the NAS. Fetched once into /data (a one-time 375 MB write on the NVMe, never again), then
# served to her tablet over the house Wi-Fi: after that no internet. Dec 22 (he said «جهّز الموديل المصري الأدق وحطه على
# التابلت»): the Egyptian fine-tune (IbrahimAmin/code-switched-egyptian-arabic-whisper-small, Apache-2.0) in k2-fsa's
# sherpa-onnx format, int8, 45 MB parts on the repo's branch farida-whisper-egy (pinned commit), joined here and checked
# by sha256. 25 Egyptian clips: 44.7 % word errors vs 56.7 % for plain Whisper small.
WHISPER_DIR = "/data/whisper"
WHISPER_SRC = f"https://raw.githubusercontent.com/{REPO}/f6526400e9265ca70ec277c33368e0b9d705dec3/whisper-egy/"
WHISPER_FILES = {"egy-encoder.int8.onnx": 50_000_000, "egy-decoder.int8.onnx": 50_000_000, "egy-tokens.txt": 300_000}
WHISPER_PARTS = {"egy-encoder.int8.onnx": (3, "5acd8fd350f751fb397593faa2f365353196a496b251394da8d67a471108e827"),
                 "egy-decoder.int8.onnx": (6, "0798ebbd8599c1745fce6b7dc68dfc89663497e6c8b15b98e7c3da6f198a99d4"),
                 "egy-tokens.txt": (1, "b34b360dbb493e781e479794586d661700670d65564001f23024971d1f2fa126")}
_whisper_get = {"busy": False, "t": 0.0, "err": ""}

def _whisper_file(name):
    """the file's path when the NAS has it whole; else starts getting all of them (one at a time, at most every 10 min)"""
    fp = os.path.join(WHISPER_DIR, name)
    try:
        if os.path.getsize(fp) >= WHISPER_FILES[name]: return fp
    except OSError: pass
    if not _whisper_get["busy"] and time.time() - _whisper_get["t"] > 600:
        _whisper_get.update(busy=True, t=time.time())
        threading.Thread(target=_whisper_fetch, daemon=True, name="whisper-get").start()
    return None

def _whisper_fetch():
    try:
        os.makedirs(WHISPER_DIR, exist_ok=True)
        for name, least in WHISPER_FILES.items():
            fp = os.path.join(WHISPER_DIR, name)
            if os.path.exists(fp) and os.path.getsize(fp) >= least: continue
            parts, sha = WHISPER_PARTS[name]
            h = hashlib.sha256()
            with open(fp + ".part", "wb") as f:
                for i in range(parts):
                    with urllib.request.urlopen(f"{WHISPER_SRC}{name}.part{i:02d}", timeout=60) as r:
                        while True:
                            b = r.read(1 << 20)
                            if not b: break
                            h.update(b); f.write(b)
            if os.path.getsize(fp + ".part") < least: raise ValueError("short " + name)
            if h.hexdigest() != sha: os.remove(fp + ".part"); raise ValueError("sha256 mismatch for " + name)
            os.replace(fp + ".part", fp)
        _whisper_get["err"] = ""
        for old in os.listdir(WHISPER_DIR):   # an older model's files go
            if old not in WHISPER_FILES and not old.endswith(".part"): os.remove(os.path.join(WHISPER_DIR, old))
        diag("farida: her Whisper model is on the NAS now")
    except Exception as e:
        _whisper_get["err"] = str(e)[:120]
        diag("farida: couldn't get her Whisper model: " + str(e)[:120])
    finally: _whisper_get["busy"] = False

def farida_heard_in(obj):
    """24.28 (Dec 22, he said: «تنزل whisper علي التابلت بحيث يلقط الكلام ٢٤ ساعه … عشان فريده تتعلم من ال context
    اللي حواليها … خاصه بتطوير معلومات فريده عننا»): POST /farida/heard {lines: [{at, t, who: [ids]}]} = what Whisper on
    the tablet wrote down from her mic while she was idle (speech only, transcribed later; no sound leaves the tablet).
    The lines go to her memory's `heard` (RAM only, ≤ 24 h) like her ears' own, and the next digest learns from them.
    Counts only in the log, never words or names."""
    if not isinstance(obj, dict) or not isinstance(obj.get("lines"), list): return 400, {"error": "lines"}
    now, n = time.time(), 0
    for x in obj["lines"][:200]:
        if not isinstance(x, dict) or not isinstance(x.get("t"), str): continue
        at = x.get("at")
        at = float(at) if isinstance(at, (int, float)) and not isinstance(at, bool) and now - 86400 < at <= now + 60 else now
        who = [w for w in (x.get("who") or []) if isinstance(w, str) and _PID.fullmatch(w)][:6] if isinstance(x.get("who"), list) else []
        if len(_mind_txt(x["t"], 400)) < 4: continue
        _mind_heard(x["t"], who, now=at); n += 1
    with _mind["lock"]: _mind["listened"] = _mind.get("listened", 0) + n
    if n: diag(f"farida mind: {n} lines her tablet's Whisper wrote down")
    return 200, {"ok": True, "n": n}

def farida_mind_in(obj):
    """POST /farida/mind {add: {pid, fact}} | {forget: {pid, fact}}: her remember / forget tools (pid "house" / "self" too)."""
    if not isinstance(obj, dict): return 400, {"error": "not json"}
    act = "add" if isinstance(obj.get("add"), dict) else "forget" if isinstance(obj.get("forget"), dict) else ""
    if not act: return 400, {"error": "add or forget"}
    a = obj[act]; pid, fact = a.get("pid"), _mind_txt(a.get("fact"))
    if not isinstance(pid, str) or not _PID.fullmatch(pid) or not fact: return 400, {"error": "pid and fact"}
    with _mind["lock"]:
        s = _mind_store()
        if pid in ("house", "self"):
            lst, cap = s[pid], MIND_HOUSE_N if pid == "house" else MIND_SELF_N
        else:
            if pid not in _mind_people_names(): return 404, {"error": "not someone she knows"}
            lst, cap = _mind_person(s, pid)["facts"], MIND_FACTS_N
        n = _mind_add(lst, fact, "tool", cap) if act == "add" else _mind_drop(lst, fact)
        if act == "forget": _mind_gone(s, pid, fact)
        if n or act == "forget": s["at"] = int(time.time()); _mind_save()
    diag(f"farida mind: {'a fact kept' if act == 'add' else 'a fact forgotten'} by her tool")
    return 200, {"ok": True, "changed": bool(n)}

def _farida_mind_view():
    """GET /farida/mind.json for the tablet: what she knows per person id, the house, herself, and what was removed."""
    with _mind["lock"]:
        s = _mind_store(); now = time.time()
        ppl, nicks = {}, _nicks(s, _mind_people_names())
        for pid, p in s["people"].items():
            p = _mind_person(s, pid)
            ppl[pid] = {"facts": _nick_clean([f["t"] for f in p["facts"]], pid, nicks), "bond": _nick_clean(list(p["bond"]), pid, nicks),
                        "ask": _nick_clean([a["t"] for a in p["ask"] if a.get("until", 0) > now], pid, nicks), "talks": p["talks"], "mins": p["mins"],
                        "first": p["first"], "last": p["last"]}
        return {"people": ppl, "nicks": nicks, "kids": {pid: _farida_kid(pid, i, s)[:2] for pid, i in _mind_people_names().items() if i["role"] != "owner"},
                "house": [f["t"] for f in s["house"]], "self": [f["t"] for f in s["self"]], "lessons": [f["t"] for f in s.get("lessons") or []],
                "gone": [{"pid": g["pid"], "t": g["t"]} for g in s["gone"]], "at": s.get("at", 0)}

def _mind_facts_of(pid):
    """the phone: everything she remembers about one person (her tool's notes from the tablet + the mind)"""
    names = _mind_people_names(); info = names.get(pid)
    if not info: raise ValueError("مش لاقياه في القايمة: حدّث القايمة وجرّب تاني")
    with _mind["lock"]:
        s = _mind_store(); p = _mind_person(s, pid) if pid in s["people"] else None
        facts = [{"t": f["t"], "at": f.get("at", 0), "src": f.get("src", "")} for f in (p["facts"] if p else [])]
        for n in info["notes"]:
            if not any(_mind_same(n, f["t"]) for f in facts) and not any(g["pid"] == pid and _mind_same(g["t"], n) for g in s["gone"]):
                facts.append({"t": n, "at": 0, "src": "tool"})
        now = time.time()
        return {"id": pid, "facts": facts, "bond": list(p["bond"]) if p else [],
                "ask": [a["t"] for a in (p["ask"] if p else []) if a.get("until", 0) > now],
                "talks": p["talks"] if p else 0, "mins": p["mins"] if p else 0, "first": p["first"] if p else 0}

def _mind_count(pid, notes):
    with _mind["lock"]:
        s = _mind_store(); p = s["people"].get(pid) or {}
        facts = [f.get("t") for f in p.get("facts") or []]
        extra = [n for n in notes or [] if not any(_mind_same(n, f) for f in facts) and not any(g["pid"] == pid and _mind_same(g["t"], n) for g in s["gone"])]
        return len(facts) + len(extra), int(p.get("talks") or 0)

def _mind_fact_del(pid, text, kind="facts"):
    """the phone's delete: a fact / bond line / ask of a person, or a line of the house / herself. → removed"""
    text = _mind_txt(text)
    if not text: raise ValueError("مفيش حاجة أشيلها")
    with _mind["lock"]:
        s = _mind_store(); n = 0
        if pid in ("house", "self", "lessons"): n = _mind_drop(s.setdefault(pid, []), text)
        else:
            if not isinstance(pid, str) or not _PID.fullmatch(pid): raise ValueError("مين؟ الاسم ده مش في القايمة")
            p = _mind_person(s, pid)
            if kind == "bond": b = len(p["bond"]); p["bond"] = [x for x in p["bond"] if not _mind_same(x, text)]; n = b - len(p["bond"])
            elif kind == "ask": n = _mind_drop(p["ask"], text)
            else:
                n = _mind_drop(p["facts"], text)
                with _farida_lock:   # her tool's notes from the tablet: off the NAS copy too (the tablet drops them at its next sync)
                    lst = _farida_people(); q = next((x for x in lst if x.get("id") == pid), None)
                    if q and q.get("notes"):
                        keep = [x for x in q["notes"] if not _mind_same(x, text)]
                        if len(keep) != len(q["notes"]): n += len(q["notes"]) - len(keep); q["notes"] = keep; _farida_people_save(lst)
        _mind_gone(s, pid, text); s["at"] = int(time.time()); _mind_save()
    diag(f"farida mind: {n} line(s) removed from the phone")
    return n

def _mind_phone_view():
    """the phone's «شخصية فريدة وذاكرتها»: herself, the house, and how her learning goes (no transcripts)"""
    with _mind["lock"]:
        s = _mind_store()
        return {"self": [f["t"] for f in s["self"]], "house": [f["t"] for f in s["house"]], "digests": s.get("digests", 0),
                "at": s.get("at", 0), "last": int(_mind["last"]), "err": _mind["err"][:120], "waiting": len(_mind["talks"]) + len(_mind["heard"]), "calls": _mind.get("calls", 0),
                "moves": [{"t": m["title"], "at": m.get("at", 0)} for m in _farida_moves()[-5:]][::-1], "moves_n": len(_farida_moves()),
                "facts": sum(len(_mind_person(s, k)["facts"]) for k in list(s["people"]))}

def _mind_strip_gone(lst):
    """a people backup still carrying a note the phone removed: without it"""
    with _mind["lock"]:
        gone = list(_mind_store()["gone"])
    if not gone: return lst
    for p in lst:
        g = [x["t"] for x in gone if x.get("pid") == p.get("id")]
        if g and p.get("notes"): p["notes"] = [n for n in p["notes"] if not any(_mind_same(n, t) for t in g)]
    return lst

# ---- who is a child? (Dec 23, he said «الاولاد بيعدوا من قدام التابلت و مع ذلك فريده مش بتنادي عليهم و تصاحبهم»: she calls the children who pass,
# plays and chats with them.) His own words about somebody come first, then what the digest gathers from their talks; nobody knows = None (she
# calls them too, in words that fit anybody). Only flags ever leave here: house farida mind shows «child girl» by person id, never a name
_KID_NUM = {"سنتين": 2, "تلات": 3, "تلت": 3, "ثلاث": 3, "اربع": 4, "خمس": 5, "ست": 6, "سبع": 7, "تمن": 8, "تمان": 8, "ثمان": 8, "تسع": 9, "عشر": 10, "حداشر": 11,
            "اتناشر": 12, "تلتاشر": 13, "اربعتاشر": 14, "خمستاشر": 15, "ستاشر": 16, "سبعتاشر": 17, "تمنتاشر": 18, "تسعتاشر": 19, "عشرين": 20}
_KID_GROWN = re.compile(r" (?:مراتي|مرات\S*|زوجتي|زوجي|جوزي|المدام|امي|ماما|والدتي|والدي|ابويا|بابا|جدي|جدتي|جدو|تيته|حماتي|حمايا|خالي|خالتي|عمي|عمتي|خالو|خالتو|عمو|طنط|زميل\S*|مدير\S*|"
                        r"الشغاله|الداده|الناني|المربيه|السواق|البواب|الدكتور\S*|المدرس\S*|المهندس\S*|متجوز\S*|خطيب\S*|صاحبي|صاحبتي) ")
_KID_SMALL = re.compile(r" (?:طفل\S*|اطفال|حضانه|الحضانه|كي جي|kg\d?|ابتدائي|الابتدائي|حفيد\S*|بنوته|بنوتي|(?:بنتي|ابنتي|ابني|بنتنا|ابنتنا|ابننا|ولدي) (?:ال)?صغير\S*|(?:ال)?صغير\S* (?:بنتي|ابني)) ")
_KID_MINE = re.compile(r" (?:بنتي|ابنتي|ابني|بنتنا|ابنتنا|ابننا|ولدي|بنتى) ")
# a girl or a boy (Dec 23, 23:00: a girl was a boy for her, a word about her family had decided: «ابوها»، «اخواتها», even «ولدت»). First the word that says who they ARE («اخت ابني» is
# a girl, «صاحب بنتي» a boy: the first word, not whose they are), then «دلعها / دلعه»، «بتحب / بيحب» up to where a brother or a sister of theirs comes in, and only when none of it
# tells, «الصغيرة / الصغير». He writes «ه» for «ة»: «ابنه اختي» and «ابنه صغيره» are «ابنة»
_KID_GIRL = re.compile(r"^(?:بنت\S*|البنت|ابنت\S*|بنوت\S*|حفيدت\S*|مرات\S*|زوجتي|المدام|(?:ال)?طفله|امي|ماما|والدتي|اخت(?:ي|نا)?|خالت\S*|عمت\S*|حمات\S*|جدتي|تيته|الشغاله|الداده|الناني|المربيه|صاحبتي|صاحبه|زميلتي|زميله)$")
_KID_BOY = re.compile(r"^(?:ابن\S*|(?:ال)?ولد|ولدي|ولدنا|حفيدي|(?:ال)?طفل|جوزي|زوجي|ابويا|ابوي|بابا|والدي|اخو(?:يا|ي|نا)?|اخي|خالي|خالو|عمي|عمو|حمايا|جدي|جدو|السواق|البواب|صاحبي|صاحب|زميلي|زميل)$")
_KID_NEXT = re.compile(r"^(?:\S*ه|\S*تي|اخويا|اخوي|اخي|خالي|عمي|صاحبي)$")   # («ابنه» before one of these is «ابنة»)
_KID_DEP = set("حبيب حبيبه حبيبت روح قلب عين عيون نور دلوع دلوعه حضن مع زي شبه من عند بتاع بتاعه بتاعت ام ابو علي في عندها عنده ليها ليه لها له معاها معاه".split())   # (what comes after these is somebody of theirs)
_KID_SIB = re.compile(r"^و?(?:اخ|اخو(?:ها|ه|هم)|اخت(?:ها|ه|هم)|اخوات\S*)$")
_KID_ADJ = re.compile(r"^(?:ال)?(?:(صغيره|صغننه|صغيوره|كبيره|شقيه|دلوعه|حبيبه|قموره|كتكوته|شاطره|عسوله|وسطانيه)|(صغير|صغنن|كبير|شقي|دلوع|حبيب|شاطر|عسول|وسطاني))$")
_KID_OF = r"دلع|اسم|عند|عمر|ابو|ام|اخو|اخت|اخوات|بابا|مامت|صحاب|اصحاب|صاحبت|نادي|قول|شعر|شكل|صوت"
_KID_DOES = r"(?:حب|لعب|روح|رسم|كلم|تكلم|ضحك|زعل|خاف|ذاكر|اكل|نام|عرف|غني|رقص|جري|موت)"
_KID_HER = re.compile(r" (?:و?(?:ب|بن|هن)?(?:" + _KID_OF + r"|سن)ها|و?ب[يتن]?" + _KID_DOES + r"\S{0,3}ها|و?بت" + _KID_DOES + r"(?!\S*ه )\S*|و?(?:دي|هي))(?= )")   # («بيحبها»: her father does)
_KID_HIS = re.compile(r" (?:و?(?:ب|بن|هن)?(?:" + _KID_OF + r")ه|و?ب[يتن]?" + _KID_DOES + r"\S{0,3}ه|و?بي" + _KID_DOES + r"(?!\S*ها )\S*|و?(?:ده|هو))(?= )")
_KID_VERB = re.compile(r"^و?ب[يتن]" + _KID_DOES)
KID_YEARS = 13

def _kid_words(text):
    """his own words about somebody → (a child?, a girl?): 1, 0 or None each"""
    t = " " + _mind_norm(re.sub(r"(?<![\u0621-\u064A])[اإ]بنة(?![\u0621-\u064A])", "ابنته", str(text or ""))).translate(str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")) + " "   # («ابنة» would read «ابنه», his son)
    if not t.strip(): return None, None
    m = re.search(r" (\d{1,2}) (?:سنه|سنين|سنوات) ", t); age = int(m.group(1)) if m else None
    if age is None:
        m = re.search(r" (\S+) (?:سنه|سنين|سنوات) ", t); age = _KID_NUM.get(m.group(1)) if m else None
    if age is None and " سنتين " in t: age = 2
    kid = (1 if age <= KID_YEARS else 0) if age is not None else 1 if _KID_SMALL.search(t) else 0 if _KID_GROWN.search(t) else 1 if _KID_MINE.search(t) else None
    return kid, _kid_girl(t)[0]

def _kid_girl(t):
    """→ (1 a girl, 0 a boy, None nobody can tell; the family words that said so: from the lists above only, never a name)"""
    w = t.split(); head, by, end, skip = 0, [], len(w), -2
    for i, x in enumerate(w):
        p, n = w[i - 1] if i else "", w[i + 1] if i + 1 < len(w) else ""
        if _KID_SIB.match(x) or (x in ("اخت", "اخو") and p in _KID_DEP): end = i + 1; break   # (a brother of hers: what is said from here on is about him)
        if head: continue
        if p in _KID_DEP or _KID_VERB.match(p) or skip == i - 1: skip = i if _KID_GIRL.match(x) or _KID_BOY.match(x) else -2; continue   # («بيحب بنت خالته», «قلب ماما»)
        if _KID_GIRL.match(x) or (x == "ابنه" and _KID_NEXT.match(n)): head = 2
        elif _KID_BOY.match(x): head = -1 if x == "ابنه" else -2
        if head: by.append(x)
    c = " " + " ".join(w[:end]) + " "; her, his = [x.strip() for x in _KID_HER.findall(c)][:3], [x.strip() for x in _KID_HIS.findall(c)][:3]; v = head + len(her) - len(his)
    if not head and not her and not his:
        l = [(x, _KID_ADJ.match(x)) for i, x in enumerate(w[:end]) if i == 0 or x.startswith("ال") or w[i - 1] in ("دي", "ده", "هي", "هو", "اصغر", "اكبر")]; l = [(x, m) for x, m in l if m]
        if l: v, by = (1 if l[0][1].group(1) else -1), [l[0][0]]
        elif re.search(r" (?:اصغر|اكبر) واحده ", c): v, by = 1, ["واحده"]
        elif re.search(r" (?:اصغر|اكبر) واحد ", c): v, by = -1, ["واحد"]
    return (1 if v > 0 else 0 if v < 0 else None if not head else 1 if head > 0 else 0), " ".join(by + her + his)

def _farida_kid(pid, i, s):
    """→ [a child?, a girl?, who says so]"""
    k, g = _kid_words(i.get("who")); by = "his words" if k is not None else ""
    if k is None: k, g2 = _kid_words(i.get("how")); g = g if g is not None else g2; by = "his words" if k is not None else ""
    a = (s.get("ages") or {}).get(pid) or {}
    if k is None and a.get("a") in ("child", "teen", "adult"): k, by = int(a["a"] == "child"), "digest"
    if g is None and a.get("s") in ("girl", "boy"): g = int(a["s"] == "girl")
    o = (s.get("kid_said") or {}).get(pid) or {}   # told so (house farida kid …): it stands above all
    if o: k, g, by = o.get("k", k), o.get("g", g), "told"
    return [k, g, by]

def farida_kid(what):
    """house farida kid: who is what, and the family words it was read from (ids, never names) · kid <name or id>=girl | boy | child | grown · =- forgets what was told"""
    with _mind["lock"]:
        s, names = _mind_store(), _mind_people_names(); who, eq, v = (x.strip() for x in str(what or "").partition("="))
        if eq:
            l = [p for p, i in names.items() if (len(who) >= 4 and p.startswith(who)) or (_mind_norm(who) and _mind_norm(i["name"]) == _mind_norm(who))]
            if len(l) != 1: return f"{len(l)} people are called that: a name she knows, or the first 6 letters of an id"
            if v not in ("girl", "boy", "child", "grown", "-"): return "girl, boy, child, grown or -"
            o = (s.setdefault("kid_said", {})).setdefault(l[0], {})
            if v == "-": s["kid_said"].pop(l[0], None)
            elif v in ("girl", "boy"): o.update(g=int(v == "girl")); o.setdefault("k", 1)
            else: o.update(k=int(v == "child"))
            _mind_save(); diag("farida mind: told who is a child")
        t = lambda i: " " + _mind_norm(re.sub(r"(?<![\u0621-\u064A])[اإ]بنة(?![\u0621-\u064A])", "ابنته", str(i.get("who") or i.get("how") or ""))) + " "
        return json.dumps({p[:6]: _kid_word(_farida_kid(p, i, s)) + (" · " + _kid_girl(t(i))[1] if _kid_girl(t(i))[1] else "") for p, i in names.items() if i["role"] != "owner"}, ensure_ascii=False)

# ---- pet names (Dec 23, 22:20: he calls his girls by theirs, «و لما تشوف حد فيهم نادي عليهم»; an hour earlier she had called one of them twice by the other's, and the child
# told her so). A pet name is one person's: from his own words about them first («دلعها …»), else what `house farida nick` was told. Kept on the NAS only: never git, never a log
_NICK_SAID = re.compile(r"(?<![\u0621-\u064A])(?:و?(?:ب|بن|هن)?دلع(?:ها|ه|هم)|و?(?:اسم )?الدلع(?: بتاعها| بتاعه)?|و?(?:ب|بن)(?:ناديها|ناديه|قولها|قوله|قول لها|قول له))\s*[:=«\"،,]*\s*(?:يا\s+|هو\s+|هي\s+|ب\s+)?[«\"]?([\u0621-\u064A]{2,12})(?![\u0621-\u064A])")
_NICK_NOT = {"اوي", "كتير", "جدا", "علي", "علي طول", "دايما", "ساعات", "زياده", "شويه", "في", "من", "لما", "عشان", "بس", "كده", "حاجه", "اسم", "باسم", "كل", "مش", "انها", "انه", "ان", "وبتحب", "وبيحب"}

def _nick_of(pid, i, s):
    """somebody's pet name, "" = nobody said"""
    for t in (i.get("who"), i.get("how")):
        m = _NICK_SAID.search(re.sub(r"[\u064B-\u0652\u0640]", "", str(t or "")))
        if m and _mind_norm(m.group(1)) not in _NICK_NOT: return m.group(1)
    return str((s.get("nicks") or {}).get(pid) or "")[:16]

def _nicks(s, names): return {pid: n for pid, i in names.items() for n in [_nick_of(pid, i, s)] if n}

def _nick_clean(lines, pid, nicks):
    """what she remembers of somebody, without the lines that call them by another one's pet name («بتلعب مع أختها …» stays)"""
    mine = _mind_norm(nicks.get(pid, "")); other = [n for n in (_mind_norm(v) for k, v in nicks.items() if k != pid) if n and n != mine]
    if not other: return lines
    bad = re.compile(r" [وبل]?(?:" + "|".join(map(re.escape, other)) + ") ")
    return [t for t in lines if not bad.search(" " + _mind_norm(t) + " ") or re.search(r" (?:اخت\S*|اخو\S*|مع|معا\S*|ا?صحاب\S*|صاحب\S*) ", " " + _mind_norm(t) + " ")]

def farida_nick(what):
    """house farida nick: who has one (ids, never words) · nick <name or id>=<pet name> · nick <name or id>=- takes it away"""
    with _mind["lock"]:
        s, names = _mind_store(), _mind_people_names(); who, eq, nick = str(what or "").partition("="); who, nick = who.strip(), _mind_txt(nick, 16).strip(" «»\"'")
        if eq:
            l = [p for p, i in names.items() if (len(who) >= 4 and p.startswith(who)) or (_mind_norm(who) and _mind_norm(i["name"]) == _mind_norm(who))]
            if len(l) != 1: return f"{len(l)} people are called that: a name she knows, or the first 6 letters of an id"
            if nick in ("", "-"): (s.setdefault("nicks", {})).pop(l[0], None)
            elif not re.fullmatch(r"[\u0621-\u064A]{2,12}(?: [\u0621-\u064A]{2,12})?", nick): return "a pet name is one or two Arabic words"
            else: s.setdefault("nicks", {})[l[0]] = nick
            _mind_save(); diag("farida mind: a pet name kept")
        n = _nicks(s, names); held = {p: len(x) - len(_nick_clean(x, p, n)) for p, x in ((p, [f["t"] for f in _mind_person(s, p)["facts"]] + list(_mind_person(s, p)["bond"])) for p in names)}
        return json.dumps({"with": [p[:6] for p in n], "his_words": [p[:6] for p in n if p not in (s.get("nicks") or {})], "held_back": {p[:6]: c for p, c in held.items() if c}}, ensure_ascii=False)

def _kid_word(x): return " ".join(y for y in ("child" if x[0] else "grown" if x[0] == 0 else "?", "girl" if x[1] else "boy" if x[1] == 0 else "?", f"({x[2]})" if x[2] else "") if y)

def _age_put(s, e, names):
    """one person's age and sex from Gemini, kept with what was known then"""
    a, x = e.get("age"), e.get("sex")
    if a not in ("child", "teen", "adult", "unknown"): return False
    i = names[e["id"]]; old = (s.setdefault("ages", {})).get(e["id"]) or {}
    s["ages"][e["id"]] = {"a": old.get("a") if a == "unknown" and old.get("a") else a, "s": x if x in ("girl", "boy") else old.get("s") or "unknown", "k": _age_key(s, e["id"], i)}
    for k in [k for k in s["ages"] if k not in names]: s["ages"].pop(k)
    return True

def _age_key(s, pid, i):
    """what was known when it was asked: his words, and how much she remembers (by threes)"""
    p = s["people"].get(pid) or {}
    return hashlib.sha1((i["who"] + "|" + i["how"]).encode()).hexdigest()[:8] + "." + str((len(p.get("facts") or []) + len(p.get("bond") or []) + len(i["notes"])) // 3)

KID_ASK = """Below are the people an Egyptian home companion knows: what the owner said about each and what she remembers of their talks. For EACH of them say
age: "child" (up to 13 years old), "teen" (14 to 17), "adult", or "unknown" when nothing tells; sex: "girl" / "boy" (female / male; the first name usually
tells), or "unknown". Output JSON only, in the schema."""
KID_SCHEMA = {"type": "OBJECT", "properties": {"people": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {"id": {"type": "STRING"},
    "age": {"type": "STRING", "enum": ["child", "teen", "adult", "unknown"]}, "sex": {"type": "STRING", "enum": ["girl", "boy", "unknown"]}}, "required": ["id", "age", "sex"]}}}, "required": ["people"]}
KID_GAP = 6 * 3600

def mind_ages(force=False):
    """who of the people she knows is a child: asked once when somebody is new, his words about them changed or she remembers much more (4 a day at most). → a line of counts"""
    with _mind["lock"]:
        s, names, now = _mind_store(), _mind_people_names(), time.time()
        ppl = {k: i for k, i in names.items() if i["role"] != "owner"}
        want = [k for k, i in ppl.items() if _farida_kid(k, i, s)[0] is None or _farida_kid(k, i, s)[1] is None]
        want = [k for k in want if ((s.get("ages") or {}).get(k) or {}).get("k") != _age_key(s, k, ppl[k])]
        if not want or (not force and now - _mind.get("ages_at", 0) < KID_GAP) or not _farida_conf().get("key"): return ""
        _mind["ages_at"] = now; l = []
        for k in want[:20]:
            i, p = ppl[k], s["people"].get(k) or {}
            l.append(f"- id={k} · {i['name']} · {'من البيت' if i['role'] == 'family' else 'ضيف'}" + (f" · صاحب البيت قال: {i['who']}" if i["who"] else "") + (f" · وقال تتعاملي معاه: {i['how']}" if i["how"] else "")
                     + "\n  remembers: " + ("؛ ".join([f.get("t") or "" for f in p.get("facts") or []][-20:] + list(i["notes"])[-8:]) or "-") + "\n  with them: " + ("؛ ".join(p.get("bond") or []) or "-"))
    try: res = _gem_json(KID_ASK + "\n\n" + "\n".join(l), KID_SCHEMA)
    except Exception as e: _mind["ages"] = "failed: " + str(e)[:80]; return _mind["ages"]
    with _mind["lock"]:
        s, names = _mind_store(), _mind_people_names(); n = 0
        for e in (res or {}).get("people") or []:
            if isinstance(e, dict) and e.get("id") in names and names[e["id"]]["role"] != "owner": n += _age_put(s, e, names)
        if n: _mind_save()
        _mind["ages"] = f"{n} of {len(want)} asked"
    diag(f"farida mind: who is a child: {_mind['ages']}"); return _mind["ages"]

# ---- the digest: what was said → what she remembers
MIND_ASK = """You are the long-term memory of «فريدة» (Farida), a warm, witty Egyptian home companion living on a tablet in an
Egyptian home. Below: the people she knows (with what she already remembers about each), herself, the house, and new
material: her talks with people (what they said to her and what she answered) and, at home, speech her ears wrote down
around her (automatic transcription: words may be wrong; the people "in front" are who her camera saw, not always the
speaker). Update her memory so she knows each person better and grows her own personality from these talks.

Rules:
1. people[].add: new facts about a KNOWN person (use their id), only when the material clearly says them about that
   person: likes and dislikes, food and drinks, family and friends (names and relation), work and studies, daily routine,
   plans and dates, places they go, health they mention, opinions, how they feel lately, anything they asked her to
   remember. One short Egyptian Arabic sentence each, about them in the third person, without their name
   (e.g. "بيحب القهوة من غير سكر", "عنده اجتماع مهم يوم الخميس"). At most 8 per person. Never repeat what she already
   remembers (unless it changed).
2. Never keep: passwords, codes, PIN or card / bank numbers, exact addresses or locations, anything from TV, radio,
   songs, videos or ads (heard speech that sounds like a show, news or lyrics is not people), anything about strangers
   she doesn't know, guesses. Commands to the house (turn on the TV...) are not facts, unless they show a routine.
   In a talk a line that begins with a name and "(voice)" was said by that person: she knew the voice (it counts more than
   who was in front). "هو:" = nobody knows who said it: it is about the one in front only when he was there alone.
3. Heard speech: attribute it to a person only when the words make it clear (e.g. "أنا ..." with only one known person
   in front); a general fact about the household goes to house; otherwise skip it.
4. people[].drop: facts she remembers that the new material shows are wrong or outdated (copy their exact text).
5. people[].bond: how she is with this person, learned from how their talks went: the tone that works (joking,
   gentle, short answers...), jokes and nicknames between them, what makes them laugh, what annoys them. Give the FULL
   new list (at most 8 short Egyptian lines, from her point of view, e.g. "بيحب الهزار وبيضحك لما بقلّده") only when it
   should change; otherwise an empty list (= keep as is).
6. people[].ask: at most 2 short things she could naturally ask them next time ("عمل إيه في الاجتماع"), only from what
   they said; empty if none.
7. self.add: her own personality growing from these talks, from her point of view, in Egyptian Arabic: tastes she
   picked up, running jokes, what she learned about herself, how she likes to talk with this family (at most 3 new
   lines). self.drop: her lines that no longer fit. She stays warm, playful and kind, and always respects the house.
   (Her lessons go to `lessons`, rule 10, not here.)
8. house.add: facts about the household in general (who lives here, family plans, routines), at most 5; house.drop:
   outdated ones. What somebody TAUGHT her to say or to keep, for everybody («لما حد يسألك ... قولي ...», «افتكري إن
   ...»), goes here too: one line with the exact answer she has to give (never something rude or hurtful).
9. Nothing worth remembering: empty lists.
10. lessons (Dec 22, he said «لازم تقرا كل محادثه باستمرار و بدون توقف لتحسين رد المودل عالبني ادمين»): read EVERY talk
   line by line, like a coach, and judge each of her answers against what the person really meant: did she
   misunderstand (the words are her ears' transcript: a child's or a far voice comes out broken: what did they most
   likely mean?), answer something else, answer half a sentence, say goodbye or stop while they still wanted her (e.g.
   a child asking to play), talk too long, repeat herself, ask needless questions, refuse something she can do with her
   tools (faces, games, drawing, photos, the house), or sound cold / formal instead of warm Egyptian. lessons.add: at
   most 4 NEW rules for her next talks, each one short concrete Egyptian Arabic line starting with «درس: », saying WHAT
   to do in WHICH situation (e.g. «درس: لما طفل يقول "العبي معايا" حتى لو الكلام مش واضح، العبي make_faces على طول
   ومتودّعيش»). Never a rule she already has (her lessons are listed below); lessons.drop: her lessons the new talks
   show are wrong or no longer needed (copy their exact text). No lesson when she did well. Never a name in a lesson.
11. people[].age and people[].sex, for EVERY person of the list above, also with nothing new about them: child (up to 13
   years old), teen (14 to 17), adult, or unknown when nothing tells (how they talk, what they ask for, school, what the
   owner said about them); girl / boy (female / male, the first name usually tells), or unknown.
Output JSON only, in the schema."""

MIND_SCHEMA = {"type": "OBJECT", "properties": {
    "people": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
        "id": {"type": "STRING"}, "add": {"type": "ARRAY", "items": {"type": "STRING"}}, "drop": {"type": "ARRAY", "items": {"type": "STRING"}},
        "bond": {"type": "ARRAY", "items": {"type": "STRING"}}, "ask": {"type": "ARRAY", "items": {"type": "STRING"}},
        "age": {"type": "STRING", "enum": ["child", "teen", "adult", "unknown"]}, "sex": {"type": "STRING", "enum": ["girl", "boy", "unknown"]}}, "required": ["id"]}},
    "house": {"type": "OBJECT", "properties": {"add": {"type": "ARRAY", "items": {"type": "STRING"}}, "drop": {"type": "ARRAY", "items": {"type": "STRING"}}}},
    "self": {"type": "OBJECT", "properties": {"add": {"type": "ARRAY", "items": {"type": "STRING"}}, "drop": {"type": "ARRAY", "items": {"type": "STRING"}}}},
    "lessons": {"type": "OBJECT", "properties": {"add": {"type": "ARRAY", "items": {"type": "STRING"}}, "drop": {"type": "ARRAY", "items": {"type": "STRING"}}}}},
    "required": ["people"]}

def _mind_prompt(talks, heard):
    names = _mind_people_names(); s = _mind_store(); now = time.time(); nicks = _nicks(s, names)
    role = {"owner": "صاحب البيت", "family": "من البيت", "guest": "ضيف"}
    seen = {pid for x in talks + heard for pid in x["who"]}
    pl = []
    for pid, i in names.items():
        if not (i["role"] in ("owner", "family") or pid in seen or now - (i["seen_at"] or 0) < 30 * 86400): continue
        p = s["people"].get(pid) or {}
        facts = [f.get("t") for f in p.get("facts") or []] + [n for n in i["notes"] if not any(_mind_same(n, f.get("t")) for f in p.get("facts") or [])]
        pl.append(f"- id={pid} · {i['name']}" + (f" (pet name, only theirs: {nicks[pid]})" if pid in nicks else "") + f" · {role.get(i['role'], 'ضيف')}"
                  + (f" · صاحب البيت قال عنه: {i['who']}" if i["who"] else "") + (f" · وقال تتعاملي معاه: {i['how']}" if i["how"] else "")
                  + (f" · اتكلمتوا {p.get('talks')} مرة" if p.get("talks") else "")
                  + "\n  remembers: " + ("؛ ".join(_nick_clean(facts, pid, nicks)[-MIND_FACTS_N:]) or "-")
                  + "\n  bond: " + ("؛ ".join(_nick_clean(list(p.get("bond") or []), pid, nicks)) or "-")
                  + "\n  ask: " + ("؛ ".join(a.get("t", "") for a in p.get("ask") or [] if a.get("until", 0) > now) or "-"))
        if len(pl) >= 20: break
    nm = lambda ids: "، ".join(names[i]["name"] for i in ids if i in names) or "مفيش حد معروف"
    hm = lambda t: time.strftime("%a %H:%M", time.localtime(t))
    mat = []
    for x in talks:
        mat.append(f"[talk {hm(x['at'])} · in front: {nm(x['who'])} · {'at work' if x['place'] == 'office' else 'at home'}]\n"
                   + "\n".join((f"{names[l['w']]['name']} (voice): " if l.get("w") in names else "هو: " if l["r"] == "he" else "فريدة: ") + l["t"] for l in x["lines"]))
    for x in heard:
        mat.append(f"[heard at home {hm(x['at'])} · in front: {nm(x['who'])}] {x['t']}")
    body = (MIND_ASK + "\n\nPEOPLE SHE KNOWS:\n" + ("\n".join(pl) or "-")
            + "\n\nHERSELF (self): " + ("؛ ".join(f["t"] for f in s["self"]) or "-")
            + "\nTHE HOUSE (house): " + ("؛ ".join(f["t"] for f in s["house"]) or "-")
            + "\nHER LESSONS (lessons): " + ("؛ ".join(f["t"] for f in s.get("lessons") or []) or "-")
            + "\n\nNEW MATERIAL:\n" + "\n\n".join(mat))
    return body[-60000:] if len(body) > 60000 else body

def _gem_json(prompt, schema, timeout=90):
    """one Gemini text call with her key (the same key as the calls); → parsed JSON. Tries the models in turn (a retired
    one answers 404, a used-up one 429). The key never reaches a log."""
    key = _farida_conf().get("key") or ""
    if not key: raise RuntimeError("no key")
    order = _mind_models()
    fails, q429, q_min, limits = [], False, False, set()
    for m in order:
        body = json.dumps({"contents": [{"role": "user", "parts": [{"text": prompt}]}],
                           "generationConfig": {"temperature": 0.3, "maxOutputTokens": 8192, "responseMimeType": "application/json",
                                                "responseSchema": schema}}).encode()
        req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent?key=" + urllib.parse.quote(key),
                                     data=body, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r: j = json.load(r)
        except urllib.error.HTTPError as e:
            fails.append(f"{m.replace('gemini-', '')}:{e.code}")
            if e.code == 429:   # build 21: Google says which quota: per day (wait for its reset) or per minute
                q429 = True
                try: said = e.read(8192).decode("utf-8", "replace")
                except Exception: said = ""
                if "PerDay" not in said: q_min = True
                else: _mind["skip"][m] = _gem_day_reset()   # Dec 22: its day is over: not asked again until Google's reset
                limits.update(re.findall(r"limit: (\d+)", said)[:1])
            elif e.code == 404: _mind["skip"][m] = time.time() + 86400   # no such model for this key: tomorrow again
            elif e.code >= 500: q_min = True   # busy: the same digest again in an hour at most, never «the day is over»
            continue
        except Exception as e:
            # 24.4 (Dec 21: «digest failed (no answer: TimeoutError)» twice): a slow model (a long think) is not a dead
            # internet: the next (lighter) model gets its turn; anything else (no network) stops here
            if isinstance(e, (socket.timeout, TimeoutError)) or "timed out" in str(e):
                fails.append(f"{m.replace('gemini-', '')}:timeout"); continue
            raise RuntimeError("no answer: " + type(e).__name__)
        parts = (((j.get("candidates") or [{}])[0].get("content") or {}).get("parts") or [])
        txt = "".join(p.get("text", "") for p in parts if not p.get("thought"))
        try: out = json.loads(re.sub(r"^```(?:json)?\s*|\s*```$", "", txt.strip()))
        except ValueError: fails.append(f"{m.replace('gemini-', '')}:bad json"); continue
        _mind["model"] = m
        return out
    head = ("quota day " if q429 and not q_min else "quota " if q429 else "") + (f"(limit {'/'.join(sorted(limits))}) " if limits else "")
    raise RuntimeError(head + " | ".join(fails))

def _gem_day_reset(now=None):
    """when Google's free daily quota comes back: midnight in California = 08:00 UTC (an hour late in its summer time)"""
    now = now or time.time()
    t = (int(now) // 86400) * 86400 + 8 * 3600
    return (t if t > now else t + 86400) + 120

def _mind_apply(res, now=None):
    """the digest's answer into the mind. → counts"""
    now = now or time.time()
    s = _mind_store(); names = _mind_people_names(); c = {"facts": 0, "drop": 0, "bond": 0, "ask": 0, "house": 0, "self": 0, "lessons": 0, "people": 0}
    s.setdefault("lessons", [])
    if not isinstance(res, dict): return c
    strs = lambda v, n: [_mind_txt(x) for x in (v if isinstance(v, list) else []) if isinstance(x, str) and _mind_txt(x)][:n]
    for e in res.get("people") if isinstance(res.get("people"), list) else []:
        if not isinstance(e, dict) or e.get("id") not in names: continue
        _age_put(s, e, names)
        p = _mind_person(s, e["id"]); touched = False
        for t in strs(e.get("drop"), 10): n = _mind_drop(p["facts"], t); c["drop"] += n; touched |= bool(n)
        for t in strs(e.get("add"), 8):
            if any(g["pid"] == e["id"] and _mind_same(g["t"], t) for g in s["gone"]): continue   # he removed it: not back by itself
            if any(_mind_same(n, t) for n in names[e["id"]]["notes"]): continue   # her own note (the remember tool) has it
            if _mind_add(p["facts"], t, "talk", MIND_FACTS_N, now): c["facts"] += 1; touched = True
        b = strs(e.get("bond"), MIND_BOND_N)
        if b and b != p["bond"]: p["bond"] = b; c["bond"] += 1; touched = True
        for t in strs(e.get("ask"), 2):
            p["ask"] = [a for a in p["ask"] if a.get("until", 0) > now and not _mind_same(a.get("t"), t)]
            p["ask"].append({"t": t, "until": int(now + 3 * 86400)}); p["ask"] = p["ask"][-MIND_ASK_N:]; c["ask"] += 1; touched = True
        c["people"] += touched
    for k, cap, lim in (("house", MIND_HOUSE_N, 5), ("self", MIND_SELF_N, 3), ("lessons", MIND_LESSONS_N, 4)):
        e = res.get(k) if isinstance(res.get(k), dict) else {}
        for t in strs(e.get("drop"), 10): c["drop"] += _mind_drop(s[k], t)
        for t in strs(e.get("add"), lim):
            if any(g["pid"] == k and _mind_same(g["t"], t) for g in s["gone"]): continue
            c[k] += _mind_add(s[k], t, "talk", cap, now)
    s["digests"] = s.get("digests", 0) + 1; s["at"] = int(now)
    return c

def mind_digest(force=False):
    """turn what waits into memory now (one Gemini call). → a short result line (counts only)"""
    with _mind["lock"]:
        talks, heard = list(_mind["talks"]), list(_mind["heard"])
        if not talks and not heard: return "nothing waiting"
        day = time.strftime("%F")
        if _mind["day"] != day: _mind["day"], _mind["n_day"] = day, 0
        if not force and _mind["n_day"] >= MIND_DAY_MAX: return "today's digests are used"
        _mind["n_day"] += 1; _mind["last"] = time.time()
        prompt = _mind_prompt(talks, heard)
    try: res = _gem_json(prompt, MIND_SCHEMA)
    except Exception as e:
        msg = str(e)[:160]
        with _mind["lock"]:
            _mind["n_day"] = max(0, _mind["n_day"] - 1)   # build 21: a digest that didn't happen doesn't use one of today's
            _mind["err"] = msg
            _mind["off_until"] = (_gem_day_reset() if msg.startswith("quota day") else
                                  time.time() + (3600 if msg.startswith("quota") else 1800))
        diag(f"farida mind: digest failed ({msg}); {len(talks)} talks + {len(heard)} heard lines wait")
        return "failed: " + msg
    with _mind["lock"]:
        c = _mind_apply(res)
        took_t, took_h = {id(x) for x in talks}, {id(x) for x in heard}
        _mind_past_add(talks)
        _mind["talks"] = [x for x in _mind["talks"] if id(x) not in took_t]
        _mind["heard"] = [x for x in _mind["heard"] if id(x) not in took_h]
        _mind["err"] = ""; _mind_save()
    r = (f"+{c['facts']} facts for {c['people']} people, -{c['drop']}, {c['bond']} bond, {c['ask']} ask, +{c['house']} house, "
         f"+{c['self']} self, +{c['lessons']} lessons (from {len(talks)} talks, {len(heard)} heard lines, {_mind['model'].replace('gemini-', '')})")
    _mind["res"] = r
    diag("farida mind: " + r)
    return r

def _mind_past_add(talks):
    """digested talks: still in memory (never on the disk except across a restart), ≤ 60 and ≤ 24 h, for the review"""
    now = time.time()
    _mind["past"] = [x for x in _mind["past"] + list(talks) if now - x.get("at", 0) < 86400][-MIND_PAST_N:]

# words a name one vowel off could turn into: they stay words
_MASK_NOT = {"لان", "كان", "مين", "فين", "بين", "دين", "عين", "حال", "حاله", "مال", "ماله", "بال", "جاي", "رايح", "عايز", "عايزه", "ماما", "بابا", "دول", "كده", "ليه", "ايه", "دلوقتي", "نور", "امل"}
def _mask_forms(w):
    """a name and how the live transcript bends it: one of its long vowels gone, doubled or another one (≥ 3 letters left,
    never an everyday word)"""
    out = [w]
    if re.fullmatch(r"[\u0621-\u064A]{4,}", w):
        for i, c in enumerate(w):
            if c not in "اوي" or i == 0: continue
            for x in ("", c * 2, *"اوي".replace(c, "")):
                v = w[:i] + x + w[i + 1:]
                if len(v) >= 3 and re.sub("[أإآ]", "ا", v).replace("ة", "ه") not in _MASK_NOT and v not in out: out.append(v)
    return out
_MASK_CH = {"ا": "[اأإآٱ]", "أ": "[اأإآٱ]", "إ": "[اأإآٱ]", "آ": "[اأإآٱ]", "ة": "[هة]", "ه": "[هة]", "ى": "[يى]", "ي": "[يى]"}
def _mind_masker():
    """a function that takes the names she knows out of a line: «صاحب البيت», «من البيت ١»… (names never leave the house)"""
    call, rows, k = _farida_conf().get("call") or "", [], {"family": 0, "guest": 0}
    for p in _farida_people():
        role = p.get("role") if p.get("role") in ("owner", "family") else "guest"
        if role == "owner": tag = "[صاحب البيت]"
        else: k[role] += 1; tag = f"[{'من البيت' if role == 'family' else 'ضيف'} {k[role]}]"
        for n in {str(p.get("name") or ""), call if role == "owner" else ""}:
            for w in {n, *n.split()}:
                w = re.sub(r"[\u064B-\u0652\u0640]", "", w).strip()
                if len(w) >= 3 and w not in ("يا", "أبو", "ابو", "أم", "ام", "الله", "عبد"): rows += [(v, tag) for v in _mask_forms(w)]
    rows.sort(key=lambda x: -len(x[0]))
    pats = [(re.compile(r"(?<![\u0621-\u064A])((?:يا|و|ف|ل|ب|ك)?\s?)" + "".join(_MASK_CH.get(c, re.escape(c)) for c in w) + r"(?![\u0621-\u064A])", re.I), t) for w, t in rows]
    def mask(t):
        t = re.sub(r"[\u064B-\u0652\u0640]", "", str(t or ""))
        for rx, tag in pats: t = rx.sub(lambda m: m.group(1) + tag, t)
        return re.sub(r"\d{6,}", "[رقم]", t)   # a phone number, a code
    return mask

def _farida_talks_view(n=20, skip=0):
    """`house farida talks [n [skip]]` (Dec 22, he said «لازم تقرا كل محادثه باستمرار و بدون توقف لتحسين رد المودل عالبني ادمين»):
    her last talks, newest first, as Gemini wrote them down (his words and hers), the names she knows taken out; from
    memory only, to cloud Claude over the connector's own https (never ntfy, never a log)."""
    with _mind["lock"]:
        l = [dict(x, dig=1) for x in _mind["past"]] + [dict(x, dig=0) for x in _mind["talks"]]
        names, mask = _mind_people_names(), _mind_masker()
    l.sort(key=lambda x: -x.get("at", 0))
    role = {"owner": "owner", "family": "family"}
    out = []
    for x in l[max(0, skip):max(0, skip) + max(1, min(60, n))]:
        out.append({"at": time.strftime("%F %T", time.localtime(x["at"])), "mins": x.get("mins"), "place": x.get("place"),
                    "who": [role.get((names.get(i) or {}).get("role"), "guest") for i in x.get("who") or []],
                    **({"call": 1} if x.get("call") else {}), **({"log": x["log"]} if x.get("log") else {}),
                    "lines": [("H: " if y["r"] == "he" else "F: ") + mask(y["t"]) for y in x.get("lines") or []]})
    return json.dumps({"n": len(l), "waiting": len(_mind["talks"]), "talks": out}, ensure_ascii=False)

def _mind_due(now=None):
    now = now or time.time()
    if now < _mind["off_until"] or not _farida_conf().get("key"): return ""
    t = time.localtime(now)
    with _mind["lock"]:
        if _mind["talks"] and now - _mind["talk_end"] >= MIND_TALK_WAIT and now - _mind["last"] >= MIND_TALK_GAP: return "talk"
        if len(_mind["heard"]) >= 12 and now - _mind["last"] >= MIND_HEARD_GAP: return "heard"
        if (_mind["talks"] or _mind["heard"]) and t.tm_hour == 23 and t.tm_min >= 30 and _mind["night"] != time.strftime("%F", t):
            _mind["night"] = time.strftime("%F", t); return "night"
        if _mind["heard"] and now - _mind["heard"][0]["at"] > 20 * 3600: return "old"
    return ""

def _mind_pending_save():
    """at exit (an update restarts the agent): what waits for its digest, and the counters, so nothing is lost"""
    with _mind["lock"]:
        if _mind["dirty"] and _mind["store"] is not None:
            try: _mind_save()
            except Exception: pass
        if _mind["talks"] or _mind["heard"] or _mind["past"]:
            try: _write600(FARIDA_MIND_PENDING, {"talks": _mind["talks"], "heard": _mind["heard"], "past": _mind["past"], "at": time.time()})
            except Exception: pass

def _mind_pending_load():
    with _mind["lock"]:
        if _mind["loaded"]: return
        _mind["loaded"] = True
        try:
            with open(FARIDA_MIND_PENDING, encoding="utf-8") as fh: d = json.load(fh)
        except (OSError, ValueError): d = None
        try: os.remove(FARIDA_MIND_PENDING)
        except OSError: pass
        if not isinstance(d, dict): return
        now = time.time()
        _mind["talks"] = [x for x in d.get("talks") or [] if isinstance(x, dict) and now - x.get("at", 0) < 86400] + _mind["talks"]
        _mind["heard"] = [x for x in d.get("heard") or [] if isinstance(x, dict) and now - x.get("at", 0) < 86400] + _mind["heard"]
        _mind["past"] = [x for x in d.get("past") or [] if isinstance(x, dict) and now - x.get("at", 0) < 86400][-MIND_PAST_N:]
        if _mind["talks"]: _mind["talk_end"] = max(x.get("at", 0) for x in _mind["talks"])

try:
    import atexit as _ae2; _ae2.register(lambda: _mind_pending_save())
except Exception: pass

def farida_mind_loop():
    _mind_pending_load()
    time.sleep(90)
    while True:
        try:
            why = _mind_due()
            if why: mind_digest()
            elif mind_ages(): pass
            elif _mind["dirty"] and time.time() - _mind["last"] > 1800:
                with _mind["lock"]: _mind_save()
            try: moves_learn()
            except Exception as e: diag(f"farida moves: {type(e).__name__}")
        except Exception as e: diag(f"farida mind: {e}")
        time.sleep(60)

# ---- build 23 (Dec 20 «كل يوم تتعلم من نفسها حركات جديده»): one new move a night, composed by Gemini from her own
# building blocks (her expressions, where she looks, a bounce / shake / blink: no sound, never racing eyes), checked here,
# kept ≤ 30 in /data/farida_moves.json (one small write a night), served to the tablet (/farida/moves.json, Wi-Fi +
# Tailscale) and listed on his phone (her mind view).
FARIDA_MOVES = "/data/farida_moves.json"
MOVE_EXPR = ("neutral", "happy", "joy", "pleased", "love", "heart", "shy", "blush", "excited", "sad", "disappointed", "worried",
             "surprised", "awe", "sleepy", "dizzy", "bored", "listening", "focused", "suspicious", "thinking", "curious",
             "confused", "wink", "perky", "yawn", "squint", "giggle")
MOVE_SCHEMA = {"type": "OBJECT", "properties": {"name": {"type": "STRING"}, "title": {"type": "STRING"}, "when": {"type": "STRING"},
    "steps": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {"e": {"type": "STRING"}, "ms": {"type": "NUMBER"},
        "x": {"type": "NUMBER"}, "y": {"type": "NUMBER"}, "b": {"type": "BOOLEAN"}, "k": {"type": "BOOLEAN"}, "bl": {"type": "BOOLEAN"}},
        "required": ["e", "ms"]}}}, "required": ["name", "title", "steps"]}
_moves = {"day": "", "err": "", "n": 0, "today": 0, "at": 0.0}
# 24.5 (Dec 21 «ال animation لسه مفيهوش حركات كتير زي ماتوقعت انها تتعلمه لوحدها»): up to 3 tries a night, 20 min apart
# (one Gemini call each), until 30 are kept; and the tablet now really gets them (its key on /farida/moves.json, APK 35)
MOVES_NIGHT, MOVES_GAP = 3, 1200

def _farida_moves():
    try:
        with open(FARIDA_MOVES, encoding="utf-8") as fh: m = json.load(fh)
        return m if isinstance(m, list) else []
    except (OSError, ValueError): return []

def _move_check(m, have=()):
    """a move from the model → the clean move, or None (bad shape / a name she has / nothing left)"""
    if not isinstance(m, dict): return None
    name = re.sub(r"[^a-z0-9_]", "", str(m.get("name") or "").lower().replace(" ", "_").replace("-", "_"))[:24]
    if len(name) < 3 or name in have: return None
    steps, total = [], 0
    for s in (m.get("steps") if isinstance(m.get("steps"), list) else [])[:8]:
        if not isinstance(s, dict) or s.get("e") not in MOVE_EXPR: continue
        try: ms = int(max(200, min(2500, float(s.get("ms") or 600))))
        except (TypeError, ValueError): continue
        if total + ms > 8000: break
        st = {"e": s["e"], "ms": ms}
        for k in ("x", "y"):
            v = s.get(k)
            if isinstance(v, (int, float)) and not isinstance(v, bool): st[k] = round(max(-1.0, min(1.0, float(v))), 2)
        for k in ("b", "k", "bl"):
            if s.get(k) is True: st[k] = True
        steps.append(st); total += ms
    if len(steps) < 2: return None
    when = m.get("when") if m.get("when") in ("bored", "happy", "greet", "any") else "any"
    return {"name": name, "title": _farida_txt(m.get("title"), 30) or name, "when": when, "steps": steps, "at": int(time.time())}

def moves_learn(force=False):
    """at night (after 22:00): a new move, up to MOVES_NIGHT tries a night, MOVES_GAP apart. → the move or None"""
    day = time.strftime("%F")
    if _moves["day"] != day: _moves.update(day=day, today=0)
    if not force and (time.localtime().tm_hour < 22 or _moves["today"] >= MOVES_NIGHT or time.time() - _moves["at"] < MOVES_GAP): return None
    _moves["today"] += 1; _moves["at"] = time.time()
    have = _farida_moves()
    with _mind["lock"]: me = [f["t"] for f in _mind_store()["self"]][-6:]
    prompt = ("إنتي بتألّفي حركة جديدة لـ«فريدة»: عينين مضيئين على شاشة تابلت، شخصية مصرية دافية وخفيفة الدم. الحركة خطوات (من 2 لـ 8)، "
              "كل خطوة تعبير من دول بس: " + ", ".join(MOVE_EXPR) + "، ومدتها ms من 200 لـ 2500 (كله ≤ 8000)، واختياري: x و y من -1 لـ 1 "
              "(فين تبص)، b = نطة، k = هزة، bl = رمشة. من غير صوت. ماتكرريش حركة من دول: " + ", ".join(m["name"] for m in have[-30:]) + ". "
              "name بالإنجليزي snake_case قصير، title بالمصري (كلمتين أو تلاتة)، when: bored أو happy أو greet أو any. "
              + ("حاجات عنها: " + "؛ ".join(me) if me else ""))
    try: res = _gem_json(prompt, MOVE_SCHEMA)
    except Exception as e:
        _moves["err"] = f"{type(e).__name__}: {str(e)[:80]}"; diag(f"farida moves: none tonight ({_moves['err']})"); return None
    mv = _move_check(res, {m["name"] for m in have})
    if not mv: _moves["err"] = "a bad move"; diag("farida moves: the model's move was left out"); return None
    have = (have + [mv])[-30:]
    tmp = FARIDA_MOVES + ".tmp"
    with open(tmp, "w", encoding="utf-8") as fh: json.dump(have, fh, ensure_ascii=False)
    os.chmod(tmp, 0o600); os.replace(tmp, FARIDA_MOVES)
    _moves["n"] += 1; _moves["err"] = ""
    diag(f"farida moves: learned one ({len(have)} kept, {len(mv['steps'])} steps)")
    return mv

def _mind_state():
    """house farida mind: counts only (no names, no words)"""
    with _mind["lock"]:
        s = _mind_store(); now = time.time()
        return {"people": {pid[:6]: {"facts": len(p.get("facts") or []), "bond": len(p.get("bond") or []),
                                     "ask": sum(1 for a in p.get("ask") or [] if a.get("until", 0) > now), "talks": p.get("talks", 0), "mins": p.get("mins", 0)}
                           for pid, p in s["people"].items()},
                "kids": {pid[:6]: _kid_word(_farida_kid(pid, i, s)) for pid, i in _mind_people_names().items() if i["role"] != "owner"}, "ages": _mind.get("ages", ""),
                "house": len(s["house"]), "self": len(s["self"]), "gone": len(s["gone"]), "digests": s.get("digests", 0),
                "waiting": {"talks": len(_mind["talks"]), "heard": len(_mind["heard"])}, "today": _mind["n_day"],
                "last": time.strftime("%F %T", time.localtime(_mind["last"])) if _mind["last"] else "", "result": _mind["res"],
                "err": _mind["err"], "model": _mind["model"], "ears": _ears_view()}

# ---- she goes on the tablet by herself (Dec 19, he asked «نزله انت اتوماتيك عالتابلت اول النور مايرجع») ----
# Android installs nothing over the Wi-Fi unless debugging is open on the tablet, and Huawei's EMUI / HarmonyOS 2-4 has
# no «Wireless debugging» (no pairing code). The way in is adb on the tablet's port 5555, opened by `adb tcpip 5555` over
# a USB cable: it lasts until the tablet restarts (a power cut of the house doesn't restart a tablet on its battery).
# Two ways, both by themselves:
#  - the tablet plugged into the NAS's own USB with «USB debugging» on: a throwaway container of our image with the USB
#    bus installs her and opens 5555 (he taps «السماح» on the tablet once; the NAS's adb key is the same for good);
#  - the Wi-Fi: while she isn't on the tablet or is older than the NAS's build, the NAS knocks on the tablet's 5555
#    and, when it answers, installs her.
# Once she has asked the NAS from the tablet (so she really runs there) it gives her the rest of the tablet: the camera /
# mic, the home screen, no Huawei battery killing, and the device owner when the tablet has no account (Huawei ID) on it.
# He hears from the NAS only when it is stuck on him (a tap on the tablet, Huawei's Pure mode), 9-23, once per reason in
# 6 h. A browser on the tablet can take her too: http://<NAS>:FACE_PORT/f (the home Wi-Fi only).
FARIDA_PKG = "com.claudecall.farida"
FARIDA_TAB = "/data/farida_tablet.json"   # what the NAS knows of the tablet (written only when it changes)
FARIDA_ADB_PORT = 5038                    # our own adb server: the TV's watcher restarts the default one (5037)
FARIDA_NAME_RE = re.compile(r"(?i)huawei|matepad|mediapad|harmony|honor|farida|فريدة")   # the router's name for it
FARIDA_OWN_RE = re.compile(r"(?i)farida|فريدة")   # his own name for a device: only one that says hers («Layan MatePad» never)
FARIDA_USB_VENDORS = ("12d1", "339b")     # Huawei, HONOR
FARIDA_HOST_DATA = "/volume1/docker/claude-home/data"   # /data as the NAS itself sees it (for the throwaway container)
_ftab = {"busy": False, "usb_t": 0.0, "skip": {}, "start_t": 0.0, "adb_at": 0.0, "boot": time.time()}
_ftab_lock, _ftab_run = threading.Lock(), threading.Lock()
FARIDA_TELL = {   # said on a call only when the NAS is stuck on him
    "usb": "التابلت متوصّل بالـ NAS بس مش مسموحلي أكلّمه. على التابلت دوس «السماح» على رسالة تصحيح USB، ولو مفيش رسالة: "
           "الإعدادات، النظام والتحديثات، خيارات المطور، وشغّل «تصحيح USB» و«السماح بتصحيح ADB في وضع الشحن فقط». وأنا هحاول تاني لوحدي.",
    "allow": "على التابلت ظهرت رسالة «السماح بتصحيح USB؟». دوس «السماح دايمًا من الكمبيوتر ده» وبعدين «موافق»، وأنا هنزّل فريدة لوحدي.",
    "install": "حاولت أنزّل فريدة على التابلت وهواوي وقّفت التثبيت. بص على شاشة التابلت: لو بيسألك تثبّت دوس «تثبيت»، ولو بيقول «الوضع النقي» "
               "اقفل «الحماية المحسّنة» من الإعدادات، النظام والتحديثات، الوضع النقي. وأنا هجرّب تاني لوحدي بعد ربع ساعة.",
}

def _ftab_load():
    try:
        with open(FARIDA_TAB) as fh: d = json.load(fh)
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError): return {}

FARIDA_IDENT = ("serial", "usb_ip", "mac", "ip")   # what the NAS learned about which device is the tablet

def _ftab_save(d):
    """Only when it changed (NVMe first); the pin is his (`house farida tablet`), never overwritten by a look, and when
    he named the tablet while a look was going, what that look learned about the old one isn't written back."""
    with _ftab_lock:
        cur = _ftab_load(); d = dict(d)
        if cur.get("pin_at") != d.get("pin_at"):
            for k in FARIDA_IDENT: d.pop(k, None)
            if cur.get("pin_at"): d["pin_at"] = cur["pin_at"]
            else: d.pop("pin_at", None)
        if cur.get("pin"): d["pin"] = cur["pin"]
        else: d.pop("pin", None)
        if d == cur: return
        with open(FARIDA_TAB + ".tmp", "w") as fh: json.dump(d, fh, ensure_ascii=False)
        os.replace(FARIDA_TAB + ".tmp", FARIDA_TAB)

def _ftab_pin(x):
    """He (or cloud Claude) says which device is the tablet: its identity is learned again from it."""
    with _ftab_lock:
        d = _ftab_load()
        for k in FARIDA_IDENT: d.pop(k, None)
        d["pin_at"] = round(time.time(), 3)
        if x: d["pin"] = x
        else: d.pop("pin", None)
        with open(FARIDA_TAB + ".tmp", "w") as fh: json.dump(d, fh, ensure_ascii=False)
        os.replace(FARIDA_TAB + ".tmp", FARIDA_TAB)

def _fadb(*args, t=30):
    """adb on our own server port → (exit code, what it said)."""
    try:
        p = subprocess.run(["adb", "-P", str(FARIDA_ADB_PORT), *args], capture_output=True, text=True, errors="replace", timeout=t)
        return p.returncode, ((p.stdout or "") + (p.stderr or "")).strip()
    except subprocess.TimeoutExpired: return 124, "timeout"
    except OSError as e: return 127, str(e)[:200]

def _farida_tell(why, now, d):
    """A call only when the NAS is stuck on him: once per reason in 6 h, 9-23 (calls only then). When is kept in the
    tablet's file (`d`, saved by the look), so a restart of the agent doesn't call him again."""
    told = d.setdefault("told", {})
    if not 9 <= time.localtime(now).tm_hour < 23 or now - told.get(why, 0) < 6 * 3600: return
    told[why] = round(now)
    report(FARIDA_TELL[why], None, "فريدة")

def _usb_tablets():
    """Huawei / HONOR devices on the NAS's own USB (the container sees the host's /sys)."""
    out = []
    for f in sorted(glob.glob("/sys/bus/usb/devices/*/idVendor")):
        try:
            with open(f) as fh: v = fh.read().strip().lower()
        except OSError: continue
        if v not in FARIDA_USB_VENDORS: continue
        try:
            with open(os.path.join(os.path.dirname(f), "product")) as fh: prod = fh.read().strip()
        except OSError: prod = ""
        out.append(f"{os.path.basename(os.path.dirname(f))} {v} {prod}".strip())
    return out

def _usb_serial(name):
    """The USB serial the kernel read from a device on the NAS's USB (Android's is its ro.serialno); "" = unknown."""
    try:
        with open(f"/sys/bus/usb/devices/{os.path.basename(name)}/serial") as fh: return fh.read().strip()
    except OSError: return ""

def _farida_usb_sh(want, serial=""):
    """The NAS runs this: a throwaway container of our image with the USB bus and the NAS's adb key waits (3 min) for the
    tablet to allow it, installs her when the tablet's build is older than `want`, then opens 5555 for the Wi-Fi. Once
    her serial is known, any other device on the USB is only named, never touched."""
    serial = serial if re.fullmatch(r"[A-Za-z0-9._-]{1,64}", str(serial or "")) else ""   # it goes into a shell script
    return r"""export PATH=$PATH:/usr/local/bin:/var/packages/ContainerManager/target/usr/bin:/var/packages/Docker/target/usr/bin
IMG=$(docker inspect -f '{{.Config.Image}}' claude-home 2>/dev/null); [ -n "$IMG" ] || { echo "usb: no image"; exit 2; }
D=%s; APK=; [ -f $D/farida.apk ] && APK="-v $D/farida.apk:/f.apk:ro"
docker run --rm --privileged --net=none -v /dev/bus/usb:/dev/bus/usb -v $D/android:/root/.android $APK --entrypoint= "$IMG" sh -c '
A="adb -P 5039"; $A start-server >/dev/null 2>&1
if ! timeout 180 $A wait-for-usb-device; then echo "usb: not allowed"; $A devices -l | tail -n +2
  for i in /sys/bus/usb/devices/*:*; do [ "$(cat ${i%%:*}/idVendor 2>/dev/null)" = 12d1 ] && echo "if $(cat $i/bInterfaceClass)/$(cat $i/bInterfaceSubClass)/$(cat $i/bInterfaceProtocol) pid=$(cat ${i%%:*}/idProduct)"; done
  $A kill-server >/dev/null 2>&1; exit 3; fi
g() { $A shell getprop "$1" | tr -d "\r"; }
M=$(g ro.product.manufacturer); echo "usb: maker=$M"; echo "usb: model=$(g ro.product.model)"; S=$(g ro.serialno); echo "usb: serial=$S"
other() { echo "usb: other"; $A kill-server >/dev/null 2>&1; exit 4; }
if [ -n "%s" ]; then [ "$S" = "%s" ] || other
else case "$M" in [Hh][Uu][Aa][Ww][Ee][Ii]*|[Hh][Oo][Nn][Oo][Rr]*) ;; *) other;; esac
  case "$(g ro.build.characteristics)" in *tablet*) ;; *) other;; esac; fi
echo "usb: ip=$($A shell ip -4 -o addr show wlan0 | sed -n "s/.* inet \([0-9.]*\).*/\1/p" | head -1)"
V=$($A shell dumpsys package %s | sed -n "s/.*versionCode=\([0-9]*\).*/\1/p" | head -1); echo "usb: on=${V:-0}"
if [ %d -gt "${V:-0}" ] && [ -f /f.apk ]; then echo "usb: install $(timeout 240 $A install -r -g /f.apk 2>&1 | tail -1)"
  V=$($A shell dumpsys package %s | sed -n "s/.*versionCode=\([0-9]*\).*/\1/p" | head -1); echo "usb: after=${V:-0}"; fi
$A tcpip 5555 >/dev/null 2>&1 && echo "usb: tcpip ok"
$A kill-server >/dev/null 2>&1' 2>&1""" % (FARIDA_HOST_DATA, serial, serial, FARIDA_PKG, int(want), FARIDA_PKG)

def _farida_usb(d, have, now):
    """The tablet on the NAS's USB: install her and open its 5555 (he only allows the NAS once on the tablet)."""
    try:
        p = subprocess.run(["ssh", "-o", "BatchMode=yes", "nas", _farida_usb_sh(have, d.get("serial", ""))], capture_output=True, text=True,
                           errors="replace", timeout=480)
        out = (p.stdout or "") + (p.stderr or "")
    except Exception as e: out = f"ssh: {e}"
    kv = dict(re.findall(r"(?m)^usb: (maker|model|serial|ip|on|after)=(.*?)\s*$", out))
    if "usb: not allowed" in out:
        diag("farida tablet: on the NAS's USB but not allowed: " + out.strip()[-200:].replace("\n", " | "))
        asks = re.search(r"(?m)^(\S+)\s+unauthorized\b", out)   # USB debugging on, «allow?» on its screen: someone set it up
        if asks and (not d.get("serial") or asks.group(1) == d["serial"]): _farida_tell("usb", now, d)   # his tablet waiting for his tap
        return   # debugging off: maybe not the tablet at all (a Huawei phone charging there): -diag only
    if "usb: other" in out:   # another Huawei / HONOR on the NAS's USB: not hers, left alone
        diag(f"farida tablet: {kv.get('maker', '')} {kv.get('model', '')} on the NAS's USB isn't the tablet: left alone")
        return
    if not kv:   # the NAS's own side (ssh, docker): -diag for cloud Claude, no call
        diag("farida tablet: couldn't run adb on the NAS's USB: " + out.strip()[-200:].replace("\n", " | "))
        return
    if kv.get("serial"): d["serial"] = kv["serial"]
    if kv.get("model"): d["model"] = kv["model"]
    if re.fullmatch(r"\d+\.\d+\.\d+\.\d+", kv.get("ip", "")): d["usb_ip"] = kv["ip"]
    inst = re.search(r"(?m)^usb: install (.*)$", out)
    if inst:
        after = int(kv["after"]) if kv.get("after", "").isdigit() else have
        if "Success" in inst.group(1) and after < have: _farida_bad(d, have, after, "the NAS's USB")
        elif "Success" in inst.group(1): _farida_installed(d, have, "the NAS's USB", int(kv["on"]) if kv.get("on", "").isdigit() else 0)
        else:
            d["need"] = "install"; d["err"] = inst.group(1)[-200:]
            diag("farida tablet: install over USB refused: " + inst.group(1)[-200:]); _farida_tell("install", now, d)
    elif kv.get("on", "0").isdigit() and int(kv.get("on", "0")):
        d["v"] = int(kv["on"])
        if d["v"] >= have and d.get("need") == "install": d["need"] = ""; d.pop("err", None)   # on it now (he put it on himself)
    if "usb: tcpip ok" in out: d["tcpip_at"] = round(now)
    diag(f"farida tablet: USB: {kv.get('maker', '')} {kv.get('model', '')}, on the Wi-Fi at .{kv.get('ip', '?').rsplit('.', 1)[-1]}, "
         + ("5555 open" if "usb: tcpip ok" in out else "5555 not opened"))

def _farida_installed(d, v, how, was=0):
    d.update(v=v, need="", installed=1); d.pop("err", None)
    if not was:   # she wasn't on it (a new tablet, a reset): its set-up and owner went with her
        d.pop("setup_v", None); d.pop("owner", None)
    house_event("farida", f"فريدة اتحدّثت على التابلت لنسخة {v}" if was else f"فريدة اتنزّلت على التابلت (نسخة {v})")
    diag(f"farida tablet: build {v} installed ({how})")

def _farida_bad(d, want, after, how):
    """The install said Success but the tablet still has an older build: the NAS's APK isn't the build its version file
    says. That build is never tried again (a new one is); cloud Claude sees why on -diag."""
    d["bad_v"] = want
    diag(f"farida tablet: build {want} installed over {how} but the tablet still has {after}: the NAS's APK isn't build {want}")

def _farida_candidates(d, nv, now):
    """Where the tablet may be, best first: what he pinned (an IP, or a MAC looked up), the address the NAS's USB read
    from it, where she asks the NAS from, where adb found her before, then devices on the Wi-Fi now that the router or he
    calls Huawei / MatePad / HONOR / فريدة; a device he named himself only when his name says فريدة / Farida (so his
    names for others, «Layan_Tablet», «Layan MatePad», never).
    Returns (addresses, the trusted ones: pinned or read over the USB)."""
    ips, trusted = [], set()
    def add(ip, trust=False):
        ip = str(ip or "")
        if not re.fullmatch(r"\d+\.\d+\.\d+\.\d+", ip): return
        if ip not in ips: ips.append(ip)
        if trust: trusted.add(ip)
    pin = str(d.get("pin") or "").lower()
    add(pin, True)
    for x in nv:
        if pin and x.get("mac") == pin: add(x.get("ip"), True)
    add(d.get("usb_ip"), True)
    if now - _farida_seen["t"] < 900: add(_farida_seen["ip"])
    for x in nv:
        if d.get("mac") and x.get("mac") == d["mac"]: add(x.get("ip"))
    add(d.get("ip"))
    for ip in _farida_named(nv): add(ip)
    return ips[:6], trusted

def _farida_named(nv):
    """Devices on the Wi-Fi now that are called hers: by his own name for it (فريدة / Farida only), else by the router's
    (Huawei / MatePad / HONOR / فريدة)."""
    out = []
    for x in nv:
        if not x.get("on"): continue
        name, host = str(x.get("name") or ""), str(x.get("host") or "")
        own = name if name and name != host else ""   # his own name for it
        if (FARIDA_OWN_RE.search(own) if own else FARIDA_NAME_RE.search(host)) and x.get("ip"): out.append(x["ip"])
    return out

def _farida_adb(ip):
    """adb to ip:5555 → (serial, state): device | unauthorized | closed | offline."""
    if 5555 not in _scan_ports(ip, [5555], 1.5): return "", "closed"
    serial = f"{ip}:5555"
    _fadb("connect", serial, t=15)
    out = _fadb("-s", serial, "get-state", t=10)[1]
    if re.search(r"(?m)^device\s*$", out): return serial, "device"
    if "unauthorized" in out: return serial, "unauthorized"
    _fadb("disconnect", serial, t=10)
    return serial, "offline"

def _farida_logs(restart=False):
    """house farida logs | restart: what her app says on the tablet, over adb on the Wi-Fi (cloud Claude's eyes when her
    page goes quiet): her build, the WebView's, whether she runs, and the last page / crash lines; addresses masked."""
    d = _ftab_load(); ip = _farida_seen["ip"] or d.get("ip") or d.get("usb_ip") or ""
    if not ip: return "no address for the tablet yet"
    serial, state = _farida_adb(ip)
    if state != "device": return f"adb on the tablet: {state}"
    sh = lambda *a, t=30: _fadb("-s", serial, "shell", *a, t=t)[1]
    if restart:
        sh("am", "force-stop", FARIDA_PKG); time.sleep(1)
        sh("am", "start", "-n", f"{FARIDA_PKG}/.MainActivity"); time.sleep(12)
        _farida_autotap(sh)   # Android drops a force-stopped app's accessibility service from its list
    out = ["build: " + (re.findall(r"versionCode=(\d+)", sh("dumpsys", "package", FARIDA_PKG)) or ["?"])[0],
           "running: " + (sh("pidof", FARIDA_PKG).strip() or "no"),
           "top: " + (re.findall(r"mResumedActivity.*?\{[^}]*?(\S+/\S+)", sh("dumpsys", "activity", "activities")) or ["?"])[0]]
    for pkg in ("com.huawei.webview", "com.google.android.webview", "com.android.webview"):
        v = re.findall(r"versionName=(\S+)", sh("dumpsys", "package", pkg))
        if v: out.append(f"webview {pkg}: {v[0]}")
    log = sh("logcat", "-d", "-t", "3000", "-v", "time", t=40)
    keep = [l for l in log.splitlines() if re.search(r"(?i)chromium|console|AndroidRuntime|FATAL|farida|webview", l)]
    out += [re.sub(r"\b\d{1,3}(\.\d{1,3}){3}\b", "<ip>", l)[:300] for l in keep[-60:]]
    return "\n".join(out)

def _farida_props(serial):
    """The device's own names; None = adb didn't answer (an error or a timeout is never read as an answer)."""
    rc, out = _fadb("-s", serial, "shell", 'for k in ro.product.manufacturer ro.product.model ro.serialno ro.build.version.sdk '
                    'ro.build.characteristics hw_sc.build.platform.version ro.build.version.emui; do echo "$k=$(getprop $k)"; done', t=15)
    if rc != 0 or "ro.product.manufacturer=" not in out: return None
    return dict(re.findall(r"(?m)^([\w.]+)=(.*?)\r?$", out))

def _farida_hers(ip, props, d, trusted, now):
    """Is the device answering adb at ip the tablet? Once known, by its serial; before that: he pinned it, the NAS's USB
    read it, she asks the NAS from there, or it is a Huawei / HONOR tablet (a phone never). Never any other device."""
    ser = props.get("ro.serialno", "")
    if d.get("serial") and ser: return ser == d["serial"]
    if ip in trusted: return True
    if ip == _farida_seen["ip"] and now - _farida_seen["t"] < 900: return True
    return bool(re.search(r"(?i)huawei|honor", props.get("ro.product.manufacturer", ""))) and "tablet" in props.get("ro.build.characteristics", "")

def _farida_on(serial):
    """The build of her on the tablet: 0 = not there, None = adb didn't answer (never read as «not there»)."""
    out = _fadb("-s", serial, "shell", f"dumpsys package {FARIDA_PKG} | grep -m1 versionCode=; echo __ok", t=20)[1]
    if "__ok" not in out: return None
    m = re.search(r"versionCode=(\d+)", out)
    return int(m.group(1)) if m else 0

FARIDA_AUTOTAP = f"{FARIDA_PKG}/{FARIDA_PKG}.AutoTap"   # her accessibility service (build 9): confirms her own updates only

def _farida_autotap(sh):
    """Turn her AutoTap on in the tablet's accessibility settings, keeping every service already there. → on | already |
    what Android said. The list is read back, so «on» means the tablet really has it."""
    names = lambda raw: [x for x in raw.strip().split(":") if x and x not in ("null", "ok") and "/" in x]
    mine = lambda x: x.lower() in (FARIDA_AUTOTAP.lower(), f"{FARIDA_PKG}/.autotap")
    # only a real answer is read as the list: «null», nothing («ok» from the take-over's sh) or names; a timeout, a
    # «Failure calling service» while system_server restarts, «Killed»… would otherwise read as an empty list and drop
    # every other service of the tablet (TalkBack…)
    svc = r"[A-Za-z0-9_.$]+/[A-Za-z0-9_.$]+"   # one service: package/class
    ok = lambda raw: re.fullmatch(rf"null|ok|(?:{svc})(?::{svc})*:?|", raw.strip()) is not None
    cur = sh("settings", "get", "secure", "enabled_accessibility_services")
    if not ok(cur): return "no: " + cur.strip()[-80:]
    have = names(cur)
    was = any(mine(x) for x in have)
    if not was:
        val = ":".join(have + [FARIDA_AUTOTAP])
        if not re.fullmatch(r"[A-Za-z0-9_.$/:]+", val): return "no: an odd service name on the tablet"
        sh("settings", "put", "secure", "enabled_accessibility_services", "'" + val + "'")
    sh("settings", "put", "secure", "accessibility_enabled", "1")
    after = sh("settings", "get", "secure", "enabled_accessibility_services")
    if not ok(after) or not any(mine(x) for x in names(after)): return "no: the tablet didn't keep it"
    return "already" if was else "on"

def _farida_take_over(serial, d):
    """She runs on the tablet: give her the rest of it, once per build (Android's answers kept short)."""
    sh = lambda *a: (_fadb("-s", serial, "shell", *a, t=30)[1] or "ok")
    st = {"camera": sh("pm", "grant", FARIDA_PKG, "android.permission.CAMERA")[-80:],
          "mic": sh("pm", "grant", FARIDA_PKG, "android.permission.RECORD_AUDIO")[-80:],
          "home": sh("cmd", "package", "set-home-activity", f"{FARIDA_PKG}/.MainActivity")[-80:],
          "doze": sh("dumpsys", "deviceidle", "whitelist", "+" + FARIDA_PKG)[-80:],
          "background": sh("cmd", "appops", "set", FARIDA_PKG, "RUN_ANY_IN_BACKGROUND", "allow")[-80:],
          "bucket": sh("am", "set-standby-bucket", FARIDA_PKG, "active")[-80:],
          # her updates with NO tap (Huawei refused the device owner, Dec 20; his rule: «من غير اي تدخل مني مهما كان نوع
          # التحديث»): she may install her own builds (no «unknown sources» screen), «display over apps» lets her come
          # back to the front by herself (Android 10's background-start rule), WRITE_SECURE_SETTINGS lets her keep
          # AutoTap on, and AutoTap answers the installer's «تثبيت» for her own pending update only (build 9+)
          "source": sh("cmd", "appops", "set", FARIDA_PKG, "REQUEST_INSTALL_PACKAGES", "allow")[-80:],
          "overlay": sh("cmd", "appops", "set", FARIDA_PKG, "SYSTEM_ALERT_WINDOW", "allow")[-80:],
          "secure": sh("pm", "grant", FARIDA_PKG, "android.permission.WRITE_SECURE_SETTINGS")[-80:]}
    st["autotap"] = _farida_autotap(sh)
    # the device owner: «خد full access علي الجهاز»; Android allows it only with no account on the tablet. Asked with each
    # build, not trusted from the file: Android itself says «already ours» when she still is (a reset tablet has none)
    # already hers? (Huawei answers a second set-device-owner with a stack trace that hides the reason, Dec 19)
    pol = sh("dumpsys", "device_policy")
    m = re.search(r"Device Owner:\s*\n(?:.*\n){0,3}?.*admin=ComponentInfo\{([^/}]+)/", pol)
    out = "already" if m and m.group(1) == FARIDA_PKG else sh("dpm", "set-device-owner", f"{FARIDA_PKG}/.Admin")
    newly = "Success" in out
    if out == "already": d["owner"] = "yes"
    elif newly or re.search(r"but device owner \(ComponentInfo\{" + re.escape(FARIDA_PKG) + "/", out): d["owner"] = "yes"
    elif re.search(r"(?i)accounts", out): d["owner"] = "no: an account (Huawei ID) is on the tablet"
    elif re.search(r"(?i)users", out): d["owner"] = "no: another user or Private Space is on the tablet"
    else: d["owner"] = "no: " + out[-120:]
    if newly:
        house_event("farida", "فريدة بقت صاحبة التابلت")
        sh("am", "start", "-S", "-n", f"{FARIDA_PKG}/.MainActivity")   # she takes the tablet over as she starts (Owner.apply)
        st["autotap"] = _farida_autotap(sh)   # -S force-stops her, and Android drops her AutoTap from its list then
    st["owner"] = d.get("owner", "")
    d["steps"] = st
    diag("farida tablet: set up: " + "; ".join(f"{k}: {str(v)[:60]}" for k, v in st.items()))

def farida_tablet_tick(now=None, asked=False):
    """One look for the tablet: the NAS's USB, then the Wi-Fi. Returns the seconds until the next look."""
    if not _ftab_run.acquire(blocking=False): return 60   # a look is already going (the loop or `house farida install`)
    _ftab["busy"] = True
    try: return _farida_tick(now or time.time(), asked)
    finally: _ftab["busy"] = False; _ftab_run.release()

def _farida_tick(now, asked=False):
    d = _ftab_load(); before = json.dumps(d, sort_keys=True)
    have = _farida_apk_sync()
    if farida_meet.busy(now): return 300   # build 85: she is in a meeting: a build put on the tablet from here would end her app, and the writing with it (her own updates wait for its end too)
    want = have if have and have != d.get("bad_v") else 0   # a build that didn't take isn't tried again (a newer one is)
    try: nv = _net_view()
    except Exception: nv = []
    usb = _usb_tablets()
    reached = unauth = False
    ips, trusted = _farida_candidates(d, nv, now)
    # where an «allow?» on the tablet is worth a call: his pin, the USB's read, where she asks the NAS from, her own MAC's
    # address, a device called hers; never a bare old address (DHCP may have given it to some other device)
    sure = set(trusted) | set(_farida_named(nv))
    if now - _farida_seen["t"] < 900 and _farida_seen["ip"]: sure.add(_farida_seen["ip"])
    sure.update(x.get("ip") for x in nv if d.get("mac") and x.get("mac") == d["mac"] and x.get("ip"))
    try:
        for ip in ips:
            if _ftab["skip"].get(ip, 0) > now: continue
            serial, state = _farida_adb(ip)
            if state == "closed": continue
            if state == "unauthorized":
                if ip not in sure: continue   # some other device's adb: never a call to him about it
                unauth = True; d["need"] = "allow"; _farida_tell("allow", now, d); break
            if state != "device": continue
            props = _farida_props(serial)
            if props is None: continue   # adb didn't answer properly: not an answer, the next look tries again
            if not _farida_hers(ip, props, d, trusted, now):
                _ftab["skip"][ip] = now + 86400; _fadb("disconnect", serial, t=10)
                diag(f"farida tablet: .{ip.rsplit('.', 1)[-1]} answers adb but isn't the tablet "
                     f"({props.get('ro.product.manufacturer', '?')} {props.get('ro.product.model', '')})")
                continue
            on = _farida_on(serial)
            if on is None: break   # adb dropped half way: the next look
            reached = True
            _ftab["adb_at"] = now   # in memory: the file changes only when what it knows changes (NVMe first)
            d.update(ip=ip, model=props.get("ro.product.model") or d.get("model", ""),
                     os=props.get("hw_sc.build.platform.version") or props.get("ro.build.version.emui") or d.get("os", ""))
            if props.get("ro.serialno"): d["serial"] = props["ro.serialno"]
            mac = next((x.get("mac") for x in nv if x.get("ip") == ip), "")
            if mac: d["mac"] = mac
            if want and on >= want and d.get("need") == "install": d["need"] = ""; d.pop("err", None)   # on it (he put it on)
            if want and on < want and os.path.exists(FARIDA_APK):
                rc, out = _fadb("-s", serial, "install", "-r", "-g", FARIDA_APK, t=300)
                if "Success" in out:
                    after = _farida_on(serial)
                    if after is not None and after < want: _farida_bad(d, want, after, "the Wi-Fi")
                    else:
                        _farida_installed(d, want, "the Wi-Fi", on); on = want
                        _fadb("-s", serial, "shell", "am", "start", "-n", f"{FARIDA_PKG}/.MainActivity", t=20); _ftab["start_t"] = now
                else:
                    d["need"] = "install"; d["err"] = out[-200:]; _ftab["skip"][ip] = now + 900
                    diag("farida tablet: install refused: " + out[-200:].replace("\n", " | ")); _farida_tell("install", now, d)
            if on: d["v"] = on
            if on and d.get("setup_v") != on:
                if _farida_seen["ip"] == ip and now - _farida_seen["t"] < 600 and _farida_seen["v"] >= on:
                    _farida_take_over(serial, d); d["setup_v"] = on   # she asked the NAS from here with this build: she runs
                elif now - _ftab["start_t"] > 1800:   # installed but not asking: start her (at most every 30 min)
                    _fadb("-s", serial, "shell", "am", "start", "-n", f"{FARIDA_PKG}/.MainActivity", t=20); _ftab["start_t"] = now
            break
        if not unauth and d.get("need") == "allow": d["need"] = ""   # no longer asking (allowed, or gone): no fast looks
        # the NAS's USB: only when the Wi-Fi didn't reach her and something is still needed (a tablet left on it as its
        # charger doesn't start a privileged container every look), or he asked (`house farida install`)
        # once her serial is known, a device on the USB whose serial the kernel reads as another is never touched
        mine = not d.get("serial") or any(_usb_serial(u.split()[0]) in ("", d["serial"]) for u in usb)
        if usb and mine and not reached and (asked or (not _farida_current(d, have, want) and now - _ftab["usb_t"] > 600)):
            _ftab["usb_t"] = now
            _farida_usb(d, want, now)
    finally:
        if json.dumps(d, sort_keys=True) != before: _ftab_save(d)
    current = _farida_current(d, have, want)
    if d.get("need") == "allow" or (usb and not current): return 60   # he is at the tablet: look again soon
    if current: return 1800   # on it, current, set up (plugged into the NAS too: a restart's 5555 comes back from the USB)
    if now - _farida_seen["t"] < 900 and _farida_seen["v"] >= max(have, 1): return 1800   # she runs current (no adb needed)
    if now - _ftab["boot"] < 2700: return 120   # the first 45 min after the NAS starts (the power just came back)
    return 300 if ips else 600

def _farida_current(d, have, want):
    """On the tablet, the newest build that takes, and set up for it."""
    target = want or (d.get("v", 0) if have else 0)
    return bool(target) and d.get("v", 0) >= target and d.get("setup_v") == d.get("v")

def farida_tablet_loop():
    """Look for the tablet every 2 min for 45 min after the NAS starts, then every 5-10 min while she isn't on it, every
    30 min once she runs there current (and is set up)."""
    time.sleep(90)
    while True:
        try: wait = farida_tablet_tick()
        except Exception as e: print("farida tablet:", e, flush=True); wait = 600
        time.sleep(wait)

def _photos_wait(empty):
    """Seconds to the next album scan. An hour, but after `empty` scans in a row that found nothing: 1, 2, 4 … min
    (Dec 24: after a power cut the scan ran before the HDDs were mounted, and every photo was a 404 on the TV)."""
    return min(60 * 2 ** min(empty - 1, 6), 3600) if empty else 3600

def photos_loop():
    """Keep the album manifest fresh (new / removed photos). Only a find, so hourly is plenty; the TV re-reads the list
    every half hour and reshuffles only when the version changes."""
    time.sleep(25)
    warmed = ""
    empty = 0
    while True:
        try: _weather_refresh()
        except Exception: pass
        try:
            _photos_scan()
            with _photos_lock:
                v = _photos["v"]; first = _photos["items"][0]["id"] if _photos["items"] else None; n = len(_photos["items"])
            if first and v != warmed:   # verify the ssh-read + ffmpeg downscale really works on his photos, once per album version
                got = _photos_img(first)
                cam_log(f"photos: sample downscale {('ok ' + str(len(got) // 1024) + ' KB') if got else 'FAILED'} · {n} photos")
                if got: warmed = v
        except Exception: pass
        with _photos_lock:
            empty = 0 if _photos["items"] else empty + 1
        time.sleep(_photos_wait(empty))

PHOTOS_TV_MARK = "/data/photos_tv.json"   # the album base last pushed to the TV
PHOTOS_TV_MIN = 10   # the Claude TV versionCode that first carries the PhotoDream screensaver + PhotoActivity

def _photos_tv_assert(force_base=False):
    """Keep the local photo screensaver set on the Haier TV: our DreamService as the active daydream (idempotent
    `settings put` over adb, which doesn't wake the TV), and the NAS album base pushed to the app. The base push uses
    `am start`, which can wake the screen, so it's done only when the TV is awake or the base was never set."""
    try:
        have = tv("appver", TV_APP).strip()
        have = int(have) if have.isdigit() else 0
    except Exception: have = 0
    if have < PHOTOS_TV_MIN: return   # the app on the TV doesn't have the screensaver build yet
    try: r = tv("dream")
    except Exception as e:
        cam_log("photos: couldn't set the TV screensaver: " + str(e)[:100]); return
    base = _clips_url()
    if not base: return
    try: mark = json.load(open(PHOTOS_TV_MARK))
    except Exception: mark = {}
    awake = False
    try: awake = tv("status").strip() == "on"
    except Exception: pass
    # after each NAS start the base is pushed again once the TV is awake (Dec 20: the screensaver stopped and only the
    # first push ever happened; the TV's saved address can be overwritten or lost), and whenever it changed
    force_base = force_base or _photos_tv["need_base"]
    if (force_base or mark.get("base") != base) and (awake or not mark.get("base")):
        try:
            tv("photoset", base)
            json.dump({"base": base, "at": time.time()}, open(PHOTOS_TV_MARK, "w"))
            _photos_tv["need_base"] = False
            cam_log(f"photos: screensaver set on the TV (album base {base}) · {r[:80]}")
        except Exception as e: cam_log("photos: couldn't push the album base: " + str(e)[:100])

PHOTOS_TV_STALE = 45 * 60   # the TV re-reads the list every 30 min while the screensaver shows (every 20 s when it can't)

def _photos_tv_check():
    """Dec 21: the TV pinged the NAS but Claude TV couldn't open a connection to it (Android cuts an app's own network on
    standby / doze rules; the shell's ping isn't cut). When the TV is awake and hasn't read the album for a while, set
    the screensaver again (`tv dream` also exempts the app from those rules) and put the TV's own view of it in -diag
    (`tv photodiag`: its network rules for our app + the app's last lines), at most once an hour."""
    now = time.time()
    seen = _photos_tv["read_at"] or _photos_tv.get("started", now)
    if now - seen < PHOTOS_TV_STALE or now - _photos_tv.get("checked", 0) < 3600: return False
    if tv("status").strip() != "on": return False
    _photos_tv["checked"] = now
    r = tv("dream")
    d = tv("photodiag", t=60)
    diag("photos: the TV hasn't read the album for " + (f"{int((now - seen) // 60)} min" if _photos_tv["read_at"] else "since the NAS started")
         + f"; set again: {r[-80:]} · TV says: " + d.replace("\n", " | ")[:700])
    return True

# ---- the screensaver watch (Dec 23, he said «كل يوم تبوظ … مش عايز حلول مؤقته»): it went silent again and again while
#      the TV pinged the NAS and VLC on the same TV played the NAS's clips, so only Claude TV's own connections failed.
#      Each earlier fix waited for things that never happened (the TV's status reads «asleep» while it dreams, so the
#      45-min check never ran; the NAS restarts often, so «45 min since start» never came). This watch looks at the TV
#      itself every 2 min: while OUR screensaver is on the screen it must ask for a photo every 30 s; when it hasn't for
#      2.5 min it is broken NOW, and the NAS heals it in steps, logging why (the TV's own reasons) and which step healed:
#        1 · the TV's view (`tv photodiag`) into the log + the app exempted again (`tv dream`)
#        2 · a fresh app process and the screensaver started again (`tv photofix`), the fix that held every time before
#        3 · still nothing: problem «photos-tv» with what the TV said, and step 2 again every 30 min.
PHOTOS_QUIET = 150
_photos_watch = {"since": 0.0, "step": 0, "at": 0.0, "why": "", "probed": 0.0}

def photos_watch_tick(now=None):
    now = now or time.time()
    w = _photos_watch
    st = tv("dreamstate", t=40)
    m = dict(x.split("=", 1) for x in st.split() if "=" in x)
    showing = (m.get("wake") == "Dreaming" and m.get("dream", "0") not in ("", "0")) or "PhotoActivity" in m.get("top", "")
    if not showing:
        w.update(since=0.0)
        # Dec 23 22:10: it showed «مش قادر أوصل» while this said «not showing» and the TV hadn't read once since the NAS
        # started: so when the TV answers and hasn't read for 10 min, put its raw state + its own reasons in the log
        # (every 30 min at most) — the evidence for the root fix, whatever this parse thinks
        seen = _photos_tv.get("seen_at", 0.0) or _photos_tv.get("started", now)
        if now - seen > 600 and now - w.get("probed", 0.0) > 1800:
            w["probed"] = now
            cam_log("photos watch: probe: " + st.strip()[:160] + " · TV says: " + tv("photodiag", t=60).replace("\n", " | ")[:900])
        return "not showing"
    if not w["since"]: w["since"] = now
    quiet = now - max(_photos_tv.get("seen_at", 0.0), w["since"])
    if quiet < PHOTOS_QUIET:
        if w["step"]:
            names = {1: "its album address pushed again", 2: "a fresh app process", 3: "a fresh app process (after the problem)"}
            how = names.get(w["step"], "")
            cam_log(f"photos watch: the TV is getting photos again (healed by step {w['step']}: {how})")
            problem_ok("photos-tv", how=f"the NAS's screensaver watch: {how}",
                       prevent="photos_watch_tick every 2 min: no photo asked for 2.5 min while ours shows = heal in steps", by="self")
            w.update(step=0, at=0.0)
        return "ok"
    if w["step"] == 0:
        d = tv("photodiag", t=60).replace("\n", " | ")[:900]
        w["why"] = d
        r = tv("dream")
        base = _clips_url()
        if base: tv("photoset", base); tv("dreamnow")   # its own album address again (Dec 23: it asked :8979), the screensaver back
        cam_log(f"photos watch: the screensaver shows but no photo asked for {int(quiet)} s; TV says: {d} · exempted again: {r[-60:]} · album address {base} pushed")
        w.update(step=1, at=now); return "step 1"
    if w["step"] == 1 and now - w["at"] >= 90:
        r = tv("photofix", t=60)
        cam_log(f"photos watch: still nothing; {r}")
        w.update(step=2, at=now); return "step 2"
    if w["step"] == 2 and now - w["at"] >= 150:
        d = tv("photodiag", t=60).replace("\n", " | ")[:600]
        problem("photos-tv", "صور الـ screen saver مش بتوصل للتلفزيون", "the app restarted and still asks for nothing. TV: " + d)
        cam_log("photos watch: a fresh app didn't help either; problem photos-tv opened. TV says: " + d)
        w.update(step=3, at=now); return "step 3"
    if w["step"] == 3 and now - w["at"] >= 1800:
        cam_log("photos watch: trying a fresh app again: " + tv("photofix", t=60))
        w.update(at=now); return "step 3 again"
    return "waiting"

def photos_watch_loop():
    time.sleep(200)
    while True:
        try:
            if _tv_ping(): photos_watch_tick()
            else: _photos_watch.update(since=0.0)
        except Exception as e:
            try: diag("photos watch: " + str(e)[:120])
            except Exception: pass
        time.sleep(120)

def photos_tv_loop():
    """Every ~30 min, if the TV is reachable and has the screensaver build, re-assert the daydream (a TV restart clears
    the secure settings). Cheap and wake-safe (no key press)."""
    time.sleep(140)
    while True:
        try: _weather_refresh()
        except Exception: pass
        try:
            if _tv_ping():
                _tv_app_ready()      # make sure the screensaver build (≥10) is installed, even if he never opens cameras-on-TV
                _photos_tv_assert()  # re-assert the daydream (a TV restart clears the secure settings)
        except Exception: pass
        ra = _photos_tv["read_at"]
        diag("photos: the TV last read the album " + (f"{int((time.time() - ra) // 60)} min ago (build {_photos_tv['ver'] or '?'})" if ra else "not since the NAS started"))
        try: _photos_tv_check()
        except Exception as e: diag("photos check: " + str(e)[:100])
        # until the base is pushed (the TV was asleep), look again every 5 min, not 30
        time.sleep(300 if _photos_tv["need_base"] else 1800)

# --- LG TV as a DLNA renderer (it advertises AVTransport + RenderingControl: NetCast 4.0 DMRplus). The NAS pushes it a
#     video URL and drives play / pause / stop / volume, the same on-prem way the clips reach the other TV. No pairing,
#     no app on the TV; it just has to be a renderer, which the probe confirmed.
AV_SVC = "urn:schemas-upnp-org:service:AVTransport:1"
RC_SVC = "urn:schemas-upnp-org:service:RenderingControl:1"
_LGTV_DLNA = {"at": 0, "ip": "", "av": "", "rc": ""}

def _xml_esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")

def _dlna_services_from(xml, base):
    """Pull the AVTransport / RenderingControl control URLs out of a UPnP device description, making each absolute
    against `base` (scheme://host:port of the description) when the controlURL is relative."""
    av = rc = ""
    for blk in re.findall(r"<service>.*?</service>", xml or "", re.S):
        tm = re.search(r"<serviceType>([^<]+)</serviceType>", blk); cm = re.search(r"<controlURL>([^<]*)</controlURL>", blk)
        if not (tm and cm): continue
        ctl = cm.group(1).strip()
        if not ctl: continue
        if not ctl.startswith("http"): ctl = base + ("" if ctl.startswith("/") else "/") + ctl
        if "AVTransport" in tm.group(1): av = ctl
        elif "RenderingControl" in tm.group(1): rc = ctl
    return av, rc

def _lgtv_dlna_urls(ip):
    """The TV's AVTransport / RenderingControl control URLs, read from its UPnP device description (cached 10 min).
    NetCast serves the description on a port that changes between boots (seen :1521, then :1717 / :1807), so the port
    is discovered from the SSDP LOCATION rather than hardcoded; :1521 is only a last-resort fallback. The description
    is longer than a quick peek, so read enough of it (n) to reach the service list."""
    if _LGTV_DLNA["ip"] == ip and _LGTV_DLNA["av"] and time.time() - _LGTV_DLNA["at"] < 600:
        return _LGTV_DLNA
    locs = []
    for r in _ssdp(ip):
        m = re.search(r"(?im)^LOCATION:\s*(\S+)", r["raw"])
        if m and m.group(1).strip() not in locs: locs.append(m.group(1).strip())
    if not locs: locs = [f"http://{ip}:1521/"]   # no SSDP answer: try the old default port
    av = rc = ""
    for loc in locs[:6]:
        bm = re.match(r"(?i)(https?://[^/]+)", loc); base = bm.group(1) if bm else f"http://{ip}:1521"
        _, body = _http_peek(loc, t=5, n=20000)
        a, c = _dlna_services_from(body, base)
        av = av or a; rc = rc or c
        if av and rc: break
    _LGTV_DLNA.update({"at": time.time(), "ip": ip, "av": av, "rc": rc})
    return _LGTV_DLNA

def _soap(url, service, action, args, t=8):
    if not url: return None, "مفيش عنوان تحكّم (التلفزيون مقفول أو مش بيرد؟)"   # TV off: no AV/RC control URL — don't hand urllib an empty url (it raises)
    inner = "".join(f"<{k}>{v}</{k}>" for k, v in args.items())
    env = ('<?xml version="1.0" encoding="utf-8"?>'
           '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">'
           f'<s:Body><u:{action} xmlns:u="{service}">{inner}</u:{action}></s:Body></s:Envelope>')
    req = urllib.request.Request(url, data=env.encode("utf-8"), method="POST",
                                 headers={"Content-Type": 'text/xml; charset="utf-8"', "SOAPAction": f'"{service}#{action}"'})
    try:
        with urllib.request.urlopen(req, timeout=t) as f: return getattr(f, "status", 200), f.read(4000).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, (e.read(1500).decode("utf-8", "replace") if hasattr(e, "read") else "")
    except Exception as e:
        return None, str(e)[:160]

def _didl(url, title, mime="video/mp4"):
    # NetCast DMRplus wants the DLNA contentFeatures on the protocolInfo (seek + streaming flags), not a bare "*":
    # without them it set the URI but dropped straight to STOPPED instead of playing (seen Dec 18).
    feat = "DLNA.ORG_OP=01;DLNA.ORG_FLAGS=01700000000000000000000000000000"
    return ('<DIDL-Lite xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/" xmlns:dc="http://purl.org/dc/elements/1.1/" '
            'xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/">'
            f'<item id="0" parentID="-1" restricted="1"><dc:title>{_xml_esc(title)}</dc:title>'
            f'<upnp:class>object.item.videoItem</upnp:class><res protocolInfo="http-get:*:{mime}:{feat}">{_xml_esc(url)}</res></item></DIDL-Lite>')

def lgtv_play(url, title="Claude", mime="video/mp4", ip=""):
    ip = _lgtv_ip(ip)
    if not ip: return "التلفزيون مش على الشبكة"
    u = _lgtv_dlna_urls(ip)
    if not u["av"]: return "مفيش AVTransport (متأكد إنه الـ LG TV؟)"
    meta = _xml_esc(_didl(url, title, mime))
    s1, b1 = _soap(u["av"], AV_SVC, "SetAVTransportURI", {"InstanceID": 0, "CurrentURI": _xml_esc(url), "CurrentURIMetaData": meta})
    if s1 != 200: return f"بعت الفيديو فشل: {s1} {b1[:160]}"
    s2, b2 = _soap(u["av"], AV_SVC, "Play", {"InstanceID": 0, "Speed": 1}, t=15)   # NetCast delays the Play response while it buffers
    diag(f"lgtv play {url} -> set {s1} play {s2}")
    return "اتشغّل على الـ LG TV ✓" if s2 == 200 else f"التشغيل فشل: {s2} {b2[:160]}"

def _soap_fail(s, b):   # a clean line for the chat/app: no bare "None " when the TV just isn't answering
    return (f"{s} " if s else "") + (b[:160] if b else "")

def lgtv_stop(ip=""):
    ip = _lgtv_ip(ip)
    if not ip: return "التلفزيون مش على الشبكة"
    s, b = _soap(_lgtv_dlna_urls(ip)["av"], AV_SVC, "Stop", {"InstanceID": 0}); return "اتوقف ✓" if s == 200 else _soap_fail(s, b)

def lgtv_pause(ip=""):
    ip = _lgtv_ip(ip)
    if not ip: return "التلفزيون مش على الشبكة"
    s, b = _soap(_lgtv_dlna_urls(ip)["av"], AV_SVC, "Pause", {"InstanceID": 0}); return "وقفت مؤقت ✓" if s == 200 else _soap_fail(s, b)

def lgtv_resume(ip=""):
    ip = _lgtv_ip(ip)
    if not ip: return "التلفزيون مش على الشبكة"
    s, b = _soap(_lgtv_dlna_urls(ip)["av"], AV_SVC, "Play", {"InstanceID": 0, "Speed": 1}); return "كمّل ✓" if s == 200 else _soap_fail(s, b)

def lgtv_volume(v, ip=""):
    ip = _lgtv_ip(ip)
    if not ip: return "التلفزيون مش على الشبكة"
    v = max(0, min(100, int(v)))
    s, b = _soap(_lgtv_dlna_urls(ip)["rc"], RC_SVC, "SetVolume", {"InstanceID": 0, "Channel": "Master", "DesiredVolume": v})
    return f"الصوت بقى {v} ✓" if s == 200 else _soap_fail(s, b)

def lgtv_state(ip=""):
    ip = _lgtv_ip(ip)
    if not ip: return "التلفزيون مش على الشبكة"
    u = _lgtv_dlna_urls(ip)
    if not u["av"]:   # the TV is off / not answering DLNA — say so plainly instead of a broken SOAP line
        return json.dumps({"ip": ip, "state": "off_or_unreachable", "note": "مقفول أو مش بيرد على DLNA"}, ensure_ascii=False)
    s, b = _soap(u["av"], AV_SVC, "GetTransportInfo", {"InstanceID": 0})
    m = re.search(r"<CurrentTransportState>([^<]+)<", b or "")
    sv, bv = _soap(u["rc"], RC_SVC, "GetVolume", {"InstanceID": 0, "Channel": "Master"})
    mv = re.search(r"<CurrentVolume>([^<]+)<", bv or "")
    return json.dumps({"ip": ip, "state": m.group(1) if m else "unreachable", "volume": mv.group(1) if mv else None}, ensure_ascii=False)

# --- UDAP control (NetCast's legacy remote API on :8080). One deliberate pairing shows a 6-digit key on the TV; it is
#     kept on the NAS only and survives reboots. After that the NAS can press remote keys and launch an installed app —
#     including the built-in web browser, which on launch opens to its home page. NetCast cannot deep-link the browser
#     to a URL, so the trick for "native, first-thing" is: set the browser home page to the portal once, then launch the
#     browser the moment the TV comes on. No key is ever typed or asked for in chat; he reads it off the screen.
UDAP_UA = "UDAP/2.0 Claude-Call"
LGTV_KEY_FILE = "/data/lgtv_key"
LGTV_AUTOLAUNCH_FILE = "/data/lgtv_autolaunch"
LGTV_POWER_FILE = "/data/lgtv_power.json"
_LGTV_UDAP = {"ip": "", "at": 0}

def _udap_post(ip, path, body, t=6):
    req = urllib.request.Request(f"http://{ip}:8080{path}", data=body.encode("utf-8"), method="POST",
                                 headers={"Content-Type": "text/xml; charset=utf-8", "User-Agent": UDAP_UA})
    try:
        with urllib.request.urlopen(req, timeout=t) as f: return getattr(f, "status", 200), f.read(2000).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, (e.read(1200).decode("utf-8", "replace") if hasattr(e, "read") else "")
    except Exception as e:
        return None, str(e)[:160]

def _udap_get(ip, target, t=6):
    try:
        req = urllib.request.Request(f"http://{ip}:8080/udap/api/data?target={target}", headers={"User-Agent": UDAP_UA})
        with urllib.request.urlopen(req, timeout=t) as f: return getattr(f, "status", 200), f.read(12000).decode("utf-8", "replace")
    except urllib.error.HTTPError as e:
        return e.code, ""
    except Exception as e:
        return None, str(e)[:160]

def _lgtv_key():
    try: return re.sub(r"\D", "", open(LGTV_KEY_FILE).read())
    except OSError: return ""

def _udap_hello(ip, key):
    body = ('<?xml version="1.0" encoding="utf-8"?><envelope><api type="pairing">'
            f'<name>hello</name><value>{re.sub(chr(92) + "D", "", str(key))}</value><port>8080</port></api></envelope>')
    return _udap_post(ip, "/udap/api/pairing", body, t=12)   # NetCast can be slow to answer the pairing handshake

def _udap_ready(ip):
    """Make sure the NAS is paired for this burst of commands: re-send the stored key (cheap, idempotent), cached 90 s."""
    key = _lgtv_key()
    if not key: return False
    if _LGTV_UDAP["ip"] == ip and time.time() - _LGTV_UDAP["at"] < 90: return True
    s, _ = _udap_hello(ip, key)
    if s == 200: _LGTV_UDAP.update({"ip": ip, "at": time.time()}); return True
    return False

def lgtv_pair_show(ip=""):
    ip = _lgtv_ip(ip)
    if not ip: return "التلفزيون مش على الشبكة"
    s, b = _udap_post(ip, "/udap/api/pairing",
                      '<?xml version="1.0" encoding="utf-8"?><envelope><api type="pairing"><name>showKey</name></api></envelope>')
    if s == 200: return "التلفزيون دلوقتي بيظهّر كود ٦ أرقام على الشاشة. ابعتهولي كده: house lgtv pair <الكود>"
    return f"ما قدرتش أطلّع الكود: {s} {b[:160]}"

def lgtv_pair(key, ip=""):
    key = re.sub(r"\D", "", str(key or ""))
    ip = _lgtv_ip(ip)
    if not ip: return "التلفزيون مش على الشبكة"
    if len(key) != 6: return "الكود لازم يكون ٦ أرقام (اعمل الأول: house lgtv pair عشان يظهر على الشاشة)"
    s, b = _udap_hello(ip, key)
    if s == 200:
        try: open(LGTV_KEY_FILE, "w").write(key)
        except OSError: pass
        _LGTV_UDAP.update({"ip": ip, "at": time.time()})
        diag("lgtv paired")
        return "تمام، الـ NAS اتقرن بالتلفزيون ✓ (الكود محفوظ وبيفضل شغّال لحد ما تعمل reset للتلفزيون)"
    return f"الكود غلط أو الإقران فشل: {s} {b[:160]}"

def lgtv_key(code, ip=""):
    ip = _lgtv_ip(ip)
    if not ip: return "التلفزيون مش على الشبكة"
    if not _udap_ready(ip): return "لازم الإقران الأول: house lgtv pair"
    body = ('<?xml version="1.0" encoding="utf-8"?><envelope><api type="command">'
            f'<name>HandleKeyInput</name><value>{int(code)}</value></api></envelope>')
    s, b = _udap_post(ip, "/udap/api/command", body)
    return "اتبعت ✓" if s == 200 else f"{s} {b[:120]}"

def _udap_apps(ip):
    apps = []
    for ty in (1, 2, 3):
        _, b = _udap_get(ip, f"applist_get&type={ty}&index=0&number=1024")
        for blk in re.findall(r"<data>.*?</data>", b or "", re.S):
            au = re.search(r"<auid>([^<]+)</auid>", blk); nm = re.search(r"<name>([^<]+)</name>", blk)
            if au and nm:
                a = {"auid": au.group(1).strip(), "name": nm.group(1).strip()}
                if a not in apps: apps.append(a)
    return apps

def lgtv_apps(ip=""):
    ip = _lgtv_ip(ip)
    if not ip: return "التلفزيون مش على الشبكة"
    if not _udap_ready(ip): return "لازم الإقران الأول: house lgtv pair"
    apps = _udap_apps(ip)
    return json.dumps(apps, ensure_ascii=False)[:6000] if apps else "ملقتش تطبيقات على التلفزيون"

def _browser_app(ip):
    for a in _udap_apps(ip):
        if re.search(r"(?i)browser|internet|\bweb\b", a["name"]) or "\ube0c\ub77c\uc6b0\uc800" in a["name"] or "\uc6f9" in a["name"]:
            return a
    return None

def lgtv_browser(ip=""):
    ip = _lgtv_ip(ip)
    if not ip: return "التلفزيون مش على الشبكة"
    if not _udap_ready(ip): return "لازم الإقران الأول: house lgtv pair"
    a = _browser_app(ip)
    if not a: return "ملقتش المتصفّح في قايمة تطبيقات التلفزيون"
    body = ('<?xml version="1.0" encoding="utf-8"?><envelope><api type="command"><name>AppExecute</name>'
            f'<auid>{_xml_esc(a["auid"])}</auid><appname>{_xml_esc(a["name"])}</appname><contentId></contentId></api></envelope>')
    s, b = _udap_post(ip, "/udap/api/command", body)
    diag(f"lgtv browser {a['name']} -> {s}")
    return "فتحت المتصفّح على التلفزيون ✓ (بيفتح على الصفحة الرئيسية = البورتال لو مظبوطة كـ home page)" if s == 200 else f"ما فتحش: {s} {b[:160]}"

def _lgtv_autolaunch_on():
    return os.path.exists(LGTV_AUTOLAUNCH_FILE)

def lgtv_autolaunch(on):
    if on:
        if not _lgtv_key(): return "لازم الإقران الأول: house lgtv pair"
        try: open(LGTV_AUTOLAUNCH_FILE, "w").write("1")
        except OSError: pass
        return "تمام ✓ أول ما التلفزيون يشتغل (من ٨ص لـ ١١م) هفتح البورتال لوحدي"
    try: os.remove(LGTV_AUTOLAUNCH_FILE)
    except OSError: pass
    return "وقّفت الفتح التلقائي"

def watch_lgtv():
    """Open the portal on the TV by itself the moment it comes on — what he asked for («زي الـ native appz», Dec 18).
    Off until he pairs the NAS with the TV, sets the portal as the browser home page, and turns it on
    (house lgtv autolaunch on). Never at night (8-23, like the other TV); once per power-on, 15-min floor.
    Persists power state only on an on/off edge, so it keeps the NVMe quiet."""
    try: st = json.load(open(LGTV_POWER_FILE))
    except (OSError, ValueError): st = {}
    was_on = bool(st.get("on")); last_launch = float(st.get("launch_at") or 0)
    def save():
        try: json.dump({"on": was_on, "launch_at": last_launch}, open(LGTV_POWER_FILE, "w"))
        except OSError: pass
    while True:
        time.sleep(45)
        try:
            ip = _lgtv_ip(); on = bool(ip) and _up(ip)
            rising = on and not was_on; changed = on != was_on
            was_on = on
            if (rising and _lgtv_autolaunch_on() and _lgtv_key()
                    and 8 <= time.localtime().tm_hour < 23 and time.time() - last_launch > 900):
                time.sleep(22)   # let NetCast finish booting its control server before we ask it to launch the browser
                if _up(ip) and 8080 in _scan_ports(ip, [8080], t=1.5):
                    r = lgtv_browser(ip); last_launch = time.time(); changed = True
                    diag(f"lgtv autolaunch on power-on -> {r}")
            if changed: save()
        except Exception as e:
            diag(f"lgtv watch FAIL {str(e)[:120]}")

def lgtv_cmd(cmd):
    """Drive the LG TV from a Claude chat / the app. cmd:
    DLNA cast — probe | state | stop | pause | resume | vol <0-100> | play <http url> | clip (push the last camera clip).
    UDAP control — pair (show the key) | pair <6 digits> (finish) | key <code> | apps | browser | url | autolaunch on|off."""
    parts = str(cmd or "").split()
    verb = (parts[0].lower() if parts else "state")
    arg = cmd.split(None, 1)[1].strip() if len(parts) > 1 else ""
    if verb == "probe": return json.dumps(lgtv_probe(), ensure_ascii=False)[:14000]
    if verb == "state": return lgtv_state()
    if verb == "stop": return lgtv_stop()
    if verb == "pause": return lgtv_pause()
    if verb == "resume": return lgtv_resume()
    if verb in ("vol", "volume"): return lgtv_volume(arg or 0)
    if verb == "play":
        if not re.match(r"https?://", arg): return "اكتب: play http://..."
        return lgtv_play(arg, "Claude")
    if verb in ("clip", "test"):
        lc = _last_clip()
        if not lc: return "مفيش كليبات"
        ip = _lgtv_ip()
        if not ip: return "التلفزيون مش على الشبكة"
        return lgtv_play(f"http://{lan_ip(ip)}:{FACE_PORT}/{lc['name']}", "كليب الكاميرا")
    if verb == "pair": return lgtv_pair(arg) if arg else lgtv_pair_show()
    if verb == "key": return lgtv_key(arg) if arg.strip().isdigit() else "اكتب: key <رقم>"
    if verb in ("apps", "applist"): return lgtv_apps()
    if verb in ("browser", "open", "portal"): return lgtv_browser()
    if verb == "url":
        ip = _lgtv_ip()
        return (f"افتح المتصفّح في التلفزيون واكتب العنوان ده: http://{lan_ip(ip) if ip else '<NAS>'}:{FACE_PORT}/tv"
                " — وبعدين خلّيه الصفحة الرئيسية (home page) عشان يفتح عليه لوحده")
    if verb == "autolaunch": return lgtv_autolaunch(arg.strip().lower() in ("on", "1", "yes", "تشغيل"))
    return "الأوامر: probe | state | stop | pause | resume | vol N | play <url> | clip | pair [code] | key N | apps | browser | url | autolaunch on|off"

def house_mcp(action, mac="", minutes=0, name="", by=""):
    """For the Claude Call MCP connector: lets Claude check (and test) what the house really did."""
    if action == "diag" and mac and mac != "diag":   # a one-time probe's whole answer, kept in /data/<name>_probe.txt
        nm = re.sub(r"[^a-z0-9]", "_", mac.lower().replace("probe:", ""))
        try: return open(f"/data/{nm}_probe.txt", encoding="utf-8", errors="replace").read()[-12000:]
        except OSError: return f"no /data/{nm}_probe.txt"
    if action == "diag" or (action == "log" and mac == "diag"):   # the NAS's own lines of the last hours (kept in memory;
        # -diag on ntfy stops when the day's posts run out, Dec 15 it was silent while his taps didn't arrive)
        lines = []
        for it in ntfy.kept("diag", time.time() - 6 * 3600):
            m = it["m"]
            if isinstance(m, str):
                try: m = json.loads(m)
                except ValueError: m = {"line": m}
            if isinstance(m, dict): lines += [x for x in (m.get("lines") or [m.get("line") or (("probe " + str(m["probe"])) if m.get("probe") else "")]) if x]
        with _diag["lock"]: lines += list(_diag["q"])
        return "\n".join(str(x)[:300] for x in lines[-int(minutes or 120):])
    if action == "names":   # every device's name with where it came from, and what the sheet had at its last sync (Dec 17)
        d = _dn_load(); nv = {x["mac"]: x for x in _net_view()}; base = _usage_names_cached()
        out = []
        for m in sorted(set(nv) | set(base) | {k for k in d if not k.startswith("_")}):
            e = d.get(m) if isinstance(d.get(m), dict) else {}
            x = nv.get(m) or {}
            out.append({"mac": m.upper(), "name": e.get("name") or base.get(m) or x.get("host") or "", "his": bool(e.get("name")),
                        **({"at": time.strftime("%Y-%m-%d %H:%M", time.localtime(e["at"])), "by": e.get("by")} if e.get("at") else {}),
                        "ip": x.get("ip") or "", "on": bool(x.get("on")), "f": dev_fields(m, d)})
        last = {k: _sheet_row(v) for k, v in (d.get("_sheet") or {}).items()}
        return json.dumps({"devices": out, "sheet_last_sync": last, "sheet_synced_at": d.get("_sheet_at"), "fields": list(SHEET_FIELDS),
                           "opts": _field_opts(d)}, ensure_ascii=False)[:60000]
    if action == "fields":   # the sheet's columns of one device from the sheet (by=sheet) or a Claude chat: name = JSON {ip, type, decision, issue}
        try: f = json.loads(name or "{}")
        except ValueError: return "name must be a JSON object {ip, type, decision, issue}"
        return set_dev_fields(mac, f, by="sheet" if by == "sheet" else "claude")
    if action == "rename":   # a name from the sheet (by=sheet) or from a Claude chat
        return rename_device(mac, name, by="sheet" if by == "sheet" else "claude")
    if action == "sheet_seen":   # the names the sheet holds now, after a sync: {MAC: name}
        try: raw = json.loads(name or "{}"); assert isinstance(raw, dict)
        except (ValueError, AssertionError): return "name must be a JSON object {MAC: name} or {MAC: {name, ip, type, decision, issue}}"
        opts = raw.pop("_opts", None)
        seen = {str(k).lower(): ({kk: str(vv if vv is not None else "") for kk, vv in v.items() if kk == "name" or kk in SHEET_FIELDS} if isinstance(v, dict) else str(v))
                for k, v in raw.items()}
        with _dn_lock:
            d = _dn_load(); d["_sheet"] = seen; d["_sheet_at"] = time.strftime("%Y-%m-%d %H:%M")
            if isinstance(opts, dict): d["_opts"] = {k: [str(x) for x in opts[k]][:20] for k in SHEET_OPTS if isinstance(opts.get(k), list) and opts[k]}
            # what the app set and the sheet now holds the same is the sheet's again
            for m, v in seen.items():
                e = d.get(m)
                if isinstance(v, dict) and isinstance(e, dict) and e.get("f"):
                    e["f"] = {k: x for k, x in e["f"].items() if str(v.get(k, "")) != x}
                    if not e["f"]: e.pop("f", None)
            _dn_save(d)
        return f"kept {len(seen)} names as the sheet's"
    if action == "state": return json.dumps(devices_state(), ensure_ascii=False)[:6000]
    if action == "usage": return json.dumps(_usage_view(), ensure_ascii=False)[:8000]
    if action == "net": return json.dumps(_net_view(), ensure_ascii=False)[:8000]
    if action == "tvprobe":   # read-only look at the LG TV (ports, UPnP/DLNA, legacy UDAP control); mac may be an IP override
        try: return json.dumps(lgtv_probe(mac), ensure_ascii=False)[:14000]
        except Exception as e: return f"FAIL {e}"[:400]
    if action == "lgtv":   # drive the LG TV over DLNA: name = probe | state | stop | pause | resume | vol N | play <url> | clip
        try: return lgtv_cmd(name)
        except Exception as e: return f"FAIL {e}"[:400]
    if action == "farida":   # «فريدة» on the tablet: name = state | pair (forget the paired tablet; the next one pairs)
        return farida_cmd(name or "state")
    if action == "line": return json.dumps(_netq_info(), ensure_ascii=False)[:4000]
    if action == "events": return json.dumps(_house_events(2), ensure_ascii=False)[:8000]
    if action == "cam_code":   # a camera's code, from the owner through his own connector (HTTPS to the NAS, never ntfy)
        n, _, code = str(mac).partition(":")
        if not re.fullmatch(r"[A-Za-z0-9]{3,12}", n) or not re.fullmatch(r"[A-Za-z0-9]{4,32}", code): return "bad camera name or code"
        _cam_code_save(n, code)
        return f"saved for {n}; the direct relay will be tried again within minutes. Saved for: {', '.join(sorted(_cam_codes()))}"
    if action in ("pause", "resume"):
        nm = next((x["name"] or x["host"] for x in _net_view() if x["mac"] == mac.lower()), "") or mac
        return pause_device(mac, int(minutes or 0), nm) if action == "pause" else resume_device(mac, nm)
    if action == "clips_tv":
        lc = _last_clip()
        if not lc: return "no clips yet"
        th = threading.Thread(target=clip_round, kwargs={"replay": lc["name"]}, daemon=True); th.start(); th.join(170)
        return (f"clip {lc['name']} ({lc['t']}): " + ("still running; " if th.is_alive() else "") + json.dumps(last_play, ensure_ascii=False)
                + "\n" + "\n".join(_tail(CAM_LOG, 25)))
    if action == "calls":   # the last calls' logs (Dec 13 he said the voice was bad again and only the NAS keeps them)
        try:
            rows = open(os.path.join(CALLS_DIR, time.strftime("%Y-%m") + ".jsonl"), encoding="utf-8").read().splitlines()[-6:]
            keep = ("title", "kind", "at", "t", "seconds", "answered", "model", "voice", "audio", "noSound", "drops", "tl", "words", "lines")
            out = []
            for x in rows:
                c = json.loads(x); e = {k: c[k] for k in keep if k in c}
                if isinstance(e.get("tl"), list): e["tl"] = e["tl"][-30:]
                if isinstance(e.get("lines"), list): e["lines"] = [str(l)[:220] for l in e["lines"][-24:]]   # what was said (Dec 17: words said twice)
                e["issues"] = call_issues(c); out.append(e)
            return json.dumps(out, ensure_ascii=False)[:24000]
        except (OSError, ValueError) as e: return f"no calls log: {e}"
    if action == "brain":   # TarekAIBrain's move: both sides, read-only (a fresh look takes minutes: it runs in the background)
        if not _brain["busy"] and time.time() - _brain["t"] > 300:
            _brain["busy"] = True; threading.Thread(target=brain_probe, daemon=True).start()
        for _ in range(55):
            if not _brain["busy"]: break
            time.sleep(1)
        age = int(time.time() - _brain["t"]) if _brain["t"] else None
        return (("(still looking; ask again in a few minutes)\n" if _brain["busy"] else "") +
                (f"(from {age} s ago)\n" + _brain["out"] if _brain["out"] else ""))[:9500] or "looking: ask again in a few minutes"
    if action == "whasync": return whasync_once()[:6000]   # what decides how often whasync's job runs (read-only)
    if action == "tailscale": _ts["full"] = False; return tailscale_guard_once()[:3000]   # Tailscale on the NAS: read it, start / restart it when off
    if action == "swap": return swap_guard_once()[:3000]   # turn the system NVMe's swap off now (he asked Dec 14)
    if action == "disk":   # he hears the NAS's disk ticking all day (Dec 13): who reads / writes, measured for 30 s, read-only
        try: p = subprocess.run(["ssh", "nas", DISK_PROBE], capture_output=True, text=True, timeout=58); return _mask(p.stdout + p.stderr)[:7000]
        except Exception as e: return f"FAIL {e}"[:300]
    if action == "live_tv":   # the live view on the TV for 45 s, then the TV back as it was: what showed and why
        r = live_start()
        if live.get("app") or live["p"]: time.sleep(45); live_stop("a test from Claude")
        return (f"live: {r}\n" + "\n".join(_tail(CAM_LOG, 20)) + "\n\nClaude TV log:\n" + _mask(tv("tvlog", "25"))
                + "\nClaude TV version on the TV: " + (tv("appver", TV_APP) or "not installed"))
    return "camera log:\n" + "\n".join(_tail(CAM_LOG, 40)) + "\n\nTV wake log:\n" + "\n".join(_tail(TV_WAKE_LOG, 10))

# The apps he opens on the TV from the app (he asked Dec 15: Plex, Prime, Shahid, YouTube as icons; a tap opens it, and
# wakes the TV first when it is off). The package is whichever of these the TV has (`tv pkgs`, kept a day).
TV_APPS = [("plex", "Plex", (r"^com\.plexapp\.android$", r"plexapp")),   # (id, name, its package: the surest pattern first)
           ("prime", "Prime Video", (r"^com\.amazon\.amazonvideo\.livingroom$", r"amazon.*video", r"amazon\.avod")),
           ("shahid", "شاهد", (r"^net\.mbc\.shahidTV$", r"shahid")),
           ("youtube", "YouTube", (r"^com\.google\.android\.youtube\.tv$", r"^com\.google\.android\.youtube\.googletv$", r"youtube\.tv$"))]
TV_PKGS_FILE = "/data/tv_pkgs.json"
_tv_pkgs = {"at": 0, "found": None}

def tv_apps(fresh=False):
    """{id: package} of his apps found on the TV; from the TV when it answers (once a day), else what was found last."""
    if _tv_pkgs["found"] is None:
        try: _tv_pkgs.update(json.load(open(TV_PKGS_FILE)))
        except (OSError, ValueError): _tv_pkgs["found"] = {}
    if fresh or time.time() - _tv_pkgs["at"] > 86400:
        pk = [x.strip() for x in tv("pkgs").splitlines() if "." in x and " " not in x.strip()]
        if len(pk) > 20:
            found = {}
            for k, _, rxs in TV_APPS:
                for rx in rxs:
                    hit = sorted((x for x in pk if re.search(rx, x, re.I)), key=len)
                    if hit: found[k] = hit[0]; break
            _tv_pkgs.update(at=time.time(), found=found)
            try: json.dump(_tv_pkgs, open(TV_PKGS_FILE, "w"))
            except OSError: pass
            cam_log("TV apps: " + (", ".join(f"{k}={v}" for k, v in found.items()) or "none of his four"))
        else: _tv_pkgs["at"] = time.time() - 86400 + 600   # the TV didn't answer: again in 10 min
    return _tv_pkgs["found"] or {}

def tv_app_open(k):
    """Open one of his apps on the TV; the TV is turned on first when it is off. The answer says what really came up."""
    name = next((n for i, n, _ in TV_APPS if i == k), None)
    if not name: return "البرنامج ده مش معروف"
    woke = False
    if not tv("status").startswith("on"):
        r = tv("on", t=100); woke = True
        if "TV is on" not in r: return "التلفزيون مش بيفتح"
        tv("key", "KEYCODE_WAKEUP"); time.sleep(6)   # the screen needs its time after a wake before an app shows
    pkg = tv_apps().get(k) or tv_apps(fresh=True).get(k)
    if not pkg: return f"{name} مش متسطّب على التلفزيون"
    out = tv("app", pkg)
    up = ""
    for _ in range(8):
        time.sleep(1.5); up = tv("focus").split("/")[0]
        if up == pkg: break
    ok = up == pkg
    cam_log(f"tv app {k} ({pkg}): {'up' if ok else 'not in front: ' + (up or out[-60:] or 'no answer')}{' (TV woken first)' if woke else ''}")
    return f"{name} اتفتح على التلفزيون" if ok else f"{name} مافتحش على التلفزيون ({up or 'مفيش رد'})"

# «كمّل اللي كنت بتتفرج عليه» (he asked Dec 15: the last things he watched, as on the TV's home screen; a tap turns the
# TV on and goes on from where he stopped). The TV doesn't give its «continue watching» to adb (probe tv-recent: no
# rows), so it comes from his own Plex server on the NAS: its Continue Watching, resumed on the TV's Plex app through
# Plex's own remote control (the companion port 32500). The server's token stays on the NAS (/data/plex.json, 0600).
PLEX_FILE = "/data/plex.json"
_plex = {"tries": 0}
_plex_thumbs = {}   # ratingKey -> data: URI of a small poster

def _plex_conf():
    """{token, mid (the server's id), base} or {} when it isn't found (looked for once an hour)."""
    if _plex.get("token") and _plex.get("base"): return _plex
    if not _plex.get("token"):
        try: _plex.update(json.load(open(PLEX_FILE)))
        except (OSError, ValueError): pass
    if not _plex.get("token") and time.time() - _plex.get("looked", 0) > 3600:
        _plex["looked"] = time.time()
        out = _sh(["ssh", "nas", "f=$(find /volume1/docker /volume2/docker /volume1/@appdata /volume1/@appstore -maxdepth 8 "
                   "-name Preferences.xml -path '*Plex Media Server*' 2>/dev/null | head -1); [ -n \"$f\" ] && "
                   "grep -o 'PlexOnlineToken=\"[^\"]*\"\\|ProcessedMachineIdentifier=\"[^\"]*\"' \"$f\""], 90)
        tok = re.search(r'PlexOnlineToken="([^"]+)"', out); mid = re.search(r'ProcessedMachineIdentifier="([^"]+)"', out)
        if tok:
            _plex.update(token=tok.group(1), mid=mid.group(1) if mid else "")
            try:
                with open(PLEX_FILE, "w") as f: json.dump({"token": _plex["token"], "mid": _plex["mid"]}, f)
                os.chmod(PLEX_FILE, 0o600)
            except OSError: pass
            cam_log("plex: found its server on the NAS")
        else: cam_log("plex: its settings (Preferences.xml) weren't found on the NAS")
    if _plex.get("token") and not _plex.get("base"):
        host = re.sub(r"^https?://|:\d+$", "", _clips_url()) or "127.0.0.1"
        for b in ("http://127.0.0.1:32400", f"http://{host}:32400"):
            try:
                j = json.loads(_plex_get(b, "/identity", t=5) or "{}")
                _plex["base"] = b; _plex["mid"] = (j.get("MediaContainer") or {}).get("machineIdentifier") or _plex.get("mid", ""); break
            except Exception: pass
    return _plex if _plex.get("token") and _plex.get("base") else {}

def _plex_get(base, path, t=10, method="GET", raw=False):
    sep = "&" if "?" in path else "?"
    req = urllib.request.Request(base + path + sep + "X-Plex-Token=" + urllib.parse.quote(_plex.get("token", "")), method=method,
                                 headers={"Accept": "application/json", "X-Plex-Client-Identifier": "claude-call-nas", "X-Plex-Product": "Claude Call"})
    b = urllib.request.urlopen(req, timeout=t).read()
    return b if raw else b.decode("utf-8", "replace")

def plex_recent(n=8):
    """His Plex Continue Watching: [{id, app, key, title, sub, pct, offset, img}], newest first; [] when Plex isn't there."""
    c = _plex_conf()
    if not c: return []
    items = []
    for path in ("/hubs/continueWatching/items", "/library/onDeck"):
        try: items = (json.loads(_plex_get(c["base"], path)).get("MediaContainer") or {}).get("Metadata") or []
        except Exception as e: diag(f"plex {path}: {_mask(str(e))[:120]}"); items = []
        if items: break
    out, seen = [], set()
    for m in items:
        if len(out) >= n: break
        rk = str(m.get("ratingKey") or "")
        if not rk: continue
        same = (m.get("grandparentTitle") or m.get("title"), m.get("parentIndex"), m.get("index"), m.get("year"))
        if same in seen: continue   # the same film in two libraries came twice (Dec 15: Moana 2, Cars Toon…)
        seen.add(same)
        ep = m.get("type") == "episode"
        title = (m.get("grandparentTitle") if ep else m.get("title")) or m.get("title") or ""
        sub = (f"S{m.get('parentIndex', '?')} · E{m.get('index', '?')}" + (f" · {m.get('title')}" if m.get("title") else "")) if ep else (str(m.get("year") or ""))
        dur, off = float(m.get("duration") or 0), float(m.get("viewOffset") or 0)
        if rk not in _plex_thumbs:
            th = m.get("grandparentThumb") if ep else m.get("thumb")
            try:
                b = _plex_get(c["base"], "/photo/:/transcode?width=150&height=225&minSize=1&upscale=1&url=" + urllib.parse.quote(th or ""), raw=True) if th else b""
                _plex_thumbs[rk] = "data:image/jpeg;base64," + base64.b64encode(b).decode() if b and len(b) < 40000 else ""
            except Exception: _plex_thumbs[rk] = ""
        out.append({"id": "plex:" + rk, "app": "plex", "key": rk, "title": title[:60], "sub": sub[:60],
                    "pct": round(100 * off / dur) if dur else 0, "offset": int(off), "img": _plex_thumbs[rk]})
    return out

def _plex_playing(c, rk):
    """The server says item rk plays now (its sessions)."""
    try:
        ss = (json.loads(_plex_get(c["base"], "/status/sessions")).get("MediaContainer") or {}).get("Metadata") or []
        return any(str(x.get("ratingKey")) == str(rk) for x in ss)
    except Exception: return False

def _tv_texts():
    """The words on the TV's screen now (from `tv ui`), to log where a step stopped."""
    x = tv("ui", t=30)
    return " | ".join(dict.fromkeys(t for t in re.findall(r'(?:text|content-desc)="([^"]{2,80})"', x) if t.strip()))

def _plex_player(tv_ip):
    """The TV's Plex app as a player: its id from the companion port (it answers while the app runs)."""
    try:
        x = urllib.request.urlopen(f"http://{tv_ip}:32500/resources", timeout=4).read().decode("utf-8", "replace")
        m = re.search(r'machineIdentifier="([^"]+)"', x); return m.group(1) if m else ""
    except Exception: return ""

def plex_resume(rk, offset=0):
    """Turn the TV on, open Plex there and go on with item rk from where he stopped. The answer says what really happened."""
    c = _plex_conf()
    if not c: return "مش لاقي سيرفر Plex على الـ NAS"
    pkg = tv_apps().get("plex") or "com.plexapp.android"
    woke = False
    if not tv("status").startswith("on"):
        r = tv("on", t=100); woke = True
        if "TV is on" not in r: return "التلفزيون مش بيفتح"
        tv("key", "KEYCODE_WAKEUP"); time.sleep(6)
    tv_ip = open("/data/tv_ip").read().strip()
    if tv("focus").split("/")[0] != pkg: tv("app", pkg)
    pid = ""
    for _ in range(5):   # the app starts its player side a few seconds after it opens
        pid = _plex_player(tv_ip)
        if pid: break
        time.sleep(2)
    how = ""
    if pid:
        try:
            uri = urllib.parse.quote(f"server://{c['mid']}/com.plexapp.plugins.library/library/metadata/{rk}", safe="")
            pq = json.loads(_plex_get(c["base"], f"/playQueues?type=video&uri={uri}&continuous=1&own=1", method="POST"))
            qid = (pq.get("MediaContainer") or {}).get("playQueueID")
            host = re.sub(r"^https?://|:\d+$", "", c["base"]); host = host if host != "127.0.0.1" else re.sub(r"^https?://|:\d+$", "", _clips_url())
            q = urllib.parse.urlencode({"key": f"/library/metadata/{rk}", "offset": int(offset), "machineIdentifier": c["mid"], "address": host,
                                        "port": 32400, "protocol": "http", "token": c["token"], "commandID": 1,
                                        **({"containerKey": f"/playQueues/{qid}?own=1&window=200"} if qid else {})})
            req = urllib.request.Request(f"http://{tv_ip}:32500/player/playback/playMedia?{q}",
                                         headers={"X-Plex-Client-Identifier": "claude-call-nas", "X-Plex-Target-Client-Identifier": pid, "X-Plex-Device-Name": "Claude Call"})
            urllib.request.urlopen(req, timeout=10).read(); how = "remote"
        except Exception as e: diag("plex resume by remote: " + _mask(str(e))[:150])
    playing = lambda: _plex_playing(c, rk)
    ok = False
    if how:
        for _ in range(8):
            time.sleep(2)
            if playing(): ok = True; break
    if not ok:   # Dec 15 22:43: the TV's Plex app didn't answer as a player (port 32500): its own link to the item, then play
        enc = urllib.parse.quote(f"/library/metadata/{rk}", safe="")
        for link in (f"plex://server://{c['mid']}/com.plexapp.plugins.library/library/metadata/{rk}",
                     f"https://app.plex.tv/desktop/#!/server/{c['mid']}/details?key={enc}"):
            r = tv("openuri", link, pkg, t=40).replace("\n", " | ")
            time.sleep(5); front = tv("focus")
            cam_log(f"plex resume {rk}: link {link.split(':')[0]} -> {_mask(r)[:120] or 'no answer'}; in front: {front[:80]}")
            if not front.startswith(pkg): continue
            how = "link"
            for k in ("KEYCODE_MEDIA_PLAY", "KEYCODE_DPAD_CENTER", "KEYCODE_DPAD_CENTER"):   # its page: play (a «resume?» question: the first answer)
                tv("key", k); time.sleep(5)
                if playing(): ok = True; break
            if ok: break
            cam_log(f"plex resume {rk}: on its page, not playing; the screen says: {_tv_texts()[:300]}")
            break
    cam_log(f"plex resume {rk}: {'playing' if ok else 'not seen playing'} (by {how or 'nothing'}{', player ' + pid[:6] if pid else ', no player answered on 32500'}{', TV woken first' if woke else ''})")
    if ok: return "✓ كمّل على التلفزيون من مكان ما وقفت"
    return "فتحت صفحته في Plex على التلفزيون بس ما اشتغلش، دوس تشغيل" if how == "link" else "Plex على التلفزيون ماقبلش الحلقة، بصلّحها"

def _tv_vol_parse(out):
    """{v, max} from the TV's own line («volume is 12 in range [0..100]»); None = it didn't say."""
    m = re.search(r"volume is (\d+)", out or "")
    if not m: return None
    top = re.search(r"\.\.\s*(\d+)\s*\]", out)
    return {"v": int(m.group(1)), "max": int(top.group(1)) if top else 100}

def _tv_vol_read():
    """The TV's volume now and its top, from `tv vol`; None = no answer."""
    return _tv_vol_parse(tv("vol"))

_tv_vol_said = {"at": 0, "want": None, "n": 0}
_tv_vol_lock = threading.Lock(); _tv_vol_count = threading.Lock()

def tv_vol_set(n):
    """Set the TV's volume and say what it really is after (he said Dec 15 the bar only showed the number): `tv vol N`
    sets it, and presses the remote's volume keys when the TV didn't take the set. A set that didn't land, or landed by
    the keys, goes to the cameras log (so it can be read from outside); a plain one at most every 10 min."""
    # one at a time, and only the newest: his drags and taps come a second apart, and two sets pressing keys together
    # overshot (Dec 15 21:16: asked 18, now 26). A set that waited behind another is skipped when a newer one came.
    with _tv_vol_count: _tv_vol_said["n"] += 1; me = _tv_vol_said["n"]
    with _tv_vol_lock:
        if me != _tv_vol_said["n"]: return "skip"   # a newer one is on its way: its answer is the one he sees
        out = tv("vol", str(int(n)), t=40)
    v = _tv_vol_parse(out)
    keys = re.search(r"set \d+ not taken.*", out or "")
    line = f"tv volume: asked {int(n)}, now {v['v'] if v else '? (' + (out or 'no answer')[-60:].strip() + ')'}" + (f" ({keys.group(0)[:120]})" if keys else "")
    if keys or not v or v["v"] != int(n) or time.time() - _tv_vol_said["at"] > 600:
        _tv_vol_said["at"] = time.time(); cam_log(line)
    else: diag(line)
    return v

def devices(msg, out=None):
    rid = msg["id"]; res = ""
    st = out or (lambda p: ntfy.publish("st", p))   # out: the tablet's POST /farida/devices takes the answer itself
    try:
        req = json.loads(msg["command"]); op = req.get("op")
        if req.get("set") == "farida_conf":   # the phone's settings for فريدة on the tablet (its Gemini key): the home Wi-Fi only
            if not msg.get("_lan") or msg.get("_farida"):
                diag("farida conf refused: not on the Wi-Fi")
                st({"id": rid, "kind": "devices", "error": "إعدادات فريدة بتتبعت للـ NAS على واي فاي البيت بس"}); return
            v, changed = _farida_conf_set(req.get("conf"))
            st({"id": rid, "kind": "devices", "result": "✓ إعدادات فريدة وصلت للـ NAS" if changed else "✓ إعدادات فريدة زي ما هي على الـ NAS",
                "farida_conf": {"v": v, "key": bool(_farida_conf()["key"])}, "state": devices_state()}); return
        if op in ("farida_kids", "farida_kid_pics", "farida_kid_play"):   # 24.11: children's films in Plex (her tools, his phone too)
            try:
                if op == "farida_kids": st({"id": rid, "kind": "devices", "farida_kids": farida_kids(str(req.get("q") or "")[:60], req.get("n") or 8, bool(req.get("random")))}); return
                if op == "farida_kid_pics": st({"id": rid, "kind": "devices", "farida_kid_pics": farida_kid_pics(req.get("key"))}); return
                r = farida_kid_play(req.get("key")); st({"id": rid, "kind": "devices", "result": r, "ok": r.startswith("✓")}); return
            except ValueError as e: st({"id": rid, "kind": "devices", "error": str(e)}); return
        if op in ("farida_pics", "farida_pic_del", "farida_pic_move"):   # 24.10: a person's look pictures on his phone (the home Wi-Fi only)
            if not msg.get("_lan") or msg.get("_farida"):
                diag(f"{op} refused: not on the Wi-Fi")
                st({"id": rid, "kind": "devices", "error": "صور فريدة بتتفتح على واي فاي البيت بس"}); return
            try:
                if op == "farida_pics": st({"id": rid, "kind": "devices", "farida_pics": _farida_pics(req.get("id"))}); return
                if op == "farida_pic_move":   # 24.17: {id, k, to}
                    st({"id": rid, "kind": "devices", "farida_pics": _farida_pic_move(req.get("id"), req.get("k"), req.get("to")), "result": "✓ الصورة اتنقلت، وفريدة هتعرفه صح"}); return
                st({"id": rid, "kind": "devices", "farida_pics": _farida_pic_del(req.get("id"), req.get("k")), "result": "✓ فريدة شالت الصورة دي"}); return
            except ValueError as e: st({"id": rid, "kind": "devices", "error": str(e)}); return
        if op == "farida_name":   # Dec 22 «علّمها اسمها»: her name's takes and model (home Wi-Fi / Tailscale; never ntfy: sound)
            if not msg.get("_lan") or msg.get("_farida"):
                diag("farida_name refused: not on the Wi-Fi / Tailscale")
                st({"id": rid, "kind": "devices", "error": "تسجيل اسمها من واي فاي البيت أو Tailscale بس"}); return
            try:
                out = farida_name.phone_op(req)
                out["farida_name"]["shadow"] = _namem_view(_farida_hbt["tk"].get("nmd"))["shadow"]   # what the tablet's shadow saw
                out["farida_name"]["on"] = bool(_farida_tune().get("namem"))                          # his switch
                st({"id": rid, "kind": "devices", **out}); return
            except ValueError as e: st({"id": rid, "kind": "devices", "error": str(e)}); return
        if str(op or "").startswith("farida_board"):   # Dec 24: the stars board: his phone only (home Wi-Fi / Tailscale: her name and the reasons never go through ntfy); never the tablet itself
            if msg.get("_farida"):
                diag(f"{op} refused: the tablet can't change the board")
                st({"id": rid, "kind": "devices", "error": "اللوحة بتتغير من الموبايل بس"}); return
            if not msg.get("_lan") or msg.get("_door") == "out":   # her name and the reasons never go through ntfy
                st({"id": rid, "kind": "devices", "error": "اللوحة من واي فاي البيت أو Tailscale بس"}); return
            try: st({"id": rid, "kind": "devices", **farida_board.phone(req)}); return
            except ValueError as e: st({"id": rid, "kind": "devices", "error": str(e)}); return
        if op in ("farida_meets", "farida_meet", "farida_meet_del"):   # build 85: his meetings (what was said: the home Wi-Fi / Tailscale only, never the outside door; ntfy.py never sends it on)
            if not msg.get("_lan") or msg.get("_door") == "out" or msg.get("_farida"):
                diag(f"{op} refused: not on the Wi-Fi")
                st({"id": rid, "kind": "devices", "error": "الاجتماعات بتتفتح على واي فاي البيت بس"}); return
            try:
                ans = farida_meet.phone(req)
                if op == "farida_meet_del": ntfy.forget(str(req.get("mid")))
                st({"id": rid, "kind": "devices", **ans}); return
            except ValueError as e: st({"id": rid, "kind": "devices", "error": str(e)}); return
        if op in ("farida_insights", "farida_tune", "farida_act"):   # 24.7: his phone's controls and insights on her (the home Wi-Fi only)
            if not msg.get("_lan") or msg.get("_farida"):
                diag(f"{op} refused: not on the Wi-Fi")
                st({"id": rid, "kind": "devices", "error": "التحكم في فريدة من واي فاي البيت بس"}); return
            try:
                if op == "farida_act":
                    a = farida_act(req.get("cmd"), req.get("arg"))
                    st({"id": rid, "kind": "devices", "farida_act": a, "result": "✓ اتبعت لفريدة"}); return
                res = ""
                if op == "farida_tune":
                    _t, changed = _farida_tune_set(req.get("tune"))
                    res = "✓ فريدة هتاخد الإعدادات في خلال دقيقة" if changed else "✓ الإعدادات زي ما هي"
                st({"id": rid, "kind": "devices", "farida_insights": farida_insights(), **({"result": res} if res else {})}); return
            except ValueError as e: st({"id": rid, "kind": "devices", "error": str(e)}); return
        if op in ("farida_facts", "farida_fact_del", "farida_mind", "farida_mind_del"):   # build 20: what she remembers (the home Wi-Fi only)
            if not msg.get("_lan") or msg.get("_farida"):
                diag(f"{op} refused: not on the Wi-Fi")
                st({"id": rid, "kind": "devices", "error": "ذاكرة فريدة بتتفتح على واي فاي البيت بس"}); return
            try:
                if op in ("farida_fact_del", "farida_mind_del"):
                    pid = req.get("id") if op == "farida_fact_del" else ("self" if req.get("what") == "self" else "house")
                    n = _mind_fact_del(pid, req.get("fact"), req.get("kind") or "facts")
                    res = "✓ فريدة نسيت دي" if n else "✓ مكانتش فاكراها خلاص"
                else: res = ""
                if op in ("farida_facts", "farida_fact_del"):
                    st({"id": rid, "kind": "devices", "farida_facts": _mind_facts_of(req.get("id")), **({"result": res} if res else {})}); return
                st({"id": rid, "kind": "devices", "farida_mind": _mind_phone_view(), **({"result": res} if res else {})}); return
            except ValueError as e: st({"id": rid, "kind": "devices", "error": str(e)}); return
        if op in ("album_faces", "album_name", "album_hide", "album_on"):   # Dec 22: faces from his album (names: the Wi-Fi only)
            if not msg.get("_lan") or msg.get("_farida"):
                diag(f"{op} refused: not on the Wi-Fi")
                st({"id": rid, "kind": "devices", "error": "وشوش الألبوم بتتفتح على واي فاي البيت بس"}); return
            try: v, res = album_op(op, req)
            except ValueError as e: st({"id": rid, "kind": "devices", "error": str(e)}); return
            st({"id": rid, "kind": "devices", "album": v, **({"result": res} if res else {})}); return
        if op in ("farida_people", "farida_forget", "farida_person", "farida_learn"):   # the people فريدة knows (phase 2): their names, so the home Wi-Fi only
            if not msg.get("_lan") or msg.get("_farida"):
                diag(f"{op} refused: not on the Wi-Fi")
                st({"id": rid, "kind": "devices", "error": "قايمة الناس اللي فريدة تعرفهم بتتفتح على واي فاي البيت بس"}); return
            res = ""
            if op == "farida_forget":
                try: res = "✓ فريدة هتنساه" if _farida_forget(req.get("id")) else "✓ مش في القايمة خلاص"
                except ValueError as e: st({"id": rid, "kind": "devices", "error": str(e)}); return
            if op == "farida_learn":   # 24.15: «اتعرفي على وشه» (someone she knows: id; someone new: name, who, how, role)
                try: res = ("✓ اتضاف، و" if not req.get("id") else "✓ ") + "فريدة مستنية " + _farida_learn(req.get("id"), req.get("name"), req.get("who"), req.get("how"), req.get("role")) + " يقف قدامها (٣ دقايق)"
                except ValueError as e: st({"id": rid, "kind": "devices", "error": str(e)}); return
            if op == "farida_person":
                try: _farida_person_set(req.get("id"), req.get("who"), req.get("how"), req.get("role"), req.get("name")); res = "✓ فريدة هتعرف ده عنه"
                except ValueError as e: st({"id": rid, "kind": "devices", "error": str(e)}); return
            st({"id": rid, "kind": "devices", "farida_people": _farida_people_view(), **({"result": res} if res else {})}); return
        if op == "desk_peek":   # the app's desk view polls this while the desk moves: just its height, fast
            r = subprocess.run(["python3", "/app/desk.py", "json"], capture_output=True, text=True, timeout=30)
            try: dk = json.loads(r.stdout.strip().splitlines()[-1]); _deskst.update(v=dk, t=time.time())
            except (ValueError, IndexError): dk = None
            st({"id": rid, "kind": "devices", "desk": dk, **({} if dk else {"error": (r.stderr or "المكتب مارَدّش").strip()[-150:]})}); return
        if op == "tv_recent":   # «كمّل اللي كنت بتتفرج عليه» in the TV's menu (Dec 15): his Plex Continue Watching
            try: items = plex_recent()
            except Exception as e: items = []; diag(f"plex recent: {_mask(str(e))[:150]}")
            st({"id": rid, "kind": "devices", "recent": items}); return
        if op == "tv_vol":   # the TV menu's volume bar (he asked Dec 13): set it if asked, then what the TV says it is now
            lv = req.get("set")
            if isinstance(lv, (int, float)) and not isinstance(lv, bool) and 0 <= lv <= 100:
                v = tv_vol_set(lv)
                if v == "skip": st({"id": rid, "kind": "devices", "tvvol": None}); return   # a newer set answers
                st({"id": rid, "kind": "devices", "tvvol": v, **({} if v else {"error": "التلفزيون مارَدّش على الصوت"})}); return
            v = _tv_vol_read()
            st({"id": rid, "kind": "devices", "tvvol": v, **({} if v else {"error": "التلفزيون مارَدّش على الصوت"})}); return
        if op == "check":   # the settings' gold bar asks this while «فحص شامل» runs
            st({"id": rid, "kind": "devices", "check": check_view()}); return
        if op == "tvq":   # the clips page asks this while events he picked play: now / waiting / done
            st({"id": rid, "kind": "devices", "tvq": tvq_view()}); return
        if op == "events":   # «سجل البيت»
            st({"id": rid, "kind": "devices", "events": _house_events(int(req.get("days") or 7))}); return
        if op == "blocks":   # «الحاجات الممنوعة»
            st({"id": rid, "kind": "devices", "blocks": blocks_view()}); return
        if op == "devinfo":   # the rename sheet: name + the sheet's columns (Dec 18)
            st({"id": rid, "kind": "devices", "devinfo": dev_info(req.get("mac"))}); return
        if op == "devinfos":   # every device's sheet columns at once, kept on the phone (he said Dec 18: «اعمل cach لبيانات الشيت»)
            st({"id": rid, "kind": "devices", "devinfos": dev_infos()}); return
        if op == "net":   # «الأجهزة على الشبكة»
            st({"id": rid, "kind": "devices", "net": _net_view()}); return
        if op == "usage":   # «استهلاك النت» refreshes itself while it is open
            st({"id": rid, "kind": "devices", "usage": _usage_view(req.get("day"))}); return
        if op == "cam_code":   # a camera's verification code, typed in the app and sent only over the home Wi-Fi / Tailscale
            n, code = str(req.get("cam") or ""), str(req.get("code") or "").strip()
            if not re.fullmatch(r"Cam\w{1,8}", n) or not re.fullmatch(r"[A-Za-z0-9]{4,32}", code): raise ValueError("الكود مش مظبوط (حروف وأرقام بس)")
            if not msg.get("_lan"): raise ValueError("الكود بيتبعت على واي فاي البيت بس")
            _cam_code_save(n, code)
            st({"id": rid, "kind": "devices", "result": f"✓ كود {n} اتحفظ على الـ NAS", "state": devices_state()}); return
        if op == "set":
            if req.get("app_diag"): diag("app: " + str(req["app_diag"])[:400])   # e.g. why the phone's translation fails (Dec 17)
            if req.get("lang") in ("ar", "en"):   # the app's language (Dec 16): what the NAS writes to him follows it
                owner_lang(req["lang"]); house_event("app", "لغة التطبيق بقت " + ("الإنجليزي" if req["lang"] == "en" else "العربي"))
            c = _tags_load()
            if "speaker" in req: c["speaker"] = bool(req["speaker"])
            for t in req.get("tags") or []:
                n = t.get("name")
                if not n: continue
                if "off" in t: c.setdefault("off", {})[n] = [str(x) for x in t["off"]]
                if "say_as" in t:
                    sa = c.setdefault("say_as", {})
                    if (t["say_as"] or "").strip() and t["say_as"].strip() != n: sa[n] = t["say_as"].strip()
                    else: sa.pop(n, None)
            _tags_save(c)
            if isinstance(req.get("line"), dict):   # one internet line: its plan, what is left now, renewal day, name
                ln = req["line"]; cfg = _set_line(str(ln.get("unit", "0")), ln)
                house_event("net", f"{_line_name(str(ln.get('unit', '0')))}: " + (f"فاضل فيه {ln['left']} جيجا" if ln.get("left") is not None else f"باقة {round(cfg.get('gb') or 0)} جيجا"))
            if "topup" in req:   # «شحنت باقة إضافية»: GB till the next 15th, counted from what the house used by now (0 = remove)
                q = _set_topup(max(0.0, float(req["topup"] or 0)))
                house_event("net", f"اتشحن {round(q['topup']['gb'])} جيجا لحد يوم ١٥" if q.get("topup") else "الشحنة الإضافية اتشالت")
            if "quota" in req:   # «باقة الشهر» in GB (0 = open line, no plan)
                q = _quota(); q["gb"] = max(0.0, float(req["quota"] or 0)); _quota_save(q)
                house_event("net", f"باقة النت اتظبطت على {round(q['gb'])} جيجا في الشهر" if q["gb"] else "باقة النت اتشالت (مفتوح)")
            if req.get("cams"):   # a camera's name («البوابة») and its on / off switch; only what the request carries changes
                with open(CAM_FILE, encoding="utf-8") as f: cj = json.load(f)
                want = {x.get("name"): x for x in req["cams"]}
                turned_off, turned_on = [], []
                for cm in cj.get("cameras") or []:
                    x = want.get(cm.get("name"))
                    if not x: continue
                    if "label" in x:
                        label = (x.get("label") or "").strip()[:40]
                        if label: cm["label"] = label
                        else: cm.pop("label", None)
                    if "off" in x and bool(x["off"]) != bool(cm.get("off")):
                        if x["off"]: cm["off"] = True; turned_off.append(cm["name"])
                        else: cm.pop("off", None); turned_on.append(cm["name"])
                with open(CAM_FILE + ".tmp", "w", encoding="utf-8") as f: json.dump(cj, f, ensure_ascii=False, indent=1)
                os.replace(CAM_FILE + ".tmp", CAM_FILE)   # readers never see it half-written
                cams_off_apply(turned_off, turned_on)
            if "order" in req: ui_order_set(req["order"])   # he arranged a page of the app (a long press, Dec 15)
            if "sleep" in req:   # his airplane-mode sleep hours: the night of «وانت نايم»
                sl = req["sleep"] or {}
                if re.fullmatch(r"\d\d?:\d\d", str(sl.get("from", ""))) and re.fullmatch(r"\d\d?:\d\d", str(sl.get("to", ""))):
                    with open(SLEEP_FILE, "w") as f: json.dump({"from": sl["from"], "to": sl["to"]}, f)
                elif os.path.exists(SLEEP_FILE): os.remove(SLEEP_FILE)
            if "cams_tv" in req:
                if req["cams_tv"]:
                    open(FACE_ON_FILE, "w").close()
                    if os.path.exists(FACE_OFF_BY_HIM): os.remove(FACE_OFF_BY_HIM)
                else:
                    open(FACE_OFF_BY_HIM, "w").write(time.strftime("%Y-%m-%d %H:%M"))
                    if os.path.exists(FACE_ON_FILE): os.remove(FACE_ON_FILE)
                diag(f"clips on TV turned {'on' if req['cams_tv'] else 'off'} from the app")
                house_event("tv", "كليبات الحركة على التلفزيون " + ("اشتغلت" if req["cams_tv"] else "اتقفلت") + " من الأبلكيشن")
            res = "اتحفظ"
        elif op == "act":
            what = req.get("what")
            if what == "live_toggle":   # one tap: on when off, off when on (he said Dec 15: no menu on the live button)
                what = "live_off" if bool((live["p"] and live["p"].poll() is None) or _live_pid() or live.get("app")) else "live_on"
            if what in ("tv_on", "tv_off", "live_on", "live_off", "tv_app", "tv_resume"): clips_his_tv(what)
            if what == "tv_on": res = tv("on", t=100).strip()[-80:]
            elif what == "tv_off": res = tv("off").strip()[-80:]
            elif what == "tv_resume":
                if (live["p"] and live["p"].poll() is None) or live.get("app") or _live_pid():
                    _tvo_drop(); live_stop("he went on with a film", restore=False)
                it = str(req.get("item") or "")
                res = plex_resume(it.split(":", 1)[1], int(req.get("offset") or 0)) if it.startswith("plex:") else "ده مش من Plex"
            elif what == "tv_app":
                if (live["p"] and live["p"].poll() is None) or live.get("app") or _live_pid():   # the cameras were on it: the TV is his now, nothing «goes back»
                    _tvo_drop(); live_stop("he opened an app on the TV", restore=False)
                res = tv_app_open(str(req.get("app") or ""))
            elif what == "nas_update": res = nas_update()
            elif what == "camset": c = cam_set(str(req.get("key") or ""), req.get("value")); res = "اتحفظ"
            elif what == "camdnd":   # «hold» = what it holds back (sound / all); «what» is this act's own name
                ch = {k: req[k] for k in ("manual", "sched", "from", "to") if k in req}
                if req.get("hold") in ("sound", "all"): ch["what"] = req["hold"]
                cam_dnd(ch); res = "اتحفظ"   # «الكاميرات» → التحكم
            elif what == "live_on": res = live_start()
            elif what == "live_off": live_stop("the owner"); res = "البث اتقفل"
            elif what == "desk":   # the office desk, straight from a call (no Claude in between: he waits on the line)
                args = [str(x) for x in (req.get("args") or [])][:2]; h0, t0 = None, "?"
                if not args or args[0] not in ("status", "stop", "ping", "mode", "go", "unfreeze"): res = "أمر المكتب مش مفهوم"
                else:
                    h0 = (_deskst.get("v") or {}).get("h"); t0 = time.time()
                    # line by line: «@posted» = the desk got the command now (the app starts drawing the move from that
                    # moment, with the speed and start delay the desk really had on its last moves); «@learned» = this move's numbers
                    pr = subprocess.Popen(["python3", "/app/desk.py", *args], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
                    killer = threading.Timer(110, pr.kill); killer.start()
                    out = []
                    for ln in pr.stdout:
                        if ln.startswith("@posted"):
                            try: mo = json.loads(ln.split(" ", 2)[2])
                            except (ValueError, IndexError): mo = {}
                            st({"id": rid + "-go", "kind": "devices", "go": {"motion": mo}})
                        elif ln.startswith("@learned"): diag("desk " + ln.strip()[1:])
                        else: out.append(ln)
                    pr.wait(); killer.cancel()
                    t0 = round(time.time() - t0, 1)
                    res = "".join(out).strip()[-400:] or "المكتب مارجّعش رد"
                if args and args[0] == "go" and len(args) > 1:
                    house_event("desk", "المكتب راح لـ" + {"WORKING": "الشغل", "ARRIVING": "الوصول", "AWAY": "المشي"}.get(args[1], args[1] + " سم"))
                print("devices: desk", args, res[:80], flush=True); diag(f"desk {args} from {h0} took {t0} s: {res[:200]}")
                if req.get("state"): _deskst["t"] = 0; st({"id": rid, "kind": "devices", "result": res, "state": devices_state()}); return
                st({"id": rid, "kind": "devices", "result": res}); return
            elif what == "live_phone": res = live_start(on_tv=False)
            elif what == "clip_tv":   # an event on the TV (the one he picked, else the last), the same way a new one plays (film paused and resumed after)
                want = os.path.basename(str(req.get("name") or ""))
                lc = next(({"name": c["name"], "t": time.strftime("%d/%m %H:%M", time.localtime(c["t"]))} for c in _clips_list(200) if c["name"] == want), None) if want else _last_clip()
                if not lc: res = "الكليب ده مش موجود" if want else "لسه مفيش كليبات"
                else:
                    busy = clip_busy.locked()
                    threading.Thread(target=clip_round, kwargs={"replay": lc["name"]}, daemon=True).start()
                    res = f"حدث {lc['t']} في الدور: هيشتغل بعد اللي شغال دلوقتي" if busy else f"بشغّل حدث {lc['t']} على التلفزيون"
            elif what == "clip_skip": res = clip_skip(os.path.basename(str(req.get("name") or "")))
            elif what == "dismiss": res = problem_dismiss(str(req.get("key") or ""))
            elif what == "host":   # the router / PC menu, no Claude (Dec 16, on-prem)
                res = host_do(str(req.get("host") or ""), str(req.get("do") or "")) or "مش هنا"
            elif what == "fix":   # a tap on a problem in «المشاكل»: try every way to fix it (a call with the result)
                k = str(req.get("key") or "")
                if k not in _prob_load(): res = "المشكلة دي اتحلت خلاص"
                elif _prob_load()[k].get("fixing"): res = "بيتصلّح دلوقتي، هيكلمك بالنتيجة"
                else: threading.Thread(target=fix_problem, args=(k,), daemon=True).start(); res = "بدأت أصلّحها، هكلمك بالنتيجة"
            elif what == "pause": res = pause_device(req.get("mac"), req.get("minutes") or 0, str(req.get("name") or "")[:40])
            elif what == "block": res = block_name(str(req.get("mac") or ""), str(req.get("name") or "")[:40], str(req.get("label") or "")[:80], scope=str(req.get("scope") or "device"))
            elif what == "unblock": res = unblock(str(req.get("id") or ""))
            elif what == "resume": res = resume_device(req.get("mac"), str(req.get("name") or "")[:40])
            elif what == "rename": res = rename_device(req.get("mac"), req.get("name"), by="app")   # a long press on a device (Dec 17)
            elif what == "devfields": res = set_dev_fields(req.get("mac"), req.get("f") or {}, by="app")   # the sheet's other columns (Dec 18)
            elif what == "sched": res = schedule_device(req.get("mac"), str(req.get("start") or ""), str(req.get("end") or ""), str(req.get("name") or "")[:40])
            elif what == "yas_stop": _yas_req("stop"); res = "ياسمينا سكتت"
            elif what == "yas_cmd": res = yas_command(str(req.get("text") or "وقفي")[:100])
            elif what == "yas_vol":
                lv = max(0.0, min(1.0, float(req.get("level"))))
                _yas_req("volume", round(lv, 2)); res = f"صوت ياسمينا {round(lv * 100)}%"
            elif what == "tv_pause": tv("key", "KEYCODE_MEDIA_PLAY_PAUSE"); res = "✓"
            elif what in ("tv_vol_up", "tv_vol_down"): tv("vol", what[7:], "2"); res = "صوت التلفزيون: " + (re.findall(r"\d+", tv("vol")) or ["؟"])[0]
            elif what == "say_test": res = "ياسمينا: " + yasmina_say(req.get("text") or "ده اختبار من Claude Call")
            elif what == "tag_test":
                n = req.get("name") or ""
                tag_last.clear(); res = "ياسمينا: " + yasmina_say(tag_phrase(f"Detected movement by {n}") or n)
            elif what == "lgtv":   # the «LG TV» tile (Dec 18): each button sends a verb, routed through lgtv_cmd
                v = str(req.get("v") or "state"); arg = str(req.get("arg") or "")
                if v in ("vol_up", "vol_down"):   # relative volume: read what it's on now over DLNA, then nudge it
                    try: cur = int((json.loads(lgtv_state()) or {}).get("volume") or 0)
                    except (ValueError, TypeError): cur = 0
                    res = lgtv_volume(cur + (4 if v == "vol_up" else -4))
                else:
                    res = lgtv_cmd((v + " " + arg).strip())
        print("devices:", op, res[:80], flush=True)
        if op == "act": diag(f"devices act {req.get('what')}: {res[:200]}")
        st({"id": rid, "kind": "devices", "result": res, "state": devices_state()})
    except Exception as e:
        print("devices:", e, flush=True)
        st({"id": rid, "kind": "devices", "error": str(e)[:200]})

_check = {"busy": False, "step": 0, "of": 10, "label": "", "t0": 0.0, "claude_t0": 0.0, "last_claude": 300.0, "done_at": 0.0, "ok": None}
CHECK_STEPS = ("الـ NAS", "الراوتر", "الأجهزة", "التلفزيون", "ياسمينا", "المكتب", "الكود", "المكالمات", "اللوجات")

def check_view():
    """How far «فحص شامل» is, for the gold bar in the settings (he asked Dec 13): the facts are 9 steps (to 50 %), then
    Claude digs and fixes (to 97 %, timed by how long the last one took). Kept in memory only."""
    c = _check
    if not c["busy"]: return {"busy": False, "done_at": int(c["done_at"]), "ok": c["ok"]}
    if c["claude_t0"]:
        pct = 50 + min(47, int(47 * (time.time() - c["claude_t0"]) / max(60.0, c["last_claude"])))
        label = "Claude بيراجع ويصلّح"
    else:
        pct = int(50 * c["step"] / len(CHECK_STEPS)); label = "بيفحص " + c["label"]
    return {"busy": True, "pct": pct, "label": label, "since": int(c["t0"])}

def _check_step(i):
    _check.update(step=i, label=CHECK_STEPS[min(i, len(CHECK_STEPS) - 1)])

def _sh(argv, t=60):
    try:
        p = subprocess.run(argv, capture_output=True, text=True, timeout=t)
        return (p.stdout + p.stderr).strip()[-2500:]
    except Exception as e: return f"FAIL {e}"[:300]

def full_check(msg):
    """«فحص شامل» in the app's settings (Dec 11, he asked: every thing, every device and the code, deep and exact).
    Gathers the facts first (NAS, containers, router, devices, TV, cameras, calls, the agent's own code), then a Claude
    job digs into anything off, fixes what it safely can, checks each fix, and calls him with the result."""
    rid = msg.get("id", "")
    if _check["busy"]:
        ntfy.publish("st", {"id": rid, "kind": "check", "result": "الفحص الشامل شغال بالفعل، هيكلمك أول ما يخلص"}); return
    _check.update(busy=True, step=0, label=CHECK_STEPS[0], t0=time.time(), claude_t0=0.0, ok=None)
    try:
        ntfy.publish("st", {"id": rid, "kind": "check", "result": "بدأ الفحص الشامل"})
        f = {"at": time.strftime("%F %T"), "agent": RUNNING[:7]}
        f["nas"] = _sh(["ssh", "nas", "uptime; free -m | head -2; df -h /volume1 | tail -1; "
                        "docker ps -a --format '{{.Names}} {{.Status}}' | grep -v ' Up '; echo up: $(docker ps -q | wc -l); "
                        "docker ps --format '{{.Names}} {{.Status}}' | grep -i -E 'unhealthy|restarting'"], 90)
        try:   # Dec 15: Plex's container was up but its page didn't answer, and the check said nothing (it only read containers)
            ps = json.loads(urllib.request.urlopen(f"{DASH}/api/status", timeout=20).read().decode()).get("results") or {}
            f["services_not_ok"] = {k: {x: r.get(x) for x in ("level", "text", "container")} for k, r in ps.items() if r and r.get("level") not in ("ok", "off", None)}
        except Exception as e: f["services_not_ok"] = f"FAIL {e}"[:200]
        _check_step(1)
        f["router"] = _sh(["ssh", "router", "uptime; date; cru l; echo acct: $(iptables -nL CCACCT | tail -n +3 | wc -l); "
                           "iptables -nL FORWARD | sed -n 3p; echo vpn: $(nvram get vpn_client1_state); ping -c2 -W3 8.8.8.8 | tail -1; "
                           "echo page: $(grep -c ta_bill /www/TrafficAnalyzer_Statistic.asp); "
                           "sqlite3 /jffs/.sys/TrafficAnalyzer/TrafficAnalyzer.db \"select count(*), datetime(max(timestamp),'unixepoch','localtime') from traffic\"; "
                           "ls -la /jffs/ta_backup.db; grep -E 'ta-keep|BWANA.*remove|kernel: .*(error|fail)' /tmp/syslog.log | tail -6; "
                           "echo wifi: $(wl -i eth1 assoclist | wc -l) $(wl -i eth2 assoclist | wc -l); df -h /jffs | tail -1"], 90)
        _check_step(2)
        try:
            d = devices_state()
            f["devices"] = {k: d.get(k) for k in ("cams", "tv", "yasmina", "desk", "desk_err", "hosts", "speaker", "cams_tv", "last_clip")}
            f["power"] = (d.get("power") or {}).get("cuts", [])[:5]
        except Exception as e: f["devices"] = f"FAIL {e}"
        _check_step(3)
        f["tv"] = tv("status", t=30)
        try: f["tv_alive"] = json.load(open(TV_ALIVE))
        except Exception: f["tv_alive"] = None
        _check_step(4)
        f["yasmina"] = _sh(["sh", "-c", "tail -3 /data/yasmina*.log 2>/dev/null"], 10)
        _check_step(5)
        f["desk"] = _sh(["python3", "/app/desk.py", "status"], 60)
        _check_step(6)
        f["code"] = _sh(["sh", "-c", "cd /app && for x in *.py; do python3 -m py_compile $x || echo BAD $x; done; sh -n tv.sh || echo BAD tv.sh; echo compiled"], 60)
        _check_step(7)
        try:
            calls = open(os.path.join(CALLS_DIR, time.strftime("%Y-%m") + ".jsonl"), encoding="utf-8").read().splitlines()[-30:]
            f["calls"] = [[c.get("title"), c.get("seconds"), call_issues(c)] for c in (json.loads(x) for x in calls) if call_issues(c)][-10:]
        except Exception as e: f["calls"] = f"FAIL {e}"
        _check_step(8)
        f["logs"] = _sh(["sh", "-c", f"tail -40 {CAM_LOG} 2>/dev/null; tail -15 {TV_WAKE_LOG} 2>/dev/null; tail -15 {TV_NET_LOG} 2>/dev/null"], 10)
        facts = json.dumps(f, ensure_ascii=False, default=str)[:14000]
        ntfy.publish("diag", {"probe": "full-check", "facts": facts[:3500]})
        _check.update(step=len(CHECK_STEPS), claude_t0=time.time())
        result, sid = run_claude(
            "صاحب البيت داس «فحص شامل» في التطبيق: عايز فحص دقيق وعميق لكل حاجة في البيت ولكل جهاز وللكود، بجد مش شكليًا. "
            "دي الحقايق اللي اتجمعت دلوقتي (JSON):\n" + facts + "\n\n"
            "المطلوب: 1) راجع كل بند: الـ NAS (الحاويات، المساحة، الحمل)، الراوتر (النت، الـ VPN، الساعة، الـ cru، عدادات CCACCT، "
            "Traffic Analyzer وبيانات الاستهلاك والنسخة الاحتياطي، صفحة Monthly)، الكاميرات (بتسجّل؟ الكليبات بتتعمل؟)، التلفزيون "
            "(على الشبكة؟ keepnet؟ آخر فصل وسببه)، ياسمينا، المكتب، الماك والداينابوك، الكهربا، آخر المكالمات ومشاكلها، "
            "والكود (/app: كل ملف بيتعمل له compile، وشوف اللوجات عن أي exception أو حاجة بتفشل بتكرار). "
            "2) أي حاجة مش طبيعية: ماتكتفيش إنك تقول عليها، صلّحها بنفسك (صاحب البيت طالب repair مش تقرير): انزل لحد السبب "
            "(ssh nas / ssh router / tv.sh / desk.py / اللوجات)، وصلّح: رجّع الحاوية الواقعة، اعمل restart للخدمة، ارجع الإعداد اللي اتغيّر، "
            "اعمل تاني الحاجة اللي اتمسحت بعد قطع النور، صلّح الكود في /app لو فيه غلط. بعد كل تصليح اعمل نفس الفحص تاني واتأكد إنه اتصلح فعلًا؛ "
            "لو ماتصلحش جرّب طريقة تانية (لحد 3 طرق). لو التصليح ممكن يبوّظ حاجة تانية أو محتاج منه هو حاجة، ماتعملهوش وقوله بالظبط. 3) ممنوع: تلمس ollama أو TarekAIBrain أو local-ai (بتوعه وقاصدهم)، تغيّر قناة الـ Wi-Fi، "
            "تلمس كاميرا hasky، تكتب أو تطلب باسوردات، أو تقفل التلفزيون وحد بيتفرج. 4) في الآخر قوله بالمصري، قصير ومرتب: "
            "اللي سليم في سطر، اللي كان بايظ واتصلح، واللي محتاج منه هو حاجة بالظبط. "
            "بعد كده، لكل مشكلة لسه مااتحلتش اكتب سطر لوحده بالشكل ده بالظبط: PROBLEM: <مفتاح قصير بالإنجليزي> | <عنوان قصير بالمصري> | <التفاصيل والسبب>", mode="command")
        _check["last_claude"] = max(60.0, time.time() - _check["claude_t0"])
        found = re.findall(r"^PROBLEM:\s*([^|\n]+)\|([^|\n]+)\|?(.*)$", result, re.M)
        for k in [k for k in _prob_load() if k.startswith("chk:")]:
            if k not in ["chk:" + x[0].strip() for x in found]: problem_ok(k)
        for k, t, dt in found: problem("chk:" + k.strip()[:40], t.strip(), dt.strip())
        result = re.sub(r"^PROBLEM:.*$\n?", "", result, flags=re.M).strip()
        _check["ok"] = not found
        report(result, sid, "الفحص الشامل")
        diag("full check: " + result[:300])
    except Exception as e:
        diag(f"full check failed: {e}")
        _check["ok"] = False
        report(f"الفحص الشامل وقف في النص بسبب خطأ: {str(e)[:150]}. هحاول أصلّحه.", None, "الفحص الشامل")
    finally: _check.update(busy=False, done_at=time.time(), claude_t0=0.0)

def commands():
    for msg in ntfy.stream("cmd"):
        if isinstance(msg, dict): msg.pop("_lan", None)
        on_cmd(msg)

def on_cmd(msg):
    """One signed command from the phone, from ntfy or from the home Wi-Fi (`/cc/in/cmd`, no internet needed)."""
    for _ in (0,):
        if not signing.verify(msg, "command"):
            print("rejected unsigned/stale command", msg.get("id"), flush=True)
            return False
        if msg.get("kind") == "tag":      # a SmartThings tag notice from the phone → the speaker says it
            threading.Thread(target=on_tag, args=(msg["command"],), daemon=True).start()
            continue
        if msg.get("kind") == "devices":  # the app's «الأجهزة» page: show / change tags, cameras, TV, speaker
            threading.Thread(target=devices, args=(msg,), daemon=True).start()
            continue
        if msg.get("kind") == "check":    # «فحص شامل» in the settings: a deep check of everything, a call with the result
            threading.Thread(target=full_check, args=(msg,), daemon=True).start()
            continue
        if msg.get("kind") == "always":   # the phone's settings: show / change what «متسألنيش تاني» covers
            always_settings(msg)
            continue
        threading.Thread(target=handle, args=(msg["command"],), daemon=True).start()
    return True

def followups():
    for msg in ntfy.stream("a"): on_answer(msg)

def on_answer(msg):
    """An answer to one of the house's questions, from ntfy or from the home Wi-Fi (`/cc/in/a`)."""
    for _ in (0,):
        rid = msg.get("id", "")
        if rid.startswith("h-alr-"):
            with lock:
                info = alerts.pop(rid, None)
            if not info or not signing.verify(msg, "answer"):
                continue
            name, container, sid, gone = info
            dec, ans = msg.get("decision"), msg.get("answer", "")
            if gone and dec in ("approve", "approve_always"):
                mute(sid, 3650 * 86400)   # no more calls about it, even before the dashboard is changed
                threading.Thread(target=handle, args=(
                    f"صاحب البيت مسح «{name}» (الحاوية {container}) بنفسه وقال شيله من المراقبة. "
                    f"شيل الخدمة «{sid}» من الخدمات اللي لوحة البيت ({DASH}) والـ watchdog بيراقبوها (في ملف الإعدادات بتاعهم)، "
                    "واتأكد إنها مابقتش تظهر في /api/status. ماترجّعش الحاوية. قوله النتيجة في جملة.",), daemon=True).start()
            elif dec in ("approve", "approve_always", "instructions"):
                threading.Thread(target=handle, args=(
                    f"خدمة «{name}» (الحاوية {container}) واقعة. صاحب البيت قال على التليفون: «{ans}». "
                    "اعمل اللي قاله، أو رجّعها لو قال أيوه، واتأكد إنها رجعت تشتغل، وقوله النتيجة.",), daemon=True).start()
            else:   # «سيبه» / declined: don't call him about this one again today
                mute(sid, 86400)
            continue
        if rid.startswith("h-waste-"):   # «اوقفه» = Claude blocks that name on that device on the router; else leave it today
            with lock: w = waste_alerts.pop(rid, None)
            if w and signing.verify(msg, "answer"):
                mac, name, lab = w; dec = msg.get("decision"); ans = str(msg.get("answer", "")).strip()
                diag(f"waste {name} {lab}: {dec} {ans[:60]}")
                if dec in ("approve", "approve_always") or (dec == "instructions" and ans):
                    block_name(mac, name, lab, ans)
            continue
        if rid.startswith("h-hog-"):   # any answer = he knows: quiet about it for 6 h; a reply that asks for something is done
            with lock: h = hog_alerts.pop(rid, None)
            if h and signing.verify(msg, "answer"):
                mac, name, what = h if isinstance(h, tuple) else (h, h, "")
                dec, ans = msg.get("decision"), str(msg.get("answer", "")).strip()
                hog_quiet[mac] = time.time() + 6 * 3600; diag(f"hog {mac}: he knows ({dec}, {ans[:60]}), quiet 6 h")
                if dec == "instructions" and ans and ans != "__declined__":   # «اوقف أكتر حاجة بتسحب عليه», «شوف بيعمل إيه وقولّي», his own words
                    threading.Thread(target=handle, args=(
                        f"الجهاز «{name}» (MAC {mac}) كان بيسحب نت جامد" + (f" (أكتر حاجة: {what})" if what else "") + ". "
                        f"صاحب البيت رد على المكالمة: «{ans}». اعمل اللي قاله. لو قال اوقف: امنع الحاجة دي بس على الجهاز ده "
                        "(block_name / cc-block)، ماتقطعش النت عن الجهاز كله ولا تمنع الـ MAC بتاعه إلا لو قال كده صريح. "
                        "لو الاسم عام ومينفعش يتمنع لوحده قوله كده. قوله النتيجة في جملة.",), daemon=True).start()
            continue
        if not rid.startswith("h-rep-"):
            continue
        with lock:
            sid = sessions.get(rid)
        if not signing.verify(msg, "answer"):
            print("rejected unsigned follow-up", rid, flush=True)
            continue
        if msg.get("decision") == "instructions" and msg.get("answer", "").strip():
            threading.Thread(target=handle, args=(msg["answer"], sid), daemon=True).start()

# ---- power cuts: when the NAS comes back from one, ring the owner with from/to and a quick all-clear ----
HEARTBEAT = "/data/heartbeat"          # time of the last sign of life, written every 30 s
CLEAN_STOP = "/data/clean_stop"        # written on SIGTERM: a planned shutdown/restart is not a power cut
POWER_LOG = "/data/power.log"

def _ar_time(t):
    lt = time.localtime(t); h = lt.tm_hour % 12 or 12
    part = "الصبح" if lt.tm_hour < 12 else ("الضهر" if lt.tm_hour < 15 else ("العصر" if lt.tm_hour < 18 else "بالليل"))
    day = "" if time.strftime("%Y%m%d", lt) == time.strftime("%Y%m%d") else " (يوم " + time.strftime("%d/%m", lt) + ")"
    return f"{h}:{lt.tm_min:02d} {part}{day}"

def _ar_span(sec):
    def n(k, one, two, few, many):   # Egyptian: دقيقة / دقيقتين / تلت دقايق / عشرين دقيقة
        return one if k == 1 else two if k == 2 else f"{k} {few}" if k <= 10 else f"{k} {many}"
    m = max(1, round(sec / 60))
    if m < 60: return n(m, "دقيقة", "دقيقتين", "دقايق", "دقيقة")
    h, m = divmod(m, 60)
    return n(h, "ساعة", "ساعتين", "ساعات", "ساعة") + (f" و{n(m, 'دقيقة', 'دقيقتين', 'دقايق', 'دقيقة')}" if m else "")

POWER_PENDING = "/data/power_pending.json"   # a cut not told yet: survives Docker restarting the container after boot

def tv_after_power():
    """After a cut the TV is fully off and off the network: wake it (Wake-on-LAN + POWER), then put it back to sleep,
    so it stays on the network for camera clips. Returns what happened."""
    st = tv("status")
    if st.startswith(("on", "asleep")): out = "TV already on the network: " + st
    else:
        r = ""
        for attempt in range(2):
            r = tv("on", t=110)
            if "TV is on" in r: break
            time.sleep(20)
        if "TV is on" in r:
            time.sleep(8); off = tv("off")
            if "still on" in off: time.sleep(3); off = tv("off")
            out = "TV woken and put back to sleep: " + off + " | now: " + tv("status")
        else: out = "TV did not come back: " + (r[-80:] or "no answer")
    cam_log("after the power cut: " + out)
    return out

def power_flow(off_from, back_at, called=False):
    """Call at once with from/to, then a short all-clear after a quick check. Safe to resume after a restart."""
    def save(**k):
        try: json.dump({"from": off_from, "to": back_at, "called": called, **k}, open(POWER_PENDING, "w"))
        except OSError: pass
    save()
    if not called:   # first call right away (the owner wants to know at once), retrying until the internet is back
        msg = (f"النور قطع من {_ar_time(off_from)} لحد {_ar_time(back_at)}، يعني حوالي {_ar_span(back_at - off_from)}. "
               "الـ NAS قام، وبفحص كل حاجة دلوقتي وهكلمك في دقايق بالنتيجة.")
        # one id for every try (Dec 16 the call came twice: right after the cut the internet was still down, each try
        # was kept for the phone on the Wi-Fi with a new id, so the phone rang for each)
        pid = "h-pwr-" + uuid.uuid4().hex[:12]
        for _ in range(60):
            if ntfy.publish("q", {"id": pid, "title": "الكهربا", "question": msg,
                                  "kind": "report", "topic": "report", "options": [], **WHO}): break
            time.sleep(10)
        called = True; save()
    # then the check, once the cameras had their 4 minutes to come back
    up = float(open("/proc/uptime").read().split()[0])
    if up < 240: time.sleep(240 - up)
    tv_after_power()
    result, sid = run_claude(
        f"النور قطع على البيت من {_ar_time(off_from)} لحد {_ar_time(back_at)} والـ NAS قام من {_ar_span(time.time() - back_at)}، "
        "وصاحب البيت عرف المواعيد خلاص. اعمل فحص سريع بالقراية بس: كل الكونتينرات اللي في الداشبورد شغالة، الكاميرات واصلة لـ Surveillance Camera "
        f"({CAM_FILE}؛ الكاميرا اللي عندها off هو قافلها: سيبها ومتقولش عنها)، النت شغال، والتلفزيون والسماعة على الشبكة. لو حاجة واقعة وتتصلح بإعادة تشغيل بسيطة، رجّعها. "
        "ردّك جملة أو اتنين بس، من غير ماتعيد المواعيد: «كله رجع شغال تمام بعد الكهربا»، أو إيه اللي واقع وإيه المطلوب منه بالظبط "
        "لو محتاج تدخّل منه (زي «الكاميرا الفلانية معلّقة، افصلها وارجّعها»). ماتقولش أسماء كونتينرات ولا تفاصيل تقنية إلا اللي محتاج منه حاجة. "
        "التلفزيون بعد قطع الكهربا بيفضل مقفول خالص ومش على الشبكة لحد ما حد يشغّله بالريموت مرة: لو `tv status` قال «not on the network»، "
        "قوله «شغّل التلفزيون بالريموت مرة واقفله، عشان كليبات الكاميرات ترجع تشتغل عليه».",
        mode="command")
    report(result, sid, "الكهربا")
    try: os.remove(POWER_PENDING)
    except OSError: pass

def watch_power():
    try: last = float(open(HEARTBEAT).read().strip())
    except (OSError, ValueError): last = 0
    clean = os.path.exists(CLEAN_STOP)
    try: os.remove(CLEAN_STOP)
    except OSError: pass
    def beat():
        while True:
            try:
                with open(HEARTBEAT, "w") as f: f.write(str(time.time()))
            except OSError: pass
            time.sleep(30)
    # a cut found before Docker restarted us: finish telling the owner
    try: p = json.load(open(POWER_PENDING))
    except (OSError, ValueError): p = None
    if p and time.time() - p["to"] < 6 * 3600:
        threading.Thread(target=beat, daemon=True).start()
        return power_flow(p["from"], p["to"], p.get("called", False))
    threading.Thread(target=beat, daemon=True).start()
    if not last or clean: return
    # the clock may be wrong for a moment after a cold boot: wait until it is past the last heartbeat
    for _ in range(60):
        if time.time() > last: break
        time.sleep(10)
    boot = time.time() - float(open("/proc/uptime").read().split()[0])
    if boot <= last + 60: return            # only the container restarted, the NAS itself stayed up
    with open(POWER_LOG, "a") as f:
        f.write(f"{time.strftime('%Y-%m-%d %H:%M', time.localtime(last))} -> {time.strftime('%Y-%m-%d %H:%M', time.localtime(boot))}\n")
    power_flow(last, boot)

def _power_info():
    """For «الكهربا» in the app: up since when, and the cuts from POWER_LOG (newest first)."""
    cuts = []
    try:
        for ln in open(POWER_LOG, encoding="utf-8").read().splitlines()[-400:]:
            a, _, b = ln.partition(" -> ")
            try:
                t0 = time.mktime(time.strptime(a.strip(), "%Y-%m-%d %H:%M")); t1 = time.mktime(time.strptime(b.strip(), "%Y-%m-%d %H:%M"))
                cuts.append({"from": t0, "to": t1})
            except ValueError: pass
    except OSError: pass
    try: boot = time.time() - float(open("/proc/uptime").read().split()[0])
    except (OSError, ValueError): boot = None
    return {"since": boot, "cuts": [c for c in cuts[::-1] if time.time() - c["to"] < 93 * 86400][:300]}   # 3 months for the app

def _on_term(*_):
    try: open(CLEAN_STOP, "w").write(str(time.time()))
    except OSError: pass
    raise SystemExit(0)

if __name__ == "__main__":
    for v in ("CLAUDE_CALL_CHANNEL", "CLAUDE_CALL_HOME_SECRET"):
        if not os.environ.get(v):
            raise SystemExit(f"{v} is not set")
    print("home agent listening on", ntfy.CHANNEL + "-cmd", flush=True)
    import signal; signal.signal(signal.SIGTERM, _on_term)
    check_rollback()
    threading.Thread(target=heartbeat_loop, daemon=True).start()
    threading.Thread(target=save_good_once, daemon=True).start()
    threading.Thread(target=watch_power, daemon=True).start()
    if not os.path.exists("/data/prob_clean_1212"):   # «التنبيهات والمكالمات مش بتوصل» was ntfy's daily limit (Dec 12): budget + Wi-Fi + Tailscale now
        open("/data/prob_clean_1212", "w").write(time.ctime())
        for p in problems_list():
            if re.search(r"(التنبيهات|المكالمات|الإشعارات).*(مش بتوصل|ماوصلتش|مابتوصلش)", p.get("title", "")): problem_ok(p["key"], "كان حد ntfy اليومي (250 رسالة) خلص؛ الـ NAS بقى يعدّ رسايله ويبعت جوه البيت على الواي فاي", "ntfy.publish بيعدّ آخر 24 ساعة ومايعديش نصيب كل topic", "claude")
    if not os.path.exists("/data/prob_seed_1211"):   # known open today: the TV stays off after a power cut (its Power On Mode)
        open("/data/prob_seed_1211", "w").write(time.ctime())
        problem("tv-power", "التلفزيون مش بيرجع لوحده بعد قطع النور",
                "قايمة المصنع ← Other Option ← Power On Mode لازم تبقى Bootup (دلوقتي Standby). الـ NAS هيغيّرها لوحده أول ما محدش يكون بيتفرج")
    threading.Thread(target=surv_glob_once, daemon=True).start()   # recordings moved to /volume1/Surveillance1 (Dec 13)
    threading.Thread(target=tdarr_loop, daemon=True).start()   # Tdarr finds new files once a day
    threading.Thread(target=ring_loop, daemon=True).start()   # every camera's last minutes in RAM, for the split screens
    threading.Thread(target=relays_keep, daemon=True).start()   # Claude TV opened from the TV's home reaches the cameras
    threading.Thread(target=ring_lag_loop, daemon=True).start()   # how far behind the memory runs (the split screen's clock)
    threading.Thread(target=clip_prep_loop, daemon=True).start()   # every clip copied the way the TV shows (baseline H.264)
    threading.Thread(target=watch_tv_alive, daemon=True).start()   # every 5 min: TV on the network, drops logged, fixed
    threading.Thread(target=watch_tv_net, daemon=True).start()   # the TV stays wakeable (keepnet) + one-time wake fix   # power cut → a call with from/to and an all-clear
    threading.Thread(target=followups, daemon=True).start()
    threading.Thread(target=daily_report, daemon=True).start()
    threading.Thread(target=watch_services, daemon=True).start()
    threading.Thread(target=watch_cameras, daemon=True).start()
    threading.Thread(target=watch_net, daemon=True).start()
    threading.Thread(target=watch_heard, daemon=True).start()   # «قولي لبابا …» to Yasmina → a call   # Wi-Fi / router drops → /data/net.log, router uptime check
    mcp_server.HOOKS["house"] = house_mcp
    threading.Thread(target=mcp_server.serve, daemon=True).start()
    threading.Thread(target=watch_faces, daemon=True).start()
    threading.Thread(target=router_steps, daemon=True).start()
    threading.Thread(target=cc_version_note, daemon=True).start()
    threading.Thread(target=net_by_container_once, daemon=True).start()
    threading.Thread(target=localai_probe_once, daemon=True).start()
    threading.Thread(target=lgtv_probe_once, daemon=True).start()   # Dec 18: look at the LG NetCast TV so `house diag lgtv` has it after a deploy
    # (people_probe_once: done Dec 22: Photos keeps its people in a Postgres only the NAS password opens; not run any more)
    threading.Thread(target=photos_probe_once, daemon=True).start()   # Dec 18: find the UGREEN Photos album path for the local screensaver (`house diag photos`)
    threading.Thread(target=photos_loop, daemon=True).start()          # Dec 18: keep the photo-album manifest fresh for the TV screensaver
    threading.Thread(target=photos_watch_loop, daemon=True).start()    # Dec 23: the screensaver shows but gets no photos = heal it now
    threading.Thread(target=photos_tv_loop, daemon=True).start()       # Dec 18: keep our photo screensaver set as the TV's daydream
    threading.Thread(target=ears_loop, daemon=True).start()
    threading.Thread(target=farida_meet.loop, daemon=True).start()   # build 85: the meetings' pieces to words, their summaries
    threading.Thread(target=album_loop, daemon=True).start()   # Dec 22: faces from his album, at night
    threading.Thread(target=eyes_loop, daemon=True).start()   # Dec 22: the cameras' own person detector (watching only)   # Dec 20: her name heard on the NAS (faster-whisper), no tokens
    threading.Thread(target=gemini_models_loop, daemon=True).start()   # build 23: her Gemini models from Google's list, once a day
    threading.Thread(target=farida_mind_loop, daemon=True).start()   # Dec 20: what she hears and says becomes her memory
    threading.Thread(target=farida_tablet_loop, daemon=True).start()   # Dec 19: «فريدة» goes on the tablet by herself (USB / adb)
    threading.Thread(target=watch_lgtv, daemon=True).start()   # Dec 18: open the portal on the LG TV by itself on power-on (only once paired + turned on)
    threading.Thread(target=localai_stop_once, daemon=True).start()
    threading.Thread(target=ollama_probe_once, daemon=True).start()
    threading.Thread(target=ollama_who_once, daemon=True).start()
    threading.Thread(target=watch_usage, daemon=True).start()
    threading.Thread(target=health_sweep, daemon=True).start()
    threading.Thread(target=desk_restart_once, daemon=True).start()
    threading.Thread(target=usage_now_once, daemon=True).start()
    threading.Thread(target=wud_login_back_once, daemon=True).start()
    threading.Thread(target=watch_hogs, daemon=True).start()
    threading.Thread(target=watch_names, daemon=True).start()
    threading.Thread(target=name_new_things, daemon=True).start()
    threading.Thread(target=weekly_kahf, daemon=True).start()
    threading.Thread(target=watch_calls, daemon=True).start()
    threading.Thread(target=boot_net_watch, daemon=True).start()
    threading.Thread(target=watch_updates, daemon=True).start()
    threading.Timer(30, tv_origin_resume).start()
    threading.Thread(target=event_start_loop, daemon=True).start()   # a clip round a restart cut off: its waiting events, then the TV back
    threading.Thread(target=webapp_mirror, daemon=True).start()
    threading.Thread(target=router_health, daemon=True).start()
    threading.Thread(target=alive_loop, daemon=True).start()
    threading.Thread(target=watchdog_setup, daemon=True).start()
    threading.Thread(target=swap_guard, daemon=True).start()   # Dec 14: no swap on the small system NVMe
    threading.Thread(target=lambda: (time.sleep(90), farida_name.check()), daemon=True).start()   # her name takes' folder
    threading.Thread(target=tailscale_guard, daemon=True).start()   # Dec 15: the NAS off his tailnet took the connectors down
    threading.Thread(target=lambda: (time.sleep(90), whasync_once()), daemon=True).start()
    threading.Thread(target=whasync_guard_loop, daemon=True).start()
    threading.Thread(target=remix_silent_once, daemon=True).start()
    threading.Thread(target=remix_black_once, daemon=True).start()
    threading.Thread(target=github_relabel_once, daemon=True).start()   # Dec 16: GitHub by its name
    threading.Thread(target=usage_relabel_1223_once, daemon=True).start()   # Dec 23: Google video → YouTube, Teams, npm
    threading.Thread(target=clip1600_probe_once, daemon=True).start()   # Dec 16: Cam3 drops in the 16:00 clip   # Dec 16: 06:53 / 07:04 had no sound   # Dec 16: its failed sync retried all day   # Dec 14: whasync all day
    threading.Thread(target=problems_autofix, daemon=True).start()
    threading.Thread(target=lambda: (time.sleep(150), _blocks_merge()), daemon=True).start()   # Dec 12: Drive on the Mac and on the house
    threading.Thread(target=blocks_fix_once, daemon=True).start()
    threading.Thread(target=ddns_probe_once, daemon=True).start()
    threading.Thread(target=unames_probe_once, daemon=True).start()   # Dec 15: why usage names are unclear
    threading.Thread(target=cert_names_loop, daemon=True).start()   # Dec 24: unnamed addresses named by their certificate
    threading.Thread(target=vpn_who_probe_once, daemon=True).start()   # Dec 24: the router's VPN servers? (read-only)
    threading.Thread(target=usage_vpn_names_1224_once, daemon=True).start()   # Dec 24: rented servers = VPN, said plainly
    threading.Thread(target=usage_old_probe_once, daemon=True).start()   # Dec 24: the old days' unclear names (read-only)
    threading.Thread(target=usage_why_probe_once, daemon=True).start()   # Dec 23: what is behind the unclear names (read-only)
    threading.Thread(target=tv_home_probe_once, daemon=True).start()   # Dec 15: the home screen's cards (Prime)
    threading.Thread(target=sound_probe_once, daemon=True).start()   # Dec 16: why the tiles are silent
    threading.Thread(target=plex_probe_once, daemon=True).start()   # Dec 15: his Plex for «continue watching»
    threading.Thread(target=tv_recent_probe_once, daemon=True).start()   # Dec 15: what the TV keeps as «continue watching»
    threading.Thread(target=lag_probe_once, daemon=True).start()   # Dec 15: the live clock vs the cameras' printed time
    threading.Thread(target=cam_audio_probe_once, daemon=True).start()   # Dec 15: the clips have no sound
    threading.Thread(target=lines_seed_once, daemon=True).start()
    threading.Thread(target=nasnet_probe_once, daemon=True).start()   # Dec 16: what on the NAS pulls from Microsoft / Google
    threading.Thread(target=lines_seed_1219, daemon=True).start()   # Dec 19: 225 line has 157.55 GB
    threading.Thread(target=lines_seed_1216, daemon=True).start()   # Dec 16: the 225 line's app vs the router   # Dec 13: 140 finished, 225 has 14.81 GB
    threading.Thread(target=topup_seed_once, daemon=True).start()   # Dec 12: 20 GB recharged till the 15th   # the app's copy for the house without internet   # new versions come by themselves (the owner asked)   # «Claude Call» connector for Claude chats
    commands()
