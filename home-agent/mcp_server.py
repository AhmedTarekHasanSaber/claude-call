"""«Claude Call» as an MCP connector: lets any Claude chat (claude.ai, the apps, Cowork) ring the owner's phone.

Streamable HTTP, JSON responses only, stdlib only. Listens on 127.0.0.1 (MCP_PORT, default 8972) at
/mcp/<token>; the token comes from the home secret, so only someone with the full URL can ring the phone.
Expose it like the Yasmina connector (e.g. tailscale funnel) and add the URL in claude.ai → Connectors.
The full URL is written to /data/mcp_url.txt (the NAS only).
"""
import hashlib, hmac, json, os, re, subprocess, threading, time, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import ntfy

PORT = int(os.environ.get("MCP_PORT", "8972"))
TOKEN = hmac.new(os.environ.get("CLAUDE_CALL_HOME_SECRET", "").encode(), b"mcp-connector", hashlib.sha256).hexdigest()[:32]
PATH = "/mcp/" + TOKEN
WAIT = int(os.environ.get("MCP_WAIT_SECONDS", "100"))   # a tool call can't hang forever: after this, use get_answer

# Dec 28 (he said of the «Allow once» cards «بتعطلني و بتضيع وقتي»): `house` looks AND changes, so Claude's apps must treat every use of it as a change.
# `house_look` is the looking alone, and says so (readOnlyHint). The mark is a promise: an action is here only if NO path through it changes, sends, starts
# or asks anything of a device. Left out though they sound like looking: state (may start a Claude job for the speaker, learns new tags, asks the desk and
# the TV), farida logs / ping (adb and knocks on the tablet), farida board (turns the week), farida voices / apps / meet, disk (a throwaway root
# container), brain, whasync, tailscale, tvprobe, lgtv. What isn't on the lists is refused in `house_look` itself.
LOOKS = ("log", "diag", "usage", "net", "line", "events", "calls", "names", "farida")
LOOK_FARIDA = re.compile(r"state|events|net|mind|ears|ears hits|ears log|map|car|car net|car stats(?: [0-9]{1,4})?|stats(?: [a-z0-9-]{1,24}(?: [0-9]{1,3})?)?|tv|devices|faces|birthdays|marks(?: [0-9]{1,2})?|talks(?: [0-9]{1,2}(?: [0-9]{1,2})?)?|talks find [^\n]+")

