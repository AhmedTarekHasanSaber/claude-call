"""live_bench.py (Dec 22): the tiny WebSocket client and one measured case against a local stand-in for Google's Live API.
python3.11 -m unittest home-agent/tests/test_live_bench.py"""
import io, base64, hashlib, json, os, shutil, socket, ssl, struct, subprocess, sys, tempfile, threading, time, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import live_bench as lb  # noqa: E402


class Fake:
    """accepts one client: reads masked frames, answers setup, and after the clip's end (1 s of quiet) sends sound + a tool call"""
    ARGS = {"style": "funny"}
    def __init__(self, leak=False, refuse="", tls=None, chatty=False, later=False, slow=0, empty=0):
        self.got, self.leak, self.refuse, self.tls, self.chatty, self.later, self.slow, self.empty = [], leak, refuse, tls, chatty, later, slow, empty
        self.l = socket.create_server(("127.0.0.1", 0)); self.port = self.l.getsockname()[1]
        threading.Thread(target=self.go, daemon=True).start()
    def frame(self, obj, op=2):
        d = json.dumps(obj, ensure_ascii=False).encode() if not isinstance(obj, bytes) else obj
        n = len(d); return bytes([128 | op]) + (bytes([n]) if n < 126 else bytes([126]) + struct.pack(">H", n) if n < 65536 else bytes([127]) + struct.pack(">Q", n)) + d
    def go(self):
        c, _ = self.l.accept(); self.l.close()
        if self.tls: c = self.tls.wrap_socket(c, server_side=True)
        with c, c.makefile("rb") as f: self.serve(c, f)
    def serve(self, c, f):
        h = b""
        while not h.endswith(b"\r\n\r\n"): h += f.readline()
        self.path = h.split(b" ")[1].decode()
        k = [x.split(b": ")[1].strip() for x in h.split(b"\r\n") if x.lower().startswith(b"sec-websocket-key")][0]
        c.sendall(b"HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: "
                  + base64.b64encode(hashlib.sha1(k + b"258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest()) + b"\r\n\r\n")
        quiet, answered = 0, False
        try:
            while True:
                a, b = f.read(2); n = b & 127
                if n == 126: n = struct.unpack(">H", f.read(2))[0]
                elif n == 127: n = struct.unpack(">Q", f.read(8))[0]
                m = f.read(4); d = bytes(x ^ m[i % 4] for i, x in enumerate(f.read(n)))
                if a & 15 == 8: return
                o = json.loads(d); self.got.append(o)
                if "setup" in o:
                    if self.refuse: c.sendall(self.frame(struct.pack(">H", 1008) + self.refuse.encode(), 8)); return
                    c.sendall(self.frame({"setupComplete": {}}))
                if self.later and "activityEnd" in o.get("realtimeInput", {}):   # each marked turn answered 0.3 s after it
                    time.sleep(0.3); answered = True
                    c.sendall(self.frame({"serverContent": {"interimInputTranscription": {"text": "كم"}}}))
                    c.sendall(self.frame({"serverContent": {"inputTranscription": {"text": "كمان"}, "modelTurn": {"parts": [{"inlineData": {"data": base64.b64encode(b"\1\0" * 2400).decode()}}]}}}))
                    c.sendall(self.frame({"serverContent": {"turnComplete": True}}))
                t = o.get("clientContent", {}).get("turns", [{"parts": [{}]}])[0]["parts"][0].get("text")
                if t and o["clientContent"].get("turnComplete"):   # asked in writing: a tool for the first, then words and sound
                    self.asked = getattr(self, "asked", 0) + 1
                    if self.empty and self.asked == self.empty: c.sendall(self.frame({"serverContent": {"turnComplete": True, "turnCompleteReason": "MALFORMED_FUNCTION_CALL"}})); continue   # a slip of Google's: over with nothing
                    if self.asked == 1: c.sendall(self.frame({"toolCall": {"functionCalls": [{"id": "9", "name": "send_command", "args": {"command": "x"}}]}}))
                    c.sendall(self.frame({"serverContent": {"outputTranscription": {"text": "رد " + t}, "modelTurn": {"parts": [{"inlineData": {"data": base64.b64encode(b"\1\0" * 2400).decode()}}]}}}))
                    time.sleep(self.slow); c.sendall(self.frame({"serverContent": {"turnComplete": True}}))
                if "realtimeInput" in o and "audio" in o["realtimeInput"]:
                    if self.chatty: c.sendall(self.frame({"serverContent": {"inputTranscription": {"text": "."}, "x": "y" * 30000}}))
                    p = base64.b64decode(o["realtimeInput"]["audio"]["data"]); quiet = quiet + 1 if not any(p) else 0
                    if quiet == 5 and not answered:
                        answered = True
                        c.sendall(self.frame({"serverContent": {"inputTranscription": {"text": "يا فريدة"}}}))
                        if not self.leak: c.sendall(self.frame({"toolCall": {"functionCalls": [{"id": "1", "name": "make_faces", "args": self.ARGS}]}}))
                        snd = base64.b64encode(b"\1\0" * 40000).decode()   # (> 64 KB: the 8-byte length)
                        c.sendall(self.frame({"serverContent": {"modelTurn": {"parts": [{"inlineData": {"data": snd}}]}, "outputTranscription": {"text": "make_faces{style:funny}" if self.leak else "حاضر"}}}))
                        c.sendall(self.frame({"serverContent": {"turnComplete": True}}))
        except Exception: pass


class Bench(unittest.TestCase):
    CLIP = {"c": b"\x10\x20" * 8000}   # 0.5 s of sound
    SET = {"s": {"systemInstruction": {"parts": [{"text": "x" * 70000}]}, "tools": [{"functionDeclarations": [{"name": "make_faces"}]}]}}
    def case(self, srv, **k):
        return lb.run_case({"name": "n", "setup": "s", "model": "m-1", "steps": [{"clip": "c"}], "after": 400, "max_s": 6, **k}, self.CLIP, self.SET, "KEYKEYKEY",
                           connect=lambda: lb.WS("127.0.0.1", "/x?key=KEYKEYKEY", srv.port, tls=False))
    def test_a_measured_answer(self):
        srv = Fake(); r = self.case(srv, set={"proactivity": {"proactiveAudio": True}})
        self.assertEqual((r["end"], r["heard"], r["said"], r["turns"]), ("", "يا فريدة", "حاضر", 1))
        self.assertTrue(350 <= r["first"] <= 1500, r["first"])                      # from the end of the clip to her first sound
        self.assertEqual(r["tools"], ['make_faces{"style": "funny"}']); self.assertAlmostEqual(r["audio_s"], 1.67, 1)
        st = srv.got[0]["setup"]
        self.assertEqual((st["model"], st["proactivity"], len(st["systemInstruction"]["parts"][0]["text"])), ("models/m-1", {"proactiveAudio": True}, 70000))
        time.sleep(0.1)
        self.assertEqual([x["toolResponse"]["functionResponses"][0]["name"] for x in srv.got if "toolResponse" in x], ["make_faces"])
    def test_a_tool_answered_quietly_or_not_at_all(self):
        srv = Fake(); self.case(srv, tool={"make_faces": {"response": {"result": "ok"}, "scheduling": "SILENT"}}); time.sleep(0.1)
        self.assertEqual([x["toolResponse"]["functionResponses"][0]["scheduling"] for x in srv.got if "toolResponse" in x], ["SILENT"])
        srv = Fake(); r = self.case(srv, tool={"make_faces": None}); time.sleep(0.1)
        self.assertEqual(([x for x in srv.got if "toolResponse" in x], len(r["tools"])), ([], 1))
    def test_a_long_drawing_is_kept_when_asked(self):   # Dec 24: what she draws over a child's drawing, read whole
        with mock.patch.object(Fake, "ARGS", {"svg": "M 1 1 " * 300}): a, b = self.case(Fake())["tools"][0], self.case(Fake(), args=6000)["tools"][0]
        self.assertEqual(len(a), len("make_faces") + 120); self.assertEqual(json.loads(b[len("make_faces"):]), {"svg": "M 1 1 " * 300})
    def test_a_call_written_as_words_is_not_a_tool(self):
        r = self.case(Fake(leak=True)); self.assertEqual((r["tools"], r["said"]), ([], "make_faces{style:funny}"))
    def test_a_whole_message_and_her_sound_kept(self):
        srv = Fake(); lb._st["rec"].clear()
        pic = {"clientContent": {"turns": [{"role": "user", "parts": [{"inlineData": {"mimeType": "image/jpeg", "data": "AA=="}}]}], "turnComplete": True}}
        r = self.case(srv, name="snd-1", rec=1, steps=[{"msg": pic, "mark": 1}, {"clip": "c"}])
        self.assertIn(pic, srv.got); self.assertIn("sent clientContent", [x[1] for x in r["ev"]])
        if not shutil.which("ffmpeg"): return
        self.assertGreater(r["rec"], 200)
        a = json.loads(lb.cmd("rec snd-1", "", "x/y")); self.assertEqual((a["piece"], a["of"]), (0, 1))
        self.assertEqual(base64.b64decode(a["b64"])[:1], b"\xff")                     # an AAC (ADTS) stream
        self.assertGreaterEqual(len(a["b64"]) + len(a["pad"]), lb.PIECE)        # always a long answer (its reader keeps those in a file)
        self.assertEqual(json.loads(lb.cmd("rec other", "", "x/y"))["of"], 0)
        with lb._st["lock"]: lb._st["rec"] = {"a": "QUFB" * 20000, "b": "QkJC"}   # every sound of the run together, in pieces of the size that was asked for
        l = [json.loads(lb.cmd(f"rec all {i} 60", "", "x/y")) for i in range(2)]; self.assertEqual([(x["all"], x["piece"], x["of"]) for x in l], [(2, 0, 2), (2, 1, 2)]); self.assertEqual(json.loads("".join(x["part"] for x in l)), lb._st["rec"])
        self.assertEqual(json.loads(json.loads(lb.cmd("rec all", "", "x/y"))["part"])["b"], "QkJC"); lb._st["rec"].clear(); self.assertEqual(json.loads(lb.cmd("rec all", "", "x/y"))["part"], "{}")
    def test_the_turn_marked_by_us(self):
        srv = Fake(); self.case(srv, steps=[{"ctx": "who is here"}, {"on": 1}, {"clip": "c", "fast": 1}, {"off": 1}, {"wait": 300}], mic=False, max_s=1)
        k = [next(iter(x["realtimeInput"])) for x in srv.got if "realtimeInput" in x]
        self.assertEqual(k, ["activityStart"] + ["audio"] * 5 + ["activityEnd"])   # 0.5 s = 5 chunks, all between the marks; nothing after them
        c = [x["clientContent"] for x in srv.got if "clientContent" in x]
        self.assertEqual((c[0]["turns"][0]["parts"][0]["text"], c[0]["turnComplete"]), ("who is here", False))
    def test_a_second_ask_gets_its_time(self):   # Dec 22: talk3b's second asks were cut the moment they were said
        t = [{"on": 1}, {"clip": "c", "fast": 1}, {"off": 1}]
        srv = Fake(later=True); r = self.case(srv, steps=t + [{"wait": 900}] + t, mic=False, after=700, max_s=8)
        self.assertEqual((r["turns"], [w for _, w in r["ev"]].count("her sound"), [w for _, w in r["ev"]].count("his words")), (2, 2, 2))
        self.assertEqual([w for _, w in r["ev"] if w[0] in "~="], ["~كم", "=كمان", "~كم", "=كمان"])   # a transcription's words as they come, then for good
    def test_a_whole_talk(self):   # Dec 22 night: many lines one after the other, each with its own time, words and tools
        srv = Fake(); r = self.case(srv, mic=False, steps=[{"ask": "أ", "gap": 50}, {"ask": "ب", "gap": 50}, {"ask": "ج", "gap": 50}])
        self.assertEqual([(q["q"], q["said"], q["tools"]) for q in r["talk"]], [("أ", "رد أ", ['send_command{"command": "x"}']), ("ب", "رد ب", []), ("ج", "رد ج", [])])
        self.assertTrue(all(0 <= q["first"] < 1000 and q["done"] for q in r["talk"]), r["talk"]); self.assertEqual(r["said"], "رد أ ¦ رد ب ¦ رد ج")
        x = lb.line(r).split(" ¶ "); self.assertEqual(len(x), 4); self.assertTrue(x[1].endswith('رد أ [send_command{"command": "x"}]'), x[1])
    def test_a_talk_is_graded(self):   # what each line must have or mustn't: a run of a hundred lines in one number and only the wrong ones written
        srv = Fake(); r = self.case(srv, mic=False, steps=[{"ask": "أ", "gap": 50, "ok": "رد"}, {"ask": "ب", "gap": 50, "ok": "قطة"}, {"ask": "ج", "gap": 50, "no": "ج$", "words": 1}, {"ask": "د", "gap": 50, "ok": "send_command|رد د"}])
        self.assertEqual([lb.grade(q) for q in r["talk"]], [[], ["ok"], ["no", "long"], []])
        x = lb.line(r); self.assertTrue(x.startswith("n 2/4 ¶ 2 ok: رد ب ¶ 3 no+long: رد ج"), x)
        t = lb.total([r, None]); self.assertTrue(t.startswith("right 2/4 · none 0 · ok 1 · no 1 · long 1 · first "), t); self.assertTrue(t.endswith("· words 2 · dead 0"), t)
        self.assertEqual(lb.grade({"said": " ", "tools": [], "want": {"no": "x"}}), ["none"]); self.assertEqual(lb.grade({"said": "", "tools": ["stay_quiet{}"], "want": {"ok": "^stay_quiet"}}), [])
    def test_an_empty_turn_is_asked_again(self):
        srv = Fake(empty=2); r = self.case(srv, mic=False, re=["b"], steps=[{"ask": x, "gap": 50, "ok": "رد"} for x in "أبج"])
        self.assertEqual([q.get("re") for q in r["talk"]], [None, "b", None]); self.assertIn("ب", r["talk"][1]["said"]); self.assertIn("· again b+", lb.total([r])); self.assertIn("right 3/3", lb.total([r])); self.assertIn("· why MALFORMED_FUNCTION_CALL 1", lb.total([r]))
        srv = Fake(empty=2); r = self.case(srv, mic=False, steps=[{"ask": x, "gap": 50, "ok": "رد"} for x in "أبج"]); self.assertIn("right 2/3 · none 1", lb.total([r]))   # without it: counted as nothing
    def test_a_whole_talk_waits_for_her(self):   # talks1 (Dec 22 night): her sound comes faster than she says it, the turn's end much later; every talk stopped at its second line
        srv = Fake(slow=0.6); r = self.case(srv, mic=False, after=300, max_s=12, steps=[{"ask": x, "gap": 50} for x in "أبجد"])
        self.assertEqual([(q["said"], bool(q["done"])) for q in r["talk"]], [("رد أ", True), ("رد ب", True), ("رد ج", True), ("رد د", True)]); self.assertEqual(r["turns"], 4)
    @unittest.skipUnless(shutil.which("openssl"), "openssl")
    def test_over_tls_while_both_sides_talk(self):
        """the first real run (Dec 22) read and wrote one TLS socket from two threads: every session «closed» in the middle"""
        with tempfile.TemporaryDirectory() as d:
            subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", d + "/k", "-out", d + "/c", "-days", "2", "-subj", "/CN=localhost",
                            "-addext", "subjectAltName=DNS:localhost"], check=True, capture_output=True)
            sc = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); sc.load_cert_chain(d + "/c", d + "/k")
            cc = ssl.create_default_context(cafile=d + "/c")
        srv = Fake(tls=sc, chatty=True)
        r = lb.run_case({"name": "n", "setup": "s", "model": "m-1", "steps": [{"clip": "c", "fast": 1}, {"clip": "c"}, {"clip": "c"}], "after": 400, "max_s": 8}, self.CLIP, self.SET, "KEYKEYKEY",
                        connect=lambda: lb.WS("localhost", "/x", srv.port, tls=cc))
        self.assertEqual((r["end"], r["said"], r["turns"]), ("", "حاضر", 1)); self.assertGreaterEqual(r["heard"].count("."), 15)
    def test_one_thread_per_session(self):
        src = open(lb.__file__, encoding="utf-8").read(); body = src[src.index("def run_case"):src.index("def run(")]
        self.assertNotIn("Thread(", body)
    def test_a_refusal_says_why(self):
        r = self.case(Fake(refuse="model not found")); self.assertIn("1008 model not found", r["end"]); self.assertIsNone(r["connect"])
    def test_the_listener(self):   # Dec 23: two setups, the same lines: which one sounds more like a Cairene; every other pair the other way round
        with lb._st["lock"]: lb._st["rec"] = {"c-1": "QUFB", "e-1": "QkJC", "c-2": "QUFB", "e-2": "QkJC"}
        got = []
        def post(body):
            got.append([p["inlineData"]["data"] for p in body["contents"][0]["parts"] if "inlineData" in p])
            return {"candidates": [{"content": {"parts": [{"text": json.dumps({"egyptian": [9, 6], "clear": [8, 8], "natural": [9, 7], "better": 1, "why": "x"})}]}}]}
        v = lb.judge([["c-1", "e-1"], ["c-2", "e-2"], ["c-1", "gone"]], "k", "m", post)
        self.assertEqual(got, [["QUFB", "QkJC"], ["QkJC", "QUFB"]])
        self.assertEqual((v[0]["better"], v[0]["egyptian"], v[1]["better"], v[1]["egyptian"]), ("a", [9, 6], "b", [6, 9])); self.assertIn("no sound", v[2]["err"])
        def bad(body): raise OSError("SECRETK is wrong")
        self.assertNotIn("SECRETK", json.dumps(lb.judge([["c-1", "e-1"]], "SECRETK", "m", bad)))
        asked, real = [], lb.urllib.request.urlopen   # Dec 23: six pairs, six times 429: the next model is asked, and the empty one never again
        def open_(q, timeout=0):
            m = q.full_url.split("/models/")[1].split(":")[0]; asked.append(m)
            if m == "m1": raise lb.urllib.error.HTTPError(q.full_url, 429, "Too Many Requests", None, None)
            return io.BytesIO(json.dumps({"candidates": [{"content": {"parts": [{"text": json.dumps({"egyptian": [5, 4], "clear": [5, 5], "natural": [4, 4], "better": 1, "why": "x"})}]}}]}).encode())
        lb.urllib.request.urlopen = open_
        try: v = lb.judge([["c-1", "e-1"], ["c-2", "e-2"]], "k", ["m1", "m2"])
        finally: lb.urllib.request.urlopen = real
        self.assertEqual((asked, [x.get("better") for x in v]), (["m1", "m2", "m2"], ["a", "b"]))
    def test_listener(self):
        """Dec 23: Google's written copy drops the numbers she says: the recorded lines are written down again from the sound, and graded on that"""
        old = lb._st["rec"]; lb._st["rec"] = {"t1": "QUFB", "t2": "QkJC", "t4": "Q0ND"}
        def talk(name, said): return {"name": name, "end": "", "turns": 1, "talk": [{"q": "x", "at": 0, "first": 900, "said": said, "tools": [], "want": {"ok": "ونص"}}]}
        res = [talk("t1", "الساعة دلوقتي"), talk("t2", "الساعة"), talk("t3", "مفيش صوت محفوظ"), None, talk("t4", "الساعة تسعة")]; seen = []
        def post(body):
            d = [p["inlineData"]["data"] for p in body["contents"][0]["parts"] if "inlineData" in p][0]; seen.append(d)
            if d == "Q0ND": raise OSError("SECRETK is wrong")
            return {"candidates": [{"content": {"parts": [{"text": "I think", "thought": True}, {"text": {"QUFB": "الساعة دلوقتي  تسعة ونص وخمسة\n", "QkJC": "-"}[d]}]}}]}
        try:
            self.assertIs(lb.listen(res, "SECRETK", "m", post), res); self.assertEqual(sorted(seen), ["Q0ND", "QUFB", "QkJC"])
            self.assertEqual((res[0]["talk"][0]["said"], res[0]["talk"][0]["said0"], res[0]["by_ear"]), ("الساعة دلوقتي تسعة ونص وخمسة", "الساعة دلوقتي", "الساعة دلوقتي تسعة ونص وخمسة"))
            self.assertEqual([lb.grade(x["talk"][0]) for x in res if x], [[], ["none"], ["ok"], ["ok"]]); self.assertNotIn("by_ear", res[2]); self.assertIn("KEY", res[4]["by_ear_err"]); self.assertNotIn("SECRETK", json.dumps(res))
            lb.line(res[0]); lb.total(res)
        finally: lb._st["rec"] = old
    def test_other_ears(self):   # Dec 23: his words from far away, heard by a model that isn't live
        got = []
        def post(body): got.append(body); return {"modelVersion": "m9", "candidates": [{"content": {"parts": [{"text": "hm", "thought": True}, {"text": " صوّريني \n"}]}}]}
        pcm = b"\x01\x00" * 160; r = lb.ear_case({"name": "a", "ear": "x", "model": ["m1", "m2"], "prompt": "اكتب", "gen": {"maxOutputTokens": 9}}, {"x": pcm}, "k", post); p = got[0]["contents"][0]["parts"]; w = base64.b64decode(p[1]["inlineData"]["data"])
        self.assertEqual((p[0]["text"], w[:4], w[8:16], w[44:], struct.unpack("<I", w[24:28])[0], got[0]["generationConfig"]), ("اكتب", b"RIFF", b"WAVEfmt ", pcm, 16000, {"temperature": 0, "maxOutputTokens": 9}))
        self.assertEqual((r["heard"], r["model"], r["end"]), ("صوّريني", "m9", "")); self.assertIn("صوّريني", lb.line(r))
        def bad(body): raise OSError("SECRETK is wrong")
        self.assertIn("KEY is wrong", lb.ear_case({"name": "a", "ear": "x", "model": "m"}, {"x": pcm}, "SECRETK", bad)["end"])
    def test_gaps(self):
        loud, low = struct.pack("<480h", *([9000, -9000] * 240)), struct.pack("<480h", *([40, -40] * 240))
        self.assertEqual(lb._gaps(low * 3 + loud * 10 + low * 6 + loud * 5 + low * 10), [[260, 380], [480, 680]]); self.assertEqual(lb._gaps(b""), [])
    def test_cmd(self):
        self.assertIn("bench <branch>/<name>", lb.cmd("../x", "k", "o/r")); self.assertEqual(lb.cmd("main/a", "", "o/r"), "no Gemini key from the phone yet")
        self.assertIn('"done"', lb.cmd("", "k", "o/r"))
        x = {"name": "m-photo", "first": 1200, "words": 300, "tools": ["take_photo{}"], "heard": " صوّريني ", "said": "تمام", "cuts": 0, "turns": 1, "ev": [[1, "on"]], "end": ""}
        old = lb._st["res"]; lb._st["res"] = [x, None, dict(x, name="m-joke", first=None, end="1011 x", turns=0, cuts=2)]
        try:
            self.assertEqual(json.loads(lb.cmd("", "k", "o/r"))["res"], ["m-photo | 1200 | 300 | take_photo{} | صوّريني | تمام | ", "m-joke | None | 300 | take_photo{} | صوّريني | تمام | cut2 turns0 1011 x"])   # a short line each
            self.assertEqual([y["ev"] for y in json.loads(lb.cmd("full photo", "k", "o/r"))["res"]], [[[1, "on"]]]); self.assertEqual(len(json.loads(lb.cmd("full", "k", "o/r"))["res"]), 2)
            lb._st["res"] = [dict(x, name="kid1", talk=[{"q": "(معلومة)\n\nيا فريدة ارسمي قطة", "said": "حاضر ", "tools": ["draw{}"]}, {"q": "شكرا", "said": "", "tools": []}])]
            self.assertEqual(lb.cmd("said", "k", "o/r"), "kid1: يا فريدة ارسمي قطة → حاضر [draw{}] ¶ شكرا → "); self.assertEqual(lb.cmd("said other", "k", "o/r"), "nothing")
        finally: lb._st["res"] = old
        self.assertEqual(lb._ulaw16(bytes([0xFF, 0x7F, 0x00, 0x80])), struct.pack("<4h", 0, 0, -32124, 32124))


if __name__ == "__main__": unittest.main()
