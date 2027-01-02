package com.claudecall;

import android.app.ActivityManager;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.TrafficStats;
import android.os.BatteryManager;
import android.os.Build;
import android.os.PowerManager;
import android.os.Process;
import android.os.StatFs;
import android.os.SystemClock;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileOutputStream;
import java.io.FileReader;
import java.util.ArrayList;
import java.util.List;

/**
 * His phone's numbers for the house (Jan 2, 2027, he said «خلي كل ال apps ترجع statistics بخصوص الجهاز اللي شغاله عليه … و تتاكد انه مش عامل
 * مشاكل عالجهاز اللي هيا عليه»; the contract: notes/devices/stats.md). One line every 5 minutes while the app's process lives, on a thread at
 * the lowest priority that never wakes the phone and opens nothing new (no permission, no card, no page). On his phone the battery matters
 * most: its %, charging or not, how much it drops an hour with her behind, and whether GPS, the ears and Tailscale are on. Kept on the phone
 * (a day: 288 lines), sent to the house in a batch with the signed door it already uses (home Wi-Fi, else Tailscale; on mobile data an hour
 * apart at most). Numbers only: no name, no place, no words, no address, no other app. A number not read is «?», never 0.
 */
final class DevStats {
    private DevStats() { }
    private static final int EVERY = 300_000, KEEP = 288, BATCH = 300;
    private static File f;
    private static long sentAt;

    static synchronized void start(Context c) {
        if (f != null) return;
        final Context app = c.getApplicationContext();
        f = new File(app.getFilesDir(), "devstats.txt");
        Thread t = new Thread(() -> {
            int n = 0;
            while (true) {
                try { Thread.sleep(n == 0 ? 60_000 : EVERY); } catch (InterruptedException e) { return; }
                try { if (!stopped(app)) add(line(app).toString()); } catch (Throwable e) { Log.w("CC", "stats: " + e.getClass().getSimpleName()); }
                n++; try { send(app); } catch (Throwable e) { Log.w("CC", "stats send: " + e.getClass().getSimpleName()); }
            }
        }, "dev-stats");
        t.setDaemon(true); t.setPriority(Thread.MIN_PRIORITY); t.start();
    }

    private static Object n(long v) { return v < 0 ? "?" : (Object) v; }

