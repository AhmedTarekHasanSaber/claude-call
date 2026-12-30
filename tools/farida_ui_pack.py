#!/usr/bin/env python3
"""Farida's screen (the tablet and the car) as a bundle the house gives her, so a change to her page needs no APK.

He said Dec 30 (CLAUDE.md, APKs as rare as possible): «أي ابديت مش محتاج إن احنا نعدل النسخة بالكامل ويبقى تعديلات في
الواجهة يتعمل». The page's own text files (js / html / css / json / svg) of farida/app/src/main/assets go into
dist/farida-ui.zip; the big ones (the models, wasm, fonts, sounds, pictures) stay in the APK only.
dist/farida-ui.json says {versionCode: the bundle's number, sha256, size, files, native_min}: the house takes it like
an app's update (agent.py dist_sync_once) and gives it on /dist/ at home and /farida/ui.json + /farida/ui.zip
(her key, home Wi-Fi or Tailscale). The tablet takes a bundle only when its own build is at least native_min, checks
the sha256, and falls back to the page inside the APK when the bundle fails (UiPack.java).

  python3 tools/farida_ui_pack.py            build it (a new number only when a file changed)
  python3 tools/farida_ui_pack.py --check    0 = dist/ already holds today's page, 1 = it needs building
The zip is made the same way every time (sorted names, one fixed date), so the same files give the same sha256.
"""
import hashlib, io, json, os, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "farida", "app", "src", "main", "assets")
DIST = os.path.join(ROOT, "dist")
ZIP, INFO = os.path.join(DIST, "farida-ui.zip"), os.path.join(DIST, "farida-ui.json")
KINDS = (".js", ".html", ".css", ".json", ".svg")
SKIP_DIRS = ("vendor",)   # the models' runtimes: they come with the APK
MAX_FILE = 1_500_000      # (one text file bigger than this stays in the APK)
NATIVE_MIN = 0            # the first tablet build with UiPack.java: set by its release (0 = not shipped yet: no tablet takes it)
DATE = (2026, 12, 30, 0, 0, 0)


def files():
    out = []
    for d, ds, fs in os.walk(ASSETS):
        ds[:] = sorted(x for x in ds if os.path.relpath(os.path.join(d, x), ASSETS).split(os.sep)[0] not in SKIP_DIRS)
        for f in sorted(fs):
            p = os.path.join(d, f)
            if f.endswith(KINDS) and os.path.getsize(p) <= MAX_FILE: out.append(os.path.relpath(p, ASSETS).replace(os.sep, "/"))
    return sorted(out)


def build_zip(names):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for n in names:
            i = zipfile.ZipInfo(n, DATE); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16
            with open(os.path.join(ASSETS, n), "rb") as f: z.writestr(i, f.read())
    return b.getvalue()


def held():
    try: return json.load(open(INFO))
    except (OSError, ValueError): return {}


def main(argv):
    names = files()
    if "index.html" not in names: sys.exit("no index.html in " + ASSETS)
    data = build_zip(names); sha = hashlib.sha256(data).hexdigest(); h = held()
    same = h.get("sha256") == sha and os.path.exists(ZIP)
    if "--check" in argv: return 0 if same else 1
    if same: print(f"farida-ui {h.get('versionCode')}: nothing changed"); return 0
    v = int(h.get("versionCode") or 0) + 1
    nm = int(h.get("native_min") or NATIVE_MIN)
    os.makedirs(DIST, exist_ok=True)
    with open(ZIP + ".tmp", "wb") as f: f.write(data)
    os.replace(ZIP + ".tmp", ZIP)
    info = {"versionCode": v, "sha256": sha, "size": len(data), "files": len(names), "native_min": nm}
    with open(INFO, "w") as f: json.dump(info, f, ensure_ascii=False, indent=1); f.write("\n")
    print(f"farida-ui {v}: {len(names)} files, {len(data) // 1024} KB, native_min {nm}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
