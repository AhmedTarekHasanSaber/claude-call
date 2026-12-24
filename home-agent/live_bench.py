"""A small measuring tool for فريدة's voice (Dec 22: «المودل مختلف تماما عن فريده اللي عالموبايل»): the same made-up
sentence is sent to Google's Live API with different models / setups and the answers are timed, so a change to how the
tablet talks is measured, not guessed. `house farida bench <ref>/<name>` reads farida/tests/bench/<name>.json of our own
repo (synthetic speech and a setup, never a sound from the house), runs its cases (at most 3 at a time, 24 in all) with
the house's Gemini key and keeps the numbers in memory; `house farida bench` shows them. Nothing goes to the disk or a log,
and the key only to Google. stdlib only (a tiny WebSocket client)."""
import base64, json, os, re, socket, ssl, struct, subprocess, threading, time, urllib.error, urllib.parse, urllib.request

HOST = "generativelanguage.googleapis.com"
PATH = "/ws/google.ai.generativelanguage.%s.GenerativeService.BidiGenerateContent?key="
MAX_CASES, MAX_CASE_S, LONG_S, PAR = 24, 40, 330, 3   # (a case with long: 1 may hold its session open for minutes)
REC_S, PIECE = 20, 60000   # a case with rec: 1 keeps her sound (memory only, 20 s at most), read back packed, in pieces
_st = {"run": "", "at": 0.0, "done": 0, "of": 0, "res": [], "err": "", "rec": {}, "re_n": 0, "lock": threading.Lock()}

