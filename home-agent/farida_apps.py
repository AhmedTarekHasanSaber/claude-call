# The tablet's other apps (Dec 23, he said: «نزل plex علي التابلت عشان لو العيال عايزه تتفرج علي فيلم عليه و شوف البرامج المهمه
# نزلها برضو / بس خلي بالك مفيش google play عشان ده تابلت هواوي / انت نزلها apk و ابعتها و سطبها عالتاب»).
# A Huawei tablet has no Google Play, so Farida, the tablet's owner app, takes each app from its own maker and installs it with
# no tap (Apps.java). This part only says WHICH version and FROM WHERE:
#  - the files never pass through the NAS or its disks: the tablet downloads them straight from the maker (he said Dec 13: the
#    NVMe first);
#  - what may be installed at all is compiled into the tablet's app: each package with its maker's signature. Whoever answered
#    in the NAS's place could not put another app on it, only name another version of the same maker;
#  - an app he doesn't want goes with «house farida apps off <id>»: the tablet takes it away again if she put it there.
# How each was chosen (tried on an Android 10 without Google): Plex from Plex's own server (10.28: since then a film from home plays
# without a purchase), Shahid's edition for Huawei from Huawei's own store, VLC from videolan.org, Prime Video from a mirror (Amazon
# gives no direct file; Amazon's signature is what counts), GCompris (learning games for children, free, no ads) from F-Droid.
# YouTube's app doesn't open without Google, so its own site opens full screen instead (WebActivity), with YouTube's restricted mode on.
import json, os, re, threading, time, urllib.request

FILE = os.environ.get("FARIDA_APPS_FILE", "/data/farida_apps.json")   # {"off": [ids]}: written only when he changes it
STORE = "https://appgallery.cloud.huawei.com/appdl/"
# id, name, package, the least version (an older one there is updated; a store's link gives its newest), MB to download, where from
APPS = [
    {"id": "plex", "name": "بليكس", "pkg": "com.plexapp.android", "code": 968939282, "ver": "10.28.0", "mb": 66,
     "url": "https://downloads.plex.tv/Kepler/kepler-arm64-v8a-googlePlay-10.28.0.3441-367a93b4.apk",
     "sha": "371e831d87309279ac78c4d85e82282adc66873c2d79d386a1666b14b8f57acc"},
    {"id": "youtube", "name": "يوتيوب", "web": "https://m.youtube.com/"},
    {"id": "shahid", "name": "شاهد", "pkg": "net.mbc.shahid.hms", "code": 1023, "ver": "2.8.0", "mb": 51, "url": STORE + "C112655457"},
    {"id": "prime", "name": "برايم فيديو", "pkg": "com.amazon.avod.thirdpartyclient", "code": 485004147, "ver": "3.0.485", "mb": 184, "find": "mirror",
     "sha": "a0b31054c7edbc32c8ec793c9ead83cc2021abbf2c9895285d33c31a019546f4"},
    {"id": "games", "name": "ألعاب وتعليم", "pkg": "net.gcompris.full", "code": 260201, "ver": "26.2", "mb": 77,
     "url": "https://f-droid.org/repo/net.gcompris.full_260201.apk", "sha": "4524fd1e400d680836bb9096be33b4cd61ebd345c17b8c45f4d1982cb3121bec"},
    {"id": "vlc", "name": "VLC", "pkg": "org.videolan.vlc", "code": 13070106, "ver": "3.7.1", "mb": 46,
     "url": "https://download.videolan.org/pub/videolan/vlc-android/3.7.1/VLC-Android-3.7.1-arm64-v8a.apk",
     "sha": "bea9ea0cdecfd8f461ef305d2afe5d1ac1459cfb9156acce2f615788a486de74"},
]
IDS = [a["id"] for a in APPS]
_lock = threading.Lock()
_asking = threading.Lock()
S = {"off": None, "again": 0, "links": {}, "asked": 0.0, "said": "", "said_at": 0.0}
_hooks = {"diag": lambda m: None, "report": lambda: ("", None), "plex": lambda: None}

