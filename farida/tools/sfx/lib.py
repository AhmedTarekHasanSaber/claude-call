# the big free library her sounds come from: FSD50K, 51,197 recordings of freesound.org labelled by people in 200 kinds. Only the 19,873 that are in the public domain (CC0) are
# in index.tsv.xz here: id, d(ev) / e(val), kinds, how sure people were of the kind, title, tags, what its maker wrote, who made it. The recordings themselves are fetched one at a
# time when they are wanted (WORK, never in git); ~2,800 of them lie ready, cut and equally loud, on this repository's branch farida-sounds.
import os,re,lzma,urllib.request
HERE=os.path.dirname(os.path.abspath(__file__)); WORK=os.environ.get("SFX_HOME") or os.path.join(HERE,"work"); PACK=os.environ.get("SFX_PACK") or os.path.normpath(os.path.join(HERE,"../../app/src/main/assets/sfx"))
TABLE=os.environ.get("SFX_TABLE") or os.path.join(HERE,"sounds.tsv"); URL="https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/%s/%s.wav"; BOX="https://raw.githubusercontent.com/ahmedtarekhasansaber/claude-call/farida-sounds/box/%s/%s.ogg"
_all=None; _low=None
def text(p):
    with open(p,encoding="utf8") as f: return f.read()
def put(p,s):
    with open(p,"w",encoding="utf8") as f: f.write(s)
def load():
    global _all
    if _all is None: _all=[(a[0],{"d":"dev","e":"eval"}[a[1]],a[2].split(","),float(a[3]),a[4],a[5],a[6],a[7]) for a in (l.split("\t") for l in lzma.open(os.path.join(HERE,"index.tsv.xz"),"rt",encoding="utf8").read().split("\n"))]
    return _all
def row(i):
    for x in load():
        if x[0]==str(i): return x
    raise SystemExit(f"{i} isn't one of the free ones")
def find(words,kind=None,no=(),n=30):
    """every word must be in the title, the tags or the description (from a word's beginning on); the title counts most, then how sure people were"""
    global _low
    f=lambda s:" "+re.sub(r"[^a-z0-9]+"," ",re.sub(r"([a-z])([A-Z])",r"\1 \2",s).lower())
    if _low is None: _low=[(f(x[4]),f(x[5]),f(x[6])) for x in load()]
    r=[]; W=[" "+w.lower() for w in words]; N=[" "+w.lower() for w in no]
    for x,(t,g,d) in zip(load(),_low):
        s=0
        for w in W:
            a=3 if w in t else 2 if w in g else 1 if w in d else 0
            if not a: s=-1; break
            s+=a
        if s<0 or (kind and kind.lower() not in [k.lower() for k in x[2]]) or any(w in t or w in g for w in N): continue
        r.append((s+x[3],x))
    r.sort(key=lambda q:-q[0]); return [x for _,x in r[:n]]
def fetch(i):
    """the recording itself, fetched once → its path"""
    x=row(i); d=os.path.join(WORK,"wav"); os.makedirs(d,exist_ok=True); p=os.path.join(d,x[0]+".wav")
    if os.path.exists(p) and os.path.getsize(p)>1000: return p
    slug=re.sub(r"[^a-z0-9]+","-",x[2][0].lower()).strip("-"); err=[]
    for u in (URL%(x[1],x[0]),BOX%(slug,x[0])):   # (the second: the cut one of ours, when the library can't be reached)
        try:
            b=urllib.request.urlopen(urllib.request.Request(u,headers={"User-Agent":"python-urllib"}),timeout=60).read()
            if len(b)>1000: open(p+".part","wb").write(b); os.replace(p+".part",p); return p
        except Exception as e: err.append(str(e)[:80])
    raise SystemExit(f"{i}: "+" / ".join(err))
