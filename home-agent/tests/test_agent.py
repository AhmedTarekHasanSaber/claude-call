"""Offline checks of the NAS agent's logic (no router, no ntfy): python3.11 -m unittest discover home-agent/tests
Each test points the agent's data files at a temp folder and stubs the outside world."""
from unittest import mock
import json, os, re, shutil, subprocess, sys, tempfile, threading, time, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("CLAUDE_CALL_CHANNEL", "test"); os.environ.setdefault("CLAUDE_CALL_HOME_SECRET", "test")
import agent  # noqa: E402
import tv_stream  # noqa: E402

class Base(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        for k in ("NETCUTS", "PING_HIST", "EVENTS", "PAUSED", "SCHED", "NETDEV", "USAGE", "USAGE_NAMES", "IP_NAMES", "WU_BLOCK_LOG", "QUOTA"):
            setattr(agent, k, os.path.join(self.d, k.lower()))
        self.diag, self.pub, self.rep = [], [], []
        agent.diag = lambda *a: self.diag.append(a)
        agent.ntfy.publish = lambda *a, **k: self.pub.append(a)
        agent.report = lambda t, *a: self.rep.append(t)
    def events(self):
        try: return [json.loads(l) for l in open(agent.EVENTS)]
        except OSError: return []


class ClipsOnTvStayOn(Base):
    """Dec 15: clips on the TV were found off with no tap of his; only his own switch in the app may turn them off."""
    def test_guard(self):
        agent.FACE_ON_FILE = os.path.join(self.d, "on"); agent.FACE_OFF_BY_HIM = os.path.join(self.d, "off_by_him")
        self.assertTrue(agent.face_on_guard()); self.assertTrue(os.path.exists(agent.FACE_ON_FILE))   # gone by itself: back on
        self.assertFalse(agent.face_on_guard())   # already on: nothing
        open(agent.FACE_OFF_BY_HIM, "w").write("x"); os.remove(agent.FACE_ON_FILE)
        self.assertFalse(agent.face_on_guard()); self.assertFalse(os.path.exists(agent.FACE_ON_FILE))   # he turned it off: stays off
        self.assertIn("ماتمسحوش", "".join(open(agent.__file__).read().split("def fix_problem")[1].split("def ")[0:1]))


class CameraTriesSurviveRestarts(Base):
    """Dec 25: every restart of the agent began the count of a stuck camera's fixes again, a new Claude run each time."""
    def setUp(self):
        super().setUp()
        cams = os.path.join(self.d, "cams.json"); json.dump({"cameras": [{"name": "Cam2", "ip": "x"}]}, open(cams, "w"))
        self.ran, self.ok = [], False
        for k, v in (("CAM_TRIES", os.path.join(self.d, "tries.json")), ("CAM_FILE", cams), ("REAUTH_DONE", cams),
                     ("cam_ok", lambda c: (True, self.ok)), ("cam_reauth", lambda c: False), ("problem", lambda *a: None),
                     ("problem_ok", lambda *a: None), ("check_new_cams", lambda: None), ("cam_log", lambda l: None),
                     ("_mutes", lambda: {}), ("alerts", {}), ("cam_state", {}), ("newcam_at", [time.time()]),
                     ("cam_fix", lambda c, n, r: self.ran.append(c["name"]))):
            p = mock.patch.object(agent, k, v); p.start(); self.addCleanup(p.stop)
    def life(self, rounds):
        """One life of the agent: so many rounds, then it is restarted."""
        class Restart(BaseException): pass
        left = [rounds + 1]   # the first sleep is the wait at the start
        def sleep(s):
            left[0] -= 1
            if left[0] < 0 or (left[0] == 0 and s != 240): raise Restart
        with mock.patch.object(agent, "time", mock.Mock(wraps=time, sleep=sleep)):
            with self.assertRaises(Restart): agent.watch_cameras()

    def test_two_tries_and_one_call_over_many_restarts(self):
        for _ in range(5): self.life(3)
        self.assertEqual(self.ran, ["Cam2"] * 2)
        self.assertEqual(len(self.pub), 1)   # and he is told, once

    def test_back_again_then_stuck_is_tried_anew(self):
        for _ in range(3): self.life(3)
        self.ok = True; self.life(1); self.ok = False; self.life(3)
        self.assertEqual(self.ran, ["Cam2"] * 3)

    def test_old_or_broken_file_starts_clean(self):
        json.dump({"fixes": {"Cam2": [2, time.time() - 13 * 3600]}, "told": {"Cam2": time.time() - 13 * 3600}}, open(agent.CAM_TRIES, "w"))
        self.assertEqual(agent.cam_tries_load(), ({}, {}))
        for bad in ("", "[]", '{"fixes": 3, "told": {}}'):
            open(agent.CAM_TRIES, "w").write(bad); self.assertEqual(agent.cam_tries_load(), ({}, {}))


class YasminaHearsWords(Base):
    """Dec 25: a spoken command went through float() meant for the volume, so Friday's Al-Kahf was never asked for."""
    def setUp(self):
        super().setUp()
        self.sent, self.timeouts, self.status = [], {}, lambda: {}
        self.recipe({"text": "{text}"})
        for p in (mock.patch.object(agent, "YAS_CTL", os.path.join(self.d, "ctl.json")),
                  mock.patch.object(agent.urllib.request, "urlopen", self.speaker)):
            p.start(); self.addCleanup(p.stop)
    def recipe(self, command):
        u = "http://bridge/"
        with open(os.path.join(self.d, "ctl.json"), "w", encoding="utf-8") as f:
            json.dump({"status": {"method": "GET", "url": u + "status"},
                       "volume": {"method": "POST", "url": u + "volume", "json": {"level": "{text}"}},
                       "command": {"method": "POST", "url": u + "say", "json": command}}, f)
    def speaker(self, req, timeout=None):
        kind = req.full_url.rsplit("/", 1)[1]; self.timeouts[kind] = timeout
        if kind != "status": self.sent.append((kind, json.loads(req.data)))
        r = mock.MagicMock(); r.__enter__.return_value.read.return_value = json.dumps(self.status() if kind == "status" else {}).encode()
        return r

    def test_command_is_sent_as_words(self):
        for text in ("شغلي سورة الكهف", "5", "nan"):
            for shape, want in (("{text}", text), (" {text}", " " + text)):   # plain, and the workaround kept on the NAS
                self.recipe({"text": shape}); self.sent.clear()
                self.assertIn("سمعت", agent.yas_command(text))
                self.assertEqual(self.sent, [("say", {"text": want})])
        self.assertGreaterEqual(self.timeouts["say"], 15)

    def test_volume_is_sent_as_a_number(self):
        agent._yas_req("volume", 0.4)
        self.assertEqual(self.sent, [("volume", {"level": 0.4})]); self.assertIsInstance(self.sent[0][1]["level"], float)
        self.assertEqual(self.timeouts["volume"], 4)

    def friday(self, status):
        """One round of weekly_kahf on a Friday at 09:00; status(seconds since it began) is what the speaker answers."""
        class Done(BaseException): pass
        mark = os.path.join(self.d, "kahf.last"); open(mark, "w").write("2026-12-18")
        now = [0]; self.status = lambda: status(now[0])
        def sleep(s):
            if s >= 60: raise Done
            now[0] += s
        fri = time.strptime("2026-12-25 09:00", "%Y-%m-%d %H:%M")
        clock = mock.Mock(sleep=sleep, localtime=lambda *a: fri, strftime=lambda f, *a: time.strftime(f, fri), time=time.time)
        with mock.patch.object(agent, "time", clock), mock.patch.object(agent, "KAHF_AT", "09:00"), \
             mock.patch.object(agent, "open", lambda p, *a, **k: open(mark if p == "/data/kahf.last" else p, *a, **k), create=True):
            with self.assertRaises(Done): agent.weekly_kahf()
        self.assertEqual(open(mark).read(), "2026-12-25")

    KAHF = {"summary": {"playing": True, "title": "سورة الكهف"}}
    ASK = ("say", {"text": "شغلي سورة الكهف"})

    def test_friday_kahf_plays(self):
        self.friday(lambda t: self.KAHF if self.sent else {"summary": {"playing": False}})
        self.assertEqual(self.sent, [self.ASK]); self.assertEqual(self.rep, [])
        self.assertIn("kahf friday: playing", self.diag[-1][0])

    def test_friday_slow_start_is_not_asked_twice(self):
        self.friday(lambda t: self.KAHF if t > 30 else {"summary": {"playing": False}})
        self.assertEqual(self.sent, [self.ASK]); self.assertEqual(self.rep, [])

    def test_friday_never_plays_asks_again_then_rings(self):
        self.friday(lambda t: {"summary": {"playing": False}})
        self.assertEqual(self.sent, [self.ASK] * 2); self.assertEqual(len(self.rep), 1)


class TvOnceAndBack(Base):
    """Dec 15 (he said: an event on the TV once, right after it, then the TV as it was; the picked ones the same)."""
    def setUp(self):
        super().setUp(); self.real = (agent.CLIPS, agent.cam_log, agent.clip_meta, agent.TV_ORIGIN_FILE, agent.FACE_ON_FILE)
        agent.CLIPS = self.d; agent.AUTO_SHOWN[:] = []; agent.cam_log = lambda *a: None
        self.meta = {}; agent.clip_meta = lambda n: self.meta[n]
    def tearDown(self):
        agent.CLIPS, agent.cam_log, agent.clip_meta, agent.TV_ORIGIN_FILE, agent.FACE_ON_FILE = self.real; agent.TV_ORIGIN.clear(); agent.replay_q[:] = []
    def test_an_event_once(self):
        t = 1000.0
        self.meta.update({"a": (t, t + 90, "Cam2"), "b": (t + 5, t + 95, "Cam3"), "late": (t + 20, t + 100, "Cam3"), "next": (t + 70, t + 190, "Cam2")})
        self.assertEqual(agent._not_shown(["a", "b"]), ["a", "b"])   # one event, its cameras together
        self.assertEqual(agent._not_shown(["late"]), [])            # a later camera's clip of the same event: not again
        self.assertEqual(agent._not_shown(["a"]), [])               # the same clip again: not again
        self.assertEqual(agent._not_shown(["next"]), ["next"])      # someone again a minute later: a new event, it plays
    def test_split_screen_found_by_its_clips(self):
        json.dump({"start": 50, "end": 60, "cameras": ["Cam3"], "clips": ["face_1.mp4"]}, open(os.path.join(self.d, "mix-x.json"), "w"))
        open(os.path.join(self.d, "mix-x.mp4"), "wb").write(b"0" * 2000)
        self.assertEqual(agent._existing_mix(0, 100, {"Cam3"}, ["face_1.mp4"]), "mix-x.mp4")   # its times say no, its clips say yes
        self.assertIsNone(agent._existing_mix(0, 100, {"Cam3"}, ["face_2.mp4"]))
    def test_he_turns_the_tv_off_mid_round(self):
        agent.TV_ORIGIN_FILE = os.path.join(self.d, "origin"); agent.TV_ORIGIN.update(was_on=False, by="clips", t=time.time())
        agent.replay_q[:] = ["b.mp4", "c.mp4"]
        agent.clips_his_tv("tv_off"); self.assertEqual(agent.replay_q, ["b.mp4", "c.mp4"])   # no round: nothing to stop
        agent.clip_busy.acquire()
        try: agent.clips_his_tv("tv_off")
        finally: agent.clip_busy.release()
        self.assertEqual(agent.replay_q, []); self.assertEqual(agent.TVQ.pop("his"), "tv_off")
        self.assertEqual(agent.TV_ORIGIN, {})   # nothing put back over what he set
    def test_back_to_the_live_view(self):
        started, back = [], []
        real_start, real_restore = agent.live_start, agent._tv_restore
        agent.live_start = lambda *a: started.append(1); agent._tv_restore = lambda what: back.append(what)
        try:
            agent.TV_ORIGIN.update(was_on=False, by="clips", live=True, t=time.time())
            agent._tv_back("1 face clip(s)"); time.sleep(0.2)
            self.assertEqual((started, back), ([1], []))   # the live view was open: the cameras again, the «before» kept for it
            self.assertFalse(agent.TV_ORIGIN.get("live")); self.assertIn("was_on", agent.TV_ORIGIN)
            agent._tv_back("1 face clip(s)"); self.assertEqual(len(back), 1)   # no live view before: the TV as it was
        finally: agent.live_start, agent._tv_restore = real_start, real_restore
    def test_an_event_goes_live_at_once(self):
        agent.FACE_ON_FILE = os.path.join(self.d, "on"); open(agent.FACE_ON_FILE, "w").close()
        opened = []
        real = agent.live_start
        def fake_start(*a): opened.append(1); agent.live["app"] = time.time(); return "ok"
        agent.live_start = fake_start; agent.EVLIVE.update(on=0, up=0, last=0); agent.live["p"] = None; agent.live["app"] = 0
        try:
            agent.event_live(["Cam3"]); self.assertEqual(opened, [1]); self.assertTrue(agent.EVLIVE["up"])
            agent.event_live(["Cam2"]); self.assertEqual(opened, [1])   # already live: once
            agent.clips_his_tv("live_off"); self.assertEqual(agent.EVLIVE["on"], 0)   # he closed it: his
            agent.live["app"] = 0; os.remove(agent.FACE_ON_FILE)
            agent.event_live(["Cam3"]); self.assertEqual(opened, [1])   # clips on the TV off: nothing
        finally: agent.live_start = real; agent.live["app"] = 0; agent.EVLIVE.update(on=0, up=0, last=0)
    def test_seen_live_is_not_played_again(self):
        """Dec 16 06:45: the live view opened 37 s after the clip's start (its 30 s before the event), the clip played
        again in VLC. Now it isn't, and the live view stays until no camera started for EVLIVE_TAIL s."""
        now = time.time(); stops, plans = [], []
        real = (agent.live_stop, agent._plan, agent.GATHER_QUIET, agent.live_start)
        agent.live_stop = lambda why, **k: stops.append(why); agent._plan = lambda f: plans.append(f) or []; agent.GATHER_QUIET = 0
        self.meta["face_a.mp4"] = (now - 60, now + 18, "Cam2")
        agent.EVLIVE.update(on=now - 23, up=now - 6, last=now - 23, starts={"Cam2": now - 23}); agent.EVLIVE.pop("over", None)
        try:
            with agent.clip_lock: agent.clip_q[:] = ["face_a.mp4"]
            agent.clip_busy.acquire()
            try: agent._clip_round()
            finally: agent.clip_busy.release()
            self.assertEqual((plans, stops), ([], []))   # not played again, the cameras stay on the TV
            import threading as _t; self.assertTrue(agent.EVLIVE.get("over"), [x.name + str(getattr(x, "_target", "")) for x in _t.enumerate()])
            self.assertTrue(agent.EVLIVE["on"])
            agent.EVLIVE["last"] = now - 10; agent._evlive_tick(); self.assertEqual(stops, [])   # a camera started 10 s ago: still live
            agent.EVLIVE["last"] = now - 40; agent._evlive_tick()
            self.assertEqual(stops, ["the event is over (he saw it live)"]); self.assertEqual(agent.EVLIVE["on"], 0)
        finally:
            agent.live_stop, agent._plan, agent.GATHER_QUIET, agent.live_start = real
            agent.EVLIVE.update(on=0, up=0, last=0, starts={}); agent.EVLIVE.pop("over", None)
            with agent.clip_lock: agent.clip_q[:] = []
    def test_a_late_clip_of_an_event_seen_live_is_not_played(self):
        """Dec 23 «اخر حدث اتكرر مرتين لوحده»: the live view closed at 22:51:39; Cam2's clip of 22:49:34 came at 22:52 and
        woke the TV for its split screen. A clip whose event began while the cameras were live is not played again; a new
        event after the live view closed still plays."""
        now = time.time(); stops, plans = [], []
        real = (agent.live_stop, agent._plan, agent.GATHER_QUIET, dict(agent.EVSEEN))
        agent.live_stop = lambda why, **k: stops.append(why); agent._plan = lambda f: plans.append(f) or []; agent.GATHER_QUIET = 0
        try:
            agent.EVLIVE.update(on=now - 170, up=now - 150, last=now - 140, over=now - 60); agent._evlive_tick()
            self.assertEqual(stops, ["the event is over (he saw it live)"])
            self.meta["face_late.mp4"] = (now - 135 - agent.CLIP_PRE, now - 20, "Cam2")   # its event began 135 s ago (live then)
            with agent.clip_lock: agent.clip_q[:] = ["face_late.mp4"]
            agent.clip_busy.acquire()
            try: agent._clip_round()
            finally: agent.clip_busy.release()
            self.assertEqual(plans, [])                                                  # not again
            self.meta["face_new.mp4"] = (now + 5 - agent.CLIP_PRE, now + 60, "Cam3")    # someone after it closed: a new event
            with agent.clip_lock: agent.clip_q[:] = ["face_new.mp4"]
            real_take = agent._tv_take; agent._tv_take = lambda what: (_ for _ in ()).throw(RuntimeError("played"))
            try:
                agent.clip_busy.acquire()
                try: self.assertRaises(RuntimeError, agent._clip_round)
                finally: agent.clip_busy.release()
            finally: agent._tv_take = real_take
        finally:
            agent.live_stop, agent._plan, agent.GATHER_QUIET = real[:3]; agent.EVSEEN.clear(); agent.EVSEEN.update(real[3])
            agent.EVLIVE.update(on=0, up=0, last=0, starts={}); agent.EVLIVE.pop("over", None)
            with agent.clip_lock: agent.clip_q[:] = []
    def test_the_live_view_closes_without_a_clip_and_after_a_restart(self):
        """Dec 22 «الكاميرات مش بترجع تقفل عالتلفزيون… حتي لو مفيش حدث»: an event with no clip kept the cameras up 6 min
        after its last start, new starts after its clip kept them up as long as they came, a restart for good."""
        now = time.time(); stops, mixes = [], []
        real = (agent.live_stop, agent._mix_no_clip, agent.TV_ORIGIN_FILE)
        agent.live_stop = lambda why, **k: stops.append(why); agent._mix_no_clip = lambda *a: mixes.append(a)
        agent.TV_ORIGIN_FILE = os.path.join(self.d, "tvo.json")
        try:
            agent.EVLIVE.update(on=now - 200, up=now - 190, last=now - 100); agent.EVLIVE.pop("over", None)
            agent._evlive_tick(); self.assertEqual(stops, [])   # a start 100 s ago, its clip may still come
            agent.EVLIVE["last"] = now - 160; agent._evlive_tick(); time.sleep(0.1)
            self.assertEqual(stops, ["the event is over (no clip came)"]); self.assertEqual(len(mixes), 1)   # 2.5 min, not 6
            agent.EVLIVE.update(on=now - 300, up=now - 290, last=now - 5, over=now - 130); stops.clear()
            agent._evlive_tick(); self.assertEqual(stops, ["the event is over (he saw it live)"])   # starts kept coming: 2 min after its clip at most
            json.dump({"origin": {"by": "live view", "ev": 1, "t": now - 60, "was_on": False}, "queue": []}, open(agent.TV_ORIGIN_FILE, "w"))
            agent.EVLIVE.update(on=0, up=0, last=0); agent.EVLIVE.pop("over", None); agent.live["app"] = 0; stops.clear()
            agent.tv_origin_resume()   # the NAS restarted while an event's cameras were on the TV
            self.assertTrue(agent.EVLIVE["on"]); self.assertTrue(agent.live["app"])
            agent.EVLIVE["last"] = agent.EVLIVE["over"] = now - 40; agent._evlive_tick()
            self.assertEqual(stops, ["the event is over (he saw it live)"])
        finally:
            agent.live_stop, agent._mix_no_clip, agent.TV_ORIGIN_FILE = real; agent.live["app"] = 0; agent.TV_ORIGIN.clear()
            agent.EVLIVE.update(on=0, up=0, last=0, starts={}); agent.EVLIVE.pop("over", None)
    def test_the_motion_moving_on_is_one_video(self):
        """Dec 16: the motion went indoor -> outdoor and played as two videos. The round waits for the clip of every
        camera that started after the event began."""
        now = time.time(); real = agent._active_cams; agent._active_cams = lambda: ["Cam2", "Cam3"]
        self.meta.update({"face_a.mp4": (now - 150, now - 40, "Cam2"), "face_b.mp4": (now - 90, now - 5, "Cam3")})
        agent.EVLIVE.update(starts={"Cam2": now - 120, "Cam3": now - 60})
        try:
            with agent.clip_lock: agent.clip_q[:] = ["face_a.mp4"]
            self.assertTrue(agent._motion_pending())    # Cam3 started after the event began: its clip hasn't come
            with agent.clip_lock: agent.clip_q.append("face_b.mp4")
            self.assertFalse(agent._motion_pending())   # both came: one split screen
            agent.EVLIVE["starts"]["Cam3"] = time.time() - 5
            self.assertTrue(agent._motion_pending())    # a camera started 5 s ago: the motion goes on
        finally:
            agent._active_cams = real; agent.EVLIVE["starts"] = {}
            with agent.clip_lock: agent.clip_q[:] = []
    def test_a_restart_mid_round_goes_on(self):
        agent.TV_ORIGIN_FILE = os.path.join(self.d, "origin"); agent.replay_q[:] = []
        for n in ("b.mp4", "c.mp4"): open(os.path.join(self.d, n), "w").close()
        json.dump({"origin": {"was_on": False, "before": "", "playing": "", "by": "clips", "t": time.time()}, "queue": ["b.mp4", "c.mp4"]},
                  open(agent.TV_ORIGIN_FILE, "w"))
        played, back = [], []
        real_round, real_restore = agent.clip_round, agent._tv_restore
        agent.clip_round = lambda replay=None: played.append((replay, dict(agent.TV_ORIGIN), list(agent.replay_q)))
        agent._tv_restore = lambda what: back.append(what)
        try:
            agent.tv_origin_resume()
            self.assertEqual(played[0][0], "b.mp4"); self.assertFalse(played[0][1]["was_on"]); self.assertEqual(played[0][2], ["c.mp4"])
            agent.TV_ORIGIN.clear(); agent.replay_q[:] = []
            json.dump({"origin": {"was_on": False, "by": "clips", "t": time.time()}, "queue": []}, open(agent.TV_ORIGIN_FILE, "w"))
            agent.tv_origin_resume(); self.assertEqual(len(back), 1)   # none waiting: the TV back (off) at once
            json.dump({"origin": {"was_on": True, "by": "live view", "t": time.time()}, "queue": []}, open(agent.TV_ORIGIN_FILE, "w"))
            agent.tv_origin_resume(); self.assertEqual(len(back), 1)   # the live view goes on: left alone
        finally: agent.clip_round, agent._tv_restore = real_round, real_restore

class NetCuts(Base):
    def test_short_answer_changes_nothing(self):
        agent._netcut_update(""); self.assertFalse(os.path.exists(agent.NETCUTS))
    def test_old_lines_are_not_news_again(self):
        now = int(time.time())
        log = "\n".join(f"{now - 10 * 86400 + i * 60} {now - 10 * 86400 + i * 60 + 30}" for i in range(450))
        for extra in ("", f"\n{now - 600} {now - 100}", ""):
            agent._netcut_update(log + extra + "\n==ping\n1 20\n==fail\n")
        self.assertEqual(sum(e["k"] == "netdown" for e in self.events()), 1)
    def test_down_now(self):
        agent._netcut_update("==ping\n==fail\n123 3\n"); self.assertEqual(agent._netq_info()["down"], 123)
    def test_ping_kept_by_hour_for_the_months(self):
        """Dec 18: «رسم ال ping فوق خليه يتحرك مع ال شهور»: each hour summed once it is over, written once an hour."""
        agent._ping_now.clear(); h0 = (int(time.time()) // 3600 - 3) * 3600
        agent._ping_keep([[h0 + i * 60, 80 + i] for i in range(60)], now=h0 + 3000)
        self.assertFalse(os.path.exists(agent.PING_HIST))   # the hour isn't over: nothing written
        agent._ping_keep([[h0 + 3600 + i * 60, 900] for i in range(30)] + [[h0 + 59 * 60, 139]], now=h0 + 3600 + 1900)
        self.assertEqual(agent._ping_load(), [[h0, 110, 80, 139, 60]])   # the same minute twice counts once
        agent._ping_keep([], now=h0 + 7300)
        self.assertEqual(agent._ping_load()[-1], [h0 + 3600, 900, 900, 900, 30]); self.assertEqual(agent._ping_now, {})
        v = agent._ping_view(now=h0 + 7300)
        w = v["7"]; i = (h0 - w["from"]) // w["step"]
        self.assertEqual(w["step"], 7200); self.assertEqual(len(w["med"]), 84); self.assertEqual(max(x or 0 for x in w["max"]), 900); self.assertIsNotNone(w["med"][i])
        self.assertEqual(len(v["30"]["med"]), 120); self.assertEqual(len(v["90"]["med"]), 90)
        self.assertEqual(sum(x is not None for x in v["90"]["med"]), 1 if h0 // 86400 == (h0 + 3600) // 86400 else 2)
        self.assertEqual(v["since"], h0)
        json.dump({"cuts": []}, open(agent.NETCUTS, "w")); self.assertIn("hist", agent._netq_info())

class PauseSync(Base):
    def test_newer_local_change_wins(self):
        json.dump({"x": 1}, open(agent.SCHED, "w"))
        agent._pause_sync("==sc\naa:bb:cc:dd:ee:ff 00:00 07:00\n", time.time() - 5)
        self.assertEqual(agent._sched(), {"x": 1})
        agent._pause_sync("AA:BB:CC:DD:EE:FF 0\n==sc\naa:bb:cc:dd:ee:ff 00:00 07:00\n", time.time() + 5)
        self.assertEqual(agent._sched(), {"aa:bb:cc:dd:ee:ff": ["00:00", "07:00"]}); self.assertEqual(agent._paused(), {"aa:bb:cc:dd:ee:ff": 0})

class Quota(Base):
    def test_80_then_100_once_each(self):
        hr = time.localtime().tm_hour
        if not 9 <= hr < 23: self.skipTest("plan calls wait for the day")
        tot = [0]; agent.usage_table = lambda f, t, u: {"total_gb": tot[0]}
        agent._quota_save({"gb": 100})
        for v in (50, 81, 85, 101, 120): tot[0] = v; agent.check_quota({})
        self.assertEqual(len(self.rep), 2)

    def test_topup_limit_and_calls(self):
        agent._quota_save({"gb": 140}); agent.USAGE = os.path.join(self.d, "usage")
        tot = [150.0]; agent.usage_table = lambda f, t, u: {"total_gb": tot[0]}; agent._month_total_gb = lambda u: tot[0]
        json.dump({"days": {"x": {}}}, open(agent.USAGE, "w"))
        agent._set_topup(20)
        self.assertEqual(agent._plan_gb()[0], 170.0)
        self.assertEqual(agent._usage_view()["quota_gb"], 170.0)
        if 9 <= time.localtime().tm_hour < 23:
            for v in (160, 166.5, 171): tot[0] = v; agent.check_quota({})
            self.assertEqual(len(self.rep), 2); self.assertIn("شحنتها", self.rep[0])
        q = agent._quota(); q["topup"]["cycle"] = "2000-01-15"; agent._quota_save(q)
        self.assertEqual(agent._plan_gb(), (140, None))   # the next month goes back to the plan

class Lines(Base):
    """Two internet lines, each with its own plan (dual WAN): counted by the router, what is left worked out here."""
    def test_lines(self):
        agent.WAN = os.path.join(self.d, "wan")
        today = time.strftime("%Y-%m-%d"); first = agent._cycle_from(15)
        txt = (f"==mode dual=wan usb mode=lb primary=0 lb=3:1\n==unit 0 if=eth0 proto=dhcp state=2 sb=0 aux=0 ip=x gw=y today={today} 2000000000\n"
               f"==unit 1 if=usb0 proto=dhcp state=4 sb=0 aux=0 ip= gw= today={today} 0\n==days\n" + (f"{first} 0 5000000000\n" if first != today else "")
               + f"{today} 0 1500000000\n==log\n")   # on the 15th itself the bill day IS today: one line for it
        agent._wan_update(txt + "100 1 2\n")
        agent._set_line("0", {"gb": 140}); agent._set_line("1", {"gb": 225, "left": 20})
        v = {x["unit"]: x for x in agent._lines_view()}
        self.assertEqual(v["0"]["left_gb"], round(140 - (5 + 2) if first != today else 140 - 2, 2))   # today's newest count wins
        self.assertEqual(v["1"]["left_gb"], 20.0); self.assertFalse(v["1"]["on"])
        agent._wan_update(txt.replace(f"today={today} 0", f"today={today} 3000000000") + "200 1 4\n")
        v = {x["unit"]: x for x in agent._lines_view()}
        self.assertEqual(v["1"]["left_gb"], 17.0)
        self.assertEqual([e["k"] for e in self.events()][-1:], ["net"])   # the line going down is in the logbook
        if 9 <= time.localtime().tm_hour < 23:
            agent._set_line("1", {"left": 3}); agent.check_lines(); agent.check_lines()
            self.assertEqual(sum("فاضل فيه 3" in r for r in self.rep), 1)

    def test_the_15th_renews_by_itself(self):
        """He said Dec 15: the lines and the month reset on their own every bill day (the 15th)."""
        d14 = time.mktime((2026, 12, 14, 23, 50, 0, 0, 0, -1)); d15 = time.mktime((2026, 12, 15, 0, 10, 0, 0, 0, -1))
        self.assertEqual(agent._cycle_from(15, d14), "2026-11-15"); self.assertEqual(agent._cycle_from(15, d15), "2026-12-15")
        self.assertEqual(agent._bill_start(d15), "2026-12-15"); self.assertEqual(agent._cycle(d15)[0], "2026-12-15")
        agent.WAN = os.path.join(self.d, "wan")
        today = time.strftime("%Y-%m-%d"); first = agent._cycle_from(15)
        txt = (f"==mode dual=wan usb mode=fb primary=0\n==unit 0 if=eth0 proto=dhcp state=2 sb=0 aux=0 ip=x gw=y today={today} 0\n"
               f"==days\n{first} 0 1000000000\n==log\n")
        agent._wan_update(txt + "100 1 2\n")
        agent._set_line("0", {"gb": 140, "left": 0})   # «خلص» last month
        q = agent._quota(); q["lines"]["0"]["anchor"]["day"] = "2000-01-14"; agent._quota_save(q)
        v = agent._lines_view()[0]
        self.assertIsNone(v["anchor"]); self.assertFalse(v["partial"])
        self.assertEqual(v["left_gb"], 139.0)   # the new month: the whole plan less what went since

class LineFactor(Base):
    """He said Dec 16 (the 225 line's app 210.38 left, ours 208.95): «في فروقات… مع الوقت هتعمل deviation عالي». The
    router counts more than the company; each reading he gives teaches the ratio, and what is left counts with it."""
    def test_his_readings_teach_the_ratio(self):
        agent.WAN = os.path.join(self.d, "wan")
        today = time.strftime("%Y-%m-%d"); first = agent._cycle_from(15)
        def wan(total):   # 8 GB on the bill day (when it isn't today), the rest today
            b0 = 8_000_000_000 if first != today else 0
            days = (f"{first} 1 {b0}\n" if b0 else "") + f"{today} 1 {total - b0}\n"
            agent._wan_update(f"==mode dual=wan lan mode=fb primary=1\n==unit 1 if=vlan3 proto=dhcp state=2 sb=0 aux=0 ip=x gw=y today={today} {total - b0}\n==days\n{days}==log\n")
        wan(16_050_000_000)
        agent._set_line("1", {"gb": 225})
        self.assertEqual(agent._lines_view()[0]["left_gb"], 208.95)   # the router's count alone
        agent._set_line("1", {"left": 210.38})                          # his reading: the company counted 14.62
        self.assertAlmostEqual(agent._quota()["lines"]["1"]["factor"], 14.62 / 16.05, places=3)
        wan(26_050_000_000)                                              # 10 GB more through the cable
        self.assertAlmostEqual(agent._lines_view()[0]["left_gb"], round(210.38 - 10 * 14.62 / 16.05, 2), places=2)
        agent._set_line("1", {"left": 250})                              # a recharge: nothing learned from it
        self.assertAlmostEqual(agent._quota()["lines"]["1"]["factor"], 14.62 / 16.05, places=3)

class Waste(Base):
    """Internet that goes on nothing he needs (updates, backups, camera cloud upload): one call per device+name per day."""
    def test_waste(self):
        agent.WASTE_SENT = os.path.join(self.d, "waste")
        today = time.strftime("%Y-%m-%d")
        json.dump({"days": {today: {"m1": {"Windows Update (تحديثات ويندوز)": 900e6, "YouTube": 5e9, "كاميرات EZVIZ": 100e6},
                                    "m2": {"كاميرات EZVIZ": 400e6, "OneDrive (رفع ملفات)": 1e9}}}}, open(agent.USAGE_NAMES, "w"))
        json.dump({"names": {"m1": "PC", "m2": "Cam"}}, open(agent.USAGE, "w"))
        noon = time.mktime(time.strptime(today + " 12", "%Y-%m-%d %H"))
        self.assertEqual(sorted(agent.check_waste(noon)), [("m1", "Windows Update (تحديثات ويندوز)"), ("m2", "كاميرات EZVIZ")])
        self.assertEqual(agent.check_waste(noon), [])   # once a day
        self.assertEqual([e["k"] for e in self.events()], ["waste", "waste"])
        self.assertTrue(any(a[0] == "q" and "سحب النهارده" in a[1]["question"] for a in self.pub))
        os.remove(agent.WASTE_SENT); self.assertEqual(agent.check_waste(noon - 6 * 3600), [])   # 6 AM: no call
        self.assertEqual(agent._usage_view()["cats"]["YouTube"], "video")

class RouterHealth(Base):
    """The router's own services: crond / dnsmasq put back at once; Wi-Fi restarted when devices can't log in twice running."""
    def test_health(self):
        ok = "p crond 1\np dnsmasq 1\np nas 1\np eapd 1\nw eth1 1 5 5\nw eth2 1 3 3\n"
        st = {}; self.assertEqual(agent.router_health_once(ok, st, 1001000), [])
        self.assertEqual([c for c, _ in agent.router_health_once(ok.replace("crond 1", "crond 0"), st, 1001100)], ["service restart_crond"])
        bad = ok.replace("w eth1 1 5 5", "w eth1 1 5 0")
        self.assertEqual(agent.router_health_once(bad, st, 1001200), [])   # once could be a device mid-login
        self.assertEqual([c for c, _ in agent.router_health_once(bad, st, 1001300)], ["service restart_wireless"])
        self.assertEqual(agent.router_health_once(bad, st, 1001400), [])
        self.assertEqual(agent.router_health_once(bad, st, 1001500), [])   # not again within 30 min
        self.assertEqual(agent.router_health_once(ok.replace("w eth1 1 5 5", "w eth1 1 5 x"), {}, 1009000), [])   # can't tell: nothing
        st = {"seen": ["eapd", "nas"]}; self.assertEqual([c for c, _ in agent.router_health_once(ok.replace("nas 1", "nas 0"), st, 1005000)], ["service restart_wireless"])
        st = {}; t = 2000000
        for k in range(0, 3600, 180): agent.router_health_once(bad, st, t + k)   # an hour of devices that can't log in
        self.assertEqual([c for c, _ in agent.router_health_once(bad, st, t + 3600)], ["reboot"])
        self.assertNotIn("reboot", [c for c, _ in agent.router_health_once(bad, st, t + 7300)])   # not again within 6 h
        st2 = {}; agent.router_health_once(bad, st2, t); agent.router_health_once(ok, st2, t + 1800)
        self.assertNotIn("bad_since", st2)   # it came back: the hour starts again

class Blocks(Base):
    def test_item_only(self):
        self.assertIn("drive.google.com", agent._block_domains("Google Drive / Photos"))
        self.assertIn("windowsupdate.com", agent._block_domains("Windows Update (تحديثات ويندوز)"))
        self.assertEqual(agent._block_domains("Google (حاجات تانية)"), [])   # generic: would stop half the internet
        self.assertEqual(agent._block_domains("example.com"), ["example.com"])
        agent.BLOCKS = os.path.join(self.d, "blocks"); cmds = []
        sync = agent._sync_router_scripts; agent._sync_router_scripts = lambda: None
        class R:
            def __init__(s, out): s.stdout, s.stderr, s.returncode = out, "", 0
        real = agent.subprocess.run
        agent.subprocess.run = lambda a, **k: (cmds.append(a[-1]), R("blocked " + a[-1].split()[3]))[1]
        try:
            self.assertIn("كل البيت", agent.block_name("", "", "YouTube", scope="all"))
            for _ in range(50):
                if agent._blocks()[0]["state"] != "doing": break
                time.sleep(0.05)
        finally: agent.subprocess.run, agent._sync_router_scripts = real, sync
        e = agent._blocks()[0]
        self.assertEqual((e["mac"], e["state"]), ("all", "on"))
        self.assertTrue(cmds[0].startswith("sh /jffs/scripts/cc-block.sh add ") and " all youtube.com," in cmds[0])
        self.assertIn("كتير", agent.block_name("aa:bb:cc:dd:ee:ff", "PC", "Akamai (تحميلات ومواقع كبيرة)"))

    def test_list_and_waste_answer(self):
        agent.BLOCKS = os.path.join(self.d, "blocks"); agent.WU_OFF = os.path.join(self.d, "wuoff")
        agent._blocks_save([{"id": "x1", "mac": "aa:bb:cc:dd:ee:ff", "name": "PC", "label": "YouTube", "at": 1, "state": "on", "names": ["youtube.com"]}])
        v = agent.blocks_view()
        self.assertEqual([(x["kind"], x["state"]) for x in v], [("name", "on"), ("wu", "on")])
        self.assertIn("YouTube على PC", v[0]["title"]); self.assertIn("youtube.com", v[0]["note"])

class NetDevices(Base):
    def test_new_device_after_first_hour_and_static_arp(self):
        L = "1 AA:AA:AA:AA:AA:01 10.0.0.5 pc *\n"
        A = "IP a F HW M D\n10.0.0.5 0x1 0x6 aa:aa:aa:aa:aa:01 * br0\n1.2.3.1 0x1 0x2 ff:ff:ff:ff:ff:01 * eth0\n"
        agent._netdev_update(L, A)
        d = json.load(open(agent.NETDEV)); d["init"] -= 7200; json.dump(d, open(agent.NETDEV, "w"))
        agent._netdev_update(L + "1 aa:aa:aa:aa:aa:03 10.0.0.9 Tab *\n", A)
        v = {x["mac"]: x for x in agent._net_view()}
        self.assertTrue(v["aa:aa:aa:aa:aa:01"]["on"]); self.assertNotIn("ff:ff:ff:ff:ff:01", v)
        self.assertEqual([e["k"] for e in self.events()], ["newdev"])

class WindowsUpdate(Base):
    def test_pcs_go_by_mac(self):
        calls = []; real = agent.subprocess.run; self.addCleanup(setattr, agent.subprocess, "run", real)   # it is the one module: never leave it fake
        agent.subprocess.run = lambda *a, **k: (calls.append(a[0][-1]), type("P", (), {"stdout": "added 1"})())[1]
        per, ips = agent._flows_record("10.0.0.66 13.1.1.1 25000000\n==dns\n13.1.1.1 tlu.dl.delivery.mp.microsoft.com\n", {"10.0.0.66": "aa:bb:cc:dd:ee:66"})
        agent._wu_block("", ips)
        self.assertEqual(calls[0], "sh /jffs/scripts/cc-wu.sh pc aa:bb:cc:dd:ee:66")


class OutsideDoor(unittest.TestCase):
    """The port forwarded from the internet answers /cc/ only: never a clip or the player page."""
    def test_only_cc(self):
        import threading, urllib.request, urllib.error, socket
        d = tempfile.mkdtemp(); old = (agent.CLIPS, agent.OUT_PORT)
        s0 = socket.socket(); s0.bind(("127.0.0.1", 0)); port = s0.getsockname()[1]; s0.close()
        agent.CLIPS, agent.OUT_PORT = d, port
        open(os.path.join(d, "clip.mp4"), "wb").write(b"x")
        try:
            threading.Thread(target=agent.serve_clips, args=(True,), daemon=True).start()
            for _ in range(50):
                try: socket.create_connection(("127.0.0.1", port), 0.2).close(); break
                except OSError: time.sleep(0.05)
            ok = json.loads(urllib.request.urlopen(f"http://127.0.0.1:{port}/cc/ping", timeout=3).read())
            self.assertTrue(ok["ok"])
            for path in ("/clip.mp4", "/play.html", "/"):
                with self.assertRaises(urllib.error.HTTPError) as e:
                    urllib.request.urlopen(f"http://127.0.0.1:{port}{path}", timeout=3)
                self.assertEqual(e.exception.code, 404)
            with self.assertRaises(urllib.error.HTTPError) as e:
                urllib.request.urlopen(f"http://127.0.0.1:{port}/cc/out/st?id=x&ts=1&sig=bad", timeout=3)
            self.assertEqual(e.exception.code, 403)
        finally:
            agent.CLIPS, agent.OUT_PORT = old

class Lan(Base):
    """The house without internet: the phone talks to the NAS's own LAN server with the same signed messages."""
    @classmethod
    def setUpClass(cls):
        import socket, threading
        s = socket.socket(); s.bind(("127.0.0.1", 0)); cls.port = s.getsockname()[1]; s.close()
        agent.FACE_PORT, agent.CLIPS = cls.port, tempfile.mkdtemp()
        threading.Thread(target=agent.serve_clips, daemon=True).start(); time.sleep(0.5)
    def url(self, p): return f"http://127.0.0.1:{self.port}{p}"
    def get(self, p):
        import urllib.request, urllib.error
        try: r = urllib.request.urlopen(self.url(p), timeout=5); return r.status, r.read()
        except urllib.error.HTTPError as e: return e.code, e.read()
    def post(self, p, obj):
        import urllib.request, urllib.error
        try: r = urllib.request.urlopen(urllib.request.Request(self.url(p), data=json.dumps(obj).encode(), method="POST"), timeout=5); return r.status
        except urllib.error.HTTPError as e: return e.code
    def signed(self, mid, field, text, **k):
        ts = int(time.time() * 1000); return dict(k, id=mid, ts=ts, sig=agent.signing.sign(mid, ts, text), **{field: text})
    def test_ping_and_clips_still_served(self):
        code, b = self.get("/cc/ping"); self.assertEqual(code, 200); self.assertTrue(json.loads(b)["ok"])
        open(os.path.join(agent.CLIPS, "x.mp4"), "wb").write(b"clip")
        self.assertEqual(self.get("/x.mp4"), (200, b"clip"))
    def test_command_in_answer_out(self):
        got = []
        real = agent.devices; agent.devices = lambda m: (got.append(m), agent.ntfy.keep("st", {"id": m["id"], "kind": "devices", "usage": {"x": 1}}))
        try:
            since = time.time() - 1
            self.assertEqual(self.post("/cc/in/cmd", self.signed("c-lan1", "command", '{"op":"usage"}', kind="devices")), 200)
            time.sleep(0.3); self.assertEqual(got[0]["id"], "c-lan1")
            self.assertEqual(self.post("/cc/in/cmd", {"id": "c-bad", "ts": int(time.time() * 1000), "command": "x", "sig": "00"}), 403)
            q = self.signed("r1", "text", "out:st"); q.pop("text")
            from urllib.parse import urlencode
            self.assertEqual(self.get("/cc/out/st?since=0&id=r1&ts=1&sig=00")[0], 403)
            code, b = self.get("/cc/out/st?" + urlencode(dict(q, since=since)))
            self.assertEqual(code, 200); self.assertIn("c-lan1", [i["m"]["id"] for i in json.loads(b)["items"]])
        finally: agent.devices = real
    def test_answer_in(self):
        self.assertEqual(self.post("/cc/in/a", self.signed("h-rep-zz", "answer", "تمام", decision="approve")), 200)
        self.assertTrue(any(a["id"] == "h-rep-zz" for a in agent.ntfy.LOCAL_A))
        self.assertEqual(self.post("/cc/in/a", {"id": "h-rep-zz", "ts": 1, "answer": "x", "sig": "0"}), 403)
    def test_app_copy(self):
        agent.WEBAPP = tempfile.mkdtemp(); os.makedirs(agent.WEBAPP + "/app")
        open(agent.WEBAPP + "/app/index.html", "w").write("<p>hi")
        code, b = self.get("/cc/app/"); self.assertEqual((code, b), (200, b"<p>hi"))
        self.assertEqual(self.get("/cc/app/../../etc/passwd")[0], 404)

class SolvedProblems(Base):
    """A fixed problem keeps how it was fixed; when it comes back the fix prompt starts from that way (he asked, Dec 12)."""
    def setUp(self):
        super().setUp()
        for k in ("PROBLEMS", "PROB_SOLVED", "PROB_DISMISS"): setattr(agent, k, os.path.join(self.d, k.lower()))
    def test_fix_records_how_and_comes_back_known(self):
        agent.problem("cam:Cam2", "الكاميرا 2 مش بتسجل")
        prompts = []
        agent.run_claude = lambda p, **k: (prompts.append(p), ("عملت enable للكاميرا.\nHOW: disable ثم enable في Surveillance Center\nPREVENT: cron بيعملها بعد كل قطع نور\nRESOLVED", "s1"))[1]
        agent.fix_problem("cam:Cam2")
        self.assertNotIn("cam:Cam2", agent._prob_load())
        sv = agent.solved_list()
        self.assertEqual(sv[0]["how"], "disable ثم enable في Surveillance Center")
        self.assertEqual(sv[0]["prevent"], "cron بيعملها بعد كل قطع نور")
        self.assertNotIn("HOW:", self.rep[-1])
        agent.problem("cam:Cam2", "الكاميرا 2 مش بتسجل")   # back again
        self.assertEqual(agent._prob_load()["cam:Cam2"]["known"], "disable ثم enable في Surveillance Center")
        agent.run_claude = lambda p, **k: (prompts.append(p), ("NOT RESOLVED", "s2"))[1]
        agent.fix_problem("cam:Cam2")
        self.assertIn("اتحلت قبل كده", prompts[-1]); self.assertIn("Surveillance Center", prompts[-1])
    def test_solved_by_itself(self):
        agent.problem("tv-net", "التلفزيون مش على الشبكة"); agent.problem_ok("tv-net")
        self.assertEqual(agent.solved_list()[0]["by"], "self")

class ClipsOnTv(Base):
    """«الكليبات» (he asked, Dec 12): the real length of each clip, and what plays / waits / finished on the TV."""
    def test_length_is_the_files_own(self):
        agent.CLIPS = self.d; agent._clipsl["key"] = None
        fp = os.path.join(self.d, "face_122008_x.mp4"); open(fp, "wb").write(b"0" * 100)
        json.dump({"start": time.time() - 9000, "camera": "Cam2"}, open(fp[:-4] + ".json", "w"))   # its file time is now: 2.5 h later
        p = mock.patch.object(agent, "_probe", lambda f: {"duration": "72.06"}); p.start(); self.addCleanup(p.stop)   # restored: a leaked fake hid ffprobe from later tests
        c = agent._clips_list()[0]; self.assertEqual(c["dur"], 72)
    def test_queue_now_and_done(self):
        played = []
        self.addCleanup(setattr, agent, "_clip_round", agent._clip_round)   # it leaked into later tests
        agent._clip_round = lambda replay=None: played.append(replay)
        agent.replay_q[:] = []
        agent.clip_busy.acquire()   # one is playing: the next two wait in order
        agent.clip_round(replay="a.mp4"); agent.clip_round(replay="b.mp4")
        self.assertEqual(agent.tvq_view()["queue"], ["a.mp4", "b.mp4"])
        agent.clip_busy.release()
        agent.clip_round(replay="c.mp4"); time.sleep(0.3)
        v = agent.tvq_view()
        self.assertEqual(played, ["c.mp4", "a.mp4", "b.mp4"]); self.assertEqual(v["now"], ""); self.assertEqual(v["queue"], [])
        self.assertTrue({"a.mp4", "b.mp4", "c.mp4"} <= set(v["done"]))

class ClipsNoTwice(Base):
    def test_playing_one_not_queued_again(self):
        agent.replay_q[:] = []; agent.TVQ["now"] = "x.mp4"
        agent.clip_round(replay="x.mp4"); self.assertEqual(agent.replay_q, [])
        agent.TVQ["now"] = ""
        agent.replay_q[:] = ["y.mp4", "x.mp4"]; seen = []
        self.addCleanup(setattr, agent, "_clip_round", agent._clip_round)   # it leaked into later tests
        agent._clip_round = lambda replay=None: seen.append(list(agent.replay_q))
        agent.clip_busy.acquire(); agent.clip_busy.release()
        agent.clip_round(replay="x.mp4"); time.sleep(0.3)
        self.assertEqual(seen[0], ["y.mp4"])   # its copy in the line went when it started

    def test_long_press_skips(self):
        agent.replay_q[:] = ["a.mp4", "b.mp4"]; agent.TVQ["now"] = "p.mp4"
        self.assertIn("اتشال", agent.clip_skip("a.mp4")); self.assertEqual(agent.replay_q, ["b.mp4"])
        self.assertIn("وقفته", agent.clip_skip("p.mp4")); self.assertEqual(agent.TVQ.get("skip"), "p.mp4")
        self.assertIn("اتشال", agent.clip_skip("z.mp4"))   # not there yet: its pick, if it comes, is dropped (Dec 15)
        agent.TVQ["cancel"] = {}
        agent.TVQ["now"] = ""; agent.TVQ.pop("skip", None); agent.replay_q[:] = []


class SplitScreenAgreed(unittest.TestCase):
    """He agreed (Dec 9): an event plays as one split screen of every camera with one clock. Dec 10-12 it stopped
    silently (`_plan` hidden by another function of the same name); these keep its pieces in place."""
    def test_clip_inside_its_split_screen_is_hidden_only_there(self):
        mix = {"name": "mix-a.mp4", "t": 1000.0, "end": 1120.0, "mt": 90000.0, "mix": True}   # backfilled much later
        self.assertTrue(agent._in_mix({"t": 1030.0}, [mix]))
        self.assertFalse(agent._in_mix({"t": 5000.0}, [mix]))   # another event after it stays in the list

    def test_clips_plan_is_the_split_screen_one(self):
        import inspect
        self.assertEqual(list(inspect.signature(agent._plan).parameters), ["batch"])
        self.assertIn("build_mosaic", inspect.getsource(agent._plan))


class TvBackAsItWas(unittest.TestCase):
    """He said Dec 13, for the live view and the clips: volume 20 while showing, then his own number back; a TV that was
    on stays on with what was open (and playing) again; a TV that was off goes off again."""
    def setUp(self):
        self.st = {"on": False, "focus": "", "playing": "", "vol": "12"}; self.cmds = []
        st = self.st
        def tv(*a, t=40):
            self.cmds.append(" ".join(a))
            c = a[0]
            if c == "status": return "on" if st["on"] else "off"
            if c == "focus": return st["focus"]
            if c == "playing": return st["playing"]
            if c == "vol":
                if len(a) > 1: st["vol"] = a[1]; return "vol " + a[1]
                return "volume " + st["vol"]
            if c == "on": st["on"] = True; st["focus"] = "com.launcher/.Home"; return "TV is on"
            if c == "off": st["on"] = False; return "off"
            if c in ("clip", "clipwith"): st["focus"] = "org.videolan.vlc/.Player"; st["playing"] = ""; return "ok"
            if c == "back-to": st["focus"] = a[1]; st["playing"] = a[1].split("/")[0] if "play" in a else ""; return "back to " + a[1]
            return ""
        self.real = (agent.tv, agent._film_pos, agent._film_check, agent.cam_log, agent.time.sleep)
        agent.tv = tv; agent._film_pos = lambda p: 100; agent._film_check = lambda *a: None; agent.cam_log = lambda *a: None
        agent.time.sleep = lambda s: None; agent.TV_ORIGIN.clear()
    def tearDown(self):
        agent.tv, agent._film_pos, agent._film_check, agent.cam_log, agent.time.sleep = self.real; agent.TV_ORIGIN.clear()

    def show(self, what):   # what showing does to the TV: wake it if off, volume 20, the player in front
        o, _ = agent._tv_take(what)
        if not self.st["on"]: agent.tv("on")
        agent._tv_vol0(); agent.tv("vol", "20"); agent.tv("clip", "x")

    def test_off_goes_off_again_with_his_volume(self):
        self.show("clips"); self.assertEqual(self.st["vol"], "20")
        agent._tv_restore("clips")
        self.assertFalse(self.st["on"]); self.assertEqual(self.st["vol"], "12")

    def test_on_and_playing_comes_back_playing(self):
        self.st.update(on=True, focus="com.netflix/.Player", playing="com.netflix", vol="9")
        self.show("live view")
        self.assertIn("key KEYCODE_MEDIA_PAUSE", self.cmds)
        agent._tv_restore("live view")
        self.assertTrue(self.st["on"]); self.assertEqual(self.st["vol"], "9")
        self.assertEqual((self.st["focus"], self.st["playing"]), ("com.netflix/.Player", "com.netflix"))

    def _play(self, last):
        # a clip of 9 s: VLC plays it, then goes back by itself
        d = tempfile.mkdtemp(); real = (agent.CLIPS, agent._probe, agent.clip_volume, agent._tv_luma, agent._clip_luma, agent.lan_ip, agent._tv_player)
        agent.CLIPS = d; open(os.path.join(d, "c.mp4"), "wb").write(b"x")
        agent._probe = lambda fp: {"duration": "9"}; agent.clip_volume = lambda fp: (23, -20.0)
        agent._tv_luma = agent._clip_luma = lambda *a: 100; agent.lan_ip = lambda ip: "10.0.0.5"; agent._tv_player = lambda: "org.videolan.vlc"
        tvip = "/data/tv_ip"; made = not os.path.exists(tvip)
        try:
            if made: os.makedirs("/data", exist_ok=True); open(tvip, "w").write("10.0.0.9")
        except OSError: self.skipTest("no /data here")
        ticks = {"n": 0}; real_t = agent.time.time; t0 = real_t()
        agent.time.time = lambda: t0 + 3 * ticks["n"]
        def sleep(s): ticks["n"] += 1; (self.st.update(playing="org.videolan.vlc") if ticks["n"] < 5 else self.st.update(focus="com.launcher/.Home", playing=""))
        agent.time.sleep = sleep
        try:
            agent._tv_take("clips"); agent._play_one("c.mp4", "", last=lambda: last)
            agent._vol_settle()
        finally:
            agent.time.time = real_t
            agent.CLIPS, agent._probe, agent.clip_volume, agent._tv_luma, agent._clip_luma, agent.lan_ip, agent._tv_player = real
            if made: os.remove(tvip)

    def test_the_volume_is_set_after_the_picture(self):
        # Dec 15 «ظبط الصوت بعد ماتعرض الفيديو لان تظبيط الصوت قبلها بياخر العرض عالشاشه»
        self.st.update(on=True, vol="9"); self._play(last=False)
        sets = [i for i, c in enumerate(self.cmds) if c.startswith("vol ")]
        self.assertTrue(sets, self.cmds)
        self.assertLess(self.cmds.index("clipwith org.videolan.vlc http://10.0.0.5:8973/c.mp4".replace("8973", str(agent.FACE_PORT))), sets[0])
        self.assertEqual(self.st["vol"], "23")

    def test_his_volume_comes_back_in_the_last_clips_last_seconds(self):
        # Dec 15 «فاخر ثواني قبل ماترجع للتلفزيون تظبط الصوت بحيث لما التلفزيون يرجع للعرض يبقي الصوت اتظبط خلاص»
        self.st.update(on=True, vol="9"); self._play(last=True)
        self.assertEqual(self.st["vol"], "9"); self.assertEqual(agent.TV_ORIGIN.get("vol_back"), "9")
        n = len([c for c in self.cmds if c == "vol 9"])
        agent._tv_restore("clips")
        self.assertEqual(len([c for c in self.cmds if c == "vol 9"]), n)   # not set again on the way back

    def test_a_chain_keeps_the_first_before(self):
        self.show("clips")            # TV was off; the first picked clip woke it
        self.show("clips")            # the next one in the line: the TV is on now, but it was off before
        agent._tv_restore("clips")
        self.assertFalse(self.st["on"]); self.assertEqual(self.st["vol"], "12")

    def test_he_took_it_over(self):
        self.st.update(on=True, focus="com.youtube/.Main", vol="7")
        self.show("live view"); self.st["focus"] = "com.plex/.Main"   # he opened Plex himself
        agent._tv_restore("live view")
        self.assertTrue(self.st["on"]); self.assertEqual(self.st["focus"], "com.plex/.Main"); self.assertEqual(self.st["vol"], "7")


class LiveOnClaudeTv(unittest.TestCase):
    """He asked Dec 13 for the cameras live on the TV with the least delay, in a split screen: Claude TV opens them
    straight (RTSP); no picture = the NAS's stream in VLC; leaving it puts the TV back as it was."""
    def setUp(self):
        self.st = {"on": False, "focus": "", "vol": "12", "log": []}; self.cmds = []; self.logs = []
        st = self.st
        def tv(*a, t=40):
            self.cmds.append(a); c = a[0]
            if c == "status": return "on" if st["on"] else "off"
            if c == "focus": return st["focus"]
            if c == "playing": return ""
            if c == "vol":
                if len(a) > 1: st["vol"] = a[1]
                return "volume " + st["vol"]
            if c == "on": st["on"] = True; st["focus"] = "com.launcher/.Home"; return "TV is on"
            if c == "off": st["on"] = False; return "off"
            if c == "live":
                st["focus"] = "com.claudecall.tv/.LiveActivity"
                st["log"] = ["12-13 09:10:01.100 I/ClaudeTV( 99): showing 2 camera(s): Cam2 Cam3"] + st.get("pics", [])
                return "Claude TV: live"
            if c == "tvlog": return "\n".join(st["log"])
            if c == "close" and a[1] == agent.TV_APP: st["focus"] = "com.launcher/.Home"; return "stopped"
            return ""
        self.real = (agent.tv, agent.cam_log, agent.time.sleep, agent.problem_ok, agent._live_app_watch)
        agent.tv = tv; agent.cam_log = self.logs.append; agent.time.sleep = lambda s: None; agent.problem_ok = lambda *a, **k: None
        agent._live_app_watch = lambda tok: None   # its own thread would outlive the test: called by hand below
        self.clips = agent.CLIPS; agent.CLIPS = tempfile.mkdtemp()
        agent.TV_ORIGIN.clear(); agent.live["app"] = 0; self.lanip = agent.lan_ip; agent.lan_ip = lambda t: "10.0.0.5"
        self.urls = {"Cam2": "rtsp://admin:x@cam2:554/h264/ch1/sub/av_stream", "Cam3": "rtsp://admin:y@cam3:554/h264/ch1/sub/av_stream"}
    def tearDown(self):
        agent.tv, agent.cam_log, agent.time.sleep, agent.problem_ok, agent._live_app_watch = self.real; agent.CLIPS = self.clips; agent.lan_ip = self.lanip
        agent.TV_ORIGIN.clear(); agent.live["app"] = 0

    def test_both_cameras_straight_then_back_off(self):
        lag0 = dict(agent.RING_LAG); agent.RING_LAG.update(Cam2=35.2, Cam3=26.0); self.addCleanup(lambda: (agent.RING_LAG.clear(), agent.RING_LAG.update(lag0)))
        self.st["pics"] = ["I/ClaudeTV( 99): picture Cam2", "I/ClaudeTV( 99): picture Cam3"]
        r = agent._live_app(self.urls, {"Cam2": "البوابة", "Cam3": "بره"})
        agent._vol_settle()   # the volume is set after the picture (Dec 15), in the background
        self.assertIn("شغال", r); self.assertTrue(agent.live["app"]); self.assertEqual(self.st["vol"], agent.LIVE_VOL)
        sent = [a for a in self.cmds if a[0] == "live"][0][1]
        cams = json.loads(agent.base64.b64decode(sent))
        self.assertEqual([c["n"] for c in cams], ["Cam2", "Cam3"])
        self.assertEqual(cams[0]["hi"], "rtsp://admin:x@cam2:554/h264/ch1/main/av_stream")   # alone = the better stream
        self.assertEqual([c["lag"] for c in cams], [37.0, 27.8])   # the TV clock = the cameras' time (their delay + the TV's own)
        self.assertFalse(any("rtsp://admin" in l for l in self.logs))   # passwords never in the log
        agent.live_stop("the owner")
        self.assertIn(("close", agent.TV_APP), self.cmds)
        self.assertFalse(self.st["on"]); self.assertEqual(self.st["vol"], "12")   # it was off: off again, his volume

    def test_a_link_to_the_nas_itself_goes_through_the_relay(self):
        got = []; real = agent._relay; agent._relay = lambda lan, port: got.append((lan, port)) or port + 1
        try:
            self.assertEqual(agent._tv_url("rtsp://127.0.0.1:8554/cam2", "10.0.0.5"), "rtsp://10.0.0.5:8555/cam2")
            self.assertEqual(agent._tv_url("rtsp://u:p@localhost:8554/cam3", "10.0.0.5"), "rtsp://u:p@10.0.0.5:8555/cam3")
            self.assertEqual(agent._tv_url("rtsp://admin:x@cam2:554/h264/ch1/sub/av_stream", "10.0.0.5"), "rtsp://admin:x@cam2:554/h264/ch1/sub/av_stream")
        finally: agent._relay = real
        self.assertEqual(got, [("10.0.0.5", 8554), ("10.0.0.5", 8554)])

    def test_the_relay_passes_bytes(self):
        import socket as so, threading as th
        up = so.socket(); up.bind(("127.0.0.1", 0)); up.listen(1); port = up.getsockname()[1]
        th.Thread(target=lambda: (lambda c: (c.sendall(b"RTSP/1.0 200 OK " + c.recv(100)), c.close()))(up.accept()[0]), daemon=True).start()
        lp = self.real[4].__globals__["_relay"]("127.0.0.1", port)
        c = so.create_connection(("127.0.0.1", lp), timeout=5); c.sendall(b"OPTIONS"); out = c.recv(100); c.close()
        self.assertEqual(out, b"RTSP/1.0 200 OK OPTIONS")
        agent.RELAYS.pop(port)[0].close()

    def test_no_picture_means_vlc(self):
        self.st["pics"] = ["W/ClaudeTV( 99): no picture Cam2: ERROR_CODE_IO_NETWORK_CONNECTION_FAILED (try 1)"]
        self.assertIsNone(agent._live_app(self.urls, {}))
        self.assertEqual(agent.live["app"], 0); self.assertIn(("close", agent.TV_APP), self.cmds)

    def test_claude_tv_gets_a_second_go_before_vlc(self):
        # Dec 21 «بتستعمل vlc مع ان ال configuration … claude tv app»: a just-woken TV without a picture the first time
        # is asked again; VLC only after two misses (and then the answer says so)
        tries = []
        real = (agent._live_app, agent._tv_app_ready, agent.RTSP_FILE)
        def app(urls, labels):
            tries.append(1); return None if len(tries) == 1 else "البث الحي شغال على التلفزيون: 2 كاميرا"
        f = os.path.join(agent.CLIPS, "rtsp.json"); json.dump(self.urls, open(f, "w"))
        agent._live_app, agent._tv_app_ready, agent.RTSP_FILE = app, (lambda: True), f
        try: r = agent._live_start(True)
        finally: agent._live_app, agent._tv_app_ready, agent.RTSP_FILE = real
        self.assertEqual((len(tries), r), (2, "البث الحي شغال على التلفزيون: 2 كاميرا"))
        self.assertIn("live view: Claude TV once more before VLC", self.logs)
        self.assertNotIn("live view: the NAS's stream in VLC instead", self.logs)

    def test_he_left_it(self):
        self.st.update(on=True, focus="com.netflix/.Main", vol="9")
        self.st["pics"] = ["I/ClaudeTV( 99): picture Cam3"]
        agent._live_app(self.urls, {})
        self.st["focus"] = "com.youtube/.Main"   # he opened YouTube from the remote
        self.real[4](agent.live["app"])
        self.assertEqual(agent.live["app"], 0); self.assertEqual(self.st["focus"], "com.youtube/.Main"); self.assertEqual(self.st["vol"], "9")


class CamerasInMemory(unittest.TestCase):
    """He asked Dec 13: the split screen keeps every camera at the event's time even with recording on motion only:
    the last minutes of each camera are kept in RAM and the tile is cut from there, at the exact time."""
    def setUp(self):
        import shutil, subprocess
        if not shutil.which("ffmpeg"): self.skipTest("no ffmpeg")
        self.d = tempfile.mkdtemp(); self.clips = tempfile.mkdtemp()
        self.real = (agent.RING_DIR, agent.CLIPS, agent.cam_log); self.logs = []
        agent.RING_DIR, agent.CLIPS, agent.cam_log = self.d, self.clips, self.logs.append
        os.makedirs(os.path.join(self.d, "Cam2"))
        self.t = int(time.time()) - 60
        for k in range(4):   # four 10 s pieces, as the ring's ffmpeg names them (their start, epoch)
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", f"testsrc=size=320x180:rate=15:duration=10", "-f", "lavfi", "-i", "sine=duration=10",
                            "-c:v", "libx264", "-g", "15", "-c:a", "aac", "-f", "mpegts", os.path.join(self.d, "Cam2", f"{self.t + 10 * k}.ts")], check=True)
    def tearDown(self): agent.RING_DIR, agent.CLIPS, agent.cam_log = self.real

    def test_cut_from_memory(self):
        r = agent.ring_span("Cam2", self.t + 5, self.t + 27)
        self.assertIsNotNone(r, self.logs)
        name, s, e = r
        self.assertEqual((s, e), (self.t + 5, self.t + 27))
        dur = float(agent._probe(os.path.join(self.clips, name)).get("duration") or 0)
        self.assertAlmostEqual(dur, 22, delta=0.6)

    def test_not_held_goes_to_the_recording(self):
        self.assertIsNone(agent.ring_span("Cam2", self.t - 30, self.t + 10))   # before memory starts
        self.assertIsNone(agent.ring_span("Cam2", self.t + 30, self.t + 90))   # after what it holds
        self.assertIsNone(agent.ring_span("Cam9", self.t + 5, self.t + 20))    # a camera it doesn't keep

    def test_pieces_after_the_end_dont_matter(self):
        # Dec 13 on the NAS: the pieces after the asked end emptied the list, so every tile came from the recording
        r = agent.ring_span("Cam2", self.t + 1, self.t + 8)
        self.assertIsNotNone(r, self.logs)
        self.assertEqual(r[1:], (self.t + 1, self.t + 8))

    def test_event_clip_from_memory(self):
        # recording on motion only starts with the motion: the clip's time before the event comes from memory
        import subprocess
        fp = os.path.join(self.clips, "c1.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc=size=320x180:rate=15:duration=4", "-c:v", "libx264", fp], check=True)
        json.dump({"camera": "Cam2", "start": self.t + 14, "event": self.t + 15, "event_end": self.t + 16}, open(fp[:-4] + ".json", "w"))
        real = (agent.CLIP_PRE, agent.CLIP_POST); agent.CLIP_PRE, agent.CLIP_POST = 5, 5
        try: self.assertTrue(agent.memory_clip("c1.mp4"), self.logs)
        finally: agent.CLIP_PRE, agent.CLIP_POST = real
        m = json.load(open(fp[:-4] + ".json"))
        self.assertEqual((m["start"], m["end"], m["from"]), (self.t + 10, self.t + 21, "memory"))
        self.assertAlmostEqual(float(agent._probe(fp).get("duration") or 0), 11, delta=0.6)
        self.assertFalse(os.path.exists(os.path.join(self.clips, "mem-c1.mp4")))
        self.assertFalse(agent.memory_clip("c1.mp4"))   # already whole: left alone

    def test_the_recording_comes_first(self):
        # Dec 15 «تقريبا مفيش صوت» and the cameras up to 30 s apart: memory is video only and its lag changes; the
        # recording has the sound and the true time, so tiles and the event clip come from it, memory only without it
        import subprocess
        rs = os.path.join(self.d, "range.sh")
        open(rs, "w").write('ffmpeg -v error -y -f lavfi -i testsrc=size=320x180:rate=15:duration=$(($3-$2)) '
                            '-f lavfi -i sine=duration=$(($3-$2)) -c:v libx264 -c:a aac -shortest "$4"\n')
        real = agent.RANGE_SCRIPT; agent.RANGE_SCRIPT = rs
        try:
            r = agent.full_span(None, "Cam2", self.t + 5, self.t + 27)
            self.assertTrue(r and r[0].startswith("rng-") and not r[0].endswith("m.mp4"), (r, self.logs))
            self.assertTrue(agent._has_audio(os.path.join(self.clips, r[0])))
            fp = os.path.join(self.clips, "c2.mp4")
            subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc=size=320x180:rate=15:duration=4", "-c:v", "libx264", fp], check=True)
            json.dump({"camera": "Cam2", "start": self.t + 14, "event": self.t + 15, "event_end": self.t + 16}, open(fp[:-4] + ".json", "w"))
            rp = (agent.CLIP_PRE, agent.CLIP_POST); agent.CLIP_PRE, agent.CLIP_POST = 5, 5
            try: self.assertTrue(agent.memory_clip("c2.mp4"), self.logs)
            finally: agent.CLIP_PRE, agent.CLIP_POST = rp
            self.assertEqual(json.load(open(fp[:-4] + ".json"))["from"], "recording")
            self.assertTrue(agent._has_audio(fp))
            os.remove(rs)   # no recording: memory, as before
            r = agent.full_span(None, "Cam2", self.t + 5, self.t + 27)
            self.assertTrue(r and r[0].endswith("m.mp4"), (r, self.logs))
        finally: agent.RANGE_SCRIPT = real

    def test_memory_first_when_the_cameras_feed_straight(self):
        # Dec 15 20:52 the relay went straight to the cameras (their codes): memory ~0 s behind, with the sound; the
        # recording has none. A delay measured under 5 s = memory first; a delay of the old relay (26 s) = recording
        rs = os.path.join(self.d, "range.sh")
        open(rs, "w").write('ffmpeg -v error -y -f lavfi -i testsrc=size=320x180:rate=15:duration=$(($3-$2)) -c:v libx264 "$4"\n')
        real = (agent.RANGE_SCRIPT, dict(agent.RING_LAG)); agent.RANGE_SCRIPT = rs
        try:
            agent.RING_LAG["Cam2"] = 0
            r = agent.full_span(None, "Cam2", self.t + 5, self.t + 27)
            self.assertTrue(r and r[0].endswith("m.mp4"), (r, self.logs))
            agent.RING_LAG["Cam2"] = 26.0
            r = agent.full_span(None, "Cam2", self.t + 5, self.t + 27)
            self.assertTrue(r and not r[0].endswith("m.mp4"), (r, self.logs))
            agent.RING_LAG.pop("Cam2")   # never measured: the recording, as before
            r = agent.full_span(None, "Cam2", self.t + 5, self.t + 27)
            self.assertTrue(r and not r[0].endswith("m.mp4"), (r, self.logs))
        finally:
            agent.RANGE_SCRIPT = real[0]; agent.RING_LAG.clear(); agent.RING_LAG.update(real[1])

    def test_a_hole_is_not_joined_over(self):
        os.rename(os.path.join(self.d, "Cam2", f"{self.t + 10}.ts"), os.path.join(self.d, "Cam2", "x"))
        os.rename(os.path.join(self.d, "Cam2", f"{self.t + 20}.ts"), os.path.join(self.d, "Cam2", "y"))
        self.assertIsNone(agent.ring_span("Cam2", self.t + 5, self.t + 35))


