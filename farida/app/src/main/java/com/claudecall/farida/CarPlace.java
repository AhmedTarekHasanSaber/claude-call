package com.claudecall.farida;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.SharedPreferences;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Looper;

/**
 * Where the car is, for her own use on the box: «أنا مروّح» needs home. HOME IS LEARNED, never typed or kept in git: while the box
 * reaches the NAS on the house's Wi-Fi (Nas.via "lan"), she asks Android for one fresh fix and keeps it as home, in prefs of its own
 * on the box only (not backed up: see the manifest's backup rules). Nothing here is logged or sent anywhere.
 */
final class CarPlace {
    private CarPlace() { }
    private static volatile long askedAt;

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("farida_car", Context.MODE_PRIVATE); }

    @SuppressLint("MissingPermission")
    static Location now(Context c) {
        try {
            LocationManager lm = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
            Location best = null;
            for (String p : lm.getProviders(true)) {
                Location l = lm.getLastKnownLocation(p);
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
            }
            return best;
        } catch (Exception e) { return null; }
    }

    private static boolean atHome() { return "lan".equals(Nas.via) && System.currentTimeMillis() - Nas.viaAt < 120_000; }

    private static void keep(Context c, Location l) {
        if (l == null || l.getAccuracy() > 150 || !atHome()) return;
        prefs(c).edit().putString("home", l.getLatitude() + "," + l.getLongitude()).putLong("at", System.currentTimeMillis()).apply();
    }

    /** called often (CarHands' events, her tools): at most once in 15 min, and only on the house's Wi-Fi, one fresh fix becomes home */
    @SuppressLint("MissingPermission")
    static void tick(Context c0) {
        final Context c = c0.getApplicationContext();
        if (!Car.on(c) || !atHome() || System.currentTimeMillis() - askedAt < 15 * 60_000) return;
        askedAt = System.currentTimeMillis();
        try {
            Location l = now(c);
            if (l != null && System.currentTimeMillis() - l.getTime() < 5 * 60_000) { keep(c, l); return; }
            LocationManager lm = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
            String p = lm.isProviderEnabled(LocationManager.GPS_PROVIDER) ? LocationManager.GPS_PROVIDER
                    : lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER) ? LocationManager.NETWORK_PROVIDER : null;
            if (p == null) return;
            lm.requestSingleUpdate(p, new LocationListener() {
                @Override public void onLocationChanged(Location x) { keep(c, x); }
                @Override public void onStatusChanged(String s, int i, Bundle b) { }
                @Override public void onProviderEnabled(String s) { }
                @Override public void onProviderDisabled(String s) { }
            }, Looper.getMainLooper());
        } catch (Exception ignored) { }
    }

    /** «هنا البيت» from him in the car (Dec 26: the box had never been on the house's Wi-Fi, so «أنا مروّح» didn't know home): the fix now becomes home */
    static String here(Context c) {
        Location l = now(c);
        if (l == null || System.currentTimeMillis() - l.getTime() > 5 * 60_000) return "no fresh place yet";
        if (l.getAccuracy() > 200) return "the place isn't sure enough yet";
        prefs(c).edit().putString("home", l.getLatitude() + "," + l.getLongitude()).putLong("at", System.currentTimeMillis()).apply();
        return null;
    }

    /** «هنا الشغل»: the fix now becomes work */
    static String workHere(Context c) {
        Location l = now(c);
        if (l == null || System.currentTimeMillis() - l.getTime() > 5 * 60_000) return "no fresh place yet";
        if (l.getAccuracy() > 200) return "the place isn't sure enough yet";
        prefs(c).edit().putString("work", l.getLatitude() + "," + l.getLongitude()).apply();
        return null;
    }
    static double[] work(Context c) {
        try { String[] p = prefs(c).getString("work", "").split(","); return new double[]{Double.parseDouble(p[0]), Double.parseDouble(p[1])}; }
        catch (Exception e) { return null; }
    }

    /** {lat, lon} of home, or null before the box has been home with a fix */
    static double[] home(Context c) {
        String s = prefs(c).getString("home", "");
        try { String[] p = s.split(","); return new double[]{Double.parseDouble(p[0]), Double.parseDouble(p[1])}; }
        catch (Exception e) { return null; }
    }
}
