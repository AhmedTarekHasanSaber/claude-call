"""The songs' sound, checked:  cd farida/tools/songs && python3.11 -m unittest -v test_songs        (about a minute)
A made-up singer (singer.py) sings up to 2.5 semitones off and .2 s early or late, swallows a syllable now and then, breathes: we know where each of her vowels really
began, so we can see where the machine put it. Then the same numbers for her own first takes (SONGS_RAW=<folder>), where they are."""
import contextlib, functools, io, json, os, shutil, subprocess, sys, tempfile, unittest, zlib
from unittest import mock
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, soundfile as sf
from scipy.signal import butter, fftconvolve, resample_poly, sosfilt
import asks, band, book, hear, make, say, singer, voice, when, words
from band import FS, db

RAW = os.environ.get("SONGS_RAW") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../../sing/raw")   # (beside the tree these songs were made in)
QUIET = os.environ.get("SONGS_QUIET")

def run(*argv):
    """the maker, as from the shell → what it made, what it said"""
    b = io.StringIO()
    with contextlib.redirect_stdout(b): d = make.main([str(a) for a in argv])
    if not QUIET: print("\n" + b.getvalue().rstrip(), file=sys.stderr)
    return {q["song"]: q for q in d}, b.getvalue()

def fake(q, ab="a", **k):
    """the made-up singer sings an ask → (sound, true beginnings, notes, breaths)"""
    ln, _ = make.lines_of(q["id"].split(".")[0], q); return singer.sing(ln, q["lang"], q["bpm"], seed=zlib.crc32((q["id"] + ab).encode()), **k)