class ClipsDayNight(Base):
    """«الكليبات» shows a sun or a moon beside each clip from what the camera saw (he asked Dec 13): no colour (IR) or
    a very dark picture = night; worked out once per clip and kept, the list carries it as `night`."""
    def test_rule(self):
        # measured on his clips Dec 13: every night clip had no colour at all, day ones 2-28
        self.assertTrue(agent._is_night(0.0, 0.0, 48))               # IR split screen at 23:18
        self.assertFalse(agent._is_night(2.6, 9.0, 73))              # split screen 15:34
        self.assertFalse(agent._is_night(1.3, 2.0, 143))             # pale indoor clip at 12:52 (was called night)
        self.assertTrue(agent._is_night(0.9, 4.0, 45, [0.0, 4.5]))   # dusk 18:49: the outdoor half in IR
        self.assertFalse(agent._is_night(2.0, 7.0, 76, [0.0, 9.0]))  # morning: one half dark indoors, the rest coloured
        self.assertIsNone(agent._is_night(None, None, 100))
        self.assertIsNone(agent._night_of(True))                     # the first version's true/false is looked at again

    def test_once_per_clip(self):
        real = (agent.CLIPS, agent.NIGHT_FILE, agent._clip_stats, agent._probe, agent.cam_log)
        agent.cam_log = lambda *a: None
        agent.CLIPS = os.path.join(self.d, "clips"); os.makedirs(agent.CLIPS)
        agent.NIGHT_FILE = os.path.join(self.d, "night.json"); agent._night.update(v=None)
        looked = []
        agent._clip_stats = lambda fp: looked.append(os.path.basename(fp)) or ([0.2, 1.0, 80, 0.0, 0.0] if os.path.basename(fp).startswith("n") else [20, 35, 120, 30, 30])
        agent._probe = lambda fp: {"duration": "30"}
        try:
            old = time.time() - 300
            for f in ("n1.mp4", "d1.mp4", "rng-x.mp4"):
                open(os.path.join(agent.CLIPS, f), "w").write("x"); os.utime(os.path.join(agent.CLIPS, f), (old, old))
            self.assertEqual(agent.clip_night_tick(), 2)
            self.assertEqual(agent.clip_night_tick(), 0)           # not again
            self.assertEqual(sorted(looked), ["d1.mp4", "n1.mp4"])
            agent._clipsl["key"] = None
            got = {c["name"]: c["night"] for c in agent._clips_list()}
            self.assertEqual(got, {"n1.mp4": True, "d1.mp4": False})
            os.remove(os.path.join(agent.CLIPS, "n1.mp4")); agent.clip_night_tick()
            self.assertEqual(json.load(open(agent.NIGHT_FILE)), {"d1.mp4": [20, 35, 120, 30, 30]})   # a gone clip is forgotten
            json.dump({"d1.mp4": False}, open(agent.NIGHT_FILE, "w")); agent._night.update(v=None)
            self.assertEqual(agent.clip_night_tick(), 1)           # an old true/false is looked at again
        finally:
            agent.CLIPS, agent.NIGHT_FILE, agent._clip_stats, agent._probe, agent.cam_log = real; agent._night.update(v=None); agent._clipsl["key"] = None


