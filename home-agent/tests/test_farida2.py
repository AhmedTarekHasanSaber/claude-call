"""Farida 2, phase 1 (Dec 19): the tablet talks like the call's فريدة through the NAS's LAN server.
python3.11 -W error::ResourceWarning -m unittest home-agent/tests/test_farida2.py"""
from unittest import mock
import http.client
import base64, contextlib, io, json, os, shutil, socket, struct, sys, tempfile, threading, time, unittest, urllib.error, urllib.parse, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("CLAUDE_CALL_CHANNEL", "test"); os.environ.setdefault("CLAUDE_CALL_HOME_SECRET", "test")
import agent  # noqa: E402

# other test classes replace these for good; ours run on the real ones (taken before any test ran)
REAL = {k: getattr(agent, k) for k in ("report", "diag", "handle", "devices", "devices_state")}
REAL_PUBLISH = agent.ntfy.publish
FACT0 = agent._fact["id"]   # the number her orders go on from, as the NAS starts
REAL_PROBE, REAL_RUN = agent._probe, agent.subprocess.run
KEY, OTHER, GEMINI = "a" * 64, "b" * 64, "AIzaTESTKEY0123456789abcdefghijkl"


def jload(path):   # a JSON file read and closed (the run is -W error::ResourceWarning clean)
    with open(path, encoding="utf-8") as fh: return json.load(fh)


