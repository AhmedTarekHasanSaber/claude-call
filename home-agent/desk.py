#!/usr/bin/env python3
"""The owner's office desk (TarekDesk portal), from the NAS.

    python3 /app/desk.py status            where it is, which mode, online or not
    python3 /app/desk.py stop | ping | unfreeze | restart | json
    python3 /app/desk.py mode WORKING      ARRIVING | WORKING | AWAY | FAVORITE: picks the target only, the desk does not move
    python3 /app/desk.py go ARRIVING       moves it to that mode's saved height (or `go 110` for a height in cm, 68-133),
                                           through the portal's own START (its limits apply), and waits until it stops

It goes through the owner's own portal API, the same as its web page; the portal keeps its own rules
(it refuses START unless the desk's supervised remote trial is on, and caps the travel). The portal address and login stay on the NAS only, in /data/desk.json:
    {"url": "https://...", "username": "admin", "password": "...", "aio_user": "...", "aio_key": "..."}
ARRIVING / WORKING / AWAY go out the way his MacroDroid sends them (the preset name on the tarekdesk-command feed);
a height in cm goes through the portal's START.
"""
import http.client, json, os, socket, ssl, sys, time, urllib.parse, urllib.request, urllib.error

CONF = os.environ.get("DESK_CONF", "/data/desk.json")
MOTION = os.environ.get("DESK_MOTION", "/data/desk_motion.json")   # what the desk really does: learned from every move
MODES = {"ARRIVING": "وضع الوصول", "WORKING": "وضع الشغل", "AWAY": "وضع المشي", "FAVORITE": "المفضّل"}


# The home internet can't reach the site's own (regional) addresses, the cloud can (seen 2026-12-09). Netlify's global
# load balancers serve every Netlify site by name, so the same request goes there, with the same name and certificate.
NETLIFY_LB = ["75.2.60.5", "99.83.231.61"]
VIA = "/data/desk_via"   # the address that worked last, kept between runs: each run is a new process, and trying the
                         # unreachable one first cost 12 s per call, so login + state passed the agent's 30 s (2026-12-10)
try: _via = [open(VIA).read().strip() or None]
except OSError: _via = [None]


def _send(ip, base, path, data, h, method):
    u = urllib.parse.urlsplit(base)
    ctx = ssl.create_default_context()
    raw = socket.create_connection((ip or u.hostname, u.port or 443), timeout=6)
    conn = http.client.HTTPSConnection(u.hostname, u.port or 443, timeout=20, context=ctx)
    conn.sock = ctx.wrap_socket(raw, server_hostname=u.hostname)   # the certificate is still checked against the site's name
    conn.request(method, path, body=data, headers=h)
    r = conn.getresponse(); body = r.read(); conn.close()
    try: return r.status, json.loads(body or b"{}")
    except ValueError: return r.status, {}


def call(base, path, body=None, token=None):
    h = {"content-type": "application/json", "origin": base, "x-desk-request": "1", "sec-fetch-site": "same-origin"}
    if token: h["authorization"] = "Bearer " + token
    data = None if body is None else json.dumps(body).encode()
    method = "GET" if body is None else "POST"
    err = None
    for ip in dict.fromkeys([_via[0], None, *NETLIFY_LB]):
        try:
            res = _send(ip, base, path, data, h, method)
            if ip != _via[0]:
                _via[0] = ip
                try: open(VIA, "w").write(ip or "")
                except OSError: pass
            return res
        except (OSError, http.client.HTTPException) as e: err = e   # unreachable from here: the next address
    raise SystemExit(f"مش قادر أوصل لبوابة المكتب من البيت ({err})")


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
             "واقف" if s.get("mode") == "idle" else "واقف على عطل" if s.get("mode") == "fault" else f"بيتحرك ({s.get('mode')})",
             f"الوضع {MODES.get(s.get('preset'), s.get('preset'))} وهدفه {s.get('tgt')} سم",
             "البلوتوث متوصل بالمكتب" if s.get("ble") else "البلوتوث مش متوصل بالمكتب"]
    if s.get("fault"): parts.append(f"فيه عطل: {s.get('faultReason') or s.get('fault')}")
    return "، ".join(parts) + f" (من {age} ثانية)"