class SplitScreenMadeOnce(Base):
    """Dec 14 07:17 the TV round and the no-TV round each made a split screen for the same event: the second reuses it."""
    def test_reuse(self):
        real = agent.CLIPS; agent.CLIPS = self.d
        try:
            open(os.path.join(self.d, "mix-aaaa.mp4"), "wb").write(b"x" * 2000)
            json.dump({"start": 1000, "end": 1073, "cameras": ["Cam2", "Cam3"]}, open(os.path.join(self.d, "mix-aaaa.json"), "w"))
            self.assertEqual(agent._existing_mix(1000, 1073, {"Cam2"}), "mix-aaaa.mp4")
            self.assertIsNone(agent._existing_mix(1000, 1100, {"Cam2"}))            # a longer event: not covered
            self.assertIsNone(agent._existing_mix(1000, 1073, {"Cam4"}))            # another camera saw it
        finally: agent.CLIPS = real


class OneEventOneSplitScreen(Base):
    """Two split screens of the same event (Dec 13 13:56: the no-TV round and his tap each made one) show once."""
    def test_newest_only(self):
        real = (agent.CLIPS, agent._probe); agent._clipsl["key"] = None
        agent.CLIPS = os.path.join(self.d, "clips"); os.makedirs(agent.CLIPS); agent._probe = lambda fp: {"duration": "72"}
        try:
            for i, (f, st) in enumerate((("mix-a.mp4", 1000), ("mix-b.mp4", 1001), ("mix-c.mp4", 2000))):
                fp = os.path.join(agent.CLIPS, f); open(fp, "w").write("x"); os.utime(fp, (5000 + i, 5000 + i))
                json.dump({"start": st, "end": st + 72, "cameras": ["Cam2", "Cam3"]}, open(fp[:-4] + ".json", "w"))
            self.assertEqual([c["name"] for c in agent._clips_list()], ["mix-c.mp4", "mix-b.mp4"])
        finally:
            agent.CLIPS, agent._probe = real; agent._clipsl["key"] = None

    def test_short_one_inside_the_whole(self):
        """Dec 13 17:01: a 3 s split screen (a broken tile) beside the whole 60 s one: the whole one only."""
        real = (agent.CLIPS, agent._probe); agent._clipsl["key"] = None
        agent.CLIPS = os.path.join(self.d, "clips"); os.makedirs(agent.CLIPS); agent._probe = lambda fp: {"duration": "60"}
        try:
            for i, (f, st, en) in enumerate((("mix-long.mp4", 1000, 1060), ("mix-short.mp4", 1013, 1016))):
                fp = os.path.join(agent.CLIPS, f); open(fp, "w").write("x"); os.utime(fp, (5000 + i, 5000 + i))
                json.dump({"start": st, "end": en, "cameras": ["Cam2", "Cam3"]}, open(fp[:-4] + ".json", "w"))
            self.assertEqual([c["name"] for c in agent._clips_list()], ["mix-long.mp4"])
        finally:
            agent.CLIPS, agent._probe = real; agent._clipsl["key"] = None


class RecordingsOnVolume1(Base):
    """He moved the recordings to Volume 1 (Dec 13): the camera app named it /volume1/Surveillance1, so the scripts
    and checks look in /volume[12]/Surveillance* (from the first form and from the one made earlier that day)."""
    def test_paths(self):
        real = (agent.FACE_SCRIPT, agent.RANGE_SCRIPT, agent.CAM_FILE, agent.SURV_GLOB_DONE, agent.cam_log)
        agent.FACE_SCRIPT, agent.RANGE_SCRIPT, agent.CAM_FILE, agent.SURV_GLOB_DONE = (os.path.join(self.d, x) for x in ("f.sh", "r.sh", "c.json", "done"))
        agent.cam_log = lambda *a: None
        try:
            open(agent.FACE_SCRIPT, "w").write('find /volume2/Surveillance/dev_*/cam_*/$d\nfind /volume[12]/Surveillance/dev_*/cam_*/$d\n')
            open(agent.RANGE_SCRIPT, "w").write('m = re.search(r"(/volume(?:\\d+|\\[12\\])/Surveillance/dev_\\w+/cam_\\w+)/", c)\n')
            json.dump({"cameras": [{"name": "Cam2", "check": "ssh nas 'f=/volume2/Surveillance/dev_1/cam_a/snapshot; [ -f $f ]'"},
                                   {"name": "Cam3", "check": "ssh nas 'f=$(ls -t /volume[12]/Surveillance/dev_2/cam_b/snapshot 2>/dev/null | head -1); [ -f $f ]'"}]},
                      open(agent.CAM_FILE, "w"))
            agent.surv_glob_once()
            f = open(agent.FACE_SCRIPT).read()
            self.assertEqual(f.count("/volume[12]/Surveillance*/dev_*"), 2)
            rx = re.search(r're\.search\(r"(.*)", c\)', open(agent.RANGE_SCRIPT).read()).group(1)
            for c in json.load(open(agent.CAM_FILE))["cameras"]:
                self.assertIn("ls -t /volume[12]/Surveillance*/dev_", c["check"])
                self.assertTrue(re.search(rx, c["check"]), (rx, c["check"]))
            self.assertTrue(os.path.exists(agent.FACE_SCRIPT + ".bak-surv"))
        finally: agent.FACE_SCRIPT, agent.RANGE_SCRIPT, agent.CAM_FILE, agent.SURV_GLOB_DONE, agent.cam_log = real


class NoOffHours(Base):
    """He cancelled the containers' 19-22 hours (Dec 26): the time of day never stops, starts or marks one off."""
    NAMES = ("tdarr", "themerr", "posterizarr", "kopia", "kometa", "imagemaid", "plex-auto-languages")

    def minute(self, now, sh):
        """One minute of the loop that held the hours, at the clock time `now`."""
        class Done(Exception): pass
        clock = mock.Mock(wraps=time); clock.time.return_value = now; clock.sleep.side_effect = Done
        clock.localtime.side_effect = lambda t=None: time.localtime(now if t is None else t)
        scans = []
        tick = getattr(agent, "quiet_tick", None)   # the old code bound the real ssh as its default
        with mock.patch.object(agent, "time", clock), mock.patch.object(agent, "_quiet_sh", sh), \
                mock.patch.object(agent, "cam_log", lambda *a: None), mock.patch.object(agent, "tdarr_scan_once", lambda *a: scans.append(1)), \
                mock.patch.object(agent, "quiet_tick", lambda: tick(now, sh) if tick else None, create=True):
            with self.assertRaises(Done): agent.tdarr_loop()
        self.assertEqual(scans, [1])   # Tdarr's once-a-day scan is still asked

    def test_no_hour_touches_a_container(self):
        day = time.mktime((2026, 12, 27, 0, 0, 0, 0, 0, -1)); f = os.path.join(self.d, "quiet.json")
        olds = (None, {}, {"set": list(self.NAMES), "started": "2026-12-26", "stopped": "2026-12-26", "confirmed": "2026-12-26", "od": {"kopia": day - 86400}},
                {"set": ["tdarr"], "stopped": "2026-12-25", "retries": 3})
        for old in olds:
            with self.subTest(old=old), mock.patch.object(agent, "QUIET_FILE", f, create=True):
                if os.path.exists(f): os.remove(f)
                if old is not None: json.dump(old, open(f, "w"))
                up, off, cmds = set(self.NAMES) - {"kometa"}, {"kometa"}, []   # he turned kometa off himself
                def sh(cmd):
                    cmds.append(cmd)
                    if cmd.startswith("docker ps"): return "\n".join(sorted(up | {"claude-home"}))
                    return "\n".join(sorted(off)) + "\n." if cmd.startswith("cat ") else ""
                for h in (0.5, 3, 7, 13, 16.9, 18.9, 19.02, 21.9, 22.01, 22.1, 23.5, 25.5): self.minute(day + h * 3600, sh)
                self.assertEqual([c for c in cmds if re.search(r"docker (stop|start|restart)|>>|sed -i", c)], [])


class ServicesWatch(Base):
    """A service that is really broken shows at any hour (no «off outside 19-22 on purpose»); one he turned off from the portal is left alone."""
    def rounds(self, level, off, n=2, sid="plexautolanguages", container="plex-auto-languages"):
        class Done(Exception): pass
        cmds, probs, left = [], [], [n]
        def sh(cmd):
            cmds.append(cmd)
            return off if cmd.startswith("cat ") else "restarted"
        def page(url, timeout=0):
            d = {"services": [{"id": sid, "name": sid, "container": container}]} if url.endswith("/config") else {"results": {sid: {"level": level, "text": "x"}}}
            return mock.Mock(read=lambda: json.dumps(d).encode())
        def sleep(s):
            left[0] -= 1
            if not left[0]: raise Done
        clock = mock.Mock(wraps=time); clock.sleep.side_effect = sleep
        manual = lambda f=agent._quiet_manual_off: f(sh)
        with mock.patch.object(agent, "time", clock), mock.patch.object(agent.urllib.request, "urlopen", page), mock.patch.object(agent, "_quiet_sh", sh), \
                mock.patch.object(agent, "_quiet_manual_off", manual), mock.patch.object(agent, "problem", lambda k, *a: probs.append(k)), \
                mock.patch.object(agent, "problem_ok", lambda *a, **k: None), mock.patch.object(agent, "_prob_load", lambda: {}), \
                mock.patch.object(agent, "cam_log", lambda *a: None), mock.patch.object(agent, "diag", lambda *a, **k: None), \
                mock.patch.object(agent, "_mutes", lambda: {}), mock.patch.object(agent.ntfy, "publish", lambda *a, **k: probs.append("call")), \
                mock.patch.dict(agent._svc_restart, clear=True), mock.patch.dict(agent._svc_fixed, clear=True):
            with self.assertRaises(Done): agent.watch_services()
        return [c for c in cmds if c.startswith("docker")], probs

    def test_a_broken_one_shows(self):
        for level in ("warn", "down"):
            cmds, probs = self.rounds(level, "kometa\n.")
            self.assertEqual(len(cmds), 1); self.assertIn("docker restart -t 30 plex-auto-languages", cmds[0])
            self.assertEqual(probs, ["svc:plexautolanguages"])

    def test_his_off_stays_off(self):
        for level in ("warn", "down"): self.assertEqual(self.rounds(level, "plex-auto-languages\n.", 6), ([], []))

    def test_no_answer_shows_but_never_restarts(self):
        cmds, probs = self.rounds("down", "", 6)
        self.assertEqual(cmds, []); self.assertIn("svc:plexautolanguages", probs); self.assertIn("call", probs)


class TdarrOnceADay(Base):
    """He asked Dec 13: Tdarr / Plex work once a day 19-22; Tdarr's 30 s folder polling is off, so the agent asks it
    for new files once at 19:00."""
    def test_once_at_seven(self):
        agent.TDARR_FILE = os.path.join(self.d, "tdarr")
        calls = []; real = agent._tdarr
        agent._tdarr = lambda path, data: (calls.append((path, data)), '[{"_id": "L1", "folder": "/media"}]' if path == "cruddb" else "OK")[1]
        try:
            day = time.mktime((2026, 12, 13, 0, 0, 0, 0, 0, -1))
            self.assertFalse(agent.tdarr_scan_once(day + 18 * 3600 + 59 * 60))   # 18:59
            self.assertTrue(agent.tdarr_scan_once(day + 19 * 3600 + 60))        # 19:01
            self.assertEqual(calls[-1], ("scan-files", {"scanConfig": {"dbID": "L1", "arrayOrPath": "/media", "mode": "scanFindNew"}}))
            self.assertFalse(agent.tdarr_scan_once(day + 20 * 3600))            # once a day
            self.assertFalse(agent.tdarr_scan_once(day + 86400 + 23 * 3600))    # after 22:00 it waits for the next 19:00
            self.assertTrue(agent.tdarr_scan_once(day + 2 * 86400 + 19 * 3600 + 120))
        finally: agent._tdarr = real


class NightIsHisSleep(Base):
    """«وانت نايم» counts his airplane-mode sleep hours (he asked Dec 13), else 23:00 -> 08:00."""
    def test_window(self):
        agent.SLEEP_FILE = os.path.join(self.d, "sleep")
        n = agent._night_summary(); lt = time.localtime(n["to"])
        self.assertEqual((lt.tm_hour, lt.tm_min, n["to"] - n["from"]), (8, 0, 9 * 3600))
        json.dump({"from": "01:30", "to": "07:15"}, open(agent.SLEEP_FILE, "w"))
        n = agent._night_summary(); lt = time.localtime(n["to"])
        self.assertEqual((lt.tm_hour, lt.tm_min, n["to"] - n["from"]), (7, 15, (5 * 60 + 45) * 60))
        self.assertLessEqual(n["to"], time.time()); self.assertGreater(n["to"], time.time() - 86400)   # the last night that ended


class FullCheckBar(unittest.TestCase):
    """The gold «فحص شامل» bar (he asked Dec 13): facts fill to 50 %, Claude's part to 97 %, then done with ok."""
    def setUp(self):
        self.saved = dict(agent._check)

    def tearDown(self):
        agent._check.clear(); agent._check.update(self.saved)

    def test_progress(self):
        c = agent._check
        c.update(busy=False, done_at=0, ok=None)
        self.assertEqual(agent.check_view()["busy"], False)
        c.update(busy=True, step=0, label=agent.CHECK_STEPS[0], t0=time.time(), claude_t0=0.0)
        self.assertEqual(agent.check_view()["pct"], 0)
        agent._check_step(4)
        v = agent.check_view(); self.assertTrue(0 < v["pct"] < 50); self.assertIn(agent.CHECK_STEPS[4], v["label"])
        c.update(step=len(agent.CHECK_STEPS), claude_t0=time.time() - 150, last_claude=300)
        v = agent.check_view(); self.assertTrue(70 <= v["pct"] <= 75, v)
        c.update(claude_t0=time.time() - 9999)
        self.assertEqual(agent.check_view()["pct"], 97)
        c.update(busy=False, done_at=time.time(), ok=True)
        v = agent.check_view(); self.assertEqual((v["busy"], v["ok"]), (False, True))


class OneTilePerCamera(unittest.TestCase):
    """Dec 13 he saw Cam2 twice on one split screen: the event had two Cam2 clips. A camera is one tile."""
    def test_two_clips_one_camera(self):
        g = [("face_a.mp4", 100, 130, "Cam2"), ("face_b.mp4", 110, 160, "Cam3"), ("face_c.mp4", 120, 170, "Cam2"),
             (None, 100, 170, "Cam4")]
        out, own = agent._one_per_camera(g)
        self.assertEqual([x[3] for x in out], ["Cam2", "Cam3", "Cam4"])
        self.assertEqual(out[0], ("face_c.mp4", 100, 170, "Cam2"))   # the longest clip, cut for both clips' time
        self.assertEqual(own[0], ("face_c.mp4", 120, 170, "Cam2"))   # no recording: that clip alone
        self.assertEqual(out[2], (None, 100, 170, "Cam4"))


class UpdateAfterBusy(unittest.TestCase):
    """Jobs back to back for 20 min must not hold an update forever (Dec 13: 2 h on the old version)."""
    def test_force_goes_past_jobs(self):
        saved = (agent.JOBS[0], agent._latest_sha)
        try:
            agent.JOBS[0] = 1; agent._latest_sha = lambda: None
            self.assertIn("شغل شغال", agent.nas_update(auto=True))
            self.assertIn("آخر نسخة", agent.nas_update(auto=True, force=True))   # it went on to ask GitHub
        finally: agent.JOBS[0], agent._latest_sha = saved


class UpdateAfterBusy(unittest.TestCase):
    """Jobs back to back for 20 min must not hold an update forever (Dec 13: 2 h on the old version)."""
    def test_force_goes_past_jobs(self):
        saved = (agent.JOBS[0], agent._latest_sha)
        try:
            agent.JOBS[0] = 1; agent._latest_sha = lambda: None
            self.assertIn("شغل شغال", agent.nas_update(auto=True))
            self.assertIn("آخر نسخة", agent.nas_update(auto=True, force=True))   # it went on to ask GitHub
        finally: agent.JOBS[0], agent._latest_sha = saved


class BrainMoveCompare(unittest.TestCase):
    """TarekAIBrain's move (Dec 13): each folder's files / bytes on the NAS against the Dynabook."""
    def test_no_password_in_a_probe(self):   # Dec 13 a process line carried a server password into the brain check
        out = agent._mask("1 /bin/kopia server start --server-password=Zx9 --address=0.0.0.0:1 rtsp://a:b@h/x")
        self.assertNotIn("Zx9", out); self.assertNotIn("a:b@", out); self.assertIn("--address=0.0.0.0:1", out)
    def test_compare(self):
        nas = "== NAS ~/TarekAIBrain (name, files, bytes)\napp\t10\t5000\nstore/pst2\t3\t39000000000\nvault-live\t5\t143000000\n== NAS units\nx\t1\t2\n"
        dy = "== Dynabook D:/TarekAIBrain (name, files, bytes)\napp\t10\t5000\nstore/pst2\t2\t20000000000\nnew\t1\t9\n== Dynabook tasks\n"
        out = agent._brain_compare(nas, dy)
        self.assertIn("OK               app", out); self.assertIn("DIFFERENT        store/pst2", out)
        self.assertIn("MISSING          vault-live", out); self.assertIn("ONLY ON DYNABOOK new", out)
        self.assertNotIn("x:", out)   # rows under other headings are not folders



class CameraSwitch(Base):
    """Dec 22 (he asked by voice: an option to turn a camera on or off): off = the NAS doesn't use it; on = all back."""
    def setUp(self):
        super().setUp()
        keep = {k: getattr(agent, k) for k in ("CAM_FILE", "CLIPS", "RTSP_FILE", "devices_state", "cam_log")}
        self.addCleanup(lambda: [setattr(agent, k, v) for k, v in keep.items()])
        agent.CAM_FILE, agent.RTSP_FILE = os.path.join(self.d, "cameras.json"), os.path.join(self.d, "rtsp.json")
        agent.CLIPS = self.d; agent.cam_log = lambda *a: None; agent.devices_state = lambda: {}
        json.dump({"cameras": [{"name": "Cam1", "label": "Gate", "ip": "x"}, {"name": "Cam2", "ip": "y"}]}, open(agent.CAM_FILE, "w"))
        json.dump({"Cam1": "rtsp://a", "Cam2": "rtsp://b"}, open(agent.RTSP_FILE, "w"))
    def send(self, **cam): agent.devices({"id": "h-1", "command": json.dumps({"op": "set", "cams": [cam]})}, out=self.said.append)
    def cam1(self): return json.load(open(agent.CAM_FILE))["cameras"][0]
    def clip(self, name, cam):
        for f, body in ((name + ".mp4", "x"), (name + ".json", json.dumps({"start": 100, "camera": cam}))):
            open(os.path.join(self.d, f), "w").write(body)
        return name + ".mp4"
    def test_off_and_on(self):
        self.said = []
        self.send(name="Cam1", off=True)
        self.assertEqual((self.cam1().get("off"), self.cam1().get("label")), (True, "Gate"))   # the name stays
        self.send(name="Cam1", label="Door")
        self.assertEqual((self.cam1().get("off"), self.cam1().get("label")), (True, "Door"))   # a name doesn't turn it on
        self.assertEqual([c["name"] for c in agent._portal_cams()], ["Cam2"])
        self.assertEqual(agent._active_cams(), ["Cam2"])
        self.assertEqual([c["n"] for c in agent._farida_cams("192.168.1.9")], ["Cam2"])
        self.assertIsNone(agent._cam_jpeg("Cam1"))
        a, b = self.clip("one", "Cam1"), self.clip("two", "Cam2")
        self.assertEqual(agent._drop_off_clips([a, b]), [b])
        self.assertFalse(os.path.exists(os.path.join(self.d, a)))
        self.send(name="Cam2", off=True)
        self.assertEqual(agent._farida_cams("192.168.1.9"), [])   # all off: none, not all of them
        with mock.patch.object(agent, "live_stop"), mock.patch.object(agent, "_live_app") as app:
            self.assertIn("مقفولة", agent._live_start(True)); app.assert_not_called()
        self.send(name="Cam1", off=False)
        self.assertNotIn("off", self.cam1())
        self.assertEqual(agent._active_cams(), ["Cam1"])


class CamSettings(Base):
    """«الكاميرات» → التحكم (he asked Dec 16): each choice is checked and kept; a wrong one changes nothing."""
    def setUp(self):
        super().setUp(); self.f = os.path.join(self.d, "cs.json"); self.old = agent.CAM_SET; agent.CAM_SET = self.f
    def tearDown(self): agent.CAM_SET = self.old
    def test_kept_and_checked(self):
        self.assertEqual(agent.cam_set(), agent.CAM_SET_DEFAULT)
        agent.cam_set("clip_vol", 20); agent.cam_set("live_player", "vlc"); agent.cam_set("event_live", False)
        c = agent.cam_set()
        self.assertEqual((c["clip_vol"], c["live_player"], c["event_live"]), (20, "vlc", False))
        agent.cam_set("clip_vol", "abc"); agent.cam_set("clip_vol", 500); agent.cam_set("live_player", "kodi"); agent.cam_set("live_vol", 0)
        c = agent.cam_set()
        self.assertEqual((c["clip_vol"], c["live_player"], c["live_vol"]), (60, "claude", 26))
        agent.cam_set("nope", 1); self.assertNotIn("nope", agent.cam_set())
    def test_fixed_clip_volume(self):
        agent.cam_set("clip_vol", 22)
        self.assertEqual(agent.clip_volume("/nothing.mp4"), (22, None))


class BlackTileTakesRecording(Base):
    """Dec 16 16:00: a memory tile black for 16 s mid-event; the recording holds the span: the recording is used."""
    def test_black_memory_tile(self):
        old = (agent._memory_first, agent.ring_span, agent.rec_span, agent._black_secs, agent.cam_log)
        logs = []
        try:
            agent._memory_first = lambda c: True
            agent.ring_span = lambda c, a, b, out=None: ("rng-m.mp4", a, b)
            agent.rec_span = lambda c, a, b, out=None, limit=150: ("rng-r.mp4", a, b)
            agent._black_secs = lambda fp: 16 if fp.endswith("rng-m.mp4") else 0
            agent.cam_log = logs.append
            self.assertEqual(agent.full_span("x", "Cam3", 100, 175)[0], "rng-r.mp4")
            agent._black_secs = lambda fp: 0
            self.assertEqual(agent.full_span("x", "Cam3", 100, 175)[0], "rng-m.mp4")
        finally:
            agent._memory_first, agent.ring_span, agent.rec_span, agent._black_secs, agent.cam_log = old

class CallLogOnPrem(Base):
    """Dec 16 (he wants the house not to need anyone's service): a call's log comes straight to the NAS, signed; the
    same log coming by ntfy too is kept once; a wrong signature is refused."""
    def setUp(self):
        super().setUp(); self.old = (agent.CALLS_DIR, agent.handle); agent.CALLS_DIR = self.d; agent._LOG_SEEN[:] = []
        self.handled = []; agent.handle = lambda t, *a, **k: self.handled.append(t)
    def tearDown(self): agent.CALLS_DIR, agent.handle = self.old
    def rows(self):
        f = os.path.join(self.d, time.strftime("%Y-%m") + ".jsonl")
        return [json.loads(l) for l in open(f, encoding="utf-8")] if os.path.exists(f) else []
    def test_lan_then_ntfy_kept_once(self):
        body = json.dumps({"id": "q1", "ts": 1765900000000, "kind": "dial", "seconds": 4, "noSound": ["x"],
                           "lines": [{"who": "owner", "text": "شغل سورة الكهف على ياسمينا لو سمحت"}]}, ensure_ascii=False)
        ts = int(time.time() * 1000)
        self.assertEqual(agent.lan_post("log", {"id": "g1", "ts": ts, "log": body, "sig": "bad"})[0], 403)
        code, _ = agent.lan_post("log", {"id": "g1", "ts": ts, "log": body, "sig": agent.signing.sign("g1", ts, body)})
        self.assertEqual(code, 200)
        for _ in range(50):
            if self.rows(): break
            time.sleep(0.02)
        self.assertFalse(agent._take_call_log(json.loads(body)))   # the same call again by ntfy: not kept twice
        time.sleep(0.05)
        self.assertEqual(len(self.rows()), 1); self.assertEqual(self.rows()[0]["_lan"], "g1")
        self.assertTrue(any(p[0] == "diag" and p[1].get("probe") == "call-issue" for p in self.pub))
        self.assertEqual(len(self.handled), 1)   # his request that broke is done for him, once
        agent._LOG_SEEN[:] = []; agent._log_seen_load()   # after a restart it still knows it
        self.assertFalse(agent._take_call_log(json.loads(body)))


class HostMenuOnPrem(Base):
    """Dec 16: the router / PC menu is done by the NAS itself (no Claude): status, wake, router restart."""
    def setUp(self):
        super().setUp(); self.old = (agent.HOSTS_FILE, agent._ping, agent._wol, agent._sh, agent.subprocess.run, agent.time.sleep)
        agent.HOSTS_FILE = os.path.join(self.d, "hosts.json")
        json.dump({"router": {"name": "الراوتر", "ip": "10.0.0.1"}, "mac": {"name": "الماك", "ip": "10.0.0.20", "hw": "aa:bb:cc:dd:ee:ff"}},
                  open(agent.HOSTS_FILE, "w"))
        self.ran = []; agent.subprocess.run = lambda a, **k: self.ran.append(a) or subprocess.CompletedProcess(a, 0, "", "")
        agent.time.sleep = lambda s: None
    def tearDown(self): agent.HOSTS_FILE, agent._ping, agent._wol, agent._sh, agent.subprocess.run, agent.time.sleep = self.old
    def test_pc(self):
        up = [False, False, True]; agent._ping = lambda ip, n=1: up.pop(0) if up else True
        woke = []; agent._wol = lambda hw, ip="": woke.append(hw) or True
        self.assertIn("صحي", agent.host_do("mac", "wake")); self.assertEqual(woke, ["aa:bb:cc:dd:ee:ff"])
        agent._ping = lambda ip, n=1: False
        self.assertIn("مش على الشبكة", agent.host_do("mac", "status"))
        self.assertIsNone(agent.host_do("mac", "shutdown"))   # not here: stays a written request
    def test_router(self):
        agent._sh = lambda a, t=60: "93784.2\n0.31 0.40 0.38\n250000 125000\n2\n17"
        st = agent.host_do("router", "status")
        self.assertIn("يوم", st); self.assertIn("VPN شغال", st); self.assertIn("17 جهاز", st); self.assertIn("50٪", st)
        self.assertIn("ريستارت", agent.host_do("router", "reboot"))
        for _ in range(50):
            if self.ran: break
            time.sleep(0.01)
        self.assertTrue(any("reboot" in " ".join(a) for a in self.ran))
        self.assertTrue(any(e.get("k") == "router" for e in self.events()))


class AppLanguage(Base):
    """Dec 16: the app in English; the NAS keeps the language, Claude writes to him in it, and the app's copy on the
    NAS takes the new files (i18n.js, en.js) from the manifest."""
    def setUp(self):
        super().setUp(); self.old = (agent.LANG_FILE, agent.WEBAPP, agent.subprocess.run); agent.LANG_FILE = os.path.join(self.d, "lang.json"); agent._lang.clear()
    def tearDown(self): agent.LANG_FILE, agent.WEBAPP, agent.subprocess.run = self.old; agent._lang.clear()
    def test_lang_kept_and_prompt(self):
        self.assertEqual(agent.owner_lang(), "ar")
        agent.owner_lang("en"); agent._lang.clear(); self.assertEqual(agent.owner_lang(), "en")
        seen = []
        agent.subprocess.run = lambda a, **k: seen.append(a) or subprocess.CompletedProcess(a, 0, '{"result": "ok", "session_id": "s"}', "")
        agent._run_claude("x")
        self.assertIn("LANGUAGE", seen[0][2])
        agent.owner_lang("ar"); seen.clear(); agent._run_claude("x"); self.assertNotIn("LANGUAGE (overrides", seen[0][2])
    def test_copy_serves_new_files(self):
        agent.WEBAPP = self.d; os.makedirs(os.path.join(self.d, "app"))
        json.dump({"version": 1, "files": ["app/app.js", "app/newthing.js"]}, open(os.path.join(self.d, "manifest.json"), "w"))
        open(os.path.join(self.d, "app/newthing.js"), "w").write("x"); open(os.path.join(self.d, "app/en.js"), "w").write("y")
        self.assertIn("app/en.js", agent._webapp_files()); self.assertIn("app/newthing.js", agent._webapp_files())


class CamDoNotDisturb(Base):
    """Dec 17: «dont distrbe mode» for the live view, by hours or by hand, the sound only or the sound and the picture."""
    def setUp(self):
        super().setUp(); self.old = (agent.CAM_DND, dict(agent.EVLIVE)); agent.CAM_DND = os.path.join(self.d, "dnd.json"); agent._dnd_c.clear()
    def tearDown(self):
        agent.CAM_DND = self.old[0]; agent.EVLIVE.clear(); agent.EVLIVE.update(self.old[1]); agent._dnd_c.clear()
    def at(self, h, m=0): return time.mktime((2026, 12, 17, h, m, 0, 0, 0, -1))
    def test_hours_cross_midnight(self):
        c = agent.cam_dnd({"sched": True, "from": "23:30", "to": "7:00", "what": "all"})
        self.assertEqual(c["to"], "07:00")
        self.assertEqual(agent.dnd_now(t=self.at(23, 45)), "all"); self.assertEqual(agent.dnd_now(t=self.at(3)), "all")
        self.assertIsNone(agent.dnd_now(t=self.at(7, 1))); self.assertIsNone(agent.dnd_now(t=self.at(23, 29)))
        agent._dnd_c.clear(); self.assertTrue(agent.cam_dnd()["sched"])   # kept on the NAS
    def test_by_hand_and_bad_values(self):
        agent.cam_dnd({"manual": True, "what": "loud", "from": "25:00"})
        c = agent.cam_dnd(); self.assertEqual((c["what"], c["from"], c["now"]), ("sound", "23:00", "sound"))
    def test_live_muted_only_for_events(self):
        agent.cam_dnd({"manual": True, "what": "sound"})
        agent.EVLIVE["on"] = 0; self.assertNotEqual(agent._live_vol(), "0")   # he opened it from the app
        agent.EVLIVE["on"] = time.time(); self.assertEqual(agent._live_vol(), "0")
    def test_all_keeps_the_tv_off(self):
        agent.cam_dnd({"manual": True, "what": "all"}); agent.EVLIVE["on"] = 0
        started = []; old = agent.live_start; agent.live_start = lambda *a, **k: started.append(1)
        try:
            with mock.patch("os.path.exists", return_value=True): agent.event_live(["Cam2"])
        finally: agent.live_start = old
        self.assertEqual(started, []); self.assertFalse(agent.EVLIVE["on"])



class ClipCopyRetries(Base):
    """Dec 17: «h264 copy failed … Error reinitializing filters» on clips whose sound changes format midway: the copy is
    tried again with the sound plainly re-encoded, then with no sound; a failure that isn't the sound stops at once."""
    def setUp(self):
        super().setUp(); self.old = (agent.CLIPS, agent.cam_log); agent.CLIPS = self.d; self.logs = []
        agent.cam_log = self.logs.append
    def tearDown(self):
        agent.CLIPS, agent.cam_log = self.old
    def run_with(self, results):
        calls = []
        def fake(cmd, **k):
            calls.append(cmd); rc, err = results[len(calls) - 1]
            if rc == 0: open(cmd[-1], "wb").write(b"x" * 20000)
            return subprocess.CompletedProcess(cmd, rc, "", err)
        with mock.patch.object(agent.subprocess, "run", fake): out = agent._h264("a.mp4")
        return out, calls
    def test_sound_trouble_tries_again(self):
        bad = (1, "Parsed_aresample_2 and Parsed_alimiter_3. Error reinitializing filters!")
        out, calls = self.run_with([bad, bad, (0, "")])
        self.assertTrue(out and out.startswith("fix-")); self.assertEqual(len(calls), 3)
        self.assertIn("-an", calls[2]); self.assertNotIn("-c:a", calls[2]); self.assertNotIn("-af", calls[1])
        self.assertTrue(any("try 3" in l for l in self.logs))
    def test_other_failure_stops(self):
        out, calls = self.run_with([(1, "a.mp4: No such file or directory")])
        self.assertIsNone(out); self.assertEqual(len(calls), 1)
        self.assertTrue(any("h264 copy failed" in l for l in self.logs))


