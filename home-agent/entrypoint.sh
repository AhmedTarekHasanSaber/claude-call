#!/bin/sh
# Persist SSH keys/config and Claude login in /data (a volume), then start the agent.
set -e
mkdir -p /data/ssh /data/claude /root/.ssh
# the NAS's own DNS drops out at times ("Temporary failure in name resolution"): keep public
# resolvers after it, only in this container's copy of resolv.conf
{ grep -q "^options" /etc/resolv.conf || echo "options timeout:2 attempts:2"
  for ns in 1.1.1.1 8.8.8.8; do grep -q "nameserver $ns" /etc/resolv.conf || echo "nameserver $ns"; done; } >> /etc/resolv.conf 2>/dev/null \
  || echo "WARNING: could not add backup DNS servers"
[ -f /data/ssh/id_ed25519 ] || ssh-keygen -q -t ed25519 -N "" -C "claude-home-agent" -f /data/ssh/id_ed25519
cp /data/ssh/id_ed25519 /data/ssh/id_ed25519.pub /root/.ssh/ && chmod 600 /root/.ssh/id_ed25519
# real addresses/users live only in data/ (not in Git); start from the example if there is nothing yet
if [ ! -f /data/ssh/config ]; then
  cp /app/ssh_config.example /data/ssh/config
  echo "WARNING: /data/ssh/config was missing: copied ssh_config.example (fake addresses). Put the real ones in data/ssh/config."
fi
cp /data/ssh/config /root/.ssh/config
[ -f /data/known_hosts ] && cp /data/known_hosts /root/.ssh/known_hosts
# the device table (addresses, users) lives in data/devices.md on the NAS, not in Git:
# drop any copy from an earlier start, then append the current one to CLAUDE.md
MD=/app/workspace/CLAUDE.md
MARK="<!-- devices.md (from /data, added at start) -->"
awk -v m="$MARK" '$0 == m { exit } { print }' "$MD" > "$MD.tmp" && mv "$MD.tmp" "$MD"
if [ -f /data/devices.md ]; then
  printf '%s\n' "$MARK" >> "$MD"
  cat /data/devices.md >> "$MD"
  echo "devices.md: added $(grep -c '^|' /data/devices.md) table lines to CLAUDE.md"
else
  echo "WARNING: /data/devices.md is missing: Claude has no device table (see devices.example.md)"
fi
# keep Claude's notes and sessions between restarts
[ -f /data/notes.md ] && cp /data/notes.md /app/workspace/notes.md
ln -sfn /data/claude /root/.claude
# the TV remembers the NAS by its adb key: keep it between rebuilds
mkdir -p /data/android && ln -sfn /data/android /root/.android
echo "=== SSH public key (add it to router / NAS / Mac / Dynabook) ==="
cat /data/ssh/id_ed25519.pub
echo "================================================================"
( set +e; while true; do sleep 300; cp /app/workspace/notes.md /data/notes.md 2>/dev/null; cp /root/.ssh/known_hosts /data/known_hosts 2>/dev/null; done ) &
# Claude Code: the image build reuses its cached npm layer, so it stayed on the version of the first build
# (the owner noticed, 2026-12-10). Bring it to the latest at every start and once a day, in the background.
# kept in /data so a restart (every self-update) reuses it: the image keeps its first version, and installing again at
# each start downloaded Claude Code every time on the metered line (the owner's data ran out)
export NPM_CONFIG_PREFIX=/data/npm-global PATH=/data/npm-global/bin:$PATH
( set +e   # set -e above would end this loop at the first failed command (DNS drop)
  while true; do
    # only when there is a newer one: a full install every day costs the house's metered data
    want=$(npm view @anthropic-ai/claude-code version 2>/dev/null)
    have=$(claude --version 2>/dev/null | awk '{print $1}')
    [ -n "$want" ] && [ "$want" != "$have" ] && npm install -g @anthropic-ai/claude-code@latest > /tmp/cc-update.log 2>&1
    echo "$(date '+%F %T') $(claude --version 2>&1 | head -1)" > /data/cc_version
    sleep 86400
  done ) &
exec python3 -u /app/agent.py
