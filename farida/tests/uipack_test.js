"use strict";
// node uipack_test.js (build 165, Dec 30 «أي ابديت مش محتاج إن احنا نعدل النسخة بالكامل»): her page from the house. The real UiPack.java runs here over a made-up Android, with a key
// made for the test: only a bundle signed by her own key, whole, newer and made for her build is taken; one that fails twice is never used again and the APK's page comes back.
// And Nas.homeAt: at home she stays on the Wi-Fi. Prints "no errors".
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const R = path.join(__dirname, "../.."), J = path.join(R, "farida/app/src/main/java/com/claudecall/farida"), d = fs.mkdtempSync(path.join(os.tmpdir(), "ui-"));
let bad = 0, n = 0; const ok = (c, w) => { n++; if (!c) { bad++; console.log("FAIL: " + w); } };
const w = (f, s) => { f = path.join(d, f); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const env = { ...process.env, CC_KEYSTORE: path.join(d, "t.p12"), CC_KEYSTORE_PASS: "test-only-1" }, sh = (c, a, o) => cp.execFileSync(c, a, { env, stdio: ["ignore", "pipe", "pipe"], ...o }).toString();
try {
  for (const k of ["t.p12", "o.p12"]) sh("keytool", ["-genkeypair", "-alias", "claudecall", "-keyalg", "RSA", "-keysize", "2048", "-dname", "CN=t", "-keystore", path.join(d, k), "-storetype", "PKCS12", "-storepass", "test-only-1", "-keypass", "test-only-1"]);
  fs.writeFileSync(path.join(d, "cert.der"), cp.execFileSync("keytool", ["-exportcert", "-alias", "claudecall", "-keystore", path.join(d, "t.p12"), "-storepass", "test-only-1"], { stdio: ["ignore", "pipe", "ignore"] }));
  sh("python3", ["-I", "-c", `
import sys, json, hashlib, io, zipfile, os; sys.path.insert(0, sys.argv[1]); import farida_ui_pack as P
d = sys.argv[2]
def one(name, v, nm, body, ks="t.p12", said=None):
    os.environ["CC_KEYSTORE"] = os.path.join(d, ks); b = io.BytesIO(); z = zipfile.ZipFile(b, "w"); [z.writestr(k, x) for k, x in body.items()]; z.close(); b = b.getvalue(); s = hashlib.sha256(b).hexdigest()
    open(os.path.join(d, name + ".zip"), "wb").write(b); json.dump({"versionCode": v, "sha256": s, "native_min": nm, "sig": P.sign(P.said(said or v, s, nm))}, open(os.path.join(d, name + ".json"), "w"))
page = {"index.html": "new", "a/b.js": "js"}
one("good", 7, 100, page); one("alien", 8, 100, page, "o.p12"); one("renumbered", 9, 100, page, said=3); one("early", 9, 999, page); one("nobody", 9, 0, page); one("old", 5, 100, page); one("empty", 11, 100, {"x.js": "1"}); one("next", 12, 100, dict(page, **{"index.html": "next"}))
`, path.join(R, "tools"), d]);
  w("s/android/content/SharedPreferences.java", `package android.content; import java.util.*; public class SharedPreferences { public Map<String,Object> m = new HashMap<>(); public int getInt(String k, int v) { return m.containsKey(k) ? (Integer) m.get(k) : v; } public String getString(String k, String v) { return m.containsKey(k) ? (String) m.get(k) : v; } public Editor edit() { return new Editor(); }
    public class Editor { public Editor putInt(String k, int v) { m.put(k, v); return this; } public Editor putString(String k, String v) { m.put(k, v); return this; } public Editor remove(String k) { m.remove(k); return this; } public void apply() { } public boolean commit() { return true; } } }`);
  w("s/android/content/Context.java", `package android.content; import java.io.*; public class Context { public static File dir; public static SharedPreferences p = new SharedPreferences(); public File getFilesDir() { return dir; } public String getPackageName() { return "x"; } public class A { public InputStream open(String s) { return new ByteArrayInputStream("apk".getBytes()); } } public A getAssets() { return new A(); }
    public static class Rs { public int getInteger(int i) { return 5; } } public Rs getResources() { return new Rs(); } public android.content.pm.PackageManager getPackageManager() { return new android.content.pm.PackageManager(); } }`);
  w("s/android/content/pm/Signature.java", "package android.content.pm; public class Signature { public byte[] b; public byte[] toByteArray() { return b; } }");
  w("s/android/content/pm/PackageManager.java", `package android.content.pm; public class PackageManager { public static final int GET_SIGNATURES = 64; public static class I { public Signature[] signatures; } public I getPackageInfo(String p, int f) throws Exception { I i = new I(); Signature s = new Signature(); s.b = java.nio.file.Files.readAllBytes(new java.io.File(android.content.Context.dir.getParentFile(), "cert.der").toPath()); i.signatures = new Signature[] { s }; return i; } }`);
  w("s/android/util/Base64.java", "package android.util; public class Base64 { public static final int DEFAULT = 0; public static byte[] decode(String s, int f) { return java.util.Base64.getDecoder().decode(s); } }");
  w("s/org/json/JSONObject.java", `package org.json; import java.util.regex.*; public class JSONObject { String t; public JSONObject(String s) { t = s; } public int optInt(String k, int d) { Matcher m = Pattern.compile("\\"" + k + "\\": (\\\\d+)").matcher(t); return m.find() ? Integer.parseInt(m.group(1)) : d; } public String optString(String k, String d) { Matcher m = Pattern.compile("\\"" + k + "\\": \\"([^\\"]*)\\"").matcher(t); return m.find() ? m.group(1) : d; } }`);
  const nas = fs.readFileSync(path.join(J, "Nas.java"), "utf8"), homeAt = (nas.match(/static boolean homeAt\(.*\}/) || [""])[0]; ok(homeAt, "homeAt is there");
  w("s/com/claudecall/farida/Stubs.java", `package com.claudecall.farida; import android.content.*; import java.io.*; class R { static class integer { static int ui_v = 1; } } class Diag { static StringBuilder said = new StringBuilder(); static void add(String s) { said.append(s).append('\\n'); } }
class Updater { static int mine(Context c) { return 165; } static String sha256(File f) throws Exception { byte[] h = java.security.MessageDigest.getInstance("SHA-256").digest(java.nio.file.Files.readAllBytes(f.toPath())); StringBuilder b = new StringBuilder(); for (byte x : h) b.append(String.format("%02x", x)); return b.toString(); } }
class Nas { static String give; static boolean broken; static class Res { int code; byte[] body = new byte[0]; String text() { return new String(body); } } static SharedPreferences prefs(Context c) { return Context.p; } ${homeAt}
 static Res fetch(Context c, String p, int t, boolean k) throws Exception { Res r = new Res(); if (give == null) return r; r.code = 200; r.body = java.nio.file.Files.readAllBytes(new File(Context.dir.getParentFile(), give + (p.endsWith("json") ? ".json" : ".zip")).toPath()); if (broken && p.endsWith("zip")) r.body[30] ^= 1; return r; } }`);
  w("s/com/claudecall/farida/T.java", `package com.claudecall.farida; import android.content.*; import java.io.*; public class T { static Context c = new Context(); static String on() throws Exception { return new String(UiPack.open(c, "index.html").readAllBytes()); } static String look(String g) { Nas.give = g; return UiPack.look(c) ? "1" : "0"; }
public static void main(String[] a) throws Exception { Context.dir = new File(a[0], "files"); Context.dir.mkdirs(); StringBuilder o = new StringBuilder(); UiPack.pin(c); o.append(on());
 for (String g : new String[] { "alien", "renumbered", "early", "nobody", "old", null }) o.append(look(g)); Nas.broken = true; o.append(look("good")); Nas.broken = false;
 o.append(' ').append(look("good")).append(on()).append(UiPack.waits(c)); UiPack.pin(c); o.append(' ').append(on()).append(new String(UiPack.open(c, "font.woff2").readAllBytes())).append(UiPack.waits(c)).append(UiPack.now(c)).append(look("good"));
 o.append(' ').append(UiPack.strike(c, "x")); UiPack.pin(c); o.append(on()); UiPack.ok(c); o.append(UiPack.strike(c, "x")).append(UiPack.strike(c, "x")); UiPack.pin(c); o.append(on()).append(look("good")).append(UiPack.strike(c, "x"));
 o.append(' ').append(look("empty")); UiPack.pin(c); o.append(on()); o.append(' ').append(look("next")); try (FileOutputStream f = new FileOutputStream(new File(Context.dir, "ui-12.zip"), true)) { f.write(1); } UiPack.pin(c); o.append(on());
 o.append(' ').append(look("next")); UiPack.pin(c); o.append(on()).append(Context.dir.list().length);
 o.append(' ').append(Nas.homeAt("w|1", "w|1", 1000, 60_000)).append(Nas.homeAt("w|1", "w|2", 1000, 2000)).append(Nas.homeAt("w|1", "w|1", 1000, 122_000)).append(Nas.homeAt("", "", 1000, 1000)); System.out.println(o); } }`);
  const src = []; const walk = (p) => fs.readdirSync(p, { withFileTypes: true }).forEach((e) => e.isDirectory() ? walk(path.join(p, e.name)) : src.push(path.join(p, e.name))); walk(path.join(d, "s"));
  sh("javac", ["-nowarn", "-d", path.join(d, "o"), ...src, path.join(J, "UiPack.java")]);
  const out = cp.execFileSync("java", ["-cp", path.join(d, "o"), "com.claudecall.farida.T", d], { stdio: ["ignore", "pipe", "ignore"] }).toString().trim(), want = "apk0000000 1apktrue newapkfalse70 falsenewfalsetrueapk0false 1apk 1apk 1next1 truefalsefalsefalse";
  ok(out === want, "took / refused / rolled back:\n  " + out + "\n  " + want);
  const main = fs.readFileSync(path.join(J, "MainActivity.java"), "utf8");
  ok((main.match(/loadUrl\(ORIGIN/g) || []).length === 1, "her page opens in one place, open(), so the bundle is always chosen first");
  ok(!/getAssets\(\)\.open\(path\)/.test(main), "the page's files come through UiPack");
} catch (e) { bad++; console.log("FAIL: " + (e.stderr ? e.stderr.toString().slice(-900) : e.stack)); } finally { fs.rmSync(d, { recursive: true, force: true }); }
console.log(bad ? bad + " failed" : "no errors (" + n + " checks)"); process.exit(bad ? 1 : 0);