class DeviceNames(Base):
    """Dec 17: «لما ادوس دوسه طويله علي اسم اي جهاز اقدر اعمله rename … الاسم ده يسمع برضو عالراوتر … بنفس ال history»."""
    MAC = "aa:bb:cc:dd:ee:01"
    def setUp(self):
        super().setUp(); self.old = (agent.DEV_NAMES, agent.USAGE, agent.NETDEV, agent.house_event)
        agent.DEV_NAMES = os.path.join(self.d, "dn.json"); agent.USAGE = os.path.join(self.d, "usage.json"); agent.NETDEV = os.path.join(self.d, "nd.json")
        json.dump({"names": {self.MAC: "Old-Tab"}, "days": {"2026-12-16": {self.MAC: [5e8, 1e8]}}}, open(agent.USAGE, "w"))
        self.ev = []; agent.house_event = lambda k, t: self.ev.append((k, t)); self.cmds = []
    def tearDown(self):
        agent.DEV_NAMES, agent.USAGE, agent.NETDEV, agent.house_event = self.old
    def fake(self, out):
        def run(cmd, **k):
            self.cmds.append(cmd[-1]); return subprocess.CompletedProcess(cmd, 0, out, "")
        return mock.patch.object(agent.subprocess, "run", run)
    def test_rename_keeps_history_and_goes_to_router(self):
        with self.fake("Layan-Tablet>" + self.MAC.upper() + ">0>0>>\n"):
            r = agent.rename_device(self.MAC.upper(), "  Layan-Tablet ")
        self.assertIn("Layan-Tablet", r); self.assertNotIn("لسه", r)
        self.assertEqual(agent.dev_names(), {self.MAC: "Layan-Tablet"})
        self.assertEqual(agent._usage_names_cached()[self.MAC], "Layan-Tablet")   # every view's names
        self.assertIn("custom_clientlist", self.cmds[0]); self.assertIn("n='Layan-Tablet'", self.cmds[0])
        self.assertEqual(agent._dn_load()["_router"][self.MAC], "Layan-Tablet")
        self.assertIn("2026-12-16", json.load(open(agent.USAGE))["days"])   # the usage stays the device's (by MAC)
        self.assertTrue(any("Old-Tab" in t and "Layan-Tablet" in t for _, t in self.ev))
    def test_bad_names_refused(self):
        with self.fake(""):
            self.assertIn("رموز", agent.rename_device(self.MAC, "a'b"))
            self.assertIn("٣٢", agent.rename_device(self.MAC, "x" * 33))
            self.assertIn("مش عارف", agent.rename_device("zz", "ok"))
        self.assertEqual(self.cmds, []); self.assertEqual(agent.dev_names(), {})
    def test_router_rename_comes_back(self):
        agent._router_names_check({self.MAC: "Old-Tab"})   # first look: only remembered
        self.assertEqual(agent.dev_names(), {})
        with self.fake(""): agent._router_names_check({self.MAC: "Kids-Tab"})   # he renamed it on the router's page
        self.assertEqual(agent.dev_names(), {self.MAC: "Kids-Tab"}); self.assertEqual(self.cmds, [])   # not written back
        self.assertEqual(agent._dn_load()[self.MAC]["by"], "router")
    def test_router_that_missed_a_name_gets_it_again(self):
        agent._router_names_check({})
        with mock.patch.object(agent.subprocess, "run", side_effect=OSError("no ssh")): agent.rename_device(self.MAC, "Desk-PC")
        self.assertNotIn(self.MAC, agent._dn_load()["_router"])
        with self.fake("ok"): agent._router_names_check({self.MAC: "Old-Tab"})
        self.assertTrue(self.cmds and "Desk-PC" in self.cmds[0]); self.assertEqual(agent.dev_names(), {self.MAC: "Desk-PC"})
    def test_router_shell_edits_only_that_device(self):
        """The script the router runs, against a fake nvram (a folder of files)."""
        nv = os.path.join(self.d, "nv"); os.makedirs(nv)
        open(os.path.join(nv, "custom_clientlist"), "w").write("<PS4>B0:05:94:B6:38:5D>0>0>><Old-Tab>AA:BB:CC:DD:EE:01>0>7>>")
        open(os.path.join(nv, "dhcp_staticlist"), "w").write("<AA:BB:CC:DD:EE:01>192.168.3.6>>Old-Tab<B0:05:94:B6:38:5D>192.168.3.4>>PS4")
        fake = ('nvram() { case "$1" in get) cat "$NV/$2" 2>/dev/null ;; set) k="${2%%=*}"; printf %s "${2#*=}" > "$NV/$k" ;; esac; }; '
                'service() { echo "restarted $1"; }; ')
        run = lambda sh: subprocess.run(["sh", "-c", fake + sh], capture_output=True, text=True, env={**os.environ, "NV": nv}).stdout
        out = run(agent._router_name_cmd(self.MAC, "Layan Tab"))
        self.assertEqual(open(os.path.join(nv, "custom_clientlist")).read(), "<PS4>B0:05:94:B6:38:5D>0>0>><Layan Tab>AA:BB:CC:DD:EE:01>0>7>>")
        self.assertEqual(open(os.path.join(nv, "dhcp_staticlist")).read(), "<AA:BB:CC:DD:EE:01>192.168.3.6>>Layan-Tab<B0:05:94:B6:38:5D>192.168.3.4>>PS4")
        self.assertIn("AA:BB:CC:DD:EE:01", out); self.assertIn("reservation-name-set", out)
        run(agent._router_name_cmd("aa:bb:cc:dd:ee:09", "سماعة"))   # a device the router never named: added
        self.assertTrue(open(os.path.join(nv, "custom_clientlist")).read().endswith("<سماعة>AA:BB:CC:DD:EE:09>0>0>>"))
    def test_sheet_columns_kept_by_mac(self):
        """Dec 18: «لما اعمل rename الاقي باقية ال fields اللي فال شيت ظاهره زي drop down menu for status»."""
        agent.house_mcp("sheet_seen", name=json.dumps({self.MAC.upper(): {"name": "Old-Tab", "ip": "192.168.3.6", "type": "Random", "decision": "Reserve IP", "issue": "kids"},
                                                        "_opts": {"type": ["Fixed", "Random", "Blocked"], "decision": ["Reserve IP", "Block"]}}))
        self.assertEqual(agent.dev_fields(self.MAC), {"ip": "192.168.3.6", "type": "Random", "decision": "Reserve IP", "issue": "kids"})
        r = agent.set_dev_fields(self.MAC, {"type": "Blocked", "decision": "Block", "issue": "kids", "junk": 1})
        self.assertIn("الحالة بقى Blocked", r); self.assertIn("القرار بقى Block", r)
        self.assertIn("مش من اختيارات", agent.set_dev_fields(self.MAC, {"decision": "Nuke"}))
        self.assertIn("IP", agent.set_dev_fields(self.MAC, {"ip": "1.2.3"}))
        with self.fake("Layan-Tablet>" + self.MAC.upper() + ">0>0>>\n"): agent.rename_device(self.MAC, "Layan-Tablet")
        f = agent.dev_fields(self.MAC); self.assertEqual((f["type"], f["decision"], f["issue"]), ("Blocked", "Block", "kids"))   # a rename keeps them
        n = json.loads(agent.house_mcp("names")); dv = next(x for x in n["devices"] if x["mac"] == self.MAC.upper())
        self.assertEqual(dv["f"]["decision"], "Block"); self.assertEqual(n["sheet_last_sync"][self.MAC]["decision"], "Reserve IP")
        self.assertEqual(n["opts"]["type"], ["Fixed", "Random", "Blocked"])
        info = agent.dev_info(self.MAC.upper()); self.assertEqual(info["name"], "Layan-Tablet"); self.assertEqual(info["f"]["type"], "Blocked")
        al = agent.dev_infos(); self.assertEqual(al["devs"][self.MAC]["f"]["decision"], "Block"); self.assertIn("Blocked", al["opts"]["type"])
        # the sync wrote them to the sheet: the sheet holds them now, so they are the sheet's again
        agent.house_mcp("sheet_seen", name=json.dumps({self.MAC.upper(): {"name": "Layan-Tablet", "ip": "192.168.3.6", "type": "Blocked", "decision": "Block", "issue": "kids"}}))
        self.assertNotIn("f", agent._dn_load()[self.MAC]); self.assertEqual(agent.dev_fields(self.MAC)["decision"], "Block")
        self.assertIn("القرار بقى Reserve IP", agent.house_mcp("fields", self.MAC, name=json.dumps({"decision": "Reserve IP"}), by="sheet"))   # from the sheet (its options stay)
        agent._router_names_check({}); agent._router_names_check({self.MAC: "Layan-Tablet"})   # an entry with fields and no name doesn't break the router check


class NewsVolume(unittest.TestCase):
    def test_louder_by_day_his_own_in_dnd(self):   # Jan 2: «الصوت واطي جدا»
        import time as t
        at = lambda h: t.mktime((2027, 1, 2, h, 0, 0, 0, 0, -1)); said = []
        with mock.patch.object(agent, "_tv_vol0", lambda: None), mock.patch.object(agent, "tv", lambda *a: said.append(a[1]) or ""), mock.patch.dict(agent.TV_ORIGIN, {"vol0": "4"}):
            with mock.patch.object(agent, "dnd_now", lambda: False):
                agent._tv_news_vol(15, at(12)); agent._tv_news_vol(15, at(23)); agent.TV_ORIGIN["vol0"] = "22"; agent._tv_news_vol(15, at(12)); self.assertEqual(said, ["15", "10", "22"])
            with mock.patch.object(agent, "dnd_now", lambda: True): agent._tv_news_vol(15, at(12)); self.assertEqual(len(said), 3)

if __name__ == "__main__":
    unittest.main()

class TailscaleGuard(Base):
    """Dec 15: the NAS off his tailnet took the Claude Call and Yasmina connectors down: started / restarted by itself."""
    def test_guard(self):
        agent._ts.update(bad=0, restart=0, last=None, full=True); cmds = []
        say = {"v": 'container=tailscale\nrunning=true\njs "BackendState":"NeedsLogin"\n'}
        def sh(c): cmds.append(c); return say["v"]
        agent.tailscale_guard_once(sh, now=5000); self.assertNotIn("docker restart tailscale", cmds)   # once: wait
        say["v"] = 'container=tailscale\nrunning=true\njs "BackendState":"Running"\njs "Online":true\n'
        self.assertEqual(agent._ts_state(say["v"])[2], True)
        say["v"] = 'container=tailscale\nrunning=true\nst 100.64.0.1 nas me@ linux offline\n'
        agent.tailscale_guard_once(sh, now=5300); agent.tailscale_guard_once(sh, now=5600)
        self.assertTrue(any(c == "docker restart tailscale" for c in cmds))
        cmds.clear(); say["v"] = "container=tailscale\nrunning=false\n"
        agent.tailscale_guard_once(sh, now=5700); self.assertIn("docker start tailscale", cmds)

class SplitScreenSound(Base):
    """He said Dec 15: the split screen's sound was «مش واضح خالص» (every camera mixed); the sound is the camera
    with the motion, moving with it to the next camera."""
    def test_pick(self):
        a = [(t / 2, 5.0 if t < 12 else 0.1) for t in range(24)]   # camera 0 moves the first 6 s
        b = [(t / 2, 0.1 if t < 12 else 5.0) for t in range(24)]   # camera 1 the last 6 s
        self.assertEqual(agent._pick_audio({0: a, 1: b}, 12), {0: [(0.0, 6.0)], 1: [(6.0, 12.0)]})
        flick = [(t / 2, 5.0 if t in (5,) else 0.1) for t in range(24)]   # half a second while camera 0 moves more: no switch
        self.assertEqual(agent._pick_audio({0: a, 1: flick}, 12), {0: [(0.0, 12.0)]})   # after 6 s nobody moves: 0 keeps going

    @unittest.skipUnless(__import__("shutil").which("ffmpeg"), "no ffmpeg")
    def test_motion_is_measured(self):
        d = self.d
        def mk(f, x):   # a white square over grey, moving by `x` (drawbox doesn't move with t; overlay does)
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=gray:s=320x180:r=10:d=8", "-f", "lavfi", "-i", "color=white:s=60x60:r=10:d=8",
                            "-filter_complex", f"[0][1]overlay=x='{x}':y=40", "-pix_fmt", "yuv420p", os.path.join(d, f)], check=True)
        mk("a.mp4", "if(lt(t,4),t*60,240)")        # moves the first 4 s
        mk("b.mp4", "if(lt(t,4),20,(t-4)*60)")     # moves the last 4 s
        ser = {0: agent._motion_series(os.path.join(d, "a.mp4"), 0), 1: agent._motion_series(os.path.join(d, "b.mp4"), 0)}
        self.assertTrue(ser[0] and ser[1])
        plan = agent._pick_audio(ser, 8)
        self.assertEqual(sorted(plan), [0, 1]); self.assertLessEqual(abs(plan[1][0][0] - 4), 1.01)


@unittest.skipUnless(shutil.which("ffmpeg"), "needs ffmpeg")
class PersonCheck(Base):
    """Dec 22 «كشف الأشخاص بإنذارات غلط أقل»: each new event clip is looked at by the cameras' own eyes (a local YOLO):
    for now it only says and counts, and when the eyes don't answer the event is «couldn't tell», never held back."""
    def test_verdict(self):
        import cam_eyes
        self.assertEqual(cam_eyes.verdict(None), (None, 0.0, 0))
        self.assertEqual(cam_eyes.verdict([{"p": 0.1, "n": 1}, {"p": 0.3, "n": 1}]), (False, 0.3, 0))
        self.assertEqual(cam_eyes.verdict([{"p": 0.9, "n": 1}, None, {"p": 0.5, "n": 2}]), (True, 0.9, 2))
    def test_each_clip_is_said_and_counted(self):
        import cam_eyes
        d = tempfile.mkdtemp(); logs = []
        for n in ("face_a.mp4", "face_b.mp4", "face_c.mp4"): open(os.path.join(d, n), "w").close()
        answers = {"face_a.mp4": [{"p": 0.8, "n": 1}], "face_b.mp4": [{"p": 0.1, "n": 0}], "face_c.mp4": None}
        cur = {}
        with mock.patch.object(agent, "CLIPS", d), mock.patch.object(agent, "cam_log", logs.append), \
             mock.patch.object(agent, "clip_meta", lambda n: (0, 60, "Cam2")), \
             mock.patch.object(cam_eyes, "frames", lambda fp, dur, ss=0: cur.setdefault("n", [fp]) and [b"x"]), \
             mock.patch.object(cam_eyes, "look", lambda fr: answers[os.path.basename(cur.pop("n")[0])]), \
             mock.patch.object(cam_eyes, "look_faces", lambda fr: None):
            agent.EYES.update(day="", yes=0, no=0, unk=0)
            agent.person_check(["face_a.mp4", "face_b.mp4", "face_c.mp4", "gone.mp4"])
        self.assertEqual((agent.EYES["yes"], agent.EYES["no"], agent.EYES["unk"]), (1, 1, 1))
        self.assertIn("a person", logs[0]); self.assertIn("no person", logs[1]); self.assertIn("couldn't tell", logs[2])
        self.assertEqual(len(logs), 3)   # a clip that is gone: nothing said
    def test_her_still_is_the_moment_with_the_person(self):
        """Dec 22 «حطلي اللحظه اللي فيها الشخص مش الصوره فاضيه»: her event still is the frame the eyes see the person best."""
        import cam_eyes
        with mock.patch.dict(cam_eyes.ST, {"ok": False}): self.assertIsNone(agent.person_moment("c.mp4", 10, 30))   # eyes down: no ffmpeg
        with mock.patch.dict(cam_eyes.ST, {"ok": True}), mock.patch.object(cam_eyes, "frames", lambda fp, dur, n=20, ss=0: [b"x"] * 10), \
             mock.patch.object(cam_eyes, "look", lambda fr: [{"p": 0.0}] * 6 + [{"p": 0.9}] + [{"p": 0.4}] * 3):
            self.assertEqual(agent.person_moment("c.mp4", 10, 30), 23.0)   # frame 7 of 10 over 10..30 s, mid-slot
        with mock.patch.dict(cam_eyes.ST, {"ok": True}), mock.patch.object(cam_eyes, "frames", lambda *a, **k: [b"x"] * 4), mock.patch.object(cam_eyes, "look", lambda fr: [{"p": 0.1}] * 4):
            self.assertIsNone(agent.person_moment("c.mp4", 10, 30))   # nobody sure: the still stays where it was
        with mock.patch.dict(cam_eyes.ST, {"ok": True}), mock.patch.object(cam_eyes, "frames", lambda *a, **k: [b"x"]), mock.patch.object(cam_eyes, "look", lambda fr: None):
            self.assertIsNone(agent.person_moment("c.mp4", 10, 30))   # the eyes down: the same
    def test_the_container_is_made_once(self):
        import cam_eyes
        calls = []
        class R: stdout, stderr = "abc123", ""
        d = tempfile.mkdtemp()
        with mock.patch.object(cam_eyes, "DIR", d), mock.patch.object(cam_eyes, "ping", lambda: False), \
             mock.patch.object(cam_eyes, "_mem_free_mb", lambda: 4000):
            cam_eyes.ST.update(start=0, down=0, redo="")
            cam_eyes.ensure(lambda m: None, run=lambda *a, **k: calls.append(a[0][-1]) or R())
            cam_eyes.ensure(lambda m: None, run=lambda *a, **k: calls.append(a[0][-1]) or R())   # within 20 min: not again
        self.assertEqual(len(calls), 1); self.assertIn("cam-eyes", calls[0]); self.assertIn(cam_eyes.WEIGHTS[1], calls[0])
        self.assertEqual(open(os.path.join(d, "eyes.py")).read(), cam_eyes.EYES_PY)


class CameraFacesAreFaridasPeople(Base):
    """Dec 22 «فريده phone لما تشوف حد فالكاميرا تتعرف علي شخصيته… تشارك فريده تابلت فقائمه الاشخاص»: the faces in an
    event are matched to HER people list (one list) with her own models and threshold; only ids go into the clip's json,
    the name is looked up when shown, logs carry counts only."""
    def emb(self, k):
        import math
        v = [math.sin(i * k + k) for i in range(128)]; n = math.sqrt(sum(x * x for x in v)); return [x / n for x in v]
    def test_who(self):
        import cam_eyes
        people = [{"id": "a", "name": "A", "emb": [self.emb(1)]}, {"id": "b", "name": "B", "emb": [self.emb(2), self.emb(3)]}]
        ff = [[{"e": self.emb(3)}], [{"e": self.emb(1)}, {"e": self.emb(7)}], [{"e": self.emb(7)}, {"e": self.emb(3)}]]
        self.assertEqual(cam_eyes.who(ff, people), (["b", "a"], 1))   # b once, a once, the same stranger once
        self.assertEqual(cam_eyes.who([[{"e": [1] * 5}], None, [None]], people), ([], 0))   # bad numbers: nothing
    def test_models_come_out_of_her_apk_once(self):
        import cam_eyes, zipfile
        d = tempfile.mkdtemp(); apk = os.path.join(d, "f.apk")
        with zipfile.ZipFile(apk, "w") as z:
            z.writestr("assets/vendor/yunet.onnx", b"Y" * 100); z.writestr("assets/vendor/sface.onnx", b"S" * 100)
        with mock.patch.object(cam_eyes, "DIR", d):
            self.assertEqual(cam_eyes.face_models_from_apk(apk), "ok")
            p = os.path.join(d, "models", "sface.onnx"); mt = os.path.getmtime(p); time.sleep(0.05)
            self.assertEqual(cam_eyes.face_models_from_apk(apk), "ok"); self.assertEqual(os.path.getmtime(p), mt)   # the same: not written again
            self.assertNotEqual(cam_eyes.face_models_from_apk(os.path.join(d, "none.apk")), "ok")
    def test_the_name_shows_and_never_in_a_log(self):
        import cam_eyes
        d = tempfile.mkdtemp(); logs = []
        fp = os.path.join(d, "face_x.mp4"); open(fp, "w").close()
        json.dump({"start": 1000, "end": 1060, "camera": "Cam3"}, open(fp[:-4] + ".json", "w"))
        people = [{"id": "a", "name": "سلمى", "emb": [self.emb(1)]}]
        with mock.patch.object(agent, "CLIPS", d), mock.patch.object(agent, "cam_log", logs.append), \
             mock.patch.object(agent, "_farida_people", lambda: people), \
             mock.patch.object(cam_eyes, "look_faces", lambda fr: [[{"e": self.emb(1)}, {"e": self.emb(9)}]]), \
             mock.patch.dict(agent.FACES_SEEN, {"t": time.time(), "v": {}}):
            agent.clip_faces("face_x.mp4", fp, 1000, 1060, [b"x"])
            self.assertEqual(json.load(open(fp[:-4] + ".json"))["who"], ["a"])   # the id, not the name
            self.assertEqual(agent.clip_who(990, 1100), (["سلمى"], 1))
            people[0]["name"] = "سلمى أحمد"; self.assertEqual(agent.clip_who(990, 1100)[0], ["سلمى أحمد"])   # a rename follows
            self.assertEqual(agent.clip_who(2000, 2100), ([], 0))
        self.assertTrue(logs and all("سلمى" not in l for l in logs), logs)


class AStrangerIsNamedWithATap(Base):
    """Dec 26 (he asked): an event's «شخص مش معروف» is kept (RAM, with a picture) and named from his phone with a tap;
    the next time the cameras know that person. Farida's own list isn't changed for a known name; nothing in a log."""
    emb = CameraFacesAreFaridasPeople.emb
    def test_named_then_known(self):
        import cam_eyes, cam_strangers
        d = tempfile.mkdtemp(); logs = []; named = os.path.join(d, "named.json")
        fp = os.path.join(d, "face_x.mp4"); open(fp, "w").close()
        T = int(time.time()) - 100
        json.dump({"start": T, "end": T + 60, "camera": "Cam3"}, open(fp[:-4] + ".json", "w"))
        people = [{"id": "a", "name": "سلمى", "emb": [self.emb(1)]}]
        faces = [[{"e": self.emb(9), "w": 40, "b": [1, 2, 40, 40]}], [{"e": self.emb(9), "w": 60, "b": [5, 6, 60, 60]}]]
        cam_strangers.S.clear(); cam_strangers._named["v"] = None
        self.addCleanup(lambda: (cam_strangers.S.clear(), cam_strangers._named.update(v=None)))
        with mock.patch.object(agent, "CLIPS", d), mock.patch.object(agent, "cam_log", logs.append), mock.patch.object(agent, "diag", logs.append), \
             mock.patch.object(agent, "_farida_people", lambda: people), mock.patch.object(cam_strangers, "NAMED", named), \
             mock.patch.object(agent, "_frame_crop", lambda raw, b: "PIC" + str(b[2])), \
             mock.patch.object(cam_eyes, "look_faces", lambda fr: faces), \
             mock.patch.dict(agent.FACES_SEEN, {"t": time.time(), "v": {}}):
            agent.clip_faces("face_x.mp4", fp, T, T + 60, [b"x", b"y"])
            self.assertEqual(agent.clip_who(T - 10, T + 100), ([], 1))
            sids = cam_strangers.within(T - 10, T + 100); self.assertEqual(len(sids), 1)   # one face over two frames = one stranger
            self.assertEqual(cam_strangers.get(sids[0])["pic"], "PIC60")   # the widest look's picture
            self.assertEqual(cam_strangers.within(T + 1000, T + 1100), [])
            v, res = agent.stranger_op("cam_stranger_name", {"sid": sids[0], "id": "a"})
            self.assertIn("✓", res); self.assertEqual(cam_strangers.within(T - 10, T + 100), [])
            self.assertEqual(oct(os.stat(named).st_mode & 0o777), "0o600")
            self.assertEqual(len(people[0]["emb"]), 1)   # her own list untouched
            agent.clip_faces("face_x.mp4", fp, T, T + 60, [b"x", b"y"])   # the same face again: now known
            self.assertEqual(json.load(open(fp[:-4] + ".json"))["who"], ["a"])
            with self.assertRaises(ValueError): agent.stranger_op("cam_stranger_name", {"sid": "gone", "id": "a"})
            with self.assertRaises(ValueError): agent.stranger_op("cam_stranger_name", {"sid": "x", "id": "nobody"})
        self.assertTrue(all("سلمى" not in str(l) and "PIC" not in str(l) for l in logs), logs)
    def test_forget_and_old_ones_go(self):
        import cam_strangers
        cam_strangers.S.clear()
        sid = cam_strangers.add("c", time.time() - 10, time.time(), [{"e": self.emb(4), "fi": 0, "b": [0, 0, 9, 9]}], lambda fi, b: "P")[0]
        agent.stranger_op("cam_stranger_forget", {"sid": sid}); self.assertEqual(cam_strangers.count(), 0)
        cam_strangers.add("c", 0, 10, [{"e": self.emb(5), "fi": 0, "b": [0, 0, 9, 9]}], lambda fi, b: "P")
        self.assertEqual(cam_strangers.count(), 0)   # older than 3 days: not kept
        for i in range(60): cam_strangers.S[f"s{i}"] = {"t0": time.time(), "t1": time.time(), "e": [], "pic": "P", "ev": []}
        cam_strangers._prune(); self.assertEqual(cam_strangers.count(), cam_strangers.MAX)
        cam_strangers.S.clear()


class CarCamCloudOff(unittest.TestCase):
    """Dec 26 «امنع رفعها للسحابه»: the H7c's EZVIZ cloud (aliyuncs.com) is blocked on that camera only, by name, once."""
    def test_once_by_name(self):
        d = tempfile.mkdtemp(); nd = os.path.join(d, "nd.json"); calls = []
        json.dump({"devs": {"aa:bb:cc:00:00:01": {"host": "H7c_X_EZVIZ"}, "aa:bb:cc:00:00:02": {"host": "Cam2"}}}, open(nd, "w"))
        with mock.patch.object(agent, "NETDEV", nd), mock.patch.object(agent, "dev_names", lambda: {}), mock.patch.object(agent, "diag", lambda *a: None), \
             mock.patch.object(agent.time, "sleep", lambda s: None), mock.patch.object(agent, "_blocks", lambda: []), \
             mock.patch.object(agent, "block_name", lambda *a, **k: calls.append((a, k)) or "ok"):
            agent.carcam_cloud_off_once()
        self.assertEqual(calls[0][0][0], "aa:bb:cc:00:00:01"); self.assertEqual(calls[0][0][2], "aliyuncs.com")
        self.assertNotIn("scope", calls[0][1])   # that camera only, never the house
        calls.clear()
        with mock.patch.object(agent, "NETDEV", nd), mock.patch.object(agent, "dev_names", lambda: {"aa:bb:cc:00:00:01": "Car Cam"}), \
             mock.patch.object(agent, "diag", lambda *a: None), mock.patch.object(agent.time, "sleep", lambda s: None), \
             mock.patch.object(agent, "_blocks", lambda: [{"mac": "aa:bb:cc:00:00:01", "label": "aliyuncs.com", "state": "on"}]), \
             mock.patch.object(agent, "block_name", lambda *a, **k: calls.append(a) or "ok"):
            agent.carcam_cloud_off_once()
        self.assertEqual(calls, [])   # there already: not again


class LagRetriesBackOff(unittest.TestCase):
    """Dec 22 Cam2's lag couldn't be measured and was tried every 10 min all night (a minute of its recording read off
    the HDDs each time): a failing camera is tried again in 10, 20, 40 ... min, up to the usual 3 h."""
    def test_back_off(self):
        clock = {"t": 1_000_000.0}; tries = []
        class P: _t0 = 0
        def measure(cam): tries.append(clock["t"]); return None
        def sleep(s):
            clock["t"] += s
            if clock["t"] > 1_000_000 + 8 * 3600: raise StopIteration
        with mock.patch.object(agent, "RING", {"p": {"Cam2": P()}}), mock.patch.object(agent, "ring_lag_measure", measure), \
             mock.patch.object(agent, "cam_log", lambda *a: None), mock.patch.object(agent, "RING_LAG_FILE", "/nonexistent/x"), \
             mock.patch.object(agent.time, "time", lambda: clock["t"]), mock.patch.object(agent.time, "sleep", sleep):
            with self.assertRaises(StopIteration): agent.ring_lag_loop()
        gaps = [round((b - a) / 60) for a, b in zip(tries, tries[1:])]
        self.assertLessEqual(len(tries), 6, gaps)   # was 47 in 8 h
        for a, b in zip(gaps, gaps[1:]): self.assertGreaterEqual(b, a)   # never closer than before
        self.assertGreaterEqual(gaps[0], 10)


class MemoryClockIsTheCameras(unittest.TestCase):
    """Dec 15 he saw the split screen's clock 35 s ahead of the time the cameras print: the memory's pieces are named
    when they arrive (the relay reads the recording being written). The lag is found by the printed time and taken off."""
    def test_the_lag_is_found_and_taken_off(self):
        d = tempfile.mkdtemp(); now = int(time.time()); base = now - 420; LAG = 35
        os.makedirs(os.path.join(d, "ring", "Cam2")); os.makedirs(os.path.join(d, "clips"))
        font = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf"
        clock = f"%{{pts\\:localtime\\:{base}\\:%d-%m-%Y %H\\\\\\:%M\\\\\\:%S}}"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=640x360:r=10", "-t", "420", "-vf",   # a still scene with sensor noise and something moving
                        "trim=end_frame=1,loop=-1:1,setpts=N/10/TB,noise=alls=20:allf=t,drawbox=x='mod(t*40,560)':y=120:w=80:h=200:c=white:t=fill,"
                        f"drawtext=fontfile={font}:text='{clock}':x=20:y=h-30:fontsize=20:fontcolor=white:borderw=2:bordercolor=black",   # white with a dark edge, like theirs
                        "-c:v", "libx264", "-preset", "ultrafast", "-g", "10", os.path.join(d, "cam.mp4")], check=True)
        for i in range(0, 420, 10):
            if base + i + LAG > now: break
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(i), "-i", os.path.join(d, "cam.mp4"), "-t", "10", "-c", "copy",
                            "-f", "mpegts", os.path.join(d, "ring", "Cam2", f"{base + i + LAG}.ts")], check=True)
        open(os.path.join(d, "range.sh"), "w").write(
            f'ss=$(($2-{base})); ffmpeg -v error -y -ss $ss -i {d}/cam.mp4 -t $(($3-$2)) -c:v libx264 -preset ultrafast "$4"; echo "offset 0"\n')
        real = (agent.RANGE_SCRIPT, agent.RING_DIR, agent.CLIPS)
        agent.RANGE_SCRIPT, agent.RING_DIR, agent.CLIPS = os.path.join(d, "range.sh"), os.path.join(d, "ring"), os.path.join(d, "clips")
        try:
            lag = agent.ring_lag_measure("Cam2", now=now)
            self.assertIsNotNone(lag, agent.LAG_WHY.get("Cam2")); self.assertLess(abs(lag - LAG), 1.5)
            agent.RING_LAG["Cam2"] = lag
            t, _ = agent._ring_segs("Cam2")[0]; self.assertLess(abs(t - base), 1.5)   # the first piece = when it was filmed
            self.assertEqual(agent._ring_segs("Cam2", raw=True)[0][0], base + LAG)
        finally:
            agent.RANGE_SCRIPT, agent.RING_DIR, agent.CLIPS = real; agent.RING_LAG.pop("Cam2", None); shutil.rmtree(d, True)


class UiOrderKept(unittest.TestCase):
    """Dec 15: «بعد الترتيب الاوردر الجديد يتحفظ عالموبايل و ال nas»."""
    def test_the_newer_order_is_kept(self):
        real = agent.UI_ORDER_FILE; agent.UI_ORDER_FILE = os.path.join(tempfile.mkdtemp(), "o.json")
        try:
            agent.ui_order_set({"key": "devices", "ids": ["tv", "live"], "at": 2})
            agent.ui_order_set({"key": "devices", "ids": ["live", "tv"], "at": 1})   # an older phone's: ignored
            agent.ui_order_set({"key": "quick", "ids": ["desk"], "at": 5})
            agent.ui_order_set({"key": "", "ids": ["x"], "at": 9}); agent.ui_order_set("junk")
            self.assertEqual(agent.ui_order(), {"devices": {"ids": ["tv", "live"], "at": 2}, "quick": {"ids": ["desk"], "at": 5}})
        finally: agent.UI_ORDER_FILE = real


class OneMachineTwoCards(Base):
    """Dec 15: the NAS showed twice: «NAS» with the router's totals and no names, «NAS-Server» with the names."""
    def test_nas_cards_are_one_device(self):
        today = time.strftime("%Y-%m-%d")
        json.dump({"names": {"6c:1f:f7:a9:5d:14": "NAS", "6c:1f:f7:a9:5d:13": "NAS-Server", "a6:00:00:00:00:01": "Phone",
                             "a6:00:00:00:00:02": "Phone2"},
                   "days": {today: {"6c:1f:f7:a9:5d:14": [1500e6, 100e6], "6c:1f:f7:a9:5d:13": [7e6, 0],
                                    "a6:00:00:00:00:01": [50e6, 0], "a6:00:00:00:00:02": [40e6, 0]}}}, open(agent.USAGE, "w"))
        json.dump({"days": {today: {"6c:1f:f7:a9:5d:13": {"GitHub": 900e6, "Claude": 50e6}}}}, open(agent.USAGE_NAMES, "w"))
        v = agent._usage_view()
        nas = [e for e in v["devices"] if e["name"].startswith("NAS")]
        self.assertEqual(len(nas), 1)
        self.assertEqual(nas[0]["name"], "NAS")
        self.assertEqual(nas[0]["macs"], ["6c:1f:f7:a9:5d:14", "6c:1f:f7:a9:5d:13"])
        self.assertEqual(nas[0]["today"][1][0], ["GitHub", 900.0])
        self.assertEqual(nas[0]["d14"][-1], 1607)
        # Dec 21: the chart drags back through every kept day; at least the 14, today last, the same numbers
        self.assertEqual(v["daysall"][-14:], v["days14"]); self.assertEqual(nas[0]["dall"][-1], 1607); self.assertEqual(len(v["houseall"]), len(v["daysall"]))
        # random phone addresses next to each other are never merged
        self.assertEqual(len([e for e in v["devices"] if e["name"].startswith("Phone")]), 2)

    def test_chart_reaches_back_two_months(self):
        import datetime as dt
        t = dt.date.today(); old = (t - dt.timedelta(days=40)).isoformat(); gone = (t - dt.timedelta(days=80)).isoformat()
        json.dump({"names": {"a6:00:00:00:00:01": "Phone"}, "days": {old: {"a6:00:00:00:00:01": [3000e6, 0]}, gone: {"a6:00:00:00:00:01": [1e9, 0]},
                   t.isoformat(): {"a6:00:00:00:00:01": [5e6, 0]}}}, open(agent.USAGE, "w"))
        v = agent._usage_view()
        self.assertEqual(v["daysall"][0], (t - dt.timedelta(days=61)).isoformat()); self.assertEqual(len(v["daysall"]), 62)
        self.assertEqual(v["houseall"][v["daysall"].index(old)], 3000)

    def test_each_device_has_its_ip(self):
        """Dec 22 he asked: «عايز كل جهاز يظهر جنبه ال ip بتاعه»: from the router's leases / ARP the NAS keeps (read only)."""
        today = time.strftime("%Y-%m-%d"); real = agent.NETDEV; agent.NETDEV = os.path.join(tempfile.mkdtemp(), "nd.json")
        try:
            json.dump({"names": {"a6:00:00:00:00:01": "Phone", "a6:00:00:00:00:02": "TV"},
                       "days": {today: {"a6:00:00:00:00:01": [50e6, 0], "a6:00:00:00:00:02": [40e6, 0]}}}, open(agent.USAGE, "w"))
            json.dump({"devs": {"a6:00:00:00:00:01": {"ip": "192.168.3.21"}}}, open(agent.NETDEV, "w"))
            v = {e["name"]: e for e in agent._usage_view()["devices"]}
            self.assertEqual(v["Phone"]["ip"], "192.168.3.21"); self.assertNotIn("ip", v["TV"])
        finally: agent.NETDEV = real

    def test_unclear_addresses_kept(self):
        names = {"1.2.3.4": ["", "", "CLOUDFLARENET", time.time()], "5.6.7.8": ["www.youtube.com", "", "", time.time()]}
        real = agent._ip_names; agent._ip_names = lambda ips, dns: names
        try: per, ips = agent._flows_record("10.0.0.5 1.2.3.4 5000000\n10.0.0.5 5.6.7.8 7000000\n==dns\n", {"10.0.0.5": "aa:bb:cc:00:00:01"})
        finally: agent._ip_names = real
        g = json.load(open(agent.USAGE_NAMES))["gip"][time.strftime("%Y-%m-%d", time.localtime(time.time() - 60))]
        self.assertEqual(g, {"aa:bb:cc:00:00:01": {"1.2.3.4": 5000000}})


