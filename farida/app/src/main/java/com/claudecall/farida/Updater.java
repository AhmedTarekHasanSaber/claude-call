package com.claudecall.farida;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.util.Log;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Farida 2: when the NAS can't be reached (a power cut, the phone's hotspot), she looks at GitHub raw dist/ herself, at
 * start and then hourly (MainActivity): dist/farida-version.json → a newer versionCode → dist/farida.apk into the same
 * installer, its sha256 checked while it streams when the version file carries one (a mismatch abandons the install).
 *
 * Her updates come from the NAS over the Wi-Fi (the NAS takes the newest build from GitHub's dist/ by itself):
 * downloaded into Android's installer. As the device owner it installs with no prompt; otherwise Android asks once
 * (the first time, to let Farida install apps), then a tap on «تثبيت».
 */
final class Updater {
    static final String TAG = "Farida";
    static volatile boolean busy;
    static volatile long lastTry;

    static int mine(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode; } catch (Exception e) { return 0; }
    }

    /** The NAS holds build `v`: take it when newer (one try every 20 min at most). */
    static void offer(Context c, int v) {
        if (v <= mine(c) || busy || System.currentTimeMillis() - lastTry < 20 * 60 * 1000) return;
        busy = true; lastTry = System.currentTimeMillis();
        final Context app = c.getApplicationContext();
        new Thread(() -> {
            try { install(app, v); }
            catch (Exception e) { Log.w(TAG, "update " + v + ": " + e); }
            finally { busy = false; }
        }).start();
    }

    static final String RAW = "https://raw.githubusercontent.com/AhmedTarekHasanSaber/claude-call/main/dist/";
    static volatile long lastGit;
    static volatile int badGit;   // a version whose download didn't match its sha256: not tried again until a newer one

    /** Hourly (and once at start): the NAS first (the page offers its build through update(v)); when the NAS doesn't
     *  answer, GitHub raw dist/. */
    static void check(Context c) {
        final Context app = c.getApplicationContext();
        if (busy || System.currentTimeMillis() - lastGit < 50 * 60 * 1000) return;
        lastGit = System.currentTimeMillis();
        new Thread(() -> {
            try {
                Nas.Res r = Nas.fetch(app, "farida/home.json", 8000, false);
                if (r.code == 200) return;   // the NAS is there: its home.json carries her new build (the page asks)
                HttpURLConnection h = (HttpURLConnection) new URL(RAW + "farida-version.json?t=" + System.currentTimeMillis() / 60000).openConnection();
                h.setConnectTimeout(8000); h.setReadTimeout(15000); h.setUseCaches(false);
                if (h.getResponseCode() != 200) { h.disconnect(); return; }
                java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream();
                try (InputStream in = h.getInputStream()) { byte[] b = new byte[4096]; int n; while ((n = in.read(b)) > 0 && o.size() < 65536) o.write(b, 0, n); }
                h.disconnect();
                org.json.JSONObject j = new org.json.JSONObject(o.toString("UTF-8"));
                int v = j.optInt("versionCode", 0);
                String sha = j.optString("sha256", "").toLowerCase();
                if (v <= mine(app) || v == badGit || busy) return;
                busy = true;
                try { download(app, v, RAW + "farida.apk", sha); Log.i(TAG, "update " + v + " from GitHub handed to the installer"); }
                catch (Exception e) { Log.w(TAG, "update " + v + " from GitHub: " + e); if (String.valueOf(e.getMessage()).startsWith("sha256")) badGit = v; }
                finally { busy = false; }
            } catch (Exception e) { Log.w(TAG, "update check: " + e); }
        }).start();
    }

    static void install(Context c, int v) throws Exception {
        String base = Nas.base(c);
        if (base.isEmpty()) throw new Exception("no NAS");
        download(c, v, base + "/farida/app.apk", "");
    }

    /** url → the installer (sha256 hex checked when given: a mismatch abandons the session, nothing is installed). */
    static void download(Context c, int v, String url, String sha) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(8000); h.setReadTimeout(60000);
        if (h.getResponseCode() != 200) throw new Exception("answered " + h.getResponseCode());
        long size = h.getContentLengthLong();
        java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(c.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = pi.createSession(sp);
        boolean ok = false;
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = h.getInputStream(); OutputStream out = s.openWrite("farida.apk", 0, size)) {
                byte[] buf = new byte[1 << 16]; int n; long got = 0;
                while ((n = in.read(buf)) > 0) { out.write(buf, 0, n); md.update(buf, 0, n); got += n; }
                s.fsync(out);
                if (size > 0 && got != size) throw new Exception("short download " + got + "/" + size);
            }
            if (!sha.isEmpty()) {
                StringBuilder hx = new StringBuilder();
                for (byte x : md.digest()) hx.append(String.format("%02x", x));
                if (!hx.toString().equals(sha)) throw new Exception("sha256 mismatch for " + v);
            }
            Intent done = new Intent(c, UpdateReceiver.class);
            int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(c, id, done, fl).getIntentSender());
            ok = true;
            Log.i(TAG, "update " + v + " handed to the installer");
        } finally {
            h.disconnect();
            if (!ok) try { pi.abandonSession(id); } catch (Exception ignored) { }
        }
    }
}
