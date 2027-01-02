"""Jan 1, 2027 (he said «نفس التطبيق الواحد يبقى لكل الأجهزة بما فيهم التلفزيون والعربية», and the controls from his phone): the car's box and the TV among his devices, their switches held here in the
house, and the one Farida on the TV in place of Claude TV, with the way back."""
import zipfile, json, os, stat, subprocess, sys, tempfile, time, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..")); import agent as A, farida_kinds as K, farida_car as C, farida_places as P, farida_devices as D, farida_news_tv as N, farida_board_tv as B, farida_upd as U
TV = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tv.sh")


class Base(unittest.TestCase):
    def setUp(self):
        d = tempfile.TemporaryDirectory(); self.addCleanup(d.cleanup); self.d = d.name
        for o, n, v in ((K, "FILE", self.d + "/farida_kinds.json"), (C, "FILE", self.d + "/car.json"), (A, "diag", lambda *a, **k: None), (A, "cam_log", lambda *a, **k: None)):
            p = mock.patch.object(o, n, v); p.start(); self.addCleanup(p.stop)
        K._d["read"] = None; self.addCleanup(lambda: K._d.update(read=None)); self.addCleanup(lambda: C.S.update(till=0.0, t=0.0, v=0))


class Switches(Base):
    def test_everything_is_open_till_he_shuts_it_and_nothing_is_written_for_looking(self):
        self.assertTrue(all(K.switches("car").values()) and all(K.switches("tv").values())); self.assertEqual(K.car_conf(), {}); self.assertFalse(os.path.exists(K.FILE))
        self.assertEqual([K.tv_shut(a) for a in (("live", "x"), ("clipwith", "p", "http://h:8973/a.mp4"), ("arrive",), ("board", "u"), ("dreamnow",), ("status",), ())], [""] * 7)
    def test_a_shut_thing_never_reaches_the_tv_and_its_neighbours_do(self):
        ran = []; run = mock.patch.object(A.subprocess, "run", side_effect=lambda c, **k: ran.append(c[1:]) or mock.Mock(stdout="ok")); run.start(); self.addCleanup(run.stop)
        P.switch({"id": "tv", "k": "cams", "v": 0})
        for a in (("live", "x"), ("clip", "http://10.0.0.2:8973/live.m3u8"), ("clipwith", "p", "http://10.0.0.2:8973/face_1.mp4")): self.assertIn("shut by him", A.tv(*a))
        self.assertEqual(ran, []); A.tv("clipwith", "p", "http://10.0.0.2:8973/newstv/ab.mp4"); A.tv("clip", "http://10.0.0.2:32400/library/x"); A.tv("status"); self.assertEqual(len(ran), 3)
        P.switch({"id": "tv", "k": "news", "v": 0}); self.assertIn("shut by him", A.tv("clipwith", "p", "http://10.0.0.2:8973/newstv/ab.mp4")); self.assertEqual(N.start(), (False, "shut")); self.assertEqual(len(ran), 3)
        P.switch({"id": "tv", "k": "cams", "v": 1}); A.tv("live", "x"); self.assertEqual(len(ran), 4); self.assertEqual(oct(os.stat(K.FILE).st_mode & 0o777), "0o600")
    def test_shut_cameras_never_wake_the_tv(self):
        K.switch("tv", "cams", 0)
        with mock.patch.object(A, "tv", side_effect=AssertionError("the TV was touched")), mock.patch.object(A.os.path, "exists", return_value=True):
            A._clip_round("x.mp4"); A.EVLIVE.update(on=0); A.event_live(["Cam1"]); self.assertFalse(A.EVLIVE["on"])
        K.switch("tv", "arrive", 0)
        with mock.patch.object(A, "_tv_arrive_wake", side_effect=AssertionError("woken")): self.assertEqual(A.farida_tv_arrive({"lat": 1, "lon": 2, "say": "x"}), "")
    def test_shut_photos_take_our_screensaver_off_and_never_put_it_back(self):
        K.switch("tv", "saver", 0); did = []
        with mock.patch.object(A, "tv", side_effect=lambda *a, **k: did.append(a[0]) or "178"): A._photos_tv_assert(force_base=True); A.photos_watch_tick(); A._photos_tv_check()
        self.assertIn("nodream", did); self.assertFalse({"dream", "photoset", "dreamnow", "photofix"} & set(did))
    def test_a_switch_nobody_has_is_refused(self):
        for o in ({"id": "tv", "k": "usb", "v": 1}, {"id": "car", "k": "cams", "v": 1}):
            with self.assertRaises(ValueError): P.switch(o)
        self.assertFalse(os.path.exists(K.FILE))


    def test_with_the_photos_shut_the_tv_app_still_gets_its_way_to_the_network(self):
        K.switch("tv", "saver", 0); did = []
        with mock.patch.object(A, "tv", side_effect=lambda *a, **k: did.append(a[0]) or "178"): A._photos_tv_assert()
        self.assertEqual(did[-2:], ["nodream", "exempt"])
    def test_what_the_release_says_of_the_kinds_is_kept_beside_the_build(self):
        """Jan 1, 2027: the house kept the number and dropped `kinds`, so the TV could never take the one Farida"""
        apk, info = self.d + "/farida.apk", self.d + "/farida_apk.json"; data = b"PK" + b"0" * 64; import hashlib
        vj = {"versionCode": 179, "sha256": hashlib.sha256(data).hexdigest(), "kinds": 179}
        with mock.patch.object(A, "FARIDA_APK", apk), mock.patch.object(A, "FARIDA_APK_INFO", info), mock.patch.dict(A._farida_sync, {"t": 0.0, "bad": 0}), mock.patch.object(A, "_gh_whole", return_value=data), \
             mock.patch.object(A.urllib.request, "urlopen", return_value=mock.Mock(read=lambda: json.dumps(vj).encode())):
            self.assertEqual(A._farida_apk_fetch(), 179); self.assertEqual(A._farida_kinds_from(), 179)
            json.dump({"versionCode": 179}, open(info, "w")); A._farida_sync["t"] = 0.0; self.assertEqual(A._farida_apk_fetch(), 179); self.assertEqual(A._farida_kinds_from(), 179)   # (the same build taken by a house of before)
            vj.pop("kinds"); vj["versionCode"] = 180; A._farida_sync["t"] = 0.0; self.assertEqual(A._farida_apk_fetch(), 180); self.assertEqual(A._farida_kinds_from(), 0)   # (a build of before again: no TV in it)


