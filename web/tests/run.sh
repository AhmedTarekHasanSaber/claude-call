#!/bin/sh
# Headless checks of the phone UI (Playwright + Chromium): each test fakes the NAS answers and the phone bridge,
# serves web/ from disk (route.js, no server), clicks through one page and must end with «no errors».
# Screenshots go to the temp folder as cc-*.png. Run: sh web/tests/run.sh
cd "$(dirname "$0")" || exit 1
fail=0
for t in *_ui.js; do
  out=$(timeout 120 node "$t" 2>&1); last=$(printf '%s\n' "$out" | tail -1)
  if [ "$last" = "no errors" ]; then echo "ok    $t"; else echo "FAIL  $t"; printf '%s\n' "$out" | tail -5 | sed 's/^/      /'; fail=1; fi
done
exit $fail
