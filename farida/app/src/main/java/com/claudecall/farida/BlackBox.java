package com.claudecall.farida;

import android.app.ActivityManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;

import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * Her black box (Dec 23, he said: «شوف بتقفل لوحدها ليه و حل المشكله دي»): she had closed by herself for days and nothing
 * said when or why, because a process that Android ends writes no last word. Now a small file of hers is written every 20 s
 * (when, the screen, her face up or not, the free memory), and the next start reads it: «last run: ... ended: ...» goes to
 * the NAS with her report. An end she knows of writes its own reason (his kill switch, an update, a restart asked for, a
 * crash); an end with no word adds what Android's own crash log holds about her. Once per build she also tells when she was
 * off the screen in the last days (Android keeps that for each app about itself). Numbers and reasons only: no names, no words.
 */
final class BlackBox {
    private static File f;
    private static Context app;
    private static volatile long from, trimAt, whyAt;
    private static volatile int trimLevel;
    private static volatile String why = "";
    /** short lives in a row (ended within 90 s with no word, or by a crash): Keep waits longer each time */
    static volatile int shortLives;
    /** was she what the tablet showed (the last time its screen was on)? false = he was in another app */
    static volatile boolean front = true;
    private static volatile long asked, answered; private static int stuck;

    static synchronized void open(Context c) {
        if (app != null) return;
        app = c.getApplicationContext(); from = System.currentTimeMillis();
        f = new File(app.getFilesDir(), "run.txt");
        final JSONObject was = read(f);
        boolean noWord = false;
        if (was != null) {
            int b = was.optInt("boot", -1), now = Quit.bootN(app);
            boolean other = b >= 0 && now >= 0 && b != now;
            front = Car.tablet(app) ? was.optInt("front", 1) == 1 || other : was.optInt("front", 0) == 1 && !other;   // (after a start of the tablet she is what it shows)
            String end = ended(was);
            noWord = end.startsWith("no word") || end.startsWith("crash");
            long lived = was.optLong("at") - was.optLong("from");
            shortLives = noWord && lived < 90_000 ? was.optInt("short") + 1 : 0;
            Diag.add("last run: v" + was.optInt("v") + " " + hm(was.optLong("from")) + " to " + hm(was.optLong("at")) + " (" + lived / 60_000 + " min), ended: " + end
                    + ", screen " + (was.optInt("on") == 1 ? "on" : "off") + ", face " + (was.optInt("face") == 1 ? "up" : "gone")
                    + ", charger " + was.optInt("chg") + ", free " + was.optInt("free") + " of " + was.optInt("ram") + " MB"
                    + (was.optInt("ui") > 5 ? ", her screen hadn't answered for " + was.optInt("ui") + " s" : "") + (was.optInt("trim") > 0 ? ", memory call " + was.optInt("trim") : "") + (shortLives > 1 ? ", short lives " + shortLives : ""));
        }
        write();
        final boolean look = noWord; final long since = was == null ? 0 : was.optLong("from");
        Thread t = new Thread(() -> {
            sleep(4_000);
            if (look) try { crashes(since); } catch (Throwable x) { Diag.add("black box: crash log: " + x); }
            try {   // once per build: her last days
                android.content.SharedPreferences p = Nas.prefs(app); int v = Updater.mine(app);
                if (p.getInt("box_v", 0) != v) { p.edit().putInt("box_v", v).apply(); if (!look) crashes(0); days(); }
            } catch (Throwable x) { Diag.add("black box: days: " + x); }
            Handler main = new Handler(Looper.getMainLooper());
            while (true) { sleep(20_000); frozen(main); write(); }
        }, "black-box");
        t.setDaemon(true); t.setPriority(Thread.MIN_PRIORITY); t.start();
    }

    /** her main thread doesn't answer for two minutes: her face is frozen and nothing else would say so. She ends and Android
     *  brings her back (uptime: it stands still while the tablet sleeps; three looks: a process he paused gets its breath) */
    private static void frozen(Handler main) {
        long now = SystemClock.uptimeMillis();
        if (asked <= answered) { stuck = 0; asked = now; main.post(() -> answered = SystemClock.uptimeMillis()); return; }
        if (now - asked < 120_000 || ++stuck < 3) return;
        StringBuilder b = new StringBuilder("frozen for " + (now - asked) / 1000 + " s"); int n = 0;
        for (StackTraceElement e : Looper.getMainLooper().getThread().getStackTrace())
            if (n == 0 || (n < 3 && e.getClassName().startsWith("com.claudecall"))) { b.append(" @").append(e); n++; }
        why(b.toString()); Diag.add(b.toString());
        android.os.Process.killProcess(android.os.Process.myPid());
    }

