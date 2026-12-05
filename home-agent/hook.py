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
  | curl\s+(-[sSkL]+\s+|(-m|--max-time|--connect-timeout)\s+\d+\s+|-H\s+'[^']*'\s+)*'?https?://[^\s'";&|`$]+'?\s*
)$""", re.X)
READ_ONLY_SSH = re.compile(r"""^\s*ssh\s+(-[^\s]+\s+)*[\w.@-]+\s+['"]?(
    (cat|head|tail|ls|df|du|free|uptime|nvram\s+get|ps|grep|wc|date|uname|sqlite3\s+-readonly|
     docker\s+(ps|logs|inspect|images|stats\s+--no-stream|compose\s+ls))\b[^;&|`$<>]*
)['"]?\s*$""", re.X)

# Even inside a request you gave, these still ring you first: they can lose data or take a device down for good.
DANGER = re.compile(r"""(\brm\s+-[a-zA-Z]*[rR]|\bmkfs|\bdd\s+[^\n]*of=/dev|\bnvram\s+(erase|reset)|factory|
    \bdocker\s+(rm|rmi|volume\s+rm|system\s+prune|compose\s+down)|\bshutdown\b|\bpoweroff\b|\bhalt\b|
    \bformat\b|\bdel\s+/[sq]|Remove-Item[^\n]*-Recurse|\bchmod\s+-R|\bchown\s+-R|>\s*/dev/sd|\bwipe|\btruncate\b|
    \bDROP\s+(TABLE|DATABASE)|\bgit\s+push\s+[^\n]*--force)""", re.X | re.I)

def needs_phone(tool, inp):
    if os.environ.get("HOME_AGENT_MODE") == "command":
        # you asked for this by voice: everything it takes is approved, except the truly dangerous
        return tool == "Bash" and bool(DANGER.search(inp.get("command", "")))
    if tool in SAFE_TOOLS:
        return False
    if tool == "WebFetch":
        return False
    known = always()
    if tool == "Bash":
        if DANGER.search(inp.get("command", "")):
            return True
        return not all(safe_part(p) or program(p) in known for p in split_command(inp.get("command", "")))
    return tool not in known

# A chain of read-only commands is still read-only: "cat notes.md 2>/dev/null; echo ---; curl -s http://x"
HARMLESS_REDIRECT = re.compile(r"\s*(2>\s*/dev/null|2>&1|>\s*/dev/null|&>\s*/dev/null)")
EXTRA_FILE = "/data/safe_actions.txt"   # one regex per line: actions you allowed without asking (e.g. the speaker)
ALWAYS_FILE = "/data/always.json"       # «متسألنيش تاني» on the phone: programs / tools you allowed for good

def program(part):
    words = part.split()
    while words and ("=" in words[0].split("/")[0] or words[0] in ("sudo", "env", "time", "nohup")):
        words = words[1:]
    if words and words[0] == "ssh":   # ssh host 'cmd': remember the host + the remote program
        rest, skip = [], False
        for w in words[1:]:   # drop ssh options, and the value of the ones that take one (-o X, -i X, -p X ...)
            if skip: skip = False; continue
            if w.startswith("-"):
                skip = len(w) == 2 and w[1] in "bcDEeFIiJLlmOopQRSWw"; continue
            rest.append(w)
        if len(rest) >= 2:
            remote = " ".join(rest[1:]).strip("'\"")
            if re.search(r"[;&|`$<>]", remote):   # several remote commands: only this exact one, never "ssh host <first>"
                return "ssh " + rest[0] + " = " + remote
            return "ssh " + rest[0] + " " + os.path.basename(rest[1].strip("'\""))
    return os.path.basename(words[0]) if words else ""

def always():
    try:
        return set(json.load(open(ALWAYS_FILE, encoding="utf-8")))
    except Exception:
        return set()

def keys_for(tool, inp):
    if tool == "Bash":
        return sorted({program(p) for p in split_command(inp.get("command", "")) if program(p)})
    return [tool]

def split_command(c):
    parts, cur, q = [], "", None
    i = 0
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
    return [p for p in (HARMLESS_REDIRECT.sub("", p).strip() for p in parts) if p]

def extra_patterns():
    try:
        return [re.compile(l.strip()) for l in open(EXTRA_FILE, encoding="utf-8") if l.strip() and not l.startswith("#")]
    except OSError:
        return []

def safe_part(p):
    if SAFE_BASH.match(p) or READ_ONLY_SSH.match(p):
        return True
    return any(r.fullmatch(p) for r in extra_patterns())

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
                       "options": ["أيوه", "أيوه، ومتسألنيش تاني على " + ("، ".join(keys_for(tool, inp))[:60] or "ده"), "لأ"],
                       "decisions": ["approve", "approve_always", "deny"], "kind": "confirm"})
    a = ntfy.wait_answer(qid, int(os.environ.get("AGENT_ASK_TIMEOUT", "180")))
    if a and a.get("answer") == "__blocked__":
        return out("deny", "صاحب البيت مش عايز مكالمات دلوقتي (وضع الطيران أو قفل الـ NAS). ماتعملش أي حاجة بتغيّر، وقوله في الآخر إن الخطوة دي مستنياه.")
    if not a or a.get("answer") in (None, "", "__declined__"):
        return out("deny", "المستخدم ما ردّش على التليفون، فالخطوة دي اتلغت.")
    if not signing.verify(a, "answer"):
        return out("deny", "الرد ماكانش موقّع من التطبيق، فاترفض.")
    d = a.get("decision") or ""
    if d == "approve_always":
        if not (tool == "Bash" and DANGER.search(inp.get("command", ""))):
            try:
                json.dump(sorted(always() | set(keys_for(tool, inp))), open(ALWAYS_FILE, "w", encoding="utf-8"), ensure_ascii=False)
            except OSError:
                pass
        return out("allow", "وافق على التليفون وقال متسألنيش تاني")
    if d == "approve":
        return out("allow", "وافق على التليفون")
    if d == "deny":
        return out("deny", f"رفض على التليفون وقال: {a['answer']}")
    return out("deny", f"بدل كده قال على التليفون: «{a['answer']}». نفّذ كلامه ده.")

if __name__ == "__main__":
    main()
