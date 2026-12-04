#!/bin/sh
# Persist SSH keys/config and Claude login in /data (a volume), then start the agent.
set -e
mkdir -p /data/ssh /data/claude /root/.ssh
[ -f /data/ssh/id_ed25519 ] || ssh-keygen -q -t ed25519 -N "" -C "claude-home-agent" -f /data/ssh/id_ed25519
cp /data/ssh/id_ed25519 /data/ssh/id_ed25519.pub /root/.ssh/ && chmod 600 /root/.ssh/id_ed25519
[ -f /data/ssh/config ] || cat > /data/ssh/config <<CFG
Host router
  HostName 192.168.3.1
  User admin
Host nas
  HostName 192.168.3.123
  User root
Host mac
  HostName mac.local
  User CHANGE_ME
Host dynabook
  HostName dynabook.local
  User CHANGE_ME
Host *
  IdentityFile /root/.ssh/id_ed25519
  StrictHostKeyChecking accept-new
  ConnectTimeout 8
CFG
cp /data/ssh/config /root/.ssh/config
[ -f /data/known_hosts ] && cp /data/known_hosts /root/.ssh/known_hosts
# keep Claude's notes and sessions between restarts
[ -f /data/notes.md ] && cp /data/notes.md /app/workspace/notes.md
ln -sfn /data/claude /root/.claude
echo "=== SSH public key (add it to router / NAS / Mac / Dynabook) ==="
cat /data/ssh/id_ed25519.pub
echo "================================================================"
( while true; do sleep 300; cp /app/workspace/notes.md /data/notes.md 2>/dev/null; cp /root/.ssh/known_hosts /data/known_hosts 2>/dev/null; done ) &
exec python3 -u /app/agent.py