    static void pulse() { write(); }
    /** her own screen came up / he went to another app (MainActivity's onResume / onStop): written at once, he may open
     *  something heavy and Android end her within seconds */
    static void front(boolean f) { if (front == f) return; front = f; write(); }
    /** her page starts only now, after a rest (MainActivity.rest): her life is counted from here */
    static void fresh() { from = System.currentTimeMillis(); write(); }

    /** an end she knows of, written down before it happens (forgotten if she is still here 90 s later) */
    static void why(String w) { why = w == null ? "" : w; whyAt = System.currentTimeMillis(); write(); }
    static void trim(int level) { if (level >= 5 && level <= 15) { trimLevel = Math.max(trimLevel, level); trimAt = System.currentTimeMillis(); } }

    private static String ended(JSONObject was) {
        String w = was.optString("why");
        if (!w.isEmpty()) return w;
        int b = was.optInt("boot", -1), now = Quit.bootN(app);
        if (b >= 0 && now >= 0 && b != now) return "the tablet restarted";
        if (was.optInt("v") != Updater.mine(app)) return "an update";
        return "no word (the tablet ended her)";
    }

    private static synchronized void write() {
        if (f == null) return;
        try {
            long now = System.currentTimeMillis();
            if (!why.isEmpty() && now - whyAt > 90_000) why = "";
            if (trimLevel > 0 && now - trimAt > 120_000) trimLevel = 0;
            boolean on = MainActivity.interactive(app);
            JSONObject o = new JSONObject();
            o.put("v", Updater.mine(app)); o.put("from", from); o.put("at", now); o.put("boot", Quit.bootN(app));
            o.put("on", on ? 1 : 0); o.put("face", MainActivity.here > 0 ? 1 : 0); o.put("front", front ? 1 : 0); o.put("tab", Car.tablet(app) ? 1 : 0);
            o.put("chg", Keep.plugged(app) ? 1 : 0); o.put("short", shortLives); o.put("why", why); o.put("trim", trimLevel);
            o.put("ui", asked > answered ? (SystemClock.uptimeMillis() - asked) / 1000 : 0);
            int[] m = memory(app); o.put("free", m[0]); o.put("ram", m[1]);
            byte[] b = o.toString().getBytes("UTF-8");
            File t = new File(f.getPath() + ".new");
            try (FileOutputStream out = new FileOutputStream(t)) { out.write(b); }
            if (!t.renameTo(f)) Log.w("Farida", "black box: rename");
        } catch (Throwable t) { Log.w("Farida", "black box: " + t); }
    }

