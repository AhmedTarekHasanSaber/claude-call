package com.claudecall;

import android.content.Context;
import android.content.Intent;
import java.io.File;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.file.Files;
import org.json.JSONObject;

/** Tailscale inside the app (he asked Dec 15: the Tailscale app kept closing on the phone): the app is its own device
 *  on his tailnet («farida-phone»). It runs in its own process (TsService, APK 41) so a crash there never closes the
 *  app; this side only talks to it on 127.0.0.1:TsService.CTL and never loads the library. Lan.fetch reaches the NAS's
 *  Tailscale address through a port it passes on. Until he logs in once, or if it can't run, the Tailscale app's own
 *  VPN and ntfy are used as before. */
public class Ts {
    static volatile Context app;

    static File dir(Context c) { return new File(c.getFilesDir(), "tsnet"); }

    static void start(Context c) {
        app = c.getApplicationContext();
        try { app.startService(new Intent(app, TsService.class)); } catch (Throwable ignored) { }
    }

    // Jan 2 (his rule 1, CLAUDE.md: «on the house Wi-Fi … NEVER through Tailscale»; the stats showed it running at home): at home,
    // once the house has answered on its LAN door for a minute, the «:ts» process is ended; it starts again by itself when the
    // phone leaves (a new network, or the LAN door silent for 15 s)
    static volatile boolean asleep;
    private static volatile long sleptAt;
    static void startIfAway(Context c) { if (Lan.homeSure(c)) { sleepAtHome(c); return; } asleep = false; start(c); }
    /** home (the LAN door answered in the last minute on the house Wi-Fi): the «:ts» process ends, whatever started it (at most a minute apart) */
    static void sleepAtHome(Context c) {
        if (c == null || !Lan.homeSure(c)) return;
        app = c.getApplicationContext(); asleep = true; badSince = 0;
        long now = System.currentTimeMillis(); if (now - sleptAt < 60_000) return; sleptAt = now;
        boolean had = false;
        try {
            android.app.ActivityManager am = c.getSystemService(android.app.ActivityManager.class);
            for (android.app.ActivityManager.RunningAppProcessInfo p : am.getRunningAppProcesses())
                if (p.processName != null && p.processName.endsWith(":ts")) { android.os.Process.killProcess(p.pid); had = true; }
            c.stopService(new Intent(c, TsService.class));
        } catch (Throwable ignored) { }
        new File(dir(c), "early_deaths").delete();   // (ended on purpose, not one of its own early deaths)
        if (had) lastRestart = new java.text.SimpleDateFormat("HH:mm", java.util.Locale.US).format(new java.util.Date(now)) + " asleep at home";
    }
    /** the house's Wi-Fi went silent: away = start it (safe to repeat) */
    static void wake(Context c, String why) { if (c == null || Lan.homeSure(c)) return; if (asleep) lastRestart = why; asleep = false; sleptAt = 0; start(c); }

    /** He tapped «جرّب تاني»: forget the crash and start it again. */
    static void retry(Context c) {
        new File(dir(c), "early_deaths").delete();
        new File(dir(c), "crash.txt").delete();
        start(c);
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
        try { String s = new String(Files.readAllBytes(new File(dir(app), "crash.txt").toPath()), "UTF-8").trim(); return s.length() > 1500 ? s.substring(0, 1500) : s; }
        catch (Exception e) { return ""; }
    }

    /** {"state": "Running" | "NeedsLogin" | "Starting" | "Stopped" | "Broken", "url": login page, "ips": [...], "err": ...} */
    static String state() {
        try { return get("/state", 800); }
        catch (Exception e) {
            String c = crash();
            boolean dead = app != null && new File(dir(app), "early_deaths").exists() && !c.isEmpty();
            if (!c.isEmpty() && (dead || stopped())) return "{\"state\":\"Broken\",\"err\":" + JSONObject.quote(c) + "}";
            return "{\"state\":\"Starting\"}";
        }
    }

    static boolean stopped() {
        try { return Integer.parseInt(new String(Files.readAllBytes(new File(dir(app), "early_deaths").toPath())).trim()) >= 2; }
        catch (Exception e) { return false; }
    }

    static boolean running() {
        try { return "Running".equals(new JSONObject(get("/state", 500)).optString("state")); } catch (Exception e) { return false; }
    }

    /** The NAS's Tailscale address as the app's own: http://127.0.0.1:<port> passed on over the tailnet, else as it was. */
    static String base(String tsBase) {
        if (tsBase == null || !tsBase.startsWith("http://100.") || !running()) return tsBase;
        String t = tsBase.substring("http://".length());
        try { return "http://127.0.0.1:" + new JSONObject(get("/forward?t=" + t, 1500)).getInt("port"); }   // asked each time: a restarted :ts has new ports
        catch (Throwable e) { return tsBase; }
    }

    // Dec 21: at work on mobile data the app's Tailscale stopped reaching the NAS after the phone left the home Wi-Fi
    // (3 hours of «الـ NAS مش بيرد»; the Tailscale app on the phone got through at once). tsnet inside an app gets no
    // word of the network change, so it is started afresh: when the phone's network changes, and when the NAS hasn't
    // answered through it for a minute. Its keys stay in files/tsnet, so a fresh start is back on the tailnet in seconds.
    static volatile long restartAt = 0, badSince = 0;
    static volatile String lastRestart = "";

    /** Ends the ":ts" process and starts it again (at most every `gapMs`). */
    static void restart(Context c, String why, long gapMs) {
        long now = System.currentTimeMillis();
        if (c == null) return;
        if (now - restartAt < gapMs) { if (asleep) { final Context a0 = c.getApplicationContext(); new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> startIfAway(a0), 1500); } return; }
        restartAt = now; badSince = 0;
        final Context a = c.getApplicationContext(); app = a;
        try {
            android.app.ActivityManager am = a.getSystemService(android.app.ActivityManager.class);
            for (android.app.ActivityManager.RunningAppProcessInfo p : am.getRunningAppProcesses())
                if (p.processName != null && p.processName.endsWith(":ts")) android.os.Process.killProcess(p.pid);
        } catch (Throwable ignored) { }
        new File(dir(a), "early_deaths").delete();   // ended on purpose: not one of its own early deaths
        lastRestart = new java.text.SimpleDateFormat("HH:mm", java.util.Locale.US).format(new java.util.Date(now)) + " " + why;
        new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> startIfAway(a), 1500);
    }

    /** What a fetch to the NAS's Tailscale address did: no answer for a minute (and he is logged in) = start it afresh. */
    static void note(Context c, boolean ok) {
        long now = System.currentTimeMillis();
        if (ok) { badSince = 0; return; }
        if (badSince == 0) { badSince = now; return; }
        if (now - badSince < 60_000) return;
        String st = "";
        try { st = new JSONObject(state()).optString("state"); } catch (Exception ignored) { }
        if ("NeedsLogin".equals(st) || asleep) return;   // never logged in here: the Tailscale app / ntfy as before
        restart(c, "no answer 1 min (" + st + ")", 5 * 60_000);
    }

    static void logout() { try { get("/logout", 3000); } catch (Throwable ignored) { } }
}
