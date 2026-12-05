#!/usr/bin/env python3
"""Call your phone (Claude Call app), ask a question by voice, print the answer.

Usage:
    ask_phone.py "السؤال" [اختيار1 اختيار2 ...] [--timeout 300] [--title "Farewell Video"]
                 [--source farewell-video] [--icon 🎬 | --icon https://.../logo.png]
                 [--topic decision|alert|report|info] [--no-wait]
    --topic   what the call is about; you pick per program in the app which topics may ring.
    --no-wait just tell me (a report / heads-up), don't wait for an answer.
Env:
    CLAUDE_CALL_CHANNEL  (required)  same channel shown in the app (PHONE_CALL_CHANNEL also works)
    CLAUDE_CALL_SERVER   (optional)  default https://ntfy.sh
Exit codes: 0 answered, 2 declined, 3 timeout.
Only the Python standard library is used.
"""
import json, os, sys, time, uuid, urllib.request, urllib.parse

def _server():
    return os.environ.get("CLAUDE_CALL_SERVER", "https://ntfy.sh").rstrip("/")

def _channel():
    ch = os.environ.get("CLAUDE_CALL_CHANNEL") or os.environ.get("PHONE_CALL_CHANNEL")
    if not ch:   # set once by the installer: ~/.claude-call/channel.txt
        try: ch = open(os.path.join(os.path.expanduser("~"), ".claude-call", "channel.txt"), encoding="utf-8").read().strip()
        except OSError: ch = ""
    if not ch:
        sys.exit("CLAUDE_CALL_CHANNEL is not set (copy it from the app)")
    return ch

def ask(question, options=None, title="Claude", timeout=300, **who):
    """Returns the answer text, '__declined__', or None on timeout."""
    r = ask_full(question, options, title, timeout, **who)
    return None if r is None else r.get("answer", "")

def _post(qid, question, options, title, source=None, icon=None, topic="decision", **extra):
    env = {"id": qid, "title": title, "question": question, "options": options or [], "topic": topic}
    env.update({k: v for k, v in extra.items() if v})
    if source: env["source"] = source
    if icon: env["icon"] = icon
    req = urllib.request.Request(f"{_server()}/{_channel()}-q",
                                 data=json.dumps(env, ensure_ascii=False).encode(), method="POST")
    urllib.request.urlopen(req, timeout=20).read()

def cancel(qid):
    """The decision was made elsewhere (or we gave up): the phone stops ringing / closes the call."""
    try:
        req = urllib.request.Request(f"{_server()}/{_channel()}-q",
                                     data=json.dumps({"id": qid, "cancel": True}).encode(), method="POST")
        urllib.request.urlopen(req, timeout=10).read()
    except Exception:
        pass

def notify(message, title="Claude", source=None, icon=None, topic="report"):
    """Call just to tell something (a report, a heads-up). Doesn't wait for an answer."""
    qid = uuid.uuid4().hex
    _post(qid, message, [], title, source, icon, topic)
    return qid

def ask_full(question, options=None, title="Claude", timeout=300, source=None, icon=None, topic="decision", **extra):
    """Like ask() but returns the whole reply dict: {answer, decision, via} or None.
    decision (when the voice assistant understood it) is approve / deny / instructions.
    source/icon/topic say who is calling and about what (the app filters on them)."""
    qid = uuid.uuid4().hex
    since = int(time.time()) - 1
    _post(qid, question, options, title, source, icon, topic, **extra)
    answered = False
    try:
        a = _wait(qid, since, timeout)
        answered = a is not None
        return a
    finally:
        if not answered:   # timed out, or killed because you answered on the computer
            cancel(qid)

def _wait(qid, since, timeout):
    deadline = time.time() + timeout
    url = f"{_server()}/{_channel()}-a/json?poll=1&since={since}"
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=20) as r:
                for line in r.read().decode().splitlines():
                    ev = json.loads(line)
                    if ev.get("event") != "message":
                        continue
                    try:
                        a = json.loads(ev.get("message", ""))
                    except ValueError:
                        continue
                    if a.get("id") == qid:
                        return a
        except Exception:
            pass
        time.sleep(2)
    return None

YES = ["نعم", "ايوه", "أيوه", "ايوا", "أيوا", "اه", "آه", "اه", "تمام", "ماشي", "موافق", "اوك", "أوك",
       "اعمل", "نفذ", "كمل", "يلا", "طبعا", "اكيد", "أكيد", "ok", "okay", "yes", "yep", "sure", "go", "approve"]
NO = ["لا", "لأ", "لاء", "مش موافق", "ارفض", "رفض", "متعملش", "ماتعملش", "بلاش", "استنى", "وقف",
      "no", "nope", "stop", "deny", "don't", "dont", "cancel"]

def classify(answer):
    """'yes', 'no', or 'other' for a free-form spoken answer."""
    a = answer.strip().lower().replace("إ", "ا").replace("أ", "ا").replace("آ", "ا")
    words = a.replace("،", " ").replace(",", " ").replace(".", " ").split()
    norm = lambda w: w.replace("إ", "ا").replace("أ", "ا").replace("آ", "ا").lower()
    if any(norm(n) in a for n in NO if " " in n) or (words and norm(words[0]) in {norm(n) for n in NO}):
        return "no"
    if words and (norm(words[0]) in {norm(y) for y in YES} or a in {norm(y) for y in YES}):
        return "yes"
    return "other"

if __name__ == "__main__":
    args, timeout, title, who, wait = [], 300, "Claude", {}, True
    it = iter(sys.argv[1:])
    for x in it:
        if x == "--timeout": timeout = int(next(it))
        elif x == "--title": title = next(it)
        elif x in ("--source", "--icon", "--topic"): who[x[2:]] = next(it)
        elif x == "--no-wait": wait = False
        else: args.append(x)
    if not args:
        sys.exit(__doc__)
    if not wait:
        notify(args[0], title, who.get("source"), who.get("icon"), who.get("topic", "report"))
        print("SENT"); sys.exit(0)
    ans = ask(args[0], args[1:], title, timeout, **who)
    if ans is None:
        print("TIMEOUT"); sys.exit(3)
    if ans == "__declined__":
        print("DECLINED"); sys.exit(2)
    print(ans)
