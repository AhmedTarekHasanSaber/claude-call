"use strict";
// node hear_java_test.js (build 153, Dec 29 «فريده صوتها بيقطع جامد مؤخرا عالتابلت»): what waits for Whisper is counted in memory, and nothing the page calls touches the disk.
// The real lines of Hear.java (count, keep, gone, trim, queue) run here on made-up files. Prints "no errors".
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const J = fs.readFileSync(path.join(__dirname, "../app/src/main/java/com/claudecall/farida/Hear.java"), "utf8");
let bad = 0; const ok = (c, w) => { if (!c) { bad++; console.log("FAIL: " + w); } };
const body = (head) => { const i = J.indexOf(head); if (i < 0) throw new Error("no " + head); let d = 0, k = J.indexOf("{", i); for (;; k++) { if (J[k] === "{") d++; if (J[k] === "}" && !--d) return J.slice(i, k + 1); } };
for (const h of ["static String state()", "static String take()", "static void idle("]) ok(!/listFiles|queue\(\)|\.length\(\)|delete\(/.test(body(h)), h + " touches the disk");
{ const p = body("static boolean put("), i = p.indexOf("disk.execute("); ok(i > 0 && !/FileOutputStream|trim\(\)|keep\(/.test(p.slice(0, i)), "put() writes on the page's thread"); }
const d = fs.mkdtempSync(path.join(os.tmpdir(), "hear-"));
try {
  fs.writeFileSync(path.join(d, "T.java"), `import java.io.*; import java.util.*;
public class T { static File qdir; static int dropped; static final long Q_MAX = 1000; static final TreeMap<String, Long> held = new TreeMap<>(); static volatile long heldBytes;
${["private static File[] queue()", "private static void count()", "private static void keep(", "private static void gone(", "private static void trim()"].map(body).join("\n")}
static void w(String n, int k) throws Exception { File f = new File(qdir, n); try (FileOutputStream o = new FileOutputStream(f)) { o.write(new byte[k]); } }
public static void main(String[] a) throws Exception { qdir = new File(a[0], "q"); qdir.mkdirs(); w("1000_-.pcm", 300); w("1002_p1.pcm", 300); w("1001_-.pcm", 300); w("x.txt", 5000);
 count(); System.out.print(heldBytes + " "); trim(); System.out.print(queue().length + " ");
 w("1003_-.pcm", 300); keep(new File(qdir, "1003_-.pcm"), 300); keep(new File(qdir, "1003_-.pcm"), 300); System.out.print(heldBytes + " "); trim();
 StringBuilder b = new StringBuilder(); for (File f : queue()) b.append(f.getName().substring(0, 4)).append(','); System.out.print(heldBytes + " " + dropped + " " + b + " ");
 new File(qdir, "1001_-.pcm").delete(); gone(new File(qdir, "1001_-.pcm")); gone(new File(qdir, "1001_-.pcm")); System.out.print(heldBytes + " " + new File(qdir, "x.txt").exists()); } }`);
  cp.execFileSync("javac", ["-d", d, path.join(d, "T.java")], { stdio: "pipe" });
  const out = cp.execFileSync("java", ["-cp", d, "T", d], { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  ok(out === "900 3 1200 900 1 1001,1002,1003, 600 true", "count / keep / trim / gone: " + out);
} finally { fs.rmSync(d, { recursive: true, force: true }); }
console.log(bad ? bad + " failed" : "no errors"); process.exit(bad ? 1 : 0);