TOOLS = [
    {"name": "call_phone",
     "description": "Ring the owner's phone (his Claude Call app) and talk to him: he hears it as a voice call in Egyptian Arabic "
                    "and can answer by voice or by tapping an option. Use it for every question, decision, approval or "
                    "important result: it is his rule that every Claude conversation reaches him on the phone. "
                    "Write `message` as short spoken Egyptian Arabic (no markdown, links or emoji). "
                    "kind=decision waits for his answer (up to ~100 s; if he hasn't answered yet, call get_answer later); "
                    "kind=report only tells him and returns at once.",
     "inputSchema": {"type": "object", "properties": {
         "message": {"type": "string", "description": "What to tell or ask him, short, Egyptian Arabic."},
         "options": {"type": "array", "items": {"type": "string"}, "description": "Optional answer choices (2-4), Egyptian Arabic."},
         "kind": {"type": "string", "enum": ["decision", "report"], "description": "decision = needs his answer, report = just tell him."},
         "chat": {"type": "string", "description": "THIS conversation's fixed name, the SAME on every call from this chat (its title, e.g. «فريدة · الموبايل»). "
                  "All calls from one chat are one caller on his phone, which he can switch off as a whole; never put the call's topic here."},
         "title": {"type": "string", "description": "This call's topic in 2-4 words (e.g. «الـ CV»), shown under «فريدة» on his screen."}},
         "required": ["message"]}},
    {"name": "desk",
     "description": "Move or check the owner's office desk (sit/stand desk at work) right away, through the NAS. "
                    "action: up = ARRIVING (raise), down = AWAY (lower), work = WORKING, height = a height in cm (68-133, give cm), "
                    "stop, status. For «raise it 5 cm» call status first and add to the current height. "
                    "Returns when the desk stops, with its height. The owner asked for this: no extra confirmation needed.",
     "inputSchema": {"type": "object", "properties": {
         "action": {"type": "string", "enum": ["up", "down", "work", "height", "stop", "status"]},
         "cm": {"type": "number", "description": "Target height in cm, with action=height only."}},
         "required": ["action"]}},
    {"name": "house_look",
     "description": "ONLY LOOK at the house: changes nothing, sends nothing, asks nothing of the house's devices; reads what the NAS already holds. Use it instead of `house` whenever you only look. "
                    "action: log = the NAS's latest camera / clip / TV-wake lines; diag = the NAS's own lines of the last hours (lines = how many, default 120; probe = a one-time probe's name for its whole answer); "
                    "usage = internet use per device; net = devices on the home network; line = the internet line's cuts and ping; events = the house logbook (2 days); calls = the last 6 calls' logs; names = every device's name by MAC; "
                    "farida = «فريدة» on the tablet, name = state (default) | events | net | mind | ears | ears hits | ears log | map | car | faces | birthdays | marks [n] | talks [n [skip]] | talks find <word>. "
                    "Anything else is refused here: use `house` (state, disk, farida logs / fetch / install / reload … are there).",
     "annotations": {"title": "House (look only)", "readOnlyHint": True, "destructiveHint": False, "idempotentHint": True, "openWorldHint": False},
     "inputSchema": {"type": "object", "properties": {
         "action": {"type": "string", "enum": list(LOOKS)},
         "name": {"type": "string", "description": "farida only: what to look at (state when left out)"},
         "probe": {"type": "string", "description": "diag only: a one-time probe's name"},
         "lines": {"type": "number", "description": "diag only: how many lines"}},
         "required": ["action"], "additionalProperties": False}},
    {"name": "house",
     "description": "Only looking (log, diag, usage, net, line, events, calls, names, farida state / talks / ears log …)? Use `house_look`: it needs no approval card where read-only tools don't. "
                    "Check that house actions really worked, and run one to test it (the owner asked Claude to verify every action "
                    "and fix what fails). action: log = the NAS's latest camera/TV/clip/desk lines; state = devices state; "
                    "clips_tv = play the last event clip on the TV now and wait (up to ~2.5 min) for whether it really played; "
                    "live_tv = REFUSED (his rule: the live view on the TV is never a test; he opens it from his app or the TV); "
                    "disk = who reads / writes the NAS's disks, measured for 30 s (read-only); "
                    "usage = internet use per device (today / yesterday / month from the 15th, by plain names, the month's plan); "
                    "net = devices on the home network now; tvprobe = read-only look at the LG TV (NetCast): its IP, which ports answer, UPnP/DLNA it advertises, and whether the legacy UDAP control API responds (mac may be an IP override); sends nothing that changes the TV; lgtv = drive the LG TV over DLNA (name = probe | state | stop | pause | resume | vol N | play <http url> | clip, which pushes the last camera clip); line = the internet line's cuts and ping; events = the house logbook (2 days); calls = the last 6 calls' logs (audio, timeline, issues); brain = TarekAIBrain on the NAS vs the Dynabook (files, units, processes; read-only); swap = turn off the swap on the small system NVMe now (he asked; zram stays); whasync = how its job is set (read-only); diag = the NAS's own lines of the last hours (minutes = how many lines, default 120; also action log with mac «diag»); cam_code = save a camera's verification code the owner gave, on the NAS only (mac = «<camera name or serial>:<code>»), for the direct camera relay; "
                    "pause = cut a device's internet (mac, minutes; 0 = until resumed); resume = give it back (mac); "
                    "names = every device's name by MAC (his own names first) and what his «Home Network Devices» sheet had at its last sync; "
                    "rename = give a device a name (mac, name; by = sheet when the name comes from the sheet): kept by MAC on the NAS, put on the router, its history stays; "
                    "fields = set a device's other sheet columns (mac; name = JSON {ip, type, decision, issue}; by = sheet when they come from his sheet); "
                    "farida = «فريدة» on the tablet: name state (paired?, last seen, her build on the tablet / on the NAS, weather time, the tablet as the NAS's installer knows it: address, model, build on it, what it waits for, the setup steps' answers, device owner), pair (forget the paired tablet so the next one that asks pairs), tablet <ip|mac> (which device is the tablet; - = find it by its name again) or install (look for the tablet now on the NAS's USB and the Wi-Fi over adb and put her newest build on it; the NAS also does this by itself), logs (her app's lines over adb, else her own reports: page errors, WebView, device), reload (her page again through her own channel, works out of the house over Tailscale) or restart (her whole app: adb at home, else her own channel); mind (her memory: counts per person, digests, what waits; no names or words), digest (turn what waits into memory now), events (the cameras' person moments she shows: counts only; «events off|on» = the kill switch), ears (her name-hearing container on the NAS; «ears start» starts it now, «ears restart» makes it again even while it runs, «ears log» what docker says about it and its last lines); state also has page_errors, webview, owner_app, home_app, device (net, battery, charging), ctl; "
                    "sheet_seen = after syncing the sheet, what it holds now (name = a JSON object {MAC: {name, ip, type, decision, issue}}, optional \"_opts\": its dropdown options {type: [...], decision: [...]}).",
     "inputSchema": {"type": "object", "properties": {"action": {"type": "string", "enum": ["log", "state", "clips_tv", "live_tv", "disk", "usage", "net", "tvprobe", "lgtv", "line", "events", "calls", "brain", "swap", "tailscale", "whasync", "pause", "resume", "cam_code", "diag", "names", "rename", "sheet_seen", "fields", "farida"]},
                                                      "name": {"type": "string", "description": "rename: the new name; fields: JSON {ip, type, decision, issue}; sheet_seen: JSON {MAC: {name, ip, type, decision, issue}}"},
                                                      "by": {"type": "string", "description": "rename: sheet when the name came from his sheet"},
                                                      "mac": {"type": "string", "description": "pause / resume: the device's MAC (from net or usage)"},
                                                      "minutes": {"type": "number", "description": "pause: how long; 0 = until resumed"}},
                     "required": ["action"]}},
    {"name": "get_answer",
     "description": "Get the owner's answer to an earlier call_phone decision by its call id (waits up to ~100 s).",
     "inputSchema": {"type": "object", "properties": {"call_id": {"type": "string"}}, "required": ["call_id"]}},
]

