package com.claudecall.board;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.net.TrafficStats;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Debug;
import android.os.PowerManager;
import android.os.Process;
import android.os.StatFs;
import android.os.SystemClock;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.List;

/** Jan 2 2027 (his ask, notes/devices/stats.md): the numbers of the phone this app runs on, so its effect on her phone shows.
 *  Numbers only: no names, no other apps, no places, no words, no addresses. A number not read = "?", never 0.
 *  A line every 5 minutes while the app is open, one more at the hourly job; on a low-priority thread, no new permission,
 *  nothing woken for it. Kept on the phone (the last day), sent in one batch with the hourly job; the house keeps 14 days. */
final class Stats {
    static final String K = "stats_lines", EXIT = "stats_exit";
    static final int KEEP = 300;          // a day of 5-minute lines
    static volatile boolean front;        // MainActivity: shown or behind
    static volatile long tick;

    private Stats() { }

    static Object n(long v) { return v < 0 ? "?" : (Object) v; }

    /** one line, now */
    static JSONObject line(Context c) {
        JSONObject o = new JSONObject();
        try {
            o.put("t", System.currentTimeMillis() / 1000);
            o.put("kind", "board"); o.put("v", Nas.build(c)); o.put("sdk", Build.VERSION.SDK_INT);
            o.put("front", front ? 1 : 0);
            PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
            o.put("scr", pm == null ? "?" : (Object) (pm.isInteractive() ? 1 : 0));
            ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            if (am != null) {
                ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo(); am.getMemoryInfo(mi);
                o.put("ram_free_mb", mi.availMem >> 20); o.put("ram_mb", mi.totalMem >> 20); o.put("low", mi.lowMemory ? 1 : 0);
            } else { o.put("ram_free_mb", "?"); o.put("ram_mb", "?"); o.put("low", "?"); }
            o.put("load", "?");   // (Android doesn't let an app read /proc/loadavg)
            int th = -1; if (pm != null && Build.VERSION.SDK_INT >= 29) th = pm.getCurrentThermalStatus(); o.put("heat", n(th));
            try { StatFs s = new StatFs(c.getFilesDir().getAbsolutePath()); o.put("disk_free_mb", s.getAvailableBytes() >> 20); } catch (Throwable e) { o.put("disk_free_mb", "?"); }
            Intent b = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));   // (a sticky read: no receiver kept)
            if (b != null) {
                int lv = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), sc = b.getIntExtra(BatteryManager.EXTRA_SCALE, -1), st = b.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                o.put("bat", lv >= 0 && sc > 0 ? (Object) (lv * 100L / sc) : "?");
                o.put("chg", st < 0 ? "?" : (Object) (st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL ? 1 : 0));
                int tp = b.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Integer.MIN_VALUE); o.put("bat_c", tp == Integer.MIN_VALUE ? "?" : (Object) (tp / 10.0));
            } else { o.put("bat", "?"); o.put("chg", "?"); o.put("bat_c", "?"); }
            Debug.MemoryInfo me = new Debug.MemoryInfo(); Debug.getMemoryInfo(me); o.put("her_mb", me.getTotalPss() >> 10);
            o.put("cores", Runtime.getRuntime().availableProcessors());
            o.put("render", "?"); o.put("render_mb", "?"); o.put("render_cpu_ms", "?"); o.put("frames", "?"); o.put("late", "?");   // (WebView's drawing process is Android's, hidden from the app: «?», never 0)
            long cpu = Process.getElapsedCpuTime(), up = SystemClock.elapsedRealtime() - Process.getStartElapsedRealtime();
            o.put("cpu_ms", cpu); o.put("up_s", up / 1000);
            o.put("mic", 0); o.put("cam", 0); o.put("gps", Place.running ? 1 : 0); o.put("overlay", 0); o.put("a11y", 0); o.put("wake", 0);   // (this app has no mic, camera, overlay, accessibility or wakelock)
            long rx = TrafficStats.getUidRxBytes(Process.myUid()), tx = TrafficStats.getUidTxBytes(Process.myUid());
            o.put("rx_kb", rx < 0 ? "?" : (Object) (rx >> 10)); o.put("tx_kb", tx < 0 ? "?" : (Object) (tx >> 10));
            o.put("ts", Ts.running() ? 1 : 0);
            o.put("home", Nas.onWifi(c) ? "wifi" : "other");
            JSONArray ex = exits(c); if (ex.length() > 0) o.put("ends", ex);
        } catch (Throwable ignored) { }
        return o;
    }

    /** how it ended since the last line (Android 11+): crash, ANR, low memory, by hand… */
    static JSONArray exits(Context c) {
        JSONArray a = new JSONArray();
        if (Build.VERSION.SDK_INT < 30) return a;
        try {
            ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
            SharedPreferences p = Nas.prefs(c); long seen = p.getLong(EXIT, 0), top = seen;
            List<ApplicationExitInfo> l = am.getHistoricalProcessExitReasons(null, 0, 8);
            for (ApplicationExitInfo e : l) {
                if (e.getTimestamp() <= seen) continue;
                top = Math.max(top, e.getTimestamp());
                a.put(new JSONObject().put("t", e.getTimestamp() / 1000).put("why", why(e.getReason())));
            }
            if (top > seen) p.edit().putLong(EXIT, top).apply();
        } catch (Throwable ignored) { }
        return a;
    }

    static String why(int r) {
        switch (r) {
            case ApplicationExitInfo.REASON_CRASH: case ApplicationExitInfo.REASON_CRASH_NATIVE: return "crash";
            case ApplicationExitInfo.REASON_ANR: return "anr";
            case ApplicationExitInfo.REASON_LOW_MEMORY: return "lowmem";
            case ApplicationExitInfo.REASON_USER_REQUESTED: case ApplicationExitInfo.REASON_USER_STOPPED: return "hand";
            case ApplicationExitInfo.REASON_EXIT_SELF: return "self";
            case ApplicationExitInfo.REASON_SIGNALED: return "killed";
            default: return "other";
        }
    }

    /** a line kept (the last day); a low-priority thread, at most one every 4 minutes */
    static void take(final Context c) {
        long now = SystemClock.elapsedRealtime();
        if (now - tick < 240_000L) return; tick = now;
        Thread t = new Thread(() -> {
            try {
                Process.setThreadPriority(Process.THREAD_PRIORITY_LOWEST);
                synchronized (Stats.class) {
                    SharedPreferences p = Nas.prefs(c);
                    JSONArray a; try { a = new JSONArray(p.getString(K, "[]")); } catch (Exception e) { a = new JSONArray(); }
                    a.put(line(c));
                    JSONArray k = new JSONArray(); for (int i = Math.max(0, a.length() - KEEP); i < a.length(); i++) k.put(a.get(i));
                    p.edit().putString(K, k.toString()).apply();
                }
            } catch (Throwable ignored) { }
        }, "stats");
        t.setDaemon(true); t.start();
    }

    /** the kept lines to the house in one batch (the hourly job); taken away only when the house kept them */
    static void send(Context c) {
        try {
            String body;
            synchronized (Stats.class) { body = Nas.prefs(c).getString(K, "[]"); }
            if ("[]".equals(body)) return;
            JSONArray a = new JSONArray(body); int n = a.length();
            Nas.Res r = Nas.call(c, "POST", "/board/stats", new JSONObject().put("lines", a).toString());
            if (r != null && r.code == 200) synchronized (Stats.class) {
                JSONArray now = new JSONArray(Nas.prefs(c).getString(K, "[]")), k = new JSONArray();
                for (int i = n; i < now.length(); i++) k.put(now.get(i));
                Nas.prefs(c).edit().putString(K, k.toString()).apply();
            }
        } catch (Throwable ignored) { }
    }
}
