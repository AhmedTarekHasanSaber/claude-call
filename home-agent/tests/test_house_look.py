"""Dec 28: `house_look` looks and nothing else (its readOnlyHint is a promise), and `house` stays as it was."""
from unittest import mock
import json, os, sys, tempfile, threading, time, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("CLAUDE_CALL_CHANNEL", "test"); os.environ.setdefault("CLAUDE_CALL_HOME_SECRET", "test")
import agent, mcp_server  # noqa: E402

TOOL = {t["name"]: t for t in mcp_server.TOOLS}
FARIDA_OK = ("", "state", "events", "net", "mind", "ears", "ears hits", "ears log", "map", "car", "faces", "birthdays", "marks", "marks 5", "talks", "talks 5", "talks 5 10", "talks find كلمة")
FARIDA_NO = ("fetch", "install", "reload", "restart", "logs", "ping", "pair", "pair car", "tablet -", "tablet 10.0.0.5", "events on", "events off", "events try", "digest", "mind digest", "ears start",
             "ears restart", "wifi try", "mic on", "mic off", "apps", "apps off plex", "voice Kore", "voices", "voices off", "voices forget", "voices lab", "kid x", "nick x", "selftest", "bench",
             "place x", "map get", "pin", "pin x", "car forget", "board", "meet", "meet try", "faces album", "talks find", "talks find a\nfetch", "state\nfetch", "state fetch", "STATE", "nonsense")
HOUSE_NO = ("state", "clips_tv", "live_tv", "disk", "tvprobe", "lgtv", "brain", "swap", "tailscale", "whasync", "pause", "resume", "cam_code", "rename", "sheet_seen", "fields", "", "nonsense")

# every write, start and connection Python makes passes here while SEEN is a list
SEEN = None
def _audit(ev, a):
    if SEEN is None: return
    if ev == "open" and isinstance(a[2], int) and a[2] & (os.O_WRONLY | os.O_RDWR | os.O_CREAT | os.O_TRUNC | os.O_APPEND): SEEN.append(f"open for writing {a[0]}")
    elif ev in ("os.remove", "os.rename", "os.rmdir", "os.mkdir", "os.chmod", "os.truncate", "os.link", "os.symlink", "os.utime", "os.system", "os.kill", "subprocess.Popen", "socket.connect",
                "socket.sendto", "socket.bind", "urllib.Request") or ev.startswith("shutil."): SEEN.append(f"{ev} {str(a)[:120]}")
sys.addaudithook(_audit)


class Refused(unittest.TestCase):
    def setUp(self):
        self.got = []
        p = mock.patch.dict(mcp_server.HOOKS, {"look": lambda *a: self.got.append(a) or "seen", "house": lambda *a: self.got.append(("HOUSE",) + a) or "ran"}); p.start(); self.addCleanup(p.stop)
    def no(self, **args):
        r = mcp_server.house_look(args)
        self.assertTrue(r["isError"], args); self.assertIn("Nothing was done", r["content"][0]["text"]); self.assertEqual(self.got, [], args)

    def test_changing_actions(self):
        for a in HOUSE_NO: self.no(action=a)
        for n in FARIDA_NO: self.no(action="farida", name=n)
        self.no()

    def test_every_action_of_house_is_judged(self):   # a new action of `house` is refused here until somebody reads what it does
        self.assertEqual(set(TOOL["house"]["inputSchema"]["properties"]["action"]["enum"]), set(mcp_server.LOOKS) | {a for a in HOUSE_NO if a not in ("", "nonsense")})
        self.assertFalse(set(mcp_server.LOOKS) & set(HOUSE_NO))

    def test_no_side_doors(self):
        self.no(action="log", mac="cam_code:Cam1:ABCDEF")   # `house` saves a camera's code under any action
        self.no(action="diag", mac="diag"); self.no(action="net", minutes=5); self.no(action="names", by="sheet"); self.no(action="usage", name="x")
        for x in (["swap"], {"a": 1}, None, True): self.no(action=x); self.no(action="farida", name=x) if x else None
        self.no(action="diag", lines=float("inf")); self.no(action="log", probe="lgtv"); self.no(action="log", lines=5); self.no(action="diag", lines="many")

    def test_looks_get_through(self):
        for a in mcp_server.LOOKS: self.assertFalse(mcp_server.house_look({"action": a})["isError"], a)
        for n in FARIDA_OK: self.assertFalse(mcp_server.house_look({"action": "farida", "name": n})["isError"], n)
        mcp_server.house_look({"action": "diag", "probe": "lgtv", "lines": 30}); self.assertEqual(self.got[-1], ("diag", "lgtv", 30, ""))
        mcp_server.house_look({"action": "farida"}); self.assertEqual(self.got[-1], ("farida", "", 0, "state"))
        self.assertFalse([g for g in self.got if g[0] == "HOUSE"])

    def test_labels(self):
        self.assertIs(TOOL["house_look"]["annotations"]["readOnlyHint"], True)
        for n, t in TOOL.items():
            if n != "house_look": self.assertFalse((t.get("annotations") or {}).get("readOnlyHint"), n)   # they change, ring or send
        self.assertFalse(TOOL["house_look"]["inputSchema"]["additionalProperties"])
        self.assertIn("house_look", TOOL["house"]["description"])

    def test_over_the_wire(self):
        r = mcp_server.rpc({"id": 1, "method": "tools/list"}); self.assertIn("house_look", [t["name"] for t in r["result"]["tools"]])
        r = mcp_server.rpc({"id": 2, "method": "tools/call", "params": {"name": "house_look", "arguments": {"action": "farida", "name": "fetch"}}})
        self.assertTrue(r["result"]["isError"]); self.assertEqual(self.got, [])

    def test_house_as_before(self):
        mcp_server.house({"action": "farida", "name": "fetch"}); self.assertEqual(self.got[-1], ("HOUSE", "farida", "", 0, "fetch"))
        mcp_server.house({"action": "log"}); self.assertEqual(self.got[-1], ("HOUSE", "log"))