def _text(s, error=False):
    return {"content": [{"type": "text", "text": s}], "isError": error}

def _answer_text(a):
    ans = a.get("answer", "")
    if ans == "__declined__": return "رفض المكالمة (مشغول دلوقتي). جرّب تاني بعدين أو كمّل من غير رده لو ينفع."
    if ans == "__blocked__": return "التليفون مانع المكالمات من البرنامج ده دلوقتي (وضع الطيران أو قاعدة). ماتتصلش تاني دلوقتي."
    return f"رده: «{ans}»" + (f" (decision: {a.get('decision')})" if a.get("decision") else "")

# Dec 27 (he said «بيجيلي مكالمات كتيره اوي من نفس ال chat conversation. المفروض اللي يكلمني فريده فقط … كل محادثه ليها متصل واحد فقط مش
# كل قرار بحد منفصل. بحيث اعملها بلوك لو عايز»): the caller is the CONVERSATION, never the call's topic: its fixed `chat` name, else the MCP
# session the client keeps (Mcp-Session-Id, given at initialize), else one row for them all. A chat that isn't a Farida thread rings only after
# he switches it on (`ask_first`: the phone treats it as off until it has a rule).
FARIDA_CHAT = re.compile(r"^\W*(?:فريد|farida)", re.I)   # its NAME starts with it («فريدة · …», «Farida …»); «… مش فريدة» is another chat
_SID_CHAT = {}   # MCP session → the chat name it gave (RAM only)

def chat_of(args, sid=""):
    chat = re.sub(r"\s+", " ", str(args.get("chat") or "")).strip()[:60]
    if chat and sid: _SID_CHAT[sid] = chat
    if not chat and sid: chat = _SID_CHAT.get(sid, "")
    key = ("c:" + chat.lower()) if chat else ("s:" + sid[:16]) if sid else "c:claude"
    return chat, "claude-chat:" + key

