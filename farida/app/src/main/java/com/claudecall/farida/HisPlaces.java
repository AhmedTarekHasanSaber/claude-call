package com.claudecall.farida;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.admin.DevicePolicyManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;

/**
 * He reaches one of his places, or leaves it: the house says so on the TV and on her tablet (he said Dec 28 about the tablet he carries: «لما اكون بره ويديتكت اللوكيشنز من اللوكيشن
 * المعروفة بتاعته، يعمل نفس التصرف … بابا في الشغل»، «لما امشي من الشغل يقول لهم بابا مشي من الشغل»). The same on his tablet and in his car (build 147). Only HIS places (the house's one list,
 * CarPlace.his): the word sent is the place's id, never where he is; anywhere else nothing is sent and nothing is kept but «out». At home on the house's Wi-Fi no satellite is asked.
 * On his way in (build 151; Dec 28 «قبل ما اوصل للمكان بمثلا 5 كيلو يأناونس إن أنا مثلا داخل على المكان»): about 5 km before it, once («near»), when what he drives brings him straight nearer to it.
 * Two minutes standing inside = there; a minute outside (150 m past its edge) = left. What was so before she knew is not news.
 */
final class HisPlaces {
    private HisPlaces() { }
    private static final Handler H = new Handler(Looper.getMainLooper());
    private static boolean on; private static long lookAt, fixAsked, candAt, insideAt; private static String cand = ""; private static Location last;
    private static volatile String wait = ""; private static volatile long waitAt; private static volatile boolean busy;

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("farida_car", Context.MODE_PRIVATE); }

    static void start(Context c0) {
        final Context c = c0.getApplicationContext();
        if (on) return; on = true;
        H.postDelayed(new Runnable() { @Override public void run() { long next = 60_000; try { next = look(c); } catch (Throwable ignored) { } H.postDelayed(this, next); } }, 40_000);
        try {   // the tablet in his bag, its screen off: Android lets her look every few minutes
            BroadcastReceiver r = new BroadcastReceiver() { @Override public void onReceive(Context x, Intent i) {
                try {
                    final PowerManager.WakeLock w = ((PowerManager) c.getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "farida:places");
                    w.acquire(50_000); look(c); H.postDelayed(() -> { try { look(c); } catch (Throwable ignored) { } }, 35_000);
                } catch (Throwable ignored) { }
                alarm(c);
            } };
            if (Build.VERSION.SDK_INT >= 33) c.registerReceiver(r, new IntentFilter(ACT), Context.RECEIVER_NOT_EXPORTED); else c.registerReceiver(r, new IntentFilter(ACT));   // (target 34+: without the word Android throws)
            alarm(c);
        } catch (Throwable t) { Diag.add("places: alarm: " + t.getClass().getSimpleName()); }
    }
    private static final String ACT = "com.claudecall.farida.PLACES";
    private static void alarm(Context c) {
        if (Build.VERSION.SDK_INT < 23) return;
        PendingIntent p = PendingIntent.getBroadcast(c, 147, new Intent(ACT).setPackage(c.getPackageName()), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + 4 * 60_000, p);
    }

    private static boolean may(Context c) { return Build.VERSION.SDK_INT < 23 || c.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED; }

    private static final String BACK = "android.permission.ACCESS_BACKGROUND_LOCATION";
    /** how old a fix is, by the clock nobody can set */
    private static long age(Location l) { return l == null ? Long.MAX_VALUE : (SystemClock.elapsedRealtimeNanos() - l.getElapsedRealtimeNanos()) / 1_000_000; }

    /** the tablet is hers (device owner): she gives herself the leave and turns the place service on, once there is a place to look for */
    private static void leave(Context c) {
        if (!Car.tablet(c) || !Owner.is(c)) return;
        try {
            DevicePolicyManager d = (DevicePolicyManager) c.getSystemService(Context.DEVICE_POLICY_SERVICE); ComponentName me = new ComponentName(c, Admin.class); int ok = DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED;
            if (!may(c)) {
                d.setPermissionGrantState(me, c.getPackageName(), Manifest.permission.ACCESS_COARSE_LOCATION, ok);
                boolean y = d.setPermissionGrantState(me, c.getPackageName(), Manifest.permission.ACCESS_FINE_LOCATION, ok);
                Diag.add("places: the leave " + (y ? "given" : "refused"));
            }
            if (Build.VERSION.SDK_INT >= 29 && c.checkSelfPermission(BACK) != PackageManager.PERMISSION_GRANTED) d.setPermissionGrantState(me, c.getPackageName(), BACK, ok);
            LocationManager lm = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
            if (Build.VERSION.SDK_INT >= 28 && Build.VERSION.SDK_INT < 30 && !lm.isLocationEnabled()) { d.setSecureSetting(me, Settings.Secure.LOCATION_MODE, "3"); Diag.add("places: the place service " + (lm.isLocationEnabled() ? "on" : "stays off")); }
        } catch (Throwable t) { Diag.add("places: leave: " + t.getClass().getSimpleName()); }
    }

    /** one look; → ms to the next */
    private static long look(Context c) {
        long now = System.currentTimeMillis();
        if (now - lookAt < 15_000) return 30_000; lookAt = now;
        if (!(Car.tablet(c) || Car.on(c)) || Quit.closed(c) || CarPlace.ids(c).isEmpty()) return 60_000;
        send(c);
        boolean lan = "lan".equals(Nas.via) && now - Nas.viaAt < 120_000;
        String at = prefs(c).getString("hisAt", ""); double[] home = CarPlace.at(c, "home");
        boolean ts = "ts".equals(Nas.via) && now - Nas.viaAt < 10 * 60_000;
        if (home != null && "home".equals(at) && (lan || !ts && Nas.onNetOf(c, Nas.prefs(c).getString("nas", "")))) { cand = ""; return 60_000; }   // still on the house's Wi-Fi (asleep at night too): no satellite
        leaveOn(c);
        if (!may(c)) { if (lan && home != null) see(c, "home", now, 20_000); return lan ? 60_000 : 5 * 60_000; }
        Location l = CarPlace.now(c); if (age(last) < age(l)) l = last;
        long asked = Car.tablet(c) ? now - fixAsked : 60_000;   // (the car's map keeps the satellites on)
        boolean quiet = !at.isEmpty() && !"out".equals(at) && cand.isEmpty() && asked < 110_000;   // where he is already: the satellites once in two minutes, and their answer read half a minute later
        if (Car.tablet(c) && !quiet) ask(c, now);
        boolean fresh = age(l) < 100_000 && l.getAccuracy() <= 150;
        if (lan && home != null) {   // the house's Wi-Fi: home, unless the satellites say another part of the town (his work's Wi-Fi has the house's numbers)
            float[] d = new float[1]; if (fresh) Location.distanceBetween(l.getLatitude(), l.getLongitude(), home[0], home[1], d);
            if (d[0] < 1000) { see(c, "home", now, 20_000); return 30_000; }
        }
        if (fresh) {
            String k = in(c, l, at);
            String n = near(c, l, now, "out".equals(at) && "out".equals(k) && wait.isEmpty()); if (!n.isEmpty()) { wait = "near " + n; waitAt = now; send(c); }
            if (!"out".equals(k)) insideAt = now;
            if (!"out".equals(k) && !k.equals(at) && l.hasSpeed() && l.getSpeed() > 4) { cand = ""; return 30_000; }   // passing by
            see(c, k, now, "out".equals(k) ? 60_000 : 120_000);
        } else if (!cand.isEmpty() && !"out".equals(cand) && now - insideAt < 20 * 60_000 && asked >= 25_000 && asked < 90_000) see(c, cand, now, 120_000);   // the last sight was at its door, and the satellites asked just now didn't answer: he is indoors
        return quiet && cand.isEmpty() ? 90_000 : 30_000;
    }
    private static long onAt;
    private static void leaveOn(Context c) { if (System.currentTimeMillis() - onAt > 30 * 60_000) { onAt = System.currentTimeMillis(); leave(c); } }

    /** one of his places, or "out". Where he already is ends 150 m past its edge (a fix wanders) */
    static String in(Context c, Location l, String at) {
        String best = "out"; float bd = Float.MAX_VALUE; float[] d = new float[1];
        for (String k : CarPlace.ids(c)) {
            double[] p = CarPlace.at(c, k); if (p == null) continue;
            Location.distanceBetween(l.getLatitude(), l.getLongitude(), p[0], p[1], d);
            float r = ("home".equals(k) ? 200 : 250) + (k.equals(at) ? 150 + l.getAccuracy() : 0);
            if (d[0] < r && (d[0] < bd || k.equals(at))) { best = k; bd = k.equals(at) ? 0 : d[0]; }
        }
        return best;
    }

    /** each place: the farthest he was since he was there, where he was when she said he comes (0 = not said), when; the way he drove lately: {metres, then how far each place was} (in memory only) */
    private static final java.util.Map<String, double[]> WAY = new java.util.HashMap<>(); private static final java.util.ArrayList<java.util.Map<String, Float>> TRAIL = new java.util.ArrayList<>(); private static Location prev; private static long prevAt; private static float path;
    /** the place he is on his way into, once, about 5 km before it (nearer when he comes from near), or "". The house's farida_places.coming is the same */
    static String near(Context c, Location l, long now, boolean may) {
        float[] d = new float[1]; float step = 0; java.util.List<String> ids = CarPlace.ids(c);
        if (prev != null) {
            Location.distanceBetween(prev.getLatitude(), prev.getLongitude(), l.getLatitude(), l.getLongitude(), d); step = d[0];
            if (step > 60f * Math.max(1000, now - prevAt) / 1000f + 300 || now - prevAt > 25 * 60_000) TRAIL.clear();   // (a wild fix, or a long silence: the way begins again)
        }
        java.util.Map<String, Float> x = new java.util.HashMap<>();
        for (String k : ids) { double[] p = CarPlace.at(c, k); if (p == null) continue; Location.distanceBetween(l.getLatitude(), l.getLongitude(), p[0], p[1], d); x.put(k, d[0]); }
        if (prev == null || step >= 50 || TRAIL.isEmpty()) { prev = l; prevAt = now; path += step; java.util.Map<String, Float> t = new java.util.HashMap<>(x); t.put("", path); TRAIL.add(t); }
        while (TRAIL.size() > 2 && path - TRAIL.get(1).get("") >= 1000) TRAIL.remove(0);
        WAY.keySet().retainAll(x.keySet());
        for (String k : x.keySet()) {
            double[] w = WAY.get(k); float v = x.get(k); if (w == null) WAY.put(k, w = new double[]{v, 0, 0});
            if (v < 400) w[0] = w[1] = 0; else w[0] = Math.max(w[0], v);
            if (w[1] > 0 && (now - w[2] > 90 * 60_000 || v > w[1] + 2500)) { w[1] = 0; w[0] = v; }   // (he went elsewhere)
        }
        java.util.Map<String, Float> old = TRAIL.get(0); float way = path - old.get(""); if (way < 700 || !may) return ""; for (float v : x.values()) if (v < 400) return "";   // (he is said to have left first)
        boolean big = false; for (String k : new String[]{"home", "work"}) if (x.containsKey(k) && x.get(k) > 400 && old.containsKey(k) && old.get(k) - x.get(k) >= .6f * way) big = true;
        String best = ""; float bs = 0;
        for (String k : x.keySet()) {
            double[] w = WAY.get(k); float v = x.get(k); boolean main = "home".equals(k) || "work".equals(k);
            if (w[1] > 0) { if (now - w[2] < 20 * 60_000 && v <= w[1]) return ""; continue; }   // (one at a time)
            float s = old.containsKey(k) ? (old.get(k) - v) / way : 0; double ring = w[0] < 1500 || big && !main ? 0 : Math.min(5000, .6 * w[0]);   // (the shop on the road home: nobody can tell he will stop there; it is said when he does)
            boolean behind = false; for (String j : x.keySet()) if (!j.equals(k) && (!main || "home".equals(j) || "work".equals(j)) && old.containsKey(j) && (old.get(j) - x.get(j)) / way >= .6f && Math.abs(x.get(j) - v) <= 5000) behind = true;   // (another place of his on the same road: which one, nobody knows yet)
            if (!behind && s >= .6f && v > 400 && v <= ring && s + (main ? 10 : 0) > bs) { best = k; bs = s + (main ? 10 : 0); }
        }
        if (!best.isEmpty()) { double[] w = WAY.get(best); w[1] = x.get(best); w[2] = now; }
        return best;
    }

    private static void see(Context c, String k, long now, long need) {
        String at = prefs(c).getString("hisAt", "");
        if (k.equals(at)) { cand = ""; return; }
        if (!k.equals(cand)) { cand = k; candAt = now; return; }
        if (now - candAt < need) return;
        cand = ""; prefs(c).edit().putString("hisAt", k).apply();
        if (at.isEmpty()) return;   // the first time she knows: no news
        wait = "out".equals(k) ? "leave " + at : "arrive " + k; waitAt = now; send(c);   // (from one place straight into another: only where he is now)
    }

    /** the news to the house; the line may be down as he comes in: again for 15 minutes, then it is old */
    private static void send(final Context c) {
        final String w = wait; if (w.isEmpty() || busy) return;
        if (System.currentTimeMillis() - waitAt > 15 * 60_000) { wait = ""; Diag.add("places: not told, the house was out of reach"); return; }
        busy = true;
        new Thread(() -> {
            try {
                String[] p = w.split(" ");
                Nas.Res r = Nas.post(c, "farida/carmsg", new org.json.JSONObject().put("kind", p[0]).put("place", p[1]).toString(), 15_000);
                if ((r.code == 200 && new String(r.body, "utf-8").contains("\"ok\"")) || r.code == 400 || r.code == 403) { if (w.equals(wait)) wait = ""; Diag.add("places: " + p[0] + (r.code == 200 ? " told" : " refused " + r.code)); }   // (never which, never where)
            } catch (Throwable t) { Diag.add("places: " + t.getClass().getSimpleName()); }
            finally { busy = false; }
        }, "farida-places").start();
    }

    private static final LocationListener EAR = new LocationListener() {
        @Override public void onLocationChanged(Location x) { if (x != null && (last == null || x.getAccuracy() <= 60 || age(last) - age(x) > 20_000)) last = x; }
        @Override public void onStatusChanged(String s, int i, Bundle b) { }
        @Override public void onProviderEnabled(String s) { }
        @Override public void onProviderDisabled(String s) { }
    };
    /** the tablet has no map running that keeps the satellites on: she asks, 25 s at a time */
    @SuppressLint("MissingPermission")
    private static void ask(Context c, long now) {
        if (now - fixAsked < 25_000) return; fixAsked = now;
        final LocationManager lm = (LocationManager) c.getSystemService(Context.LOCATION_SERVICE);
        for (String p : new String[]{LocationManager.GPS_PROVIDER, LocationManager.NETWORK_PROVIDER})
            try { if (lm.isProviderEnabled(p)) lm.requestLocationUpdates(p, 0, 0, EAR, Looper.getMainLooper()); } catch (Throwable ignored) { }
        H.postDelayed(() -> { try { lm.removeUpdates(EAR); } catch (Throwable ignored) { } }, 25_000);
    }

    /** for her report, a word only: does she look, may she, is there a fix, how many places */
    static String state(Context c) {
        if (CarPlace.ids(c).isEmpty()) return "none";
        String at = prefs(c).getString("hisAt", "");
        return CarPlace.ids(c).size() + "." + (may(c) ? "ok" : "noleave") + "." + (age(last) < 300_000 ? "fix" : "nofix") + "." + (at.isEmpty() ? "new" : "out".equals(at) ? "out" : "in");
    }
}