def _med(xs):
    xs = sorted(xs); return round(xs[len(xs) // 2], 2) if xs else None

def motion():
    """The desk's movement as seen on its last moves: speed up and down (cm/s) and the seconds from the command to the first move."""
    try: m = json.load(open(MOTION))
    except (OSError, ValueError): m = {}
    return {"up": _med(m.get("up", [])), "down": _med(m.get("down", [])), "delay": _med(m.get("delay", [])), "n": len(m.get("moves", []))}

def learn(t_post, h0, samples):
    """samples: [(time the desk sent it, height, mode)] from the command until it stopped. The desk sends its height only
    before and after a move (seen 2026-12-09: «moving» with the old height all the way), so the move is timed by its mode:
    from the first «moving» (or a new height) to the first «idle» after it. Keeps the last 12 of each."""
    t1 = next((t for t, h, md in samples if (md and md not in ("idle", "fault")) or abs(h - h0) > 0.3), None)
    if t1 is None: return None
    t2, h2 = next(((t, h) for t, h, md in samples if t > t1 and md == "idle"), (None, None))
    if t2 is None or abs(h2 - h0) < 2 or t2 - t1 < 1: return None
    sp = abs(h2 - h0) / (t2 - t1)
    if not 0.5 < sp < 10: return None
    delay = max(0.0, t1 - t_post)   # a reading is ~1 s apart: it can land a hair before the command (seen -0.1)
    try: m = json.load(open(MOTION))
    except (OSError, ValueError): m = {}
    d = "up" if h2 > h0 else "down"
    m[d] = (m.get(d, []) + [round(sp, 3)])[-12:]
    if 0 <= delay < 40: m["delay"] = (m.get("delay", []) + [round(delay, 2)])[-12:]
    m["moves"] = (m.get("moves", []) + [{"at": int(t_post), "from": h0, "to": h2, "speed": round(sp, 3), "delay": round(delay, 2), "secs": round(t2 - t1, 1), "n": len(samples)}])[-30:]
    try:
        with open(MOTION + ".tmp", "w") as f: json.dump(m, f)
        os.replace(MOTION + ".tmp", MOTION)
    except OSError: pass
    return sp, delay

def command(base, tok, action, value=None):
    st, j = call(base, "/api/public/desk/command", {"action": action, "value": value, "clientTs": int(time.time() * 1000)}, tok)
    if st not in (200, 202): raise SystemExit(f"الأمر {action} اترفض (HTTP {st}): {j.get('error') or j.get('reasons') or ''}")
    return j


def main(a):
    if not a or a[0] in ("-h", "--help"): print(__doc__); return
    base, tok = login()
    op = a[0].lower()
    if op == "status": print(describe(state(base, tok))); return
    if op == "json":   # for the app's «الأجهزة» tile
        s = state(base, tok).get("state") or {}
        print(json.dumps({"h": s.get("h"), "mode": s.get("mode"), "tgt": s.get("tgt"), "sr": s.get("sr"), "fault": s.get("faultReason") or s.get("fault") or "",
                          "preset": s.get("preset"), "ble": bool(s.get("ble")), "targets": s.get("targets") or {}, "motion": motion()})); return
    if op == "unfreeze":   # clears a stop-latched fault (NO_PROGRESS_STOP_CONFIRMED…) so the next move is accepted
        command(base, tok, "UNFREEZE", {"confirm": True}); time.sleep(4)
        print("بعت شيل العطل. " + describe(state(base, tok))); return
    if op == "restart":   # the portal's own «Restart ESP» (RESTART_MODULE): the desk's module restarts once it is standing still
        command(base, tok, "RESTART_MODULE", {"confirm": True})
        time.sleep(45)   # it drops off the portal and comes back
        print("بعت ريستارت لموديول المكتب. " + describe(state(base, tok))); return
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
    if op == "go" and len(a) > 1:
        s = state(base, tok).get("state") or {}
        if not s: raise SystemExit("المكتب مش باعت حالته دلوقتي، مش هحرّكه")
        targets = s.get("targets") or {}
        p = a[1].upper()
        c = json.load(open(CONF, encoding="utf-8"))
        def legacy(p, cm):
            # the way the owner moves it himself (his MacroDroid): the preset's name on the legacy command feed
            u = f"https://io.adafruit.com/api/v2/{c['aio_user']}/feeds/tarekdesk-command/data"
            req = urllib.request.Request(u, data=json.dumps({"value": p}).encode(), method="POST",
                                         headers={"X-AIO-Key": c["aio_key"], "content-type": "application/json"})
            t_post = time.time()
            try:
                with urllib.request.urlopen(req, timeout=20) as r:
                    if r.status not in (200, 201): raise SystemExit(f"Adafruit رفض الأمر (HTTP {r.status})")
            except urllib.error.HTTPError as e: raise SystemExit(f"Adafruit رفض الأمر (HTTP {e.code})")
            except OSError as e: raise SystemExit(f"مش قادر أوصل لـ Adafruit ({e})")
            print(f"@posted {t_post:.2f} " + json.dumps(motion()), flush=True)   # the app starts drawing the move from here
            h0, last, seen = s.get("h"), s, {}
            while time.time() - t_post < 75:   # until it stops: a reading every second, each with the time the desk read it
                time.sleep(1)
                last = state(base, tok).get("state") or last
                at = (last.get("receivedAt") or last.get("ts") or 0) / 1000
                if at and last.get("h") is not None: seen[at] = (float(last["h"]), last.get("mode") or "")
                if last.get("mode") == "fault" or last.get("fault"): break
                went = any(md in ("moving", "up", "down") or (isinstance(h0, (int, float)) and abs(h - h0) > 0.3) for h, md in seen.values())
                if last.get("mode") == "idle" and (last.get("sr") in (0, None)) and time.time() - t_post > (8 if went else 30): break   # a slow start: don't take the old idle for the end
            if isinstance(h0, (int, float)):
                got = learn(t_post, float(h0), [(t, h, md) for t, (h, md) in sorted(seen.items())])
                if not got: print("@learned nothing: " + json.dumps([(round(t - t_post, 1), h, md) for t, (h, md) in sorted(seen.items())][:40]), flush=True)
                if got: print(f"@learned speed {got[0]:.2f} cm/s, starts after {got[1]:.1f} s", flush=True)
            h = last.get("h")
            print(f"المكتب وقف على {h} سم بعطل: {last.get('faultReason') or last.get('fault')}." if last.get("mode") == "fault" or last.get("fault")
                  else f"بعت {MODES.get(p, p)} ({cm} سم)، والمكتب دلوقتي على {h} سم" + (" وواقف." if last.get("mode") == "idle" else " ولسه بيتحرك."))
        if p in MODES and c.get("aio_key"):
            legacy(p, targets.get(p)); return
        if p not in MODES and c.get("aio_key"):
            # a height of his own: FAVORITE's saved height becomes it, then FAVORITE on the same feed his MacroDroid uses
            try: cm = round(float(a[1].replace("،", ".").replace(",", ".")), 2)
            except ValueError: raise SystemExit("الارتفاع لازم يبقى رقم بالسنتي (68 لـ 133) أو اسم وضع")
            if not 68 <= cm <= 133: raise SystemExit("الارتفاع لازم يبقى بين 68 و133 سم")
            command(base, tok, "SET_TARGET", {"preset": "FAVORITE", "heightCm": cm})
            for _ in range(8):
                time.sleep(2)
                s = state(base, tok).get("state") or s
                f = (s.get("targets") or {}).get("FAVORITE")
                if isinstance(f, (int, float)) and abs(f - cm) < 0.05: break
            else: raise SystemExit(f"المكتب ماقبلش الارتفاع الجديد ({cm} سم) للمفضّل")
            legacy("FAVORITE", cm); return
        if p in MODES:
            cm = targets.get(p)
            if not isinstance(cm, (int, float)): raise SystemExit(f"مش لاقي ارتفاع {MODES[p]} المتسجّل")
        else:
            try: cm = round(float(a[1].replace("،", ".").replace(",", ".")), 1)
            except ValueError: raise SystemExit("الارتفاع لازم يبقى رقم بالسنتي (68 لـ 133) أو اسم وضع")
            if not 68 <= cm <= 133: raise SystemExit("الارتفاع لازم يبقى بين 68 و133 سم")
            # a height of his own: the preset whose saved height is closest carries it (START needs one)
            p = min(MODES, key=lambda k: abs((targets.get(k) if isinstance(targets.get(k), (int, float)) else 999) - cm))
        command(base, tok, "START", {"preset": p, "targetCm": cm})
        t0, last = time.time(), s
        time.sleep(3)
        while time.time() - t0 < 75:   # until it stops
            last = state(base, tok).get("state") or last
            if last.get("mode") == "fault" or last.get("fault"): break
            if last.get("mode") == "idle" and (last.get("sr") in (0, None)): break
            time.sleep(2)
        h = last.get("h")
        print(f"المكتب اتحرك لـ {cm} سم ({MODES.get(p, p)}) ووقف على {h} سم." if last.get("mode") == "idle"
              else f"المكتب وقف على {h} سم بعطل: {last.get('faultReason') or last.get('fault')}." if last.get("mode") == "fault" or last.get("fault")
              else f"المكتب لسه بيتحرك (دلوقتي {h} سم، الهدف {cm})." + ("" if not last.get("fault") else f" فيه عطل: {last.get('faultReason') or last.get('fault')}"))
        return
    raise SystemExit("استخدم: status | json | unfreeze | stop | ping | mode <ARRIVING|WORKING|AWAY|FAVORITE> | go <mode|cm>")


if __name__ == "__main__":
    main(sys.argv[1:])
