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

/** A newer board app (dist/board-version.json, a higher versionCode): downloaded, its sha256 checked, then Android's own
 *  «تحديث» screen. At most once in 6 h, when the app is opened. */
final class Updater {
    static final String RAW = "https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/dist/";
    private static volatile boolean busy;

    static void check(final Context c) {
        final long now = System.currentTimeMillis();
        if (busy || now - Nas.prefs(c).getLong("upAt", 0) < 6 * 3600_000L) return;
        busy = true;
        new Thread(() -> {
            try {
                JSONObject j = new JSONObject(new String(get(RAW + "board-version.json?t=" + now / 60000, 64 * 1024), "UTF-8"));
                Nas.prefs(c).edit().putLong("upAt", now).apply();   // (no answer: asked again the next time it is opened)
                int v = j.optInt("versionCode", 0), mine = (int) (Build.VERSION.SDK_INT >= 28 ? c.getPackageManager().getPackageInfo(c.getPackageName(), 0).getLongVersionCode() : c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode);
                if (v <= mine) return;
                byte[] apk = get(RAW + "board.apk?v=" + v, 40 * 1024 * 1024);
                MessageDigest md = MessageDigest.getInstance("SHA-256"); StringBuilder s = new StringBuilder();
                for (byte x : md.digest(apk)) s.append(String.format("%02x", x & 0xff));
                if (!s.toString().equals(j.optString("sha256", "").toLowerCase())) return;
                PackageInstaller pi = c.getPackageManager().getPackageInstaller();
                PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                p.setAppPackageName(c.getPackageName());
                int id = pi.createSession(p);
                try (PackageInstaller.Session ss = pi.openSession(id)) {
                    try (OutputStream o = ss.openWrite("board.apk", 0, apk.length)) { o.write(apk); ss.fsync(o); }
                    Intent i = new Intent(c, Installed.class);
                    int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                    ss.commit(PendingIntent.getBroadcast(c, id, i, fl).getIntentSender());
                }
            } catch (Throwable ignored) {
            } finally { busy = false; }
        }).start();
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
