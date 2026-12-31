"""«المزيد» on a story of the bulletin (farida_newsmore.py): made-up papers, a made-up writer, no internet"""
import json, os, re, sys, tempfile, time, unittest, urllib.parse
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_news as N, farida_newsmore as M, farida_say

ID, WHEN = "ab12" * 4, __import__("email.utils").utils.formatdate(time.time() - 3600)
X = {"id": ID, "k": "sec", "h": "3 بنوك مصرية تقيّد تطبيقاتها في الخارج", "say": "البنوك قصرت التطبيقات على مصر", "more": "", "t": "بنوك مصرية تقيد تطبيقاتها في الخارج", "link": "https://own.example/a", "src": "إرم"}
P = "البنوك المصرية قررت توقف التطبيقات بره مصر عشان الهجمات اللي زادت على البنوك في العالم كله الأسبوع ده"
def get(u, *a):
    h = urllib.parse.urlsplit(u).hostname
    if h == "www.bing.com": return ("<rss>" + "".join(f"<item><title>{t}</title><link>http://www.bing.com/news/apiclick.aspx?url=http%3a%2f%2f{s}.example%2fx&amp;c=1</link><description>{t}</description><pubDate>{WHEN}</pubDate><News:Source>{s}</News:Source></item>" for s, t in (("one", "بنوك مصرية توقف تطبيقاتها"), ("two", "البنوك تقيد تطبيقاتها بره مصر"), ("far", "مباراة الأهلي والزمالك"))) + "</rss>").encode()
    if h == "two.example": return ('<html><script type="application/ld+json">{"articleBody": "' + (P + " ") * 5 + '"}</script></html>').encode()
    return ("<html><script>var a='<p>" + "x" * 90 + "</p>'</script><nav><p>" + "قايمة " * 20 + "</p></nav>" + f"<p>{P}</p><p>{P} تاني</p><p>{P} تالت</p></html>").encode()
T = "البنوك التلاتة قررت توقف التطبيقات بره مصر. السبب إن الهجمات زادت في العالم كله. "


