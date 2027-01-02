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
                // Dec 29 (his rule 1, «local at home»): on the house Wi-Fi the house's own copy first (/dist/ on its LAN door), GitHub
                // only away or when the house doesn't answer; the APK's sha256 is checked when the json has it
                boolean home = Lan.homeSure(c);   // home (Dec 30, rules 1-2): the house's copy only, never GitHub
                String lan = ListenService.lanUp || home ? Prefs.lanBase(c) : "", from = "";
                JSONObject v = null;
                if (!lan.isEmpty()) { try { v = json(lan + "/dist/version.json?t=" + System.currentTimeMillis(), 5000); from = lan + "/dist/"; } catch (Exception ignored) { } }
                Prefs.setLastUpdateCheck(c, System.currentTimeMillis() - (v != null || !home ? 0 : 50 * 60_000L));   // (the house didn't answer: asked again in 10 min)
                if (v == null && home) { if (manual) toast(ctx, Prefs.t("البيت مش بيرد دلوقتي، هجرّب تاني", "The house isn't answering now, I'll try again")); return; }
                if (v == null) { v = json(VERSION_URL + "?t=" + System.currentTimeMillis(), 20000); from = WebSync.RAW + "dist/"; }
                if (v.getLong("versionCode") <= currentVersion(c)) { if (manual) toast(ctx, Prefs.t("دي آخر نسخة ✓", "This is the latest version ✓")); return; }
                if (ListenService.callActive || !ListenService.queue.isEmpty()) return;   // never during a call
                if (manual) toast(ctx, Prefs.t("لقيت النسخة " + v.getLong("versionCode") + "، بتنزل وهرجع على طول", "Found version " + v.getLong("versionCode") + ", it comes down and I'll be right back"));
                upCode = v.optLong("versionCode");
                String sha = v.optString("sha256", "");
                File apk;
                try { apk = download(c, from + "claude-call.apk?t=" + System.currentTimeMillis(), sha); }
                catch (Exception e) { if (from.startsWith(WebSync.RAW) || home) throw e; apk = download(c, WebSync.RAW + "dist/claude-call.apk?t=" + System.currentTimeMillis(), sha); }
                upSt = "inst"; install(c, apk, v.optLong("versionCode"));
            } catch (Exception e) {
                upSt = "";
                if (manual) toast(ctx, Prefs.t("مقدرتش أحدّث: ", "Couldn't update: ") + e.getMessage());
            } finally { busy = false; }
        }).start();
    }

    private static JSONObject json(String url, int ms) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setUseCaches(false); h.setConnectTimeout(ms); h.setReadTimeout(ms);
        try (InputStream in = h.getInputStream()) { return new JSONObject(new String(in.readAllBytes(), "UTF-8")); } finally { h.disconnect(); }
    }

    // Dec 31 (his rule: every app shows «فريدة الجديدة بتنزل» with the percent, a bar, the megabytes and the time left, then the install):
    // where the download stands, read by the page through JsBridge.updProg(); "" = nothing going on
    public static volatile String upSt = "";
    public static volatile long upDone, upAll, upT0, upCode;
    public static String progJson() {
        try { return new JSONObject().put("st", upSt).put("done", upDone).put("all", upAll).put("t0", upT0).put("code", upCode).put("now", System.currentTimeMillis()).toString(); }
        catch (Exception e) { return "{}"; }
    }

    private static File download(Context c, String url, String sha) throws Exception {
        File f = new File(c.getCacheDir(), "update.apk");
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setUseCaches(false);
        h.setConnectTimeout(20000); h.setReadTimeout(60000);
        try (InputStream in = h.getInputStream(); OutputStream out = new FileOutputStream(f)) {
            upAll = Math.max(0, h.getContentLengthLong()); upDone = 0; upT0 = System.currentTimeMillis(); upSt = "dl";
            byte[] b = new byte[64 * 1024]; int n;
            while ((n = in.read(b)) > 0) { out.write(b, 0, n); upDone += n; }
        } catch (Exception e) { upSt = ""; throw e; }
        upSt = "chk";
        if (f.length() < 10_000) throw new Exception(Prefs.t("الملف ناقص", "The file is incomplete"));
        if (sha != null && sha.length() == 64) {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            try (InputStream in = new java.io.FileInputStream(f)) { byte[] b = new byte[64 * 1024]; int n; while ((n = in.read(b)) > 0) md.update(b, 0, n); }
            StringBuilder hx = new StringBuilder(); for (byte x : md.digest()) hx.append(String.format("%02x", x));
            if (!hx.toString().equalsIgnoreCase(sha)) { f.delete(); throw new Exception(Prefs.t("الملف مش سليم", "The file doesn't match")); }
        }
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
            // Dec 31 (he still sees a pop-up at each update): what Android said of the last install, kept over the restart it brings,
            // so the house can tell Android's own confirm («tap») from Play Protect's scan card (which comes after an «ok»)
            try { c.getSharedPreferences("cc", Context.MODE_PRIVATE).edit().putString("upLast", st == PackageInstaller.STATUS_SUCCESS ? "ok"
                : st == PackageInstaller.STATUS_PENDING_USER_ACTION ? "tap" : ("fail" + st)).putLong("upLastAt", System.currentTimeMillis() / 1000).apply(); } catch (Exception e) {}
            if (st != PackageInstaller.STATUS_SUCCESS) upSt = st == PackageInstaller.STATUS_PENDING_USER_ACTION ? "tap" : "";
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
