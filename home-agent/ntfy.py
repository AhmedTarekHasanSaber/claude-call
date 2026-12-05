"""Tiny ntfy client (stdlib only)."""
import json, os, time, urllib.request

SERVER = os.environ.get("CLAUDE_CALL_SERVER", "https://ntfy.sh").rstrip("/")
CHANNEL = os.environ.get("CLAUDE_CALL_CHANNEL", "")

def publish(suffix: str, payload: dict, title: str = ""):
    data = json.dumps(payload, ensure_ascii=False).encode()
    req = urllib.request.Request(f"{SERVER}/{CHANNEL}-{suffix}", data=data, method="POST")
    if title:
        req.add_header("Title", title.encode("utf-8").decode("latin-1", "ignore") or "Claude")
    for attempt in range(4):
        try:
            urllib.request.urlopen(req, timeout=20).read()
            return True
        except Exception as e:
            print("publish failed:", e, flush=True)
            time.sleep(2 * (attempt + 1))
    return False

def stream(suffix: str, since: str = "1m"):
    """Yields parsed message bodies (dicts) forever, reconnecting as needed."""
    last = since
    while True:
        try:
            url = f"{SERVER}/{CHANNEL}-{suffix}/json?since={last}"
            with urllib.request.urlopen(url, timeout=90) as r:
                for line in r:
                    ev = json.loads(line)
                    if ev.get("event") != "message":
                        continue
                    last = ev["id"]
                    try:
                        yield json.loads(ev.get("message", ""))
                    except ValueError:
                        continue
        except Exception as e:
            print("stream", suffix, "reconnecting:", e, flush=True)
            time.sleep(5)

def wait_answer(qid: str, timeout: int, since=None):
    """Polls <channel>-a for the answer with this id. Returns the dict or None."""
    since = since or int(time.time()) - 2
    end = time.time() + timeout
    while time.time() < end:
        try:
            raw = urllib.request.urlopen(f"{SERVER}/{CHANNEL}-a/json?poll=1&since={since}", timeout=20).read().decode()
            for line in raw.splitlines():
                ev = json.loads(line)
                if ev.get("event") != "message":
                    continue
                try:
                    a = json.loads(ev.get("message", ""))
                except ValueError:
                    continue
                if a.get("id") == qid:
                    return a
        except Exception:
            pass
        time.sleep(2)
    return None
