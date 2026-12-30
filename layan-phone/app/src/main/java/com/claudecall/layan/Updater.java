package com.claudecall.layan;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;

/** A newer build of this app (dist/layan-version.json, a higher versionCode): downloaded, its sha256 checked, then installed.
 *  Build 5 (Dec 28, he said «عايز ال updates … تبقي فال back ground», she forgets to tap «تحديث»): asked every hour by
 *  UpJob even with the app closed, and when she leaves the app; Android 12+ installs it with no screen
 *  (USER_ACTION_NOT_REQUIRED: an app updating itself). Never while her board is on the screen (the install closes it):
 *  then it waits for her to leave. Android's own screen only where the phone still asks for it. */
final class Updater {
    static final String RAW = "https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/dist/";
    private static volatile boolean busy;

    static volatile boolean shown;   // the board is on her screen (MainActivity onStart / onStop)
    static volatile boolean talking;   // build 6: Farida is talking with her (the page's Pal.on): never an install under it
    /** the last look's answer, for a tap on the build number (Dec 29): "same" | "new <v>" | "fail" | "busy" */
    static volatile String res = "";

    /** his rule 11 (Dec 30): the RELEASE number, the highest versionCode of all the apps' dist/*version.json, for «✓ آخر نسخة» /
     *  «فيه أحدث: M» beside its number: at home asked of the house (/dist/ on its LAN door: the apps it keeps), away GitHub (all of them);
     *  -1 = no answer. Never installs anything; call it off the UI thread. */
    static final String[] HOUSE = { "version.json", "board-version.json", "layan-version.json", "koky-version.json", "farida-car-version.json" };
    static final String[] ALL = { "version.json", "board-version.json", "layan-version.json", "koky-version.json", "farida-car-version.json", "farida-version.json", "tv-version.json" };
    static int newest(final Context c) {
        int best = -1;
        String home = Nas.prefs(c).getString("nas", ""), pre = Nas.local24();
        if (!home.isEmpty() && pre != null && home.startsWith("http://" + pre)) {
            boolean any = false;
            for (String f : HOUSE) {
                try { Nas.Res hr = Nas.http(c, home + "/dist/" + f, "GET", null, 2500); if (hr.code == 200) { any = true; best = Math.max(best, new JSONObject(hr.text).optInt("versionCode", -1)); } } catch (Exception e) { /* the next */ }
            }
            if (any) return best;
        }
        for (String f : ALL) {
            try { best = Math.max(best, new JSONObject(new String(get(RAW + f + "?t=" + System.currentTimeMillis() / 60000, 64 * 1024), "UTF-8")).optInt("versionCode", -1)); } catch (Exception e) { /* the next */ }
        }
        return best;
    }

    static void check(final Context c) { check(c, null, false, false); }

    static void check(final Context c, final Runnable done) { check(c, done, false, false); }

    /** she left the board: asked at once, past the 10 minutes' wait (a look made while she was in it skipped the install) */
    static void onLeave(final Context c) { check(c, null, false, true); }

    /** asked on opening: only when the phone wanted her tap before (Installed kept `needTap`): Android's screen then */
    static void onOpen(final Context c) {
        if (Nas.prefs(c).getBoolean("needTap", false)) check(c, null, true, true);
    }