    /** one line, the house's fields exactly (notes/devices/stats.md); a number not read is "?" */
    static JSONObject line(Context c) throws Exception {
        JSONObject o = new JSONObject(); long now = System.currentTimeMillis();
        o.put("t", now / 1000).put("v", Updater.currentVersion(c)).put("sdk", Build.VERSION.SDK_INT).put("cores", Math.max(1, Runtime.getRuntime().availableProcessors()))
         .put("front", WebActivity.front != null ? 1 : 0).put("up_s", SystemClock.elapsedRealtime() / 1000);
        try { o.put("scr", ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isInteractive() ? 1 : 0); } catch (Throwable e) { o.put("scr", "?"); }
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        try { ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo(); am.getMemoryInfo(mi); o.put("ram_free_mb", mi.availMem >> 20).put("ram_mb", mi.totalMem >> 20).put("low", mi.lowMemory ? 1 : 0); }
        catch (Throwable e) { o.put("ram_free_mb", "?").put("ram_mb", "?").put("low", "?"); }
        String la = first("/proc/loadavg"); try { o.put("load", Double.parseDouble(la.split(" ")[0])); } catch (Throwable e) { o.put("load", "?"); }
        try { o.put("heat", Build.VERSION.SDK_INT >= 29 ? (Object) ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).getCurrentThermalStatus() : "?"); } catch (Throwable e) { o.put("heat", "?"); }
        try { o.put("disk_free_mb", new StatFs(c.getFilesDir().getPath()).getAvailableBytes() >> 20); } catch (Throwable e) { o.put("disk_free_mb", "?"); }
        // the battery (the number that matters most on his phone): %, charging, and its heat in °C
        try {
            Intent bi = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            int lv = bi == null ? -1 : bi.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), sc = bi == null ? -1 : bi.getIntExtra(BatteryManager.EXTRA_SCALE, -1), st = bi == null ? -1 : bi.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
            o.put("bat", lv >= 0 && sc > 0 ? (Object) Math.round(lv * 100f / sc) : "?").put("chg", st < 0 ? "?" : (Object) (st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL ? 1 : 0));
        } catch (Throwable e) { o.put("bat", "?").put("chg", "?"); }
        try { Intent bt = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED)); int tt = bt == null ? Integer.MIN_VALUE : bt.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, Integer.MIN_VALUE);
              o.put("bat_c", tt == Integer.MIN_VALUE || tt <= 0 ? "?" : (Object) (tt / 10.0)); } catch (Throwable e) { o.put("bat_c", "?"); }   // the battery's heat, °C
        // her own processes: memory (PSS MB) and processor time (a counter that grows, ms; the house subtracts)
        try {
            List<ActivityManager.RunningAppProcessInfo> ps = am.getRunningAppProcesses();
            if (ps == null || ps.isEmpty()) throw new Exception();
            int[] pids = new int[ps.size()]; for (int i = 0; i < pids.length; i++) pids[i] = ps.get(i).pid;
            android.os.Debug.MemoryInfo[] ms = am.getProcessMemoryInfo(pids); long pss = 0, tk = 0;
            for (int i = 0; i < pids.length; i++) { if (ms != null && i < ms.length) pss += ms[i].getTotalPss(); tk += ticks(pids[i]); }
            o.put("her_mb", pss >> 10).put("cpu_ms", tk * 10);
        } catch (Throwable e) { o.put("her_mb", "?").put("cpu_ms", "?"); }
        o.put("render_mb", "?").put("render_cpu_ms", "?");
        // what she leaves on
        o.put("mic", ListenService.callActive ? 1 : 0).put("cam", 0).put("gps", PlaceWatch.on() ? 1 : 0).put("anim", "?").put("overlay", "?").put("a11y", 0).put("a11y_ev", 0).put("wake", "?");
        o.put("frames", "?").put("late", "?").put("ui_ms", "?");
        // Jan 2: what the busy time was: seconds in a call since the last line, and her main process's busiest threads (names only, ms)
        long cm = ListenService.callMsNow(); o.put("call", callMs0 < 0 || cm < callMs0 ? "?" : (Object) ((cm - callMs0) / 1000)); callMs0 = cm;
        try { o.put("busy", busy()); } catch (Throwable e) { o.put("busy", "?"); }
        boolean lan = ListenService.lanUp || Lan.homeSure(c), ts = false;
        try { ts = Ts.running(); } catch (Throwable ignored) { }
        o.put("home", lan ? "wifi" : ts ? "ts" : "none").put("ts", ts ? 1 : 0);
        try { int u = Process.myUid(); long rx = TrafficStats.getUidRxBytes(u), tx = TrafficStats.getUidTxBytes(u); o.put("rx_kb", n(rx < 0 ? -1 : rx >> 10)).put("tx_kb", n(tx < 0 ? -1 : tx >> 10)); }
        catch (Throwable e) { o.put("rx_kb", "?").put("tx_kb", "?"); }
        JSONArray en = ends(c); if (en.length() > 0) o.put("ends", en);
        return o;
    }

    /** each end of hers Android knows of (Android 11 on), in the house's words; each told once */
    private static JSONArray ends(Context c) {
        JSONArray a = new JSONArray();
        if (Build.VERSION.SDK_INT < 30) return a;
        try {
            android.content.SharedPreferences p = c.getSharedPreferences("cc", Context.MODE_PRIVATE); long seen = p.getLong("stats_ends_at", 0), top = seen;
            List<android.app.ApplicationExitInfo> l = ((ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).getHistoricalProcessExitReasons(c.getPackageName(), 0, 12);
            for (int i = l.size() - 1; i >= 0; i--) {
                android.app.ApplicationExitInfo x = l.get(i); if (x.getTimestamp() <= seen) continue;
                top = Math.max(top, x.getTimestamp()); int r = x.getReason();
                String why = r == android.app.ApplicationExitInfo.REASON_CRASH || r == android.app.ApplicationExitInfo.REASON_CRASH_NATIVE ? "crash" : r == android.app.ApplicationExitInfo.REASON_ANR ? "anr"
                    : r == android.app.ApplicationExitInfo.REASON_LOW_MEMORY ? "lowmem" : r == android.app.ApplicationExitInfo.REASON_USER_REQUESTED || r == android.app.ApplicationExitInfo.REASON_USER_STOPPED ? "hand"
                    : r == android.app.ApplicationExitInfo.REASON_EXIT_SELF ? "self" : r == android.app.ApplicationExitInfo.REASON_SIGNALED ? "killed" : r == android.app.ApplicationExitInfo.REASON_PACKAGE_UPDATED ? "update" : "other";
                a.put(new JSONObject().put("t", x.getTimestamp() / 1000).put("why", why));
            }
            if (top > seen) p.edit().putLong("stats_ends_at", top).apply();
        } catch (Throwable e) { Log.w("CC", "stats ends: " + e.getClass().getSimpleName()); }
        return a;
    }

    private static long callMs0 = -1;
    private static java.util.Map<String, Long> thr0;
    /** the main process's threads by name: the 4 busiest since the last line, «name:ms» (a new thread counts from zero) */
    private static String busy() {
        java.util.Map<String, Long> now = new java.util.HashMap<>();
        File[] ts = new File("/proc/self/task").listFiles(); if (ts == null) return "?";
        for (File t : ts) {
            String st = first(t.getPath() + "/stat"); int a = st.indexOf('('), z = st.lastIndexOf(')'); if (a < 0 || z < a) continue;
            String nm = st.substring(a + 1, z).replace(' ', '_').replaceAll("[^A-Za-z0-9_.:-]", "").replaceAll("[0-9]+$", "");
            if (nm.matches(".*[0-9]\\.[0-9].*") || nm.contains("OkHttp") || nm.contains("http")) nm = "net";   // (never a server's name or address)
            if (!nm.matches("[A-Za-z].*")) nm = "t" + nm; if (nm.length() > 20) nm = nm.substring(0, 20);
            String[] p = st.substring(z + 2).split(" ");
            try { now.merge(nm, (Long.parseLong(p[11]) + Long.parseLong(p[12])) * 10, Long::sum); } catch (Exception ignored) { }
        }
        java.util.Map<String, Long> was = thr0; thr0 = now;
        if (was == null) return "?";
        List<java.util.Map.Entry<String, Long>> d = new ArrayList<>();
        for (java.util.Map.Entry<String, Long> e : now.entrySet()) { long v = e.getValue() - was.getOrDefault(e.getKey(), 0L); if (v > 0) d.add(new java.util.AbstractMap.SimpleEntry<>(e.getKey(), v)); }
        d.sort((x, y) -> Long.compare(y.getValue(), x.getValue()));
        StringBuilder b = new StringBuilder(); for (int i = 0; i < Math.min(4, d.size()); i++) b.append(i > 0 ? " " : "").append(d.get(i).getKey()).append(':').append(d.get(i).getValue());
        return b.length() == 0 ? "-" : b.toString();
    }

    private static boolean stopped(Context c) { return c.getSharedPreferences("cc", Context.MODE_PRIVATE).getBoolean("stats_stop", false); }

    private static long ticks(int pid) {
        String s = first("/proc/" + pid + "/stat"); int k = s.lastIndexOf(')');
        if (k < 0) return 0;
        String[] p = s.substring(k + 2).split(" ");
        try { return Long.parseLong(p[11]) + Long.parseLong(p[12]); } catch (Exception e) { return 0; }
    }

    private static String first(String path) {
        try (BufferedReader r = new BufferedReader(new FileReader(path))) { String l = r.readLine(); return l == null ? "" : l.trim(); } catch (Throwable e) { return ""; }
    }

    private static int count = -1;
    private static synchronized void add(String l) {
        if (count < 0) count = read().size();
        try (FileOutputStream o = new FileOutputStream(f, true)) { o.write((l + "\n").getBytes("UTF-8")); count++; } catch (Throwable e) { Log.w("CC", "stats add"); }
        if (count > KEEP + 48) { List<String> all = read(); write(new ArrayList<>(all.subList(Math.max(0, all.size() - KEEP), all.size()))); count = Math.min(all.size(), KEEP); }
    }

    private static synchronized List<String> read() {
        List<String> a = new ArrayList<>();
        if (f == null || !f.exists()) return a;
        try (BufferedReader r = new BufferedReader(new FileReader(f))) { String l; while ((l = r.readLine()) != null) if (!l.isEmpty()) a.add(l); } catch (Throwable ignored) { }
        return a;
    }

    private static synchronized void write(List<String> a) {
        try {
            File t = new File(f.getPath() + ".new");
            try (FileOutputStream o = new FileOutputStream(t)) { for (String l : a) o.write((l + "\n").getBytes("UTF-8")); }
            if (!t.renameTo(f)) Log.w("CC", "stats rename");
        } catch (Throwable e) { Log.w("CC", "stats write"); }
    }

    /** what waits goes to the house, the oldest first, by the signed door; at home every 30 min, away (Tailscale) an hour apart at most */
    private static void send(Context c) throws Exception {
        boolean home = Lan.homeSure(c); long now = System.currentTimeMillis();
        if (now - sentAt < (home ? 1_800_000L : 3_600_000L)) return;
        String lan = Prefs.lanBase(c), ts = Prefs.tsBase(c), secret = Prefs.homeSecret(c);
        if (secret.isEmpty()) return;
        String base = (ListenService.lanUp || home) && !lan.isEmpty() ? lan : !home && !ts.isEmpty() ? Ts.base(ts) : "";
        if (base.isEmpty()) return;
        List<String> a = read(); boolean st = stopped(c);
        if (st) a = new ArrayList<>(); else if (a.isEmpty()) return;   // (stopped by the house: an empty ask an hour apart, to hear when it goes on)
        int k = Math.min(BATCH, a.size());
        JSONArray ls = new JSONArray(); for (int i = 0; i < k; i++) try { ls.put(new JSONObject(a.get(i))); } catch (Throwable ignored) { }
        String text = new JSONObject().put("op", "dev_stats").put("lines", ls).toString();
        String id = "c-dev-" + Long.toString(now, 36) + "ds"; long t = now;
        JSONObject o = new JSONObject().put("id", id).put("kind", "devices").put("command", text).put("ts", t).put("sig", Lan.sign(secret, id, t, text));
        String[] r = Lan.fetch1(base + "/cc/in/cmd", o.toString(), 8000);
        sentAt = now;
        if (!"200".equals(r[0])) return;
        // the house's answer (on its «st» channel, home door only): «stop» true = drop what waits and stop measuring till it says false
        if (base.equals(lan)) try {
            for (int w = 0; w < 6; w++) {
                Thread.sleep(2000); JSONArray it = Lan.out(c, "st", now / 1000.0 - 60); if (it == null) break;
                JSONObject m = null; for (int i = 0; i < it.length(); i++) { JSONObject x = it.optJSONObject(i), y = x == null ? null : x.optJSONObject("m"); if (y != null && id.equals(y.optString("id"))) m = y; }
                if (m == null) continue;
                boolean stop = m.optBoolean("stop", false) || (m.optJSONObject("result") != null && m.optJSONObject("result").optBoolean("stop", false));
                c.getSharedPreferences("cc", Context.MODE_PRIVATE).edit().putBoolean("stats_stop", stop).apply();
                if (stop) { synchronized (DevStats.class) { write(new ArrayList<>()); count = 0; } return; }
                break;
            }
        } catch (Throwable ignored) { }
        if (st) return;   // (the house took the signed command; its «ok» comes on its answer channel)
        synchronized (DevStats.class) { List<String> cur = read(); List<String> rest = cur.size() >= k ? new ArrayList<>(cur.subList(k, cur.size())) : new ArrayList<>(); write(rest); count = rest.size(); }
    }
}