def setup(diag=None, report=None, plex=None):
    """report() → (what the tablet last said of her apps, how long ago); plex() → his server's own word about its subscription"""
    for k, f in (("diag", diag), ("report", report), ("plex", plex)):
        if f: _hooks[k] = f

def _off():
    """what he said «off» of; None = the file is there and can't be read now: then nobody is told a list at all (a busy disk after a
    start of the NAS must not bring back an app he took away). Asked again the next time"""
    if S["off"] is None:
        try:
            with open(FILE) as f: S["off"] = [x for x in json.load(f)["off"] if x in IDS]
        except FileNotFoundError: S["off"] = []
        except (OSError, ValueError, TypeError, KeyError) as e:
            if S["said"] != str(e)[:60]: S["said"] = str(e)[:60]; _hooks["diag"]("farida apps: his list can't be read: " + S["said"])
            return None
    return S["off"]

def names():
    """for «أماكني»: the apps a person's Farida can show, each a switch of its own there"""
    return [{"id": a["id"], "name": a["name"]} for a in APPS if a["id"] not in (_off() or [])]

def version():
    """changes when the list does: her page reads it with her settings (every 20 s) and the tablet looks again. "" = not known now"""
    if _off() is None: return ""
    on = [f"{a['id']}{a.get('code', '')}" for a in APPS if a["id"] not in _off()]
    return f"{sum(ord(c) * (i + 1) for i, c in enumerate(''.join(on))) % 100000}.{S['again']}"

# ---- Prime Video: Amazon gives no direct file and Huawei's store hasn't got it. The mirror's own app asks its catalogue; the links it
#      gives live a short while, so one is looked for only when the tablet is about to download
MIRROR = "https://api.pureapk.com/m/v3/cms/app_version?hl=en-US&package_name="
MIRROR_H = {"x-cv": "3172501", "x-sv": "29", "x-abis": "arm64-v8a,armeabi-v7a,armeabi", "x-gp": "1", "User-Agent": "Dalvik/2.1.0 (Linux; U; Android 10)"}

def links_in(raw, pkg):
    """the catalogue's answer (a binary list) → [(version code, link)] of whole APK files, newest first; never a split one (XAPK)"""
    import base64
    out = {}
    for m in re.finditer(r"(X?)APKJ..(https://[-a-zA-Z0-9@:%._+~#=/?&]+)", raw.decode("latin1"), re.S):
        if m.group(1): continue
        url = m.group(2); host = re.match(r"https://([^/]+)/", url)
        if not host or not re.search(r"(^|\.)(pureapk|apkpure|winudf)\.(com|net)$", host.group(1)): continue
        code = 0
        n = re.search(r"/APK/([A-Za-z0-9_\-]{12,})", url)
        if n:   # (the file's name is in the link: «<package>_<version code>_<hash>»)
            try: name = base64.urlsafe_b64decode(n.group(1) + "=" * (-len(n.group(1)) % 4)).decode("latin1")
            except ValueError: name = ""
            v = re.match(re.escape(pkg) + r"_(\d+)_", name); code = int(v.group(1)) if v else 0
        v = re.search(r"[?&]versionCode=(\d+)", url)
        if v: code = int(v.group(1))
        if code and code not in out: out[code] = url
    return sorted(out.items(), reverse=True)

def pick(l, code):
    """the very file that was tried first; else a newer one for the same processor (Amazon's codes end alike for one kind: …47)"""
    return next(((c, u) for c, u in l if c == code), None) or next(((c, u) for c, u in l if c > code and c % 100 == code % 100), None)

