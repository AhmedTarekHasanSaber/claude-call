# the box of ready sounds: every recording that was fetched, its best piece cut, as loud as the others on a tablet's speaker, small (Ogg/Opus), by what it is
#   python3.11 box.py OUTDIR    → OUTDIR/<what>/<freesound id>.ogg and OUTDIR/BOX.tsv (what else is on it, its title, who made it, how long). Goes on where it stopped.
import sys,os,json,pickle,subprocess,re,numpy as np; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import cut
from concurrent.futures import ThreadPoolExecutor
R=os.environ.get("SFX_HOME","/tmp/sfx").rstrip("/")+"/"; out=sys.argv[1]; I={r[0]:r for r in pickle.load(open(R+"src/fsd/cc0.pkl","rb"))}; names=sorted(f[:-4] for f in os.listdir(R+"wav") if f.endswith(".wav"))
def one(i):
    r=I.get(i); lab=re.sub(r"[^a-z0-9]+","-",(r[5][0] if r and r[5] else "other").lower()).strip("-"); f=f"{out}/{lab}/{i}.ogg"
    if not os.path.exists(f):
        try: x=cut.load(f"{R}wav/{i}.wav")
        except Exception as e: return (lab,i,0,str(e)[:60])
        p=cut.single(x,7.5,1) or cut.several(x,7.5,1); y=p[0]["x"] if p else x[:int(7.5*cut.FS)]; v=cut.level(y)
        if v is None: return (lab,i,0,"silent")
        os.makedirs(os.path.dirname(f),exist_ok=True); q=subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(cut.FS),"-ac","1","-i","-","-ar","48000","-c:a","libopus","-b:a","40k","-application","audio","-map_metadata","-1","-fflags","+bitexact","-flags","+bitexact",f],input=np.asarray(v[0],"<f4").tobytes(),capture_output=True)
        if q.returncode: return (lab,i,0,q.stderr[-60:].decode("utf8","replace"))
    d=subprocess.run(["ffprobe","-v","error","-show_entries","format=duration","-of","csv=p=0",f],capture_output=True,text=True).stdout.strip(); return (lab,i,float(d or 0),"")
with ThreadPoolExecutor(int(os.environ.get("BOX_TH","2"))) as ex:
    res=[]; 
    for k,r in enumerate(ex.map(one,names)):
        res.append(r)
        if k%200==0: print(k,"of",len(names),flush=True)
with open(out+"/BOX.tsv","w") as h:
    h.write("file\tseconds\twhat\ttitle\ttags\tby (freesound.org, CC0)\n")
    for lab,i,d,e in sorted(res):
        r=I.get(i)
        if d: h.write("\t".join([f"{lab}/{i}.ogg",f"{d:.2f}",",".join(r[5]),r[2].replace("\t"," "),",".join(r[3])[:200],r[7]])+"\n")
bad=[r for r in res if not r[2]]; print(len(res)-len(bad),"in the box,",len(bad),"left out",[b[1:] for b in bad[:5]],round(sum(os.path.getsize(os.path.join(a,f)) for a,_,l in os.walk(out) for f in l)/1e6,1),"MB")