class More(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory(); M._jobs.clear(); M._n.update(day="", n=0); self.log = []; self.n = 0
        self.p = [mock.patch.object(N, "DIR", self.d.name), mock.patch.object(N, "_voice", lambda: ("k", "Aoede")), mock.patch.object(N, "_diag", self.log.append), mock.patch.dict(N._st, {"day": {"day": time.strftime("%F"), "items": [X], "done": 1}, "n": 7})]
        [p.start() for p in self.p]
    def tearDown(self): [p.stop() for p in self.p]; self.d.cleanup(); M._jobs.clear()
    def rec(self, t, connect=None, n=None, cap=0): self.n += 1; n["n"] += 1; return b"OggS"

    def test_the_other_papers(self):
        l = M.look(X, get); self.assertEqual([p["src"] for p in l], ["إرم", "one", "two"]); self.assertTrue(all(P in p["text"] for p in l)); self.assertNotIn("قايمة", l[0]["text"]); self.assertNotIn("xxx", l[0]["text"])

    def test_whole_once_and_kept(self):
        asked = []
        def writer(s, u, timeout=0, on=None): asked.append(u); return {"items": [{"h": "الخلاصة", "t": T, "src": [1, 2, 9]}, {"h": "التحليل", "t": T * 4, "src": [3]}, {"h": "x", "t": "Only English words here for him to read now", "src": []}]}
        with mock.patch.object(N, "_claude", writer), mock.patch.object(N, "record", self.rec), mock.patch.object(M, "_go") as th:
            self.assertIsNone(M.view("0" * 16)); self.assertEqual(M.view(ID)["st"], "gather"); self.assertEqual(M.view(ID)["st"], "gather"); self.assertEqual(th.call_count, 1)
            M.work(ID, X, get, nap=lambda s: None); v = M.view(ID); self.assertEqual((v["st"], v["n"], [p["src"] for p in v["parts"]], [p["ok"] for p in v["parts"]]), ("done", 3, [["إرم", "one"], ["two"]], [True, True])); self.assertIn("PAGE 3. two", asked[0])
            n = self.n; self.assertGreaterEqual(n, 2); self.assertEqual(N._st["n"], 7); self.assertTrue(all(N.blob(s + ".ogg") for p in v["parts"] for s in p["s"]))
            N._sweep(N._load()); self.assertTrue(M.view(ID)["parts"][1]["ok"])   # the night's sweep keeps today's
            M._jobs.clear(); v = M.view(ID); self.assertEqual((len(v["parts"]), th.call_count), (2, 2)); M.work(ID, X, get); self.assertEqual((self.n, len(asked)), (n, 1))   # a restart: not written or recorded again
            N._sweep({"items": [dict(X, id="cd" * 8)]}); self.assertEqual([f for f in os.listdir(self.d.name) if f != "room"], [])   # another day: gone
        self.assertNotIn("بنوك", " ".join(self.log))

    def test_the_first_part_is_said_while_the_rest_is_written(self):
        a, b, c = {"h": "الخلاصة", "t": T, "src": [1]}, {"h": "القصة", "t": T * 3, "src": [2]}, {"h": "التحليل", "t": T * 4, "src": [3]}; whole = '```json\n{"items": [' + ", ".join(json.dumps(x, ensure_ascii=False) for x in (a, b, c)) + "]}"; seen = []
        self.assertEqual([len(M.sofar(whole[:k])) for k in (0, 5, whole.index("القصة"), whole.index("التحليل"), len(whole))], [0, 0, 1, 2, 3])
        def writer(s, u, timeout=0, on=None):
            on(whole[:whole.index("القصة")]); end = time.time() + 5
            while time.time() < end and not (M.view(ID, part=True)["parts"] or [{}])[0].get("ok"): time.sleep(.01)
            seen.append((M.view(ID, part=True), M.view(ID)));
            if self.cut: raise RuntimeError("cut in the middle")
            return {"items": [a, b, c]}
        for self.cut in (False, True):
            M._jobs.clear(); [os.remove(os.path.join(self.d.name, f)) for f in os.listdir(self.d.name) if f != "room"]; seen.clear()
            with mock.patch.object(N, "_claude", writer), mock.patch.object(N, "record", self.rec), mock.patch.object(M, "_go"), mock.patch.dict(N._h, {"gem": lambda *k: {"items": [b, dict(b, h="تاني"), c]}}):
                M.view(ID); M.work(ID, X, get, nap=lambda s: None); v = M.view(ID)
            tv, page = seen[0]; self.assertEqual((tv["st"], [p["ok"] for p in tv["parts"]], page["st"], page["parts"]), ("write", [True], "write", []))   # (a screen gets the text whole, the TV its first part)
            self.assertEqual((v["st"], [p["h"] for p in v["parts"]], all(p["ok"] for p in v["parts"])), ("done", ["الخلاصة", "تاني" if self.cut else "القصة", "التحليل"], True))

    def test_told_while_it_is_written(self):
        got = []; code = "import sys,json\nu=sys.stdin.read()\nfor t in ['{\"items\": [', '{\"h\": 1}', ', {\"h\": 2}', ']}']: print(json.dumps({'type': 'stream_event', 'event': {'type': 'content_block_delta', 'delta': {'text': t}}}))\nprint('noise')\nprint(json.dumps({'type': 'result', 'result': str(len(u))}))"
        self.assertEqual(N._told([sys.executable, "-c", code], "س" * 200000, self.d.name, dict(os.environ), 20, got.append)["result"], "200000"); self.assertEqual([len(M.sofar(g)) for g in got], [1, 2, 2])
        t = time.time(); self.assertEqual(N._told([sys.executable, "-c", "import time; time.sleep(30)"], "x", self.d.name, dict(os.environ), 1, got.append), {}); self.assertLess(time.time() - t, 8)

    def test_a_page_that_closes_nothing(self):
        for b in ("<nav>x", "<p>y", "<!-- ", "<script ", "<", "</p>", "<p"): t = time.time(); M.page((b * 300000).encode()); self.assertLess(time.time() - t, 5, b)

    def test_no_line_to_her_voice(self):
        def later(*a, **k): raise farida_say.Later("x")
        with mock.patch.object(N, "_claude", lambda *a, **k: {"items": [{"h": "أ", "t": T, "src": []}, {"h": "ب", "t": T * 4 + "فريده", "src": []}]}), mock.patch.object(N, "record", later), mock.patch.object(M, "_go"):
            M.view(ID); M.work(ID, X, get, nap=lambda s: None); v = M.view(ID); self.assertEqual((v["st"], v["parts"][0]["ok"], M._n["n"] <= 0), ("done", False, True)); self.assertNotIn("فريده", v["parts"][1]["t"])

    def test_nobody_writes(self):
        def no(*a, **k): raise RuntimeError("x")
        with mock.patch.object(N, "_claude", no), mock.patch.dict(N._h, {"gem": None}), mock.patch.object(M, "_go"): M.view(ID); M.work(ID, X, get); self.assertEqual(M.view(ID)["st"], "fail")

    def test_in_the_bulletin(self):
        with mock.patch.object(N, "_has", lambda n: True): self.assertEqual({x["k"]: x.get("id") for x in N.view()["items"]}["sec"], ID); self.assertNotIn("id", next(x for x in N.view()["items"] if x["k"] == "bye"))


if __name__ == "__main__": unittest.main()
