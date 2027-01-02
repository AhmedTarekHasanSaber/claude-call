"""His bulletin on the TV (he said Dec 31: the news plays on the tablet by default so the house isn't disturbed; when he says «شغّليها على التلفزيون», before it or in the middle of it,
it opens on the TV with picture and sound for the whole house, the night's prints too, and the tablet goes quiet. Never on the TV by itself).
· No new TV app: the house draws every story as a short film (the same picture, words and her same recorded voice), and the TV plays them as one, like a camera's clip.
· Drawn ahead when the bulletin is ready, slowly (nice, two threads), in RAM only (/ring, a tmpfs): a story whose words changed is drawn again, a day that is over goes.
· The TV: woken if it was off, what was on it noted and put back after (the clips' own way); a camera's event that comes meanwhile takes the TV as always, and the bulletin ends there.
· The film is served to the TV under a key made for that time alone; no word of it in a log."""
import hashlib, json, os, re, shutil, subprocess, threading, time, uuid

import farida_font
import farida_kinds
import farida_road
import farida_roadmap
import farida_news as N
import farida_newsmore as M

W, H, FPS, PIC = 1920, 1080, 25, 1180   # the picture's part, on the left; the words on the right
ROOM, SPARE = 45 << 20, 150 << 20   # its most of the RAM (the cameras' seconds take 600 of the 700 MB there at most), and what stays free for them: under that its films go
WAKE = 150                  # seconds: a TV that wakes slowly
PAGE = 7.0                  # seconds each six of the night's prints stay (Dec 31, he said «الصور … بتتقلب بسرعه. حاول تاخد كام ثانيه زياده»)
LOUD = -14.5                # LUFS of the film (Jan 2, he said «الصوت واطي جدا»: it was -18.6)
VOL = 15                    # the TV's volume while it reads, or what it stood at when that is more, his own back after (Dec 31, his number: «و الصوت يبقي علي ١٠»; Jan 2, at 10 he said «الصوت واطي جدا»)
LOOK = {"hello": ("صباح الخير", "ffd28a"), "eve": ("مساء الخير", "b9b3ff"), "house": ("البيت", "a9c7ff"), "road": ("الطريق", "7fd0ff"), "eg": ("مصر", "7cc4ff"), "world": ("العالم", "97a4ff"), "money": ("اقتصاد", "c9a6ff"),
        "usd": ("الدولار", "8fd3a6"), "ai": ("ذكاء اصطناعي", "62dcd6"), "aisec": ("اختراقات الذكاء الاصطناعي", "ff9d8a"), "ea": ("Enterprise Architecture", "e3b77c"), "tech": ("تكنولوجيا", "74bfe0"), "sec": ("اختراقات وأمان", "ffa3cf"), "bye": ("فريدة", "ffd28a")}
HOW = {"ok": ("طبيعي", "66d99a"), "fast": ("أسرع من الطبيعي", "66d99a"), "slow": ("أبطأ من الطبيعي", "ffb648"), "bad": ("زحمة جامدة", "ff7b6b")}
WAY = {"up": ("طالع", "ffb648"), "down": ("نازل", "66d99a"), "flat": ("ثابت", "a9c7ff"), "mixed": ("مش واضح", "a9c7ff")}
_h = {"hold": None, "tv": None, "base": None, "diag": None, "take": None, "restore": None, "release": None, "player": None, "wake": None, "origin": None, "room": None, "vol": None, "keep": None, "guest": None}
_st = {"key": "", "till": 0.0, "on": False, "stop": False, "why": "", "now": None, "bad": {}, "line": [], "his": True, "end": 0.0, "cut": None, "more": None, "films": {}, "pg": ("", 0, 0)}
_draw = threading.Lock(); _go = threading.Lock(); _more = threading.Lock()

def setup(**k): _h.update(k)
def _diag(t): _h["diag"] and _h["diag"]("farida news tv: " + t)
# he said Dec 31 «مسموحه لاهل البيت فقط مش الضيوف»: what a guest doesn't see or hear: the house's part with the night's prints, his road, the hello by his name
def _guest(): return bool(_h["guest"] and _h["guest"]())   # (the tablet's eyes, said every few seconds: whoever asked, his phone and the car too)
def _hid(x): return bool(x.get("priv")) or x["k"] in ("hello", "eve", "road")
def folder():
    d = os.path.join(_h["room"]() if _h["room"] else "/ring", "newstv"); os.makedirs(d, mode=0o700, exist_ok=True); return d

# ---- one story → one short film
def _c(rgb, a="00"): return f"&H{a}{rgb[4:]}{rgb[2:4]}{rgb[:2]}&"
def _t(s): return re.sub(r"[{}\\]", " ", str(s or "")).replace("\n", " ").strip()
def _box(x, y, w, h, r):
    k = r * .5523; f = lambda *p: " ".join(f"{round(v)}" for v in p)
    return (f"m {f(x + r, y)} l {f(x + w - r, y)} b {f(x + w - r + k, y, x + w, y + r - k, x + w, y + r)} l {f(x + w, y + h - r)} b {f(x + w, y + h - r + k, x + w - r + k, y + h, x + w - r, y + h)} "
            f"l {f(x + r, y + h)} b {f(x + r - k, y + h, x, y + h - r + k, x, y + h - r)} l {f(x, y + r)} b {f(x, y + r - k, x + r - k, y, x + r, y)}")
def _time(s): return f"{int(s // 3600)}:{int(s // 60 % 60):02d}:{s % 60:05.2f}"