def call(args, sid=""):
    msg = str(args.get("message", "")).strip()
    if not msg: return _text("message is empty", True)
    kind = args.get("kind") or ("decision" if args.get("options") else "report")
    title = str(args.get("title") or "").strip()[:60]
    chat, source = chat_of(args, sid)
    farida = bool(FARIDA_CHAT.search(chat or title))
    qid = "mcp-" + uuid.uuid4().hex[:16]
    q = {"id": qid, "title": title or "Claude", "caller": chat or ("محادثة Claude" if not farida else "فريدة"), "chat": chat, "source": source, "app": "claude",
         "question": msg[:1500], "options": [str(o) for o in (args.get("options") or [])][:4],
         "topic": "decision" if kind == "decision" else "report", "kind": "ask" if kind == "decision" and not args.get("options") else ""}
    if kind != "decision": q["kind"] = "report"
    if not farida: q["ask_first"] = True
    # how the caller was told apart (no names: the -diag topic goes out): by its chat name, the MCP session, or neither
    d = HOOKS.get("diag")
    if d: d(f"mcp call {qid}: caller by {'chat' if chat and args.get('chat') else 'session' if sid else 'nothing'}, " + ("Farida's" if farida else "waits for his switch"))
    sent = ntfy.publish("q", q)
    if sent == "held":   # Dec 30: the tablet is in meeting mode: his phone doesn't ring (farida_dnd.py)
        return _text("في اجتماع: التابلت على وضع الاجتماع، فموبايله مارنّش. الكلام ده هيوصله في مكالمة واحدة أول ما الاجتماع يخلص. ماتتصلش تاني دلوقتي"
                     + (f"؛ ولو لسه محتاج رده بعد الاجتماع نادِ get_answer بـ call_id «{qid}»، ولو مفيش رد اسأله تاني." if kind == "decision" else "."))
    if not sent: return _text("مقدرتش أوصل لسيرفر المكالمات. جرّب تاني بعد شوية.", True)
    if kind != "decision": return _text(f"اتصلت بيه وبلّغته. (call_id {qid})")
    a = ntfy.wait_answer(qid, WAIT)
    if not a: return _text(f"لسه مارّدش. نادِ get_answer بـ call_id «{qid}» بعد شوية، وماترنّش تاني على نفس السؤال.")
    return _text(_answer_text(a))

def get_answer(args):
    qid = str(args.get("call_id", ""))
    if not qid.startswith("mcp-"): return _text("call_id غلط", True)
    a = ntfy.wait_answer(qid, WAIT, since="2h")   # the answer may have come while nobody was asking
    return _text(_answer_text(a) if a else "لسه مارّدش.")

def desk(args):
    a = args.get("action")
    argv = {"up": ["go", "ARRIVING"], "down": ["go", "AWAY"], "work": ["go", "WORKING"], "stop": ["stop"], "status": ["status"]}.get(a)
    if a == "height":
        try: argv = ["go", str(round(float(args.get("cm")), 1))]
        except (TypeError, ValueError): return _text("height needs cm", True)
    if not argv: return _text("unknown action", True)
    r = subprocess.run(["python3", "/app/desk.py", *argv], capture_output=True, text=True, timeout=110)
    out = "\n".join(l for l in ((r.stdout or "") + (r.stderr or "")).splitlines() if not l.startswith("@")).strip()[-600:] or "المكتب مارجّعش رد"
    print("mcp desk", argv, out[:80], flush=True)
    return _text(out, r.returncode != 0)

HOOKS = {}   # filled by agent.py: house(action) -> text

def house(args):
    f = HOOKS.get("house")
    if not f: return _text("not ready", True)
    a = str(args.get("action") or "log")
    # Dec 27: a live_tv «test» popped the cameras on his TV (17:44 Cairo) and nobody owned it; any Claude chat of his may call
    # this tool without asking, so the TV's live view is never opened from here: he opens it from his app or the TV.
    if a == "live_tv":
        print("mcp house live_tv refused", flush=True)
        return _text("ممنوع: البث على التلفزيون مش للتجربة (قاعدة طارق). افتحه من التطبيق", True)
    # cam_code: «<camera name or serial>:<code>» in `mac` (also under any action, for a client holding the older tool list)
    if a == "cam_code" or str(args.get("mac") or "").startswith("cam_code:"):
        return _text(f("cam_code", str(args.get("mac") or "").replace("cam_code:", "", 1)))
    if a in ("pause", "resume"): return _text(f(a, str(args.get("mac") or ""), args.get("minutes") or 0))
    if a == "tvprobe": return _text(f(a, str(args.get("mac") or "")))   # mac optional: an IP override for the LG TV
    if a in ("lgtv", "farida"): return _text(f(a, "", 0, str(args.get("name") or "")))   # lgtv: probe|state|stop|…; farida: state|pair|tablet <ip|mac>|install
    if a in ("rename", "sheet_seen", "fields"): return _text(f(a, str(args.get("mac") or ""), 0, str(args.get("name") or ""), str(args.get("by") or "")))
    if a == "log" and str(args.get("mac") or "") == "diag": a = "diag"
    if a == "diag": return _text(f(a, "" if str(args.get("mac") or "") == "diag" else str(args.get("mac") or ""), args.get("minutes") or 0))   # mac = a probe's name: its whole answer
    return _text(f(a))

