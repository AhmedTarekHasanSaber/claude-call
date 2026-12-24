# once: picks.json + choice.py + needs.py → the project's sounds.tsv, and the library's index
import sys,os,json,pickle,re,lzma; H="/tmp/"; sys.path.insert(0,H+"sfx/tools"); import needs,choice,synth
D=H+"wt-92/farida/tools/sfx/"; P=json.load(open(H+"sfx/picks.json")); X=json.load(open(H+"sfx/cands.json"))["x"]; N={n["id"]:n for n in needs.rows()}
c=lambda s: re.sub(r"\s+"," ",str(s)).replace("\t"," ").strip(); chk=open(H+"sfx/tools/check.py").read(); i=chk.index("X={"); W=eval(chk[i+2:chk.index("}\n",i)+1]); WHAT={**{k:n["text"] for k,n in N.items()},**choice.MADE,**W}; book=json.loads((lambda s:s[s.index("{"):s.rindex("}")+1])(open(H+"wt-92/farida/app/src/main/assets/sfx/book.js").read())); L={e[0]:e for l in book.values() for e in l}
rows=[]
for k,n in N.items():
    if k in choice.SKIP or k in choice.SYN: continue
    for q,w in enumerate(choice.PICK.get(k,list(range(n["n"])))):
        nd,i=(k,w) if isinstance(w,int) else w; a=P[nd][i]; rows.append([f"{k}-{q+1}.ogg",WHAT[k],a["id"],N[nd]["kind"],N[nd]["max"],a["at"],a["dur"],int(k in choice.HIT),X[a["id"]][2],a["by"],n["kind"]])
for k,s in choice.SYN.items():
    if s:
        for q,f in enumerate(synth.MAKE[s]): rows.append([f"{k}-{q+1}.ogg",WHAT.get(k,k),f"made:{s}.{q}","L" if k in choice.LOOPS else "S","","",round(L[f"{k}-{q+1}.ogg"][1]/1000,6) if k in choice.LOOPS else "",int(k in choice.HIT),"made here (synth.py)","-","L" if k in choice.LOOPS else "S"])
odd=[r for r in rows if r[3]!=r[10]]; print(len(rows),"rows; another sort than its need:",[(r[0],r[3],r[10]) for r in odd])
key=lambda r:(r[0].rsplit("-",1)[0],int(r[0].rsplit("-",1)[1][:-4])); assert {r[0] for r in rows}==set(L),set(L)^{r[0] for r in rows}
for r in rows:
    if r[3]=="L" and not r[2].startswith("made"): assert abs(float(r[6])*1000-L[r[0]][1])<1,(r,L[r[0]])
open(D+"sounds.tsv","w").write("\n".join(["\t".join("file what id sort most at long blow title by".split())]+["\t".join(c(v) for v in r[:10]) for r in sorted(rows,key=key)])+"\n")
A=pickle.load(open(H+"sfx/src/fsd/cc0.pkl","rb")); t="\n".join("\t".join([x[0],x[1][0],",".join(x[5]) or "Other",str(x[6]),c(x[2])[:80]," ".join(c(v) for v in x[3])[:140],c(x[4])[:130],c(x[7])]) for x in sorted(A,key=lambda x:(x[5][:1],int(x[0]))))
open(D+"index.tsv.xz","wb").write(lzma.compress(t.encode(),preset=9)); print(len(A),"in the index",os.path.getsize(D+"index.tsv.xz"))
