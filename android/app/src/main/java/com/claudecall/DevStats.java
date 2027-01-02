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
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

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
    private static final int EVERY = 300_000, KEEP = 288, BATCH = 100;
    private static File f;
    private static long rx0 = -1, tx0 = -1, cpu0 = -1, at0, batAt0 = -1, sentAt;
    private static int bat0 = -1;
    private static final SimpleDateFormat HM = new SimpleDateFormat("MM-dd HH:mm:ss", Locale.US);

    static synchronized void start(Context c) {
        if (f != null) return;
        final Context app = c.getApplicationContext();
        f = new File(app.getFilesDir(), "devstats.txt");
        Thread t = new Thread(() -> {
            int n = 0;
            while (true) {
                try { Thread.sleep(n == 0 ? 60_000 : EVERY); } catch (InterruptedException e) { return; }
                try { ends(app); add(line(app)); } catch (Throwable e) { Log.w("CC", "stats: " + e.getClass().getSimpleName()); }
                n++; try { send(app); } catch (Throwable e) { Log.w("CC", "stats send: " + e.getClass().getSimpleName()); }
            }
        }, "dev-stats");
        t.setDaemon(true); t.setPriority(Thread.MIN_PRIORITY); t.start();
    }

    /** «01-02 11:05:00 admin v183 a37 | front 0 screen 1 | free 3120/7800 low 0 | disk 41 GB | heat 0 | bat 64 chg 0 drop 3.1/h | me 180 cpu 1% | gps 1 ears 1 ts 1 | house 40s lan | rx 12 tx 3 kB» */
    static String line(Context c) {
        StringBuilder b = new StringBuilder(HM.format(new Date())).append(" admin v").append(Updater.currentVersion(c)).append(" a").append(Build.VERSION.SDK_INT);
        b.append(" | front ").append(WebActivity.front != null ? 1 : 0);
        try { b.append(" screen ").append(((PowerManager) c.getSystemService(Context.POWER_SERVICE)).isInteractive() ? 1 : 0); } catch (Throwable e) { b.append(" screen ?"); }
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        try { ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo(); am.getMemoryInfo(mi); b.append(" | free ").append(mi.availMem >> 20).append('/').append(mi.totalMem >> 20).append(" low ").append(mi.lowMemory ? 1 : 0); }
        catch (Throwable e) { b.append(" | free ?"); }
        try { StatFs s = new StatFs(c.getFilesDir().getPath()); b.append(" | disk ").append(s.getAvailableBytes() >> 30).append(" GB"); } catch (Throwable e) { b.append(" | disk ?"); }
        try { b.append(" | heat ").append(Build.VERSION.SDK_INT >= 29 ? String.valueOf(((PowerManager) c.getSystemService(Context.POWER_SERVICE)).getCurrentThermalStatus()) : "?"); } catch (Throwable e) { b.append(" | heat ?"); }
        // the battery: %, charging, and how much it went down an hour since the last line when it wasn't charging (the number he cares for)
        try {
            Intent bi = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            int lv = bi == null ? -1 : bi.getIntExtra(BatteryManager.EXTRA_LEVEL, -1), sc = bi == null ? -1 : bi.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
            int st = bi == null ? -1 : bi.getIntExtra(BatteryManager.EXTRA_STATUS, -1); boolean chg = st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL;
            int pct = lv >= 0 && sc > 0 ? Math.round(lv * 100f / sc) : -1; long now = SystemClock.elapsedRealtime();
            b.append(" | bat ").append(pct < 0 ? "?" : String.valueOf(pct)).append(" chg ").append(bi == null ? "?" : chg ? "1" : "0");
            if (!chg && pct >= 0 && bat0 >= 0 && batAt0 > 0 && now > batAt0 && bat0 >= pct) b.append(" drop ").append(String.format(Locale.US, "%.1f", (bat0 - pct) * 3_600_000.0 / (now - batAt0))).append("/h");
            else b.append(" drop ?");
            if (chg || pct < 0) { bat0 = -1; batAt0 = -1; } else { bat0 = pct; batAt0 = now; }
        } catch (Throwable e) { b.append(" | bat ?"); }
        // her own processes: memory (PSS MB) and processor
        long cpu = 0; StringBuilder me = new StringBuilder();
        try {
            List<ActivityManager.RunningAppProcessInfo> ps = am.getRunningAppProcesses();
            if (ps != null && !ps.isEmpty()) {
                int[] pids = new int[ps.size()]; for (int i = 0; i < pids.length; i++) pids[i] = ps.get(i).pid;
                android.os.Debug.MemoryInfo[] ms = am.getProcessMemoryInfo(pids); long pss = 0;
                for (int i = 0; i < pids.length; i++) { if (ms != null && i < ms.length) pss += ms[i].getTotalPss(); cpu += ticks(pids[i]); }
                me.append(" me ").append(pss >> 10);
            } else me.append(" me ?");
        } catch (Throwable e) { me.append(" me ?"); }
        b.append(" |").append(me);
        long now = System.currentTimeMillis();
        b.append(" cpu ").append(cpu0 >= 0 && now > at0 && cpu >= cpu0 ? Math.round((cpu - cpu0) * 1000.0 / (now - at0) / Math.max(1, Runtime.getRuntime().availableProcessors())) + "%" : "?");
        cpu0 = cpu; at0 = now;
        // what she leaves on: the GPS watch, the ears (the listening service), Tailscale
        b.append(" | gps ").append(PlaceWatch.on() ? 1 : 0).append(" ears ").append("متوقف".equals(ListenService.status) ? 0 : 1);
        try { b.append(" ts ").append(Ts.running() ? 1 : 0); } catch (Throwable e) { b.append(" ts ?"); }
        b.append(" | house ").append(ListenService.lanSeenAt > 0 ? (now - ListenService.lanSeenAt) / 1000 + "s lan" : "? lan");
        try {
            int u = Process.myUid(); long rx = TrafficStats.getUidRxBytes(u), tx = TrafficStats.getUidTxBytes(u);
            b.append(" | rx ").append(rx0 >= 0 && rx >= rx0 ? String.valueOf((rx - rx0) >> 10) : "?").append(" tx ").append(tx0 >= 0 && tx >= tx0 ? String.valueOf((tx - tx0) >> 10) : "?").append(" kB");
            rx0 = rx; tx0 = tx;
        } catch (Throwable e) { b.append(" | rx ? tx ? kB"); }
        return b.toString();
    }

    /** each end of hers Android knows of (Android 11 on): which process, why, how much it held. Each told once */
    private static void ends(Context c) {
        if (Build.VERSION.SDK_INT < 30) return;
        try {
            android.content.SharedPreferences p = c.getSharedPreferences("cc", Context.MODE_PRIVATE); long seen = p.getLong("stats_ends_at", 0), top = seen;
            List<android.app.ApplicationExitInfo> l = ((ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).getHistoricalProcessExitReasons(c.getPackageName(), 0, 12);
            for (int i = l.size() - 1; i >= 0; i--) {
                android.app.ApplicationExitInfo x = l.get(i); if (x.getTimestamp() <= seen) continue;
                top = Math.max(top, x.getTimestamp()); String n = x.getProcessName(); int k = n.indexOf(':');
                add(HM.format(new Date(x.getTimestamp())) + " admin ended " + (k < 0 ? "me" : n.substring(k + 1)) + " why " + x.getReason() + " weight " + x.getImportance() + " rss " + (x.getRss() >> 10));
            }
            if (top > seen) p.edit().putLong("stats_ends_at", top).apply();
        } catch (Throwable e) { Log.w("CC", "stats ends: " + e.getClass().getSimpleName()); }
    }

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
        List<String> a = read(); if (a.isEmpty()) return;
        int k = Math.min(BATCH, a.size());
        JSONArray ls = new JSONArray(); for (int i = 0; i < k; i++) ls.put(a.get(i));
        String text = new JSONObject().put("op", "device_stats").put("kind", "admin").put("lines", ls).toString();
        String id = "c-dev-" + Long.toString(now, 36) + "ds"; long t = now;
        JSONObject o = new JSONObject().put("id", id).put("kind", "devices").put("command", text).put("ts", t).put("sig", Lan.sign(secret, id, t, text));
        String[] r = Lan.fetch1(base + "/cc/in/cmd", o.toString(), 8000);
        sentAt = now;
        if (!"200".equals(r[0])) return;
        synchronized (DevStats.class) { List<String> cur = read(); List<String> rest = cur.size() >= k ? new ArrayList<>(cur.subList(k, cur.size())) : new ArrayList<>(); write(rest); count = rest.size(); }
    }
}
