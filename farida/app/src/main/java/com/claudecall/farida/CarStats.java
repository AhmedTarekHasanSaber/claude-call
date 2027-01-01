package com.claudecall.farida;

import android.app.ActivityManager;
import android.content.Context;
import android.net.TrafficStats;
import android.os.Build;
import android.os.PowerManager;
import android.os.Process;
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
 * The box's own numbers (Jan 1, 2027, he said in the car: «خد انت ستاتستيك من الجهاز زي الرامات والبروسيسور واليوسج … انا مش عايز
 * كل شويه صور وابعت لك … خلي المعلومات دي انت اللي تجيبها»). In the car only, every 30 s one line: the box's free memory and whether
 * Android calls it low, her own processes' memory and processor, the box's load, the heat, her Tailscale, whether the house
 * answered lately, and what she sent and got. Kept in a small file on the box while the house doesn't answer (the box only
 * runs with the car, and may be cut off), sent to the house in batches the moment it does (`farida/carmsg` kind «stats»;
 * the house keeps them in RAM: `house farida car stats`). Numbers only: no place, no words, no names.
 */
final class CarStats {
    private CarStats() { }
    private static final int EVERY = 60_000, KEEP = 1440, BATCH = 300;   // 1440 lines = a day of driving at a line a minute (it was 30 s: «بقت تعلق», the box is short of breath)
    private static File f;
    private static long rx0 = -1, tx0 = -1, cpu0 = -1, at0;
    private static final SimpleDateFormat HM = new SimpleDateFormat("MM-dd HH:mm:ss", Locale.US);

    static synchronized void start(Context c) {
        if (f != null || !Car.on(c)) return;
        final Context app = c.getApplicationContext();
        f = new File(app.getFilesDir(), "carstats.txt");
        Thread t = new Thread(() -> {
            int n = 0;
            while (true) {
                try { Thread.sleep(n == 0 ? 15_000 : EVERY); } catch (InterruptedException e) { return; }
                try { ends(app); add(line(app)); } catch (Throwable e) { Log.w("Farida", "car stats: " + e); }
                if (n > 0) try { Ts.lost(); } catch (Throwable e) { Log.w("Farida", "car lost: " + e); }
                n++; try { send(app); } catch (Throwable e) { Log.w("Farida", "car stats send: " + e); }
            }
        }, "car-stats");
        t.setDaemon(true); t.setPriority(Thread.MIN_PRIORITY); t.start();
    }

