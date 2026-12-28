package com.claudecall.board;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;

import org.json.JSONObject;

/** Dec 28 (he asked for her the same news as his places: «ماما داخلة على …» / «ماما خارجة من …» on the tablet and the TV):
 *  HER phone tells the house where she is, only once SHE turned it on in this app (`place` pref, off by default, never from
 *  afar) and gave Android's location permission. A foreground service with its own notice, so she always sees it is on.
 *  A fix when she has moved ~100 m (at most one every 2 minutes), the same place again every 15 minutes, to /board/fix on
 *  the home Wi-Fi (only when the house answers there) or over Tailscale; never ntfy, never the outside door. The phone keeps
 *  nothing but the last fix in memory; off = nothing is sent. The same rules as his phone's PlaceWatch. */
public class Place extends Service {
    private static final String CH = "place";
    private static final int NOTE = 7;
    private LocationListener lis;
    private volatile long lastSent;
    private volatile Location lastFix, pending;
    private final Handler h = new Handler(Looper.getMainLooper());
    private int retry;

    static boolean wanted(Context c) { return Nas.prefs(c).getBoolean("place", false); }

    /** location, and on Android 13+ its notice too (she always sees it is on: no notice, no places) */
    static boolean allowed(Context c) {
        if (Build.VERSION.SDK_INT >= 33 && c.checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return false;
        return c.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || c.checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    static boolean always(Context c) {
        return Build.VERSION.SDK_INT < 29 || c.checkSelfPermission(android.Manifest.permission.ACCESS_BACKGROUND_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    /** on when she wants it and Android lets it; else stopped (her switch off = stopped at once). `seen`: the app is on her
     *  screen; from the background (the phone started, an update) only with «all the time» (Android 14 refuses a location
     *  service started from there without it, and a refused one would crash the app) */
    static void sync(Context c, boolean seen) {
        Context a = c.getApplicationContext();
        Intent i = new Intent(a, Place.class);
        if (!wanted(a) || !allowed(a)) { a.stopService(i); return; }
        if (!seen && !always(a)) return;
        try { if (Build.VERSION.SDK_INT >= 26) a.startForegroundService(i); else a.startService(i); } catch (Throwable ignored) { }
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent in, int flags, int id) {
        try {   // (startForeground first, always: a service started this way and stopped before it crashes the app)
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH) == null)
                nm.createNotificationChannel(new NotificationChannel(CH, "مكاني للبيت", NotificationManager.IMPORTANCE_LOW));
            PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
            Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, CH) : new Notification.Builder(this);
            b.setSmallIcon(R.drawable.ic_board).setContentTitle("البيت عارف أماكنك")
                .setContentText("لما تقربي من البيت أو الشغل أو تخرجي منهم. تقفليه من «فريدة».")
                .setOngoing(true).setContentIntent(open);
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTE, b.build(), ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(NOTE, b.build());
        } catch (Throwable e) { stopSelf(); return START_NOT_STICKY; }
        if (!wanted(this) || !allowed(this)) { stopForeground(true); stopSelf(); return START_NOT_STICKY; }
        if (lis == null) listen();
        return START_STICKY;
    }

    private void listen() {
        try {
            LocationManager lm = getSystemService(LocationManager.class);
            if (lm == null) { stopSelf(); return; }
            lis = new LocationListener() {
                @Override public void onLocationChanged(Location f) { got(f); }
                @Override public void onStatusChanged(String p, int st, Bundle b) { }
                @Override public void onProviderEnabled(String p) { }
                @Override public void onProviderDisabled(String p) { } };
            // the fused provider (API 31+) or the network one: cheap on the battery; GPS only through what other apps ask (passive)
            String pr = Build.VERSION.SDK_INT >= 31 && lm.hasProvider("fused") ? "fused" : "network";
            int ok = 0;
            for (String p : new String[] { pr, "passive" }) {
                try { lm.requestLocationUpdates(p, "passive".equals(p) ? 60_000L : 120_000L, 0f, lis, Looper.getMainLooper()); ok++; } catch (Throwable ignored) { }
            }
            if (ok == 0) { lis = null; stopSelf(); return; }
            h.postDelayed(tick, 900_000L);
        } catch (Throwable e) { stopSelf(); }
    }

    @Override public void onDestroy() {
        h.removeCallbacksAndMessages(null);
        try { if (lis != null) getSystemService(LocationManager.class).removeUpdates(lis); } catch (Throwable ignored) { }
        lis = null; lastFix = null; pending = null;
        super.onDestroy();
    }

    /** every 15 minutes: the freshest fix the phone has (the house knows she is still there) */
    private final Runnable tick = new Runnable() { @Override public void run() {
        if (lis == null) return;
        try {
            LocationManager lm = getSystemService(LocationManager.class); Location best = null;
            for (String p : lm.getProviders(true)) { Location f = lm.getLastKnownLocation(p); if (f != null && (best == null || f.getTime() > best.getTime())) best = f; }
            if (best != null) got(best);
        } catch (Throwable ignored) { }
        h.postDelayed(this, 900_000L);
    } };

    /** a send that didn't reach the house: again after 30 s, 1, 2, 4 … 8 minutes, while the fix is fresh */
    private final Runnable again = new Runnable() { @Override public void run() {
        Location f = pending; if (f == null || lis == null) return;
        if (fresh(f)) go(f); else pending = null;
    } };

    private static boolean fresh(Location f) {
        return (SystemClock.elapsedRealtimeNanos() - f.getElapsedRealtimeNanos()) / 1_000_000L < 5 * 60_000L;
    }

    private void got(Location f) {
        if (f == null || f.getAccuracy() > 1000 || !fresh(f) || !wanted(this)) return;
        long now = System.currentTimeMillis();
        Location p = lastFix;
        boolean moved = p == null || p.distanceTo(f) >= 100;
        if (now - lastSent < (moved ? 120_000L : 900_000L - 30_000L)) return;
        lastSent = now; lastFix = f;
        h.removeCallbacks(again); retry = 0;
        go(f);
    }

    private void go(final Location f) {
        final Context c = getApplicationContext();
        new Thread(() -> {
            PowerManager.WakeLock wl = null;
            try { wl = c.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "board:place"); wl.acquire(15_000L); } catch (Throwable ignored) { }
            boolean ok = false;
            try { ok = send(c, f); } catch (Throwable ignored) { }
            finally { try { if (wl != null && wl.isHeld()) wl.release(); } catch (Throwable ignored) { } }
            final boolean sent = ok;
            h.post(() -> {
                if (sent) { if (pending == f) pending = null; retry = 0; return; }
                pending = f; long d = Math.min(480_000L, 30_000L << Math.min(retry, 4)); retry++;
                h.removeCallbacks(again); h.postDelayed(again, d);
            });
        }).start();
    }

