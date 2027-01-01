// node farida/tests/ts_way_test.js: her way home through her own Tailscale (Jan 1, 2027, his car «لسه مش بتسمع او تتكلم»): TsWay.java as it is, against a fake control port, and what Ts.java must do with it. Needs a JDK. Prints «no errors».
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process"), J = path.join(__dirname, "../app/src/main/java/com/claudecall/farida");
const fails = []; let n = 0; const ok = (c, w) => { n++; if (!c) fails.push(w); }, rd = (f) => fs.readFileSync(path.join(J, f + ".java"), "utf8"), ts = rd("Ts"), nas = rd("Nas"), sv = rd("TsService");
const d = fs.mkdtempSync(path.join(os.tmpdir(), "farida-tsway-"));
try { cp.execFileSync("javac", ["-encoding", "UTF-8", "-d", d, path.join(J, "TsWay.java"), path.join(__dirname, "java/TsWayTest.java")], { stdio: "pipe" }); const o = cp.execFileSync("java", ["-cp", d, "com.claudecall.farida.TsWayTest"], { timeout: 60000 }).toString(); ok(/java ok/.test(o), o); }
catch (e) { ok(false, String(e.stdout || "") + String(e.stderr || e).slice(0, 800)); } finally { fs.rmSync(d, { recursive: true, force: true }); }
const at = (s, h) => { const i = s.indexOf(h); return i < 0 ? "" : s.slice(i, s.indexOf("\n    }", i)); };
ok(/if \(car\(\)\) return;/.test(at(ts, "private static void stuck(")) && /if \(car\(\)\) return;/.test(at(ts, "static void missed(")), "in the car one judge alone ends her node");
ok(/String said = tried\(\);\s*if \(said\.isEmpty\(\)\)[\s\S]*restart\(/.test(at(ts, "static void lost(")), "…and only after a real try");
ok(/String said = tried\(\);\s*if \(said\.isEmpty\(\)\) \{ reached\(\)/.test(at(ts, "private static void stuck(")), "her guard tries the house before it ends the node");
ok(/tsOwn/.test(at(ts, "private static String tried(")), "the APK's own address is tried after the kept one");
{ const n = at(ts, "static void netIs("), c = n.slice(n.indexOf("if (car())"), n.indexOf("boolean first")); ok(c && /return;/.test(c) && !/restart\(/.test(c.replace(/\/\/.*/g, "")), "on the road a new network alone never ends her node"); }
ok(!/running\(\)/.test(at(ts, "static String base(")) && /TsWay\.may\(/.test(at(ts, "static String base(")), "the way home doesn't hang on the word «Running»");
ok(!/\.openConnection\(\)/.test(nas + ts), "every request to the house goes around a proxy");
ok(/getCallingUid\(\) != android\.os\.Process\.myUid\(\)/.test(sv) && /android:name="\.TsService" android:exported="false"/.test(fs.readFileSync(path.join(J, "../../../../AndroidManifest.xml"), "utf8")), "the binder answers her alone");
console.log(fails.length ? "FAILED\n" + fails.join("\n") : `no errors (${n} checks)`); process.exit(fails.length ? 1 : 0);
