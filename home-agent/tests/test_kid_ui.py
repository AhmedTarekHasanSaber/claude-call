"""The young ones' screens from the house (Dec 30): all files or none, by ETag, in RAM, nothing outside a listed path."""
import io, json, os, sys, unittest, urllib.error
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import kid_ui as K


class Fake:
    def __init__(self, files): self.files = files; self.calls = []
    def __call__(self, req, timeout=0):
        src = req.full_url.split("/main/", 1)[1]; self.calls.append((src, req.get_header("If-none-match")))
        if src not in self.files: raise urllib.error.HTTPError(req.full_url, 404, "no", {}, None)
        body, tag = self.files[src]
        if req.get_header("If-none-match") == tag: raise urllib.error.HTTPError(req.full_url, 304, "same", {}, None)
        r = io.BytesIO(body); r.headers = {"ETag": tag}; return r


class KidUi(unittest.TestCase):
    def setUp(self): K._mem.clear(); K._tags.clear()

    def files(self, page=b"<html>1</html>", listed=None, js=b"js"):
        import hashlib
        h = lambda b: hashlib.sha256(b).hexdigest()
        lst = {"index.html": {"src": "koky-phone/a/index.html", "sha256": h(listed or page)}, "pal/pal.js": {"src": "farida/pal/pal.js", "sha256": h(b"js")},
               "../x": {"src": "y", "sha256": "0"}, "z.js": {"src": "../etc", "sha256": "0"}, "a.png": {"src": "x.png", "sha256": "0"}}
        return {"koky-phone/ui.json": (json.dumps({"min": 165, "files": lst}).encode(), "m" + h(listed or page)[:4]),
                "koky-phone/a/index.html": (page, "p" + h(page)[:4]), "farida/pal/pal.js": (js, "j" + h(js)[:4])}

    def test_served_with_its_hashes(self):
        f = Fake(self.files()); self.assertTrue(K.refresh("koky", f))
        code, m, _ = K.get(["koky", "manifest.json"]); self.assertEqual(code, 200)
        self.assertEqual(sorted(m["files"]), ["index.html", "pal/pal.js"])   # a path with .. is never taken, nor a file that isn't text
        self.assertEqual(m["min"], 165)
        code, b, ct = K.get(["koky", "pal", "pal.js"]); self.assertEqual((code, b), (200, b"js")); self.assertTrue(ct.startswith("text/javascript"))
        self.assertEqual(K.get(["koky", "nope"])[0], 404); self.assertEqual(K.get(["other", "index.html"])[0], 404)

    def test_unchanged_is_a_304(self):
        f = Fake(self.files()); K.refresh("koky", f); f.calls.clear()
        self.assertFalse(K.refresh("koky", f))
        self.assertTrue(all(tag for _, tag in f.calls))   # every file asked by its ETag

    def test_a_change_is_taken(self):
        K.refresh("koky", Fake(self.files())); old = K.get(["koky", "manifest.json"])[1]["files"]["index.html"]
        self.assertTrue(K.refresh("koky", Fake(self.files(b"<html>2</html>"))))
        self.assertNotEqual(K.get(["koky", "manifest.json"])[1]["files"]["index.html"], old)

    def test_half_a_set_is_never_served(self):
        K.refresh("koky", Fake(self.files())); fs = self.files(b"<html>2</html>"); del fs["farida/pal/pal.js"]
        with self.assertRaises(urllib.error.HTTPError): K.refresh("koky", Fake(fs))
        self.assertEqual(K.get(["koky", "index.html"])[1], b"<html>1</html>")   # the whole old set stays

    def test_a_file_changed_on_main_is_not_taken_till_released(self):
        K.refresh("koky", Fake(self.files()))
        with self.assertRaises(ValueError): K.refresh("koky", Fake(self.files(js=b"js2")))   # another project changed pal.js: the list still names the old
        self.assertEqual(K.get(["koky", "pal", "pal.js"])[0], 503)   # no old set served either: a new APK keeps its own screen

    def test_nothing_before_the_first_take(self):
        self.assertEqual(K.get(["koky", "manifest.json"])[0], 503)

    def test_the_list_is_signed_for_her_phone_alone(self):
        import hashlib, hmac, farida_devices
        key = "ab" * 16; h = hashlib.sha256(key.encode()).hexdigest(); pid = hashlib.sha256(h.encode()).hexdigest()
        K.refresh("koky", Fake(self.files())); n = "0f" * 16
        old = dict(farida_devices._d); farida_devices._d.clear(); farida_devices._d["d000001"] = {"who": "k1", "h": h}   # (Jan 1: a linked device, whoever's)
        try:
            code, r, _ = K.get(["koky", "manifest.json"], {"n": n, "k": pid}); self.assertEqual(code, 200)
            self.assertTrue(hmac.compare_digest(r["s"], hmac.new(h.encode(), (n + "|" + r["m"]).encode(), hashlib.sha256).hexdigest()))
            self.assertIn("index.html", json.loads(r["m"])["files"])
            self.assertEqual(K.get(["koky", "manifest.json"], {"n": n, "k": "1" * 64})[0], 403)   # (no phone of the house)
            self.assertEqual(K.get(["koky", "manifest.json"], {"n": "x", "k": pid})[0], 403)
        finally: farida_devices._d.clear(); farida_devices._d.update(old)

    def test_the_real_lists_point_at_real_files(self):
        root = os.path.join(os.path.dirname(__file__), "..", "..")
        for app, mp in K.APPS.items():
            fp = os.path.join(root, mp)
            if not os.path.exists(fp): continue
            for path, it in json.load(open(fp))["files"].items():
                self.assertTrue(K.ok_path(path) and os.path.exists(os.path.join(root, it["src"])) and len(it["sha256"]) == 64, (app, path, it))


if __name__ == "__main__": unittest.main()