class Sheet(unittest.TestCase):
    """when everything comes: no sound yet"""
    def test_book(self): self.assertEqual(book.problems(), [])

    def test_words_are_the_written_ones_in_their_line(self):
        for s in book.SONGS:
            p = when.song(s); self.assertEqual(len(p["lines"]), sum(len(v["lines"]) for v in s["verses"]) * (2 if s.get("twice") else 1))
            for n, l in enumerate(p["lines"]):
                v, i = book.source(s, n // len(s["verses"][0]["lines"]) % len(s["verses"]), n % len(s["verses"][0]["lines"])); text = s["verses"][v]["lines"][i][1]; t = [q for _, q in l["words"]]
                self.assertEqual([w for w, _ in l["words"]], text.split()); self.assertEqual(t[0], l["at"][0]); self.assertEqual(t, sorted(t)); self.assertTrue(set(t) <= set(l["at"]))
                self.assertLessEqual(l["at"][-1] + l["long"][-1], (p["lines"][n + 1]["at"][0] if n + 1 < len(p["lines"]) else p["end"]) + 1e-6)
            self.assertGreaterEqual(p["lines"][0]["at"][0], .05); self.assertAlmostEqual(p["at0"], when.LEAD + p["bar"] * p["beat"]); self.assertLess(p["dur"], 96)

    def test_claps_and_pictures_are_on_the_beat(self):
        for s in book.SONGS:
            p = when.song(s); t = book.TUNES[s["tune"]]; again = 2 if s.get("twice") else 1; x = sum(m == "x" for l in t["lines"] for m, _ in book.notes(l)); per = (len(p["lines"]) // len(s["verses"])) // again
            for at, what in p["cues"]: b = (at - p["at0"]) / p["beat"]; self.assertAlmostEqual(b, round(b), 6, f"{s['id']}: {what} at {at}")
            for v in s["verses"]:
                n = sum(c == v["cue"] for _, c in p["cues"]); same = sum(q["cue"] == v["cue"] for q in s["verses"]); self.assertEqual(n, (x if v["cue"] in when.ON_X else per) * same * again, f"{s['id']} {v['cue']}")
            whole = (p["end"] - p["at0"]) / p["beat"] / p["bar"]; self.assertAlmostEqual(whole, round(whole), 6)   # it ends on a bar
            e = make.entry({"song": s["id"], "p": p, "dur": p["dur"], "sung": [[(u, u + .1) for u in l["at"]] for l in p["lines"]]})
            for t, _ in e["cues"] + [(p["end"], "")]: k = round((t - p["at0"]) / p["beat"]); self.assertLess(abs(e["at0"] + k * e["beat"] - t), .002, s["id"])   # (as the page counts: a beat of four digits was 9 ms off at a song's end)

    def test_a_clap_is_heard_on_its_beat(self):
        """a clap is three snaps and the last one is the loud one: put on the beat by its beginning, it was heard 26 ms after it (and after the hands on her screen)"""
        k = 0
        for i in ("happy-ar", "happy-en"):
            p = when.song(make.SONG[i]); x = sosfilt(butter(4, 300, "high", fs=FS, output="sos"), band.play(p, 0)["cues"]); e = np.sqrt(np.convolve(x ** 2, np.ones(240) / 240, "same")); up = e[240:] - e[:-240]   # (how much louder the 5 ms after a moment are than the 5 ms before it)
            for t, what in p["cues"]:
                if what in ("clap", "stomp"): k += 1; a = int((t - .05) * FS); self.assertLess(abs((a + 120 + int(np.argmax(up[a:a + int(.1 * FS)]))) / FS - t), .015, f"{i}: {what} at {t:.2f}")
        self.assertEqual(k, 24)

    def test_asks(self):
        got = [(q["id"].rsplit(".", 1)[0], i) for q in asks.asks() for i in q["lines"]]; want = [(f"{s['id']}.{v + 1}", i + 1) for s in book.SONGS for v, x in enumerate(s["verses"]) for i, l in enumerate(x["lines"]) if not l[0].startswith("*")]
        self.assertEqual(sorted(got), sorted(want)); self.assertEqual(len(got), len(set(got)))
        for q in asks.asks(): self.assertTrue(q["sec"] <= asks.MOST or len(q["lines"]) == 1, q["id"]); self.assertEqual(set(q), {"id", "lines", "lang", "text", "tune", "bpm", "sec"}); self.assertNotIn("*", q["text"])
        self.assertEqual([q["id"] for q in asks.copies("birthday-ar", 4.)], ["birthday-ar.1.4"])

    def test_syllables_that_are_not_said_as_they_are_written(self):
        """«في السما» is fis-sa-ma, «طلّعها العصفور» tal-la3-hal-3as…, «في ديله» fi-de-lu, «لوحدك» (to a star) li-waH-dik"""
        for y, said in (("الس", ("s", "a", "")), ("هل", ("h", "a", "l")), ("دي", ("d", "e", "")), ("دك", ("d", "i", "k"))): self.assertEqual(say.said(y, "ar"), said, y)

class Meters(unittest.TestCase):
    """what measures must itself be right"""
    def test_loud_and_peak(self):
        x = db(-20) * np.sin(2 * np.pi * 997 * np.arange(4 * FS) / FS); self.assertAlmostEqual(band.loud(x), -23.0, delta=.1); self.assertAlmostEqual(band.loud(np.concatenate([x, np.zeros(4 * FS)])), -23.0, delta=.2)   # (BS.1770: a full 997 Hz tone is -3.01; silence doesn't count)
        y = np.sin(2 * np.pi * FS / 4 * np.arange(FS) / FS + np.pi / 4); self.assertAlmostEqual(band.peak(band.fade(y, .01, .01)), 0., delta=.1); self.assertAlmostEqual(20 * np.log10(np.abs(y).max()), -3., delta=.1)   # a peak between two samples
    def test_limit(self):
        x = db(-12) * np.random.default_rng(1).normal(0, 1, 2 * FS); y = band.limit(x, -3.); self.assertLess(band.peak(y), -2.9); self.assertEqual(make.clicks(y), 0)
    def test_a_loud_s_is_softened_and_a_soft_one_left(self):
        t = np.arange(int(.3 * FS)) / FS; a = .1 * sum(np.sin(2 * np.pi * 220 * h * t) / h for h in range(1, 12)); hp = lambda x: sosfilt(butter(4, 400, "high", fs=FS, output="sos"), x); lev = lambda x: 10 * np.log10(np.mean(hp(x) ** 2)); s = sosfilt(butter(4, 5000, "high", fs=FS, output="sos"), np.random.default_rng(3).normal(0, 1, int(.12 * FS)))
        L = {"src": np.zeros(720), "vow": np.repeat([0, -1, 1], [300, 120, 300]), "gain": np.ones(720)}; i, j = int(.32 * FS), int(.40 * FS)
        for was, least, most in ((0, -7.5, -5), (-15, -15.8, -14.2)):
            y = np.concatenate([a, s * db(lev(a) + was - lev(s)), a]); z = y * np.interp(np.arange(len(y)) / 48 - .5, np.arange(720), voice.even(y, L)); self.assertAlmostEqual(lev(z[4800:12000]), lev(a), delta=.5); now = lev(z[i:j]) - lev(a); self.assertTrue(least < now < most, f"{was} → {now:.1f} dB")
    def test_a_click_is_seen(self):
        t = np.arange(FS) / FS; x = .3 * np.sin(2 * np.pi * 300 * t) + .1 * np.sin(2 * np.pi * 900 * t); self.assertEqual(make.clicks(x), 0); self.assertGreater(make.clicks(np.concatenate([x[:20000], x[20060:]])), 0); y = x.copy(); y[30000:] = 0; self.assertGreater(make.clicks(y), 0)
    def test_a_p_is_not_a_click(self):
        """the burst of the «p» in her own «happy» was counted as two"""
        t = np.arange(FS) / FS; rng = np.random.default_rng(4); n = int(.012 * FS); x = .1 * np.sin(2 * np.pi * 250 * t) * (t > .53) * np.clip((t - .53) / .01, 0, 1); x[FS // 2:FS // 2 + n] += .05 * rng.normal(0, 1, n) * np.exp(-np.arange(n) / (.004 * FS)); self.assertEqual(make.clicks(x + rng.normal(0, 1e-5, FS)), 0)

    def test_a_stutter_of_whispers_is_not_hers(self):
        """it wrote «سنة حلوة يا جميل» six times for one, and 37% of the birthday song was understood instead of 70%"""
        t = "سنة حلوة يا جميل"; self.assertGreater(words.same(t, " ".join([t] * 6)), .99); self.assertLess(words.same(t, "يلا نغسل السنان بدري"), .45); self.assertLess(words.same(t, "سنة"), .3); self.assertEqual(words.same(t, ""), 0)

class Songs(unittest.TestCase):
    def alive(self, d):
        """her pitch moves a little inside the notes: none is a robot's (0), many are drunk (50)"""
        m = [q[4] for q in d["seen"] if q[4] is not None]; self.assertGreater(len(m), 3); self.assertTrue(5 < np.median(m) < 25, f"{d['song']}: {np.median(m):.0f} cents"); self.assertLess(np.percentile(m, 90), 40, d["song"])

class Machine(Songs):
    """whole songs from the made-up singer: copies (birthday), three beats in a beat and twice (row), a chant (fox); the star's second take is missing"""
    @classmethod
    def setUpClass(c):
        c.dir = tempfile.mkdtemp(prefix="songs-"); c.takes, c.out = os.path.join(c.dir, "takes"), os.path.join(c.dir, "songs"); os.makedirs(c.takes); c.truth = {}
        for q in asks.asks(["birthday-ar", "row-en", "fox-ar"]) + asks.asks(["star-en"])[:1]:
            for ab in "a" if q["id"] == "star-en.1.1" else "ab": x, at, note, air = fake(q, ab, gone=.12); c.truth[f"{q['id']}.{ab}"] = (at, note, air); sf.write(os.path.join(c.takes, f"{q['id']}.{ab}.wav"), x, singer.SR, subtype="PCM_16")
        c.got, c.said = run("--takes", c.takes, "--out", c.out, "--no-words", "--only", "birthday-ar", "row-en", "fox-ar", "star-en")
    @classmethod
    def tearDownClass(c): shutil.rmtree(c.dir)

    def test_every_vowel_is_on_its_beat(self):
        self.assertEqual(set(self.got), {"birthday-ar", "row-en", "fox-ar"}); e, n = [], 0
        for d in self.got.values():
            for l, (name, first, t0, src) in zip(d["p"]["lines"], d["maps"]):
                at = self.truth[name][0][first:first + len(l["at"])]
                for u, want in zip(at, l["at"]):
                    if u is None: n += 1; continue   # (she swallowed it: the vowel before it is held over its note)
                    k = np.nonzero(np.abs(src - u) < .012)[0]; self.assertTrue(len(k), f"{name}: a vowel of hers was cut out"); e.append((t0 + (k[np.argmin(np.abs(src[k] - u))] + .5) * voice.MS - want) * 1000)
        e = np.abs(e); print(f"\nmade-up singer: {len(e)} vowels, {n} swallowed; off the beat: median {np.median(e):.1f} ms, 95% {np.percentile(e, 95):.0f}, worst {e.max():.0f}", file=sys.stderr)
        self.assertGreater(n, 0); self.assertLess(np.median(e), 10); self.assertGreaterEqual((e <= 40).mean(), .98)

    def test_every_note_is_on_the_sheet(self):
        for i, d in self.got.items():
            was = [abs(q) for q in d["moved"] if q == q]; c = np.abs([q[2] for q in d["seen"] if q[2] is not None]); self.assertGreater(max(was), 1.5, "she wasn't off at all"); self.assertGreater(len(c), .9 * len(d["seen"])); self.assertLess(np.median(c), 10, i); self.assertLess(np.percentile(c, 95), 25, i)
            n = [m + d["key"] for l in d["p"]["lines"] for m in l["notes"]]; self.assertTrue(make.LOW <= min(n) and max(n) <= make.HIGH, i); self.alive(d)

    def test_a_copy_is_the_same_take_on_its_own_notes(self):
        d = self.got["birthday-ar"]; self.assertEqual([q[:-2] for q in d["takes"]], ["birthday-ar.1.1", "birthday-ar.1.1", "birthday-ar.1.3", "birthday-ar.1.1"]); self.assertGreater(len(set(d["takes"][:2] + d["takes"][3:])), 1); L = d["p"]["lines"]; self.assertNotEqual(L[0]["notes"], L[3]["notes"])
        for l in ("1.2", "1.4"): c = [abs(q[2]) for q in d["seen"] if q[0] == l and q[2] is not None]; self.assertEqual(len(c), 6); self.assertLess(max(c), 30)

    def test_a_breath_is_whole_or_not_there(self):
        k = 0
        for d in self.got.values():
            for l, (name, first, t0, src) in zip(d["p"]["lines"], d["maps"]):
                at = [u for u in self.truth[name][0][first:first + len(l["at"])] if u]
                for a, b in self.truth[name][2]:
                    if at[0] < a < at[-1]: k += 1; had = ((src > a) & (src < b)).sum() * voice.MS / (b - a); self.assertTrue(had < .25 or had > .85, f"{name}: {had * 100:.0f}% of a breath")
        self.assertGreater(k, 0)

    def test_a_missing_line_is_said(self):
        self.assertIn("star-en: not made, nobody sang star-en.1.3", self.said); self.assertFalse(os.path.exists(os.path.join(self.out, "star-en.ogg"))); self.assertNotIn("star-en", make.read_book(os.path.join(self.out, "book.js")))

    def test_the_book_for_the_screen(self):
        with open(os.path.join(self.out, "book.js"), encoding="utf-8") as f: t = f.read()
        self.assertTrue(t.startswith("// made by farida/tools/songs/make.py: don't edit\nwindow.FaridaSongBook = [")); self.assertNotIn("NaN", t); b = make.read_book(os.path.join(self.out, "book.js")); self.assertEqual(list(b), [s["id"] for s in book.SONGS if s["id"] in self.got])
        js = subprocess.run(["node", "-e", "global.window={};require(process.argv[1]);console.log(JSON.stringify(window.FaridaSongBook))", os.path.join(self.out, "book.js")], capture_output=True, text=True) if shutil.which("node") else None
        if js: self.assertEqual(json.loads(js.stdout), list(b.values()))   # (a page reads it as it is)
        for i, e in b.items():
            s = make.SONG[i]; self.assertEqual((e["lang"], e["title"], e["ask"], e["file"]), (s["lang"], s["title"], s["ask"], f"songs/{i}.ogg")); p = when.song(s); self.assertAlmostEqual(e["dur"], p["dur"], delta=.02); self.assertAlmostEqual(e["beat"] * e["bpm"], 60, delta=.01)
            for l, q in zip(e["lines"], p["lines"]): self.assertEqual([w for w, _ in l["w"]], q["text"].split()); self.assertTrue(all(l["t"] <= t < l["e"] for _, t in l["w"])); self.assertLess(l["e"], q["stop"] + .5)
            for a, z in zip(e["lines"], e["lines"][1:]): self.assertLessEqual(a["e"], z["t"])
            for t, c in e["cues"]: k = (t - e["at0"]) / (60 / e["bpm"]); self.assertAlmostEqual(k, round(k), delta=.005); self.assertRegex(c, "^[a-z]+$")

    def test_the_file(self):
        for i, d in self.got.items():
            q = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", d["file"]], capture_output=True, check=True).stdout); a = q["streams"][0]; self.assertEqual((a["codec_name"], a["channels"], a["sample_rate"]), ("opus", 1, "48000"))
            self.assertTrue(44 < d["bytes"] * 8 / d["dur"] / 1000 < 64, f"{i}: {d['bytes'] * 8 / d['dur'] / 1000:.0f} kb/s"); self.assertAlmostEqual(d["lufs"], -16, delta=.5); self.assertLess(d["peak"], -1.5); self.assertEqual(d["clicks"], 0); self.assertTrue(9 <= d["under"] <= 12.5, d["under"])
            x = make.ogg_read(d["file"]); self.assertLess(np.abs(x[:200]).max(), .01); self.assertLess(np.abs(x[-200:]).max(), .003)

    def test_one_song_again(self):
        """the others stay as they are, the same takes give the same file, and the file begins where the table says (no shift from the ogg)"""
        book_js, f = os.path.join(self.out, "book.js"), self.got["fox-ar"]["file"]; before, was = make.read_book(book_js), make.mark(f); d, _ = run("--takes", self.takes, "--out", self.out, "--no-words", "--wav", self.dir, "--only", "fox-ar")
        self.assertEqual(list(d), ["fox-ar"]); self.assertEqual(make.read_book(book_js), before); self.assertEqual(make.mark(f), was)
        a, b = make.ogg_read(f), sf.read(os.path.join(self.dir, "fox-ar.wav"))[0]; self.assertLess(abs(len(a) - len(b)), 960); a, b = a[FS:3 * FS], b[FS:3 * FS]; c = fftconvolve(a, b[::-1]); self.assertLess(abs(int(c.argmax()) - (len(b) - 1)), 48)

    def test_a_copy_with_a_take_of_its_own(self):
        d = os.path.join(self.dir, "own"); os.makedirs(d); q = asks.copies("birthday-ar", 4.)[0]; sf.write(os.path.join(d, q["id"] + ".a.wav"), fake(q)[0], singer.SR)
        for i in ("birthday-ar.1.1.a", "birthday-ar.1.3.b"): shutil.copy(os.path.join(self.takes, i + ".wav"), d)
        o = run("--takes", d, "--out", d, "--cache", os.path.join(self.takes, "cache"), "--no-words", "--only", "birthday-ar")[0]["birthday-ar"]; self.assertEqual(o["takes"], ["birthday-ar.1.1.a", "birthday-ar.1.1.a", "birthday-ar.1.3.b", "birthday-ar.1.4.a"]); self.assertLess(np.nanmax(np.abs(o["moved"])), 6)

class Ear(unittest.TestCase):
    def test_words_before_the_line_and_the_line_twice(self):
        q = asks.asks(["birthday-ar"])[0]; ln, beat = make.lines_of("birthday-ar", q); x, at, _, _ = singer.sing(ln, "ar", q["bpm"], seed=5); o = fake(asks.asks(["wake-ar"])[0])[0][:int(1.1 * hear.SR)]; still = np.zeros(int(.4 * hear.SR))
        for name, y, off in (("before", np.concatenate([o, still, x]), [(len(o) + len(still)) / hear.SR]), ("twice", np.concatenate([x, still, x]), [0, (len(x) + len(still)) / hear.SR])):
            v = [q[0] if q else np.nan for q in hear.find(y, ln, "ar", beat)["v"]]; e = min(np.nanmax(np.abs(np.array(v) - np.array(at) - k)) for k in off); self.assertLess(e, .06, name)
    def test_a_long_silence_around_a_short_line(self):
        """her loud moments were counted over the whole take: with seconds of nothing on both sides they were lost in it, and the line was found in the silence"""
        ln = [("يا هَ-لا", [("G4", .5), ("E4", .5), ("C4", 1.)])]; x, at, _, _ = singer.sing(ln, "ar", 100, seed=2); still = np.zeros(6 * hear.SR); v = hear.find(np.concatenate([still, x, still]), ln, "ar", .6)["v"]
        for q, a in zip(v, at): self.assertLess(abs(q[0] - a - 6), .06)
    def test_a_voice_that_is_not_hers_an_octave_too_high_and_a_noise(self):
        """the first finder knew only her: from these it left half of the line out, or put it in a corner of the take"""
        q = asks.asks(["happy-en"])[0]; ln, beat = make.lines_of("happy-en", q); thin = {p: (*[1.25 * f for f in s[:4]], s[4], s[5] - 8) for p, s in singer.SING.items()}
        for name, sounds, k, noise in (("a thin high voice", thin, dict(key=3), 0), ("an octave too high", {}, dict(key=12), 0), ("a noise", {}, {}, .03)):
            with mock.patch.dict(singer.SING, sounds): x, at, _, _ = fake(q, **k)
            r = hear.find(x + noise * np.random.default_rng(3).normal(0, 1, len(x)), ln, "en", beat); e = np.abs(np.array([v[0] if v else np.nan for v in r["v"]]) - np.array(at)); self.assertLess(np.nanmax(e), .06, name); self.assertFalse(np.isnan(e).any(), name); self.assertLess(r["odd"].mean(), .3, name)
    def test_a_take_that_was_cut_in_a_sound(self):
        """the recording stops in the middle of her last vowel: held, that cut came five times"""
        d = tempfile.mkdtemp(prefix="songs-"); self.addCleanup(shutil.rmtree, d, True); q = asks.asks(["row-en"])[1]; ln, beat = make.lines_of("row-en", q); x, at, _, _ = fake(q); x = x[:int((at[-1] + .12) * hear.SR)]; f = os.path.join(d, "x.wav"); sf.write(f, x, hear.SR); l = next(l for l in when.song(make.SONG["row-en"])["lines"] if l["from"] == (0, 3)); got = []
        for y in (x, make.load(f)): T = voice.Take(y, hear.find(y, ln, "en", beat), "en"); got.append(make.clicks(voice.sing(T, len(at) - len(l["at"]), l["notes"], l["at"], l["long"], l["stop"] + .25, l["ends"])[0]))
        self.assertGreater(got[0], 0); self.assertEqual(got[1], 0)
    def test_a_hiss_is_not_a_hum(self):
        """in the «sh» of a made-up child's «مِش شغل» the pitch finder saw a tone of 1000 Hz: laid as turns of her voice, 380 a second, it was a buzz with holes of nothing (-46 dB) in it, and four clicks"""
        q = asks.asks(["baba-ar"])[0]; ln, beat = make.lines_of("baba-ar", q); l = when.song(make.SONG["baba-ar"])["lines"][0]
        with mock.patch.dict(singer.SING, {p: (*[1.12 * f for f in s[:4]], *s[4:]) for p, s in singer.SING.items()}): x = fake(q, "bchild", key=2, gone=.05, off=1.5, late=.15, drift=.1)[0]
        T = voice.Take(x, hear.find(x, ln, "ar", beat), "ar"); y, M = voice.sing(T, 0, [m + 2 for m in l["notes"]], l["at"], l["long"], l["stop"] + .25, l["ends"]); y *= db(-20 - band.loud(y)); e = (y[:len(y) // 48 * 48].reshape(-1, 48) ** 2).mean(1); sh = [q for q in T.r["parts"] if q[0] == "S" and q[4] <= T.v[len(l["at"]) - 1][0]]; self.assertEqual(len(sh), 2)
        for q in sh: z = e[np.nonzero((M["src"] > q[3]) & (M["src"] < q[4]))[0]]; self.assertGreater(10 * np.log10(z.min() / z.mean()), -25)
        self.assertEqual(make.clicks(y), 0)
    @staticmethod
    @functools.lru_cache(None)
    def one(i):
        """a made-up take of ask i and the song's voice made of its last line → (take, where its vowels are, what was heard in it, the line, her voice, its time map)"""
        song, v, _ = i.split("."); q = next(q for q in asks.asks([song]) if q["id"] == i); ln, beat = make.lines_of(song, q); x, true, _, _ = fake(q); T = voice.Take(x, hear.find(x, ln, q["lang"], beat), q["lang"]); l = next(l for l in when.song(make.SONG[song])["lines"] if l["from"] == (int(v) - 1, q["lines"][-1] - 1))
        y, M = voice.sing(T, len(true) - len(l["at"]), l["notes"], l["at"], l["long"], l["stop"] + .25, l["ends"]); return x, true, T, l, resample_poly(y, 1, 2), M
    def test_the_last_t_is_let_go(self):
        """«feet» without what comes when the mouth opens again is «fee»: how strong that is against its vowel, in the take and in the song"""
        high = lambda x: sosfilt(butter(6, 6000, "high", fs=hear.SR, output="sos"), x); lev = lambda x: 10 * np.log10(np.mean(x ** 2) + 1e-10); cut = lambda x, a, b: x[int(a * hear.SR):int(b * hear.SR)]; top = lambda x: max(lev(x[i:i + 240]) for i in range(0, len(x) - 240, 120))
        for i in ("happy-en.2.1", "farm-en.2.3"):
            x, true, _, l, y, M = self.one(i); a, b = true[-1], l["at"][-1] - M["t0"]
            was, now = top(high(cut(x, a + .1, 99))) - lev(cut(x, a, a + .08)), top(high(cut(y, b + .1, 99))) - lev(cut(y, b, b + .08)); self.assertGreater(was, -30, i); self.assertGreater(now, was - 4, f"{l['text']}: {was:.0f} → {now:.0f} dB")
    def test_the_mouth_closes_before_a_t(self):
        """«it stomp» without the closed mouth in it is «it's», and a «k» that bursts out of a vowel is a click"""
        n = 0
        for i in ("happy-en.1.1", "happy-en.1.3", "happy-en.2.1", "farm-en.2.3"):
            _, true, T, l, _, M = self.one(i); start = T.v[len(true) - len(l["at"])][0]
            for q, z in zip(T.r["parts"], T.r["parts"][1:]):   # closed (or a pause) before a burst, or closed at a syllable's end
                if q[0] in ".~" and q[3] > start and q[4] - q[3] > .04 and (z[0] == "*" or q[2] == "off"): n += 1; left = ((M["src"] >= q[3]) & (M["src"] < q[4])).sum(); self.assertGreaterEqual(left, 25, f"{i} at {q[3]:.2f}: {(q[4] - q[3]) * 1000:.0f} → {left} ms")
        self.assertGreater(n, 5)
    def test_a_take_that_is_nothing(self):
        d = tempfile.mkdtemp(prefix="songs-"); self.addCleanup(shutil.rmtree, d, True); q = asks.asks(["birthday-ar"])
        for z in q: sf.write(os.path.join(d, z["id"] + ".a.wav"), np.zeros(hear.SR * 2), hear.SR)
        got, said = run("--takes", d, "--out", os.path.join(d, "o"), "--no-words", "--only", "birthday-ar"); self.assertEqual(got, {}); self.assertIn("birthday-ar: not made", said)
    def test_a_hole_in_a_held_vowel(self):
        """a piece of 40 ms was missing in a take: her voice was taken as going on through it, nothing was said, and the song had the hole (the take that is whole wasn't preferred)"""
        q = asks.asks(["birthday-ar"])[0]; ln, beat = make.lines_of("birthday-ar", q); x = fake(q)[0]; got = []
        for z in (x, x.copy()):
            if got: k = int(np.argmax(got[0].long)); c = int(np.mean(got[0].v[k]) * hear.SR); z[c - 480:c + 480] = 0
            got.append(make.Line(voice.Take(z, hear.find(z, ln, "ar", beat), "ar"), 0, len(ln[0][1]), "", 1., 1.))
        self.assertEqual([l.holes for l in got], [[], [k]]); self.assertGreater(got[1].flaws, got[0].flaws + .5)
    def test_takes_that_are_not_the_line(self):
        """one file that is no sound stopped all the songs (when Whisper listens); a song was made of a take that has only the first of its two lines. And one whose words nobody understands is only left for a better one: of «كاك كاك كاك» Whisper writes anything, and the hens' verse was lost. A bad take of a line that is only a copy, which nobody has to sing, doesn't lose the song either"""
        d = tempfile.mkdtemp(prefix="songs-"); self.addCleanup(shutil.rmtree, d, True); odd = set(); (q1, q3), (r1, r3) = asks.asks(["birthday-ar"]), asks.asks(["row-en"])
        def w(i, x, wrong=False): x = np.concatenate([x, np.zeros(7 * wrong)]); sf.write(os.path.join(d, i + ".wav"), x, hear.SR); odd.update([len(x)] * wrong)
        w("birthday-ar.1.1.a", fake(q1)[0]); w("birthday-ar.1.1.d", fake(q1)[0], True); w("birthday-ar.1.3.a", fake(q3)[0], True); w("birthday-ar.1.3.b", np.zeros(0)); w("birthday-ar.2.1.a", np.zeros(9)); q4 = asks.copies("birthday-ar", 4.)[0]; w("birthday-ar.1.4.a", np.zeros(0)); w("birthday-ar.1.4.b", fake(q4)[0], True); w("row-en.1.1.a", fake(r1)[0]); w("row-en.1.3.a", singer.sing(make.lines_of("row-en", r3)[0][:1], "en", r3["bpm"], seed=zlib.crc32(b"row-en.1.3a"))[0])
        with open(os.path.join(d, "birthday-ar.1.1.b.wav"), "w") as f: f.write("<html>")
        ear = lambda x, sr, text, lang: {"heard": "تيك توك", "sure": [.2] * len(text.split()), "at": [None] * len(text.split())} if len(x) in odd else {"heard": text, "sure": [.9] * len(text.split()), "at": [None] * len(text.split())}
        with mock.patch.object(words, "ear", lambda lang: True), mock.patch.object(words, "listen", ear): got, said = run("--takes", d, "--out", os.path.join(d, "o"), "--only", "birthday-ar", "row-en")
        self.assertEqual(list(got), ["birthday-ar"], said); self.assertEqual(got["birthday-ar"]["takes"], ["birthday-ar.1.1.a", "birthday-ar.1.1.a", "birthday-ar.1.3.a", "birthday-ar.1.1.a"])
        for s in ("birthday-ar.1.1.b.wav: can't be used", "birthday-ar.1.3.b.wav: can't be used (ValueError: only 0.00 s", "birthday-ar.1.4.b.wav: can't be used (what is heard", "row-en.1.3.a.wav: can't be used (line 4 isn't in it", "row-en: not made", "birthday-ar.1.1.d.wav: can't be used (what is heard in it is «تيك توك»", "birthday-ar.1.3.a.wav: listen to it, there is no better one (what is heard", "birthday-ar.2.1.a.wav: not used, no ask has this name"): self.assertIn(s, said)

@unittest.skipUnless(os.path.exists(os.path.join(RAW, "twinkle.wav")), "her own takes aren't here (SONGS_RAW)")
class Hers(Songs):
    """her own first takes: the same numbers, and what Whisper hears before and after"""
    def test_her_takes(self):
        d = tempfile.mkdtemp(prefix="songs-"); self.addCleanup(shutil.rmtree, d, True)
        for f, i in (("twinkle", "star-en"), ("happy", "happy-en"), ("mac", "farm-en")): shutil.copy(os.path.join(RAW, f + ".wav"), os.path.join(d, i + ".1.1.a.wav"))
        got = {**run("--takes", d, "--out", d, "--only", "star-en", "happy-en", "--first", 2)[0], **run("--takes", d, "--out", d, "--only", "farm-en", "--first", 1)[0]}; self.assertEqual(len(got), 3)   # (happy's second line is a copy of the first)
        for o in got.values():
            c = np.abs([q[2] for q in o["seen"] if q[2] is not None]); e = np.abs([q[3] for q in o["seen"] if q[3] is not None])
            self.assertLess(np.median(c), 10); self.assertLess(c.max(), 25); self.assertLess(np.median(e), 15); self.assertGreaterEqual((e <= 40).mean(), .9); self.assertEqual(o["clicks"], 0); self.assertLess(o["peak"], -1.5); self.assertAlmostEqual(o["lufs"], -16, delta=.5)
            self.alive(o)
            for _, a, b, _, _ in o.get("words", []): self.assertGreaterEqual(b, .9); self.assertGreaterEqual(b, a - .05)   # as well understood as before

if __name__ == "__main__": unittest.main(verbosity=2)
