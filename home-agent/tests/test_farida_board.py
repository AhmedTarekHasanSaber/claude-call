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

    def test_week_ends_saturday_midnight_cairo(self):
        B.add("star", "a", self.t(2026, 12, 26, 23, 59))   # Saturday night
        self.assertEqual(B.get(self.t(2026, 12, 26, 23, 59, 30))["star"], 1)
        v = B.get(self.t(2026, 12, 27, 0, 0, 1))           # Sunday 00:00 = a new week
        self.assertEqual(v["items"], []); self.assertEqual(v["last"]["star"], 1)
        self.assertEqual(datetime.fromtimestamp(B.week_start(self.t(2026, 12, 30, 9)), B.CAIRO).strftime("%a %H:%M"), "Sun 00:00")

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