def ass(x, i, n, sec, pages=()):
    """the words, her eyes and the drawn things of a story, for libass"""
    name, col = LOOK.get(x["k"], LOOK["world"]); name = x.get("kind") or name; L = []; end = _time(sec + 1); IN, OUT = 420, 0
    def say(style, tags, text, a=0.0, b=None, lay=2): L.append(f"Dialogue: {lay},{_time(a)},{_time(b) if b is not None else end},{style},,0,0,0,,{{{tags}}}{text}")
    def draw(rgb, path, tags="", a=0.0, b=None, lay=1, alpha="00"): say("D", f"\\an7\\pos(0,0)\\1c{_c(rgb)[:2] + _c(rgb)[4:]}\\1a&H{alpha}&{tags}\\p1", path + "{\\p0}", a, b, lay)
    # how far the bulletin is: the first story on the right, as on the tablet
    g, w0 = 8, (W - 100) / n
    for j in range(n):
        xx = W - 50 - (j + 1) * w0 + g / 2; draw("ffffff", _box(xx, 26, w0 - g, 9, 4), alpha="C8" if j >= i else "20")
        if j == i: draw("ffffff", _box(xx, 26, w0 - g, 9, 4), f"\\clip({round(xx + w0)},20,{round(xx + w0)},40)\\t(0,{round(sec * 1000)},\\clip({round(xx)},20,{round(xx + w0)},40))")
    # her eyes, over the words, blinking now and then
    for ex in (1452, 1636):
        blink = "".join(f"\\t({round(t * 1000)},{round(t * 1000) + 90},\\fscy8)\\t({round(t * 1000) + 90},{round(t * 1000) + 210},\\fscy100)" for t in range(3 + i % 3, int(sec), 5))
        for a, bl in (("70", 22), ("00", 2)): say("D", f"\\an5\\pos({ex},190)\\1c&HE8F23C&\\1a&H{a}&\\blur{bl}{blink}\\p1", _box(0, 0, 124, 146, 46) + "{\\p0}", lay=2)
    r, move = W - 54, lambda y, d=0: f"\\an9\\move({W - 54},{y + 34},{W - 54},{y},{d},{d + IN})\\fad(300,0)"
    say("K", move(330) + f"\\1c{_c(col)[:2] + _c(col)[4:]}", _t(name)); h = _t(x["h"].split("،")[0] if x["k"] == "usd" else x["h"]); size = 74 if len(h) <= 48 else 60 if len(h) <= 80 else 52
    say("T", move(410, 80) + f"\\fs{size}", h)
    if x.get("src"): say("S", f"\\an3\\pos({r},1010)\\fad(400,0)", "المصدر: " + _t(x["src"]))
    if x.get("usd"):
        u = x["usd"]; w, wc = WAY.get(u.get("dir"), ("", "a9c7ff")); say("N", "\\an5\\pos(590,270)\\fad(300,0)", f"{u['p']:.2f}"); say("K", f"\\an5\\pos(590,420)\\fs64\\fad(400,0)\\1c{_c(wc)[:2] + _c(wc)[4:]}", "جنيه" + (" · " + w if w else ""))
        l = [(float(a), float(b)) for a, b in u.get("l") or []]
        if len(l) > 2:
            v = [b for _, b in l]; lo, hi = min(v), max(v); m = max(hi - lo, hi * .004); px = lambda a: 110 + (a - l[0][0]) / ((l[-1][0] - l[0][0]) or 1) * 960; py = lambda b: 860 - (b - (hi + lo) / 2 + m / 2) / m * 300
            top = [(px(a), py(b)) for a, b in l]; road = "m " + " l ".join(f"{round(a)} {round(b - 5)}" for a, b in top) + " l " + " l ".join(f"{round(a)} {round(b + 5)}" for a, b in reversed(top))
            draw(wc, "m " + " l ".join(f"{round(a)} {round(b)}" for a, b in top) + " l 1070 930 l 110 930", "\\fad(500,0)", alpha="D8"); draw(wc, road, f"\\clip(0,0,100,{H})\\t(200,1300,\\clip(0,0,1120,{H}))"); a, b = top[-1]; draw(wc, _box(a - 15, b - 15, 30, 30, 15), "\\fad(900,0)")
            say("S", "\\an7\\pos(110,955)", f"من {-round(l[0][0])} يوم: {l[0][1]:.2f}"); say("S", "\\an9\\pos(1070,955)", f"النهارده: {u['p']:.2f}")
    if x.get("road") and _ways(x, sec):   # (Jan 2, he said «الخريطه مش بتظهر»: each one's way on the map while she tells it)
        for a, b, q in _ways(x, sec):
            w, wc = HOW.get(q["lv"], ("", "a9c7ff")); f = "\\fad(300,0)"; cc = f"\\1c{_c(wc)[:2] + _c(wc)[4:]}"; no = x["road"].get("no") or []; y = 800
            draw("ffffff", _box(60, y, 1060, 210, 40), f, a, b, alpha="EC"); say("N", f"\\an5\\pos(230,{y + 90})\\fs150{f}", str(q["min"]), a, b); say("S", f"\\an5\\pos(230,{y + 176})\\fs40{f}", "دقيقة", a, b)
            say("K", f"\\an9\\pos(1080,{y + 20})\\fs54\\1c&HDFCFC6&{f}", _t(q["n"]), a, b); w and say("T", f"\\an9\\pos(1080,{y + 84})\\fs58{cc}{f}", w, a, b)
            late = {"accident": "حادثة على الطريق", "closed": "جزء من الطريق مقفول", "works": "شغل في الطريق"}.get(q.get("why"), "") if q["lv"] in ("slow", "bad") else ""
            z = q.get("alt"); t = f"طريق أسرع: {z['min']} دقيقة" + (f" من {_t(z['via'])}" if z.get("via") else "") if z else " · ".join(v for v in (q.get("usual") and f"الطبيعي {q['usual']} دقيقة", late) if v)
            t and say("S", f"\\an9\\pos(1080,{y + 154})\\fs40{f}" + ("\\1c&H9AD966&" if z else ""), t, a, b)
            if no: say("S", "\\an9\\pos(1110,1024)\\fs32\\1c&H48B6FF&", "، ".join(_t(v["n"]) + ": " + _t(v["t"]) for v in no[:1]) + (f" (و{len(no) - 1} كمان)" if len(no) > 1 else ""), a, b)
    elif x.get("road"):
        l = x["road"]["l"][:6]; many = len(l) > 3; hh, gap = (150, 20) if many else (330, 50); y = (H - len(l) * hh - (len(l) - 1) * gap) / 2 + 20
        for q in l:
            w, wc = HOW.get(q["lv"], ("", "a9c7ff"))
            if many:   # (Jan 2: everyone he added: two short lines each)
                draw("ffffff", _box(70, y, 1040, hh, 30), "\\fad(300,0)", alpha="EC"); say("N", f"\\an5\\pos(200,{round(y + 62)})\\fs96\\fad(300,0)", str(q["min"])); say("S", f"\\an5\\pos(200,{round(y + 122)})\\fs32", "دقيقة")
                say("K", f"\\an9\\pos(1070,{round(y + 14)})\\fs46\\1c&HDFCFC6&", _t(q["n"])); w and say("T", f"\\an9\\pos(1070,{round(y + 76)})\\fs46\\1c{_c(wc)[:2] + _c(wc)[4:]}", w)
                if q.get("usual"): say("S", f"\\an7\\pos(330,{round(y + 84)})\\fs36", f"الطبيعي {q['usual']}")
                y += hh + gap; continue
            draw("ffffff", _box(70, y, 1040, hh, 40), "\\fad(300,0)", alpha="EC"); say("N", f"\\an5\\pos(260,{round(y + 140)})\\fs190\\fad(300,0)", str(q["min"])); say("S", f"\\an5\\pos(260,{round(y + 265)})\\fs46", "دقيقة")
            say("K", f"\\an9\\pos(1060,{round(y + 40)})\\fs58\\1c&HDFCFC6&", _t(q["n"])); w and say("T", f"\\an9\\pos(1060,{round(y + 122)})\\fs70\\1c{_c(wc)[:2] + _c(wc)[4:]}", w)
            late = {"accident": " · حادثة على الطريق", "closed": " · جزء من الطريق مقفول", "works": " · شغل في الطريق"}.get(q.get("why"), "") if q["lv"] in ("slow", "bad") else ""
            if q.get("usual"): say("S", f"\\an9\\pos(1060,{round(y + 230)})\\fs44", f"الطبيعي {q['usual']} دقيقة{late}")
            y += hh + gap
    for a, b, l in pages:
        for q in l: say("P", f"\\an5\\pos({q['cx']},{q['cy']})\\frz{-q['r']}\\fad(300,0)", q["at"], a + q["d"], b, 5)
    st = lambda n, f, s, c, b=0: f"Style: {n},{f},{s},{_c(c)[:-1]},&H00000000,&H00000000,&H00000000,{b},0,0,0,100,100,0,0,1,0,0,9,{PIC + 40},54,40,-1"
    return "\n".join(["[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}", "WrapStyle: 0", "ScaledBorderAndShadow: yes", "", "[V4+ Styles]",
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
        st("K", "Tajawal", 50, col, -1), st("T", "Tajawal", 74, "ffffff", -1), st("S", "Tajawal Medium", 38, "93a0b8"), st("N", "Tajawal", 260, "ffffff", -1), st("P", "Tajawal", 34, "2b2f38", -1), st("D", "Tajawal", 40, "ffffff"), "",
        "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text", *L, ""])

