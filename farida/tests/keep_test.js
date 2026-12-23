// node farida/tests/keep_test.js: she never stays closed, and nothing of hers eats the tablet's memory (Dec 23, he said:
// «شوف بتقفل لوحدها ليه و حل المشكله دي . / عشان بعد كده تشتغل كويس بالليل وانت بتطورها و ماقفلش منك» and «ال app نفسه كان مقفول»).
// Builds 71 and 72, read in the Java itself (how they behave was tried on an Android 10 machine: AGREEMENTS 24.47). Each
// line here closed her, kept her closed, or broke another rule of his when it was missing. Prints «no errors», exits 0.
"use strict";
const fs = require("fs"), path = require("path"), M = path.join(__dirname, "..", "app/src/main");
const fails = []; let n = 0; const ok = (c, what) => { n++; if (!c) fails.push(what); };
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").split("\n").map((l) => l.replace(/(^|[\s;{}(),])\/\/.*$/, "$1")).join("\n");
const J = (f) => code(fs.readFileSync(path.join(M, "java/com/claudecall/farida", f + ".java"), "utf8"));
const fn = (s, head) => { const i = s.indexOf(head); if (i < 0) return ""; let d = 0; for (let k = s.indexOf("{", i); k < s.length; k++) { if (s[k] === "{") d++; else if (s[k] === "}" && !--d) return s.slice(i, k + 1); } return ""; };
const man = fs.readFileSync(path.join(M, "AndroidManifest.xml"), "utf8").replace(/<!--[\s\S]*?-->/g, "");
const main = J("MainActivity"), keep = J("Keep"), svc = J("KeepService"), quit = J("Quit"), box = J("BlackBox"), up = J("Updater"), boot = J("BootReceiver"), ts = J("TsService"), app = J("App"), own = J("Owner"), hear = J("Hear"), wh = J("WhisperCore"), diag = J("Diag");

// ---- 71: why she closed: the tablet's own Whisper took 3 to 7 GB in her process (the tablet has 3 or 4) as soon as the house went quiet
ok(/static final boolean IN_HER = false;/.test(hear) && /IN_HER/.test(hear.replace(/static final boolean IN_HER = false;/, "")), "the writing down of the room's talk never runs inside her own process (Hear.IN_HER)");
ok(/setCPUArenaAllocator\(false\)/.test(wh) && /setMemoryPatternOptimization\(false\)/.test(wh) && /disable_prepacking/.test(wh), "Whisper holds no memory it doesn't need (WhisperCore's options)");
ok(/\.close\(\)/.test(wh), "Whisper gives each step's memory back");

