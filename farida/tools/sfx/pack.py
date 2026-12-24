# the sounds in the app (assets/sfx/*.ogg + book.js) made from sounds.tsv, where every one of them has its line: file, what it is, the freesound id (or made:<name> = synth.py), its sort,
# the longest it may be, where in the recording the piece begins, how long it is, 1 = it has a blow, title, who made it.
#   python3.11 farida/tools/sfx/pack.py          what is missing in the app's folder, and the book        (--all = every one again; needs the recordings: they are fetched)
# Sorts: S one sound · M a few of them (steps, knocks) · L goes round and round. A blow (a kiss, a thud): its moment is written in the book, so that it falls on its picture.
import sys,os,json,subprocess,threading,zlib,numpy as np; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import lib,cut,synth; from concurrent.futures import ThreadPoolExecutor
COLS="file what id sort most at long blow title by".split(); _one=threading.Lock(); PAD=.1   # what goes round and round carries this much of its own other end before and after it (Opus makes a click at a cold start): the player turns between the two (sfx.js PAD)
def table():
    L=[l.split("\t") for l in lib.text(lib.TABLE).strip().split("\n")]; assert L[0]==COLS,L[0]; return [dict(zip(COLS,l)) for l in L[1:]]
def write(T):
    key=lambda r:(r["file"].rsplit("-",1)[0],int(r["file"].rsplit("-",1)[1][:-4])); lib.put(lib.TABLE,"\n".join(["\t".join(COLS)]+["\t".join(str(r[c]).replace("\t"," ").replace("\n"," ") for c in COLS) for r in sorted(T,key=key)])+"\n")
def lev(x,loop):
    """as loud as the others; one that goes round is levelled with its own ends around it (a filter that starts cold leaves a step at the join)"""
    if not loop: v=cut.level(x); return v[0] if v is not None else x
    n=min(len(x),int(.4*cut.FS)); v=cut.level(np.concatenate([x[-n:],x,x[:n]])); return v[0][n:n+len(x)]
def pieces(x,sort,most,n=6): return {"S":cut.single,"M":cut.several,"L":cut.loop}[sort](x,most,n)
def piece(r):
    x=cut.load(lib.fetch(r["id"]))
    for y in pieces(x,r["sort"],float(r["most"])):
        if abs(y["at"]-float(r["at"]))<.002 and abs(y["dur"]-float(r["long"]))<.002: return y["x"]
    raise SystemExit(f"{r['file']}: the piece isn't found again")
def head(x):
    """a sound that comes up slowly (a breath before the honk, a crowd from far away) begins where it can really be heard: its picture is there at once"""
    f=int(.01*cut.FS); m=np.sqrt(np.array([(x[i:i+f]**2).mean() for i in range(0,max(1,len(x)-f),f)])); i=int(np.argmax(m>m.max()*.12))
    if i<=8: return x
    y=x[(i-4)*f:].copy(); n=int(.015*cut.FS); y[:n]*=np.linspace(0,1,n); return y
def ogg(x,f,loop):
    if loop: n=int(PAD*cut.FS); x=np.concatenate([x[-n:],x,x[:n]])
    p=subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(cut.FS),"-ac","1","-i","-","-ar","48000","-c:a","libopus","-b:a","56k" if loop else "64k","-vbr","constrained","-application","audio","-map_metadata","-1","-fflags","+bitexact","-flags","+bitexact",f],input=np.asarray(x,"<f4").tobytes(),capture_output=True); assert p.returncode==0,p.stderr[-300:]
def sound(f,fs=8000): return np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",f,"-ac","1","-ar",str(fs),"-f","s16le","-"],capture_output=True).stdout,np.int16).astype(float)
def hit(f):
    """where the first real blow of a sound is (ms): its first moment half as loud as its loudest"""
    a=sound(f); w=40; e=np.sqrt([(a[i:i+w]**2).mean() for i in range(0,len(a)-w,w)]); h=int(np.argmax(e>e.max()*.5))*5; return h if h>=20 else 0
def make(r):
    """one line of the table → its file"""
    loop=r["sort"]=="L"
    if r["id"].startswith("made:"):
        k,_,i=r["id"][5:].partition(".")
        with _one: synth.rng=np.random.default_rng(zlib.crc32(r["id"].encode())); x=synth.MAKE[k][int(i or 0)]().astype("float32")   # (its noise is the same every time)
        x=x/np.abs(x).max()*.9
    else: x=piece(r)
    y=lev(x,loop); y=y if loop or r["blow"]=="1" else head(y); os.makedirs(lib.PACK,exist_ok=True); ogg(y,os.path.join(lib.PACK,r["file"]),loop); return len(y)/cut.FS
def ms(r): return float(r["long"])*1000 if r["sort"]=="L" else len(sound(os.path.join(lib.PACK,r["file"]),48000))/48
def book(T=None):
    """the list the page reads, from the table and the files themselves"""
    B={}; key=lambda r:(r["file"].rsplit("-",1)[0],int(r["file"].rsplit("-",1)[1][:-4]))
    for r in sorted(T or table(),key=key):
        loop=r["sort"]=="L"; d=ms(r); h=hit(os.path.join(lib.PACK,r["file"])) if r["blow"]=="1" else 0; B.setdefault(key(r)[0],[]).append([r["file"],round(d,3) if loop else round(d)]+([1] if loop else [0,h] if h else []))
    js="// her sound effects, made by farida/tools/sfx/pack.py: what: [[file, how long (ms), 1 = goes round and round, where in it the blow is (ms)], …]. All CC0 (public domain) or made by numbers; where each is from: farida/tools/sfx/sounds.tsv\nwindow.FaridaSfxBook = {\n"+",\n".join(" "+json.dumps(k)+": "+json.dumps(v,separators=(",",":")) for k,v in B.items())+"\n};\n"
    lib.put(os.path.join(lib.PACK,"book.js"),js); return B
if __name__=="__main__":
    T=table(); todo=[r for r in T if "--all" in sys.argv or not os.path.exists(os.path.join(lib.PACK,r["file"]))]
    with ThreadPoolExecutor(3) as ex: list(ex.map(make,todo))
    B=book(T); print(len(todo),"made;",len(B),"kinds,",len(T),"sounds,",round(sum(os.path.getsize(os.path.join(lib.PACK,r["file"])) for r in T)/1e6,2),"MB")
