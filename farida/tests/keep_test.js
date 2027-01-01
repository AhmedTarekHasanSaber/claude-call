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
// build 149: Huawei's «Smart recovery» over her: only its CANCEL, never «uninstall», never in the installer, only a window with her name and those words
{ const a = J("AutoTap"), r = a.slice(a.indexOf("private boolean recover()"), a.indexOf("private final Runnable look")), re = (k) => new RegExp(new RegExp(k + ' = Pattern\\.compile\\("\\(\\?i\\)(.*?)"\\)').exec(a)[1], "i");
  ok(/ours\(pkg\) \|\| !namesHer\(root\)/.test(r) && /no\.size\(\) == 1/.test(r) && !/WORDS|IDS/.test(r), "the warning is closed by its one CANCEL"); ok(re("CANCEL").test("CANCEL") && re("CANCEL").test("الغاء") && !re("CANCEL").test("UNINSTALL") && !re("CANCEL").test("الغاء التثبيت"), "never the uninstall button");
  ok(re("REC").test("Smart recovery") && re("REC").test("Your phone has just recovered from a serious error caused by") && !re("REC").test("Do you want to install this update?"), "its words"); ok(/covered = !f && up;/.test(J("MainActivity")), "looked for as it comes over her face"); }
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
ok(+(grad.match(/^\s*targetSdk (?:layan \? \d+ : )?(\d+)/m) || [])[1] <= 28 && /CHANGE_WIFI_STATE"/.test(man), "Android 10 lets an app switch the Wi-Fi on only when it is made for Android 9 or older: targetSdk 28 at most");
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
ok(/BlackBox\.front \|\| \(Car\.tablet\(c\) && !MainActivity\.interactive\(c\)\)/.test(fn(keep, "static boolean mayShow")) && /mayShow\(c\)/.test(fn(keep, "private static final Runnable go")) && /mayShow\(c\)/.test(boot) && /"front", 1\) == 0/.test(ts), "she never jumps over another app he is using, after an update either");
ok(/BlackBox\.front\(false\)/.test(fn(main, "protected void onStop")) && /BlackBox\.front\(true\)/.test(fn(main, "protected void onResume")), "…and that is known the moment he goes to it");
ok(/"muted_off", true\)\.commit\(\)/.test(fn(main, "static void mute(Context c, boolean off)")) && /mute\(this, screenOff\);/.test(fn(main, "protected void onCreate")) && !/boolean mutedByOff =/.test(main), "started again in the dark she still knows the mute is hers: her sound comes back with the screen");
// ---- his car (build 132): there to hear her name after an update, a fall or a start, behind the map again at once; a dark screen is no sleep there; the tablet's rules stay
ok(/return Car\.on\(c\) && MainActivity\.here == 0/.test(keep) && /if \(Car\.on\(c\)\) \{ behind = .*open\(c, true\);.*return; \}/.test(fn(keep, "private static final Runnable go")) && /!Car\.on\(c\) && \(Car\.tablet/.test(boot), "the car: by name only, never as the box's home");
{ const h = require("fs").readFileSync(require("path").join(__dirname, "../app/src/main/java/com/claudecall/farida/CarHands.java"), "utf8"), re = new RegExp(h.match(/NEVER = java\.util\.regex\.Pattern\.compile\("([^"]+)"/)[1].replace(/\\\\/g, "\\"), "i"), tap = h.slice(h.indexOf("static String tap("));
  ok(tap.indexOf("NEVER.matcher(root.getPackageName())") > 0 && tap.indexOf("NEVER.matcher(root.getPackageName())") < tap.indexOf("performAction"), "the car: where she never taps is looked at before the tap");
  for (const x of ["com.android.settings", "com.google.android.packageinstaller", "com.android.permissioncontroller", "com.android.vending", "com.android.systemui"]) ok(re.test(x), "never tapped: " + x);
  for (const x of ["com.google.android.apps.maps", "com.spotify.music", "com.whatsapp"]) ok(!re.test(x), "his to ask for: " + x); }
ok(/if \(back\)[^\n]*goBehind\(0\), 700\)[^\n]*goBehind\(99\), 7000\)/.test(fn(main, "protected void onResume")) && /if \(touched\)[^\n]*return;[\s\S]*n >= 11[^\n]*moveTaskToBack\(true\)[\s\S]*Ears\.state[\s\S]*moveTaskToBack\(true\)/.test(fn(main, "private void goBehind")) && /if \(off && Car\.on\(this\)\) return;/.test(fn(main, "void offNow")), "the car: behind the map once her ears are open (7 s at most, never when he touched her), and awake with a dark screen");
// ---- the tablet's other apps (Dec 23, build 84; the checks Fable's reading of it asked for)
const apps = J("Apps"), away = J("Away"), cams = J("CamsActivity"), clip = J("ClipActivity"), webA = J("WebActivity"), tap = J("AutoTap"), tsj = J("Ts");
ok(/ACTION_SCREEN_ON\.equals\(i\.getAction\(\)\) && MainActivity\.here == 0\) \{[^}]*MainActivity\.mute\(getApplicationContext\(\), false\); Away\.again/.test(svc), "she fell under a film with the screen off: his screen on again gives the film its sound back, and she rests under it");
ok(/Away\.look\(this\);/.test(fn(cams, "protected void onStop")) && /Away\.look\(this\);/.test(fn(clip, "protected void onStop")) && /Away\.look\(c\)/.test(fn(apps, "static String open")) && /cm\.off\(\)/.test(fn(apps, "static String open")), "an app over the cameras or a clip: they close, and her page is told it is covered");
{ const b = fn(away, "private static final Runnable end"), t = ["focus(true)", "KEYCODE_MEDIA_PAUSE", "held(c, pkg, true)"].map((x) => b.indexOf(x));
  ok(t[0] > 0 && t[0] < t[1] && t[1] < t[2] && /left >= 3/.test(b) && b.indexOf("onAway('')") > 0 && /if \(!on\(\)\) \{ volume\(c, false\); return; \}/.test(fn(away, "static void back")), "the home button over a film: its sound, a pause, then its little window, before her ears open (2.5 s at the most)"); }
