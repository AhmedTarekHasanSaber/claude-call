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

    static void install(Context c, int v) throws Exception {
        String base = Nas.base(c);
        if (base.isEmpty()) throw new Exception("no NAS");
        HttpURLConnection h = (HttpURLConnection) new URL(base + "/farida/app.apk").openConnection();
        h.setConnectTimeout(4000); h.setReadTimeout(60000);
        if (h.getResponseCode() != 200) throw new Exception("NAS answered " + h.getResponseCode());
        long size = h.getContentLengthLong();
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams sp = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        sp.setAppPackageName(c.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) sp.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = pi.createSession(sp);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = h.getInputStream(); OutputStream out = s.openWrite("farida.apk", 0, size)) {
                byte[] buf = new byte[1 << 16]; int n; long got = 0;
                while ((n = in.read(buf)) > 0) { out.write(buf, 0, n); got += n; }
                s.fsync(out);
                if (size > 0 && got != size) throw new Exception("short download " + got + "/" + size);
            }
            Intent done = new Intent(c, UpdateReceiver.class);
            int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(c, id, done, fl).getIntentSender());
            Log.i(TAG, "update " + v + " handed to the installer");
        } finally { h.disconnect(); }
    }
}
