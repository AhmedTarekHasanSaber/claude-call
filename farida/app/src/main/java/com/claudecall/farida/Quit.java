package com.claudecall.farida;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Log;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * His hidden kill switch (build 23, he said Dec 20: «لما ادوس دوسه طويله عال version number يقفل ال app ك hidden kill
 * switch»): a long press on her build number (app.js) calls FaridaNative.quit() and her app closes for real until he
 * opens it again: his tap on her icon, the tablet restarting, or an update of hers installing. Until then nothing of
 * hers brings her back by itself: she stops being the tablet's home, her Tailscale and her other processes end, and a
 * start that isn't one of those three (the NAS's «am start -n», an old restart alarm) finds her closed and goes.
 *
 * The mark lives in her prefs (quit_at = when, quit_v = her build then, quit_bootn / quit_boot = which power-on), so a
 * restart or an update she missed while she was dead (no BootReceiver ran) still counts: closed() checks them itself.
 */
final class Quit {
    static final String TAG = "Farida";
    static final String AT = "quit_at", V = "quit_v", BOOT = "quit_boot", BOOTN = "quit_bootn";
    private static final AtomicBoolean going = new AtomicBoolean();

    private Quit() { }

    static int build(Context c) {
        try { return (int) c.getPackageManager().getPackageInfo(c.getPackageName(), 0).versionCode; } catch (Throwable t) { return -1; }
    }
    /** which power-on this is: Android's boot count, else the wall time it started (a minute either way is the same one) */
    static int bootN(Context c) {
        try { return Settings.Global.getInt(c.getContentResolver(), Settings.Global.BOOT_COUNT, -1); } catch (Throwable t) { return -1; }
    }
    static long bootAt() { return System.currentTimeMillis() - SystemClock.elapsedRealtime(); }

    /** he closed her and none of the three ways back happened yet */
    static boolean closed(Context c) {
        SharedPreferences p = Nas.prefs(c);
        long at = p.getLong(AT, 0);
        if (at <= 0) return false;
        if (p.getInt(V, -1) != build(c)) { clear(c, "an update"); return false; }
        int n = p.getInt(BOOTN, -1), now = bootN(c);
        boolean sameBoot = n >= 0 && now >= 0 ? n == now : Math.abs(p.getLong(BOOT, 0) - bootAt()) < 60_000;
        if (!sameBoot) { clear(c, "a restart"); return false; }
        return true;
    }

    /** the mark off (his icon, a restart, an update); her diag says so at her next report */
    static void clear(Context c, String why) {
        SharedPreferences p = Nas.prefs(c);
        long at = p.getLong(AT, 0);
        if (at <= 0) return;
        p.edit().remove(AT).remove(V).remove(BOOT).remove(BOOTN).commit();
        try { Keep.closedMark(c).delete(); } catch (Throwable ignored) { }
        long mins = Math.max(0, (System.currentTimeMillis() - at) / 60000);
        Diag.add("open again after the kill switch (" + why + ", closed " + mins + " min)");
        Log.i(TAG, "kill switch cleared: " + why);
    }

    /** MainActivity.onCreate: true = stay closed (the activity finishes at once). His tap on her icon opens her (the mark
     *  goes, she is home again as always). A HOME start while closed (Android still counts her as the home: the clear
     *  didn't take, or the home button) goes to the tablet's own launcher instead, so the kill switch holds; a home
     *  screen that just closes itself is started again by Android at once (a loop with a black screen), so with no
     *  other launcher at all she opens and the mark goes. Anything else (the NAS's am start -n, an old restart alarm) waits. */
    static boolean stay(Activity a, Intent i) {
        if (!closed(a)) return false;
        String act = i == null ? null : i.getAction();
        if (Intent.ACTION_MAIN.equals(act) && i.hasCategory(Intent.CATEGORY_LAUNCHER)) { clear(a, "his tap on her icon"); return false; }
        if (Intent.ACTION_MAIN.equals(act) && i.hasCategory(Intent.CATEGORY_HOME)) {
            if (otherHome(a)) { Log.i(TAG, "kill switch: a home start went to the tablet's launcher"); return true; }
            clear(a, "the home screen"); return false;
        }
        Log.i(TAG, "kill switch: stays closed (" + i + ")");
        return true;
    }

