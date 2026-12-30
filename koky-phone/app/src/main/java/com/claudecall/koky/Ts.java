package com.claudecall.koky;

import android.content.Context;
import android.content.Intent;
import android.net.ConnectivityManager;
import android.net.Network;
import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import org.json.JSONObject;

/** The app's side of its Tailscale (TsService runs it in ":ts"): only HTTP to 127.0.0.1:TsService.CTL, never the library.
 *  base(target) = a 127.0.0.1 port that reaches the NAS's Tailscale address over her node ("" while it can't).
 *  The same as the tablet's Ts: started afresh after the network changes and after misses (an app's tsnet hears of neither). */
final class Ts {
    static volatile Context app;
    static volatile String last = "{\"state\":\"Starting\"}";
    private static volatile String fwdFor = "", fwdBase = "";
    private static volatile long fwdAt, restartAt;
    private static volatile int miss;
    private static boolean watching;

    static File dir(Context c) { return new File(c.getFilesDir(), "tsnet"); }

    static void start(Context c) {
        app = c.getApplicationContext();
        if (android.os.Build.VERSION.SDK_INT < 26) { last = "{\"state\":\"Broken\",\"err\":\"Android older than 8\"}"; return; }
        try { app.startService(new Intent(app, TsService.class)); } catch (Throwable ignored) { }   // (refused from the background: started again on the next open / job)
        watchNet();
    }

    /** a new network (out of the house, back on the Wi-Fi): its node started afresh 4 s later */
    private static synchronized void watchNet() {
        if (watching || app == null) return;
        try {
            ConnectivityManager cm = app.getSystemService(ConnectivityManager.class);
            cm.registerDefaultNetworkCallback(new ConnectivityManager.NetworkCallback() {
                Network seen;
                @Override public void onAvailable(Network n) {
                    if (seen != null && !seen.equals(n)) new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> { restart(); Nas.netChanged(app); }, 4000);
                    seen = n;
                }
            });
            watching = true;
        } catch (Throwable ignored) { }
    }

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
        try { String s = new String(Files.readAllBytes(new File(dir(app), "crash.txt").toPath()), "UTF-8").trim(); return s.length() > 300 ? s.substring(0, 300) : s; }
        catch (Exception e) { return ""; }
    }

    /** {"state": "Running" | "NeedsLogin" (+ "url") | "Starting" | "Stopped" | "Broken", ...} */
    static String state() {
        if (android.os.Build.VERSION.SDK_INT < 26) return last;
        String s;
        try { s = get("/state", 800); }
        catch (Exception e) {
            String c = crash();
            s = c.isEmpty() ? "{\"state\":\"Starting\"}" : "{\"state\":\"Broken\",\"err\":" + JSONObject.quote(c) + "}";
        }
        last = s;
        return s;
    }

    static String word() { try { return new JSONObject(last).optString("state", ""); } catch (Exception e) { return ""; } }

    static boolean running() { try { return "Running".equals(new JSONObject(state()).optString("state")); } catch (Exception e) { return false; } }

    static String loginUrl() { try { return new JSONObject(state()).optString("url", ""); } catch (Exception e) { return ""; } }

    /** "http://100.x.y.z:port" (the NAS on his tailnet) → "http://127.0.0.1:<p>" through her node; "" when it isn't running */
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

    /** a call through it got no answer: after 3 in a row its node is started afresh (at most every 5 minutes) */
    static void missed() { fwdAt = 0; if (++miss >= 3) restart(); }   // (a dead port forgotten at once)
    static void reached() { miss = 0; }

    static synchronized void restart() {
        long now = System.currentTimeMillis();
        if (app == null || now - restartAt < 5 * 60_000) return;
        restartAt = now; miss = 0; fwdAt = 0;
        new File(dir(app), "early_deaths").delete();   // (killed on purpose: not an early death)
        try {
            android.app.ActivityManager am = (android.app.ActivityManager) app.getSystemService(Context.ACTIVITY_SERVICE);
            for (android.app.ActivityManager.RunningAppProcessInfo p : am.getRunningAppProcesses())
                if (p.processName.endsWith(":ts")) android.os.Process.killProcess(p.pid);
        } catch (Throwable ignored) { }
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> start(app), 1500);
    }
}
