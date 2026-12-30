#!/usr/bin/env python3
"""ONE version number for every Farida app (he said Dec 30 «وحد ال version number فكل ال apps بلا استثناء»).
Prints the number the next build of ANY app takes: one above the highest versionCode of all the apps in dist/.
Use it as both versionCode and versionName; never number an app on its own."""
import glob, json, os
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dist")
print(max(int(json.load(open(f)).get("versionCode") or 0) for f in glob.glob(os.path.join(d, "*version.json"))) + 1)