    /** the tablet's own launcher (not hers, not the boot-time FallbackHome, not the setup wizard), opened in her place:
     *  true = it was started */
    static boolean otherHome(Activity a) {
        try {
            Intent h = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
            List<android.content.pm.ResolveInfo> rs = a.getPackageManager().queryIntentActivities(h, 0);
            android.content.pm.ActivityInfo best = null;
            for (android.content.pm.ResolveInfo r : rs) {
                android.content.pm.ActivityInfo x = r.activityInfo;
                if (x == null || a.getPackageName().equals(x.packageName) || x.name == null || x.name.endsWith("FallbackHome")
                        || "com.android.settings".equals(x.packageName) || x.packageName.contains("provision") || x.packageName.contains("setupwizard")) continue;
                boolean sys = x.applicationInfo != null && (x.applicationInfo.flags & android.content.pm.ApplicationInfo.FLAG_SYSTEM) != 0;
                if (best == null || (sys && (best.applicationInfo == null || (best.applicationInfo.flags & android.content.pm.ApplicationInfo.FLAG_SYSTEM) == 0))) best = x;
            }
            if (best == null) return false;
            a.startActivity(new Intent(h).setComponent(new ComponentName(best.packageName, best.name)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (Throwable t) { Log.w(TAG, "quit other home: " + t); return false; }
    }

    /** FaridaNative.quit() (on the UI thread, once): the mark, not home any more, her last diag line to the NAS (≤ 1.5 s),
     *  then everything of hers ends. */
    static void now(Activity a, long upSince, float lux) {
        if (!going.compareAndSet(false, true)) return;
        Context c = a.getApplicationContext();
        if (Car.kid(c)) { going.set(false); a.finishAndRemoveTask(); return; }   // a phone's app: it closes, her icon opens it again
        SharedPreferences p = Nas.prefs(c);
        p.edit().putLong(AT, System.currentTimeMillis()).putInt(V, build(c)).putInt(BOOTN, bootN(c)).putLong(BOOT, bootAt())
                .remove("ask_t").commit();   // no update question waiting for AutoTap either
        try { Keep.closedMark(c).createNewFile(); } catch (Throwable t) { Log.w(TAG, "quit mark: " + t); }   // for ":ts" (it never reads her settings)
        Keep.stop(c); Wifi.stop();   // build 72: her service, her ten minutes' bell; build 80: the Wi-Fi's switch, and airplane mode's, are his again
        final boolean met = Meet.quit();   // build 85: a meeting that is on ends as one, and the tablet's sounds are his again
        BlackBox.why("closed by him (kill switch)");
        String home = notHome(c), tap = autoTapOff(c);
        cancelRestart(c);
        Diag.add("closed by him (kill switch): home " + home + ", autotap " + tap);
        Log.i(TAG, "kill switch: closing (home " + home + ", autotap " + tap + ")");
        Handler ui = new Handler(Looper.getMainLooper());
        AtomicBoolean ended = new AtomicBoolean();
        Runnable end = () -> { if (ended.compareAndSet(false, true)) end(a); };
        final int ack = p.getInt("ctl_seq", 0);
        new Thread(() -> {
            if (met) Meet.closing(1_500);
            try { Diag.send(a, true, lux, upSince, ack); } catch (Throwable ignored) { }   // a command waiting for her is left (she's closing)
            ui.post(end);
        }, "farida-quit").start();
        ui.postDelayed(end, met ? 3000 : 1500);   // the NAS out of reach: she doesn't wait for it
    }

    /** she stops being the tablet's home: the device owner's persistent one, and the plain preferred one (the NAS sets
     *  that with set-home-activity when she isn't owner). → "off" | "off, still" (another rule still picks her) | "err" */
    static String notHome(Context c) {
        String r = "off";
        try {
            if (Owner.is(c)) {
                DevicePolicyManager dpm = (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE);
                dpm.clearPackagePersistentPreferredActivities(new ComponentName(c, Admin.class), c.getPackageName());
            }
        } catch (Throwable t) { Log.w(TAG, "quit owner home: " + t); r = "err"; }
        try { c.getPackageManager().clearPackagePreferredActivities(c.getPackageName()); }
        catch (Throwable t) { Log.w(TAG, "quit home: " + t); r = "err"; }
        if ("off".equals(r) && Diag.isHome(c)) r = "off, still";
        return r;
    }

    /** her accessibility service keeps her process bound while it's on: off while she's closed (only when she may write
     *  the setting; AutoTap.keepOn puts it back at her next start). → "off" | "not on" | "kept (no permission)" | "err" */
    static String autoTapOff(Context c) {
        try {
            ContentResolver r = c.getContentResolver();
            String cur = Settings.Secure.getString(r, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
            if (!AutoTap.listed(cur)) return "not on";
            if (c.checkSelfPermission("android.permission.WRITE_SECURE_SETTINGS") != PackageManager.PERMISSION_GRANTED) return "kept (no permission)";
            List<String> keep = new ArrayList<>();
            for (String x : cur.split(":"))
                if (!x.isEmpty() && !x.equalsIgnoreCase(AutoTap.SHORT) && !x.equalsIgnoreCase(AutoTap.LONG)) keep.add(x);
            Settings.Secure.putString(r, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES, String.join(":", keep));
            AutoTap.tapState = "off (kill switch)";
            return "off";
        } catch (Throwable t) { Log.w(TAG, "quit autotap: " + t); return "err"; }
    }

    /** a «house farida restart» alarm set just before (MainActivity.restartApp, request 9) mustn't open her again */
    static void cancelRestart(Context c) {
        try {
            PendingIntent pi = PendingIntent.getActivity(c, 9, Keep.homeIntent(c), PendingIntent.FLAG_NO_CREATE | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
            if (pi == null) return;
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            if (am != null) am.cancel(pi);
            pi.cancel();
        } catch (Throwable t) { Log.w(TAG, "quit alarm: " + t); }
    }

    /** her Tailscale (its own START_STICKY process: stopped first, or Android starts it again), her other processes,
     *  her screen and its task, then this process */
    static void end(Activity a) {
        Context c = a.getApplicationContext();
        try { c.stopService(new Intent(c, TsService.class)); } catch (Throwable ignored) { }
        try { c.stopService(new Intent(c, MeetService.class)); } catch (Throwable ignored) { }
        Keep.stop(c);
        int me = android.os.Process.myPid();
        try {
            ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            List<ActivityManager.RunningAppProcessInfo> ps = am == null ? null : am.getRunningAppProcesses();
            if (ps != null) for (ActivityManager.RunningAppProcessInfo p : ps)
                if (p.pid != me && p.processName != null && p.processName.startsWith(c.getPackageName())) android.os.Process.killProcess(p.pid);
        } catch (Throwable t) { Log.w(TAG, "quit procs: " + t); }
        try { a.finishAndRemoveTask(); } catch (Throwable ignored) { }
        try { a.finishAffinity(); } catch (Throwable ignored) { }
        new Handler(Looper.getMainLooper()).postDelayed(() -> android.os.Process.killProcess(me), 250);
    }
}
