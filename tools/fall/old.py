import re, sys
for f in sys.argv[1:]:
    L = open(f, errors="replace").read().splitlines(); i = next((n for n, l in enumerate(L) if "destroyed mutex" in l), -1); print("=====", f, len(L), i)
    if i < 0: print(L[0][:100]); continue
    p, t = L[i].split()[2:4]; drop = re.compile(r"avc:|crashpad|EGL_emul|OpenGLRenderer")
    print("--- the thread"); [print(l[:260]) for l in L[:i + 4] if f" {p} " in l[:34] and re.search(rf"\b{t}\b", l)][:0]
    print("--- her process"); [print(l[:300]) for l in [x for x in L[:i + 2] if re.search(rf"^\S+ \S+ +{p} ", x) and not drop.search(x)][-170:]]
    print("--- everyone, the last second"); [print(l[:220]) for l in [x for x in L[max(0, i - 120):i + 3] if not drop.search(x)]]
