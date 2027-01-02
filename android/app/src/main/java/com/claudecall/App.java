package com.claudecall;

import android.app.Application;
import android.content.Context;
import android.os.Build;
import java.io.File;
import java.io.FileWriter;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.file.Files;

/** Saves any crash to a file so the next launch can show it (and the user can send it to us). */
public class App extends Application {
    @Override public void onCreate() {
        super.onCreate();
        Lan.app = getApplicationContext();
        Prefs.en(this); Prefs.loadNative(this);
        try { if (Build.VERSION.SDK_INT < 28 || getPackageName().equals(Application.getProcessName())) DevStats.start(this); } catch (Throwable ignored) { }   // (the main process only: the «:ts» one sent its own lines too, and the house paired them as one run)   // the phone's numbers for the house (Jan 2, notes/devices/stats.md)   // the native words and numbers from the UI (Dec 30)
        Thread.UncaughtExceptionHandler prev = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((t, e) -> {
            try {
                StringWriter sw = new StringWriter();
                PrintWriter pw = new PrintWriter(sw);
                pw.println("v" + Updater.currentVersion(this) + " · Android " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ") · "
                        + Build.MANUFACTURER + " " + Build.MODEL + " · thread " + t.getName());
                e.printStackTrace(pw);
                pw.flush();
                try (FileWriter w = new FileWriter(crashFile(this))) { w.write(sw.toString()); }
            } catch (Throwable ignored) { }
            if (prev != null) prev.uncaughtException(t, e);
        });
    }

    static File crashFile(Context c) { return new File(c.getFilesDir(), "last_crash.txt"); }

    /** Returns and deletes the saved crash report, or null. */
    static String takeCrash(Context c) {
        File f = crashFile(c);
        if (!f.exists()) return null;
        try { String s = new String(Files.readAllBytes(f.toPath()), "UTF-8"); f.delete(); return s; }
        catch (Exception e) { return null; }
    }
}