def jbytes(path):
    with open(path, "rb") as fh: return fh.read()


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
        self.saved.update({k: getattr(agent, k) for k in ("FARIDA_MIND", "FARIDA_MIND_PENDING", "EARS_PORT", "FARIDA_MOVES")})
        agent.FARIDA_MOVES = os.path.join(self.d, "farida_moves.json")
        self.saved["FARIDA_PICS"] = agent.FARIDA_PICS; agent.FARIDA_PICS = os.path.join(self.d, "farida_pics")
        agent.FARIDA_MIND, agent.FARIDA_MIND_PENDING = os.path.join(self.d, "farida_mind.json"), os.path.join(self.d, "farida_mind_pending.json")
        agent._mind.update(talks=[], heard=[], store=None, dirty=False, last=0.0, day="", n_day=0, off_until=0.0, err="", model="", res="",
                           talk_end=0.0, night="", loaded=False, past=[], skip={})
        agent._ears.update(ok=False, t=0.0, start=time.time(), starts=0, n=0, fail=0, ms=[], err="", model="", down=0.0,
                           ver="", v=0, ctx=0, redo="", why={}, q=[], db=[], names=0, v1=0, retry=0, hits=[], soft={"yes": 0, "no": 0}, strict_no=0, unsure_yes=0, clear_kept=0)
        # build 98: whose voice it is: its files in the temp folder, and its model (18 MB) is never fetched in a test («try» = just now)
        self.saved.update({k: getattr(agent, k) for k in ("EARS_DIR", "VOICE_FILE", "VOICE_OFF", "_voices", "LAB_FILE")})
        agent.EARS_DIR, agent.VOICE_FILE, agent.VOICE_OFF = os.path.join(self.d, "ears"), os.path.join(self.d, "voices.json"), os.path.join(self.d, "voices_off")
        agent.LAB_FILE = os.path.join(self.d, "lab.json"); agent.farida_lab.clear()
        agent._voices = agent.farida_voice.Voices(agent.VOICE_FILE); agent._vox.update(loaded=False, ms=[], fail=0, err="", got={}, phone={}, busy=False); agent._vox["try"] = time.time()
        # build 23: her Gemini models from Google's list: a file in the temp folder, never the network in a test
        self.saved["GMODELS_FILE"] = agent.GMODELS_FILE; agent.GMODELS_FILE = os.path.join(self.d, "gemini_models.json")
        agent._gmod.update({"check": [], "live": [], "at": 0, "file": None, "loaded": False, "try": 0.0, "busy": False, "err": ""})
        self.gfetch = []
        self.gpatch = mock.patch.object(agent, "_gmod_fetch", side_effect=lambda key, timeout=30: self.gfetch.append(key) or (None, "offline in tests"))
        self.gpatch.start(); self.addCleanup(self.gpatch.stop)
        real = agent.urllib.request.urlopen; far = mock.patch.object(agent.urllib.request, "urlopen", side_effect=lambda r, *k, **o: real(r, *k, **o) if "open-meteo" not in (r if isinstance(r, str) else r.full_url) else (_ for _ in ()).throw(OSError("offline in tests"))); far.start(); self.addCleanup(far.stop)   # (the weather outside answers late or 429 some days)
        self.diag, self.pub = [], []
        for k, v in REAL.items(): setattr(agent, k, v)
        agent.diag = lambda *a: self.diag.append(" ".join(map(str, a)))
        agent.ntfy.publish = lambda *a, **k: self.pub.append(a)
        agent.devices_state = lambda: {"cams": [], "tv": "on"}
        agent._fout["q"].clear(); agent._fout["ids"].clear(); agent._fout["polled"] = 0.0; agent._fgate_said.clear()
        agent._rep["q"] = []
        agent._fact["q"].clear(); agent._fact.update(id=0, done=0)
        agent._fnow.update(t=0.0, v=None); agent._fprob.update(closed=0.0, camf=0.0, cams=None); [agent._fprob[k].clear() for k in ("open", "ok", "seen", "parts")]; agent._films.clear()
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

    def test_orders_after_a_restart_are_new_to_her(self):   # Dec 23: they were numbered from 0 at each start, and she skips every number up to the last one she did
        self.assertGreater(FACT0, 1_700_000_000)
        agent._fact.update(id=FACT0); self.assertGreater(agent.farida_act("sleep")["id"], FACT0)

    def test_ping_says_if_she_is_alive(self):   # Dec 23: quiet after an update, and nothing told «off» from «frozen»
        agent._fasked.clear(); self.req("/farida/conf.json"); self.req("/farida/hb", key=OTHER)
        with mock.patch.object(agent, "_ftab_load", return_value={"ip": "127.0.0.1"}):
            o = json.loads(agent._farida_ping())
        self.assertEqual(list(o["asked_ago_s"]), ["conf.json"]); self.assertTrue(o["ports"]["9"].startswith("refused"), o); self.assertIn("ping", o)
        with mock.patch.object(agent, "_ftab_load", return_value={}), mock.patch.dict(agent._farida_seen, {"ip": ""}): self.assertEqual(json.loads(agent._farida_ping())["ports"], {})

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

    def test_what_she_used_of_the_internet_is_the_routers_number(self):
        """Dec 24 «عداد استهلاك فريده تابلت للنت»: the tablet shows the number of «استهلاك النت»: the router's, never the house's own traffic."""
        now = time.time(); day = time.strftime("%Y-%m-%d", time.localtime(now)); d = tempfile.mkdtemp(); f = {k: os.path.join(d, k) for k in ("u", "n", "dev", "tab")}
        def put(k, o):
            with open(f[k], "w") as fh: json.dump(o, fh)
        put("dev", {"devs": {"aa:00:00:00:00:01": {"ip": "10.0.0.40", "last": now - 9e5}, "aa:00:00:00:00:02": {"ip": "10.0.0.40", "last": now - 60}}})
        put("tab", {"mac": "AA:00:00:00:00:02"})
        with mock.patch.multiple(agent, USAGE=f["u"], USAGE_NAMES=f["n"], NETDEV=f["dev"], FARIDA_TAB=f["tab"]):
            def ask(ip, t=now): agent._farida_net_c.update(t=0.0, v=None); v = agent._farida_net(ip, t); return v and {k: x for k, x in v.items() if k not in ("top", "top_day")}
            self.assertIsNone(ask("10.0.0.40"))                                                                # nothing read from the router yet
            put("u", {"days": {day: {"aa:00:00:00:00:01": [9e9, 0], "aa:00:00:00:00:02": [3e8, 4.2e7]}}})
            self.assertEqual(ask("10.0.0.40"), {"mb": 342.0, "day": day, "usual": 0})                                      # the one that holds the address now
            self.assertEqual(ask("100.101.7.9")["mb"], 342.0)                                    # out of the house: what the NAS knows of her
            put("n", {"days": {day: {"aa:00:00:00:00:02": {"Gemini": 3.5e8, "GitHub": 1e6}}}})
            self.assertEqual(ask("10.0.0.40")["mb"], 351.0)                                                    # the bigger of the two, as the page does
            with mock.patch.dict(agent._farida_seen, {"ip": "10.0.0.40"}):
                p = json.loads(agent.farida_cmd("net")); self.assertEqual((p["net"]["mb"], p["today"][1][0]), (351.0, ["Gemini", 350.0]))   # `house farida net`: on what
            past = {time.strftime("%Y-%m-%d", time.localtime(now - i * 86400)): {"aa:00:00:00:00:02": [m * 1e6, 0]} for i, m in ((1, 200), (2, 900), (3, 0), (5, 300), (9, 5000))}
            put("u", {"days": dict(past, **{day: {"aa:00:00:00:00:02": [3e8, 4.2e7]}})}); self.assertEqual(ask("10.0.0.40")["usual"], 300)   # its middle day of the last 7
            put("n", {"days": {}}); self.assertEqual(agent._farida_net("10.0.0.40", now + 100)["mb"], 351.0)   # 4 min from memory
            self.assertEqual(ask("10.0.0.40", now + 86400 * 2), None)                                          # another day: not yesterday's number
            put("u", {"days": {day: {"aa:00:00:00:00:01": [9e9, 0]}}}); self.assertEqual(ask("10.0.0.40")["mb"], 0.0)
            put("dev", {}); put("tab", {}); self.assertIsNone(ask("10.0.0.40"))                                # which one is she? not known
        agent._farida_net_c.update(t=0.0, v=None)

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

    def conf_json(self):   # /farida/conf.json without build 23's "models" / "hear" (checked on their own)
        c = self.req("/farida/conf.json")[1]
        self.assertEqual((set(c["models"]), c["hear"]), ({"check", "live", "at"}, {"v": 2}))
        self.assertIsInstance(c["tune"], dict); self.assertIsInstance(c["acts"], list)   # 24.7 (checked on their own)
        self.assertEqual(set(c["name"]), {"rec", "mv"})   # Dec 22: her name's session / model (checked on their own)
        self.assertRegex(c["apps"], r"^\d+\.\d+$")   # Dec 23: the list of the tablet's apps (test_farida_apps)
        return {k: v for k, v in c.items() if k not in ("models", "hear", "tune", "acts", "name", "apps") and not (k == "meet" and v is None)}   # 24.15: meet only once asked

    def test_conf_round_trip_and_version(self):
        agent._farida_hot["at"] = 0.0
        self.assertEqual(self.conf_json(), {"key": "", "voice": "Kore", "lang": "ar", "call": "", "enroll": 0, "forget": [], "v": 0, "vx": {}, "places": {}})
        a = self.phone_set({"key": GEMINI, "voice": "Aoede", "lang": "ar", "call": "حمادة"})
        self.assertEqual(a["farida_conf"], {"v": 1, "key": True}); self.assertIn("state", a)
        self.assertEqual(self.conf_json(), {"key": GEMINI, "voice": "Aoede", "lang": "ar", "call": "حمادة", "enroll": 0, "forget": [], "v": 1, "vx": {}, "places": {}})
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
        agent.report = lambda t, *a, **k: rep.append(t)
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
        self.assertEqual(len(jload(agent.FARIDA_PEOPLE)[0]["emb"]), 12)
        m0 = os.stat(agent.FARIDA_PEOPLE).st_mtime_ns; time.sleep(0.02)
        ppl2 = [self.person("p1", "سامي تجربة", "owner", 11, [])]; ppl2[0]["seen_at"] = 1797760000
        self.assertEqual(self.req("/farida/people", ppl2, method="PUT")[1]["changed"], True)
        self.assertEqual(os.stat(agent.FARIDA_PEOPLE).st_mtime_ns, m0)   # not on the disk yet
        view = agent._farida_people_view()
        self.assertEqual((view[0]["pics"], view[0]["seen_at"]), (11, 1797760000))   # but the phone sees it now
        agent._farida_people_flush()
        self.assertEqual(len(jload(agent.FARIDA_PEOPLE)[0]["emb"]), 11)
        agent._FARIDA_MEM["wrote"] = time.time() - 1801; ppl2[0]["seen_at"] = 1797760100
        self.req("/farida/people", ppl2, method="PUT")
        self.assertEqual(jload(agent.FARIDA_PEOPLE)[0]["seen_at"], 1797760100)   # 30 min on: written

    def test_people_icons(self):
        """build 23: each person's small face JPEG reaches his phone's list; a bad one is left out; a new one waits in memory
        (NVMe); never in a log, and never in what could go out to ntfy"""
        import base64
        jpg = base64.b64encode(b"\xff\xd8\xff\xe0" + b"\x01" * 3000).decode()
        ppl = [self.person("p1", "سامي تجربة", "owner"), self.person("p2", "ضيف تجربة")]
        ppl[0].update(icon=jpg, icon_at=1797760000, icon_sc=.81); ppl[1].update(icon="bm90IGEganBn", icon_at=1)   # p2: not a JPEG
        self.assertEqual(self.req("/farida/people", ppl, method="PUT")[0], 200)
        view = {p["id"]: p for p in agent._farida_people_view()}
        self.assertEqual((view["p1"]["icon"], view["p2"]["icon"]), (jpg, ""))
        self.assertEqual(self.req("/farida/people")[1][0]["icon"], jpg)                  # a reset tablet gets it back
        m0 = os.stat(agent.FARIDA_PEOPLE).st_mtime_ns; time.sleep(0.02)
        ppl[0].update(icon=base64.b64encode(b"\xff\xd8\xff\xe1" + b"\x02" * 2000).decode(), icon_at=1797760900)
        self.assertTrue(self.req("/farida/people", ppl, method="PUT")[1]["changed"])
        self.assertEqual(os.stat(agent.FARIDA_PEOPLE).st_mtime_ns, m0)                   # a new icon alone: soft (memory)
        ppl[0]["icon"] = "A" * (agent.FARIDA_ICON_MAX + 4)                                 # too big: left out, the rest kept
        self.assertEqual(self.req("/farida/people", ppl, method="PUT")[0], 200)
        self.assertEqual(agent._farida_people_view()[0]["icon"], "")
        self.assertFalse(any(jpg[:40] in d for d in self.diag))
        import ntfy
        sent = []
        class R:
            def read(self): return b""
        with mock.patch.object(ntfy.urllib.request, "urlopen", side_effect=lambda req, timeout=0: sent.append(req.data) or R()), \
             mock.patch.object(ntfy, "allowed", return_value=True):
            ntfy._post("st", {"id": "x", "kind": "devices", "farida_people": [{"id": "p1", "name": "n", "icon": jpg}]})
        self.assertTrue(sent); self.assertNotIn(b"icon", sent[0])

    def test_people_unnamed(self):
        """build 23: a face she kept with no name shows as unknown on his phone; his name for them wins over the tablet's
        older copy (and the tablet's later meet wins over his older one); the owner's name never changes from here"""
        ppl = [self.person("p1", "سامي تجربة", "owner"), self.person("p2", "غير معروف")]
        ppl[1].update(unk=1); ppl[0].update(unk=1)                                       # the owner is never unnamed
        self.assertEqual(self.req("/farida/people", ppl, method="PUT")[0], 200)
        view = {p["id"]: p for p in agent._farida_people_view()}
        self.assertEqual((view["p1"]["unk"], view["p2"]["unk"]), (False, True))
        agent._farida_person_set("p2", "", "", "guest", "  كريم تجربة ")
        agent._farida_person_set("p1", "", "", "guest", "غيره")
        view = {p["id"]: p for p in agent._farida_people_view()}
        self.assertEqual((view["p2"]["name"], view["p2"]["unk"], view["p1"]["name"]), ("كريم تجربة", False, "سامي تجربة"))
        self.assertEqual(self.req("/farida/people", ppl, method="PUT")[0], 200)          # the tablet's older copy
        view = {p["id"]: p for p in agent._farida_people_view()}
        self.assertEqual((view["p2"]["name"], view["p2"]["unk"]), ("كريم تجربة", False))
        ppl[1].update(name="كريم بجد", name_at=time.time() + 60); ppl[1].pop("unk")         # she met him later
        self.req("/farida/people", ppl, method="PUT")
        self.assertEqual({p["id"]: p for p in agent._farida_people_view()}["p2"]["name"], "كريم بجد")
        self.assertFalse(any("كريم" in d for d in self.diag))                            # names never in a log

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
        try: big = self.req("/farida/people", b"[" + b" " * (8 * 1024 * 1024 + 1024) + b"]", method="PUT")[0]
        except (BrokenPipeError, ConnectionResetError, urllib.error.URLError): big = 413   # the NAS refused it and closed before the body was all sent
        self.assertEqual(big, 413)
        self.assertEqual(self.req("/farida/people", b"{nope", method="PUT")[0], 400)
        self.assertEqual(self.req("/farida/nope", ppl, method="PUT")[0], 404)
        bad = [{"x": 1}, [dict(ppl[0], role="king")], [dict(ppl[0], id="../x")], [dict(ppl[0], name="")],
               [dict(ppl[0], emb=[[0.1] * 127])], [dict(ppl[0], emb=[[0.1] * 128] * 301)], [dict(ppl[0], emb=[["a"] * 128])],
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
            {"id": "p1", "name": "سامي تجربة", "role": "owner", "pics": 4, "seen_at": 1766150000.5, "met_at": 1766000000, "notes": 2, "talks": 0, "who": "", "how": "", "icon": "", "unk": False, "bd": "", "age": None},
            {"id": "p2", "name": "ضيف تجربة", "role": "guest", "pics": 2, "seen_at": 1766150000.5, "met_at": 1766000000, "notes": 0, "talks": 0, "who": "", "how": "", "icon": "", "unk": False, "bd": "", "age": None}])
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
            with open(agent.FARIDA_APK, "wb") as fh: fh.write(data)
            with open(agent.FARIDA_APK_INFO, "w") as fh: json.dump({"versionCode": 8, "sha256": "ab" * 32}, fh)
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
        try: big = self.req("/farida/hear", b"x" * (800 * 1024))[0]
        except (BrokenPipeError, ConnectionResetError, urllib.error.URLError): big = 413   # refused and closed before the body was all sent
        self.assertEqual(big, 413)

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
            for part in ("--memory 2200m --memory-swap 2200m", "MALLOC_ARENA_MAX=2", "--cpu-shares 512", "/ears/py.new", "touch /ears/py.new/.ok",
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
                    "house": {"add": ["العيلة بتتغدى سوا يوم الجمعة"]}, "self": {"add": ["بقيت بحب أشجّعه قبل الشغل"]},
                    "lessons": {"add": ["درس: لما طفل يقول العبي معايا، العبي make_faces ومتودّعيش"]}}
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
        # Dec 22 («لازم تقرا كل محادثه باستمرار … لتحسين رد المودل»): every talk reviewed into her lessons (to her prompt)
        self.assertEqual(v["lessons"], ["درس: لما طفل يقول العبي معايا، العبي make_faces ومتودّعيش"]); self.assertIn("+1 lessons", r)
        self.assertIn("lessons.add", seen["p"]); self.assertIn("HER LESSONS", seen["p"])
        self.assertFalse(any("اجتماع" in d or "سامي" in d for d in self.diag))       # counts only in the log
        code, got = self.req("/farida/mind.json")
        self.assertEqual((code, got["people"]["p1"]["talks"]), (200, 1))
        self.assertEqual(self.req("/farida/mind.json", key=OTHER)[0], 403)
        view = {p["id"]: p for p in agent._farida_people_view()}
        self.assertEqual((view["p1"]["notes"], view["p1"]["talks"]), (2, 1))       # the phone: her note + the new fact

    def test_who_said_what_by_the_voice(self):
        """build 98: a line her tablet knew the voice of goes to her memory under its name; an id nobody has, a line of hers, a wrong kind: as ever"""
        self.mind_people(); ids = list(agent._mind_people_names()); a = ids[0]
        talk = {"who": [a], "place": "home", "mins": 1, "lines": [{"r": "he", "t": "أنا بحب الرسم", "w": a}, {"r": "she", "t": "وأنا كمان", "w": a}, {"r": "he", "t": "أنا جعان", "w": "nobody"}, {"r": "he", "t": "هناكل إيه", "w": 7}, {"r": "he", "t": "طيب"}]}
        self.assertEqual(self.req("/farida/talk", talk), (200, {"ok": True, "kept": True})); self.assertEqual([l.get("w") for l in agent._mind["talks"][0]["lines"]], [a, None, None, None, None])
        n = agent._mind_people_names()[a]["name"]; p = agent._mind_prompt(agent._mind["talks"], []); l = p[p.index("NEW MATERIAL"):].splitlines()
        self.assertEqual(l[2:7], [n + " (voice): أنا بحب الرسم", "فريدة: وأنا كمان", "هو: أنا جعان", "هو: هناكل إيه", "هو: طيب"]); self.assertIn('"(voice)" was said by that person', p)
        self.assertFalse(any(n in d or "الرسم" in d for d in self.diag))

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
        agent._mind["night"] = type("Done", (str,), {"__ne__": lambda x, y: False})("done")   # run at any hour, midnight too: tonight's digest is done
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
        self.assertEqual(jload(agent.FARIDA_PEOPLE)[0]["notes"], [])       # off the NAS's copy of her notes
        ppl = [self.person("p1", "سامي تجربة", "owner", 2, ["بيحب الشاي بالنعناع"])]   # her next backup still has it
        self.req("/farida/people", ppl, method="PUT")
        self.assertEqual(jload(agent.FARIDA_PEOPLE)[0]["notes"], [])       # stays out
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

    def test_his_phone_edits_her_wit_and_every_device_gets_it(self):
        """Dec 31 («اعملي زرار في اعدادات فريده بالردود اللي بتتعلمها بحيث ممكن اضيف او امسح او اعدل فيهم», «سميه شخصيه فريدة»)"""
        w = self.phone_op({"op": "farida_wit"})["farida_wit"]["wit"]
        self.assertIn({"t": "كده عيب. ربنا يسامحك", "w": "لما حد يشتمها", "by": "his"}, w)
        b = self.phone_op({"op": "farida_wit_edit", "do": "add", "t": "على قلبي زي العسل", "w": "لما حد يقولها بحبك"})
        self.assertIn("حفظت", b["result"]); self.assertIn("على قلبي زي العسل", [x["t"] for x in b["farida_wit"]["wit"]])
        self.assertIn("على قلبي زي العسل", [x["t"] for x in jload(agent.FARIDA_MIND)["wit"]])   # kept over a restart
        self.assertIn(["لما حد يقولها بحبك", "على قلبي زي العسل"], self.req("/farida/mind.json")[1]["wit"]["his"])
        b = self.phone_op({"op": "farida_wit_edit", "do": "set", "old": "ازغط بط", "t": "ازغط بطة", "w": "لما حد يقول «what» بس"})
        self.assertNotIn("ازغط بط", [x["t"] for x in b["farida_wit"]["wit"]])
        b = self.phone_op({"op": "farida_wit_edit", "do": "del", "old": "كلبظ بجنيه"})
        self.assertNotIn("كلبظ بجنيه", [r for _, r in self.req("/farida/mind.json")[1]["wit"]["his"]])
        self.assertIn("error", self.phone_op({"op": "farida_wit_edit", "do": "del", "old": "مش موجود"}))
        self.assertIn("واي فاي البيت", self.phone_op({"op": "farida_wit"}, lan=False)["error"])

    def test_her_whisper_lines_feed_her_memory(self):
        """24.28: what her tablet's Whisper wrote down goes to her memory's heard (RAM), the next digest learns from it;
        bad lines are dropped; the log has counts only, never the words"""
        self.mind_people()
        now = time.time()
        lines = [{"at": now - 3600, "t": "بكرة عيد ميلاد مريم ولازم نجيب تورتة", "who": ["p1", "bad id!"]},
                 {"at": now - 60, "t": "هنروح النادي يوم الجمعة", "who": []},
                 {"at": now, "t": "اه"}, {"t": 5}, "x", {"at": now - 9 * 86400, "t": "كلام قديم قوي من زمان", "who": ["p1"]}]
        code, b = self.req("/farida/heard", {"lines": lines})
        self.assertEqual((code, b["n"]), (200, 3))
        h = agent._mind["heard"]
        self.assertEqual([x["t"] for x in h], ["بكرة عيد ميلاد مريم ولازم نجيب تورتة", "هنروح النادي يوم الجمعة", "كلام قديم قوي من زمان"])
        self.assertEqual(h[0]["who"], ["p1"])                                    # a bad id is dropped
        self.assertAlmostEqual(h[0]["at"], now - 3600, delta=2)                  # when it was said, not when it came
        self.assertAlmostEqual(h[2]["at"], time.time(), delta=5)                 # a time out of range: now
        self.assertEqual(self.req("/farida/heard", {"nope": 1})[0], 400)
        self.assertEqual(self.req("/farida/heard", {"lines": []}, key=None)[0], 403)   # the paired tablet only
        self.assertTrue(any("3 lines" in d for d in self.diag))
        self.assertFalse(any("مريم" in d or "النادي" in d for d in self.diag))   # counts only
        self.assertIn("[heard at home", agent._mind_prompt([], agent._mind["heard"]))
        self.assertIs(agent.FARIDA_TUNE["listen"], True)   # his phone can turn it off

    def test_her_whisper_model_from_the_nas(self):
        """24.28: the NAS keeps her Whisper model (fetched once) and gives it to the paired tablet on the home Wi-Fi
        only, resumable; a file it doesn't have yet = 503 and it starts getting it once"""
        saved = (agent.WHISPER_DIR, agent.WHISPER_FILES)
        agent.WHISPER_DIR = os.path.join(self.d, "whisper"); os.makedirs(agent.WHISPER_DIR)
        agent.WHISPER_FILES = {"egy-tokens.txt": 10, "egy-encoder.int8.onnx": 10}
        self.addCleanup(lambda: (setattr(agent, "WHISPER_DIR", saved[0]), setattr(agent, "WHISPER_FILES", saved[1])))
        agent._whisper_get.update(busy=False, t=0.0, err="")
        with open(os.path.join(agent.WHISPER_DIR, "egy-tokens.txt"), "wb") as f: f.write(b"0123456789abcdef")
        got = []
        with mock.patch.object(agent, "_whisper_fetch", side_effect=lambda: got.append(1)):
            r = urllib.request.Request(f"http://127.0.0.1:{self.port}/farida/whisper/egy-tokens.txt", headers={"X-Farida-Key": KEY})
            with urllib.request.urlopen(r, timeout=10) as resp: self.assertEqual(resp.read(), b"0123456789abcdef")
            r = urllib.request.Request(f"http://127.0.0.1:{self.port}/farida/whisper/egy-tokens.txt", headers={"X-Farida-Key": KEY, "Range": "bytes=10-"})
            with urllib.request.urlopen(r, timeout=10) as resp: self.assertEqual((resp.status, resp.read()), (206, b"abcdef"))
            self.assertEqual(self.req("/farida/whisper/egy-encoder.int8.onnx")[0], 503)
            self.assertEqual(self.req("/farida/whisper/egy-encoder.int8.onnx")[0], 503)
            time.sleep(0.2)
            self.assertEqual(len(got), 1)                                          # asked for once, not on every request
            self.assertEqual(self.req("/farida/whisper/other.onnx")[0], 404)
            self.assertEqual(self.req("/farida/whisper/egy-tokens.txt", key=None)[0], 403)
        with mock.patch.object(agent, "_via_of", return_value="ts"):
            self.assertEqual(agent._farida_gate("/farida/whisper", "100.101.7.9", KEY)[1], {"error": "home Wi-Fi only"})
        # the fetch: parts joined in order, checked by sha256; a wrong one is not kept; an older model's files go
        import hashlib
        body = {0: b"A" * 6, 1: b"B" * 6}
        agent.WHISPER_FILES = {"egy-tokens.txt": 10}
        open(os.path.join(agent.WHISPER_DIR, "small-tokens.txt"), "w").write("old")
        saved_parts = agent.WHISPER_PARTS
        self.addCleanup(lambda: setattr(agent, "WHISPER_PARTS", saved_parts))
        urls = []
        def fake(url, timeout=0):
            urls.append(url.rsplit("/", 1)[-1]); return io.BytesIO(body[int(url[-2:])])
        os.remove(os.path.join(agent.WHISPER_DIR, "egy-tokens.txt"))
        agent.WHISPER_PARTS = {"egy-tokens.txt": (2, "0" * 64)}
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=fake): agent._whisper_fetch()
        self.assertFalse(os.path.exists(os.path.join(agent.WHISPER_DIR, "egy-tokens.txt")))
        self.assertIn("sha256 mismatch", agent._whisper_get["err"])
        agent.WHISPER_PARTS = {"egy-tokens.txt": (2, hashlib.sha256(b"A" * 6 + b"B" * 6).hexdigest())}
        urls.clear()
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=fake): agent._whisper_fetch()
        self.assertEqual(urls, ["egy-tokens.txt.part00", "egy-tokens.txt.part01"])
        self.assertEqual(open(os.path.join(agent.WHISPER_DIR, "egy-tokens.txt"), "rb").read(), b"AAAAAABBBBBB")
        self.assertEqual(sorted(os.listdir(agent.WHISPER_DIR)), ["egy-tokens.txt"])   # the old model's file went
        self.assertTrue(agent.WHISPER_SRC.startswith("https://raw.githubusercontent.com/") and "/whisper-egy/" in agent.WHISPER_SRC)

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

    def test_talks_read_back_without_names(self):
        """Dec 22 («لازم تقرا كل محادثه باستمرار و بدون توقف»): `house farida talks` gives cloud Claude her last talks, the
        digested ones too (memory only), newest first, with the names she knows and long numbers taken out, and each
        talk's timeline (codes only)"""
        self.mind_people()
        self.req("/farida/talk", {"who": ["p1"], "mins": 1.2, "lines": [{"r": "he", "t": "أنا سامي، رقمي 01234567890"}, {"r": "she", "t": "أهلاً يا سامي!"}],
                                  "log": ["0 open n m09-2025", "2310 he", "3120 she", "كلام", "x" * 80, 5]})
        with mock.patch.object(agent, "_gem_json", return_value={"people": []}): agent.mind_digest(force=True)
        self.assertEqual(agent._mind["talks"], [])
        self.req("/farida/talk", {"who": [], "lines": [{"r": "he", "t": "الجو عامل إيه"}]})
        agent._mind["talks"][-1]["at"] += 5
        v = json.loads(agent.farida_cmd("talks"))
        self.assertEqual((v["n"], v["waiting"], len(v["talks"])), (2, 1, 2))
        self.assertEqual(v["talks"][0]["lines"], ["H: الجو عامل إيه"]); self.assertNotIn("log", v["talks"][0])
        t = v["talks"][1]
        self.assertEqual((t["who"], t["mins"], t["log"]), (["owner"], 1.2, ["0 open n m09-2025", "2310 he", "3120 she"]))
        self.assertNotIn("سامي", json.dumps(v, ensure_ascii=False)); self.assertNotIn("01234567890", json.dumps(v))
        self.assertIn("[صاحب البيت]", t["lines"][0])
        self.assertEqual(len(json.loads(agent.farida_cmd("talks 1"))["talks"]), 1)
        self.assertEqual(json.loads(agent.farida_cmd("talks 1 1"))["talks"][0]["mins"], 1.2)
        self.assertFalse(any("سامي" in d or "الجو" in d for d in self.diag))         # never in a log
        agent._mind_pending_save(); agent._mind.update(talks=[], heard=[], past=[], loaded=False); agent._mind_pending_load()
        self.assertEqual((len(agent._mind["past"]), len(agent._mind["talks"])), (1, 1))   # an update of the agent keeps them
        # Dec 23: a talk with none of his words (never written down, or she was silent) is there too, its times only; it is never digested, 20 at most
        for i in range(25): self.assertEqual(self.req("/farida/talk", {"who": [], "lines": [], "mins": .5, "log": [f"{i} open-written-silent", "900 named-3"]})[1], {"ok": True, "kept": False})
        self.req("/farida/talk", {"who": [], "lines": []})                                  # nothing at all: nothing kept
        self.assertEqual((len(agent._mind["past"]), len(agent._mind["talks"])), (21, 1))
        v = json.loads(agent.farida_cmd("talks 40"))["talks"]; self.assertEqual(len(v), 22)
        self.assertEqual((v[1]["log"], v[1]["lines"]), (["24 open-written-silent", "900 named-3"], []))
        # build 100 (Dec 24): only the lines about one thing, with their neighbours; and the time lines alone, not a word in them
        self.req("/farida/talk", {"who": ["p1"], "lines": [{"r": "he", "t": "قوليلي فزورة"}, {"r": "she", "t": "إيه الحاجة اللي ليها سنان ومابتعضش؟"}, {"r": "he", "t": "المِشط يا سامي"}, {"r": "she", "t": "صح!"}, {"r": "he", "t": "شكرا"}]})
        f = json.loads(agent.farida_cmd("talks find سنان")); self.assertEqual((f["of"], f["lines"], f["talks"][0]["lines"]), (23, 1, ["H: قوليلي فزورة", "F: إيه الحاجة اللي ليها سنان ومابتعضش؟", "H: المشط يا [صاحب البيت]"]))
        self.assertEqual(json.loads(agent.farida_cmd("talks find حدوته"))["talks"], []); self.assertEqual(json.loads(agent.farida_cmd("talks find مشط"))["lines"], 1)
        m = agent.farida_cmd("marks 5"); self.assertEqual(len(json.loads(m)), 5); self.assertNotRegex(m, "[\u0600-\u06ff]"); self.assertEqual(json.loads(agent.farida_cmd("marks"))[0]["log"], ["24 open-written-silent", "900 named-3"])

    def test_mind_uses_the_models_google_gives(self):
        """Dec 22: no digest all day, the four names here were gone or used up: now Google's own list for her key, the full
        ones first; a model that said 404 or «per day» isn't asked again until its time"""
        agent._farida_conf_write({**agent._farida_conf(), "key": GEMINI})
        agent._gmod.update({"check": ["gemini-flash-lite-latest", "gemini-9.1-flash-lite", "gemini-flash-latest", "gemini-9.8-flash"], "loaded": True, "at": int(time.time())})
        self.assertEqual(agent._mind_models()[:4], ["gemini-flash-latest", "gemini-9.8-flash", "gemini-flash-lite-latest", "gemini-9.1-flash-lite"])
        self.assertIn("gemini-2.5-flash", agent._mind_models())                        # (the old names stay, last)
        calls = []
        def op(req, timeout=0):
            m = req.full_url.split("/models/")[1].split(":")[0]; calls.append(m)
            if m == "gemini-flash-latest":
                raise urllib.error.HTTPError(req.full_url, 429, "q", {}, io.BytesIO(json.dumps({"error": {"message": "limit: 20", "details": [{"violations": [{"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"}]}]}}).encode()))
            if m == "gemini-9.8-flash": raise urllib.error.HTTPError(req.full_url, 404, "gone", {}, None)
            return contextlib.closing(io.BytesIO(json.dumps({"candidates": [{"content": {"parts": [{"text": "{}"}]}}]}).encode()))
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=op):
            self.assertEqual(agent._gem_json("x", agent.MIND_SCHEMA), {})
            self.assertEqual(calls, ["gemini-flash-latest", "gemini-9.8-flash", "gemini-flash-lite-latest"])
            calls.clear(); agent._gem_json("x", agent.MIND_SCHEMA)
        self.assertEqual(calls, ["gemini-flash-lite-latest"])                          # the used-up and the gone one: not asked
        self.assertGreater(agent._mind["skip"]["gemini-flash-latest"], time.time())
        self.assertIn("gemini-flash-latest", agent._mind_models(agent._gem_day_reset() + 5))   # back after Google's reset
        # busy (503) isn't «the day is over»
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=lambda req, timeout=0: (_ for _ in ()).throw(urllib.error.HTTPError(req.full_url, 503, "busy", {}, None))):
            with self.assertRaises(RuntimeError) as e: agent._gem_json("x", agent.MIND_SCHEMA)
        self.assertFalse(str(e.exception).startswith("quota day"))

    def test_mind_learns_from_calls(self):
        """build 23: a call with the phone's فريدة is a talk for her memory, filed under the owner; a call where he said
        nothing, or only noise, is not"""
        self.mind_people()
        agent._mind.update(talks=[], heard=[])
        d = {"id": "c1", "ts": 1797800000000, "kind": "decision", "seconds": 30,
             "lines": [{"who": "assistant", "text": "أهلاً"}, {"who": "owner", "text": "عايز أحجز ماتش الخميس"}, {"who": "owner", "text": "<noise>"}]}
        self.assertTrue(agent._mind_from_call(d))
        t = agent._mind["talks"][-1]
        self.assertEqual((t["who"], t["place"], [l["r"] for l in t["lines"]]), (["p1"], "home", ["she", "he"]))
        self.assertFalse(agent._mind_from_call({"lines": [{"who": "assistant", "text": "ألو؟"}, {"who": "owner", "text": "<noise>"}]}))
        self.assertEqual(len(agent._mind["talks"]), 1)

    def test_gem_json_slow_model_tries_next(self):
        """24.4: a model that times out hands over to the next one (the digest failed twice on a slow model)"""
        calls = []
        class R(io.BytesIO):
            def __enter__(self): return self
            def __exit__(self, *a): return False
        def op(req, timeout=0):
            calls.append(req.full_url.split("/models/")[1].split(":")[0])
            if len(calls) == 1: raise socket.timeout("timed out")
            return R(json.dumps({"candidates": [{"content": {"parts": [{"text": '{"ok": 1}'}]}}]}).encode())
        with mock.patch.object(agent, "_farida_conf", return_value={"key": "AIzaTESTKEY"}), \
             mock.patch.object(agent.urllib.request, "urlopen", side_effect=op), mock.patch.dict(agent._mind, {"model": ""}):
            self.assertEqual(agent._gem_json("hi", {"type": "object"}), {"ok": 1})
        self.assertEqual(len(calls), 2)
        self.assertNotEqual(calls[0], calls[1])

    def test_heartbeat_keeps_newer_keys(self):
        """build 24 / 24.3 / 24.4: the tablet's offline voice, offline answers, silent written answers, the sky reach the NAS"""
        t = agent._farida_pairs("tts:ar-xa.ok,ofl:2.1.1,oby:nas,silw:3,shu:2.1.4.35.1,cnx:612.540.5012,cus:31.2,sky:rain.4.0,cutw:2.1.0,rty:1,zzz:1", agent._FARIDA_TK)
        self.assertEqual(t, {"tts": "ar-xa.ok", "ofl": "2.1.1", "oby": "nas", "silw": "3", "shu": "2.1.4.35.1", "cnx": "612.540.5012", "cus": "31.2", "sky": "rain.4.0", "cutw": "2.1.0", "rty": "1"})

    def test_think_without_internet(self):
        """build 24 p3 («تفهم وترد من غير نت»): the NAS answers what it knows by itself, else the Dynabook's ollama, else
        an honest line; the Dynabook found from hosts.json, its model picked, a dead one says so once in -diag."""
        hosts = os.path.join(self.d, "hosts.json")
        with open(hosts, "w", encoding="utf-8") as fh: json.dump({"dynabook": {"name": "الداينابوك", "ip": "10.0.0.9"}}, fh)
        agent._flm.update(host="", model="", at=0.0, ok=0, fail=0, rule=0, none=0)
        said = []
        class R(io.BytesIO):
            def __enter__(self): return self
            def __exit__(self, *a): self.close()
        def fake(req, timeout=0):
            url = req if isinstance(req, str) else req.full_url
            said.append(url)
            if url.endswith("/api/tags"): return R(json.dumps({"models": [{"name": "llama3:8b"}, {"name": "qwen2.5:3b"}]}).encode())
            body = json.loads(req.data)
            self.assertEqual(body["model"], "qwen2.5:3b"); self.assertEqual(body["messages"][0]["role"], "system")
            self.assertIn("مصري", body["messages"][0]["content"]); self.assertEqual(body["messages"][-1]["content"], "احكيلي عن الفضاء")
            return R(json.dumps({"message": {"content": "<think>x</think>مرة واحد بلدياتنا…"}}).encode())
        with mock.patch.object(agent, "HOSTS_FILE", hosts), mock.patch.object(agent.urllib.request, "urlopen", fake), mock.patch.object(agent, "diag", lambda *a, **k: None):
            c, r = agent.farida_think_in({"turns": [{"r": "u", "t": "فريدة الساعة كام"}], "call": "يا كابتن"})
            self.assertEqual((c, r["by"]), (200, "nas")); self.assertIn("الساعة", r["text"])
            c, r = agent.farida_think_in({"turns": [{"r": "u", "t": "النهارده ايه"}]})
            self.assertEqual(r["by"], "nas"); self.assertRegex(r["text"], "النهارده (الاتنين|التلات|الأربع|الخميس|الجمعة|السبت|الحد)")
            self.assertEqual(agent.farida_think_in({"turns": [{"r": "u", "t": "النت فاصل ليه"}]})[1]["by"], "nas")
            c, r = agent.farida_think_in({"turns": [{"r": "u", "t": "ازيك"}, {"r": "m", "t": "تمام"}, {"r": "u", "t": "احكيلي عن الفضاء"}]})
            self.assertEqual((c, r["by"]), (200, "dynabook")); self.assertEqual(r["text"], "مرة واحد بلدياتنا…")
            self.assertTrue(any("10.0.0.9:11434/api/tags" in u for u in said))
            self.assertEqual(agent.farida_think_in({"turns": [{"r": "m", "t": "x"}]})[0], 400)
        def dead(req, timeout=0): raise OSError("no route")
        agent._flm.update(at=0.0)
        with mock.patch.object(agent, "HOSTS_FILE", hosts), mock.patch.object(agent.urllib.request, "urlopen", dead), mock.patch.object(agent, "diag", lambda *a, **k: None):
            c, r = agent.farida_think_in({"turns": [{"r": "u", "t": "احكيلي عن الفضاء"}]})
            self.assertEqual((c, r["by"]), (200, "none")); self.assertIn("النت فاصل", r["text"])
        self.assertTrue(agent._flm["rule"] >= 3 and agent._flm["ok"] == 1 and agent._flm["none"] == 1)

    def test_think_stories_riddles(self):
        """cycle 26: with no internet and no Dynabook: a story, a riddle, his answer right / wrong / «معرفش», another one"""
        ask = lambda *ts: agent.farida_think_in({"turns": [{"r": "u" if i % 2 == 0 else "m", "t": t} for i, t in enumerate(ts)]})[1]
        with mock.patch.object(agent, "_dyna_llm", return_value=(None, None)):
            self.assertIn("توتة توتة خلصت الحدوتة", ask("فريدة احكيلي حدوتة")["text"]); self.assertIn("توتة", ask("يا فريدة احكيلي")["text"])
            q = ask("فريدة قوليلي فزورة")["text"]; self.assertTrue(q.startswith("فزورة: "), q)
            rid = next(x for x in agent._FARIDA_RIDDLES if x[0] in q)
            self.assertTrue(ask("فزورة", q, "هي " + rid[1][0])["text"].startswith("برافو عليك! صح"))
            self.assertTrue(ask("فزورة", q, "معرفش")["text"].startswith("الإجابة: "))
            self.assertTrue(ask("فزورة", q, "عربية")["text"].startswith("لأ، قربت!"))
            a = ask("فزورة", q, "معرفش")["text"]; n = ask("فزورة", q, "معرفش", a, "اه يلا")["text"]
            self.assertTrue(n.startswith("فزورة: ") and rid[0] not in n, n)
            self.assertIn("الساعة", ask("فزورة", q, "الساعة كام")["text"])   # review: a question after a riddle is that question
            self.assertTrue(ask("فزورة", q, "معرفش", a, "آه")["text"].startswith("فزورة: "))   # review: «آه» with its hamza
            for no in ("لا مش عايز", "مش عايز", "لأ"): self.assertTrue(ask("فزورة", q, "معرفش", a, no)["text"].startswith("ماشي"), no)
            self.assertTrue(ask("فزورة", q, "لا مش عايز")["text"].startswith("ماشي"))

    def test_think_games_offline(self):
        """night 1: «حجرة ورقة مقص» / «أنا رافع كام صباع» with no internet: the house names the tablet's own game"""
        for said, tool in (("يلا نلعب حجرة ورقة مقص", "rps"), ("فريدة أنا رافع كام صباع", "count_fingers"), ("تعالي نلعب استغماية", "hide_seek"), ("فريدة اعملي وشوش", "make_faces")):
            code, r = agent.farida_think_in({"turns": [{"r": "u", "t": said}]})
            self.assertEqual((code, r.get("tool"), r.get("text")), (200, tool, ""), said)
        code, r = agent.farida_think_in({"turns": [{"r": "u", "t": "الساعة كام"}]})
        self.assertNotIn("tool", r)

    def test_think_more_rules(self):
        """night 1: the house answers more by itself, no internet and no Dynabook: greetings, thanks, how she is, who
        she is, good night, a sum (digits, Arabic digits or words), a clean joke; nothing else is caught"""
        R = lambda q: agent._farida_rule(q, "كابتن")
        self.assertIn("8", R("تلاتة زائد خمسة")); self.assertIn("56", R("٧ في ٨")); self.assertIn("4.5", R("9 ÷ 2"))
        self.assertIn("-2", R("سبعة ناقص تسعة")); self.assertIn("صفر", R("10 على 0"))
        self.assertIn("صباح النور", R("صباح الخير يا فريدة")); self.assertIn("وعليكم السلام", R("السلام عليكم"))
        self.assertIn("العفو", R("شكرا يا فريدة")); self.assertIn("كويسة", R("عاملة ايه")); self.assertIn("فريدة", R("انتي مين"))
        self.assertIn("من أهله", R("تصبحي على خير")); self.assertTrue(R("قوليلي نكتة").startswith("مرة"))
        for q in ("انا في البيت", "عندي 3 و 4 سنين", "شغلي فيلم", "احكيلي عن الفضاء", "عايز نكتب رسالة", "١٠ ناقص خمسه وعشرين"): self.assertIsNone(R(q), q)
        self.assertIn("يطلعوا 57.", R("0.57 في 100")); self.assertIn("يطلعوا 410.", R("4.1 في 100"))   # review: rounded, not cut
        self.assertEqual(agent._dots(".55/0.5/33/.41/-", 5, "/"), [0.55, 0.5, 33, 0.41, None])   # spl has decimals: split on «/» only
        agent._farida_hb_in("", "sp:30.100.5.0.1,spl:0.55/0.07/30/0.519/0.369,spd:0.71/0.62/0.55")   # cycle 37: the DTW shadow
        sp = self.ctl_op({"op": "farida_insights"})["farida_insights"]["spot"]
        self.assertEqual((sp["neg_top"], sp["pos_mid"], sp["dtw"]), (0.519, 0.369, {"pos_mid": 0.71, "neg_top": 0.62, "neg90": 0.55}))
        agent._farida_hb_in("", "lsn:ready.540.12.0.0.2400.7")   # 24.28: her Whisper, to the phone as it came
        self.assertEqual(self.ctl_op({"op": "farida_insights"})["farida_insights"]["lsn"], "ready.540.12.0.0.2400.7")
        for q in ("صباح الخير", "شكرا", "قوليلي نكتة"): self.assertNotRegex(R(q), r"(^|\s)سلام(\s|$|[.،!])")

    def test_moves_learned_nightly(self):
        """build 23: one new move a night from her own blocks; a bad step / an unknown look / a sound is left out; ≤ 8 s;
        a name she has is refused; served to the tablet; listed for his phone; not before 22:00, once a day"""
        mv = {"name": "Happy Hop", "title": "نطة الفرحة", "when": "happy", "steps": [
            {"e": "joy", "ms": 900, "b": True}, {"e": "police", "ms": 500}, {"e": "wink", "ms": 99999, "x": 3, "bl": True},
            {"e": "giggle", "ms": 3000, "k": True}, {"e": "love", "ms": 2500}]}
        night = time.struct_time((2026, 12, 21, 22, 30, 0, 0, 355, -1))
        with mock.patch.object(agent, "_gem_json", return_value=mv) as g, mock.patch.object(agent.time, "localtime", return_value=night):
            agent._moves.update(day="", at=0.0)
            m = agent.moves_learn()
            self.assertIsNone(agent.moves_learn())                                         # 20 min apart
            agent._moves["at"] -= 1300; self.assertIsNone(agent.moves_learn())           # the same name again: refused
            agent._moves["at"] -= 1300; agent.moves_learn()
            agent._moves["at"] -= 1300; self.assertIsNone(agent.moves_learn())           # 3 tries a night at most
        self.assertEqual(g.call_count, 3)
        self.assertEqual(m["name"], "happy_hop"); self.assertEqual([s["e"] for s in m["steps"]], ["joy", "wink", "giggle"])
        self.assertEqual(m["steps"][1], {"e": "wink", "ms": 2500, "x": 1.0, "bl": True})   # clamped
        self.assertLessEqual(sum(s["ms"] for s in m["steps"]), 8000)
        self.assertIsNone(agent._move_check(mv, {"happy_hop"}))                             # a name she has
        self.assertEqual(self.req("/farida/moves.json")[1]["moves"][0]["name"], "happy_hop")
        self.assertEqual(agent._mind_phone_view()["moves"][0]["t"], "نطة الفرحة")
        with mock.patch.object(agent, "_gem_json", return_value=mv) as g2:
            agent._moves["day"] = ""
            with mock.patch.object(agent.time, "localtime", return_value=time.struct_time((2026, 12, 22, 14, 0, 0, 1, 356, -1))):
                self.assertIsNone(agent.moves_learn())                                     # not in the day
        self.assertEqual(g2.call_count, 0)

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


    # -- build 23: her ears v2 (ears.py redeployed when it changes; mu-law; why / name; the name rule here) --
    def ears_srv(self, ping, post):
        """a stand-in farida-ears: GET /ping answers ping() (a dict, or None = a 500), POST /hear answers post(body) =
        (code, dict), or "drop" = the connection closed with no answer"""
        import http.server
        got = []
        class H(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a): pass
            def _send(self, code, o):
                b = json.dumps(o, ensure_ascii=False).encode(); self.send_response(code); self.send_header("Content-Length", str(len(b))); self.end_headers(); self.wfile.write(b)
            def do_GET(self):
                o = ping()
                self._send(200, o) if o is not None else self._send(500, {"error": "x"})
            def do_POST(self):
                body = json.loads(self.rfile.read(int(self.headers["Content-Length"]))); got.append(body)
                r = post(body)
                if r == "drop": self.close_connection = True; return
                self._send(*r)
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        self.addCleanup(srv.server_close); self.addCleanup(srv.shutdown)
        agent.EARS_PORT = srv.server_address[1]
        return got

    def test_ears_redeploys_a_changed_script(self):
        """Dec 20: the agent wrote a new ears.py but the old container kept answering, so it never ran: the container says
        which ears.py it runs (/ping ver) and one that runs another is made again, once per version; «ears restart» always"""
        saved = agent.EARS_DIR; agent.EARS_DIR = os.path.join(self.d, "ears"); self.addCleanup(setattr, agent, "EARS_DIR", saved)
        ping = {"model": "small", "n": 3}   # build 20's ears.py: no ver / v
        self.ears_srv(lambda: ping, lambda b: (200, {}))
        runs, free = [], [1400]
        def run(cmd, **kw):
            runs.append(cmd[-1]); return mock.Mock(stdout="9c1e5d" + "0" * 58, stderr="")   # (docker's answer: the new container's number)
        with mock.patch.object(agent.subprocess, "run", side_effect=run), mock.patch.object(agent, "_mem_free_mb", side_effect=lambda: free[0]):
            agent._ears["start"] = 0.0
            self.assertFalse(agent.ears_ensure())
            self.assertEqual(len(runs), 1); self.assertIn('[ "1" != 1 ]', runs[0])   # made again now (1400 MB: the old one gives its 1300 back)
            with open(os.path.join(agent.EARS_DIR, "ears.py"), "rb") as fh:
                self.assertEqual(agent.hashlib.sha256(fh.read()).hexdigest()[:12], agent.EARS_VER)   # what its /ping will say
            self.assertTrue(any("farida ears: started" in d and "older ears.py (v1, now " + agent.EARS_VER in d for d in self.diag))
            self.assertEqual((agent._ears["redo"], agent._ears["ok"]), (agent.EARS_VER, False))
            agent._ears["start"] = 0.0
            self.assertTrue(agent.ears_ensure())                                       # still the old one: not again (once per deploy)
            self.assertEqual(len(runs), 1); self.assertIn("still an older", agent._ears["err"])
            ping.update(v=2, ver=agent.EARS_VER, ctx=1500)
            self.assertTrue(agent.ears_ensure()); self.assertEqual(len(runs), 1)       # this ears.py: left alone
            v = agent._ears_view()
            self.assertEqual((v["up"], v["v"], v["ctx"], v["ver_ok"]), (True, 2, 1500, True))
            self.assertEqual(json.loads(agent.farida_cmd("ears restart"))["starts"], 2)
            self.assertEqual(len(runs), 2); self.assertIn('[ "1" != 1 ]', runs[1])   # «ears restart»: made again even while it answers
            free[0] = 800
            agent.farida_cmd("ears restart")
            self.assertEqual(len(runs), 2); self.assertIn("800 MB", agent._ears["err"])   # never with too little RAM free
            ping.update(ver="0123456789ab"); free[0] = 4000; agent._ears.update(start=time.time(), redo="")
            agent.ears_ensure()
            self.assertEqual(len(runs), 2)                                             # (a start at most every 20 min)
            agent._ears["start"] = 0.0; agent.ears_ensure()
            self.assertEqual(len(runs), 3); self.assertIn("older ears.py (0123456789ab", self.diag[-1])
        # two at once (her loop and «house farida ears …»): one docker run, the other returns at once
        with agent._ears_lock:
            with mock.patch.object(agent.subprocess, "run", side_effect=AssertionError("ran")):
                self.assertEqual(agent.ears_ensure(force=True), agent._ears["ok"])

    def test_hear_v2_answer(self):
        """build 23: mu-law in, the queue's wait in, and an answer that says why it holds no words"""
        import base64
        ul = base64.b64encode(bytes(range(256)) * 20).decode()
        ping = {"model": "small", "v": 1}
        ans = {"v": 2, "text": "يافردة تعالي", "raw": "يافردة تعالي", "why": "ok", "nsp": 0.1234, "alp": -0.5, "cr": 1.2, "db": -31,
               "len": 1.44, "ms": 800, "q": 12}
        got = self.ears_srv(lambda: ping, lambda b: (200, ans))
        self.assertEqual(self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw"}), (503, {"error": "ears not up (an older one: no mu-law yet)"}))
        self.assertEqual(got, [])                                                      # an older container never gets mu-law
        ping.update(v=2, ver=agent.EARS_VER)
        code, b = self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw", "hot": "فريدة", "wait": 4000, "v": 2, "strict": False})
        self.assertEqual(code, 200)
        self.assertRegex(b.pop("id"), r"^[0-9a-f]{12}$")                                # Dec 22: heard once: the second hearing's id
        self.assertEqual(b, {"v": 2, "text": "يافردة تعالي", "raw": "يافردة تعالي", "name": True, "why": "ok", "nsp": 0.12, "alp": -0.5,
                             "cr": 1.2, "db": -31, "len": 1.4, "ms": 800, "q": 12, "sure": False})
        g = next(x for x in got if x["hot"])   # (the same sound once more without the hot word comes behind it, only counted)
        self.assertEqual((g["fmt"], g["ulaw"], g["hot"]), ("ulaw", ul, "فريدة")); self.assertNotIn("pcm", g)
        self.assertTrue(0 < g["wait"] <= 4000)                                         # what she still waits when it gets there
        self.assertEqual(self.req("/farida/hear", {"ulaw": ul, "hot": "فريدة", "strict": False})[1]["text"], "يافردة تعالي فريدة")   # an older tablet: its own test finds her
        self.assertEqual(self.req("/farida/hear", {"ulaw": ul, "hot": "فريد", "strict": False})[1]["text"], "يافردة تعالي فريد")     # his male voice's name
        ans.update(text="الجو حلو النهارده", raw="الجو حلو النهارده")
        b = self.req("/farida/hear", {"ulaw": ul, "hot": "فريدة"})[1]
        self.assertEqual((b["text"], b["name"]), ("الجو حلو النهارده", False))
        ans.update(text="فريدة.", raw="فريدة.", alp=-1.3)                                 # a lone unsure «فريدة»: the hot word copied into chatter
        b = self.req("/farida/hear", {"ulaw": ul, "v": 2})[1]
        self.assertEqual((b["text"], b["raw"], b["name"], b["why"]), ("", "فريدة.", False, "unsure"))
        ans.update(alp=-0.6)
        self.assertEqual(self.req("/farida/hear", {"ulaw": ul, "v": 2})[1]["name"], True)
        ans.clear(); ans.update(v=2, text="", raw="", why="stale", stale=True, db=-40, len=2.0, ms=0, q=3100)
        b = self.req("/farida/hear", {"pcm": base64.b64encode(b"\x00\x01" * 800).decode(), "wait": 3000, "v": 2})[1]
        self.assertEqual((b["why"], b["stale"], b["name"], b["q"]), ("stale", True, False, 3100))
        ans.clear(); ans.update(why="loop", text="", raw="ها ها ها ها", nsp=0.05, alp=-0.2, cr=3.1, ms=900, q=0, db="loud", len=True)
        b = self.req("/farida/hear", {"pcm": base64.b64encode(b"\x00\x01" * 800).decode(), "v": 2})[1]
        self.assertEqual((b["why"], b["text"], b["cr"], b["db"], b["len"]), ("loop", "", 3.1, None, None))   # odd numbers: left out
        self.assertEqual(self.req("/farida/hear", {"ulaw": ul, "fmt": "alaw"}), (400, {"error": "unknown fmt"}))
        self.assertEqual(self.req("/farida/hear", {"fmt": "ulaw"}), (400, {"error": "no sound"}))
        v = agent._ears_view()
        self.assertEqual(v["why"], {"ok": 5, "unsure": 1, "stale": 1, "loop": 1})
        self.assertEqual((v["heard"], v["names"], v["v1_text"], v["fails"]), (8, 4, 2, 0))
        self.assertEqual((v["ms_median"], v["q_median"], v["db_median"]), (800, 12, -31))
        self.assertEqual(agent._ears["ms"], [800] * 6 + [900])                         # a stale one has no decode time
        self.assertFalse(any("فرد" in d or "الجو" in d for d in self.diag))             # words never in a log
        self.assertEqual(json.loads(agent.farida_cmd("ears"))["why"]["stale"], 1)

    def test_her_voice_chosen_from_the_house(self):
        """Dec 22 («اجرب دلوقتي بس»): `house farida voice fast | phone | -` = the first voice she talks with, written only then"""
        old, agent.FARIDA_VOICE = agent.FARIDA_VOICE, os.path.join(self.d, "voice.json")
        try:
            self.assertNotIn("talk", self.req("/farida/conf.json")[1])                  # nothing chosen: the tablet's own order
            self.assertFalse(os.path.exists(agent.FARIDA_VOICE))
            self.assertEqual(json.loads(agent.farida_cmd("voice phone"))["voice"], "phone")
            self.assertEqual(self.req("/farida/conf.json")[1]["talk"], {"models": ["gemini-2.5-flash-native-audio-preview-09-2025"]})
            self.assertEqual(json.loads(agent.farida_cmd("voice fast"))["first"], ["gemini-4-live"])
            self.assertEqual(self.req("/farida/conf.json")[1]["talk"], {"models": ["gemini-4-live"]})
            self.assertIn("takes fast", agent.farida_cmd("voice hers"))                   # another word changes nothing
            self.assertEqual(json.loads(agent.farida_cmd("voice"))["voice"], "fast")
            agent.farida_cmd("voice -"); self.assertNotIn("talk", self.req("/farida/conf.json")[1])
        finally: agent.FARIDA_VOICE = old

    def test_names_a_letter_off_are_masked_too(self):
        """Dec 22: the talks read for the review: a name the live transcript bent a letter still doesn't show"""
        f = agent._mask_forms("سامية")
        self.assertEqual(f[0], "سامية"); self.assertIn("سمية", f); self.assertIn("ساميية", f)
        self.assertEqual(agent._mask_forms("علي"), ["علي"])                              # a short one: only as it is
        self.assertNotIn("كان", agent._mask_forms("كيان"))                               # an everyday word stays a word

    def test_hear_strict_night_noise(self):
        """build 22.4: a night of a fan's hum that whisper writes as «فريدة» only with the hot word: no name, ever"""
        import base64
        ul = base64.b64encode(bytes(range(256)) * 20).decode()
        def post(b):   # the hot word makes the hum «فريدة»; without it, nothing (or a word that isn't her)
            if b.get("hot"): return (200, {"v": 2, "text": "فريدة", "raw": "فريدة", "why": "ok", "alp": -0.4, "ms": 700, "q": 0, "db": -33})
            return (200, {"v": 2, "text": "", "raw": "شكرا", "why": "unsure", "alp": -1.5, "ms": 650, "q": 0, "db": -33})
        got = self.ears_srv(lambda: {"model": "small", "v": 2, "ver": agent.EARS_VER}, post)
        for _ in range(30):   # a night: her request says strict, or (build ≤ 22.3) says nothing
            b = self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw", "hot": "فريدة", "v": 2, "strict": True})[1]
            self.assertEqual((b["name"], b["why"]), (False, "unsure")); self.assertNotIn("فريد", b["raw"])
            self.assertFalse(self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw", "hot": "فريدة", "v": 2})[1]["name"])
        self.assertEqual(agent._ears_view()["strict_no"], 60); self.assertEqual(agent._ears_view()["names"], 0)
        self.assertEqual(got[-1]["hot"], "")                                            # the second listen: no hot word
        # someone in front (strict false): the hot word's answer as before, one listen only
        n = len(got)
        self.assertTrue(self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw", "hot": "فريدة", "v": 2, "strict": False})[1]["name"])
        self.assertEqual(got[n]["hot"], "فريدة")
        # Dec 22: that one is heard again without the hot word behind her back, only counted (was she really called?)
        for _ in range(100):
            if agent._ears["soft"]["no"]: break
            time.sleep(0.02)
        v = json.loads(agent.farida_cmd("ears hits"))
        self.assertEqual((v["soft"], v["hits"][-1]["again"], v["hits"][-1]["strict"], v["hits"][-1]["bare"]), ({"yes": 0, "no": 1}, False, False, True))
        # Dec 22 («بتتكلم من غير ماحد ينادي اسمها»): and the tablet, which opened on it, is told: not her name
        b = self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw", "hot": "فريدة", "v": 2, "strict": False})[1]
        self.assertEqual((b["name"], b["sure"]), (True, False))
        t0 = time.time(); self.assertEqual(self.req("/farida/again?id=" + b["id"]), (200, {"v": 1, "name": False})); self.assertLess(time.time() - t0, 3)
        self.assertEqual(self.req("/farida/again?id=nope"), (200, {"v": 1, "name": None}))   # nobody knows: her own judgement
        self.assertEqual(self.req("/farida/again?id=" + b["id"], key="bad")[0], 403)
        # really called at night: heard again without the hot word, she wakes
        got2 = self.ears_srv(lambda: {"model": "small", "v": 2, "ver": agent.EARS_VER},
                             lambda b: (200, {"v": 2, "text": "يا فريدة", "raw": "يا فريدة", "why": "ok", "alp": -0.3, "ms": 700, "q": 0}))
        b = self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw", "hot": "فريدة", "v": 2, "strict": True})[1]
        self.assertEqual((b["name"], b["sure"], "id" in b), (True, True, False))          # already heard twice: nothing to wait for
        self.assertEqual([g["hot"] for g in got2], ["فريدة", ""])
        b = self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw", "hot": "فريدة", "v": 2, "strict": False})[1]
        self.assertEqual(self.req("/farida/again?id=" + b["id"]), (200, {"v": 1, "name": True}))
        # 22.5: an «unsure» name with him in front (strict false) is heard again too: chatter → no name, said → name
        got3 = self.ears_srv(lambda: {"model": "small", "v": 2, "ver": agent.EARS_VER}, post)   # the hum again
        b = self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw", "hot": "فريدة", "v": 2, "strict": False})[1]
        self.assertTrue(b["name"])                                                       # a sure «ok» with a face: one listen
        def unsure(b2):
            if b2.get("hot"): return (200, {"v": 2, "text": "", "raw": "فريدة الاجتماع", "why": "unsure", "alp": -1.4, "ms": 700, "q": 0})
            return (200, {"v": 2, "text": "", "raw": "الاجتماع بكرة", "why": "unsure", "alp": -1.5, "ms": 700, "q": 0})
        self.ears_srv(lambda: {"model": "small", "v": 2, "ver": agent.EARS_VER}, unsure)
        b = self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw", "hot": "فريدة", "v": 2, "strict": False})[1]
        self.assertEqual((b["name"], b["raw"]), (False, "الاجتماع بكرة"))
        self.ears_srv(lambda: {"model": "small", "v": 2, "ver": agent.EARS_VER},
                      lambda b2: (200, {"v": 2, "text": "", "raw": "يا فريدة تعالي", "why": "unsure", "alp": -1.3, "ms": 700, "q": 0}))
        b = self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw", "hot": "فريدة", "v": 2, "strict": False})[1]
        self.assertTrue(b["name"]); self.assertEqual(agent._ears_view()["unsure_yes"], 1)

    def test_a_clear_call_is_not_thrown_away(self):
        """build 94 (Dec 24, 14:59 «مش عايزه تصحي لما بنادي»): a loud, sure, lone «فريدة» that the second hearing doesn't write is kept: the tablet decides, with Google's words or without them"""
        import base64
        ul = base64.b64encode(bytes(range(256)) * 20).decode(); call = {"alp": -0.37, "nsp": 0.02, "text": "فريدة", "second": "بريد"}
        def post(b):
            if b.get("hot"): return (200, {"v": 2, "text": call["text"], "raw": call["text"], "why": "ok", "alp": call["alp"], "nsp": call["nsp"], "ms": 400, "q": 0, "db": -18})
            return (200, {"v": 2, "text": call["second"], "raw": call["second"], "why": "ok", "alp": -0.9, "nsp": 0.1, "ms": 400, "q": 0, "db": -18})
        got = self.ears_srv(lambda: {"model": "small", "v": 2, "ver": agent.EARS_VER}, post)
        def hear(strict, **kw):
            call.update({"alp": -0.37, "nsp": 0.02, "text": "فريدة", "second": "بريد"}); call.update(kw); del got[:]
            return self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw", "hot": "فريدة", "v": 2, "strict": strict})[1]
        # nobody seen for ten minutes (strict): heard twice at once, not confirmed, and still told, as clear and as not sure; and the second hearing's no is there without a third one
        b = hear(True); self.assertEqual((b["name"], b["sure"], b.get("clear"), [g["hot"] for g in got]), (True, False, True, ["فريدة", ""]))
        self.assertEqual(self.req("/farida/again?id=" + b["id"]), (200, {"v": 1, "name": False})); self.assertEqual(len(got), 2)
        self.assertEqual((agent._ears.get("clear_kept"), agent._ears_view()["strict_no"]), (1, 0))
        b = hear(True, second="يا فريدة"); self.assertEqual((b["name"], b["sure"], "id" in b), (True, True, False))        # confirmed: as ever
        # somebody in front: told clear, the second hearing runs behind it
        b = hear(False); self.assertEqual((b["name"], b["sure"], b.get("clear")), (True, False, True)); self.assertEqual(self.req("/farida/again?id=" + b["id"]), (200, {"v": 1, "name": False}))
        # a fan's hum and far chatter that copy the hot word (what every refused hit of that hour looked like), words around it, no hot word: nothing of it
        for kw in ({"alp": -0.95, "nsp": 0.55}, {"alp": -0.4, "nsp": 0.3}, {"alp": -0.61, "nsp": 0.0}, {"text": "فريدة الاجتماع بكرة"}):
            b = hear(True, **kw); self.assertEqual((b["name"], "clear" in b), (False, False), kw); b = hear(False, **kw); self.assertEqual((b["name"], "clear" in b), (True, False), kw)
        self.assertEqual(agent._ears.get("clear_kept"), 1); h = json.loads(agent.farida_cmd("ears hits"))["hits"]; self.assertEqual([x.get("clear") for x in h[:3]], [True, True, True]); self.assertFalse(h[-1].get("clear"))
        self.assertTrue(agent._ears_clear("يا فريدة", -0.35, 0.22)); self.assertFalse(agent._ears_clear("فريدة", None, 0.1)); self.assertFalse(agent._ears_clear("فريدة", -0.3, None))   # (15:31:08 the same day)
        self.assertFalse(any("فرد" in d or "بريد" in d or "الاجتماع" in d for d in self.diag))

    def test_her_names_own_likelihood_decides(self):
        """Dec 28 («بنادي عليها كتير و مش بتسمع»): the ears say how likely her NAME is; over the line she is called at once, with no second hearing to refuse it"""
        import base64
        ul = base64.b64encode(bytes(range(256)) * 20).decode(); now = {}
        def post(b):
            if not b.get("hot"): return (200, {"v": 2, "text": "بريد", "raw": "بريد", "why": "ok", "alp": -0.9, "nsp": 0.1, "ms": 400, "q": 0, "db": -18})
            return (200, dict({"v": 2, "text": "فريدة", "raw": "فريدة", "why": "ok", "alp": -0.8, "nsp": 0.1, "ms": 400, "q": 0, "db": -18}, **now))
        got = self.ears_srv(lambda: {"model": "small", "v": 2, "ver": agent.EARS_VER}, post)
        def hear(strict=False, **kw):
            now.clear(); now.update(kw); del got[:]; return self.req("/farida/hear", {"ulaw": ul, "fmt": "ulaw", "hot": "فريدة", "v": 2, "strict": strict})[1]
        for kw in ({"nm": -10.5}, {"nm": -9.5, "strict": True}, {"nm": -10.8, "why": "unsure", "text": ""}):
            b = hear(**kw); self.assertEqual((b["name"], b["sure"], b["text"], b["why"], "id" in b, len(got)), (True, True, "فريدة", "ok", False, 1), kw)
        b = hear(nm=-9.7, text="بريد الساعة كام", raw="بريد الساعة كام"); self.assertEqual((b["name"], b["sure"], b["text"]), (True, True, "فريدة الساعة كام"))   # the decode misheard it
        b = hear(nm=-6, text="", raw="يا بريد", why="unsure"); self.assertEqual((b["name"], b["text"]), (True, "فريدة"))
        b = hear(nm=-10.4, text="بريد", raw="بريد"); self.assertEqual((b["name"], b["text"]), (False, "بريد"))
        b = hear(nm=-9.4, strict=True, text="بريد", raw="بريد"); self.assertFalse(b["name"])
        b = hear(nm=-15); self.assertEqual((b["name"], b["raw"], len(got)), (False, "", 1))                     # the hot word copied: said so at once
        b = hear(nm=-18, text="الساعة كام يا فريدة", raw="الساعة كام يا فريدة"); self.assertEqual((b["name"], b["sure"], b["text"]), (True, False, "الساعة كام يا فريدة"))   # her name at the end: as before
        b = hear(nm=-8, text="الساعة كام", raw="الساعة كام"); self.assertEqual((b["name"], b["text"]), (True, "فريدة الساعة كام"))   # dropped by the decode
        b = hear(nm=-8, text="", raw="ها ها ها ها", why="loop"); self.assertEqual((b["name"], b["text"]), (True, "فريدة"))   # its rubbish is no question of his
        b = hear(nm=-11.6); self.assertEqual((b["name"], b["sure"], b.get("maybe")), (True, False, True)); b = hear(nm=-13); self.assertEqual((b["name"], b["sure"], "maybe" in b), (True, False, False))   # between: as before
        b = hear(nm=-10.5, strict=True); self.assertFalse(b["name"])                                            # nobody seen for long: a hum gets a higher line
        b = hear(nm="x"); self.assertEqual((b["name"], b["sure"]), (True, False))                               # an older container says nothing of it
        self.assertEqual(agent._ears_view()["nm"], [7, 4, 1])

    def test_ears_py_name_score(self):
        """the forced alignment on the burst's own encoder output, and nothing of it when it can't be told"""
        ns, M, calls = self.ears_py(); import sys, types
        class R:
            def __init__(self, p): self.text_token_probs = p
        asked = []
        class Tk:
            sot_sequence = [1]
            def __init__(self, *a, **k): pass
            def encode(self, w): return [len(w)]
        class Inner:
            def align(self, enc, sot, toks, n): asked.append((enc, toks, n)); return [R([0.5, 0.5] if toks == [[len(" يا فريدة")]] else [1e-6])]
        M = ns["M"]; M.model, M.hf_tokenizer = Inner(), None; M.encode = lambda f: "E%s" % f
        mod, tm = types.ModuleType("faster_whisper"), types.ModuleType("faster_whisper.tokenizer"); tm.Tokenizer = Tk
        old = {k: sys.modules.get(k) for k in ("faster_whisper", "faster_whisper.tokenizer")}; sys.modules.update({"faster_whisper": mod, "faster_whisper.tokenizer": tm})
        try:
            ns["name_patch"](); self.assertIsNone(ns["name_score"]("فريدة", 100)); M.encode(1)
            self.assertEqual(ns["name_score"]("فريدة", 100), -1.39); self.assertEqual((len(asked), asked[0][0], asked[0][2]), (2, "E1", 100))
            self.assertIsNone(ns["name_score"]("فريد", 100)); M.encode(2); self.assertIsNone(ns["name_score"]("فريدة", 100))   # another name; a burst of two windows
        finally:
            for k, v in old.items():
                if v is None: sys.modules.pop(k, None)
                else: sys.modules[k] = v

    def test_hear_passes_its_errors_and_retries_a_drop(self):
        import base64
        pcm = base64.b64encode(b"\x01\x00" * 4000).decode()
        st = {"n": 0, "up": True}
        def post(b):
            st["n"] += 1
            if st["n"] == 1: return "drop"                                            # the container dropped it, no answer
            if st["n"] == 3: return (400, {"error": "not base64"})
            if st["n"] == 4: return (500, {"error": "boom"})
            return (200, {"v": 2, "text": "فريدة", "raw": "فريدة", "why": "ok", "alp": -0.3, "ms": 700, "q": 0})
        got = self.ears_srv(lambda: {"model": "small", "v": 2, "ver": agent.EARS_VER} if st["up"] else None, post)
        code, b = self.req("/farida/hear", {"pcm": pcm, "v": 2})
        self.assertEqual((code, b["name"], len(got), agent._ears["retry"]), (200, True, 2, 1))   # once more: answered
        self.assertEqual(self.req("/farida/hear", {"pcm": "@@@@", "v": 2}), (400, {"error": "not base64"}))   # her request: said as it is
        code, b = self.req("/farida/hear", {"pcm": pcm, "v": 2})
        self.assertEqual((code, b["error"]), (503, "ears: HTTP Error 500"))
        self.assertEqual((agent._ears["fail"], agent._ears["ok"]), (1, False))
        st.update(n=0, up=False); agent._ears["ok"] = True
        with mock.patch.object(agent, "ears_ensure") as ee:
            code, b = self.req("/farida/hear", {"pcm": pcm, "v": 2})
            for _ in range(50):
                if ee.called: break
                time.sleep(0.02)
        self.assertEqual(code, 503); self.assertEqual(len(got), 5)                     # it doesn't answer again: no second try,
        self.assertTrue(ee.called)                                                      # its container is looked at (in the background)
        self.assertEqual(agent._ears_view()["retries"], 2)

    def test_name_rule(self):
        """her name, decided on the NAS: the tablet's own test, plus «يا» + a quick فردة / فاردة; never a bare فرد"""
        for t in ("فريدة", "فريده", "فاريدة", "يا فريد", "فَرِيدَة", "فريـــدة تعالي", "يافردة", "يا فردة", "يا فاردة", "يا فريده!",
                  "Farida", "hey FAREEDA", "صباح الخير يافريدة", "يا فرده"):
            self.assertTrue(agent._ears_name(t), t)
        for t in ("فرد", "أفراد العيلة", "فردة الشبشب", "فايدة", "يا فايدة", "الفريق كسب", "الجريدة", "يا فردوس", "قضايا فردية",
                  "فرديه", "يا فريق", "", None, "farid0"):
            self.assertFalse(agent._ears_name(t), t)
        self.assertFalse(agent._ears_v1_hit("يافردة")); self.assertTrue(agent._ears_v1_hit("فاريده"))   # what an older tablet misses
        for t, bare in (("فريدة", True), ("يا فريدة!", True), ("فريد.", True), ("فريدة تعالي", False), ("يافردة", False), ("", False)):
            self.assertEqual(agent._ears_bare(t), bare, t)

    # -- build 98: whose voice is it (farida_voice.py has the numbers' own tests) --
    def voices_up(self, model=True):
        """her ears are up, their container answers /voice for made-up people: the sound is only the person's letter, and how sure a voice it is"""
        import base64, random
        FV = agent.farida_voice; r = random.Random(4); ball = lambda: FV.unit([r.gauss(0, 1) for _ in range(FV.N)]); who = {}; ax = FV.unit(list(FV.KID) + [0.0] * (FV.N - len(FV.KID)))
        def person(p):   # ("K…" a child's voice, "O…" a grown-up's, any other: nobody asks)
            c = ball(); w = {"K": .5, "O": -.25}.get(p[0]); return c if w is None else FV.unit([a + (w - FV.dot(c, ax)) * b for a, b in zip(c, ax)])
        os.makedirs(agent.EARS_DIR, exist_ok=True); agent._vox["try"] = 0.0
        if model:
            with open(os.path.join(agent.EARS_DIR, "voiceprint.onnx"), "wb") as f: f.truncate(agent.VOICE_SIZE)
        def post(b):
            p = base64.b64decode(b.get("pcm") or b.get("ulaw")).decode()
            if p == "bad": return 400, {"error": "x"}
            if p == "none": return 503, {"error": "no voice model"}
            if p == "drop": return "drop"
            if p == "short": return 200, {"vec": "", "sec": .3, "ms": 9}
            c = who[p] = who.get(p) or person(p); z = ball()
            return 200, {"vec": FV.pack(FV.unit([a + .85 * b for a, b in zip(c, z)])), "sec": 3.0, "hz": 288, "ms": 140}
        got = self.ears_srv(lambda: {"model": "small", "v": 2}, post); agent._ears["ok"] = True
        return got, lambda p, turn="", talk="t", **k: self.req("/farida/voice", {"pcm": base64.b64encode(p.encode()).decode(), "talk": talk, "turn": turn, **k})

    def family(self, *l):
        agent._farida_people_save([{"id": i, "name": n, "role": "family", "emb": [], "notes": [], **({"unk": 1} if i[0] == "u" else {})} for i, n in l])

    def test_his_voice_from_his_phone_s_calls(self):
        """he said, Dec 25: «اتدرب على صوتي كتير لما بكلم فريدة». A turn of a call → numbers → thrown away; the home Wi-Fi only; counts only"""
        import base64
        self.voices_up(); FV = agent.farida_voice; kept = []; p = mock.patch.object(agent.ntfy, "keep", lambda *a: kept.append(a)); p.start(); self.addCleanup(p.stop)
        def turn(talk, i, via="lan", door="in", snd=None, **k):
            s = snd if snd is not None else "A" * 9000
            agent.devices({"id": f"c-{talk}{i}", "kind": "devices", "command": json.dumps({"op": "farida_voice_phone", "ulaw": s, "talk": talk, "turn": str(i)}), "_lan": True, "_door": door, "_via": via, **k}); return kept[-1][1]
        import random; r = random.Random(3); me = FV.unit([r.gauss(0, 1) for _ in range(FV.N)]); ax = FV.unit(list(FV.KID) + [0.0] * (FV.N - len(FV.KID))); me = FV.unit([a - (.25 + FV.dot(me, ax)) * b for a, b in zip(me, ax)])
        def vec(): z = FV.unit([r.gauss(0, 1) for _ in range(FV.N)]); return FV.pack(FV.unit([a + .8 * b for a, b in zip(me, z)]))
        real = agent.urllib.request.urlopen; seen = []
        def fake(q, timeout=0):
            if "/voice" not in getattr(q, "full_url", ""): return real(q, timeout=timeout)
            seen.append(json.loads(q.data)); return io.BytesIO(json.dumps({"vec": vec(), "sec": 3.0, "hz": 120, "ms": 9}).encode())
        with mock.patch.object(agent.urllib.request, "urlopen", fake), mock.patch.object(agent, "_voice_ready", return_value=True):
            self.family(("p1", "Zed")); self.assertEqual(turn("c1", 0)["got"], "no owner")
            agent._farida_people_save([{"id": "p1", "name": "Zed", "role": "owner", "emb": [], "notes": []}])
            for bad in (dict(via="ts"), dict(door="out"), dict(_farida=True), dict(_lan=False), dict(via="")): b = turn("c1", 0, **bad); self.assertEqual((b["ok"], b["got"]), (False, "home only"))
            self.assertEqual(turn("c1", 0, snd="A")["got"], "no sound"); self.assertEqual(seen, [])
            l = [turn(t, i)["got"] for t in ("c1", "c2") for i in range(4)]; self.assertEqual(l[:4], ["wait"] * 4); self.assertIn("known", l); self.assertEqual(set(seen[0]), {"ulaw", "fmt"})
            with mock.patch.object(agent.farida_meet, "holds", return_value=True): self.assertEqual(turn("c3", 0)["got"], "not now")
        self.assertEqual(os.stat(agent.VOICE_FILE).st_mode & 0o777, 0o600)
        v = json.loads(agent.farida_cmd("voices")); self.assertEqual(v["known"], 1); self.assertGreaterEqual(v["phone"], 4); self.assertEqual(v["from_phone"]["known"], 1)
        for d in self.diag + [json.dumps(v)] + [json.dumps(p[1], ensure_ascii=False) for p in kept + self.pub]:
            for x in ("p1", "Zed", "AAAA"): self.assertNotIn(x, d)
        self.assertEqual(len([d for d in self.diag if "gave her a print" in d]), 1); self.assertEqual(self.pub, [])   # nothing of it goes out of the house

    def test_whose_voice_is_it(self):
        """he said, Dec 24: she knows by the voice who talks to her. The eyes give a voice its owner, three turns of two talks that sound alike make it known; counts only in the logs"""
        self.assertEqual(self.req("/farida/voice", {"pcm": "AAAA"}, key=OTHER)[0], 403)
        with mock.patch.object(agent, "_via_of", return_value="ts"): self.assertEqual(self.req("/farida/voice", {"pcm": "AAAA"})[1]["error"], "home Wi-Fi only")
        got, say = self.voices_up(); self.family(("p1", "Zed"), ("p2", "Quo"), ("u3", "someone")); eyes = lambda who, turn, talk="t": self.req("/farida/voice", {"talk": talk, "turn": turn, "eyes": who})[1]["got"]
        self.assertEqual(self.req("/farida/voice", {})[0], 400); self.assertEqual(self.req("/farida/voice", {"fmt": "alaw", "alaw": "AAAA"})[0], 400)
        c, b = say("a", "1"); self.assertEqual((c, b["l"], b["g"], b["k"], b["sec"], b["ms"], b["o"], b["v"], b["hz"]), (200, [], 1.0, 0, 3.0, 140, [], {}, 288))   # nobody is known yet: nobody is named
        later = [0]; agent._voices.clock = lambda: time.time() + later[0]; l = [eyes("p1", "1")]; T = "t"
        for v, i in ("a2", "b4", "b5", "++", "a3", "b6"):
            if v == "+": later[0] += 310; T = "tt"
            else: say(v, i, T); l.append(eyes("p1" if v == "a" else "p2", i, T))
        self.assertEqual(l, ["wait", "wait", "wait", "wait", "known", "known"]); self.assertEqual(eyes("p1", "3", "tt"), "")   # (a turn counts once)
        b = say("a", "7")[1]; self.assertEqual((b["j"][0][0], b["k"], b["n"]), ("p1", 2, 3)); self.assertGreater(b["z"], agent.farida_voice.SAME); self.assertGreater(b["j"][0][1], .9); self.assertEqual(say("b", "8", "t2")[1]["l"][0][0], "p2")
        self.assertGreater(say("x", "1", "t3")[1]["g"], .5)   # a visitor is nobody she knows
        b = say("b", "9", "t4", near=["p1", "nobody"], strange=True)[1]; self.assertEqual(b["l"][0][0], "p2"); self.assertEqual(b["v"], {"p1": 3, "p2": 3})   # his sister stands in front, he talks: the face is a weight only
        x, y = (dict(say("b", str(i), "t4" + str(i), near=near)[1][k]).get("p2", 0) for i, near, k in ((1, ["p1"], "j"), (1, ["p1"], "o"))); self.assertGreaterEqual(y, x)   # … and «o» is the voice alone
        for i in "abc": say("c", i, "t5"); self.assertEqual([eyes("u3", i, "t5"), eyes("p9", i, "t5"), eyes("p9", "zz", "t5")], ["", "", ""])   # a face with no name, one that isn't in the app: never
        b = say("short", "1", "t6")[1]; self.assertEqual((b["l"], b["g"], b["sec"], b["k"], b["v"], b["hz"]), ([], 1, .3, 2, {"p1": 3, "p2": 3}, 0))
        self.assertEqual([say(p)[0] for p in ("bad", "none", "drop")], [400, 503, 503])
        self.assertTrue(all(set(x) == {"pcm", "fmt"} for x in got), "the container is told nothing but the sound")
        self.assertEqual(os.stat(agent.VOICE_FILE).st_mode & 0o777, 0o600)
        v = json.loads(agent.farida_cmd("voices")); self.assertEqual((v["up"], v["known"], v["sentences"], v["fails"], v["got"]["known"]), (True, 2, [3, 3], 3, 2))
        for d in self.diag + [json.dumps(v)]:
            for x in ("p1", "p2", "Zed", "Quo"): self.assertNotIn(x, d)
        self.assertEqual(len([d for d in self.diag if "one more voice" in d]), 2)
        self.assertFalse(json.loads(agent.farida_cmd("voices off"))["up"]); self.assertEqual((say("a")[0], self.req("/farida/voice", {"talk": "t", "turn": "7", "eyes": "p1"})[0]), (503, 503))
        with mock.patch.object(agent, "_voice_files"): self.assertTrue(json.loads(agent.farida_cmd("voices on"))["up"])
        agent._voices = agent.farida_voice.Voices(agent.VOICE_FILE); agent._vox["loaded"] = False; self.assertEqual(say("a", "1", "t7")[1]["j"][0][0], "p1")   # (a restart)
        self.family(("p2", "Quo")); self.assertEqual(agent.farida_voices_sync(), 0); self.assertEqual(sorted(agent._voices.known()), ["p1", "p2"], "Dec 25: a list that came short takes no voice away (a week: farida_voice.GONE)")
        self.assertGreater(agent._voices.p["p1"]["g"], 0); self.family(("p1", "Zed"), ("p2", "Quo")); agent.farida_voices_sync(); self.assertEqual(agent._voices.p["p1"]["g"], 0)   # … and he is back: nothing runs against him
        self.assertEqual(agent._voices.house, {"p1", "p2"}); agent._farida_people_save(agent._farida_people() + [{"id": "g1", "name": "Vis", "role": "guest", "emb": [], "notes": []}]); agent.farida_voices_sync()
        self.assertEqual(agent._voices.house, {"p1", "p2"}, "who of the house may talk to her: the named people that are no guests, looked at again at every look")
        old = dict(agent._voices.p["p1"]); agent._farida_forget("p1"); self.assertEqual(agent._voices.known(), ["p2"], "he deleted a person in the app: his voice goes AT ONCE (the advisor, Dec 25: it went at the next look, five minutes later)")
        self.assertEqual(sorted(jload(agent.VOICE_FILE)["p"]), ["p2"], "and off the disk"); self.assertEqual((agent.farida_voices_sync(), agent.farida_voices_sync()), (0, 0))
        agent._voices.p["p1"] = old; agent._vox["loaded"] = False; self.assertEqual(agent.farida_voices_sync(), 0, "(a book that wasn't read yet is left alone)"); agent._vox["loaded"] = True
        self.assertEqual(agent.farida_voices_sync(), 1, "whoever is on his deleted list goes at the next look all the same (the book wasn't read when he deleted)"); self.assertEqual(agent._voices.known(), ["p2"])
        with open(agent.VOICE_FILE + ".bad", "w") as f: f.write("{}")
        agent._farida_people_save([]); self.assertEqual(agent.farida_voices_sync(), 0); self.assertEqual(agent._voices.known(), ["p2"]); self.assertTrue(os.path.exists(agent.VOICE_FILE + ".bad"))   # (an empty list is no list)
        os.utime(agent.VOICE_FILE + ".bad", (1e9, 1e9)); agent.farida_voices_sync(); self.assertFalse(os.path.exists(agent.VOICE_FILE + ".bad"), "a file put aside goes after a week")
        for x in (".bad", ".tmp"):
            with open(agent.VOICE_FILE + x, "w") as f: f.write("{}")
        agent._farida_forget("p2"); self.assertEqual(agent._voices.known(), [], "whom he deleted goes all the same, the last one too")
        self.assertEqual([x for x in (".bad", ".tmp") if os.path.exists(agent.VOICE_FILE + x)], [], "and what a file put aside or half written may hold of him, at once"); self.assertEqual(jload(agent.VOICE_FILE)["p"], {})
        # a disk that doesn't answer is no empty book: not «loaded», tried again in a minute, and nothing is written meanwhile
        agent._voices = agent.farida_voice.Voices(agent.VOICE_FILE); agent._vox["loaded"] = False
        with mock.patch.object(agent.farida_voice.Voices, "_read", side_effect=PermissionError("x")): agent._voice_load()
        self.assertEqual((agent._vox["loaded"], agent._voices.unread, agent._vox["err"]), (False, True, "the file: PermissionError")); agent._voice_load(); self.assertFalse(agent._vox["loaded"], "(not again within the minute)")
        agent._vox["again"] = 0; agent._voice_load(); self.assertEqual((agent._vox["loaded"], agent._voices.unread), (True, False))
        self.assertEqual(json.loads(agent.farida_cmd("voices forget"))["known"], 0); self.assertEqual(jload(agent.VOICE_FILE)["p"], {})

    def test_her_eyes_teach_while_her_ears_are_away_and_a_stop_loses_nothing(self):
        """Dec 25, his «حتى لما بتقولي حفظت الصوت بترجع تنساه»: while her ears were being made again (three times that evening) every turn her eyes named was refused; and the turns that waited for their
        owner were written every half hour at the most, so every update of the house threw them away"""
        got, say = self.voices_up(); self.family(("p1", "Zed"), ("p2", "Quo")); eyes = lambda turn, talk="t", who="p1": self.req("/farida/voice", {"talk": talk, "turn": turn, "eyes": who})
        self.assertEqual(say("a", "1")[0], 200); agent.farida_voices_sync(); self.assertEqual(agent._voices.house, {"p1", "p2"}, "who of the house may talk to her: told to the book with every look at the people")
        self.assertEqual(eyes("1")[1]["got"], "wait"); say("a", "2"); agent._ears["ok"] = False; agent._vox["ping"] = time.time()
        self.assertEqual(say("a", "5")[0], 503); c, b = eyes("2"); self.assertEqual((c, b["got"]), (200, "wait"), "that turn's numbers are at home already: her eyes need no ears")
        self.assertEqual(len(jload(agent.VOICE_FILE)["p"]["p1"]["c"]), 1, "what only waits is written every half hour at the most (his NVMe rule) …"); self.assertTrue(agent._voices_flush()); self.assertFalse(agent._voices_flush())
        self.assertEqual(len(jload(agent.VOICE_FILE)["p"]["p1"]["c"]), 2, "… and once when the program stops"); self.assertEqual(os.stat(agent.VOICE_FILE).st_mode & 0o777, 0o600)
        agent._voices = agent.farida_voice.Voices(agent.VOICE_FILE); agent._vox["loaded"] = False; agent._ears["ok"] = True; agent._voices.clock = lambda: time.time() + 310   # the next program, another talk
        say("a", "3", "t2"); self.assertEqual(eyes("3", "t2")[1]["got"], "known", "the turns that waited over the stop count: three of two talks")
        real, seen = agent.urllib.request.urlopen, []
        def spy(r, *a, **k): seen.append((str(getattr(r, "full_url", r)), k.get("timeout"))); return real(r, *a, **k)
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=spy): say("a", "9", "t3")
        self.assertEqual([t for u, t in seen if u.endswith("/voice") and "/farida/" not in u], [3], "her page gives up after 4 s: her ears get 3, an answer later than that is no answer")
        os.remove(os.path.join(agent.EARS_DIR, "voiceprint.onnx")); self.assertEqual(eyes("3", "t2")[0], 503)   # (a house with no voices at all: as before)

    def test_the_voices_lab_is_numbers_only(self):
        """Dec 25 (the voices' night): what the turns she heard were, in numbers, so the limits rest on his own house: never an id, a name or a word; written only when the program stops; gone with «forget»"""
        got, say = self.voices_up(); self.family(("p1", "Zed"), ("p2", "Quo")); eyes = lambda who, turn, talk="t", **k: self.req("/farida/voice", {"talk": talk, "turn": turn, "eyes": who, **k})[1]["got"]
        later = [0]; agent._voices.clock = lambda: time.time() + later[0]
        for n, (v, i) in enumerate(("a1", "a2", "b3", "b4", "++", "a5", "b6", "a7", "b8")):
            if v == "+": later[0] += 310; continue
            T = "t" if n < 4 else "tt"; say(v, i, T, near=["p1"] if v == "a" else ["p2", "p1"]); eyes("p1" if v == "a" else "p2", i, T)
        say("a", "9", "tt", near=["p1"]); say("a", "9", "tt", near=["p1"]); say("x", "1", "t9", strange=True)   # (a longer piece of the same turn is one turn)
        a64 = base64.b64encode(b"a").decode(); agent._vox["asked"] = 0; t0 = time.time() - 9
        agent._lab_name("pcm", a64, {"again": None}, t0); agent._lab_name("pcm", base64.b64encode(b"short").decode())   # her name, called by the first one (a sound too short for a voice is no call)
        agent._lab_name("pcm", a64, {"again": False}); self.assertEqual([round(x["t"] - t0) for x in agent.farida_lab._L["names"]], [0], "a name the second hearing refused is no call; a call has its own time, not the later look's")
        with mock.patch.object(agent.threading, "Timer") as later_:
            agent._vox["asked"] = time.time(); n = len(got); agent._lab_name("pcm", a64, {"again": True}, t0); self.assertEqual((len(got), later_.call_count), (n, 1), "a turn is being told right now: her answer first, the call's numbers later")
            self.assertEqual(later_.call_args[1]["args"][4], 1); agent._lab_name("pcm", a64, {"again": True}, t0, 3); self.assertEqual((len(got), later_.call_count), (n + 1, 1), "… three times at the most")
        agent.farida_lab._L["names"].pop(); agent._vox["asked"] = 0
        raw = agent.farida_cmd("voices lab"); v = json.loads(raw)
        self.assertEqual((v["up"], v["turns"], v["names"], v["talks"], v["eyes"], v["strange"]), (True, 10, 1, 3, 8, 1)); self.assertEqual(v["near"], {"0": 1, "1": 5, "2": 4})
        self.assertEqual([p["#"] for p in v["people"]], ["#1", "#2"]); self.assertEqual([(p["turns"], p["eyes"]) for p in v["people"]], [(5, 4), (4, 4)]); self.assertTrue(all(p["print"] >= 2 for p in v["people"]))
        self.assertGreater(v["like"]["same"][1], v["like"]["other"][1] + .2, "one's own turns are more alike than two people's")
        self.assertEqual(sorted(g["n"] for g in v["groups"]), [1, 4, 5], "alike turns fall together with no label at all"); self.assertEqual({k for g in v["groups"] for k in g["who"]}, {"#1", "#2", "?"})
        self.assertEqual(v["calls"]["n"], 1); self.assertGreater(v["people"][0]["own"][1], .4)
        for x in ("p1", "p2", "Zed", "Quo", '"tt"', '"t9"'): self.assertNotIn(x, raw)
        for d in self.diag:
            for x in ("p1", "p2", "Zed", "Quo"): self.assertNotIn(x, d)
        self.assertFalse(os.path.exists(agent.LAB_FILE), "nothing is written while the program runs")
        self.assertTrue(agent._lab_save()); self.assertEqual(os.stat(agent.LAB_FILE).st_mode & 0o777, 0o600); self.assertFalse(agent._lab_save(), "nothing new: no write")
        agent.farida_lab.clear(); self.assertEqual(agent.farida_lab.load(agent.LAB_FILE), 11); self.assertEqual(json.loads(agent.farida_cmd("voices lab"))["groups"], v["groups"], "the next program goes on from it")
        agent._farida_forget("p1"); agent.farida_voices_sync(); w = json.loads(agent.farida_cmd("voices lab")); self.assertEqual([p["#"] for p in w["people"]], ["#1"], "a person he deleted is nobody here either")
        self.assertTrue(os.path.exists(agent.LAB_FILE)); agent._vox.pop("lab", None); agent.farida_lab.clear()
        with mock.patch("atexit.register") as reg:
            agent._lab_start(); agent._lab_start(); self.assertEqual([c[0][0] for c in reg.call_args_list], [agent._lab_save, agent._voices_flush], "the program reads it once …"); self.assertFalse(os.path.exists(agent.LAB_FILE), "… and removes it: on the disk only while no program runs")
        self.assertGreater(json.loads(agent.farida_cmd("voices lab"))["turns"], 0); self.assertTrue(agent._lab_save()); self.assertTrue(os.path.exists(agent.LAB_FILE))
        for x in ("", ".bad", ".tmp"):
            with open(agent.VOICE_FILE + x, "w") as f: f.write("{}")
        with mock.patch.object(agent._voices, "save", side_effect=OSError("disk")): agent.farida_cmd("voices forget")
        self.assertEqual([x for x in ("", ".bad", ".tmp") if os.path.exists(agent.VOICE_FILE + x)], [], "forget: not a print stays on the disk, even when the empty book couldn't be written (the advisor, Dec 25)")
        self.assertEqual(json.loads(agent.farida_cmd("voices lab"))["turns"], 0); self.assertFalse(os.path.exists(agent.LAB_FILE), "forget: out of the memory and off the disk, even when the prints' own file couldn't be written")
        self.assertEqual(json.loads(agent.farida_cmd("voices forget"))["known"], 0); self.assertFalse(agent._lab_save(), "nothing left to write")
        say("a", "1", "t"); boom = mock.patch.object(agent.farida_lab, "heard", side_effect=RuntimeError("x")); boom.start(); r = say("a", "2", "t"); boom.stop()
        self.assertEqual((r[0], "l" in r[1], agent._vox["err"]), (200, True, "the lab: RuntimeError"), "the lab can never cost her the answer")
        with mock.patch.object(agent.farida_lab, "only", side_effect=KeyError("x")): agent.farida_voices_sync()
        self.assertEqual(agent._vox["err"], "the lab: KeyError", "nor stop the prints' own housekeeping")
        # her name's call is looked at as a voice only at home, a little later (never in the way of her second hearing), and never a long sound
        heard = (200, {"text": "يا فريدة", "raw": "يا فريدة", "why": "ok", "alp": -.2, "nsp": .05, "len": 1.2, "ms": 90, "db": -30})
        with mock.patch.object(agent, "_ears_ask", return_value=heard), mock.patch.object(agent.threading, "Timer") as timer:
            self.assertTrue(self.req("/farida/hear", {"pcm": "AAAA", "hot": "", "v": 2})[1]["name"]); self.assertEqual(timer.call_count, 1); self.assertEqual((timer.call_args[0][0], timer.call_args[0][1]), (3.0, agent._lab_name))
            f_, s_, hit, at = timer.call_args[1]["args"]; self.assertEqual((f_, s_, "again" in hit), ("pcm", "AAAA", True)); self.assertLess(abs(time.time() - at), 5)
            timer.side_effect = RuntimeError("can't start new thread"); self.assertEqual(self.req("/farida/hear", {"pcm": "AAAA", "hot": "", "v": 2})[0], 200, "a thread that can't start never costs her name its answer"); timer.side_effect = None; timer.reset_mock()
            self.assertTrue(self.req("/farida/hear", {"pcm": "AAAA", "hot": "", "v": 2})[1]["name"]); self.assertEqual(timer.call_count, 1)
            with mock.patch.object(agent, "_via_of", return_value="ts"): self.assertTrue(self.req("/farida/hear", {"pcm": "AAAA", "hot": "", "v": 2, "_lan": True})[1]["name"])
            self.assertEqual(timer.call_count, 1, "out of the house: never")
            agent.farida_hear_in({"pcm": "AAAA", "hot": "", "v": 2}); self.assertEqual(timer.call_count, 1, "only what came in through the house's own door says where it came from")
        agent.farida_cmd("voices off"); n = len(got); agent._lab_name("pcm", a64); self.assertEqual(len(got), n, "voices off: her name's call isn't looked at either")
        agent.farida_cmd("voices on")
        with mock.patch.object(agent.farida_meet, "holds", return_value=True): agent._lab_name("pcm", a64)
        self.assertEqual(len(got), n, "a meeting has her ears: not now")

    def test_the_voice_must_fit_the_one_who_stands_there(self):
        """the review: a mother who speaks for the little one, a child who speaks from beside her father: neither voice gets the other's name; a lesson is one talk"""
        got, say = self.voices_up(); eyes = lambda who, turn, **k: self.req("/farida/voice", {"talk": "t", "turn": turn, "eyes": who, **k})[1]["got"]
        agent._farida_people_save([{"id": i, "name": n, "role": r, "emb": [], "notes": []} for i, n, r in (("p0", "Boss", "owner"), ("p1", "Zed", "family"), ("p2", "Quo", "family"), ("p3", "Tuv", "guest"))])
        agent.farida_cmd("kid Zed=girl"); agent.farida_cmd("kid Quo=grown"); self.assertEqual([agent._voice_kind(i) for i in ("p0", "p1", "p2", "p3", "p9")], ["man", "kid", "old", "", ""])
        self.assertLess(say("O1", "1")[1]["kid"], -.5); self.assertEqual(eyes("p1", "1"), "unfit"); self.assertGreater(say("K1", "2")[1]["kid"], .5); self.assertEqual(eyes("p2", "2"), "unfit")
        say("O1", "3"); self.assertEqual(eyes("p0", "3"), "unfit")   # (so high no man speaks: 288 Hz)
        l = []
        for i in "456": say("K1", i); l.append(eyes("p1", i, lesson=True))
        self.assertEqual(l, ["wait", "known", "more"]); self.assertEqual(say("K1", "7")[1]["j"][0][0], "p1")   # (build 100: a lesson is two turns); self.assertEqual(json.loads(agent.farida_cmd("voices"))["unfit"], 3)
        agent._voices.p["p1"]["h"] = [1, 1, 1]; l = []   # (her voice has proved right; now a visitor stands there, and she answers for her)
        for i in "abc": say("K1", i); l.append(self.req("/farida/voice", {"talk": "t", "turn": i, "eyes": "p3", "lesson": "new"})[1])
        self.assertEqual([x["got"] for x in l], ["wait", "wait", "other"]); self.assertEqual((l[2]["of"], "of" in l[1]), ("p1", False)); self.assertFalse([d for d in self.diag if "another" in d])

    def test_one_failed_hearing_doesnt_close_the_voices(self):
        """Dec 24, he said: «مش بتعرف تميز حد و حتي لما بتقولي حفظت الصوت بترجع تنساه كانه اول مره». ONE hearing that failed (or the house's own start) said «her ears are down» till the loop's
        next look, up to five minutes later, and every voice was refused meanwhile. Now a «down» is looked at again at the door (every 3 s at most), a hearing that works says «up», the
        refused ones are counted, and her settings say whose voices she knows (counts only)"""
        import base64
        got, say = self.voices_up(); self.family(("p1", "Zed")); eyes = lambda who, turn: self.req("/farida/voice", {"talk": "t", "turn": turn, "eyes": who, "lesson": True})[1]["got"]
        agent._vox.pop("no", None); agent._ears["ok"] = False; agent._vox["ping"] = 0.0
        self.assertEqual(say("a", "1")[0], 200, "her ears answer: nobody is refused"); self.assertTrue(agent._ears["ok"])
        agent._ears["ok"] = False; self.assertEqual(say("a", "2")[0], 503, "not looked at more often than every 3 s"); self.assertEqual(json.loads(agent.farida_cmd("voices"))["refused"], 1)
        agent._vox["ping"] = 0.0; self.assertEqual(self.req("/farida/voice", {"talk": "t", "turn": "1", "eyes": "p1"})[0], 200, "… nor is what her eyes say")
        self.assertEqual(say("drop", "3")[0], 503); self.assertTrue(agent._ears["ok"], "they dropped one question and answer the next: they are up")
        agent._ears["ok"] = False; self.assertEqual(agent._ears_ask("pcm", base64.b64encode(b"a").decode(), "", 0, time.time())[0], 200); self.assertTrue(agent._ears["ok"], "a hearing that worked says so")
        self.assertEqual(agent._farida_conf()["vx"], {}, "nobody's voice yet")
        for i in "456":
            say("a", i); last = eyes("p1", i)
        self.assertIn(last, ("known", "more")); self.assertEqual(list(agent._farida_conf()["vx"]), ["p1"], "whose voice she knows, in her settings"); self.assertGreaterEqual(agent._farida_conf()["vx"]["p1"], 2)
        agent.farida_cmd("voices off"); self.assertIsNone(agent._farida_conf()["vx"]); agent.farida_cmd("voices on"); self.assertEqual(list(agent._farida_conf()["vx"]), ["p1"])

    def test_her_ears_coming_up_again_by_themselves_is_said(self):
        """build 100: docker starts her ears again when something stopped them (three times in one evening, Dec 24), and nothing said so"""
        up = {"model": "small", "v": 2, "up": 1000.0}; self.ears_srv(lambda: up, lambda b: (200, {})); why = []
        p = mock.patch.object(agent, "_ears_why", side_effect=lambda: why.append(1)); p.start(); self.addCleanup(p.stop)
        agent._ears.update(start=0.0); [agent._ears.pop(k, None) for k in ("up", "born", "mine")]; said = lambda: len([d for d in self.diag if "by themselves" in d])
        self.assertTrue(agent._ears_ping()); up["up"] = 1001.0; agent._ears_ping(); self.assertEqual(said(), 0)
        up["up"] = 2000.0; agent._ears_ping(); agent._ears_ping(); self.assertEqual((agent._ears["born"], said()), (1, 1))
        agent._ears["start"] = time.time(); up["up"] = 3000.0; agent._ears_ping(); self.assertEqual((agent._ears["born"], said()), (1, 1), "the house itself made them again: not counted")
        agent._ears["start"] = agent._ears["mine"] = time.time() - 400; up["up"] = 4000.0; agent._ears_ping(); self.assertEqual((agent._ears["born"], said()), (1, 1), "… however long its start took (the review: the first one, with the install)")
        up["up"] = 5000.0; agent._ears_ping(); self.assertEqual((agent._ears["born"], said()), (2, 2), "and the next one after it is docker's again")
        self.assertEqual(self.req("/farida/star", [1, 2])[0], 400, "a body that is no object")
        self.assertEqual(json.loads(agent.farida_cmd("voices"))["ears_born"], 2)
        for _ in range(100):
            if len(why) == 2: break
            time.sleep(.02)
        self.assertEqual(len(why), 2, "each time, what stopped them is asked at once (docker forgets it)"); p.stop()
        with mock.patch.object(agent.subprocess, "run", return_value=mock.Mock(stdout="die 137 oom \nrestarts=4 oom=true\n[12.3] Killed process 77 (python) anon-rss:2190000kB\n", stderr="")) as run:
            agent._ears_why(); self.assertEqual(run.call_args[0][0][:4], ["ssh", "-o", "BatchMode=yes", "nas"]); self.assertNotIn("rm ", run.call_args[0][0][4]); self.assertNotIn("restart", run.call_args[0][0][4].replace("restarts=", ""))
        self.assertIn("farida ears: what stopped them: die 137 oom | restarts=4 oom=true | [12.3] Killed process 77 (python) anon-rss:2190000kB", self.diag[-1])
        with mock.patch.object(agent.subprocess, "run", side_effect=OSError("no ssh")): agent._ears_why()
        self.assertIn("couldn't ask the NAS (OSError)", self.diag[-1]); p.start()

    def test_her_ears_say_how_much_memory_they_hold(self):
        """Dec 25: they were made again by docker 3 times in an evening at 96 % of their room, and nothing said how near they were: /ping tells it now, the house keeps the numbers only"""
        ns, _, _ = self.ears_py(); m = ns["mem"](); self.assertIsInstance(m, dict); self.assertTrue(all(isinstance(v, int) and not isinstance(v, bool) for v in m.values()), m)
        self.assertIn("rss", m); self.assertGreater(m["rss"], 0); self.assertGreaterEqual(m.get("hwm", m["rss"]), m["rss"] - 1)
        self.assertIn("anon", m, "its own memory, without the files it read (the room's numbers count those too)"); self.assertLessEqual(m["anon"], m["rss"])
        up = {"model": "small", "v": 2, "up": 1000.0, "mem": {"rss": 1310, "hwm": 1390, "anon": 1100, "swap": 0, "cap": 2200, "top": 1395, "hit": 7, "killed": 0, "odd": "x", "now": True, "words": "never"}}
        self.ears_srv(lambda: up, lambda b: (200, {})); agent._ears.update(start=0.0); [agent._ears.pop(k, None) for k in ("up", "born", "mine")]; self.assertTrue(agent._ears_ping())
        v = agent._ears_view(); self.assertEqual(v["mem"], {"rss": 1310, "hwm": 1390, "anon": 1100, "swap": 0, "cap": 2200, "top": 1395, "hit": 7, "killed": 0}, "numbers only, and only the ones it knows")
        with mock.patch.object(agent, "_ears_why"):
            up["up"] = 2000.0; up["mem"] = dict(up["mem"], now=1900); agent._ears_ping(); self.assertTrue(any("by themselves" in d and "they held 1100 MB of their own (most 1390)" in d and "None of 2200 MB" in d for d in self.diag), self.diag[-2:])
            up["up"] = 3000.0; agent._ears_ping(); self.assertTrue(any("with the files they read 1900 of 2200 MB" in d for d in self.diag), "what they held at the last look BEFORE they fell")
        self.assertIn("born", v); up.pop("mem"); agent._ears_ping(); self.assertEqual(agent._ears_view()["mem"], {}, "an older ears.py says nothing of it")
        self.assertIn("--memory 2200m --memory-swap 2200m", agent.EARS_RUN); self.assertGreaterEqual(agent.EARS_MIN_FREE_MB, 2200 + 300, "never started into a swap")

    def test_her_ears_are_made_again_until_docker_really_made_them(self):
        """Dec 25 (the review): «once per version» was used up before the NAS was even asked, so one refused ssh left the new ears.py in the old small room for good, and /ping said all was well"""
        saved = agent.EARS_DIR; agent.EARS_DIR = os.path.join(self.d, "ears"); self.addCleanup(setattr, agent, "EARS_DIR", saved)
        ping = {"model": "small", "v": 2, "ver": "0123456789ab"}; self.ears_srv(lambda: ping, lambda b: (200, {}))
        runs, say = [], ["ssh: connect to host nas port 22: Connection refused"]
        def run(cmd, **kw): runs.append(cmd[-1]); return mock.Mock(stdout=say[0], stderr="")
        with mock.patch.object(agent.subprocess, "run", side_effect=run), mock.patch.object(agent, "_mem_free_mb", return_value=9000):
            for k in ("tries", "tried"): agent._ears.pop(k, None)
            agent._ears.update(start=0.0, redo=""); agent.ears_ensure(); self.assertEqual((len(runs), agent._ears["redo"]), (1, ""), "refused: it wasn't made, so it is tried again")
            agent._ears["start"] = 0.0; agent.ears_ensure(); self.assertEqual((len(runs), agent._ears["redo"]), (2, ""))
            agent._ears["start"] = 0.0; agent.ears_ensure(); self.assertEqual((len(runs), agent._ears["redo"]), (3, agent.EARS_VER), "three tries for one version, no more")
            agent._ears["start"] = 0.0; agent.ears_ensure(); self.assertEqual(len(runs), 3)
            # this very ears.py, but in the old room (docker started it again by itself in the container the old one made): made again
            ping.update(ver=agent.EARS_VER, mem={"rss": 900, "cap": 1400}); agent._ears.update(start=0.0, redo="", tries=0); say[0] = "WARNING: something\n" + "a1" * 32
            agent.ears_ensure(); self.assertEqual(len(runs), 4); self.assertIn('[ "1" != 1 ]', runs[3]); self.assertEqual(agent._ears["redo"], agent.EARS_VER, "docker's own number says it was made")
            ping["mem"]["cap"] = agent.EARS_ROOM_MB; agent._ears["start"] = 0.0; self.assertTrue(agent.ears_ensure()); self.assertEqual(len(runs), 4, "its own room: left alone")
            ping.pop("mem"); agent._ears.update(start=0.0, redo=""); self.assertTrue(agent.ears_ensure()); self.assertEqual(len(runs), 4, "a room that can't be read is no reason")
        self.assertIn(f"--memory {agent.EARS_ROOM_MB}m --memory-swap {agent.EARS_ROOM_MB}m", agent.EARS_RUN)

    def test_the_voices_model_is_fetched_once_and_checked(self):
        self.voices_up(model=False); good = b"a small model" * 9; asked = []
        with mock.patch.multiple(agent, VOICE_SIZE=len(good), VOICE_SHA=agent.hashlib.sha256(good).hexdigest()):
            def get(data): return mock.patch.object(agent.urllib.request, "urlopen", side_effect=lambda u, timeout=0: asked.append(u) or __import__("io").BytesIO(data))
            def wait():
                for _ in range(200):
                    if not agent._vox["busy"]: return
                    time.sleep(.01)
            p = os.path.join(agent.EARS_DIR, "voiceprint.onnx")
            for bad in (good[:-1], good + b"x", good[:-1] + b"!"):
                agent._vox["try"] = 0.0
                with get(bad): self.assertFalse(agent._voice_files()); wait(); self.assertFalse(agent._voice_files())   # (not again before six hours)
                self.assertEqual(os.listdir(agent.EARS_DIR), ["voiceprint.py"], "a wrong file is thrown away"); self.assertFalse(agent._voice_ready())
            self.assertEqual(len(asked), 3); agent._vox["try"] = 0.0
            with get(good): agent._voice_files(); wait(); self.assertTrue(agent._voice_files())
            self.assertEqual((len(asked), jbytes(p), agent._voice_ready(), agent._vox["err"]), (4, good, True, "")); self.assertTrue(asked[0].startswith("https://raw.githubusercontent.com/"))
            with open(os.path.join(agent.EARS_DIR, "voiceprint.py"), encoding="utf-8") as f, open(os.path.join(os.path.dirname(agent.__file__), "voiceprint.py"), encoding="utf-8") as g: self.assertEqual(f.read(), g.read())

    def test_ears_py_voice(self):
        """the container's side: the turn's sound to the model, its numbers back as half floats; no model yet = 503 at the door"""
        import base64, types
        ns, _, _ = self.ears_py(); seen = []; pcm = base64.b64encode(b"\x01\x00" * 16000).decode()
        class Vec(list):
            def astype(s, t): return types.SimpleNamespace(tobytes=lambda: b"".join(struct.pack("<e", x) for x in s))
        f = os.path.join(self.d, "vp.py"); open(f, "w").close(); os.utime(f, (100, 100)); np = types.SimpleNamespace(frombuffer=lambda b, t: [0] * (len(b) // 2), int16="h")
        fake = types.SimpleNamespace(__file__=f, hear=lambda x: (seen.append(len(x)), (Vec([.5, -.25]), 1.234))[1], pitch=lambda x: 287.6); again = []
        with mock.patch.dict(sys.modules, {"voiceprint": fake, "numpy": np}), mock.patch("importlib.reload", side_effect=lambda m: again.append(1) or m):
            o = ns["voice"]({"pcm": pcm}); self.assertEqual((seen, o["sec"], o["hz"], struct.unpack("<2e", base64.b64decode(o["vec"])), ns["ST"]["voices"]), ([16000], 1.23, 287, (.5, -.25), 1))
            ns["voice"]({"pcm": pcm}); self.assertEqual(again, []); os.utime(f, (200, 200)); ns["voice"]({"pcm": pcm}); ns["voice"]({"pcm": pcm}); self.assertEqual(again, [1], "a newer voiceprint.py is taken once, with no new container")
            fake.hear = lambda x: (None, .2); o = ns["voice"]({"pcm": pcm}); self.assertEqual((o["vec"], o["sec"], o["hz"]), ("", .2, 0))   # (too little speech: nothing is said of it)
            up = []   # her model is read before the first question; not fetched yet = looked for again
            def warm():
                up.append(1)
                if len(up) < 3: raise FileNotFoundError("voiceprint.onnx")
            fake.warm = warm; ns["voice_warm"](wait=0); self.assertEqual(up, [1, 1, 1])
        self.assertRaises(ns["Bad"], ns["voice"], {"pcm": "@@"})

    def ears_py(self):
        """EARS_PY run here as a module (not __main__: no faster-whisper, no server), with a stand-in model"""
        ns = {"__name__": "ears_test"}
        exec(compile(agent.EARS_PY, "ears.py", "exec"), ns)
        calls = []
        class Seg:
            def __init__(self, text, nsp, alp, cr): self.text, self.no_speech_prob, self.avg_logprob, self.compression_ratio = text, nsp, alp, cr
        class M:
            segs = [("يا فريدة", 0.05, -0.3, 1.1)]
            def transcribe(self, audio, **kw):
                calls.append((len(audio), kw)); return iter([Seg(*s) for s in M.segs]), None
        ns["M"], ns["audio"] = M(), lambda a: a
        return ns, M, calls

    @staticmethod
    def lin2ulaw(x):   # the standard G.711 encoder (a test's own; the tablet sends this)
        sign = 0x80 if x < 0 else 0
        x = min(-x if x < 0 else x, 32635) + 0x84
        exp, mask = 7, 0x4000
        while exp > 0 and not (x & mask): exp -= 1; mask >>= 1
        return ~(sign | (exp << 4) | ((x >> (exp + 3)) & 0x0F)) & 0xFF

    def test_ears_py_sound_in(self):
        import array, base64, math
        ns, _, _ = self.ears_py()
        U = ns["ULAW"]
        self.assertEqual(len(U), 256)
        self.assertEqual((U[0x00], U[0x80], U[0xFF], U[0x7F]), (-32124, 32124, 0, 0))
        x = [int(9000 * math.sin(2 * math.pi * 440 * i / 16000)) for i in range(16000)]
        a = ns["samples"]({"ulaw": base64.b64encode(bytes(self.lin2ulaw(v) for v in x)).decode(), "fmt": "ulaw"})
        self.assertEqual(len(a), 16000)
        self.assertTrue(all(abs(d - v) <= max(8, abs(v) / 16) for d, v in zip(a, x)))   # mu-law's own step only
        pcm = array.array("h", x[:500])
        if sys.byteorder == "big": pcm.byteswap()
        self.assertEqual(list(ns["samples"]({"pcm": base64.b64encode(pcm.tobytes()).decode()})), x[:500])   # v1: pcm, no fmt
        Bad = ns["Bad"]
        for o in ({"pcm": "@@@@"}, {"pcm": base64.b64encode(b"\x01\x02\x03").decode()}, {"ulaw": "AAAA", "fmt": "alaw"},
                  {"fmt": "ulaw"}, {"pcm": ""}, {"pcm": 5}, {"ulaw": base64.b64encode(bytes(30 * 16000 + 1)).decode(), "fmt": "ulaw"},
                  {"ulaw": "AA=A", "fmt": "ulaw"}):
            self.assertRaises(Bad, ns["samples"], o)
        self.assertEqual(len(ns["samples"]({"ulaw": base64.b64encode(bytes(30 * 16000)).decode(), "fmt": "ulaw"})), 480000)   # 30 s: fine
        db = ns["db_of"]
        self.assertEqual((db(array.array("h", [0] * 100)), db(array.array("h")), db(array.array("h", [32767, -32767] * 50)),
                          db(array.array("h", [3277, -3277] * 50))), (-99, -99, 0, -20))

    def test_ears_py_judge(self):
        ns, _, _ = self.ears_py()
        j = ns["judge"]
        self.assertEqual(j([("فريدة", 0.1, -0.4, 1.1)]), ("ok", "فريدة", "فريدة", {"nsp": 0.1, "alp": -0.4, "cr": 1.1}))
        self.assertEqual(j([("آه", 0.65, -1.1, 1.0)])[:3], ("quiet", "", "آه"))           # whisper's own no-speech rule
        self.assertEqual(j([("آه", 0.75, -0.5, 1.0)])[0], "unsure")
        self.assertEqual(j([("آه", 0.2, -1.3, 1.0)])[0], "unsure")
        self.assertEqual(j([("ها ها ها ها ها", 0.1, -0.3, 3.0)])[:2], ("loop", ""))
        self.assertEqual(j([(" ", 0.1, -0.3, 1.0)])[:2], ("none", ""))
        self.assertEqual(j([]), ("none", "", "", {"nsp": None, "alp": None, "cr": None}))
        why, text, raw, num = j([("يا فريدة", 0.1, -0.2, 1.0), ("ها ها ها", 0.1, -0.1, 2.9), ("تعالي", 0.2, -0.6, 1.3)])
        self.assertEqual((why, text, raw, num), ("ok", "يا فريدة تعالي", "يا فريدة ها ها ها تعالي", {"nsp": 0.2, "alp": -0.6, "cr": 1.3}))
        self.assertEqual(j([("آه", 0.75, -0.5, 1.0), ("لا لا لا", 0.1, -0.3, 2.5), ("x", 0.65, -1.1, 1)])[0], "loop")
        self.assertEqual(j([("x", 0.65, -1.1, 1), ("y", 0.75, -0.5, 1.0)])[0], "unsure")
        self.assertEqual(j([("x", 0.65, -1.1, float("nan"))])[3]["cr"], None)

    def test_ears_py_hear(self):
        import array, base64
        ns, M, calls = self.ears_py()
        pcm = lambda n: base64.b64encode(array.array("h", [1000, -1000] * (n // 2)).tobytes()).decode()
        a = ns["hear"]({"pcm": pcm(16000), "hot": "فريدة"}, time.time())
        self.assertEqual(set(a), {"v", "text", "raw", "why", "nsp", "alp", "cr", "db", "len", "ms", "q"})
        self.assertEqual((a["v"], a["text"], a["why"], a["len"], a["db"], a["alp"]), (2, "يا فريدة", "ok", 1.0, -30, -0.3))
        n, kw = calls[-1]
        self.assertEqual(n, 16000)
        for k, v in (("max_new_tokens", 64), ("no_speech_threshold", None), ("beam_size", 1), ("temperature", 0.0), ("language", "ar"),
                     ("hotwords", "فريدة"), ("condition_on_previous_text", False), ("without_timestamps", True), ("vad_filter", False)):
            self.assertEqual(kw[k], v, k)
        self.assertEqual(ns["hear"]({"pcm": pcm(1000)}, time.time())["why"], "none"); self.assertEqual(len(calls), 1)   # < 0.1 s: not decoded
        st = ns["hear"]({"pcm": pcm(16000), "wait": 2000}, time.time() - 1.0)       # waited 1 s, she waits 2 s: past wait − 1.5 s
        self.assertEqual((st["why"], st.get("stale"), st["text"], len(calls)), ("stale", True, "", 1)); self.assertGreaterEqual(st["q"], 1000)
        self.assertEqual(ns["ST"]["stale"], 1)
        self.assertEqual(ns["hear"]({"pcm": pcm(16000), "wait": 3000}, time.time())["why"], "ok")
        self.assertEqual(ns["hear"]({"pcm": pcm(16000), "wait": True}, time.time() - 5)["why"], "ok")   # not a number: no wait
        held = threading.Event()
        def hold():
            with ns["LOCK"]: held.set(); time.sleep(0.3)
        th = threading.Thread(target=hold); th.start(); held.wait(2)
        q = ns["hear"]({"pcm": pcm(16000)}, time.time())["q"]; th.join()
        self.assertGreaterEqual(q, 200)                                                 # the queue's wait, measured
        M.segs = [("ها ها ها ها", 0.02, -0.2, 3.4)]
        self.assertEqual(ns["hear"]({"pcm": pcm(16000)}, time.time())[ "why"], "loop")
        self.assertRaises(ns["Bad"], ns["hear"], {"pcm": "!!"}, time.time())
        # the 15 s window: nothing without faster-whisper 1.1.1, out of range = nothing; a decode that fails in it = whisper's own 30 s
        self.assertEqual((ns["ctx_patch"](1500), ns["ctx_patch"](4000)), (0, 0))
        self.assertEqual([ns["window"](n, 1500) for n in (120, 460, 461, 660, 661, 1500, 1501)], [500, 500, 700, 700, 1500, 1500, 3000])   # Dec 22: a short burst, a short look
        boom = [True]
        real = M.transcribe
        def flaky(self, audio, **kw):
            if boom: boom.pop(); raise RuntimeError("encoder shape")
            return real(self, audio, **kw)
        M.transcribe = flaky; ns["CTX"] = 1500
        self.assertEqual(ns["hear"]({"pcm": pcm(16000)}, time.time())["why"], "loop"); self.assertEqual(ns["CTX"], 0)

    def test_ears_py_server(self):
        import base64, http.server
        ns, M, calls = self.ears_py()
        ns["MAX_BODY"] = 4096
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), ns["H"])
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        self.addCleanup(srv.server_close); self.addCleanup(srv.shutdown)
        base = f"http://127.0.0.1:{srv.server_address[1]}"
        def post(data):
            r = urllib.request.Request(base + "/hear", data=data, headers={"Content-Type": "application/json"})
            try:
                with urllib.request.urlopen(r, timeout=10) as resp: return resp.status, json.loads(resp.read())
            except urllib.error.HTTPError as e:
                with e: return e.code, json.loads(e.read())
        with urllib.request.urlopen(base + "/ping", timeout=10) as r: p = json.load(r)
        self.assertEqual((p["v"], p["ctx"], p["n"]), (2, 0, 0)); self.assertIn("ver", p)
        ul = base64.b64encode(bytes([0xFF, 0x80] * 1000)).decode()
        code, a = post(json.dumps({"ulaw": ul, "fmt": "ulaw", "hot": "فريدة"}).encode())
        self.assertEqual((code, a["why"], a["text"], a["db"]), (200, "ok", "يا فريدة", -3))   # 0 / 32124 by turns
        self.assertEqual(post(b"not json"), (400, {"error": "not json"}))
        self.assertEqual(post(b"[1, 2]"), (400, {"error": "not an object"}))
        self.assertEqual(post(json.dumps({"ulaw": "%%%", "fmt": "ulaw"}).encode()), (400, {"error": "not base64"}))
        self.assertEqual(post(b"{" + b" " * 5000 + b"}")[0], 413)
        M.transcribe = lambda self, audio, **kw: (_ for _ in ()).throw(RuntimeError("model gone"))
        self.assertEqual(post(json.dumps({"ulaw": ul, "fmt": "ulaw"}).encode()), (500, {"error": "model gone"}))

    # -- build 23: her Gemini models, picked on the NAS from Google's own list --
    LISTING = {"models": [
        {"name": "models/gemini-2.5-flash", "supportedGenerationMethods": ["generateContent", "countTokens"]},
        {"name": "models/gemini-2.5-flash-lite", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-2.0-flash-lite", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-flash-lite-latest", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-flash-latest", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-2.5-flash-preview-09-2025", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-2.5-flash-lite-preview-09-2025", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-3-flash-preview", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-2.5-flash-preview-tts", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-2.5-flash-image", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-2.0-flash-exp-image-generation", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-embedding-001", "supportedGenerationMethods": ["embedContent"]},
        {"name": "models/gemini-2.5-pro", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-2.0-flash-lite-001", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-2.5-flash-native-audio-preview-09-2025", "supportedGenerationMethods": ["bidiGenerateContent"]},
        {"name": "models/gemini-live-2.5-flash-preview", "supportedGenerationMethods": ["bidiGenerateContent"]},
        {"name": "models/gemini-2.0-flash-live-001", "supportedGenerationMethods": ["bidiGenerateContent", "generateContent"]},
        {"name": "models/Gemini Flash; rm -rf /", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-2.5-flash", "supportedGenerationMethods": ["bidiGenerateContent"]},
        {"name": "models/gemini-9-flash\n", "supportedGenerationMethods": ["generateContent"]},
        {"name": "models/gemini-flash-x", "supportedGenerationMethods": "generateContent"},
        {"bad": 1}, "models/gemini-4-flash", None]}

    def test_models_picked_from_googles_list(self):
        p = agent._gmod_pick(self.LISTING)
        self.assertEqual(p["check"], ["gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-2.5-flash-lite-preview-09-2025",
                                      "gemini-2.0-flash-lite", "gemini-flash-latest", "gemini-3-flash-preview"])   # ≤ 4 lite while 2 others are there
        self.assertEqual(p["live"], ["gemini-2.5-flash-native-audio-preview-09-2025", "gemini-live-2.5-flash-preview", "gemini-2.0-flash-live-001"])
        lite = [{"name": f"models/gemini-2.{i}-flash-lite", "supportedGenerationMethods": ["generateContent"]} for i in range(8)]
        self.assertEqual(agent._gmod_pick({"models": lite})["check"], [f"gemini-2.{i}-flash-lite" for i in (7, 6, 5, 4, 3, 2)])
        one = [{"name": "gemini-2.5-flash", "supportedGenerationMethods": ["generateContent"]}]   # (no «models/»: taken as it is)
        self.assertEqual(agent._gmod_pick({"models": lite + one})["check"], [f"gemini-2.{i}-flash-lite" for i in (7, 6, 5, 4, 3)] + ["gemini-2.5-flash"])
        for bad in ({"error": {"code": 400}}, [], None, {"models": "x"}):
            self.assertIsNone(agent._gmod_pick(bad))
        self.assertEqual(agent._gmod_pick({"models": []}), {"check": [], "live": []})
        self.assertEqual(agent._gmod_ok(["a-b", "a-b", "Bad Name", 5, "x" * 90, "gemini-2.5-flash"] + [f"m-{i}" for i in range(9)]),
                         ["a-b", "gemini-2.5-flash", "m-0", "m-1", "m-2", "m-3"])

    def test_models_fetch_pages_and_never_says_the_key(self):
        key = GEMINI + "/+&"
        pages = [dict(self.LISTING, nextPageToken="pg 2"), {"models": [{"name": "models/gemini-9-flash-lite", "supportedGenerationMethods": ["generateContent"]}]}]
        urls = []
        class R(io.BytesIO):
            pass
        def op(url, timeout=0):
            urls.append(url); return R(json.dumps(pages[len(urls) - 1]).encode())
        self.gpatch.stop()   # (the setUp stand-in off: the real reader, on a stand-in urlopen)
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=op):
            got, why = agent._gmod_fetch(key)
        self.assertEqual(why, ""); self.assertEqual(got["check"][0], "gemini-flash-lite-latest"); self.assertIn("gemini-9-flash-lite", got["check"])
        self.assertTrue(urls[0].startswith("https://generativelanguage.googleapis.com/v1beta/models?key=" + urllib.parse.quote(key, safe="") + "&pageSize=1000"))
        self.assertTrue(urls[1].endswith("&pageToken=pg%202"))
        def http_err(url, timeout=0): raise urllib.error.HTTPError(url, 400, "API key not valid " + url, {}, io.BytesIO(b"{}"))
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=http_err):
            self.assertEqual(agent._gmod_fetch(key), (None, "HTTP 400"))
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=OSError("down " + key)):
            self.assertEqual(agent._gmod_fetch(key), (None, "OSError"))
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=lambda url, timeout=0: R(b'{"error": 1}')):
            self.assertEqual(agent._gmod_fetch(key), (None, "not a list of models"))

    def test_models_refresh_writes_only_a_change(self):
        """daily, with the house's key; RAM first, /data/gemini_models.json only when the lists change; a failure keeps
        the last good lists, says its kind once, waits an hour; the key is never in a log, the file or the state"""
        self.assertFalse(agent.gemini_models_refresh())                                 # no key from the phone yet: nothing asked
        self.assertEqual((self.gfetch, agent._gmod["err"]), ([], "no Gemini key from the phone yet"))
        self.phone_set({"key": GEMINI}); self.diag.clear()
        res = [(agent._gmod_pick(self.LISTING), "")]
        self.gpatch.stop()
        n = []
        def fetch(key, timeout=30):
            n.append(key); return res[0]
        p = mock.patch.object(agent, "_gmod_fetch", side_effect=fetch); p.start(); self.addCleanup(p.stop)
        self.assertTrue(agent.gemini_models_refresh())
        self.assertEqual(n, [GEMINI])
        on_disk = jload(agent.GMODELS_FILE)
        self.assertEqual((on_disk["check"][0], on_disk["live"][0]), ("gemini-flash-lite-latest", "gemini-2.5-flash-native-audio-preview-09-2025"))
        self.assertEqual(len(self.diag), 1); self.assertTrue(self.diag[0].startswith("farida models: check gemini-flash-lite-latest"))
        m0 = os.stat(agent.GMODELS_FILE).st_mtime_ns
        self.assertFalse(agent.gemini_models_refresh()); self.assertEqual(len(n), 1)     # a day apart
        agent._gmod.update({"at": 1, "try": 0.0}); time.sleep(0.02)
        self.assertTrue(agent.gemini_models_refresh()); self.assertEqual(len(n), 2)
        self.assertEqual(os.stat(agent.GMODELS_FILE).st_mtime_ns, m0); self.assertEqual(len(self.diag), 1)   # the same lists: not written, not said
        res[0] = (None, "HTTP 429"); agent._gmod.update({"at": 1, "try": 0.0})
        self.assertTrue(agent.gemini_models_refresh())
        self.assertEqual(agent._gmod_view()["check"][0], "gemini-flash-lite-latest")    # the last good ones stay
        self.assertEqual(self.diag[-1], "farida models: Google's list not read (HTTP 429); the last good ones stay")
        self.assertFalse(agent.gemini_models_refresh()); self.assertEqual(len(n), 3)     # a failed read waits an hour
        agent._gmod["try"] = 0.0; agent.gemini_models_refresh(); self.assertEqual((len(n), len(self.diag)), (4, 2))   # the same failure: said once
        res[0] = ({"check": ["gemini-2.5-flash"], "live": []}, ""); agent._gmod["try"] = 0.0
        agent.gemini_models_refresh()
        self.assertEqual(jload(agent.GMODELS_FILE)["check"], ["gemini-2.5-flash"]); self.assertEqual(agent._gmod["err"], "")
        # a restart: the file's lists until Google is asked again
        agent._gmod.update({"check": [], "live": [], "at": 0, "file": None, "loaded": False})
        self.assertEqual(agent._gmod_view()["check"], ["gemini-2.5-flash"])
        st = json.loads(agent.farida_cmd("state"))["gemini_models"]
        self.assertEqual((st["check"], st["err"]), (["gemini-2.5-flash"], "")); self.assertIsInstance(st["tried_ago_s"], int)
        everything = json.dumps(self.diag) + json.dumps(st) + json.dumps(jload(agent.GMODELS_FILE))
        self.assertNotIn(GEMINI, everything)
        with open(agent.GMODELS_FILE, "w") as fh: fh.write('{"check": ["ok-model", "rm -rf /"], "live": "x", "at": "soon"}')
        agent._gmod.update({"loaded": False})
        self.assertEqual(agent._gmod_view(), {"check": ["ok-model"], "live": [], "at": 0})   # a damaged file: only plain names

    def test_conf_json_never_waits_for_google(self):
        self.phone_set({"key": GEMINI})
        go, n = threading.Event(), []
        def slow(key, timeout=30):
            n.append(1); go.wait(5); return agent._gmod_pick(self.LISTING), ""
        self.gpatch.stop()
        p = mock.patch.object(agent, "_gmod_fetch", side_effect=slow); p.start(); self.addCleanup(p.stop)
        t0 = time.time()
        a, b = self.req("/farida/conf.json")[1], self.req("/farida/conf.json")[1]
        self.assertLess(time.time() - t0, 3)
        self.assertEqual((a["models"], b["hear"]), ({"check": [], "live": [], "at": 0}, {"v": 2}))
        go.set()
        for _ in range(100):
            if not agent._gmod["busy"] and agent._gmod["check"]: break
            time.sleep(0.02)
        self.assertEqual(len(n), 1)                                                     # two asks: one read
        c = self.req("/farida/conf.json")[1]["models"]
        self.assertEqual((c["check"][0], c["live"][0]), ("gemini-flash-lite-latest", "gemini-2.5-flash-native-audio-preview-09-2025"))
        self.assertLessEqual(abs(c["at"] - time.time()), 5)
        self.assertEqual(len(n), 1)

    def test_heartbeat_build23_keys(self):
        agent._farida_hbt.update(t=0.0, fc={}, tk={}); self.addCleanup(agent._farida_hbt.update, t=0.0, fc={}, tk={})
        agent._farida_hb_in("cam:ok,sm:3,evil:1",
                            "pol:2,qd:1,eto:0,eer:1,emx:900,pup:1,vf:-52,hf:u,oq:3,nu:1,sw:n3.t40.g0.o0,oall:52,nr:4,wc:2,off:1,offn:2,wr:3,wrl:5,wre:-,sil:2,nm:4,plc:away,ear:v2,hrs:5,sn:7,evil:x,plc2:y")
        hb = json.loads(agent.farida_cmd("state"))["heartbeat"]
        self.assertEqual(hb["faces"], {"cam": "ok", "sm": "3"})
        self.assertEqual(hb["talk"], {"pol": "2", "qd": "1", "eto": "0", "eer": "1", "emx": "900", "pup": "1", "vf": "-52", "hf": "u", "oq": "3", "nu": "1", "sw": "n3.t40.g0.o0", "oall": "52", "nr": "4", "wc": "2", "off": "1", "offn": "2", "wr": "3", "wrl": "5", "wre": "-", "sil": "2", "nm": "4",
                                      "plc": "away", "ear": "v2", "hrs": "5", "sn": "7"})

    # -- 24.7 (Dec 21): his phone tunes her, sends her commands and reads what she does (the home Wi-Fi only) --
    def ctl_op(self, obj, lan=True):
        m = {"id": "c-dev-x", "kind": "devices", "command": json.dumps(obj)}
        if lan: m["_lan"] = True
        agent.devices(m)
        return self.pub[-1][1]

    def test_wifi_only(self):
        for o in ({"op": "farida_insights"}, {"op": "farida_tune", "tune": {"idle_s": 20}}, {"op": "farida_act", "cmd": "photo"}):
            self.assertIn("error", self.ctl_op(o, lan=False))
        self.assertFalse(os.path.exists(agent.FARIDA_CONF)); self.assertEqual(agent._farida_acts_out(), [])

    def test_tune_clamped_kept_and_written_on_change_only(self):
        a = self.ctl_op({"op": "farida_tune", "tune": {"idle_s": 99, "barge": "soft", "sky": 0, "zzz": 1, "minutes": 10}})
        self.assertIn("حالًا", a["result"]); self.assertTrue(agent._farida_conf_out()["hot"])   # build 150: she reads it every second and a half now
        self.assertEqual(a["farida_insights"]["tune"], {"idle_s": 60, "barge": "soft", "sky": False, "minutes": 30})
        self.assertEqual(os.stat(agent.FARIDA_CONF).st_mode & 0o777, 0o600)
        m0 = os.stat(agent.FARIDA_CONF).st_mtime_ns; time.sleep(0.02)
        self.assertIn("زي ما هي", self.ctl_op({"op": "farida_tune", "tune": {"idle_s": 60}})["result"])
        self.assertEqual(os.stat(agent.FARIDA_CONF).st_mtime_ns, m0)   # nothing changed: not written (NVMe first)
        self.assertIn("error", self.ctl_op({"op": "farida_tune", "tune": {"barge": "wild"}}))
        t = self.ctl_op({"op": "farida_tune", "tune": {"nudge": 0, "touch": False, "dance": False, "mirror": False}})["farida_insights"]["tune"]   # night 1
        self.assertEqual((t["nudge"], t["touch"], t["dance"], t["mirror"]), (False, False, False, False))
        self.phone_set({"key": GEMINI, "call": "يا باشا"})   # his key / voice saved after: the tune stays
        c = self.req("/farida/conf.json")[1]
        self.assertEqual((c["tune"]["idle_s"], c["key"]), (60, GEMINI))

    def test_the_reading_game_can_be_ordered_from_his_phone(self):
        """build 101: «نقرا سوا» is one of the games his phone may start on her screen"""
        self.assertEqual(self.ctl_op({"op": "farida_act", "cmd": "game", "arg": "read"})["farida_act"]["cmd"], "game")
        self.assertEqual([(x["cmd"], x["arg"]) for x in agent._farida_acts_out()][-1], ("game", "read"))

    def test_every_game_of_hers_can_be_ordered_from_his_phone(self):
        """Dec 25: his phone has a button for each of her games and the house refused eight of them. The house's list is the tablet's own (read from its files), and «next»"""
        import re as _re; A = os.path.join(os.path.dirname(os.path.abspath(agent.__file__)), "..", "farida", "app", "src", "main", "assets")
        g = open(os.path.join(A, "games.js"), encoding="utf-8").read(); a = g.index("\n  const GAMES = {\n"); block = g[a:g.index("\n  };\n", a)]
        hers = set(_re.findall(r"(?m)^    ([a-z]+): \{$", block))
        for f in sorted(os.listdir(A)):
            if f.startswith("game-") and f.endswith(".js"): hers |= set(_re.findall(r"X\.GAMES\.([a-z]+) = \{", open(os.path.join(A, f), encoding="utf-8").read()))
        self.assertGreaterEqual(len(hers), 12); self.assertIn("read", hers); self.assertIn("spot", hers)
        self.assertEqual(set(agent.FARIDA_GAMES), hers | {"next", "many"})   # («many»: the phone's name for her `count`, whose own name is the fingers game's old button)
        t = open(os.path.join(A, "talk.js"), encoding="utf-8").read(); self.assertIn('arg === "count" ? "fingers" : arg === "many" ? "count" : arg', t)
        for i in agent.FARIDA_GAMES:
            self.assertEqual(self.ctl_op({"op": "farida_act", "cmd": "game", "arg": i})["farida_act"]["cmd"], "game", i)
            self.assertEqual([(x["cmd"], x["arg"]) for x in agent._farida_acts_out()][-1], ("game", i))
        for bad in ("chess", "constructor", "", "Spot", "spot ", "next2", None):
            self.assertIn("error", self.ctl_op({"op": "farida_act", "cmd": "game", "arg": bad}), bad)

    def test_acts_reach_her_once_and_the_heartbeat_acks(self):
        a = self.ctl_op({"op": "farida_act", "cmd": "say", "arg": "  ازيك   يا ستي  "})
        self.assertEqual((a["farida_act"], a["result"]), ({"id": 1, "cmd": "say", "done": False}, "✓ اتبعت لفريدة"))
        self.ctl_op({"op": "farida_act", "cmd": "show", "arg": "weather"})
        self.assertEqual(self.ctl_op({"op": "farida_act", "cmd": "game", "arg": "hide"})["farida_act"]["cmd"], "game")   # cycle 28
        for bad in ({"cmd": "dance"}, {"cmd": "say", "arg": ""}, {"cmd": "show", "arg": "tv"}, {"cmd": "game", "arg": "chess"}):
            self.assertIn("error", self.ctl_op(dict(bad, op="farida_act")))
        self.assertEqual(self.req("/farida/conf.json")[1]["acts"],
                         [{"id": 1, "cmd": "say", "arg": "ازيك يا ستي"}, {"id": 2, "cmd": "show", "arg": "weather"}, {"id": 3, "cmd": "game", "arg": "hide"}])
        self.assertFalse(any("ازيك" in d for d in self.diag))   # never her words in the logs
        st, _ = self.req("/farida/home.json?v=38&tk=" + urllib.parse.quote("act:1"), key=None)
        self.assertEqual(st, 200)
        self.assertEqual([x["id"] for x in self.req("/farida/conf.json")[1]["acts"]], [2, 3])
        self.assertEqual([(x["id"], x["done"]) for x in self.ctl_op({"op": "farida_insights"})["farida_insights"]["acts"]], [(1, True), (2, False), (3, False)])
        with mock.patch.object(agent, "farida_ctl") as ctl:
            self.ctl_op({"op": "farida_act", "cmd": "restart"}); ctl.assert_called_once_with("restart")
        self.assertEqual([x["cmd"] for x in agent._farida_acts_out()], ["show", "game"])   # reload / restart ride her ctl, not acts

    def test_insights_numbers_only(self):
        agent._farida_hb_in("", "ses:7,min:12,of:90,sw:n4.t2.g0.o1.h1,gok:5,gno:3,spn:4.0.0.0.2,cutw:2.1.0,rty:1,sil:0,wake:awake,sky:rain.2.0,plc:home,tts:ar-xa.ok")
        with open(agent.FARIDA_MOVES, "w", encoding="utf-8") as fh: json.dump([{"name": "wink", "title": "غمزة"}], fh)
        i = self.ctl_op({"op": "farida_insights"})["farida_insights"]
        self.assertEqual((i["talks"], i["minutes"], i["of_minutes"], i["opened"]), (7, 12, 90, {"name": 4, "tap": 2, "greet": 1, "other": 1}))
        self.assertEqual((i["name_ok"], i["name_no"], i["spot_hits"], i["missed"], i["reconnects"]), (5, 3, 4, 2, 1))
        self.assertEqual((i["cuts"], i["place"], i["sky"], i["tts"], i["silent"], i["asleep"]), ({"his_turn": 2, "over_her": 1, "echo": 0}, "home", "rain", True, 0, 0))
        self.assertEqual(i["moves"], {"learned": 1, "names": ["غمزة"]})
        self.assertEqual(i["people"], {"known": 0, "unknown": 0})
        # Dec 22 night: every number of her talk's engine reaches `house farida state` (the ears at Google, her name heard twice, how his turns went)
        agent._farida_hb_in("", "pen:6.0.1.290,dbt:4.2.1,tn:9.8.1.0.0.1.0")
        tk = agent._farida_hb_view()["talk"]; self.assertEqual((tk["pen"], tk["dbt"], tk["tn"]), ("6.0.1.290", "4.2.1", "9.8.1.0.0.1.0"))
        agent._farida_hb_in("", "wrm:5.3.2,lat:120.1900")
        i = self.ctl_op({"op": "farida_insights"})["farida_insights"]
        self.assertEqual((i["warm"], i["lat_ms"]), ({"made": 5, "used": 3, "dropped": 2}, {"connect": 120, "first_sound": 1900, "after_him": None}))
        self.assertIsNone(i["of_talks"])   # 24.22: no cap of ours
        # night 1: hangs by kind and his touches by kind; a -1 latency is «none», not a number
        agent._farida_hb_in("tch:1/2/3/4/5/6/7/8,gz:4.3.6,thb:2", "lat:900.-1.2100,hgk:3.5.2.1,bt:2.118,rp:5.2.1,ofl:6.5.2.3")
        i = self.ctl_op({"op": "farida_insights"})["farida_insights"]
        self.assertEqual(i["lat_ms"], {"connect": 900, "first_sound": None, "after_him": 2100})
        self.assertEqual(i["hangs"], {"real": 3, "late": 5, "nudged": 2, "saved": 1})
        self.assertEqual(i["touch"], {"head": 1, "tickle": 2, "knock": 3, "eye": 4, "peek": 5, "pinch": 6, "spin": 7, "draw": 8})
        self.assertEqual((i["dance"], i["gaze"], i["thumbs"], i["rps"]), ({"n": 2, "bpm": 118}, 4, 2, 5))
        self.assertEqual((i["hide"], i["ofl_games"], i["lean"], i["follow"]), (2, 1, 3, 6))
        self.assertEqual(i["offline"], {"asked": 6, "ok": 5, "said": 2, "mine": 3})   # cycle 35   # night 1: hide and seek, games with no internet, head leans   # night 1: hide and seek, games with no internet   # night 1: she danced to a song; looked where he looked
        json.dumps(i)


    # -- Dec 23: his phone's Farida tab: the buttons light by what she really does, her problems in his words --
    def ins(self): return self.ctl_op({"op": "farida_insights"})["farida_insights"]
    def probs(self): return {x["k"]: x for x in self.ins()["problems"]}
    def report(self, *errs, **dev):
        self.assertEqual(self.req("/farida/diag", {"dev": dict({"v": "77", "bat": "60", "chg": "1", "on": "1", "mem": "900/2734"}, **dev), "errors": list(errs)})[0], 200)

    def test_now_lights_the_buttons_and_orders_go_at_once(self):
        """he said «في زراير المفروض تنور او تطفي لانها ممكن تعكس ال actions زي / اسكتي / نامي / الكاميرات / الجو»"""
        agent._farida_hb_in("", "sil:1,wake:asleep,off:0"); i = self.ins()
        self.assertEqual((i["now"]["silent"], i["now"]["asleep"], i["now"]["show"], i["silent"], i["asleep"]), (1, 1, "", 1, 1))   # an older build: her heartbeat's word
        q = lambda x: self.req("/farida/events?since=0&" + x)[1]
        q("now=0010-weather"); i = self.ins()
        self.assertEqual({k: i["now"][k] for k in ("silent", "asleep", "talk", "off", "show")}, {"silent": 0, "asleep": 0, "talk": 1, "off": 0, "show": "weather"})
        self.assertEqual((i["silent"], i["asleep"], i["screen"]), (0, 0, "on")); self.assertLess(i["now"]["ago_s"], 5)
        self.ctl_op({"op": "farida_act", "cmd": "silent_on"})                            # «اسكتي»: named in the answer to her next question (≤ 2.5 s), done as soon as she says it
        self.assertEqual(q("now=0000-face")["act"], 1); self.assertFalse(self.ins()["acts"][-1]["done"])
        self.assertNotIn("act", q("now=1000-face&act=1")); i = self.ins()
        self.assertEqual((i["acts"][-1]["done"], i["now"]["silent"], i["silent"]), (True, 1, 1))
        q("now=2000-face"); q("now=0000-%3Cx%3E"); q("now=00001-face"); self.assertEqual(self.ins()["now"]["silent"], 1)   # not her words: not taken
        self.assertEqual(self.req("/farida/events?since=0&now=0000-face", key=OTHER)[0], 403); self.assertEqual(self.ins()["now"]["silent"], 1)
        agent._fnow["t"] -= 200; agent._farida_hb_in("", "sil:0,wake:idle"); self.assertEqual(self.ins()["now"]["silent"], 0)   # her page stopped saying it: the newer word wins

    def test_the_tablet_s_other_apps(self):
        """he said «نزل plex علي التابلت عشان لو العيال عايزه تتفرج علي فيلم عليه و شوف البرامج المهمه نزلها برضو»"""
        fa = agent.farida_apps; old = (fa.FILE, fa.S["off"], fa.S["again"]); fa.FILE = os.path.join(self.d, "farida_apps.json"); fa.S["off"] = None
        self.addCleanup(lambda: (setattr(fa, "FILE", old[0]), fa.S.update(off=old[1], again=old[2])))
        code, l = self.req("/farida/apps.json"); self.assertEqual(code, 200)
        self.assertEqual([a["id"] for a in l["apps"]], ["plex", "youtube", "shahid", "prime", "games", "vlc"]); self.assertEqual(l["off"], [])
        self.assertNotIn("url", json.dumps(l)); self.assertEqual(self.req("/farida/conf.json")[1]["apps"], l["v"])   # her settings tell her page when the list changes
        k = self.req("/farida/apps.json?url=plex")[1]["link"]; self.assertTrue(k["url"].startswith("https://downloads.plex.tv/")); self.assertEqual(len(k["sha"]), 64)
        self.assertEqual(self.req("/farida/apps.json?url=vlc", key=OTHER)[0], 403)                                                       # only the paired tablet
        self.report(apps="pl.on sh.40% pr.no gc.err vl.wait", dsk="38/53GB")
        i = {a["id"]: a for a in self.ins()["apps"]}
        self.assertEqual((i["plex"]["state"], i["shahid"]["state"], i["games"]["state"], i["youtube"]["state"]), ("installed", "40%", "failed", "site"))
        # one is in front of her: her screen isn't «off», and his phone sees which
        q = lambda x: self.req("/farida/events?since=0&" + x)[1]
        q("now=0000-app&app=plex"); n = self.ins()["now"]; self.assertEqual((n["show"], n["app"], n["off"]), ("app", "plex", 0))
        q("now=0000-app&app=%3Cx%3E"); self.assertNotIn("app", self.ins()["now"]); q("now=0000-face&app=plex"); self.assertNotIn("app", self.ins()["now"])
        # his phone opens one, or the screen with all of them
        a = self.ctl_op({"op": "farida_act", "cmd": "app", "arg": "youtube"}); self.assertNotIn("error", a); self.assertEqual(self.req("/farida/conf.json")[1]["acts"][-1]["arg"], "youtube")
        self.assertNotIn("error", self.ctl_op({"op": "farida_act", "cmd": "show", "arg": "apps"}))
        self.assertIn("error", self.ctl_op({"op": "farida_act", "cmd": "app", "arg": "whatsapp"}))
        # one he doesn't want goes, and the tablet hears of it
        self.assertIn("off", agent.farida_cmd("apps off prime")); l2 = self.req("/farida/apps.json")[1]
        self.assertEqual((l2["off"], "prime" in [a["id"] for a in l2["apps"]]), (["prime"], False)); self.assertNotEqual(l2["v"], l["v"])
        self.assertEqual(self.req("/farida/apps.json?url=prime")[1]["link"]["url"], ""); fa.S["off"] = None; self.assertEqual(fa.out()["off"], ["prime"])   # kept over a restart
        self.assertIn("on", agent.farida_cmd("apps on prime")); self.assertEqual(self.req("/farida/apps.json")[1]["v"], l["v"])

    def test_problems_are_real_and_plain(self):
        """he said «المشاكل … خليها مفهومه … سواء اتحلت او متحلتش»: his phone had shown her own English log, and none of it was a problem"""
        agent._ears["ok"] = True; agent._farida_hb_in("cam:on,mdl:ok", "sil:0,wake:idle"); now = time.time()
        self.report("last run: v76 15:39:22 to 16:13:28 (34 min), ended: an update to 77, screen on, face up, charger 0, free 839 of 2734 MB", "black box: Android's crash log holds nothing of hers",
                    "black box: off the screen (567 events): 19 20:52:24 to 21:43:00 PS |", "last run: v77 16:13:31 to 16:17:53 (4 min), ended: a restart asked from the NAS, screen on",
                    "console error: Failed to load resource: net::ERR_FAILED @events:0", "update 77 installed with no tap (AutoTap)", "page: name check: Google's check failed 3x", "tailscale: started again (x)")
        i = self.ins(); self.assertEqual((i["problems"], i["errors"]), ([], []))
        self.report("last run: v77 16:13:31 to 19:17:53 (184 min), ended: no word (the tablet ended her), screen on, face up")
        x = self.probs()["died"]; self.assertEqual((x["ok"], x["ic"], x["need"]), (True, "app", False)); self.assertIn("3 ساعات", x["s"])
        self.report(bat="22", chg="0"); x = self.probs()["battery"]                      # needs him: on top
        self.assertEqual((x["ok"], x["need"], x["ic"], self.ins()["problems"][0]["k"]), (False, True, "battery", "battery")); self.assertIn("22٪", x["s"])
        self.report(bat="24", chg="1"); x = self.probs()["battery"]; self.assertTrue(x["ok"] and x["ok_at"] >= x["at"]); self.assertEqual(x["s"], "رجعت على الشاحن.")
        # what her heartbeat says must last (two of them), then it is said, and once over it stays as solved
        agent._farida_hb_in("cam:denied", "why:net"); self.assertEqual(set(self.probs()), {"died", "battery"})
        for k in agent._fprob["seen"]: agent._fprob["seen"][k] = now - 400
        p = self.probs(); self.assertEqual((p["eyes"]["ok"], p["eyes"]["need"], p["inet"]["ok"], p["inet"]["need"]), (False, True, False, False))
        agent._farida_hb_in("cam:on,mdl:ok", "why:-"); p = self.probs(); self.assertTrue(p["eyes"]["ok"] and p["inet"]["ok"])
        # a part of her page that broke: open till a newer build (or 12 h without it), one line for the part however often
        self.report("page: fx rain: TypeError: x is not a function @fx.js:12"); self.report("page: error: ReferenceError: y is not defined @talk.js:9:1", "console error: Uncaught ReferenceError: y is not defined @talk.js:9")
        p = self.probs(); self.assertEqual({k for k, x in p.items() if not x["ok"]}, {"part:حركات وشها", "part:الكلام"}); self.assertFalse(p["part:الكلام"]["need"])
        self.report(v="78"); self.assertEqual([k for k, x in self.probs().items() if not x["ok"]], [])
        # the cameras that didn't come at an event: open till they show again
        agent._farida_hb_in("", "sn:g2-l1"); agent._farida_hb_in("", "sn:g3-f1-l1"); self.assertFalse(self.probs()["cams"]["ok"])
        agent._farida_hb_in("", "sn:g4-f1-l2"); self.assertTrue(self.probs()["cams"]["ok"])
        for x in self.ins()["problems"]:   # what his phone's tab reads: no English, no key of mine
            self.assertEqual(set(x), {"k", "ic", "t", "s", "ok", "need", "at", "ok_at"}); self.assertIn(x["ic"], "battery net mic ear speaker camera app google memory face tv update".split())
            self.assertNotRegex(x["t"] + x["s"], r"[A-Za-z]{3,}(?<!NAS)")

    def test_the_wifi_stays_on_while_she_runs(self):
        """he said Dec 23 «لو برنامج فريده مفتوح لازم واي فاي»: what she opened again is told as solved with how long it took; a Wi-Fi that won't open needs him"""
        rep = lambda line, wf="on.1": self.report(line, wf=wf)
        rep("wifi: it was off, she opened it again in 3 s, tries 1"); x = self.probs()["wifi"]; self.assertEqual((x["ok"], x["need"], x["ic"], x["s"]), (True, False, "net", "وفتحته تاني لوحدها في 3 ثواني."))
        rep("wifi: it was off (airplane mode), she opened it again in 75 s, tries 6"); self.assertEqual(self.probs()["wifi"]["s"], "وضع الطيران قفله، وفتحته تاني لوحدها في دقيقة.")
        rep("wifi: off and it doesn't open: the tablet said no", "off.1.40.4"); x = self.probs()["wifi"]; self.assertEqual((x["ok"], x["need"]), (False, True))   # (over his mobile data, or its report came by later)
        rep("nothing", "opening.1.44.5"); self.assertFalse(self.probs()["wifi"]["ok"]); rep("wifi: it was off, somebody opened it after 50 s", "on.1"); self.assertEqual(self.probs()["wifi"]["s"], "الواي فاي اتفتح.")   # opened by a hand: she doesn't say it was her
        rep("nothing", "on.1"); self.assertTrue(self.probs()["wifi"]["ok"]); self.assertEqual(agent._fdiag["dev"]["wf"], "on.1")
        rep("wifi: off and it doesn't open: the tablet said no", "off.1.40.4"); self.report(); self.assertTrue(self.probs()["wifi"]["ok"])   # a report without the word (she has just started): not «closed»
        agent._fprob["ok"].clear(); rep("wifi: a test: it was off, she opened it again in 4 s, tries 1"); self.assertNotIn("wifi", self.probs())   # a test of mine is no problem of his
        n = agent._fdiag["ctl"]["seq"]; self.assertIn(str(n + 1), agent.farida_cmd("wifi try")); self.assertEqual(agent._fdiag["ctl"]["cmd"], "wifi")

    def test_a_closed_mic_is_never_a_riddle(self):
        """he said «فريده بتسمع اسمها كتير جدا و مش بتطلع علامه الودان»: one touch had closed her mic at 16:40 and for three hours nothing said so"""
        q = lambda x: self.req("/farida/events?since=0&" + x)[1]; agent._ears["ok"] = True; self.report()
        agent._farida_hb_in("cam:on,mdl:ok,here:1", "sil:0,wake:idle,mut:0.0,hear:4/0"); q("now=0000-face"); self.assertEqual(self.ins()["now"]["mic"], 1); self.assertEqual(self.probs(), {})
        q("now=0000-face&mic=1"); self.assertEqual(self.ins()["now"]["mic"], 0); self.assertEqual(self.probs(), {})                     # his own touch a moment ago: the button on his phone says it, it is no problem yet
        for k in agent._fprob["seen"]: agent._fprob["seen"][k] -= 400
        x = self.probs()["shut"]; self.assertEqual((x["ok"], x["need"], x["ic"]), (False, True, "mic"))
        agent._farida_hb_in("cam:on,mdl:ok,here:1", "sil:0,wake:idle,mut:1.1.183,hear:0/0"); x = self.probs()["shut"]; self.assertIn("3 ساعات", x["s"]); self.assertNotRegex(x["t"] + x["s"], r"[A-Za-z]{3,}")
        a = self.ctl_op({"op": "farida_act", "cmd": "mic_on"})["farida_act"]; self.assertEqual(q("now=0000-face&mic=1")["act"], a["id"])  # opened from his phone, named in the answer to her next question
        self.assertNotIn("act", q(f"now=0000-face&act={a['id']}")); agent._farida_hbt["t"] -= 60; self.assertEqual(self.ins()["now"]["mic"], 1); x = self.probs()["shut"]; self.assertEqual((x["ok"], x["s"]), (True, "المايك اتفتح ورجعت تسمع."))
        self.assertIn('"mic_off"', agent.farida_cmd("mic off")); self.assertIn('"mic_on"', agent.farida_cmd("mic on"))
        # an older build says it with her heartbeat only
        agent._fnow.update(t=0.0, v=None, mic=0); agent._farida_hb_in("here:1", "sil:0,wake:idle,mut:1.1"); self.assertEqual(self.ins()["now"]["mic"], 0); agent._farida_hb_in("here:1", "sil:0,wake:idle,mut:0.2"); self.assertEqual(self.ins()["now"]["mic"], 1)

    def test_a_mic_that_gives_nothing_is_said(self):
        """open, somebody in front of her, and not even the room's hum comes for half an hour; a quiet room, an empty one, a closed mic or a gap in her heartbeats is no alarm"""
        agent._ears["ok"] = True; self.report(); hb = lambda h, vf=-60, here=1, mut="0.0", plc="home", why="-": agent._farida_hb_in(f"cam:on,mdl:ok,here:{here}", f"sil:0,wake:idle,off:0,why:{why},mut:{mut},hear:{h},vf:{vf},plc:{plc}")
        def later(s=1900): agent._fquiet["t"] -= s
        hb("0/0"); hb("0/0"); self.assertNotIn("nohear", self.probs()); later(); hb("0/0"); x = self.probs()["nohear"]; self.assertEqual((x["ok"], x["need"], x["ic"]), (False, True, "ear"))
        hb("1/0", -52); self.assertTrue(self.probs()["nohear"]["ok"])                                                                 # a word came
        hb("4/0", -100); hb("4/0", -100); later(); hb("4/0", -100); self.assertFalse(self.probs()["nohear"]["ok"]); hb("4/0", -51)    # digital zeros are no room either
        for kw in ({"vf": -54}, {"here": 0}, {"mut": "1.1.5"}, {"plc": "away"}): agent._fprob["ok"].clear(); hb("4/0", **kw); hb("4/0", **kw); later(); hb("4/0", **kw); self.assertNotIn("nohear", self.probs(), kw)   # he reads quietly; nobody there; closed by hand; out of the house
        hb("0/0"); hb("0/0"); agent._fquiet["at"] -= 5000; later(5000); hb("0/0"); self.assertNotIn("nohear", self.probs())           # her heartbeats stopped meanwhile: it starts again
        hb("0/0", why="nokey"); later(); hb("0/0", why="nokey"); agent._fprob["seen"]["key"] = 1; self.assertIn("key", self.probs()); self.assertNotIn("nohear", self.probs())   # the real reason only

    def test_problems_when_she_is_not_heard(self):
        agent._ears["ok"] = True; agent._farida_hb_in("cam:on,mdl:ok", "sil:0,wake:idle"); self.report(bat="55"); now = time.time()
        old = dict(agent._fasked); self.addCleanup(lambda: (agent._fasked.clear(), agent._fasked.update(old)))
        def silent(s): agent._fasked.clear(); agent._fasked["/farida/events"] = time.time() - s
        silent(200); self.assertEqual(self.probs(), {})
        silent(1200); x = self.probs()["gone"]; self.assertEqual((x["ok"], x["need"], x["ic"]), (False, True, "net")); self.assertIn("20 دقيقة", x["s"]); self.assertLess(abs(x["at"] - (now - 1200)), 5)
        self.req("/farida/events?since=0"); x = self.probs()["gone"]; self.assertTrue(x["ok"]); self.assertIn("ورجع", x["s"])
        agent._fprob["ok"].clear(); silent(900); self.req("/farida/events?since=0"); self.assertTrue(self.probs()["gone"]["ok"])   # nobody looked meanwhile: said all the same
        self.report(bat="9", chg="0"); silent(4000); x = self.probs()["gone"]; self.assertEqual(x["ic"], "battery"); self.assertIn("9٪", x["s"])
        self.report(on="0"); agent._fprob["ok"].clear(); agent._fprob["open"].clear(); silent(4000); self.assertEqual(self.probs(), {})          # he put its screen off: its Wi-Fi may sleep
        self.report("closed by him (kill switch): home off, autotap off"); silent(60); x = self.probs()["closed"]; self.assertIn("أيقونتها", x["s"])
        self.report("open again after the kill switch (his tap on her icon, closed 1 min)"); self.assertEqual([x for x in self.probs().values() if not x["ok"]], [])
        self.assertNotIn("closed", self.probs())                                         # his own doing: nothing «solved»

    def test_something_lies_on_her_glass(self):
        """build 94 (Dec 24): what rested on the glass kept her eyes shut and took every touch; she hears fingers in spite of it now, and he is told to take it away"""
        agent._ears["ok"] = True; self.report(bat="55")
        def hb(gls, sil="sil:0,wake:idle"): agent._farida_hb_in("cam:on,mdl:ok", sil + (",gls:" + gls if gls else "") + ",tap:12.3.2.1.busy")
        hb("1.20.lw.0.12"); self.assertNotIn("glass", self.probs())                    # a hand, for a moment
        hb("1.340.lw.4.12"); x = self.probs()["glass"]; self.assertEqual((x["ok"], x["need"], x["ic"]), (False, True, "app")); self.assertIn("6 دقايق", x["s"].replace("٦", "6")); self.assertIn("بتحس بلمساتكم", x["s"])
        hb("1.0.-.4.12"); x = self.probs().get("glass"); self.assertTrue(x is None or x["ok"])
        for odd in ("", "x", "1.x.y", "1"): hb(odd); self.assertFalse(any(k == "glass" and not v["ok"] for k, v in self.probs().items()), odd)
        self.report(on="0"); hb("1.900.lw.0.1"); self.assertFalse(any(k == "glass" and not v["ok"] for k, v in self.probs().items()))   # its screen is off: nothing to say
        self.assertEqual([k for k in ("gls", "tap", "hid", "ck") if k not in agent._FARIDA_TK], [])

    def test_today_numbers_are_the_right_ones(self):
        agent._farida_hb_in("", "ses:261,dbt:4.2.1,lat:900.-1.2837"); i = self.ins()
        self.assertEqual((i["names"], i["real_talks"], i["reply_ms"]), ({"sure": 4, "not_hers": 2, "unsure": 1}, None, 2837))
        agent._farida_hb_in("", "ses:261,dbt:4.2.1,day:14.96.11.3.2"); i = self.ins()     # build 78: counted by day on the tablet
        self.assertEqual((i["names"], i["real_talks"], i["answers"]), ({"sure": 11, "not_hers": 3, "unsure": 2}, 14, 96))

    # -- Dec 23 («الاولاد بيعدوا من قدام التابلت و مع ذلك فريده مش بتنادي عليهم»): who is a child --
    def test_who_is_a_child(self):
        for t, want in (("بنتي عندها 5 سنين", (1, 1)), ("ابني ٩ سنين", (1, 0)), ("ابن اختي عنده تسع سنين", (1, 0)), ("بنت اختي في الحضانة", (1, 1)), ("بنتي الكبيرة عندها 19 سنة", (0, 1)), ("مراتي", (0, 1)), ("حماتي", (0, 1)),
                        ("ابني الصغير", (1, 0)), ("بنتي", (1, 1)), ("حفيدتي", (1, 1)), ("صاحبي من الشغل", (0, None)), ("", (None, None)), ("جارنا", (None, None)),
                        ("ابنتي", (1, 1)), ("ابنتي الصغيرة", (1, 1)), ("ابنة أخي عندها ٧ سنين", (1, 1)), ("ابنه الصغير", (None, 0)), ("دي ابنتي الكبيرة ٩ سنين", (1, 1))):   # (Dec 23: «ابنتي» was read as a boy)
            got = agent._kid_words(t); self.assertEqual(got[0], want[0], t)
            if want[1] is not None: self.assertEqual(got[1], want[1], t)
        # build 83: a girl was a boy for her: words about her family, not about her (made-up ones of the same kind)
        for t, g in (("بتلعب مع اخواتها، دلعها ميمو", 1), ("ابوها بيحبها أوي", 1), ("ولدت في ٢٠١٩ واسمها نونة", 1), ("أخوها عنده ٣ سنين وهي ٦", 1), ("بنتي وأخوها ابني", 1), ("ابنه اختي", 1), ("ابنه صغيره شقية", 1), ("ابنه الصغير", 0), ("بنتي الكبيرة، ابوها طارق وعنده شغل", 1),
                     ("ابني، أمه بتحبه وأخته بتلعب معاه", 0), ("دلعه ميزو وبيحب الكورة", 0), ("ولد شقي أوي", 0), ("ابن اختي عنده تسع سنين", 0), ("عنده ٥ سنين", 0), ("طفلة عندها ٥ سنين", 1), ("بتحب الرسم وبتخاف من الضلمة", 1), ("جارنا في الدور التاني", None), ("في المدرسة سنه تالته", None),
                     # (Fable read the first rule, Dec 23: each of these had come out wrong)
                     ("حبيبة بابا", 1), ("حبيب ماما", 0), ("روح قلب ماما", None), ("ده اخو بنتي", 0), ("اخت ابني الصغيرة", 1), ("صاحب بنتي", 0), ("زميلة ابني في المدرسة", 1), ("صاحبة بنتي", 1), ("زميل ابني", 0),
                     ("عندها اخ اسمه ميزو بيحب الكورة وبيلعب وبيروح النادي", 1), ("عنده أخت بتحب الرسم وبتلعب وبتروح النادي", 0), ("الصغيرة", 1), ("الصغير", 0), ("اصغر واحدة", 1), ("اكبر واحد", 0), ("ابنه شقي", 0), ("بيحب بنت خالته وبيلعب معاها", 0), ("ساكنين في بيت كبير", None), ("مع بنتي في الفصل", None)):
            self.assertEqual(agent._kid_words(t)[1], g, t)
        # Dec 25: his little girl was a GROWN MAN for the house: his words about her began with her father («بابا دلعها …»); her voice could never get her name, and she was no child for the games
        # (made-up words of the same kind). A grown-up's word says «grown» only when it says who the person IS
        for t, want in (("بابا دلعها ميمو بتحب الرسم بتحب القطط عنده صبر", (None, 1)), ("بابا بيدلعها ميمو، بتحب الرسم وبتحب اللعب", (None, 1)), ("بتحب بابا وماما", (None, 1)), ("حبيبة بابا", (None, 1)), ("بنتي حبيبة بابا", (1, 1)),
                        ("بتروح مع ماما النادي", (None, 1)), ("بابا بيحبها أوي", (None, 1)), ("ماما بتحبه وبيلعب معاها", (None, 0)), ("ماما بتحبه وبتلعب معاه", (None, None)), ("ابني، ماما بتحبه", (1, 0)), ("جدو بيحبه", (None, 0)), ("ماما دلعه ميزو وبيحب الكورة", (None, 0)),
                        # … and who IS a grown-up stays one
                        ("بابا", (0, 0)), ("ماما", (0, 1)), ("ماما، بتحب الطبيخ", (0, 1)), ("بابا بيحب الكورة", (0, 0)), ("مراتي اسمها سوسو", (0, 1)), ("مراتي دلعها سوسو", (0, 1)), ("زميلي في الشغل", (0, 0)), ("بابا بتاع نونة", (0, 0)),
                        ("جوزي وبيحب السفر", (0, 0)), ("تيته بتحب الورد", (0, 1)), ("ابن عمي", (0, 0)), ("مرات ابني", (0, 1))):
            self.assertEqual(agent._kid_words(t), want, t)
        ppl = [self.person("p1", "سامي تجربة", "owner"), dict(self.person("p2", "نونة تجربة", "family"), who="بنتي عندها 6 سنين"), self.person("p3", "ميزو تجربة", "family"), self.person("p4", "عمر تجربة", "family")]
        self.assertEqual(self.req("/farida/people", ppl, method="PUT")[0], 200)
        self.assertEqual(agent._farida_mind_view()["kids"], {"p2": [1, 1], "p3": [None, None], "p4": [None, None]})   # never the owner
        agent._farida_conf_write({**agent._farida_conf(), "key": GEMINI}); agent._mind.pop("ages_at", None); asked = []
        def gem(prompt, schema):
            asked.append(prompt); return {"people": [{"id": "p3", "age": "child", "sex": "boy"}, {"id": "p4", "age": "adult", "sex": "boy"}, {"id": "p1", "age": "child", "sex": "boy"}, {"id": "zz", "age": "child", "sex": "girl"}]}
        with mock.patch.object(agent, "_gem_json", side_effect=gem):
            self.assertIn("2 of 2", agent.mind_ages()); self.assertNotIn("نونة", asked[0]); self.assertIn("ميزو", asked[0])   # only who isn't known yet
            self.assertEqual(agent.mind_ages(force=True), "")                              # nothing new known: not asked again
        k = self.req("/farida/mind.json")[1]["kids"]; self.assertEqual(k, {"p2": [1, 1], "p3": [1, 0], "p4": [0, 0]})
        st = json.dumps(agent._mind_state(), ensure_ascii=False); self.assertIn("child girl (his words)", st); self.assertIn("child boy (digest)", st)
        self.assertNotIn("نونة", st); self.assertFalse(any("نونة" in d or "ميزو" in d for d in self.diag))   # flags and ids only
        # his words come later: they win over the digest's
        ppl[3]["who"] = "ابني الصغير"; ppl[2]["who"] = "ابن خالتي، متجوز"
        self.req("/farida/people", ppl, method="PUT"); k = agent._farida_mind_view()["kids"]; self.assertEqual((k["p4"], k["p3"][0]), ([1, 0], 0))

    def test_she_is_told_who_is_a_girl(self):
        ppl = [self.person("p1aaaa", "سامي تجربة", "owner"), dict(self.person("p2aaaa", "نونة تجربة", "family"), who="ابن اختي عنده 7 سنين"), dict(self.person("p3aaaa", "زيزي تجربة", "family"), who="بنتي عندها 7 سنين")]
        self.assertEqual(self.req("/farida/people", ppl, method="PUT")[0], 200); kids = lambda: agent._farida_mind_view()["kids"]
        self.assertEqual(kids(), {"p2aaaa": [1, 0], "p3aaaa": [1, 1]}); out = json.loads(agent.farida_cmd("kid")); self.assertEqual(out, {"p2aaaa": "child boy (his words) · ابن عنده", "p3aaaa": "child girl (his words) · بنتي عندها"})
        self.assertIn("child girl (told)", agent.farida_cmd("kid p2aaaa=girl")); self.assertEqual(kids()["p2aaaa"], [1, 1]); self.assertIn("grown girl (told)", agent.farida_cmd("kid نونة تجربة=grown")); self.assertEqual(kids()["p2aaaa"], [0, 1])
        self.assertIn("child boy (his words)", agent.farida_cmd("kid p2aaaa=-")); self.assertIn("0 people", agent.farida_cmd("kid zz=girl")); self.assertIn("girl, boy", agent.farida_cmd("kid p2aaaa=cat")); self.assertNotIn("نونة", agent.farida_cmd("kid") + " ".join(self.diag))

    # -- Dec 26 («بنته الكبيرة واحدة كبيرة تينيجر عندها 12-13 سنة وفي جريد 6 … ماتكلمهاش كطفلة»): a big one of the house (made-up names) --
    def test_a_big_one_is_no_small_child(self):
        for t, want in (("بنتي الكبيرة عندها 12-13 سنة وفي جريد 6", 1), ("عندها ١٢ سنة", 1), ("في الصف السادس", 1), ("grade 6", 1), ("تينيجر وبتحب الالغاز", 1), ("في اعدادي", 1),
                        ("بنتي في كي جي 2", 0), ("عندها 5 سنين", 0), ("ابني ٩ سنين", 0), ("بنتي الصغيرة", None), ("", None), ("سنة اولي", 0)):
            self.assertEqual(agent._kid_big(t), want, t)
        ppl = [self.person("p1aaaa", "سامي تجربة", "owner"), dict(self.person("p2aaaa", "نونة تجربة", "family"), who="بنتي في كي جي 2"),
               dict(self.person("p3aaaa", "زيزي تجربة", "family"), who="بنتي الكبيرة عندها 12 سنة"), dict(self.person("p4aaaa", "لولي تجربة", "family"), who="بنت اختي")]
        self.assertEqual(self.req("/farida/people", ppl, method="PUT")[0], 200); kids = lambda: agent._farida_mind_view()["kids"]
        self.assertEqual(kids()["p3aaaa"], [1, 1, 3]); self.assertEqual(kids()["p2aaaa"][:2], [1, 1]); self.assertNotIn(3, kids()["p2aaaa"])   # (a KG one stays small)
        self.assertNotIn(3, kids()["p4aaaa"])
        self.assertIn("teen", agent.farida_cmd("kid p4aaaa=teen")); self.assertEqual(kids()["p4aaaa"], [1, 1, 3])   # told: a big one
        self.assertIn("· teen", agent.farida_cmd("kid")); self.assertNotIn("لولي", agent.farida_cmd("kid"))
        agent.farida_cmd("kid p4aaaa=small"); self.assertEqual(kids()["p4aaaa"], [1, 1])
        agent.farida_cmd("kid p3aaaa=kg2"); self.assertEqual(kids()["p3aaaa"], [1, 1, 2])   # a KG year told beats her age
        agent.farida_cmd("kid p3aaaa=teen"); self.assertEqual(kids()["p3aaaa"], [1, 1, 3])

    def test_a_pet_name_is_one_childs(self):
        ppl = [self.person("p1aaaa", "سامي تجربة", "owner"), dict(self.person("p2aaaa", "نونة تجربة", "family"), who="بنتي الصغيرة، دلعها ميمو"), dict(self.person("p3aaaa", "زيزي تجربة", "family"), who="بنتي عندها 7 سنين"), self.person("p4aaaa", "عمر تجربة", "family")]
        self.assertEqual(self.req("/farida/people", ppl, method="PUT")[0], 200)
        s = agent._mind_store(); s["people"] = {"p2aaaa": {"facts": [{"t": "بتحب الرسم", "at": 1, "n": 1, "src": "talk"}], "bond": ["بتناديها ميمو وبتضحك"], "ask": []},
                                                "p3aaaa": {"facts": [{"t": "بتحب ميمو أختها وبتلعب مع ميمو", "at": 1, "n": 1, "src": "talk"}, {"t": "بتحب تتنادى ميمو", "at": 1, "n": 1, "src": "talk"}], "bond": ["بنهزر وأقولها يا ميمو", "بتحب الفوازير"], "ask": []}}
        v = agent._farida_mind_view(); self.assertEqual(v["nicks"], {"p2aaaa": "ميمو"})      # his own words about her
        self.assertEqual((v["people"]["p2aaaa"]["bond"], v["people"]["p3aaaa"]["bond"]), (["بتناديها ميمو وبتضحك"], ["بتحب الفوازير"]))   # the other girl is never called by it
        self.assertEqual(v["people"]["p3aaaa"]["facts"], ["بتحب ميمو أختها وبتلعب مع ميمو"])    # playing with her sister stays
        out = agent.farida_cmd("nick زيزي تجربة=زوزو"); self.assertEqual(json.loads(out), {"with": ["p2aaaa", "p3aaaa"], "his_words": ["p2aaaa"], "held_back": {"p3aaaa": 2}})
        self.assertEqual(agent._farida_mind_view()["nicks"], {"p2aaaa": "ميمو", "p3aaaa": "زوزو"}); self.assertNotIn("زوزو", out + " ".join(self.diag)); self.assertNotIn("زيزي", out + " ".join(self.diag))
        p = agent._mind_prompt([], []); self.assertIn("(pet name, only theirs: زوزو)", p); self.assertNotIn("يا ميمو", p)
        self.assertIn("0 people", agent.farida_cmd("nick حد تاني=لولو")); self.assertIn("Arabic", agent.farida_cmd("nick p3aaaa=<b>x"))
        agent.farida_cmd("nick p3aaaa=-"); self.assertEqual(agent._farida_mind_view()["nicks"], {"p2aaaa": "ميمو"}); self.assertEqual(json.loads(agent.farida_cmd("nick"))["with"], ["p2aaaa"])
        for t, w in (("دلعها كوكو أوي", "كوكو"), ("بنتي وبنناديها يا سوسو", "سوسو"), ("اسم الدلع: «بوبي»", "بوبي"), ("بدلعها كتير", ""), ("بنقولها يا توتا", "توتا"), ("بتحب الدلع أوي", ""), ("بحب أدلعها", ""), ("", "")):
            self.assertEqual(agent._nick_of("x", {"who": t, "how": ""}, {}), w, t)

    def test_the_digest_says_who_is_a_child(self):
        self.mind_people(); self.req("/farida/talk", {"who": ["p2"], "lines": [{"r": "he", "t": "أنا في الحضانة"}]})
        with mock.patch.object(agent, "_gem_json", return_value={"people": [{"id": "p2", "add": [], "drop": [], "bond": [], "ask": [], "age": "child", "sex": "girl"}, {"id": "p1", "add": [], "drop": [], "bond": [], "ask": [], "age": "adult", "sex": "boy"}]}):
            agent.mind_digest(force=True)
        self.assertEqual(agent._farida_mind_view()["kids"], {"p2": [1, 1]})

    # -- Dec 23: a child chose a film: the TV's Plex opened its page and never played it --
    def test_a_film_plays_in_vlc_when_plex_only_opens_its_page(self):
        item = {"key": "11", "title": "Moana", "type": "movie"}; meta = {"MediaContainer": {"Metadata": [{"ratingKey": "11", "Media": [{"Part": [{"key": "/library/parts/7/1/film.mkv"}]}]}]}}
        plex, said = [], []; agent._kid_go.update(key="", res="", at=0.0); agent._kid_go.pop("no_plex", None); now_play = {"p": "org.videolan.vlc"}
        def tv(*a, t=20): said.append(a); return {"playing": now_play["p"], "status": "on", "focus": "com.plexapp.android/x"}.get(a[0], "")
        with mock.patch.object(agent, "_kids_all", return_value=[item]), mock.patch.object(agent, "_plex_conf", return_value={"base": "http://127.0.0.1:32400", "token": "TKN", "mid": "m"}), \
             mock.patch.object(agent, "_plex_get", lambda *a, **k: json.dumps(meta)), mock.patch.object(agent, "_clips_url", return_value="http://10.0.0.2:8973"), mock.patch.object(agent, "_live_pid", return_value=None), \
             mock.patch.object(agent, "plex_resume", lambda rk, o=0: plex.append(rk) or "فتحت صفحته في Plex على التلفزيون بس ما اشتغلش، دوس تشغيل"), mock.patch.object(agent, "tv", tv), \
             mock.patch.object(agent, "clips_his_tv", lambda w: None), mock.patch.object(agent, "house_event", lambda *a: None), mock.patch.object(agent.time, "sleep", lambda s: None):
            self.assertTrue(agent._farida_kid_play("11").startswith("✓")); link = next(a[1] for a in said if a[0] == "clip")
            self.assertRegex(link, r"^http://10\.0\.0\.2:8973/farida/film/[0-9a-f]{32}$"); self.assertNotIn("TKN", str(said))     # Plex's key is never in an order to the TV
            c = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5); c.request("GET", link[len("http://10.0.0.2:8973"):]); r = c.getresponse()
            self.assertEqual((r.status, r.getheader("Location")), (302, "http://10.0.0.2:32400/library/parts/7/1/film.mkv?X-Plex-Token=TKN")); c.close()
            self.assertEqual(self.req("/farida/film/" + "0" * 32)[0], 404)                 # not a link of ours
            self.assertTrue(agent._farida_kid_play("11").startswith("✓")); self.assertEqual(plex, ["11"])   # today: not that minute in Plex again
            now_play["p"] = ""; agent._kid_go.pop("no_plex"); self.assertIn("ما اشتغلش", agent._farida_kid_play("11"))   # VLC didn't either: the truth
        agent._kid_go.update(key="", res="", at=0.0); agent._kid_go.pop("no_plex", None)

    # -- 24.10 (Dec 21): his phone sees a person's look pictures and removes one --
    def test_move_a_look_to_the_right_person(self):
        # 24.17 «اعمل move لصوره من شخص لشخص تاني صح»: out of the wrong one (drop), into the right one (got) until the
        # tablet has it; a tablet backup before that never loses it; the last look stays
        p = self.person("p1", "سامي تجربة", "guest", 3, []); p["lk"] = ["la1", "la2", "la3"]
        q = self.person("p2", "عمر تجربة", "guest", 2, []); q["lk"] = ["lb1", "lb2"]
        self.assertEqual(self.req("/farida/people", [p, q], method="PUT")[0], 200)
        self.assertIn("error", self.ctl_op({"op": "farida_pic_move", "id": "p1", "k": "la2", "to": "p2"}, lan=False))
        r = self.ctl_op({"op": "farida_pic_move", "id": "p1", "k": "la2", "to": "p2"})
        self.assertIn("اتنقلت", r["result"]); self.assertEqual([x["k"] for x in r["farida_pics"]["pics"]], ["la1", "la3"])
        lst = {x["id"]: x for x in agent._farida_people()}
        e2 = p["emb"][1]
        self.assertEqual((lst["p1"]["lk"], lst["p1"]["drop"], lst["p2"]["lk"], lst["p2"]["got"][0]["k"]), (["la1", "la3"], ["la2"], ["lb1", "lb2", "la2"], "la2"))
        self.req("/farida/people", [p, q], method="PUT")   # the tablet's old copy: la2 still with p1, not yet with p2
        lst = {x["id"]: x for x in agent._farida_people()}
        self.assertEqual((lst["p1"]["lk"], lst["p2"]["lk"]), (["la1", "la3"], ["lb1", "lb2", "la2"]))
        q2 = dict(q, emb=q["emb"] + [e2], lk=["lb1", "lb2", "la2"]); p2 = dict(p, emb=[p["emb"][0], p["emb"][2]], lk=["la1", "la3"])
        self.req("/farida/people", [p2, q2], method="PUT")   # the tablet has it now: `got` is done
        self.assertNotIn("got", {x["id"]: x for x in agent._farida_people()}["p2"])
        self.assertIn("error", self.ctl_op({"op": "farida_pic_move", "id": "p1", "k": "la1", "to": "p1"}))
        self.ctl_op({"op": "farida_pic_move", "id": "p1", "k": "la1", "to": "p2"})
        self.assertIn("error", self.ctl_op({"op": "farida_pic_move", "id": "p1", "k": "la3", "to": "p2"}))   # the last look

    def test_learn_a_face_from_his_phone(self):
        # 24.15: «زرار عند الشخصيه ادوس عليه عشان فريده تتعرف علي وش الشخص»: someone new (name + his words) or someone she
        # knows goes to conf.meet for the tablet; Wi-Fi only; never the owner; a phone settings save keeps it
        self.assertIn("error", self.ctl_op({"op": "farida_learn", "name": "سلمى"}, lan=False))
        a = self.ctl_op({"op": "farida_learn", "name": "سلمى", "who": "بنت أخته", "how": "بهزار", "role": "family"})
        self.assertIn("سلمى", a["result"])
        m = agent._farida_conf()["meet"]
        # 24.20 («شيل الوجه من شروط الاضافه»): she is on the list at once, no face needed
        self.assertTrue(m["id"].startswith("ph"))
        self.assertEqual((m["name"], m["who"], m["how"], m["role"]), ("سلمى", "بنت أخته", "بهزار", "family"))
        v = [x for x in a["farida_people"] if x["id"] == m["id"]]
        self.assertEqual((len(v), v[0]["name"], v[0]["pics"], v[0]["role"]), (1, "سلمى", 0, "family"))
        sid = m["id"]
        self.ctl_op({"op": "farida_learn", "name": "سلمى"})   # the same name again: the same person
        self.assertEqual(sum(x.get("name") == "سلمى" for x in agent._farida_people()), 1)
        self.assertIn("error", self.ctl_op({"op": "farida_learn", "name": " "}))
        self.assertIn("error", self.ctl_op({"op": "farida_learn", "id": "nobody"}))
        p = self.person("p9", "عمر تجربة", "guest", 3, []); o = self.person("o1", "طارق", "owner", 3, [])
        self.assertEqual(self.req("/farida/people", [p, o], method="PUT")[0], 200)   # a tablet backup without her yet
        self.assertIn(sid, [x["id"] for x in agent._farida_people()])
        s = dict(self.person(sid, "سلمى", "family", 0, []), emb=[])
        self.assertEqual(self.req("/farida/people", [p, o, s], method="PUT")[0], 200)   # the tablet has her now
        self.assertFalse([x for x in agent._farida_people() if x.get("ph")])
        self.ctl_op({"op": "farida_forget", "id": sid}); self.assertEqual(self.req("/farida/people", [p, o], method="PUT")[0], 200)
        self.assertNotIn(sid, [x["id"] for x in agent._farida_people()])
        self.ctl_op({"op": "farida_learn", "id": "p9"}); self.assertEqual(agent._farida_conf()["meet"]["id"], "p9")
        self.assertIn("error", self.ctl_op({"op": "farida_learn", "id": "o1"}))
        agent._farida_conf_set({"key": "AIzaTESTKEY0000", "voice": "Kore"})
        self.assertEqual(agent._farida_conf()["meet"]["id"], "p9")

    def test_kids_from_plex_list_pictures_play(self):
        # 24.11: his Plex's children's films for her (genre / rating / a kids library), posters, pictures, one played on the TV
        from unittest import mock
        secs = {"MediaContainer": {"Directory": [{"key": "1", "type": "movie", "title": "Movies"}, {"key": "2", "type": "show", "title": "كرتون"}, {"key": "3", "type": "artist", "title": "Music"}]}}
        lib = {"1": [{"ratingKey": 11, "title": "Moana", "year": 2016, "Genre": [{"tag": "Animation"}], "thumb": "/t/11", "art": "/a/11"},
                     {"ratingKey": 14, "title": "Heat", "year": 1995, "Genre": [{"tag": "Crime"}], "contentRating": "R", "thumb": "/t/14"},
                     {"ratingKey": 15, "title": "Paddington", "year": 2014, "contentRating": "PG", "thumb": "/t/15"}],
               "2": [{"ratingKey": 12, "title": "Bluey", "year": 2018, "thumb": "/t/12", "art": "/a/12"}]}
        eps = {"MediaContainer": {"Metadata": [{"ratingKey": 121, "viewCount": 1, "thumb": "/e/1"}, {"ratingKey": 122, "thumb": "/e/2"}]}}
        calls = []
        def get(base, path, t=10, method="GET", raw=False):
            calls.append(path)
            if raw: return b"\xff\xd8" + b"j" * 50
            if path == "/library/sections": return json.dumps(secs)
            if path.startswith("/library/sections/"): return json.dumps({"MediaContainer": {"Metadata": lib[path.split("/")[3]]}})
            if path.endswith("/allLeaves"): return json.dumps(eps)
            raise AssertionError(path)
        played, ev = [], []
        agent._kids.update(at=0.0, list=[], posters={})
        with mock.patch.object(agent, "_plex_conf", return_value={"base": "http://plex"}), mock.patch.object(agent, "_plex_get", get), \
             mock.patch.object(agent, "plex_resume", lambda rk, o=0: played.append(rk) or "✓ شغال"), \
             mock.patch.object(agent, "clips_his_tv", lambda w: ev.append(w)), mock.patch.object(agent, "house_event", lambda *a: None), \
             mock.patch.object(agent, "_live_pid", return_value=None):
            a = self.ctl_op({"op": "farida_kids"}, lan=False)["farida_kids"]          # her tablet (not the phone's Wi-Fi guard)
            self.assertEqual(sorted(x["title"] for x in a), ["Bluey", "Moana", "Paddington"])  # «Heat» (R, crime) isn't for them
            self.assertTrue(all(x["img"].startswith("data:image/jpeg;base64,") for x in a))
            self.assertEqual([x["title"] for x in self.ctl_op({"op": "farida_kids", "q": "موانا"})["farida_kids"]], [])
            self.assertEqual([x["title"] for x in self.ctl_op({"op": "farida_kids", "q": "blu"})["farida_kids"]], ["Bluey"])
            self.assertEqual(len(self.ctl_op({"op": "farida_kids", "random": True, "n": 2})["farida_kids"]), 2)
            n = len([c for c in calls if c == "/library/sections"]); self.assertEqual(n, 1)         # the list stays in RAM
            p = self.ctl_op({"op": "farida_kid_pics", "key": "12"})["farida_kid_pics"]
            self.assertEqual((p["title"], len(p["pics"])), ("Bluey", 4))
            self.assertIn("error", self.ctl_op({"op": "farida_kid_pics", "key": "99"}))
            r = self.ctl_op({"op": "farida_kid_play", "key": "12"})                  # a show: its next unwatched episode
            self.assertEqual((r["ok"], played, ev), (True, ["122"], ["tv_resume"]))
            self.ctl_op({"op": "farida_kid_play", "key": "11"}); self.assertEqual(played[-1], "11")
            self.assertFalse(self.ctl_op({"op": "farida_kid_play", "key": "99"})["ok"])
            # Dec 23: a child tapped one poster 27 times in 50 s: one order to the TV, everybody the same answer; the last other one chosen is opened after it
            played.clear(); agent._kid_go.update(key="", res="", at=0.0); res, ok = [], {"r": "✓ شغال"}
            with mock.patch.object(agent, "plex_resume", lambda rk, o=0: (time.sleep(.25), played.append(rk), ok["r"])[2]):
                def tap(k): res.append((k, agent.farida_kid_play(k)))
                th = [threading.Thread(target=tap, args=("11",)) for _ in range(9)]; [t.start() for t in th]; time.sleep(.05)
                th += [threading.Thread(target=tap, args=(k,)) for k in ("13", "12")]; th[-2].start(); time.sleep(.02); th[-1].start(); [t.join(5) for t in th]
                self.assertEqual(played, ["11", "122"]); self.assertEqual([r for k, r in res if k == "11"], ["✓ شغال"] * 9)
                ok["r"] = "فتحت صفحته في Plex على التلفزيون بس ما اشتغلش، دوس تشغيل"; time.sleep(.01); agent._kid_go["at"] = 0.0
                agent.farida_kid_play("11"); agent.farida_kid_play("11"); self.assertEqual(played, ["11", "122", "11", "11"])   # it didn't play: another tap tries again
            agent._kid_go.update(key="", res="", at=0.0)
        agent._kids.update(at=0.0, list=[], posters={})

    def test_look_pictures_of_looks_let_go_are_swept(self):
        # Dec 22 («ملقطش ليا غير صوره واحده»): his 24 looks reach the NAS; a picture no look holds any more goes (once / 6 h)
        p = self.person("p1", "سامي تجربة", "owner", 24, []); p["lk"] = ["lk%d" % i for i in range(24)]
        self.assertEqual(self.req("/farida/people", [p], method="PUT")[0], 200)
        self.assertEqual(len(agent._farida_people()[0]["emb"]), 24)
        os.makedirs(agent.FARIDA_PICS, exist_ok=True)
        old = time.time() - 4 * 86400
        for k in ("lk3", "gone1", "gone2", "fresh"):
            f = os.path.join(agent.FARIDA_PICS, k + ".jpg"); open(f, "wb").write(b"\xff\xd8\xff")
            if k != "fresh": os.utime(f, (old, old))
        dayold = os.path.join(agent.FARIDA_PICS, "dayold.jpg"); open(dayold, "wb").write(b"\xff\xd8\xff"); os.utime(dayold, (time.time() - 86400,) * 2)
        agent._pic_sweep["t"] = 0.0
        self.assertEqual(agent._farida_pics_sweep(), 2)
        self.assertEqual(sorted(os.listdir(agent.FARIDA_PICS)), ["dayold.jpg", "fresh.jpg", "lk3.jpg"])   # a day old: kept (3 days)
        pk = agent._farida_people_pk()[0]["pk"]; self.assertEqual(pk, ["lk3"])   # the tablet learns which looks have a picture
        self.assertEqual(agent._farida_pics_sweep(), 0)   # not again for 6 h

    def test_phone_icon_is_the_most_used_looks_picture(self):
        # Dec 22 («اكتر صوره واخده match للشخصيه … تبقي هيا صوره بروفايل الشخص ده»): bk's first pictured look is the icon
        import subprocess as sp, base64 as b64
        os.makedirs(agent.FARIDA_PICS, exist_ok=True)
        for k, col in (("lb1", "red"), ("lb2", "blue")):
            sp.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "color=c=%s:s=192x192" % col, "-frames:v", "1",
                    os.path.join(agent.FARIDA_PICS, k + ".jpg")], check=True)
        p = self.person("p1", "سامي تجربة", "guest", 3, []); p["lk"] = ["lb0", "lb1", "lb2"]; p["bk"] = ["lb0", "lb2", "lb1", "zz9"]
        self.assertEqual(self.req("/farida/people", [p], method="PUT")[0], 200)
        self.assertEqual(agent._farida_people()[0]["bk"], ["lb0", "lb2", "lb1"])   # only its own looks
        agent._ficon.clear()
        ic = agent._farida_people_view()[0]["icon"]
        raw = b64.b64decode(ic); self.assertEqual(raw[:3], b"\xff\xd8\xff"); self.assertLessEqual(len(ic), agent.FARIDA_ICON_MAX)
        self.assertEqual(ic, agent._farida_pic_icon("lb2"))   # lb0 has no picture: the next most used, lb2
        p2 = dict(p); p2.pop("bk")   # an older tablet (no bk): the first look with its picture
        self.assertEqual(self.req("/farida/people", [p2], method="PUT")[0], 200)
        self.assertEqual(agent._farida_people_view()[0]["icon"], agent._farida_pic_icon("lb1"))
        with mock.patch.object(agent, "FARIDA_EMB_N", 300): self.assertEqual(self.req("/farida/people", [self.person("p1", "سامي تجربة", "owner", 300, [])], method="PUT")[0], 200)

    def test_look_pictures_the_least_useful_first_and_the_order_stays_while_he_clears(self):
        # Dec 28 («نسبه تعرف فريده منها عالشخصيه كام فالميه و رتبهم من النسب الاقل للاعلي»)
        import random
        r = random.Random(3); base = [r.gauss(0, .1) for _ in range(128)]; near = lambda n: [round(b + r.gauss(0, n), 4) for b in base]
        p = self.person("p1", "سامي تجربة", "guest", 60, []); p["lk"] = ["lg%02d" % i for i in range(60)]; p["emb"] = [near(.03 if i % 10 else .5) for i in range(60)]
        self.assertEqual(self.req("/farida/people", [p], method="PUT")[0], 200)
        a = self.ctl_op({"op": "farida_pics", "id": "p1"})["farida_pics"]["pics"]; pc = [x["pct"] for x in a]
        self.assertEqual(pc, sorted(pc)); self.assertEqual({x["k"] for x in a[:6]}, {"lg%02d" % i for i in range(0, 60, 10)}); self.assertGreater(pc[-1], 60)
        keys = [x["k"] for x in a]
        for _ in range(45):   # more than 40 in one go, each time the third on the screen: never another picture
            b = self.ctl_op({"op": "farida_pic_del", "id": "p1", "k": keys.pop(2)})["farida_pics"]["pics"]; self.assertEqual([x["k"] for x in b], keys)
        self.assertEqual(self.req("/farida/people", [p], method="PUT")[0], 200)   # the tablet's old backup brings none of the 45 back
        self.assertEqual(sorted(agent._farida_people()[0]["lk"]), sorted(keys))

    def test_look_pictures_like_somebody_else_first_and_never_all_empty(self):
        # Dec 28 («خلي اول صور تبقي اللي شبه حد تاني عشان ننقلها و بعد كده من الاقل للاكبر», «سعات الصور مش بتبقي ظاهره»)
        import base64 as b64
        ic = b64.b64encode(b"\xff\xd8\xff\xe0" + b"y" * 200).decode(); jpg = b64.b64encode(b"\xff\xd8\xff\xe0" + b"x" * 300).decode()
        p = self.person("p1", "سامي تجربة", "guest", 5, []); p["lk"] = ["lk%d" % i for i in range(5)]; p["icon"] = ic
        self.assertEqual(self.req("/farida/people", [p, dict(self.person("p2", "منى تجربة", "family", 2, []), lk=["m0", "m1"])], method="PUT")[0], 200)
        sc = {"lk0": {"pct": 5, "like": ""}, "lk1": {"pct": 60, "like": "p2"}, "lk2": {"pct": 90, "like": ""}, "lk3": {"pct": 20, "like": "p2"}, "lk4": {"pct": None, "like": ""}}
        with mock.patch.object(agent.farida_looks, "scores", lambda *a, **k: sc):
            a = self.ctl_op({"op": "farida_pics", "id": "p1"})["farida_pics"]["pics"]
            self.assertEqual([x["k"] for x in a], ["lk3", "lk1", "lk0", "lk2", "lk4"]); self.assertEqual({x["img"] for x in a}, {ic})   # not one of them came: the small picture of that same moment
            self.assertEqual(self.req("/farida/pic", {"id": "p1", "k": "lk0", "img": jpg})[0], 200)
            a = self.ctl_op({"op": "farida_pics", "id": "p1"})["farida_pics"]["pics"]; self.assertEqual([x["img"] for x in a], [None, None, jpg, None, None])

    def test_look_pictures_list_and_remove(self):
        import base64 as b64
        jpg = b64.b64encode(b"\xff\xd8\xff\xe0" + b"x" * 300).decode()
        p = self.person("p1", "سامي تجربة", "guest", 3, []); p["lk"] = ["la1", "la2", "la3"]
        self.assertEqual(self.req("/farida/people", [p], method="PUT")[0], 200)
        self.assertEqual(agent._farida_people()[0]["lk"], ["la1", "la2", "la3"])
        for k in ("la1", "la2"): self.assertEqual(self.req("/farida/pic", {"id": "p1", "k": k, "at": 1, "img": jpg})[0], 200)
        self.assertEqual(self.req("/farida/pic", {"id": "p1", "k": "la1", "img": "bm90IGEganBn"})[0], 400)       # not a JPEG
        self.assertEqual(self.req("/farida/pic", {"id": "p1", "k": "../x", "img": jpg})[0], 400)                 # a bad key
        self.assertEqual(self.req("/farida/pic", {"id": "p1", "k": "la1", "img": jpg}, key=OTHER)[0], 403)      # not her
        self.assertEqual(oct(os.stat(os.path.join(agent.FARIDA_PICS, "la1.jpg")).st_mode & 0o777), "0o600")
        self.assertIn("error", self.ctl_op({"op": "farida_pics", "id": "p1"}, lan=False))
        a = self.ctl_op({"op": "farida_pics", "id": "p1"})["farida_pics"]
        self.assertEqual([(x["k"], bool(x["img"])) for x in a["pics"]], [("la1", True), ("la2", True), ("la3", False)])
        r = self.ctl_op({"op": "farida_pic_del", "id": "p1", "k": "la2"})
        self.assertEqual(r["result"], "✓ فريدة شالت الصورة دي")
        self.assertEqual([x["k"] for x in r["farida_pics"]["pics"]], ["la1", "la3"])
        self.assertFalse(os.path.exists(os.path.join(agent.FARIDA_PICS, "la2.jpg")))
        q = agent._farida_people()[0]; self.assertEqual((len(q["emb"]), q["lk"], q["drop"]), (2, ["la1", "la3"], ["la2"]))
        # the tablet's next backup still holds that look: it stays out; its picture isn't taken again
        self.assertEqual(self.req("/farida/people", [p], method="PUT")[0], 200)
        q = agent._farida_people()[0]; self.assertEqual((len(q["emb"]), q["lk"]), (2, ["la1", "la3"]))
        self.assertTrue(self.req("/farida/pic", {"id": "p1", "k": "la2", "img": jpg})[1].get("dropped"))
        self.assertFalse(os.path.exists(os.path.join(agent.FARIDA_PICS, "la2.jpg")))
        self.ctl_op({"op": "farida_pic_del", "id": "p1", "k": "la1"})
        self.assertIn("آخر صورة", self.ctl_op({"op": "farida_pic_del", "id": "p1", "k": "la3"})["error"])   # the last one stays
        self.assertIn("error", self.ctl_op({"op": "farida_pic_del", "id": "p1", "k": "nope"}))
        agent._farida_forget("p1")
        self.assertEqual(os.listdir(agent.FARIDA_PICS), [])   # his pictures went with him


    # -- Dec 22 «علّمها اسمها»: his takes of her name, through the NAS (never ntfy, never the NVMe) --
    def name_phone(self, req, lan=True):
        m = {"id": "c-dev-n", "kind": "devices", "command": json.dumps(dict(req, op="farida_name"))}
        if lan: m["_lan"] = True
        agent.devices(m)
        return self.pub[-1][1]

    def test_name_session_from_his_phone_recorded_by_the_tablet(self):
        import base64, array, math
        fn = agent.farida_name
        calls = []
        fn.setup(ssh=lambda cmd, data=None, timeout=0: calls.append((cmd, len(data or b""))) or (0, b""))
        fn.S.update(sid="", active=False, takes={}, flushed=set(), model=None, model_tried=time.time(), negs=[])
        self.addCleanup(lambda: fn.setup(ssh=lambda *a, **k: (1, b"")))
        self.assertIn("error", self.name_phone({"act": "start", "mode": "tablet"}, lan=False))   # ntfy: never
        self.assertIn("farida_name refused: not on the Wi-Fi / Tailscale", self.diag)
        v = self.name_phone({"act": "start", "mode": "tablet"})["farida_name"]
        self.assertTrue(v["active"]); self.assertEqual((v["n"], v["of_pos"], v["of_neg"], v["step"]["w"]), (40, 30, 10, "فريدة"))
        c = self.req("/farida/conf.json")[1]["name"]
        self.assertEqual(c["rec"], {"sid": v["sid"], "i": 0})
        self.assertEqual(self.req("/farida/name", key=OTHER)[0], 403)                                 # her key only
        self.assertEqual(self.req("/farida/name")[1]["step"]["i"], 0)
        loud = array.array("h", [int(8000 * math.sin(i / 7)) for i in range(16000 * 2)]).tobytes()
        quiet = array.array("h", [int(20 * math.sin(i / 7)) for i in range(16000 * 2)]).tobytes()
        b64 = lambda b: base64.b64encode(b).decode()
        code, r = self.req("/farida/name", {"op": "take", "sid": v["sid"], "i": 0, "pcm": b64(quiet)})
        self.assertEqual((code, r["ok"], r["why"]), (200, False, "quiet"))                            # asked again
        r = self.req("/farida/name", {"op": "take", "sid": v["sid"], "i": 0, "pcm": b64(loud)})[1]
        self.assertEqual((r["ok"], r["i"]), (True, 1))
        self.assertEqual(self.req("/farida/name", {"op": "take", "sid": "old", "i": 1, "pcm": b64(loud)})[1]["why"], "no session")
        self.assertEqual(self.req("/farida/name", {"op": "take", "sid": v["sid"], "i": 1, "pcm": b64(loud[:3000])})[0], 400)   # too short
        v = self.name_phone({"act": "redo", "i": 0})["farida_name"]                                   # his «أعد»
        self.assertEqual((v["i"], v["pos"]), (0, 0))
        for i in range(40):
            self.req("/farida/name", {"op": "take", "sid": v["sid"], "i": i, "pcm": b64(loud)})
        for _ in range(50):
            if not fn.S["active"] and any("tar -x" in c for c, _ in calls): break
            time.sleep(0.05)
        v = self.name_phone({"act": "state"})["farida_name"]
        self.assertFalse(v["active"]); self.assertEqual((v["pos"], v["neg"]), (30, 10))
        tars = [c for c in calls if "tar -x" in c[0]]
        self.assertTrue(tars and all("/volume2/" in c for c, _ in tars))                              # the HDDs, never volume1
        self.assertFalse(any("/volume1/docker/claude-home/data/" in c and "tar" in c for c, _ in calls))
        self.assertEqual(sum(n for _, n in tars) > 40 * 64000, True)
        self.assertTrue(any("40 takes" in d or "takes kept on the HDDs" in d for d in self.diag))
        self.assertFalse(any(b64(loud)[:40] in d for d in self.diag))                                 # never sound in a log
        self.assertFalse(os.listdir(self.d) and any(f.endswith(".pcm") for f in os.listdir(self.d)))
        fn.S["train"]["state"] = ""

    def test_name_takes_folder_is_made_by_root_when_the_user_cannot(self):
        # Dec 23: /volume2 refused the NAS user's mkdir and his 40 takes stayed in RAM only
        import subprocess
        fn = agent.farida_name
        log = os.path.join(self.d, "docker.log")
        with open(os.path.join(self.d, "docker"), "w") as f:
            f.write('#!/bin/sh\n[ "$1" = inspect ] && { echo img; exit 0; }\necho "$@" >> %s\n' % log)
        os.chmod(os.path.join(self.d, "docker"), 0o755)
        open(os.path.join(self.d, "closed"), "w").close()                  # a file as the parent: mkdir fails, root or not
        env = dict(os.environ, PATH=self.d + ":" + os.environ["PATH"])
        run = lambda d: subprocess.run(["sh", "-c", fn.READY.replace("__DIR__", d)], env=env, capture_output=True).returncode
        self.assertEqual(run(os.path.join(self.d, "open", "farida-name")), 0)
        self.assertFalse(os.path.exists(log))                              # writable: no container
        self.assertNotEqual(run(os.path.join(self.d, "closed", "farida-name")), 0)
        with open(log) as f: said = f.read()
        self.assertIn("-v " + os.path.join(self.d, "closed") + ":/v", said)
        self.assertIn("chown -R", said)

    def test_name_model_served_to_her_and_insights(self):
        fn = agent.farida_name
        m = {"v": 5, "at": 5, "W": 2, "H": 4, "w1": [0.0] * (2 * 96 * 4), "b1": [0] * 4, "w2": [0] * 4, "b2": 0, "thr": .6, "rep": {"ta": .9, "fa_h": 0.0}}
        fn.S.update(model=None, model_tried=0.0)
        fn.setup(ssh=lambda cmd, data=None, timeout=0: (0, json.dumps(m).encode()) if cmd.startswith("cat ") else (0, b""))
        self.addCleanup(lambda: fn.setup(ssh=lambda *a, **k: (1, b"")))
        code, b = self.req("/farida/name/model.json")
        self.assertEqual((code, b["v"], b["thr"], len(b["w1"])), (200, 5, .6, 768))
        self.assertEqual(self.req("/farida/name/model.json", key=OTHER)[0], 403)
        self.assertEqual(self.req("/farida/conf.json")[1]["name"]["mv"], 5)
        agent._farida_hb_in("", "nmd:5/12/80/91/32/11/0/1/0")
        ins = agent.farida_insights()["namem"]
        self.assertEqual(ins["shadow"], {"v": 5, "pos": 12, "neg": 80, "pos_mid": 91, "neg_top": 32, "caught": 11, "false": 0, "missed": 1, "woke": 0})
        self.assertEqual(ins["model"]["rep"]["ta"], .9)
        self.assertFalse(agent._farida_tune().get("namem"))                                             # off until he turns it on
        fn.S.update(model=None)

