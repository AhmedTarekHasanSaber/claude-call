package com.claudecall.farida;

import android.content.Context;
import android.net.wifi.WifiManager;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.util.concurrent.Executor;

/**
 * «فريدة كار»: the box's own Wi-Fi hotspot on by itself at every start, when he turns it on in her settings (he said Dec 26: «اوبشن … يفتح
 * الهوت سبوت برده اوتوماتيك او لا»). The hotspot's name and password are the box's own (set once in its Settings); nothing of them here.
 * Android keeps this to system apps: it goes through TetheringManager for an app the box lets change system settings (install.ps1:
 * appops WRITE_SETTINGS, hidden_api_policy); where the box says no, her settings show «مش متاح» and nothing else happens.
 */
final class CarHotspot {
    private CarHotspot() { }
    static volatile String last = "";

    static boolean on(Context c) {
        try {
            WifiManager w = (WifiManager) c.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            Method m = WifiManager.class.getMethod("isWifiApEnabled");
            return (Boolean) m.invoke(w);
        } catch (Throwable t) { return false; }
    }

    /** start the box's hotspot (its own settings) → null when asked, or why not */
    static String start(Context c0) {
        final Context c = c0.getApplicationContext();
        if (on(c)) { last = "on"; return null; }
        try {
            Object tm = c.getSystemService("tethering");
            Class<?> req = Class.forName("android.net.TetheringManager$TetheringRequest$Builder");
            Object b = req.getConstructor(int.class).newInstance(0);   // TETHERING_WIFI
            Object r = req.getMethod("build").invoke(b);
            Class<?> cb = Class.forName("android.net.TetheringManager$StartTetheringCallback");
            Object callback = Proxy.newProxyInstance(cb.getClassLoader(), new Class<?>[]{cb}, (p, m, a) -> {
                if ("onTetheringStarted".equals(m.getName())) last = "on";
                else if ("onTetheringFailed".equals(m.getName())) last = "refused " + (a != null && a.length > 0 ? a[0] : "");
                return null;
            });
            Executor main = c.getMainExecutor();
            tm.getClass().getMethod("startTethering", Class.forName("android.net.TetheringManager$TetheringRequest"), Executor.class, cb).invoke(tm, r, main, callback);
            last = "asked"; return null;
        } catch (java.lang.reflect.InvocationTargetException e) {
            last = "not allowed"; return "the box doesn't allow it (" + e.getCause().getClass().getSimpleName() + ")";
        } catch (Throwable t) { last = "not available"; return "not available on this box"; }
    }
}
