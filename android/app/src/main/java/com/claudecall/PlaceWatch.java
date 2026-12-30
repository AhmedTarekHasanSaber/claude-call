package com.claudecall;

import android.content.Context;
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
import org.json.JSONObject;

/** Dec 28 (he said «اكتر حاجة صادقة في المكان هو الموبايل بتاعي»): the phone tells the house where he is, by itself, in the
 *  background: a fix when he has moved ~100 m (at most one every 55 s), and the same place again every 15 minutes, signed,
 *  to the NAS on the home Wi-Fi (only while the house answers there) or over Tailscale (never ntfy, never the outside door, never
 *  a private address on someone else's Wi-Fi). The NAS turns it into arrive / leave; the phone keeps nothing but the last fix
 *  in memory. Off when he turns it off («الموبايل يقول للبيت إنت فين»), the app is off, or there is no «Allow all the time». */
public class PlaceWatch {
    private static LocationListener lis;
    private static volatile long lastSent = 0;
    private static volatile Location lastFix, pending;
    private static final Handler H = new Handler(Looper.getMainLooper());
    private static int retry = 0;
    private static Context app;
    // Dec 28 night (he says «Allow all the time» is on but his arrival came from the tablet): what it did, no place in it
    static volatile long gotAt, sentAt, okAt; static volatile int fails; static volatile String lastErr = "";
    static org.json.JSONObject stats() {
        org.json.JSONObject j = new org.json.JSONObject(); long n = System.currentTimeMillis();
        try { j.put("on", lis != null).put("got", gotAt > 0 ? (n - gotAt) / 1000 : -1).put("sent", sentAt > 0 ? (n - sentAt) / 1000 : -1)
                .put("ok", okAt > 0 ? (n - okAt) / 1000 : -1).put("fails", fails).put("err", lastErr); } catch (Exception ignored) { }
        return j;
    }

    static boolean ok(Context c) {
        if (c.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED
            && c.checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) return false;
        return Build.VERSION.SDK_INT < 29 || c.checkSelfPermission(android.Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }
    static boolean on() { return lis != null; }

    static synchronized void start(Context c) {
        try {
            app = c.getApplicationContext();
            stop(app);
            if (!Prefs.enabled(app) || !Prefs.placeShare(app) || !ok(app)) { lastErr = !Prefs.enabled(app) ? "app off" : !Prefs.placeShare(app) ? "his switch off" : "no all-the-time permission"; return; }
            LocationManager lm = app.getSystemService(LocationManager.class);
            if (lm == null) return;
            final LocationListener l = new LocationListener() {
                @Override public void onLocationChanged(Location f) { got(f); }
                @Override public void onStatusChanged(String p, int st, Bundle b) { }
                @Override public void onProviderEnabled(String p) { }
                @Override public void onProviderDisabled(String p) { } };
            lis = l;
            // the fused provider (API 31+) or the network one: cheap on the battery; GPS only through what other apps ask (passive).
            // minDistance 0: standing still still brings fixes, got() decides what goes (the 15-minute «still here» needs them)
            String pr = Build.VERSION.SDK_INT >= 31 && lm.hasProvider("fused") ? "fused" : "network";
            int ok = 0;
            // with the location service (APK 52): an explicit request of a fix a minute, balanced (Wi-Fi / towers, GPS when it is cheap);
            // measured by placeWatch.got before / after (Fable: the throttling may be Doze and the quality, not the service's type)
            if (Build.VERSION.SDK_INT >= 31 && ListenService.placeFg) {
                try { lm.requestLocationUpdates(pr, new android.location.LocationRequest.Builder(30_000L).setQuality(android.location.LocationRequest.QUALITY_BALANCED_POWER_ACCURACY)
                        .setMinUpdateIntervalMillis(20_000L).build(), app.getMainExecutor(), l); ok++; pr = null; } catch (Throwable ignored) { }
            }
            for (String p : new String[] { pr, "passive" }) {
                if (p == null) continue;
                try { lm.requestLocationUpdates(p, "passive".equals(p) ? Prefs.n("place_passive_ms", 30_000L, 10_000L, 600_000L) : ListenService.placeFg ? Prefs.n("place_fg_ms", 60_000L, 15_000L, 900_000L) : Prefs.n("place_bg_ms", 120_000L, 30_000L, 1_800_000L), 0f, l, Looper.getMainLooper()); ok++; } catch (Throwable ignored) { }
            }
            if (ok == 0) { lis = null; return; }
            H.postDelayed(TICK, 900_000L);
        } catch (Throwable e) { stop(c); }
    }

    static synchronized void stop(Context c) {
        H.removeCallbacks(TICK); H.removeCallbacks(RETRY);
        if (lis == null) return;
        try { c.getApplicationContext().getSystemService(LocationManager.class).removeUpdates(lis); } catch (Throwable ignored) { }
        lis = null;
    }

    /** every 15 minutes: the freshest fix the phone has (the house knows he is still there even with no new fix) */
    private static final Runnable TICK = new Runnable() { @Override public void run() {
        if (lis == null || app == null) return;
        try {
            LocationManager lm = app.getSystemService(LocationManager.class); Location best = null;
            for (String p : lm.getProviders(true)) { Location f = lm.getLastKnownLocation(p); if (f != null && (best == null || f.getTime() > best.getTime())) best = f; }
            if (best != null) got(best);
        } catch (Throwable ignored) { }
        H.postDelayed(this, 900_000L);
    } };

    /** a send that didn't reach the house: the same fix again after 30 s, 1, 2, 4 … 8 minutes (an arrival must not be lost) */
    private static final Runnable RETRY = new Runnable() { @Override public void run() {
        Location f = pending; if (f == null || lis == null) return;
        if (fresh(f)) go(f); else pending = null;
    } };

    private static boolean fresh(Location f) {
        return (SystemClock.elapsedRealtimeNanos() - f.getElapsedRealtimeNanos()) / 1_000_000L < 5 * 60_000L;
    }

    private static void got(Location f) {
        if (f != null) gotAt = System.currentTimeMillis();
        if (f == null || f.getAccuracy() > 1000 || !fresh(f)) return;   // (a tower fix is coarse: the NAS judges by acc)
        long now = System.currentTimeMillis();
        Location p = lastFix;
        boolean moved = p == null || p.distanceTo(f) >= 100;
        // Dec 29 (the house says «وصل» after 2 minutes now: a drive past a place must be corrected by the next fix in time): 55 s moving
        if (now - lastSent < (moved ? Prefs.n("place_send_moving_ms", 55_000L, 15_000L, 900_000L) : Prefs.n("place_send_still_ms", 870_000L, 60_000L, 3_600_000L))) return;
        lastSent = now; lastFix = f;
        H.removeCallbacks(RETRY); retry = 0;
        go(f);
    }

    private static void go(Location f) {
        final Context c = app; if (c == null) return;
        new Thread(() -> {
            PowerManager.WakeLock wl = null;
            try { wl = c.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "cc:place"); wl.acquire(15_000L); } catch (Throwable ignored) { }
            boolean ok = false;
            try { ok = send(c, f); } catch (Throwable e) { lastErr = e.getClass().getSimpleName(); }
            finally { try { if (wl != null && wl.isHeld()) wl.release(); } catch (Throwable ignored) { } }
            final boolean sent = ok; sentAt = System.currentTimeMillis(); if (ok) { okAt = sentAt; fails = 0; lastErr = ""; } else fails++;
            H.post(() -> {
                if (sent) { if (pending == f) pending = null; retry = 0; return; }
                pending = f; long d = Math.min(480_000L, 30_000L << Math.min(retry, 4)); retry++;
                H.removeCallbacks(RETRY); H.postDelayed(RETRY, d);
            });
        }).start();
    }

