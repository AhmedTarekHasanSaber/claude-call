"""Try the face → TV flow now, as real face events would run it: python3 /app/face_test.py [N | clip.mp4 ...]
N = how many of the newest clips at once (like several cameras firing together), default 1.
Or name the clips in /data/clips: ones that overlap in time (their .json «start») play together on a split screen."""
import os, sys, time
sys.path.insert(0, "/app")
import agent as A

A.cam_log = lambda s: print("  ->", s, flush=True)
named = [a for a in sys.argv[1:] if not a.isdigit()]
n = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 1
clips = sorted((f for f in os.listdir(A.CLIPS) if f.endswith(".mp4") and not f.startswith(("mix-", "rng-"))),
               key=lambda f: os.path.getmtime(os.path.join(A.CLIPS, f))) if os.path.isdir(A.CLIPS) else []
if named:
    missing = [c for c in named if not os.path.exists(os.path.join(A.CLIPS, c))]
    if missing: print("not in /data/clips:", ", ".join(missing)); sys.exit(1)
    pick = named
else:
    if not clips: print("no face clip in /data/clips yet"); sys.exit(1)
    pick = (clips[-n:] if len(clips) >= n else (clips * n)[:n])
print("clips:", ", ".join(pick))
for c in pick:
    s0, e0, cam = A.clip_meta(c)
    print(f"  {c}: {cam or '?'} {time.strftime('%H:%M:%S', time.localtime(s0))} → {time.strftime('%H:%M:%S', time.localtime(e0))}")
print("TV before:", A.tv("status"), "| on screen:", A.tv("focus") or "-", "| playing:", A.tv("playing") or "nothing", flush=True)
A.clip_q.extend(pick)
A.clip_round()
time.sleep(3)
print("TV after:", A.tv("status"), "| on screen:", A.tv("focus") or "-", "| playing:", A.tv("playing") or "nothing")
