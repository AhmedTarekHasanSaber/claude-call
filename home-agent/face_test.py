"""Try the face → TV flow now, as a real face event would run it: python3 /app/face_test.py"""
import os, sys, time
sys.path.insert(0, "/app")
import agent as A

A.cam_log = lambda s: print("  ->", s, flush=True)
clips = sorted(os.listdir(A.CLIPS), key=lambda f: os.path.getmtime(os.path.join(A.CLIPS, f))) if os.path.isdir(A.CLIPS) else []
if not clips: print("no face clip in /data/clips yet"); sys.exit(1)
name = clips[-1]; print("clip:", name)
was_on = A.tv("status").startswith("on"); print("TV before:", "on" if was_on else "off")
before, playing = (A.tv("focus"), A.tv("playing")) if was_on else ("", "")
print("on screen:", before or "-", "| playing:", playing or "nothing", flush=True)
if playing: A.tv("key", "KEYCODE_MEDIA_PAUSE"); print("paused it")
if not was_on: print(A.tv("on")); time.sleep(4)
ip = open("/data/tv_ip").read().strip()
print(A.tv("clip", "http://%s:%d/%s" % (A.lan_ip(ip), A.FACE_PORT, name)), flush=True)
A.after_clip(was_on, before, playing)
time.sleep(3)
print("TV after:", A.tv("status"), "| on screen:", A.tv("focus") or "-", "| playing:", A.tv("playing") or "nothing")
