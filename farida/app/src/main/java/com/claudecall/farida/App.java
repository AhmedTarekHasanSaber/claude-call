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
        begin();
    }
    private boolean began;
    /** all that starts with her process; called again by her face, for a process that started while nothing of hers might run (Kind.quiet) and now may */
    void begin() {
        if (began || Kind.quiet(this)) return;   // Jan 1, 2027: a TV (the house opens its screens), or an app of before that gave all it had to the one Farida
        began = true;
        try { Kind.doors(this); } catch (Throwable ignored) { }
        try { Diag.open(this); } catch (Throwable ignored) { }
        try { CarDebug.start(this); } catch (Throwable ignored) { }   // farida-car: in the car only (debugging kept on, her name «فريدة كار»)
        try { if (!Kid.build(this)) HisPlaces.start(this); } catch (Throwable ignored) { }   // (never on Layan's phone: her places are KidPlace's, never «his»)   // build 147: his places, on the tablet and in the car
        try { Kid.doors(this); } catch (Throwable ignored) { }   // (the one APK: her home is there on the tablet, and not on a phone)
        try { BlackBox.open(this); } catch (Throwable ignored) { }
        try { CarStats.start(this); } catch (Throwable ignored) { }   // Jan 1, 2027: the car box's own numbers, for Claude (in the car only)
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
