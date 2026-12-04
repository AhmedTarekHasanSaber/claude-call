#!/usr/bin/env python3
"""PreToolUse hook for the home agent's Claude Code.

Read-only actions run straight away. Anything else rings the phone and waits for a
signed answer: approve -> allow, deny -> block, other words -> block and hand the
words back to Claude as the new instruction. No answer in 3 minutes -> block.
"""
import json, os, re, sys, uuid
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ntfy, signing

SAFE_TOOLS = {"Read", "Glob", "Grep", "WebSearch", "TodoWrite", "Task"}
# Commands that only look at things. Anything with a write/side effect is asked on the phone.
SAFE_BASH = re.compile(r"""^\s*(
    (ping|nslookup|dig|host|traceroute|arp|ip\s+(a|addr|r|route|neigh)|ifconfig|uptime|df|du|free|date|whoami|hostname|uname|
     cat|head|tail|ls|grep|wc|sort|uniq|jq|echo|which|ps|top\s+-bn1|nproc|lsblk|sensors|ss|netstat|sqlite3\s+-readonly)\b[^;&|`$<>]*
  | curl\s+(-[sSkLm]+\s+|--max-time\s+\d+\s+|-H\s+'[^']*'\s+)*'?https?://[^\s'";&|`$]+'?\s*
)$""", re.X)
READ_ONLY_SSH = re.compile(r"""^\s*ssh\s+(-[^\s]+\s+)*[\w.@-]+\s+['"]?(
    (cat|head|tail|ls|df|du|free|uptime|nvram\s+get|ps|grep|wc|date|uname|sqlite3\s+-readonly)\b[^;&|`$<>]*
)['"]?\s*$""", re.X)

def needs_phone(tool, inp):
    if tool in SAFE_TOOLS:
        return False
    if tool == "WebFetch":
        return False
    if tool == "Bash":
        c = inp.get("command", "")
        if "\n" in c:
            return True
        return not (SAFE_BASH.match(c) or READ_ONLY_SSH.match(c))
    return True

def describe(tool, inp):
    if tool == "Bash":
        s = f"عايز أنفّذ: {inp.get('command','')}"
        if inp.get("description"):
            s += f". الغرض: {inp['description']}"
    else:
        s = f"عايز أستخدم {tool}: {json.dumps(inp, ensure_ascii=False)[:200]}"
    return (s[:450] + "…" if len(s) > 450 else s) + ". أكمّل؟"

def out(decision, reason=""):
    print(json.dumps({"hookSpecificOutput": {"hookEventName": "PreToolUse",
          "permissionDecision": decision, "permissionDecisionReason": reason}}, ensure_ascii=False))

def main():
    data = json.load(sys.stdin)
    tool, inp = data.get("tool_name", ""), data.get("tool_input") or {}
    if not needs_phone(tool, inp):
        return out("allow", "read-only")
    qid = "h-ask-" + uuid.uuid4().hex[:12]
    ntfy.publish("q", {"id": qid, "title": "الـ NAS", "source": "nas", "icon": "🗄️", "topic": "decision", "question": describe(tool, inp),
                       "options": ["أيوه", "لأ"], "kind": "confirm"})
    a = ntfy.wait_answer(qid, int(os.environ.get("AGENT_ASK_TIMEOUT", "180")))
    if not a or a.get("answer") in (None, "", "__declined__"):
        return out("deny", "المستخدم ما ردّش على التليفون، فالخطوة دي اتلغت.")
    if not signing.verify(a, "answer"):
        return out("deny", "الرد ماكانش موقّع من التطبيق، فاترفض.")
    d = a.get("decision") or ""
    if d == "approve":
        return out("allow", "وافق على التليفون")
    if d == "deny":
        return out("deny", f"رفض على التليفون وقال: {a['answer']}")
    return out("deny", f"بدل كده قال على التليفون: «{a['answer']}». نفّذ كلامه ده.")

if __name__ == "__main__":
    main()
