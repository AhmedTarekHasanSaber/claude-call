"""Shared HMAC signing between the phone app and the home agent.

Every command from the phone and every answer to a home question carries
sig = HMAC-SHA256(secret, f"{id}|{ts}|{text}") in hex. Without the secret
(which only the phone and the NAS know) nobody can make the NAS do anything,
even if they learn the ntfy channel name.
"""
import hashlib, hmac, json, os, time

SECRET = os.environ.get("CLAUDE_CALL_HOME_SECRET", "")
MAX_AGE = 10 * 60  # seconds

def sign(msg_id: str, ts: int, text: str) -> str:
    return hmac.new(SECRET.encode(), f"{msg_id}|{ts}|{text}".encode(), hashlib.sha256).hexdigest()

_seen = {}

def verify(obj: dict, text_field: str) -> bool:
    """True only for a correctly signed, fresh, never-seen message."""
    if not SECRET:
        return False
    try:
        mid, ts, text, sig = obj["id"], int(obj["ts"]), obj[text_field], obj["sig"]
    except (KeyError, ValueError, TypeError):
        return False
    now = time.time()
    if abs(now - ts / 1000) > MAX_AGE or mid in _seen:
        return False
    if not hmac.compare_digest(sign(mid, ts, text), str(sig)):
        return False
    _seen[mid] = now
    for k in [k for k, t in _seen.items() if now - t > 2 * MAX_AGE]:
        del _seen[k]
    return True
