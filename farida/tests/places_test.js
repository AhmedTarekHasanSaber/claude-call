// node farida/tests/places_test.js: build 147, he reaches one of his places or leaves it (Dec 28 «لما اوصل لكل مكان من الاماكن اللي انا عارفها ديت يقول لهم ان انا وصلت له او مشيت منه»).
// HisPlaces.java's own look / in / see, run on a made-up day (made-up points, a made-up clock): what the house is told, and what it must never be told. Needs a JDK. «no errors (N checks)»
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const src = fs.readFileSync(path.join(__dirname, "../app/src/main/java/com/claudecall/farida/HisPlaces.java"), "utf8");
const fn = (head) => { const i = src.indexOf(head); if (i < 0) throw new Error("no " + head); let d = 0; for (let k = src.indexOf("{", i); ; k++) { if (src[k] === "{") d++; else if (src[k] === "}" && !--d) return src.slice(i, k + 1); } };
const body = [fn("private static long look("), fn("static String in("), fn("static String near("), fn("private static void see(")].join("\n").replace(/System\.currentTimeMillis\(\)/g, "T");
const code = `import java.util.*;
public class PlacesDay {
  static long T = 1000000000L; static long lookAt, fixAsked, candAt, insideAt, waitAt; static String cand = "", wait = ""; static Location last; static Map<String,String> P = new HashMap<>(); static List<String> told = new ArrayList<>();
  static class Context {} static class Location { double a, o; float acc = 20, sp = -1; long t; double getLatitude() { return a; } double getLongitude() { return o; } float getAccuracy() { return acc; } boolean hasSpeed() { return sp >= 0; } float getSpeed() { return sp; }
    static void distanceBetween(double a, double o, double b, double p, float[] d) { d[0] = (float) Math.hypot((a - b) * 111000, (o - p) * 111000); } }
  static class Ed { Ed putString(String k, String v) { P.put(k, v); return this; } void apply() {} } static class Pr { String getString(String k, String d) { return P.getOrDefault(k, d); } Ed edit() { return new Ed(); } } static Pr prefs(Context c) { return new Pr(); }
  static class Car { static boolean tab = true; static boolean tablet(Context c) { return tab; } static boolean on(Context c) { return !tab; } } static class Quit { static boolean closed(Context c) { return false; } }
  static class Nas { static String via = "ts"; static long viaAt; static boolean net; static Pr prefs(Context c) { return new Pr(); } static boolean onNetOf(Context c, String s) { return net; } }
  static class CarPlace { static Map<String,double[]> M = new LinkedHashMap<>(); static List<String> ids(Context c) { return new ArrayList<>(M.keySet()); } static double[] at(Context c, String k) { return M.get(k); } static Location now(Context c) { return null; } }
  static boolean may(Context c) { return true; } static void leaveOn(Context c) {} static long age(Location l) { return l == null ? Long.MAX_VALUE : T - l.t; } static void send(Context c) { if (!wait.isEmpty()) { told.add(wait); wait = ""; } }
  static final Map<String,double[]> WAY = new HashMap<>(); static final ArrayList<Map<String,Float>> TRAIL = new ArrayList<>(); static Location prev; static long prevAt; static float path;
  static void drive(double to, double kmh) { for (double st = kmh / 3.6 * 30; Math.abs(to - x) > 1; ) { x += Math.signum(to - x) * Math.min(st, Math.abs(to - x)); sp = (float) (kmh / 3.6); tick(30000); look(C); } sp = 0; }   // on the road, a look each half minute
  static double x; static boolean sky = true; static float sp = 0, acc = 20; static int asks; static long pend;
  static void ask(Context c, long now) { if (now - fixAsked < 25000) return; fixAsked = now; asks++; pend = now + 8000; }   // the satellites answer 8 s later, if there is a sky
  static Context C = new Context();
  static void tick(long ms) { for (long e = T + ms; T < e; ) { T += 1000; if (pend > 0 && T >= pend) { pend = 0; if (sky) { last = new Location(); last.a = 10 + x / 111000; last.o = 20; last.t = T; last.sp = sp; last.acc = acc; } } } }
  static void awake(int min) { for (long e = T + min * 60000L; T < e; ) tick(Math.max(15000, look(C))); }              // her screen on
  static void bag(int min) { for (long e = T + min * 60000L; T < e; ) { tick(240000); look(C); tick(35000); look(C); } }  // in his bag: two looks each four minutes
  static void fresh(String at) { P.clear(); if (!at.isEmpty()) P.put("hisAt", at); told.clear(); cand = ""; last = null; WAY.clear(); TRAIL.clear(); prev = null; path = 0; x = 5000; sky = true; sp = 0; acc = 20; Nas.via = "ts"; Nas.viaAt = 0; Nas.net = false; T += 9999999; asks = 0; Car.tab = true; }
  static int n, bad; static void is(String want, String what) { n++; String g = String.join(",", told); if (!g.equals(want)) { bad++; System.out.println("FAIL " + what + ": " + g + " instead of " + want); } }
  ${body}
  public static void main(String[] z) {
    CarPlace.M.put("home", new double[]{10, 20}); CarPlace.M.put("work", new double[]{10 + 10000 / 111000.0, 20}); CarPlace.M.put("p12ab", new double[]{10 + 20000 / 111000.0, 20});
    fresh(""); x = 10050; awake(6); is("", "the first time she knows is no news"); x = 5000; sp = 15; awake(5); is("leave work,near home", "he left his work, and is 5 km from home");
    fresh("out"); x = 10050; awake(8); is("arrive work", "he reached his work"); sky = false; awake(60); is("arrive work", "indoors all day: nothing more"); sky = true; x = 10330; awake(10); is("arrive work", "a fix that wanders is not leaving"); x = 12000; awake(6); is("arrive work,leave work", "and then he left");
    fresh("out"); x = 20010; awake(6); is("arrive p12ab", "a place of his own name");
    fresh("out"); x = 10050; sp = 14; awake(2); x = 13000; awake(5); is("", "driving past");
    fresh("out"); x = 10100; tick(240000); look(C); tick(35000); look(C); x = 14000; bag(20); is("", "in his bag, slow past his work: seen once at its door is not arriving");
    fresh("out"); x = 10050; tick(240000); look(C); tick(35000); look(C); sky = false; bag(15); is("arrive work", "in his bag, he went in: no satellite indoors");
    fresh("out"); x = 10050; bag(15); x = 5000; bag(20); is("arrive work,leave work,near home", "in his bag, there and away");
    fresh("out"); Nas.via = "lan"; x = 40; for (int i = 0; i < 12; i++) { Nas.viaAt = T; awake(1); } is("arrive home", "the house's Wi-Fi"); int a = asks; Nas.net = true; Nas.via = ""; bag(400); if (asks != a) { bad++; System.out.println("FAIL asleep on the house's Wi-Fi she asked the satellites " + (asks - a)); } n++; is("arrive home", "a night at home");
    Nas.net = false; Nas.via = "ts"; Nas.viaAt = T; x = 4000; awake(6); is("arrive home,leave home", "he went out");
    fresh("out"); Nas.via = "lan"; Nas.net = true; x = 10050; for (int i = 0; i < 12; i++) { Nas.viaAt = T; awake(1); } is("arrive work", "his work's Wi-Fi with the house's numbers is not home");
    fresh("work"); x = 40; awake(6); is("arrive home", "straight from one place into another: only where he is");
    fresh("work"); x = 10000; awake(4); drive(6000, 50); is("leave work", "on the road, still far from home"); drive(4000, 50); is("leave work,near home", "5 km before home"); drive(300, 50); is("leave work,near home", "said once"); x = 40; awake(6); is("leave work,near home,arrive home", "and there (the house keeps quiet then)");
    fresh("home"); x = 40; awake(4); drive(6500, 50); is("leave home,near work", "5 km before work, not before"); drive(14900, 60); is("leave home,near work", "past his work"); drive(19000, 60); is("leave home,near work,near p12ab", "on to another place");
    fresh("home"); x = 40; awake(4); drive(3000, 40); drive(1500, 40); is("leave home,near home", "a short errand: near again at 60 % of the way back, no other place");
    fresh("work"); x = 10000; awake(4); drive(7000, 50); drive(9000, 50); is("leave work,near work", "he turned back"); 
    System.out.println(bad == 0 ? "no errors (" + n + " checks)" : bad + " failed"); System.exit(bad == 0 ? 0 : 1);
  }
}`;
const d = fs.mkdtempSync(path.join(os.tmpdir(), "places-")); fs.writeFileSync(path.join(d, "PlacesDay.java"), code);
const run = (c, a) => cp.spawnSync(c, a, { cwd: d, encoding: "utf8" }); let r = run("javac", ["-encoding", "UTF-8", "PlacesDay.java"]); if (r.status === 0) r = run("java", ["-cp", ".", "PlacesDay"]);
let priv = 0; for (const m of src.matchAll(/Diag\.add\(([^;]*)\);/g)) if (/getLat|getLon|\bk\b|p\[1\]|\bat\b/.test(m[1])) { priv++; console.log("FAIL a report line tells where: " + m[0]); }
process.stdout.write((r.stdout || "") + (r.status ? (r.stderr || "").split("\n").filter((l) => !/Picked up/.test(l)).slice(0, 20).join("\n") : "")); fs.rmSync(d, { recursive: true }); process.exit(r.status || priv ? 1 : 0);
