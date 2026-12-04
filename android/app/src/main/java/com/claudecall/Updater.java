package com.claudecall;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Self-update: reads version.json from GitHub Pages and installs a newer APK. */
public class Updater {
    public static final String VERSION_URL = "https://ahmedtarekhasansaber.github.io/claude-call/version.json";
    private static volatile boolean busy;

    public static long currentVersion(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).getLongVersionCode(); }
        catch (Exception e) { return 0; }
    }

    public static void checkAsync(Context ctx, boolean manual) {
        Context c = ctx.getApplicationContext();
        if (busy) return;
        if (!manual && System.currentTimeMillis() - Prefs.lastUpdateCheck(c) < 3 * 3600_000L) return;
        busy = true;
        new Thread(() -> {
            try {
                Prefs.setLastUpdateCheck(c, System.currentTimeMillis());
                HttpURLConnection h = (HttpURLConnection) new URL(VERSION_URL + "?t=" + System.currentTimeMillis()).openConnection();
                h.setUseCaches(false);
                JSONObject v;
                try (InputStream in = h.getInputStream()) { v = new JSONObject(new String(in.readAllBytes(), "UTF-8")); }
                long latest = v.getLong("versionCode");
                if (latest <= currentVersion(c)) { if (manual) toast(ctx, "عندك آخر نسخة ✅"); return; }
                if (manual) toast(ctx, "بنزّل التحديث…");
                install(c, v.getString("apk"));
            } catch (Exception e) {
                if (manual) toast(ctx, "مقدرتش أتشيك على التحديث");
            } finally { busy = false; }
        }).start();
    }

    private static void toast(Context ctx, String s) {
        new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> Toast.makeText(ctx, s, Toast.LENGTH_SHORT).show());
    }

    private static void install(Context c, String apkUrl) throws Exception {
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(c.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = pi.createSession(p);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            HttpURLConnection h = (HttpURLConnection) new URL(apkUrl).openConnection();
            try (InputStream in = h.getInputStream(); OutputStream out = s.openWrite("app.apk", 0, -1)) {
                in.transferTo(out);
                s.fsync(out);
            }
            Intent i = new Intent(c, Result.class);
            PendingIntent cb = PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            s.commit(cb.getIntentSender());
        }
    }

    /** Receives install status; asks the user only when Android insists. */
    public static class Result extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) {
            int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, -1);
            if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent confirm = i.getParcelableExtra(Intent.EXTRA_INTENT);
                if (confirm == null) return;
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try { c.startActivity(confirm); } catch (Exception ignored) { }
                PendingIntent pi = PendingIntent.getActivity(c, 9, confirm, PendingIntent.FLAG_IMMUTABLE);
                ListenService.createChannels(c);
                Notification n = new Notification.Builder(c, ListenService.CH_SERVICE)
                        .setSmallIcon(android.R.drawable.stat_sys_download_done)
                        .setContentTitle("تحديث Claude Call جاهز")
                        .setContentText("دوس عشان تثبّته")
                        .setContentIntent(pi).setAutoCancel(true).build();
                c.getSystemService(NotificationManager.class).notify(3, n);
            }
        }
    }
}
