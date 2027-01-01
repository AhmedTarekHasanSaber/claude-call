package com.claudecall.farida;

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

/** Dec 28 (he asked for her the same news as his places: «ماما داخلة على …» / «ماما خارجة من …» on the tablet and the TV;
 *  then «موبايل [مراته] مش بيتحكم في أي حاجة بخصوص الـ location، التحكم الكامل من farida mobile app»): HER phone tells the
 *  house where she is, only after SHE agreed once on its screen in plain words (`placeOk`, never set from afar) and gave
 *  Android's location permission herself; on / off is then the house's (his app): /board/fix answers `on`, and while it is
 *  off nothing of hers is read (asked again about every hour by UpJob, with no place in the question). A foreground service
 *  with its own notice and a line in the app while on: she always sees it, and Android's settings take the permission back.
 *  A fix when she has moved ~100 m (at most one every 2 minutes), the same place again every 15 minutes, to /board/fix on
 *  the home Wi-Fi (only when the house answers there) or over Tailscale; never ntfy, never the outside door. The phone keeps
 *  nothing but the last fix in memory; off = nothing is sent. The same rules as his phone's PlaceWatch. */
public class KidPlace extends Service {
    private static final String CH = "place";
    private static final int NOTE = 7;
    private LocationListener lis;
    private volatile long lastSent;
    private volatile Location lastFix, pending;
    private final Handler h = new Handler(Looper.getMainLooper());
    private int retry;

    /** her own yes (once, on the app's screen) and the house's on (his app) */
    static boolean agreed(Context c) { return KidNas.prefs(c).getBoolean("placeOk", false); }
    static boolean houseOn(Context c) { return KidNas.prefs(c).getBoolean("placeOn", true); }
    static boolean wanted(Context c) { return agreed(c) && houseOn(c); }
    /** Dec 29: HER second yes, apart from the first: Tarek sees her place on his map (the house keeps the last one, two days at
     *  most). Unasked = "", her «لأ» = "no"; set only by her own tap here or the notice's button, never from afar */
    static boolean only(Context c) { return true; }   // (Layan's app: always a young one's phone, its words and its one yes)
    static String map(Context c) { return KidNas.prefs(c).getString("mapOk", ""); }
    static boolean onMap(Context c) { return "yes".equals(map(c)); }
    static void mapTo(Context c, boolean yes) {
        KidNas.prefs(c).edit().putString("mapOk", yes ? "yes" : "no").apply();
        final Context a = c.getApplicationContext();
        if (running) { try { a.getSystemService(NotificationManager.class).notify(NOTE, notice(a)); } catch (Throwable ignored) { } }   // (the notice re-said, the service left alone: never a restart from the background)
        if (!yes) new Thread(() -> {   // (taken back: the house forgets her point now, not with the next fix)
            for (int k = 0; k < 4; k++) {
                try { String b = base(a); if (!b.isEmpty() && KidNas.http(a, b + "/board/fix", "POST", "{\"ask\":1,\"map\":false}", b.startsWith("http://100.") || b.startsWith("http://127.") ? 10000 : 2500).code == 200) return; } catch (Throwable ignored) { }
                try { Thread.sleep(30_000L << k); } catch (InterruptedException e) { return; }
            }
        }).start();
    }


    /** the house said on / off: kept, and the service follows at once (`seen`: the app is on her screen) */
    static void house(Context c, boolean on, boolean seen) {
        if (on == houseOn(c)) return;
        KidNas.prefs(c).edit().putBoolean("placeOn", on).apply();
        sync(c, seen);
    }

    /** while the house has it off: a question with no place in it («is it on?»), from UpJob about every hour and on opening */
    static void ask(Context c, boolean seen) {
        if (!agreed(c) || houseOn(c)) return;
        try {
            String b = base(c); if (b.isEmpty()) return;
            KidNas.Res r = KidNas.http(c, b + "/board/fix", "POST", "{\"ask\":1,\"map\":" + onMap(c) + "}", b.startsWith("http://100.") || b.startsWith("http://127.") ? 10000 : 2500);
            if (r.code == 403) { if (gone(c, r.text)) unlinked(c); return; }
            if (r.code == 200 && new JSONObject(r.text).optBoolean("on", false)) house(c, true, seen);
        } catch (Throwable ignored) { }
    }