def _ways(x, sec):
    """whose way is on the screen from when till when, by how long her words on each are → [(from, to, his line)]; [] = nobody has a map: the minutes alone, all together"""
    l = (x.get("road") or {}).get("l", [])[:6]
    if not any(q.get("m") for q in l): return []
    al, t, out = sum(q.get("c") or 1 for q in l), 0.0, []
    for q in l: d = sec * (q.get("c") or 1) / al; out.append((t, t + d, q)); t += d
    return out[:-1] + [(out[-1][0], sec + 1, out[-1][2])]

LEAN = (-3.2, 2.4, -1.4, 3.0, -2.2, 1.6)
def _pages(l, sec):
    """the night's prints on the picture's part, six at a time → [(from, to, [{id, cx, cy, w, r, d, at}])]"""
    pp = [l[i:i + 6] for i in range(0, len(l), 6)] or []; out = []
    for p, q in enumerate(pp):
        n = len(q); cols = 1 if n == 1 else 2 if n < 5 else 3; rows = -(-n // cols); w = 700 if n == 1 else 440 if n < 5 else 330; hh = w * 1.08; a, b = sec * p / len(pp), sec * (p + 1) / len(pp) + (1 if p == len(pp) - 1 else 0); z = []
        for i, x in enumerate(q):
            r, c = divmod(i, cols); m = min(cols, n - r * cols); lt = time.localtime(x["t"]); cx = PIC / 2 + ((m - 1) / 2 - c) * (w + 44); cy = 560 + (r - (rows - 1) / 2) * (hh + 40)
            z.append({"id": x["id"], "cx0": cx, "cy0": cy, "cx": round(cx), "cy": round(cy + hh * .42), "w": w, "r": LEAN[i], "d": i * .13, "at": f"{lt.tm_hour % 12 or 12}:{lt.tm_min:02d} {'ص' if lt.tm_hour < 12 else 'م'}"})
        out.append((a, b, z))
    return out

def _run(args, t=240): return subprocess.run(["nice", "-n", "15", "ffmpeg", "-hide_banner", "-v", "error", "-y", *args], capture_output=True, timeout=t)
def _dur(f):
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], capture_output=True, text=True, timeout=30); return float(r.stdout.strip() or 0)

CLEAR = "highpass=f=70,acompressor=threshold=-20dB:ratio=4:attack=.5:release=60:detection=peak,equalizer=f=3200:t=q:w=1:g=2.5,"
def _louder(snd):
    """her voice brought to LOUD: measured first, so every story is as loud as the next; the peaks held, never cut"""
    try:
        a = [y for f in snd for y in ("-i", f)]; r = subprocess.run(["nice", "-n", "15", "ffmpeg", "-hide_banner", "-nostats", *a, "-filter_complex", "".join(f"[{i}:a]aresample=48000,aformat=channel_layouts=stereo[x{i}];" for i in range(len(snd))) + "".join(f"[x{i}]" for i in range(len(snd))) + f"concat=n={len(snd)}:v=0:a=1,{CLEAR}ebur128[o]", "-map", "[o]", "-f", "null", "-"], capture_output=True, timeout=120).stderr.decode("utf-8", "replace")
        g = min(18.0, max(-6.0, LOUD + .8 - float(re.findall(r"\bI:\s+(-?[\d.]+) LUFS", r)[-1]))); return f"{CLEAR}volume={g:.1f}dB,alimiter=limit=0.84:attack=4:release=60:level=false,"
    except Exception: return ""   # (not measured: as it is)

def sig(x):
    """a story, by all that is seen and heard in it"""
    return hashlib.sha256(json.dumps(["9", x.get("kind"), x["k"], x["h"], x.get("src"), x["s"], x.get("pic"), x.get("usd"), (x.get("road") or {}).get("l"), (x.get("road") or {}).get("no"), x.get("prints")], sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]
def name(x, i, n): return f"{sig(x)}-{i}-{n}.ts"   # (and its place in the bar at the top)

def _size(d): return sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d) if f.endswith(".ts"))
def _free(d): s = os.statvfs(d); return s.f_bavail * s.f_frsize

