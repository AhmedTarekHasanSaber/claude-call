package com.claudecall.farida;

import android.content.Context;
import android.content.Intent;
import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import org.json.JSONObject;

/** Her side of Tailscale (TsService runs it in ":ts"): only HTTP to 127.0.0.1:TsService.CTL, never the library itself.
 *  base(target) = a 127.0.0.1 port that reaches the NAS's Tailscale address over her tailnet ("" while it can't). */
final class Ts {
    static volatile Context app;
    static volatile String last = "{\"state\":\"Starting\"}";   // the newest /state, for the page (no blocking call from JS)
    private static volatile String fwdFor = "", fwdBase = "";
    private static volatile long fwdAt;

    static File dir(Context c) { return new File(c.getFilesDir(), "tsnet"); }

    static void start(Context c) {
        app = c.getApplicationContext();
        if (android.os.Build.VERSION.SDK_INT < 26) { last = "{\"state\":\"Broken\",\"err\":\"Android older than 8\"}"; return; }   // tsn.aar's minimum
        try { app.startService(new Intent(app, TsService.class)); } catch (Throwable ignored) { }
        if (Car.build(app)) hold();
    }

    /** Jan 1, 2027, his car («فريده عربيه مبقتش تسمعني تماما»): the house saw her node there come up anew every 90 s and never reach it. ":ts" was a plain started
     *  service, the first thing Android ends when the box's memory runs out, while her own process has the notification (KeepService). Bound from hers it is worth as much as hers */
    private static boolean held;
    private static synchronized void hold() {
        if (held) return;
        try {
            held = app.bindService(new Intent(app, TsService.class), new android.content.ServiceConnection() {
                @Override public void onServiceConnected(android.content.ComponentName n, android.os.IBinder b) { again(); }   // (made again by Android after an end: its node is started too)
                @Override public void onServiceDisconnected(android.content.ComponentName n) { fwdAt = 0; }
                @Override public void onBindingDied(android.content.ComponentName n) { try { app.unbindService(this); } catch (Throwable ignored) { } held = false; }
            }, Context.BIND_AUTO_CREATE | Context.BIND_IMPORTANT);
        } catch (Throwable e) { Diag.add("tailscale: bind: " + e.getClass().getSimpleName()); }
    }
    private static void again() { try { app.startService(new Intent(app, TsService.class)); } catch (Throwable ignored) { } }

    static String get(String path, int ms) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL("http://127.0.0.1:" + TsService.CTL + path).openConnection();
        h.setConnectTimeout(ms); h.setReadTimeout(ms + 3000);
        try (InputStream in = h.getInputStream()) {
            java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream(); byte[] buf = new byte[4096]; int r;
            while ((r = in.read(buf)) > 0) b.write(buf, 0, r);
            return b.toString("UTF-8");
        } finally { h.disconnect(); }
    }

    static String crash() {
        if (app == null) return "";
        try { String s = new String(Files.readAllBytes(new File(dir(app), "crash.txt").toPath()), "UTF-8").trim(); return s.length() > 600 ? s.substring(0, 600) : s; }
        catch (Exception e) { return ""; }
    }

    /** {"state": "Running" | "NeedsLogin" (+ "url": the login page) | "Starting" | "Stopped" | "Broken", ...} */
    static String state() {
        if (android.os.Build.VERSION.SDK_INT < 26) return last;
        String s;
        try { s = get("/state", 800); }
        catch (Exception e) {
            String c = crash();
            s = c.isEmpty() ? "{\"state\":\"Starting\"}" : "{\"state\":\"Broken\",\"err\":" + JSONObject.quote(c) + "}";
        }
        last = s; stuck(word());
        return s;
    }

    /** Dec 23, right after her Wi-Fi was closed and opened: the node, started again while the network was only coming back, stood at «NoState» for ten
     *  minutes and nothing looked at it (a new network, or three misses over it, start it again: neither came), and out of the house that is no way home.
     *  Not running with a network there, and no login asked, for a minute and a half = started again; every time it waits longer for that (5 min … an hour) */
    private static volatile long stuckAt; private static volatile int stuckN;
    private static void stuck(String w) {
        long now = System.currentTimeMillis();
        if ("Running".equals(w)) stuckN = 0;
        if (app == null || w.isEmpty() || w.matches("Running|NeedsLogin|NeedsMachineAuth|Broken") || Diag.net(app).startsWith("none")) { stuckAt = 0; return; }
        if (stuckAt == 0 || now < stuckAt) { stuckAt = now; return; }
        if (now - stuckAt < 90_000 || now - restartAt < Math.min(60, 5 << Math.min(stuckN, 4)) * 60_000L) return;
        stuckAt = 0; stuckN++; restart("stuck at " + w);
    }

    /** One word for the NAS's log (her heartbeat): Running, NeedsLogin, Starting, Broken… */
    static String word() {
        try { return new JSONObject(last).optString("state", ""); } catch (Exception e) { return ""; }
    }

    static boolean running() {
        try { return "Running".equals(new JSONObject(state()).optString("state")); } catch (Exception e) { return false; }
    }

    /** target = "http://100.x.y.z:port" (the NAS on his tailnet) → "http://127.0.0.1:<p>" through her node; "" when
     *  her Tailscale isn't running. Kept a minute (a restarted :ts has new ports: forgotten on a failure). */
    static String base(String target) {
        if (target == null || !target.matches("http://100\\.[0-9.]+:[0-9]+")) return "";
        if (target.equals(fwdFor) && System.currentTimeMillis() - fwdAt < 60_000) return fwdBase;
        if (!running()) return "";
        try {
            String b = "http://127.0.0.1:" + new JSONObject(get("/forward?t=" + target.substring("http://".length()), 1500)).getInt("port");
            fwdFor = target; fwdBase = b; fwdAt = System.currentTimeMillis();
            return b;
        } catch (Throwable e) { return ""; }
    }

    static void forgetForward() { fwdAt = 0; }

    /** build 12: her node keeps a dead way to the tailnet after the network changes (Dec 20: she left the house's Wi-Fi
     *  and never reached the NAS over Tailscale again, though it said Running). After 3 misses over Tailscale in a row
     *  (≥ 2 min apart from the first), or a new network, the ":ts" process is ended and started fresh; ≤ once in 5 min. */
    private static volatile int miss; private static volatile long missFrom, restartAt;
    private static volatile String netSeen = "";
    static void missed() {
        long now = System.currentTimeMillis();
        if (miss++ == 0) missFrom = now;
        if (miss >= 3 && now - missFrom > 120_000) restart("3 misses over Tailscale");
    }
    static void reached() { miss = 0; }
    static void netIs(String id) {
        if (id == null || id.equals(netSeen)) return;
        boolean first = netSeen.isEmpty(); netSeen = id;
        if (!first) restart("a new network");
    }
    static synchronized void restart(String why) {
        long now = System.currentTimeMillis();
        if (app == null || now - restartAt < 5 * 60_000) return;
        restartAt = now; miss = 0; fwdAt = 0;
        Diag.add("tailscale: started again (" + why + ")");
        try {
            android.app.ActivityManager am = (android.app.ActivityManager) app.getSystemService(Context.ACTIVITY_SERVICE);
            for (android.app.ActivityManager.RunningAppProcessInfo p : am.getRunningAppProcesses())
                if (p.processName.endsWith(":ts")) android.os.Process.killProcess(p.pid);
        } catch (Throwable ignored) { }
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> start(app), 1500);
    }
}
