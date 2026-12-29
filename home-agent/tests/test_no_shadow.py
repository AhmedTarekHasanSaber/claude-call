"""A name defined twice at the top of a file: the second silently replaces the first.
Dec 12: the plan top-up's `_plan(q)` replaced the clips' `_plan(batch)` and the split screens he wanted
(every camera on one screen, one clock) stopped without any error. This keeps it from happening again."""
import ast, glob, os, re, unittest

HERE = os.path.dirname(os.path.abspath(__file__))

class NoShadowedNames(unittest.TestCase):
    def test_python(self):
        for fp in glob.glob(os.path.join(HERE, "..", "*.py")):
            seen = {}
            for n in ast.parse(open(fp, encoding="utf-8").read()).body:
                if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
                    self.assertNotIn(n.name, seen, f"{os.path.basename(fp)}: {n.name} defined at line {seen.get(n.name)} and again at {n.lineno}")
                    seen[n.name] = n.lineno

    def test_app_js(self):
        fp = os.path.join(HERE, "..", "..", "web", "app", "app.js")
        if not os.path.exists(fp): return
        seen = {}
        for i, line in enumerate(open(fp, encoding="utf-8"), 1):
            m = re.match(r"^(\s*)(?:async\s+)?function\s+(\w+)\s*\(", line)
            if not m: continue
            k = (len(m.group(1)), m.group(2))
            # the same name at the same indent counts only if no closing of its scope came between: approximate by indent 2 (the app's top level)
            if len(m.group(1)) != 2: continue
            self.assertNotIn(k, seen, f"app.js: function {m.group(2)} at line {seen.get(k)} and again at {i}")
            seen[k] = i

if __name__ == "__main__": unittest.main()


class AgreementsKeepTheirTests(unittest.TestCase):
    """Every test AGREEMENTS.md names still exists (a deleted test would let an agreement slip away unseen)."""
    def test_named_tests_exist(self):
        root = os.path.join(HERE, "..", "..")
        text = open(os.path.join(root, "AGREEMENTS.md"), encoding="utf-8").read()
        py = "".join(open(f, encoding="utf-8").read() for f in glob.glob(os.path.join(HERE, "*.py")))
        for js in set(re.findall(r"`(\w+_ui\.js)`", text)):
            self.assertTrue(any(os.path.exists(os.path.join(root, d, "tests", js)) for d in ("web", "farida", "farida/pal")), js)   # the phone's or Farida's tablet tests
        named = " ".join(re.findall(r"Tests?:(.*?)(?:\.\s|\n\n|$)", text, re.S))   # the tests are the names after «Test:» / «Tests:», not every class
        for cls in set(re.findall(r"`([A-Z][a-z]\w*)`", named)):
            if cls in ("JOBS",): continue
            self.assertIn(f"class {cls}(", py, cls)
