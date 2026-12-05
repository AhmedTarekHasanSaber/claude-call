#!/bin/sh
# Installs Claude Call for Claude Code on a Mac / Linux: every chat reaches you on the phone.
#  - PermissionRequest hook: approvals and Claude's multiple-choice questions ring the phone.
#  - Stop hook: when Claude ends its reply with a question, the phone rings and your answer goes back to Claude.
#  - ask_phone.py + a rule in ~/.claude/CLAUDE.md: Claude calls you itself for anything it needs.
# Run:  curl -fsSL https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/bridge/install-mac.sh | sh -s <channel>
set -e
CH="$1"; [ -n "$CH" ] || { echo "usage: install-mac.sh <channel>"; exit 1; }
RAW=https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/bridge
D="$HOME/.claude-call"; mkdir -p "$D" "$HOME/.claude"
for f in claude_code_hook.py claude_code_stop.py ask_phone.py claude-global-rule.md; do curl -fsSL "$RAW/$f?t=$$" -o "$D/$f"; done
printf '%s' "$CH" > "$D/channel.txt"
python3 - "$D" <<'PY'
import json, os, re, shutil, sys
d = sys.argv[1]; home = os.path.expanduser("~")
sp = os.path.join(home, ".claude", "settings.json")
s = json.load(open(sp)) if os.path.exists(sp) else {}
if os.path.exists(sp): shutil.copy(sp, sp + ".bak")
hooks = s.setdefault("hooks", {})
def put(event, script, matcher=None):
    cmd = f'python3 "{os.path.join(d, script)}"'
    keep = [e for e in hooks.get(event, []) if not any("claude_code_" in (h.get("command") or "") for h in e.get("hooks", []))]
    e = {"hooks": [{"type": "command", "command": cmd, "timeout": 300}]}
    if matcher: e["matcher"] = matcher
    hooks[event] = keep + [e]
put("PermissionRequest", "claude_code_hook.py", "*")
put("Stop", "claude_code_stop.py")
json.dump(s, open(sp, "w"), ensure_ascii=False, indent=2)
md = os.path.join(home, ".claude", "CLAUDE.md")
cur = open(md, encoding="utf-8").read() if os.path.exists(md) else ""
cur = re.sub(r"\n?<!-- claude-call: start -->.*?<!-- claude-call: end -->\n?", "\n", cur, flags=re.S)
rule = open(os.path.join(d, "claude-global-rule.md"), encoding="utf-8").read().strip()
open(md, "w", encoding="utf-8").write((cur.rstrip() + "\n\n" + rule + "\n").lstrip())
PY
echo "تمام: Claude Code على الجهاز ده بقى يكلمك على الموبايل في الموافقات والأسئلة وأي حاجة محتاجها منك. افتح جلسة Claude جديدة."
