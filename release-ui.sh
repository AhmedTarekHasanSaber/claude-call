#!/usr/bin/env bash
# Bump web/manifest.json version so installed apps download the new UI. Then commit & push.
set -e
cd "$(dirname "$0")"
python3 - <<'PY'
import json, os
m = json.load(open("web/manifest.json"))
m["version"] += 1
m["files"] = sorted(os.path.relpath(os.path.join(r, f), "web") for r, _, fs in os.walk("web") for f in fs if f != "manifest.json" and not r.startswith("web/tests"))   # the phone doesn't need the tests
json.dump(m, open("web/manifest.json", "w"), ensure_ascii=False, indent=2)
print("UI version", m["version"])
PY
