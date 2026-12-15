package com.claudecall;

import android.content.Context;
import org.json.JSONObject;

/** Tailscale inside the app (he asked Dec 15: the Tailscale app kept closing on the phone): the app is its own device
 *  on his tailnet («farida-phone»), started by the always-running listener, so it lives as long as the calls do.
 *  No VPN and no other app; its keys stay in the app's files. Lan.fetch reaches the NAS's Tailscale address through
 *  a port on 127.0.0.1 that this passes on (Tsn.forward). Until he logs in once (a Tailscale page in the browser), or
 *  if the library can't run, the Tailscale app's own VPN is used as before. */
public class Ts {
    static volatile boolean started = false, broken = false;
    static volatile String lastErr = "";

    static synchronized void start(Context c) {
        if (started || broken) return;
        started = true;
        final String dir = c.getFilesDir().getAbsolutePath() + "/tsnet";
        new Thread(() -> {
            try { new java.io.File(dir).mkdirs(); tsn.Tsn.start(dir, "farida-phone"); }
            catch (Throwable e) { lastErr = String.valueOf(e.getMessage()); if (e instanceof UnsatisfiedLinkError) broken = true; started = false; }
        }, "tsnet-start").start();
    }

    /** {"state": "Running" | "NeedsLogin" | "Starting" | "Stopped", "url": login page, "ips": [...], "name": ...} */
    static String state() {
        if (broken) return "{\"state\":\"Broken\",\"err\":" + JSONObject.quote(lastErr) + "}";
        try { return tsn.Tsn.state(); } catch (Throwable e) { return "{\"state\":\"Stopped\",\"err\":" + JSONObject.quote(String.valueOf(e.getMessage())) + "}"; }
    }

    static boolean running() {
        try { return "Running".equals(new JSONObject(state()).optString("state")); } catch (Exception e) { return false; }
    }

    /** The NAS's Tailscale address as the app's own: http://127.0.0.1:<port> passed on over the tailnet, else as it was. */
    static String base(String tsBase) {
        if (tsBase == null || !tsBase.startsWith("http://100.") || !running()) return tsBase;
        try { long p = tsn.Tsn.forward(tsBase.substring("http://".length())); return "http://127.0.0.1:" + p; }
        catch (Throwable e) { return tsBase; }
    }

    static void logout() { try { tsn.Tsn.logout(); } catch (Throwable ignored) { } }
}
