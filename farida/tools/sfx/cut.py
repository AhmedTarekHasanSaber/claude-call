# one recording → the good pieces in it, cut where the sound begins and ends, all as loud as each other on HER speaker (a tablet's: nothing under ~180 Hz)
import numpy as np, soundfile as sf
from scipy import signal as sg
FS=44100
def load(p):
    x,fs=sf.read(p,dtype="float32",always_2d=True); x=x.mean(1)
    if fs!=FS: x=sg.resample_poly(x,FS,fs).astype("float32")
    return x-np.mean(x) if len(x) else x
_sp=sg.butter(2,180,"hp",fs=FS,output="sos"); _sh=None
def heard(x): return sg.sosfilt(_sp,x)     # what is left of it on her speaker
def _k(x):
    # K weighting's shelf (+4 dB over ~1.7 kHz), on what her speaker plays
    f0,G,Q=1681.97,3.99984,.7071752; K=np.tan(np.pi*f0/FS); V=10**(G/20); Vb=V**.4996667741545416; a0=1+K/Q+K*K
    return sg.lfilter([(V+Vb*K/Q+K*K)/a0,2*(K*K-V)/a0,(V-Vb*K/Q+K*K)/a0],[1,2*(K*K-1)/a0,(1-K/Q+K*K)/a0],heard(x))
def loud(x,win=.3):
    """the loudest third of a second, LUFS-like; a short one is taken as long as it is (not less than 60 ms)"""
    y=_k(x)**2; n=int(FS*win); n=min(n,max(len(y),int(.06*FS))); c=np.concatenate([[0],np.cumsum(np.pad(y,(0,max(0,n-len(y)))))]); m=(c[n:]-c[:-n])/n
    return -.691+10*np.log10(max(m.max(),1e-12))
