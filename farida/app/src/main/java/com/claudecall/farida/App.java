package com.claudecall.farida;

import android.app.Application;
import android.content.Context;
import android.os.Build;

import java.io.FileInputStream;

/**
 * Her app's first breath, whoever woke it (her icon, the tablet's start, an update, the accessibility service, the watch):
 * in her own process it opens the black box (how the last run ended), catches a crash of any part, and looks after her
 * being up (Keep). Her helpers' processes (":ts", ":hear", ":meet") pass by: they never write her settings. One thing comes before
 * all of it, in every process: a meeting's silence with no meeting behind it any more is undone (Hush).
 */
public class App extends Application {
    @Override public void onCreate() {
        super.onCreate();
        try { Hush.heal(this); } catch (Throwable ignored) { }
        if (!hers(this)) return;
        try { Diag.open(this); } catch (Throwable ignored) { }
        if (Car.kid(this)) { Ts.kid = true;   // a young one's phone: no black box of a whole device, no watch that brings her back up; a crash is told at the next start
            if (!MainActivity.crashHooked) { MainActivity.crashHooked = true; Thread.setDefaultUncaughtExceptionHandler(MainActivity.crashTo(this, Thread.getDefaultUncaughtExceptionHandler())); }
            return;
        }
        try { CarDebug.start(this); } catch (Throwable ignored) { }   // farida-car: in the car only (debugging kept on, her name «فريدة كار»)
        try { HisPlaces.start(this); } catch (Throwable ignored) { }   // build 147: his places, on the tablet and in the car
        try { BlackBox.open(this); } catch (Throwable ignored) { }
        try { Meet.open(this); } catch (Throwable t) { Diag.add("meet: open: " + t); }   // build 85: a meeting that is on goes on (before her page, her updates and her apps)
        try {
            if (!MainActivity.crashHooked) {
                MainActivity.crashHooked = true;
                Thread.setDefaultUncaughtExceptionHandler(MainActivity.crashTo(this, Thread.getDefaultUncaughtExceptionHandler()));
            }
        } catch (Throwable ignored) { }
        try { Keep.woke(this, "her app started"); } catch (Throwable ignored) { }
    }

    @Override public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        try { BlackBox.trim(level); } catch (Throwable ignored) { }
    }

    /** her own process (not ":ts" / ":hear")? */
    static boolean hers(Context c) {
        String p = "";
        try {
            if (Build.VERSION.SDK_INT >= 28) p = getProcessName();
            else try (FileInputStream in = new FileInputStream("/proc/self/cmdline")) {
                byte[] b = new byte[256]; int n = in.read(b); p = new String(b, 0, Math.max(0, n)).trim();
                int z = p.indexOf('\0'); if (z >= 0) p = p.substring(0, z);
            }
        } catch (Throwable ignored) { }
        return p == null || p.isEmpty() || !p.contains(":");
    }
}
