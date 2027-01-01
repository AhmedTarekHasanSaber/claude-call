// node farida/tests/meet_java_test.js: meeting mode on the tablet, its native half (build 85; he said Dec 23: «متعملش اي صوت تحت اي سبب / تشغل wisper و تسجل المحادثه
// بالكامل»). Three parts, all of them the app's own Java, none of them on a tablet:
//  1. java/…/MeetTest: the sound itself (not a sample lost or twice, cuts where nobody speaks, a kill anywhere, the way home to a house that falls);
//  2. java/MeetFlow on java/tablet.txt, a tablet with Android 10's own sound rules: every way his sounds may be comes back exactly, and whole meetings with a fall in their middle;
//  3. what must stay true in the files around them (the guards in the cameras, the clips, the apps, her updates…).
// Needs a JDK. MEET_TALKS=<a folder of 16 kHz WAVs of public talks> tries it on real voices too. Prints «no errors», exits 0.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process"), R = path.join(__dirname, ".."), M = path.join(R, "app/src/main"), T = path.join(__dirname, "java"), P = "java/com/claudecall/farida/";
const fails = []; let n = 0; const ok = (c, what) => { n++; if (!c) fails.push(what); };
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.replace(/(^|[\s;{}(),])\/\/.*$/, "$1")).join("\n");
const raw = (f) => fs.readFileSync(path.join(M, P, f + ".java"), "utf8"), J = (f) => code(raw(f));
const fn = (s, head) => { const i = s.indexOf(head); if (i < 0) return ""; let d = 0; for (let k = s.indexOf("{", i); k < s.length; k++) { if (s[k] === "{") d++; else if (s[k] === "}" && !--d) return s.slice(i, k + 1); } return ""; };
const man = fs.readFileSync(path.join(M, "AndroidManifest.xml"), "utf8").replace(/<!--[\s\S]*?-->/g, ""), grad = fs.readFileSync(path.join(R, "app/build.gradle"), "utf8");
const PURE = ["Ima", "Voice", "Cut", "Ranges", "MeetBook", "MeetRec", "MeetPost"], NEW = [...PURE, "Meet", "MeetService", "Hush"];
const src = {}; for (const f of [...NEW, "App", "MainActivity", "Quit", "Updater", "Apps", "Wifi", "Speak", "Nas", "Diag", "KeepReceiver", "CamsActivity", "ClipActivity"]) src[f] = J(f);
const before = (s, a, b) => s.indexOf(a) >= 0 && s.indexOf(b) > s.indexOf(a);

