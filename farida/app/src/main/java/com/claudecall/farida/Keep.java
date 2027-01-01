package com.claudecall.farida;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.util.Log;

import java.io.File;

/**
 * She is never closed by anybody but him (Dec 23, he said: «شوف بتقفل لوحدها ليه و حل المشكله دي … عشان بعد كده تشتغل كويس
 * بالليل وانت بتطورها و ماقفلش منك»). When her process ended, Android started it again only for its accessibility service and
 * her face stayed gone: the tablet's launcher was in front till he opened her by hand (seen on a plain Android 10 too:
 * «proc died without state saved»). Now whatever starts her process brings her face back within seconds:
 *   1. Android itself, at once: the activity is stateNotNeeded, like every launcher's (a kill no longer removes it);
 *   2. her accessibility service (AutoTap), which Android binds again by itself;
 *   3. KeepService, a foreground service (sticky), which also makes Android end other apps before her;
 *   4. the ":ts" process, which looks at the black box's file every 45 s (TsService.watch);
 *   5. an alarm every 10 minutes (KeepReceiver).
 * All of them stop at his kill switch (Quit) and none turns the screen on: with the screen off by his power press she comes
 * back in the dark and stays asleep. A page that falls again and again right after opening rests longer each time
 * (MainActivity.rest) while a newer build is looked for.
 */
final class Keep {
    static final String TAG = "Farida";
    private static final Handler H = new Handler(Looper.getMainLooper());
    private static volatile Context app;
    private static volatile String cause = "";
    private static int tries;

    private Keep() { }

    /** her process is up (whoever started it): the service, the alarm, and her face if it isn't there */
    static void woke(Context c, String why) {
        app = c.getApplicationContext();
        if (Quit.closed(app) || Kind.quiet(app)) return;
        service(app); alarm(app); face(app, why); Away.again(app);
    }

    /** her face again if it's gone: after a moment (one that is on its way comes first) */
    static void face(Context c, String why) {
        app = c.getApplicationContext(); cause = why;
        if (Kid.build(app)) return;   // (Layan's phone: she never opens herself over another app; her icon opens her)
        H.removeCallbacks(go); H.postDelayed(go, 2_500);
    }
    private static final Runnable go = new Runnable() { @Override public void run() {
        Context c = app;
        if (c == null || MainActivity.here > 0) { tries = 0; return; }
        if (Quit.closed(c)) return;
        if (!mayShow(c)) { tries = 0; return; }
        if (tries == 0) Diag.add("she was gone: opened again by herself (" + cause + (MainActivity.interactive(c) ? "" : ", in the dark") + ")");
        if (Car.on(c)) { behind = BlackBox.front ? 0 : SystemClock.elapsedRealtime(); open(c, true); H.postDelayed(this, ++tries < 3 ? 12_000 : 5 * 60_000); return; }   // (his car: by name, never as the box's home; three tries, then rarely: the map is what he drives by)
        open(c, tries % 2 == 1);
        H.postDelayed(this, ++tries < 6 ? 12_000 : 5 * 60_000);   // still not there: once more, the other way
    } };

    /** he was in another app when she fell (YouTube for the children…), or she took a new build then: she never jumps over it;
     *  the home button opens her */
    static boolean mayShow(Context c) { return BlackBox.front || (Car.tablet(c) && !MainActivity.interactive(c)) || carBack(c); }
    /** build 132, in his car: after an update, a fall or a start of the box she must be there to hear her name, and behind the map again at once (MainActivity.onResume). Not before he let her use the mic (that question is his to see) */
    static volatile long behind;
    static boolean carBack(Context c) { return Car.on(c) && MainActivity.here == 0 && (Build.VERSION.SDK_INT < 23 || c.checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED); }

    /** her face as the tablet's home (no name in the intent: Android then holds her as a home, not as an app over the
     *  launcher), or by name */
    static Intent homeIntent(Context c) {
        if (Kid.build(c) || Car.on(c)) return Kid.open(c).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);   // (Layan's phone: never a home screen, Dec 30)
        return new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).setPackage(c.getPackageName()).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }
    static void open(Context c, boolean byName) {
        if (!byName) try { c.startActivity(homeIntent(c)); return; }
        catch (Throwable t) { Log.w(TAG, "keep home: " + t); }
        try { c.startActivity(new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)); }
        catch (Throwable t) { Log.w(TAG, "keep open: " + t); }
    }

    /** (startService, never startForegroundService: that one ends her if the notification comes late) */
    static void service(Context c) {
        try { c.startService(new Intent(c, KeepService.class)); }
        catch (Throwable t) { Log.w(TAG, "keep service: " + t); }   // from the background without leave: her face starts it
    }

    private static PendingIntent bell(Context c, int flag) {
        return PendingIntent.getBroadcast(c, 71, new Intent(c, KeepReceiver.class), flag | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
    }
    static void alarm(Context c) {
        try {
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            long at = SystemClock.elapsedRealtime() + (plugged(c) || MainActivity.interactive(c) ? 10 : 20) * 60_000L;
            if (am == null) return;
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, bell(c, PendingIntent.FLAG_UPDATE_CURRENT));
            else am.setExactAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, at, bell(c, PendingIntent.FLAG_UPDATE_CURRENT));
        } catch (Throwable t) { Log.w(TAG, "keep alarm: " + t); }
    }

    /** his kill switch: nothing of hers opens her again */
    static void stop(Context c) {
        H.removeCallbacks(go);
        try { PendingIntent p = bell(c, PendingIntent.FLAG_NO_CREATE); AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); if (p != null && am != null) { am.cancel(p); p.cancel(); } }
        catch (Throwable t) { Log.w(TAG, "keep stop: " + t); }
        try { c.stopService(new Intent(c, KeepService.class)); } catch (Throwable ignored) { }
    }

    private static android.net.wifi.WifiManager.WifiLock awake;
    /** the Wi-Fi's radio sleeps between two beacons when little goes through it (a tenth of a second each time something comes for her): held awake
     *  while she needs every answer at once. Dec 23, for the look at her line (selftest.js) */
    static synchronized String wifiAwake(Context c, boolean on) {
        try {
            if (on && awake == null) {
                awake = ((android.net.wifi.WifiManager) c.getApplicationContext().getSystemService(Context.WIFI_SERVICE)).createWifiLock(android.net.wifi.WifiManager.WIFI_MODE_FULL_HIGH_PERF, "farida-talk");
                awake.setReferenceCounted(false); awake.acquire();
            } else if (!on && awake != null) { awake.release(); awake = null; }
            return awake != null && awake.isHeld() ? "on" : "off";
        } catch (Throwable t) { awake = null; return "err " + t.getClass().getSimpleName(); }
    }

    /** the kill switch as a file, for her helpers' processes (they never touch her settings) */
    static File closedMark(Context c) { return new File(c.getFilesDir(), "closed"); }

    static boolean plugged(Context c) {
        try {
            Intent b = c.registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            return b != null && b.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0;
        } catch (Throwable t) { return false; }
    }
}