def link(aid, now=None):
    """→ {"id", "url", "sha" (when the very file is known), "why" (no link)}. One that is looked for is kept 20 min"""
    a = next((x for x in APPS if x["id"] == aid and aid not in (_off() or [])), None)
    if not a or a.get("web"): return {"id": str(aid)[:12], "url": "", "sha": "", "why": "no such app"}
    if a.get("url"): return {"id": aid, "url": a["url"], "sha": a.get("sha", ""), "why": ""}
    now = now or time.time()
    with _asking:   # (one question at a time to the mirror; his orders never wait for it)
        k = S["links"].get(aid)
        if k and now - k[0] < (1200 if k[1]["url"] else 300): return k[1]
        d = {"id": aid, "url": "", "sha": "", "why": ""}
        try:
            with urllib.request.urlopen(urllib.request.Request(MIRROR + a["pkg"], headers=MIRROR_H), timeout=12) as r:
                raw, end = b"", time.monotonic() + 25
                while len(raw) < 4 << 20:   # (a slow answer, a few bytes at a time, ends too)
                    b = r.read1(1 << 16)
                    if not b: break
                    raw += b
                    if time.monotonic() > end: raise TimeoutError("too slow")
            l = links_in(raw, a["pkg"])
            p = pick(l, a["code"])
            if p: d.update(url=p[1], sha=a.get("sha", "") if p[0] == a["code"] else "")
            else: d["why"] = f"the mirror has no file for {a['code']} ({len(l)} others)"
        except Exception as e: d["why"] = "the mirror: " + str(e)[:80]
        S["links"][aid] = (now, d)
        if d["why"]: _hooks["diag"]("farida apps: " + aid + ": " + d["why"])
        return d

def out(url="", now=None):
    """GET /farida/apps.json for the paired tablet: the list, what must go, and with ?url=<id> that app's link too. None = not known now (503)"""
    S["asked"] = now or time.time()
    if _off() is None: return None
    d = {"v": version(), "apps": [{k: v for k, v in a.items() if k in ("id", "name", "pkg", "code", "ver", "mb", "web")} for a in APPS if a["id"] not in _off()],
         "off": [a["id"] for a in APPS if a["id"] in _off()]}
    if url: d["link"] = link(url, now)
    return d

SHORT = {"plex": "pl", "shahid": "sh", "prime": "pr", "games": "gc", "vlc": "vl"}   # as the tablet's report names them (Apps.word: 40 letters at most)
WORDS = {"on": "installed", "gone": "removed by hand", "no": "not yet", "wait": "waiting", "inst": "installing", "ask": "Android asks on the tablet", "err": "failed"}

def told(raw):
    """«pl.on sh.40% pr.no gc.err vl.wait» → {"plex": "installed", "shahid": "40%", ...}"""
    d, back = {}, {v: k for k, v in SHORT.items()}
    for m in re.finditer(r"\b(pl|sh|pr|gc|vl)\.(\d{1,3}%|on|gone|no|wait|inst|ask|err)(?![a-z])", str(raw or "")): d[back[m.group(1)]] = WORDS.get(m.group(2), m.group(2))
    return d

def view():
    """for his phone and for me: every app, and how it stands on the tablet"""
    raw, ago = _hooks["report"](); t = told(raw); off = _off() or []
    return {"v": version(), "ago_s": ago, "apps": [{"id": a["id"], "name": a["name"], "on": a["id"] not in off,
            "state": "site" if a.get("web") else t.get(a["id"], "")} for a in APPS]}

def cmd(what):
    """house farida apps [off <id> | on <id> | again]"""
    w = str(what or "").split()
    if w and w[0] in ("off", "on"):
        ids = [x for x in w[1:] if x in IDS]
        if not ids: return "which one: " + ", ".join(IDS)
        with _lock:
            off = [x for x in (_off() or []) if x not in ids] + (ids if w[0] == "off" else []); S["off"] = off   # (a file that can't be read is written new)
            tmp = FILE + ".tmp"
            with open(tmp, "w") as f: json.dump({"off": off}, f)
            os.replace(tmp, FILE)
        return f"{' '.join(ids)}: {w[0]}; the tablet hears of it within half a minute"
    if w and w[0] == "again":
        S["again"] += 1; S["links"].clear()
        return "the tablet looks again now (what failed too)"
    if w: return "apps [off <id> | on <id> | again]: " + ", ".join(IDS)
    d = view(); d["list_asked_ago_s"] = int(time.time() - S["asked"]) if S["asked"] else None
    try: d["plex_pass"] = _hooks["plex"]()
    except Exception as e: d["plex_pass"] = "?: " + str(e)[:60]
    return json.dumps(d, ensure_ascii=False)