// ---- not a sound, and never left mute
const hon = fn(src.Hush, "static synchronized boolean on("), hund = fn(src.Hush, "private static void undo("), heal = fn(src.Hush, "static void heal(");
ok(before(hon, "noted = keep(c, w, 0)", "adjustStreamVolume(M") && before(hon, "noted = keep(c, w, 0)", "setMasterVolumeMuted(me(c), true)") && /if \(noted && Owner\.is\(c\)\)/.test(hon) && /if \(noted && n\.isNotificationPolicyAccessGranted/.test(hon), "how the sounds were is written down before any of them is touched, and what outlives her is touched only then");
ok(/getFD\(\)\.sync\(\)/.test(fn(src.MeetBook, "static boolean write(")), "…on the storage itself: a power cut a second later still finds it");
ok(before(hund, "streams(c, w)", "lift(c, w)") && before(hon, "Keep.closedMark(c).exists()", "held = shut = true"), "the tablet's own mute is lifted last, and nothing mutes it after his kill switch");
ok(before(fn(src.App, "public void onCreate"), "Hush.heal(this)", "if (!hers(this)) return;") && before(fn(src.App, "public void onCreate"), "if (!hers(this)) return;", "begin();") && fn(src.App, "void begin()").includes("Meet.open(this)") && /Meet\.mark\(c\)\.exists\(\)\) return;/.test(heal), "every process of hers undoes a silence with no meeting behind it, at its first breath; her own finds the meeting that is on");
ok((src.Hush.match(/Nas\.prefs\(/g) || []).length === (src.Hush.match(/App\.hers\(c\) && Nas\.prefs\(/g) || []).length, "her settings are read in her own process only (two processes on one file lose what the other wrote)");
const mute = fn(src.MainActivity, "static void mute(Context c, boolean off)");
ok(/Meet\.on\(\) \|\| Hush\.held\(\)/.test(mute) && (mute.match(/if \(!meet\) am\.adjustStreamVolume/g) || []).length === 2, "his power button in a meeting moves its mark only: the end of the meeting leaves the music as the mark says");
ok(/Meet\.on\(\) &&[^;]*KEYCODE_VOLUME_UP[\s\S]*Meet\.hush\(\); return true;/.test(fn(src.MainActivity, "public boolean dispatchKeyEvent")), "the volume keys do nothing in a meeting");
for (const f of NEW) ok(!/MediaPlayer|ToneGenerator|SoundPool|TextToSpeech|AudioTrack|RingtoneManager|Vibrator|TURN_SCREEN_ON|CAUSES_WAKEUP|SCREEN_BRIGHT|FULL_WAKE|startActivity\(/.test(src[f]), f + " sounds nothing and lights nothing");
ok(/IMPORTANCE_LOW/.test(src.MeetService) && !/IMPORTANCE_(DEFAULT|HIGH)/.test(src.MeetService), "its notice has no sound");

// ---- the recorder: a process of its own, that comes back
ok(/<service android:name="\.MeetService" android:exported="false" android:process=":meet" android:stopWithTask="false" \/>/.test(man) && /android\.permission\.ACCESS_NOTIFICATION_POLICY"/.test(man), "the recorder is another process, closed to other apps");
ok(+(grad.match(/^\s*targetSdk (?:layan \? \d+ : )?(\d+)/m) || [])[1] <= 28 && !/foregroundServiceType/.test(man), "made for Android 9: the mic of a foreground service needs no other word");
ok(/return START_STICKY;/.test(src.MeetService) && !/REDELIVER/.test(src.MeetService) && /i == null \? MeetBook\.word\(MeetBook\.read\(Meet\.mark\(this\)\), "id"\)/.test(src.MeetService), "killed, it is started again in a second and finds its meeting by itself (Android gives a «redeliver» back only after twice the time it had run)");
ok(/if \(born\(x, now, el, who\)\) begin\(\);/.test(src.Meet) && before(fn(src.Meet, "private static void begin()"), "Hush.on(app)", 'send('), "the meeting's mark first, then the silence, then its first word");
for (const m of ["static String start(", "static String stop("]) { const b = fn(src.Meet, m); ok(b.length > 100 && !/MeetBook\.(put|write|read|end)\(|SystemClock\.sleep/.test(b), "her page never waits for the tablet's slow storage: " + m + ")"); }
for (const f of [...PURE, "MeetService"]) ok(!/SharedPreferences|\bprefs\(|\bNas\.|\bTs\.|WebView|MainActivity|\bKeep\.(woke|open|stop)|AlarmManager/.test(src[f]), f + " touches no settings, no page, no Tailscale, no alarm");
for (const f of PURE) ok(!/import android|import org\.json/.test(src[f]), f + " is plain Java: the tests run it as it is");
ok(/"LocationManagerService"/.test(src.MeetService) && /"LocationManagerService"/.test(src.Meet) && /cpu\.release\(\)/.test(fn(src.Meet, "private static void home()")), "its locks have the name Huawei lets live, and the sender lets go of the processor when nothing goes");

// ---- home, and nowhere else
const list = (nm) => ((src.MainActivity.match(new RegExp("String\\[\\] " + nm + " = \\{([^}]*)\\}")) || ["", ""])[1].match(/"[^"]+"/g) || []).map((x) => x.slice(1, -1));
ok(list("MINE").includes("farida/meet") && !list("POSTS").some((x) => x.includes("meet")), "her page may read a meeting from the house; only the recorder's own sender gives it one");
ok(/Nas\.bytes\(app, path, body, type, most, "POST"\)/.test(src.Meet) && /X-Farida-Key", key/.test(fn(src.Nas, "private static Res send(")) && /static Res bytes\(/.test(src.Nas), "the pieces go to the house alone, with her key");
for (const f of NEW) ok(!/https?:|googleapis|gemini|ntfy|\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/i.test(src[f]), f + " knows no address in the world");

// ---- everything else of hers holds still meanwhile
for (const [f, head, re, what] of [
  ["CamsActivity", "public void onCreate|protected void onCreate", /if \(Meet\.on\(\)\)[^}]*finish\(\); return;/, "the cameras' screen"], ["ClipActivity", "public void onCreate|protected void onCreate", /if \(Meet\.on\(\)\)[^}]*finish\(\); return;/, "a clip's screen"],
  ["MainActivity", "void openCams(|public void openCams(", /Meet\.on\(\)/, "the cameras"], ["MainActivity", "public String camsEvent(", /if \(Meet\.on\(\)\) return "busy";/, "the cameras by themselves"], ["MainActivity", "public String clip(", /Meet\.on\(\)/, "a clip"],
  ["MainActivity", "void audioMode(|public void audioMode(", /on && Meet\.on\(\)/, "a talk"], ["MainActivity", "loud(int step)", /step != 0 && !Meet\.on\(\)/, "her loudness"],
  ["Apps", "static String open(", /Meet\.on\(\)/, "an app"], ["Apps", "static synchronized void look(", /Meet\.on\(\)/, "the look for apps"], ["Apps", "private static void one(", /while \(Meet\.on\(\)/, "an app's install"],
  ["Updater", "static void offer(Context c, int v, final boolean dark)", /if \(Meet\.on\(\)\)/, "her new build"], ["Updater", "private static void fetchThen(", /meeting\(\);[\s\S]*meeting\(\);/, "…his own tap on it too, and after what it waited for"],
  ["Wifi", "static void tryIt", /Meet\.on\(\) \? "a meeting is on"/, "the Wi-Fi's test"], ["Speak", "static boolean say(", /Meet\.on\(\)\) return false;/, "her offline voice"]]) {
  const b = head.split("|").map((h) => fn(src[f], h)).find((x) => x) || ""; ok(re.test(b), what + " waits for the end of a meeting (" + f + ": " + head.split("|")[0] + ")");
}
for (const [m, w] of [["meetStart(String by)", "Meet.start("], ["meetStop(String why)", "Meet.stop("], ["meetState()", "Meet.state()"], ["meetDel(String ids)", "Meet.delete("], ["meetAgain(String ids)", "Meet.again("]]) ok(new RegExp("@JavascriptInterface public (String|void) " + m.replace(/[()]/g, "\\$&")).test(src.MainActivity) && fn(src.MainActivity, m).includes(w), "her page has " + m);
const now = fn(src.Quit, "static void now"); ok(before(now, "createNewFile()", "Meet.quit()") && /Meet\.closing\(/.test(now) && /MeetService\.class/.test(fn(src.Quit, "static void end(")), "his kill switch ends a meeting as a meeting");
ok(/d\.put\("meet", Meet\.word\(\)\)/.test(src.Diag) && /Meet\.bell\(c\)/.test(src.KeepReceiver), "her report says where it is, and the ten minutes' bell sends what still waits");

// ---- the Java itself
const W = fs.mkdtempSync(path.join(os.tmpdir(), "farida-meet-")), D = (x) => path.join(W, x), nice = (a) => ["-n", "15", ...a];
const clean = (s) => String(s || "").split("\n").filter((l) => l.trim() && !/^Picked up |^Note: /.test(l)).join("\n");
const javac = (args) => { const r = cp.spawnSync("nice", nice(["javac", "-nowarn", "-encoding", "UTF-8", ...args]), { encoding: "utf8" }); if (r.error || r.status !== 0) { fails.push("javac: " + clean(r.stderr || r.error).slice(0, 1500)); return false; } return true; };
const java = (what, args, ms) => new Promise((done) => cp.execFile("nice", nice(["java", "-Dfile.encoding=UTF-8", "-Dstdout.encoding=UTF-8", ...args]), { encoding: "utf8", timeout: ms, maxBuffer: 1 << 26 }, (e, so, se) => {
  const out = clean(so), m = out.match(/(\d+) checks, (\d+) failed\s*$/); if (process.env.SHOW) console.log("-- " + what + "\n" + out);
  if (e || !m || m[2] !== "0") fails.push(what + ": " + (out + "\n" + clean(se)).slice(-3000)); else n += +m[1];
  done(out);
}));
(async () => {
  try {
    for (const d of ["t", "a", "b", "src"]) fs.mkdirSync(D(d));
    // (his power button's own lines, out of MainActivity: the made-up tablet has no screen to run the rest of it)
    const his = "static boolean mutedByOff(Context c)"; const button = fn(src.MainActivity, his) + "\n" + mute; ok(button.length > 300, "his power button's lines are found");
    for (const part of fs.readFileSync(path.join(T, "tablet.txt"), "utf8").split(/^=== /m).slice(1)) { const i = part.indexOf("\n"), f = D("src/" + part.slice(0, i).trim()); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, part.slice(i + 1).replace("/*MUTE*/", button)); }
    const all = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((x) => x.isDirectory() ? all(path.join(d, x.name)) : [path.join(d, x.name)]).filter((x) => x.endsWith(".java")), its = (l) => l.map((f) => path.join(M, P, f + ".java"));
    if (javac(["-d", D("t"), ...its(PURE), path.join(T, "com/claudecall/farida/MeetTest.java")]) && javac(["-d", D("a"), ...all(D("src/android")), path.join(T, "MeetFlow.java")]) && javac(["-cp", D("a"), "-d", D("b"), ...all(D("src/app")), ...its(NEW)])) {
      const flow = (k, ...x) => java(k, ["-Xmx700m", "-cp", D("a"), "MeetFlow", k, D("b") + "/", D("files-" + k), ...x], 170_000);
      await Promise.all([java("the sound", ["-Xmx1500m", "-cp", D("t"), "com.claudecall.farida.MeetTest", D("work"), process.env.MEET_TALKS || ""], 170_000), flow("sounds", process.env.MEET_WAYS || "300"), flow("meetings"), flow("mic")]);
      // what other people's programs read in our WAVs (when they are here): the same length to the sample
      const py = "import sys\nimport soundfile as sf\nn=0\ntry:\n from faster_whisper import decode_audio as d\nexcept Exception: d=None\nfor l in open(sys.argv[1]):\n f,k=l.rsplit(' ',1); i=sf.info(f); x,r=sf.read(f); assert (i.subtype,r,i.channels,len(x))==('IMA_ADPCM',16000,1,int(k)),(i.subtype,r,len(x),k); n+=1\n if d is not None: assert len(d(f,sampling_rate=16000))==int(k),'whisper'\nprint('read',n,'whisper' if d is not None else '')";
      const r = cp.spawnSync("nice", nice(["python3.11", "-I", "-c", py, D("work/give.txt")]), { encoding: "utf8", timeout: 110_000 });
      if (/No module named .soundfile/.test(r.stderr || "") || r.error) console.log("(python3.11 with soundfile isn't here: our WAVs were read by our own reader only)"); else { n++; if (!/^read [1-9]/m.test(r.stdout)) fails.push("another program reads our WAVs otherwise: " + clean(r.stderr).slice(-600)); else if (process.env.SHOW) console.log("-- " + r.stdout.trim()); }
    }
  } finally { fs.rmSync(W, { recursive: true, force: true }); }
  if (fails.length) { console.log("FAIL\n- " + fails.join("\n- ")); process.exit(1); }
  console.log("no errors (" + n + " checks)");
})();
