package com.claudecall.farida;

import android.annotation.SuppressLint;
import android.content.Context;
import android.location.Location;
import android.location.LocationManager;

/**
 * Where the car is, for her own use on the box: «أنا مروّح» needs home. HOME IS LEARNED, never typed or kept in git: the place where the
 * box last reached the NAS on the house's Wi-Fi (Nas.via "lan"), kept in her prefs on the box only. Nothing here is logged.
 */
final class CarPlace {
    private CarPlace() { }

    @SuppressLint("MissingPermission")
    static Location now(Context c) {
        try {
            LocationManager lm = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
            Location best = null;
            for (String p : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER, LocationManager.PASSIVE_PROVIDER}) {
                Location l = lm.getLastKnownLocation(p);
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
            }
            return best;
        } catch (Exception e) { return null; }
    }

    /** on the house's Wi-Fi now: this is home (fresh fixes only) */
    static void learnHome(Context c) {
        if (!Car.on(c) || !"lan".equals(Nas.via) || System.currentTimeMillis() - Nas.viaAt > 120_000) return;
        Location l = now(c);
        if (l == null || System.currentTimeMillis() - l.getTime() > 10 * 60_000 || l.getAccuracy() > 150) return;
        Nas.prefs(c).edit().putString("carHome", l.getLatitude() + "," + l.getLongitude()).apply();
    }

    /** {lat, lon} of home, or null before the box has been home with a fix */
    static double[] home(Context c) {
        String s = Nas.prefs(c).getString("carHome", "");
        try { String[] p = s.split(","); return new double[]{Double.parseDouble(p[0]), Double.parseDouble(p[1])}; }
        catch (Exception e) { return null; }
    }
}
