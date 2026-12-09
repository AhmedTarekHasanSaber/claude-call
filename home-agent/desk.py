#!/usr/bin/env python3
"""The owner's office desk (TarekDesk portal), from the NAS.

    python3 /app/desk.py status            where it is, which mode, online or not
    python3 /app/desk.py stop | ping
    python3 /app/desk.py mode WORKING      ARRIVING | WORKING | AWAY | FAVORITE: picks the target only, the desk does not move

It goes through the owner's own portal API, the same as its web page; the portal keeps its own rules
(remote START is locked there). The portal address and login stay on the NAS only, in /data/desk.json:
    {"url": "https://...", "username": "admin", "password": "..."}
"""
import json, os, sys, time, urllib.request, urllib.error

CONF = os.environ.get("DESK_CONF", "/data/desk.json")
MODES = {"ARRIVING": "وضع الوصول", "WORKING": "وضع الشغل", "AWAY": "وضع المشي", "FAVORITE": "المفضّل"}


def call(base, path, body=None, token=None):
    h = {"content-type": "application/json", "origin": base, "x-desk-request": "1", "sec-fetch-site": "same-origin"}
    if token: h["authorization"] = "Bearer " + token
    req = urllib.request.Request(base + path, data=None if body is None else json.dumps(body).encode(), headers=h,
                                 method="GET" if body is None else "POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as r: return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        try: return e.code, json.loads(e.read() or b"{}")
        except ValueError: return e.code, {}


def login():
    c = json.load(open(CONF, encoding="utf-8"))
    base = c["url"].rstrip("/")
    st, j = call(base, "/api/public/desk/auth", {"username": c.get("username", "admin"), "password": c["password"]})
    if st != 200 or not j.get("token"): raise SystemExit(f"مقدرتش أدخل بوابة المكتب (HTTP {st})")
    return base, j["token"]


def state(base, tok):
    st, j = call(base, "/api/public/desk/state", token=tok)
    if st != 200: raise SystemExit(f"مقدرتش أقرا حالة المكتب (HTTP {st}: {j.get('error', '')})")
    return j


def describe(j):
    s = j.get("state")
    if not s: return "المكتب مش باعت حالته دلوقتي (أوفلاين أو الحالة قديمة)" + (f": {j.get('reason')}" if j.get("reason") else "")
    age = int(time.time() - (s.get("receivedAt") or s.get("ts") or 0) / 1000)
    parts = [f"الارتفاع {s.get('h')} سم" if s.get("h") is not None else "الارتفاع مش معروف",
             "واقف" if s.get("mode") == "idle" else f"بيتحرك ({s.get('mode')})",
             f"الوضع {MODES.get(s.get('preset'), s.get('preset'))} وهدفه {s.get('tgt')} سم",
             "البلوتوث متوصل بالمكتب" if s.get("ble") else "البلوتوث مش متوصل بالمكتب"]
    if s.get("fault"): parts.append(f"فيه عطل: {s.get('faultReason') or s.get('fault')}")
    return "، ".join(parts) + f" (من {age} ثانية)"


def command(base, tok, action, value=None):
    st, j = call(base, "/api/public/desk/command", {"action": action, "value": value, "clientTs": int(time.time() * 1000)}, tok)
    if st not in (200, 202): raise SystemExit(f"الأمر {action} اترفض (HTTP {st}): {j.get('error') or j.get('reasons') or ''}")
    return j


def main(a):
    if not a or a[0] in ("-h", "--help"): print(__doc__); return
    base, tok = login()
    op = a[0].lower()
    if op == "status": print(describe(state(base, tok))); return
    if op in ("stop", "ping"):
        command(base, tok, op.upper()); print(("بعت STOP للمكتب" if op == "stop" else "بعت PING للمكتب") + ". " + describe(state(base, tok))); return
    if op == "mode" and len(a) > 1:
        p = a[1].upper()
        if p not in MODES: raise SystemExit("الوضع لازم يبقى واحد من: " + ", ".join(MODES))
        s = state(base, tok).get("state") or {}
        tgt = (s.get("targets") or {}).get(p)   # his saved height for that mode, not the factory default
        command(base, tok, "SELECT_MODE", {"preset": p, **({"targetCm": tgt} if isinstance(tgt, (int, float)) else {})})
        time.sleep(4)
        print(f"اخترت {MODES[p]} (الهدف {tgt} سم، من غير حركة). " + describe(state(base, tok))); return
    raise SystemExit("استخدم: status | stop | ping | mode <ARRIVING|WORKING|AWAY|FAVORITE>")


if __name__ == "__main__":
    main(sys.argv[1:])
