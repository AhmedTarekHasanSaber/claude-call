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

# ---------- «متسألنيش تاني»: remembered here, so it holds in every chat and every project ----------
# Claude Code's own "always allow" rules miss a lot (chained commands, session-only rules), so the hook
# keeps its own list in ~/.claude-call/always.json and answers by itself before it would ring you.
ALWAYS_FILE = os.path.join(os.path.expanduser("~"), ".claude-call", "always.json")
# never auto-approved even after «متسألنيش تاني»: these can lose data for good
DANGER = re.compile(r"(\brm\s+-[a-zA-Z]*[rRf]|\bmkfs|\bdd\s+[^\n]*of=|\bgit\s+push\s+[^\n]*(--force|-f\b)|\bgit\s+reset\s+--hard|"
                    r"\bshutdown\b|\breboot\b|\bdrop\s+(table|database)\b|Remove-Item[^\n]*-Recurse|\bformat\s+[a-z]:)", re.I)

def split_command(c):
    parts, cur, q, i = [], "", None, 0
    while i < len(c):
        ch = c[i]
        if q:
            cur += ch
            if ch == q: q = None
        elif ch in "'\"":
            q = ch; cur += ch
        elif c.startswith("&&", i) or c.startswith("||", i):
            parts.append(cur); cur = ""; i += 1
        elif ch in ";|\n":
            parts.append(cur); cur = ""
        else:
            cur += ch
        i += 1
    parts.append(cur)
    return [p.strip() for p in parts if p.strip()]

def program(part):
    words = part.split()
    while words and ("=" in words[0].split("/")[0] or words[0] in ("sudo", "env", "time", "nohup", "command", "exec")):
        words = words[1:]
    return os.path.basename(words[0]).strip("'\"()") if words else ""

def keys_for(tool, inp, project):
    """What «متسألنيش تاني» covers: each program in the command, editing files in this project, or the tool."""
    if tool in ("Bash", "PowerShell"):
        cmd = (inp.get("command") or "").strip()
        every = [p for p in (program(x) for x in split_command(cmd)) if p]
        progs = [p for p in every if p not in ("cd", "true", "echo", "set")] or every
        # never just "Bash": that would let every future command through
        return sorted({f"{tool}:{p}" for p in progs}) or ([f"{tool}=" + cmd] if cmd else [])
    if tool in EDIT_TOOLS:
        return [f"edit:{project or '*'}"]
    return [tool]

def key_label(keys):
    out = []
    for k in keys:
        if k.startswith(("Bash:", "PowerShell:")): out.append(k.split(":", 1)[1])
        elif k.startswith(("Bash=", "PowerShell=")): out.append("الأمر ده بالظبط")
        elif k.startswith("edit:"): out.append("تعديل الملفات" + ("" if k == "edit:*" else " في " + k[5:]))
        else: out.append(k.replace("mcp__", "").replace("__", " "))
    label = "، ".join(out)
    return label if len(label) <= 60 else label[:57] + "…"

def load_always():
    try:
        return set(json.load(open(ALWAYS_FILE, encoding="utf-8")))
    except Exception:
        return set()

def remember(keys):
    s = load_always() | set(keys)
    try:
        os.makedirs(os.path.dirname(ALWAYS_FILE), exist_ok=True)
        json.dump(sorted(s), open(ALWAYS_FILE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    except OSError as e:
        print(f"claude-call: couldn't save always: {e}", file=sys.stderr)

def allowed_before(tool, inp, keys):
    if tool in ("Bash", "PowerShell") and DANGER.search(inp.get("command") or ""):
        return False
    known = load_always()
    return bool(keys) and all(k in known for k in keys)

def allow_out():
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PermissionRequest",
                                             "decision": {"behavior": "allow"}}}))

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

def ask_question(inp, task, project, timeout):
    """Claude asks you something: the question goes to the phone, your answer goes back to Claude."""
    qs = [q for q in (inp.get("questions") or []) if q]
    if not qs:
        return
    labels = lambda q: [o.get("label", "") for o in (q.get("options") or []) if o.get("label")]
    if len(qs) == 1:
        question, opts = qs[0].get("question", ""), labels(qs[0])
    else:
        question = " ".join(f"{i}) {q.get('question', '')} ({' / '.join(labels(q))})" for i, q in enumerate(qs, 1))
        opts = []
    try:
        reply = ask_full(question, opts, task, timeout, source="claude:" + (project.lower() or "code"), topic="decision",
                         caller="Claude Code" + (f" · {project}" if project else ""), app="claude", noAlways=True, kind="ask")
    except Exception as e:
        print(f"claude-call: {e}", file=sys.stderr); return
    ans = (reply or {}).get("answer")
    if ans in (None, "", "__declined__", "__blocked__", "__elsewhere__"):
        return   # no answer: the question shows on screen as usual
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PermissionRequest", "decision": {"behavior": "deny",
        "message": f"المستخدم جاوب على سؤالك بالتليفون: «{ans}». اعتبر دي إجابته وكمّل على أساسها، ومتسألهوش السؤال ده تاني."}}},
        ensure_ascii=False))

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
    if tool == "AskUserQuestion":
        return ask_question(inp, task, project, timeout)
    keys = keys_for(tool, inp, project)
    if allowed_before(tool, inp, keys):
        return allow_out()   # you already said «متسألنيش تاني» on this
    try:
        sugg = data.get("permission_suggestions") or own_rule(tool, inp)
        label = key_label(keys) or always_label(sugg)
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
    if kind == "always":
        remember(keys)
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