ok(/for \(final String pkg : Apps\.these\(c, id\)\)/.test(away) && /one == null \|\| one == m/.test(fn(apps, "static java.util.List<String> these")), "a film's little window goes away even when she doesn't know which of the apps it was");
ok(/if \(hers >= 0 \|\| Meet\.on\(\) \|\| Hush\.held\(\)\) return;/.test(fn(away, "private static void volume")), "an app opened in the middle of a meeting: its silence is never written down as her own loudness");
ok(/setPackagesSuspended/.test(fn(away, "static void held")) && /held\(c, pkg, false\), 400/.test(away) && /Away\.held\(c, may\(id\)\[2\], false\)/.test(fn(apps, "static String open")), "an app held for its window is given back at once, and before every opening");
ok(/net\.openConnection/.test(apps) && !/new URL\([^;]*\)\.openConnection/.test(apps) && /TRANSPORT_WIFI/.test(fn(apps, "static Network wifi")) && !/CELLULAR/.test(apps), "a file of 190 MB never goes over the SIM");
ok(/has\(c, pkg\) >= least\) return;/.test(fn(apps, "private static void install")) && /if \(here == 0\) hers\(c, id, true\)/.test(apps), "an update that was refused isn't «installed», and an app he put there himself is never hers to take away");
{ const o = fn(apps, "private static void one"); ok(o.indexOf("wanted(c, id)") > 0 && o.indexOf("wanted(c, id)") < o.indexOf("hold(c); step = \"inst\"") && /catch \(Asks e\) \{ keep = true/.test(o), "asked once more just before installing: still wanted, nobody talking, no film; and Android's question keeps the file"); }
ok(/f\.delete\(\); throw new Exception\("too big"\)/.test(apps) && /leftovers\(c, a\)/.test(apps) && /n % 3 == 0\) file\(c, id\)\.delete\(\)/.test(apps) && /static synchronized void look/.test(apps), "no file stays for ever on the tablet, and never two rounds at once");
ok(/f2\(cookies\) \| STRICT/.test(webA) && /isStrict\(CookieManager/.test(fn(webA, "private void guard")) && /doUpdateVisitedHistory[^\n]*guard\(\)/.test(webA) && /!ours\(url\)[^\n]*stopLoading\(\)/.test(webA) && /\+\+again > 3\) return/.test(webA), "YouTube's restricted mode is on again whatever its pages do (never a loop), and only its own pages open");
ok(/waiting\(this\) \|\| Apps\.asks\(\)/.test(tap) && /if \(!about\(root\)\)/.test(tap) && /if \(vetoed\(root\)\)/.test(tap) && /"ask"\.equals\(step\) && !label\.isEmpty\(\)/.test(apps), "her helper answers Android's question for the one app she is installing, and still for no other");
ok(!/Car\.build\(/.test(tsj) && /boolean car\(\) \{ return app != null && Car\.on\(app\)/.test(tsj), "the car's patient Tailscale is the one Farida's too, once it is the car (Jan 1, 2027: 179 had it for the old car app alone)");
ok(/stuck\(word\(\)\)/.test(fn(tsj, "private static String ask")) && /return ask\(\)/.test(fn(tsj, "static String state")) && /NeedsLogin/.test(fn(tsj, "private static void stuck")) && /TsWay\.look\(/.test(fn(tsj, "private static void stuck")) && /5 << Math\.min\(stuckN, 4\)/.test(tsj), "her Tailscale that stands still with a network there is started again (Dec 23: ten minutes at «NoState»)");

// ---- her new builds at night
ok(/instanceof java\.net\.ConnectException[^\n]*lastTry = System\.currentTimeMillis\(\) - 17 \* 60 \* 1000/.test(fn(up, "static void offer(Context c, int v, final boolean dark)")), "the NAS wasn't there for a moment: tried again in three minutes, not twenty");
const night = fn(up, "static void night");
ok(/dark && \(!Owner\.is\(app\) \|\| !Keep\.plugged\(app\)\)/.test(night) && /offer\(app, v, dark\)/.test(night), "in the dark a new build goes in only as the device owner, on the charger");
ok(/!dark && \(MainActivity\.screenOff/.test(fn(up, "static void offer(Context c, int v, final boolean dark)")) && /!dark && !Kid\.build\(c\) && \(MainActivity\.screenOff/.test(fn(up, "private static void fetchThen")), "her page's own way still waits for the screen");
{ const f = fn(up, "private static void fetchThen"), u = fn(up, "static boolean unseen");   // Dec 30: Layan's phone stayed on 167 (an hour between two looks, and a dark screen put it off again)
  ok(/Kid\.build\(c\) && \(!MainActivity\.inFront \|\| !MainActivity\.interactive\(c\)\)/.test(u) && (f.match(/!unseen\(c\)/g) || []).length === 2 && /!unseen\(c\) && \(Kid\.build\(c\) \|\| MainActivity\.talkedWithin/.test(f), "a girl's phone takes a build the moment she isn't looking, never in her game");
  ok(/Kid\.build\(c\) \? 10 : 60/.test(up) && /postDelayed\(this, Updater\.every\(MainActivity\.this\)\)/.test(main) && /every\(app\) \* 5 \/ 6/.test(up), "she looks every ten minutes, the tablet every hour"); }
ok(/refusedLately\(c, v\)/.test(fn(up, "static void offer(Context c, int v, final boolean dark)")) && /bad_n/.test(fn(up, "static void installerSaid")), "a build the installer refuses isn't downloaded again every ten minutes all night");

// ---- her album (build 86): one of the family's photos is never lost
const ph = J("Photos"), tr = fn(ph, "static synchronized String trash"), at = (s) => tr.indexOf(s);
ok(at("NAME.matcher(name).matches()") > 0 && at("getFD().sync()") > at("NAME.matcher") && at("Arrays.equals(b, all(new FileInputStream(w)))") > at("getFD().sync()") && at("renameTo(f)") > 0 && at(".delete(uri(id), null, null)") > at("renameTo(f)") && (ph.match(/getContentResolver\(\)\.delete\(/g) || []).length === 1, "a photo leaves the Gallery only after a whole copy of it is written, read back and compared; one photo at a time, never by a condition");
ok(/if \(nameOf\(c, id\) != null\) \{ f\.delete\(\); return "err/.test(tr) && (tr.match(/f\.delete\(\)/g) || []).length === 1, "…and the copy goes only while the photo itself is still there");
ok(/finally \{ if \(w\.exists\(\)\) w\.delete\(\); \}/.test(tr) && at("if (!whole) return \"err not copied\"") > at("renameTo(f)") && at("if (!whole) return") < at(".delete(uri(id), null, null)"), "a full tablet: no half of a copy stays, and the photo isn't touched");
ok(/"relative_path=\?"/.test(fn(ph, "static String list")) && /"_id=\? AND relative_path=\?"/.test(fn(ph, "private static String nameOf")) && /nameOf\(c, id\) == null\) return null/.test(fn(ph, "static byte[] read")), "only the photos of her own folder are listed, shown or taken away");
ok(/r\.startsWith\("ok"\)\) \{ f\.delete\(\)/.test(fn(ph, "static synchronized String untrash")) && /30L \* 24 \* 3600_000/.test(ph), "the copy stays 30 days, or till the photo is really back");

// ---- what the black box says: reasons and numbers, never what she was reading
ok(/brief\(/.test(fn(main, "static Thread.UncaughtExceptionHandler crashTo")) && /JSON\|NumberFormat/.test(fn(box, "static String brief")) && /brief\(/.test(fn(box, "private static void crashes")), "a crash is told without the text it was reading");
ok(/was\.remove\(0\)/.test(fn(diag, "static void open")) && /putBack\(back\(later\)\)/.test(fn(diag, "static String[] send")), "her last words before an end reach the NAS (the newest lines are kept, none is lost to the size)");
if (fails.length) { console.log("FAIL\n- " + fails.join("\n- ")); process.exit(1); }
console.log("no errors (" + n + " checks)");
