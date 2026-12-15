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

    static void logout() { try { get("/logout", 3000); } catch (Throwable ignored) { } }
}