def house_look(args):
    """The looking half of `house`: only what is on LOOKS / LOOK_FARIDA gets through, whatever the client sends."""
    no = lambda why: _text(f"house_look only looks: {why}. Nothing was done. Use `house` for it.", True)
    a, name, probe = str(args.get("action") or ""), str(args.get("name") or "").strip(), str(args.get("probe") or "").strip()
    more = sorted(set(args) - {"action", "name", "probe", "lines"})   # (`house` takes cam_code out of `mac` under any action: no such door here)
    if more: return no(f"it doesn't take {', '.join(more)[:80]}")
    if a not in LOOKS: return no(f"«{a[:40]}» isn't one of its actions")
    if name and a != "farida": return no("name goes with farida only")
    if a == "farida" and not LOOK_FARIDA.fullmatch(name or "state"): return no(f"farida «{name[:40]}» may change something")
    if (probe or args.get("lines")) and a != "diag": return no("probe and lines go with diag only")
    f = HOOKS.get("look")
    if not f: return _text("not ready", True)
    try: n = max(0, min(2000, int(args.get("lines") or 0)))
    except (TypeError, ValueError, OverflowError): return no("lines is a number")
    return _text(f(a, probe, n, (name or "state") if a == "farida" else ""))

def rpc(req, sid=""):
    m, rid = req.get("method"), req.get("id")
    if rid is None: return None   # notification
    if m == "initialize":
        res = {"protocolVersion": (req.get("params") or {}).get("protocolVersion", "2025-06-18"),
               "capabilities": {"tools": {}}, "serverInfo": {"name": "claude-call", "version": "1.0"},
               "instructions": "Use call_phone to reach the owner on his phone for any question, decision or important result. Use desk to move his office desk."}
    elif m == "ping": res = {}
    elif m == "tools/list": res = {"tools": TOOLS}
    elif m == "tools/call":
        p = req.get("params") or {}
        f = {"call_phone": call, "get_answer": get_answer, "desk": desk, "house": house, "house_look": house_look}.get(p.get("name"))
        if not f: return {"jsonrpc": "2.0", "id": rid, "error": {"code": -32602, "message": "unknown tool"}}
        try: res = call(p.get("arguments") or {}, sid) if f is call else f(p.get("arguments") or {})
        except Exception as e: res = _text(f"error: {e}", True)
    else:
        return {"jsonrpc": "2.0", "id": rid, "error": {"code": -32601, "message": "method not found"}}
    return {"jsonrpc": "2.0", "id": rid, "result": res}

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def _send(self, code, body=None, sid=""):
        data = json.dumps(body, ensure_ascii=False).encode() if body is not None else b""
        self.send_response(code)
        if sid: self.send_header("Mcp-Session-Id", sid)
        if body is not None: self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data))); self.end_headers(); self.wfile.write(data)
    def _ok(self):   # behind «tailscale funnel --set-path /claude-call» the prefix may or may not be stripped
        p = self.path.split("?")[0].rstrip("/")
        return p == PATH or p == "/claude-call" + PATH
    def do_GET(self): self._send(405 if self._ok() else 404)
    def do_DELETE(self): self._send(405 if self._ok() else 404)
    def do_POST(self):
        if not self._ok(): return self._send(404)
        try: req = json.loads(self.rfile.read(int(self.headers.get("Content-Length") or 0)) or b"{}")
        except ValueError: return self._send(400, {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "parse error"}})
        sid = re.sub(r"[^\w-]", "", str(self.headers.get("Mcp-Session-Id") or ""))[:64]
        reqs = req if isinstance(req, list) else [req]
        new = "" if sid or not any(isinstance(x, dict) and x.get("method") == "initialize" for x in reqs) else uuid.uuid4().hex   # one per conversation's connection
        out = [r for r in (rpc(x, sid) for x in reqs if isinstance(x, dict)) if r]
        if not isinstance(req, list): out = out[:1]
        if not out: return self._send(202, None, new)
        return self._send(200, out if isinstance(req, list) else out[0], new)

def serve():
    if not os.environ.get("CLAUDE_CALL_HOME_SECRET"): return
    try:
        with open("/data/mcp_url.txt", "w") as f:
            f.write(f"local: http://127.0.0.1:{PORT}{PATH}\npath for the public URL: {PATH}\n")
    except OSError: pass
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), H)
    print("mcp connector on 127.0.0.1:%d" % PORT, flush=True)
    srv.serve_forever()
