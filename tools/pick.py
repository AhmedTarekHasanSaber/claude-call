# every need: its candidates heard whole, the best ones cut into pieces, the pieces heard again → picks.json (the best few of each, with their numbers)
import sys,os,json,time,numpy as np; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import ear,cut,needs
R="/tmp/sfx/"; W=R+"wav/"; N=needs.rows(); D=json.load(open(R+"cands.json"))
BADT=["a person talking","a man speaking words","electrical hum and hiss, a bad recording","silence","a song with music","digital clipping and distortion noise"]
def whole():
    p=R+"whole.npz"; have={}
    if os.path.exists(p): z=np.load(p); have=dict(zip(z["i"].tolist(),z["e"]))
    ids=[i for i in D["x"] if i not in have and os.path.exists(W+i+".wav")]; t=time.time()
    for a in range(0,len(ids),64):
        X=[]
        for i in ids[a:a+64]:
            x=cut.load(W+i+".wav"); n=10*cut.FS
            if len(x)>n: e=np.convolve(x**2,np.ones(1),"same"); c=np.concatenate([[0],np.cumsum(e)]); s=np.arange(0,len(x)-n,cut.FS//2); b=int(s[np.argmax(c[s+n]-c[s])]); x=x[b:b+n]
            X.append(x if len(x)>400 else np.zeros(400,"float32"))
        E=ear.sounds(X)
        for i,e in zip(ids[a:a+64],E): have[i]=e
        if (a//64)%6==5 or a+64>=len(ids): np.savez(p+".t.npz",i=np.array(list(have)),e=np.stack(list(have.values()))); os.replace(p+".t.npz",p); print(a+64,"of",len(ids),round(time.time()-t),"s",flush=True)
    return have
def main():
    T=ear.texts(["This is the sound of "+n["text"]+"." for n in N]); B=ear.texts(["This is the sound of "+b+"." for b in BADT]); E=whole(); only=[a for a in sys.argv[1:] if not a.startswith("-")]; out={}
    if os.path.exists(R+"picks.json") and only: out=json.load(open(R+"picks.json"))
    # not only its own candidates: any downloaded clip that sounds like it
    ids=list(E); A=np.stack([E[i] for i in ids]); st=A@T.T; sb=(A@B.T).max(1); pos={i:k for k,i in enumerate(ids)}; t=time.time()
    for k,n in enumerate(N):
        if only and n["id"] not in only: continue
        own={i:v for v,i in D["c"][n["id"]]}; talk=n["id"] not in("whisper","playground","laugh","giggle","cheer","crowd","hum","radio"); sc=[]
        for q,i in enumerate(ids):
            lab=D["x"][i][5]; w=st[q,k]-(.35*max(0,sb[q]-.12)); w+=.05 if i in own else 0; w+=.03*D["x"][i][6]*(1 if any(c in lab for c in n["cls"]) else 0); w+=.04 if any(c in lab for c in n["cls"]) else 0
            if talk and any("peech" in c or "Conversation" in c for c in lab): w-=.12
            sc.append(w)
        top=np.argsort(-np.array(sc))[:9 if n["n"]<3 else 13]; P=[]; f={"S":cut.single,"M":cut.several,"L":cut.loop}[n["kind"]]
        for q in top:
            x=cut.load(W+ids[q]+".wav"); 
            for y in f(x,n["max"]):
                v=cut.level(y["x"])
                if v is None: continue
                P.append((ids[q],float(sc[q]),y,v,cut.clipped(x)))
        if not P: print("NOTHING for",n["id"]); out[n["id"]]=[]; continue
        F=ear.sounds([p[3][0] for p in P]); s2=F@T[k]; b2=(F@B.T).max(1); rank=[int((F[j]@T.T>s2[j]).sum()) for j in range(len(P))]; L=[]
        for j,(i,w,y,v,cl) in enumerate(P):
            z=float(s2[j])-.35*max(0,float(b2[j])-.12)+.35*w-.006*max(0,32-y["snr"])-.05*y["cut"]-min(.1,cl*20)-(.03 if v[1]>12 else 0)-(.02*max(0,-18-v[2]) )
            if n["kind"]=="S" and y["dur"]<.08 and n["max"]>1: z-=.1
            L.append(dict(id=i,at=round(y["at"],3),dur=round(y["dur"],3),z=round(z,3),s=round(float(s2[j]),2),bad=round(float(b2[j]),2),rank=rank[j],snr=round(min(y["snr"],99)),cut=y["cut"],deep=v[1],lufs=v[2],t=D["x"][i][2][:40],by=D["x"][i][7]))
        L.sort(key=lambda a:-a["z"]); seen={}; best=[]
        for a in L:   # different ones: not two of one recording unless there is nothing else
            if seen.get(a["id"],0)>=(1 if len({b["id"] for b in L})>=n["n"]+1 else 2): continue
            seen[a["id"]]=seen.get(a["id"],0)+1; best.append(a)
        out[n["id"]]=best[:n["n"]+3]
        if k%30==0: print(k,n["id"],round(time.time()-t),"s",flush=True)
    json.dump(out,open(R+"picks.json","w"),ensure_ascii=False)
if __name__=="__main__": main()
