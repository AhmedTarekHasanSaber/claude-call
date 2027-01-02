"""«فريدة» in his car (Dec 26): a second device with its own key and role; what it may ask, and that nothing of the tablet's moves by it."""
import json, os, sys, tempfile, threading, time, unittest, urllib.error, urllib.request
from unittest import mock
sys.path.insert(0, os.path.dirname(__file__))
import test_farida2 as f2  # noqa: E402
agent, car = f2.agent, f2.agent.farida_car
TAB, CAR, THIRD = f2.KEY, "c" * 64, "d" * 64


class FaridaCar(unittest.TestCase):
    port = 0
    setUpClass = classmethod(lambda cls: f2.Farida2.setUpClass.__func__(cls))

    def setUp(self):
        f2.Farida2.setUp(self); self.was = car.FILE; car.FILE = os.path.join(self.d, "farida_car.json")
        p = mock.patch.object(car, "LAST", os.path.join(self.d, "farida_car_last.json")); p.start(); self.addCleanup(p.stop); car.S["last_w"] = 0
        p = mock.patch.object(agent, "PLACE_GROUP_S", 0); p.start(); self.addCleanup(p.stop)   # (Dec 30: the grouping of several waits; one by one here)
        car.S.update(till=0.0, t=0.0, via="", v=0, ts="", dev={}, asked=0, no=0, polled=0.0); [car.S[k].clear() for k in ("lines", "rep", "hour")]
        for n, v in (("_wx_refresh", None), ("_farida_apk_sync", 0), ("_portal_cams", [{"name": "Cam2", "label": "x"}])):
            p = mock.patch.object(agent, n, return_value=v); p.start(); self.addCleanup(p.stop)

    def tearDown(self): car.TOLD.clear(); car.ARRIVE.clear(); car.FILE = self.was; car.S["till"] = 0.0; f2.Farida2.tearDown(self)

    def test_last_word_after_a_restart(self):
        """Jan 1, 2027: «never seen» after the house restarted was read as «she never reached it», and she had"""
        self.assertIn("no word of hers", car.last())
        t = time.time() - 7200; car.seen("ts", now=t); car.seen("ts", now=t + 60)
        self.assertEqual(json.load(open(car.LAST))["t"], int(t))   # (one write a quarter of an hour)
        car.S["t"] = 0.0; w = time.strftime("%m-%d %H:%M", time.localtime(t))
        self.assertIn(w, car.last()); self.assertIn(w, car.view())

    def test_a_talk_keeps_its_own_time(self):
        t = int(time.time()) - 3600; L = [{"r": "he", "t": "صباح الخير"}]
        agent._mind["talks"].clear()
        for t0 in (t, time.time() + 9999, "x", True): agent.farida_talk_in({"lines": L, "t0": t0, "_car": True})
        self.assertEqual([x.get("t0") for x in agent._mind["talks"]], [t, None, None, None])
        v = json.loads(agent._farida_talks_view(60))["talks"]; self.assertEqual(sum("began" in x for x in v), 1)
        agent._mind["talks"].clear()

    def ask(self, path, key=CAR, obj=None):
        rq = urllib.request.Request(f"http://127.0.0.1:{self.port}{path}", data=None if obj is None else json.dumps(obj).encode(), headers={"X-Farida-Key": key} if key else {})
        try:
            with urllib.request.urlopen(rq, timeout=5) as r: return r.status, json.loads(r.read())
        except urllib.error.HTTPError as e:
            with e: return e.code, json.loads(e.read())

    def let_in(self): self.assertIn("10 min", agent.farida_cmd("pair car")); self.assertEqual(self.ask("/farida/home.json?v=121")[1].get("role"), "car")

    def test_only_after_pair_car_and_only_one(self):
        c, h = self.ask("/farida/home.json?v=5"); self.assertEqual((c, h.get("role"), h["cams"]), (200, None, []))
        self.assertEqual(self.ask("/farida/conf.json")[0], 403); self.assertFalse(os.path.exists(car.FILE))
        self.let_in(); self.assertEqual(self.ask("/farida/home.json", THIRD)[1].get("role"), None); self.assertEqual(self.ask("/farida/conf.json", THIRD)[0], 403)
        self.assertNotIn(CAR, f2.jbytes(car.FILE).decode()); self.assertEqual(os.stat(car.FILE).st_mode & 0o777, 0o600)
        self.assertEqual(self.ask("/farida/home.json", TAB)[1].get("role"), "tablet"); self.assertNotIn("role", self.ask("/farida/home.json", "")[1]); self.assertIsNone(agent._farida_gate("/farida/conf.json", "10.0.0.40", TAB))
        agent.farida_cmd("car forget"); self.assertEqual(self.ask("/farida/conf.json")[0], 403)

    def test_the_place_closes_and_never_opens_from_outside(self):
        car.arm(now=time.time() - 601); self.assertFalse(car.take(CAR, True)); car.arm(); self.assertFalse(car.take(CAR, False)); self.assertFalse(car.take("short", True)); self.assertTrue(car.take(CAR, True))
        self.assertTrue(car.is_car(CAR)); self.assertFalse(car.take(THIRD, True))
        os.remove(agent.FARIDA_FILE); self.assertIn("no tablet", agent.farida_cmd("pair car")); self.assertEqual(car.S["till"], 0.0)

    def test_the_tablet_asking_while_it_is_open_doesnt_take_it(self):
        agent.farida_cmd("pair car"); self.ask("/farida/home.json", TAB); self.assertFalse(car.is_car(TAB)); self.assertGreater(car.S["till"], time.time()); self.let_in()

    def test_what_it_may_ask(self):
        self.let_in()
        for p in ("/farida/cams.json", "/farida/people", "/farida/events", "/farida/stills.json", "/farida/board.json", "/farida/apps.json", "/farida/moves.json", "/farida/name", "/farida/selftest", "/farida/event/0123456789ab.jpg", "/farida/meet/x"):
            self.assertEqual(self.ask(p)[0], 403, p)
        with mock.patch.object(agent, "handle", side_effect=AssertionError("ran")), mock.patch.object(agent, "devices", side_effect=AssertionError("ran")):
            for p in ("/farida/star", "/farida/voice", "/farida/people", "/farida/heard", "/farida/meet"):
                self.assertEqual(self.ask(p, obj={"id": "1", "text": "x"})[0], 403, p)
        self.assertEqual(self.ask("/farida/hb")[0], 200)

    def test_her_memory_is_read_and_written(self):   # Dec 29: «فريده العربيه ليها full access . read and write»
        self.let_in(); view = {"people": {"p1": {"facts": ["بتحب الرسم"], "bond": ["x"], "ask": ["y"], "talks": 3}, "gone1": {"facts": ["z"]}}, "house": ["h"], "self": ["s"], "lessons": [], "kids": {"p1": [1, 1, 0]}, "bd": {"p1": "2020-05-01"}, "gone": ["g"], "at": 5}
        with mock.patch.object(agent, "_farida_mind_view", return_value=view), mock.patch.object(agent, "_mind_people_names", return_value={"p1": {"name": "سلمى", "role": "family", "notes": ["n"], "who": "w"}}): c, m = self.ask("/farida/mind.json")
        self.assertEqual((c, m["people"], m["names"], m["house"]), (200, {"p1": {"facts": ["بتحب الرسم"], "bond": ["x"], "ask": ["y"]}}, {"p1": ["سلمى", "family"]}, ["h"]))
        who = {"o1": {"name": "كريم", "role": "owner", "notes": [], "who": "", "how": "", "seen_at": 0}, "p1": {"name": "سلمى", "role": "family", "notes": [], "who": "", "how": "", "seen_at": 0}}
        store = {"people": {}, "house": [], "self": [], "lessons": [], "gone": [], "at": 0}; mem = {**agent._mind, "talks": [], "past": []}
        facts = lambda k: [f["t"] for f in (store["people"].get(k) or {}).get("facts") or []]
        with mock.patch.object(agent, "_mind_people_names", return_value=who), mock.patch.object(agent, "_mind_store", return_value=store), mock.patch.object(agent, "_mind_save", lambda *a, **k: None), mock.patch.dict(agent._mind, mem), mock.patch.object(agent, "_farida_bday", lambda t, **k: "حفظت عيد ميلادها" if "ميلاد" in t else None):
            put = lambda act, fact, about="": self.ask("/farida/mind", obj={act: {"fact": fact, "about": about}})
            self.assertEqual(put("add", "بيحب القهوة من غير سكر")[0], 200); self.assertEqual(put("add", "عندها تمرين سباحة يوم التلات", "سلمى")[0], 200); self.assertEqual(put("add", "السخان بيتصلح بكرة", "house")[0], 200); self.assertEqual(put("add", "سلمى بتخاف من الضلمة")[0], 200)
            self.assertEqual((facts("o1"), facts("p1"), [f["t"] for f in store["house"]]), (["بيحب القهوة من غير سكر"], ["عندها تمرين سباحة يوم التلات", "سلمى بتخاف من الضلمة"], ["السخان بيتصلح بكرة"]))
            self.assertIn("حفظت", put("add", "عيد ميلاد سلمى ٥ مارس")[1]["result"]); self.assertEqual(facts("p1")[2:], [])
            self.assertFalse(put("forget", "بيلعب شطرنج كل يوم")[1]["changed"]); self.assertEqual(store["gone"], []); self.assertTrue(put("forget", "سلمى بتخاف من الضلمة")[1]["changed"]); self.assertEqual(facts("p1"), ["عندها تمرين سباحة يوم التلات"])
            self.assertEqual(put("forget", "القهوة")[0], 400); self.assertEqual(self.ask("/farida/mind", obj={"x": 1})[0], 400)
            c, b = self.ask("/farida/talk", obj={"lines": [{"r": "he", "t": "أنا تعبان النهارده", "w": "p1"}, {"r": "she", "t": "سلامتك"}], "who": ["p1"], "pal": 1, "place": "home", "mins": 2}); self.assertEqual((c, b["kept"]), (200, True))
            t = agent._mind["talks"][-1]; self.assertEqual((t["who"], t["place"]), (["o1"], "car")); self.assertNotIn("pal", t); self.assertNotIn("w", t["lines"][0]); self.assertIn(agent.CAR_TALK, agent._mind_prompt([t], []))
        self.assertEqual(self.ask("/farida/talk", THIRD, obj={"lines": []})[0], 403); self.assertEqual(self.ask("/farida/mind.json", THIRD)[0], 403)

    def test_his_words_voice_and_distance_go_to_the_house(self):   # Dec 26: «سجّلي رسالة ابعتيها لي اللي في البيت»، «تبعت مكاني»
        import base64
        self.let_in(); acts = []
        with mock.patch.object(agent, "farida_act", side_effect=lambda c, a=None: acts.append((c, a))):
            self.assertEqual(self.ask("/farida/carmsg", obj={"kind": "text", "text": "جاي بعد ربع ساعة"})[0], 200)
            self.assertEqual(self.ask("/farida/carmsg", obj={"kind": "place", "km": 4.2, "min": 9})[0], 200)
            c, b = self.ask("/farida/carmsg", obj={"kind": "voice", "audio": base64.b64encode(b"x" * 4000).decode(), "mime": "audio/webm", "secs": 5})
            self.assertEqual(c, 200)
        says = [a for c, a in acts if c == "say"]
        self.assertEqual(len(says), 3); self.assertIn("جاي بعد ربع ساعة", says[0]); self.assertIn("4.2", says[1]); self.assertIn("صوتية", says[2])
        self.assertEqual(self.ask(f"/farida/carmsg/{b['id']}")[0], 403)   # (the car plays nothing back: the tablet does)
        self.assertEqual(self.ask("/farida/carmsg", key="", obj={"kind": "text", "text": "x"})[0], 403)
        self.assertEqual(self.ask("/farida/carmsg", obj={"kind": "voice", "audio": "!!"})[0], 400)

    def test_his_arrival_on_the_tv_by_a_key_of_its_own_for_five_minutes(self):   # Dec 26: «يتفتح خريطه علي ال TV … Pin بصورتي»
        self.let_in(); calls, said = [], []; v = ["24"]
        def tv(*a, **k): calls.append(a); return v[0] if a[0] == "appver" else "on" if a[0] == "status" else "arrive shown"
        with mock.patch.object(agent, "farida_act"), mock.patch.object(agent, "farida_tv_arrive"): self.ask("/farida/carmsg", obj={"kind": "arrive", "place": "home", "lat": 30.1, "lon": 31.2})
        with mock.patch.object(agent, "tv", tv), mock.patch.object(agent, "diag", said.append), mock.patch.object(agent.farida_map, "have", return_value=True), mock.patch.object(agent.farida_map, "view", return_value={"roads": []}):
            self.assertEqual(agent.farida_tv_arrive(), "shown"); c = calls[-1]; self.assertEqual(c[:3], ("arrive", "30.1", "31.2")); self.assertTrue(c[4].endswith("/map.json"))
            p = "/arrive/" + c[4].split("/arrive/")[1]; self.assertEqual(self.ask(p, key="")[0], 200); self.assertEqual(self.ask("/arrive/" + "0" * 32 + "/map.json", key="")[0], 404)
            self.assertEqual(agent._tv_arrive_get(p, now=time.time() + 400)[0], 404); v[0] = "23"; agent.farida_tv_arrive(); self.assertEqual(calls[-1][4], ""); self.assertEqual(self.ask(p, key="")[0], 404)   # (an older one draws no lines; a new arrival, a new key)
        self.assertFalse([x for x in said if "30.1" in x or "31.2" in x])

    @mock.patch.object(agent.farida_car, "CAM_ASK", True)   # (held till he says so; the code is ready)
    def test_he_arrives_and_the_house_says_it_with_his_place_for_the_map(self):   # Dec 26: «بابا فالبيت … بابا فالشغل»
        self.let_in(); acts = []
        with mock.patch.object(agent, "farida_tv_arrive"), mock.patch.object(agent, "farida_act", side_effect=lambda c, a=None: acts.append((c, a))):
            for o in ({"kind": "arrive", "place": "home", "lat": 30.1, "lon": 31.2}, {"kind": "arrive", "place": "work", "lat": 30.2, "lon": 31.3},
                      {"kind": "arrive", "place": "other", "name": "كارفور", "lat": 30.3, "lon": 31.4}):
                self.assertEqual(self.ask("/farida/carmsg", obj=o)[0], 200)
            self.assertEqual(self.ask("/farida/carmsg", obj={"kind": "arrive", "lat": "x"})[0], 400)
        self.assertEqual([c for c, _ in acts], ["map"] * 3); self.assertEqual(acts[-1][1], agent.farida_car.arrive()["id"])   # (build 139: her map says the line itself)
        says = [m["say"] for m in list(agent.farida_car.MSGS)[-3:]]
        self.assertEqual(says, ["بابا وصل البيت", "بابا وصل الشغل", "بابا في كارفور"])
        a = agent.farida_car.arrive(); self.assertEqual((a["lat"], a["place"], a["name"]), (30.3, "other", "كارفور"))
        self.assertEqual(self.ask("/farida/carplace.json")[0], 403)   # (the tablet's: the car itself is refused)
        for p in ("carmap.json", "carpin.jpg"): self.assertEqual(self.ask("/farida/" + p)[0], 403)
        with mock.patch.object(agent, "farida_tv_arrive"), mock.patch.object(agent, "farida_act"): self.ask("/farida/carmsg", obj={"kind": "arrive", "place": "shop", "lat": 30.4, "lon": 31.4})
        self.assertEqual(agent.farida_car.arrive()["say"], "بابا بيشتري الطلبات"); self.assertRaises(ValueError, agent.farida_act, "map", "0" * 12)
        self.assertEqual(agent.farida_car.arrive(now=time.time() + 7 * 3600), {})

    def test_a_question_about_the_cameras_is_answered_a_picture_never(self):   # Dec 26: «تعرف لي مين بيأكسس الكاميرات»
        for t in ("مين دخل على الكاميرات النهارده", "إيه اللي حصل في كاميرا الباب", "مين بيشوف الكاميرات دلوقتي"): self.assertIsNone(agent.farida_car.allow("/farida/cmd", {"text": t, "sure": True}), t)
        for t in ("وريني الكاميرات", "افتحي الكاميرا", "ابعتيلي صورة من الكاميرا", "شغلي اللايف"): self.assertEqual(agent.farida_car.allow("/farida/cmd", {"text": t, "sure": True})[0], 403, t)

    def test_orders_of_the_house_and_the_ones_that_ask_first(self):
        self.let_in(); ran = []; dev = []; go = threading.Event()
        def did(p, resume=None, origin=None, cid=""): ran.append((p, origin, cid)); go.set()
        with mock.patch.object(agent, "handle", side_effect=did), mock.patch.object(agent, "devices", side_effect=lambda m, out=None: (dev.append(json.loads(m["command"])), out({"id": m["id"], "kind": "devices", "result": "✓"}))):
            self.assertEqual(self.ask("/farida/cmd", obj={"id": "c1", "text": "شغلي التلفزيون", "said": "شغلي التلفزيون"})[0], 200); self.assertTrue(go.wait(3)); self.assertEqual(ran[0][1:], ("car", "c1")); self.assertIn("العربية", ran[0][0])
            for t in ("وريني الكاميرات", "هاتي كاميرة الباب على التلفزيون", "افتحي الكاميرا", "شغلي البث المباشر على التلفزيون", "شغلي اللايف", "وريني الباب على التلفزيون", "سجلي إن عيد ميلاد سلمى بكرة", "افتكري معلومة عن سلمى"): self.assertEqual(self.ask("/farida/cmd", obj={"id": "c2", "text": t, "sure": True})[0], 403, t)
            for t in ("اقفلي الراوتر", "اقطعي النت عن اللابتوب", "امسحي الأفلام", "افتحي الباب", "اعملي ريستارت للـ NAS", "ابعتي رسالة", "نزلي المكتب", "ارفعي المكتب", "ممكن تقفلي النت", "واقفلي النت", "هتمسحي الأفلام", "ابعتيله رسالة وقوليله اتأخرت", "انقلي الأفلام لفولدر تاني", "اقفلي النت عن نور", "اقفلي النت والتلفزيون", "اعملي اللي قلتلك عليه"): self.assertEqual(self.ask("/farida/cmd", obj={"id": "c3", "text": t})[0], 409, t)
            for t in ("اقفلي التلفزيون", "شغلي نشرة الأخبار على التلفزيون", "وطي الصوت", "طفي النور", "شغلي أغنية على ياسمينا", "علي صوت التلفزيون", "شغلي فيلم كرتون على التلفزيون", "إيه أخبار البيت", "مين في البيت"): self.assertFalse(car.risky("/farida/cmd", {"text": t}), t)
            n = len(ran); go.clear(); self.assertEqual(self.ask("/farida/cmd", obj={"id": "c4", "text": "اقفلي الراوتر", "sure": True})[0], 200); self.assertTrue(go.wait(3)); self.assertEqual(len(ran), n + 1)
            self.assertEqual(self.ask("/farida/cmd", obj={"id": "c5", "text": "اقفلي الراوتر", "sure": "yes"})[0], 409)
            for o in ({"op": "farida_kid_play", "key": "1"}, {"op": "act", "what": "live_on"}, {"op": "farida_pics"}, {"op": "act", "what": "nas_update"}, {"set": "farida_conf"}, {"op": "act", "what": "desk", "set": "farida_conf"}, []): self.assertIn(self.ask("/farida/devices", obj=o)[0], (400, 403), o)
            self.assertEqual(dev, []); self.assertEqual(self.ask("/farida/devices", obj={"op": "act", "what": "pause", "mac": "x"})[0], 409); self.assertEqual(self.ask("/farida/devices", obj={"op": "act", "what": "desk", "args": ["go", "80"]})[0], 409); self.assertEqual(dev, [])
            for o in ({"op": "act", "what": "desk", "args": ["status"]}, {"op": "act", "what": "desk", "args": ["stop"]}, {"op": "act", "what": "resume", "mac": "x"}, {"op": "act", "what": "pause", "mac": "x", "sure": True}): self.assertEqual(self.ask("/farida/devices", obj=o)[0], 200, o)

    def test_a_cars_answer_goes_to_the_car_only(self):
        self.let_in(); self.ask("/farida/out?since=0")
        with mock.patch.object(agent, "run_claude", return_value=("اتعمل", "s")), mock.patch.object(agent, "report") as rep:
            agent.handle("x", origin="car", cid="c9"); self.assertFalse(rep.called); self.assertEqual([(x["id"], x["kind"]) for x in self.ask("/farida/out?since=0")[1]], [("c9", "answer")]); self.assertEqual([x for x in agent._farida_out(0) if x["id"] == "c9"], [])
            car.S["polled"] = 0; agent.handle("x", origin="car", cid="c10"); self.assertTrue(rep.called); self.assertEqual(rep.call_args[1], {"phone_only": True})
        with mock.patch.object(agent, "_report_flush"):
            agent._fout["polled"] = car.S["polled"] = time.time(); n, m = len(car.S["rep"]), len(agent._farida_out(0)); agent.report("late", "s", phone_only=True); agent._rep["q"].clear(); self.assertEqual((len(car.S["rep"]), len(agent._farida_out(0))), (n, m)); agent._fout["polled"] = 0.0
        self.assertIn("وقال أيوه", car.order("x", True)); self.assertNotIn("وقال أيوه", car.order("x"))

    def test_its_settings_and_the_houses_reports(self):
        self.let_in(); agent._farida_conf_write({"key": f2.GEMINI, "voice": "Kore", "call": "x", "v": 3, "forget": ["p1"], "enroll": 1})
        c = self.ask("/farida/conf.json")[1]; self.assertEqual((c["key"], c["role"], c["v"]), (f2.GEMINI, "car", 3)); self.assertLessEqual(set(c), set(car.CONF) | {"role", "name", "box"})
        agent._farida_out_add("answer", "an answer of the tablet"); agent._fout["polled"] = 0.0
        with mock.patch.object(agent, "_report_flush"):
            agent.report("too early", "s"); self.assertEqual(self.ask("/farida/out?since=0")[1], [])   # (nobody in the car listened)
            agent.report("somebody is at the door", "s"); agent._rep["q"].clear()
        o = self.ask("/farida/out?since=0")[1]; self.assertEqual([(x["text"], x["kind"]) for x in o], [("somebody is at the door", "report")]); self.assertFalse(agent._farida_listens())
        self.assertEqual(self.ask(f"/farida/out?since={o[0]['t']}")[1], []); self.assertEqual([x["kind"] for x in agent._farida_out(0)], ["answer"])

    def test_pair_never_makes_the_car_the_tablet(self):
        agent._farida_paired(TAB, "10.0.0.40")
        agent.farida_cmd("pair car"); agent.farida_cmd("pair"); self.assertFalse(car.open_now())
        agent._farida_paired(TAB, "10.0.0.40"); self.let_in(); agent.farida_cmd("pair"); self.assertEqual(self.ask("/farida/people")[0], 403); self.assertFalse(os.path.exists(agent.FARIDA_FILE))
        self.assertTrue(agent._farida_paired(TAB, "10.0.0.40")); self.assertTrue(car.is_car(CAR))

    def test_twice_at_once_a_broken_file_and_many_errors(self):
        agent._farida_paired(TAB, "10.0.0.40"); car.arm(); got = []
        ts = [threading.Thread(target=lambda: got.append(car.take(CAR, True))) for _ in range(12)]; [t.start() for t in ts]; [t.join() for t in ts]; self.assertEqual(got, [True] * 12)
        self.ask("/farida/diag", obj={"errors": ["error %s" % (chr(97 + i) * 4) for i in range(26)]}); self.assertLessEqual(sum("farida car: error" in x for x in self.diag), 12)
        for bad in ('{"key": "\u0639\u0631"}', "[1]", "{", ""):
            with open(car.FILE, "w") as fh: fh.write(bad)
            self.assertFalse(car.is_car(CAR)); self.assertEqual(self.ask("/farida/hb", TAB)[0], 200)
        os.remove(car.FILE); car.FILE = "/nowhere/x.json"; car.arm(); self.assertFalse(car.take(CAR, True)); self.assertTrue(car.open_now())

    def test_the_tablets_state_never_moves(self):
        agent._farida_seen.update(t=0.0, ip="", v=0); was = (dict(agent._farida_ts), dict(agent._farida_hbt), dict(agent._fdiag["dev"]), dict(agent._fasked)); self.let_in()
        self.ask("/farida/home.json?v=121&ts=Running&fc=cam.off&tk=act.9&upd=1"); self.ask("/farida/home.json?v=9", THIRD)
        self.ask("/farida/diag", obj={"dev": {"v": "121", "net": "mobile"}, "errors": ["boom 10.1.2.3", "boom 10.1.2.3"]})
        self.assertEqual((dict(agent._farida_ts), dict(agent._farida_hbt), dict(agent._fdiag["dev"]), dict(agent._fasked)), was); self.assertEqual((agent._farida_seen["ip"], agent._farida_seen["v"]), ("", 0))
        v = json.loads(agent.farida_cmd("car")); self.assertEqual((v["paired"], v["app"], v["device"]["net"], v["errors"][0]["e"], v["errors"][0]["n"]), (True, 121, "mobile", "boom <ip>", 2)); self.assertNotIn(CAR, json.dumps(v))

    def test_its_name_heard_is_nobodys_voice(self):
        self.let_in(); got = []
        with mock.patch.object(agent, "farida_hear_in", side_effect=lambda o: (got.append(o), (200, {}))[1]): self.ask("/farida/hear", obj={"pcm": "AA==", "keep": 1, "who": "k1"}); self.ask("/farida/hear", TAB, {"pcm": "AA==", "keep": 1})
        self.assertEqual([(o["_lan"], "keep" in o, "who" in o, o["_car"]) for o in got], [(False, False, False, True), (True, True, False, False)])

    def test_her_ears_and_talk_in_numbers(self):
        self.let_in(); self.ask("/farida/home.json?v=132&tk=wake:3,gok:2,zz:1,why:a%20b")
        with mock.patch.object(agent, "farida_hear_in", side_effect=[(200, {"name": True, "sure": True, "why": "ok", "text": "words"}), (503, {"error": "x"})]):
            for _ in range(2): self.ask("/farida/hear", obj={"pcm": "AA=="})
        v = json.loads(agent.farida_cmd("car")); self.assertEqual(v["talk"], {"wake": "3", "gok": "2", "why": "ab"}); self.assertEqual({k: v["ears"][k] for k in ("n", "names", "sure", "why")}, {"n": 2, "names": 1, "sure": 1, "why": {"ok": 1, "503": 1}}); self.assertNotIn("words", json.dumps(v))

    def test_his_places_go_to_the_car(self):   # build 136: home, work, shop; the point is in no answer, no log (his tablet has them too since build 147)
        import tempfile, stat; car = agent.farida_car; d = tempfile.mkdtemp(); f = os.path.join(d, "p.json")
        with mock.patch.object(car, "PLACES", f), mock.patch.object(agent, "diag") as log:
            self.assertNotIn("places", car.conf({"key": "k"}))
            for k in ("home", "work", "shop"):
                r = agent.farida_cmd(f"place {k} 12.345678,23.456789"); self.assertIn("kept", r); self.assertNotIn("12.3", r)
            self.assertEqual(stat.S_IMODE(os.stat(f).st_mode), 0o600)
            p = car.conf({"key": "k"})["places"]; self.assertEqual(sorted(p), ["home", "shop", "work"]); self.assertEqual(p["shop"]["p"], "12.345678,23.456789"); self.assertGreater(p["home"]["at"], 1e12)
            self.assertNotIn("12.3", agent.farida_cmd("place home")); self.assertNotIn("12.3", json.dumps(car.view())); self.assertIn("kept", agent.farida_cmd("place work"))
            for bad in ("place", "place home 1,2", "place gym 12.345,23.456", "place home 95.1234,23.4567", "place home 12.3456,23.4567; x"): agent.farida_cmd(bad)
            self.assertEqual(car.conf({})["places"]["home"]["p"], "12.345678,23.456789"); agent.farida_cmd("place shop off"); self.assertEqual(car.conf({})["places"]["shop"]["p"], ""); self.assertNotIn("shop", car.places())
            self.assertNotIn("12.3", str(log.mock_calls))

    def _pl(self):
        import tempfile
        f = os.path.join(tempfile.mkdtemp(), "p.json"); m = mock.patch.object(car, "PLACES", f); m.start(); self.addCleanup(m.stop)
        P = agent.farida_places; P.save({"id": "home", "la": 12.111111, "lo": 23.111111}); P.save({"id": "work", "la": 12.222222, "lo": 23.222222}); return P

    def test_his_tablet_says_he_arrived_and_left(self):   # Dec 28 «بابا في الشغل … لما امشي من الشغل يقول لهم بابا مشي من الشغل»
        P = self._pl(); self.ask("/farida/home.json", TAB); acts = []; said = []; post = lambda o, key=TAB: self.ask("/farida/carmsg", key, o)
        with mock.patch.object(agent, "farida_tv_arrive", side_effect=lambda *a: said.append(car.arrive()["say"])), mock.patch.object(agent, "farida_act", side_effect=lambda c, a=None: acts.append(c)), mock.patch.object(agent, "diag") as log:
            self.assertEqual(self.ask("/farida/conf.json", TAB)[1]["places"]["work"]["p"], "12.222222,23.222222")
            self.assertEqual(post({"kind": "arrive", "place": "work"})[0], 200); time.sleep(.1); self.assertEqual(post({"kind": "leave", "place": "work"})[0], 200); time.sleep(.1)
            self.assertEqual(said, ["بابا وصل الشغل", "بابا خارج من الشغل"]); self.assertEqual(acts, ["map", "map"]); self.assertEqual((car.arrive()["lat"], car.arrive()["lon"]), (12.22222, 23.22222))
            self.let_in(); self.assertTrue(post({"kind": "leave", "place": "work"}, CAR)[1]["again"]); self.assertEqual(len(said), 2)   # (the car with him: once)
            car.msg_in({"kind": "arrive", "place": "other", "lat": 1, "lon": 2, "name": "x"}); self.assertTrue(post({"kind": "leave", "place": "work"})[1]["again"]); self.assertEqual(car.arrive()["place"], "other")   # (the tablet in his bag says it late: the newer place stays)
            for o in ({"kind": "text", "text": "x"}, {"kind": "place", "km": 1}, {"kind": "arrive", "place": "shop"}, {"kind": "arrive", "place": "other", "lat": 1, "lon": 2}, {"kind": "voice", "audio": "eA=="}): self.assertEqual(post(o)[0], 403, o)
            self.assertEqual(post({"kind": "arrive", "place": "work"}, THIRD)[0], 403)
            P.save({"id": "home", "on": False}); self.assertTrue(post({"kind": "arrive", "place": "home"})[1]["off"]); time.sleep(.1); self.assertEqual(len(said), 2)
        self.assertNotIn("12.2", str(log.mock_calls)); self.assertNotIn("الشغل", str(log.mock_calls))

    def test_each_way_has_its_switch_and_words(self):
        P = self._pl(); g = lambda k="work": next(x for x in agent.farida_places_op({})["farida_places"] if x["id"] == k); st = lambda **o: agent.farida_places_op({"set": {"id": "work", **o}})
        x = g(); self.assertEqual((x["arrive"], x["leave"]), ({"on": True, "text": "", "auto": "بابا داخل على الشغل"}, {"on": True, "text": "", "auto": "بابا خارج من الشغل"}))
        st(leave_on=False); x = g(); self.assertEqual((x["arrive"]["on"], x["leave"]["on"], x["on"]), (True, False, True)); self.assertNotIn("بابا خارج من الشغل", P.lines()); self.assertIn("بابا داخل على الشغل", P.lines())
        st(arrive_text=" بابا في\nالمكتب «دلوقتي» "); x = g(); self.assertEqual((x["in"], x["arrive"]["text"], x["arrive"]["auto"]), ("بابا في المكتب دلوقتي", "بابا في المكتب دلوقتي", "بابا داخل على الشغل")); self.assertIn("بابا في المكتب دلوقتي", P.lines())
        self.assertEqual(car.msg_in({"kind": "arrive", "place": "work"})[2], "بابا في المكتب دلوقتي"); self.assertTrue(car.msg_in({"kind": "leave", "place": "work"})[1]["off"])
        st(arrive_text=""); self.assertEqual(g()["in"], "بابا داخل على الشغل"); st(on=False); x = g(); self.assertEqual((x["arrive"]["on"], x["leave"]["on"], x["on"]), (False, False, False))
        st(leave_on=True); x = g(); self.assertEqual((x["arrive"]["on"], x["leave"]["on"]), (False, True)); st(on=True); x = g(); self.assertEqual((x["arrive"]["on"], x["leave"]["on"]), (True, True))

    def test_the_phone_back_after_a_silence_says_nothing_twice(self):
        P = self._pl(); car.TOLD.clear(); self.addCleanup(lambda: P._ph.update(at="", cand="", t=0.0, was=0.0)); now = time.time(); n = lambda k, p, t, **o: car.msg_in({"kind": k, "place": p, **o}, t)[1]
        P._ph.update(at="work", cand="", t=now); self.assertTrue(n("arrive", "other", now, lat=1, lon=2, name="x").get("id"))   # (the car's stop at a place that isn't his: only the car knows)
        self.assertTrue(n("arrive", "home", now + 3000).get("id")); P._ph.update(was=now); self.assertTrue(n("arrive", "home", now + 6000, _src="phone")["again"])   # (the car said it while the phone was dead)
        P._ph.update(was=now + 6500); self.assertTrue(n("arrive", "home", now + 6600, _src="phone").get("id"))   # a short errand: home again is news again

    def test_his_phone_is_the_judge(self):
        P = self._pl(); car.TOLD.clear(); P._ph.update(at="", cand="", t=0.0, was=0.0); old = P.KEEP; P.KEEP = os.path.join(tempfile.mkdtemp(), "at.json"); self.addCleanup(setattr, P, "KEEP", old); self.addCleanup(lambda: P._ph.update(at="", cand="", t=0.0)); W, H, F = (12.222222, 23.222222), (12.111111, 23.111111), (12.5, 23.5); t = time.time()
        f = lambda p, dt, acc=20, lan=False, **k: P.fix({"la": p[0], "lo": p[1], "acc": acc, **k}, lan, t + dt)
        self.assertFalse(P.phone_judges(t)); self.assertEqual(f(H, 0), ("home", 0)); self.assertIsNone(P.settle(t + 900)); self.assertTrue(P.phone_judges(t + 60)); self.assertFalse(P.phone_judges(t + 3600))
        self.assertTrue(car.msg_in({"kind": "arrive", "place": "work"}, t + 60)[1]["phone"]); self.assertEqual(car.TOLD, {})   # the tablet, left somewhere else
        self.assertEqual(f(F, 100)[0], "out"); self.assertEqual(f(H, 200), ("home", 0)); self.assertIsNone(P.settle(t + 900))   # one wild fix
        self.assertEqual(f(F, 895), ("out", P.HOLD_OUT + P.LATE)); self.assertEqual(f(H, 897), ("home", 0)); self.assertEqual(f((12.13, 23.111111), 900), ("out", P.HOLD_OUT)); self.assertEqual(f(H, 901), ("home", 0)); self.assertEqual(f((12.13, 23.111111), 960)[0], "out"); self.assertEqual(P._ph["need"], P.HOLD_CLEAR); self.assertEqual(f(H, 961), ("home", 0)); self.assertEqual(f((12.1175, 23.111111), 1000), ("out", P.HOLD_OUT)); self.assertIsNone(P.settle(t + 1110)); self.assertEqual(f(F, 1060), ("out", 1)); P._kept(); P._ph.update(at="", cand=""); P._kept(True); self.assertEqual(P.settle(t + 1061), ("leave", "home")); self.assertIsNone(P.settle(t + 2000))
        self.assertEqual(f(W, 2000)[0], "work"); self.assertIsNone(P.settle(t + 2170)); self.assertEqual(f(F, 2175), ("out", 0)); self.assertIsNone(P.settle(t + 2900))   # passing by
        P._ph.update(at="out", cand=""); self.assertEqual(f(W, 2950)[0], "work"); f((12.23, 23.222222), 2990, 900); self.assertEqual(P._ph["cand"], "work"); f((12.2345, 23.222222), 2995, 600); self.assertEqual(P._ph["cand"], ""); P._ph.update(at="home")   # driven past it: a coarse fix clears it only when it can't be there
        self.assertEqual(f(W, 3000, 700), ("", 0)); self.assertEqual(f(W, 3000)[0], "work"); self.assertEqual(P.settle(t + 3000 + P.HOLD + P.LATE), ("arrive", "work")); self.assertLessEqual(P.HOLD, 120); self.assertLessEqual(P.HOLD_OUT, 120)   # (a coarse fix alone says nothing)
        self.assertEqual(f((12.2245, 23.222222), 4000), ("work", 0)); self.assertEqual(f(F, 5000, lan=True), ("home", P.HOLD_LAN)); self.assertEqual(P.settle(t + 5000 + P.HOLD_LAN), ("arrive", "home"))   # past its edge is still there; the house's own Wi-Fi is home
        for bad in ({}, {"la": "x", "lo": 1}, {"la": float("nan"), "lo": 1}, {"la": 12.1, "lo": 23.1, "acc": 5000}, {"la": 12.1, "lo": 23.1, "age": 900}): self.assertEqual(P.fix(bad, False, t), ("", 0))
        said = []; old = agent.farida_car_msg_out; agent.farida_car_msg_out = said.append; self.addCleanup(setattr, agent, "farida_car_msg_out", old)
        P._ph.update(at="work", cand="out", since=time.time() - 999, need=1); agent.farida_fix_settle(); self.assertEqual([x["say"] for x in said], ["بابا خارج من الشغل"]); agent.farida_fix_settle(); self.assertEqual(len(said), 1)

    def _drive(self, P, who, a, b, t, kmh=50, acc=30, every=120):
        """a straight road from a to b (km north of home), one fix each two minutes as his phone sends them → what the house said, with how far he was from home"""
        said = []; old = agent.farida_car_msg_out; agent.farida_car_msg_out = lambda it: said.append((it["say"], round(x, 1))); x = a
        with mock.patch.object(agent.threading, "Timer"), mock.patch.object(agent.time, "time", side_effect=lambda: t[0]):
            try:
                while True:
                    agent.farida_fix({"la": 12.111111 + x / 111.195, "lo": 23.111111, "acc": acc}, False, who); t[0] += 5; agent.farida_fix_settle(who); t[0] += every - 5
                    if x == b: break
                    x = min(b, x + kmh * every / 3600) if b > x else max(b, x - kmh * every / 3600)
                for _ in range(4): agent.farida_fix({"la": 12.111111 + x / 111.195, "lo": 23.111111, "acc": acc}, False, who); t[0] += every; agent.farida_fix_settle(who)
            finally: agent.farida_car_msg_out = old
        return said

    def test_he_is_told_of_five_km_before(self):   # Dec 28 «قبل ما اوصل للمكان بمثلا 5 كيلو يأناونس إن أنا مثلا داخل على المكان أو خارج منه»
        P = self._pl(); km = lambda k: 12.111111 + k / 111.195; P.save({"id": "work", "la": km(20), "lo": 23.111111}); P.save({"id": "shop", "la": km(3), "lo": 23.116})
        def clean():
            car.TOLD.clear()
            for w in P.WHO: P._st[w].update(at="", cand="", since=0.0, need=0, t=0.0, was=0.0, near={}); P._way[w].update(last=None, path=0.0, trail=[], far={}, near={})
        old = P.KEEP; P.KEEP = os.path.join(tempfile.mkdtemp(), "at.json"); self.addCleanup(setattr, P, "KEEP", old); self.addCleanup(clean); clean(); t = [time.time()]
        with mock.patch.object(agent, "diag") as log:
            r = self._drive(P, "him", 0, 20, t); self.assertEqual([x[0] for x in r], ["بابا نزل من البيت", "بابا داخل على الشغل"]); self.assertLess(r[0][1], 2.1); self.assertTrue(15 <= r[1][1] <= 17, r)   # (the shop beside the road isn't where he goes; nothing at the door)
            t[0] += 8 * 3600; r = self._drive(P, "him", 20, 0, t); self.assertEqual([x[0] for x in r], ["بابا خارج من الشغل", "بابا داخل على البيت"]); self.assertGreater(r[0][1], 17.5); self.assertTrue(3 <= r[1][1] <= 5, r)
            t[0] += 7200; r = self._drive(P, "her", 20, 0, t, acc=60); self.assertEqual([x[0] for x in r], ["ماما خارجة من الشغل", "ماما داخلة على البيت"])   # (the same places, her own words)
            self.assertIn("ماما داخلة على الشغل", P.lines()); self.assertEqual(car.arrive()["who"], "her")
            P.save({"id": "shop", "la": km(-4), "lo": 23.111111}); t[0] += 7200; r = self._drive(P, "him", 0, -4, t, kmh=30); self.assertEqual([x[0] for x in r], ["بابا نزل من البيت", "بابا رايح يشتري الطلبات"])   # (nearer than 5 km: on the second half of the way)
            # updated on the way: not twice, and nothing at the door
            f = lambda k: agent.farida_fix({"la": km(k), "lo": 23.111111, "acc": 20}); said = []; clean(); P._st["him"].update(at="out", t=t[0] - 60); old = agent.farida_car_msg_out; agent.farida_car_msg_out = lambda it: said.append(it["say"])
            try:
                with mock.patch.object(agent.time, "time", side_effect=lambda: t[0]), mock.patch.object(agent.threading, "Timer"):
                    for k in (12, 10, 8, 6, 4.5): f(k); t[0] += 120
                    self.assertEqual(said, ["بابا داخل على البيت"]); car.TOLD.clear(); P._way["him"].update(last=None, trail=[], far={}, near={}); P._st["him"]["near"] = {}; P._kept(True); self.assertIn("home", P._st["him"]["near"])
                    for k in (4, 3, 2, 1, 0, 0, 0): f(k); t[0] += 130; agent.farida_fix_settle("him")
                    self.assertEqual(said, ["بابا داخل على البيت"]); self.assertEqual(P._st["him"]["at"], "home"); self.assertEqual(P._st["him"]["near"], {})
                    # turned back, then really there an hour later: it is said
                    said.clear(); clean(); P._st["him"].update(at="out", t=t[0] - 60)
                    for k in (12, 10, 8, 6, 4.5, 6, 8, 10): f(k); t[0] += 120
                    self.assertEqual(said, ["بابا داخل على البيت"]); self.assertNotIn(("him", "home", "near"), car.TOLD); t[0] += 1800
                    for k in (8, 6, 4.5): f(k); t[0] += 120
                    self.assertEqual(len(said), 2)
                    # work three km before home on the same road: never the wrong one
                    said.clear(); clean(); P.save({"id": "work", "la": km(3), "lo": 23.111111}); P._st["him"].update(at="out", t=t[0] - 60)
                    for k in (14, 12, 10, 8, 6.5, 5, 4): f(k); t[0] += 120
                    self.assertEqual(said, []); [f(k) for k in (2.2,)]; t[0] += 120; f(1.2); self.assertEqual(said, ["بابا داخل على البيت"]); P.save({"id": "work", "la": km(20), "lo": 23.111111})
            finally: agent.farida_car_msg_out = old
            P.save({"id": "work", "arrive_text": "بابا في المكتب"}); clean(); t[0] += 7200; self._drive(P, "him", 0, 20, t); self.assertEqual(car.arrive()["say"], "بابا في المكتب")   # (his own words: when he is there)
            P.save({"id": "home", "arrive_on": False}); t[0] += 7200; r = self._drive(P, "him", 20, 0, t); self.assertEqual([x[0] for x in r], ["بابا خارج من الشغل"])   # (his switch)
            P._way["him"].update(last=None, trail=[], far={}, near={}); self.assertEqual(P.coming({"la": km(4), "lo": 23.111111, "acc": 900}), ""); self.assertEqual(P.coming({}), "")
        self.assertNotIn("12.", str(log.mock_calls)); self.assertNotIn("الشغل", str(log.mock_calls)); self.assertNotRegex(open(P.KEEP).read(), r"(?<!\d)(12|23)\.\d")   # (no point; a time may end in 12)

    def test_he_controls_hers_from_his_app(self):   # «التحكم الكامل من farida mobile app»
        P = self._pl(); op = agent.farida_places_op; g = lambda: next(x for x in op({})["farida_places"] if x["id"] == "work"); self.addCleanup(lambda: P.her_set(True)); n = lambda k: car.TOLD.clear() or car.msg_in({"kind": k, "place": "work", "_who": "her"})
        self.assertEqual(op({})["farida_names"], {"him": "", "her": ""}); r = op({"names": {"her": " <سلمى>\u202e "}}); self.assertEqual((r["farida_names"], r["result"]), ({"him": "", "her": "سلمى"}, "✓ اتحفظ"))   # his names for the first two (Dec 30)
        self.assertEqual((P.say("home", False, {}, "her"), P.say("home", False, {}), P.auto("home", True, "البيت", "her")), ("سلمى وصلت البيت", "بابا وصل البيت", "سلمى نزلت من البيت")); self.assertEqual(os.stat(P._names_file()).st_mode & 0o777, 0o600)
        P._names["d"] = None; self.assertEqual(P.names()["her"], "سلمى"); op({"names": {"her": ""}}); self.assertEqual(P.say("home", False, {}, "her"), "ماما وصلت البيت")
        self.assertEqual(op({})["farida_her"], {"on": True, "ago": None}); self.assertEqual(g()["her"]["arrive"], {"on": True, "text": "", "auto": "ماما داخلة على الشغل"})
        op({"set": {"id": "work", "her_leave_on": False, "her_arrive_text": "ماما في المكتب"}}); x = g(); self.assertEqual((x["her"]["leave"]["on"], x["leave"]["on"], x["her"]["arrive"]["text"], x["arrive"]["text"]), (False, True, "ماما في المكتب", ""))
        self.assertTrue(n("leave")[1]["off"]); self.assertEqual(n("arrive")[2], "ماما في المكتب"); self.assertEqual(n("near")[2], "ماما داخلة على الشغل")
        with mock.patch.object(agent, "farida_fix") as f:
            self.assertTrue(agent.farida_fix_her({"la": 12.1, "lo": 23.1, "acc": 9, "age": 1, "who": "him"}, True)); self.assertEqual(f.call_args[0], ({"la": 12.1, "lo": 23.1, "acc": 9, "age": 1}, True, "her"))
            f.reset_mock(); self.assertTrue(agent.farida_fix_her({})); r = op({"her": {"on": False}}); self.assertFalse(r["farida_her"]["on"]); self.assertTrue(r["result"]); self.assertFalse(agent.farida_fix_her({"la": 12.1, "lo": 23.1})); f.assert_not_called()
        self.assertTrue(n("arrive")[1]["off"]); self.assertFalse(any("ماما" in x for x in P.lines())); self.assertTrue(P.told("work")); op({"her": {"on": True}}); self.assertEqual(n("arrive")[2], "ماما في المكتب")

    def test_he_tries_a_place_from_his_app(self):   # Dec 29: «جرّب»; on the home Wi-Fi he is at home whatever the GPS says
        P = self._pl(); car.ARRIVE.clear(); car.ARRIVE.update(id="real", t=time.time(), kind="arrive", say="x"); st0 = json.dumps(P._st); told = dict(car.TOLD); acts = []; seen = []; timers = []
        class T:
            def __init__(s, sec, f, a=()): timers.append(f)
            def start(s): pass
        words = [""]; tab = lambda i: words[0] and agent.farida_place_shown("/farida/carplace.json?on=" + words[0].replace("ID", i))
        tv = lambda a, real=True: seen.append((a["say"], car.arrive()["id"] == a["id"])) or tv.out
        with mock.patch.object(agent, "PLACE_WAIT", .05), mock.patch.object(agent, "farida_act", side_effect=lambda *a: (acts.append(a[0]), tab(a[1]))), mock.patch.object(agent, "farida_tv_arrive", side_effect=tv), mock.patch.object(agent.threading, "Timer", T), mock.patch.object(agent.farida_say, "phrase", return_value=b"x"), mock.patch.object(agent, "diag") as log:
            tv.out = "shown"; r = agent.farida_place_test("work", "near", "him"); self.assertIn("✓ ظهر على التلفزيون", r); self.assertEqual((acts, seen), (["map"], [("بابا داخل على الشغل", True)]))
            with self.assertRaises(ValueError): agent.farida_place_test("work", "near", "him")   # (one at a time)
            timers.pop()(); self.assertEqual(car.ARRIVE["id"], "real")
            hold = agent.threading.Event()   # the TV takes long to wake: he is told so, no ✓ of the TV
            for waking, has in ((True, "بيتفتح دلوقتي"), (False, "لسه ماردّش")):
                agent._tvarr_off.update(waking=waking, woke=False)
                with mock.patch.object(agent, "farida_tv_arrive", side_effect=lambda *a: hold.wait(5)): r = agent.farida_place_test("work", "arrive", "him")
                timers.pop()(); self.assertIn(has, r); self.assertNotIn("✓", r)
            hold.set(); agent._tvarr_off.update(waking=False)
            tv.out = "the TV is off"; r = agent.farida_place_test("work", "leave", "her"); self.assertIn("مقفول", r); self.assertNotIn("✓", r); self.assertIn("ماما خارجة من الشغل", r); car.ARRIVE.update(id="new"); timers.pop()(); self.assertEqual(car.ARRIVE["id"], "new")   # (a real one meanwhile stays)
            for w, has in (("", "ماردّش"), ("ID", "✓ ظهرت على التابلت"), ("ID&q=1", "ساكتة"), ("ID&no=asleep", "نايمة"), ("ID&no=%3Cb%3E", "حصلت مشكلة"), ("0123456789ab", "ماردّش")):   # build 153: the tablet's own word
                words[0] = w; r = agent.farida_place_test("work", "arrive", "him"); timers.pop()(); self.assertIn(has, r); self.assertEqual("✓" in r, "✓" in has or "ساكتة" in has); self.assertNotIn("<", r)
            for bad in (("nope", "near", "him"), ("work", "x", "him"), ("work", "near", "us")): self.assertRaises(ValueError, agent.farida_place_test, *bad)
            kept = []
            with mock.patch.object(agent.ntfy, "keep", side_effect=lambda t, m: kept.append(m)):
                for m, ok in (({"_lan": True}, True), ({}, False), ({"_lan": True, "_door": "out"}, False), ({"_lan": True, "_farida": True}, False)): agent.devices({"id": "c-1", "command": json.dumps({"op": "farida_place_test", "place": "work", "kind": "arrive"}), **m}); self.assertEqual("result" in kept[-1], ok, m)
            timers.pop()()
        self.assertEqual((json.dumps(P._st), car.TOLD), (st0, told)); self.assertNotIn("الشغل", str(log.mock_calls)); car.ARRIVE.clear()

    def test_a_tv_that_is_off_is_woken_for_the_card_and_put_back(self):   # Dec 29: «المفروض تشغل التلفزيون لو مطفي», «في التجربة والحقيقي»
        self._pl(); A = agent; clock = [1000.0]; st = {}; calls = []; threads = []
        def tv(*a, **k):
            calls.append(a[0]); c = a[0]
            if c == "status": return "on" if st["on"] else "asleep"
            if c == "dreamstate": return "wake=" + ("Dreaming" if st.get("dream") else "Asleep") + " dream=0 top=?"
            if c == "on": st["on"] = st["wakes"]; return "TV is on" if st["on"] else "TV still asleep"
            if c == "key" and st.get("dream"): st["on"] = True
            if c == "off": st["on"] = False; return "TV is off (sleep)"
            if c == "appver": return "33"
            if c == "arrive": st["shown"] = clock[0]; return "arrive shown" if st["on"] else "TV off: not shown"
            if c == "focus": return "com.claudecall.tv/.ArriveActivity" if clock[0] - st.get("shown", 0) < st.get("card", 22) else st["focus"]
            return st.get("playing", "") if c == "playing" else ""
        def sleep(n):
            clock[0] += n
            if st.get("each"): st["each"](clock[0])
        class Th:
            def __init__(s, target=None, **k): s.f = target
            def start(s): threads.append(s.f)
        def go(real=True, **k):
            st.clear(); st.update(on=False, wakes=True, focus="com.google.android.apps.tv.launcherx/.Home"); st.update(k); del calls[:], threads[:]; A._tvarr_off.update(woke=False, till=0.0, waking=False)
            car.ARRIVE.clear(); car.ARRIVE.update(id="a", t=time.time(), kind="arrive", lat=30.1, lon=31.2, place="work", say="x"); r = A.farida_tv_arrive(dict(car.ARRIVE), real)
            for f in list(threads): f()
            return r, st["on"], calls.count("on"), calls.count("off")
        with mock.patch.object(A, "tv", side_effect=tv), mock.patch.object(A, "_clips_url", return_value="http://10.0.0.5:8973"), mock.patch.object(A.farida_say, "phrase", return_value=b""), mock.patch.object(A.farida_say, "phrase_soon", return_value=False), mock.patch.object(A, "_tv_map"), mock.patch.object(A.time, "sleep", side_effect=sleep), \
             mock.patch.object(A.time, "time", side_effect=lambda: clock[0]), mock.patch.object(A.threading, "Thread", Th), mock.patch.object(A, "diag") as log, mock.patch.object(A, "dnd_now", return_value=None) as dnd:
            self.assertEqual(go(), ("shown", False, 1, 1)); self.assertGreaterEqual(clock[0] - st["shown"], 24)   # woken, shown, asleep again and never before the card is over
            self.assertEqual(go(on=True), ("shown", True, 0, 0)); self.assertEqual(threads, [])   # a TV that was on: only the card
            self.assertEqual(go(dream=True), ("shown", True, 0, 0))   # the photos were on it: on, and left on
            self.assertEqual(go(wakes=False), ("the TV wouldn't wake", False, 1, 0)); self.assertNotIn("arrive", calls)
            self.assertEqual(go(card=50)[1:], (False, 1, 1)); self.assertGreaterEqual(clock[0] - st["shown"], 50)   # its map came late: not cut
            self.assertEqual(go(focus="com.plexapp.android/.Main")[1:], (True, 1, 0)); self.assertEqual(go(playing="com.netflix.ninja")[1:], (True, 1, 0))   # somebody started using it
            def clip(t):   # a camera clip came meanwhile: it is waited for, then the TV goes off
                A.TV_ORIGIN.clear(); ("shown" in st and t - st["shown"] < 90) and A.TV_ORIGIN.update(was_on=True, t=t); st["seen"] = bool(A.TV_ORIGIN) and calls.count("off") > 0 or st.get("seen", False)
            self.assertEqual(go(each=clip)[1:], (False, 1, 1)); self.assertFalse(st["seen"]); A.TV_ORIGIN.clear()
            dnd.return_value = "sound"; self.assertEqual(go()[1:], (False, 0, 0)); self.assertEqual(go(False)[0], "shown")   # «متزعجنيش»: a real one leaves it off; his own try doesn't
            self.assertNotIn("30.1", str(log.mock_calls)); A._tvarr_off.update(woke=False)

    def test_what_was_on_goes_on(self):   # Dec 29 «لو في حاجة شغالة مش بترجع تشتغل تاني»
        A = agent; PLEX = "com.plexapp.android/.Main"; clock = [1000.0]; st = {}; calls = []
        def sleep(s): clock[0] += s
        def focus(): return st["over"] if st.get("over") else "com.claudecall.tv/.ArriveActivity" if st.get("card") and clock[0] - st["card"] < st.get("long", 20) else st["focus"]
        def tv(*a, **k):
            calls.append(" ".join(a[:2]) if a[0] in ("key", "back-to") else a[0])
            if a[0] == "key" and a[1] == "KEYCODE_MEDIA_PAUSE": st["playing"] = ""
            if a[0] == "key" and a[1] == "KEYCODE_MEDIA_PLAY" and not st.get("card", 0) > clock[0] - st.get("long", 20): st["plays"] = st.get("plays", 0) + 1; st["playing"] = st["app"] if st["plays"] > st.get("deaf", 0) else ""
            if a[0] == "back-to": st["focus"] = a[1]
            if a[0] == "arrive": st["card"] = clock[0]
            return {"status": "on", "appver": "33", "focus": focus(), "playing": st["playing"], "arrive": "arrive shown", "pos": "50"}.get(a[0], "")
        class T:   # (the thread runs at once)
            def __init__(s, target=None, **k): s.t = target
            def start(s): later.append(s.t)
        later = []
        def go(**k):
            calls.clear(); st.clear(); st.update(app="com.plexapp.android", focus=PLEX, playing="com.plexapp.android"); st.update(k); A._tvarr_under.clear(); r = A.farida_tv_arrive({"lat": 30.1, "lon": 31.2, "say": "x", "who": "him"}); [later.pop(0)() for _ in list(later)]; return r, st["playing"]
        with mock.patch.object(A, "tv", side_effect=tv), mock.patch.object(A.time, "sleep", side_effect=sleep), mock.patch.object(A.time, "time", side_effect=lambda: clock[0]), mock.patch.object(A.threading, "Thread", T), mock.patch.object(A, "_tv_map"), mock.patch.object(A, "_clips_url", return_value="http://x"), \
             mock.patch.object(A.farida_say, "phrase", return_value=b""), mock.patch.object(A.farida_say, "phrase_soon", return_value=False), mock.patch.object(A, "cam_log"), mock.patch.object(A, "diag") as log, mock.patch.dict(A.TV_ORIGIN, clear=True):
            self.assertEqual(go(), ("shown", "com.plexapp.android")); self.assertLess(calls.index("key KEYCODE_MEDIA_PAUSE"), calls.index("arrive")); self.assertIn("goes on", str(log.mock_calls)); self.assertFalse(A._tvarr_under)
            self.assertEqual(go(deaf=1), ("shown", "com.plexapp.android"))   # it didn't hear the first «play»
            self.assertEqual(go(playing=""), ("shown", "")); self.assertNotIn("key KEYCODE_MEDIA_PLAY", calls)   # he had paused it himself: stays paused
            A.TV_ORIGIN.update(was_on=True, t=clock[0]); r = go(); self.assertEqual(r, ("the cameras held the TV", "com.plexapp.android")); self.assertNotIn("arrive", calls); A.TV_ORIGIN.clear()   # never over the cameras
            A._tvarr_under.update(focus=PLEX, playing="com.plexapp.android"); self.assertEqual(A._tv_arr_took("com.claudecall.tv/.ArriveActivity", ""), (PLEX, "com.plexapp.android")); self.assertEqual(A._tv_arr_took("a", "b"), ("a", "b"))   # a clip meanwhile: its film to resume
            A._tvarr_under.update(focus=PLEX, playing="com.plexapp.android"); st.update(focus="com.netflix.ninja/.Main", card=0, playing=""); calls.clear(); A._tv_arr_back(); self.assertNotIn("key KEYCODE_MEDIA_PLAY", calls)   # he opened something else
            A._tvarr_under.update(focus=PLEX, playing="com.plexapp.android"); st.update(focus="com.google.android.apps.tv.launcherx/.Home", card=0, playing=""); calls.clear(); A._tv_arr_back(); self.assertIn("back-to " + PLEX, calls); self.assertEqual(st["playing"], "com.plexapp.android")
    def test_her_card_has_not_his_picture(self):
        self._pl(); calls = []; tv = lambda *a, **k: calls.append(a) or ("32" if a[0] == "appver" else "on" if a[0] == "status" else "arrive shown"); order = []
        with mock.patch.object(agent, "tv", side_effect=tv), mock.patch.object(agent, "_clips_url", return_value="http://10.0.0.5:8973"), mock.patch.object(agent.farida_map, "pin_jpg", return_value=b"J"), mock.patch.object(agent.farida_say, "phrase", return_value=b""), mock.patch.object(agent.farida_map, "view", side_effect=lambda *a: order.append((len(calls), a[4])) or {}):
            car.TOLD.clear(); car.msg_in({"kind": "near", "place": "work", "_src": "phone", "_who": "her"}); agent.farida_tv_arrive(); self.assertEqual(calls[-1][5], ""); self.assertEqual(order, [(2, agent.farida_map.FAR)])   # (the map is ready before the TV hears of it)
            car.msg_in({"kind": "near", "place": "work", "_src": "phone"}); agent.farida_tv_arrive(); self.assertTrue(calls[-1][5].endswith("/pin.jpg"))
        car.ARRIVE.update(who="her"); self.assertFalse(self.ask("/farida/carplace.json", TAB)[1].get("pin"))

    def test_her_work_badge_from_his_places(self):   # Dec 30 night, his ticket #14: «الكارنيه … عليه اسمك و … الشعار … وتلبسيه وانت في الشغل»
        self.ask("/farida/home.json", TAB)
        with mock.patch.object(agent.farida_places, "raw", return_value={"work": {"p": "1.0,2.0", "name": "مكتب تجربة"}}), mock.patch.object(agent.farida_places, "pic_jpg", side_effect=lambda k: b"\xff\xd8L" if k == "work" else b""):
            self.assertEqual(self.ask("/farida/carplace.json?badge=1", TAB), (200, {"name": "مكتب تجربة", "logo": True}))
            rq = urllib.request.Request(f"http://127.0.0.1:{self.port}/farida/carpin.jpg?of=work", headers={"X-Farida-Key": TAB})
            with urllib.request.urlopen(rq, timeout=5) as r: self.assertEqual(r.read(), b"\xff\xd8L")
            self.assertEqual(self.ask("/farida/carplace.json?badge=1", "")[0], 403)
        with mock.patch.object(agent.farida_places, "raw", return_value={}), mock.patch.object(agent.farida_places, "pic_jpg", return_value=b""):
            self.assertEqual(self.ask("/farida/carplace.json?badge=1", TAB)[1], {"name": "", "logo": False}); self.assertEqual(self.ask("/farida/carpin.jpg?of=work", TAB)[0], 404)

    def test_the_places_of_his_phone(self):   # «وعايز السيتنج بتاع الاماكن ديت موجوده عندي على فريده موبايل»
        P = self._pl(); r = agent.farida_places_op({}); self.assertEqual([(x["id"], x["have"], x["on"]) for x in r["farida_places"]], [("home", True, True), ("work", True, True), ("shop", False, True)])
        r = agent.farida_places_op({"set": {"name": "النادي", "link": "https://www.google.com/maps/place/X/@12.9,23.9,17z/data=!3m1!4b1!4m5!3m4!1s0!8m2!3d12.333333!4d23.333333"}}); x = r["farida_places"][-1]
        self.assertEqual((x["name"], x["in"], x["out"]), ("النادي", "بابا داخل على النادي", "بابا خارج من النادي")); self.assertNotIn("12.3", json.dumps(r)); self.assertEqual(P.point(x["id"]), (12.333333, 23.333333))
        self.assertEqual(P.say("shop"), "بابا بيشتري الطلبات"); self.assertEqual(P.say("home", True), "بابا نزل من البيت"); self.assertEqual(len(P.lines()), 18); self.assertTrue(P.lines()[0].startswith("بابا"))   # (his and hers, whoever's phone has spoken)
        agent.farida_places_op({"set": {"id": x["id"], "name": "الجيم"}}); self.assertEqual(P.name(x["id"]), "الجيم"); self.assertNotIn(x["id"], car.places())
        agent.farida_places_op({"del": x["id"]}); self.assertEqual(P.conf()[x["id"]]["p"], ""); self.assertEqual(len(P.listed()), 3)
        for bad in ({"name": "س"}, {"link": "https://maps.app.goo.gl/x"}, {"name": "س", "link": "https://evil.com/@12.1234,23.1234"}, {"name": "س", "link": "http://www.google.com/maps/@12.1234,23.1234"}, {"id": "pzzzz", "name": "س"}): self.assertRaises(ValueError, P.save, bad, step=lambda u: "")
        self.assertEqual(P.find("https://maps.app.goo.gl/abc?g_st=a", step=lambda u: "https://maps.google.com/?q=12.345678,23.456789&z=1"), (12.345678, 23.456789)); self.assertIsNone(P.find("https://maps.app.goo.gl/abc", step=lambda u: "https://10.0.0.1/?q=12.345678,23.456789"))
        # Jan 2: Google's share link going to /maps/place/<plus code> <address>/data=… with no number (his school): the plus code is the point, a short one read near the home
        pc = P.find("https://maps.app.goo.gl/abc", step=lambda u: "https://www.google.com/maps/place/9G8F%2B6X+%D8%A7+Street,+City/data=!4m2!3m1!1s0x1:0x2")
        self.assertEqual(pc, P.plus("9G8F+6X")); self.assertEqual(tuple(round(v, 4) for v in P.plus("8FVC9G8F+6X")), (47.3656, 8.5249)); self.assertEqual(tuple(round(v, 4) for v in P.plus("9G8F+6X", (47.4, 8.6))), (47.3656, 8.5249))
        self.assertEqual(tuple(round(v, 4) for v in P.plus("8F+6X", (47.37, 8.52))), (47.3656, 8.5249)); self.assertIsNone(P.plus("9G8+6X")); self.assertIsNone(P.find("https://www.google.com/maps/place/Some+Cafe/data=!4m2", step=lambda u: ""))
        # Jan 2 (a place of his ~3520 km away): «@lat,lon» alone is where Google's map looked, taken only near the home
        with mock.patch.object(P, "point", return_value=(30.05, 31.24)):
            self.assertIsNone(P.find("https://maps.app.goo.gl/abc", step=lambda u: "https://www.google.com/maps/place/Some+School/@52.5200,13.4050,12z/data=!4m2"))
            self.assertEqual(P.find("https://maps.app.goo.gl/abc", step=lambda u: "https://www.google.com/maps/place/Some+School/@30.1012,31.3034,17z/data=!4m2"), (30.1012, 31.3034))
            self.assertEqual(P.find("https://www.google.com/maps/place/X/@30.1012,31.3034,17z/data=!3d52.5200!4d13.4050"), (52.52, 13.405))

    def test_her_voice_goes_to_the_tv_with_the_map(self):
        self._pl(); calls = []; tv = lambda *a, **k: calls.append(a) or ("24" if a[0] == "appver" else "on" if a[0] == "status" else "arrive shown"); snd = {"b": None}
        with mock.patch.object(agent, "tv", side_effect=tv), mock.patch.object(agent, "_clips_url", return_value="http://10.0.0.5:8973"), mock.patch.object(agent.farida_say, "phrase", side_effect=lambda t: snd["b"]), mock.patch.object(agent, "farida_act"):
            car.msg_in({"kind": "arrive", "place": "work"}); agent.farida_tv_arrive(); self.assertEqual(calls[-1][6], ""); snd["b"] = b"OggS"; agent.farida_tv_arrive(); u = calls[-1][6]; self.assertTrue(u.endswith("/say.ogg"))
            self.assertEqual(agent._tv_arrive_get("/arrive/" + u.split("/arrive/")[1]), (200, b"OggS", "audio/ogg")); was = car.arrive()["id"]
            with mock.patch.object(agent.time, "sleep"), mock.patch.object(agent.subprocess, "run", return_value=mock.Mock(stdout=b"JPG")): r = agent.farida_cmd("arrive test home go")
            self.assertIn("her voice: yes", r); self.assertEqual(car.arrive()["id"], was); self.assertEqual(agent.farida_cmd("arrive shot"), "SlBH"); self.assertEqual(agent.farida_cmd("arrive shot"), "no picture")

    @mock.patch.object(agent.farida_car, "CAM_ASK", False)
    def test_no_question_about_the_cameras_till_he_opens_it(self):   # (the switch; he opened it Dec 26)
        self.assertEqual(agent.farida_car.allow("/farida/cmd", {"text": "مين دخل على الكاميرات النهارده"})[0], 403)

    def test_his_voice_is_played_only_while_the_house_has_it(self):
        import base64
        self.let_in(); q = agent._fact["q"]; q.clear()
        self.ask("/farida/carmsg", obj={"kind": "voice", "audio": base64.b64encode(b"x" * 4000).decode()}); self.assertEqual([x["cmd"] for x in q], ["say", "play"]); self.assertRegex(q[-1]["arg"], "^[0-9a-f]{12}$")
        for bad in ("", "../x", "0" * 12): self.assertRaises(ValueError, agent.farida_act, "play", bad)

    def test_silence_is_said_once_it_ends(self):
        self.let_in(); car.S["t"] = time.time() - 3600; self.diag.clear(); self.ask("/farida/home.json?v=121"); self.assertTrue(any("60 min" in x for x in self.diag)); self.assertFalse(agent._fprob["open"])