class Car(Base):
    def test_what_he_shuts_is_refused_to_the_car_alone(self):
        self.assertIsNone(C.gate("/farida/cmd")); P.switch({"id": "car", "k": "cmd", "v": 0})
        self.assertEqual(C.gate("/farida/cmd")[0], 403); self.assertEqual(C.gate("/farida/devices")[0], 403); self.assertIsNone(C.gate("/farida/conf.json")); self.assertIsNone(C.gate("/farida/news"))
        K.switch("car", "news", 0); self.assertEqual(C.gate("/farida/news")[0], 403)
    def test_the_choices_for_its_start_go_with_the_time_he_made_them_and_only_then(self):
        K.switch("car", "news", 0); self.assertEqual(K.car_conf(), {}); K.switch("car", "hot", 1, now=5); K.switch("car", "adbw", 0, now=7)
        self.assertEqual(K.car_conf(), {"at": 7000, "hot": 1, "adbw": 0})   # (USB was never moved: it isn't said)
        K.switch("car", "news", 1, now=9); self.assertEqual(K.car_conf()["at"], 7000)
    def test_the_box_says_how_its_three_stand(self):
        f = lambda: {x: v for x, v in K.rows(car=(1, 179))[0]["f"].items() if x in K.START}; self.addCleanup(K.BOX.update, cs="")
        K.switch("car", "hot", 0, now=5); K.BOX["cs"] = "111.0"; self.assertEqual(f()["hot"], 0)   # (his word is on its way)
        K.BOX["cs"] = "011.5000"; self.assertEqual(f(), {"usb": 0, "adbw": 1, "hot": 1})             # (he moved them on the box after)
        K.switch("car", "adbw", 0, now=8); self.assertEqual(K.car_conf(), {"at": 8000, "adbw": 0})
        for w in ("", "x", "11.5", "110.-1"): K.BOX["cs"] = w; self.assertEqual(f()["adbw"], 0)
    def boxed(self): K.BOX.update(cs="", cw="", t=0.0); K.SAID.clear(); self.addCleanup(lambda: (K.BOX.update(cs="", cw="", t=0.0), K.SAID.clear(), C.ACTS.clear(), C.NEWS_ACK.clear(), C.S.update(t=0.0, fetched=0)))
    def test_the_five_the_box_does_by_itself(self):
        """Jan 2, 2027: maps, music, calls, mic, sound: each goes with its own time, and the row shows what the box says"""
        self.boxed(); self.assertEqual(C.conf({"key": "k"})["box"], {}); row = lambda now=1000.0, t=999.0: K.rows(car=(t, 183), now=now)[0]; self.assertEqual((row()["wait"], row()["set"], [row()["f"][x] for x in K.DOES]), ([], 0, [1] * 5))
        P.switch({"id": "car", "k": "maps", "v": 0}); K.switch("car", "mic", 0, now=5); w = C.conf({"key": "k"})["box"]; self.assertEqual(set(w), {"maps", "mic"}); self.assertEqual([w["maps"][0], w["mic"][0]], [0, 0]); self.assertGreater(w["mic"][1], w["maps"][1])   # (a clock gone back: still newer)
        self.assertEqual(K.car_conf(), {})   # (nothing of it in the word of its start)
        r = row(); self.assertEqual((r["wait"], r["old"], r["f"]["mic"]), (["maps", "mic"], 1, 0))   # (a box of 182: it talks to the house and says nothing of them)
        C.conf({}, f"11111.{w['maps'][1]}.b"); K.BOX["t"] = 990.0; r = row(); self.assertEqual((r["wait"], r["old"], r["f"]["maps"], r["f"]["mic"], r["now"]), (["mic"], 0, 1, 0, "b"))
        C.conf({}, f"01101.{w['mic'][1]}.t"); K.BOX["t"] = 990.0; r = row(); self.assertEqual((r["wait"], r["set"], r["now"], [r["f"][x] for x in K.DOES]), ([], 1, "t", [0, 1, 1, 0, 1]))
        C.conf({}, f"01110.{w['mic'][1]}.f"); self.assertEqual([row()["f"][x] for x in ("mic", "sound")], [1, 0])   # (what he pressed on the box after it)
        K.BOX.update(cw="", t=0.0); K._d["read"] = None; self.assertEqual(row()["wait"], [])   # (the house started again: what was taken isn't on its way)
        K.switch("car", "sound", 1, now=3); self.assertEqual(row()["wait"], ["sound"]); self.assertEqual(row(now=9999.0)["old"], 0)   # (and a car that is off isn't called old)
        for bad in ("x", "111.5.b", "11111.-1.b", "11111.5.q", "1" * 90): C.conf({}, bad); self.assertEqual(row(now=time.time(), t=0)["now"], "")
        with open(K.FILE) as fh: self.assertEqual(json.load(fh)["car"]["took"][1], w["mic"][1])
    def test_the_three_of_its_start_wait_too(self):
        self.boxed(); K.switch("car", "hot", 0, now=5); self.assertEqual(K.waiting(), ["hot"]); K.box(cs="111.0"); self.assertEqual(K.waiting(), ["hot"]); K.box(cs="110.5000"); self.assertEqual(K.waiting(), []); K.BOX["cs"] = ""; self.assertEqual(K.waiting(), [])
    def test_looking_writes_nothing(self):
        self.boxed(); K.box(cs="111.0", cw="11111.0.f"); C.conf({}, "11111.0.f"); self.assertFalse(os.path.exists(K.FILE)); K.switch("car", "music", 0, now=5); C.conf({}, "10111.5000.f"); m = os.stat(K.FILE).st_ino
        for _ in range(3): C.conf({}, "10111.5000.f"); K.box(cs="111.0")
        self.assertEqual(os.stat(K.FILE).st_ino, m)
    def test_his_orders_from_the_cars_row(self):
        self.boxed(); go = lambda c: A.farida_places_op({"dev": {"car": c}})
        def end():
            for _ in range(400):
                if C._his_run.acquire(blocking=False): C._his_run.release(); return K.SAID["car"]
                time.sleep(.01)
            self.fail("it never ended")
        with mock.patch.object(A, "_farida_apk_sync", lambda: 183):
            with self.assertRaises(ValueError): go("update")   # (no car)
            C.S.update(till=time.time() + 600); C.take("ab" * 32, True)
            with self.assertRaises(ValueError) as e: go("update")
            self.assertIn("مش شغالة", str(e.exception)); self.assertEqual(list(C.ACTS), [])   # (off: nothing waits for it)
            C.S["t"] = time.time()
            for c in ("reload", "say", ""):
                with self.assertRaises(ValueError): C.his(c)
            def box(say, ok=True):   # the box: it takes the order with its settings and says what came of it
                def nap(_):
                    a = C.conf({}).get("acts")
                    if a: C.msg_in({"kind": "did", "id": a[-1]["id"], "ok": ok, "why": say})
                    time.sleep(.005)
                return nap
            for c, say, ok, want in (("update", "v184", True, "184"), ("update", "last", True, "آخر نسخة"), ("update", "none", False, "ماعرفتش"), ("behind", "", True, "بقت ورا"), ("behind", "", False, "ماعرفتش")):
                C.ACTS.clear(); C.NEWS_ACK.clear(); C.S["fetched"] = 0; self.assertIn("✓", C.his(c, sleep=box(say, ok))); self.assertIn(want, end()); self.assertEqual(C.ACTS[-1]["cmd"], c)
            self.assertIn("ماعرفتش", K.rows(car=(time.time(), 183))[0]["said"]); self.assertNotIn("said", K.rows(car=(1, 183), now=time.time() + 700)[0])   # (ten minutes later it is old news)
            C.ACTS.clear(); C.S["fetched"] = 0; C.his("update", sleep=lambda _: None); self.assertIn("ماردتش", end()); self.assertEqual(list(C.ACTS), [])   # (nobody took it: nothing happens later by itself)
            C.NEWS_ACK.clear(); C.his("update", sleep=lambda _: C.conf({})); self.assertIn("ماقالتش", end())   # (a box of 182)
            self.assertEqual(go("behind")["result"], "✓ اتبعتت للعربية")
            with self.assertRaises(ValueError): go("behind")   # (one at a time)
            for _ in range(300):
                if C.ACTS: C.conf({}); C.msg_in({"kind": "did", "id": C.ACTS[-1]["id"], "ok": True})
                if "مستني" not in K.SAID["car"]: break
                time.sleep(.02)
            self.assertIn("بقت ورا", K.SAID["car"])
    def test_his_phone_lets_the_car_go(self):
        C.S.update(till=time.time() + 600); self.assertTrue(C.take("cd" * 32, True)); K.switch("car", "news", 0)
        self.assertEqual(D.op({"del": "car"})[1], ""); self.assertFalse(C.paired()); self.assertTrue(K.may("car", "news"))
    def test_the_cars_code(self):
        # Jan 2, 2027: the car is linked as every device: a code under his name, typed on the box; a phone can't use it and the box can't use a person's
        key, post = "ab" * 32, lambda c, kind, ip="10.0.0.9", k="ab" * 32: A._board_post("/board/pair", ip, k, {"code": c, "key": k, "kid": 1, "kind": kind})
        code = D.op({"code": {"who": "him", "kind": "car"}})[1]; mine = D.op({"code": {"who": "him"}})[1]
        self.assertEqual(post(code, "phone", k="cd" * 32)[0], 403); self.assertEqual(post(mine, "car")[0], 403); self.assertFalse(C.paired())
        with mock.patch.object(A, "_clips_url", return_value="http://10.0.0.2:1"): s, r = post(code, "car", "100.70.0.3")
        self.assertEqual((s, r), (200, {"ok": True, "only": "car", "kind": "car", "lan": "http://10.0.0.2:1"})); self.assertTrue(C.is_car(key)); self.assertFalse(D.of(key))
        self.assertEqual(post(code, "car", k="ef" * 32)[0], 403); self.assertTrue(C.is_car(key))   # (once)
        self.assertEqual(post(mine, "phone", k="cd" * 32)[0], 200)   # (the person's code waited for its phone)
        code = D.op({"code": {"who": "him", "kind": "car"}})[1]
        with mock.patch.dict(D._tab, {"get": lambda: P._hash("12" * 32)}): self.assertEqual(post(code, "car", k="12" * 32)[0], 403); self.assertTrue(C.is_car(key))   # (the home's tablet is never the car)
        code = D.op({"code": {"who": "him", "kind": "car"}})[1]
        with mock.patch.object(C.os, "replace", side_effect=OSError("full")): self.assertEqual(post(code, "car", k="cd" * 32)[0], 403)
        self.assertTrue(C.is_car(key)); self.assertTrue(D.of("cd" * 32))   # (a disk that is full: the car stays the car, the phone its person's)
    def test_the_tvs_code(self):
        # Jan 2, 2027: the TV the same way as the car: «اربط التلفزيون» under his name, typed on it, on the home Wi-Fi; no phone and no car can use it, and it can use none of theirs
        key, post = "ab" * 32, lambda c, kind, ip="10.0.0.9", k="ab" * 32: A._board_post("/board/pair", ip, k, {"code": c, "key": k, "kid": 1, "kind": kind})
        new = lambda **k: D.op({"code": {"who": "him", **k}})[1]
        w, code = D.op({"code": {"who": "him", "kind": "tv"}}); self.assertEqual(w, ""); self.assertRegex(code, r"^\d{6}$"); mine, car = new(), new(kind="car")
        for kind in ("phone", "car", "", None, ["tv"]): self.assertEqual(post(code, kind, k="cd" * 32)[0], 403, kind)
        for c in (mine, car, "000000"): s, r = post(c, "tv"); self.assertEqual(s, 403); self.assertNotIn("أماكني", r["error"])
        s, r = post(code, "tv", "100.70.0.3"); self.assertEqual(s, 403); self.assertIn("واي فاي البيت", r["error"]); self.assertFalse(K.tv_in()); self.assertFalse(C.paired())
        self.assertEqual(post(code, "tv"), (200, {"ok": True, "only": "tv", "kind": "tv"})); self.assertTrue(K.is_tv(key)); self.assertFalse(D.of(key)); self.assertFalse(C.is_car(key))
        with open(K.FILE) as fh: self.assertNotIn(key, fh.read())
        self.assertEqual(post(code, "tv", k="ef" * 32)[0], 403); self.assertTrue(K.is_tv(key))   # (once)
        self.assertEqual(post(mine, "phone", k="cd" * 32)[0], 200)
        with mock.patch.dict(D._tab, {"get": lambda: P._hash("12" * 32)}): self.assertEqual(post(new(kind="tv"), "tv", k="12" * 32)[0], 403); self.assertTrue(K.is_tv(key))   # (the home's tablet is never the TV)
        code = new(kind="tv")
        with mock.patch.object(K.os, "replace", side_effect=OSError("full")): self.assertEqual(post(code, "tv", k="cd" * 32)[0], 403)
        self.assertTrue(K.is_tv(key)); self.assertTrue(D.of("cd" * 32))
        K.switch("tv", "news", 0); K._load()["tv"]["one"] = 1; self.assertEqual([(x["id"], x["in"]) for x in A._farida_things()], [("tv", 1)])
        self.assertTrue(D.op({"del": "tv"})[0].startswith("✓")); self.assertFalse(K.is_tv(key)); self.assertFalse(K.may("tv", "news")); self.assertTrue(K.one())   # (its link alone)
    def test_his_phone_opens_the_cars_place_and_it_shows_once_it_is_in(self):
        self.assertEqual(A._farida_things() if not os.path.exists("/data/tv_ip") else [], [])
        with mock.patch.object(A, "_farida_tab_key", return_value=""):
            with self.assertRaises(ValueError): A._farida_car_open()
        with mock.patch.object(A, "_farida_tab_key", return_value="x"): w, code = D.op({"code": {"who": "him", "kind": "car"}}); self.assertEqual(w, "car"); self.assertRegex(code, r"^\d{6}$"); self.assertIn("10", A._farida_car_open())
        self.assertTrue(C.open_now()); self.assertTrue(C.take("ab" * 32, True)); C.seen("lan", v=179); K.name("car", "x")
        r = K.rows(car=(C.S["t"], C.S["v"])); self.assertEqual([(x["id"], x["kind"], x["v"], x["ago"], x["n"]) for x in r], [("car", "car", 179, 0, "x")])
        self.assertEqual(D.op({"set": {"id": "tv", "n": "الصالة"}})[1], ""); self.assertEqual(K.rows(tv=(0, 178))[0]["n"], "الصالة")


