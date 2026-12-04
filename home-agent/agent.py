#!/usr/bin/env python3
"""Home agent: runs on the NAS, takes voice commands from the Claude Call app and
carries them out with Claude Code, then calls back with the result.

Flow:  phone --signed command--> <channel>-cmd --> agent --> `claude -p` in ./workspace
       agent --report call--> <channel>-q --> phone rings, Gemini reads the result
       phone --signed follow-up--> <channel>-a --> agent resumes the same Claude session
Anything that changes state goes through hook.py, which rings the phone for approval.
"""
import json, os, subprocess, threading, time, uuid
import ntfy, signing

WORKDIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "workspace")
TITLE = "الـ NAS"
WHO = {"source": "nas", "icon": "🗄️"}
MAX_TURNS = os.environ.get("AGENT_MAX_TURNS", "40")
sessions = {}  # report id -> claude session id
lock = threading.Lock()

VOICE_RULES = (
    "\n\n---\nقواعد الرد: الرد بتاعك هيتقري بصوت على التليفون. في آخر رسالة اكتب الخلاصة في جملتين أو تلاتة "
    "بالعامية المصرية، من غير أكواد ولا جداول ولا رموز. لو مقدرتش تعمل الطلب، قول ليه بوضوح وإيه المطلوب منه."
)

def run_claude(prompt: str, resume: str = None):
    cmd = ["claude", "-p", prompt + VOICE_RULES, "--output-format", "json", "--max-turns", MAX_TURNS]
    if resume:
        cmd += ["--resume", resume]
    print("claude:", prompt[:120], "resume" if resume else "", flush=True)
    try:
        # the request came from you (signed), so it counts as approval for what it takes to do it
        env = dict(os.environ, HOME_AGENT_MODE="command")
        p = subprocess.run(cmd, cwd=WORKDIR, capture_output=True, text=True, timeout=15 * 60, env=env)
        out = json.loads(p.stdout or "{}")
        return out.get("result") or (p.stderr[-400:] or "مفيش رد"), out.get("session_id")
    except subprocess.TimeoutExpired:
        return "الطلب أخد وقت طويل أكتر من ربع ساعة ووقفته.", None
    except Exception as e:
        return f"حصلت مشكلة وأنا بشغّل Claude: {e}", None

def report(text: str, session_id: str):
    rid = "h-rep-" + uuid.uuid4().hex[:12]
    with lock:
        sessions[rid] = session_id
    ntfy.publish("q", {"id": rid, "title": TITLE, "question": text[:1500], "options": [], "kind": "report", "topic": "report", **WHO})
    return rid

def handle(prompt: str, resume: str = None):
    result, sid = run_claude(prompt, resume)
    report(result, sid or resume)

def commands():
    for msg in ntfy.stream("cmd"):
        if not signing.verify(msg, "command"):
            print("rejected unsigned/stale command", msg.get("id"), flush=True)
            continue
        threading.Thread(target=handle, args=(msg["command"],), daemon=True).start()

def followups():
    for msg in ntfy.stream("a"):
        rid = msg.get("id", "")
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
    commands()