def make(x, i, n, quick=False):
    """→ the file, or "" when it couldn't be drawn; quick = the same story drawn for another place in the bar will do (he is waiting)"""
    d = folder(); out = os.path.join(d, name(x, i, n))
    if os.path.exists(out): return out
    k = me = sig(x); old = [f for f in os.listdir(d) if f.startswith(k + "-") and f.endswith(".ts")]
    if quick and old: return os.path.join(d, old[0])
    if _st["bad"].get(k, 0) > 1: return ""   # (twice is enough: not every two minutes for ever)
    if _size(d) > ROOM or _free(d) < SPARE: _st["why"] = "no room"; return ""
    _st["bad"][k] = _st["bad"].get(k, 0) + 1; tmp = os.path.join(d, "w" + uuid.uuid4().hex[:8]); os.makedirs(tmp)
    try:
        snd = [N._path(k + ".ogg") for k in x["s"]]; gap, tail = .18, .7 if x["k"] in ("hello", "eve", "house") else .45; sec = sum(_dur(f) for f in snd) + gap * (len(snd) - 1) + tail
        if x["k"] == "bye": sec += .6
        if x.get("prints"): sec = max(sec, PAGE * -(-len(x["prints"]) // 6))
        pages = _pages(x.get("prints") or [], sec); fonts = farida_font.put(os.path.join(d, "fonts"))
        with open(os.path.join(tmp, "t.ass"), "w", encoding="utf-8") as f: f.write(ass(x, i, n, sec, pages))
        args, v, k = ["-f", "lavfi", "-t", f"{sec:.2f}", "-i", f"color=c=0x0a0f1c:s={W}x{H}:r={FPS}"], [], 1; last = "0:v"
        def still(src, vf, dst):   # a picture made once, with its soft edge or its white frame: the film only lays it
            return _run(["-i", src, "-frames:v", "1", "-vf", vf, dst], 60).returncode == 0
        if x.get("pic"):
            p = os.path.join(tmp, "p.png")
            if still(N._path(x["pic"] + ".jpg"), f"scale={PIC}:{H}:force_original_aspect_ratio=increase,crop={PIC}:{H},format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='255*min(1,min(({PIC}-X)/330,(Y+30)/110))'", p):
                args += ["-loop", "1", "-framerate", str(FPS), "-t", f"{sec:.2f}", "-i", p]; v.append(f"[{k}:v]fade=t=in:st=0:d=0.42:alpha=1[p{k}];[{last}][p{k}]overlay=0:0[v{k}]"); last = f"v{k}"; k += 1
        elif not (x.get("usd") or x.get("road") or pages):   # no picture of its own: her colour, softly
            c = LOOK.get(x["k"], LOOK["world"])[1]; p = os.path.join(tmp, "g.png"); R, G, B = (int(c[j:j + 2], 16) for j in (0, 2, 4))
            if _run(["-f", "lavfi", "-i", f"color=c=black:s={PIC}x{H}:r=1", "-frames:v", "1", "-vf", f"format=rgba,geq=r={R}:g={G}:b={B}:a='105*pow(max(0,1-hypot(X-500,Y-560)/620),1.6)'", p], 60).returncode == 0:
                args += ["-loop", "1", "-framerate", str(FPS), "-t", f"{sec:.2f}", "-i", p]; v.append(f"[{last}][{k}:v]overlay=0:0[v{k}]"); last = f"v{k}"; k += 1
        for a, b, q in _ways(x, sec):
            p = os.path.join(tmp, "m%d.jpg" % k); j = farida_road._st["pics"].get(q.get("m"))
            if not j: continue
            with open(p, "wb") as f: f.write(j)
            mw, mh = farida_roadmap.W, farida_roadmap.H; o = p[:-3] + "png"
            if not still(p, f"format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='255*min(1,min(({mw}-X)/150,min((Y+30)/110,({mh}-Y)/120)))'", o): continue
            args += ["-loop", "1", "-framerate", str(FPS), "-t", f"{sec:.2f}", "-i", o]; v.append(f"[{k}:v]fade=t=in:st={a:.2f}:d=0.42:alpha=1[p{k}];[{last}][p{k}]overlay=0:0:enable='between(t,{a:.2f},{b:.2f})'[v{k}]"); last = f"v{k}"; k += 1
        for a, b, l in pages:
            for q in l:
                w = q["w"]; bd = round(w * .055); p = os.path.join(tmp, q["id"] + ".png"); iw, ih = w - 2 * bd, round(w * .82); hh = round(w * 1.08); an = q["r"] * 3.14159 / 180
                if not still(N._path(q["id"] + ".jpg"), f"scale={iw}:{ih}:force_original_aspect_ratio=increase,crop={iw}:{ih},pad={w}:{hh}:{bd}:{bd}:color=0xfbfaf5,format=rgba,rotate={an}:c=none:ow='rotw({an})':oh='roth({an})'", p): continue
                t0 = a + q["d"]; args += ["-loop", "1", "-framerate", str(FPS), "-t", f"{sec:.2f}", "-i", p]
                v.append(f"[{k}:v]fade=t=in:st={t0:.2f}:d=0.3:alpha=1[p{k}];[{last}][p{k}]overlay=x={round(q['cx0'])}-w/2:y='{round(q['cy0'])}-h/2-90*pow(1-min(1\\,max(0\\,(t-{t0:.2f})/.42))\\,3)':enable='between(t,{t0:.2f},{b:.2f})'[v{k}]"); last = f"v{k}"; k += 1
        a0 = k
        for f in snd: args += ["-i", f]; k += 1
        v.append(f"[{last}]ass='{tmp}/t.ass':fontsdir='{fonts}':shaping=complex,format=yuv420p[v]")
        v += [f"[{a0 + j}:a]aresample=48000,aformat=channel_layouts=stereo,apad=pad_dur={gap if j < len(snd) - 1 else 0}[a{j}]" for j in range(len(snd))]; v.append("".join(f"[a{j}]" for j in range(len(snd))) + f"concat=n={len(snd)}:v=0:a=1,{_louder(snd)}apad=whole_dur={sec:.2f}[a]")
        r = _run(["-threads", "2", *args, "-filter_complex", ";".join(v), "-map", "[v]", "-map", "[a]", "-t", f"{sec:.2f}", "-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-g", str(FPS * 2), "-r", str(FPS), "-threads", "2", "-c:a", "aac", "-b:a", "128k", "-f", "mpegts", tmp + "/o.ts"], 300)
        if r.returncode: _st["why"] = "drawing: " + re.sub(r"/\S+", "", r.stderr.decode("utf-8", "replace"))[-90:].replace("\n", " "); return ""
        os.replace(tmp + "/o.ts", out); _st["bad"].pop(me, None)
        for f in old: os.remove(os.path.join(d, f))
        return out
    except Exception as e: _st["why"] = "drawing: " + type(e).__name__; return ""
    finally: shutil.rmtree(tmp, ignore_errors=True)

def _items(his=True):   # (his = False: a person's phone asked: without what is his alone, the house's part, the cameras' prints, the hello by his name)
    v = N.view() if his else N.view(house=False, cams=False, his=False); return v["items"] if v.get("ready") else []

def ahead():
    """every story of the bulletin there is now, drawn; what belongs to another one goes → how many are ready"""
    l = _items(); d = folder(); n = 0
    if not l or _st["on"]: return 0
    with _draw:
        want = {sig(x) for x in l}; tight = _free(d) < SPARE // 2; _st["bad"] = {k: v for k, v in _st["bad"].items() if k in want}
        for f in os.listdir(d):
            if f.endswith(".ts") and (f[:16] not in want or tight): os.remove(os.path.join(d, f))
            elif re.fullmatch(r"w[0-9a-f]{8}", f): shutil.rmtree(os.path.join(d, f), ignore_errors=True)
    for i, x in enumerate(l):   # (one at a time: when he asks for it, his comes first)
        with _draw:
            if _st["on"] or _h["hold"] and _h["hold"](): return n
            n += bool(make(x, i, len(l)))
    return n

# ---- on the TV
def film(p):
    """GET /newstv/<key>.mp4 → the file, for the TV alone"""
    m = re.fullmatch(r"/newstv/([0-9a-f]{32})\.mp4", p); f = m and time.time() < _st["till"] and ("now.mp4" if m[1] == _st["key"] else _st["films"].get(m[1]))
    _st["hits"] = _st.get("hits", 0) + 1
    if f == "now.mp4": _st["got"] = time.time()   # (the TV's player asked for it: it is up, whatever the focus says)
    return os.path.join(folder(), f) if f else None

# ---- the TV's remote while it plays (Dec 31, he said: right = the story before, left = the next, up = «بحب اخبار من النوع ده», down = «مش بحب الاخبار دي متجيبليش منها تاني», OK = «المزيد عن الخبر ده» and again = back to the bulletin where it was)
GATHER = {"gather": "بجمع الخبر من كل وكالات الأخبار، ثواني…", "write": "بكتب التفاصيل، ثواني…", "voice": "التفاصيل جهزت، بسجلها بصوتي…"}
def _at(ms):
    """which story of the line is on at that moment → (its place, when each begins)"""
    s, b = 0.0, []
    for _, d in _st["line"]: b.append(s); s += d
    return max([j for j, t in enumerate(b) if t <= ms / 1000 + .05] or [0]), b + [s]

def remote(p, q):
    """GET /newstv/<key>/<prev|next|up|down|ok|on|back>?pos=<ms>&more=<0|1> → what the TV does, or None (not now: it keeps quiet)"""
    m = re.fullmatch(r"/newstv/([0-9a-f]{32})/(prev|next|up|down|ok|on|back)", p)
    if not m or m[1] != _st["key"] or not _st["on"] or _st["stop"] or not _st["line"]: return None
    a, l = m[2], _st["line"]
    try: pos = max(0, int(float((q.get("pos") or ["0"])[0])))
    except (ValueError, OverflowError): pos = 0
    i, b = _at(pos); x = l[i][0]; t = time.time(); _st["end"] = t + b[-1] + 900; _st["till"] = _st["end"] + 900
    if a == "prev" and i and _hid(l[i - 1][0]) and _guest(): return {}   # (not back into the house's part while a guest is there)
    if a in ("prev", "next", "back"):
        _st["more"] = None
        if a != "back": i = max(0, i - 1) if a == "prev" else i + 1; pos = round(b[i] * 1000) if i < len(l) else max(0, round(b[-1] * 1000) - 300)
        _st["now"] = (t - pos / 1000, _st["now"][1]) if _st["now"] else None; return {} if a == "back" else {"seek": pos}
    if a in ("up", "down"):
        if x["k"] not in N.CATS or not _st["his"]: return {"say": "ده للأخبار بس"} if x["k"] not in N.CATS else {}
        c, r = N.vote({"id": x.get("id"), "v": 1 if a == "up" else -1})
        return {"say": ("تمام، هجيبلك أكتر من النوع ده" if a == "up" else "تمام، مش هجيبلك من النوع ده تاني")} if c == 200 else {"say": "ماقدرتش أسجلها، جرّب تاني"}
    if a == "ok":
        if x["k"] not in N.CATS: return {"say": "مفيش تفاصيل أكتر هنا"}
        _st["more"] = {"x": x, "j": 0}; _diag("more of a story")
        return _chapter(_st["more"], 48)
    return _chapter(_st["more"], 25) if _st["more"] else {}

def _chapter(j, wait):
    """the next part of the story's details as a film of its own, as soon as it is said and drawn"""
    with _more: return _chapter1(j, wait)   # (two presses together: one at a time, and the older one sees it isn't its turn)
def _chapter1(j, wait):
    end = time.time() + wait
    while True:
        if _st["more"] is not j or _st["stop"]: return {}   # (he went back meanwhile)
        v = M.view(j["x"]["id"], part=True) or {"st": "fail", "parts": []}; pp = v["parts"]
        while j["j"] < len(pp) and not pp[j["j"]]["ok"] and v["st"] == "done": j["j"] += 1   # (a part her voice couldn't say)
        if j["j"] < len(pp) and pp[j["j"]]["ok"]:
            y, n = pp[j["j"]], j["j"]; f = make({"k": j["x"]["k"], "kind": y["h"], "h": j["x"]["h"], "s": y["s"], "pic": j["x"].get("pic") or "", "src": "، ".join((y.get("src") or [])[:3])}, n, max(len(pp), 6 if v["st"] == "write" else 1)); j["j"] += 1
            if not f: continue
            o = "more%d.mp4" % (n % 2); d = folder(); r = _run(["-i", f, "-c", "copy", "-bsf:a", "aac_adtstoasc", "-movflags", "+faststart", os.path.join(d, "w" + o)], 60); os.remove(f)
            if r.returncode or _st["more"] is not j: continue
            os.replace(os.path.join(d, "w" + o), os.path.join(d, o)); k = uuid.uuid4().hex; _st["films"] = {a: b for a, b in _st["films"].items() if b != o}; _st["films"][k] = o; s = _dur(os.path.join(d, o))
            _st["end"] = max(_st["end"], time.time() + s + 900); return {"play": f"{_h['base']()}/newstv/{k}.mp4"}
        if v["st"] in ("fail", "none") or v["st"] == "done" and j["j"] >= len(pp): _st["more"] = None; return {"say": "مالقيتش تفاصيل أكتر عن الخبر ده"} if not j["j"] else {}
        if time.time() > end: return {"again": 3, "say": GATHER.get(v["st"], GATHER["gather"])}
        time.sleep(1.5)

def start(at="", his=True, again=False):
    """he said it: from the story `at` (its id or kind) on, else from the beginning → (ok, why)"""
    if not farida_kinds.may("tv", "news"): return False, "shut"
    if _h["hold"] and _h["hold"](): return False, "meeting"
    if his and _guest(): his = False; _diag("a guest in front: the news alone")
    l = _items(his)
    if not l: return False, "not ready"
    if _st["on"]: return (False, "stopping") if _st["stop"] else (True, "on")
    if not again and _h["origin"](): return False, "cameras"   # (a clip or the live cameras are on it now)
    i = next((j for j, x in enumerate(l) if at and at in (x.get("id"), x["k"])), 0)
    if not _go.acquire(blocking=False): return True, "on"
    _st.update(on=True, stop=False, why="", now=None, line=[], his=his, cut=None, more=None, films={}, pg=("draw", 0, len(l) - i))
    threading.Thread(target=_play, args=(l, i), daemon=True, name="news-tv").start(); return True, ""

def resume():
    """a camera's event that took the TV from it is over (Dec 31, he said «مش بيرجع لحالته السابقه»): it goes on from the story it was at; the TV goes back as it was after it → did it"""
    c, _st["cut"] = _st["cut"], None
    if not c or time.time() - c[1] > 900 or _st["on"]: return False
    ok, why = start(c[0] if c[0] != "-" else "", c[2], True); _diag("the event is over: " + ("on again" if ok else "not again, " + why)); return ok

def stop():
    """→ the story it was at ("" when it wasn't on)"""
    _st["cut"] = None   # (his word while a camera's event is over it: it doesn't come back after)
    if not _st["on"]: return ""
    _st["stop"] = True; return _story()

def _story():
    at = _st["now"]
    if _st["more"]: return _st["more"]["x"].get("id") or "-"
    if not at: return "-"
    t = time.time() - at[0] + .1   # (a jump lands on a story's first moment, never on the last of the one before)
    for k, s in at[1]:
        if t < s: return k
        t -= s
    return "-"

def _join(fs):
    """the stories' films → now.mp4"""
    d = folder(); lst = os.path.join(d, "now.txt")
    with open(lst, "w") as f: f.write("".join(f"file '{x}'\n" for x, _ in fs))
    return not _run(["-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", "-bsf:a", "aac_adtstoasc", "-movflags", "+faststart", os.path.join(d, "now.mp4")]).returncode

NOT = {"wake": "التلفزيون مارضيش يصحى", "nothing drawn": "النشرة لسه مارسمتش", "no room": "مفيش مكان في الذاكرة دلوقتي", "camera": "الكاميرات خدت التلفزيون", "guest": "فيه ضيف، ومفيش أخبار تتعرض دلوقتي",
       "no player": "التلفزيون مافتحش النشرة"}   # (what he reads on the card when it doesn't come)
CARD_OFF = "/data/newstv_card_off"   # the TV's loading card held off from here, with no new app
def progress():
    """GET /newstv/progress, for the TV's «loading» screen (Jan 2, he said «يطلع شاشة فيها لودينج… فيها برسنتج وخط بيلود… لحد ما تكتمل»): what is really done of it, never a clock's guess:
    {on, step: draw | join | wake | open | play, n, of: the stories drawn, pct, up: it is on the TV now, why: why it isn't}"""
    step, n, of = _st["pg"]; up = bool(_st["on"] and _st["now"]); step = "play" if up else step if _st["on"] else ""
    pct = 100 if up else {"draw": round(80 * n / of) if of else 0, "join": 82, "wake": 88, "open": 94}.get(step, 0)
    return {"on": _st["on"], "step": step, "n": n, "of": of, "pct": pct, "up": up, "why": "" if _st["on"] else next((b for a, b in NOT.items() if a in _st["why"]), _st["why"] and "ماقدرتش أطلّع النشرة دلوقتي"), "card": not os.path.exists(CARD_OFF)}

def _heard(f):
    """Jan 2, he said «الصوت بتاع النشره بقي مكتوم و بايظ»: what the film's sound is and how loud the TV stands, in the log: ours or the TV's"""
    try:
        r = subprocess.run(["nice", "-n", "15", "ffmpeg", "-hide_banner", "-nostats", "-i", f, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, timeout=120).stderr.decode("utf-8", "replace")
        g = lambda k: (re.findall(rf"\b{k}:\s+(-?[\d.]+|-inf)", r) or ["?"])[-1]; a = re.search(r"Audio: (\w+).*?, (\d+) Hz, (\w+)", r)
        _diag(f"its sound: {' '.join(a.groups()) if a else '?'}, {g('I')} LUFS, peak {g('Peak')} dB; the TV: {str(_h['tv']('vol') or '?').strip()[-60:]}")
    except Exception as e: _diag("its sound wasn't measured: " + type(e).__name__)

def _mine(): return (_h["origin"]() or {}).get("by") == "bulletin"

def _play(l, i):
    tv, out, took, pk = _h["tv"], "", False, ""
    woke = [None]; th = threading.Thread(target=lambda: woke.__setitem__(0, _h["wake"]() or ""), daemon=True)
    try:
        first = l[i].get("id") or l[i]["k"]; took = True; _h["take"]("bulletin"); th.start(); fs = []   # (how it was is noted first; it wakes while the film is put together)
        for j in range(i, len(l)):
            if _st["stop"]: out = "stopped"; return
            _st["pg"] = ("draw", j - i, len(l) - i)
            with _draw: f = make(l[j], j, len(l), True)
            if f: fs.append((f, l[j]))
        if not fs: out = "nothing drawn: " + _st["why"]; return
        d = folder(); n = len(l) - i; _st["pg"] = ("join", n, n)
        if _free(d) < SPARE: out = "no room"; return
        if not _join(fs): out = "the film didn't join"; return
        _st["pg"] = ("wake", n, n); th.join(WAKE); _st["pg"] = ("open", n, n)
        if woke[0] is None or woke[0]: out = woke[0] or "the TV wouldn't wake"; return
        if _st["stop"]: out = "stopped"; return
        if not _mine(): took = False; _st["cut"] = (first, time.time(), _st["his"]); out = "a camera's event took the TV"; return   # (while it was drawn or woken)
        if _st["his"] and _guest():   # (he came in while it was drawn or woken)
            fs = [y for y in fs if not _hid(y[1])]; _st["his"] = False; _diag("a guest came in: the news alone")
            if not fs or not _join(fs): out = "a guest came in"; return
        sec = _dur(os.path.join(d, "now.mp4")); _st.update(got=0.0, key=uuid.uuid4().hex, till=time.time() + sec + 1800, end=time.time() + sec + 900, line=[(x, _dur(f)) for f, x in fs]); pk = _h["player"]()
        _st["hits"] = 0; sent = tv("clipwith", pk, f"{_h['base']()}/newstv/{_st['key']}.mp4"); t0, up, quiet, again = time.time(), 0, 0, False
        while time.time() < _st["end"]:   # (he may pause it with the remote, or ask for more of a story)
            time.sleep(3)
            if _st["stop"]: tv("close", pk); out = "stopped"; return
            if not _mine(): took = False; _st["cut"] = (_story() if up else first, time.time(), _st["his"]); out = "a camera's event took the TV"; return
            if _st["his"] and up and not _st["more"] and _guest():   # (a guest came in: what is the house's own goes at once, the news goes on)
                at = _story(); k = next((j for j, y in enumerate(fs) if (y[1].get("id") or y[1]["k"]) == at), 0)
                if any(_hid(y[1]) for y in fs[k:]):
                    fs = [y for y in fs[k:] if not _hid(y[1])]; _st.update(his=False, now=None); _diag("a guest came in: the news alone"); tv("close", pk)
                    if not fs or not _join(fs): out = "a guest came in"; return
                    sec = _dur(os.path.join(d, "now.mp4")); _st.update(got=0.0, key=uuid.uuid4().hex, till=time.time() + sec + 1800, end=time.time() + sec + 900, line=[(x, _dur(f)) for f, x in fs])
                    tv("clipwith", pk, f"{_h['base']()}/newstv/{_st['key']}.mp4"); t0, up, quiet = time.time(), 0, 0; continue
            _h["keep"](); f = tv("focus"); now = f.split("/")[0]; top = ""
            here = now == pk and ("claudecall" not in pk or "ClipsActivity" in f)   # (Farida TV itself may be what was under it)
            if not here and now and _st.get("got"):   # Jan 2 (the INFO key, «الزراير مش شغاله من الريموت فالنشره»): the TV took the film and its player is the screen on top while the focus said the launcher: it was called «no player», the key was thrown away and the remote got no answer
                top = (re.search(r"top=(\S+)", tv("dreamstate") or "") or ["", ""])[1]; here = top.split("/")[0] == pk and ("claudecall" not in pk or "ClipsActivity" in top)
            if here:
                if not up: up = time.time(); _st["now"] = (up, [(x.get("id") or x["k"], s) for x, s in _st["line"]]); _h["vol"](VOL); threading.Thread(target=_heard, args=(os.path.join(d, "now.mp4"),), daemon=True, name="news-tv-sound").start()   # (his own is noted first)
                quiet = 0; continue
            if not now: continue   # (the TV didn't answer this once)
            quiet += 1
            if not up and time.time() - t0 < (30 if again else 15): continue
            if quiet < 2: continue
            if not up:   # Jan 2, 2027: INFO twice and nothing on the TV, and nobody knew why: what was there is said, and it is sent once more to an app begun anew
                said = [x.split("ClaudeTV", 1)[-1].lstrip("(): 0123456789")[:70] for x in str(tv("tvlog", "8") or "").splitlines()]
                _diag(re.sub(r"https?://\S+|[0-9a-f]{32}", "*", f"not on the TV{' again' if again else ''}: on it {now}, plays {tv('playing') or '-'}, on top {tv('top') or '-'}, am start: {str(sent).split(' · ', 1)[-1][:160] if ' · ' in str(sent) else 'ok' if str(sent).startswith('playing') else 'nothing said'}, the film asked for {_st['hits']} times; the app said: " + " | ".join(said)))
                if again: out = "no player came up"; return
                again = True; tv("close", pk); time.sleep(2)
                if _st["stop"]: out = "stopped"; return
                if not _mine(): took = False; _st["cut"] = (first, time.time(), _st["his"]); out = "a camera's event took the TV"; return
                _st["hits"] = 0; _st["got"] = 0.0; sent = tv("clipwith", pk, f"{_h['base']()}/newstv/{_st['key']}.mp4"); t0, quiet = time.time(), 0; continue
            whole = time.time() - (_st["now"] or (up,))[0] >= sec - 12; out = "to its end" if whole else "he closed it"
            if "launcher" not in now.lower() and now not in (pk, ((_h["origin"]() or {}).get("before") or "").split("/")[0]): took = False; _h["release"]("the bulletin"); out += ", he opened something else"
            return
        out = "too long"; tv("close", pk)
    except Exception as e: out = "failed " + type(e).__name__
    finally:
        if th.ident: th.join(WAKE)   # (a TV still waking is put back only once it is awake)
        if took and _mine():
            try: _h["restore"]("bulletin")
            except Exception as e: out += ", the TV back: " + type(e).__name__
        for n in ("now.mp4", "more0.mp4", "more1.mp4", "wmore0.mp4", "wmore1.mp4"):   # (before another may begin and make its own)
            try: os.remove(os.path.join(folder(), n))
            except OSError: pass
        _st.update(on=False, stop=False, key="", till=0.0, now=None, line=[], more=None, films={}, why="" if re.match("to its end|stopped|he closed", out) else out); _go.release(); _diag(out)

# Dec 31 (he said «لما اطلب من اي فريده تشغلي نشره الاخبار عالتلفزيون يبقي تشغل نفس النشره اللي بتشغلهالي عالتابلت»): the phone's and the car's Farida send
# his words to the house as an order; the house knows this one by itself, the same whoever sent it. Only what is plainly this and now: a channel, a
# question, a later hour or another TV by name stays the house's Claude's.
_NEWS = re.compile(r" (?:و|ب|ل)?(?:ال)?(?:نشره|نشرات|بريف|bulletin|news) | (?:ال)?اخبار ")
_TVW = re.compile(r" (?:\w{0,2}ال|عال?|لل)?(?:تلفزيون|تليفزيون|تلفزيونات|tv|television) ")
_PUT = re.compile(r" (?:و|ت|ي|ن)?(?:شغل|تشغيل|افتح|فتح|حط|طلع|اعرض|عرض|هات|خلي|انقل|نقل|ودي|كمل|وري|ابدا|عايز|عاوز|play|show|put|open|start)\S{0,5} ")
_OFF = re.compile(r" (?:و|ت|ي)?(?:اقفل|قفل|وقف|ايقاف|بطل|كفايه|شيل|stop|close)\S{0,4} ")
_NOT = re.compile(r" (?:قناه|القناه|قنوات|بليكس|plex|يوتيوب|youtube|vlc|عن|مش|ما\S+ش|بلاش|هل|ليه|ايه|امتي|مين|شغاله|الجزيره|العربيه|الحدث|سكاي|cnn|bbc|cbc|dmc|لايف|مباشر|live|الجو|الطقس|الكوره|الاهلي|الزمالك|الساعه|بكره|لما|بعد|قبل|كل|التاني|التانيه|الصغير|اوضه|الاوضه|غرفه|lg|كام[يا]*ر\S*|الكام[يا]*ر\S*) ")
def said(text):
    """an order's own words → "on" | "off" | None"""
    t = re.split(r"\n\(", str(text or ""))[0]
    t = re.sub(r"[\u064B-\u0652\u0640]", "", t).translate(str.maketrans("أإآةى", "اااهي")).lower(); t = " " + " ".join(re.sub(r"[^\w\s]", " ", t).split()) + " "
    if len(t.split()) > 14 or not _NEWS.search(t) or _NOT.search(t): return None
    if _OFF.search(t): return "off" if _st["on"] or _st["cut"] and time.time() - _st["cut"][1] < 900 else None
    return "on" if _TVW.search(t) and _PUT.search(t) else None

SAY = {"cameras": "الكاميرات على التلفزيون دلوقتي، فالنشرة ماطلعتش. اطلبها تاني لما تقفل.", "meeting": "إحنا في اجتماع، فالنشرة ماطلعتش على التلفزيون.", "stopping": "النشرة لسه بتتقفل على التلفزيون. اطلبها تاني كمان دقيقة.",
       "not ready": "النشرة لسه مش جاهزة، فمافيش حاجة طلعت على التلفزيون."}
def order(text, wait=150):
    """his order to put it there or take it off, done and looked at → None (not this) | (did it work, the words for him)"""
    q = said(text)
    if not q: return None
    if q == "off": stop(); _diag("off, by an order"); return True, "قفلت النشرة على التلفزيون."
    if time.localtime().tm_hour >= N.EVE and N.view().get("ed") != "eve": ok, why = False, "not ready"   # (from six it is the evening's, as on the tablet)
    else: ok, why = start()
    _diag("on, by an order" + ("" if ok else ": no, " + why))
    if not ok: return False, SAY.get(why, "النشرة ماطلعتش على التلفزيون.")
    end = time.time() + wait
    while time.time() < end and _st["on"] and not _st["now"]: time.sleep(1)
    if _st["now"]: return True, "النشرة شغالة على التلفزيون."
    if not _st["why"]: return True, "النشرة وقفت."   # (stopped, or over, before it was looked at)
    w = _st["why"]; return False, "الكاميرات فتحت على التلفزيون، فالنشرة ماطلعتش." if "camera" in w else "التلفزيون مارضيش يفتح، فالنشرة ماطلعتش." if "wake" in w else "النشرة ماطلعتش على التلفزيون."

def post(obj, his=True):
    """the tablet's word: {tv: 1, at} | {tv: 0} | {tv: "?"} → {ok, why}"""
    if obj.get("tv") == "?": return {"ok": True, "on": _st["on"], "up": bool(_st["now"]), "why": _st["why"]}
    if obj.get("tv"):   # (g: a guest is in front of the tablet: the news alone, without the house's part and the night's prints; he said Dec 31 «مسموحه لاهل البيت فقط مش الضيوف»)
        guest = bool(obj.get("g")); ok, why = start(re.sub(r"[^\w-]", "", str(obj.get("at") or ""))[:40], his and not guest)
        if ok and guest: _diag("a guest in front of the tablet that asked: the news alone")
        return {"ok": ok, "why": why}
    at = stop(); return {"ok": True, "was": bool(at), "at": at}

def state(): return {"on": _st["on"], "why": _st["why"], "films": sum(1 for f in os.listdir(folder()) if f.endswith(".ts")), "mb": round(sum(os.path.getsize(os.path.join(folder(), f)) for f in os.listdir(folder()) if f.endswith(".ts")) / 1e6)}

def loop():
    """draws ahead, a little after the bulletin is ready or changed; nothing while a meeting is being written"""
    time.sleep(240)
    while True:
        try: ahead()
        except Exception as e: _st["why"] = "ahead: " + type(e).__name__
        time.sleep(120)

def cmd(a=""):
    if a in ("card off", "card on"):   # the TV's loading card
        if a == "card off": open(CARD_OFF, "w").close()
        elif os.path.exists(CARD_OFF): os.remove(CARD_OFF)
        return "the TV's loading card is " + a[5:]
    s = state(); return f"the bulletin for the TV: {s['films']} of {len(_items())} stories drawn, {s['mb']} MB in RAM; " + ("ON THE TV now" if s["on"] else "not on the TV") + (f"; {s['why']}" if s["why"] else "")
