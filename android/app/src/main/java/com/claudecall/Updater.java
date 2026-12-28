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
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Updates the app by itself, like an OTA: checks dist/version.json, downloads the new APK and
 * installs it through PackageInstaller. Android only lets an app update itself silently
 * (Android 12+) once it is the app's own "installer of record": the first update asks once,
 * every update after that goes in on its own. Android still checks the APK is signed with the
 * same key, so only our own builds can replace the app.
 * A call that is ringing or open is never cut by an update: it waits for the next check.
 */
public class Updater {
    public static final String VERSION_URL = WebSync.RAW + "dist/version.json";
    private static volatile boolean busy;

    public static long currentVersion(Context c) {
        try { return c.getPackageManager().getPackageInfo(c.getPackageName(), 0).getLongVersionCode(); }
        catch (Exception e) { return 0; }
    }

    /** manual: from the settings button (toasts the result). force: skip the time throttle. */
    public static void checkAsync(Context ctx, boolean manual) { checkAsync(ctx, manual, manual); }
    public static void checkAsync(Context ctx, boolean manual, boolean force) {
        Context c = ctx.getApplicationContext();
        if (busy) return;
        if (!force && System.currentTimeMillis() - Prefs.lastUpdateCheck(c) < 3600_000L) return;
        busy = true;
        new Thread(() -> {
            try {
                Prefs.setLastUpdateCheck(c, System.currentTimeMillis());
                HttpURLConnection h = (HttpURLConnection) new URL(VERSION_URL + "?t=" + System.currentTimeMillis()).openConnection();
                h.setUseCaches(false);
                JSONObject v;
                try (InputStream in = h.getInputStream()) { v = new JSONObject(new String(in.readAllBytes(), "UTF-8")); }
                if (v.getLong("versionCode") <= currentVersion(c)) { if (manual) toast(ctx, Prefs.t("عندك آخر نسخة ✅", "You have the latest version ✅")); return; }
                if (ListenService.callActive || !ListenService.queue.isEmpty()) return;   // never during a call
                if (manual) toast(ctx, Prefs.t("بنزّل النسخة الجديدة…", "Downloading the new version…"));
                File apk = download(c, WebSync.RAW + "dist/claude-call.apk?t=" + System.currentTimeMillis());
                install(c, apk, v.optLong("versionCode"));
            } catch (Exception e) {
                if (manual) toast(ctx, Prefs.t("مقدرتش أحدّث: ", "Couldn't update: ") + e.getMessage());
            } finally { busy = false; }
        }).start();
    }

    private static File download(Context c, String url) throws Exception {
        File f = new File(c.getCacheDir(), "update.apk");
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setUseCaches(false);
        h.setConnectTimeout(20000); h.setReadTimeout(60000);
        try (InputStream in = h.getInputStream(); OutputStream out = new FileOutputStream(f)) {
            byte[] b = new byte[64 * 1024]; int n;
            while ((n = in.read(b)) > 0) out.write(b, 0, n);
        }
        if (f.length() < 10_000) throw new Exception(Prefs.t("الملف ناقص", "The file is incomplete"));
        return f;
    }

    private static void install(Context c, File apk, long code) throws Exception {
        PackageInstaller pi = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(c.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = pi.createSession(p);
        try (PackageInstaller.Session s = pi.openSession(id)) {
            try (InputStream in = new FileInputStream(apk); OutputStream out = s.openWrite("app.apk", 0, apk.length())) {
                byte[] b = new byte[64 * 1024]; int n;
                while ((n = in.read(b)) > 0) out.write(b, 0, n);
                s.fsync(out);
            }
            Intent done = new Intent(c, Result.class).putExtra("code", code);
            PendingIntent cb = PendingIntent.getBroadcast(c, id, done, PendingIntent.FLAG_MUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            s.commit(cb.getIntentSender());
        }
    }

    static volatile Intent pending; static volatile long pendingCode, shownFor;
    /** the app is open: Android's one confirm for the waiting version, once per opening (not again on every resume of the same one) */
    public static void confirmIfPending(android.app.Activity a) {
        Intent p = pending; if (p == null) return;
        if (pendingCode <= currentVersion(a)) { pending = null; return; }
        if (ListenService.callActive || shownFor == pendingCode) return;
        shownFor = pendingCode;
        try { a.startActivity(p); } catch (Exception e) { pending = null; Prefs.setLastUpdateCheck(a, 0); }   // a stale session: look again now
    }
    /** who installed the app: "self" = it updates silently from now on (Android 12+), else the package that did */
    public static String installer(Context c) {
        try {
            String w = Build.VERSION.SDK_INT >= 30 ? c.getPackageManager().getInstallSourceInfo(c.getPackageName()).getInstallingPackageName()
                : c.getPackageManager().getInstallerPackageName(c.getPackageName());
            return c.getPackageName().equals(w) ? "self" : w == null ? "" : w;
        } catch (Exception e) { return ""; }
    }

    /** Where Android tells us how the install went. */
    public static class Result extends BroadcastReceiver {
        @Override public void onReceive(Context c, Intent i) {
            int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                // first time only (or Android older than 12): Android wants one tap to confirm
                Intent confirm = i.getParcelableExtra(Intent.EXTRA_INTENT);
                if (confirm == null) return;
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                // Dec 28 (he said «كل الapplication يبقى الinstallation بتاعها من جواها على طول»): Android's one tap is shown when he
                // opens the app (WebActivity.onResume → confirmIfPending), never as a pop-up over what he is doing; a quiet
                // notification meanwhile. Once the app has installed itself, it is the installer of record and the next ones need no tap.
                pending = confirm; pendingCode = i.getLongExtra("code", 0); shownFor = 0;
                WebActivity w = WebActivity.front; if (w != null) w.runOnUiThread(() -> confirmIfPending(w));
                ListenService.createChannels(c);
                PendingIntent pi = PendingIntent.getActivity(c, 9, confirm, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                Notification n = new Notification.Builder(c, ListenService.CH_SERVICE)
                        .setSmallIcon(android.R.drawable.stat_sys_download_done)
                        .setContentTitle(Prefs.t("نسخة جديدة من فريدة جاهزة", "A new version of Farida is ready"))
                        .setContentText(Prefs.t("دوس «تحديث» مرة واحدة، والجاي هيتحدّث لوحده", "Tap “Update” once; the next ones update by themselves"))
                        .setContentIntent(pi).setAutoCancel(true).build();
                c.getSystemService(NotificationManager.class).notify(3, n);
            } else if (st != PackageInstaller.STATUS_SUCCESS) {
                // try again in ~10 minutes (not on every keep-alive line: a lasting failure would download in a loop)
                Prefs.setLastUpdateCheck(c, System.currentTimeMillis() - 50 * 60_000L);
                android.util.Log.w("Updater", "install failed: " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
            }
        }
    }

    private static void toast(Context ctx, String s) {
        new android.os.Handler(android.os.Looper.getMainLooper()).post(() -> Toast.makeText(ctx, s, Toast.LENGTH_SHORT).show());
    }
}
