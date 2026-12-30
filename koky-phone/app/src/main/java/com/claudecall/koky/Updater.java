package com.claudecall.koky;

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

/** A newer board app (dist/koky-version.json, a higher versionCode): downloaded, its sha256 checked, then installed.
 *  Build 5 (Dec 28, he said «عايز ال updates … تبقي فال back ground», she forgets to tap «تحديث»): asked every hour by
 *  UpJob even with the app closed, and when she leaves the app; Android 12+ installs it with no screen
 *  (USER_ACTION_NOT_REQUIRED: an app updating itself). Never while her board is on the screen (the install closes it):
 *  then it waits for her to leave. Android's own screen only where the phone still asks for it. */
final class Updater {
    static final String RAW = "https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/dist/";
    private static volatile boolean busy;

    /** the other apps' version files (rule 11's release number): what the house's LAN door gives, and what GitHub has */
    static final String[] HOUSE = { "version.json", "board-version.json", "layan-version.json", "farida-car-version.json" };
    static final String[] ALL = { "version.json", "board-version.json", "layan-version.json", "farida-car-version.json", "farida-version.json", "tv-version.json" };
    static volatile boolean shown;
    static volatile boolean talking;   // build 5: Farida is talking with her (the page's Pal.on): never an install under it   // the board is on her screen (MainActivity onStart / onStop)
    /** the last look's answer, for a tap on the build number (Dec 29): "same" | "new <v>" | "fail" | "busy" */
    static volatile String res = "";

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
                String src = house(c); JSONObject j = null;   // (Dec 29, every Farida app: the house's own copy on the home Wi-Fi first, GitHub only away or when it doesn't answer)
                if (!src.isEmpty()) { try { j = new JSONObject(new String(get(src + "koky-version.json?t=" + now / 60000, 64 * 1024), "UTF-8")); } catch (Throwable e) { src = ""; } }
                if (j == null) { src = RAW; j = new JSONObject(new String(get(RAW + "koky-version.json?t=" + now / 60000, 64 * 1024), "UTF-8")); }
                int v = j.optInt("versionCode", 0), mine = (int) (Build.VERSION.SDK_INT >= 28 ? c.getPackageManager().getPackageInfo(c.getPackageName(), 0).getLongVersionCode() : c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode);
                int rel = v;   // rule 11 (Dec 30): «✓ آخر نسخة» only at the RELEASE number = the highest versionCode of every app's dist file (the house serves its five, GitHub all)
                for (String f : src.equals(RAW) ? ALL : HOUSE) {
                    try { rel = Math.max(rel, new JSONObject(new String(get(src + f + "?t=" + now / 60000, 64 * 1024), "UTF-8")).optInt("versionCode", 0)); } catch (Throwable e) { /* one missing file never hides the rest */ }
                }
                Nas.prefs(c).edit().putInt("remoteV", rel).apply();
                if (shown && !evenShown) return;   // on the screen: asked again when she leaves it (upAt not written)
                if (v <= mine) { Nas.prefs(c).edit().putLong("upAt", now).apply(); res = "same"; return; }
                if (talking) { res = "busy"; return; }   // a newer one, but Farida is talking with her: never under the talk (asked again after it; upAt not written)
                Nas.prefs(c).edit().putLong("upAt", now).apply();
                if (!evenShown && v == Nas.prefs(c).getInt("stuck", 0)) { Nas.prefs(c).edit().putBoolean("needTap", true).apply(); return; }
                // Dec 30 (a bridge): her next app is the tablet's whole Farida (~75 MB): streamed to a file, never held in memory, no 40 MB cap (165 stopped there in silence)
                java.io.File f = new java.io.File(c.getCacheDir(), "up.apk"); f.delete();
                String got = fetch(src + "koky.apk?v=" + v, f, 250L * 1024 * 1024);
                if (!got.equals(j.optString("sha256", "").toLowerCase())) { f.delete(); return; }
                PackageInstaller pi = c.getPackageManager().getPackageInstaller();
                for (PackageInstaller.SessionInfo old : pi.getMySessions()) { try { pi.abandonSession(old.getSessionId()); } catch (Throwable ignored) { } }
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(c.getPackageName());
                if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
                int id = pi.createSession(p);
                try (PackageInstaller.Session ss = pi.openSession(id)) {
                    try (OutputStream o = ss.openWrite("koky.apk", 0, f.length()); InputStream in = new java.io.FileInputStream(f)) { byte[] b = new byte[1 << 16]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n); ss.fsync(o); }
                    f.delete();
                    if ((shown && !evenShown) || talking) { if (talking) res = "busy"; ss.abandon(); return; }   // she came back while it downloaded: not under her finger
                    Intent i = new Intent(c, Installed.class).putExtra("v", v);
                    int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                    ss.commit(PendingIntent.getBroadcast(c, id, i, fl).getIntentSender());
                    res = "new " + v;
                }
            } catch (Throwable ignored) {
            } finally { busy = false; if (done != null) done.run(); }
        }).start();
    }

    /** "http://<the house's LAN door>/dist/" while the phone is on the home Wi-Fi (the /24 it was found on), else "" */
    static String house(Context c) {
        String lan = Nas.prefs(c).getString("nas", ""), pre = Nas.local24();
        return !lan.isEmpty() && pre != null && lan.startsWith("http://" + pre) ? lan + "/dist/" : "";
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
        h.setConnectTimeout(url.startsWith("http://") ? 3000 : 15000); h.setReadTimeout(60000);
        try (InputStream in = h.getInputStream()) {
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[65536]; int n;
            while ((n = in.read(b)) > 0) { o.write(b, 0, n); if (o.size() > max) throw new Exception("too big"); }
            return o.toByteArray();
        } finally { h.disconnect(); }
    }
}
