# the candidates of every need, out of the free library's list: chosen by words + kind + people's rating, then downloaded (each once), many at a time
import sys,os,json,re,subprocess,concurrent.futures as cf,urllib.request
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import lib,needs
R="/tmp/sfx/"; W=R+"wav/"; os.makedirs(W,exist_ok=True)
BAD="gun rifle shot bomb blood gore fart sex anus fuck moan horror scream drunk vomit puke zombie death dying kill torture demon satan terror".split()
def cands(n,most=14):
    L=lib.load(); sc={}; order=[]
    for qi,q in enumerate(n["q"]):
        for s,x in lib.find(q.split(),None,BAD if n["id"] not in("explosion","burp","raspberry","bearroar") else ["anus","fuck","sex","blood","gore"],400):
            k=s/ (3*len(q.split())+1); inn=any(c in x[5] for c in n["cls"]); v=k*2+(1.2 if inn else 0)+x[6]*.6-qi*.18
            if x[0] not in sc or v>sc[x[0]][0]: sc[x[0]]=(v,x)
    # its own kind with a sure rating, even with no word
    m=[x for x in L if any(c in x[5] for c in n["cls"][:1]) and x[6]>=.6 and x[0] not in sc and not any(w in x[2].lower() for w in BAD)]
    for x in m[:60]: sc[x[0]]=(.7+x[6]*.6,x)
    r=sorted(sc.values(),key=lambda a:-a[0]); return [(round(v,2),x) for v,x in r[:most]]
def get(x):
    i,split=x[0],x[1]; p=W+i+".wav"
    if os.path.exists(p) and os.path.getsize(p)>1000: return i,0
    u="https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/%s/%s.wav"%(split,i)
    for t in range(3):
        r=subprocess.run(["curl","-sSL","--fail","--max-time","60","-o",p+".t",u],capture_output=True,text=True)
        if r.returncode==0 and os.path.getsize(p+".t")>1000: os.replace(p+".t",p); return i,os.path.getsize(p)
    return i,-1
if __name__=="__main__":
    most=int(sys.argv[1]) if len(sys.argv)>1 and sys.argv[1].isdigit() else 14; N=needs.rows(); C={}; allx={}
    if "-go" in sys.argv:   # the list made before: only the downloading
        allx=json.load(open(R+"cands.json"))["x"]; N=[]
    for n in N:
        c=cands(n,most+4*(n["n"]-1)); C[n["id"]]=[[v,x[0]] for v,x in c]
        for v,x in c: allx[x[0]]=x
    if N: json.dump({"c":C,"x":{k:list(v) for k,v in allx.items()}},open(R+"cands.json","w"),ensure_ascii=False); print(len(allx),"to have; needs with < 4:",[k for k,v in C.items() if len(v)<4])
    if "-n" in sys.argv: sys.exit()
    allx={k:tuple(v) for k,v in allx.items()}
    b=0; bad=[]
    with cf.ThreadPoolExecutor(16) as ex:
        for i,s in ex.map(get,allx.values()):
            if s<0: bad.append(i)
            else: b+=s
    print("downloaded",round(b/1e6),"MB, failed",len(bad),bad[:8])