class FaridaStillReal(unittest.TestCase):
    @unittest.skipUnless(shutil.which("ffmpeg"), "no ffmpeg here")
    def test_a_still_is_really_made(self):
        """Dec 28, at work: every camera was black. The other tests hand a made-up picture over; here ffmpeg makes one of a piece as the cameras send it (a keyframe each 4 s), and of a piece still being written"""
        import subprocess
        d = tempfile.mkdtemp(); c = os.path.join(d, "Cam2"); os.makedirs(c); now = int(time.time()); self.addCleanup(shutil.rmtree, d, True); a, b = os.path.join(c, f"{now - 12}.ts"), os.path.join(c, f"{now - 2}.ts")
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc=s=1280x720:r=15", "-t", "10", "-g", "60", "-pix_fmt", "yuv420p", "-y", a], check=True)
        with open(b, "wb") as fh: fh.write(b"G" * 188)
        with mock.patch.object(agent, "RING_DIR", d), mock.patch.object(agent, "_off_cams", return_value=set()), mock.patch.object(agent, "_cam_rtsp", return_value=""), mock.patch.object(agent, "_portal_cams", return_value=[{"name": "Cam2", "label": "x"}, {"name": "Cam3", "label": "y"}]):
            agent._fstill.clear(); j = agent.farida_still("Cam2"); self.assertTrue(j, "none"); self.assertTrue(j[:3] == b"\xff\xd8\xff" and j.endswith(b"\xff\xd9") and j.count(b"\xff\xd8\xff") == 1 and len(j) > 5000)
            self.assertEqual(sorted(os.listdir(d)), ["Cam2"]); self.assertIsNone(agent.farida_still("Cam3")); r = agent.farida_cmd("stills"); self.assertRegex(r, r"Cam2: \d+ KB, \d+ ms; Cam3: none, 0 pieces")
        agent._fstill.clear()


