package com.claudecall.farida;

import android.content.Context;
import android.location.Location;
import android.os.Handler;
import android.os.Looper;

/**
 * He arrives somewhere: the house shows it (he said Dec 26: «لما اوصل لاي مكان يتفتح خريطه علي ال TV و ال Tablet فيها Pin بصورتي و فريده
 * تتكلم تقولهم مثلا بابا فالبيت او بابا فالشغل او بابا بيشتري الطلبات»). Every 30 s she looks at the box's place: after a drive of 1 km or
 * more, standing within 80 m for 2 minutes is an arrival, sent once: home / work (kept on the box by «هنا البيت» / «هنا الشغل») or the
 * place's own name from Android's Geocoder. The house keeps it in RAM only (farida_car.msg_in, kind "arrive"); never logged here.
 */
final class CarArrive {
    private CarArrive() { }
    private static final Handler H = new Handler(Looper.getMainLooper());
    private static boolean on;
    private static Location anchor, stop; private static double drove; private static long stopAt; private static boolean sent = true;

    static void start(Context c0) {
        final Context c = c0.getApplicationContext();
        if (on || !Car.on(c)) return; on = true;
        H.postDelayed(new Runnable() { @Override public void run() { try { look(c); } catch (Throwable ignored) { } H.postDelayed(this, 30_000); } }, 30_000);
    }

    private static void look(Context c) {
        Location l = CarPlace.now(c); long now = System.currentTimeMillis();
        if (l == null || now - l.getTime() > 90_000 || l.getAccuracy() > 120) return;
        if (anchor == null) { anchor = l; return; }
        float d = anchor.distanceTo(l);
        if (d > 80) { drove += d; anchor = l; stop = null; if (drove > 1000) sent = false; return; }   // still moving
        if (stop == null) { stop = l; stopAt = now; return; }
        if (!sent && now - stopAt >= 120_000) { sent = true; drove = 0; send(c, stop); }
    }

    static String kindOf(Context c, Location l) {
        double[] h = CarPlace.home(c), w = CarPlace.work(c); float[] d = new float[1];
        if (h != null) { Location.distanceBetween(l.getLatitude(), l.getLongitude(), h[0], h[1], d); if (d[0] < 200) return "home"; }
        if (w != null) { Location.distanceBetween(l.getLatitude(), l.getLongitude(), w[0], w[1], d); if (d[0] < 250) return "work"; }
        return "other";
    }

    private static void send(final Context c, final Location l) {
        new Thread(() -> {
            try {
                String kind = kindOf(c, l), name = "";
                if ("other".equals(kind)) name = nameOf(c, l);
                org.json.JSONObject o = new org.json.JSONObject().put("kind", "arrive").put("place", kind).put("name", name)
                        .put("lat", Math.round(l.getLatitude() * 1e5) / 1e5).put("lon", Math.round(l.getLongitude() * 1e5) / 1e5);
                Nas.Res r = Nas.post(c, "farida/carmsg", o.toString(), 15_000);
                Diag.add("car arrive " + kind + (r.code == 200 ? " sent" : " not sent (" + r.code + ")"));   // (never where)
            } catch (Throwable t) { Diag.add("car arrive: " + t.getClass().getSimpleName()); }
        }, "farida-arrive").start();
    }

    /** the place's own name (a shop, a mall, a street) in Arabic first */
    private static String nameOf(Context c, Location l) {
        try {
            android.location.Geocoder g = new android.location.Geocoder(c, new java.util.Locale("ar", "EG"));
            java.util.List<android.location.Address> a = g.getFromLocation(l.getLatitude(), l.getLongitude(), 1);
            if (a == null || a.isEmpty()) return "";
            android.location.Address x = a.get(0);
            String f = x.getFeatureName(), t = x.getThoroughfare(), s = x.getSubLocality(), n = f != null && !f.matches("[0-9\\s-]+") ? f : t != null ? t : s;
            return n == null ? "" : n.trim();
        } catch (Throwable t) { return ""; }
    }
}
