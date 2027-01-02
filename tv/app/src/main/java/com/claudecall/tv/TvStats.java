package com.claudecall.tv;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.content.SharedPreferences;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.TrafficStats;
import android.os.Build;
import android.os.Debug;
import android.os.PowerManager;
import android.os.Process;
import android.os.StatFs;
import android.os.SystemClock;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Map;
import java.util.WeakHashMap;

/**
 * He said Jan 2, 2027: «خلي كل ال apps ترجع statistics بخصوص الجهاز اللي شغاله عليه عشان تستعمل فتطوير ال apps كلها
 * و تتاكد انه مش عامل مشاكل عالجهاز اللي هيا عليه» (notes/devices/stats.md). One line of numbers every 5 minutes while
 * the app runs (Keys keeps it: it is always on), kept on the TV for a day and sent to POST <nas>/tv/stats; a 200 = the
 * house kept them, they go. Numbers only: no names, no other apps, no places, no addresses. A number it can't read = "?".
 * And the TV's own count: each time the house asked for a screen (a clip, the bulletin, the cameras, a star, his
 * arrival), did it come up, and in how many ms.
 */
public class TvStats {
    static final String TAG = "ClaudeTV";
    static final int KEEP = 288;            // (a day of lines at one every 5 min)
    static final Map<Object, Long> pending = new WeakHashMap<>();
    static final JSONArray opens = new JSONArray();
    static volatile int a11yEvents;
    static volatile boolean overlay;
    static volatile String screen = "";   // (the screen in front, as Keys sees it: package/class)

    // ---- the screens the house asks for ----
    // (its own small lock, never the one of the sampling: a screen opening is never kept waiting by the numbers)
    static final Object OPENS = new Object();

    static void opening(Object screen) { synchronized (OPENS) { pending.put(screen, SystemClock.elapsedRealtime()); } }

    static void opened(Object screen, boolean ok) { synchronized (OPENS) { opened0(screen, ok); } }

    static void opened0(Object screen, boolean ok) {
        Long t0 = pending.remove(screen);
        if (t0 == null) return;
        try {
            JSONObject o = new JSONObject().put("t", System.currentTimeMillis() / 1000).put("ok", ok ? 1 : 0)
                    .put("ms", SystemClock.elapsedRealtime() - t0);
            opens.put(o);
            while (opens.length() > 50) opens.remove(0);
        } catch (Exception ignored) { }
    }

    static JSONArray takeOpens() { synchronized (OPENS) { return takeOpens0(); } }

    static JSONArray takeOpens0() {
        JSONArray a = new JSONArray();
        for (int i = 0; i < opens.length(); i++) a.put(opens.opt(i));
        while (opens.length() > 0) opens.remove(0);
        return a;
    }

    // ---- the line ----
    static long lastRx = -1, lastTx = -1, lastSample;

    static JSONObject line(Context c) throws Exception {
        JSONObject o = new JSONObject();
        long now = System.currentTimeMillis();
        o.put("t", now / 1000);
        try { o.put("v", c.getPackageManager().getPackageInfo(c.getPackageName(), 0).getLongVersionCode()); } catch (Exception e) { o.put("v", "?"); }
        o.put("sdk", Build.VERSION.SDK_INT);
        o.put("cores", Runtime.getRuntime().availableProcessors());
        o.put("front", screen.startsWith(c.getPackageName() + "/") ? 1 : 0);
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        o.put("scr", pm != null && pm.isInteractive() ? 1 : 0);
        o.put("up_s", (SystemClock.elapsedRealtime() - Process.getStartElapsedRealtime()) / 1000);
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo();
        am.getMemoryInfo(mi);
        o.put("ram_free_mb", mi.availMem >> 20); o.put("ram_mb", mi.totalMem >> 20); o.put("low", mi.lowMemory ? 1 : 0);
        o.put("load", "?");
        o.put("heat", pm != null && Build.VERSION.SDK_INT >= 29 ? pm.getCurrentThermalStatus() : "?");
        try { StatFs fs = new StatFs(c.getFilesDir().getPath()); o.put("disk_free_mb", fs.getAvailableBytes() >> 20); } catch (Exception e) { o.put("disk_free_mb", "?"); }
        o.put("bat", "?"); o.put("chg", "?"); o.put("bat_c", "?");   // (a TV has no battery)
        try {
            Debug.MemoryInfo[] m = am.getProcessMemoryInfo(new int[]{Process.myPid()});
            o.put("her_mb", m[0].getTotalPss() / 1024);
        } catch (Exception e) { o.put("her_mb", "?"); }
        o.put("cpu_ms", Process.getElapsedCpuTime());   // (a counter: the house takes the difference)
        o.put("render_mb", "?"); o.put("render_cpu_ms", "?");   // (no WebView in this app)
        o.put("mic", 0); o.put("cam", 0); o.put("gps", 0);
        o.put("anim", screen.endsWith(".ClipsActivity") || screen.endsWith(".LiveActivity") ? 1 : 0);   // (a video plays while these are in front)
        o.put("overlay", overlay ? 1 : 0);
        o.put("a11y", 1);   // (Keys, key events and window changes only)
        long mins = lastSample == 0 ? 5 : Math.max(1, (now - lastSample) / 60000);
        o.put("a11y_ev", a11yEvents / mins); a11yEvents = 0; lastSample = now;
        o.put("wake", 0);
        o.put("frames", "?"); o.put("late", "?"); o.put("ui_ms", "?");
        String home = "none";
        try {
            ConnectivityManager cm = (ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkCapabilities nc = cm.getNetworkCapabilities(cm.getActiveNetwork());
            if (nc != null) home = nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || nc.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) ? "wifi" : "other";
        } catch (Exception ignored) { }
        o.put("home", home); o.put("ts", 0);
        int uid = Process.myUid();
        long rx = TrafficStats.getUidRxBytes(uid), tx = TrafficStats.getUidTxBytes(uid);
        o.put("rx_kb", rx < 0 ? "?" : (Object) (rx >> 10)); o.put("tx_kb", tx < 0 ? "?" : (Object) (tx >> 10));
        o.put("ends", ends(c, am));
        o.put("opens", takeOpens());
        return o;
    }

