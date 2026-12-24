# python3.11 farida/tools/sfx/test_sfx.py: the table, the files and the book say the same; a sound that is found can be put in (tried in a folder of its own, with a made-up recording)
import os,sys,tempfile,shutil,unittest,json,wave,numpy as np; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import lib,pack,find,check
class Sfx(unittest.TestCase):
    def test_table_files_book(self):
        T=pack.table(); B=check.book(); F=[f for f in os.listdir(lib.PACK) if f.endswith(".ogg")]; self.assertEqual(sorted(r["file"] for r in T),sorted(F)); self.assertEqual(sorted(e[0] for l in B.values() for e in l),sorted(F)); self.assertGreater(len(T),300)
        for r in T:
            k=r["file"].rsplit("-",1)[0]; e=next(e for e in B[k] if e[0]==r["file"]); self.assertEqual(r["sort"]=="L",len(e)>2 and e[2]==1,r["file"]); self.assertTrue(r["what"] and r["title"] is not None,r["file"]); self.assertTrue(r["id"].isdigit() or r["id"].startswith("made:"),r["file"])
            if r["id"].isdigit(): self.assertEqual(lib.row(r["id"])[4],r["title"],r["file"])   # (every one of them is on the list of the free ones)
    def test_heard_again(self): L,B=check.all_odd(); self.assertLess(len(B),4,B)
    def test_find(self):
        for w in (["knock"],["wind"],["cricket"],["car","horn"]): self.assertGreater(len(lib.find(w)),2,w)
        self.assertTrue(all("Bird" in x[2] for x in lib.find(["song"],"Bird"))); self.assertFalse([x for x in lib.find(["bell"],no=["church"]) if "church" in x[4].lower()])
    def test_take(self):
        d=tempfile.mkdtemp(); old=lib.WORK,lib.PACK,lib.TABLE
        try:
            lib.WORK,lib.PACK=d+"/work",d+"/sfx"; shutil.copytree(old[1],lib.PACK); shutil.copy(old[2],d+"/t.tsv"); lib.TABLE=d+"/t.tsv"; os.makedirs(lib.WORK+"/wav"); fs=44100; rng=np.random.default_rng(3); i=lib.load()[0][0]; t=np.arange(fs*9)/fs; x=rng.normal(0,.0005,fs*9)
            for a in (1.2,1.7,2.2,5.): n=int(a*fs); m=int(.3*fs); x[n:n+m]+=.5*np.sin(2*np.pi*600*t[:m])*np.exp(-t[:m]*14)
            def wav(y): w=wave.open(f"{lib.WORK}/wav/{i}.wav","wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(fs); w.writeframes((np.clip(y,-1,1)*32767).astype("<i2").tobytes()); w.close()
            wav(x); r=find.take(i,"newknock","a made-up knock","S",1.5,True); B=check.book(); self.assertEqual(r["file"],"newknock-1.ogg"); e=B["newknock"][0]; self.assertTrue(80<e[1]<1600,e); self.assertFalse(check.odd(e,check.snd(e[0])))
            with self.assertRaises(SystemExit): find.take(i,"newknock","again")
            wav(rng.normal(0,.12,fs*9)*(1+.1*np.sin(t))); r=find.take(i,"newwind","a made-up wind","L",4); e=check.book()["newwind"][0]; self.assertEqual(e[2],1); x=check.snd(e[0]); self.assertLess(abs(len(x)/check.FS*1000-e[1]-200),45); self.assertFalse(check.odd(e,x)); self.assertEqual(len(pack.table()),2+sum(1 for f in os.listdir(old[1]) if f.endswith(".ogg")))
            with self.assertRaises(SystemExit): find.take(i,"Bad Name","x")
        finally: lib.WORK,lib.PACK,lib.TABLE=old; shutil.rmtree(d)
if __name__=="__main__": unittest.main()
