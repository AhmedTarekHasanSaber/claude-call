# a sound for a new move or a new drawing, in two steps (every new move of the night gets its sound: farida/GROWTH.md)
#   python3.11 farida/tools/sfx/find.py door knock                 what the free library has (--kind Bird: only that kind · --no music · -n 30)
#   python3.11 farida/tools/sfx/find.py --take 14262 --as alarm --what "an old alarm clock ringing"      into the app: cut, as loud as the others, in sounds.tsv and in the book
#        --sort S one sound (as it is) · M a few of them (steps, knocks) · L goes round and round (wind, an engine)      --most 2 = seconds at most
#        --blow = it has a blow (a thud, a kiss): that moment falls on its picture      --piece 1 = the next best piece of the recording
# Then say it where it is to be heard: snd: "740 alarm .8" in FaridaMoves.add, or a line in sfx-cues.js / sfx-things.js; and run farida/tests/sfx_test.js.
import sys,os,argparse; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import lib,cut,pack
def take(i,name,what,sort="S",most=None,blow=False,n=0):
    """the recording i becomes the next sound of `name` → its line"""
    if not name.isalnum() or name!=name.lower(): raise SystemExit("a name is small letters and numbers: "+name)
    x=lib.row(i); T=pack.table(); most=float(most or {"S":2.5,"M":3,"L":6}[sort]); P=pack.pieces(cut.load(lib.fetch(i)),sort,most)
    if len(P)<=n: raise SystemExit(f"{i}: only {len(P)} pieces in it")
    for r in T:
        if r["id"]==str(i) and r["file"].rsplit("-",1)[0]==name: raise SystemExit(f"{i} is there already: {r['file']}")
    k=1+max([int(r["file"].rsplit("-",1)[1][:-4]) for r in T if r["file"].rsplit("-",1)[0]==name] or [0]); p=P[n]
    r=dict(file=f"{name}-{k}.ogg",what=what,id=str(i),sort=sort,most=f"{most:g}",at=round(p["at"],3),long=round(p["dur"],3),blow="1" if blow else "0",title=x[4],by=x[7]); pack.make(r); T.append(r); pack.write(T); pack.book(T); return r
if __name__=="__main__":
    A=argparse.ArgumentParser(); A.add_argument("words",nargs="*"); A.add_argument("--kind"); A.add_argument("--no",nargs="*",default=[]); A.add_argument("-n",type=int,default=20)
    A.add_argument("--take"); A.add_argument("--as",dest="name"); A.add_argument("--what"); A.add_argument("--sort",default="S",choices="SML"); A.add_argument("--most"); A.add_argument("--blow",action="store_true"); A.add_argument("--piece",type=int,default=0); a=A.parse_args()
    if a.take:
        if not a.name or not a.what: raise SystemExit("--as NAME --what \"what it is\"")
        r=take(a.take,a.name,a.what,a.sort,a.most,a.blow,a.piece); print(f"{r['file']}: {pack.ms(r):.0f} ms, from {r['title']} by {r['by']}. Now: {a.name} .8 in its line of cues")
    else:
        for x in lib.find(a.words,a.kind,a.no,a.n): print(f"{x[0]:>7} · {x[4][:60]} · {','.join(x[2])[:50]} · {x[5][:60]}")