class ClearerUsageNames(Base):
    """Dec 15 he said the usage names were unclear: «Netutils (مش واضح)» 725 MB, «Cloudflare (مواقع كتير)», «Microsoft
    (حاجات تانية)» on the NAS (GitHub on Microsoft's addresses), phones with their own DNS."""
    def test_router_app_names_the_unclear_part(self):
        labs = {"Netutils (مش واضح)": 725.1e6, "Cloudflare (مواقع كتير)": 482e6, "Claude": 231e6, "Tailscale": 20e6}
        agent._ta_relabel(labs, {"Web File Transfer|File sharing services and tools": 725.4e6, "Claude|Artificial Intelligence": 166.5e6})
        self.assertNotIn("Netutils (مش واضح)", labs)
        self.assertAlmostEqual(labs["تحميل ملفات من موقع ملفات"], 725.1e6, delta=1)
        self.assertEqual(labs["Cloudflare (مواقع كتير)"], 482e6)   # not touched: no other clear app for it
        self.assertEqual(labs["Claude"], 231e6)                    # we already had more than the router: nothing moves
        self.assertEqual(round(sum(labs.values())), round(725.1e6 + 482e6 + 231e6 + 20e6))   # never adds bytes

    def test_vague_router_names_are_skipped(self):
        self.assertFalse(agent._ta_specific("SSL/TLS", "Network protocols"))
        self.assertFalse(agent._ta_specific("General", "General"))
        self.assertTrue(agent._ta_specific("Web File Transfer", "File sharing services and tools"))
        self.assertEqual(agent._ta_label("Netflix|Media streaming services"), "Netflix")
        self.assertEqual(agent._ta_label("Some App|Games"), "Some App (ألعاب)")

    def test_view_uses_router_names_on_merged_nas(self):
        today = time.strftime("%Y-%m-%d")
        json.dump({"names": {"6c:1f:f7:a9:5d:14": "NAS", "6c:1f:f7:a9:5d:13": "NAS-Server"},
                   "days": {today: {"6c:1f:f7:a9:5d:14": [1000e6, 0], "6c:1f:f7:a9:5d:13": [1e6, 0]}},
                   "apps": {today: {"6c:1f:f7:a9:5d:14": {"Docker Hub|Web services": 300e6}}}}, open(agent.USAGE, "w"))
        json.dump({"days": {today: {"6c:1f:f7:a9:5d:13": {"Cloudflare (مواقع كتير)": 310e6, "GitHub": 50e6}}}}, open(agent.USAGE_NAMES, "w"))
        e = [x for x in agent._usage_view()["devices"] if x["name"] == "NAS"][0]
        got = dict((l, mb) for l, mb, *_ in e["today"][1])
        self.assertEqual(got.get("Docker (تحديثات الـ NAS)"), 300.0)
        self.assertEqual(got.get("Cloudflare (مواقع كتير)"), 10.0)

    def test_own_dns_is_noted(self):
        agent.OWN_DNS = os.path.join(self.d, "own_dns")
        agent._ip2mac.clear(); agent._ip2mac.update({"192.168.3.48": "a4:45:19:09:e8:20"})
        agent._own_dns_note("192.168.3.48 8.8.8.8 853\n10.98.0.6 1.1.1.1 53\n")
        self.assertEqual(agent._own_dns(), {"a4:45:19:09:e8:20": "8.8.8.8:853"})

    def test_github_on_microsoft_addresses(self):
        agent._gh.update(nets=[__import__("ipaddress").ip_network("20.26.156.0/24")], at=time.time())
        names = {"20.26.156.216": ["", "", "MSFT Microsoft Corporation", time.time()]}
        real = agent._ip_names; agent._ip_names = lambda ips, dns: names
        try: per, ips = agent._flows_record("10.0.0.5 20.26.156.216 5000000\n==dns\n", {"10.0.0.5": "aa:bb:cc:00:00:01"})
        finally: agent._ip_names = real
        self.assertEqual(per["aa:bb:cc:00:00:01"], {"GitHub": 5000000})


class TakeBackBeforeTheLine(Base):
    """Dec 15 «لسه مش بعرف اعمل unselect»: the second tap reached the NAS before the first; the pick then played."""
    def test_pick_after_its_take_back_is_dropped(self):
        agent.TVQ.update(now="", cancel={})
        self.assertEqual(agent.clip_skip("mix-a.mp4"), "اتشال من الدور")
        ran = []
        class Busy:
            def acquire(self, *a, **k): ran.append(1); return False
            def locked(self): return True
        real = agent.clip_busy; agent.clip_busy = Busy()
        try: agent.clip_round(replay="mix-a.mp4")
        finally: agent.clip_busy = real
        self.assertEqual(ran, [])
        self.assertNotIn("mix-a.mp4", agent.replay_q)


class RelayOpenAtStart(unittest.TestCase):
    """Dec 15: Claude TV opened from the TV's home said «الكاميرا مش بترد» on both tiles: the relay to the cameras only
    opened when the NAS started a live view, and a NAS update had closed it."""
    def test_relay_listens_without_a_live_view(self):
        import socket
        d = tempfile.mkdtemp(); up = socket.socket(); up.bind(("127.0.0.1", 0)); up.listen(1); port = up.getsockname()[1]
        real = (agent.RTSP_FILE, agent.cam_log, agent.lan_ip)
        agent.RTSP_FILE, agent.cam_log, agent.lan_ip = os.path.join(d, "r.json"), lambda *a: None, lambda t: "127.0.0.1"
        try:
            with open(agent.RTSP_FILE, "w") as fh: json.dump({"Cam2": f"rtsp://127.0.0.1:{port}/cam2"}, fh)
            open(os.path.join(d, "tv"), "w").write("10.0.0.9")
            agent._relays_once(os.path.join(d, "tv"))
            self.assertIn(port, agent.RELAYS)
            c = socket.create_connection(("127.0.0.1", port + 1), timeout=3); c.close()
        finally:
            agent.RTSP_FILE, agent.cam_log, agent.lan_ip = real
            if port in agent.RELAYS: agent.RELAYS.pop(port)[0].close()
            up.close()


class CameraCodeOnlyInside(Base):
    """Dec 15: the direct relay needs the cameras' codes; he types them in the app. They come only over the home
    Wi-Fi, are kept 0600 on the NAS, never logged, and a new one runs the direct relay job again."""
    def test_code_saved_from_the_wifi_only(self):
        real = (agent.CAM_CODES, agent.DIRECT_DONE, agent.cam_log, agent.devices_state)
        logs = []
        agent.CAM_CODES, agent.DIRECT_DONE = os.path.join(self.d, "codes.json"), os.path.join(self.d, "direct.done")
        agent.cam_log, agent.devices_state = logs.append, lambda: {}
        try:
            open(agent.DIRECT_DONE, "w").write("x")
            cmd = json.dumps({"op": "cam_code", "cam": "Cam2", "code": "ABCDEF"})
            agent.devices({"id": "c1", "command": cmd})   # by ntfy: refused
            self.assertFalse(os.path.exists(agent.CAM_CODES)); self.assertIn("error", self.pub[-1][1])
            agent.devices({"id": "c2", "command": cmd, "_lan": True})
            self.assertEqual(json.load(open(agent.CAM_CODES)), {"Cam2": "ABCDEF"})
            self.assertEqual(os.stat(agent.CAM_CODES).st_mode & 0o777, 0o600)
            self.assertFalse(os.path.exists(agent.DIRECT_DONE))   # the direct relay is tried again
            self.assertNotIn("ABCDEF", json.dumps(self.pub) + json.dumps(logs) + json.dumps(self.diag))
            agent.devices({"id": "c3", "command": json.dumps({"op": "cam_code", "cam": "Cam2", "code": "a b;rm"}), "_lan": True})
            self.assertIn("error", self.pub[-1][1])
        finally: agent.CAM_CODES, agent.DIRECT_DONE, agent.cam_log, agent.devices_state = real

    def test_code_from_his_connector(self):
        # Dec 15 he sent the codes to Claude in the chat: they go to the NAS through his own connector (HTTPS), never ntfy
        import mcp_server
        real = (agent.CAM_CODES, agent.DIRECT_DONE, agent.cam_log, mcp_server.HOOKS.get("house")); logs = []
        agent.CAM_CODES, agent.DIRECT_DONE, agent.cam_log = os.path.join(self.d, "codes2.json"), os.path.join(self.d, "direct2.done"), logs.append
        mcp_server.HOOKS["house"] = agent.house_mcp
        try:
            open(agent.DIRECT_DONE, "w").write("x")
            r = mcp_server.house({"action": "state", "mac": "cam_code:E12345678:ABCDEF"})   # the older tool list: any action
            self.assertIn("saved", json.dumps(r)); self.assertEqual(json.load(open(agent.CAM_CODES)), {"E12345678": "ABCDEF"})
            self.assertIn("saved", json.dumps(mcp_server.house({"action": "cam_code", "mac": "Cam3:QWERTY"})))
            self.assertFalse(os.path.exists(agent.DIRECT_DONE))
            self.assertNotIn("ABCDEF", json.dumps(r) + json.dumps(logs) + json.dumps(self.pub) + json.dumps(self.diag))
            self.assertIn("bad", json.dumps(mcp_server.house({"action": "cam_code", "mac": "x:1"})))
        finally:
            agent.CAM_CODES, agent.DIRECT_DONE, agent.cam_log = real[:3]; mcp_server.HOOKS["house"] = real[3]

class TvFromTheApp(unittest.TestCase):
    """Dec 15 he asked: icons of his TV apps (Plex, Prime, Shahid, YouTube) that open them, the TV turned on first when
    it is off; and the volume bar must really change the volume, not only show it."""
    PKGS = "\n".join(["com.android.tv.settings", "com.plexapp.android", "com.amazon.amazonvideo.livingroom", "net.mbc.shahidTV",
                      "com.google.android.youtube.tv", "com.google.android.youtube.tvmusic"] + [f"com.x.app{i}" for i in range(30)])
    def setUp(self):
        self.st = {"on": False, "focus": "", "vol": 35, "takes": True}; self.cmds = []; self.logs = []; self.diags = []
        st = self.st
        def tv(*a, t=40):
            self.cmds.append(a); c = a[0]
            if c == "status": return "on" if st["on"] else "off (sleep)"
            if c == "on": st["on"] = True; return "TV is on"
            if c == "pkgs": return self.PKGS
            if c == "app": st["focus"] = a[1] + "/.Main"; return "opened " + a[1]
            if c == "focus": return st["focus"]
            if c == "vol":
                note = ""
                if len(a) > 1:
                    if st["takes"]: st["vol"] = int(a[1])
                    elif st.get("keys"): note = f"\nset {a[1]} not taken (was {st['vol']}): 3 volume keys -> {a[1]}"; st["vol"] = int(a[1])
                return f"[v] volume is {st['vol']} in range [0..100]" + note
            return ""
        self.real = (agent.tv, agent.cam_log, agent.diag, agent.time.sleep, agent.TV_PKGS_FILE)
        agent.tv = tv; agent.cam_log = self.logs.append; agent.diag = self.diags.append; agent.time.sleep = lambda s: None
        agent.TV_PKGS_FILE = os.path.join(tempfile.mkdtemp(), "pk.json"); agent._tv_pkgs.update(at=0, found=None); agent._tv_vol_said["at"] = 0
    def tearDown(self):
        agent.tv, agent.cam_log, agent.diag, agent.time.sleep, agent.TV_PKGS_FILE = self.real; agent._tv_pkgs.update(at=0, found=None)

    def test_his_four_apps_are_found_by_their_packages(self):
        self.assertEqual(agent.tv_apps(), {"plex": "com.plexapp.android", "prime": "com.amazon.amazonvideo.livingroom",
                                           "shahid": "net.mbc.shahidTV", "youtube": "com.google.android.youtube.tv"})
        n = len(self.cmds); agent.tv_apps()
        self.assertEqual(len(self.cmds), n)   # kept: the TV isn't asked on every look

    def test_an_app_opens_and_the_tv_is_woken_first_when_off(self):
        r = agent.tv_app_open("shahid")
        self.assertIn("اتفتح", r)
        names = [c[0] for c in self.cmds]
        self.assertLess(names.index("on"), names.index("app"))
        self.assertIn(("app", "net.mbc.shahidTV"), self.cmds)
        self.assertTrue(any("tv app shahid" in x and "up" in x and "woken" in x for x in self.diags + self.logs))

    def test_a_tv_already_on_is_not_turned_on_again(self):
        self.st["on"] = True
        self.assertIn("اتفتح", agent.tv_app_open("plex"))
        self.assertNotIn("on", [c[0] for c in self.cmds])

    def test_an_app_that_did_not_come_up_is_said(self):
        self.st["on"] = True; real = agent.tv
        agent.tv = lambda *a, t=40: "com.launcher/.Home" if a[0] == "focus" else real(*a, t=t)
        self.assertIn("مافتحش", agent.tv_app_open("youtube"))

    def test_an_app_the_tv_does_not_have(self):
        self.st["on"] = True; self.PKGS = "\n".join(f"com.x.app{i}" for i in range(30))
        self.assertIn("مش متسطّب", agent.tv_app_open("prime"))
        self.assertIn("مش معروف", agent.tv_app_open("netflix"))

    def test_the_state_lists_only_the_apps_the_tv_has(self):
        self.PKGS = "\n".join(["com.plexapp.android", "com.google.android.youtube.tv"] + [f"com.x.app{i}" for i in range(30)])
        agent.tv_apps()
        ids = [k for k, n, _ in agent.TV_APPS if not agent._tv_pkgs["found"] or k in agent._tv_pkgs["found"]]
        self.assertEqual(ids, ["plex", "youtube"])

    def test_the_volume_answer_is_what_the_tv_says_after(self):
        self.assertEqual(agent.tv_vol_set(20), {"v": 20, "max": 100})
        self.assertTrue(any("asked 20, now 20" in x for x in self.logs))

    def test_a_volume_set_by_the_keys_is_logged_as_such(self):
        self.st["takes"] = False; self.st["keys"] = True
        self.assertEqual(agent.tv_vol_set(38)["v"], 38)
        self.assertTrue(any("volume keys" in x for x in self.logs))

    def test_a_volume_the_tv_refused_shows_what_it_still_is(self):
        self.st["takes"] = False
        self.assertEqual(agent.tv_vol_set(60)["v"], 35)
        self.assertTrue(any("asked 60, now 35" in x for x in self.logs))

    def test_volume_sets_go_one_at_a_time_and_only_the_newest(self):
        # Dec 15 21:16 his drag sent sets a second apart; two pressing keys together overshot (asked 18, now 26)
        import threading as th
        busy = {"n": 0, "max": 0}; gate = th.Event(); real = agent.tv
        def tv(*a, t=40):
            if a[0] == "vol" and len(a) > 1:
                busy["n"] += 1; busy["max"] = max(busy["max"], busy["n"]); gate.wait(2); busy["n"] -= 1
            return real(*a, t=t)
        agent.tv = tv
        out = {}
        ts = [th.Thread(target=lambda n=n: out.__setitem__(n, agent.tv_vol_set(n))) for n in (18, 19, 20)]
        nap = self.real[3]   # the real sleep (the test's agent.time.sleep is a no-op)
        ts[0].start(); nap(0.2); ts[1].start(); nap(0.2); ts[2].start(); nap(0.2); gate.set()
        for x in ts: x.join(5)
        self.assertEqual(busy["max"], 1)
        self.assertEqual(out[19], "skip"); self.assertEqual(out[20]["v"], 20); self.assertEqual(self.st["vol"], 20)

    def test_no_answer_is_none(self):
        agent.tv = lambda *a, t=40: ""
        self.assertIsNone(agent.tv_vol_set(10))

class PlexGoesOn(unittest.TestCase):
    """Dec 15 he asked for what he was watching (as on the TV's home screen) and a tap that goes on from where he
    stopped. The TV doesn't give its «continue watching» to adb, so it is his Plex server's Continue Watching."""
    ITEMS = {"MediaContainer": {"Metadata": [
        {"ratingKey": "101", "type": "episode", "grandparentTitle": "The Bear", "parentIndex": 3, "index": 4, "title": "Violet",
         "duration": 1800000, "viewOffset": 756000, "grandparentThumb": "/library/metadata/100/thumb/1"},
        {"ratingKey": "202", "type": "movie", "title": "Dune: Part Two", "year": 2024, "duration": 9000000, "viewOffset": 4500000, "thumb": "/t/2"},
        {"ratingKey": "303", "type": "movie", "title": "Dune: Part Two", "year": 2024, "duration": 9000000, "viewOffset": 4500000, "thumb": "/t/3"}]}}   # the same film in a 2nd library
    def setUp(self):
        self.calls = []; self.playing = []; self.st = {"on": False, "focus": ""}
        def pg(base, path, t=10, method="GET", raw=False):
            self.calls.append((method, path))
            if raw: return b"\xff\xd8jpeg"
            if path.startswith("/hubs/continueWatching"): return json.dumps(self.ITEMS)
            if path.startswith("/playQueues"): return json.dumps({"MediaContainer": {"playQueueID": 77}})
            if path.startswith("/status/sessions"): return json.dumps({"MediaContainer": {"Metadata": [{"ratingKey": k} for k in self.playing]}})
            return "{}"
        def tv(*a, t=40):
            c = a[0]
            if c == "status": return "on" if self.st["on"] else "off (sleep)"
            if c == "on": self.st["on"] = True; return "TV is on"
            if c == "focus": return self.st["focus"]
            if c == "app": self.st["focus"] = a[1] + "/.Main"; return "opened"
            return ""
        self.sent = []
        def urlopen(req, timeout=0):
            u = req if isinstance(req, str) else req.full_url
            self.sent.append(u)
            if u.endswith(":32500/resources"): return type("R", (), {"read": lambda s: b'<MediaContainer><Player machineIdentifier="tvplex1" /></MediaContainer>'})()
            if "/player/playback/playMedia" in u: self.playing.append("101"); return type("R", (), {"read": lambda s: b"ok"})()
            raise OSError("no")
        self.real = (agent._plex_get, agent.tv, agent.urllib.request.urlopen, agent.cam_log, agent.diag, agent.time.sleep, dict(agent._plex), agent._clips_url)
        agent._plex_get = pg; agent.tv = tv; agent.urllib.request.urlopen = urlopen; self.logs = []
        agent.cam_log = self.logs.append; agent.diag = self.logs.append; agent.time.sleep = lambda s: None
        agent._plex.clear(); agent._plex.update(token="SECRETTOKEN", mid="srv1", base="http://127.0.0.1:32400"); agent._plex_thumbs.clear()
        agent._clips_url = lambda: "http://10.0.0.5:8973"
        self.tvip = "/data/tv_ip"; self.made = not os.path.exists(self.tvip)
        try:
            if self.made: os.makedirs("/data", exist_ok=True); open(self.tvip, "w").write("10.0.0.9")
        except OSError: self.skipTest("no /data here")
    def tearDown(self):
        (agent._plex_get, agent.tv, agent.urllib.request.urlopen, agent.cam_log, agent.diag, agent.time.sleep, p, agent._clips_url) = self.real
        agent._plex.clear(); agent._plex.update(p)
        if self.made: os.remove(self.tvip)

    def test_what_he_was_watching(self):
        r = agent.plex_recent()
        self.assertEqual([x["id"] for x in r], ["plex:101", "plex:202"])
        self.assertEqual((r[0]["title"], r[0]["sub"], r[0]["pct"], r[0]["offset"]), ("The Bear", "S3 · E4 · Violet", 42, 756000))
        self.assertEqual((r[1]["title"], r[1]["sub"], r[1]["pct"]), ("Dune: Part Two", "2024", 50))
        self.assertTrue(r[0]["img"].startswith("data:image/jpeg;base64,"))
        self.assertNotIn("SECRETTOKEN", json.dumps(r))

    def test_a_tap_turns_the_tv_on_and_goes_on_from_where_he_stopped(self):
        r = agent.plex_resume("101", 756000)
        self.assertIn("كمّل", r)
        play = [u for u in self.sent if "/player/playback/playMedia" in u][0]
        self.assertIn("offset=756000", play); self.assertIn("key=%2Flibrary%2Fmetadata%2F101", play); self.assertIn("containerKey=%2FplayQueues%2F77", play)
        self.assertTrue(self.st["on"])
        self.assertTrue(any("plex resume 101: playing" in x and "TV woken" in x for x in self.logs), self.logs)
        self.assertNotIn("SECRETTOKEN", " ".join(self.logs))

    def test_no_player_answer_opens_its_page(self):
        agent.urllib.request.urlopen = lambda req, timeout=0: (_ for _ in ()).throw(OSError("refused"))
        opened = []; real = agent.tv
        agent.tv = lambda *a, t=40: (opened.append(a), real(*a, t=t))[1]
        r = agent.plex_resume("202", 0)
        self.assertIn(("openuri", "plex://server://srv1/com.plexapp.plugins.library/library/metadata/202", "com.plexapp.android"), opened)
        self.assertIn("دوس تشغيل", r)   # its page, but nothing played: said so, not claimed

    def test_no_player_answer_its_link_then_play(self):
        # Dec 15 22:43 the TV's Plex app didn't answer on 32500: the app's own link to the item, then the remote's play
        agent.urllib.request.urlopen = lambda req, timeout=0: (_ for _ in ()).throw(OSError("refused"))
        keys = []; real = agent.tv
        def tv(*a, t=40):
            if a[0] == "key" and a[1] != "KEYCODE_WAKEUP": keys.append(a[1]); self.playing.append("101")
            return real(*a, t=t)
        agent.tv = tv
        self.assertIn("كمّل", agent.plex_resume("101", 756000))
        self.assertEqual(keys, ["KEYCODE_MEDIA_PLAY"])
        self.assertTrue(any("plex resume 101: playing (by link" in x for x in self.logs), self.logs)

    def test_no_plex_on_the_nas(self):
        agent._plex.clear(); agent._plex.update(looked=time.time())
        real = agent.PLEX_FILE; agent.PLEX_FILE = "/nonexistent/plex.json"
        try:
            self.assertEqual(agent.plex_recent(), [])
            self.assertIn("مش لاقي", agent.plex_resume("1"))
        finally: agent.PLEX_FILE = real


class HogReplies(Base):
    """He said Dec 15: «الردود المفروض تختلف علي حسب الرسايل». A usage call carries its own replies; «ده أنا» only
    quiets it, a reply that asks for something goes to Claude with the device and what it pulled (never the whole MAC)."""
    def setUp(self):
        super().setUp()
        self.jobs = []
        self.real = (agent.handle, agent.signing.verify)
        agent.handle = lambda p, *a: self.jobs.append(p)
        agent.signing.verify = lambda *a: True
        self.addCleanup(lambda: (setattr(agent, "handle", self.real[0]), setattr(agent.signing, "verify", self.real[1])))
    def _answer(self, rid, ans, dec):
        agent.hog_alerts[rid] = ("aa:bb:cc:dd:ee:01", "Tarek-S24", "Google (حاجات تانية) 66 ميجا")
        agent.on_answer({"id": rid, "answer": ans, "decision": dec})
        time.sleep(0.2)
    def test_its_me_only_quiets(self):
        self._answer("h-hog-1", "ده أنا، بحمّل حاجة", "approve")
        self.assertEqual(self.jobs, [])
        self.assertGreater(agent.hog_quiet["aa:bb:cc:dd:ee:01"], time.time() + 5 * 3600)
    def test_stop_it_goes_to_claude_with_the_device(self):
        self._answer("h-hog-2", "اوقف أكتر حاجة بتسحب عليه", "instructions")
        self.assertEqual(len(self.jobs), 1)
        self.assertIn("Tarek-S24", self.jobs[0]); self.assertIn("Google (حاجات تانية)", self.jobs[0]); self.assertIn("ماتقطعش النت عن الجهاز كله", self.jobs[0])
    def test_the_call_offers_them(self):
        self.assertEqual([r[0] for r in agent.HOG_REPLIES][:2], ["ده أنا، بحمّل حاجة", "اوقف أكتر حاجة بتسحب عليه"])


class Ffmpeg51(unittest.TestCase):
    """Dec 16 «مفيش صوت تماما من اي كاميرا»: the NAS has ffmpeg 5.1 (Debian 12), which refuses `ebur128=framelog=quiet`
    (newer only). Every loudness read failed, read as «the cameras sent no sound», and the split screens dropped the
    sound the cameras did send. Only options ffmpeg 5.1 knows."""
    def test_no_newer_only_options(self):
        src = open(os.path.join(os.path.dirname(__file__), "..", "agent.py"), encoding="utf-8").read()
        self.assertNotIn("framelog=quiet", src)
    def test_loudness_reads_a_real_sound(self):
        if not shutil.which("ffmpeg"): self.skipTest("no ffmpeg")
        d = tempfile.mkdtemp(); fp = os.path.join(d, "s.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "sine=f=440:sample_rate=16000", "-t", "4", "-af", "volume=-30dB",
                        "-c:a", "aac", "-ac", "1", fp], check=True)
        v, why = agent._loudness(fp)
        self.assertIsNotNone(v, why); self.assertLess(v, -20)


class TvLayers(unittest.TestCase):
    """Dec 16: Claude TV's tiles were 957x538 sRGB pictures (OpenGL), VLC's 1280x720 BT.709 video: the note says which."""
    def test_note(self):
        lay = ("D   - Output Layer 0xa(SurfaceView[com.claudecall.tv/com.claudecall.tv.LiveActivity](BLAST)#162 ::  forceClientComposition=false displayFrame=[0 542 1914 1618] sourceCrop=[0.000000 0.000000 957.000000 538.000000] bufferTransform=0 (0) dataspace=V0_SRGB (142671872)\n"
               "D   - Output Layer 0xb(SurfaceView[com.claudecall.tv/com.claudecall.tv.LiveActivity](BLAST)#162 ::  sourceCrop=[0.000000 0.000000 957.000000 538.000000] bufferTransform=0 (0) dataspace=V0_SRGB (142671872)\n"
               "D   - Output Layer 0xc(SurfaceView[org.videolan.vlc/org.videolan.vlc.gui.video.VideoPlayerActiv ::  sourceCrop=[0.000000 0.000000 1280.000000 720.000000] dataspace=V0_BT709 (281083904)\n")
        self.assertEqual(agent._layers_note(lay, "claudecall"), "957x538 V0_SRGB ×2")
        self.assertEqual(agent._layers_note(lay, "vlc"), "1280x720 V0_BT709")
        self.assertEqual(agent._layers_note("", "vlc"), "no video layer seen")


class UpdateTakesOnlyItsFiles(Base):
    """Dec 16 «ليه الناس ساحب من مايكروسوفت»: each update took the whole repo (58 MB with the APKs) twice."""
    def test_stage_downloads_only_what_changed(self):
        t = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, t, True)
        for k, v in {"SRC_CACHE": t + "/src", "SRC_STAGE": t + "/stage"}.items():
            self.addCleanup(setattr, agent, k, getattr(agent, k)); setattr(agent, k, v)
        here = os.path.join(os.path.dirname(__file__), "..")
        files = {"agent.py": b"print('a')\n", "tv.sh": b"#!/bin/sh\n", "Dockerfile": b"FROM x\n"}
        for n, b in files.items():   # the same hash git gives the file
            if n == "Dockerfile":
                h = subprocess.run(["git", "hash-object", "--stdin"], input=b, capture_output=True, cwd=here).stdout.decode().strip()
                self.assertEqual(agent._git_blob(b), h)
        got = []
        class R:
            def __init__(s, b): s.b = b
            def read(s): return s.b
        def fake(req, timeout=0):
            url = req.full_url if hasattr(req, "full_url") else req
            self.assertNotIn("codeload", url); self.assertNotIn("tar.gz", url)
            if "/contents/home-agent" in url:
                return R(json.dumps([{"name": n, "type": "file", "sha": agent._git_blob(b)} for n, b in files.items()]
                                    + [{"name": "tests", "type": "dir", "sha": "0" * 40}]).encode())
            got.append(url.rsplit("/", 1)[1]); return R(files[url.rsplit("/", 1)[1]])
        self.addCleanup(setattr, agent.urllib.request, "urlopen", agent.urllib.request.urlopen)
        agent.urllib.request.urlopen = fake
        self.assertEqual(agent._stage("a" * 40)[0], 3)
        self.assertEqual(sorted(got), sorted(files)); self.assertEqual(sorted(os.listdir(t + "/stage")), sorted(files))
        got.clear(); files["agent.py"] = b"print('b')\n"
        n, size = agent._stage("b" * 40)
        self.assertEqual(got, ["agent.py"]); self.assertEqual(size, len(files["agent.py"]))
        self.assertEqual(open(t + "/stage/agent.py", "rb").read(), files["agent.py"])

    def test_deploy_script_copies_the_stage_and_can_go_back(self):
        real_run = subprocess.run; sent = []
        def fake_run(cmd, input=None, **k):
            sent.append(input)
            class P: returncode = 0; stdout = stderr = ""
            return P()
        self.addCleanup(setattr, agent.subprocess, "run", agent.subprocess.run); agent.subprocess.run = fake_run
        for k in ("DEPLOYED", "UPDATE_LOG"):
            self.addCleanup(setattr, agent, k, getattr(agent, k)); setattr(agent, k, tempfile.mktemp())
        self.assertEqual(agent._deploy("b" * 40, "a" * 40), "")
        script = sent[0]
        self.assertIn("cp -R data/agent_stage/. .", script)
        # run it for real on a fake NAS folder (docker says the new one is up, then that it isn't)
        for up in ("running 0", "restarting 3"):
            d = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, d, True)
            os.makedirs(d + "/data/agent_stage"); os.makedirs(d + "/bin")
            open(d + "/agent.py", "w").write("old\n"); open(d + "/_version.py", "w").write('SHA = "old"\n')
            open(d + "/data/agent_stage/agent.py", "w").write("new\n"); open(d + "/data/agent_stage/tv.sh", "w").write("tv\n")
            open(d + "/data/agent_stage/.dockerignore", "w").write("new\n"); open(d + "/.dockerignore", "w").write("old\n")
            open(d + "/bin/docker", "w").write(f"#!/bin/sh\n[ \"$1\" = inspect ] && echo {up}\nexit 0\n"); os.chmod(d + "/bin/docker", 0o755)
            open(d + "/bin/sleep", "w").write("#!/bin/sh\nexit 0\n"); os.chmod(d + "/bin/sleep", 0o755)
            open(d + "/bin/curl", "w").write(f"#!/bin/sh\ntouch {d}/curled\nexit 1\n"); os.chmod(d + "/bin/curl", 0o755)
            s = script.replace("/volume1/docker/claude-home", d).replace("export PATH=$PATH:", f"export PATH={d}/bin:$PATH:")
            r = real_run(["sh", "-c", s], capture_output=True, text=True, timeout=30)
            self.assertFalse(os.path.exists(d + "/curled"), "the whole repo was downloaded")
            if up == "running 0":
                self.assertEqual(open(d + "/agent.py").read(), "new\n"); self.assertTrue(os.path.exists(d + "/tv.sh"))
                self.assertEqual(open(d + "/.dockerignore").read(), "new\n")
                self.assertIn("b" * 40, open(d + "/_version.py").read())
            else:
                self.assertEqual(open(d + "/agent.py").read(), "old\n", r.stdout + r.stderr)
                self.assertEqual(open(d + "/.dockerignore").read(), "old\n")
                self.assertIn("a" * 40, open(d + "/_version.py").read())


class WhasyncGuard(Base):
    """Dec 16: whasync retried a failed sync every 4 min all day, pulling the Google contacts each time."""
    def setUp(self):
        super().setUp()
        self.t = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, self.t, True)
        self.addCleanup(setattr, agent, "WHASYNC_GUARD", agent.WHASYNC_GUARD); agent.WHASYNC_GUARD = self.t + "/g.json"
        for k in ("diag", "problem", "problem_ok"):
            self.addCleanup(setattr, agent, k, getattr(agent, k)); setattr(agent, k, lambda *a, **kw: None)
        self.cmds = []; self.logs = "7\n0\n"
        self.sh = lambda c: (self.cmds.append(c), self.logs if "logs" in c else "")[1]

    def test_restart_twice_then_stop_till_its_run_then_start(self):
        t0 = time.mktime((2026, 12, 16, 10, 0, 0, 0, 0, -1))
        self.assertEqual(agent.whasync_guard(t0, self.sh), "restart")
        self.assertEqual(agent.whasync_guard(t0 + 600, self.sh), "")          # not again within the hour
        self.assertEqual(agent.whasync_guard(t0 + 3700, self.sh), "restart")
        self.assertEqual(agent.whasync_guard(t0 + 7400, self.sh), "stop")
        self.assertTrue(any("docker stop" in c for c in self.cmds))
        self.assertEqual(agent.whasync_guard(t0 + 8000, self.sh), "")          # stopped: nothing
        start = time.mktime((2026, 12, 17, 3, 20, 0, 0, 0, -1))
        self.assertEqual(agent.whasync_guard(start - 60, self.sh), "")
        self.assertEqual(agent.whasync_guard(start + 60, self.sh), "start")
        self.assertTrue(any("docker start whasync" in c for c in self.cmds))

    def test_a_run_done_or_few_failures_leave_it(self):
        t0 = time.mktime((2026, 12, 16, 10, 0, 0, 0, 0, -1))
        self.logs = "4\n1\n"; self.assertEqual(agent.whasync_guard(t0, self.sh), "")
        self.logs = "2\n0\n"; self.assertEqual(agent.whasync_guard(t0, self.sh), "")
        self.logs = ""; self.assertEqual(agent.whasync_guard(t0, self.sh), "")   # the NAS didn't answer
        self.assertFalse(any("restart" in c or "stop" in c for c in self.cmds))


class GithubByName(Base):
    """Dec 16 «github يظهر باسمه مش مايكروسوفت»."""
    def test_past_days_move_to_github(self):
        t = tempfile.mkdtemp(); self.addCleanup(shutil.rmtree, t, True)
        for k, v in {"USAGE_NAMES": t + "/u.json", "diag": lambda *a: None, "_in_github": lambda ip: ip == "20.26.156.216"}.items():
            self.addCleanup(setattr, agent, k, getattr(agent, k)); setattr(agent, k, v)
        mark = "/data/gh_relabel_1216"
        if os.path.exists(mark): self.skipTest("ran on this machine")
        orig = agent.open if hasattr(agent, "open") else None
        json.dump({"days": {"2026-12-15": {"m": {"Microsoft (حاجات تانية)": 900, "Claude": 5}}},
                   "gip": {"2026-12-15": {"m": {"20.26.156.216": 800, "52.1.1.1": 100}}}}, open(t + "/u.json", "w"))
        real_open = open
        def fake_open(f, *a, **k): return real_open(t + "/mark" if f == mark else f, *a, **k)
        agent.open = fake_open; self.addCleanup(delattr, agent, "open")
        agent.github_relabel_once()
        u = json.load(real_open(t + "/u.json"))
        self.assertEqual(u["days"]["2026-12-15"]["m"], {"Microsoft (حاجات تانية)": 100, "Claude": 5, "GitHub": 800})
        self.assertNotIn("20.26.156.216", u["gip"]["2026-12-15"]["m"])


