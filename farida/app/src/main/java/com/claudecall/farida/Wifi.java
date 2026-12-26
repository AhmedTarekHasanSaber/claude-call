package com.claudecall.farida;

import android.app.admin.DevicePolicyManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.os.UserManager;
import android.provider.Settings;
import android.util.Log;

import java.util.ArrayDeque;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * «لو اتقفل مجرد مافريده شغاله لازم يتفتح تاني / لو مطفيه مش مشكله / لكن لو برنامج فريده مفتوح لازم واي فاي» (he said Dec 23, 8 PM:
 * he had opened her while the tablet's Wi-Fi was off, and she stood there without a net for three and a half minutes).
 * While she runs (KeepService), the Wi-Fi's switch is on: turned off by anybody or by airplane mode, she turns it on again within
 * a second or two, and tries on until it is. Closed by his kill switch she never touches it. Android 10 lets an app do this only
 * when it says it is made for Android 9 (build.gradle: targetSdk 28, never higher on this tablet); out of airplane mode only the
 * tablet's owner app gets it (Owner). A hotspot he opened on the tablet stays: turning the Wi-Fi on would end it.
 */
final class Wifi {
    private static final String TAG = "Farida", AP = "android.net.wifi.WIFI_AP_STATE_CHANGED";
    private static final int GRACE = 2_000;   // the switch still moves; a hotspot of his closes the Wi-Fi first and says so a moment later; a tablet that starts opens it by itself
    private static final int[] WAIT = { 0, 3_000, 5_000, 10_000, 20_000, 60_000 };   // after the 1st, 2nd… try
    private static final Handler H = new Handler(Looper.getMainLooper());
    private static final ExecutorService HAND = Executors.newSingleThreadExecutor(r -> new Thread(r, "farida-wifi"));
    private static final ArrayDeque<Long> OPENS = new ArrayDeque<>();   // when she opened it, these ten minutes
    private static BroadcastReceiver ear; private static Context app;
    private static long offAt, yesAt, landAt; private static int tries, opened; private static boolean air, ap, test, busy, yes, rule;
    private static final Runnable again = () -> look(), unrule = () -> unrule();
    private static final Runnable asks = () -> { if (busy && ear != null) { Diag.add("wifi: the tablet asks somebody before it opens it"); page("stuck", 0); } };
    /** her report: on | off | opening | hotspot, how many times she opened it since she started, how long it is off now (s), tries */
    static volatile String word = "";

    /** she runs (KeepService.onCreate) */
    static void start(Context c) {
        if (ear != null || !Car.tablet(c)) return;   // (the car's box: its Wi-Fi is Android Auto's way to the car)
        app = c.getApplicationContext(); offAt = 0; ap = test = false;
        try { if (Owner.is(app) && Build.VERSION.SDK_INT >= 28) dpm().clearUserRestriction(me(), UserManager.DISALLOW_AIRPLANE_MODE); }   // (she ended inside those few seconds: his airplane switch is his)
        catch (Throwable t) { Log.w(TAG, "wifi: " + t); }
        try {
            IntentFilter f = new IntentFilter(WifiManager.WIFI_STATE_CHANGED_ACTION); f.addAction(Intent.ACTION_AIRPLANE_MODE_CHANGED); f.addAction(AP);
            app.registerReceiver(ear = new BroadcastReceiver() { @Override public void onReceive(Context x, Intent i) {
                if (AP.equals(i.getAction())) { int s = i.getIntExtra("wifi_state", 0); ap = s == 12 || s == 13; }   // the tablet's own hotspot: opening / open
                look();
            } }, f);
        } catch (Throwable t) { Diag.add("wifi: " + t); }
        look();
    }

    /** his kill switch: the Wi-Fi is no business of hers any more */
    static void stop() {
        H.removeCallbacks(again); H.removeCallbacks(asks); unrule();
        if (ear != null) try { app.unregisterReceiver(ear); } catch (Throwable ignored) { }
        ear = null; offAt = 0; test = false; word = "";
    }

    /** the switch as it is now (main thread; at every change of it, and every 10 min with KeepService's look) */
    static void look() {
        H.removeCallbacks(again);
        if (ear == null || app == null) return;
        try {
            if (Quit.closed(app)) { offAt = 0; return; }
            WifiManager w = (WifiManager) app.getSystemService(Context.WIFI_SERVICE); if (w == null) return;
            int s = w.getWifiState(); long now = SystemClock.elapsedRealtime();
            if (s == WifiManager.WIFI_STATE_ENABLED) { if (offAt > 0) back(now); say("on"); return; }
            if (ap) { offAt = 0; say("hotspot"); return; }
            if (offAt == 0) { offAt = now; tries = 0; yes = false; air = airplane(); }
            say("off"); long rest = rest(now);
            if (now - offAt < rest) { H.postDelayed(again, rest - (now - offAt)); return; }
            if (s == WifiManager.WIFI_STATE_ENABLING && now - Math.max(offAt, yesAt) < 15_000) { say("opening"); H.postDelayed(again, 2500); return; }
            if (busy) return;   // her hand is on the switch: `turned` goes on
            if (airplane() && now - landAt > 10_000 && land()) { landAt = now; air = true; H.postDelayed(again, 1500); return; }   // (out of airplane mode first: it takes the tablet a second)
            turn(w, true, Wifi::turned); H.postDelayed(asks, 20_000);
        } catch (Throwable t) { Diag.add("wifi: " + t); H.postDelayed(again, 60_000); }
    }

    /** what the tablet said to her hand on the switch */
    private static void turned(boolean ok, long ms) {
        H.removeCallbacks(asks); if (ear == null) return;
        tries++; if (ok) { yes = true; yesAt = SystemClock.elapsedRealtime(); }
        Log.i(TAG, "wifi: off, try " + tries + " to open it: " + ok + " (" + ms + " ms)");
        if (ms > 2500) Diag.add("wifi: the tablet took " + ms / 1000 + " s to say " + (ok ? "yes" : "no"));   // (a question of its own on the screen)
        if (tries == 4) { Diag.add("wifi: off" + (air ? " (airplane mode)" : "") + " and it doesn't open: " + (ok ? "the tablet said yes" : "the tablet said no") + (Owner.is(app) ? "" : ", she isn't its owner")); page("stuck", 0); }
        H.removeCallbacks(again); H.postDelayed(again, WAIT[Math.min(tries, WAIT.length - 1)]);
    }

    private static void back(long now) {
        long s = Math.max(1, Math.round((now - offAt) / 1000.0)); boolean hers = yes || landAt >= offAt; offAt = landAt = 0;   // (out of airplane mode by her, the tablet opens it by itself)
        if (!hers) {   // opened by somebody, or by the tablet itself: nothing of hers to tell
            if (tries > 0) Diag.add("wifi: it was off, somebody opened it after " + s + " s");
            test = false; page("", s); return;
        }
        if (!test) { opened++; OPENS.addLast(now); }
        Diag.add("wifi: " + (test ? "a test: " : "") + "it was off" + (air ? " (airplane mode)" : "") + ", she opened it again in " + s + " s, tries " + tries);
        page(test ? "" : "back", s); test = false;
    }

    /** how long it stays off before she opens it: closed again and again (six times in ten minutes: a child's finger, or the tablet's own saving of its battery) = a minute, never a fight by the second */
    private static long rest(long now) {
        while (!OPENS.isEmpty() && now - OPENS.peekFirst() > 600_000) OPENS.pollFirst();
        if (OPENS.size() < 6) return GRACE;
        Diag.add("wifi: closed again and again: she waits a minute before she opens it"); return 60_000;
    }

    /** airplane mode takes the Wi-Fi with it, and only the tablet itself may leave it: the owner's rule «no airplane mode» makes
     *  Android leave it at once; a few seconds later the rule goes, so the switch is his again when she is closed */
    private static boolean land() {
        if (Build.VERSION.SDK_INT < 28 || !Owner.is(app)) return false;
        dpm().addUserRestriction(me(), UserManager.DISALLOW_AIRPLANE_MODE); rule = true; H.postDelayed(unrule, 4000);
        return true;
    }
    private static void unrule() {
        H.removeCallbacks(unrule); if (!rule) return; rule = false;
        try { dpm().clearUserRestriction(me(), UserManager.DISALLOW_AIRPLANE_MODE); } catch (Throwable t) { Diag.add("wifi: airplane rule: " + t); }
    }
    private static boolean airplane() { return Settings.Global.getInt(app.getContentResolver(), Settings.Global.AIRPLANE_MODE_ON, 0) == 1; }
    private static DevicePolicyManager dpm() { return (DevicePolicyManager) app.getSystemService(Context.DEVICE_POLICY_SERVICE); }
    private static ComponentName me() { return new ComponentName(app, Admin.class); }

    private interface Said { void is(boolean ok, long ms); }
    /** the switch itself, never on her screen's thread: a tablet that asks somebody first («… wants to turn on Wi-Fi») holds the call until it is answered */
    private static void turn(WifiManager w, boolean on, Said then) {
        busy = true;
        HAND.execute(() -> {
            long t = SystemClock.elapsedRealtime(); boolean ok = false;
            try { ok = w.setWifiEnabled(on); } catch (Throwable x) { Diag.add("wifi: " + x); }
            final boolean said = ok; final long ms = SystemClock.elapsedRealtime() - t;
            H.post(() -> { busy = false; then.is(said, ms); });
        });
    }

    private static void say(String state) { word = state + "." + opened + (offAt > 0 ? "." + (SystemClock.elapsedRealtime() - offAt) / 1000 + "." + tries : ""); }
    /** her page: "back" = a line under her eyes; "" = nothing said; either way she starts hearing again at once (talk.js) */
    private static void page(String what, long s) {
        MainActivity m = MainActivity.one == null ? null : MainActivity.one.get();
        if (m == null || m.web == null) return;
        m.web.evaluateJavascript("window.onWifi&&onWifi(\"" + what + "\"," + s + ")", null);
        if (!"stuck".equals(what)) for (int ms : new int[]{ 1500, 7500, 14_000 }) H.postDelayed(m::netNow, ms);   // where she is (home, away) is known at once too, not at its next half minute
    }

    /** «house farida wifi try»: she closes it herself once and must bring it back by the very same way (the check that it works on
     *  the real tablet). Only as its owner, on a Wi-Fi, on the charger, with no talk going on; and never closed before the
     *  tablet has said she may open it (asked while it is on, nothing moves). → what happened, for her report */
    static void tryIt() {
        try {
            WifiManager w = app == null ? null : (WifiManager) app.getSystemService(Context.WIFI_SERVICE);
            String no = w == null || ear == null || busy ? "she isn't up" : !Owner.is(app) ? "she isn't the tablet's owner" : !w.isWifiEnabled() || !"wifi".equals(Diag.net(app)) ? "she isn't on a Wi-Fi" : !Keep.plugged(app) ? "no charger" : Meet.on() ? "a meeting is on" : MainActivity.talkedWithin(20_000) ? "a talk is on" : "";   // (not the sound's mode: her open mic alone makes it a call's; refused on his tablet on Dec 23)
            if (!no.isEmpty()) { Diag.add("wifi: no test: " + no); return; }
            turn(w, true, (may, ms) -> {
                if (!may || ear == null) { Diag.add("wifi: no test: the tablet wouldn't let her open it again (" + ms + " ms)"); return; }
                Diag.add("wifi: a test: the tablet lets her (" + ms + " ms), closing it now"); test = true;
                turn(w, false, (ok, ms2) -> { if (!ok) { test = false; Diag.add("wifi: a test: the tablet doesn't let her close it"); } });
                H.postDelayed(() -> { if (test && offAt == 0) { test = false; Diag.add("wifi: a test: the switch didn't move"); } }, 30_000);
            });
        } catch (Throwable t) { test = false; Diag.add("wifi: a test: " + t); }
    }
}
