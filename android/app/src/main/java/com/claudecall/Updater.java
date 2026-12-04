package com.claudecall;

import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Checks version.json on GitHub Pages. The app never installs code itself:
 * when a newer APK exists it only shows a notification that opens the download page.
 * (The UI and voice logic update on their own because they load from the web.)
 */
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
        if (!manual && System.currentTimeMillis() - Prefs.lastUpdateCheck(c) < 6 * 3600_000L) return;
        busy = true;
        new Thread(() -> {
            try {
                Prefs.setLastUpdateCheck(c, System.currentTimeMillis());
                HttpURLConnection h = (HttpURLConnection) new URL(VERSION_URL + "?t=" + System.currentTimeMillis()).openConnection();
                h.setUseCaches(false);
                JSONObject v;
                try (InputStream in = h.getInputStream()) { v = new JSONObject(new String(in.readAllBytes(), "UTF-8")); }
                if (v.getLong("versionCode") <= currentVersion(c)) { if (manual) toast(ctx, "عندك آخر نسخة ✅"); return; }
                notifyUpdate(c, v.getString("apk"));
                if (manual) toast(ctx, "فيه نسخة جديدة، شوف الإشعار");
            } catch (Exception e) {
                if (manual) toast(ctx, "مقدرتش أتشيك على التحديث");
            } finally { busy = false; }
        }).start();
    }

    private static void notifyUpdate(Context c, String apkUrl) {
        ListenService.createChannels(c);
        PendingIntent pi = PendingIntent.getActivity(c, 9,
                new Intent(Intent.ACTION_VIEW, Uri.parse(apkUrl)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_IMMUTABLE);
        Notification n = new Notification.Builder(c, ListenService.CH_SERVICE)
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle("نسخة جديدة من Claude Call")
                .setContentText("دوس عشان تنزّلها")
                .setContentIntent(pi).setAutoCancel(true).build();
        c.getSystemService(NotificationManager.class).notify(3, n);
    }

    private static void toast(Context ctx, String s) {
        new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> Toast.makeText(ctx, s, Toast.LENGTH_SHORT).show());
    }
}
