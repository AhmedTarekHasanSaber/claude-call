package com.claudecall.farida;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.util.Log;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Her own updates, from the NAS first (home Wi-Fi, or her own Tailscale out of the house), else GitHub raw dist/.
 * Build 8 (Dec 20, he takes the tablet to work on mobile data): the APK (~65 MB) is downloaded into a file of hers
 * that RESUMES where it stopped (Range), checked against its sha256 (the NAS's X-Sha256 header or dist/farida-version.json),
 * and only then handed to Android's installer; a build already handed over is not downloaded again (6 h, unless the
 * installer said it failed), so mobile data never takes the same build twice. As the device owner it installs with no
 * prompt; otherwise Android asks once, then a tap on «تثبيت».
 */
final class Updater {
    static final String TAG = "Farida";
    static volatile boolean busy;
    static volatile long lastTry;
    static volatile boolean hisTap;   // he tapped her build number: now, not after her talk
    /** Jan 2, 2027 («خليها عالواي فاي بس و اللي مستعجل يدوس عالاصدار»): a finger on the version on THIS phone takes the one build over mobile data too; an order from his phone doesn't (now() alone) */
    static volatile boolean finger; private static volatile long fingerAt;
    static volatile String state = "-";   // for her report: the last thing the updater did

    static int mine(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode; } catch (Exception e) { return 0; }
    }

    static SharedPreferences prefs(Context c) { return Nas.prefs(c); }
    /** an app of hers with its own builds (dist/<own>-version.json + dist/<own>.apk), null = the tablet's (the NAS's home.json carries them):
     *  the car's box, and Layan's phone (Dec 30, Kid) */
    static String own(Context c) { return Car.build(c) ? "farida-car" : !Kid.build(c) && !(Kid.every(c) && Car.on(c)) ? null : Kid.every(c) ? "farida" : Kid.who(c); }   // (Jan 1: the one APK is one file, dist/farida.apk, for the tablet and for every phone; dist/farida-phone.* stays as it was, for a phone still on the app of before)

    /** a build handed to the installer lately (and not refused since): never downloaded again for 6 h */
    static boolean handedLately(Context c, int v) {
        return prefs(c).getInt("upd_v", 0) == v && System.currentTimeMillis() - prefs(c).getLong("upd_t", 0) < (asks(c) ? 10 * 60_000L : 6 * 3600_000L);   // (a question nobody answered says nothing: asked again after ten minutes)
    }

    /** build 72: a build the installer refused: again after 20 min, then an hour, then every 6 h (55 MB each time, all night
     *  long otherwise); his tap on her build number doesn't wait */
    static boolean refusedLately(Context c, int v) {
        SharedPreferences p = prefs(c); int n = p.getInt("bad_n", 0);
        return !hisTap && p.getInt("bad_v", 0) == v && System.currentTimeMillis() - p.getLong("bad_t", 0) < (n <= 1 ? 20 : n == 2 ? 60 : 360) * 60_000L;
    }

    /** Dec 31: Xiaomi's Android refuses every install that comes without its question («INSTALL_FAILED_ABORTED: Permission denied», the three phones stayed on 171).
     *  A phone that said so once gets the ordinary way from then on: Android asks, one tap, and only while Farida is in front to be asked */
    static boolean asks(Context c) { return Build.VERSION.SDK_INT < 31 && Kid.build(c) && !Owner.is(c) || prefs(c).getBoolean("asks", false); }   // (Jan 2, 2027: under Android 12 it always asks: k2's girl closed it at 13:41)

    /** she is in front again (MainActivity.onResume): the only moment Android's question can be seen; once in five minutes at most */
    private static long frontAt;
    static void front(Context c) {
        long t = System.currentTimeMillis(); if (!Kid.build(c) || !asks(c) || busy || t - frontAt < 5 * 60_000) return;
        frontAt = t; lastGit = 0; check(c);
    }

    /** the installer's answer (UpdateReceiver): a failure lets the same build be tried again later */
    static void installerSaid(Context c, int status, String msg) {
        if (status == PackageInstaller.STATUS_SUCCESS || status == PackageInstaller.STATUS_PENDING_USER_ACTION) return;
        if (status == PackageInstaller.STATUS_FAILURE_ABORTED && Kid.build(c) && !asks(c) && msg != null && (msg.contains("Permission denied") || msg.contains("VERIFICATION_FAILURE"))) {   // (nothing is wrong with the file: it stays)
            prefs(c).edit().putBoolean("asks", true).putLong("upd_t", 0).remove("ask_t").apply(); lastTry = lastGit = 0; state = "asks: this Android wants its question";
            Diag.add("update: this phone's Android refuses a silent update (" + Build.MANUFACTURER + (msg.contains("VERIFICATION") ? ", its scan" : "") + "): it asks from now on");
            final Context app = c.getApplicationContext(); new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> { lastGit = 0; if (System.currentTimeMillis() - fingerAt < 15 * 60_000) finger = true; check(app); }, 5000); return;   // (the thread that handed it over ends first)
        }
        SharedPreferences p = prefs(c); int v = p.getInt("ask_v", 0), n = p.getInt("bad_v", 0) == v ? p.getInt("bad_n", 0) + 1 : 1;
        p.edit().putLong("upd_t", 0).remove("ask_t").putInt("bad_v", v).putInt("bad_n", n).putLong("bad_t", System.currentTimeMillis()).apply();
        lastTry = 0;
        state = "installer " + status + (msg == null || msg.isEmpty() ? "" : " " + msg.substring(0, Math.min(60, msg.length())));   // (Dec 31: 3 alone doesn't say whether the question was closed or Play Protect refused)
        // what it refused is never handed over again: the next try downloads afresh (a part from another build stays out)
        File[] l = asks(c) && status == PackageInstaller.STATUS_FAILURE_ABORTED ? null : c.getFilesDir().listFiles();   // (a question she closed: the file is good and stays)
        if (l != null) for (File f : l) if (f.getName().startsWith("update-") && f.getName().endsWith(".apk")) f.delete();
        Diag.add("update: the installer said " + status + " " + (msg == null ? "" : msg));
    }

    /** build 85: a build is being put on right now, her process ends any moment: no meeting begins under it */
    static boolean installing(Context c) {
        return (busy && state.startsWith("install ")) || (prefs(c).getInt("ask_v", 0) > mine(c) && System.currentTimeMillis() - prefs(c).getLong("ask_t", 0) < 2 * 60_000);
    }
    /** build 85: not in a meeting, for his own tap either: five hours at most, like a film (it installs silently, but it would cut the recording) */
    private static void meeting() throws InterruptedException {
        for (int i = 0; Meet.on() && i < 1200; i++) { state = "waits: a meeting is on"; Thread.sleep(15_000); }
    }

    /** The NAS holds build `v`: take it when newer (one try every 20 min at most). */
    /** Dec 22, he said «لما اضغط click علي ال version يروح يدور عال update»: his tap on her build number = install the
     *  NAS's newer build now. "mine" = she has it already, "busy" = one is being taken, "go" = started. */
    static String tapped(Context c) { finger = true; fingerAt = System.currentTimeMillis(); String s = now(c, 0); if (!s.equals("look") && !s.equals("busy")) finger = false; return s; }
    /** a person's phone may take the whole build on the net it is on now */
    static boolean mayTake(Context c) { return !Kid.build(c) || finger || Diag.localNet(c); }
    static String now(Context c, int v) {
        if (own(c) != null) {   // Dec 29 (his rule 8, every app): the car's own newest build, from the house at home; the page asks with 0 and then hears how it went with -1
            if (v < 0) return "v" + lookV + (busy ? " busy" : "");
            if (busy) { hisTap = true; return "busy"; }
            if (asks(c)) prefs(c).edit().remove("upd_t").apply();
            lookV = -2; hisTap = true; lastGit = 0; check(c); return "look";
        }
        if (v <= mine(c)) return "mine";
        if (busy) { hisTap = true; return "busy"; }   // it waits for her talk to end: his tap is the answer
        lastTry = 0; prefs(c).edit().remove("upd_v").remove("upd_t").apply();
        hisTap = true; offer(c, v); if (!busy) hisTap = false;
        return busy ? "go" : String.valueOf(state);
    }

    /** one download at a time (Dec 30: his taps on a slow Wi-Fi began two, both wrote into the same file, and it came out broken at its very end) */
    private static synchronized boolean claim() { if (busy) return false; return busy = true; }
    static void offer(Context c, int v) { offer(c, v, false); }
    static void offer(Context c, int v, final boolean dark) {
        if (own(c) != null) { lastGit = 0; check(c); return; }   // farida-car: the NAS's build is the tablet's; the car's comes from dist/farida-car*
        if (v <= mine(c) || busy || handedLately(c, v) || refusedLately(c, v) || System.currentTimeMillis() - lastTry < 20 * 60 * 1000) return;
        if (!dark && (MainActivity.screenOff || !MainActivity.interactive(c))) { state = "waits: the screen is off"; return; }   // 22.5: installing restarts her: later
        if (Meet.on()) { state = "waits: a meeting is on"; return; }
        if (!claim()) return;
        lastTry = System.currentTimeMillis();
        final Context app = c.getApplicationContext();
        new Thread(() -> {
            try { install(app, v, dark); }
            catch (Exception e) {
                if (e instanceof java.net.ConnectException || e instanceof java.net.SocketTimeoutException) lastTry = System.currentTimeMillis() - 17 * 60 * 1000;   // the NAS was starting again (Dec 24, 00:07: her build came with its own update): 3 min, not 20
                state = "nas: " + e.getMessage(); Log.w(TAG, "update " + v + ": " + e); Diag.add("update " + v + " from the NAS: " + e.getMessage()); }
            finally { busy = false; hisTap = false; }
        }).start();
    }

    /** build 72 (he said Dec 23: «عشان بعد كده تشتغل كويس بالليل وانت بتطورها و ماقفلش منك»): a look with no page of hers, from
     *  KeepService: while the screen is off on the charger, or when her face can't stay up. The new build installs in the
     *  dark: no light, no sound, and she stays asleep until he turns the screen on (22.5 holds). Only as the device
     *  owner: otherwise Android would light the screen with its question. */
    static void night(Context c) {
        final Context app = c.getApplicationContext();
        if (busy || own(app) != null) return;
        boolean dark = !MainActivity.interactive(app);
        if (dark && (!Owner.is(app) || !Keep.plugged(app))) return;
        try {
            Nas.Res r = Nas.fetch(app, "farida/home.json", 15000, true);
            if (r.code != 200) return;
            int v = new org.json.JSONObject(r.text()).optInt("app", 0);
            if (v > mine(app)) offer(app, v, dark);
        } catch (Exception e) { Log.w(TAG, "night look: " + e); }
    }

    static final String RAW = "https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/dist/";
    /** the same place, or the emulator check's own (-Pgit, farida/app/build.gradle) */
    static String git(Context c) { String s = c.getString(R.string.git_raw); return s.isEmpty() ? RAW : s; }
    static volatile long lastGit;
    static volatile int lookV = -2;   // the car: the newest number the last look saw; -2 = still looking, -1 = nobody answered
    static volatile int badGit;   // a version whose download didn't match its sha256: not tried again until a newer one

    /** Hourly (and once at start): the NAS first (the page offers its build through update(v)); when the NAS doesn't
     *  answer, GitHub raw dist/. */
    static void check(Context c) {
        final Context app = c.getApplicationContext();
        cleanup(app);
        if (busy || System.currentTimeMillis() - lastGit < every(app) * 5 / 6) return;
        lastGit = System.currentTimeMillis();
        new Thread(() -> {
            try {
                final boolean car = own(app) != null;
                Nas.Res r = car ? new Nas.Res() : Nas.fetch(app, "farida/home.json", 15000, true);
                if (r.code == 200) {   // the NAS is there: its home.json carries her new build (the page asks too; build 72: a broken page can't keep it away)
                    int nv = new org.json.JSONObject(r.text()).optInt("app", 0);
                    if (nv > mine(app)) offer(app, nv);
                    return;
                }
                String src = git(app), txt = null;
                if (car) {   // Dec 29 (his rule 1): at home the house's own copy, nothing out to the internet; away, or a house with no copy: GitHub
                    Nas.Res d = Nas.fetch(app, "dist/" + own(app) + "-version.json", 15000, false); String b = Nas.base(app);
                    if (d.code == 200 && !b.isEmpty()) { txt = d.text(); src = b + "/dist/"; }
                }
                if (!mayTake(app)) { lookV = -3; return; }   // (a person's phone: ~80 MB never by itself over mobile data; on any Wi-Fi, or when a finger asked)
                if (txt == null) {
                    HttpURLConnection h = (HttpURLConnection) new URL(git(app) + (car ? own(app) + "-version.json?t=" : "farida-version.json?t=") + System.currentTimeMillis() / 60000).openConnection();
                    h.setConnectTimeout(10000); h.setReadTimeout(20000); h.setUseCaches(false);
                    if (h.getResponseCode() != 200) { h.disconnect(); lookV = -1; return; }
                    java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
                    try (InputStream in = h.getInputStream()) { byte[] b = new byte[4096]; int n; while ((n = in.read(b)) > 0 && o.size() < 65536) o.write(b, 0, n); }
                    h.disconnect(); txt = o.toString("UTF-8");
                }
                if (Kid.build(app) && !MainActivity.inFront && (asks(app) || !Kid.mayInstall(app))) { lookV = -1; return; }   // (Android would ask, and nobody is looking: ~80 MB for nothing, again and again)
                org.json.JSONObject j = new org.json.JSONObject(txt);
                int v = j.optInt("versionCode", 0);
                String sha = j.optString("sha256", "").toLowerCase(); lookV = v;
                if (v > mine(app) && Kid.build(app) && asks(app) && !finger) { lookV = -4; state = "asks: waits for a finger on the version"; return; }   // (Jan 2, 2027, his rule: no question of Android's on the children's phones: only when a finger on this phone asks for the build)
                if (v <= mine(app) || v == badGit || handedLately(app, v) || refusedLately(app, v) || !claim()) return;
                try { fetchAndInstall(app, v, src + (car ? own(app) + ".apk" : "farida.apk"), sha, false); }
                catch (Exception e) {
                    state = "git: " + e.getMessage();
                    Log.w(TAG, "update " + v + " from GitHub: " + e); Diag.add("update " + v + " from GitHub: " + e.getMessage());
                    if (String.valueOf(e.getMessage()).startsWith("sha256")) badGit = v;
                }
                finally { busy = false; }
            } catch (Exception e) { if (lookV == -2) lookV = -1; Log.w(TAG, "update check: " + e); }
            finally { if (!busy) { hisTap = false; finger = false; } }
        }).start();
    }

    static void install(Context c, int v, boolean dark) throws Exception {
        String base = Nas.base(c);
        if (base.isEmpty()) throw new Exception("no NAS");
        fetchAndInstall(c, v, base + "/farida/app.apk", "", dark);
    }

    /** Dec 30 (Layan's phone stayed on 167 with 168 at the house): a girl's phone, and she isn't looking at Farida (another app, or
     *  the screen is off): nothing is cut, so a build goes on now. Her phone's screen is off most of the day: the tablet's «later, when it is on» never met it */
    static boolean unseen(Context c) { return Kid.build(c) && (!MainActivity.inFront || !MainActivity.interactive(c)); }
    /** how long between two looks: a girl's phone is on for a few minutes at a time, and asks only the house on her own Wi-Fi */
    static long every(Context c) { return (Kid.build(c) ? 10 : 60) * 60_000L; }

    /** Dec 31 (upd.js: «فريدة الجديدة بتنزل 36%»): how far her new build is: bytes here / of all; total -1 = none on its way */
    static volatile long dlGot, dlAll = -1; static volatile boolean putting;
    static String far() { long a = dlAll; return putting ? "in" : a <= 0 ? "" : Math.min(dlGot, a) + "/" + a; }

    static File file(Context c, int v) { return new File(c.getFilesDir(), "update-" + v + ".apk"); }

    /** older downloads (her own build or older) go: 65 MB each */
    static void cleanup(Context c) {
        int me = mine(c);
        File[] l = c.getFilesDir().listFiles();
        if (l == null) return;
        for (File f : l) {
            String n = f.getName();
            if (!n.startsWith("update-") || !n.endsWith(".apk")) continue;
            try { if (Integer.parseInt(n.substring(7, n.length() - 4)) <= me) f.delete(); } catch (Exception ignored) { }
        }
    }

    /** url → a file of hers (resumed where it stopped), its sha256 checked, then the installer. */
    static void fetchAndInstall(Context c, int v, String url, String sha, boolean dark) throws Exception {
        try { fetchThen(c, v, url, sha, dark); } finally { putting = false; }
    }
    private static void fetchThen(Context c, int v, String url, String sha, boolean dark) throws Exception {
        File f = file(c, v);
        String headerSha = download(c, url, f);   // (it may wait for a talk or a film to end: nothing on the screen then)
        if (sha.isEmpty()) sha = headerSha;
        String got = sha256(f);
        if (!sha.isEmpty() && !got.equals(sha)) { f.delete(); throw new Exception("sha256 mismatch for " + v); }
        meeting();
        // Dec 23 night: installing restarts her, and nothing kept it out of a talk: it waits until nobody has talked with her for a
        // minute and a half (20 min at most; his own tap on her build number doesn't wait), and never lights a dark screen
        for (int i = 0; !hisTap && !unseen(c) && Away.on() && MainActivity.interactive(c) && i < 1200; i++) { state = "waits: an app is open"; Thread.sleep(15_000); }   // (the children's film: five hours at most)
        final boolean ask = Kid.build(c) && asks(c);
        for (int i = 0; ask && i < 200 && (!MainActivity.inFront || !MainActivity.interactive(c) || (!hisTap && MainActivity.talkedWithin(20 * 1000))); i++) { state = "waits: Android will ask"; Thread.sleep(3000); }   // (ten minutes; its question is seen only while she is in front)
        if (ask && (!MainActivity.inFront || !MainActivity.interactive(c))) { lastTry = 0; return; }   // the file stays
        long t0 = System.currentTimeMillis();
        while (!ask && !hisTap && !unseen(c) && (Kid.build(c) || MainActivity.talkedWithin(90 * 1000)) && System.currentTimeMillis() - t0 < 20 * 60 * 1000) { state = MainActivity.talkedWithin(90 * 1000) ? "waits: she is talking" : "waits: she is in front"; Thread.sleep(3000); }   // (a girl may be in a game: until she leaves, 20 min at most)
        meeting();   // (one that began while it waited for the film or the talk)
        if (!dark && !Kid.build(c) && (MainActivity.screenOff || !MainActivity.interactive(c))) { state = "waits: the screen is off"; lastTry = 0; return; }   // the file stays: at the next look it only has to be installed
        state = "install " + v; putting = true;
        prefs(c).edit().putInt("upd_v", v).putLong("upd_t", System.currentTimeMillis()).commit();   // (before it is handed over: a refusal comes back within the second and takes this off again)
        try { installFile(c, v, f); } catch (Exception e) { prefs(c).edit().putLong("upd_t", 0).apply(); throw e; }
    }

    /** Download into f, resuming a part already there (Range: bytes=N-). → the server's X-Sha256 ("" if none). */
    static String download(String url, File f) throws Exception { return download(null, url, f); }
    private static String download(Context c, String url, File f) throws Exception {
        for (int round = 0; round < 3; round++) {
            if (c != null && !mayTake(c)) throw new Exception("the Wi-Fi is gone: the rest on the next one");   // (the part that came stays)
            long have = f.exists() ? f.length() : 0;
            HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
            h.setConnectTimeout(15000); h.setReadTimeout(60000); h.setUseCaches(false);
            if (have > 0) h.setRequestProperty("Range", "bytes=" + have + "-");
            try {
                int code = h.getResponseCode();
                String sha = String.valueOf(h.getHeaderField("X-Sha256") == null ? "" : h.getHeaderField("X-Sha256")).toLowerCase();
                if (code == 416 && have > 0) return sha;                       // all of it is here already
                boolean append = code == 206 && have > 0;
                if (code != 200 && code != 206) throw new Exception("answered " + code);
                long total = append ? have + h.getContentLengthLong() : h.getContentLengthLong();
                state = "download " + (have > 0 && append ? "resumed at " + (have >> 20) + " MB" : "from 0");
                long got = append ? have : 0; dlGot = got; dlAll = total;
                try (InputStream in = h.getInputStream(); OutputStream out = new FileOutputStream(f, append)) {
                    byte[] buf = new byte[1 << 16]; int n;
                    while ((n = in.read(buf)) > 0) { out.write(buf, 0, n); got += n; dlGot = got; }
                } catch (java.io.IOException e) {
                    if (round == 2) throw e;
                    state = "download cut at " + (got >> 20) + " MB"; Thread.sleep(5000); continue;   // the next round resumes
                }
                if (total > 0 && got != total) { if (round == 2) throw new Exception("short download " + got + "/" + total); continue; }
                return sha;
            } finally { dlAll = -1; h.disconnect(); }
        }
        throw new Exception("download failed");
    }

    static String sha256(File f) throws Exception {
        java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(f)) { byte[] b = new byte[1 << 16]; int n; while ((n = in.read(b)) > 0) md.update(b, 0, n); }
        StringBuilder hx = new StringBuilder();
        for (byte x : md.digest()) hx.append(String.format("%02x", x));
        return hx.toString();
    }

    /** Kid.move: another app of the house (the one Farida) handed to Android, which asks her; `done` hears the answer */
    static void handOver(Context c, File f, Intent done) throws Exception {
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL); sp.setAppPackageName(Kid.ONE);
        int id = pi.createSession(sp);
        boolean ok = false;
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("one.apk", 0, f.length())) {
                byte[] buf = new byte[1 << 16]; int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                s.fsync(out);
            }
            s.commit(PendingIntent.getBroadcast(c, id, done, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)).getIntentSender());
            ok = true;
        } finally { if (!ok) try { pi.abandonSession(id); } catch (Exception ignored) { } }
    }

    static void installFile(Context c, int v, File f) throws Exception {
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(c.getPackageName());
        if (Build.VERSION.SDK_INT >= 31 && !asks(c)) sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        if (asks(c)) for (PackageInstaller.SessionInfo o : pi.getMySessions()) if (c.getPackageName().equals(o.getAppPackageName())) try { pi.abandonSession(o.getSessionId()); } catch (Exception ignored) { }   // (questions nobody answered: 75 MB each)
        int id = pi.createSession(sp);
        boolean ok = false;
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = new FileInputStream(f); OutputStream out = s.openWrite("farida.apk", 0, f.length())) {
                byte[] buf = new byte[1 << 16]; int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                s.fsync(out);
            }
            // AutoTap answers the installer's «تثبيت» only for this: her own build v, handed over just now
            prefs(c).edit().putInt("ask_v", v).putLong("ask_t", System.currentTimeMillis()).commit();
            if (Car.on(c)) CarDebug.tapFor(c); else AutoTap.tapState = AutoTap.keepOn(c);
            BlackBox.why("an update to " + v);
            Intent done = new Intent(c, UpdateReceiver.class);
            int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(c, id, done, fl).getIntentSender());
            ok = true;
            Log.i(TAG, "update " + v + " handed to the installer");
        } finally {
            if (!ok) {
                try { pi.abandonSession(id); } catch (Exception ignored) { }
                prefs(c).edit().remove("ask_t").apply();   // nothing of hers waits: AutoTap must not answer anything now
            }
        }
    }
}