    /** one line: «01-01 12:13:30 v176 free 412/1946 low 0 thr 216 | me 310 ts 45 | cpu 38% load 7.9 | heat 0 | ts Running | house 125s ts | rx 12 tx 3 kB» */
    static String line(Context c) {
        StringBuilder b = new StringBuilder(HM.format(new Date())).append(" v").append(Updater.mine(c));
        ActivityManager am = (ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE);
        try {
            ActivityManager.MemoryInfo mi = new ActivityManager.MemoryInfo(); am.getMemoryInfo(mi);
            b.append(" free ").append(mi.availMem >> 20).append('/').append(mi.totalMem >> 20).append(" low ").append(mi.lowMemory ? 1 : 0).append(" thr ").append(mi.threshold >> 20);
        } catch (Throwable e) { b.append(" mem ?"); }
        // her own processes (the main one, ":ts", ":hear"...): memory (PSS MB) and processor
        long cpu = 0; StringBuilder me = new StringBuilder();
        try {
            List<ActivityManager.RunningAppProcessInfo> ps = am.getRunningAppProcesses();
            if (ps != null) {
                int[] pids = new int[ps.size()]; for (int i = 0; i < pids.length; i++) pids[i] = ps.get(i).pid;
                android.os.Debug.MemoryInfo[] ms = am.getProcessMemoryInfo(pids);
                for (int i = 0; i < pids.length; i++) {
                    String nm = ps.get(i).processName; int k = nm.indexOf(':');
                    me.append(' ').append(k < 0 ? "me" : nm.substring(k + 1)).append(' ').append(ms != null && i < ms.length ? ms[i].getTotalPss() >> 10 : -1);
                    cpu += ticks(pids[i]);
                }
            }
        } catch (Throwable e) { me.append(" ?"); }
        b.append(" |").append(me);
        long now = System.currentTimeMillis();
        if (cpu0 >= 0 && now > at0 && cpu >= cpu0) b.append(" | cpu ").append(Math.round((cpu - cpu0) * 1000.0 / (now - at0) / Math.max(1, Runtime.getRuntime().availableProcessors()))).append('%');   // (ticks of 10 ms, of all the cores together)
        cpu0 = cpu; at0 = now;
        String la = first("/proc/loadavg"); if (!la.isEmpty()) b.append(" load ").append(la.split(" ")[0]);
        try { if (Build.VERSION.SDK_INT >= 29) b.append(" | heat ").append(((PowerManager) c.getSystemService(Context.POWER_SERVICE)).getCurrentThermalStatus()); } catch (Throwable ignored) { }
        b.append(" | ts ").append(Ts.word().isEmpty() ? "-" : Ts.word()).append(Ts.unread.isEmpty() ? "" : " unread " + Ts.unread).append(Ts.byHand.isEmpty() ? "" : " hand " + Ts.byHand);
        try { String[] s = first(new File(Ts.dir(c), "born").getPath()).split(" "); b.append(" age ").append((now - Long.parseLong(s[0])) / 1000).append("s n ").append(s[1]); } catch (Throwable ignored) { }   // (how long her Tailscale has lived, which start of this build)
        b.append(" | house ").append(Nas.viaAt > 0 ? (now - Nas.viaAt) / 1000 + "s " + Nas.via : "never");
        try {
            int u = Process.myUid(); long rx = TrafficStats.getUidRxBytes(u), tx = TrafficStats.getUidTxBytes(u);
            if (rx0 >= 0 && rx >= rx0 && tx >= tx0) b.append(" | rx ").append((rx - rx0) >> 10).append(" tx ").append((tx - tx0) >> 10).append(" kB");
            rx0 = rx; tx0 = tx;
        } catch (Throwable ignored) { }
        b.append(" | front ").append(BlackBox.front ? 1 : 0).append(" screen ").append(MainActivity.interactive(c) ? 1 : 0).append(" hands ").append(CarHands.bound ? 1 : 0);
        return b.toString();
    }

    /** what Android says of each end of hers (from Android 11 on): which process, why, how much memory it held. Each told once */
    private static void ends(Context c) {
        if (Build.VERSION.SDK_INT < 30) return;
        try {
            android.content.SharedPreferences p = CarDebug.prefs(c); long seen = p.getLong("ends_at", 0), top = seen;
            List<android.app.ApplicationExitInfo> l = ((ActivityManager) c.getSystemService(Context.ACTIVITY_SERVICE)).getHistoricalProcessExitReasons(c.getPackageName(), 0, 12);
            for (int i = l.size() - 1; i >= 0; i--) {
                android.app.ApplicationExitInfo x = l.get(i); if (x.getTimestamp() <= seen) continue;
                top = Math.max(top, x.getTimestamp()); String n = x.getProcessName(); int k = n.indexOf(':');
                add(HM.format(new Date(x.getTimestamp())) + " ended " + (k < 0 ? "me" : n.substring(k + 1)) + " why " + x.getReason() + " status " + x.getStatus() + " weight " + x.getImportance() + " rss " + (x.getRss() >> 10) + " " + Nas.why(new Exception(String.valueOf(x.getDescription()))).replace("Exception: ", ""));
            }
            if (top > seen) p.edit().putLong("ends_at", top).apply();
        } catch (Throwable e) { Log.w("Farida", "car stats: ends: " + e); }
    }