    private static boolean send(Context c, Location l) throws Exception {
        String lan = Prefs.lanBase(c), ts = Prefs.tsBase(c), secret = Prefs.homeSecret(c);
        if (secret.isEmpty()) return true;   // (nothing to sign with: nothing to retry)
        // the home Wi-Fi only while the house answers there; else Tailscale straight (never a private address on another Wi-Fi),
        // and without telling Ts it failed (a missed fix must not restart Tailscale)
        boolean home = Lan.homeSure(c);   // home: the LAN door only (Dec 30, rules 1-2)
        String base = (ListenService.lanUp || home) && !lan.isEmpty() ? lan : !ts.isEmpty() ? Ts.base(ts) : "";
        if (base.isEmpty()) { lastErr = "no way to the house"; return false; }
        JSONObject cmd = new JSONObject().put("op", "farida_fix").put("src", "phone")
            .put("vc", Updater.currentVersion(c)).put("inst", Updater.installer(c))   // the house knows which build runs (no place in these)
            .put("la", l.getLatitude()).put("lo", l.getLongitude()).put("acc", Math.round(l.getAccuracy()))
            .put("age", Math.max(0, (SystemClock.elapsedRealtimeNanos() - l.getElapsedRealtimeNanos()) / 1_000_000_000L));
        String id = "c-dev-" + Long.toString(System.currentTimeMillis(), 36) + "pw";
        long t = System.currentTimeMillis(); String text = cmd.toString();
        JSONObject o = new JSONObject().put("id", id).put("kind", "devices").put("command", text).put("ts", t).put("sig", Lan.sign(secret, id, t, text));
        String[] r = Lan.fetch1(base + "/cc/in/cmd", o.toString(), 8000); String code = r[0];
        if ("0".equals(code) && base.equals(lan)) {   // (Dec 29: the Wi-Fi network itself, past whatever the process is bound to)
            String[] r1 = Lan.fetchOnWifi(c, base + "/cc/in/cmd", o.toString(), 8000);
            if ("200".equals(r1[0])) return true;
            if (r.length > 2) r = new String[]{r[0], r[1], r[2] + " / on Wi-Fi " + r1[0] + (r1.length > 2 ? " " + r1[2] : "")};
        }
        if ("0".equals(code) && base.equals(lan) && !ts.isEmpty() && !home) {   // (home: never Tailscale; it is sent again later)   // (Dec 29: the Wi-Fi didn't answer: Tailscale once, the old way only knew one door)
            String[] r2 = Lan.fetch1(Ts.base(ts) + "/cc/in/cmd", o.toString(), 8000);
            if ("200".equals(r2[0])) return true;
            if (r.length > 2) r = new String[]{r[0], r[1], r[2] + " / Tailscale " + r2[0] + (r2.length > 2 ? " " + r2[2] : "")};
        }
        if (!"200".equals(code)) lastErr = "house answered " + code + (base.equals(lan) ? " (Wi-Fi)" : " (Tailscale)") + (r.length > 2 ? " " + r[2].substring(0, Math.min(240, r[2].length())) : "");
        return "200".equals(code);
    }
}
