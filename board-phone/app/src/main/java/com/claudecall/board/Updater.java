package com.claudecall.board;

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

/** A newer board app (dist/board-version.json, a higher versionCode): downloaded, its sha256 checked, then installed.
 *  Build 5 (Dec 28, he said «عايز ال updates … تبقي فال back ground», she forgets to tap «تحديث»): asked every hour by
 *  UpJob even with the app closed, and when she leaves the app; Android 12+ installs it with no screen
 *  (USER_ACTION_NOT_REQUIRED: an app updating itself). Never while her board is on the screen (the install closes it):
 *  then it waits for her to leave. Android's own screen only where the phone still asks for it. */
final class Updater {
    static final String RAW = "https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/dist/";
    private static volatile boolean busy, installing;

    static volatile boolean shown;   // the board is on her screen (MainActivity onStart / onStop)
    /** the last look's answer, for a tap on the build number (Dec 29): "same" | "new <v>" | "fail" | "busy" */
    static volatile String res = "";
    /** Dec 31 (his rule for every app): while a new build comes down her screen says «فريدة الجديدة بتنزل» with the percent, then the install:
     *  "%N|got|total" while it downloads, "in" from the file's check to Android's answer, "" otherwise */
    static volatile String phase = "";
    static String state() {
        String ph = phase;
        if ("dl".equals(ph)) { long t = Nas.dlTotal, g = Nas.dlGot; return "%" + (t > 0 ? Math.min(100, g * 100 / t) : 0) + "|" + g + "|" + t; }   // (percent|bytes here|bytes in all: the bar, the megabytes and the time left)
        return ph;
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
                // the house first (Dec 29, his rule 1: on the home Wi-Fi nothing goes out to the internet; away, through its Tailscale);
                // GitHub only when the house doesn't answer at all
                Nas.Res h = Nas.call(c, "GET", "/dist/board-version.json", null);
                boolean fromHouse = h.code == 200 && h.text.contains("versionCode");
                if (h.code > 0 && !fromHouse && h.code != 404) { res = "same"; return; }   // (it answered, with nothing for it yet: asked again later, never the internet instead)
                JSONObject j = fromHouse ? new JSONObject(h.text) : new JSONObject(new String(get(RAW + "board-version.json?t=" + now / 60000, 64 * 1024), "UTF-8"));
                int v = j.optInt("versionCode", 0), mine = (int) (Build.VERSION.SDK_INT >= 28 ? c.getPackageManager().getPackageInfo(c.getPackageName(), 0).getLongVersionCode() : c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode);
                if (shown && !evenShown) return;   // on the screen: asked again when she leaves it (upAt not written)
                Nas.prefs(c).edit().putLong("upAt", now).apply();
                if (v <= mine) { res = "same"; part(c, 0, ""); return; }   // (nothing waits: its folder emptied)
                if (!evenShown && v == Nas.prefs(c).getInt("stuck", 0)) { Nas.prefs(c).edit().putBoolean("needTap", true).apply(); return; }
                if (!Nas.onWifi(c)) return;   // (Dec 30: the big file on Wi-Fi only, never on her mobile data; asked again on the Wi-Fi)
                String sha = j.optString("sha256", "").toLowerCase();
                java.io.File apk = part(c, v, sha);
                Nas.dlGot = apk.length(); Nas.dlTotal = 0; phase = "dl";
                if (fromHouse) {
                    Nas.Res a = Nas.call(c, "GET", "/dist/board.apk", null, true, apk);
                    if (a.code != 200) return;   // (cut: what came is kept, the rest at the next look)
                }
                else if (getTo(RAW + "board.apk?v=" + v, apk) != 200) return;
                phase = "in";
                if (!sha256(apk).equals(sha)) { apk.delete(); return; }   // (a wrong file is never resumed)
                PackageInstaller pi = c.getPackageManager().getPackageInstaller();
                for (PackageInstaller.SessionInfo old : pi.getMySessions()) { try { pi.abandonSession(old.getSessionId()); } catch (Throwable ignored) { } }
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(c.getPackageName());
                if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
                int id = pi.createSession(p);
                try (PackageInstaller.Session ss = pi.openSession(id)) {
                    try (OutputStream o = ss.openWrite("board.apk", 0, apk.length()); java.io.FileInputStream in = new java.io.FileInputStream(apk)) {
                        byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n);
                        ss.fsync(o);
                    }
                    if (shown && !evenShown) { ss.abandon(); return; }   // she came back while it downloaded: not under her finger
                    Intent i = new Intent(c, Installed.class).putExtra("v", v);
                    int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                    ss.commit(PendingIntent.getBroadcast(c, id, i, fl).getIntentSender());
                    res = "new " + v; installing = true;   // (the file stays till that build is on: a tap Android asks for later needs no new download)
                }
            } catch (Throwable ignored) {
            } finally { busy = false; if (!installing) phase = ""; installing = false; if (done != null) done.run(); }
        }).start();
    }

    /** where build v's file is gathered (kept between looks so a cut one goes on); any other build's piece is removed */
    static java.io.File part(Context c, int v, String sha) {
        java.io.File d = new java.io.File(c.getNoBackupFilesDir(), "up"); d.mkdirs();
        String name = "board-" + v + "-" + (sha.length() >= 12 ? sha.substring(0, 12) : "x") + ".apk";
        java.io.File[] old = d.listFiles();
        if (old != null) for (java.io.File f : old) if (!f.getName().equals(name)) f.delete();
        return new java.io.File(d, name);
    }

    static String sha256(java.io.File f) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new java.io.FileInputStream(f)) { byte[] b = new byte[65536]; int n; while ((n = in.read(b)) > 0) md.update(b, 0, n); }
        StringBuilder s = new StringBuilder(); for (byte x : md.digest()) s.append(String.format("%02x", x & 0xff));
        return s.toString();
    }

    /** GitHub's file into f, resumed from what f holds */
    static int getTo(String url, java.io.File f) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(15000); h.setReadTimeout(60000);
        try { return Nas.toFile(h, f); } finally { h.disconnect(); }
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