def db(p): return 20*np.log10(np.maximum(p,1e-7))
def env(x,hop=.005,win=.015):
    y=heard(x)**2; h=int(FS*hop); w=int(FS*win); c=np.concatenate([[0],np.cumsum(y)]); n=max(1,(len(y)-w)//h+1); i=np.arange(n)*h; return 10*np.log10(np.maximum((c[np.minimum(i+w,len(y))]-c[i])/w,1e-12)),h
def events(x,gap):
    """[(from, to, loudest dB)] in samples: where something sounds, a silence of `gap` s ends it"""
    e,h=env(x); 
    if len(e)<4: return [],-90,-90
    floor=np.percentile(e,8); top=e.max(); on=max(floor+min(12,(top-floor)*.35),top-34); off=max(floor+min(6,(top-floor)*.2),top-46); ev=[]; a=None; q=0
    for i,v in enumerate(e):
        if a is None:
            if v>=on: 
                a=i
                while a>0 and e[a-1]>off and i-a<int(.12/.005): a-=1
                q=0; b=i
        else:
            if v>=off: b=i; q=0
            else:
                q+=1
                if q*h/FS>=gap: ev.append((a,b)); a=None
    if a is not None: ev.append((a,b))
    return [(max(0,a*h-int(.004*FS)),min(len(x),b*h+int(.03*FS)),float(e[a:b+1].max())) for a,b in ev if b>=a],float(floor),float(top)
def fade(x,i=.003,o=.03):
    x=x.copy(); n=min(int(i*FS),len(x)//4); m=min(int(o*FS),len(x)//2)
    if n: x[:n]*=np.sin(np.linspace(0,np.pi/2,n))**2
    if m: x[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2
    return x
def single(x,most,n=3,least=.04):
    ev,fl,top=events(x,.11 if most<=1 else .22); r=[]
    ev=[v for v in ev if v[2]>=top-16]
    # neighbours that make one sound together (a bark, a sneeze: two parts)
    for a,b,p in ev:
        d=(b-a)/FS
        if d<least: continue
        if d>most: y=fade(x[a:a+int(most*FS)],.003,min(.5,most*.3)); cut=1
        else: y=fade(x[a:b],.003,min(.06,d*.25)); cut=0
        r.append(dict(at=a/FS,dur=len(y)/FS,peak=p,snr=p-fl,cut=cut,x=y))
    r.sort(key=lambda q:-(q["peak"]-q["cut"]*5)); return r[:n]
def several(x,most,n=2):
    """a piece with a few of them in it (knocks, steps), beginning at one, ending after one"""
    ev,fl,top=events(x,.09); ev=[v for v in ev if v[2]>=top-20]; r=[]
    for i,(a,b,p) in enumerate(ev):
        if i and a-ev[i-1][1]<.12*FS and len(ev)>6: pass
        j=i
        while j+1<len(ev) and ev[j+1][1]-a<=most*FS: j+=1
        k=j-i+1; e=min(ev[j][1],a+int(most*FS)); d=(e-a)/FS
        if d<.15: continue
        r.append(dict(at=a/FS,dur=d,peak=max(v[2] for v in ev[i:j+1]),snr=max(v[2] for v in ev[i:j+1])-fl,cut=int(ev[j][1]>e),k=k,x=fade(x[a:e],.003,.05)))
    r.sort(key=lambda q:-(min(q["k"],5)*2+q["peak"]*.25+q["dur"])); return r[:n]
def loop(x,most,n=2,least=1.2):
    """an even stretch, its end melted into its beginning so that it goes round with no seam"""
    L=len(x)/FS
    if L<least+.4: return []
    e,h=env(x,.02,.06); m=min(most,L-.35-.0*L); fx=min(.6,m*.2); w=int((m+fx)*FS); st=max(1,int(.25*FS)); r=[]
    if w>len(x): w=len(x)
    for a in range(0,max(1,len(x)-w+1),st):
        s=e[a//h:max(a//h+4,(a+w)//h)]
        if len(s)<4: continue
        r.append((float(np.std(s))*1.0-float(np.median(s))*.12+max(0,np.median(s)-s.min()-18)*.15,a,float(np.median(s))))
    r.sort(); out=[]
    for sc,a,md in r:
        if any(abs(a-o["a"])<w*.6 for o in out): continue
        y=x[a:a+w].astype("float64"); f=int(fx*FS); t=np.linspace(0,np.pi/2,f); body=y[:len(y)-f].copy(); tail=y[len(y)-f:]; body[:f]=body[:f]*np.sin(t)+tail*np.cos(t)
        out.append(dict(a=a,at=a/FS,dur=len(body)/FS,peak=md,snr=99.,cut=0,even=round(sc,2),x=body.astype("float32")))
        if len(out)>=n: break
    return out
def drive(x,g):
    y=np.tanh(x*g)/np.tanh(g); return y
def level(x,target=-18.,top=-1.5,kind="S"):
    """as loud as the others where her speaker can play it; a deep one gets overtones, for the small speaker plays no bass"""
    x=x.astype("float64"); pk=np.abs(x).max()
    if pk<1e-5: return None
    x=x/pk; lost=10*np.log10((np.mean(x**2)+1e-12)/(np.mean(heard(x)**2)+1e-12)); deep=lost>7
    if deep:   # a thump: its overtones 180–700 Hz, made by bending it
        lo=sg.sosfilt(sg.butter(2,[45,320],"bp",fs=FS,output="sos"),x); lo/=np.abs(lo).max()+1e-9; bent=np.tanh(lo*5+.35)-np.tanh(.35); bent=sg.sosfilt(sg.butter(2,[150,1100],"bp",fs=FS,output="sos"),bent); x=x*.6+bent/(np.abs(bent).max()+1e-9)*.8
    x=sg.sosfilt(sg.butter(2,90,"hp",fs=FS,output="sos"),x)
    g=10**((target-loud(x))/20); y=x*g; T=10**(top/20)
    if np.abs(y).max()>T:  # a gentle limiter, 1.5 ms ahead
        n=int(.0015*FS); a=np.abs(y); from scipy.ndimage import maximum_filter1d,uniform_filter1d
        m=maximum_filter1d(a,2*n+1); q=np.minimum(1,T/np.maximum(m,1e-9)); q=uniform_filter1d(q,2*n+1); y=np.clip(y*q,-T,T)
    return y.astype("float32"),round(lost,1),round(loud(y),1)
def clipped(x): 
    p=np.abs(x).max(); return float(np.mean(np.abs(x)>=p*.999)) if p>.5 else 0.
