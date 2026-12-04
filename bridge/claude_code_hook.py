#!/usr/bin/env python3
"""Claude Code PermissionRequest hook: rings your phone when Claude needs approval.

- Say "أيوه / تمام / اعمل"  -> allowed
- Say "لأ / بلاش"           -> denied
- Say anything else          -> denied, and your words are passed to Claude as the
                                instruction to follow instead (e.g. "لا، شغلها على فولدر test بس").
- Decline the call / no answer -> nothing is decided; the normal prompt shows on screen.
"""
import json, os, sys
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

def main():
    data = json.load(sys.stdin)
    tool, inp = data.get("tool_name", ""), data.get("tool_input", {}) or {}
    project = os.path.basename(data.get("cwd", "") or os.getcwd())
    timeout = int(os.environ.get("CLAUDE_CALL_TIMEOUT", "240"))
    try:
        reply = ask_full(describe(tool, inp), ["أيوه", "لأ"], f"Claude ({project})", timeout,
                         source=f"claude:{project.lower()}", topic="decision")
    except Exception as e:
        print(f"claude-call: {e}", file=sys.stderr)
        return  # fall back to the normal prompt
    if reply is None or reply.get("answer") in (None, "", "__declined__"):
        return
    ans = reply["answer"]
    kind = {"approve": "yes", "deny": "no", "instructions": "other"}.get(reply.get("decision")) or classify(ans)
    if kind == "yes":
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