    /** the house's own Wi-Fi door only when /cc/ping answers there (never her place to a stranger's address on another
     *  Wi-Fi), else its Tailscale address; her key with it, like every /board/ call */
    static boolean send(Context c, Location l) throws Exception {
        if (!wanted(c)) return true;
        String lan = Nas.prefs(c).getString("nas", ""), ts = Nas.prefs(c).getString("ts", ""), base = "", pre = Nas.local24();
        if (!lan.isEmpty() && pre != null && lan.startsWith("http://" + pre) && house(c, lan)) base = lan;   // the same /24 as where it was found
        else if (ts.matches("http://100\\.[0-9.]+:[0-9]+") && house(c, ts)) base = ts;   // Tailscale up and the house answering there
        if (base.isEmpty()) return false;
        String body = new JSONObject().put("la", l.getLatitude()).put("lo", l.getLongitude()).put("acc", Math.round(l.getAccuracy()))
            .put("age", Math.max(0, (SystemClock.elapsedRealtimeNanos() - l.getElapsedRealtimeNanos()) / 1_000_000_000L)).toString();
        return Nas.http(c, base + "/board/fix", "POST", body, base == ts ? 6000 : 2500).code == 200;
    }

    /** the house itself answers at this address (its /cc/ping: ok + agent), before anything of hers goes there */
    private static boolean house(Context c, String base) {
        Nas.Res r = Nas.http(c, base + "/cc/ping", "GET", null, base.startsWith("http://100.") ? 4000 : 1500);
        return r.code == 200 && r.text.contains("\"ok\"") && r.text.contains("\"agent\"");
    }
}