class TouchesNothing(unittest.TestCase):
    """the real answers, with every write, process, connection, thread and message watched"""
    def setUp(self):
        self.d = tempfile.mkdtemp(); self.said = []
        now = time.time(); mac = "aa:bb:cc:00:00:01"; day = time.strftime("%Y-%m-%d")
        def put(k, v): p = os.path.join(self.d, k.lower()); open(p, "w", encoding="utf-8").write(v if isinstance(v, str) else json.dumps(v)); return p
        self.ev = put("EVENTS", "".join(json.dumps({"t": round(now) - 9000 + i, "k": "net", "x": str(i)}) + "\n" for i in range(4200)))   # past the length at which the app's look shortens it
        calls = os.path.join(self.d, "calls"); os.mkdir(calls); open(os.path.join(calls, time.strftime("%Y-%m") + ".jsonl"), "w").write(json.dumps({"title": "x", "tl": []}) + "\n")
        for k, v in {"EVENTS": self.ev, "CALLS_DIR": calls, "CAM_LOG": put("CAM_LOG", "line\n"), "TV_WAKE_LOG": put("TV_WAKE_LOG", "woke\n"), "NETDEV": put("NETDEV", {"init": 1, "devs": {mac: {"ip": "10.0.0.5", "last": now}}}),
                     "USAGE": put("USAGE", {"days": {day: {mac: [5e8, 1e8]}}, "names": {mac: "Tab"}}), "USAGE_NAMES": put("USAGE_NAMES", {"days": {day: {mac: {"YouTube": 4e8}}}, "first": {"YouTube": day}}),
                     "DEV_NAMES": put("DEV_NAMES", {mac: {"name": "Tab", "at": now}}), "NETCUTS": put("NETCUTS", {"cuts": [[now - 60, now]], "ping": [[now, 20]]}),
                     "FARIDA_TAB": put("FARIDA_TAB", {"ip": "10.0.0.5", "mac": mac}), "FARIDA_FILE": put("FARIDA_FILE", {"key": "k"}), "CLIPS": self.d, "FARIDA_CONF": put("FARIDA_CONF", {"call": "طارق"}), "VOICE_FILE": put("VOICE_FILE", '{"v": 1, "p": {'),   # half a file: reading it for the first time puts it aside
                     "_vox": dict(agent._vox, loaded=False, again=0), "FARIDA_PEOPLE": put("FARIDA_PEOPLE", [{"id": "p1", "name": "سعيد", "role": "guest"}]), "FARIDA_MIND": put("FARIDA_MIND", {}),
                     "_FARIDA_MEM": dict(agent._FARIDA_MEM, list=None), "_clipsl": {"key": None, "v": []}, "_farida_net_c": {"t": 0, "v": None},
                     "_mind": dict(agent._mind, store=None, past=[], talks=[{"at": now, "who": ["p1"], "log": "1", "lines": [{"r": "he", "t": "كلمة من سعيد"}]}])}.items():
            p = mock.patch.object(agent, k, v); p.start(); self.addCleanup(p.stop)
        for o, k in ((agent, "diag"), (agent.ntfy, "publish"), (agent, "run_claude"), (agent, "house_event"), (agent, "tv"), (threading.Thread, "start")):
            p = mock.patch.object(o, k, side_effect=lambda *a, _k=k, **kw: self.said.append(_k)); p.start(); self.addCleanup(p.stop)
        p = mock.patch.object(agent, "_voices", agent.farida_voice.Voices(agent.VOICE_FILE)); p.start(); self.addCleanup(p.stop)
        p = mock.patch.dict(mcp_server.HOOKS, {"look": agent.house_look, "house": agent.house_mcp}); p.start(); self.addCleanup(p.stop)

    def look(self, **args):
        global SEEN
        SEEN = []
        try: r = mcp_server.house_look(args)
        finally: seen, SEEN = SEEN, None
        self.assertFalse(r["isError"], (args, r)); self.assertEqual((seen, self.said), ([], []), args)
        return r["content"][0]["text"]

    def test_house(self):
        for a in mcp_server.LOOKS: self.assertTrue(self.look(action=a) or a == "diag", a)
        self.assertIn("no /data/", self.look(action="diag", probe="../etc/passwd"))
        self.assertIn("woke", self.look(action="log")); self.assertIn("Tab", self.look(action="usage"))

    def test_farida(self):
        for n in FARIDA_OK:
            if n != "ears log": self.assertTrue(self.look(action="farida", name=n), n)
        self.assertIn("app_on_nas", self.look(action="farida"))

    def test_ears_log_only_reads(self):   # the one that asks the NAS itself: docker's own words and the last lines
        with mock.patch.object(agent.subprocess, "run", return_value=mock.Mock(stdout="up", stderr="")) as run: self.look(action="farida", name="ears log")
        self.assertEqual(run.call_count, 1); cmd = run.call_args[0][0][-1]
        self.assertNotRegex(cmd, r"docker (?!inspect|stats|events|logs)\w+|(?:^|[;|&(])\s*(?:sudo |xargs )?(?:rm|mv|cp|kill|tee|touch|mkdir|systemctl|service|reboot)\b|sed -i|>(?!&1|/dev/null)")

    def test_a_broken_voices_book_is_left_where_it_is(self):
        self.assertIn("كلمة", self.look(action="farida", name="talks find كلمة")); self.assertNotIn("سعيد", self.look(action="farida", name="talks"))   # (the names stay out as before)
        self.look(action="farida", name="mind"); self.assertTrue(os.path.exists(agent.VOICE_FILE))
        agent.house_mcp("farida", name="mind"); self.assertFalse(os.path.exists(agent.VOICE_FILE))   # `house`: put aside, as before

    def test_a_broken_usage_file_is_not_reported_from_a_look(self):
        open(agent.USAGE, "w").write("[]")
        with mock.patch.object(agent, "_farida_mac", side_effect=ValueError("x")): self.look(action="farida"); self.assertEqual(open(agent.CAM_LOG).read(), "line\n")

    def test_a_clip_is_only_measured(self):
        open(os.path.join(self.d, "Cam1.mp4"), "w").write("x")
        with mock.patch.object(agent.subprocess, "run", return_value=mock.Mock(stdout="{}")) as run: self.assertIn("Cam1.mp4", self.look(action="events"))
        self.assertEqual({c[0][0][0] for c in run.call_args_list}, {"ffprobe"})

    def test_the_agent_refuses_too(self):
        for a, n in (("swap", ""), ("state", ""), ("farida", "fetch"), ("farida", "install")): self.assertEqual(agent.house_look(a, name=n), "only looking here")
        self.assertEqual(self.said, []); self.assertFalse(getattr(agent._looking, "on", False))

    def test_the_logbook_keeps_its_length(self):
        n = os.path.getsize(self.ev); self.look(action="events"); self.assertEqual(os.path.getsize(self.ev), n)
        agent.house_mcp("events"); self.assertLess(os.path.getsize(self.ev), n)   # `house` and the app: as before

    def test_the_watch_sees(self):   # what is left out would be caught here
        global SEEN
        SEEN = []
        try: agent.house_mcp("events")
        finally: seen, SEEN = SEEN, None
        self.assertTrue(any("open for writing" in x for x in seen))
        agent.house_mcp("log"); self.assertIn("tv", self.said)


if __name__ == "__main__": unittest.main()
