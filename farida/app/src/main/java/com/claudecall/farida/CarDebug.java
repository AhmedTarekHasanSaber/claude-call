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
    /** the box's hotspot at every start: OFF unless he turns it on in her settings */
    static boolean hotspot(Context c) { return prefs(c).getBoolean("hotspot", Kid.every(c)); }   // (in the one Farida it opens by itself: he said Jan 1, 2027 «أول ما التطبيق يشتغل يفتح الهوت سبوت»)
    /** how the box stands now, for the switches on his phone: USB, wireless, hotspot, and the last word of his phone it took */
    static String word(Context c) { return !Kid.every(c) || !Car.on(c) ? "" : "&cs=" + (usb(c) ? 1 : 0) + (wifi(c) ? 1 : 0) + (hotspot(c) ? 1 : 0) + "." + prefs(c).getLong("houseAt", 0); }
    static String chooseHotspot(Context c, boolean on) { prefs(c).edit().putBoolean("hotspot", on).apply(); return on ? CarHotspot.start(c) : null; }

    /** his choices for the box's start, from his phone (the house's home.json «cs»): only a word newer than the last one of his phone's, so what he chooses on the box itself stays till he moves it there again */
    static void fromHouse(Context c0, String j) {
        final Context c = c0.getApplicationContext(); if (!Car.on(c)) return;
        try {
            org.json.JSONObject o = new org.json.JSONObject(j); long at = o.optLong("at", 0); if (at <= prefs(c).getLong("houseAt", 0)) return;
            boolean was = hotspot(c), hot = o.has("hot") ? o.optInt("hot") == 1 : was;   // (only what he moved there)
            prefs(c).edit().putLong("houseAt", at).putBoolean("dbgUsb", o.has("usb") ? o.optInt("usb") == 1 : usb(c)).putBoolean("dbgWifi", o.has("adbw") ? o.optInt("adbw") == 1 : wifi(c)).putBoolean("hotspot", hot).commit();
            ensure(c); if (hot && !was) { String w = CarHotspot.start(c); if (w != null) Diag.add("car hotspot: " + w); }
            Diag.add("car settings: from his phone");
        } catch (Exception e) { Diag.add("car settings: " + e.getClass().getSimpleName()); }
    }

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

    /** her hands (CarHands) and her install tap (AutoTap), on or off in Android's list. 182 («بمجرد ما مسحتها الجهاز فاق»): a screen service makes every
     *  app on the box describe its screen for it, all the time, so in the car they rest: CarHands.wake turns her hands on for what he asked and a minute
     *  after, the updater turns her tap on for an install. WRITE_SECURE_SETTINGS lets her (given once over a cable); without it they stay as he left them. */
    static boolean hands(Context c, boolean car, boolean tap) {
        try {
            android.content.ContentResolver r = c.getContentResolver(); String p = c.getPackageName() + "/com.claudecall.farida.";
            String cur = Settings.Secure.getString(r, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES); cur = cur == null || "null".equals(cur) ? "" : cur;
            if (!AutoTap.there(c)) car = tap = false;   // (the one Farida has neither: only the hands of the app of before are put to rest)
            StringBuilder b = new StringBuilder();
            for (String x : cur.split(":")) if (!x.isEmpty() && !x.equals(p + "CarHands") && !x.equals(p + "AutoTap") && !x.startsWith(Kind.CAR + "/")) b.append(b.length() > 0 ? ":" : "").append(x);   // (and the hands of the app of before, which stands still)
            if (car) b.append(b.length() > 0 ? ":" : "").append(p).append("CarHands");
            if (tap) b.append(b.length() > 0 ? ":" : "").append(p).append("AutoTap");
            if (!b.toString().equals(cur)) Settings.Secure.putString(r, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES, b.toString());
            int on = b.length() > 0 ? 1 : 0;
            if (Settings.Secure.getInt(r, Settings.Secure.ACCESSIBILITY_ENABLED, 0) != on) Settings.Secure.putInt(r, Settings.Secure.ACCESSIBILITY_ENABLED, on);
            return true;
        } catch (Throwable t) { return false; }
    }
    /** her tap for one install; the new build's start (or ten minutes) puts it to rest */
    static void tapFor(Context c0) { final Context c = c0.getApplicationContext(); hands(c, CarHands.bound, true); H.postDelayed(() -> hands(c, CarHands.bound, false), 10 * 60_000L); }

    /** a long press on her icon on the box → «الإعدادات» (her settings, also by «افتحي إعداداتك») */
    static void shortcut(Context c) {
        try {
            android.content.pm.ShortcutManager sm = c.getSystemService(android.content.pm.ShortcutManager.class);
            android.content.Intent i = new android.content.Intent(c, CarSettings.class).setAction(android.content.Intent.ACTION_VIEW);
            sm.setDynamicShortcuts(java.util.Collections.singletonList(new android.content.pm.ShortcutInfo.Builder(c, "car_settings")
                    .setShortLabel("الإعدادات").setIcon(android.graphics.drawable.Icon.createWithResource(c, R.drawable.ic_farida)).setIntent(i).build()));
        } catch (Throwable ignored) { }
    }

    /** in the car: now, a few times after a start (the firmware turns them off a while after it), and whenever anything turns them off */
    static void start(Context c0) {
        final Context c = c0.getApplicationContext();
        if (!Car.on(c)) return;
        String why = ensure(c);
        if (why != null) Diag.add("car debug: " + why);
        if (watching) return;
        Diag.add("car hands: " + (hands(c, false, false) ? "resting" : "as he left them"));
        shortcut(c);
        CarArrive.start(c);
        Front.start(c);
        if (hotspot(c)) { H.postDelayed(() -> { String w = CarHotspot.start(c); if (w != null) Diag.add("car hotspot: " + w); }, 15_000); }   // after the box's radio is up
        watching = true;
        ContentObserver o = new ContentObserver(H) { @Override public void onChange(boolean self) { ensure(c); } };
        try {
            c.getContentResolver().registerContentObserver(Settings.Global.getUriFor(Settings.Global.ADB_ENABLED), false, o);
            c.getContentResolver().registerContentObserver(Settings.Global.getUriFor("adb_wifi_enabled"), false, o);
        } catch (Throwable ignored) { }
        for (long s : new long[]{10, 30, 60, 120, 300}) H.postDelayed(() -> ensure(c), s * 1000);
    }
}