    /** evenShown: Android's screen over the board, for a build the phone wouldn't take without her tap.
     *  `stuck` = a build that asked for a tap or failed with the board closed: never fetched again in the background
     *  (no hourly download of the same file on her mobile data); the next open shows Android's screen for it. */
    static void check(final Context c, final Runnable done, final boolean evenShown, final boolean now0) {
        final long now = System.currentTimeMillis();
        if (busy || (!now0 && now - Nas.prefs(c).getLong("upAt", 0) < 10 * 60_000L)) { res = busy ? "busy" : "same"; if (done != null) done.run(); return; }
        res = "fail";
        busy = true;
        if (evenShown) Nas.prefs(c).edit().putBoolean("needTap", false).apply();
        new Thread(() -> {
            try {
                // Dec 29 (his rule 1: at home nothing goes out): the house's copy first on the home Wi-Fi (/dist/ on its LAN door: the NAS
                // keeps every app's newest build, 301bcfd), GitHub only away from home or while the house holds none yet (404)
                String src = RAW + "layan-version.json?t=" + now / 60000, apkAt = RAW + "layan.apk?v=";
                String home = Nas.prefs(c).getString("nas", ""), pre = Nas.local24(), hrText = "";
                if (!home.isEmpty() && pre != null && home.startsWith("http://" + pre)) {
                    Nas.Res hr = Nas.http(c, home + "/dist/layan-version.json", "GET", null, 2500);
                    if (hr.code == 200) { src = null; hrText = hr.text; apkAt = home + "/dist/layan.apk?v="; }
                    else if (hr.code != 404 && hr.code != 0) return;   // (the house answered but not now: asked again later; no answer or no copy yet = GitHub)
                }
                JSONObject j = new JSONObject(src == null ? hrText : new String(get(src, 64 * 1024), "UTF-8"));
                int v = j.optInt("versionCode", 0), mine = (int) (Build.VERSION.SDK_INT >= 28 ? c.getPackageManager().getPackageInfo(c.getPackageName(), 0).getLongVersionCode() : c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode);
                if (v <= mine) { if (!talking && !(shown && !evenShown)) Nas.prefs(c).edit().putLong("upAt", now).apply(); res = "same"; return; }
                if (talking) { res = "busy"; return; }   // (a newer one, never under her talk: a tap on the number hears «busy»)
                if (shown && !evenShown) return;   // on the screen: asked again when she leaves it (upAt not written)
                Nas.prefs(c).edit().putLong("upAt", now).apply();
                if (!evenShown && v == Nas.prefs(c).getInt("stuck", 0)) { Nas.prefs(c).edit().putBoolean("needTap", true).apply(); return; }
                // Dec 30: her next app is the tablet's whole Farida (~75 MB): streamed to a file, never held in memory, no 40 MB cap (164 stopped there in silence)
                java.io.File f = new java.io.File(c.getCacheDir(), "up.apk"); f.delete();
                String got = fetch(apkAt + v, f, 250L * 1024 * 1024);
                if (!got.equals(j.optString("sha256", "").toLowerCase())) { f.delete(); return; }
                PackageInstaller pi = c.getPackageManager().getPackageInstaller();
                for (PackageInstaller.SessionInfo old : pi.getMySessions()) { try { pi.abandonSession(old.getSessionId()); } catch (Throwable ignored) { } }
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(c.getPackageName());
                if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
                int id = pi.createSession(p);
                try (PackageInstaller.Session ss = pi.openSession(id)) {
                    try (OutputStream o = ss.openWrite("layan.apk", 0, f.length()); InputStream in = new java.io.FileInputStream(f)) { byte[] b = new byte[1 << 16]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); ss.fsync(o); }
                    f.delete();
                    if ((shown && !evenShown) || talking) { ss.abandon(); return; }   // she came back while it downloaded: not under her finger
                    Intent i = new Intent(c, Installed.class).putExtra("v", v);
                    int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                    ss.commit(PendingIntent.getBroadcast(c, id, i, fl).getIntentSender());
                    res = "new " + v;
                }
            } catch (Throwable ignored) {
            } finally { busy = false; if (done != null) done.run(); }
        }).start();
    }

    /** the file to f, its sha256 back (hex) */
    static String fetch(String url, java.io.File f, long max) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(15000); h.setReadTimeout(60000);
        MessageDigest md = MessageDigest.getInstance("SHA-256"); long size = 0;
        try (InputStream in = h.getInputStream(); OutputStream o = new java.io.FileOutputStream(f)) {
            byte[] b = new byte[65536]; int n;
            while ((n = in.read(b)) > 0) { o.write(b, 0, n); md.update(b, 0, n); size += n; if (size > max) throw new Exception("too big"); }
        } finally { h.disconnect(); }
        StringBuilder s = new StringBuilder(); for (byte x : md.digest()) s.append(String.format("%02x", x & 0xff));
        return s.toString();
    }

    static byte[] get(String url, int max) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(15000); h.setReadTimeout(60000);
        try (InputStream in = h.getInputStream()) {
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n;
            while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > max) throw new Exception("too big"); }
            return o.toByteArray();
        } finally { h.disconnect(); }
    }
}
