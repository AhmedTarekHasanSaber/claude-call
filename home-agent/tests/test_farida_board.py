# The stars board (Dec 24, AGREEMENTS «فريدة's stars board»): only his phone changes it, the week ends Saturday 12 at night (Cairo)
import os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_board as B
from datetime import datetime


class Board(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp(); B.PATH = os.path.join(self.d, "b.json"); B._mem["s"] = None

    def t(self, *a): return datetime(*a, tzinfo=B.CAIRO).timestamp()

    def test_add_tap_reasons_and_counts(self):
        now = self.t(2026, 12, 24, 10)
        B.add("star", "  رتبت   أوضتها ", now); v = B.add("x", "زعقت", now)
        self.assertEqual((v["star"], v["x"]), (1, 1)); self.assertEqual(v["items"][0]["why"], "رتبت أوضتها")
        self.assertEqual(oct(os.stat(B.PATH).st_mode & 0o777), "0o600")
        B._mem["s"] = None; self.assertEqual(len(B.get(now)["items"]), 2)   # kept on disk
        with self.assertRaises(ValueError): B.add("star", "  ", now)
        with self.assertRaises(ValueError): B.add("heart", "x", now)

    def test_week_ends_saturday_8pm_cairo(self):   # Dec 26: «الساعه ٨ من كل يوم سبت … يتمسحوا كلهم» (8 at night)
        B.add("star", "a", self.t(2026, 12, 26, 19, 59))   # Saturday before 8
        self.assertEqual(B.get(self.t(2026, 12, 26, 19, 59, 30))["star"], 1)
        v = B.get(self.t(2026, 12, 26, 20, 0, 1))          # Saturday 20:00 = a new week
        self.assertEqual(v["items"], []); self.assertEqual(v["last"]["star"], 1)
        B.add("x", "b", self.t(2026, 12, 26, 21, 0)); self.assertEqual(B.get(self.t(2027, 1, 2, 19, 0))["x"], 1)   # it stays the whole week, till the next Saturday 8
        self.assertEqual(datetime.fromtimestamp(B.week_start(self.t(2026, 12, 30, 9)), B.CAIRO).strftime("%a %H:%M"), "Sat 20:00")
        self.assertEqual(datetime.fromtimestamp(B.week_start(self.t(2027, 1, 2, 19, 59)), B.CAIRO).strftime("%d %H:%M"), "26 20:00")

    def test_phone_ops_and_no_tablet(self):
        v = B.phone({"op": "farida_board_add", "k": "star", "why": "ساعدت"})["farida_board"]
        iid = v["items"][0]["id"]
        self.assertEqual(B.phone({"op": "farida_board_edit", "iid": iid, "why": "ساعدت ماما"})["farida_board"]["items"][0]["why"], "ساعدت ماما")
        self.assertEqual(B.phone({"op": "farida_board_name", "name": "N"})["farida_board"]["name"], "N")
        self.assertEqual(B.phone({"op": "farida_board_del", "iid": iid})["farida_board"]["items"], [])
        src = open(os.path.join(os.path.dirname(__file__), "..", "agent.py"), encoding="utf-8").read()
        i = src.index('if str(op or "").startswith("farida_board")'); self.assertIn('msg.get("_farida")', src[i:i + 400])   # the tablet never changes it

    def test_never_through_ntfy(self):
        import ntfy
        self.assertIsNone(ntfy.public({"id": "c1", "kind": "devices", "farida_board": {"name": "N"}, "result": "ok"}))

    def test_counts_never_say_words(self):
        B.add("star", "سر", self.t(2026, 12, 24, 10)); B.set_name("اسم")
        c = B.counts(); self.assertNotIn("سر", c); self.assertNotIn("اسم", c)

    def test_a_star_won_in_a_game(self):   # build 100: his own word (Dec 24, 22:15) is the one way in that isn't his phone
        now = self.t(2026, 12, 24, 17); B.set_name("منة")
        self.assertEqual(B.earn("read", ["منه الله", "نونة"], now)[0], "added"); v = B.get(now); self.assertEqual((v["star"], v["items"][0]["by"], v["items"][0]["why"]), (1, "read", B.GAMES["read"]))
        self.assertEqual(B.earn("read", ["منة"], now + 20)[0], "added"); self.assertEqual(B.get(now)["star"], 1)   # asked again, its answer was lost: one star
        self.assertEqual(B.earn("read", ["سلمى"], now + 100)[0], "other"); self.assertEqual(B.earn("read", [], now + 100)[0], "other"); self.assertEqual(B.get(now)["star"], 1)
        for i in range(1, 7): how = B.earn("read", ["مِنّة"], now + 300 * i)[0]
        self.assertEqual((how, B.get(now)["star"]), ("enough", B.EARN_DAY)); self.assertEqual(B.earn("read", ["منة"], now + 86400)[0], "added")   # tomorrow again
        with self.assertRaises(ValueError): B.earn("other", ["منة"], now)
        B.set_name(""); self.assertEqual(B.earn("read", [], self.t(2026, 12, 27, 9))[0], "other"); self.assertEqual(B.earn("read", ["", "سلمى"], self.t(2026, 12, 27, 9))[0], "added"); self.assertEqual(B.get(self.t(2026, 12, 27, 9, 1))["star"], 1)   # a board with no name: whoever of the house plays, never a face nobody knows; a new week

    def test_the_count_is_of_what_is_there(self):   # Dec 24, 21:29: «الاعداد فيها مش مظبوطه عشان بتعد اللي اتمسح»
        now = self.t(2026, 12, 24, 10); ids = [B.add(k, "سبب", now + i)["items"][-1]["id"] for i, k in enumerate(("star", "star", "x", "star", "x"))]
        for i in (0, 2): B.delete(ids[i], now + 30)
        v = B.get(now + 60); self.assertEqual((v["star"], v["x"], len(v["items"])), (2, 1, 3)); self.assertEqual({x["id"] for x in v["items"]}, {ids[1], ids[3], ids[4]})


if __name__ == "__main__": unittest.main()


class OtherPhone(unittest.TestCase):
    """Dec 25: his wife's phone changes the board like his, with its own key let in by a code from his page"""
    def setUp(self):
        self.d = tempfile.mkdtemp(); B.PATH = os.path.join(self.d, "b.json"); B.KEYS = os.path.join(self.d, "k.json"); B._mem["s"] = None; B._code.update(c="", at=0, tries=0)
        self.key = "ab" * 16

    def test_code_pairs_once_and_ops_follow(self):
        self.assertFalse(B.key_ok(self.key))
        with self.assertRaises(ValueError): B.pair("123456", self.key)          # no code asked yet
        c = B.pair_code()
        with self.assertRaises(ValueError): B.pair(c, "nothex")
        self.assertTrue(B.pair(c, self.key)); self.assertTrue(B.key_ok(self.key))
        self.assertEqual(oct(os.stat(B.KEYS).st_mode & 0o777), "0o600")
        self.assertNotIn(self.key, open(B.KEYS).read())                          # its hash only
        with self.assertRaises(ValueError): B.pair(c, "cd" * 16)                 # a code lets one phone in
        v = B.other({"op": "farida_board_add", "k": "star", "why": "ساعدت"})["farida_board"]; self.assertEqual(v["star"], 1)
        for op in ("farida_board_code", "farida_board_unpair", "net", ""):      # never his own ops
            with self.assertRaises(ValueError): B.other({"op": op})
        self.assertEqual(B.phone({"op": "farida_board"})["farida_board_phones"], 1)
        B.phone({"op": "farida_board_unpair"}); self.assertFalse(B.key_ok(self.key))

    def test_tries_and_time(self):
        c = B.pair_code(now=1000)
        with self.assertRaises(ValueError): B.pair(c, self.key, now=1000 + B.CODE_S + 1)
        c = B.pair_code()
        with self.assertRaises(ValueError): B.pair("٤٨٢٩١٣x", self.key)       # other digits: a wrong try, never a crash
        self.assertEqual(B._code["tries"], 1); c = B.pair_code(); bad = "%06d" % ((int(c) + 1) % 1000000)
        for _ in range(B.CODE_TRIES):
            with self.assertRaises(ValueError): B.pair(bad, self.key)
        with self.assertRaises(ValueError): B.pair(c, self.key)                  # burnt after five wrong ones
        self.assertFalse(B.key_ok(self.key))

    def test_agent_routes(self):
        src = open(os.path.join(os.path.dirname(__file__), "..", "agent.py"), encoding="utf-8").read()
        self.assertIn('if p == "/board/pair":\n        if _via_of(ip) != "lan"', src)                    # the code from the home Wi-Fi only
        self.assertIn('if not outside and self.path.split("?")[0] in ("/board/pair", "/board/op", "/board/fix")', src)   # never the outside door
        self.assertIn("farida_board.other(", src)
        # Dec 28: her place, only after the key, «her» fixed by the house (never from the body), no diag, no point answered
        fx = src[src.index('    if p == "/board/fix":'):src.index('    op = str(obj.get("op") or "farida_board")')]
        self.assertLess(src.index('if not who and not farida_board.key_ok(key) or who and p != "/board/fix": return _board_no(ip, "op")'), src.index('    if p == "/board/fix":'))
        self.assertIn('on = farida_fix_her(f, _via_of(ip) == "lan", who or "her")', fx)                                 # his switch decides (farida_fix_her)
        self.assertNotIn("diag(", fx); self.assertNotIn('obj.get("who")', fx); self.assertIn('return 200, {"ok": True, "on": bool(on)}', fx)
        self.assertIn('if obj.get("ask"): f = None', fx)                                                     # the hourly «is it on?» carries no place
        self.assertIn('if qs.get("sig") == sig: return self._send(200, {"same": True, "sig": sig})', src)   # her quick look: a few bytes when unchanged

    def test_her_places_word(self):
        # Dec 29: her app says in a word what it did with her places (never a point); the house shows it, cleaned and short
        b = B; was = dict(b._seen); b._seen.clear()
        try:
            b.phone_seen("a" * 32, "7|on sent 3m")
            b.phone_seen("b" * 32, "6")
            b.phone_seen("c" * 32, "7|fg <x>30.1,31.2" + "z" * 80)
            v = list(b._seen.values())
            self.assertEqual(v[0], (7, v[0][1], "on sent 3m")); self.assertEqual(v[1][2], ""); self.assertNotIn(",", v[2][2]); self.assertLessEqual(len(v[2][2]), 40)
            src = open(os.path.join(os.path.dirname(__file__), "..", "agent.py"), encoding="utf-8").read()
            self.assertEqual(src.count('self.headers.get("X-Board-V", "") + "|" + self.headers.get("X-Board-P", "")'), 2)
        finally: b._seen.clear(); b._seen.update(was)

    def test_place_only_keys_first(self):
        # Dec 29: a key that is a place-only phone's is that person's place, even if it is also a board key; it is no board phone
        import agent as A
        from unittest import mock
        with mock.patch.object(A.farida_board, "key_ok", return_value=True), mock.patch.object(A.farida_places, "more_who", return_value="k1"), \
             mock.patch.object(A.farida_board, "phone_seen") as seen, mock.patch.object(A, "farida_fix_her", return_value=True) as fx, mock.patch.object(A, "_via_of", return_value="lan"):
            self.assertEqual(A._board_post("/board/fix", "10.0.0.9", "ab" * 20, {"ask": 1}), (200, {"ok": True, "on": True}))
            self.assertEqual(fx.call_args[0][2], "k1"); seen.assert_not_called()
            self.assertEqual(A._board_post("/board/op", "10.0.0.9", "ab" * 20, {"op": "farida_board"})[0], 403)
        src = open(os.path.join(os.path.dirname(__file__), "..", "agent.py"), encoding="utf-8").read()
        self.assertIn('if self.headers.get("X-Board-App", "") in ("layan", "koky"): obj["kid"] = 1', src)

    def test_her_app_build_from_the_house(self):
        # Dec 29 (his rule 1): her app takes its new build from the house; the house keeps GitHub's copy in RAM, checked by its sha256
        import agent as A, hashlib
        from unittest import mock
        apk = b"PK fake apk"; sha = hashlib.sha256(apk).hexdigest()
        was = dict(A._board_app); A._board_app.update(v=0, sha="", apk=b"", at=0.0, busy=False)
        try:
            class R:
                def __init__(s, b): s.b = b
                def read(s): return s.b
            with mock.patch.object(A.urllib.request, "urlopen", return_value=R(('{"versionCode": 15, "sha256": "%s"}' % sha).encode())), mock.patch.object(A, "_gh_whole", return_value=bytearray(apk)), mock.patch.object(A, "diag"):
                A._board_app_fresh()
            self.assertEqual(A._board_app_serve("/board/up.json")[:2], (200, {"versionCode": 15, "sha256": sha}))
            self.assertEqual(A._board_app_serve("/board/up.apk")[1], apk)
            A._board_app.update(v=0, at=0.0)
            with mock.patch.object(A.urllib.request, "urlopen", return_value=R(('{"versionCode": 16, "sha256": "%s"}' % ("0" * 64)).encode())), mock.patch.object(A, "_gh_whole", return_value=bytearray(apk)), mock.patch.object(A, "diag"):
                A._board_app_fresh()
            self.assertEqual(A._board_app["v"], 0)   # (a file that isn't what its sha says is never kept)
            with mock.patch.object(A.threading, "Thread"): self.assertEqual(A._board_app_serve("/board/up.json")[0], 503)
        finally: A._board_app.clear(); A._board_app.update(was)
