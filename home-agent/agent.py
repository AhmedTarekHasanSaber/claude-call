#!/usr/bin/env python3
"""Home agent: runs on the NAS, takes voice commands from the Claude Call app and
carries them out with Claude Code, then calls back with the result.

Flow:  phone --signed command--> <channel>-cmd --> agent --> `claude -p` in ./workspace
       agent --report call--> <channel>-q --> phone rings, Gemini reads the result
       phone --signed follow-up--> <channel>-a --> agent resumes the same Claude session
Anything that changes state goes through hook.py, which rings the phone for approval.
"""
import json, os, re, subprocess, threading, time, urllib.request, uuid
import ntfy, signing

WORKDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "workspace")
TITLE = "الـ NAS"
WHO = {"source": "nas", "icon": "🗄️"}
MAX_TURNS = os.environ.get("AGENT_MAX_TURNS", "40")
sessions = {}  # report id -> claude session id
lock = threading.Lock()

VOICE_RULES = (
    "\n\n---\nقواعد الرد: الرد بتاعك هيتقري بصوت على التليفون. في آخر رسالة اكتب الخلاصة في جملتين أو تلاتة "
    "بالعامية المصرية، من غير أكواد ولا جداول ولا رموز. لو مقدرتش تعمل الطلب، قول ليه بوضوح وإيه المطلوب منه. "
    "الخلاصة دي لازم تكون بالعربي المصري حتى لو الشغل نفسه أو الأوامر أو الطلب كانوا بالإنجليزي: ممنوع تكتبها بالإنجليزي."
)

def run_claude(prompt: str, resume: str = None, mode: str = "command"):
    cmd = ["claude", "-p", prompt + VOICE_RULES, "--output-format", "json", "--max-turns", MAX_TURNS]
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

def report(text: str, session_id: str, title: str = TITLE):
    rid = "h-rep-" + uuid.uuid4().hex[:12]
    with lock:
        sessions[rid] = session_id
    # the report ends with an offer («لو عايزني أمسحهم قولّي»): a tapped «أيوه» must do it, not just close the call
    offer = re.search(r"(لو عايزني|لو تحب|تحب أ|أعملها|أمسحه|أكمّل|قولّي|قولي)[^.؟?]*[.؟?]?\s*$", text.strip()[-200:])
    opts = {"options": ["أيوه اعملها", "لأ خلاص"], "decisions": ["instructions", "approve"]} if offer else {"options": []}
    ntfy.publish("q", {"id": rid, "title": title, "question": text[:1500], "kind": "report", "topic": "report", **opts, **WHO})
    return rid

# ---------- the NAS calls you by itself ----------
DASH = os.environ.get("HOME_DASHBOARD", "http://127.0.0.1:8090")  # same host: the container uses network_mode: host
DAILY_AT = os.environ.get("DAILY_REPORT_AT", "10:15")      # after the watchdog's 10:00 check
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

def watch_services():
    """Calls you (topic «أعطال») when a service stays down after the watchdog had its chance."""
    down, called = {}, {}
    while True:
        try:
            st = json.loads(urllib.request.urlopen(f"{DASH}/api/status", timeout=20).read().decode())
            cfg = {s["id"]: s for s in json.loads(urllib.request.urlopen(f"{DASH}/api/config", timeout=20).read().decode())["services"]}
            for sid, r in (st.get("results") or {}).items():
                if not r or r.get("level") != "down":
                    down.pop(sid, None); continue
                down[sid] = down.get(sid, 0) + 1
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

def handle(prompt: str, resume: str = None):
    result, sid = run_claude(prompt, resume)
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

def commands():
    for msg in ntfy.stream("cmd"):
        if not signing.verify(msg, "command"):
            print("rejected unsigned/stale command", msg.get("id"), flush=True)
            continue
        if msg.get("kind") == "always":   # the phone's settings: show / change what «متسألنيش تاني» covers
            always_settings(msg)
            continue
        threading.Thread(target=handle, args=(msg["command"],), daemon=True).start()

def followups():
    for msg in ntfy.stream("a"):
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
        if not rid.startswith("h-rep-"):
            continue
        with lock:
            sid = sessions.get(rid)
        if not signing.verify(msg, "answer"):
            print("rejected unsigned follow-up", rid, flush=True)
            continue
        if msg.get("decision") == "instructions" and msg.get("answer", "").strip():
            threading.Thread(target=handle, args=(msg["answer"], sid), daemon=True).start()

if __name__ == "__main__":
    for v in ("CLAUDE_CALL_CHANNEL", "CLAUDE_CALL_HOME_SECRET"):
        if not os.environ.get(v):
            raise SystemExit(f"{v} is not set")
    print("home agent listening on", ntfy.CHANNEL + "-cmd", flush=True)
    threading.Thread(target=followups, daemon=True).start()
    threading.Thread(target=daily_report, daemon=True).start()
    threading.Thread(target=watch_services, daemon=True).start()
    commands()
