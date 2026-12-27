"""Dec 27: one caller per conversation, only Farida's threads ring by themselves (mcp_server.call)"""
from unittest import mock
import json, os, sys, threading, unittest, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import mcp_server  # noqa: E402


class OneCallerPerChat(unittest.TestCase):
    def q(self, args, sid=""):
        sent = []
        with mock.patch.object(mcp_server.ntfy, "publish", side_effect=lambda s, q: sent.append(q) or True):
            mcp_server.call(dict({"message": "تمام", "kind": "report"}, **args), sid)
        return sent[-1]

    def test_topics_do_not_make_callers(self):
        a = self.q({"chat": "فريدة · الموبايل", "title": "الأيقونة"}); b = self.q({"chat": "فريدة · الموبايل", "title": "الخريطة"})
        self.assertEqual(a["source"], b["source"]); self.assertEqual(a["caller"], "فريدة · الموبايل"); self.assertEqual(b["title"], "الخريطة")
        self.assertNotIn("ask_first", a)

    def test_other_chats_wait_for_his_switch(self):
        a = self.q({"chat": "تعديل ملف الـ PDF", "title": "صفحة 6 و7"}); b = self.q({"chat": "تعديل ملف الـ PDF", "title": "الدوائر والألوان"})
        self.assertTrue(a["ask_first"]); self.assertEqual(a["source"], b["source"])
        self.assertTrue(self.q({"chat": "تجربة محادثة مش فريدة"})["ask_first"])   # (Dec 27: the word inside a name isn't a Farida thread)
        self.assertNotIn("ask_first", self.q({"chat": "Farida Naughty Board"}))

    def test_session_keeps_the_chat(self):
        a = self.q({"chat": "Farida - فريده", "title": "x"}, sid="abc"); b = self.q({"title": "y"}, sid="abc")
        self.assertEqual(a["source"], b["source"]); self.assertNotIn("ask_first", b)
        c, d = self.q({"title": "نسخة Acrobat"}, sid="zz1"), self.q({"title": "الملف المضغوط"}, sid="zz1")
        self.assertEqual(c["source"], d["source"]); self.assertTrue(c["ask_first"])
        self.assertTrue(self.q({"title": "مراجعة الملف"})["ask_first"])

    def test_initialize_gives_a_session(self):
        srv = mcp_server.ThreadingHTTPServer(("127.0.0.1", 0), mcp_server.H); threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            r = urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{srv.server_port}{mcp_server.PATH}", data=json.dumps(
                {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}}).encode(), headers={"Content-Type": "application/json"}))
            self.assertTrue(r.headers.get("Mcp-Session-Id")); self.assertEqual(json.load(r)["id"], 1)
            r = urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{srv.server_port}{mcp_server.PATH}", data=json.dumps(
                {"jsonrpc": "2.0", "id": 2, "method": "tools/list"}).encode(), headers={"Content-Type": "application/json", "Mcp-Session-Id": "s1"}))
            self.assertIsNone(r.headers.get("Mcp-Session-Id")); self.assertIn("chat", json.dumps(json.load(r)))
        finally: srv.shutdown()


if __name__ == "__main__": unittest.main()
