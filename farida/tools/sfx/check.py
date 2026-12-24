# every sound of the app is heard again as it will be played: how long, how loud, clipped, silent at its beginning, a click where it goes round. What is odd is said; nothing is changed
#   python3.11 farida/tools/sfx/check.py                  all of them (seconds)
#   python3.11 farida/tools/sfx/check.py ear 0/3          … and is it still what it is called? A machine that knows sounds and words together (CLAP, HF_HOME) hears a third of them (a minute each)
import sys,os,json,subprocess,numpy as np; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import lib; from concurrent.futures import ThreadPoolExecutor
FS=44100
def book():
    js=lib.text(os.path.join(lib.PACK,"book.js")); return json.loads(js[js.index("{"):js.rindex("}")+1])
def snd(f): return np.frombuffer(subprocess.run(["ffmpeg","-v","error","-i",os.path.join(lib.PACK,f),"-f","f32le","-ar",str(FS),"-ac","1","-"],capture_output=True).stdout,"<f4")
def odd(e,x):
    """what is wrong with one sound"""
    fl=[]; loop=len(e)>2 and e[2]; hit=e[3] if len(e)>3 else 0; n=int(.4*FS); c=np.concatenate([[0],np.cumsum(x**2)]); r=10*np.log10(max((c[min(len(x),i+n)]-c[i])/min(n,len(x)) for i in range(0,max(1,len(x)-n+1),441))+1e-12)
    if np.abs(x).max()>.98: fl.append("clipped")
    if abs(len(x)/FS*1000-e[1]-(200 if loop else 0))>45: fl.append(f"{len(x)/FS*1000:.0f} ms, not {e[1]}")
    if not -34<=r<=-9: fl.append(f"loud {r:.0f}")
    if not loop and not hit:
        f=int(.01*FS); m=np.sqrt(np.array([np.mean(x[i:i+f]**2) for i in range(0,len(x)-f,f)])+1e-12); t=int(np.argmax(m>m.max()*.12))*10
        if t>260: fl.append(f"silent for {t} ms")
    if loop:
        q=int(.1*FS); y=x[q:q+round(e[1]*FS/1000)]; d=np.abs(np.diff(np.concatenate([y[-2205:],y[:2205]]))); s=d[2190:2220].max()
        if s>6*np.percentile(np.abs(np.diff(y)),99): fl.append("a click where it goes round")
    elif len(x)>400 and np.abs(x[-int(.004*FS):]).max()>.06: fl.append("cut at its end")
    return fl
def all_odd():
    L=[e for l in book().values() for e in l]
    with ThreadPoolExecutor(3) as T: return L,[(e[0],f) for e,f in zip(L,T.map(lambda e:odd(e,snd(e[0])),L)) if f]
def ear(a,b):
    import torch; from transformers import ClapModel,ClapProcessor; from scipy.signal import resample_poly; torch.set_num_threads(int(os.environ.get("EAR_TH","3")))
    import pack; N="laion/clap-htsat-unfused"; m,p=ClapModel.from_pretrained(N).eval(),ClapProcessor.from_pretrained(N); u=lambda x:torch.nn.functional.normalize(x if torch.is_tensor(x) else x.pooler_output,dim=-1).numpy()
    what={}; [what.setdefault(r["file"].rsplit("-",1)[0],r["what"]) for r in pack.table()]; K=sorted(what); F=[f for i,f in enumerate(sorted(r["file"] for r in pack.table())) if i%b==a]; n=0
    with torch.inference_mode():
        E=np.concatenate([u(m.get_text_features(**p(text=["This is the sound of "+what[k]+"." for k in K[i:i+64]],return_tensors="pt",padding=True))) for i in range(0,len(K),64)])
        for i in range(0,len(F),16):
            X=[resample_poly(np.pad(x,(0,max(0,400-len(x)))),160,147).astype("float32") for x in map(snd,F[i:i+16])]
            for f,g in zip(F[i:i+16],u(m.get_audio_features(**p(audio=X,sampling_rate=48000,return_tensors="pt")))@E.T):
                s=g[K.index(f.rsplit("-",1)[0])]; r=int((g>s).sum())
                if s<.33 and r>14: n+=1; print(f"{f} · like {K[int(np.argmax(g))]} ({g.max():.2f}), itself {s:.2f}, rank {r}",flush=True)
    print("part",a,"of",b,":",len(F),"heard,",n,"odd")
if __name__=="__main__":
    if sys.argv[1:2]==["ear"]: ear(*map(int,sys.argv[2].split("/")))
    else:
        L,B=all_odd(); [print(f,"·"," · ".join(w)) for f,w in B]; print(len(L),"sounds,",len(B),"to look at")
