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
        if (l == null || l.getAccuracy() > 150 || !atHome() || prefs(c).getLong("his_home", 0) > 0) return;   // (a place he gave himself is never moved by a guess)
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
    static String here(Context c, String place) {
        String k = "work".equals(place) || "shop".equals(place) ? place : "home";
        Location l = now(c);
        if (l == null || System.currentTimeMillis() - l.getTime() > 5 * 60_000) return "no fresh place yet";
        if (l.getAccuracy() > 200) return "the place isn't sure enough yet";
        prefs(c).edit().putString(k, l.getLatitude() + "," + l.getLongitude()).putLong("his_" + k, System.currentTimeMillis()).apply();
        return null;
    }

    /** build 136: his home, his work and his shop as he sent them himself, from the house's settings (kept on the NAS and here only). The newest word wins: a link he sent, or «هنا البيت» said later in the car */
    static boolean his(Context c, org.json.JSONObject o) {
        if (o == null) return false;
        SharedPreferences.Editor e = prefs(c).edit(); java.util.TreeSet<String> own = new java.util.TreeSet<>();
        for (java.util.Iterator<String> it = o.keys(); it.hasNext(); ) {
            String k = it.next(); org.json.JSONObject x = o.optJSONObject(k); if (x == null || !k.matches("home|work|shop|p[0-9a-f]{4}")) continue;
            long at = x.optLong("at"); String p = x.optString("p"); boolean three = !k.startsWith("p");
            if (at > prefs(c).getLong("his_" + k, 0)) {
                if (p.isEmpty()) e.remove(k).putLong("his_" + k, at);   // build 147: he took it away on his phone
                else if (p.matches("-?\\d{1,2}\\.\\d{3,8},-?\\d{1,3}\\.\\d{3,8}")) e.putString(k, p).putLong("his_" + k, at);
            }
            if (!three && !p.isEmpty()) own.add(k);
        }
        e.putString("own", android.text.TextUtils.join(",", own)).apply();
        return true;
    }

    /** the places she knows (build 147: the ones he adds by name on his phone, too) */
    static java.util.List<String> ids(Context c) {
        java.util.List<String> a = new java.util.ArrayList<>();
        for (String k : ("home,work,shop," + prefs(c).getString("own", "")).split(",")) if (!k.isEmpty() && at(c, k) != null) a.add(k);
        return a;
    }

    /** {lat, lon} of home, or null before the box has been home with a fix */
    static double[] home(Context c) { return at(c, "home"); }
    static double[] at(Context c, String k) {
        String s = prefs(c).getString(k, "");
        try { String[] p = s.split(","); return new double[]{Double.parseDouble(p[0]), Double.parseDouble(p[1])}; }
        catch (Exception e) { return null; }
    }
}
