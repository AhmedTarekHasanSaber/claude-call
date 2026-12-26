package com.claudecall.farida;

import android.content.Context;
import android.content.SharedPreferences;
import android.database.ContentObserver;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;

/**
 * One app in his car (he said Dec 26: «application واحد اسمه فريدة كار … في الsetting بتاعة فريدة كار … startup الUSB debugging والwireless
 * والّا لأ، أختارهم»): the box's firmware turns USB and wireless debugging OFF at every start; as he chose in her settings (CarSettings, both
 * on unless he turns one off) she turns them on again at once and whenever anything turns them off, so the house can always reach the box
 * without him going down to the car. WRITE_SECURE_SETTINGS is granted once over adb (install.ps1). Nothing here runs out of the car.
 */
final class CarDebug {
    private CarDebug() { }
    private static final Handler H = new Handler(Looper.getMainLooper());
    private static volatile boolean watching;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("farida_car", Context.MODE_PRIVATE); }
    static boolean usb(Context c) { return prefs(c).getBoolean("dbgUsb", true); }
    static boolean wifi(Context c) { return prefs(c).getBoolean("dbgWifi", true); }
    static void choose(Context c, boolean usb, boolean wifi) { prefs(c).edit().putBoolean("dbgUsb", usb).putBoolean("dbgWifi", wifi).apply(); ensure(c); }

    static boolean isOn(Context c, String key) {
        try { return Settings.Global.getInt(c.getContentResolver(), key, 0) == 1; } catch (Throwable t) { return false; }
    }

    /** → null, or why not */
    static String ensure(Context c) {
        if (!Car.on(c)) return "not in the car";
        try {
            android.content.ContentResolver r = c.getContentResolver();
            if (usb(c) && !isOn(c, Settings.Global.ADB_ENABLED)) Settings.Global.putInt(r, Settings.Global.ADB_ENABLED, 1);
            if (wifi(c) && !isOn(c, "adb_wifi_enabled")) Settings.Global.putInt(r, "adb_wifi_enabled", 1);
            return null;
        } catch (SecurityException e) { return "no permission"; }
        catch (Throwable t) { return "error"; }
    }

    /** in the car: now, a few times after a start (the firmware turns them off a while after it), and whenever anything turns them off */
    static void start(Context c0) {
        final Context c = c0.getApplicationContext();
        if (!Car.on(c)) return;
        String why = ensure(c);
        if (why != null) Diag.add("car debug: " + why);
        if (watching) return;
        watching = true;
        ContentObserver o = new ContentObserver(H) { @Override public void onChange(boolean self) { ensure(c); } };
        try {
            c.getContentResolver().registerContentObserver(Settings.Global.getUriFor(Settings.Global.ADB_ENABLED), false, o);
            c.getContentResolver().registerContentObserver(Settings.Global.getUriFor("adb_wifi_enabled"), false, o);
        } catch (Throwable ignored) { }
        for (long s : new long[]{10, 30, 60, 120, 300}) H.postDelayed(() -> ensure(c), s * 1000);
    }
}
