"""A stand-in for the house (the NAS's LAN door, port 8973) for the emulator check: made-up key and data, nothing real. Run: house.py <folder> <repo>
<folder>/dist/ = what /dist/ serves; <folder>/q.json = the calls waiting (/cc/out/q); <folder>/hits.log = what the phone asked for."""
import http.server, json, os, re, sys, time, urllib.parse
D, REPO = sys.argv[1], sys.argv[2]
class H(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    def log_message(self, *a): pass
    def note(self, code):
        with open(os.path.join(D, "hits.log"), "a") as f: f.write(f"{time.time():.1f} {self.client_address[0]} {self.command} {urllib.parse.urlparse(self.path).path} {code}\n")
    def out(self, code, b, ct="application/json", extra=None):
        self.note(code); self.send_response(code); self.send_header("Content-Type", ct); self.send_header("Content-Length", str(len(b)))
        for k, v in (extra or {}).items(): self.send_header(k, v)
        self.end_headers(); self.wfile.write(b)
    def file(self, p, extra=None):
        b = open(p, "rb").read(); r = re.match(r"bytes=(\d+)-$", self.headers.get("Range") or "")
        if r and 0 < int(r[1]) < len(b): n = int(r[1]); return self.out(206, b[n:], "application/octet-stream", {"Content-Range": f"bytes {n}-{len(b)-1}/{len(b)}", **(extra or {})})
        if r and int(r[1]) >= len(b): return self.out(416, b"")
        self.out(200, b, "application/octet-stream", extra)
    def do_GET(self):
        p = urllib.parse.urlparse(self.path).path
        try: a = json.load(open(os.path.join(D, "get.json"))).get(p)   # (the same for what is asked with GET)
        except Exception: a = None
        if a: return self.out(a[0], json.dumps(a[1]).encode())
        if p == "/cc/ping": return self.out(200, b'{"ok": true, "agent": "check", "ts": ""}')
        if p == "/cc/out/q":
            try: items = json.load(open(os.path.join(D, "q.json")))
            except Exception: items = []
            return self.out(200, json.dumps({"items": items}).encode())
        for pre, root in (("/dist/", os.path.join(D, "dist")), ("/cc/", os.path.join(REPO, "web"))):
            if p.startswith(pre):
                f = os.path.realpath(os.path.join(root, p[len(pre):]))
                if f.startswith(os.path.realpath(root) + os.sep) and os.path.isfile(f): return self.file(f)
        if p.startswith("/ntfy/"): time.sleep(20); return self.out(200, b"")
        if p == "/farida/home.json":   # (the home's tablet: who she is, and the newest build the house has)
            try: return self.out(200, open(os.path.join(D, "home.json"), "rb").read())
            except OSError: return self.out(404, b"{}")
        if p == "/farida/app.apk" and os.path.isfile(os.path.join(D, "dist", "farida.apk")):
            import hashlib; b = open(os.path.join(D, "dist", "farida.apk"), "rb").read(); return self.file(os.path.join(D, "dist", "farida.apk"), {"X-Sha256": hashlib.sha256(b).hexdigest()})
        if p == "/board/v.json": return self.out(200, b'{"v": "1", "stars": {}, "kids": []}')
        self.out(404, b"{}")
    def do_POST(self):
        b = self.rfile.read(int(self.headers.get("Content-Length") or 0)); p = urllib.parse.urlparse(self.path).path
        try: a = json.load(open(os.path.join(D, "post.json"))).get(p)   # {"/board/pair": [200, {...}]} = what this house answers, as the check asks
        except Exception: a = None
        if a:
            with open(os.path.join(D, "posts.log"), "a") as f: f.write(p + " " + re.sub(r"[0-9a-f]{64}", "<key>", b.decode("utf-8", "replace"))[:300] + "\n")
            return self.out(a[0], json.dumps(a[1]).encode())
        self.out(200, b'{"ok": true, "on": true}')
http.server.ThreadingHTTPServer(("0.0.0.0", 8973), H).serve_forever()