    /** Jan 1: is that 403 the house's own word that this device isn't one of its any more? The one APK unlinks itself on that word alone: a house gone back to older code, which never heard of a second device, unlinks nobody */
    static boolean gone(Context c, String text) { if (!Kid.every(c)) return true; try { return new JSONObject(text).optInt("gone", 0) == 1; } catch (Exception e) { return false; } }

    /** the house no longer knows this phone: not linked, her yes forgotten, the service stopped; the page shows the linking screen again */
    static void unlinked(Context c) {
        KidNas.prefs(c).edit().putBoolean("paired", false).putBoolean("placeOk", false).remove("mapOk").apply();
        note(c, "unlinked");
        try { c.getApplicationContext().stopService(new Intent(c.getApplicationContext(), KidPlace.class)); } catch (Throwable ignored) { }
    }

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
        Intent i = new Intent(a, KidPlace.class);
        if (!wanted(a) || !allowed(a)) { a.stopService(i); return; }
        if (!seen && !always(a)) return;
        try { if (Build.VERSION.SDK_INT >= 26) a.startForegroundService(i); else a.startService(i); } catch (Throwable ignored) { }
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public int onStartCommand(Intent in, int flags, int id) {
        try {   // (startForeground first, always: a service started this way and stopped before it crashes the app)
            Notification n = notice(this);
            if (Build.VERSION.SDK_INT >= 29) startForeground(NOTE, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION);
            else startForeground(NOTE, n);
            running = true;
        } catch (Throwable e) { stopSelf(); return START_NOT_STICKY; }
        if (!wanted(this) || !allowed(this)) { stopForeground(true); stopSelf(); return START_NOT_STICKY; }
        Ts.start(this);   // (her way home from outside)
        if (lis == null) { note(this, "started"); listen(); }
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
                try { lm.requestLocationUpdates(p, "passive".equals(p) ? 30_000L : 55_000L, 0f, lis, Looper.getMainLooper()); ok++; } catch (Throwable ignored) { }
            }
            if (ok == 0) { note(this, "noprovider"); lis = null; stopSelf(); return; }
            h.postDelayed(tick, 900_000L);
            h.postDelayed(first, 3_000L);   // (the phone's latest fix at once, not 15 minutes later)
        } catch (Throwable e) { stopSelf(); }
    }

    static volatile boolean running;
    /** its notice: always the truth of her two yeses, with the button to take the map back */
    static Notification notice(Context c) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CH) == null)
            nm.createNotificationChannel(new NotificationChannel(CH, "مكاني للبيت", NotificationManager.IMPORTANCE_LOW));
        PendingIntent open = PendingIntent.getActivity(c, 0, Kid.open(c), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CH) : new Notification.Builder(c);
        boolean m = onMap(c);
        if (only(c)) {   // (a young one's phone, its place only)
            String t2 = m ? "البيت بيعرف لما توصل أو تمشي من أماكنه، وطارق شايف آخر مكان على خريطته. الإذن بيتقفل من إعدادات أندرويد."
                          : "البيت بيعرف لما توصل أو تمشي من أماكنه. الإذن بيتقفل من إعدادات أندرويد.";
            b.setSmallIcon(c.getApplicationInfo().icon).setContentTitle("مكانك بيتبعت للبيت").setContentText(t2).setOngoing(true)
                .setContentIntent(open).setStyle(new Notification.BigTextStyle().bigText(t2));
            return b.build();
        }
        String tx = m ? "لما تقربي من البيت أو الشغل أو تخرجي منهم، وطارق شايف آخر مكان ليكي على خريطته. الإذن بيتقفل من إعدادات أندرويد."
                      : "لما تقربي من البيت أو الشغل أو تخرجي منهم. الإذن بيتقفل من إعدادات أندرويد.";
        b.setSmallIcon(c.getApplicationInfo().icon).setContentTitle(m ? "البيت عارف أماكنك، ومكانك على خريطة طارق" : "البيت عارف أماكنك")
            .setContentText(tx).setOngoing(true).setContentIntent(open).setStyle(new Notification.BigTextStyle().bigText(tx));
        return b.build();
    }

    @Override public void onDestroy() {
        running = false;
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

    private final Runnable first = new Runnable() { @Override public void run() {
        if (lis == null) return;
        try {
            LocationManager lm = getSystemService(LocationManager.class); Location best = null;
            for (String p : lm.getProviders(true)) { Location f = lm.getLastKnownLocation(p); if (f != null && (best == null || f.getTime() > best.getTime())) best = f; }
            if (best == null) note(KidPlace.this, "nofix"); else if (!fresh(best)) note(KidPlace.this, "oldfix"); got(best);
        } catch (Throwable ignored) { }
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
        if (now - lastSent < (moved ? 55_000L : 900_000L - 30_000L)) return;   // (Dec 29: the house says arrive / leave after 2 min, so a fix under a minute while she moves)
        lastSent = now; lastFix = f;
        h.removeCallbacks(again); retry = 0;
        go(f);
    }

    private void go(final Location f) {
        final Context c = getApplicationContext();
        new Thread(() -> {
            PowerManager.WakeLock wl = null;
            try { wl = c.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "layan:place"); wl.acquire(15_000L); } catch (Throwable ignored) { }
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
    /** what the app itself did with her places, a word for the house (never a point): `house farida board` shows it (Dec 29) */
    static void note(Context c, String w) { KidNas.prefs(c).edit().putString("pnote", w).putLong("pnoteAt", System.currentTimeMillis()).apply(); }
    static String word(Context c) {
        String st = !agreed(c) ? "ask" : !allowed(c) ? "perm" : !houseOn(c) ? "paused" : !always(c) ? "fg" : "on";
        long at = KidNas.prefs(c).getLong("pnoteAt", 0);
        return at == 0 ? st : st + " " + KidNas.prefs(c).getString("pnote", "") + " " + Math.max(0, (System.currentTimeMillis() - at) / 60000) + "m";
    }

    static boolean send(Context c, Location l) throws Exception {
        if (!wanted(c)) return true;
        String base = base(c);
        if (base.isEmpty()) { note(c, "nohouse"); return false; }
        String body = new JSONObject().put("la", l.getLatitude()).put("lo", l.getLongitude()).put("acc", Math.round(l.getAccuracy()))
            .put("age", Math.max(0, (SystemClock.elapsedRealtimeNanos() - l.getElapsedRealtimeNanos()) / 1_000_000_000L))
            .put("map", onMap(c)).toString();   // (Dec 29: her map yes; without it the house keeps no point of hers)
        KidNas.Res r = KidNas.http(c, base + "/board/fix", "POST", body, base.startsWith("http://100.") || base.startsWith("http://127.") ? 10000 : 2500);
        if (r.code == 403) { if (!gone(c, r.text)) { note(c, "http403"); return false; } unlinked(c); return true; }   // (her row gone from his «أماكني», or another phone linked: nothing more is sent)
        if (r.code != 200) { note(c, "http" + r.code); return false; }
        note(c, base.startsWith("http://127.") || base.startsWith("http://100.") ? "sent-ts" : "sent");
        try { if (!new JSONObject(r.text).optBoolean("on", true)) house(c, false, false); } catch (Throwable ignored) { }   // he turned it off: nothing read from now
        return true;
    }

    /** where the house answers: its home Wi-Fi door on the same /24 it was found on, else Tailscale; "" = not now */
    static String base(Context c) {
        String lan = KidNas.prefs(c).getString("nas", ""), ts = KidNas.prefs(c).getString("ts", ""), pre = KidNas.local24();
        if (!lan.isEmpty() && pre != null && lan.startsWith("http://" + pre) && answers(c, lan)) return lan;
        if (ts.matches("http://100\\.[0-9.]+:[0-9]+")) {
            String own = Ts.base(ts);   // its own Tailscale first (build 6), else the Tailscale app's way
            if (!own.isEmpty()) { if (answers(c, own)) { Ts.reached(); return own; } Ts.missed(); }
            if (answers(c, ts)) return ts;
        }
        return "";
    }

    /** the house itself answers at this address (its /cc/ping: ok + agent), before anything of hers goes there */
    private static boolean answers(Context c, String base) {
        KidNas.Res r = KidNas.http(c, base + "/cc/ping", "GET", null, base.startsWith("http://100.") || base.startsWith("http://127.") ? 8000 : 1500);
        return r.code == 200 && r.text.contains("\"ok\"") && r.text.contains("\"agent\"");
    }
}