class OneCallPerId(Base):
    """Dec 16: the power call rang twice (each retry kept for the phone with a new id)."""
    def test_same_call_kept_once(self):
        import ntfy
        ntfy.OUTBOX["q"].clear(); self.addCleanup(ntfy.OUTBOX["q"].clear)
        for _ in range(3): ntfy.keep("q", {"id": "h-pwr-1", "question": "x"})
        ntfy.keep("q", {"id": "h-pwr-2", "question": "y"})
        self.assertEqual([m["m"]["id"] for m in ntfy.kept("q", 0)], ["h-pwr-1", "h-pwr-2"])
        ntfy.OUTBOX["st"].clear(); self.addCleanup(ntfy.OUTBOX["st"].clear)
        for _ in range(2): ntfy.keep("st", {"id": "c-1"})
        self.assertEqual(len(ntfy.kept("st", 0)), 2)

    def test_power_call_one_id_for_every_try(self):
        src = open(os.path.join(os.path.dirname(__file__), "..", "agent.py"), encoding="utf-8").read()
        body = src[src.index("def power_flow"):src.index("def watch_power")]
        self.assertIn('"id": pid', body); self.assertNotIn('"id": "h-pwr-" + uuid', body)


class LgTvProbe(Base):
    """Dec 18: a read-only look at the owner's LG 47LA7400 (NetCast). It must find open ports, read the UPnP
    description from an SSDP LOCATION, hit the legacy UDAP API only when 8080 answers, and never need the net
    when the TV is off (it says so plainly). It must send nothing that changes the TV."""
    def setUp(self):
        super().setUp(); agent.LGTV_IP_FILE = os.path.join(self.d, "lgtv_ip")

    def test_scan_ports_sees_a_listening_port(self):
        srv = agent.socket.socket(); srv.bind(("127.0.0.1", 0)); srv.listen(1); port = srv.getsockname()[1]
        try:
            closed = port + 1
            found = agent._scan_ports("127.0.0.1", [port, closed], t=0.6)
            self.assertIn(port, found); self.assertNotIn(closed, found)
        finally: srv.close()

    def test_off_network_says_so(self):
        with mock.patch.object(agent, "_net_view", return_value=[]), mock.patch.object(agent, "_ssdp", return_value=[]):
            r = agent.lgtv_probe()
        self.assertEqual(r["mac"], agent.LGTV_MAC.upper())
        self.assertFalse(r.get("ip")); self.assertIn("note", r); self.assertNotIn("ports", r)

    def test_reads_upnp_and_udap_without_changing_the_tv(self):
        ssdp = [{"from": "10.0.1.9", "raw": "HTTP/1.1 200 OK\r\nLOCATION: http://10.0.1.9:1880/udap.xml\r\nSERVER: LG NetCast\r\n\r\n"}]
        peeks = {}
        def fake_peek(url, t=4):
            peeks[url] = True
            if url.endswith("udap.xml"): return 200, "<root><device><modelName>47LA7400-TC</modelName></device></root>"
            return 401, ""   # UDAP data without pairing: present but unauthorized
        with mock.patch.object(agent, "_net_view", return_value=[{"mac": agent.LGTV_MAC, "ip": "10.0.1.9"}]), \
             mock.patch.object(agent, "_up", return_value=True), \
             mock.patch.object(agent, "_scan_ports", return_value=[8080, 1900]), \
             mock.patch.object(agent, "_ssdp", return_value=ssdp), \
             mock.patch.object(agent, "_http_peek", side_effect=fake_peek):
            r = agent.lgtv_probe()
        self.assertEqual(r["ip"], "10.0.1.9")
        self.assertIn(8080, r["ports"])
        self.assertIn("http://10.0.1.9:1880/udap.xml", r["upnp_desc"])
        self.assertIn("47LA7400", r["upnp_desc"]["http://10.0.1.9:1880/udap.xml"]["xml"])
        self.assertTrue(any("volume_info" in p for p in r["udap"]))   # queried the control API
        with open(agent.LGTV_IP_FILE) as fh: self.assertEqual(fh.read().strip(), "10.0.1.9")   # IP remembered
        self.assertTrue(all("pairing" not in u for u in peeks))   # never asked for a pairing key (no popup on his screen)

    def test_dlna_when_the_tv_is_off_says_so_and_never_crashes(self):
        # TV off → no AV/RC control URL. urllib raises on an empty url, so the verbs must not hand it one (Dec 18 fix).
        with mock.patch.object(agent, "_lgtv_ip", return_value="10.0.3.200"), \
             mock.patch.object(agent, "_lgtv_dlna_urls", return_value={"av": "", "rc": "", "ip": "10.0.3.200", "at": 0}):
            self.assertEqual(json.loads(agent.lgtv_state())["state"], "off_or_unreachable")
            for v in ("stop", "pause", "resume", "vol 20"):
                r = agent.lgtv_cmd(v)
                self.assertNotIn("None", r); self.assertIn("مفيش عنوان", r)   # clean "TV off" line, no bare None, no raise


class LgTvDlna(Base):
    """Dec 18: the LG TV is a DLNA MediaRenderer (NetCast 4.0 DMRplus). The NAS pushes it a video URL and drives
    play / volume over UPnP SOAP. These check the command without touching the network."""
    def setUp(self):
        super().setUp()
        self.calls = []
        def fake_soap(url, service, action, args, t=8):
            self.calls.append({"url": url, "service": service, "action": action, "args": dict(args)})
            if action == "GetTransportInfo": return 200, "<CurrentTransportState>PLAYING</CurrentTransportState>"
            if action == "GetVolume": return 200, "<CurrentVolume>12</CurrentVolume>"
            return 200, ""
        self._soap_p = mock.patch.object(agent, "_soap", side_effect=fake_soap); self._soap_p.start()
        self._urls_p = mock.patch.object(agent, "_lgtv_dlna_urls", return_value={"av": "http://tv:1521/AV", "rc": "http://tv:1521/RC"}); self._urls_p.start()
    def tearDown(self):
        self._soap_p.stop(); self._urls_p.stop()

    def test_ip_resolved_by_mac_then_name(self):
        with mock.patch.object(agent, "_net_view", return_value=[{"mac": "10:08:c1:50:31:29", "ip": "10.0.3.200", "on": True}]):
            self.assertEqual(agent._lgtv_ip(), "10.0.3.200")
        with mock.patch.object(agent, "_net_view", return_value=[{"mac": "aa:bb", "name": "LG-TV", "ip": "10.0.3.5", "on": True}]):
            self.assertEqual(agent._lgtv_ip(), "10.0.3.5")
        self.assertEqual(agent._lgtv_ip("10.0.9.9"), "10.0.9.9")   # explicit override wins

    def test_play_sets_uri_then_plays_with_the_url(self):
        with mock.patch.object(agent, "_lgtv_ip", return_value="10.0.3.200"):
            r = agent.lgtv_play("http://nas:8973/clip.mp4", "كليب")
        self.assertIn("✓", r)
        acts = [c["action"] for c in self.calls]
        self.assertEqual(acts[:2], ["SetAVTransportURI", "Play"])
        seturi = self.calls[0]
        self.assertEqual(seturi["url"], "http://tv:1521/AV")
        self.assertIn("http://nas:8973/clip.mp4", seturi["args"]["CurrentURI"])
        self.assertIn("DIDL-Lite", seturi["args"]["CurrentURIMetaData"])   # metadata sent (LG often needs it)

    def test_clip_pushes_last_clip_url(self):
        with mock.patch.object(agent, "_lgtv_ip", return_value="10.0.3.200"), \
             mock.patch.object(agent, "_last_clip", return_value={"name": "mix-abc.mp4", "t": "x"}), \
             mock.patch.object(agent, "lan_ip", return_value="10.0.3.123"):
            r = agent.lgtv_cmd("clip")
        self.assertIn("✓", r)
        self.assertIn(f":{agent.FACE_PORT}/mix-abc.mp4", self.calls[0]["args"]["CurrentURI"])

    def test_volume_and_state(self):
        with mock.patch.object(agent, "_lgtv_ip", return_value="10.0.3.200"):
            self.assertIn("30", agent.lgtv_cmd("vol 30"))
            st = json.loads(agent.lgtv_state())
        vol = next(c for c in self.calls if c["action"] == "SetVolume")
        self.assertEqual(vol["args"]["DesiredVolume"], 30); self.assertEqual(vol["service"], agent.RC_SVC)
        self.assertEqual(st["state"], "PLAYING"); self.assertEqual(st["volume"], "12")


class LgTvDlnaDiscovery(Base):
    """Dec 18: NetCast serves its UPnP device description on a port that changes between boots (seen :1521, then
    :1717 / :1807), so the AVTransport / RenderingControl control URLs are discovered from the SSDP LOCATION, never
    hardcoded. Before this, :1521 was assumed and casting / volume broke the moment the TV rebooted onto another port."""
    DESC = ('<?xml version="1.0"?><root xmlns="urn:schemas-upnp-org:device-1-0"><device>'
            '<friendlyName>LG TV</friendlyName><serviceList>'
            '<service><serviceType>urn:schemas-upnp-org:service:AVTransport:1</serviceType>'
            '<controlURL>/udap/api/AVTransport/control</controlURL></service>'
            '<service><serviceType>urn:schemas-upnp-org:service:RenderingControl:1</serviceType>'
            '<controlURL>RenderingControl/control</controlURL></service>'
            '<service><serviceType>urn:schemas-upnp-org:service:ConnectionManager:1</serviceType>'
            '<controlURL>/cm/control</controlURL></service></serviceList></device></root>')

    def setUp(self):
        super().setUp(); agent._LGTV_DLNA.update({"at": 0, "ip": "", "av": "", "rc": ""})

    def test_services_from_makes_relative_urls_absolute(self):
        av, rc = agent._dlna_services_from(self.DESC, "http://10.0.3.200:1807")
        self.assertEqual(av, "http://10.0.3.200:1807/udap/api/AVTransport/control")   # leading slash kept once
        self.assertEqual(rc, "http://10.0.3.200:1807/RenderingControl/control")       # no slash → one added

    def test_services_from_keeps_an_absolute_control_url(self):
        xml = ("<root><serviceList><service><serviceType>urn:schemas-upnp-org:service:AVTransport:1</serviceType>"
               "<controlURL>http://10.0.3.200:9999/AV</controlURL></service></serviceList></root>")
        av, rc = agent._dlna_services_from(xml, "http://10.0.3.200:1807")
        self.assertEqual(av, "http://10.0.3.200:9999/AV"); self.assertEqual(rc, "")   # absolute kept as-is; no RC present

    def test_services_from_ignores_empty_or_missing(self):
        xml = ("<root><service><serviceType>urn:schemas-upnp-org:service:AVTransport:1</serviceType>"
               "<controlURL></controlURL></service>"                     # empty controlURL → skipped
               "<service><controlURL>/x/control</controlURL></service></root>")   # no serviceType → skipped
        self.assertEqual(agent._dlna_services_from(xml, "http://tv:1"), ("", ""))

    def test_urls_discovered_from_the_ssdp_location_port(self):
        ssdp = [{"from": "10.0.3.200", "raw": "HTTP/1.1 200 OK\r\nLOCATION: http://10.0.3.200:1807/udap_dmr.xml\r\n\r\n"}]
        peeks = []
        def fake_peek(url, t=4, n=3000): peeks.append((url, n)); return 200, self.DESC
        with mock.patch.object(agent, "_ssdp", return_value=ssdp), \
             mock.patch.object(agent, "_http_peek", side_effect=fake_peek):
            u = agent._lgtv_dlna_urls("10.0.3.200")
        self.assertEqual(u["av"], "http://10.0.3.200:1807/udap/api/AVTransport/control")   # :1807, not the old :1521
        self.assertEqual(u["rc"], "http://10.0.3.200:1807/RenderingControl/control")
        self.assertEqual(peeks[0][0], "http://10.0.3.200:1807/udap_dmr.xml")   # fetched the LOCATION itself
        self.assertGreaterEqual(peeks[0][1], 20000)   # read enough bytes to reach the service list (desc > a quick peek)

    def test_falls_back_to_1521_when_no_ssdp_answer(self):
        with mock.patch.object(agent, "_ssdp", return_value=[]), \
             mock.patch.object(agent, "_http_peek", return_value=(200, self.DESC)) as hp:
            u = agent._lgtv_dlna_urls("10.0.3.200")
        self.assertIn(":1521/", hp.call_args[0][0])                       # last-resort default port tried
        self.assertTrue(u["av"].startswith("http://10.0.3.200:1521/"))

    def test_result_is_cached_for_ten_minutes(self):
        ssdp = [{"from": "10.0.3.200", "raw": "LOCATION: http://10.0.3.200:1807/d.xml\r\n"}]
        with mock.patch.object(agent, "_ssdp", return_value=ssdp) as ss, \
             mock.patch.object(agent, "_http_peek", return_value=(200, self.DESC)):
            agent._lgtv_dlna_urls("10.0.3.200"); agent._lgtv_dlna_urls("10.0.3.200")   # twice in a row
        self.assertEqual(ss.call_count, 1)   # the second is served from cache: no fresh SSDP / fetch


class LgTvAct(Base):
    """Dec 18: the «LG TV» tile's buttons each send `devices act what=lgtv` with a verb (v); the NAS routes it through
    lgtv_cmd. «صوت أوطى / أعلى» are relative: read the volume now over DLNA, then nudge it ±4 (NetCast has no step verb)."""
    def setUp(self):
        super().setUp(); self.cmds = []
        self._orig = (agent.lgtv_cmd, agent.lgtv_state, agent.lgtv_volume, agent.devices_state)
        agent.lgtv_cmd = lambda c: (self.cmds.append(c) or "✓ " + c)
        agent.devices_state = lambda: {"ok": 1}
    def tearDown(self):
        agent.lgtv_cmd, agent.lgtv_state, agent.lgtv_volume, agent.devices_state = self._orig
    def act(self, **extra):
        agent.devices({"id": "r1", "command": json.dumps({"op": "act", "what": "lgtv", **extra})})
        return [a for a in self.pub if a and a[0] == "st"][-1][1]

    def test_a_verb_is_routed_through_lgtv_cmd(self):
        st = self.act(v="browser")
        self.assertEqual(self.cmds, ["browser"]); self.assertIn("browser", st["result"]); self.assertIn("ok", st["state"])
    def test_a_verb_with_an_argument(self):
        self.act(v="autolaunch", arg="on"); self.assertEqual(self.cmds, ["autolaunch on"])
    def test_default_verb_is_state(self):
        self.act(); self.assertEqual(self.cmds, ["state"])   # no v → ask the TV's state
    def test_volume_up_reads_then_nudges_by_four(self):
        agent.lgtv_state = lambda: json.dumps({"state": "PLAYING", "volume": 12})
        got = []; agent.lgtv_volume = lambda v: (got.append(v) or f"الصوت {v} ✓")
        st = self.act(v="vol_up")
        self.assertEqual(got, [16]); self.assertIn("16", st["result"]); self.assertEqual(self.cmds, [])   # not via lgtv_cmd
    def test_volume_down_with_no_known_volume_treats_it_as_zero(self):
        agent.lgtv_state = lambda: json.dumps({"state": "off_or_unreachable"})   # no volume key (TV off)
        got = []; agent.lgtv_volume = lambda v: (got.append(v) or "x")
        self.act(v="vol_down"); self.assertEqual(got, [-4])   # 0 - 4, never a crash


class LgTvPortal(Base):
    """Dec 18: the portal the LG TV's 2012 browser opens over plain HTTP on the LAN (the home page + live camera JPEGs).
    It is served only on the LAN face, never on the outside door, and a camera name can't escape the snapshot folder."""
    @classmethod
    def setUpClass(cls):
        import socket, threading
        cls.old = (agent.FACE_PORT, agent.OUT_PORT, agent.CLIPS)
        s = socket.socket(); s.bind(("127.0.0.1", 0)); cls.port = s.getsockname()[1]; s.close()
        s = socket.socket(); s.bind(("127.0.0.1", 0)); cls.oport = s.getsockname()[1]; s.close()
        agent.FACE_PORT, agent.OUT_PORT, agent.CLIPS = cls.port, cls.oport, tempfile.mkdtemp()
        threading.Thread(target=agent.serve_clips, daemon=True).start()
        threading.Thread(target=agent.serve_clips, args=(True,), daemon=True).start()
        time.sleep(0.5)
    @classmethod
    def tearDownClass(cls):
        agent.FACE_PORT, agent.OUT_PORT, agent.CLIPS = cls.old
    def get(self, p, port=None):
        import urllib.request, urllib.error
        try:
            r = urllib.request.urlopen(f"http://127.0.0.1:{port or self.port}{p}", timeout=5)
            return r.status, r.read(), r.headers.get("Content-Type", "")
        except urllib.error.HTTPError as e: return e.code, e.read(), e.headers.get("Content-Type", "")
    def test_home_page_served_on_the_lan(self):
        for path in ("/tv", "/"):   # "/" too, so the TV address can be just <nas>:<port>
            code, b, ct = self.get(path)
            self.assertEqual(code, 200, path); self.assertIn("text/html", ct)
            self.assertIn("البيت".encode(), b); self.assertIn(b"XMLHttpRequest", b)   # the ES5 page the 2012 browser needs
    def test_camera_list(self):
        with mock.patch.object(agent, "_portal_cams", return_value=[{"name": "Cam2", "label": "البوابة"}]):
            code, b, ct = self.get("/cams.json")
        self.assertEqual(code, 200); self.assertEqual(json.loads(b)["cams"][0]["name"], "Cam2")
    def test_a_live_jpeg_then_503_when_none_yet(self):
        jpg = os.path.join(agent.CLIPS, "frame.jpg"); open(jpg, "wb").write(b"\xff\xd8\xff\xe0JPG\xff\xd9")
        with mock.patch.object(agent, "_cam_jpeg", return_value=jpg):
            code, b, ct = self.get("/cam/Cam2.jpg")
        self.assertEqual(code, 200); self.assertIn("image/jpeg", ct); self.assertTrue(b.startswith(b"\xff\xd8"))
        with mock.patch.object(agent, "_cam_jpeg", return_value=None):
            self.assertEqual(self.get("/cam/Cam2.jpg")[0], 503)
    def test_the_outside_door_never_serves_the_portal(self):
        for p in ("/tv", "/cams.json", "/cam/Cam2.jpg"):
            self.assertEqual(self.get(p, self.oport)[0], 404)
    def test_a_camera_name_cannot_escape_the_folder(self):
        with mock.patch.object(agent, "_ring_segs", return_value=[]), mock.patch.object(agent, "_cam_rtsp", return_value=""):
            self.assertIsNone(agent._cam_jpeg("../../etc/passwd"))   # no source + name stripped to letters/digits → nothing


class LgTvStream(Base):
    """Dec 18: the live dashboard — the NAS composites the cameras (smooth video) into a modern frame with ffmpeg and
    streams it to the TV's browser. LAN face only; the frame comes from RAM; the remote's keys switch the layout."""
    @classmethod
    def setUpClass(cls):
        import socket, threading
        cls.old = (agent.FACE_PORT, agent.OUT_PORT, agent.CLIPS)
        s = socket.socket(); s.bind(("127.0.0.1", 0)); cls.port = s.getsockname()[1]; s.close()
        s = socket.socket(); s.bind(("127.0.0.1", 0)); cls.oport = s.getsockname()[1]; s.close()
        agent.FACE_PORT, agent.OUT_PORT, agent.CLIPS = cls.port, cls.oport, tempfile.mkdtemp()
        threading.Thread(target=agent.serve_clips, daemon=True).start()
        threading.Thread(target=agent.serve_clips, args=(True,), daemon=True).start()
        time.sleep(0.5)
    @classmethod
    def tearDownClass(cls):
        agent.FACE_PORT, agent.OUT_PORT, agent.CLIPS = cls.old
    def req(self, p, port=None, method="GET"):
        import urllib.request, urllib.error
        r = urllib.request.Request(f"http://127.0.0.1:{port or self.port}{p}", method=method)
        try:
            resp = urllib.request.urlopen(r, timeout=5)
            return resp.status, resp.read(), resp.headers.get("Content-Type", "")
        except urllib.error.HTTPError as e: return e.code, e.read(), e.headers.get("Content-Type", "")

    def test_the_page_is_served_on_the_lan(self):
        code, b, ct = self.req("/tv2")
        self.assertEqual(code, 200); self.assertIn("text/html", ct)
        self.assertIn("البيت".encode(), b); self.assertIn(b"/tv2/frame.jpg", b); self.assertIn(b"XMLHttpRequest", b)
    def test_cams_json_only_cameras_with_rtsp_and_the_layout(self):
        cams = [{"name": "Cam2", "label": "البوابة"}, {"name": "Cam9", "label": "بدون بث"}]
        with mock.patch.object(agent, "_portal_cams", return_value=cams), \
             mock.patch.object(agent, "_cam_rtsp", side_effect=lambda n: "rtsp://x/1" if n == "Cam2" else ""):
            code, b, ct = self.req("/tv2/cams.json")
        j = json.loads(b)
        self.assertEqual(code, 200)
        self.assertEqual([c["name"] for c in j["cams"]], ["Cam2"])   # Cam9 has no stream → not shown
        self.assertEqual(len(j["grid"]), 1); self.assertEqual(len(j["full"]), 4)
    def test_frame_is_503_until_a_frame_exists_then_200(self):
        agent._tv_hub.latest, agent._tv_hub.seq = b"", 0
        self.assertEqual(self.req("/tv2/frame.jpg")[0], 503)
        agent._tv_hub.latest, agent._tv_hub.seq = b"\xff\xd8\xff\xe0JPG\xff\xd9", 1
        code, b, ct = self.req("/tv2/frame.jpg")
        self.assertEqual(code, 200); self.assertIn("image/jpeg", ct); self.assertTrue(b.startswith(b"\xff\xd8"))
        agent._tv_hub.latest, agent._tv_hub.seq = b"", 0
    def test_a_remote_key_switches_the_layout(self):
        self.req("/tv2/view?v=full&cam=Cam2", method="POST")
        self.assertEqual(agent._tv_hub.want, ("full", "Cam2"))
        self.req("/tv2/view?v=grid", method="POST")
        self.assertEqual(agent._tv_hub.want, ("grid", ""))
    def test_the_outside_door_never_serves_the_dashboard(self):
        for p in ("/tv2", "/tv2/cams.json", "/tv2/frame.jpg"):
            self.assertEqual(self.req(p, self.oport)[0], 404)
        self.assertEqual(self.req("/tv2/view?v=grid", self.oport, "POST")[0], 404)

    def test_layout_maths_and_filter(self):
        self.assertEqual(len(tv_stream.grid_rects(1)), 1)
        self.assertEqual(len(tv_stream.grid_rects(3)), 3)
        for n in (1, 2, 3, 4):
            rects = tv_stream.grid_rects(n)
            for (x, y, w, h) in rects:   # every window fits on the 1280x720 screen
                self.assertTrue(0 <= x and 0 <= y and x + w <= 1280 and y + h <= 720, (n, x, y, w, h))
            fc = tv_stream.overlay_filter(n)
            self.assertIn("overlay", fc); self.assertIn("[%d:v]" % (n + 1), fc)   # the chrome input is overlaid last
    def test_chrome_png_bytes_exist_for_each_layout(self):
        for n in (1, 2, 3, 4):
            png = tv_stream.chrome_png(n)
            self.assertTrue(png.startswith(b"\x89PNG"), n)   # a real PNG rode along in tv_assets.py


class LgTvUdap(Base):
    """Dec 18: the one-time pairing (a 6-digit key shown on the TV, kept on the NAS only) then remote keys and launching
    the built-in browser (which opens on its home page = the portal). The key is never asked for in chat."""
    def setUp(self):
        super().setUp()
        agent.LGTV_KEY_FILE = os.path.join(self.d, "lgtv_key")
        agent.LGTV_AUTOLAUNCH_FILE = os.path.join(self.d, "lgtv_autolaunch")
        agent.LGTV_IP_FILE = os.path.join(self.d, "lgtv_ip")
        agent._LGTV_UDAP.update({"ip": "", "at": 0})
        self.posts = []
    def fake_post(self, ip, path, body, t=6):
        self.posts.append({"ip": ip, "path": path, "body": body}); return 200, ""
    def test_show_key_then_pair_saves_the_key(self):
        with mock.patch.object(agent, "_lgtv_ip", return_value="10.0.3.200"), \
             mock.patch.object(agent, "_udap_post", side_effect=self.fake_post):
            r1 = agent.lgtv_cmd("pair")
            self.assertIn("كود", r1); self.assertIn("showKey", self.posts[0]["body"])
            r2 = agent.lgtv_cmd("pair 123456")
        self.assertIn("✓", r2); self.assertEqual(open(agent.LGTV_KEY_FILE).read(), "123456")
        self.assertIn("hello", self.posts[1]["body"]); self.assertIn("123456", self.posts[1]["body"])
    def test_a_bad_key_is_refused(self):
        with mock.patch.object(agent, "_lgtv_ip", return_value="10.0.3.200"), \
             mock.patch.object(agent, "_udap_post", side_effect=self.fake_post):
            self.assertIn("٦ أرقام", agent.lgtv_cmd("pair 12"))
        self.assertFalse(os.path.exists(agent.LGTV_KEY_FILE))
    def test_commands_need_pairing_first(self):
        with mock.patch.object(agent, "_lgtv_ip", return_value="10.0.3.200"):
            self.assertIn("pair", agent.lgtv_cmd("key 13"))   # no key saved yet → told to pair
    def test_key_press_sends_handlekeyinput(self):
        open(agent.LGTV_KEY_FILE, "w").write("123456")
        with mock.patch.object(agent, "_lgtv_ip", return_value="10.0.3.200"), \
             mock.patch.object(agent, "_udap_hello", return_value=(200, "")), \
             mock.patch.object(agent, "_udap_post", side_effect=self.fake_post):
            self.assertIn("✓", agent.lgtv_cmd("key 13"))
        k = next(p for p in self.posts if "HandleKeyInput" in p["body"])
        self.assertIn("<value>13</value>", k["body"])
    def test_browser_launches_the_found_browser_app(self):
        open(agent.LGTV_KEY_FILE, "w").write("123456")
        apps = [{"auid": "z.game", "name": "Game"}, {"auid": "bid.browser", "name": "Internet"}]
        with mock.patch.object(agent, "_lgtv_ip", return_value="10.0.3.200"), \
             mock.patch.object(agent, "_udap_hello", return_value=(200, "")), \
             mock.patch.object(agent, "_udap_apps", return_value=apps), \
             mock.patch.object(agent, "_udap_post", side_effect=self.fake_post):
            r = agent.lgtv_cmd("browser")
        self.assertIn("✓", r)
        ex = next(p for p in self.posts if "AppExecute" in p["body"])
        self.assertIn("bid.browser", ex["body"]); self.assertIn("Internet", ex["body"])
    def test_autolaunch_needs_pairing_then_toggles(self):
        with mock.patch.object(agent, "_lgtv_ip", return_value="10.0.3.200"):
            self.assertIn("pair", agent.lgtv_cmd("autolaunch on")); self.assertFalse(agent._lgtv_autolaunch_on())
            open(agent.LGTV_KEY_FILE, "w").write("123456")
            self.assertIn("✓", agent.lgtv_cmd("autolaunch on")); self.assertTrue(agent._lgtv_autolaunch_on())
            agent.lgtv_cmd("autolaunch off"); self.assertFalse(agent._lgtv_autolaunch_on())
    def test_url_tells_him_the_portal_address(self):
        with mock.patch.object(agent, "_lgtv_ip", return_value="10.0.3.200"), \
             mock.patch.object(agent, "lan_ip", return_value="10.0.3.123"):
            self.assertIn(f"10.0.3.123:{agent.FACE_PORT}/tv", agent.lgtv_cmd("url"))


