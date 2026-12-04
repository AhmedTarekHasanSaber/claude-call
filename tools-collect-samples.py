#!/usr/bin/env python3
"""Collect voice samples the phone sent to <channel>-samples (ntfy) into web/samples/.

Usage: CLAUDE_CALL_CHANNEL=cc-... python3 tools-collect-samples.py
ntfy.sh keeps attachments ~3 hours, so run it soon after the voices were played.
Only known voice names, sane sizes, and the current sample text are accepted.
"""
import json, os, struct, sys, urllib.request

VOICES = {"Puck", "Charon", "Kore", "Aoede", "Orus", "Fenrir", "Leda", "Zephyr"}
root = os.path.dirname(os.path.abspath(__file__))
server = os.environ.get("CLAUDE_CALL_SERVER", "https://ntfy.sh").rstrip("/")
channel = os.environ.get("CLAUDE_CALL_CHANNEL") or sys.exit("set CLAUDE_CALL_CHANNEL")
text = json.load(open(os.path.join(root, "web/app/config.json")))["sampleText"]
out = os.path.join(root, "web/samples")
os.makedirs(out, exist_ok=True)
idx_path = os.path.join(out, "index.json")
idx = json.load(open(idx_path)) if os.path.exists(idx_path) else {"text": text, "voices": []}
if idx.get("text") != text:
    idx = {"text": text, "voices": []}

raw = urllib.request.urlopen(f"{server}/{channel}-samples/json?poll=1&since=all", timeout=30).read().decode()
added = []
for line in raw.splitlines():
    ev = json.loads(line)
    att = ev.get("attachment") or {}
    voice = (att.get("name") or "").removesuffix(".pcm")
    if ev.get("event") != "message" or voice not in VOICES or ev.get("message") != text:
        continue
    if voice in idx["voices"] and voice not in added:
        continue
    try:
        pcm = urllib.request.urlopen(att["url"], timeout=60).read()
    except Exception as e:
        print("skip", voice, e); continue
    if not (20_000 <= len(pcm) <= 3_000_000) or len(pcm) % 2:
        print("skip", voice, "bad size", len(pcm)); continue
    wav = b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, 24000, 48000, 2, 16) \
        + b"data" + struct.pack("<I", len(pcm)) + pcm
    open(os.path.join(out, voice + ".wav"), "wb").write(wav)
    if voice not in idx["voices"]:
        idx["voices"].append(voice)
    added.append(voice)
    print(f"added {voice}: {len(pcm)/48000:.1f}s")

idx["voices"].sort()
json.dump(idx, open(idx_path, "w"), ensure_ascii=False, indent=2)
print("voices in repo:", idx["voices"])
