#!/bin/sh
# One-time move of the private home config out of the image, into data/ (not in Git).
# Run on the NAS in this folder BEFORE `docker compose up -d --build`, while the old claude-home container still runs:
#   - the device table from its CLAUDE.md  -> data/devices.md
#   - its ssh config                       -> data/ssh/config
# Files that already exist in data/ are left as they are. The copy runs inside the container,
# so it writes to /data (= ./data here) as the container's own user: no sudo needed.
set -e
C=claude-home
if ! docker ps --format '{{.Names}}' | grep -qx "$C"; then
  echo "container $C is not running: nothing to migrate (fill data/devices.md and data/ssh/config from the .example files)"
  exit 1
fi
docker exec -i "$C" sh -s <<'IN'
set -e
mkdir -p /data/ssh
if [ -s /data/devices.md ]; then
  echo "data/devices.md already exists: kept"
else
  # old image: the table sits between "## الأجهزة" and the next "## " heading
  awk '/^## الأجهزة/ { on = 1 } on && /^## / && !/^## الأجهزة/ { exit } on { print }' /app/workspace/CLAUDE.md > /data/devices.md.new
  if grep -q '^|' /data/devices.md.new && ! grep -q 'devices.example.md' /data/devices.md.new; then
    mv /data/devices.md.new /data/devices.md
    echo "data/devices.md: $(grep -c '^|' /data/devices.md) table lines copied from the running container"
  else
    rm -f /data/devices.md.new
    echo "WARNING: no device table found in the running container's CLAUDE.md: copy devices.example.md to data/devices.md and fill it"
  fi
fi
if [ -s /data/ssh/config ]; then
  echo "data/ssh/config already exists: kept ($(grep -c '^Host ' /data/ssh/config) hosts)"
elif [ -s /root/.ssh/config ]; then
  cp /root/.ssh/config /data/ssh/config
  echo "data/ssh/config: copied from the running container"
else
  echo "WARNING: no ssh config in the running container: data/ssh/config will start from ssh_config.example"
fi
IN
