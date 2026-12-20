"""Farida 2, phase 1 (Dec 19): the tablet talks like the call's فريدة through the NAS's LAN server.
python3.11 -W error::ResourceWarning -m unittest home-agent/tests/test_farida2.py"""
from unittest import mock
import io, json, os, socket, sys, tempfile, threading, time, unittest, urllib.error, urllib.parse, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("CLAUDE_CALL_CHANNEL", "test"); os.environ.setdefault("CLAUDE_CALL_HOME_SECRET", "test")
import agent  # noqa: E402

# other test classes replace these for good; ours run on the real ones (taken before any test ran)
REAL = {k: getattr(agent, k) for k in ("report", "diag", "handle", "devices", "devices_state")}
REAL_PUBLISH = agent.ntfy.publish
KEY, OTHER, GEMINI = "a" * 64, "b" * 64, "AIzaTESTKEY0123456789abcdefghijkl"


class Farida2(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        s = socket.socket(); s.bind(("127.0.0.1", 0)); cls.port = s.getsockname()[1]; s.close()
        old = (agent.FACE_PORT, agent.CLIPS)
        agent.FACE_PORT, agent.CLIPS = cls.port, tempfile.mkdtemp()
        threading.Thread(target=agent.serve_clips, daemon=True).start()
        for _ in range(100):
            try: socket.create_connection(("127.0.0.1", cls.port), 0.2).close(); break
            except OSError: time.sleep(0.05)
        agent.FACE_PORT, agent.CLIPS = old

    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.saved = {k: getattr(agent, k) for k in ("FARIDA_FILE", "FARIDA_CONF", "FARIDA_PEOPLE")}
        agent.FARIDA_FILE, agent.FARIDA_CONF = os.path.join(self.d, "farida.json"), os.path.join(self.d, "farida_conf.json")
        agent.FARIDA_PEOPLE = os.path.join(self.d, "farida_people.json")
        agent._FARIDA_MEM.update(list=None, dirty=False, wrote=0.0)
        self.saved.update({k: getattr(agent, k) for k in ("FARIDA_MIND", "FARIDA_MIND_PENDING", "EARS_PORT")})
        agent.FARIDA_MIND, agent.FARIDA_MIND_PENDING = os.path.join(self.d, "farida_mind.json"), os.path.join(self.d, "farida_mind_pending.json")
        agent._mind.update(talks=[], heard=[], store=None, dirty=False, last=0.0, day="", n_day=0, off_until=0.0, err="", model="", res="",
                           talk_end=0.0, night="", loaded=False)
        agent._ears.update(ok=False, t=0.0, start=time.time(), starts=0, n=0, fail=0, ms=[], err="", model="", down=0.0)
        self.diag, self.pub = [], []
        for k, v in REAL.items(): setattr(agent, k, v)
        agent.diag = lambda *a: self.diag.append(" ".join(map(str, a)))
        agent.ntfy.publish = lambda *a, **k: self.pub.append(a)
        agent.devices_state = lambda: {"cams": [], "tv": "on"}
        agent._fout["q"].clear(); agent._fout["ids"].clear(); agent._fout["polled"] = 0.0; agent._fgate_said.clear()
        agent._rep["q"] = []
        self.assertTrue(agent._farida_paired(KEY, "10.0.0.40"))   # the tablet pairs first
        self.diag.clear()

    def tearDown(self):
        for k, v in self.saved.items(): setattr(agent, k, v)
        for k, v in REAL.items(): setattr(agent, k, v)
        agent.ntfy.publish = REAL_PUBLISH
        agent._rep["q"] = []

    def req(self, path, body=None, key=KEY, method=None):
        h = {"X-Farida-Key": key} if key else {}
        data = None if body is None else (body if isinstance(body, bytes) else json.dumps(body).encode())
        r = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", data=data, headers=h, method=method or ("GET" if data is None else "POST"))
        try:
            with urllib.request.urlopen(r, timeout=10) as resp: return resp.status, json.loads(resp.read())
        except urllib.error.HTTPError as e:
            with e: return e.code, json.loads(e.read() or b"{}")

    # -- the gate --
    def test_gate_not_paired_and_not_lan(self):
        for p, body in (("/farida/conf.json", None), ("/farida/hb", None), ("/farida/out?since=0", None),
                        ("/farida/cmd", {"id": "x", "text": "y"}), ("/farida/devices", {"op": "get"})):
            self.assertEqual(self.req(p, body, key=None)[0], 403, p)
            self.assertEqual(self.req(p, body, key=OTHER)[0], 403, p)
        with mock.patch.object(agent, "_via_of", return_value="ts"):   # Tailscale: the cameras' links stay home Wi-Fi only
            code, b = self.req("/farida/cams.json")
            self.assertEqual((code, b["error"]), (403, "home Wi-Fi only"))
        self.assertTrue(any("refused /farida/conf.json" in d and "not the paired tablet" in d for d in self.diag))
        self.assertTrue(any("not the home Wi-Fi" in d for d in self.diag))
        self.assertEqual(self.req("/farida/nope", {"a": 1})[0], 404)
        self.assertEqual(self.req("/farida/cmd", b"x" * (17 * 1024))[0], 413)   # bodies are size-limited
        self.assertEqual(self.req("/farida/cmd", b"{not json")[0], 400)

    def test_paired_tablet_over_tailscale(self):
        """Dec 19: she goes out with him and reaches the NAS over her own Tailscale node (farida-tablet, 100.64/10)."""
        self.assertEqual(agent._via_of("100.101.7.9"), "ts"); self.assertEqual(agent._via_of("192.168.1.30"), "lan")
        self.assertIsNone(agent._farida_gate("/farida/conf.json", "100.101.7.9", KEY))              # paired: yes
        self.assertIsNone(agent._farida_gate("/farida/cmd", "100.101.7.9", KEY))
        self.assertEqual(agent._farida_gate("/farida/hb", "100.101.7.9", OTHER)[0], 403)            # another key: no
        self.assertEqual(agent._farida_gate("/farida/cams.json", "100.101.7.9", KEY)[1], {"error": "home Wi-Fi only"})
        self.assertIsNone(agent._farida_gate("/farida/cams.json", "10.0.0.40", KEY))                 # at home: as before
        os.remove(agent.FARIDA_FILE)                                                                 # nobody paired yet:
        self.assertEqual(agent._farida_gate("/farida/conf.json", "100.101.7.9", KEY)[0], 403)        # never the first over Tailscale
        self.assertFalse(os.path.exists(agent.FARIDA_FILE))
        self.assertIsNone(agent._farida_gate("/farida/conf.json", "10.0.0.40", KEY))                 # the home Wi-Fi pairs
        with mock.patch.object(agent, "_via_of", side_effect=lambda ip: "ts"):                       # over HTTP too
            self.assertEqual(self.req("/farida/conf.json")[0], 200)
            self.assertEqual(self.req("/farida/conf.json", key=OTHER)[0], 403)

    def test_home_over_tailscale_is_not_where_she_is(self):
        agent._farida_seen.update(t=1.0, ip="10.0.0.40", v=3); agent._farida_ts.update(t=0.0, v=0, state="")
        with mock.patch.object(agent, "_wx_refresh"), mock.patch.object(agent, "_farida_apk_sync", return_value=0), \
             mock.patch.object(agent, "_portal_cams", return_value=[]), mock.patch.dict(agent._wx, {"data": {}}):
            agent._farida_home("100.101.7.9", 6, "NeedsLogin")
            self.assertEqual((agent._farida_seen["ip"], agent._farida_seen["v"]), ("10.0.0.40", 3))   # adb never knocks on 100.x
            self.assertEqual((agent._farida_ts["v"], agent._farida_ts["state"]), (6, "NeedsLogin"))
            agent._farida_home("10.0.0.41", 6, "Running"); agent._farida_home("10.0.0.41", 6, "Running")
        self.assertEqual(agent._farida_seen["ip"], "10.0.0.41")
        self.assertEqual([d for d in self.diag if "Tailscale is" in d],
                         ["farida: her Tailscale is NeedsLogin (asked over ts)", "farida: her Tailscale is Running (asked over lan)"])
        self.assertEqual(json.loads(agent.farida_cmd("state"))["tailscale"], "Running")
        agent._farida_seen.update(t=0.0, ip="", v=0)

    def test_heartbeat_faces_and_talk_in_state(self):
        """Dec 19: her face pipeline + talk ride home.json (fc / tk) and show in `house farida state`; no names, no
        stray keys, values cut to plain tokens; a change of camera / models goes to -diag once."""
        agent._farida_hbt.update(t=0.0, fc={}, tk={})
        fc = "cam:on,frames:1200,lum:84,mdl:ok,ort:plain,det:3,ppl:2,own:1,own_n:7,own_sc:0.52,sc:0.31/0.6,wv:83,name:Tarek,err:x<script>"
        tk = "wake:asleep,why:-,min:12,of:90,ses:5,chk:40,call:3,drop:1,cut:0,gate:check,cerr:-"
        with mock.patch.object(agent, "_wx_refresh"), mock.patch.object(agent, "_farida_apk_sync", return_value=0), \
             mock.patch.object(agent, "_portal_cams", return_value=[]), mock.patch.dict(agent._wx, {"data": {}}):
            st, _ = self.req("/farida/home.json?v=7&ts=Running&fc=" + urllib.parse.quote(fc) + "&tk=" + urllib.parse.quote(tk), key=None)
            self.assertEqual(st, 200)
            agent._farida_home("10.0.0.40", 7, "Running", fc, tk)   # the same again: no second -diag line
        hb = json.loads(agent.farida_cmd("state"))["heartbeat"]
        self.assertLess(hb["ago_s"], 5)
        self.assertEqual(hb["faces"]["cam"], "on"); self.assertEqual(hb["faces"]["ort"], "plain"); self.assertEqual(hb["faces"]["own_n"], "7")
        self.assertEqual(hb["faces"]["sc"], "0.31/0.6"); self.assertEqual(hb["faces"]["err"], "xscript")
        self.assertNotIn("name", hb["faces"]); self.assertNotIn("Tarek", json.dumps(hb))
        self.assertEqual(hb["talk"]["min"], "12"); self.assertEqual(hb["talk"]["of"], "90"); self.assertEqual(hb["talk"]["wake"], "asleep")
        self.assertEqual(len([d for d in self.diag if d.startswith("farida faces:")]), 1)
        agent._farida_home("10.0.0.40", 7, "Running", fc.replace("cam:on", "cam:denied"), "")
        self.assertIn("camera denied", [d for d in self.diag if d.startswith("farida faces:")][-1])
        self.assertEqual(json.loads(agent.farida_cmd("state"))["heartbeat"]["talk"]["min"], "12")   # an empty tk keeps the last
        agent._farida_hbt.update(t=0.0, fc={}, tk={})

    def test_cams_still_behind_the_same_gate(self):
        with mock.patch.object(agent, "_farida_cams", return_value=[{"n": "Cam2"}]):
            self.assertEqual(self.req("/farida/cams.json")[1]["cams"][0]["n"], "Cam2")
            self.assertEqual(self.req("/farida/cams.json", key=OTHER)[0], 403)

    # -- conf from the phone, over the Wi-Fi only --
    def phone_set(self, conf, lan=True, mid="c-dev-1"):
        m = {"id": mid, "kind": "devices", "command": json.dumps({"op": "set", "set": "farida_conf", "conf": conf})}
        if lan: m["_lan"] = True
        agent.devices(m)
        return self.pub[-1][1]

    def test_conf_round_trip_and_version(self):
        self.assertEqual(self.req("/farida/conf.json")[1], {"key": "", "voice": "Kore", "lang": "ar", "call": "", "enroll": 0, "forget": [], "v": 0})
        a = self.phone_set({"key": GEMINI, "voice": "Aoede", "lang": "ar", "call": "حمادة"})
        self.assertEqual(a["farida_conf"], {"v": 1, "key": True}); self.assertIn("state", a)
        self.assertEqual(self.req("/farida/conf.json")[1], {"key": GEMINI, "voice": "Aoede", "lang": "ar", "call": "حمادة", "enroll": 0, "forget": [], "v": 1})
        self.assertEqual(os.stat(agent.FARIDA_CONF).st_mode & 0o777, 0o600)
        m0 = os.stat(agent.FARIDA_CONF).st_mtime_ns; time.sleep(0.02)
        self.assertEqual(self.phone_set({"key": GEMINI, "voice": "Aoede", "lang": "ar", "call": "حمادة"})["farida_conf"]["v"], 1)
        self.assertEqual(os.stat(agent.FARIDA_CONF).st_mtime_ns, m0)   # nothing changed: not written again (NVMe first)
        self.assertEqual(self.phone_set({"key": GEMINI, "voice": "Aoede", "lang": "en", "call": "حمادة"})["farida_conf"]["v"], 2)
        self.assertEqual(self.phone_set({"key": "", "voice": "Aoede", "lang": "en", "call": "حمادة"})["farida_conf"], {"v": 3, "key": False})
        self.assertEqual(self.req("/farida/conf.json")[1]["key"], "")   # an empty key clears it
        self.assertIn("error", self.phone_set({"key": "bad key; rm -rf"}))
        self.assertNotIn(GEMINI, json.dumps(self.diag, ensure_ascii=False) + json.dumps(self.pub[:-1], ensure_ascii=False))   # never in a log / an answer

    def test_conf_refused_from_ntfy_and_from_the_tablet(self):
        a = self.phone_set({"key": GEMINI}, lan=False)
        self.assertIn("error", a); self.assertFalse(os.path.exists(agent.FARIDA_CONF))
        self.assertIn("farida conf refused: not on the Wi-Fi", self.diag)
        # the ntfy stream drops a smuggled "_lan" before on_cmd (commands()), so a signed ntfy message is refused too
        ts = int(time.time() * 1000); cmd = json.dumps({"op": "set", "set": "farida_conf", "conf": {"key": GEMINI}})
        msg = {"id": "c-dev-2", "kind": "devices", "command": cmd, "ts": ts, "sig": agent.signing.sign("c-dev-2", ts, cmd), "_lan": True}
        with mock.patch.object(agent.ntfy, "stream", return_value=iter([msg])), mock.patch.object(agent, "devices") as dv:
            agent.commands(); time.sleep(0.2)
        self.assertNotIn("_lan", dv.call_args[0][0])
        code, b = self.req("/farida/devices", {"op": "set", "set": "farida_conf", "conf": {"key": GEMINI}})   # the tablet can't set its own
        self.assertEqual(code, 200); self.assertIn("error", b); self.assertFalse(os.path.exists(agent.FARIDA_CONF))
        self.assertNotIn(GEMINI, json.dumps(self.diag))

    def test_conf_through_the_lan_post_path(self):
        ts = int(time.time() * 1000); cmd = json.dumps({"op": "set", "set": "farida_conf", "conf": {"key": GEMINI, "call": "أحمد"}})
        obj = {"id": "c-dev-3", "kind": "devices", "command": cmd, "ts": ts, "sig": agent.signing.sign("c-dev-3", ts, cmd)}
        r = urllib.request.Request(f"http://127.0.0.1:{self.port}/cc/in/cmd", data=json.dumps(obj).encode(), method="POST")
        with urllib.request.urlopen(r, timeout=5) as resp: self.assertEqual(resp.status, 200)
        for _ in range(50):
            if os.path.exists(agent.FARIDA_CONF): break
            time.sleep(0.05)
        self.assertEqual(self.req("/farida/conf.json")[1]["call"], "أحمد")

    # -- commands: the same handler as the phone's dial-call send_command --
    def test_cmd_reaches_the_phones_handler(self):
        calls = []
        agent.handle = lambda *a, **k: calls.append((a, k))
        ts = int(time.time() * 1000)
        self.assertTrue(agent.on_cmd({"id": "c-1", "command": "افتح التلفزيون", "ts": ts, "sig": agent.signing.sign("c-1", ts, "افتح التلفزيون")}))
        code, b = self.req("/farida/cmd", {"id": "u-1", "text": "افتح التلفزيون", "said": "افتح   التلفزيون يا فريدة"})
        self.assertEqual((code, b), (200, {"ok": True, "id": "u-1"}))
        self.assertEqual(self.req("/farida/cmd", {"id": "u-1", "text": "افتح التلفزيون"})[1].get("dup"), True)   # a retry runs once
        self.assertEqual(self.req("/farida/cmd", {"id": "", "text": "x"})[0], 400)
        for _ in range(50):
            if len(calls) >= 2: break
            time.sleep(0.05)
        self.assertEqual(len(calls), 2)
        self.assertEqual(calls[0], (("افتح التلفزيون",), {}))   # the phone's: unchanged
        self.assertEqual(calls[1][1], {"origin": "farida", "cid": "u-1"})
        self.assertEqual(calls[1][0][0], "افتح التلفزيون\n(كلامه زي ما اتكتب أوتوماتيك، ممكن تكون فيه كلمات متسمعة غلط فاعتمد على الطلب اللي فوق لو اختلفوا: «افتح التلفزيون يا فريدة»)")
        self.assertEqual(agent._his_words("افتح التلفزيون يا فريدة", "التلفزيون"), "افتح التلفزيون يا فريدة")   # his words already in it

    def test_answers_to_her_not_to_the_phone(self):
        rep = []
        agent.report = lambda t, *a: rep.append(t)
        with mock.patch.object(agent, "run_claude", return_value=("**تمام** فتحت التلفزيون", "s1")):
            agent._farida_out(0)   # she listens
            agent.handle("افتح التلفزيون", origin="farida", cid="u-2")
            self.assertEqual(rep, [])
            agent._fout["polled"] = time.time() - 300   # her app closed meanwhile: the phone gets it too (not lost)
            agent.handle("اقفل التلفزيون", origin="farida", cid="u-3")
            self.assertEqual(rep, ["**تمام** فتحت التلفزيون"])
            agent.handle("حاجة من الموبايل")   # the phone's own: a call as always
            self.assertEqual(len(rep), 2)
        items = agent._farida_out(0)
        self.assertEqual([(x["id"], x["kind"], x["text"]) for x in items][:2], [("u-2", "answer", "تمام فتحت التلفزيون"), ("u-3", "answer", "تمام فتحت التلفزيون")])

    def test_out_keeps_recent_items_and_reports_while_she_listens(self):
        agent.report("تقرير قبل ما تسمع", None)
        self.assertEqual(self.req("/farida/out?since=0")[1], [])   # she wasn't listening then
        agent._farida_out_add("answer", "قديمة", "u-old"); agent._fout["q"][-1]["t"] = time.time() - 31 * 60
        agent._farida_out_add("answer", "تمام", "u-9")
        agent.report("الكهربا رجعت", None)   # she polled just now: the house's report is hers too
        code, items = self.req("/farida/out?since=0")
        self.assertEqual(code, 200)
        self.assertEqual([(x["id"], x["kind"], x["text"]) for x in items], [("u-9", "answer", "تمام"), ("", "report", "الكهربا رجعت")])
        self.assertEqual(self.req(f"/farida/out?since={items[0]['t']}")[1][0]["kind"], "report")   # since = only newer
        self.assertEqual(self.req(f"/farida/out?since={time.time() + 5}")[1], [])
        self.assertEqual(agent._rep["q"][-1][0], "الكهربا رجعت")   # the call to his phone still goes

    # -- devices: the same handler, answered here --
    def test_devices_answers_the_state(self):
        code, b = self.req("/farida/devices", {"op": "get"})
        self.assertEqual(code, 200)
        self.assertEqual((b["kind"], b["state"]), ("devices", {"cams": [], "tv": "on"})); self.assertTrue(b["id"].startswith("f-dev-"))
        self.assertEqual(self.pub, [])   # nothing to ntfy: the answer is hers
        with mock.patch.object(agent, "_usage_view", return_value={"devices": [], "x": 1}):
            self.assertEqual(self.req("/farida/devices", {"op": "usage"})[1]["usage"], {"devices": [], "x": 1})
        seen = []
        agent.devices = lambda m, out=None: (seen.append(m), out({"id": m["id"] + "-go", "go": {}}), out({"id": m["id"], "kind": "devices", "result": "ok"}))
        code, b = self.req("/farida/devices", {"op": "act", "what": "desk", "args": ["status"]})
        self.assertEqual(b["result"], "ok"); self.assertEqual(json.loads(seen[0]["command"])["what"], "desk")
        self.assertTrue(seen[0]["_farida"]); self.assertNotIn("_lan", seen[0])

    def test_hb_is_the_phones_heartbeat_plus_usage(self):
        agent.ntfy.keep("hb", {"t": 1.0, "agent": "old"}); agent.ntfy.keep("hb", {"t": 2.0, "agent": "abc1234", "problems": []})
        agent._fhb_u.update(t=0.0, u=None)
        with mock.patch.object(agent, "_usage_view", return_value={"devices": [{"name": "TV"}]}):
            code, b = self.req("/farida/hb")
        self.assertEqual(code, 200)
        self.assertEqual(b, {"t": 2.0, "agent": "abc1234", "problems": [], "u": {"devices": [{"name": "TV"}]}})

    def test_no_key_in_diag(self):
        self.phone_set({"key": GEMINI, "call": "أحمد"})
        self.req("/farida/conf.json", key=OTHER); self.req("/farida/conf.json")
        with mock.patch.object(agent, "_via_of", return_value="ts"): self.req("/farida/hb")
        allx = json.dumps(self.diag, ensure_ascii=False)
        self.assertNotIn(GEMINI, allx); self.assertNotIn(OTHER, allx); self.assertNotIn(KEY, allx)
        self.assertTrue(self.diag)


    # -- phase 2: the people she knows (backed up from the tablet), «عرّفها عليّا», the phone's list --
    def person(self, pid, name, role="guest", embs=3, notes=()):
        return {"id": pid, "name": name, "role": role, "emb": [[((i * 7 + j) % 200 - 100) / 1000.123456 for j in range(128)] for i in range(embs)],
                "seen_at": 1766150000.5, "met_at": 1766000000, "notes": list(notes)}

    def phone_op(self, obj, lan=True, mid="c-dev-p"):
        m = {"id": mid, "kind": "devices", "command": json.dumps(obj)}
        if lan: m["_lan"] = True
        agent.devices(m)
        return self.pub[-1][1]

    def test_people_new_looks_kept_in_memory(self):
        """build 18: his 12 looks reach the NAS; new looks / seen times alone wait in memory ≤ 30 min before the NVMe"""
        ppl = [self.person("p1", "سامي تجربة", "owner", 12, [])]
        self.assertEqual(self.req("/farida/people", ppl, method="PUT")[0], 200)
        self.assertEqual(len(json.load(open(agent.FARIDA_PEOPLE))[0]["emb"]), 12)
        m0 = os.stat(agent.FARIDA_PEOPLE).st_mtime_ns; time.sleep(0.02)
        ppl2 = [self.person("p1", "سامي تجربة", "owner", 11, [])]; ppl2[0]["seen_at"] = 1797760000
        self.assertEqual(self.req("/farida/people", ppl2, method="PUT")[1]["changed"], True)
        self.assertEqual(os.stat(agent.FARIDA_PEOPLE).st_mtime_ns, m0)   # not on the disk yet
        view = agent._farida_people_view()
        self.assertEqual((view[0]["pics"], view[0]["seen_at"]), (11, 1797760000))   # but the phone sees it now
        agent._farida_people_flush()
        self.assertEqual(len(json.load(open(agent.FARIDA_PEOPLE))[0]["emb"]), 11)
        agent._FARIDA_MEM["wrote"] = time.time() - 1801; ppl2[0]["seen_at"] = 1797760100
        self.req("/farida/people", ppl2, method="PUT")
        self.assertEqual(json.load(open(agent.FARIDA_PEOPLE))[0]["seen_at"], 1797760100)   # 30 min on: written

    def test_people_round_trip(self):
        self.assertEqual(self.req("/farida/people"), (200, []))   # nothing yet: the tablet keeps her own
        ppl = [self.person("p1", "سامي تجربة", "owner", 4, ["بيحب الشاي بالنعناع"]), self.person("p2", "ضيف تجربة", notes=[])]
        code, b = self.req("/farida/people", ppl, method="PUT")
        self.assertEqual((code, b), (200, {"ok": True, "n": 2, "changed": True, "forget": []}))
        self.assertEqual(os.stat(agent.FARIDA_PEOPLE).st_mode & 0o777, 0o600)
        code, got = self.req("/farida/people")
        self.assertEqual(code, 200); self.assertEqual([p["name"] for p in got], ["سامي تجربة", "ضيف تجربة"])
        self.assertEqual(len(got[0]["emb"]), 4); self.assertEqual(len(got[0]["emb"][0]), 128)
        self.assertTrue(all(len(repr(x).split(".")[-1]) <= 4 for x in got[0]["emb"][0]))   # 4 decimals
        self.assertEqual(got[0]["emb"][0][0], round(ppl[0]["emb"][0][0], 4)); self.assertEqual(got[0]["notes"], ["بيحب الشاي بالنعناع"])
        m0 = os.stat(agent.FARIDA_PEOPLE).st_mtime_ns; time.sleep(0.02)
        self.assertEqual(self.req("/farida/people", got)[1]["changed"], False)   # POST works too; same list: not written again
        self.assertEqual(os.stat(agent.FARIDA_PEOPLE).st_mtime_ns, m0)
        self.assertEqual(self.req("/farida/people", {"people": got[:1]}, method="PUT")[1]["n"], 1)   # {"people": [...]} too
        allx = json.dumps(self.diag, ensure_ascii=False)
        self.assertNotIn("سامي", allx); self.assertNotIn("ضيف", allx); self.assertNotIn("النعناع", allx)
        self.assertTrue(any("farida people: 2 kept (1 owner, 1 notes)" in d for d in self.diag))

    def test_people_his_words_from_the_phone(self):
        """build 16: «مين ده / دوره / تتعامل معاه ازاي» from his phone, kept over an older tablet copy, never in diag"""
        ppl = [self.person("p1", "سامي تجربة", "owner"), self.person("p2", "ضيف تجربة")]
        self.req("/farida/people", ppl, method="PUT")
        b = self.phone_op({"op": "farida_person", "id": "p2", "who": "زميلي في الشغل", "how": "هزّري معاه عن الكورة", "role": "family"})
        self.assertNotIn("error", b, b)
        v = {p["id"]: p for p in b["farida_people"]}
        self.assertEqual((v["p2"]["who"], v["p2"]["how"], v["p2"]["role"]), ("زميلي في الشغل", "هزّري معاه عن الكورة", "family"))
        self.assertEqual(self.phone_op({"op": "farida_person", "id": "p1", "who": "انا", "how": "", "role": "guest"})["farida_people"][0]["role"], "owner")
        # the tablet's backup without his words (an older copy) keeps them; the tablet then takes them on GET
        self.req("/farida/people", ppl, method="PUT")
        got = {p["id"]: p for p in self.req("/farida/people")[1]}
        self.assertEqual((got["p2"]["who"], got["p2"]["role"]), ("زميلي في الشغل", "family"))
        self.assertGreater(got["p2"]["info_at"], 0)
        self.assertIn("error", self.phone_op({"op": "farida_person", "id": "nobody", "who": "x"}))
        self.assertIn("error", self.phone_op({"op": "farida_person", "id": "p2", "who": "x"}, lan=False))
        allx = json.dumps(self.diag, ensure_ascii=False)
        self.assertNotIn("زميلي", allx); self.assertNotIn("الكورة", allx)

    def test_people_gate_size_and_shape(self):
        ppl = [self.person("p1", "سامي تجربة", "owner")]
        for key in (None, OTHER):
            self.assertEqual(self.req("/farida/people", key=key)[0], 403)
            self.assertEqual(self.req("/farida/people", ppl, key=key, method="PUT")[0], 403)
        with mock.patch.object(agent, "_via_of", return_value="ts"):   # over Tailscale: only the paired tablet's key too
            self.assertEqual(self.req("/farida/people", key=OTHER)[0], 403); self.assertEqual(self.req("/farida/people", ppl, key=OTHER, method="PUT")[0], 403)
        self.assertFalse(os.path.exists(agent.FARIDA_PEOPLE))
        self.assertEqual(self.req("/farida/people", b"[" + b" " * (513 * 1024) + b"]", method="PUT")[0], 413)
        self.assertEqual(self.req("/farida/people", b"{nope", method="PUT")[0], 400)
        self.assertEqual(self.req("/farida/nope", ppl, method="PUT")[0], 404)
        bad = [{"x": 1}, [dict(ppl[0], role="king")], [dict(ppl[0], id="../x")], [dict(ppl[0], name="")],
               [dict(ppl[0], emb=[[0.1] * 127])], [dict(ppl[0], emb=[[0.1] * 128] * 13)], [dict(ppl[0], emb=[["a"] * 128])],
               [dict(ppl[0], notes="x")], [dict(ppl[0], seen_at="yesterday")], [dict(ppl[0], seen_at=1766150000000)], ppl + ppl,
               [self.person(f"p{i}", "x", embs=0) for i in range(101)]]
        for b in bad:
            code, body = self.req("/farida/people", b, method="PUT")
            self.assertEqual(code, 400, json.dumps(b)[:80]); self.assertIn("error", body)
        self.assertFalse(os.path.exists(agent.FARIDA_PEOPLE))
        many = self.req("/farida/people", [self.person("p1", "x", notes=[f"حاجة {i}" for i in range(50)])], method="PUT")
        self.assertEqual(many[0], 200)
        notes = self.req("/farida/people")[1][0]["notes"]
        self.assertEqual((len(notes), notes[0], notes[-1]), (40, "حاجة 10", "حاجة 49"))   # ≤ 40, the oldest dropped
        big = [self.person(f"p{i}", "x", embs=5, notes=["حاجة قصيرة"] * 40) for i in range(60)]   # 60 people × 5 pictures, 4 decimals: fits
        for p in big: p["emb"] = [[round(x, 4) for x in e] for e in p["emb"]]
        self.assertEqual(self.req("/farida/people", json.dumps(big, ensure_ascii=False, separators=(",", ":")).encode(), method="PUT")[0], 200)

    def test_enroll_in_the_conf(self):
        now = int(time.time())
        a = self.phone_set({"key": GEMINI, "call": "يا باشا", "enroll": now})
        self.assertEqual(a["farida_conf"]["v"], 1)
        c = self.req("/farida/conf.json")[1]; self.assertEqual((c["enroll"], c["call"], c["v"]), (now, "يا باشا", 1))
        self.assertEqual(self.phone_set({"key": GEMINI, "call": "يا باشا"})["farida_conf"]["v"], 1)   # a plain send keeps it, no bump
        self.assertEqual(self.req("/farida/conf.json")[1]["enroll"], now)
        self.assertEqual(self.phone_set({"key": GEMINI, "call": "يا باشا", "enroll": now + 5})["farida_conf"]["v"], 2)   # pressed again: v bumps
        self.phone_set({"key": GEMINI, "call": "يا باشا", "enroll": now - 86400})   # the phone's clock a day off: the NAS's own time
        self.assertLessEqual(abs(self.req("/farida/conf.json")[1]["enroll"] - time.time()), 5)
        self.assertIn("error", self.phone_set({"key": GEMINI, "enroll": "soon"}))
        self.assertEqual(self.phone_set({"key": GEMINI, "call": "يا باشا", "enroll": now}, lan=False).get("error")[:8], "إعدادات ")   # never from ntfy
        self.assertNotIn(GEMINI, json.dumps(self.diag))

    def test_phone_list_and_forget(self):
        self.req("/farida/people", [self.person("p1", "سامي تجربة", "owner", 4, ["أ", "ب"]), self.person("p2", "ضيف تجربة", embs=2)], method="PUT")
        a = self.phone_op({"op": "farida_people"})
        self.assertEqual(a["farida_people"], [
            {"id": "p1", "name": "سامي تجربة", "role": "owner", "pics": 4, "seen_at": 1766150000.5, "met_at": 1766000000, "notes": 2, "talks": 0, "who": "", "how": ""},
            {"id": "p2", "name": "ضيف تجربة", "role": "guest", "pics": 2, "seen_at": 1766150000.5, "met_at": 1766000000, "notes": 0, "talks": 0, "who": "", "how": ""}])
        self.assertNotIn("emb", json.dumps(a))
        v0 = self.req("/farida/conf.json")[1]["v"]
        a = self.phone_op({"op": "farida_forget", "id": "p2"})
        self.assertEqual(a["result"], "✓ فريدة هتنساه"); self.assertEqual([p["id"] for p in a["farida_people"]], ["p1"])
        c = self.req("/farida/conf.json")[1]; self.assertEqual((c["forget"], c["v"]), (["p2"], v0 + 1))   # the tablet drops him too
        self.assertEqual(os.stat(agent.FARIDA_PEOPLE).st_mode & 0o777, 0o600)
        # the tablet's next backup still has him (it hadn't seen the conf yet): he stays out, and she's told
        code, b = self.req("/farida/people", [self.person("p1", "سامي تجربة", "owner", 4, ["أ", "ب"]), self.person("p2", "ضيف تجربة", embs=2)], method="PUT")
        self.assertEqual((b["n"], b["forget"]), (1, ["p2"])); self.assertEqual([p["id"] for p in self.req("/farida/people")[1]], ["p1"])
        self.assertEqual(self.phone_op({"op": "farida_forget", "id": "p2"})["result"], "✓ مش في القايمة خلاص")
        self.assertEqual(self.req("/farida/conf.json")[1]["v"], v0 + 1)   # already forgotten: no bump
        self.assertIn("error", self.phone_op({"op": "farida_forget", "id": "../etc"}))
        # the conf from the phone afterwards keeps the forget list
        self.phone_set({"key": GEMINI, "call": "x"}); self.assertEqual(self.req("/farida/conf.json")[1]["forget"], ["p2"])
        # names: the Wi-Fi only (not ntfy, not the tablet's own devices path)
        for lan in (False,):
            for op in ({"op": "farida_people"}, {"op": "farida_forget", "id": "p1"}):
                self.assertIn("error", self.phone_op(op, lan=lan)); self.assertNotIn("farida_people", self.pub[-1][1])
        code, b = self.req("/farida/devices", {"op": "farida_forget", "id": "p1"})
        self.assertIn("error", b); self.assertEqual([p["id"] for p in self.req("/farida/people")[1]], ["p1"])
        allx = json.dumps(self.diag, ensure_ascii=False)
        self.assertNotIn("سامي", allx); self.assertNotIn("ضيف", allx)
        self.assertTrue(any("farida_people refused: not on the Wi-Fi" in d for d in self.diag))

    # -- build 8: her own reports (page errors, WebView, device) and her control channel while adb is closed --
    def reset_diag(self):
        agent._fdiag["lines"].clear(); agent._fdiag["seen"].clear(); agent._fdiag["said"].clear(); agent._fdiag["dev"] = {}
        agent._fdiag["t"] = 0.0; agent._fdiag["ctl"].update(seq=0, cmd="", t=0.0, ack=0, ack_t=0.0)

    def test_diag_reports_masked_in_state(self):
        """«فريده بكلمها مش بترد» with adb closed: her failures reach the NAS by themselves, masked, one -diag per new error."""
        self.reset_diag()
        dev = {"v": 8, "wv": "83.0.4103.106", "wvpkg": "com.huawei.webview", "sdk": 29, "rel": "10", "net": "cellular", "bat": 64,
               "chg": 0, "owner": 1, "home": 1, "lux": 120, "name": "Samir", "ip": "10.0.0.40"}
        errs = ["page: TypeError: x.at is not a function @ https://farida.app/talk.js:12 key=AIzaTESTKEY0123456789abcdefghijkl",
                "page: TypeError: x.at is not a function @ https://farida.app/talk.js:12 key=AIzaTESTKEY0123456789abcdefghijkl",
                "console error: fetch http://192.168.1.20:8973/farida/home.json?k=abcdef failed from aa:bb:cc:dd:ee:ff",
                "watchdog: the page never said ready within 60 s"]
        code, b = self.req("/farida/diag", {"dev": dev, "errors": errs})
        self.assertEqual(code, 200); self.assertEqual(b["ctl"], {"seq": 0, "cmd": ""})
        st = json.loads(agent.farida_cmd("state"))
        # what came from her report (the state's other parts, e.g. the tablet the NAS found on its USB, are not hers)
        mine = {k: st[k] for k in ("page_errors", "webview", "owner_app", "home_app", "device")}
        allx = json.dumps(mine, ensure_ascii=False) + json.dumps(self.diag, ensure_ascii=False)
        for secret in ("AIzaTEST", "192.168.1.20", "aa:bb:cc:dd:ee:ff", "abcdef", "Samir", "10.0.0.40"): self.assertNotIn(secret, allx)
        self.assertEqual(st["webview"], "com.huawei.webview 83.0.4103.106")
        self.assertEqual((st["owner_app"], st["home_app"], st["device"]["net"], st["device"]["bat"], st["device"]["sdk"]), ("1", "1", "cellular", "64", "29"))
        self.assertNotIn("name", st["device"])
        self.assertEqual(len(st["page_errors"]), 3)                         # the repeat right after is one line (x2)
        self.assertTrue(st["page_errors"][0].endswith("(x2)"), st["page_errors"])
        self.assertIn("<key>", st["page_errors"][0]); self.assertIn("<ip>", st["page_errors"][1]); self.assertIn("<mac>", st["page_errors"][1])
        self.assertEqual(len([d for d in self.diag if d.startswith("farida page:")]), 3)   # one per distinct error
        self.assertEqual(len([d for d in self.diag if d.startswith("farida app:")]), 1)    # what she runs on, said once
        self.req("/farida/diag", {"dev": dict(dev, wv="114.0.1"), "errors": errs[:1]})
        self.assertEqual(len([d for d in self.diag if d.startswith("farida page:")]), 3)   # seen already: no new -diag line
        self.assertIn("webview com.huawei.webview 114.0.1", [d for d in self.diag if d.startswith("farida app:")][-1])
        for i in range(40): agent.farida_diag_in({"errors": [f"page: error kind {chr(65 + i % 26)}{i}x"]})
        self.assertLessEqual(len([d for d in self.diag if d.startswith("farida page:")]), 12)   # ≤ 12 an hour
        self.assertEqual(len(json.loads(agent.farida_cmd("state"))["page_errors"]), 30)          # the last 30 lines

    def test_diag_answer_says_where_the_nas_is(self):
        """Away (Tailscale) she learns the NAS's home Wi-Fi address from her report's answer: no Wi-Fi is searched for it."""
        self.reset_diag()
        with mock.patch.object(agent, "_clips_url", return_value="http://10.9.8.7:8973"):
            code, b = self.req("/farida/diag", {"dev": {"net": "wifi", "via": "ts", "mob": 12}, "errors": []})
        self.assertEqual(code, 200); self.assertEqual(b.get("lan"), "http://10.9.8.7:8973")
        st = json.loads(agent.farida_cmd("state"))
        self.assertEqual((st["device"]["via"], st["device"]["mob"]), ("ts", "12"))
        self.assertEqual(self.req("/farida/diag", {"errors": []}, key=OTHER)[0], 403)   # never to anyone else

    def test_diag_gate_and_size(self):
        self.reset_diag()
        self.assertEqual(self.req("/farida/diag", {"errors": ["x"]}, key=OTHER)[0], 403)
        self.assertEqual(self.req("/farida/diag", {"errors": ["x" * 9000]})[0], 413)
        with mock.patch.object(agent, "_via_of", side_effect=lambda ip: "ts"):                     # out of the house: Tailscale
            self.assertEqual(self.req("/farida/diag", {"dev": {"net": "cellular"}, "errors": []})[0], 200)
        self.assertEqual(json.loads(agent.farida_cmd("state"))["device"], {"net": "cellular"})

    def test_reload_and_restart_through_her_channel(self):
        """Out of the house the NAS can't adb her: reload / restart go through her own reports' answer, once, then acked."""
        self.reset_diag()
        self.assertIn("reload sent", agent.farida_cmd("reload"))
        code, b = self.req("/farida/diag", {"errors": []})
        self.assertEqual(b["ctl"], {"seq": 1, "cmd": "reload"})
        self.assertEqual(self.req("/farida/diag", {"errors": [], "ack": 1})[1]["ctl"], {"seq": 1, "cmd": ""})   # done once
        st = json.loads(agent.farida_cmd("state"))["ctl"]
        self.assertEqual((st["pending"], st["acked"]), ("", 1))
        with mock.patch.object(agent, "_farida_logs", return_value="adb on the tablet: offline"):
            out = agent.farida_cmd("restart")
        self.assertIn("own channel", out)
        self.assertEqual(self.req("/farida/diag", {"errors": [], "ack": 1})[1]["ctl"], {"seq": 2, "cmd": "restart"})
        with mock.patch.object(agent, "_farida_logs", return_value="build: 8\nrunning: 1234"):          # at home adb does it
            self.assertEqual(agent.farida_cmd("restart"), "build: 8\nrunning: 1234")
        agent.farida_diag_in({"errors": ["page: boom"], "dev": {"wv": "83"}})
        with mock.patch.object(agent, "_farida_logs", return_value="no address for the tablet yet"):
            out = agent.farida_cmd("logs")
        self.assertIn("page: boom", out); self.assertIn('"wv": "83"', out)
        self.assertRaises(ValueError, agent.farida_ctl, "rm -rf")

    def test_talk_heartbeat_new_keys(self):
        agent._farida_hbt.update(t=0.0, fc={}, tk={})
        agent._farida_hb_in("", "wake:idle,gst:ok,gok:12,gno:30,gnil:2,gms:850,ears:on,lux:3,room:dark,lamp:off,anim:9,drw:1,conf:cache,nas:ts,evil:x")
        tk = json.loads(agent.farida_cmd("state"))["heartbeat"]["talk"]
        self.assertEqual((tk["gst"], tk["gok"], tk["ears"], tk["lux"], tk["room"], tk["conf"], tk["nas"]), ("ok", "12", "on", "3", "dark", "cache", "ts"))
        self.assertNotIn("evil", tk)
        agent._farida_hbt.update(t=0.0, fc={}, tk={})

    def test_apk_resumes_and_says_its_sha(self):
        """Mobile data (Dec 20): her 65 MB update resumes where it stopped, and she can check it before installing."""
        saved = (agent.FARIDA_APK, agent.FARIDA_APK_INFO)
        agent.FARIDA_APK, agent.FARIDA_APK_INFO = os.path.join(self.d, "f.apk"), os.path.join(self.d, "f.json")
        try:
            data = b"PK" + bytes(range(256)) * 40
            open(agent.FARIDA_APK, "wb").write(data)
            json.dump({"versionCode": 8, "sha256": "ab" * 32}, open(agent.FARIDA_APK_INFO, "w"))
            r = urllib.request.Request(f"http://127.0.0.1:{self.port}/farida/app.apk", headers={"Range": "bytes=1000-"})
            with urllib.request.urlopen(r, timeout=10) as resp:
                self.assertEqual(resp.status, 206); self.assertEqual(resp.read(), data[1000:])
                self.assertEqual(resp.headers["Content-Range"], f"bytes 1000-{len(data) - 1}/{len(data)}")
                self.assertEqual((resp.headers["X-Farida-Version"], resp.headers["X-Sha256"]), ("8", "ab" * 32))
            with urllib.request.urlopen(f"http://127.0.0.1:{self.port}/farida/app.apk", timeout=10) as resp:
                self.assertEqual(resp.status, 200); self.assertEqual(resp.read(), data)
            r = urllib.request.Request(f"http://127.0.0.1:{self.port}/farida/app.apk", headers={"Range": f"bytes={len(data)}-"})
            with self.assertRaises(urllib.error.HTTPError) as e: urllib.request.urlopen(r, timeout=10)
            self.assertEqual(e.exception.code, 416); self.assertEqual(e.exception.headers["X-Sha256"], "ab" * 32); e.exception.close()   # she checks the copy she has
        finally: agent.FARIDA_APK, agent.FARIDA_APK_INFO = saved

    # -- build 20: her ears on the NAS and her memory --
    def fake_ears(self, text):
        """a stand-in for the farida-ears container on a free port: answers /ping and /hear with `text`"""
        import http.server
        got = []
        class H(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a): pass
            def _send(self, o):
                b = json.dumps(o, ensure_ascii=False).encode(); self.send_response(200); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
            def do_GET(self): self._send({"model": "small", "n": 0})
            def do_POST(self):
                got.append(json.loads(self.rfile.read(int(self.headers["Content-Length"])))); self._send({"text": text, "ms": 1234})
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        self.addCleanup(srv.server_close); self.addCleanup(srv.shutdown)
        agent.EARS_PORT = srv.server_address[1]
        return got

    def test_hear_on_the_nas(self):
        """Dec 20 «بنادي عليها مش بتسمع اسمها»: her burst is written down on the NAS; kept (in memory) only when she says keep"""
        import base64
        pcm = base64.b64encode(b"\x01\x00" * 16000).decode()
        self.assertEqual(self.req("/farida/hear", {"pcm": pcm}, key=OTHER)[0], 403)   # the paired tablet only
        self.assertEqual(self.req("/farida/hear", {"pcm": pcm})[0], 503)            # her ears aren't up: she falls back
        got = self.fake_ears("يا فريدة أنا بحب المانجا")
        code, b = self.req("/farida/hear", {"pcm": pcm, "hot": "فريدة", "keep": False, "who": ["p1"]})
        self.assertEqual((code, b["text"], b["ms"]), (200, "يا فريدة أنا بحب المانجا", 1234))
        self.assertEqual((got[0]["hot"], got[0]["pcm"] == pcm), ("فريدة", True))
        self.assertEqual(agent._mind["heard"], [])                                   # not kept: at work / at night / silent
        self.req("/farida/hear", {"pcm": pcm, "keep": True, "who": ["p1", "bad id!"]})
        self.assertEqual([(h["t"], h["who"]) for h in agent._mind["heard"]], [("يا فريدة أنا بحب المانجا", ["p1"])])
        self.assertFalse(os.path.exists(agent.FARIDA_MIND))                          # memory only, never the disk
        self.assertFalse(any("مانجا" in d for d in self.diag))                       # words never in a log
        self.assertEqual(agent._ears_view()["heard"], 2)
        self.assertEqual(self.req("/farida/hear", b"x" * (800 * 1024))[0], 413)

    def test_ears_start_rules(self):
        """her ears' container: never made with too little RAM free (no swap pressure on the NAS); one that runs but doesn't
        answer yet (installing faster-whisper / fetching the model) is left alone; a changed ears.py or an hour silent
        makes it again, with no swap and a whole-or-nothing install"""
        saved = agent.EARS_DIR; agent.EARS_DIR = os.path.join(self.d, "ears"); self.addCleanup(setattr, agent, "EARS_DIR", saved)
        agent.EARS_PORT = 1   # nothing answers there
        runs = []
        def run(cmd, **kw):
            runs.append(cmd[-1])
            return mock.Mock(stdout="running, not answering yet" if '[ "0" != 1 ]' in cmd[-1] else "3f2a9c", stderr="")
        free = [500]
        with mock.patch.object(agent.subprocess, "run", side_effect=run), mock.patch.object(agent, "_mem_free_mb", side_effect=lambda: free[0]):
            agent._ears["start"] = 0.0
            self.assertFalse(agent.ears_ensure())
            self.assertEqual((runs, agent._ears["starts"]), ([], 0))                  # 500 MB free: not started
            self.assertIn("500 MB", agent._ears["err"])
            self.assertTrue(os.path.exists(os.path.join(agent.EARS_DIR, "ears.py")))
            free[0] = 4000; agent._ears["start"] = 0.0
            agent.ears_ensure()
            self.assertEqual(len(runs), 1); self.assertIn('[ "0" != 1 ]', runs[0])     # running: left alone (installing)
            self.assertIn("installing", agent._ears["err"])
            agent.ears_ensure()
            self.assertEqual(len(runs), 1)                                             # at most every 20 min
            agent._ears.update(start=0.0, down=time.time() - 3700)
            agent.ears_ensure()
            self.assertEqual(len(runs), 2); self.assertIn('[ "1" != 1 ]', runs[1])     # an hour silent: made again
            for part in ("--memory 1400m --memory-swap 1400m", "--cpu-shares 512", "/ears/py.new", "touch /ears/py.new/.ok",
                         "D=/volume1/docker/claude-home/data/ears", "-v $D:/ears"):   # volume1 = the NVMe, never the HDDs
                self.assertIn(part, runs[1])
            self.assertTrue(any("farida ears: started" in d for d in self.diag))
            self.assertEqual(agent.farida_cmd("ears restart") and len(runs), 3)          # «ears restart»: made again now
            self.assertIn('[ "1" != 1 ]', runs[2])
        # «ears log»: what docker says about it and its last lines, read-only; a NAS that can't be asked is said, not raised
        with mock.patch.object(agent.subprocess, "run", return_value=mock.Mock(stdout="running restarts=0\nDownloading model.bin", stderr="")) as r:
            out = agent.farida_cmd("ears log")
        self.assertIn('"up"', out); self.assertIn("Downloading model.bin", out)
        for part in ("docker inspect", "docker logs --tail 30 farida-ears", "/volume1/docker/claude-home/data/ears/models"):
            self.assertIn(part, r.call_args[0][0][-1])
        self.assertNotIn("docker run", r.call_args[0][0][-1]); self.assertNotIn("rm -", r.call_args[0][0][-1])
        with mock.patch.object(agent.subprocess, "run", side_effect=OSError("no ssh")):
            self.assertIn("couldn't ask the NAS", agent.farida_cmd("ears log"))

    def mind_people(self):
        ppl = [self.person("p1", "سامي تجربة", "owner", 2, ["بيحب الشاي بالنعناع"]), self.person("p2", "ضيف تجربة", notes=[])]
        self.assertEqual(self.req("/farida/people", ppl, method="PUT")[0], 200)
        return ppl

    def test_talk_digest_remembers(self):
        """he said Dec 20 «ليه فريده مش بتفتكر حاجه عني … طور الجزء ده كويس»: a talk → facts, bond, ask, house, her self"""
        self.mind_people()
        talk = {"who": ["p1", "zz"], "place": "home", "mins": 2.5, "lines": [{"r": "he", "t": "أنا عندي اجتماع مهم يوم الخميس"},
                {"r": "she", "t": "ربنا معاك يا باشا"}, {"r": "x", "t": "ignored"}]}
        self.assertEqual(self.req("/farida/talk", talk, key=OTHER)[0], 403)
        self.assertEqual(self.req("/farida/talk", talk), (200, {"ok": True, "kept": True}))
        self.assertEqual(self.req("/farida/talk", {"lines": [{"r": "she", "t": "أهلاً"}]}), (200, {"ok": True, "kept": False}))   # only her words: nothing
        self.assertEqual(agent._mind["talks"][0]["who"], ["p1"])                     # someone she doesn't know: left out
        st = agent._mind_store()["people"]["p1"]
        self.assertEqual((st["talks"], st["mins"]), (1, 2.5))
        seen = {}
        def gem(prompt, schema):
            seen["p"] = prompt
            return {"people": [{"id": "p1", "add": ["عنده اجتماع مهم يوم الخميس", "بيحب الشاي بالنعناع"], "drop": [],
                                "bond": ["بيحب الهزار", "بيحب الردود القصيرة"], "ask": ["عمل إيه في الاجتماع"]},
                               {"id": "nobody", "add": ["x y z"]}],
                    "house": {"add": ["العيلة بتتغدى سوا يوم الجمعة"]}, "self": {"add": ["بقيت بحب أشجّعه قبل الشغل"]}}
        with mock.patch.object(agent, "_gem_json", side_effect=gem):
            r = agent.mind_digest(force=True)
        self.assertIn("+1 facts for 1 people", r)   # the tea fact was already a note of hers: not twice
        self.assertIn("سامي تجربة", seen["p"]); self.assertIn("أنا عندي اجتماع مهم", seen["p"]); self.assertIn("بيحب الشاي بالنعناع", seen["p"])
        self.assertEqual(agent._mind["talks"], [])                                   # digested: gone from memory
        self.assertEqual(os.stat(agent.FARIDA_MIND).st_mode & 0o777, 0o600)
        v = agent._farida_mind_view()
        self.assertEqual(v["people"]["p1"]["facts"], ["عنده اجتماع مهم يوم الخميس"])
        self.assertEqual(v["people"]["p1"]["bond"], ["بيحب الهزار", "بيحب الردود القصيرة"])
        self.assertEqual(v["people"]["p1"]["ask"], ["عمل إيه في الاجتماع"])
        self.assertEqual((v["house"], v["self"]), (["العيلة بتتغدى سوا يوم الجمعة"], ["بقيت بحب أشجّعه قبل الشغل"]))
        self.assertNotIn("nobody", v["people"])
        self.assertFalse(any("اجتماع" in d or "سامي" in d for d in self.diag))       # counts only in the log
        code, got = self.req("/farida/mind.json")
        self.assertEqual((code, got["people"]["p1"]["talks"]), (200, 1))
        self.assertEqual(self.req("/farida/mind.json", key=OTHER)[0], 403)
        view = {p["id"]: p for p in agent._farida_people_view()}
        self.assertEqual((view["p1"]["notes"], view["p1"]["talks"]), (2, 1))       # the phone: her note + the new fact

    def test_digest_failure_keeps_the_talk(self):
        self.mind_people()
        self.req("/farida/talk", {"who": ["p1"], "lines": [{"r": "he", "t": "بحب الكورة"}]})
        with mock.patch.object(agent, "_gem_json", side_effect=RuntimeError("quota flash-latest:429")):
            self.assertTrue(agent.mind_digest(force=True).startswith("failed"))
        self.assertEqual(len(agent._mind["talks"]), 1)                               # waits for the next try
        self.assertGreater(agent._mind["off_until"], time.time() + 3500)            # a used-up quota: an hour later
        self.assertEqual(agent._mind_due(), "")
        self.assertEqual(agent._mind["n_day"], 0)                                    # build 21: a failed digest isn't one of today's
        with mock.patch.object(agent, "_gem_json", side_effect=RuntimeError("quota day (limit 20) flash-latest:429")):
            agent.mind_digest(force=True)
        reset = agent._mind["off_until"]                                             # Google's daily quota: wait for its reset
        self.assertEqual(time.gmtime(reset - 120)[3:6], (8, 0, 0)); self.assertLess(reset - time.time(), 86400 + 200)
        self.assertEqual(agent._gem_day_reset(86400 * 100 + 7 * 3600), 86400 * 100 + 8 * 3600 + 120)
        self.assertEqual(agent._gem_day_reset(86400 * 100 + 9 * 3600), 86400 * 101 + 8 * 3600 + 120)

    def test_digest_due(self):
        self.mind_people()
        agent._farida_conf_write({**agent._farida_conf(), "key": GEMINI})
        now = time.time()
        self.req("/farida/talk", {"who": ["p1"], "lines": [{"r": "he", "t": "بحب الكورة"}]})
        self.assertEqual(agent._mind_due(now), "")                                   # a moment after the talk: not yet
        self.assertEqual(agent._mind_due(now + 200), "talk")
        agent._mind["last"] = now; self.assertEqual(agent._mind_due(now + 200), "")  # 20 min between two
        agent._mind["talks"] = []
        for i in range(12): agent._mind_heard(f"كلام رقم {i} في البيت", ["p1"], now)
        self.assertEqual(agent._mind_due(now + 600), "")
        self.assertEqual(agent._mind_due(now + 3 * 3600 + 1), "heard")

    def test_her_tools_and_his_deletes(self):
        """her remember / forget write to her memory; a fact he removes on his phone stays out (the tablet's copy too)"""
        self.mind_people()
        self.assertEqual(self.req("/farida/mind", {"add": {"pid": "p1", "fact": "بيحب الكشري"}})[1]["changed"], True)
        self.assertEqual(self.req("/farida/mind", {"add": {"pid": "nobody", "fact": "x"}})[0], 404)
        self.assertEqual(self.req("/farida/mind", {"add": {"pid": "self", "fact": "بحب الأغاني القديمة"}})[0], 200)
        f = agent._mind_facts_of("p1")
        self.assertEqual(sorted(x["t"] for x in f["facts"]), sorted(["بيحب الكشري", "بيحب الشاي بالنعناع"]))
        b = self.phone_op({"op": "farida_fact_del", "id": "p1", "fact": "بيحب الشاي بالنعناع"})
        self.assertEqual(b["result"], "✓ فريدة نسيت دي")
        self.assertEqual([x["t"] for x in b["farida_facts"]["facts"]], ["بيحب الكشري"])
        self.assertEqual(json.load(open(agent.FARIDA_PEOPLE))[0]["notes"], [])       # off the NAS's copy of her notes
        ppl = [self.person("p1", "سامي تجربة", "owner", 2, ["بيحب الشاي بالنعناع"])]   # her next backup still has it
        self.req("/farida/people", ppl, method="PUT")
        self.assertEqual(json.load(open(agent.FARIDA_PEOPLE))[0]["notes"], [])       # stays out
        self.assertIn({"pid": "p1", "t": "بيحب الشاي بالنعناع"}, self.req("/farida/mind.json")[1]["gone"])   # the tablet drops it too
        with mock.patch.object(agent, "_gem_json", return_value={"people": [{"id": "p1", "add": ["بيحب الشاي بالنعناع"]}]}):
            agent._mind["talks"] = [{"at": time.time(), "who": ["p1"], "place": "home", "lines": [{"r": "he", "t": "x"}]}]
            agent.mind_digest(force=True)
        self.assertEqual([x["t"] for x in agent._mind_facts_of("p1")["facts"]], ["بيحب الكشري"])   # not back by itself
        b = self.phone_op({"op": "farida_mind"})["farida_mind"]
        self.assertEqual(b["self"], ["بحب الأغاني القديمة"])
        b = self.phone_op({"op": "farida_mind_del", "what": "self", "fact": "بحب الأغاني القديمة"})
        self.assertEqual(b["farida_mind"]["self"], [])
        self.assertIn("واي فاي البيت", self.phone_op({"op": "farida_mind"}, lan=False)["error"])
        self.assertEqual(self.req("/farida/mind", {"forget": {"pid": "p1", "fact": "الكشري"}})[1]["changed"], True)

    def test_mind_waits_across_a_restart(self):
        self.mind_people()
        self.req("/farida/talk", {"who": ["p1"], "lines": [{"r": "he", "t": "بحب الكورة"}]})
        agent._mind_heard("كلام في البيت عن السفر", ["p1"])
        agent._mind_pending_save()
        self.assertEqual(os.stat(agent.FARIDA_MIND_PENDING).st_mode & 0o777, 0o600)
        agent._mind.update(talks=[], heard=[], loaded=False)
        agent._mind_pending_load()
        self.assertEqual((len(agent._mind["talks"]), len(agent._mind["heard"])), (1, 1))
        self.assertFalse(os.path.exists(agent.FARIDA_MIND_PENDING))                  # read back and deleted

    def test_gem_json_tries_the_models(self):
        agent._farida_conf_write({**agent._farida_conf(), "key": GEMINI})
        calls = []
        class R:
            def __init__(self, b): self.b = b
            def __enter__(self): return self
            def __exit__(self, *a): return False
            def read(self, *a): return self.b
        def op(req, timeout=0):
            calls.append(req.full_url.split("/models/")[1].split(":")[0])
            if len(calls) == 1: raise urllib.error.HTTPError(req.full_url, 404, "gone", {}, None)
            if len(calls) == 2: raise urllib.error.HTTPError(req.full_url, 429, "quota", {}, None)
            return R(json.dumps({"candidates": [{"content": {"parts": [{"text": "thinking", "thought": True}, {"text": "{\"people\": []}"}]}}]}).encode())
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=op):
            self.assertEqual(agent._gem_json("x", agent.MIND_SCHEMA), {"people": []})
        self.assertEqual(calls, agent.MIND_MODELS[:3]); self.assertEqual(agent._mind["model"], agent.MIND_MODELS[2])
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=lambda req, timeout=0: (_ for _ in ()).throw(urllib.error.HTTPError(req.full_url, 429, "q", {}, None))):
            with self.assertRaises(RuntimeError) as e: agent._gem_json("x", agent.MIND_SCHEMA)
        self.assertTrue(str(e.exception).startswith("quota")); self.assertNotIn(GEMINI, str(e.exception))
        def per(day_for):   # build 21: Google's 429 says which quota; all per day = «quota day», with its limit
            def op(req, timeout=0):
                m = req.full_url.split("/models/")[1].split(":")[0]
                q = "GenerateRequestsPerDayPerProjectPerModel-FreeTier" if m in day_for else "GenerateRequestsPerMinutePerProjectPerModel-FreeTier"
                body = json.dumps({"error": {"code": 429, "message": "Quota exceeded for metric: x, limit: 20, model: " + m,
                                             "details": [{"violations": [{"quotaId": q}]}]}}).encode()
                raise urllib.error.HTTPError(req.full_url, 429, "q", {}, io.BytesIO(body))
            with mock.patch.object(agent.urllib.request, "urlopen", side_effect=op):
                with self.assertRaises(RuntimeError) as e: agent._gem_json("x", agent.MIND_SCHEMA)
            return str(e.exception)
        self.assertTrue(per(agent.MIND_MODELS).startswith("quota day (limit 20) "))
        self.assertTrue(per(agent.MIND_MODELS[1:]).startswith("quota (limit 20) "))   # one per minute: try again sooner

if __name__ == "__main__":
    unittest.main()
