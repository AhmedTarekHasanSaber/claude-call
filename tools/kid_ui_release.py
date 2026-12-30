#!/usr/bin/env python3
"""Release a young one's app SCREEN through the house (Dec 30, his core rule: updates through the screen, APKs only when
truly needed). Run it AFTER the app's own tests pass, from the repo's root:
    python3 tools/kid_ui_release.py koky-phone [--min N]
It writes <app>/ui.json: every served file with its repo path and sha256 as they are NOW. The house (home-agent/kid_ui.py)
serves only a set whose every file still matches, so another project's later change to a shared file (farida/pal, face.js,
live.js) reaches her phone only when this app's thread tests it and runs this again. --min = the lowest APK versionCode
this screen works with (a page that calls a new native bridge method needs the APK that has it); it is kept otherwise."""
import hashlib, json, os, sys
app = sys.argv[1].rstrip("/")
fp = os.path.join(app, "ui.json")
m = json.load(open(fp))
low = int(sys.argv[sys.argv.index("--min") + 1]) if "--min" in sys.argv else int(m.get("min") or 0)
files = {}
for path, it in m["files"].items():
    src = it["src"] if isinstance(it, dict) else it
    files[path] = {"src": src, "sha256": hashlib.sha256(open(src, "rb").read()).hexdigest()}
json.dump({"_": m.get("_", ""), "min": low, "files": files}, open(fp, "w"), ensure_ascii=False, indent=1)
print(f"{fp}: {len(files)} files, min {low}")