class AtTheDoor(Base):
    """Jan 2, 2027: what the TV itself asks the house for"""
    IP = "10.0.0.9"
    def setUp(self):
        super().setUp(); A.TV_UPD.update(got=0, all=0, look="", at=0.0, free=False, want=0); A.TV_UPD["in"] = False; A._tv_seen["ip"] = ""
        p = mock.patch.object(A, "_tv_ip", side_effect=lambda: self.IP); p.start(); self.addCleanup(p.stop); self.addCleanup(A.TV_UPD.update, at=0.0, look="", want=0); self.addCleanup(A._tv_seen.update, ip="")
    def door(self):
        """the house's own door on this machine → get(path, key)"""
        import http.server, threading, urllib.request, urllib.error
        box = []; real = http.server.ThreadingHTTPServer
        def one(at, h): box.append(real(("127.0.0.1", 0), h)); return box[0]
        for o, n, v in ((A, "CLIPS", self.d), (A, "_clips_list", lambda: [{"name": "a.mp4", "t": 1}]), (A, "live_cams_now", lambda ip="": [{"n": "Cam1", "lo": "rtsp://x"}]), (A, "speaker_now", lambda: {"cam": ""}), (A, "_portal_cams", lambda: [])):
            p = mock.patch.object(o, n, v); p.start(); self.addCleanup(p.stop)
        with mock.patch.object(http.server, "ThreadingHTTPServer", one):
            threading.Thread(target=A.serve_clips, daemon=True).start()
            while not box: time.sleep(.01)
        self.addCleanup(box[0].shutdown)
        def get(path, key=""):
            q = urllib.request.Request(f"http://127.0.0.1:{box[0].server_address[1]}{path}", headers={"X-Farida-Key": key} if key else {})
            try:
                with urllib.request.urlopen(q, timeout=5) as r: return r.status, json.loads(r.read())
            except urllib.error.HTTPError as e:
                with e: return e.code, json.loads(e.read())
        return get
    def test_the_cameras_he_shut_are_refused_to_the_tvs_own_menu(self):
        self.IP = "127.0.0.1"; get = self.door()
        for p in ("/live.json", "/clips.json", "/live/speaker", "/cams.json"): self.assertEqual(get(p)[0], 200, p)
        P.switch({"id": "tv", "k": "cams", "v": 0})
        for p in ("/live.json", "/clips.json", "/clips.json?x=1", "/live/speaker", "/cams.json", "/cam/Cam1.jpg", "/tv2/cams.json"): self.assertEqual(get(p), (403, {"error": "shut", "shut": "cams"}), p)
        self.assertEqual(get("/tv/app.json?free=1")[1]["cams"], 0)   # (the screen that is on hears of it too)
        self.IP = "10.0.0.9"; self.assertEqual(get("/clips.json")[0], 200)   # (another screen of the house asks: its own list)
        P.switch({"id": "tv", "k": "cams", "v": 1}); self.IP = "127.0.0.1"; self.assertEqual(get("/live.json")[0], 200)
    def test_the_key_his_code_let_in_is_the_tv_from_any_address(self):
        get = self.door(); key = "ab" * 32
        self.assertEqual(get("/live.json"), (403, {"error": "the TV only"})); self.assertEqual(get("/live.json", key), (403, {"error": "the TV only", "gone": 1})); self.assertEqual(get("/tv/app.json")[0], 403)
        self.assertTrue(K.tv_let(K._hash(key)))
        for p in ("/live.json", "/live/speaker", "/tv/app.json"): self.assertEqual(get(p, key)[0], 200, p)
        K.switch("tv", "cams", 0); self.assertEqual(get("/live.json", key)[0], 403); self.assertEqual(get("/clips.json")[0], 403)   # (and without its key, from where it asked last)
        K.tv_forget(); K.switch("tv", "cams", 1); self.assertEqual(get("/live.json", key)[1].get("gone"), 1)
    def test_a_list_kept_from_before_opens_nothing_through_the_relay(self):
        import socket, threading
        up = socket.socket(); up.bind(("127.0.0.1", 0)); up.listen(4); self.addCleanup(up.close); port = up.getsockname()[1]
        def serve():
            while True:
                try: c, _ = up.accept()
                except OSError: return
                c.sendall(b"hello"); c.close()
        threading.Thread(target=serve, daemon=True).start(); self.IP = "127.0.0.1"
        with mock.patch.dict(A.RELAYS, clear=True):
            at = A._relay("127.0.0.1", port); self.addCleanup(A.RELAYS[port][0].close)
            def hear():
                with socket.create_connection(("127.0.0.1", at), timeout=5) as s:
                    try: return s.recv(9)
                    except OSError: return b""
            self.assertEqual(hear(), b"hello"); K.switch("tv", "cams", 0); self.assertEqual(hear(), b""); self.IP = "10.0.0.9"; self.assertEqual(hear(), b"hello")   # (the tablet's cameras go on)
    def look(self, **s):
        """his press on the number; the TV has 182, GitHub has s["new"] → what was done on the TV"""
        import hashlib, io
        apk = b"PK" + b"1" * 400_000; s = {"have": "182", "new": 183, "focus": "com.google.android.tvlauncher/.Home", "gives": True, "net": True, **s}; did = []; seen = []
        class R(io.BytesIO): headers = {"Content-Length": str(len(apk))}
        def get(u, timeout=0):
            if not s["net"]: raise OSError("no net")
            return io.BytesIO(json.dumps({"versionCode": s["new"], "sha256": hashlib.sha256(apk).hexdigest()}).encode()) if ".json" in u else R(apk)
        def tv(*a, **k):
            did.append(a)
            if a[0] == "install":
                seen.append(A._tv_upd({"free": "1"})["st"])
                if s["gives"]: s["have"] = str(s["new"])
            return {"abi": "armeabi-v7a,armeabi", "appver": s["have"], "status": "on", "focus": s["focus"]}.get(a[0], "")
        K._load()["tv"] = {"one": 1}; A.TV_APP_TRY.update(t=0 if s.get("auto") else time.time(), want=s["new"]); self.addCleanup(A.TV_APP_TRY.update, t=0, want=0); self.addCleanup(A.TV_APP_TRY.pop, "seen", None); self.addCleanup(A._tv32.update, v=0); A._tv32["v"] = 0
        with mock.patch.object(A, "tv", tv), mock.patch.object(A.urllib.request, "urlopen", side_effect=get), mock.patch.object(A, "TV32_APK", self.d + "/tv.apk"), mock.patch.object(A, "TV_APP", K.ONE), mock.patch.object(A, "_photos_tv_assert"), mock.patch.object(A, "_farida_apk_v", return_value=s["new"]):
            if s.get("auto"): A._tv_app_ready()
            else:
                self.assertIn(A._tv_upd({"free": "0", "look": "1"})["look"], ("go", "no", "mine", "bad")); t = time.time() + 20   # (the look runs beside it and may have ended already; how it ended is checked below)
                while A.TV_UPD["look"] == "go" and time.time() < t: time.sleep(.01)
        self.seen = seen; return [a for a in did if a[0] in ("install", "app")]
    def test_a_press_on_her_number(self):
        did = self.look(); self.assertEqual([a[0] for a in did], ["install", "app"]); self.assertEqual(A.TV_UPD["look"], "mine"); self.assertEqual(self.seen, ["in"])   # (at once, whatever the six hours say; her screen again after it)
        self.assertEqual(self.look(have="183"), []); self.assertEqual(A.TV_UPD["look"], "mine")
        self.assertEqual(self.look(net=False), []); self.assertEqual(A.TV_UPD["look"], "no")
        self.assertEqual([a[0] for a in self.look(gives=False)], ["install"]); self.assertEqual(A.TV_UPD["look"], "bad")
        self.assertEqual([a[0] for a in self.look(focus="com.plexapp.android/.Main")], ["install"])   # (he opened a film meanwhile: nothing comes over it)
    def press(self, **s):
        """his «حدّث دلوقتي» on the TV's row → (what was done on the TV, what the row says at the end)"""
        def go(st):
            A._tv_upd_his()
            with A._tv_one_run: A.TV_UPD["look"] = "mine"   # (it holds it to its end)
        with mock.patch.object(A, "_tv_upd", side_effect=lambda q, real=A._tv_upd: (go(q) or {"look": "mine"}) if q.get("look") else real(q)): did = self.look(**s)
        return did, K.SAID["tv"]
    def row(self): return next(x for x in A._farida_things() if x["id"] == "tv")
    def test_his_press_on_the_tvs_row(self):
        """Jan 2, 2027 («كل خصائصهم ووظايفهم يتم التحكم فيها من الموبايل الرئيسي بعد ربطهم»): the same look from his phone; never a TV woken, and nothing of ours opens on it after"""
        self.addCleanup(A.TV_UPD.update, have=0, why=""); self.addCleanup(K.SAID.clear); A.TV_UPD.update(at=time.time(), free=False); real = os.path.exists
        ex = mock.patch.object(A.os.path, "exists", side_effect=lambda p: p == "/data/tv_ip" or real(p)); ex.start(); self.addCleanup(ex.stop)
        did, said = self.press(); self.assertEqual([a[0] for a in did], ["install"]); self.assertEqual(said, "✓ بقى عليه النسخة 183"); r = self.row(); self.assertEqual((r["v"], r["acts"], r.get("why")), (183, ["update"], None))   # (over the cameras, by his press; they don't open again)
        self.assertEqual(self.press(have="183"), ([], "✓ عليه آخر نسخة"))
        self.assertEqual(self.press(net=False), ([], U.came("none"))); self.assertNotIn("why", self.row())
        did, said = self.press(gives=False); self.assertEqual([a[0] for a in did], ["install"]); self.assertIn("ما اكتملش", said); self.assertEqual(self.row()["why"], U.WHY["gone"])
        for out, w in (("adb: failed to install x.apk: Failure [INSTALL_FAILED_INSUFFICIENT_STORAGE]", "space"), ("Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE: Package com.claudecall.farida signatures do not match]", "no")):
            with mock.patch.object(A, "_tv_put", return_value=(out, False)): self.press(); self.assertEqual(self.row()["why"], U.WHY[w])
        with mock.patch.object(A, "_tv_get", side_effect=ValueError("only 5 of 9 came")): self.press(); self.assertEqual(self.row()["why"], U.WHY["file"])
        with mock.patch.object(A, "_tv_get", side_effect=OSError("timed out")): self.press(); self.assertEqual(self.row()["why"], U.WHY["hnet"])
        self.press(); self.assertNotIn("why", self.row())
    def test_a_tv_that_is_off_stays_off(self):
        did = []; self.addCleanup(K.SAID.clear)
        for st in ("off (not on the network)", "asleep", ""):
            with mock.patch.object(A, "tv", side_effect=lambda *a, **k: did.append(a[0]) or st):
                A.farida_places_op({"dev": {"tv": "update"}})
                with A._tv_one_run: self.assertRaises(ValueError, A._tv_upd_his)   # (one at a time)
            self.assertIn("مقفول", K.SAID["tv"])
        self.assertEqual(set(did), {"status"}); self.IP = ""; self.assertEqual(K.rows(tv=(0, 183))[0]["acts"], [])
        with self.assertRaises(ValueError): A._tv_upd_his()   # (a TV the house can't reach: no button, and no order)
    def test_while_it_comes_the_row_says_so(self):
        self.addCleanup(A._tv_upd_run.update, on=False); self.addCleanup(A.TV_UPD.update, all=0, want=0); K.tv_let("x" * 64); A._tv_upd_run["on"] = True; A.TV_UPD.update(all=9, want=184); self.assertEqual(self.row()["said"], "✓ لقى النسخة 184، وبينزّلها…")
        A._tv_upd_run["on"] = False; self.assertNotIn("said", self.row())   # (the one that comes by itself isn't his press)
    def test_by_itself_never_over_cameras_or_a_clip(self):
        go = lambda: [a[0] for a in self.look(auto=1)]; was = lambda ago, free: A.TV_UPD.update(at=time.time() - ago, free=free)
        was(3, False); self.assertEqual(go(), []); self.assertEqual(A.TV_APP_TRY["t"], 0)   # (looked at again at the next round, not in six hours)
        was(3, True); self.assertEqual(go(), ["install"])   # (nothing played there: put on, and the cameras don't open by themselves after it)
        was(60, False); self.assertEqual(go(), ["install"])   # (her screen left long ago: put on behind, and nothing opens)
    def test_the_bytes_are_counted_and_a_short_file_is_refused(self):
        import io
        class R(io.BytesIO): headers = {"Content-Length": "600000"}
        st = []
        class S(R):
            def read(self, n=-1): st.append(A._tv_upd({"free": "1"})["st"]); return super().read(n)
        with mock.patch.object(A.urllib.request, "urlopen", return_value=S(b"1" * 600_000)): self.assertEqual(len(A._tv_get("x", 1)), 600_000)
        self.assertEqual(st, ["0/600000", "262144/600000", "524288/600000", "600000/600000"]); self.assertEqual(A._tv_upd({})["st"], "")
        with mock.patch.object(A.urllib.request, "urlopen", return_value=R(b"1" * 9)), self.assertRaises(ValueError): A._tv_get("x", 1)
    def test_the_tvs_screen_says_what_every_app_says(self):
        """«ال updates نفس الشكل و القواعد»: upd.js's words are the TV's"""
        import re
        r = os.path.join(os.path.dirname(__file__), "..", "..")
        with open(r + "/farida/app/src/main/assets/upd.js", encoding="utf-8") as fh: js = re.sub(r"^\s*//.*$", "", fh.read(), flags=re.M)
        with open(r + "/tv/app/src/main/java/com/claudecall/tv/Upd.java", encoding="utf-8") as fh: java = fh.read()
        with open(r + "/farida/app/src/main/assets/app.js", encoding="utf-8") as fh: app = fh.read()
        said = [w for w in re.findall(r'"([^"\n]*[\u0600-\u06ff][^"\n]*)"', js)]; self.assertGreater(len(said), 9)
        for w in said: self.assertIn('"' + w + '"', java)
        for w in ("بدوّر على نسخة جديدة…", "لقيت النسخة ", "، بتنزل وهرجع على طول", "دي آخر نسخة ✓", "البيت مش بيرد دلوقتي، هجرّب تاني"): self.assertIn(w, java); self.assertIn(w, app)
        with open(r + "/tv/app/src/main/java/com/claudecall/tv/LiveActivity.java", encoding="utf-8") as fh: self.assertIn('text("الإصدار " + Upd.mine(this)', fh.read())