// ---- 72: back by herself
const act = (man.match(/<activity[^>]*android:name="\.MainActivity"[^>]*>/) || [""])[0];
ok(/android:stateNotNeeded="true"/.test(act), "a process that ends doesn't take her screen away (stateNotNeeded, like every launcher)");
ok(/density\|fontScale\|locale\|layoutDirection/.test(act), "a change of the tablet's letters or language doesn't start her page again");
ok(/android:name="\.App"/.test(man) && /<service android:name="\.KeepService"[^>]*android:stopWithTask="false"/.test(man) && /<receiver android:name="\.KeepReceiver"/.test(man) && /FOREGROUND_SERVICE"/.test(man), "her app's first breath, her service and her ten minutes' bell are in the manifest");
ok(/if \(!hers\(this\)\) return;/.test(app) && /Keep\.woke\(/.test(app) && /BlackBox\.open\(/.test(app) && /Diag\.open\(/.test(app), "whatever starts her process opens the black box and looks after her face; her helpers' processes don't");
ok(/START_STICKY/.test(svc) && /startForeground\(/.test(svc) && /onTaskRemoved/.test(svc), "her service is a foreground one that Android starts again");
ok(/Keep\.woke\(/.test(J("AutoTap")) && /Keep\.woke\(/.test(boot) && /Keep\.woke\(/.test(J("KeepReceiver")), "her helper, a start of the tablet, an update and the bell all look after her face");
ok(/CATEGORY_HOME/.test(fn(keep, "static Intent homeIntent")) && /setPackage\(/.test(fn(keep, "static Intent homeIntent")), "she is opened as the tablet's home, not as an app over the launcher");
ok(/alive\(\)/.test(ts) && /Keep\.open\(/.test(ts) && /Math\.min\(20,/.test(ts), "her other process brings her back too, later each time");
ok(/killProcess\(/.test(fn(main, "static Thread.UncaughtExceptionHandler crashTo")), "a crash ends her at once: Android starts her again (handed over, the second one in a minute waits behind its question for ever)");
ok(/DISALLOW_SYSTEM_ERROR_DIALOGS/.test(own), "Android's «keeps stopping» question never sits over her face");
ok(/old\.finishAndRemoveTask\(\)/.test(main), "never two screens of hers at once (two pages, two cameras, double the memory)");
ok(/BlackBox\.shortLives >= 3 && !rested/.test(main) && /\+\+goneN <= 3/.test(main), "a page that falls right after opening rests longer each time: no blinking for ever on his screen");
ok(/killProcess\(/.test(fn(box, "private static void frozen")) && /120_000/.test(fn(box, "private static void frozen")), "a face frozen for two minutes ends and comes back");

// ---- 80: «لو برنامج فريده مفتوح لازم واي فاي» (Dec 23): while she runs the tablet's Wi-Fi is on
const wifi = J("Wifi"), grad = fs.readFileSync(path.join(M, "../../build.gradle"), "utf8"), look = fn(wifi, "static void look"), tryIt = fn(wifi, "static void tryIt");
ok(+(grad.match(/^\s*targetSdk (\d+)/m) || [])[1] <= 28 && /CHANGE_WIFI_STATE"/.test(man), "Android 10 lets an app switch the Wi-Fi on only when it is made for Android 9 or older: targetSdk 28 at most");
ok(/requestLegacyExternalStorage="false"/.test(man), "…and her photos still go to the Gallery the way they did");
ok(/Wifi\.start\(this\)/.test(fn(svc, "public void onCreate")) && /Wifi\.stop\(\)/.test(fn(svc, "public void onDestroy")) && /Wifi\.look\(\)/.test(svc) && /Wifi\.stop\(\)/.test(fn(quit, "static void now")), "the guard lives with her service: on while she runs, gone with his kill switch");
const on = look.indexOf("turn(w, true"); ok(on > 0 && look.indexOf("Quit.closed(app)") > 0 && look.indexOf("Quit.closed(app)") < on && look.indexOf("if (ap)") > 0 && look.indexOf("if (ap)") < on && look.indexOf("now - offAt < rest") < on, "closed by him, or a hotspot of his: the Wi-Fi is left alone, and she waits a moment to know which it is");
ok(/addUserRestriction\(me\(\), UserManager\.DISALLOW_AIRPLANE_MODE\)/.test(fn(wifi, "private static boolean land")) && /clearUserRestriction\(/.test(fn(wifi, "private static void unrule")) && /unrule\(\)/.test(fn(wifi, "static void stop")) && /clearUserRestriction\(/.test(fn(wifi, "static void start")), "airplane mode is left, and its switch is his again right after, however she ends");
ok((wifi.match(/setWifiEnabled\(/g) || []).length === 1 && /HAND\.execute/.test(fn(wifi, "private static void turn(")), "the switch is touched off her screen's thread: a tablet that asks somebody first never freezes her");
ok((wifi.match(/turn\(w, false/g) || []).length === 1 && tryIt.indexOf("turn(w, true") > 0 && tryIt.indexOf("turn(w, true") < tryIt.indexOf("turn(w, false") && /if \(!may/.test(tryIt), "she closes it only for the check asked from home, and only once the tablet has said she may open it");
ok(/MainActivity\.talkedWithin\(20_000\) \? "a talk is on"/.test(tryIt) && !/MODE_IN_COMMUNICATION/.test(tryIt), "the check asks whether a talk is on, not how the sound is set: her open mic alone makes it a call's (refused on his tablet, Dec 23)");
ok(/OPENS\.size\(\) < 6/.test(fn(wifi, "private static long rest")), "closed again and again: never a fight by the second");

// ---- his other rules with it
ok(/Keep\.stop\(/.test(quit) && (quit.match(/Keep\.stop\(/g) || []).length >= 2 && /closedMark\(c\)\.createNewFile/.test(quit) && /closedMark\(c\)\.delete/.test(quit), "his kill switch stops all of it, and his tap on her icon ends the mark");
ok(/Quit\.closed\(app\)/.test(fn(keep, "static void woke")) && /Quit\.closed\(c\)/.test(fn(keep, "private static final Runnable go")) && /closedMark\(/.test(fn(ts, "private void watch")) && /Quit\.closed\(/.test(fn(svc, "public int onStartCommand")), "closed by him: nothing opens her");
ok(/am\.cancel\(p\)/.test(fn(keep, "static void stop")) && /stopService\(/.test(fn(keep, "static void stop")), "…her bell and her service go too");
const all = [keep, svc, boot, ts, box, app, J("KeepReceiver")].join("\n");
ok(!/TURN_SCREEN_ON|ACQUIRE_CAUSES_WAKEUP|SCREEN_BRIGHT|FULL_WAKE/.test(all) && /PARTIAL_WAKE_LOCK/.test(svc), "nothing that brings her back lights the screen he turned off (AGREEMENTS 22.5)");
ok(/!MainActivity\.interactive\(this\) && Keep\.plugged\(this\)/.test(fn(svc, "private void hold")), "the processor stays awake only with the screen off on the charger");
ok(/BlackBox\.front \|\| !MainActivity\.interactive\(c\)/.test(fn(keep, "static boolean mayShow")) && /mayShow\(c\)/.test(fn(keep, "private static final Runnable go")) && /mayShow\(c\)/.test(boot) && /"front", 1\) == 0/.test(ts), "she never jumps over another app he is using, after an update either");
ok(/BlackBox\.front\(false\)/.test(fn(main, "protected void onStop")) && /BlackBox\.front\(true\)/.test(fn(main, "protected void onResume")), "…and that is known the moment he goes to it");
ok(/"muted_off", true\)\.commit\(\)/.test(fn(main, "void mute(boolean off)")) && /mute\(screenOff\);/.test(fn(main, "protected void onCreate")) && !/boolean mutedByOff =/.test(main), "started again in the dark she still knows the mute is hers: her sound comes back with the screen");

// ---- her new builds at night
const night = fn(up, "static void night");
ok(/dark && \(!Owner\.is\(app\) \|\| !Keep\.plugged\(app\)\)/.test(night) && /offer\(app, v, dark\)/.test(night), "in the dark a new build goes in only as the device owner, on the charger");
ok(/!dark && \(MainActivity\.screenOff/.test(fn(up, "static void offer(Context c, int v, final boolean dark)")) && /!dark && \(MainActivity\.screenOff/.test(fn(up, "static void fetchAndInstall")), "her page's own way still waits for the screen");
ok(/refusedLately\(c, v\)/.test(fn(up, "static void offer(Context c, int v, final boolean dark)")) && /bad_n/.test(fn(up, "static void installerSaid")), "a build the installer refuses isn't downloaded again every ten minutes all night");

// ---- what the black box says: reasons and numbers, never what she was reading
ok(/brief\(/.test(fn(main, "static Thread.UncaughtExceptionHandler crashTo")) && /JSON\|NumberFormat/.test(fn(box, "static String brief")) && /brief\(/.test(fn(box, "private static void crashes")), "a crash is told without the text it was reading");
ok(/was\.remove\(0\)/.test(fn(diag, "static void open")) && /putBack\(back\(later\)\)/.test(fn(diag, "static String[] send")), "her last words before an end reach the NAS (the newest lines are kept, none is lost to the size)");
if (fails.length) { console.log("FAIL\n- " + fails.join("\n- ")); process.exit(1); }
console.log("no errors (" + n + " checks)");
