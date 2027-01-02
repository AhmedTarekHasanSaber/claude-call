"""One person's way to work as a picture, for the bulletin (Jan 2, he said of it on the TV «الخريطه مش بتظهر»; before: «عايز خريطه تظهر الطريق مع كل اسم و لو في حاجه مش طبيعيه … ينصح بطريق مختلف»).
The lines are the house's own map's (farida_map.py); ffmpeg draws them, as it draws the bulletin's words. Kept in RAM only, shown on the home Wi-Fi only: the home is on it. No place in any log."""
import math, os, re, shutil, subprocess, tempfile

import farida_font
from farida_route import _thin

W, H = 1180, 800
BG, AREA = "111827", {"land": "111827", "water": "17344f", "green": "173229", "grey": "1a2336"}
ROAD = {1: ("26324a", 2), 2: ("33415e", 3.5), 3: ("465679", 6), 4: ("5b6c93", 8)}
LV = {"ok": "66d99a", "fast": "66d99a", "slow": "ffb648", "bad": "ff7b6b", "": "a9c7ff"}
_c = lambda rgb: f"{rgb[4:]}{rgb[2:4]}{rgb[:2]}"

def _stroke(l, w):
    """a line [(x, y)] as wide pieces, all turning the same way (a piece over another is never a hole), with round joints"""
    out, r = [], w / 2; n = 4 if w < 12 else 12
    for (x, y), (u, v) in zip(l, l[1:]):
        d = math.hypot(u - x, v - y)
        if d < .3: continue
        a, b = (v - y) / d * r, -(u - x) / d * r; out.append("m " + " l ".join(f"{p:.1f} {q:.1f}" for p, q in ((x + a, y + b), (u + a, v + b), (u - a, v - b), (x - a, y - b))))
    if w >= 5:
        for x, y in l: out.append("m " + " l ".join(f"{x + r * math.cos(t):.1f} {y + r * math.sin(t):.1f}" for t in (i * math.pi / n for i in range(2 * n))))
    return " ".join(out)

def ass(v, lv, name):
    L = []; m = v["map"]
    def draw(rgb, path, lay, tags=""): path and L.append(f"Dialogue: {lay},0:00:00.00,0:00:09.00,D,,0,0,0,,{{\\an7\\pos(0,0)\\1c&H{_c(rgb)}&{tags}\\p1}}{path}{{\\p0}}")
    def text(x, y, s, size, rgb, lay, an=5, edge=3): L.append(f"Dialogue: {lay},0:00:00.00,0:00:09.00,T,,0,0,0,,{{\\an{an}\\pos({x:.0f},{y:.0f})\\fs{size}\\1c&H{_c(rgb)}&\\3c&H{_c('0a0f1c')}&\\bord{edge}}}" + re.sub(r"[{}\\\n]", " ", s))
    for cls, *rings in m.get("areas") or []: cls != "land" and draw(AREA.get(cls, BG), " ".join("m " + " l ".join(f"{a:.1f} {b:.1f}" for a, b in zip(r[::2], r[1::2])) for r in rings if len(r) > 5), 0 if cls == "grey" else 1)
    by = {}
    for c, _, l in m.get("roads") or []: by.setdefault(c, []).append(list(zip(l[::2], l[1::2])))
    for c in sorted(by):   # (a few hundred lines an event: one endless drawing is slow to read)
        rgb, w = ROAD.get(c, ROAD[1]); ls = [_stroke(l, w) for l in by[c]]
        for i in range(0, len(ls), 200): draw(rgb, " ".join(ls[i:i + 200]), 1 + c)
    if v.get("alt"): draw("0a0f1c", _stroke(v["alt"], 18), 6); draw("66d99a", _stroke(v["alt"], 10), 7)
    draw("0a0f1c", _stroke(v["way"], 22), 8); draw(LV[lv] if not v.get("bad") else "a9c7ff", _stroke(v["way"], 13), 9)
    for b in v.get("bad") or []: draw("ff7b6b", _stroke(b, 13), 10)
    dot = lambda p, r: _stroke([p, (p[0] + .5, p[1])], 2 * r) ; put = []
    def pin(p, rgb, s):
        draw("0a0f1c", dot(p, 22), 11); draw("ffffff", dot(p, 18), 12); draw(rgb, dot(p, 11), 13)
        up = p[1] > 90; x = min(W - 300, max(120, p[0])); text(x, p[1] + (-50 if up else 50), s, 40, "ffffff", 14, edge=5); put.append((x, p[1] + (-50 if up else 50))); put.append(tuple(p))
    pin(v["home"], "a9c7ff", "البيت"); pin(v["at"], LV[lv], name)
    n = 0
    for s, x, y, kind in m.get("names") or []:
        if kind != "place" or n >= 12 or not (80 < x < W - 300 and 60 < y < H - 60) or not re.search("[\u0621-\u064a]", s) or any(abs(x - a) < 190 and abs(y - b) < 48 for a, b in put): continue
        text(x, y, s, 28, "93a0b8", 5); put.append((x, y)); n += 1
    text(24, H - 120, "© OpenStreetMap", 22, "93a0b8", 14, 1, 2)
    return "\n".join(["[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}", "WrapStyle: 2", "", "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        *(f"Style: {k},Tajawal,40,&H00FFFFFF,&H00000000,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,7,0,0,0,-1" for k in "DT"), "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text", *L, ""])

def jpg(v, lv, name):
    """→ the picture's bytes, or b"" when it couldn't be drawn"""
    d = tempfile.mkdtemp(prefix="way-", dir="/dev/shm" if os.path.isdir("/dev/shm") else None)
    try:
        f = farida_font.put(os.path.join(d, "f"))
        with os.fdopen(os.open(d + "/w.ass", os.O_WRONLY | os.O_CREAT, 0o600), "w", encoding="utf-8") as h: h.write(ass(v, lv, name))
        r = subprocess.run(["nice", "-n", "15", "ffmpeg", "-hide_banner", "-v", "error", "-f", "lavfi", "-i", f"color=c=0x{BG}:s={W}x{H}:r=1", "-frames:v", "1", "-vf", f"ass='{d}/w.ass':fontsdir='{f}':shaping=complex", "-q:v", "3", "-f", "mjpeg", "pipe:1"], capture_output=True, timeout=60)
        return r.stdout if not r.returncode and r.stdout[:2] == b"\xff\xd8" else b""
    except Exception: return b""
    finally: shutil.rmtree(d, ignore_errors=True)