class OneOnTheTv(Base):
    def tv(self, **s):
        s = {"on": "on", "abi": "arm64-v8a,armeabi-v7a", K.OLD: "179", K.ONE: "", "opens": True, **s}; self.did = []
        def go(*a, **k):
            self.did.append(a)
            if a[0] == "install": s[K.ONE] = s.get("gives", "179"); return "Success"
            return {"status": s["on"], "abi": s["abi"], "appver": s.get(a[1], "") if a[0] == "appver" else "", "one-state": "x/com.claudecall.tv.PhotoDream" if s["opens"] else ""}.get(a[0], "")
        return go
    libs = ("arm64-v8a",)
    def apk(self):
        p = self.d + "/f.apk"
        with zipfile.ZipFile(p, "w") as z: [z.writestr(f"lib/{a}/libvlc.so", b"") for a in self.libs]
        return p
    def one(self, v=179, **s): return K.to_one(self.tv(**s), self.apk(), v, 179, sleep=lambda t: None)
    def test_it_moves_and_comes_back(self):
        ok, why = self.one(); self.assertTrue(ok, why); self.assertEqual(K.pkg(), K.ONE); self.assertEqual(K.comp("LiveActivity"), "com.claudecall.farida/com.claudecall.tv.LiveActivity"); self.assertIn(("one-old", "sleep"), self.did)
        ok, why = K.back(self.tv()); self.assertTrue(ok); self.assertEqual(K.pkg(), K.OLD); self.assertEqual(self.did[0], ("one-old", "wake"))
    def test_whatever_is_wrong_claude_tv_stays(self):
        for v, s in ((178, {}), (179, {"on": "asleep"}), (179, {"abi": "armeabi-v7a,armeabi"}), (179, {K.OLD: "178"}), (179, {"gives": ""}), (179, {"opens": False})):
            ok, why = self.one(v, **s); self.assertFalse(ok, (v, s)); self.assertTrue(why); self.assertEqual(K.pkg(), K.OLD); self.assertNotIn(("one-old", "sleep"), self.did)
        self.assertFalse([x for x in self.one(179, **{"abi": "armeabi-v7a"}) and self.did if x[0] == "install"])
    def test_a_tv_of_32_bit_when_the_file_has_its_part(self):
        self.libs = ("arm64-v8a", "armeabi-v7a"); ok, why = self.one(179, abi="armeabi-v7a,armeabi"); self.assertTrue(ok, why)
    def test_the_file_for_the_tvs_own_chips(self):
        import hashlib, io
        apk = b"PK32"; info = {"versionCode": 180, "sha256": hashlib.sha256(apk).hexdigest()}; asked = []; chips = ["arm64-v8a,armeabi-v7a"]; f = self.d + "/tv.apk"; self.addCleanup(A._tv32.update, v=0)
        def get(u, timeout=0): asked.append(u); return io.BytesIO(json.dumps(info).encode() if ".json" in u else apk)
        with mock.patch.object(A, "tv", side_effect=lambda *a, **k: chips[0]), mock.patch.object(A.urllib.request, "urlopen", side_effect=get), mock.patch.object(A, "TV32_APK", f):
            chips[0] = "arm64-v8a,armeabi-v7a"; self.assertEqual(A._tv_one_apk()[0], A.FARIDA_APK); chips[0] = ""
            with self.assertRaises(ValueError): A._tv_one_apk()   # (off, or adb didn't answer: never a guess, asked again at the next look)
            self.assertEqual(asked, []); chips[0] = "armeabi-v7a,armeabi"; self.assertEqual(A._tv_one_apk(), (f, 180))
            with open(f, "rb") as h: self.assertEqual(h.read(), apk)
            n = len(asked); self.assertEqual(A._tv_one_apk(), (f, 180)); self.assertEqual(len(asked), n + 1)   # (the number alone is asked again, the file isn't)
            info.update(versionCode=181, sha256="0" * 64)
            with self.assertRaises(ValueError): A._tv_one_apk()
            self.assertEqual(A._tv32["v"], 180)
    def test_the_same_screens_by_the_same_commands(self):
        adb = self.d + "/adb"; open(adb, "w").write('#!/bin/sh\n[ "$1" = "-s" ] && shift 2\ncase "$*" in connect*) echo "connected to x";; get-state) echo device;; *"dumpsys power"*) echo "mWakefulness=Awake";; *) echo "$*" >> %s/log;; esac\n' % self.d); os.chmod(adb, os.stat(adb).st_mode | stat.S_IEXEC)
        open(self.d + "/tv_ip", "w").write("10.0.0.9"); env = dict(os.environ, PATH=self.d + ":" + os.environ["PATH"], TV_DATA=self.d)
        def run(*a): subprocess.run(["sh", TV, *a], env=env, capture_output=True, text=True, timeout=30)
        def log(*a):
            run(*a)
            with open(self.d + "/log") as fh: t = fh.read()
            os.remove(self.d + "/log"); return t
        for p in (K.OLD, K.ONE):
            if p == K.ONE:
                with open(self.d + "/farida_kinds.json", "w") as fh: json.dump({"tv": {"one": 1}}, fh)
            self.assertIn(f"am start -n {p}/com.claudecall.tv.LiveActivity --es cams abc", log("live", "abc")); d = log("dream"); self.assertIn(f"screensaver_components {p}/com.claudecall.tv.PhotoDream", d); self.assertIn(f"deviceidle whitelist +{p}\n", d)
            self.assertIn(f"{p}/com.claudecall.tv.BoardActivity", log("board", "http://x/v.json")); self.assertIn(f"{p}/com.claudecall.tv.PhotoActivity --es nasset", log("photoset", "http://x")); self.assertIn(f"force-stop {p}\n", log("photofix"))


if __name__ == "__main__": unittest.main()
