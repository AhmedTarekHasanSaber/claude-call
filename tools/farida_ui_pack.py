#!/usr/bin/env python3
"""Farida's screen (the tablet and the car) as a bundle the house gives her, so a change to her page needs no APK.

He said Dec 30 (CLAUDE.md, APKs as rare as possible): «أي ابديت مش محتاج إن احنا نعدل النسخة بالكامل ويبقى تعديلات في
الواجهة يتعمل». The page's own text files (js / html / css / json / svg) of farida/app/src/main/assets go into
dist/farida-ui.zip; the big ones (the models, wasm, fonts, sounds, pictures) stay in the APK only.
dist/farida-ui.json says {versionCode: the bundle's number, sha256, size, files, native_min}: the house takes it like
an app's update (agent.py dist_sync_once) and gives it on /dist/ at home and /farida/ui.json + /farida/ui.zip
(her key, home Wi-Fi or Tailscale); a young one's phone (-Pkid) takes the same one. She takes a bundle only when it is
SIGNED with the key her own APK is signed with (`sig`: anybody on a Wi-Fi can answer in the house's place, and the
sha256 comes from the same answer), when its number is above the one her APK was made with, and when her build is at
least native_min; she falls back to the page inside the APK when the bundle fails (UiPack.java).
Needs CC_KEYSTORE and CC_KEYSTORE_PASS, as an APK does. The voice's three files (web/app) go in too, under voice/, as
the APK holds them. Run the page's tests BEFORE it, and `--min N` when the page calls something native new in build N.

  python3 tools/farida_ui_pack.py            build it (a new number only when a file changed)
  python3 tools/farida_ui_pack.py --check    0 = dist/ already holds today's page, 1 = it needs building
The zip is made the same way every time (sorted names, one fixed date), so the same files give the same sha256.
"""
import base64, hashlib, io, json, os, subprocess, sys, tempfile, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "farida", "app", "src", "main", "assets")
DIST = os.path.join(ROOT, "dist")
ZIP, INFO = os.path.join(DIST, "farida-ui.zip"), os.path.join(DIST, "farida-ui.json")
KINDS = (".js", ".html", ".css", ".json", ".svg")
SKIP_DIRS = ("vendor",)   # the models' runtimes: they come with the APK
MAX_FILE = 1_500_000      # (one text file bigger than this stays in the APK)
NATIVE_MIN = 0            # the first tablet build with UiPack.java: set by its release (0 = not shipped yet: no tablet takes it)
VOICE = ("live.js", "voice-core.js", "config.json")   # (farida/app/build.gradle copyVoiceCore)
DATE = (2026, 12, 30, 0, 0, 0)


def files():
    out = []
    for d, ds, fs in os.walk(ASSETS):
        ds[:] = sorted(x for x in ds if os.path.relpath(os.path.join(d, x), ASSETS).split(os.sep)[0] not in SKIP_DIRS)
        for f in sorted(fs):
            p = os.path.join(d, f)
            if f.endswith(KINDS) and os.path.getsize(p) <= MAX_FILE: out.append(os.path.relpath(p, ASSETS).replace(os.sep, "/"))
    return sorted(out + ["voice/" + f for f in VOICE])


def src(n): return os.path.join(ROOT, "web", "app", n[6:]) if n.startswith("voice/") else os.path.join(ASSETS, n)


def said(v, sha, nm): return f"farida-ui|{v}|{sha}|{nm}"   # what is signed (UiPack.java makes the same words)


def sign(text):
    """RSA / SHA-256 with the APKs' own key; the key is only ever in a private temporary folder, gone after"""
    ks, pw = os.environ.get("CC_KEYSTORE"), os.environ.get("CC_KEYSTORE_PASS")
    if not ks or not pw: sys.exit("CC_KEYSTORE and CC_KEYSTORE_PASS are needed: a bundle nobody signed is never taken")
    with tempfile.TemporaryDirectory() as d:
        os.chmod(d, 0o700); p = os.path.join(d, "k.p12"); run = lambda *a, **k: subprocess.run(a, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE, **k).stdout
        run("keytool", "-importkeystore", "-srckeystore", ks, "-srcstorepass:env", "CC_KEYSTORE_PASS", "-srcalias", "claudecall", "-srckeypass:env", "CC_KEYSTORE_PASS",
            "-destkeystore", p, "-deststoretype", "PKCS12", "-deststorepass:env", "CC_KEYSTORE_PASS", "-destkeypass:env", "CC_KEYSTORE_PASS")
        pem = run("openssl", "pkcs12", "-in", p, "-nocerts", "-nodes", "-passin", "env:CC_KEYSTORE_PASS")
        kf = os.path.join(d, "k.pem")
        with open(os.open(kf, os.O_WRONLY | os.O_CREAT, 0o600), "wb") as f: f.write(pem)
        return base64.b64encode(run("openssl", "dgst", "-sha256", "-sign", kf, input=text.encode())).decode()


def build_zip(names):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for n in names:
            i = zipfile.ZipInfo(n, DATE); i.compress_type = zipfile.ZIP_DEFLATED; i.external_attr = 0o644 << 16
            with open(src(n), "rb") as f: z.writestr(i, f.read())
    return b.getvalue()


def held():
    try: return json.load(open(INFO))
    except (OSError, ValueError): return {}


def main(argv):
    names = files()
    if "index.html" not in names: sys.exit("no index.html in " + ASSETS)
    data = build_zip(names); sha = hashlib.sha256(data).hexdigest(); h = held()
    nm = int(argv[argv.index("--min") + 1]) if "--min" in argv else int(h.get("native_min") or NATIVE_MIN)
    same = h.get("sha256") == sha and os.path.exists(ZIP) and int(h.get("native_min") or 0) == nm and h.get("sig")
    if "--check" in argv: return 0 if same else 1
    if same: print(f"farida-ui {h.get('versionCode')}: nothing changed"); return 0
    v = int(h.get("versionCode") or 0) + 1
    os.makedirs(DIST, exist_ok=True)
    with open(ZIP + ".tmp", "wb") as f: f.write(data)
    os.replace(ZIP + ".tmp", ZIP)
    info = {"versionCode": v, "sha256": sha, "size": len(data), "files": len(names), "native_min": nm, "sig": sign(said(v, sha, nm))}
    with open(INFO, "w") as f: json.dump(info, f, ensure_ascii=False, indent=1); f.write("\n")
    print(f"farida-ui {v}: {len(names)} files, {len(data) // 1024} KB, native_min {nm}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