class WS:
    """one WebSocket connection: text frames out, whole messages in. ONE thread only: Python 3.11's TLS socket must not be
    read and written at the same time from two threads (the first run: every session «closed» in the middle of the clip)."""
    def __init__(self, host, path, port=443, tls=True, timeout=15):
        s = socket.create_connection((host, port), timeout)
        self.s = (ssl.create_default_context() if tls is True else tls).wrap_socket(s, server_hostname=host) if tls else s
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((f"GET {path} HTTP/1.1\r\nHost: {host}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                        f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        self.buf = b""
        while b"\r\n\r\n" not in self.buf:
            b = self.s.recv(4096)
            if not b: raise ConnectionError("closed while connecting")
            self.buf += b
        head, self.buf = self.buf.split(b"\r\n\r\n", 1)
        code = head.split(b" ", 2)[1].decode("ascii", "replace")
        if code != "101": raise ConnectionError("HTTP " + code)
        self.closed, self.part = "", b""
    def _send(self, op, data):
        n, m = len(data), os.urandom(4)
        h = bytes([0x80 | op]) + (bytes([0x80 | n]) if n < 126 else bytes([0x80 | 126]) + struct.pack(">H", n) if n < 65536 else bytes([0x80 | 127]) + struct.pack(">Q", n))
        k = (m * (n // 4 + 1))[:n]
        body = (int.from_bytes(data, "big") ^ int.from_bytes(k, "big")).to_bytes(n, "big") if n else b""
        self.s.settimeout(15); self.s.sendall(h + m + body)
    def send(self, obj): self._send(1, json.dumps(obj, ensure_ascii=False).encode())
    def _take(self, n):
        while len(self.buf) < n:
            b = self.s.recv(65536)
            if not b: raise ConnectionError("closed")
            self.buf += b
        r, self.buf = self.buf[:n], self.buf[n:]
        return r
    def recv(self, timeout):
        """the next whole message (bytes), None when it closed (self.closed says why); socket.timeout when nothing came"""
        self.s.settimeout(max(0.002, timeout))
        while True:
            if len(self.buf) < 2:   # (a timeout may only fall between frames)
                b = self.s.recv(65536)
                if not b: self.closed = self.closed or "closed"; return None
                self.buf += b; continue
            self.s.settimeout(15)
            a, b = self._take(2); n = b & 127
            if n == 126: n = struct.unpack(">H", self._take(2))[0]
            elif n == 127: n = struct.unpack(">Q", self._take(8))[0]
            if b & 128: self._take(4)
            d, op = self._take(n), a & 15
            if op == 8:
                self.closed = (str(struct.unpack(">H", d[:2])[0]) + " " + d[2:].decode("utf-8", "replace")).strip()[:160] if len(d) >= 2 else "closed"
                return None
            if op == 9: self._send(10, d); continue
            if op == 10: continue
            self.part += d
            if a & 128: r, self.part = self.part, b""; return r
    def close(self):
        try: self._send(8, struct.pack(">H", 1000))
        except Exception: pass
        try: self.s.close()
        except Exception: pass

def _ulaw16(b):   # G.711 mu-law bytes -> 16-bit little endian PCM
    out = bytearray()
    for x in b:
        x = ~x & 0xFF
        t = ((((x & 15) << 3) + 0x84) << ((x & 0x70) >> 4)) - 0x84
        out += struct.pack("<h", -t if x & 0x80 else t)
    return bytes(out)

def _pack(pcm):
    """her sound (24 kHz, 16 bit) small enough to read back: AAC through ffmpeg's pipes, nothing on the disk"""
    r = subprocess.run(["nice", "-n", "12", "ffmpeg", "-v", "error", "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", "pipe:0", "-c:a", "aac", "-b:a", "64k", "-f", "adts", "pipe:1"],
                       input=bytes(pcm), stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=60)
    return r.stdout

AGAIN = {"h": "ها يا فريدة؟ مستنيك تردي.", "w": "طب قولي.", "e": "(Answer the last thing that was said to you.)", "s": "ها؟"}   # asked again without the words themselves (the very same question came back empty again and again, the next one got both answers)

def run_case(case, clips, setups, key, connect=None):
    """one session. case: {name, setup, model, steps: [{clip} | {quiet: ms} | {text} | {end: 1} | {on: 1} / {off: 1}], after: ms,
    tool: {name: result | {response, scheduling} | null = no answer}, api: "v1alpha", mic: false, long: 1}. on / off = activityStart / activityEnd (the setup turned Google's own
    detection off); mic false = nothing is sent between the steps; {wait: ms} = a pause with nothing sent; {ctx, done} = a
    clientContent turn (done false = only context); {msg: a whole client message} (a picture, a new instruction);
    mark: 1 on a step = her answer is timed from it; rec: 1 = her sound is kept for `bench rec <case>`.
    → {name, model, connect ms, ev: [[ms, what]…], first: ms from the end of the last clip to her first sound, …}. The
    sound goes at the speed of speech (100 ms chunks), quiet as real silence, like a microphone."""
    r = {"name": str(case.get("name"))[:40], "model": str(case.get("model"))[:60], "connect": None, "first": None, "tools": [], "said": "", "heard": "", "audio_s": 0.0, "cuts": 0, "turns": 0, "ev": [], "use": [], "end": ""}
    t0 = time.time(); ms = lambda: int((time.time() - t0) * 1000)
    ws, snd = None, bytearray()
    try:
        ws = (connect or (lambda: WS(HOST, PATH % ("v1alpha" if case.get("api") == "v1alpha" else "v1beta") + urllib.parse.quote(key, safe=""))))()
        st = json.loads(json.dumps(setups[case["setup"]])); st["model"] = "models/" + case["model"]
        for k, v in (case.get("set") or {}).items():   # a field changed for this case (null = taken out)
            if v is None: st.pop(k, None)
            else: st[k] = v
        ws.send({"setup": st})
        while True:
            m = ws.recv(12)
            if m is None: r["end"] = ws.closed; return r
            if "setupComplete" in json.loads(m): break
        r["connect"] = ms(); go, st_, last = {"t": None}, {"said": False}, None
        audio = lambda b: ws.send({"realtimeInput": {"audio": {"data": base64.b64encode(b).decode(), "mimeType": "audio/pcm;rate=16000"}}})
        def talk():
            """what we say, step by step: yields the time to go on at (the same thread reads in between)"""
            nonlocal last
            nxt = time.time()
            def feed(pcm):
                nonlocal nxt
                for i in range(0, len(pcm), 3200): audio(pcm[i:i + 3200]); nxt = max(nxt + 0.1, time.time() - 0.3); yield nxt
            for s in case.get("steps") or []:
                if "clip" in s:
                    if s.get("fast"):   # the pre-roll: all at once, like the tablet's ring
                        p = clips[s["clip"]]
                        for i in range(0, len(p), 3200): audio(p[i:i + 3200])
                        nxt = time.time()
                    else: yield from feed(clips[s["clip"]])
                    go["t"] = ms(); r["ev"].append([go["t"], "spoken " + s["clip"]]); st_["said"] = False
                elif "quiet" in s: yield from feed(b"\0" * (int(s["quiet"]) * 32))
                elif "wait" in s: nxt = time.time() + min(120, int(s["wait"]) / 1000); yield nxt
                elif "ctx" in s: ws.send({"clientContent": {"turns": [{"role": "user", "parts": [{"text": str(s["ctx"])}]}], "turnComplete": bool(s.get("done"))}}); r["ev"].append([ms(), "context sent"])
                elif "ask" in s:   # one line of a whole talk (Dec 22): asked in writing, the next one goes once her answer is over
                    q = {"q": str(s["ask"])[-120:], "at": ms(), "first": None, "said": "", "tools": [], "done": None}; r.setdefault("talk", []).append(q)
                    if any(k in s for k in ("ok", "no", "words")): q["want"] = {k: s[k] for k in ("ok", "no", "words") if k in s}
                    go["t"] = ms(); last = time.time(); until = time.time() + min(30, int(s.get("max") or 15000) / 1000)
                    ws.send({"clientContent": {"turns": [{"role": "user", "parts": [{"text": str(s["ask"])}]}], "turnComplete": True}})
                    while q["done"] is None and time.time() < until: yield time.time() + 0.05
                    if case.get("re") and q["done"] is not None and not q["said"].strip() and not q["tools"]:   # an empty turn (Dec 23: 1 line in 60): asked again, each time in the next of the ways of `re`
                        f = case["re"][_st["re_n"] % len(case["re"])]; _st["re_n"] += 1; q["re"], q["done"] = f, None; x = AGAIN[f] if f in AGAIN else str(s["ask"]) if f in "am" else "يا فريدة، ردّي عليا: " + str(s["ask"]).split("\n\n")[-1] if f in "nk" else "(لسه ماردّيتيش عليه.)\n\n" + str(s["ask"])   # n / k = the tablet's nudge, k between the marks as m
                        r["ev"].append([ms(), "asked again " + f]); until = time.time() + 12; last = time.time()
                        if f in "mk": ws.send({"realtimeInput": {"activityStart": {}}}); ws.send({"realtimeInput": {"text": x}}); ws.send({"realtimeInput": {"activityEnd": {}}})
                        else: ws.send({"clientContent": {"turns": [{"role": "user", "parts": [{"text": x}]}], "turnComplete": True}})
                        while q["done"] is None and time.time() < until: yield time.time() + 0.05
                    nxt = time.time() + int(s.get("gap") or 300) / 1000; yield nxt
                elif "text" in s: ws.send({"realtimeInput": {"text": str(s["text"])}}); r["ev"].append([ms(), "text sent"])
                elif "msg" in s: ws.send(s["msg"]); r["ev"].append([ms(), "sent " + "/".join(str(k) for k in s["msg"])[:40]])
                elif "end" in s: ws.send({"realtimeInput": {"audioStreamEnd": True}}); r["ev"].append([ms(), "end sent"])
                elif "on" in s: ws.send({"realtimeInput": {"activityStart": {}}}); r["ev"].append([ms(), "on"])
                elif "off" in s: ws.send({"realtimeInput": {"activityEnd": {}}}); r["ev"].append([ms(), "off"])
                if s.get("mark"): go["t"] = ms()
                if last and "wait" not in s: last = time.time()   # she has the case's `after` from OUR last step too (Dec 22: a second ask was cut before she could answer)
            while case.get("mic") is not False: yield from feed(b"\0" * 3200)   # the microphone stays open
        t, at = talk(), time.time()
        lim, new = min(LONG_S if case.get("long") else MAX_CASE_S, float(case.get("max_s") or 20)), True
        while ms() < lim * 1000 + r["connect"]:
            if last and r["turns"] and time.time() - last > float(case.get("after") or 2500) / 1000 and go["t"] and (t is None or (case.get("mic") is not False and not r.get("talk")) or not any("wait" in x or "ask" in x for x in case["steps"])): break
            if t is not None and time.time() >= at:
                at = next(t, None)
                if at is None: t = None
            try: raw = ws.recv(min(0.25, max(0.002, at - time.time())) if t is not None else 0.25)
            except (socket.timeout, TimeoutError): continue
            if raw is None: r["end"] = ws.closed; break
            m = json.loads(raw); sc = m.get("serverContent") or {}
            for p in (sc.get("modelTurn") or {}).get("parts") or []:
                d = (p.get("inlineData") or {}).get("data")
                if d:
                    if r.get("talk") and r["talk"][-1]["first"] is None: r["talk"][-1]["first"] = ms() - r["talk"][-1]["at"]
                    if new: r["ev"].append([ms(), "her sound"]); new = False
                    if r["first"] is None and go["t"] is not None: r["first"] = ms() - go["t"]
                    r["audio_s"] = round(r["audio_s"] + len(d) * 3 / 4 / 48000, 2); last = time.time()
                    if case.get("rec") and len(snd) < REC_S * 48000: snd += base64.b64decode(d)
                    if case.get("trace") and r.get("talk"): q = r["talk"][-1]; q["a_ms"] = q.get("a_ms", 0) + int(len(d) * 3 / 4 / 48); (q.setdefault("p", []) if len(q.get("p") or []) < 10 else []).append([ms() - q["at"], int(len(d) * 3 / 4 / 48)]); q.setdefault("a0", ms() - q["at"]); q["a1"] = ms() - q["at"]   # her sound so far (ms); when its first and last piece came
                elif p.get("text"): r["ev"].append([ms(), "part text: " + p["text"][:80]])
            if (sc.get("inputTranscription") or {}).get("text") and not st_["said"]: st_["said"] = True; r["ev"].append([ms(), "his words"])
            if (sc.get("inputTranscription") or {}).get("text"):
                r["heard"] = (r["heard"] + sc["inputTranscription"]["text"])[-300:]
                if go["t"] is not None: r["words"] = ms() - go["t"]   # his last words written, from the end of his turn
                if r.get("mid") and len(r["ev"]) < 80: r["ev"].append([ms(), "=" + sc["inputTranscription"]["text"][-60:]])
            if (sc.get("interimInputTranscription") or {}).get("text"):   # a transcription voice: his words while he still speaks
                r["mid"] = r.get("mid", 0) + 1
                if r["mid"] <= 25: r["ev"].append([ms(), "~" + sc["interimInputTranscription"]["text"][-60:]])
            if (sc.get("outputTranscription") or {}).get("text"):
                if r["said"] and st_.get("cut"): r["said"] += " ¦ "   # another answer begins
                st_["cut"] = False; r["said"] = (r["said"] + sc["outputTranscription"]["text"])[-500:]
                if r.get("talk"): r["talk"][-1]["said"] = (r["talk"][-1]["said"] + sc["outputTranscription"]["text"])[:600]
                if case.get("trace") and r.get("talk"): q = r["talk"][-1]; q.setdefault("tr", []).append([ms() - q["at"], q.get("a_ms", 0), sc["outputTranscription"]["text"][:40]])   # do her words come before the sound of them?
            if sc.get("interrupted"): r["cuts"] += 1; r["ev"].append([ms(), "cut"]); new = True
            if sc.get("turnComplete") or sc.get("interrupted"): st_["cut"] = True
            if sc.get("turnComplete") and r.get("talk"): r["talk"][-1]["done"] = ms()
            why = {k: v for k, v in sc.items() if k not in ("modelTurn", "outputTranscription", "inputTranscription", "interimInputTranscription", "generationComplete", "turnComplete", "interrupted")}
            if why and len(r["ev"]) < 80: r["ev"].append([ms(), "said why: " + json.dumps(why, ensure_ascii=False)[:160]])   # turnCompleteReason and whatever else Google says beside a turn (an empty one, Dec 23)
            if why.get("turnCompleteReason") and r.get("talk"): r["talk"][-1]["why"] = str(why["turnCompleteReason"])[:40]
            if sc.get("turnComplete"): r["turns"] += 1; r["ev"].append([ms(), "turn done"]); new = True; last = time.time()
            fcs = (m.get("toolCall") or {}).get("functionCalls") or []
            if fcs:
                out = []
                for f in fcs:
                    r["tools"].append(str(f.get("name")) + json.dumps(f.get("args") or {}, ensure_ascii=False)[:max(120, min(8000, int(case.get("args") or 0)))])   # (args: a case about what she draws keeps the whole drawing)
                    if r.get("talk"): r["talk"][-1]["tools"].append(r["tools"][-1])
                    r["ev"].append([ms(), "tool " + str(f.get("name"))])
                    a = (case.get("tool") or {}).get(f.get("name"), "ok")
                    if a is not None: out.append({"id": f.get("id"), "name": f.get("name"), **(a if isinstance(a, dict) else {"response": {"result": a}})})
                if out: ws.send({"toolResponse": {"functionResponses": out}})
                last = time.time()
            if m.get("usageMetadata"): u = m["usageMetadata"]; r["use"] = (r["use"] + [[ms(), u.get("promptTokenCount"), u.get("responseTokenCount"), u.get("totalTokenCount")]])[-12:]
    except Exception as e: r["end"] = (type(e).__name__ + ": " + str(e))[:160].replace(key or "\0", "KEY")
    finally:
        if ws: ws.close()
    r["ev"] = sorted(r["ev"], key=lambda x: x[0])[:40]
    if snd and case.get("trace"): r["gaps"] = _gaps(snd)
    if snd:
        try: b = _pack(snd)
        except Exception as e: b, r["rec"] = b"", type(e).__name__
        if b:
            r["rec"] = len(b)
            with _st["lock"]: _st["rec"][r["name"]] = base64.b64encode(b).decode()
    return r

def _gaps(pcm, least=100):
    """the quiet places in her sound (24 kHz), [from ms, to ms]: where one sentence ends and the next begins"""
    fr = [pcm[i:i + 960] for i in range(0, len(pcm) - 959, 960)]; v = [max(map(abs, struct.unpack("<480h", x))) for x in fr]; lim = max(v or [0]) * 0.03; out, a = [], None
    for i, x in enumerate(v + [1 << 20]):
        if x <= lim: a = i if a is None else a
        elif a is not None:
            if (i - a) * 20 >= least: out.append([a * 20, i * 20])
            a = None
    return out[:40]

def run(job, key, only=""):
    clips = {k: (_ulaw16(base64.b64decode(v["ulaw"])) if isinstance(v, dict) else b"") for k, v in (job.get("clips") or {}).items()}
    cases = [c for c in job.get("cases") or [] if not only or only in str(c.get("name"))][:MAX_CASES]
    with _st["lock"]: _st.update(of=len(cases), done=0, res=[None] * len(cases), rec={})
    it = iter(list(enumerate(cases))); il = threading.Lock()
    def work():
        while True:
            with il: n = next(it, None)
            if n is None: return
            x = ear_case(n[1], clips, key) if "ear" in n[1] else run_case(n[1], clips, job.get("setups") or {}, key)
            with _st["lock"]: _st["res"][n[0]] = x; _st["done"] += 1
    ts = [threading.Thread(target=work, daemon=True) for _ in range(max(1, min(PAR, int(job.get("par") or 2))))]
    for t in ts: t.start()
    for t in ts: t.join()

JUDGE = ("Two recordings of the same Egyptian woman's voice, a helper talking with a family in Cairo: first recording 1, then recording 2. You are a strict native speaker of Cairo Egyptian Arabic. "
         "Judge only HOW it is spoken, not what is said. Answer with JSON only: {\"egyptian\": [a, b], \"clear\": [a, b], \"natural\": [a, b], \"better\": 0|1|2, \"why\": \"at most 25 words: any word said in a foreign or non-Cairene way, swallowed, cut or robotic, and in which recording\"}. "
         "a and b are 1 to 10 for recordings 1 and 2: egyptian = a Cairene accent (qaf as a hamza, hard g), clear = every word whole, natural = a living person's tone. better 0 = no real difference.")

def _asker(model, key):
    """ask(body) → the answer's text, from the first of these models that has requests left (429) and is still there (404)"""
    names = [model] if isinstance(model, str) else list(model)
    def ask(body):
        while True:
            name = names[0]; q = urllib.request.Request(f"https://{HOST}/v1beta/models/{name}:generateContent", data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "x-goog-api-key": key})
            try:
                with urllib.request.urlopen(q, timeout=60) as x: return json.loads(x.read())
            except urllib.error.HTTPError as e:
                if e.code not in (404, 429) or len(names) < 2: raise
                if names[0] == name: names.pop(0)
    return ask

EARS = ["gemini-flash-latest", "gemini-flash-lite-latest", "gemini-2.5-flash-lite"]
HEAR = ("A recording of a woman speaking Cairo Egyptian Arabic. Write exactly the words that are heard, in Arabic letters, every number in words as she says it (never digits), and nothing else. "
        "If it stops in the middle of a sentence or a word, end with «…». If nothing is said, write «-».")

def listen(res, key, model, post=None, par=3):
    """Dec 23: Google's own written copy of her voice leaves numbers out («الساعة دلوقتي» for «الساعة دلوقتي تسعة ونص وخمسة»): the recorded lines (rec: 1) are
    written down again from the sound itself; a line with one question is graded on that (its first copy stays in said0)"""
    ask = post or _asker(model, key); it = iter([x for x in res if x]); il = threading.Lock()
    def work():
        while True:
            with il: x = next(it, None)
            if x is None: return
            with _st["lock"]: b = _st["rec"].get(x["name"])
            if not b: continue
            try:
                j = ask({"contents": [{"role": "user", "parts": [{"text": HEAR}, {"inlineData": {"mimeType": "audio/aac", "data": b}}]}], "generationConfig": {"temperature": 0}})
                t = re.sub(r"\s+", " ", "".join(p.get("text") or "" for p in j["candidates"][0]["content"]["parts"] if not p.get("thought"))).strip()[:400]; x["by_ear"] = t
                if len(x.get("talk") or []) == 1: q = x["talk"][0]; q["said0"], q["said"] = q["said"], "" if t == "-" else t
            except Exception as e: x["by_ear_err"] = (type(e).__name__ + ": " + str(e))[:120].replace(key or "\0", "KEY")
    ts = [threading.Thread(target=work, daemon=True) for _ in range(par)]
    for t in ts: t.start()
    for t in ts: t.join()
    return res

def _wav(pcm, rate=16000):
    return b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, rate, rate * 2, 2, 16) + b"data" + struct.pack("<I", len(pcm)) + pcm

def ear_case(case, clips, key, post=None):
    """Dec 23: a clip heard by a model that isn't live (generateContent with the sound), beside the live transcription: {name, ear: clip, model: one or a
    list, prompt, gen: more of its generationConfig} → heard = what it wrote, words = the ms it took (from the end of his words)"""
    r = {"name": str(case.get("name"))[:40], "model": str(case.get("model"))[:60], "first": None, "tools": [], "said": "", "heard": "", "turns": 1, "ev": [], "end": ""}; t0 = time.time()
    try:
        j = (post or _asker(case["model"], key))({"contents": [{"role": "user", "parts": [{"text": str(case.get("prompt") or "")}, {"inlineData": {"mimeType": "audio/wav", "data": base64.b64encode(_wav(clips[case["ear"]])).decode()}}]}], "generationConfig": {"temperature": 0, **(case.get("gen") or {})}})
        r["heard"] = re.sub(r"\s+", " ", "".join(p.get("text") or "" for p in j["candidates"][0]["content"].get("parts") or [] if not p.get("thought"))).strip()[:300]; r["model"] = str(j.get("modelVersion") or r["model"])[:60]
    except Exception as e: r["end"] = (type(e).__name__ + ": " + str(e))[:160].replace(key or "\0", "KEY")
    r["words"] = int((time.time() - t0) * 1000); return r

def judge(pairs, key, model, post=None):
    """Dec 23: which of two kept recordings sounds more like a Cairene (a listening model; every other pair the other way round, so the
    place doesn't decide). pairs: [[case a, case b]…] → [{a, b, egyptian: [a, b], clear, natural, better: "a" | "b" | "=", why}]"""
    go = _asker(model, key)
    out = []
    for n, (a, b) in enumerate(pairs[:12]):
        with _st["lock"]: sa, sb = _st["rec"].get(a), _st["rec"].get(b)
        o = {"a": a, "b": b}; out.append(o)
        if not sa or not sb: o["err"] = "no sound kept"; continue
        flip = n % 2 == 1; one, two = (sb, sa) if flip else (sa, sb)
        try:
            j = (post or go)({"contents": [{"role": "user", "parts": [{"text": JUDGE}, {"text": "Recording 1:"}, {"inlineData": {"mimeType": "audio/aac", "data": one}}, {"text": "Recording 2:"}, {"inlineData": {"mimeType": "audio/aac", "data": two}}]}],
                              "generationConfig": {"responseMimeType": "application/json", "temperature": 0}})
            v = json.loads("".join(p.get("text") or "" for p in j["candidates"][0]["content"]["parts"]))
            for k in ("egyptian", "clear", "natural"): o[k] = (list(v.get(k) or []) + [None, None])[:2][::-1 if flip else 1]
            w = v.get("better"); o["better"] = "=" if w not in (1, 2) else ("a" if (w == 1) != flip else "b"); o["why"] = str(v.get("why") or "")[:220] + (" (1 = b)" if flip else " (1 = a)")
        except Exception as e: o["err"] = (type(e).__name__ + ": " + str(e))[:120].replace(key or "\0", "KEY")
    return out

def grade(q):
    """what is wrong with one line of a whole talk: none = not a sound and not a tool, ok = what it must have isn't there, no = something it mustn't have, long"""
    w, said = q.get("want") or {}, re.sub(r"\s+", " ", q["said"]).strip(); t = (said + " " + " ".join(q["tools"])).strip(); bad = []
    if not t: bad.append("none")
    elif w.get("ok") and not re.search(w["ok"], t): bad.append("ok")
    if w.get("no") and re.search(w["no"], t): bad.append("no")
    if w.get("words") and len(said.split()) > int(w["words"]): bad.append("long")
    return bad

def total(res):
    """a run of graded talks in one line: right lines, silent ones, the time to her first sound (median, worst tenth), her words a line, sessions Google dropped"""
    qs = [q for x in res if x for q in x.get("talk") or [] if q.get("want")]
    if not qs: return ""
    wy = {}
    for q in qs:
        if q.get("why"): wy[q["why"]] = wy.get(q["why"], 0) + 1
    re_ = [q["re"] + ("+" if q["said"].strip() or q["tools"] else "-") for q in qs if q.get("re")]   # asked again after an empty turn: the way, and did it bring an answer
    b = [grade(q) for q in qs]; f = sorted(q["first"] for q in qs if q["first"] is not None); w = sorted(len(q["said"].split()) for q in qs if q["said"].strip())
    return (f"right {sum(not x for x in b)}/{len(qs)} · none {sum('none' in x for x in b)} · ok {sum('ok' in x for x in b)} · no {sum('no' in x for x in b)} · long {sum('long' in x for x in b)}"
            f" · first {f[len(f) // 2] if f else None}/{f[len(f) * 9 // 10] if f else None} · words {w[len(w) // 2] if w else None} · dead {sum(bool(x and x.get('end')) for x in res)}" + (" · again " + " ".join(re_) if re_ else "") + (" · why " + " ".join(f"{k} {n}" for k, n in wy.items()) if wy else ""))

def line(x):
    """one case in one short line: name | ms to her first sound | ms to his last words | tools | heard | said | how it ended"""
    end = " ".join(y for y in ((f"cut{x['cuts']}" if x.get("cuts") else ""), (f"turns{x['turns']}" if x.get("turns") != 1 else ""), x.get("end") or "", f"rec{x['rec']}" if x.get("rec") else "") if y)
    if any(q.get("want") for q in x.get("talk") or []):   # graded: only what went wrong
        g = [(i + 1, q, grade(q)) for i, q in enumerate(x["talk"])]
        return f"{x['name']} {sum(not b for _, _, b in g)}/{len(g)}" + "".join(f" ¶ {i} {'+'.join(b)}: {q['said'].strip()[:140]}" + (f" [{' '.join(q['tools'])[:90]}]" if q["tools"] else "") for i, q, b in g if b) + (" | " + end if x.get("end") else "")
    if x.get("talk"):   # a whole talk: a piece per line of it
        return x["name"] + "".join(f" ¶ {q['first']} {q['said'].strip()[:200]}" + (f" [{' '.join(q['tools'])[:120]}]" if q["tools"] else "") for q in x["talk"]) + (" | " + end if x.get("end") else "")
    return " | ".join([x["name"], str(x.get("first")), str(x.get("words")), " ".join(x.get("tools") or [])[:160], str(x.get("heard") or "").strip()[:140], str(x.get("said") or "").strip()[:260], end])

def cmd(what, key, repo):
    """`bench` = the last run's numbers, a short line each; `bench full [case]` = with what happened when; `bench <ref>/<name> [only]` = run farida/tests/bench/<name>.json of that branch;
    `bench said [case]` = the talks to read, `bench rec <case> [piece]` = her sound in that case (AAC, base64, in pieces of 60 000 letters), `bench rec all [piece] [size]` = of every case together"""
    what = str(what or "").strip()
    q = re.fullmatch(r"rec all(?: (\d{1,3}))?(?: (\d{2,4}))?", what)
    if q:   # every kept sound of the run together (the songs' takes: 24 of them a run), in big pieces: `rec all <piece> <thousands of letters in one>`
        with _st["lock"]: k, b = len(_st["rec"]), json.dumps(_st["rec"], separators=(",", ":"))
        n, size = int(q.group(1) or 0), max(60, min(2000, int(q.group(2) or 300))) * 1000
        return json.dumps({"all": k, "piece": n, "of": -(-len(b) // size), "part": b[n * size:(n + 1) * size]})
    q = re.fullmatch(r"rec ([\w.-]{1,40})(?: (\d{1,2}))?", what)
    if q:
        with _st["lock"]: b = _st["rec"].get(q.group(1))
        n = int(q.group(2) or 0)
        if not b: return json.dumps({"case": q.group(1), "of": 0})
        x = b[n * PIECE:(n + 1) * PIECE]
        return json.dumps({"case": q.group(1), "piece": n, "of": -(-len(b) // PIECE), "b64": x, "pad": "." * max(0, PIECE - len(x))})   # (always a long answer: the reader's side keeps long ones in a file)
    if what == "said" or re.fullmatch(r"said [\w.-]{1,40}", what):   # every line of the talks, short, to be read: what he said → what she said
        with _st["lock"]: l = [x for x in _st["res"] if x and x.get("talk") and what[5:] in x["name"]]
        return "\n".join(x["name"] + ": " + " ¶ ".join(q["q"].split("\n\n")[-1].strip()[-70:] + " → " + (q.get("said") or "").strip()[:170] + (f" [{' '.join(q['tools'])[:60]}]" if q["tools"] else "") for q in x["talk"]) for x in l) or "nothing"
    if what in ("", "full") or re.fullmatch(r"full [\w.-]{1,40}", what):
        with _st["lock"]: st = {k: _st[k] for k in ("run", "done", "of", "err", "res")} | {"ago_s": int(time.time() - _st["at"]) if _st["at"] else None}
        if what: st["res"] = [x for x in st["res"] if x and what[5:] in x["name"]]
        else:
            st["sum"] = total(st["res"]); st["res"] = [line(x) for x in st["res"] if x]
            if _st.get("judge"): st["judge"] = _st["judge"]
        return json.dumps(st, ensure_ascii=False)
    m = re.fullmatch(r"([A-Za-z0-9][\w-]{0,59})/([\w-]{1,40})(?: ([\w.-]{1,40}))?", what)
    if not m: return "bench <branch>/<name> [only]"
    if not key: return "no Gemini key from the phone yet"
    with _st["lock"]:
        if _st["run"] and _st["done"] < _st["of"] and time.time() - _st["at"] < 900: return f"one is running: {_st['done']} of {_st['of']}"
        _st.update(run=what, at=time.time(), done=0, of=1, res=[], err="", judge=[])
    def go():
        try:
            with urllib.request.urlopen(f"https://raw.githubusercontent.com/{repo}/{m.group(1)}/farida/tests/bench/{m.group(2)}.json?t={int(time.time())}", timeout=30) as r: job = json.loads(r.read(8 << 20))
            run(job, key, m.group(3) or "")
            if job.get("hear"): listen(_st["res"], key, job.get("judge_model") or EARS)
            if job.get("judge"):
                v = judge(job["judge"], key, job.get("judge_model") or EARS)
                with _st["lock"]: _st["judge"] = v
        except Exception as e:
            with _st["lock"]: _st.update(err=(type(e).__name__ + ": " + str(e))[:160].replace(key, "KEY"), of=_st["done"])
    threading.Thread(target=go, daemon=True).start()
    return "started; `house farida bench` shows the numbers in a minute or two"
