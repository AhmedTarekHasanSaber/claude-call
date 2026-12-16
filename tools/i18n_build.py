#!/usr/bin/env python3
"""Writes web/app/en.js (the English dictionary, he asked Dec 16) from what it holds now plus new JSON files of
{arabic: english} (from i18n_extract.py's units, translated). A key with {} at its edge also gets the same line
without it (that {} is often an icon, not text). Run: python3 tools/i18n_build.py new1.json [new2.json …]"""
import json, os, re, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "web/app/en.js")
AR = re.compile(r"[\u0600-\u06FF]")


def load():
    try: return json.loads(re.search(r"I18N\.add\((\{[\s\S]*\})\);", open(OUT, encoding="utf-8").read()).group(1))
    except Exception: return {}


def main():
    d = load()
    for f in sys.argv[1:]:
        for k, v in json.load(open(f, encoding="utf-8")).items():
            if not isinstance(v, str) or AR.search(v): continue
            if k.count("{}") != v.count("{}") or k.count("#") != v.count("#"): continue
            d[k] = v
    for k, v in list(d.items()):
        if v.count("{}") != 1: continue
        for kk in (k[2:].strip() if k.startswith("{}") else None, k[:-2].strip() if k.endswith("{}") else None):
            if kk and AR.search(kk) and kk not in d:
                d[kk] = re.sub(r"\s*\{\}\s*", " ", v).strip()
    body = json.dumps(dict(sorted(d.items())), ensure_ascii=False, indent=0)
    open(OUT, "w", encoding="utf-8").write(
        "// English for every Arabic text the app shows (built by tools/i18n_build.py; see i18n.js). # = a number, {} = any part.\n"
        "I18N.add(" + body + ");\n")
    print(len(d), "entries")


if __name__ == "__main__":
    main()