class PhotosScreensaver(Base):
    """Dec 18: the local photo screensaver on the Haier TV, fed from the UGREEN Photos album on the NAS. The TV gets
    only ids + a folder caption (base path + filename stripped), never a full path; the version changes with the album."""
    def setUp(self):
        super().setUp()
        agent.PHOTOS_DIR = "/vol/Photos"; agent.PHOTOS_CACHE = os.path.join(self.d, "pc")
        agent.PHOTOS_BAD = os.path.join(self.d, "bad.json"); agent._photos_bad = set()
        agent.PHOTOS_MANIFEST = os.path.join(self.d, "list.json")
        agent._photos_tv["why_logged"] = 0.0
        agent.PHOTOS_HIDDEN = os.path.join(self.d, "hidden.json"); agent._photos_hidden = set()
        agent._photos = {"v": "", "at": 0.0, "items": [], "by_id": {}}
        agent._weather.update(at=0.0, t="", icon="")   # no weather in the tests unless a test sets it

    def test_caption_is_the_folder_base_and_filename_stripped(self):
        # Dec 18: a leading date is split onto its own line (date, then the name) for the two-line caption
        self.assertEqual(agent._photos_folder("2013-08-08 My Wedding/IMG_1.jpg"), "2013-08-08\nMy Wedding")
        self.assertEqual(agent._photos_folder("a/b/c.jpg"), "a/b")   # nested, no date: the relative folder path
        self.assertEqual(agent._photos_folder("loose.jpg"), "")      # right in the root: no caption

    def _scan(self, listing):
        with mock.patch.object(agent.subprocess, "run", return_value=mock.Mock(stdout=listing, stderr="", returncode=0)), \
             mock.patch.object(agent, "_photos_root", return_value=agent.PHOTOS_DIR):
            agent._photos_scan()

    def test_the_album_follows_him_to_memories(self):
        # Dec 26 he moved every photo to the shared folder «memories»
        self.assertIn("-iname memories", agent.PHOTOS_ROOTS_FIND)
        with mock.patch.object(agent.subprocess, "run", return_value=mock.Mock(stdout="/volume1/memories\n")), \
             mock.patch.object(agent, "cam_log"):
            self.assertEqual(agent._photos_root(), "/volume1/memories")
        with mock.patch.object(agent.subprocess, "run", return_value=mock.Mock(stdout="")):
            self.assertEqual(agent._photos_root(), "/volume1/memories")   # no answer: keep the last one
        agent.PHOTOS_DIR = "/vol/Photos"

    def test_an_empty_album_after_a_power_cut_is_read_again_soon(self):
        # Dec 24: the first scan found 0 photos (HDDs not mounted yet) and the next one was an hour away
        self.assertEqual([agent._photos_wait(n) for n in (0, 1, 2, 3, 7, 50)], [3600, 60, 120, 240, 3600, 3600])

    def test_scan_builds_the_list_with_captions_and_hides_paths(self):
        self._scan("\n".join(["/vol/Photos/2013-08-08 My Wedding/IMG_1.jpg",
                              "/vol/Photos/2013-08-08 My Wedding/IMG_2.jpg",
                              "/vol/Photos/Sahel/a.png", "/vol/Photos/loose.jpg",
                              "/vol/other/outside.jpg"]))   # outside the album -> dropped
        js = agent._photos_list_json()
        self.assertEqual(len(js["photos"]), 4)
        self.assertEqual(sorted(p["f"] for p in js["photos"]),
                         ["", "2013-08-08\nMy Wedding", "2013-08-08\nMy Wedding", "Sahel"])
        for p in js["photos"]:
            self.assertRegex(p["id"], r"^[0-9a-f]{16}$")
            self.assertNotIn("/vol/", json.dumps(p, ensure_ascii=False))   # no path leaks to the TV
        self.assertTrue(js["v"] and js["clock"] is True and js["interval"] == 30)
        self.assertEqual(js["weather"], {})   # no internet reached in the tests -> weather hides

    def test_version_changes_when_the_album_changes(self):
        self._scan("/vol/Photos/A/1.jpg\n/vol/Photos/A/2.jpg")
        v1 = agent._photos_list_json()["v"]
        self._scan("/vol/Photos/A/1.jpg\n/vol/Photos/A/2.jpg\n/vol/Photos/A/3.jpg")
        self.assertNotEqual(agent._photos_list_json()["v"], v1)

    def test_img_rejects_bad_ids_without_touching_the_nas(self):
        with mock.patch.object(agent.subprocess, "run", side_effect=AssertionError("must not reach ssh")):
            self.assertIsNone(agent._photos_img("../../etc/passwd"))
            self.assertIsNone(agent._photos_img("not a hex id"))
            self.assertIsNone(agent._photos_img("deadbeefdeadbeef"))   # hex but unknown id

    def test_tv_setup_skipped_until_the_screensaver_build_is_installed(self):
        calls = []
        with mock.patch.object(agent, "tv", lambda *a, **k: calls.append(a) or ("9" if a[0] == "appver" else "")):
            agent._photos_tv_assert()
        self.assertEqual([c for c in calls if c[0] == "dream"], [])   # v9 has no PhotoDream: don't set a dead screensaver

    def _assert_tv(self, awake, mark=None):
        agent.PHOTOS_TV_MARK = os.path.join(self.d, "ptv.json")
        if mark: json.dump({"base": mark}, open(agent.PHOTOS_TV_MARK, "w"))
        calls = []
        def tv(*a, **k):
            calls.append(a)
            return {"appver": "14", "status": "on" if awake else "off", "dream": "ok"}.get(a[0], "")
        with mock.patch.object(agent, "tv", tv), mock.patch.object(agent, "_clips_url", return_value="http://nas:8973"):
            agent._photos_tv_assert()
        return [c for c in calls if c[0] == "photoset"]

    def test_album_base_pushed_again_after_each_nas_start(self):
        # Dec 20: the screensaver went silent; the base was pushed once ever. Now after each NAS start it's pushed again
        # (when the TV is awake), even though the saved mark says it's the same base, and only once.
        agent._photos_tv["need_base"] = True
        self.assertEqual(self._assert_tv(awake=False, mark="http://nas:8973"), [])   # asleep: never wake it for this
        self.assertTrue(agent._photos_tv["need_base"])                              # ...so it's still owed
        self.assertEqual(self._assert_tv(awake=True, mark="http://nas:8973"), [("photoset", "http://nas:8973")])
        self.assertFalse(agent._photos_tv["need_base"])
        self.assertEqual(self._assert_tv(awake=True, mark="http://nas:8973"), [])    # once per start, not every loop

    def test_the_tv_reading_the_list_is_kept(self):
        agent._photos_tv.update(read_at=0.0, ver=0)
        with mock.patch.object(agent, "cam_log", lambda l: self.diag.append(l)):
            agent._photos_tv_read("10.0.0.9", "/photos/list.json?tv=14&fail=0")
            self.assertEqual(agent._photos_tv["ver"], 14); self.assertGreater(agent._photos_tv["read_at"], 0)
            self.assertEqual(self.diag, [])
            agent._photos_tv_read("10.0.0.9", "/photos/list.json?tv=14&fail=3")   # back after a gap: said in the log
        self.assertTrue(any("again after 3" in str(x) for x in self.diag))
        agent._photos_tv_read("10.0.0.9", "/photos/list.json?tv=x")             # junk never breaks the server
        self.assertEqual(agent._photos_tv["ver"], 0)

    def test_tv_screensaver_never_gives_up_when_the_nas_is_away(self):
        # Dec 20: PhotoShow returned for good when the list failed with a saved queue, skipped through 7988 photos on
        # 5 s timeouts, and said nothing. The TV code must retry the list, stop skipping, and show an Arabic line.
        src = open(os.path.join(os.path.dirname(__file__), "..", "..", "tv", "app", "src", "main", "java", "com",
                                "claudecall", "tv", "PhotoShow.java"), encoding="utf-8").read()
        self.assertIn("retryLater();", src.split("void onList(String js) {")[1].split("List<String> ids")[0])
        self.assertIn("FAIL_STOP", src.split("void showNext()")[1])
        self.assertIn("مش قادر أوصل للـ NAS", src)
        self.assertIn("nas = next(nas)", src.split("void retryNow()")[1][:200])   # tries the next address it knows

    def test_tv_that_stopped_reading_is_exempted_and_asked_why(self):
        # Dec 21: the TV pinged the NAS but Claude TV couldn't connect (Android's per-app network cut). An awake TV that
        # hasn't read the album for 45 min gets `tv dream` (exempts the app) and `tv photodiag` into -diag, hourly at most.
        calls = []
        def tv(*a, **k):
            calls.append(a[0]); return {"status": "on", "dream": "net-exempt uid=10123", "photodiag": "android=11\napp lines:"}.get(a[0], "")
        agent._photos_tv.update(read_at=time.time() - 3600, checked=0.0)
        with mock.patch.object(agent, "tv", tv):
            self.assertTrue(agent._photos_tv_check())
            self.assertFalse(agent._photos_tv_check())                 # once an hour
        self.assertEqual(calls, ["status", "dream", "photodiag"])
        self.assertTrue(any("net-exempt" in str(x) and "android=11" in str(x) for x in self.diag))
        agent._photos_tv.update(read_at=time.time() - 60, checked=0.0); calls.clear()
        with mock.patch.object(agent, "tv", tv):
            self.assertFalse(agent._photos_tv_check())                 # reading fine: nothing
        agent._photos_tv.update(read_at=time.time() - 3600, checked=0.0)
        with mock.patch.object(agent, "tv", lambda *a, **k: calls.append(a[0]) or "off"):
            self.assertFalse(agent._photos_tv_check())                 # TV asleep: never woken for this
        self.assertEqual(calls, ["status"])

    def test_key_0_hides_a_photo_for_good(self):
        # Dec 21 he asked: one press of 0 on a photo = never show it again, like a block list (was OK twice)
        self._scan("/vol/Photos/A/1.jpg\n/vol/Photos/A/2.jpg")
        js = agent._photos_list_json(); pid = js["photos"][0]["id"]; v1 = js["v"]
        self.assertFalse(agent._photos_hide("../x"))                   # junk ids refused
        self.assertTrue(agent._photos_hide(pid))
        js = agent._photos_list_json()
        self.assertNotIn(pid, [p["id"] for p in js["photos"]]); self.assertNotEqual(js["v"], v1)
        self.assertEqual(json.load(open(agent.PHOTOS_HIDDEN)), [pid])  # kept for good
        agent._photos_hidden = set(); agent._photos_hidden_load()      # a NAS restart + rescan: still hidden
        self._scan("/vol/Photos/A/1.jpg\n/vol/Photos/A/2.jpg")
        self.assertEqual(len(agent._photos_list_json()["photos"]), 1)
        self.assertTrue(agent._photos_hide(pid))                       # the TV resending it is fine (it waits for ok)
        src = open(os.path.join(os.path.dirname(__file__), "..", "..", "tv", "app", "src", "main", "java", "com",
                                "claudecall", "tv", "PhotoShow.java"), encoding="utf-8").read()
        self.assertIn("/photos/hide/", src); self.assertIn("KEYCODE_0", src); self.assertNotIn("okKey", src)

    def test_screensaver_watch_heals_in_steps_and_says_why(self):
        # Dec 23 «كل يوم تبوظ»: while OUR screensaver shows, no photo asked for 2.5 min = broken now: the TV's reasons go
        # to the log, then the app is exempted, then a fresh app process; a problem only if that fails; healed = ✓.
        agent._photos_watch.update(since=0.0, step=0, at=0.0, probed=time.time()); agent._photos_tv["seen_at"] = 0.0
        calls, logs, probs, oks = [], [], [], []
        st = {"v": "wake=Dreaming dream=1 top=com.google.android.tvlauncher/.MainActivity"}
        def tv(*a, **k):
            calls.append(a[0])
            if a[0] == "photoset": self.assertTrue(a[1].endswith(":8973"))
            return {"dreamstate": st["v"], "photodiag": "app lines:\nphotos fetch list.json (3): ConnectException: EPERM",
                    "dream": "net-exempt", "photofix": "app restarted, screensaver started again"}.get(a[0], "")
        with mock.patch.object(agent, "tv", tv), mock.patch.object(agent, "cam_log", logs.append), \
             mock.patch.object(agent, "_clips_url", return_value="http://10.0.0.2:8973"), \
             mock.patch.object(agent, "problem", lambda *a: probs.append(a)), \
             mock.patch.object(agent, "problem_ok", lambda *a, **k: oks.append(a)):
            t = 1000.0
            self.assertEqual(agent.photos_watch_tick(t), "ok")                 # just started showing: give it time
            self.assertEqual(agent.photos_watch_tick(t + 200), "step 1")
            self.assertIn("EPERM", logs[-1]); self.assertIn("dream", calls)
            self.assertIn("photoset", calls); self.assertIn("dreamnow", calls)   # its own album address pushed again
            self.assertEqual(agent.photos_watch_tick(t + 260), "waiting")      # 90 s between steps
            self.assertEqual(agent.photos_watch_tick(t + 320), "step 2"); self.assertIn("photofix", calls)
            self.assertEqual(agent.photos_watch_tick(t + 480), "step 3"); self.assertEqual(probs[0][0], "photos-tv")
            agent._photos_tv["seen_at"] = t + 500                                # photos flow again
            self.assertEqual(agent.photos_watch_tick(t + 520), "ok")
            self.assertIn("healed by step 3", logs[-1]); self.assertEqual(oks[0][0], "photos-tv")
            st["v"] = "wake=Asleep dream=1 top=x/y"                              # not on screen: never touched
            calls.clear()
            self.assertEqual(agent.photos_watch_tick(t + 5000), "not showing"); self.assertEqual(calls, ["dreamstate"])
            st["v"] = "wake=Awake dream=0 top=com.claudecall.tv/.PhotoActivity"  # the fallback activity counts too
            agent.photos_watch_tick(t + 6000)
            self.assertEqual(agent.photos_watch_tick(t + 6200), "step 1")

    def test_screensaver_has_its_own_album_address(self):
        # Dec 23, the root cause of «كل يوم تبوظ»: the clips / live screens rewrote the shared "nas" key (port 8979) and the
        # screensaver read the same key. Now it has "photo_nas", only photoset writes it, and it falls back to :8973.
        d = os.path.join(os.path.dirname(__file__), "..", "..", "tv", "app", "src", "main", "java", "com", "claudecall", "tv")
        show = open(os.path.join(d, "PhotoShow.java"), encoding="utf-8").read()
        act = open(os.path.join(d, "PhotoActivity.java"), encoding="utf-8").read()
        self.assertIn('putString("photo_nas", set)', act)
        self.assertNotIn('sp.getString("nas", null);\n        loadList', show)
        self.assertIn('PHOTO_PORT = "8973"', show); self.assertIn("nas = next(nas)", show)
        src = open(agent.__file__, encoding="utf-8").read()   # the port the TV falls back to must stay the album's
        self.assertIn('FACE_PORT = int(os.environ.get("FACE_CLIP_PORT", "8973"))', src)

    def test_the_tv_says_why_it_couldnt(self):
        logs = []
        with mock.patch.object(agent, "cam_log", logs.append):
            agent._photos_tv_read("10.0.0.9", "/photos/list.json?tv=17&fail=0&why=java.net.ConnectException%3A+EPERM&net=1")
        self.assertIn("why it couldn't: java.net.ConnectException: EPERM", logs[0]); self.assertIn("network object", logs[0])

    def test_every_folder_comes_and_none_is_cut(self):
        # Dec 25 «في فولدرات مجيبتش منها ولا صوره»: the list was cut at 8000 so whole folders never came. No cut now,
        # HEIC & co are counted (not offered), and the folders the TV hasn't shown from yet are named.
        src = open(agent.__file__, encoding="utf-8").read()
        self.assertNotIn("head -8000", src); self.assertGreaterEqual(agent.PHOTOS_MAX, 100000)
        agent.PHOTOS_SHOWN = os.path.join(self.d, "shown.json"); agent._photos_shown.update(since=0.0, folders={}, dirty=False)
        logs = []
        with mock.patch.object(agent, "cam_log", logs.append):
            self._scan("\n".join([f"/vol/Photos/A/{i}.jpg" for i in range(9000)] + ["/vol/Photos/B/1.jpg", "/vol/Photos/C/1.HEIC"]))
        ids = [p["id"] for p in agent._photos_list_json()["photos"]]
        self.assertEqual(len(ids), 9001)                                  # nothing past 8000 is dropped
        self.assertIn("1 pictures the TV can't show yet", logs[-1]); self.assertIn("C", logs[-1].split("folders with none")[1])
        b = [x for x in ids if agent._photos["by_id"][x].endswith("B/1.jpg")][0]
        agent._photos_note_shown(ids[0])
        c = agent._photos_coverage(); self.assertEqual((c["shown"], c["of"]), (1, 2)); self.assertEqual(c["left"], ["B"])
        agent._photos_note_shown(b)
        c = agent._photos_coverage(); self.assertEqual(c["left"], [])
        self.assertEqual(agent._photos_shown["folders"], {})               # a full round: a new one starts
        self.assertTrue(os.path.exists(agent.PHOTOS_SHOWN))

    def test_an_empty_scan_never_wipes_the_album(self):
        # Dec 26 00:00: a scan came back empty and the album went to 0 on the TV
        agent.PHOTOS_MANIFEST = os.path.join(self.d, "list.json")
        self._scan("/vol/Photos/A/1.jpg\n/vol/Photos/B/1.jpg")
        self.assertTrue(os.path.exists(agent.PHOTOS_MANIFEST))
        logs = []
        with mock.patch.object(agent, "cam_log", logs.append):
            self._scan("\n#ERR drwx------ /vol/Photos :: Permission denied")
        self.assertEqual(len(agent._photos_list_json()["photos"]), 2); self.assertIn("EMPTY", logs[-1]); self.assertIn("Permission", logs[-1])
        agent._photos.update(items=[], by_id={}, v="")   # a restart: RAM empty, the list on disk comes back
        with mock.patch.object(agent, "cam_log", logs.append):
            self._scan("")
        self.assertEqual(len(agent._photos_list_json()["photos"]), 2)

    def test_a_nas_restart_doesnt_blank_the_album(self):
        # Dec 26 23:18: two NAS restarts in 6 min, each a minute with no album, and the TV said «مش قادر أوصل»
        src = open(agent.__file__, encoding="utf-8").read()
        self.assertIn("\n_photos_manifest_load()   #", src)                 # the kept list is served from the start
        self.assertIn('_heif = {"ok": os.path.exists("/data/heif/py/.ok")', src)   # HEIC not dropped by the first scan
        d = os.path.join(os.path.dirname(__file__), "..", "..", "tv", "app", "src", "main", "java", "com", "claudecall", "tv")
        show = open(os.path.join(d, "PhotoShow.java"), encoding="utf-8").read()
        self.assertIn("QUIET_FAIL_MS = 90000", show)                           # the line only after 90 s of failing
        self.assertIn("if (now - failSince < QUIET_FAIL_MS) return;", show)
        self.assertIn("failSince = 0; msgT.setVisibility(View.GONE)", show)

    def test_heic_photos_come_once_the_reader_is_there(self):
        # Dec 25: 24 folders were only iPhone HEIC; ffmpeg here can't read them, pillow-heif (in a child python) does
        agent._heif.update(ok=False)
        self._scan("/vol/Photos/A/1.jpg\n/vol/Photos/I/1.HEIC")
        self.assertEqual(len(agent._photos_list_json()["photos"]), 1)       # not offered before the reader is there
        agent._heif.update(ok=True)
        self._scan("/vol/Photos/A/1.jpg\n/vol/Photos/I/1.HEIC")
        js = agent._photos_list_json()["photos"]; self.assertEqual(len(js), 2)
        pid = [p["id"] for p in js if agent._photos["by_id"][p["id"]].endswith(".HEIC")][0]
        ssh = mock.Mock(returncode=0, stdout=b"ftypheic" + b"h" * 200)
        with mock.patch.object(agent.subprocess, "run", return_value=ssh), \
             mock.patch.object(agent, "_heif_jpeg", return_value=b"\xff\xd8jpeg") as hj:
            self.assertEqual(agent._photos_img(pid), b"\xff\xd8jpeg"); hj.assert_called_once()
        self.assertIn("pillow_heif", agent.HEIF_PY); self.assertIn("exif_transpose", agent.HEIF_PY)
        agent._heif.update(ok=False)

    def test_downscale_writes_one_frame(self):
        # Dec 20: a JPEG with a second frame inside made ffmpeg's image2 fail («Cannot write more than one file») and a
        # good photo was dropped as bad. One frame only.
        self._scan("/vol/Photos/A/1.jpg")
        pid = agent._photos_list_json()["photos"][0]["id"]; seen = []
        def run(cmd, **k):
            seen.append(cmd)
            if cmd[0] == "ssh": return mock.Mock(returncode=0, stdout=b"\xff\xd8" + b"j" * 200)
            open(cmd[-1], "wb").write(b"\xff\xd8small"); return mock.Mock(returncode=0, stderr=b"")
        with mock.patch.object(agent.subprocess, "run", run):
            self.assertTrue(agent._photos_img(pid))
        ff = [c for c in seen if "ffmpeg" in c][0]
        self.assertEqual(ff[ff.index("-frames:v") + 1], "1")

    def test_a_photo_ffmpeg_cant_decode_is_dropped(self):
        self._scan("/vol/Photos/A/1.jpg\n/vol/Photos/A/2.jpg")
        self.assertEqual(len(agent._photos_list_json()["photos"]), 2)
        bad = agent._photos_list_json()["photos"][0]["id"]; v1 = agent._photos_list_json()["v"]
        agent._photos_mark_bad(bad)
        js = agent._photos_list_json()
        self.assertEqual(len(js["photos"]), 1)                       # the undecodable photo is gone from the album
        self.assertNotIn(bad, [p["id"] for p in js["photos"]])
        self.assertNotEqual(js["v"], v1)                             # version changes so the TV reshuffles without it
        self.assertTrue(os.path.exists(agent.PHOTOS_BAD))            # remembered on disk
        with mock.patch.object(agent.subprocess, "run", side_effect=AssertionError("must not reach ssh")):
            self.assertIsNone(agent._photos_img(bad))                # never read or re-encoded again
        self._scan("/vol/Photos/A/1.jpg\n/vol/Photos/A/2.jpg")       # and a re-scan keeps it out
        self.assertNotIn(bad, [p["id"] for p in agent._photos_list_json()["photos"]])
        agent._photos_bad = set(); agent._photos_bad_load()          # the set survives a reload
        self.assertIn(bad, agent._photos_bad)

    def test_weather_kind_maps_codes_and_day_night(self):
        self.assertEqual(agent._weather_kind(0, 1), "clear")
        self.assertEqual(agent._weather_kind(0, 0), "clearnight")   # same code, night glyph
        self.assertEqual(agent._weather_kind(2, 1), "partly")
        self.assertEqual(agent._weather_kind(2, 0), "partlynight")
        self.assertIn(agent._weather_kind(61, 1), ("rain",))        # drizzle/rain family
        self.assertIn(agent._weather_kind(95, 1), ("storm",))

    def test_weather_info_hidden_until_a_reading_lands(self):
        self.assertEqual(agent._weather_info(), {})                 # nothing fetched yet
        agent._weather.update(at=1.0, t="21\u00b0", icon="partly")
        self.assertEqual(agent._weather_info(), {"t": "21\u00b0", "icon": "partly"})


class FaridaTablet(Base):
    """Dec 19: «فريدة» on the Huawei tablet. Her clock's weather comes shaped from the NAS (the tablet never calls the
    internet), the cameras' links only go to the paired tablet on the home Wi-Fi, and `house farida pair` frees it."""
    SAMPLE = {"timezone": "Africa/Cairo",
              "current": {"time": "2026-12-19T10:30", "temperature_2m": 18.6, "apparent_temperature": 17.2, "relative_humidity_2m": 61,
                          "weather_code": 2, "is_day": 1, "wind_speed_10m": 11.4, "wind_direction_10m": 320, "precipitation": 0.0},
              "hourly": {"time": ["2026-12-19T09:00", "2026-12-19T10:00", "2026-12-19T11:00", "2026-12-19T12:00"],
                         "temperature_2m": [16.0, 18.1, 19.4, None], "weather_code": [1, 2, 3, None],
                         "precipitation_probability": [0, 5, 10, None], "is_day": [1, 1, 1, None]},
              "daily": {"time": ["2026-12-19", "2026-12-20"], "weather_code": [2, 61], "temperature_2m_max": [21.2, 19.0],
                        "temperature_2m_min": [11.4, 12.0], "sunrise": ["2026-12-19T06:44", "2026-12-20T06:45"],
                        "sunset": ["2026-12-19T16:59", "2026-12-20T17:00"], "precipitation_probability_max": [5, 60],
                        "uv_index_max": [3.94, 2.1]}}

    def setUp(self):
        super().setUp()
        agent.FARIDA_FILE = os.path.join(self.d, "farida.json")
        agent.FARIDA_APK, agent.FARIDA_APK_INFO = os.path.join(self.d, "f.apk"), os.path.join(self.d, "f.json")
        agent._wx.update({"at": 0.0, "try": 0.0, "data": None})
        agent._weather.update(at=0.0, t="", icon="")

    def test_weather_is_shaped_from_the_current_hour(self):
        w = agent._wx_shape(self.SAMPLE, {"current": {"us_aqi": 87, "pm2_5": 22.4, "pm10": 61.0, "dust": 40.2}})
        self.assertEqual(w["now"]["t"], 19); self.assertEqual(w["now"]["feels"], 17); self.assertEqual(w["now"]["kind"], "partly")
        self.assertEqual([h["h"] for h in w["hours"]], ["10:00", "11:00", "12:00"])   # from the hour we are in, not 09:00
        self.assertIsNone(w["hours"][-1]["t"])                                         # a missing value stays empty, no crash
        self.assertEqual(w["days"][1]["kind"], "rain"); self.assertEqual(w["days"][0]["rise"], "06:44")
        self.assertEqual(w["days"][0]["uv"], 3.9); self.assertEqual(w["air"]["aqi"], 87)

    def test_home_json_carries_the_weather_and_the_screensaver_follows(self):
        def fake(url, timeout=0):
            if "air-quality" in url: raise OSError("no air today")
            return mock.Mock(read=lambda: json.dumps(self.SAMPLE).encode())
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=fake), \
             mock.patch.object(agent, "_portal_cams", return_value=[{"name": "Cam2", "label": "البوابة"}]), \
             mock.patch.object(agent, "_farida_apk_sync", return_value=0):
            h = agent._farida_home("10.0.0.40", 1)
        self.assertEqual(h["weather"]["now"]["t"], 19)
        self.assertNotIn("air", h["weather"])                                           # no air data: just left out
        self.assertEqual(h["cams"], [{"n": "Cam2", "l": "البوابة"}])                    # names only, never a link here
        self.assertEqual(agent._weather_info(), {"t": "19\u00b0", "icon": "partly"})     # the TV's screensaver reads the same sky
        self.assertEqual(agent._farida_seen["v"], 1)

    def test_first_tablet_pairs_and_others_are_refused(self):
        k1, k2 = "a" * 64, "b" * 64
        self.assertFalse(agent._farida_paired("short", "10.0.0.40"))                    # not a key: never pairs
        self.assertTrue(agent._farida_paired(k1, "10.0.0.40"))                          # first one pairs
        self.assertTrue(agent._farida_paired(k1, "10.0.0.41"))                          # same tablet, new address: still it
        self.assertFalse(agent._farida_paired(k2, "10.0.0.66"))                         # someone else on the Wi-Fi: no
        with open(agent.FARIDA_FILE) as fh: self.assertNotIn(k1, fh.read())          # only its hash is kept
        agent.farida_cmd("pair")                                                        # he frees the place
        self.assertTrue(agent._farida_paired(k2, "10.0.0.66"))
        self.assertFalse(agent._farida_paired(k1, "10.0.0.40"))
        self.assertTrue(json.loads(agent.farida_cmd("state"))["paired"])

    def test_cams_go_through_the_relay_like_the_tv(self):
        real = (agent.RTSP_FILE, agent.lan_ip, agent._tv_url)
        agent.RTSP_FILE = os.path.join(self.d, "r.json")
        with open(agent.RTSP_FILE, "w") as fh: json.dump({"Cam3": "rtsp://127.0.0.1:8554/cam3", "Cam2": "rtsp://127.0.0.1:8554/ch1/sub/av_stream"}, fh)
        agent.lan_ip = lambda ip: "10.0.0.5"
        agent._tv_url = lambda u, lan: u.replace("127.0.0.1:8554", f"{lan}:8555")
        try:
            with mock.patch.object(agent, "_portal_cams", return_value=[{"name": "Cam2", "label": "البوابة"}, {"name": "Cam3", "label": "Cam3"}]):
                cams = agent._farida_cams("10.0.0.40")
        finally:
            agent.RTSP_FILE, agent.lan_ip, agent._tv_url = real
        self.assertEqual([c["n"] for c in cams], ["Cam2", "Cam3"])
        self.assertEqual(cams[0]["lo"], "rtsp://10.0.0.5:8555/ch1/sub/av_stream")
        self.assertEqual(cams[0]["hi"], "rtsp://10.0.0.5:8555/ch1/main/av_stream")       # one camera alone = its better stream
        self.assertEqual(cams[0]["l"], "البوابة")

    def test_routes_lan_only_and_cams_need_the_paired_key(self):
        import socket, urllib.error
        d = tempfile.mkdtemp(); old = (agent.CLIPS, agent.OUT_PORT, agent.FACE_PORT)
        s0 = socket.socket(); s0.bind(("127.0.0.1", 0)); port = s0.getsockname()[1]; s0.close()
        s1 = socket.socket(); s1.bind(("127.0.0.1", 0)); port2 = s1.getsockname()[1]; s1.close()
        agent.CLIPS, agent.OUT_PORT, agent.FACE_PORT = d, port, port2
        try:
            with mock.patch.object(agent, "_farida_cams", return_value=[{"n": "Cam2", "lo": "rtsp://x"}]):
                threading.Thread(target=agent.serve_clips, args=(True,), daemon=True).start()
                threading.Thread(target=agent.serve_clips, args=(False,), daemon=True).start()
                for p in (port, port2):
                    for _ in range(50):
                        try: socket.create_connection(("127.0.0.1", p), 0.2).close(); break
                        except OSError: time.sleep(0.05)
                with self.assertRaises(urllib.error.HTTPError) as e:   # never through the outside door
                    urllib.request.urlopen(f"http://127.0.0.1:{port}/farida/cams.json", timeout=3)
                self.assertEqual(e.exception.code, 404)
                with self.assertRaises(urllib.error.HTTPError) as e:   # no key = no links
                    urllib.request.urlopen(f"http://127.0.0.1:{port2}/farida/cams.json", timeout=3)
                self.assertEqual(e.exception.code, 403)
                rq = urllib.request.Request(f"http://127.0.0.1:{port2}/farida/cams.json", headers={"X-Farida-Key": "c" * 64})
                self.assertEqual(json.loads(urllib.request.urlopen(rq, timeout=3).read())["cams"][0]["n"], "Cam2")
                with self.assertRaises(urllib.error.HTTPError) as e:   # no build on the NAS yet
                    urllib.request.urlopen(f"http://127.0.0.1:{port2}/farida/app.apk", timeout=3)
                self.assertEqual(e.exception.code, 404)
                with open(agent.FARIDA_APK, "wb") as fh: fh.write(b"PK" + b"x" * 5000)
                got = urllib.request.urlopen(f"http://127.0.0.1:{port2}/farida/app.apk", timeout=3).read()
                self.assertEqual(len(got), 5002)
        finally:
            agent.CLIPS, agent.OUT_PORT, agent.FACE_PORT = old


