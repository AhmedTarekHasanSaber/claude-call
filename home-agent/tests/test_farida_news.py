"""his morning bulletin (farida_news.py): made-up feeds, a made-up writer, no Google, no internet"""
import json, os, sys, tempfile, time, unittest
from unittest import mock
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import farida_news as N, farida_say

NOW = time.mktime((2026, 12, 28, 5, 0, 0, 0, 0, -1))
def feed(n, now=NOW, extra=""):
    d = time.strftime("%a, %d %b %Y %H:%M:%S +0000", time.gmtime(now - 3600))
    return ("<rss>" + "".join(f'<item><title><![CDATA[خبر {chr(0x628 + n % 20) * 3} {chr(0x628 + i) * 3} مهم للناس النهارده]]></title><description>كلام &lt;b&gt;كتير&lt;/b&gt;</description><link>https://x.test/{n}/{i}</link><pubDate>{d}</pubDate><media:thumbnail url="https://x.test/p{i}.jpg"/></item>' for i in range(4)) + extra + "</rss>").encode()
SAY = "الحكومة أعلنت النهارده عن مشروع جديد هيوصل المية لقرى كتير في الصعيد قبل الصيف"


class News(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.TemporaryDirectory(); self.p = [mock.patch.object(N, "DIR", self.d.name), mock.patch.object(N, "_voice", lambda: ("k", "Aoede")), mock.patch.object(N, "picture", lambda x, get=None: b"\xff\xd8pic"), mock.patch.object(N, "_diag", self.log)]
        self.said = []; [p.start() for p in self.p]; N._st.update(day=None, busy="", why="", n=0, nday="", force=False, feeds="", tries={}, pics={}, wait=0.0, later=0)
        self.hooks = dict(N._h); N._h.update(gem=None, wx=None, house=None, name=None, busy=None)
    def tearDown(self): [p.stop() for p in self.p]; N._h.update(self.hooks); self.d.cleanup()
    def log(self, t): self.said.append(t)

    def test_feed(self):
        old = "<item><title>قديم</title><link>https://x.test/o</link><pubDate>Mon, 01 Jan 2024 00:00:00 GMT</pubDate></item>"
        l = N.parse(feed(1, extra=old), "eg", "س", NOW); self.assertEqual(len(l), 4); self.assertEqual(l[0]["d"], "كلام كتير"); self.assertEqual(l[0]["pic"], "https://x.test/p0.jpg")
        self.assertGreater(N._when("12/28/2026 6:15:15 AM"), 0); self.assertGreater(N._when("2026-12-28T06:15:15Z"), 0); self.assertEqual(N._when("x"), 0)

    def test_only_public_addresses(self):
        for u in ("http://example.com/a", "https://127.0.0.1/a", "https://10.0.0.1/", "https://localhost/", "file:///etc/passwd", "https://example.com:8080/"): self.assertFalse(N._public(u), u)

    def test_shape(self):
        st = [{"c": "eg", "src": "س", "t": f"t{i}", "d": "", "at": 1, "link": f"https://x.test/{i}", "pic": "https://x.test/p"} for i in range(9)]
        ok = {"id": 1, "c": "eg", "h": "عنوان", "say": SAY, "more": "", "pic": True}
        l = N.shape({"items": [dict(ok, id=2, c="sec"), ok, ok, dict(ok, id=77), dict(ok, id=3, say=SAY + " فريدة"), dict(ok, id=4, say="This is English text and it is long enough"), dict(ok, id=5, say=SAY + " https://x.y"), "x", dict(ok, id=6, c="zzz", pic=False)]}, st)
        self.assertEqual([x["k"] for x in l], ["eg", "eg", "sec"]); self.assertEqual(l[1]["img"], "")

    def test_words(self):
        self.assertEqual([N.words(x) for x in (0, 9, 19, 21, 30, -3)], ["صفر", "تسعة", "تسعتاشر", "واحد وعشرين", "تلاتين", "تحت الصفر تلاتة"])
        wx = {"days": [{"d": "2026-12-28", "hi": 18, "lo": 9, "pop": 70, "kind": "rain"}]}; t = N.hello(NOW, "كابتن", wx)
        for w in ("يا كابتن", "الاتنين", "تمنتاشر", "تسعة", "شمسية"): self.assertIn(w, t)
        self.assertNotRegex(t, r"\d|فريدة"); self.assertNotIn("الجو", N.hello(NOW, "", {"days": [{"d": "2026-12-20", "hi": 1, "lo": 1}]}))

    def test_house(self):
        self.assertEqual(N.house(None, NOW), ""); self.assertIn("هادية", N.house({"cams": [], "ev": []}, NOW)); self.assertEqual(N.house({"cams": None, "ev": []}, NOW), "")
        t = N.house({"cams": [{"t": NOW, "who": ["سلمى"]}, {"t": NOW, "who": [], "strangers": True, "at": "الباب"}], "ev": [{"t": NOW, "k": "power"}, {"t": NOW, "k": "netdown"}, {"t": NOW, "k": "problem"}, {"t": NOW, "k": "solved"}]}, NOW)
        for w in ("حركتين", "سلمى", "حد مش معروف مرة واحدة", "عند الباب", "النور قطع", "النت فصل", "واتحلت"): self.assertIn(w, t)
        self.assertNotRegex(t, r"\d|[A-Za-z]"); self.assertNotIn("، ،", t)

    def rates(self, now, end=54.0, step=-.02, other=54.05, gone=()):
        def g(u, *a):
            if "er-api" in u:
                if other is None: raise OSError
                return json.dumps({"time_last_update_unix": now - 4000, "rates": {"EGP": other}}).encode()
            d = u.split("//")[1].split(".")[0]; n = 0 if d == "latest" else round((now - time.mktime(time.strptime(d, "%Y-%m-%d"))) / 86400 - .3)
            if n in gone or "currency-api" not in u: raise OSError
            return json.dumps({"date": time.strftime("%Y-%m-%d", time.gmtime(now - n * 86400)), "usd": {"egp": end - step * n}}).encode()
        return g

    def test_the_dollar(self):
        g = self.rates; u = N.usd(NOW, g(NOW)); self.assertEqual((u["p"], u["dir"], u["d30"]), (54.0, "down", -.6)); self.assertEqual(u["l"][0], [-30, 54.6]); self.assertEqual(u["l"][-1], [0, 54.0])
        h, t, m = N.usd_say(u); self.assertEqual(h, "54.00 جنيه، نازل"); self.assertIn("أربعة وخمسين جنيه", t); self.assertIn("والاتجاه نازل: أرخص من الأسبوع اللي فات بأربعتاشر قرش، وأرخص من الشهر اللي فات بستين قرش", t)
        self.assertNotRegex(t + m, r"\d|[A-Za-z]|فريدة"); self.assertEqual(N.usd(NOW, g(NOW, step=.03))["dir"], "up"); self.assertEqual(N.usd(NOW, g(NOW, step=0))["dir"], "flat")
        self.assertIsNone(N.usd(NOW, g(NOW, other=61))); self.assertIsNone(N.usd(NOW, g(NOW, other=None, gone=range(-1, 40))))   # (two that don't agree, nobody answers: not a word)
        x = N.usd(NOW, g(NOW, gone=range(1, 40))); self.assertEqual((x["p"], x["dir"]), (54.0, "")); self.assertNotIn("الاتجاه", N.usd_say(x)[1]); self.assertEqual(N.usd(NOW, g(NOW, gone=(0, -1)))["p"], 54.05)
        r = N.rows({"hello": "صباح", "house": "البيت", "usd": u, "items": [{"k": "eg", "h": "ع", "say": SAY, "id": "a"}]}); self.assertEqual([y["k"] for y in r], ["hello", "house", "usd", "eg", "bye"])

    def test_the_banks(self):   # Dec 29, a story of the banks and the cyber attacks: «النوع ده م الاخبار بيهمني»
        when = __import__("email.utils").utils.formatdate(NOW - 60); it = lambda l: f"<item><title>3 بنوك تقيّد تطبيقاتها</title><link>{l}</link><description>خوف من هجمات</description><pubDate>{when}</pubDate><News:Source>جريدة كذا</News:Source><News:Image>http://a.example/th?id=1&amp;pid=News</News:Image></item>".encode()
        s = N.parse(it("http://www.bing.com/news/apiclick.aspx?ref=x&amp;url=https%3a%2f%2fpaper.example%2fa%3fb%3d1&amp;c=9"), "sec", "البنوك", NOW)[0]; self.assertEqual((s["link"], s["src"], s["pic"]), ("https://paper.example/a?b=1", "جريدة كذا", "https://a.example/th?id=1&pid=News"))
        self.assertEqual(N.parse(it("http://www.bing.com/news/apiclick.aspx?ref=x"), "sec", "البنوك", NOW), []); self.assertGreaterEqual(sum(1 for f in N.FEEDS if "bing.com/news/search" in f[2]), 4); self.assertLess(list(N.CATS).index("sec"), list(N.CATS).index("ea"))

    def test_a_stolen_model(self):   # Dec 30, the theft of Gemini 4's code: «اخبار بتهمني»
        self.assertGreaterEqual(sum(1 for f in N.FEEDS if f[0] == "aisec" and ("stolen" in f[2] or "%D8%B3%D8%B1%D9%82%D8%A9" in f[2])), 2); self.assertIn("The theft of a big model comes first", N.SYSTEM)
        for x in ("A Hacker Stole Gemini 4 Code", "سرقة كود نموذج ذكاء اصطناعي"): self.assertTrue(N.AI_T.search(x))

    def test_what_was_told_is_not_told_again(self):
        self.assertEqual(set(N.INTRO), set(N.CATS)); self.assertGreaterEqual(sum(1 for f in N.FEEDS if f[0] == "ea"), 6); self.assertGreaterEqual(sum(1 for f in N.FEEDS if f[0] == "aisec"), 6)
        x = lambda t: (f"<item><title>{t}</title><link>https://a.example/{len(t)}</link><pubDate>{__import__('email.utils').utils.formatdate(NOW - 60)}</pubDate></item>").encode()   # of the security sites only what is about AI (Dec 29)
        got = N.feeds(NOW, get=lambda u: x("Hackers stole Gemini code") if "cyberscoop" in u else x("A bank was hacked yesterday") if "csoonline" in u else b""); self.assertEqual([(s["c"], s["t"]) for s in got], [("aisec", "Hackers stole Gemini code")]); self.assertTrue(all(c in N.SYSTEM for c in N.CATS))
        self.run_all(self.writer); a = {x["id"] for x in N._load()["items"]}; self.assertEqual({x[0] for x in N._load()["seen"]}, a); offered = []
        def ask(system, user): offered.append(user); return self.writer(system, user)
        seq = {"n": 0}
        def g(u, *x): seq["n"] += 1; return feed(seq["n"], NOW + 86400)
        with mock.patch.object(N, "_claude", ask), mock.patch.object(N, "record", lambda t, c=None: b"Ogg"): N.once(NOW + 86400, get=g)
        self.assertFalse(a & {x["id"] for x in N._load()["items"]}); self.assertGreater(len(N._load()["seen"]), len(a))

    def run_all(self, ask, voice=None):
        now = getattr(self, "now", NOW); seq = {"n": 0 if now == NOW else 7}
        def g(u, *a): seq["n"] += 1; return feed(seq["n"], now, "" if now == NOW else feed(90 + seq["n"], now).decode().replace("https://x.test/", "https://y.test/"))
        with mock.patch.object(N, "_claude", ask), mock.patch.object(N, "record", voice or (lambda t, c=None: b"Ogg" + t.encode())):
            for _ in range(200):
                if N._load().get("done") and N._load()["at"] >= int(now): break
                N.once(now, get=g)

    def writer(self, system, user):
        import re
        ids = [int(x) for x in re.findall(r"^(\d+)\. \[", user, re.M)] or [int(x) for x in re.findall(r"^STORY (\d+)", user, re.M)]
        return {"items": [{"id": i, "c": list(N.CATS)[i % 7], "h": f"عنوان {i}", "say": SAY, "more": "تفاصيل", "pic": i % 2 == 0} for i in ids[:12]]}

    def test_the_night(self):
        N._h.update(name=lambda: "كابتن", house=lambda s: {"cams": [], "ev": []}); self.run_all(self.writer)
        with mock.patch.object(N.time, "strftime", lambda f, *a: "2026-12-28"): v = N.view()
        self.assertTrue(v["ready"]); k = [x["k"] for x in v["items"]]; self.assertEqual(k[:2], ["hello", "house"]); self.assertEqual(k[-1], "bye"); self.assertEqual(v["items"][1]["priv"], 1); self.assertTrue(any(x["pic"] for x in v["items"]))
        for x in v["items"]:
            for s in x["s"]: self.assertEqual(N.blob(s + ".ogg")[1], "audio/ogg")
        self.assertIsNone(N.blob("../day.json")); self.assertIsNone(N.blob("day.json")); self.assertEqual(oct(os.stat(N._path("day.json")).st_mode & 0o777), "0o600")
        for l in self.said: self.assertNotRegex(l, "كابتن|عنوان")
        self.assertNotIn("كابتن", N.cmd() + N.cmd("heads"))
        N._st["day"] = None; self.assertTrue(N._load()["done"])   # (a restart: all is there)
        with mock.patch.object(N.time, "strftime", lambda f, *a: "2026-12-28"): N.view("2026-12-28")
        self.assertTrue(N._load()["told"]); self.assertIsNone(N._fresh(N._load(), NOW + 9999))

    def day(self, d="2026-12-28"): return mock.patch.object(N.time, "strftime", lambda f, *a: d)

    def test_the_cameras_night_as_prints(self):   # Dec 31: one clear picture of each event, looked for once, for him at home only
        T = N._since(NOW); ev = [{"k": f"e{i}", "t": T + i * 600, "end": T + i * 600 + 60} for i in range(4)]; asked = []; ans = {"e0": (b"\xff\xd8\xffone", T + 5), "e1": None, "e2": (b"\xff\xd8\xfftwo", T + 1205), "e3": False}
        def shot(e): asked.append(e["k"]); return ans[e["k"]]
        N._h.update(shots=lambda s: list(ev), shot=shot, house=lambda s: {"cams": [{"t": T + 9}], "ev": []}); self.run_all(self.writer); self.assertTrue(N._load()["done"]); self.assertLessEqual(len(asked), 1)   # (its sounds first)
        for i in range(5): N.once(NOW + 10 + i)
        with self.day(): h = next(x for x in N.view()["items"] if x["k"] == "house"); self.assertNotIn("prints", next(x for x in N.view(cams=False)["items"] if x["k"] == "house")); self.assertNotIn("house", [x["k"] for x in N.view(house=False)["items"]]); fam = next(x for x in N.view(cams=False, his=False, home=True)["items"] if x["k"] == "house"); self.assertNotIn("priv", fam); self.assertNotIn("prints", fam); self.assertEqual(h.get("priv"), 1)   # (Jan 2: a person of the house at home hears the house's part, not held back as «his alone», without the prints)
        self.assertEqual([p["t"] for p in h["prints"]], [int(T + 5), int(T + 1205)]); self.assertEqual(N.blob(h["prints"][0]["id"] + ".jpg"), (b"\xff\xd8\xffone", "image/jpeg")); self.assertTrue(N.is_print(h["prints"][0]["id"] + ".jpg")); self.assertFalse(N.is_print("0" * 16 + ".jpg")); self.assertEqual((asked.count("e0"), asked.count("e1")), (1, 1))
        ans["e3"] = (b"\xff\xd8\xffthree", T + 1805); ev[0] = {"k": "mix", "t": T, "end": T + 60}; ans["mix"] = (b"\xff\xd8\xffmix", T + 5)   # (the eyes are back; a clip became a part of a split screen)
        N._st["shotw"] = 0
        for i in range(6): N.once(NOW + 700 + i * 600)
        with self.day(): p = next(x for x in N.view()["items"] if x["k"] == "house")["prints"]
        self.assertEqual(len(p), 3); self.assertEqual(sorted(N._load()["shots"]), ["e1", "e2", "e3", "mix"]); self.assertIsNone(N.blob(h["prints"][0]["id"] + ".jpg"))
        with self.day(): N.view("2026-12-28")
        n = len(asked); ev.append({"k": "new", "t": T + 9000, "end": T + 9060}); N._st["shotw"] = 0; N.once(NOW + 9000); self.assertEqual(len(asked), n)   # (he has heard it: no more looking)
        for l in self.said: self.assertNotIn("e2", l)
        N._st.update(shoot=True, busy="recording"); n = N._load()["at"]; self.assertEqual(N.once(NOW + 86400 - 4.5 * 3600, get=lambda *a: self.fail("asked")), 900); self.assertEqual(N._load()["at"], n); self.assertFalse(N._st.get("shoot"))   # half past midnight: never tomorrow's bulletin yet

    def test_the_evening(self):   # Dec 31, he said «لو قولتلك ايه الاخبار تبقي النشره المسائيه مش الصباحيه»
        import farida_newsmore; sys_ = []
        N._h.update(name=lambda: "كابتن", house=lambda s: {"cams": [], "ev": []}); self.run_all(self.writer); m = N._load(); ids = {x["id"] for x in m["items"]}
        with self.day(): N.view("2026-12-28"); self.assertNotIn("ed", N.view())
        E = NOW + 13 * 3600   # 18:00
        def w(s, u): sys_.append((s, u)); return self.writer(s, u)
        with mock.patch.object(N, "START", 99): self.assertGreater(N.once(NOW + 11 * 3600), 60)
        self.assertNotIn("ed", N._load())   # (16:00: the morning's stays)
        self.now = E; self.run_all(w)
        d = N._load(); self.assertEqual(d["ed"], "eve"); self.assertFalse(d.get("told")); self.assertFalse(ids & {x["id"] for x in d["items"]})   # nothing of the morning again
        with self.day(): v = N.view()
        self.assertTrue(v["ready"]); k = [x["k"] for x in v["items"]]; self.assertEqual((k[0], k[-1], v["ed"]), ("eve", "bye", "eve")); self.assertNotIn("house", k); self.assertNotIn("usd", k); self.assertIn("مساء", v["items"][0]["say"])
        self.assertIn("evening bulletin", sys_[0][0]); self.assertIn("TOLD THIS MORNING", sys_[0][1]); self.assertIn("الحكاية", sys_[0][0]); self.assertNotIn("22 to 24", sys_[0][0]); self.assertIn("HOW TO WRITE", sys_[0][0])
        with self.day(): N.view("2026-12-28"); self.assertFalse(N._load().get("told")); N.view("2026-12-28-eve"); self.assertTrue(N._load()["told"])

    def test_the_two_shows_and_the_leads(self):
        import farida_newsmore, urllib.parse
        def item(t, link="https://paper.example/a", at=NOW - 3600): return f"<item><title>{t}</title><link>{link}</link><pubDate>{time.strftime('%a, %d %b %Y %H:%M:%S +0000', time.gmtime(at))}</pubDate></item>"
        def get(u, most=0):
            if u == N.LEADS: return ("<rss>" + item("زيادة أسعار البنزين والسولار بداية من بكرة - المصري اليوم") + item("كلام مالوش أصل في حتة - جرنال") + "</rss>").encode()
            if "news.google.com" in u: return ("<rss>" + item("أديب عن أسعار البنزين: مين هيدفع الفرق؟ - اليوم السابع") + "</rss>").encode()
            if "youtube" in u: raise OSError("503")
            if "bing" in u and "البنزين" in urllib.parse.unquote(u): return ("<rss>" + item("الحكومة تعلن زيادة أسعار البنزين والسولار") + "</rss>").encode()
            return b"<rss></rss>"
        l = N.leads(NOW, get); self.assertEqual([(x["t"], x["lead"], x["c"]) for x in l], [("الحكومة تعلن زيادة أسعار البنزين والسولار", True, "eg")]); self.assertTrue(l[0]["link"].startswith("https://paper.example"))
        s = N.shows(NOW, get); self.assertEqual([x["t"] for x in s], ["أديب عن أسعار البنزين: مين هيدفع الفرق؟"]); self.assertEqual(len(N.shows(NOW, get)), 1); self.assertEqual(N._st["shows"][2], None)
        seen = []; N._claude, old = (lambda a, b: seen.append(b) or {"items": []}), N._claude
        try: N._h["gem"] = None; N.write(l, (), True, s)
        finally: N._claude = old
        self.assertIn("1. [eg LEAD]", seen[0]); self.assertIn("الحكاية: أديب عن أسعار البنزين", seen[0])

    def test_fallbacks(self):
        def no(*a): raise RuntimeError("x")
        self.run_all(no); self.assertEqual(N._load()["by"], "headlines"); self.assertGreaterEqual(len(N._load()["items"]), 5)

    def test_a_voice_that_does_not_come(self):
        self.run_all(self.writer, voice=lambda t, c=None: b"")
        with mock.patch.object(N.time, "strftime", lambda f, *a: "2026-12-28"): self.assertFalse(N.view()["ready"])

    def test_a_long_one_is_heard_in_pieces(self):
        import array, math
        R = farida_say.RATE; tone = lambda s, a: array.array("h", [int(a * math.sin(i / 9)) for i in range(int(s * R))]).tobytes(); t = "كلمة طويلة شوية " * 12
        pcm = (tone(4.6, 9000) + tone(.4, 0)) * 4; l = N.pieces(pcm); self.assertEqual(b"".join(l), pcm); self.assertTrue(all(len(p) <= 7.01 * R * 2 and len(p) % 2 == 0 for p in l)); self.assertGreaterEqual(len(l), 3)
        n = [0]
        def ear(p): n[0] += 1; return t if n[0] == 1 else ""
        with mock.patch.dict(farida_say._st, heard=ear): self.assertGreater(N.judge(t, pcm)[0], .95)
        with mock.patch.dict(farida_say._st, heard=lambda p: "حاجة تانية خالص"): self.assertLess(N.judge(t, pcm)[0], .5)

    def test_not_at_other_hours(self):
        with mock.patch.object(N, "feeds", side_effect=AssertionError): self.assertGreater(N.once(NOW + 12 * 3600), 60); self.assertGreater(N.once(NOW - 3600), 60)

    def test_new_words_keep_the_old_until_recorded(self):
        self.run_all(self.writer); a = N._load()["hello"]; N._h["name"] = lambda: "كابتن"
        with mock.patch.object(N, "record", side_effect=farida_say.Later("x")): N.once(NOW + 4000)
        self.assertEqual(N._load()["hello"], a)
        with mock.patch.object(N, "record", lambda t, c=None: b"Ogg"): N.once(NOW + 8000)
        self.assertIn("كابتن", N._load()["hello"])


class HisTaste(unittest.TestCase):
    """his thumbs and «share» on a story (Dec 30)"""
    def setUp(self):
        import tempfile
        self.d = tempfile.TemporaryDirectory(); self.log = []; self.sent = []; self.vc = 0; X = lambda i, k, t, link: {"id": i * 16, "k": k, "h": "عنوان " + t, "say": "كلام", "t": t, "link": link, "src": "موقع"}
        day = {"day": time.strftime("%F"), "items": [X("a", "sec", "Bank apps closed abroad", "http://paper.example/a"), X("b", "tech", "A new phone", "https://paper.example/b"), X("c", "ai", "No link", "")]}
        self.p = [mock.patch.object(N, "DIR", self.d.name), mock.patch.object(N, "_diag", self.log.append), mock.patch.dict(N._st, {"day": day, "votes": None, "vc": None}), mock.patch.dict(N._h, {"phone": lambda: self.vc, "send": lambda m: self.sent.append(m) or True})]
        [p.start() for p in self.p]
    def tearDown(self): [p.stop() for p in self.p]; self.d.cleanup()

    def test_thumbs(self):
        a, b = "a" * 16, "b" * 16; self.assertEqual(N.taste(), "")
        self.assertEqual(N.vote({"id": a, "v": 1})[0], 200); self.assertEqual(N.vote({"id": b, "v": 1})[0], 200); self.assertEqual(N.vote({"id": b, "v": -1})[0], 200)
        for bad in ({"id": a, "v": 2}, {"id": a, "v": True}, {"id": a}, {"v": 1}, [], None): self.assertEqual(N.vote(bad)[0], 400)
        self.assertEqual(N.vote({"id": "d" * 16, "v": 1})[0], 404)
        t = N.taste(); up, down = t.split("HE DISLIKED:"); self.assertIn("[sec] Bank apps closed abroad", up); self.assertNotIn("new phone", up); self.assertIn("[tech] A new phone", down); self.assertIn("sec 1 up 0 down, tech 0 up 1 down", t)
        N._st["votes"] = None; self.assertEqual(N.taste(), t)   # a restart
        N._sweep({"items": []}); N._st["votes"] = None; self.assertEqual(N.taste(), t)   # the day goes, his taste stays
        self.assertEqual(N.vote({"id": b, "v": 0})[0], 200); self.assertNotIn("new phone", N.taste()); self.assertNotIn("Bank", " ".join(self.log))
        asked = []
        with mock.patch.object(N, "_claude", lambda s, u, **k: asked.append((s, u)) or {"items": []}), mock.patch.dict(N._h, {"gem": None}): N.write([{"c": "eg", "src": "x", "at": 0, "t": "خبر", "d": "", "link": "l", "pic": ""}])
        self.assertIn("Bank apps closed abroad", asked[0][1]); self.assertIn("HIS TASTE", asked[0][0])

    def test_a_broken_file_is_kept_aside(self):
        with open(os.path.join(self.d.name, "taste.json"), "w") as f: f.write("{")
        self.assertEqual(N.taste(), ""); self.assertTrue(os.path.exists(os.path.join(self.d.name, "taste.bad")))

    def test_share(self):
        q = {"id": "a" * 16, "share": True}; c, b = N.vote(q); self.assertEqual((c, b["ok"], self.sent), (200, False, [])); self.assertIn("حدّث", b["why"])   # an old app would ring for it
        self.vc = N.PHONE; self.assertTrue(N.vote(q)[1]["ok"]); m = self.sent[0]; self.assertEqual((m["open"], m["topic"]), ("https://paper.example/a", "info"))
        self.vc = 0; N._st["vc"] = None; self.assertTrue(N.vote(q)[1]["ok"])   # the agent restarted, his app didn't speak yet
        self.assertFalse(N.vote({"id": "c" * 16, "share": True})[1]["ok"]); self.assertEqual(N.vote({"id": "z", "share": True})[0], 404); self.assertNotIn("paper.example", " ".join(self.log))


class Pictures(unittest.TestCase):
    # Dec 31, he said «في صور مش بتظهر للاخبار»: a story is never without one
    def test_never_without(self):
        import subprocess
        png = subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=1400x900:d=1", "-frames:v", "1", "-f", "image2pipe", "-c:v", "png", "-"], capture_output=True).stdout; asked = []
        def get(u, most=0, timeout=0):
            asked.append(u)
            if "w/api.php" in u: return json.dumps({"query": {"pages": {"1": {} if "Nowhere" in u else {"thumbnail": {"source": "https://upload.test/a.jpg"}}}}}).encode()
            if "upload.test" in u: return png
            raise OSError
        x = {"id": "0" * 16, "k": "world", "link": "https://x.test/1", "img": "", "pic": True, "see": "White House"}
        self.assertEqual(N.picture(x, get)[:2], b"\xff\xd8"); self.assertTrue(any("White+House" in u for u in asked)); asked.clear()
        self.assertTrue(N.picture(dict(x, pic=False, see="Nowhere"), get)); self.assertFalse([u for u in asked if "x.test" in u], "its own isn't fit to look at"); self.assertTrue(any("titles=Earth" in u for u in asked))
        self.assertEqual(N.picture(x, lambda *a, **k: 1 / 0), b"")
        self.assertEqual(set(N.LAST), set(N.CATS))

if __name__ == "__main__": unittest.main()
