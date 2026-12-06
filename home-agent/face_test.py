"""Try the face → TV flow now, as real face events would run it: python3 /app/face_test.py [N]
N = how many clips at once (like several cameras firing together), default 1."""
import os, sys, time
sys.path.insert(0, "/app")
import agent as A

A.cam_log = lambda s: print("  ->", s, flush=True)
n = int(sys.argv[1]) if len(sys.argv) > 1 else 1
clips = sorted(os.listdir(A.CLIPS), key=lambda f: os.path.getmtime(os.path.join(A.CLIPS, f))) if os.path.isdir(A.CLIPS) else []
if not clips: print("no face clip in /data/clips yet"); sys.exit(1)
pick = (clips[-n:] if len(clips) >= n else (clips * n)[:n])
print("clips:", ", ".join(pick))
print("TV before:", A.tv("status"), "| on screen:", A.tv("focus") or "-", "| playing:", A.tv("playing") or "nothing", flush=True)
A.clip_q.extend(pick)
A.clip_round()
time.sleep(3)
print("TV after:", A.tv("status"), "| on screen:", A.tv("focus") or "-", "| playing:", A.tv("playing") or "nothing")
