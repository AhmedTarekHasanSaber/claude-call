"""Jan 1, 2027 (he said «نفس التطبيق الواحد يبقى لكل الأجهزة بما فيهم التلفزيون والعربية», and the controls from his phone): the car's box and the TV among his devices, their switches held here in the
house, and the one Farida on the TV in place of Claude TV, with the way back."""
import zipfile, json, os, stat, subprocess, sys, tempfile, time, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..")); import agent as A, farida_kinds as K, farida_car as C, farida_places as P, farida_devices as D, farida_news_tv as N, farida_board_tv as B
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
        self.boxed(); self.assertNotIn("box", C.conf({"key": "k"})); row = lambda now=1000.0, t=999.0: K.rows(car=(t, 183), now=now)[0]; self.assertEqual((row()["wait"], row()["set"], [row()["f"][x] for x in K.DOES]), ([], 0, [1] * 5))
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
    def test_his_phone_opens_the_cars_place_and_it_shows_once_it_is_in(self):
        self.assertEqual(A._farida_things() if not os.path.exists("/data/tv_ip") else [], [])
        with mock.patch.object(A, "_farida_tab_key", return_value=""):
            with self.assertRaises(ValueError): A._farida_car_open()
        with mock.patch.object(A, "_farida_tab_key", return_value="x"): w, code = D.op({"code": {"who": "him", "kind": "car"}}); self.assertEqual(w, "car"); self.assertRegex(code, r"^\d{6}$"); self.assertIn("10", A._farida_car_open())
        self.assertTrue(C.open_now()); self.assertTrue(C.take("ab" * 32, True)); C.seen("lan", v=179); K.name("car", "x")
        r = K.rows(car=(C.S["t"], C.S["v"])); self.assertEqual([(x["id"], x["kind"], x["v"], x["ago"], x["n"]) for x in r], [("car", "car", 179, 0, "x")])
        self.assertEqual(D.op({"set": {"id": "tv", "n": "الصالة"}})[1], ""); self.assertEqual(K.rows(tv=(0, 178))[0]["n"], "الصالة")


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
