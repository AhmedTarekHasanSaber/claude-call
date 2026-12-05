#!/bin/sh
# Tells the phone a new APK is in dist/: it downloads and installs it by itself (APK 13+).
# Usage: CLAUDE_CALL_CHANNEL=<channel> ./tools-push-update.sh   (the channel is a secret: never commit it)
: "${CLAUDE_CALL_CHANNEL:?set CLAUDE_CALL_CHANNEL}"
sleep "${WAIT:-300}"   # raw.githubusercontent caches for ~5 minutes
curl -fsS -d "{\"id\":\"upd-$(date +%s)\",\"update\":true}" "https://ntfy.sh/${CLAUDE_CALL_CHANNEL}-q" >/dev/null && echo "update ping sent"