    static JSONArray ends(Context c, ActivityManager am) {
        JSONArray a = new JSONArray();
        if (Build.VERSION.SDK_INT < 30) return a;
        SharedPreferences sp = c.getSharedPreferences("stats", Context.MODE_PRIVATE);
        long seen = sp.getLong("ends_seen", 0), newest = seen;
        try {
            for (ApplicationExitInfo e : am.getHistoricalProcessExitReasons(null, 0, 20)) {
                if (e.getTimestamp() <= seen) continue;
                newest = Math.max(newest, e.getTimestamp());
                String why;
                switch (e.getReason()) {
                    case ApplicationExitInfo.REASON_CRASH: case ApplicationExitInfo.REASON_CRASH_NATIVE: why = "crash"; break;
                    case ApplicationExitInfo.REASON_ANR: why = "anr"; break;
                    case ApplicationExitInfo.REASON_LOW_MEMORY: why = "lowmem"; break;
                    case ApplicationExitInfo.REASON_USER_REQUESTED: case ApplicationExitInfo.REASON_USER_STOPPED: why = "hand"; break;
                    case ApplicationExitInfo.REASON_EXIT_SELF: why = "self"; break;
                    case ApplicationExitInfo.REASON_SIGNALED: why = "killed"; break;
                    case ApplicationExitInfo.REASON_PACKAGE_UPDATED: why = "update"; break;
                    default: why = "other";
                }
                a.put(new JSONObject().put("t", e.getTimestamp() / 1000).put("why", why));
            }
        } catch (Exception ignored) { }
        if (newest > seen) sp.edit().putLong("ends_seen", newest).apply();
        return a;
    }

    // ---- kept, then sent ----
    /** the house can stop them with no APK: its answer to /tv/stats says {"stop": true}; once an hour it is asked again */
    static boolean off(Context c) { return c.getSharedPreferences("stats", Context.MODE_PRIVATE).getBoolean("off", false); }

    static synchronized void sample(Context c) {
        if (off(c)) return;
        try {
            SharedPreferences sp = c.getSharedPreferences("stats", Context.MODE_PRIVATE);
            JSONArray kept = new JSONArray(sp.getString("lines", "[]"));
            kept.put(line(c));
            while (kept.length() > KEEP) kept.remove(0);
            sp.edit().putString("lines", kept.toString()).apply();
        } catch (Exception e) { Log.w(TAG, "stats: " + e); }
    }

    static void send(Context c) {
        SharedPreferences tv = c.getSharedPreferences("tv", Context.MODE_PRIVATE);
        String nas = tv.getString("photo_nas", null);   // (the house's own address: only the house writes it)
        if (nas == null) nas = tv.getString("nas", null);
        if (nas == null) return;
        SharedPreferences sp = c.getSharedPreferences("stats", Context.MODE_PRIVATE);
        JSONArray kept;
        synchronized (TvStats.class) {
            try { kept = new JSONArray(sp.getString("lines", "[]")); } catch (Exception e) { kept = new JSONArray(); }
        }
        boolean off = sp.getBoolean("off", false);
        if (off) {   // (stopped by the house: only an empty ask, once an hour, to hear whether it may start again)
            if (System.currentTimeMillis() - sp.getLong("off_asked", 0) < 3_600_000) return;
            sp.edit().putLong("off_asked", System.currentTimeMillis()).apply(); kept = new JSONArray();
        } else if (kept.length() == 0) return;
        try {
            HttpURLConnection h = (HttpURLConnection) new URL(nas + "/tv/stats").openConnection();
            h.setConnectTimeout(4000); h.setReadTimeout(8000); h.setDoOutput(true); h.setRequestMethod("POST");
            h.setRequestProperty("Content-Type", "application/json");
            byte[] body = new JSONObject().put("lines", kept).toString().getBytes("UTF-8");
            try (OutputStream out = h.getOutputStream()) { out.write(body); }
            int r = h.getResponseCode(); String said = "";
            if (r == 200) try (java.io.InputStream in = h.getInputStream()) {
                java.io.ByteArrayOutputStream o = new java.io.ByteArrayOutputStream(); byte[] b = new byte[1024]; int n;
                while ((n = in.read(b)) > 0 && o.size() < 8192) o.write(b, 0, n); said = o.toString("UTF-8");
            } catch (Exception ignored) { }
            h.disconnect();
            boolean stop = false;
            try { stop = new JSONObject(said).optBoolean("stop", false); } catch (Exception ignored) { }
            if (r == 200 && stop != off) { sp.edit().putBoolean("off", stop).apply(); Log.i(TAG, "stats: the house says " + (stop ? "stop" : "go on")); }
            if (stop) { sp.edit().putString("lines", "[]").apply(); return; }
            if (r == 200) synchronized (TvStats.class) {   // (the house kept them: only the ones sent go)
                JSONArray now = new JSONArray(sp.getString("lines", "[]")), left = new JSONArray();
                for (int i = kept.length(); i < now.length(); i++) left.put(now.get(i));
                sp.edit().putString("lines", left.toString()).apply();
            }
        } catch (Exception e) { Log.w(TAG, "stats: " + e); }
    }
}