    private static volatile long googleAt;
    /** a line to Google didn't open (talk.js `failed`): each step of the way by itself and how long it took, at most once a minute:
     *  «01-01 17:19:53 google LTE real | name 40 | tcp 210 | tls 900», or where it stopped: «| tcp no 8000 SocketTimeout». No address, no key */
    static void google(Context c) {
        long now = android.os.SystemClock.elapsedRealtime();
        if (f == null || (googleAt > 0 && now - googleAt < 60_000)) return;
        googleAt = now; final Context app = c.getApplicationContext();
        Thread t = new Thread(() -> {
            StringBuilder b = new StringBuilder(HM.format(new Date())).append(" google ").append(net(app)); String step = "name"; long t0 = android.os.SystemClock.elapsedRealtime();
            try {
                java.net.InetAddress a = java.net.InetAddress.getByName(GOOGLE); b.append(" | name ").append(android.os.SystemClock.elapsedRealtime() - t0);
                step = "tcp"; t0 = android.os.SystemClock.elapsedRealtime();
                try (java.net.Socket s = new java.net.Socket(java.net.Proxy.NO_PROXY)) {
                    s.connect(new java.net.InetSocketAddress(a, 443), 8000); b.append(" | tcp ").append(android.os.SystemClock.elapsedRealtime() - t0);
                    step = "tls"; t0 = android.os.SystemClock.elapsedRealtime(); s.setSoTimeout(8000);
                    try (javax.net.ssl.SSLSocket x = (javax.net.ssl.SSLSocket) ((javax.net.ssl.SSLSocketFactory) javax.net.ssl.SSLSocketFactory.getDefault()).createSocket(s, GOOGLE, 443, true)) { x.startHandshake(); }
                    b.append(" | tls ").append(android.os.SystemClock.elapsedRealtime() - t0);
                }
            } catch (Throwable e) { b.append(" | ").append(step).append(" no ").append(android.os.SystemClock.elapsedRealtime() - t0).append(' ').append(e.getClass().getSimpleName().replace("Exception", "")); }
            add(b.toString());
        }, "car-google");
        t.setDaemon(true); t.start();
    }
    private static final String GOOGLE = "generativelanguage.googleapis.com";
    /** the box's network now: its kind, and whether Android itself reached the internet on it («real») */
    private static String net(Context c) {
        try {
            android.net.ConnectivityManager m = (android.net.ConnectivityManager) c.getSystemService(Context.CONNECTIVITY_SERVICE);
            android.net.NetworkCapabilities n = m.getNetworkCapabilities(m.getActiveNetwork()); if (n == null) return "no-network";
            return (n.hasTransport(android.net.NetworkCapabilities.TRANSPORT_WIFI) ? "wifi" : n.hasTransport(android.net.NetworkCapabilities.TRANSPORT_CELLULAR) ? "sim" : "other") + (n.hasCapability(android.net.NetworkCapabilities.NET_CAPABILITY_VALIDATED) ? " real" : " not-real");
        } catch (Throwable e) { return "net?"; }
    }

    /** utime + stime of a process of hers (ticks), 0 when it can't be read */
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
    /** one line added at the end (the flash is written a line at a time; the whole file only when it grows past a day) */
    private static synchronized void add(String l) {
        if (count < 0) count = read().size();
        try (FileOutputStream o = new FileOutputStream(f, true)) { o.write((l + "\n").getBytes("UTF-8")); count++; } catch (Throwable e) { Log.w("Farida", "car stats: " + e); }
        if (count > KEEP + 240) { List<String> all = read(); write(new ArrayList<>(all.subList(Math.max(0, all.size() - KEEP), all.size()))); count = Math.min(all.size(), KEEP); }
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
            if (!t.renameTo(f)) Log.w("Farida", "car stats: rename");
        } catch (Throwable e) { Log.w("Farida", "car stats: " + e); }
    }

    /** what waits goes to the house, the oldest first; what it took leaves the file */
    private static void send(Context c) throws Exception {
        List<String> a = read();
        if (a.isEmpty()) return;
        int k = Math.min(BATCH, a.size());
        JSONArray ls = new JSONArray(); for (int i = 0; i < k; i++) ls.put(a.get(i));
        Nas.Res r = Nas.post(c, "farida/carmsg", new JSONObject().put("kind", "stats").put("lines", ls).toString(), 15_000);
        if (r.code != 200) return;
        synchronized (CarStats.class) { List<String> now = read(); List<String> rest = now.size() >= k ? new ArrayList<>(now.subList(k, now.size())) : new ArrayList<>(); write(rest); count = rest.size(); }
    }
}
