#!/usr/bin/env python3
"""Claude Code PermissionRequest hook: rings your phone when Claude needs approval.

Options are the same as on the computer:
- "أيوه"                      -> allowed once
- "أيوه، ومتسألنيش تاني على …" -> allowed and the rule Claude suggested is saved (only when Claude offers one)
- "لأ"                        -> denied
- Say "أيوه / تمام / اعمل"  -> allowed
- Say "لأ / بلاش"           -> denied
- Say anything else          -> denied, and your words are passed to Claude as the
                                instruction to follow instead (e.g. "لا، شغلها على فولدر test بس").
- Decline the call / no answer -> nothing is decided; the normal prompt shows on screen.
"""
import json, os, re, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ask_phone import ask_full, classify

def describe(tool, inp):
    if tool == "Bash":
        what = f"عايز يشغّل الأمر: {inp.get('command', '')}"
        if inp.get("description"): what += f". والغرض: {inp['description']}"
    elif tool in ("Write", "Edit", "MultiEdit", "NotebookEdit"):
        what = f"عايز يعدّل الملف {os.path.basename(inp.get('file_path', inp.get('notebook_path', '')))}"
    elif tool == "WebFetch":
        what = f"عايز يفتح الرابط {inp.get('url', '')}"
    else:
        what = f"عايز يستخدم الأداة {tool}: {json.dumps(inp, ensure_ascii=False)[:200]}"
    if len(what) > 400: what = what[:400] + "…"
    return what + ". توافق؟"

def chat_title(data):
    """The chat's name as the Claude app shows it: custom title, else the auto title, else the first request."""
    try:
        txt = open(data.get("transcript_path") or "", encoding="utf-8", errors="ignore").read()
    except OSError:
        return ""
    for key in ("customTitle", "aiTitle"):
        found = re.findall(r'"%s":"((?:[^"\\]|\\.){1,120})"' % key, txt)
        if found:
            return json.loads('"%s"' % found[-1]).strip()
    for line in txt.splitlines():
        try:
            j = json.loads(line)
        except ValueError:
            continue
        if j.get("type") == "user" and isinstance(j.get("message", {}).get("content"), str):
            return " ".join(j["message"]["content"].split())[:40]
    return ""

def project_name(cwd):
    try:
        top = subprocess.run(["git", "-C", cwd, "rev-parse", "--show-toplevel"], capture_output=True, text=True, timeout=3).stdout.strip()
    except Exception:
        top = ""
    path = top or cwd
    path = os.path.abspath(path) if path else ""
    if not path or path == os.path.expanduser("~") or os.path.dirname(path) in ("/home", "/Users", "/"):
        return ""
    return os.path.basename(path.rstrip("/"))

EDIT_TOOLS = ("Write", "Edit", "MultiEdit", "NotebookEdit")

def own_rule(tool, inp):
    """When Claude offers no 'don't ask again', make one: the command's program, the edit mode, or the tool."""
    if tool == "Bash":
        words = [w for w in (inp.get("command") or "").split() if "=" not in w.split("/")[0]]
        while words and words[0] in ("sudo", "env", "time", "nohup"):
            words = words[1:]
        if not words:
            return []
        return [{"type": "addRules", "rules": [{"toolName": "Bash", "ruleContent": f"{os.path.basename(words[0])}:*"}],
                 "behavior": "allow", "destination": "localSettings"}]
    if tool in EDIT_TOOLS:
        return [{"type": "setMode", "mode": "acceptEdits", "destination": "session"}]
    return [{"type": "addRules", "rules": [{"toolName": tool}], "behavior": "allow", "destination": "localSettings"}]

def always_label(sugg):
    """Short words for the rule Claude offers to remember, e.g. «curl» or «تعديل الملفات»."""
    names = []
    for s in sugg or []:
        if s.get("type") == "setMode":
            names.append("تعديل الملفات في الجلسة دي" if s.get("mode") == "acceptEdits" else s.get("mode", ""))
        for r in s.get("rules") or []:
            content = r.get("ruleContent") or ""
            names.append((content.split(":")[0].split()[0] if content else r.get("toolName", "")) or r.get("toolName", ""))
        for d in s.get("directories") or []:
            names.append("الفولدر " + os.path.basename(d.rstrip("/")))
    names = [n for n in dict.fromkeys(names) if n]
    return "، ".join(names)[:60]

def _stop(*_):
    # Claude Code stops the hook when you answer on the computer: leave through `finally` so the phone hangs up
    raise SystemExit(0)

def main():
    import signal
    for s in (signal.SIGTERM, signal.SIGINT, getattr(signal, "SIGHUP", signal.SIGTERM)):
        try: signal.signal(s, _stop)
        except (ValueError, OSError): pass
    data = json.load(sys.stdin)
    tool, inp = data.get("tool_name", ""), data.get("tool_input", {}) or {}
    cwd = data.get("cwd", "") or os.getcwd()
    project = project_name(cwd)
    task = os.environ.get("CLAUDE_CALL_NAME") or chat_title(data) or project or "Claude Code"
    timeout = int(os.environ.get("CLAUDE_CALL_TIMEOUT", "240"))
    try:
        sugg = data.get("permission_suggestions") or own_rule(tool, inp)
        label = always_label(sugg)
        options = ["أيوه", "أيوه، ومتسألنيش تاني" + (f" على {label}" if label else "")]
        decisions = ["approve", "approve_always"]
        options.append("لأ"); decisions.append("deny")
        reply = ask_full(describe(tool, inp), options, task, timeout, decisions=decisions,
                         source="claude:" + (project.lower() or "code"), topic="decision",
                         caller="Claude Code" + (f" · {project}" if project else ""), app="claude")
    except Exception as e:
        print(f"claude-call: {e}", file=sys.stderr)
        return  # fall back to the normal prompt
    if reply is None or reply.get("answer") in (None, "", "__declined__", "__blocked__"):
        return
    ans = reply["answer"]
    kind = {"approve": "yes", "approve_always": "always", "deny": "no", "instructions": "other"}.get(reply.get("decision")) or classify(ans)
    if kind == "always" and sugg:
        decision = {"behavior": "allow", "updatedPermissions": sugg}
    elif kind in ("yes", "always"):
        decision = {"behavior": "allow"}
    elif kind == "no":
        decision = {"behavior": "deny", "message": f"المستخدم رفض بالتليفون وقال: {ans}"}
    else:
        decision = {"behavior": "deny",
                    "message": f"المستخدم رد بالتليفون بالتعليمات دي بدل الموافقة، نفذها: {ans}"}
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PermissionRequest",
                                             "decision": decision}}, ensure_ascii=False))

if __name__ == "__main__":
    main()
