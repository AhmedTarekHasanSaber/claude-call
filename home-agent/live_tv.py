"""Live split screen of every camera on the TV: python3 /app/live_tv.py on | off
on: the stream runs until the TV leaves the player or LIVE_TV_MINUTES pass; a watcher in the background stops it."""
import os, subprocess, sys
sys.path.insert(0, "/app")
import agent as A

A.cam_log = lambda s: print("  ->", s, flush=True)
arg = (sys.argv[1:] or ["on"])[0]
if arg == "off":
    A.live_stop("asked"); print("off")
elif arg == "watch":
    A.live["p"] = True; A._live_watch(True)
else:
    print(A.live_start(), flush=True)
    if A.live["p"]:
        A.live["p"] = None   # ffmpeg runs on in its own session; the watcher below stops it
        subprocess.Popen([sys.executable, os.path.abspath(__file__), "watch"], start_new_session=True,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