class FaridaInstallsItself(Base):
    """Dec 19 «نزله انت اتوماتيك عالتابلت اول النور مايرجع»: the NAS puts her on the tablet by itself (the NAS's USB, or adb
    on the tablet's 5555 over the Wi-Fi), gives her the tablet once she runs, never touches another device, and calls him
    only when it is stuck on him (9-23, once per reason)."""
    TAB = "10.0.0.40"

    def setUp(self):
        super().setUp()
        agent.FARIDA_TAB = os.path.join(self.d, "tab.json")
        agent.FARIDA_FILE = os.path.join(self.d, "farida.json")
        agent.FARIDA_APK, agent.FARIDA_APK_INFO = os.path.join(self.d, "f.apk"), os.path.join(self.d, "f.json")
        with open(agent.FARIDA_APK, "wb") as fh: fh.write(b"PK" + b"x" * 100)
        agent._ftab.update(busy=False, usb_t=0.0, skip={}, start_t=0.0, adb_at=0.0)
        agent._farida_seen.update(t=0.0, ip="", v=0)
        self.now = time.mktime((2026, 12, 19, 10, 0, 0, 0, 0, -1))   # 10:00: he may be called
        agent._ftab["boot"] = self.now - 10000
        self.nv = [{"mac": "aa:00:00:00:00:01", "name": "Layan_Tablet", "host": "HUAWEI_MatePad-77", "ip": "10.0.0.31", "on": True},
                   {"mac": "aa:00:00:00:00:02", "name": "HUAWEI_MatePad_11-ab", "host": "HUAWEI_MatePad_11-ab", "ip": self.TAB, "on": True},
                   {"mac": "aa:00:00:00:00:03", "name": "Haier TV", "host": "android-5f", "ip": "10.0.0.20", "on": True},
                   {"mac": "aa:00:00:00:00:04", "name": "HONOR-old", "host": "HONOR-old", "ip": "10.0.0.44", "on": False}]
        self.calls, self.on, self.maker, self.serial = [], 0, "HUAWEI", "ABC123"
        self.state, self.install_says, self.dpm_says = "device", "Performing Streamed Install\nSuccess", "Success: Device owner set to package ComponentInfo{com.claudecall.farida/com.claudecall.farida.Admin}"
        self.adb_err, self.kind, self.takes, self.apk_v = "", "tablet", True, 1

    def fadb(self, *a, t=30):
        self.calls.append(a); j = " ".join(a)
        if a[0] == "connect": return 0, f"connected to {a[1]}"
        if "get-state" in a: return (0, "device") if self.state == "device" else (1, f"error: device {self.state}")
        if self.adb_err and a[2:3] == ("shell",): return 1, self.adb_err
        if "getprop" in j: return 0, f"ro.product.manufacturer={self.maker}\nro.product.model=BAH4-W09\nro.serialno={self.serial}\nro.build.version.sdk=31\nro.build.characteristics={self.kind}\nhw_sc.build.platform.version=4.0.0\nro.build.version.emui=\n"
        if "dumpsys package" in j: return 0, (f"    versionCode={self.on} minSdk=24 targetSdk=34\n" if self.on else "") + "__ok"
        if a[2:3] == ("install",):
            if "Success" in self.install_says and self.takes: self.on = self.apk_v
            return 0, self.install_says
        if "set-device-owner" in j: return 0, self.dpm_says
        if "set-home-activity" in j: return 0, "Success"
        return 0, ""

    def tick(self, now=None, **kw):
        opened = kw.get("open", [self.TAB] if kw.get("wifi", True) else [])
        with mock.patch.object(agent, "_fadb", side_effect=self.fadb), \
             mock.patch.object(agent, "_scan_ports", side_effect=lambda ip, ports, t=1.0: [5555] if ip in opened else []), \
             mock.patch.object(agent, "_net_view", return_value=self.nv), \
             mock.patch.object(agent, "_usb_tablets", return_value=kw.get("usb", [])), \
             mock.patch.object(agent, "_farida_apk_sync", return_value=kw.get("have", 1)):
            return agent.farida_tablet_tick(now or self.now, kw.get("asked", False))

    def tab(self): return agent._ftab_load()
    def put(self, d):
        with open(agent.FARIDA_TAB, "w") as fh: json.dump(d, fh)
    def did(self, word): return [c for c in self.calls if word in " ".join(c)]

    def test_candidates_never_take_someone_elses_tablet(self):
        ips, trusted = agent._farida_candidates({"pin": "10.0.0.50"}, self.nv, self.now)
        self.assertEqual(ips[0], "10.0.0.50"); self.assertIn("10.0.0.50", trusted)     # what he pinned comes first
        self.assertIn(self.TAB, ips)                                                     # the router calls it HUAWEI_MatePad
        self.assertNotIn("10.0.0.31", ips)                                               # he named that one Layan_Tablet: never
        self.assertNotIn("10.0.0.20", ips); self.assertNotIn("10.0.0.44", ips)           # the TV; an offline one
        nv = self.nv + [{"mac": "aa:00:00:00:00:05", "name": "فريدة", "host": "android-9a", "ip": "10.0.0.45", "on": True},
                        {"mac": "aa:00:00:00:00:06", "name": "Layan MatePad", "host": "HUAWEI_MatePad-12", "ip": "10.0.0.46", "on": True}]
        ips = agent._farida_candidates({}, nv, self.now)[0]
        self.assertIn("10.0.0.45", ips)                                                  # his own name «فريدة» for it
        self.assertNotIn("10.0.0.46", ips)                                               # his name for someone else's MatePad: never

    def test_installs_over_wifi_then_takes_the_tablet_once_she_runs(self):
        self.tick()
        self.assertEqual(len(self.did("install")), 1)
        self.assertEqual(self.did("install")[0][:2], ("-s", f"{self.TAB}:5555"))       # the tablet, on our own adb server
        self.assertIn("-g", self.did("install")[0])                                     # her camera / mic granted with it
        for p in agent.FARIDA_CAR_PERMS: self.assertTrue(self.did("revoke com.claudecall.farida android.permission." + p), p)   # build 125: what is for his car's box alone goes off the tablet again
        self.assertTrue(self.did("am start"))                                           # and started
        t = self.tab(); self.assertEqual((t["v"], t["serial"], t["mac"], t["os"]), (1, "ABC123", "aa:00:00:00:00:02", "4.0.0"))
        self.assertIn("فريدة اتنزّلت على التابلت (نسخة 1)", [e["x"] for e in self.events()])
        self.assertFalse(self.did("set-device-owner"))                                  # not before she has shown she runs
        agent._farida_seen.update(t=self.now, ip=self.TAB, v=1)                         # she asked the NAS from the tablet
        self.calls.clear()
        self.assertEqual(self.tick(self.now + 120), 1800)                               # on it, current, set up: rarely now
        self.assertFalse(self.did("install"))                                           # already there: never again
        for w in ("set-device-owner", "set-home-activity", "deviceidle", "RUN_ANY_IN_BACKGROUND", "android.permission.CAMERA"):
            self.assertTrue(self.did(w), w)
        t = self.tab(); self.assertEqual((t["owner"], t["setup_v"]), ("yes", 1))
        self.assertIn("فريدة بقت صاحبة التابلت", [e["x"] for e in self.events()])
        self.calls.clear(); self.tick(self.now + 2000)
        self.assertFalse(self.did("set-device-owner"))                                  # once per build
        self.assertEqual(self.rep, [])                                                  # nothing needed him: no call

    def test_a_newer_build_is_put_on_by_adb_too(self):
        self.on, self.apk_v = 1, 2
        with mock.patch.object(agent, "_fadb", side_effect=self.fadb), \
             mock.patch.object(agent, "_scan_ports", side_effect=lambda ip, ports, t=1.0: [5555] if ip == self.TAB else []), \
             mock.patch.object(agent, "_net_view", return_value=self.nv), mock.patch.object(agent, "_usb_tablets", return_value=[]), \
             mock.patch.object(agent, "_farida_apk_sync", return_value=2):
            self.install_says = "Success"; agent.farida_tablet_tick(self.now)
        self.assertEqual(len(self.did("install")), 1)
        self.assertEqual([e["x"] for e in self.events()], ["فريدة اتحدّثت على التابلت لنسخة 2"])   # an update, not a first install
        self.assertEqual(self.tab()["v"], 2)

    def test_another_device_answering_adb_is_left_alone(self):
        self.maker, self.serial = "samsung", "S24X"
        self.tick()
        self.assertFalse(self.did("install")); self.assertFalse(self.did("set-device-owner"))
        self.assertTrue(any("isn't the tablet" in a[0] for a in self.diag))
        self.calls.clear(); self.tick(self.now + 300)
        self.assertFalse(self.calls)                                                    # left alone for a day
        agent._ftab["skip"].clear(); self.put({"serial": "ABC123"})
        self.maker, self.serial = "HUAWEI", "OTHER9"                                     # another Huawei once hers is known
        self.calls.clear(); self.tick(self.now + 600)
        self.assertFalse(self.did("install"))

    def test_unauthorized_asks_him_to_allow_once_and_only_by_day(self):
        self.state = "unauthorized"
        agent._farida_seen.update(t=self.now, ip=self.TAB, v=0)                         # she asks the NAS from there: surely her
        self.assertEqual(self.tick(), 60)                                               # he is at the tablet: look again soon
        self.assertEqual(len(self.rep), 1); self.assertIn("السماح", self.rep[0])
        self.tick(self.now + 300); self.assertEqual(len(self.rep), 1)                    # once in 6 h
        agent._ftab.update(busy=False, usb_t=0.0, skip={}, start_t=0.0, adb_at=0.0)       # the agent restarts (a deploy)
        self.tick(self.now + 400); self.assertEqual(len(self.rep), 1)                    # the 6 h are kept in the file: no second call
        t = self.tab(); t["told"] = {}; self.put(t)
        night = time.mktime((2026, 12, 19, 23, 30, 0, 0, 0, -1)); agent._ftab["boot"] = night
        agent._farida_seen.update(t=night, ip=self.TAB, v=0)
        self.tick(night); self.assertEqual(len(self.rep), 1)                             # never at night
        self.assertEqual(self.tab()["need"], "allow")
        self.state = "device"; self.tick(night + 60)
        self.assertEqual(self.tab()["need"], ""); self.assertTrue(self.did("install"))  # he allowed it: it goes on

    def test_some_other_devices_unauthorized_adb_never_calls_him(self):
        self.put({"ip": "10.0.0.20"})                                                   # where adb found her once: the TV has it now
        self.state = "unauthorized"
        self.tick(open=["10.0.0.20"])
        self.assertEqual(self.rep, []); self.assertNotEqual(self.tab().get("need"), "allow")
        self.assertFalse(self.did("install"))

    def test_an_adb_error_is_not_an_answer(self):
        self.adb_err = "error: closed"
        self.tick()
        self.assertFalse(self.did("install")); self.assertEqual(agent._ftab["skip"], {})   # not «not hers», not «not there»
        self.adb_err = ""
        self.tick(self.now + 120); self.assertEqual(len(self.did("install")), 1)

    def test_a_build_that_does_not_take_is_not_tried_again(self):
        self.takes = False                                                               # «Success» but the old build stays
        self.tick()
        self.assertEqual(len(self.did("install")), 1); self.assertEqual(self.tab()["bad_v"], 1)
        self.assertTrue(any("isn't build 1" in a[0] for a in self.diag))
        self.calls.clear(); self.tick(self.now + 600); self.assertFalse(self.did("install"))
        self.takes, self.apk_v = True, 2
        self.calls.clear(); self.tick(self.now + 1200, have=2); self.assertEqual(len(self.did("install")), 1)   # a new build is

    def test_a_reset_tablet_is_set_up_again(self):
        self.put({"serial": "ABC123", "v": 1, "setup_v": 1, "owner": "yes"})
        self.on = 0                                                                      # wiped: she is gone from it
        self.tick()
        t = self.tab(); self.assertEqual(t["v"], 1); self.assertNotIn("owner", t); self.assertNotIn("setup_v", t)
        agent._farida_seen.update(t=self.now, ip=self.TAB, v=1)
        self.calls.clear(); self.tick(self.now + 120)
        self.assertTrue(self.did("set-device-owner")); self.assertEqual(self.tab()["owner"], "yes")

    def test_the_owner_is_asked_again_with_a_new_build(self):
        self.put({"serial": "ABC123", "v": 1, "setup_v": 1, "owner": "yes"})
        self.on, self.apk_v = 1, 2
        self.dpm_says = ("java.lang.IllegalStateException: Trying to set the device owner (ComponentInfo{com.claudecall.farida/"
                         "com.claudecall.farida.Admin}), but device owner (ComponentInfo{com.claudecall.farida/com.claudecall.farida.Admin}) is already set.")
        agent._farida_seen.update(t=self.now, ip=self.TAB, v=2)
        self.tick(have=2)
        self.assertTrue(self.did("set-device-owner")); self.assertEqual(self.tab()["owner"], "yes")
        self.assertNotIn("فريدة بقت صاحبة التابلت", [e["x"] for e in self.events()])  # still hers: no news

    def test_a_refused_install_tells_him_and_waits_a_quarter(self):
        self.install_says = "Failure [INSTALL_FAILED_ABORTED: User rejected permissions]"
        self.tick()
        self.assertEqual(self.tab()["need"], "install"); self.assertIn("ABORTED", self.tab()["err"])
        self.assertEqual(len(self.rep), 1); self.assertIn("الوضع النقي", self.rep[0])
        self.calls.clear(); self.tick(self.now + 300); self.assertFalse(self.did("install"))   # not again for 15 min
        self.install_says = "Success"; self.tick(self.now + 1000)
        self.assertEqual(self.tab()["v"], 1); self.assertEqual(self.tab()["need"], "")

    def test_the_tablet_on_the_nas_usb_is_installed_and_opened(self):
        ran = []
        def fake_run(argv, **kw):
            ran.append(argv)
            if argv[:1] == ["ssh"]:
                return subprocess.CompletedProcess(argv, 0, "usb: maker=HUAWEI\nusb: model=BAH4-W09\nusb: serial=ABC123\nusb: ip=10.0.0.40\n"
                                                   "usb: on=0\nusb: install Success\nusb: after=1\nusb: tcpip ok\n", "")
            return subprocess.CompletedProcess(argv, 0, "", "")
        with mock.patch.object(agent.subprocess, "run", side_effect=fake_run):
            self.on = 1; self.tick(usb=["3-2 12d1 BAH4-W09"], wifi=False)                # 5555 not open yet: the first time
        sh = ran[0][-1]
        for w in ("--privileged", "/dev/bus/usb:/dev/bus/usb", "/android:/root/.android", "wait-for-usb-device", "[ 1 -gt", "tcpip 5555", "--net=none"):
            self.assertIn(w, sh, w)
        self.assertIn('*tablet*', sh); self.assertIn("[Hh][Uu][Aa][Ww][Ee][Ii]*", sh)  # serial not known yet: only a Huawei / HONOR tablet
        t = self.tab(); self.assertEqual((t["usb_ip"], t["serial"], t["v"]), (self.TAB, "ABC123", 1))
        self.assertIn("فريدة اتنزّلت على التابلت (نسخة 1)", [e["x"] for e in self.events()])
        self.assertFalse(self.did("install"))                                           # the Wi-Fi saw it there: not twice
        self.assertEqual(self.rep, [])

    def test_the_usb_tablet_not_allowing_us_tells_him(self):
        with mock.patch.object(agent.subprocess, "run", return_value=subprocess.CompletedProcess([], 3, "usb: not allowed\nABC123 unauthorized usb:3-2\n", "")):
            self.assertEqual(self.tick(usb=["3-2 12d1 BAH4-W09"], wifi=False), 60)
        self.assertEqual(len(self.rep), 1); self.assertIn("تصحيح USB", self.rep[0])
        with mock.patch.object(agent.subprocess, "run") as r:
            self.tick(self.now + 120, usb=["3-2 12d1 BAH4-W09"], wifi=False)
        self.assertFalse(r.called)                                                      # the USB is tried every 10 min, not each look

    def test_a_device_on_the_usb_not_asking_to_be_allowed_never_calls_him(self):
        with mock.patch.object(agent.subprocess, "run", return_value=subprocess.CompletedProcess([], 3, "usb: not allowed\n", "")):
            self.tick(usb=["3-2 12d1 ELS-NX9"], wifi=False)                              # debugging off: a Huawei phone charging there?
        self.assertEqual(self.rep, []); self.assertTrue(any("not allowed" in a[0] for a in self.diag))

    def test_another_serial_on_the_usb_never_starts_the_container(self):
        self.put({"serial": "ABC123"})
        with mock.patch.object(agent, "_usb_serial", return_value="ZZZ9"), mock.patch.object(agent.subprocess, "run") as r:
            self.tick(usb=["3-2 12d1 P40"], wifi=False)
        self.assertFalse(r.called)

    def test_the_nas_own_usb_trouble_never_calls_him(self):
        for out in ("ssh: Command timed out after 480 seconds", "usb: no image\n", "docker: Error response from daemon: x\n"):
            agent._ftab["usb_t"] = 0.0
            with mock.patch.object(agent.subprocess, "run", return_value=subprocess.CompletedProcess([], 2, out, "")):
                self.tick(usb=["3-2 12d1 BAH4-W09"], wifi=False)
        self.assertEqual(self.rep, [])                                                  # not his to fix: -diag for cloud Claude
        self.assertTrue(any("couldn't run adb on the NAS's USB" in a[0] for a in self.diag))

    def test_another_device_on_the_usb_is_left_alone_once_hers_is_known(self):
        self.put({"serial": "ABC123"})
        seen = []
        def fake_run(argv, **kw):
            seen.append(argv[-1]); return subprocess.CompletedProcess(argv, 4, "usb: maker=HUAWEI\nusb: model=P40\nusb: serial=ZZZ9\nusb: other\n", "")
        with mock.patch.object(agent.subprocess, "run", side_effect=fake_run):
            self.tick(usb=["3-2 12d1 P40"], wifi=False)
        self.assertIn('[ "$S" = "ABC123" ] || other', seen[0])                          # the container itself compares the serial
        self.assertEqual(self.tab()["serial"], "ABC123"); self.assertNotIn("usb_ip", self.tab())
        self.assertTrue(any("isn't the tablet: left alone" in a[0] for a in self.diag)); self.assertEqual(self.rep, [])

    def test_a_tablet_left_on_the_usb_as_its_charger_is_reached_over_the_wifi(self):
        with mock.patch.object(agent.subprocess, "run") as r:
            self.tick(usb=["3-2 12d1 BAH4-W09"])                                         # 5555 answers: no privileged container
        self.assertFalse(r.called); self.assertEqual(len(self.did("install")), 1)

    def test_pin_survives_a_look_and_the_tool_passes_the_name(self):
        self.assertIn("needs an IP", agent.farida_cmd("tablet kitchen"))
        self.put({"serial": "OLD1", "usb_ip": "10.0.0.9", "mac": "aa:00:00:00:00:09", "ip": "10.0.0.9", "v": 1})
        stale = self.tab()                                                              # a look that started before he named it
        agent.farida_cmd("tablet 10.0.0.77")
        self.assertEqual(self.tab()["pin"], "10.0.0.77")
        for k in ("serial", "usb_ip", "mac", "ip"): self.assertNotIn(k, self.tab())     # learned again from the device he named
        agent._ftab_save(dict(stale, v=2))                                              # that look ends: its old device isn't written back
        self.assertNotIn("serial", self.tab()); self.assertEqual((self.tab()["v"], self.tab()["pin"]), (2, "10.0.0.77"))
        self.tick()                                                                     # a look never drops his pin
        self.assertEqual(self.tab()["pin"], "10.0.0.77")
        agent.farida_cmd("tablet -"); self.assertNotIn("pin", self.tab())
        st = json.loads(agent.farida_cmd("state")); self.assertIn("tablet", st); self.assertIn("usb", st)
        import mcp_server
        got = []
        old = dict(mcp_server.HOOKS); mcp_server.HOOKS["house"] = lambda *a: got.append(a) or "ok"
        try: mcp_server.house({"action": "farida", "name": "install"})
        finally: mcp_server.HOOKS.clear(); mcp_server.HOOKS.update(old)
        self.assertEqual(got[0][0], "farida"); self.assertEqual(got[0][3], "install")   # it reached the NAS as «install»

    def test_her_build_is_fetched_again_soon_while_the_nas_has_none(self):
        os.remove(agent.FARIDA_APK)
        agent._farida_sync["t"] = time.time() - 200
        with mock.patch.object(agent.urllib.request, "urlopen", side_effect=OSError("no internet yet")) as u:
            agent._farida_apk_sync()
        self.assertTrue(u.called)                                                       # none on the NAS: tried after 2 min
        with open(agent.FARIDA_APK, "wb") as fh: fh.write(b"PK")
        with open(agent.FARIDA_APK_INFO, "w") as fh: json.dump({"versionCode": 1}, fh)
        agent._farida_sync.update(t=time.time() - 200, bad=0)
        with mock.patch.object(agent.urllib.request, "urlopen") as u:
            self.assertEqual(agent._farida_apk_sync(), 1)
        self.assertFalse(u.called)                                                      # one there: every 30 min is enough

    def test_a_cut_download_goes_on_from_where_it_stopped(self):
        """Dec 23: 97 % of build 78 came, the line was cut, and the tablet waited half an hour more for it"""
        import hashlib, http.server, socket
        body = b"PK" + os.urandom(3 << 20); sha = hashlib.sha256(body).hexdigest(); asked = []; cut = {"n": 2, "range": True}
        class H(http.server.BaseHTTPRequestHandler):
            def log_message(self, *a): pass
            def do_GET(self):
                m = re.match(r"bytes=(\d+)-", self.headers.get("Range") or ""); at = int(m.group(1)) if m and cut["range"] else 0
                asked.append(at); part = body[at:]
                self.send_response(206 if m and cut["range"] else 200)
                if m and cut["range"]: self.send_header("Content-Range", f"bytes {at}-{len(body) - 1}/{len(body)}")
                self.send_header("Content-Length", str(len(part))); self.end_headers()
                if cut["n"]: cut["n"] -= 1; self.wfile.write(part[:len(part) // 2]); self.wfile.flush(); self.connection.shutdown(socket.SHUT_RDWR); return
                self.wfile.write(part)
        srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
        self.addCleanup(srv.server_close); self.addCleanup(srv.shutdown)
        url = f"http://127.0.0.1:{srv.server_address[1]}/x"
        with mock.patch.object(agent.time, "sleep"):
            self.assertEqual(hashlib.sha256(agent._gh_whole(url)).hexdigest(), sha)
            self.assertEqual(asked, [0, len(body) // 2, len(body) // 2 + (len(body) - len(body) // 2) // 2])   # it went on, twice
            cut.update(n=1, range=False); asked.clear()                                 # a server that can't go on: from the start, still whole
            self.assertEqual(hashlib.sha256(agent._gh_whole(url)).hexdigest(), sha)
            cut.update(n=99, range=True)
            with self.assertRaises(OSError): agent._gh_whole(url)                       # never half a file
        # and after a build that didn't come: again in 2 min, three times, then every 30 min
        with open(agent.FARIDA_APK, "wb") as fh: fh.write(b"PK")
        with open(agent.FARIDA_APK_INFO, "w") as fh: json.dump({"versionCode": 1}, fh)
        def go(ago):
            agent._farida_sync["t"] = time.time() - ago
            with mock.patch.object(agent.urllib.request, "urlopen", side_effect=OSError("cut")) as u, mock.patch.object(agent.time, "sleep"), mock.patch.object(agent, "cam_log"):
                self.assertEqual(agent._farida_apk_sync(), 1)
            return u.called
        self.addCleanup(agent._farida_sync.update, bad=0); agent._farida_sync["bad"] = 0
        self.assertFalse(go(200)); self.assertTrue(go(1900))
        self.assertTrue(go(200)); self.assertTrue(go(200)); self.assertTrue(go(200)); self.assertFalse(go(200)); self.assertTrue(go(1900))

    def test_a_browser_on_the_wifi_can_take_her_never_from_outside(self):
        import socket, urllib.error
        d = tempfile.mkdtemp(); old = (agent.CLIPS, agent.OUT_PORT, agent.FACE_PORT)
        ports = []
        for _ in range(2):
            s0 = socket.socket(); s0.bind(("127.0.0.1", 0)); ports.append(s0.getsockname()[1]); s0.close()
        agent.CLIPS, agent.OUT_PORT, agent.FACE_PORT = d, ports[0], ports[1]
        try:
            threading.Thread(target=agent.serve_clips, args=(True,), daemon=True).start()
            threading.Thread(target=agent.serve_clips, args=(False,), daemon=True).start()
            for p in ports:
                for _ in range(50):
                    try: socket.create_connection(("127.0.0.1", p), 0.2).close(); break
                    except OSError: time.sleep(0.05)
            r = urllib.request.urlopen(f"http://127.0.0.1:{ports[1]}/f", timeout=3)
            self.assertEqual(r.headers["Content-Type"], "application/vnd.android.package-archive")
            self.assertIn('filename="Farida.apk"', r.headers["Content-Disposition"]); self.assertEqual(len(r.read()), 102)
            with self.assertRaises(urllib.error.HTTPError) as e:
                urllib.request.urlopen(f"http://127.0.0.1:{ports[0]}/f", timeout=3)
            self.assertEqual(e.exception.code, 404)                                     # never through the outside door
        finally:
            agent.CLIPS, agent.OUT_PORT, agent.FACE_PORT = old


class LineRunout(unittest.TestCase):
    def test_runout(self):
        import datetime as dt
        td = dt.date(2026, 12, 21)
        days = {f"2026-12-{d}": 14e9 for d in range(15, 21)}
        ln = {"name": "خط الـ 225 جيجا", "gb": 225, "left_gb": 127.6, "day": 15, "factor": 1.0, "role": "active"}
        r = agent._line_runout(ln, days, td)
        self.assertIn("127.6", r); self.assertIn("30/12", r)
        self.assertIn("15/1", agent._line_runout({**ln, "left_gb": 900}, days, td))
        self.assertIn("خلص", agent._line_runout({**ln, "left_gb": 0}, days, td))
        self.assertIn("مفيش أيام كفاية", agent._line_runout(ln, {"2026-12-20": 1e9}, td))
        self.assertIsNone(agent._line_runout({**ln, "role": "standby"}, {"2026-12-19": 1e8, "2026-12-20": 1e8}, td))
        self.assertIsNone(agent._line_runout({**ln, "left_gb": None}, days, td))


class ClearerUsageNames(unittest.TestCase):
    """Dec 23 «ال TOP 4 اصلا مش واضحين … ابذل مجهود اكبر فتصنيف الاستهلاك»: what the usage-why probe found."""
    def test_google_video_caches_are_youtube(self):
        self.assertEqual(agent._label(["", "lclhra-az-in-f3.1e100.net", "GOOGLE Google LLC", 0]), "YouTube")
        self.assertEqual(agent._label(["", "pnlhra-aa-in-f1.1e100.net", "", 0]), "YouTube")
        self.assertEqual(agent._label(["", "lcfraa-by-in-f4.1e100.net", "GOOGLE Google LLC", 0]), "YouTube")
        # Google's front doors stay Google (they are search, maps, apis… too)
        self.assertEqual(agent._label(["", "lhr48s06-in-f6.1e100.net", "GOOGLE Google LLC", 0]), "Google (حاجات تانية)")

    def test_a_dns_name_beats_the_network_owner(self):
        self.assertEqual(agent._label(["registry.npmjs.org", "", "CLOUDFLARENET Cloudflare, Inc.", 0]), "npm (تحميلات برامج للمطورين)")
        self.assertEqual(agent._label(["files.example.org", "", "CLOUDFLARENET Cloudflare, Inc.", 0]), "example.org")
        self.assertEqual(agent._label(["", "", "CLOUDFLARENET Cloudflare, Inc.", 0]), "Cloudflare (مواقع كتير)")
        self.assertEqual(agent._label(["rr3---sn-x.googlevideo.com", "", "GOOGLE", 0]), "YouTube")

    def test_teams_relays_by_address(self):
        names = {"52.112.164.148": ["", "", "MSFT Microsoft Corporation", 0], "52.96.1.1": ["", "", "MSFT Microsoft Corporation", 0]}
        with tempfile.TemporaryDirectory() as d, mock.patch.object(agent, "USAGE_NAMES", os.path.join(d, "un.json")), \
                mock.patch.object(agent, "_ip_names", lambda ips, dns: names):
            per, _ = agent._flows_record("192.168.3.5 52.112.164.148 9000000\n192.168.3.5 52.96.1.1 1000000\n==dns\n", {"192.168.3.5": "aa"})
        self.assertEqual(per["aa"].get("Microsoft Teams"), 9000000)
        self.assertEqual(per["aa"].get("Microsoft (حاجات تانية)"), 1000000)


class RentedServersSaidPlainly(unittest.TestCase):
    def test_vpn_names(self):
        self.assertEqual(agent._hosted_vpn_name("Legend Next (مش واضح)"), "Legend Next (سيرفر مأجر)")
        self.assertEqual(agent._hosted_vpn_name("NovaCloudHosting (مش واضح)"), "NovaCloudHosting (سيرفر مأجر)")
        self.assertIsNone(agent._hosted_vpn_name("Netflix (أفلام)"))
        with tempfile.TemporaryDirectory() as d:
            p = os.path.join(d, "l.json"); json.dump({"مش معروف (NET-151)": "Legend Next (مش واضح)", "x": "YouTube", "__tries__": {}}, open(p, "w"))
            with mock.patch.object(agent, "NAME_LEARNED", p), mock.patch("os.path.exists", lambda f: False if "usage_vpn" in f else os.path.isfile(f)), \
                    mock.patch("builtins.open", wraps=open) as _o, mock.patch.object(agent, "diag", lambda *a: None):
                try: agent.usage_vpn_names_1224_once()
                except OSError: pass
            got = json.load(open(p))
        self.assertEqual(got["مش معروف (NET-151)"], "Legend Next (سيرفر مأجر)"); self.assertEqual(got["x"], "YouTube")


class PhoneWhereIsAWord(unittest.TestCase):
    """Dec 26: the phone sends where it is, the house answers only the word (home / work / shop / out) from the one shared copy"""
    P = {"home": {"p": "30.000000,31.000000"}, "work": {"p": "30.050000,31.050000"}, "shop": {"p": "30.001500,31.000000"}}
    def w(self, la, lo, acc=20):
        with mock.patch.object(agent.farida_car, "places", return_value=self.P): return agent.phone_where({"la": la, "lo": lo, "acc": acc})
    def test_words(self):
        self.assertEqual(self.w(30.0003, 31.0002)["where"], "home")
        self.assertEqual(self.w(30.0501, 31.0499)["where"], "work")
        self.assertEqual(self.w(30.0015, 31.0)["where"], "shop")          # nearer the shop than home: the shop
        self.assertEqual(self.w(30.2, 31.2)["where"], "out")
    def test_nothing_of_the_place_comes_back(self):
        r = self.w(30.0003, 31.0002)
        self.assertNotIn("30.", json.dumps(r)); self.assertEqual(set(r), {"where", "known"})
    def test_vague_or_bad(self):
        self.assertEqual(self.w(30.0, 31.0, acc=2000)["where"], "")
        self.assertEqual(agent.phone_where({"la": "x"})["where"], "")
        with mock.patch.object(agent.farida_car, "places", return_value={}): self.assertEqual(agent.phone_where({"la": 30, "lo": 31, "acc": 5})["where"], "out")


class PhonePlaceGo(unittest.TestCase):
    """Dec 26: one place for the call's map, only from the home Wi-Fi / Tailscale, kept in the house's outbox (never ntfy)"""
    def run_(self, place, **m):
        kept = []
        msg = {"id": "c-dev-1", "command": json.dumps({"op": "farida_place_go", "place": place}), "_lan": True, "_door": "in", **m}
        with mock.patch.object(agent.farida_car, "places", return_value={"home": {"p": "30.000000,31.000000"}}), \
             mock.patch.object(agent.ntfy, "keep", side_effect=lambda s, p: kept.append(p)), mock.patch.object(agent.ntfy, "publish") as pub:
            agent.devices(msg)
        self.assertFalse(pub.called); return kept[-1]
    def test_place(self):
        self.assertEqual(self.run_("home")["p"], "30.000000,31.000000")
        self.assertEqual(self.run_("work"), {"id": "c-dev-1", "kind": "devices", "p": "", "why": "not known"})
    def test_refused(self):
        for m in ({"_lan": False}, {"_door": "out"}, {"_farida": True}): self.assertEqual(self.run_("home", **m)["p"], "")
        self.assertEqual(self.run_("../x")["p"], "")


class CertificateNames(unittest.TestCase):
    """Dec 24 «مهم جدا توصل لاسم كل حاجه بتروح فين»: an address with no site name is named by its certificate."""
    def test_moves_bytes_and_names_the_owner(self):
        with tempfile.TemporaryDirectory() as d:
            un, ipn, ln = (os.path.join(d, x) for x in ("un.json", "ipn.json", "ln.json"))
            json.dump({"days": {"2026-12-23": {"aa": {"مش معروف (NET-151)": 9e8}}}, "gip": {"2026-12-23": {"aa": {"1.2.3.4": 9e8}}}}, open(un, "w"))
            json.dump({"1.2.3.4": ["", "", "NET-151 Legend Next", 0], "1.2.3.5": ["", "", "NET-151 Legend Next", 0]}, open(ipn, "w"))
            json.dump({"مش معروف (NET-151)": "Legend Next (سيرفر مأجر)"}, open(ln, "w"))
            with mock.patch.multiple(agent, USAGE_NAMES=un, IP_NAMES=ipn, NAME_LEARNED=ln, _ipn={}, _CERT_TRIED={}, diag=lambda *a: None), \
                    mock.patch.object(agent, "_cert_name", lambda ip, timeout=5: "rr1.sn-abc.googlevideo.com"):
                got = agent.cert_names_once()
            u = json.load(open(un)); l = json.load(open(ln))
        self.assertEqual(set(got), {"1.2.3.4", "1.2.3.5"})
        self.assertEqual(u["days"]["2026-12-23"]["aa"], {"YouTube": 9e8})
        self.assertEqual(l["مش معروف (NET-151)"], "YouTube (من شهادته)")


class RoutineLinesDontEatTheDay(unittest.TestCase):
    """Dec 26: with the TV asleep one line every 5 min opened a -diag post of its own; the day's posts ran out and -diag went silent."""
    def test_a_routine_line_rides_with_the_next_real_one(self):
        src = open(agent.__file__, encoding="utf-8").read()
        a = src.index("\ndef diag("); ns = {"threading": mock.Mock(), "time": mock.Mock(), "ntfy": mock.Mock(), "RUNNING": "abcdefg1", "DIAG_QUIET_S": agent.DIAG_QUIET_S,
                                           "_diag": {"q": [], "lock": agent.threading.Lock(), "th": None, "at": 0.0}}
        exec(src[a:src.index("\ndef cam_log(", a)], ns)      # the real one (other tests replace agent.diag)
        ns["time"].strftime.return_value = ""; ns["time"].time.return_value = 1e6
        Th = ns["threading"].Thread; Th.return_value.is_alive.return_value = False
        ns["_diag"]["at"] = 1e6 - 60
        for i in range(200): ns["diag"]("still asleep", quiet=True)
        self.assertEqual(Th.call_count, 0); self.assertLessEqual(len(ns["_diag"]["q"]), 80)
        ns["diag"]("a camera failed"); self.assertEqual(Th.call_count, 1)      # a real line goes out, the routine ones with it
        Th.call_args.kwargs["target"]()
        out = ns["ntfy"].publish.call_args.args[1]["lines"]
        self.assertEqual(out[-1], "a camera failed"); self.assertIn("still asleep", out); self.assertEqual(ns["_diag"]["q"], [])
        ns["time"].time.return_value = 1e6 + agent.DIAG_QUIET_S + 1            # hours of nothing: a sign of life goes out
        ns["diag"]("still asleep", quiet=True); self.assertEqual(Th.call_count, 2)


class CarCamOnHerSeenScreen(unittest.TestCase):
    """Dec 27 «الكاميرات لسه بتعرض ٢ بس»: her screen keeps only [A-Za-z0-9_-] camera names: «Car Cam» goes as «Car_Cam»."""
    def test_ids(self):
        import re as _re
        for n in ("Car Cam", "Car Cam 2", "Cam2"):
            self.assertRegex(agent._cam_id(n), r"^[A-Za-z0-9_-]{1,40}$")
        self.assertEqual(agent._cam_id("Car Cam 2"), "Car_Cam_2")
        x = {"id": "a" * 12, "t": 1.0, "at": 1.0, "cam": "Car Cam", "label": "", "img": b"", "name": "x.mp4", "from": 0, "till": 1}
        self.assertEqual(agent._fev_pub(x, False)["cam"], "Car_Cam")


class HuskyJoins(unittest.TestCase):
    """Dec 27 «عايز اضيف كاميرا جديده»: Husky goes into the cameras at once; its link only with the code."""
    def test_listed_then_waits_for_the_code(self):
        import tempfile, json as _j, os as _os
        d = tempfile.mkdtemp()
        cf, rf = _os.path.join(d, "c.json"), _os.path.join(d, "r.json")
        _j.dump({"cameras": [{"name": "Cam2"}]}, open(cf, "w")); _j.dump({}, open(rf, "w"))
        with mock.patch.object(agent, "CAM_FILE", cf), mock.patch.object(agent, "RTSP_FILE", rf), \
             mock.patch.object(agent, "_cam_codes", return_value={}):
            self.assertEqual(agent.husky_join_once(ip="10.0.0.9"), "listed")
            self.assertEqual(agent.husky_join_once(ip="10.0.0.9"), "listed")
        names = [c["name"] for c in _j.load(open(cf))["cameras"]]
        self.assertEqual(names, ["Cam2", "Husky"])
        self.assertEqual(_j.load(open(rf)), {})
        self.assertEqual(agent.husky_join_once(ip=""), "") if not agent._husky_ip() else None


class CamCodeWithASign(unittest.TestCase):
    """Dec 27: Husky's new password has a sign in it: kept; what breaks an rtsp URL is refused."""
    def test_signs(self):
        import re as _re
        for ok in ("MIBLBR", "Ab$12345", "x!y_z-9.~"): self.assertRegex(ok, "^" + agent.CAM_CODE_RE + "$")
        for bad in ("ab:cd", "a@bcd", "ab/cd", "ab%2F", "ab cd"): self.assertIsNone(_re.fullmatch(agent.CAM_CODE_RE, bad))


class LiveTvNeverFromClaude(unittest.TestCase):
    """Dec 27: the TV's live view is never opened through the house tool (his rule: never live_tv as a test)."""
    def test_refused(self):
        import mcp_server
        called = []
        old = mcp_server.HOOKS.get("house")
        mcp_server.HOOKS["house"] = lambda *a: called.append(a) or "ran"
        try:
            r = mcp_server.house({"action": "live_tv"})
            self.assertEqual(called, [])
            self.assertIn("ممنوع", json.dumps(r, ensure_ascii=False))
        finally:
            if old is None: mcp_server.HOOKS.pop("house", None)
            else: mcp_server.HOOKS["house"] = old


class EveryCameraOnTheTv(unittest.TestCase):
    """Dec 27: the TV showed 4 of 5 (Husky missing): the list Claude TV gets holds every camera that is on, no cap of 4."""
    def test_all_five(self):
        d = tempfile.mkdtemp()
        names = ["Cam2", "Cam3", "Car Cam", "Car Cam 2", "Husky"]
        rt, cf = os.path.join(d, "r.json"), os.path.join(d, "c.json")
        json.dump({n: f"rtsp://10.0.0.{i}:554/h264/ch1/sub/av_stream" for i, n in enumerate(names)}, open(rt, "w"))
        json.dump({"cameras": [{"name": n, "label": n} for n in names]}, open(cf, "w"))
        old = (agent.RTSP_FILE, agent.CAM_FILE, agent._off_cams)
        agent.RTSP_FILE, agent.CAM_FILE, agent._off_cams = rt, cf, lambda: set()
        try:
            got = agent.live_cams_now()
            self.assertEqual(sorted(c["n"] for c in got), sorted(names))
            agent._off_cams = lambda: {"Husky"}
            self.assertNotIn("Husky", [c["n"] for c in agent.live_cams_now()])
        finally:
            agent.RTSP_FILE, agent.CAM_FILE, agent._off_cams = old
            shutil.rmtree(d, ignore_errors=True)


class CamerasSoundAlikeAndInStep(unittest.TestCase):
    """Dec 27: Car Cams far louder than the rest, and every tile the same moment (a second at most)."""
    def test_levels_and_waits(self):
        old_l, old_g = dict(agent.CAM_LOUD), dict(agent.RING_LAG)
        try:
            agent.CAM_LOUD.clear(); agent.CAM_LOUD.update({"Cam2": [-30], "Cam3": [-24], "Car Cam": [-15], "Car Cam 2": [-16], "Husky": [-73]})
            self.assertLess(agent.cam_vol("Car Cam"), 50)      # 8-9 dB over the middle one: brought well down
            self.assertGreater(agent.cam_vol("Cam2"), 100)     # the quiet one raised
            self.assertEqual(agent.cam_vol("Husky"), 200)      # a mute microphone is no reference
            agent.RING_LAG.clear(); agent.RING_LAG.update({"Cam2": 3.5, "Cam3": 2.0, "Car Cam": 1.0})
            self.assertEqual(agent.cam_wait("Cam2"), 0)
            self.assertEqual(agent.cam_wait("Car Cam"), 2500)
            self.assertEqual(agent.cam_wait("Husky"), 0)
        finally:
            agent.CAM_LOUD.clear(); agent.CAM_LOUD.update(old_l); agent.RING_LAG.clear(); agent.RING_LAG.update(old_g)


class DoNotDisturbSilencesFirst(unittest.TestCase):
    """Dec 29: «صوت الكاميرات اشتغل عالتلفزيون… مع اني عامل عدم ازعاج»: an event under «متزعجنيش» silences the TV before
    the picture, not after it."""
    def test_volume_zero_before_the_picture(self):
        calls = []
        with mock.patch.object(agent, "tv", side_effect=lambda *a, **k: calls.append(a) or ""), \
             mock.patch.object(agent, "dnd_now", return_value="sound"), \
             mock.patch.dict(agent.EVLIVE, {"on": 1}), mock.patch.dict(agent.TV_ORIGIN, {"vol0": "12"}, clear=True):
            agent._dnd_mute_first()
        self.assertIn(("vol", "0"), calls)

    def test_the_mute_key_first_and_lifted_after(self):   # Dec 29: «استعمل زرار mute … اسرع من انك تخفض الصوت»
        calls = []
        def tv(*a, **k): calls.append(a); return "muted" if a == ("mute", "on") else ""
        with mock.patch.object(agent, "tv", side_effect=tv), mock.patch.object(agent, "dnd_now", return_value="sound"), \
             mock.patch.object(agent, "_tvo_save"), mock.patch.dict(agent.EVLIVE, {"on": 1}), \
             mock.patch.dict(agent.TV_ORIGIN, {"vol0": "12", "was_on": True}, clear=True):
            agent._dnd_mute_first()
            self.assertEqual(calls, [("mute", "on")])   # no slow volume walk
            self.assertIsNone(agent._live_vol())        # and nothing brought down after the picture
            agent._unmute_back(dict(agent.TV_ORIGIN))
        self.assertIn(("mute", "off"), calls)

    def test_a_mute_that_didnt_take_goes_to_zero_and_is_lifted_after(self):   # Dec 31: aloud with «متزعجنيش» on
        calls = []
        def tv(*a, **k): calls.append(a); return "mute didn't take" if a == ("mute", "on") else ""
        with mock.patch.object(agent, "tv", side_effect=tv), mock.patch.object(agent, "dnd_now", return_value="sound"), \
             mock.patch.object(agent, "_tvo_save"), mock.patch.dict(agent.EVLIVE, {"on": 1}), \
             mock.patch.dict(agent.TV_ORIGIN, {"vol0": "12", "was_on": True}, clear=True):
            agent._dnd_mute_first()
            self.assertIn(("vol", "0"), calls)
            agent._unmute_back(dict(agent.TV_ORIGIN))
        self.assertIn(("mute", "off"), calls)   # (it reads first: pressed only if a late mute took)

    def test_his_own_mute_stays(self):
        calls = []
        def tv(*a, **k): calls.append(a); return "muted already" if a == ("mute", "on") else ""
        with mock.patch.object(agent, "tv", side_effect=tv), mock.patch.object(agent, "dnd_now", return_value="sound"), \
             mock.patch.object(agent, "_tvo_save"), mock.patch.dict(agent.EVLIVE, {"on": 1}), \
             mock.patch.dict(agent.TV_ORIGIN, {"was_on": True}, clear=True):
            agent._dnd_mute_first(); agent._unmute_back(dict(agent.TV_ORIGIN))
        self.assertNotIn(("mute", "off"), calls)

    def test_nothing_without_it(self):
        calls = []
        with mock.patch.object(agent, "tv", side_effect=lambda *a, **k: calls.append(a) or ""), \
             mock.patch.object(agent, "dnd_now", return_value=None), mock.patch.dict(agent.EVLIVE, {"on": 1}):
            agent._dnd_mute_first()
        self.assertEqual(calls, [])
        with mock.patch.object(agent, "tv", side_effect=lambda *a, **k: calls.append(a) or ""), \
             mock.patch.object(agent, "dnd_now", return_value="sound"), mock.patch.dict(agent.EVLIVE, {"on": 0}):
            agent._dnd_mute_first()   # he opened it himself: it plays as usual
        self.assertEqual(calls, [])


class LiveViewStraightFromTheRelay(unittest.TestCase):
    """Dec 30 «بطيئة جدا وبتفضل تفصل وتروح وتيجي»: the live view takes the relay straight, never the levelled copies (a
    second pull from each camera, started when watched, probed at the event's moment)."""
    def test_no_levelled_path(self):
        agent._lvl["ok"] = {"Cam2"}
        with mock.patch.object(agent, "_lvl_refresh") as ref, mock.patch.object(agent, "_tv_url", side_effect=lambda u, lan: u):
            out = agent._live_cams({"Cam2": "rtsp://127.0.0.1:8554/cam2"}, {"Cam2": "Cam2"}, "192.168.3.2")
        agent._lvl["ok"] = set()
        ref.assert_not_called()
        self.assertEqual(out[0]["lo"], "rtsp://127.0.0.1:8554/cam2")


class OneCameraSpeaksAtATime(unittest.TestCase):
    """Dec 30 «الصوت بيتكلم مرتين او 3 مرات … زي ايكو»: the screens play one camera's sound, the one somebody speaks at."""
    def test_the_one_above_its_own_background(self):
        base = {"Car Cam": -24, "Husky": -73, "Cam2": -50}
        # Car Cam is the loudest as a number, but Husky jumps 15 dB above its own quiet: Husky speaks
        self.assertEqual(agent.speaker_pick({"Car Cam": -23, "Husky": -58, "Cam2": -49}, base, "", 0, 100), "Husky")

    def test_nobody_speaks_keeps_the_last(self):
        self.assertEqual(agent.speaker_pick({"Car Cam": -24, "Husky": -72}, {"Car Cam": -24, "Husky": -73}, "Cam2", 0, 100), "Cam2")

    def test_held_a_moment_and_while_it_still_speaks(self):
        base = {"A": -50, "B": -50}
        self.assertEqual(agent.speaker_pick({"A": -40, "B": -30}, base, "A", 99.5, 100), "A")    # just taken: held
        self.assertEqual(agent.speaker_pick({"A": -32, "B": -30}, base, "A", 90, 100), "A")      # still speaks about as loud
        self.assertEqual(agent.speaker_pick({"A": -45, "B": -30}, base, "A", 90, 100), "B")      # another speaks clearly louder
