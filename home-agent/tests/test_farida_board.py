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
        self.assertIn('if _via_of(ip) != "lan" and not obj.get("kid")', src)                    # the board's own code from the home Wi-Fi only
        self.assertIn('if not outside and self.path.split("?")[0] in ("/board/pair", "/board/op", "/board/fix")', src)   # never the outside door
        self.assertIn("farida_board.other(", src)
        # Dec 28: her place, only after the key, «her» fixed by the house (never from the body), no diag, no point answered
        fx = src[src.index('    if p == "/board/fix":'):src.index('    op = str(obj.get("op") or "farida_board")')]
        self.assertLess(src.index('if not (board or who and p == "/board/fix"): return _board_no(ip, "op")'), src.index('    if p == "/board/fix":'))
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
        # Dec 29: a key that is a place-only phone's is that person's place, even if it is also a board key;
        # Dec 30 (he asked, Heba's phone linked in «أماكني» like the others): a key that is ALSO the board's keeps the board
        import agent as A
        from unittest import mock
        with mock.patch.object(A.farida_board, "key_ok", return_value=False), mock.patch.object(A.farida_places, "more_who", return_value="k1"), \
             mock.patch.object(A.farida_board, "phone_seen") as seen, mock.patch.object(A, "farida_fix_her", return_value=True) as fx, mock.patch.object(A, "_via_of", return_value="lan"):
            self.assertEqual(A._board_post("/board/fix", "10.0.0.9", "ab" * 20, {"ask": 1}), (200, {"ok": True, "on": True}))
            self.assertEqual(fx.call_args[0][2], "k1"); seen.assert_not_called()
            self.assertEqual(A._board_post("/board/op", "10.0.0.9", "ab" * 20, {"op": "farida_board"})[0], 403)   # (a young one's phone never changes the board)
        with mock.patch.object(A.farida_board, "key_ok", return_value=True), mock.patch.object(A.farida_places, "more_who", return_value="k3"), \
             mock.patch.object(A.farida_board, "phone_seen") as seen, mock.patch.object(A, "farida_fix_her", return_value=True) as fx, mock.patch.object(A, "_via_of", return_value="lan"):
            self.assertEqual(A._board_post("/board/fix", "10.0.0.9", "ab" * 20, {"ask": 1})[0], 200)
            self.assertEqual(fx.call_args[0][2], "k3")   # (her place the «أماكني» way)
            self.assertNotEqual(A._board_post("/board/op", "10.0.0.9", "ab" * 20, {"op": "farida_board"})[0], 403)   # (the board stays hers)
        src = open(os.path.join(os.path.dirname(__file__), "..", "agent.py"), encoding="utf-8").read()
        self.assertIn('if self.headers.get("X-Board-App", "") in ("layan", "koky", "phone"): obj["kid"] = 1', src)

    def test_her_row_switch_decides_the_board(self):
        # Dec 31 (he asked): Heba's row in «أماكني» → the stars board 0 = none of it, 1 = to look at, 2 = hers to change
        import agent as A
        from unittest import mock
        def go(lv, op):
            with mock.patch.object(A.farida_board, "key_ok", return_value=True), mock.patch.object(A.farida_places, "more_who", return_value="k3"), \
                 mock.patch.object(A.farida_places, "switches", return_value={"board": lv}), mock.patch.object(A.farida_board, "phone_seen"), \
                 mock.patch.object(A.farida_board, "other", return_value={"farida_board": {"star": 1}}) as other, mock.patch.object(A.farida_say, "kick"):
                return A._board_post("/board/op", "10.0.0.9", "ab" * 20, {"op": op}), other.called
        (c, j), called = go(2, "farida_board_add"); self.assertEqual((c, j["f_board"]), (200, 2)); self.assertTrue(called)
        (c, j), called = go(1, "farida_board"); self.assertEqual((c, j["f_board"]), (200, 1)); self.assertIn("farida_board", j)
        (c, j), called = go(1, "farida_board_add"); self.assertEqual(c, 403); self.assertFalse(called)   # (looking only: nothing changes)
        (c, j), called = go(0, "farida_board"); self.assertEqual((c, j), (200, {"f_board": 0})); self.assertFalse(called)   # (none of it: not even the board's words)
        (c, j), called = go(0, "farida_board_clear"); self.assertEqual(c, 403); self.assertFalse(called)
        with mock.patch.object(A.farida_board, "key_ok", return_value=True), mock.patch.object(A.farida_places, "more_who", return_value=""), mock.patch.object(A.farida_board, "phone_seen"):
            self.assertEqual(A._board_level("ab" * 20), 2)   # (a board phone tied to nobody keeps it all, as before)
            with mock.patch.object(A.farida_board, "get", return_value={"star": 1}): self.assertEqual(A._board_get("10.0.0.9", "ab" * 20)[1]["f_board"], 2)
        with mock.patch.object(A.farida_board, "key_ok", return_value=True), mock.patch.object(A.farida_places, "more_who", return_value="k3"), \
             mock.patch.object(A.farida_places, "switches", return_value={"board": 0}), mock.patch.object(A.farida_board, "phone_seen"):
            self.assertEqual(A._board_get("10.0.0.9", "ab" * 20), (200, {"f_board": 0}))

    def test_her_screen_from_the_house(self):
        # Dec 30 (he asked): her app's screen comes from the house with no new APK; her let-in key only; RAM only
        import agent as A
        from unittest import mock
        page = b'<!DOCTYPE html>\n<meta name="board-native" content="165">' + b"x" * 3000 + b"</html>\n"
        was = dict(A._board_ui_c); A._board_ui_c.update(html=b"", at=0.0)
        try:
            class R:
                def read(s): return page
            with mock.patch.object(A.urllib.request, "urlopen", return_value=R()), mock.patch.object(A, "diag"):
                A._board_ui_fresh()
            with mock.patch.object(A.farida_board, "key_ok", return_value=True):
                self.assertEqual(A._board_ui("1.2.3.4", "k")[:2], (200, page))
            with mock.patch.object(A.farida_board, "key_ok", return_value=False), mock.patch.object(A, "diag"):
                self.assertEqual(A._board_ui("1.2.3.4", "k")[0], 403)
            A._board_ui_c.update(html=b"", at=0.0)
            class Bad:
                def read(s): return b"<html>not ours</html>"
            with mock.patch.object(A.urllib.request, "urlopen", return_value=Bad()), mock.patch.object(A, "diag"):
                A._board_ui_fresh()
            self.assertEqual(A._board_ui_c["html"], b"")   # (a page that isn't ours is never kept)
        finally: A._board_ui_c.clear(); A._board_ui_c.update(was)

    def test_her_screen_signed_for_her_phone(self):
        # Dec 30 (his rule 1, local at home): the page is signed with her phone's own secret, so the house Wi-Fi is enough
        import agent as A, hmac, hashlib
        from unittest import mock
        page = b'<!DOCTYPE html>\n<meta name="board-native" content="165">' + b"x" * 3000 + b"</html>\n"
        was = dict(A._board_ui_c); A._board_ui_c.update(html=page, at=__import__("time").time())
        try:
            with mock.patch.object(A.signing, "SECRET", "s3"), mock.patch.object(A.farida_board, "key_ok", return_value=True):
                self.assertEqual(A._board_ui_signed("/board/uk.json", "192.168.3.9", "ab" * 32)[0], 403)   # (her secret never on a Wi-Fi a stranger may answer)
                uk = A._board_ui_signed("/board/uk.json", "100.64.0.5", "ab" * 32)[1]["uk"]
                n = "0123456789abcdef"
                self.assertEqual(A._board_ui_signed("/board/hi", "192.168.3.9", "ab" * 32, n)[1]["p"], hmac.new(uk.encode(), ("hi|" + n).encode(), hashlib.sha256).hexdigest())   # (the house proves itself)
                self.assertEqual(A._board_ui_signed("/board/hi", "192.168.3.9", "ab" * 32, "zz")[0], 400)
                st, j = A._board_ui_signed("/board/ui.json", "1.2.3.4", "ab" * 32)
                self.assertEqual(st, 200); self.assertEqual(j["html"], page.decode())
                self.assertEqual(j["sig"], hmac.new(uk.encode(), page, hashlib.sha256).hexdigest())
                self.assertNotEqual(uk, A._board_ui_signed("/board/uk.json", "100.64.0.5", "cd" * 32)[1]["uk"])   # (each phone its own)
            with mock.patch.object(A.signing, "SECRET", "s3"), mock.patch.object(A.farida_board, "key_ok", return_value=False), mock.patch.object(A, "diag"):
                self.assertEqual(A._board_ui_signed("/board/uk.json", "1.2.3.4", "ab" * 32)[0], 403)
        finally: A._board_ui_c.clear(); A._board_ui_c.update(was)
