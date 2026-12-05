#!/usr/bin/env python3
"""Claude Code Stop hook: when Claude ends its turn with a question to you, your phone rings with it,
and what you answer goes straight back to Claude, which carries on. No answer = it waits in the chat as usual.

Permission prompts and Claude's multiple-choice questions ring through claude_code_hook.py; this covers
a question written in the reply itself ("أعمل كذا ولا كذا؟").
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ask_phone import ask_full
from claude_code_hook import chat_title, project_name

def last_assistant_text(path):
    try:
        lines = open(path, encoding="utf-8", errors="ignore").read().splitlines()
    except OSError:
        return ""
    for line in reversed(lines[-400:]):
        try:
            j = json.loads(line)
        except ValueError:
            continue
        if j.get("type") == "user" and isinstance((j.get("message") or {}).get("content"), str):
            return ""   # the newest thing is you, not Claude
        if j.get("type") != "assistant":
            continue
        c = (j.get("message") or {}).get("content")
        parts = [x.get("text", "") for x in c if isinstance(x, dict) and x.get("type") == "text"] if isinstance(c, list) else [c or ""]
        t = " ".join(" ".join(parts).split())
        if t:
            return t
    return ""

def main():
    data = json.load(sys.stdin)
    said = data.get("last_assistant_message") or last_assistant_text(data.get("transcript_path") or "")
    said = " ".join(str(said).split())
    if not said.rstrip(" *_`)»\"'").endswith(("?", "؟")):
        return   # it didn't ask you anything: nothing to ring about
    project = project_name(data.get("cwd") or os.getcwd())
    task = os.environ.get("CLAUDE_CALL_NAME") or chat_title(data) or project or "Claude Code"
    question = said if len(said) <= 700 else "…" + said[-700:]
    try:
        reply = ask_full(question, [], task, int(os.environ.get("CLAUDE_CALL_TIMEOUT", "240")),
                         source="claude:" + (project.lower() or "code"), topic="decision",
                         caller="Claude Code" + (f" · {project}" if project else ""), app="claude", noAlways=True, kind="ask")
    except Exception as e:
        print(f"claude-call: {e}", file=sys.stderr); return
    ans = (reply or {}).get("answer")
    if ans in (None, "", "__declined__", "__blocked__", "__elsewhere__"):
        return
    print(json.dumps({"decision": "block",
                      "reason": f"المستخدم رد على سؤالك بالتليفون: «{ans}». اعتبر ده رده وكمّل على أساسه."}, ensure_ascii=False))

if __name__ == "__main__":
    main()