class FaridaEvents(unittest.TestCase):
    """Build 22 (Dec 20, he said «وانا بره البيت لو تم رصد شخص فريده توريني صوره من الكاميرا عالشاشه للحظه اللي فيها
    الشخص / ولو جوه البيت تعرضلي الفيديو»): the cameras' person events for her screen. A still of the moment comes over the
    home Wi-Fi and Tailscale, the clip itself over the home Wi-Fi only; RAM only; a clip's name never leaves the NAS."""
    JPG = b"\xff\xd8\xff\xe0\x00\x10JFIF\x00" + bytes(range(256)) * 8 + b"\xff\xd9"
    KEYS = {"id", "t", "at", "cam", "label", "jpg", "vid", "from", "till"}
    CLIP = b"\x00\x00\x00\x18ftypmp42" + bytes(range(256)) * 1200   # > 256 KB: more than one chunk on the way out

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
        self.d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, self.d, True)
        self.clips = os.path.join(self.d, "clips"); os.makedirs(self.clips)
        saved = {k: getattr(agent, k) for k in ("FARIDA_FILE", "CLIPS", "FEV_OFF", "MOTION_DONE", "diag", "cam_log")}
        self.addCleanup(lambda: [setattr(agent, k, v) for k, v in saved.items()])
        agent.FARIDA_FILE = os.path.join(self.d, "farida.json")
        agent.CLIPS, agent.FEV_OFF = self.clips, os.path.join(self.d, "farida_ev_off")
        agent.MOTION_DONE = os.path.join(self.d, "rec_motion.done")   # absent: All-day recording
        self.diag, self.logs, self.ff = [], [], []
        agent.diag = lambda *a: self.diag.append(" ".join(map(str, a)))
        agent.cam_log = lambda line: self.logs.append(str(line))
        agent._fev["q"].clear(); agent._fev.update(asked=0.0, via="", add=0, dup=0, old=0, err=0, last_t=0.0, said=0.0)
        agent._fout["q"].clear(); agent._fout["polled"] = 0.0; agent._fgate_said.clear()
        agent._flive.update(id="", at=0.0, last=0.0, clip=0.0, n=0); agent._fmix.clear()
        self.real, self.still, self.dur = False, self.JPG, 75.0
        for p in (mock.patch.object(agent, "_probe", side_effect=self.fake_probe),
                  mock.patch.object(agent, "_portal_cams", return_value=[{"name": "Cam2", "label": "البوابة"}, {"name": "Cam3", "label": "الجنينة"}]),
                  mock.patch.object(agent.subprocess, "run", side_effect=self.fake_run)):
            p.start(); self.addCleanup(p.stop)
        agent._fact["q"].clear(); agent._fact.update(id=0, done=0)
        agent._fnow.update(t=0.0, v=None); agent._fprob.update(closed=0.0, camf=0.0, cams=None); [agent._fprob[k].clear() for k in ("open", "ok", "seen", "parts")]; agent._films.clear()
        self.assertTrue(agent._farida_paired(KEY, "10.0.0.40"))   # the tablet pairs first
        self.diag.clear()

    def fake_probe(self, fp):   # ffprobe: the clip's length (self.dur; 0 = unknown)
        if self.real: return REAL_PROBE(fp)
        return {"duration": str(self.dur)} if self.dur and os.path.exists(fp) else {}

    def fake_run(self, cmd, *a, **k):   # ffmpeg's still: self.still on its stdout, or a failure that names the clip
        if self.real or not (isinstance(cmd, list) and "ffmpeg" in cmd): return REAL_RUN(cmd, *a, **k)
        self.ff.append(cmd)
        if self.still: return mock.Mock(returncode=0, stdout=self.still, stderr=b"")
        return mock.Mock(returncode=1, stdout=b"", stderr=b"[in] /x/clips/Cam2-20261220-secret.mp4: Invalid data found when processing input\n")

    def clip(self, name, cam="Cam2", data=None, **meta):
        """a clip and its json as the face script leaves them in the clips folder (start: 2 min ago unless given)"""
        meta.setdefault("start", time.time() - 120)
        with open(os.path.join(self.clips, name), "wb") as fh: fh.write(data or self.CLIP)
        with open(os.path.join(self.clips, name[:-4] + ".json"), "w", encoding="utf-8") as fh: json.dump(dict(meta, camera=cam), fh)
        return meta["start"]

    def get(self, path, key=KEY):
        r = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", headers={"X-Farida-Key": key} if key else {})
        try:
            with urllib.request.urlopen(r, timeout=10) as resp: return resp.status, resp.headers, resp.read()
        except urllib.error.HTTPError as e:
            with e: return e.code, e.headers, e.read()

    def feed(self, since=0, key=KEY):
        code, _, b = self.get(f"/farida/events?since={since}", key)
        return code, json.loads(b)

    # -- the item: its moment, where the person shows in the clip, the still --
    def test_an_event_clip_becomes_one_item(self):
        S = time.time() - 100
        self.clip("Cam2-a.mp4", "Cam2", start=S, end=S + 72, event=S + 30, event_end=S + 42, **{"from": "memory"})   # memory_clip's json
        self.assertEqual(agent._farida_ev_add("Cam2-a.mp4"), "add")
        x = agent._fev["q"][-1]
        self.assertEqual((x["cam"], x["label"], x["at"], x["from"], x["till"], x["img"]), ("Cam2", "البوابة", round(S + 30, 2), 27.0, 48.0, self.JPG))
        cmd = self.ff[-1]
        self.assertEqual(cmd[:6], ["nice", "-n", "12", "ffmpeg", "-v", "error"])
        self.assertEqual(cmd[cmd.index("-ss") + 1], "31.00")                          # a second into the moment
        self.assertEqual(cmd[cmd.index("-i") + 1], os.path.join(self.clips, "Cam2-a.mp4"))
        self.assertEqual(cmd[cmd.index("-i") + 2:], ["-frames:v", "1", "-vf", "scale=1280:-2", "-q:v", "5", "-f", "mjpeg", "pipe:1"])   # into memory
        self.assertEqual(sorted(os.listdir(self.clips)), ["Cam2-a.json", "Cam2-a.mp4"])   # nothing written for it
        self.assertEqual(self.logs, [f"farida event: Cam2 at {time.strftime('%H:%M:%S', time.localtime(S + 30))}, still 2 KB"])
        self.assertEqual((agent._fev["add"], agent._fev["err"], self.diag), (1, 0, []))

        def one(name, cam="Cam3", dur=75.0, **meta):   # → (at, from, till, the still's second)
            agent._fev["q"].clear(); self.dur = dur
            self.clip(name, cam, **meta)
            self.assertEqual(agent._farida_ev_add(name), "add", name)
            x = agent._fev["q"][-1]; cmd = self.ff[-1]
            return x["at"], x["from"], x["till"], float(cmd[cmd.index("-ss") + 1])
        S = time.time() - 300
        self.assertEqual(one("Cam3-b.mp4", start=S), (round(S + 30, 2), 27.0, 42.0, 31.0))                    # All-day: CLIP_PRE into it
        self.assertEqual(one("Cam3-c.mp4", dur=20.0, start=S), (round(S + 10, 2), 7.0, 20.0, 11.0))           # a short one: its middle
        self.assertEqual(one("Cam3-d.mp4", dur=0, start=S), (round(S + 30, 2), 27.0, 57.0, 31.0))             # no length known: 30 s
        self.assertEqual(one("Cam3-e.mp4", dur=0, start=S, end=S + 50), (round(S + 25, 2), 22.0, 37.0, 26.0))  # the length from its json
        self.assertEqual(one("Cam3-f.mp4", dur=300.0, start=S, event=S + 30, event_end=S + 200), (round(S + 30, 2), 27.0, 87.0, 31.0))   # ≤ 60 s
        self.assertEqual(one("Cam3-g.mp4", start=S, event=S + 100), (round(S + 100, 2), 60.0, 75.0, 37.5))    # past its end: the last seconds
        with open(agent.MOTION_DONE, "w") as fh: fh.write("x")
        self.assertEqual(one("Cam3-h.mp4", start=S), (round(S + 3, 2), 0.0, 15.0, 4.0))                       # motion only: it starts with it
        self.assertEqual(agent._fev["q"][-1]["label"], "الجنينة")
        self.assertEqual(one("Cam9-i.mp4", "Cam9", start=S) and agent._fev["q"][-1]["label"], "")             # no label known
        with mock.patch.object(agent, "_portal_cams", side_effect=OSError("cameras.json")):                   # the labels failing never stops it
            self.assertEqual(one("Cam2-j.mp4", "Cam2", start=S)[0], round(S + 3, 2))
        self.assertEqual(agent._fev["q"][-1]["label"], "")

    # -- the feed: the video only on the home Wi-Fi --
    def test_feed_vid_only_on_the_home_wifi(self):
        self.clip("Cam2-20261220-140211.mp4", "Cam2", event=time.time() - 60)
        agent._farida_ev_add("Cam2-20261220-140211.mp4")
        code, b = self.feed()
        self.assertEqual((code, len(b["items"])), (200, 1)); it = b["items"][0]
        self.assertEqual(set(b), {"now", "items", "live"}); self.assertEqual(set(it), self.KEYS)
        self.assertEqual((it["cam"], it["label"], it["jpg"], it["vid"]), ("Cam2", "البوابة", True, True))
        self.assertRegex(it["id"], r"^[0-9a-f]{12}$")
        self.assertLessEqual(it["t"], b["now"]); self.assertLess(abs(b["now"] - time.time()), 5)
        self.assertEqual(agent._fev["via"], "lan"); self.assertGreater(agent._fev["asked"], 0)
        with mock.patch.object(agent, "_via_of", return_value="ts"):                  # away: the same item, the still only
            code, b2 = self.feed()
        self.assertEqual((code, b2["items"][0]["vid"], b2["items"][0]["jpg"], b2["items"][0]["id"]), (200, False, True, it["id"]))
        self.assertEqual(agent._fev["via"], "ts")
        raw = json.dumps([b, b2], ensure_ascii=False)
        self.assertNotIn("20261220-140211", raw); self.assertNotIn("mp4", raw)        # the clip's name never leaves the NAS
        os.remove(os.path.join(self.clips, "Cam2-20261220-140211.mp4"))
        self.assertEqual(self.feed()[1]["items"][0]["vid"], False)                    # the clip gone: no video, the still stays

    def test_cams_stills_away(self):
        """build 23: away, her «Cameras» = each camera as a still (Wi-Fi AND Tailscale; cams.json stays home only); an
        unknown camera 404; a stranger's key 403"""
        with mock.patch.object(agent, "_portal_cams", return_value=[{"name": "Cam2", "label": "البوابة"}]), \
             mock.patch.object(agent, "farida_still", return_value=self.JPG), mock.patch.object(agent, "_via_of", return_value="ts"):
            code, h, b = self.get("/farida/stills.json")
            self.assertEqual((code, json.loads(b)), (200, {"cams": [{"n": "Cam2", "l": "البوابة"}], "every": agent.FARIDA_STILL_EVERY}))
            self.assertEqual(self.get("/farida/still/Cam2.jpg")[::2], (200, self.JPG))
            self.assertEqual(self.get("/farida/still/Cam9.jpg")[0], 404)
            self.assertEqual(self.get("/farida/still/Cam2.jpg", key="nope")[0], 403)
            self.assertEqual(self.get("/farida/cams.json")[0], 403)

    def test_still_and_clip_by_id(self):
        self.clip("Cam2-20261220-140211.mp4", "Cam2", event=time.time() - 60)
        agent._farida_ev_add("Cam2-20261220-140211.mp4")
        eid = self.feed()[1]["items"][0]["id"]
        code, h, b = self.get(f"/farida/event/{eid}.jpg")
        self.assertEqual((code, h["Content-Type"], h["Cache-Control"], b), (200, "image/jpeg", "no-store", self.JPG))
        with mock.patch.object(agent, "_via_of", return_value="ts"):
            self.assertEqual(self.get(f"/farida/event/{eid}.jpg")[::2], (200, self.JPG))   # the still comes away from home too
            code, _, b = self.get(f"/farida/event/{eid}.mp4")
            self.assertEqual((code, json.loads(b)), (403, {"error": "home Wi-Fi only"}))   # the clip never, like cams.json
        code, h, b = self.get(f"/farida/event/{eid}.mp4")
        self.assertEqual((code, h["Content-Type"], h["Content-Length"], h["Cache-Control"]), (200, "video/mp4", str(len(self.CLIP)), "no-store"))
        self.assertEqual(b, self.CLIP); self.assertIsNone(h["Content-Disposition"])
        self.assertTrue(any("refused /farida/event.mp4" in d and "not the home Wi-Fi" in d for d in self.diag), self.diag)
        for key in (None, OTHER):                                                     # not hers: nothing
            for kind in ("jpg", "mp4"):
                code, _, b = self.get(f"/farida/event/{eid}.{kind}", key=key)
                self.assertEqual((code, json.loads(b)), (403, {"error": "not paired"}))
            self.assertEqual(self.feed(key=key), (403, {"error": "not paired"}))
        for kind in ("jpg", "mp4"):                                                   # an id she doesn't have
            code, _, b = self.get(f"/farida/event/{'0' * 12}.{kind}")
            self.assertEqual((code, json.loads(b)), (404, {"error": "no such event"}))
        for p in (f"/farida/event/{eid}.png", f"/farida/event/G{eid[1:]}.jpg", f"/farida/event/{eid}0.jpg", "/farida/event/x.jpg",
                  "/farida/event/../events", "/farida/eventz"):                        # not a path at all: as before
            code, _, b = self.get(p)
            self.assertEqual((code, json.loads(b)), (404, {"error": "no"}), p)
        os.remove(os.path.join(self.clips, "Cam2-20261220-140211.mp4"))
        code, _, b = self.get(f"/farida/event/{eid}.mp4")
        self.assertEqual((code, json.loads(b)), (404, {"error": "the clip is gone"}))
        self.assertEqual(self.get(f"/farida/event/{eid}.jpg")[0], 200)

    @unittest.skipUnless(os.path.isdir("/proc/self/fd"), "needs /proc")
    def test_clip_cut_off_midway_is_quiet_and_closed(self):
        """she stops the video / leaves the Wi-Fi mid-download: no error on the NAS, the file closed at once (not by GC)"""
        import warnings
        big = os.path.realpath(os.path.join(self.clips, "Cam2-big.mp4"))
        self.clip("Cam2-big.mp4", "Cam2", data=b"\x00" * (8 << 20), event=time.time() - 60)   # more than the sockets hold
        agent._farida_ev_add("Cam2-big.mp4")
        eid, errs = agent._fev["q"][0]["id"], []
        def is_open():
            for fd in os.listdir("/proc/self/fd"):
                try:
                    if os.readlink(f"/proc/self/fd/{fd}") == big: return True
                except OSError: pass
            return False
        with warnings.catch_warnings(record=True) as w, \
             mock.patch("socketserver.BaseServer.handle_error", lambda srv, req, addr: errs.append(sys.exc_info()[1])):
            warnings.simplefilter("always")
            c = socket.socket(); c.setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 4096); c.connect(("127.0.0.1", self.port))
            try:
                c.sendall(f"GET /farida/event/{eid}.mp4 HTTP/1.0\r\nX-Farida-Key: {KEY}\r\n\r\n".encode())
                got = b""
                while b"\r\n\r\n" not in got or len(got) < 2048:   # the headers and the clip's first bytes: it is streaming
                    part = c.recv(4096)
                    if not part: break
                    got += part
                self.assertTrue(got.startswith(b"HTTP/1.0 200")); self.assertTrue(is_open())
            finally: c.close()   # gone mid-way, the rest still coming
            for _ in range(250):
                if not is_open(): break
                time.sleep(0.02)
            self.assertFalse(is_open())
            time.sleep(0.2)
        self.assertEqual(errs, [])
        self.assertEqual([str(x.message) for x in w if issubclass(x.category, ResourceWarning)], [])

    def test_refusals_logged_once_per_kind_not_per_id(self):
        for cam in ("Cam2", "Cam3"):
            self.clip(f"{cam}-x.mp4", cam, event=time.time() - 60); agent._farida_ev_add(f"{cam}-x.mp4")
        ids = [x["id"] for x in agent._fev["q"]] + ["0" * 12]
        for eid in ids + ids: self.assertEqual(self.get(f"/farida/event/{eid}.jpg", key=OTHER)[0], 403)
        self.assertEqual([k for k in agent._fgate_said if k[1].startswith("/farida/event")], [("127.0.0.1", "/farida/event.jpg", "not the paired tablet")])
        self.assertEqual(len([d for d in self.diag if "refused /farida/event" in d]), 1)

    def test_no_still_is_503_and_said_once_an_hour(self):
        self.still = None
        self.clip("Cam2-20261220-secret.mp4", "Cam2", event=time.time() - 60)
        self.assertEqual(agent._farida_ev_add("Cam2-20261220-secret.mp4"), "add")   # still on her list: the clip at home, a card away
        it = self.feed()[1]["items"][0]
        self.assertEqual((it["jpg"], it["vid"]), (False, True))
        code, _, b = self.get(f"/farida/event/{it['id']}.jpg")
        self.assertEqual((code, json.loads(b)), (503, {"error": "no still"}))
        self.assertEqual(self.get(f"/farida/event/{it['id']}.mp4")[0], 200)
        self.assertTrue(self.logs[-1].endswith(", no still"), self.logs)
        said = [d for d in self.diag if d.startswith("farida events:")]
        self.assertEqual(len(said), 1); self.assertIn("no still of Cam2: ffmpeg exit 1: [in] /x/clips/<clip>: Invalid data", said[0])
        self.clip("Cam3-20261220-secret.mp4", "Cam3", event=time.time() - 60); agent._farida_ev_add("Cam3-20261220-secret.mp4")
        self.assertEqual(len([d for d in self.diag if d.startswith("farida events:")]), 1)   # once an hour at most
        self.assertEqual((agent._fev["add"], agent._fev["err"]), (2, 2))
        self.still = b"<html>not a picture</html>"                                    # not a JPEG: no still either
        self.clip("Cam9-x.mp4", "Cam9", event=time.time() - 60); agent._farida_ev_add("Cam9-x.mp4")
        self.still = b"\xff\xd8" + b"\x00" * (1000 * 1000)                            # 1 MB or more: not kept
        self.clip("Cam8-x.mp4", "Cam8", event=time.time() - 60); agent._farida_ev_add("Cam8-x.mp4")
        self.assertEqual([x["jpg"] for x in self.feed()[1]["items"]], [False] * 4)
        allx = json.dumps(self.diag + self.logs, ensure_ascii=False)
        self.assertNotIn("secret", allx); self.assertNotIn(".mp4", allx)

    def test_since_oldest_first_and_caps(self):
        base = time.time() - 3 * 3600
        for i in range(3):                                                            # three events a minute apart
            self.clip(f"Cam2-{i:02d}.mp4", "Cam2", start=base + 60 * i)
            self.assertEqual(agent._farida_ev_add(f"Cam2-{i:02d}.mp4"), "add")
        code, b = self.feed(0)
        ts = [x["t"] for x in b["items"]]
        self.assertEqual((code, len(ts), ts, len(set(ts))), (200, 3, sorted(ts), 3))  # oldest first, t strictly increasing
        self.assertEqual([x["at"] for x in b["items"]], [round(base + 60 * i + 30, 2) for i in range(3)])
        self.assertEqual([x["id"] for x in self.feed(ts[0])[1]["items"]], [x["id"] for x in b["items"][1:]])   # since = only newer
        self.assertEqual(self.feed(b["now"])[1]["items"], [])                         # since = the last now: nothing again
        for bad in ("", "x", "nan"): self.assertEqual(len(self.feed(bad)[1]["items"]), 3, bad)   # unreadable = everything kept
        for i in range(3, 45):
            self.clip(f"Cam2-{i:02d}.mp4", "Cam2", start=base + 60 * i); agent._farida_ev_add(f"Cam2-{i:02d}.mp4")
        self.assertEqual(len(agent._fev["q"]), 40)                                    # ≤ 40 kept
        items = self.feed(0)[1]["items"]
        self.assertEqual([x["at"] for x in items], [round(base + 60 * i + 30, 2) for i in range(25, 45)])   # the newest 20, oldest first
        self.assertEqual(len(self.feed(b["now"])[1]["items"]), 20)
        ts = [x["t"] for x in agent._fev["q"]]
        self.assertTrue(all(a < b for a, b in zip(ts, ts[1:])))

    def test_now_is_the_nas_clock_and_t_only_goes_up(self):
        """«now» is the NAS's clock (her offset for each event's age comes from it), also after that clock stepped back;
        t only goes up, so her cursor (the newest t she got) still finds what comes next"""
        self.clip("Cam2-a.mp4", "Cam2", event=time.time() - 60); agent._farida_ev_add("Cam2-a.mp4")
        self.assertLess(abs(self.feed()[1]["now"] - time.time()), 2)
        ahead = time.time() + 3600                                                    # the clock went back an hour since
        agent._fev["q"][0]["t"] = agent._fev["last_t"] = ahead
        code, b = self.feed(ahead)
        self.assertEqual((code, b["items"]), (200, [])); self.assertLess(abs(b["now"] - time.time()), 2)   # not an hour ahead
        self.clip("Cam3-b.mp4", "Cam3", event=time.time() - 30); agent._farida_ev_add("Cam3-b.mp4")
        items = self.feed(ahead)[1]["items"]
        self.assertEqual([x["cam"] for x in items], ["Cam3"]); self.assertGreater(items[0]["t"], ahead)   # her cursor finds it
        self.assertEqual([x["cam"] for x in self.feed(0)[1]["items"]], ["Cam2", "Cam3"])

    def test_one_item_per_event_of_a_camera(self):
        S = time.time() - 600
        self.clip("Cam2-a.mp4", "Cam2", start=S, event=S + 30)
        self.clip("Cam2-b.mp4", "Cam2", start=S + 10, event=S + 70)                  # 40 s on: the same event (its face and person clips)
        self.clip("Cam3-c.mp4", "Cam3", start=S, event=S + 31)                        # another camera then: its own
        self.clip("Cam2-d.mp4", "Cam2", start=S + 60, event=S + 120)                  # 90 s on: a new one
        self.assertEqual([agent._farida_ev_add(n) for n in ("Cam2-a.mp4", "Cam2-b.mp4", "Cam3-c.mp4", "Cam2-d.mp4")], ["add", "dup", "add", "add"])
        self.assertEqual(len(self.ff), 3)                                             # a repeat costs no ffmpeg
        self.assertEqual(json.loads(agent.farida_cmd("events"))["dup"], 1)
        agent._fev["q"].clear(); S = time.time() - 300                                # one batch out of time order: a face clip,
        self.clip("face_Cam2-1.mp4", "Cam2", start=S + 70, event=S + 100)            # another event's person clip, then
        self.clip("person_Cam2-1.mp4", "Cam2", start=S - 30, event=S)                 # the person clip of the first event
        self.clip("person_Cam2-2.mp4", "Cam2", start=S + 71, event=S + 101)
        agent.farida_ev_batch(["face_Cam2-1.mp4", "person_Cam2-1.mp4", "person_Cam2-2.mp4", "face_Cam2-1.mp4"])
        self.assertEqual(sorted(x["at"] for x in agent._fev["q"]), [round(S, 2), round(S + 100, 2)])   # each event once

    def test_six_hours_then_gone(self):
        self.clip("Cam2-a.mp4", "Cam2", event=time.time() - 60); agent._farida_ev_add("Cam2-a.mp4")
        eid = agent._fev["q"][0]["id"]
        agent._fev["q"][0]["t"] = time.time() - 6 * 3600 - 5                          # added over 6 h ago
        self.assertEqual(self.get(f"/farida/event/{eid}.jpg")[0], 404)
        self.assertEqual(self.get(f"/farida/event/{eid}.mp4")[0], 404)
        self.assertEqual(self.feed()[1]["items"], [])
        self.assertEqual(json.loads(agent.farida_cmd("events"))["kept"], 0)
        self.clip("Cam3-b.mp4", "Cam3", event=time.time() - 60); agent._farida_ev_add("Cam3-b.mp4")
        agent._fev["q"][0]["t"] = time.time() - 6 * 3600 - 5
        self.clip("Cam2-c.mp4", "Cam2", event=time.time() - 30); agent._farida_ev_add("Cam2-c.mp4")   # an add prunes too
        self.assertEqual([x["cam"] for x in agent._fev["q"]], ["Cam2"])
        S = time.time() - 7 * 3600                                                    # a backlog after a restart: hours-old
        self.clip("Cam3-old.mp4", "Cam3", start=S, event=S + 30); n = len(self.ff)   # moments never reach her screen
        self.assertEqual(agent._farida_ev_add("Cam3-old.mp4"), "old")
        self.assertEqual((len(agent._fev["q"]), len(self.ff), agent._fev["old"]), (1, n, 1))

    def test_kill_switch(self):
        self.clip("Cam2-a.mp4", "Cam2", event=time.time() - 60); agent._farida_ev_add("Cam2-a.mp4")
        v = json.loads(agent.farida_cmd("events off"))
        self.assertTrue(os.path.exists(agent.FEV_OFF)); self.assertEqual((v["off"], v["kept"]), (True, 0))   # her screen empties too
        self.clip("Cam3-b.mp4", "Cam3", event=time.time() - 30); n = len(self.ff)
        agent.farida_ev_batch(["Cam3-b.mp4"])
        self.assertEqual((len(agent._fev["q"]), len(self.ff), self.feed()[1]["items"]), (0, n, []))   # nothing made, nothing served
        v = json.loads(agent.farida_cmd("events on"))
        self.assertFalse(os.path.exists(agent.FEV_OFF)); self.assertFalse(v["off"])
        agent.farida_ev_batch(["Cam3-b.mp4"])
        self.assertEqual(len(self.feed()[1]["items"]), 1)
        eid = agent._fev["q"][0]["id"]; self.assertEqual([self.get(f"/farida/event/{eid}.{k}")[0] for k in ("jpg", "mp4")], [200, 200])
        with open(agent.FEV_OFF, "w") as fh: fh.write("by hand")                      # the file alone is enough
        self.assertEqual(self.feed()[1]["items"], [])
        self.assertEqual([self.get(f"/farida/event/{eid}.{k}")[0] for k in ("jpg", "mp4")], [404, 404])   # nothing served either
        self.assertTrue(json.loads(agent.farida_cmd("events"))["off"])
        self.assertEqual(agent.farida_cmd("events maybe"), "events takes off, on or try (nothing = the counts)")
        self.assertIn("farida events: off (the kill switch)", self.diag); self.assertIn("farida events: on", self.diag)

    def test_reading_the_feed_is_not_listening(self):
        """polling /farida/out marks her as listening (the house's reports then go to her, not to his phone): this never does"""
        self.clip("Cam2-a.mp4", "Cam2", event=time.time() - 60); agent._farida_ev_add("Cam2-a.mp4")
        for _ in range(3): self.assertEqual(self.feed()[0], 200)
        with mock.patch.object(agent, "_via_of", return_value="ts"): self.assertEqual(self.feed()[0], 200)
        self.assertEqual(self.get(f"/farida/event/{agent._fev['q'][0]['id']}.jpg")[0], 200)
        self.assertEqual((agent._fout["polled"], agent._farida_listens(), len(agent._fout["q"])), (0.0, False, 0))

    def test_house_farida_events_counts_only(self):
        self.assertEqual(json.loads(agent.farida_cmd("events")), {"kept": 0, "with_still": 0, "newest_min": None, "asked_s": None, "via": "",
                                                                  "add": 0, "dup": 0, "old": 0, "err": 0, "off": False,
                                                                  "all": {"soon": 0, "ready": 0, "none": 0}, "live": {"on": False, "n": 0, "last_min": None}})
        self.clip("Cam2-20261220-140211.mp4", "Cam2", event=time.time() - 60); agent._farida_ev_add("Cam2-20261220-140211.mp4")
        self.still = None
        self.clip("Cam3-20261220-140215.mp4", "Cam3", event=time.time() - 50); agent._farida_ev_add("Cam3-20261220-140215.mp4")
        self.clip("Cam2-20261220-140230.mp4", "Cam2", event=time.time() - 40); agent._farida_ev_add("Cam2-20261220-140230.mp4")   # the same event
        self.feed()
        out = agent.farida_cmd("  events  ")
        v = json.loads(out)
        self.assertEqual((v["kept"], v["with_still"], v["add"], v["dup"], v["err"], v["via"], v["off"]), (2, 1, 2, 1, 1, "lan", False))
        self.assertLessEqual(v["asked_s"], 2); self.assertLess(v["newest_min"], 1)
        for no in ("20261220", "mp4", "JFIF", "\\u00ff"): self.assertNotIn(no, out)   # no clip's name, no picture
        self.assertEqual(json.loads(agent.farida_cmd("state"))["events"]["kept"], 2)

    # -- build 73: every camera at once, like the TV (Dec 23 «انا عايزها تبقي بنفس الطريقه / الكاميرات بتظهر كلها سوا») --
    def test_the_live_window_goes_by_the_tvs_own_times(self):
        T, seen, setting = 1_800_000_000.0, [0.0], {"event_live": True}
        ev = mock.patch.dict(agent.EVLIVE, {"on": 0, "up": 0, "last": 0}, clear=True); ev.start(); self.addCleanup(ev.stop)
        for p in (mock.patch.object(agent, "clip_seen", seen), mock.patch.object(agent, "cam_set", side_effect=lambda *a: dict(setting))):
            p.start(); self.addCleanup(p.stop)
        live = agent._farida_live
        self.assertIsNone(live(T))                                                    # no start yet
        agent.EVLIVE["last"] = T; a = live(T + 1)
        self.assertRegex(a["id"], "^[0-9a-f]{12}$"); self.assertEqual((a["at"], a["last"]), (T, T))
        agent.EVLIVE["last"] = T + 20                                                  # the motion goes on: the same window
        self.assertEqual(live(T + 21), {"id": a["id"], "at": T, "last": T + 20})
        seen[0] = T + 10                                                               # an older event's clip: not this one's
        self.assertEqual(live(T + 100)["id"], a["id"])
        self.assertEqual(live(T + 20 + agent.EVLIVE_NOCLIP - 1)["id"], a["id"])
        self.assertIsNone(live(T + 20 + agent.EVLIVE_NOCLIP + 1))                      # no clip came: like the TV's 150 s
        self.assertIsNone(live(T + 20 + agent.EVLIVE_NOCLIP + 5))                      # and it stays closed
        T += 1000; agent.EVLIVE["last"] = T; b = live(T + 1); self.assertNotEqual(b["id"], a["id"])
        seen[0] = T + 60; self.assertIsNone(live(T + 61))                              # its clip came and no start for 30 s: over
        T += 1000; agent.EVLIVE["last"] = T; c = live(T + 1)
        agent.EVLIVE["last"] = T + 55; seen[0] = T + 60
        self.assertEqual(live(T + 62)["id"], c["id"])                                  # its clip came, a start 7 s ago: it stays
        for k in (80, 105, 130, 155, 175): agent.EVLIVE["last"] = T + k; self.assertEqual(live(T + k + 2)["id"], c["id"])   # …and as long as they keep coming
        self.assertIsNone(live(T + 60 + agent.EVLIVE_OVER_MAX + 1))                    # 120 s after its clip at most
        agent.EVLIVE["last"] = T + 185; self.assertNotIn(live(T + 186)["id"], (a["id"], b["id"], c["id"]))   # the next start: a new one
        setting["event_live"] = False; self.assertIsNone(live(T + 187))                # «الحدث لايف أول ما يبدأ» off
        setting["event_live"] = True; self.assertIsNone(live(T + 5000))                # a start nobody asked about in time
        self.assertEqual(agent._fev_view()["live"]["n"], 4)

    def test_a_window_nobody_asked_about_never_swallows_the_next_event(self):
        """The tablet's screen was off (or she was out) while an event ended: the next one, hours later, is live like any other."""
        T, seen = 1_800_000_000.0, [0.0]
        ev = mock.patch.dict(agent.EVLIVE, {"on": 0, "up": 0, "last": 0}, clear=True); ev.start(); self.addCleanup(ev.stop)
        for p in (mock.patch.object(agent, "clip_seen", seen), mock.patch.object(agent, "cam_set", return_value={"event_live": True})): p.start(); self.addCleanup(p.stop)
        live = agent._farida_live
        for clip in (70, 0):                                                           # its clip came / it made none
            agent.EVLIVE["last"] = T; a = live(T + 2)
            if clip: seen[0] = T + clip
            T += 7200; agent.EVLIVE["last"] = T
            b = live(T + 2); self.assertNotEqual(b["id"], a["id"]); self.assertEqual(b["at"], T)
            self.assertEqual(live(T + 25)["id"], b["id"])
            T += 7200
        agent.EVLIVE["last"] = T; a = live(T + 2); agent.EVLIVE["last"] = T + 100        # a start 100 s later with no clip yet: the same event
        self.assertEqual(live(T + 102)["id"], a["id"])
        seen[0] = T + 150; agent.EVLIVE["last"] = T + 190                                # its clip came, then 90 s of quiet: another one
        self.assertNotEqual(live(T + 191)["id"], a["id"])

    def test_live_whatever_the_tv_does_and_only_at_home(self):
        ev = mock.patch.dict(agent.EVLIVE, {"on": 0, "up": 0, "last": 0}, clear=True); ev.start(); self.addCleanup(ev.stop)
        with mock.patch.object(agent, "FACE_ON_FILE", os.path.join(self.d, "no-face_tv.on")), \
             mock.patch.object(agent, "cam_set", return_value={"event_live": True}), mock.patch.object(agent, "live_start") as tv:
            self.assertIsNone(self.feed()[1]["live"])
            agent.event_live(["Cam2"])                                                # clips on the TV are off: nothing there…
            self.assertFalse(tv.called)
            got = self.feed(since=1e11)[1]                                             # …her screen has it at once
            self.assertEqual((got["items"], set(got["live"])), ([], {"id", "at", "last"}))
            with mock.patch.object(agent, "_via_of", return_value="ts"): self.assertEqual(set(self.feed()[1]), {"now", "items"})   # away: stills only
            with open(agent.FEV_OFF, "w") as fh: fh.write("x")                        # `house farida events off`
            self.assertIsNone(self.feed()[1]["live"])

    def test_a_pretend_event_is_hers_alone(self):
        """`house farida events try` (Dec 23: two real events in a row found another reason not to show): the whole way on her own screen,
        without waiting for the next event; nothing on the TV, and never in front of somebody or in a talk."""
        ev = mock.patch.dict(agent.EVLIVE, {"on": 0, "up": 0, "last": 0}, clear=True); ev.start(); self.addCleanup(ev.stop)
        agent._flive["try"] = None; self.addCleanup(lambda: agent._flive.update({"try": None}))
        hb = dict(agent._farida_hbt); self.addCleanup(lambda: agent._farida_hbt.update(hb))
        with mock.patch.object(agent, "cam_set", return_value={"event_live": True}), mock.patch.object(agent, "live_start") as tv:
            agent._farida_hbt.update(t=time.time(), fc={"here": "0"}, tk={"wake": "asleep"})
            self.assertIn("isn't asking", agent.farida_cmd("events try"))
            self.assertIsNone(self.feed()[1]["live"])
            for k, v, why in (("fc", {"here": "1"}, "in front"), ("tk", {"wake": "speaking"}, "busy"), ("t", 0.0, "no word")):
                old = agent._farida_hbt[k]; agent._farida_hbt[k] = v
                self.assertIn(why, agent.farida_cmd("events try")); self.assertIsNone(self.feed()[1]["live"]); agent._farida_hbt[k] = old
            self.assertIn("pretend event", agent.farida_cmd("events try"))
            a = self.feed()[1]["live"]; self.assertEqual(set(a), {"id", "at", "last"}); self.assertRegex(a["id"], "^[0-9a-f]{12}$")
            self.assertEqual(self.feed(since=1e11)[1]["live"], a)                      # the same one while it is on…
            agent._flive["try"]["at"] -= agent.FEV_TRY + 1; self.assertIsNone(self.feed()[1]["live"])   # …and it closes by itself (its time is rounded)
            self.assertFalse(tv.called); self.assertEqual((agent._fev_view()["live"]["n"], agent.EVLIVE["last"]), (0, 0))
            agent._farida_hbt["fc"] = {"here": "1"}; self.assertIn("pretend event", agent.farida_cmd("events try force"))
            agent.EVLIVE["last"] = time.time(); agent._flive["try"] = None; b = self.feed()[1]["live"]; self.assertNotEqual(b["id"], a["id"])
            self.assertIn("a real event", agent.farida_cmd("events try force"))
        with open(agent.FEV_OFF, "w") as fh: fh.write("x")
        self.assertIn("off", agent.farida_cmd("events try"))

    def test_one_split_screen_of_all_the_cameras(self):
        S = time.time() - 100
        self.clip("face_Cam2-a.mp4", "Cam2", start=S, event=S + 30); self.clip("face_Cam3-b.mp4", "Cam3", start=S + 20, event=S + 50)
        self.clip("face_Cam2-old.mp4", "Cam2", start=S - 700); self.clip("rng-1.mp4", "Cam3", start=S)
        agent._farida_ev_add("face_Cam2-a.mp4"); eid = agent._fev["q"][-1]["id"]
        plans, lock = [], threading.Lock()
        def plan(names):
            plans.append(sorted(names)); self.clip("mix-0123456789.mp4", "", data=b"MIX" + self.CLIP, start=S, end=S + 95, cameras=["Cam2", "Cam3"], clips=sorted(names))
            return [(["mix-0123456789.mp4"], len(names))]
        def ask(e=eid):
            b = self.get(f"/farida/events?since=1e11&mix={e}")[2]; self.assertNotIn(b"mix-", b); return json.loads(b).get("mix")
        def wait(e=eid):
            for _ in range(200):
                m = ask(e)
                if m["is"] != "soon": return m
                time.sleep(0.02)
            self.fail("never ready")
        with mock.patch.multiple(agent, _plan=plan, clip_seen=[0.0], clip_busy=lock, GATHER_MOTION_MAX=30), mock.patch.object(agent, "_motion_pending", return_value=False):
            self.assertEqual(self.get(f"/farida/event/{eid}-all.mp4")[0], 404)         # not asked for yet
            self.assertNotIn("mix", self.feed()[1])
            self.assertEqual(ask()["is"], "soon")
            self.assertEqual(wait(), {"id": eid, "is": "ready", "till": 75.0})
            self.assertEqual(plans, [["face_Cam2-a.mp4", "face_Cam3-b.mp4"]])          # the whole event, the other camera's clip too
            code, h, b = self.get(f"/farida/event/{eid}-all.mp4")
            self.assertEqual((code, h["Content-Type"], b[:3], len(b)), (200, "video/mp4", b"MIX", len(self.CLIP) + 3))
            ask(); self.assertEqual(len(plans), 1)                                     # made once
            with mock.patch.object(agent, "_via_of", return_value="ts"):
                self.assertEqual(self.get(f"/farida/event/{eid}-all.mp4")[0], 403)     # home Wi-Fi only, like the clip
                self.assertNotIn("mix", json.loads(self.get(f"/farida/events?mix={eid}")[2]))
            self.assertEqual(self.get(f"/farida/event/{eid}-all.jpg")[0], 404)
            self.assertEqual(ask("0" * 12)["is"], "none")                              # an event she doesn't have
            self.assertIsNone(ask("../../etc"))
            agent._fmix.clear(); self.assertEqual(wait()["is"], "ready"); self.assertEqual(len(plans), 1)   # there already (the TV's, «الكليبات»'s): taken as it is
            for x in ("mix-0123456789.mp4", "mix-0123456789.json"): os.remove(os.path.join(self.clips, x))
            with mock.patch.object(agent, "_plan", return_value=[(["face_Cam2-a.mp4", "face_Cam3-b.mp4"], 2)]):
                self.assertEqual(wait()["is"], "none")                                 # couldn't be made: she shows them one by one
            agent._fmix.clear()
            with mock.patch.object(agent, "_plan", return_value=[(["face_Cam2-a.mp4"], 1)]):
                with mock.patch.object(agent, "_active_cams", return_value=["Cam1", "Cam2"]): self.assertEqual(wait()["is"], "none")   # one camera's clip isn't «all the cameras»
                agent._fmix.clear()
                with mock.patch.object(agent, "_active_cams", return_value=["Cam2"]): self.assertEqual(wait()["is"], "ready")   # …unless it is the only one
            agent._fmix.clear()
            with mock.patch.object(agent, "_plan", side_effect=OSError("disk")): self.assertEqual(wait()["is"], "none")
            self.assertEqual(agent._fev_view()["all"], {"soon": 0, "ready": 0, "none": 1})
            agent._fmix.clear(); lock.acquire()                                        # the TV shows its clips now: its round makes the same one
            try:
                self.assertEqual(ask()["is"], "soon"); time.sleep(0.2); self.assertEqual((ask()["is"], len(plans)), ("soon", 1))
                plan(["face_Cam2-a.mp4"]); plans.pop()
                self.assertEqual(wait()["is"], "ready"); self.assertEqual(len(plans), 1)   # taken while the TV still plays
            finally: lock.release()
            with open(agent.FEV_OFF, "w") as fh: fh.write("x")
            self.assertEqual((ask()["is"], self.get(f"/farida/event/{eid}-all.mp4")[0]), ("none", 404))

    def test_her_silences_are_said(self):
        """Dec 23 «شوف بتقفل لوحدها ليه»: her app gone quiet and back is a line on -diag, with how long and since when"""
        agent._fasked.clear(); self.addCleanup(agent._fasked.clear)
        self.feed(); self.assertEqual(self.diag, [])                                   # the first word after a NAS start says nothing
        agent._fasked["/farida/events"] = time.time() - 200; self.feed(); self.assertEqual(self.diag, [])
        for on, said in (("1", "was on"), ("0", "was off")):
            for k in agent._fasked: agent._fasked[k] = time.time() - 3 * 3600
            with mock.patch.dict(agent._fdiag, {"dev": {"on": on}}): self.feed(); self.feed()
            self.assertEqual(len(self.diag), 1); self.assertRegex(self.diag.pop(), r"after 180 min of silence \(since \d\d:\d\d, the screen " + said)

    def test_batch_never_raises(self):
        self.clip("Cam2-ok.mp4", "Cam2", event=time.time() - 60)
        for name, body in (("Cam2-bad.json", "{not json"), ("Cam2-list.json", "[1, 2]"), ("Cam2-noclip.json", '{"camera": "Cam2"}')):
            with open(os.path.join(self.clips, name), "w") as fh: fh.write(body)
        for name in ("Cam2-bad.mp4", "Cam2-list.mp4", "Cam2-nojson.mp4"):
            with open(os.path.join(self.clips, name), "wb") as fh: fh.write(b"x")
        bad = [None, 5, "", "  ", "../farida.json", "../x.mp4", "a/b.mp4", "a b.mp4", "x.mp4.txt", "Cam2-missing.mp4",
               "Cam2-bad.mp4", "Cam2-list.mp4", "Cam2-nojson.mp4", "Cam2-noclip.mp4", b"Cam2-ok.mp4", {"x": 1}]
        agent.farida_ev_batch(bad)
        for odd in (None, 7, "Cam2-ok", [None]): agent.farida_ev_batch(odd)
        self.assertEqual((len(agent._fev["q"]), agent._fev["err"]), (0, 5))           # the five broken ones are counted, never raised
        with mock.patch.object(agent, "_probe", side_effect=RuntimeError("ffprobe went away")):
            agent.farida_ev_batch(["Cam2-ok.mp4"])                                    # a failure inside one: counted too
        self.assertEqual((len(agent._fev["q"]), agent._fev["err"]), (0, 6))
        th = threading.Thread(target=agent.farida_ev_batch, args=(bad + ["Cam2-ok.mp4"],)); th.start(); th.join(10)   # as watch_faces runs it
        self.assertFalse(th.is_alive()); self.assertEqual(len(agent._fev["q"]), 1)
        self.assertEqual(len([d for d in self.diag if d.startswith("farida events:")]), 1)   # said once an hour
        self.assertNotIn("Cam2-", json.dumps(self.diag + self.logs))                  # no clip's name in a log

    def test_watch_faces_hands_each_batch_to_its_own_thread(self):
        """the 10-s loop never waits for her stills: after the memory cuts, one thread per new batch, whatever the TV and
        do-not-disturb do; none with the switch off"""
        class StopLoop(BaseException): pass
        real_sleep = time.sleep
        def sleep(s):   # the loop's own 10 s ends the test; any other sleep (another thread, subprocess) is real
            if s == 10 and threading.current_thread() is threading.main_thread(): raise StopLoop()
            real_sleep(s)
        script = os.path.join(self.d, "face_events.sh")
        with open(script, "w") as fh: fh.write("printf 'Cam2-1.mp4\\nCam3-2.mp4\\n'\n")
        stubs = {k: mock.Mock() for k in ("serve_clips", "face_setup", "person_setup", "meta_setup", "preroll_setup", "live_setup",
                                          "labels_setup", "range_setup", "holistic_test", "direct_relay_setup", "motion_setup",
                                          "hosts_setup", "memory_clip", "face_on_guard", "mix_only_round", "clip_round")}
        got, hold = [], threading.Event()
        def batch(names):
            got.append((names, stubs["memory_clip"].call_count, threading.current_thread() is threading.main_thread()))
            hold.wait(10)   # a slow ffmpeg
        def once():
            t0 = time.time()
            with self.assertRaises(StopLoop): agent.watch_faces()
            return time.time() - t0
        with mock.patch.multiple(agent, FACE_SCRIPT=script, CAM_FILE=os.path.join(self.d, "no-cameras.json"),
                                 FACE_ON_FILE=os.path.join(self.d, "no-face_tv.on"), mix_q=[], clip_seen=[0.0], farida_ev_batch=batch,
                                 _window_set=lambda: True, _ring_ok=lambda: False, **stubs), \
             mock.patch.object(agent.time, "sleep", side_effect=sleep):
            try:
                self.assertLess(once(), 5)                                            # round again without waiting for her batch
                for _ in range(200):
                    if got: break
                    real_sleep(0.02)
                self.assertEqual(got, [(["Cam2-1.mp4", "Cam3-2.mp4"], 2, False)])    # after both memory cuts, in its own thread
                self.assertTrue(stubs["face_on_guard"].called)
                with open(agent.FEV_OFF, "w") as fh: fh.write("x")                    # the kill switch: no thread at all
                once(); real_sleep(0.2)
                self.assertEqual(len(got), 1)
                os.remove(agent.FEV_OFF)                                              # no thread to be had: the TV's round goes on
                real_start, n = threading.Thread.start, stubs["face_on_guard"].call_count
                def start(th):
                    if getattr(th, "_target", None) is batch: raise RuntimeError("can't start new thread")
                    return real_start(th)
                with mock.patch.object(threading.Thread, "start", start): once()
                self.assertEqual((len(got), stubs["face_on_guard"].call_count, agent._fev["err"]), (1, n + 1, 1))
                self.assertTrue(any("no thread for 2 new clips: RuntimeError" in d for d in self.diag), self.diag)
            finally: hold.set()

    def test_not_on_the_outside_door(self):
        self.clip("Cam2-a.mp4", "Cam2", event=time.time() - 60); agent._farida_ev_add("Cam2-a.mp4")
        eid = agent._fev["q"][0]["id"]
        s0 = socket.socket(); s0.bind(("127.0.0.1", 0)); port = s0.getsockname()[1]; s0.close()
        old = agent.OUT_PORT; agent.OUT_PORT = port
        try:
            threading.Thread(target=agent.serve_clips, args=(True,), daemon=True).start()
            for _ in range(100):
                try: socket.create_connection(("127.0.0.1", port), 0.2).close(); break
                except OSError: time.sleep(0.05)
        finally: agent.OUT_PORT = old
        for p in ("/farida/events?since=0", f"/farida/event/{eid}.jpg", f"/farida/event/{eid}.mp4"):
            r = urllib.request.Request(f"http://127.0.0.1:{port}{p}", headers={"X-Farida-Key": KEY})
            with self.assertRaises(urllib.error.HTTPError) as e: urllib.request.urlopen(r, timeout=5)
            self.assertEqual(e.exception.code, 404, p); e.exception.close()

    def test_heartbeat_says_her_events(self):
        agent._farida_hbt.update(t=0.0, fc={}, tk={})
        agent._farida_hb_in("", "wake:idle,sn:g12-s3-v1-f0-c2")
        self.assertEqual(json.loads(agent.farida_cmd("state"))["heartbeat"]["talk"]["sn"], "g12-s3-v1-f0-c2")
        agent._farida_hbt.update(t=0.0, fc={}, tk={})

    @unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "no ffmpeg here (the NAS has it)")
    def test_real_ffmpeg_still_in_memory(self):
        self.real = True
        fp = os.path.join(self.clips, "Cam2-real.mp4")
        r = REAL_RUN(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc=duration=8:size=640x360:rate=10", "-pix_fmt", "yuv420p", fp],
                     capture_output=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr[-300:])
        S = time.time() - 60
        with open(fp[:-4] + ".json", "w") as fh: json.dump({"camera": "Cam2", "start": S, "event": S + 2, "event_end": S + 4}, fh)
        self.assertEqual(agent._farida_ev_add("Cam2-real.mp4"), "add")
        x = agent._fev["q"][-1]
        self.assertEqual(x["img"][:2], b"\xff\xd8"); self.assertLess(len(x["img"]), 1000 * 1000)
        self.assertEqual((x["from"], x["till"]), (0.0, 8.0))
        self.assertEqual(sorted(os.listdir(self.clips)), ["Cam2-real.json", "Cam2-real.mp4"])   # the still never touched the disk
        self.assertEqual(self.get(f"/farida/event/{x['id']}.jpg")[::2], (200, x["img"]))

if __name__ == "__main__":
    unittest.main()