    /** {free MB, all MB} of the tablet's memory */
    static int[] memory(Context c) {
        try {
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
            ((ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).getMemoryInfo(mi);
            return new int[]{(int) (mi.availMem >> 20), (int) (mi.totalMem >> 20)};
        } catch (Throwable t) { return new int[]{0, 0}; }
    }

    static JSONObject read(File f) {
        try (FileInputStream in = new FileInputStream(f)) {
            byte[] b = new byte[4096]; int n = in.read(b);
            return n > 0 ? new JSONObject(new String(b, 0, n, "UTF-8")) : null;
        } catch (Throwable t) { return null; }
    }

    /** an exception's own words, without what it was reading (a text of the page's, somebody's words) */
    static String brief(String x) {
        int i = x.indexOf(": ");
        if (i > 0 && x.substring(0, i).matches(".*(JSON|NumberFormat|IllegalArgument|IndexOutOfBounds|PatternSyntax|MalformedURL|URISyntax|UnknownHost|FileNotFound|IO)Exception$")) x = x.substring(0, i);
        return x.replaceAll("\"[^\"]*\"", "\"..\"").replaceAll("https?://\\S+", "<url>").replaceAll("java\\.lang\\.|android\\.[a-z.]*\\.(?=[A-Z])", "");
    }

    /** Huawei's warning came up about her (AutoTap.recover): how old each of her processes is (the youngest one fell), when the tablet itself started, and her own crashes; numbers and names of parts only */
    static void blamed() {
        final Context c = app; if (c == null) return;
        Thread t = new Thread(() -> {
            StringBuilder b = new StringBuilder("smart recovery: the tablet up " + SystemClock.elapsedRealtime() / 60_000 + " min, start " + Quit.bootN(c) + "; hers:");
            try {
                android.app.ActivityManager am = (android.app.ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
                for (android.app.ActivityManager.RunningAppProcessInfo p : am.getRunningAppProcesses()) {
                    if (p.uid != android.os.Process.myUid()) continue; int k = p.processName.indexOf(':');
                    b.append(' ').append(k < 0 ? "main" : p.processName.substring(k + 1)).append(' ').append((System.currentTimeMillis() - new File("/proc/" + p.pid).lastModified()) / 60_000).append('m');
                }
            } catch (Throwable x) { b.append(" ? ").append(x.getClass().getSimpleName()); }
            Diag.add(b.toString());
            try { crashes(0); } catch (Throwable x) { Diag.add("black box: crash log: " + x); }
        }, "blamed"); t.setDaemon(true); t.start();
    }

    /** her own lines in Android's crash log (an app may read its own): what broke first, then where; the newest three */
    private static void crashes(long since) throws Exception {
        Process p = new ProcessBuilder("logcat", "-d", "-v", "threadtime", "-b", "crash", "-t", "900").redirectErrorStream(true).start();
        List<String> found = new ArrayList<>(); StringBuilder one = null, at = null; int frames = 0;
        try (BufferedReader r = new BufferedReader(new InputStreamReader(p.getInputStream(), "UTF-8"))) {
            String l;
            while ((l = r.readLine()) != null) {
                boolean java = l.contains("FATAL EXCEPTION"), nat = l.contains("*** *** ***");
                if (java || nat) {
                    if (one != null) found.add(one.append(at).toString());
                    one = new StringBuilder(l.length() > 14 ? l.substring(0, 14) : "").append(java ? " java:" : " native:"); at = new StringBuilder(); frames = 0; continue;
                }
                if (one == null) continue;
                int i = l.indexOf(": "); String x = i < 0 ? l : l.substring(i + 2).trim();
                if (x.startsWith("signal ") || x.startsWith("Abort message") || x.startsWith("Caused by") || x.matches("[a-zA-Z.$]+(Exception|Error)\\b.*")) {   // what: first
                    x = brief(x.startsWith("Caused by: ") ? "by " + x.substring(11) : x);
                    if (one.length() < 190) one.append(' ').append(x.length() > 85 ? x.substring(0, 85) : x);
                } else if (frames < 4 && (x.startsWith("at com.claudecall") || x.matches("#0[0-5] .*"))) {   // where
                    x = x.replaceAll("/data/app/[^/]*/|com\\.claudecall\\.farida\\.", "").replaceAll("\\(BuildId[^)]*\\)", "").replaceAll("pc [0-9a-f]+ +", "").trim();
                    at.append(" | ").append(x.length() > 60 ? x.substring(0, 60) : x); frames++;
                }
            }
        } finally { p.destroy(); }
        if (one != null) found.add(one.append(at).toString());
        if (found.isEmpty()) { Diag.add("black box: Android's crash log holds nothing of hers"); return; }
        for (int i = Math.max(0, found.size() - 3); i < found.size(); i++) Diag.add("black box " + (char) ('a' + i % 26) + ": " + found.get(i));   // (a letter each: lines that differ in digits only count as one)
    }

    /** when her face left the screen for more than 3 minutes in the last five days, and how: P = paused and never stopped (her
     *  process ended), PS = stopped (the screen turned off, or another app over her) */
    private static void days() {
        if (Build.VERSION.SDK_INT < 28) return;
        UsageStatsManager um = (UsageStatsManager) app.getSystemService(Context.USAGE_STATS_SERVICE);
        if (um == null) return;
        long now = System.currentTimeMillis();
        UsageEvents ev = um.queryEventsForSelf(now - 5 * 86_400_000L, now);
        if (ev == null) { Diag.add("black box: no days kept"); return; }
        UsageEvents.Event e = new UsageEvents.Event(); List<String> gaps = new ArrayList<>();
        StringBuilder how = new StringBuilder(); long last = 0; int n = 0;
        while (ev.hasNextEvent()) {
            ev.getNextEvent(e); int k = e.getEventType(); long t = e.getTimeStamp();
            if (k != 1 && k != 2 && k != 23) continue;   // resumed, paused, stopped
            n++;
            if (k == 1) {
                if (last > 0 && t - last > 3 * 60_000) gaps.add(new SimpleDateFormat("dd ", Locale.US).format(new Date(last)) + hm(last) + " to " + hm(t) + how);
                how.setLength(0); last = t;
            } else { how.append(how.length() == 0 ? " " : "").append(k == 2 ? 'P' : 'S'); if (how.length() > 5) how.setLength(5); last = t; }
        }
        StringBuilder b = new StringBuilder("black box: off the screen (" + n + " events): "); char part = 'b';
        for (int i = Math.max(0, gaps.size() - 24); i < gaps.size(); i++) {
            if (b.length() + gaps.get(i).length() > 280) { Diag.add(b.toString()); b = new StringBuilder("black box: off the screen, part " + part++ + ": "); }
            b.append(gaps.get(i)).append(" | ");
        }
        Diag.add(b.toString());
    }

    static String hm(long t) { return new SimpleDateFormat("HH:mm:ss", Locale.US).format(new Date(t)); }
    private static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException ignored) { SystemClock.sleep(1); } }
}
