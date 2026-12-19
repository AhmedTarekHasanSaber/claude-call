#!/usr/bin/env python3
"""The Arabic texts the app can show, as translation units for web/app/en.js (he asked Dec 16 for the whole app in
English). Reads app.js / live.js (string and template literals; ${…} = {}, HTML tags and separators split units) and
the NAS's agent.py (short literals and f-strings it sends to the app). Prints JSON: the units en.js doesn't have yet.

  python3 tools/i18n_extract.py [--all] > /tmp/units.json
"""
import json, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
AR = re.compile(r"[\u0600-\u06FF]")
SEPS = re.compile(r" · | — | - |\n|، |؛ |: |\. | \| | ← | → ")
TAG = re.compile(r"<[^>]*>")
HOLE = "\u0001"


def js_literals(src):
    """(kind, text) for every string / template literal, ${…} as HOLE; literals inside ${…} come out on their own."""
    out, i, n = [], 0, len(src)

    def string(i, q):
        j, buf = i + 1, []
        while j < n and src[j] != q:
            if src[j] == "\\" and j + 1 < n:
                c = src[j + 1]; buf.append({"n": "\n", "t": "\t"}.get(c, c)); j += 2; continue
            if src[j] == "\n" and q != "`": break
            buf.append(src[j]); j += 1
        return j + 1, "".join(buf)

    def template(i):
        j, buf = i + 1, []
        while j < n and src[j] != "`":
            if src[j] == "\\" and j + 1 < n:
                c = src[j + 1]; buf.append({"n": "\n", "t": "\t"}.get(c, c)); j += 2; continue
            if src[j] == "$" and j + 1 < n and src[j + 1] == "{":
                j = expr(j + 2); buf.append(HOLE); continue
            buf.append(src[j]); j += 1
        out.append(("t", "".join(buf)))
        return j + 1

    def expr(j):   # inside ${ … }: until its own }
        depth = 1
        while j < n and depth:
            c = src[j]
            if c in "\"'": j, t = string(j, c); out.append(("s", t)); continue
            if c == "`": j = template(j); continue
            if c == "/" and src[j:j + 2] == "//": j = src.find("\n", j); j = n if j < 0 else j; continue
            if c == "{": depth += 1
            elif c == "}": depth -= 1
            j += 1
        return j

    prev = ""
    while i < n:
        c = src[i]
        if src.startswith("//", i): i = src.find("\n", i); i = n if i < 0 else i; continue
        if src.startswith("/*", i): i = src.find("*/", i); i = n if i < 0 else i + 2; continue
        if c in "\"'": i, t = string(i, c); out.append(("s", t)); continue
        if c == "`": i = template(i); continue
        if c == "/" and prev in "(,=:[!&|?{};" :   # a regex literal: skip it
            j = i + 1
            while j < n and src[j] != "/" and src[j] != "\n":
                j += 2 if src[j] == "\\" else 1
            i = j + 1; continue
        if not c.isspace(): prev = c
        i += 1
    return out


def units_of(text):
    text = TAG.sub("\u0002", text)
    res = []
    for piece in text.split("\u0002"):
        for u in SEPS.split(piece):
            u = re.sub(HOLE + r"(\s*" + HOLE + r")+", HOLE, u).strip()
            if not AR.search(u): continue
            u = re.sub(r"[\d\u0660-\u0669]+(?:[.,\u066B][\d\u0660-\u0669]+)*", "#", u)
            u = u.replace(HOLE, "{}")
            u = re.sub(r"(\{\}\s*){2,}", "{} ", u).strip()
            if len(u) > 400: continue
            res.append(u)
    return res


def from_js(path, stop=None):
    src = open(path, encoding="utf-8").read()
    if stop:
        k = src.find(stop)
        if k > 0: src = src[:k]
    got = []
    for kind, t in js_literals(src):
        if AR.search(t): got += units_of(t)
    return got


# a NAS line whose Arabic reaches the app: an answer to a tap, a call's text, a problem, a logbook line, a name
PY_SHOWN = re.compile(r'\bres\s*=|\breturn\b|house_event\(|report\(|problem\(|problem_ok\(|"(?:title|label|name|result|error|x|sub|text|why|say)"\s*:|'
                      r'^\s*\(r?"[^"]*",\s*"|^\s*"[^"]*"\s*:\s*\[|_offer|ask_owner|\bmsg\s*=|\bwhy\s*=|\btext\s*=|\bsay\s*=|\blabel\s*=')


def from_py(path):
    src = open(path, encoding="utf-8").read().splitlines()
    got = []
    for line in src:
        if not AR.search(line) or line.lstrip().startswith("#") or "run_claude(" in line or not PY_SHOWN.search(line): continue
        for m in re.finditer(r'(f?)("(?:[^"\\\n]|\\.)*"|\'(?:[^\'\\\n]|\\.)*\')', line):
            t = m.group(2)[1:-1]
            if not AR.search(t) or len(t) > 260: continue
            if m.group(1): t = re.sub(r"\{[^{}]*\}", HOLE, t)
            got += units_of(t.replace("\\n", "\n"))
    return got


def main():
    units = []
    # app.js up to the router (the call's prompts and tools moved to voice-core.js on Dec 19: prompts are not UI); of
    # voice-core.js only its top, the number/time words the app's screens show too
    units += from_js(os.path.join(ROOT, "web/app/app.js"), stop="  // ---------- router ----------")
    units += from_js(os.path.join(ROOT, "web/app/voice-core.js"), stop="  // ---- voice-core: prompts and tool texts below (prompts are not UI) ----")
    units += from_js(os.path.join(ROOT, "web/app/live.js"))
    units += from_py(os.path.join(ROOT, "home-agent/agent.py"))
    seen, out = set(), []
    have = {}
    if "--all" not in sys.argv:
        try:
            have = json.loads(re.search(r"I18N\.add\((\{[\s\S]*\})\);", open(os.path.join(ROOT, "web/app/en.js"), encoding="utf-8").read()).group(1))
        except Exception: have = {}
    for u in units:
        if u in seen or u in have: continue
        seen.add(u); out.append(u)
    json.dump(out, sys.stdout, ensure_ascii=False, indent=0)


if __name__ == "__main__":
    main()