class CarBulletin(unittest.TestCase):
    """Dec 31: «لما اقول لاي فريده شغليلي النشره عالعربيه تشتغل بالظبط زي نشره التابلت بس علي العربيه»"""
    def setUp(self): car.ACTS.clear(); car.S["fetched"] = 0

    def test_words(self):
        for t in ("شغليلي النشرة عالعربية", "شغلي الأخبار على العربية", "حطي النشره في العربيه"): self.assertEqual(car.news_said(t), "on", t)
        self.assertEqual(car.news_said("اقفلي النشرة في العربية"), "off")
        for t in ("شغلي قناة العربية", "شغلي النشرة على التلفزيون", "شغلي النشرة", "افتحي العربية", "النشرة شغالة في العربية؟", "شغلي اخبار العربية", "شغلي النشرة العربية",
                  "شغلي النشرة باللغة العربية", "هاتيلي اخر اخبار الدول العربية", "شغلي الاخبار العربية والعالمية", "لما اركب العربية شغلي النشرة", "شغلي النشرة في العربية بكرة الصبح"):
            self.assertIsNone(car.news_said(t), t)

    def test_car_off(self):
        car.S["t"] = 0
        ok, said = car.news_order("شغليلي النشرة عالعربية", wait=0)
        self.assertFalse(ok); self.assertEqual(car.acts(), [])

    def test_reaches_the_car_only(self):
        car.S["t"] = time.time()
        ok, _ = car.news_order("شغليلي النشرة عالعربية", wait=0)
        self.assertTrue(ok)
        c = car.conf({"key": "k", "acts": [{"id": 1, "cmd": "sleep", "arg": ""}]})
        self.assertEqual([a["cmd"] for a in c["acts"]], ["news_on"])   # (never the tablet's own orders)
        self.assertEqual(car.S["fetched"], c["acts"][-1]["id"])
        self.assertIsNone(car.gate("/farida/news"))
        self.assertFalse(car.risky("/farida/cmd", {"text": "شغليلي النشرة عالعربية"}))

    def test_the_box_says_it_began(self):
        car.S["t"] = time.time(); car.NEWS_ACK.clear()
        def box():   # the box takes its list, then says the bulletin began
            for _ in range(40):
                c = car.conf({"key": "k"})
                if c.get("acts"): break
                time.sleep(.1)
            car.msg_in({"kind": "news", "id": c["acts"][-1]["id"], "ok": True})
        th = threading.Thread(target=box); th.start()
        ok, said = car.news_order("شغليلي النشرة عالعربية", wait=10); th.join()
        self.assertTrue(ok, said)

    def test_nobody_took_it(self):
        car.S["t"] = time.time()
        with mock.patch.object(car.time, "sleep", lambda s: None):
            ok, said = car.news_order("شغليلي النشرة عالعربية", wait=0.01)
        self.assertFalse(ok); self.assertEqual(car.acts(), [])   # (never later by itself)

    def test_is_her_node_there(self):
        """Jan 1: the box the house never saw: its node, without an address"""
        import base64
        k = bytes(range(32)); d = {"Peer": {"a": {"DNSName": "farida-car-1.x.ts.net.", "HostName": "farida-car", "Online": True, "LastHandshake": "2027-01-01T10:00:00Z", "LastSeen": "0001-01-01T00:00:00Z", "RxBytes": 4096, "TxBytes": 0, "CurAddr": "", "PublicKey": "nodekey:" + k.hex(), "TailscaleIPs": ["100.1.2.3"]},
                            "b": {"DNSName": "pixel.x.ts.net.", "Online": False}}}
        sh = lambda c: json.dumps(d) if "--json" in c else "H 12 2027/01/01 09\nL 2027/01/01 09:10:00 magicsock: disco: node [AAECA] d:1 now using 41.2.3.4:41641 mtu=1\nP pong from farida-car-1 (7.1.2.3) via DERP(fra) in 90ms\n"
        w = json.loads(car.net(sh, now=1798798200))["car"][0]["wire"]; self.assertEqual(w["hours"], ["12 2027/01/01 09"]); self.assertIn("now using <addr>", w["last"][0]); self.assertIn("via DERP(fra)", w["ping"][0]); self.assertNotIn("7.1", str(w))
        r = car.net(lambda c: json.dumps(d), now=1798798200); self.assertNotIn("100.1", r); self.assertNotIn("pixel", r); r = json.loads(r)
        self.assertEqual((r["car"][0]["name"], r["car"][0]["hand_min"], r["car"][0]["seen_min"], r["car"][0]["in_kb"], r["car"][0]["key"]), ("farida-car-1", 10, None, 4, base64.b64encode(k).decode()[:5])); self.assertEqual(len(r["others"]), 1)
        self.assertIn("didn't answer", car.net(lambda c: ""))


class CarStats(unittest.TestCase):
    """Jan 1, 2027: the box's own numbers reach the house (RAM only) and `car stats` shows them"""
    def test_stats_kept_and_shown(self):
        car.STATS.clear(); car.S.pop("stats_at", None)
        self.assertIn("no numbers", car.stats())
        code, body, say, it = car.msg_in({"kind": "stats", "lines": ["01-01 12:13:30 v176 free 412/1946 low 0 | me 310 ts 45 | cpu 38%", "<b>x</b> «ok»"]}, now=1000)
        self.assertEqual((code, it), (200, None))
        out = car.stats("5", now=1010)
        self.assertIn("2 lines, the last came 10 s ago", out); self.assertIn("free 412/1946", out); self.assertNotIn("<", out); self.assertNotIn("«", out)
        car.msg_in({"kind": "stats", "lines": ["a"] * 5000}, now=1020)
        self.assertLessEqual(len(car.STATS), 3000)

if __name__ == "__main__": unittest.main()

