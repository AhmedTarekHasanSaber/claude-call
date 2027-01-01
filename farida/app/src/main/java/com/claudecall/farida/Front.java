package com.claudecall.farida;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Process;

import java.util.HashMap;
import java.util.Map;

/**
 * Which app has the screen, from Android's own «usage access» and nothing else: no service that can read or touch a screen (Jan 1, 2027, 23:20: ONE file for the phones, the tablet and the car, and Google refuses
 * a file with such a service). In the car it stands in for CarHands' `top` (over the map she is a voice only, and the map comes back after Spotify); on the tablet it finds a film left in a little window.
 * Names of apps only, kept in memory, never sent. The leave is Android's page «usage access»: the house gives it over adb (agent.py _farida_take_over, farida-car/install.ps1), or his finger once in the car.
 */
final class Front {
    private Front() { }
    private static final Object LOCK = new Object();
    private static Handler h;
    private static long from;

    static boolean may(Context c) {
        try {
            AppOpsManager a = (AppOpsManager) c.getSystemService(Context.APP_OPS_SERVICE);
            int m = a.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), c.getPackageName());
            return m == AppOpsManager.MODE_ALLOWED || m == AppOpsManager.MODE_DEFAULT && c.checkSelfPermission(android.Manifest.permission.PACKAGE_USAGE_STATS) == android.content.pm.PackageManager.PERMISSION_GRANTED;
        } catch (Throwable t) { return false; }
    }
    /** a shade, a keyboard or Android's own questions aren't an app in front (as CarHands) */
    private static boolean app(String p) { return p != null && !p.equals("com.android.systemui") && !p.startsWith("com.android.inputmethod") && !p.contains("keyboard") && !p.contains("permissioncontroller"); }

    /** look now: the last app that came to the front since the look before. → the app, "" = not known (no leave) */
    static String now(Context c) {
        if (CarHands.bound) return CarHands.top;
        synchronized (LOCK) {
            if (!may(c)) { if (from > 0) { from = 0; CarHands.top = Car.top = ""; } return ""; }
            long t = System.currentTimeMillis(); String p = null;
            try {
                UsageEvents e = ((UsageStatsManager) c.getSystemService(Context.USAGE_STATS_SERVICE)).queryEvents(from == 0 || from > t ? t - 12 * 3600_000L : from - 3000, t); UsageEvents.Event x = new UsageEvents.Event();
                while (e != null && e.hasNextEvent()) { e.getNextEvent(x); if (x.getEventType() == UsageEvents.Event.MOVE_TO_FOREGROUND && app(x.getPackageName())) p = x.getPackageName(); }
                from = t;
            } catch (Throwable ignored) { }   // (a phone still locked after a start: the next look)
            if (p != null) CarHands.top = Car.top = p;
            return CarHands.top;
        }
    }

    /** the car alone, while she runs: every two seconds with the screen on */
    static void start(Context c0) {
        final Context c = c0.getApplicationContext(); if (!Car.on(c) || AutoTap.there(c)) return;
        synchronized (LOCK) { if (h != null) return; HandlerThread t = new HandlerThread("front", Process.THREAD_PRIORITY_BACKGROUND); t.start(); h = new Handler(t.getLooper()); }
        h.post(new Runnable() { @Override public void run() {
            boolean on = false; try { on = Car.on(c) && MainActivity.interactive(c) && may(c); if (on) { String was = Car.top; if (!now(c).equals(was)) CarPlace.tick(c); } } catch (Throwable ignored) { }
            h.postDelayed(this, on ? 2000 : 10_000);
        } });
    }

    /** something that isn't hers holds the focus over her face on the home's tablet: it may be Huawei's «Smart recovery … UNINSTALL» about her (AutoTap.recover closed it by its CANCEL). With no such hand she tells
     *  the house, at home alone; it looks over adb, and only that one window is ever closed, by its CANCEL (agent.py _farida_over). Three times at most for one window */
    private static final Handler UI = new Handler(android.os.Looper.getMainLooper());
    private static Runnable over;
    static void covered(Context c0) {
        final Context c = c0.getApplicationContext(); if (AutoTap.there(c) || !Car.tablet(c) || Kid.build(c)) return;
        UI.post(() -> { if (over != null) UI.removeCallbacks(over); final int[] n = {0};
            UI.postDelayed(over = new Runnable() { @Override public void run() {
                if (!MainActivity.covered || !MainActivity.interactive(c) || n[0]++ >= 3) return;
                new Thread(() -> { try { if (Diag.localNet(c)) Nas.post(c, "farida/over", "{}", 8000); } catch (Throwable ignored) { } }).start(); UI.postDelayed(this, 9000);
            } }, 1500); });
    }

    /** a film in a little window over her face (the tablet): an app's screen that Android paused and never stopped, now that she is in front. Android 10 and up says both */
    static boolean small(Context c, long since) {
        if (Build.VERSION.SDK_INT < 29 || !may(c)) return false;
        try {
            long t = System.currentTimeMillis(); UsageEvents e = ((UsageStatsManager) c.getSystemService(Context.USAGE_STATS_SERVICE)).queryEvents(Math.max(t - 6 * 3600_000L, t - since), t); UsageEvents.Event x = new UsageEvents.Event(); Map<String, Integer> m = new HashMap<>();
            while (e != null && e.hasNextEvent()) { e.getNextEvent(x); int k = x.getEventType();
                if (k == UsageEvents.Event.DEVICE_SHUTDOWN || k == UsageEvents.Event.DEVICE_STARTUP) m.clear();
                if (k == UsageEvents.Event.ACTIVITY_RESUMED || k == UsageEvents.Event.ACTIVITY_PAUSED || k == UsageEvents.Event.ACTIVITY_STOPPED) m.put(x.getPackageName() + "/" + x.getClassName(), k); }
            for (Map.Entry<String, Integer> i : m.entrySet()) if (i.getValue() == UsageEvents.Event.ACTIVITY_PAUSED && !i.getKey().startsWith(c.getPackageName() + "/") && app(i.getKey().substring(0, i.getKey().indexOf('/')))) return true;
        } catch (Throwable ignored) { }
        return false;
    }
}
